-- =====================================================================
-- IXEO IT DATA AUDIT — Schéma initial
-- À exécuter dans Supabase > SQL Editor (nouveau projet)
-- Règles validées :
--   * un commercial ne voit et ne modifie que SES études
--   * l'administrateur voit et modifie tout
--   * seul l'administrateur peut transférer une étude (changer owner_id) ou la supprimer
--   * chaque étude a un UUID technique + une référence lisible IX-AAAA-NNNN
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. Profils utilisateurs
-- ---------------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text,
  role        text not null default 'user' check (role in ('admin','user')),
  active      boolean not null default true,
  created_at  timestamptz not null default now()
);

-- Création automatique du profil à l'inscription / invitation
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Helpers de sécurité (security definer pour éviter la récursion RLS)
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin' and active);
$$;

create or replace function public.is_active_user()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active);
$$;

-- Un non-admin ne peut pas modifier son rôle ni son statut
create or replace function public.protect_profile_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() est null dans l'éditeur SQL et avec la clé service_role : ces contextes serveur sont autorisés
  if auth.uid() is not null and not public.is_admin()
     and (new.role <> old.role or new.active <> old.active or new.email <> old.email) then
    raise exception 'Seul un administrateur peut modifier le rôle, le statut ou l''email';
  end if;
  return new;
end $$;

create trigger profiles_protect before update on public.profiles
  for each row execute function public.protect_profile_fields();

alter table public.profiles enable row level security;

create policy "profiles_select" on public.profiles for select
  using (id = auth.uid() or public.is_admin());
create policy "profiles_update" on public.profiles for update
  using (id = auth.uid() or public.is_admin());

-- ---------------------------------------------------------------------
-- 2. Études (audits)
-- ---------------------------------------------------------------------
create table public.study_counters (
  year  int primary key,
  last  int not null default 0
);
alter table public.study_counters enable row level security; -- aucun accès direct

