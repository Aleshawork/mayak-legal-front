/* Новогоднее оформление сайта (слово владельца 01.12.2026).
   Модуль грузится из js/main.js только в сезон (NY_FROM–NY_TO) и не на страницах заказа,
   оплаты и юридических документов. Всё здесь — украшение: aria-hidden, без перехвата нажатий,
   при «уменьшить движение» — без анимации. */
import '../css/ny.css';

var NS = 'http://www.w3.org/2000/svg';
var REDUCE = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
function svgEl(tag, attrs, parent) {
  var e = document.createElementNS(NS, tag);
  for (var k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function hide(el) { el.setAttribute('aria-hidden', 'true'); el.setAttribute('focusable', 'false'); return el; }

/* ---------- 1. Снег в луче маяка (первый экран главной) ---------- */
function snowInBeam() {
  var svg = document.getElementById('heroBeam'), poly = document.getElementById('heroBeamPoly');
  if (!svg || !poly) return;
  var cv = hide(document.createElement('canvas')); cv.className = 'ny-snow';
  svg.parentNode.insertBefore(cv, svg.nextSibling);
  var ctx = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1), W = 0, H = 0, flakes = [], run = false, raf = 0;
  function mk(any) {
    return { x: Math.random() * W, y: any ? Math.random() * H : -6, r: 1.1 + Math.random() * 2.6,
             v: 0.25 + Math.random() * 0.9, d: Math.random() * 6.28, s: 0.4 + Math.random() * 0.8 };
  }
  function size() {
    var r = svg.getBoundingClientRect(); W = r.width; H = r.height;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.round(W * H / (W < 600 ? 1300 : 2100)); if (REDUCE) n = Math.round(n / 3);
    flakes = []; for (var i = 0; i < n; i++) flakes.push(mk(true));
  }
  function pts() {
    var p = (poly.getAttribute('points') || '').trim().split(/[\s,]+/).map(Number), o = [];
    for (var i = 0; i + 1 < p.length; i += 2) o.push([p[i], p[i + 1]]);
    return o;
  }
  function draw(move) {
    ctx.clearRect(0, 0, W, H);
    var P = pts(); if (P.length < 3) return;
    ctx.save(); ctx.beginPath(); ctx.moveTo(P[0][0], P[0][1]);
    for (var i = 1; i < P.length; i++) ctx.lineTo(P[i][0], P[i][1]);
    ctx.closePath(); ctx.clip();
    var ox = P[0][0], oy = P[0][1];
    for (var k = 0; k < flakes.length; k++) {
      var f = flakes[k];
      if (move) {
        f.y += f.v; f.d += 0.012 * f.s; f.x += Math.sin(f.d) * 0.35 - 0.08;
        if (f.y > H + 6 || f.x < -6) { flakes[k] = mk(false); continue; }
      }
      ctx.globalAlpha = Math.max(0.15, 1 - Math.hypot(f.x - ox, f.y - oy) / (W * 0.85));
      if (f.r > 3.1) {           /* крупные — шестилучевые снежинки */
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(f.d * 0.3);
        ctx.strokeStyle = '#B8740F'; ctx.lineWidth = 1.1; ctx.lineCap = 'round'; ctx.beginPath();
        for (var q = 0; q < 6; q++) { var a = q * 1.047; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * f.r * 1.6, Math.sin(a) * f.r * 1.6); }
        ctx.stroke(); ctx.restore();
      } else {                   /* мелкие — белые с тёплым ободком: на светлом луче чистый белый не виден */
        ctx.fillStyle = '#FFFFFF'; ctx.strokeStyle = 'rgba(184,116,15,.55)'; ctx.lineWidth = 0.9;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); ctx.stroke();
      }
    }
    ctx.restore();
  }
  function loop() { draw(true); raf = run ? requestAnimationFrame(loop) : 0; }
  function start() { if (REDUCE || run) return; run = true; raf = requestAnimationFrame(loop); }
  function stop() { run = false; if (raf) cancelAnimationFrame(raf); raf = 0; }
  size(); draw(false);
  window.addEventListener('resize', function () { size(); draw(false); });
  if (REDUCE) { setTimeout(function () { draw(false); }, 1200); return; }   /* луч доходит до места — рисуем один кадр */
  /* снег идёт, только пока первый экран виден и вкладка открыта */
  var visible = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; visible && !document.hidden ? start() : stop(); }).observe(svg);
  }
  document.addEventListener('visibilitychange', function () { document.hidden || !visible ? stop() : start(); });
  start();
}

