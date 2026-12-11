// Adornos de cada mesa (vistos desde arriba, como las cartas). Van en las esquinas del paño,
// lejos de donde se juegan las cartas, y no se pueden tocar.

/** Humo que sube y se desvanece (cigarrillo, habano). */
function Smoke({ x, y }) {
  return (
    <g className="decor-smoke" transform={`translate(${x} ${y})`}>
      {[0, 1, 2].map((i) => (
        <path
          key={i}
          d="M0 0 C -7 -12, 7 -22, 0 -34 S -8 -56, 0 -70"
          style={{ animationDelay: `${i * 1.3}s` }}
        />
      ))}
    </g>
  )
}

// ---------- Bodegón ----------
function CopaVino() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-tr" aria-hidden="true">
      <defs>
        <radialGradient id="md-vino" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#9b2238" />
          <stop offset="0.7" stopColor="#5c0d1e" />
          <stop offset="1" stopColor="#3d0712" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="44" fill="rgb(255 255 255 / 0.22)" stroke="rgb(255 255 255 / 0.75)" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="33" fill="url(#md-vino)" />
      <ellipse cx="36" cy="34" rx="12" ry="5" fill="#fff" opacity="0.4" transform="rotate(-35 36 34)" />
      <ellipse cx="68" cy="70" rx="7" ry="3" fill="#fff" opacity="0.2" transform="rotate(-35 68 70)" />
    </svg>
  )
}

function Panera() {
  const slice = (x, y, r) => (
    <g transform={`rotate(${r} ${x} ${y})`}>
      <ellipse cx={x} cy={y} rx="24" ry="15" fill="#c98b3f" />
      <ellipse cx={x} cy={y} rx="20" ry="11.5" fill="#f3dfb2" />
      <circle cx={x - 6} cy={y - 2} r="1.6" fill="#d9bf86" />
      <circle cx={x + 5} cy={y + 3} r="1.3" fill="#d9bf86" />
      <circle cx={x + 9} cy={y - 4} r="1.1" fill="#d9bf86" />
    </g>
  )
  return (
    <svg viewBox="0 0 120 100" className="decor decor-bl" aria-hidden="true">
      <ellipse cx="60" cy="50" rx="56" ry="44" fill="#8b5a2b" />
      <ellipse cx="60" cy="50" rx="56" ry="44" fill="none" stroke="#6b4220" strokeWidth="3" strokeDasharray="5 4" />
      <ellipse cx="60" cy="50" rx="46" ry="35" fill="#a26d38" />
      <path d="M22 38 Q60 20 98 38 L96 66 Q60 84 24 66 Z" fill="#fff8ec" opacity="0.9" />
      {slice(46, 44, -18)}
      {slice(70, 52, 12)}
      {slice(54, 62, -5)}
    </svg>
  )
}

// ---------- Bar ----------
function Cenicero({ habano = false }) {
  return (
    <svg viewBox="0 0 150 110" className="decor decor-br decor-wide" aria-hidden="true">
      <defs>
        <radialGradient id={habano ? 'md-cen-h' : 'md-cen'} cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor={habano ? '#c9d6dc' : '#4a4d54'} stopOpacity={habano ? 0.55 : 1} />
          <stop offset="1" stopColor={habano ? '#8fa3ad' : '#2b2d32'} stopOpacity={habano ? 0.7 : 1} />
        </radialGradient>
      </defs>
      <circle cx="58" cy="58" r="44" fill={`url(#${habano ? 'md-cen-h' : 'md-cen'})`} stroke={habano ? 'rgb(255 255 255 / 0.6)' : '#5d6068'} strokeWidth="3" />
      <circle cx="58" cy="58" r="31" fill={habano ? 'rgb(40 50 55 / 0.35)' : '#1f2024'} />
      <circle cx="50" cy="62" r="7" fill="#8d8a86" opacity="0.8" />
      <circle cx="63" cy="52" r="4" fill="#a19d98" opacity="0.7" />
      <circle cx="58" cy="70" r="3" fill="#77736e" opacity="0.8" />
      {habano ? (
        <g>
          <rect x="62" y="48" width="84" height="17" rx="8" fill="#5b3a1f" />
          <rect x="62" y="48" width="84" height="17" rx="8" fill="url(#md-hoja)" opacity="0.5" />
          <rect x="112" y="47" width="11" height="19" rx="2" fill="#b8202e" />
          <rect x="114" y="47" width="7" height="19" fill="#d8b04a" />
          <rect x="60" y="48" width="10" height="17" rx="5" fill="#9a958f" />
          <circle cx="60" cy="56.5" r="5" fill="#e2582a" opacity="0.9" />
          <defs>
            <linearGradient id="md-hoja" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#a87445" />
              <stop offset="0.5" stopColor="#5b3a1f" />
              <stop offset="1" stopColor="#3a2412" />
            </linearGradient>
          </defs>
        </g>
      ) : (
        <g>
          <rect x="64" y="52" width="70" height="9" rx="2" fill="#f4f1ea" />
          <rect x="112" y="52" width="22" height="9" rx="2" fill="#d98b3a" />
          <rect x="112" y="52" width="3" height="9" fill="#c47a2c" />
          <rect x="62" y="52" width="6" height="9" rx="2" fill="#9a958f" />
          <circle cx="62" cy="56.5" r="3.6" fill="#ff6a2b" />
        </g>
      )}
      <Smoke x={60} y={54} />
    </svg>
  )
}

