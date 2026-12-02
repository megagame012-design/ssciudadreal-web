/* =====================================================================
   SS Ciudad Real · Nieve de Navidad (del 1 de diciembre al 6 de enero)
   Cae sobre la pantalla de Hoy y se va posando poco a poco encima de las
   tarjetas y de la barra de navegación. Un solo <canvas> por encima de todo,
   sin recibir toques. Con «reducir movimiento» no se muestra.
   ===================================================================== */
import { prefs } from './settings.js';
import { TODAY } from './util.js';

const TARGETS = '.tabview.is-active .screen.home :is(.h-count,.h-feature,.h-a-days .h-list,.h-ens,.h-a-news .h-list,.h-memorial),.tabbar';
const COL = 4;                       // ancho de cada columna de nieve acumulada (px)

export function startSnow(){
  const md = TODAY.slice(5);
  if (!(md >= '12-01' || md <= '01-06')) return;

  const cv = document.createElement('canvas');
  cv.className = 'snow'; cv.setAttribute('aria-hidden', 'true');
  document.body.appendChild(cv);
  const ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0, on = false;
  const caps = new WeakMap();        // elemento → alturas de la nieve posada

  const size = () => {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    const n = Math.round(Math.min(130, Math.max(45, W / 7)));
    while (flakes.length < n) flakes.push(flake(true));
    flakes.length = n;
  };
  const flake = (anywhere) => {
    const r = 0.8 + Math.random() ** 2 * 2.6;
    return { x: Math.random() * W, y: anywhere ? Math.random() * H : -6 - Math.random() * 40,
             r, v: 22 + r * 14 + Math.random() * 14, a: 0.45 + Math.random() * 0.5,
             p: Math.random() * 6.28, s: 0.6 + Math.random() * 1.2 };
  };
  const capOf = (el, w) => {
    let c = caps.get(el);
    const n = Math.max(2, Math.ceil(w / COL) + 1);
    if (!c || c.length !== n) { const o = c; c = new Float32Array(n); if (o) for (let i = 0; i < n; i++) c[i] = o[Math.min(o.length - 1, Math.round(i * (o.length - 1) / (n - 1)))]; caps.set(el, c); }
    return c;
  };
  const MAXH = () => (W < 700 ? 7 : 9);

  const frame = t => {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
    const els = [...document.querySelectorAll(TARGETS)];
    const boxes = [];
    for (const el of els) {
      const b = el.getBoundingClientRect();
      if (b.width < 60 || b.bottom < 0 || b.top > H) continue;
      boxes.push({ b, c: capOf(el, b.width), bar: el.classList.contains('tabbar') });
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Copos
    ctx.fillStyle = '#fff';
    const mh = MAXH();
    for (const f of flakes) {
      const y0 = f.y;
      f.y += f.v * dt; f.p += f.s * dt; f.x += Math.sin(f.p) * 14 * dt;
      let landed = false;
      for (const { b, c, bar } of boxes) {
        if (f.x < b.left + 4 || f.x > b.right - 4) continue;
        // Parte de los copos pasa por delante de las tarjetas y llega hasta la barra de abajo
        if (!bar && f.p % 1 < 0.45) continue;
        const i = Math.round((f.x - b.left) / COL), top = b.top - c[i];
        if (y0 <= top && f.y >= top) {
          for (let k = -4; k <= 4; k++) { const j = i + k; if (j > 0 && j < c.length - 1) c[j] = Math.min(mh, c[j] + (bar ? 2.2 : 1.1) * f.r / 2 * Math.exp(-k * k / 6)); }
          landed = true; break;
        }
      }
      if (landed || f.y > H + 6) { Object.assign(f, flake(false)); continue; }
      if (f.x < -6) f.x = W + 4; else if (f.x > W + 6) f.x = -4;
      ctx.globalAlpha = f.a;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.2832); ctx.fill();
    }

    // Nieve posada: una capa blanca que sigue el borde de arriba y se afina en las esquinas
    ctx.globalAlpha = 1;
    ctx.shadowColor = 'rgba(0,0,0,.28)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1;
    for (const { b, c } of boxes) {
      const n = c.length, rad = Math.min(b.height / 2, 26, b.width / 6);
      ctx.beginPath(); ctx.moveTo(b.left + 2, b.top + 1);
      for (let i = 0; i < n; i++) {
        const x = Math.min(b.right, b.left + i * COL), d = Math.min(x - b.left, b.right - x);
        const fall = d >= rad ? 1 : Math.sin(d / rad * Math.PI / 2);
        ctx.lineTo(x, b.top + 1 - c[i] * fall + (1 - fall) * rad * 0.18);
      }
      ctx.lineTo(b.right - 2, b.top + 1);
      ctx.quadraticCurveTo(b.left + b.width / 2, b.top + 3, b.left + 2, b.top + 1);
      ctx.fillStyle = '#F8F7F3'; ctx.fill();
    }
    ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  };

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
