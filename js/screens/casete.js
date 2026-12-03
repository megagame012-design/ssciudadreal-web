/* SS Ciudad Real · Casete de Hoy: la marcha del día (data/marchas.js).
   El casete es el reproductor: el botón dorado lo pone en marcha, las bobinas giran
   y la cinta pasa de una a otra según avanza la marcha. Suena desde YouTube (canales
   de las bandas), con su reproductor visible debajo, como piden sus condiciones.
   No se carga nada de YouTube hasta que se pulsa el botón. */
import { esc, MONTHS, WEEKDAYS, parseISO, TODAY } from '../util.js';
import { prefs } from '../settings.js';

const LIST = typeof MARCHAS !== 'undefined' ? MARCHAS : {};
export const marchaHoy = () => LIST[TODAY] || null;

// Bobinas: radio del rollo de cinta según lo que queda (área constante, como en una cinta de verdad)
const R0 = 64, R1 = 150, CY = 488, XA = 545, XB = 910;
const pack = p => Math.sqrt(R0 * R0 + (R1 * R1 - R0 * R0) * Math.min(1, Math.max(0, p)));
const mmss = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

// Rectángulo con las esquinas cortadas en chaflán (etiqueta y su filete)
const notch = (x, y, w, h, c) => `M${x + c} ${y}H${x + w - c}L${x + w} ${y + c}V${y + h - c}L${x + w - c} ${y + h}H${x + c}L${x} ${y + h - c}V${y + c}Z`;
const screw = (x, y) => `<g transform="translate(${x} ${y})"><circle r="17" class="cas-screw"/><circle r="17" class="cas-screw-edge"/><path d="M-8 0h16M0 -8v16" class="cas-slot"/></g>`;
const hub = cx => `<g transform="translate(${cx} ${CY})">
  <circle r="58" class="cas-hub"/><circle r="58" class="cas-hub-edge"/><circle r="47" class="cas-hub-ring"/>
  <g class="cas-spin"><circle r="27" class="cas-hole"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="-6" y="-30" width="12" height="13" rx="2" transform="rotate(${a})" class="cas-tooth"/>`).join('')}</g></g>`;

// Dibujo a escala de la referencia (1460 × 833)
const svg = () => `<svg class="cas-svg" viewBox="0 0 1460 833" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="cas-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="cas-sh-a"/><stop offset="1" class="cas-sh-b"/></linearGradient>
    <radialGradient id="cas-tp"><stop offset=".35" class="cas-tp-a"/><stop offset="1" class="cas-tp-b"/></radialGradient>
    <radialGradient id="cas-sc" cx=".4" cy=".35"><stop offset="0" class="cas-sc-a"/><stop offset="1" class="cas-sc-b"/></radialGradient>
    <clipPath id="cas-body"><rect width="1460" height="833" rx="44"/></clipPath>
    <clipPath id="cas-win"><rect x="412" y="410" width="634" height="157" rx="78"/></clipPath>
    <clipPath id="cas-lab"><path d="${notch(70, 93, 1322, 547, 16)}"/></clipPath>
    <filter id="cas-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 .5  0 0 0 0 .45  0 0 0 0 .4  0 0 0 .5 0"/></filter>
  </defs>
  <rect x="0" y="0" width="1460" height="833" rx="44" class="cas-shell"/>
  <g clip-path="url(#cas-body)"><rect x="0" y="0" width="1460" height="833" class="cas-texture" filter="url(#cas-grain)"/></g>
  <rect x="14" y="14" width="1432" height="805" rx="34" class="cas-lip"/>
  <rect x="2" y="2" width="1456" height="829" rx="42" class="cas-edge-o"/>
  ${screw(53, 46)}${screw(1407, 46)}${screw(53, 778)}${screw(1407, 778)}
  <path d="M70 128V76a20 20 0 0 1 20-20H1372a20 20 0 0 1 20 20V128Z" class="cas-band"/>
  <g clip-path="url(#cas-lab)">
    <rect x="70" y="93" width="1322" height="547" class="cas-label"/>
    <rect x="70" y="93" width="1322" height="547" class="cas-paper" filter="url(#cas-grain)"/>
  </g>
  <path d="${notch(70, 93, 1322, 547, 16)}" class="cas-label-edge"/>
  <path d="${notch(82, 105, 1298, 523, 14)}" class="cas-rule"/>
  <rect x="378" y="381" width="700" height="217" rx="108" class="cas-frame"/>
  <rect x="378" y="381" width="700" height="217" rx="108" class="cas-frame-hi"/>
  <rect x="396" y="397" width="666" height="185" rx="92" class="cas-frame-in"/>
  <rect x="412" y="410" width="634" height="157" rx="78" class="cas-window"/>
  <g clip-path="url(#cas-win)">
    <circle cx="${XA}" cy="${CY}" r="${pack(0)}" class="cas-tape" id="cas-ta"/>
    <circle cx="${XB}" cy="${CY}" r="${pack(1)}" class="cas-tape" id="cas-tb"/>
    <rect x="412" y="410" width="634" height="157" rx="78" class="cas-win-line"/>
  </g>
  ${hub(XA)}${hub(XB)}
  <path d="M290 833 350 655H1110L1165 833" class="cas-foot"/>
  <path d="M357 662H1103" class="cas-foot-hi"/>
  <circle cx="472" cy="756" r="23" class="cas-pin"/><circle cx="983" cy="756" r="23" class="cas-pin"/>
  <rect x="566" y="714" width="40" height="40" rx="7" class="cas-pin"/><rect x="842" y="714" width="40" height="40" rx="7" class="cas-pin"/>
