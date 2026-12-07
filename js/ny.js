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
/* Пауза на прокрутке (решение 1372): пока страница прокручивается и ещё 200 мс после — гирлянды, снег
   и прочие анимации оформления стоят; так прокрутка не делит кадр с перерисовкой украшений. */
var SCROLLING = false, scrollT = 0;
window.addEventListener('scroll', function () {
  if (!SCROLLING) { SCROLLING = true; document.documentElement.classList.add('ny-scrolling'); }
  clearTimeout(scrollT);
  scrollT = setTimeout(function () { SCROLLING = false; document.documentElement.classList.remove('ny-scrolling'); }, 200);
}, { passive: true });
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
    if (window.__nyDust) window.__nyDust(ctx, move);   /* пыль в сфокусированном луче (снеговик) */
    ctx.restore();
  }
  function loop() { if (!SCROLLING) draw(true); raf = run ? requestAnimationFrame(loop) : 0; }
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
  /* мягкое свечение — радиальный градиент на цвет, задан один раз (вместо filter: drop-shadow, решение 1372) */
  var defs = svgEl('defs', {}, g), gid = {};
  cols.forEach(function (c) { if (gid[c]) return; gid[c] = 'nyLbG' + Object.keys(gid).length;
    var rg = svgEl('radialGradient', { id: gid[c] }, defs);
    svgEl('stop', { offset: '0', 'stop-color': c, 'stop-opacity': '.85' }, rg);
    svgEl('stop', { offset: '.45', 'stop-color': c, 'stop-opacity': '.35' }, rg);
    svgEl('stop', { offset: '1', 'stop-color': c, 'stop-opacity': '0' }, rg); });
  var n = 0;
  turns.forEach(function (t) {
    var x1 = t[0], y1 = t[1], x2 = t[2], y2 = t[3], cx = (x1 + x2) / 2, cy = (y1 + y2) / 2 + 5;
    svgEl('path', { d: 'M' + x1 + ' ' + y1 + ' Q' + cx + ' ' + cy + ' ' + x2 + ' ' + y2, fill: 'none', stroke: '#0D3B54', 'stroke-width': '.55', opacity: '.85' }, g);
    for (var i = 1; i < 8; i++) {
      var u = i / 8, x = (1 - u) * (1 - u) * x1 + 2 * (1 - u) * u * cx + u * u * x2, y = (1 - u) * (1 - u) * y1 + 2 * (1 - u) * u * cy + u * u * y2;
      var c = cols[n % cols.length];
      var b = svgEl('g', { 'class': 'ny-lb' }, g);   /* свечение — подложка с градиентом, рисуется один раз (решение 1372) */
      svgEl('circle', { cx: x.toFixed(2), cy: (y + 1.6).toFixed(2), r: '6.5', fill: 'url(#' + gid[c] + ')' }, b);
      svgEl('circle', { cx: x.toFixed(2), cy: (y + 1.6).toFixed(2), r: '2.15', fill: c }, b);
      b.style.setProperty('--d', (n * 0.11).toFixed(2) + 's');   /* бегущий огонь сверху вниз */
      n++;
    }
  });
}

/* ---------- 3а. Голубой снеговик в конце слова «Маяк» (слово владельца 01.12) ----------
   Навёл курсор — маяк наводит на снеговика прожектор в два такта: сначала поворачивает и
   укорачивает луч (пятно ещё широкое и мягкое), потом фокусирует — пятно сжимается до снеговика,
   чуть проскакивает и встаёт; свет собирается и ярчает, фонарь разгорается, снеговик подсвечен
   с той стороны, где маяк, тень ложится на пол. Когда свет собрался — морковка покачивается,
   выскакивает, падает по параболе, отскакивает и замирает на полу; снеговик смотрит на неё.
   Убрал курсор — пятно расплывается, луч уходит назад (быстрее, чем пришёл).
   Морковка и взгляд снеговика остаются до перезагрузки страницы.
   Луч рисует js/main.js; сюда он отдаёт свои точки через window.mayakBeamFocus. */
