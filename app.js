const $ = s => document.querySelector(s);
const REPO = 'yokyznt/istmo-city-mapa';
const COLOR = { verde: '#35c759', amarillo: '#ffc21a', gris: '#62626a' };
const NOMBRE = { verde: 'Listo', amarillo: 'Faltan detalles', gris: 'Sin mapear' };
const PASO = { terreno: 'Terreno', calles: 'Calles y banquetas', edificios: 'Edificios', fachadas: 'Fachadas', objetos: 'Postes, árboles y letreros', revisada: 'Revisada en el celular' };
const lienzo = $('#mapa'), c = lienzo.getContext('2d');
let base, rejilla, zonas = {}, grupos = {}, edificios = [], edificio = null, mapeados = {}, calles = [], agua = [], elegida = null, pendiente = false;
let v = { x: 0, y: 0, z: 0.1 };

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
  for (const id of visibles) {
    const [x, y] = esquina(id), s = estadoDe(zonas[id]);
    c.globalAlpha = s === 'gris' ? 0.16 : 0.32; c.fillStyle = COLOR[s];
    c.fillRect(x, y, L - 1.5 / v.z, L - 1.5 / v.z);
  }
  c.globalAlpha = 1; c.lineJoin = c.lineCap = 'round';
  for (const a of agua) if (ve(a.caja)) {
    if (a.lleno) { c.fillStyle = '#16323f'; c.fill(a.p); } else { c.strokeStyle = '#16323f'; c.lineWidth = Math.max(8, 1.2 / v.z); c.stroke(a.p); }
  }
  for (const k of calles) if (ve(k.caja) && (k.n > 1 || v.z > 0.07)) {
    c.strokeStyle = k.n > 2 ? '#f2f2f4' : '#a0a0a8'; c.lineWidth = Math.max([0, 5, 7, 9, 11][k.n], (k.n > 2 ? 1.6 : 0.5) / v.z); c.stroke(k.p);
  }
  for (const id of visibles) if (grupos[id]) { c.fillStyle = COLOR[estadoDe(zonas[id])]; c.fill(grupos[id]); }
  for (const e of edificios) if (mapeados[e.id] && ve(e.caja)) { c.strokeStyle = '#fff'; c.lineWidth = Math.max(0.6, 1.5 / v.z); c.stroke(e.p); }
  if (edificio) { c.fillStyle = '#fff'; c.fill(edificio.p); }
  if (elegida) { const [x, y] = esquina(elegida); c.strokeStyle = '#fff'; c.lineWidth = 2.5 / v.z; c.strokeRect(x, y, L, L); }
  c.setTransform(r, 0, 0, r, 0, 0); c.textAlign = 'center';
  for (const [n, x, y, t] of base.lugares) {
    if (t !== 'town' && v.z < 0.1) continue;
    c.font = `600 ${t === 'town' ? 15 : 12}px "Space Grotesk"`; c.lineWidth = 4; c.strokeStyle = '#000'; c.fillStyle = '#fff';
    const a = (x - v.x) * v.z, b = (y - v.y) * v.z; c.strokeText(n, a, b); c.fillText(n, a, b);
  }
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
  const l = base.lugares.find(l => limpia(l[0]).includes(q));
  if (l) { encuadra(l[1] - 700, l[2] - 700, l[1] + 700, l[2] + 700); return true; }
  const k = calles.filter(k => limpia(k.nombre) === q), g = k.length ? k : calles.filter(k => limpia(k.nombre).includes(q)).slice(0, 1);
  if (!g.length) return false;
  encuadra(Math.min(...g.map(k => k.caja[0])) - 80, Math.min(...g.map(k => k.caja[1])) - 80, Math.max(...g.map(k => k.caja[2])) + 80, Math.max(...g.map(k => k.caja[3])) + 80, 2);
  return true;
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
$('#buscar').onsubmit = e => { e.preventDefault(); $('#q').classList.toggle('mal', !busca($('#q').value)); };
$('#q').oninput = () => $('#q').classList.remove('mal');
addEventListener('resize', pide);
addEventListener('hashchange', () => elige(location.hash.slice(1), true));
(async () => {
  [base, rejilla] = await Promise.all(['base', 'celdas'].map(n => fetch(`datos/${n}.json`).then(r => r.json())));
  for (const d of base.edificios) {
    const { p, caja } = lee(d, true), id = idDe((caja[0] + caja[2]) / 2, (caja[1] + caja[3]) / 2);
    (grupos[id] ||= new Path2D()).addPath(p); edificios.push({ p, caja, id: idEdificio(caja) });
  }
  calles = base.calles.map(([n, nombre, d]) => ({ n, nombre, ...lee(d) }));
  agua = base.agua.map(([lleno, d]) => ({ lleno, ...lee(d, lleno) }));
  for (const n of [...new Set([...base.lugares.map(l => l[0]), ...calles.map(k => k.nombre)])].filter(Boolean).sort()) { const o = document.createElement('option'); o.value = n; $('#nombres').append(o); }
  cuentas(); verTodo(); leeMapeados(); await refresca();
  if (location.hash) elige(location.hash.slice(1), true);
  document.fonts.ready.then(pide); setInterval(() => document.hidden || refresca(), 120000);
})();
