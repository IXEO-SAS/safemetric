import { create } from 'zustand'
import { supabase } from '../lib/supabase'

export const useAuth = create((set, get) => ({
  session: null,
  profile: null,
  loading: true,

  init: async () => {
    const { data } = await supabase.auth.getSession()
    await get().setSession(data.session)
    supabase.auth.onAuthStateChange((_e, session) => {
      if (session?.user?.id !== get().session?.user?.id) get().setSession(session)
    })
  },

  setSession: async (session) => {
    if (!session) return set({ session: null, profile: null, loading: false })
    const { data: profile } = await supabase.from('profiles').select('*').eq('id', session.user.id).single()
    set({ session, profile, loading: false })
  },

  signIn: async (email, password) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Email ou mot de passe incorrect' : error.message)
  },

  signOut: async () => {
    await supabase.auth.signOut()
    set({ session: null, profile: null })
  },
}))

export const useIsAdmin = () => useAuth((s) => s.profile?.role === 'admin')
