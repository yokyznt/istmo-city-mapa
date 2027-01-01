const $ = s => document.querySelector(s);
const REPO = 'yokyznt/istmo-city-mapa';
const lienzo = $('#mapa'), c = lienzo.getContext('2d');
const ICONO = {
  mover: 'M5 3l14 8-6 2-2 6z', muro: 'M4 20V4h16', puerta: 'M6 21V3h12v18M3 21h18M14 12h1', ventana: 'M4 4h16v16H4zM12 4v16M4 12h16',
  cuarto: 'M4 4h6M14 4h6v6M20 14v6h-6M10 20H4v-6M4 10V4', objeto: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9'
};
const TEXTO = { mover: 'Mover', muro: 'Muro', puerta: 'Puerta', ventana: 'Ventana', cuarto: 'Cuarto', objeto: 'Objeto' };
const LISTA = { muro: 'muros', abertura: 'aberturas', cuarto: 'cuartos', objeto: 'objetos' };
let E, n = 0, modo = 'mover', sel = null, v = { x: 0, y: 0, z: 20 }, atras = [], vecinos = [], calles = [], trazo = null, pendiente = false;
const piso = () => E.pisos[n];
const clon = o => JSON.parse(JSON.stringify(o));
const busca = s => s && piso()[LISTA[s.clase]].find(o => o.id === s.id);
const nuevoId = l => { let i = 1; const usados = new Set(Object.values(LISTA).flatMap(k => piso()[k].map(o => o.id))); while (usados.has(l + i)) i++; return l + i; };
const clave = () => 'istmo:' + E.id;
function marca() { const s = JSON.stringify(E); if (atras[atras.length - 1] !== s) atras.push(s); if (atras.length > 80) atras.shift(); }
function guardaLocal() { try { localStorage.setItem(clave(), JSON.stringify(E)); } catch {} }
function cambio(panel = true) { guardaLocal(); pisos(); if (panel) datos(); pide(); }

