// Configuración de la cuenta, igual que en el Trucazo (copiada del Sudokazo): pestañas Perfil, Cuenta, Privacidad, App y Ayuda.
import { useEffect, useState } from 'react'
import * as api from '@api'
import { NETWORKS, BIO_MAX, cleanLink } from '../profileLinks.js'
import { InstallGuide } from './InstallBanner.jsx'
import Icon from './Icon.jsx'
import GoogleButton, { GoogleLogo } from './GoogleButton.jsx'

/** Interruptor con título y explicación. */
function Switch({ label, hint, checked, disabled, onChange }) {
  return (
    <label className={`switch-row ${disabled ? 'is-disabled' : ''}`}>
      <span className="switch-text">
        <b>{label}</b>
        {hint && <span className="muted small">{hint}</span>}
      </span>
      <input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className="switch" aria-hidden="true" />
    </label>
  )
}

function CodeInput({ value, onChange }) {
  return (
    <label className="field">
      <span>Código de 6 números</span>
      <input
        className="code-input"
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 6))}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        placeholder="000000"
        autoFocus
        required
      />
    </label>
  )
}

function useSaving() {
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const run = async (fn, ok) => {
    setBusy(true)
    setMsg('')
    try {
      await fn()
      if (ok) setMsg(ok)
    } catch (e) {
      setMsg(e.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, msg, run, setMsg }
}

// ---------- Tus datos ----------
function PersonalData({ profile, onProfile }) {
  const [form, setForm] = useState({ first_name: profile.first_name ?? '', last_name: profile.last_name ?? '' })
  const { busy, msg, run } = useSaving()
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const changed = form.first_name.trim() !== (profile.first_name ?? '') || form.last_name.trim() !== (profile.last_name ?? '')
  const submit = (e) => {
    e.preventDefault()
    run(async () => onProfile(await api.updateMyProfile(profile.id, form)), 'Datos guardados.')
  }
  return (
    <form className="settings-block" onSubmit={submit}>
      <h3>Tus datos</h3>
      <div className="field-row">
        <label className="field">
          <span>Nombre</span>
          <input value={form.first_name} onChange={set('first_name')} maxLength={40} autoComplete="given-name" />
        </label>
        <label className="field">
          <span>Apellido</span>
          <input value={form.last_name} onChange={set('last_name')} maxLength={40} autoComplete="family-name" />
        </label>
      </div>
      {msg && <p className="muted small">{msg}</p>}
      {changed && (
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      )}
    </form>
  )
}

// ---------- Mi mail (confirmado con código) ----------
function MyEmail({ userId }) {
  const [saved, setSaved] = useState(null) // { email, verified }
  const [editing, setEditing] = useState(false)
  const [email, setEmail] = useState('')
  const [sentTo, setSentTo] = useState('') // con código pedido
  const [code, setCode] = useState('')
  const { busy, msg, run, setMsg } = useSaving()
  useEffect(() => {
    let alive = true
    api
      .getMyEmail(userId)
      .then((e) => alive && setSaved(e))
      .catch(() => alive && setSaved({ email: '', verified: false }))
    return () => {
      alive = false
    }
  }, [userId])
  if (saved === null) return null

  const send = (to) =>
    run(async () => {
      setSentTo(await api.sendEmailCode(to))
      setCode('')
    })
  const confirm = (e) => {
    e.preventDefault()
    run(async () => {
      setSaved(await api.confirmEmail(sentTo, code))
      setSentTo('')
      setEditing(false)
      setEmail('')
    }, 'Listo: tu mail quedó confirmado.')
  }
  const cancel = () => (setSentTo(''), setEditing(false), setEmail(''), setMsg(''))

  return (
    <section className="settings-block">
      <h3>Tu mail</h3>
      <p className="muted small">
        Sirve para recuperar la cuenta si te olvidás la contraseña. Es el mismo mail para el Sudokazo y el Trucazo: la cuenta es
        una sola.
      </p>

      {sentTo ? (
        <form className="email-code" onSubmit={confirm}>
          <p className="small">
            Te mandamos un código a <b>{sentTo}</b>. Si no aparece, mirá en spam o "correo no deseado".
          </p>
          <CodeInput value={code} onChange={setCode} />
          <button className="btn btn-primary" disabled={busy || code.length < 6}>
            {busy ? 'Confirmando…' : 'Confirmar mail'}
          </button>
          <span className="login-links">
            <button type="button" className="link-btn" onClick={() => send(sentTo)} disabled={busy}>
              Mandar otro código
            </button>
            <button type="button" className="link-btn" onClick={cancel}>
              Cancelar
            </button>
          </span>
        </form>
      ) : saved.email && !editing ? (
        <>
          <p className="email-current">
            <span>{saved.email}</span>
            <span className={`email-state ${saved.verified ? 'is-ok' : ''}`}>
              {saved.verified ? (
                <>
                  <Icon name="check" size={14} strokeWidth={2.6} /> Confirmado
                </>
              ) : (
                'Sin confirmar'
              )}
            </span>
          </p>
          {!saved.verified && (
            <button className="btn btn-primary" onClick={() => send(saved.email)} disabled={busy}>
              {busy ? 'Mandando…' : 'Confirmarlo con un código'}
            </button>
          )}
          <button className="btn btn-ghost btn-small" onClick={() => (setEditing(true), setEmail(''), setMsg(''))}>
            Cambiar el mail
          </button>
        </>
      ) : (
        <form
          className="email-code"
          onSubmit={(e) => {
            e.preventDefault()
            send(email)
          }}
        >
          <label className="field">
            <span>{saved.email ? 'Mail nuevo' : 'Tu mail'}</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck="false"
              placeholder="tu@mail.com"
              required
            />
          </label>
          <button className="btn btn-primary" disabled={busy || !email.trim()}>
            {busy ? 'Mandando…' : 'Mandarme el código'}
          </button>
          {editing && (
            <button type="button" className="link-btn" onClick={cancel}>
              Cancelar
            </button>
          )}
        </form>
      )}
      {msg && <p className="muted small">{msg}</p>}
    </section>
  )
}

// ---------- Google ----------
function GoogleLink({ auth }) {
  const [error, setError] = useState('')
  return (
    <section className="settings-block">
      <h3>Google</h3>
      {auth.google ? (
        <p className="google-linked">
          <GoogleLogo size={18} />
          <span>
            {auth.password ? 'Vinculada' : 'Entrás con Google'}
            {auth.googleEmail ? `: ${auth.googleEmail}` : ''}
          </span>
        </p>
      ) : (
        <>
          <p className="muted small">
            Vinculá tu cuenta de Google para entrar con un toque, sin escribir usuario ni contraseña. Tus tiempos, puntos y rango
            siguen siendo los mismos.
          </p>
          <GoogleButton onClick={api.linkGoogle} onError={setError}>
            Vincular con Google
          </GoogleButton>
          {error && <p className="form-error">{error}</p>}
        </>
      )}
    </section>
  )
}

// ---------- Contraseña ----------
function Password({ profile }) {
  const [form, setForm] = useState({ current: '', next: '', repeat: '' })
  const [done, setDone] = useState(false) // cartel de "listo" después de cambiarla
  const { busy, msg, run, setMsg } = useSaving()
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const submit = (e) => {
    e.preventDefault()
    setDone(false)
    if (form.next !== form.repeat) return setMsg('Las dos contraseñas nuevas no coinciden.')
    run(async () => {
      await api.changePassword(profile.username, form.current, form.next)
      setForm({ current: '', next: '', repeat: '' })
      setDone(true)
    })
  }
  return (
    <form className="settings-block" onSubmit={submit}>
      <h3>Contraseña</h3>
      <input type="text" autoComplete="username" value={profile.username} readOnly hidden />
      {done && (
        <p className="form-ok" role="status">
          <Icon name="check" size={18} strokeWidth={2.6} />
          <span>
            <b>Listo, cambiaste tu contraseña.</b> La próxima vez entrá con la nueva. Si tenés el mail confirmado, te mandamos un
            aviso.
          </span>
        </p>
      )}
      <label className="field">
        <span>Contraseña actual</span>
        <input type="password" value={form.current} onChange={set('current')} autoComplete="current-password" />
      </label>
      <div className="field-row">
        <label className="field">
          <span>Nueva</span>
          <input type="password" value={form.next} onChange={set('next')} autoComplete="new-password" minLength={6} />
        </label>
        <label className="field">
          <span>Repetila</span>
          <input type="password" value={form.repeat} onChange={set('repeat')} autoComplete="new-password" minLength={6} />
        </label>
      </div>
      {msg && <p className="muted small">{msg}</p>}
      <button className="btn btn-ghost" disabled={busy || !form.current || form.next.length < 6 || !form.repeat}>
        {busy ? 'Cambiando…' : 'Cambiar contraseña'}
      </button>
    </form>
  )
}

// ---------- Privacidad ----------
function Privacy({ profile, onProfile }) {
  const { busy, msg, run } = useSaving()
  return (
    <section className="settings-block">
      <h3>Privacidad</h3>
      <Switch
        label="Perfil privado"
        hint="Tus estadísticas (partidas, ganadas, perdidas, racha) solo las ven tus amigos. Tu nombre, foto, nivel y puntos se siguen viendo, y seguís apareciendo en el ranking."
        checked={Boolean(profile.chinchon_private)}
        disabled={busy}
        onChange={(on) => run(async () => onProfile(await api.setPrivate(profile.id, on)))}
      />
      {msg && <p className="form-error">{msg}</p>}
    </section>
  )
}

// ---------- Tu perfil: biografía y redes (lo ve todo el mundo) ----------
function ProfileSettings({ profile, onProfile }) {
  const fromProfile = (p) => ({
    bio: p.chinchon_bio ?? '',
    ...Object.fromEntries(NETWORKS.map((n) => [n.id, p.chinchon_links?.[n.id] ?? ''])),
  })
  const [form, setForm] = useState(() => fromProfile(profile))
  const { busy, msg, run, setMsg } = useSaving()
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const changed = JSON.stringify(form) !== JSON.stringify(fromProfile(profile))
  const submit = (e) => {
    e.preventDefault()
    const links = {}
    for (const n of NETWORKS) {
      const r = cleanLink(n, form[n.id])
      if (r.error) return setMsg(r.error)
      if (r.value) links[n.id] = r.value
    }
    run(async () => {
      const p = await api.updateMyBio(profile.id, { bio: form.bio.trim().slice(0, BIO_MAX), links })
      onProfile(p)
      setForm(fromProfile(p))
    }, 'Perfil guardado.')
  }
  return (
    <form className="settings-block" onSubmit={submit}>
      <h3>Tu perfil</h3>
      <p className="muted small">Lo que pongas acá aparece en tu perfil y lo ve cualquier jugador.</p>
      <label className="field">
        <span>
          Sobre vos <span className="muted small">({form.bio.length}/{BIO_MAX})</span>
        </span>
        <textarea
          value={form.bio}
          onChange={set('bio')}
          maxLength={BIO_MAX}
          rows={3}
          placeholder="Ej.: Juego desde chico en la casa de mi abuela. Siempre voy por el chinchón."
        />
      </label>
      <h3 className="settings-sub">Tus redes</h3>
      {NETWORKS.map((n) => (
        <label key={n.id} className="field">
          <span className="field-label-icon">
            <Icon name={n.icon} size={16} strokeWidth={2} /> {n.label}
          </span>
          <input
            value={form[n.id]}
            onChange={set(n.id)}
            placeholder={n.placeholder}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
            inputMode={n.id === 'web' ? 'url' : 'text'}
            maxLength={200}
          />
        </label>
      ))}
      {msg && <p className="muted small">{msg}</p>}
      {changed && (
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Guardando…' : 'Guardar'}
        </button>
      )}
    </form>
  )
}

// ---------- Reportar un error ----------
/** Datos del dispositivo que ayudan a reproducir el error (no incluye nada personal). */
function reportContext() {
  return {
    userAgent: navigator.userAgent,
    screen: `${window.innerWidth}x${window.innerHeight}`,
    installed: window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true,
    url: location.href,
    lang: navigator.language,
  }
}

function ReportBug() {
  const [text, setText] = useState('')
  const { busy, msg, run, setMsg } = useSaving()
  const [sent, setSent] = useState(false)
  const ready = text.trim().length >= 3
  const send = (e) => {
    e.preventDefault()
    run(async () => {
      await api.sendReport(text, reportContext())
      setText('')
      setSent(true)
    }, '¡Gracias! Nos llegó tu reporte y lo vamos a revisar.')
  }
  return (
    <form className="settings-block" onSubmit={send}>
      <h3>Reportar un error</h3>
      <p className="muted small">
        ¿Algo no anduvo bien? Contanos qué pasó y qué estabas haciendo (por ejemplo: "en una mesa online, al cortar no me dejó
        bajar las cartas"). Junto con tu mensaje nos llega el tipo de celular o navegador, para poder encontrarlo.
      </p>
      <label className="field">
        <span>¿Qué pasó?</span>
        <textarea
          value={text}
          onChange={(e) => (setText(e.target.value), sent && (setSent(false), setMsg('')))}
          rows={5}
          maxLength={2000}
          placeholder="Contanos el error…"
        />
      </label>
      {msg && <p className={sent ? 'muted small' : 'form-error'}>{msg}</p>}
      <button className="btn btn-primary" disabled={!ready || busy}>
        {busy ? 'Mandando…' : 'Mandar reporte'}
      </button>
    </form>
  )
}

/** Configuración completa de la cuenta. */
const TABS = [
  ['perfil', 'user', 'Perfil'],
  ['cuenta', 'gear', 'Cuenta'],
  ['privacidad', 'lock', 'Privacidad'],
  ['app', 'install', 'App'],
  ['ayuda', 'bug', 'Ayuda'],
]
const TAB_KEY = 'chinchon.settingsTab'

export default function Settings({ profile, onProfile, onBack, onContact }) {
  const [auth, setAuth] = useState(null) // cómo entra: contraseña, Google o los dos
  const [tab, setTabState] = useState(() => {
    try {
      const t = localStorage.getItem(TAB_KEY)
      return TABS.some(([id]) => id === t) ? t : 'cuenta'
    } catch {
      return 'cuenta'
    }
  })
  const setTab = (t) => {
    setTabState(t)
    try {
      localStorage.setItem(TAB_KEY, t)
    } catch {
      /* sin storage */
    }
  }
  useEffect(() => {
    let alive = true
    api
      .authInfo()
      .then((a) => alive && setAuth(a))
      .catch(() => alive && setAuth({ password: true, google: false }))
    return () => {
      alive = false
    }
  }, [profile.id])

  return (
    <main className="settings">
      <button className="back" onClick={onBack}>
        ‹ Volver
      </button>
      <h2 className="page-title">Configuración</h2>
      <nav className="settings-tabs" role="tablist" aria-label="Secciones de la configuración">
        {TABS.map(([id, icon, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            <Icon name={icon} size={22} strokeWidth={1.9} />
            {label}
          </button>
        ))}
      </nav>
      <div className="settings-panel" role="tabpanel" key={tab}>
        {tab === 'perfil' && <ProfileSettings profile={profile} onProfile={onProfile} />}
        {tab === 'cuenta' && (
          <>
            <PersonalData profile={profile} onProfile={onProfile} />
            {auth && <GoogleLink auth={auth} />}
            {auth?.password !== false && <MyEmail userId={profile.id} />}
            {auth?.password !== false && <Password profile={profile} />}
            <section className="settings-block">
              <h3>Sesión</h3>
              <button
                className="btn btn-ghost"
                onClick={() => {
                  try {
                    localStorage.removeItem('chinchon.profile')
                  } catch {
                    /* sin storage */
                  }
                  api.signOut()
                }}
              >
                Cerrar sesión
              </button>
            </section>
          </>
        )}
        {tab === 'privacidad' && <Privacy profile={profile} onProfile={onProfile} />}
        {tab === 'app' && (
          <section className="settings-block">
            <h3>Instalar la app</h3>
            <p className="muted small">
              Instalada se abre a pantalla completa con su ícono y podés jugar contra la máquina sin conexión.
            </p>
            <InstallGuide />
          </section>
        )}
        {tab === 'ayuda' && (
          <>
            <ReportBug />
            {onContact && (
              <div className="settings-block">
                <h3>Contacto</h3>
                <p className="muted small">¿Una consulta que no es un error? Escribinos y te respondemos por mail.</p>
                <button className="btn btn-ghost" onClick={onContact}>
                  Escribirnos
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  )
}
