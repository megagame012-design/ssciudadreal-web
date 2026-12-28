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
import { esc, img, slug, icon, HERMS, TODAY, $ } from '../util.js';
import { screen, register } from '../router.js';
import { openViewer } from './visor.js';

const findHerm = name => { const n = slug(name || ''); return n ? HERMS.find(x => slug(x.h.nombre || '') === n || slug(x.name) === n) : null; };

/* ---------- Datos ---------- */
const TIEMPOS = (typeof CAMBIOS_TIEMPOS !== 'undefined' ? CAMBIOS_TIEMPOS : []).slice().sort((a, b) => a.desde.localeCompare(b.desde));
const IMGS = () => typeof CAMBIOS_IMAGENES !== 'undefined' ? CAMBIOS_IMAGENES : [];
export const tiempoActual = () => TIEMPOS.filter(t => t.desde <= TODAY).pop() || TIEMPOS[0] || null;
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
export function cambiosHerm(x){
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
export function cambiosWidget(){
  const t = tiempoActual(); if (!t) return '';
  const { done, total } = progreso(t), pic = SECCION ? (SECCION.widget || SECCION.url) : portada(t), wpos = SECCION ? (SECCION.widgetPos || SECCION.pos) : '50% 16%';
  return `<button type="button" class="cb-widget" data-go="/fototeca/cambios">
    <span class="cb-widget-ph ph">${pic ? img(pic, 240, { pos:wpos }) : ''}</span>
    <span class="cb-widget-t"><small>Cambios · ${esc(t.periodo)} ${t.anio}</small><b>Así visten ${este(t)} ${esc(t.periodo)}</b><em>${done} de ${total} imágenes</em></span>
    ${icon('chevR', 18, 'cell-chev')}</button>`;
}

/* Tarjeta grande de Cambios (portada de Hoy y Fototeca): las caras de las imágenes ya publicadas, una junto a otra,
   y debajo el título, cuántas hay y el botón. Toda la tarjeta lleva a /fototeca/cambios/<tiempo actual>. */
export function cambiosFeature(){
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
export function wireCambios(root){
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-cb]'); if (!b) return;
    const c = byId(b.dataset.cb); if (!c) return;
    openViewer(c.photos, +b.dataset.k || 0, b);
  });
}
