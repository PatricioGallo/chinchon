// Estéticas de la mesa de juego (las mismas del Trucazo). Contra la máquina se guarda en la partida;
// online es la que eligió quien creó la sala (o sale del id de la sala), así todos ven la misma.

/** Mesas de regalo (las tiene todo el mundo). */
export const MESAS = ['clasica', 'bar']
/** Mesas que se compran en la tienda. */
export const MESAS_TIENDA = ['bodegon', 'poker', 'campo', 'cafe', 'tango', 'parrilla']

/** Mesas de superficie clara: los textos sobre el paño van más oscuros. */
export const MESAS_CLARAS = ['bodegon', 'cafe']

/** Siempre la misma mesa para el mismo id (ej.: el de la sala online). */
export function mesaFromId(id) {
  if (!id) return 'clasica'
  let h = 2166136261
  for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return MESAS[(h >>> 0) % MESAS.length]
}
