import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  createRoom,
  joinRoom,
  actRoom,
  startRoom,
  leaveWaiting,
  timeoutRoom,
  viewForUser,
  lobbyEntry,
  createFake,
  fakeHand,
  finishStale,
  TURN_MS,
} from '../src/server/rooms.js'
import { legalActions } from '../src/engine/game.js'
import { chooseAction } from '../src/engine/ai.js'
import { levelOf, LEVEL_MIN, MAX_LEVEL } from '../src/server/levels.js'

/** Juega por las personas hasta que termine la mano actual. */
function playHand(room, t = 0) {
  for (let i = 0; i < 2000 && room.status === 'playing' && !room.match.hand.finished; i++) {
    const seat = room.seats.findIndex((s, k) => s.type === 'user' && legalActions(room.match, k).length)
    assert.notEqual(seat, -1)
    const uid = room.seats[seat].userId
    room = actRoom(room, uid, chooseAction(viewForUser(room, uid).match, seat), (t += 10))
  }
  return room
}

test('pública: con dos ya se arranca y quedan lugares libres', () => {
  let room = createRoom({ id: 'r', code: 'AAAAA', hostId: 'a', players: 6, visibility: 'public', now: 0 })
  assert.equal(room.status, 'waiting')
  assert.throws(() => startRoom(room, 'a', 0), /dos jugadores/)
  room = joinRoom(room, 'b', 0)
  assert.throws(() => startRoom(room, 'b', 0), /anfitrión/)
  room = startRoom(room, 'a', 0)
  assert.equal(room.status, 'playing')
  assert.deepEqual(room.match.empty, [false, false, true, true, true, true])
  assert.equal(room.match.hand.hands[2].length, 0)
  const e = lobbyEntry(room)
  assert.equal(e.taken, 2)
  assert.equal(e.players, 6)
})

test('pública: quien se sienta en medio entra la mano siguiente con el puntaje más alto', () => {
  let room = createRoom({ id: 'r', code: 'AAAAA', hostId: 'a', players: 4, visibility: 'public', now: 0 })
  room = joinRoom(room, 'b', 0)
  room = startRoom(room, 'a', 0)
  room = playHand(room)
  // Puede que alguien haya hecho chinchón en la primera mano: en ese caso no hay nada más que probar
  if (room.status !== 'playing') return
  room = joinRoom(room, 'c', 0)
  const seat = room.seats.findIndex((s) => s.userId === 'c')
  assert.equal(room.match.joining[seat], true)
  assert.equal(lobbyEntry(room).seats[seat].joining, true)
  const top = Math.max(room.match.scores[0], room.match.scores[1])
  room = actRoom(room, 'a', { type: 'next' }, 100)
  assert.equal(room.match.scores[seat], top)
  assert.equal(room.match.out[seat], false)
  assert.equal(room.match.hand.hands[seat].length, 7)
  assert.throws(() => joinRoom(room, 'a', 0) && joinRoom(joinRoom(room, 'd', 0), 'e', 0), /completa/)
})

test('pública: si se levanta uno y queda uno solo, gana; el que se fue no puede volver', () => {
  let room = createRoom({ id: 'r', code: 'AAAAA', hostId: 'a', players: 3, visibility: 'public', now: 0 })
  room = joinRoom(room, 'b', 0)
  room = startRoom(room, 'a', 0)
  room = actRoom(room, 'a', { type: 'leave' }, 10)
  assert.equal(room.status, 'finished')
  assert.equal(room.seats[room.match.winner].userId, 'b')
  assert.deepEqual(room.gone, ['a'])
  assert.equal(room.hostId, 'b')
})