/* ---------- 2. Гирлянда на маяке (первый экран) ---------- */
function lighthouseGarland() {
  var lh = $('#heroLh .lh-mark'); if (!lh) return;
  var g = svgEl('g', { 'class': 'ny-lhg' }, lh); hide(g);
  /* башня — трапеция: верх y≈84 (x 88.6–117.5), низ y≈169 (x 77–128.5); четыре витка сверху вниз */
  var turns = [[87, 92, 120, 104], [84, 114, 123, 127], [81, 137, 126, 150], [78, 159, 128, 168]];
  var cols = ['#FFB43A', '#FFF1C9', '#FF5A4E', '#FFB43A', '#7FE0A0', '#FFF1C9', '#6FB8FF'];
  var n = 0;
  turns.forEach(function (t) {
    var x1 = t[0], y1 = t[1], x2 = t[2], y2 = t[3], cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + 5;
    svgEl('path', { d: 'M' + x1 + ' ' + y1 + ' Q' + cx + ' ' + cy + ' ' + x2 + ' ' + y2, fill: 'none', stroke: '#0D3B54', 'stroke-width': '.55', opacity: '.85' }, g);
    for (var i = 1; i < 8; i++) {
      var u = i / 8, x = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * cx + u * u * x2, y = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * cy + u * u * y2;
      var c = cols[n % cols.length];
      var b = svgEl('circle', { cx: x.toFixed(2), cy: (y + 1.6).toFixed(2), r: '2.15', fill: c, 'class': 'ny-lb' }, g);
      b.style.setProperty('--c', c); b.style.setProperty('--d', (n * 0.11).toFixed(2) + 's');   /* бегущий огонь сверху вниз */
      n++;
    }
  });
}

/* ---------- 3. Украшенная ёлочка рядом с маяком ---------- */
function tree() {
  var host = document.getElementById('heroLh'); if (!host) return;
  var s = hide(svgEl('svg', { viewBox: '0 0 60 92', 'class': 'ny-tree' }));
  svgEl('rect', { x: 26.5, y: 78, width: 7, height: 10, rx: 1.5, fill: '#7A4A27' }, s);
  svgEl('path', { d: 'M30 6 L44 30 H38 L50 50 H42 L56 80 H4 L18 50 H10 L22 30 H16 Z', fill: '#1E6B4A' }, s);
  svgEl('path', { d: 'M30 6 L44 30 H38 L50 50 H42 L56 80 H30 Z', fill: '#185A3E' }, s);
  /* мишура */
  svgEl('path', { d: 'M20 34 Q31 40 41 33 M14 56 Q30 63 46 55', fill: 'none', stroke: '#F2C063', 'stroke-width': '1.4', 'stroke-linecap': 'round' }, s);
  /* игрушки и огоньки */
  var balls = [[24, 26, '#FF5A4E'], [36, 42, '#6FB8FF'], [20, 46, '#FFB43A'], [40, 66, '#FF5A4E'], [18, 70, '#7FE0A0'], [30, 58, '#FFF1C9'], [32, 30, '#FFF1C9'], [28, 72, '#FFB43A']];
  balls.forEach(function (b, i) {
    var c = svgEl('circle', { cx: b[0], cy: b[1], r: i < 5 ? 3.1 : 2.2, fill: b[2], 'class': 'ny-tl' }, s);
    c.style.setProperty('--d', (i * 0.23).toFixed(2) + 's');
  });
  svgEl('path', { d: 'M30 0 L32.4 5 L37.8 5.6 L33.8 9.2 L35 14.6 L30 11.8 L25 14.6 L26.2 9.2 L22.2 5.6 L27.6 5 Z', fill: '#FFC94D', 'class': 'ny-star' }, s);
  host.appendChild(s);
}

