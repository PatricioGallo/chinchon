import { useState } from 'react'
import { roomTitle } from '../roomText.js'
import { OpenTablesList, sortTables } from './OpenTables.jsx'

/** Online: tus partidas, mesas abiertas, crear una mesa, amigos y entrar con código. */
export default function OnlineHome({ friends, rooms, lobby, profile, myPoints, onNew, onFriends, onOpenRoom, onJoinCode, onJoinTable, onPeek, onBack }) {
  const [code, setCode] = useState('')
  const [joining, setJoining] = useState(false)
  const [joinError, setJoinError] = useState('')
  const [codeError, setCodeError] = useState('')
  const invited = (r) => r.status === 'waiting' && r.seats[r.mySeat]?.type === 'user' && !r.seats[r.mySeat].joined
  const active = rooms.filter((r) => !invited(r) && ['waiting', 'playing'].includes(r.status) && r.mySeat !== -1)
  const finished = rooms.filter((r) => r.status === 'finished' && r.match).slice(0, 3)
  const mineIds = rooms.map((r) => r.id)
  // Jugar ya: la mejor mesa con lugar (cerca de tu nivel, que arranque antes); si no hay, armás una
  const playNow = async () => {
    const best = sortTables(lobby.tables, { myId: profile.id, myPoints, mine: mineIds, points: lobby.points }).free[0]
    if (!best) return onNew()
    setJoining(true)
    setJoinError('')
    try {
      await onJoinTable(best.room_id)
    } catch (e) {
      setJoinError(e.message)
      setJoining(false)
    }
  }
  const status = (r) => {
    if (r.status === 'waiting') return r.visibility === 'public' ? 'mesa pública, esperando gente' : `esperando jugadores (${r.code})`
    const m = r.match
    if (m?.joining?.[r.mySeat]) return 'entrás la mano que viene'
    return `vas con ${m?.scores[r.mySeat] ?? 0}${m?.hand?.turn === r.mySeat && !m?.hand?.finished ? ' · te toca' : ''}`
  }

  return (
    <main className="online-home">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <h2 className="page-title">Online</h2>

      {active.length > 0 && (
        <section className="block">
          <h2>Tus partidas</h2>
          <div className="room-list">
            {active.map((r) => (
              <button key={r.id} className="room-row" onClick={() => onOpenRoom(r.id)}>
                <span>
                  {roomTitle(r.players, r.limit)} <span className="muted">{status(r)}</span>
                </span>
                <span className="tag tag-gold">{r.status === 'waiting' ? 'Sala' : 'Seguir'}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Siempre a mano, aunque haya muchas mesas */}
      <div className="lobby-actions">
        <button className="btn btn-primary" disabled={joining} onClick={playNow}>
          {joining ? 'Entrando…' : 'Jugar ya'}
        </button>
        <button className="btn" onClick={onNew}>
          Crear mesa
        </button>
      </div>
      {joinError && <p className="form-error">{joinError}</p>}

      <section className="block">
        <button className="mode mode-friends" onClick={onFriends}>
          <span className="mode-title">
            Amigos{friends.incoming.length > 0 && <span className="badge">{friends.incoming.length}</span>}
          </span>
          <span className="mode-sub">
            {friends.friends.length ? `${friends.friends.length} agregados` : 'Buscá y agregá jugadores'}
          </span>
        </button>
        <form
          className="code-join"
          onSubmit={async (e) => {
            e.preventDefault()
            setCodeError('')
            try {
              await onJoinCode(code.trim())
            } catch (err) {
              setCodeError(err.message)
            }
          }}
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Código de mesa privada"
            maxLength={5}
            autoCapitalize="characters"
            autoCorrect="off"
          />
          <button className="btn btn-ghost" disabled={code.trim().length < 5}>
            Unirme
          </button>
        </form>
        {codeError && <p className="form-error">{codeError}</p>}
        {finished.length > 0 && (
          <p className="muted small">
            Últimas: {finished.map((r) => (r.match.winner === r.mySeat ? 'ganaste' : 'perdiste')).join(', ')}
          </p>
        )}
      </section>

      <section className="block">
        <h2>Mesas abiertas</h2>
        <OpenTablesList lobby={lobby} myId={profile.id} myPoints={myPoints} mine={mineIds} onPeek={onPeek} />
      </section>

      <p className="muted small center">
        Las partidas online contra personas suman puntos para el ranking. En las mesas públicas te podés sentar aunque la
        partida ya haya empezado: entrás con los puntos del que más tiene.
      </p>
    </main>
  )
}
