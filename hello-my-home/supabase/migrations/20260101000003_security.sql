-- Hello my Home — 3/3 : droits, RLS, stockage
-- Deux verrous indépendants : GRANT par colonne (quoi) + politiques RLS (quelles lignes).
-- Tout part de zéro : on retire les droits par défaut de Supabase, puis on accorde au cas par cas.

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage on all sequences in schema public to service_role;
-- Journal en ajout seul, même pour la clé serveur.
revoke update, delete, truncate on public.audit_logs from service_role;

-- Fonctions utilisées dans les politiques (le schéma private n'est pas exposé par l'API).
grant usage on schema private to anon, authenticated, service_role;
grant execute on function private.is_staff(), private.is_active_user(), private.my_role(), private.owns_listing(uuid),
  private.listing_is_public(uuid), private.has_relation(uuid), private.can_view_profile(uuid) to anon, authenticated, service_role;
grant execute on function private.norm_place(text) to anon, authenticated, service_role;

-- ───────────── RLS sur 100 % des tables ─────────────
alter table public.app_settings enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_private enable row level security;
alter table public.kyc_verifications enable row level security;
alter table public.listings enable row level security;
alter table public.listing_private_details enable row level security;
alter table public.listing_photos enable row level security;
alter table public.visit_requests enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.reports enable row level security;
alter table public.saved_listings enable row level security;
alter table public.search_alerts enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table private.rate_limits enable row level security;

-- Réglages & taux : lecture libre, écriture serveur.
grant select on public.app_settings, public.exchange_rates to anon, authenticated;
create policy "lecture" on public.app_settings for select using (true);
create policy "lecture" on public.exchange_rates for select using (true);

-- Profils. « role » et « is_suspended » ne sont accordés à personne : on passe par my_account().
grant select (id, display_name, avatar_path, advertiser_type, bio, phone_verified, kyc_verified, trust_level,
  response_rate, rating_avg, rating_count, created_at) on public.profiles to anon, authenticated;
grant update (display_name, avatar_path, advertiser_type, bio) on public.profiles to authenticated;
create policy "profil visible" on public.profiles for select
  using (id = (select auth.uid()) or (select private.is_staff()) or private.can_view_profile(id));
create policy "modifier son profil" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active_user())) with check (id = (select auth.uid()));

grant select on public.profile_private to authenticated;
grant update (contact_phone, whatsapp_phone) on public.profile_private to authenticated;
create policy "ses numéros ou équipe" on public.profile_private for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "modifier ses numéros" on public.profile_private for update to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active_user())) with check (user_id = (select auth.uid()));

-- KYC : le demandeur voit l'état de son dossier ; dépôt par le serveur, décision par review_kyc().
grant select (id, user_id, document_type, status, review_note, reviewed_at, created_at) on public.kyc_verifications to authenticated;
create policy "son dossier ou équipe" on public.kyc_verifications for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

-- Annonces. Pas de GRANT sur status, approx_*, onsite_*, is_sponsored… : impossible à falsifier.
grant select on public.listings to anon, authenticated;
grant insert (title, description, property_type, country_code, city, neighborhood, public_landmark, currency, monthly_rent,
  deposit, advance, charges, agency_fee, visit_fee, min_duration_months, bedrooms, living_rooms, bathrooms, surface_m2,
  furnished, water, electricity, road, courtyard, nearby, house_rules, available_from) on public.listings to authenticated;
grant update (title, description, property_type, country_code, city, neighborhood, public_landmark, currency, monthly_rent,
  deposit, advance, charges, agency_fee, visit_fee, min_duration_months, bedrooms, living_rooms, bathrooms, surface_m2,
  furnished, water, electricity, road, courtyard, nearby, house_rules, available_from) on public.listings to authenticated;
grant delete on public.listings to authenticated;
create policy "publiées, les siennes, ou équipe" on public.listings for select
  using (status = 'published' or owner_id = (select auth.uid()) or (select private.is_staff()) or private.has_relation(id));
create policy "créer" on public.listings for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.is_active_user()));
create policy "modifier les siennes" on public.listings for update to authenticated
  using (owner_id = (select auth.uid()) and status not in ('suspended_review', 'archived') and (select private.is_active_user()))
  with check (owner_id = (select auth.uid()));
-- Une annonce déjà publiée s'archive, elle ne s'efface pas (preuves en cas de litige).
create policy "supprimer un brouillon" on public.listings for delete to authenticated
  using (owner_id = (select auth.uid()) and status in ('draft', 'rejected') and published_at is null);

-- Adresse exacte : propriétaire et équipe. Le locataire passe par reveal_contact().
grant select on public.listing_private_details to authenticated;
grant insert (listing_id, address_line, door, exact_landmark, exact_lat, exact_lng),
      update (address_line, door, exact_landmark, exact_lat, exact_lng) on public.listing_private_details to authenticated;
create policy "annonceur ou équipe" on public.listing_private_details for select to authenticated
  using (private.owns_listing(listing_id) or (select private.is_staff()));