function pide() { if (!pendiente) { pendiente = true; requestAnimationFrame(pinta); } }
const px = n => n / v.z;
function esquinas(o) {
  const g = o.giro * Math.PI / 180, k = Math.cos(g), s = Math.sin(g), w = o.ancho / 2, h = o.fondo / 2;
  return [[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [o.x + x * k - y * s, o.y + x * s + y * k]);
}
function camino(ps, cierra = true) { c.beginPath(); ps.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); if (cierra) c.closePath(); }
function texto(t, x, y, color = '#fff', tam = 12) {
  c.font = `600 ${px(tam)}px "Space Grotesk"`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.lineWidth = px(3); c.strokeStyle = '#000'; c.strokeText(t, x, y); c.fillStyle = color; c.fillText(t, x, y);
}
function pinta() {
  pendiente = false;
  const r = devicePixelRatio || 1, w = innerWidth, h = innerHeight;
  if (lienzo.width !== Math.round(w * r) || lienzo.height !== Math.round(h * r)) { lienzo.width = Math.round(w * r); lienzo.height = Math.round(h * r); }
  c.setTransform(r, 0, 0, r, 0, 0); c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
  c.setTransform(r * v.z, 0, 0, r * v.z, -v.x * v.z * r, -v.y * v.z * r); c.lineJoin = 'round';
  c.save(); c.rotate(-E.giro * Math.PI / 180); c.translate(-E.origen[0], -E.origen[1]);
  c.strokeStyle = '#3a3a40'; c.lineCap = 'round'; c.lineWidth = 5; for (const k of calles) c.stroke(k.p);
  c.fillStyle = '#17171a'; for (const k of vecinos) c.fill(k.p);
  c.restore(); c.lineCap = 'butt';
  const P = piso(), paso = v.z > 12 ? 1 : 5;
  c.strokeStyle = '#ffffff12'; c.lineWidth = px(1); c.beginPath();
  for (let x = Math.ceil(v.x / paso) * paso; x < v.x + w / v.z; x += paso) { c.moveTo(x, v.y); c.lineTo(x, v.y + h / v.z); }
  for (let y = Math.ceil(v.y / paso) * paso; y < v.y + h / v.z; y += paso) { c.moveTo(v.x, y); c.lineTo(v.x + w / v.z, y); }
  c.stroke();
  const suelo = contorno(P); if (suelo) { camino(suelo); c.fillStyle = '#ffffff14'; c.fill(); }
  const es = (clase, o) => sel && sel.clase === clase && sel.id === o.id;
  for (const q of P.cuartos) {
    c.fillStyle = es('cuarto', q) ? '#ffffff3a' : '#ffffff1c'; c.fillRect(q.x, q.y, q.ancho, q.fondo);
    c.strokeStyle = es('cuarto', q) ? '#fff' : '#8a8a92'; c.lineWidth = px(1); c.setLineDash([px(5), px(4)]); c.strokeRect(q.x, q.y, q.ancho, q.fondo); c.setLineDash([]);
  }
  for (const o of P.objetos) {
    const k = esquinas(o); camino(k); c.fillStyle = '#26262b'; c.fill(); c.strokeStyle = es('objeto', o) ? '#fff' : '#a5a5ae'; c.lineWidth = px(es('objeto', o) ? 2.5 : 1.2); c.stroke();
    if (o.tipo.startsWith('escalera')) {
      const g = o.giro * Math.PI / 180, d = [Math.sin(g), -Math.cos(g)], f = o.fondo * 0.38, a = [o.x + d[0] * f, o.y + d[1] * f], t = Math.min(o.ancho, 1) * 0.3;
      c.beginPath(); c.moveTo(o.x - d[0] * f, o.y - d[1] * f); c.lineTo(...a); c.moveTo(a[0] - d[0] * t - d[1] * t, a[1] - d[1] * t + d[0] * t); c.lineTo(...a); c.lineTo(a[0] - d[0] * t + d[1] * t, a[1] - d[1] * t - d[0] * t); c.stroke();
    }
  }
  for (const m of P.muros) {
    c.strokeStyle = es('muro', m) ? '#fff' : m.tipo === 'exterior' ? '#d6d6dc' : '#92929b'; c.lineCap = 'square'; c.lineWidth = Math.max(m.grueso, px(es('muro', m) ? 5 : 3)); camino([m.a, m.b], false); c.stroke(); c.lineCap = 'butt';
  }
  for (const a of P.aberturas) {
    const m = P.muros.find(m => m.id === a.muro); if (!m) continue;
    const L = largo(m), u = [(m.b[0] - m.a[0]) / L, (m.b[1] - m.a[1]) / L], p = k => [m.a[0] + u[0] * k, m.a[1] + u[1] * k], g = Math.max(m.grueso, px(7));
    camino([p(a.desde), p(a.desde + a.ancho)], false); c.strokeStyle = '#000'; c.lineWidth = g + px(3); c.stroke();
    c.strokeStyle = { ventana: '#5cc8ff', puerta: '#ffc21a', cortina: '#ff9a3c', hueco: '#77777f' }[a.tipo]; c.lineWidth = es('abertura', a) ? g + px(4) : g * 0.6; c.stroke();
  }
  for (const q of P.cuartos) if (q.ancho * v.z > 50) texto(q.nombre || 'Cuarto', q.x + q.ancho / 2, q.y + q.fondo / 2, '#fff', 13);
  for (const o of P.objetos) if (Math.max(o.ancho, o.fondo) * v.z > 44) texto(o.tipo, o.x, o.y, '#d6d6dc', 11);
  const m = sel?.clase === 'muro' && busca(sel);
  if (m) { for (const p of [m.a, m.b]) { c.beginPath(); c.arc(...p, px(8), 0, 7); c.fillStyle = '#fff'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = px(2); c.stroke(); } texto(largo(m).toFixed(2) + ' m', (m.a[0] + m.b[0]) / 2, (m.a[1] + m.b[1]) / 2 - px(16), '#fff', 13); }
  if (trazo?.a && trazo.b) {
    c.strokeStyle = '#fff'; c.lineWidth = px(2);
    if (modo === 'muro') { camino([trazo.a, trazo.b], false); c.stroke(); texto(Math.hypot(trazo.b[0] - trazo.a[0], trazo.b[1] - trazo.a[1]).toFixed(2) + ' m', trazo.b[0], trazo.b[1] - px(22), '#fff', 14); }
    else { const q = caja(trazo.a, trazo.b); c.strokeRect(q.x, q.y, q.ancho, q.fondo); texto(`${q.ancho.toFixed(1)} × ${q.fondo.toFixed(1)} m`, q.x + q.ancho / 2, q.y - px(12), '#fff', 13); }
  }
}
const caja = (a, b) => ({ x: r2(Math.min(a[0], b[0])), y: r2(Math.min(a[1], b[1])), ancho: r2(Math.abs(a[0] - b[0])), fondo: r2(Math.abs(a[1] - b[1])) });
const alMuro = (p, m) => { const L = largo(m), ux = (m.b[0] - m.a[0]) / L, uy = (m.b[1] - m.a[1]) / L, t = Math.max(0, Math.min(L, (p[0] - m.a[0]) * ux + (p[1] - m.a[1]) * uy)); const q = [m.a[0] + ux * t, m.a[1] + uy * t]; return { t, q, d: Math.hypot(p[0] - q[0], p[1] - q[1]) }; };
function iman(p, desde, sin = []) {
  const muros = piso().muros.filter(m => !sin.includes(m)), R = px(14);
  for (const m of muros) for (const q of [m.a, m.b]) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < R) return [...q];
  let q = p.map(k => Math.round(k * 10) / 10);
  if (desde) { const dx = Math.abs(p[0] - desde[0]), dy = Math.abs(p[1] - desde[1]); if (dx < dy * 0.12) q[0] = desde[0]; else if (dy < dx * 0.12) q[1] = desde[1]; }
  for (const m of muros) { const k = alMuro(q, m); if (k.d < px(9)) { q = k.q; break; } }
  return q.map(r2);
}
function muroEn(p, R = px(16)) { let mejor = null; for (const m of piso().muros) { const k = alMuro(p, m); if (k.d < Math.max(R, m.grueso) && (!mejor || k.d < mejor.d)) mejor = { m, ...k }; } return mejor; }
const dentro = (o, p) => { const g = -o.giro * Math.PI / 180, x = p[0] - o.x, y = p[1] - o.y, m = px(4); return Math.abs(x * Math.cos(g) - y * Math.sin(g)) < o.ancho / 2 + m && Math.abs(x * Math.sin(g) + y * Math.cos(g)) < o.fondo / 2 + m; };
function toca(p) {
  const P = piso(), k = muroEn(p);
  if (k) { const a = P.aberturas.find(a => a.muro === k.m.id && k.t > a.desde - px(5) && k.t < a.desde + a.ancho + px(5)); if (a) return { clase: 'abertura', id: a.id }; }
  const o = [...P.objetos].reverse().find(o => dentro(o, p)); if (o) return { clase: 'objeto', id: o.id };
  if (k) return { clase: 'muro', id: k.m.id };
  const q = [...P.cuartos].reverse().find(q => p[0] > q.x && p[0] < q.x + q.ancho && p[1] > q.y && p[1] < q.y + q.fondo); return q ? { clase: 'cuarto', id: q.id } : null;
}
function ajusta(a, m) { const L = largo(m); a.ancho = r2(Math.min(a.ancho, L)); a.desde = r2(Math.max(0, Math.min(a.desde, L - a.ancho))); }

