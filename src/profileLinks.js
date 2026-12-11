// Redes del perfil: se guarda solo el usuario de cada red (o el link completo, para "web").
// Acepta que la persona pegue el link entero o escriba @usuario.

export const BIO_MAX = 160

export const NETWORKS = [
  {
    id: 'instagram',
    label: 'Instagram',
    icon: 'instagram',
    placeholder: '@usuario',
    re: /^[A-Za-z0-9._]{1,30}$/,
    hosts: ['instagram.com'],
    url: (h) => `https://instagram.com/${h}`,
    show: (h) => `@${h}`,
  },
  {
    id: 'facebook',
    label: 'Facebook',
    icon: 'facebook',
    placeholder: 'usuario',
    re: /^[A-Za-z0-9.-]{1,50}$/,
    hosts: ['facebook.com', 'fb.com'],
    url: (h) => `https://facebook.com/${h}`,
    show: (h) => h,
  },
  {
    id: 'twitter',
    label: 'X (Twitter)',
    icon: 'x',
    placeholder: '@usuario',
    re: /^[A-Za-z0-9_]{1,15}$/,
    hosts: ['x.com', 'twitter.com'],
    url: (h) => `https://x.com/${h}`,
    show: (h) => `@${h}`,
  },
  {
    id: 'web',
    label: 'Link',
    icon: 'link',
    placeholder: 'https://…',
    url: (u) => u,
    show: (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''),
  },
]

/** De lo que escribió la persona, el valor a guardar (o un error). '' = sin esa red. */
export function cleanLink(net, raw) {
  const text = String(raw ?? '').trim()
  if (!text) return { value: '' }
  if (net.id === 'web') {
    const withScheme = /^[a-z]+:\/\//i.test(text) ? text : `https://${text}`
    let u
    try {
      u = new URL(withScheme)
    } catch {
      return { error: 'El link no es válido.' }
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { error: 'El link tiene que empezar con https://' }
    const value = u.toString()
    if (value.length > 200 || /[\s<>"]/.test(value)) return { error: 'El link es demasiado largo.' }
    return { value }
  }
  let handle = text.replace(/^@/, '')
  // Si pegó el link del perfil, se saca el usuario
  try {
    const u = new URL(/^[a-z]+:\/\//i.test(text) ? text : `https://${text}`)
    const host = u.hostname.replace(/^(www\.|m\.)/, '')
    if (net.hosts.includes(host)) handle = u.pathname.split('/').filter(Boolean)[0] ?? ''
  } catch {
    /* no era un link */
  }
  if (!net.re.test(handle)) return { error: `El usuario de ${net.label} no es válido.` }
  return { value: handle }
}

/** Las redes cargadas de un perfil, listas para mostrar. */
export function profileLinks(profile) {
  const links = profile?.chinchon_links ?? {}
  return NETWORKS.filter((n) => links[n.id]).map((n) => ({ ...n, value: links[n.id], href: n.url(links[n.id]), text: n.show(links[n.id]) }))
}
