// Backend real: Supabase. Mismo proyecto y mismas cuentas que el Sudoku.
import { createClient, FunctionRegion } from '@supabase/supabase-js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js'
import { normalizeUsername, normalizeEmail, validateEmail, validateSignUp, resizeImage } from './shared.js'

export const configured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY)
const sb = configured ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null

// Igual que en el Sudoku: así una cuenta sirve para los dos juegos
const EMAIL_DOMAIN = 'jugadores.sudoku-pato.app'
const toEmail = (username) => `${username}@${EMAIL_DOMAIN}`

function explain(error) {
  const msg = error?.message || ''
  if (/invalid login credentials/i.test(msg)) return 'Usuario o contraseña incorrectos.'
  if (/already registered|already exists/i.test(msg)) return 'Ese usuario ya existe. Elegí otro.'
  if (/database error saving new user/i.test(msg)) return 'No se pudo crear la cuenta. Puede que ese mail ya esté en uso.'
  if (/password should be at least/i.test(msg)) return 'La contraseña tiene que tener al menos 6 caracteres.'
  if (/fetch|network|load failed/i.test(msg)) return 'Sin conexión. Revisá internet y probá de nuevo.'
  return msg || 'Algo salió mal. Probá de nuevo.'
}
const check = ({ data, error }) => {
  if (error) throw new Error(explain(error))
  return data
}

// ---------- Cuenta ----------
export async function getSessionUser() {
  const { data } = await sb.auth.getSession()
  return data.session?.user ?? null
}
export function onAuthChange(cb) {
  const { data } = sb.auth.onAuthStateChange((_e, session) => cb(session?.user ?? null))
  return () => data.subscription.unsubscribe()
}
export async function signIn(raw, password) {
  return check(await sb.auth.signInWithPassword({ email: toEmail(normalizeUsername(raw)), password })).user
}
export async function signUp({ username: raw, password, firstName = '', lastName = '' }) {
  const username = normalizeUsername(raw)
  const invalid = validateSignUp({ username, password, firstName, lastName })
  if (invalid) throw new Error(invalid)
  const taken = check(await sb.from('profiles').select('id').eq('username', username).maybeSingle())
  if (taken) throw new Error('Ese usuario ya existe. Elegí otro.')
  const data = check(
    await sb.auth.signUp({
      email: toEmail(username),
      password,
      options: { data: { username, first_name: firstName.trim(), last_name: lastName.trim() } },
    })
  )
  if (!data.session) throw new Error('La cuenta se creó pero falta confirmarla. Probá entrar en un rato.')
  return data.user
}
export const signOut = () => sb.auth.signOut()

// ---------- Google ----------
// Vuelve a la misma página de la app (sirve igual publicada que en pruebas locales)
const backHere = () => window.location.origin + window.location.pathname

/** Entrar (o crear la cuenta) con Google: lleva a la pantalla de Google y vuelve logueado. */
export async function signInWithGoogle() {
  check(await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: backHere() } }))
}

/** Suma Google a la cuenta actual, para después poder entrar con cualquiera de los dos. */
export async function linkGoogle() {
  check(await sb.auth.linkIdentity({ provider: 'google', options: { redirectTo: backHere() } }))
}

/** Cómo entra esta cuenta: con contraseña, con Google o con los dos. */
export async function authInfo() {
  const { data } = await sb.auth.getUser()
  const ids = data.user?.identities ?? []
  const google = ids.find((i) => i.provider === 'google')
  return {
    password: ids.some((i) => i.provider === 'email'),
    google: Boolean(google),
    googleEmail: google?.identity_data?.email ?? null,
  }
}

// ---------- Cuenta (Edge Function "cuenta", la misma del Trucazo y el Sudokazo) ----------
async function account(op, payload = {}) {
  const { data, error } = await sb.functions.invoke('cuenta', { body: { op, ...payload }, region: FunctionRegion.UsWest2 })
  if (error) {
    let msg = error.message
    try {
      msg = (await error.context.json()).error ?? msg
    } catch {
      /* respuesta sin JSON */
    }
    throw new Error(explain({ message: msg }))
  }
  return data
}

