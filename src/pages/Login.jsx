import { useState } from 'react'
import { useAuth } from '../store/auth'
import { requestPasswordReset } from '../lib/supabase'
import { Logo } from '../components/Layout'
import { useBranding } from '../store/branding'

export default function Login() {
  const signIn = useAuth((s) => s.signIn)
  const settings = useBranding((s) => s.settings)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [forgot, setForgot] = useState(false)
  const [info, setInfo] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(null); setInfo(null)
    try {
      if (forgot) setInfo(await requestPasswordReset(email))
      else await signIn(email, password)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const switchMode = (f) => { setForgot(f); setError(null); setInfo(null) }

  return (
    <div className="flex min-h-screen">
      <div className="hidden w-1/2 flex-col justify-between bg-brand-primary p-12 text-brand-onprimary lg:flex">
        <Logo onPrimary size="h-10" companySize="h-12" />
        <div>
          <h1 className="max-w-lg whitespace-pre-line text-4xl font-bold leading-tight">{settings.login_title}</h1>
          <p className="mt-4 max-w-md whitespace-pre-line text-brand-onprimary/70">{settings.login_tagline}</p>
        </div>
        <p className="text-xs text-brand-onprimary/40">Outil interne {settings.company_name} — accès réservé</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4">
          <div className="mb-6 space-y-2 lg:hidden"><Logo /><p className="text-sm text-slate-500">{settings.login_title}</p></div>
          <h2 className="text-2xl font-semibold text-brand-text">{forgot ? 'Mot de passe oublié' : 'Connexion'}</h2>
          {forgot && <p className="text-sm text-slate-500">Saisissez l'adresse email de votre compte : vous recevrez un lien pour choisir un nouveau mot de passe.</p>}
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {!forgot && (
            <div>
            <label className="label">Mot de passe</label>
            <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          )}
          {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {info && <p className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{info}</p>}
          <button className="btn-primary w-full justify-center" disabled={busy || Boolean(forgot && info)}>
            {busy ? (forgot ? 'Envoi…' : 'Connexion…') : forgot ? 'Recevoir le lien' : 'Se connecter'}
          </button>
          <div className="text-center">
            <button type="button" className="text-sm text-brand-secondary hover:underline" onClick={() => switchMode(!forgot)}>
              {forgot ? '← Retour à la connexion' : 'Mot de passe oublié ?'}
            </button>
          </div>
          <p className="text-center text-xs text-slate-400">Pas de compte ? Demandez-le à un administrateur.</p>
        </form>
      </div>
    </div>
  )
}
