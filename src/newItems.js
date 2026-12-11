// Lo que compraste y todavía no viste en tu colección: el numerito en "Colección" y la etiqueta "Nuevo".
// Se guarda en este dispositivo, por cuenta; se marca como visto al abrir la pestaña de esa categoría.
import { useEffect, useState } from 'react'

const KEY = 'chinchon.newItems'
const listeners = new Set()

function read() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY))
    return Array.isArray(list) ? list : []
  } catch {
    return []
  }
}
function write(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    /* sin storage */
  }
  listeners.forEach((cb) => cb(list))
}

/** Recién comprado por `uid`: { kind, id }. */
export function addNew(uid, kind, id) {
  const list = read().filter((x) => !(x.uid === uid && x.kind === kind && x.id === id))
  write([...list, { uid, kind, id }])
}

/** Abriste esa categoría: devuelve los ids nuevos de `uid` y los marca como vistos. */
export function takeNew(uid, kind) {
  const list = read()
  const mine = list.filter((x) => x.uid === uid && x.kind === kind).map((x) => x.id)
  if (mine.length) write(list.filter((x) => !(x.uid === uid && x.kind === kind)))
  return mine
}

/** Los nuevos sin ver de `uid`: [{ kind, id }] (se actualiza solo). */
export function useNewItems(uid) {
  const [list, setList] = useState(read)
  useEffect(() => {
    listeners.add(setList)
    return () => listeners.delete(setList)
  }, [])
  return list.filter((x) => x.uid === uid)
}
