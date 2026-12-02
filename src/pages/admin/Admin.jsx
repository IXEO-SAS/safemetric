import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import { Users, PlayCircle, Palette } from 'lucide-react'
import AdminUsers from './AdminUsers'
import AdminTutorials from './AdminTutorials'
import AdminBranding from './AdminBranding'

export default function Admin() {
  const tab = ({ isActive }) => `btn ${isActive ? 'bg-white text-brand-text shadow-sm' : 'text-slate-600 hover:bg-white/60'}`
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold text-brand-text">Administration</h1>
      <nav className="inline-flex gap-1 rounded-xl bg-slate-200/70 p-1">
        <NavLink to="utilisateurs" className={tab}><Users size={16} /> Utilisateurs</NavLink>
        <NavLink to="tutoriels" className={tab}><PlayCircle size={16} /> Tutoriels vidéo</NavLink>
        <NavLink to="personnalisation" className={tab}><Palette size={16} /> Personnalisation</NavLink>
      </nav>
      <Routes>
        <Route index element={<Navigate to="utilisateurs" replace />} />
        <Route path="utilisateurs" element={<AdminUsers />} />
        <Route path="tutoriels" element={<AdminTutorials />} />
        <Route path="personnalisation" element={<AdminBranding />} />
      </Routes>
    </div>
  )
}