var NY_REDUCE = REDUCE;
function snowman() {
  var word = $('.hero .word'), hero = document.getElementById('hero'), bsvg = document.getElementById('heroBeam'), bpoly = document.getElementById('heroBeamPoly');
  if (!word || !hero) return;
  var tn = word.firstChild; if (!tn || tn.nodeType !== 3) return;

  /* --- сам снеговик --- */
  var s = hide(svgEl('svg', { viewBox: '0 0 40 56', 'class': 'ny-sm' }));
  var defs = svgEl('defs', {}, s);
  var rim = svgEl('radialGradient', { id: 'nySmRim', cx: '0.82', cy: '0.38', r: '0.75' }, defs);
  svgEl('stop', { offset: '0', 'stop-color': '#FFE6A8', 'stop-opacity': '.95' }, rim);
  svgEl('stop', { offset: '.55', 'stop-color': '#FFD27A', 'stop-opacity': '.35' }, rim);
  svgEl('stop', { offset: '1', 'stop-color': '#FFD27A', 'stop-opacity': '0' }, rim);
  var blur = svgEl('filter', { id: 'nySmBlur', x: '-50%', y: '-200%', width: '200%', height: '500%' }, defs);
  svgEl('feGaussianBlur', { stdDeviation: '1.2' }, blur);
  var body = { fill: '#BFE0F7', stroke: '#6FA8D6', 'stroke-width': 1.3 };
  var shadow = svgEl('ellipse', { cx: 6, cy: 54.6, rx: 15, ry: 2.3, fill: '#0D3B54', filter: 'url(#nySmBlur)', opacity: 0 }, s);   /* тень от маяка — влево */
  svgEl('ellipse', { cx: 22, cy: 54, rx: 17, ry: 2.2, fill: '#DCEBF5' }, s);
  svgEl('circle', Object.assign({ cx: 20, cy: 42, r: 12 }, body), s);
  svgEl('circle', Object.assign({ cx: 20, cy: 24, r: 8.5 }, body), s);
  var head = svgEl('g', { 'class': 'ny-head' }, s);
  svgEl('circle', Object.assign({ cx: 20, cy: 11, r: 6.5 }, body), head);
  var pupils = svgEl('g', {}, head);
  svgEl('circle', { cx: 17.6, cy: 9.4, r: 0.95, fill: '#0D3B54' }, pupils);
  svgEl('circle', { cx: 22.2, cy: 9.4, r: 0.95, fill: '#0D3B54' }, pupils);
  svgEl('path', { d: 'M13.6 6.4 H26.4 L25 5.2 V0.8 H15 V5.2 Z', fill: '#0D3B54' }, head);             /* шляпа */
  svgEl('path', { d: 'M12.6 17.2 Q20 20.4 27.4 17.2 L27.8 19.6 Q20 23 12.2 19.6 Z M24.5 19.8 L27.5 27 L24.2 26.6 L22.6 20.6 Z', fill: '#E2574C' }, s);   /* шарф */
  [[20, 23], [20, 27.4], [20, 38.4], [20, 43.4]].forEach(function (p) { svgEl('circle', { cx: p[0], cy: p[1], r: 1.15, fill: '#0D3B54' }, s); });
  svgEl('path', { d: 'M12 25 L4 19 M28 25 L35 20', stroke: '#7A4A27', 'stroke-width': 1.4, 'stroke-linecap': 'round', fill: 'none' }, s);   /* руки-веточки */
  /* подсветка со стороны маяка */
  var lit = svgEl('g', { opacity: 0, style: 'mix-blend-mode:screen' }, s);
  [[20, 42, 12], [20, 24, 8.5], [20, 11, 6.5]].forEach(function (c) { svgEl('circle', { cx: c[0], cy: c[1], r: c[2], fill: 'url(#nySmRim)' }, lit); });
  /* морковка: внешняя группа падает (вращение вокруг середины), внутренняя покачивается на носу */
  var fall = svgEl('g', { 'class': 'ny-nose' }, s), wob = svgEl('g', {}, fall);
  svgEl('path', { d: 'M18.6 10.4 L32 12.7 L18.6 14.6 Z', fill: '#FF8A1F', stroke: '#C9611A', 'stroke-width': 0.6, 'stroke-linejoin': 'round' }, wob);
  svgEl('path', { d: 'M22 11.3 L22.6 13.7 M25.4 11.9 L25.9 13.3 M28.6 12.4 L28.9 13', stroke: '#C9611A', 'stroke-width': 0.55, 'stroke-linecap': 'round' }, wob);
  svgEl('path', { d: 'M18.8 11.3 L16.4 9.6 M18.8 12.6 L16 12.4 M18.8 13.7 L16.6 15.2', stroke: '#3F9B52', 'stroke-width': 0.9, 'stroke-linecap': 'round' }, wob);
  var cShadow = svgEl('ellipse', { cx: 44, cy: 54.4, rx: 7, ry: 1.3, fill: '#0D3B54', opacity: 0, filter: 'url(#nySmBlur)' }, s);
  word.appendChild(s);

  function place() {
    var fs = parseFloat(getComputedStyle(word).fontSize), last = tn.textContent.length - 1, g = GLYPH_TOP[tn.textContent[last]] || { l: 0, w: 0.45 };
    var probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    word.insertBefore(probe, tn.nextSibling);
    var wr = word.getBoundingClientRect(), base = probe.getBoundingClientRect().bottom - wr.top; probe.remove();
    var r = document.createRange(); r.setStart(tn, last); r.setEnd(tn, last + 1);
    var right = r.getBoundingClientRect().left - wr.left + (g.l + g.w) * fs;   /* правый край чернил «к» */
    var h = fs * 0.56, w = h * 40 / 56;
    s.style.cssText = 'left:' + (right + fs * 0.07).toFixed(1) + 'px;top:' + (base - h * 54.5 / 56).toFixed(1) + 'px;width:' + w.toFixed(1) + 'px;height:' + h.toFixed(1) + 'px';
  }
  var tm, go = function () { try { place(); } catch (x) {} };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(go);
  window.addEventListener('load', go); setTimeout(go, 1500);
  if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(tm); tm = setTimeout(go, 120); }).observe(word);

  /* --- свет: слои поверх луча main.js в той же системе координат --- */
  var bdefs = bsvg.querySelector('defs') || svgEl('defs', {}, bsvg);
  var hot = svgEl('radialGradient', { id: 'nyHot' }, bdefs);
  svgEl('stop', { offset: '0', 'stop-color': '#FFF6DC', 'stop-opacity': '.95' }, hot);
  svgEl('stop', { offset: '.45', 'stop-color': '#FFD98A', 'stop-opacity': '.55' }, hot);
  svgEl('stop', { offset: '1', 'stop-color': '#F2A93B', 'stop-opacity': '0' }, hot);
  var lampG = svgEl('radialGradient', { id: 'nyLamp' }, bdefs);
  svgEl('stop', { offset: '0', 'stop-color': '#FFF3CF', 'stop-opacity': '.9' }, lampG);
  svgEl('stop', { offset: '1', 'stop-color': '#FFD27A', 'stop-opacity': '0' }, lampG);
  var pen = svgEl('polygon', { fill: 'url(#hbG)', opacity: 0 });   /* полутень — мягкий край луча */
  bsvg.insertBefore(pen, bpoly);
  var spot = svgEl('ellipse', { fill: 'url(#nyHot)', opacity: 0 }, bsvg);
  var glow = svgEl('circle', { fill: 'url(#nyLamp)', opacity: 0 }, bsvg);

  /* --- два такта: a — поворот и длина, f — фокус (может чуть проскочить за 1) --- */
  var st = { a: 0, f: 0 }, tw = {}, rafT = 0, dropT = 0, fell = false;
  var easeIO = function (u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  var easeBack = function (u) { var c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };   /* с проскоком */
  var easeOut = function (u) { return 1 - Math.pow(1 - u, 3); };
  function anim(key, to, dur, delay, ease, done) {
    tw[key] = { from: st[key], to: to, t0: performance.now() + (delay || 0), dur: dur, ease: ease, done: done };
    if (!rafT) rafT = requestAnimationFrame(step);
  }
  function step(now) {
    var busy = false;
    Object.keys(tw).forEach(function (key) {
      var t = tw[key]; if (!t) return;
      var u = (now - t.t0) / t.dur; if (u < 0) { busy = true; return; }
      if (u >= 1) { st[key] = t.to; tw[key] = null; if (t.done) t.done(); return; }
      st[key] = t.from + (t.to - t.from) * t.ease(u); busy = true;
    });
    rafT = busy ? requestAnimationFrame(step) : 0;
  }

  window.mayakBeamFocus = function (pts, p) {
    var a = st.a, f = st.f;
    if (a <= 0.001 && f <= 0.001) { pen.setAttribute('opacity', 0); spot.setAttribute('opacity', 0); glow.setAttribute('opacity', 0); lit.setAttribute('opacity', 0); shadow.setAttribute('opacity', 0); window.__nyBeam = null; return pts; }
    var q = pts.split(' ').map(Number), hb = hero.getBoundingClientRect(), sb = s.getBoundingClientRect();
    var mx = (q[2] + q[4]) / 2, my = (q[3] + q[5]) / 2;
    var L0 = Math.hypot(mx - p.x, my - p.y) || 1, W0 = Math.hypot(q[2] - q[4], q[3] - q[5]) / 2, A0 = Math.atan2(my - p.y, mx - p.x);
    var tx = sb.left - hb.left + sb.width * 0.5, ty = sb.top - hb.top + sb.height * 0.5;
    var L1 = Math.hypot(tx - p.x, ty - p.y) || 1, R = sb.height * 0.6, A1 = Math.atan2(ty - p.y, tx - p.x);
    var dA = ((A1 - A0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    var A = A0 + dA * a, L = L0 + (L1 - L0) * a;
    /* пока луч поворачивает и укорачивается, он держит свой обычный угол раскрытия (не «шар»), и только к концу
       первого такта собирается в широкое мягкое пятно; второй такт — резкость */
    var Wwide = R * 2.4, W = (L * W0 / L0) * (1 - a) + Wwide * a; W = W + (R - W) * f;
    W = Math.max(R * 0.82, W);
    var ux = Math.cos(A), uy = Math.sin(A), nx = -uy, ny = ux, cx = p.x + ux * L, cy = p.y + uy * L, E = 1.15;   /* пятно чуть вытянуто вдоль луча */
    function shape(Wk, back) {
      var o = [p.x + nx * back, p.y + ny * back, cx + nx * Wk, cy + ny * Wk];
      for (var j = 1; j < 24; j++) {
        var t = Math.PI / 2 - Math.PI * j / 24, c = Math.cos(t), sn = Math.sin(t);
        o.push(cx + (ux * c * E + nx * sn) * Wk, cy + (uy * c * E + ny * sn) * Wk);
      }
      o.push(cx - nx * Wk, cy - ny * Wk, p.x - nx * back, p.y - ny * back);
      return o.map(function (v) { return v.toFixed(1); }).join(' ');
    }
    var ff = Math.min(1, Math.max(0, f));
    pen.setAttribute('points', shape(W * 1.14, 4)); pen.setAttribute('opacity', (0.32 * a * a).toFixed(3));
    var deg = (A * 180 / Math.PI).toFixed(1);
    spot.setAttribute('cx', cx.toFixed(1)); spot.setAttribute('cy', cy.toFixed(1)); spot.setAttribute('rx', (W * E * 1.05).toFixed(1)); spot.setAttribute('ry', (W * 1.05).toFixed(1));
    spot.setAttribute('transform', 'rotate(' + deg + ' ' + cx.toFixed(1) + ' ' + cy.toFixed(1) + ')'); spot.setAttribute('opacity', (0.15 * a + 0.75 * ff).toFixed(3));
    glow.setAttribute('cx', p.x.toFixed(1)); glow.setAttribute('cy', p.y.toFixed(1)); glow.setAttribute('r', Math.max(26, R * 0.9).toFixed(1)); glow.setAttribute('opacity', (0.85 * ff).toFixed(3));
    lit.setAttribute('opacity', (0.95 * ff).toFixed(3)); shadow.setAttribute('opacity', (0.22 * ff).toFixed(3));
    window.__nyBeam = { px: p.x, py: p.y, ux: ux, uy: uy, L: L, W: W, k: ff };
    return shape(W, 3);
  };

  /* пыль в сфокусированном луче: частицы текут к снеговику и гаснут к краям пучка (рисует снег-в-луче) */
  var dust = []; for (var i = 0; i < 70; i++) dust.push({ t: Math.random(), s: Math.random() * 2 - 1, v: 0.05 + Math.random() * 0.12, r: 0.7 + Math.random() * 1.5, ph: Math.random() * 6.3 });
  window.__nyDust = function (ctx, move) {
    var b = window.__nyBeam; if (!b || b.k < 0.05) return;
    for (var j = 0; j < dust.length; j++) {
      var d = dust[j];
      if (move) { d.t += d.v / 60; d.ph += 0.03; if (d.t > 1) { d.t = 0.08; d.s = Math.random() * 2 - 1; } }
      var half = 3 + (b.W - 3) * d.t, off = d.s * half * 0.92 + Math.sin(d.ph) * 2;
      var x = b.px + b.ux * b.L * d.t - b.uy * off, y = b.py + b.uy * b.L * d.t + b.ux * off;
      ctx.globalAlpha = b.k * (1 - Math.abs(d.s)) * Math.min(1, d.t * 4) * 0.9;
      ctx.fillStyle = '#FFFDF4'; ctx.beginPath(); ctx.arc(x, y, d.r, 0, 6.283); ctx.fill();
    }
  };

  /* --- морковка --- */
  function puff(x, y) {
    for (var j = 0; j < 6; j++) {
      var c = svgEl('circle', { cx: x, cy: y, r: 0.9 + Math.random() * 0.8, fill: '#FFFFFF', stroke: '#C9DBE6', 'stroke-width': 0.3 }, s);
      var ang = Math.PI * (1.05 + Math.random() * 0.9), dist = 3 + Math.random() * 4;
      var an = c.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(' + (Math.cos(ang) * dist).toFixed(2) + 'px,' + (Math.sin(ang) * dist).toFixed(2) + 'px)', opacity: 0 }],
                         { duration: 520 + Math.random() * 200, easing: 'cubic-bezier(.2,.7,.4,1)', fill: 'forwards' });
      an.onfinish = (function (el) { return function () { el.remove(); }; })(c);
    }
  }
  function dropCarrot() {
    if (fell) return; fell = true; s.classList.add('fell');
    if (NY_REDUCE) { fall.setAttribute('transform', 'translate(26 40.6) rotate(174 25.3 12.5)'); cShadow.setAttribute('opacity', 0.25); pupils.setAttribute('transform', 'translate(.7 .9)'); return; }
    /* 1. покачивается на носу */
    wob.style.transformBox = 'view-box'; wob.style.transformOrigin = '18.6px 12.5px';
    var w = wob.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-9deg)' }, { transform: 'rotate(7deg)' }, { transform: 'rotate(-6deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0deg)' }],
                        { duration: 460, easing: 'ease-in-out' });
    w.onfinish = function () {
      /* 2. выскакивает и падает по параболе, вращаясь вокруг середины; 3. отскок, скольжение, замирает */
      var cx0 = 25.3, cy0 = 12.5, vx = 38, vy = -14, g = 300, tLand, frames = [], T = 1.25, dt = 0.02;
      var yFloor = 54 - 2.1 - cy0;                                       /* середина морковки, лежащей на полу */
      tLand = (-vy + Math.sqrt(vy * vy + 2 * g * yFloor)) / g;
      var xLand = vx * tLand, rotLand = 470;
      for (var t = 0; t <= T + 1e-9; t += dt) {
        var x, y, r;
        if (t <= tLand) { x = vx * t; y = vy * t + 0.5 * g * t * t; r = rotLand * t / tLand; }
        else {
          var u = t - tLand, b1 = 0.16, b2 = 0.09;
          if (u < b1) { var k = u / b1; x = xLand + 3 * k; y = yFloor - 4.2 * Math.sin(Math.PI * k); r = rotLand + 40 * k; }
          else if (u < b1 + b2) { var k2 = (u - b1) / b2; x = xLand + 3 + 1.5 * k2; y = yFloor - 1.3 * Math.sin(Math.PI * k2); r = rotLand + 40 + 14 * k2; }
          else { var k3 = Math.min(1, (u - b1 - b2) / 0.25), e = 1 - Math.pow(1 - k3, 3); x = xLand + 4.5 + 1.8 * e; y = yFloor; r = rotLand + 54 + 4 * e; }
        }
        frames.push({ transform: 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px) rotate(' + r.toFixed(1) + 'deg)', offset: Math.min(1, t / T) });
      }
      /* последний кадр — ровно в конце: иначе анимация «доезжает» до исходного места и морковка возвращается на нос */
      frames[frames.length - 1].offset = 1;
      fall.style.transformBox = 'view-box'; fall.style.transformOrigin = cx0 + 'px ' + cy0 + 'px';
      fall.animate(frames, { duration: T * 1000, easing: 'linear', fill: 'forwards' });
      setTimeout(function () {
        puff(cx0 + xLand, 54);
        cShadow.setAttribute('cx', (cx0 + xLand + 4).toFixed(1));
        cShadow.animate([{ opacity: 0 }, { opacity: 0.25 }], { duration: 300, fill: 'forwards' });
        /* снеговик замечает: смотрит вниз на морковку и наклоняет голову */
        pupils.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(.7px,.9px)' }], { duration: 380, delay: 220, easing: 'ease-out', fill: 'forwards' });
        head.style.transformBox = 'view-box'; head.style.transformOrigin = '20px 17px';
        head.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(6deg)' }], { duration: 700, delay: 380, easing: 'ease-out', fill: 'forwards' });
      }, tLand * 1000);
    };
  }

  function enter(e) {
    clearTimeout(dropT); clearTimeout(back);
    if (NY_REDUCE) { st.a = 1; st.f = 1; dropCarrot(); return; }
    anim('a', 1, 900, 0, easeIO);
    anim('f', 1, 950, 650, easeBack, function () { dropT = setTimeout(dropCarrot, 220); });   /* свет собрался — и через миг морковка */
    if (e && e.pointerType === 'touch') back = setTimeout(leave, 1600 + 2400);   /* на телефоне наведения нет: касание — и через пару секунд обратно */
  }
  function leave() {
    clearTimeout(dropT);
    if (NY_REDUCE) { st.a = 0; st.f = 0; return; }
    anim('f', 0, 400, 0, easeOut);                 /* расфокус */
    anim('a', 0, 1200, 250, easeIO);               /* и луч уходит назад */
  }
  var back = 0;
  s.addEventListener('pointerenter', enter);
  s.addEventListener('pointerleave', function (e) { if (!e || e.pointerType !== 'touch') leave(); });
}