function Cerveza() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-tl" aria-hidden="true">
      <defs>
        <radialGradient id="md-birra" cx="45%" cy="40%" r="60%">
          <stop offset="0" stopColor="#f3b443" />
          <stop offset="1" stopColor="#b8650f" />
        </radialGradient>
      </defs>
      <circle cx="50" cy="50" r="47" fill="#e6d3ad" />
      <circle cx="50" cy="50" r="47" fill="none" stroke="#b8202e" strokeWidth="4" />
      <circle cx="50" cy="50" r="40" fill="none" stroke="#b8202e" strokeWidth="1.2" strokeDasharray="3 3" />
      <circle cx="50" cy="50" r="33" fill="url(#md-birra)" />
      <circle cx="50" cy="50" r="31" fill="none" stroke="#fff7e3" strokeWidth="7" opacity="0.95" />
      <circle cx="42" cy="44" r="2" fill="#fff7e3" opacity="0.8" />
      <circle cx="56" cy="56" r="1.5" fill="#fff7e3" opacity="0.7" />
      <ellipse cx="38" cy="32" rx="9" ry="4" fill="#fff" opacity="0.45" transform="rotate(-35 38 32)" />
    </svg>
  )
}

/** Marcas que dejaron los vasos en la madera. */
function Marcas() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-mr" aria-hidden="true">
      <circle cx="40" cy="44" r="27" fill="none" stroke="rgb(15 6 2 / 0.35)" strokeWidth="3" strokeDasharray="60 6 30 4" />
      <circle cx="60" cy="62" r="25" fill="none" stroke="rgb(15 6 2 / 0.25)" strokeWidth="2.5" strokeDasharray="40 8 70 5" />
    </svg>
  )
}

// ---------- Póker ----------
function Ficha({ x, y, color, r = 18 }) {
  return (
    <g>
      <circle cx={x} cy={y + 2.5} r={r} fill="rgb(0 0 0 / 0.35)" />
      <circle cx={x} cy={y} r={r} fill={color} />
      <circle cx={x} cy={y} r={r - 3.5} fill="none" stroke="#fff" strokeWidth="5" strokeDasharray={`${((r - 3.5) * Math.PI) / 6} ${((r - 3.5) * Math.PI) / 6}`} />
      <circle cx={x} cy={y} r={r * 0.55} fill={color} stroke="#fff" strokeWidth="1.4" strokeDasharray="2 2" />
    </g>
  )
}

function Fichas({ className }) {
  return (
    <svg viewBox="0 0 110 100" className={`decor ${className}`} aria-hidden="true">
      <Ficha x={34} y={60} color="#1f2b4a" />
      <Ficha x={38} y={54} color="#1f2b4a" />
      <Ficha x={42} y={48} color="#1f2b4a" />
      <Ficha x={72} y={62} color="#b3202d" />
      <Ficha x={74} y={56} color="#b3202d" />
      <Ficha x={60} y={30} color="#1d1d1f" />
      <Ficha x={88} y={36} color="#2c7a4b" r={15} />
    </svg>
  )
}

