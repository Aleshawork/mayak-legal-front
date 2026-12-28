// Проверка наряда 113: /property/?zakaz=land. Системный Node: PATH="/opt/homebrew/bin:$PATH".
// Режим базы до правки: node scripts/check-zakaz-land.mjs --baseline --screens-dir DIR
// Основной режим:       node scripts/check-zakaz-land.mjs --screens-dir DIR [--base SHA]
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtempSync, rmSync, mkdirSync, writeFileSync, readFileSync, chmodSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const hasFlag = (name) => args.includes(name);
const opt = (name, fallback = '') => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const BASELINE_MODE = hasFlag('--baseline');
const ORDER_BASE = 'f44511d3bc06e0061e96bbc6cd67a6921f0f2d74';
const BASE_SHA = opt('--base', ORDER_BASE);
const SCREEN_DIR = resolve(opt('--screens-dir', join(tmpdir(), 'mayak-113-screens')));
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const KN = '77:01:0000000:123';
const REF1 = 'ls-test113land0001';
const REF2 = 'ls-test113land0002';
const BASE_REGRESSION = {"s3a-tiers":{"tiersOpen":true,"formOpen":false,"ownHidden":false,"prices":["490 ₽","1 990 ₽","2 990 ₽"],"bodyMopen":true},"s3b-priority":{"tiersOpen":true,"formOpen":false,"bodyMopen":true,"knStored":"77:01:0000000:123"},"s4-obj-fast":{"formOpen":true,"title":"Проверка объекта · экспресс","kad":"77:01:0000000:123","hasDdLand":false,"has490":true,"step1Visible":true,"bodyMopen":true,"tiersOpen":false},"s5-obj-own":{"formOpen":true,"tiersOpen":false,"bodyMopen":true,"title":"Проверка вашей выписки","fileInputCount":1,"fileInputNames":["own"],"rowOwnCardHidden":false,"rowOwnToggleExpanded":"true","step1Visible":false,"step2Visible":true,"search":"?zakaz=obj-own"},"s6-unknown":{"formOpen":false,"tiersOpen":false,"bodyMopen":false}}; // Снято на чистой базе f44511d… до правки кода (режим --baseline).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function git(...a) { return execFileSync('git', a, { cwd: root, encoding: 'utf8' }); }
function assert(cond, message) { if (!cond) throw new Error(message); }
const normSpace = (s) => String(s || '').replace(/\s+/g, ' ').trim();

function protectOut(path) { chmodSync(path, 0o600); return path; }
function writeProtected(path, content) { writeFileSync(path, content, { mode: 0o600 }); return protectOut(path); }

async function freePort() {
  return new Promise((res, rej) => {
    const s = createServer();
    s.once('error', rej);
    s.listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); });
  });
}

