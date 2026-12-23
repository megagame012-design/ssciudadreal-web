/* =====================================================================
   Libro vivo: un libro de la biblioteca que se lee bajando
   Datos en libros/<id>/libro.pag (los genera _build/vivo.py con el mismo contenido que el PDF) y fotos en libros/<id>/i.
   · Portada: el libro se abre con el desplazamiento y su página pasa a ser la pantalla.
   · Cada capítulo empieza con una escena en WebGL: la fotografía original pasa a color mientras se baja, y tiene
     relieve (mapa de profundidad): se mueve con el ratón, con el desplazamiento o sola en el móvil.
   · Fotos fijas al lado del texto, tiras que corren de lado, comparador, plano que se toca, líneas de tiempo, cifras…
   · Todo se adapta: una columna en el móvil, dos en el ordenador. Con «reducir movimiento» se queda quieto y legible.
   · Las fotos viajan codificadas (.pag) y no se pueden arrastrar, guardar ni imprimir (una captura no se puede impedir).
   ===================================================================== */
import { h, esc, $, $$, icon } from '../util.js';
import { clamp } from '../spring.js';
import { prefs } from '../settings.js';

const CLAVE = [83, 83, 67, 105, 117, 100, 97, 100, 82, 101, 97, 108, 49, 56, 53];
async function bytes(url){
  const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status);
  const b = new Uint8Array(await r.arrayBuffer());
  for (let i = 0; i < b.length; i++) b[i] ^= CLAVE[i % 15] ^ (i * 31 & 255);
  return b;
}
const lerp = (a, b, t) => a + (b - a) * t;
const sua = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const palabras = t => t.split(' ').map((w, i) => `<span class="w"><span style="--i:${i}">${w}</span></span>`).join(' ');
const luces = t => t.replace(/<[^>]+>/g, '').split(' ').map(w => `<span class="lz">${esc(w)}</span>`).join(' ');

/* ---------- Escena con relieve (WebGL) ---------- */
const VS = 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const FS = `precision highp float;varying vec2 v;uniform sampler2D A,B,Z;uniform vec2 esc,des,mov,res;uniform float col,t,zoom,polvo,bn;
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 s=vec2(v.x,1.-v.y);vec2 u=(s-.5)/zoom+.5;u=u*esc+des;vec2 q=u;for(int i=0;i<5;i++){float d=texture2D(Z,q).r;q=u+mov*(d-.42);}
q=clamp(q,.002,.998);vec3 c=texture2D(B,q).rgb;vec3 n=bn>.5?texture2D(A,q).rgb:mix(vec3(.16,.05,.1),vec3(.97,.9,.95),dot(c,vec3(.3,.59,.11)));
float r=distance((s-vec2(.5,.36))*vec2(res.x/res.y,1.),vec2(0.));float e=r*.72+ns(s*vec2(res.x/res.y,1.)*5.)*.16+ns(s*18.)*.03;float k=col*1.45;float m=smoothstep(k-.07,k+.01,e);
vec3 o=mix(c,n,m);float borde=smoothstep(.075,0.,abs(e-k+.02))*step(.004,col)*step(col,.985);o+=borde*vec3(.52,.34,.2)*.75;
if(polvo>0.){float a=0.;for(int j=0;j<3;j++){float f=float(j);vec2 g=s*vec2(res.x/res.y,1.)*(5.+f*4.)+vec2(sin(t*.11+f)*.6+mov.x*(6.+f*9.),-t*(.05+f*.03)+mov.y*(6.+f*9.));vec2 i=floor(g),w=fract(g)-.5;float x=h2(i+f*7.);vec2 p=vec2(h2(i+3.1),h2(i+8.7))-.5;float l=length(w-p*.7);a+=smoothstep(.055-.01*f,0.,l)*step(.72,x)*(.4+.6*sin(t*(.4+x)+x*40.));}
o+=max(a,0.)*polvo*vec3(1.,.9,.74)*(.35+.65*smoothstep(1.1,.1,r));}
gl_FragColor=vec4(o,1.);}`;
function gl_(cv){
  const g = cv.getContext('webgl', { alpha:false, antialias:false, powerPreference:'low-power' }); if (!g) return null;
  const sh = (ty, s) => { const x = g.createShader(ty); g.shaderSource(x, s); g.compileShader(x); return x; };
  const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) return null;
  g.useProgram(p); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), g.STATIC_DRAW);
  const a = g.getAttribLocation(p, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const U = {}; ['A', 'B', 'Z', 'esc', 'des', 'mov', 'res', 'col', 't', 'zoom', 'polvo', 'bn'].forEach(n => { U[n] = g.getUniformLocation(p, n); });
  const tex = (i, im) => { g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture()); for (const k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T]) g.texParameteri(g.TEXTURE_2D, k, g.CLAMP_TO_EDGE); for (const k of [g.TEXTURE_MIN_FILTER, g.TEXTURE_MAG_FILTER]) g.texParameteri(g.TEXTURE_2D, k, g.LINEAR); g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, im); };
  return { g, U, tex };
}

