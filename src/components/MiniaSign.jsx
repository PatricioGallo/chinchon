// Firma "Un juego de Minia": una línea discreta que lleva a la página con los demás juegos.
import { MINIA_URL } from '../config.js'

export default function MiniaSign() {
  return (
    <a className="minia-sign" href={MINIA_URL} target="_blank" rel="noreferrer">
      <img src="./minia.svg" alt="" width="14" height="14" />
      un juego de Minia
    </a>
  )
}
