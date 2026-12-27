// Проверка наряда 103: /property/?tiers=obj. Запуск: PATH="/opt/homebrew/bin:$PATH" node scripts/check-tiers-obj.mjs [--screens-dir DIR] [--base SHA]
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const opt = (name, fallback = '') => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const BASE_SHA = opt('--base', 'ccae562594a2a147f2cb3d7d79ae21e08c9f2f33');
const SCREEN_DIR = resolve(opt('--screens-dir', join(tmpdir(), 'mayak-103-screens')));
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const KN = '77:01:0000000:123';
const REF = 'ls-test103site0001';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function git(...a) { return execFileSync('git', a, { cwd: root, encoding: 'utf8' }); }
function assert(cond, message) { if (!cond) throw new Error(message); }
const normSpace = (s) => String(s || '').replace(/\s+/g, ' ').trim();

async function freePort() {
  return new Promise((res, rej) => {
    const s = createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}

// Текстовое вырезание объектов/функций/var-операторов без зависимостей (для доказательства 0 изменений).
function scanBlock(src, openPos, openCh, closeCh) {
  let depth = 0, quote = '', lineCom = false, blockCom = false;
  for (let i = openPos; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (lineCom) { if (c === '\n') lineCom = false; continue; }
    if (blockCom) { if (c === '*' && n === '/') { blockCom = false; i++; } continue; }
    if (quote) { if (c === '\\') { i++; continue; } if (c === quote) quote = ''; continue; }
    if (c === '/' && n === '/') { lineCom = true; i++; continue; }
    if (c === '/' && n === '*') { blockCom = true; i++; continue; }
    if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
    if (c === openCh) depth++;
    else if (c === closeCh) { depth--; if (!depth) return src.slice(openPos, i + 1); }
  }
  throw new Error('Незакрытый блок');
}
function objectAssign(src, name) {
  const re = new RegExp('(?:^|[,\\s;])' + name + '\\s*=\\s*\\{');
  const m = re.exec(src);
  if (!m) throw new Error('Не найден объект ' + name);
  const brace = src.indexOf('{', m.index + m[0].lastIndexOf('{'));
  return scanBlock(src, brace, '{', '}');
}
function varStatement(src, marker) {
  const pos = src.indexOf(marker);
  if (pos < 0) throw new Error('Не найден var ' + marker);
  let quote = '', lineCom = false, blockCom = false;
  for (let i = pos; i < src.length; i++) {
    const c = src[i], n = src[i + 1];
    if (lineCom) { if (c === '\n') lineCom = false; continue; }
    if (blockCom) { if (c === '*' && n === '/') { blockCom = false; i++; } continue; }
    if (quote) { if (c === '\\') { i++; continue; } if (c === quote) quote = ''; continue; }
    if (c === '/' && n === '/') { lineCom = true; i++; continue; }
    if (c === '/' && n === '*') { blockCom = true; i++; continue; }
    if (c === "'" || c === '"' || c === '`') { quote = c; continue; }
    if (c === ';') return src.slice(pos, i + 1).trim();
  }
  throw new Error('Незакрытый var ' + marker);
}
function functionBlock(src, name) {
  const m = new RegExp('function\\s+' + name + '\\s*\\(').exec(src);
  if (!m) throw new Error('Не найдена функция ' + name);
  const brace = src.indexOf('{', m.index);
  const body = scanBlock(src, brace, '{', '}');
  const startLine = src.slice(0, m.index).split('\n').length;
  const endLine = startLine + body.split('\n').length - 1;
  return { text: src.slice(m.index, m.index + body.length), startLine, endLine };
}
function ddStatements(src) {
  const out = [], re = /var\s+[A-Za-z0-9_$]+\s*=/g;
  let m;
  while ((m = re.exec(src))) {
    const piece = varStatement(src, m[0]);
    if (/\bDD_[A-Z0-9_]+/.test(piece)) out.push(piece);
    re.lastIndex = m.index + piece.length;
  }
  return [...new Set(out)];
}
function protectedBlocks(src) {
  return {
    SVC: objectAssign(src, 'SVC'),
    FORMS: objectAssign(src, 'FORMS'),
    INC: objectAssign(src, 'INC'),
    DOCS: objectAssign(src, 'DOCS'),
    TIERS: varStatement(src, 'var TIERS='),
    ESTATE_API: varStatement(src, 'var ESTATE_API='),
    DD_VARS: ddStatements(src).join('\n'),
    FIELD_HTML: /FIELD_HTML/.test(src) ? varStatement(src, 'FIELD_HTML=') : '<absent>',
    openForm: functionBlock(src, 'openForm').text,
  };
}
function assertProtectedUnchanged(src, baseSrc) {
  const a = protectedBlocks(src), b = protectedBlocks(baseSrc), diffs = [];
  for (const k of Object.keys(b)) if (a[k] !== b[k]) diffs.push(k);
  if (diffs.length) throw new Error('Изменены защищённые блоки: ' + diffs.join(', '));
  return Object.keys(b);
}
function assertAllowedJsDiff(diffText, src) {
  const allowed = [functionBlock(src, 'openTiers'), functionBlock(src, 'adFromQuery')];
  const bad = [];
  const re = /@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/g;
  let m;
  while ((m = re.exec(diffText))) {
    const start = +m[1], count = m[2] === undefined ? 1 : +m[2];
    for (let ln = start; ln < start + Math.max(count, 1); ln++) {
      if (!allowed.some((r) => ln >= r.startLine && ln <= r.endLine)) bad.push(ln);
    }
  }
  if (bad.length) throw new Error('Изменены строки js/main.js вне openTiers/adFromQuery: ' + bad.join(', '));
  return { allowedRanges: allowed.map((r) => r.startLine + '-' + r.endLine), changedLinesChecked: true };
}

// Локальная подмена window.fetch для /api/* до старта страницы: реальных HTTP-запросов к API из браузера = 0.
const INIT_SCRIPT = `(() => {
  window.__stubbedApiCalls = [];
  const orig = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    if (url.indexOf('/api/') !== -1) {
      const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
      const path = new URL(url, location.href).pathname;
      window.__stubbedApiCalls.push({ method, path });
      const body = method === 'GET' ? '[]' : JSON.stringify({ 'версия_анкеты': 'test-103-local', 'вопросы': [] });
      return Promise.resolve(new Response(body, { status: 200, headers: { 'Content-Type': 'application/json' } }));
    }
    return orig ? orig(input, init) : Promise.reject(new Error('fetch unavailable'));
  };
})();`;

class Cdp {
  constructor(ws) { this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = [];
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(typeof ev.data === 'string' ? ev.data : ev.data.toString());
      if (m.id) { const p = this.pending.get(m.id); if (!p) return; this.pending.delete(m.id); m.error ? p.reject(new Error(JSON.stringify(m.error))) : p.resolve(m.result); }
      else this.handlers.forEach((fn) => fn(m.method, m.params || {}));
    });
  }
  send(method, params = {}) { return new Promise((resolve, reject) => { const id = ++this.id; this.pending.set(id, { resolve, reject }); this.ws.send(JSON.stringify({ id, method, params })); }); }
  on(fn) { this.handlers.push(fn); }
}

