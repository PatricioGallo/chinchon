// Backend simulado para probar sin Supabase: `npm run dev:mock`.
// Todo vive en localStorage; la sesión es por pestaña (sessionStorage), así se
// pueden abrir dos pestañas con dos usuarios y jugar entre ellos.
import { normalizeUsername, validateSignUp, resizeImage } from './shared.js'
import * as rooms from '../server/rooms.js'

export const configured = true
const KEY = 'chinchon.mockdb'
const SESSION = 'chinchon.mock.session'
const authListeners = new Set()
const roomListeners = new Set()
const wait = () => new Promise((r) => setTimeout(r, 80))
const net = async () => {
  await wait()
  if (!navigator.onLine) throw new Error('Sin conexión. Revisá internet y probá de nuevo.')
}

function db() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY))
    if (d) return d
  } catch {
    /* nada */
  }
  return { users: {}, profiles: {}, friendships: [], rooms: {}, views: {}, seq: 1 }
}
function save(d) {
  localStorage.setItem(KEY, JSON.stringify(d))
  notifyRooms()
}
const session = () => sessionStorage.getItem(SESSION)

// ---------- Cuenta ----------
export async function getSessionUser() {
  const id = session()
  return id ? { id } : null
}
export function onAuthChange(cb) {
  authListeners.add(cb)
  return () => authListeners.delete(cb)
}
const emitAuth = (u) => authListeners.forEach((cb) => cb(u))

export async function signIn(raw, password) {
  await net()
  const username = normalizeUsername(raw)
  const u = Object.values(db().users).find((x) => x.username === username)
  if (!u || u.password !== password) throw new Error('Usuario o contraseña incorrectos.')
  sessionStorage.setItem(SESSION, u.id)
  emitAuth({ id: u.id })
  return { id: u.id }
}
export async function signUp({ username: raw, password, firstName = '', lastName = '' }) {
  await net()
  const username = normalizeUsername(raw)
  const invalid = validateSignUp({ username, password, firstName, lastName })
  if (invalid) throw new Error(invalid)
  const d = db()
  if (Object.values(d.users).some((x) => x.username === username)) throw new Error('Ese usuario ya existe. Elegí otro.')
  const id = crypto.randomUUID()
  d.users[id] = { id, username, password }
  d.profiles[id] = { id, username, first_name: firstName.trim() || null, last_name: lastName.trim() || null, avatar_url: null }
  save(d)
  sessionStorage.setItem(SESSION, id)
  emitAuth({ id })
  return { id }
}
export async function signInWithGoogle() {
  throw new Error('En el modo de prueba no se puede entrar con Google.')
}
export async function signOut() {
  sessionStorage.removeItem(SESSION)
  emitAuth(null)
}
export async function getProfile(id) {
  await net()
  return db().profiles[id]
}
export async function profilesByIds(ids) {
  const d = db()
  return ids.map((id) => d.profiles[id]).filter(Boolean)
}
export async function uploadAvatar(id, file) {
  await net()
  const blob = await resizeImage(file)
  const url = await new Promise((res) => {
    const fr = new FileReader()
    fr.onload = () => res(fr.result)
    fr.readAsDataURL(blob)
  })
  const d = db()
  d.profiles[id].avatar_url = url
  save(d)
  return d.profiles[id]
}

// ---------- Amigos ----------
export async function searchUsers(query, myId) {
  await net()
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  return Object.values(db().profiles)
    .filter((p) => p.id !== myId && [p.username, p.first_name, p.last_name].some((x) => x?.toLowerCase().includes(q)))
    .slice(0, 20)
}
export async function friendsData(myId) {
  await net()
  const d = db()
  const out = { friends: [], incoming: [], outgoing: [] }
  for (const r of d.friendships) {
    if (r.requester !== myId && r.addressee !== myId) continue
    const item = { friendshipId: r.id, profile: d.profiles[r.requester === myId ? r.addressee : r.requester] }
    if (r.status === 'accepted') out.friends.push(item)
    else if (r.addressee === myId) out.incoming.push(item)
    else out.outgoing.push(item)
  }
  return out
}
export async function sendFriendRequest(myId, otherId) {
  await net()
  const d = db()
  if (d.friendships.some((f) => [f.requester, f.addressee].includes(myId) && [f.requester, f.addressee].includes(otherId)))
    throw new Error('Ya hay un pedido de amistad entre ustedes.')
  d.friendships.push({ id: d.seq++, requester: myId, addressee: otherId, status: 'pending' })
  save(d)
}
export async function acceptFriend(id) {
  await net()
  const d = db()
  d.friendships.find((f) => f.id === id).status = 'accepted'
  save(d)
}
export async function removeFriendship(id) {
  await net()
  const d = db()
  d.friendships = d.friendships.filter((f) => f.id !== id)
  save(d)
}

