const $ = s => document.querySelector(s);
const vista = $('#vista');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hoy = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MESES = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const ESTADOS = { leyendo: 'leyendo', pausa: 'en pausa', terminado: 'terminado', porleer: 'por leer', abandonado: 'abandonado' };
const fechaLarga = f => f ? `${+f.slice(8)} de ${MESES[+f.slice(5, 7) - 1]}${f.slice(0, 4) === hoy().slice(0, 4) ? '' : ' de ' + f.slice(0, 4)}` : '';
const fechaCorta = l => {
  const c = f => `${+f.slice(8)} ${MESES[+f.slice(5, 7) - 1].slice(0, 3)}`;
  return l.state === 'terminado' ? (l.end ? `terminado ${c(l.end)}` : 'terminado') : l.state === 'pausa' ? 'en pausa' : l.start ? `empezado ${c(l.start)}` : 'leyendo';
};
const fechaDe = l => (l.state === 'terminado' ? l.end : l.start) || '';
const porFecha = (a, b) => (a.state === 'terminado') - (b.state === 'terminado') || fechaDe(b).localeCompare(fechaDe(a)) || porReciente(a, b);
const estrellitas = r => '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '');
const DONDE = { fisico: 'libro físico', ibooks: 'iBooks', kindle: 'Kindle' };
let vistaBib = 'estante';
const malTitulo = t => !t || /^untitled\b|\b97[89]\d{10}\b/i.test(t);
const limpiar = lista => lista.map(x => malTitulo(x.title) ? { ...x, title: x.alt && !malTitulo(x.alt) ? x.alt : '', alt: '' } : x);
const palabras = t => `<h1 class="recortes">${t.split(' ').map(p => `<span>${p}</span>`).join('')}</h1>`;
const porReciente = (a, b) => (b.tocado || 0) - (a.tocado || 0);

