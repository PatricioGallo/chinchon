// Servidor del chinchón online (Supabase Edge Function).
// Reparte, valida cada jugada con el mismo motor que la app y juega la compu.
// Guarda el estado completo en chinchon_rooms (privado) y a cada jugador
// le escribe solo su vista en chinchon_views (que le llega en tiempo real).
// Las mesas públicas se listan en chinchon_lobby (sin cartas: quién está y cuántos puntos lleva).
//
// Jugadores de la casa: cuentas normales que juega el servidor (tabla chinchon_bots).
// Un trabajo programado llama a op 'bots_tick' cada 30 segundos: mantiene la lista de mesas
// con movimiento, sienta a alguien de la casa con quien espera solo y cierra partidas trabadas.
// La marca de la casa nunca sale del servidor.
//
// Al desplegar se suben también: server/rooms.js, server/levels.js, engine/game.js, engine/cards.js, engine/ai.js
// La app la llama en la región us-west-2, la misma de la base, para que cada jugada sea rápida.

import { createClient } from 'npm:@supabase/supabase-js@2'
import {
  createRoom,
  joinRoom,
  declineRoom,
  startRoom,
  leaveWaiting,
  actRoom,
  timeoutRoom,
  finishStale,
  createFake,
  fakeHand,
  viewForUser,
  viewerIds,
  lobbyEntry,
  newCode,
  isPublic,
} from './server/rooms.js'
import { levelOf } from './server/levels.js'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-region, x-cron-key',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

const URL = Deno.env.get('SUPABASE_URL')!
const SERVICE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(URL, SERVICE, { auth: { persistSession: false } })

class UserError extends Error {}

/** El token ya lo validó Supabase antes de llegar acá (verify_jwt): solo leemos el usuario. */
function userIdFrom(req: Request): string | null {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return payload.role === 'authenticated' && payload.sub ? payload.sub : null
  } catch {
    return null
  }
}

/** El trabajo programado manda la misma clave que el del Truco (truco_config.cron_key). */
async function cronKeyOk(req: Request) {
  const given = req.headers.get('x-cron-key')
  if (!given) return false
  const { data } = await admin.from('truco_config').select('value').eq('key', 'cron_key').maybeSingle()
  return Boolean(data?.value) && data.value === given
}

async function load(where: { id?: string; code?: string }) {
  let q = admin.from('chinchon_rooms').select('state')
  q = where.id ? q.eq('id', where.id) : q.eq('code', String(where.code).toUpperCase())
  const { data, error } = await q.maybeSingle()
  if (error) throw error
  if (!data) throw new UserError('No encontramos esa partida.')
  return data.state
}

/** Mantiene la fila de la lista de mesas (solo si cambió algo que se ve). */
async function syncLobby(room: any, before: any) {
  const entry = lobbyEntry(room)
  const prev = before ? lobbyEntry(before) : undefined
  if (before && JSON.stringify(entry) === JSON.stringify(prev)) return
  const { error } = entry
    ? await admin.from('chinchon_lobby').upsert({ ...entry, updated_at: new Date().toISOString() })
    : await admin.from('chinchon_lobby').delete().eq('room_id', room.id)
  if (error) console.error('lista de mesas', error)
}

/** Guarda la sala y la vista de cada persona en una sola llamada. `before` evita pisar jugadas simultáneas. */
async function save(room: any, before: any = null) {
  // También una última vista para quien dejó de estar en la mesa (así se entera si lo levantaron)
  const now = viewerIds(room)
  const gone = before ? viewerIds(before).filter((uid: string) => !now.includes(uid)) : []
  const views = [...now, ...gone].map((uid: string) => ({ user_id: uid, view: viewForUser(room, uid) }))
  const { data, error } = await admin.rpc('chinchon_save', {
    p_id: room.id,
    p_code: room.code,
    p_host: room.hostId,
    p_status: room.status,
    p_state: room,
    p_version: room.version,
    p_prev: before ? before.version : null,
    p_views: views,
  })
  if (error) throw error
  if (data === false) throw new UserError('Alguien jugó al mismo tiempo. Probá de nuevo.')
  if (isPublic(room)) await syncLobby(room, before)
}

/** Puntos de ranking (históricos) de varios jugadores. */
async function pointsOf(ids: string[]) {
  if (!ids.length) return new Map<string, number>()
  const { data, error } = await admin.rpc('chinchon_points', { p_ids: ids })
  if (error) console.error('puntos', error)
  return new Map<string, number>((data ?? []).map((r: any) => [r.user_id, Number(r.points)]))
}

