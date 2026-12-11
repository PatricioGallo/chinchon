// "Invitá a tus amigos": el link del Chinchonazo para copiar, mandar por WhatsApp o compartir (como en el Trucazo).
import { createPortal } from 'react-dom'
import { useEffect, useState } from 'react'
import { levelOf } from '../server/levels.js'
import Icon from './Icon.jsx'

/** La dirección donde está publicada la app (sirve con cualquier dominio). */
export const siteUrl = () => (window.location.origin + window.location.pathname).replace(/index\.html$/, '')

function inviteText(points) {
  const lv = levelOf(points ?? 0)
  return points
    ? `¿Unas manos de chinchón? Estoy jugando al Chinchonazo: voy por el nivel ${lv.level} (${lv.name}) con ${points} puntos. Es gratis, ¿te animás? 🃏`
    : '¿Unas manos de chinchón? Jugá conmigo al Chinchonazo, chinchón argentino online y gratis 🃏'
}

export default function ShareSheet({ points = 0, onClose }) {
  const [copied, setCopied] = useState(false)
  const url = siteUrl()
  const text = inviteText(points)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* sin portapapeles */
    }
  }
  const share = () => navigator.share({ title: 'Chinchonazo', text, url }).catch(() => {})

  return createPortal(
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet invite-sheet" role="dialog" aria-modal="true" aria-labelledby="invite-title" onClick={(e) => e.stopPropagation()}>
        <span className="gift-sheet-icon" aria-hidden="true">
          <Icon name="users" size={44} strokeWidth={1.8} />
        </span>
        <h2 id="invite-title">Invitá a tus amigos</h2>
        <p className="muted">Mandales el link, agregalos de amigos y armen una mesa. ¡A ver quién corta primero!</p>
        <div className="invite-link">
          <span>{url.replace(/^https?:\/\//, '')}</span>
          <button className="btn btn-ghost btn-small" onClick={copy}>
            <Icon name={copied ? 'check' : 'copy'} size={18} strokeWidth={2} /> {copied ? 'Copiado' : 'Copiar'}
          </button>
        </div>
        <div className="invite-actions">
          <a className="btn btn-whatsapp" href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noreferrer">
            <Icon name="whatsapp" size={20} strokeWidth={1.9} /> WhatsApp
          </a>
          {navigator.share && (
            <button className="btn btn-primary" onClick={share}>
              <Icon name="share" size={20} strokeWidth={1.9} /> Compartir
            </button>
          )}
        </div>
        <button className="btn btn-ghost" onClick={onClose}>
          Listo
        </button>
      </div>
    </div>,
    document.body
  )
}