/** Mi mail (solo lo ve el dueño) y si está confirmado. email '' si no cargó ninguno. */
export async function getMyEmail(userId) {
  const row = check(await sb.from('account_emails').select('email, verified').eq('user_id', userId).maybeSingle())
  return { email: row?.email ?? '', verified: Boolean(row?.verified) }
}
/** Manda un código para cargar o cambiar el mail de mi cuenta. */
export async function sendEmailCode(rawEmail) {
  const email = normalizeEmail(rawEmail)
  if (!email) throw new Error('Escribí tu mail.')
  const invalid = validateEmail(email)
  if (invalid) throw new Error(invalid)
  await account('email_code', { email })
  return email
}
/** Con el código, el mail queda guardado y confirmado. */
export async function confirmEmail(email, code) {
  await account('email_verify', { email: normalizeEmail(email), code })
  return { email: normalizeEmail(email), verified: true }
}
/** Cambia la contraseña: el servidor comprueba la actual, la cambia y avisa por mail (si tiene uno confirmado). */
export async function changePassword(_username, current, next) {
  if (next.length < 6) throw new Error('La contraseña nueva tiene que tener al menos 6 caracteres.')
  await account('password_change', { current, next })
}
/** Edita mi nombre y apellido (son los mismos en todos los juegos). */
export async function updateMyProfile(userId, { first_name, last_name }) {
  const clean = (x) => (x ?? '').trim() || null
  if ((first_name ?? '').length > 40 || (last_name ?? '').length > 40) throw new Error('Nombre y apellido: hasta 40 caracteres cada uno.')
  return check(
    await sb.from('profiles').update({ first_name: clean(first_name), last_name: clean(last_name) }).eq('id', userId).select().single()
  )
}

// ---------- Perfil del Chinchonazo ----------
/** Biografía y redes de tu perfil (las ve todo el mundo). */
export async function updateMyBio(userId, { bio, links }) {
  return check(
    await sb.from('profiles').update({ chinchon_bio: bio || null, chinchon_links: links }).eq('id', userId).select().single()
  )
}
/** Perfil privado: tus estadísticas solo las ven tus amigos. */
export async function setPrivate(userId, on) {
  return check(await sb.from('profiles').update({ chinchon_private: on }).eq('id', userId).select().single())
}
/** Cuántos amigos tiene un jugador. */
export async function friendCount(userId) {
  return check(await sb.rpc('truco_friend_count', { p_user: userId })) ?? 0
}
/** Ficha de chinchón de un jugador: puntos, puesto y (si no es privado) ganadas, jugadas y racha. */
export async function playerCard(userId) {
  const rows = check(await sb.rpc('chinchon_card', { p_user: userId }))
  const r = rows?.[0] ?? {}
  const num = (x) => (x === null || x === undefined ? null : Number(x))
  return { points: Number(r.points ?? 0), wins: num(r.wins), played: num(r.played), streak: num(r.streak), pos: num(r.pos), private: Boolean(r.private) }
}

// ---------- Ayuda (va a la misma tabla del Trucazo, marcado como del Chinchonazo) ----------
export async function sendReport(message, context = {}) {
  const user = (await sb.auth.getUser()).data.user
  check(await sb.from('truco_reports').insert({ user_id: user?.id, message: message.trim(), context, game: 'chinchonazo' }))
}

