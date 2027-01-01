const TIPOS = {
  escalera: [1.4, 4, 0], 'escalera eléctrica': [1.4, 8, 0], elevador: [2, 2, 2.3],
  mostrador: [2, 0.7, 1], caja: [1.4, 1.2, 1.1], estante: [2, 0.5, 2], exhibidor: [1.2, 1.2, 1.2], refrigerador: [0.8, 0.7, 1.8],
  columna: [0.4, 0.4, 0], mesa: [1.4, 0.8, 0.75], silla: [0.5, 0.5, 0.9], 'sillón': [2, 0.9, 0.9], cama: [1.5, 2, 0.6],
  excusado: [0.4, 0.7, 0.8], lavabo: [0.5, 0.4, 0.85], planta: [0.5, 0.5, 1.2], letrero: [2, 0.2, 0.8], otro: [1, 1, 1]
};
const SUBEN = ['escalera', 'escalera eléctrica', 'elevador'];
const ABERTURAS = { puerta: [1, 2.1, 0], cortina: [3, 2.6, 0], ventana: [1.5, 1.2, 0.9], hueco: [1.2, 2.2, 0] };
const r2 = n => Math.round(n * 100) / 100;
const largo = m => Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1]);
const igual = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.02;

function contorno(piso) {
  const resto = piso.muros.filter(m => m.tipo === 'exterior');
  if (resto.length < 3) return null;
  const uno = resto.shift(), puntos = [uno.a, uno.b];
  while (resto.length) {
    const fin = puntos[puntos.length - 1], i = resto.findIndex(m => igual(m.a, fin) || igual(m.b, fin));
    if (i < 0) return null;
    const [m] = resto.splice(i, 1); puntos.push(igual(m.a, fin) ? m.b : m.a);
  }
  return igual(puntos[0], puntos.pop()) ? puntos : null;
}
function alMundo(e, [x, y]) {
  const g = e.giro * Math.PI / 180;
  return [r2(e.origen[0] + x * Math.cos(g) - y * Math.sin(g)), r2(e.origen[1] + x * Math.sin(g) + y * Math.cos(g))];
}
function valida(e) {
  const mal = [], ojo = [], num = (...v) => v.every(n => typeof n === 'number' && Number.isFinite(n));
  if (e.formato !== 1) mal.push('formato debe ser 1');
  if (!e.nombre) ojo.push('Falta el nombre');
  if (!Array.isArray(e.pisos) || !e.pisos.length) return { mal: [...mal, 'No hay pisos'], ojo };
  e.pisos.forEach((p, i) => {
    const d = `Piso ${p.nivel}`, ids = new Set();
    if (p.nivel !== i) mal.push(`${d}: los niveles van seguidos desde 0`);
    if (!(p.alto > 0)) mal.push(`${d}: falta el alto`);
    for (const c of ['muros', 'aberturas', 'cuartos', 'objetos']) for (const o of p[c]) { if (!o.id || ids.has(o.id)) mal.push(`${d}: id repetido o vacío ${o.id}`); ids.add(o.id); }
    for (const m of p.muros) if (!num(...m.a, ...m.b, m.grueso) || largo(m) < 0.05) mal.push(`${d}: muro ${m.id} sin largo o con datos malos`);
    for (const a of p.aberturas) {
      const m = p.muros.find(m => m.id === a.muro);
      if (!ABERTURAS[a.tipo]) mal.push(`${d}: tipo desconocido ${a.tipo}`);
      if (!m) { mal.push(`${d}: ${a.tipo} ${a.id} sin muro`); continue; }
      if (!num(a.desde, a.ancho, a.alto, a.base) || a.ancho <= 0 || a.alto <= 0) { mal.push(`${d}: ${a.tipo} ${a.id} con medidas malas`); continue; }
      if (a.desde < -0.01 || a.desde + a.ancho > largo(m) + 0.01) mal.push(`${d}: ${a.tipo} ${a.id} se sale del muro`);
      if (a.base < 0 || a.base + a.alto > p.alto + 0.01) mal.push(`${d}: ${a.tipo} ${a.id} es más alta que el piso`);
      for (const b of p.aberturas) if (b.id > a.id && b.muro === a.muro && a.desde < b.desde + b.ancho - 0.01 && b.desde < a.desde + a.ancho - 0.01) mal.push(`${d}: ${a.id} y ${b.id} se enciman`);
    }
    for (const o of p.objetos) if (!TIPOS[o.tipo] || !num(o.x, o.y, o.ancho, o.fondo, o.alto, o.giro)) mal.push(`${d}: objeto ${o.id} con datos malos`);
    for (const c of p.cuartos) if (!num(c.x, c.y, c.ancho, c.fondo)) mal.push(`${d}: cuarto ${c.id} con datos malos`);
    if (!contorno(p)) ojo.push(`${d}: los muros exteriores no cierran`);
    if (i < e.pisos.length - 1 && !p.objetos.some(o => SUBEN.includes(o.tipo))) ojo.push(`${d}: falta escalera para subir`);
  });
  const pb = e.pisos[0];
  if (!pb.aberturas.some(a => a.tipo !== 'ventana' && pb.muros.find(m => m.id === a.muro)?.tipo === 'exterior')) ojo.push('Falta la entrada');
  return { mal, ojo };
}
function piezas(e) {
  const salida = []; let z = 0;
  e.pisos.forEach((p, i) => {
    const huecos = i ? e.pisos[i - 1].objetos.filter(o => SUBEN.includes(o.tipo)).map(o => ({ centro: [o.x, o.y], medidas: [o.ancho, o.fondo], giro: o.giro })) : [];
    salida.push({ tipo: 'suelo', piso: i, z: r2(z), contorno: contorno(p), huecos });
    for (const m of p.muros) {
      const L = largo(m), ux = (m.b[0] - m.a[0]) / L, uy = (m.b[1] - m.a[1]) / L, giro = r2(Math.atan2(uy, ux) * 180 / Math.PI);
      const pon = (tipo, de, a, abajo, arriba, mas) => {
        if (a - de > 0.005 && arriba - abajo > 0.005) salida.push({ tipo, piso: i, muro: m.id, centro: [r2(m.a[0] + ux * (de + a) / 2), r2(m.a[1] + uy * (de + a) / 2), r2(z + (abajo + arriba) / 2)], medidas: [r2(a - de), m.grueso, r2(arriba - abajo)], giro, ...mas });
      };
      let x = 0;
      for (const a of p.aberturas.filter(a => a.muro === m.id).sort((a, b) => a.desde - b.desde)) {
        const fin = a.desde + a.ancho, alto = a.base + a.alto;
        pon('muro', x, a.desde, 0, p.alto); pon('muro', a.desde, fin, 0, a.base); pon('muro', a.desde, fin, alto, p.alto);
        pon(a.tipo, a.desde, fin, a.base, alto, { id: a.id }); x = fin;
      }
      pon('muro', x, L, 0, p.alto);
    }
    for (const o of p.objetos) { const h = o.alto || p.alto; salida.push({ tipo: o.tipo, piso: i, id: o.id, centro: [o.x, o.y, r2(z + h / 2)], medidas: [o.ancho, o.fondo, h], giro: o.giro, ...(o.nota ? { nota: o.nota } : {}) }); }
    z += p.alto;
  });
  salida.push({ tipo: 'techo', z: r2(z), contorno: contorno(e.pisos[e.pisos.length - 1]) });
  return salida;
}
if (typeof module !== 'undefined') module.exports = { TIPOS, SUBEN, ABERTURAS, largo, contorno, alMundo, valida, piezas };
