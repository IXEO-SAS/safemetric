import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_ANON_KEY

export const supabaseConfigured = Boolean(url && key)
export const supabase = supabaseConfigured ? createClient(url, key) : null

export const STATUS_LABELS = {
  draft: { label: 'Brouillon', cls: 'bg-slate-100 text-slate-700' },
  in_progress: { label: 'En cours', cls: 'bg-amber-100 text-amber-800' },
  done: { label: 'Terminée', cls: 'bg-emerald-100 text-emerald-800' },
}

export const formatDate = (d) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—')

/**
 * Demande un lien de réinitialisation. Le serveur n'envoie l'email que si l'adresse
 * correspond à un utilisateur actif, et répond toujours le même message.
 */
export async function requestPasswordReset(email) {
  const { data, error } = await supabase.functions.invoke('request-password-reset', {
    body: { email, redirectTo: `${window.location.origin}/reinitialisation` },
  })
  if (error) {
    let msg = error.message
    try { msg = (await error.context.json()).error || msg } catch { /* réponse non JSON */ }
    throw new Error(msg)
  }
  return data.message
}
