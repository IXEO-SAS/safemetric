import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, CloudOff, Loader2, CloudUpload } from 'lucide-react'
import { useStudy } from '../store/study'
import { useIsAdmin } from '../store/auth'
import { supabase, STATUS_LABELS } from '../lib/supabase'
import { STEPS, CATEGORIES } from '../lib/categories'
import DynamicTable from '../components/DynamicTable'
import HelpPanel from '../components/HelpPanel'
import StepGeneral from './steps/StepGeneral'
import StepEvolution from './steps/StepEvolution'
import StepSynthesis from './steps/StepSynthesis'

function SaveIndicator() {
  const { saveState, error } = useStudy()
  const map = {
    saved: [<Check key="i" size={14} />, 'Enregistré', 'text-emerald-600'],
    pending: [<CloudUpload key="i" size={14} />, 'Modifications…', 'text-slate-400'],
    saving: [<Loader2 key="i" size={14} className="animate-spin" />, 'Enregistrement…', 'text-slate-500'],
    error: [<CloudOff key="i" size={14} />, 'Erreur d\'enregistrement', 'text-red-600'],
  }
  const [icon, txt, cls] = map[saveState]
  return <span className={`flex items-center gap-1 text-xs ${cls}`} title={error || ''}>{icon} {txt}</span>
}

/** Transfert d'une étude : réservé à l'administrateur (contrôlé aussi en base). */
function OwnerTransfer() {
  const { study, transferOwner } = useStudy()
  const [users, setUsers] = useState([])
  useEffect(() => {
    supabase.from('profiles').select('id, full_name, email').eq('active', true).order('full_name').then(({ data }) => setUsers(data || []))
  }, [])
  const change = (id) => {
    const u = users.find((x) => x.id === id)
    if (confirm(`Transférer l'étude ${study.ref} à ${u.full_name || u.email} ?`)) {
      transferOwner(u)
    }
  }
  return (
    <select className="input w-auto py-1 text-xs" value={study.owner_id} onChange={(e) => change(e.target.value)} title="Transférer l'étude">
      {users.map((u) => <option key={u.id} value={u.id}>{u.full_name || u.email}</option>)}
    </select>
  )
}

export default function StudyPage() {
  const { id, step: stepParam } = useParams()
  const navigate = useNavigate()
  const isAdmin = useIsAdmin()
  const { study, items, loading, error, load, updateStudy, flush } = useStudy()
  const step = Math.min(Math.max(Number(stepParam) || 1, 1), 7)

  useEffect(() => { load(id) }, [id, load])

  // Mémorise l'étape courante pour la reprise, et passe l'étude « en cours » dès la 2e étape
  useEffect(() => {
    if (!study || study.id !== id) return
    const patch = {}
    if (study.current_step !== step) patch.current_step = step
    if (study.status === 'draft' && step > 1) patch.status = 'in_progress'
    if (Object.keys(patch).length) updateStudy(patch)
  }, [step, study?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading || (!study && !error)) return <div className="py-20 text-center text-slate-400">Chargement de l'étude…</div>
  if (error && !study) return <div className="card text-center">{error} <Link to="/" className="text-brand-secondary underline">Retour</Link></div>

  const go = async (n) => { await flush(); navigate(`/etude/${id}/${n}`) }
  const current = STEPS[step - 1]
  const sourceTypes = [...new Set(items.filter((i) => i.category === current.category).map((i) => i.item_type))]

  return (
    <div className="space-y-5">
      {/* En-tête de l'étude */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button className="btn-ghost p-2" onClick={async () => { await flush(); navigate('/') }}><ArrowLeft size={18} /></button>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-semibold text-brand-secondary">{study.ref}</span>
              <span className={`badge ${STATUS_LABELS[study.status].cls}`}>{STATUS_LABELS[study.status].label}</span>
            </div>
            <h1 className="text-xl font-semibold text-brand-text">{study.company || 'Nouvelle étude'}</h1>
          </div>
        </div>
        <div className="flex items-center gap-4">
          {isAdmin && <OwnerTransfer />}
          <SaveIndicator />
        </div>
      </div>

      {/* Barre de progression */}
      <div className="card p-3">
        <div className="mb-3 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full bg-brand-secondary transition-all" style={{ width: `${((step - 1) / 6) * 100}%` }} />
        </div>
        <ol className="grid grid-cols-7 gap-1">
          {STEPS.map((s) => (
            <li key={s.id}>
              <button onClick={() => go(s.id)}
                className={`flex w-full flex-col items-center gap-1 rounded-lg p-1.5 text-xs transition ${s.id === step ? 'bg-brand-soft font-semibold text-brand-text' : 'text-slate-500 hover:bg-slate-50'}`}>
                <span className={`flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold ${s.id === step ? 'bg-brand-secondary text-brand-onsecondary' : s.id < step ? 'bg-emerald-500 text-white' : 'bg-slate-200 text-slate-600'}`}>
                  {s.id < step ? <Check size={14} /> : s.id}
                </span>
                <span className="hidden text-center leading-tight md:block">{s.short}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <section className="min-w-0 space-y-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Étape {step} sur 7</p>
            <h2 className="text-lg font-semibold text-brand-text">{current.title}</h2>
            {current.category && step !== 6 && <p className="text-sm text-slate-500">{CATEGORIES[current.category].intro}</p>}
          </div>

          {step === 1 && <StepGeneral />}
          {step >= 2 && step <= 5 && <DynamicTable category={current.category} />}
          {step === 6 && <StepEvolution />}
          {step === 7 && <StepSynthesis />}

          <div className="flex justify-between pt-2">
            <button className="btn-secondary" disabled={step === 1} onClick={() => go(step - 1)}><ArrowLeft size={16} /> Précédent</button>
            {step < 7 && <button className="btn-primary" onClick={() => go(step + 1)}>Étape suivante <ArrowRight size={16} /></button>}
          </div>
        </section>
        <HelpPanel step={step} sourceTypes={sourceTypes} />
      </div>
    </div>
  )
}
