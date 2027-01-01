const $ = s => document.querySelector(s);
const REPO = 'yokyznt/istmo-city-mapa';
const COLOR = { verde: '#35c759', amarillo: '#ffc21a', gris: '#62626a' };
const NOMBRE = { verde: 'Listo', amarillo: 'Faltan detalles', gris: 'Sin mapear' };
const PASO = { terreno: 'Terreno', calles: 'Calles y banquetas', edificios: 'Edificios', fachadas: 'Fachadas', objetos: 'Postes, árboles y letreros', revisada: 'Revisada en el celular' };
const lienzo = $('#mapa'), c = lienzo.getContext('2d');
let base, rejilla, zonas = {}, grupos = {}, edificios = [], edificio = null, mapeados = {}, calles = [], agua = [], elegida = null, pendiente = false;
let v = { x: 0, y: 0, z: 0.1 };
let barrios = [], lugares = [], vias = [], hallado = null, vista = 'mapa';
const FONDO = {}, AREA = [12819.83, 12163.14];
const CREDITO = {
  mapa: [], relieve: [['Terrain Tiles: SRTM, USGS', 'https://registry.opendata.aws/terrain-tiles/']],
  satelite: [['Powered by Esri · Esri, Vantor, Earthstar Geographics, and the GIS User Community', 'https://www.arcgis.com/home/item.html?id=10df2279f9684e4a9f6a7f08febac2a9']]
};
const TINTE = { salud: '#ff9aa2', escuela: '#c9b8ff', gobierno: '#c9b8ff', iglesia: '#c9b8ff', tienda: '#8fc7ff', banco: '#8fc7ff', comida: '#ffb27a', hotel: '#ff9fd6' };
const DESDE = [3, 1.7, 0.85, 0.42, 0.2];

const pad = n => String(n).padStart(2, '0');
const idDe = (x, y) => `C${pad(Math.floor(x / rejilla.lado))}-R${pad(Math.floor(y / rejilla.lado))}`;
const esquina = id => [+id.slice(1, 3) * rejilla.lado, +id.slice(5, 7) * rejilla.lado];

