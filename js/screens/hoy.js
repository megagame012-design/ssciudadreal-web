/* =====================================================================
   Hoy: la portada. Foto del día y, debajo, todo lo de la web en resumen:
   Agenda (cofrade / ensayos), Fototeca (Cambios del tiempo), Hermandades y Noticias.
   Fondo oscuro continuo, sin cortes: la foto funde con la página.
   ===================================================================== */
import { icon, esc, $, $$, img, MONTHS, WEEKDAYS, toISO, parseISO, cap, TODAY, nextSS, addDays, fmtNewsDate, timeOf, evDates, nextEvent, typeOf, typeName, hermsFor, easter, HERM_UNIQUE } from '../util.js';
import { screen, register, navigate } from '../router.js';
import { swap } from '../motion.js';
import { openEvent } from './evento.js';
import { profileBtn } from './common.js';
import { nextCitas, TIPOS } from './ensayos.js';
import { cambiosFeature } from './cambios.js';
import { reportajesFeature } from './reportajes.js';
import { SP_PORTADA, sanPedroHero, sanPedroCard } from './sanpedro.js';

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
