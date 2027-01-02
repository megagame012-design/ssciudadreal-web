/* SS Ciudad Real · app empaquetada (generada desde js/*.js con _build/bundle2.py; no editar a mano) */
const __defs = {}, __cache = {};
function __def(k, f){ __defs[k] = f; }
function __req(k){ if (__cache[k]) return __cache[k]; const e = __cache[k] = {}; __defs[k](e); return e; }
__def("js/settings.js", function(__exports){
/* =====================================================================
   Ajustes: se guardan en localStorage y se aplican al instante
   ===================================================================== */
const KEY = 'sscr-prefs-v2';
const DEFAULTS = {
  theme: 'auto',            // auto | light | dark
  accent: 'dorado',         // dorado | morado | granate | negro
  textScale: 1,             // 0.85 – 1.3
  reduceTransparency: false,
  reduceMotion: false,
  hermandad: null,          // "jornada|indice"
  pinned: [],               // fotos fijadas (url)
  reminders: { procesion:false, traslado:false, culto:false, besamanos:false, concierto:false, acto:false, mia:false },
  offlinePhotos: false,
  collections: ['fijadas','hermandades','jornadas'],
  onboarded: false
};
function load(){
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch (e) { return { ...DEFAULTS }; }
}
const prefs = load();
const listeners = new Set();
function onPrefs(fn){ listeners.add(fn); return () => listeners.delete(fn); }
function setPref(k, v){
  prefs[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch (e) {}
  applyPrefs(); listeners.forEach(fn => fn(k, v));
}

const mqDark = matchMedia('(prefers-color-scheme: dark)');
const mqMotion = matchMedia('(prefers-reduced-motion: reduce)');
const systemReducedMotion = () => mqMotion.matches;
function resolvedTheme(){ return prefs.theme === 'auto' ? (mqDark.matches ? 'dark' : 'light') : prefs.theme; }

function applyPrefs(){
  const r = document.documentElement;
  const theme = resolvedTheme();
  r.dataset.theme = theme;
  r.dataset.accent = prefs.accent;
  r.style.setProperty('--ts', prefs.textScale);
  if (prefs.reduceTransparency) r.dataset.transparency = 'reduce'; else delete r.dataset.transparency;
  r.classList.toggle('reduce-motion', prefs.reduceMotion || mqMotion.matches);
  // Barra de estado y fondo del sistema
  const tc = document.querySelector('meta[name="theme-color"]');
  if (tc) tc.content = theme === 'dark' ? '#0A0908' : '#FBFAF7';
}
mqDark.addEventListener('change', () => { if (prefs.theme === 'auto') { applyPrefs(); listeners.forEach(fn => fn('theme')); } });
mqMotion.addEventListener('change', applyPrefs);
/* Movimiento reducido efectivo (sistema o Ajustes) */
Object.defineProperty(prefs, 'motionOff', { get(){ return prefs.reduceMotion || mqMotion.matches; } });

Object.assign(__exports, { prefs, onPrefs, setPref, systemReducedMotion, resolvedTheme, applyPrefs });
});
__def("js/spring.js", function(__exports){
/* =====================================================================
   Motor de muelles
   - Spring: valor animado con física (interrumpible: conserva posición y
     velocidad si se le da un nuevo destino a mitad).
   - springCSS(): la misma física como curva linear() para transiciones CSS.
   ===================================================================== */
const { prefs } = __req("js/settings.js");

/* Muelle por respuesta (segundos) y amortiguación (0–1), como en SwiftUI */
function params(response = 0.42, damping = 0.86){
  const k = Math.pow(2 * Math.PI / response, 2);
  const c = 4 * Math.PI * damping / response;
  return { k, c };
}

/* Muelles en marcha. Si el navegador deja de pintar fotogramas (app en segundo plano,
   pestaña oculta, ahorro de energía), se terminan de golpe en vez de quedarse a medias:
   así ninguna pantalla se queda medio fuera ni ninguna capa bloquea los toques. */
const running = new Set();
const finishAll = () => running.forEach(s => s.finish());
const springsRunning = () => running.size > 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) finishAll(); });
addEventListener('pagehide', finishAll);
setInterval(() => { const now = performance.now(); running.forEach(s => { if (now - s.lastFrame > 400) s.finish(); }); }, 250);

class Spring {
  constructor({ value = 0, response = 0.42, damping = 0.86, onUpdate = () => {}, onRest = () => {} } = {}){
    this.x = value; this.v = 0; this.target = value;
    Object.assign(this, params(response, damping));
    this.onUpdate = onUpdate; this.onRest = onRest; this.raf = 0;
  }
  set(value){ this.stop(); this.x = this.target = value; this.v = 0; this.onUpdate(value); }
  stop(){ cancelAnimationFrame(this.raf); this.raf = 0; running.delete(this); }
  /* Salta al destino y avisa de que ha terminado */
  finish(){ if (!this.raf) return; this.stop(); this.x = this.target; this.v = 0; try { this.onUpdate(this.x); } finally { this.onRest(this.x); } }
  to(target, velocity){
    this.target = target;
    if (velocity !== undefined) this.v = velocity;
    if (prefs.motionOff || document.hidden) { this.set(target); this.onRest(target); return; }
    if (this.raf) return;
    let last = performance.now();
    this.lastFrame = last; running.add(this);
    const step = now => {
      this.lastFrame = performance.now();
      let dt = Math.min(0.064, (now - last) / 1000); last = now;
      // Integración semiimplícita en pasos pequeños: estable y fluida a 60/120 Hz
      while (dt > 0) {
        const h = Math.min(dt, 1 / 240);
        const a = -this.k * (this.x - this.target) - this.c * this.v;
        this.v += a * h; this.x += this.v * h; dt -= h;
      }
      this.onUpdate(this.x);
      if (Math.abs(this.v) < 0.01 && Math.abs(this.x - this.target) < 0.001) { this.x = this.target; this.v = 0; this.onUpdate(this.x); this.raf = 0; running.delete(this); this.onRest(this.x); return; }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}

/* Curva linear() para CSS a partir del mismo muelle */
function springCSS(response = 0.42, damping = 0.86){
  const { k, c } = params(response, damping);
  let x = 0, v = 0; const dt = 1 / 600, pts = [];
  let t = 0, settle = 0;
  while (t < 2.5) {
    const a = -k * (x - 1) - c * v; v += a * dt; x += v * dt; t += dt;
    if (Math.abs(x - 1) < 0.001 && Math.abs(v) < 0.01) { if (!settle) settle = t; if (t > settle + 0.02) break; }
  }
  const total = t; const n = 40; x = 0; v = 0; t = 0;
  for (let i = 0; i <= n; i++) {
    const target = total * i / n;
    while (t < target) { const a = -k * (x - 1) - c * v; v += a * dt; x += v * dt; t += dt; }
    pts.push(+x.toFixed(4));
  }
  pts[pts.length - 1] = 1;
  return { easing: `linear(${pts.join(', ')})`, duration: Math.round(total * 1000) };
}

/* Instala las curvas en :root */
function installSpringCurves(){
  const s = springCSS(0.42, 0.86);
  const r = document.documentElement.style;
  r.setProperty('--spring', s.easing);
  r.setProperty('--spring-d', s.duration + 'ms');
}

/* Interpolación útil para gestos */
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/* Resistencia de goma al pasar de un límite, como iOS */
const rubber = (x, d = 300, c = 0.55) => (1 - (1 / (x * c / d + 1))) * d;

Object.assign(__exports, { params, springsRunning, Spring, springCSS, installSpringCurves, lerp, clamp, rubber });
});
__def("js/util.js", function(__exports){
/* =====================================================================
   Utilidades compartidas: iconos, fechas, imágenes y lógica de los datos
   (los datos vienen de data/data.js y data/mapas.js como globales)
   ===================================================================== */

/* ---------- Iconos de trazo fino (estilo SF Symbols, dibujados a mano) ---------- */
const P = {
  hoy:'<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M3.5 9h17M8 13h4M8 16.5h7"/>',
  agenda:'<rect x="3.5" y="4.5" width="17" height="16" rx="3.5"/><path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4"/><circle cx="8.5" cy="14" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="14" r=".9" fill="currentColor" stroke="none"/><circle cx="15.5" cy="14" r=".9" fill="currentColor" stroke="none"/><circle cx="8.5" cy="17.2" r=".9" fill="currentColor" stroke="none"/><circle cx="12" cy="17.2" r=".9" fill="currentColor" stroke="none"/>',
  fototeca:'<rect x="3" y="5" width="15" height="13" rx="3"/><path d="M6.5 2.8h11A3.5 3.5 0 0 1 21 6.3v9.2"/><path d="m3.5 15 3.7-3.6a1.5 1.5 0 0 1 2 0l4.8 4.6"/><circle cx="13.6" cy="9.3" r="1.5"/>',
  hermandades:'<path d="M12 2.5v5.5M9.6 4.8h4.8"/><path d="M7.5 21.5v-8.2a4.5 4.5 0 0 1 9 0v8.2"/><path d="M5 21.5h14"/><path d="M10.2 21.5v-3.2a1.8 1.8 0 0 1 3.6 0v3.2"/>',
  ajustes:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.2a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1h-.2a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.6-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5v-.2a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1h.2a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  chevR:'<path d="m9 5 7 7-7 7"/>', chevL:'<path d="m15 5-7 7 7 7"/>', chevD:'<path d="m5 9 7 7 7-7"/>',
  x:'<path d="M6 6l12 12M18 6 6 18"/>', check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>', plus:'<path d="M12 5v14M5 12h14"/>',
  search:'<circle cx="10.8" cy="10.8" r="6.3"/><path d="m15.5 15.5 4.5 4.5"/>',
  filter:'<path d="M4 6h16M7 12h10M10 18h4"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.1"/>',
  share:'<path d="M12 3.5v11M8 7.2l4-3.7 4 3.7M6.5 11H6a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5"/>',
  star:'<path d="m12 3.2 2.7 5.5 6 .9-4.35 4.25 1 6L12 17l-5.4 2.85 1-6L3.3 9.6l6-.9z"/>',
  heart:'<path d="M12 20s-7.5-4.4-7.5-10.1A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 7.5 2.9C19.5 15.6 12 20 12 20z"/>',
  pin:'<path d="M12 21s-6.5-5.7-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.3-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  route:'<circle cx="6" cy="18.5" r="2.3"/><circle cx="18" cy="5.5" r="2.3"/><path d="M8.3 18.5h8.2a3.3 3.3 0 0 0 0-6.6h-9a3.3 3.3 0 0 1 0-6.6h8.2"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  calPlus:'<rect x="3.5" y="4.5" width="17" height="16" rx="3.5"/><path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4M12 12.5v5M9.5 15h5"/>',
  directions:'<path d="M12 2.8 21.2 12 12 21.2 2.8 12z"/><path d="M9.5 14v-2.3a1 1 0 0 1 1-1H15M13 8.7l2 2-2 2"/>',
  music:'<path d="M9 18V5.5l11-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  history:'<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.5v5h5M12 7.5V12l3 2"/>',
  brush:'<path d="M18.4 2.8a2 2 0 0 1 2.8 2.8L11 15.8 8.2 13z"/><path d="M7 14.5c-2 0-3.5 1.6-3.5 3.5 0 1.2-.5 2-1.5 2.5 3.5 1 7.5-.5 7.5-3.5"/>',
  users:'<circle cx="9" cy="8" r="3.4"/><path d="M2.8 19.5c.6-3.4 3.2-5.2 6.2-5.2s5.6 1.8 6.2 5.2M16 4.8a3.4 3.4 0 0 1 0 6.4M18 14.6c1.8.6 3 2.2 3.3 4.9"/>',
  church:'<path d="M12 2.5v4M10 4.5h4M5.5 21V11.5L12 7l6.5 4.5V21M3.5 21h17M10 21v-4a2 2 0 0 1 4 0v4"/>',
  cross:'<path d="M12 2.8v18.4M6.6 8h10.8"/>',
  image:'<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><circle cx="9" cy="9" r="1.8"/><path d="m20.5 15-5-5L5 20.5"/>',
  grid:'<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
  ig:'<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.9"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none"/>',
  external:'<path d="M14 4h6v6M20 4l-8.5 8.5M18 14.5v3.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h3.5"/>',
  phone:'<rect x="6.5" y="2.5" width="11" height="19" rx="3"/><path d="M10.5 18.5h3"/>',
  call:'<path d="M5.2 3.8h3.5l1.8 4.6-2.2 1.3a10.5 10.5 0 0 0 5.9 5.9l1.3-2.2 4.6 1.8v3.5a2 2 0 0 1-2.1 2A16.4 16.4 0 0 1 3.2 5.9a2 2 0 0 1 2-2.1z"/>',
  download:'<path d="M12 3.5v11.5M7.5 10.5 12 15l4.5-4.5M5 20h14"/>',
  trash:'<path d="M4.5 6.5h15M9.5 6.5V4.5h5v2M6.5 6.5l.9 13a1.5 1.5 0 0 0 1.5 1.4h6.2a1.5 1.5 0 0 0 1.5-1.4l.9-13"/>',
  moon:'<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>', sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/>',
  textsize:'<path d="M4 19 9 6l5 13M5.8 14.5h6.4M14.5 19l3-7.5 3 7.5M15.6 16.6h3.8"/>',
  palette:'<path d="M12 3a9 9 0 1 0 0 18c1.2 0 1.8-.8 1.8-1.7 0-1-.8-1.4-.8-2.4 0-1 .9-1.7 2-1.7H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3z"/><circle cx="7.5" cy="11.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="10" cy="7.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="14.5" cy="7.5" r="1.1" fill="currentColor" stroke="none"/>',
  bell:'<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z"/><path d="M10 20.8a2 2 0 0 0 4 0"/>',
  database:'<ellipse cx="12" cy="6" rx="7.5" ry="2.8"/><path d="M4.5 6v12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8V6M4.5 12c0 1.6 3.4 2.8 7.5 2.8s7.5-1.2 7.5-2.8"/>',
  homeadd:'<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M12 8.5v7M8.5 12h7"/>',
  lazo:'<path d="M12 3.2c-2 0-3.3 1.5-3.3 3.4 0 2.2 1.9 4.4 3.3 6 1.4-1.6 3.3-3.8 3.3-6 0-1.9-1.3-3.4-3.3-3.4z"/><path d="M10.6 11.4 6.2 21l2.9-1 1.5 2.4 2.7-6.6M13.4 11.4 17.8 21l-2.9-1-1.5 2.4"/>',
  drop:'<path d="M12 3s6 6.6 6 11a6 6 0 0 1-12 0c0-4.4 6-11 6-11z"/>',
  paso:'<path d="M3 12.5h18l-1.5 3h-15z"/><path d="M6 15.5v4M10 15.5v4M14 15.5v4M18 15.5v4"/><path d="M12 3v7M9.5 5.5h5"/>',
  inmaculada:'<path d="M3.5 15.5c2.2 3 5.1 4.5 8.5 4.5s6.3-1.5 8.5-4.5c-2.5 1.6-5.3 2.4-8.5 2.4s-6-.8-8.5-2.4z"/><path d="M12 3.2l1.3 2.7 2.9.3-2.2 2 .6 2.9L12 9.6l-2.6 1.5.6-2.9-2.2-2 2.9-.3z"/>',
  ancla:'<circle cx="12" cy="4.8" r="1.8"/><path d="M12 6.6V21M8.5 10h7M4.5 13.5c.4 4.2 3.6 7.5 7.5 7.5s7.1-3.3 7.5-7.5M4.5 13.5 3 15.5M4.5 13.5l2.2 1M19.5 13.5l1.5 2M19.5 13.5l-2.2 1"/>',
  estrella:'<path d="M9 3l1.4 3.3 3.5.3-2.7 2.3.9 3.5L9 10.5l-3.1 1.9.9-3.5-2.7-2.3 3.5-.3z"/><path d="M12.5 12.5 20 21M11.2 14.2l3.6 6.6M14.4 11.4l6.4 4"/>',
  belen:'<path d="M3 11l3.5 7h11L21 11z"/><path d="M6.5 18 4.5 21M17.5 18l2 3"/><circle cx="12" cy="7" r="2"/><path d="M9 11c.8-1.3 1.8-2 3-2s2.2.7 3 2"/>',
  camello:'<path d="M3.5 14.5c0-2 .9-3.3 2.2-3.5.5-3 1.6-4.5 3-4.5s2.3 1.4 2.7 3.3c.5-1.4 1.3-2.3 2.4-2.3 1.3 0 2.3 1.6 2.6 4l1.5-5.4c.2-.8.9-1.3 1.7-1.2l1.4.3-.4 1.5h-1.1L18 14.5z"/><path d="M5.5 14.5V21M8.5 14.5V21M14 14.5V21M16.8 14.5V21"/>',
  corona:'<path d="M4 17.5 3 8l5 4 4-7 4 7 5-4-1 9.5z"/><path d="M4.5 21h15"/>',
  cristoRey:'<path d="M5 19.5 4 10l4.5 3.5L12 8l3.5 5.5L20 10l-1 9.5z"/><path d="M12 2v5M10 4h4M4.5 22h15"/>',
  medalla:'<path d="M8 2.5 12 8l4-5.5"/><ellipse cx="12" cy="15" rx="5.5" ry="6.5"/><path d="M12 11.5v6M10 13.5h4"/>',
  candle:'<path d="M9 21h6M10 21V11h4v10"/><path d="M12 8.5c-1.2-1-1.6-2.1-1-3.3.4-.8 1-1.5 1-2.7 1.3.9 2 2.2 2 3.5a2 2 0 0 1-2 2.5z"/>',
  wifiOff:'<path d="M3 3l18 18M8.5 16.5a5 5 0 0 1 7 0M5 13a10 10 0 0 1 5-2.7M19 13a10 10 0 0 0-2.3-1.7M2 9.5a15 15 0 0 1 4.5-2.8M22 9.5A15 15 0 0 0 11 6"/><circle cx="12" cy="20" r=".9" fill="currentColor" stroke="none"/>',
  sparkle:'<path d="M12 3c.6 4.3 2.7 6.4 7 7-4.3.6-6.4 2.7-7 7-.6-4.3-2.7-6.4-7-7 4.3-.6 6.4-2.7 7-7z"/>',
  ellipsis:'<circle cx="6" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none"/><circle cx="18" cy="12" r="1.3" fill="currentColor" stroke="none"/>',
  map:'<path d="m9 4.5-5.5 2v13l5.5-2 6 2 5.5-2v-13l-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
  pinFill:'<path d="M12 21s-6.5-5.7-6.5-11A6.5 6.5 0 0 1 18.5 10c0 5.3-6.5 11-6.5 11z" fill="currentColor"/>',
  newspaper:'<path d="M5 4.5h11a2 2 0 0 1 2 2V18a2.5 2.5 0 0 0 2.5 2.5H6.5A2.5 2.5 0 0 1 4 18V5.5a1 1 0 0 1 1-1z"/><path d="M18 9h2.5V18a2.5 2.5 0 0 1-2.5 2.5M7.5 8.5h7M7.5 12h7M7.5 15.5h4"/>'
};
const icon = (n, s = 22, cls = '') => `<svg class="i ${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ''}</svg>`;

/* ---------- DOM ---------- */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
function h(html){ const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
const store = {
  get(k){ try { return localStorage.getItem(k); } catch (e) { return null; } },
  set(k, v){ try { localStorage.setItem(k, v); } catch (e) {} }
};

/* ---------- Imágenes ---------- */
const cld0 = (url, w) => {
  if (!url) return url;
  w = Math.round(w);   // los servidores de fotos solo aceptan anchos enteros (w148.2 no carga)
  if (url.includes('res.cloudinary.com') && url.includes('/upload/v')) return url.replace('/upload/', `/upload/f_auto,q_auto,c_limit,w_${w}/`);
  if (url.includes('googleusercontent.com')) return url.replace(/\/[sw]\d+(-[a-z0-9-]+)?\//, `/w${Math.min(w, 1600)}/`);
  if (/^img\/[\w\/-]+\.webp$/.test(url) && w <= 700) return url.replace(/\.webp$/, '-640.webp');
  // Fotos propias en JPEG: versión de 640 px para móvil y miniaturas (la generan las herramientas al publicar)
  if (/^img\/[\w\/-]+\.jpg$/.test(url) && !/-(640|bg)\.jpg$/.test(url) && w <= 700) return url.replace(/\.jpg$/, '-640.jpg');
  return url;
};
/* En el archivo único, las fotos propias van incrustadas (SSCR_INLINE) */
const cld = (url, w) => { const u = cld0(url, w); return (window.SSCR_INLINE && window.SSCR_INLINE[u]) || u; };
const srcset = (url, ws) => ws.map(w => `${cld(url, w)} ${w}w`).join(', ');
/* <img> con estado de carga (esqueleto) */
const img = (url, w, { cls = '', alt = '', sizes = '', ws = null, eager = false, pos = '', style = '' } = {}) =>
  `<img class="${cls}" src="${cld(url, w)}"${ws ? ` srcset="${srcset(url, ws)}" sizes="${sizes || '100vw'}"` : ''} alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'} decoding="async"${pos || style ? ` style="${pos ? `object-position:${pos};` : ''}${style}"` : ''}>`;
function markLoaded(root){ $$('img', root || document).forEach(i => { if (i.complete && i.naturalWidth) i.classList.add('is-loaded'); }); }

/* ---------- Fechas ---------- */
const MONTHS = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const WEEKDAYS = ['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d || 1); };
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const SMALL = new Set(['de','del','la','las','los','y','en','el']);
const titleCase = s => String(s).toLowerCase().split(' ').map((w, i) => i > 0 && SMALL.has(w) ? w : cap(w)).join(' ');
const slug = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fmtLong = iso => cap(parseISO(iso).toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long', year:'numeric' }));
const fmtDay = iso => cap(parseISO(iso).toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long' }));
const fmtShort = iso => parseISO(iso).toLocaleDateString('es-ES', { day:'numeric', month:'long' });
const fmtNewsDate = s => /^\d{4}-\d{2}$/.test(s) ? cap(`${MONTHS[+s.slice(5, 7) - 1]} de ${s.slice(0, 4)}`) : /^\d{4}-\d{2}-\d{2}$/.test(s) ? fmtShort(s) + ' de ' + s.slice(0, 4) : '';
const isMissing = v => !v || /^\s*no especificad/i.test(v) || /en confirmación|por confirmar/i.test(v);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const TODAY = toISO(new Date());

/* ---------- Semana Santa ---------- */
function easter(y){
  const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),
    hh=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-hh-k)%7,m=Math.floor((a+11*hh+22*l)/451),
    month=Math.floor((hh+l-7*m+114)/31),day=((hh+l-7*m+114)%31)+1;
  return new Date(y, month - 1, day);
}
function nextSS(){
  const now = new Date(); now.setHours(0, 0, 0, 0);
  let y = now.getFullYear(), pascua = easter(y);
  if (now > pascua) pascua = easter(++y);
  return { y, pascua };
}
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

/* Construye las fechas de cada jornada de Semana Santa */
const JF = JORNADA_FECHAS;
const SS_DAYS = [];
(function buildSemanaSanta(){
  const { y, pascua } = nextSS();
  const at = off => addDays(pascua, off);
  const dm = d => `${d.getDate()} de ${MONTHS[d.getMonth()]}`;
  Object.entries(JORNADA_OFFSETS).forEach(([k, offs]) => {
    const ds = offs.map(at);
    const txt = ds.length > 1 && ds[0].getMonth() === ds[1].getMonth() ? `${ds[0].getDate()} y ${dm(ds[1])}` : ds.map(dm).join(' y ');
    JORNADA_FECHAS[k] = { txt:`${txt} de ${y}`, iso:toISO(ds[0]), isos: ds.map(toISO) };
  });
  for (let i = EVENTOS.length - 1; i >= 0; i--) if (EVENTOS[i].type === 'procesion' && !EVENTOS[i].keep) EVENTOS.splice(i, 1);
  // Las jornadas de Semana Santa no son actos de la agenda: van aparte (fichas de hermandad y «Hoy en la calle»)
  PROC_EVENTS.forEach(p => SS_DAYS.push({ id:p.id, date:toISO(at(p.off)), title:p.title, type:'procesion' }));
})();

/* ---------- Agenda ---------- */
const typeOf = id => TYPES.find(t => t.id === id) || TYPES[0];
/* Nombre del tipo en un acto: «typeOne» lo cambia solo para ese acto (p. ej. «Acto» en un pregón) */
const typeName = (t, e) => e && e.typeOne && t === e.type ? e.typeOne : typeOf(t).one;
const TYPE_ORDER = TYPES.map(t => t.id);
const evDates = e => e.dates || [e.date];
const evTypesOn = (e, iso) => [...new Set([e.type, ...((e.secondaryTypes && e.secondaryTypes[iso]) || [])])];
const timeOf = e => { const m = String(e.time || '').match(/(\d{1,2}):(\d{2})/); return m ? `${pad(m[1])}:${m[2]}` : null; };
const ALL_DATES = [...new Set(EVENTOS.flatMap(evDates))].sort();
const evById = id => EVENTOS.find(e => e.id === id);
function eventsOn(iso, active){
  return EVENTOS
    .filter(e => !e.tbd && evDates(e).includes(iso) && (!active || evTypesOn(e, iso).some(t => active.has(t))))
    .sort((a, b) => (TYPE_ORDER.indexOf(a.type) - TYPE_ORDER.indexOf(b.type)) || (timeOf(a) || '99').localeCompare(timeOf(b) || '99'));
}
function nextEvent(fromISO = TODAY){
  const list = [];
  EVENTOS.forEach(e => { if (e.tbd) return; const d = evDates(e).find(x => x >= fromISO); if (d) list.push({ e, d }); });
  return list.sort((a, b) => a.d.localeCompare(b.d) || (timeOf(a.e) || '99').localeCompare(timeOf(b.e) || '99'));
}

/* ---------- Hermandades ---------- */
const HERMS = [];   // lista plana: { id, j, i, h, name }
HERMANDADES_DATA.forEach(j => j.items.forEach((hh, i) => {
  const name = hh.nombreCorto || hh.nombre;
  HERMS.push({ id:`${slug(j.jornada)}/${slug(name)}`, j:j.jornada, i, h:hh, name });
}));
const hermById = id => HERMS.find(x => x.id === id);
const jornadaBySlug = s => HERMANDADES_DATA.find(j => slug(j.jornada) === s);
/* Hermandades únicas (sin repetir las que salen en dos jornadas ni el Vía Crucis) */
const HERM_UNIQUE = (() => { const seen = new Set(); return HERMS.filter(x => { const k = slug(x.name); if (x.h.isViaCrucis || seen.has(k)) return false; seen.add(k); return true; }); })();
function salida(hh){
  const line = String(hh.itinerarioHorarios || '').split('\n').find(l => /\d{1,2}:\d{2}/.test(l));
  const m = line && line.match(/(\d{1,2}:\d{2})/);
  return m ? m[1].padStart(5, '0') : null;
}
function entrada(hh){
  const lines = String(hh.itinerarioHorarios || '').split('\n').filter(l => /\d{1,2}:\d{2}/.test(l));
  const last = lines[lines.length - 1]; const m = last && /entrada/i.test(last) && last.match(/(\d{1,2}:\d{2})/);
  return m ? m[1].padStart(5, '0') : null;
}
function jornadasFor(e){ return (PROC_JORNADA[e.title] || []).map(n => HERMANDADES_DATA.find(j => j.jornada === n)).filter(Boolean); }
function hermsFor(e){ return jornadasFor(e).flatMap(j => j.items.map((hh, i) => HERMS.find(x => x.j === j.jornada && x.i === i))).filter(x => x && (!x.h.diaSalida || x.h.diaSalida === e.title)); }
/* Fecha de salida procesional de una hermandad (a partir de su jornada) */
function procDateFor(x){
  const ev = SS_DAYS.find(e => hermsFor(e).some(y => y.id === x.id));
  return ev ? { iso: ev.date, title: ev.title, id: ev.id } : null;
}
/* Todas las fotos de la fototeca, con su hermandad y jornada (sin fecha en los datos) */
const PHOTOS = (() => {
  const out = [], seen = new Set();
  HERMS.forEach(x => [x.h.image, ...(x.h.galeria || [])].filter(Boolean).forEach(u => { if (seen.has(u)) return; seen.add(u); out.push({ url:u, herm:x, credit:'Laura Arroyo · Objetivo Cofrade' }); }));
  return out;
})();

/* ---------- Textos ---------- */
function richText(t){
  return String(t || '').split(/\n{2,}/).map(par => {
    let out = '', buf = [], list = [];
    const bold = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');   // **negrita**
    const flushP = () => { if (buf.length) { out += `<p>${buf.map(bold).join('<br>')}</p>`; buf = []; } };
    const flushL = () => { if (list.length) { out += `<ul>${list.map(x => `<li>${bold(x)}</li>`).join('')}</ul>`; list = []; } };
    par.split('\n').forEach(raw => {
      const s = raw.trim(); if (!s) return;
      const q = s.match(/^["“](.+)["”]\.?$/);
      if (/^-\s+/.test(s)) { flushP(); list.push(s.replace(/^-\s+/, '')); }
      else if (q) { flushP(); flushL(); out += `<blockquote>${esc(q[1])}</blockquote>`; }
      else { flushL(); buf.push(s); }
    });
    flushP(); flushL(); return out;
  }).join('');
}
function timelineRows(text){
  const lines = String(text || '').split('\n').map(s => s.trim()).filter(Boolean);
  const re = /^(.*?)[\s,:]*(?:a las\s*)?(\d{1,2}:\d{2})\s*h?\.?$/i;
  return lines.map(l => { const m = l.match(re); return m ? { t:m[2].padStart(5, '0'), p:m[1].replace(/[\s:,.]+$/, '') } : { t:'', p:l }; });
}

/* ---------- Calendario (.ics) ---------- */
function icsFor(e, iso){
  const day = iso || e.date, d = day.replace(/-/g, ''), t = timeOf(e);
  const clean = s => String(s || '').replace(/<[^>]+>/g, '').replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  let start, end;
  if (t) {
    const [hh, mm] = t.split(':').map(Number);
    start = `DTSTART;TZID=Europe/Madrid:${d}T${pad(hh)}${pad(mm)}00`;
    const em = String(e.end || '').match(/^(\d{1,2}):(\d{2})$/);
    end = em ? `DTEND;TZID=Europe/Madrid:${d}T${pad(em[1])}${em[2]}00` : hh < 22 ? `DTEND;TZID=Europe/Madrid:${d}T${pad(hh + 2)}${pad(mm)}00` : 'DURATION:PT2H';
  } else {
    const n = parseISO(day); n.setDate(n.getDate() + 1);
    start = `DTSTART;VALUE=DATE:${d}`; end = `DTEND;VALUE=DATE:${toISO(n).replace(/-/g, '')}`;
  }
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//SS Ciudad Real//Agenda cofrade//ES','CALSCALE:GREGORIAN','BEGIN:VEVENT',
    `UID:sscr-${e.id}-${d}@ssciudadreal`, `DTSTAMP:${stamp}`, start, end, `SUMMARY:${clean(e.title)}`,
    e.location ? `LOCATION:${clean(e.location + ', Ciudad Real')}` : 'LOCATION:Ciudad Real',
    `DESCRIPTION:${clean((e.hermandad ? e.hermandad + '\n\n' : '') + (e.fullDesc || e.desc || '') + '\n\nSS Ciudad Real · ' + SITE.url)}`,
    'END:VEVENT','END:VCALENDAR'].join('\r\n');
}
function downloadICS(e, iso){
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([icsFor(e, iso)], { type:'text/calendar;charset=utf-8' }));
  a.download = slug(e.title).slice(0, 60) + '.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
/* «Cómo llegar»: búsqueda por el texto del lugar en Mapas de Apple (sin inventar coordenadas) */
const directionsURL = place => `https://maps.apple.com/?q=${encodeURIComponent(place + ', Ciudad Real')}`;

/* Compartir nativo con alternativa de copiar enlace */
/* El enlace siempre apunta a la web pública: abierta como archivo o en local, location.origin no sirve («null», localhost) */
/* y la ruta va tras «#/» para que abra aunque el servidor no redirija las rutas a index.html */
const publicURL = url => { const p = String(url || '').replace(/^(null|[a-z]+:\/\/[^/]*)/i, '').replace(/^\/?#/, ''); return SITE.url.replace(/\/$/, '') + (p && p !== '/' ? '/#' + p : '/'); };
async function copyText(text){
  if (navigator.clipboard && window.isSecureContext) { try { await navigator.clipboard.writeText(text); return; } catch (e) {} }
  const t = document.createElement('textarea');
  t.value = text; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
  document.body.appendChild(t); t.select(); t.setSelectionRange(0, text.length);
  const ok = document.execCommand('copy'); t.remove();
  if (!ok) throw new Error('copy');
}
async function share(title, url, toast){
  url = publicURL(url || currentPathURL());
  const data = { title, text: title + ' · SS Ciudad Real', url };
  if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
    try { await navigator.share(data); return; }
    catch (e) { if (e && e.name === 'AbortError') return; }   // cancelado por el usuario; otro error → copiar
  }
  try { await copyText(url); toast && toast('Enlace copiado', 'check'); } catch (e) { toast && toast('No se ha podido copiar el enlace', 'info'); }
}
const currentPathURL = () => location.protocol === 'file:' ? (location.hash.replace(/^#/, '') || '/') : location.pathname;

Object.assign(__exports, { icon, $, $$, esc, h, store, cld, srcset, img, markLoaded, MONTHS, WEEKDAYS, pad, toISO, parseISO, cap, titleCase, slug, fmtLong, fmtDay, fmtShort, fmtNewsDate, isMissing, plural, TODAY, easter, nextSS, addDays, JF, SS_DAYS, typeOf, typeName, TYPE_ORDER, evDates, evTypesOn, timeOf, ALL_DATES, evById, eventsOn, nextEvent, HERMS, hermById, jornadaBySlug, HERM_UNIQUE, salida, entrada, jornadasFor, hermsFor, procDateFor, PHOTOS, richText, timelineRows, icsFor, downloadICS, directionsURL, share });
});
__def("js/ui.js", function(__exports){
/* =====================================================================
   Componentes de interfaz: avisos, alertas, hojas modales, menús
   contextuales, controles segmentados e interruptores
   ===================================================================== */
const { icon, h, esc, $, $$, markLoaded } = __req("js/util.js");
const { Spring, clamp, rubber } = __req("js/spring.js");
const { prefs } = __req("js/settings.js");

const isDesktop = () => matchMedia('(min-width: 768px)').matches;
const vibrate = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

/* ---------- Avisos (toast) en cápsula de cristal ---------- */
let toastEl, toastTimer;
function toast(text, ic = 'check'){
  if (!toastEl) { toastEl = h(`<div class="toast glass" role="status" aria-live="polite"></div>`); document.body.appendChild(toastEl); }
  toastEl.innerHTML = `${icon(ic, 20)}<span>${esc(text)}</span>`;
  requestAnimationFrame(() => toastEl.classList.add('is-on'));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => toastEl.classList.remove('is-on'), 2200);
}

/* ---------- Alertas al estilo iOS ---------- */
function alertBox({ title, text = '', buttons = [{ label:'Aceptar', bold:true }] }){
  return new Promise(resolve => {
    const layer = h(`<div class="alert-layer" role="alertdialog" aria-modal="true" aria-labelledby="al-t">
      <div class="alert glass"><div class="alert-text"><h3 id="al-t">${esc(title)}</h3>${text ? `<p>${esc(text)}</p>` : ''}</div>
      <div class="alert-btns">${buttons.map((b, i) => `<button type="button" data-i="${i}" class="${b.bold ? 'bold' : ''} ${b.danger ? 'danger' : ''}">${esc(b.label)}</button>`).join('')}</div></div></div>`);
    document.body.appendChild(layer);
    requestAnimationFrame(() => layer.classList.add('is-open'));
    const done = i => { layer.classList.remove('is-open'); setTimeout(() => layer.remove(), 220); resolve(i); };
    layer.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) done(+b.dataset.i); });
    layer.addEventListener('keydown', e => { if (e.key === 'Escape') done(-1); });
    (layer.querySelector('.bold') || layer.querySelector('button')).focus();
  });
}

/* ---------- Hojas modales con dos alturas y cierre deslizando ---------- */
const sheets = [];
function openSheet({ content, label = 'Detalle', detent = 'large', plain = false, title = '', left = '', right = 'close', onClose, onMount } = {}){
  const layer = h(`<div class="sheet-layer" role="dialog" aria-modal="true" aria-label="${esc(label)}">
    <div class="sheet-scrim"></div>
    <section class="sheet${plain ? ' plain' : ''}">
      <span class="sheet-grab" aria-hidden="true"></span>
      ${title || left || right ? `<header class="sheet-top">${left || '<span style="width:36px"></span>'}${title ? `<h2>${esc(title)}</h2>` : '<span style="flex:1"></span>'}${right === 'close' ? `<button type="button" class="gbtn glass liquid" data-sheet-close aria-label="Cerrar">${icon('x', 18)}</button>` : right}</header>` : ''}
      <div class="sheet-body"></div>
    </section></div>`);
  const sheetEl = $('.sheet', layer), body = $('.sheet-body', layer), scrim = $('.sheet-scrim', layer);
  if (typeof content === 'string') body.innerHTML = content; else if (content) body.appendChild(content);
  document.body.appendChild(layer);
  const opener = document.activeElement;
  const ctl = { el: layer, body, sheetEl, close, setDetent };
  sheets.push(ctl);
  document.documentElement.classList.add('sheet-open');
  markLoaded(body);

  const H = () => sheetEl.offsetHeight;
  const detentY = d => d === 'medium' ? Math.max(0, H() - Math.round(innerHeight * 0.52)) : 0;
  let current = detent;
  const spring = new Spring({ value: H() + 40, response: 0.44, damping: 0.88,
    onUpdate: y => { sheetEl.style.transform = `translateY(${y}px)`; scrim.style.opacity = String(clamp(1 - y / H(), 0, 1)); } });

  if (isDesktop()) {
    sheetEl.style.transition = `transform 360ms var(--spring), opacity 200ms ease`;
    requestAnimationFrame(() => { layer.classList.add('is-open'); sheetEl.style.opacity = '1'; sheetEl.style.transform = 'translate(-50%,-50%)'; });
  } else {
    layer.classList.add('is-open');
    spring.set(H() + 40);
    requestAnimationFrame(() => spring.to(detentY(current)));
  }
  onMount && onMount(ctl);
  // Foco dentro de la hoja
  setTimeout(() => { const f = body.querySelector('h1,h2,[autofocus]') || sheetEl; f.setAttribute('tabindex', '-1'); f.focus({ preventScroll:true }); }, 60);

  function setDetent(d){ current = d; if (!isDesktop()) spring.to(detentY(d)); }
  function close(){
    if (ctl.closed) return; ctl.closed = true;
    sheets.splice(sheets.indexOf(ctl), 1);
    if (!sheets.length) document.documentElement.classList.remove('sheet-open');
    const fin = () => { layer.remove(); onClose && onClose(); if (opener && document.contains(opener)) opener.focus({ preventScroll:true }); };
    if (isDesktop()) { sheetEl.style.opacity = '0'; sheetEl.style.transform = 'translate(-50%,-45%) scale(.96)'; layer.classList.remove('is-open'); setTimeout(fin, 240); }
    else { layer.classList.remove('is-open'); spring.onRest = fin; spring.to(H() + 40); if (prefs.motionOff) fin(); }
  }
  layer.addEventListener('click', e => { if (e.target === scrim || e.target.closest('[data-sheet-close]')) close(); });
  layer.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    if (e.key === 'Tab') { // foco atrapado
      const f = $$('button,a[href],input,select,textarea,[tabindex]:not([tabindex="-1"])', sheetEl).filter(x => !x.disabled && x.offsetParent);
      if (!f.length) return; const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  // Arrastre con el dedo: sigue 1:1 y cierra o cambia de altura según velocidad
  let drag = null;
  sheetEl.addEventListener('pointerdown', e => {
    if (isDesktop() || e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.target.closest('input,textarea,.no-drag,.cband,.map-frame,.hscroll')) return;
    const onTop = !!e.target.closest('.sheet-top,.sheet-grab');
    if (!onTop && body.scrollTop > 0) return;
    drag = { y0:e.clientY, start:spring.x, t:performance.now(), y:e.clientY, v:0, active:false, onTop, id:e.pointerId };
  });
  sheetEl.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dy = e.clientY - drag.y0;
    if (!drag.active) {
      if (Math.abs(dy) < 6) return;
      if (dy < 0 && !drag.onTop && current === 'large') { drag = null; return; }
      drag.active = true; spring.stop(); try { sheetEl.setPointerCapture(e.pointerId); } catch (_) {}
    }
    const now = performance.now(); drag.v = (e.clientY - drag.y) / Math.max(1, now - drag.t) * 1000; drag.y = e.clientY; drag.t = now;
    let y = drag.start + dy;
    if (y < 0) y = -rubber(-y, 120);
    spring.set(y);
  });
  const end = () => {
    if (!drag) return; const d = drag; drag = null; if (!d.active) return;
    const y = spring.x, v = d.v, proj = y + v * 0.2, mid = detentY('medium');
    if (proj > H() * 0.6 || (v > 900 && (current === 'medium' || y > mid * 0.5))) return close();
    if (detent === 'medium' || current === 'medium') current = proj > mid * 0.5 && mid > 0 ? 'medium' : 'large';
    spring.to(detentY(current), v);
  };
  sheetEl.addEventListener('pointerup', end); sheetEl.addEventListener('pointercancel', end);
  body.addEventListener('scroll', () => { if (current === 'medium' && body.scrollTop > 2) setDetent('large'); }, { passive:true });
  return ctl;
}
const topSheet = () => sheets[sheets.length - 1];
const closeAllSheets = () => [...sheets].reverse().forEach(s => s.close());

/* ---------- Menú contextual al mantener pulsado ---------- */
function longPress(root, selector, getMenu){
  let timer = 0, start = null, target = null;
  root.addEventListener('pointerdown', e => {
    const el = e.target.closest(selector); if (!el || e.button > 0) return;
    target = el; start = { x:e.clientX, y:e.clientY };
    clearTimeout(timer);
    timer = setTimeout(() => { const items = getMenu(target); if (items && items.length) { target.dataset.lp = '1'; openContextMenu(target, items); } }, 480);
  });
  root.addEventListener('pointermove', e => { if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) clearTimeout(timer); });
  ['pointerup','pointercancel','pointerleave'].forEach(t => root.addEventListener(t, () => clearTimeout(timer)));
  root.addEventListener('contextmenu', e => { if (e.target.closest(selector)) e.preventDefault(); });
  // Evita el clic que sigue a la pulsación larga
  root.addEventListener('click', e => { const el = e.target.closest(selector); if (el && el.dataset.lp) { e.preventDefault(); e.stopPropagation(); delete el.dataset.lp; } }, true);
}
function openContextMenu(el, items){
  vibrate(10);
  const r = el.getBoundingClientRect();
  const layer = h(`<div class="ctx-layer" role="menu"></div>`);
  const prev = el.cloneNode(true); prev.classList.add('ctx-preview'); prev.removeAttribute('id');
  Object.assign(prev.style, { left:r.left + 'px', top:r.top + 'px', width:r.width + 'px', height:r.height + 'px', margin:0 });
  const menu = h(`<div class="ctx-menu glass">${items.map((it, i) => `<button type="button" role="menuitem" data-i="${i}" class="${it.danger ? 'cell-danger' : ''}"><span>${esc(it.label)}</span>${icon(it.icon || 'chevR', 20)}</button>`).join('')}</div>`);
  layer.append(prev, menu); document.body.appendChild(layer);
  const mh = items.length * 44, below = r.bottom + 12 + mh < innerHeight - 20;
  const lift = below ? 0 : Math.max(0, r.bottom + 12 + mh - (innerHeight - 20));
  menu.style.left = clamp(r.left, 12, innerWidth - 262) + 'px';
  menu.style.top = (below ? r.bottom + 12 - lift : Math.max(12, r.top - mh - 12)) + 'px';
  menu.style.setProperty('--oy', below ? '0' : '100%');
  requestAnimationFrame(() => { layer.classList.add('is-open'); prev.style.transform = `translateY(${-lift}px) scale(1.03)`; });
  const close = () => { layer.classList.remove('is-open'); prev.style.transform = ''; setTimeout(() => layer.remove(), 260); };
  layer.addEventListener('click', e => { const b = e.target.closest('[data-i]'); close(); if (b) setTimeout(() => items[+b.dataset.i].run(), 120); });
  layer.querySelector('button').focus();
  layer.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
}

/* ---------- Control segmentado con indicador que se desliza ---------- */
function segmented(options, value, { glass = false, label = '' } = {}){
  return `<div class="seg${glass ? ' glass' : ''}" role="tablist" aria-label="${esc(label)}" style="--n:${options.length}">
    <span class="seg-ind" style="width:calc((100% - ${glass ? 8 : 4}px) / ${options.length});transform:translateX(${options.findIndex(o => o[0] === value) * 100}%)"></span>
    ${options.map(([v, t]) => `<button type="button" role="tab" data-seg="${esc(v)}" aria-pressed="${v === value}" aria-selected="${v === value}">${esc(t)}</button>`).join('')}</div>`;
}
function moveSeg(seg, value){
  const btns = $$('[data-seg]', seg); const i = btns.findIndex(b => b.dataset.seg === value);
  btns.forEach(b => { const on = b.dataset.seg === value; b.setAttribute('aria-pressed', on); b.setAttribute('aria-selected', on); });
  $('.seg-ind', seg).style.transform = `translateX(${i * 100}%)`;
}

/* Interruptor: nativo de iOS (input switch) con aspecto idéntico en el resto */
const switchHTML = (name, on, label) => `<input type="checkbox" switch class="switch" data-switch="${esc(name)}" ${on ? 'checked' : ''} aria-label="${esc(label)}">`;
const spinner = () => `<span class="spinner" role="progressbar" aria-label="Cargando">${'<i></i>'.repeat(8)}</span>`;

Object.assign(__exports, { toast, alertBox, openSheet, topSheet, closeAllSheets, longPress, openContextMenu, segmented, moveSeg, switchHTML, spinner });
});
__def("js/router.js", function(__exports){
/* =====================================================================
   Navegación de iOS
   - Cinco pestañas, cada una con su propia pila y su scroll.
   - Push desde la derecha y volver deslizando desde el borde (con muelle).
   - Título grande que se recoge en la barra de cristal al hacer scroll.
   - Rutas con URL propia (History API; con hash si se abre como archivo).
   ===================================================================== */
const { icon, h, esc, $, $$, markLoaded } = __req("js/util.js");
const { Spring, clamp, springsRunning } = __req("js/spring.js");
const { prefs } = __req("js/settings.js");
const { closeAllSheets } = __req("js/ui.js");

const TABS = [
  { id:'hoy', label:'Hoy', icon:'hoy' },
  { id:'agenda', label:'Agenda', icon:'agenda' },
  { id:'hermandades', label:'Hermandades', icon:'hermandades' },
  { id:'fototeca', label:'Fototeca', icon:'fototeca' },
  { id:'noticias', label:'Noticias', icon:'newspaper' },
  { id:'ajustes', label:'Ajustes', icon:'ajustes', hidden:true }   // se abre desde el botón de perfil, como en el App Store
];
const VISIBLE = TABS.filter(t => !t.hidden);
const HASH = location.protocol === 'file:' || window.SSCR_HASH_ROUTER;
const routes = [];
const state = { tab:'hoy', tabs:{}, busy:false };
let stage, tabbar;

function register(pattern, tab, factory){ routes.push({ re: new RegExp('^' + pattern + '$'), tab, factory }); }
// Los enlaces compartidos llevan la ruta tras «#/» (funcionan aunque el servidor solo tenga index.html)
const currentPath = () => HASH || /^#\//.test(location.hash) ? (location.hash.replace(/^#/, '') || '/hoy') : (location.pathname.replace(/\/index\.html$/, '/').replace(/(.)\/$/, '$1') || '/');  // «/hoy/» (página propia de la ruta) = «/hoy»
const toURL = p => HASH ? '#' + p : p;
function match(path){
  if (path === '/' || path === '') path = '/hoy';
  for (const r of routes) { const m = path.match(r.re); if (m) return { ...r, params: m.slice(1).map(decodeURIComponent), path }; }
  return null;
}
const activeTab = () => state.tab;
/* Espejo del historial: cada entrada guarda su índice para saber qué hay justo detrás.
   «Atrás» solo usa history.back() si la entrada anterior es de verdad la pantalla de debajo;
   si no (historial desfasado tras cambiar de pestaña, enlaces entre galerías…), vuelve sin
   tocar el historial. Así nunca se salta pantallas ni acaba en Hoy. */
let hIdx = 0; const hPaths = [];
function hPush(tab, path){ hIdx++; hPaths.length = hIdx; hPaths[hIdx] = path; history.pushState({ tab, i:hIdx }, '', toURL(path)); }
function hReplace(tab, path){ hPaths[hIdx] = path; history.replaceState({ tab, i:hIdx }, '', toURL(path)); }
const topScreen = (tab = state.tab) => { const s = state.tabs[tab].stack; return s[s.length - 1]; };

/* ---------- Construcción de una pantalla ---------- */
/* opts: title, large (título grande), overline, grouped, right (HTML), content (HTML o nodo), noNav, clearNav */
function screen(opts){
  const el = h(`<section class="screen${opts.grouped ? ' grouped' : ''}${opts.noNav ? ' no-nav' : ''}" aria-label="${esc(opts.title || '')}">
    <div class="scroller">${opts.large !== false && opts.title ? `<header class="large-head">${opts.overline ? `<p class="overline">${esc(opts.overline)}</p>` : ''}<div class="large-head-row"><h1 class="large-title">${esc(opts.title)}</h1>${opts.titleAside || ''}</div></header>` : ''}</div>
    ${opts.noNav ? '' : `<nav class="navbar${opts.large === false ? ' show-title' : ''}${opts.clearNav ? ' clear' : ''}"><div class="nav-left"></div><div class="nav-title" aria-hidden="${opts.large !== false}">${esc(opts.navTitle || opts.title || '')}</div><div class="nav-right">${opts.right || ''}</div></nav>`}
  </section>`);
  const sc = $('.scroller', el);
  if (typeof opts.content === 'string') sc.insertAdjacentHTML('beforeend', opts.content);
  else if (opts.content) sc.appendChild(opts.content);
  return { el, title: opts.title || opts.navTitle || '', scroller: sc, navbar: $('.navbar', el), onShow: opts.onShow, onDestroy: opts.onDestroy, setup: opts.setup };
}

function wireScreen(s, backTitle){
  const nav = s.navbar;
  if (nav && backTitle !== undefined) {
    $('.nav-left', nav).innerHTML = `<button type="button" class="back-btn" data-back aria-label="Volver a ${esc(backTitle)}">${icon('chevL', 24)}<span>${esc(backTitle)}</span></button>`;
  }
  let lastY = 0;
  s.scroller.addEventListener('scroll', () => {
    const y = s.scroller.scrollTop;
    if (nav) {
      nav.classList.toggle('is-scrolled', y > 2);
      const lt = $('.large-title', s.scroller);
      if (lt && !nav.classList.contains('show-title')) {
        const over = y > 44; nav.querySelector('.nav-title').style.opacity = ''; nav.classList.toggle('title-on', over);
        nav.querySelector('.nav-title').classList.toggle('on', over);
        nav.querySelector('.nav-title').style.opacity = over ? 1 : 0; nav.querySelector('.nav-title').style.transform = over ? 'none' : '';
      }
      // Pull-down: el título grande crece un poco, como en iOS
      if (lt) lt.style.transform = y < 0 ? `scale(${1 + Math.min(0.08, -y / 800)})` : '';
    }
    // Barra de pestañas: se encoge al bajar, vuelve al subir
    if (y > lastY + 6 && y > 120) tabbar.classList.add('is-compact');
    else if (y < lastY - 6 || y < 60) tabbar.classList.remove('is-compact');
    lastY = y;
  }, { passive:true });
  s.setup && s.setup(s);
  markLoaded(s.el);
}

/* ---------- Pilas ---------- */
function build(m, backTitle){
  const s = m.factory(...m.params);
  if (!s) return null;
  s.path = m.path; wireScreen(s, backTitle);
  return s;
}
function mount(tab, s){ state.tabs[tab].view.appendChild(s.el); }
function destroy(s){ s.onDestroy && s.onDestroy(); s.el.remove(); }

function navigate(path, { replace = false, from = null, instant = false } = {}){
  const m = match(path); if (!m) return;
  if (m.tab !== state.tab) { switchTab(m.tab, { path:m.path }); return; }
  const stack = state.tabs[m.tab].stack;
  const idx = stack.findIndex(x => x.path === m.path);
  if (idx > -1 && idx < stack.length - 1) { popTo(idx); hPush(m.tab, m.path); return; }
  if (idx === stack.length - 1) return;
  if (replace && stack.length > 1) {
    const old = stack.pop(); const s = build(m, stack[stack.length - 1].title); if (!s) return;
    stack.push(s); mount(m.tab, s); destroy(old); hReplace(m.tab, m.path); s.onShow && s.onShow(s); return;
  }
  push(m, { from, instant });
  hPush(m.tab, m.path);
}

const W = () => state.tabs[state.tab].view.clientWidth;
function setPair(top, under, p){
  top.el.style.transform = `translate3d(${(1 - p) * W()}px,0,0)`;
  top.el.style.boxShadow = p < 1 ? '-8px 0 24px rgba(0,0,0,.18)' : '';
  if (under) { under.el.style.transform = `translate3d(${-0.3 * W() * p}px,0,0)`; under.dim.style.opacity = String(0.14 * p); }
}
function ensureDim(s){ if (!s.dim) { s.dim = h('<div class="screen-dim"></div>'); s.el.appendChild(s.dim); } }

function push(m, { from = null, instant = false } = {}){
  const tab = m.tab, stack = state.tabs[tab].stack, under = stack[stack.length - 1];
  const s = build(m, under ? under.title : undefined); if (!s) return;
  stack.push(s); mount(tab, s);
  if (under) { ensureDim(under); under.el.classList.add('is-under'); }
  if (instant || prefs.motionOff || !under) { setPair(s, under, 1); if (under) { under.el.style.visibility = 'hidden'; under.dim.style.opacity = 0; under.el.style.transform = ''; } s.onShow && s.onShow(s); return; }
  if (from) { // Zoom: la pantalla nueva crece desde el elemento tocado (Calendario, Fotos)
    const v = state.tabs[tab].view.getBoundingClientRect(), W0 = v.width, H0 = v.height;
    const sx = from.width / W0, sy = from.height / H0, ox = from.left - v.left, oy = from.top - v.top;
    s.el.style.transformOrigin = '0 0';
    const sp = new Spring({ value:0, response:0.44, damping:0.88, onUpdate: p => {
      s.el.style.transform = `translate3d(${ox * (1 - p)}px,${oy * (1 - p)}px,0) scale(${sx + (1 - sx) * p},${sy + (1 - sy) * p})`;
      s.el.style.opacity = String(Math.min(1, p * 1.6)); s.el.style.borderRadius = `${16 * (1 - p)}px`; under.el.style.opacity = String(1 - p);
    }, onRest: () => { s.el.style.transform = ''; s.el.style.borderRadius = ''; if (stack.includes(s)) under.el.style.visibility = 'hidden'; under.el.style.opacity = ''; } });
    sp.to(1); s.onShow && s.onShow(s); return;
  }
  const sp = new Spring({ value:0, response:0.42, damping:0.9, onUpdate: p => { if (stack.includes(s)) setPair(s, under, p); }, onRest: () => { if (stack.includes(s)) under.el.style.visibility = 'hidden'; s.el.style.boxShadow = ''; } });   // si ya se ha vuelto atrás, no se toca la de debajo
  setPair(s, under, 0); sp.to(1);
  s.onShow && s.onShow(s);
}
function pop(animated = true, velocity){
  const stack = state.tabs[state.tab].stack; if (stack.length < 2) return;
  const top = stack[stack.length - 1], under = stack[stack.length - 2];
  under.el.style.visibility = ''; under.el.classList.remove('is-under');
  stack.pop();
  if (!animated || prefs.motionOff) { destroy(top); setPair(under, null, 1); under.dim && (under.dim.style.opacity = 0); under.el.style.transform = ''; return; }
  const sp = new Spring({ value: top.p ?? 1, response:0.4, damping:0.92, onUpdate: p => setPair(top, under, p), onRest: () => { destroy(top); under.el.style.transform = ''; } });
  sp.to(0, velocity);
}
function popTo(idx){
  const stack = state.tabs[state.tab].stack;
  while (stack.length - 1 > idx + 1) destroy(stack.splice(stack.length - 2, 1)[0]);
  pop(true);
}
// Un solo «atrás» a la vez: dos toques seguidos no deben sacarte de la app
let backPending = 0;
function back(){
  if (backPending > performance.now()) return;
  const stack = state.tabs[state.tab].stack; if (stack.length < 2) return;
  const under = stack[stack.length - 2];
  if (hIdx > 0 && hPaths[hIdx - 1] === under.path) { backPending = performance.now() + 700; history.back(); return; }
  // El historial no coincide con la pila: se vuelve igual, y la URL pasa a la de la pantalla de debajo
  backPending = performance.now() + 450; pop(true); hReplace(state.tab, under.path);
  document.title = (under.title ? under.title + ' · ' : '') + 'SS Ciudad Real';
}

/* ---------- Pestañas ---------- */
function switchTab(tab, { path, fromPop = false } = {}){
  closeAllSheets();
  const t = state.tabs[tab];
  if (!t.stack.length) { const r = build(match('/' + tab)); t.stack.push(r); mount(tab, r); }
  if (path && match(path)) {
    const m = match(path), stack = t.stack;
    if (!stack.some(s => s.path === m.path)) {
      if (!stack.length) { const r = build(match('/' + tab)); stack.push(r); mount(tab, r); }
      if (m.path !== '/' + tab) {
        // Abre la ruta encima de la raíz de esa pestaña
        while (stack.length > 1) destroy(stack.pop());
        const s = build(m, stack[0].title); stack.push(s); mount(tab, s); ensureDim(stack[0]); stack[0].el.style.visibility = 'hidden'; setPair(s, stack[0], 1);
      }
    }
  }
  state.tab = tab;
  $$('.tabview', stage).forEach(v => v.classList.toggle('is-active', v.dataset.tab === tab));
  $$('.tab', tabbar).forEach(b => { const on = b.dataset.tab === tab; on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
  moveIndicator(VISIBLE.findIndex(t => t.id === tab));
  const top = topScreen(tab);
  if (fromPop) hReplace(tab, top.path); else hPush(tab, top.path);
  document.title = (top.title ? top.title + ' · ' : '') + 'SS Ciudad Real';
  tabbar.classList.remove('is-compact');
  top.onShow && top.onShow(top);
}
function moveIndicator(i){
  const ind = $('.tab-ind', tabbar);
  ind.style.opacity = i < 0 ? '0' : '';
  if (i < 0) return;
  if (matchMedia('(min-width:1024px)').matches) ind.style.transform = `translateY(${i * 46}px)`;
  else ind.style.transform = `translateX(${i * 100}%)`;
}

/* ---------- Gesto: volver deslizando desde el borde izquierdo ---------- */
function edgeSwipe(){
  let g = null;
  stage.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || e.clientX - stage.getBoundingClientRect().left > 24) return;
    const stack = state.tabs[state.tab].stack; if (stack.length < 2) return;
    g = { x0:e.clientX, y0:e.clientY, t:performance.now(), x:e.clientX, v:0, active:false, id:e.pointerId };
  });
  stage.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0;
    if (!g.active) { if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) { g = null; return; } if (dx < 8) return; g.active = true; try { stage.setPointerCapture(e.pointerId); } catch (_) {} const st = state.tabs[state.tab].stack; st[st.length - 2].el.style.visibility = ''; }
    const now = performance.now(); g.v = (e.clientX - g.x) / Math.max(1, now - g.t) * 1000; g.x = e.clientX; g.t = now;
    const st = state.tabs[state.tab].stack, top = st[st.length - 1], under = st[st.length - 2];
    top.p = clamp(1 - dx / W(), 0, 1); setPair(top, under, top.p);
  });
  const end = () => {
    if (!g) return; const d = g; g = null; if (!d.active) return;
    const st = state.tabs[state.tab].stack, top = st[st.length - 1], under = st[st.length - 2];
    const p = top.p ?? 1, proj = p - (d.v / W()) * 0.25;
    if (proj < 0.5) { const u = st[st.length - 2]; pop(true, -d.v / W()); if (hIdx > 0 && hPaths[hIdx - 1] === u.path) { skipPop = true; history.back(); } else hReplace(state.tab, u.path); }
    else { const sp = new Spring({ value:p, response:0.38, damping:0.9, onUpdate: q => setPair(top, under, q), onRest: () => { under.el.style.visibility = 'hidden'; top.el.style.boxShadow = ''; } }); sp.to(1, -d.v / W()); top.p = 1; }
  };
  stage.addEventListener('pointerup', end); stage.addEventListener('pointercancel', end);
}
let skipPop = false;

/* ---------- Atrás del sistema y enlaces ---------- */
function onPop(e){
  backPending = 0;
  if (e && e.state && typeof e.state.i === 'number') hIdx = e.state.i;
  if (skipPop) { skipPop = false; return; }
  const path = currentPath(), m = match(path); if (!m) return;
  if (document.querySelector('.sheet-layer')) { closeAllSheets(); }
  if (m.tab !== state.tab) { switchTab(m.tab, { path:m.path, fromPop:true }); return; }
  hPaths[hIdx] = m.path;
  const stack = state.tabs[m.tab].stack, idx = stack.findIndex(x => x.path === m.path);
  if (idx > -1 && idx < stack.length - 1) popTo(idx);
  else if (idx === -1) push(m);
}

/* ---------- Arranque ---------- */
function startRouter(){
  stage = $('#stage'); tabbar = $('#tabbar');
  tabbar.innerHTML = `<span class="tab-ind" aria-hidden="true"></span>` + VISIBLE.map(t => `<button type="button" class="tab" data-tab="${t.id}" aria-label="${t.label}">${icon(t.icon, 26)}<span>${t.label}</span></button>`).join('');
  TABS.forEach(t => { const v = h(`<div class="tabview" data-tab="${t.id}"></div>`); stage.appendChild(v); state.tabs[t.id] = { view:v, stack:[] }; });
  tabbar.addEventListener('click', e => {
    const b = e.target.closest('[data-tab]'); if (!b) return;
    const tab = b.dataset.tab;
    if (tab === state.tab) { // tocar la pestaña activa: a la raíz o arriba del todo
      const st = state.tabs[tab].stack;
      if (st.length > 1) { popTo(0); hPush(tab, st[0].path); }
      else st[0].scroller.scrollTo({ top:0, behavior: prefs.motionOff ? 'auto' : 'smooth' });
      return;
    }
    if (!state.tabs[tab].stack.length) { const r = build(match('/' + tab)); state.tabs[tab].stack.push(r); mount(tab, r); }
    switchTab(tab);
  });
  stage.addEventListener('click', e => {
    if (e.target.closest('[data-back]')) { back(); return; }
    const a = e.target.closest('a[data-nav],[data-go]'); if (!a) return;
    e.preventDefault(); navigate(a.dataset.go || a.getAttribute('href'));
  });
  document.addEventListener('click', e => { // enlaces internos dentro de hojas
    const a = e.target.closest('.sheet-layer [data-go]'); if (!a) return;
    e.preventDefault(); closeAllSheets(); setTimeout(() => navigate(a.dataset.go), 260);
  });
  window.addEventListener('popstate', onPop);
  edgeSwipe();
  // Ruta inicial (enlace compartido o raíz)
  const m = match(currentPath()) || match('/hoy');
  const root = build(match('/' + m.tab)); state.tabs[m.tab].stack.push(root); mount(m.tab, root);
  if (m.path !== '/' + m.tab) { const s = build(m, root.title); if (s) { state.tabs[m.tab].stack.push(s); mount(m.tab, s); ensureDim(root); root.el.style.visibility = 'hidden'; setPair(s, root, 1); } }
  state.tab = m.tab;
  $$('.tabview', stage).forEach(v => v.classList.toggle('is-active', v.dataset.tab === m.tab));
  $$('.tab', tabbar).forEach(b => { if (b.dataset.tab === m.tab) b.setAttribute('aria-current', 'page'); });
  moveIndicator(VISIBLE.findIndex(t => t.id === m.tab));
  hReplace(m.tab, topScreen().path);
  window.addEventListener('resize', () => moveIndicator(VISIBLE.findIndex(t => t.id === state.tab)));
  topScreen().onShow && topScreen().onShow(topScreen());
}
/* Útil para refrescar pantallas al cambiar ajustes */
/* Solo se rehacen las raíces (Hoy y Ajustes muestran tus preferencias) y nunca a mitad
   de una transición: si no, la pantalla nueva heredaría una posición intermedia y se quedaría
   medio fuera, que es lo que «rayaba» la web al salir de Mi hermandad. */
function rebuildAll(tabs = ['hoy', 'ajustes']){
  if (springsRunning()) { setTimeout(() => rebuildAll(tabs), 120); return; }
  Object.entries(state.tabs).filter(([tab]) => tabs.includes(tab)).forEach(([tab, t]) => {
    const s = t.stack[0]; if (!s || !document.contains(s.el)) return;
    const m = match(s.path); if (!m) return;
    const n = build(m); if (!n) return;
    n.el.style.cssText = s.el.style.cssText; n.el.classList.toggle('is-under', s.el.classList.contains('is-under'));
    if (s.dim) { ensureDim(n); n.dim.style.opacity = s.dim.style.opacity; }
    const y = s.scroller.scrollTop; s.el.replaceWith(n.el); s.onDestroy && s.onDestroy(); n.scroller.scrollTop = y; t.stack[0] = n;
    if (t.stack.length > 1) t.stack[1].navbar && $('.back-btn span', t.stack[1].navbar) && ($('.back-btn span', t.stack[1].navbar).textContent = n.title);
  });
}
Object.assign(__exports, { TABS, register, currentPath, activeTab, topScreen, screen, navigate, back, switchTab, startRouter, rebuildAll });
});
__def("js/pwa.js", function(__exports){
/* =====================================================================
   App instalable: service worker, aviso de versión nueva, sin conexión
   ===================================================================== */
const { icon, h } = __req("js/util.js");
const { toast } = __req("js/ui.js");

window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window.__installPrompt = e; });
async function install(){
  const p = window.__installPrompt; if (!p) return false;
  p.prompt(); try { await p.userChoice; } catch (e) {} window.__installPrompt = null; return true;
}

/* Aviso de actualización: tarjeta arriba con el logo y una barra que avanza; al volver, confirmación */
function showUpdating(){
  if (document.querySelector('.upd-card')) return;
  const c = h(`<div class="upd-card glass" role="status" aria-live="polite"><img src="icons/icon-192.png" alt="" width="40" height="40"><span class="upd-txt"><b>Nueva versión de SS Ciudad Real</b><small>Instalando las novedades…</small></span><i class="upd-bar"><i></i></i></div>`);
  document.body.appendChild(c); requestAnimationFrame(() => c.classList.add('is-on'));
}
function confirmUpdated(){
  let done = false; try { done = sessionStorage.getItem('sscr-updated') === '1'; sessionStorage.removeItem('sscr-updated'); } catch (e) {}
  if (!done) return;
  const say = v => setTimeout(() => toast(`Ya tienes la última versión${v ? ' · ' + v : ''}`, 'check'), 600);
  if (window.caches) caches.keys().then(ks => { const k = ks.find(x => /^sscr-v[\d.]+-core$/.test(x)); say(k ? k.slice(6, -5) : ''); }).catch(() => say('')); else say('');
}

function startPWA(){
  confirmUpdated();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('/sw.js', { updateViaCache:'none' }).then(reg => {
      // Versión nueva: se instala sola y la app se recarga (sin preguntar)
      const go = w => { if (!w || !navigator.serviceWorker.controller) return; showUpdating(); try { sessionStorage.setItem('sscr-updated', '1'); } catch (e) {} setTimeout(() => w.postMessage({ type:'skip-waiting' }), 900); };
      if (reg.waiting) go(reg.waiting);
      reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed') go(w); }); });
      // Al volver a la app (iOS la deja abierta en segundo plano), comprueba si hay versión nueva
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    }).catch(() => {});
    // Solo se recarga al cambiar de versión; en la primera visita el service worker toma el control sin recargar la página
    let reloaded = false; const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloaded) { reloaded = true; location.reload(); } });
  }
  // Sin conexión: cápsula discreta encima de la barra de pestañas
  const pill = h(`<div class="offline-pill glass" role="status" hidden>${icon('wifiOff', 16)}<span>Sin conexión · Usando datos guardados</span></div>`);
  document.body.appendChild(pill);
  const sync = () => { pill.hidden = navigator.onLine; };
  window.addEventListener('online', () => { sync(); toast('Conexión recuperada', 'check'); });
  window.addEventListener('offline', sync); sync();
}

Object.assign(__exports, { install, startPWA });
});
__def("js/motion.js", function(__exports){
/* =====================================================================
   SS Ciudad Real · Movimiento («Cortejo»)
   Diseñado y probado antes en _auditoria/animaciones/index.html.
   1 Apertura de la portada (una vez por sesión)
   2 Revelado al desplazar (una vez por elemento, en cascada)
   5 Entrada de las galerías giratorias 3D
   6 Cuenta atrás: la cifra nueva sube
   (3 Foto que llega, 4 Pulsación y 7 Hilo dorado son solo CSS, en screens.css)
   Seguridad: nada se oculta hasta que el navegador confirma que está fuera de
   pantalla; sin IntersectionObserver o con «reducir movimiento», todo se ve sin más.
   ===================================================================== */
const { prefs } = __req("js/settings.js");

const root = document.documentElement;
const reduce = () => prefs.motionOff;
const REVEAL = '.h-card,.album-card,.news-card,.news-feature,.ag-card,.tcard,.h-feature,.hf-sec,.hf-tit,.ifc,.ev-about,.lib-card,.section,.np-rev';

function startMotion(){
  // 1 · Apertura: solo la primera vez en cada visita y solo si se abre en Hoy
  try {
    if (!reduce() && !sessionStorage.getItem('sscr-intro') && document.querySelector('.tabview.is-active .screen.home')) {
      root.classList.add('m-intro');
      setTimeout(() => root.classList.remove('m-intro'), 2600);
    }
    sessionStorage.setItem('sscr-intro', '1');
  } catch (e) {}

  if (!('IntersectionObserver' in window)) return;
  const seen = new WeakSet();

  // 2 · Revelado: el primer aviso del navegador decide; lo que ya se ve no se anima
  const io = new IntersectionObserver(entries => {
    let k = 0;
    for (const e of entries) {
      const el = e.target;
      if (!seen.has(el)) {
        seen.add(el);
        if (e.isIntersecting || reduce()) { io.unobserve(el); continue; }
        el.classList.add('m-rev');
        continue;
      }
      if (!e.isIntersecting) continue;
      io.unobserve(el);
      el.style.setProperty('--m-d', Math.min(k++ * 60, 240) + 'ms');
      el.classList.add('m-in');
      // Al terminar se limpian las clases: el elemento recupera sus transiciones (pulsación…)
      const done = () => { el.classList.remove('m-rev', 'm-in'); el.style.removeProperty('--m-d'); };
      el.addEventListener('transitionend', ev => { if (ev.target === el && ev.propertyName === 'transform') done(); });
      setTimeout(done, 1400);
    }
  }, { rootMargin: '0px 0px -6% 0px' });

  // 5 · Galerías 3D: entrada la primera vez que aparecen
  const bandIO = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { bandIO.unobserve(e.target); if (!reduce()) e.target.classList.add('m-band-in'); }
  }, { rootMargin: '0px 0px -10% 0px' });

  const scan = node => {
    if (!(node instanceof Element)) return;
    const list = node.matches(REVEAL) ? [node] : [];
    node.querySelectorAll(REVEAL).forEach(x => list.push(x));
    // Las que van dentro de otra que ya se revela no se animan por separado
    list.filter(x => !x.parentElement.closest(REVEAL)).forEach(x => io.observe(x));
    (node.matches('.cband') ? [node] : [...node.querySelectorAll('.cband')]).forEach(b => bandIO.observe(b));
  };
  const stage = document.getElementById('stage');
  if (stage) scan(stage);

  // Pantallas nuevas (al navegar) y cuenta atrás (6)
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'childList') {
        const t = m.target instanceof Element ? m.target : m.target.parentElement;
        if (t && t.matches('[data-cd]')) { if (!reduce()) { t.classList.remove('m-tick'); void t.offsetWidth; t.classList.add('m-tick'); } continue; }
        m.addedNodes.forEach(scan);
      }
    }
  }).observe(stage || document.body, { childList:true, subtree:true });
}

/* ---------- 8 · Cambio de contenido: salida rápida y entrada en cascada ----------
   swap(el, render, dir): lo que hay se va (130 ms), se pinta lo nuevo con render() y entra (340 ms)
   con las tarjetas en cascada. dir = -1 / 1 da dirección (meses). Interrumpible: si llega otro
   cambio a mitad, solo se pinta el último. Con «reducir movimiento», solo un fundido corto. */
const swapTok = new WeakMap();
const CARDS = '.h-card,.album-card,.ag-card,.news-card,.pg-item,.lib-card';
const parts = el => getComputedStyle(el).display === 'contents' ? [...el.children] : [el];
function swap(el, render, dir = 0){
  if (!el || !el.animate) { render(); return; }
  const k = {}; swapTok.set(el, k);
  parts(el).forEach(p => p.getAnimations().forEach(a => a.cancel()));
  if (reduce()) { render(); parts(el).forEach(p => p.animate([{ opacity:0 }, { opacity:1 }], { duration:150 })); return; }
  const outs = parts(el).map(p => p.animate([{ opacity:1, transform:'none' }, { opacity:0, transform:`translate(${-dir * 14}px,${dir ? 0 : -6}px)` }], { duration:130, easing:'cubic-bezier(.4,0,1,1)', fill:'forwards' }));
  Promise.all(outs.map(a => a.finished.catch(() => {}))).then(() => {
    if (swapTok.get(el) !== k) return;                 // llegó otro cambio: ese pintará
    render(); outs.forEach(a => a.cancel());
    parts(el).forEach(p => p.animate([{ opacity:0, transform:`translate(${dir * 18}px,${dir ? 0 : 10}px)` }, { opacity:1, transform:'none' }], { duration:340, easing:'cubic-bezier(.23,1,.32,1)' }));
    [...el.querySelectorAll(CARDS)].slice(0, 12).forEach((c, i) => c.animate([{ opacity:0, transform:'translateY(14px)' }, { opacity:1, transform:'none' }], { duration:420, delay:40 + i * 45, easing:'cubic-bezier(.23,1,.32,1)', fill:'backwards' }));
  });
}

/* ---------- 9 · Cambio de pestaña: la nueva sube 8 px y aparece (240 ms); la anterior se va al instante ---------- */
function startTabMotion(){
  const stage = document.getElementById('stage'); if (!stage) return;
  let ready = false; setTimeout(() => { ready = true; }, 600);   // no en el arranque
  new MutationObserver(muts => {
    if (!ready || reduce()) return;
    for (const m of muts) {
      const v = m.target;
      if (!v.classList.contains('tabview') || !v.classList.contains('is-active') || (m.oldValue || '').includes('is-active')) continue;
      const top = v.lastElementChild; if (top && top.animate) top.animate([{ opacity:0, transform:'translateY(8px)' }, { opacity:1, transform:'none' }], { duration:240, easing:'cubic-bezier(.23,1,.32,1)' });
    }
  }).observe(stage, { attributes:true, attributeFilter:['class'], attributeOldValue:true, subtree:true });
}

Object.assign(__exports, { startMotion, swap, startTabMotion });
});
__def("js/nieve.js", function(__exports){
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
const { prefs } = __req("js/settings.js");
const { TODAY } = __req("js/util.js");

const TARGETS = '.tabview.is-active .screen.home :is(.h-count,.h-feature,.h-a-days .h-agenda,.h-ens,.h-a-news .h-list,.h-memorial),.tabbar';
const COL = 3;           // ancho de cada columna de nieve (px)
const G = 1150;          // gravedad de los terrones (px/s²)
const MELT = 0.05;       // lo que se funde por segundo (px)
const rnd = (a, b) => a + Math.random() * (b - a);

function startSnow(){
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

Object.assign(__exports, { startSnow });
});
__def("js/visitas.js", function(__exports){
/* =====================================================================
   Contador de visitas anónimo (sin cookies ni datos personales).
   Una visita por sesión del navegador; un visitante por dispositivo.
   Solo cuenta en ssciudadreal.es (no en pruebas locales).
   Lectura: https://abacus.jasoncameron.dev/get/ssciudadreal/<clave>
   ===================================================================== */
const API = 'https://abacus.jasoncameron.dev/hit/ssciudadreal/';
function contarVisita(){
  try {
    if (location.hostname !== 'ssciudadreal.es' || navigator.webdriver) return;
    if (sessionStorage.getItem('sscr-visita')) return;
    sessionStorage.setItem('sscr-visita', '1');
    const d = new Date(), dia = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const app = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const claves = ['visitas', 'dia-' + dia, app ? 'app' : 'navegador'];
    if (!localStorage.getItem('sscr-visitante')) { localStorage.setItem('sscr-visitante', '1'); claves.push('visitantes', 'nuevos-' + dia); }
    claves.forEach(k => fetch(API + k, { mode:'cors', keepalive:true }).catch(() => {}));
  } catch (e) {}
}

Object.assign(__exports, { contarVisita });
});
__def("js/screens/visor.js", function(__exports){
/* =====================================================================
   Visor de fotos (como Fotos de Apple)
   - Crece desde la miniatura y vuelve a ella al cerrar.
   - Deslizar abajo: cerrar (sigue al dedo). Arriba: información.
   - Lados: pasar de foto. Pellizco o doble toque: ampliar y arrastrar.
   - Toque: muestra u oculta los controles de cristal. Tira de miniaturas.
   ===================================================================== */
const { icon, h, esc, $, $$, cld, titleCase } = __req("js/util.js");
const { Spring, clamp, rubber } = __req("js/spring.js");
const { prefs, setPref } = __req("js/settings.js");
const { toast } = __req("js/ui.js");
const { share } = __req("js/util.js");
const { navigate } = __req("js/router.js");

let V = null;
function openViewer(items, index = 0, sourceEl = null){
  if (V) V.close(true);
  const layer = h(`<div class="viewer" role="dialog" aria-modal="true" aria-label="Visor de fotos">
    <div class="vw-bg"></div>
    <div class="vw-stage"><img class="vw-img" alt="" draggable="false"></div>
    <header class="vw-top"><button type="button" class="gbtn glass liquid" data-vw="close" aria-label="Cerrar">${icon('x', 20)}</button>
      <div class="vw-title glass"><b></b><span></span></div>
      <div class="vw-actions"><button type="button" class="gbtn glass liquid" data-vw="pin" aria-label="Fijar">${icon('star', 20)}</button><button type="button" class="gbtn glass liquid" data-vw="share" aria-label="Compartir">${icon('share', 20)}</button></div></header>
    <footer class="vw-bottom"><div class="vw-strip glass hscroll" role="listbox" aria-label="Miniaturas"></div></footer>
    <section class="vw-info glass" aria-label="Información"><span class="sheet-grab"></span><div class="vw-info-body"></div></section>
  </div>`);
  document.body.appendChild(layer);
  document.documentElement.classList.add('viewer-open');
  const bg = $('.vw-bg', layer), stageEl = $('.vw-stage', layer), im = $('.vw-img', layer), strip = $('.vw-strip', layer), info = $('.vw-info', layer);
  let i = index, chrome = true, zoom = 1, panX = 0, panY = 0;
  const opener = document.activeElement;

  /* Tira de miniaturas (ventana alrededor de la foto actual si hay muchas) */
  strip.innerHTML = items.map((it, k) => `<button type="button" class="vw-th" role="option" data-k="${k}" aria-label="Foto ${k + 1} de ${items.length}"><img src="${cld(it.url, 120)}" alt="" loading="lazy" decoding="async"></button>`).join('');

  /* Encaje de la foto en pantalla */
  const fit = () => {
    const W = innerWidth, H = innerHeight, nw = im.naturalWidth || 3, nh = im.naturalHeight || 4;
    const s = Math.min(W / nw, H / nh); return { w: nw * s, h: nh * s, x: (W - nw * s) / 2, y: (H - nh * s) / 2 };
  };
  // Transformación actual: arrastre (dx, dy), escala por gesto (gs) y zoom
  const pos = { dx:0, dy:0, gs:1 };
  const apply = () => {
    const f = fit();
    Object.assign(im.style, { width: f.w + 'px', height: f.h + 'px', left: f.x + 'px', top: f.y + 'px' });
    im.style.transform = `translate3d(${pos.dx + panX}px,${pos.dy + panY}px,0) scale(${pos.gs * zoom})`;
  };
  const sDismiss = new Spring({ value:0, response:0.38, damping:0.86, onUpdate: v => { pos.dy = v; pos.gs = 1 - Math.min(0.35, Math.abs(v) / innerHeight * 0.6); bg.style.opacity = String(1 - Math.min(1, Math.abs(v) / (innerHeight * 0.5))); apply(); } });
  const sX = new Spring({ value:0, response:0.36, damping:0.9, onUpdate: v => { pos.dx = v; apply(); } });
  const sInfo = new Spring({ value:0, response:0.42, damping:0.88, onUpdate: v => { info.style.transform = `translateY(${(1 - v) * 105}%)`; panY = -v * innerHeight * 0.22; apply(); } });

  function setPhoto(k, { anim = false } = {}){
    i = (k + items.length) % items.length; zoom = 1; panX = 0; panY = 0;
    const it = items[i];
    im.classList.remove('is-loaded');
    im.src = cld(it.url, 1600);
    const al = it.album;
    im.alt = al ? `${al.titulo}, ${al.fecha}` : it.herm ? `Foto de ${it.herm.name}` : 'Foto';
    $('.vw-title b', layer).textContent = al ? al.titulo : it.herm ? it.herm.name : 'Foto';
    $('.vw-title span', layer).textContent = al ? al.sub || new Date(al.fecha + 'T12:00').toLocaleDateString('es-ES', { day:'numeric', month:'long', year:'numeric' }) : it.herm ? titleCase(it.herm.j) : `${i + 1} de ${items.length}`;
    $$('.vw-th', strip).forEach((t, n) => t.classList.toggle('on', n === i));
    const cur = $(`.vw-th[data-k="${i}"]`, strip); if (cur) cur.scrollIntoView({ inline:'center', block:'nearest', behavior: anim ? 'smooth' : 'auto' });
    $('[data-vw=pin]', layer).classList.toggle('is-on', prefs.pinned.includes(it.url));
    $('.vw-info-body', layer).innerHTML = al ? `<h2 class="t-title2">${esc(al.titulo)}</h2><p class="c2 t-subhead">${esc(al.herm ? al.herm.name : al.hermandad || '')}</p>
      <dl class="vw-meta"><div><dt>Fecha</dt><dd>${esc(new Date(al.fecha + 'T12:00').toLocaleDateString('es-ES', { weekday:'long', day:'numeric', month:'long', year:'numeric' }))}</dd></div><div><dt>Tipo</dt><dd>${esc(al.tipo ? al.tipo.charAt(0).toUpperCase() + al.tipo.slice(1) : 'Culto')}</dd></div>${al.lugar ? `<div><dt>Lugar</dt><dd>${esc(al.lugar)}</dd></div>` : ''}${al.foto === '' ? '' : `<div><dt>Fotografía</dt><dd>${al.fotoUrl ? `<a class="vw-credit" href="${esc(al.fotoUrl)}" target="_blank" rel="noopener">${esc(al.foto)}</a>` : esc(al.foto || 'SS Ciudad Real')}</dd></div>`}</dl>
      ${al.herm ? `<button type="button" class="btn btn-tinted btn-wide" data-go="/hermandades/${al.herm.id}">${icon('hermandades', 20)} Ver la hermandad</button>` : ''}` : `<h2 class="t-title3">${esc(it.herm ? it.herm.name : 'Foto')}</h2>
      ${it.herm ? `<p class="c2 t-subhead">${esc(it.herm.h.titulares || '')}</p>` : ''}
      <dl class="vw-meta">${it.herm ? `<div><dt>Jornada</dt><dd>${esc(titleCase(it.herm.j))}</dd></div><div><dt>Sede</dt><dd>${esc(it.herm.h.sede || '—')}</dd></div>` : ''}
      <div><dt>Fecha</dt><dd class="c2">Sin fecha en los datos</dd></div>${it.credit === '' ? '' : `<div><dt>Autoría</dt><dd>${esc(it.credit || 'Laura Arroyo · Objetivo Cofrade')}</dd></div>`}</dl>
      ${it.herm ? `<button type="button" class="btn btn-tinted btn-wide" data-go="/hermandades/${it.herm.id}">${icon('hermandades', 20)} Ver la hermandad</button>` : ''}`;
    apply();
  }
  im.addEventListener('load', () => { im.classList.add('is-loaded'); apply(); });

  /* Apertura: la foto crece desde la miniatura */
  setPhoto(i);
  const openFrom = () => {
    const r = sourceEl && sourceEl.getBoundingClientRect();
    if (!r || prefs.motionOff || !r.width) { layer.classList.add('is-open'); bg.style.opacity = 1; return; }
    const f = fit(), s = Math.max(r.width / f.w, r.height / f.h);
    const cx = r.left + r.width / 2 - (f.x + f.w / 2), cy = r.top + r.height / 2 - (f.y + f.h / 2);
    im.style.clipPath = `inset(${(f.h - r.height / s) / 2}px ${(f.w - r.width / s) / 2}px round ${12 / s}px)`;
    const sp = new Spring({ value:0, response:0.42, damping:0.86, onUpdate: p => {
      pos.dx = cx * (1 - p); pos.dy = cy * (1 - p); pos.gs = s + (1 - s) * p; bg.style.opacity = String(p);
      const ix = (f.w - r.width / s) / 2 * (1 - p), iy = (f.h - r.height / s) / 2 * (1 - p);
      im.style.clipPath = p > .995 ? '' : `inset(${iy}px ${ix}px round ${12 * (1 - p)}px)`; apply();
    }, onRest: () => { pos.dx = pos.dy = 0; pos.gs = 1; im.style.clipPath = ''; apply(); } });
    layer.classList.add('is-open'); sp.to(1);
  };
  if (im.complete && im.naturalWidth) openFrom(); else { im.addEventListener('load', openFrom, { once:true }); setTimeout(() => { if (!layer.classList.contains('is-open')) openFrom(); }, 500); }

  /* Cierre: vuelve a su miniatura si se ve, si no se desvanece */
  function close(instant){
    if (!V) return; V = null;
    document.documentElement.classList.remove('viewer-open');
    const fin = () => { layer.remove(); if (opener && document.contains(opener)) opener.focus({ preventScroll:true }); };
    if (instant || prefs.motionOff) return fin();
    layer.classList.remove('chrome-on'); layer.classList.add('closing');
    const r = sourceEl && i === index && document.contains(sourceEl) ? sourceEl.getBoundingClientRect() : null;
    if (r && r.width && r.bottom > 0 && r.top < innerHeight) {
      const f = fit(), s = Math.max(r.width / f.w, r.height / f.h);
      const cx = r.left + r.width / 2 - (f.x + f.w / 2), cy = r.top + r.height / 2 - (f.y + f.h / 2);
      const d0 = { dx:pos.dx, dy:pos.dy, gs:pos.gs, o:+getComputedStyle(bg).opacity };
      const sp = new Spring({ value:0, response:0.36, damping:0.9, onUpdate: p => {
        pos.dx = d0.dx + (cx - d0.dx) * p; pos.dy = d0.dy + (cy - d0.dy) * p; pos.gs = d0.gs + (s - d0.gs) * p; bg.style.opacity = String(d0.o * (1 - p));
        const ix = (f.w - r.width / s) / 2 * p, iy = (f.h - r.height / s) / 2 * p; im.style.clipPath = `inset(${iy}px ${ix}px round ${12 * p}px)`; apply();
      }, onRest: fin });
      sp.to(1);
    } else { layer.style.transition = 'opacity 220ms ease'; layer.style.opacity = '0'; setTimeout(fin, 230); }
  }
  V = { close };

  const toggleChrome = on => { chrome = on ?? !chrome; layer.classList.toggle('chrome-on', chrome); };
  setTimeout(() => toggleChrome(true), 60);

  /* Botones */
  layer.addEventListener('click', e => {
    const b = e.target.closest('[data-vw],[data-k],[data-go]'); if (!b) return;
    if (b.dataset.go) { const go = b.dataset.go; close(true); navigate(go); return; }
    if (b.dataset.k !== undefined) { setPhoto(+b.dataset.k, { anim:true }); return; }
    const a = b.dataset.vw;
    if (a === 'close') close();
    if (a === 'share') { const it = items[i]; share(it.album ? it.album.titulo : it.herm ? it.herm.name : 'Foto', it.album ? `${location.origin}${it.album.link || `/fototeca/album/${it.album.id}`}` : it.herm ? `${location.origin}/hermandades/${it.herm.id}` : it.url, toast); }
    if (a === 'pin') { const u = items[i].url, on = prefs.pinned.includes(u); setPref('pinned', on ? prefs.pinned.filter(x => x !== u) : [u, ...prefs.pinned]); b.classList.toggle('is-on', !on); toast(on ? 'Quitada de Fijadas' : 'Añadida a Fijadas', 'star'); }
  });
  layer.addEventListener('keydown', e => {
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowRight') setPhoto(i + 1, { anim:true });
    if (e.key === 'ArrowLeft') setPhoto(i - 1, { anim:true });
  });
  setTimeout(() => $('[data-vw=close]', layer).focus({ preventScroll:true }), 80);

  /* Gestos: arrastre, pellizco y doble toque */
  const pts = new Map(); let g = null, lastTap = 0, pinch = null, infoOpen = false;
  stageEl.addEventListener('pointerdown', e => {
    stageEl.setPointerCapture(e.pointerId); pts.set(e.pointerId, { x:e.clientX, y:e.clientY });
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: zoom }; g = null; return; }
    g = { x0:e.clientX, y0:e.clientY, x:e.clientX, y:e.clientY, t:performance.now(), vx:0, vy:0, axis:null, px:panX, py:panY, moved:false };
    sDismiss.stop(); sX.stop();
  });
  stageEl.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x:e.clientX, y:e.clientY });
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; zoom = clamp(pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d, 0.8, 5); apply(); return; }
    if (!g) return;
    const dx = e.clientX - g.x0, dy = e.clientY - g.y0, now = performance.now();
    g.vx = (e.clientX - g.x) / Math.max(1, now - g.t) * 1000; g.vy = (e.clientY - g.y) / Math.max(1, now - g.t) * 1000; g.x = e.clientX; g.y = e.clientY; g.t = now;
    if (!g.axis) { if (Math.hypot(dx, dy) < 8) return; g.axis = zoom > 1.01 ? 'pan' : Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; g.moved = true; }
    if (g.axis === 'pan') { panX = g.px + dx; panY = g.py + dy; apply(); }
    else if (g.axis === 'x') { const edge = (i === 0 && dx > 0) || (i === items.length - 1 && dx < 0); sX.set(edge ? rubber(Math.abs(dx), 200) * Math.sign(dx) : dx); }
    else if (infoOpen) { sInfo.set(clamp(1 - dy / 300, 0, 1)); }
    else if (dy < 0) { sInfo.set(clamp(-dy / 300, 0, 1)); }
    else { sDismiss.set(dy); pos.dx = dx * 0.6; apply(); layer.classList.remove('chrome-on'); }
  });
  const up = e => {
    pts.delete(e.pointerId);
    if (pinch) { if (pts.size < 2) { pinch = null; if (zoom < 1) { zoom = 1; panX = panY = 0; apply(); } } return; }
    if (!g) return; const d = g; g = null;
    if (!d.moved) { // toque o doble toque
      const now = performance.now();
      if (now - lastTap < 280) { zoom = zoom > 1.01 ? 1 : 2.5; if (zoom === 1) { panX = panY = 0; } else { const r = im.getBoundingClientRect(); panX = (innerWidth / 2 - d.x0) * 1.5; panY = (innerHeight / 2 - d.y0) * 1.5; } im.style.transition = 'transform 320ms var(--spring)'; apply(); setTimeout(() => im.style.transition = '', 340); lastTap = 0; return; }
      lastTap = now; setTimeout(() => { if (lastTap === now) toggleChrome(); }, 290); return;
    }
    if (d.axis === 'x') {
      const dx = pos.dx, proj = dx + d.vx * 0.2;
      if (proj < -innerWidth * 0.35 && i < items.length - 1) { sX.onRest = () => { sX.onRest = () => {}; sX.set(innerWidth * 0.3); setPhoto(i + 1); sX.to(0); }; sX.to(-innerWidth, d.vx); }
      else if (proj > innerWidth * 0.35 && i > 0) { sX.onRest = () => { sX.onRest = () => {}; sX.set(-innerWidth * 0.3); setPhoto(i - 1); sX.to(0); }; sX.to(innerWidth, d.vx); }
      else sX.to(0, d.vx);
    } else if (d.axis === 'y') {
      if (infoOpen || sInfo.x > 0.02) { infoOpen = sInfo.x + d.vy / -1500 > 0.4; sInfo.to(infoOpen ? 1 : 0); if (!infoOpen) toggleChrome(true); return; }
      if (pos.dy + d.vy * 0.15 > 140) close();
      else { sDismiss.to(0, d.vy); pos.dx = 0; toggleChrome(true); }
    }
  };
  stageEl.addEventListener('pointerup', up); stageEl.addEventListener('pointercancel', up);
  stageEl.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom = clamp(zoom * (1 - e.deltaY / 200), 1, 5); apply(); } }, { passive:false });
  window.addEventListener('resize', apply);
}

Object.assign(__exports, { openViewer });
});
__def("js/screens/evento.js", function(__exports){
/* Ficha de un acto, en hoja modal (se usa desde Agenda y Hoy) */
const { icon, esc, cap, $, img, cld, typeOf, typeName, evTypesOn, evDates, timeOf, fmtLong, fmtShort, parseISO, MONTHS, hermsFor, salida, HERMS, slug, titleCase, downloadICS, directionsURL, share, evById, markLoaded } = __req("js/util.js");
const { openSheet, toast } = __req("js/ui.js");
const { openViewer } = __req("js/screens/visor.js");

/* «5, 6 y 7 de noviembre» (o «30 de octubre y 1 de noviembre» si cambia el mes) */
const datesTxt = ds => { const d = ds.map(parseISO), y = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a[a.length - 1]}` : a[0];
  return d.every(x => x.getMonth() === d[0].getMonth()) ? `${y(d.map(x => x.getDate()))} de ${MONTHS[d[0].getMonth()]}` : y(ds.map(fmtShort)); };

const tdot = id => `<i class="tdot tm-${typeOf(id).shape}" style="--c:${typeOf(id).color}" aria-hidden="true"></i>`;

/* La hermandad del acto, si coincide con una de la app */
const hermOf = e => e.hermandad ? HERMS.find(x => slug(e.hermandad).includes(slug(x.name).replace(/^hermandad-(de-|del-)?/, '')) || slug(x.h.nombre) === slug(e.hermandad)) : null;

/* Contenido de la ficha y su cableado (sirve para hoja o tarjeta expandida) */
function eventView(id, iso, { hero = true } = {}){
  const e = evById(id); if (!e) return null;
  const day = iso && evDates(e).includes(iso) ? iso : e.date;
  const herms = e.type === 'procesion' && !e.keep ? hermsFor(e) : [];
  const pic = e.image || (herms[0] && herms[0].h.image);
  const types = evTypesOn(e, day);
  const firstOut = herms.map(x => salida(x.h)).filter(Boolean).sort()[0];
  const time = timeOf(e) ? `${timeOf(e)} h${e.end ? ' – ' + e.end + ' h' : ''}` : (firstOut ? `Primera salida a las ${firstOut} h` : (e.timeTxt || 'Todo el día'));
  const hx = hermOf(e);
  const news = typeof NOTICIAS !== 'undefined' ? NOTICIAS.filter(m => (m.eventos || []).includes(e.id)) : [];   // noticias que enlazan este acto
  const url = `${location.origin}/agenda/${day}/${e.id}`;
  const gallery = e.gallery && e.gallery.length ? (e.link || e.cartel ? [...e.gallery] : [e.image, ...e.gallery]) : [];
  const d0 = parseISO(day), ds = evDates(e);
  const n = Math.round((d0 - new Date(new Date().setHours(0, 0, 0, 0))) / 864e5);
  const when = e.tbd ? 'Por confirmar' : n < 0 ? 'Celebrado' : n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : `En ${n} días`;
  const typeLine = `<p class="ev-type">${types.map(t => `${tdot(t)}<span>${typeName(t, e)}</span>`).join('<span class="sep">·</span>')}</p>`;
  // Hermandad de gloria (Carmen, Virgen de la Cabeza…): enlaza a su ficha
  const gl = e.gloria && typeof GLORIA !== 'undefined' ? GLORIA.find(g => g.id === e.gloria) : null;
  // Hermandades que celebran el acto (p. ej. Cristo Rey): de penitencia por nombre o de gloria por id
  const celeb = (e.celebran || []).map(c => { if (c.gloria) { const g = typeof GLORIA !== 'undefined' && GLORIA.find(x => x.id === c.gloria); return g && { go:`/hermandades/gloria/${g.id}`, name:g.nombre, sub:c.sub || g.titulares, pic:g.image }; }
    const x = HERMS.find(h => h.name.includes(c.herm) || h.h.nombre.includes(c.herm)); return x && { go:`/hermandades/${x.id}`, name:x.h.nombreCorto || x.name, sub:c.sub || x.h.titulares, pic:x.h.image }; }).filter(Boolean);
  const hermLine = gl ? `<button type="button" class="ev-herm" data-go="/hermandades/gloria/${gl.id}">${esc(gl.nombre)} ${icon('chevR', 14)}</button>` : e.sub && !e.hermandad ? `<p class="ev-herm-txt">${esc(e.sub)}</p>` : e.hermandad ? (hx ? `<button type="button" class="ev-herm" data-go="/hermandades/${hx.id}">${esc(e.hermandad)} ${icon('chevR', 14)}</button>` : `<p class="ev-herm-txt">${esc(e.hermandad)}</p>`) : '';
  const html = `
    ${pic && hero ? `<div class="ev-hero ph">${img(pic, 1200, { alt:'', pos: e.imagePos || '' })}${e.cartel ? '' : `<span class="ev-hero-shade"></span><span class="ev-hero-text">${typeLine}<span class="ev-hero-title selectable">${esc(e.title)}</span>${e.credit ? `<span class="ev-hero-credit">${esc(e.credit)}</span>` : ''}</span>`}</div>` : ''}
    <header class="ev-head${pic && hero ? ' under' : ''}${pic ? '' : ' no-pic'}">
      ${pic && hero && !e.cartel ? '' : `${typeLine}${hero || !pic ? `<h1 class="ev-title-big selectable">${esc(e.title)}</h1>` : ''}`}
      ${hermLine}
    </header>
    <section class="ifc" aria-label="Fecha, hora y lugar">
      <div class="ifc-row">${icon('agenda', 20)}<span><small>${e.tbd ? 'Fechas' : 'Fecha'}</small>${e.tbd ? `${cap(MONTHS[d0.getMonth()])} de ${d0.getFullYear()}` : esc(fmtLong(day))}${e.dates ? `<em>${datesTxt(e.dates)}</em>` : ''}<em class="ifc-when">${when}</em></span></div>
      <div class="ifc-row">${icon('clock', 20)}<span><small>Hora</small><span class="tnum">${esc(time)}</span></span></div>
      ${e.location ? `<div class="ifc-row">${icon('pin', 20)}<span><small>Lugar</small><span class="selectable">${esc(e.location)}</span></span></div>` : ''}
      ${ds.length > 1 ? `<div class="ifc-days">${ds.map(x => { const dx = parseISO(x); return `<span class="${x === day ? 'on' : ''}"><i>${['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][dx.getDay()]}</i><b>${dx.getDate()}</b></span>`; }).join('')}</div>` : ''}
    </section>
    <div class="ev-actions">
      ${e.quiet || e.tbd ? '' : `<button type="button" class="ev-act" data-ev-act="ics">${icon('calPlus', 22)}<span>Calendario</span></button>`}
      <button type="button" class="ev-act" data-ev-act="share">${icon('share', 22)}<span>Compartir</span></button>
      ${e.location ? `<a class="ev-act" href="${directionsURL(e.location)}" target="_blank" rel="noopener">${icon('directions', 22)}<span>Cómo llegar</span></a>` : ''}
      ${e.link ? `<a class="ev-act ev-act-main" href="${esc(e.link.url)}" target="_blank" rel="noopener">${icon('external', 22)}<span>${esc(e.link.label.replace('Comprar entradas', 'Entradas'))}</span></a>` : ''}
    </div>
    ${e.fullDesc || e.desc ? `<section class="ev-about"><h2 class="ev-h2">Sobre el acto</h2><div class="ev-desc selectable">${(e.fullDesc || esc(e.desc)).split(/\n{2,}/).map(p => `<p>${p.replace(/<\/b>\s*\n/g, '</b>').replace(/\n/g, '<br>')}</p>`).join('')}</div></section>` : ''}
    ${news.length ? `<section class="section"><h2 class="ev-h2">En las noticias</h2><div class="group">${news.map(m => `<button type="button" class="cell tall" data-go="/noticias/${m.id}"><span class="ph cell-thumb">${img(m.coverImage, 120, { cls:'cell-thumb', pos:m.coverPos || '' })}</span><span class="cell-body"><span class="cell-row-wrap"><span style="flex:1;min-width:0"><span class="cell-title">${esc(m.title)}</span></span>${icon('chevR', 18, 'cell-chev')}</span></span></button>`).join('')}</div></section>` : ''}
    ${celeb.length ? `<section class="section"><h2 class="ev-h2">Celebran la festividad</h2><div class="group">${celeb.map(c => `<button type="button" class="cell tall" data-go="${c.go}"><span class="ph cell-thumb">${c.pic ? img(c.pic, 120, { cls:'cell-thumb', pos:'50% 30%' }) : ''}</span><span class="cell-body"><span class="cell-row-wrap"><span style="flex:1;min-width:0"><span class="cell-title">${esc(c.name)}</span>${c.sub ? `<span class="cell-sub" style="display:block">${esc(c.sub)}</span>` : ''}</span>${icon('chevR', 18, 'cell-chev')}</span></span></button>`).join('')}</div></section>` : ''}
    ${gallery.length ? `<section class="ev-about"><h2 class="ev-h2">Imágenes</h2><div class="ev-gallery">${gallery.map((g, k) => `<button type="button" class="pg-item ph" data-evph="${k}" aria-label="Imagen ${k + 1}">${img(g, 600)}</button>`).join('')}</div></section>` : ''}
    ${herms.length ? `<section class="section"><h2 class="ev-h2">Hermandades en la calle</h2><div class="group">${herms.map(x => { const s = salida(x.h); return `<button type="button" class="cell tall" data-go="/hermandades/${x.id}"><span class="ph cell-thumb">${img(x.h.image, 120, { cls:'cell-thumb' })}</span><span class="cell-body"><span class="cell-row-wrap"><span style="flex:1;min-width:0"><span class="cell-title">${esc(x.name)}</span><span class="cell-sub" style="display:block">${esc(x.h.sede || titleCase(x.j))}</span></span>${s ? `<span class="cell-value tnum">${s}</span>` : ''}${icon('chevR', 18, 'cell-chev')}</span></span></button>`; }).join('')}</div><p class="section-foot">Horas de salida de 2026, orientativas hasta que se publique la guía de 2027.</p></section>` : ''}
`;
  const wire = root => {
      root.addEventListener('click', ev => {
        const a = ev.target.closest('[data-ev-act]');
        if (a && a.dataset.evAct === 'ics') { downloadICS(e, day); toast('Añadido al calendario', 'calPlus'); }
        if (a && a.dataset.evAct === 'share') share(e.title, url, toast);
        const p = ev.target.closest('[data-evph]'); if (p) openViewer(gallery.map(u => ({ url:u, credit:e.autoria ?? e.hermandad ?? '' })), +p.dataset.evph, p);
      });
      markLoaded(root);
  };
  return { e, day, pic, html, wire };
}
function openEvent(id, iso){
  const v = eventView(id, iso); if (!v) { toast('No hemos encontrado ese acto', 'info'); return; }
  const sh = openSheet({ content: v.html, label: v.e.title, detent:'large', right:'close', onMount: c => v.wire(c.body) });
  sh.el.querySelector('.sheet').classList.add('ev-sheet');
  return sh;
}

Object.assign(__exports, { eventView, openEvent, tdot });
});
__def("js/screens/common.js", function(__exports){
/* Piezas comunes de las pantallas: celdas de lista agrupada y secciones */
const { icon, esc, TODAY, ALL_DATES } = __req("js/util.js");
const { navigate } = __req("js/router.js");

/* Celda de lista. o: { go, href, external, action, data, icon:[nombre,color], thumb, title, sub, value, check, chev, accent, danger, right, tall, label } */
function cell(o){
  const tag = o.href ? 'a' : 'button';
  const attrs = [
    o.href ? `href="${esc(o.href)}"` : 'type="button"',
    o.external ? 'target="_blank" rel="noopener noreferrer"' : '',
    o.go ? `data-go="${esc(o.go)}"` : '',
    o.action ? `data-action="${esc(o.action)}"` : '',
    o.data || '',
    o.label ? `aria-label="${esc(o.label)}"` : ''
  ].join(' ');
  const lead = o.icon ? `<span class="sicon ${o.icon[1]}">${icon(o.icon[0], 19)}</span>` : o.thumb ? o.thumb : '';
  const trail = (o.value != null ? `<span class="cell-value">${o.value}</span>` : '') + (o.right || '') +
    (o.check ? icon('check', 20, 'cell-check') : '') + (o.external ? icon('external', 17, 'cell-chev') : (o.chev !== false && (o.go || o.chev) ? icon('chevR', 18, 'cell-chev') : ''));
  const cls = ['cell', o.tall ? 'tall' : '', o.accent ? 'cell-accent' : '', o.danger ? 'cell-danger' : ''].join(' ');
  return `<${tag} class="${cls}" ${attrs}>${lead}<span class="cell-body"><span class="cell-row-wrap"><span style="flex:1;min-width:0"><span class="cell-title${o.bold ? ' semibold' : ''}">${o.title}</span>${o.sub ? `<span class="cell-sub" style="display:block">${o.sub}</span>` : ''}</span>${trail}</span></span></${tag}>`;
}
/* Celda con interruptor (no es un botón: la fila entera es la etiqueta) */
function switchCell({ icon: ic, title, name, on, sub }){
  return `<label class="cell">${ic ? `<span class="sicon ${ic[1]}">${icon(ic[0], 19)}</span>` : ''}<span class="cell-body"><span class="cell-row-wrap"><span style="flex:1;min-width:0"><span class="cell-title">${title}</span>${sub ? `<span class="cell-sub" style="display:block">${sub}</span>` : ''}</span><input type="checkbox" switch class="switch" data-switch="${esc(name)}" ${on ? 'checked' : ''}></span></span></label>`;
}
const section = (cells, { head = '', foot = '', big = false, extra = '' } = {}) =>
  `<section class="section">${head ? `<h2 class="section-head${big ? ' big' : ''}">${head}</h2>` : ''}${extra}<div class="group">${cells.join('')}</div>${foot ? `<p class="section-foot">${foot}</p>` : ''}</section>`;
const searchBar = (placeholder, id) =>
  `<div class="search" data-search="${id}"><label class="search-field">${icon('search', 17)}<input type="search" enterkeyhint="search" autocomplete="off" autocapitalize="none" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}"><button type="button" class="search-clear" hidden aria-label="Borrar">${icon('x', 14)}</button></label><button type="button" class="search-cancel">Cancelar</button></div>`;
/* Conecta un buscador: llama a onInput(texto) */
function wireSearch(root, onInput){
  const s = root.querySelector('.search'); if (!s) return;
  const inp = s.querySelector('input'), clr = s.querySelector('.search-clear');
  const fire = () => { clr.hidden = !inp.value; onInput(inp.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')); };
  inp.addEventListener('focus', () => s.classList.add('is-focus'));
  inp.addEventListener('blur', () => { if (!inp.value) s.classList.remove('is-focus'); });
  inp.addEventListener('input', fire);
  clr.addEventListener('click', () => { inp.value = ''; fire(); inp.focus(); });
  s.querySelector('.search-cancel').addEventListener('click', () => { inp.value = ''; fire(); inp.blur(); s.classList.remove('is-focus'); });
}
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/* Botón de perfil (abre Ajustes), como la foto de cuenta del App Store */
const profileBtn = () => `<button type="button" class="avatar" data-go="/ajustes" aria-label="Ajustes"><img src="icons/icon-192.png" alt="" width="36" height="36"></button>`;

/* Agenda: dos agendas a la par, elegidas arriba (Agenda cofrade / Ensayos e igualás) */
const agendaTabs = on => `<div class="ag-tabs" role="tablist" aria-label="Agenda">
  <button type="button" role="tab" data-agtab="cofrade" aria-selected="${on === 'cofrade'}">Agenda cofrade</button>
  <button type="button" role="tab" data-agtab="ensayos" aria-selected="${on === 'ensayos'}">Ensayos e igualás</button></div>`;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-agtab]'); if (!b || b.getAttribute('aria-selected') === 'true') return;
  const month = (ALL_DATES.find(d => d >= TODAY) || TODAY).slice(0, 7);
  navigate(b.dataset.agtab === 'ensayos' ? '/agenda/ensayos' : `/agenda/${month}`, { replace:true });
});

Object.assign(__exports, { cell, switchCell, section, searchBar, wireSearch, norm, profileBtn, agendaTabs });
});
__def("js/screens/ensayos.js", function(__exports){
/* =====================================================================
   Ensayos e igualás: el calendario de las cuadrillas (data/data.js · ENSAYOS)
   Portada con foto, próxima cita con cuenta atrás, la temporada en una línea,
   filtro por cuadrilla, agenda por meses y fichas de cada paso.
   ===================================================================== */
const { icon, esc, $, $$, img, MONTHS, WEEKDAYS, pad, parseISO, cap, TODAY, nextSS, addDays, toISO, plural, HERMS, store, downloadICS, directionsURL, share } = __req("js/util.js");
const { screen, register, navigate } = __req("js/router.js");
const { openSheet, toast } = __req("js/ui.js");
const { prefs } = __req("js/settings.js");
const { cell, section, agendaTabs } = __req("js/screens/common.js");

const PHOTO = 'img/ensayos.webp';
const ICON = 'img/ico-ensayos.png';   // costaleros bajo el paso, a línea (dibujo del usuario)
/* Icono de los ensayos: el dibujo como máscara, toma el color del texto */
const ensIcon = (size = 22) => `<span class="ens-ico" aria-hidden="true" style="width:${size}px;height:${size}px;-webkit-mask-image:url(${ICON});mask-image:url(${ICON})"></span>`;   // costaleros bajo el paso (la que eligió el usuario) · foto: JM Cornejo
const TIPOS = {
  reunion:    { l:'Reunión de costaleros', s:'Reunión',    c:'#5AA9FF', ic:'users' },
  comida:     { l:'Comida de hermandad',   s:'Comida',     c:'#FF9F43', ic:'heart' },
  convivencia:{ l:'Convivencia',           s:'Convivencia',c:'#FF6FA0', ic:'users' },
  iguala:     { l:'Igualá',                s:'Igualá',     c:'#E3C66B', ic:'users' },
  ensayo:     { l:'Ensayo',                s:'Ensayo',     c:'#B67CFF', ic:'paso' },
  traslado:   { l:'Traslado',              s:'Traslado',   c:'#4FD1C5', ic:'route' },
  retranqueo: { l:'Retranqueo',            s:'Retranqueo', c:'#E88D67', ic:'route' },   // color propio: se distingue del traslado
  muda:       { l:'Mudá',                  s:'Mudá',       c:'#7BD88F', ic:'paso' },
  desarma:    { l:'Desarmá',               s:'Desarmá',    c:'#A0A0A8', ic:'paso' }
};
const ORD = ['', '1.er', '2.º', '3.er', '4.º', '5.º', '6.º', '7.º', '8.º'];
const KEY = 'sscr-ensayos-filtro', MINE = 'sscr-ensayos-mia';

/* Datos listos: cada paso con su hermandad y todas las citas en orden */
const PASOS = (typeof ENSAYOS !== 'undefined' ? ENSAYOS : []).map(p => {
  const herm = HERMS.find(x => x.h.nombre.includes(p.herm) || x.name.includes(p.herm));
  return { ...p, herm, photo: p.foto || (herm && herm.h.image), hname: p.sub || (herm ? (herm.h.nombreCorto || herm.name) : '') };
});
const CITAS = PASOS.flatMap(p => p.citas.map((c, k) => ({ ...c, p, k, iso:c.f,
  title: c.titulo || (c.t === 'ensayo' ? (c.n ? `${ORD[c.n]} ensayo` : 'Ensayo') : TIPOS[c.t].l) })))
  .sort((a, b) => a.iso.localeCompare(b.iso) || (a.h || '99').localeCompare(b.h || '99'));
CITAS.forEach((c, i) => c.i = i);

const day0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const daysTo = iso => Math.round((parseISO(iso) - day0()) / 864e5);
const wd = iso => WEEKDAYS[parseISO(iso).getDay()];
const longDate = iso => { const d = parseISO(iso); return `${cap(wd(iso))}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };
const hourTxt = c => c.h ? `${c.h} h` : (c.hTxt || 'Hora por confirmar');
const placeTxt = c => [c.l, c.dir].filter(Boolean).join(' · ');
const when = n => n <= 0 ? 'Hoy' : n === 1 ? 'Mañana' : `En ${n} días`;
const nextCitas = (n = 3) => CITAS.filter(c => c.iso >= TODAY).slice(0, n);
// En los círculos pequeños se acerca a la cara cuando la foto es del paso entero (zoom y foco en ENSAYOS)
const avatar = (p, size = 44) => p.photo ? `<span class="ens-av" style="--s:${size}px">${img(p.photo, size * 3 * (p.zoom || 1), { pos: p.foco || '50% 22%', style: p.zoom ? `transform:scale(${p.zoom});transform-origin:${p.foco}` : '' })}</span>` : `<span class="ens-av ens-av-x" style="--s:${size}px">${icon('paso', size * .5)}</span>`;
const tico = (t, size) => t === 'ensayo' ? ensIcon(size + 3) : icon(TIPOS[t].ic, size);
const tpill = c => `<span class="ens-tp" style="--tc:${TIPOS[c.t].c}">${tico(c.t, 13)}${TIPOS[c.t].s}</span>`;

/* ---------- Piezas ---------- */
function nextCard(c){
  if (!c) return `<div class="ens-next ens-done">${icon('check', 28)}<b>Temporada cumplida</b><span>Todas las citas de esta Cuaresma han pasado. ¡Buena salida, costaleros!</span></div>`;
  const n = daysTo(c.iso), T = TIPOS[c.t];
  return `<button type="button" class="ens-next" data-cita="${c.i}" style="--tc:${T.c}">
    <span class="en-glow"></span>
    <span class="en-top"><span class="en-over">PRÓXIMA CITA</span>${tpill(c)}</span>
    <span class="en-mid">
      <span class="en-count"><b class="tnum">${Math.max(0, n)}</b><i>${n === 1 ? 'día' : 'días'}</i></span>
      <span class="en-what"><span class="en-title">${esc(c.title)}</span><span class="en-paso">${avatar(c.p, 26)}${esc(c.p.paso)}</span></span>
    </span>
    <span class="en-meta"><span>${icon('agenda', 16)} ${longDate(c.iso)}</span><span>${icon('clock', 16)} ${hourTxt(c)}</span>${c.l ? `<span>${icon('pin', 16)} ${esc(placeTxt(c))}</span>` : ''}</span>
  </button>`;
}
/* La temporada en una línea: de noviembre a Pascua, con un punto por cita */
function seasonLine(list){
  const { pascua } = nextSS(), pasion = addDays(pascua, -14);
  const first = parseISO(CITAS[0] ? CITAS[0].iso : TODAY); const a = new Date(first.getFullYear(), first.getMonth(), 1), b = addDays(pascua, 3);
  const x = d => Math.max(0, Math.min(100, (d - a) / (b - a) * 100));
  const months = []; for (let d = new Date(a); d <= b; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) months.push(`<span style="left:${x(d)}%">${MONTHS[d.getMonth()].slice(0, 3)}</span>`);
  const stack = {};
  const dots = list.map(c => { const s = stack[c.iso] = (stack[c.iso] || 0) + 1; return `<i class="${c.iso < TODAY ? 'past' : ''}" style="left:${x(parseISO(c.iso))}%;--tc:${TIPOS[c.t].c};--k:${s - 1}" title="${esc(c.title)} · ${esc(c.p.paso)}"></i>`; }).join('');
  const mark = (d, t, cls = '') => `<span class="ens-mk ${cls}" style="left:${x(d)}%"><em>${t}</em></span>`;
  return `<div class="ens-season" aria-hidden="true"><div class="ens-track"><span class="ens-fill" style="width:${x(day0())}%"></span>${dots}
    ${mark(day0(), 'Hoy', 'today')}${mark(pasion, 'Domingo de Pasión', 'end')}</div><div class="ens-months">${months.join('')}</div></div>`;
}
function chips(sel, mine){
  return `<div class="ens-chips hscroll" role="tablist" aria-label="Filtrar por cuadrilla">
    <button type="button" role="tab" class="ens-chip${sel === 'all' ? ' on' : ''}" data-f="all" aria-selected="${sel === 'all'}"><span class="ens-chip-all">${icon('grid', 16)}</span>Todas</button>
    ${PASOS.map(p => `<button type="button" role="tab" class="ens-chip${sel === p.id ? ' on' : ''}" data-f="${p.id}" aria-selected="${sel === p.id}">${avatar(p, 26)}${esc(shortPaso(p))}${p.id === mine ? `<span class="ens-star" aria-label="Tu cuadrilla">${icon('star', 13)}</span>` : ''}</button>`).join('')}</div>`;
}
const shortPaso = p => p.paso.replace(/^(Nuestro Padre|Nuestro Señor|María Santísima de la|Santo|El|Paso de Misterio de) /, '').replace(/ de los Olivos$/, '');
function agenda(list){
  if (!list.length) return `<div class="empty compact">${icon('paso', 40)}<h3>Sin citas</h3><p>Esta cuadrilla no tiene citas publicadas.</p></div>`;
  const byMonth = {};
  list.forEach(c => (byMonth[c.iso.slice(0, 7)] = byMonth[c.iso.slice(0, 7)] || []).push(c));
  return Object.entries(byMonth).map(([m, cs]) => {
    const [y, mo] = m.split('-').map(Number), byDay = {};
    cs.forEach(c => (byDay[c.iso] = byDay[c.iso] || []).push(c));
    return `<section class="ens-month"><h3 class="ens-mh"><span>${cap(MONTHS[mo - 1])}</span><small>${y} · ${plural(cs.length, 'cita', 'citas')}</small></h3>
      ${Object.entries(byDay).map(([iso, ds]) => `<div class="ens-day${iso < TODAY ? ' past' : ''}${iso === TODAY ? ' is-today' : ''}">
        <div class="ens-date"><i>${wd(iso).slice(0, 3)}</i><b class="tnum">${parseISO(iso).getDate()}</b></div>
        <div class="ens-items">${ds.map(c => `<button type="button" class="ens-item" data-cita="${c.i}" style="--tc:${TIPOS[c.t].c}">
          <span class="ens-bar"></span>
          <span class="ens-body"><span class="ens-row1">${tpill(c)}${c.h ? `<span class="ens-hour tnum">${c.h}</span>` : `<span class="ens-hour ens-hour-txt">${esc(c.hTxt || 'Hora por confirmar')}</span>`}</span>
            <span class="ens-t">${esc(c.title)}</span>
            <span class="ens-p">${esc(c.p.paso)}${c.p.cuadrilla ? ` · ${esc(c.p.cuadrilla)}` : ''}</span>
            ${c.l ? `<span class="ens-l">${icon('pin', 13)} ${esc(placeTxt(c))}</span>` : ''}
            ${c.nota ? `<span class="ens-nota">${icon('info', 13)} ${esc(c.nota)}</span>` : ''}</span>
          ${avatar(c.p, 46)}${iso < TODAY ? `<span class="ens-ok">${icon('check', 14)}</span>` : ''}</button>`).join('')}</div></div>`).join('')}
    </section>`;
  }).join('');
}
function pasoCards(){
  return `<div class="ens-pasos hscroll">${PASOS.map(p => {
    const cs = CITAS.filter(c => c.p === p), done = cs.filter(c => c.iso < TODAY).length, nx = cs.find(c => c.iso >= TODAY);
    const ens = cs.filter(c => c.t === 'ensayo').length, ig = cs.find(c => c.t === 'iguala');
    return `<button type="button" class="ens-paso" data-f="${p.id}" data-scroll>
      <span class="ep-media ph">${p.photo ? img(p.photo, 700 * (p.zoomCard || 1), { pos:p.foco || '50% 25%', style: p.zoomCard ? `transform:scale(${p.zoomCard});transform-origin:${p.origenCard || p.foco}` : '' }) : ''}<span class="ep-fade"></span></span>
      <span class="ep-text"><span class="ep-h">${esc(p.hname)}${p.cuadrilla ? ` · ${esc(p.cuadrilla)}` : ''}</span><span class="ep-t">${esc(p.paso)}</span></span>
      <span class="ep-foot">
        <span class="ep-stats"><span><b class="tnum">${ens}</b> ${ens === 1 ? 'ensayo' : 'ensayos'}</span>${ig ? `<span>Igualá <b>${parseISO(ig.iso).getDate()} ${MONTHS[parseISO(ig.iso).getMonth()].slice(0, 3)}</b></span>` : ''}</span>
        <span class="ep-prog"><span><i style="width:${cs.length ? done / cs.length * 100 : 0}%"></i></span><em class="tnum">${done}/${cs.length}</em></span>
        ${nx ? `<span class="ep-next">Próxima: <b>${esc(nx.title)}</b> · ${parseISO(nx.iso).getDate()} ${MONTHS[parseISO(nx.iso).getMonth()].slice(0, 3)}</span>` : ''}
        ${p.notas.length || p.calzado ? `<span class="ep-notes">${p.calzado ? `<span class="ep-shoe ${p.calzado}">${icon('paso', 12)} Calzado ${p.calzado}</span>` : ''}${p.notas.filter(n => !/calzado/i.test(n)).map(n => `<span>${esc(n)}</span>`).join('')}</span>` : ''}
        ${p.lema ? `<span class="ep-lema">«${esc(p.lema)}»</span>` : ''}
      </span></button>`;
  }).join('')}</div>`;
}

/* ---------- Tu cuadrilla: se elige una vez y la pantalla se abre con sus citas ---------- */
function mineCard(id){
  const p = PASOS.find(x => x.id === id);
  if (!p) return `<button type="button" class="ens-mine empty-pick" data-mine><span class="em-ic">${icon('star', 22)}</span>
    <span class="em-t"><small>Tu cuadrilla</small><b>¿Con quién sales?</b><span>Elígela y verás solo sus citas.</span></span><span class="em-go">Elegir</span></button>`;
  const cs = CITAS.filter(c => c.p === p), nx = cs.find(c => c.iso >= TODAY);
  return `<button type="button" class="ens-mine" data-mine>${avatar(p, 44)}
    <span class="em-t"><small>Tu cuadrilla</small><b>${esc(p.paso)}</b><span>${nx ? `${esc(nx.title)} · ${when(daysTo(nx.iso)).toLowerCase()}` : plural(cs.length, 'cita', 'citas')}</span></span><span class="em-go">Cambiar</span></button>`;
}
function pickMine(cur, done){
  const html = `<div class="ens-pick"><p class="ens-pick-h">Elige la cuadrilla con la que sales. La pantalla de ensayos se abrirá siempre con sus citas.</p>
    ${PASOS.map(p => `<button type="button" data-pick="${p.id}" class="${p.id === cur ? 'on' : ''}">${avatar(p, 44)}<span class="ep-n"><b>${esc(p.paso)}</b><small>${esc(p.hname)}${p.cuadrilla ? ` · ${esc(p.cuadrilla)}` : ''}</small></span>${p.id === cur ? `<span class="ep-chk">${icon('check', 20)}</span>` : ''}</button>`).join('')}
    ${cur ? `<button type="button" data-pick="" class="ep-clear">No elegir ninguna</button>` : ''}</div>`;
  const sh = openSheet({ content:html, title:'Tu cuadrilla', label:'Elegir tu cuadrilla', detent:'large', onMount: m => m.body.addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return;
    sh.close && sh.close(); done(b.dataset.pick || null);
  }) });
}

/* ---------- Ficha de una cita ---------- */
function openCita(c){
  const T = TIPOS[c.t], n = daysTo(c.iso);
  const html = `<div class="ens-sheet" style="--tc:${T.c}">
    <header class="es-head${c.p.photo ? '' : ' no-photo'}">
      <span class="es-media">${c.p.photo ? img(c.p.photo, 1000 * (c.p.zoomCard || 1), { pos: c.p.foco || '50% 22%', eager:true, style: c.p.zoomCard ? `transform:scale(${c.p.zoomCard});transform-origin:${c.p.origenCard || c.p.foco}` : '' }) : ''}<span class="es-shade"></span>${tpill(c)}<span class="es-when">${c.iso < TODAY ? 'Ya celebrada' : when(n)}</span></span>
      <span class="es-text"><h2>${esc(c.title)}</h2><p>${esc(c.p.paso)}${c.p.hname ? ` · ${esc(c.p.hname)}` : ''}${c.p.cuadrilla ? ` · ${esc(c.p.cuadrilla)}` : ''}</p></span></header>
    ${section([
      cell({ icon:['agenda','red'], title:longDate(c.iso), sub:String(parseISO(c.iso).getFullYear()), chev:false }),
      cell({ icon:['clock','blue'], title:hourTxt(c), chev:false }),
      c.nota ? cell({ icon:['info','orange'], title:esc(c.nota), chev:false }) : '',
      c.l ? cell({ icon:['pin','green'], title:esc(c.l), sub:c.dir ? esc(c.dir) : 'Ciudad Real', href:directionsURL([c.l, c.dir].filter(Boolean).join(', ')), external:true }) : ''
    ].filter(Boolean))}
    ${c.p.notas.length || c.p.lema ? section([
      ...c.p.notas.map(t => cell({ icon:['info','orange'], title:esc(t), chev:false })),
      c.p.lema ? `<div class="cell text-cell"><p class="es-lema">«${esc(c.p.lema)}»</p></div>` : ''
    ].filter(Boolean), { head:'A tener en cuenta' }) : ''}
    <div class="x-actions es-actions">
      <button type="button" class="btn btn-filled btn-wide" data-es="ics">${icon('calPlus', 20)} Añadir al calendario</button>
      ${c.p.herm ? `<button type="button" class="btn btn-gray btn-wide" data-es="herm">${icon('hermandades', 20)} Ver la hermandad</button>` : ''}
      <button type="button" class="btn btn-gray btn-wide" data-es="share">${icon('share', 20)} Compartir</button>
    </div></div>`;
  const sh = openSheet({ content:html, label:`${c.title} · ${c.p.paso}`, detent:'large', onMount: m => m.body.addEventListener('click', e => {
    const a = e.target.closest('[data-es]'); if (!a) return;
    const ev = { id:`ens-${c.p.id}-${c.k}`, title:`${c.title} · ${c.p.paso}`, time:c.h ? `${c.h} h` : '', location:placeTxt(c), desc:[c.nota, ...c.p.notas, c.p.lema ? `«${c.p.lema}»` : ''].filter(Boolean).join('. ') };
    if (a.dataset.es === 'ics') { downloadICS(ev, c.iso); toast('Añadido al calendario', 'calPlus'); }
    if (a.dataset.es === 'herm') { sh.close && sh.close(); navigate(`/hermandades/${c.p.herm.id}`); }
    if (a.dataset.es === 'share') share(`${c.title} · ${c.p.paso} · ${longDate(c.iso)}, ${hourTxt(c)}`, `${location.origin}/ensayos`, toast);
  }) });
  return sh;
}

/* ---------- Pantalla ---------- */
function ensayosScreen({ tabs = false } = {}){
  // Tu cuadrilla: la elegida aquí o, si no, la de «Mi hermandad» en Ajustes
  let mine = store.get(MINE); if (mine === null) { const m = PASOS.find(p => p.herm && p.herm.id === prefs.hermandad); mine = m ? m.id : ''; }
  if (!PASOS.some(p => p.id === mine)) mine = '';
  let sel = store.get(KEY) || mine || 'all'; if (sel !== 'all' && !PASOS.some(p => p.id === sel)) sel = 'all';
  const list = () => sel === 'all' ? CITAS : CITAS.filter(c => c.p.id === sel);
  const nEns = CITAS.filter(c => c.t === 'ensayo').length;
  const content = `
    ${tabs ? `<div class="ag-tabs-over">${agendaTabs('ensayos')}</div>` : ''}
    <header class="ens-hero">
      <div class="eh-media ph">${img(PHOTO, 1400, { eager:true, pos:'50% 40%', ws:[640, 1000, 1400], sizes:'100vw' })}</div>
      <div class="eh-text">
        <p class="eh-over">${ensIcon(26)}COSTALEROS Y PORTADORES · CUARESMA ${nextSS().y}</p>
        <h1 class="eh-title">Ensayos <span>e igualás</span></h1>
        <dl class="eh-stats"><div><dd class="tnum">${PASOS.length}</dd><dt>cuadrillas</dt></div><div><dd class="tnum">${nEns}</dd><dt>ensayos</dt></div><div><dd class="tnum">${CITAS.length}</dd><dt>citas</dt></div></dl>
      </div>
    </header>
    <div class="ens-wrap">
      <div data-mine-wrap>${mineCard(mine)}</div>
      <div data-next>${nextCard(list().find(c => c.iso >= TODAY))}</div>
      <div data-season>${seasonLine(list())}</div>
      <div class="ens-legend">${['iguala', 'ensayo', 'reunion', 'convivencia', 'comida', 'traslado', 'muda'].map(t => `<span style="--tc:${TIPOS[t].c}"><i></i>${TIPOS[t].s}</span>`).join('')}</div>
      <h2 class="ens-h2" id="ens-cal">Calendario</h2>
      <div data-chips>${chips(sel, mine)}</div>
      <div class="ens-agenda" data-agenda>${agenda(list())}</div>
      <h2 class="ens-h2">Las cuadrillas</h2>
      ${pasoCards()}
      ${section([cell({ icon:['ig','pink'], title:'¿Eres capataz o llevas una cuadrilla?', sub:'Mándanos tus fechas por Instagram y las añadimos.', href:SITE.instagram, external:true, tall:true })])}
      <p class="home-foot">Fechas facilitadas por las hermandades · pueden cambiar<br>Foto de portada: JM Cornejo</p>
    </div>`;
  return screen({ title:'Ensayos e igualás', navTitle:'Ensayos', large:false, grouped:true, clearNav:true, content, setup: s => {
    s.el.classList.add('has-stretch', 'ens-screen');
    const head = $('.ens-hero', s.el), pic = $('.eh-media img', s.el), nav = s.navbar; nav.classList.add('over-photo'); nav.classList.remove('show-title');
    s.scroller.addEventListener('scroll', () => {
      const y = s.scroller.scrollTop, hH = head.offsetHeight;
      pic.style.transform = y < 0 ? `scale(${1 + -y / hH})` : `translateY(${y * 0.3}px)`;
      const solid = y > hH - 110; nav.classList.toggle('solid', solid); nav.classList.toggle('show-title', solid); nav.classList.toggle('over-photo', !solid);
    }, { passive:true });
    const render = () => {
      $('[data-next]', s.el).innerHTML = nextCard(list().find(c => c.iso >= TODAY));
      $('[data-season]', s.el).innerHTML = seasonLine(list());
      const ag = $('[data-agenda]', s.el); ag.innerHTML = agenda(list());
      if (!document.documentElement.classList.contains('reduce-motion') && ag.animate) ag.animate([{ opacity:0, transform:'translateY(10px)' }, { opacity:1, transform:'none' }], { duration:360, easing:'cubic-bezier(.23,1,.32,1)' });
      $$('.ens-chip', s.el).forEach(b => { const on = b.dataset.f === sel; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) b.scrollIntoView({ inline:'center', block:'nearest', behavior:'smooth' }); });
    };
    s.el.addEventListener('click', e => {
      if (e.target.closest('[data-mine]')) {
        pickMine(mine, id => {
          mine = id || ''; store.set(MINE, mine); sel = mine || 'all'; store.set(KEY, sel);
          $('[data-mine-wrap]', s.el).innerHTML = mineCard(mine); $('[data-chips]', s.el).innerHTML = chips(sel, mine); render();
          toast(mine ? 'Tu cuadrilla, guardada' : 'Ya no tienes cuadrilla elegida', mine ? 'star' : 'check');
        });
        return;
      }
      const ct = e.target.closest('[data-cita]'); if (ct) { openCita(CITAS[+ct.dataset.cita]); return; }
      const f = e.target.closest('[data-f]'); if (!f) return;
      sel = f.dataset.scroll && sel === f.dataset.f ? 'all' : f.dataset.f; store.set(KEY, sel); render();
      if (f.dataset.scroll) s.scroller.scrollTo({ top: $('#ens-cal', s.el).offsetTop - 70, behavior:'smooth' });
    });
  } });
}
register('/ensayos', 'hoy', () => ensayosScreen());
register('/agenda/ensayos', 'agenda', () => ensayosScreen({ tabs:true }));   // la Agenda: pestaña «Ensayos e igualás»

Object.assign(__exports, { ensIcon, TIPOS, PASOS, CITAS, nextCitas });
});
__def("js/screens/cambios.js", function(__exports){
/* =====================================================================
   Cambios
   Cómo visten las imágenes marianas de vestir en cada tiempo litúrgico
   (Adviento, Cuaresma, Semana Santa, Pascua, tiempo ordinario, sus cultos…).
   Datos en data/data.js: CAMBIOS_TIEMPOS, CAMBIOS_IMAGENES y CAMBIOS.
   · Fototeca: tarjeta de acceso encima de «Cultos / Todas» (como Ensayos en la Agenda).
   · /fototeca/cambios: cabecera del apartado (CAMBIOS_PORTADA) y una tarjeta por tiempo,
     con la portada de ese tiempo.
   · /fototeca/cambios/<tiempo>: portada, carrusel de imágenes y mosaico fijo
   · /fototeca/cambios/<tiempo>/<imagen>: galería de cada imagen, con su texto (CAMBIOS[].texto)
     (siempre las mismas casillas, en el mismo orden; las que faltan, solo con el nombre).
   · Ficha de cada hermandad: solo el cambio del tiempo actual.
   ===================================================================== */
const { esc, img, slug, icon, HERMS, TODAY, $ } = __req("js/util.js");
const { screen, register } = __req("js/router.js");
const { openViewer } = __req("js/screens/visor.js");

const findHerm = name => { const n = slug(name || ''); return n ? HERMS.find(x => slug(x.h.nombre || '') === n || slug(x.name) === n) : null; };

/* ---------- Datos ---------- */
const TIEMPOS = (typeof CAMBIOS_TIEMPOS !== 'undefined' ? CAMBIOS_TIEMPOS : []).slice().sort((a, b) => a.desde.localeCompare(b.desde));
const IMGS = () => typeof CAMBIOS_IMAGENES !== 'undefined' ? CAMBIOS_IMAGENES : [];
const tiempoActual = () => TIEMPOS.filter(t => t.desde <= TODAY).pop() || TIEMPOS[0] || null;
const tiempoById = id => TIEMPOS.find(t => t.id === id);

let cache = null;
function cambios(){
  if (cache) return cache;
  cache = (typeof CAMBIOS !== 'undefined' ? CAMBIOS : []).map(c => {
    const t = tiempoById(c.tiempo) || { id:c.tiempo, periodo:'', anio:'', desde:'' };
    const herm = findHerm(c.hermandad);
    const album = { id:c.id, titulo:c.virgen, fecha:t.desde, herm, hermandad:c.hermandad, tipo:`Cambio de ${t.periodo}`, sub:`${t.periodo} ${t.anio}`,
      lugar: herm ? herm.h.sede || '' : '', foto:c.foto || '', link:`/fototeca/cambios/${t.id}` };
    return { ...c, t, herm, album, photos:(c.fotos || []).map((url, k) => ({ url, herm, album, k, credit:c.foto || '' })) };
  }).filter(c => c.photos.length);
  return cache;
}
const byId = id => cambios().find(c => c.id === id);
/* Foto de cada imagen fuera de su galería (carrusel, tarjetas, anterior/siguiente): «fuera» o, si no hay, la primera (fotos[0]). «portada»: la de arriba dentro de la galería */
const fuera = c => c.fuera || c.photos[0].url;
const sameV = (a, b) => slug(a.virgen) === slug(b.virgen) && slug(a.hermandad) === slug(b.hermandad);
const delTiempo = t => cambios().filter(c => c.tiempo === t.id);
/* Mosaico: siempre las mismas casillas (CAMBIOS_IMAGENES), con su foto si ya está.
   «encuadre» en cada cambio coloca la cara en la casilla cuadrada (object-position de la primera foto). */
const mosaico = t => { const list = delTiempo(t); return IMGS().map(v => ({ v, c: list.find(c => sameV(c, v)) || null })); };
const progreso = t => { const m = mosaico(t); return { done: m.filter(x => x.c).length, total: m.length }; };
const SECCION = typeof CAMBIOS_PORTADA !== 'undefined' ? CAMBIOS_PORTADA : null;
const portada = t => t.portada || (delTiempo(t)[0] && fuera(delTiempo(t)[0])) || '';
/* «este Adviento», «esta Navidad»: el artículo va en cada tiempo (art) */
const este = t => t.art || 'este', Este = t => este(t).replace('e', 'E'), todo = t => este(t) === 'esta' ? 'Toda la' : 'Todo';
/* Tiempos ya abiertos, el más reciente primero */
const visibles = () => TIEMPOS.filter(t => t.desde <= TODAY || isNow(t)).reverse();
const isNow = t => tiempoActual() && tiempoActual().id === t.id;
/* Galería de cada imagen: /fototeca/cambios/<tiempo>/<imagen> */
const galSlug = c => c.id.startsWith(c.tiempo + '-') ? c.id.slice(c.tiempo.length + 1) : c.id;
const galUrl = c => `/fototeca/cambios/${c.tiempo}/${galSlug(c)}`;
/* Nombre corto (el del mosaico) y lo que va delante: «María Santísima del» + «Dulce Nombre» */
const nombres = c => { const v = IMGS().find(v => sameV(c, v)); const n = v && v.nombre;
  if (n && n !== c.virgen && c.virgen.endsWith(n)) return { pre: c.virgen.slice(0, -n.length).trim(), n };
  return { pre: '', n: c.virgen }; };
/* El tiempo en orden del mosaico */
const ordenados = t => { const list = delTiempo(t); return IMGS().map(v => list.find(c => sameV(c, v))).filter(Boolean).concat(list.filter(c => !IMGS().some(v => sameV(c, v)))); };

/* ---------- Ficha de hermandad: el cambio del tiempo actual ---------- */
function cambiosHerm(x){
  const own = visibles().flatMap(t => delTiempo(t).filter(c => c.herm && slug(c.herm.name) === slug(x.name)).map(c => ({ ...c, t })));
  if (!own.length) return '';
  return `<section class="hf-sec cb-herm"><h2 class="ev-h2">Cambios</h2>
    ${own.map(c => `<div class="cb-v">
      <p class="cb-v-head"><b>${esc(c.virgen)}</b><span>Vestida para ${esc(c.t.periodo)} · ${c.t.anio}</span></p>
      <div class="cb-strip hscroll" role="group" aria-label="Fotos de ${esc(c.virgen)} en ${esc(c.t.periodo)}">
        ${c.photos.map((p, k) => `<button type="button" class="cb-ph ph" data-cb="${c.id}" data-k="${k}" aria-label="Foto ${k + 1} de ${c.photos.length} de ${esc(c.virgen)}">${img(p.url, 640, { pos:'50% 20%' })}</button>`).join('')}
      </div></div>`).join('')}
    <div class="hf-pad"><button type="button" class="btn btn-gray btn-wide" data-go="/fototeca/cambios">${icon('fototeca', 20)} Ver todos los cambios</button></div>
  </section>`;
}

/* ---------- Fototeca: tarjeta de acceso (foto de cabecera del apartado) ---------- */
function cambiosWidget(){
  const t = tiempoActual(); if (!t) return '';
  const { done, total } = progreso(t), pic = SECCION ? (SECCION.widget || SECCION.url) : portada(t), wpos = SECCION ? (SECCION.widgetPos || SECCION.pos) : '50% 16%';
  return `<button type="button" class="cb-widget" data-go="/fototeca/cambios">
    <span class="cb-widget-ph ph">${pic ? img(pic, 240, { pos:wpos }) : ''}</span>
    <span class="cb-widget-t"><small>Cambios · ${esc(t.periodo)} ${t.anio}</small><b>Así visten ${este(t)} ${esc(t.periodo)}</b><em>${done} de ${total} imágenes</em></span>
    ${icon('chevR', 18, 'cell-chev')}</button>`;
}

/* Tarjeta grande de Cambios (portada de Hoy y Fototeca): las caras de las imágenes ya publicadas, una junto a otra,
   y debajo el título, cuántas hay y el botón. Toda la tarjeta lleva a /fototeca/cambios/<tiempo actual>. */
function cambiosFeature(){
  const t = tiempoActual(); if (!t) return '';
  const { done, total } = progreso(t), list = ordenados(t).slice(0, 5);
  if (!list.length) return cambiosWidget();
  return `<button type="button" class="cbf" data-go="/fototeca/cambios" aria-label="Cambios de ${esc(t.periodo)} ${t.anio}: ${done} de ${total} imágenes">
    <span class="cbf-faces" style="--n:${list.length}">${list.map(c => `<span class="ph">${img(c.cara ? fuera(c) : (c.mosaico || fuera(c)), 420, { pos: c.cara || (c.mosaico && c.mosaicoPos) || c.encuadre || '50% 25%' })}</span>`).join('')}</span>
    <span class="cbf-tx">
      <small>${esc(t.periodo)} ${t.anio} · ${done} de ${total} imágenes</small>
      <b>Así visten ${este(t)} ${esc(t.periodo)}</b>
      <em>${visibles().length > 1 ? `Y también los cambios de ${visibles().slice(1).map(x => esc(x.periodo)).join(', ')}, imagen a imagen.` : `Las imágenes marianas de Ciudad Real con su cambio de ${esc(t.periodo)}, una a una.`}</em>
      <span class="cbf-cta">${visibles().length > 1 ? 'Ver todos los cambios' : 'Ver los cambios'}${icon('chevR', 15)}</span>
    </span></button>`;
}

/* Fondo de página vivo: colores fundidos del tiempo (Adviento: azules claros, rosas y blancos) */
const fondo = t => { const [a = '#9CC8F0', b = '#F3BCD2', c = '#FFFFFF'] = (t && t.fondo) || []; return { '--f1':a, '--f2':b, '--f3':c }; };
/* Cabecera con foto: parallax y barra de navegación sobre la foto */
function heroScreen(s, t){
  s.el.classList.add('has-stretch', 'hf-screen', 'cb-screen');
  Object.entries(fondo(t)).forEach(([k, v]) => s.el.style.setProperty(k, v));
  wireCambios(s.el);
  const head = $('.hf-hero', s.el), ph = $('.hf-media img', s.el), nav = s.navbar;
  s.scroller.addEventListener('scroll', () => {
    const y = s.scroller.scrollTop, hH = head.offsetHeight;
    if (ph) ph.style.transform = y < 0 ? `scale(${1 + -y / hH})` : `translateY(${y * 0.3}px)`;
    const solid = y > hH - 100; nav.classList.toggle('solid', solid); nav.classList.toggle('show-title', solid); nav.classList.toggle('over-photo', !solid);
  }, { passive:true });
  nav.classList.add('over-photo');
}
const bar = (done, total) => `<span class="cb-prog-bar"><i style="width:${total ? Math.round(done / total * 100) : 0}%"></i></span>`;

/* ---------- /fototeca/cambios: cabecera del apartado y una tarjeta por tiempo ---------- */
const stage = (t, big) => { const { done, total } = progreso(t), pic = portada(t);
  return `<button type="button" class="cb-stage${big ? ' is-big' : ''}" data-go="/fototeca/cambios/${t.id}">
    <span class="cb-stage-ph ph">${pic ? img(pic, big ? 1200 : 700, { pos:t.portadaPos || '50% 18%', alt:esc(t.portadaVirgen || '') }) : ''}</span>
    <span class="cb-stage-t"><small>${isNow(t) ? 'Tiempo actual' : 'Tiempo anterior'} · ${t.anio}</small><b>${isNow(t) ? Este(t) + ' ' : ''}${esc(t.periodo)}</b>
      ${big && t.portadaVirgen ? `<span class="cb-stage-v">${esc(t.portadaVirgen)}</span>` : ''}
      <span class="cb-stage-meta">${bar(done, total)}<em class="tnum">${done} de ${total}</em></span></span>
    <span class="cb-stage-go" aria-hidden="true">${icon('chevR', 20)}</span>
  </button>`; };

register('/fototeca/cambios', 'fototeca', () => {
  const list = visibles(), now = list[0];
  const content = `
    <header class="hf-hero cb-hero${SECCION ? '' : ' no-pic'}">
      <div class="hf-media ph">${SECCION ? img(SECCION.url, 1400, { eager:true, ws:[640, 1000, 1400], sizes:'100vw', pos:SECCION.pos, alt:esc(SECCION.virgen || '') }) : ''}</div>
      <span class="hf-shade"></span>
      <div class="hf-text">
        <p class="hf-over">Fototeca</p>
        <h1 class="hf-name">Cambios</h1>
        <p class="hf-full">Cómo visten las imágenes marianas de Ciudad Real en cada tiempo del año.</p>
      </div>
    </header>
    ${now ? list.map(t => `<section class="hf-sec cb-sec">${isNow(t) ? '' : `<h2 class="ev-h2">${esc(t.periodo)} ${t.anio}</h2>`}${stage(t, true)}</section>
    ${delTiempo(t).length ? `<div class="cb-rail hscroll" role="group" aria-label="Cambios de ${esc(t.periodo)} ${t.anio}">${ordenados(t).map(card).join('')}</div>` : ''}`).join('')
      : `<section class="hf-sec cb-sec"><div class="empty"><h3>Cambios en preparación</h3><p>Muy pronto, los primeros cambios.</p></div></section>`}`;
  return screen({ title:'Cambios', navTitle:'Cambios', large:false, grouped:true, clearNav:true, content, setup: s => heroScreen(s, now) });
});

/* ---------- /fototeca/cambios/<tiempo>: cabecera, fotos de cada Virgen y mosaico ---------- */
const card = c => `<button type="button" class="cb-card" data-go="${galUrl(c)}">
  <span class="cb-card-ph ph">${img(fuera(c), 800, { pos:'50% 16%' })}</span>
  <b>${esc(c.virgen)}</b>
</button>`;
const cell = x => x.c
  ? `<button type="button" class="cb-cell is-on" data-go="${galUrl(x.c)}"><span class="ph">${img(x.c.mosaico || fuera(x.c), 300, { pos:(x.c.mosaico && x.c.mosaicoPos) || x.c.encuadre || '50% 45%' })}</span><span class="cb-cell-n">${esc(x.v.nombre || x.v.virgen)}</span></button>`
  : `<div class="cb-cell is-off"><span class="cb-cell-n">${esc(x.v.nombre || x.v.virgen)}</span></div>`;

register('/fototeca/cambios/([^/]+)', 'fototeca', id => {
  const t = tiempoById(id); if (!t) return null;
  const list = delTiempo(t), cells = mosaico(t), { done, total } = progreso(t), pic = portada(t);
  const content = `
    <header class="hf-hero cb-hero${pic ? ' cb-t-hero' : ' no-pic'}">
      <div class="hf-media ph">${pic ? img(pic, 1400, { eager:true, ws:[640, 1000, 1400], sizes:'100vw', pos:t.portadaPos || '50% 22%', alt:esc(t.portadaVirgen || `Cambio de ${t.periodo}`) }) : ''}</div>
      <span class="hf-shade"></span>
      <div class="hf-text">
        <p class="hf-over">Cambios${t.portadaVirgen ? ` · En portada, ${esc(t.portadaVirgen)}` : ''}</p>
        <h1 class="hf-name">${esc(t.periodo)} <span class="cb-year-n">${t.anio}</span></h1>
        ${t.lema ? `<p class="hf-full">${esc(t.lema)}</p>` : ''}
        <div class="cb-prog">${bar(done, total)}<span class="tnum">${done} de ${total} imágenes</span></div>
      </div>
    </header>

    <section class="hf-sec cb-rail-sec"><h2 class="ev-h2">${isNow(t) ? `Así visten ${este(t)} ` : 'Así vistieron en '}${esc(t.periodo)}</h2>
      ${list.length ? `<div class="cb-rail hscroll" role="group" aria-label="Imágenes vestidas para ${esc(t.periodo)}">${list.map(card).join('')}</div>`
        : `<p class="hf-foot">Muy pronto, los primeros cambios de ${esc(t.periodo)}.</p>`}
    </section>

    <section class="hf-sec cb-mosaic-sec"><h2 class="ev-h2">Mosaico ${esc(t.periodo)} ${t.anio}</h2>
      <div class="cb-mosaic">${cells.map(cell).join('')}</div>
    </section>
    ${visibles().length > 1 ? `<section class="hf-sec cb-sec"><h2 class="ev-h2">Otros cambios</h2><div class="cb-stages">${visibles().filter(x => x.id !== t.id).map(x => stage(x, false)).join('')}</div></section>` : ''}`;
  return screen({ title:`${t.periodo} ${t.anio}`, navTitle:`${t.periodo} ${t.anio}`, large:false, grouped:true, clearNav:true, content, setup: s => heroScreen(s, t) });
});

/* ---------- /fototeca/cambios/<tiempo>/<imagen>: galería de un cambio ----------
   Orden: la foto de portada entera (sin texto encima, para no tapar la cara), el nombre debajo,
   las fotos enseguida y, después, el cambio contado (cita y primer párrafo; el resto, al pulsar «Seguir leyendo»). */
const dd = k => String(k).padStart(2, '0');
const galGrid = c => { const n = c.photos.length, g = c.grande > 0 && c.grande < n ? c.grande : 0;
  /* «grande» abre la galería a todo el ancho; luego el resto de dos en dos (la última, sola, también a lo ancho) */
  const orden = [c.photos[g], ...c.photos.filter((_, k) => k !== g)];
  return `<div class="cb-gal">${orden.map((p, i) => {
    const wide = i === 0 || (i === n - 1 && (n - 1) % 2 === 1);
    return `<button type="button" class="cb-gal-ph ph${wide ? ' is-wide' : ''}" data-cb="${c.id}" data-k="${p.k}" aria-label="Ver la foto ${i + 1} de ${n} a pantalla completa">${img(p.url, wide ? 1200 : 700, { pos:'50% 22%' })}<span class="cb-gal-n tnum" aria-hidden="true">${dd(i + 1)}</span></button>`;
  }).join('')}</div>`; };
const parrafos = txt => String(txt || '').split(/\n\s*\n/).map(x => x.trim()).filter(Boolean);

register('/fototeca/cambios/([^/]+)/([^/]+)', 'fototeca', (tid, gid) => {
  const t = tiempoById(tid); if (!t) return null;
  const list = ordenados(t), i = list.findIndex(c => galSlug(c) === gid), c = list[i]; if (!c) return null;
  const { pre, n } = nombres(c), prev = list[i - 1], next = list[i + 1], txt = parrafos(c.texto);
  const sede = c.herm && c.herm.h.sede, N = c.photos.length;
  const nav = (x, dir) => x ? `<button type="button" class="cb-nx is-${dir}" data-go="${galUrl(x)}">
      <span class="cb-nx-ph ph">${img(fuera(x), 500, { pos:x.encuadre || '50% 30%' })}</span>
      <span class="cb-nx-t"><small>${dir === 'prev' ? `${icon('chevL', 14)} Anterior` : `Siguiente ${icon('chevR', 14)}`}</small><b>${esc(nombres(x).n)}</b><em>${esc(x.hermandad)}</em></span></button>` : '';
  const story = c.cita || txt.length ? `
    <section class="cb-g-story${txt.length > 1 ? ' is-long' : ''}">
      <h2 class="cb-g-h"><span>El cambio</span></h2>
      ${c.cita ? `<blockquote class="cb-g-cita"><span aria-hidden="true">“</span>${esc(c.cita)}</blockquote>` : ''}
      ${txt.length ? `<div class="cb-g-txt"><p class="is-first">${esc(txt[0])}</p>${txt.length > 1 ? `<div class="cb-g-more">${txt.slice(1).map(p => `<p>${esc(p)}</p>`).join('')}</div>
        <button type="button" class="cb-g-read" aria-expanded="false"><span>Seguir leyendo</span>${icon('chevD', 16)}</button>` : ''}</div>` : ''}
    </section>` : '';
  const content = `
    <header class="hf-hero cb-hero cb-g-hero">
      <div class="hf-media ph">${img(c.portada || c.photos[0].url, 1400, { eager:true, ws:[640, 1000, 1400], sizes:'100vw', pos:c.portadaPos || '50% 20%', alt:esc(c.virgen) })}</div>
      <span class="hf-shade"></span>
    </header>

    <section class="cb-g-head">
      <p class="cb-g-over">Cambios <i aria-hidden="true"></i> ${esc(t.periodo)} ${t.anio}</p>
      ${pre ? `<p class="cb-g-pre">${esc(pre)}</p>` : ''}
      <h1 class="cb-g-name">${esc(n)}</h1>
      <p class="cb-g-herm">${esc(c.hermandad)}</p>
      <div class="cb-g-chips">
        ${sede ? `<span>${icon('church', 15)}${esc(sede)}</span>` : ''}
        <span>${icon('fototeca', 15)}<b class="tnum">${N}</b> ${N === 1 ? 'fotografía' : 'fotografías'}</span>
      </div>
    </section>

    <section class="cb-g-photos">
      <h2 class="cb-g-h"><span>Fotografías</span><small>Toca una para verla en grande</small></h2>
      ${galGrid(c)}
      ${c.foto ? `<p class="cb-g-credit">Fotografías: ${esc(c.foto)}</p>` : ''}
    </section>
    ${story}
    <section class="cb-g-end">
      ${c.herm ? `<button type="button" class="cb-g-herm-b" data-go="/hermandades/${c.herm.id}">
        <span class="cb-g-herm-i">${icon('hermandades', 22)}</span>
        <span class="cb-g-herm-t"><small>Su hermandad</small><b>${esc(c.hermandad)}</b>${sede ? `<em>${esc(sede)}</em>` : ''}</span>
        ${icon('chevR', 18)}</button>` : ''}
      ${prev || next ? `<h2 class="cb-g-h"><span>Más de ${esc(t.periodo)}</span></h2><div class="cb-nx-row${prev && next ? '' : ' is-one'}">${nav(prev, 'prev')}${nav(next, 'next')}</div>` : ''}
      <div class="hf-pad"><button type="button" class="btn btn-gray btn-wide" data-go="/fototeca/cambios/${t.id}">${icon('fototeca', 20)} ${todo(t)} ${esc(t.periodo)} ${t.anio}</button></div>
    </section>`;
  return screen({ title:n, navTitle:n, large:false, grouped:true, clearNav:true, content, setup: s => {
    heroScreen(s, t); s.el.classList.add('cb-g-screen');
    const rb = $('.cb-g-read', s.el);
    if (rb) rb.addEventListener('click', () => { const st = rb.closest('.cb-g-story'), on = !st.classList.contains('is-open');
      st.classList.toggle('is-open', on); rb.setAttribute('aria-expanded', on); rb.querySelector('span').textContent = on ? 'Leer menos' : 'Seguir leyendo'; });
  } });
});

/* Toque en una foto, tarjeta o casilla: visor con las fotos de esa imagen en ese tiempo */
function wireCambios(root){
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-cb]'); if (!b) return;
    const c = byId(b.dataset.cb); if (!c) return;
    openViewer(c.photos, +b.dataset.k || 0, b);
  });
}

Object.assign(__exports, { tiempoActual, cambiosHerm, cambiosWidget, cambiosFeature, wireCambios });
});
__def("js/screens/reportajes.js", function(__exports){
/* =====================================================================
   Reportajes: la biblioteca de SS Ciudad Real
   Datos en data/data.js: REPORTAJES (uno por libro; el primero es el destacado).
   · Hoy: tarjeta de acceso (reportajesFeature), que lleva a /reportajes.
   · /reportajes: la biblioteca. Cada libro, de pie en su balda.
   · /reportajes/<libro>: el libro vivo (js/screens/libro.js), a pantalla completa y por encima de todo.
   ===================================================================== */
const { esc, $, icon } = __req("js/util.js");
const { screen, register, back, navigate } = __req("js/router.js");
const { abrirLibro } = __req("js/screens/libro.js");
const { sanPedroCard } = __req("js/screens/sanpedro.js");

const LISTA = typeof REPORTAJES !== 'undefined' ? REPORTAJES : [];
const porId = id => LISTA.find(r => r.id === id);
const libro = (r, cls = '') => `<span class="rp-book ${cls}"><span class="rp-book-in"><img src="${r.portada}" srcset="${r.portada.replace(/(\.\w+)$/, '-640$1')} 640w, ${r.portada} 1000w" sizes="(min-width:900px) 340px, 62vw" alt="Portada de «${esc(r.titulo)}»" width="1000" height="1414" decoding="async" draggable="false"></span></span>`;

/* ---------- Hoy: tarjeta de acceso a la biblioteca ---------- */
function reportajesFeature(){
  const r = LISTA[0]; if (!r) return '';
  return `<button type="button" class="rpf" data-go="/reportajes" style="--rp:${r.color}" aria-label="Reportajes: ${esc(r.titulo)}">
    ${libro(r)}
    <span class="rpf-tx"><b>${esc(r.titulo)}</b><em>${esc(r.gancho)}</em><span class="rpf-cta">Ir a la biblioteca${icon('chevR', 15)}</span></span></button>`;
}

/* ---------- /reportajes: la biblioteca ---------- */
const seguir = id => { let m = null; try { m = JSON.parse(localStorage.getItem('sscr-libro-' + id)); } catch (e) {} return m && m.c > 0 ? (m.c < 99 ? `Seguir por el capítulo ${m.c}` : 'Seguir leyendo') : 'Abrir el libro'; };
register('/reportajes', 'hoy', () => {
  const [r, ...resto] = LISTA, ir = x => `/reportajes/${x.id}`;
  const content = !r ? `<div class="empty"><h3>Reportajes en preparación</h3></div>` : `
    <p class="rp-lead">Historias de la Semana Santa de Ciudad Real para leer con calma.</p>
    <section class="rp-top" style="--rp:${r.color}">
      <button type="button" class="rp-shelf" data-libro="${r.id}" aria-label="Abrir «${esc(r.titulo)}»">${libro(r, 'is-big')}<span class="rp-balda" aria-hidden="true"></span></button>
      <div class="rp-info">
        <h2>${esc(r.titulo)}</h2>
        <p class="rp-sub">${esc(r.subtitulo)}</p>
        <p class="rp-desc">${esc(r.texto)}</p>
        <p class="rp-meta tnum">${r.datos.map(esc).join('<i aria-hidden="true"></i>')}</p>
        <button type="button" class="btn btn-filled rp-open" data-libro="${r.id}" data-abrir>Abrir el libro</button>
      </div>
    </section>
    <section class="rp-sp">${sanPedroCard()}</section>
    ${resto.length ? `<section class="rp-row">${resto.map(x => `<button type="button" class="rp-it" data-libro="${x.id}">${libro(x)}<span class="rp-balda" aria-hidden="true"></span><b>${esc(x.titulo)}</b><small>${esc(x.subtitulo)}</small></button>`).join('')}</section>` : ''}
    <p class="rp-foot">Los próximos reportajes también estarán aquí.</p>`;
  return screen({ title:'Reportajes', grouped:true, content, onShow: s => { const b = $('[data-abrir]', s.el); if (b) b.textContent = seguir(r.id); }, setup: s => {
    s.el.classList.add('rp-screen');
    s.el.addEventListener('click', e => { const b = e.target.closest('[data-libro]'); if (b) navigate(ir({ id:b.dataset.libro })); });
  } });
});

/* ---------- /reportajes/<libro>: el libro ---------- */
let abierto = null;
// Con enlace directo al libro no hay biblioteca detrás: se abre al salir
const salir = () => document.querySelector('.rp-screen') ? back() : navigate('/reportajes', { replace:true });
const lector = cerrar => id => {
  const r = porId(id); if (!r) return null;
  return screen({ title:r.titulo, noNav:true, large:false, content:'', onShow: s => { if (!abierto) abierto = abrirLibro(r, cerrar); s.el.classList.add('rp-under'); },
    onDestroy: () => { if (abierto) { abierto.cerrar(); abierto = null; } const b = $('.rp-screen [data-abrir]'); if (b) b.textContent = seguir(r.id); } });
};
register('/reportajes/([^/]+)', 'hoy', lector(salir));
register('/noticias/reportaje/([^/]+)', 'noticias', lector(back));   // abierto desde Noticias: al cerrar se vuelve allí
Object.assign(__exports, { reportajesFeature });
});
__def("js/screens/libro.js", function(__exports){
/* =====================================================================
   Libro vivo: un libro de la biblioteca que se lee bajando
   Datos en libros/<id>/libro.pag (los genera _build/vivo.py con el mismo contenido que el PDF) y fotos en libros/<id>/i.
   · Portada: el libro se abre con el desplazamiento y su página pasa a ser la pantalla.
   · Cada capítulo empieza con una escena en WebGL: la fotografía original pasa a color mientras se baja, y tiene
     relieve (mapa de profundidad): se mueve con el ratón, con el desplazamiento o sola en el móvil.
   · Fotos fijas al lado del texto, tiras que corren de lado, comparador, plano que se toca, líneas de tiempo, cifras…
   · Todo se adapta: una columna en el móvil, dos en el ordenador. Con «reducir movimiento» se queda quieto y legible.
   · Las fotos viajan codificadas (.pag) y no se pueden arrastrar, guardar ni imprimir (una captura no se puede impedir).
   ===================================================================== */
const { h, esc, $, $$, icon } = __req("js/util.js");
const { clamp } = __req("js/spring.js");
const { prefs } = __req("js/settings.js");

const CLAVE = [83, 83, 67, 105, 117, 100, 97, 100, 82, 101, 97, 108, 49, 56, 53];
async function bytes(url){
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  for (let i = 0; i < b.length; i++) b[i] ^= CLAVE[i % 15] ^ (i * 31 & 255);
  return b;
}
const lerp = (a, b, t) => a + (b - a) * t;
const sua = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const palabras = t => t.split(' ').map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ');
const luces = t => t.replace(/<[^>]+>/g, '').split(' ').map(w => `<span class="lz">${esc(w)}</span>`).join(' ');

/* ---------- Escena con relieve (WebGL) ---------- */
const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D A,B,Z;uniform vec2 esc,des,mov,res;uniform float col,t,zoom,polvo,bn;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 s=vec2(v.x,1.-v.y);vec2 u=(s-.5)/zoom+.5;u=u*esc+des;vec2 q=u;for(int i=0;i<5;i++){float d=texture2D(Z,q).r;q=u+mov*(d-.42);}
q=clamp(q,.002,.998);vec3 c=texture2D(B,q).rgb;vec3 n=bn>.5?texture2D(A,q).rgb:mix(vec3(.16,.05,.1),vec3(.97,.9,.95),dot(c,vec3(.3,.59,.11)));
float r=distance((s-vec2(.5,.36))*vec2(res.x/res.y,1.),vec2(0.));float e=r*.72+ns(s*vec2(res.x/res.y,1.)*5.)*.16+ns(s*18.)*.03;float k=col*1.45;float m=smoothstep(k-.07,k+.01,e);
vec3 o=mix(c,n,m);float borde=smoothstep(.075,0.,abs(e-k+.02))*step(.004,col)*step(col,.985);o+=borde*vec3(.52,.34,.2)*.75;
if(polvo>0.){float a=0.;for(int j=0;j<3;j++){float f=float(j);vec2 g=s*vec2(res.x/res.y,1.)*(5.+f*4.)+vec2(sin(t*.11+f)*.6+mov.x*(6.+f*9.),-t*(.05+f*.03)+mov.y*(6.+f*9.));vec2 i=floor(g),w=fract(g)-.5;float x=h2(i+f*7.);vec2 p=vec2(h2(i+3.1),h2(i+8.7))-.5;float l=length(w-p*.7);a+=smoothstep(.055-.01*f,0.,l)*step(.72,x)*(.4+.6*sin(t*(.4+x)+x*40.));}
o+=max(a,0.)*polvo*vec3(1.,.9,.74)*(.35+.65*smoothstep(1.1,.1,r));}
gl_FragColor=vec4(o,1.);}`;
function gl_(cv){
  const g = cv.getContext('webgl', { alpha:false, antialias:false, powerPreference:'low-power' }); if (!g) return null;
  const sh = (ty, s) => { const x = g.createShader(ty); g.shaderSource(x, s); g.compileShader(x); return x; };
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) return null;
  g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const U = {}; ['A', 'B', 'Z', 'esc', 'des', 'mov', 'res', 'col', 't', 'zoom', 'polvo', 'bn'].forEach(n => { U[n] = g.getUniformLocation(p, n); });
  const tex = (i, im) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); };
  return { g, U, tex };
}

function abrirLibro(r, salir){
  const base = document.baseURI.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + `libros/${r.id}/`;
  const quieto = prefs.motionOff || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fino = matchMedia('(hover:hover) and (pointer:fine)').matches;
  let vivo = true, B = null, cap = -1, urls = new Map(), yendo = false;
  const L = h(`<div class="lv${quieto ? ' is-quieto' : ''}" role="dialog" aria-modal="true" aria-label="${esc(r.titulo)}" style="--f:url('${base}f/nw.woff2')">
    <div class="lv-sc" tabindex="-1"><div class="lv-in"></div></div>
    <header class="lv-bar"><button type="button" class="lv-b" data-lv="salir" aria-label="Volver a la biblioteca">${icon('chevL', 22)}</button>
      <button type="button" class="lv-tt" data-lv="indice"><span></span></button>
      <button type="button" class="lv-b" data-lv="indice" aria-label="Índice" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button><i class="lv-pr" aria-hidden="true"></i></header>
    <aside class="lv-ix" aria-label="Índice" inert></aside>
    <div class="lv-tel" aria-hidden="true"><b></b><span></span></div>
    <p class="lv-car" role="status">Abriendo el libro…</p>
  </div>`);
  const sc = $('.lv-sc', L), inn = $('.lv-in', L), ix = $('.lv-ix', L), tel = $('.lv-tel', L), bar = $('.lv-bar', L);
  document.body.appendChild(L); document.documentElement.classList.add('lb-open');
  requestAnimationFrame(() => requestAnimationFrame(() => L.classList.add('is-on')));

  /* ---------- Fotos ---------- */
  const url = n => { if (!urls.has(n)) urls.set(n, bytes(`${base}i/${n}.pag`).then(b => URL.createObjectURL(new Blob([b], { type:'image/webp' })))); return urls.get(n); };
  const bmp = async n => { const im = new Image(); im.src = await url(n); await im.decode(); return im; };
  const foto = (k, cls = '', cap_ = true) => { const f = B.fotos[k]; if (!f) return ''; const at = `width="${f.w}" height="${f.h}"`;
    return `<figure class="ft ${cls}" style="--ar:${(f.w / f.h).toFixed(4)}"><button type="button" class="ft-b" data-ver="${k}" aria-label="Ampliar: ${esc(f.t.replace(/<[^>]+>/g, ''))}"><img data-f="${k}" ${at} alt="${esc(f.t.replace(/<[^>]+>/g, ''))}" draggable="false"></button>${cap_ ? `<figcaption><b>${f.n}</b>${f.t}</figcaption>` : ''}</figure>`; };
  const cargaImg = im => { const k = im.dataset.f; if (!k || im.dataset.ok) return; im.dataset.ok = 1; const w = im.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1);
    url(k + (w > 820 ? '-l' : '-s')).then(u => { im.src = u; return im.decode().catch(() => {}); }).then(() => im.classList.add('ok')).catch(() => { im.dataset.ok = ''; }); };

  /* ---------- Escenas ---------- */
  const escenas = new Map(); let raton = [0, 0], suave = [0, 0];
  const escena = (o, pos, extra = '') => `<div class="es" data-es="${o.k}" data-bn="${o.bn}" data-ar="${o.w / o.h}" data-pos="${pos}" style="background:${o.c}"><canvas></canvas>${extra}</div>`;
  async function monta(el){
    if (escenas.has(el)) return; const E = { el, col:0, t0:performance.now(), listo:false }; escenas.set(el, E);
    try {
      const k = el.dataset.es, bn = el.dataset.bn === '1', cv = $('canvas', el), [c, z, n] = await Promise.all([bmp(k + '-z'), bmp(k + '-d'), bn ? bmp(k + '-n') : null]);
      if (!vivo || !el.isConnected || !escenas.has(el)) return;
      const G = quieto ? null : gl_(cv);
      if (!G) { const im = new Image(); im.src = c.src; im.className = 'es-im'; im.alt = ''; im.style.objectPosition = el.dataset.pos; cv.replaceWith(im); el.classList.add('ok'); escenas.delete(el); return; }
      G.tex(0, n || c); G.tex(1, c); G.tex(2, z); const { g, U } = G; g.uniform1i(U.A, 0); g.uniform1i(U.B, 1); g.uniform1i(U.Z, 2); g.uniform1f(U.bn, bn ? 1 : 0);
      Object.assign(E, { G, cv, ar:c.naturalWidth / c.naturalHeight, listo:true }); el.classList.add('ok'); arranca();
    } catch (e) { escenas.delete(el); el.classList.add('fallo'); }
  }
  function desmonta(el){ const E = escenas.get(el); if (!E) return; escenas.delete(el); if (E.G) { const x = E.G.g.getExtension('WEBGL_lose_context'); x && x.loseContext(); const n = document.createElement('canvas'); E.cv.replaceWith(n); el.classList.remove('ok'); } }
  let raf = 0;
  function pinta(now){
    raf = 0; if (!vivo || document.hidden) return; let hay = false;
    suave[0] = lerp(suave[0], raton[0], .06); suave[1] = lerp(suave[1], raton[1], .06);
    for (const E of escenas.values()) { if (!E.listo) continue; const q = E.el.getBoundingClientRect(); if (q.bottom < -40 || q.top > innerHeight + 40) continue; hay = true;
      const { g, U } = E.G, d = Math.min(q.width > 900 ? 1.25 : 1.6, devicePixelRatio || 1), W = Math.round(E.el.clientWidth * d), H = Math.round(E.el.clientHeight * d);
      if (E.cv.width !== W || E.cv.height !== H) { E.cv.width = W; E.cv.height = H; g.viewport(0, 0, W, H); }
      const t = (now - E.t0) / 1000, a = W / H, [px, py] = E.el.dataset.pos.split(' ').map(x => parseFloat(x) / 100), ex = a > E.ar ? 1 : a / E.ar, ey = a > E.ar ? E.ar / a : 1;
      const pr = clamp((innerHeight - q.top) / (innerHeight + q.height), 0, 1), mx = fino ? suave[0] * .034 : Math.sin(t * .42) * .02, my = fino ? suave[1] * .02 : Math.cos(t * .31) * .008;
      E.col = lerp(E.col, E.meta ?? 0, .12);
      g.uniform2f(U.esc, ex, ey); g.uniform2f(U.des, (1 - ex) * px, (1 - ey) * py); g.uniform2f(U.mov, mx, my + (pr - .5) * .05); g.uniform2f(U.res, W, H);
      g.uniform1f(U.col, E.col); g.uniform1f(U.t, t); g.uniform1f(U.zoom, 1.07 + (E.z || 0) + Math.min(.03, t * .003)); g.uniform1f(U.polvo, E.el.dataset.polvo ? +E.el.dataset.polvo : .5);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    if (hay) arranca();
  }
  const arranca = () => { if (!raf && vivo) raf = requestAnimationFrame(pinta); };
  document.addEventListener('visibilitychange', arranca);
  if (fino) L.addEventListener('pointermove', e => { raton = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });

  /* ---------- Piezas ---------- */
  const P = {
    t: b => `<div class="tx${b[2] ? ' capi' : ''}">${b[1].map(p => `<p>${p}</p>`).join('')}</div>`,
    h: b => `<h2 class="h2 pal">${palabras(esc(b[1]))}</h2>`,
    cita: b => `<p class="cita" data-an="luz">${luces(b[1])}</p>`,
    dato: b => `<dl class="dato">${b[1].map(([a, t]) => `<div class="sube"><dd data-n="${esc(a)}">${a}</dd><dt>${t}</dt></div>`).join('')}</dl>`,
    linea: b => `<ol class="ln" data-an="linea" style="--n:${b[1].length}">${b[1].map(([a, t]) => `<li class="${a === '1936' ? 'no' : ''}"><b>${a}</b><span>${t}</span></li>`).join('')}</ol>`,
    caja: b => `<aside class="caja sube${b[3] ? ' clara' : ''}"><h3>${b[1]}</h3>${b[2].map(p => `<p>${p}</p>`).join('')}</aside>`,
    tabla: b => `<div class="tb" role="table"><div class="tb-r tb-h" role="row">${b[1].map(x => `<span role="columnheader">${x}</span>`).join('')}</div>${b[2].map(f => `<div class="tb-r sube" role="row">${f.map((x, i) => `<span role="cell" data-c="${esc(b[1][i])}">${x}</span>`).join('')}</div>`).join('')}</div>`,
    plano: b => `<div class="pl"><p class="pl-a">Toca un número para ver qué había allí.</p><div class="pl-s">${b[1]}</div><div class="pl-l">${b[2].map(([n, t]) => `<button type="button" data-pl="${n}"><b>${n}</b>${t}</button>`).join('')}</div><div class="pl-f"></div></div>`,
    antig: () => barras('', [['Vera Cruz', [[1562, 1690, 'o']], '1562'], ['Soledad', [[1565, 1735, 'p']], '1565'], ['Santo Crucifijo, hoy Cristo del Perdón', [[1599, 1735, 'p']], '1599']], 1550, 1735, [1550, 1600, 1650, 1700], [['o', 'Extinguida a finales del XVII'], ['p', 'Sigue viva']]),
    sedes: () => barras('Dónde ha tenido su sede cada hermandad', [['Soledad', [[1565, 1907, 'o'], [1907, 1916, 's'], [1916, 2026, 'p']]], ['Cristo del Perdón', [[1599, 2026, 'p']]], ['Jesús Caído', [[1605, 2026, 'p']]], ['Huerto', [[1688, 2026, 'p']]], ['Nazareno', [[1725, 1836, 'o'], [1836, 2026, 'p']]], ['Dolores', [[1845, 1936, 'p']]], ['Coronación', [[1926, 1936, 'p']]], ['Silencio', [[1942, 2026, 'p']]], ['Encuentro', [[1945, 2026, 'p']]], ['Misericordia', [[1985, 2026, 'p']]]], 1560, 2026, [1600, 1700, 1800, 1900, 2000], [['o', 'Convento o ermita'], ['s', 'San Juan de Dios'], ['p', 'San Pedro']]),
    tiempo: () => barras('La Pasionaria en el tiempo', [['Cristo del Perdón y de las Aguas', [[1599, 2026, 'o']], '1599', [1905, 1943]], ['Jesús Caído', [[1605, 2026, 'o']], '1605', [1912, 1943]], ['Oración en el Huerto', [[1688, 2026, 'o']], '1688', [1911, 1946]], ['Niño Jesús', [[1917, 1972, 's']], '1917', [1945]], ['Coronación de Espinas', [[1926, 1936, 's']], '1926'], ['El Encuentro', [[1945, 2026, 'o']], '1945', [1946]], ['La Misericordia', [[1985, 2026, 'o']], '1985', [1990]]], 1590, 2026, [1600, 1700, 1800, 1900, 2000], [['c', 'Llega una imagen nueva'], ['r', '1936']], 'Las cinco cofradías que forman hoy la Pasionaria nacieron con casi cuatro siglos de diferencia. Cada barra indica los años de vida de la hermandad o de su paso.', 1936)
  };
  function barras(ti, filas, a0, a1, ejes, ley, tx = '', raya = 0){
    const X = a => ((a - a0) / (a1 - a0) * 100).toFixed(2) + '%';
    return `<div class="br" data-an="ver">${ti ? `<h2 class="h2 pal">${palabras(ti)}</h2>` : ''}${tx ? `<p class="br-tx">${tx}</p>` : ''}<p class="br-ley">${ley.map(([c, t]) => `<span class="k-${c}">${t}</span>`).join('')}</p>
      <div class="br-g"><div class="br-ej" aria-hidden="true">${ejes.map(e => `<i style="left:${X(e)}"><b>${e}</b></i>`).join('')}${raya ? `<u style="left:${X(raya)}"></u>` : ''}</div>${filas.map(([n, g, d = '', ps = []], i) => `<div class="br-f" style="--i:${i}"><p>${n}${d ? ` <small>${d}</small>` : ''}</p><div>${g.map(([a, b, c]) => `<span class="k-${c}" style="left:${X(a)};width:calc(${X(b)} - ${X(a)})"></span>`).join('')}${ps.map(p => `<em style="left:${X(p)}" title="${p}"></em>`).join('')}</div></div>`).join('')}</div></div>`;
  }
  const pieza = b => P[b[0]] ? P[b[0]](b) : '';
  const tira = f => `<section class="ti" data-an="tira"><div class="ti-p"><div class="ti-c">${f.map(k => foto(k)).join('')}</div></div></section>`;
  const PAR = { d_grabado:['El grabado', 'La recreación', 'el grabado'], corona_2:['La fotografía de prensa', 'La recreación con IA', 'la fotografía'] };
  const compara = (a, b) => `<section class="cp an"><div class="cp-m" style="--ar:${(B.fotos[a].w / B.fotos[a].h).toFixed(3)}"><img data-f="${b}" alt="${esc(B.fotos[b].t)}" draggable="false"><div class="cp-a"><img data-f="${a}" alt="${esc(B.fotos[a].t)}" draggable="false"></div><input type="range" min="0" max="100" value="50" aria-label="Comparar ${PAR[a][2]} con la recreación"><i aria-hidden="true"></i></div><p class="cp-t"><span>${PAR[a][0]}</span><span>${PAR[a][1]}</span></p>${a === 'corona_2' ? `<p class="cp-n">${B.fotos[b].t}</p>` : ''}</section>`;
  let lado = 0;
  function fila(b){
    const T = b.t.map(pieza).join(''), E = b.e, f = b.f, dentro = E.filter(e => e[0] === 'cita'), fuera = E.filter(e => e[0] !== 'cita'); let x = '';
    if (T && f.length && f.length <= 2 && !PAR[f[0]]) { lado++; x = `<section class="la${lado % 2 ? '' : ' inv'}"><div class="la-t">${T}${dentro.map(pieza).join('')}</div><div class="la-f n${f.length}">${f.map(k => foto(k, 'rev')).join('')}</div></section>`; }
    else {
      if (T) { const i = b.t.findIndex(z => z[0] === 'h'), una = b.t.filter(z => z[0] === 'h').length === 1 && i === 0; x += una ? `<section class="so"><div class="so-h">${pieza(b.t[0])}</div><div class="so-t">${b.t.slice(1).map(pieza).join('')}</div></section>` : `<section class="so una"><div class="so-t">${T}</div></section>`; }
      if (PAR[f[0]]) x += compara(f[0], f[1]);
      else if (f.length === 1) x += `<section class="gr" data-an="crece">${foto(f[0])}</section>`;
      else if (f.length === 2) x += `<section class="du">${f.map(k => foto(k, 'rev')).join('')}</section>`;
      else if (f.length) x += tira(f);
      x += dentro.map(e => `<section class="ex ex-cita">${pieza(e)}</section>`).join('');
    }
    return x + (fuera.length ? `<section class="ex ex-${fuera.map(e => e[0]).join('-')} n${fuera.length}">${fuera.map(pieza).join('')}</section>` : '');
  }
  const nota = o => o.k === 'recreacion' ? ['El grabado original', 'Recreación con inteligencia artificial'] : o.k === 'c_corona_2' ? ['La fotografía de prensa', 'Recreación con inteligencia artificial'] : o.k === 'misericordia_3' ? ['Primera salida, 13 de abril de 1990. Foto Mena', 'Primera salida, 13 de abril de 1990. Foto Mena'] : o.k.startsWith('c_') ? ['La fotografía original', 'Con el color añadido por SS Ciudad Real con IA'] : ['', ''];
  const pildora = o => { const [a, b] = nota(o); return a ? `<p class="es-n"><span>${a}</span><span>${b}</span></p>` : ''; };
  const sang = b => `<section class="sg ${b.op.w > b.op.h ? 'h' : 'v'}" data-an="sang"><div class="sg-p">${escena(b.op, b.pos, '')}<div class="sg-v"></div><div class="sg-t"><h2 class="pal">${palabras(esc(b.t))}</h2><p>${esc(b.s)}</p>${pildora(b.op)}${b.op.o ? `<button type="button" class="lv-ver" data-ver="${b.op.o}">${nota(b.op)[0] ? 'Ver la foto original' : 'Ver la foto entera'}</button>` : ''}</div></div></section>`;
  const equis = b => `<section class="xx" data-an="equis"><div class="xx-p">${escena(b.op, b.pos)}<div class="xx-v"></div><h2>${esc(b.t)}</h2><p>${esc(b.s)}</p></div></section>`;

  /* ---------- Capítulos ---------- */
  const total = () => B.caps.length;
  function portada(){
    const f = B.fin;
    return `<section class="pt" data-an="portada"><div class="pt-p"><div class="pt-l"><div class="pt-h"><p>${f.intro[0].replace(/<[^>]+>/g, '')}</p></div><div class="pt-c"><img src="${r.portada}" alt="Portada de «${esc(r.titulo)}»" draggable="false"><i></i></div></div><p class="pt-baja">Baja para abrirlo</p></div></section>
      <section class="so una intro"><div class="so-t"><h2 class="h2 pal">${palabras('Antes de entrar')}</h2><div class="tx capi">${f.intro.map(p => `<p>${p}</p>`).join('')}</div></div></section>
      <section class="gr" data-an="crece">${foto('capillas_1')}</section>
      <section class="li"><h2 class="h2 pal">${palabras('Elige por dónde empezar')}</h2><div class="li-g">${B.caps.map(c => `<button type="button" class="li-c sube" data-cap="${c.n}"><span class="li-i"><img src="${base}m/c${c.n}.webp" alt="" loading="lazy" draggable="false"></span><b>${c.n}</b><strong>${esc(c.t)}</strong><small>${esc(c.tema)}</small></button>`).join('')}</div></section>`;
  }
  const apertura = c => { const v = c.op.w < c.op.h; return `<section class="ab ${v ? 'v' : 'h'}" data-an="abre"><div class="ab-p">${escena(c.op, c.pos)}<div class="ab-v"></div>
      <div class="ab-t"><p class="ab-n"><b>${c.n}</b><span>${esc(c.tema)}</span>${c.ano ? `<em data-n="${c.ano}">${c.ano}</em>` : ''}</p><h1 class="pal ya">${palabras(esc(c.t))}</h1></div><p class="ab-i" data-luz>${luces(c.intro)}</p>${pildora(c.op)}</div></section>`; };
  function siguiente(n){ const c = B.caps[n]; if (!c) return `<section class="sig fin"><button type="button" data-cap="99"><span><small>Para terminar</small><strong>Fechas, palabras y fuentes</strong></span></button></section>`;
    return `<section class="sig"><button type="button" data-cap="${c.n}"><img src="${base}m/c${c.n}.webp" alt="" loading="lazy" draggable="false"><span><small>Capítulo ${c.n}</small><strong>${esc(c.t)}</strong></span></button></section>`; }
  function final(){ const f = B.fin, tb = (id, t, x) => `<section class="fi" id="lv-${id}"><h2 class="h2 pal">${palabras(t)}</h2>${x}</section>`;
    return `<div class="fi-0"><nav class="fi-n">${[['crono', 'Cronología'], ['glos', 'Glosario'], ['preg', 'Lo que falta por saber'], ['des', 'Donde las fuentes no coinciden'], ['proc', 'Procedencia de las fotos'], ['bib', 'Bibliografía']].map(([a, b]) => `<button type="button" data-a="${a}">${b}</button>`).join('')}</nav></div>
      ${tb('crono', 'Cronología', `<ol class="cr" data-an="crono">${f.crono.map(([a, t]) => `<li class="${a.includes('1936') ? 'no' : ''}"><b>${a}</b><span>${t}</span></li>`).join('')}</ol>`)}
      ${tb('glos', 'Glosario', `<dl class="gl">${f.glos.map(([a, t]) => `<div class="sube"><dt>${a}</dt><dd>${t}.</dd></div>`).join('')}</dl>`)}
      ${tb('preg', 'Lo que falta por saber', `<dl class="gl pr">${f.preg.map(([a, t]) => `<div class="sube"><dt>${a}</dt><dd>${t}</dd></div>`).join('')}<div class="sube"><dt>¿Tienes una foto?</dt><dd>Si guardas alguna imagen antigua de San Pedro o de sus hermandades, SS Ciudad Real estará encantado de verla.</dd></div></dl>`)}
      ${tb('des', 'Donde las fuentes no coinciden', pieza(f.des))}
      ${tb('proc', 'Procedencia de las fotos', `<p class="br-tx">Los números corresponden a los que lleva cada imagen en su pie. Los derechos pertenecen a sus autores, archivos y propietarios. Antes de reproducir cualquiera de ellas hay que pedirles permiso.</p><dl class="gl">${f.proc.map(([o, k]) => `<div><dt>${o}.</dt><dd class="nums">${k.map(([n, q]) => `<button type="button" data-ver="${q}">${n}</button>`).join('')}</dd></div>`).join('')}</dl>`)}
      ${tb('bib', 'Bibliografía y fuentes', `<div class="bi">${f.bib.map(([t, l]) => `<h3>${t}</h3>${l.map(z => `<p>${z}</p>`).join('')}`).join('')}</div>`)}
      ${tb('leg', 'Sobre este libro', `<div class="bi"><p>Investigación, textos y edición: SS Ciudad Real. Diciembre de 2026.</p><p>Las fotografías en blanco y negro y varias postales se han igualado de tono, y algunas se han recortado ligeramente.</p><p>En la preparación de los textos y de esta página se han usado herramientas de inteligencia artificial. La imagen en color de la Virgen de los Dolores es una recreación hecha con esa tecnología.</p><p>Las imágenes a color que abren los capítulos parten de las fotografías originales. El color y el relieve se han añadido con inteligencia artificial, y el color es orientativo: de casi ninguna imagen perdida se conoce el real.</p></div>`)}
      <section class="sig fin"><button type="button" data-cap="0"><span><small>Has llegado al final</small><strong>Volver a la portada</strong></span></button></section>`; }

  /* ---------- Animación al bajar ---------- */
  let act = new Set(), io = null, ioA = null, ioE = null;
  const VH = () => sc.clientHeight;
  const an = {
    luz(el, q, H){ const w = el._w || (el._w = $$('.lz', el)), p = clamp((H * .88 - q.top) / (H * .5 + q.height * .6), 0, 1) * w.length; w.forEach((x, i) => { x.style.opacity = quieto ? 1 : lerp(.16, 1, clamp(p - i, 0, 1)); }); },
    linea(el, q, H){ el.style.setProperty('--p', quieto ? 1 : clamp((H * .82 - q.top) / (H * .34 + q.height * .8), 0, 1)); const l = el._l || (el._l = $$('li', el)), p = +el.style.getPropertyValue('--p'); l.forEach((x, i) => x.classList.toggle('on', p > (i + .15) / l.length)); },
    crono(el, q, H){ const p = quieto ? q.height : clamp(H * .62 - q.top, 0, q.height); el.style.setProperty('--h', p + 'px'); const l = el._l || (el._l = $$('li', el)); l.forEach(x => x.classList.toggle('on', x.offsetTop < p + 4)); },
    crece(el, q, H){ const f = $('.ft-b', el), p = quieto ? 1 : sua(0, 1, (H - q.top) / (H * .75)); f.style.transform = `scale(${lerp(.8, 1, p)})`; f.style.borderRadius = lerp(34, 4, p) + 'px'; },
    tira(el, q, H){ const c = el._c || (el._c = $('.ti-c', el)); if (!el._on) return; const p = clamp(-q.top / (q.height - H), 0, 1); c.style.transform = `translate3d(${-p * el._d}px,0,0)`; },
    ver(el, q, H){ if (q.top < H * .78) el.classList.add('on'); },
    abre(el, q, H){ const p = clamp(-q.top / (q.height - H), 0, 1), e = $('.es', el), E = escenas.get(e), a = quieto ? 1 : sua(.02, .52, p); if (E) { E.meta = a; E.z = p * .1; } el.style.setProperty('--a', quieto ? 1 : sua(.4, .55, p)); el.style.setProperty('--b', quieto ? 1 : sua(.5, .62, p)); el.classList.toggle('col', a > .5);
      const w = el._w || (el._w = $$('.ab-i .lz', el)), k = sua(.54, .86, p) * w.length; w.forEach((x, i) => { x.style.opacity = quieto ? 1 : lerp(.22, 1, clamp(k - i, 0, 1)); }); },
    sang(el, q, H){ const p = clamp(-q.top / (q.height - H), 0, 1), E = escenas.get($('.es', el)), a = quieto ? 1 : sua(.05, .7, p); if (E) { E.meta = a; E.z = (1 - p) * .1; } el.classList.toggle('col', a > .5); el.style.setProperty('--p', p); },
    equis(el, q, H){ const p = clamp((H - q.top) / (H + q.height), 0, 1), E = escenas.get($('.es', el)); if (E) { E.meta = 1; E.z = p * .18; } $('h2', el).style.transform = quieto ? '' : `translate3d(${lerp(14, -14, p)}%,0,0)`; },
    portada(el, q, H){ const p = quieto ? 0 : clamp(-q.top / (q.height - H), 0, 1), l = el._l || (el._l = $('.pt-l', el)), c = $('.pt-c', el), W = sc.clientWidth, w = l.offsetWidth, hh = l.offsetHeight;
      const a = sua(.04, .5, p), g = sua(.5, .92, p), k = lerp(1, Math.max(W / w, H / hh) * 1.12, g); c.style.transform = `rotateY(${-172 * a}deg)`; for (const x of c.children) x.style.opacity = 1 - sua(.42, .54, p);
      l.style.transform = `translate3d(${lerp(0, W > 820 ? w * .5 * a * (1 - g) : w * .18 * a * (1 - g), 1)}px,0,0) scale(${lerp(.97, 1, sua(0, .1, p)) * k})`; l.style.borderRadius = lerp(4, 0, g) + 'px'; $('.pt-h', el).style.opacity = 1 - sua(.52, .7, p); el.style.setProperty('--g', g); $('.pt-baja', el).style.opacity = 1 - sua(0, .08, p); }
  };
  let pend = 0;
  function tick(){ pend = 0; if (!vivo) return; const H = VH(); for (const el of act) { const f = an[el.dataset.an]; f && f(el, el.getBoundingClientRect(), H); }
    for (const im of vis) { const q = im.parentNode.getBoundingClientRect(); if (!quieto) im.style.transform = `translate3d(0,${((q.top + q.height / 2) / H - .5) * -5}%,0) scale(1.1)`; }
    const m = sc.scrollHeight - H, p = m > 0 ? sc.scrollTop / m : 0; bar.style.setProperty('--p', p); guarda(p); arranca(); }
  const pide = () => { if (!pend) pend = requestAnimationFrame(tick); };
  let vis = new Set(), gt = 0; const guarda = p => { clearTimeout(gt); gt = setTimeout(() => { if (cap >= 0) try { localStorage.setItem('sscr-libro-' + r.id, JSON.stringify({ c:cap, p:+p.toFixed(4) })); } catch (e) {} }, 300); };
  // La barra se esconde al bajar y solo vuelve si se sube con intención (no por un pequeño retroceso)
  let yA = 0, sube = 0; sc.addEventListener('scroll', () => { const y = sc.scrollTop, d = y - yA; yA = y; sube = d < 0 ? sube - d : 0;
    if (y < 80 || sube > 140) bar.classList.remove('ab'); else if (d > 0 && y > 160) bar.classList.add('ab'); pide(); }, { passive:true });
  function cuenta(el){
    if (el._c || quieto) return; el._c = 1; const s = el.dataset.n, m = s.match(/^(\d{1,3}(?:\.\d{3})+|\d+)/); if (!m || /^\d{1,2}\.\d{2}$/.test(s)) return;
    const v = +m[1].replace(/\./g, ''), an_ = !m[1].includes('.') && v > 1000 && v < 2100, a = an_ ? v - 60 : 0, t0 = performance.now(), D = 1300, pt = m[1].includes('.');
    const go = now => { const p = clamp((now - t0) / D, 0, 1), e = 1 - (1 - p) ** 4, x = Math.round(a + (v - a) * e); el.textContent = (pt ? x.toLocaleString('de-DE') : x) + s.slice(m[1].length); if (p < 1 && vivo) requestAnimationFrame(go); }; requestAnimationFrame(go);
  }
  function mideTiras(){ const movil = sc.clientWidth < 900 || quieto; $$('.ti', inn).forEach(el => { const c = $('.ti-c', el); el._on = !movil; el.classList.toggle('fija', !movil); c.style.transform = ''; if (!movil) { el._d = Math.max(0, c.scrollWidth - sc.clientWidth); el.style.height = VH() + el._d * 1.05 + 'px'; } else el.style.height = ''; }); }
  function conecta(){
    [io, ioA, ioE].forEach(o => o && o.disconnect()); act.clear(); vis.clear();
    io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const t = e.target; if (t.matches('img[data-f]')) { cargaImg(t); return; } t.classList.add('on'); if (t.matches('[data-n]')) cuenta(t); $$('[data-n]', t).forEach(cuenta); io.unobserve(t); }), { root:sc, rootMargin:'0px 0px -9% 0px', threshold:.01 });
    const lejos = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { cargaImg(e.target); lejos.unobserve(e.target); } }), { root:sc, rootMargin:'90% 60% 90% 60%' });
    ioA = new IntersectionObserver(es => { es.forEach(e => { const S = e.target.dataset.an ? act : vis; e.isIntersecting ? S.add(e.target) : S.delete(e.target); }); pide(); }, { root:sc, rootMargin:'12% 0px 12% 0px' });
    ioE = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? monta(e.target).then(pide) : desmonta(e.target)), { root:sc, rootMargin:'70% 0px 70% 0px' });
    $$('.pal,.sube,.rev,.an,.tx p,.ab-n em', inn).forEach(x => io.observe(x)); $$('[data-an]', inn).forEach(x => ioA.observe(x)); $$('.rev img', inn).forEach(x => ioA.observe(x)); $$('.es', inn).forEach(x => ioE.observe(x)); $$('img[data-f]', inn).forEach(x => lejos.observe(x));
    mideTiras(); pide(); const q = $('.pl', inn); q && plano(1, q);
  }
  const espera = ms => new Promise(f => setTimeout(f, ms));
  async function ve(n, p = 0, primera = false){
    if (yendo) return; yendo = true; indice(false); const c = B.caps[n - 1];
    if (!primera && !quieto) { $('b', tel).textContent = c ? c.n : ''; $('span', tel).textContent = c ? c.t : n === 0 ? r.titulo : 'Fechas, palabras y fuentes'; tel.className = 'lv-tel entra'; await espera(620); if (!vivo) return; }
    for (const el of [...escenas.keys()]) desmonta(el);
    urls.forEach(u => u.then(x => URL.revokeObjectURL(x)).catch(() => {})); urls = new Map(); lado = 0; cap = n;
    inn.innerHTML = n === 0 ? portada() : c ? apertura(c) + c.bl.map(b => b.k === 'sang' ? sang(b) : b.k === 'x' ? equis(b) : fila(b)).join('') + siguiente(n) : final();
    $('.lv-tt span', L).textContent = c ? c.t : n === 0 ? r.titulo : 'Fechas, palabras y fuentes'; bar.classList.remove('ab');
    $$('[data-cap]', ix).forEach(b => b.classList.toggle('on', +b.dataset.cap === n));
    sc.scrollTop = 0; conecta(); if (p > .004) { sc.scrollTop = p * (sc.scrollHeight - VH()); pide(); }
    if (!primera && !quieto) { await espera(260); tel.className = 'lv-tel sale'; await espera(640); tel.className = 'lv-tel'; }
    yendo = false; sc.focus({ preventScroll:true });
  }

  /* ---------- Índice ---------- */
  function indice(on){ on = on ?? !ix.classList.contains('on'); if (on === ix.classList.contains('on')) return; ix.classList.toggle('on', on); ix.inert = !on; $('.lv-b[aria-expanded]', L).setAttribute('aria-expanded', on); if (on) { const c = $('.on', $('.lv-ix-l', ix)); c && c.scrollIntoView({ block:'center' }); $('button', ix).focus({ preventScroll:true }); } }
  const pinIx = () => { ix.innerHTML = `<div class="lv-ix-h"><b>Índice</b><button type="button" class="lv-b" data-lv="indice" aria-label="Cerrar el índice">${icon('x', 20)}</button></div><div class="lv-ix-l"><button type="button" data-cap="0"><span><b>Portada</b></span></button>${B.caps.map(c => `<button type="button" data-cap="${c.n}"><i class="tnum">${c.n}</i><span><b>${esc(c.t)}</b><small>${esc(c.tema)}</small></span></button>`).join('')}<button type="button" data-cap="99"><span><b>Fechas, palabras y fuentes</b><small>Cronología, glosario y bibliografía</small></span></button></div>`; };

  /* ---------- Visor: ampliar una foto ---------- */
  let V = null;
  function ver(k){
    if (V) V.cierra(); const orden = [...new Set($$('.ft [data-ver]', inn).map(x => x.dataset.ver))]; if (!orden.includes(k)) orden.splice(0, orden.length, k);
    const o = h(`<div class="vf" role="dialog" aria-modal="true" aria-label="Fotografía ampliada"><div class="vf-s"><img alt="" draggable="false"></div><button type="button" class="lv-b vf-x" aria-label="Cerrar">${icon('x', 22)}</button><button type="button" class="lv-b vf-l" aria-label="Foto anterior">${icon('chevL', 26)}</button><button type="button" class="lv-b vf-r" aria-label="Foto siguiente">${icon('chevR', 26)}</button><p></p></div>`);
    const st = $('.vf-s', o), im = $('img', o), antes = document.activeElement; let i = orden.indexOf(k), z = 1, x = 0, y = 0;
    const pon = an_ => { im.style.transition = an_ && !quieto ? 'transform 280ms cubic-bezier(.23,1,.32,1)' : 'none'; const mx = Math.max(0, (im.offsetWidth * z - st.clientWidth) / 2), my = Math.max(0, (im.offsetHeight * z - st.clientHeight) / 2); x = clamp(x, -mx, mx); y = clamp(y, -my, my); im.style.transform = `translate3d(${x}px,${y}px,0) scale(${z})`; o.classList.toggle('zz', z > 1.01); };
    const a = async n => { i = (n + orden.length) % orden.length; const q = orden[i], f = B.fotos[q]; z = 1; x = y = 0; im.style.opacity = 0; $('p', o).innerHTML = `<b>${f.n}</b> ${f.t}`; $('.vf-l', o).hidden = $('.vf-r', o).hidden = orden.length < 2;
      const u = await url(q + '-l').catch(() => null); if (!V || orden[i] !== q || !u) return; im.src = u; im.alt = f.t.replace(/<[^>]+>/g, ''); await im.decode().catch(() => {}); const W = st.clientWidth, H = st.clientHeight, s = Math.min(W / f.w, H / f.h, 2.2); im.style.width = f.w * s + 'px'; im.style.height = f.h * s + 'px'; pon(); im.style.transition = 'opacity 260ms ease'; im.style.opacity = 1; };
    const zo = (nz, cx, cy, an_) => { const k2 = clamp(nz, 1, 6), f = k2 / z; x = cx - (cx - x) * f; y = cy - (cy - y) * f; z = k2; if (z === 1) x = y = 0; pon(an_); };
    const ce = e => { const q = st.getBoundingClientRect(); return [e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2]; };
    const Q = new Map(); let g = null, ul = 0;
    st.addEventListener('pointerdown', e => { Q.set(e.pointerId, ce(e)); try { st.setPointerCapture(e.pointerId); } catch (_) {} if (Q.size === 2) { const [p, q] = [...Q.values()]; g = { d:Math.hypot(p[0] - q[0], p[1] - q[1]), z }; } else g = { x0:ce(e)[0], y0:ce(e)[1], x, y, m:0 }; });
    st.addEventListener('pointermove', e => { if (!Q.has(e.pointerId) || !g) return; const c = ce(e); Q.set(e.pointerId, c); if (Q.size === 2 && g.d) { const [p, q] = [...Q.values()]; zo(g.z * Math.hypot(p[0] - q[0], p[1] - q[1]) / g.d, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); return; } if (g.d) return; const dx = c[0] - g.x0, dy = c[1] - g.y0; g.m = Math.max(g.m, Math.hypot(dx, dy)); g.dx = dx; g.dy = dy; if (z > 1) { x = g.x + dx; y = g.y + dy; pon(); } else { im.style.transition = 'none'; im.style.transform = `translate3d(${dx}px,${Math.max(0, dy)}px,0)`; } });
    const fin = e => { if (!Q.has(e.pointerId)) return; const c = Q.get(e.pointerId); Q.delete(e.pointerId); if (!g || g.d) { if (!Q.size) g = null; return; } const q = g; g = null; if (q.m < 8) { const t = performance.now(); if (t - ul < 300) { ul = 0; zo(z > 1 ? 1 : 2.6, c[0], c[1], true); } else { ul = t; if (e.target === st && z === 1) setTimeout(() => { if (ul === t) V && V.cierra(); }, 310); } return; }
      if (z > 1) return; if (Math.abs(q.dx) > 60 && Math.abs(q.dx) > Math.abs(q.dy) && orden.length > 1) a(i + (q.dx < 0 ? 1 : -1)); else if (q.dy > 110) V.cierra(); else pon(true); };
    st.addEventListener('pointerup', fin); st.addEventListener('pointercancel', fin);
    st.addEventListener('wheel', e => { e.preventDefault(); const c = ce(e); zo(z * Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 40 ? .012 : .0025)), c[0], c[1]); }, { passive:false });
    $('.vf-x', o).onclick = () => V.cierra(); $('.vf-l', o).onclick = () => a(i - 1); $('.vf-r', o).onclick = () => a(i + 1);
    L.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    V = { mueve: d => a(i + d), cierra(){ V = null; o.classList.remove('on'); setTimeout(() => o.remove(), 240); antes && antes.isConnected && antes.focus({ preventScroll:true }); }, menos(){ if (z > 1) { zo(1, 0, 0, true); return true; } return false; }, el:o };
    a(i); $('.vf-x', o).focus({ preventScroll:true });
  }

  /* ---------- Plano: qué había en cada número ---------- */
  const PLANO = { 1:'capillas_2', 2:'caido2_5', 3:'altar_3', 4:'milagrosa_2', 5:'perdon2_5', 6:'capillas_3', 7:'santos_1', 9:'soledad2_6', 10:'guia_3', 11:'silencio2_2' };
  function plano(n, root){ const o = $('.pl-f', root); $$('[data-pl]', root).forEach(b => b.classList.toggle('on', b.dataset.pl === String(n))); $$('circle', root).forEach((c, i) => c.classList.toggle('on', i + 1 === +n)); root.classList.add('eleg');
    const k = PLANO[n]; o.innerHTML = k && B.fotos[k] ? foto(k) : '<p class="pl-no">De este altar no hay foto en el libro.</p>'; const im = $('img', o); im && cargaImg(im); }

  /* ---------- Toques y teclado ---------- */
  L.addEventListener('click', e => {
    const c = e.target.closest('.pl circle, .pl text'); if (c) { const root = c.closest('.pl'), l = $$('circle', root); const n = c.tagName === 'circle' ? l.indexOf(c) + 1 : +c.textContent; if (n && n <= l.length) plano(n, root); return; }
    const b = e.target.closest('[data-lv],[data-cap],[data-ver],[data-pl],[data-a]'); if (!b) return; const d = b.dataset;
    if (d.lv === 'salir') salir(); else if (d.lv === 'indice') indice(); else if (d.cap !== undefined) { +d.cap === cap ? indice(false) : ve(+d.cap); } else if (d.ver) ver(d.ver); else if (d.pl) plano(d.pl, b.closest('.pl')); else if (d.a) $('#lv-' + d.a, inn).scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' });
  });
  L.addEventListener('input', e => { const m = e.target.closest('.cp-m'); if (m) m.style.setProperty('--x', e.target.value + '%'); });
  const tecla = e => {
    if ((e.ctrlKey || e.metaKey) && /^[ps]$/i.test(e.key)) { e.preventDefault(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); if (V) { V.menos() || V.cierra(); } else if (ix.classList.contains('on')) indice(false); else salir(); return; }
    if (V && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); V.mueve(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (e.key === 'Tab') { const root = V ? V.el : ix.classList.contains('on') ? ix : L, f = $$('button:not([disabled]):not([hidden]),input', root).filter(x => !x.closest('[inert]') && x.offsetParent !== null); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
  };
  document.addEventListener('keydown', tecla, true);
  for (const t of ['contextmenu', 'dragstart', 'copy']) L.addEventListener(t, e => e.preventDefault());
  let rz = 0, anW = innerWidth; const cambia = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (innerWidth !== anW) { anW = innerWidth; mideTiras(); } pide(); }); }; addEventListener('resize', cambia);

  (async () => {
    try {
      const [b] = await Promise.all([bytes(base + 'libro.pag'), Promise.all([['Libro Nw', 'nw', '200 800'], ['Libro Hk', 'hk', '100 900']].map(([n, f, w]) => { const x = new FontFace(n, `url(${base}f/${f}.woff2)`, { weight:w }); return x.load().then(y => document.fonts.add(y)).catch(() => {}); }))]);
      if (!vivo) return; B = JSON.parse(new TextDecoder().decode(b)); pinIx(); $('.lv-car', L).remove();
      let m = null; try { m = JSON.parse(localStorage.getItem('sscr-libro-' + r.id)); } catch (e) {}
      const c = m && (m.c <= total() || m.c === 99) ? m.c : 0; await ve(c || 0, m ? m.p : 0, true); L.classList.add('lista');
    } catch (e) { const p = $('.lv-car', L); if (p) p.innerHTML = 'No se ha podido abrir el libro. Comprueba la conexión y vuelve a entrar.'; }
  })();
  $('[data-lv=salir]', L).focus({ preventScroll:true });
  return { cerrar(){ vivo = false; cancelAnimationFrame(raf); cancelAnimationFrame(pend); [io, ioA, ioE].forEach(o => o && o.disconnect()); document.removeEventListener('keydown', tecla, true); document.removeEventListener('visibilitychange', arranca); removeEventListener('resize', cambia);
    document.documentElement.classList.remove('lb-open'); L.classList.remove('is-on'); L.style.pointerEvents = 'none'; for (const el of [...escenas.keys()]) if (quieto) desmonta(el);
    setTimeout(() => { for (const el of [...escenas.keys()]) desmonta(el); urls.forEach(u => u.then(x => URL.revokeObjectURL(x)).catch(() => {})); L.remove(); }, quieto ? 0 : 340); } };
}
Object.assign(__exports, { abrirLibro });
});
__def("js/screens/sanpedro.js", function(__exports){
/* =====================================================================
   San Pedro 1955: la iglesia en 3D
   · Hoy: portada de lanzamiento (sanPedroHero) entre las fechas de LANZAMIENTO; el resto del año, tarjeta (sanPedroCard).
   · Reportajes: la misma tarjeta, junto al libro.
   · /san-pedro: la simulación (carpeta san-pedro-3d), a pantalla completa y por encima de todo.
   ===================================================================== */
const { h, $, icon, TODAY } = __req("js/util.js");
const { screen, register, back } = __req("js/router.js");

const LANZAMIENTO = { desde:'2026-12-29', hasta:'2027-01-31' };
const SP_PORTADA = TODAY >= LANZAMIENTO.desde && TODAY <= LANZAMIENTO.hasta;
const I = 'img/san-pedro/';

// Móvil: la nave en vertical. Ordenador: la misma luz, en horizontal
const foto = (alt, carga) => `<picture class="sp-pic"><source media="(min-width:1024px)" srcset="${I}altar-h-1280.webp 1280w, ${I}altar-h.webp 1920w" sizes="(min-width:1024px) 85vw, 100vw" width="1920" height="1080"><img src="${I}altar-v.webp" srcset="${I}altar-v-720.webp 720w, ${I}altar-v.webp 1080w" sizes="100vw" alt="${alt}" width="1080" height="1920" ${carga} decoding="async"></picture>`;

const sanPedroHero = (perfil, fecha, cuentas) => `<header class="home-hero hx-hero is-sp">
      <div class="hh-photo">${foto('La nave de San Pedro hacia 1955, reconstruida en 3D, con el altar mayor encendido al fondo', 'fetchpriority="high"')}</div>
      ${perfil}
      <div class="hh-text">
        <p class="hh-over">${fecha}</p>
        <div class="hh-bot">
          <h1 class="hh-title">San Pedro <span>1955</span></h1>
          <p class="hh-quote">Vuelve a entrar en la iglesia que desapareció con la reforma.</p>
          <button type="button" class="sp-go" data-go="/san-pedro">Entrar en la iglesia${icon('chevR', 18)}</button>
          ${cuentas}
        </div>
      </div>
    </header>`;

const sanPedroCard = () => `<button type="button" class="spc" data-go="/san-pedro">
    ${foto('La nave de San Pedro hacia 1955, reconstruida en 3D', 'loading="lazy"')}
    <span class="spc-tx"><b>San Pedro, 1955</b><em>Recorre la iglesia en 3D, por fuera y por dentro, como era antes de la reforma.</em><span class="sp-go">Entrar en la iglesia${icon('chevR', 18)}</span></span></button>`;

/* ---------- La simulación ---------- */
let abierta = null;
const cierra = () => { if (abierta) { abierta.cerrar(); abierta = null; } };
function abrir(salir){
  const L = h(`<div class="sp3" role="dialog" aria-modal="true" aria-label="San Pedro 1955 en 3D">
    <i class="sp3-m" aria-hidden="true"></i><iframe title="San Pedro 1955 en 3D" allow="fullscreen; autoplay" allowfullscreen></iframe>
    <button type="button" class="sp3-x" aria-label="Volver a la web">${icon('chevL', 22)}</button></div>`);
  const f = $('iframe', L), m = $('.sp3-m', L);
  // Dentro de un marco, iPhone no da los márgenes seguros (muesca y barra inferior): se miden aquí y se le pasan
  const margen = () => { try { const c = getComputedStyle(m), r = f.contentDocument.documentElement.style; r.setProperty('--st', c.paddingTop); r.setProperty('--sb', c.paddingBottom); } catch (e) {} };
  const oye = e => { if (e.source !== f.contentWindow || e.origin !== location.origin || !e.data) return;
    if (e.data.sp3 === 'salir') salir(); if (e.data.sp3 === 'lista') { L.classList.add('is-ok'); margen(); f.contentWindow.focus(); } };
  addEventListener('message', oye); addEventListener('resize', margen); f.addEventListener('load', margen);
  $('.sp3-x', L).onclick = salir;
  document.body.appendChild(L); document.documentElement.classList.add('lb-open', 'sp3-open');
  f.src = document.baseURI.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + 'san-pedro-3d/';
  requestAnimationFrame(() => requestAnimationFrame(() => L.classList.add('is-on')));
  return { cerrar(){ try { f.contentWindow.__v.quieto = true; } catch (e) {}  // deja de dibujar ya
    removeEventListener('message', oye); removeEventListener('resize', margen); document.documentElement.classList.remove('lb-open', 'sp3-open'); L.classList.remove('is-on');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    setTimeout(() => { L.remove(); }, 320); } };   // al quitar el marco se libera toda la memoria del 3D
}
register('/san-pedro', 'hoy', () => screen({ title:'San Pedro 1955', noNav:true, large:false, content:'',
  onShow: () => { if (!abierta) abierta = abrir(() => { cierra(); back(); }); }, onDestroy: cierra }));
addEventListener('popstate', () => { if (!/\/san-pedro$/.test(location.pathname + location.hash)) cierra(); });
Object.assign(__exports, { SP_PORTADA, sanPedroHero, sanPedroCard });
});
__def("js/screens/hoy.js", function(__exports){
/* =====================================================================
   Hoy: la portada. Foto del día y, debajo, todo lo de la web en resumen:
   Agenda (cofrade / ensayos), Fototeca (Cambios del tiempo), Hermandades y Noticias.
   Fondo oscuro continuo, sin cortes: la foto funde con la página.
   ===================================================================== */
const { icon, esc, $, $$, img, MONTHS, WEEKDAYS, toISO, parseISO, cap, TODAY, nextSS, addDays, fmtNewsDate, timeOf, evDates, nextEvent, typeOf, typeName, hermsFor, easter, HERM_UNIQUE } = __req("js/util.js");
const { screen, register, navigate } = __req("js/router.js");
const { swap } = __req("js/motion.js");
const { openEvent } = __req("js/screens/evento.js");
const { profileBtn } = __req("js/screens/common.js");
const { nextCitas, TIPOS } = __req("js/screens/ensayos.js");
const { cambiosFeature } = __req("js/screens/cambios.js");
const { reportajesFeature } = __req("js/screens/reportajes.js");
const { SP_PORTADA, sanPedroHero, sanPedroCard } = __req("js/screens/sanpedro.js");

const now = () => new Date();
const dateOverline = () => { const d = now(); return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`.toUpperCase(); };
const day0 = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const daysTo = iso => Math.round((parseISO(iso) - day0()) / 864e5);
const inDays = iso => { const n = daysTo(iso); return n <= 0 ? 'Hoy' : n === 1 ? 'Mañana' : `En ${n} días`; };
const mon3 = iso => MONTHS[parseISO(iso).getMonth()].slice(0, 3);
const evPhoto = e => e.image || (hermsFor(e)[0] && hermsFor(e)[0].h.image);
const hermShort = h => String(h || '').replace(/^(Real |Muy |Ilustre |Antigua |Venerable |Pontificia )*(Hermandad|Cofradía)( y Cofradía)? (de la |de los |de las |del |de )?/, '').replace(/,.*$/, '');
const head = (over, title, aside = '') => `<header class="hx-head"><div><p class="hx-over">${over}</p><h2 class="hx-title">${title}</h2></div>${aside}</header>`;
const more = (go, txt) => `<button type="button" class="hx-more" data-go="${go}">${txt}${icon('chevR', 15)}</button>`;

/* Cuenta atrás al Domingo de Pasión */
function pasion(){ const { y, pascua } = nextSS(), meta = addDays(pascua, -14); meta.setHours(0, 0, 0, 0);
  return { y, meta, d: Math.max(0, daysTo(toISO(meta))), live: now() >= meta && now() <= addDays(pascua, 1) }; }

/* ---------- Agenda: cofrade ---------- */
function upcoming(){
  const seen = new Set();
  return nextEvent().filter(x => x.d >= TODAY && !(x.e.doneAt && Date.now() >= Date.parse(x.e.doneAt) && evDates(x.e).every(d => d <= TODAY)) && !seen.has(x.e.id) && seen.add(x.e.id));
}
const dateBox = iso => { const d = parseISO(iso); return `<span class="hx-date"><b class="tnum">${d.getDate()}</b><i>${mon3(iso)}</i></span>`; };
function cofradePanel(){
  const list = upcoming(), big = list.find(x => !x.e.quiet && evPhoto(x.e)) || list[0];
  if (!big) return `<p class="hx-empty">No hay actos publicados en los próximos días.</p>`;
  const rest = list.filter(x => x !== big).slice(0, 3), e = big.e, t = timeOf(e);
  const days = evDates(e).filter(d => d >= big.d), multi = days.length > 1;
  const when = multi ? `${days.map(x => parseISO(x).getDate()).join(', ').replace(/, (\d+)$/, ' y $1')} de ${MONTHS[parseISO(days[0]).getMonth()]}` : `${cap(WEEKDAYS[parseISO(big.d).getDay()])}, ${parseISO(big.d).getDate()} de ${MONTHS[parseISO(big.d).getMonth()]}`;
  return `<button type="button" class="hx-feat${e.cartel ? ' de-cartel' : ''}" data-ev="${e.id}|${big.d}">
      <span class="hx-feat-ph ph">${evPhoto(e) ? img(evPhoto(e), 900, { ws:[480, 900], sizes:'(min-width:1000px) 560px, 92vw', pos:e.imagePos || '50% 25%' }) : ''}</span>
      <span class="hx-feat-when">${inDays(big.d)}</span>
      <span class="hx-feat-tx"><small>${esc(typeName(e.type, e))}${e.hermandad ? ` · ${esc(hermShort(e.hermandad))}` : ''}</small><b>${esc(e.title)}</b>
        <em>${esc(when)}${t ? ` · ${t} h` : ''}${e.location ? ` · ${esc(e.location.replace(/\s*\(.*\)$/, ''))}` : ''}</em></span></button>
    ${rest.length ? `<div class="hx-list">${rest.map(({ e, d }) => `<button type="button" class="hx-row" data-ev="${e.id}|${d}" style="--c:${typeOf(e.type).color}">${dateBox(d)}
      <span class="hx-row-b"><b>${esc(e.title)}</b><small>${esc(typeOf(e.type).one)}${timeOf(e) ? ` · ${timeOf(e)} h` : ''}${e.location ? ` · ${esc(e.location.replace(/\s*\(.*\)$/, ''))}` : ''}</small></span>${icon('chevR', 16, 'hx-chev')}</button>`).join('')}</div>` : ''}
    ${more('/agenda', 'Ver la agenda cofrade')}`;
}
/* ---------- Agenda: ensayos ---------- */
function ensayosPanel(){
  const list = nextCitas(4);
  if (!list.length) return `<p class="hx-empty">No hay ensayos publicados por ahora.</p>${more('/agenda/ensayos', 'Ver los ensayos')}`;
  return `<div class="hx-list">${list.map(c => `<button type="button" class="hx-row" data-go="/agenda/ensayos" style="--c:${TIPOS[c.t].c}">${dateBox(c.iso)}
      <span class="hx-row-b"><b>${esc(c.title)}</b><small>${esc(c.p.paso)}${c.h ? ` · ${c.h} h` : ''}${c.l ? ` · ${esc(c.l)}` : ''}</small></span>${icon('chevR', 16, 'hx-chev')}</button>`).join('')}</div>
    ${more('/agenda/ensayos', 'Ver todos los ensayos e igualás')}`;
}

/* ---------- Hermandades: tira de fotos ---------- */
function hermRail(){
  const list = HERM_UNIQUE.filter(x => x.h.image);
  return `<div class="hx-rail hscroll" role="list">${list.map(x => `<button type="button" class="hx-herm" role="listitem" data-go="/hermandades/${x.id}">
      <span class="ph">${img(x.h.image, 360, { pos:'50% 22%' })}</span><b>${esc(hermShort(x.name) || x.name)}</b><small>${esc(cap(x.j.toLowerCase()))}</small></button>`).join('')}</div>`;
}

/* ---------- Noticias ---------- */
const newsList = list => `<div class="hx-list">${list.map(n => `<button type="button" class="hx-news" data-news="${n.id}">
    <span class="hx-news-ph ph">${img(n.coverImage, 300, { pos:n.coverPos || '' })}</span>
    <span class="hx-row-b"><small>${esc(fmtNewsDate(n.date))}</small><b>${esc(n.title)}</b></span></button>`).join('')}</div>`;

/* Oración del día en las festividades (solo el día que toca; se repite cada año) */
const ORACIONES = {
  '12-25': ['Natividad del Señor', ['Hoy nos ha nacido un Salvador: el Mesías, el Señor.', 'Niño Dios, que te hiciste uno de nosotros, llena el mundo de tu paz y nuestras familias de tu alegría.', 'Que esta Navidad te reconozcamos en el que sufre, en el que está solo y en el que más nos necesita.']],
  '01-06': ['Epifanía del Señor', ['Señor, que guiaste a los Magos de Oriente con la luz de una estrella, guíanos también a nosotros hasta ti.', 'Como ellos, queremos ofrecerte lo mejor que tenemos: nuestra fe, nuestro trabajo y nuestro amor.', 'Que nunca dejemos de buscarte y que, al encontrarte, sepamos volver a casa por otro camino, el tuyo.']]
};

/* Foto de portada según el día (la de siempre es la Soledad; los días señalados cambia sola).
   Cada foto va en img/ como NOMBRE.jpg (1200 px), NOMBRE-640.jpg y NOMBRE-bg.jpg. */
const PORTADAS = [
  { desde:'2026-11-22', hasta:'2026-11-22', f:'img/portada-cristo-rey', alt:'Nazareno con la cruz al hombro, corona de espinas y potencias, ante un cuadro', pos:'44% 38%' },
  { desde:'2026-11-27', hasta:'2026-11-27', f:'img/portada-milagrosa', alt:'Virgen de la Medalla Milagrosa en un retablo cerámico', pos:'50% 22%' },
  { desde:'2026-12-01', hasta:'2026-12-31', f:'img/portada-diciembre', alt:'Nuestra Señora de la Esperanza, con su ráfaga de estrellas, tocado de encaje y el rosario entre las manos', pos:'50% 30%' }
];

/* ---------- Pantalla ---------- */
register('/hoy', 'hoy', () => {
  const por = PORTADAS.find(p => TODAY >= p.desde && TODAY <= p.hasta) || { f:'img/portada', alt:'Dolorosa bajo palio, con corona y ráfaga, entre la candelería' };
  const md = TODAY.slice(5), navY = md <= '01-06' ? +TODAY.slice(0, 4) - 1 : +TODAY.slice(0, 4);
  const xmas = md >= '12-01' || md <= '01-06', inma = md === '12-08' || md === '12-09';
  const toXmas = Math.round((parseISO(navY + '-12-25') - parseISO(TODAY)) / 864e5);
  const pas = easter(+TODAY.slice(0, 4)), ceni = toISO(addDays(pas, -46));
  const season = xmas ? (toXmas > 0 ? 'Tiempo de Adviento' : 'Tiempo de Navidad') : TODAY >= ceni && TODAY < toISO(pas) ? 'Tiempo de Cuaresma' : '';
  const P = pasion();
  // Cuentas atrás: Navidad (en Adviento) y Domingo de Pasión, con lo que ya va recorrido de cada espera
  const xmasD = parseISO(navY + '-12-25'), advStart = addDays(xmasD, -((xmasD.getDay() || 7) + 21));
  const prog = (from, to) => Math.min(100, Math.max(2, Math.round((day0() - from) / (to - from) * 100)));
  const prevPascua = easter(P.y - 1);
  const facts = [xmas && toXmas > 0 ? { over:'Navidad', pre:'para la', n:toXmas, when:`${WEEKDAYS[xmasD.getDay()].slice(0, 3)} · 25 dic`, p:prog(advStart, xmasD) } : null,
    P.live ? null : { over:'Domingo de Pasión', pre:'para el', n:P.d, when:`${WEEKDAYS[P.meta.getDay()].slice(0, 3)} · ${P.meta.getDate()} ${MONTHS[P.meta.getMonth()].slice(0, 3)} ${P.y}`, p:prog(prevPascua, P.meta) }].filter(Boolean);
  const ora = NA_DAY ? null : ORACIONES[md];
  const amb = xmas ? (toXmas > 0 ? 'adviento' : 'navidad') : TODAY >= ceni && TODAY < toISO(pas) ? 'cuaresma' : 'ordinario';
  const news = NOTICIAS.slice(0, 3);
  let agMode = 'cofrade';
  const cuentas = facts.length ? `<dl class="hx-cd3">${facts.map(f => `<div><dd class="tnum">${f.n}</dd><dt><small>${f.n === 1 ? 'día' : 'días'} ${f.pre}</small>${f.over}</dt></div>`).join('')}</dl>` : '';

  const content = `
    ${NA_DAY ? naviHero() : inma ? inmaHero(toXmas) : SP_PORTADA ? sanPedroHero(profileBtn().replace('class="avatar"', 'class="avatar hx-set"'), dateOverline(), cuentas) : `<header class="home-hero hx-hero">
      <span class="hh-bg" aria-hidden="true" style="background-image:url(${por.f}-bg.jpg)${por.pos ? `;background-position:${por.pos}` : ''}"></span>
      <picture class="hh-photo"><img src="${por.f}.jpg" srcset="${por.f}-640.jpg 600w, ${por.f}.jpg 1200w" sizes="100vw" alt="${por.alt}"${por.pos ? ` style="object-position:${por.pos}"` : ''} width="768" height="1024" fetchpriority="high" decoding="async"></picture>
      ${profileBtn().replace('class="avatar"', 'class="avatar hx-set"')}
      <div class="hh-text">
        <div class="hh-top">
          <p class="hh-over">${dateOverline()}</p>
          <h1 class="hh-title">Semana Santa<span>de Ciudad Real</span></h1>
          ${season ? `<p class="hh-season">${season}</p>` : ''}
        </div>
        <div class="hh-bot">
          <p class="hh-quote">La idea no es grabar, es sentir.</p>
          ${cuentas}
        </div>
      </div>
    </header>`}
    ${NA_DAY ? naviGloria() : inma ? inmaPrayer() : ''}
    <div class="hx">
      ${ora ? `<section class="hx-sec hx-prayer"><div class="prayer selectable"><p class="overline">Oración · ${ora[0]}</p>${ora[1].map(p => `<p>${p}</p>`).join('')}<p class="amen">Amén.</p></div></section>` : ''}
      ${SP_PORTADA && !NA_DAY && !inma ? '' : `<section class="hx-sec hx-sp">${sanPedroCard()}</section>`}
      <section class="hx-sec hx-rep">
        ${head('Reportajes', 'Para leer con calma')}
        ${reportajesFeature()}
      </section>
      <div class="hx-grid">
        <section class="hx-sec hx-agenda" aria-labelledby="hx-ag-t">
          ${head('Agenda', '<span id="hx-ag-t">Lo próximo</span>')}
          <div class="hx-seg" role="tablist" aria-label="Tipo de agenda">
            <button type="button" role="tab" data-agm="cofrade" aria-selected="true">Agenda cofrade</button>
            <button type="button" role="tab" data-agm="ensayos" aria-selected="false">Ensayos e igualás</button>
          </div>
          <div class="hx-ag" data-hx-ag>${cofradePanel()}</div>
        </section>
        <section class="hx-sec hx-foto">
          ${head('Fototeca', 'Cambios', more('/fototeca', 'Fototeca'))}
          ${cambiosFeature()}
        </section>
      </div>
      <section class="hx-sec hx-herms">
        ${head('Hermandades', 'Jornada a jornada', more('/hermandades', 'Ver todas'))}
        ${hermRail()}
      </section>
      ${news.length ? `<section class="hx-sec hx-noticias">${head('Actualidad', 'Noticias', more('/noticias', 'Ver todas'))}${newsList(news)}</section>` : ''}
      <p class="home-foot">Semana Santa de Ciudad Real · Fiesta de Interés Turístico Nacional</p>
    </div>`;

  return screen({ title:'Hoy', navTitle:'SS Ciudad Real', large:false, clearNav:true, content, setup: s => {
    s.el.classList.add('has-stretch', 'home'); s.navbar.classList.remove('show-title');
    // Fondo vivo: luces grandes y difuminadas que se mueven muy despacio, con el color del tiempo litúrgico
    s.el.insertAdjacentHTML('afterbegin', `<div class="hx-amb amb-${amb}" aria-hidden="true"><i></i><i></i><i></i><i></i></div>`);
    const hero = $('.home-hero', s.el), nav = s.navbar, pic = hero.querySelector('.in-stage, .hh-photo img');
    s.scroller.addEventListener('scroll', () => {
      const yy = s.scroller.scrollTop;
      if (pic) pic.style.transform = yy < 0 ? `scale(${1 + -yy / 600})` : `translateY(${yy * 0.3}px)`;
      nav.style.transform = yy > 0 ? `translateY(${-yy}px)` : '';   // el logo se va con la página
    }, { passive:true });
    const inPr = $('.in-prayer, .na-pr', s.el);
    if (inPr) {
      if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { inPr.classList.add('is-in'); io.disconnect(); } }, { root:s.scroller, threshold:.12 }); io.observe(inPr); }
      else inPr.classList.add('is-in');
    }
    // Navidad: el suelo del cuadro sigue por detrás de la oración hasta la primera tarjeta de la agenda
    const naArt = $('.na-art', s.el);
    if (naArt) { const llega = () => { const f = $('.hx-ag', s.el); if (!f || !f.offsetHeight) return; const c = f.querySelector('.hx-feat') || f;
        naArt.style.height = Math.round(c.getBoundingClientRect().bottom - hero.getBoundingClientRect().top + 170) + 'px'; };
      llega(); requestAnimationFrame(llega); setTimeout(llega, 1200); if ('ResizeObserver' in window) new ResizeObserver(llega).observe(s.el); }
    const ag = $('[data-hx-ag]', s.el), seg = $('.hx-seg', s.el);
    s.el.addEventListener('click', e => {
      const m = e.target.closest('[data-agm]');
      if (m) { const v = m.dataset.agm; if (v === agMode) return; const dir = v === 'ensayos' ? 1 : -1; agMode = v;
        seg.dataset.on = v; $$('[data-agm]', seg).forEach(b => b.setAttribute('aria-selected', b.dataset.agm === v));
        swap(ag, () => { ag.innerHTML = v === 'ensayos' ? ensayosPanel() : cofradePanel(); }, dir); return; }
      const r = e.target.closest('[data-ev]'); if (r) { const [id, d] = r.dataset.ev.split('|'); openEvent(+id, d); return; }
      const nw = e.target.closest('[data-news]'); if (nw) { navigate(`/noticias/${nw.dataset.news}`); }
    });
  } });
});


/* ---------- 24, 25 y 26 de diciembre · Navidad ----------
   Esos tres días toda la web toma los colores del cuadro (html.dia-navidad), entre la nieve caen copos dorados y la
   portada de Hoy es la «Adoración de los pastores» de Maíno por capas (img/navidad-especial): la noche se abre desde el
   Niño, cada grupo de figuras entra hasta su sitio exacto en el cuadro, los ángeles aparecen con la luz, sin moverse, y «Feliz Navidad» queda entre
   el cielo y ellos. cielo-2.webp completa el cuadro por arriba; escena.webp es el fondo sin figuras y, debajo, la continuación del suelo, donde va la oración.
   El 27 todo vuelve solo a lo normal. */
const NA_MD = TODAY.slice(5), NA_DAY = ['12-24', '12-25', '12-26'].includes(NA_MD);
if (NA_DAY) document.documentElement.classList.add('dia-navidad');
const NA_DIAS = {
  '12-24': ['Nochebuena', 'Hoy, en la ciudad de David, os ha nacido un Salvador, el Mesías, el Señor.', 'Lucas 2, 11'],
  '12-25': ['Natividad del Señor', 'Y el Verbo se hizo carne y habitó entre nosotros.', 'Juan 1, 14'],
  '12-26': ['Octava de Navidad', 'María conservaba todas estas cosas, meditándolas en su corazón.', 'Lucas 2, 19']
};
function naviHero(){
  const [dia, frase, cita] = NA_DIAS[NA_MD], d = now(), I = 'img/navidad-especial/';
  return `<header class="home-hero is-navi">
      <div class="na-art"><span class="na-suelo" aria-hidden="true"></span><span class="na-fill" aria-hidden="true"></span>
        <div class="na-stage">
          <div class="na-capa">
          <img class="na-cielo" src="${I}cielo-2.webp" alt="" width="1103" height="851" decoding="async" fetchpriority="high">
          <img class="na-base" src="${I}escena.webp" alt="La Adoración de los pastores, de Juan Bautista Maíno: la Virgen, san José y los pastores ante el Niño, con los ángeles en el cielo" width="1103" height="4476" decoding="async" fetchpriority="high">
          <img class="na-f na-animales" src="${I}animales.webp" alt="" style="left:66.002%;top:12.489%;width:33.998%" width="375" height="346" decoding="async">
          <img class="na-f na-virgen" src="${I}virgen.webp" alt="" style="left:40.798%;top:15.215%;width:59.202%" width="653" height="801" decoding="async">
          <img class="na-f na-pastor" src="${I}pastor.webp" alt="" style="left:2.357%;top:15.215%;width:48.595%" width="536" height="700" decoding="async">
          <img class="na-f na-poste" src="${I}poste.webp" alt="" style="left:16.772%;top:12.958%;width:9.519%" width="105" height="745" decoding="async">
          <img class="na-f na-flauta" src="${I}flautista.webp" alt="" style="left:0.000%;top:26.095%;width:45.603%" width="503" height="658" decoding="async">
          <img class="na-f na-cordero" src="${I}cordero.webp" alt="" style="left:23.391%;top:29.468%;width:76.065%" width="839" height="651" decoding="async">
          <img class="na-f na-perro" src="${I}perro.webp" alt="" style="left:41.795%;top:39.343%;width:20.762%" width="229" height="208" decoding="async">
          <span class="na-noche" aria-hidden="true"></span><span class="na-luz" aria-hidden="true"></span>
          </div>
          <h1 class="na-title"><img src="${I}feliz-navidad.webp" alt="Feliz Navidad" width="1400" height="220" decoding="async" fetchpriority="high"></h1>
          <span class="na-angs" style="left:0;top:-0.894%;width:100%"><img class="na-ang" src="${I}angeles-3.webp" alt="" width="1103" height="752" decoding="async"></span>
        </div></div>
      <div class="na-bot">
        <p class="na-over">${dia} <span>${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}</span></p>
        <p class="na-frase">${frase}</p><p class="na-cita">${cita}</p>
      </div>
    </header>`;
}
const NA_ORACION = [
  'Niño Dios, que en la noche de Belén quisiste nacer pobre y sin posada, nace también hoy en nuestra casa y en nuestro corazón.',
  'Tú, que eres la Luz que no se apaga, alumbra a los que caminan a oscuras: a los enfermos, a los que están solos y a los que estos días echan de menos a alguien en la mesa.',
  'Danos la fe de los pastores, que lo dejaron todo para ir a verte, y la humildad de san José, que supo callar y confiar.',
  'Danos la ternura de María, tu Madre, que te envolvió en pañales y guardó todas estas cosas en su corazón.',
  'Bendice a Ciudad Real, a sus hermandades y a sus familias. Que quienes te llevamos sobre los hombros en primavera sepamos llevarte cada día en la vida.',
  'Acoge en tu gloria a los que ya no están con nosotros, y haz que un día celebremos todos juntos la Navidad que no termina.',
  'Tú, que vives y reinas por los siglos de los siglos.'
];
function naviGloria(){
  const v = NA_ORACION; let n = 0;
  return `<section class="na-gl" aria-label="Oración de Navidad">
      <div class="na-pr selectable">
        <img class="na-rot rv" style="--i:0" src="img/navidad-especial/gloria.webp" alt="Gloria a Dios en el cielo." width="1400" height="207" loading="lazy" decoding="async">
        ${v.map(p => `<p class="na-v rv" style="--i:${(n += 2)}">${p}</p>`).join('')}
        <p class="na-amen rv" style="--i:${(n += 2)}">Amén.</p>
        <img class="na-rot is-paz rv" style="--i:${(n += 4)}" src="img/navidad-especial/paz.webp" alt="Y en la tierra, paz" width="1400" height="231" loading="lazy" decoding="async">
        <p class="na-firma rv" style="--i:${(n += 3)}">SS Ciudad Real os desea una feliz y santa Navidad.</p>
        <p class="na-ia rv" style="--i:${(n += 1)}">«Adoración de los pastores», Juan Bautista Maíno. Museo Nacional del Prado. El fondo sin figuras y las ampliaciones de arriba y de abajo son una recreación con inteligencia artificial.</p>
      </div>
    </section>`;
}

/* ---------- 8 y 9 de diciembre · Inmaculada Concepción ----------
   Esos dos días toda la web toma un fondo vivo de azules claros, rosas y blancos (html.dia-inma), no nieva y la
   portada de Hoy es el cuadro de Murillo: el cielo de fondo y la Virgen, recortada, que entra subiendo rápido y
   frenando hasta su sitio exacto en el cuadro; el título va entre el cielo y la Virgen. Debajo, la continuación
   del cielo con la oración. El 10 todo vuelve solo a lo normal. */
const IN_DAY = ['12-08', '12-09'].includes(TODAY.slice(5));
if (IN_DAY) document.documentElement.classList.add('dia-inma');
function inmaHero(toXmas){
  return `<header class="home-hero is-inma">
      <div class="in-art">
      <span class="in-fill" aria-hidden="true"></span>
      <div class="in-stage">
        <img class="in-cielo" src="img/inmaculada/cielo.png" alt="" width="1045" height="1505" decoding="async" fetchpriority="high">
        <h1 class="in-title" aria-label="Inmaculada Concepción"><span>Inmaculada</span></h1>
        <img class="in-virgen" src="img/inmaculada/virgen.webp" alt="La Inmaculada Concepción, de Bartolomé Esteban Murillo" width="989" height="1591" decoding="async" fetchpriority="high">
            <p class="in-title2" aria-hidden="true">Concepción</p>
      </div>
      </div>
      <div class="in-bot">
        <p class="in-over">${dateOverline()} · Solemnidad</p>
        <p class="in-lat">Tota pulchra es, Maria</p>
        <p class="in-es">Toda hermosa eres, María, y no hay en ti mancha alguna</p>
        ${toXmas > 0 ? `<p class="in-xmas"><b class="tnum">${toXmas}</b> ${toXmas === 1 ? 'día' : 'días'} para Navidad</p>` : ''}
      </div>
    </header>`;
}
function inmaPrayer(){
  const sep = `<span class="in-pr-sep rv" aria-hidden="true"><i></i><b></b><i></i></span>`;
  const st = [['y eternamente lo sea,', 'pues todo un Dios se recrea', 'en tan graciosa belleza.'],
              ['A ti, celestial Princesa,', 'Virgen sagrada María,', 'yo te ofrezco en este día', 'alma, vida y corazón.'],
              ['Mírame con compasión,', 'no me dejes, Madre mía.']];
  let n = 2;
  return `<section class="in-pr" aria-labelledby="in-pr-t">
      <div class="in-pr-bg" aria-hidden="true"><span class="in-pr-blur"></span><span class="in-pr-col"><i></i><i></i><i></i></span><span class="in-pr-vig"></span></div>
      <div class="in-prayer selectable">
        <p class="in-pr-over rv" style="--i:0">Oración a la Inmaculada</p>
        <h2 class="in-pr-title rv" id="in-pr-t" style="--i:1">Bendita sea tu pureza</h2>
        ${st.map((v, k) => `${k ? sep.replace('rv"', `rv" style="--i:${n++}"`) : ''}<p class="in-pr-st">${v.map(l => `<span class="rv" style="--i:${n++}">${l}</span>`).join('')}</p>`).join('')}
        <p class="in-pr-amen rv" style="--i:${n++}">Amén.</p>
      </div>
    </section>`;
}

});
__def("js/screens/agenda.js", function(__exports){
/* =====================================================================
   Agenda (como Calendario de Apple): Año → Mes (con la lista del día) → Día
   Pellizcar para alejar, deslizar para cambiar de mes.
   ===================================================================== */
const { swap } = __req("js/motion.js");
const { icon, esc, $, $$, MONTHS, WEEKDAYS, pad, toISO, parseISO, cap, TODAY, typeOf, typeName, TYPE_ORDER, eventsOn, ALL_DATES, evTypesOn, timeOf, fmtLong, fmtDay, plural, hermsFor, evDates, img, nextSS } = __req("js/util.js");
const { screen, register, navigate, topScreen, back } = __req("js/router.js");
const { prefs } = __req("js/settings.js");
const { openSheet, toast, longPress } = __req("js/ui.js");
const { switchCell, section, searchBar, wireSearch, norm, profileBtn, agendaTabs } = __req("js/screens/common.js");
const { openEvent, tdot } = __req("js/screens/evento.js");
const { ensIcon } = __req("js/screens/ensayos.js");
const { downloadICS, share, evById } = __req("js/util.js");

/* Filtros (se recuerdan mientras la app está abierta) */
const F = { active: new Set(TYPE_ORDER), mine:false };
const filtered = () => F.active.size < TYPE_ORDER.length;
const evs = iso => eventsOn(iso, F.active);
const WD = ['L','M','X','J','V','S','D'];
const firstEventMonth = () => { const n = ALL_DATES.find(d => d >= TODAY) || TODAY; return n.slice(0, 7); };

/* ---------- Año: los 12 meses en miniatura ---------- */
function miniMonth(y, m){
  const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  let cells = '';
  for (let i = 0; i < off; i++) cells += '<span></span>';
  for (let d = 1; d <= days; d++) {
    const iso = `${y}-${pad(m + 1)}-${pad(d)}`, has = evs(iso).length;
    cells += `<span class="${iso === TODAY ? 'today' : ''}${has ? ' has' : ''}">${d}</span>`;
  }
  return `<button type="button" class="mini-month" data-month="${y}-${pad(m + 1)}" aria-label="${cap(MONTHS[m])} de ${y}"><span class="mm-name${y === new Date().getFullYear() && m === new Date().getMonth() ? ' ca' : ''}">${cap(MONTHS[m])}</span><span class="mm-grid">${cells}</span></button>`;
}
register('/agenda', 'agenda', () => {
  const y0 = new Date().getFullYear(), years = [y0, y0 + 1];
  const content = years.map(y => `<section class="year-block" data-year="${y}"><h2 class="year-title${y === y0 ? ' ca' : ''}">${y}</h2><div class="year-grid">${Array.from({ length:12 }, (_, m) => miniMonth(y, m)).join('')}</div></section>`).join('');
  let opened = false;
  return screen({ title:'Agenda', titleAside: profileBtn(), content, right: toolbar(), setup: s => {
    s.el.addEventListener('click', e => { const b = e.target.closest('[data-month]'); if (b) navigate(`/agenda/${b.dataset.month}`, { from: b.getBoundingClientRect() }); });
    wireToolbar(s);
  }, onShow: () => { if (!opened) { opened = true; if (topScreen('agenda').path === '/agenda') navigate(`/agenda/${firstEventMonth()}`, { instant:true }); } } });
});

/* Barra: Hoy, buscar, filtros e información */
function toolbar(){ return `<button type="button" class="gbtn glass liquid" data-ag="search" aria-label="Buscar actos">${icon('search', 20)}</button><button type="button" class="gbtn glass liquid" data-ag="filter" aria-label="Filtros">${icon('filter', 20)}${filtered() || F.mine ? '<span class="badge"></span>' : ''}</button>`; }
function wireToolbar(s, rerender){
  s.el.addEventListener('click', e => {
    const b = e.target.closest('[data-ag]'); if (!b) return;
    const a = b.dataset.ag;
    if (a === 'search') openSearch();
    if (a === 'filter') openFilters(() => { s.navbar.querySelector('.nav-right').innerHTML = (s.extraRight || '') + toolbar(); rerender && rerender(); });
    if (a === 'legend') openLegend();
    if (a === 'today') navigate(`/agenda/${TODAY.slice(0, 7)}`, { replace:true });
  });
}

/* ---------- Mes: rejilla con puntos y lista del día debajo ---------- */
register('/agenda/(\\d{4})-(\\d{2})', 'agenda', (Y, M) => monthScreen(+Y, +M - 1));
register('/agenda/(\\d{4})-(\\d{2})-(\\d{2})', 'agenda', (Y, M, D) => monthScreen(+Y, +M - 1, `${Y}-${M}-${D}`));
register('/agenda/(\\d{4})-(\\d{2})-(\\d{2})/(\\d+)', 'agenda', (Y, M, D, id) => monthScreen(+Y, +M - 1, `${Y}-${M}-${D}`, +id));

function monthGrid(y, m, sel){
  const first = new Date(y, m, 1), off = (first.getDay() + 6) % 7, days = new Date(y, m + 1, 0).getDate();
  let html = '';
  for (let i = 0; i < off; i++) html += '<span class="md empty" aria-hidden="true"></span>';
  for (let d = 1; d <= days; d++) {
    const iso = `${y}-${pad(m + 1)}-${pad(d)}`, list = evs(iso);
    const types = [...new Set(list.flatMap(e => evTypesOn(e, iso)).filter(t => F.active.has(t)))].slice(0, 3);
    const label = `${d} de ${MONTHS[m]}${list.length ? ', ' + plural(list.length, 'acto', 'actos') + ': ' + types.map(t => typeOf(t).one).join(', ') : ''}${iso === TODAY ? ', hoy' : ''}`;
    // Foto del día: la del primer acto que tenga imagen (como en el cartel del mes)
    const p0 = list.map(e => ({ e, u: e.thumb || evPic(e) })).find(p => p.u);
    html += `<button type="button" class="md${iso === TODAY ? ' today' : ''}${iso === sel ? ' sel' : ''}${p0 ? ' has-ph' : ''}" data-day="${iso}" aria-label="${label}" aria-pressed="${iso === sel}"${types[0] ? ` style="--c:${typeOf(types[0]).color}"` : ''}${list.length ? ` title="${esc(list.map(e => e.title).join(' · '))}"` : ''}>${p0 ? `<span class="md-ph">${img(p0.u, 200, { eager:true, pos: p0.e.thumb ? '50% 50%' : (p0.e.imagePos || '50% 25%') })}</span>` : ''}<span class="md-n">${d}</span>${list.length > 1 ? `<span class="md-more">+${list.length - 1}</span>` : ''}<span class="md-dots">${types.map(t => `<i style="--c:${typeOf(t).color}"></i>`).join('')}</span></button>`;
  }
  return html;
}
function dayList(iso){
  const list = evs(iso), all = eventsOn(iso);
  if (!list.length) return `<div class="empty compact">${icon(filtered() && all.length ? 'filter' : 'candle', 40)}<h3>${filtered() && all.length ? 'Sin resultados con estos filtros' : 'Sin actos'}</h3><p>${filtered() && all.length ? `Hay ${plural(all.length, 'acto', 'actos')} de otros tipos este día.` : 'No hay cultos ni actos publicados para este día.'}</p>${filtered() && all.length ? '<button type="button" class="btn btn-tinted btn-sm" data-ag-clear>Quitar filtros</button>' : ''}</div>`;
  return `<div class="group ev-group">${list.map(e => evRow(e, iso)).join('')}</div>`;
}
/* Panel del día elegido: sus actos con foto, hora y sitio */
function dayPanel(iso){
  const list = evs(iso), d = parseISO(iso);
  return `<div class="agd-head"><div><small>${WEEKDAYS[d.getDay()]}${iso === TODAY ? ' · hoy' : ''}</small><b>${d.getDate()} de ${MONTHS[d.getMonth()]}</b></div><button type="button" class="agd-x" data-agd-close aria-label="Cerrar">${icon('x', 18)}</button></div>
    <div class="agd-list">${list.map(e => { const t = evTypesOn(e, iso)[0] || e.type, u = e.thumb || evPic(e), tm = timeOf(e);
      return `<button type="button" class="agd-ev" data-ev="${e.id}" data-iso="${iso}" style="--c:${typeOf(t).color}"><span class="agd-ph">${u ? img(u, 240, { pos: e.thumb ? '50% 50%' : (e.imagePos || '50% 25%') }) : icon(e.icon || 'candle', 26)}</span><span class="agd-b"><span class="agd-t">${tdot(t)}${typeOf(t).one}${tm ? ` · ${tm} h` : ''}</span><span class="agd-title">${esc(e.title)}</span>${e.location || e.hermandad ? `<span class="agd-sub">${esc(e.location || String(e.hermandad).replace(/,.*$/, ''))}</span>` : ''}</span>${icon('chevR', 16, 'cell-chev')}</button>`; }).join('')}</div>`;
}
/* Tarjetas de los próximos actos (al entrar, sin día elegido) */
const evPic = e => e.image || (hermsFor(e)[0] && hermsFor(e)[0].h.image);
function monthCards(month){
  const seen = new Set(), list = [];
  ALL_DATES.filter(d => d.startsWith(month)).forEach(d => evs(d).forEach(e => { if (!seen.has(e.id)) { seen.add(e.id); list.push({ e, d }); } }));
  // Actos del mes con fechas por confirmar: entran en la lista, sin marcar día
  EVENTOS.filter(e => e.tbd && e.date.startsWith(month) && F.active.has(e.type)).forEach(e => list.push({ e, d:e.date }));
  list.sort((a, b) => a.d.localeCompare(b.d));
  if (!list.length) return `<p class="ag-none">${icon('candle', 18)} Sin cultos publicados este mes</p>`;
  const cards = list.map(({ e, d }) => {
    const t = evTypesOn(e, d)[0] || e.type, pic = evPic(e), dt = parseISO(d), ds = evDates(e).filter(x => x.startsWith(month));
    const last = ds[ds.length - 1], past = last < TODAY || (last === TODAY && e.doneAt && Date.now() >= Date.parse(e.doneAt)), n = Math.round((parseISO(d) - parseISO(TODAY)) / 864e5);
    const when = e.tbd ? 'Por confirmar' : past ? 'Celebrado' : (ds.includes(TODAY) ? 'Hoy' : n === 1 ? 'Mañana' : n > 1 ? `En ${n} días` : 'En curso');
    const herm = String(e.hermandad || '').replace(/,.*$/, '');
    // Festividades: tarjeta pequeña, con su icono (o una miniatura si lleva foto)
    // Actos ya celebrados y festividades: tarjeta pequeña (Cristo Rey y la Milagrosa, «big», van en grande)
    const mpic = e.thumb || (e.quiet ? e.image : pic);
    if ((e.quiet && !e.big) || past) return `<button type="button" class="ag-card ag-mini${past ? ' past' : ''}" data-ev="${e.id}" data-iso="${d}" data-days="${ds.join(' ')}" style="--c:${typeOf(t).color}">
      <span class="agm-media${mpic ? ' ph' : ''}">${mpic ? img(mpic, 200, { pos: e.thumb ? '50% 50%' : (e.imagePos || '50% 20%') }) : icon(e.icon || 'sparkle', 30)}</span>
      <span class="agm-body"><span class="agm-date">${WEEKDAYS_S[dt.getDay()]} ${dt.getDate()} ${MONTHS[dt.getMonth()].slice(0, 3)}<span class="agm-when${past ? ' is-past' : ''}">${when}</span></span>
        <span class="agm-title">${esc(e.title)}</span>
        ${e.sub || herm ? `<span class="agm-sub">${esc(e.sub || herm)}</span>` : ''}</span>
      ${icon('chevR', 16, 'agm-chev')}</button>`;
    return `<button type="button" class="ag-card${pic ? '' : ' no-pic'}${past ? ' past' : ''}" data-ev="${e.id}" data-iso="${d}" data-days="${ds.join(' ')}" style="--c:${typeOf(t).color}">
      <span class="agc-media${pic ? ' ph' : ''}">${pic ? img(pic, 900, { ws:[480, 900], sizes:'(min-width:760px) 45vw, 92vw', pos:e.imagePos || '50% 25%' }) : `<span class="agc-ill">${icon('candle', 44)}</span>`}
        <span class="agc-stamp">${e.tbd ? `<i>Fechas</i><b>${cap(MONTHS[dt.getMonth()].slice(0, 3))}</b><em>${dt.getFullYear()}</em>` : `<i>${WEEKDAYS_S[dt.getDay()]}</i><b class="tnum">${ds.length > 1 ? `${dt.getDate()}–${parseISO(last).getDate()}` : dt.getDate()}</b><em>${MONTHS[dt.getMonth()].slice(0, 3)}</em>`}</span>
        <span class="agc-when${past ? ' is-past' : ''}">${when}</span></span>
      <span class="agc-body">
        <span class="agc-type">${tdot(t)}<span>${typeName(t, e)}</span>${herm ? `<span class="agc-herm">· ${esc(herm)}</span>` : ''}</span>
        <span class="agc-title">${esc(e.title)}</span>
        <span class="agc-meta">${timeOf(e) ? `<span>${icon('clock', 15)}${timeOf(e)} h</span>` : ''}${e.location ? `<span>${icon('pin', 15)}${esc(e.location)}</span>` : ''}</span>
        ${ds.length > 1 ? `<span class="agc-days">${ds.map(x => `<span class="${x < TODAY ? 'done' : ''}"><i>${WEEKDAYS_S[parseISO(x).getDay()]}</i><b class="tnum">${parseISO(x).getDate()}</b></span>`).join('')}</span>` : ''}
        <span class="agc-cta">Ver ficha ${icon('chevR', 14)}</span>
      </span></button>`;
  });
  // Primero los próximos; los ya celebrados, juntos al final y en pequeño
  const isPast = c => /class="ag-card ag-mini past/.test(c), past = cards.filter(isPast), next = cards.filter(c => !isPast(c));
  return `${next.length ? `<div class="ag-cards">${next.join('')}</div>` : ''}${past.length ? `<div class="ag-cards ag-cards-past">${past.join('')}</div>` : ''}`;
}
const WEEKDAYS_S = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
function evRow(e, iso){
  const types = evTypesOn(e, iso), t = timeOf(e);
  let sub = [e.hermandad, e.location].filter(Boolean).join(' · ');
  if (e.type === 'procesion' && !e.keep) { const n = hermsFor(e).length; sub = n ? `${plural(n, 'hermandad', 'hermandades')} en la calle` : 'Jornada procesional'; }
  return `<button type="button" class="ev-row" data-ev="${e.id}" data-iso="${iso}" style="--c:${typeOf(types[0]).color}">
    <span class="ev-bar"></span><span class="ev-time tnum">${t ? t : 'Todo<br>el día'}</span>
    <span class="ev-main"><span class="ev-title">${esc(e.title)}</span><span class="ev-sub">${types.map(tt => `${tdot(tt)}${typeName(tt, e)}`).join(' · ')}${sub ? ' · ' + esc(sub) : ''}</span></span>${icon('chevR', 18, 'cell-chev')}</button>`;
}
/* Un mes cada vez: flechas para pasar de mes en el mismo sitio; debajo, los cultos del mes */
const monthCount = key => new Set(ALL_DATES.filter(d => d.startsWith(key)).flatMap(d => evs(d).map(e => e.id))).size;
function monthScreen(y, m, selISO, openId){
  let key = `${y}-${pad(m + 1)}`, sel = selISO || null;
  const label = k => { const [yy, mm] = k.split('-').map(Number); return { name: cap(MONTHS[mm - 1]), y: yy }; };
  const shift = (k, n) => { const [yy, mm] = k.split('-').map(Number); const d = new Date(yy, mm - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const head = k => { const l = label(k), c = monthCount(k); return `<button type="button" class="ag-arrow" data-shift="-1" aria-label="Mes anterior">${icon('chevL', 22)}</button>
    <div class="ag-mtitle" aria-live="polite"><h1 class="t-large">${l.name}</h1><span>${l.y}${c ? ` · ${plural(c, 'cita', 'citas')}` : ''}</span></div>
    <button type="button" class="ag-arrow" data-shift="1" aria-label="Mes siguiente">${icon('chevR', 22)}</button>`; };
  const content = `${agendaTabs('cofrade')}<div class="ag-mhead">${head(key)}</div>
    <div class="wd-row" aria-hidden="true">${WD.map(d => `<span>${d}</span>`).join('')}</div>
    <div class="ag-mbody">
      <div class="month-grid" role="grid">${monthGrid(y, m, sel)}</div>
      <div class="ag-day" hidden aria-live="polite"></div>
      <div class="ag-month-list">${monthCards(key)}</div>
    </div>
    <div class="day-head ag-legend-row"><span class="t-footnote c2">Toca un día para ir a sus cultos</span><button type="button" class="info-btn" data-ag="legend" aria-label="Leyenda de tipos de acto">${icon('info', 22)}</button></div>`;
  const s = screen({ title: label(key).name, navTitle: `${label(key).name} ${y}`, large:false, content, right: `<button type="button" class="nav-text-btn" data-ag="today">Hoy</button>` + toolbar(), setup: s => {
    s.extraRight = `<button type="button" class="nav-text-btn" data-ag="today">Hoy</button>`;
    s.navbar.classList.add('month-nav'); s.navbar.classList.remove('show-title');
    s.scroller.addEventListener('scroll', () => s.navbar.classList.toggle('show-title', s.scroller.scrollTop > 60), { passive:true });
    const mhead = $('.ag-mhead', s.el), body = $('.ag-mbody', s.el), title = $('.nav-title', s.navbar);
    const render = () => { const [yy, mm] = key.split('-').map(Number);
      mhead.innerHTML = head(key); $('.month-grid', body).innerHTML = monthGrid(yy, mm - 1, sel); $('.ag-month-list', body).innerHTML = monthCards(key);
      const pn = $('.ag-day', body); pn.hidden = true; pn.innerHTML = '';
      title.textContent = `${label(key).name} ${yy}`; };
    // Cambiar de mes en el mismo sitio, con un deslizamiento corto en la dirección de la flecha
    const go = n => {
      key = n === 0 ? TODAY.slice(0, 7) : shift(key, n); sel = null;
      // Salida rápida hacia el lado contrario y entrada desde el lado de la flecha (también en escritorio)
      swap(body, render, n < 0 ? -1 : n > 0 ? 1 : 0);
      history.replaceState(history.state, '', (location.protocol === 'file:' ? '#' : '') + `/agenda/${key}`);
      { const ts = topScreen('agenda'); if (ts && /^\/agenda\/\d{4}-\d{2}$/.test(ts.path)) ts.path = `/agenda/${key}`; }  // la pila sigue a la URL
    };
    const pick = iso => {
      if (iso === sel) iso = null; sel = iso;
      $$('.md', s.el).forEach(b => { const on = b.dataset.day === iso; b.classList.toggle('sel', on); b.setAttribute('aria-pressed', on); });
      $$('.ag-card', s.el).forEach(c => c.classList.toggle('hl', !!iso && c.dataset.days.split(' ').includes(iso)));
      // Panel del día: aparece bajo el calendario con los actos de ese día
      const pn = $('.ag-day', s.el);
      if (!iso || !evs(iso).length) { pn.hidden = true; pn.innerHTML = ''; }
      if (!iso) return;
      if (!evs(iso).length) { sel = null; $$('.md', s.el).forEach(b => { b.classList.remove('sel'); b.setAttribute('aria-pressed', false); }); toast(eventsOn(iso).length ? 'Ningún culto de este tipo ese día' : 'No hay cultos publicados ese día', 'info'); return; }
      const was = !pn.hidden;
      pn.innerHTML = dayPanel(iso); pn.hidden = false;
      if (pn.animate && !prefs.motionOff) pn.animate(was ? [{ opacity:.4 }, { opacity:1 }] : [{ opacity:0, transform:'translateY(-8px) scale(.98)' }, { opacity:1, transform:'none' }], { duration: was ? 180 : 320, easing:'cubic-bezier(.23,1,.32,1)' });
      const r = pn.getBoundingClientRect(), sr = s.scroller.getBoundingClientRect();
      if (r.bottom > sr.bottom - 90) s.scroller.scrollBy({ top: r.bottom - sr.bottom + 110, behavior:'smooth' });
    };
    s.el.addEventListener('click', e => {
      const a = e.target.closest('[data-shift]'); if (a) { go(+a.dataset.shift); return; }
      if (e.target.closest('[data-agd-close]')) { pick(sel); return; }
      const d = e.target.closest('[data-day]'); if (d) { pick(d.dataset.day); return; }
      const ev = e.target.closest('[data-ev]'); if (ev) { openEvent(+ev.dataset.ev, ev.dataset.iso); return; }
      if (e.target.closest('[data-ag=today]')) { e.stopPropagation(); go(0); }
    }, true);
    wireToolbar(s, render);
    longPress(s.el, '[data-ev]', el => { const e = evById(+el.dataset.ev); return e ? [
      { label:'Añadir al calendario', icon:'calPlus', run: () => { downloadICS(e, el.dataset.iso); toast('Añadido al calendario', 'calPlus'); } },
      { label:'Compartir', icon:'share', run: () => share(e.title, `${location.origin}/agenda/${el.dataset.iso}/${e.id}`, toast) },
      { label:'Ver ficha', icon:'info', run: () => openEvent(e.id, el.dataset.iso) }] : []; });
    // Teclado: flechas izquierda/derecha cambian de mes
    s.el.addEventListener('keydown', e => { if (e.target.closest('input')) return; if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); });
    // Pellizcar para volver al año
    const pts = new Map(); let pin = null;
    body.addEventListener('pointerdown', e => { pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()]; pin = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); } });
    body.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); if (pin && pts.size === 2) { const [a, b] = [...pts.values()]; if (Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / pin < 0.7) { pin = null; pts.clear(); back(); } } });
    const up = e => { pts.delete(e.pointerId); if (pts.size < 2) pin = null; };
    body.addEventListener('pointerup', up); body.addEventListener('pointercancel', up);
    if (sel) setTimeout(() => { const iso = sel; sel = null; pick(iso); }, 250);
  }, onShow: () => { if (openId) { const id = openId; openId = null; setTimeout(() => openEvent(id, selISO), 120); } } });
  return s;
}

/* ---------- Hojas: filtros, búsqueda y leyenda ---------- */
function openFilters(done){
  const html = `${section(TYPES.map(t => switchCell({ title:`${tdot(t.id)} ${t.label}`, name:t.id, on:F.active.has(t.id) })), { head:'Tipos de acto' })}
    ${section([`<button type="button" class="cell cell-accent" data-all>Mostrar todos</button>`])}`;
  openSheet({ content:`<div style="padding-top:8px">${html}</div>`, title:'Filtros', label:'Filtros de la agenda', detent:'medium', left:'<span style="width:36px"></span>',
    onMount: c => {
      c.body.addEventListener('change', e => { const s = e.target.closest('[data-switch]'); if (!s) return; s.checked ? F.active.add(s.dataset.switch) : F.active.delete(s.dataset.switch); done(); });
      c.body.addEventListener('click', e => { if (e.target.closest('[data-all]')) { F.active = new Set(TYPE_ORDER); $$('[data-switch]', c.body).forEach(x => x.checked = true); done(); } });
    } });
}
function openLegend(){
  openSheet({ title:'Tipos de acto', label:'Leyenda', detent:'medium', left:'<span style="width:36px"></span>', content:`<div style="padding-top:8px">${section(TYPES.map(t => `<div class="cell">${tdot(t.id)}<span class="cell-body"><span class="cell-title">${t.label}</span></span></div>`), { foot:'Cada tipo tiene su color y su forma. En los días del calendario, un punto por tipo (hasta tres).' })}</div>` });
}
function openSearch(){
  const all = [...new Map(ALL_DATES.flatMap(d => eventsOn(d).map(e => [e.id + '|' + d, { e, d }]))).values()];
  const res = q => { const r = all.filter(({ e }) => !q || norm([e.title, e.hermandad, e.location, e.desc].join(' ')).includes(q)).slice(0, 40); return r.length ? `<div class="group ev-group" style="margin:0 var(--margin)">${r.map(({ e, d }) => evRow(e, d)).join('')}</div>` : `<div class="empty compact">${icon('search', 40)}<h3>Sin resultados</h3><p>Prueba con otra palabra.</p></div>`; };
  openSheet({ title:'Buscar', label:'Buscar actos', detent:'large', left:'<span style="width:36px"></span>', content:`${searchBar('Actos, hermandades, lugares', 'ev')}<div class="search-res">${res('')}</div>`,
    onMount: c => { wireSearch(c.body, q => { $('.search-res', c.body).innerHTML = res(q); }); setTimeout(() => $('input', c.body).focus(), 350);
      c.body.addEventListener('click', e => { const ev = e.target.closest('[data-ev]'); if (ev) openEvent(+ev.dataset.ev, ev.dataset.iso); }); } });
}

Object.assign(__exports, { evRow });
});
__def("js/screens/fototeca.js", function(__exports){
/* =====================================================================
   Fototeca propia de SS Ciudad Real (como Fotos de Apple)
   Un álbum por triduo o culto (data/fototeca.js). Todas las fotos llevan
   la marca de agua: fundido oscuro abajo y el logo blanco.
   Arriba: Cultos (por año) · Todas (pellizco 3/5/7 columnas).
   Debajo: Fijadas y Por hermandad.
   ===================================================================== */
const { swap } = __req("js/motion.js");
const { icon, esc, $, $$, img, slug, cap, fmtLong, fmtShort, plural, HERMS, share, MONTHS } = __req("js/util.js");
const { screen, register, navigate } = __req("js/router.js");
const { prefs, setPref, onPrefs } = __req("js/settings.js");
const { toast, longPress, segmented, moveSeg } = __req("js/ui.js");
const { Spring } = __req("js/spring.js");
const { openViewer } = __req("js/screens/visor.js");
const { profileBtn, cell, section } = __req("js/screens/common.js");
const { cambiosFeature } = __req("js/screens/cambios.js");

const COLS = [3, 5, 7];
let cols = 3;
const TIPO = { culto:'Culto', triduo:'Triduo', quinario:'Quinario', septenario:'Septenario', novena:'Novena', besamanos:'Besamanos', besapies:'Besapiés', traslado:'Traslado', funcion:'Función principal' };

/* Álbumes con su hermandad y sus fotos (los más recientes primero) */
const findHerm = name => { const n = slug(name || ''); return n ? HERMS.find(x => slug(x.h.nombre).includes(n) || slug(x.name).includes(n)) : null; };
const ALBUMS = (typeof ALBUMES !== 'undefined' ? ALBUMES : []).map(a => {
  const herm = findHerm(a.hermandad);
  const album = { ...a, herm, lugar: a.lugar || (herm && herm.h.sede) || '' };
  album.photos = (a.fotos || []).map((f, k) => ({ url:`img/fototeca/${a.id}/${f}`, herm, album, k, credit: a.foto || 'SS Ciudad Real' }));
  return album;
}).sort((a, b) => b.fecha.localeCompare(a.fecha));
const ALL = ALBUMS.flatMap(a => a.photos);
const cover = a => a && (a.photos[a.portada || 0] || a.photos[0]);
const tipo = a => TIPO[a.tipo] || cap(a.tipo || 'Culto');
const when = (a, long) => a.fechaTxt || (long ? fmtLong(a.fecha) : fmtShort(a.fecha));
const soon = a => !a.photos.length;
const sub = a => [a.herm ? a.herm.name : a.hermandad, when(a)].filter(Boolean).join(' · ');
const shortName = n => n.replace(/^(Hermandad|Archicofradía|Cofradía) (de |del )?/i, '');

/* ---------- Piezas ---------- */
function albumCard(a){
  const c = cover(a);
  return `<button type="button" class="album-card" data-go="/fototeca/album/${a.id}" data-album="${a.id}">
    ${c ? `<span class="ph album-media">${img(c.url, 900, { pos:'50% 30%' })}</span>` : `<span class="album-media album-soon"><span class="soon-pill">Próximamente</span>${icon('fototeca', 44)}<span class="soon-txt">Álbum en construcción</span><span class="soon-sub">Las fotos se añadirán muy pronto</span></span>`}
    <span class="album-text"><span class="overline">${esc(tipo(a))} · ${soon(a) ? 'Próximamente' : plural(a.photos.length, 'foto', 'fotos')}</span><span class="album-title">${esc(a.titulo)}</span><span class="album-sub">${esc(sub(a))}</span></span>
  </button>`;
}
function gridHTML(list, start = 0){
  return `<div class="photo-grid cols-${cols}" data-grid>${list.map((p, k) => `<button type="button" class="pg-item ph" data-ph="${start + k}" aria-label="Foto ${k + 1} de ${esc(p.album.titulo)}">${img(p.url, cols === 3 ? 640 : 320)}</button>`).join('')}</div>`;
}
function libraryHTML(mode){
  if (!ALBUMS.length) return `<div class="empty">${icon('fototeca', 44)}<h3>Fototeca en preparación</h3><p>Aquí estarán las fotografías de SS Ciudad Real de cada triduo y culto.</p></div>`;
  if (mode === 'todas') {
    if (!ALL.length) return `<div class="empty">${icon('fototeca', 44)}<h3>Fotos en preparación</h3><p>Muy pronto, las fotografías de los cultos.</p></div>`;
    let k = 0;
    return ALBUMS.filter(a => a.photos.length).map(a => { const html = `<div class="pg-sec"><span class="pg-label glass">${esc(a.titulo)} · ${esc(fmtShort(a.fecha))}</span>${gridHTML(a.photos, k)}</div>`; k += a.photos.length; return html; }).join('');
  }
  // Cultos por meses, del más reciente al más antiguo; los álbumes de cada mes se deslizan de lado
  const months = [...new Set(ALBUMS.map(a => a.fecha.slice(0, 7)))];
  return months.map(m => `<section class="album-year"><h2 class="year-title">${cap(MONTHS[+m.slice(5, 7) - 1])} <span class="c2">${m.slice(0, 4)}</span></h2><div class="album-rail hscroll${ALBUMS.filter(a => a.fecha.startsWith(m)).length === 1 ? ' solo' : ''}">${ALBUMS.filter(a => a.fecha.startsWith(m)).map(albumCard).join('')}</div></section>`).join('');
}

/* Colecciones: Fijadas y Por hermandad */
const hermsWithAlbums = () => [...new Map(ALBUMS.filter(a => a.herm).map(a => [a.herm.id, a.herm])).values()];
function collectionsHTML(){
  const pinned = prefs.pinned.filter(u => ALL.some(p => p.url === u));
  const hs = hermsWithAlbums();
  return `<section class="collection"><button type="button" class="col-head" data-go="/fototeca/fijadas"><h2 class="t-title2">Fijadas</h2>${icon('chevR', 20, 'ca')}</button>
      <div class="col-row hscroll">${pinned.length ? pinned.slice(0, 12).map((u, k) => `<button type="button" class="col-card sq" data-pin="${k}"><span class="ph">${img(u, 320)}</span></button>`).join('') : `<div class="col-empty">${icon('star', 26)}<p>Toca la estrella en el visor para fijar tus fotos favoritas.</p></div>`}</div></section>
    ${hs.length ? `<section class="collection"><div class="col-head"><h2 class="t-title2">Por hermandad</h2></div>
      <div class="col-row hscroll">${hs.map(x => { const own = ALBUMS.filter(a => a.herm && a.herm.id === x.id); const c = own.map(cover).find(Boolean); return `<button type="button" class="col-card" data-go="/fototeca/hermandad/${x.id}"><span class="ph">${img(c ? c.url : x.h.image, 400, { pos:'50% 25%' })}</span><b>${esc(shortName(x.name))}</b><small>${plural(own.length, 'álbum', 'álbumes')}</small></button>`; }).join('')}</div></section>` : ''}`;
}

/* ---------- Raíz ---------- */
register('/fototeca', 'fototeca', () => {
  let mode = 'cultos';
  // Selector Cultos / Todas en la cabecera de la fototeca (fijo al bajar), no flotando sobre los álbumes
  const content = `<div class="cb-widget-wrap cbf-wrap">${cambiosFeature()}</div><div class="lib-seg">${segmented([['cultos','Cultos'],['todas','Todas']], mode, { glass:true, label:'Vista de la fototeca' })}</div><div class="lib" data-lib>${libraryHTML(mode)}</div><div class="cols-wrap" data-cols>${collectionsHTML()}</div><p class="home-foot">Fotografías de SS Ciudad Real</p>`;
  let off = null;
  return screen({ title:'Fototeca', titleAside: profileBtn(), overline:`${plural(ALL.length, 'FOTO', 'FOTOS')} · ${plural(ALBUMS.filter(a => !soon(a)).length, 'CULTO', 'CULTOS')}${ALBUMS.some(soon) ? ` · ${ALBUMS.filter(soon).length} PRÓXIMAMENTE` : ''}`, content, setup: s => {
    const lib = $('[data-lib]', s.el);
    s.el.addEventListener('click', e => {
      const b = e.target.closest('[data-seg]'); if (b) { mode = b.dataset.seg; moveSeg(b.parentElement, mode); swap(lib, () => { lib.innerHTML = libraryHTML(mode); }); return; }
      const p = e.target.closest('[data-ph]'); if (p) { openViewer(ALL, +p.dataset.ph, p); return; }
      const pin = e.target.closest('[data-pin]'); if (pin) { const list = prefs.pinned.map(u => ALL.find(x => x.url === u)).filter(Boolean); openViewer(list, +pin.dataset.pin, pin); }
    });
    pinchGrid(lib);
    longPress(s.el, '[data-ph]', el => photoMenu(ALL[+el.dataset.ph]));
    longPress(s.el, '[data-album]', el => { const a = ALBUMS.find(x => x.id === el.dataset.album); return a ? [
      { label:'Ver álbum', icon:'fototeca', run: () => navigate(`/fototeca/album/${a.id}`) },
      a.herm && { label:'Ver hermandad', icon:'hermandades', run: () => navigate(`/hermandades/${a.herm.id}`) },
      { label:'Compartir', icon:'share', run: () => share(a.titulo, `${location.origin}/fototeca/album/${a.id}`, toast) }].filter(Boolean) : []; });
    off = onPrefs(k => { if (k === 'pinned') $('[data-cols]', s.el).innerHTML = collectionsHTML(); });
  }, onDestroy: () => off && off() });
});

function photoMenu(p){
  if (!p) return [];
  const on = prefs.pinned.includes(p.url);
  return [
    { label: on ? 'Quitar de Fijadas' : 'Fijar', icon:'star', run: () => { setPref('pinned', on ? prefs.pinned.filter(x => x !== p.url) : [p.url, ...prefs.pinned]); toast(on ? 'Quitada de Fijadas' : 'Añadida a Fijadas', 'star'); } },
    { label:'Ver álbum', icon:'fototeca', run: () => navigate(`/fototeca/album/${p.album.id}`) },
    { label:'Compartir', icon:'share', run: () => share(p.album.titulo, `${location.origin}/fototeca/album/${p.album.id}`, toast) }
  ];
}

/* Pellizco: cambia el número de columnas y cada foto viaja a su sitio */
function pinchGrid(root){
  const pts = new Map(); let d0 = 0, done = false;
  root.addEventListener('pointerdown', e => { if (!root.querySelector('[data-grid]')) return; pts.set(e.pointerId, e); if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); done = false; } });
  root.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e);
    if (pts.size !== 2 || done) return;
    const [a, b] = [...pts.values()], r = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / d0, i = COLS.indexOf(cols);
    if (r < 0.75 && i < COLS.length - 1) { done = true; setCols(root, COLS[i + 1]); }
    if (r > 1.33 && i > 0) { done = true; setCols(root, COLS[i - 1]); }
  });
  ['pointerup','pointercancel'].forEach(t => root.addEventListener(t, e => pts.delete(e.pointerId)));
  root.addEventListener('wheel', e => { if (!e.ctrlKey || !root.querySelector('[data-grid]')) return; e.preventDefault(); const i = COLS.indexOf(cols); if (e.deltaY > 0 && i < 2) setCols(root, COLS[i + 1]); if (e.deltaY < 0 && i > 0) setCols(root, COLS[i - 1]); }, { passive:false });
}
function setCols(root, n){
  const items = $$('.pg-item', root), vis = items.filter(it => { const r = it.getBoundingClientRect(); return r.bottom > -200 && r.top < innerHeight + 200; });
  const before = new Map(vis.map(it => [it, it.getBoundingClientRect()]));
  cols = n; $$('[data-grid]', root).forEach(g => { g.className = `photo-grid cols-${n}`; });
  if (prefs.motionOff) return;
  vis.forEach(it => {
    const a = before.get(it), b = it.getBoundingClientRect(); if (!b.width) return;
    const dx = a.left - b.left, dy = a.top - b.top, sc = a.width / b.width;
    const sp = new Spring({ value:0, response:0.42, damping:0.86, onUpdate: p => { it.style.transform = `translate3d(${dx * (1 - p)}px,${dy * (1 - p)}px,0) scale(${sc + (1 - sc) * p})`; }, onRest: () => { it.style.transform = ''; } });
    it.style.transformOrigin = '0 0'; sp.to(1);
  });
}

/* ---------- Álbum de un culto ---------- */
register('/fototeca/album/([^/]+)', 'fototeca', id => {
  const a = ALBUMS.find(x => x.id === id); if (!a) return null;
  const c = cover(a), hname = a.herm ? a.herm.name : a.hermandad;
  const info = [
    cell({ icon:['agenda','red'], title:esc(cap(when(a, true))), sub:esc(tipo(a)), chev:false }),
    a.lugar ? cell({ icon:['church','gold'], title:esc(a.lugar), sub:'Lugar', chev:false }) : '',
    hname ? cell({ icon:['hermandades','purple'], title:esc(hname), sub:'Hermandad', go: a.herm ? `/hermandades/${a.herm.id}` : '', chev: !!a.herm }) : '',
    a.foto ? cell({ icon:['fototeca','blue'], title:esc(a.foto), sub:'Fotografía', chev:false, href:a.fotoUrl || '', external:!!a.fotoUrl }) : ''
  ].filter(Boolean);
  const content = `
    <header class="album-hero${c ? '' : ' no-cover'}${soon(a) ? ' is-soon' : ''}">
      ${c ? `<div class="ah-media ph">${img(c.url, 1400, { eager:true, pos:'50% 28%', ws:[640, 1000, 1400], sizes:'100vw' })}</div>` : ''}
      <div class="ah-text">
        <p class="ah-over">${esc(tipo(a)).toUpperCase()} · ${soon(a) ? 'PRÓXIMAMENTE' : plural(a.photos.length, 'FOTO', 'FOTOS')}</p>
        <h1 class="ah-title">${esc(a.titulo)}</h1>
        ${hname ? `<p class="ah-sub">${esc(hname)}</p>` : ''}
      </div>
    </header>
    <div class="action-row ah-actions">
      ${a.herm ? `<button type="button" class="action" data-go="/hermandades/${a.herm.id}">${icon('hermandades', 22)}<span>Hermandad</span></button>` : ''}
      ${a.photos.length ? `<button type="button" class="action" data-ph="0">${icon('fototeca', 22)}<span>Ver fotos</span></button>` : ''}
      <button type="button" class="action" data-act="share">${icon('share', 22)}<span>Compartir</span></button>
    </div>
    ${section(info)}
    ${a.photos.length ? `<div class="album-mosaic">${a.photos.map((p, k) => `<button type="button" class="am-item ph" data-ph="${k}" aria-label="Foto ${k + 1} de ${a.photos.length}">${img(p.url, 640, { ws:[640, 1350], sizes:'(min-width:760px) 25vw, 50vw' })}</button>`).join('')}</div>`
      : `<div class="empty">${icon('fototeca', 44)}<span class="soon-pill static">Próximamente</span><h3>Álbum en construcción</h3><p>${a.fecha > new Date().toISOString().slice(0, 10) ? 'SS Ciudad Real estará en este culto. Las fotografías llegarán aquí muy pronto.' : 'Estamos preparando las fotografías de este culto. Muy pronto, aquí.'}</p></div>`}
    <p class="home-foot">${soon(a) ? 'Álbum en construcción · SS Ciudad Real' : `${plural(a.photos.length, 'fotografía', 'fotografías')} de ${esc(a.foto || 'SS Ciudad Real')}`}</p>`;
  return screen({ title:a.titulo, navTitle: tipo(a), large:false, grouped:true, clearNav:!!c, content, setup: s => {
    if (c) {
      s.el.classList.add('has-stretch');
      const head = $('.album-hero', s.el), pic = $('.ah-media img', s.el), nav = s.navbar; nav.classList.add('over-photo'); nav.classList.remove('show-title');
      s.scroller.addEventListener('scroll', () => {
        const y = s.scroller.scrollTop, hH = head.offsetHeight;
        pic.style.transform = y < 0 ? `scale(${1 + -y / hH})` : `translateY(${y * 0.3}px)`;
        const solid = y > hH - 110; nav.classList.toggle('solid', solid); nav.classList.toggle('show-title', solid); nav.classList.toggle('over-photo', !solid);
      }, { passive:true });
    }
    s.el.addEventListener('click', e => {
      const p = e.target.closest('[data-ph]'); if (p) { openViewer(a.photos, +p.dataset.ph, p.classList.contains('am-item') ? p : $('.am-item', s.el)); return; }
      if (e.target.closest('[data-act=share]')) share(a.titulo, `${location.origin}/fototeca/album/${a.id}`, toast);
    });
    longPress(s.el, '.am-item', el => photoMenu(a.photos[+el.dataset.ph]));
  } });
});

/* ---------- Álbumes de una hermandad y fotos fijadas ---------- */
register('/fototeca/hermandad/([^/]+)/([^/]+)', 'fototeca', (j, hs) => {
  const list = ALBUMS.filter(a => a.herm && a.herm.id === `${j}/${hs}`); if (!list.length) return null;
  return screen({ title:shortName(list[0].herm.name), large:false, content:`<div class="album-list" style="padding-top:8px">${list.map(albumCard).join('')}</div>` });
});
register('/fototeca/fijadas', 'fototeca', () => {
  const list = prefs.pinned.map(u => ALL.find(x => x.url === u)).filter(Boolean);
  return screen({ title:'Fijadas', large:false, content: list.length ? gridHTML(list) : `<div class="empty">${icon('star', 44)}<h3>Sin fotos fijadas</h3><p>En el visor, toca la estrella para fijar tus fotos favoritas.</p></div>`,
    setup: s => s.el.addEventListener('click', e => { const p = e.target.closest('[data-ph]'); if (p) openViewer(list, +p.dataset.ph, p); }) });
});

Object.assign(__exports, { photoMenu });
});
__def("js/mapa.js", function(__exports){
/* =====================================================================
   Mapas de recorridos (callejero propio en SVG) y galería curvada
   Código heredado de la versión anterior, adaptado a módulo.
   ===================================================================== */
const { esc, cld, icon: icon2 } = __req("js/util.js");
const GAL = {};
const icon = (n, s) => icon2(n === 'moon' ? 'moon' : n === 'sun' ? 'sun' : n, s);
/* =====================================================================
   GALERÍA CURVADA: una fila de fotos que gira por dentro de un cilindro.
   El centro mira de frente, los extremos se curvan hacia ti y se funden.
   Cada foto se corta en tiras verticales (caras planas del cilindro) y la
   foto entera gira con una sola animación, así las tiras nunca se separan.
   ===================================================================== */
const CB_CAMERA = 1.6, CB_MAXW = 55;
const cbArc = b => (CB_CAMERA - 1 + Math.cos(b)) / (2 * CB_CAMERA * Math.sin(b));
function bandItems(key){
  if (key === 'all') {
    const out = [];
    HERMANDADES_DATA.forEach(j => j.items.forEach((h, i) => {
      if (out.some(o => o.src === h.image)) return;
      out.push({ src:h.image, name:'data-herm-band', val:`${j.jornada}|${i}`, label:h.nombre });
    }));
    return out;
  }
  return (GAL[key] || []).map((src, k) => ({ src, name:'data-lightbox', val:`${key}|${k}` }));
}
function curvedBand(el, items, o){
  const opt = Object.assign({ speed:4, tileHeight:80, aspect:3/4, gap:6, curve:70, fade:14 }, o || {});
  if (!items.length) return;
  const bend = Math.min(85, Math.max(5, opt.curve)) * Math.PI / 180;
  el.style.setProperty('--fade', opt.fade + '%');
  let lastW = 0, lastH = 0, dur = 0, cols = 0, R = 0, pitchDeg = 0;
  const reduce = () => document.documentElement.classList.contains('reduce-motion');
  const anims = () => [...el.querySelectorAll('.cband-tile')].flatMap(t => t.getAnimations());
  /* Cuando una foto da la vuelta (ya fuera de la vista) toma la siguiente de la lista */
  const syncTile = tile => {
    const a = tile.getAnimations()[0]; if (!a) return;
    const it = Math.floor(a.effect.getComputedTiming().currentIteration || 0);
    if (+tile.dataset.it === it) return;
    tile.dataset.it = it;
    const n = (((+tile.dataset.base + it * cols) % items.length) + items.length) % items.length, x = items[n];
    tile.setAttribute(x.name, x.val); tile.dataset.idx = n;
    if (x.label) tile.dataset.label = x.label;
    const src = cld(x.src, tile.__w);
    tile.querySelectorAll('img').forEach(img => { if (img.getAttribute('src') !== src) img.src = src; });
  };
  const build = () => {
    // Aún sin montar: se espera; si ya estuvo en pantalla y se quitó, se limpia
    if (!el.isConnected) { if (el.__cbLive) cleanup(); return; }
    el.__cbLive = true;
    const W = el.clientWidth, H = el.clientHeight;
    if (!W || !H) return;
    // Solo se reconstruye si cambia de verdad el tamaño (no por la barra del navegador)
    if (Math.abs(W - lastW) < 40 && Math.abs(H - lastH) < 40) return;
    lastW = W; lastH = H;
    const slices = W < 600 ? 8 : W < 1024 ? 12 : 16;     // tiras adaptativas: menos capas en móvil
    const th = Math.min(opt.tileHeight / 100 * H, (CB_MAXW / 100 * W) / opt.aspect);
    R = W * cbArc(bend);
    const deg = r => r * 180 / Math.PI;
    const unit = deg(th / R), pitch = (opt.aspect + opt.gap / 100) * unit;
    const limit = deg(bend) + opt.aspect * unit / 2;
    cols = Math.min(60, Math.max(2, Math.ceil(2 * limit / pitch)));
    pitchDeg = pitch;
    const sweep = cols * pitch / 2;
    const tw = th * opt.aspect, sw = tw / slices, sa = (opt.aspect * unit) / slices;
    const id = 'cb' + Math.random().toString(36).slice(2, 8);
    dur = cols * opt.speed;
    // La foto se pide al tamaño al que se ve (×2 en pantallas retina), no siempre a 700 px
    const pw = Math.min(900, Math.ceil(tw * Math.min(2, window.devicePixelRatio || 1) / 100) * 100);
    const rot = a => `translateZ(${R.toFixed(2)}px) rotateY(${a.toFixed(4)}deg) translateZ(${(-R).toFixed(2)}px)`;
    let html = `<style>@keyframes ${id}{from{transform:${rot(-sweep)}}to{transform:${rot(sweep)}}}</style>
      <div class="cband-stage" style="perspective:${(CB_CAMERA * R).toFixed(1)}px;perspective-origin:50% 50%"><div class="cband-orbit" style="top:50%">`;
    for (let t = 0; t < cols; t++) {
      const it = items[t % items.length];
      html += `<div class="cband-tile" ${it.name}="${esc(it.val)}" data-idx="${t % items.length}" data-base="${t % items.length}" data-it="0"${it.label ? ` data-label="${esc(it.label)}"` : ''} style="animation-name:${id};animation-duration:${dur}s;animation-delay:${(-t * opt.speed).toFixed(2)}s;margin-top:${(-th / 2).toFixed(1)}px">`;
      for (let k = 0; k < slices; k++) {
        const phi = -((k + 0.5) - slices / 2) * sa;
        const rad = k === 0 ? 'border-radius:14px 0 0 14px;' : k === slices - 1 ? 'border-radius:0 14px 14px 0;' : '';
        html += `<div class="cband-strip" style="width:${(sw + 1).toFixed(2)}px;height:${th.toFixed(1)}px;left:${(-sw / 2).toFixed(2)}px;${rad}transform:${rot(phi)}"><img src="${cld(it.src, pw)}" alt="" decoding="async" style="width:${tw.toFixed(1)}px;left:${(-k * sw).toFixed(2)}px"></div>`;
      }
      html += `</div>`;
    }
    html += `</div></div>`;
    el.innerHTML = html;
    el.querySelectorAll('.cband-tile').forEach(tile => { tile.__w = pw; tile.addEventListener('animationiteration', () => syncTile(tile)); });
    if (paused) anims().forEach(a => a.pause());
  };

  /* ---------- Control: arrastre con inercia, rueda, teclado y pausa ---------- */
  let paused = false, drag = null, inertia = 0, moved = false, hoverPause = false;
  const msPerPx = () => (dur * 1000) / ((cols * pitchDeg) / 360 * 2 * Math.PI * R || 1);   // 1 px de dedo ≈ 1 px de cilindro
  const shift = ms => { anims().forEach(a => { a.currentTime = (a.currentTime || 0) + ms; }); el.querySelectorAll('.cband-tile').forEach(syncTile); };
  const pause = () => { anims().forEach(a => a.pause()); };
  const resume = () => { if (paused || hoverPause || reduce() || el.classList.contains('is-paused')) return; anims().forEach(a => a.play()); };
  const stopInertia = () => { if (inertia) cancelAnimationFrame(inertia); inertia = 0; };
  el.addEventListener('pointerdown', e => {
    if (drag || e.button > 0) return;                    // un solo dedo: los demás no hacen saltar el giro
    stopInertia(); pause();
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, last:e.clientX, t:performance.now(), v:0, axis:null };
    moved = false;
  });
  el.addEventListener('pointermove', e => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.axis && Math.hypot(dx, dy) > 6) { drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (drag.axis === 'x') { try { el.setPointerCapture(e.pointerId); } catch (err) {} } }
    if (drag.axis !== 'x') return;
    moved = true;
    const now = performance.now(), step = e.clientX - drag.last;
    drag.v = step / Math.max(1, now - drag.t); drag.last = e.clientX; drag.t = now;
    shift(-step * msPerPx());
  });
  const release = e => {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const v = drag.axis === 'x' ? drag.v : 0; drag = null;
    if (Math.abs(v) < 0.05) { resume(); return; }
    // Inercia: sigue girando y frena poco a poco hasta la velocidad normal
    let vel = v * 16, last = performance.now();
    const tick = now => {
      const f = Math.min(3, (now - last) / 16); last = now;
      shift(-vel * f * msPerPx()); vel *= Math.pow(0.94, f);
      if (Math.abs(vel) > 0.3) inertia = requestAnimationFrame(tick); else { inertia = 0; resume(); }
    };
    inertia = requestAnimationFrame(tick);
  };
  el.addEventListener('pointerup', release); el.addEventListener('pointercancel', release);
  // Tras arrastrar no se abre la foto que quedó bajo el dedo
  el.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  // Ratón: se detiene al pasar por encima y la rueda horizontal la gira
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') { hoverPause = true; pause(); } });
    el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hoverPause = false; if (!drag && !inertia) resume(); } });
    el.addEventListener('wheel', e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); shift(e.deltaX * msPerPx()); } }, { passive:false });
  }
  // Teclado: flechas giran una foto, Intro abre la del centro, Espacio pausa o sigue
  el.tabIndex = 0;
  el.setAttribute('role', 'region');
  el.setAttribute('aria-roledescription', 'galería giratoria');
  if (!el.getAttribute('aria-label')) el.setAttribute('aria-label', 'Galería de fotos');
  const centre = () => {
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2;
    let best = null, bd = Infinity;
    // La pieza no tiene tamaño propio: se mide su tira central
    el.querySelectorAll('.cband-tile').forEach(t => { const s = t.children; const m = s[s.length >> 1]; if (!m) return; const b = m.getBoundingClientRect(); if (!b.width) return; const d = Math.abs(b.left + b.width / 2 - cx); if (d < bd) { bd = d; best = t; } });
    return best;
  };
  el.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault(); stopInertia(); pause(); paused = true;
      const ms = (e.key === 'ArrowRight' ? 1 : -1) * opt.speed * 1000;
      const sp = { p:0 }, from = performance.now(), D = reduce() ? 1 : 320;
      const step = now => { const k = Math.min(1, (now - from) / D), ease = 1 - Math.pow(1 - k, 3), d = (ease - sp.p) * ms; sp.p = ease; shift(d); if (k < 1) requestAnimationFrame(step); else { const t = centre(); if (t && t.dataset.label) el.setAttribute('aria-label', t.dataset.label); } };
      requestAnimationFrame(step);
    } else if (e.key === 'Enter') { const t = centre(); if (t) { e.preventDefault(); t.click(); } }
    else if (e.key === ' ') { e.preventDefault(); paused = !paused; paused ? pause() : resume(); }
  });
  el.addEventListener('blur', () => { if (paused) { paused = false; resume(); } });

  const ro = new ResizeObserver(build); ro.observe(el);
  let vis = null;
  if ('IntersectionObserver' in window) {
    vis = new IntersectionObserver(es => es.forEach(e => { el.classList.toggle('is-paused', !e.isIntersecting); if (e.isIntersecting) resume(); else pause(); }));
    vis.observe(el);
  }
  function cleanup(){ ro.disconnect(); vis && vis.disconnect(); stopInertia(); }
  build();
}
function initBands(root){
  (root || document).querySelectorAll('[data-band]').forEach(el => {
    const key = el.dataset.band;
    curvedBand(el, bandItems(key), key === 'all' ? { speed:3.6, tileHeight:60, curve:72 } : { speed:4.2, tileHeight:62, curve:64 });
  });
}



/* =====================================================================
   MAPAS DE RECORRIDOS POR JORNADA
   Fondo: callejero de OpenStreetMap con estilo CARTO (claro de día,
   oscuro de noche). Encima, el trazado de cada hermandad dibujado por
   sus calles, con la hora de salida y la de entrada.
   ===================================================================== */
const ROUTE_COLORS = ['#D4AF37','#E05A5A','#5B9BF0','#A877E8','#4FC48F','#F08A3C','#E86AB0','#3FC3CF'];
function decodePoly(str){
  let i = 0, lat = 0, lon = 0; const pts = [];
  while (i < str.length) {
    for (const k of [0,1]) {
      let shift = 0, res = 0, b;
      do { b = str.charCodeAt(i++) - 63; res |= (b & 31) << shift; shift += 5; } while (b >= 32);
      const d = (res & 1) ? ~(res >> 1) : (res >> 1);
      if (k === 0) lat += d; else lon += d;
    }
    pts.push([lat / 1e5, lon / 1e5]);
  }
  return pts;
}
const TILE = 256;
const projX = (lon, z) => (lon + 180) / 360 * TILE * 2 ** z;
const projY = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE * 2 ** z; };

/* Un mapa: lista de "vistas" (día / noche / madrugada); cada vista tiene sus recorridos */
function mapHTML(map){
  const id = 'map-' + map.id;
  const views = map.views;
  const tabs = views.length > 1 ? `<div class="map-seg" role="tablist" aria-label="Vista del mapa">${views.map((v,i) => `<button type="button" role="tab" data-mapview="${id}|${i}" aria-selected="${i===0}">${icon(v.mode === 'night' ? 'moon' : 'sun', 15)} ${esc(v.label)}</button>`).join('')}</div>` : '';
  return `<section class="map-card" id="${id}" data-map="${esc(map.id)}" aria-label="${esc(map.title)}">
    <div class="map-head"><h3 class="map-title">${esc(map.title)}</h3>${tabs}</div>
    <div class="map-frame" data-frame></div>
    <ul class="map-legend" data-legend></ul>
    <p class="map-attr">${map.attr ? esc(map.attr) : `Recorridos y horarios de la Semana Santa 2026, orientativos para 2027. Callejero © colaboradores de OpenStreetMap.`}</p>
  </section>`;
}
/* Callejero del centro de Ciudad Real (OpenStreetMap), dibujado como SVG propio */

let STREETS_W = null;   // calles ya proyectadas (se calcula una sola vez)
function streetsWorld(){
  if (!STREETS_W) {
    const pr = s => decodePoly(s).map(([la, lo]) => [projX(lo, 0), projY(la, 0)]);
    STREETS_W = { major: STREETS.major.split(' ').map(pr), minor: STREETS.minor.split(' ').map(pr) };
  }
  return STREETS_W;
}
function renderMapView(el, map, vi){
  const view = map.views[vi];
  el.dataset.mode = view.mode;
  const routes = view.routes.map((r, i) => ({ ...r, pts: decodePoly(ROUTES_GEO[r.geo] || ''), color: r.color || ROUTE_COLORS[i % ROUTE_COLORS.length] })).filter(r => r.pts.length > 1);
  const frame = el.querySelector('[data-frame]');
  if (!routes.length) { frame.innerHTML = '<div class="empty">Recorrido no disponible.</div>'; el.querySelector('[data-legend]').innerHTML = ''; return; }
  // Encaje: el conjunto de recorridos ocupa ~76 % del recuadro
  let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
  routes.forEach(r => r.pts.forEach(([la, lo]) => { const x = projX(lo, 0), y = projY(la, 0); minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }));
  const W = 1000, H = 1000;
  const sc = 760 / Math.max(maxX - minX, maxY - minY, 1e-7);
  const x0 = (minX + maxX) / 2 * sc - W / 2, y0 = (minY + maxY) / 2 * sc - H / 2;
  const mPerUnit = 121700 / sc;                      // metros por unidad del SVG a esta latitud
  const wMin = Math.max(2.2, 7 / mPerUnit), wMaj = Math.max(4, 13 / mPerUnit);
  const inView = l => l.some(([x, y]) => { const X = x * sc - x0, Y = y * sc - y0; return X > -60 && X < W + 60 && Y > -60 && Y < H + 60; });
  const pts = l => l.map(([x, y]) => (x * sc - x0).toFixed(1) + ',' + (y * sc - y0).toFixed(1)).join(' ');
  const sw = streetsWorld();
  const minor = sw.minor.filter(inView).map(l => `<polyline points="${pts(l)}"/>`).join('');
  const major = sw.major.filter(inView).map(l => `<polyline points="${pts(l)}"/>`).join('');
  const pt = (la, lo) => [projX(lo, 0) * sc - x0, projY(la, 0) * sc - y0];
  const n = routes.length;
  let lines = '', marks = '';
  routes.forEach((r, i) => {
    const off = (i - (n - 1) / 2) * 4.5;    // separa un poco los trazados que comparten calles
    const p = r.pts.map(([la, lo]) => pt(la, lo).map(v => (v + off).toFixed(1)).join(',')).join(' ');
    lines += `<polyline points="${p}" class="rt-halo"/><polyline points="${p}" class="rt-line" style="stroke:${r.color};--d:${(i * 0.25).toFixed(2)}s" pathLength="1"/>`;
    const [sx, sy] = pt(...r.pts[0]).map(v => v + off), [ex, ey] = pt(...r.pts[r.pts.length - 1]).map(v => v + off);
    if (Math.hypot(ex - sx, ey - sy) > 18) marks += `<g class="rt-mark rt-end"><rect x="${(ex - 11).toFixed(1)}" y="${(ey - 11).toFixed(1)}" width="22" height="22" rx="6" style="stroke:${r.color}"/></g>`;
    marks += `<g class="rt-mark"><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="17" style="fill:${r.color}"/><text x="${sx.toFixed(1)}" y="${(sy + 6).toFixed(1)}">${i + 1}</text></g>`;
  });
  const lm = [...LANDMARKS, ...(map.landmarks || [])].map(([name, la, lo]) => { const [x, y] = pt(la, lo); return (x > 30 && x < W - 30 && y > 30 && y < H - 30) ? `<g class="lm"><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4"/><text x="${(x + 9).toFixed(1)}" y="${(y - 8).toFixed(1)}">${name}</text></g>` : ''; }).join('');
  frame.innerHTML = `<svg class="map-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Mapa de ${esc(view.label)}: ${esc(routes.map(r => r.name).join(', '))}">
    <rect class="mp-bg" width="${W}" height="${H}"/>
    <g class="mp-minor" style="stroke-width:${wMin.toFixed(1)}">${minor}</g>
    <g class="mp-major" style="stroke-width:${wMaj.toFixed(1)}">${major}</g>
    ${lm}${lines}${marks}
    <g class="mp-north" transform="translate(${W - 52},52)"><circle r="22"/><path d="M0-13 6 6 0 2-6 6z"/><text y="-28">N</text></g>
  </svg>`;
  el.querySelector('[data-legend]').innerHTML = routes.map((r, i) => `<li><span class="lg-dot" style="background:${r.color}">${i + 1}</span><span class="lg-name">${esc(r.name)}</span><span class="lg-time">${icon('clock', 13)} Salida ${esc(r.out)} · Entrada ${esc(r.in)}</span></li>`).join('');
  el.querySelectorAll('[data-mapview]').forEach(b => b.setAttribute('aria-selected', b.dataset.mapview.endsWith('|' + vi)));
}

Object.assign(__exports, { GAL, bandItems, curvedBand, initBands, mapHTML, renderMapView });
});
__def("js/screens/hermandades.js", function(__exports){
/* =====================================================================
   Hermandades (estilo Contactos y Música)
   ===================================================================== */
const { icon, esc, $, $$, img, cld, slug, titleCase, isMissing, HERMS, hermById, JF, salida, entrada, procDateFor, fmtLong, fmtShort, timelineRows, share, parseISO, MONTHS, TODAY, nextSS, evDates, timeOf, directionsURL, downloadICS, store } = __req("js/util.js");
const { screen, register, navigate } = __req("js/router.js");
const { prefs, setPref } = __req("js/settings.js");
const { toast, longPress, openSheet, segmented, moveSeg } = __req("js/ui.js");
const { cell, section, searchBar, wireSearch, norm, profileBtn } = __req("js/screens/common.js");
const { openViewer } = __req("js/screens/visor.js");
const { curvedBand } = __req("js/mapa.js");
const { swap } = __req("js/motion.js");
const { CITAS, PASOS: PASOS_ENS, ensIcon } = __req("js/screens/ensayos.js");
const { openEvent } = __req("js/screens/evento.js");
const { cambiosHerm, wireCambios } = __req("js/screens/cambios.js");

/* Una entrada por hermandad (las que salen dos jornadas aparecen en cada una en «Por jornada») */
const ALL = (() => { const seen = new Set(); return HERMS.filter(x => { const k = slug(x.name); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.name.localeCompare(b.name, 'es')); })();
const short = n => n.replace(/^(Real |Pontificia |Ilustre )*(Hermandad|Archicofradía|Cofradía) (y Cofradía )?(de |del )?/i, '');

/* ---------- Lista por jornadas: fichas a foto completa, dos por fila, con la hora de salida encima ---------- */
const WDS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MON3 = i => MONTHS[i].slice(0, 3);
const sedeCorta = t => (t || '').replace(/^(Parroquia|Iglesia|Convento|Capilla|Ermita|Santuario|Basílica|Catedral) (de |del |de la |de los |de las )?/i, '').replace(/^Nuestra Señora/, 'Ntra. Sra.');
const hcard = x => {
  const h = x.h, sal = salida(h), sede = sedeCorta(h.sede);
  const mine = prefs.hermandad && slug(hermById(prefs.hermandad)?.name || '') === slug(x.name);
  return `<button type="button" class="h-card hc" data-go="/hermandades/${x.id}" data-herm="${x.id}" role="listitem">
    <span class="hc-media ph"${h.cardK ? ` style="--ck:${h.cardK}"` : ''}>${img(h.image, 640, { ws:[400, 640, 900], sizes:'(min-width:1200px) 260px, (min-width:700px) 30vw, 46vw', pos:h.imagePos || '50% 22%', alt:esc(h.titulares || x.name) })}</span>
    <span class="hc-shade"></span>
    ${sal ? `<span class="hc-time tnum">${sal}<small>h</small></span>` : ''}${mine ? `<span class="hc-mine">${icon('star', 14)}</span>` : ''}
    <span class="hc-body">
      <span class="hc-name">${esc(h.nombreCorto || short(x.name))}</span>
      ${sede ? `<span class="hc-sede">${esc(sede)}</span>` : ''}
    </span></button>`;
};
const jdate = jn => { const f = JF[jn]; if (!f) return ''; const ds = (f.isos || [f.iso]).map(parseISO); const d = ds[0];
  return ds.length > 1 && ds[ds.length - 1].getMonth() === d.getMonth() ? `${d.getDate()}–${ds[ds.length - 1].getDate()} ${MON3(d.getMonth())}` : `${WDS[d.getDay()]} ${d.getDate()} ${MON3(d.getMonth())}`; };
const jtabs = cur => `<div class="jtabs" role="tablist" aria-label="Jornadas">${HERMANDADES_DATA.map(j => `<button type="button" role="tab" class="jtab" data-jornada="${esc(j.jornada)}" aria-selected="${j.jornada === cur}"><small>${jdate(j.jornada)}</small>${titleCase(j.jornada)}</button>`).join('')}</div>`;
function jornadaView(jn){
  const j = HERMANDADES_DATA.find(x => x.jornada === jn), f = JF[jn];
  const list = HERMS.filter(x => x.j === jn), first = list.map(x => salida(x.h)).filter(Boolean).sort()[0];
  return `<div class="jinfo jhead"><p class="jhead-over">${f ? esc(f.txt) : ''}</p><h2 class="jinfo-title">${titleCase(jn)}</h2>
    <p class="jhead-stats"><span><b class="tnum">${j.items.length}</b> ${j.items.length === 1 ? 'hermandad' : 'hermandades'}</span>${first ? `<span>Primera salida <b class="tnum">${first} h</b></span>` : ''}</p></div>
    <div class="hgrid hc-grid" role="list" aria-label="Hermandades de ${titleCase(jn)}">${list.map(hcard).join('')}</div>`;
}
/* ---------- Hermandades de gloria ---------- */
const GL = typeof GLORIA !== 'undefined' ? GLORIA : [];
const gloriaById = id => GL.find(g => g.id === id);
const gPic = (g, w, pos) => g.image ? img(g.image, w, { pos: pos || g.imagePos || '50% 22%', alt:esc(g.titulares || g.nombre) }) : `<span class="g-nopic">${icon('church', 44)}</span>`;
const gcard = g => { const fe = g.titulos && g.titulos[0] && g.titulos[0].fecha ? g.titulos[0].fecha.split(',')[0] : '';
  return `<button type="button" class="h-card hc" data-go="/hermandades/gloria/${g.id}" role="listitem">
    <span class="hc-media ph">${gPic(g, 640)}</span>
    <span class="hc-shade"></span>
    ${fe ? `<span class="hc-time hc-date">${esc(fe)}</span>` : ''}
    <span class="hc-body">
      <span class="hc-name">${esc(g.nombre)}</span>
      ${g.sede ? `<span class="hc-sede">${esc(sedeCorta(g.sede))}</span>` : ''}
    </span></button>`; };
const gloriaView = () => `<div class="jinfo jhead"><p class="jhead-over">Durante todo el año</p><h2 class="jinfo-title">Hermandades de gloria</h2><p class="jhead-stats"><span><b class="tnum">${GL.length}</b> hermandades</span><span>Fiestas y procesiones</span></p></div>
    <div class="hgrid hc-grid" role="list" aria-label="Hermandades de gloria">${GL.map(gcard).join('')}</div>`;

function searchView(q){
  const r = ALL.filter(x => norm(`${x.name} ${x.h.titulares || ''} ${x.h.sede || ''} ${x.j}`).includes(q));
  const g = GL.filter(x => norm(`${x.nombre} ${x.completo || ''} ${x.titulares || ''} ${x.sede || ''}`).includes(q)), n = r.length + g.length;
  return n ? `<p class="jinfo-sub hsearch-count">${n} ${n === 1 ? 'resultado' : 'resultados'}</p><div class="hgrid hc-grid">${r.map(hcard).join('')}${g.map(gcard).join('')}</div>` : `<p class="empty-note">No hay ninguna hermandad que coincida.</p>`;
}
/* La jornada que viene (o la primera si ya pasó la Semana Santa) */
function firstJornada(){
  const t = new Date().toISOString().slice(0, 10);
  const j = HERMANDADES_DATA.find(x => JF[x.jornada] && (JF[x.jornada].isos || [JF[x.jornada].iso]).some(d => d >= t));
  return (j || HERMANDADES_DATA[0]).jornada;
}

register('/hermandades', 'hermandades', () => {
  let cur = firstJornada(), q = '', tipo = 'penitencia';   // siempre se abre en Penitencia
  const content = `${searchBar('Buscar hermandad, titular o sede', 'herm')}
    <div class="seg-wrap herm-seg">${segmented([['penitencia', 'Penitencia'], ['gloria', 'Gloria']], tipo, { glass:true, label:'Tipo de hermandad' })}</div>
    <div class="jtabs-wrap"${tipo === 'gloria' ? ' hidden' : ''}>${jtabs(cur)}</div>
    <div class="herm-view">${tipo === 'gloria' ? gloriaView() : jornadaView(cur)}</div>`;
  return screen({ title:'Hermandades', titleAside: profileBtn(), content, setup: s => {
    s.el.classList.add('herm-list');
    const view = $('.herm-view', s.el), tabs = $('.jtabs-wrap', s.el);
    const segW = $('.herm-seg', s.el);
    const paint = () => { view.innerHTML = q ? searchView(q) : tipo === 'gloria' ? gloriaView() : jornadaView(cur); tabs.hidden = !!q || tipo === 'gloria'; segW.hidden = !!q; };
    const show = (anim = true) => anim ? swap(view, paint) : paint();
    wireSearch(s.el, v => { q = v; show(false); });
    s.el.addEventListener('click', e => {
      const sg = e.target.closest('[data-seg]');
      if (sg) { tipo = sg.dataset.seg; moveSeg(sg.parentElement, tipo); show(); if (tipo === 'penitencia') requestAnimationFrame(() => { const a = $('.jtab[aria-selected=true]', s.el); if (a) a.scrollIntoView({ inline:'center', block:'nearest' }); }); return; }
      const t = e.target.closest('[data-jornada]'); if (!t) return;
      cur = t.dataset.jornada; $$('.jtab', s.el).forEach(b => b.setAttribute('aria-selected', b === t));
      t.scrollIntoView({ inline:'center', block:'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      show();
    });
    longPress(s.el, '[data-herm]', el => hermMenu(hermById(el.dataset.herm)));
    requestAnimationFrame(() => { const a = $('.jtab[aria-selected=true]', s.el); if (a) a.scrollIntoView({ inline:'center', block:'nearest' }); });
  } });
});

function hermMenu(x){
  if (!x) return [];
  const mine = prefs.hermandad === x.id;
  return [
    { label:'Ver ficha', icon:'chevR', run: () => navigate(`/hermandades/${x.id}`) },
    { label: mine ? 'Quitar de Mi hermandad' : 'Mi hermandad', icon:'star', run: () => { setPref('hermandad', mine ? null : x.id); toast(mine ? 'Sin hermandad' : 'Hermandad guardada', 'star'); } },
    { label:'Compartir', icon:'share', run: () => share(x.name, `${location.origin}/hermandades/${x.id}`, toast) }
  ];
}

/* ---------- Ficha de hermandad ---------- */
/* Portada a sangre, papeleta de salida, titulares, datos en losetas, itinerario,
   ensayos de su cuadrilla, sus próximos actos y la galería que gira. */
const WD3 = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const STOP = new Set(['nuestra', 'senora', 'nuestro', 'senor', 'padre', 'santisima', 'santisimo', 'maria', 'jesus', 'cristo', 'virgen', 'viernes', 'jueves', 'domingo', 'manana', 'tarde', 'noche', 'hermandad', 'cofradia', 'archicofradia', 'real', 'pontificia', 'ilustre', 'ntra', 'stma']);
const keyWords = t => [...new Set(slug(t).split('-').filter(w => w.length > 3 && !STOP.has(w)))];
const sameHerm = (a, b) => a && b && slug(a.name) === slug(b.name);
/* Sus actos en la agenda (cultos, besamanos…) a partir de hoy */
function actsFor(x){
  // Por palabras clave: «Real Cofradía de Nuestra Señora de la Soledad…» es la Soledad y Amargura
  const words = keyWords(x.name);   // dos palabras como mínimo: con una sola («Dolores») se cruzan hermandades
  return EVENTOS.filter(e => !e.tbd && e.hermandad && words.length > 1 && words.filter(w => slug(e.hermandad).includes(w)).length >= 2)
    .map(e => ({ e, d: evDates(e).find(d => d >= TODAY) })).filter(a => a.d).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 4);
}
/* Itinerario: salida y entrada destacadas; si es largo, se pliega */
function itinerary(rows){
  const timed = rows.filter(r => r.t);
  const li = (r, k) => `<li class="${k === 0 ? 'first' : ''}${k === rows.length - 1 ? ' last' : ''}${r.t ? '' : ' no-t'}"><span class="hi-t tnum">${r.t || ''}</span><span class="hi-p">${esc(r.p)}</span></li>`;
  const long = rows.length > 8;
  return `<ol class="hf-itin${long ? ' is-folded' : ''}">${rows.map(li).join('')}</ol>
    ${long ? `<button type="button" class="hf-more" data-act="itin">${icon('chevD', 16)} Ver las ${rows.length} paradas</button>` : ''}
    ${timed.length > 1 ? `<p class="hf-foot">Horarios de 2026, orientativos para la Semana Santa ${nextSS().y}.</p>` : ''}`;
}

register('/hermandades/([^/]+)/([^/]+)', 'hermandades', (js, hs) => {
  if (js === 'gloria') return gloriaScreen(hs);
  const x = hermById(`${js}/${hs}`); if (!x) return null;
  const hh = x.h, out = salida(hh), inn = entrada(hh), proc = procDateFor(x);
  const photos = [...new Set([hh.image, ...(hh.galeria || [])])].filter(Boolean);
  const mine = prefs.hermandad === x.id;
  const ok = v => v && !isMissing(v);
  const rows = timelineRows(hh.itinerarioHorarios);
  const cuadrillas = PASOS_ENS.filter(p => sameHerm(p.herm, x));
  const citas = CITAS.filter(c => cuadrillas.includes(c.p) && c.iso >= TODAY).slice(0, 3);
  const acts = actsFor(x);
  const d0 = proc ? parseISO(proc.iso) : null;
  const n = d0 ? Math.round((d0 - new Date(new Date().setHours(0, 0, 0, 0))) / 864e5) : null;
  const when = n == null ? '' : n < 0 ? 'Ya salió' : n === 0 ? 'Hoy' : n === 1 ? 'Mañana' : `En ${n} días`;
  const name = hh.nombreCorto || short(x.name);

  // Datos en losetas: número grande arriba, etiqueta abajo; las largas ocupan el ancho
  const tiles = hh.isViaCrucis ? [
    ok(hh.inicioTradicion) && { k:'Desde', v:hh.inicioTradicion, big:true },
    ok(hh.distancia) && { k:'Recorrido', v:hh.distancia, big:true },
    ok(hh.puntosInteres) && { k:'Por dónde pasa', v:hh.puntosInteres, wide:true }
  ] : [
    ok(hh.fundacion) && { k:'Fundación', v:hh.fundacion, big:true },
    ok(hh.hermanos) && { k:'Hermanos', v:hh.hermanos, big:true },
    ok(hh.distancia) && { k:'Recorrido', v:hh.distancia, big:true },
    ok(hh.portadores) && { k:'Bajo los pasos', v:String(hh.portadores).replace(/<br\s*\/?>/gi, '\n'), wide:true },
    ok(hh.autoria) && { k:'Autoría de las imágenes', v:hh.autoria, wide:true },
    ok(hh.musica) && { k:'Música', v:hh.musica, wide:true },
    ok(hh.puntosInteres) && { k:'Puntos de interés', v:hh.puntosInteres, wide:true }
  ];
  const tileHTML = tiles.filter(Boolean).map(t => `<div class="hf-tile${t.wide ? ' wide' : ''}${t.big ? ' big' : ''}"><span class="hft-k">${t.k}</span><span class="hft-v${t.big ? ' tnum' : ''} selectable">${esc(t.v).replace(/\n/g, '<br>')}</span></div>`).join('');

  const content = `
    <header class="hf-hero">
      <div class="hf-media ph"${hh.heroK ? ` style="--hk:${hh.heroK}"` : ''}>${img(hh.image, 1400, { alt:esc(hh.titulares || x.name), eager:true, ws:[640, 1000, 1400], sizes:'100vw', pos:hh.imagePos || '50% 22%' })}</div>
      <span class="hf-shade"></span>
      <div class="hf-text">
        <p class="hf-over">${esc(hh.diaSalida || titleCase(x.j))}${proc ? ` · ${esc(fmtShort(proc.iso))}` : ''}</p>
        <h1 class="hf-name">${esc(name)}</h1>
        ${slug(name) !== slug(x.name) ? `<p class="hf-full">${esc(x.name)}</p>` : ''}
        ${mine ? `<span class="hf-mine">${icon('star', 14)} Tu hermandad</span>` : ''}
      </div>
    </header>

    ${proc || out || hh.sede ? `<section class="ifc" aria-label="Salida procesional">
      <div class="ifc-row">${icon('agenda', 20)}<span><small>${hh.isViaCrucis ? 'Celebración' : 'Salida procesional'}</small>${esc(proc ? fmtLong(proc.iso) : (hh.diaSalida || titleCase(x.j)))}${when ? `<em class="ifc-when">${when}</em>` : ''}</span></div>
      ${out || inn ? `<div class="ifc-row">${icon('clock', 20)}<span><small>Horario</small><span class="tnum">${out ? `Salida ${out} h` : ''}${out && inn ? ' · ' : ''}${inn ? `Entrada ${inn} h` : ''}</span></span></div>` : ''}
      ${hh.sede ? `<div class="ifc-row">${icon('church', 20)}<span><small>Sede canónica</small><span class="selectable">${esc(hh.sede)}</span></span></div>` : ''}
    </section>` : ''}

    <div class="ev-actions">
      ${proc ? `<button type="button" class="ev-act" data-act="ics">${icon('calPlus', 22)}<span>Calendario</span></button>` : ''}
      <button type="button" class="ev-act${mine ? ' ev-act-main' : ''}" data-act="mia" aria-pressed="${mine}">${icon('star', 22)}<span>Mi hermandad</span></button>
      ${hh.sede ? `<a class="ev-act" href="${directionsURL(hh.sede)}" target="_blank" rel="noopener">${icon('directions', 22)}<span>Cómo llegar</span></a>` : ''}
      <button type="button" class="ev-act" data-act="share">${icon('share', 22)}<span>Compartir</span></button>
    </div>

    ${ok(hh.titulares) ? `<section class="hf-tit">
      <p class="hf-tit-k">Sagrados titulares</p>
      <p class="hf-tit-v selectable">${esc(hh.titulares)}</p>
    </section>` : ''}

    ${cambiosHerm(x)}

    ${hh.isViaCrucis ? [['Celebración', hh.celebracion], ['Imagen que preside', hh.imagenPreside], ['Dinámica', hh.dinamica], ['Recorrido y estaciones', hh.recorridoEstaciones]].filter(([, v]) => ok(v)).map(([k, v]) =>
      `<section class="ev-about"><h2 class="ev-h2">${k}</h2><div class="ev-desc selectable"><p>${esc(v).replace(/\n/g, '<br>')}</p></div></section>`).join('') + (hh.nota ? `<p class="hf-note">${icon('info', 16)} ${esc(hh.nota)}</p>` : '') : ''}

    ${tileHTML ? `<section class="hf-sec"><h2 class="ev-h2">La hermandad</h2><div class="hf-tiles">${tileHTML}</div></section>` : ''}

    ${rows.length > 1 ? `<section class="hf-sec"><h2 class="ev-h2">Itinerario</h2>${itinerary(rows)}</section>` : ''}


    ${cuadrillas.length ? `<section class="hf-sec"><h2 class="ev-h2">Ensayos de su cuadrilla</h2>
      <div class="hf-ens">
        ${citas.length ? citas.map(c => { const d = parseISO(c.iso); return `<button type="button" class="hf-ens-row" data-ens="${c.p.id}">
          <span class="hfe-date"><i>${WD3[d.getDay()]}</i><b class="tnum">${d.getDate()}</b><em>${MONTHS[d.getMonth()].slice(0, 3)}</em></span>
          <span class="hfe-t"><b>${esc(c.title)}</b><small>${[cuadrillas.length > 1 ? esc(c.p.paso) : '', c.h ? `${c.h} h` : 'Hora por confirmar', c.l ? esc(c.l) : ''].filter(Boolean).join(' · ')}</small></span>${icon('chevR', 16)}</button>`; }).join('')
          : `<p class="hf-foot">No quedan citas esta Cuaresma.</p>`}
        <button type="button" class="hf-ens-all" data-ens="${cuadrillas[0].id}">${ensIcon(22)} Ver el calendario de ensayos</button>
      </div></section>` : ''}

    ${acts.length ? `<section class="hf-sec"><h2 class="ev-h2">Próximos actos</h2><div class="hf-acts hscroll">
      ${acts.map(({ e, d }) => { const dd = parseISO(d); return `<button type="button" class="hf-act" data-ev="${e.id}" data-iso="${d}">
        <span class="hfa-media ph">${img(e.image || hh.image, 600, { pos: e.imagePos || '50% 25%' })}<span class="hfa-stamp"><b class="tnum">${dd.getDate()}</b><em>${MONTHS[dd.getMonth()].slice(0, 3)}</em></span></span>
        <span class="hfa-t">${esc(e.title)}</span><span class="hfa-s">${esc(timeOf(e) ? timeOf(e) + ' h' : fmtShort(d))}${e.location ? ` · ${esc(e.location)}` : ''}</span></button>`; }).join('')}
    </div></section>` : ''}

    <section class="hf-sec herm-band"><h2 class="ev-h2">Fotos · ${photos.length}</h2><div class="cband cband-herm" role="group" aria-label="Fotos de la hermandad. Toca una para verla en grande"></div>
      ${photos.length > 1 ? `<div class="hf-pad"><button type="button" class="btn btn-gray btn-wide" data-act="fotos">${icon('fototeca', 20)} Ver las ${photos.length} fotos</button></div>` : ''}
      <p class="hf-foot">Fotografías: Laura Arroyo · Objetivo Cofrade</p></section>
`;

  return screen({ title: x.name, navTitle: short(x.name), large:false, grouped:true, clearNav:true, content, setup: s => {
    s.el.classList.add('has-stretch', 'hf-screen');
    wireCambios(s.el);
    const head = $('.hf-hero', s.el), pic = $('.hf-media img', s.el), nav = s.navbar;
    s.scroller.addEventListener('scroll', () => {
      const y = s.scroller.scrollTop, hH = head.offsetHeight;
      pic.style.transform = y < 0 ? `scale(${1 + -y / hH})` : `translateY(${y * 0.3}px)`;
      const solid = y > hH - 100; nav.classList.toggle('solid', solid); nav.classList.toggle('show-title', solid); nav.classList.toggle('over-photo', !solid);
    }, { passive:true });
    nav.classList.add('over-photo');
    const items = photos.map(u => ({ url:u, herm:x }));
    // Galería curvada como la de Hoy, con las fotos de esta hermandad
    curvedBand($('.cband-herm', s.el), photos.map((src, k) => ({ src, name:'data-ph', val:k })), { speed:4, tileHeight:74, curve:68, fade:10 });
    s.el.addEventListener('click', e => {
      const p = e.target.closest('[data-ph]'); if (p) { openViewer(items, +p.dataset.ph, p); return; }
      const ev = e.target.closest('[data-ev]'); if (ev) { openEvent(+ev.dataset.ev, ev.dataset.iso); return; }
      const en = e.target.closest('[data-ens]'); if (en) { store.set('sscr-ensayos-filtro', en.dataset.ens); navigate('/ensayos'); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      const act = a.dataset.act;
      if (act === 'share') share(x.name, `${location.origin}/hermandades/${x.id}`, toast);
      if (act === 'fotos') openViewer(items, 0, $('.cband-herm', s.el));
      if (act === 'itin') { const ol = $('.hf-itin', s.el); ol.classList.remove('is-folded'); a.remove(); }
      if (act === 'ics') { downloadICS({ id:'herm-' + slug(x.id), title:`${proc.title} · ${name}`, time: out ? `${out} h` : '', location: hh.sede || '', desc: hh.titulares || '' }, proc.iso); toast('Añadido al calendario', 'calPlus'); }
      if (act === 'mia') {
        const on = prefs.hermandad === x.id; setPref('hermandad', on ? null : x.id);
        a.classList.toggle('ev-act-main', !on); a.setAttribute('aria-pressed', !on);
        const t = $('.hf-text', s.el), chip = $('.hf-mine', s.el);
        if (on && chip) chip.remove(); else if (!on && !chip) t.insertAdjacentHTML('beforeend', `<span class="hf-mine">${icon('star', 14)} Tu hermandad</span>`);
        toast(on ? 'Sin hermandad' : 'Es tu hermandad', 'star');
      }
    });
  } });
});

/* ---------- Ficha de hermandad de gloria ---------- */
function gloriaActs(g){
  const words = keyWords(g.completo || g.nombre);
  return EVENTOS.filter(e => !e.tbd && (e.gloria === g.id || (e.hermandad && words.length > 1 && words.filter(w => slug(e.hermandad).includes(w)).length >= 2)))
    .map(e => ({ e, d: evDates(e).find(d => d >= TODAY) })).filter(a => a.d).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 4);
}
function gloriaScreen(id){
  const g = gloriaById(id); if (!g) return null;
  const pics = [g.image && { u:g.image, c:g.imageCredit || '' }, ...(g.galeria || []).map(x => typeof x === 'string' ? { u:x, c:'' } : x)].filter(Boolean), photos = pics.map(x => x.u);
  const acts = gloriaActs(g);
  const name = g.nombre;
  const tiles = [g.fundacion && { k:'Fundación', v:g.fundacion, big:true }, g.coronacion && { k:'Coronación canónica', v:g.coronacion, wide:true }, g.hermanos && { k:'Hermanos', v:g.hermanos, wide:true }, g.autoria && { k:'Autoría de la imagen', v:g.autoria, wide:true }].filter(Boolean)
    .map(t => `<div class="hf-tile${t.wide ? ' wide' : ''}${t.big ? ' big' : ''}"><span class="hft-k">${t.k}</span><span class="hft-v${t.big ? ' tnum' : ''} selectable">${esc(t.v)}</span></div>`).join('');
  const row = (ic, k, v) => v ? `<div class="ifc-row">${icon(ic, 20)}<span><small>${k}</small><span class="selectable">${esc(v)}</span></span></div>` : '';
  const content = `
    <header class="hf-hero${g.image ? '' : ' no-pic'}">
      <div class="hf-media ph"${g.heroK ? ` style="--hk:${g.heroK}"` : ''}>${g.image ? img(g.image, 1400, { alt:esc(g.titulares || g.nombre), eager:true, ws:[640, 1000, 1400], sizes:'100vw', pos: g.imagePos || '50% 22%' }) : `<span class="g-nopic">${icon('church', 64)}</span>`}</div>
      <span class="hf-shade"></span>
      <div class="hf-text">
        <p class="hf-over">Hermandad de gloria</p>
        <h1 class="hf-name">${esc(name)}</h1>
        ${g.completo ? `<p class="hf-full">${esc(g.completo)}</p>` : ''}
      </div>
    </header>
    ${g.sede ? `<section class="ifc" aria-label="Sede">${row('church', 'Sede', g.sede)}</section>` : ''}
    <div class="ev-actions">
      ${g.sede ? `<a class="ev-act" href="${directionsURL(g.sede)}" target="_blank" rel="noopener">${icon('directions', 22)}<span>Cómo llegar</span></a>` : ''}
      <button type="button" class="ev-act" data-act="share">${icon('share', 22)}<span>Compartir</span></button>
    </div>
    ${g.titulares ? `<section class="hf-tit"><p class="hf-tit-k">Sagrados titulares</p><p class="hf-tit-v selectable">${esc(g.titulares)}</p></section>` : ''}
    ${g.resumen ? `<section class="ev-about"><h2 class="ev-h2">La hermandad</h2><div class="ev-desc selectable"><p>${esc(g.resumen)}</p></div></section>` : ''}
    ${tiles ? `<section class="hf-sec"><div class="hf-tiles">${tiles}</div></section>` : ''}
    ${g.historia ? `<section class="ev-about"><h2 class="ev-h2">Historia</h2><div class="ev-desc selectable">${g.historia.map(p => `<p>${esc(p)}</p>`).join('')}</div></section>` : ''}
    ${(g.titulos || []).map(ti => `<section class="hf-sec g-tit"><h2 class="ev-h2">${esc(ti.n)}</h2>
      ${ti.fecha || ti.hora || ti.salida ? `<section class="ifc">${row('agenda', 'Fecha', ti.fecha)}${row('clock', 'Hora', ti.hora)}${row('pin', 'Salida', ti.salida)}</section>` : ''}
      ${ti.historia || ti.recorrido ? `<div class="ev-desc selectable">${ti.historia ? `<p>${esc(ti.historia)}</p>` : ''}${ti.recorrido ? `<p><b>Recorrido.</b> ${esc(ti.recorrido)}</p>` : ''}</div>` : ''}
    </section>`).join('')}
    ${acts.length ? `<section class="hf-sec"><h2 class="ev-h2">Próximos actos</h2><div class="hf-acts hscroll">
      ${acts.map(({ e, d }) => { const dd = parseISO(d); return `<button type="button" class="hf-act" data-ev="${e.id}" data-iso="${d}">
        <span class="hfa-media ph">${img(e.image || g.image, 600, { pos: e.imagePos || '50% 25%' })}<span class="hfa-stamp"><b class="tnum">${dd.getDate()}</b><em>${MONTHS[dd.getMonth()].slice(0, 3)}</em></span></span>
        <span class="hfa-t">${esc(e.title)}</span><span class="hfa-s">${esc(timeOf(e) ? timeOf(e) + ' h' : fmtShort(d))}${e.location ? ` · ${esc(e.location)}` : ''}</span></button>`; }).join('')}
    </div></section>` : ''}
    ${photos.length > 1 ? `<section class="hf-sec herm-band"><h2 class="ev-h2">Fotos · ${photos.length}</h2><div class="cband cband-herm" role="group" aria-label="Fotos de la hermandad. Toca una para verla en grande"></div>
      <div class="hf-pad"><button type="button" class="btn btn-gray btn-wide" data-act="fotos">${icon('fototeca', 20)} Ver las ${photos.length} fotos</button></div></section>` : ''}
`;
  return screen({ title: g.nombre, navTitle: g.corto || name, large:false, grouped:true, clearNav:true, content, setup: s => {
    s.el.classList.add('has-stretch', 'hf-screen');
    const head = $('.hf-hero', s.el), pic = $('.hf-media img', s.el), nav = s.navbar;
    s.scroller.addEventListener('scroll', () => {
      const y = s.scroller.scrollTop, hH = head.offsetHeight;
      if (pic) pic.style.transform = y < 0 ? `scale(${1 + -y / hH})` : `translateY(${y * 0.3}px)`;
      const solid = y > hH - 100; nav.classList.toggle('solid', solid); nav.classList.toggle('show-title', solid); nav.classList.toggle('over-photo', !solid);
    }, { passive:true });
    nav.classList.add('over-photo');
    const items = pics.map(x => ({ url:x.u, credit:x.c || '' }));
    const band = $('.cband-herm', s.el); if (band) curvedBand(band, photos.map((src, k) => ({ src, name:'data-ph', val:k })), { speed:4, tileHeight:74, curve:68, fade:10 });
    s.el.addEventListener('click', e => {
      const p = e.target.closest('[data-ph]'); if (p) { openViewer(items, +p.dataset.ph, p); return; }
      const ev = e.target.closest('[data-ev]'); if (ev) { openEvent(+ev.dataset.ev, ev.dataset.iso); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      if (a.dataset.act === 'share') share(g.nombre, `${location.origin}/hermandades/gloria/${g.id}`, toast);
      if (a.dataset.act === 'fotos') openViewer(items, 0, band);
    });
  } });
}

Object.assign(__exports, { gloriaById, hermMenu });
});
__def("js/screens/ajustes.js", function(__exports){
/* =====================================================================
   Ajustes (como los del iPhone)
   ===================================================================== */
const { icon, esc, $, $$, cld, img, HERM_UNIQUE, hermById, share } = __req("js/util.js");
const { screen, register, rebuildAll } = __req("js/router.js");
const { prefs, setPref, resolvedTheme } = __req("js/settings.js");
const { toast, alertBox } = __req("js/ui.js");
const { cell, switchCell, section, searchBar, wireSearch, norm } = __req("js/screens/common.js");
const { openViewer } = __req("js/screens/visor.js");
const { install } = __req("js/pwa.js");

const ACCENTS = [['dorado','Dorado','#D4AF37','#7D6210'],['morado','Morado nazareno','#A97BD3','#5E2A7E'],['granate','Granate','#E0707C','#7A1F2B'],['negro','Negro azabache','#FFFFFF','#1C1A17']];
const accentName = () => (ACCENTS.find(a => a[0] === prefs.accent) || ACCENTS[0])[1];
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

/* Cambios que afectan a otras pantallas: se reconstruyen al volver */
function wireSwitches(el){
  el.addEventListener('change', e => {
    const s = e.target.closest('[data-switch]'); if (!s) return;
    const n = s.dataset.switch, v = s.checked;
    if (n.startsWith('rem:')) { setPref('reminders', { ...prefs.reminders, [n.slice(4)]: v }); return; }
    if (n === 'auto') { setPref('theme', v ? 'auto' : resolvedTheme()); refreshAppearance(el); return; }
    setPref(n, v);
    if (n === 'offlinePhotos' && v) { navigator.serviceWorker?.controller?.postMessage({ type:'cache-photos', urls: HERM_UNIQUE.flatMap(x => [cld(x.h.image, 480), ...(x.h.galeria || []).map(u => cld(u, 320))]) }); toast('Descargando fotos', 'download'); }
  });
}

/* ---------- Raíz ---------- */
register('/ajustes', 'ajustes', () => {
  const my = prefs.hermandad && hermById(prefs.hermandad);
  const content = `${searchBar('Buscar', 'ajustes')}
    <section class="section"><div class="group">
      <button type="button" class="cell account" data-go="/ajustes/acerca">
        <img class="account-logo" src="icons/icon-192.png" alt="" width="60" height="60">
        <span class="cell-body"><span class="cell-row-wrap"><span style="flex:1"><span class="t-title3" style="display:block">SS Ciudad Real</span><span class="cell-sub" style="display:block">Semana Santa de Ciudad Real</span></span>${icon('chevR', 18, 'cell-chev')}</span></span>
      </button></div></section>
    ${section([
      cell({ icon:['textsize','blue'], title:'Apariencia', go:'/ajustes/apariencia', value: prefs.theme === 'auto' ? 'Automático' : prefs.theme === 'dark' ? 'Oscuro' : 'Claro' }),
      cell({ icon:['palette','orange'], title:'Color de acento', go:'/ajustes/acento', value: accentName() })
    ])}
    ${section([
      cell({ icon:['star','gold'], title:'Mi hermandad', go:'/ajustes/mi-hermandad', value: my ? esc(my.name.replace(/^Hermandad (de |del )?/i, '')) : 'Ninguna' }),
      cell({ icon:['bell','red'], title:'Recordatorios', go:'/ajustes/recordatorios' }),
      cell({ icon:['pin','teal'], title:'Fotos fijadas', go:'/ajustes/fijadas', value: String(prefs.pinned.length) })
    ])}
    ${section([
      cell({ icon:['homeadd','gray'], title:'Añadir a pantalla de inicio', go:'/ajustes/instalar', value: isStandalone() ? 'Instalada ✓' : '' }),
      cell({ icon:['database','gray'], title:'Datos y almacenamiento', go:'/ajustes/datos' })
    ])}
    ${section([
      cell({ icon:['info','ink'], title:'Acerca de SS Ciudad Real', go:'/ajustes/acerca' }),
      cell({ icon:['ig','pink'], title:'Instagram', sub:'@ss.ciudad_real', href: SITE.instagram, external:true }),
      cell({ icon:['share','green'], title:'Compartir la app', action:'share-app' })
    ])}
    <p class="version">SS Ciudad Real · <span data-ver>Versión 2.1</span></p>`;
  return screen({ title:'Ajustes', grouped:true, content, setup: s => {
    // Versión real instalada (la del service worker), para saber si el móvil está al día
    if (window.caches) caches.keys().then(ks => { const k = ks.find(x => /^sscr-v[\d.]+-core$/.test(x)); const v = $('[data-ver]', s.el); if (k && v) v.textContent = 'Versión ' + k.slice(6, -5); }).catch(() => {});
    wireSearch(s.el, q => $$('.section', s.scroller).forEach(sec => {
      let any = false; $$('.cell', sec).forEach(c => { const m = !q || norm(c.textContent).includes(q); c.hidden = !m; any = any || m; }); sec.hidden = !any;
    }));
    s.el.addEventListener('click', e => { if (e.target.closest('[data-action=share-app]')) share('SS Ciudad Real · Semana Santa de Ciudad Real', SITE.url, toast); });
  } });
});

/* ---------- Apariencia (como «Pantalla y brillo») ---------- */
function appearanceHTML(){
  const t = resolvedTheme();
  const phone = mode => `<button type="button" class="theme-opt" data-theme-pick="${mode}" aria-pressed="${t === mode}" aria-label="${mode === 'light' ? 'Claro' : 'Oscuro'}">
      <span class="mini-phone ${mode}"><span class="mp-bar"></span><span class="mp-card"></span><span class="mp-line"></span><span class="mp-line s"></span><span class="mp-tab"></span></span>
      <span class="t-subhead">${mode === 'light' ? 'Claro' : 'Oscuro'}</span>
      <span class="radio${t === mode ? ' on' : ''}">${t === mode ? icon('check', 14) : ''}</span></button>`;
  const pct = Math.round((prefs.textScale - 0.85) / 0.45 * 100);
  return `<section class="section"><h2 class="section-head">Apariencia</h2><div class="group">
      <div class="theme-pick">${phone('light')}${phone('dark')}</div>
      ${switchCell({ title:'Automático', name:'auto', on: prefs.theme === 'auto' })}
    </div><p class="section-foot">En automático, la app sigue el modo claro u oscuro del iPhone.</p></section>
    <section class="section"><h2 class="section-head">Tamaño del texto</h2><div class="group">
      <div class="ts-row"><span class="ts-a s">A</span><input class="slider" type="range" min="0.85" max="1.3" step="0.05" value="${prefs.textScale}" aria-label="Tamaño del texto" style="--p:${pct}%"><span class="ts-a l">A</span></div>
      <p class="ts-preview">La idea no es grabar, es sentir. Así se verán los textos de la app.</p>
    </div></section>
    ${section([switchCell({ title:'Reducir transparencia', name:'reduceTransparency', on: prefs.reduceTransparency }), switchCell({ title:'Reducir movimiento', name:'reduceMotion', on: prefs.reduceMotion })], { head:'Accesibilidad', foot:'También se aplican solos si los tienes activados en los ajustes de accesibilidad del iPhone.' })}`;
}
function refreshAppearance(el){ const sc = $('.scroller', el); const y = sc.scrollTop; $('.app-body', sc).innerHTML = appearanceHTML(); sc.scrollTop = y; }
register('/ajustes/apariencia', 'ajustes', () => screen({ title:'Apariencia', large:false, grouped:true, content:`<div class="app-body" style="padding-top:16px">${appearanceHTML()}</div>`, setup: s => {
  wireSwitches(s.el);
  s.el.addEventListener('click', e => { const b = e.target.closest('[data-theme-pick]'); if (b) { setPref('theme', b.dataset.themePick); refreshAppearance(s.el); } });
  s.el.addEventListener('input', e => { if (e.target.classList.contains('slider')) { const v = +e.target.value; e.target.style.setProperty('--p', Math.round((v - 0.85) / 0.45 * 100) + '%'); setPref('textScale', v); } });
}, onDestroy: () => rebuildRoot() }));

/* ---------- Color de acento ---------- */
register('/ajustes/acento', 'ajustes', () => screen({ title:'Color de acento', large:false, grouped:true, content:`<div style="padding-top:16px">${section(ACCENTS.map(([id, name, d, l]) => cell({ title:name, action:'accent', data:`data-accent="${id}"`, check: prefs.accent === id, thumb:`<span class="swatch" style="--d:${d};--l:${l}"></span>`, chev:false })), { foot:'El color de botones, enlaces y selección. El negro azabache se ve blanco en modo oscuro.' })}</div>`, setup: s => {
  s.el.addEventListener('click', e => { const b = e.target.closest('[data-accent]'); if (!b) return; setPref('accent', b.dataset.accent); $$('.cell', s.el).forEach(c => { const on = c.dataset.accent === b.dataset.accent; const ch = c.querySelector('.cell-check'); if (on && !ch) c.querySelector('.cell-row-wrap').insertAdjacentHTML('beforeend', icon('check', 20, 'cell-check')); if (!on && ch) ch.remove(); }); });
}, onDestroy: () => rebuildRoot() }));

/* ---------- Mi hermandad ---------- */
register('/ajustes/mi-hermandad', 'ajustes', () => {
  const list = [...HERM_UNIQUE].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const content = `${searchBar('Buscar hermandad', 'mi')}
    ${section([cell({ title:'Ninguna', action:'pick', data:'data-pick=""', check: !prefs.hermandad, chev:false }), ...list.map(x => cell({ title:esc(x.name), sub:esc(x.h.sede || ''), action:'pick', data:`data-pick="${x.id}"`, check: prefs.hermandad === x.id, chev:false, thumb: `<span class="ph cell-thumb">${img(x.h.image, 120, { cls:'cell-thumb' })}</span>` }))], { foot:'Tu hermandad se destaca en Hoy, en la Agenda y en la Fototeca.' })}`;
  return screen({ title:'Mi hermandad', large:false, grouped:true, content:`<div style="padding-top:8px">${content}</div>`, setup: s => {
    wireSearch(s.el, q => $$('[data-pick]', s.el).forEach(c => { c.hidden = q && !norm(c.textContent).includes(q); }));
    s.el.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if (!b) return; setPref('hermandad', b.dataset.pick || null);
      $$('[data-pick]', s.el).forEach(c => { const ch = c.querySelector('.cell-check'); if (c === b && !ch) c.querySelector('.cell-row-wrap').insertAdjacentHTML('beforeend', icon('check', 20, 'cell-check')); if (c !== b && ch) ch.remove(); });
      toast(b.dataset.pick ? 'Hermandad guardada' : 'Sin hermandad', 'star'); });
  }, onDestroy: () => rebuildRoot() });
});

/* ---------- Recordatorios ---------- */
register('/ajustes/recordatorios', 'ajustes', () => screen({ title:'Recordatorios', large:false, grouped:true, content:`<div style="padding-top:16px">
  ${section(TYPES.filter(t => !t.noRem).map(t => switchCell({ title:t.label, name:'rem:' + t.id, on: prefs.reminders[t.id] })), { head:'Avisarme de' })}
  ${section([switchCell({ title:'Actos de Mi hermandad', name:'rem:mia', on: prefs.reminders.mia })], { foot:'Guardamos tus preferencias. Los avisos automáticos necesitan un servidor de notificaciones que la app todavía no tiene; mientras tanto, usa «Añadir al calendario» en cada acto y tu iPhone te avisará.' })}
</div>`, setup: s => wireSwitches(s.el) }));

/* ---------- Fotos fijadas ---------- */
register('/ajustes/fijadas', 'ajustes', () => screen({ title:'Fotos fijadas', large:false, grouped:true, content: prefs.pinned.length
  ? `<div class="photo-grid cols-3" style="margin-top:8px">${prefs.pinned.map((u, i) => `<button type="button" class="pg-item ph" data-pin-i="${i}" aria-label="Ver foto ${i + 1}">${img(u, 320)}</button>`).join('')}</div><p class="section-foot" style="padding:12px 20px">Mantén pulsada una foto en la Fototeca para fijarla o quitarla.</p>`
  : `<div class="empty">${icon('pin', 44)}<h3>Sin fotos fijadas</h3><p>En el visor de fotos, toca la estrella para fijar tus favoritas y verlas aquí y en la Fototeca.</p></div>`,
  setup: s => s.el.addEventListener('click', e => { const b = e.target.closest('[data-pin-i]'); if (b) openViewer(prefs.pinned.map(u => ({ url:u })), +b.dataset.pinI, b); }) }));

/* ---------- Añadir a pantalla de inicio ---------- */
register('/ajustes/instalar', 'ajustes', () => screen({ title:'Pantalla de inicio', large:false, grouped:true, content:`<div style="padding-top:16px">
  ${isStandalone() ? `<div class="empty">${icon('check', 44)}<h3>Ya está instalada</h3><p>Estás usando SS Ciudad Real como una app.</p></div>` : `
  <section class="section"><div class="install-hero"><img src="icons/icon-192.png" alt="" width="72" height="72"><h2 class="t-title2">SS Ciudad Real en tu iPhone</h2><p class="c2 t-subhead">Ábrela desde la pantalla de inicio como cualquier app, también sin conexión.</p>
  <button type="button" class="btn btn-filled btn-wide" data-action="install" ${window.__installPrompt ? '' : 'hidden'}>${icon('download', 20)} Instalar</button></div></section>
  <section class="section"><h2 class="section-head">iPhone y iPad · Safari</h2><div class="group steps">
    <div class="step"><span class="step-n">1</span><span>Toca <b>Compartir</b> ${icon('share', 18, 'inline')} en la barra de Safari.</span></div>
    <div class="step"><span class="step-n">2</span><span>Desliza y elige <b>Añadir a pantalla de inicio</b> ${icon('homeadd', 18, 'inline')}.</span></div>
    <div class="step"><span class="step-n">3</span><span>Toca <b>Añadir</b>. El icono aparecerá junto a tus apps.</span></div>
  </div><p class="section-foot">Si la abriste desde Instagram, toca ··· y elige «Abrir en Safari» primero.</p></section>
  <section class="section"><h2 class="section-head">Mac · Safari</h2><div class="group steps">
    <div class="step"><span class="step-n">1</span><span>Pulsa <b>Compartir</b> ${icon('share', 18, 'inline')} en la barra de Safari, o abre el menú <b>Archivo</b>.</span></div>
    <div class="step"><span class="step-n">2</span><span>Elige <b>Añadir al Dock</b>.</span></div>
    <div class="step"><span class="step-n">3</span><span>Pulsa <b>Añadir</b>. La app aparecerá en el Dock y en Launchpad.</span></div>
  </div><p class="section-foot">Disponible desde macOS Sonoma.</p></section>
  <section class="section"><h2 class="section-head">Android · Chrome</h2><div class="group steps">
    <div class="step"><span class="step-n">1</span><span>Toca el menú ${icon('ellipsis', 18, 'inline')} arriba a la derecha.</span></div>
    <div class="step"><span class="step-n">2</span><span>Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</span></div>
  </div></section>`}</div>`, setup: s => s.el.addEventListener('click', e => { if (e.target.closest('[data-action=install]')) install(); }) }));

/* ---------- Datos y almacenamiento ---------- */
register('/ajustes/datos', 'ajustes', () => screen({ title:'Datos y almacenamiento', large:false, grouped:true, content:`<div style="padding-top:16px">
  ${section([cell({ title:'Espacio sin conexión', value:'<span data-usage>Calculando…</span>', chev:false })], { foot:'La agenda, las hermandades y las fotos que ya has visto se guardan para usarlas sin conexión.' })}
  ${section([switchCell({ title:'Descargar fotos para usar sin conexión', name:'offlinePhotos', on: prefs.offlinePhotos })], { foot:'Guarda en el móvil la foto principal y la galería de cada hermandad. Ocupa unos 30 MB.' })}
  ${section([cell({ title:'Borrar caché', action:'clear-cache', danger:true, chev:false })])}
  <p class="section-foot" style="padding:0 var(--margin) 24px">Contamos las visitas de forma anónima, sin cookies ni datos personales, solo para saber cuánta gente usa la web.</p>
</div>`, setup: s => {
  wireSwitches(s.el);
  const show = async () => { const u = $('[data-usage]', s.el); try { const est = await navigator.storage.estimate(); u.textContent = (est.usage / 1048576).toFixed(1).replace('.', ',') + ' MB'; } catch (e) { u.textContent = 'No disponible'; } };
  show();
  s.el.addEventListener('click', async e => {
    if (!e.target.closest('[data-action=clear-cache]')) return;
    const i = await alertBox({ title:'¿Borrar la caché?', text:'Se borrarán las fotos y datos guardados. Se volverán a descargar cuando tengas conexión.', buttons:[{ label:'Cancelar' }, { label:'Borrar', danger:true, bold:true }] });
    if (i !== 1) return;
    try { for (const k of await caches.keys()) if (!k.endsWith('-core')) await caches.delete(k); } catch (e) {}
    toast('Caché borrada', 'trash'); show();
  });
} }));

/* ---------- Acerca de (El proyecto) ---------- */
register('/ajustes/acerca', 'ajustes', () => screen({ title:'Acerca de', large:false, grouped:true, content:`
  <div class="about-hero"><img src="icons/icon-192.png" alt="" width="96" height="96"><h1 class="t-title1">SS Ciudad Real</h1><p class="c2 t-subhead">«La idea no es grabar, es sentir»</p></div>
  <section class="section"><div class="group prose-cell selectable">
    <p>SS Ciudad Real nace en junio de 2024 como un proyecto de difusión audiovisual dedicado a la Semana Santa de Ciudad Real. Desde el principio nuestro objetivo ha sido acercar las hermandades, sus imágenes y sus tradiciones a todos los cofrades y devotos.</p>
    <p>Con el paso del tiempo el proyecto ha ido creciendo gracias a la acogida de la comunidad cofrade, que siempre nos ha apoyado y animado a seguir trabajando.</p>
    <p>Nuestro compromiso es ofrecer un contenido cuidado, respetuoso y lo más profesional posible, mostrando la riqueza y el patrimonio de nuestra Semana Santa. Nuestro objetivo principal es la difusión audiovisual, permitiendo que cualquier persona pueda disfrutar y conocer la Semana Santa de Ciudad Real.</p>
    <p>Además, todo este trabajo se realiza de forma totalmente desinteresada, sin cobrar nunca nada a ninguna hermandad por la difusión de su actividad.</p>
  </div></section>
  ${section([cell({ title:'Nacimiento', value:'Junio de 2024', chev:false }), cell({ title:'Difusión', value:'Audiovisual', chev:false }), cell({ title:'Coste para las hermandades', value:'Ninguno', chev:false })])}
  ${section([cell({ icon:['ig','pink'], title:'Instagram', sub:'@ss.ciudad_real · #SsCiudadReal', href:SITE.instagram, external:true })], { foot:'Información de la Guía de Semana Santa de Ciudad Real · Codal de Plata. Fotografías de hermandades: Laura Arroyo · Objetivo Cofrade.' })}
` }));

/* La raíz de Ajustes muestra valores (acento, tema…): se rehace al volver */
function rebuildRoot(){ setTimeout(() => rebuildAll(), 0); }


});
__def("js/screens/noticias.js", function(__exports){
/* =====================================================================
   Noticias · «La Gaceta»
   Portada con aire de periódico: cabecera con la fecha, noticia de portada,
   destacadas, columna de actualidad y archivo de noticias anteriores.
   El artículo se maqueta como una página de periódico: antetítulo, titular,
   entradilla, firma, ladillos, puntos clave, citas, actos de la agenda en
   forma de entrada, galería y barra de lectura.
   Nada se corta: titulares y entradillas se ven siempre enteros.
   ===================================================================== */
const { icon, esc, $, img, fmtNewsDate, fmtLong, richText, share, evById, parseISO, MONTHS, TODAY, cap } = __req("js/util.js");
const { screen, register, navigate } = __req("js/router.js");
const { toast, longPress } = __req("js/ui.js");
const { openViewer } = __req("js/screens/visor.js");
const { prefs } = __req("js/settings.js");
const { profileBtn } = __req("js/screens/common.js");

/* ---------- Ayudas de texto ---------- */
const paras = n => String(n.text || '').split(/\n{2,}/).map(s => s.trim()).filter(Boolean);
const plain = t => String(t || '').replace(/\*\*/g, '').replace(/^-\s+/gm, '');
const lead = n => plain((paras(n)[0] || '').split('\n')[0]);
const mins = n => Math.max(1, Math.round(String(n.text || '').split(/\s+/).length / 200));
const sec = n => n.seccion || 'Actualidad';
const bold = x => esc(x).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const dparts = s => { const m = String(s || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? { d:+m[3], m:MONTHS[+m[2] - 1].slice(0, 3), y:m[1] } : null; };
const ageDays = n => { const m = String(n.date || '').match(/^(\d{4})-(\d{2})(?:-(\d{2}))?$/); if (!m) return 999;
  return Math.round((parseISO(TODAY) - new Date(+m[1], +m[2] - 1, +(m[3] || 1))) / 864e5); };
const pic = (n, w, o = {}) => img(n.coverImage, w, { pos:n.coverPos || '', ...o });

/* ---------- Reportajes: tira que se desliza de lado, encima de las noticias ---------- */
const reportajesTira = () => { const L = typeof REPORTAJES !== 'undefined' ? REPORTAJES : []; if (!L.length) return ''; return `
      <section class="np-rep" aria-labelledby="np-rep-h">
        <h2 class="np-mes-h" id="np-rep-h">Reportajes</h2>
        <div class="np-rep-rail">${L.map(r => `<button type="button" class="np-rep-c" data-go="/noticias/reportaje/${r.id}" style="--rp:${r.color}" aria-label="Abrir el reportaje «${esc(r.titulo)}»">
          <img src="${r.portada.replace(/(\.\w+)$/, '-640$1')}" alt="" width="1000" height="1414" decoding="async" draggable="false">
          <span><b>${esc(r.titulo)}</b><em>${esc(r.gancho)}</em><i>Abrir el libro${icon('chevR', 14)}</i></span></button>`).join('')}</div>
      </section>`; };

/* ---------- Portada ---------- */
const leadStory = (n, big) => `
  <button type="button" class="np-lead${big ? ' is-first' : ''} np-rev" data-go="/noticias/${n.id}" data-news="${n.id}">
    <span class="np-lead-media ph">${pic(n, 1400, { ws:[640, 1000, 1400], sizes:'(min-width:1024px) 60vw, 100vw', eager:big })}</span>
    <span class="np-lead-text">
      <span class="np-kick"><b>${esc(sec(n))}</b>${big ? '<i>Portada</i>' : '<i>Destacada</i>'}</span>
      <span class="np-lead-title">${esc(n.title)}</span>
      <span class="np-lead-stand">${esc(lead(n))}</span>
      <span class="np-meta"><span>${esc(fmtNewsDate(n.date))} · ${mins(n)} min de lectura</span><span class="np-go">Leer ${icon('chevR', 14)}</span></span>
    </span>
  </button>`;

const item = n => `
  <button type="button" class="np-item np-rev" data-go="/noticias/${n.id}" data-news="${n.id}">
    <span class="np-item-top">
      <span class="np-item-txt"><span class="np-kick"><b>${esc(sec(n))}</b></span><span class="np-item-title">${esc(n.title)}</span></span>
      <span class="np-item-ph ph">${pic(n, 900, { ws:[480, 900], sizes:'(min-width:760px) 30vw, 92vw' })}</span>
    </span>
    <span class="np-meta"><span>${esc(fmtNewsDate(n.date))} · ${mins(n)} min de lectura</span></span>
  </button>`;

const archRow = n => { const d = dparts(n.date); return `
  <button type="button" class="np-arch-row np-rev" data-go="/noticias/${n.id}" data-news="${n.id}">
    <span class="np-arch-date">${d ? `<b class="tnum">${d.d}</b><i>${d.m}</i>` : `<i>${esc(fmtNewsDate(n.date))}</i>`}</span>
    <span class="np-arch-txt"><small>${esc(sec(n))}</small><b>${esc(n.title)}</b></span>
    <span class="np-arch-ph ph">${pic(n, 240, { ws:[240], sizes:'84px' })}</span>
  </button>`; };

register('/noticias', 'noticias', () => {
  const all = NOTICIAS.slice();
  if (!all.length) return screen({ title:'Noticias', titleAside: profileBtn(), grouped:true,
    content:`<div class="empty">${icon('newspaper', 44)}<h3>Sin noticias</h3><p>Aquí aparecerá la actualidad cofrade de Ciudad Real.</p></div>` });
  const first = all[0];
  // Por meses, del más reciente al más antiguo: dentro de cada mes, portada o destacada, las de estos días y el resto en lista
  const meses = [...new Set(all.map(n => String(n.date).slice(0, 7)))].sort().reverse();
  const mes = m => {
    const de = all.filter(n => String(n.date).startsWith(m)), top = de.filter(n => n === first || n.destacada), r = de.filter(n => !top.includes(n));
    const now = r.filter(n => ageDays(n) <= 21), old = r.filter(n => ageDays(n) > 21);
    return `<section class="np-mes"><h2 class="np-mes-h">${esc(cap(MONTHS[+m.slice(5, 7) - 1]))} <span class="tnum">${m.slice(0, 4)}</span></h2>
      ${top.map(n => leadStory(n, n === first)).join('')}
      ${now.length ? `<div class="np-cols${now.length === 2 ? ' is-2' : ''}">${now.map(item).join('')}</div>` : ''}
      ${old.length ? `<div class="np-arch">${old.map(archRow).join('')}</div>` : ''}</section>`;
  };
  const secs = [...new Set(all.map(sec))];
  const content = `
    <div class="np">
      ${reportajesTira()}
      <header class="np-mast">
        <div class="np-mast-band">
          <div class="np-mast-id"><b>Actualidad cofrade</b><span>Ciudad Real</span></div>
          <span class="np-mast-date">${(d => d ? `<b class="tnum">${d.d}</b><i>${d.m} ${d.y}</i>` : '')(dparts(TODAY))}</span>
        </div>
        <label class="np-search">${icon('search', 18)}<input type="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar noticias, hermandades, actos…" aria-label="Buscar noticias"><button type="button" class="np-search-x" hidden aria-label="Borrar búsqueda">${icon('x', 14)}</button></label>
        <nav class="np-secs" aria-label="Secciones">${['Todas', ...secs].map((x, i) => `<button type="button" class="np-sec-chip${i ? '' : ' on'}" data-sec="${i ? esc(x) : ''}">${esc(x)}</button>`).join('')}</nav>
      </header>
      <div class="np-results" hidden aria-live="polite"></div>
      <div class="np-main">
      ${meses.map(mes).join('')}
      </div>
      <p class="np-foot">Fuentes citadas en cada noticia · Redacción SS Ciudad Real</p>
    </div>`;
  return screen({ title:'Noticias', titleAside: profileBtn(), grouped:true, content, setup: s => {
    alBajar(s);
    // Buscador y secciones: filtran todas las noticias; sin filtro se ve la portada
    const inp = $('.np-search input', s.el), x = $('.np-search-x', s.el), res = $('.np-results', s.el), main = $('.np-main', s.el);
    let cur = '';
    const norm = t => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const run = () => {
      const q = norm(inp.value.trim()); x.hidden = !inp.value;
      if (!q && !cur) { res.hidden = true; main.hidden = false; return; }
      const words = q.split(/\s+/).filter(Boolean);
      const hits = all.filter(n => (!cur || sec(n) === cur) && words.every(w => norm(`${n.title} ${plain(n.text)} ${sec(n)} ${n.source || ''}`).includes(w)));
      main.hidden = true; res.hidden = false;
      res.innerHTML = `<h2 class="np-h"><span>${cur && !q ? esc(cur) : 'Resultados'}</span></h2><p class="np-res-n">${hits.length === 1 ? '1 noticia' : `${hits.length} noticias`}</p>`
        + (hits.length ? `<div class="np-arch">${hits.map(archRow).join('')}</div>` : `<p class="np-res-empty">No hay noticias que coincidan con «${esc(inp.value.trim())}».</p>`);
    };
    inp.addEventListener('input', run);
    x.addEventListener('click', () => { inp.value = ''; run(); inp.focus(); });
    s.el.addEventListener('click', e => { const c = e.target.closest('.np-sec-chip'); if (!c) return;
      cur = c.dataset.sec; s.el.querySelectorAll('.np-sec-chip').forEach(b => b.classList.toggle('on', b === c)); run(); });
    longPress(s.el, '[data-news]', el => { const n = NOTICIAS.find(x => x.id === +el.dataset.news); return n ? [
      { label:'Leer', icon:'newspaper', run: () => navigate(`/noticias/${n.id}`) },
      { label:'Compartir', icon:'share', run: () => share(n.title, `${location.origin}/noticias/${n.id}`, toast) }] : []; });
  } });
});

/* ---------- Movimiento al bajar ----------
   · .nv-r  → sube y aparece al llegar      · .nv-pal → el ladillo entra palabra a palabra
   · .nv-luz → las palabras se encienden     · .nv-crece y fotos de la lista → la foto crece o se asienta
   Con «reducir movimiento» no se oculta ni se mueve nada.                                              */
const sinMover = () => prefs.motionOff || matchMedia('(prefers-reduced-motion: reduce)').matches;
const tope = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const nvPal = t => t.split(' ').map((w, i) => `<span class="nv-w"><span style="--i:${i}">${esc(w)}</span></span>`).join(' ');
const nvLuz = t => t.split(/(\*\*.+?\*\*)/).map(x => { const b = /^\*\*/.test(x); return x.replace(/\*\*/g, '').split(/(\s+)/).map(w => w.trim() ? `<span class="nv-l${b ? ' b' : ''}">${esc(w)}</span>` : w).join(''); }).join('');
function alBajar(s, extra){
  const sc = s.scroller, quieto = sinMover();
  if (quieto || !('IntersectionObserver' in window)) { if (extra) { sc.addEventListener('scroll', extra, { passive:true }); extra(); } return; }
  s.el.classList.add('nv-on');
  const io = new IntersectionObserver(es => { let k = 0; es.forEach(e => { if (!e.isIntersecting) return; e.target.style.setProperty('--d', Math.min(k++ * 70, 280) + 'ms'); e.target.classList.add('on'); e.target.querySelectorAll('[data-cuenta]').forEach(cuentaA); io.unobserve(e.target); }); }, { root:sc, rootMargin:'0px 0px -8% 0px' });
  s.el.querySelectorAll('.nv-r,.nv-pal,.nv-an').forEach(x => io.observe(x));
  const luz = [...s.el.querySelectorAll('.nv-luz')].map(el => [el, [...el.querySelectorAll('.nv-l')]]);
  const crece = [...s.el.querySelectorAll('.nv-crece')], fotos = [...s.el.querySelectorAll('.np-lead-media,.np-item-ph')];
  const sang = [...s.el.querySelectorAll('.nv-sang')];
  let raf = 0;
  const pinta = () => { raf = 0; const H = sc.clientHeight; if (!H) return;
    sang.forEach(el => { const q = el.getBoundingClientRect(); if (q.bottom < 0 || q.top > H) return; const p = tope((H - q.top) / H), f = tope(-q.top / Math.max(1, q.height - H)), e = p * p * (3 - 2 * p), m = $('.nv-sang-m', el);
      m.style.clipPath = `inset(${(1 - e) * 12}% ${(1 - e) * 14}% round ${(1 - e) * 30}px)`; m.firstElementChild.style.transform = `scale(${1.22 - .1 * e - .12 * f})`; });
    luz.forEach(([el, w]) => { const q = el.getBoundingClientRect(); if (q.bottom < -200 || q.top > H + 200) return;
      const p = tope((H * .92 - q.top) / (q.height + H * .16)) * (w.length + 3); w.forEach((x, i) => { x.style.opacity = .2 + .8 * tope((p - i) / 3); }); });
    crece.forEach(el => { const q = el.getBoundingClientRect(); if (q.bottom < 0 || q.top > H) return; const p = tope((H - q.top) / (H * .7)), e = p * p * (3 - 2 * p);
      const b = el.firstElementChild; b.style.transform = `scale(${.84 + .16 * e})`; b.style.borderRadius = `${28 - 18 * e}px`; });
    fotos.forEach(el => { const q = el.getBoundingClientRect(); if (q.bottom < 0 || q.top > H) return; const im = el.querySelector('img'); if (im) im.style.scale = 1.16 - .16 * tope((H - q.top) / (H * .75)); });
    if (extra) extra(); };
  const pide = () => { if (!raf) raf = requestAnimationFrame(pinta); };
  sc.addEventListener('scroll', pide, { passive:true }); window.addEventListener('resize', pide); requestAnimationFrame(pinta); setTimeout(pinta, 400);
}

/* ---------- Me gusta ----------
   Contador anónimo, el mismo servicio que las visitas: sin cuentas ni datos personales.
   El servicio solo suma, así que hay dos cuentas (los que se dan y los que se quitan) y se muestra la resta.
   Cada dispositivo recuerda los suyos. Fuera de ssciudadreal.es cuenta en un espacio de pruebas.          */
const GUSTA = 'https://abacus.jasoncameron.dev/', GESP = location.hostname === 'ssciudadreal.es' ? 'ssciudadreal' : 'ssciudadreal-pruebas';
const gMios = () => { try { return JSON.parse(localStorage.getItem('sscr-gusta')) || []; } catch (e) { return []; } };
const gGuarda = L => { try { localStorage.setItem('sscr-gusta', JSON.stringify(L)); } catch (e) {} };
const gLee = async k => { const r = await fetch(`${GUSTA}get/${GESP}/${k}`, { cache:'no-store' }); if (r.status === 404) return 0; if (!r.ok) throw 0; return (await r.json()).value || 0; };
function meGusta(s, id){
  const bs = [...s.el.querySelectorAll('[data-gusta]')]; let n = null, va = false, si = gMios().includes(id);
  const pinta = () => bs.forEach(b => { b.classList.toggle('on', si); b.setAttribute('aria-pressed', si); $('span', b).textContent = n ? (b.dataset.gusta === 'largo' ? `${n} me gusta` : n) : (b.dataset.gusta === 'largo' ? 'Me gusta' : ''); });
  const lee = () => Promise.all([gLee(`gusta-${id}`), gLee(`nogusta-${id}`)]).then(([a, b]) => { if (!va) { n = Math.max(si ? 1 : 0, a - b); pinta(); } }).catch(() => {});
  pinta(); lee();
  s.el.addEventListener('click', async e => {
    const b = e.target.closest('[data-gusta]'); if (!b || va) return; va = true;
    const antes = [si, n]; si = !si; n = Math.max(0, (n || 0) + (si ? 1 : -1)); pinta();
    if (si && !sinMover()) { b.classList.remove('late'); void b.offsetWidth; b.classList.add('late'); }
    try { const r = await fetch(`${GUSTA}hit/${GESP}/${si ? '' : 'no'}gusta-${id}`); if (!r.ok) throw 0; gGuarda(si ? [...gMios(), id] : gMios().filter(x => x !== id)); }
    catch (err) { [si, n] = antes; pinta(); toast('No se ha podido guardar. Prueba otra vez.', 'x'); }
    va = false;
  });
}

/* ---------- Comentarios ----------
   Se guardan en Supabase (COMENTARIOS en data/data.js; sin configurar, el apartado no sale).
   Todo comentario llega como pendiente y solo se ve cuando se aprueba en Supabase. La clave es pública:
   los permisos los pone la base de datos (leer aprobados y enviar, nada más).                        */
const cOn = () => typeof COMENTARIOS !== 'undefined' && COMENTARIOS.url && COMENTARIOS.key;
const cPide = (q, o = {}) => fetch(`${COMENTARIOS.url}/rest/v1/comentarios${q}`, { cache:'no-store', ...o, headers:{ apikey:COMENTARIOS.key, 'Content-Type':'application/json', ...o.headers } }).then(r => { if (!r.ok) throw new Error(r.status); return r; });
const cHTML = () => `
      <section class="nv-com" data-com hidden>
        <h2 class="ar-sub nv-pal" aria-label="Comentarios">${nvPal('Comentarios')}</h2>
        <div class="nv-com-l" aria-live="polite"></div>
        <form class="nv-com-f">
          <label>Tu nombre<input name="nombre" type="text" autocomplete="nickname" maxlength="40" required minlength="2"></label>
          <label>Tu comentario<textarea name="texto" rows="4" maxlength="800" required minlength="2"></textarea></label>
          <input class="nv-com-w" name="web" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">
          <label class="nv-com-ok"><input name="acepto" type="checkbox" required><span>Acepto que se publiquen mi nombre y mi comentario.</span></label>
          <p class="nv-com-e" role="alert" hidden></p>
          <button type="submit" class="btn btn-filled btn-wide">Enviar comentario</button>
          <p class="nv-com-p">Lo revisamos antes de publicarlo. SS Ciudad Real guarda tu nombre, el texto y la fecha en Supabase, solo para mostrarlos aquí. Puedes firmar con un apodo y pedir que lo borremos por <a href="https://www.instagram.com/ss.ciudad_real" target="_blank" rel="noopener">Instagram</a>.</p>
        </form>
      </section>`;
function comentarios(s, id){
  const el = $('[data-com]', s.el); if (!el || !cOn()) return; el.hidden = false;
  const L = $('.nv-com-l', el), f = $('form', el), err = $('.nv-com-e', el), b = $('button', f);
  cPide(`?noticia=eq.${id}&select=id,nombre,texto,creado&order=creado.asc&limit=200`).then(r => r.json()).then(C => {
    L.innerHTML = C.length ? C.map(c => `<article class="nv-com-c"><h3>${esc(c.nombre)}</h3><time datetime="${esc(c.creado)}">${esc(new Date(c.creado).toLocaleDateString('es-ES', { day:'numeric', month:'long', year:'numeric' }))}</time><p>${esc(c.texto).replace(/\n+/g, '<br>')}</p></article>`).join('') : '<p class="nv-com-0">Todavía no hay comentarios. El tuyo puede ser el primero.</p>';
  }).catch(() => { L.innerHTML = '<p class="nv-com-0">Ahora mismo no se pueden cargar los comentarios.</p>'; });
  const falla = t => { err.textContent = t; err.hidden = !t; };
  f.addEventListener('submit', async e => {
    e.preventDefault(); if (b.disabled) return; falla('');
    const nombre = f.nombre.value.trim(), texto = f.texto.value.trim();
    if (nombre.length < 2 || texto.length < 2) return falla('Escribe tu nombre y tu comentario.');
    if (/https?:\/\/|www\./i.test(nombre + ' ' + texto)) return falla('No se pueden poner enlaces en los comentarios.');
    b.disabled = true; b.textContent = 'Enviando…';
    try {
      if (!f.web.value) await cPide('', { method:'POST', headers:{ Prefer:'return=minimal' }, body:JSON.stringify({ noticia:id, nombre, texto }) });
      f.outerHTML = '<p class="nv-com-g" role="status"><b>Gracias, lo hemos recibido.</b> Tu comentario saldrá aquí cuando lo revisemos.</p>';
    } catch (x) { b.disabled = false; b.textContent = 'Enviar comentario'; falla('No se ha podido enviar. Prueba otra vez dentro de un rato.'); }
  });
}

/* ---------- Recursos visuales ----------
   En los datos: recursos: [{ tras:<apartado>, tipo, … }]. Solo cifras que ya están en la noticia.
   · cifras  → datos: [[número, unidad, texto]]           · desfase → filas: [[nombre, minutos, detalle]]
   · fecha   → de, a (AAAA-MM-DD)                          · votos   → rondas: [[título, [[nombre, n]]]]
   Salen solos: las listas con importes (barras) y las listas con fechas (hojas de calendario).       */
const nEs = x => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const RECURSO = {
  cifras: r => `<div class="nv-cif n${r.datos.length}">${r.datos.map(([a, u, t]) => `<div class="nv-r"><p><b class="tnum" data-cuenta="${a}">${nEs(a)}</b> <i>${esc(u)}</i></p><span>${esc(t)}</span></div>`).join('')}</div>`,
  desfase: r => { const M = Math.max(...r.filas.map(f => Math.abs(f[1]))); return `<figure class="nv-des nv-an" aria-label="${esc(r.titulo)}"><figcaption>${esc(r.titulo)}</figcaption>
    <p class="nv-des-e" aria-hidden="true"><span>Antes</span><span>Después</span></p>${r.filas.map(([n, m, d], i) => `<div class="nv-des-f ${m < 0 ? 'an' : 'de'}" style="--p:${Math.abs(m) / M};--i:${i}"><p><b>${esc(n)}</b> ${esc(d)}</p><div><i></i><strong class="tnum">${Math.abs(m)} min ${m < 0 ? 'antes' : 'después'}</strong></div></div>`).join('')}</figure>`; },
  fecha: r => { const hoja = (f, c) => { const d = parseISO(f); return `<div class="nv-hoja ${c}"><i>${MONTHS[d.getMonth()]}</i><b class="tnum">${d.getDate()}</b><span>${['domingo','lunes','martes','miércoles','jueves','viernes','sábado'][d.getDay()]}</span></div>`; };
    return `<div class="nv-fec nv-an" role="img" aria-label="Pasa del ${fmtLong(r.de)} al ${fmtLong(r.a)}">${hoja(r.de, 'vieja')}${icon('chevR', 26)}${hoja(r.a, 'nueva')}</div>`; },
  recorrido: r => recHTML(r),
  votos: r => `<div class="nv-vot">${r.rondas.map(([t, V]) => { let k = 0; return `<figure class="nv-an"><figcaption>${esc(t)}</figcaption><div class="nv-vot-p" aria-hidden="true">${V.map(([, n], j) => Array.from({ length:n }, () => `<i class="v${j}" style="--i:${k++}"></i>`).join('')).join('')}</div><p>${V.map(([n, x], j) => `<span class="v${j}"><b class="tnum">${x}</b> ${esc(n)}</span>`).join('')}</p></figure>`; }).join('')}</div>`
};
const recursos = (n, i) => (n.recursos || []).filter(r => r.tras === i && RECURSO[r.tipo]).map(r => RECURSO[r.tipo](r)).join('');
const cuentaA = b => { const n = +b.dataset.cuenta, t0 = performance.now(), T = 1100; b.style.minWidth = b.offsetWidth + 'px'; const f = t => { const p = tope((t - t0) / T); b.textContent = nEs(Math.round(n * (1 - Math.pow(1 - p, 4)))); if (p < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); };

/* ---------- Recorrido animado ----------
   Plano propio en <canvas> con las calles reales. Al llegar a él, la línea se dibuja sola y la cámara sigue a la hermandad;
   se detiene en los puntos clave y al final se aleja hasta ver el recorrido entero. Al tocar una hora, va a ese punto.
   Datos: /data/recorridos/<id>.json (calles, ruta y paradas, en el mismo orden que «horario»). Con «reducir movimiento» sale ya dibujado. */
const recHTML = r => { const K = r.clave.map(i => r.horario[i]); return `<figure class="nv-rec" data-rec="${esc(r.id)}" data-clave="${r.clave.join(',')}">
    <figcaption><small>${esc(r.sobre)}</small><b>${esc(r.titulo)}</b></figcaption>
    <div class="nv-rec-m"><canvas role="img" aria-label="${esc(r.alt)}"></canvas><p class="nv-rec-l" aria-hidden="true"><b></b><strong class="tnum"></strong></p><button type="button" class="nv-rec-b" hidden></button></div>
    <div class="nv-rec-h" role="group" aria-label="Ir a un punto del recorrido">${K.map(([n, h], j) => `<button type="button" data-p="${r.clave[j]}"><b class="tnum">${h}</b><span>${esc(n)}</span></button>`).join('')}</div>
    <details><summary>Horario calle a calle${icon('chevR', 16)}</summary><ol>${r.horario.map(([n, h]) => `<li${h ? ' class="h"' : ''}><b class="tnum">${h || ''}</b><span>${esc(n)}</span></li>`).join('')}</ol></details>
    <p class="nv-rec-f">${esc(r.fuente)} · Callejero: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a></p></figure>`; };
function recorridos(s){ s.el.querySelectorAll('.nv-rec').forEach(el => fetch(`/data/recorridos/${el.dataset.rec}.json`).then(r => { if (!r.ok) throw 0; return r.json(); }).then(D => recorrido(s, el, D)).catch(() => { $('.nv-rec-m', el).hidden = true; $('.nv-rec-h', el).hidden = true; $('details', el).open = true; })); }
function recorrido(s, el, D){
  const cv = $('canvas', el), c = cv.getContext('2d'), box = $('.nv-rec-m', el), lab = $('.nv-rec-l', el), bt = $('.nv-rec-b', el), H = [...el.querySelectorAll('.nv-rec-h button')];
  const clave = el.dataset.clave.split(',').map(Number), quieto = sinMover();
  const P = []; for (let i = 0; i < D.ruta.length; i += 2) P.push([D.ruta[i], D.ruta[i + 1]]);
  const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  const T = L[L.length - 1], S = D.paradas.map(([n, h, i]) => ({ n, h, d:L[i], p:P[i] }));
  const vias = D.calles.map(g => { const q = new Path2D(); g.forEach(a => { q.moveTo(a[0], a[1]); for (let i = 2; i < a.length; i += 2) q.lineTo(a[i], a[i + 1]); }); return q; });
  const xs = P.map(p => p[0]), ys = P.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const en = d => { let i = 1; while (i < L.length - 1 && L[i] < d) i++; const t = tope((d - L[i - 1]) / ((L[i] - L[i - 1]) || 1)); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * t, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * t, i]; };
  let W = 0, A = 0, dpr = 1, d = quieto ? T : 0, modo = quieto ? 'fin' : 'espera', k = 0, espera = 0, sig = 1, meta = 0, visto = false, raf = 0, antes = 0, act = -1;
  const cam = [P[0][0], P[0][1]];
  const mide = () => { W = box.clientWidth; A = box.clientHeight; dpr = Math.min(3, devicePixelRatio || 1); cv.width = W * dpr; cv.height = A * dpr; };
  const boton = () => { bt.hidden = quieto || modo === 'espera'; const x = modo === 'anda' ? 'Pausar' : modo === 'fin' ? 'Ver otra vez' : 'Seguir'; if (bt.textContent !== x) bt.textContent = x; };
  const rotulo = () => { let i = 0; S.forEach((x, j) => { if (x.d <= d + .5) i = j; }); if (modo === 'fin') i = S.length; if (i === act) return; act = i;
    lab.classList.toggle('no', i === S.length); if (S[i]) { $('b', lab).textContent = S[i].n; $('strong', lab).textContent = S[i].h || ''; }
    H.forEach(b => { const j = +b.dataset.p; b.classList.toggle('on', j <= i); b.classList.toggle('es', j === i); });
    const b = H.find(x => +x.dataset.p === i), R = b && b.parentElement; if (R && R.scrollWidth > R.clientWidth) R.scrollTo({ left:b.offsetLeft - R.offsetLeft - 20, behavior:'smooth' }); };
  const pinta = () => {
    const top = 34, bot = 34, lado = W < 560 ? 22 : 70, zv = Math.min((W - lado * 2) / (x1 - x0), (A - top - bot - 60) / (y1 - y0)), zs = W < 560 ? 1.02 : 1.35;
    const e = k * k * (3 - 2 * k), z = zv * Math.pow(zs / zv, e), cx = (x0 + x1) / 2 + (cam[0] - (x0 + x1) / 2) * e, cy = (y0 + y1) / 2 + (cam[1] - (y0 + y1) / 2) * e;
    const X = p => (p[0] - cx) * z + W / 2, Y = p => (p[1] - cy) * z + A / 2;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.fillStyle = '#0B1511'; c.fillRect(0, 0, W, A); c.lineCap = c.lineJoin = 'round';
    c.setTransform(dpr * z, 0, 0, dpr * z, dpr * (W / 2 - cx * z), dpr * (A / 2 - cy * z));
    c.strokeStyle = 'rgba(212,228,216,.13)'; c.lineWidth = tope(7 * z, 1.3, 9) / z; c.stroke(vias[0]); c.strokeStyle = 'rgba(212,228,216,.2)'; c.lineWidth = tope(9 * z, 1.8, 12) / z; c.stroke(vias[1]);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Ida y vuelta comparten calles: cada sentido va un poco a su derecha
    const g = 1.4 + 1.8 * e, Q = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [X(p) - (b[1] - a[1]) / m * g, Y(p) + (b[0] - a[0]) / m * g]; });
    const [, , hi] = en(d), f = tope((d - L[hi - 1]) / ((L[hi] - L[hi - 1]) || 1)), cab = [Q[hi - 1][0] + (Q[hi][0] - Q[hi - 1][0]) * f, Q[hi - 1][1] + (Q[hi][1] - Q[hi - 1][1]) * f];
    c.beginPath(); Q.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.strokeStyle = 'rgba(227,198,107,.3)'; c.lineWidth = 1.6; c.setLineDash([2, 6]); c.stroke(); c.setLineDash([]);
    if (d > 0) { c.beginPath(); for (let i = 0; i < hi; i++) i ? c.lineTo(Q[i][0], Q[i][1]) : c.moveTo(Q[i][0], Q[i][1]); c.lineTo(cab[0], cab[1]);
      c.strokeStyle = 'rgba(70,196,140,.2)'; c.lineWidth = 9 + 7 * e; c.stroke(); c.strokeStyle = '#46C48C'; c.lineWidth = 2.6 + 2.6 * e; c.stroke(); }
    const fam = getComputedStyle(el).fontFamily; c.textBaseline = 'middle';
    // Calles por las que ya ha pasado
    if (e > .55) { c.globalAlpha = (e - .55) / .45; c.font = `600 12.5px ${fam}`; c.textAlign = 'left'; S.forEach((x, j) => { if (clave.includes(j) || x.d > d || x.d < d - 420 || (W < 560 && (D.rotulos || {})[j] === 0)) return; const a = X(x.p), b = Y(x.p); c.fillStyle = '#F4EFE4'; c.beginPath(); c.arc(a, b, 3, 0, 7); c.fill(); c.lineWidth = 4; c.strokeStyle = '#0B1511'; c.strokeText(x.n, a + 10, b - 13); c.fillText(x.n, a + 10, b - 13); }); c.globalAlpha = 1; }
    // Puntos clave, con su hora
    const pos = D.rotulos || {};
    clave.forEach(j => { const x = S[j], a = X(x.p), b = Y(x.p), ya = x.d <= d + .5; c.globalAlpha = ya ? 1 : .55; c.fillStyle = '#0B1511'; c.beginPath(); c.arc(a, b, 6.5, 0, 7); c.fill(); c.fillStyle = '#E3C66B'; c.beginPath(); c.arc(a, b, 4.2, 0, 7); c.fill();
      if (!ya || (j === 0 && d >= T - 1 && e > .5) || (pos[j] && pos[j][3] && e < .5)) { c.globalAlpha = 1; return; }
      const o = pos[j] || ['', 0, -1], n = o[0] || x.n; c.font = `700 12px ${fam}`; const wn = c.measureText(n + ' ').width, wh = c.measureText(x.h).width, w = wn + wh + 18; let l = o[1] > 0 ? a + 13 : o[1] < 0 ? a - 13 - w : a - w / 2, lej = W < 560 && e < .5 && o[4], t = b + (lej || o[2]) * 23; l = tope(l, 8, Math.max(8, W - w - 8)); if (e > .2 && (a < -20 || a > W + 20)) return;
      c.strokeStyle = 'rgba(227,198,107,.5)'; c.lineWidth = 1; if (lej) { c.beginPath(); c.moveTo(a, b + 7 * Math.sign(lej)); c.lineTo(tope(a, l + 12, l + w - 12), t); c.stroke(); } c.fillStyle = 'rgba(11,21,17,.92)'; c.beginPath(); c.roundRect ? c.roundRect(l, t - 11.5, w, 23, 11.5) : c.rect(l, t - 11.5, w, 23); c.fill(); c.stroke(); c.textAlign = 'left'; c.fillStyle = '#F4EFE4'; c.fillText(n, l + 9, t + .5); c.fillStyle = '#E3C66B'; c.fillText(x.h, l + 9 + wn, t + .5); });
    c.globalAlpha = 1;
    if (modo !== 'fin' && modo !== 'espera') { c.fillStyle = 'rgba(227,198,107,.24)'; c.beginPath(); c.arc(cab[0], cab[1], 15 + 3 * Math.sin(performance.now() / 260), 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(cab[0], cab[1], 7, 0, 7); c.fill(); c.fillStyle = '#E3C66B'; c.beginPath(); c.arc(cab[0], cab[1], 4.6, 0, 7); c.fill(); }
  };
  const paso = t => { raf = 0; if (!el.isConnected || !visto) return; const dt = Math.min(.05, (t - antes) / 1000 || .016); antes = t;
    const kt = modo === 'fin' || modo === 'espera' ? 0 : 1; k += tope(kt - k, -dt / 1.5, dt / 1.5);
    if (modo === 'anda') { if (espera > 0) espera -= dt; else if (k > .75) { const lim = sig < clave.length ? S[clave[sig]].d : T; d = Math.min(lim, d + T / 19 * dt); if (d >= lim) { if (sig >= clave.length - 1) { d = T; modo = 'fin'; } else { espera = 1; sig++; } } } }
    else if (modo === 'va') { d += (meta - d) * (1 - Math.exp(-dt * 4)); if (Math.abs(meta - d) < .6) { d = meta; modo = 'para'; } }
    const p = en(d), u = 1 - Math.exp(-dt * 5); cam[0] += (p[0] - cam[0]) * u; cam[1] += (p[1] - cam[1]) * u;
    rotulo(); boton(); pinta(); if (!((modo === 'fin' && k === 0) || modo === 'espera')) raf = requestAnimationFrame(paso); };
  const sigue = () => { antes = performance.now(); if (!raf) raf = requestAnimationFrame(paso); };
  bt.addEventListener('click', () => { if (modo === 'anda') modo = 'para'; else { if (modo === 'fin' || d >= T) { d = 0; k = 0; cam[0] = P[0][0]; cam[1] = P[0][1]; } sig = clave.findIndex(j => S[j].d > d + .5); if (sig < 0) sig = clave.length - 1; espera = 0; modo = 'anda'; } sigue(); });
  H.forEach(b => b.addEventListener('click', () => { const j = +b.dataset.p; meta = S[j].d; if (quieto) { d = meta; k = 1; cam[0] = S[j].p[0]; cam[1] = S[j].p[1]; modo = 'para'; act = -1; rotulo(); pinta(); return; } modo = 'va'; sigue(); }));
  const listo = () => { mide(); rotulo(); boton(); pinta(); }; listo(); document.fonts && document.fonts.ready.then(pinta);
  if ('ResizeObserver' in window) new ResizeObserver(() => { if (box.clientWidth && (box.clientWidth !== W || box.clientHeight !== A)) { mide(); pinta(); } }).observe(box);
  if (quieto || !('IntersectionObserver' in window)) { d = T; modo = 'fin'; act = -1; rotulo(); pinta(); return; }
  new IntersectionObserver(es => { const e = es[es.length - 1]; visto = e.isIntersecting; if (visto && modo === 'espera' && e.intersectionRatio >= .55) { modo = 'anda'; espera = .5; } if (visto && modo !== 'espera') sigue(); }, { root:s.scroller, threshold:[0, .55] }).observe(box);
}

/* Escuchar la noticia con la voz del propio móvil */
function escuchar(s, n){
  const b = $('[data-oir]', s.el), S = window.speechSynthesis; if (!b) return; if (!S || !window.SpeechSynthesisUtterance) { b.hidden = true; return; }
  let on = false; const pinta = x => { on = x; b.classList.toggle('on', x); b.setAttribute('aria-pressed', x); $('span', b).textContent = x ? 'Parar' : 'Escuchar'; };
  const para = () => { if (on) { pinta(false); S.cancel(); } };
  b.addEventListener('click', () => { if (on) return para(); S.cancel();
    const T = [n.title, ...plain(n.text).split(/\n+/)].map(x => x.replace(/^[·-]\s*/, '').trim()).filter(Boolean), v = S.getVoices().filter(x => /^es/i.test(x.lang)); const voz = v.find(x => /ES$/i.test(x.lang)) || v[0];
    pinta(true); T.forEach((t, i) => { const u = new SpeechSynthesisUtterance(t); u.lang = 'es-ES'; if (voz) u.voice = voz; u.onerror = () => { if (on) pinta(false); }; if (i === T.length - 1) u.onend = () => pinta(false); S.speak(u); }); });
  const mo = new MutationObserver(() => { if (!s.el.isConnected) { para(); mo.disconnect(); } }); mo.observe(document.getElementById('stage') || document.body, { childList:true, subtree:true });
  window.addEventListener('pagehide', para);
}

/* ---------- Cuerpo del artículo ----------
   · «**Título**» solo en un párrafo  → ladillo
   · «**Clave.** texto»               → punto clave (se agrupan los seguidos)
   · lista «- **Fecha:** texto»       → filas con la clave a la izquierda
   · lista normal                     → lista con puntos
   · «"cita"»                         → cita destacada                       */
function body(ps){
  let out = '', pts = [];
  const flush = () => { if (pts.length) { out += `<div class="ar-points${pts.length > 3 ? ' nv-rail' : pts.length > 1 ? '' : ' one'}"${pts.length > 3 ? ' tabindex="0" role="group" aria-label="Tarjetas: desliza a los lados"' : ''}>${pts.join('')}</div>`; pts = []; } };
  ps.forEach(p => {
    const lines = p.split('\n').map(s => s.trim()).filter(Boolean);
    const only = p.match(/^\*\*([^*]+)\*\*$/);
    const point = !only && lines.length === 1 && p.match(/^\*\*([^*]+?)\.\*\*\s+([\s\S]+)$/);
    if (point) { pts.push(`<div class="ar-point nv-r"><h4>${esc(point[1])}</h4><p>${bold(point[2])}</p></div>`); return; }
    flush();
    if (only) { out += `<h3 class="ar-sub nv-pal" aria-label="${esc(only[1])}">${nvPal(only[1])}</h3>`; return; }
    // Párrafo con un ladillo en la primera línea y una lista debajo
    let i = 0;
    const head = lines[0].match(/^\*\*([^*]+)\*\*$/);
    if (head) { out += `<h3 class="ar-sub nv-pal" aria-label="${esc(head[1])}">${nvPal(head[1])}</h3>`; i = 1; }
    let buf = [], list = [];
    const fP = () => { if (buf.length) { out += `<p class="nv-r">${buf.map(bold).join('<br>')}</p>`; buf = []; } };
    const fL = () => { if (!list.length) return;
      // «**Clave:** texto» o «Clave corta: texto» → filas con la clave a la izquierda
      const key = x => x.match(/^\*\*([^*]+):\*\*\s*(.*)$/) || x.match(/^([^:*]{3,42}):\s+(.+)$/);
      const keyed = list.length > 1 && list.every(key);
      const K = keyed ? list.map(key) : [], imp = K.map(m => m[2].match(/^(.*?),?\s*([\d.]+),(\d\d) €\.?$/)), fec = K.map(m => m[1].match(/^(\d{1,2}) de ([a-z]+)(?:, (.+))?$/));
      if (K.length > 2 && imp.every(Boolean)) { const V = imp.map(m => +(m[2].replace(/\./g, '') + '.' + m[3])), M = Math.max(...V);
        out += `<div class="nv-bar">${K.map((m, j) => `<div class="nv-an" style="--p:${(V[j] / M).toFixed(3)}"><p><b>${esc(m[1])}</b><strong class="tnum">${imp[j][2]}${imp[j][3] === '00' ? '' : ',' + imp[j][3]} €</strong></p><i></i><small>${bold(imp[j][1])}</small></div>`).join('')}</div>`; }
      else if (K.length > 1 && fec.every(Boolean)) out += `<ol class="nv-cal">${K.map((m, j) => `<li class="nv-r"><span class="nv-cal-d"><b class="tnum">${fec[j][1]}</b><i>${esc(fec[j][2].slice(0, 3))}</i></span><p>${fec[j][3] ? `<b>${esc(fec[j][3])}.</b> ` : ''}${bold(cap(m[2]))}</p></li>`).join('')}</ol>`;
      else out += keyed
        ? `<dl class="ar-keys">${list.map(x => { const m = key(x); return `<div class="nv-r"><dt>${esc(m[1])}</dt><dd>${bold(cap(m[2]))}</dd></div>`; }).join('')}</dl>`
        : `<ul class="ar-list">${list.map(x => `<li class="nv-r">${bold(x)}</li>`).join('')}</ul>`;
      list = []; };
    for (; i < lines.length; i++) {
      const s = lines[i], q = s.match(/^["“](.+)["”]\.?$/);
      if (/^[-·]\s+/.test(s)) { fP(); list.push(s.replace(/^[-·]\s+/, '')); }
      else if (q) { fP(); fL(); out += `<blockquote class="ar-quote nv-luz">${nvLuz(q[1])}</blockquote>`; }
      else { fL(); buf.push(s); }
    }
    fP(); fL();
  });
  flush();
  return out;
}

/* El texto por apartados, con las fotos repartidas entre ellos. En los datos, «fotoTras» dice tras qué apartado va
   cada foto (0 = antes del primer ladillo) y «pies» su pie; si no están, se reparten solas. */
function cuerpo(n, ps, imgs){
  const esLad = p => /^\*\*[^*]+\*\*(\n|$)/.test(p), con = ps.some(esLad), G = [[]];
  ps.forEach(p => { if (con ? esLad(p) : G[G.length - 1].length > 1 && !(n.juntos && /^\*\*/.test(p) && /^\*\*/.test(G[G.length - 1].at(-1)))) G.push([]); G[G.length - 1].push(p); });
  const tras = imgs.map((u, k) => (n.fotoTras || [])[k] ?? Math.min(G.length - 1, Math.floor((k + 1) * G.length / (imgs.length + 1))));
  const foto = (u, k) => `<figure class="nv-foto nv-crece"><button type="button" class="ph" data-nph="${k}" aria-label="Ampliar la imagen${(n.pies || [])[k] ? ': ' + esc(n.pies[k]) : ''}">${img(u, 1200, { ws:[640, 1200], sizes:'(min-width:760px) 760px, 100vw', alt:(n.pies || [])[k] || '' })}</button>${(n.pies || [])[k] ? `<figcaption>${esc(n.pies[k])}</figcaption>` : ''}</figure>`;
  // «sangre»: { apartado: foto } → el ladillo de ese apartado va sobre la foto, a pantalla completa
  const sg = n.sangre || {}, usada = Object.values(sg);
  const escena = (i, g) => { const k = sg[i], u = imgs[k], t = g[0].split('\n')[0].replace(/\*\*/g, ''); return `<section class="nv-sang"><button type="button" class="nv-sang-p" data-nph="${k}" aria-label="Ampliar la imagen"><span class="nv-sang-m"><span class="nv-sang-i">${img(u, 1200, { ws:[640, 1200], sizes:'(min-width:760px) 760px, 180vw', alt:(n.pies || [])[k] || '', pos:(n.sangrePos || {})[i] || '' })}</span></span><span class="nv-sang-v"></span></button><h3 class="nv-sang-t nv-pal" aria-label="${esc(t)}">${nvPal(t)}</h3></section>`; };
  const cuerpoDe = (g, i) => sg[i] !== undefined && imgs[sg[i]] ? escena(i, g) + body(g.slice(1)) : body(g);
  return G.map((g, i) => cuerpoDe(g, i) + recursos(n, i) + imgs.map((u, k) => tras[k] === i && !usada.includes(k) ? foto(u, k) : '').join('')).join('');
}

/* Acto de la agenda como una entrada */
const ticket = e => { const d = parseISO(e.date); return `
  <button type="button" class="ar-tk nv-r" data-go="/agenda/${e.date}/${e.id}">
    <span class="ar-tk-date"><i>${['dom','lun','mar','mié','jue','vie','sáb'][d.getDay()]}</i><b class="tnum">${d.getDate()}</b><i>${MONTHS[d.getMonth()].slice(0, 3)}</i></span>
    <span class="ar-tk-txt"><small>${esc(e.timeTxt || e.time || 'Agenda')}</small><b>${esc(e.title)}</b><em>Ver en la agenda ${icon('chevR', 13)}</em></span>
    ${e.image ? `<span class="ar-tk-ph ph">${img(e.image, 300, { pos:e.imagePos || '' })}</span>` : ''}
  </button>`; };

register('/noticias/(\\d+)', 'noticias', id => {
  const n = NOTICIAS.find(x => x.id === +id); if (!n) return null;
  const ps = paras(n);
  const stand = ps[0] ? nvLuz(ps[0].replace(/\n/g, ' ')) : '';
  const imgs = (n.images || []).filter(u => u !== n.coverImage);
  const evs = (n.eventos || []).map(evById).filter(Boolean);
  const idx = NOTICIAS.indexOf(n);
  const more = [...NOTICIAS.slice(idx + 1), ...NOTICIAS.slice(0, idx)].slice(0, 3);
  const d = dparts(n.date);
  const [sig, ...otras] = more;
  const content = `
    <div class="stretch-head art-head nv-hero">
      <div class="nv-hero-ph ph">${pic(n, 1600, { ws:[640, 1000, 1400, 1600], sizes:'100vw', eager:true })}</div><span class="nv-hero-v"></span>
      <header class="nv-hero-t">
        <p class="nv-kick"><b>${esc(sec(n))}</b><span>${d ? `${d.d} ${d.m} ${d.y}` : esc(fmtNewsDate(n.date))}</span></p>
        <h1 class="nv-title selectable" aria-label="${esc(n.title)}">${nvPal(n.title)}</h1>
      </header>
    </div>
    <article class="ar nv">
      ${stand ? `<p class="nv-stand nv-luz selectable">${stand}</p>` : ''}
      <div class="ar-by nv-by">
        <img class="ar-by-mark" src="/icons/icon-192.png" alt="" width="40" height="40">
        <span class="ar-by-txt"><b>SS Ciudad Real</b><small>${n.sourceUrl ? `Fuente: <a class="ar-src" href="${esc(n.sourceUrl)}" target="_blank" rel="noopener">${esc(n.source)}</a>` : esc(n.source ? 'Fuente: ' + n.source : 'SS Ciudad Real')} · ${mins(n)} min</small></span>
        <button type="button" class="nv-oir" data-oir aria-pressed="false"><svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.2v15.6a1 1 0 0 0 1.5.86l12.6-7.8a1 1 0 0 0 0-1.72L8.5 3.34A1 1 0 0 0 7 4.2z"/></svg><span>Escuchar</span></button>
        <button type="button" class="nv-gusta" data-gusta="corto" aria-label="Me gusta" aria-pressed="false">${icon('heart', 20)}<span class="tnum"></span></button>
        <button type="button" class="ar-share" data-share aria-label="Compartir">${icon('share', 18)}</button>
      </div>
      <div class="ar-body nv-body article selectable">${cuerpo(n, ps.slice(1), imgs)}</div>
      ${evs.length ? `<aside class="ar-side"><h2 class="ar-sub nv-pal" aria-label="En la agenda">${nvPal('En la agenda')}</h2><div class="ar-tks">${evs.map(ticket).join('')}</div><p class="ar-side-note">Toca un acto para verlo y añadirlo a tu calendario.</p></aside>` : ''}
      ${n.sourceUrl || n.fotoCredit ? `<p class="ar-cred">${n.sourceUrl ? `Noticia elaborada por SS Ciudad Real a partir de la información publicada por <a class="ar-src" href="${esc(n.sourceUrl)}" target="_blank" rel="noopener">${esc(n.source)}</a>.` : ''}${n.fotoCredit ? ` Fotografías: ${esc(n.fotoCredit)}.` : ''}</p>` : ''}
      <div class="nv-fin nv-r"><button type="button" class="nv-gusta is-big" data-gusta="largo" aria-pressed="false">${icon('heart', 24)}<span class="tnum">Me gusta</span></button><button type="button" class="nv-comp" data-share>${icon('share', 20)}Compartir</button></div>
      ${cOn() ? cHTML() : ''}
      ${sig ? `<section class="nv-sig"><h2 class="ar-sub nv-pal" aria-label="Seguir leyendo">${nvPal('Seguir leyendo')}</h2>
        <button type="button" class="nv-sig-c nv-crece" data-go="/noticias/${sig.id}"><span class="nv-sig-in"><span class="ph">${pic(sig, 1200, { ws:[640, 1200], sizes:'(min-width:760px) 760px, 100vw' })}</span><span class="nv-sig-t"><small>${esc(sec(sig))} · ${esc(fmtNewsDate(sig.date))}</small><b>${esc(sig.title)}</b></span></span></button>
        ${otras.map(m => `<button type="button" class="ar-more-card nv-r" data-go="/noticias/${m.id}"><span class="ar-more-ph ph">${pic(m, 360, { ws:[360], sizes:'110px' })}</span>
          <span class="ar-more-txt"><small>${esc(sec(m))} · ${esc(fmtNewsDate(m.date))}</small><b>${esc(m.title)}</b></span></button>`).join('')}</section>` : ''}
    </article>
    <div class="ar-progress" aria-hidden="true"><i></i></div>`;
  return screen({ title:n.title, navTitle:'Noticia', large:false, grouped:true, clearNav:true, content, setup: s => {
    s.el.classList.add('has-stretch', 'is-article');
    const head = $('.stretch-head', s.el), nav = s.navbar, bar = $('.ar-progress i', s.el), art = $('.ar', s.el), im = $('.nv-hero-ph', s.el), tit = $('.nv-hero-t', s.el), quieto = sinMover();
    nav.classList.add('over-photo');
    const onScroll = () => {
      const y = s.scroller.scrollTop, hH = head.offsetHeight;
      if (im && !quieto) { im.style.transform = y < 0 ? `scale(${1 - y / hH})` : `translateY(${Math.min(y, hH) * .32}px) scale(${1 + Math.min(y, hH) / hH * .14})`; tit.style.opacity = 1 - tope((y - hH * .3) / (hH * .4)); }
      head.style.setProperty('--fade', Math.min(1, Math.max(0, y / (hH * .8))));
      const solid = y > hH - 100; nav.classList.toggle('solid', solid); nav.classList.toggle('show-title', solid); nav.classList.toggle('over-photo', !solid);
      const max = art.offsetTop + art.offsetHeight - s.scroller.clientHeight;
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, y / Math.max(1, max)))})`;
    };
    alBajar(s, onScroll); onScroll(); meGusta(s, n.id); comentarios(s, n.id); escuchar(s, n); recorridos(s);
    s.el.addEventListener('click', e => {
      const p = e.target.closest('[data-nph]'); if (p) openViewer(imgs.map(u => ({ url:u, credit:n.fotoCredit ?? n.source })), +p.dataset.nph, p);
      if (e.target.closest('[data-share]')) share(n.title, `${location.origin}/noticias/${n.id}`, toast);
    });
  } });
});


});
__def("js/app.js", function(__exports){
/* =====================================================================
   SS Ciudad Real · Arranque de la app
   ===================================================================== */
const { SP_PORTADA } = __req("js/screens/sanpedro.js");
const { applyPrefs, prefs, setPref, onPrefs } = __req("js/settings.js");
const { installSpringCurves } = __req("js/spring.js");
const { startRouter } = __req("js/router.js");
const { startPWA } = __req("js/pwa.js");
const { startMotion, startTabMotion } = __req("js/motion.js");
const { contarVisita } = __req("js/visitas.js");
const { icon, markLoaded } = __req("js/util.js");
const { openSheet } = __req("js/ui.js");
__req("js/screens/hoy.js");
__req("js/screens/agenda.js");
__req("js/screens/fototeca.js");
__req("js/screens/hermandades.js");
__req("js/screens/ajustes.js");
__req("js/screens/noticias.js");
__req("js/screens/ensayos.js");
__req("js/screens/sanpedro.js");
__req("js/screens/reportajes.js");

applyPrefs();
installSpringCurves();
startRouter();
startMotion();
startTabMotion();
startPWA();
contarVisita();

/* Estado de carga de las imágenes (esqueleto con brillo hasta que llegan) */
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.classList.add('is-loaded'); }, true);
document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG') { t.classList.add('is-broken'); t.closest('.ph')?.classList.add('is-broken'); } }, true);
markLoaded();

/* Bienvenida «Novedades» (solo la primera vez; si se entra directo a un libro o durante el lanzamiento de San Pedro, espera a otra visita para no tapar) */
if (!prefs.onboarded && !SP_PORTADA && !/\/(reportajes\/.|san-pedro)/.test(location.pathname + location.hash)) setTimeout(() => {
  const row = (ic, color, t, d) => `<li class="wn-row"><span class="wn-ico" style="color:${color}">${icon(ic, 34)}</span><span><b>${t}</b><span>${d}</span></span></li>`;
  const sh = openSheet({ label:'Te damos la bienvenida', plain:true, right:'', content:`<div class="whatsnew">
    <h1 class="wn-title">Te damos la bienvenida a SS Ciudad Real</h1>
    <ul class="wn-list">
      ${row('agenda', '#FF453A', 'Agenda cofrade', 'Procesiones, traslados, cultos y besamanos, día a día, como en Calendario.')}
      ${row('fototeca', '#0A84FF', 'Fototeca', 'Las fotografías de SS Ciudad Real de cada triduo y culto, con su marca.')}
      ${row('hermandades', 'var(--accent)', 'Hermandades', 'Titulares, sede, salida e itinerario de cada hermandad.')}
      ${row('wifiOff', '#30B054', 'Úsala sin conexión', 'Instálala en la pantalla de inicio y llévala contigo en la calle.')}
    </ul>
    <button type="button" class="btn btn-filled btn-wide" data-wn>Continuar</button></div>`, onClose: () => setPref('onboarded', true) });
  sh.body.addEventListener('click', e => { if (e.target.closest('[data-wn]')) sh.close(); });
}, 500);

/* Datos estructurados de la agenda (schema.org Event) */
(function eventsLD(){
  const today = new Date().toISOString().slice(0, 10);
  const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const fecha = d => { const [y, m, dd] = d.split('-'); return `${+dd} de ${MES[+m - 1]} de ${y}`; };
  const SSCR = { '@type':'Organization', name:'SS Ciudad Real', url:'https://ssciudadreal.es/' };
  const txt = v => (v == null ? '' : String(v).trim());
  // Protagonista explícito, si los datos lo recogen (banda, coro, pregonero, artista…); si no, el organizador
  const PROTA = [['performer', 'PerformingGroup'], ['banda', 'MusicGroup'], ['coro', 'MusicGroup'], ['pregonero', 'Person'], ['artista', 'Person']];
  const protagonista = e => {
    for (const [k, type] of PROTA) {
      const v = [].concat(e[k] || []).map(txt).filter(Boolean);
      if (v.length) return v.length === 1 ? { '@type':type, name:v[0] } : v.map(name => ({ '@type':type, name }));
    }
    return null;
  };
  // Normaliza los campos reales de cada evento (hermandad, dates, link, precio) a valores schema.org; nunca cadenas vacías
  const extra = e => {
    const start = e.dates ? e.dates[0] : e.date, end = e.dates ? e.dates[e.dates.length - 1] : e.date;
    const org = txt(e.hermandad) ? { '@type':'Organization', name:txt(e.hermandad) } : SSCR;
    const url = `${SITE.url}/agenda/${e.date}/${e.id}`;
    const ticket = e.link && txt(e.link.url) && /entrada/i.test(e.link.label || '') ? txt(e.link.url) : '';
    const price = txt(e.precio ?? e.price);
    // offers: precio real si consta; venta de entradas sin precio → Offer con la URL de venta y sin precio
    // (válido en schema.org; Google lo da por bueno con el aviso de «price» recomendado) y queda señalado
    // en SIN_PRECIO para completarlo; sin venta ni precio → entrada libre (0 €)
    let offers;
    if (price) offers = { '@type':'Offer', price, priceCurrency:'EUR', availability:'https://schema.org/InStock', url:ticket || url };
    else if (ticket) { offers = { '@type':'Offer', priceCurrency:'EUR', availability:'https://schema.org/InStock', url:ticket }; SIN_PRECIO.push(e.id); }
    else offers = { '@type':'Offer', price:'0', priceCurrency:'EUR', availability:'https://schema.org/InStock', url };
    return {
      endDate: end || start,
      organizer: org,
      performer: protagonista(e) || org,
      offers,
      fallbackDesc: `${e.title}, el ${fecha(start)}${e.dates && end !== start ? ` al ${fecha(end)}` : ''}, en ${e.location || 'Ciudad Real'}.`
    };
  };
  const SIN_PRECIO = [];
  const evs = EVENTOS.filter(e => !e.tbd && (e.dates || [e.date]).some(d => d >= today)).slice(0, 20).map(e => {
    const x = extra(e), desc = String(e.desc || '').replace(/<[^>]+>/g, '').trim().slice(0, 300);
    return {
    '@type':'Event', name:e.title, startDate:(e.dates ? e.dates[0] : e.date), endDate:x.endDate,
    eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode', eventStatus:'https://schema.org/EventScheduled',
    location:{ '@type':'Place', name:e.location || 'Ciudad Real', address:{ '@type':'PostalAddress', addressLocality:'Ciudad Real', addressCountry:'ES' } },
    image: e.image && /^https?:/.test(e.image) ? e.image : `${SITE.url}/img/og.jpg`,
    description: desc || x.fallbackDesc,
    organizer:x.organizer, performer:x.performer, offers:x.offers,
    url: `${SITE.url}/agenda/${e.date}/${e.id}`
  }; });
  if (SIN_PRECIO.length) console.info('[JSON-LD] Eventos con venta de entradas sin precio registrado:', SIN_PRECIO.join(', '));
  if (!evs.length) return;
  const s = document.createElement('script'); s.type = 'application/ld+json';
  s.textContent = JSON.stringify({ '@context':'https://schema.org', '@graph':evs }); document.head.appendChild(s);
})();

});
__req('js/app.js');