/* ---------- 3а. Маленький голубой снеговик рядом с ёлкой (слово владельца 01.12) ---------- */
function snowman() {
  var host = document.getElementById('heroLh'); if (!host) return;
  var s = hide(svgEl('svg', { viewBox: '0 0 40 56', 'class': 'ny-sm' }));
  var body = { fill: '#BFE0F7', stroke: '#6FA8D6', 'stroke-width': 1.3 };
  svgEl('ellipse', { cx: 20, cy: 54, rx: 15, ry: 2.2, fill: '#DCEBF5' }, s);                       /* тень-сугробик */
  svgEl('circle', Object.assign({ cx: 20, cy: 42, r: 12 }, body), s);
  svgEl('circle', Object.assign({ cx: 20, cy: 24, r: 8.5 }, body), s);
  svgEl('circle', Object.assign({ cx: 20, cy: 11, r: 6.5 }, body), s);
  svgEl('path', { d: 'M12.6 17.2 Q20 20.4 27.4 17.2 L27.8 19.6 Q20 23 12.2 19.6 Z M24.5 19.8 L27.5 27 L24.2 26.6 L22.6 20.6 Z', fill: '#E2574C' }, s);   /* шарф */
  svgEl('path', { d: 'M20 11.6 L27.2 13 L20 13.4 Z', fill: '#F28C28' }, s);                       /* нос-морковка */
  [[17.6, 9.4], [22.2, 9.4], [20, 23], [20, 27.4], [20, 38.4], [20, 43.4]].forEach(function (p, i) {
    svgEl('circle', { cx: p[0], cy: p[1], r: i < 2 ? 0.95 : 1.15, fill: '#0D3B54' }, s); });
  svgEl('path', { d: 'M12 25 L4 19 M28 25 L35 20', stroke: '#7A4A27', 'stroke-width': 1.4, 'stroke-linecap': 'round', fill: 'none' }, s);   /* руки-веточки */
  svgEl('path', { d: 'M13.6 6.4 H26.4 L25 5.2 V0.8 H15 V5.2 Z', fill: '#0D3B54' }, s);             /* шляпа */
  host.appendChild(s);
}

/* ---------- 4. Снежная шапка на слове «Маяк» ---------- */
function snowCaps() {
  var word = $('.hero .word'); if (!word) return;
  var tn = word.firstChild; if (!tn || tn.nodeType !== 3) return;
  var caps = [];
  function place() {
    caps.forEach(function (c) { c.remove(); }); caps = [];
    var cs = getComputedStyle(word), fs = parseFloat(cs.fontSize);
    var cv = document.createElement('canvas').getContext('2d'); cv.font = cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    /* базовая линия — по пустому inline-block в строке: его низ стоит ровно на ней */
    var probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    word.insertBefore(probe, tn.nextSibling);
    var wr = word.getBoundingClientRect(), base = probe.getBoundingClientRect().bottom; probe.remove();
    var text = tn.textContent;
    for (var i = 0; i < text.length; i++) {
      if (!text[i].trim()) continue;
      var r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1);
      var b = r.getBoundingClientRect(), m = cv.measureText(text[i]);
      /* верх самой буквы: высота прописной и строчной у шрифта Onest (замер 01.12: 0.707 и 0.53 кегля) — метрики холста врут на этом шрифте */
      var inkTop = base - fs * (/[А-ЯЁA-Z]/.test(text[i]) ? 0.707 : 0.53);
      var inkW = Math.max(m.actualBoundingBoxRight + m.actualBoundingBoxLeft, b.width * 0.6);
      var inkL = b.left - wr.left - (m.actualBoundingBoxLeft || 0);
      var h = fs * 0.14, w = inkW * 1.08;
      var s = hide(svgEl('svg', { viewBox: '0 0 100 24', preserveAspectRatio: 'none', 'class': 'ny-cap' }));
      /* сугроб: волнистый верх, ровный низ ложится на букву, справа капля */
      var seed = (i * 37) % 11;
      svgEl('path', { d: 'M1 21 C2 12 9 9 16 10 C20 4 30 3 36 7 C42 2 ' + (52 + seed) + ' 2 ' + (58 + seed) + ' 7 C66 3 78 5 82 10 C90 8 98 12 99 21 C92 22.5 86 21.5 80 22 C76 23 76 27 72 26.5 C69 26 70 22.5 66 22 C46 21 20 23 1 21 Z',
                       fill: '#FFFFFF', stroke: '#C9DBE6', 'stroke-width': '1.1', 'vector-effect': 'non-scaling-stroke' }, s);
      s.style.cssText = 'left:' + (inkL - (w - inkW) / 2).toFixed(1) + 'px;top:' + (inkTop - wr.top - h * 0.8).toFixed(1) + 'px;width:' + w.toFixed(1) + 'px;height:' + h.toFixed(1) + 'px';
      word.appendChild(s); caps.push(s);
    }
  }
  var t, go = function () { try { place(); } catch (x) {} };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(go);
  /* первый экран доезжает анимацией и подгрузкой шрифта — пересчёт, когда всё встало */
  window.addEventListener('load', go); setTimeout(go, 1500);
  if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(t); t = setTimeout(go, 120); }).observe(word);
  window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(go, 150); });
}

