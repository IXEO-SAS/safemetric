import { useEffect } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { supabaseConfigured } from './lib/supabase'
import { useAuth, useIsAdmin } from './store/auth'
import { useBranding } from './store/branding'
import Layout from './components/Layout'
import Login from './pages/Login'
import ResetPassword from './pages/ResetPassword'
import Dashboard from './pages/Dashboard'
import StudyPage from './pages/StudyPage'
import Admin from './pages/admin/Admin'

function Guard({ children, admin = false }) {
  const isAdmin = useIsAdmin()
  if (admin && !isAdmin) return <Navigate to="/" replace />
  return children
}

export default function App() {
  const { session, profile, loading, init, signOut } = useAuth()
  const loadBranding = useBranding((s) => s.load)
  const { pathname } = useLocation()
  useEffect(() => { if (supabaseConfigured) { init(); loadBranding() } }, [init, loadBranding])

  if (!supabaseConfigured) {
    return (
      <div className="mx-auto mt-20 max-w-lg card">
        <h1 className="text-lg font-semibold">Configuration manquante</h1>
        <p className="mt-2 text-sm text-slate-600">Renseignez <code>VITE_SUPABASE_URL</code> et <code>VITE_SUPABASE_ANON_KEY</code> dans le fichier <code>.env</code> (ou dans les variables d'environnement Vercel), puis relancez.</p>
      </div>
    )
  }
  // Lien de réinitialisation : page dédiée, même si Supabase a renvoyé vers la racine du site
  const recoveryLink = new URLSearchParams(window.location.search).get('type') === 'recovery'
  if (pathname === '/reinitialisation' || recoveryLink) return <ResetPassword />
  if (loading) return <div className="mt-32 text-center text-slate-400">Chargement…</div>
  if (!session) return <Login />
  if (profile && !profile.active) {
    return (
      <div className="mx-auto mt-20 max-w-md card text-center">
        <p>Votre compte est désactivé. Contactez un administrateur.</p>
        <button className="btn-secondary mt-4" onClick={signOut}>Se déconnecter</button>
      </div>
    )
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="etude/:id" element={<StudyPage />} />
        <Route path="etude/:id/:step" element={<StudyPage />} />
        <Route path="admin/*" element={<Guard admin><Admin /></Guard>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}
