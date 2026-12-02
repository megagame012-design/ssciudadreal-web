/* =====================================================================
   SS Ciudad Real · Nieve de Navidad (del 1 de diciembre al 6 de enero)
   Un solo <canvas> por encima de la pantalla de Hoy, sin recibir toques.
   · Copos en tres profundidades, con viento que cambia a rachas y balanceo.
     Solo los de delante se posan; los de atrás pasan por detrás de las tarjetas.
   · La nieve se acumula encima de las tarjetas y de la barra de navegación.
     Resbala si el montón se empina (ángulo de reposo), se afina en las esquinas
     redondeadas y, cuando hay demasiada, se desborda por los lados y cae en
     terrones con gravedad, que se posan en la tarjeta de abajo (con un soplo).
   · Al desplazar deprisa o al tocar una tarjeta, se le cae parte de la nieve.
   · El dedo o el ratón apartan los copos al pasar.
   Con «reducir movimiento» no se muestra.
   ===================================================================== */
import { prefs } from './settings.js';
import { TODAY } from './util.js';

const TARGETS = '.tabview.is-active .screen.home :is(.h-count,.h-feature,.h-a-days .h-list,.h-ens,.h-a-news .h-list,.h-memorial),.tabbar';
const COL = 3;           // ancho de cada columna de nieve (px)
const G = 1150;          // gravedad de los terrones (px/s²)
const rnd = (a, b) => a + Math.random() * (b - a);

