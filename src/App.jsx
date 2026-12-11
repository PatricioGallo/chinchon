import { useCallback, useEffect, useMemo, useState } from 'react'
import * as api from '@api'
import { legalActions } from './engine/game.js'
import { useLocalMatch, savedLocalMatch, LOCAL_NAMES } from './useLocalMatch.js'
import { roomTitle } from './roomText.js'
import { displayName } from './api/shared.js'
import Table from './components/Table.jsx'
import Login from './components/Login.jsx'
import Friends from './components/Friends.jsx'
import Ranking, { HomeRanking } from './components/Ranking.jsx'
import NewOnline from './components/NewOnline.jsx'
import OnlineRoom from './components/OnlineRoom.jsx'
import Avatar from './components/Avatar.jsx'
import Icon from './components/Icon.jsx'
import Logo from './components/Logo.jsx'
import CpuSetup from './components/CpuSetup.jsx'
import OnlineHome from './components/OnlineHome.jsx'
import { useOpenTables, TablePreview } from './components/OpenTables.jsx'
import { useNotifications, Toast, Bell } from './components/Notifications.jsx'
import PlayerProfile, { PlayerHeader, ProfileExtras, StatsGrid, usePlayerCard } from './components/PlayerProfile.jsx'
import Settings from './components/Settings.jsx'
import ShareSheet from './components/ShareSheet.jsx'
import { LevelPanel, LevelsSheet } from './components/Level.jsx'
import { CoinResult, CoinBalance } from './components/Coins.jsx'
import Collection from './components/Collection.jsx'
import Shop from './components/Shop.jsx'
import { DECKS, giftActive, setMyCollection, validMesa } from './collection.js'
import { addNew, useNewItems } from './newItems.js'

const PROFILE_KEY = 'chinchon.profile'

/** Si Google o Supabase devolvieron un error en la dirección, lo toma y limpia la dirección. */
function takeAuthError() {
  const params = new URLSearchParams(window.location.search + '&' + window.location.hash.slice(1))
  const desc = params.get('error_description') || params.get('error')
  if (!desc) return ''
  window.history.replaceState(null, '', window.location.pathname)
  const msg = desc.replace(/\+/g, ' ')
  if (/access_denied|cancel/i.test(msg)) return ''
  return 'No se pudo entrar con Google. Probá de nuevo.'
}

export default function App() {
  const [user, setUser] = useState(undefined)
  const [profile, setProfile] = useState(null)
  const [authError, setAuthError] = useState(takeAuthError)
  // El último perfil usado en este celular: con él se muestra el inicio al instante mientras llega el de la base
  const savedProfile = (id) => {
    try {
      const p = JSON.parse(localStorage.getItem(PROFILE_KEY))
      return p?.id === id ? p : null
    } catch {
      return null
    }
  }

  // Cada cambio del perfil (foto, bio, colección…) queda guardado para la próxima vez
  useEffect(() => {
    if (!profile) return
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
    } catch {
      /* sin storage */
    }
  }, [profile])

  useEffect(() => {
    api.getSessionUser().then(setUser)
    return api.onAuthChange(setUser)
  }, [])

  useEffect(() => {
    if (!user) {
      setProfile(null)
      return
    }
    setProfile((cur) => (cur?.id === user.id ? cur : savedProfile(user.id)))
    api
      .getProfile(user.id)
      .then((p) => {
        setProfile(p)
        try {
          localStorage.setItem(PROFILE_KEY, JSON.stringify(p))
        } catch {
          /* nada */
        }
      })
      .catch(() => {
        // Sin conexión: el último perfil usado alcanza para jugar contra la compu
        try {
          const p = JSON.parse(localStorage.getItem(PROFILE_KEY))
          if (p?.id === user.id) setProfile(p)
        } catch {
          /* nada */
        }
      })
  }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (user === undefined || (user && !profile)) return <Splash />
  if (!user)
    return (
      <>
        {authError && (
          <p className="form-error floating" role="alert" onClick={() => setAuthError('')}>
            {authError} <b>✕</b>
          </p>
        )}
        <Login />
      </>
    )
  return <Main profile={profile} setProfile={setProfile} />
}

function Splash() {
  return (
    <div className="screen splash">
      <Logo />
    </div>
  )
}