export function abrirLibro(r, salir){
  const base = document.baseURI.replace(/[#?].*$/, '').replace(/[^/]*$/, '') + `libros/${r.id}/`;
  const quieto = prefs.motionOff || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fino = matchMedia('(hover:hover) and (pointer:fine)').matches;
  let vivo = true, B = null, cap = -1, urls = new Map(), yendo = false;
  const L = h(`<div class="lv${quieto ? ' is-quieto' : ''}" role="dialog" aria-modal="true" aria-label="${esc(r.titulo)}" style="--f:url('${base}f/nw.woff2')">
    <div class="lv-sc" tabindex="-1"><div class="lv-in"></div></div>
    <header class="lv-bar"><button type="button" class="lv-b" data-lv="salir" aria-label="Volver a la biblioteca">${icon('chevL', 22)}</button>
      <button type="button" class="lv-tt" data-lv="indice"><span></span></button>
      <button type="button" class="lv-b" data-lv="indice" aria-label="Índice" aria-expanded="false"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10"/></svg></button><i class="lv-pr" aria-hidden="true"></i></header>
    <aside class="lv-ix" aria-label="Índice" inert></aside>
    <div class="lv-tel" aria-hidden="true"><b></b><span></span></div>
    <p class="lv-car" role="status">Abriendo el libro…</p>
  </div>`);
  const sc = $('.lv-sc', L), inn = $('.lv-in', L), ix = $('.lv-ix', L), tel = $('.lv-tel', L), bar = $('.lv-bar', L);
  document.body.appendChild(L); document.documentElement.classList.add('lb-open');
  requestAnimationFrame(() => requestAnimationFrame(() => L.classList.add('is-on')));

  /* ---------- Fotos ---------- */
  const url = n => { if (!urls.has(n)) urls.set(n, bytes(`${base}i/${n}.pag`).then(b => URL.createObjectURL(new Blob([b], { type:'image/webp' })))); return urls.get(n); };
  const bmp = async n => { const im = new Image(); im.src = await url(n); await im.decode(); return im; };
  const foto = (k, cls = '', cap_ = true) => { const f = B.fotos[k]; if (!f) return ''; const at = `width="${f.w}" height="${f.h}"`;
    return `<figure class="ft ${cls}" style="--ar:${(f.w / f.h).toFixed(4)}"><button type="button" class="ft-b" data-ver="${k}" aria-label="Ampliar: ${esc(f.t.replace(/<[^>]+>/g, ''))}"><img data-f="${k}" ${at} alt="${esc(f.t.replace(/<[^>]+>/g, ''))}" draggable="false"></button>${cap_ ? `<figcaption><b>${f.n}</b>${f.t}</figcaption>` : ''}</figure>`; };
  const cargaImg = im => { const k = im.dataset.f; if (!k || im.dataset.ok) return; im.dataset.ok = 1; const w = im.getBoundingClientRect().width * Math.min(2, devicePixelRatio || 1);
    url(k + (w > 820 ? '-l' : '-s')).then(u => { im.src = u; return im.decode().catch(() => {}); }).then(() => im.classList.add('ok')).catch(() => { im.dataset.ok = ''; }); };

  /* ---------- Escenas ---------- */
  const escenas = new Map(); let raton = [0, 0], suave = [0, 0];
  const escena = (o, pos, extra = '') => `<div class="es" data-es="${o.k}" data-bn="${o.bn}" data-ar="${o.w / o.h}" data-pos="${pos}" style="background:${o.c}"><canvas></canvas>${extra}</div>`;
  async function monta(el){
    if (escenas.has(el)) return; const E = { el, col:0, t0:performance.now(), listo:false }; escenas.set(el, E);
    try {
      const k = el.dataset.es, bn = el.dataset.bn === '1', cv = $('canvas', el), [c, z, n] = await Promise.all([bmp(k + '-z'), bmp(k + '-d'), bn ? bmp(k + '-n') : null]);
      if (!vivo || !el.isConnected || !escenas.has(el)) return;
      const G = quieto ? null : gl_(cv);
      if (!G) { const im = new Image(); im.src = c.src; im.className = 'es-im'; im.alt = ''; im.style.objectPosition = el.dataset.pos; cv.replaceWith(im); el.classList.add('ok'); escenas.delete(el); return; }
      G.tex(0, n || c); G.tex(1, c); G.tex(2, z); const { g, U } = G; g.uniform1i(U.A, 0); g.uniform1i(U.B, 1); g.uniform1i(U.Z, 2); g.uniform1f(U.bn, bn ? 1 : 0);
      Object.assign(E, { G, cv, ar:c.naturalWidth / c.naturalHeight, listo:true }); el.classList.add('ok'); arranca();
    } catch (e) { escenas.delete(el); el.classList.add('fallo'); }
  }
  function desmonta(el){ const E = escenas.get(el); if (!E) return; escenas.delete(el); if (E.G) { const x = E.G.g.getExtension('WEBGL_lose_context'); x && x.loseContext(); const n = document.createElement('canvas'); E.cv.replaceWith(n); el.classList.remove('ok'); } }
  let raf = 0;
  function pinta(now){
    raf = 0; if (!vivo || document.hidden) return; let hay = false;
    suave[0] = lerp(suave[0], raton[0], .06); suave[1] = lerp(suave[1], raton[1], .06);
    for (const E of escenas.values()) { if (!E.listo) continue; const q = E.el.getBoundingClientRect(); if (q.bottom < -40 || q.top > innerHeight + 40) continue; hay = true;
      const { g, U } = E.G, d = Math.min(q.width > 900 ? 1.25 : 1.6, devicePixelRatio || 1), W = Math.round(E.el.clientWidth * d), H = Math.round(E.el.clientHeight * d);
      if (E.cv.width !== W || E.cv.height !== H) { E.cv.width = W; E.cv.height = H; g.viewport(0, 0, W, H); }
      const t = (now - E.t0) / 1000, a = W / H, [px, py] = E.el.dataset.pos.split(' ').map(x => parseFloat(x) / 100), ex = a > E.ar ? 1 : a / E.ar, ey = a > E.ar ? E.ar / a : 1;
      const pr = clamp((innerHeight - q.top) / (innerHeight + q.height), 0, 1), mx = fino ? suave[0] * .034 : Math.sin(t * .42) * .02, my = fino ? suave[1] * .02 : Math.cos(t * .31) * .008;
      E.col = lerp(E.col, E.meta ?? 0, .12);
      g.uniform2f(U.esc, ex, ey); g.uniform2f(U.des, (1 - ex) * px, (1 - ey) * py); g.uniform2f(U.mov, mx, my + (pr - .5) * .05); g.uniform2f(U.res, W, H);
      g.uniform1f(U.col, E.col); g.uniform1f(U.t, t); g.uniform1f(U.zoom, 1.07 + (E.z || 0) + Math.min(.03, t * .003)); g.uniform1f(U.polvo, E.el.dataset.polvo ? +E.el.dataset.polvo : .5);
      g.drawArrays(g.TRIANGLE_STRIP, 0, 4); }
    if (hay) arranca();
  }
  const arranca = () => { if (!raf && vivo) raf = requestAnimationFrame(pinta); };
  document.addEventListener('visibilitychange', arranca);
  if (fino) L.addEventListener('pointermove', e => { raton = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; });

  /* ---------- Piezas ---------- */
  const P = {
    t: b => `<div class="tx${b[2] ? ' capi' : ''}">${b[1].map(p => `<p>${p}</p>`).join('')}</div>`,
    h: b => `<h2 class="h2 pal">${palabras(esc(b[1]))}</h2>`,
    cita: b => `<p class="cita" data-an="luz">${luces(b[1])}</p>`,
    dato: b => `<dl class="dato">${b[1].map(([a, t]) => `<div class="sube"><dd data-n="${esc(a)}">${a}</dd><dt>${t}</dt></div>`).join('')}</dl>`,
    linea: b => `<ol class="ln" data-an="linea" style="--n:${b[1].length}">${b[1].map(([a, t]) => `<li class="${a === '1936' ? 'no' : ''}"><b>${a}</b><span>${t}</span></li>`).join('')}</ol>`,
    caja: b => `<aside class="caja sube${b[3] ? ' clara' : ''}"><h3>${b[1]}</h3>${b[2].map(p => `<p>${p}</p>`).join('')}</aside>`,
    tabla: b => `<div class="tb" role="table"><div class="tb-r tb-h" role="row">${b[1].map(x => `<span role="columnheader">${x}</span>`).join('')}</div>${b[2].map(f => `<div class="tb-r sube" role="row">${f.map((x, i) => `<span role="cell" data-c="${esc(b[1][i])}">${x}</span>`).join('')}</div>`).join('')}</div>`,
    plano: b => `<div class="pl"><p class="pl-a">Toca un número para ver qué había allí.</p><div class="pl-s">${b[1]}</div><div class="pl-l">${b[2].map(([n, t]) => `<button type="button" data-pl="${n}"><b>${n}</b>${t}</button>`).join('')}</div><div class="pl-f"></div></div>`,
    antig: () => barras('', [['Vera Cruz', [[1562, 1690, 'o']], '1562'], ['Soledad', [[1565, 1735, 'p']], '1565'], ['Santo Crucifijo, hoy Cristo del Perdón', [[1599, 1735, 'p']], '1599']], 1550, 1735, [1550, 1600, 1650, 1700], [['o', 'Extinguida a finales del XVII'], ['p', 'Sigue viva']]),
    sedes: () => barras('Dónde ha tenido su sede cada hermandad', [['Soledad', [[1565, 1907, 'o'], [1907, 1916, 's'], [1916, 2026, 'p']]], ['Cristo del Perdón', [[1599, 2026, 'p']]], ['Jesús Caído', [[1605, 2026, 'p']]], ['Huerto', [[1688, 2026, 'p']]], ['Nazareno', [[1725, 1836, 'o'], [1836, 2026, 'p']]], ['Dolores', [[1845, 1936, 'p']]], ['Coronación', [[1926, 1936, 'p']]], ['Silencio', [[1942, 2026, 'p']]], ['Encuentro', [[1945, 2026, 'p']]], ['Misericordia', [[1985, 2026, 'p']]]], 1560, 2026, [1600, 1700, 1800, 1900, 2000], [['o', 'Convento o ermita'], ['s', 'San Juan de Dios'], ['p', 'San Pedro']]),
    tiempo: () => barras('La Pasionaria en el tiempo', [['Cristo del Perdón y de las Aguas', [[1599, 2026, 'o']], '1599', [1905, 1943]], ['Jesús Caído', [[1605, 2026, 'o']], '1605', [1912, 1943]], ['Oración en el Huerto', [[1688, 2026, 'o']], '1688', [1911, 1946]], ['Niño Jesús', [[1917, 1972, 's']], '1917', [1945]], ['Coronación de Espinas', [[1926, 1936, 's']], '1926'], ['El Encuentro', [[1945, 2026, 'o']], '1945', [1946]], ['La Misericordia', [[1985, 2026, 'o']], '1985', [1990]]], 1590, 2026, [1600, 1700, 1800, 1900, 2000], [['c', 'Llega una imagen nueva'], ['r', '1936']], 'Las cinco cofradías que forman hoy la Pasionaria nacieron con casi cuatro siglos de diferencia. Cada barra indica los años de vida de la hermandad o de su paso.', 1936)
  };
  function barras(ti, filas, a0, a1, ejes, ley, tx = '', raya = 0){
    const X = a => ((a - a0) / (a1 - a0) * 100).toFixed(2) + '%';
    return `<div class="br" data-an="ver">${ti ? `<h2 class="h2 pal">${palabras(ti)}</h2>` : ''}${tx ? `<p class="br-tx">${tx}</p>` : ''}<p class="br-ley">${ley.map(([c, t]) => `<span class="k-${c}">${t}</span>`).join('')}</p>
      <div class="br-g"><div class="br-ej" aria-hidden="true">${ejes.map(e => `<i style="left:${X(e)}"><b>${e}</b></i>`).join('')}${raya ? `<u style="left:${X(raya)}"></u>` : ''}</div>${filas.map(([n, g, d = '', ps = []], i) => `<div class="br-f" style="--i:${i}"><p>${n}${d ? ` <small>${d}</small>` : ''}</p><div>${g.map(([a, b, c]) => `<span class="k-${c}" style="left:${X(a)};width:calc(${X(b)} - ${X(a)})"></span>`).join('')}${ps.map(p => `<em style="left:${X(p)}" title="${p}"></em>`).join('')}</div></div>`).join('')}</div></div>`;
  }
  const pieza = b => P[b[0]] ? P[b[0]](b) : '';
  const tira = f => `<section class="ti" data-an="tira"><div class="ti-p"><div class="ti-c">${f.map(k => foto(k)).join('')}</div></div></section>`;
  const PAR = { d_grabado:['El grabado', 'La recreación', 'el grabado'], corona_2:['La fotografía de prensa', 'La recreación con IA', 'la fotografía'] };
  const compara = (a, b) => `<section class="cp an"><div class="cp-m" style="--ar:${(B.fotos[a].w / B.fotos[a].h).toFixed(3)}"><img data-f="${b}" alt="${esc(B.fotos[b].t)}" draggable="false"><div class="cp-a"><img data-f="${a}" alt="${esc(B.fotos[a].t)}" draggable="false"></div><input type="range" min="0" max="100" value="50" aria-label="Comparar ${PAR[a][2]} con la recreación"><i aria-hidden="true"></i></div><p class="cp-t"><span>${PAR[a][0]}</span><span>${PAR[a][1]}</span></p>${a === 'corona_2' ? `<p class="cp-n">${B.fotos[b].t}</p>` : ''}</section>`;
  let lado = 0;
  function fila(b){
    const T = b.t.map(pieza).join(''), E = b.e, f = b.f, dentro = E.filter(e => e[0] === 'cita'), fuera = E.filter(e => e[0] !== 'cita'); let x = '';
    if (T && f.length && f.length <= 2 && !PAR[f[0]]) { lado++; x = `<section class="la${lado % 2 ? '' : ' inv'}"><div class="la-t">${T}${dentro.map(pieza).join('')}</div><div class="la-f n${f.length}">${f.map(k => foto(k, 'rev')).join('')}</div></section>`; }
    else {
      if (T) { const i = b.t.findIndex(z => z[0] === 'h'), una = b.t.filter(z => z[0] === 'h').length === 1 && i === 0; x += una ? `<section class="so"><div class="so-h">${pieza(b.t[0])}</div><div class="so-t">${b.t.slice(1).map(pieza).join('')}</div></section>` : `<section class="so una"><div class="so-t">${T}</div></section>`; }
      if (PAR[f[0]]) x += compara(f[0], f[1]);
      else if (f.length === 1) x += `<section class="gr" data-an="crece">${foto(f[0])}</section>`;
      else if (f.length === 2) x += `<section class="du">${f.map(k => foto(k, 'rev')).join('')}</section>`;
      else if (f.length) x += tira(f);
      x += dentro.map(e => `<section class="ex ex-cita">${pieza(e)}</section>`).join('');
    }
    return x + (fuera.length ? `<section class="ex ex-${fuera.map(e => e[0]).join('-')} n${fuera.length}">${fuera.map(pieza).join('')}</section>` : '');
  }
  const nota = o => o.k === 'recreacion' ? ['El grabado original', 'Recreación con inteligencia artificial'] : o.k === 'c_corona_2' ? ['La fotografía de prensa', 'Recreación con inteligencia artificial'] : o.k === 'misericordia_3' ? ['Primera salida, 13 de abril de 1990. Foto Mena', 'Primera salida, 13 de abril de 1990. Foto Mena'] : o.k.startsWith('c_') ? ['La fotografía original', 'Con el color añadido por SS Ciudad Real con IA'] : ['', ''];
  const pildora = o => { const [a, b] = nota(o); return a ? `<p class="es-n"><span>${a}</span><span>${b}</span></p>` : ''; };
  const sang = b => `<section class="sg ${b.op.w > b.op.h ? 'h' : 'v'}" data-an="sang"><div class="sg-p">${escena(b.op, b.pos, '')}<div class="sg-v"></div><div class="sg-t"><h2 class="pal">${palabras(esc(b.t))}</h2><p>${esc(b.s)}</p>${pildora(b.op)}${b.op.o ? `<button type="button" class="lv-ver" data-ver="${b.op.o}">${nota(b.op)[0] ? 'Ver la foto original' : 'Ver la foto entera'}</button>` : ''}</div></div></section>`;
  const equis = b => `<section class="xx" data-an="equis"><div class="xx-p">${escena(b.op, b.pos)}<div class="xx-v"></div><h2>${esc(b.t)}</h2><p>${esc(b.s)}</p></div></section>`;

  /* ---------- Capítulos ---------- */
  const total = () => B.caps.length;
  function portada(){
    const f = B.fin;
    return `<section class="pt" data-an="portada"><div class="pt-p"><div class="pt-l"><div class="pt-h"><p>${f.intro[0].replace(/<[^>]+>/g, '')}</p></div><div class="pt-c"><img src="${r.portada}" alt="Portada de «${esc(r.titulo)}»" draggable="false"><i></i></div></div><p class="pt-baja">Baja para abrirlo</p></div></section>
      <section class="so una intro"><div class="so-t"><h2 class="h2 pal">${palabras('Antes de entrar')}</h2><div class="tx capi">${f.intro.map(p => `<p>${p}</p>`).join('')}</div></div></section>
      <section class="gr" data-an="crece">${foto('capillas_1')}</section>
      <section class="li"><h2 class="h2 pal">${palabras('Elige por dónde empezar')}</h2><div class="li-g">${B.caps.map(c => `<button type="button" class="li-c sube" data-cap="${c.n}"><span class="li-i"><img src="${base}m/c${c.n}.webp" alt="" loading="lazy" draggable="false"></span><b>${c.n}</b><strong>${esc(c.t)}</strong><small>${esc(c.tema)}</small></button>`).join('')}</div></section>`;
  }
  const apertura = c => { const v = c.op.w < c.op.h; return `<section class="ab ${v ? 'v' : 'h'}" data-an="abre"><div class="ab-p">${escena(c.op, c.pos)}<div class="ab-v"></div>
      <div class="ab-t"><p class="ab-n"><b>${c.n}</b><span>${esc(c.tema)}</span>${c.ano ? `<em data-n="${c.ano}">${c.ano}</em>` : ''}</p><h1 class="pal ya">${palabras(esc(c.t))}</h1></div><p class="ab-i" data-luz>${luces(c.intro)}</p>${pildora(c.op)}</div></section>`; };
  function siguiente(n){ const c = B.caps[n]; if (!c) return `<section class="sig fin"><button type="button" data-cap="99"><span><small>Para terminar</small><strong>Fechas, palabras y fuentes</strong></span></button></section>`;
    return `<section class="sig"><button type="button" data-cap="${c.n}"><img src="${base}m/c${c.n}.webp" alt="" loading="lazy" draggable="false"><span><small>Capítulo ${c.n}</small><strong>${esc(c.t)}</strong></span></button></section>`; }
  function final(){ const f = B.fin, tb = (id, t, x) => `<section class="fi" id="lv-${id}"><h2 class="h2 pal">${palabras(t)}</h2>${x}</section>`;
    return `<div class="fi-0"><nav class="fi-n">${[['crono', 'Cronología'], ['glos', 'Glosario'], ['preg', 'Lo que falta por saber'], ['des', 'Donde las fuentes no coinciden'], ['proc', 'Procedencia de las fotos'], ['bib', 'Bibliografía']].map(([a, b]) => `<button type="button" data-a="${a}">${b}</button>`).join('')}</nav></div>
      ${tb('crono', 'Cronología', `<ol class="cr" data-an="crono">${f.crono.map(([a, t]) => `<li class="${a.includes('1936') ? 'no' : ''}"><b>${a}</b><span>${t}</span></li>`).join('')}</ol>`)}
      ${tb('glos', 'Glosario', `<dl class="gl">${f.glos.map(([a, t]) => `<div class="sube"><dt>${a}</dt><dd>${t}.</dd></div>`).join('')}</dl>`)}
      ${tb('preg', 'Lo que falta por saber', `<dl class="gl pr">${f.preg.map(([a, t]) => `<div class="sube"><dt>${a}</dt><dd>${t}</dd></div>`).join('')}<div class="sube"><dt>¿Tienes una foto?</dt><dd>Si guardas alguna imagen antigua de San Pedro o de sus hermandades, SS Ciudad Real estará encantado de verla.</dd></div></dl>`)}
      ${tb('des', 'Donde las fuentes no coinciden', pieza(f.des))}
      ${tb('proc', 'Procedencia de las fotos', `<p class="br-tx">Los números corresponden a los que lleva cada imagen en su pie. Los derechos pertenecen a sus autores, archivos y propietarios. Antes de reproducir cualquiera de ellas hay que pedirles permiso.</p><dl class="gl">${f.proc.map(([o, k]) => `<div><dt>${o}.</dt><dd class="nums">${k.map(([n, q]) => `<button type="button" data-ver="${q}">${n}</button>`).join('')}</dd></div>`).join('')}</dl>`)}
      ${tb('bib', 'Bibliografía y fuentes', `<div class="bi">${f.bib.map(([t, l]) => `<h3>${t}</h3>${l.map(z => `<p>${z}</p>`).join('')}`).join('')}</div>`)}
      ${tb('leg', 'Sobre este libro', `<div class="bi"><p>Investigación, textos y edición: SS Ciudad Real. Diciembre de 2026.</p><p>Las fotografías en blanco y negro y varias postales se han igualado de tono, y algunas se han recortado ligeramente.</p><p>En la preparación de los textos y de esta página se han usado herramientas de inteligencia artificial. La imagen en color de la Virgen de los Dolores es una recreación hecha con esa tecnología.</p><p>Las imágenes a color que abren los capítulos parten de las fotografías originales. El color y el relieve se han añadido con inteligencia artificial, y el color es orientativo: de casi ninguna imagen perdida se conoce el real.</p></div>`)}
      <section class="sig fin"><button type="button" data-cap="0"><span><small>Has llegado al final</small><strong>Volver a la portada</strong></span></button></section>`; }

  /* ---------- Animación al bajar ---------- */
  let act = new Set(), io = null, ioA = null, ioE = null;
  const VH = () => sc.clientHeight;
  const an = {
    luz(el, q, H){ const w = el._w || (el._w = $$('.lz', el)), p = clamp((H * .88 - q.top) / (H * .5 + q.height * .6), 0, 1) * w.length; w.forEach((x, i) => { x.style.opacity = quieto ? 1 : lerp(.16, 1, clamp(p - i, 0, 1)); }); },
    linea(el, q, H){ el.style.setProperty('--p', quieto ? 1 : clamp((H * .82 - q.top) / (H * .34 + q.height * .8), 0, 1)); const l = el._l || (el._l = $$('li', el)), p = +el.style.getPropertyValue('--p'); l.forEach((x, i) => x.classList.toggle('on', p > (i + .15) / l.length)); },
    crono(el, q, H){ const p = quieto ? q.height : clamp(H * .62 - q.top, 0, q.height); el.style.setProperty('--h', p + 'px'); const l = el._l || (el._l = $$('li', el)); l.forEach(x => x.classList.toggle('on', x.offsetTop < p + 4)); },
    crece(el, q, H){ const f = $('.ft-b', el), p = quieto ? 1 : sua(0, 1, (H - q.top) / (H * .75)); f.style.transform = `scale(${lerp(.8, 1, p)})`; f.style.borderRadius = lerp(34, 4, p) + 'px'; },
    tira(el, q, H){ const c = el._c || (el._c = $('.ti-c', el)); if (!el._on) return; const p = clamp(-q.top / (q.height - H), 0, 1); c.style.transform = `translate3d(${-p * el._d}px,0,0)`; },
    ver(el, q, H){ if (q.top < H * .78) el.classList.add('on'); },
    abre(el, q, H){ const p = clamp(-q.top / (q.height - H), 0, 1), e = $('.es', el), E = escenas.get(e), a = quieto ? 1 : sua(.02, .52, p); if (E) { E.meta = a; E.z = p * .1; } el.style.setProperty('--a', quieto ? 1 : sua(.4, .55, p)); el.style.setProperty('--b', quieto ? 1 : sua(.5, .62, p)); el.classList.toggle('col', a > .5);
      const w = el._w || (el._w = $$('.ab-i .lz', el)), k = sua(.54, .86, p) * w.length; w.forEach((x, i) => { x.style.opacity = quieto ? 1 : lerp(.22, 1, clamp(k - i, 0, 1)); }); },
    sang(el, q, H){ const p = clamp(-q.top / (q.height - H), 0, 1), E = escenas.get($('.es', el)), a = quieto ? 1 : sua(.05, .7, p); if (E) { E.meta = a; E.z = (1 - p) * .1; } el.classList.toggle('col', a > .5); el.style.setProperty('--p', p); },
    equis(el, q, H){ const p = clamp((H - q.top) / (H + q.height), 0, 1), E = escenas.get($('.es', el)); if (E) { E.meta = 1; E.z = p * .18; } $('h2', el).style.transform = quieto ? '' : `translate3d(${lerp(14, -14, p)}%,0,0)`; },
    portada(el, q, H){ const p = quieto ? 0 : clamp(-q.top / (q.height - H), 0, 1), l = el._l || (el._l = $('.pt-l', el)), c = $('.pt-c', el), W = sc.clientWidth, w = l.offsetWidth, hh = l.offsetHeight;
      const a = sua(.04, .5, p), g = sua(.5, .92, p), k = lerp(1, Math.max(W / w, H / hh) * 1.12, g); c.style.transform = `rotateY(${-172 * a}deg)`; for (const x of c.children) x.style.opacity = 1 - sua(.42, .54, p);
      l.style.transform = `translate3d(${lerp(0, W > 820 ? w * .5 * a * (1 - g) : w * .18 * a * (1 - g), 1)}px,0,0) scale(${lerp(.97, 1, sua(0, .1, p)) * k})`; l.style.borderRadius = lerp(4, 0, g) + 'px'; $('.pt-h', el).style.opacity = 1 - sua(.52, .7, p); el.style.setProperty('--g', g); $('.pt-baja', el).style.opacity = 1 - sua(0, .08, p); }
  };
  let pend = 0;
  function tick(){ pend = 0; if (!vivo) return; const H = VH(); for (const el of act) { const f = an[el.dataset.an]; f && f(el, el.getBoundingClientRect(), H); }
    for (const im of vis) { const q = im.parentNode.getBoundingClientRect(); if (!quieto) im.style.transform = `translate3d(0,${((q.top + q.height / 2) / H - .5) * -5}%,0) scale(1.1)`; }
    const m = sc.scrollHeight - H, p = m > 0 ? sc.scrollTop / m : 0; bar.style.setProperty('--p', p); guarda(p); arranca(); }
  const pide = () => { if (!pend) pend = requestAnimationFrame(tick); };
  let vis = new Set(), gt = 0; const guarda = p => { clearTimeout(gt); gt = setTimeout(() => { if (cap >= 0) try { localStorage.setItem('sscr-libro-' + r.id, JSON.stringify({ c:cap, p:+p.toFixed(4) })); } catch (e) {} }, 300); };
  // La barra se esconde al bajar y solo vuelve si se sube con intención (no por un pequeño retroceso)
  let yA = 0, sube = 0; sc.addEventListener('scroll', () => { const y = sc.scrollTop, d = y - yA; yA = y; sube = d < 0 ? sube - d : 0;
    if (y < 80 || sube > 140) bar.classList.remove('ab'); else if (d > 0 && y > 160) bar.classList.add('ab'); pide(); }, { passive:true });
  function cuenta(el){
    if (el._c || quieto) return; el._c = 1; const s = el.dataset.n, m = s.match(/^(\d{1,3}(?:\.\d{3})+|\d+)/); if (!m || /^\d{1,2}\.\d{2}$/.test(s)) return;
    const v = +m[1].replace(/\./g, ''), an_ = !m[1].includes('.') && v > 1000 && v < 2100, a = an_ ? v - 60 : 0, t0 = performance.now(), D = 1300, pt = m[1].includes('.');
    const go = now => { const p = clamp((now - t0) / D, 0, 1), e = 1 - (1 - p) ** 4, x = Math.round(a + (v - a) * e); el.textContent = (pt ? x.toLocaleString('de-DE') : x) + s.slice(m[1].length); if (p < 1 && vivo) requestAnimationFrame(go); }; requestAnimationFrame(go);
  }
  function mideTiras(){ const movil = sc.clientWidth < 900 || quieto; $$('.ti', inn).forEach(el => { const c = $('.ti-c', el); el._on = !movil; el.classList.toggle('fija', !movil); c.style.transform = ''; if (!movil) { el._d = Math.max(0, c.scrollWidth - sc.clientWidth); el.style.height = VH() + el._d * 1.05 + 'px'; } else el.style.height = ''; }); }
  function conecta(){
    [io, ioA, ioE].forEach(o => o && o.disconnect()); act.clear(); vis.clear();
    io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const t = e.target; if (t.matches('img[data-f]')) { cargaImg(t); return; } t.classList.add('on'); if (t.matches('[data-n]')) cuenta(t); $$('[data-n]', t).forEach(cuenta); io.unobserve(t); }), { root:sc, rootMargin:'0px 0px -9% 0px', threshold:.01 });
    const lejos = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { cargaImg(e.target); lejos.unobserve(e.target); } }), { root:sc, rootMargin:'90% 60% 90% 60%' });
    ioA = new IntersectionObserver(es => { es.forEach(e => { const S = e.target.dataset.an ? act : vis; e.isIntersecting ? S.add(e.target) : S.delete(e.target); }); pide(); }, { root:sc, rootMargin:'12% 0px 12% 0px' });
    ioE = new IntersectionObserver(es => es.forEach(e => e.isIntersecting ? monta(e.target).then(pide) : desmonta(e.target)), { root:sc, rootMargin:'70% 0px 70% 0px' });
    $$('.pal,.sube,.rev,.an,.tx p,.ab-n em', inn).forEach(x => io.observe(x)); $$('[data-an]', inn).forEach(x => ioA.observe(x)); $$('.rev img', inn).forEach(x => ioA.observe(x)); $$('.es', inn).forEach(x => ioE.observe(x)); $$('img[data-f]', inn).forEach(x => lejos.observe(x));
    mideTiras(); pide(); const q = $('.pl', inn); q && plano(1, q);
  }
  const espera = ms => new Promise(f => setTimeout(f, ms));
  async function ve(n, p = 0, primera = false){
    if (yendo) return; yendo = true; indice(false); const c = B.caps[n - 1];
    if (!primera && !quieto) { $('b', tel).textContent = c ? c.n : ''; $('span', tel).textContent = c ? c.t : n === 0 ? r.titulo : 'Fechas, palabras y fuentes'; tel.className = 'lv-tel entra'; await espera(620); if (!vivo) return; }
    for (const el of [...escenas.keys()]) desmonta(el);
    urls.forEach(u => u.then(x => URL.revokeObjectURL(x)).catch(() => {})); urls = new Map(); lado = 0; cap = n;
    inn.innerHTML = n === 0 ? portada() : c ? apertura(c) + c.bl.map(b => b.k === 'sang' ? sang(b) : b.k === 'x' ? equis(b) : fila(b)).join('') + siguiente(n) : final();
    $('.lv-tt span', L).textContent = c ? c.t : n === 0 ? r.titulo : 'Fechas, palabras y fuentes'; bar.classList.remove('ab');
    $$('[data-cap]', ix).forEach(b => b.classList.toggle('on', +b.dataset.cap === n));
    sc.scrollTop = 0; conecta(); if (p > .004) { sc.scrollTop = p * (sc.scrollHeight - VH()); pide(); }
    if (!primera && !quieto) { await espera(260); tel.className = 'lv-tel sale'; await espera(640); tel.className = 'lv-tel'; }
    yendo = false; sc.focus({ preventScroll:true });
  }

  /* ---------- Índice ---------- */
  function indice(on){ on = on ?? !ix.classList.contains('on'); if (on === ix.classList.contains('on')) return; ix.classList.toggle('on', on); ix.inert = !on; $('.lv-b[aria-expanded]', L).setAttribute('aria-expanded', on); if (on) { const c = $('.on', $('.lv-ix-l', ix)); c && c.scrollIntoView({ block:'center' }); $('button', ix).focus({ preventScroll:true }); } }
  const pinIx = () => { ix.innerHTML = `<div class="lv-ix-h"><b>Índice</b><button type="button" class="lv-b" data-lv="indice" aria-label="Cerrar el índice">${icon('x', 20)}</button></div><div class="lv-ix-l"><button type="button" data-cap="0"><span><b>Portada</b></span></button>${B.caps.map(c => `<button type="button" data-cap="${c.n}"><i class="tnum">${c.n}</i><span><b>${esc(c.t)}</b><small>${esc(c.tema)}</small></span></button>`).join('')}<button type="button" data-cap="99"><span><b>Fechas, palabras y fuentes</b><small>Cronología, glosario y bibliografía</small></span></button></div>`; };

  /* ---------- Visor: ampliar una foto ---------- */
  let V = null;
  function ver(k){
    if (V) V.cierra(); const orden = [...new Set($$('.ft [data-ver]', inn).map(x => x.dataset.ver))]; if (!orden.includes(k)) orden.splice(0, orden.length, k);
    const o = h(`<div class="vf" role="dialog" aria-modal="true" aria-label="Fotografía ampliada"><div class="vf-s"><img alt="" draggable="false"></div><button type="button" class="lv-b vf-x" aria-label="Cerrar">${icon('x', 22)}</button><button type="button" class="lv-b vf-l" aria-label="Foto anterior">${icon('chevL', 26)}</button><button type="button" class="lv-b vf-r" aria-label="Foto siguiente">${icon('chevR', 26)}</button><p></p></div>`);
    const st = $('.vf-s', o), im = $('img', o), antes = document.activeElement; let i = orden.indexOf(k), z = 1, x = 0, y = 0;
    const pon = an_ => { im.style.transition = an_ && !quieto ? 'transform 280ms cubic-bezier(.23,1,.32,1)' : 'none'; const mx = Math.max(0, (im.offsetWidth * z - st.clientWidth) / 2), my = Math.max(0, (im.offsetHeight * z - st.clientHeight) / 2); x = clamp(x, -mx, mx); y = clamp(y, -my, my); im.style.transform = `translate3d(${x}px,${y}px,0) scale(${z})`; o.classList.toggle('zz', z > 1.01); };
    const a = async n => { i = (n + orden.length) % orden.length; const q = orden[i], f = B.fotos[q]; z = 1; x = y = 0; im.style.opacity = 0; $('p', o).innerHTML = `<b>${f.n}</b> ${f.t}`; $('.vf-l', o).hidden = $('.vf-r', o).hidden = orden.length < 2;
      const u = await url(q + '-l').catch(() => null); if (!V || orden[i] !== q || !u) return; im.src = u; im.alt = f.t.replace(/<[^>]+>/g, ''); await im.decode().catch(() => {}); const W = st.clientWidth, H = st.clientHeight, s = Math.min(W / f.w, H / f.h, 2.2); im.style.width = f.w * s + 'px'; im.style.height = f.h * s + 'px'; pon(); im.style.transition = 'opacity 260ms ease'; im.style.opacity = 1; };
    const zo = (nz, cx, cy, an_) => { const k2 = clamp(nz, 1, 6), f = k2 / z; x = cx - (cx - x) * f; y = cy - (cy - y) * f; z = k2; if (z === 1) x = y = 0; pon(an_); };
    const ce = e => { const q = st.getBoundingClientRect(); return [e.clientX - q.left - q.width / 2, e.clientY - q.top - q.height / 2]; };
    const Q = new Map(); let g = null, ul = 0;
    st.addEventListener('pointerdown', e => { Q.set(e.pointerId, ce(e)); try { st.setPointerCapture(e.pointerId); } catch (_) {} if (Q.size === 2) { const [p, q] = [...Q.values()]; g = { d:Math.hypot(p[0] - q[0], p[1] - q[1]), z }; } else g = { x0:ce(e)[0], y0:ce(e)[1], x, y, m:0 }; });
    st.addEventListener('pointermove', e => { if (!Q.has(e.pointerId) || !g) return; const c = ce(e); Q.set(e.pointerId, c); if (Q.size === 2 && g.d) { const [p, q] = [...Q.values()]; zo(g.z * Math.hypot(p[0] - q[0], p[1] - q[1]) / g.d, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); return; } if (g.d) return; const dx = c[0] - g.x0, dy = c[1] - g.y0; g.m = Math.max(g.m, Math.hypot(dx, dy)); g.dx = dx; g.dy = dy; if (z > 1) { x = g.x + dx; y = g.y + dy; pon(); } else { im.style.transition = 'none'; im.style.transform = `translate3d(${dx}px,${Math.max(0, dy)}px,0)`; } });
    const fin = e => { if (!Q.has(e.pointerId)) return; const c = Q.get(e.pointerId); Q.delete(e.pointerId); if (!g || g.d) { if (!Q.size) g = null; return; } const q = g; g = null; if (q.m < 8) { const t = performance.now(); if (t - ul < 300) { ul = 0; zo(z > 1 ? 1 : 2.6, c[0], c[1], true); } else { ul = t; if (e.target === st && z === 1) setTimeout(() => { if (ul === t) V && V.cierra(); }, 310); } return; }
      if (z > 1) return; if (Math.abs(q.dx) > 60 && Math.abs(q.dx) > Math.abs(q.dy) && orden.length > 1) a(i + (q.dx < 0 ? 1 : -1)); else if (q.dy > 110) V.cierra(); else pon(true); };
    st.addEventListener('pointerup', fin); st.addEventListener('pointercancel', fin);
    st.addEventListener('wheel', e => { e.preventDefault(); const c = ce(e); zo(z * Math.exp(-e.deltaY * (Math.abs(e.deltaY) < 40 ? .012 : .0025)), c[0], c[1]); }, { passive:false });
    $('.vf-x', o).onclick = () => V.cierra(); $('.vf-l', o).onclick = () => a(i - 1); $('.vf-r', o).onclick = () => a(i + 1);
    L.appendChild(o); requestAnimationFrame(() => o.classList.add('on'));
    V = { mueve: d => a(i + d), cierra(){ V = null; o.classList.remove('on'); setTimeout(() => o.remove(), 240); antes && antes.isConnected && antes.focus({ preventScroll:true }); }, menos(){ if (z > 1) { zo(1, 0, 0, true); return true; } return false; }, el:o };
    a(i); $('.vf-x', o).focus({ preventScroll:true });
  }

  /* ---------- Plano: qué había en cada número ---------- */
  const PLANO = { 1:'capillas_2', 2:'caido2_5', 3:'altar_3', 4:'milagrosa_2', 5:'perdon2_5', 6:'capillas_3', 7:'santos_1', 9:'soledad2_6', 10:'guia_3', 11:'silencio2_2' };
  function plano(n, root){ const o = $('.pl-f', root); $$('[data-pl]', root).forEach(b => b.classList.toggle('on', b.dataset.pl === String(n))); $$('circle', root).forEach((c, i) => c.classList.toggle('on', i + 1 === +n)); root.classList.add('eleg');
    const k = PLANO[n]; o.innerHTML = k && B.fotos[k] ? foto(k) : '<p class="pl-no">De este altar no hay foto en el libro.</p>'; const im = $('img', o); im && cargaImg(im); }

  /* ---------- Toques y teclado ---------- */
  L.addEventListener('click', e => {
    const c = e.target.closest('.pl circle, .pl text'); if (c) { const root = c.closest('.pl'), l = $$('circle', root); const n = c.tagName === 'circle' ? l.indexOf(c) + 1 : +c.textContent; if (n && n <= l.length) plano(n, root); return; }
    const b = e.target.closest('[data-lv],[data-cap],[data-ver],[data-pl],[data-a]'); if (!b) return; const d = b.dataset;
    if (d.lv === 'salir') salir(); else if (d.lv === 'indice') indice(); else if (d.cap !== undefined) { +d.cap === cap ? indice(false) : ve(+d.cap); } else if (d.ver) ver(d.ver); else if (d.pl) plano(d.pl, b.closest('.pl')); else if (d.a) $('#lv-' + d.a, inn).scrollIntoView({ behavior: quieto ? 'auto' : 'smooth' });
  });
  L.addEventListener('input', e => { const m = e.target.closest('.cp-m'); if (m) m.style.setProperty('--x', e.target.value + '%'); });
  const tecla = e => {
    if ((e.ctrlKey || e.metaKey) && /^[ps]$/i.test(e.key)) { e.preventDefault(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') { e.preventDefault(); if (V) { V.menos() || V.cierra(); } else if (ix.classList.contains('on')) indice(false); else salir(); return; }
    if (V && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); V.mueve(e.key === 'ArrowRight' ? 1 : -1); return; }
    if (e.key === 'Tab') { const root = V ? V.el : ix.classList.contains('on') ? ix : L, f = $$('button:not([disabled]):not([hidden]),input', root).filter(x => !x.closest('[inert]') && x.offsetParent !== null); if (!f.length) return; const i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1 || i < 0) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } }
  };
  document.addEventListener('keydown', tecla, true);
  for (const t of ['contextmenu', 'dragstart', 'copy']) L.addEventListener(t, e => e.preventDefault());
  let rz = 0, anW = innerWidth; const cambia = () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (innerWidth !== anW) { anW = innerWidth; mideTiras(); } pide(); }); }; addEventListener('resize', cambia);

  (async () => {
    try {
      const [b] = await Promise.all([bytes(base + 'libro.pag'), Promise.all([['Libro Nw', 'nw', '200 800'], ['Libro Hk', 'hk', '100 900']].map(([n, f, w]) => { const x = new FontFace(n, `url(${base}f/${f}.woff2)`, { weight:w }); return x.load().then(y => document.fonts.add(y)).catch(() => {}); }))]);
      if (!vivo) return; B = JSON.parse(new TextDecoder().decode(b)); pinIx(); $('.lv-car', L).remove();
      let m = null; try { m = JSON.parse(localStorage.getItem('sscr-libro-' + r.id)); } catch (e) {}
      const c = m && (m.c <= total() || m.c === 99) ? m.c : 0; await ve(c || 0, m ? m.p : 0, true); L.classList.add('lista');
    } catch (e) { const p = $('.lv-car', L); if (p) p.innerHTML = 'No se ha podido abrir el libro. Comprueba la conexión y vuelve a entrar.'; }
  })();
  $('[data-lv=salir]', L).focus({ preventScroll:true });
  return { cerrar(){ vivo = false; cancelAnimationFrame(raf); cancelAnimationFrame(pend); [io, ioA, ioE].forEach(o => o && o.disconnect()); document.removeEventListener('keydown', tecla, true); document.removeEventListener('visibilitychange', arranca); removeEventListener('resize', cambia);
    document.documentElement.classList.remove('lb-open'); L.classList.remove('is-on'); L.style.pointerEvents = 'none'; for (const el of [...escenas.keys()]) if (quieto) desmonta(el);
    setTimeout(() => { for (const el of [...escenas.keys()]) desmonta(el); urls.forEach(u => u.then(x => URL.revokeObjectURL(x)).catch(() => {})); L.remove(); }, quieto ? 0 : 340); } };
}
