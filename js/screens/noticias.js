/* =====================================================================
   Noticias · «La Gaceta»
   Portada con aire de periódico: cabecera con la fecha, noticia de portada,
   destacadas, columna de actualidad y archivo de noticias anteriores.
   El artículo se maqueta como una página de periódico: antetítulo, titular,
   entradilla, firma, ladillos, puntos clave, citas, actos de la agenda en
   forma de entrada, galería y barra de lectura.
   Nada se corta: titulares y entradillas se ven siempre enteros.
   ===================================================================== */
import { icon, esc, $, img, fmtNewsDate, fmtLong, richText, share, evById, parseISO, MONTHS, TODAY, cap } from '../util.js';
import { screen, register, navigate } from '../router.js';
import { toast, longPress } from '../ui.js';
import { openViewer } from './visor.js';
import { profileBtn } from './common.js';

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
      <span class="np-item-ph ph">${pic(n, 360, { ws:[240, 480], sizes:'120px' })}</span>
    </span>
    <span class="np-item-stand">${esc(lead(n))}</span>
    <span class="np-meta"><span>${esc(fmtNewsDate(n.date))} · ${mins(n)} min de lectura</span></span>
  </button>`;

const archRow = n => { const d = dparts(n.date); return `
  <button type="button" class="np-arch-row np-rev" data-go="/noticias/${n.id}" data-news="${n.id}">
    <span class="np-arch-date">${d ? `<b class="tnum">${d.d}</b><i>${d.m}</i>` : `<i>${esc(fmtNewsDate(n.date))}</i>`}</span>
    <span class="np-arch-txt"><small>${esc(sec(n))} · ${esc(n.source || 'SS Ciudad Real')}</small><b>${esc(n.title)}</b></span>
    ${icon('chevR', 16, 'np-arch-chev')}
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

/* ---------- Cuerpo del artículo ----------
   · «**Título**» solo en un párrafo  → ladillo
   · «**Clave.** texto»               → punto clave (se agrupan los seguidos)
   · lista «- **Fecha:** texto»       → filas con la clave a la izquierda
   · lista normal                     → lista con puntos
   · «"cita"»                         → cita destacada                       */
function body(ps){
  let out = '', pts = [];
  const flush = () => { if (pts.length) { out += `<div class="ar-points${pts.length > 1 ? '' : ' one'}">${pts.join('')}</div>`; pts = []; } };
  ps.forEach(p => {
    const lines = p.split('\n').map(s => s.trim()).filter(Boolean);
    const only = p.match(/^\*\*([^*]+)\*\*$/);
    const point = !only && lines.length === 1 && p.match(/^\*\*([^*]+?)\.\*\*\s+([\s\S]+)$/);
    if (point) { pts.push(`<div class="ar-point"><h4>${esc(point[1])}</h4><p>${bold(point[2])}</p></div>`); return; }
    flush();
    if (only) { out += `<h3 class="ar-sub"><span>${esc(only[1])}</span></h3>`; return; }
    // Párrafo con un ladillo en la primera línea y una lista debajo
    let i = 0;
    const head = lines[0].match(/^\*\*([^*]+)\*\*$/);
    if (head) { out += `<h3 class="ar-sub"><span>${esc(head[1])}</span></h3>`; i = 1; }
    let buf = [], list = [];
    const fP = () => { if (buf.length) { out += `<p>${buf.map(bold).join('<br>')}</p>`; buf = []; } };
    const fL = () => { if (!list.length) return;
      // «**Clave:** texto» o «Clave corta: texto» → filas con la clave a la izquierda
      const key = x => x.match(/^\*\*([^*]+):\*\*\s*(.*)$/) || x.match(/^([^:*]{3,42}):\s+(.+)$/);
      const keyed = list.length > 1 && list.every(key);
      out += keyed
        ? `<dl class="ar-keys">${list.map(x => { const m = key(x); return `<div><dt>${esc(m[1])}</dt><dd>${bold(cap(m[2]))}</dd></div>`; }).join('')}</dl>`
        : `<ul class="ar-list">${list.map(x => `<li>${bold(x)}</li>`).join('')}</ul>`;
      list = []; };
    for (; i < lines.length; i++) {
      const s = lines[i], q = s.match(/^["“](.+)["”]\.?$/);
      if (/^-\s+/.test(s)) { fP(); list.push(s.replace(/^-\s+/, '')); }
      else if (q) { fP(); fL(); out += `<blockquote class="ar-quote">${esc(q[1])}</blockquote>`; }
      else { fL(); buf.push(s); }
    }
    fP(); fL();
  });
  flush();
  return out;
}

/* Acto de la agenda como una entrada */
const ticket = e => { const d = parseISO(e.date); return `
  <button type="button" class="ar-tk" data-go="/agenda/${e.date}/${e.id}">
    <span class="ar-tk-date"><i>${['dom','lun','mar','mié','jue','vie','sáb'][d.getDay()]}</i><b class="tnum">${d.getDate()}</b><i>${MONTHS[d.getMonth()].slice(0, 3)}</i></span>
    <span class="ar-tk-txt"><small>${esc(e.timeTxt || e.time || 'Agenda')}</small><b>${esc(e.title)}</b><em>Ver en la agenda ${icon('chevR', 13)}</em></span>
    ${e.image ? `<span class="ar-tk-ph ph">${img(e.image, 300, { pos:e.imagePos || '' })}</span>` : ''}
  </button>`; };