function Dealer() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-tr decor-sm" aria-hidden="true">
      <circle cx="50" cy="53" r="30" fill="rgb(0 0 0 / 0.35)" />
      <circle cx="50" cy="50" r="30" fill="#fbf7ee" stroke="#d4af37" strokeWidth="3" />
      <text x="50" y="62" textAnchor="middle" fontSize="32" fontFamily="'Alfa Slab One', serif" fill="#1d1d1f">D</text>
    </svg>
  )
}

// ---------- Campo ----------
function Mate() {
  return (
    <svg viewBox="0 0 120 110" className="decor decor-tr" aria-hidden="true">
      <defs>
        <radialGradient id="md-calabaza" cx="40%" cy="35%" r="65%">
          <stop offset="0" stopColor="#9a6a3c" />
          <stop offset="1" stopColor="#4e3018" />
        </radialGradient>
        <linearGradient id="md-metal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f1f3f6" />
          <stop offset="0.5" stopColor="#a8afb8" />
          <stop offset="1" stopColor="#d9dde2" />
        </linearGradient>
      </defs>
      <circle cx="52" cy="60" r="42" fill="url(#md-calabaza)" />
      <circle cx="52" cy="60" r="33" fill="none" stroke="#d8c48d" strokeWidth="5" />
      <circle cx="52" cy="60" r="30" fill="#5f7a2e" />
      <circle cx="44" cy="54" r="10" fill="#8aa548" opacity="0.8" />
      <circle cx="61" cy="68" r="6" fill="#4b6323" opacity="0.8" />
      <circle cx="40" cy="70" r="2" fill="#3c5119" />
      <circle cx="64" cy="50" r="1.6" fill="#3c5119" />
      <g transform="rotate(-38 52 60)">
        <rect x="50" y="57" width="70" height="6" rx="3" fill="url(#md-metal)" />
        <rect x="108" y="55" width="13" height="10" rx="4" fill="url(#md-metal)" />
        <ellipse cx="50" cy="60" rx="7" ry="5" fill="url(#md-metal)" />
      </g>
    </svg>
  )
}

function Termo() {
  return (
    <svg viewBox="0 0 170 70" className="decor decor-bl decor-wide" aria-hidden="true">
      <defs>
        <linearGradient id="md-termo" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#dfe3e7" />
          <stop offset="0.35" stopColor="#9aa3ad" />
          <stop offset="0.7" stopColor="#6e7781" />
          <stop offset="1" stopColor="#a7b0b9" />
        </linearGradient>
      </defs>
      <rect x="8" y="16" width="126" height="40" rx="14" fill="rgb(0 0 0 / 0.3)" transform="translate(3 4)" />
      <rect x="8" y="16" width="126" height="40" rx="14" fill="url(#md-termo)" />
      <rect x="130" y="20" width="32" height="32" rx="8" fill="#2b2f35" />
      <rect x="152" y="27" width="12" height="18" rx="4" fill="#3d434a" />
      <rect x="18" y="22" width="100" height="5" rx="2.5" fill="#fff" opacity="0.45" />
    </svg>
  )
}

// ---------- Café ----------
function Pocillo() {
  return (
    <svg viewBox="0 0 120 110" className="decor decor-bl" aria-hidden="true">
      <defs>
        <radialGradient id="md-crema" cx="45%" cy="42%" r="60%">
          <stop offset="0" stopColor="#c08a52" />
          <stop offset="0.6" stopColor="#7a4721" />
          <stop offset="1" stopColor="#3d200c" />
        </radialGradient>
      </defs>
      <circle cx="56" cy="58" r="46" fill="rgb(0 0 0 / 0.12)" transform="translate(2 3)" />
      <circle cx="56" cy="58" r="46" fill="#fdfdfc" stroke="#d9d7d2" strokeWidth="2" />
      <circle cx="56" cy="58" r="37" fill="none" stroke="#ecebe7" strokeWidth="2" />
      <rect x="84" y="51" width="26" height="14" rx="7" fill="#fdfdfc" stroke="#d1cec8" strokeWidth="2" />
      <circle cx="56" cy="58" r="28" fill="#fdfdfc" stroke="#d1cec8" strokeWidth="2.5" />
      <circle cx="56" cy="58" r="22" fill="url(#md-crema)" />
      <ellipse cx="49" cy="52" rx="6" ry="3" fill="#f0d2a8" opacity="0.5" transform="rotate(-30 49 52)" />
      <g transform="rotate(25 56 58)">
        <rect x="18" y="86" width="44" height="4" rx="2" fill="#b9bec4" />
        <ellipse cx="14" cy="88" rx="8" ry="5.5" fill="#c9ced4" />
      </g>
    </svg>
  )
}

