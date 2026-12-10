import { useState } from 'react'
import * as api from '@api'
import Card from './Card.jsx'
import Logo from './Logo.jsx'
import GoogleButton from './GoogleButton.jsx'

/** Entrada: con Google o con usuario y contraseña. */
export default function Login() {
  const [mode, setMode] = useState('login')
  const [form, setForm] = useState({ username: '', password: '', firstName: '', lastName: '' })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const signup = mode === 'signup'

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      if (signup) await api.signUp(form)
      else await api.signIn(form.username, form.password)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  return (
    <div className={`screen login ${signup ? 'is-signup' : ''}`}>
      <div className="home-hero">
        <div className="hero-cards" aria-hidden="true">
          <Card id="5c" size="lg" className="fan fan-1" />
          <Card id="J1" size="lg" className="fan fan-2" />
          <Card id="7c" size="lg" className="fan fan-3" />
        </div>
        <Logo />
      </div>

      <form className="login-form" onSubmit={submit}>
        <GoogleButton onClick={api.signInWithGoogle} onError={setError} />
        <p className="login-or">
          <span>o con tu usuario</span>
        </p>
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={!signup} onClick={() => (setMode('login'), setError(''))}>
            Entrar
          </button>
          <button type="button" role="tab" aria-selected={signup} onClick={() => (setMode('signup'), setError(''))}>
            Crear cuenta
          </button>
        </div>
        <label className="field">
          <span>Usuario</span>
          <input
            value={form.username}
            onChange={set('username')}
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck="false"
            required
          />
        </label>
        {signup && (
          <div className="field-row">
            <label className="field">
              <span>Nombre</span>
              <input value={form.firstName} onChange={set('firstName')} autoComplete="given-name" maxLength={40} />
            </label>
            <label className="field">
              <span>Apellido</span>
              <input value={form.lastName} onChange={set('lastName')} autoComplete="family-name" maxLength={40} />
            </label>
          </div>
        )}
        <label className="field">
          <span>Contraseña</span>
          <input
            type="password"
            value={form.password}
            onChange={set('password')}
            autoComplete={signup ? 'new-password' : 'current-password'}
            minLength={signup ? 6 : undefined}
            required
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn-primary" disabled={loading}>
          {loading ? (signup ? 'Creando cuenta…' : 'Entrando…') : signup ? 'Crear cuenta' : 'Entrar'}
        </button>
      </form>

      <footer className="login-legal">
        <p>
          <b>No es un sitio de apuestas.</b> Se juega por diversión o para competir en el ranking. No hay pagos ni dinero
          real.
        </p>
        <p>
          <a href="./terminos.html">Términos y juego responsable</a> · <a href="./privacidad.html">Privacidad</a>
        </p>
      </footer>
    </div>
  )
}
