import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, Check, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { Logo } from '../components/Layout'

/** Erreur renvoyée par Supabase dans l'URL quand le lien est expiré ou déjà utilisé. */
function linkError() {
  const params = new URLSearchParams(window.location.hash.slice(1) || window.location.search.slice(1))
  const code = params.get('error_code') || params.get('error')
  if (!code) return null
  return code === 'otp_expired'
    ? 'Ce lien a expiré ou a déjà été utilisé. Faites une nouvelle demande depuis la page de connexion.'
    : (params.get('error_description') || 'Lien invalide.').replace(/\+/g, ' ')
}

const RULES = [
  [(p) => p.length >= 8, '8 caractères minimum'],
  [(p) => /[A-Z]/.test(p) && /[a-z]/.test(p), 'Majuscules et minuscules'],
  [(p) => /\d/.test(p), 'Au moins un chiffre'],
]

export default function ResetPassword() {
  const navigate = useNavigate()
  const [ready, setReady] = useState(false)
  const [hasSession, setHasSession] = useState(false)
  const [error, setError] = useState(linkError())
  const [pwd, setPwd] = useState('')
  const [confirm, setConfirm] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  // Lien de l'email : /reinitialisation?token_hash=…&type=recovery
  // Le jeton n'est consommé qu'au clic sur « Continuer » : les antivirus et outils de sécurité
  // qui visitent les liens des emails ne peuvent plus l'utiliser à la place de l'utilisateur.
  const [tokenHash] = useState(() => new URLSearchParams(window.location.search).get('token_hash'))
  const [verifying, setVerifying] = useState(false)

  const verifyLink = async () => {
    setVerifying(true); setError(null)
    const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' })
    setVerifying(false)
    if (error) return setError('Ce lien a expiré ou a déjà été utilisé. Faites une nouvelle demande depuis la page de connexion.')
    setHasSession(true)
    window.history.replaceState(null, '', '/reinitialisation') // retire le jeton de l'URL
  }

  useEffect(() => {
    // Le lien reçu par email ouvre une session temporaire (traitée automatiquement par supabase-js)
    supabase.auth.getSession().then(({ data }) => { setHasSession(Boolean(data.session)); setReady(true) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => { if (session) setHasSession(true) })
    return () => sub.subscription.unsubscribe()
  }, [])

  const valid = RULES.every(([ok]) => ok(pwd)) && pwd === confirm

  const submit = async (e) => {
    e.preventDefault()
    if (!valid) return
    setBusy(true); setError(null)
    const { error } = await supabase.auth.updateUser({ password: pwd })
    setBusy(false)
    if (error) {
      return setError(/different from the old/i.test(error.message)
        ? 'Le nouveau mot de passe doit être différent de l\'ancien.'
        : error.message)
    }
    setDone(true)
    window.history.replaceState(null, '', '/reinitialisation') // retire le jeton de l'URL
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-5">
        <Logo />
        <h1 className="text-2xl font-semibold text-brand-text">Nouveau mot de passe</h1>

        {!ready && <p className="text-sm text-slate-400">Vérification du lien…</p>}

        {ready && done && (
          <div className="space-y-4">
            <p className="flex items-start gap-2 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800"><Check size={16} className="mt-0.5 shrink-0" /> Mot de passe modifié avec succès.</p>
            <button className="btn-primary w-full justify-center" onClick={() => navigate('/', { replace: true })}>Accéder à SafeMetric</button>
          </div>
        )}

        {ready && !done && !hasSession && tokenHash && !error && (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">Cliquez sur le bouton ci-dessous pour choisir votre nouveau mot de passe.</p>
            <button className="btn-primary w-full justify-center" disabled={verifying} onClick={verifyLink}>{verifying ? 'Vérification…' : 'Continuer'}</button>
          </div>
        )}

        {ready && !done && !hasSession && (!tokenHash || error) && (
          <div className="space-y-4">
            <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error || 'Lien invalide ou expiré. Faites une nouvelle demande depuis la page de connexion.'}</p>
            <button className="btn-secondary w-full justify-center" onClick={() => navigate('/', { replace: true })}>Retour à la connexion</button>
          </div>
        )}

        {ready && !done && hasSession && (
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label">Nouveau mot de passe</label>
              <div className="relative">
                <input className="input pr-10" type={show ? 'text' : 'password'} autoComplete="new-password" autoFocus value={pwd} onChange={(e) => setPwd(e.target.value)} />
                <button type="button" className="absolute right-2 top-2 text-slate-400" onClick={() => setShow(!show)} title={show ? 'Masquer' : 'Afficher'}>{show ? <EyeOff size={18} /> : <Eye size={18} />}</button>
              </div>
              <ul className="mt-2 space-y-1">
                {RULES.map(([ok, label]) => (
                  <li key={label} className={`flex items-center gap-1.5 text-xs ${ok(pwd) ? 'text-emerald-600' : 'text-slate-400'}`}>{ok(pwd) ? <Check size={12} /> : <X size={12} />} {label}</li>
                ))}
              </ul>
            </div>
            <div>
              <label className="label">Confirmer le mot de passe</label>
              <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
              {confirm && pwd !== confirm && <p className="mt-1 text-xs text-red-600">Les deux mots de passe ne correspondent pas.</p>}
            </div>
            {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button className="btn-primary w-full justify-center" disabled={!valid || busy}>{busy ? 'Enregistrement…' : 'Enregistrer le mot de passe'}</button>
            <button type="button" className="btn-ghost w-full justify-center text-slate-500" onClick={() => navigate('/', { replace: true })}>Annuler</button>
          </form>
        )}
      </div>
    </div>
  )
}
