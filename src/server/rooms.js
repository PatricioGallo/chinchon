// Salas online: la lógica que corre en el servidor (y en el servidor simulado).
// La sala guarda el partido completo (con todas las cartas); a cada jugador
// solo se le manda su vista (viewFor), así nadie puede ver cartas ajenas.
//
// Dos tipos de mesa:
// - privada: para jugar con amigos. Se invita o se pasa el código; la compu puede completar.
// - pública: aparece en la lista de mesas. Se juega de 2 a 6 personas (sin compu): con dos
//   ya se puede arrancar, y si alguien se sienta con la partida empezada entra en la mano
//   siguiente con el puntaje del que más tiene. Quien se levanta deja el lugar libre.
//
// Jugadores de la casa: asientos de persona con la marca `bot` (los juega el servidor).
// La marca nunca sale del servidor: para los demás son jugadores como cualquiera.

import { createMatch, deal, apply, legalActions, viewFor, joinSeat, removeSeat, activeSeats } from '../engine/game.js'
import { chooseAction } from '../engine/ai.js'

const clone = (x) => JSON.parse(JSON.stringify(x))

/** Tiempo para cada jugada. Si se acaba, la compu juega por quien no jugó. */
export const TURN_MS = 30000
/** En las mesas públicas, a quien se le acaba el tiempo tantas veces seguidas se lo levanta de la mesa. */
export const MAX_STRIKES = 3
export const MAX_PLAYERS = 6
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function newCode(random = Math.random) {
  return Array.from({ length: 5 }, () => CODE_CHARS[Math.floor(random() * CODE_CHARS.length)]).join('')
}

export const isPublic = (room) => room.visibility === 'public'

/**
 * Crea una sala.
 * @param seats      (privadas) lista por asiento: { userId } invitado, 'cpu' o null (libre para quien tenga el código)
 * @param visibility 'private' | 'public'
 * @param hostBot    el anfitrión es de la casa
 * El anfitrión arranca en el asiento 0.
 */
export function createRoom({ id, code, hostId, players = 2, limit = 100, seats, visibility = 'private', hostBot = false, now = Date.now() }) {
  players = Number(players)
  if (!(players >= 2 && players <= MAX_PLAYERS)) throw new Error('Se juega de 2 a 6')
  const pub = visibility === 'public'
  const list = Array.from({ length: players }, (_, s) => (s === 0 ? { userId: hostId } : pub ? null : seats?.[s] ?? null))
  const room = {
    id,
    code,
    hostId,
    players,
    limit: [100, 75, 50, 25].includes(Number(limit)) ? Number(limit) : 100,
    visibility: pub ? 'public' : 'private',
    status: 'waiting', // waiting | playing | finished | cancelled
    seats: list.map((x) =>
      x === 'cpu' ? { type: 'cpu' } : x?.userId ? { type: 'user', userId: x.userId, joined: x.userId === hostId } : { type: 'open' }
    ),
    gone: [], // los que se levantaron de una mesa pública (abandonaron)
    strikes: {},
    match: null,
    version: 0,
    turnAt: now,
    createdAt: now,
  }
  if (hostBot) room.seats[0].bot = true
  return maybeStart(room)
}

export const seatOf = (room, userId) => room.seats.findIndex((s) => s.type === 'user' && s.userId === userId)
export const invitedUserIds = (room) => room.seats.filter((s) => s.type === 'user').map((s) => s.userId)
/** Personas (no de la casa) que tienen vista de la sala. */
export const viewerIds = (room) => room.seats.filter((s) => s.type === 'user' && !s.bot).map((s) => s.userId)
export const memberIds = (room) => room.seats.filter((s) => s.type === 'user' && s.joined).map((s) => s.userId)
const peopleIn = (room) => room.seats.filter((s) => s.type === 'user' && s.joined && !s.bot).length
const isAuto = (s) => s.type === 'cpu' || (s.type === 'user' && s.bot)

function startMatch(room) {
  const empty = room.seats.map((s, i) => (s.type === 'open' ? i : -1)).filter((i) => i >= 0)
  room.status = 'playing'
  room.startedAt = room.turnAt ?? Date.now()
  room.match = deal(createMatch({ players: room.players, limit: room.limit ?? 100, empty }))
  runCpu(room)
  return room
}

function maybeStart(room) {
  if (room.status === 'waiting' && room.seats.every((s) => s.type === 'cpu' || (s.type === 'user' && s.joined))) startMatch(room)
  return room
}

/**
 * Se suma a la sala: si estaba invitado ocupa su asiento; si no, el primero libre.
 * En las públicas también se puede con la partida empezada (juega desde la mano siguiente).
 * Si el anfitrión es de la casa, la partida arranca apenas se sienta una persona.
 */
