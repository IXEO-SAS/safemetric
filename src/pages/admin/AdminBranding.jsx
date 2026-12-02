import { useEffect, useRef, useState } from 'react'
import { Upload, Trash2, Save, RotateCcw, Undo2, AlertTriangle, Check } from 'lucide-react'
import { useBranding } from '../../store/branding'
import { DEFAULT_BRANDING, PROGRAM_NAME, contrastRatio, logos } from '../../lib/branding'
import { Logo } from '../../components/Layout'

const COLOR_FIELDS = [
  ['primary_color', 'Couleur primaire (fonds)', "En-tête, panneau de connexion, bandeau des PDF. Le texte posé dessus passe automatiquement en blanc ou en noir."],
  ['secondary_color', 'Couleur secondaire (actions)', 'Boutons, liens, étape en cours, graphiques.'],
  ['accent_color', "Couleur d'accent", 'Badges, filets de titres des PDF, ligne de capacité.'],
  ['text_color', 'Couleur des textes', 'Titres et textes principaux sur fond blanc.'],
]

const HEX = /^#[0-9A-Fa-f]{6}$/

function ColorField({ name, label, help, value, onChange }) {
  const [txt, setTxt] = useState(value)
  useEffect(() => setTxt(value), [value])
  const ratio = contrastRatio(value, '#FFFFFF')
  const warn = (name === 'text_color' || name === 'secondary_color') && ratio < 4.5
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <label className="label">{label}</label>
      <div className="flex items-center gap-2">
        <input type="color" className="h-10 w-14 cursor-pointer rounded border border-slate-300 bg-white p-0.5" value={value} onChange={(e) => onChange(e.target.value.toUpperCase())} />
        <input className="input w-28 font-mono uppercase" value={txt} maxLength={7}
          onChange={(e) => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setTxt(v); if (HEX.test(v)) onChange(v.toUpperCase()) }} />
        <button className="btn-ghost p-1.5 text-xs" title="Valeur par défaut" onClick={() => onChange(DEFAULT_BRANDING[name])}><RotateCcw size={14} /></button>
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{help}</p>
      {warn && <p className="mt-1 flex items-center gap-1 text-xs text-amber-700"><AlertTriangle size={12} /> Contraste faible sur fond blanc ({ratio.toFixed(1).replace('.', ',')}:1, 4,5 recommandé) : la lecture sera difficile.</p>}
    </div>
  )
}

function LogoUpload({ label, help, url, fallback, dark, onUpload, onRemove, busy }) {
  const ref = useRef()
  return (
    <div className="rounded-lg border border-slate-200 p-3">
      <label className="label">{label}</label>
      <div className={`mb-2 flex h-24 items-center justify-center rounded-lg ${dark ? 'bg-brand-primary' : 'bg-slate-50'}`}>
        {url || fallback ? <img src={url || fallback} alt="" className="max-h-16 max-w-[80%] object-contain" /> : <span className="text-xs text-brand-onprimary/60">Aucun : logo posé dans une pastille blanche</span>}
      </div>
      <input ref={ref} type="file" accept="image/png,image/jpeg,image/svg+xml,image/webp" className="hidden"
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) onUpload(f) }} />
      <div className="flex gap-2">
        <button className="btn-secondary py-1.5" disabled={busy} onClick={() => ref.current.click()}><Upload size={14} /> {busy ? 'Envoi…' : 'Choisir un fichier'}</button>
        {url && <button className="btn-ghost py-1.5 text-red-600" onClick={onRemove}><Trash2 size={14} /> Retirer</button>}
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{help}</p>
    </div>
  )
}