export async function getProfile(id) {
  return check(await sb.from('profiles').select('*').eq('id', id).single())
}
export async function profilesByIds(ids) {
  if (!ids.length) return []
  return check(await sb.from('profiles').select('id, username, first_name, last_name, avatar_url, chinchon_collection').in('id', ids))
}
export async function uploadAvatar(userId, file) {
  const blob = await resizeImage(file)
  const path = `${userId}/avatar.jpg`
  check(await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' }))
  const url = `${sb.storage.from('avatars').getPublicUrl(path).data.publicUrl}?v=${Date.now()}`
  return check(await sb.from('profiles').update({ avatar_url: url }).eq('id', userId).select().single())
}

// ---------- Amigos ----------
/** Busca jugadores por usuario, nombre o apellido. */
export async function searchUsers(query, myId) {
  const q = query.trim().replace(/[%,()]/g, '')
  if (q.length < 2) return []
  const rows = check(
    await sb
      .from('profiles')
      .select('id, username, first_name, last_name, avatar_url')
      .or(`username.ilike.%${q}%,first_name.ilike.%${q}%,last_name.ilike.%${q}%`)
      .neq('id', myId)
      .order('username')
      .limit(20)
  )
  return rows
}

/** Amigos, pedidos recibidos y enviados. */
export async function friendsData(myId) {
  const rows = check(
    await sb
      .from('friendships')
      .select('id, requester, addressee, status')
      .or(`requester.eq.${myId},addressee.eq.${myId}`)
  )
  const otherOf = (r) => (r.requester === myId ? r.addressee : r.requester)
  const profiles = await profilesByIds([...new Set(rows.map(otherOf))])
  const byId = Object.fromEntries(profiles.map((p) => [p.id, p]))
  const out = { friends: [], incoming: [], outgoing: [] }
  for (const r of rows) {
    const item = { friendshipId: r.id, profile: byId[otherOf(r)] }
    if (!item.profile) continue
    if (r.status === 'accepted') out.friends.push(item)
    else if (r.addressee === myId) out.incoming.push(item)
    else out.outgoing.push(item)
  }
  return out
}

export async function sendFriendRequest(myId, otherId) {
  check(await sb.from('friendships').insert({ requester: myId, addressee: otherId }))
}
export async function acceptFriend(friendshipId) {
  check(await sb.from('friendships').update({ status: 'accepted' }).eq('id', friendshipId))
}
export async function removeFriendship(friendshipId) {
  check(await sb.from('friendships').delete().eq('id', friendshipId))
}

/** Avisa cuando cambia algún pedido de amistad mío (recibido o enviado). */
export function subscribeFriendships(myId, cb) {
  const channel = sb
    .channel(`friendships-${myId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: `addressee=eq.${myId}` }, cb)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'friendships', filter: `requester=eq.${myId}` }, cb)
    .subscribe()
  return () => sb.removeChannel(channel)
}

// ---------- Partidas online ----------
async function server(op, payload = {}) {
  // Se ejecuta en la misma región que la base de datos: cada jugada hace menos viajes largos
  const { data, error } = await sb.functions.invoke('chinchon', { body: { op, ...payload }, region: FunctionRegion.UsWest2 })
  if (error) {
    let msg = error.message
    try {
      msg = (await error.context.json()).error ?? msg
    } catch {
      /* respuesta sin JSON */
    }
    throw new Error(explain({ message: msg }))
  }
  return data
}

export const createRoom = (opts) => server('create', opts).then((d) => d.view)
export const joinRoom = (where) => server('join', where).then((d) => d.view)
export const declineRoom = (roomId) => server('decline', { roomId })
export const startRoom = (roomId) => server('start', { roomId }).then((d) => d.view)
/** Levantarse de una sala que todavía no arrancó. */
export const leaveRoom = (roomId) => server('leave', { roomId })
export const actRoom = (roomId, action) => server('act', { roomId, action }).then((d) => d.view)
export const dismissRoom = (roomId) => server('dismiss', { roomId })
export const timeoutRoom = (roomId) => server('timeout', { roomId }).then((d) => d.view)

/** Mesas públicas (esperando gente o en juego) que se movieron en los últimos 45 minutos. */
export async function openTables() {
  const since = new Date(Date.now() - 45 * 60 * 1000).toISOString()
  return check(
    await sb.from('chinchon_lobby').select('*').gt('updated_at', since).order('created_at', { ascending: false }).limit(60)
  )
}

/** Avisa cuando cambia la lista de mesas. */
export function subscribeLobby(cb) {
  const channel = sb
    .channel('chinchon-lobby')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chinchon_lobby' }, () => cb())
    .subscribe()
  return () => sb.removeChannel(channel)
}

/** Mi vista de una partida (por si se perdió algún aviso en tiempo real). */
export async function getRoomView(roomId, myId) {
  const row = check(await sb.from('chinchon_views').select('view').eq('room_id', roomId).eq('user_id', myId).maybeSingle())
  return row?.view ?? null
}

/** Mis partidas (invitaciones, en juego y terminadas). */
export async function myRooms(myId) {
  const rows = check(
    await sb.from('chinchon_views').select('view').eq('user_id', myId).order('updated_at', { ascending: false }).limit(30)
  )
  return rows.map((r) => r.view)
}

/** Avisa cada vez que cambia alguna de mis partidas. */
export function subscribeRooms(myId, cb) {
  const channel = sb
    .channel(`chinchon-views-${myId}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'chinchon_views', filter: `user_id=eq.${myId}` }, (p) => {
      if (p.new?.view) cb(p.new.view)
    })
    .subscribe()
  return () => sb.removeChannel(channel)
}

