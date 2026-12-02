import { Plus, Trash2 } from 'lucide-react'
import { useStudy } from '../store/study'
import { CATEGORIES, NATURE_OPTIONS, CRITICALITY_OPTIONS, getCell } from '../lib/categories'
import { toGB, formatVolume } from '../lib/calc'

const NATURE_CLS = {
  business: 'text-emerald-700 bg-emerald-50',
  copy: 'text-amber-700 bg-amber-50',
  backup: 'text-sky-700 bg-sky-50',
}

/** Champ volume : valeur + unité Go/To, normalisé en Go dans `field`. */
function VolumeCell({ item, col, onChange }) {
  const prefix = col.type === 'capacity' ? 'capacity' : 'volume'
  const value = item.data?.[`${prefix}_value`] ?? (item[col.field] ? String(item[col.field]) : '')
  const unit = item.data?.[`${prefix}_unit`] ?? 'Go'
  const update = (v, u) => onChange({
    [col.field]: toGB(v, u),
    data: { ...item.data, [`${prefix}_value`]: v, [`${prefix}_unit`]: u },
  })
  return (
    <div className="flex items-center gap-1">
      <input className="cell w-24 text-right" inputMode="decimal" value={value} placeholder="0"
        onChange={(e) => update(e.target.value, unit)} />
      <select className="cell w-14 px-1" value={unit} onChange={(e) => update(value, e.target.value)}>
        <option>Go</option><option>To</option>
      </select>
    </div>
  )
}

function Cell({ item, col }) {
  const updateItem = useStudy((s) => s.updateItem)
  const setField = (v) => updateItem(item.id, col.field ? { [col.field]: v } : { data: { ...item.data, [col.key]: v } })
  const value = getCell(item, col)

  switch (col.type) {
    case 'volume':
    case 'capacity':
      return <VolumeCell item={item} col={col} onChange={(p) => updateItem(item.id, p)} />
    case 'quantity':
      return <input className="cell w-20 text-right" inputMode="numeric" value={value ?? ''} placeholder="0"
        onChange={(e) => setField(e.target.value === '' ? null : Number(e.target.value.replace(',', '.')) || 0)} />
    case 'select':
      return (
        <select className="cell min-w-[9rem]" value={value ?? ''} onChange={(e) => setField(e.target.value)}>
          {!col.field && <option value="">—</option>}
          {col.options.map((o) => <option key={o}>{o}</option>)}
        </select>
      )
    case 'nature':
      return (
        <select className={`cell min-w-[9rem] font-medium ${NATURE_CLS[value] || ''}`} value={value} onChange={(e) => setField(e.target.value)}
          title={NATURE_OPTIONS.find((o) => o.value === value)?.hint}>
          {NATURE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )
    case 'criticality':
      return (
        <select className="cell" value={value ?? ''} onChange={(e) => setField(e.target.value || null)}>
          <option value="">—</option>
          {CRITICALITY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      )
    case 'yesno':
      return (
        <select className={`cell w-20 ${value === 'yes' ? 'text-emerald-700' : value === 'no' ? 'text-red-600' : ''}`} value={value ?? ''} onChange={(e) => setField(e.target.value)}>
          <option value="">—</option><option value="yes">Oui</option><option value="no">Non</option>
        </select>
      )
    case 'computed': {
      const v = col.compute(item)
      if (v == null) return <span className="px-2 text-slate-400">—</span>
      const txt = col.format === 'percent' ? `${Math.round(v)} %` : formatVolume(v)
      const warn = col.format === 'percent' && v >= 80
      return <span className={`whitespace-nowrap px-2 text-sm ${warn ? 'font-semibold text-red-600' : 'text-slate-500'}`}>{txt}</span>
    }
    default:
      return <input className="cell min-w-[8rem]" value={value ?? ''} placeholder={col.placeholder} onChange={(e) => setField(e.target.value)} />
  }
}

export default function DynamicTable({ category }) {
  const cfg = CATEGORIES[category]
  const allItems = useStudy((s) => s.items)
  const items = allItems.filter((i) => i.category === category)
  const addItem = useStudy((s) => s.addItem)
  const removeItem = useStudy((s) => s.removeItem)

  const totals = items.reduce((t, i) => ({
    quantity: t.quantity + (Number(i.quantity) || 0),
    volume: t.volume + (Number(i.volume_gb) || 0),
    capacity: t.capacity + (Number(i.capacity_gb) || 0),
    business: t.business + (i.nature === 'business' ? Number(i.volume_gb) || 0 : 0),
  }), { quantity: 0, volume: 0, capacity: 0, business: 0 })

  const hasQty = cfg.columns.some((c) => c.type === 'quantity')
  const hasCap = cfg.columns.some((c) => c.type === 'capacity')

  return (
    <div className="card p-0">
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              {cfg.columns.map((c) => <th key={c.key} className="whitespace-nowrap px-3 py-2.5 font-semibold">{c.label}</th>)}
              <th className="w-10" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={cfg.columns.length + 1} className="px-4 py-8 text-center text-sm text-slate-400">
                Aucune ligne pour l'instant. Cliquez sur « {cfg.addLabel} ».
              </td></tr>
            )}
            {items.map((it) => (
              <tr key={it.id} className="border-b border-slate-100 hover:bg-slate-50/60">
                {cfg.columns.map((c) => <td key={c.key} className="px-1 py-1"><Cell item={it} col={c} /></td>)}
                <td className="px-1">
                  <button className="btn-ghost p-1.5 text-slate-400 hover:text-red-600" title="Supprimer la ligne"
                    onClick={() => confirm('Supprimer cette ligne ?') && removeItem(it.id)}>
                    <Trash2 size={16} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-4 py-3">
        <button className="btn-secondary" onClick={() => addItem(category, cfg.defaults)}>
          <Plus size={16} /> {cfg.addLabel}
        </button>
        <div className="flex flex-wrap gap-6 text-sm">
          {hasQty && <span>Total {cfg.quantityLabel} : <b>{totals.quantity.toLocaleString('fr-FR')}</b></span>}
          {hasCap && <span>Capacité : <b>{formatVolume(totals.capacity)}</b></span>}
          <span>Volume total : <b className="text-brand-secondary">{formatVolume(totals.volume)}</b></span>
          {category !== 'backups' && totals.business !== totals.volume && (
            <span className="text-slate-500">dont métier : <b>{formatVolume(totals.business)}</b></span>
          )}
        </div>
      </div>
    </div>
  )
}
