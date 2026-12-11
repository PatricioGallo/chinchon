import { useEffect, useState } from 'react'
import * as api from '@api'
import { displayName } from '../api/shared.js'
import { levelOf } from '../server/levels.js'
import Avatar from './Avatar.jsx'
import { openProps } from './Ranking.jsx'
import { LevelBadge } from './Level.jsx'

/** Mesas públicas en tiempo real, con las fotos, nombres y puntos de ranking de quienes están sentados. */
export function useOpenTables(enabled) {
  const [tables, setTables] = useState(null)
  const [people, setPeople] = useState({})
  const [points, setPoints] = useState({})

  useEffect(() => {
    if (!enabled) return
    let alive = true
    const load = () =>
      api
        .openTables()
        .then((t) => alive && setTables(t))
        .catch(() => alive && setTables((x) => x ?? []))
    load()
    const unsub = api.subscribeLobby(load)
    const t = setInterval(load, 30000)
    return () => {
      alive = false
      unsub()
      clearInterval(t)
    }
  }, [enabled])

  const ids = [...new Set((tables ?? []).flatMap((t) => t.seats.filter(Boolean).map((s) => s.userId)))]
  const key = ids.sort().join(',')
  useEffect(() => {
    const missing = ids.filter((id) => !people[id])
    if (!missing.length) return
    api
      .profilesByIds(missing)
      .then((ps) => setPeople((p) => ({ ...p, ...Object.fromEntries(ps.map((x) => [x.id, x])) })))
      .catch(() => {})
    api
      .pointsByIds(missing)
      .then((r) => setPoints((p) => ({ ...p, ...Object.fromEntries(missing.map((id) => [id, r[id]?.points ?? 0])) })))
      .catch(() => {})
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps

  return { tables, people, points }
}

const tableTitle = (t) => `Mesa de ${t.players} · a ${t.limit_pts}`
/** Promedio de nivel de los que están sentados (para ordenar por cercanía al mío). */
const avgLevel = (t, points) => {
  const s = t.seats.filter(Boolean)
  return s.length ? s.reduce((n, x) => n + levelOf(points[x.userId] ?? 0).level, 0) / s.length : 1
}

/** Lista de mesas públicas: primero las que esperan gente, después las que están en juego. */
export function OpenTablesList({ lobby, myId, myPoints = 0, mine = [], onPeek }) {
  const [more, setMore] = useState(false)
  const { tables, people, points } = lobby
  if (tables === null) return <p className="muted small">Buscando mesas…</p>
  const myLevel = levelOf(myPoints).level
  const visible = tables
    .filter((t) => !t.seats.some((s) => s?.userId === myId) && !mine.includes(t.room_id))
    .sort(
      (a, b) =>
        (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) ||
        (a.taken < a.players ? 0 : 1) - (b.taken < b.players ? 0 : 1) ||
        Math.abs(avgLevel(a, points) - myLevel) - Math.abs(avgLevel(b, points) - myLevel)
    )
  if (!visible.length) return <p className="muted small">No hay mesas abiertas ahora. ¡Abrí una y esperá que se sumen!</p>
  const list = more ? visible : visible.slice(0, 8)
  return (
    <>
      <div className="room-list">
        {list.map((t) => {
          const host = people[t.host_id]
          const full = t.taken >= t.players
          return (
            <button key={t.room_id} className="room-row table-row" onClick={() => onPeek(t.room_id)}>
              <Avatar profile={host ?? { username: '?' }} size={38} />
              <span className="person-text">
                <b>{host ? displayName(host) : 'Jugador'}</b>
                <span className="muted">
                  {tableTitle(t)}
                  {t.status === 'playing' ? ` · mano ${t.hand_no}` : ''}
                </span>
                <LevelBadge points={points[t.host_id] ?? 0} />
              </span>
              <span className="table-row-side">
                <span className={`tag ${t.status === 'playing' ? 'tag-playing' : 'tag-gold'}`}>
                  {t.status === 'playing' ? (full ? 'Llena' : 'En juego') : 'Esperando'}
                </span>
                <span className="muted small">
                  {t.taken}/{t.players}
                </span>
              </span>
            </button>
          )
        })}
      </div>
      {visible.length > list.length && (
        <button className="btn btn-ghost btn-small" onClick={() => setMore(true)}>
          Ver más ({visible.length - list.length})
        </button>
      )}
    </>
  )
}

/** Antes de sentarse: quién está en la mesa, cuántos puntos lleva cada uno y con cuántos entrarías. */
export function TablePreview({ lobby, roomId, onJoin, onBack, onOpenPlayer }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const t = lobby.tables?.find((x) => x.room_id === roomId)
  const { people, points } = lobby

  if (lobby.tables === null) return <main className="lobby"><p className="muted">Cargando…</p></main>
  if (!t)
    return (
      <main className="lobby">
        <button className="back" onClick={onBack}>
          ‹ Volver
        </button>
        <h2 className="page-title">La mesa ya no está</h2>
        <p className="muted">Se terminó la partida o se fueron todos. Elegí otra de la lista.</p>
        <button className="btn btn-primary" onClick={onBack}>
          Ver mesas
        </button>
      </main>
    )

  const playing = t.status === 'playing'
  const full = t.taken >= t.players
  const inGame = t.seats.filter((s) => s && !s.out && !s.joining)
  const entry = inGame.length ? Math.max(...inGame.map((s) => s.score)) : 0
  const join = async () => {
    setBusy(true)
    setError('')
    try {
      await onJoin(t.room_id)
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <main className="lobby table-preview">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <h2 className="page-title">{tableTitle(t)}</h2>
      <p className="muted">
        {playing ? `En juego · mano ${t.hand_no}` : 'Esperando jugadores'} · {t.taken} de {t.players} sentados
      </p>
      <ul className="lobby-seats">
        {t.seats.map((s, i) => {
          if (!s)
            return (
              <li key={i} className="lobby-seat is-free">
                <span className="avatar avatar-free" style={{ '--size': '38px' }} aria-hidden="true">
                  +
                </span>
                <span className="person-text">
                  <b>Lugar libre</b>
                </span>
                <span className="tag">Libre</span>
              </li>
            )
          const p = people[s.userId]
          return (
            <li key={i} className={`lobby-seat tap-row ${s.out ? 'is-out' : ''}`} {...openProps(onOpenPlayer, s.userId)}>
              <Avatar profile={p ?? { username: '?' }} size={38} />
              <span className="person-text">
                <b>
                  {p ? displayName(p) : 'Jugador'}
                  {s.userId === t.host_id && <span className="muted small"> · anfitrión</span>}
                </b>
                <LevelBadge points={points[s.userId] ?? 0} />
              </span>
              {playing ? (
                <span className="seat-score">
                  <b>{s.score}</b>
                  <small>{s.out ? 'afuera' : s.joining ? 'entra' : s.reenganche ? 'reenganchado' : 'pts'}</small>
                </span>
              ) : (
                <span className="tag tag-ok">Adentro</span>
              )}
            </li>
          )
        })}
      </ul>
      {error && <p className="form-error">{error}</p>}
      {full ? (
        <p className="muted">La mesa está llena. Si alguien se levanta, se libera el lugar.</p>
      ) : (
        <>
          <p className="muted small">
            {playing
              ? `Si te sentás, entrás en la mano siguiente con ${entry} puntos (los del que más tiene, como en cualquier mesa).`
              : 'Con dos jugadores ya se puede arrancar; el resto se suma cuando quiera.'}
          </p>
          <button className="btn btn-primary" disabled={busy} onClick={join}>
            {busy ? 'Sentándote…' : 'Sentarme a jugar'}
          </button>
        </>
      )}
      <button className="btn btn-ghost" onClick={onBack}>
        Solo miraba
      </button>
    </main>
  )
}
