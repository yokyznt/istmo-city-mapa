const PASOS = ['terreno', 'calles', 'edificios', 'fachadas', 'objetos', 'revisada'];
function estadoDe(z) {
  if (!z || !(z.hecho || []).length) return 'gris';
  return PASOS.every(p => z.hecho.includes(p)) && !(z.falta || []).length ? 'verde' : 'amarillo';
}
if (typeof module !== 'undefined') module.exports = { PASOS, estadoDe };
