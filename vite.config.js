import { defineConfig } from 'vite'
import { resolve, join } from 'path'
import { existsSync, readdirSync } from 'fs'
import { buildSlotsPayload, computeSlots, todayMskStr, addDaysDateStr } from './scripts/consult-slots-lib.mjs'

// Локальный mock записи на консультацию — ТОЛЬКО для `npm run dev` и `npm run preview`.
// В собранный боевой сайт не попадает. Холды живут в памяти процесса dev-сервера 30 минут,
// поэтому в двух вкладках можно проверить, что занятый слот закрывается для второго клиента.
const consultMockHolds = new Map()
function consultMockBusy(nowMs) {
  const busy = []
  for (const [id, h] of consultMockHolds) {
    if (h.expiresAt <= nowMs) { consultMockHolds.delete(id); continue }
    busy.push([Math.floor(h.ts / 1000), Math.floor((h.ts + 45 * 60000) / 1000)])
  }
  return busy
}
function readJsonBody(req) {
  return new Promise((resolveBody) => {
    let raw = ''
    req.on('data', (c) => { raw += c })
    req.on('end', () => {
      try { resolveBody(JSON.parse(raw || '{}')) } catch (_e) { resolveBody({}) }
    })
  })
}
function sendJson(res, status, obj) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(obj))
}
function consultDemoApi() {
  const attach = (server) => {
    server.middlewares.use('/api/consult', async (req, res) => {
      const url = new URL(req.url, 'http://localhost')
      const route = url.pathname.replace(/\/+$/, '') || '/'
      const method = (req.method || 'GET').toUpperCase()
      const nowMs = Date.now()

      if (method === 'GET' && (route === '/slots' || route === '/api/consult/slots')) {
        const payload = buildSlotsPayload(url.searchParams.get('from'), url.searchParams.get('to'), nowMs, consultMockBusy(nowMs))
        return sendJson(res, 200, payload)
      }
      if (method === 'POST' && (route === '/upload-url' || route === '/api/consult/upload-url')) {
        const b = await readJsonBody(req)
        const name = String(b.name || 'file.pdf').slice(0, 120)
        return sendJson(res, 200, {
          ok: true, demo: true, url: '',
          key: `consult-tmp/demo-${Date.now()}_${name.replace(/[^A-Za-z0-9._-]/g, '_')}`,
          name, size: b.size || 1,
        })
      }
      if (method === 'POST' && (route === '/book' || route === '/api/consult/book')) {
        const b = await readJsonBody(req)
        const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(b.email || ''))
        if (!b.name || String(b.name).trim().length < 2 || !emailOk || String(b.desc || '').trim().length < 30) {
          return sendJson(res, 400, { ok: false, error: 'Проверьте имя, почту и описание запроса (от 30 знаков).' })
        }
        if (!b.consent_pd?.['дано'] || !b.consent_offer?.['дано']) {
          return sendJson(res, 400, { ok: false, error: 'Отметьте согласие на обработку персональных данных и условия оферты.' })
        }
        const ts = Number(b.slot_ts || 0)
        if (!ts || ts * 1000 < nowMs + 24 * 3600 * 1000) {
          return sendJson(res, 409, { ok: false, code: 'slot_taken', error: 'Это время недоступно: записаться можно минимум за 24 часа. Выберите другой слот.' })
        }
        const dayStr = new Date(ts * 1000 + 3 * 3600 * 1000).toISOString().slice(0, 10)
        const free = computeSlots(dayStr, nowMs, consultMockBusy(nowMs)).some((s) => s.ts === ts)
        if (!free) {
          return sendJson(res, 409, { ok: false, code: 'slot_taken', error: 'Это время только что заняли. Выберите другой слот — расписание уже обновлено.' })
        }
        const id = 'DEMO-' + Math.floor(10000 + Math.random() * 89999)
        consultMockHolds.set(id, { ts: ts * 1000, expiresAt: nowMs + 30 * 60000, data: b })
        return sendJson(res, 200, { ok: true, id, demo: true })
      }
      if (method === 'POST' && (route === '/demo-paid' || route === '/api/consult/demo-paid')) {
        const b = await readJsonBody(req)
        const hold = consultMockHolds.get(b.id)
        if (!hold) return sendJson(res, 404, { ok: false, error: 'Демо-бронь не найдена или истекла' })
        const num = String(Math.floor(10000000000000 + Math.random() * 89999999999999))
        return sendJson(res, 200, { ok: true, telemost_url: `https://telemost.yandex.ru/j/${num}` })
      }
      return sendJson(res, 404, { ok: false, error: 'Маршрут не найден' })
    })
  }
  return {
    name: 'consult-demo-api',
    configureServer: attach,
    configurePreviewServer: attach,
  }
}

