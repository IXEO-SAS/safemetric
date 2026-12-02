import { useEffect, useMemo, useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, CartesianGrid, Legend, Cell } from 'recharts'
import { FileDown, RefreshCw, Plus, Trash2, CheckCircle2 } from 'lucide-react'
import { useStudy } from '../../store/study'
import { useBranding } from '../../store/branding'
import { tint } from '../../lib/branding'
import { computeStudy, formatVolume, CATEGORY_LABELS, GB_PER_TB } from '../../lib/calc'
import { generateRecommendations, mergeRecommendations, PRIORITY_LABELS } from '../../lib/recommendations'

const PRIORITY_CLS = { high: 'bg-red-100 text-red-700', medium: 'bg-amber-100 text-amber-800', low: 'bg-slate-100 text-slate-600' }

function Kpi({ label, value, sub, accent }) {
  return (
    <div className="card">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className={`mt-1 text-2xl font-bold ${accent || 'text-brand-text'}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-slate-500">{sub}</div>}
    </div>
  )
}

export default function StepSynthesis() {
  const { study, items, updateStudy, flush } = useStudy()
  const r = useMemo(() => computeStudy(study, items), [study, items])
  const [busy, setBusy] = useState(null)
  const branding = useBranding((s) => s.settings)
  // Graphiques aux couleurs de la personnalisation
  const COLORS = [branding.primary_color, branding.secondary_color, branding.accent_color, tint(branding.secondary_color, 0.55), '#94A3B8']

  // Première visite : génère les préconisations automatiquement
  useEffect(() => {
    if (!study.recommendations?.length && items.length) {
      updateStudy({ recommendations: generateRecommendations(study, items, r) })
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const recs = study.recommendations || []
  const setRecs = (next) => updateStudy({ recommendations: next })
  const editRec = (key, patch) => setRecs(recs.map((x) => (x.key === key ? { ...x, ...patch, edited: true } : x)))
  const regenerate = () => setRecs(mergeRecommendations(recs, generateRecommendations(study, items, r)))
  const addManual = () => setRecs([...recs, { key: `manual:${Date.now()}`, priority: 'medium', title: 'Nouvelle préconisation', finding: '', action: '', enabled: true, edited: true }])

  const pdf = async (variant) => {
    setBusy(variant)
    await flush()
    try { const { exportPdf } = await import('../../lib/pdf'); await exportPdf(variant, study, items, r, branding) } finally { setBusy(null) }
  }

  const catData = Object.entries(r.byCategory)
    .filter(([k]) => k !== 'backups')
    .map(([k, v]) => ({ name: CATEGORY_LABELS[k], value: +(v.business / GB_PER_TB).toFixed(2) }))
    .filter((d) => d.value > 0)

  const projData = r.projections.map((p) => ({
    name: p.label,
    'Volume métier': +(p.business / GB_PER_TB).toFixed(2),
    'Capacité actuelle': r.capacity ? +(r.capacity / GB_PER_TB).toFixed(2) : undefined,
  }))

  if (!items.length) {
    return <div className="card text-center text-slate-500">Aucune donnée relevée pour l'instant. Complétez les étapes 2 à 6 pour obtenir la synthèse.</div>
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Volume métier actuel" value={formatVolume(r.business)} sub="Données uniques de l'entreprise" accent="text-brand-secondary" />
        <Kpi label="Volume physique constaté" value={formatVolume(r.physical)} sub={r.duplicates > 0 ? `dont ${formatVolume(r.duplicates)} de copies` : 'Aucune copie déclarée'} />
        <Kpi label="Volume sauvegardé" value={formatVolume(r.backup)} />
        <Kpi label="Stockage de production" value={r.capacity ? `${Math.round(r.occupancy)} % occupé` : '—'}
          sub={r.capacity ? `${formatVolume(r.freeCapacity)} libres sur ${formatVolume(r.capacity)}` : 'Aucune capacité relevée'}
          accent={r.occupancy >= 80 ? 'text-red-600' : undefined} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card">
          <h3 className="mb-3 font-semibold">Répartition du volume métier (To)</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={catData} layout="vertical" margin={{ left: 20 }}>
              <XAxis type="number" />
              <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v) => `${v.toLocaleString('fr-FR')} To`} />
              <Bar dataKey="value" radius={[0, 4, 4, 0]}>{catData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3 className="mb-3 font-semibold">Projection à 7 ans — croissance {r.rate} % / an</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={projData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="name" tick={{ fontSize: 11 }} />
              <YAxis unit=" To" tick={{ fontSize: 11 }} />
              <Tooltip formatter={(v) => `${v.toLocaleString('fr-FR')} To`} />
              <Legend />
              <Line type="monotone" dataKey="Volume métier" stroke={branding.secondary_color} strokeWidth={3} dot />
              {r.capacity > 0 && <Line type="stepAfter" dataKey="Capacité actuelle" stroke={branding.accent_color} strokeDasharray="6 4" dot={false} />}
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="px-4 py-3 text-left">Horizon</th><th className="px-4 py-3 text-right">Volume métier projeté</th><th className="px-4 py-3 text-right">Capacité utile à prévoir (+{r.margin} %)</th></tr>
          </thead>
          <tbody>
            <tr className="border-t"><td className="px-4 py-2.5">Aujourd'hui</td><td className="px-4 py-2.5 text-right font-medium">{formatVolume(r.business)}</td><td className="px-4 py-2.5 text-right">{formatVolume(r.business * (1 + r.margin / 100))}</td></tr>
            {r.horizons.map((h) => (
              <tr key={h.years} className="border-t"><td className="px-4 py-2.5">{h.years} ans</td><td className="px-4 py-2.5 text-right font-medium">{formatVolume(h.business)}</td><td className="px-4 py-2.5 text-right font-semibold text-brand-secondary">{formatVolume(h.targetUsable)}</td></tr>
            ))}
          </tbody>
        </table>
        <p className="border-t px-4 py-2 text-xs text-slate-400">Capacité utile : avant prise en compte du RAID, de la redondance et de la rétention des sauvegardes, à affiner au chiffrage.</p>
      </div>

      {/* Préconisations éditables */}
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-semibold">Préconisations techniques</h3>
          <div className="flex gap-2">
            <button className="btn-secondary py-1.5" onClick={regenerate} title="Recalcule à partir des relevés, sans écraser vos modifications"><RefreshCw size={14} /> Recalculer</button>
            <button className="btn-secondary py-1.5" onClick={addManual}><Plus size={14} /> Ajouter</button>
          </div>
        </div>
        {recs.length === 0 && <p className="text-sm text-slate-400">Aucune préconisation générée.</p>}
        {recs.map((x) => (
          <div key={x.key} className={`rounded-lg border p-3 ${x.enabled ? 'border-slate-200' : 'border-dashed border-slate-200 opacity-50'}`}>
            <div className="flex items-start gap-3">
              <input type="checkbox" className="mt-2 h-4 w-4 accent-brand-secondary" checked={x.enabled} onChange={(e) => editRec(x.key, { enabled: e.target.checked })} title="Inclure dans le rapport" />
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <select className={`badge border-0 ${PRIORITY_CLS[x.priority]}`} value={x.priority} onChange={(e) => editRec(x.key, { priority: e.target.value })}>
                    {Object.entries(PRIORITY_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </select>
                  <input className="cell font-semibold" value={x.title} onChange={(e) => editRec(x.key, { title: e.target.value })} />
                  {x.key.startsWith('manual:') && <button className="btn-ghost p-1 text-slate-400 hover:text-red-600" onClick={() => setRecs(recs.filter((y) => y.key !== x.key))}><Trash2 size={14} /></button>}
                </div>
                <textarea className="cell min-h-[2.5rem] text-slate-600" rows={1} placeholder="Constat" value={x.finding} onChange={(e) => editRec(x.key, { finding: e.target.value })} />
                <textarea className="cell min-h-[2.5rem]" rows={2} placeholder="Préconisation" value={x.action} onChange={(e) => editRec(x.key, { action: e.target.value })} />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="card">
        <label className="label">Commentaires du commercial (rapport interne)</label>
        <textarea className="input min-h-[90px]" value={study.sales_notes ?? ''} onChange={(e) => updateStudy({ sales_notes: e.target.value })}
          placeholder="Budget évoqué, décideurs, calendrier, éléments utiles au chiffrage…" />
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 bg-brand-primary text-brand-onprimary">
        <div>
          <div className="font-semibold">Rapports</div>
          <div className="text-sm text-brand-onprimary/60">Version client synthétique ou version interne détaillée pour le chiffrage.</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn bg-white text-brand-primary hover:bg-brand-soft" disabled={busy} onClick={() => pdf('client')}><FileDown size={16} /> {busy === 'client' ? 'Génération…' : 'Rapport client PDF'}</button>
          <button className="btn border border-brand-onprimary/30 text-brand-onprimary hover:bg-brand-onprimary/10" disabled={busy} onClick={() => pdf('internal')}><FileDown size={16} /> {busy === 'internal' ? 'Génération…' : 'Rapport interne PDF'}</button>
          {study.status !== 'done'
            ? <button className="btn bg-emerald-500 text-white hover:bg-emerald-600" onClick={() => updateStudy({ status: 'done' })}><CheckCircle2 size={16} /> Marquer terminée</button>
            : <button className="btn text-brand-onprimary/70 hover:bg-brand-onprimary/10" onClick={() => updateStudy({ status: 'in_progress' })}>Rouvrir l'étude</button>}
        </div>
      </div>
    </div>
  )
}
