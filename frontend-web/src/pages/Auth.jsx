import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import { ErrorText } from '../components/ui'

function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="flex min-h-screen">
      <div className="hidden flex-1 flex-col justify-between bg-gradient-to-br from-brand-500 via-pink-500 to-purple-600 p-12 text-white lg:flex">
        <div className="flex items-center gap-2 text-3xl font-black">
          <img src="/favicon.svg" alt="" className="h-10 w-10 rounded-xl ring-2 ring-white/40" /> Vibe
        </div>
        <div>
          <h2 className="text-4xl font-black leading-tight">Create. Connect.<br />Shop what you love.</h2>
          <p className="mt-4 max-w-md text-white/85">
            Makeup looks, workout plans, recipes and handmade finds — follow creators, save ideas, chat and buy, all in one place.
          </p>
        </div>
        <p className="text-sm text-white/70">Beauty · Fitness · Fashion · Food · Marketplace</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-black">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 text-center text-sm text-stone-600">{footer}</div>}
        </div>
      </div>
    </div>
  )
}

function useForm(initial) {
  const [values, setValues] = useState(initial)
  const bind = (name) => ({ name, value: values[name], onChange: (e) => setValues((v) => ({ ...v, [name]: e.target.value })) })
  return [values, bind]
}

function useSubmit(fn) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const onSubmit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return { onSubmit, error, busy }
}

export function Login() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [v, bind] = useForm({ identifier: '', password: '' })
  const { onSubmit, error, busy } = useSubmit(async () => {
    await login(v.identifier, v.password)
    navigate(location.state?.from || '/', { replace: true })
  })
  return (
    <AuthShell title="Welcome back" subtitle="Log in with your email or username." footer={<>New here? <Link className="font-semibold text-brand-700" to="/signup">Create an account</Link></>}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="identifier">Email or username</label>
          <input id="identifier" className="input" autoComplete="username" required {...bind('identifier')} />
        </div>
        <div>
          <div className="flex justify-between">
            <label className="label" htmlFor="password">Password</label>
            <Link to="/forgot-password" className="text-xs text-brand-700">Forgot password?</Link>
          </div>
          <input id="password" type="password" className="input" autoComplete="current-password" required {...bind('password')} />
        </div>
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </AuthShell>
  )
}

export function Signup() {
  const { signup } = useAuth()
  const navigate = useNavigate()
  const [v, bind] = useForm({ email: '', username: '', displayName: '', password: '' })
  const { onSubmit, error, busy } = useSubmit(async () => {
    await signup(v)
    navigate('/', { replace: true })
  })
  return (
    <AuthShell title="Create your account" subtitle="Join creators, coaches and sellers." footer={<>Already have an account? <Link className="font-semibold text-brand-700" to="/login">Log in</Link></>}>
      <form onSubmit={onSubmit} className="space-y-4">
        <div>
          <label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="input" required {...bind('email')} />
        </div>
        <div>
          <label className="label" htmlFor="username">Username</label>
          <input id="username" className="input" required pattern="[A-Za-z0-9_.]{3,30}" title="3-30 letters, numbers, _ or ." {...bind('username')} />
        </div>
        <div>
          <label className="label" htmlFor="displayName">Display name</label>
          <input id="displayName" className="input" {...bind('displayName')} />
        </div>
        <div>
          <label className="label" htmlFor="password">Password</label>
          <input id="password" type="password" className="input" minLength={6} required autoComplete="new-password" {...bind('password')} />
        </div>
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Creating…' : 'Sign up'}</button>
      </form>
    </AuthShell>
  )
}

export function ForgotPassword() {
  const [v, bind] = useForm({ email: '' })
  const [result, setResult] = useState(null)
  const { onSubmit, error, busy } = useSubmit(async () => setResult(await api.forgotPassword(v.email)))
  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a reset link." footer={<Link className="font-semibold text-brand-700" to="/login">Back to log in</Link>}>
      {result ? (
        <div className="space-y-3">
          <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{result.message}</p>
          {result.devResetToken && (
            <p className="text-sm text-stone-600">
              Dev mode (no SMTP configured):{' '}
              <Link className="font-semibold text-brand-700" to={`/reset-password?token=${result.devResetToken}`}>open reset link</Link>
            </p>
          )}
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" className="input" required {...bind('email')} />
          </div>
          <ErrorText>{error}</ErrorText>
          <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
        </form>
      )}
    </AuthShell>
  )
}

export function ResetPassword() {
  const [params] = useSearchParams()
  const { completeReset } = useAuth()
  const navigate = useNavigate()
  const [v, bind] = useForm({ token: params.get('token') || '', password: '' })
  const { onSubmit, error, busy } = useSubmit(async () => {
    completeReset(await api.resetPassword(v.token, v.password))
    navigate('/', { replace: true })
  })
  return (
    <AuthShell title="Choose a new password" footer={<Link className="font-semibold text-brand-700" to="/login">Back to log in</Link>}>
      <form onSubmit={onSubmit} className="space-y-4">
        {!params.get('token') && (
          <div>
            <label className="label" htmlFor="token">Reset code</label>
            <input id="token" className="input" required {...bind('token')} />
          </div>
        )}
        <div>
          <label className="label" htmlFor="password">New password</label>
          <input id="password" type="password" className="input" minLength={6} required autoComplete="new-password" {...bind('password')} />
        </div>
        <ErrorText>{error}</ErrorText>
        <button className="btn-primary w-full py-2.5" disabled={busy}>{busy ? 'Saving…' : 'Reset password'}</button>
      </form>
    </AuthShell>
  )
}
