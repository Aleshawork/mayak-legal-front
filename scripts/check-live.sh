#!/usr/bin/env bash
# Боевая сборка на www.mayak-legal.ru равна голове main? (решение 1370, § 3)
#
#   scripts/check-live.sh 'строка-из-нового-кода' [страница]
#
# Берёт с боевого сайта страницу (по умолчанию /property/), находит в ней скрипт
# /assets/main-*.js, скачивает его и ищет в нём строку из нового кода. Строку выбирают
# из правки, которая выкладывается: её не было в прежней сборке, и она переживает
# минификацию (текст в кавычках, имя атрибута, надпись).
# Код 0 — строка есть, на бою новая сборка. Код 1 — строки нет: на бою старая сборка,
# SourceCraft ещё не собрал или не получил новый main. Код 2 — сайт не ответил.
set -uo pipefail

MARK="${1:-}"
PAGE="${2:-/property/}"
SITE="${MAYAK_SITE:-https://www.mayak-legal.ru}"   # MAYAK_SITE — только для пробы скрипта на локальной сборке
if [[ -z "${MARK}" ]]; then echo "Укажите строку из нового кода: scripts/check-live.sh 'строка'" >&2; exit 2; fi

HEAD_LOCAL=$(git rev-parse --short origin/main 2>/dev/null || echo '?')
HTML=$(curl -fsS --max-time 30 "${SITE}${PAGE}?nocache=$(date +%s)") || { echo "Сайт не ответил: ${SITE}${PAGE}" >&2; exit 2; }
ASSET=$(printf '%s' "${HTML}" | grep -o '/assets/main-[A-Za-z0-9_-]*\.js' | head -1)
if [[ -z "${ASSET}" ]]; then echo "На странице ${PAGE} нет /assets/main-*.js" >&2; exit 2; fi
JS=$(curl -fsS --max-time 60 "${SITE}${ASSET}") || { echo "Скрипт не скачался: ${SITE}${ASSET}" >&2; exit 2; }

echo "голова main на GitHub: ${HEAD_LOCAL}"
echo "скрипт на бою:         ${ASSET} ($(printf '%s' "${JS}" | wc -c | tr -d ' ') байт)"
# без конвейера: при pipefail grep -q, выйдя на первом совпадении, обрывал printf (SIGPIPE, 141)
# и давал ложное «старая сборка» (решение 1371, § 2, п. 1)
if grep -qF -- "${MARK}" <<< "${JS}"; then
  echo "СТРОКА ЕСТЬ: «${MARK}» — на бою новая сборка"
  exit 0
fi
echo "СТРОКИ НЕТ: «${MARK}» — на бою старая сборка (SourceCraft ещё не получил или не собрал новый main)"
exit 1
