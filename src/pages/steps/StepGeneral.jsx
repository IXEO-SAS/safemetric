import { useStudy } from '../../store/study'
import { SECTORS } from '../../lib/categories'

export function Field({ label, children, className = '' }) {
  return <div className={className}><label className="label">{label}</label>{children}</div>
}

export default function StepGeneral() {
  const { study, updateStudy } = useStudy()
  const bind = (key, type = 'text') => ({
    value: study[key] ?? '',
    onChange: (e) => updateStudy({ [key]: type === 'int' ? (e.target.value === '' ? null : parseInt(e.target.value, 10) || 0) : e.target.value }),
  })

  return (
    <div className="card grid gap-4 md:grid-cols-2">
      <Field label="Société / raison sociale *" className="md:col-span-2">
        <input className="input text-base font-medium" placeholder="Nom de l'entreprise" autoFocus {...bind('company')} />
      </Field>
      <Field label="Contact principal"><input className="input" placeholder="Nom et prénom" {...bind('contact_name')} /></Field>
      <Field label="Fonction"><input className="input" placeholder="Ex. : DAF, gérant, responsable IT" {...bind('contact_role')} /></Field>
      <Field label="Email"><input className="input" type="email" {...bind('contact_email')} /></Field>
      <Field label="Téléphone"><input className="input" type="tel" {...bind('contact_phone')} /></Field>
      <Field label="Adresse" className="md:col-span-2"><input className="input" {...bind('address')} /></Field>
      <Field label="Secteur d'activité">
        <select className="input" {...bind('sector')}>
          <option value="">Sélectionner…</option>
          {SECTORS.map((s) => <option key={s}>{s}</option>)}
        </select>
      </Field>
      <div className="grid grid-cols-3 gap-3">
        <Field label="Collaborateurs"><input className="input" inputMode="numeric" {...bind('employees', 'int')} /></Field>
        <Field label="Postes"><input className="input" inputMode="numeric" {...bind('workstations', 'int')} /></Field>
        <Field label="Sites"><input className="input" inputMode="numeric" {...bind('sites', 'int')} /></Field>
      </div>
      <Field label="Contexte et commentaires" className="md:col-span-2">
        <textarea className="input min-h-[100px]" placeholder="Motif du rendez-vous, infrastructure actuelle, projets en cours…" {...bind('context_notes')} />
      </Field>
    </div>
  )
}