</svg>`;

const dayTxt = () => { const d = parseISO(TODAY); return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };

export function casete(m){
  if (!m) return '';
  const long = m.t.length > 28 ? ' is-xlong' : m.t.length > 20 ? ' is-long' : '';
  const d = parseISO(TODAY);
  return `<div class="cas" data-cas>
    <div class="cas-tape-wrap" data-cas-tape>
      ${svg()}
      <div class="cas-head"><span class="cas-side" aria-hidden="true">A</span><span class="cas-kicker">Marcha del día</span><span class="cas-date">${esc(dayTxt())}</span></div>
      <p class="cas-title${long}">${esc(m.t)}</p>
      <p class="cas-by">${esc(m.b)}</p>
      <span class="cas-mark cas-mark-l">SS Ciudad Real</span>
      <span class="cas-mark cas-mark-r">${esc(MONTHS[d.getMonth()])} • ${String(d.getDate()).padStart(2, '0')}</span>
    </div>
    <div class="cas-deck">
      <button type="button" class="cas-play" data-cas-play aria-label="Escuchar ${esc(m.t)}">
        <svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>
        <svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>
      </button>
      <div class="cas-meter">
        <div class="cas-bar"><span data-cas-fill></span></div>
        <div class="cas-times tnum"><span data-cas-cur>0:00</span><span data-cas-dur>Pulsa para escuchar</span></div>
      </div>
    </div>
    <div class="cas-video" data-cas-video hidden><div data-cas-frame></div></div>
    <p class="cas-note">Suena desde YouTube, en el canal de la banda</p>
  </div>`;
}

// Carga la API de YouTube una sola vez
let apiP;
const ytApi = () => apiP || (apiP = new Promise((ok, ko) => {
  if (window.YT?.Player) return ok(window.YT);
  const prev = window.onYouTubeIframeAPIReady;
  window.onYouTubeIframeAPIReady = () => { prev && prev(); ok(window.YT); };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.async = true;
  s.onerror = () => { apiP = null; ko(new Error('yt')); };
  document.head.appendChild(s);
}));

export function wireCasete(root, m){
  const el = root.querySelector('[data-cas]'); if (!el || !m) return () => {};
  const $c = s => el.querySelector(s);
  const btn = $c('[data-cas-play]'), fill = $c('[data-cas-fill]'), cur = $c('[data-cas-cur]'), dur = $c('[data-cas-dur]');
  const ta = $c('#cas-ta'), tb = $c('#cas-tb'), vid = $c('[data-cas-video]');
  if (prefs.motionOff) el.classList.add('no-motion');
  let player = null, tick = 0, triedAlt = false, loading = false;

  const paint = () => {
    if (!player?.getDuration) return;
    const d = player.getDuration() || 0, t = player.getCurrentTime() || 0, p = d ? t / d : 0;
    fill.style.transform = `scaleX(${p})`;
    ta.setAttribute('r', pack(p).toFixed(2)); tb.setAttribute('r', pack(1 - p).toFixed(2));
    cur.textContent = mmss(t); if (d) dur.textContent = mmss(d);
  };
  const setPlaying = on => {
    el.classList.toggle('is-playing', on);
    btn.setAttribute('aria-label', `${on ? 'Pausar' : 'Escuchar'} ${m.t}`);
    clearInterval(tick); if (on) tick = setInterval(paint, 250);
    paint();
  };
  const fail = () => { loading = false; el.classList.remove('is-loading'); dur.textContent = 'No se pudo cargar. Prueba más tarde'; };

  const start = async () => {
    loading = true; el.classList.add('is-loading'); dur.textContent = 'Cargando…';
    vid.hidden = false; el.classList.add('has-video');
    let YT; try { YT = await ytApi(); } catch (err) { return fail(); }
    player = new YT.Player($c('[data-cas-frame]'), {
      host: 'https://www.youtube-nocookie.com', videoId: m.yt, width: '100%', height: '100%',
      playerVars: { autoplay: 1, playsinline: 1, rel: 0, modestbranding: 1 },
      events: {
        onReady: e => { e.target.playVideo(); setTimeout(() => { if (loading) { el.classList.remove('is-loading'); dur.textContent = 'Toca el vídeo para empezar'; } }, 2500); },
        onStateChange: e => {
          const S = YT.PlayerState;
          if (e.data === S.PLAYING) { loading = false; el.classList.remove('is-loading'); setPlaying(true); }
          else if (e.data === S.PAUSED || e.data === S.ENDED) setPlaying(false);
          if (e.data === S.ENDED) { fill.style.transform = 'scaleX(1)'; }
        },
        // Vídeo borrado o que no deja insertarse: el de reserva
        onError: e => { if (!triedAlt && m.alt) { triedAlt = true; e.target.loadVideoById(m.alt); } else fail(); }
      }
    });
  };

  const toggle = () => {
    if (!player) { if (!loading) start(); return; }
    if (!player.getPlayerState) return;
    player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo();
  };
  btn.addEventListener('click', toggle);
  $c('[data-cas-tape]').addEventListener('click', toggle);
  return () => { clearInterval(tick); try { player?.destroy(); } catch (err) {} };
}
