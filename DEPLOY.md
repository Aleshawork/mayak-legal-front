# Деплой фронта Маяк на Yandex Cloud

Рекомендуемый хостинг: **Object Storage** (+ опционально CDN) — доступен из России без VPN.

Страницы: `/`, `/about`, `/property`, `/build`, `/realtors`, `/reports`, `/faq`, `/blog`, `/contacts`, `/legal`, `/pay`, `/account`, `/checkout`, `/unsubscribe`, `/payment/result` (return_url ЮKassa), `/privacy`, `/terms`, `/offer`, `/cookie`, `/404`, плюс `/pricing.md` и `/llms.txt`.

---

## Выкладка на бой — по шагам (решение 1370, § 3)

Боевой сайт собирает `.sourcecraft/ci.yaml` из репозитория **в SourceCraft** (`mayak-legal`), а не из GitHub.
SourceCraft получает `main` синхронизацией с GitHub (`mayak-legal-front`). Поэтому push на GitHub сам
сайт не выкладывает: выкладка — две ступени, и после неё — проверка, что на бою новая сборка.
Выкладывает владелец, по своему слову, принятую ветку.

**1. GitHub: ветка → `main`.** Только перемоткой: если `main` ушёл вперёд, git откажет — тогда стоп,
ветку сначала обновляют слиянием `main` и проверяют заново.

```bash
cd ~/mayak-legal-front &&
git fetch origin &&
git log --oneline -1 origin/<ветка> &&
git push origin origin/<ветка>:refs/heads/main &&
git fetch origin && git log --oneline -1 origin/main
```

Последняя строка должна показать голову ветки.

**2. SourceCraft: `main` с той же головой → `build-and-deploy`.**

1. SourceCraft → репозиторий `mayak-legal` → ветка `main`: последний коммит — та же голова, что в шаге 1.
   Если там прежний коммит — запустить синхронизацию с GitHub вручную и дождаться новой головы.
2. SourceCraft → **CI/CD** → запуск `build-and-deploy` на этом коммите: оба шага, `build` и `deploy`, зелёные.
   Если запуск не начался сам после синхронизации — запустить `build-and-deploy` на `main` вручную.
3. Ежедневная сборка в 09:00 мск собирает тот `main`, что есть в SourceCraft на это время, — на неё не рассчитывать.

**3. Проверка: на `www.mayak-legal.ru` боевая сборка равна голове `main`.**

```bash
cd ~/mayak-legal-front && git fetch origin && scripts/check-live.sh '<строка из нового кода>'
```

Скрипт берёт с боевого сайта `/property/`, находит `/assets/main-*.js` и ищет в нём строку, которой не было в
прежней сборке (её называет полоса в отчёте о выкладке). Код 0 и «СТРОКА ЕСТЬ» — на бою новая сборка;
«СТРОКИ НЕТ» — на бою старая: вернуться к шагу 2. Через 5–10 минут после зелёного `deploy` — повторить
(кеш браузера и CDN). Затем — короткая проба в браузере, как в наряде.

**Откат.** `git revert` выложенных коммитов в `main` (новым коммитом, без переписывания истории) и тот же
путь: шаг 1 (push `main`), шаг 2, шаг 3 со строкой, которой после отката быть не должно.

---

## Способ A — SourceCraft CI/CD (рекомендуется)

После push в `main` репозитория **в SourceCraft** сайт собирается и заливается в бакет автоматически.
Push на GitHub до SourceCraft доходит синхронизацией — порядок выше, «Выкладка на бой».

### 1. Бакет Object Storage

1. [Консоль Object Storage](https://console.yandex.cloud) → создать бакет `www.mayak-legal.ru`
2. Включить **хостинг сайта**, главная страница: `index.html`
3. Публичное чтение объектов

Если имя бакета другое — поменяйте `BUCKET_NAME` в [`.sourcecraft/ci.yaml`](.sourcecraft/ci.yaml).

### 2. Сервисный аккаунт

1. IAM → создать SA, например `mayak-front-deploy`
2. На каталог: роль `storage.editor` (для заливки файлов)

### 3. Сервисное подключение в SourceCraft

1. Репозиторий → **Настройки** → **Сервисные подключения** → **Новое**
2. Имя: `mayak-default` (как в `ci.yaml`)
3. Укажите каталог и сервисный аккаунт

Инструкция: [сервисные подключения](https://sourcecraft.dev/portal/docs/ru/sourcecraft/operations/service-connections)

### 4. Запуск деплоя

Конфиг уже в репозитории: `.sourcecraft/ci.yaml`.

```bash
git push origin main
```

В SourceCraft откройте **CI/CD** и дождитесь успешного workflow `build-and-deploy`.

Сайт: website-URL бакета, например  
`http://www.mayak-legal.ru.website.yandexcloud.net`

---

## Способ B — ручной деплой с ноутбука

### Сборка

```bash
npm install
npm run build
```

Готовая статика: `dist/`.

### Заливка скриптом

```bash
export YC_BUCKET=www.mayak-legal.ru
export AWS_ACCESS_KEY_ID=...        # статический ключ Object Storage
export AWS_SECRET_ACCESS_KEY=...
npm run deploy:yc
```

Нужен AWS CLI: `brew install awscli`.

---

## HTTPS и домен `mayak-legal.ru`

1. [Certificate Manager](https://console.yandex.cloud) — сертификат для `mayak-legal.ru` и `www`
2. [CDN](https://console.yandex.cloud) — origin = бакет, подключить сертификат и домен
3. DNS у регистратора — на CDN (как покажет консоль)
4. Отключить Cloudflare / Tilda, когда новый сайт стабильно открывается

---

## (Опционально) API Gateway

Если API уже на Yandex API Gateway, статику можно отдавать с того же домена из Object Storage через шлюз.

---

## Формы

Сейчас формы только UI (валидация + «заявка принята»), без отправки на сервер.  
Подключение к API лидов/оплаты — отдельный шаг.

---

## IndexNow — уведомление поисковиков

После каждой выкладки CI сообщает Bing и Яндексу (протокол IndexNow) адреса изменённых страниц.

- Ключ: `public/21651c3fd8526d32b05e661042ccf191.txt` — по протоколу лежит открыто в корне сайта, это не секрет. Ключ менять вместе с константой `KEY` в `scripts/indexnow.mjs`.
- Кубик `indexnow-prepare` (до выкладки) сравнивает собранные страницы из карты сайта с живыми и пишет список изменённых в `.indexnow-urls.txt` (вне `dist`).
- Если на сайте ещё нет файла-ключа, это первый запуск: отправляются все адреса карты сайта.
- Кубик `indexnow-send` (после выкладки) отправляет список на `api.indexnow.org` и `yandex.com/indexnow`.
- Оба кубика выкладку не роняют: любая ошибка остаётся строкой в журнале CI с префиксом `IndexNow:`.
- Ответы служб: 200/202 — принято; 403 — ключ не найден на сайте; 422 — адреса чужого хоста; 429 — слишком часто.
- Проверить вручную: `node scripts/indexnow.mjs prepare` после `npm run build`.
