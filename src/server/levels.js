// Niveles del chinchón: salen de los puntos del ranking (históricos, nunca bajan).
// Son 12, como las cartas de un palo: el nivel N se muestra con el N de oro.
// Cada nombre es algo del juego, del que mira la mesa al que hace chinchón.
// Lo usan la app (para mostrar) y el servidor (para sentar a los de la casa con gente de su nivel).

export const LEVELS = [
  { name: 'Mirón', hint: 'Mira la mesa y aprende' },
  { name: 'Barajador', hint: 'Ya mezcla y reparte' },
  { name: 'Pozero', hint: 'Sabe qué levantar del pozo' },
  { name: 'Pegador', hint: 'Pega cartas al que corta' },
  { name: 'Piernero', hint: 'Arma piernas de tres y de cuatro' },
  { name: 'Escalerero', hint: 'Las escaleras le salen solas' },
  { name: 'Cortador', hint: 'Corta antes que nadie' },
  { name: 'Comodín', hint: 'Sirve para todo' },
  { name: 'Reenganchado', hint: 'Lo dan por muerto y vuelve' },
  { name: 'Menos diez', hint: 'Corta con todo combinado' },
  { name: 'Capo de la mesa', hint: 'Le temen en todas las mesas' },
  { name: 'Chinchón', hint: 'Siete seguidas del mismo palo' },
].map((l, i) => ({ ...l, level: i + 1, card: `${i + 1}o` }))

export const MAX_LEVEL = LEVELS.length

/** Puntos para llegar a cada nivel: cada escalón cuesta 1,4 veces el anterior (40, 56, 78…). */
export const LEVEL_MIN = LEVELS.reduce((acc, _, i) => {
  acc.push(i === 0 ? 0 : acc[i - 1] + Math.round(40 * 1.4 ** (i - 1)))
  return acc
}, [])

/** Nivel de unos puntos: número, nombre, carta y cuánto falta para el siguiente. */
export function levelOf(points = 0) {
  points = Number(points) || 0
  let level = 1
  while (level < MAX_LEVEL && points >= LEVEL_MIN[level]) level++
  const min = LEVEL_MIN[level - 1]
  const next = level < MAX_LEVEL ? LEVEL_MIN[level] : null
  return {
    ...LEVELS[level - 1],
    points,
    min,
    next,
    progress: next ? (points - min) / (next - min) : 1,
  }
}
