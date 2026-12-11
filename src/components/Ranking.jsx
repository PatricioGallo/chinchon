import { useEffect, useState } from 'react'
import * as api from '@api'
import { displayName } from '../api/shared.js'
import Avatar from './Avatar.jsx'
import Icon, { Medal } from './Icon.jsx'
import Card from './Card.jsx'
import { LevelBadge, LevelProgress, LevelList, LevelsIntro, LevelsSheet } from './Level.jsx'
import { levelOf } from '../server/levels.js'
import { useServerResult } from './Coins.jsx'
import { cached, remember } from '../cache.js'

/** Props para que una fila abra el perfil de ese jugador. */
export function openProps(onOpen, userId) {
  if (!onOpen || !userId) return {}
  return {
    role: 'button',
    tabIndex: 0,
    onClick: () => onOpen(userId),
    onKeyDown: (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onOpen(userId)),
  }
}

/** Ranking de chinchón (histórico): global o entre amigos, y la lista de niveles. */
export default function Ranking({ profile, onBack, onOpenPlayer, initialTab = 'global' }) {
  const [tab, setTab] = useState(initialTab)
  const scope = tab === 'friends' ? 'friends' : 'global'
  const [rows, setRows] = useState(() => cached(`ranking.${scope}`) ?? null)
  const [error, setError] = useState('')
  const [showRules, setShowRules] = useState(false)

  useEffect(() => {
    let alive = true
    setRows(cached(`ranking.${scope}`) ?? null) // lo último que se vio, mientras llega lo nuevo
    setError('')
    api
      .chinchonRanking(scope, 'all')
      .then((r) => alive && setRows(remember(`ranking.${scope}`, r)))
      .catch((e) => alive && !cached(`ranking.${scope}`) && setError(e.message))
    return () => {
      alive = false
    }
  }, [scope])

  const top = rows?.filter((r) => r.pos <= 50) ?? []
  const mine = rows?.find((r) => r.user_id === profile.id)
  const mineOutside = mine && !top.includes(mine)
  const pct = (r) => (r.played ? Math.round((100 * r.wins) / r.played) : 0)

  const Row = ({ r }) => (
    <li
      className={`rank-row tap-row ${r.user_id === profile.id ? 'is-me' : ''} ${r.pos <= 3 ? `is-top${r.pos}` : ''}`}
      {...openProps(onOpenPlayer, r.user_id)}
    >
      <span className="rank-pos">{r.pos <= 3 ? <Medal place={Number(r.pos)} /> : r.pos}</span>
      <Avatar profile={r} size={38} />
      <span className="person-text">
        <b>{r.user_id === profile.id ? 'Vos' : displayName(r)}</b>
        <span className="muted">
          {r.wins} {Number(r.wins) === 1 ? 'ganada' : 'ganadas'} de {r.played} · {pct(r)}%
        </span>
        <LevelBadge points={r.points} />
      </span>
      <span className="rank-points">
        {r.points}
        <small>pts</small>
      </span>
    </li>
  )

  return (
    <main className="ranking">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <h2 className="page-title">Ranking</h2>

      <div className="segmented segmented-3" role="tablist" aria-label="Ranking o niveles">
        <button role="tab" aria-selected={tab === 'global'} onClick={() => setTab('global')}>
          Global
        </button>
        <button role="tab" aria-selected={tab === 'friends'} onClick={() => setTab('friends')}>
          Amigos
        </button>
        <button role="tab" aria-selected={tab === 'levels'} onClick={() => setTab('levels')}>
          Niveles
        </button>
      </div>

      {tab === 'levels' ? (
        <section className="panel">
          <LevelsIntro />
          <LevelList points={mine ? Number(mine.points) : 0} />
        </section>
      ) : (
      <section className="panel">
        {error ? (
          <p className="form-error">{error}</p>
        ) : !rows ? (
          <p className="muted">Cargando…</p>
        ) : top.length === 0 ? (
          <p className="muted">
            {scope === 'friends'
              ? 'Todavía no tenés amigos agregados.'
              : 'Todavía nadie sumó puntos. Ganá una partida online y estrená el ranking.'}
          </p>
        ) : (
          <ul className="people rank-list">
            {top.map((r) => (
              <Row key={r.user_id} r={r} />
            ))}
            {mineOutside && (
              <>
                <li className="rank-gap" aria-hidden="true">
                  ⋯
                </li>
                <Row r={mine} />
              </>
            )}
          </ul>
        )}
        {rows && !mine && scope === 'global' && (
          <p className="muted small">Todavía no estás en el ranking: jugá una partida online contra otra persona.</p>
        )}
      </section>
      )}

      <button className="rank-rules-toggle" onClick={() => setShowRules((v) => !v)} aria-expanded={showRules}>
        ¿Cómo se suman puntos y niveles? {showRules ? '▴' : '▾'}
      </button>
      {showRules && (
        <section className="panel rank-rules">
          <ul>
            <li>
              <b>Ganar:</b> 10 puntos por cada rival que le ganaste (de a 2: 10, de a 3: 20…).
            </li>
            <li>
              <b>Ganar con chinchón:</b> +10.
            </li>
            <li>
              <b>Ganar sin reengancharte:</b> +5.
            </li>
            <li>
              <b>Terminar la partida aunque pierdas:</b> 1 punto. Abandonar: 0.
            </li>
          </ul>
          <p className="muted small">
            Cuentan solo las partidas online contra personas (no contra la compu). Contra un mismo rival suman como mucho 3
            victorias por día.
          </p>
          <p className="muted small">
            Con los puntos vas subiendo de nivel: mirá la pestaña <b>Niveles</b> para ver los 12 y cuántos puntos pide cada uno.
          </p>
        </section>
      )}
    </main>
  )
}

