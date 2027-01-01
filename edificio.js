const fs = require('fs'), path = require('path');
const { largo, contorno, alMundo, valida, piezas } = require('./plano.js');
const DIR = path.join(__dirname, 'edificios');
const [orden, cual] = process.argv.slice(2);
const sale = m => { console.error(m); process.exit(1); };
const lee = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const todos = () => fs.existsSync(DIR) ? fs.readdirSync(DIR).filter(f => f.endsWith('.json')).map(f => lee(path.join(DIR, f))) : [];
const uso = `node edificio.js lista
node edificio.js revisar [id, nombre o archivo]
node edificio.js ver <id, nombre o archivo>
node edificio.js piezas <id, nombre o archivo>`;
function busca() {
  if (!cual) return sale(uso);
  if (cual.endsWith('.json')) return lee(cual);
  const q = cual.toLowerCase(), e = todos().filter(e => e.id === q || (e.nombre || '').toLowerCase() === q);
  return e.length === 1 ? e[0] : sale(e.length ? `Hay varios: ${e.map(x => x.id).join(', ')}` : `No existe ${cual}`);
}
if (orden === 'lista') for (const e of todos()) console.log(e.id, e.nombre, e.zona, `${e.pisos.length} pisos`);
else if (orden === 'revisar') {
  let falla = false;
  for (const e of cual ? [busca()] : todos()) {
    const { mal, ojo } = valida(e); falla ||= mal.length > 0;
    console.log(e.id, e.nombre, mal.length ? 'MAL' : 'bien'); mal.forEach(m => console.log('  MAL', m)); ojo.forEach(m => console.log('  ojo', m));
  }
  process.exit(falla ? 1 : 0);
} else if (orden === 'piezas') {
  const e = busca(), { mal } = valida(e); if (mal.length) sale(mal.join('\n'));
  console.log(JSON.stringify({ id: e.id, nombre: e.nombre, origen: e.origen, lat: e.lat, lon: e.lon, giro: e.giro, piezas: piezas(e) }, null, 1));
} else if (orden === 'ver') {
  const e = busca();
  console.log(`${e.nombre} (${e.id}) zona ${e.zona}, origen ${e.lat}, ${e.lon}, giro ${e.giro}°${e.nombreJuego ? `, en el juego: ${e.nombreJuego}` : ''}`);
  if (e.notas) console.log(e.notas);
  for (const p of e.pisos) {
    console.log(`\nPISO ${p.nivel} ${p.nombre}, ${p.alto} m de alto`);
    const c = contorno(p); if (c) console.log(`  contorno en el mapa: ${c.map(q => alMundo(e, q).join(',')).join(' ')}`);
    for (const m of p.muros) {
      console.log(`  muro ${m.id} ${m.tipo} de (${m.a}) a (${m.b}), ${largo(m).toFixed(2)} m`);
      for (const a of p.aberturas.filter(a => a.muro === m.id)) console.log(`    ${a.tipo} ${a.id}: a ${a.desde} m del inicio, ${a.ancho} × ${a.alto} m, a ${a.base} m del suelo${a.nota ? `, ${a.nota}` : ''}`);
    }
    for (const q of p.cuartos) console.log(`  cuarto ${q.id} ${q.nombre || 'sin nombre'}: esquina (${q.x}, ${q.y}), ${q.ancho} × ${q.fondo} m`);
    for (const o of p.objetos) console.log(`  ${o.tipo} ${o.id}: centro (${o.x}, ${o.y}), ${o.ancho} × ${o.fondo} × ${o.alto || p.alto} m, giro ${o.giro}°${o.nota ? `, ${o.nota}` : ''}`);
  }
  const { mal, ojo } = valida(e); [...mal, ...ojo].forEach(m => console.log(`\nPendiente: ${m}`));
} else sale(uso);
