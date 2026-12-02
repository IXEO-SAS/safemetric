// Edge Function : création d'un compte commercial par un administrateur.
// Déploiement : supabase functions deploy admin-create-user
// La clé secrète reste côté serveur (fournie par Supabase dans les secrets de la fonction).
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

// verify_jwt est désactivé (supabase/config.toml) : l'autorisation est contrôlée ci-dessous
// en vérifiant que l'appelant est un administrateur actif.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

  try {
    const url = Deno.env.get('SUPABASE_URL')!
    // Nouvelles clés (publishable / secret, objets JSON) avec repli sur les clés legacy (anon / service_role)
    const anon = envKey('SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY')
    const service = envKey('SUPABASE_SECRET_KEYS', 'SUPABASE_SERVICE_ROLE_KEY')
    if (!anon || !service) return json({ error: 'Clés Supabase introuvables dans les secrets de la fonction' }, 500)

    // 1. Vérifier que l'appelant est un administrateur actif
    const caller = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
    const { data: isAdmin, error: adminErr } = await caller.rpc('is_admin')
    if (adminErr || !isAdmin) return json({ error: 'Accès réservé aux administrateurs' }, 403)

    // 2. Créer le compte
    const { email, password, full_name, role } = await req.json()
    if (!email || !password || password.length < 8) return json({ error: 'Email et mot de passe (8 caractères min.) requis' }, 400)

    const admin = createClient(url, service)
    const { data, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name },
    })
    if (error) return json({ error: error.message }, 400)

    if (role === 'admin') await admin.from('profiles').update({ role: 'admin' }).eq('id', data.user.id)
    return json({ id: data.user.id })
  } catch (e) {
    return json({ error: String(e) }, 500)
  }
})