function Medialuna() {
  return (
    <svg viewBox="0 0 120 100" className="decor decor-tr" aria-hidden="true">
      <defs>
        <linearGradient id="md-medialuna" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f2be62" />
          <stop offset="0.6" stopColor="#c97b2a" />
          <stop offset="1" stopColor="#8f4f17" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="54" rx="54" ry="40" fill="#fdfdfc" stroke="#d9d7d2" strokeWidth="2" />
      <path d="M12 72 C 14 22, 106 22, 108 72 C 98 64, 84 60, 60 60 C 36 60, 22 64, 12 72 Z" fill="url(#md-medialuna)" />
      <path d="M30 64 C 27 52, 28 42, 33 34 M45 61 C 43 50, 44 40, 47 30 M60 60 C 60 50, 60 40, 60 27 M75 61 C 77 50, 76 40, 73 30 M90 64 C 93 52, 92 42, 87 34" stroke="#9a5a1c" strokeWidth="2" fill="none" opacity="0.55" strokeLinecap="round" />
      <path d="M36 42 C 48 34, 72 34, 84 42" stroke="#fde7b0" strokeWidth="3" fill="none" opacity="0.6" strokeLinecap="round" />
      <rect x="22" y="76" width="12" height="12" rx="2.5" fill="#fff" stroke="#e2e0dc" transform="rotate(12 26 80)" />
      <rect x="38" y="80" width="11" height="11" rx="2.5" fill="#fff" stroke="#e2e0dc" transform="rotate(-8 39 83)" />
    </svg>
  )
}

// ---------- Club ----------
function Whisky() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-tl" aria-hidden="true">
      <rect x="10" y="10" width="80" height="80" rx="20" fill="rgb(255 255 255 / 0.14)" stroke="rgb(255 255 255 / 0.55)" strokeWidth="3" />
      <rect x="19" y="19" width="62" height="62" rx="15" fill="#c27a1e" opacity="0.85" />
      <rect x="27" y="28" width="22" height="22" rx="5" fill="rgb(255 255 255 / 0.55)" transform="rotate(14 38 39)" />
      <rect x="48" y="44" width="20" height="20" rx="5" fill="rgb(255 255 255 / 0.45)" transform="rotate(-18 58 54)" />
      <ellipse cx="30" cy="22" rx="12" ry="4" fill="#fff" opacity="0.35" transform="rotate(-30 30 22)" />
    </svg>
  )
}

/** Adornos de cada mesa. */
// ---------- Medianoche (tienda) ----------
function Luna() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-tr decor-flat" aria-hidden="true">
      <circle cx="50" cy="50" r="30" fill="#f6e7a8" />
      <circle cx="62" cy="42" r="27" fill="#141b3d" />
      <g fill="#f6e7a8">
        <path d="M20 22 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z" />
        <path d="M78 78 l1.5 3.5 3.5 1.5 -3.5 1.5 -1.5 3.5 -1.5 -3.5 -3.5 -1.5 3.5 -1.5z" />
        <circle cx="84" cy="24" r="2" />
      </g>
    </svg>
  )
}
function Vela() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-bl" aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill="#c9a24b" />
      <circle cx="50" cy="50" r="33" fill="#8a6a26" />
      <circle cx="50" cy="50" r="22" fill="#f3ecd8" />
      <circle cx="50" cy="50" r="9" fill="rgb(255 200 90 / 0.55)" />
      <circle cx="50" cy="50" r="4" fill="#fff6c8" />
    </svg>
  )
}