export function joinRoom(prev, userId, now = Date.now(), { bot = false } = {}) {
  if (prev.fake) return joinFake(prev, userId, now, { bot })
  const room = clone(prev)
  if ((room.gone ?? []).includes(userId)) throw new Error('Te levantaste de esta mesa: no podés volver a sentarte')
  let seat = seatOf(room, userId)
  if (seat !== -1 && room.seats[seat].joined) return room // ya estaba sentado
  if (room.status === 'playing' && isPublic(room)) {
    seat = room.seats.findIndex((s) => s.type === 'open')
    if (seat === -1) throw new Error('La mesa está completa')
    if (room.match.winner !== null) throw new Error('La partida ya terminó')
    room.seats[seat] = { type: 'user', userId, joined: true, ...(bot ? { bot: true } : {}) }
    room.match = joinSeat(room.match, seat)
    room.version++
    return room
  }
  if (room.status !== 'waiting') throw new Error('La partida ya empezó')
  if (seat === -1) {
    seat = room.seats.findIndex((s) => s.type === 'open')
    if (seat === -1) throw new Error('La sala está completa')
    room.seats[seat] = { type: 'user', userId, joined: true, ...(bot ? { bot: true } : {}) }
  } else room.seats[seat].joined = true
  room.version++
  room.turnAt = now
  maybeStart(room)
  // Mesa de la casa: con una persona sentada ya se juega
  if (room.status === 'waiting' && isPublic(room) && room.seats[0]?.bot && !bot) startMatch(room)
  return room
}

/** Rechazar una invitación: el asiento lo ocupa la compu. */
export function declineRoom(prev, userId, now = Date.now()) {
  const room = clone(prev)
  const seat = seatOf(room, userId)
  if (seat <= 0 || room.status !== 'waiting') throw new Error('No hay invitación para rechazar')
  room.seats[seat] = { type: 'cpu' }
  room.version++
  room.turnAt = now
  return maybeStart(room)
}

/**
 * El anfitrión arranca sin esperar a que se llene.
 * Privada: la compu completa los lugares. Pública: se juega con los que están (al menos dos).
 */
export function startRoom(prev, userId, now = Date.now()) {
  const room = clone(prev)
  if (room.hostId !== userId) throw new Error('Solo el anfitrión puede arrancar')
  if (room.status !== 'waiting') throw new Error('La partida ya empezó')
  if (isPublic(room)) {
    if (memberIds(room).length < 2) throw new Error('Hacen falta al menos dos jugadores para arrancar')
    room.seats = room.seats.map((s) => (s.type === 'user' && s.joined ? s : { type: 'open' }))
    room.version++
    room.turnAt = now
    return startMatch(room)
  }
  room.seats = room.seats.map((s) => (s.type === 'user' && s.joined ? s : { type: 'cpu' }))
  room.version++
  room.turnAt = now
  return maybeStart(room)
}
/** Nombre viejo (lo usan los tests y el servidor simulado). */
export const startWithCpu = startRoom

/** Pasa el anfitrión a otra persona sentada (si queda alguna). */
function passHost(room, leaving) {
  if (room.hostId !== leaving) return
  const next = room.seats.find((s) => s.type === 'user' && s.joined && s.userId !== leaving && !s.bot)
    ?? room.seats.find((s) => s.type === 'user' && s.joined && s.userId !== leaving)
  if (next) room.hostId = next.userId
}

/** Levantarse de una sala que todavía no arrancó. */
export function leaveWaiting(prev, userId, now = Date.now()) {
  const room = clone(prev)
  if (room.status !== 'waiting') throw new Error('La partida ya empezó')
  const seat = seatOf(room, userId)
  if (seat === -1) throw new Error('No estás en esta partida')
  if (!isPublic(room) && room.hostId === userId) {
    room.status = 'cancelled'
    room.leftBy = userId
  } else {
    room.seats[seat] = { type: 'open' }
    passHost(room, userId)
    if (!peopleIn(room)) room.status = 'cancelled'
  }
  room.version++
  room.turnAt = now
  return room
}

/** Juega la compu (y los de la casa) en sus asientos hasta que le toque a una persona. */
function runCpu(room, random = Math.random) {
  let guard = 0
  while (room.match && room.match.winner === null && !room.match.hand.finished && guard++ < 3000) {
    const seat = room.seats.findIndex((s, i) => isAuto(s) && legalActions(room.match, i).length)
    if (seat === -1) break
    const action = chooseAction(viewFor(room.match, seat), seat, random)
    room.match = apply(room.match, seat, action)
  }
}

