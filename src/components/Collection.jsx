// Colección (como en el Trucazo): las barajas y mesas que tenés y cuál usás en las partidas.
import { useEffect, useState } from 'react'
import * as api from '@api'
import Icon from './Icon.jsx'
import Card from './Card.jsx'
import MesaDecor from './MesaDecor.jsx'
import { MESAS_CLARAS } from '../mesas.js'
import { CATEGORIES, RANDOM, ownedItems, choiceOf, setMyCollection } from '../collection.js'
import { CoinBalance } from './Coins.jsx'
import { takeNew, useNewItems } from '../newItems.js'
import { cached, remember } from '../cache.js'

const TAB_KEY = 'chinchon.collectionTab'

/** Cómo se ve cada ítem en su tarjeta. */
export function Preview({ category, id }) {
  if (category === 'decks')
    return (
      <span className="col-deck">
        <Card id="1e" size="sm" deck={id} />
        <Card id="7o" size="sm" deck={id} />
        <Card id={null} size="sm" deck={id} />
      </span>
    )
  if (category === 'mesas')
    return (
      <span className={`felt mesa-${id} col-mesa ${MESAS_CLARAS.includes(id) ? 'is-light' : ''}`}>
        <MesaDecor mesa={id} />
      </span>
    )
  return null
}

export default function Collection({ profile, onProfile, onBack, onShop }) {
  const [tab, setTabState] = useState(() => {
    try {
      const t = localStorage.getItem(TAB_KEY)
      return CATEGORIES.some((c) => c.id === t) ? t : 'decks'
    } catch {
      return 'decks'
    }
  })
  const setTab = (t) => {
    setTabState(t)
    setError('')
    try {
      localStorage.setItem(TAB_KEY, t)
    } catch {
      /* sin storage */
    }
  }
  const [items, setItems] = useState(() => cached(`items.${profile.id}`) ?? []) // lo que compraste
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    api
      .myItems()
      .then((rows) => {
        setItems(remember(`items.${profile.id}`, rows))
        setMyCollection(profile.chinchon_collection, rows)
      })
      .catch(() => {})
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Lo nuevo: se marca como visto al abrir su pestaña, pero la etiqueta "Nuevo" queda mientras estés acá
  const unseen = useNewItems(profile.id)
  const [fresh, setFresh] = useState({})
  useEffect(() => {
    const ids = takeNew(profile.id, tab)
    if (ids.length) setFresh((f) => ({ ...f, [tab]: [...new Set([...(f[tab] ?? []), ...ids])] }))
  }, [tab]) // eslint-disable-line react-hooks/exhaustive-deps
  const freshHere = fresh[tab] ?? []

  const cat = CATEGORIES.find((c) => c.id === tab)
  const owned = ownedItems(cat.id, items).sort((a, b) => freshHere.includes(b.id) - freshHere.includes(a.id))
  const chosen = (() => {
    const c = choiceOf(profile, cat.id)
    const has = (id) => owned.some((o) => o.id === id) // lo elegido puede haber vencido (regalo de temporada)
    if (cat.id === 'mesas') return c && c !== RANDOM && !has(c) ? RANDOM : (c ?? RANDOM) // nunca eligió: una al azar
    return c === RANDOM || has(c) ? c : owned[0]?.id
  })()

  const choose = async (value) => {
    if (busy || value === chosen) return
    setBusy(true)
    setError('')
    try {
      const p = await api.setMyCollection(profile.id, { ...(profile.chinchon_collection ?? {}), [cat.id]: value })
      setMyCollection(p.chinchon_collection, items)
      onProfile(p)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="settings collection">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <div className="col-title-row">
        <h2 className="page-title">Colección</h2>
        <CoinBalance />
      </div>
      <nav className="settings-tabs cpu-tabs" role="tablist" aria-label="Categorías de la colección">
        {CATEGORIES.map((c) => (
          <button key={c.id} role="tab" aria-selected={tab === c.id} onClick={() => setTab(c.id)}>
            <Icon name={c.icon} size={22} strokeWidth={1.9} />
            {c.name}
            {unseen.some((x) => x.kind === c.id) && <span className="tab-dot" aria-label="Hay algo nuevo" />}
          </button>
        ))}
      </nav>

      <div className="settings-panel" role="tabpanel" key={tab}>
        <section className="settings-block">
          <div className="col-head">
            <h3>{cat.name}</h3>
            <span className="muted small">
              Tenés {owned.length} de {cat.items.length}
            </span>
          </div>
          <p className="muted small">{cat.hint}</p>
          {error && <p className="form-error">{error}</p>}

          <div className={`col-grid col-${cat.id}`} role="radiogroup" aria-label={cat.name}>
            {cat.random && owned.length > 1 && (
              <button className="col-item" role="radio" aria-checked={chosen === RANDOM} disabled={busy} onClick={() => choose(RANDOM)}>
                <span className="col-random" aria-hidden="true">
                  ?
                </span>
                <b>Aleatoria</b>
                <span className="muted small">Una distinta en cada partida</span>
              </button>
            )}
            {owned.map((it) => (
              <button key={it.id} className="col-item" role="radio" aria-checked={chosen === it.id} disabled={busy} onClick={() => choose(it.id)}>
                <Preview category={cat.id} id={it.id} />
                <b>{it.name}</b>
                {it.hint && <span className="muted small">{it.hint}</span>}
                {chosen === it.id && <span className="col-check">En uso</span>}
                {it.gift && <span className="col-gift">{it.gift.label} · hasta el 8/1</span>}
                {freshHere.includes(it.id) && <span className="col-new">Nuevo</span>}
              </button>
            ))}
          </div>
        </section>
        {onShop && (
          <button className="btn btn-ghost col-to-shop" onClick={onShop}>
            <Icon name="shop" size={20} strokeWidth={1.9} /> ¿Querés más? Andá a la tienda
          </button>
        )}
      </div>
    </main>
  )
}
