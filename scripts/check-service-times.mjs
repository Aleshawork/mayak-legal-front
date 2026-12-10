// Проверка фактических сроков услуг после сборки: node scripts/check-service-times.mjs
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const read = (file) => readFileSync(join(root, file), 'utf8')
let checks = 0

function has(file, snippet) {
  checks++
  if (!read(file).includes(snippet)) throw new Error(`${file}: нет строки «${snippet}»`)
}

function hasNot(file, snippet) {
  checks++
  if (read(file).includes(snippet)) throw new Error(`${file}: осталась строка «${snippet}»`)
}

const fast = 'до 1 дня · 90% запросов — до 10 минут'
const own = 'до 10 минут'
const deep = 'до 2 дней · 90% запросов — до 2 часов'
const group = 'до 2 дней · 90% запросов: экспресс — до 10 минут, стандартная и расширенная — до 2 часов'

// Два каталога используются разными блоками: модалью тарифов и раскрывающимися строками.
has('js/main.js', `"pr": 490, "t": "${fast}"`)
has('js/main.js', `"pr": 990, "t": "${own}"`)
has('js/main.js', `"t": "${deep}"`)
has('js/main.js', `tierName: 'Экспресс', price: 490, priceText: '490 ₽', time: '${fast}'`)
has('js/main.js', `tierName: 'Стандартная', price: 1990, priceText: '1 990 ₽', time: '${deep}'`)
has('js/main.js', `tierName: 'Расширенная', price: 2990, priceText: '2 990 ₽', time: '${deep}'`)
has('js/main.js', `name: 'Проверка вашей выписки', price: 990, priceText: '990 ₽', time: '${own}'`)
has('js/main.js', `name: 'Проверка объекта', price: 490, priceText: 'от 490 ₽', time: '${group}'`)
has('js/main.js', '"s": "Бесплатно, ответ до 3 минут."')

for (const file of ['index.html', 'build/index.html']) {
  has(file, 'до 3 минут')
  has(file, group)
}
has('property/index.html', '<span class="tl-t">от 3 до 10 минут, бесплатно</span>')
has('property/index.html', '<span class="row-t">от 3 до 10 минут</span>')
has('property/index.html', '<span class="tl-t">от 10 минут</span>')
has('property/index.html', '<span class="row-t">от 10 минут</span>')
has('js/main.js', '"tMain": "Срок — до 10 минут", "tMax": "срок может быть увеличен до 1 дня в зависимости от ответа Росреестра"')
has('js/main.js', '"tMain": "Срок — до 2 часов", "tMax": "срок может быть увеличен до 2 дней в зависимости от ответа Росреестра"')
has('faq/index.html', 'Проверка вашей выписки — до 10 минут.')
hasNot('js/main.js', 'Проверка вашей выписки — до 1 дня')
hasNot('faq/index.html', 'Проверка вашей выписки — до 1 дня')
for (const file of [
  'js/main.js', 'index.html', 'property/index.html', 'build/index.html',
  'checklists/index.html', 'realtors/index.html', 'reports/index.html',
  'faq/index.html', 'anketa/index.html', 'public/pricing.md', 'public/llms-full.txt'
]) {
  hasNot(file, 'до 1 календарного дня')
  hasNot(file, 'до 2 календарных дней')
}
has('js/main.js', 'function tierTimeHtml(s)')
has('js/main.js', `'<div class="tier-t"><b>'+esc(s.tMain)+'</b><small>'+esc(s.tMax)+'</small></div>'`)
has('css/main.css', '.tier-t b{display:block;font-size:18px;')
has('css/main.css', '.tier-t small{display:block;margin-top:4px;')
has('dist/property/index.html', 'от 3 до 10 минут')
has('dist/property/index.html', '<span class="row-t">от 10 минут</span>')
has('property/index.html', `<th><b>Экспресс</b>490 ₽<small>${fast}</small></th>`)
has('property/index.html', `<th class="hl"><b>Стандартная</b>1 990 ₽<small>${deep}</small></th>`)
has('property/index.html', `<th><b>Расширенная</b>2 990 ₽<small>${deep}</small></th>`)
has('reports/index.html', deep)
has('realtors/index.html', '90% запросов: экспресс — до 10 минут, стандартная и расширенная — до 2 часов')
has('checklists/index.html', 'Экспресс — до 1 дня, 90% запросов — до 10 минут; стандартная и расширенная — до 2 дней, 90% запросов — до 2 часов')
has('public/pricing.md', fast)
has('public/pricing.md', deep)
has('public/llms-full.txt', fast)
has('public/llms-full.txt', deep)
has('public/llms.txt', 'проверка объявления (бесплатно, до 3 минут)')
has('content/blog/bank-proverka-ipoteka.md', 'за 3 минуты')
has('blog/bank-proverka-ipoteka/index.html', 'за 3 минуты')
has('dist/blog/bank-proverka-ipoteka/index.html', 'за 3 минуты')

// В пользовательских материалах проверки объявления не должно остаться прежних 30 минут.
for (const file of [
  'index.html', 'property/index.html', 'build/index.html', 'checklists/index.html',
  'faq/index.html', 'js/main.js', 'public/pricing.md', 'public/llms.txt',
  'public/llms-full.txt', 'content/blog/bank-proverka-ipoteka.md',
  'blog/bank-proverka-ipoteka/index.html', 'dist/index.html', 'dist/property/index.html',
  'dist/blog/bank-proverka-ipoteka/index.html'
]) {
  hasNot(file, 'до 30 минут')
  hasNot(file, 'за 30 минут')
}

// Контроль случайного дублирования двух формулировок в общем блоке.
hasNot('property/index.html', '90% запросов — до 2 часов · 90% запросов:')

// JSON-LD главной и FAQ остаётся валидным после синхронизации текстов.
for (const file of ['index.html', 'faq/index.html']) {
  const scripts = [...read(file).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  checks++
  if (!scripts.length) throw new Error(`${file}: нет JSON-LD`)
  for (const script of scripts) JSON.parse(script[1])
}

// Подлог: проверка обязана отклонить отсутствие нужной формулировки.
let negativeCaught = false
try {
  has('index.html', '90% запросов — до 5 секунд')
} catch (error) {
  negativeCaught = error.message.includes('до 5 секунд')
}
checks++
if (!negativeCaught) throw new Error('Контрольный подлог не пойман')

console.log(`Сроки услуг: ${checks} проверок, код 0; контрольный подлог пойман`)
