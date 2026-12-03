/* SS Ciudad Real · Casete de Hoy: la marcha del día (data/marchas.js).
   El casete es el reproductor: el botón dorado lo pone en marcha, las bobinas giran
   y la cinta pasa de una a otra según avanza la marcha. Suena desde YouTube (canales
   de las bandas), con su reproductor visible debajo, como piden sus condiciones.
   No se carga nada de YouTube hasta que se pulsa el botón. */
import { esc, cap, MONTHS, WEEKDAYS, parseISO, TODAY } from '../util.js';
import { prefs } from '../settings.js';

const LIST = typeof MARCHAS !== 'undefined' ? MARCHAS : {};
export const marchaHoy = () => LIST[TODAY] || null;

// Bobinas: radio del rollo de cinta según lo que queda (área constante, como en una cinta de verdad)
const R0 = 16, R1 = 36, CY = 143;
const pack = p => Math.sqrt(R0 * R0 + (R1 * R1 - R0 * R0) * Math.min(1, Math.max(0, p)));
const mmss = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const reel = cx => `<g transform="translate(${cx} ${CY})">
  <circle r="12" class="cas-hub"/><circle r="12" class="cas-hub-edge"/>
  <g class="cas-spin"><circle r="7.2" class="cas-hole"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="-1.25" y="-7.6" width="2.5" height="3.1" rx=".5" transform="rotate(${a})" class="cas-tooth"/>`).join('')}
    ${[30, 150, 270].map(a => `<circle cx="0" cy="-9.6" r="1" transform="rotate(${a})" class="cas-rivet"/>`).join('')}</g></g>`;

// Medidas de un casete de verdad (100,4 × 63,8 mm) a escala 400 × 254
const svg = () => `<svg class="cas-svg" viewBox="0 0 400 254" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="cas-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="cas-sh-a"/><stop offset="1" class="cas-sh-b"/></linearGradient>
    <linearGradient id="cas-gl" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="cas-gl-a"/><stop offset=".45" class="cas-gl-b"/></linearGradient>
    <clipPath id="cas-win"><rect x="110" y="123" width="180" height="40" rx="20"/></clipPath>
    <clipPath id="cas-lab"><rect x="22" y="20" width="356" height="164" rx="4"/></clipPath>
    <filter id="cas-grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="7"/><feColorMatrix values="0 0 0 0 .12  0 0 0 0 .09  0 0 0 0 .05  0 0 0 .55 0"/></filter>
  </defs>
  <rect x=".75" y=".75" width="398.5" height="252.5" rx="12" class="cas-shell"/>
  <path d="M13 1.6H387" class="cas-hi"/>
  <rect x="5.5" y="5.5" width="389" height="243" rx="8.5" class="cas-bevel"/>
  <rect x="44" y=".75" width="18" height="4" rx="1" class="cas-tab"/><rect x="338" y=".75" width="18" height="4" rx="1" class="cas-tab"/>
  ${[[13, 13], [387, 13], [13, 241], [387, 241], [200, 243]].map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="4.6" class="cas-screw"/><circle r="4.6" class="cas-screw-edge"/><path d="M-2.6 0h5.2M0 -2.6v5.2" class="cas-slot"/></g>`).join('')}
  <g clip-path="url(#cas-lab)">
    <rect x="22" y="20" width="356" height="164" class="cas-label"/>
    <rect x="22" y="20" width="356" height="164" class="cas-paper" filter="url(#cas-grain)"/>
  </g>
  <rect x="29.5" y="27.5" width="341" height="149" rx="1.5" class="cas-rule-o"/>
  <rect x="32.5" y="30.5" width="335" height="143" rx="1" class="cas-rule-i"/>
  <rect x="102" y="117" width="196" height="52" rx="26" class="cas-frame"/>
  <rect x="110" y="123" width="180" height="40" rx="20" class="cas-window"/>
  <g clip-path="url(#cas-win)">
    <circle cx="150" cy="${CY}" r="${pack(1)}" class="cas-tape" id="cas-ta"/>
    <circle cx="250" cy="${CY}" r="${pack(0)}" class="cas-tape" id="cas-tb"/>
    ${[176, 188, 200, 212, 224].map((x, i) => `<path d="M${x} 127v${i === 2 ? 6 : 3.5}" class="cas-tick"/>`).join('')}
    <rect x="110" y="123" width="180" height="40" class="cas-glass"/>
  </g>
  ${reel(150)}${reel(250)}
  <path d="M82 253.2 98 206.5H302L318 253.2" class="cas-foot"/>
  <path d="M104 211H296" class="cas-foot-hi"/>
  <circle cx="132" cy="233" r="5.2" class="cas-pin"/><circle cx="268" cy="233" r="5.2" class="cas-pin"/>
  <rect x="158" y="224" width="10" height="10" rx="1.5" class="cas-pin"/><rect x="232" y="224" width="10" height="10" rx="1.5" class="cas-pin"/>
  <rect x="186" y="214" width="28" height="7" rx="1.5" class="cas-pad"/>
</svg>`;

const dayTxt = () => { const d = parseISO(TODAY); return `${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };

export function casete(m){
  if (!m) return '';
  const long = m.t.length > 30 ? ' is-xlong' : m.t.length > 22 ? ' is-long' : '';
  return `<div class="cas" data-cas>
    <div class="cas-tape-wrap" data-cas-tape>
      ${svg()}
      <span class="cas-logo" role="img" aria-label="SS Ciudad Real"></span>
      <span class="cas-date">${esc(cap(dayTxt()))}</span>
      <p class="cas-title${long}">${esc(m.t)}</p>
      <p class="cas-by">${esc(m.b)}${m.c ? `<span>${esc(m.c)}</span>` : ''}</p>
      <span class="cas-day">Marcha<br>del día</span>
      <span class="cas-side" aria-hidden="true">A</span>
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
    ta.setAttribute('r', pack(1 - p).toFixed(2)); tb.setAttribute('r', pack(p).toFixed(2));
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
