-- Hello my Home — 1/3 : types, tables, index
-- Principe : tout ce qui est sensible (adresse, GPS exact, téléphone, KYC) vit
-- dans des tables séparées, jamais dans une colonne d'une table lisible par le public.

create extension if not exists unaccent with schema extensions;

-- Schéma non exposé par l'API : fonctions internes et compteurs.
create schema if not exists private;

-- ───────────── Types ─────────────
create type public.user_role as enum ('user', 'moderator', 'admin');
create type public.advertiser_type as enum ('owner', 'agency', 'agent');
create type public.property_type as enum ('house', 'apartment', 'studio', 'room', 'furnished_residence', 'shared_flat');
create type public.listing_status as enum ('draft', 'pending_review', 'published', 'rejected', 'suspended_review', 'rented', 'archived');
create type public.utility_kind as enum ('individual', 'shared', 'none');
create type public.road_access as enum ('paved', 'dirt');
create type public.courtyard_kind as enum ('private', 'shared', 'none');
create type public.photo_category as enum ('exterior', 'living_room', 'bedroom', 'kitchen', 'bathroom', 'yard_access', 'meters', 'other');
create type public.onsite_method as enum ('live_video', 'team_visit');
create type public.kyc_status as enum ('pending', 'approved', 'rejected');
create type public.kyc_document as enum ('national_id', 'passport', 'residence_permit', 'driving_license');
create type public.visit_status as enum ('pending', 'confirmed', 'completed', 'cancelled');
create type public.report_reason as enum ('money_before_visit', 'wrong_price', 'does_not_exist', 'stolen_photos', 'fake_identity', 'already_rented', 'other');
create type public.report_status as enum ('open', 'upheld', 'dismissed');

-- ───────────── Normalisation des lieux (recherche sans accents) ─────────────
-- Doit rester identique à normalizePlace() dans src/lib/places.ts.
create function private.norm_place(t text) returns text
language sql immutable parallel safe set search_path = ''
as $$
  select btrim(regexp_replace(lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, ''))),
    '[\s!-/:-@\[-`{-~’‘]+', ' ', 'g'))
$$;

-- ───────────── Réglages & devises ─────────────
create table public.app_settings (
  key text primary key,
  value numeric not null,
  description text not null
);
insert into public.app_settings values
  ('report_suspend_serious', 3, 'Nombre de signalements graves distincts avant suspension automatique'),
  ('report_suspend_total', 5, 'Nombre total de signalements distincts avant suspension automatique'),
  ('visit_fee_max_percent', 10, 'Plafond des frais de visite, en % du loyer mensuel');

create table public.exchange_rates (
  currency text primary key check (currency ~ '^[A-Z]{3}$'),
  per_eur numeric not null check (per_eur > 0),
  updated_at timestamptz not null default now()
);
-- Valeurs de départ indicatives (XOF/XAF : parité fixe). Mises à jour par /api/cron/rates.
insert into public.exchange_rates (currency, per_eur) values
  ('EUR', 1), ('XOF', 655.957), ('XAF', 655.957), ('USD', 1.10), ('CAD', 1.55), ('GBP', 0.86),
  ('CHF', 0.95), ('MAD', 10.8), ('GHS', 13), ('NGN', 1700), ('GNF', 9500);

-- ───────────── Profils ─────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  avatar_path text,
  advertiser_type public.advertiser_type,
  bio text check (char_length(bio) <= 500),
  -- Champs calculés ou réservés : aucun GRANT UPDATE pour les utilisateurs.
  phone_verified boolean not null default false,
  kyc_verified boolean not null default false,
  trust_level smallint not null default 0 check (trust_level between 0 and 2),
  response_rate smallint check (response_rate between 0 and 100),
  rating_avg numeric(2, 1),
  rating_count integer not null default 0,
  role public.user_role not null default 'user',
  is_suspended boolean not null default false,
  created_at timestamptz not null default now(),
  constraint avatar_own_folder check (avatar_path is null or avatar_path like id::text || '/%')
);

