// Reglamento del chinchón, con los naipes dibujados. Los números coinciden con el motor del juego
// (src/engine): se corta con 5 o menos, menos diez, chinchón, comodín de 25 y reenganche.
import Card from './Card.jsx'
import { CUT_MAX } from '../engine/game.js'
import { JOKER_POINTS } from '../engine/cards.js'

function Cards({ ids }) {
  return (
    <span className="rules-cards">
      {ids.map((id) => (
        <Card key={id} id={id} size="sm" />
      ))}
    </span>
  )
}

/** Un ejemplo: las cartas y qué son. */
function Example({ ids, title, text }) {
  return (
    <div className="rules-example">
      <Cards ids={ids} />
      <span>
        <b>{title}</b>
        {text && <span className="muted small"> {text}</span>}
      </span>
    </div>
  )
}

export default function Rules() {
  return (
    <section className="panel rules">
      <h3>Reglamento</h3>

      <details open>
        <summary>De qué se trata</summary>
        <ul>
          <li>Se juega con 50 cartas: la baraja española de 48 y 2 comodines. De 2 a 6 jugadores.</li>
          <li>
            Cada uno recibe 7 cartas. La idea es <b>combinarlas</b> en juegos para quedarte con la menor cantidad de puntos
            sueltos.
          </li>
          <li>
            Al final de cada mano, las cartas que no combinaste suman puntos en tu contra. Quien pasa el límite de la partida
            (100, 75, 50 o 25) queda afuera. <b>Gana el último que queda</b>.
          </li>
        </ul>
      </details>

      <details>
        <summary>Los juegos: piernas y escaleras</summary>
        <p className="muted small">Un juego tiene al menos 3 cartas. Hay dos clases:</p>
        <Example ids={['7e', '7o', '7c']} title="Pierna:" text="3 o 4 cartas del mismo número, de cualquier palo." />
        <Example ids={['4b', '5b', '6b', '7b']} title="Escalera:" text="3 o más cartas seguidas del mismo palo." />
        <Example ids={['10c', 'J1', '12c']} title="Con comodín:" text="el comodín reemplaza a cualquier carta (acá, el 11)." />
        <p className="muted small">El 12 no sigue con el 1: la escalera no da la vuelta.</p>
      </details>

      <details>
        <summary>Cuánto vale cada carta suelta</summary>
        <ul>
          <li>Cada carta vale su número: el 1 vale 1, el 7 vale 7, el 12 vale 12.</li>
          <li>
            El comodín suelto vale <b>{JOKER_POINTS}</b>: conviene usarlo siempre en un juego.
          </li>
        </ul>
        <Example ids={['2o', '3e', '12b']} title="Sueltas: 2 + 3 + 12 = 17" />
      </details>

      <details>
        <summary>Cómo es un turno</summary>
        <ul>
          <li>
            <b>Levantás una carta:</b> del mazo (sin ver cuál es) o la de arriba del pozo (la última que tiraron).
          </li>
          <li>
            <b>Tirás una carta al pozo.</b> Siempre terminás con 7. La que levantaste del pozo no la podés tirar en el mismo turno.
          </li>
          <li>Si el mazo se termina, se mezcla el pozo y se sigue.</li>
        </ul>
      </details>

      <details>
        <summary>Cortar</summary>
        <ul>
          <li>
            En vez de tirar al pozo, podés <b>cortar</b>: ponés una carta boca abajo sobre el pozo y mostrás las otras 7, combinadas.
          </li>
          <li>
            Para cortar, las cartas que te quedan sueltas tienen que sumar <b>{CUT_MAX} o menos</b>.
          </li>
          <li>No se puede cortar hasta que todos jugaron al menos un turno en la mano.</li>
          <li>
            Cuando alguien corta, los demás bajan sus juegos y pueden <b>pegar</b> cartas sueltas a los juegos del que cortó (por
            ejemplo, el 8 de basto a su escalera 5-6-7 de basto). Lo que queda suelto, suma.
          </li>
        </ul>
        <Example ids={['3o', '3e', '3b', '8c', '9c', '10c', '2e']} title="Corta con 2" text="(pierna de 3, escalera de copa y el 2 suelto)." />
      </details>

      <details>
        <summary>Menos diez y chinchón</summary>
        <Example
          ids={['1e', '1o', '1b', '5c', '6c', 'J2', '8c']}
          title="Menos diez:"
          text="cortás con todo combinado, sin ninguna suelta. En vez de sumar, te restan 10."
        />
        <Example
          ids={['3o', '4o', '5o', '6o', '7o', '8o', '9o']}
          title="¡Chinchón!"
          text="7 cartas seguidas del mismo palo, sin comodín. Ganás la partida en el acto."
        />
      </details>

      <details>
        <summary>Pasarse del límite y reengancharse</summary>
        <ul>
          <li>Cuando tus puntos pasan el límite de la partida, quedás afuera.</li>
          <li>
            <b>Reenganche:</b> una sola vez por partida, si todavía quedan al menos dos jugando, volvés a entrar con el puntaje del
            que más tiene entre los que siguen.
          </li>
          <li>La segunda vez que te pasás, quedás afuera del todo.</li>
          <li>Gana el último que queda en la mesa (o el que hace chinchón).</li>
        </ul>
      </details>

      <details>
        <summary>Consejos para empezar</summary>
        <ul>
          <li>Tirá primero las cartas altas sueltas (10, 11 y 12): si te agarran con ellas, suman mucho.</li>
          <li>Mirá el pozo: lo que tiran los demás te dice qué juegos están armando.</li>
          <li>No tires cartas que le sirvan al de al lado para completar su pierna o su escalera.</li>
          <li>Si cortás pronto, los demás quedan con muchas cartas sueltas. A veces conviene cortar con 4 o 5 antes que esperar.</li>
        </ul>
      </details>
    </section>
  )
}