test('pública: tres jugadas sin jugar y se lo levanta de la mesa', () => {
  let room = createRoom({ id: 'r', code: 'AAAAA', hostId: 'a', players: 3, visibility: 'public', now: 0 })
  room = joinRoom(room, 'b', 0)
  room = joinRoom(room, 'c', 0)
  assert.equal(room.status, 'playing') // se llenó: arranca sola
  let t = 0
  for (let i = 0; i < 40 && room.status === 'playing' && room.gone.length === 0; i++) {
    if (room.match.hand.finished) {
      room = actRoom(room, 'b', { type: 'next' }, (t += TURN_MS))
      continue
    }
    const seat = room.match.hand.turn
    if (room.seats[seat].userId === 'a') room = timeoutRoom(room, 'b', (t += TURN_MS))
    else {
      const uid = room.seats[seat].userId
      room = actRoom(room, uid, chooseAction(viewForUser(room, uid).match, seat), (t += TURN_MS))
    }
  }
  assert.ok(room.gone.includes('a'))
  assert.equal(room.seats[0].type, 'open')
})

test('pública de la casa: arranca apenas se sienta una persona y juegan los de la casa', () => {
  let room = createRoom({ id: 'r', code: 'AAAAA', hostId: 'bot1', players: 4, visibility: 'public', hostBot: true, now: 0 })
  room = joinRoom(room, 'bot2', 0, { bot: true })
  assert.equal(room.status, 'waiting')
  room = joinRoom(room, 'p', 0)
  assert.equal(room.status, 'playing')
  // Le toca a la persona (los de la casa ya jugaron)
  assert.ok(legalActions(room.match, 2).length > 0 || room.match.hand.finished)
  assert.equal(viewForUser(room, 'p').seats.some((s) => 'bot' in s), false)
  room = finishStale(room, 1)
  assert.equal(room.status, 'finished')
})

test('salir de la sala de espera', () => {
  let room = createRoom({ id: 'r', code: 'AAAAA', hostId: 'a', players: 4, visibility: 'public', now: 0 })
  room = joinRoom(room, 'b', 0)
  room = leaveWaiting(room, 'a', 0)
  assert.equal(room.hostId, 'b')
  room = leaveWaiting(room, 'b', 0)
  assert.equal(room.status, 'cancelled')
})

test('mesa en juego de la casa: suma manos, se puede entrar y se vuelve de verdad', () => {
  let room = createFake({ id: 'f', code: 'FFFFF', hostId: 'x', botIds: ['x', 'y', 'z'], players: 4, now: 0 })
  room = fakeHand(room, 1)
  assert.ok(lobbyEntry(room).seats[0].score !== undefined)
  const top = Math.max(...room.fake.scores.filter((_, i) => !room.fake.out[i] && i < 3))
  room = joinRoom(room, 'p', 2)
  assert.equal(room.fake, undefined)
  assert.equal(room.match.scores[3], top)
  // Y termina como cualquier partida
  let t = 10
  for (let i = 0; i < 200 && room.status === 'playing'; i++) {
    if (room.match.hand.finished) room = actRoom(room, 'p', { type: 'next' }, (t += 10))
    else room = playHand(room, t)
  }
  assert.equal(room.status, 'finished')
})

test('mesa en juego de la casa: termina sola', () => {
  let room = createFake({ id: 'f', code: 'FFFFF', hostId: 'x', botIds: ['x', 'y'], players: 2, now: 0 })
  for (let i = 0; i < 500 && room.status === 'playing'; i++) room = fakeHand(room, i)
  assert.equal(room.status, 'finished')
  assert.equal(room.match, null)
})

test('niveles', () => {
  assert.equal(levelOf(0).level, 1)
  assert.equal(levelOf(0).name, 'Mirón')
  assert.equal(levelOf(LEVEL_MIN[1]).level, 2)
  assert.equal(levelOf(1e9).level, MAX_LEVEL)
  assert.equal(levelOf(1e9).name, 'Chinchón')
  assert.equal(levelOf(1e9).card, '12o')
  for (let i = 1; i < LEVEL_MIN.length; i++) assert.ok(LEVEL_MIN[i] > LEVEL_MIN[i - 1])
})