export default function AdminBranding() {
  const { settings: saved, apply, save, uploadLogo } = useBranding()
  const [draft, setDraft] = useState(saved)
  const [msg, setMsg] = useState(null)
  const [busy, setBusy] = useState(null)
  const savedRef = useRef(saved)
  savedRef.current = saved

  const dirty = JSON.stringify(draft) !== JSON.stringify(saved)

  // Aperçu en direct : toute l'interface prend les couleurs du brouillon
  useEffect(() => { apply(draft, { persist: false }) }, [draft]) // eslint-disable-line react-hooks/exhaustive-deps
  // En quittant la page sans enregistrer, on revient à la charte enregistrée
  useEffect(() => () => apply(savedRef.current), []) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k, v) => setDraft((d) => ({ ...d, [k]: v }))

  const upload = async (file, kind) => {
    if (file.size > 2 * 1024 * 1024) return setMsg({ type: 'error', text: 'Fichier trop lourd (2 Mo maximum).' })
    setBusy(kind); setMsg(null)
    try { set(kind === 'logo' ? 'company_logo_url' : 'company_logo_dark_url', await uploadLogo(file, kind)) }
    catch (e) { setMsg({ type: 'error', text: `Envoi impossible : ${e.message}` }) }
    finally { setBusy(null) }
  }

  const submit = async () => {
    setBusy('save'); setMsg(null)
    try {
      await save(draft)
      savedRef.current = draft
      setMsg({ type: 'ok', text: 'Personnalisation enregistrée. Elle s\'applique à tous les utilisateurs et aux prochains PDF.' })
    } catch (e) { setMsg({ type: 'error', text: e.message }) } finally { setBusy(null) }
  }

  const l = logos(draft)

  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
      <div className="space-y-5">
        <section className="card space-y-4">
          <div>
            <h2 className="font-semibold">Logos</h2>
            <p className="text-sm text-slate-500">Le logo du programme ({PROGRAM_NAME}) est fixe. Le logo de l'entreprise apparaît dans l'en-tête, sur la page de connexion et dans les rapports PDF.</p>
          </div>
          <div>
            <label className="label">Nom de l'entreprise</label>
            <input className="input max-w-sm" value={draft.company_name} onChange={(e) => set('company_name', e.target.value)} />
            <p className="mt-1 text-xs text-slate-500">Utilisé dans les PDF (« Commercial … », pied de page) et sur la page de connexion.</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <LogoUpload label="Logo de l'entreprise (fond clair)" busy={busy === 'logo'}
              url={draft.company_logo_url} fallback={draft.company_logo_url ? null : '/company-logo.png'}
              help="PNG ou SVG à fond transparent recommandé, 2 Mo max."
              onUpload={(f) => upload(f, 'logo')} onRemove={() => setDraft((d) => ({ ...d, company_logo_url: null, company_logo_dark_url: null }))} />
            <LogoUpload label="Version pour fond sombre (facultatif)" dark busy={busy === 'logo-dark'}
              url={draft.company_logo_dark_url} fallback={l.companyOnPrimary && !draft.company_logo_dark_url ? l.companyOnPrimary : null}
              help="Version claire du logo, affichée sur la couleur primaire. Sans elle, le logo est posé dans une pastille blanche."
              onUpload={(f) => upload(f, 'logo-dark')} onRemove={() => set('company_logo_dark_url', null)} />
          </div>
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Couleurs</h2>
          <div className="grid gap-4 md:grid-cols-2">
            {COLOR_FIELDS.map(([k, label, help]) => <ColorField key={k} name={k} label={label} help={help} value={draft[k]} onChange={(v) => set(k, v)} />)}
          </div>
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Textes de la page de connexion</h2>
          <div>
            <label className="label">Titre</label>
            <input className="input" maxLength={80} value={draft.login_title} onChange={(e) => set('login_title', e.target.value)} />
            <p className="mt-1 text-right text-xs text-slate-400">{draft.login_title.length} / 80</p>
          </div>
          <div>
            <label className="label">Accroche</label>
            <textarea className="input min-h-[90px]" maxLength={300} value={draft.login_tagline} onChange={(e) => set('login_tagline', e.target.value)} />
            <p className="mt-1 text-right text-xs text-slate-400">{draft.login_tagline.length} / 300</p>
          </div>
        </section>
      </div>

      {/* Aperçu + actions */}
      <aside className="space-y-4 xl:sticky xl:top-20 xl:self-start">
        <div className="card space-y-3 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Aperçu de la page de connexion</div>
          <div className="overflow-hidden rounded-lg border border-slate-200">
            <div className="space-y-6 bg-brand-primary p-5 text-brand-onprimary">
              <Logo onPrimary size="h-5" companySize="h-6" />
              <div>
                <div className="whitespace-pre-line text-lg font-bold leading-tight">{draft.login_title}</div>
                <p className="mt-2 line-clamp-4 whitespace-pre-line text-xs text-brand-onprimary/70">{draft.login_tagline}</p>
              </div>
            </div>
            <div className="space-y-2 bg-white p-4">
              <div className="font-semibold text-brand-text">Connexion</div>
              <div className="h-7 rounded border border-slate-300" />
              <div className="btn-primary w-full justify-center py-1.5 text-xs">Se connecter</div>
              <div className="flex gap-2 pt-1">
                <span className="badge bg-brand-accent text-brand-onaccent">Admin</span>
                <span className="badge bg-brand-soft text-brand-secondary">Étape en cours</span>
              </div>
            </div>
          </div>
        </div>

        <div className="card space-y-2">
          {msg && (
            <p className={`flex items-start gap-2 rounded-lg p-3 text-sm ${msg.type === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-red-50 text-red-700'}`}>
              {msg.type === 'ok' ? <Check size={16} className="mt-0.5 shrink-0" /> : <AlertTriangle size={16} className="mt-0.5 shrink-0" />} {msg.text}
            </p>
          )}
          <button className="btn-primary w-full justify-center" disabled={!dirty || busy === 'save'} onClick={submit}><Save size={16} /> {busy === 'save' ? 'Enregistrement…' : 'Enregistrer'}</button>
          <button className="btn-secondary w-full justify-center" disabled={!dirty} onClick={() => { setDraft(saved); setMsg(null) }}><Undo2 size={16} /> Annuler les modifications</button>
          <button className="btn-ghost w-full justify-center text-slate-500" onClick={() => confirm('Revenir à la charte par défaut (couleurs, textes et logo IXEO) ?') && setDraft({ ...draft, ...DEFAULT_BRANDING })}>
            <RotateCcw size={16} /> Réinitialiser par défaut
          </button>
          {dirty && <p className="text-center text-xs text-amber-700">Aperçu en cours : non enregistré.</p>}
        </div>
      </aside>
    </div>
  )
}
