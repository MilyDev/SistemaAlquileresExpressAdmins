import { useState } from 'react'
import { loginRequest } from '../services/auth'
import './Login.css'

const iconProps = { viewBox: '0 0 24 24', width: 18, height: 18, 'aria-hidden': true }

const UserIcon = () => (
  <svg {...iconProps} fill="currentColor">
    <circle cx="12" cy="8" r="4.5" />
    <path d="M3 21a9 7 0 0 1 18 0Z" />
  </svg>
)

const LockIcon = () => (
  <svg {...iconProps} fill="currentColor">
    <path d="M7 9V7a5 5 0 0 1 10 0v2h1a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2h1Zm2 0h6V7a3 3 0 0 0-6 0v2Zm3 4.5a1.8 1.8 0 1 0 0 3.6 1.8 1.8 0 0 0 0-3.6Z" />
  </svg>
)

const EyeIcon = ({ off }) => (
  <svg {...iconProps} fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
    {off && <path d="M4 4l16 16" />}
  </svg>
)

function Login({ onLogin }) {
  const [form, setForm] = useState({ username: '', password: '' })
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value })
    setError('')
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    const username = form.username.trim()

    if (!username || !form.password) {
      setError('Ingresá tu usuario y contraseña')
      return
    }

    setLoading(true)
    setError('')
    try {
      const data = await loginRequest({ username, password: form.password })
      onLogin(data.user ?? { username })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="login">
      <header className="login-hero">
        <img className="login-logo" src="/logo.png" alt="AM" />
      </header>

      <section className="login-panel">
        <form className="login-form" onSubmit={handleSubmit} noValidate>
          <h1 className="login-title">Welcome back Timbuk@s!</h1>
          <p className="login-subtitle">Iniciá sesión para continuar</p>

          <div className="login-field">
            <UserIcon />
            <input
              type="text"
              name="username"
              placeholder="Usuario"
              aria-label="Usuario"
              autoComplete="username"
              autoCapitalize="none"
            maxLength={50}
              value={form.username}
              onChange={handleChange}
            />
          </div>

          <div className="login-field">
            <LockIcon />
            <input
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="Contraseña"
              aria-label="Contraseña"
              autoComplete="current-password"
            maxLength={100}
              value={form.password}
              onChange={handleChange}
            />
            <button
              type="button"
              className="login-eye"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              <EyeIcon off={showPassword} />
            </button>
          </div>

          <p className="login-error" role="alert">{error}</p>

          <button type="submit" className="login-button" disabled={loading}>
            {loading ? 'Iniciando...' : 'Iniciar'}
          </button>
        </form>
      </section>
    </main>
  )
}

export default Login