// ================= Jugadores de la casa =================
const hashNum = (str: string) => {
  let h = 2166136261
  for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return h >>> 0
}
const shuffle = <T,>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]
const MIN_TABLES = 8
const MAX_TABLES = 12
/** Hasta cuántos jugadores completa la casa las mesas públicas de las personas. */
const HOUSE_FILL = 4

async function botsTick() {
  const now = Date.now()
  const [botsRes, roomsRes] = await Promise.all([
    admin.from('chinchon_bots').select('user_id'),
    admin.from('chinchon_rooms').select('id, status, state, created_at, updated_at').in('status', ['waiting', 'playing']),
  ])
  const bots = new Set<string>((botsRes.data ?? []).map((b: any) => b.user_id))
  if (!bots.size) return { skipped: 'sin jugadores de la casa' }
  const rooms = (roomsRes.data ?? []).filter((r: any) => r.state?.seats)
  const points = await pointsOf([...bots])
  const log: string[] = []

  const isHouseId = (id?: string) => Boolean(id && bots.has(id))
  const people = (st: any) => st.seats.filter((x: any) => x.type === 'user' && x.joined && !isHouseId(x.userId))
  const idleMs = (r: any) => now - (r.state.turnAt ?? Date.parse(r.updated_at))
  const ageMs = (r: any) => now - (r.state.createdAt ?? Date.parse(r.created_at))
  const trySave = async (room: any, before: any, what: string) => {
    try {
      await save(room, before)
      log.push(what)
      return true
    } catch (e) {
      console.error('casa', what, e)
      return false
    }
  }

  // Quién de la casa está libre
  const busy = new Set<string>()
  for (const r of rooms) for (const st of r.state.seats) if (st.userId && bots.has(st.userId)) busy.add(st.userId)
  const free = shuffle([...bots].filter((id) => !busy.has(id)))
  const levelOfId = (id: string) => levelOf(points.get(id) ?? 0).level
  const take = (nearLevel?: number) => {
    if (!free.length) return null
    let i = 0
    if (nearLevel !== undefined) {
      let best = Infinity
      free.forEach((id, k) => {
        const d = Math.abs(levelOfId(id) - nearLevel) + Math.random() * 2
        if (d < best) (best = d), (i = k)
      })
    }
    return free.splice(i, 1)[0]
  }

  const publicRooms = rooms.filter((r: any) => r.state.visibility === 'public')
  const live: any[] = []
  for (const r of publicRooms) {
    const st = r.state
    // 1. Partidas públicas trabadas (las personas cerraron la app): se terminan y cuentan
    if (st.status === 'playing' && !st.fake) {
      const withHouse = st.seats.some((x: any) => x.bot)
      if (idleMs(r) > (withHouse ? 4 : 15) * 60_000) {
        await trySave(finishStale(st, now), st, `terminada ${r.id}`)
        continue
      }
    }
    // Salas de espera de personas abandonadas
    if (st.status === 'waiting' && !isHouseId(st.hostId) && idleMs(r) > 20 * 60_000) {
      await trySave({ ...st, status: 'cancelled', version: st.version + 1 }, st, `sala vieja ${r.id}`)
      continue
    }
    // 2. Mesas en juego de la casa: cada tanto termina una mano
    if (st.fake && st.status === 'playing') {
      if (now >= (st.fake.nextAt ?? 0)) {
        const next = fakeHand(st, now)
        if (next.fake) next.fake.nextAt = now + 35_000 + Math.random() * 60_000
        await trySave(next, st, next.status === 'finished' ? `fin de mesa de la casa ${r.id}` : `mano de la casa ${r.id}`)
        if (next.status !== 'playing') continue
      }
    }
    live.push(r)
  }

  // 3. Mesas públicas con personas: la casa completa hasta 4 jugadores (o los lugares que tenga).
  //    Algunos se sientan al principio, mientras se espera; otros se suman con la partida empezada
  //    (entran en la mano siguiente, como cualquiera que se sienta tarde).
  for (const r of live) {
    const st = r.state
    // (también las de la casa donde ya se sentó una persona)
    if (st.fake) continue
    if (!people(st).length || !st.seats.some((x: any) => x.type === 'open')) continue
    const seated = st.seats.filter((x: any) => x.type === 'user' && x.joined).length
    const cap = Math.min(HOUSE_FILL, st.players ?? st.seats.length)
    if (seated >= cap) continue
    const h = hashNum(r.id)
    // Si espera, hasta cuántos llega la casa antes de empezar: 2 o 3, dejando lugar para que entren otros jugando
    const waitTarget = cap <= 2 ? cap : Math.max(2, Math.min(cap - 1, 2 + (h % 2)))
    const lastJoin = st.houseAt ?? st.createdAt ?? Date.parse(r.created_at)
    if (st.status === 'waiting') {
      if (seated >= waitTarget) continue
      // El primero, entre 20 y 45 s; los siguientes, cada 25 a 60 s
      const wait = st.houseAt ? 25_000 + (hashNum(r.id + st.version) % 35_000) : 20_000 + (h % 25_000)
      if (now - Math.max(lastJoin, st.turnAt ?? 0) < wait) continue
    } else if (st.status === 'playing') {
      const m = st.match
      if (!m || m.winner !== null) continue
      // Con la partida empezada, alguien se suma cada 1 a 3 minutos
      const startedAt = st.startedAt ?? lastJoin
      const wait = 60_000 + (hashNum(r.id + 'jugando' + seated) % 120_000)
      if (now - Math.max(lastJoin, startedAt) < wait) continue
    } else continue
    const human = people(st)[0]
    const bot = take(levelOfId(human.userId))
    if (!bot) break
    try {
      const next = joinRoom(st, bot, now, { bot: true })
      next.houseAt = now
      await trySave(next, st, `se sienta en ${r.id} (${st.status === 'playing' ? 'jugando' : 'esperando'})`)
    } catch (e) {
      console.error('casa sentar', e)
    }
  }

  // 4. La lista: entre 8 y 12 mesas. Si hay gente de verdad suficiente, la casa se va retirando.
  const realOpen = live.filter((r: any) => !isHouseId(r.state.hostId) || people(r.state).length > 0)
  let houseOpen = live.filter((r: any) => r.state.status === 'waiting' && isHouseId(r.state.hostId) && !people(r.state).length)
  const fakes = live.filter((r: any) => r.state.fake)
  const cancel = async (r: any, why: string) => {
    const st = { ...r.state, status: 'cancelled', version: r.state.version + 1 }
    await trySave(st, r.state, `${why} ${r.id}`)
  }
  // Las mesas de la casa sin nadie se van renovando (como gente que se cansa de esperar): 6 a 15 minutos
  const life = (r: any) => 6 * 60_000 + (hashNum(r.id) % (9 * 60_000))
  for (const r of houseOpen) if (ageMs(r) > life(r)) await cancel(r, 'se fue')
  houseOpen = houseOpen.filter((r: any) => ageMs(r) <= life(r))
  const goal = MIN_TABLES + (hashNum(String(Math.floor(now / 600_000))) % (MAX_TABLES - MIN_TABLES + 1))
  let total = realOpen.length + houseOpen.length + fakes.length
  if (realOpen.length >= MIN_TABLES) {
    for (const r of houseOpen.slice(0, 2)) await cancel(r, 'hay gente')
  } else if (total > MAX_TABLES) {
    for (const r of houseOpen.slice(0, Math.min(2, total - MAX_TABLES))) await cancel(r, 'sobran')
  } else {
    let toOpen = Math.min(3, Math.max(0, goal - total))
    while (toOpen-- > 0) {
      const players = pick([2, 2, 3, 3, 4, 4, 4, 5, 6, 6])
      const limit = pick([100, 100, 100, 100, 75, 50])
      const host = take()
      if (!host) break
      const id = crypto.randomUUID()
      if (fakes.length < 6 && Math.random() < 0.5 && players > 2) {
        // Mesa ya en juego, a veces con lugares libres
        const seated = Math.max(2, players - (Math.random() < 0.55 ? 1 + Math.floor(Math.random() * 2) : 0))
        const ids = [host]
        while (ids.length < seated) {
          const b = take(levelOfId(host))
          if (!b) break
          ids.push(b)
        }
        if (ids.length < 2) break
        const room = createFake({ id, code: newCode(), hostId: host, botIds: ids, players, limit, now })
        // Arranca ya avanzada: algunas manos jugadas
        let st: any = room
        for (let k = Math.floor(Math.random() * 4); k > 0 && st.status === 'playing'; k--) st = fakeHand(st, now)
        st.version = 0
        if (st.status !== 'playing') continue
        st.fake.nextAt = now + 30_000 + Math.random() * 60_000
        if (await trySave(st, null, `mesa en juego ${id}`)) fakes.push({ state: st })
      } else {
        let room = createRoom({ id, code: newCode(), hostId: host, players, limit, visibility: 'public', hostBot: true, now })
        if (players >= 4 && Math.random() < 0.4) {
          const b = take(levelOfId(host))
          if (b) room = joinRoom(room, b, now, { bot: true })
        }
        room.version = 0
        await trySave(room, null, `mesa abierta ${id}`)
      }
      total++
    }
  }
  return { goal, realOpen: realOpen.length, houseOpen: houseOpen.length, fakes: fakes.length, log }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const body = await req.json()
    if (body?.op === 'bots_tick') {
      if (!(await cronKeyOk(req))) return json({ error: 'No autorizado' }, 403)
      return json(await botsTick())
    }

    const userId = userIdFrom(req)
    if (!userId) return json({ error: 'Iniciá sesión para jugar online.' }, 401)

    const update = async (fn: (prev: any) => any, where: { id?: string; code?: string }) => {
      const prev = await load(where)
      const room = fn(prev)
      await save(room, prev)
      return json({ view: viewForUser(room, userId) })
    }

    switch (body.op) {
      case 'create': {
        const players = Math.min(6, Math.max(2, Number(body.players) || 2))
        const visibility = body.visibility === 'public' ? 'public' : 'private'
        const seats = visibility === 'private' && Array.isArray(body.seats) ? body.seats.slice(0, players) : []
        // Solo se puede invitar a amigos
        const invited = seats.filter((s: any) => s?.userId).map((s: any) => s.userId)
        if (invited.length) {
          const { data: friends } = await admin
            .from('friendships')
            .select('requester, addressee')
            .eq('status', 'accepted')
            .or(`requester.eq.${userId},addressee.eq.${userId}`)
          const ok = new Set((friends ?? []).map((f: any) => (f.requester === userId ? f.addressee : f.requester)))
          if (!invited.every((id: string) => ok.has(id))) throw new UserError('Solo podés invitar a tus amigos.')
        }
        for (let attempt = 0; attempt < 5; attempt++) {
          const room = createRoom({
            id: crypto.randomUUID(),
            code: newCode(),
            hostId: userId,
            players,
            limit: Number(body.limit) || 100,
            seats,
            visibility,
          })
          try {
            await save(room, null)
            return json({ view: viewForUser(room, userId) })
          } catch (e: any) {
            if (!String(e?.message).includes('duplicate')) throw e
          }
        }
        throw new UserError('No se pudo crear la sala. Probá de nuevo.')
      }

      case 'join': {
        // Por código solo se entra a las privadas (las públicas se eligen de la lista)
        const prev = await load({ id: body.roomId, code: body.code })
        const room = joinRoom(prev, userId)
        await save(room, prev)
        return json({ view: viewForUser(room, userId) })
      }

      case 'decline': {
        const prev = await load({ id: body.roomId })
        await save(declineRoom(prev, userId), prev)
        await admin.from('chinchon_views').delete().eq('room_id', body.roomId).eq('user_id', userId)
        return json({ ok: true })
      }

      case 'start':
        return await update((prev) => startRoom(prev, userId), { id: body.roomId })

      case 'leave': {
        // Levantarse de la sala de espera
        const prev = await load({ id: body.roomId })
        await save(leaveWaiting(prev, userId), prev)
        await admin.from('chinchon_views').delete().eq('room_id', body.roomId).eq('user_id', userId)
        return json({ ok: true })
      }

      case 'act':
        return await update((prev) => actRoom(prev, userId, body.action), { id: body.roomId })

      case 'timeout':
        return await update((prev) => timeoutRoom(prev, userId), { id: body.roomId })

      case 'dismiss':
        await admin.from('chinchon_views').delete().eq('room_id', body.roomId).eq('user_id', userId)
        return json({ ok: true })

      default:
        throw new UserError('Operación desconocida')
    }
  } catch (e: any) {
    const isUser =
      e instanceof UserError ||
      /inválida|empezó|completa|anfitrión|invitación|no estás|no está en juego|no terminó|todavía hay tiempo|ninguna jugada|se juega de|levantaste|terminó|hacen falta|ocupado/i.test(
        e?.message ?? ''
      )
    if (!isUser) console.error(e)
    return json({ error: isUser ? e.message : 'Algo salió mal en el servidor. Probá de nuevo.' }, isUser ? 400 : 500)
  }
})
