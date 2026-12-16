-- DB Drama Studio : schéma initial
-- Tables, Row Level Security (chaque utilisateur ne voit que ses données)
-- et stockage des images / vidéos.

-- ───────────────────────── Utilitaires ─────────────────────────

create or replace function public.maj_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ───────────────────────── Profils ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nom text,
  created_at timestamptz not null default now()
);

-- Réglages de l'utilisateur (fournisseurs, modèles, validation, prix unitaires)
create table public.user_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  text_provider text not null default 'anthropic'
    check (text_provider in ('anthropic', 'gemini', 'openai')),
  text_model text,
  image_provider text not null default 'gemini'
    check (image_provider in ('gemini')),
  image_model text,
  video_provider text not null default 'gemini'
    check (video_provider in ('gemini', 'flow')),
  video_model text,
  validation_auto boolean not null default false,
  ne_plus_demander boolean not null default false,
  budget_max numeric(10, 2),
  -- prix unitaires en dollars, modifiables : { "image": 0.04, "video": 0.5, ... }
  prix jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create trigger user_settings_updated_at
  before update on public.user_settings
  for each row execute function public.maj_updated_at();

-- Création automatique du profil et des réglages à la première connexion
create or replace function public.creer_profil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, nom)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name')
  )
  on conflict (id) do nothing;

  insert into public.user_settings (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.creer_profil();

revoke execute on function public.creer_profil() from public, anon, authenticated;

-- ───────────────────────── Clés API (chiffrées) ─────────────────────────
-- encrypted_key est chiffrée côté serveur (AES-256-GCM, clé ENCRYPTION_KEY).
-- Le navigateur n'a pas le droit de lire la colonne encrypted_key :
-- seul le serveur (clé secrète Supabase) la lit pour appeler les IA.

create table public.provider_keys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  provider text not null check (provider in ('anthropic', 'gemini', 'openai')),
  encrypted_key text not null,
  key_hint text not null, -- 4 derniers caractères, pour l'affichage « ••••a1b2 »
  model text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider)
);

create trigger provider_keys_updated_at
  before update on public.provider_keys
  for each row execute function public.maj_updated_at();

-- ───────────────────────── Projets ─────────────────────────

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  titre text,
  univers text not null check (univers in ('coreen', 'africain', 'fruits')),
  pays text,
  style text check (style in ('realiste', '3d')),
  langue text not null check (langue in ('fr', 'en', 'hi')),
  duree_sec integer not null check (duree_sec between 8 and 120),
  nb_scenes integer not null check (nb_scenes between 1 and 30),
  -- étape en cours : 0 à 8
  etape integer not null default 0 check (etape between 0 and 8),
  statut text not null default 'en_cours'
    check (statut in ('en_cours', 'termine', 'archive')),
  validation_auto boolean not null default false,
  ne_plus_demander boolean not null default false,
  budget_max numeric(10, 2),
  miniature_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index projects_user_id_idx on public.projects (user_id, updated_at desc);

create trigger projects_updated_at
  before update on public.projects
  for each row execute function public.maj_updated_at();

-- Vrai si le projet appartient à l'utilisateur connecté (utilisé par les règles RLS)
create or replace function public.mon_projet(pid uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.projects p
    where p.id = pid and p.user_id = (select auth.uid())
  );
$$;

-- ───────────────────────── Phases (0 à 5, et 8 = pack SEO) ─────────────────────────

create table public.phases (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  numero integer not null check (numero between 0 and 8),
  contenu_texte text,
  contenu_json jsonb,
  statut text not null default 'brouillon'
    check (statut in ('brouillon', 'valide', 'a_revoir')),
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, numero)
);

create trigger phases_updated_at
  before update on public.phases
  for each row execute function public.maj_updated_at();

-- ───────────────────────── Personnages (Character Sheets) ─────────────────────────

create table public.characters (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  numero_sheet integer not null check (numero_sheet >= 1),
  nom text not null,
  tenue text,
  prompt text not null,
  image_path text,
  statut text not null default 'brouillon'
    check (statut in ('brouillon', 'en_cours', 'genere', 'valide', 'erreur')),
  erreur text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, numero_sheet)
);

create trigger characters_updated_at
  before update on public.characters
  for each row execute function public.maj_updated_at();

-- ───────────────────────── Scènes (vidéos) ─────────────────────────