// Текстовое вырезание блоков для статических проверок без зависимостей.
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
  return { text: src.slice(m.index, m.index + body.length), startLine, endLine: startLine + body.split('\n').length - 1 };
}
function ddStatements(src) {
  const out = [], re = /var\s+[A-Za-z0-9_$]+\s*=/g;
  let m;
  while ((m = re.exec(src))) {
    const piece = varStatement(src, m[0]);
    if (/\bDD_[A-Z0-9_]+/.test(piece)) out.push(piece);
    re.lastIndex = m.index + piece.length;
  }
  return [...new Set(out)].join('\n');
}
function protectedBlocks(src) {
  return {
    SVC: objectAssign(src, 'SVC'),
    FORMS: objectAssign(src, 'FORMS'),
    INC: objectAssign(src, 'INC'),
    DOCS: objectAssign(src, 'DOCS'),
    openForm: functionBlock(src, 'openForm').text,
    openTiers: functionBlock(src, 'openTiers').text,
    ddFieldsHtml: functionBlock(src, 'ddFieldsHtml').text,
    openModal: functionBlock(src, 'openModal').text,
    closeModal: functionBlock(src, 'closeModal').text,
    ESTATE_API: varStatement(src, 'var ESTATE_API='),
    DD_VARS: ddStatements(src),
    _verdict: /function\s+_verdict\s*\(/.test(src) ? functionBlock(src, '_verdict').text : '<absent>',
  };
}
function assertProtectedUnchanged(src, baseSrc) {
  const a = protectedBlocks(src), b = protectedBlocks(baseSrc), diffs = [];
  for (const k of Object.keys(b)) if (a[k] !== b[k]) diffs.push(k);
  if (diffs.length) throw new Error('Изменены защищённые блоки: ' + diffs.join(', '));
  return Object.keys(b);
}
function assertOnlyAdFromQueryDiff(diffText, src) {
  const r = functionBlock(src, 'adFromQuery');
  const bad = [];
  const re = /@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/g;
  let m;
  while ((m = re.exec(diffText))) {
    const start = +m[1], count = m[2] === undefined ? 1 : +m[2];
    for (let ln = start; ln < start + Math.max(count, 1); ln++) if (ln < r.startLine || ln > r.endLine) bad.push(ln);
  }
  if (bad.length) throw new Error('Изменены строки вне adFromQuery: ' + bad.join(', '));
  return { adFromQueryRange: r.startLine + '-' + r.endLine };
}
const FORBIDDEN_PREFIXES = ['/api/dd/case', '/api/lead', '/api/dd/commit', '/api/dd/upload-url', '/api/dd/start', '/api/listing', '/api/dd/lookup', '/api/dd/egrn'];
function isForbiddenCriticalPath(p) { return FORBIDDEN_PREFIXES.some((x) => String(p).startsWith(x)); }

// Слой 1: подменяется до любых скриптов страницы. Исходный window.fetch хранится в замыкании и НИ РАЗУ не вызывается.
const INIT_SCRIPT = `(() => {
  const nativeFetch = window.fetch ? window.fetch.bind(window) : null; // сохранён в замыкании, не вызывается ни для одного URL
  window.__guard = { mocked_form_loads: [], mocked_prices_gets: 0, forbidden_api_attempts: [], non_api_fetch_blocked: [] };
  const jsonResponse = (obj) => new Response(JSON.stringify(obj), { status: 200, headers: { 'Content-Type': 'application/json' } });
  window.fetch = function (input, init) {
    const url = typeof input === 'string' ? input : (input && input.url) || '';
    let p = '';
    try { p = new URL(url, location.href).pathname; } catch (e) { p = '/invalid-url'; }
    const method = String((init && init.method) || (input && input.method) || 'GET').toUpperCase();
    if (p.endsWith('/api/dd/form')) {
      let body = {};
      try { body = init && typeof init.body === 'string' ? JSON.parse(init.body) : {}; } catch (e) {}
      const t = body['тип_объекта'];
      window.__guard.mocked_form_loads.push({ method, path: p, typeIsLand: Array.isArray(t) && t.length === 1 && t[0] === 'участок_ИЖС' });
      return Promise.resolve(jsonResponse({ 'версия_анкеты': 'local-mock-113', 'вопросы': [] }));
    }
    if (method === 'GET' && p === '/api/prices') {
      window.__guard.mocked_prices_gets++;
      return Promise.resolve(jsonResponse([]));
    }
    if (p.indexOf('/api/') >= 0) {
      window.__guard.forbidden_api_attempts.push({ method, path: p });
      return Promise.reject(new Error('FORBIDDEN API CALL BLOCKED BY TEST'));
    }
    window.__guard.non_api_fetch_blocked.push({ method, path: p });
    return Promise.reject(new Error('NON-API FETCH BLOCKED BY TEST'));
  };
  void nativeFetch;
})();`;

class Cdp {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = [];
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
  const profile = mkdtempSync(join(tmpdir(), 'mayak113-chrome-'));
  const chrome = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=' + port, '--user-data-dir=' + profile,
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-component-update', '--disable-sync', '--disable-extensions',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
    '--window-size=' + scenario.width + ',' + scenario.height, 'about:blank',
  ], { stdio: 'ignore' });
  let ws, cdp;
  // Реальная сеть = сетевые события, которые не были продолжены/обслужены/оборваны внешним локальным CDP-сторожем.
  const netEvents = new Map(), handledByCdp = new Map();
  let nonHttpSchemeEvents = 0;
  const state = { real_non_get_blocked: [], errors: [], resourceErrors: [], dialogs: 0, cdpExternalAssetsMocked: 0 };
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
        if (u.protocol !== 'http:' && u.protocol !== 'https:') { nonHttpSchemeEvents++; return; } // data:/blob: — локальная память, не сеть
        netEvents.set(p.requestId, { method: p.request.method, host: u.host, path: u.pathname, isLocal: u.host === new URL(previewOrigin).host });
      } else if (method === 'Runtime.exceptionThrown') {
        state.errors.push('exception: ' + String(p.exceptionDetails.exception?.description || p.exceptionDetails.text || 'unknown').split('\n')[0]);
      } else if (method === 'Runtime.consoleAPICalled' && p.type === 'error') {
        state.errors.push('console.error: ' + p.args.map((a) => a.value || a.description || '').join(' ').slice(0, 200));
      } else if (method === 'Log.entryAdded' && p.entry.level === 'error') {
        state.resourceErrors.push(String(p.entry.text || '').slice(0, 200));
      } else if (method === 'Page.javascriptDialogOpening') {
        state.dialogs++;
        try { await cdp.send('Page.handleJavaScriptDialog', { accept: true }); } catch {}
      } else if (method === 'Fetch.requestPaused') {
        const id = p.requestId, methodName = p.request.method.toUpperCase();
        const u = new URL(p.request.url), isLocal = u.host === new URL(previewOrigin).host;
        try {
          if (methodName !== 'GET' && methodName !== 'HEAD') {
            handledByCdp.set(id, 'abort');
            state.real_non_get_blocked.push({ method: methodName, host: u.host, path: u.pathname });
            await cdp.send('Fetch.failRequest', { requestId: id, errorReason: 'Aborted' });
            return;
          }
          if (isLocal) {
            await cdp.send('Fetch.continueRequest', { requestId: id }); return; // локальная статика идёт штатно по loopback
          }
          handledByCdp.set(id, 'fulfill');
          state.cdpExternalAssetsMocked++;
          const ext = u.pathname.split('.').pop();
          const type = ext === 'css' ? 'text/css' : (ext === 'js' || ext === 'mjs' ? 'application/javascript' : (u.pathname.endsWith('/') ? 'text/html' : 'text/plain'));
          await cdp.send('Fetch.fulfillRequest', { requestId: id, responseCode: 200, responseHeaders: [{ name: 'content-type', value: type }], body: '' });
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
      chmodSync(SCREEN_DIR, 0o700);
      const r = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      return writeProtected(join(SCREEN_DIR, fileName), Buffer.from(r.data, 'base64'));
    };
    await cdp.send('Page.navigate', { url: previewOrigin + scenario.url });
    await waitFor('document.readyState === "complete" && !!window.MAYAK', 7000, 'загрузка страницы');
    const details = await scenario.run({ ev, waitFor, shot, baselineMode: BASELINE_MODE });
    await sleep(500); // даём последним асинхронным fetch/событиям сработать и убеждаемся, что после окна тоже нет запретов
    const g = await ev(`({
      mocked_form_loads: window.__guard.mocked_form_loads,
      mocked_prices_gets: window.__guard.mocked_prices_gets,
      forbidden_api_attempts: window.__guard.forbidden_api_attempts,
      non_api_fetch_blocked: window.__guard.non_api_fetch_blocked
    })`);
    const networkRows = [...netEvents.entries()].filter(([id]) => !handledByCdp.has(id)).map(([, v]) => v);
    const realNonGet = networkRows.filter((r) => r.method !== 'GET' && r.method !== 'HEAD');
    const realExternalGet = networkRows.filter((r) => r.isLocal !== true && (r.method === 'GET' || r.method === 'HEAD'));
    const allApiAttempts = g.forbidden_api_attempts.concat(networkRows.filter((r) => r.path.startsWith('/api/')).map((r) => ({ method: r.method, path: r.path })));
    const network = {
      mocked_form_loads: g.mocked_form_loads,
      mocked_form_loads_count: g.mocked_form_loads.length,
      mocked_prices_gets: g.mocked_prices_gets,
      forbidden_api_attempts: g.forbidden_api_attempts,
      forbidden_api_attempts_count: g.forbidden_api_attempts.length,
      non_api_fetch_blocked_count: g.non_api_fetch_blocked.length,
      blocked_attempts_to_case_lead_payment_lookup: allApiAttempts.filter((a) => isForbiddenCriticalPath(a.path)).length,
      api_network_attempts: allApiAttempts.length,
      real_network_non_get_count: realNonGet.length,
      real_non_get_blocked_count: state.real_non_get_blocked.length,
      real_external_get_count: realExternalGet.length,
      real_local_static_requests: networkRows.filter((r) => r.isLocal).length,
      cdpExternalAssetsMocked: state.cdpExternalAssetsMocked,
      nonHttpSchemeEvents,
      consoleJsErrors: state.errors,
      consoleResourceErrors: state.resourceErrors,
      unexpectedDialogs: state.dialogs,
    };
    assert(network.blocked_attempts_to_case_lead_payment_lookup === 0, 'попытки к case/lead/payment/lookup: ' + JSON.stringify(network));
    assert(network.forbidden_api_attempts_count === 0, 'forbidden_api_attempts не пуст: ' + JSON.stringify(g.forbidden_api_attempts));
    assert(network.real_network_non_get_count === 0 && network.real_non_get_blocked_count === 0, 'реальные не-GET запросы: ' + JSON.stringify(network));
    assert(network.real_external_get_count === 0, 'внешние GET вышли в сеть мимо локального мока: ' + JSON.stringify(network));
    assert(network.non_api_fetch_blocked_count === 0, 'не-API fetch попытки страницы: ' + JSON.stringify(g.non_api_fetch_blocked));
    assert(state.errors.length === 0 && state.resourceErrors.length === 0 && state.dialogs === 0, 'ошибки/диалоги: ' + JSON.stringify({ errors: state.errors, resourceErrors: state.resourceErrors, dialogs: state.dialogs }));
    return { details, network };
  } finally {
    try { if (ws) ws.close(); } catch {}
    await new Promise((res) => { const t = setTimeout(res, 2000); chrome.once('exit', () => { clearTimeout(t); res(); }); chrome.kill('SIGKILL'); });
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
}