-- Téléphones : table à part, jamais lisible par un tiers.
create table public.profile_private (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  contact_phone text check (contact_phone ~ '^\+[1-9][0-9]{7,14}$'),
  whatsapp_phone text check (whatsapp_phone ~ '^\+[1-9][0-9]{7,14}$'),
  verified_phone text
);

create table public.kyc_verifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  document_type public.kyc_document not null,
  document_path text not null,
  ownership_proof_path text,
  status public.kyc_status not null default 'pending',
  review_note text,
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  constraint kyc_own_folder check (
    document_path like user_id::text || '/%'
    and (ownership_proof_path is null or ownership_proof_path like user_id::text || '/%'))
);
create unique index kyc_one_pending on public.kyc_verifications (user_id) where status = 'pending';

-- ───────────── Annonces (partie publique) ─────────────
create table public.listings (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status public.listing_status not null default 'draft',
  title text not null check (char_length(title) between 8 and 120),
  description text not null check (char_length(description) between 20 and 4000),
  property_type public.property_type not null,

  -- Localisation PUBLIQUE uniquement. approx_* est calculé par la base (flou aléatoire).
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  city text not null check (char_length(city) between 2 and 80),
  neighborhood text not null check (char_length(neighborhood) between 2 and 80),
  public_landmark text check (char_length(public_landmark) <= 120),
  city_key text generated always as (private.norm_place(city)) stored,
  neighborhood_key text generated always as (private.norm_place(neighborhood)) stored,
  approx_lat double precision,
  approx_lng double precision,
  approx_radius_m integer not null default 500,

  -- Prix : montants réels, dans la devise de l'annonce.
  currency text not null references public.exchange_rates (currency),
  monthly_rent numeric(14, 2) not null check (monthly_rent > 0),
  deposit numeric(14, 2) not null default 0 check (deposit >= 0),
  advance numeric(14, 2) not null default 0 check (advance >= 0),
  charges numeric(14, 2) not null default 0 check (charges >= 0),
  agency_fee numeric(14, 2) not null default 0 check (agency_fee >= 0),
  visit_fee numeric(14, 2) not null default 0 check (visit_fee >= 0),
  total_move_in numeric(16, 2) generated always as
    (monthly_rent + deposit + advance + charges + agency_fee + visit_fee) stored,
  min_duration_months smallint not null default 1 check (min_duration_months between 1 and 120),

  bedrooms smallint not null default 1 check (bedrooms between 0 and 50),
  living_rooms smallint not null default 0 check (living_rooms between 0 and 20),
  bathrooms smallint not null default 1 check (bathrooms between 0 and 50),
  surface_m2 integer check (surface_m2 between 1 and 100000),
  furnished boolean not null default false,
  water public.utility_kind not null,
  electricity public.utility_kind not null,
  road public.road_access not null,
  courtyard public.courtyard_kind not null,
  nearby text[] not null default '{}' check (nearby <@ array['main_road', 'school', 'market', 'hospital', 'transport']),
  house_rules text check (char_length(house_rules) <= 1000),
  available_from date not null default current_date,

  -- Confiance (réservé au serveur / modérateurs)
  availability_confirmed_at timestamptz not null default now(),
  onsite_verified_at timestamptz,
  onsite_method public.onsite_method,
  has_continuous_video boolean not null default false,
  is_sponsored boolean not null default false,
  rejection_reason text,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index listings_search on public.listings (country_code, city_key, neighborhood_key) where status = 'published';
create index listings_geo on public.listings (approx_lat, approx_lng) where status = 'published';
create index listings_owner on public.listings (owner_id);
create index listings_status on public.listings (status, updated_at);

-- ───────────── Annonces (partie PRIVÉE) ─────────────
create table public.listing_private_details (
  listing_id uuid primary key references public.listings (id) on delete cascade,
  address_line text not null check (char_length(address_line) between 3 and 300),
  door text check (char_length(door) <= 80),
  exact_landmark text check (char_length(exact_landmark) <= 300),
  exact_lat double precision not null check (exact_lat between -90 and 90),
  exact_lng double precision not null check (exact_lng between -180 and 180),
  -- Vidéo de vérification : visible par l'équipe seulement.
  video_path text,
  video_uploaded_at timestamptz
);

create table public.listing_photos (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id) on delete cascade,
  path text not null unique,
  category public.photo_category not null,
  position smallint not null default 0,
  width integer not null,
  height integer not null,
  captured_live boolean not null default false,
  phash bit(64) not null,           -- empreinte visuelle : repère les photos réutilisées
  created_at timestamptz not null default now()
);
create index listing_photos_listing on public.listing_photos (listing_id, position);

