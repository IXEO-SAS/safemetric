import { useStudy } from '../../store/study'
import { GROWTH_SCENARIOS } from '../../lib/calc'
import { CATEGORIES } from '../../lib/categories'
import DynamicTable from '../../components/DynamicTable'
import { Field } from './StepGeneral'

const EVOLUTION_QUESTIONS = [
  ['hiring', 'Recrutements prévus dans les 3 ans ?'],
  ['new_software', 'Nouveaux logiciels ou projets à venir ?'],
  ['digitization', 'Projet de numérisation documentaire ?'],
  ['media', 'Augmentation des images / vidéos ?'],
  ['ai_usage', 'Nouveaux usages collaboratifs ou IA ?'],
]

export default function StepEvolution() {
  const { study, updateStudy } = useStudy()
  const evo = study.evolution || {}
  const setEvo = (k, v) => updateStudy({ evolution: { ...evo, [k]: v } })

  return (
    <div className="space-y-6">
      <div>
        <h3 className="mb-1 font-semibold text-slate-800">Sauvegardes en place</h3>
        <p className="mb-3 text-sm text-slate-500">{CATEGORIES.backups.intro}</p>
        <DynamicTable category="backups" />
      </div>

      <div className="card space-y-5">
        <h3 className="font-semibold text-slate-800">Hypothèses de croissance</h3>
        <div>
          <label className="label">Scénario de croissance annuelle</label>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {Object.entries(GROWTH_SCENARIOS).map(([k, s]) => (
              <button key={k} onClick={() => updateStudy({ growth_scenario: k })}
                className={`rounded-lg border p-3 text-left transition ${study.growth_scenario === k ? 'border-brand-secondary bg-brand-soft ring-2 ring-brand-secondary/20' : 'border-slate-200 hover:border-slate-300'}`}>
                <div className="text-sm font-semibold">{s.label}</div>
                <div className="text-xs text-slate-500">{s.rate != null ? `+${s.rate} % / an` : 'Taux défini avec le client'}</div>
              </button>
            ))}
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {study.growth_scenario === 'custom' && (
            <Field label="Taux personnalisé (% / an)">
              <input className="input" inputMode="decimal" value={study.growth_custom ?? ''} onChange={(e) => updateStudy({ growth_custom: e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) })} />
            </Field>
          )}
          <Field label="Réserve de capacité (%)">
            <input className="input" inputMode="decimal" value={study.capacity_margin ?? 20} onChange={(e) => updateStudy({ capacity_margin: Number(e.target.value.replace(',', '.')) || 0 })} />
            <p className="mt-1 text-xs text-slate-400">Marge ajoutée au volume projeté pour dimensionner la capacité utile.</p>
          </Field>
        </div>

        <div className="grid gap-x-6 gap-y-3 md:grid-cols-2">
          {EVOLUTION_QUESTIONS.map(([k, q]) => (
            <div key={k} className="flex items-center justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2">
              <span className="text-sm">{q}</span>
              <div className="flex gap-1">
                {[['yes', 'Oui'], ['no', 'Non']].map(([v, l]) => (
                  <button key={v} onClick={() => setEvo(k, evo[k] === v ? null : v)}
                    className={`rounded px-3 py-1 text-xs font-medium ${evo[k] === v ? 'bg-brand-secondary text-brand-onsecondary' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>{l}</button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <Field label="Précisions sur l'évolution">
          <textarea className="input min-h-[80px]" value={evo.notes ?? ''} onChange={(e) => setEvo('notes', e.target.value)}
            placeholder="Ex. : 10 recrutements prévus en 2027, déploiement d'une GED…" />
        </Field>
      </div>
    </div>
  )
}