function Main({ profile, setProfile }) {
  const [screen, setScreen] = useState({ name: 'home' })
  const go = (name, extra = {}) => setScreen({ name, ...extra })
  // Perfil de otro jugador: al volver, se vuelve a la pantalla de antes
  const openPlayer = (userId) => setScreen((s) => ({ name: 'player', userId, back: s }))

  // Partida contra la compu (se guarda en el celular)
  const [initialLocal] = useState(() => savedLocalMatch()?.match ?? null)
  const local = useLocalMatch(initialLocal)
  // Colección: lo que elegiste (mesa y baraja) se usa en las partidas contra la máquina
  setMyCollection(profile.chinchon_collection)
  useEffect(() => {
    api
      .myItems()
      .then((rows) => setMyCollection(profile.chinchon_collection, rows))
      .catch(() => {})
  }, [profile.id]) // eslint-disable-line react-hooks/exhaustive-deps
  // Regalos de temporada (la baraja de Navidad): la primera vez aparecen como "Nuevo" en la colección
  useEffect(() => {
    for (const d of DECKS.filter(giftActive)) {
      const key = `chinchon.gift.${d.id}.${profile.id}`
      try {
        if (localStorage.getItem(key)) continue
        localStorage.setItem(key, '1')
      } catch {
        continue
      }
      addNew(profile.id, 'decks', d.id)
    }
  }, [profile.id])
  const [localPlayers, setLocalPlayers] = useState(() => initialLocal?.players ?? 2)
  const [localLimit, setLocalLimit] = useState(() => initialLocal?.limit ?? 100)

  // Amigos
  const [friends, setFriends] = useState({ friends: [], incoming: [], outgoing: [] })
  const reloadFriends = useCallback(() => api.friendsData(profile.id).then(setFriends).catch(() => {}), [profile.id])
  useEffect(() => {
    reloadFriends()
    const t = setInterval(reloadFriends, 20000)
    const unsub = api.subscribeFriendships(profile.id, () => reloadFriends())
    return () => {
      clearInterval(t)
      unsub()
    }
  }, [reloadFriends, profile.id])

  // Partidas online: lista inicial + cambios en tiempo real
  const [rooms, setRooms] = useState({})
  const [people, setPeople] = useState({ [profile.id]: profile })
  const upsertRoom = useCallback(
    (v) => v && setRooms((r) => (r[v.id] && r[v.id].version > v.version ? r : { ...r, [v.id]: v })),
    []
  )
  useEffect(() => {
    const upsert = upsertRoom
    api
      .myRooms(profile.id)
      .then((list) => setRooms(Object.fromEntries(list.map((v) => [v.id, v]))))
      .catch(() => {})
    return api.subscribeRooms(profile.id, upsert)
  }, [profile.id])

  // Nombres y fotos de quienes aparecen en las salas
  const roomUserIds = useMemo(
    () => [...new Set(Object.values(rooms).flatMap((r) => r.seats.filter((s) => s.userId).map((s) => s.userId)))],
    [rooms]
  )
  useEffect(() => {
    const missing = roomUserIds.filter((id) => !people[id])
    if (missing.length)
      api.profilesByIds(missing).then((ps) => setPeople((p) => ({ ...p, ...Object.fromEntries(ps.map((x) => [x.id, x])) })))
  }, [roomUserIds]) // eslint-disable-line react-hooks/exhaustive-deps

  // Mesas públicas (solo mientras se mira la lista o una mesa)
  const lobby = useOpenTables(screen.name === 'online' || screen.name === 'peek')
  const [myPoints, setMyPoints] = useState(0)
  useEffect(() => {
    if (screen.name !== 'online') return
    api
      .pointsByIds([profile.id])
      .then((r) => setMyPoints(r[profile.id]?.points ?? 0))
      .catch(() => {})
  }, [screen.name, profile.id])

  // Notificaciones (aviso arriba + campanita)
  const notif = useNotifications({ profile, friends, rooms: Object.values(rooms), people })
  const notifHandlers = {
    onAcceptFriend: (id) => api.acceptFriend(id).then(reloadFriends).catch(() => {}),
    onRejectFriend: (id) => api.removeFriendship(id).then(reloadFriends).catch(() => {}),
    onOpenRoom: (id) => go('room', { roomId: id }),
  }
  const withToast = (node) => (
    <>
      {node}
      <Toast notif={notif} {...notifHandlers} />
    </>
  )

  const openRoom = (view) => {
    setRooms((r) => ({ ...r, [view.id]: view }))
    go('room', { roomId: view.id })
  }

  // ----- Pantallas -----
  if (screen.name === 'local' && local.match) {
    const n = local.match.players
    return withToast(
      <div className="screen">
        <Table
          view={local.view}
          me={local.me}
          actions={legalActions(local.match, local.me)}
          names={LOCAL_NAMES.slice(0, n)}
          bubbles={local.bubbles}
          onAct={(a) => local.act(local.me, a)}
          onNextHand={local.nextHand}
          onRestart={() => local.restart(n, local.match.limit)}
          onQuit={() => (local.quit(), go('home'))}
          onBack={() => go('cpu')}
          timer={local.timer}
          mesa={validMesa(local.match.mesa ?? 'clasica')}
          deck={local.match.deck}
          overExtra={
            local.match.winner === 0 ? (
              <CoinResult award={local.award} won />
            ) : (
              <p className="muted small">Contra la máquina se ganan chincoins solo al ganar.</p>
            )
          }
        />
      </div>
    )
  }

  if (screen.name === 'room' && rooms[screen.roomId]) {
    return withToast(
      <div className="screen">
        <OnlineRoom
          room={rooms[screen.roomId]}
          profile={profile}
          people={people}
          onView={upsertRoom}
          onOpenPlayer={openPlayer}
          onBack={() => go('online')}
        />
      </div>
    )
  }

  if (screen.name === 'peek') {
    return withToast(
      <div className="screen">
        <TablePreview
          lobby={lobby}
          roomId={screen.roomId}
          onJoin={async (roomId) => openRoom(await api.joinRoom({ roomId }))}
          onOpenPlayer={openPlayer}
          onBack={() => go('online')}
        />
      </div>
    )
  }

  if (screen.name === 'friends') {
    return withToast(
      <div className="screen">
        <Friends
          profile={profile}
          data={friends}
          reload={reloadFriends}
          onPlayWith={(p) => go('new', { preset: p })}
          onOpenPlayer={openPlayer}
          onBack={() => go('online')}
        />
      </div>
    )
  }

  if (screen.name === 'player') {
    return withToast(
      <div className="screen">
        <PlayerProfile
          key={screen.userId}
          userId={screen.userId}
          me={profile}
          friends={friends}
          reloadFriends={reloadFriends}
          onPlayWith={(p) => go('new', { preset: p })}
          onBack={() => setScreen(screen.back ?? { name: 'home' })}
        />
      </div>
    )
  }

  if (screen.name === 'ranking') {
    return withToast(
      <div className="screen">
        <Ranking profile={profile} onOpenPlayer={openPlayer} onBack={() => go(screen.from ?? 'home')} />
      </div>
    )
  }

  if (screen.name === 'collection') {
    return withToast(
      <div className="screen">
        <Collection profile={profile} onProfile={setProfile} onBack={() => go(screen.from ?? 'home')} onShop={() => go('shop', { from: 'collection' })} />
      </div>
    )
  }

  if (screen.name === 'shop') {
    return withToast(
      <div className="screen">
        <Shop profile={profile} onBack={() => go(screen.from ?? 'home')} onCollection={() => go('collection', { from: 'shop' })} />
      </div>
    )
  }

  if (screen.name === 'settings') {
    return withToast(
      <div className="screen">
        <Settings profile={profile} onProfile={setProfile} onBack={() => go(screen.from ?? 'home')} />
      </div>
    )
  }

  if (screen.name === 'new') {
    return withToast(
      <div className="screen">
        <NewOnline
          friends={friends.friends}
          preset={screen.preset}
          onCreate={async (opts) => openRoom(await api.createRoom(opts))}
          onBack={() => go('online')}
        />
      </div>
    )
  }

  if (screen.name === 'cpu') {
    return withToast(
      <div className="screen">
        <CpuSetup
          saved={local.match && local.match.winner === null ? local.match : null}
          players={localPlayers}
          limit={localLimit}
          onResume={() => go('local')}
          onStart={(players, limit) => {
            setLocalPlayers(players)
            setLocalLimit(limit)
            local.restart(players, limit)
            go('local')
          }}
          onBack={() => go('home')}
        />
      </div>
    )
  }

  if (screen.name === 'online') {
    return withToast(
      <div className="screen">
        <OnlineHome
          friends={friends}
          rooms={Object.values(rooms)}
          onNew={() => go('new')}
          onFriends={() => go('friends')}
          onOpenRoom={(id) => go('room', { roomId: id })}
          onJoinCode={async (code) => openRoom(await api.joinRoom({ code }))}
          onJoinTable={async (roomId) => openRoom(await api.joinRoom({ roomId }))}
          lobby={lobby}
          profile={profile}
          myPoints={myPoints}
          onPeek={(roomId) => go('peek', { roomId })}
          onBack={() => go('home')}
        />
      </div>
    )
  }

  if (screen.name === 'profile') {
    return withToast(
      <div className="screen">
        <Profile
          profile={profile}
          onChange={setProfile}
          onBack={() => go('home')}
          onRanking={() => go('ranking', { from: 'profile' })}
          onSettings={() => go('settings', { from: 'profile' })}
        />
      </div>
    )
  }

  return withToast(
    <div className="screen">
      <Home
        profile={profile}
        friends={friends}
        rooms={Object.values(rooms)}
        local={local}
        onCpu={() => go('cpu')}
        onCollection={() => go('collection')}
        onShop={() => go('shop')}
        onOnline={() => go('online')}
        onRanking={() => go('ranking', { from: 'home' })}
        onProfile={() => go('profile')}
        onSettings={() => go('settings', { from: 'home' })}
        onOpenPlayer={openPlayer}
        onOpenRoom={(id) => go('room', { roomId: id })}
        people={people}
        notif={notif}
        notifHandlers={notifHandlers}
      />
    </div>
  )
}

