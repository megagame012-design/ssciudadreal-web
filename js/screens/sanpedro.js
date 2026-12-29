/* =====================================================================
   San Pedro 1955: la iglesia en 3D
   · Hoy: portada de lanzamiento (sanPedroHero) entre las fechas de LANZAMIENTO; el resto del año, tarjeta (sanPedroCard).
   · Reportajes: la misma tarjeta, junto al libro.
   · /san-pedro: la simulación (carpeta san-pedro-3d), a pantalla completa y por encima de todo.
   ===================================================================== */
import { h, $, icon, TODAY } from '../util.js';
import { screen, register, back } from '../router.js';

const LANZAMIENTO = { desde:'2026-12-29', hasta:'2027-01-31' };
export const SP_PORTADA = TODAY >= LANZAMIENTO.desde && TODAY <= LANZAMIENTO.hasta;
const I = 'img/san-pedro/';

export const sanPedroHero = (perfil, fecha, cuentas) => `<header class="home-hero hx-hero is-sp">
      <picture class="hh-photo"><source media="(min-width:760px) and (min-aspect-ratio:1/1)" srcset="${I}nave-h-1200.webp 1200w, ${I}nave-h.webp 2400w" sizes="100vw"><img src="${I}nave-v.webp" srcset="${I}nave-v-720.webp 720w, ${I}nave-v.webp 1290w" sizes="100vw" alt="La nave de San Pedro hacia 1955, reconstruida en 3D: los bancos, el púlpito y el altar mayor al fondo" width="1290" height="2300" fetchpriority="high" decoding="async"></picture>
      ${perfil}
      <div class="hh-text">
        <div class="hh-top">
          <p class="hh-over">${fecha}</p>
          <h1 class="hh-title">San Pedro<span>1955</span></h1>
        </div>
        <div class="hh-bot">
          <p class="hh-quote">Vuelve a entrar en la iglesia que desapareció con la reforma.</p>
          <button type="button" class="sp-go" data-go="/san-pedro">Entrar en la iglesia${icon('chevR', 18)}</button>
          ${cuentas}
        </div>
      </div>
    </header>`;

export const sanPedroCard = () => `<button type="button" class="spc" data-go="/san-pedro">
    <img src="${I}nave-h-1200.webp" srcset="${I}nave-h-1200.webp 1200w, ${I}nave-h.webp 2400w" sizes="(min-width:1200px) 1160px, 100vw" alt="La nave de San Pedro hacia 1955, reconstruida en 3D" width="1200" height="675" loading="lazy" decoding="async">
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