create policy "créer" on public.listing_private_details for insert to authenticated
  with check (private.owns_listing(listing_id) and (select private.is_active_user()));
create policy "modifier" on public.listing_private_details for update to authenticated
  using (private.owns_listing(listing_id) and (select private.is_active_user())
    and exists (select 1 from public.listings l where l.id = listing_id and l.status not in ('suspended_review', 'archived')))
  with check (private.owns_listing(listing_id));

-- Photos : lecture seule. L'écriture passe par le serveur, qui ré-encode l'image (donc sans EXIF/GPS).
grant select (id, listing_id, path, category, position, width, height, captured_live, created_at) on public.listing_photos to anon, authenticated;
create policy "suit la visibilité de l'annonce" on public.listing_photos for select
  using (exists (select 1 from public.listings l where l.id = listing_id));

-- Visites : lecture par les deux parties ; écriture par request_visit() / update_visit().
grant select on public.visit_requests to authenticated;
create policy "les deux parties ou équipe" on public.visit_requests for select to authenticated
  using ((select auth.uid()) in (tenant_id, owner_id) or (select private.is_staff()));

-- Messages : les deux parties. L'équipe ne voit que les messages signalés automatiquement.
grant select on public.messages to authenticated;
grant insert (listing_id, tenant_id, body) on public.messages to authenticated;
create policy "les deux parties" on public.messages for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id) or (flagged and (select private.is_staff())));
create policy "envoyer" on public.messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and (select private.is_active_user()));

-- Avis : publics ; dépôt vérifié par trigger (visite « Effectuée » obligatoire).
grant select (id, listing_id, reviewee_id, rating, comment, created_at) on public.reviews to anon;
grant select (id, visit_id, listing_id, reviewee_id, rating, comment, created_at) on public.reviews to authenticated;
grant insert (visit_id, rating, comment) on public.reviews to authenticated;
create policy "lecture" on public.reviews for select using (true);
create policy "après visite effectuée" on public.reviews for insert to authenticated
  with check (reviewer_id = (select auth.uid()) and (select private.is_active_user()));

-- Signalements : l'annonceur visé ne voit jamais qui l'a signalé.
grant select on public.reports to authenticated;
grant insert (listing_id, visit_id, reason, details) on public.reports to authenticated;
create policy "ses signalements ou équipe" on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select private.is_staff()));
create policy "signaler" on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and (select private.is_active_user())
    and (visit_id is null or exists (select 1 from public.visit_requests v where v.id = visit_id and v.listing_id = reports.listing_id)));

grant select, delete on public.saved_listings to authenticated;
grant insert (listing_id) on public.saved_listings to authenticated;
create policy "lire" on public.saved_listings for select to authenticated using (user_id = (select auth.uid()));
create policy "ajouter" on public.saved_listings for insert to authenticated
  with check (user_id = (select auth.uid()) and private.listing_is_public(listing_id));
create policy "retirer" on public.saved_listings for delete to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.search_alerts to authenticated;
grant insert (country_code, city, neighborhood, property_type, max_rent, currency, min_bedrooms) on public.search_alerts to authenticated;
create policy "lire" on public.search_alerts for select to authenticated using (user_id = (select auth.uid()));
create policy "ajouter" on public.search_alerts for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.is_active_user()));
create policy "retirer" on public.search_alerts for delete to authenticated using (user_id = (select auth.uid()));

grant select, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
create policy "lire" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "marquer lue" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "retirer" on public.notifications for delete to authenticated using (user_id = (select auth.uid()));

grant select on public.audit_logs to authenticated;
create policy "équipe" on public.audit_logs for select to authenticated using ((select private.is_staff()));

-- ───────────── Fonctions appelables ─────────────
grant execute on function public.place_suggestions(text) to anon, authenticated;
grant execute on function public.my_account(), public.submit_listing(uuid), public.confirm_availability(uuid),
  public.set_listing_state(uuid, public.listing_status), public.request_visit(uuid, timestamptz, text),
  public.update_visit(uuid, text, timestamptz), public.reveal_contact(uuid), public.mark_thread_read(uuid, uuid), public.my_threads(),
  public.review_listing(uuid, boolean, text), public.verify_listing_onsite(uuid, public.onsite_method),
  public.review_kyc(uuid, boolean, text), public.resolve_report(uuid, boolean), public.set_user_suspended(uuid, boolean),
  public.verify_phone_manually(uuid), public.listing_risk_signals(uuid), public.log_document_access(text, uuid)
  to authenticated;
grant execute on all functions in schema public to service_role;

-- ───────────── Stockage ─────────────
-- Aucune politique d'écriture sur storage.objects : seuls le serveur et les URL d'envoi signées écrivent.
-- C'est ce qui garantit que chaque photo publique est passée par le nettoyage EXIF.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('listing-photos', 'listing-photos', true, 5242880, array['image/webp']),
  ('avatars', 'avatars', true, 2097152, array['image/webp']),
  ('kyc-documents', 'kyc-documents', false, 5242880, array['image/webp', 'application/pdf']),
  ('listing-videos', 'listing-videos', false, 52428800, array['video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
