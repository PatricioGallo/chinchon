// La app instalada en el celular (PWA): instalación (igual que en el Trucazo).

const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''

/** 'ios' | 'android' | 'desktop' */
export function platform() {
  const iPadOS = /Macintosh/.test(ua) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1
  if (/iPhone|iPad|iPod/.test(ua) || iPadOS) return 'ios'
  if (/Android/.test(ua)) return 'android'
  return 'desktop'
}

/** En iPhone, ¿es Safari? (en otros navegadores el botón Compartir está en otro lado) */
export const isIosSafari = () => platform() === 'ios' && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua)

/** ¿Se está usando como app instalada (pantalla completa, desde el ícono)? */
export function isStandalone() {
  return (
    (typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches) ||
    (typeof navigator !== 'undefined' && navigator.standalone === true)
  )
}

/**
 * En la app instalada no se puede hacer zoom: ni pellizcando, ni con doble toque,
 * ni al tocar un campo de texto (en el iPhone hace zoom solo), ni con Ctrl en la compu.
 */
export function lockZoomWhenInstalled() {
  if (typeof window === 'undefined' || !isStandalone()) return
  document.documentElement.classList.add('is-installed')
  const meta = document.querySelector('meta[name="viewport"]')
  if (meta && !/user-scalable/.test(meta.content)) meta.content += ', maximum-scale=1, user-scalable=no'
  const stop = (e) => e.preventDefault()
  // iPhone: Safari ignora user-scalable=no, así que el pellizco se frena a mano
  document.addEventListener('gesturestart', stop, { passive: false })
  document.addEventListener('gesturechange', stop, { passive: false })
  document.addEventListener('gestureend', stop, { passive: false })
  document.addEventListener('touchmove', (e) => (e.touches.length > 1 || (e.scale ?? 1) !== 1) && e.preventDefault(), { passive: false })
  // Compu: Ctrl + rueda y Ctrl + / − / 0
  window.addEventListener('wheel', (e) => e.ctrlKey && e.preventDefault(), { passive: false })
  window.addEventListener('keydown', (e) => (e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key) && e.preventDefault())
}

// ---------- Instalar (Android / Chrome) ----------
// El navegador avisa una sola vez que se puede instalar; guardamos ese aviso para usarlo con un botón.
let deferredPrompt = null
const listeners = new Set()
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferredPrompt = e
    listeners.forEach((cb) => cb(true))
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    listeners.forEach((cb) => cb(false))
  })
}
export const canPromptInstall = () => Boolean(deferredPrompt)
export function onInstallAvailable(cb) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}
/** Muestra el cartel de instalación del navegador. Devuelve true si la instaló. */
export async function promptInstall() {
  if (!deferredPrompt) return false
  deferredPrompt.prompt()
  const { outcome } = await deferredPrompt.userChoice
  deferredPrompt = null
  return outcome === 'accepted'
}