const dedos = new Map(); let movido = 0;
const mundo = e => [v.x + e.clientX / v.z, v.y + e.clientY / v.z];
function acerca(k, x, y) { const z = Math.min(150, Math.max(2, v.z * k)); v.x += x / v.z - x / z; v.y += y / v.z - y / z; v.z = z; pide(); }
lienzo.onpointerdown = e => {
  document.activeElement?.blur?.(); lienzo.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]);
  if (dedos.size > 1) { if (trazo?.antes) { E = JSON.parse(trazo.antes); } trazo = null; movido = 99; pide(); return; }
  movido = 0; const p = mundo(e);
  if (modo === 'muro' || modo === 'cuarto') { trazo = { a: iman(p) }; return; }
  if (modo !== 'mover') { trazo = { pon: true }; return; }
  const s = busca(sel), antes = JSON.stringify(E);
  if (s && sel.clase === 'muro') for (const k of ['a', 'b']) if (Math.hypot(p[0] - s[k][0], p[1] - s[k][1]) < px(18)) {
    const era = [...s[k]], juntas = []; for (const m of piso().muros) for (const q of ['a', 'b']) if (igual(m[q], era)) juntas.push([m, q]);
    trazo = { juntas, antes }; return;
  }
  const t = toca(p); if (t && sel && t.id === sel.id && t.clase !== 'muro') { const o = busca(t); trazo = { mueve: o, clase: t.clase, antes, p, de: clon(o) }; }
  else trazo = { pan: true };
};
lienzo.onpointermove = e => {
  const a = dedos.get(e.pointerId); if (!a) return;
  const b = [e.clientX, e.clientY], otro = [...dedos].find(([k]) => k !== e.pointerId)?.[1]; dedos.set(e.pointerId, b);
  if (otro) { const d = q => Math.hypot(q[0] - otro[0], q[1] - otro[1]); acerca(d(b) / (d(a) || 1), (b[0] + otro[0]) / 2, (b[1] + otro[1]) / 2); v.x -= (b[0] - a[0]) / 2 / v.z; v.y -= (b[1] - a[1]) / 2 / v.z; return; }
  movido += Math.hypot(b[0] - a[0], b[1] - a[1]); if (!trazo) return;
  const p = mundo(e);
  if (trazo.a) trazo.b = iman(p, modo === 'muro' ? trazo.a : null);
  else if (trazo.pan) { v.x -= (b[0] - a[0]) / v.z; v.y -= (b[1] - a[1]) / v.z; }
  else if (movido < 6) return;
  else if (trazo.juntas) { const q = iman(p, null, trazo.juntas.map(j => j[0])); for (const [m, k] of trazo.juntas) m[k] = [...q]; }
  else if (trazo.mueve) {
    const o = trazo.mueve;
    if (trazo.clase === 'abertura') { const m = piso().muros.find(m => m.id === o.muro); o.desde = Math.round((alMuro(p, m).t - o.ancho / 2) * 20) / 20; ajusta(o, m); }
    else { o.x = r2(Math.round((trazo.de.x + p[0] - trazo.p[0]) * 20) / 20); o.y = r2(Math.round((trazo.de.y + p[1] - trazo.p[1]) * 20) / 20); }
  }
  pide();
};
lienzo.onpointerup = e => {
  dedos.delete(e.pointerId); const t = trazo, p = mundo(e), P = piso(); trazo = null;
  if (!t) return pide();
  if (t.a) {
    if (t.b && Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]) > 0.25) {
      if (modo === 'muro') { marca(); const o = { id: nuevoId('m'), tipo: 'interior', a: t.a, b: t.b, grueso: 0.12 }; P.muros.push(o); sel = { clase: 'muro', id: o.id }; return cambio(); }
      const q = caja(t.a, t.b); if (q.ancho > 0.2 && q.fondo > 0.2) { marca(); const o = { id: nuevoId('c'), nombre: '', ...q }; P.cuartos.push(o); sel = { clase: 'cuarto', id: o.id }; return cambio(); }
    }
    return pide();
  }
  if (t.pon && movido < 12) {
    if (modo === 'objeto') { marca(); const [ancho, fondo, alto] = TIPOS.estante, o = { id: nuevoId('o'), tipo: 'estante', x: r2(p[0]), y: r2(p[1]), ancho, fondo, alto, giro: 0 }; P.objetos.push(o); sel = { clase: 'objeto', id: o.id }; pon('mover'); return cambio(); }
    const k = muroEn(p, px(30)); if (!k) return;
    marca(); const [ancho, alto, base] = ABERTURAS[modo], o = { id: nuevoId(modo[0]), tipo: modo, muro: k.m.id, desde: r2(k.t - ancho / 2), ancho, alto: Math.min(alto, P.alto), base }; ajusta(o, k.m); P.aberturas.push(o); sel = { clase: 'abertura', id: o.id }; return cambio();
  }
  if (t.antes && movido >= 6) { atras.push(t.antes); for (const [m] of t.juntas || []) for (const a of P.aberturas) if (a.muro === m.id) ajusta(a, m); return cambio(); }
  if (movido < 8 && modo === 'mover') { sel = toca(p); datos(); }
  pide();
};
lienzo.onpointercancel = e => { dedos.delete(e.pointerId); trazo = null; };
lienzo.addEventListener('wheel', e => { e.preventDefault(); acerca(Math.exp(-e.deltaY * 0.0015), e.clientX, e.clientY); }, { passive: false });
function borra() {
  const o = busca(sel); if (!o) return; marca(); const P = piso(), k = LISTA[sel.clase]; P[k] = P[k].filter(x => x !== o);
  if (sel.clase === 'muro') P.aberturas = P.aberturas.filter(a => a.muro !== o.id); sel = null; cambio();
}
function deshaz() { const s = atras.pop(); if (!s) return; E = JSON.parse(s); n = Math.min(n, E.pisos.length - 1); if (!busca(sel)) sel = null; $('#nombre').value = E.nombre; cambio(); }
addEventListener('keydown', e => {
  if (e.target.matches('input,select')) return;
  if (e.key === 'Delete' || e.key === 'Backspace') borra();
  if (e.ctrlKey && e.key.toLowerCase() === 'z') { e.preventDefault(); deshaz(); }
  if (e.key === 'Escape') { sel = null; pon('mover'); datos(); pide(); }
});