create table public.scenes (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  numero integer not null check (numero >= 1),
  prompt_video text,
  sheets integer[] not null default '{}',
  video_path text,
  statut text not null default 'brouillon'
    check (statut in ('brouillon', 'en_file', 'en_cours', 'termine', 'valide', 'erreur', 'manuel')),
  erreur text,
  -- file d'attente : nombre d'essais, opération en cours chez le fournisseur, prochaine vérification
  tentatives integer not null default 0,
  operation_id text,
  prochaine_verif timestamptz,
  progression integer not null default 0 check (progression between 0 and 100),
  lance_le timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, numero)
);

create index scenes_file_idx on public.scenes (statut, prochaine_verif)
  where statut in ('en_file', 'en_cours');

create trigger scenes_updated_at
  before update on public.scenes
  for each row execute function public.maj_updated_at();

-- ───────────────────────── Journal de consommation ─────────────────────────

create table public.usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid references public.projects (id) on delete set null,
  provider text not null,
  type text not null check (type in ('texte', 'image', 'video')),
  modele text,
  nb integer not null default 1,
  cout_estime numeric(10, 4) not null default 0,
  details jsonb,
  created_at timestamptz not null default now()
);

create index usage_log_project_idx on public.usage_log (project_id, created_at desc);
create index usage_log_user_idx on public.usage_log (user_id, created_at desc);

-- ───────────────────────── Row Level Security ─────────────────────────

alter table public.profiles enable row level security;
alter table public.user_settings enable row level security;
alter table public.provider_keys enable row level security;
alter table public.projects enable row level security;
alter table public.phases enable row level security;
alter table public.characters enable row level security;
alter table public.scenes enable row level security;
alter table public.usage_log enable row level security;

-- profils : lecture et modification de son propre profil
create policy "profil lisible par son propriétaire" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "profil modifiable par son propriétaire" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- réglages
create policy "réglages lisibles" on public.user_settings
  for select to authenticated using (user_id = (select auth.uid()));
create policy "réglages créés" on public.user_settings
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "réglages modifiés" on public.user_settings
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- clés API : le navigateur peut voir qu'une clé existe (fournisseur, 4 derniers caractères)
-- mais jamais la colonne chiffrée (voir les droits par colonne plus bas)
create policy "clés lisibles" on public.provider_keys
  for select to authenticated using (user_id = (select auth.uid()));
create policy "clés supprimables" on public.provider_keys
  for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.provider_keys from anon, authenticated;
grant select (id, user_id, provider, key_hint, model, created_at, updated_at)
  on public.provider_keys to authenticated;
grant delete on public.provider_keys to authenticated;

-- projets
create policy "projets lisibles" on public.projects
  for select to authenticated using (user_id = (select auth.uid()));
create policy "projets créés" on public.projects
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "projets modifiés" on public.projects
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "projets supprimés" on public.projects
  for delete to authenticated using (user_id = (select auth.uid()));

-- tables liées à un projet : accès si le projet est à moi
create policy "phases du projet" on public.phases
  for all to authenticated
  using (public.mon_projet(project_id)) with check (public.mon_projet(project_id));
create policy "personnages du projet" on public.characters
  for all to authenticated
  using (public.mon_projet(project_id)) with check (public.mon_projet(project_id));
create policy "scènes du projet" on public.scenes
  for all to authenticated
  using (public.mon_projet(project_id)) with check (public.mon_projet(project_id));

-- journal : lecture seule pour l'utilisateur (les écritures viennent du serveur)
create policy "journal lisible" on public.usage_log
  for select to authenticated using (user_id = (select auth.uid()));

revoke insert, update, delete on public.usage_log from anon, authenticated;

-- personne d'anonyme n'accède à rien
revoke all on public.profiles, public.user_settings, public.projects, public.phases,
  public.characters, public.scenes, public.usage_log from anon;

-- ───────────────────────── Stockage (images et vidéos) ─────────────────────────
-- Un seul bucket privé « medias ». Chemins : {user_id}/{project_id}/...
--   personnages/sheet_01.png, clips/scene_01.mp4, miniature.png

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'medias',
  'medias',
  false,
  52428800, -- 50 Mo (limite de l'offre gratuite)
  array['image/png', 'image/jpeg', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime']
)
on conflict (id) do nothing;

create policy "medias : lecture de mes fichiers" on storage.objects
  for select to authenticated
  using (bucket_id = 'medias' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "medias : ajout dans mon dossier" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'medias' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "medias : remplacement de mes fichiers" on storage.objects
  for update to authenticated
  using (bucket_id = 'medias' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'medias' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "medias : suppression de mes fichiers" on storage.objects
  for delete to authenticated
  using (bucket_id = 'medias' and (storage.foldername(name))[1] = (select auth.uid())::text);
