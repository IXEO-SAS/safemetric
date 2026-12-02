import { useEffect, useState } from 'react'
import { PlayCircle, X, AlertTriangle, LifeBuoy } from 'lucide-react'
import { supabase } from '../lib/supabase'

let cache = null
export async function loadTutorials(force = false) {
  if (cache && !force) return cache
  const { data } = await supabase.from('tutorials').select('*').order('step').order('position')
  cache = data || []
  return cache
}

/** Transforme un lien YouTube / Vimeo en lien intégrable ; renvoie null pour un fichier vidéo direct. */
export function embedUrl(url) {
  if (!url) return null
  const yt = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/)
  if (yt) return `https://www.youtube.com/embed/${yt[1]}`
  const vimeo = url.match(/vimeo\.com\/(\d+)/)
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`
  if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return null
  return url // Stream / SharePoint : coller directement le lien « embed »
}

export function VideoPlayer({ url, title }) {
  if (!url) {
    return (
      <div className="flex aspect-video items-center justify-center rounded-lg bg-slate-100 text-center text-sm text-slate-400">
        Vidéo à venir<br />(à ajouter dans Administration &gt; Tutoriels)
      </div>
    )
  }
  const embed = embedUrl(url)
  return embed
    ? <iframe className="aspect-video w-full rounded-lg" src={embed} title={title} allow="fullscreen; picture-in-picture" allowFullScreen />
    : <video className="aspect-video w-full rounded-lg bg-black" src={url} controls />
}

export default function HelpPanel({ step, sourceTypes = [] }) {
  const [tutorials, setTutorials] = useState([])
  const [open, setOpen] = useState(null)

  useEffect(() => { loadTutorials().then(setTutorials) }, [])

  // Tutoriel général de l'étape + tutoriels spécifiques aux types de source saisis (ex. NAS, OneDrive)
  const list = tutorials.filter((t) => t.step === step && (!t.source_type || sourceTypes.includes(t.source_type)))
  if (!list.length) return null

  return (
    <aside className="card space-y-3 border-brand-secondary/20 bg-brand-soft/50">
      <div className="flex items-center gap-2 text-sm font-semibold text-brand-text">
        <LifeBuoy size={18} /> Besoin d'aide ?
      </div>
      {list.map((t) => (
        <button key={t.id} onClick={() => setOpen(t)}
          className="flex w-full items-center gap-3 rounded-lg bg-white p-3 text-left shadow-sm transition hover:ring-2 hover:ring-brand-secondary/30">
          <PlayCircle className="shrink-0 text-brand-secondary" size={28} />
          <span>
            <span className="block text-sm font-medium text-slate-800">{t.title}</span>
            {t.source_type && <span className="text-xs text-slate-500">Spécifique : {t.source_type}</span>}
          </span>
        </button>
      ))}

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setOpen(null)}>
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mb-4 flex items-start justify-between">
              <h3 className="text-lg font-semibold text-brand-text">{open.title}</h3>
              <button className="btn-ghost p-1" onClick={() => setOpen(null)}><X size={20} /></button>
            </div>
            <VideoPlayer url={open.video_url} title={open.title} />
            {open.description && <p className="mt-4 whitespace-pre-line text-sm text-slate-700">{open.description}</p>}
            {open.pitfalls && (
              <div className="mt-4 rounded-lg bg-amber-50 p-4">
                <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-amber-800"><AlertTriangle size={16} /> Erreurs à éviter</div>
                <ul className="list-disc space-y-1 pl-5 text-sm text-amber-900">
                  {open.pitfalls.split('\n').filter(Boolean).map((p, i) => <li key={i}>{p}</li>)}
                </ul>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  )
}