// ---------- Tango (tienda) ----------
function Rosa() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-tr" aria-hidden="true">
      <path d="M50 52 C 60 70, 72 82, 88 96" stroke="#2f5d2a" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M70 76 c 8 -10 18 -8 20 -4 c -6 6 -14 8 -20 4z" fill="#3f7a35" />
      <circle cx="46" cy="46" r="22" fill="#9e0f22" />
      <circle cx="46" cy="46" r="16" fill="#c2162e" />
      <path d="M46 32 c 10 2 14 10 10 16 c -4 6 -14 4 -14 -2 c 0 -5 6 -6 8 -3" fill="none" stroke="#7a0a19" strokeWidth="3" />
      <path d="M32 44 c -2 10 6 18 16 16" fill="none" stroke="#7a0a19" strokeWidth="3" />
    </svg>
  )
}
function Sombrero() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-bl" aria-hidden="true">
      <ellipse cx="50" cy="52" rx="42" ry="36" fill="#1b1b1f" />
      <ellipse cx="50" cy="52" rx="42" ry="36" fill="none" stroke="#33333a" strokeWidth="2" />
      <ellipse cx="50" cy="50" rx="24" ry="20" fill="#26262c" />
      <ellipse cx="50" cy="50" rx="25" ry="21" fill="none" stroke="#b01e2e" strokeWidth="5" />
      <path d="M38 48 c 6 -6 18 -6 24 0" stroke="#111" strokeWidth="3" fill="none" />
    </svg>
  )
}

// ---------- Playa (tienda) ----------
function Sombrilla() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-tr" aria-hidden="true">
      <g transform="translate(50 50)">
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <path key={i} d="M0 0 L40 0 A40 40 0 0 1 28.3 28.3 Z" transform={`rotate(${i * 45})`} fill={i % 2 ? '#fff4e0' : '#e8452c'} />
        ))}
        <circle r="40" fill="none" stroke="rgb(0 0 0 / 0.15)" strokeWidth="1.5" />
        <circle r="4" fill="#7a4a1f" />
      </g>
    </svg>
  )
}
function Estrella() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-bl decor-flat" aria-hidden="true">
      <path d="M50 12 L60 40 L90 40 L66 58 L75 88 L50 70 L25 88 L34 58 L10 40 L40 40 Z" fill="#f08a4b" stroke="#c9642a" strokeWidth="3" strokeLinejoin="round" />
      <g fill="#ffd2a8">
        <circle cx="50" cy="32" r="2.5" /><circle cx="50" cy="48" r="3" /><circle cx="64" cy="50" r="2.5" /><circle cx="36" cy="50" r="2.5" /><circle cx="56" cy="64" r="2.5" /><circle cx="44" cy="64" r="2.5" />
      </g>
    </svg>
  )
}

// ---------- Parrilla (tienda) ----------
function Choripan() {
  return (
    <svg viewBox="0 0 120 100" className="decor decor-wide decor-tr" aria-hidden="true">
      {/* tabla de madera */}
      <rect x="6" y="14" width="108" height="72" rx="10" fill="#b07a43" />
      <rect x="6" y="14" width="108" height="72" rx="10" fill="none" stroke="#7d5127" strokeWidth="3" />
      <path d="M14 30 H106 M14 48 H106 M14 66 H106" stroke="#9a6634" strokeWidth="1.2" opacity="0.6" />
      <circle cx="104" cy="24" r="3.5" fill="#5a3a1c" />
      {/* pan */}
      <rect x="18" y="34" width="84" height="32" rx="16" fill="#d99a4e" />
      <rect x="18" y="34" width="84" height="32" rx="16" fill="none" stroke="#a86a2a" strokeWidth="2" />
      <path d="M28 40 Q60 34 92 40" stroke="#f2c98a" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* chorizo */}
      <rect x="22" y="44" width="76" height="14" rx="7" fill="#9b3a22" />
      <path d="M34 46 l4 10 M50 46 l4 10 M66 46 l4 10 M82 46 l4 10" stroke="#5e1d0d" strokeWidth="2.5" strokeLinecap="round" />
      {/* chimichurri */}
      <g fill="#3f7d2a">
        <circle cx="40" cy="50" r="1.8" /><circle cx="58" cy="52" r="1.6" /><circle cx="73" cy="49" r="1.8" /><circle cx="88" cy="53" r="1.5" />
      </g>
      <g fill="#d1341f">
        <circle cx="47" cy="53" r="1.3" /><circle cx="64" cy="48" r="1.2" /><circle cx="80" cy="55" r="1.3" />
      </g>
    </svg>
  )
}
function Fernet() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-bl" aria-hidden="true">
      <circle cx="50" cy="50" r="42" fill="rgb(255 255 255 / 0.18)" stroke="rgb(255 255 255 / 0.7)" strokeWidth="2.5" />
      <circle cx="50" cy="50" r="35" fill="#2a1408" />
      {/* espuma */}
      <circle cx="50" cy="50" r="30" fill="#c99a6b" />
      <circle cx="50" cy="50" r="24" fill="#e2c19b" />
      <circle cx="42" cy="44" r="5" fill="#f3e2cc" /><circle cx="58" cy="56" r="4" fill="#f3e2cc" /><circle cx="56" cy="40" r="3" fill="#f3e2cc" />
      {/* hielo */}
      <rect x="30" y="54" width="12" height="12" rx="2" fill="rgb(255 255 255 / 0.55)" transform="rotate(18 36 60)" />
      <ellipse cx="34" cy="30" rx="10" ry="4" fill="#fff" opacity="0.35" transform="rotate(-35 34 30)" />
    </svg>
  )
}