/* ---------- 5. Гирлянда-сигнал под шапкой: «С НОВЫМ ГОДОМ» азбукой Морзе ---------- */
var MORSE = { 'С': '-.-.', 'Н': '-.', 'О': '---', 'В': '.--', 'Ы': '-.--', 'М': '--', 'Г': '--.', 'Д': '-..' };
function morseUnits(msg) {      /* 1 — горит, 0 — пауза: точка 1, тире 3, внутри знака 1, между знаками 3, между словами 7 */
  var u = [];
  msg.split(' ').forEach(function (w, wi) {
    if (wi) u.push(0, 0, 0, 0, 0, 0, 0);
    w.split('').forEach(function (ch, ci) {
      if (ci) u.push(0, 0, 0);
      MORSE[ch].split('').forEach(function (sym, si) { if (si) u.push(0); u.push(1); if (sym === '-') u.push(1, 1); });
    });
  });
  u.push(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0);
  return u;
}
function headerGarland() {
  var head = $('.x .head') || $('.head'); if (!head) return;
  var wrap = document.createElement('div'); wrap.className = 'ny-garl';
  var s = svgEl('svg', { 'aria-hidden': 'true', focusable: 'false' }, null); wrap.appendChild(s);
  var gT = svgEl('g', {}, s); svgEl('title', {}, gT).textContent = 'Это азбука Морзе: маяк поздравляет вас с Новым годом';
  head.appendChild(wrap);
  var units = morseUnits('С НОВЫМ ГОДОМ'), bulbs = [], shift = 0;
  function build() {
    while (gT.childNodes.length > 1) gT.removeChild(gT.lastChild);
    [].slice.call(s.querySelectorAll('path')).forEach(function (p) { p.remove(); });
    var W = wrap.getBoundingClientRect().width, step = W < 600 ? 15 : 19, n = Math.floor(W / step), d = 'M0 2';
    for (var i = 0; i < n; i++) { var x0 = i * step, x1 = x0 + step; d += ' Q' + (x0 + step / 2) + ' 9 ' + x1 + ' 2'; }
    s.insertBefore(svgEl('path', { d: d, fill: 'none', stroke: '#2B4B5E', 'stroke-width': '1', opacity: '.55' }), gT);
    bulbs = [];
    for (var j = 0; j < n; j++) {
      var cx = j * step + step / 2;
      svgEl('rect', { x: cx - 1.6, y: 6.5, width: 3.2, height: 2.6, rx: .6, fill: '#2B4B5E' }, gT);
      bulbs.push(svgEl('ellipse', { cx: cx, cy: 12.6, rx: 3.3, ry: 4.4, 'class': 'ny-gb', fill: '#5E6F79' }, gT));
    }
    paint();
  }
  function paint() {
    for (var i = 0; i < bulbs.length; i++) {
      var on = units[(i + shift) % units.length] === 1;
      bulbs[i].setAttribute('fill', on ? '#FFC24D' : '#A8B6BF');
      bulbs[i].classList.toggle('on', on);
    }
  }
  build();
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(build, 150); });
  if (!REDUCE) setInterval(function () { if (!document.hidden) { shift = (shift + units.length - 1) % units.length; paint(); } }, 260);   /* сообщение бежит слева направо */
}

