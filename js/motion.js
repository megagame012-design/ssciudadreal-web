/* =====================================================================
   SS Ciudad Real · Movimiento («Cortejo»)
   Diseñado y probado antes en _auditoria/animaciones/index.html.
   1 Apertura de la portada (una vez por sesión)
   2 Revelado al desplazar (una vez por elemento, en cascada)
   5 Entrada de las galerías giratorias 3D
   6 Cuenta atrás: la cifra nueva sube
   (3 Foto que llega, 4 Pulsación y 7 Hilo dorado son solo CSS, en screens.css)
   Seguridad: nada se oculta hasta que el navegador confirma que está fuera de
   pantalla; sin IntersectionObserver o con «reducir movimiento», todo se ve sin más.
   ===================================================================== */
import { prefs } from './settings.js';

const root = document.documentElement;
const reduce = () => prefs.motionOff;
const REVEAL = '.h-card,.album-card,.news-card,.news-feature,.ag-card,.tcard,.h-feature,.hf-sec,.hf-tit,.ifc,.ev-about,.lib-card,.section,.np-rev';

export function startMotion(){
  // 1 · Apertura: solo la primera vez en cada visita y solo si se abre en Hoy
  try {
    if (!reduce() && !sessionStorage.getItem('sscr-intro') && document.querySelector('.tabview.is-active .screen.home')) {
      root.classList.add('m-intro');
      setTimeout(() => root.classList.remove('m-intro'), 2600);
    }
    sessionStorage.setItem('sscr-intro', '1');
  } catch (e) {}

  if (!('IntersectionObserver' in window)) return;
  const seen = new WeakSet();

  // 2 · Revelado: el primer aviso del navegador decide; lo que ya se ve no se anima
  const io = new IntersectionObserver(entries => {
    let k = 0;
    for (const e of entries) {
      const el = e.target;
      if (!seen.has(el)) {
        seen.add(el);
        if (e.isIntersecting || reduce()) { io.unobserve(el); continue; }
        el.classList.add('m-rev');
        continue;
      }
      if (!e.isIntersecting) continue;
      io.unobserve(el);
      el.style.setProperty('--m-d', Math.min(k++ * 60, 240) + 'ms');
      el.classList.add('m-in');
      // Al terminar se limpian las clases: el elemento recupera sus transiciones (pulsación…)
      const done = () => { el.classList.remove('m-rev', 'm-in'); el.style.removeProperty('--m-d'); };
      el.addEventListener('transitionend', ev => { if (ev.target === el && ev.propertyName === 'transform') done(); });
      setTimeout(done, 1400);
    }
  }, { rootMargin: '0px 0px -6% 0px' });

  // 5 · Galerías 3D: entrada la primera vez que aparecen
  const bandIO = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) { bandIO.unobserve(e.target); if (!reduce()) e.target.classList.add('m-band-in'); }
  }, { rootMargin: '0px 0px -10% 0px' });

  const scan = node => {
    if (!(node instanceof Element)) return;
    const list = node.matches(REVEAL) ? [node] : [];
    node.querySelectorAll(REVEAL).forEach(x => list.push(x));
    // Las que van dentro de otra que ya se revela no se animan por separado
    list.filter(x => !x.parentElement.closest(REVEAL)).forEach(x => io.observe(x));
    (node.matches('.cband') ? [node] : [...node.querySelectorAll('.cband')]).forEach(b => bandIO.observe(b));
  };
  const stage = document.getElementById('stage');
  if (stage) scan(stage);

  // Pantallas nuevas (al navegar) y cuenta atrás (6)
  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === 'childList') {
        const t = m.target instanceof Element ? m.target : m.target.parentElement;
        if (t && t.matches('[data-cd]')) { if (!reduce()) { t.classList.remove('m-tick'); void t.offsetWidth; t.classList.add('m-tick'); } continue; }
        m.addedNodes.forEach(scan);
      }
    }
  }).observe(stage || document.body, { childList:true, subtree:true });
}

/* ---------- 8 · Cambio de contenido: salida rápida y entrada en cascada ----------
   swap(el, render, dir): lo que hay se va (130 ms), se pinta lo nuevo con render() y entra (340 ms)
   con las tarjetas en cascada. dir = -1 / 1 da dirección (meses). Interrumpible: si llega otro
   cambio a mitad, solo se pinta el último. Con «reducir movimiento», solo un fundido corto. */
const swapTok = new WeakMap();
const CARDS = '.h-card,.album-card,.ag-card,.news-card,.pg-item,.lib-card';
const parts = el => getComputedStyle(el).display === 'contents' ? [...el.children] : [el];
export function swap(el, render, dir = 0){
  if (!el || !el.animate) { render(); return; }
  const k = {}; swapTok.set(el, k);
  parts(el).forEach(p => p.getAnimations().forEach(a => a.cancel()));
  if (reduce()) { render(); parts(el).forEach(p => p.animate([{ opacity:0 }, { opacity:1 }], { duration:150 })); return; }
  const outs = parts(el).map(p => p.animate([{ opacity:1, transform:'none' }, { opacity:0, transform:`translate(${-dir * 14}px,${dir ? 0 : -6}px)` }], { duration:130, easing:'cubic-bezier(.4,0,1,1)', fill:'forwards' }));
  Promise.all(outs.map(a => a.finished.catch(() => {}))).then(() => {
    if (swapTok.get(el) !== k) return;                 // llegó otro cambio: ese pintará
    render(); outs.forEach(a => a.cancel());
    parts(el).forEach(p => p.animate([{ opacity:0, transform:`translate(${dir * 18}px,${dir ? 0 : 10}px)` }, { opacity:1, transform:'none' }], { duration:340, easing:'cubic-bezier(.23,1,.32,1)' }));
    [...el.querySelectorAll(CARDS)].slice(0, 12).forEach((c, i) => c.animate([{ opacity:0, transform:'translateY(14px)' }, { opacity:1, transform:'none' }], { duration:420, delay:40 + i * 45, easing:'cubic-bezier(.23,1,.32,1)', fill:'backwards' }));
  });
}

/* ---------- 9 · Cambio de pestaña: la nueva sube 8 px y aparece (240 ms); la anterior se va al instante ---------- */
export function startTabMotion(){
  const stage = document.getElementById('stage'); if (!stage) return;
  let ready = false; setTimeout(() => { ready = true; }, 600);   // no en el arranque
  new MutationObserver(muts => {
    if (!ready || reduce()) return;
    for (const m of muts) {
      const v = m.target;
      if (!v.classList.contains('tabview') || !v.classList.contains('is-active') || (m.oldValue || '').includes('is-active')) continue;
      const top = v.lastElementChild; if (top && top.animate) top.animate([{ opacity:0, transform:'translateY(8px)' }, { opacity:1, transform:'none' }], { duration:240, easing:'cubic-bezier(.23,1,.32,1)' });
    }
  }).observe(stage, { attributes:true, attributeFilter:['class'], attributeOldValue:true, subtree:true });
}
