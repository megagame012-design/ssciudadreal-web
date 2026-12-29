/* =====================================================================
   Reportajes: la biblioteca de SS Ciudad Real
   Datos en data/data.js: REPORTAJES (uno por libro; el primero es el destacado).
   · Hoy: tarjeta de acceso (reportajesFeature), que lleva a /reportajes.
   · /reportajes: la biblioteca. Cada libro, de pie en su balda.
   · /reportajes/<libro>: el libro vivo (js/screens/libro.js), a pantalla completa y por encima de todo.
   ===================================================================== */
import { esc, $, icon } from '../util.js';
import { screen, register, back, navigate } from '../router.js';
import { abrirLibro } from './libro.js';
import { sanPedroCard } from './sanpedro.js';

const LISTA = typeof REPORTAJES !== 'undefined' ? REPORTAJES : [];
const porId = id => LISTA.find(r => r.id === id);
const libro = (r, cls = '') => `<span class="rp-book ${cls}"><span class="rp-book-in"><img src="${r.portada}" srcset="${r.portada.replace(/(\.\w+)$/, '-640$1')} 640w, ${r.portada} 1000w" sizes="(min-width:900px) 340px, 62vw" alt="Portada de «${esc(r.titulo)}»" width="1000" height="1414" decoding="async" draggable="false"></span></span>`;

/* ---------- Hoy: tarjeta de acceso a la biblioteca ---------- */
export function reportajesFeature(){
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