// ---------- Ranking ----------
/** scope: 'global' | 'friends'; period: 'month' | 'all'. Incluye siempre mi fila. */
/** Puntos históricos (y nivel) de varios jugadores: { [id]: { points, wins, played } }. */
export async function pointsByIds(ids) {
  if (!ids.length) return {}
  const rows = check(await sb.rpc('chinchon_points', { p_ids: ids }))
  return Object.fromEntries(rows.map((r) => [r.user_id, { points: Number(r.points), wins: Number(r.wins), played: Number(r.played) }]))
}

export async function chinchonRanking(scope = 'global', period = 'month') {
  return check(await sb.rpc('chinchon_ranking', { p_scope: scope, p_period: period, lim: 50 }))
}

// ---------- Chincoins ----------
/** Mi saldo de chincoins. */
export async function wallet() {
  const rows = check(await sb.from('chinchon_wallets').select('balance'))
  return rows[0]?.balance ?? 0
}
/** Ganaste contra la máquina: la base decide cuánto suma (y aplica el tope diario) → { amount, reason, balance, left_today }. */
export async function awardCoins({ players, limit }) {
  return check(await sb.rpc('chinchon_award', { p_players: players, p_limit: limit }))
}
/** Mis últimos movimientos de chincoins, del más nuevo al más viejo. */
export async function coinHistory(limit = 50) {
  return check(
    await sb.from('chinchon_coin_log').select('amount, base, reason, ref, created_at').order('created_at', { ascending: false }).limit(limit)
  )
}
/** Chincoins que me dio una partida online (null si todavía no se anotaron o no correspondían). */
export async function onlineCoins(roomId, myId) {
  const row = check(
    await sb
      .from('chinchon_coin_log')
      .select('amount, base')
      .eq('ref', roomId)
      .eq('user_id', myId)
      .in('reason', ['online', 'online-perdida'])
      .maybeSingle()
  )
  return row ? { amount: row.amount, mult: 1 } : null
}
/** Puntos de ranking que me dio una partida online (null si todavía no se anotaron o no contaba). */
export async function matchPoints(roomId, myId) {
  const row = check(
    await sb.from('chinchon_results').select('points, won, chinchon, abandoned').eq('room_id', roomId).eq('user_id', myId).maybeSingle()
  )
  if (!row) return null
  const [all] = await Promise.all([pointsByIds([myId])])
  return { ...row, points_after: all[myId]?.points ?? row.points }
}

// ---------- Colección y tienda ----------
/** Lo que elegís usar (baraja y mesa). */
export async function setMyCollection(userId, collection) {
  return check(await sb.from('profiles').update({ chinchon_collection: collection }).eq('id', userId).select().single())
}
/** Lo que compraste (lo de regalo viene con la app). */
export async function myItems() {
  const { data } = await sb.auth.getSession()
  const uid = data.session?.user?.id
  if (!uid) return []
  return check(await sb.from('chinchon_items').select('kind, item_id, source, created_at').eq('user_id', uid))
}
/** Lo que hay en la tienda: [{ kind, item_id, price, sale_price }]. */
export async function shopItems() {
  return check(await sb.from('chinchon_shop').select('kind, item_id, price, sale_price').eq('active', true).order('price'))
}
/** Comprar con chincoins → { balance, paid }. */
export async function buyItem(kind, itemId) {
  return check(await sb.rpc('chinchon_buy', { p_kind: kind, p_item: itemId }))
}
