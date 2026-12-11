// Chincoins: el saldo (compartido por toda la app) y cómo se muestra. Igual que las trucoins del Trucazo.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import * as api from '@api'
import { categoryById } from '../collection.js'
import { cached, remember } from '../cache.js'

let balance = null // null = todavía no se sabe
const listeners = new Set()
const emit = () => listeners.forEach((cb) => cb(balance))

export function setBalance(b) {
  if (typeof b !== 'number') return
  balance = b
  emit()
}
export function refreshBalance() {
  return api
    .wallet()
    .then(setBalance)
    .catch(() => {})
}

/** El saldo actual (se actualiza solo cuando cambia). */
export function useBalance() {
  const [b, setB] = useState(balance)
  useEffect(() => {
    listeners.add(setB)
    if (balance === null) refreshBalance()
    return () => listeners.delete(setB)
  }, [])
  return b
}

/** La chincoin: moneda de cobre dorado con el canto picado (como el oro de la baraja) y una C. */
export function CoinIcon({ size = 18 }) {
  const dots = Array.from({ length: 12 }, (_, i) => {
    const a = (i / 12) * Math.PI * 2
    return [12 + Math.cos(a) * 9.4, 12 + Math.sin(a) * 9.4]
  })
  return (
    <svg className="coin-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="#b8742a" />
      <circle cx="12" cy="12" r="10.2" fill="#e9a94a" />
      {dots.map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r="0.75" fill="#9a5b1c" />
      ))}
      <circle cx="12" cy="12" r="7.6" fill="#f7cf6a" stroke="#a8641f" strokeWidth="1" />
      <path d="M14.9 9.2a4 4 0 1 0 0 5.6" fill="none" stroke="#7a4310" strokeWidth="2.3" strokeLinecap="round" />
      <circle cx="12.9" cy="12" r="1.05" fill="#7a4310" />
    </svg>
  )
}

const fmt = (n) => n.toLocaleString('es-AR')

/** Chip con tu saldo: al tocarlo se abre el historial de movimientos. */
export function CoinBalance({ className = '' }) {
  const b = useBalance()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className={`coin-balance ${className}`} title="Tus chincoins" aria-label="Tus chincoins: ver historial" onClick={() => setOpen(true)}>
        <CoinIcon />
        <b>{b === null ? '…' : fmt(b)}</b>
      </button>
      {open && <CoinHistory onClose={() => setOpen(false)} />}
    </>
  )
}

/** Qué fue cada movimiento, en palabras. */
function describe({ reason, ref }) {
  if (reason === 'libre') {
    const [players, limit] = String(ref ?? '').split('x')
    return players ? `Ganaste contra la máquina (de ${players}, a ${limit})` : 'Ganaste contra la máquina'
  }
  if (reason === 'online') return 'Ganaste una partida online'
  if (reason === 'online-perdida') return 'Jugaste una partida online'
  if (reason === 'regalo') return 'Regalo del Chinchonazo'
  if (reason === 'compra') {
    const [kind, id] = String(ref ?? '').split(':')
    const name = categoryById(kind)?.items.find((it) => it.id === id)?.name
    return name ? `Compraste ${name}` : 'Compra en la tienda'
  }
  return 'Movimiento'
}

/** "Hoy 21:30", "Ayer 18:05" o "12 dic". */
function when(iso) {
  const d = new Date(iso)
  const tz = 'America/Argentina/Buenos_Aires'
  const day = (x) => x.toLocaleDateString('es-AR', { timeZone: tz })
  const hour = d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: tz })
  const now = new Date()
  if (day(d) === day(now)) return `Hoy ${hour}`
  if (day(d) === day(new Date(now - 86400000))) return `Ayer ${hour}`
  return d.toLocaleDateString('es-AR', { day: 'numeric', month: 'short', timeZone: tz })
}

