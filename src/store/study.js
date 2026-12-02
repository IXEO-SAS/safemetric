import { create } from 'zustand'
import { supabase } from '../lib/supabase'

// Sauvegarde automatique : chaque modification est écrite en base après 800 ms d'inactivité.
const DELAY = 800
const timers = new Map()
function debounce(key, fn) {
  clearTimeout(timers.get(key))
  timers.set(key, setTimeout(() => { timers.delete(key); fn() }, DELAY))
}

export const useStudy = create((set, get) => ({
  study: null,
  items: [],
  loading: false,
  saveState: 'saved', // saved | pending | saving | error
  error: null,

  load: async (id) => {
    set({ loading: true, error: null, study: null, items: [] })
    const [{ data: study, error }, { data: items }] = await Promise.all([
      supabase.from('studies').select('*, owner:profiles!studies_owner_id_fkey(full_name,email)').eq('id', id).single(),
      supabase.from('study_items').select('*').eq('study_id', id).order('position'),
    ])
    if (error) return set({ loading: false, error: 'Étude introuvable ou accès refusé' })
    set({ study, items: items || [], loading: false, saveState: 'saved' })
  },

  flush: async () => {
    // Force l'écriture immédiate des modifications en attente (avant export PDF, changement de page…)
    const pending = [...timers.entries()]
    for (const [key] of pending) clearTimeout(timers.get(key))
    timers.clear()
    await get()._saveStudy()
    await Promise.all(get().items.map((it) => get()._saveItem(it.id)))
  },

  // ---- Étude -------------------------------------------------------
  updateStudy: (patch) => {
    set((s) => ({ study: { ...s.study, ...patch }, saveState: 'pending' }))
    debounce('study', () => get()._saveStudy())
  },

  _saveStudy: async () => {
    const s = get().study
    if (!s) return
    set({ saveState: 'saving' })
    // eslint-disable-next-line no-unused-vars
    const { id, ref, owner, owner_id, created_at, updated_at, ...fields } = s
    const { error } = await supabase.from('studies').update(fields).eq('id', id)
    set({ saveState: error ? 'error' : 'saved', error: error?.message ?? null })
  },

  /** Transfert à un autre commercial (admin uniquement — refusé par la base sinon). */
  transferOwner: async (user) => {
    const { study } = get()
    set({ saveState: 'saving' })
    const { error } = await supabase.from('studies').update({ owner_id: user.id }).eq('id', study.id)
    if (error) return set({ saveState: 'error', error: error.message })
    set((s) => ({ study: { ...s.study, owner_id: user.id, owner: { full_name: user.full_name, email: user.email } }, saveState: 'saved' }))
  },

  // ---- Lignes d'inventaire ----------------------------------------
  addItem: async (category, defaults = {}) => {
    const { study, items } = get()
    const position = items.filter((i) => i.category === category).length
    const { data, error } = await supabase.from('study_items')
      .insert({ study_id: study.id, category, position, ...defaults }).select().single()
    if (error) return set({ saveState: 'error', error: error.message })
    set((s) => ({ items: [...s.items, data] }))
  },

  updateItem: (id, patch) => {
    set((s) => ({ items: s.items.map((i) => (i.id === id ? { ...i, ...patch } : i)), saveState: 'pending' }))
    debounce(`item:${id}`, () => get()._saveItem(id))
  },

  _saveItem: async (id) => {
    const it = get().items.find((i) => i.id === id)
    if (!it) return
    set({ saveState: 'saving' })
    // eslint-disable-next-line no-unused-vars
    const { study_id, created_at, ...fields } = it
    const { error } = await supabase.from('study_items').update(fields).eq('id', id)
    set({ saveState: error ? 'error' : 'saved', error: error?.message ?? null })
  },

  removeItem: async (id) => {
    clearTimeout(timers.get(`item:${id}`))
    set((s) => ({ items: s.items.filter((i) => i.id !== id) }))
    const { error } = await supabase.from('study_items').delete().eq('id', id)
    if (error) set({ saveState: 'error', error: error.message })
  },
}))
