/* =====================================================================
   SS Ciudad Real · Nieve de Navidad (del 1 de diciembre al 6 de enero)
   Un solo <canvas> por encima de la pantalla de Hoy, sin recibir toques.
   · Copos en varias profundidades, con viento a rachas y balanceo.
     La mayoría cae de largo: solo algunos de los de delante se posan.
   · La nieve se posa encima de las tarjetas y de la barra de navegación
     siguiendo la curva real de sus esquinas (lee su border-radius): en la
     curva cabe menos cuanto más inclinada está, y en el borde vertical nada.
   · Resbala si el montón se empina, se funde muy despacio y, si se acumula,
     se desborda por los lados en terrones que caen a la tarjeta de abajo.
   · Al tocar una tarjeta o desplazar deprisa, se le cae parte de la nieve.
   Con «reducir movimiento» no se muestra.
   ===================================================================== */
import { prefs } from './settings.js';
import { TODAY } from './util.js';

const TARGETS = '.tabview.is-active .screen.home :is(.h-count,.h-feature,.h-a-days .h-agenda,.h-ens,.h-a-news .h-list,.h-memorial),.tabbar';
const COL = 3;           // ancho de cada columna de nieve (px)
const G = 1150;          // gravedad de los terrones (px/s²)
const MELT = 0.05;       // lo que se funde por segundo (px)
const rnd = (a, b) => a + Math.random() * (b - a);

