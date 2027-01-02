/* =====================================================================
   SS Ciudad Real · Arranque de la app
   ===================================================================== */
import { SP_PORTADA } from './screens/sanpedro.js';
import { applyPrefs, prefs, setPref, onPrefs } from './settings.js';
import { installSpringCurves } from './spring.js';
import { startRouter } from './router.js';
import { startPWA } from './pwa.js';
import { startMotion, startTabMotion } from './motion.js';
import { contarVisita } from './visitas.js';
import { icon, markLoaded } from './util.js';
import { openSheet } from './ui.js';
import './screens/hoy.js';
import './screens/agenda.js';
import './screens/fototeca.js';
import './screens/hermandades.js';
import './screens/ajustes.js';
import './screens/noticias.js';
import './screens/ensayos.js';
import './screens/sanpedro.js';
import './screens/reportajes.js';

applyPrefs();
installSpringCurves();
startRouter();
startMotion();
startTabMotion();
startPWA();
contarVisita();

/* Estado de carga de las imágenes (esqueleto con brillo hasta que llegan) */
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') e.target.classList.add('is-loaded'); }, true);
document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG') { t.classList.add('is-broken'); t.closest('.ph')?.classList.add('is-broken'); } }, true);
markLoaded();

/* Bienvenida «Novedades» (solo la primera vez; si se entra directo a un libro o durante el lanzamiento de San Pedro, espera a otra visita para no tapar) */
if (!prefs.onboarded && !SP_PORTADA && !/\/(reportajes\/.|san-pedro)/.test(location.pathname + location.hash)) setTimeout(() => {
  const row = (ic, color, t, d) => `<li class="wn-row"><span class="wn-ico" style="color:${color}">${icon(ic, 34)}</span><span><b>${t}</b><span>${d}</span></span></li>`;
  const sh = openSheet({ label:'Te damos la bienvenida', plain:true, right:'', content:`<div class="whatsnew">
    <h1 class="wn-title">Te damos la bienvenida a SS Ciudad Real</h1>
    <ul class="wn-list">
      ${row('agenda', '#FF453A', 'Agenda cofrade', 'Procesiones, traslados, cultos y besamanos, día a día, como en Calendario.')}
      ${row('fototeca', '#0A84FF', 'Fototeca', 'Las fotografías de SS Ciudad Real de cada triduo y culto, con su marca.')}
      ${row('hermandades', 'var(--accent)', 'Hermandades', 'Titulares, sede, salida e itinerario de cada hermandad.')}
      ${row('wifiOff', '#30B054', 'Úsala sin conexión', 'Instálala en la pantalla de inicio y llévala contigo en la calle.')}
    </ul>
    <button type="button" class="btn btn-filled btn-wide" data-wn>Continuar</button></div>`, onClose: () => setPref('onboarded', true) });
  sh.body.addEventListener('click', e => { if (e.target.closest('[data-wn]')) sh.close(); });
}, 500);

/* Datos estructurados de la agenda (schema.org Event) */
(function eventsLD(){
  const today = new Date().toISOString().slice(0, 10);
  const MES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
  const fecha = d => { const [y, m, dd] = d.split('-'); return `${+dd} de ${MES[+m - 1]} de ${y}`; };
  const SSCR = { '@type':'Organization', name:'SS Ciudad Real', url:'https://ssciudadreal.es/' };
  const txt = v => (v == null ? '' : String(v).trim());
  // Protagonista explícito, si los datos lo recogen (banda, coro, pregonero, artista…); si no, el organizador
  const PROTA = [['performer', 'PerformingGroup'], ['banda', 'MusicGroup'], ['coro', 'MusicGroup'], ['pregonero', 'Person'], ['artista', 'Person']];
  const protagonista = e => {
    for (const [k, type] of PROTA) {
      const v = [].concat(e[k] || []).map(txt).filter(Boolean);
      if (v.length) return v.length === 1 ? { '@type':type, name:v[0] } : v.map(name => ({ '@type':type, name }));
    }
    return null;
  };
  // Normaliza los campos reales de cada evento (hermandad, dates, link, precio) a valores schema.org; nunca cadenas vacías
  const extra = e => {
    const start = e.dates ? e.dates[0] : e.date, end = e.dates ? e.dates[e.dates.length - 1] : e.date;
    const org = txt(e.hermandad) ? { '@type':'Organization', name:txt(e.hermandad) } : SSCR;
    const url = `${SITE.url}/agenda/${e.date}/${e.id}`;
    const ticket = e.link && txt(e.link.url) && /entrada/i.test(e.link.label || '') ? txt(e.link.url) : '';
    const price = txt(e.precio ?? e.price);
    // offers: precio real si consta; venta de entradas sin precio → Offer con la URL de venta y sin precio
    // (válido en schema.org; Google lo da por bueno con el aviso de «price» recomendado) y queda señalado
    // en SIN_PRECIO para completarlo; sin venta ni precio → entrada libre (0 €)
    let offers;
    if (price) offers = { '@type':'Offer', price, priceCurrency:'EUR', availability:'https://schema.org/InStock', url:ticket || url };
    else if (ticket) { offers = { '@type':'Offer', priceCurrency:'EUR', availability:'https://schema.org/InStock', url:ticket }; SIN_PRECIO.push(e.id); }
    else offers = { '@type':'Offer', price:'0', priceCurrency:'EUR', availability:'https://schema.org/InStock', url };
    return {
      endDate: end || start,
      organizer: org,
      performer: protagonista(e) || org,
      offers,
      fallbackDesc: `${e.title}, el ${fecha(start)}${e.dates && end !== start ? ` al ${fecha(end)}` : ''}, en ${e.location || 'Ciudad Real'}.`
    };
  };
  const SIN_PRECIO = [];
  const evs = EVENTOS.filter(e => !e.tbd && (e.dates || [e.date]).some(d => d >= today)).slice(0, 20).map(e => {
    const x = extra(e), desc = String(e.desc || '').replace(/<[^>]+>/g, '').trim().slice(0, 300);
    return {
    '@type':'Event', name:e.title, startDate:(e.dates ? e.dates[0] : e.date), endDate:x.endDate,
    eventAttendanceMode:'https://schema.org/OfflineEventAttendanceMode', eventStatus:'https://schema.org/EventScheduled',
    location:{ '@type':'Place', name:e.location || 'Ciudad Real', address:{ '@type':'PostalAddress', addressLocality:'Ciudad Real', addressCountry:'ES' } },
    image: e.image && /^https?:/.test(e.image) ? e.image : `${SITE.url}/img/og.jpg`,
    description: desc || x.fallbackDesc,
    organizer:x.organizer, performer:x.performer, offers:x.offers,
    url: `${SITE.url}/agenda/${e.date}/${e.id}`
  }; });
  if (SIN_PRECIO.length) console.info('[JSON-LD] Eventos con venta de entradas sin precio registrado:', SIN_PRECIO.join(', '));
  if (!evs.length) return;
  const s = document.createElement('script'); s.type = 'application/ld+json';
  s.textContent = JSON.stringify({ '@context':'https://schema.org', '@graph':evs }); document.head.appendChild(s);
})();
