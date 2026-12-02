// Edge Function : demande de réinitialisation du mot de passe.
// Appelée depuis la page de connexion (sans être connecté) ou par un administrateur.
// Le lien n'est envoyé QUE si l'email correspond à un utilisateur ACTIF de SafeMetric.
// La réponse est toujours identique, que l'email existe ou non : impossible de deviner
// quelles adresses ont un compte.
import { createClient } from 'npm:@supabase/supabase-js@2'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function envKey(jsonVar: string, legacyVar: string): string | undefined {
  try {
    const keys = JSON.parse(Deno.env.get(jsonVar) ?? '')
    if (keys?.default) return keys.default
    const first = Object.values(keys ?? {})[0]
    if (typeof first === 'string') return first
  } catch { /* variable absente ou non JSON */ }
  return Deno.env.get(legacyVar) || undefined
}

const GENERIC = { ok: true, message: 'Si cette adresse correspond à un compte actif, un email de réinitialisation vient d\'être envoyé.' }
const MIN_DURATION_MS = 1200 // durée de réponse constante : ne trahit pas l'existence du compte

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const started = Date.now()
  const json = async (body: unknown, status = 200) => {
    const wait = MIN_DURATION_MS - (Date.now() - started)
    if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    return new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
  }

  try {
    const url = Deno.env.get('SUPABASE_URL')!
    const publishable = envKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
    const secret = envKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
    if (!publishable || !secret) return json({ error: 'Configuration serveur incomplète' }, 500)

    const { email, redirectTo } = await req.json()
    const clean = String(email ?? '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) return json({ error: 'Adresse email invalide' }, 400)

    // 1. L'adresse appartient-elle à un utilisateur actif ?
    const admin = createClient(url, secret, { auth: { persistSession: false } })
    const { data: profile } = await admin.from('profiles')
      .select('id').eq('email', clean).eq('active', true).limit(1).maybeSingle()

    // 2. Si oui : Supabase envoie l'email avec le lien sécurisé (valable une seule fois).
    //    redirectTo doit figurer dans Authentication > URL Configuration > Redirect URLs.
    if (profile) {
      const pub = createClient(url, publishable, { auth: { persistSession: false, flowType: 'implicit' } })
      const { error } = await pub.auth.resetPasswordForEmail(clean, { redirectTo })
      if (error) console.error('resetPasswordForEmail:', error.message) // visible dans les Logs de la fonction
    }
    return json(GENERIC)
  } catch (e) {
    console.error(e)
    return json(GENERIC)
  }
})
