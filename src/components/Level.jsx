import { createPortal } from 'react-dom'
import { levelOf, LEVELS, LEVEL_MIN, MAX_LEVEL } from '../server/levels.js'
import Card from './Card.jsx'
import Icon from './Icon.jsx'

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

/**
 * Los 12 niveles con su carta, qué significa cada uno y cuántos puntos hacen falta.
 * Con points: marca el nivel actual, los ya alcanzados y cuánto falta para los que vienen.
 */
export function LevelList({ points = null }) {
  const mine = points === null ? null : levelOf(points).level
  return (
    <ol className="levels-list">
      {LEVELS.map((l, i) => {
        const done = mine !== null && l.level < mine
        const current = mine === l.level
        const missing = mine !== null && l.level > mine ? LEVEL_MIN[i] - points : null
        return (
          <li key={l.level} className={`${current ? 'is-me' : ''} ${done ? 'is-done' : ''}`}>
            <Card id={l.card} size="lvl" />
            <span className="person-text">
              <b>
                {l.level}. {l.name}
              </b>
              <span className="muted level-hint">{l.hint}</span>
              {current && <span className="level-need">Tu nivel</span>}
              {missing !== null && <span className="level-need">Te faltan {missing} puntos</span>}
            </span>
            <span className="tag">{i === 0 ? 'Al empezar' : `${LEVEL_MIN[i]} pts`}</span>
          </li>
        )
      })}
    </ol>
  )
}

/** Cómo se sube de nivel (texto corto, va arriba de la lista). */
export function LevelsIntro() {
  return (
    <p className="muted small levels-intro">
      Son 12 niveles, como las cartas de un palo: tu nivel se ve con su carta de oro en el ranking, en las mesas y en tu perfil. Se
      sube con los puntos del ranking (ganando partidas online contra personas) y nunca se baja.
    </p>
  )
}

/** Hoja con todos los niveles (se abre desde el inicio o el perfil). */
export function LevelsSheet({ points = null, onClose }) {
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet levels-sheet" role="dialog" aria-modal="true" aria-labelledby="levels-title" onClick={(e) => e.stopPropagation()}>
        <button className="sheet-close" onClick={onClose} aria-label="Cerrar">
          <Icon name="x" size={20} strokeWidth={2.4} />
        </button>
        <h2 id="levels-title">Niveles</h2>
        <LevelsIntro />
        <LevelList points={points} />
        <button className="btn btn-primary" onClick={onClose}>
          Listo
        </button>
      </div>
    </div>,
    document.body
  )
}

/** Nivel, puntos, puesto y cuánto falta para el siguiente (perfil). Tocándolo se ven todos los niveles. */
export function LevelPanel({ card, onOpenLevels }) {
  if (!card) return null
  const lv = levelOf(card.points)
  const Tag = onOpenLevels ? 'button' : 'section'
  return (
    <Tag className={`panel level-panel ${onOpenLevels ? 'is-button' : ''}`} {...(onOpenLevels ? { type: 'button', onClick: onOpenLevels } : {})}>
      <Card id={lv.card} size="md" className="level-card" />
      <span className="level-info">
        <span className="muted small">
          Nivel {lv.level} de {MAX_LEVEL}
        </span>
        <b className="level-name">{lv.name}</b>
        <span className="level-points">
          {card.points} puntos
          {card.pos ? (
            <span className="world-chip">
              <Icon name="globe" size={14} strokeWidth={2.2} /> Ranking #{card.pos}
            </span>
          ) : null}
        </span>
        {lv.next !== null ? (
          <>
            <span className="level-bar">
              <i style={{ transform: `scaleX(${Math.max(0.02, lv.progress)})` }} />
            </span>
            <span className="muted small">
              Faltan {lv.next - lv.points} para {LEVELS[lv.level].name}
            </span>
          </>
        ) : (
          <span className="muted small">¡Llegaste a lo más alto: Chinchón!</span>
        )}
        {onOpenLevels && <span className="muted small">Tocá para ver todos los niveles</span>}
      </span>
      {onOpenLevels && (
        <span className="level-more-arrow" aria-hidden="true">
          ›
        </span>
      )}
    </Tag>
  )
}