const formOpenExpr = `(()=>{const m=document.getElementById('formModal');return m.classList.contains('on')&&m.getAttribute('aria-hidden')==='false'&&document.body.classList.contains('mopen')})()`;
const tiersOpenExpr = `(()=>{const m=document.getElementById('tiersModal');return !!m&&m.classList.contains('on')&&m.getAttribute('aria-hidden')!=='false'})()`;
const bodyMopenExpr = `document.body.classList.contains('mopen')`;
const commonFormStateExpr = `(()=>{const m=document.getElementById('formModal'), t=document.getElementById('tiersModal');return {
  formOpen:m.classList.contains('on')&&m.getAttribute('aria-hidden')==='false',tiersOpen:!!t&&t.classList.contains('on'),bodyMopen:document.body.classList.contains('mopen'),
  title:document.getElementById('fmT').textContent.trim(),kad:m.querySelector('[name="kad"]')?m.querySelector('[name="kad"]').value:null,
  ddLand:m.querySelector('[name="dd_land"]')?m.querySelector('[name="dd_land"]').value:null,
  submitText:m.querySelector('.submit')?m.querySelector('.submit').innerText.replace(/\\s+/g,' ').trim():null,
  noSurveyError:!m.innerText.includes('Не удалось загрузить вопросы'),search:location.search}})()`;