// ---------- Quincho de verano (tienda) ----------
function Sandia() {
  return (
    <svg viewBox="0 0 110 100" className="decor decor-tr" aria-hidden="true">
      <g transform="rotate(-8 55 50)">
        <path d="M8 34 A47 47 0 0 0 102 34 Z" fill="#2e7d32" />
        <path d="M13 34 A42 42 0 0 0 97 34 Z" fill="#c8f0a8" />
        <path d="M17 34 A38 38 0 0 0 93 34 Z" fill="#ef3e4a" />
        <g fill="#1d1d1d">
          <ellipse cx="38" cy="46" rx="2" ry="3.4" transform="rotate(-20 38 46)" /><ellipse cx="55" cy="56" rx="2" ry="3.4" />
          <ellipse cx="72" cy="46" rx="2" ry="3.4" transform="rotate(20 72 46)" /><ellipse cx="48" cy="40" rx="1.8" ry="3" />
          <ellipse cx="63" cy="40" rx="1.8" ry="3" /><ellipse cx="55" cy="66" rx="1.8" ry="3" />
        </g>
      </g>
    </svg>
  )
}
function Pileta() {
  return (
    <svg viewBox="0 0 140 100" className="decor decor-wide decor-bl decor-flat" aria-hidden="true">
      <rect x="6" y="10" width="128" height="84" rx="14" fill="#e9eef0" />
      <rect x="14" y="18" width="112" height="68" rx="9" fill="#2bb3d6" />
      <path d="M22 36 q8 -5 16 0 t16 0 t16 0 t16 0 t16 0 t16 0" stroke="#bff0fb" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M22 56 q8 -5 16 0 t16 0 t16 0 t16 0 t16 0 t16 0" stroke="#8fe2f5" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M30 74 q8 -5 16 0 t16 0 t16 0 t16 0 t16 0" stroke="#bff0fb" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* escalera */}
      <g stroke="#b9c3c8" strokeWidth="3.5" strokeLinecap="round" fill="none">
        <path d="M100 4 V30 M114 4 V30" />
        <path d="M100 14 H114 M100 24 H114" strokeWidth="2.5" />
      </g>
      {/* flotador */}
      <circle cx="52" cy="58" r="13" fill="none" stroke="#ff6b3d" strokeWidth="8" />
      <circle cx="52" cy="58" r="13" fill="none" stroke="#fff" strokeWidth="8" strokeDasharray="10.2 10.2" />
    </svg>
  )
}

