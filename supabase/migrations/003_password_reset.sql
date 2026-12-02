-- =====================================================================
-- SafeMetric — Réinitialisation du mot de passe
-- Emails des profils toujours en minuscules : la fonction request-password-reset
-- compare l'adresse saisie de façon exacte.
-- À exécuter dans Supabase > SQL Editor APRÈS 002_branding.sql
-- =====================================================================

update public.profiles set email = lower(email) where email <> lower(email);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)));
  return new;
end $$;

create index if not exists profiles_email_idx on public.profiles (email);
