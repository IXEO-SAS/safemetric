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
