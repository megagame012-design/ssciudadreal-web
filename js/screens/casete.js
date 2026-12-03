/* SS Ciudad Real · Casete de Hoy: la marcha del día (data/marchas.js).
   El casete es el reproductor. Al pulsar el botón dorado del pie, las letras de la
   etiqueta se desvanecen y la etiqueta se convierte en el vídeo de YouTube, que
   aparece fundido con el crema del papel. Al pausar, el vídeo se blanquea y vuelven
   las letras. La línea de tiempo se despliega en el pie la primera vez y se queda:
   se puede tocar o arrastrar para avanzar o retroceder.
   El vídeo se ve entero mientras suena (condiciones de YouTube).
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
</svg>`;

// Accesos directos: la misma grabación en Apple Music y Spotify; si no está, búsqueda en la app
const q = m => encodeURIComponent(`${m.t} ${m.b}`);
const amUrl = m => m.am ? `https://music.apple.com/es/song/${m.am}` : `https://music.apple.com/es/search?term=${q(m)}`;
const spUrl = m => m.sp ? `https://open.spotify.com/track/${m.sp}` : `https://open.spotify.com/search/${q(m)}`;
const AM_ICON = '<img src="img/icono-apple-music.png" width="20" height="24" alt="" aria-hidden="true">';
const SP_ICON = '<img src="img/icono-spotify.png" width="22" height="22" alt="" aria-hidden="true">';
// En el móvil, la app; si no está instalada, la web en esa misma pestaña.
// En el ordenador, la web en una ventana nueva (el enlace ya lleva target="_blank").
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const ANDROID = /Android/.test(navigator.userAgent);
const amApp = m => m.am ? `music://music.apple.com/es/song/${m.am}` : `music://music.apple.com/es/search?term=${q(m)}`;
const spApp = m => m.sp ? `spotify:track:${m.sp}` : `spotify:search:${q(m)}`;
const openApp = (app, web) => {
  let gone = false;
  const away = () => { if (document.hidden) gone = true; };
  document.addEventListener('visibilitychange', away);
  window.addEventListener('pagehide', away);
  location.href = app;
  setTimeout(() => {
    document.removeEventListener('visibilitychange', away); window.removeEventListener('pagehide', away);
    if (!gone && !document.hidden) location.href = web;   // la app no está: su web
  }, 1600);
};

const dayTxt = () => { const d = parseISO(TODAY); return `${WEEKDAYS[d.getDay()]} ${d.getDate()} de ${MONTHS[d.getMonth()]}`; };

export function casete(m){
  if (!m) return '';
  const long = m.t.length > 28 ? ' is-xlong' : m.t.length > 20 ? ' is-long' : '';
  return `<div class="cas" data-cas>
    <div class="cas-tape-wrap" data-cas-tape>
      ${svg()}
      <div class="cas-screen" aria-hidden="true"><div class="cas-vid"><div data-cas-frame></div></div></div>
      <div class="cas-face">
        <div class="cas-head" style="--i:0"><span class="cas-kicker">Marcha del día</span><span class="cas-date">${esc(dayTxt())}</span></div>
        <p class="cas-title${long}" style="--i:1">${esc(m.t)}</p>
        <p class="cas-by" style="--i:2">${esc(m.b)}</p>
      </div>
      <div class="cas-ctrl">
        <button type="button" class="cas-play" data-cas-play aria-label="Escuchar ${esc(m.t)}">
          <svg class="i-play" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.6-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z"/></svg>
          <svg class="i-pause" viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="5" width="4" height="14" rx="1.2"/><rect x="13.5" y="5" width="4" height="14" rx="1.2"/></svg>
        </button>
        <div class="cas-track" data-cas-track role="slider" tabindex="-1" aria-label="Posición de la marcha" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext="0:00">
          <span class="cas-rail"><span class="cas-fill" data-cas-fill></span><span class="cas-knob" data-cas-knob></span></span>
        </div>
        <span class="cas-time tnum" data-cas-cur>0:00</span>
      </div>
    </div>
    <p class="cas-status" data-cas-status aria-live="polite"></p>
    <div class="cas-apps" role="group" aria-label="Escuchar en otras apps">
      <a class="cas-app" data-cas-app="am" href="${esc(amUrl(m))}" target="_blank" rel="noopener">${AM_ICON}<span>Apple Music</span></a>
      <a class="cas-app" data-cas-app="sp" href="${esc(spUrl(m))}" target="_blank" rel="noopener">${SP_ICON}<span>Spotify</span></a>
    </div>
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
  const btn = $c('[data-cas-play]'), track = $c('[data-cas-track]'), fill = $c('[data-cas-fill]'), knob = $c('[data-cas-knob]');
  const cur = $c('[data-cas-cur]'), status = $c('[data-cas-status]'), ta = $c('#cas-ta'), tb = $c('#cas-tb');
  if (prefs.motionOff) el.classList.add('no-motion');
  let player = null, tick = 0, triedAlt = false, loading = false, drag = null, want = false;

  const dur = () => (player?.getDuration && player.getDuration()) || 0;
  const show = p => {
    p = Math.min(1, Math.max(0, p));
    fill.style.transform = `scaleX(${p})`; knob.style.left = `${p * 100}%`;
    ta.setAttribute('r', pack(p).toFixed(2)); tb.setAttribute('r', pack(1 - p).toFixed(2));
  };
  const paint = () => {
    if (!player?.getCurrentTime || drag) return;
    const d = dur(), t = player.getCurrentTime() || 0;
    show(d ? t / d : 0);
    cur.textContent = mmss(t);
    track.setAttribute('aria-valuemax', Math.floor(d)); track.setAttribute('aria-valuenow', Math.floor(t));
    track.setAttribute('aria-valuetext', `${mmss(t)} de ${mmss(d)}`);
  };
  const setPlaying = on => {
    el.classList.toggle('is-playing', on);
    el.classList.toggle('is-live', on);
    el.classList.toggle('is-video', on);
    btn.setAttribute('aria-label', `${on ? 'Pausar' : 'Escuchar'} ${m.t}`);
    clearInterval(tick); if (on) tick = setInterval(paint, 250);
    paint();
  };
  const say = t => { status.textContent = t; el.classList.toggle('has-status', !!t); };
  const fail = () => { loading = false; el.classList.remove('is-loading', 'is-video'); say('No se pudo cargar la marcha. Prueba más tarde.'); };

  const start = async () => {
    loading = true; want = true; say('');
    el.classList.add('is-loading', 'is-video', 'has-started');
    el.classList.toggle('is-still', !!m.fy);   // foto fija: centrada; vídeo de verdad: a toda la pantalla
    track.tabIndex = 0;
    let YT; try { YT = await ytApi(); } catch (err) { return fail(); }
    player = new YT.Player($c('[data-cas-frame]'), {
      host: 'https://www.youtube-nocookie.com', videoId: m.yt, width: '100%', height: '100%',
      playerVars: { autoplay: 1, controls: 0, playsinline: 1, rel: 0, fs: 0, iv_load_policy: 3, disablekb: 1 },
      events: {
        onReady: e => { e.target.playVideo(); setTimeout(() => { if (loading) { el.classList.remove('is-loading'); el.classList.add('is-live'); say('Toca el vídeo para empezar'); } }, 2500); },
        onStateChange: e => {
          const S = YT.PlayerState;
          if (e.data === S.PLAYING) { loading = false; say(''); el.classList.remove('is-loading'); if (!want) { e.target.pauseVideo(); return; } setPlaying(true); }
          else if (e.data === S.PAUSED || e.data === S.ENDED) { want = false; setPlaying(false); }
          if (e.data === S.ENDED) show(1);
        },
        // Vídeo borrado o que no deja insertarse: el de reserva
        onError: e => { if (!triedAlt && m.alt) { triedAlt = true; el.classList.toggle('is-still', !!m.fa); e.target.loadVideoById(m.alt); } else fail(); }
      }
    });
  };

  const toggle = () => {
    if (!player) { if (!loading) start(); return; }
    if (!player.getPlayerState) return;
    // Lo que pidió el usuario por última vez manda, aunque YouTube siga cargando tras un salto
    want = !want;
    if (want) { player.playVideo(); setPlaying(true); } else { player.pauseVideo(); setPlaying(false); }
  };
  btn.addEventListener('click', toggle);
  // Accesos a las apps: en el móvil se abre la app (iOS: las dos por su esquema; Android:
  // Spotify por su esquema y Apple Music por su enlace, que Android pasa a la app)
  el.querySelectorAll('[data-cas-app]').forEach(a => a.addEventListener('click', e => {
    const am = a.dataset.casApp === 'am';
    if (IOS || (ANDROID && !am)) { e.preventDefault(); openApp(am ? amApp(m) : spApp(m), a.href); }
    else if (ANDROID) { e.preventDefault(); location.href = a.href; }
  }));
  // Tocar el casete (fuera de los mandos) también lo pone en marcha o lo para
  $c('[data-cas-tape]').addEventListener('click', e => { if (!e.target.closest('.cas-ctrl')) toggle(); });

  // Línea de tiempo: tocar o arrastrar para ir a otro punto de la marcha
  const frac = e => { const r = track.getBoundingClientRect(); return (e.clientX - r.left) / r.width; };
  track.addEventListener('pointerdown', e => {
    if (!dur()) return;
    drag = frac(e); track.setPointerCapture(e.pointerId); el.classList.add('is-seeking');
    show(drag); cur.textContent = mmss(Math.min(1, Math.max(0, drag)) * dur());
  });
  track.addEventListener('pointermove', e => {
    if (drag === null) return;
    drag = frac(e); show(drag); cur.textContent = mmss(Math.min(1, Math.max(0, drag)) * dur());
  });
  const drop = () => {
    if (drag === null) return;
    const p = Math.min(1, Math.max(0, drag)); drag = null; el.classList.remove('is-seeking');
    player.seekTo(p * dur(), true); paint();
  };
  track.addEventListener('pointerup', drop); track.addEventListener('pointercancel', drop);
  track.addEventListener('keydown', e => {
    const d = dur(); if (!d) return;
    const t = player.getCurrentTime() || 0;
    const to = { ArrowRight: t + 5, ArrowUp: t + 5, ArrowLeft: t - 5, ArrowDown: t - 5, Home: 0, End: d - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault(); player.seekTo(Math.min(d, Math.max(0, to)), true); setTimeout(paint, 60);
  });

  return () => { clearInterval(tick); try { player?.destroy(); } catch (err) {} };
}