/** Ranking en el inicio: mi puesto y los cinco primeros. */
export function HomeRanking({ profile, refresh, onOpen, onOpenPlayer }) {
  const [rows, setRows] = useState(() => cached('ranking.global') ?? null)
  const [levelsOpen, setLevelsOpen] = useState(false)
  useEffect(() => {
    let alive = true
    api
      .chinchonRanking('global', 'all')
      .then((r) => alive && setRows(remember('ranking.global', r)))
      .catch(() => alive && setRows((r) => r ?? []))
    return () => {
      alive = false
    }
  }, [profile.id, refresh])

  const top = rows?.filter((r) => r.pos <= 5) ?? []
  const me = rows?.find((r) => r.user_id === profile.id)
  const lv = levelOf(me ? Number(me.points) : 0)
  const Row = ({ r }) => (
    <li className={`rank-row tap-row ${r.user_id === profile.id ? 'is-me' : ''}`} {...openProps(onOpenPlayer, r.user_id)}>
      <span className="rank-pos">{r.pos <= 3 ? <Medal place={Number(r.pos)} /> : r.pos}</span>
      <Avatar profile={r} size={32} />
      <span className="person-text">
        <b>{r.user_id === profile.id ? 'Vos' : displayName(r)}</b>
      </span>
      <LevelBadge points={r.points} showName={false} />
      <span className="rank-points">
        {r.points}
        <small>pts</small>
      </span>
    </li>
  )
  return (
    <section className="home-ranking">
      <button className="home-ranking-me" onClick={onOpen}>
        <Card id={lv.card} size="lvl-lg" className="level-card" />
        <span className="person-text">
          <span className="muted small">Nivel {lv.level} de 12</span>
          <b className="level-name">{lv.name}</b>
          <span className="level-points">
            {me ? `${me.points} puntos · ${me.wins} ${Number(me.wins) === 1 ? 'ganada' : 'ganadas'} de ${me.played}` : 'Ganá online para sumar'}
          </span>
          <LevelProgress points={me ? Number(me.points) : 0} />
        </span>
        <span className="world-rank">
          <span className="muted small">Puesto</span>
          <b>{me ? `#${me.pos}` : '—'}</b>
        </span>
      </button>
      <h2 className="home-rank-title">
        <Icon name="globe" size={20} strokeWidth={2} /> Ranking
      </h2>
      {rows === null ? (
        <p className="muted small">Cargando…</p>
      ) : top.length === 0 ? (
        <p className="muted small">Todavía nadie sumó puntos. ¡Ganá una partida online y estrená el ranking!</p>
      ) : (
        <ol className="people rank-list home-rank-list">
          {top.map((r) => (
            <Row key={r.user_id} r={r} />
          ))}
          {me && me.pos > 5 && <Row r={me} />}
        </ol>
      )}
      <div className="home-rank-actions">
        <button className="btn btn-ghost btn-small" onClick={onOpen}>
          Ver ranking
        </button>
        <button className="btn btn-ghost btn-small" onClick={() => setLevelsOpen(true)}>
          Ver los niveles
        </button>
      </div>
      {levelsOpen && <LevelsSheet points={me ? Number(me.points) : 0} onClose={() => setLevelsOpen(false)} />}
    </section>
  )
}

/** Puntos de ranking que dio una partida online, y el nivel con el que quedaste (los busca hasta que el servidor los anota). */
export function RatingResult({ roomId, userId }) {
  const change = useServerResult(() => api.matchPoints(roomId, userId), [roomId, userId])
  if (change === undefined) return <p className="muted small">Calculando puntos…</p>
  if (!change) return <p className="muted small">Esta partida no sumó puntos para el ranking.</p>
  const lv = levelOf(change.points_after)
  const before = levelOf(change.points_after - change.points)
  return (
    <div className="rating-result">
      <b className={change.points > 0 ? 'good' : ''}>
        {change.points > 0 ? '+' : ''}
        {change.points} {change.points === 1 ? 'punto' : 'puntos'}
      </b>
      <span className="level-badge">
        <Card id={lv.card} size="lvl" />
        <span>
          {lv.level > before.level ? '¡Subiste de nivel: ' : 'Nivel: '}
          {lv.name}
          {lv.level > before.level ? '!' : ''} · {change.points_after} pts
        </span>
      </span>
    </div>
  )
}