/** En una pública: la persona se levanta, su lugar queda libre y cuenta como abandono. */
function standUp(room, seat) {
  const uid = room.seats[seat].userId
  room.gone = [...new Set([...(room.gone ?? []), uid])]
  room.seats[seat] = { type: 'open' }
  room.match = removeSeat(room.match, seat)
  passHost(room, uid)
  delete room.strikes?.[uid]
  if (room.match.winner === null && !peopleIn(room)) {
    // Solo quedan los de la casa: termina, gana el que menos puntos tiene
    const left = activeSeats(room.match)
    if (left.length) {
      room.match.winner = left.reduce((a, b) => (room.match.scores[b] < room.match.scores[a] ? b : a))
      room.match.hand.finished = true
    } else room.status = 'cancelled'
  }
  if (!room.seats.some((s) => s.type === 'user')) room.status = 'cancelled'
}

/** Acción de una persona: robar, tirar, cortar, irse o pasar a la mano siguiente. */
export function actRoom(prev, userId, action, now = Date.now()) {
  const room = clone(prev)
  if (room.status !== 'playing') throw new Error('La partida no está en juego')
  const seat = seatOf(room, userId)
  if (seat === -1) throw new Error('No estás en esta partida')
  if (action.type === 'next') {
    if (!room.match.hand.finished || room.match.winner !== null) throw new Error('La mano no terminó')
    room.match = deal(room.match)
  } else if (action.type === 'leave') {
    if (isPublic(room)) standUp(room, seat)
    else {
      // Quien se va deja su lugar a la compu; si no queda nadie, se termina
      room.seats[seat] = { type: 'cpu', leftBy: userId }
      room.leftBy = userId
      if (!memberIds(room).length) room.status = 'cancelled'
    }
  } else {
    room.match = apply(room.match, seat, action)
    if (room.strikes) delete room.strikes[userId]
  }
  if (room.status === 'playing') runCpu(room)
  if (room.status === 'playing' && room.match?.winner !== null && room.match?.winner !== undefined) room.status = 'finished'
  room.version++
  room.turnAt = now
  return room
}

/**
 * Se acabó el tiempo: la compu hace la jugada de quien no jugó (o reparte la mano siguiente).
 * Lo puede pedir cualquiera de la partida, así no se traba si alguien cerró la app.
 * En las públicas, a la tercera vez seguida se lo levanta de la mesa.
 */
export function timeoutRoom(prev, userId, now = Date.now()) {
  const room = clone(prev)
  if (room.status !== 'playing') throw new Error('La partida no está en juego')
  if (seatOf(room, userId) === -1) throw new Error('No estás en esta partida')
  if (now - (room.turnAt ?? 0) < TURN_MS - 1500) throw new Error('Todavía hay tiempo para jugar')
  const m = room.match
  if (m.hand.finished) {
    if (m.winner === null) room.match = deal(m)
  } else {
    const seat = room.seats.findIndex((s, i) => s.type === 'user' && !s.bot && legalActions(m, i).length)
    if (seat !== -1) {
      const uid = room.seats[seat].userId
      room.strikes ??= {}
      room.strikes[uid] = (room.strikes[uid] ?? 0) + 1
      if (isPublic(room) && room.strikes[uid] >= MAX_STRIKES) {
        standUp(room, seat)
      } else {
        room.match = apply(m, seat, chooseAction(viewFor(m, seat), seat))
        room.match.log.push({ t: 'timeout', seat })
        room.match.moves = (room.match.moves ?? 0) + 1
      }
    }
  }
  if (room.status === 'playing') runCpu(room)
  if (room.status === 'playing' && room.match.winner !== null) room.status = 'finished'
  room.version++
  room.turnAt = now
  return room
}

/**
 * Partida pública trabada (las personas cerraron la app): se termina como está.
 * Gana el que menos puntos tiene de los que siguen.
 */
export function finishStale(prev, now = Date.now()) {
  const room = clone(prev)
  if (room.status !== 'playing' || !room.match) return room
  const left = activeSeats(room.match)
  if (!left.length) room.status = 'cancelled'
  else {
    room.match.winner = left.reduce((a, b) => (room.match.scores[b] < room.match.scores[a] ? b : a))
    room.match.hand.finished = true
    room.status = 'finished'
  }
  room.version++
  room.turnAt = now
  return room
}

// ---------- Mesas "en juego" de la casa ----------
// Para que la lista no esté vacía: mesas de jugadores de la casa que van sumando puntos
// mano a mano (sin cartas). Si una persona se sienta, la mesa se vuelve de verdad con esos puntajes.

export function createFake({ id, code, hostId, botIds, players, limit = 100, now = Date.now() }) {
  const seats = Array.from({ length: players }, (_, i) =>
    i < botIds.length ? { type: 'user', userId: botIds[i], joined: true, bot: true } : { type: 'open' }
  )
  return {
    id,
    code,
    hostId,
    players,
    limit,
    visibility: 'public',
    status: 'playing',
    fake: { scores: seats.map(() => 0), out: seats.map((s) => s.type === 'open'), reenganche: seats.map(() => false), handNo: 1 },
    seats,
    gone: [],
    strikes: {},
    match: null,
    version: 0,
    turnAt: now,
    createdAt: now,
  }
}

