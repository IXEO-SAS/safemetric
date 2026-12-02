import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Search, Trash2, ArrowRight } from 'lucide-react'
import { supabase, STATUS_LABELS, formatDate } from '../lib/supabase'
import { useAuth, useIsAdmin } from '../store/auth'

export default function Dashboard() {
  const navigate = useNavigate()
  const profile = useAuth((s) => s.profile)
  const isAdmin = useIsAdmin()
  const [studies, setStudies] = useState([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [owner, setOwner] = useState('')
  const [creating, setCreating] = useState(false)

  const load = async () => {
    setLoading(true)
    // La RLS filtre côté base : un commercial ne reçoit que ses études, l'admin reçoit tout
    const { data } = await supabase.from('studies')
      .select('id, ref, company, status, current_step, updated_at, created_at, owner_id, owner:profiles!studies_owner_id_fkey(full_name,email)')
      .order('updated_at', { ascending: false })
    setStudies(data || [])
    setLoading(false)
  }
  useEffect(() => { load() }, [])

  const create = async () => {
    setCreating(true)
    const { data, error } = await supabase.from('studies').insert({ owner_id: profile.id, status: 'draft' }).select('id').single()
    setCreating(false)
    if (error) return alert(`Création impossible : ${error.message}`)
    navigate(`/etude/${data.id}/1`)
  }

  const remove = async (s) => {
    if (!confirm(`Supprimer définitivement l'étude ${s.ref} (${s.company || 'sans nom'}) ?`)) return
    const { error } = await supabase.from('studies').delete().eq('id', s.id)
    if (error) return alert(error.message)
    setStudies((l) => l.filter((x) => x.id !== s.id))
  }

  const owners = useMemo(() => {
    const m = new Map(studies.map((s) => [s.owner_id, s.owner?.full_name || s.owner?.email]))
    return [...m.entries()]
  }, [studies])

  const filtered = studies.filter((s) =>
    (!status || s.status === status) &&
    (!owner || s.owner_id === owner) &&
    (!q || `${s.ref} ${s.company}`.toLowerCase().includes(q.toLowerCase())))

  const count = (st) => studies.filter((s) => s.status === st).length

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-brand-text">Bonjour {profile?.full_name?.split(' ')[0]} !</h1>
          <p className="text-sm text-slate-500">{isAdmin ? 'Toutes les études de l\'équipe.' : 'Retrouvez vos études et démarrez un nouvel audit.'}</p>
        </div>
        <button className="btn-primary" onClick={create} disabled={creating}><Plus size={18} /> Nouvelle étude</button>
      </div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          ['Études', studies.length, 'text-brand-text'],
          ['Brouillons', count('draft'), 'text-slate-600'],
          ['En cours', count('in_progress'), 'text-amber-600'],
          ['Terminées', count('done'), 'text-emerald-600'],
        ].map(([l, v, c]) => (
          <div key={l} className="card"><div className={`text-3xl font-bold ${c}`}>{v}</div><div className="text-sm text-slate-500">{l}</div></div>
        ))}
      </div>

      <div className="card p-0">
        <div className="flex flex-wrap gap-3 border-b border-slate-200 p-4">
          <div className="relative min-w-[16rem] flex-1">
            <Search size={16} className="absolute left-3 top-2.5 text-slate-400" />
            <input className="input pl-9" placeholder="Rechercher un client ou un n° d'étude (IX-…)" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Tous les statuts</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
          {isAdmin && (
            <select className="input w-auto" value={owner} onChange={(e) => setOwner(e.target.value)}>
              <option value="">Tous les commerciaux</option>
              {owners.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">N° d'étude</th><th className="px-4 py-3">Client</th>
                {isAdmin && <th className="px-4 py-3">Commercial</th>}
                <th className="px-4 py-3">Créée le</th><th className="px-4 py-3">Modifiée le</th>
                <th className="px-4 py-3">Statut</th><th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {loading && <tr><td colSpan={7} className="p-8 text-center text-slate-400">Chargement…</td></tr>}
              {!loading && filtered.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-slate-400">Aucune étude.</td></tr>}
              {filtered.map((s) => (
                <tr key={s.id} className="cursor-pointer border-t border-slate-100 hover:bg-slate-50" onClick={() => navigate(`/etude/${s.id}/${s.current_step || 1}`)}>
                  <td className="px-4 py-3 font-mono font-medium text-brand-secondary">{s.ref}</td>
                  <td className="px-4 py-3 font-medium">{s.company || <span className="italic text-slate-400">Sans nom</span>}</td>
                  {isAdmin && <td className="px-4 py-3 text-slate-600">{s.owner?.full_name || s.owner?.email}</td>}
                  <td className="px-4 py-3 text-slate-500">{formatDate(s.created_at)}</td>
                  <td className="px-4 py-3 text-slate-500">{formatDate(s.updated_at)}</td>
                  <td className="px-4 py-3"><span className={`badge ${STATUS_LABELS[s.status].cls}`}>{STATUS_LABELS[s.status].label}</span></td>
                  <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                    <div className="flex justify-end gap-1">
                      <button className="btn-ghost p-1.5" title="Reprendre" onClick={() => navigate(`/etude/${s.id}/${s.current_step || 1}`)}><ArrowRight size={16} /></button>
                      {isAdmin && <button className="btn-ghost p-1.5 hover:text-red-600" title="Supprimer" onClick={() => remove(s)}><Trash2 size={16} /></button>}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