function Home({ profile, friends, rooms, local, onCpu, onCollection, onShop, onOnline, onRanking, onProfile, onSettings, onOpenPlayer, onOpenRoom, people, notif, notifHandlers }) {
  const invites = rooms.filter((r) => r.status === 'waiting' && r.seats[r.mySeat]?.type === 'user' && !r.seats[r.mySeat].joined)
  const playing = rooms.filter((r) => r.status === 'playing').length
  const myTurn = rooms.filter((r) => r.status === 'playing' && r.match?.hand?.turn === r.mySeat && !r.match?.hand?.finished).length
  const hostName = (r) => {
    const p = people[r.hostId]
    return p ? displayName(p) : 'Un amigo'
  }
  const localOn = local.match && local.match.winner === null
  const newCount = useNewItems(profile.id).length
  const christmas = DECKS.some((d) => d.id === 'navidad' && giftActive(d))
  const onlineSub = myTurn
    ? `Te toca en ${myTurn} ${myTurn === 1 ? 'partida' : 'partidas'}`
    : playing
      ? `${playing} ${playing === 1 ? 'partida' : 'partidas'} en curso`
      : friends.incoming.length
        ? `${friends.incoming.length} ${friends.incoming.length === 1 ? 'pedido' : 'pedidos'} de amistad`
        : 'Mesas abiertas o con amigos. Suman puntos'

  return (
    <main className="home">
      <header className="home-top">
        <Logo small />
        <span className="top-actions">
          <Bell notif={notif} {...notifHandlers} />
          <button className="bell" onClick={onSettings} aria-label="Configuración">
            <Icon name="gear" size={22} strokeWidth={1.8} />
          </button>
          <button className="me" onClick={onProfile} aria-label="Mi perfil">
            <Avatar profile={profile} size={40} />
          </button>
        </span>
      </header>
      <div className="greeting-row">
        <p className="greeting">Hola, {profile.first_name || profile.username}. ¿Unas manos?</p>
        <CoinBalance />
      </div>

      {invites.length > 0 && (
        <section className="panel invites">
          <h3>Te invitaron</h3>
          {invites.map((r) => (
            <button key={r.id} className="room-row is-invite" onClick={() => onOpenRoom(r.id)}>
              <span>
                <b>{hostName(r)}</b> te invitó: {roomTitle(r.players).toLowerCase()}
              </span>
              <span className="tag tag-gold">Ver</span>
            </button>
          ))}
        </section>
      )}

      <HomeRanking profile={profile} refresh={rooms.filter((r) => r.status === 'finished').length} onOpen={onRanking} onOpenPlayer={onOpenPlayer} />

      <nav className="categories">
        <button className="category" onClick={onCpu}>
          <span className="category-icon" aria-hidden="true">
            <Icon name="robot" size={32} strokeWidth={1.6} />
          </span>
          <span className="category-text">
            <span className="mode-title">Contra la máquina</span>
            <span className="mode-sub">
              {localOn ? `Partida empezada: vas con ${local.match.scores[0]}` : 'De 2 a 6 jugadores, a tu ritmo'}
            </span>
          </span>
          <span className="category-arrow" aria-hidden="true">
            ›
          </span>
        </button>
        <button className="category category-online" onClick={onOnline}>
          <span className="category-icon" aria-hidden="true">
            <Icon name="globe" size={32} strokeWidth={1.6} />
          </span>
          <span className="category-text">
            <span className="mode-title">
              Online
              {friends.incoming.length > 0 && <span className="badge">{friends.incoming.length}</span>}
            </span>
            <span className="mode-sub">{onlineSub}</span>
          </span>
          <span className="category-arrow" aria-hidden="true">
            ›
          </span>
        </button>
        <button className="category category-collection" onClick={onCollection}>
          <span className="category-icon" aria-hidden="true">
            <Icon name="chest" size={32} strokeWidth={1.6} />
          </span>
          <span className="category-text">
            <span className="mode-title">
              Colección
              {newCount > 0 && <span className="badge">{newCount}</span>}
            </span>
            <span className="mode-sub">{christmas ? '¡Regalo de Navidad: la baraja de Navidad!' : 'Tus barajas y mesas'}</span>
          </span>
          <span className="category-arrow" aria-hidden="true">
            ›
          </span>
        </button>
        <button className="category category-shop" onClick={onShop}>
          <span className="category-icon" aria-hidden="true">
            <Icon name="shop" size={32} strokeWidth={1.6} />
          </span>
          <span className="category-text">
            <span className="mode-title">Tienda</span>
            <span className="mode-sub">Barajas y mesas nuevas con chincoins</span>
          </span>
          <span className="category-arrow" aria-hidden="true">
            ›
          </span>
        </button>
      </nav>
    </main>
  )
}

