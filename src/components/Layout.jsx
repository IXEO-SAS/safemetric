import { Link, NavLink, Outlet } from 'react-router-dom'
import { LogOut, Settings, LayoutDashboard, KeyRound } from 'lucide-react'
import { useAuth, useIsAdmin } from '../store/auth'
import { useBranding } from '../store/branding'
import { logos, PROGRAM_NAME } from '../lib/branding'

/** Logo de l'entreprise ; sur fond primaire sans version adaptée, il est posé dans une pastille blanche. */
export function CompanyLogo({ onPrimary = false, size = 'h-8' }) {
  const settings = useBranding((s) => s.settings)
  const l = logos(settings)
  const src = onPrimary ? l.companyOnPrimary : l.company
  if (onPrimary && !src) {
    return <span className="rounded-md bg-white px-2 py-1"><img src={l.company} alt={settings.company_name} className={size} /></span>
  }
  return <img src={src} alt={settings.company_name} className={size} />
}

/** Logo du programme SafeMetric + logo de l'entreprise. */
export function Logo({ onPrimary = false, size = 'h-7', companySize = 'h-8' }) {
  const settings = useBranding((s) => s.settings)
  const l = logos(settings)
  return (
    <span className="flex items-center gap-4">
      <img src={onPrimary ? l.program : l.programOnLight} alt={PROGRAM_NAME} className={size} />
      <span className={`h-7 border-l ${onPrimary ? 'border-brand-onprimary/30' : 'border-slate-300'}`} />
      <CompanyLogo onPrimary={onPrimary} size={companySize} />
    </span>
  )
}

export default function Layout() {
  const { profile, signOut } = useAuth()
  const isAdmin = useIsAdmin()
  const nav = ({ isActive }) => `btn ${isActive ? 'bg-brand-onprimary/15 text-brand-onprimary' : 'text-brand-onprimary/70 hover:bg-brand-onprimary/10 hover:text-brand-onprimary'}`

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 bg-brand-primary text-brand-onprimary shadow">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link to="/"><Logo onPrimary /></Link>
          <nav className="flex items-center gap-1">
            <NavLink to="/" end className={nav}><LayoutDashboard size={16} /> <span className="hidden sm:inline">Mes études</span></NavLink>
            {isAdmin && <NavLink to="/admin" className={nav}><Settings size={16} /> <span className="hidden sm:inline">Administration</span></NavLink>}
            <span className="mx-3 hidden text-sm text-brand-onprimary/70 md:inline">
              {profile?.full_name}{isAdmin && <span className="badge ml-2 bg-brand-accent text-brand-onaccent">Admin</span>}
            </span>
            <Link to="/reinitialisation" className="btn text-brand-onprimary/70 hover:bg-brand-onprimary/10 hover:text-brand-onprimary" title="Changer mon mot de passe"><KeyRound size={16} /></Link>
            <button className="btn text-brand-onprimary/70 hover:bg-brand-onprimary/10 hover:text-brand-onprimary" onClick={signOut} title="Déconnexion"><LogOut size={16} /></button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6"><Outlet /></main>
    </div>
  )
}