function hazBoton(t, f, clase = '') { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.className = clase; b.onclick = f; return b; }
function campo(rotulo, o, k, op = {}) {
  const l = document.createElement('label'); l.textContent = rotulo; if (op.ancho) l.className = 'ancho'; let i;
  if (op.lista) { i = document.createElement('select'); for (const t of op.lista) { const x = document.createElement('option'); x.textContent = t; i.append(x); } i.value = o[k]; }
  else { i = document.createElement('input'); i.value = o[k] ?? ''; if (!op.texto) { i.type = 'number'; i.step = op.paso || 0.05; i.inputMode = 'decimal'; } if (op.ej) i.placeholder = op.ej; }
  i.onchange = () => {
    if (!op.texto && !op.lista) { const x = parseFloat(i.value); if (!Number.isFinite(x) || x < (op.min ?? 0)) { i.value = o[k]; return; } marca(); o[k] = r2(x); }
    else { marca(); if (i.value || op.lista || k === 'nombre') o[k] = i.value.trim(); else delete o[k]; }
    op.luego?.(o); cambio(!op.texto);
  };
  l.append(i); return l;
}
function datos() {
  const s = $('#datos'), o = busca(sel); s.replaceChildren(); s.hidden = !o; if (!o) return;
  const h = document.createElement('h2'), g = document.createElement('div'), pie = document.createElement('div'); g.className = 'campos'; pie.className = 'pie';
  const P = piso(), cab = a => { const m = P.muros.find(m => m.id === a.muro); a.ancho = Math.max(0.2, a.ancho); ajusta(a, m); a.alto = Math.min(a.alto, P.alto); a.base = r2(Math.min(a.base, P.alto - a.alto)); };
  h.textContent = { muro: 'Muro', abertura: 'Puerta o ventana', cuarto: 'Cuarto', objeto: 'Objeto' }[sel.clase];
  if (sel.clase === 'muro') {
    const L = { l: r2(largo(o)) };
    g.append(campo('Tipo', o, 'tipo', { lista: ['exterior', 'interior'], ancho: true }), campo('Largo', L, 'l', { min: 0.1, luego: () => { const k = L.l / largo(o), era = o.b, b = [r2(o.a[0] + (era[0] - o.a[0]) * k), r2(o.a[1] + (era[1] - o.a[1]) * k)]; for (const m of P.muros) for (const q of ['a', 'b']) if (m !== o && igual(m[q], era)) m[q] = [...b]; o.b = b; for (const a of P.aberturas) ajusta(a, P.muros.find(m => m.id === a.muro)); } }), campo('Grueso', o, 'grueso', { min: 0.05 }));
  } else if (sel.clase === 'abertura') g.append(campo('Tipo', o, 'tipo', { lista: Object.keys(ABERTURAS), ancho: true, luego: a => { [a.ancho, a.alto, a.base] = ABERTURAS[a.tipo]; cab(a); } }), campo('Ancho', o, 'ancho', { min: 0.2, luego: cab }), campo('Alto', o, 'alto', { min: 0.2, luego: cab }), campo('Del suelo', o, 'base', { luego: cab }), campo('Del inicio', o, 'desde', { luego: cab }), campo('Nota', o, 'nota', { texto: true, ancho: true, ej: 'vidrio, doble hoja' }));
  else if (sel.clase === 'cuarto') g.append(campo('Nombre', o, 'nombre', { texto: true, ancho: true, ej: 'Ropa de dama' }), campo('Ancho', o, 'ancho', { min: 0.2 }), campo('Fondo', o, 'fondo', { min: 0.2 }));
  else {
    g.append(campo('Tipo', o, 'tipo', { lista: Object.keys(TIPOS), ancho: true, luego: x => { [x.ancho, x.fondo, x.alto] = TIPOS[x.tipo]; } }), campo('Ancho', o, 'ancho', { min: 0.05 }), campo('Fondo', o, 'fondo', { min: 0.05 }), campo('Alto', o, 'alto'), campo('Nota', o, 'nota', { texto: true, ancho: true, ej: 'celulares' }));
    pie.append(hazBoton('Girar', () => { marca(); o.giro = (o.giro + 90) % 360; cambio(); }), hazBoton('Duplicar', () => { marca(); const d = { ...clon(o), id: nuevoId('o'), x: r2(o.x + 0.5), y: r2(o.y + 0.5) }; P.objetos.push(d); sel.id = d.id; cambio(); }));
  }
  pie.append(hazBoton('Borrar', borra, 'borra')); s.append(h, g, pie);
  if (innerWidth <= 700) {
    const m = sel.clase === 'abertura' && P.muros.find(m => m.id === o.muro), k = m && (o.desde + o.ancho / 2) / largo(m);
    const y = m ? m.a[1] + (m.b[1] - m.a[1]) * k : sel.clase === 'muro' ? (o.a[1] + o.b[1]) / 2 : sel.clase === 'cuarto' ? o.y + o.fondo / 2 : o.y, tope = s.getBoundingClientRect().top;
    if ((y - v.y) * v.z > tope - 50) v.y = y - (120 + tope) / 2 / v.z;
  }
}
const nombrePiso = i => i ? 'Piso ' + i : 'Planta baja';
function pisos() {
  const s = $('#pisos'); s.replaceChildren();
  E.pisos.forEach((p, i) => { const b = hazBoton(i ? 'P' + i : 'PB', () => i === n ? dialogoPiso() : (n = i, sel = null, cambio())); b.title = p.nombre; b.setAttribute('aria-pressed', i === n); s.append(b); });
  const mas = hazBoton('+', () => { marca(); const u = E.pisos[E.pisos.length - 1]; E.pisos.push({ nivel: E.pisos.length, nombre: nombrePiso(E.pisos.length), alto: u.alto, muros: clon(u.muros.filter(m => m.tipo === 'exterior')), aberturas: [], cuartos: [], objetos: [] }); n = E.pisos.length - 1; sel = null; cambio(); });
  mas.setAttribute('aria-label', 'Agregar piso'); mas.title = 'Agregar piso'; s.append(mas);
}
function dialogo(titulo, partes, botones) { const d = $('#dlg'), h = document.createElement('h2'), p = document.createElement('div'); h.textContent = titulo; p.className = 'pie'; p.append(...botones, hazBoton('Cerrar', () => d.close())); d.replaceChildren(h, ...partes, p); if (!d.open) d.showModal(); }
function dialogoPiso() {
  const P = piso(), b = [];
  if (n && n === E.pisos.length - 1) b.push(hazBoton('Borrar piso', () => { marca(); E.pisos.pop(); n--; sel = null; $('#dlg').close(); cambio(); }, 'borra'));
  dialogo(P.nombre, [campo('Nombre', P, 'nombre', { texto: true, ej: 'Planta baja' }), campo('Alto', P, 'alto', { min: 2 })], b);
}
function json() {
  const l = o => JSON.stringify(o), { pisos, ...resto } = E;
  const P = pisos.map(({ muros, aberturas, cuartos, objetos, ...p }) => `    {${l(p).slice(1, -1)},` + Object.entries({ muros, aberturas, cuartos, objetos }).map(([k, a]) => `\n      "${k}": [${a.map(o => '\n        ' + l(o)).join(',')}${a.length ? '\n      ' : ''}]`).join(',') + '}');
  return `{\n${Object.entries(resto).map(([k, x]) => `  ${l(k)}: ${l(x)}`).join(',\n')},\n  "pisos": [\n${P.join(',\n')}\n  ]\n}\n`;
}
async function publicado() { try { const r = await fetch(`https://api.github.com/repos/${REPO}/contents/edificios/${E.id}.json`, { headers: { Accept: 'application/vnd.github.raw+json' }, cache: 'no-store' }); return r.ok ? await r.json() : null; } catch { return null; } }
async function guarda() {
  const { mal, ojo } = valida(E), ul = document.createElement('ul');
  for (const [l, k] of [[mal, 'mal'], [ojo, '']]) for (const t of l) { const i = document.createElement('li'); i.textContent = t; i.className = k; ul.append(i); }
  const datosE = [campo('Nombre en el juego', E, 'nombreJuego', { texto: true, ej: 'Koppal' }), campo('Notas', E, 'notas', { texto: true, ej: 'fachada amarilla con azul' })];
  const baja = hazBoton('Descargar', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([json()], { type: 'application/json' })); a.download = E.id + '.json'; a.click(); URL.revokeObjectURL(a.href); });
  const sube = hazBoton('Subir a GitHub', async () => {
    const t = json(), ya = existe, u = `https://github.com/${REPO}/new/main?filename=edificios/${E.id}.json&value=${encodeURIComponent(t)}`, cabe = !ya && u.length < 7500;
    const ir = ya ? `https://github.com/${REPO}/edit/main/edificios/${E.id}.json` : cabe ? u : u.split('&value')[0];
    if (!cabe) { try { await navigator.clipboard.writeText(t); } catch { baja.click(); } }
    const a = document.createElement('a'); a.className = 'si'; a.target = '_blank'; a.rel = 'noopener'; a.href = ir; a.textContent = 'Abrir GitHub';
    const p = document.createElement('p'); p.textContent = cabe ? 'El plano ya va escrito. Toca Commit changes.' : 'Plano copiado. Borra lo que haya, pégalo y toca Commit changes.';
    dialogo('Subir a GitHub', [p], [a]);
  }, 'si');
  sube.disabled = true; let existe = false;
  dialogo(mal.length ? 'Falta corregir' : 'Guardar plano', [ul, ...datosE], mal.length ? [baja] : [sube, baja]);
  existe = !!(await publicado()); sube.disabled = false;
}
function pon(m) { modo = m; for (const b of $('#herramientas').children) b.setAttribute('aria-pressed', b.dataset.m === m); }
function centra() {
  const p = piso().muros.flatMap(m => [m.a, m.b]), X = p.map(q => q[0]), Y = p.map(q => q[1]), cel = innerWidth <= 700, [a, b, d, e] = [20, 125, innerWidth - (cel ? 20 : 310), innerHeight - 95];
  const x0 = Math.min(...X), x1 = Math.max(...X), y0 = Math.min(...Y), y1 = Math.max(...Y);
  v.z = Math.min((d - a) / (x1 - x0), (e - b) / (y1 - y0), 120) * 0.92; v.x = (x0 + x1) / 2 - (a + d) / 2 / v.z; v.y = (y0 + y1) / 2 - (b + e) / 2 / v.z;
}
function crea(pts, rejilla) {
  const ps = pts.filter((p, i) => !igual(p, pts[(i + 1) % pts.length]));
  let L = 0, g = 0; ps.forEach((p, i) => { const q = ps[(i + 1) % ps.length], d = Math.hypot(q[0] - p[0], q[1] - p[1]); if (d > L) { L = d; g = Math.atan2(q[1] - p[1], q[0] - p[0]); } });
  while (g > Math.PI / 4) g -= Math.PI / 2; while (g <= -Math.PI / 4) g += Math.PI / 2;
  const giro = r2(g * 180 / Math.PI); g = giro * Math.PI / 180;
  const k = Math.cos(g), s = Math.sin(g), q = ps.map(([x, y]) => [x * k + y * s, -x * s + y * k]), mx = Math.min(...q.map(p => p[0])), my = Math.min(...q.map(p => p[1]));
  const o = [r2(mx * k - my * s), r2(mx * s + my * k)], l = q.map(([x, y]) => [r2(x - mx), r2(y - my)]), dos = x => String(Math.floor(x / rejilla.lado)).padStart(2, '0');
  const cx = ps.reduce((a, p) => a + p[0], 0) / ps.length, cy = ps.reduce((a, p) => a + p[1], 0) / ps.length;
  return { formato: 1, id: '', nombre: '', zona: `C${dos(cx)}-R${dos(cy)}`, lat: +(rejilla.norte - o[1] / rejilla.metrosLat).toFixed(7), lon: +(rejilla.oeste + o[0] / rejilla.metrosLon).toFixed(7), origen: o, giro,
    pisos: [{ nivel: 0, nombre: 'Planta baja', alto: 3.5, muros: l.map((p, i) => ({ id: 'm' + (i + 1), tipo: 'exterior', a: p, b: [...l[(i + 1) % l.length]], grueso: 0.2 })), aberturas: [], cuartos: [], objetos: [] }] };
}
function puntos(d) { const s = []; let x = 0, y = 0; for (let i = 0; i < d.length; i += 2) { x += d[i] / 2; y += d[i + 1] / 2; s.push([x, y]); } return s; }
for (const m of Object.keys(ICONO)) {
  const b = hazBoton('', () => { pon(m); if (m !== 'mover') { sel = null; datos(); pide(); } }); b.dataset.m = m; b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONO[m]}"/></svg>${TEXTO[m]}`; $('#herramientas').append(b);
}
$('#deshacer').onclick = deshaz; $('#guardar').onclick = guarda;
$('#nombre').onchange = e => { marca(); E.nombre = e.target.value.trim(); guardaLocal(); };
addEventListener('resize', () => E && pide());
(async () => {
  const q = new URLSearchParams(location.search), x = +q.get('x'), y = +q.get('y');
  const [base, rejilla] = await Promise.all(['base', 'celdas'].map(f => fetch(`datos/${f}.json`).then(r => r.json())));
  c.setTransform(1, 0, 0, 1, 0, 0);
  const todos = base.edificios.map(d => ({ d, ...lee(d, true) })), este = todos.find(e => x >= e.caja[0] && x <= e.caja[2] && y >= e.caja[1] && y <= e.caja[3] && c.isPointInPath(e.p, x, y));
  if (!este) return location.replace('index.html');
  const cerca = k => k.caja[0] < x + 150 && k.caja[2] > x - 150 && k.caja[1] < y + 150 && k.caja[3] > y - 150;
  vecinos = todos.filter(e => e !== este && cerca(e)); calles = base.calles.map(([, , d]) => lee(d)).filter(cerca);
  E = crea(puntos(este.d), rejilla); E.id = idEdificio(este.caja); $('#volver').href = 'index.html#' + E.zona;
  let local = null; try { local = JSON.parse(localStorage.getItem(clave())); } catch {}
  const nube = await publicado(); if (nube || local) E = clon(local || nube);
  $('#nombre').value = E.nombre; pon('mover'); pisos(); centra(); pide(); document.fonts.ready.then(pide);
  if (local && nube && JSON.stringify(local) !== JSON.stringify(nube)) {
    const p = document.createElement('p'); p.textContent = 'Lo que tienes aquí es distinto a lo publicado.';
    dialogo('Dos versiones', [p], [hazBoton('Seguir con la mía', () => $('#dlg').close(), 'si'), hazBoton('Abrir la publicada', () => { marca(); E = clon(nube); n = 0; sel = null; $('#nombre').value = E.nombre; $('#dlg').close(); cambio(); })]);
  }
})();
