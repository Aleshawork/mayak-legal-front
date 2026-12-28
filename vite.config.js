import { defineConfig } from 'vite'
import { resolve, join } from 'path'
import { existsSync, readdirSync } from 'fs'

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
  plugins: [forceHttps(), mpaSlashless(), stripAssetCrossorigin()],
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