async function runScenario(previewOrigin, scenario) {
  const port = await freePort();
  const profile = mkdtempSync(join(tmpdir(), 'mayak103-chrome-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--disable-sync', '--disable-extensions',
    '--window-size=' + scenario.width + ',' + scenario.height, 'about:blank',
  ], { stdio: 'ignore' });
  let ws, cdp;
  const state = { apiNetwork: [], realNetworkCount: 0, errors: [], dialogs: 0 };
  try {
    let target = null;
    for (let i = 0; i < 120 && !target; i++) {
      try { target = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((x) => x.type === 'page'); } catch {}
      if (!target) await sleep(100);
    }
    assert(target, 'не найдена вкладка Chrome');
    ws = new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
    cdp = new Cdp(ws);
    cdp.on(async (method, p) => {
      if (method === 'Network.requestWillBeSent') {
        const u = new URL(p.request.url);
        state.realNetworkCount++;
        if (u.pathname.startsWith('/api/')) state.apiNetwork.push({ method: p.request.method, path: u.pathname });
      } else if (method === 'Runtime.exceptionThrown') {
        state.errors.push('exception: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text || 'unknown').split('\n')[0]);
      } else if (method === 'Runtime.consoleAPICalled' && p.type === 'error') {
        state.errors.push('console.error: ' + p.args.map((a) => a.value || a.description || '').join(' ').slice(0, 200));
      } else if (method === 'Log.entryAdded' && p.entry.level === 'error' && !/favicon/.test(p.entry.text || '')) {
        state.errors.push('log: ' + String(p.entry.text || '').slice(0, 200));
      } else if (method === 'Page.javascriptDialogOpening') {
        state.dialogs++;
        try { await cdp.send('Page.handleJavaScriptDialog', { accept: true }); } catch {}
      } else if (method === 'Fetch.requestPaused') {
        try {
          const url = p.request.url;
          if (url.startsWith(previewOrigin)) { await cdp.send('Fetch.continueRequest', { requestId: p.requestId }); return; }
          const ext = url.split('.').pop().split(/[?#]/)[0];
          const type = ext === 'css' ? 'text/css' : (ext === 'js' || ext === 'mjs' || p.request.url.includes('metrika') || p.request.url.includes('tmr')) ? 'application/javascript' : 'text/plain';
          await cdp.send('Fetch.fulfillRequest', { requestId: p.requestId, responseCode: 200, responseHeaders: [{ name: 'content-type', value: type }], body: '' });
        } catch {}
      }
    });
    await cdp.send('Page.enable'); await cdp.send('Runtime.enable'); await cdp.send('Network.enable'); await cdp.send('Log.enable');
    await cdp.send('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: scenario.width, height: scenario.height, deviceScaleFactor: 1, mobile: scenario.width < 600 });
    await cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: INIT_SCRIPT });

    const ev = async (expression) => {
      const r = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error('JS evaluate: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    };
    const waitFor = async (expression, timeout = 6000, label = expression) => {
      const start = Date.now();
      while (Date.now() - start < timeout) { try { if (await ev(expression)) return; } catch {} await sleep(100); }
      throw new Error('Тайм-аут ожидания: ' + label);
    };
    const shot = async (fileName) => {
      mkdirSync(SCREEN_DIR, { recursive: true });
      const r = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      writeFileSync(join(SCREEN_DIR, fileName), Buffer.from(r.data, 'base64'));
      return join(SCREEN_DIR, fileName);
    };
    await cdp.send('Page.navigate', { url: previewOrigin + scenario.url });
    await waitFor('document.readyState === "complete" && !!window.MAYAK', 7000, 'загрузка страницы');
    const details = await scenario.run({ ev, waitFor, shot });
    await sleep(250);
    const stubbed = await ev('window.__stubbedApiCalls || []');
    assert(state.apiNetwork.filter((r) => r.method === 'POST').length === 0, 'сетевой POST /api/*: ' + JSON.stringify(state.apiNetwork));
    assert(state.errors.length === 0, 'ошибки JS/консоли: ' + state.errors.join(' | '));
    assert(state.dialogs === 0, 'неожиданные alert/confirm: ' + state.dialogs);
    return { details, networkApi: state.apiNetwork, stubbedLocalCalls: stubbed, consoleErrors: state.errors.length, dialogs: state.dialogs };
  } finally {
    try { if (ws) ws.close(); } catch {}
    await new Promise((res) => { const t = setTimeout(res, 2000); chrome.once('exit', () => { clearTimeout(t); res(); }); chrome.kill('SIGKILL'); });
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

const openTiersExpr = `(()=>{const m=document.getElementById('tiersModal');if(!m)return false;const cs=getComputedStyle(m),r=m.getBoundingClientRect();return m.classList.contains('on')&&m.getAttribute('aria-hidden')==='false'&&cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0})()`;
const openFormExpr = `(()=>{const m=document.getElementById('formModal');if(!m)return false;const cs=getComputedStyle(m),r=m.getBoundingClientRect();return m.classList.contains('on')&&m.getAttribute('aria-hidden')==='false'&&cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0})()`;
const closedTiersExpr = `(()=>{const m=document.getElementById('tiersModal');return !m||(!m.classList.contains('on')&&m.getAttribute('aria-hidden')==='true')})()`;
const closedFormExpr = `(()=>{const m=document.getElementById('formModal');return !m.classList.contains('on')&&m.getAttribute('aria-hidden')==='true'})()`;

function modalSummary() {
  return `(()=>{const cards=[...document.querySelectorAll('#tmB > .tier')].map(c=>({title:c.querySelector('.tier-n').textContent.trim(),price:c.querySelector('.tier-p').textContent.replace(/\\s+/g,' ').trim()}));
    const own=document.getElementById('tmOwn'), tg=document.querySelector('#tmTg [data-own-toggle]');
    return {cards,ownHidden:own.hidden,ownVisible:!!own.offsetParent,ownText:own.innerText.replace(/\\s+/g,' ').trim(),tgExpanded:tg&&tg.getAttribute('aria-expanded'),ownSkuCount:document.querySelectorAll('#tiersModal [data-svc="obj-own"]').length,search:location.search};})()`;
}

const scenarios = [
  {
    name: '1. tiers=obj без kn: модалка, 3 цены, раскрытая выписка 990 ₽, ref и UTM сохранены; крестик и фон закрывают', width: 1280, height: 900,
    url: `/property/?tiers=obj&ref=${REF}&utm_source=ad_report&utm_medium=report&src=listing&from=cian`,
    async run({ ev, waitFor, shot }) {
      await waitFor(openTiersExpr, 5000, 'модаль tiers');
      const s = await ev(modalSummary());
      assert(s.cards.length === 3 && s.cards.map((x) => x.price).join('|') === '490 ₽|1 990 ₽|2 990 ₽', 'цены карточек: ' + JSON.stringify(s.cards));
      assert(!s.ownHidden && s.ownVisible && s.tgExpanded === 'true' && s.ownText.includes('990 ₽') && s.ownSkuCount === 1, 'блок выписки: ' + JSON.stringify(s));
      assert(await ev(`localStorage.getItem('mayak_ref')`) === REF, 'mayak_ref не сохранён');
      const utm = await ev(`JSON.parse(sessionStorage.getItem('mayak-utm')||'{}')`);
      assert(utm.utm_source === 'ad_report' && utm.utm_medium === 'report' && Object.keys(utm).every((k) => ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].includes(k)), 'UTM: ' + JSON.stringify(utm));
      assert(s.search.includes('tiers=obj') && s.search.includes(`ref=${REF}`), 'адресная строка изменилась: ' + s.search);
      await ev(`document.getElementById('tmOwn').scrollIntoView({block:'end',behavior:'auto'})`); await sleep(500);
      const screenshot = await shot('01-tiers-obj-desktop-1280.png');
      await ev(`document.querySelector('#tiersModal [data-close]').click()`);
      await waitFor(closedTiersExpr, 2000, 'закрытие крестиком');
      const closedByX = await ev(`!document.body.classList.contains('mopen')`);
      await ev(`document.querySelector('[data-tiers="obj"]').click()`);
      await waitFor(openTiersExpr, 2000, 'повторное открытие');
      await ev(`document.getElementById('tiersModal').click()`);
      await waitFor(closedTiersExpr, 2000, 'закрытие фоном');
      return { ...s, screenshot, closedByX, closedByBackdrop: true };
    },
  },
  {
    name: '2. tiers=obj с валидным kn: раскрытая выписка, подставленный kn в форме после клика; скриншоты mobile и формы', width: 390, height: 844,
    url: `/property/?tiers=obj&kn=77%3A01%3A0000000%3A123&ref=${REF}&utm_source=ad_report&utm_medium=report`,
    async run({ ev, waitFor, shot }) {
      await waitFor(openTiersExpr, 5000, 'модаль tiers');
      assert(await ev(`sessionStorage.getItem('mayak-kn')`) === KN, 'kn не сохранён в sessionStorage');
      const s = await ev(modalSummary());
      assert(!s.ownHidden && s.ownText.includes('990 ₽'), 'на mobile выписка не раскрыта');
      await sleep(500);
      const mobileShot = await shot('02-tiers-obj-mobile-390.png');
      await ev(`document.querySelector('#tmB .tier-go[data-svc="obj-fast"]').click()`);
      await waitFor(openFormExpr, 4000, 'форма выбранного варианта');
      assert(await ev(closedTiersExpr), 'окно тарифов не закрыто при открытии формы');
      const step1 = await ev(`document.getElementById('fmStep1').innerText.replace(/\\s+/g,' ')`);
      assert(step1.includes('490 ₽'), 'в форме экспресса нет 490 ₽: ' + step1);
      await ev(`document.getElementById('fmNext').click()`);
      await waitFor(`!!document.querySelector('#mForm [name="kad"]') && !!document.querySelector('#mForm [name="kad"]').offsetParent`, 3000, 'видимое поле КН');
      const kad = await ev(`document.querySelector('#mForm [name="kad"]').value`);
      assert(kad === KN, 'в форму подставился другой КН: ' + kad);
      assert(await ev(`localStorage.getItem('mayak_ref')`) === REF, 'ref потерян после открытия формы');
      assert((await ev(`JSON.parse(sessionStorage.getItem('mayak-utm')||'{}')`)).utm_source === 'ad_report', 'UTM потерян после открытия формы');
      await sleep(700);
      const formShot = await shot('04-selected-tier-form-with-kn.png');
      return { modalOwnExpanded: true, knInForm: kad, price: '490 ₽', mobileShot, formShot };
    },
  },
  {
    name: '3. Приоритет tiers=obj над нештатным zakaz=obj-fast (после 900 мс форма не открывается)', width: 1280, height: 900,
    url: `/property/?tiers=obj&zakaz=obj-fast&ref=${REF}`,
    async run({ ev, waitFor }) {
      await waitFor(openTiersExpr, 5000, 'модаль tiers');
      await sleep(1000);
      assert(await ev(closedFormExpr), 'при tiers=obj&zakaz открылась форма одного тарифа');
      await ev(`document.querySelector('#tmTg [data-own-toggle]').click()`);
      const collapsedManually = await ev(`document.getElementById('tmOwn').hidden && document.querySelector('#tmTg [data-own-toggle]').getAttribute('aria-expanded')==='false'`);
      await ev(`document.querySelector('#tmTg [data-own-toggle]').click()`);
      const reopenedManually = await ev(`!document.getElementById('tmOwn').hidden && document.querySelector('#tmTg [data-own-toggle]').getAttribute('aria-expanded')==='true'`);
      assert(collapsedManually && reopenedManually, 'штатный переключатель выписки не работает');
      return { modalOpen: true, singleTierFormOpen: false, waitedMs: 1000, collapsedManually, reopenedManually };
    },
  },
  {
    name: '4a. Регрессия ?zakaz=obj-fast: как прежде открывается форма экспресса 490 ₽', width: 1280, height: 900,
    url: `/property/?zakaz=obj-fast`,
    async run({ ev, waitFor }) {
      await waitFor(openFormExpr, 4000, 'форма zakaz=obj-fast');
      assert(await ev(closedTiersExpr), 'открылась модаль выбора вместо формы');
      const step1 = await ev(`document.getElementById('fmStep1').innerText.replace(/\\s+/g,' ')`);
      assert(step1.includes('490 ₽'), 'цена формы zakaz: ' + step1);
      return { formOpen: true, title: await ev(`document.getElementById('fmT').textContent`), has490: true };
    },
  },
  {
    name: '4b. Регрессия ?kn без tiers/zakaz: прокрутка без автооткрытия модалок', width: 1280, height: 900,
    url: `/property/?kn=77%3A01%3A0000000%3A123`,
    async run({ ev, waitFor }) {
      await sleep(1200);
      assert(await ev(`sessionStorage.getItem('mayak-kn')`) === KN, 'kn не сохранён');
      assert(await ev(closedTiersExpr) && await ev(closedFormExpr), 'при одном kn открылась модаль');
      const y = await ev('window.scrollY || window.pageYOffset || 0');
      assert(y > 0, 'прокрутка к проверке объекта не произошла: scrollY=' + y);
      return { scrollY: Math.round(y), modalOpen: false };
    },
  },
  {
    name: '4c. Обычный клик по [data-tiers="obj"]: блок выписки свёрнут; крестик закрывает', width: 1280, height: 900,
    url: `/property/`,
    async run({ ev, waitFor, shot }) {
      await ev(`document.querySelector('[data-tiers="obj"]').click()`);
      await waitFor(openTiersExpr, 3000, 'модаль по кнопке сайта');
      const s = await ev(modalSummary());
      assert(s.ownHidden && !s.ownVisible && s.tgExpanded === 'false', 'у сайтной кнопки блок выписки должен быть свёрнут');
      await sleep(500);
      const screenshot = await shot('03-site-button-own-collapsed.png');
      await ev(`document.querySelector('#tiersModal [data-close]').click()`);
      await waitFor(closedTiersExpr, 2000, 'закрытие сайтной модали');
      return { ...s, screenshot, closed: true };
    },
  },
  {
    name: '4d. Регрессия ?zakaz=obj-full: открывается форма расширенной 2 990 ₽', width: 1280, height: 900,
    url: `/property/?zakaz=obj-full`,
    async run({ ev, waitFor }) {
      await waitFor(openFormExpr, 4000, 'форма zakaz=obj-full');
      assert(await ev(closedTiersExpr), 'открылась модаль выбора вместо формы');
      const step1 = normSpace(await ev(`document.getElementById('fmStep1').innerText`));
      assert(step1.includes('2 990 ₽'), 'цена формы zakaz=obj-full: ' + step1);
      return { formOpen: true, title: await ev(`document.getElementById('fmT').textContent`), has2990: true };
    },
  },
  {
    name: '4e. Регрессия ?zakaz=obj-own: открывается форма выписки с полем файла', width: 1280, height: 900,
    url: `/property/?zakaz=obj-own`,
    async run({ ev, waitFor }) {
      await waitFor(openFormExpr, 4000, 'форма zakaz=obj-own');
      assert(await ev(closedTiersExpr), 'открылась модаль выбора вместо формы');
      const title = await ev(`document.getElementById('fmT').textContent`);
      assert(title.includes('Проверка вашей выписки'), 'заголовок формы выписки: ' + title);
      assert(await ev(`!!document.querySelector('#mForm input[type="file"]')`), 'в форме obj-own нет поля файла');
      return { formOpen: true, title, fileInput: true };
    },
  },
  {
    name: '5. Неизвестный tiers=something: никаких модалей и ошибок JS', width: 1280, height: 900,
    url: `/property/?tiers=something&ref=${REF}`,
    async run({ ev }) {
      await sleep(900);
      assert(await ev(closedTiersExpr) && await ev(closedFormExpr), 'при неизвестном tiers открылась модаль');
      return { modalOpen: false, errorsExpected: 0 };
    },
  },
  {
    name: '6. Mobile 390×844: tiers=obj, крестик и подложка закрывают, переполнения нет', width: 390, height: 844,
    url: `/property/?tiers=obj`,
    async run({ ev, waitFor }) {
      await waitFor(openTiersExpr, 5000, 'модаль mobile');
      const initialOverflow = await ev('document.documentElement.scrollWidth > innerWidth');
      assert(!initialOverflow, 'мобильное переполнение при открытой модели');
      await ev(`document.getElementById('tiersModal').click()`);
      await waitFor(closedTiersExpr, 2000, 'закрытие подложкой mobile');
      await ev(`document.querySelector('[data-tiers="obj"]').click()`);
      await waitFor(openTiersExpr, 2000, 'повтор mobile');
      await ev(`document.querySelector('#tiersModal [data-close]').click()`);
      await waitFor(closedTiersExpr, 2000, 'закрытие крестиком mobile');
      const finalOverflow = await ev('document.documentElement.scrollWidth > innerWidth');
      assert(!finalOverflow, 'мобильное переполнение после закрытия');
      return { initialOverflow, finalOverflow, closedBackdropAndX: true };
    },
  },
];

async function main() {
  const vitePort = await freePort();
  const preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let previewLog = '';
  preview.stdout.on('data', (d) => { previewLog += d.toString(); });
  preview.stderr.on('data', (d) => { previewLog += d.toString(); });
  const origin = `http://127.0.0.1:${vitePort}`;
  const results = [];
  try {
    let up = false;
    for (let i = 0; i < 80 && !up; i++) {
      try { const r = await fetch(origin + '/property/'); up = r.status === 200; } catch {}
      if (!up) await sleep(100);
    }
    assert(up, 'vite preview не поднялся: ' + previewLog);

    for (const scenario of scenarios) {
      const t0 = Date.now();
      try {
        const r = await runScenario(origin, scenario);
        results.push({ name: scenario.name, ok: true, ms: Date.now() - t0, ...r });
        console.log('PASS', scenario.name);
      } catch (e) {
        results.push({ name: scenario.name, ok: false, ms: Date.now() - t0, error: String(e.message || e) });
        console.log('FAIL', scenario.name, '—', e.message || e);
      }
    }

    const baseSrc = git('show', BASE_SHA + ':js/main.js');
    const curSrc = readFileSync(join(root, 'js/main.js'), 'utf8');
    const staticChecks = [];
    try {
      const blocks = assertProtectedUnchanged(curSrc, baseSrc);
      staticChecks.push({ name: 'protected-blocks-byte-identical', ok: true, blocks, changedLines: 0 });
      console.log('PASS защищённые блоки: 0 изменённых строк —', blocks.join(', '));
    } catch (e) { staticChecks.push({ name: 'protected-blocks-byte-identical', ok: false, error: e.message }); console.log('FAIL protected blocks:', e.message); }

    try {
      const diff = git('diff', '--unified=0', BASE_SHA, '--', 'js/main.js');
      const scope = assertAllowedJsDiff(diff, curSrc);
      const propDiff = git('diff', BASE_SHA, '--', 'property/index.html');
      assert(propDiff === '', 'property/index.html не должен меняться');
      staticChecks.push({ name: 'js-diff-scope', ok: true, ...scope, propertyIndexChanged: false });
      console.log('PASS границы diff: только openTiers/adFromQuery; property/index.html не менялся');
    } catch (e) { staticChecks.push({ name: 'js-diff-scope', ok: false, error: e.message }); console.log('FAIL diff scope:', e.message); }

    const tampers = [];
    try { assertProtectedUnchanged(baseSrc.replace('"pr": 490', '"pr": 491'), baseSrc); tampers.push({ ok: false }); } catch { tampers.push({ name: 'SVC price 490→491', ok: true }); }
    try {
      const mutated = baseSrc.replace('function openForm(kind,key){', 'function openForm(kind,key){ window.__tamper=1;');
      assertProtectedUnchanged(mutated, baseSrc); tampers.push({ ok: false });
    } catch { tampers.push({ name: 'openForm body mutation', ok: true }); }
    try { assertAllowedJsDiff('@@ -7,1 +7,1 @@\n-x\n+y\n', curSrc); tampers.push({ ok: false }); } catch { tampers.push({ name: 'diff outside allowed functions', ok: true }); }
    const tamperOk = tampers.every((x) => x.ok);
    console.log(tamperOk ? 'PASS контрольные подлоги пойманы: ' + tampers.map((x) => x.name).join(', ') : 'FAIL tamper self-check');
    staticChecks.push({ name: 'tamper-self-check', ok: tamperOk, tampers });

    const allOk = results.every((r) => r.ok) && staticChecks.every((r) => r.ok);
    const network = {
      realBrowserNetworkApiRequests: results.reduce((a, r) => a + (r.networkApi ? r.networkApi.length : 0), 0),
      realBrowserNetworkApiPost: results.reduce((a, r) => a + (r.networkApi ? r.networkApi.filter((x) => x.method === 'POST').length : 0), 0),
      localStubbedApplicationCallsByMethodPath: {},
      consoleErrorsTotal: results.reduce((a, r) => a + (r.consoleErrors || 0), 0),
    };
    results.forEach((r) => (r.stubbedLocalCalls || []).forEach((c) => { const k = c.method + ' ' + c.path; network.localStubbedApplicationCallsByMethodPath[k] = (network.localStubbedApplicationCallsByMethodPath[k] || 0) + 1; }));
    const report = { ok: allOk, node: process.version, base: BASE_SHA, results, staticChecks, network, screenshotsDir: SCREEN_DIR };
    mkdirSync(SCREEN_DIR, { recursive: true });
    writeFileSync(join(SCREEN_DIR, 'check-tiers-obj-results.json'), JSON.stringify(report, null, 2));
    console.log(`ИТОГ tiers=obj: browser ${results.filter((r) => r.ok).length}/${results.length}, static ${staticChecks.filter((r) => r.ok).length}/${staticChecks.length}, network POST /api = ${network.realBrowserNetworkApiPost}, console errors = ${network.consoleErrorsTotal}, код ${allOk ? 0 : 1}`);
    if (!allOk) process.exitCode = 1;
  } finally {
    preview.kill('SIGTERM');
    await new Promise((res) => { const t = setTimeout(() => { preview.kill('SIGKILL'); res(); }, 3000); preview.once('exit', () => { clearTimeout(t); res(); }); });
  }
}

main().catch((e) => { console.error('FATAL', e.stack || e); process.exitCode = 1; });