create table public.studies (
  id               uuid primary key default gen_random_uuid(),
  ref              text unique,                       -- IX-2026-0001
  owner_id         uuid not null references public.profiles(id),
  status           text not null default 'draft' check (status in ('draft','in_progress','done')),
  current_step     int  not null default 1,
  -- Étape 1 : informations générales
  company          text not null default '',
  contact_name     text,
  contact_role     text,
  contact_email    text,
  contact_phone    text,
  address          text,
  sector           text,
  employees        int,
  workstations     int,
  sites            int,
  context_notes    text,
  -- Étape 6 : hypothèses d'évolution
  growth_scenario  text not null default 'standard' check (growth_scenario in ('prudent','standard','dynamique','custom')),
  growth_custom    numeric,                           -- % si scénario custom
  capacity_margin  numeric not null default 20,       -- % de réserve
  evolution        jsonb  not null default '{}'::jsonb,
  -- Étape 7 : préconisations éditables + commentaires
  recommendations  jsonb  not null default '[]'::jsonb,
  sales_notes      text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index studies_owner_idx on public.studies(owner_id);

-- Référence lisible IX-AAAA-NNNN, séquentielle par année, jamais modifiée
create or replace function public.set_study_ref()
returns trigger language plpgsql security definer set search_path = public as $$
declare y int := extract(year from now())::int; n int;
begin
  insert into public.study_counters(year, last) values (y, 1)
  on conflict (year) do update set last = public.study_counters.last + 1
  returning last into n;
  new.ref := 'IX-' || y || '-' || lpad(n::text, 4, '0');
  return new;
end $$;

create trigger studies_set_ref before insert on public.studies
  for each row execute function public.set_study_ref();

create or replace function public.protect_study_fields()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.ref <> old.ref or new.id <> old.id then
    raise exception 'La référence d''une étude est immuable';
  end if;
  if new.owner_id <> old.owner_id and auth.uid() is not null and not public.is_admin() then
    raise exception 'Seul un administrateur peut transférer une étude';
  end if;
  new.updated_at := now();
  return new;
end $$;

create trigger studies_protect before update on public.studies
  for each row execute function public.protect_study_fields();

alter table public.studies enable row level security;

create policy "studies_select" on public.studies for select
  using (public.is_active_user() and (owner_id = auth.uid() or public.is_admin()));
create policy "studies_insert" on public.studies for insert
  with check (public.is_active_user() and (owner_id = auth.uid() or public.is_admin()));
create policy "studies_update" on public.studies for update
  using (public.is_active_user() and (owner_id = auth.uid() or public.is_admin()));
create policy "studies_delete" on public.studies for delete
  using (public.is_admin());

-- ---------------------------------------------------------------------
-- 3. Lignes d'inventaire (tableaux dynamiques)
--    category : workstations | servers | mail_cloud | apps | backups
--    nature   : business (données métier uniques, comptées)
--               copy     (synchronisé / répliqué, NON compté dans le volume métier)
--               backup   (copie de sauvegarde)
-- ---------------------------------------------------------------------
create table public.study_items (
  id           uuid primary key default gen_random_uuid(),
  study_id     uuid not null references public.studies(id) on delete cascade,
  category     text not null check (category in ('workstations','servers','mail_cloud','apps','backups')),
  position     int  not null default 0,
  item_type    text,
  label        text,
  quantity     numeric,          -- nb postes / utilisateurs / comptes / équipements
  volume_gb    numeric not null default 0,   -- volume occupé, normalisé en Go
  capacity_gb  numeric,          -- capacité totale (stockage), en Go
  nature       text not null default 'business' check (nature in ('business','copy','backup')),
  criticality  text check (criticality in ('low','medium','high')),
  data         jsonb not null default '{}'::jsonb, -- champs spécifiques (unités saisies, rétention, etc.)
  created_at   timestamptz not null default now()
);

create index study_items_study_idx on public.study_items(study_id, category, position);

alter table public.study_items enable row level security;

create policy "items_all" on public.study_items for all
  using (exists (select 1 from public.studies s where s.id = study_id
                 and public.is_active_user() and (s.owner_id = auth.uid() or public.is_admin())))
  with check (exists (select 1 from public.studies s where s.id = study_id
                 and public.is_active_user() and (s.owner_id = auth.uid() or public.is_admin())));

-- Toute modification d'une ligne rafraîchit la date de l'étude
create or replace function public.touch_study()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.studies set updated_at = now() where id = coalesce(new.study_id, old.study_id);
  return null;
end $$;
create trigger items_touch after insert or update or delete on public.study_items
  for each row execute function public.touch_study();

-- ---------------------------------------------------------------------
-- 4. Tutoriels vidéo (help desk virtuel)
-- ---------------------------------------------------------------------
create table public.tutorials (
  id           uuid primary key default gen_random_uuid(),
  step         int  not null check (step between 1 and 7),
  source_type  text,             -- null = tutoriel général de l'étape ; sinon ex. 'NAS', 'Serveur physique'
  title        text not null,
  video_url    text,             -- YouTube, Vimeo, Stream (lien embed) ou .mp4
  description  text,
  pitfalls     text,             -- erreurs à éviter (une par ligne)
  position     int not null default 0,
  created_at   timestamptz not null default now()
);

alter table public.tutorials enable row level security;
create policy "tutorials_read"  on public.tutorials for select using (public.is_active_user());
create policy "tutorials_write" on public.tutorials for all using (public.is_admin()) with check (public.is_admin());

insert into public.tutorials (step, title, description, pitfalls) values
(1, 'Identifier le client', 'Renseignez la société, l''interlocuteur et le contexte. Ces informations apparaîtront en tête du rapport.', 'Oublier le nombre de sites
Confondre nombre de collaborateurs et nombre de postes'),
(2, 'Relever le stockage des postes', 'Regroupez les postes par type et saisissez le volume TOTAL de données du groupe (Go ou To). Ex. : 15 fixes = 1,2 To.', 'Saisir la capacité du disque au lieu de l''espace occupé
Compter deux fois les fichiers synchronisés OneDrive : marquez-les « Copie »'),
(3, 'Relever un serveur ou un NAS', 'Depuis l''interface d''administration, relevez la capacité totale et l''espace utilisé de chaque volume.', 'Confondre capacité brute et capacité utile (RAID)
Compter le NAS de sauvegarde comme données métier : marquez-le « Sauvegarde »'),
(4, 'Mesurer la messagerie et le cloud', 'Dans le centre d''administration Microsoft 365 > Rapports > Utilisation, relevez les volumes Exchange, OneDrive et SharePoint.', 'Oublier les archives PST locales
Oublier les boîtes partagées'),
(5, 'Ne pas oublier les sources annexes', 'GED, ERP, bases de données, médias, disques externes : listez tout ce qui contient des données de l''entreprise.', 'Oublier les disques USB et supports externes'),
(6, 'Sauvegardes et croissance', 'Décrivez chaque sauvegarde (volume, rétention, externalisation) puis estimez la croissance avec le client.', 'Accepter « on a une sauvegarde » sans demander si elle est testée et externalisée'),
(7, 'Présenter la synthèse', 'Vérifiez les volumes, ajustez les préconisations puis générez le rapport client et le rapport interne.', 'Présenter une estimation comme une mesure exacte');

-- ---------------------------------------------------------------------
-- 5. Premier administrateur
--    Après avoir créé votre compte (Authentication > Users > Add user),
--    exécutez :  update public.profiles set role = 'admin' where email = 'votre@email.fr';
-- ---------------------------------------------------------------------
