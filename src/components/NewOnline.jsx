import { useState } from 'react'
import { displayName } from '../api/shared.js'
import { CPU_NAMES } from '../roomText.js'
import { LIMITS } from '../engine/game.js'

/**
 * Crear una mesa.
 * Privada: con amigos invitados o quien tenga el código (la compu puede completar).
 * Pública: aparece en la lista de mesas; con dos ya se arranca y el resto se suma cuando quiera.
 */
export default function NewOnline({ friends, preset, onCreate, onBack }) {
  const [visibility, setVisibility] = useState(preset ? 'private' : 'public')
  const isPublic = visibility === 'public'
  const [players, setPlayers] = useState(preset ? 2 : 6)
  const [limit, setLimit] = useState(100)
  const presetValue = preset ? `friend:${preset.id}` : null
  // Lugares 1..5 (el 0 sos vos)
  const [seats, setSeats] = useState({ 1: presetValue ?? 'open', 2: 'open', 3: 'open', 4: 'open', 5: 'open' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const chosen = Object.entries(seats)
    .filter(([s]) => Number(s) < players)
    .map(([, v]) => v)
    .filter((v) => v.startsWith('friend:'))
  const repeated = chosen.length !== new Set(chosen).size

  const create = async () => {
    setBusy(true)
    setError('')
    try {
      if (isPublic) {
        await onCreate({ players, limit, visibility })
        return
      }
      const list = [null]
      for (let s = 1; s < players; s++) {
        const v = seats[s]
        list.push(v === 'cpu' ? 'cpu' : v === 'open' ? null : { userId: v.slice(7) })
      }
      await onCreate({ players, limit, seats: list, visibility })
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <main className="new-online">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <h2 className="page-title">Crear mesa</h2>

      <div className="segmented segmented-2" role="tablist" aria-label="Tipo de mesa">
        <button role="tab" aria-selected={isPublic} onClick={() => setVisibility('public')}>
          Pública
        </button>
        <button role="tab" aria-selected={!isPublic} onClick={() => setVisibility('private')}>
          Privada
        </button>
      </div>
      <p className="muted small">
        {isPublic
          ? 'Aparece en la lista de mesas abiertas. Con dos jugadores ya podés arrancar, y si alguien se sienta con la partida empezada entra con los puntos del que más tiene.'
          : 'Solo para tus amigos: invitalos o pasales el código de la mesa. Si falta alguien, la compu completa.'}
      </p>

      <p className="field-label">{isPublic ? '¿Hasta cuántos jugadores?' : '¿Cuántos juegan?'}</p>
      <div className="segmented segmented-6" role="tablist">
        {[2, 3, 4, 5, 6].map((k) => (
          <button key={k} role="tab" aria-selected={players === k} onClick={() => setPlayers(k)}>
            {k}
          </button>
        ))}
      </div>

      <p className="field-label">¿Hasta cuántos puntos?</p>
      <div className="segmented segmented-4" role="tablist">
        {LIMITS.map((k) => (
          <button key={k} role="tab" aria-selected={limit === k} onClick={() => setLimit(k)}>
            {k}
          </button>
        ))}
      </div>

      {!isPublic && (
      <section className="panel">
        {[...Array(players - 1).keys()].map((i) => {
          const seat = i + 1
          return (
            <label key={seat} className="field">
              <span>Jugador {seat + 1}</span>
              <select value={seats[seat]} onChange={(e) => setSeats((x) => ({ ...x, [seat]: e.target.value }))}>
                <option value="open">Cualquiera con el código</option>
                <option value="cpu">La compu ({CPU_NAMES[seat]})</option>
                {friends.map(({ profile: p }) => (
                  <option key={p.id} value={`friend:${p.id}`}>
                    {displayName(p)} (@{p.username})
                  </option>
                ))}
              </select>
            </label>
          )
        })}
        {friends.length === 0 && (
          <p className="muted small">Todavía no tenés amigos. Podés crear la sala y pasarle el código a quien quieras.</p>
        )}
      </section>
      )}

      {!isPublic && repeated && <p className="form-error">Elegiste al mismo amigo en dos lugares.</p>}
      {error && <p className="form-error">{error}</p>}
      <button className="btn btn-primary" disabled={busy || (!isPublic && repeated)} onClick={create}>
        {busy ? 'Creando…' : isPublic ? 'Abrir mesa pública' : 'Crear mesa e invitar'}
      </button>
    </main>
  )
}