const scenarios = [
  {
    id: 's1-land-kn', name: '1. zakaz=land с kn/ref/UTM: форма участка, тип, kad, срок/кнопка, UTM, сеть; десктоп 1280×900', width: 1280, height: 900,
    url: `/property/?zakaz=land&kn=77%3A01%3A0000000%3A123&ref=${REF1}&utm_source=ad_report&utm_medium=report&utm_campaign=land&src=listing`,
    async run({ ev, waitFor, shot, baselineMode }) {
      await sleep(1200);
      if (baselineMode) {
        const opened = await ev(formOpenExpr);
        assert(!opened && !(await ev(bodyMopenExpr)), 'на базе zakaz=land уже открывает форму — база изменилась');
        return { landLinkOpened: false, formOpen: opened, bodyMopen: false, checkedAfterMs: 1200 };
      }
      await waitFor(formOpenExpr, 3000, 'форма land открыта');
      const s = await ev(commonFormStateExpr);
      assert(s.formOpen && s.bodyMopen && s.title === 'Проверка земельного участка под ИЖС', 'DOM формы land: ' + JSON.stringify(s));
      assert(s.kad === KN && s.ddLand === 'участок_ИЖС' && s.submitText.includes('Перейти к оплате'), 'поля/кнопка land: ' + JSON.stringify(s));
      assert(!s.tiersOpen && s.noSurveyError, 'другие модалки или ошибка анкеты: ' + JSON.stringify(s));
      assert(await ev(`sessionStorage.getItem('mayak-kn')`) === KN, 'kn в sessionStorage неверен');
      assert(await ev(`localStorage.getItem('mayak_ref')`) === REF1, 'ref в localStorage неверен');
      const utm = await ev(`JSON.parse(sessionStorage.getItem('mayak-utm')||'{}')`);
      assert(utm.utm_source === 'ad_report' && utm.utm_medium === 'report' && utm.utm_campaign === 'land', 'UTM: ' + JSON.stringify(utm));
      assert(s.search.includes('utm_campaign=land'), 'адресная строка перезаписана: ' + s.search);
      await sleep(500);
      const step1Shot = await shot('01a-land-desktop-step1-price-1280.png');
      await ev(`document.getElementById('fmNext').click()`);
      await sleep(500);
      assert(await ev(`!!document.querySelector('#formModal [name="kad"]').offsetParent`) && (await ev(commonFormStateExpr)).kad === KN && (await ev(commonFormStateExpr)).noSurveyError, 'шаг 2 с видимым kad');
      const step2Shot = await shot('01b-land-desktop-step2-kad-1280.png');
      return { ...s, utmCampaign: utm.utm_campaign, step1Shot, step2Shot };
    },
  },
  {
    id: 's2-land-no-kn', name: '2. zakaz=land без kn: форма открыта, kad пустой и доступен, мобильный 390×844 без переполнения', width: 390, height: 844,
    url: `/property/?zakaz=land&ref=${REF2}&utm_source=ad_report&utm_medium=report&utm_campaign=land`,
    async run({ ev, waitFor, shot, baselineMode }) {
      await sleep(1200);
      if (baselineMode) {
        const opened = await ev(formOpenExpr);
        assert(!opened, 'на базе zakaz=land без kn уже открывает форму');
        return { landLinkOpened: false, formOpen: opened, checkedAfterMs: 1200 };
      }
      await waitFor(formOpenExpr, 3000, 'форма land без kn');
      const s = await ev(commonFormStateExpr);
      assert(s.formOpen && s.title === 'Проверка земельного участка под ИЖС' && s.ddLand === 'участок_ИЖС' && s.kad === '', 'состояние формы без kn: ' + JSON.stringify(s));
      assert(!s.search.includes('kn='), 'в URL неожиданно появился kn');
      assert(s.noSurveyError && await ev(`!document.querySelector('#formModal [name="kad"]').disabled`), 'поле kad disabled или ошибка анкеты');
      await sleep(500);
      const shotPath = await shot('02-land-mobile-390.png');
      await ev(`document.getElementById('fmNext').click()`);
      await sleep(400);
      assert(await ev(`!document.querySelector('#formModal [name="kad"]').disabled && !!document.querySelector('#formModal [name="kad"]').offsetParent`), 'на шаге 2 поле kad недоступно');
      const overflowStep2 = await ev('document.documentElement.scrollWidth > innerWidth');
      assert(!overflowStep2 && !(await ev('document.documentElement.scrollWidth > innerWidth')), 'горизонтальное переполнение mobile');
      return { ...s, mobileStep2KadAvailable: true, horizontalOverflow: false, screenshot: shotPath };
    },
  },
  {
    id: 's3a-tiers', name: '3а. Регрессия ?tiers=obj: выбор вариантов с раскрытой выпиской, форма закрыта', width: 1280, height: 900,
    url: `/property/?tiers=obj`,
    async run({ ev }) {
      await sleep(1200);
      const r = await ev(`(()=>{const t=document.getElementById('tiersModal'),f=document.getElementById('formModal'),o=document.getElementById('tmOwn');return {
        tiersOpen:t.classList.contains('on'),formOpen:f.classList.contains('on'),ownHidden:o.hidden,
        prices:[...document.querySelectorAll('#tmB > .tier .tier-p')].map(e=>e.textContent.replace(/\\s+/g,' ').trim()),bodyMopen:document.body.classList.contains('mopen')}})()`);
      assert(r.tiersOpen && !r.formOpen && r.ownHidden === false && r.prices.join('|') === '490 ₽|1 990 ₽|2 990 ₽', 'tiers=obj: ' + JSON.stringify(r));
      return r;
    },
  },
  {
    id: 's3b-priority', name: '3б. Приоритет tiers=obj над zakaz=land: через 1200 мс модаль выбора, форма закрыта', width: 1280, height: 900,
    url: `/property/?tiers=obj&zakaz=land&kn=77%3A01%3A0000000%3A123`,
    async run({ ev }) {
      await sleep(1200);
      const r = await ev(`(()=>{const t=document.getElementById('tiersModal'),f=document.getElementById('formModal');return {
        tiersOpen:t.classList.contains('on'),formOpen:f.classList.contains('on'),bodyMopen:document.body.classList.contains('mopen'),knStored:sessionStorage.getItem('mayak-kn')}})()`);
      assert(r.tiersOpen && !r.formOpen, 'приоритет нарушен: ' + JSON.stringify(r));
      return r;
    },
  },
  {
    id: 's4-obj-fast', name: '4. Регрессия ?zakaz=obj-fast&kn: форма экспресса с предзаполненным КН и 490 ₽', width: 1280, height: 900,
    url: `/property/?zakaz=obj-fast&kn=77%3A01%3A0000000%3A123`,
    async run({ ev }) {
      await sleep(1200);
      const r = await ev(`(()=>{const m=document.getElementById('formModal'),s1=document.getElementById('fmStep1');return {
        formOpen:m.classList.contains('on')&&m.getAttribute('aria-hidden')==='false',title:document.getElementById('fmT').textContent.trim(),
        kad:m.querySelector('[name="kad"]').value,hasDdLand:!!m.querySelector('[name="dd_land"]'),has490:s1.innerText.includes('490'),
        step1Visible:!s1.hidden,bodyMopen:document.body.classList.contains('mopen'),tiersOpen:!!document.getElementById('tiersModal')&&document.getElementById('tiersModal').classList.contains('on')}})()`);
      assert(r.formOpen && r.kad === KN && !r.hasDdLand && r.has490 && !r.tiersOpen, 'zakaz=obj-fast: ' + JSON.stringify(r));
      return r;
    },
  },
  {
    id: 's5-obj-own', name: '5. Регрессия ?zakaz=obj-own: DOM-признаки «до == после» относительно базы f44511d', width: 1280, height: 900,
    url: `/property/?zakaz=obj-own`,
    async run({ ev }) {
      await sleep(1200);
      return await ev(`(()=>{const m=document.getElementById('formModal'),t=document.getElementById('tiersModal'),rowOwn=document.getElementById('ownRowCard');
        const files=[...m.querySelectorAll('input[type="file"]')].map(i=>i.name);const step1=document.getElementById('fmStep1'),step2=document.getElementById('fmStep2');
        return {formOpen:m.classList.contains('on')&&m.getAttribute('aria-hidden')==='false',tiersOpen:!!t&&t.classList.contains('on'),bodyMopen:document.body.classList.contains('mopen'),
          title:document.getElementById('fmT').textContent.trim(),fileInputCount:files.length,fileInputNames:files,rowOwnCardHidden:rowOwn?rowOwn.hidden:null,
          rowOwnToggleExpanded:document.querySelector('[data-own-toggle][aria-controls="ownRowCard"]')?document.querySelector('[data-own-toggle][aria-controls="ownRowCard"]').getAttribute('aria-expanded'):null,
          step1Visible:step1? !step1.hidden:null,step2Visible:step2? !step2.hidden:null,search:location.search};})()`);
    },
  },
  {
    id: 's6-unknown', name: '6. Негатив ?zakaz=unknown: ни одна модалка не открыта, mopen нет', width: 1280, height: 900,
    url: `/property/?zakaz=unknown`,
    async run({ ev }) {
      await sleep(1200);
      const r = await ev(`({formOpen:document.getElementById('formModal').classList.contains('on'),tiersOpen:!!document.getElementById('tiersModal')&&document.getElementById('tiersModal').classList.contains('on'),bodyMopen:document.body.classList.contains('mopen')})`);
      assert(!r.formOpen && !r.tiersOpen && !r.bodyMopen, 'zakaz=unknown открыл окно: ' + JSON.stringify(r));
      return r;
    },
  },
];

