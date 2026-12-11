// Colección (como en el Trucazo): barajas y mesas.
// Las "de regalo" (default) las tiene todo el mundo; la de Navidad, todos hasta que vence; las demás se compran
// y quedan en la tabla chinchon_items. Lo que elige cada uno vive en profiles.chinchon_collection.
import { MESAS, MESAS_TIENDA, mesaFromId } from './mesas.js'

export const RANDOM = 'random'

/** Fin de la temporada de Navidad: 9 de enero a las 00:00 en Argentina (igual que en el Trucazo). */
export const CHRISTMAS_UNTIL = '2027-01-09T03:00:00Z'
/** Un regalo de temporada todavía vigente. */
export const giftActive = (it, now = Date.now()) => Boolean(it?.gift) && now < Date.parse(it.gift.until)

/** Barajas: las mismas cartas con otro dorso (public/naipes/dorso-*.svg). */
export const DECKS = [
  { id: 'clasica', name: 'Española clásica', back: 'dorso.webp', default: true, hint: 'La baraja de siempre.' },
  { id: 'neon', name: 'Neón', back: 'dorso-neon.svg', hint: 'Un atardecer retro, fucsia y cian.' },
  { id: 'deco', name: 'Art déco', back: 'dorso-deco.svg', hint: 'Negro y oro, como en los salones de los años 20.' },
  { id: 'fileteado', name: 'Fileteado porteño', back: 'dorso-fileteado.svg', hint: 'Volutas y flores de colores sobre negro.' },
  { id: 'celeste', name: 'Celeste y blanca', back: 'dorso-celeste.svg', hint: 'Bastones celestes, sol y tres estrellas.' },
  { id: 'gaucho', name: 'Gaucho', back: 'dorso-gaucho.svg', hint: 'Cuero curtido con monedas de plata.' },
  // Regalo de temporada: la tienen todos hasta que vence (fin del 8 de enero, hora de Argentina)
  {
    id: 'navidad',
    name: 'Navidad',
    back: 'dorso-navidad.svg',
    gift: { until: CHRISTMAS_UNTIL, label: 'Regalo de Navidad' },
    hint: 'Regalo de Navidad: la tenés hasta el 8 de enero.',
  },
]

const MESA_NAMES = { clasica: 'Clásica', bar: 'Bar', bodegon: 'Bodegón', poker: 'Póker', campo: 'Campo', cafe: 'Café', tango: 'Tango', parrilla: 'Parrilla' }
const MESA_HINTS = {
  clasica: 'El paño verde de siempre.',
  bar: 'Cerveza, ceniceros y las marcas de los vasos.',
  bodegon: 'Mantel, copa de vino y panera.',
  poker: 'Paño rojo, fichas y dealer.',
  campo: 'Tablones, mate y termo.',
  cafe: 'Mármol, cafecito y medialuna.',
  tango: 'Rojo y negro, con rosa y sombrero.',
  parrilla: 'Quebracho, choripán y fernet.',
}

/** Categorías de la colección y sus ítems. */
export const CATEGORIES = [
  {
    id: 'decks',
    name: 'Barajas',
    icon: 'cards',
    hint: 'Las cartas con las que se juega. En una mesa online se usa la baraja de quien la creó.',
    random: true,
    items: DECKS,
  },
  {
    id: 'mesas',
    name: 'Mesas',
    icon: 'table',
    hint: 'El paño y el ambiente de la partida. En una mesa online se usa la de quien la creó.',
    random: true,
    items: [
      ...MESAS.map((id) => ({ id, name: MESA_NAMES[id], hint: MESA_HINTS[id], default: true })),
      ...MESAS_TIENDA.map((id) => ({ id, name: MESA_NAMES[id], hint: MESA_HINTS[id] })),
    ],
  },
]

export const categoryById = (id) => CATEGORIES.find((c) => c.id === id)

/** Los ítems que tiene un jugador en una categoría: los de regalo + los que compró (`extra`: filas de chinchon_items). */
export function ownedItems(categoryId, extra = []) {
  const cat = categoryById(categoryId)
  const won = new Set(extra.filter((x) => x.kind === categoryId).map((x) => x.item_id))
  return cat.items.filter((it) => it.default || giftActive(it) || won.has(it.id))
}

/** Lo que eligió en una categoría: un id, RANDOM o null (lo de siempre). */
export const choiceOf = (profile, categoryId) => profile?.chinchon_collection?.[categoryId] ?? null

// ---------- Lo que eligió el jugador de este dispositivo (para las partidas contra la máquina) ----------
let mine = {}
let myItems = []
export function setMyCollection(collection, items) {
  mine = collection ?? {}
  if (items) myItems = items
}
const pick = (list) => list[Math.floor(Math.random() * list.length)]

function resolve(categoryId, choice) {
  const ids = ownedItems(categoryId, myItems).map((it) => it.id)
  if (choice === RANDOM) return pick(ids)
  return ids.includes(choice) ? choice : ids[0]
}

/** Mesa y baraja para una partida nueva contra la máquina. */
export const pickMesa = () => resolve('mesas', mine.mesas ?? RANDOM) // si nunca eligió, una al azar entre las que tiene
export const pickDeck = () => resolve('decks', mine.decks)

// Un regalo de temporada vencido ya no vale (vuelve a lo de siempre)
const inCatalog = (categoryId, id) => categoryById(categoryId).items.some((it) => it.id === id && (!it.gift || giftActive(it)))
const DEFAULT_DECKS = DECKS.filter((d) => d.default).map((d) => d.id)

function fromId(list, id) {
  let h = 2166136261
  for (const c of String(id ?? '')) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  return list[(h >>> 0) % list.length]
}

/** Online: la mesa y la baraja son las de quien creó la sala (si eligió "aleatoria", salen del id de la sala). */
export function roomLooks(host, roomId) {
  const mesa = choiceOf(host, 'mesas')
  const deck = choiceOf(host, 'decks')
  return {
    mesa: inCatalog('mesas', mesa) ? mesa : mesaFromId(roomId),
    deck: inCatalog('decks', deck) ? deck : fromId(DEFAULT_DECKS, roomId),
  }
}

/** Una mesa válida (si una partida guardada trae una que ya no existe, la clásica). */
export const validMesa = (id) => (inCatalog('mesas', id) ? id : 'clasica')
const deckOf = (id) => DECKS.find((d) => d.id === id && (!d.gift || giftActive(d))) ?? DECKS[0]
/** El archivo del dorso de una baraja (en public/naipes). */
export const deckBack = (id) => deckOf(id).back