// ---------- Tribuna (tienda) ----------
function Bombo() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-tr" aria-hidden="true">
      <circle cx="50" cy="50" r="44" fill="#1e3f8a" />
      <circle cx="50" cy="50" r="44" fill="none" stroke="#f2c230" strokeWidth="5" />
      <circle cx="50" cy="50" r="37" fill="#f4ecdc" />
      <circle cx="50" cy="50" r="37" fill="none" stroke="#d8ccb2" strokeWidth="2" />
      <g stroke="#c9b48a" strokeWidth="1.5">
        <path d="M50 6 L50 13 M50 87 L50 94 M6 50 L13 50 M87 50 L94 50 M19 19 L24 24 M76 76 L81 81 M81 19 L76 24 M19 81 L24 76" />
      </g>
      {/* palo */}
      <g transform="rotate(35 50 50)">
        <rect x="46" y="12" width="8" height="58" rx="4" fill="#8a5a2b" />
        <circle cx="50" cy="12" r="10" fill="#e8e2d4" stroke="#b5aa94" strokeWidth="2" />
      </g>
    </svg>
  )
}
function VasoCancha() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-sm decor-bl" aria-hidden="true">
      <circle cx="50" cy="50" r="40" fill="#fff" stroke="#d0d6da" strokeWidth="3" />
      <circle cx="50" cy="50" r="33" fill="#7a3d12" />
      <circle cx="50" cy="50" r="33" fill="none" stroke="#e03131" strokeWidth="5" strokeDasharray="12 8" />
      <ellipse cx="38" cy="38" rx="9" ry="4" fill="#fff" opacity="0.35" transform="rotate(-35 38 38)" />
      {/* sorbete */}
      <rect x="54" y="8" width="5" height="40" rx="2.5" fill="#f2c230" transform="rotate(25 56 28)" />
    </svg>
  )
}
const PAPELITOS = Array.from({ length: 26 }, (_, i) => {
  const r = (k) => ((Math.sin(i * 97.13 + k * 13.7) + 1) / 2)
  return { x: 4 + r(1) * 92, y: 4 + r(2) * 92, a: Math.round(r(3) * 180), c: ['#fff', '#7cc6f0', '#fff', '#f2c230'][i % 4] }
})
function Papelitos() {
  return (
    <svg className="decor-papelitos" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      {PAPELITOS.map((p, i) => (
        <rect key={i} x={p.x} y={p.y} width="2.6" height="1.6" fill={p.c} transform={`rotate(${p.a} ${p.x} ${p.y})`} opacity="0.85" />
      ))}
    </svg>
  )
}

// ---------- Fileteado (tienda) ----------
function Voluta({ className }) {
  return (
    <svg viewBox="0 0 120 120" className={`decor decor-flat ${className}`} aria-hidden="true">
      <path d="M6 6 C 46 6, 76 26, 82 58 C 88 90, 62 106, 46 94 C 32 83, 42 64, 58 70" fill="none" stroke="#c8202f" strokeWidth="11" strokeLinecap="round" />
      <path d="M6 6 C 46 6, 76 26, 82 58 C 88 90, 62 106, 46 94 C 32 83, 42 64, 58 70" fill="none" stroke="#ffd9a0" strokeWidth="2" strokeLinecap="round" />
      <path d="M6 24 C 32 28, 50 46, 50 68" fill="none" stroke="#1f8a4c" strokeWidth="7" strokeLinecap="round" />
      <path d="M6 24 C 32 28, 50 46, 50 68" fill="none" stroke="#c9f2b4" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M24 6 C 28 4, 36 12, 34 20 C 26 20, 20 12, 24 6 Z" fill="#2c66c9" stroke="#cfe0ff" strokeWidth="1.2" />
      <path d="M92 46 C 106 36, 118 44, 114 56 C 104 60, 94 56, 92 46 Z" fill="#1f8a4c" stroke="#c9f2b4" strokeWidth="1.2" />
      <path d="M80 106 C 86 118, 78 128, 68 124 C 66 114, 72 106, 80 106 Z" fill="#2c66c9" stroke="#cfe0ff" strokeWidth="1.2" />
      <circle cx="58" cy="70" r="5" fill="#e2b23a" />
    </svg>
  )
}

