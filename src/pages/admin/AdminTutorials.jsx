import { useEffect, useState } from 'react'
import { Plus, Trash2, Save } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { STEPS, CATEGORIES } from '../../lib/categories'
import { VideoPlayer, loadTutorials } from '../../components/HelpPanel'

// Types de source proposés pour les tutoriels spécifiques (ex. un tutoriel « NAS » à l'étape 3)
const SOURCE_TYPES = Object.fromEntries(STEPS.filter((s) => s.category).map((s) => {
  const col = CATEGORIES[s.category].columns.find((c) => c.key === 'item_type')
  return [s.id, col?.options || []]
}))

function TutorialEditor({ tuto, onSaved, onDeleted }) {
  const [t, setT] = useState(tuto)
  const [dirty, setDirty] = useState(!tuto.id)
  const set = (k) => (e) => { setT({ ...t, [k]: e.target.value || null }); setDirty(true) }

  const save = async () => {
    const payload = { step: Number(t.step), source_type: t.source_type, title: t.title || 'Sans titre', video_url: t.video_url, description: t.description, pitfalls: t.pitfalls }
    const q = t.id ? supabase.from('tutorials').update(payload).eq('id', t.id) : supabase.from('tutorials').insert(payload)
    const { data, error } = await q.select().single()
    if (error) return alert(error.message)
    setT(data); setDirty(false); onSaved()
  }
  const remove = async () => {
    if (!confirm('Supprimer ce tutoriel ?')) return
    if (t.id) await supabase.from('tutorials').delete().eq('id', t.id)
    onDeleted()
  }

  return (
    <div className="card grid gap-4 lg:grid-cols-[1fr_320px]">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div><label className="label">Étape</label>
            <select className="input" value={t.step} onChange={set('step')}>{STEPS.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.title}</option>)}</select>
          </div>
          <div><label className="label">Spécifique à une source</label>
            <select className="input" value={t.source_type || ''} onChange={set('source_type')}>
              <option value="">Tutoriel général de l'étape</option>
              {(SOURCE_TYPES[t.step] || []).map((o) => <option key={o}>{o}</option>)}
            </select>
          </div>
        </div>
        <div><label className="label">Titre</label><input className="input" value={t.title || ''} onChange={set('title')} /></div>
        <div><label className="label">Lien vidéo</label><input className="input" placeholder="YouTube, Vimeo, lien « embed » Stream, ou fichier .mp4" value={t.video_url || ''} onChange={set('video_url')} /></div>
        <div><label className="label">Explication</label><textarea className="input min-h-[70px]" value={t.description || ''} onChange={set('description')} /></div>
        <div><label className="label">Erreurs à éviter (une par ligne)</label><textarea className="input min-h-[60px]" value={t.pitfalls || ''} onChange={set('pitfalls')} /></div>
        <div className="flex gap-2">
          <button className="btn-primary" disabled={!dirty} onClick={save}><Save size={16} /> Enregistrer</button>
          <button className="btn-ghost text-red-600" onClick={remove}><Trash2 size={16} /> Supprimer</button>
        </div>
      </div>
      <VideoPlayer url={t.video_url} title={t.title} />
    </div>
  )
}

export default function AdminTutorials() {
  const [list, setList] = useState([])
  const [filter, setFilter] = useState('')
  const reload = () => loadTutorials(true).then(setList)
  useEffect(() => { reload() }, [])

  const shown = list.filter((t) => !filter || String(t.step) === filter)
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <select className="input w-auto" value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">Toutes les étapes</option>
          {STEPS.map((s) => <option key={s.id} value={s.id}>{s.id}. {s.title}</option>)}
        </select>
        <button className="btn-primary" onClick={() => setList([{ key: Date.now(), step: Number(filter) || 1, title: '' }, ...list])}><Plus size={16} /> Nouveau tutoriel</button>
      </div>
      {shown.map((t) => <TutorialEditor key={t.id || t.key} tuto={t} onSaved={reload} onDeleted={reload} />)}
    </div>
  )
}
