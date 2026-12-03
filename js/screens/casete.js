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
const R0 = 17, R1 = 37;
const pack = p => Math.sqrt(R0 * R0 + (R1 * R1 - R0 * R0) * Math.min(1, Math.max(0, p)));
const mmss = s => { s = Math.max(0, Math.floor(s || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

const reel = (cx, id) => `<g class="cas-reel" id="${id}" transform="translate(${cx} 142)">
  <circle r="11.5" class="cas-hub"/>
  <g class="cas-spin"><circle r="7" class="cas-hole"/>${[0, 60, 120, 180, 240, 300].map(a => `<rect x="-1.3" y="-7.4" width="2.6" height="3" rx=".6" transform="rotate(${a})" class="cas-tooth"/>`).join('')}</g></g>`;

const svg = () => `<svg class="cas-svg" viewBox="0 0 400 254" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="cas-sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="cas-sh-a"/><stop offset="1" class="cas-sh-b"/></linearGradient>
    <clipPath id="cas-win"><rect x="112" y="118" width="176" height="48" rx="24"/></clipPath>
  </defs>
  <rect x="1" y="1" width="398" height="252" rx="13" class="cas-shell"/>
  <rect x="6.5" y="6.5" width="387" height="241" rx="9" class="cas-bevel"/>
  ${[[17, 17], [383, 17], [17, 237], [383, 237], [200, 240]].map(([x, y]) => `<g transform="translate(${x} ${y})"><circle r="5" class="cas-screw"/><path d="M-2.8 0h5.6M0 -2.8v5.6" class="cas-slot"/></g>`).join('')}
  <rect x="24" y="18" width="352" height="164" rx="5" class="cas-label"/>
  <path d="M24 23a5 5 0 0 1 5-5h342a5 5 0 0 1 5 5v4H24Z" class="cas-band"/>
  <rect x="104" y="112" width="192" height="60" rx="30" class="cas-frame"/>
  <rect x="112" y="118" width="176" height="48" rx="24" class="cas-window"/>
  <g clip-path="url(#cas-win)">
    <circle cx="152" cy="142" r="${pack(1)}" class="cas-tape" id="cas-ta"/>
    <circle cx="248" cy="142" r="${pack(0)}" class="cas-tape" id="cas-tb"/>
    <path d="M112 124H288" class="cas-glint"/>
  </g>
  ${reel(152, 'cas-ra')}${reel(248, 'cas-rb')}
  <path d="M86 253 102 204H298L314 253" class="cas-foot"/>
  <circle cx="134" cy="232" r="5.5" class="cas-pin"/><circle cx="266" cy="232" r="5.5" class="cas-pin"/>
  <rect x="160" y="222" width="11" height="11" rx="1.5" class="cas-pin"/><rect x="229" y="222" width="11" height="11" rx="1.5" class="cas-pin"/>
</svg>`;

const dayTxt = () => { const d = parseISO(TODAY); return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };

export function casete(m){
  if (!m) return '';
  const long = m.t.length > 30 ? ' is-xlong' : m.t.length > 22 ? ' is-long' : '';
  return `<div class="cas" data-cas>
    <div class="cas-tape-wrap">
      ${svg()}
      <div class="cas-text">
        <div class="cas-row"><span class="cas-side">A</span><span class="cas-kicker">Marcha del día</span><span class="cas-date">${esc(dayTxt())}</span></div>
        <p class="cas-title${long}">${esc(m.t)}</p>
        <p class="cas-by">${esc(m.b)}${m.c ? ` <span>· ${esc(m.c)}</span>` : ''}</p>
      </div>
      <span class="cas-mark cas-mark-l">SS Ciudad Real</span><span class="cas-mark cas-mark-r tnum">${esc(MONTHS[parseISO(TODAY).getMonth()])} · ${String(parseISO(TODAY).getDate()).padStart(2, '0')}</span>
    </div>
    <div class="cas-deck">
      <button type="button" class="cas-play" data-cas-play aria-label="Escuchar ${esc(m.t)}">
        <svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>
        <svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>
      </button>
      <div class="cas-meter">
        <div class="cas-bar"><span data-cas-fill></span></div>
        <div class="cas-times tnum"><span data-cas-cur>0:00</span><span data-cas-dur>Toca para escuchar</span></div>
      </div>
    </div>
    <div class="cas-video" data-cas-video hidden><div data-cas-frame></div></div>
    <p class="cas-note">Grabación de la banda en YouTube</p>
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

  btn.addEventListener('click', () => {
    if (!player) { if (!loading) start(); return; }
    if (!player.getPlayerState) return;
    player.getPlayerState() === 1 ? player.pauseVideo() : player.playVideo();
  });
  return () => { clearInterval(tick); try { player?.destroy(); } catch (err) {} };
}