function portada(l, clase = '') {
  const n = [...(l.title || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 3 + 1;
  return `<span class="portada ${clase}" style="background-image:url(img/c${n}.jpg)"><span>${esc(l.title)}</span>${
    l.cover ? `<img src="${esc(l.cover)}" alt="${esc(l.title)}" loading="lazy" onerror="this.remove()">` : ''}</span>`;
}
function aviso(t) {
  const a = $('#aviso'); a.textContent = t; a.hidden = false;
  clearTimeout(a.t); a.t = setTimeout(() => a.hidden = true, 2600);
}
function guardarLibro(l, mensaje) {
  if (!Datos.poner(l.id, l)) aviso('No queda espacio en este aparato');
  else if (mensaje) aviso(mensaje);
}
const fraseEstado = l => ({
  leyendo: l.start ? `lo empecé el ${fechaLarga(l.start)}` : 'lo estoy leyendo',
  pausa: 'lo tengo en pausa',
  terminado: l.end ? `lo terminé el ${fechaLarga(l.end)}` : 'ya lo leí',
  porleer: 'me espera', abandonado: 'lo solté'
}[l.state]);

/* ---------- pantallas ---------- */
const Pantallas = {
  inicio() {
    const libros = Datos.libros().filter(l => l.state !== 'porleer').sort(porFecha);
    if (!libros.length) return `<h1 class="hola">Hola, Dani</h1><a class="hoja centro vacio" href="#agregar">Todavía no hay nada por aquí.<br><u>Agrega tu primer libro</u></a>`;
    const ahora = libros.filter(l => l.state !== 'terminado'), antes = libros.filter(l => l.state === 'terminado');
    return `<div class="inicio"><header><h1 class="hola">Hola, Dani</h1><img src="img/puerta.png" alt=""></header>
      ${tarjetaHoy()}
      ${ahora.length ? `<h2>estoy leyendo</h2><div class="actuales">${ahora.map(l => `<a href="#libro/${l.id}">${portada(l)}<span><b>${esc(l.title)}</b><em>${esc(l.author)}</em><small>${fechaCorta(l)}${l.pages ? `, ${l.pages} páginas` : ''}</small>${l.donde ? `<u>${DONDE[l.donde]}</u>` : ''}</span></a>`).join('')}</div>` : ''}
      <h2>lo último que leí</h2>${antes.slice(0, 15).map((l, n) => `<a class="reciente r${n % 3}" href="#libro/${l.id}"><span><em>${l.end ? 'terminado el ' + fechaLarga(l.end) : 'terminado'}</em><b>${esc(l.title)}</b><small>${esc(l.author)}${l.pages ? `, ${l.pages} páginas` : ''}</small>${l.rating ? `<i>${estrellitas(l.rating)}</i>` : ''}</span>${portada(l)}</a>`).join('')}</div>`;
  },
  estante() {
    const t = Datos.libros().filter(l => l.state !== 'porleer').sort(porReciente);
    if (!t.length) return palabras('mi biblioteca') + `<a class="hoja centro vacio" href="#agregar">Tu biblioteca está vacía.<br><u>Pon el primero</u></a>`;
    const chips = `<header class="bib"><h1>Mi biblioteca</h1><p>${t.length} ${t.length === 1 ? 'libro' : 'libros'}</p><nav>${[['estante', 'todos'], ['leyendo', 'leyendo'], ['donde', 'dónde los leí']].map(([k, n]) => `<button data-vista="${k}" aria-pressed="${vistaBib === k}">${n}</button>`).join('')}</nav></header>`;
    if (vistaBib === 'donde') {
      const grupo = Object.entries(DONDE).map(([k, n]) => {
        const ls = t.filter(l => l.donde === k);
        return ls.length ? `<section class="bolsillo b-${k}"><div class="abanico">${ls.slice(0, 5).map(l => `<button data-asomar="${l.id}">${portada(l)}</button>`).join('')}</div><div class="funda"></div><h2>${n}</h2><p>${ls.length} ${ls.length === 1 ? 'libro' : 'libros'}</p></section>` : '';
      }).join('');
      return chips + (grupo || '<p class="hoja centro">En la ficha de cada libro marca dónde lo leíste.</p>');
    }
    const ls = vistaBib === 'leyendo' ? t.filter(l => l.state === 'leyendo') : t;
    if (!ls.length) return chips + '<p class="hoja centro">Ahora no estás leyendo ninguno.</p>';
    const adornos = [
      '<div class="marco"><i></i><div><img src="img/puerta.png" alt=""></div></div>',
      '<div class="lampara"><i></i><b></b></div>',
      '<div class="mata"><img src="img/flor.png" alt=""><b></b></div>',
      '<div class="estrella"><img src="img/estrella.png" alt=""></div>'
    ];
    const libro = l => `<a class="libro" href="#libro/${l.id}" aria-label="${esc(l.title)}">${portada(l)}</a>`;
    let filas = '';
    for (let i = 0, f = 0; i < ls.length; i += 3, f++) {
      const tres = ls.slice(i, i + 3).map(libro);
      while (tres.length < 3) tres.push('<span></span>');
      f % 2 ? tres.push(adornos[f % 4]) : tres.unshift(adornos[f % 4]);
      filas += `<div class="tabla">${tres.join('')}</div>`;
    }
    return chips + `<div class="mueble">${filas}</div>`;
  },
  agregar() {
    return `<div class="hoja agregar"><h1 class="fuerte">¿QUÉ<br>LEÍSTE?</h1>
      <input id="buscar" type="search" placeholder="título o autora" autocomplete="off" enterkeyhint="search">
      <p class="ayuda">en inglés o en español</p>
      <div id="resultados"></div>
      <button class="enlace" id="manual">¿no está? agrégalo a mano</button></div>`;
  },
  racha() {
    const [a, m] = mes, primero = new Date(a, m, 1).getDay(), dias = new Date(a, m + 1, 0).getDate();
    let celdas = '<i></i>'.repeat(primero);
    for (let d = 1; d <= dias; d++) {
      const f = hoy(new Date(a, m, d)), x = Datos.dia(f), l = x && Datos.libro(x.libro);
      celdas += `<button class="dia ${f === hoy() ? 'es-hoy' : ''}" data-dia="${f}" ${f > hoy() ? 'disabled' : ''} aria-label="${d}${x ? ', leí' : ''}" aria-pressed="${!!x}">
        <b>${d}</b>${x ? (l ? portada(l, 'mini') : '<img src="img/estrella.png" alt="">') : '<span class="hueco"></span>'}</button>`;
    }
    const n = seguidos();
    return `${palabras('mi racha')}<p class="cinta">${n} ${n === 1 ? 'día seguido' : 'días seguidos'}</p>
      <div class="hoja calendario"><div class="mes"><button data-mes="-1" aria-label="mes anterior">‹</button><h2>${MESES[m]}${a !== new Date().getFullYear() ? ' ' + a : ''}</h2><button data-mes="1" aria-label="mes siguiente">›</button></div>
      <div class="semana">${[...'DLMMJVS'].map(x => `<b>${x}</b>`).join('')}</div><div class="semana">${celdas}</div></div>
      <button class="amarillo" id="hoyLei">${Datos.dia(hoy()) ? 'YA LEÍ HOY' : 'HOY LEÍ'}<small>${Datos.dia(hoy()) ? 'tócalo si fue un error' : 'tócalo y se marca'}</small></button>`;
  },
  libro(id) {
    const l = Datos.libro(id);
    if (!l) return `<a class="hoja centro vacio" href="#estante">Ese libro ya no está.<br><u>Volver al estante</u></a>`;
    return `<article class="hoja ficha">
      <div class="cabeza">${portada(l, 'grande')}<div><h1>${esc(l.title)}</h1>${l.alt ? `<p class="otro">${esc(l.alt)}</p>` : ''}<p>${esc(l.author)}</p>
        <div class="estrellas" role="slider" aria-label="estrellas" aria-valuenow="${l.rating || 0}" aria-valuemin="0" aria-valuemax="5" tabindex="0">${estrellas(l.rating)}</div></div></div>
      <p class="pregunta">¿dónde lo leo?</p>
      <div class="estados">${Object.entries(DONDE).map(([k, v]) => `<button data-donde="${k}" aria-pressed="${l.donde === k}">${v}</button>`).join('')}</div>
      <p class="pregunta">¿cómo va?</p>
      <div class="estados">${Object.entries(ESTADOS).filter(([k]) => ['leyendo', 'pausa', 'terminado'].includes(k)).map(([k, v]) => `<button data-estado="${k}" aria-pressed="${l.state === k}">${v}</button>`).join('')}</div>
      <div class="fechas"><label>lo empecé<input type="date" data-campo="start" value="${esc(l.start)}"></label><label>lo terminé<input type="date" data-campo="end" value="${esc(l.end)}"></label></div>
      <label class="bloque">título<input type="text" data-campo="title" placeholder="escribe el título" value="${esc(l.title)}"></label>
      <label class="bloque">páginas<input type="number" inputmode="numeric" min="0" data-campo="pages" value="${esc(l.pages)}"></label>
      <label class="bloque">género<input type="text" data-campo="genre" value="${esc(l.genre)}"></label>
      <h2 class="fuerte">LO QUE PIENSO</h2>
      <textarea data-campo="note" rows="6" placeholder="escribe aquí">${esc(l.note)}</textarea>
      <div class="pie"><label class="enlace">cambiar portada<input type="file" accept="image/*" id="foto" hidden></label><button class="enlace" data-borrar>borrar libro</button></div>
    </article>`;
  },
  yo() {
    const r = resumen(anio);
    return `${palabras('mi año')}
      <div class="hoja yo"><div class="mes"><button data-anio="-1" aria-label="año anterior">‹</button><h2>${anio}</h2><button data-anio="1" aria-label="año siguiente">›</button></div>
      <p class="numero">${r.n}</p><p class="fuerte">${r.n === 1 ? 'LIBRO LEÍDO' : 'LIBROS LEÍDOS'}</p>${r.paginas ? `<p class="pregunta">${r.paginas.toLocaleString('es-CO')} páginas</p>` : ''}
      ${r.prom ? `<p>con ${r.prom} estrellas en promedio</p>` : ''}
      ${r.autora ? `<p class="pregunta">de quien más leí</p><p class="dato">${esc(r.autora)}</p>` : ''}
      ${r.genero ? `<p class="pregunta">lo que más leo</p><p class="dato">${esc(r.genero)}</p>` : ''}
      <div class="meses">${r.porMes.map((ls, i) => `<div><div class="pila">${ls.map(l => portada(l, 'lomo')).join('')}</div><small>${MESES[i].slice(0, 3)}</small></div>`).join('')}</div></div>
      <button class="amarillo" id="compartir">GUARDAR Y COMPARTIR</button>
      <details class="hoja ajustes"><summary>ajustes</summary>
        <p>Para el recordatorio, abre Recordatorios en el iPhone, crea “leer un ratico” y ponlo a repetir cada día a la hora que quieras.</p>
        <p>${Datos.nube ? (Datos.pendientes() ? 'Hay cambios esperando internet.' : 'Todo está sincronizado.') : 'Por ahora se guarda solo en este aparato.'}</p>
        <button class="enlace" id="respaldo">descargar una copia</button>
        ${Datos.nube ? '<button class="enlace" id="salir">cerrar sesión</button>' : ''}</details>`;
  },
  entrar() {
    return `<header class="marca"><img src="img/puerta.png" alt=""><b class="titulo">Poesía en pausa</b></header>
      <form class="hoja entrar"><h1 class="fuerte">ENTRA</h1><label class="bloque">correo<input name="correo" type="email" autocomplete="username" required></label>
      <label class="bloque">contraseña<input name="clave" type="password" autocomplete="current-password" required></label>
      <p id="error" role="alert"></p><button class="amarillo">ABRIR</button></form>`;
  }
};

let mes = [new Date().getFullYear(), new Date().getMonth()];
let anio = new Date().getFullYear();

const estrellas = r => [1, 2, 3, 4, 5].map(i => `<span class="${r >= i ? 'llena' : r >= i - .5 ? 'media' : ''}">★</span>`).join('');
const leidosEl = f => { const x = Datos.dia(f); return x ? x.libros || (x.libro ? [x.libro] : []) : []; };
function tarjetaHoy() {
  const leyendo = Datos.libros().filter(l => l.state === 'leyendo').sort(porReciente);
  if (!leyendo.length) return '';
  const hechos = leidosEl(hoy()), n = hechos.length;
  const lunes = new Date(); lunes.setDate(lunes.getDate() - (lunes.getDay() + 6) % 7);
  const semana = [...'LMMJVSD'].map((d, i) => { const x = new Date(lunes); x.setDate(x.getDate() + i); const si = !!Datos.dia(hoy(x)); return `<div class="${si ? 'si' : ''}"><small>${d}</small><i>${si ? '★' : ''}</i></div>`; }).join('');
  return `<section class="hoy"><h2>¿qué leíste hoy?</h2><div class="ops">${leyendo.map(l => { const on = hechos.includes(l.id); return `<button data-hoy="${l.id}" aria-pressed="${on}" aria-label="${esc(l.title)}">${portada(l)}<b>${on ? 'leído ✓' : 'tocar'}</b></button>`; }).join('')}</div><p>${n ? `hoy leíste ${n} ${n === 1 ? 'libro' : 'libros'}` : Datos.dia(hoy()) ? 'hoy ya marcaste que leíste' : 'toca el libro que adelantaste'}</p></section>
      <h2>mi semana</h2><div class="sem">${semana}</div>`;
}
function alternarHoy(id) {
  const f = hoy(), antes = leidosEl(f);
  const libros = antes.includes(id) ? antes.filter(x => x !== id) : [...antes, id];
  Datos.poner('d_' + f, libros.length ? { libro: libros[0], libros } : { borrado: true });
  pintar();
}
function seguidos() {
  const d = new Date();
  if (!Datos.dia(hoy(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (Datos.dia(hoy(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function resumen(a) {
  const ls = Datos.libros().filter(l => l.state === 'terminado' && l.end?.startsWith(String(a)));
  const mas = campo => {
    const c = {}; ls.forEach(l => l[campo] && (c[l[campo]] = (c[l[campo]] || 0) + 1));
    return Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0];
  };
  const con = ls.filter(l => l.rating);
  return {
    ls, n: ls.length, paginas: ls.reduce((a, l) => a + (+l.pages || 0), 0), autora: mas('author'), genero: mas('genre'),
    prom: con.length ? (con.reduce((s, l) => s + l.rating, 0) / con.length).toFixed(1).replace('.', ',') : '',
    porMes: MESES.map((_, i) => ls.filter(l => +l.end.slice(5, 7) === i + 1))
  };
}

/* ---------- navegación ---------- */
let dentro = false;
function pintar() {
  let [p, id] = location.hash.slice(1).split('/');
  if (!dentro) p = 'entrar';
  else if (!Pantallas[p] || p === 'entrar') p = 'inicio';
  document.body.dataset.pantalla = p;
  vista.innerHTML = Pantallas[p](id);
  $('#menu').hidden = !dentro;
  document.querySelectorAll('#menu a').forEach(a => a.classList.toggle('activo', a.hash === '#' + (p === 'libro' ? 'estante' : p)));
  if (p === 'agregar') prepararBusqueda();
}
addEventListener('hashchange', () => { pintar(); scrollTo(0, 0); });

/* ---------- buscar libros ---------- */
let resultados = [], turno = 0;
const llano = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9ñ]/g, '');
const json = u => fetch(u).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
function openLibrary(q) {
  return json(`https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=40&lang=es&fields=key,title,author_name,cover_i,subject,number_of_pages_median,editions,editions.title,editions.cover_i,editions.language`)
    .then(j => j.docs.map(d => {
      const ed = d.editions?.docs?.[0], es = ed?.language?.includes('spa') && llano(ed.title) !== llano(d.title) ? ed.title : '';
      const c = d.cover_i || ed?.cover_i;
      return { title: d.title, alt: es, author: d.author_name?.[0] || '', genre: genero(d.subject), pages: d.number_of_pages_median || '', cover: c ? `https://covers.openlibrary.org/b/id/${c}-L.jpg` : '' };
    }));
}
function google(q) {
  return json(`https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&maxResults=30`)
    .then(j => (j.items || []).map(({ volumeInfo: v }) => ({
      title: v.title, alt: '', author: v.authors?.[0] || '', genre: genero(v.categories), pages: v.pageCount || '',
      cover: v.imageLinks?.thumbnail?.replace('http:', 'https:').replace('&edge=curl', '') || ''
    })));
}
function genero(lista = []) {
  const t = lista.join(' ').toLowerCase();
  return [['romance', /romance|love stor/], ['fantasía', /fantasy|fantas/], ['poesía', /poetry|poes/], ['misterio', /myster|thriller|detective/],
    ['ciencia ficción', /science fiction/], ['feminismo', /femin/], ['historia', /history|historical/], ['novela', /fiction|novel/]].find(g => g[1].test(t))?.[0] || '';
}
async function buscar(q) {
  const yo = ++turno, caja = $('#resultados');
  caja.innerHTML = '<p class="ayuda">buscando…</p>';
  const r = await Promise.allSettled([openLibrary(q), google(q)]);
  if (yo !== turno || !caja.isConnected) return;
  const juntos = new Map();
  limpiar(r.flatMap(x => x.value || [])).forEach(l => {
    if (!l.title) return;
    const k = llano(l.title) + llano(l.author), v = juntos.get(k);
    if (!v) juntos.set(k, l); else for (const c in l) v[c] ||= l[c];
  });
  resultados = [...juntos.values()].sort((a, b) => !!b.cover - !!a.cover).slice(0, 40);
  caja.innerHTML = resultados.length ? resultados.map((l, i) => `<button class="resultado" data-res="${i}">${portada(l, 'chica')}<span><b>${esc(l.title)}</b><small>${esc(l.alt)}</small><small>${esc(l.author)}</small></span></button>`).join('')
    : `<p class="ayuda">${r.every(x => x.status === 'rejected') ? 'No pude conectar. Revisa el internet o agrégalo a mano.' : 'No salió nada. Prueba con la autora o con el título en el otro idioma.'}</p>`;
}
function prepararBusqueda() {
  let espera;
  $('#buscar').addEventListener('input', e => {
    clearTimeout(espera); turno++;
    const q = e.target.value.trim();
    if (q.length < 3) { $('#resultados').innerHTML = ''; return; }
    espera = setTimeout(() => buscar(q), 500);
  });
}
function nuevoLibro(base) {
  const l = { id: 'l_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), title: '', alt: '', author: '', genre: '', cover: '', ...base,
    state: 'leyendo', rating: 0, start: hoy(), end: '', note: '', tocado: Date.now() };
  guardarLibro(l, 'Guardado en tu estante');
  location.hash = 'libro/' + l.id;
}
function capa(html) { const c = $('#capa'); c.innerHTML = html; c.hidden = !html; }

/* ---------- toques ---------- */
const actual = () => Datos.libro(location.hash.split('/')[1]);
function cambiar(campos) {
  const l = actual(); if (!l) return;
  guardarLibro({ ...l, ...campos, tocado: Date.now() });
  pintar();
}
function marcarDia(f, libro) {
  Datos.poner('d_' + f, { libro }); capa(''); pintar();
}
function tocarDia(f) {
  if (Datos.dia(f)) { Datos.poner('d_' + f, { borrado: true }); return pintar(); }
  const activos = Datos.libros().filter(l => l.state !== 'porleer').sort((a, b) => (b.state === 'leyendo') - (a.state === 'leyendo') || porReciente(a, b)).slice(0, 8);
  if (activos.length < 2) return marcarDia(f, activos[0]?.id || '');
  capa(`<div class="hoja elegir"><h2>¿qué leíste el ${fechaLarga(f)}?</h2><div class="fila">${activos.map(l => `<button data-marca="${f}|${l.id}">${portada(l)}</button>`).join('')}</div><button class="enlace" data-cerrar>cancelar</button></div>`);
}
document.addEventListener('click', async e => {
  const b = e.target.closest('button, .estrellas');
  if (e.target.id === 'capa') return capa('');
  if (!b) return;
  if (b.dataset.vista) { vistaBib = b.dataset.vista; return pintar(); }
  if (b.dataset.donde) return cambiar({ donde: b.dataset.donde });
  if (b.dataset.asomar) {
    const l = Datos.libros().find(x => x.id === b.dataset.asomar);
    return capa(`<div class="hoja elegir asomo">${portada(l, 'grande')}<h2>${esc(l.title)}</h2><p>${esc(l.author)}</p>${l.rating ? `<p class="mini-estrellas">${estrellitas(l.rating)}</p>` : ''}${l.note?.trim() ? `<p class="resena">${esc(l.note.trim())}</p>` : ''}<a href="#libro/${l.id}" onclick="capa('')">abrir ficha</a><button class="enlace" data-cerrar>cerrar</button></div>`);
  }
  const d = b.dataset;
  if (b.classList.contains('estrellas')) {
    const s = e.target.closest('span'); if (!s) return;
    const i = [...b.children].indexOf(s) + 1, m = e.offsetX < s.offsetWidth / 2 ? i - .5 : i;
    return cambiar({ rating: actual().rating === m ? 0 : m });
  }
  if ('res' in d) nuevoLibro(resultados[d.res]);
  else if (b.id === 'manual') capa(`<form class="hoja elegir" id="aMano"><h2>a mano</h2><label class="bloque">título<input name="title" required></label><label class="bloque">título en otro idioma<input name="alt"></label><label class="bloque">autora o autor<input name="author"></label><button class="amarillo">GUARDAR</button><button type="button" class="enlace" data-cerrar>cancelar</button></form>`);
  else if ('cerrar' in d) capa('');
  else if ('estado' in d) {
    const l = actual(), c = { state: d.estado };
    if (d.estado === 'terminado' && !l.end) c.end = hoy();
    if (d.estado === 'leyendo') { c.end = ''; if (!l.start) c.start = hoy(); }
    cambiar(c);
  }
  else if ('borrar' in d) {
    if (!confirm('¿Borrar este libro? No se puede deshacer.')) return;
    Datos.poner(actual().id, { borrado: true }); location.hash = 'estante';
  }
  else if ('dia' in d) tocarDia(d.dia);
  else if ('hoy' in d) alternarHoy(d.hoy);
  else if (b.id === 'hoyLei') tocarDia(hoy());
  else if ('marca' in d) marcarDia(...d.marca.split('|'));
  else if ('mes' in d) { const x = new Date(mes[0], mes[1] + +d.mes, 1); mes = [x.getFullYear(), x.getMonth()]; pintar(); }
  else if ('anio' in d) { anio += +d.anio; pintar(); }
  else if (b.id === 'compartir') compartir();
  else if (b.id === 'enviar') enviar();
  else if (b.id === 'respaldo') descargar(new Blob([JSON.stringify(Datos.todo())], { type: 'application/json' }), `mis-libros-${hoy()}.json`);
  else if (b.id === 'salir') {
    if (await Datos.salir()) { dentro = false; pintar(); } else aviso('Faltan cambios por subir. Conéctate a internet primero.');
  }
});
document.addEventListener('keydown', e => {
  if (!e.target.classList?.contains('estrellas')) return;
  const paso = { ArrowRight: .5, ArrowUp: .5, ArrowLeft: -.5, ArrowDown: -.5 }[e.key];
  if (paso) { e.preventDefault(); cambiar({ rating: Math.min(5, Math.max(0, (actual().rating || 0) + paso)) }); $('.estrellas').focus(); }
});
document.addEventListener('input', e => {
  const c = e.target.dataset.campo, l = c && actual();
  if (l) guardarLibro({ ...l, [c]: e.target.value, tocado: Date.now() });
});
document.addEventListener('change', async e => {
  if (e.target.id !== 'foto' || !e.target.files[0]) return;
  try {
    const img = await createImageBitmap(e.target.files[0]);
    const k = Math.min(1, 400 / img.width), c = document.createElement('canvas');
    c.width = img.width * k; c.height = img.height * k;
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    cambiar({ cover: c.toDataURL('image/jpeg', .8) });
  } catch (x) { aviso('No pude abrir esa foto'); }
});
document.addEventListener('submit', async e => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  if (e.target.id === 'aMano') { capa(''); nuevoLibro(f); return; }
  const error = await Datos.entrar(f.correo, f.clave);
  if (error) { $('#error').textContent = 'No pude entrar. Revisa el correo, la contraseña y el internet.'; return; }
  dentro = await Datos.sesion(); pintar(); Datos.sincronizar();
});

/* ---------- imagen para compartir ---------- */
const imagen = (src) => new Promise(r => {
  const i = new Image();
  if (src.startsWith('http')) { i.crossOrigin = 'anonymous'; src += (src.includes('?') ? '&' : '?') + 'c=1'; }
  i.onload = () => r(i); i.onerror = () => r(null); i.src = src;
});
let archivo = null;
async function compartir() {
  const r = resumen(anio);
  if (!r.n) return aviso('Aún no hay libros terminados en ' + anio);
  await Promise.all(['Young', 'Fell', 'Alta', 'Fuerte'].map(f => document.fonts.load(`60px ${f}`)));
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d');
  const [fondo, papel, puerta, estrella] = await Promise.all(['img/tejido.jpg', 'img/crema.jpg', 'img/puerta.png', 'img/estrella.png'].map(imagen));
  x.fillStyle = x.createPattern(fondo, 'repeat'); x.fillRect(0, 0, 1080, 1920);
  const texto = (t, px, y, f, color = '#2a1458', ancho = 900) => { x.font = `${px}px ${f}`; x.fillStyle = color; x.textAlign = 'center'; x.fillText(t, 540, y, ancho); };
  x.save(); x.shadowColor = '#0008'; x.shadowBlur = 30; x.shadowOffsetY = 14; x.fillStyle = x.createPattern(papel, 'repeat'); x.fillRect(90, 230, 900, 1440); x.restore();
  texto('este año leí', 76, 370, 'Fell');
  texto(r.n, 470, 790, 'Alta', '#4a2a9a');
  texto(r.n === 1 ? 'LIBRO' : 'LIBROS', 76, 900, 'Fuerte', '#4a2a9a');
  if (r.prom) texto(`con ${r.prom} estrellas en promedio`, 50, 985, 'Fell');
  const mejores = [...r.ls].sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 3);
  const portadas = await Promise.all(mejores.map(l => l.cover ? imagen(l.cover) : null));
  for (let i = 0; i < mejores.length; i++) {
    const cx = 540 + (i - (mejores.length - 1) / 2) * 275;
    x.save(); x.translate(cx, 1230); x.rotate((i - (mejores.length - 1) / 2) * .07);
    x.shadowColor = '#0007'; x.shadowBlur = 20; x.shadowOffsetY = 10; x.fillStyle = '#6b3fc0'; x.fillRect(-115, -175, 230, 350); x.shadowColor = 'transparent';
    if (portadas[i]) x.drawImage(portadas[i], -115, -175, 230, 350);
    else { x.font = '34px Young'; x.fillStyle = '#fff'; x.textAlign = 'center'; mejores[i].title.split(' ').slice(0, 6).forEach((p, j) => x.fillText(p, 0, -90 + j * 46, 205)); }
    x.restore();
  }
  if (r.autora) { texto('de quien más leí', 46, 1500, 'Fell'); texto(r.autora, 92, 1600, 'Alta', '#4a2a9a', 820); }
  x.drawImage(estrella, 860, 190, 170, 170 * estrella.height / estrella.width);
  x.save(); x.beginPath(); x.arc(540, 1765, 52, 0, 7); x.clip(); x.drawImage(puerta, 488, 1713, 104, 104); x.restore();
  texto('Poesía en pausa', 44, 1872, 'Young', '#fff');
  c.toBlob(blob => {
    if (!blob) return aviso('No pude crear la imagen');
    archivo = new File([blob], `mi-ano-${anio}.png`, { type: 'image/png' });
    capa(`<div class="previa"><img src="${c.toDataURL()}" alt="resumen de tu año"><button class="amarillo" id="enviar">GUARDAR</button><button class="enlace" data-cerrar>cerrar</button></div>`);
  }, 'image/png');
}
function descargar(blob, nombre) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function enviar() {
  if (navigator.canShare?.({ files: [archivo] })) navigator.share({ files: [archivo] }).catch(() => {});
  else descargar(archivo, archivo.name);
}

/* ---------- arranque ---------- */
Datos.alCambiar(() => {
  if (!/INPUT|TEXTAREA/.test(document.activeElement?.tagName) && document.body.dataset.pantalla !== 'agregar') pintar();
});
addEventListener('online', Datos.sincronizar);
document.addEventListener('visibilitychange', () => { if (!document.hidden) Datos.sincronizar(); });
Datos.sesion().then(s => { dentro = s; pintar(); Datos.sincronizar(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