// ---------- La oficina (tienda) ----------
function Notebook() {
  return (
    <svg viewBox="0 0 130 100" className="decor decor-wide decor-tr" aria-hidden="true">
      <rect x="8" y="8" width="114" height="76" rx="7" fill="#c3c8cf" />
      <rect x="8" y="8" width="114" height="76" rx="7" fill="none" stroke="#8d949c" strokeWidth="2" />
      <rect x="15" y="14" width="100" height="64" rx="3" fill="#fff" />
      {/* planilla */}
      <rect x="15" y="14" width="100" height="9" fill="#1e7a45" />
      <g stroke="#cfd6db" strokeWidth="1">
        <path d="M15 32 H115 M15 41 H115 M15 50 H115 M15 59 H115 M15 68 H115" />
        <path d="M38 23 V78 M62 23 V78 M88 23 V78" />
      </g>
      <g fill="#9aa4ad">
        <rect x="19" y="26" width="14" height="3" /><rect x="42" y="35" width="15" height="3" /><rect x="66" y="44" width="17" height="3" />
        <rect x="92" y="53" width="18" height="3" /><rect x="19" y="62" width="12" height="3" /><rect x="66" y="71" width="14" height="3" />
      </g>
      <rect x="0" y="84" width="130" height="10" rx="4" fill="#9ca3ab" />
      <rect x="52" y="84" width="26" height="4" rx="2" fill="#7c838b" />
    </svg>
  )
}
function Taza() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-bl" aria-hidden="true">
      <rect x="74" y="40" width="20" height="20" rx="10" fill="none" stroke="#f4f4f2" strokeWidth="7" />
      <circle cx="48" cy="50" r="36" fill="#f4f4f2" stroke="#d6d6d2" strokeWidth="2" />
      <circle cx="48" cy="50" r="28" fill="#4a2a17" />
      <circle cx="48" cy="50" r="22" fill="#6b3d20" />
      <ellipse cx="38" cy="40" rx="8" ry="3.5" fill="#fff" opacity="0.3" transform="rotate(-35 38 40)" />
    </svg>
  )
}
function PostIt() {
  return (
    <svg viewBox="0 0 100 100" className="decor decor-br decor-postit" aria-hidden="true">
      <path d="M8 8 H92 V78 L78 92 H8 Z" fill="#ffe66d" />
      <path d="M92 78 L78 78 L78 92 Z" fill="#e6c94a" />
      <g fontFamily="'Bricolage Grotesque', sans-serif" fontWeight="700" fontSize="11.5" fill="#3a3220">
        <text x="16" y="28">Si viene</text>
        <text x="16" y="44">el jefe,</text>
        <text x="16" y="60">cambiá de</text>
        <text x="16" y="76">pestaña</text>
      </g>
    </svg>
  )
}

export default function MesaDecor({ mesa }) {
  switch (mesa) {
    case 'bodegon':
      return (
        <div className="felt-decor">
          <CopaVino />
          <Panera />
        </div>
      )
    case 'bar':
      return (
        <div className="felt-decor">
          <Cerveza />
          <Marcas />
          <Cenicero />
        </div>
      )
    case 'poker':
      return (
        <div className="felt-decor">
          <div className="poker-line" />
          <Fichas className="decor-bl" />
          <Dealer />
        </div>
      )
    case 'campo':
      return (
        <div className="felt-decor">
          <Termo />
          <Mate />
        </div>
      )
    case 'cafe':
      return (
        <div className="felt-decor">
          <Medialuna />
          <Pocillo />
        </div>
      )
    case 'club':
      return (
        <div className="felt-decor">
          <div className="club-studs" />
          <div className="club-haze" />
          <Whisky />
          <Cenicero habano />
        </div>
      )
    case 'medianoche':
      return (
        <div className="felt-decor">
          <Luna />
          <Vela />
        </div>
      )
    case 'tango':
      return (
        <div className="felt-decor">
          <Rosa />
          <Sombrero />
        </div>
      )
    case 'playa':
      return (
        <div className="felt-decor">
          <div className="playa-toalla" />
          <Sombrilla />
          <Estrella />
        </div>
      )
    case 'parrilla':
      return (
        <div className="felt-decor">
          <div className="parrilla-repasador" />
          <Choripan />
          <Fernet />
        </div>
      )
    case 'quincho':
      return (
        <div className="felt-decor">
          <Sandia />
          <Pileta />
        </div>
      )
    case 'tribuna':
      return (
        <div className="felt-decor">
          <div className="tribuna-lineas" />
          <Papelitos />
          <Bombo />
          <VasoCancha />
        </div>
      )
    case 'fileteado':
      return (
        <div className="felt-decor">
          <div className="filete-borde" />
          <Voluta className="voluta-tl" />
          <Voluta className="voluta-br" />
        </div>
      )
    case 'oficina':
      return (
        <div className="felt-decor">
          <Notebook />
          <Taza />
          <PostIt />
        </div>
      )
    default:
      return null
  }
}
