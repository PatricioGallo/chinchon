import { useState } from 'react'
import { roomTitle } from '../roomText.js'

/** Online: tus partidas, crear una nueva, amigos y entrar con código. */
export default function OnlineHome({ friends, rooms, onNew, onFriends, onOpenRoom, onJoinCode, onRanking, onBack }) {
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState('')
  const invited = (r) => r.status === 'waiting' && r.seats[r.mySeat]?.type === 'user' && !r.seats[r.mySeat].joined
  const active = rooms.filter((r) => !invited(r) && ['waiting', 'playing'].includes(r.status))
  const finished = rooms.filter((r) => r.status === 'finished').slice(0, 3)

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
                  {roomTitle(r.players, r.limit)}{' '}
                  <span className="muted">
                    {r.status === 'waiting'
                      ? `esperando jugadores (${r.code})`
                      : `vas con ${r.match?.scores[r.mySeat] ?? 0}${r.match?.hand?.turn === r.mySeat && !r.match?.hand?.finished ? ' · te toca' : ''}`}
                  </span>
                </span>
                <span className="tag tag-gold">{r.status === 'waiting' ? 'Sala' : 'Seguir'}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="lobby-actions">
        <button className="btn btn-primary" onClick={onNew}>
          Nueva partida
        </button>
        <button className="btn" onClick={onRanking}>
          Ranking
        </button>
      </div>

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
            placeholder="Código de sala"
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

      <p className="muted small center">
        Las partidas online contra personas suman puntos para el ranking. Invitá amigos o pasales el código de la sala.
      </p>
    </main>
  )
}
