const PASOS = ['terreno', 'calles', 'edificios', 'fachadas', 'objetos', 'revisada'];
function estadoDe(z) {
  if (!z || !(z.hecho || []).length) return 'gris';
  return PASOS.every(p => z.hecho.includes(p)) && !(z.falta || []).length ? 'verde' : 'amarillo';
}
function lee(d, cierra) {
  const p = new Path2D(); let x = 0, y = 0, a = 1e9, b = 1e9, e = -1e9, f = -1e9;
  for (let i = 0; i < d.length; i += 2) {
    x += d[i] / 2; y += d[i + 1] / 2;
    i ? p.lineTo(x, y) : p.moveTo(x, y);
    a = Math.min(a, x); b = Math.min(b, y); e = Math.max(e, x); f = Math.max(f, y);
  }
  if (cierra) p.closePath();
  return { p, caja: [a, b, e, f] };
}
const idEdificio = caja => `e${Math.round(caja[0])}-${Math.round(caja[1])}`;
if (typeof module !== 'undefined') module.exports = { PASOS, estadoDe };
