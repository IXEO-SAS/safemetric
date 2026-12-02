-- =====================================================================
-- SafeMetric — Personnalisation (logo entreprise, couleurs, textes)
-- À exécuter dans Supabase > SQL Editor APRÈS 001_init.sql
-- =====================================================================

-- Une seule ligne de réglages (id = 1)
create table public.app_settings (
  id                     int primary key default 1 check (id = 1),
  company_name           text not null default 'IXEO',
  company_logo_url       text,      -- logo pour fond clair (null = logo IXEO par défaut)
  company_logo_dark_url  text,      -- logo pour fond sombre, facultatif
  primary_color          text not null default '#000D71' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),  -- fonds (en-tête, panneaux)
  secondary_color        text not null default '#1A3FB8' check (secondary_color ~ '^#[0-9A-Fa-f]{6}$'), -- boutons, liens, graphiques
  accent_color           text not null default '#B20413' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),    -- badges, filets, alertes de marque
  text_color             text not null default '#0F172A' check (text_color ~ '^#[0-9A-Fa-f]{6}$'),      -- polices principales
  login_title            text not null default 'Diagnostic de volumétrie informatique',
  login_tagline          text not null default 'Relevez le parc de votre client, projetez sa volumétrie à 3, 5 et 7 ans et générez une préconisation en moins de 30 minutes.',
  updated_at             timestamptz not null default now()
);
insert into public.app_settings (id) values (1);

alter table public.app_settings enable row level security;
-- Lecture publique : la page de connexion doit s'afficher aux couleurs choisies avant authentification
create policy "settings_read"  on public.app_settings for select using (true);
create policy "settings_write" on public.app_settings for update using (public.is_admin()) with check (public.is_admin());
grant select on public.app_settings to anon;

-- Stockage des logos : lecture publique, écriture réservée aux administrateurs
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('branding', 'branding', true, 2097152, array['image/png','image/jpeg','image/svg+xml','image/webp'])
on conflict (id) do nothing;

create policy "branding_read"   on storage.objects for select using (bucket_id = 'branding');
create policy "branding_insert" on storage.objects for insert to authenticated with check (bucket_id = 'branding' and public.is_admin());
create policy "branding_update" on storage.objects for update to authenticated using (bucket_id = 'branding' and public.is_admin());
create policy "branding_delete" on storage.objects for delete to authenticated using (bucket_id = 'branding' and public.is_admin());