export function subscribeFriendships(myId, cb) {
  const onStorage = (e) => e.key === KEY && cb()
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

// ---------- Partidas online (el "servidor" corre acá mismo) ----------
function persist(d, room) {
  d.rooms[room.id] = room
  d.views[room.id] ??= {}
  for (const uid of new Set([...rooms.viewerIds(room), ...Object.keys(d.views[room.id])])) {
    if (d.views[room.id][uid] !== 'dismissed') d.views[room.id][uid] = rooms.viewForUser(room, uid)
  }
  save(d)
}
const me = () => {
  const id = session()
  if (!id) throw new Error('Iniciá sesión para jugar online.')
  return id
}

export async function createRoom({ players, limit, seats, visibility }) {
  await net()
  const d = db()
  const uid = me()
  const room = rooms.createRoom({ id: crypto.randomUUID(), code: rooms.newCode(), hostId: uid, players, limit, seats, visibility })
  persist(d, room)
  return rooms.viewForUser(room, uid)
}
export async function joinRoom({ roomId, code }) {
  await net()
  const d = db()
  const prev = roomId ? d.rooms[roomId] : Object.values(d.rooms).find((r) => r.code === String(code).toUpperCase())
  if (!prev) throw new Error('No encontramos esa partida.')
  const room = rooms.joinRoom(prev, me())
  persist(d, room)
  return rooms.viewForUser(room, me())
}
export async function declineRoom(roomId) {
  await net()
  const d = db()
  const room = rooms.declineRoom(d.rooms[roomId], me())
  persist(d, room)
  delete d.views[roomId][me()]
  save(d)
}
export async function startRoom(roomId) {
  await net()
  const d = db()
  const room = rooms.startRoom(d.rooms[roomId], me())
  persist(d, room)
  return rooms.viewForUser(room, me())
}
export async function leaveRoom(roomId) {
  await net()
  const d = db()
  const room = rooms.leaveWaiting(d.rooms[roomId], me())
  persist(d, room)
  if (d.views[roomId]) d.views[roomId][me()] = 'dismissed'
  save(d)
}
export async function openTables() {
  await net()
  const now = new Date().toISOString()
  return Object.values(db().rooms)
    .map((r) => {
      const e = rooms.lobbyEntry(r)
      return e && { ...e, created_at: now, updated_at: now }
    })
    .filter(Boolean)
}
export function subscribeLobby(cb) {
  const onStorage = (e) => e.key === KEY && cb()
  window.addEventListener('storage', onStorage)
  const listener = { myId: null, fire: cb }
  roomListeners.add(listener)
  return () => {
    window.removeEventListener('storage', onStorage)
    roomListeners.delete(listener)
  }
}
export async function actRoom(roomId, action) {
  await net()
  const d = db()
  const room = rooms.actRoom(d.rooms[roomId], me(), action)
  persist(d, room)
  return rooms.viewForUser(room, me())
}
export async function timeoutRoom(roomId) {
  await net()
  const d = db()
  const room = rooms.timeoutRoom(d.rooms[roomId], me())
  persist(d, room)
  return rooms.viewForUser(room, me())
}
export async function getRoomView(roomId, myId) {
  await net()
  const v = db().views[roomId]?.[myId]
  return v && v !== 'dismissed' ? v : null
}
export async function dismissRoom(roomId) {
  const d = db()
  if (d.views[roomId]) d.views[roomId][me()] = 'dismissed'
  save(d)
}
export async function myRooms(myId) {
  await net()
  const d = db()
  return Object.values(d.views)
    .map((byUser) => byUser[myId])
    .filter((v) => v && v !== 'dismissed')
    .sort((a, b) => b.version - a.version)
}
export function subscribeRooms(myId, cb) {
  const fire = () => myRooms(myId).then((list) => list.forEach(cb)).catch(() => {})
  const listener = { myId, fire }
  roomListeners.add(listener)
  const onStorage = (e) => e.key === KEY && fire()
  window.addEventListener('storage', onStorage)
  return () => {
    roomListeners.delete(listener)
    window.removeEventListener('storage', onStorage)
  }
}
function notifyRooms() {
  setTimeout(() => roomListeners.forEach((l) => l.fire()), 0)
}

// Jugadores de ejemplo para probar el buscador
export function seedDemo() {
  const d = db()
  if (Object.keys(d.users).length) return
  for (const [username, f, l] of [
    ['lucia.m', 'Lucía', 'Méndez'],
    ['tomi_r', 'Tomás', 'Ríos'],
    ['caro', 'Carolina', null],
  ]) {
    const id = crypto.randomUUID()
    d.users[id] = { id, username, password: '123456' }
    d.profiles[id] = { id, username, first_name: f, last_name: l, avatar_url: null }
  }
  save(d)
}

// ---------- Ranking (simulado: mismas reglas que el servidor, sin el límite diario) ----------
export async function chinchonRanking(scope = 'global', period = 'month') {
  await net()
  const d = db()
  const myId = session()
  const stats = {}
  const add = (id, won, pts) => {
    stats[id] ??= { points: 0, wins: 0, played: 0 }
    stats[id].points += pts
    stats[id].played++
    if (won) stats[id].wins++
  }
  for (const room of Object.values(d.rooms)) {
    if (room.status !== 'finished' || !room.match) continue
    const m = room.match
    const present = room.seats.filter((s) => s.type === 'user').map((s) => s.userId)
    const humans = [...new Set([...present, ...room.seats.filter((s) => s.leftBy).map((s) => s.leftBy), ...(room.gone ?? [])])]
    if (humans.length < 2) continue
    const w = room.seats[m.winner]?.type === 'user' ? room.seats[m.winner].userId : null
    for (const id of humans) {
      if (id === w) {
        const ch = m.hand?.result?.chinchon && m.hand.result.cutter === m.winner
        add(id, true, 10 * (humans.length - 1) + (ch ? 10 : 0) + (m.reenganche[m.winner] ? 0 : 5))
      } else add(id, false, present.includes(id) ? 1 : 0)
    }
  }
  const friendIds = new Set([
    myId,
    ...d.friendships
      .filter((f) => f.status === 'accepted' && [f.requester, f.addressee].includes(myId))
      .map((f) => (f.requester === myId ? f.addressee : f.requester)),
  ])
  const ids = scope === 'friends' ? [...friendIds] : Object.keys(stats)
  const rows = ids
    .filter((id) => d.profiles[id])
    .map((id) => ({ ...d.profiles[id], user_id: id, ...(stats[id] ?? { points: 0, wins: 0, played: 0 }) }))
    .sort((a, b) => b.points - a.points || b.wins - a.wins)
  rows.forEach((r, i) => (r.pos = i > 0 && r.points === rows[i - 1].points && r.wins === rows[i - 1].wins ? rows[i - 1].pos : i + 1))
  void period
  return rows
}

export async function pointsByIds(ids) {
  const rows = await chinchonRanking('global', 'all')
  return Object.fromEntries(rows.filter((r) => ids.includes(r.user_id)).map((r) => [r.user_id, { points: r.points, wins: r.wins, played: r.played }]))
}

// ---------- Perfil y configuración (simulado) ----------
const updateProfileRow = async (id, patch) => {
  await net()
  const d = db()
  Object.assign(d.profiles[id], patch)
  save(d)
  return d.profiles[id]
}
export async function authInfo() {
  return { password: true, google: false, googleEmail: null }
}
export async function linkGoogle() {
  throw new Error('En el modo de prueba no se puede vincular Google.')
}
export async function getMyEmail(userId) {
  const u = db().users[userId]
  return { email: u?.email ?? '', verified: Boolean(u?.emailVerified) }
}
export async function sendEmailCode(email) {
  await net()
  email = (email || '').trim().toLowerCase()
  if (!email) throw new Error('Escribí tu mail.')
  return email // en el modo de prueba, el código es 123456
}
export async function confirmEmail(email, code) {
  await net()
  if (code !== '123456') throw new Error('El código no es correcto (en el modo de prueba es 123456).')
  const d = db()
  Object.assign(d.users[session()], { email, emailVerified: true })
  save(d)
  return { email, verified: true }
}
export async function changePassword(_username, current, next) {
  await net()
  const d = db()
  const u = d.users[session()]
  if (u.password !== current) throw new Error('La contraseña actual no es correcta.')
  if (next.length < 6) throw new Error('La contraseña nueva tiene que tener al menos 6 caracteres.')
  u.password = next
  save(d)
}
export const updateMyProfile = (userId, { first_name, last_name }) =>
  updateProfileRow(userId, { first_name: first_name?.trim() || null, last_name: last_name?.trim() || null })
export const updateMyBio = (userId, { bio, links }) => updateProfileRow(userId, { chinchon_bio: bio || null, chinchon_links: links })
export const setPrivate = (userId, on) => updateProfileRow(userId, { chinchon_private: on })
export async function friendCount(userId) {
  return db().friendships.filter((f) => f.status === 'accepted' && [f.requester, f.addressee].includes(userId)).length
}
export async function playerCard(userId) {
  const rows = await chinchonRanking('global', 'all')
  const r = rows.find((x) => x.user_id === userId)
  const d = db()
  const priv = Boolean(d.profiles[userId]?.chinchon_private)
  const myId = session()
  const friends = d.friendships.some(
    (f) => f.status === 'accepted' && [f.requester, f.addressee].includes(myId) && [f.requester, f.addressee].includes(userId)
  )
  const ok = userId === myId || !priv || friends
  return {
    points: r?.points ?? 0,
    wins: ok ? (r?.wins ?? 0) : null,
    played: ok ? (r?.played ?? 0) : null,
    streak: ok ? 0 : null,
    pos: r?.played ? r.pos : null,
    private: priv,
  }
}
export async function sendReport(message) {
  await net()
  if (message.trim().length < 3) throw new Error('Contanos un poco más.')
}

// ---------- Chincoins (simulado) ----------
const COINS = 'chinchon.mock.coins'
const coinDb = () => {
  try {
    return JSON.parse(localStorage.getItem(COINS)) ?? {}
  } catch {
    return {}
  }
}
const credit = (uid, amount, reason, ref) => {
  const d = coinDb()
  d[uid] ??= { balance: 0, log: [] }
  d[uid].balance += amount
  d[uid].log.unshift({ amount, base: amount, reason, ref, created_at: new Date().toISOString() })
  localStorage.setItem(COINS, JSON.stringify(d))
  return d[uid].balance
}
export async function wallet() {
  return coinDb()[session()]?.balance ?? 0
}
export async function awardCoins({ players, limit }) {
  await net()
  const base = ({ 100: 5, 75: 4, 50: 3, 25: 2 }[limit] ?? 0) + Math.max(0, Math.min(players, 6) - 2)
  return { amount: base, reason: 'libre', mult: 1, left_today: 45, balance: credit(session(), base, 'libre', `${players}x${limit}`) }
}
export async function coinHistory(limit = 50) {
  return (coinDb()[session()]?.log ?? []).slice(0, limit)
}
export async function onlineCoins(roomId, myId) {
  const row = (coinDb()[myId]?.log ?? []).find((l) => l.ref === roomId)
  if (row) return { amount: row.amount, mult: 1 }
  // Simulado: se anotan al pedirlas por primera vez
  const room = db().rooms[roomId]
  if (!room?.match || room.status !== 'finished' || room.visibility !== 'public') return null
  const seat = room.seats.findIndex((s) => s.userId === myId)
  const humans = room.seats.filter((s) => s.type === 'user').length
  const won = room.match.winner === seat
  const amount = won ? 12 + 2 * Math.max(0, humans - 2) : 3
  credit(myId, amount, won ? 'online' : 'online-perdida', roomId)
  return { amount, mult: 1 }
}
export async function matchPoints(roomId, myId) {
  const rows = await chinchonRanking('global', 'all')
  const me = rows.find((r) => r.user_id === myId)
  const room = db().rooms[roomId]
  if (!room?.match || !me) return null
  const won = room.match.winner === room.seats.findIndex((s) => s.userId === myId)
  const humans = room.seats.filter((s) => s.type === 'user').length
  const points = won ? 10 * (humans - 1) + (room.match.reenganche[room.match.winner] ? 0 : 5) : 1
  return { points, won, points_after: me.points }
}

// ---------- Colección y tienda (simulado) ----------
const SHOP = [
  ...['neon', 'deco', 'fileteado', 'celeste', 'gaucho'].map((id) => ({ kind: 'decks', item_id: id, price: 1000, sale_price: null })),
  ...['bodegon', 'poker', 'campo', 'cafe'].map((id) => ({ kind: 'mesas', item_id: id, price: 400, sale_price: null })),
  ...['tango', 'parrilla'].map((id) => ({ kind: 'mesas', item_id: id, price: 600, sale_price: null })),
]
const ITEMS = 'chinchon.mock.items'
const itemsDb = () => {
  try {
    return JSON.parse(localStorage.getItem(ITEMS)) ?? {}
  } catch {
    return {}
  }
}
export async function setMyCollection(userId, collection) {
  return updateProfileRow(userId, { chinchon_collection: collection })
}
export async function myItems() {
  return itemsDb()[session()] ?? []
}
export async function shopItems() {
  await net()
  return SHOP
}
export async function buyItem(kind, itemId) {
  await net()
  const s = SHOP.find((x) => x.kind === kind && x.item_id === itemId)
  if (!s) throw new Error('Ese ítem no está a la venta')
  const uid = session()
  const d = itemsDb()
  if ((d[uid] ?? []).some((i) => i.kind === kind && i.item_id === itemId)) throw new Error('Ya lo tenés en tu colección')
  const cost = s.sale_price ?? s.price
  if ((await wallet()) < cost) throw new Error('No te alcanzan las chincoins')
  const balance = credit(uid, -cost, 'compra', `${kind}:${itemId}`)
  d[uid] = [...(d[uid] ?? []), { kind, item_id: itemId, source: 'tienda', created_at: new Date().toISOString() }]
  localStorage.setItem(ITEMS, JSON.stringify(d))
  return { balance, paid: cost }
}