export function startSnow(){
  const md = TODAY.slice(5);
  if (!(md >= '12-01' || md <= '01-06')) return;
  if (md === '12-08' || md === '12-09') return; // Inmaculada: sin nieve (vuelve el 10)
  const oro = ['12-24', '12-25', '12-26'].includes(md);   // Navidad: uno de cada tres copos es dorado

  const cv = document.createElement('canvas');
  cv.className = 'snow'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');

  // Copo suave pre-pintado (se dibuja escalado: mucho más rápido que un degradado por copo)
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  { const g = dot.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 32, 32); }
  const dotO = document.createElement('canvas'); dotO.width = dotO.height = 32;
  { const g = dotO.getContext('2d'); g.drawImage(dot, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#F2C75C'; g.fillRect(0, 0, 32, 32); }

  let W = 0, H = 0, dpr = 1, raf = 0, last = 0, on = false;
  let wind = 0, windTo = 10, windAt = 0;
  const flakes = [], clumps = [], puffs = [];
  const ptr = { x: -999, y: -999, vx: 0, vy: 0, t: -1e9 };
  const data = new WeakMap();          // elemento → { c: alturas, off/k: forma del borde, sl, sr, top, seed }
  let boxes = [];
  const MAXH = () => (W < 700 ? 7 : 9);

  const flake = anywhere => {
    const z = Math.random() ** 0.8;                 // 0 lejos · 1 cerca
    return { z, o: Math.random() < .34, x: rnd(-20, W + 20), y: anywhere ? rnd(-10, H) : rnd(-40, -6),
             r: 0.5 + z * z * 2.6, v: 16 + z * 58 + rnd(0, 12), a: 0.28 + z * 0.62,
             vx: 0, p: rnd(0, 6.28), s: rnd(0.6, 1.6), amp: rnd(8, 22),
             stick: z > 0.72 && Math.random() < 0.45 };   // la mayoría no se posa
  };
  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const n = Math.round(Math.min(160, Math.max(70, W / 7)));
    while (flakes.length < n) flakes.push(flake(true));
    flakes.length = n;
  };

  // Forma del borde de arriba: cuánto baja en cada columna (esquina redondeada) y cuánta nieve admite según su inclinación
  const shape = (d, w, r) => {
    const n = d.c.length; d.off = new Float32Array(n); d.k = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = Math.min(w, i * COL), u = Math.max(r - x, r - (w - x), 0);
      if (u <= 0) { d.k[i] = 1; continue; }
      const h = Math.sqrt(Math.max(0.0001, r * r - u * u));
      d.off[i] = r - h;
      d.k[i] = Math.max(0, 1 - (u / h) * 1.1);   // pendiente: a 45° ya no se sostiene
    }
    d.w = w; d.r = r;
  };
  const dataOf = (el, w, h) => {
    let d = data.get(el);
    const n = Math.max(3, Math.ceil(w / COL) + 1);
    if (!d) {
      const cs = getComputedStyle(el);
      d = { c: new Float32Array(n), sl: 0, sr: 0, top: null, seed: rnd(0, 100), rr: parseFloat(cs.borderTopLeftRadius) || 0 };
      data.set(el, d);
    } else if (d.c.length !== n) { const o = d.c, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = o[Math.round(i * (o.length - 1) / (n - 1))]; d.c = c; d.w = -1; }
    const r = Math.min(d.rr, h / 2, w / 2);
    if (d.w !== w || d.r !== r) shape(d, w, r);
    return d;
  };

  const deposit = (bx, i, amt) => {
    const c = bx.d.c;
    for (let k = -3; k <= 3; k++) { const j = i + k; if (j >= 0 && j < c.length) c[j] += amt * Math.exp(-k * k / 4) / 3.5; }
  };
  const clump = (x, y, vx, vy, r, ign) => { if (clumps.length < 200) clumps.push({ x, y, vx, vy, r, ign, life: 0, rot: rnd(0, 6.28) }); };
  const puff = (x, y, n) => { for (let k = 0; k < n && puffs.length < 200; k++) puffs.push({ x, y, vx: rnd(-45, 45), vy: rnd(-60, -10), life: rnd(.2, .45), r: rnd(.6, 1.3) }); };
  // Se le cae nieve a una tarjeta: los terrones saltan un poco y caen
  const shed = (bx, frac, pop) => {
    const { c, off } = bx.d, n = c.length;
    for (let k = 0, m = Math.ceil(n * frac); k < m; k++) {
      const i = (Math.random() * n) | 0, amt = c[i] * rnd(.5, .9);
      if (amt < .25) continue;
      c[i] -= amt;
      if (Math.random() < .5) clump(bx.b.left + i * COL, bx.b.top + off[i] - c[i] - 1, rnd(-40, 40), pop ? rnd(-200, -80) : rnd(-30, 20), Math.min(3, .8 + amt * .35), bx.el);
    }
  };

  // Física del montón: resbala si se empina, se funde despacio, cabe menos en la curva y lo que sobra se desborda
  const settle = (bx, dt) => {
    const { c, k, off } = bx.d, n = c.length, mh = MAXH(), R = 1.1, sd = bx.d.seed;
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n - 1; i++) {
      const df = (c[i] - off[i]) - (c[i + 1] - off[i + 1]);       // altura real de la superficie (el borde ya baja en la curva)
      if (df > R) { const m = Math.min(c[i], (df - R) * .3); c[i] -= m; c[i + 1] += m; }
      else if (df < -R) { const m = Math.min(c[i + 1], (-df - R) * .3); c[i + 1] -= m; c[i] += m; }
    }
    for (let i = 0; i < n; i++) {
      if (c[i] > 0) c[i] = Math.max(0, c[i] - MELT * dt);
      const wob = 0.5 + 0.5 * (Math.sin(i * 0.13 + sd) * 0.6 + Math.sin(i * 0.37 + sd * 2) * 0.4);
      const cap = mh * k[i] * (0.65 + 0.35 * wob);
      if (c[i] <= cap) continue;
      const ex = c[i] - cap; c[i] = cap;
      if (i < n / 2) { if (i > 0) c[i - 1] += ex; else bx.d.sl += ex; }
      else { if (i < n - 1) c[i + 1] += ex; else bx.d.sr += ex; }
    }
    // Lo desbordado cae por los lados (por debajo de la curva de la esquina) en terrones
    const y = bx.b.top + off[0];
    for (let q = 0; q < 2 && bx.d.sl > 1.4; q++) { bx.d.sl -= 1.4; clump(bx.b.left - 1, y, rnd(-45, -10), rnd(0, 30), rnd(1, 2.2), bx.el); }
    for (let q = 0; q < 2 && bx.d.sr > 1.4; q++) { bx.d.sr -= 1.4; clump(bx.b.right + 1, y, rnd(10, 45), rnd(0, 30), rnd(1, 2.2), bx.el); }
  };
  // ¿Dónde se posa algo que cae de y0 a y1 en x? (siguiendo la curva del borde)
  const hit = (x, y0, y1, ign) => {
    for (const bx of boxes) {
      if (bx.hidden || bx.el === ign || x < bx.b.left || x > bx.b.right) continue;
      const i = Math.round((x - bx.b.left) / COL), top = bx.b.top + bx.d.off[i] - bx.d.c[i];
      if (y0 <= top && y1 >= top) return { bx, i, top };
    }
    return null;
  };

  const frame = t => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.04, (t - (last || t)) / 1000); last = t;
    if (!dt) return;

    // Viento a rachas
    if (t > windAt) { windTo = rnd(-26, 34); windAt = t + rnd(2500, 7000); }
    wind += (windTo - wind) * Math.min(1, dt * .7);
    const gust = wind + Math.sin(t * 0.0009) * 6;

    // Tarjetas visibles (las que pasan por debajo de la barra no reciben ni muestran nieve)
    const barEl = document.querySelector('.tabbar'), bar = barEl && barEl.getBoundingClientRect();
    boxes = [];
    for (const el of document.querySelectorAll(TARGETS)) {
      const b = el.getBoundingClientRect();
      if (b.width < 60 || b.bottom < -20 || b.top > H + 20) continue;
      const isBar = el === barEl, d = dataOf(el, b.width, b.height);
      const vel = d.top == null ? 0 : (b.top - d.top) / dt; d.top = b.top;
      const hidden = !isBar && bar && bar.width && b.top > bar.top - 8 && b.top < bar.bottom + 4 && b.left < bar.right && b.right > bar.left;
      const bx = { el, b, d, isBar, hidden };
      boxes.push(bx);
      if (!isBar && Math.abs(vel) > 2200) shed(bx, Math.min(.35, Math.abs(vel) / 9000), false);
    }
    for (const bx of boxes) settle(bx, dt);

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
        if (f.stick) { const h = hit(f.x, y0, f.y, null);
          if (h) {
            if (h.bx.d.k[h.i] > .2) { deposit(h.bx, h.i, (h.bx.isBar ? 1.5 : 1) * (2.2 + f.r * 1.4)); Object.assign(f, flake(false)); continue; }
            f.stick = false;                                   // en la curva empinada resbala y sigue cayendo
            f.vx += h.i < h.bx.d.c.length / 2 ? -40 : 40;
          } }
        if (f.y > H + 8) { Object.assign(f, flake(false)); continue; }
        if (f.x < -24) f.x = W + 20; else if (f.x > W + 24) f.x = -20;
        const s = f.r * 2.8;
        ctx.globalAlpha = f.a;
        ctx.drawImage(oro && f.o ? dotO : dot, f.x - s / 2, f.y - s / 2, s, s);
      }
      ctx.globalAlpha = 1;
    };
    drawFlakes(false);

    // Nieve posada: sigue el borde (curva incluida), con volumen, sombra y filo brillante
    const mh = MAXH();
    for (const bx of boxes) {
      if (bx.hidden) continue;
      const { b, d } = bx, { c, off } = d, n = c.length;
      let sum = 0; for (let i = 0; i < n; i++) sum += c[i];
      if (sum < 2) continue;
      const X = i => Math.min(b.right, b.left + i * COL), Y0 = i => b.top + off[i] + .5, Y = i => Y0(i) - c[i];
      ctx.beginPath(); ctx.moveTo(X(0), Y0(0));
      for (let i = 0; i < n - 1; i++) ctx.quadraticCurveTo(X(i), Y(i), (X(i) + X(i + 1)) / 2, (Y(i) + Y(i + 1)) / 2);
      ctx.lineTo(X(n - 1), Y(n - 1));
      for (let i = n - 1; i >= 0; i--) ctx.lineTo(X(i), Y0(i));       // de vuelta por el borde de la tarjeta
      ctx.closePath();
      const g = ctx.createLinearGradient(0, b.top - mh, 0, b.top + 2);
      g.addColorStop(0, '#FFFFFF'); g.addColorStop(.6, '#F1F4F7'); g.addColorStop(1, '#D3DBE4');
      ctx.fillStyle = g;
      ctx.shadowColor = 'rgba(0,0,0,.32)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1.2;
      ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      // Destellos: unos pocos puntos que brillan a ratos
      for (let i = 2; i < n - 2; i += 9) {
        if (c[i] < 2.5) continue;
        const tw = Math.max(0, Math.sin(t * 0.0021 + i * 2.39)) ** 12;
        if (tw < .05) continue;
        ctx.globalAlpha = tw * .9; ctx.drawImage(dot, X(i) - 2.5, Y(i) + c[i] * .3 - 2.5, 5, 5);
      }
      ctx.globalAlpha = 1;
    }

    // Terrones que caen (con gravedad) y soplos al posarse
    ctx.fillStyle = '#F4F6F9';
    for (let k = clumps.length - 1; k >= 0; k--) {
      const q = clumps[k], y0 = q.y;
      q.life += dt; q.vy += G * dt; q.vx *= (1 - .8 * dt); q.vx += gust * .3 * dt;
      q.x += q.vx * dt; q.y += q.vy * dt; q.rot += q.vx * .02 * dt;
      const h = q.vy > 0 && hit(q.x, y0, q.y, q.life < .3 ? q.ign : null);
      if (h) { if (h.bx.d.k[h.i] > .2) deposit(h.bx, h.i, q.r * 3); puff(q.x, h.top, 3); clumps.splice(k, 1); continue; }
      if (q.y > H + 10 || q.x < -20 || q.x > W + 20) { clumps.splice(k, 1); continue; }
      ctx.beginPath(); ctx.ellipse(q.x, q.y, q.r, q.r * .82, q.rot, 0, 6.2832); ctx.fill();
    }
    for (let k = puffs.length - 1; k >= 0; k--) {
      const p = puffs[k]; p.life -= dt;
      if (p.life <= 0) { puffs.splice(k, 1); continue; }
      p.vy += 260 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      ctx.globalAlpha = Math.min(1, p.life * 3) * .8;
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
    for (const bx of boxes) if (!bx.hidden && e.clientX > bx.b.left && e.clientX < bx.b.right && e.clientY > bx.b.top - 12 && e.clientY < bx.b.bottom) { shed(bx, .6, true); break; }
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