-- ───────────── Visites ─────────────
create table public.visit_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  tenant_id uuid not null references public.profiles (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  scheduled_at timestamptz not null,
  note text check (char_length(note) <= 500),
  status public.visit_status not null default 'pending',
  tenant_agreed boolean not null default true,
  owner_agreed boolean not null default false,
  price_snapshot jsonb not null,    -- prix figé au moment de la demande
  responded_at timestamptz,
  confirmed_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (tenant_id <> owner_id)
);
create unique index visit_one_active on public.visit_requests (listing_id, tenant_id) where status in ('pending', 'confirmed');
create index visit_tenant on public.visit_requests (tenant_id, scheduled_at);
create index visit_owner on public.visit_requests (owner_id, scheduled_at);

-- ───────────── Messages : un fil = (annonce, locataire) ─────────────
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings (id),
  tenant_id uuid not null references public.profiles (id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  flagged boolean not null default false,
  contact_masked boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_thread on public.messages (listing_id, tenant_id, created_at);
create index messages_unread on public.messages (recipient_id) where read_at is null;
create index messages_sender on public.messages (sender_id, created_at);

-- ───────────── Avis, signalements, favoris, alertes ─────────────
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  visit_id uuid not null unique references public.visit_requests (id) on delete cascade,
  listing_id uuid not null references public.listings (id),
  reviewer_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reviewee_id uuid not null references public.profiles (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 1000),
  created_at timestamptz not null default now()
);
create index reviews_reviewee on public.reviews (reviewee_id, created_at);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings (id) on delete set null,
  visit_id uuid references public.visit_requests (id) on delete set null,
  reported_user_id uuid references public.profiles (id) on delete set null,
  reporter_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason public.report_reason not null,
  details text check (char_length(details) <= 1000),
  is_serious boolean not null default false,
  status public.report_status not null default 'open',
  resolved_by uuid references public.profiles (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (listing_id, reporter_id)
);
create index reports_open on public.reports (created_at) where status = 'open';

create table public.saved_listings (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

create table public.search_alerts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  country_code text not null check (country_code ~ '^[A-Z]{2}$'),
  city text not null check (char_length(city) between 2 and 80),
  neighborhood text check (char_length(neighborhood) <= 80),
  property_type public.property_type,
  max_rent numeric(14, 2) check (max_rent > 0),
  currency text not null references public.exchange_rates (currency),
  min_bedrooms smallint not null default 0 check (min_bedrooms between 0 and 50),
  city_key text generated always as (private.norm_place(city)) stored,
  neighborhood_key text generated always as (private.norm_place(neighborhood)) stored,
  created_at timestamptz not null default now()
);
create index search_alerts_match on public.search_alerts (country_code, city_key);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null,
  listing_id uuid references public.listings (id) on delete cascade,
  visit_id uuid references public.visit_requests (id) on delete cascade,
  title text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user on public.notifications (user_id, created_at desc);

-- ───────────── Audit & limites de débit ─────────────
create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,                    -- volontairement sans FK : la trace survit au compte
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_created on public.audit_logs (created_at desc);

create table private.rate_limits (
  bucket text not null,
  window_start timestamptz not null,
  hits integer not null default 1,
  primary key (bucket, window_start)
);
