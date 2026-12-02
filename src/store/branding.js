import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import { DEFAULT_BRANDING, applyTheme } from '../lib/branding'

const CACHE_KEY = 'safemetric-branding'

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)) || null } catch { return null }
}

// Applique tout de suite la dernière charte connue, pour éviter un « flash » aux couleurs par défaut
const cached = readCache()
if (typeof document !== 'undefined') applyTheme(cached || DEFAULT_BRANDING)

export const useBranding = create((set, get) => ({
  settings: { ...DEFAULT_BRANDING, ...cached },

  load: async () => {
    const { data } = await supabase.from('app_settings').select('*').eq('id', 1).maybeSingle()
    if (data) get().apply(data)
  },

  /** Applique des réglages. `persist: false` pour un simple aperçu (non mémorisé dans le navigateur). */
  apply: (s, { persist = true } = {}) => {
    const settings = { ...DEFAULT_BRANDING, ...s }
    applyTheme(settings)
    set({ settings })
    if (persist) try { localStorage.setItem(CACHE_KEY, JSON.stringify(settings)) } catch { /* stockage indisponible */ }
  },

  save: async (patch) => {
    // eslint-disable-next-line no-unused-vars
    const { id, updated_at, ...fields } = { ...get().settings, ...patch }
    const { data, error } = await supabase.from('app_settings')
      .update({ ...fields, updated_at: new Date().toISOString() }).eq('id', 1).select().single()
    if (error) throw new Error(error.message)
    get().apply(data)
  },

  /** Envoie un logo dans le stockage Supabase et renvoie son URL publique. */
  uploadLogo: async (file, kind) => {
    const ext = (file.name.split('.').pop() || 'png').toLowerCase()
    const path = `${kind}-${Date.now()}.${ext}` // nom unique : évite le cache navigateur
    const { error } = await supabase.storage.from('branding').upload(path, file, { upsert: true, contentType: file.type })
    if (error) throw new Error(error.message)
    return supabase.storage.from('branding').getPublicUrl(path).data.publicUrl
  },
}))
