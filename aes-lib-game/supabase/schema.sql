-- AES LIB GAME — schéma Supabase OPTIONNEL (le jeu marche sans).
-- À coller dans Supabase > SQL Editor, puis activer « Anonymous sign-ins »
-- dans Authentication > Providers. Chaque joueur ne voit que ses données.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  pseudo text not null check (char_length(pseudo) between 2 and 20),
  xp integer not null default 0 check (xp >= 0),
  grade text not null default 'Soldat',
  updated_at timestamptz not null default now()
);

create table if not exists public.campaign_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

-- Les photos restent sur le téléphone : on ne garde ici que l'information
-- « photo personnalisée oui/non » pour chaque soldat.
create table if not exists public.soldier_avatars (
  user_id uuid not null references auth.users (id) on delete cascade,
  soldier_id text not null check (soldier_id in ('zongo','sawadogo','ouedraogo','diallo','maiga','zara')),
  has_custom_photo boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, soldier_id)
);

alter table public.profiles enable row level security;
alter table public.campaign_state enable row level security;
alter table public.soldier_avatars enable row level security;

create policy "profil : lecture du sien" on public.profiles for select using ((select auth.uid()) = id);
create policy "profil : création du sien" on public.profiles for insert with check ((select auth.uid()) = id);
create policy "profil : mise à jour du sien" on public.profiles for update using ((select auth.uid()) = id);

create policy "campagne : lecture de la sienne" on public.campaign_state for select using ((select auth.uid()) = user_id);
create policy "campagne : création de la sienne" on public.campaign_state for insert with check ((select auth.uid()) = user_id);
create policy "campagne : mise à jour de la sienne" on public.campaign_state for update using ((select auth.uid()) = user_id);

create policy "avatars : lecture des siens" on public.soldier_avatars for select using ((select auth.uid()) = user_id);
create policy "avatars : création des siens" on public.soldier_avatars for insert with check ((select auth.uid()) = user_id);
create policy "avatars : mise à jour des siens" on public.soldier_avatars for update using ((select auth.uid()) = user_id);
