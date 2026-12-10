// Íconos propios de la app: trazo redondeado que toma el color del texto,
// en la misma línea que el engranaje y la campana del encabezado.

const PATHS = {
  // Contra la máquina: cabeza de robot
  robot: (
    <>
      <path d="M12 3v2.5" />
      <circle cx="12" cy="2.6" r="0.9" fill="currentColor" stroke="none" />
      <rect x="4.5" y="5.5" width="15" height="12" rx="3.5" />
      <circle cx="9" cy="11" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="15" cy="11" r="1.6" fill="currentColor" stroke="none" />
      <path d="M9.5 14.6h5" />
      <path d="M4.5 10.5H3a1 1 0 0 0-1 1v1.5a1 1 0 0 0 1 1h1.5M19.5 10.5H21a1 1 0 0 1 1 1v1.5a1 1 0 0 1-1 1h-1.5" />
      <path d="M8.5 17.5v3h7v-3" />
    </>
  ),
  // Contacto: un sobre
  mail: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2.5" />
      <path d="m3.8 6.5 8.2 6.3 8.2-6.3" />
    </>
  ),
  // Online: el mundo con meridianos
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.6 2.5 3.9 5.5 3.9 9s-1.3 6.5-3.9 9c-2.6-2.5-3.9-5.5-3.9-9S9.4 5.5 12 3Z" />
      <path d="M4.6 7.5h14.8M4.6 16.5h14.8" />
    </>
  ),
  // Competitivo: copa
  trophy: (
    <>
      <path d="M7 3.5h10v5.5a5 5 0 0 1-10 0V3.5Z" />
      <path d="M7 5.5H4.5v1.2A3.3 3.3 0 0 0 7.6 10M17 5.5h2.5v1.2a3.3 3.3 0 0 1-3.1 3.3" />
      <path d="M12 14v3.5M8.5 20.5h7M9.5 17.5h5l.8 3h-6.6l.8-3Z" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3l1.6-2.5h6.8L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
      <circle cx="12" cy="13" r="3.6" />
    </>
  ),
  gear: (
    <path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Zm7.4-2.5a7.6 7.6 0 0 0 0-2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-1.7-1L15 3.5h-4l-.3 2.5a7.4 7.4 0 0 0-1.7 1l-2.4-1-2 3.4 2 1.6a7.6 7.6 0 0 0 0 2l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 1.7 1l.3 2.5h4l.3-2.5a7.4 7.4 0 0 0 1.7-1l2.4 1 2-3.4-2-1.6Z" />
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="m15.5 15.5 5 5" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2.2" />
      <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
      <path d="M12 14.5v2.5" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="4" />
      <path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15l1.5-2Z" />
      <path d="M10 20.5a2.2 2.2 0 0 0 4 0" />
    </>
  ),
  // Instalar la app: celular con flecha
  install: (
    <>
      <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
      <path d="M12 7v7.5M9 11.8l3 3 3-3" />
      <path d="M10.5 18.5h3" />
    </>
  ),
  flame: (
    <path d="M12 21c-3.9 0-6.5-2.6-6.5-6 0-3.8 3.3-5.6 3.8-9.5 2.7 1.6 4 3.8 4 6.2.9-.6 1.5-1.6 1.6-2.9 2 1.6 3.6 3.6 3.6 6.2 0 3.4-2.6 6-6.5 6Z" />
  ),
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  // Administrar: escudo con tilde
  shield: (
    <>
      <path d="M12 2.8 4.5 5.8v5.6c0 4.6 3.1 8.4 7.5 9.8 4.4-1.4 7.5-5.2 7.5-9.8V5.8L12 2.8Z" />
      <path d="m8.8 12 2.3 2.3 4.3-4.6" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8.5" r="3.4" />
      <path d="M2.8 19.5c.6-3.4 3.1-5.3 6.2-5.3s5.6 1.9 6.2 5.3" />
      <path d="M15.5 5.4a3.2 3.2 0 0 1 0 6.2M17.4 14.5c2 .6 3.4 2.3 3.8 5" />
    </>
  ),
  chart: (
    <>
      <path d="M3.5 20.5h17" />
      <rect x="5" y="12" width="3" height="6" rx="0.8" />
      <rect x="10.5" y="7" width="3" height="11" rx="0.8" />
      <rect x="16" y="3.5" width="3" height="14.5" rx="0.8" />
    </>
  ),
  cards: (
    <>
      <rect x="3.5" y="5" width="10" height="15" rx="1.8" transform="rotate(-10 8.5 12.5)" />
      <rect x="10" y="4" width="10" height="15" rx="1.8" transform="rotate(8 15 11.5)" />
    </>
  ),
  table: (
    <>
      <ellipse cx="12" cy="10" rx="9" ry="5" />
      <path d="M3 10v2c0 2.8 4 5 9 5s9-2.2 9-5v-2M8 16.5 7 21M16 16.5l1 4.5" />
    </>
  ),
  sticker: (
    <>
      <path d="M20.5 12.5V6a2.5 2.5 0 0 0-2.5-2.5H6A2.5 2.5 0 0 0 3.5 6v12A2.5 2.5 0 0 0 6 20.5h6.5z" />
      <path d="M12.5 20.5c0-4.4 3.6-8 8-8M8.5 10h.01M14.5 10h.01M8.5 14.5c1 1 2.4 1.4 3.5 1.2" />
    </>
  ),
  bolt: <path d="M13.5 2.5 5 13.5h6l-1 8 8.5-11h-6z" />,
  shop: (
    <>
      <path d="M4 9.5 5.5 4h13L20 9.5M4 9.5h16M4 9.5c0 1.7 1.3 3 3 3s3-1.3 3-3c0 1.7 1.3 3 2 3s2-1.3 2-3c0 1.7 1.3 3 3 3s3-1.3 3-3" />
      <path d="M5.5 12v8.5h13V12M10 20.5v-5h4v5" />
    </>
  ),
  chest: (
    <>
      <path d="M3.5 10.5h17V19a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 19z" />
      <path d="M3.5 10.5V9a5 5 0 0 1 5-5h7a5 5 0 0 1 5 5v1.5M3.5 14h17" />
      <rect x="10.2" y="12.3" width="3.6" height="4" rx="0.8" />
    </>
  ),
  book: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z" />
      <path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5M8.5 7.5h7M8.5 11h5" />
    </>
  ),
  bug: (
    <>
      <rect x="7" y="7.5" width="10" height="12.5" rx="5" />
      <path d="M9.5 7.5a2.5 2.5 0 0 1 5 0M12 12v8M7 12H3.5M20.5 12H17M7.4 9 4.5 6.5M16.6 9l2.9-2.5M7.4 16.5 4.5 19M16.6 16.5l2.9 2.5" />
    </>
  ),
  tasks: (
    <>
      <rect x="4.5" y="3.5" width="15" height="17.5" rx="2.5" />
      <path d="M9 3.5V2.5h6v1" />
      <path d="m7.8 9.2 1.4 1.4 2.4-2.6M13.5 9.5h3.2M7.8 15.2l1.4 1.4 2.4-2.6M13.5 15.5h3.2" />
    </>
  ),
  trash: (
    <>
      <path d="M4 6.5h16M9.5 6.5V4.2h5v2.3" />
      <path d="M6 6.5 7 20a1.5 1.5 0 0 0 1.5 1.4h7A1.5 1.5 0 0 0 17 20l1-13.5" />
      <path d="M10 10.5v6.5M14 10.5v6.5" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  // Redes del perfil
  instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  facebook: <path d="M14.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4a20 20 0 0 0-2.4-.1c-2.4 0-4 1.4-4 4.1v2.1H8.6v3h2.7V21" />,
  x: <path d="M4 4l16 16M20 4 4 20" />,
  link: (
    <>
      <path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1" />
      <path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" />
    </>
  ),
  // Voces prendidas / apagadas: parlante
  voice: (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11" />
    </>
  ),
  'voice-off': (
    <>
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
      <path d="m16 9.5 5 5M21 9.5l-5 5" />
    </>
  ),
  // Música prendida / apagada: corchea
  music: (
    <>
      <path d="M9 17.5V5.5l10-2v11.5" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="16.5" cy="15" r="2.5" />
    </>
  ),
  'music-off': (
    <>
      <path d="M9 17.5V5.5l10-2v11.5" />
      <circle cx="6.5" cy="17.5" r="2.5" />
      <circle cx="16.5" cy="15" r="2.5" />
      <path d="M3.5 3.5l17 17" />
    </>
  ),
  back: <path d="M14.5 5 7.5 12l7 7" />,
  flag: (
    <>
      <path d="M6 21V4" />
      <path d="M6 4.5c4-2 6.5 2 12 0v9c-5.5 2-8-2-12 0" />
    </>
  ),
  chat: (
    <>
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4.5 4v-4h0A2.5 2.5 0 0 1 3 13.5" />
      <path d="M8 8.5h8M8 12h5" />
    </>
  ),
  gift: (
    <>
      <rect x="3.5" y="8" width="17" height="4" rx="1" />
      <path d="M5 12v7.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V12M12 8v13" />
      <path d="M12 8C10.5 4 6.5 3.5 6.5 6c0 1.6 2.6 2 5.5 2 2.9 0 5.5-.4 5.5-2 0-2.5-4-2-5.5 2" />
    </>
  ),
  // Compartir: flecha que sale de la caja
  share: (
    <>
      <path d="M12 3.5v11M8 7.5l4-4 4 4" />
      <path d="M8.5 10.5H7A2.5 2.5 0 0 0 4.5 13v5A2.5 2.5 0 0 0 7 20.5h10a2.5 2.5 0 0 0 2.5-2.5v-5a2.5 2.5 0 0 0-2.5-2.5h-1.5" />
    </>
  ),
  // WhatsApp: globito redondo con el teléfono
  whatsapp: (
    <>
      <path d="M4 20l1.2-4A8.3 8.3 0 1 1 8.4 19z" />
      <path d="M9 8.6c0 3.4 2.9 6.3 6.3 6.3l1-1.5-1.9-1-1 .8a4.6 4.6 0 0 1-2.6-2.6l.8-1-1-1.9z" />
    </>
  ),
  copy: (
    <>
      <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
      <path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5" />
    </>
  ),
}