/* ---------- 6. Снежинка из символов сайта: дом, ключ, весы ---------- */
function flakeSvg(size) {
  var s = hide(svgEl('svg', { viewBox: '-50 -50 100 100', width: size, height: size }));
  var g = svgEl('g', { fill: 'none', stroke: 'currentColor', 'stroke-width': '2.4', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, s);
  for (var k = 0; k < 6; k++) {
    var a = svgEl('g', { transform: 'rotate(' + k * 60 + ')' }, g);
    svgEl('path', { d: 'M0 -8 V-30' }, a);
    svgEl('path', { d: 'M-6 -36 L0 -42 L6 -36 V-30 H-6 Z' }, a);                       /* домик на конце луча */
    svgEl('circle', { cx: -7, cy: -20, r: 3 }, a); svgEl('path', { d: 'M-4.6 -18.4 L-1 -16' }, a);   /* ключ */
    svgEl('path', { d: 'M3 -22 L9 -26 M5 -14 L9 -12' }, a);                               /* веточки */
  }
  svgEl('path', { d: 'M-7 0 H7 M0 -7 V3 M-7 0 L-10 5 H-4 Z M7 0 L4 5 H10 Z' }, g);       /* весы в центре */
  return s;
}
function flakes() {
  var spots = [['#path .sec-h', 150, 'right:-10px;top:-24px'], ['#prices .sec-h', 120, 'right:6%;top:-10px'],
               ['.x .page-h .wrap', 140, 'right:0;top:0'], ['#faq .sec-h', 110, 'right:4%;top:-6px']];
  spots.forEach(function (p) {
    var host = $(p[0]); if (!host) return;
    var f = flakeSvg(p[1]); f.setAttribute('class', 'ny-flake'); f.style.cssText = p[2];
    host.classList.add('ny-host'); host.insertBefore(f, host.firstChild);
  });
  /* значок сайта во вкладке — та же снежинка */
  var ic = $('link[rel="icon"][type="image/svg+xml"]');
  if (ic) {
    var x = flakeSvg(64); x.setAttribute('xmlns', NS); x.setAttribute('style', 'color:#E2A23B');
    x.querySelector('g').setAttribute('stroke-width', '5');
    ic.href = 'data:image/svg+xml,' + encodeURIComponent(x.outerHTML);
  }
}

/* ---------- 7. «Итог пути»: дом с огоньком в окне и венком на двери ---------- */
function pathHouse() {
  $$('.tl-end .tl-dot').forEach(function (dot) {
    var s = hide(svgEl('svg', { viewBox: '0 0 40 40', 'class': 'ny-house' }));
    svgEl('path', { d: 'M20 5 L36 18 H32 V35 H8 V18 H4 Z', fill: '#F2A93B' }, s);   /* кружок тёмный — дом светлый */
    svgEl('rect', { x: 11.5, y: 20, width: 7, height: 6.5, rx: 1, 'class': 'ny-win', fill: '#FFF1C9' }, s);
    svgEl('rect', { x: 22.5, y: 22, width: 6.5, height: 13, rx: 1, fill: '#0D3B54' }, s);
    svgEl('circle', { cx: 25.75, cy: 27.2, r: 2.9, fill: 'none', stroke: '#3FB37F', 'stroke-width': 1.8 }, s);   /* венок */
    svgEl('circle', { cx: 25.75, cy: 30.2, r: 1, fill: '#FF5A4E' }, s);
    svgEl('path', { d: 'M3 18.6 L20 4.6 L37 18.6', fill: 'none', stroke: '#FFFFFF', 'stroke-width': 2.2, 'stroke-linecap': 'round', opacity: '.95' }, s);   /* снег на крыше */
    dot.innerHTML = ''; dot.appendChild(s);
  });
}

/* ---------- 8. 404: «Даже в метель маяк покажет дорогу» ---------- */
function page404() {
  var h2 = $('#page-e404 h2'); if (!h2) return;
  var p = document.createElement('p'); p.className = 'ny-404';
  p.appendChild(flakeSvg(26)); p.appendChild(document.createTextNode('Даже в метель маяк покажет дорогу.'));
  h2.insertAdjacentElement('afterend', p);
}

[snowInBeam, lighthouseGarland, tree, snowman, snowCaps, headerGarland, flakes, pathHouse, page404].forEach(function (f) {
  try { f(); } catch (e) { if (window.console) console.warn('ny:', f.name, e); }   /* украшение не должно ронять сайт */
});