export function startSnow(){
  const md = TODAY.slice(5);
  if (!(md >= '12-01' || md <= '01-06')) return;

  const cv = document.createElement('canvas');
  cv.className = 'snow'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');

  // Copo suave pre-pintado (se dibuja escalado: mucho más rápido que un degradado por copo)
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  { const g = dot.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 32, 32); }

  let W = 0, H = 0, dpr = 1, raf = 0, last = 0, on = false, T = 0;
  let wind = 0, windTo = 10, windAt = 0;
  const flakes = [], clumps = [], puffs = [];
  const ptr = { x: -999, y: -999, vx: 0, vy: 0, t: -1e9 };
  const data = new WeakMap();          // elemento → { c: alturas, sl, sr: nieve desbordada, top }
  let boxes = [];
  const MAXH = () => (W < 700 ? 11 : 14);

  const flake = anywhere => {
    const z = Math.random() ** 0.8;                 // 0 lejos · 1 cerca
    return { z, x: rnd(-20, W + 20), y: anywhere ? rnd(-10, H) : rnd(-40, -6),
             r: 0.5 + z * z * 2.7, v: 16 + z * 58 + rnd(0, 12), a: 0.3 + z * 0.62,
             vx: 0, p: rnd(0, 6.28), s: rnd(0.6, 1.6), amp: rnd(8, 22) };
  };
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const n = Math.round(Math.min(220, Math.max(95, W / 5)));
    while (flakes.length < n) flakes.push(flake(true));
    flakes.length = n;
  };
  const dataOf = (el, w) => {
    let d = data.get(el);
    const n = Math.max(3, Math.ceil(w / COL) + 1);
    if (!d) { d = { c: new Float32Array(n), sl: 0, sr: 0, top: null, seed: rnd(0, 100) }; data.set(el, d); }
    else if (d.c.length !== n) { const o = d.c, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = o[Math.round(i * (o.length - 1) / (n - 1))]; d.c = c; }
    return d;
  };
  // Cuánta nieve cabe en cada columna: nada en el borde, todo a partir de la curva de la esquina
  const fall = (bx, i) => { const dd = Math.min(i * COL, (bx.d.c.length - 1 - i) * COL); return dd >= bx.rad ? 1 : Math.sin(dd / bx.rad * Math.PI / 2); };

  const deposit = (bx, i, amt) => {
    const c = bx.d.c;
    for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < c.length) c[j] += amt * Math.exp(-k * k / 4) / 3.5; }
  };
  const clump = (x, y, vx, vy, r, ign) => { if (clumps.length < 280) clumps.push({ x, y, vx, vy, r, ign, life: 0, rot: rnd(0, 6.28) }); };
  const puff = (x, y, n) => { for (let k = 0; k < n && puffs.length < 300; k++) puffs.push({ x, y, vx: rnd(-50, 50), vy: rnd(-70, -10), life: rnd(.25, .5), r: rnd(.6, 1.4) }); };
  // Se le cae nieve a una tarjeta: los terrones saltan un poco y caen
  const shed = (bx, frac, pop) => {
    const c = bx.d.c, n = c.length;
    for (let k = 0, m = Math.ceil(n * frac); k < m; k++) {
      const i = (Math.random() * n) | 0, amt = c[i] * rnd(.5, .9);
      if (amt < .25) continue;
      c[i] -= amt; deposit(bx, i, 0);
      if (Math.random() < .55) clump(bx.b.left + i * COL, bx.b.top - c[i] - 1, rnd(-40, 40), pop ? rnd(-220, -90) : rnd(-30, 20), Math.min(3.4, .9 + amt * .35), bx.el);
    }
  };

  // Física del montón: resbala si se empina, cabe menos en las esquinas y lo que sobra se desborda
  const settle = bx => {
    const c = bx.d.c, n = c.length, mh = MAXH(), R = 1.25;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n - 1; i++) {
      const df = c[i] - c[i + 1];
      if (df > R) { const m = (df - R) * .3; c[i] -= m; c[i + 1] += m; }
      else if (df < -R) { const m = (-df - R) * .3; c[i + 1] -= m; c[i] += m; }
    }
    for (let i = 0; i < n; i++) {
      const sd = bx.d.seed, wob = 0.5 + 0.5 * (Math.sin(i * 0.13 + sd) * 0.6 + Math.sin(i * 0.37 + sd * 2) * 0.4);
      const cap = mh * fall(bx, i) * (0.72 + 0.28 * wob);   // montones suaves, no un borde regular
      if (c[i] <= cap) continue;
      const ex = c[i] - cap; c[i] = cap;
      if (i < n / 2) { if (i > 0) c[i - 1] += ex; else bx.d.sl += ex; }
      else { if (i < n - 1) c[i + 1] += ex; else bx.d.sr += ex; }
    }
    // Lo desbordado cae por los lados en terrones
    for (let k = 0; k < 3 && bx.d.sl > 1.1; k++) { bx.d.sl -= 1.1; clump(bx.b.left - 1, bx.b.top - 2, rnd(-55, -12), rnd(-10, 25), rnd(1.1, 2.6), bx.el); }
    for (let k = 0; k < 3 && bx.d.sr > 1.1; k++) { bx.d.sr -= 1.1; clump(bx.b.right + 1, bx.b.top - 2, rnd(12, 55), rnd(-10, 25), rnd(1.1, 2.6), bx.el); }
  };
  // ¿Dónde se posa algo que cae de y0 a y1 en x?
  const hit = (x, y0, y1, ign) => {
    for (const bx of boxes) {
      if (bx.hidden || bx.el === ign || x < bx.b.left + 2 || x > bx.b.right - 2) continue;
      const i = Math.round((x - bx.b.left) / COL), top = bx.b.top - bx.d.c[i];
      if (y0 <= top && y1 >= top) return { bx, i, top };
    }
    return null;
  };

  const frame = t => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.04, (t - (last || t)) / 1000); last = t; T = t;
    if (!dt) return;

    // Viento a rachas
    if (t > windAt) { windTo = rnd(-28, 38); windAt = t + rnd(2500, 7000); }
    wind += (windTo - wind) * Math.min(1, dt * .7);
    const gust = wind + Math.sin(t * 0.0009) * 7;

    // Tarjetas visibles (las que pasan por debajo de la barra no reciben ni muestran nieve)
    const barEl = document.querySelector('.tabbar'), bar = barEl && barEl.getBoundingClientRect();
    boxes = [];
    for (const el of document.querySelectorAll(TARGETS)) {
      const b = el.getBoundingClientRect();
      if (b.width < 60 || b.bottom < -20 || b.top > H + 20) continue;
      const isBar = el === barEl, d = dataOf(el, b.width);
      const vel = d.top == null ? 0 : (b.top - d.top) / dt; d.top = b.top;
      const hidden = !isBar && bar && bar.width && b.top > bar.top - 6 && b.top < bar.bottom + 4 && b.left < bar.right && b.right > bar.left;
      const bx = { el, b, d, isBar, hidden, rad: Math.min(b.height / 2, 26, b.width / 6) };
      boxes.push(bx);
      if (!isBar && Math.abs(vel) > 2200) shed(bx, Math.min(.35, Math.abs(vel) / 9000), false);
    }
    for (const bx of boxes) settle(bx);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const near = ptr.t > t - 350;

    // Copos: los de atrás antes que la nieve posada; los de delante, después
    const drawFlakes = front => {
      for (const f of flakes) {
        if ((f.z > .55) !== front) continue;
        const y0 = f.y;
        let tx = gust * (0.35 + f.z * .65);
        if (near) { const dx = f.x - ptr.x, dy = f.y - ptr.y, d2 = dx * dx + dy * dy;
          if (d2 < 8100 && d2 > 1) { const d = Math.sqrt(d2), k = (1 - d / 90); tx += dx / d * 260 * k + ptr.vx * .25 * k; f.y += dy / d * 80 * k * dt; } }
        f.vx += (tx - f.vx) * Math.min(1, dt * 2.4);
        f.p += f.s * dt;
        f.x += (f.vx + Math.sin(f.p) * f.amp * f.z) * dt;
        f.y += f.v * dt;
        if (front) { const h = hit(f.x, y0, f.y, null); if (h) { deposit(h.bx, h.i, (h.bx.isBar ? 2 : 1) * (5 + f.r * 3)); Object.assign(f, flake(false)); continue; } }
        if (f.y > H + 8) { Object.assign(f, flake(false)); continue; }
        if (f.x < -24) f.x = W + 20; else if (f.x > W + 24) f.x = -20;
        const s = f.r * 2.8;
        ctx.globalAlpha = f.a;
        ctx.drawImage(dot, f.x - s / 2, f.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    };
    drawFlakes(false);

    // Nieve posada: capa con volumen (degradado), sombra debajo, filo brillante y destellos
    const mh = MAXH();
    for (const bx of boxes) {
      if (bx.hidden) continue;
      const { b, d } = bx, c = d.c, n = c.length;
      let sum = 0; for (let i = 0; i < n; i++) sum += c[i];
      if (sum < 1) continue;
      const base = b.top + 1, X = i => Math.min(b.right, b.left + i * COL);
      ctx.beginPath(); ctx.moveTo(b.left + 1, base);
      for (let i = 0; i < n - 1; i++) ctx.quadraticCurveTo(X(i), base - c[i], (X(i) + X(i + 1)) / 2, base - (c[i] + c[i + 1]) / 2);
      ctx.lineTo(b.right - 1, base);
      ctx.quadraticCurveTo(b.left + b.width / 2, base + 2.5, b.left + 1, base);
      const g = ctx.createLinearGradient(0, base - mh, 0, base + 2);
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(.55, '#F4F6F8'); g.addColorStop(1, '#D5DCE5');
      ctx.fillStyle = g;
      ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 1.5;
      ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      // Destellos: unos pocos puntos fijos que brillan a ratos
      for (let i = 2; i < n - 2; i += 7) {
        if (c[i] < 2.5) continue;
        const tw = Math.max(0, Math.sin(t * 0.0021 + i * 2.39)) ** 12;
        if (tw < .05) continue;
        ctx.globalAlpha = tw; ctx.drawImage(dot, X(i) - 3, base - c[i] * .7 - 3, 6, 6);
      }
      ctx.globalAlpha = 1;
    }

    // Terrones que caen (con gravedad) y soplos al posarse
    ctx.fillStyle = '#F7F8FA';
    for (let k = clumps.length - 1; k >= 0; k--) {
      const q = clumps[k], y0 = q.y;
      q.life += dt; q.vy += G * dt; q.vx *= (1 - .8 * dt); q.vx += gust * .3 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vx * .02 * dt;
      const h = q.vy > 0 && hit(q.x, y0, q.y, q.life < .3 ? q.ign : null);
      if (h) { deposit(h.bx, h.i, q.r * 4.5); puff(q.x, h.top, 4); clumps.splice(k, 1); continue; }
      if (q.y > H + 10 || q.x < -20 || q.x > W + 20) { clumps.splice(k, 1); continue; }
      ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * .82, q.rot, 0, 6.2832); ctx.fill();
    }
    for (let k = puffs.length - 1; k >= 0; k--) {
      const p = puffs[k]; p.life -= dt;
      if (p.life <= 0) { puffs.splice(k, 1); continue; }
      p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalAlpha = Math.min(1, p.life * 3) * .85;
      const s = p.r * 3; ctx.drawImage(dot, p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;

    drawFlakes(true);
  };

  // El dedo o el ratón apartan los copos; tocar una tarjeta le sacude la nieve
  addEventListener('pointermove', e => {
    if (!on) return;
    const dtp = Math.max(16, performance.now() - ptr.t);
    ptr.vx = (e.clientX - ptr.x) / dtp * 1000; ptr.vy = (e.clientY - ptr.y) / dtp * 1000;
    if (Math.abs(ptr.vx) > 3000) ptr.vx = 0;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.t = performance.now();
  }, { passive: true });
  addEventListener('pointerdown', e => {
    if (!on) return;
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.vx = ptr.vy = 0; ptr.t = performance.now();
    for (const bx of boxes) if (!bx.hidden && e.clientX > bx.b.left && e.clientX < bx.b.right && e.clientY > bx.b.top - 14 && e.clientY < bx.b.bottom) { shed(bx, .6, true); break; }
  }, { passive: true });

  // Solo nieva con Hoy a la vista, la pestaña visible y sin «reducir movimiento»
  const check = () => {
    const want = !document.hidden && !prefs.motionOff && !!document.querySelector('.tabview.is-active .screen.home');
    if (want === on) return;
    on = want; cv.classList.toggle('is-on', on);
    if (on) { size(); last = 0; raf = requestAnimationFrame(frame); }
    else { cancelAnimationFrame(raf); ctx.clearRect(0, 0, cv.width, cv.height); }
  };
  addEventListener('resize', () => on && size());
  document.addEventListener('visibilitychange', check);
  setInterval(check, 400);
  check();
}