async function main() {
  mkdirSync(SCREEN_DIR, { recursive: true });
  chmodSync(SCREEN_DIR, 0o700);
  const vitePort = await freePort();
  const preview = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(vitePort), '--strictPort'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  let previewLog = '';
  preview.stdout.on('data', (d) => { previewLog += d.toString(); });
  preview.stderr.on('data', (d) => { previewLog += d.toString(); });
  const origin = `http://127.0.0.1:${vitePort}`;
  const results = [];
  try {
    let up = false;
    for (let i = 0; i < 80 && !up; i++) { try { up = (await fetch(origin + '/property/')).status === 200; } catch {} if (!up) await sleep(100); }
    assert(up, 'vite preview не поднялся: ' + previewLog);

    for (const sc of scenarios) {
      const t0 = Date.now();
      try {
        const r = await runScenario(origin, sc);
        if (sc.id.startsWith('s1') || sc.id.startsWith('s2')) {
          // Для сценариев land форма открыта — штатный мок анкеты обязан сработать и проверить тип участка (в обычном режиме).
          if (!BASELINE_MODE) {
            assert(r.network.mocked_form_loads_count > 0, sc.id + ': не зафиксирован штатный mocked /api/dd/form при land');
            assert(r.network.mocked_form_loads.every((x) => x.method === 'POST' && x.typeIsLand === true), sc.id + ': тип_объекта в /api/dd/form не [\'участок_ИЖС\']: ' + JSON.stringify(r.network.mocked_form_loads));
          } else {
            assert(r.network.mocked_form_loads_count === 0, sc.id + ': на базе land форма не должна вызывать /api/dd/form');
          }
        }
        results.push({ id: sc.id, name: sc.name, ok: true, ms: Date.now() - t0, ...r });
        console.log('PASS', sc.name);
      } catch (e) {
        results.push({ id: sc.id, name: sc.name, ok: false, ms: Date.now() - t0, error: String(e.message || e) });
        console.log('FAIL', sc.name, '—', e.message || e);
      }
    }

    // Для s1/s2 details содержат пути скриншотов — сравниваются только регрессионные сценарии, без путей файлов.
    const regressionIds = ['s3a-tiers', 's3b-priority', 's4-obj-fast', 's5-obj-own', 's6-unknown'];
    const regNow = {};
    regressionIds.forEach((id) => { const r = results.find((x) => x.id === id); if (r && r.ok) regNow[id] = r.details; });
    if (!BASELINE_MODE && BASE_REGRESSION) {
      for (const id of regressionIds) {
        const same = JSON.stringify(regNow[id]) === JSON.stringify(BASE_REGRESSION[id]);
        if (!same) results.push({ id: 'compare-' + id, ok: false, error: 'DOM регрессии отличается от базы: ' + JSON.stringify({ before: BASE_REGRESSION[id], after: regNow[id] }) });
      }
      const okComp = regressionIds.every((id) => JSON.stringify(regNow[id]) === JSON.stringify(BASE_REGRESSION[id]));
      console.log(okComp ? 'PASS сценарии 3–6 (включая obj-own) «до == после» с фактического прогона базы f44511d' : 'FAIL сравнение регрессий до/после');
    }

    const staticChecks = [];
    try {
      execFileSync('git', ['merge-base', '--is-ancestor', ORDER_BASE, 'HEAD'], { cwd: root });
      const baseSrc = git('show', BASE_SHA + ':js/main.js'), curSrc = readFileSync(join(root, 'js/main.js'), 'utf8');
      const blocks = assertProtectedUnchanged(curSrc, baseSrc);
      const diff = git('diff', '--unified=0', BASE_SHA, '--', 'js/main.js');
      const scope = assertOnlyAdFromQueryDiff(diff, curSrc);
      const changed = functionBlock(curSrc, 'adFromQuery').text !== functionBlock(baseSrc, 'adFromQuery').text;
      assert(BASELINE_MODE ? !changed : changed, 'неожиданный статус изменения adFromQuery: ' + changed);
      const callOrderOk = /adFromQuery\(\);\s*adMockFromQuery\(\);\s*utmCatch\(\);/.test(curSrc);
      assert(callOrderOk && curSrc.includes('openTiers(\'obj\',true); return;'), 'нарушен порядок вызовов или ветка tiers=obj');
      staticChecks.push({ name: 'ancestry-protected-blocks-diff-scope', ok: true, base: BASE_SHA, ancestor103: ORDER_BASE, changedAdFromQuery: changed, blocks, ...scope, callOrderPreserved: true });
      console.log('PASS статика: ancestry 103 код 0; защищённые блоки неизменны; diff только adFromQuery; порядок вызовов сохранён');
    } catch (e) { staticChecks.push({ name: 'ancestry-protected-blocks-diff-scope', ok: false, error: e.message }); console.log('FAIL static:', e.message); }

    const tampers = [];
    try { assertProtectedUnchanged(git('show', BASE_SHA + ':js/main.js').replace('"pr": 2490', '"pr": 2491'), git('show', BASE_SHA + ':js/main.js')); tampers.push({ ok: false }); } catch { tampers.push({ name: 'SVC land price mutation', ok: true }); }
    try {
      const b = git('show', BASE_SHA + ':js/main.js');
      assertProtectedUnchanged(b.replace('function openTiers(id,openOwn){', 'function openTiers(id,openOwn){ window.__x=1;'), b); tampers.push({ ok: false });
    } catch { tampers.push({ name: 'openTiers protected block mutation', ok: true }); }
    try { assertOnlyAdFromQueryDiff('@@ -7,1 +7,1 @@\n-a\n+b\n', readFileSync(join(root, 'js/main.js'), 'utf8')); tampers.push({ ok: false }); } catch { tampers.push({ name: 'diff outside adFromQuery', ok: true }); }
    const predOk = isForbiddenCriticalPath('/api/dd/case') && isForbiddenCriticalPath('/api/dd/lookup') && isForbiddenCriticalPath('/api/lead') && !isForbiddenCriticalPath('/api/dd/form') && !isForbiddenCriticalPath('/api/prices');
    tampers.push({ name: 'critical-path-predicate self-test', ok: predOk });
    const tamperOk = tampers.every((x) => x.ok);
    console.log(tamperOk ? 'PASS подлоги и предикаты сетевого сторожа' : 'FAIL подлоги/предикаты');
    staticChecks.push({ name: 'tamper-and-guard-predicates', ok: tamperOk, tampers });

    const sum = (fn) => results.reduce((a, r) => a + (r.network ? fn(r.network) : 0), 0);
    const networkSummary = {
      mocked_form_loads: sum((n) => n.mocked_form_loads_count),
      mocked_prices_gets: sum((n) => n.mocked_prices_gets),
      blocked_attempts_to_case_lead_payment_lookup: sum((n) => n.blocked_attempts_to_case_lead_payment_lookup),
      forbidden_api_attempts: sum((n) => n.forbidden_api_attempts_count),
      forbidden_api_attempts_items: results.flatMap((r) => r.network ? r.network.forbidden_api_attempts : []),
      real_network_non_get_count: sum((n) => n.real_network_non_get_count),
      real_non_get_blocked_count: sum((n) => n.real_non_get_blocked_count),
      real_external_get_count: sum((n) => n.real_external_get_count),
      api_network_attempts: sum((n) => n.api_network_attempts),
      non_api_fetch_blocked_count: sum((n) => n.non_api_fetch_blocked_count),
      consoleJsErrors: sum((n) => n.consoleJsErrors.length),
      consoleResourceErrors: sum((n) => n.consoleResourceErrors.length),
      note: 'mocked_form_loads и mocked_prices_gets обслужены локальным моком без сети; остальные forbidden_api_attempts обязаны быть пустыми.',
    };
    const allOk = results.every((r) => r.ok) && staticChecks.every((s) => s.ok);
    const report = { ok: allOk, mode: BASELINE_MODE ? 'baseline-before-code' : 'branch-verification', node: process.version, base: BASE_SHA, networkSummary, results, staticChecks, objOwnBaseReference: BASE_REGRESSION ? BASE_REGRESSION['s5-obj-own'] : null };
    writeProtected(join(SCREEN_DIR, BASELINE_MODE ? 'baseline-results.json' : 'check-zakaz-land-results.json'), JSON.stringify(report, null, 2));
    console.log(`ИТОГ zakaz=land (${report.mode}): scenarios ${results.filter((r) => r.ok).length}/${results.length}, static ${staticChecks.filter((s) => s.ok).length}/${staticChecks.length}, blocked critical=0 check=${networkSummary.blocked_attempts_to_case_lead_payment_lookup}, real non-GET=${networkSummary.real_network_non_get_count}, forbidden=${networkSummary.forbidden_api_attempts}, JS errors=${networkSummary.consoleJsErrors}, код ${allOk ? 0 : 1}`);
    if (!allOk) process.exitCode = 1;
  } finally {
    preview.kill('SIGTERM');
    await new Promise((res) => { const t = setTimeout(() => { preview.kill('SIGKILL'); res(); }, 3000); preview.once('exit', () => { clearTimeout(t); res(); }); });
  }
}

main().catch((e) => { console.error('FATAL', e.stack || e); process.exitCode = 1; });
