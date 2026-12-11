// Perfil de un jugador, armado como en el Trucazo: foto, nombre, amigos, bio y redes, nivel con su puesto
// en el ranking, estadísticas y amistad. Las piezas se usan también en tu propio perfil.
import { useEffect, useState } from 'react'
import * as api from '@api'
import { displayName } from '../api/shared.js'
import { profileLinks } from '../profileLinks.js'
import Avatar from './Avatar.jsx'
import Icon from './Icon.jsx'
import { LevelPanel, LevelsSheet } from './Level.jsx'

// Lo último que se mostró de cada jugador: al volver a un perfil aparece al instante y se actualiza por detrás
const cardCache = new Map()
const friendCountCache = new Map()
const profileCache = new Map()

/** Puntos, puesto, ganadas, jugadas y racha de chinchón de un jugador. */
export function usePlayerCard(userId, refresh) {
  const [card, setCard] = useState(() => cardCache.get(userId) ?? null)
  useEffect(() => {
    setCard(cardCache.get(userId) ?? null)
    let alive = true
    api
      .playerCard(userId)
      .then((c) => {
        cardCache.set(userId, c)
        if (alive) setCard(c)
      })
      .catch(() => alive && !cardCache.has(userId) && setCard({ points: 0, wins: 0, played: 0, streak: 0, pos: null, private: false }))
    return () => {
      alive = false
    }
  }, [userId, refresh])
  return card
}

/** Partidas, ganadas, perdidas, efectividad, racha y ranking. */
export function StatsGrid({ card }) {
  if (!card) return <p className="muted small center">Cargando estadísticas…</p>
  if (card.played === null)
    return (
      <section className="stats-grid is-private">
        <p className="muted center">
          <Icon name="lock" size={16} strokeWidth={2.2} /> Perfil privado: sus estadísticas solo las ven sus amigos.
        </p>
      </section>
    )
  const lost = card.played - card.wins
  const pct = card.played ? Math.round((card.wins / card.played) * 100) : 0
  const items = [
    ['Partidas', card.played],
    ['Ganadas', card.wins],
    ['Perdidas', lost],
    ['Efectividad', card.played ? `${pct}%` : '—'],
    [card.streak > 0 ? 'Ganando seguidas' : card.streak < 0 ? 'Perdiendo seguidas' : 'Racha', card.streak ? Math.abs(card.streak) : '—'],
    ['Ranking', card.pos ? `#${card.pos}` : '—'],
  ]
  return (
    <section className="stats-grid" aria-label="Estadísticas online">
      {items.map(([label, value]) => (
        <div key={label} className="stat">
          <b>{value}</b>
          <span>{label}</span>
        </div>
      ))}
      <p className="muted small stats-note">Cuentan las partidas online contra personas.</p>
    </section>
  )
}

/** Nombre completo y usuario. */
export function PlayerHeader({ profile, hideAvatar = false }) {
  return (
    <div className="player-head">
      {!hideAvatar && <Avatar profile={profile} size={112} />}
      <h2 className="page-title center">{displayName(profile)}</h2>
      <p className="muted center player-sub">@{profile.username}</p>
    </div>
  )
}

/** Cantidad de amigos, biografía y redes (lo que cada uno carga en Configuración → Perfil). */
export function ProfileExtras({ profile }) {
  const [friends, setFriends] = useState(() => friendCountCache.get(profile.id) ?? null)
  useEffect(() => {
    let alive = true
    setFriends(friendCountCache.get(profile.id) ?? null)
    api
      .friendCount(profile.id)
      .then((n) => {
        friendCountCache.set(profile.id, n)
        if (alive) setFriends(n)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [profile.id])
  const links = profileLinks(profile)
  return (
    <section className="profile-extras">
      {friends !== null && (
        <p className="friend-count">
          <Icon name="users" size={16} strokeWidth={2} /> <b>{friends}</b> {friends === 1 ? 'amigo' : 'amigos'}
        </p>
      )}
      {profile.chinchon_bio && <p className="bio">{profile.chinchon_bio}</p>}
      {links.length > 0 && (
        <div className="social-links">
          {links.map((l) => (
            <a key={l.id} className="social-link" href={l.href} target="_blank" rel="noopener noreferrer nofollow" aria-label={`${l.label}: ${l.text}`}>
              <Icon name={l.icon} size={16} strokeWidth={2} />
              <span>{l.text}</span>
            </a>
          ))}
        </div>
      )}
    </section>
  )
}

/** Perfil de otro jugador: foto, nombre, amigos, bio, redes, nivel, estadísticas y amistad. */
export default function PlayerProfile({ userId, me, friends, reloadFriends, onPlayWith, onBack }) {
  const [profile, setProfile] = useState(() => profileCache.get(userId) ?? null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [levelsOpen, setLevelsOpen] = useState(false)
  const card = usePlayerCard(userId)

  useEffect(() => {
    let alive = true
    api
      .getProfile(userId)
      .then((p) => {
        profileCache.set(userId, p)
        if (alive) setProfile(p)
      })
      .catch((e) => alive && !profileCache.has(userId) && setError(e.message))
    return () => {
      alive = false
    }
  }, [userId])

  const isMe = userId === me.id
  const friend = friends.friends.find((f) => f.profile.id === userId)
  const incoming = friends.incoming.find((f) => f.profile.id === userId)
  const sent = friends.outgoing.some((f) => f.profile.id === userId)
  const run = async (fn) => {
    setBusy(true)
    setError('')
    try {
      await fn()
      await reloadFriends()
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="player-profile">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      {!profile ? (
        <p className="muted">{error || 'Cargando…'}</p>
      ) : (
        <>
          <PlayerHeader profile={profile} />
          <ProfileExtras profile={profile} />
          {!isMe && (
            <div className="player-actions">
              {friend ? (
                <>
                  <span className="tag tag-ok">Son amigos</span>
                  {onPlayWith && (
                    <button className="btn btn-small btn-primary" onClick={() => onPlayWith(profile)}>
                      Invitar a jugar
                    </button>
                  )}
                </>
              ) : incoming ? (
                <button className="btn btn-small btn-accept" disabled={busy} onClick={() => run(() => api.acceptFriend(incoming.friendshipId))}>
                  Aceptar amistad
                </button>
              ) : sent ? (
                <span className="tag">Pedido de amistad enviado</span>
              ) : (
                <button className="btn btn-small btn-primary" disabled={busy} onClick={() => run(() => api.sendFriendRequest(me.id, userId))}>
                  Agregar de amigo
                </button>
              )}
            </div>
          )}
          {error && <p className="form-error">{error}</p>}
          <LevelPanel card={card} onOpenLevels={() => setLevelsOpen(true)} />
          <StatsGrid card={card} />
          {levelsOpen && <LevelsSheet points={card?.points ?? null} onClose={() => setLevelsOpen(false)} />}
        </>
      )}
    </main>
  )
}
