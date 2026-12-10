import { levelOf, LEVELS, LEVEL_MIN } from '../server/levels.js'
import Card from './Card.jsx'

/** Carta de nivel chiquita con el nombre (para listas y mesas). */
export function LevelBadge({ points = 0, showName = true }) {
  const lv = levelOf(points)
  return (
    <span className="level-badge" title={`Nivel ${lv.level}: ${lv.name}`}>
      <Card id={lv.card} size="lvl" />
      {showName && <span>{lv.name}</span>}
    </span>
  )
}

/** Barra de lo que falta para el nivel siguiente. */
export function LevelProgress({ points = 0 }) {
  const lv = levelOf(points)
  return lv.next !== null ? (
    <span className="level-progress">
      <span className="level-bar">
        <i style={{ transform: `scaleX(${Math.max(0.02, lv.progress)})` }} />
      </span>
      <span className="muted small">
        Faltan {lv.next - lv.points} para {LEVELS[lv.level].name}
      </span>
    </span>
  ) : (
    <span className="muted small">¡Nivel máximo!</span>
  )
}

/** Tabla con los 12 niveles (en las reglas del ranking). */
export function LevelList({ points = null }) {
  const mine = points === null ? null : levelOf(points).level
  return (
    <ol className="level-list">
      {LEVELS.map((l, i) => (
        <li key={l.level} className={mine === l.level ? 'is-me' : ''}>
          <Card id={l.card} size="lvl" />
          <span className="person-text">
            <b>
              {l.level}. {l.name}
            </b>
            <span className="muted small">{l.hint}</span>
          </span>
          <span className="muted small">{LEVEL_MIN[i]} pts</span>
        </li>
      ))}
    </ol>
  )
}
