import { useEffect, useState } from 'react'
import { UserPlus, X, Mail } from 'lucide-react'
import { supabase, formatDate, requestPasswordReset } from '../../lib/supabase'
import { useAuth } from '../../store/auth'

function CreateUser({ onClose, onCreated }) {
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role: 'user' })
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError(null)
    const { data, error } = await supabase.functions.invoke('admin-create-user', { body: form })
    setBusy(false)
    if (error || data?.error) {
      let msg = data?.error || error.message
      try { msg = (await error.context.json()).error || msg } catch { /* réponse non JSON */ }
      return setError(msg)
    }
    onCreated()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex justify-between"><h3 className="text-lg font-semibold">Nouveau compte</h3><button type="button" className="btn-ghost p-1" onClick={onClose}><X size={18} /></button></div>
        <div><label className="label">Nom complet</label><input className="input" required value={form.full_name} onChange={set('full_name')} /></div>
        <div><label className="label">Email</label><input className="input" type="email" required value={form.email} onChange={set('email')} /></div>
        <div><label className="label">Mot de passe provisoire</label><input className="input" type="text" minLength={8} required value={form.password} onChange={set('password')} /></div>
        <div><label className="label">Rôle</label>
          <select className="input" value={form.role} onChange={set('role')}><option value="user">Commercial (utilisateur)</option><option value="admin">Administrateur</option></select>
        </div>
        {error && <p className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full justify-center" disabled={busy}>{busy ? 'Création…' : 'Créer le compte'}</button>
      </form>
    </div>
  )
}

export default function AdminUsers() {
  const me = useAuth((s) => s.profile)
  const [users, setUsers] = useState([])
  const [counts, setCounts] = useState({})
  const [creating, setCreating] = useState(false)
  const [sending, setSending] = useState(null)

  const sendReset = async (u) => {
    if (!confirm(`Envoyer à ${u.email} un lien pour définir un nouveau mot de passe ?`)) return
    setSending(u.id)
    try { await requestPasswordReset(u.email); alert(`Lien envoyé à ${u.email}.`) }
    catch (e) { alert(`Envoi impossible : ${e.message}`) }
    finally { setSending(null) }
  }

  const load = async () => {
    const [{ data: u }, { data: s }] = await Promise.all([
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('studies').select('owner_id'),
    ])
    setUsers(u || [])
    setCounts((s || []).reduce((m, x) => ({ ...m, [x.owner_id]: (m[x.owner_id] || 0) + 1 }), {}))
  }
  useEffect(() => { load() }, [])

  const update = async (id, patch) => {
    const { error } = await supabase.from('profiles').update(patch).eq('id', id)
    if (error) return alert(error.message)
    setUsers((l) => l.map((u) => (u.id === id ? { ...u, ...patch } : u)))
  }

  return (
    <div className="card p-0">
      <div className="flex items-center justify-between border-b p-4">
        <p className="text-sm text-slate-500">Les commerciaux ne voient que leurs propres études. Pour transférer une étude, ouvrez-la et changez son propriétaire en haut à droite.</p>
        <button className="btn-primary shrink-0" onClick={() => setCreating(true)}><UserPlus size={16} /> Nouveau compte</button>
      </div>
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
          <tr><th className="px-4 py-3">Nom</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Rôle</th><th className="px-4 py-3">Études</th><th className="px-4 py-3">Créé le</th><th className="px-4 py-3">Statut</th><th className="px-4 py-3" /></tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const self = u.id === me.id
            return (
              <tr key={u.id} className="border-t">
                <td className="px-4 py-2"><input className="cell font-medium" defaultValue={u.full_name} onBlur={(e) => e.target.value !== u.full_name && update(u.id, { full_name: e.target.value })} /></td>
                <td className="px-4 py-2 text-slate-600">{u.email}</td>
                <td className="px-4 py-2">
                  <select className="cell w-auto" value={u.role} disabled={self} title={self ? 'Vous ne pouvez pas modifier votre propre rôle' : ''} onChange={(e) => update(u.id, { role: e.target.value })}>
                    <option value="user">Commercial</option><option value="admin">Administrateur</option>
                  </select>
                </td>
                <td className="px-4 py-2">{counts[u.id] || 0}</td>
                <td className="px-4 py-2 text-slate-500">{formatDate(u.created_at)}</td>
                <td className="px-4 py-2">
                  <button disabled={self} onClick={() => update(u.id, { active: !u.active })}
                    className={`badge ${u.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'} disabled:cursor-not-allowed`}>
                    {u.active ? 'Actif' : 'Désactivé'}
                  </button>
                </td>
                <td className="px-4 py-2 text-right">
                  {u.active && (
                    <button className="btn-ghost p-1.5" disabled={sending === u.id} title="Envoyer un lien de réinitialisation du mot de passe" onClick={() => sendReset(u)}>
                      <Mail size={16} />
                    </button>
                  )}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {creating && <CreateUser onClose={() => setCreating(false)} onCreated={() => { setCreating(false); load() }} />}
    </div>
  )
}