/* ---------- 4. Снег на слове «Маяк» — по рельефу букв ---------- */
/* Верхний край каждой буквы шрифта Onest 800, снят по пикселям 01.12: l — отступ чернил от левого края
   буквы, w — ширина чернил, p — высота верхнего края над базовой линией в 49 точках (всё в долях кегля). */
var GLYPH_TOP = {"М":{"l":0.086,"w":0.684,"p":[0.706,0.708,0.708,0.708,0.708,0.708,0.708,0.708,0.708,0.708,0.686,0.66,0.636,0.606,0.582,0.556,0.53,0.506,0.48,0.456,0.426,0.402,0.376,0.35,0.326,0.336,0.362,0.388,0.412,0.442,0.468,0.494,0.518,0.544,0.57,0.596,0.624,0.65,0.676,0.702,0.708,0.708,0.708,0.708,0.708,0.708,0.708,0.708,0.708]},"а":{"l":0.05,"w":0.438,"p":[0.178,0.216,0.232,0.426,0.442,0.458,0.466,0.478,0.486,0.492,0.498,0.502,0.506,0.51,0.514,0.518,0.52,0.524,0.526,0.528,0.528,0.53,0.532,0.532,0.532,0.532,0.532,0.532,0.532,0.532,0.53,0.53,0.528,0.526,0.522,0.52,0.516,0.512,0.506,0.5,0.492,0.486,0.474,0.466,0.45,0.436,0.412,0.384,0.312]},"я":{"l":0.036,"w":0.43,"p":[0.004,0.016,0.412,0.438,0.458,0.468,0.48,0.486,0.494,0.498,0.504,0.508,0.512,0.514,0.516,0.518,0.52,0.522,0.524,0.524,0.526,0.526,0.526,0.526,0.526,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528]},"к":{"l":0.068,"w":0.442,"p":[0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.3,0.312,0.326,0.338,0.352,0.364,0.378,0.394,0.404,0.42,0.434,0.446,0.46,0.472,0.486,0.5,0.512,0.526,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.528,0.018,0.002]}};
function snowCaps() {
  var word = $('.hero .word'); if (!word) return;
  var tn = word.firstChild; if (!tn || tn.nodeType !== 3) return;
  var layer = null;
  function place() {
    if (layer) layer.remove();
    var fs = parseFloat(getComputedStyle(word).fontSize);
    var probe = document.createElement('span'); probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    word.insertBefore(probe, tn.nextSibling);
    var wr = word.getBoundingClientRect(), base = probe.getBoundingClientRect().bottom - wr.top; probe.remove();
    layer = hide(svgEl('svg', { width: wr.width, height: wr.height, 'class': 'ny-cap' }));
    layer.style.cssText = 'left:0;top:0;overflow:visible';
    var text = tn.textContent, T = 0.072, N;
    for (var i = 0; i < text.length; i++) {
      var g = GLYPH_TOP[text[i]]; if (!g) continue;
      var r = document.createRange(); r.setStart(tn, i); r.setEnd(tn, i + 1);
      var x0 = r.getBoundingClientRect().left - wr.left + g.l * fs, p = g.p; N = p.length - 1;
      var dx = g.w / N, run = [];
      /* толщина снега: на ровном — полная, на крутом склоне — сходит на нет; у земли снега нет */
      var th = p.map(function (y, k) {
        var sl = Math.abs((p[Math.min(N, k + 1)] - p[Math.max(0, k - 1)]) / (2 * dx));
        return y > 0.25 ? T * Math.max(0, 1 - sl / 1.3) * (0.85 + 0.3 * Math.abs(Math.sin(i * 7 + k * 1.7))) : 0;
      });
      for (var k = 0; k <= N + 1; k++) {
        if (k <= N && th[k] > 0.006) { run.push(k); continue; }
        if (run.length > 2) drawRun(run, p, th, x0, dx, fs, base);
        run = [];
      }
      drift(p, x0, dx, fs, base);
    }
    word.appendChild(layer);
  }
  function drawRun(run, p, th, x0, dx, fs, base) {
    var X = function (k) { return x0 + k * dx * fs; }, Y = function (v) { return base - v * fs; };
    var a = run[0], z = run[run.length - 1], d = 'M' + X(a - 0.6).toFixed(1) + ' ' + Y(p[a] - 0.01).toFixed(1);
    /* верх сугроба: сглаженная кривая над краем буквы, с небольшим свесом по краям */
    for (var j = 0; j < run.length; j++) {
      var k = run[j], top = p[k] + th[k];
      if (j > 0 && j < run.length - 1) top = (p[k - 1] + th[k - 1] + 2 * top + p[k + 1] + th[k + 1]) / 4;
      d += ' L' + X(k).toFixed(1) + ' ' + Y(top).toFixed(1);
    }
    d += ' L' + X(z + 0.6).toFixed(1) + ' ' + Y(p[z] - 0.01).toFixed(1);
    for (var q = run.length - 1; q >= 0; q--) d += ' L' + X(run[q]).toFixed(1) + ' ' + Y(p[run[q]] - 0.012).toFixed(1);   /* низ лежит на букве */
    svgEl('path', { d: d + ' Z', fill: '#FFFFFF', stroke: '#C9DBE6', 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, layer);
  }
  /* сугроб в выемке: внутри «М» между ножками и в развилке «к» снег копится на дне */
  function drift(p, x0, dx, fs, base) {
    var N = p.length - 1, X = function (k) { return x0 + k * dx * fs; }, Y = function (v) { return base - v * fs; };
    for (var m = 2; m < N - 1; m++) {
      if (!(p[m] <= p[m - 1] && p[m] <= p[m + 1]) || p[m] < 0.25) continue;
      var lMax = Math.max.apply(null, p.slice(0, m)), rMax = Math.max.apply(null, p.slice(m + 1));
      var depth = Math.min(lMax, rMax) - p[m]; if (depth < 0.12) continue;
      var level = p[m] + Math.min(0.14, depth * 0.45), a = m, z = m;
      while (a > 0 && p[a - 1] < level) a--;
      while (z < N && p[z + 1] < level) z++;
      var xa = X(a - (level - p[a]) / Math.max(1e-3, p[a - 1] - p[a])), xz = X(z + (level - p[z]) / Math.max(1e-3, p[z + 1] - p[z]));
      var d = 'M' + xa.toFixed(1) + ' ' + Y(level).toFixed(1) + ' Q' + ((xa + xz) / 2).toFixed(1) + ' ' + Y(level + 0.03).toFixed(1) + ' ' + xz.toFixed(1) + ' ' + Y(level).toFixed(1);
      for (var q = z; q >= a; q--) d += ' L' + X(q).toFixed(1) + ' ' + Y(p[q] - 0.012).toFixed(1);
      svgEl('path', { d: d + ' Z', fill: '#FFFFFF', stroke: '#C9DBE6', 'stroke-width': 1.1, 'stroke-linejoin': 'round' }, layer);
      m = z;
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
  var bulbBox = document.createElement('div'); bulbBox.className = 'ny-gbs'; wrap.appendChild(bulbBox);
  head.appendChild(wrap);
  var units = morseUnits('С НОВЫМ ГОДОМ'), bulbs = [], shift = 0;
  function build() {
    while (gT.childNodes.length > 1) gT.removeChild(gT.lastChild);
    bulbBox.textContent = '';
    [].slice.call(s.querySelectorAll('path')).forEach(function (p) { p.remove(); });
    var W = wrap.getBoundingClientRect().width, step = W < 600 ? 15 : 19, n = Math.floor(W / step), d = 'M0 2';
    for (var i = 0; i < n; i++) { var x0 = i * step, x1 = x0 + step; d += ' Q' + (x0 + step / 2) + ' 9 ' + x1 + ' 2'; }
    s.insertBefore(svgEl('path', { d: d, fill: 'none', stroke: '#2B4B5E', 'stroke-width': '1', opacity: '.55' }), gT);
    bulbs = [];
    for (var j = 0; j < n; j++) {
      var cx = j * step + step / 2;
      svgEl('rect', { x: cx - 1.6, y: 6.5, width: 3.2, height: 2.6, rx: .6, fill: '#2B4B5E' }, gT);
      var gb = document.createElement('span'); gb.className = 'ny-gb'; gb.style.left = (cx - 3.3) + 'px';
      gb.title = gT.firstChild.textContent;   /* та же подсказка при наведении */
      bulbBox.appendChild(gb); bulbs.push(gb);
    }
    paint();
  }
  function paint() {
    for (var i = 0; i < bulbs.length; i++) {
      var on = units[(i + shift) % units.length] === 1;
      if (bulbs[i].classList.contains('on') !== on) bulbs[i].classList.toggle('on', on);   /* меняется только opacity слоя */
    }
  }
  build();
  var t; window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(build, 150); });
  if (!REDUCE) setInterval(function () { if (!document.hidden && !SCROLLING) { shift = (shift + units.length - 1) % units.length; paint(); } }, 260);   /* сообщение бежит слева направо */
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

[snowInBeam, lighthouseGarland, snowman, snowCaps, headerGarland, flakes, pathHouse, page404].forEach(function (f) {
  try { f(); } catch (e) { if (window.console) console.warn('ny:', f.name, e); }   /* украшение не должно ронять сайт */
});
