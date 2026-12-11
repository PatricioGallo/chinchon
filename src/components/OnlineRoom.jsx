import { useEffect, useRef, useState } from 'react'
import * as api from '@api'
import { legalActions, nextActive } from '../engine/game.js'
import { TURN_MS } from '../server/rooms.js'
import { displayName } from '../api/shared.js'
import { CPU_NAMES, roomTitle } from '../roomText.js'
import Table from './Table.jsx'
import Avatar from './Avatar.jsx'
import { LevelBadge } from './Level.jsx'
import { openProps, RatingResult } from './Ranking.jsx'
import { OnlineCoinResult } from './Coins.jsx'
import { roomLooks } from '../collection.js'

/** Sala online: espera de jugadores y mesa. `room` es mi vista (llega en tiempo real). */
export default function OnlineRoom({ room, profile, people, onBack, onView, onOpenPlayer }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [bubbles, setBubbles] = useState({})
  const seen = useRef(null)
  const [optimistic, setOptimistic] = useState(null) // jugada propia mostrada antes de que conteste el servidor
  const [deadline, setDeadline] = useState(null)
  const isPublic = room.visibility === 'public'

  // Nivel de cada uno (en las públicas, para saber con quién se juega)
  const [levels, setLevels] = useState({})
  const seatIds = room.seats.filter((s) => s.type === 'user').map((s) => s.userId).sort().join(',')
  useEffect(() => {
    if (!isPublic || !seatIds) return
    api
      .pointsByIds(seatIds.split(','))
      .then((r) => setLevels(Object.fromEntries(seatIds.split(',').map((id) => [id, r[id]?.points ?? 0]))))
      .catch(() => {})
  }, [seatIds, isPublic])

  // Cada vez que cambia la partida arranca el tiempo de la jugada siguiente
  useEffect(() => {
    setOptimistic(null)
    setDeadline(room.status === 'playing' ? Date.now() + TURN_MS : null)
  }, [room.version, room.status])

  // Por si se pierde un aviso en tiempo real: cada 4 segundos se fija si hay algo nuevo
  useEffect(() => {
    if (room.status !== 'playing' && room.status !== 'waiting') return
    const id = setInterval(() => {
      api
        .getRoomView(room.id, profile.id)
        .then((v) => v && v.version > room.version && onView(v))
        .catch(() => {})
    }, 4000)
    return () => clearInterval(id)
  }, [room.id, room.version, room.status, profile.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const expire = () => {
    // Se acabó el tiempo: le pedimos al servidor que juegue la compu por quien no jugó
    api
      .timeoutRoom(room.id)
      .then((v) => onView(v))
      .catch(() => setDeadline(Date.now() + 2500)) // si el otro ya lo pidió, o todavía hay unos segundos, reintenta
  }

  const names = room.seats.map((s, i) => {
    if (i === room.mySeat) return 'Vos'
    if (s.type === 'cpu') return CPU_NAMES[i]
    if (s.type === 'open') return 'Lugar libre'
    const p = people[s.userId]
    return p ? p.first_name || p.username : 'Jugador'
  })

  // Globitos: cuando alguien corta o se le acaba el tiempo
  const log = room.match?.log ?? []
  const moves = room.match?.moves ?? 0
  useEffect(() => {
    const prev = seen.current
    seen.current = moves
    if (prev === null || moves <= prev) return // al abrir la sala no repetimos lo viejo
    const fresh = log.slice(-Math.min(moves - prev, log.length)).filter((e) => ['cut', 'timeout', 'sit'].includes(e.t))
    for (const e of fresh) {
      if (e.seat === room.mySeat) continue
      const text = e.t === 'cut' ? '¡Corto!' : e.t === 'sit' ? '¡Se sentó!' : 'Se le acabó el tiempo'
      const id = Math.random()
      setBubbles((b) => ({ ...b, [e.seat]: { text, id } }))
      setTimeout(() => setBubbles((b) => (b[e.seat]?.id === id ? { ...b, [e.seat]: undefined } : b)), 2200)
    }
  }, [moves]) // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setOptimistic(null)
      setError(e.message)
      setTimeout(() => setError(''), 3500)
    } finally {
      setBusy(false)
    }
  }

  // ----- Sala de espera -----
  if (room.status === 'waiting') {
    const isHost = room.hostId === profile.id
    const mine = room.seats[room.mySeat]
    const invitedNotJoined = mine?.type === 'user' && !mine.joined
    const sitting = room.seats.filter((s) => s.type === 'user' && s.joined).length
    const leave = () => run(async () => (await api.leaveRoom(room.id), onBack()))
    return (
      <main className="lobby">
        <button className="back" onClick={onBack}>
          ‹ Volver
        </button>
        <h2 className="page-title">{roomTitle(room.players, room.limit)}</h2>
        {isPublic ? (
          <p className="muted">Mesa pública: aparece en la lista de mesas abiertas.</p>
        ) : (
          <p className="code-line">
            Código de la sala: <b className="code">{room.code}</b>
          </p>
        )}
        <ul className="lobby-seats">
          {room.seats.map((s, i) => (
            <li
              key={i}
              className={`lobby-seat ${s.type === 'user' && i !== room.mySeat ? 'tap-row' : ''}`}
              {...(s.type === 'user' && i !== room.mySeat ? openProps(onOpenPlayer, s.userId) : {})}
            >
              <Avatar profile={s.type === 'user' ? people[s.userId] : { username: s.type === 'cpu' ? CPU_NAMES[i] : '?' }} size={38} />
              <span className="person-text">
                <b>{i === room.mySeat ? 'Vos' : s.type === 'cpu' ? CPU_NAMES[i] : s.type === 'open' ? 'Lugar libre' : displayName(people[s.userId])}</b>
                {isPublic && s.type === 'user' ? (
                  <LevelBadge points={levels[s.userId] ?? 0} />
                ) : (
                  <span className="muted">{s.type === 'cpu' ? 'La compu' : s.userId === room.hostId ? 'Anfitrión' : ''}</span>
                )}
              </span>
              <span className={`tag ${s.type === 'cpu' || s.joined ? 'tag-ok' : ''}`}>
                {s.type === 'cpu' ? 'Lista' : s.type === 'open' ? (isPublic ? 'Libre' : 'Con el código') : s.joined ? 'Adentro' : 'Invitado'}
              </span>
            </li>
          ))}
        </ul>
        {error && <p className="form-error">{error}</p>}
        {invitedNotJoined ? (
          <div className="sheet-actions">
            <button className="btn btn-primary" disabled={busy} onClick={() => run(() => api.joinRoom({ roomId: room.id }))}>
              Entrar a jugar
            </button>
            <button className="btn btn-ghost" disabled={busy} onClick={() => run(async () => (await api.declineRoom(room.id), onBack()))}>
              No puedo
            </button>
          </div>
        ) : isPublic ? (
          <>
            <p className="muted">
              {sitting < 2
                ? 'Esperando que se siente alguien más. Con dos ya se puede arrancar.'
                : isHost
                  ? 'Ya pueden jugar. Arrancá cuando quieras: los que lleguen después se suman en la mano siguiente.'
                  : 'Esperando que el anfitrión arranque. Si se llena, arranca sola.'}
            </p>
            {isHost && (
              <button className="btn btn-primary" disabled={busy || sitting < 2} onClick={() => run(() => api.startRoom(room.id))}>
                Arrancar con {sitting}
              </button>
            )}
            <button className="btn btn-ghost" disabled={busy} onClick={leave}>
              Levantarme
            </button>
          </>
        ) : (
          <>
            <p className="muted">Esperando a que entren todos. La partida arranca sola cuando estén.</p>
            {isHost && (
              <button className="btn btn-ghost" disabled={busy} onClick={() => run(() => api.startRoom(room.id))}>
                Arrancar ya, la compu completa
              </button>
            )}
            <button className="btn btn-ghost" disabled={busy} onClick={leave}>
              {isHost ? 'Cancelar la mesa' : 'Salir'}
            </button>
          </>
        )}
      </main>
    )
  }

  if (room.mySeat === -1) {
    return (
      <main className="lobby">
        <h2 className="page-title">Ya no estás en esta mesa</h2>
        <p className="muted">Te levantaron de la mesa por no jugar varias veces seguidas.</p>
        <button className="btn btn-primary" onClick={() => (api.dismissRoom(room.id), onBack())}>
          Volver
        </button>
      </main>
    )
  }

  if (room.status === 'cancelled') {
    return (
      <main className="lobby">
        <h2 className="page-title">Partida cancelada</h2>
        <p className="muted">{room.leftBy && room.leftBy !== profile.id ? 'El anfitrión canceló la mesa.' : 'Se fueron todos de la partida.'}</p>
        <button className="btn btn-primary" onClick={() => (api.dismissRoom(room.id), onBack())}>
          Volver al inicio
        </button>
      </main>
    )
  }

  const match = optimistic?.version === room.version ? optimistic.match : room.match
  // La mesa y la baraja son las de quien creó la sala
  const looks = roomLooks(room.hostId === profile.id ? profile : people[room.hostId], room.id)
  const actions = busy || optimistic ? [] : legalActions(match, room.mySeat)
  const send = (a) => {
    // Tirar y levantar del pozo se muestran al instante; el servidor confirma enseguida
    const guess = predict(room.match, room.mySeat, a)
    if (guess) setOptimistic({ version: room.version, match: guess })
    run(async () => onView(await api.actRoom(room.id, a)))
  }
  return (
    <>
      {error && <p className="form-error floating">{error}</p>}
      <Table
        view={match}
        me={room.mySeat}
        actions={actions}
        names={names}
        bubbles={bubbles}
        onAct={send}
        pendingDraw={!!match.hand?.pendingDraw}
        onNextHand={() => run(() => api.actRoom(room.id, { type: 'next' }).then(onView).catch(() => {}))}
        timer={{ deadline, total: TURN_MS, onExpire: expire }}
        onRestart={null}
        mesa={looks.mesa}
        deck={looks.deck}
        overExtra={
          match.winner !== null && room.mySeat !== -1 ? (
            <>
              <RatingResult roomId={room.id} userId={profile.id} />
              {isPublic && <OnlineCoinResult roomId={room.id} userId={profile.id} />}
            </>
          ) : null
        }
        onQuit={() => (room.status === 'finished' ? (api.dismissRoom(room.id), onBack()) : onBack())}
        leaveLabel={isPublic ? 'Levantarme' : 'Abandonar'}
        onLeave={room.status === 'playing' ? () => run(async () => (await api.actRoom(room.id, { type: 'leave' }), api.dismissRoom(room.id), onBack())) : null}
        onBack={onBack}
      />
    </>
  )
}

/** Mi jugada aplicada a mi vista, para mostrarla antes de que conteste el servidor. */
function predict(view, seat, a) {
  const v = JSON.parse(JSON.stringify(view))
  const h = v.hand
  if (a.type === 'discard') {
    h.mine = h.mine.filter((c) => c !== a.card)
    h.counts[seat] = h.mine.length
    h.discardTop = a.card
    h.discardCount++
    h.phase = 'draw'
    h.drawnFromDiscard = null
    h.turn = nextActive(v, seat)
    v.log = [...v.log, { t: 'discard', seat, card: a.card }]
    return v
  }
  if (a.type === 'draw' && a.from === 'deck') {
    // La carta todavía no la sabemos: se muestra boca abajo hasta que llega
    h.deckCount = Math.max(0, h.deckCount - 1)
    h.pendingDraw = true
    return v
  }
  if (a.type === 'draw' && a.from === 'discard' && h.discardTop) {
    h.mine = [...h.mine, h.discardTop]
    h.counts[seat] = h.mine.length
    h.drawnFromDiscard = h.discardTop
    h.discardTop = null
    h.discardCount--
    h.phase = 'discard'
    return v
  }
  return null
}