register('/noticias/(\\d+)', 'noticias', id => {
  const n = NOTICIAS.find(x => x.id === +id); if (!n) return null;
  const ps = paras(n);
  const stand = ps[0] ? bold(ps[0].replace(/\n/g, ' ')) : '';
  const imgs = (n.images || []).filter(u => u !== n.coverImage);
  const evs = (n.eventos || []).map(evById).filter(Boolean);
  const idx = NOTICIAS.indexOf(n);
  const more = [...NOTICIAS.slice(idx + 1), ...NOTICIAS.slice(0, idx)].slice(0, 3);
  const d = dparts(n.date);
  const content = `
    <div class="stretch-head art-head ph">${pic(n, 1600, { ws:[640, 1000, 1400, 1600], sizes:'100vw', eager:true })}<span class="stretch-fade"></span></div>
    <article class="ar">
      <header class="ar-head">
        <p class="ar-kick"><b>${esc(sec(n))}</b>${d ? `<span class="ar-stamp"><b class="tnum">${d.d}</b>${d.m} ${d.y}</span>` : `<span class="ar-stamp">${esc(fmtNewsDate(n.date))}</span>`}</p>
        <h1 class="ar-title selectable">${esc(n.title)}</h1>
        ${stand ? `<p class="ar-stand selectable">${stand}</p>` : ''}
        <div class="ar-by">
          <img class="ar-by-mark" src="/icons/icon-192.png" alt="" width="40" height="40">
          <span class="ar-by-txt"><b>Redacción SS Ciudad Real</b><small>${n.sourceUrl ? `Fuente: <a class="ar-src" href="${esc(n.sourceUrl)}" target="_blank" rel="noopener">${esc(n.source)}</a>` : esc(n.source ? 'Fuente: ' + n.source : 'SS Ciudad Real')} · ${mins(n)} min de lectura</small></span>
          <button type="button" class="ar-share" data-share aria-label="Compartir">${icon('share', 18)}</button>
        </div>
      </header>
      <div class="ar-grid">
        <div class="ar-body article selectable">${body(ps.slice(1))}</div>
        ${evs.length ? `<aside class="ar-side np-rev"><h2 class="ar-side-h">En la agenda</h2><div class="ar-tks">${evs.map(ticket).join('')}</div><p class="ar-side-note">Toca un acto para verlo y añadirlo a tu calendario.</p></aside>` : ''}
      </div>
      ${imgs.length ? `<section class="ar-gal np-rev"><h2 class="ar-sec-h"><span>Imágenes</span></h2><div class="ar-gal-strip">${imgs.map((u, k) => `<button type="button" class="ar-gal-ph ph" data-nph="${k}" aria-label="Imagen ${k + 1}">${img(u, 900, { ws:[480, 900] , sizes:'(min-width:760px) 420px, 80vw' })}</button>`).join('')}</div></section>` : ''}
      ${n.sourceUrl || n.fotoCredit ? `<p class="ar-cred">${n.sourceUrl ? `Noticia elaborada por SS Ciudad Real a partir de la información publicada por <a class="ar-src" href="${esc(n.sourceUrl)}" target="_blank" rel="noopener">${esc(n.source)}</a>.` : ''}${n.fotoCredit ? ` Fotografías: ${esc(n.fotoCredit)}.` : ''}</p>` : ''}
      <div class="ar-actions"><button type="button" class="btn btn-filled btn-wide" data-share>${icon('share', 20)} Compartir noticia</button></div>
      ${more.length ? `<section class="ar-more np-rev"><h2 class="ar-sec-h"><span>Seguir leyendo</span></h2><div class="ar-more-grid">${more.map(m => `
        <button type="button" class="ar-more-card" data-go="/noticias/${m.id}"><span class="ar-more-ph ph">${pic(m, 600, { ws:[360, 600], sizes:'(min-width:760px) 260px, 40vw' })}</span>
          <span class="ar-more-txt"><small>${esc(sec(m))} · ${esc(fmtNewsDate(m.date))}</small><b>${esc(m.title)}</b></span></button>`).join('')}</div></section>` : ''}
    </article>
    <div class="ar-progress" aria-hidden="true"><i></i></div>`;
  return screen({ title:n.title, navTitle:'Noticia', large:false, grouped:true, clearNav:true, content, setup: s => {
    s.el.classList.add('has-stretch', 'is-article');
    const head = $('.stretch-head', s.el), nav = s.navbar, bar = $('.ar-progress i', s.el), art = $('.ar', s.el);
    nav.classList.add('over-photo');
    const onScroll = () => {
      const y = s.scroller.scrollTop, hH = head.offsetHeight;
      const im = head.querySelector('img'); if (im) im.style.transform = y < 0 ? `scale(${1 + -y / hH})` : `translateY(${y * 0.3}px) scale(${1 + Math.min(y, hH) / hH * 0.06})`;
      head.style.setProperty('--fade', Math.min(1, Math.max(0, y / (hH * .8))));
      const solid = y > hH - 100; nav.classList.toggle('solid', solid); nav.classList.toggle('show-title', solid); nav.classList.toggle('over-photo', !solid);
      const max = art.offsetTop + art.offsetHeight - s.scroller.clientHeight;
      bar.style.transform = `scaleX(${Math.min(1, Math.max(0, y / Math.max(1, max)))})`;
    };
    s.scroller.addEventListener('scroll', onScroll, { passive:true }); onScroll();
    s.el.addEventListener('click', e => {
      const p = e.target.closest('[data-nph]'); if (p) openViewer(imgs.map(u => ({ url:u, credit:n.fotoCredit || n.source })), +p.dataset.nph, p);
      if (e.target.closest('[data-share]')) share(n.title, `${location.origin}/noticias/${n.id}`, toast);
    });
  } });
});