/** Ícono de línea. `name`: robot, globe, trophy, camera, gear, search, lock, user, bell, install, flame, check, shield, users, chart, tasks, trash, plus. */
export default function Icon({ name, size = 22, className = '', strokeWidth = 1.8, title }) {
  return (
    <svg
      className={`icon ${className}`}
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={title ? undefined : 'true'}
      role={title ? 'img' : undefined}
    >
      {title && <title>{title}</title>}
      {PATHS[name]}
    </svg>
  )
}

const MEDALS = [
  ['#f3d77a', '#b8892b', '#7a5a14'], // oro
  ['#eef0f2', '#a3a9b0', '#5f656c'], // plata
  ['#e8a873', '#a9612f', '#6a3814'], // bronce
]

/** Medalla de los tres primeros del ranking: moneda con cinta y el número del puesto. */
export function Medal({ place, size = 28 }) {
  const [light, mid, dark] = MEDALS[place - 1]
  const id = `medal-${place}`
  return (
    <svg className="medal" viewBox="0 0 24 28" width={size * (24 / 28)} height={size} role="img" aria-label={`Puesto ${place}`}>
      <defs>
        <radialGradient id={id} cx="38%" cy="35%" r="70%">
          <stop offset="0" stopColor={light} />
          <stop offset="1" stopColor={mid} />
        </radialGradient>
      </defs>
      <path d="M7 1h4l2.2 8H9.2L7 1ZM17 1h-4l-2.2 8h4L17 1Z" fill="#c23a2e" stroke="#7d1f17" strokeWidth="0.8" strokeLinejoin="round" />
      <circle cx="12" cy="17.5" r="9" fill={`url(#${id})`} stroke={dark} strokeWidth="1.2" />
      <circle cx="12" cy="17.5" r="6.6" fill="none" stroke={dark} strokeOpacity="0.45" strokeWidth="0.8" />
      <text
        x="12"
        y="21.4"
        textAnchor="middle"
        fontFamily="'Alfa Slab One', serif"
        fontSize="10.5"
        fill={dark}
      >
        {place}
      </text>
    </svg>
  )
}
