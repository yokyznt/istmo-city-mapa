const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const { PASOS, estadoDe } = require('./comun.js');
const args = process.argv.slice(2), local = args.includes('--local');
const [orden, idCrudo, ...resto] = args.filter(a => a !== '--local');
const ARCH = path.join(__dirname, 'zonas.json');
const { celdas } = JSON.parse(fs.readFileSync(path.join(__dirname, 'datos/celdas.json'), 'utf8'));
const git = (...a) => execFileSync('git', a, { cwd: __dirname, encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const sale = m => { console.error(m); process.exit(1); };
const lee = () => JSON.parse(fs.readFileSync(ARCH, 'utf8')).zonas;
const guarda = z => fs.writeFileSync(ARCH, '{\n  "zonas": {' + Object.keys(z).sort().map(k => `\n    ${JSON.stringify(k)}: ${JSON.stringify(z[k])}`).join(',') + (Object.keys(z).length ? '\n  ' : '') + '}\n}\n');
const uso = `node zona.js lista [verde|amarillo|gris]
node zona.js ver <zona>
node zona.js apartar <zona>
node zona.js hecho <zona> <${PASOS.join('|')}> ...
node zona.js deshacer <zona> <paso> ...
node zona.js falta <zona> "qué detalle falta"
node zona.js resuelto <zona> <número>
node zona.js soltar <zona>`;
if (!orden) sale(uso);
if (!local) git('pull', '--rebase', '--quiet');
if (orden === 'lista') {
  const z = lee(), n = { verde: 0, amarillo: 0, gris: 0 };
  for (const id in celdas) { const e = estadoDe(z[id]); n[e]++; if (resto[0] === e || idCrudo === e) console.log(id, e, `${celdas[id][0]} edificios`, z[id]?.quien || ''); }
  for (const id in z) if (!idCrudo) console.log(id, estadoDe(z[id]), JSON.stringify(z[id]));
  console.log(n); process.exit(0);
}
const id = (idCrudo || '').toUpperCase();
if (!celdas[id]) sale(`No existe la zona ${id}\n${uso}`);
if (orden === 'ver') { console.log(id, estadoDe(lee()[id]), { edificios: celdas[id][0], metrosCalle: celdas[id][1], ...lee()[id] }); process.exit(0); }
const yo = (() => { try { return git('config', 'istmo.nombre'); } catch { return sale('Primero corre: git config --global istmo.nombre "tu nombre"'); } })();
function cambia() {
  const todas = lee(), z = todas[id] || {};
  if (z.quien && z.quien !== yo) sale(`${id} la tiene ${z.quien}`);
  if (orden !== 'apartar' && z.quien !== yo) sale(`Primero: node zona.js apartar ${id}`);
  const malos = ['hecho', 'deshacer'].includes(orden) ? resto.filter(p => !PASOS.includes(p)) : [];
  if (malos.length || (!['apartar', 'soltar'].includes(orden) && !resto.length)) sale(uso);
  if (orden === 'apartar') z.quien = yo;
  else if (orden === 'soltar') delete z.quien;
  else if (orden === 'hecho') z.hecho = PASOS.filter(p => (z.hecho || []).includes(p) || resto.includes(p));
  else if (orden === 'deshacer') z.hecho = (z.hecho || []).filter(p => !resto.includes(p));
  else if (orden === 'falta') z.falta = [...(z.falta || []), resto.join(' ')];
  else if (orden === 'resuelto') z.falta = (z.falta || []).filter((_, i) => i !== resto[0] - 1);
  else sale(uso);
  for (const k of ['hecho', 'falta']) if (z[k] && !z[k].length) delete z[k];
  if (Object.keys(z).length) todas[id] = z; else delete todas[id];
  guarda(todas);
  return estadoDe(z);
}
if (local) { console.log(id, cambia()); process.exit(0); }
for (let i = 0; i < 4; i++) {
  const e = cambia();
  if (!git('status', '--porcelain', 'zonas.json')) { console.log(id, e, 'sin cambios'); process.exit(0); }
  git('commit', '--quiet', '-m', `${id}: ${orden} ${resto.join(' ')}`.trim(), '--', 'zonas.json');
  try { git('push', '--quiet'); console.log(id, e, 'publicada'); process.exit(0); }
  catch { git('fetch', '--quiet'); git('reset', '--quiet', '--soft', 'HEAD~1'); git('restore', '--staged', '--worktree', 'zonas.json'); git('pull', '--rebase', '--quiet'); }
}
sale('No se pudo subir; revisa tu conexión o permisos');
