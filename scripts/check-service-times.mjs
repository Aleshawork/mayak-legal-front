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
const group = 'до 2 дней · 90% запросов: экспресс — до 10 минут, стандартная — до 2 часов, расширенная — до 5 часов'
const full = 'до 2 дней · 90% запросов — до 5 часов'
const landMain = 'Срок — до 2 часов'
const landNote = 'срок может быть увеличен до 3 рабочих дней в зависимости от ответа Росреестра'

// Два каталога используются разными блоками: модалью тарифов и раскрывающимися строками.
has('js/main.js', `"pr": 490, "t": "${fast}"`)
has('js/main.js', `"pr": 990, "t": "${own}"`)
has('js/main.js', `"t": "${deep}"`)
has('js/main.js', `tierName: 'Экспресс', price: 490, priceText: '490 ₽', time: '${fast}'`)
has('js/main.js', `tierName: 'Стандартная', price: 1990, priceText: '1 990 ₽', time: '${deep}'`)
has('js/main.js', `tierName: 'Расширенная', price: 2990, priceText: '2 990 ₽', time: '${full}'`)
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
has('property/index.html', `<th><b>Расширенная</b>2 990 ₽<small>${full}</small></th>`)
has('reports/index.html', full)
has('realtors/index.html', '90% запросов: экспресс — до 10 минут, стандартная — до 2 часов, расширенная — до 5 часов')
has('checklists/index.html', 'Экспресс — до 1 дня, 90% запросов — до 10 минут; стандартная и расширенная — до 2 дней; 90% запросов: стандартная — до 2 часов, расширенная — до 5 часов')
has('public/pricing.md', fast)
has('public/pricing.md', deep)
has('public/pricing.md', full)
has('public/llms-full.txt', fast)
has('public/llms-full.txt', deep)
has('public/llms-full.txt', full)
has('js/main.js', `"t": "до 2 часов", "tMain": "${landMain}", "tMax": "${landNote}"`)
has('js/main.js', `time: 'до 2 часов', timeMain: 'до 2 часов', timeNote: '${landNote}'`)
for (const file of ['index.html', 'build/index.html', 'property/index.html']) {
  has(file, `<span class="tl-t tl-t-land"><b>до 2 часов</b><small>${landNote}</small></span>`)
}
for (const file of ['build/index.html', 'property/index.html']) has(file, '<span class="row-t">до 2 часов</span>')
has('public/pricing.md', `| Проверка земельного участка под ИЖС | 2 490 ₽ | до 2 часов; ${landNote} |`)
hasNot('public/pricing.md', 'Проверка земельного участка под ИЖС — скоро')
hasNot('public/llms-full.txt', 'Проверка земельного участка под ИЖС — скоро')
has('dist/index.html', 'до 2 часов')
has('dist/property/index.html', 'до 2 часов')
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
for (const file of ['index.html', 'faq/index.html', 'realtors/index.html']) {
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

// Старые объединённые сроки и прежний срок участка не должны оставаться в пользовательских блоках.
for (const file of ['js/main.js', 'index.html', 'build/index.html', 'property/index.html', 'checklists/index.html', 'realtors/index.html', 'public/pricing.md', 'public/llms-full.txt']) {
  hasNot(file, 'стандартная и расширенная — до 2 часов')
}
hasNot('js/main.js', 'до 1 календарного дня после получения сведений')

console.log(`Сроки услуг: ${checks} проверок, код 0; контрольный подлог пойман`)

// Консультация с юристом: 45 минут, Яндекс Телемост, правило 24 часов (редакция 29.12.2026).
has('js/main.js', '"t": "продолжительность 45 минут"')
has('js/main.js', "time: '45 минут'")
has('js/main.js', '45 (сорок пять) минут')
has('offer/index.html', '45 (сорок пять) минут')
has('offer/index.html', 'Дата редакции: 29 декабря 2026 года')
has('public/pricing.md', '| Консультация с юристом онлайн | 5 000 ₽ | продолжительность 45 минут |')
has('public/llms-full.txt', '| Консультация с юристом онлайн | 5 000 ₽ | 45 минут |')
for (const file of ['js/main.js', 'offer/index.html', 'property/index.html', 'build/index.html', 'public/pricing.md', 'public/llms-full.txt']) {
  hasNot(file, 'продолжительность 1 час')
  hasNot(file, '1 (один) час')
}
has('js/main.js', "DD_OFFER_REV='оферта-2026-12-29'")
