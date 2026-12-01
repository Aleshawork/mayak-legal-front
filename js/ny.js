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

/* ---------- 3а. Голубой снеговик в конце слова «Маяк» (слово владельца 01.12) ----------
   Навёл курсор — маяк медленно наводит луч на снеговика, как прожектор: конец луча, круглый,
   съезжает и сходится на нём. Когда луч целиком на снеговике (и ещё чуть-чуть) — с носа падает морковка
   и лежит на полу до перезагрузки страницы. Убрал курсор — луч так же медленно возвращается.
   Луч рисует js/main.js; сюда он отдаёт свои точки через window.mayakBeamFocus. */
function snowman() {
  var word = $('.hero .word'), hero = document.getElementById('hero'); if (!word || !hero) return;
  var tn = word.firstChild; if (!tn || tn.nodeType !== 3) return;
  var s = hide(svgEl('svg', { viewBox: '0 0 40 56', 'class': 'ny-sm' }));
  var body = { fill: '#BFE0F7', stroke: '#6FA8D6', 'stroke-width': 1.3 };
  svgEl('ellipse', { cx: 22, cy: 54, rx: 17, ry: 2.2, fill: '#DCEBF5' }, s);                       /* тень-сугробик */
  svgEl('circle', Object.assign({ cx: 20, cy: 42, r: 12 }, body), s);
  svgEl('circle', Object.assign({ cx: 20, cy: 24, r: 8.5 }, body), s);
  svgEl('circle', Object.assign({ cx: 20, cy: 11, r: 6.5 }, body), s);
  svgEl('path', { d: 'M12.6 17.2 Q20 20.4 27.4 17.2 L27.8 19.6 Q20 23 12.2 19.6 Z M24.5 19.8 L27.5 27 L24.2 26.6 L22.6 20.6 Z', fill: '#E2574C' }, s);   /* шарф */
  [[17.6, 9.4], [22.2, 9.4], [20, 23], [20, 27.4], [20, 38.4], [20, 43.4]].forEach(function (p, i) {
    svgEl('circle', { cx: p[0], cy: p[1], r: i < 2 ? 0.95 : 1.15, fill: '#0D3B54' }, s); });
  svgEl('path', { d: 'M12 25 L4 19 M28 25 L35 20', stroke: '#7A4A27', 'stroke-width': 1.4, 'stroke-linecap': 'round', fill: 'none' }, s);   /* руки-веточки */
  svgEl('path', { d: 'M13.6 6.4 H26.4 L25 5.2 V0.8 H15 V5.2 Z', fill: '#0D3B54' }, s);             /* шляпа */
  /* морковка: крупнее, с бороздками и ботвой — чтобы на полу её было видно */
  var nose = svgEl('g', { 'class': 'ny-nose' }, s);
  svgEl('path', { d: 'M18.6 10.4 L32 12.7 L18.6 14.6 Z', fill: '#FF8A1F', stroke: '#C9611A', 'stroke-width': 0.6, 'stroke-linejoin': 'round' }, nose);
  svgEl('path', { d: 'M22 11.3 L22.6 13.7 M25.4 11.9 L25.9 13.3 M28.6 12.4 L28.9 13', stroke: '#C9611A', 'stroke-width': 0.55, 'stroke-linecap': 'round' }, nose);
  svgEl('path', { d: 'M18.8 11.3 L16.4 9.6 M18.8 12.6 L16 12.4 M18.8 13.7 L16.6 15.2', stroke: '#3F9B52', 'stroke-width': 0.9, 'stroke-linecap': 'round' }, nose);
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
  var t, go = function () { try { place(); } catch (x) {} };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(go);
  window.addEventListener('load', go); setTimeout(go, 1500);
  if ('ResizeObserver' in window) new ResizeObserver(function () { clearTimeout(t); t = setTimeout(go, 120); }).observe(word);

  /* наведение: k — насколько луч наведён (0 — обычный, 1 — конец луча на снеговике) */
  var k = 0, from = 0, to = 0, t0 = 0, DUR = 1800, raf = 0, back = 0, drop = 0;
  var ease = function (u) { return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  function tween(now) {
    var u = Math.min(1, (now - t0) / DUR); k = from + (to - from) * ease(u);
    if (u < 1) { raf = requestAnimationFrame(tween); return; }
    raf = 0;
    if (to === 1 && !s.classList.contains('fell')) drop = setTimeout(function () { if (to === 1) s.classList.add('fell'); }, 250);   /* луч дошёл — и через миг морковка падает */
  }
  function aim(target) { clearTimeout(drop); from = k; to = target; t0 = performance.now() - (target === 1 ? 0 : 0); if (!raf) raf = requestAnimationFrame(tween); }
  /* Луч при наведении — конус от фонаря с круглым концом: у фонаря узкий, к концу шире.
     Плавно меняются направление, длина и ширина конца: из обычного луча (уходит за край экрана)
     в пучок, который кончается кругом на снеговике. */
  window.mayakBeamFocus = function (pts, p) {
    if (k <= 0.001) return pts;
    var a = pts.split(' ').map(Number), hb = hero.getBoundingClientRect(), sb = s.getBoundingClientRect();
    var mx = (a[2] + a[4]) / 2, my = (a[3] + a[5]) / 2;                                  /* обычный луч: середина дальнего края */
    var L0 = Math.hypot(mx - p.x, my - p.y) || 1, W0 = Math.hypot(a[2] - a[4], a[3] - a[5]) / 2, A0 = Math.atan2(my - p.y, mx - p.x);
    var tx = sb.left - hb.left + sb.width * 0.5, ty = sb.top - hb.top + sb.height * 0.5;   /* снеговик */
    var L1 = Math.hypot(tx - p.x, ty - p.y) || 1, W1 = sb.height * 0.6, A1 = Math.atan2(ty - p.y, tx - p.x);
    var dA = ((A1 - A0 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
    var A = A0 + dA * k, L = L0 + (L1 - L0) * k, W = W0 + (W1 - W0) * k;
    var ux = Math.cos(A), uy = Math.sin(A), nx = -uy, ny = ux, cx = p.x + ux * L, cy = p.y + uy * L;
    var out = [p.x + nx * 3, p.y + ny * 3, cx + nx * W, cy + ny * W];
    for (var j = 1; j < 24; j++) {                                                     /* полукруг на дальнем конце */
      var t = Math.PI / 2 - Math.PI * j / 24, c = Math.cos(t), sn = Math.sin(t);
      out.push(cx + (ux * c + nx * sn) * W, cy + (uy * c + ny * sn) * W);
    }
    out.push(cx - nx * W, cy - ny * W, p.x - nx * 3, p.y - ny * 3);
    return out.map(function (v) { return v.toFixed(1); }).join(' ');
  };
  function enter(e) {
    clearTimeout(back); aim(1);
    if (e && e.pointerType === 'touch') back = setTimeout(function () { aim(0); }, DUR + 2200);   /* на телефоне наведения нет: касание — и через пару секунд обратно */
  }
  s.addEventListener('pointerenter', enter);
  s.addEventListener('pointerleave', function (e) { if (!e || e.pointerType !== 'touch') aim(0); });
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