function pide() { if (!pendiente) { pendiente = true; requestAnimationFrame(pinta); } }
function pinta() {
  pendiente = false; if (!rejilla) return;
  const r = devicePixelRatio || 1, w = innerWidth, h = innerHeight;
  if (lienzo.width !== Math.round(w * r) || lienzo.height !== Math.round(h * r)) { lienzo.width = Math.round(w * r); lienzo.height = Math.round(h * r); }
  c.setTransform(r, 0, 0, r, 0, 0);
  c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
  c.setTransform(r * v.z, 0, 0, r * v.z, -v.x * v.z * r, -v.y * v.z * r);
  const x1 = v.x + w / v.z, y1 = v.y + h / v.z, L = rejilla.lado;
  const ve = b => b[2] >= v.x && b[0] <= x1 && b[3] >= v.y && b[1] <= y1;
  const visibles = Object.keys(rejilla.celdas).filter(id => { const [x, y] = esquina(id); return ve([x, y, x + L, y + L]); });
  const foto = vista === 'satelite' || vista === 'relieve' && FONDO.relieve?.complete && FONDO.relieve.naturalWidth;
  if (vista === 'satelite') satelite(x1, y1, r); else if (foto) c.drawImage(FONDO.relieve, 0, 0, ...AREA);
  for (const id of visibles) {
    const [x, y] = esquina(id), s = estadoDe(zonas[id]);
    if (foto && s === 'gris') continue;
    c.globalAlpha = s === 'gris' ? 0.16 : 0.32; c.fillStyle = COLOR[s];
    c.fillRect(x, y, L - 1.5 / v.z, L - 1.5 / v.z);
  }
  c.globalAlpha = 1; c.lineJoin = c.lineCap = 'round';
  if (vista !== 'satelite') for (const a of agua) if (ve(a.caja)) {
    const t = foto ? '#2c6a86' : '#16323f';
    if (a.lleno) { c.fillStyle = t; c.fill(a.p); } else { c.strokeStyle = t; c.lineWidth = Math.max(8, 1.2 / v.z); c.stroke(a.p); }
  }
  c.globalAlpha = vista === 'satelite' ? 0.5 : 1;
  if (vista !== 'satelite' || v.z < 0.4) for (const k of calles) if (ve(k.caja) && (k.n > 1 || v.z > (foto ? 0.2 : 0.07))) {
    c.strokeStyle = k.n > 2 ? '#f2f2f4' : foto ? '#d6d6dc' : '#a0a0a8'; c.lineWidth = Math.max([0, 5, 7, 9, 11][k.n], (k.n > 2 ? 1.6 : 0.5) / v.z); c.stroke(k.p);
  }
  for (const id of visibles) if (grupos[id]) {
    const s = estadoDe(zonas[id]);
    if (foto && s === 'gris') { if (v.z > 0.45) { c.globalAlpha = 0.6; c.strokeStyle = '#fff'; c.lineWidth = 0.8 / v.z; c.stroke(grupos[id]); } continue; }
    c.globalAlpha = foto ? 0.75 : 1; c.fillStyle = COLOR[s]; c.fill(grupos[id]);
  }
  c.globalAlpha = 1;
  for (const e of edificios) if (mapeados[e.id] && ve(e.caja)) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(0.6, 1.5 / v.z); c.stroke(e.p); }
  if (edificio) { c.fillStyle = '#fff'; c.fill(edificio.p); }
  if (elegida) { const [x, y] = esquina(elegida); c.strokeStyle = '#fff'; c.lineWidth = 2.5 / v.z; c.strokeRect(x, y, L, L); }
  c.setTransform(r, 0, 0, r, 0, 0); rotula(w, h, ve);
}
const anchos = new Map();
function ancho(t) { const k = c.font + t; let n = anchos.get(k); if (n === undefined) anchos.set(k, n = c.measureText(t).width); return n; }
const corto = t => t.length <= 30 ? t : t.slice(0, 29).replace(/\s+\S*$/, '') + '…';
function rotula(w, h, ve) {
  const cajas = [], puestos = {};
  const libre = l => l.every(a => cajas.every(b => a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]));
  const lejos = (t, x, y, d) => (puestos[t] || []).every(p => Math.hypot(p[0] - x, p[1] - y) > d);
  const ocupa = (t, x, y, l) => { cajas.push(...l); (puestos[t] ||= []).push([x, y]); };
  const escribe = (t, x, y) => { c.strokeText(t, x, y); c.fillText(t, x, y); };
  const dentro = (x, y) => x > -150 && y > -30 && x < w + 150 && y < h + 30;
  c.lineJoin = 'round'; c.strokeStyle = '#000'; c.textBaseline = 'middle';
  const centro = (t, x, y, letra, alto, color) => {
    const a = (x - v.x) * v.z, b = (y - v.y) * v.z; if (!dentro(a, b)) return;
    c.font = letra; const m = ancho(t) / 2 + 4, l = [[a - m, b - alto, a + m, b + alto]];
    if (!libre(l)) return;
    c.textAlign = 'center'; c.lineWidth = 4; c.fillStyle = color; escribe(t, a, b); ocupa(t, a, b, l);
  };
  const punto = ([t, x, y, tipo], fuerte) => {
    const a = (x - v.x) * v.z, b = (y - v.y) * v.z; if (!dentro(a, b)) return;
    const s = fuerte ? t : corto(t); c.font = `600 ${fuerte ? 15 : 12}px "Space Grotesk"`;
    const n = ancho(s), R = fuerte ? 7 : 4;
    if (!fuerte && !lejos(s, a, b, 60)) return;
    for (const d of [1, -1]) {
      const l = [[d > 0 ? a - R - 2 : a - R - 8 - n, b - 9, d > 0 ? a + R + 8 + n : a + R + 2, b + 9]];
      if (!libre(l)) continue;
      c.fillStyle = fuerte ? '#d71921' : TINTE[tipo] || '#d0d0d6'; c.lineWidth = fuerte ? 5 : 3; c.strokeStyle = fuerte ? '#fff' : '#000';
      c.beginPath(); c.arc(a, b, R, 0, 7); c.stroke(); c.fill();
      c.strokeStyle = '#000'; c.lineWidth = 4; c.fillStyle = fuerte ? '#fff' : TINTE[tipo] || '#d0d0d6'; c.textAlign = d > 0 ? 'left' : 'right';
      escribe(s, a + d * (R + 5), b); ocupa(s, a, b, l); return;
    }
  };
  if (hallado) punto(hallado, true);
  for (const [n, x, y, t] of base.lugares) if (t === 'town' ? v.z < 0.6 : v.z >= 0.1) centro(n, x, y, `600 ${t === 'town' ? 17 : 12}px "Space Grotesk"`, t === 'town' ? 12 : 9, '#fff');
  if (v.z >= 0.1 && v.z < 1.6) for (const [n, x, y] of barrios) centro(n, x, y, '600 13px "Space Grotesk"', 10, '#e4e4ea');
  const lista = (a, b) => { for (const l of lugares) if (l[4] >= a && l[4] <= b && v.z >= DESDE[l[4]] && l !== hallado) punto(l); };
  lista(3, 4);
  for (const k of vias) {
    if (v.z < [9, 0.8, 0.35, 0.14, 0.14][k.n] || !ve(k.caja)) continue;
    c.font = `400 ${k.n > 2 ? 13 : 12}px "Space Grotesk"`;
    const n = ancho(k.nombre), total = k.s.at(-1) * v.z; if (total < n + 12) continue;
    const veces = Math.max(1, Math.floor(total / 480));
    for (let i = 0; i < veces; i++) {
      const m = (i + 0.5) / veces * total, p = en(k, (m - n / 2) / v.z), q = en(k, (m + n / 2) / v.z);
      const a = ((p[0] + q[0]) / 2 - v.x) * v.z, b = ((p[1] + q[1]) / 2 - v.y) * v.z;
      if (!dentro(a, b) || Math.hypot(q[0] - p[0], q[1] - p[1]) * v.z < n * 0.97 || !lejos(k.nombre, a, b, 300)) continue;
      let g = Math.atan2(q[1] - p[1], q[0] - p[0]); if (g > Math.PI / 2 || g <= -Math.PI / 2) g += Math.PI;
      const l = [], partes = Math.ceil(n / 14);
      for (let j = 0; j <= partes; j++) { const d = (j / partes - 0.5) * n, X = a + Math.cos(g) * d, Y = b + Math.sin(g) * d; l.push([X - 7, Y - 7, X + 7, Y + 7]); }
      if (!libre(l)) continue;
      c.save(); c.translate(a, b); c.rotate(g); c.textAlign = 'center'; c.lineWidth = 4; c.fillStyle = '#fff'; escribe(k.nombre, 0, 0); c.restore();
      ocupa(k.nombre, a, b, l);
    }
  }
  lista(0, 2);
  c.textBaseline = 'alphabetic';
}
const fotos = new Map();
const colX = (x, n) => (x / rejilla.metrosLon + rejilla.oeste + 180) / 360 * n;
const filaY = (y, n) => (1 - Math.asinh(Math.tan((rejilla.norte - y / rejilla.metrosLat) * Math.PI / 180)) / Math.PI) / 2 * n;
const deCol = (i, n) => (i / n * 360 - 180 - rejilla.oeste) * rejilla.metrosLon;
const deFila = (j, n) => (rejilla.norte - Math.atan(Math.sinh(Math.PI * (1 - 2 * j / n))) * 180 / Math.PI) * rejilla.metrosLat;
function satelite(x1, y1, r) {
  c.imageSmoothingQuality = 'high';
  const fino = Math.max(12, Math.min(18, Math.ceil(Math.log2(150230 * v.z * r) - 0.1))), usadas = new Set();
  for (const z of new Set([12, Math.max(12, fino - 2), fino])) {
    const n = 2 ** z;
    for (let i = Math.floor(colX(v.x, n)); i <= colX(x1, n); i++) for (let j = Math.floor(filaY(v.y, n)); j <= filaY(y1, n); j++) {
      const k = `${z}/${j}/${i}`; let f = fotos.get(k); usadas.add(k);
      if (!f) {
        f = new Image(); f.crossOrigin = 'anonymous'; f.onload = pide; fotos.set(k, f);
        f.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${k}`;
      }
      if (!f.complete || !f.naturalWidth) continue;
      const x = deCol(i, n), y = deFila(j, n), s = 0.5 / v.z; c.drawImage(f, x, y, deCol(i + 1, n) - x + s, deFila(j + 1, n) - y + s);
    }
  }
  for (const k of fotos.keys()) { if (fotos.size <= 400) break; if (!usadas.has(k)) fotos.delete(k); }
}
function en(k, d) {
  let a = 1, b = k.s.length - 1; while (a < b) { const m = (a + b) >> 1; k.s[m] < d ? a = m + 1 : b = m; }
  const t = (d - k.s[a - 1]) / (k.s[a] - k.s[a - 1] || 1), p = k.pts[a - 1], q = k.pts[a];
  return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
}
function une(s) {
  const r = [], junto = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1;
  while (s.length) {
    let a = s.pop(), i = 0;
    while (i < s.length) {
      const b = s[i], f = a.at(-1), o = a[0];
      const n = junto(f, b[0]) ? a.concat(b.slice(1)) : junto(f, b.at(-1)) ? a.concat([...b].reverse().slice(1)) : junto(o, b.at(-1)) ? b.concat(a.slice(1)) : junto(o, b[0]) ? [...b].reverse().concat(a.slice(1)) : null;
      if (n) { a = n; s.splice(i, 1); i = 0; } else i++;
    }
    r.push(a);
  }
  return r;
}
function armaVias() {
  const g = new Map();
  for (const [n, nombre, d] of base.calles) {
    if (!nombre) continue;
    const pts = []; let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) pts.push([x += d[i] / 2, y += d[i + 1] / 2]);
    const o = g.get(nombre) || { n: 0, l: [] }; o.n = Math.max(o.n, n); o.l.push(pts); g.set(nombre, o);
  }
  for (const [nombre, o] of g) for (const pts of une(o.l)) {
    const s = [0]; for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const X = pts.map(p => p[0]), Y = pts.map(p => p[1]);
    if (pts.length > 1) vias.push({ n: o.n, nombre, pts, s, caja: [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)] });
  }
  vias.sort((a, b) => b.n - a.n || b.s.at(-1) - a.s.at(-1));
}
function cambiaVista(n) {
  vista = CREDITO[n] ? n : 'satelite';
  for (const b of document.querySelectorAll('#vistas button')) b.setAttribute('aria-pressed', b.dataset.v === vista);
  if (vista === 'relieve' && !FONDO[vista]) { const i = FONDO[vista] = new Image(); i.onload = pide; i.src = `datos/${vista}.jpg`; }
  $('#extra').replaceChildren(...CREDITO[vista].flatMap(([t, u]) => { const e = document.createElement('a'); e.href = u; e.textContent = t; return [' · ', e]; }));
  try { localStorage.fondo = vista; } catch {}
  pide();
}
function util() {
  const b = $('#panel').getBoundingClientRect();
  return innerWidth <= 700 ? [0, 30, innerWidth, b.top] : [b.right, 0, innerWidth, innerHeight];
}
function encuadra(x0, y0, x1, y1, tope = 9) {
  const [a, b, d, e] = util();
  v.z = Math.min((d - a) / (x1 - x0), (e - b) / (y1 - y0), tope) * 0.94;
  v.x = (x0 + x1) / 2 - (a + d) / 2 / v.z; v.y = (y0 + y1) / 2 - (b + e) / 2 / v.z; pide();
}
const verTodo = () => encuadra(2500, 3300, 9100, 11200);
function acerca(k, px, py) {
  const z = Math.min(8, Math.max(0.025, v.z * k));
  v.x += px / v.z - px / z; v.y += py / v.z - py / z; v.z = z; pide();
}
function li(texto, clase) { const e = document.createElement('li'); e.textContent = texto; e.className = clase; return e; }
function elige(id, mover, ed = null) {
  edificio = ed;
  elegida = id && rejilla.celdas[id] ? id : null;
  const s = $('#zona'); s.hidden = !elegida; s.replaceChildren();
  if (elegida) {
    const z = zonas[elegida] || {}, e = estadoDe(z), [n, m] = rejilla.celdas[elegida];
    const h = document.createElement('h2'), i = document.createElement('i'), x = document.createElement('button');
    i.style.background = COLOR[e]; x.textContent = '×'; x.setAttribute('aria-label', 'Cerrar zona'); x.onclick = () => elige(null);
    h.append(i, elegida, x); s.append(h);
    const linea = t => { const p = document.createElement('p'); p.textContent = t; s.append(p); };
    linea(`${NOMBRE[e]} · ${n} edificios · ${m} m de calle`);
    if (z.quien) linea(`La tiene ${z.quien}`);
    const u = document.createElement('ul');
    for (const p of PASOS) u.append(li(PASO[p], (z.hecho || []).includes(p) ? 'si' : ''));
    for (const f of z.falta || []) u.append(li(f, 'falta'));
    s.append(u);
    if (n) {
      const b = document.createElement(ed ? 'a' : 'button'); b.className = 'accion';
      if (ed) { b.href = `edificio.html?x=${ed.x}&y=${ed.y}`; b.textContent = mapeados[ed.id] ? 'Abrir plano del edificio' : 'Mapear este edificio'; }
      else { b.textContent = 'Elegir un edificio'; b.onclick = () => { const [a, d] = esquina(elegida); encuadra(a, d, a + 250, d + 250); }; }
      u.before(b);
    }
    history.replaceState(null, '', '#' + elegida);
    if (mover) { const [a, b] = esquina(elegida); encuadra(a - 250, b - 250, a + 500, b + 500); }
  } else history.replaceState(null, '', location.pathname);
  pide();
}
function cuentas() {
  const ids = Object.keys(rejilla.celdas), n = { verde: 0, amarillo: 0, gris: 0 };
  for (const id of ids) n[estadoDe(zonas[id])]++;
  const p = 100 * n.verde / ids.length;
  $('#pct').textContent = (p && p < 10 ? p.toFixed(1) : Math.floor(p)) + '%';
  $('#cuenta').textContent = `${n.verde} de ${ids.length} zonas`;
  $('#nv').textContent = n.verde; $('#na').textContent = n.amarillo; $('#ng').textContent = n.gris;
  $('#barra .v').style.width = p + '%'; $('#barra .a').style.width = 100 * n.amarillo / ids.length + '%';
}
async function refresca() {
  let d;
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/contents/zonas.json`, { headers: { Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' });
    if (!r.ok) throw 0; d = await r.json();
  } catch { if (Object.keys(zonas).length) return; d = await (await fetch('zonas.json', { cache: 'no-store' })).json(); }
  zonas = d.zonas; cuentas(); if (elegida) elige(elegida, false, edificio); pide();
}
const limpia = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
function busca(t) {
  const q = limpia(t); if (!q) return true;
  const id = t.trim().toUpperCase(); if (rejilla.celdas[id]) { elige(id, true); return true; }
  hallado = null;
  const igual = s => limpia(s) === q, tiene = s => limpia(s).includes(q);
  const va = (x, y, m) => { encuadra(x - m, y - m, x + m, y + m); return true; };
  for (const f of [igual, tiene]) {
    const l = base.lugares.find(l => f(l[0])); if (l) return va(l[1], l[2], 700);
    const b = barrios.find(b => f(b[0])); if (b) return va(b[1], b[2], 450);
    const p = lugares.find(p => f(p[0])); if (p && f === igual) { hallado = p; return va(p[1], p[2], 110); }
    let g = calles.filter(k => k.nombre && f(k.nombre)); if (f === tiene) g = g.filter(k => k.nombre === g[0].nombre);
    if (g.length) { encuadra(Math.min(...g.map(k => k.caja[0])) - 80, Math.min(...g.map(k => k.caja[1])) - 80, Math.max(...g.map(k => k.caja[2])) + 80, Math.max(...g.map(k => k.caja[3])) + 80, 2); return true; }
    if (p) { hallado = p; return va(p[1], p[2], 110); }
  }
  return false;
}
function tocado(x, y) {
  if (v.z < 0.45) return null;
  c.setTransform(1, 0, 0, 1, 0, 0);
  const e = edificios.find(e => x >= e.caja[0] && x <= e.caja[2] && y >= e.caja[1] && y <= e.caja[3] && c.isPointInPath(e.p, x, y));
  return e ? Object.assign(e, { x: x.toFixed(1), y: y.toFixed(1) }) : null;
}
async function leeMapeados() {
  try {
    const r = await fetch(`https://api.github.com/repos/${REPO}/contents/edificios`);
    if (r.ok) for (const f of await r.json()) if (f.name.endsWith('.json')) mapeados[f.name.slice(0, -5)] = true;
  } catch {}
  pide();
}
const dedos = new Map(); let movido = 0;
lienzo.onpointerdown = e => { lienzo.setPointerCapture(e.pointerId); if (!dedos.size) movido = 0; dedos.set(e.pointerId, [e.clientX, e.clientY]); };
lienzo.onpointermove = e => {
  const a = dedos.get(e.pointerId); if (!a) return;
  const otro = [...dedos].find(([k]) => k !== e.pointerId)?.[1], b = [e.clientX, e.clientY];
  if (otro) { const d = p => Math.hypot(p[0] - otro[0], p[1] - otro[1]); movido = 99; acerca(d(b) / (d(a) || 1), otro[0], otro[1]); }
  else { movido += Math.hypot(b[0] - a[0], b[1] - a[1]); v.x -= (b[0] - a[0]) / v.z; v.y -= (b[1] - a[1]) / v.z; pide(); }
  dedos.set(e.pointerId, b);
};
lienzo.onpointerup = e => { dedos.delete(e.pointerId); if (movido < 8) { const x = v.x + e.clientX / v.z, y = v.y + e.clientY / v.z; elige(idDe(x, y), false, tocado(x, y)); } };
lienzo.onpointercancel = e => dedos.delete(e.pointerId);
lienzo.addEventListener('wheel', e => { e.preventDefault(); acerca(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
lienzo.onkeydown = e => {
  const m = { ArrowLeft: [-80, 0], ArrowRight: [80, 0], ArrowUp: [0, -80], ArrowDown: [0, 80] }[e.key];
  if (m) { v.x += m[0] / v.z; v.y += m[1] / v.z; pide(); }
  if (e.key === '+') acerca(1.3, innerWidth / 2, innerHeight / 2);
  if (e.key === '-') acerca(1 / 1.3, innerWidth / 2, innerHeight / 2);
  if (e.key === 'Escape') elige(null);
};
$('#todo').onclick = verTodo;
$('#google').onclick = e => {
  if (!rejilla) return e.preventDefault();
  const [a, b, d, f] = util(), k = edificio?.caja;
  const x = k ? (k[0] + k[2]) / 2 : v.x + (a + d) / 2 / v.z, y = k ? (k[1] + k[3]) / 2 : v.y + (b + f) / 2 / v.z;
  const la = rejilla.norte - y / rejilla.metrosLat, lo = rejilla.oeste + x / rejilla.metrosLon;
  const z = k ? 20 : Math.max(11, Math.min(21, Math.round(Math.log2(150230 * v.z))));
  e.currentTarget.href = `https://www.google.com/maps/@?api=1&map_action=map&center=${la.toFixed(6)}%2C${lo.toFixed(6)}&zoom=${z}&basemap=satellite`;
};
$('#vistas').onclick = e => { if (e.target.dataset.v) cambiaVista(e.target.dataset.v); };
$('#buscar').onsubmit = e => { e.preventDefault(); $('#q').classList.toggle('mal', !busca($('#q').value)); };
$('#q').oninput = () => $('#q').classList.remove('mal');
addEventListener('resize', pide);
addEventListener('hashchange', () => elige(location.hash.slice(1), true));
(async () => {
  let sitios; [base, rejilla, sitios] = await Promise.all(['base', 'celdas', 'lugares'].map(n => fetch(`datos/${n}.json`).then(r => r.json())));
  ({ barrios, lugares } = sitios); armaVias();
  for (const d of base.edificios) {
    const { p, caja } = lee(d, true), id = idDe((caja[0] + caja[2]) / 2, (caja[1] + caja[3]) / 2);
    (grupos[id] ||= new Path2D()).addPath(p); edificios.push({ p, caja, id: idEdificio(caja) });
  }
  calles = base.calles.map(([n, nombre, d]) => ({ n, nombre, ...lee(d) }));
  agua = base.agua.map(([lleno, d]) => ({ lleno, ...lee(d, lleno) }));
  for (const n of [...new Set([...base.lugares.map(l => l[0]), ...barrios.map(b => b[0]), ...lugares.filter(l => l[4]).map(l => l[0]), ...calles.map(k => k.nombre)])].filter(Boolean).sort()) { const o = document.createElement('option'); o.value = n; $('#nombres').append(o); }
  let previa; try { previa = localStorage.fondo; } catch {}
  cuentas(); verTodo(); cambiaVista(previa); leeMapeados(); await refresca();
  if (location.hash) elige(location.hash.slice(1), true);
  Promise.allSettled([400, 600].map(p => document.fonts.load(`${p} 12px "Space Grotesk"`, 'aáñ'))).then(() => { anchos.clear(); pide(); }); setInterval(() => document.hidden || refresca(), 120000);
})();
