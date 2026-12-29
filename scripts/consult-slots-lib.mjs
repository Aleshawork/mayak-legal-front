// Движок слотов консультации для локального dev/preview-мока и проверок.
// Правила 1-в-1 повторяют backend/consult_config.py и backend/slots_engine.py —
// на боевом сайте слоты всегда приходят с сервера (/api/consult/slots).

export const CONSULT_RULES = {
  durationMin: 45,
  workStartMin: 9 * 60,
  workEndMin: 20 * 60,
  minLeadSeconds: 24 * 3600,
  horizonDays: 60,
  priceRub: 5000,
  gridMode: 'segment', // 'segment' | 'fixed' | 'step15'
  stepMin: 15,
  // 0=Пн ... 6=Вс; пары [начало, конец] в минутах МСК
  exclusions: {
    0: [[600, 720], [1080, 1260]],
    1: [[600, 660]],
    2: [[780, 840]],
    3: [[840, 900], [1080, 1200]],
    4: [],
    5: [[1080, 1140]],
    6: [],
  },
}

export const MSK_OFFSET_MS = 3 * 3600 * 1000

export function dateStrParts(dateStr) {
  const [y, m, d] = String(dateStr).split('-').map(Number)
  return [y, m, d]
}

export function dateStrToUtcMidnightMs(dateStr) {
  const [y, m, d] = dateStrParts(dateStr)
  return Date.UTC(y, m - 1, d, 0, 0)
}

export function pyWeekday(dateStr) {
  return (new Date(dateStrToUtcMidnightMs(dateStr)).getUTCDay() + 6) % 7
}

export function todayMskStr(nowMs) {
  const d = new Date(nowMs + MSK_OFFSET_MS)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`
}

export function addDaysDateStr(dateStr, days) {
  return new Date(dateStrToUtcMidnightMs(dateStr) + days * 86400000).toISOString().slice(0, 10)
}

function subtractSegment(segs, cutA, cutB) {
  const out = []
  for (const [a, b] of segs) {
    if (cutB <= a || cutA >= b) {
      out.push([a, b])
      continue
    }
    if (a < cutA) out.push([a, Math.min(b, cutA)])
    if (cutB < b) out.push([Math.max(a, cutB), b])
  }
  return out.filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0])
}

export function freeSegmentsMinutes(dateStr, rules = CONSULT_RULES) {
  let segs = [[rules.workStartMin, rules.workEndMin]]
  for (const [ca, cb] of rules.exclusions[pyWeekday(dateStr)] || []) {
    segs = subtractSegment(segs, ca, cb)
  }
  return segs
}

export function candidateStartTs(dateStr, rules = CONSULT_RULES) {
  const baseSec = Math.floor((dateStrToUtcMidnightMs(dateStr) - MSK_OFFSET_MS) / 1000)
  const mins = []
  for (const [a, b] of freeSegmentsMinutes(dateStr, rules)) {
    if (rules.gridMode === 'segment') {
      for (let t = a; t + rules.durationMin <= b; t += rules.durationMin) mins.push(t)
    } else if (rules.gridMode === 'fixed') {
      for (let t = rules.workStartMin; t + rules.durationMin <= b && t + rules.durationMin <= rules.workEndMin; t += rules.durationMin) {
        if (t >= a && t + rules.durationMin <= b) mins.push(t)
      }
    } else if (rules.gridMode === 'step15') {
      let t = a
      if (t % rules.stepMin) t += rules.stepMin - (t % rules.stepMin)
      for (; t + rules.durationMin <= b; t += rules.stepMin) mins.push(t)
    }
  }
  const out = new Set()
  for (const m of mins) {
    const ts = baseSec + m * 60
    if (ts >= baseSec + rules.workStartMin * 60 && ts + rules.durationMin * 60 <= baseSec + rules.workEndMin * 60) {
      out.add(ts)
    }
  }
  return Array.from(out).sort((x, y) => x - y)
}

export function computeSlots(dateStr, nowMs, busy = [], rules = CONSULT_RULES) {
  const nowSec = Math.floor(nowMs / 1000)
  const durSec = rules.durationMin * 60
  const out = []
  for (const ts of candidateStartTs(dateStr, rules)) {
    if (ts < nowSec + rules.minLeadSeconds) continue
    const endTs = ts + durSec
    if (busy.some(([bs, be]) => ts < be && bs < endTs)) continue
    const time = formatHm(ts)
    const end = formatHm(endTs)
    out.push({
      time,
      end,
      ts,
      label: `${time}–${end}`,
      start_iso: `${dateStr}T${time}:00+03:00`,
      end_iso: `${dateStr}T${end}:00+03:00`,
    })
  }
  return out
}

export function formatHm(tsSec) {
  const d = new Date(tsSec * 1000 + MSK_OFFSET_MS)
  const p = (n) => String(n).padStart(2, '0')
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`
}

export function buildSlotsPayload(fromStr, toStr, nowMs, busy = []) {
  const today = todayMskStr(nowMs)
  const maxDay = addDaysDateStr(today, CONSULT_RULES.horizonDays - 1)
  let dFrom = fromStr && /^\d{4}-\d{2}-\d{2}$/.test(fromStr) ? fromStr : today
  let dTo = toStr && /^\d{4}-\d{2}-\d{2}$/.test(toStr) ? toStr : maxDay
  if (dFrom < today) dFrom = today
  if (dTo > maxDay) dTo = maxDay
  if (dTo < dFrom) dTo = dFrom
  const limitDay = addDaysDateStr(dFrom, 61)
  if (dTo > limitDay) dTo = limitDay

  const days = []
  for (let cur = dFrom; cur <= dTo; cur = addDaysDateStr(cur, 1)) {
    const slots = computeSlots(cur, nowMs, busy)
    days.push({ date: cur, weekday: pyWeekday(cur), count: slots.length, slots })
  }
  const nowMsk = new Date(nowMs + MSK_OFFSET_MS)
  const p = (n) => String(n).padStart(2, '0')
  const isoNow = `${nowMsk.getUTCFullYear()}-${p(nowMsk.getUTCMonth() + 1)}-${p(nowMsk.getUTCDate())}T${p(nowMsk.getUTCHours())}:${p(nowMsk.getUTCMinutes())}:${p(nowMsk.getUTCSeconds())}+03:00`
  return {
    ok: true,
    demo: true,
    duration_min: CONSULT_RULES.durationMin,
    min_lead_hours: CONSULT_RULES.minLeadSeconds / 3600,
    price_rub: CONSULT_RULES.priceRub,
    tz: 'Europe/Moscow',
    server_time_msk: isoNow,
    days,
  }
}
