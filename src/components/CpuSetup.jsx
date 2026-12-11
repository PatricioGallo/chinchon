import { useState } from 'react'
import { LIMITS } from '../engine/game.js'
import { LOCAL_NAMES } from '../useLocalMatch.js'
import Icon from './Icon.jsx'
import Rules from './Rules.jsx'

const MODE_KEY = 'chinchon.cpuMode'
const MODES = [
  ['jugar', 'robot', 'Jugar'],
  ['aprender', 'book', 'Aprender'],
]
const readMode = () => {
  try {
    const m = localStorage.getItem(MODE_KEY)
    return MODES.some(([id]) => id === m) ? m : 'jugar'
  } catch {
    return 'jugar'
  }
}

const others = (n) =>
  LOCAL_NAMES.slice(1, n)
    .join(', ')
    .replace(/, ([^,]*)$/, ' y $1')

/** Contra la máquina: seguir la partida guardada o armar una nueva. */
export default function CpuSetup({ saved, players: initialPlayers, limit: initialLimit, onResume, onStart, onBack }) {
  const [players, setPlayers] = useState(initialPlayers)
  const [limit, setLimit] = useState(initialLimit)
  const [mode, setModeState] = useState(readMode)
  const setMode = (m) => {
    setModeState(m)
    try {
      localStorage.setItem(MODE_KEY, m)
    } catch {
      /* sin storage */
    }
  }
  return (
    <main className="cpu-setup">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <h2 className="page-title">Contra la máquina</h2>

      {saved && (
        <button className="room-row" onClick={onResume}>
          <span>
            Seguir partida{' '}
            <span className="muted">
              vas con {saved.scores[0]} · {saved.players === 2 ? 'mano a mano' : `de a ${saved.players}`}
            </span>
          </span>
          <span className="tag tag-gold">Seguir</span>
        </button>
      )}

      <nav className="settings-tabs cpu-tabs" role="tablist" aria-label="Jugar o aprender">
        {MODES.map(([id, icon, label]) => (
          <button key={id} role="tab" aria-selected={mode === id} onClick={() => setMode(id)}>
            <Icon name={icon} size={22} strokeWidth={1.9} />
            {label}
          </button>
        ))}
      </nav>

      {mode === 'aprender' ? (
        <>
          <Rules />
          <button className="btn btn-primary" onClick={() => setMode('jugar')}>
            <Icon name="robot" size={22} strokeWidth={1.9} /> ¡A practicar contra la máquina!
          </button>
        </>
      ) : (
        <>
        <section className="panel">
          <p className="field-label">¿Cuántos juegan? (vos y la máquina)</p>
          <div className="segmented segmented-6" role="tablist">
            {[2, 3, 4, 5, 6].map((k) => (
              <button key={k} role="tab" aria-selected={players === k} onClick={() => setPlayers(k)}>
                {k}
              </button>
            ))}
          </div>
          <p className="field-label">¿Hasta cuántos puntos?</p>
          <div className="segmented segmented-4" role="tablist">
            {LIMITS.map((k) => (
              <button key={k} role="tab" aria-selected={limit === k} onClick={() => setLimit(k)}>
                {k}
              </button>
            ))}
          </div>
          <p className="muted small">
            {players === 2 ? 'Mano a mano contra la máquina' : `Vos contra ${others(players)}`}, a {limit} puntos.
          </p>
        </section>

        <button className="btn btn-primary" onClick={() => onStart(players, limit)}>
          <Icon name="robot" size={22} strokeWidth={1.9} /> {saved ? 'Empezar otra partida' : 'Jugar'}
        </button>
        {saved && <p className="muted small center">Si empezás otra, la partida guardada se pierde.</p>}
        <p className="muted small center">Contra la máquina no se suman puntos para el ranking.</p>
        </>
      )}
    </main>
  )
}