/** Tu perfil, como en el Trucazo: foto, nombre, amigos, bio y redes, nivel, estadísticas, invitar amigos y configuración. */
function Profile({ profile, onChange, onBack, onRanking, onSettings }) {
  const card = usePlayerCard(profile.id)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [sharing, setSharing] = useState(false)
  const [levelsOpen, setLevelsOpen] = useState(false)
  const onPhoto = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setBusy(true)
    setMsg('')
    try {
      onChange(await api.uploadAvatar(profile.id, file))
      setMsg('Foto actualizada.')
    } catch (err) {
      setMsg(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <main className="profile">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <label className="photo-btn" aria-label="Cambiar foto de perfil">
        <Avatar profile={profile} size={112} />
        <span className="photo-badge">{busy ? '…' : <Icon name="camera" size={22} strokeWidth={2} />}</span>
        <input type="file" accept="image/*" hidden onChange={onPhoto} />
      </label>
      <PlayerHeader profile={profile} hideAvatar />
      <ProfileExtras profile={profile} />
      {msg && <p className="muted center">{msg}</p>}
      <LevelPanel card={card} onOpenLevels={() => setLevelsOpen(true)} />
      <StatsGrid card={card} />
      <button className="btn btn-ghost btn-small" onClick={onRanking}>
        Ver ranking
      </button>
      <button className="profile-invite" onClick={() => setSharing(true)}>
        <Icon name="users" size={26} strokeWidth={1.8} />
        <span>
          <b>Invitá amigos</b>
          <span className="small">Compartí el Chinchonazo y armen una mesa</span>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <button className="btn btn-ghost" onClick={onSettings}>
        <Icon name="gear" size={20} /> Configuración
      </button>
      <p className="muted small center">Es la misma cuenta que el Trucazo y el Sudokazo: la foto y el nombre se ven en todos los juegos.</p>
      {sharing && <ShareSheet points={card?.points ?? 0} onClose={() => setSharing(false)} />}
      {levelsOpen && <LevelsSheet points={card?.points ?? 0} onClose={() => setLevelsOpen(false)} />}
      <p className="credits">
        Naipes: dibujos de{' '}
        <a href="https://commons.wikimedia.org/wiki/User:Basquetteur" target="_blank" rel="noreferrer">
          Basquetteur
        </a>{' '}
        (Wikimedia Commons), con licencia{' '}
        <a href="https://creativecommons.org/licenses/by-sa/3.0/deed.es" target="_blank" rel="noreferrer">
          CC BY-SA 3.0
        </a>
        . Adaptados a imágenes livianas. El comodín es un dibujo propio, con la misma licencia.{' '}
        <a href="./terminos.html">Términos</a> · <a href="./privacidad.html">Privacidad</a>
      </p>
    </main>
  )
}
