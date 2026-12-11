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

const NEAR_LEVELS = 2 // "Para vos": hasta 2 niveles de diferencia con el tuyo
const SHOW_NEAR = 8 // cuántas se ven de cada sección antes de "Ver más"
const SHOW_OTHERS = 5
const FILTER_KEY = 'chinchon.lobbyFilter'
/** Filtro por cantidad de jugadores: 0 = todas; 5 = de 5 o 6. */
export const TABLE_FILTERS = [
  [0, 'Todas'],
  [2, 'De 2'],
  [3, 'De 3'],
  [4, 'De 4'],
  [5, 'De 5 o 6'],
]
const readFilter = () => {
  try {
    const v = Number(localStorage.getItem(FILTER_KEY))
    return TABLE_FILTERS.some(([f]) => f === v) ? v : 0
  } catch {
    return 0
  }
}
const matchesFilter = (t, f) => !f || (f === 5 ? t.players >= 5 : t.players === f)

/**
 * Mesas públicas ordenadas como en el Trucazo:
 * con lugar → "Para vos" (cerca de tu nivel) y "Otras mesas"; las llenas, aparte en "En juego".
 * Entre parecidas, primero las que esperan gente y las más llenas (arrancan antes).
 */
export function sortTables(tables, { myId, myPoints = 0, mine = [], points = {}, filter = 0 }) {
  const myLevel = levelOf(myPoints).level
  const gap = (t) => Math.abs(avgLevel(t, points) - myLevel)
  const visible = (tables ?? []).filter(
    (t) => !t.seats.some((s) => s?.userId === myId) && !mine.includes(t.room_id) && matchesFilter(t, filter)
  )
  const free = visible
    .filter((t) => t.taken < t.players)
    .sort(
      (a, b) =>
        Math.round(gap(a)) - Math.round(gap(b)) ||
        (a.status === 'waiting' ? 0 : 1) - (b.status === 'waiting' ? 0 : 1) ||
        b.taken / b.players - a.taken / a.players
    )
  return {
    free,
    near: free.filter((t) => gap(t) <= NEAR_LEVELS),
    others: free.filter((t) => gap(t) > NEAR_LEVELS),
    busy: visible.filter((t) => t.taken >= t.players),
  }
}

/** Mesas abiertas: filtro, "Para vos", "Otras mesas" y las llenas en "En juego". */
export function OpenTablesList({ lobby, myId, myPoints = 0, mine = [], onPeek }) {
  const [filter, setFilterState] = useState(readFilter)
  const setFilter = (v) => {
    setFilterState(v)
    try {
      localStorage.setItem(FILTER_KEY, String(v))
    } catch {
      /* sin storage */
    }
  }
  const [more, setMore] = useState({ near: 0, others: 0 })
  const { tables, people, points } = lobby
  const { free, near, others, busy } = sortTables(tables, { myId, myPoints, mine, points, filter })
  const row = (t) => <TableRow key={t.room_id} t={t} host={people[t.host_id]} points={points} onPeek={onPeek} />
  return (
    <>
      <div className="segmented segmented-filters" role="tablist" aria-label="Cantidad de jugadores">
        {TABLE_FILTERS.map(([v, text]) => (
          <button key={v} role="tab" aria-selected={filter === v} onClick={() => setFilter(v)}>
            {text}
          </button>
        ))}
      </div>
      {tables === null ? (
        <p className="muted small">Buscando mesas…</p>
      ) : free.length === 0 ? (
        <p className="muted small">No hay mesas con lugar ahora. ¡Abrí una y esperá que se sumen!</p>
      ) : (
        <>
          {near.length > 0 && (
            <TableSection
              title="Para vos"
              hint="cerca de tu nivel"
              list={near}
              limit={SHOW_NEAR + more.near}
              onMore={() => setMore((m) => ({ ...m, near: m.near + 10 }))}
              row={row}
            />
          )}
          {others.length > 0 && (
            <TableSection
              title={near.length ? 'Otras mesas' : 'Mesas'}
              list={others}
              limit={SHOW_OTHERS + more.others}
              onMore={() => setMore((m) => ({ ...m, others: m.others + 10 }))}
              row={row}
            />
          )}
        </>
      )}
      {busy.length > 0 && (
        <details className="busy-tables">
          <summary>En juego ({busy.length})</summary>
          <div className="room-list">{busy.slice(0, 10).map(row)}</div>
        </details>
      )}
    </>
  )
}

/** Una sección de la lista de mesas, con tope y "Ver más". */
function TableSection({ title, hint, list, limit, onMore, row }) {
  return (
    <div className="table-section">
      <h3>
        {title}
        {hint && <span className="muted small"> · {hint}</span>}
      </h3>
      <div className="room-list">{list.slice(0, limit).map(row)}</div>
      {list.length > limit && (
        <button className="btn btn-ghost btn-small" onClick={onMore}>
          Ver más ({list.length - limit})
        </button>
      )}
    </div>
  )
}

/** Una mesa: anfitrión, su nivel, cómo se juega y cuántos hay sentados. Tocándola se ve quién está. */
function TableRow({ t, host, points, onPeek }) {
  const full = t.taken >= t.players
  const playing = t.status === 'playing'
  return (
    <button className={`room-row table-row ${full ? 'is-busy' : ''}`} onClick={() => onPeek(t.room_id)}>
      <Avatar profile={host ?? { username: '?' }} size={38} />
      <span className="person-text">
        <b>{host ? displayName(host) : 'Jugador'}</b>
        <span className="muted">
          {tableTitle(t)}
          {playing ? ` · mano ${t.hand_no}` : ''}
        </span>
        <LevelBadge points={points[t.host_id] ?? 0} />
      </span>
      <span className="table-row-side">
        <span className={`tag ${playing ? 'tag-playing' : 'tag-gold'}`}>{full ? 'Llena' : playing ? 'En juego' : 'Esperando'}</span>
        <span className="muted small">
          {t.taken}/{t.players}
        </span>
      </span>
    </button>
  )
}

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
