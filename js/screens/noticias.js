/* =====================================================================
   Noticias · «La Gaceta»
   Portada con aire de periódico: cabecera con la fecha, noticia de portada,
   destacadas, columna de actualidad y archivo de noticias anteriores.
   El artículo se lee bajando, como los reportajes: foto a pantalla completa con
   el titular, entradilla que se enciende, ladillos y fotos que entran al llegar,
   me gusta, compartir y la noticia siguiente.
   Nada se corta: titulares y entradillas se ven siempre enteros.
   ===================================================================== */
import { icon, esc, $, img, fmtNewsDate, fmtLong, richText, share, evById, parseISO, MONTHS, TODAY, cap } from '../util.js';
import { screen, register, navigate } from '../router.js';
import { toast, longPress } from '../ui.js';
import { openViewer } from './visor.js';
import { profileBtn } from './common.js';
import { prefs } from '../settings.js';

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