const pages = [
  'about', 'checklists', 'property', 'build', 'realtors', 'metodika', 'reports', 'reviews', 'faq', 'blog',
  'contacts', 'legal', 'pay', 'privacy', 'terms', 'offer', 'cookie', 'consent', 'refund', 'payment-terms', 'mailing',
  'account', 'checkout', 'unsubscribe', 'anketa', 'vybor', 'payment/result', 'payment/success', 'payment/fail', '404',
  'blog/vypiska-egrn', 'blog/zadatok-i-avans', 'blog/bankrotstvo-prodavca', 'blog/matkapital-doli-detej', 'blog/uchastok-izhs'
]
// Страницы статей, которые scripts/blog.mjs собрал из content/blog, подключаются сами.
for (const d of readdirSync('blog', { withFileTypes: true })) {
  const slug = 'blog/' + d.name
  if (d.isDirectory() && existsSync(join('blog', d.name, 'index.html')) && !pages.includes(slug)) pages.push(slug)
}

for (const d of readdirSync('reports', { withFileTypes: true })) {
  const slug = 'reports/' + d.name
  if (d.isDirectory() && existsSync(join('reports', d.name, 'index.html')) && !pages.includes(slug)) pages.push(slug)
}
function mpaSlashless() {
  const rewrite = (req) => {
    const raw = req.url || '/'
    const [pathname, query = ''] = raw.split('?')
    if (!pathname || pathname === '/' || pathname.includes('.') || pathname.endsWith('/')) return
    const slug = pathname.replace(/^\/+|\/+$/g, '')
    if (!pages.includes(slug)) return
    const indexFile = join(process.cwd(), slug, 'index.html')
    if (existsSync(indexFile)) {
      req.url = `/${slug}/${query ? `?${query}` : ''}`
    }
  }
  return {
    name: 'mpa-slashless',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        rewrite(req)
        next()
      })
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => {
        rewrite(req)
        next()
      })
    }
  }
}

// Object Storage website не отдаёт CORS. Vite вешает crossorigin на CSS/JS —
// браузер тогда не применяет стили (cssRules=0), хотя файл 200 OK.
function stripAssetCrossorigin() {
  return {
    name: 'strip-asset-crossorigin',
    transformIndexHtml: {
      order: 'post',
      handler(html) {
        return html
          .replace(/<script([^>]*?)\s+crossorigin(?:="[^"]*")?/g, '<script$1')
          .replace(/<link([^>]*?rel="stylesheet"[^>]*?)\s+crossorigin(?:="[^"]*")?/g, '<link$1')
          .replace(/<link([^>]*?)\s+crossorigin(?:="[^"]*")?([^>]*?rel="stylesheet")/g, '<link$1$2')
      }
    }
  }
}


// Хранилище Yandex отдаёт сайт и по http без перенаправления — браузер пишет «Не защищено».
// Первой строкой каждой страницы переводим посетителя на https (локальную разработку не трогаем).
function forceHttps() {
  const snippet = "<script>if(location.protocol==='http:'&&!/^(localhost|127\\.0\\.0\\.1)$/.test(location.hostname))location.replace('https://'+location.host+location.pathname+location.search+location.hash)</script>"
  return {
    name: 'force-https',
    transformIndexHtml: {
      order: 'pre',
      handler(html) { return html.replace(/<head>/i, '<head>\n  ' + snippet) }
    }
  }
}

export default defineConfig({
  appType: 'mpa',
  publicDir: 'public',
  plugins: [forceHttps(), mpaSlashless(), stripAssetCrossorigin(), consultDemoApi()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: Object.fromEntries([
        ['main', resolve(__dirname, 'index.html')],
        ...pages.map((name) => [
          name.replace(/\//g, '-'),
          resolve(__dirname, `${name}/index.html`)
        ])
      ])
    }
  },
  server: { port: 5173 }
})