/** Historial de chincoins: lo que ganaste y lo que gastaste. */
export function CoinHistory({ onClose }) {
  const b = useBalance()
  const [rows, setRows] = useState(() => cached('coinHistory') ?? null)
  useEffect(() => {
    let alive = true
    refreshBalance()
    api
      .coinHistory(50)
      .then((r) => alive && setRows(remember('coinHistory', r)))
      .catch(() => alive && setRows((x) => x ?? 'error'))
    return () => {
      alive = false
    }
  }, [])
  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet coin-history" role="dialog" aria-modal="true" aria-labelledby="coin-history-title" onClick={(e) => e.stopPropagation()}>
        <div className="coin-history-head">
          <h2 id="coin-history-title">Tus chincoins</h2>
          <span className="coin-history-total">
            <CoinIcon size={26} />
            <b>{b === null ? '…' : fmt(b)}</b>
          </span>
        </div>
        {rows === null ? (
          <p className="muted">Cargando…</p>
        ) : rows === 'error' ? (
          <p className="muted">No pudimos cargar el historial. Probá de nuevo en un rato.</p>
        ) : rows.length === 0 ? (
          <p className="muted">
            Todavía no tenés movimientos. Ganá partidas contra la máquina o jugá en mesas públicas online para sumar chincoins.
          </p>
        ) : (
          <ul className="coin-history-list">
            {rows.map((r, i) => (
              <li key={i}>
                <span className="coin-history-text">
                  <b>{describe(r)}</b>
                  <span className="muted small">{when(r.created_at)}</span>
                </span>
                <b className={r.amount >= 0 ? 'good' : 'bad'}>
                  {r.amount >= 0 ? '+' : '−'}
                  {fmt(Math.abs(r.amount))}
                </b>
              </li>
            ))}
          </ul>
        )}
        <p className="muted small">
          Contra la máquina: al ganar, de 2 a 10 según el límite y los rivales (hasta 50 por día). Online, en mesas públicas: 12 por
          ganar (+2 por cada rival de más) y 3 por terminar la partida.
        </p>
        <div className="sheet-actions single">
          <button className="btn btn-ghost" onClick={onClose}>
            Cerrar
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}

/** Al terminar una partida contra la máquina: cuántas chincoins ganaste (o por qué no). */
export function CoinResult({ award, won }) {
  if (!won || !award) return null
  if (award.pending) return <p className="coin-result is-pending">Sumando chincoins…</p>
  if (award.error) return <p className="coin-result is-off">Sin conexión: esta vez no se sumaron chincoins.</p>
  if (award.amount > 0)
    return (
      <p className="coin-result">
        <CoinIcon size={22} /> <b>+{award.amount}</b> chincoins
        {award.left_today === 0 && <span className="muted"> · llegaste al tope de hoy</span>}
      </p>
    )
  if (award.reason === 'muy-rapido') return <p className="coin-result is-off">Esta partida no suma: fue demasiado rápida.</p>
  if (award.reason === 'tope') return <p className="coin-result is-off">Ya juntaste las 50 chincoins de hoy. Mañana podés ganar más.</p>
  return null
}

/** Busca un dato que anota el servidor al terminar la partida (prueba unas veces, porque tarda un instante). */
function useServerResult(fetcher, deps) {
  const [value, setValue] = useState(undefined)
  useEffect(() => {
    let alive = true
    let tries = 0
    const look = () =>
      fetcher()
        .then((c) => {
          if (!alive) return
          if (c || ++tries >= 5) setValue(c ?? null)
          else setTimeout(look, 1500)
        })
        .catch(() => alive && setValue(null))
    look()
    return () => {
      alive = false
    }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return value
}

/** Al terminar una partida online pública: cuántas chincoins te dio. */
export function OnlineCoinResult({ roomId, userId }) {
  const coins = useServerResult(() => api.onlineCoins(roomId, userId), [roomId, userId])
  useEffect(() => {
    if (coins) refreshBalance()
  }, [coins])
  if (coins === undefined) return <p className="coin-result is-pending">Sumando chincoins…</p>
  if (!coins || coins.amount <= 0) return <p className="coin-result is-off">Esta partida no sumó chincoins.</p>
  return (
    <p className="coin-result">
      <CoinIcon size={22} /> <b>+{coins.amount}</b> chincoins
    </p>
  )
}

export { useServerResult }