/** Termina una "mano" de una mesa de la casa: a cada uno le suma lo que le quedó. */
export function fakeHand(prev, now = Date.now(), random = Math.random) {
  const room = clone(prev)
  const f = room.fake
  const live = f.scores.map((_, i) => i).filter((i) => !f.out[i])
  const cutter = live[Math.floor(random() * live.length)]
  for (const i of live) {
    if (i === cutter) f.scores[i] += random() < 0.15 ? -10 : Math.floor(random() * 6)
    else f.scores[i] += Math.floor(random() ** 1.4 * 42)
  }
  const stillIn = live.filter((i) => f.scores[i] <= room.limit)
  const top = stillIn.length ? Math.max(...stillIn.map((i) => f.scores[i])) : 0
  for (const i of live) {
    if (f.scores[i] <= room.limit) continue
    if (!f.reenganche[i] && stillIn.length >= 2) {
      f.reenganche[i] = true
      f.scores[i] = top
    } else f.out[i] = true
  }
  f.handNo++
  const left = f.scores.map((_, i) => i).filter((i) => !f.out[i])
  if (left.length <= 1) {
    room.status = 'finished' // sin `match`: no cuenta para el ranking
    room.fakeWinner = left[0] ?? cutter
  }
  room.version++
  room.turnAt = now
  return room
}

/** Alguien se sienta en una mesa de la casa en juego: se arma la partida de verdad con los puntajes que hay. */
function joinFake(prev, userId, now, { bot }) {
  const room = clone(prev)
  if (room.status !== 'playing') throw new Error('La partida ya terminó')
  const seat = room.seats.findIndex((s) => s.type === 'open')
  if (seat === -1) throw new Error('La mesa está completa')
  const f = room.fake
  const empty = room.seats.map((s, i) => (s.type === 'open' ? i : -1)).filter((i) => i >= 0)
  let m = createMatch({ players: room.players, limit: room.limit, empty })
  m.scores = f.scores.map((x, i) => (empty.includes(i) ? 0 : x))
  m.reenganche = f.reenganche.slice()
  m.out = f.out.map((o, i) => o || empty.includes(i))
  m.handNo = f.handNo - 1
  m.dealer = Math.floor(Math.random() * room.players)
  room.seats[seat] = { type: 'user', userId, joined: true, ...(bot ? { bot: true } : {}) }
  m = joinSeat(m, seat)
  room.match = deal(m) // el que entra arranca con el puntaje del que más tiene
  delete room.fake
  room.version++
  room.turnAt = now
  runCpu(room)
  return room
}

// ---------- Lista de mesas ----------

/** La fila de la lista de mesas públicas (sin cartas): quién está y cuántos puntos tiene. */
export function lobbyEntry(room) {
  if (!isPublic(room) || !['waiting', 'playing'].includes(room.status)) return null
  const scores = room.fake?.scores ?? room.match?.scores
  const out = room.fake?.out ?? room.match?.out
  const seats = room.seats.map((s, i) =>
    s.type === 'user'
      ? {
          userId: s.userId,
          score: scores?.[i] ?? 0,
          out: Boolean(out?.[i]) && !room.match?.joining?.[i],
          joining: Boolean(room.match?.joining?.[i]),
          reenganche: Boolean((room.fake?.reenganche ?? room.match?.reenganche)?.[i]),
        }
      : null
  )
  const taken = seats.filter(Boolean).length
  if (room.status === 'playing' && room.match?.winner !== null && room.match?.winner !== undefined) return null
  return {
    room_id: room.id,
    host_id: room.hostId,
    players: room.players,
    limit_pts: room.limit ?? 100,
    status: room.status,
    taken,
    hand_no: room.fake?.handNo ?? room.match?.handNo ?? 0,
    seats,
  }
}

/** Lo que ve cada jugador: datos de la sala + su vista del partido. */
export function viewForUser(room, userId) {
  const seat = seatOf(room, userId)
  return {
    id: room.id,
    code: room.code,
    players: room.players,
    limit: room.limit ?? 100,
    visibility: room.visibility ?? 'private',
    hostId: room.hostId,
    status: room.status,
    seats: room.seats.map(({ bot, ...rest }) => rest), // la marca de la casa no sale del servidor
    mySeat: seat,
    version: room.version,
    match: room.match && seat !== -1 ? viewFor(room.match, seat) : null,
    leftBy: room.leftBy ?? null,
    turnAt: room.turnAt ?? null,
  }
}
