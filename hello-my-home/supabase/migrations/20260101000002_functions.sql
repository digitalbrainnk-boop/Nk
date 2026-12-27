-- Hello my Home — 2/3 : règles métier (triggers + fonctions appelables)
-- Toutes les fonctions SECURITY DEFINER ont un search_path vide (anti-détournement).

-- ═════════════ Outils internes ═════════════
create function private.my_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid()) and not is_suspended
$$;
create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('moderator', 'admin'), false)
$$;
create function private.is_active_user() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and not is_suspended)
$$;
create function private.owns_listing(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings where id = p_listing and owner_id = (select auth.uid()))
$$;
create function private.listing_is_public(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings where id = p_listing and status = 'published')
$$;
-- Un locataire garde accès à la fiche d'un logement qu'il a demandé à visiter, même louée ou suspendue.
create function private.has_relation(p_listing uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.visit_requests where listing_id = p_listing and tenant_id = (select auth.uid()))
      or exists (select 1 from public.messages where listing_id = p_listing and tenant_id = (select auth.uid()))
$$;
-- Un profil n'est visible que s'il a une annonce publiée, un avis publié, ou un échange avec moi.
create function private.can_view_profile(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.listings where owner_id = p_user and status = 'published')
      or exists (select 1 from public.visit_requests v
                 where (v.tenant_id = p_user and v.owner_id = (select auth.uid()))
                    or (v.owner_id = p_user and v.tenant_id = (select auth.uid())))
      or exists (select 1 from public.messages m
                 where (m.sender_id = p_user and m.recipient_id = (select auth.uid()))
                    or (m.recipient_id = p_user and m.sender_id = (select auth.uid())))
$$;

create function private.setting(p_key text) returns numeric
language sql stable security definer set search_path = '' as $$
  select value from public.app_settings where key = p_key
$$;
create function private.audit(p_action text, p_type text, p_id text, p_meta jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values ((select auth.uid()), p_action, p_type, p_id, coalesce(p_meta, '{}'))
$$;
create function private.notify(p_user uuid, p_kind text, p_listing uuid, p_visit uuid, p_title text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, kind, listing_id, visit_id, title)
  values (p_user, p_kind, p_listing, p_visit, p_title)
$$;

-- Compteur à fenêtre fixe, partagé entre toutes les instances serverless.
create function private.hit(p_bucket text, p_max integer, p_seconds integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  w timestamptz := to_timestamp(floor(extract(epoch from now()) / p_seconds) * p_seconds);
  n integer;
begin
  insert into private.rate_limits as r (bucket, window_start) values (p_bucket, w)
  on conflict (bucket, window_start) do update set hits = r.hits + 1
  returning hits into n;
  if random() < 0.01 then
    delete from private.rate_limits where window_start < now() - interval '2 days';
  end if;
  return n <= p_max;
end $$;
create function private.enforce_limit(p_action text, p_max integer, p_seconds integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and not private.hit(p_action || ':' || auth.uid(), p_max, p_seconds) then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;
end $$;
create function private.require_active() returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active_user() then raise exception 'NOT_ALLOWED'; end if;
  return auth.uid();
end $$;
create function private.require_staff() returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'NOT_ALLOWED'; end if;
  return auth.uid();
end $$;

-- ═════════════ Comptes & niveaux de confiance ═════════════
create function private.on_auth_user_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80))
  on conflict (id) do nothing;
  insert into public.profile_private (user_id) values (new.id) on conflict (user_id) do nothing;
  if new.phone_confirmed_at is not null and coalesce(new.phone, '') <> '' then
    update public.profile_private
       set verified_phone = '+' || ltrim(new.phone, '+'),
           contact_phone = coalesce(contact_phone, '+' || ltrim(new.phone, '+'))
     where user_id = new.id;
  end if;
  return new;
end $$;
create trigger on_auth_user_change after insert or update of phone, phone_confirmed_at on auth.users
  for each row execute function private.on_auth_user_change();

-- Changer de numéro fait perdre le badge « téléphone vérifié ».
create function private.on_profile_private_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles
     set phone_verified = coalesce(new.contact_phone = new.verified_phone, false)
   where id = new.user_id;
  return null;
end $$;
create trigger on_profile_private_change after insert or update on public.profile_private
  for each row execute function private.on_profile_private_change();

create function private.before_profile_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Un nom contrôlé par KYC ne peut plus être changé (usurpation d'identité).
  if tg_op = 'UPDATE' and old.kyc_verified and new.kyc_verified and new.display_name <> old.display_name then
    raise exception 'NAME_LOCKED';
  end if;
  new.trust_level := case
    when new.kyc_verified then 2
    when new.phone_verified and new.avatar_path is not null then 1
    else 0 end;
  return new;
end $$;
create trigger before_profile_change before insert or update on public.profiles
  for each row execute function private.before_profile_change();

create function private.before_kyc_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.enforce_limit('kyc', 5, 86400);
  return new;
end $$;
create trigger before_kyc_insert before insert on public.kyc_verifications
  for each row execute function private.before_kyc_insert();
create function private.after_kyc_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform private.audit('kyc.submitted', 'kyc', new.id::text);
  return null;
end $$;
create trigger after_kyc_insert after insert on public.kyc_verifications
  for each row execute function private.after_kyc_insert();

-- ═════════════ Localisation : flou ±500 m ═════════════
-- Décalage aléatoire de 150 à 450 m. Il est tiré au sort et stocké, PAS dérivé de l'id :
-- un décalage calculable depuis des données publiques pourrait être inversé.
create function private.blur_location() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  dist double precision := sqrt(random() * (450 ^ 2 - 150 ^ 2) + 150 ^ 2);
  angle double precision := random() * 2 * pi();
  dlat double precision := dist * cos(angle) / 111320;
  dlng double precision := dist * sin(angle) / (111320 * greatest(cos(radians(new.exact_lat)), 0.01));
begin
  -- Pas de nouveau tirage si le point n'a pas bougé : des tirages répétés révéleraient le centre.
  if tg_op = 'UPDATE' and new.exact_lat = old.exact_lat and new.exact_lng = old.exact_lng then
    return null;
  end if;
  update public.listings set approx_lat = round((new.exact_lat + dlat)::numeric, 5),
                             approx_lng = round((new.exact_lng + dlng)::numeric, 5)
   where id = new.listing_id;
  return null;
end $$;
create trigger blur_location after insert or update on public.listing_private_details
  for each row execute function private.blur_location();

-- ═════════════ Annonces ═════════════
create function private.before_listing_write() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.enforce_limit('listing', 10, 86400);
  end if;
  if new.visit_fee > new.monthly_rent * private.setting('visit_fee_max_percent') / 100 then
    raise exception 'VISIT_FEE_TOO_HIGH';
  end if;
  if tg_op = 'UPDATE' then
    new.updated_at := now();
    -- Appât puis changement : toute modification de fond repasse en modération.
    if old.status = 'published' and new.status = 'published' and
       (new.title, new.description, new.property_type, new.country_code, new.city, new.neighborhood, new.public_landmark,
        new.approx_lat, new.approx_lng, new.currency, new.monthly_rent, new.deposit, new.advance, new.charges,
        new.agency_fee, new.visit_fee, new.bedrooms, new.water, new.electricity, new.house_rules)
       is distinct from
       (old.title, old.description, old.property_type, old.country_code, old.city, old.neighborhood, old.public_landmark,
        old.approx_lat, old.approx_lng, old.currency, old.monthly_rent, old.deposit, old.advance, old.charges,
        old.agency_fee, old.visit_fee, old.bedrooms, old.water, old.electricity, old.house_rules) then
      new.status := 'pending_review';
    end if;
    -- Un logement déplacé n'est plus « vérifié sur place ».
    if (new.approx_lat, new.approx_lng) is distinct from (old.approx_lat, old.approx_lng) then
      new.onsite_verified_at := null; new.onsite_method := null; new.has_continuous_video := false;
    end if;
  end if;
  return new;
end $$;
create trigger before_listing_write before insert or update on public.listings
  for each row execute function private.before_listing_write();

create function private.after_listing_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform private.audit('listing.deleted', 'listing', old.id::text,
      jsonb_build_object('title', old.title, 'owner_id', old.owner_id, 'status', old.status));
    return null;
  end if;
  if new.status is distinct from old.status then
    perform private.audit('listing.status_changed', 'listing', new.id::text,
      jsonb_build_object('from', old.status, 'to', new.status, 'reason', new.rejection_reason));
    if new.status in ('published', 'rejected', 'suspended_review') then
      perform private.notify(new.owner_id, 'listing_' || new.status, new.id, null, new.title);
    end if;
    -- Alertes quartier : première publication seulement (pas à chaque correction).
    if new.status = 'published' and old.published_at is null then
      insert into public.notifications (user_id, kind, listing_id, title)
      select distinct a.user_id, 'alert_match', new.id, new.title
        from public.search_alerts a
        join public.exchange_rates ra on ra.currency = a.currency
        join public.exchange_rates rl on rl.currency = new.currency
       where a.user_id <> new.owner_id
         and a.country_code = new.country_code and a.city_key = new.city_key
         and (a.neighborhood_key = '' or new.neighborhood_key like '%' || a.neighborhood_key || '%')
         and (a.property_type is null or a.property_type = new.property_type)
         and new.bedrooms >= a.min_bedrooms
         and (a.max_rent is null or new.monthly_rent / rl.per_eur <= a.max_rent / ra.per_eur);
    end if;
  end if;
  return null;
end $$;
create trigger after_listing_change after update or delete on public.listings
  for each row execute function private.after_listing_change();

create function private.after_photo_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.listings set status = 'pending_review'
   where id = coalesce(new.listing_id, old.listing_id) and status = 'published';
  return null;
end $$;
create trigger after_photo_change after insert or delete on public.listing_photos
  for each row execute function private.after_photo_change();

create function public.submit_listing(p_listing uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active();
begin
  if not exists (select 1 from public.listings where id = p_listing and owner_id = me and status in ('draft', 'rejected')) then
    raise exception 'NOT_ALLOWED';
  end if;
  if not exists (select 1 from public.listing_private_details where listing_id = p_listing) then
    raise exception 'ADDRESS_REQUIRED';
  end if;
  if (select count(distinct category) from public.listing_photos where listing_id = p_listing and category <> 'other') < 4 then
    raise exception 'PHOTOS_REQUIRED';
  end if;
  if not exists (select 1 from public.profiles p join public.profile_private pp on pp.user_id = p.id
                 where p.id = me and p.avatar_path is not null and p.advertiser_type is not null
                   and p.display_name <> '' and pp.contact_phone is not null) then
    raise exception 'IDENTITY_REQUIRED';
  end if;
  update public.listings set status = 'pending_review', rejection_reason = null, availability_confirmed_at = now()
   where id = p_listing;
end $$;

create function public.confirm_availability(p_listing uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.listings set availability_confirmed_at = now()
   where id = p_listing and owner_id = private.require_active() and status = 'published';
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

-- L'annonceur retire son annonce (louée ou archivée). La remettre en ligne repasse en modération.
create function public.set_listing_state(p_listing uuid, p_state public.listing_status) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); cur public.listing_status;
begin
  select status into cur from public.listings where id = p_listing and owner_id = me for update;
  if cur is null then raise exception 'NOT_ALLOWED'; end if;
  if (p_state in ('rented', 'archived') and cur in ('published', 'pending_review', 'rented'))
     or (p_state = 'pending_review' and cur in ('rented', 'archived')) then
    update public.listings set status = p_state, availability_confirmed_at = now() where id = p_listing;
  else
    raise exception 'NOT_ALLOWED';
  end if;
end $$;

-- ═════════════ Visites ═════════════
create function private.refresh_response_rate(p_owner uuid) returns void
language sql security definer set search_path = '' as $$
  update public.profiles set response_rate = (
    select round(100.0 * count(*) filter (where responded_at is not null) / nullif(count(*), 0))
      from public.visit_requests
     where owner_id = p_owner and (responded_at is not null or created_at < now() - interval '24 hours')
       and not (responded_at is null and cancelled_by = tenant_id))
  where id = p_owner
$$;

create function public.request_visit(p_listing uuid, p_at timestamptz, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); l public.listings; vid uuid;
begin
  select * into l from public.listings where id = p_listing and status = 'published';
  if l.id is null or l.owner_id = me then raise exception 'NOT_ALLOWED'; end if;
  if p_at < now() + interval '1 hour' or p_at > now() + interval '90 days' then raise exception 'BAD_DATE'; end if;
  perform private.enforce_limit('visit', 10, 86400);
  insert into public.visit_requests (listing_id, tenant_id, owner_id, scheduled_at, note, price_snapshot)
  values (l.id, me, l.owner_id, p_at, left(p_note, 500), jsonb_build_object(
    'title', l.title, 'city', l.city, 'neighborhood', l.neighborhood, 'currency', l.currency,
    'monthly_rent', l.monthly_rent, 'deposit', l.deposit, 'advance', l.advance, 'charges', l.charges,
    'agency_fee', l.agency_fee, 'visit_fee', l.visit_fee, 'total_move_in', l.total_move_in))
  returning id into vid;
  perform private.notify(l.owner_id, 'visit_requested', l.id, vid, l.title);
  return vid;
exception when unique_violation then
  raise exception 'VISIT_EXISTS';
end $$;

-- action : confirm | propose (nouvelle date) | cancel | complete
create function public.update_visit(p_visit uuid, p_action text, p_at timestamptz default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); v public.visit_requests; is_owner boolean; other uuid;
begin
  select * into v from public.visit_requests where id = p_visit and me in (tenant_id, owner_id) for update;
  if v.id is null then raise exception 'NOT_ALLOWED'; end if;
  is_owner := v.owner_id = me;
  other := case when is_owner then v.tenant_id else v.owner_id end;

  if p_action = 'confirm' and v.status = 'pending' then
    if v.scheduled_at < now() then raise exception 'BAD_DATE'; end if;
    -- Une annonce suspendue entre-temps ne doit pas déverrouiller de rendez-vous.
    if not private.listing_is_public(v.listing_id) then raise exception 'LISTING_UNAVAILABLE'; end if;
    v.owner_agreed := v.owner_agreed or is_owner;
    v.tenant_agreed := v.tenant_agreed or not is_owner;
    if v.owner_agreed and v.tenant_agreed then
      v.status := 'confirmed'; v.confirmed_at := now();
    end if;
  elsif p_action = 'propose' and v.status in ('pending', 'confirmed') then
    if p_at is null or p_at < now() + interval '1 hour' or p_at > now() + interval '90 days' then raise exception 'BAD_DATE'; end if;
    perform private.enforce_limit('visit_propose', 20, 86400);
    v.scheduled_at := p_at; v.status := 'pending'; v.confirmed_at := null;
    v.owner_agreed := is_owner; v.tenant_agreed := not is_owner;
  elsif p_action = 'cancel' and v.status in ('pending', 'confirmed') then
    v.status := 'cancelled'; v.cancelled_at := now(); v.cancelled_by := me;
  elsif p_action = 'complete' and v.status = 'confirmed' then
    if v.scheduled_at > now() then raise exception 'VISIT_NOT_YET'; end if;
    v.status := 'completed'; v.completed_at := now();
  else
    raise exception 'NOT_ALLOWED';
  end if;

  if is_owner and v.responded_at is null then v.responded_at := now(); end if;
  update public.visit_requests set status = v.status, scheduled_at = v.scheduled_at, owner_agreed = v.owner_agreed,
    tenant_agreed = v.tenant_agreed, confirmed_at = v.confirmed_at, completed_at = v.completed_at,
    cancelled_at = v.cancelled_at, cancelled_by = v.cancelled_by, responded_at = v.responded_at
   where id = v.id;
  perform private.audit('visit.' || p_action, 'visit', v.id::text);
  perform private.notify(other, case p_action when 'propose' then 'visit_proposed' when 'cancel' then 'visit_cancelled'
    when 'complete' then 'visit_completed' else 'visit_confirmed' end, v.listing_id, v.id, v.price_snapshot ->> 'title');
  perform private.refresh_response_rate(v.owner_id);
end $$;

-- SEUL chemin vers l'adresse exacte et le téléphone : visite confirmée, journalisé, limité.
create function public.reveal_contact(p_visit uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_active(); v public.visit_requests; d public.listing_private_details; c public.profile_private; other uuid;
begin
  select * into v from public.visit_requests where id = p_visit and me in (tenant_id, owner_id);
  if v.id is null or v.status not in ('confirmed', 'completed') or not (v.owner_agreed and v.tenant_agreed) then
    raise exception 'VISIT_NOT_CONFIRMED';
  end if;
  if exists (select 1 from public.listings where id = v.listing_id and status = 'suspended_review') then
    raise exception 'LISTING_UNAVAILABLE';
  end if;
  perform private.enforce_limit('reveal', 20, 86400);
  other := case when me = v.owner_id then v.tenant_id else v.owner_id end;
  select * into d from public.listing_private_details where listing_id = v.listing_id;
  select * into c from public.profile_private where user_id = other;
  perform private.audit('contact.revealed', 'visit', v.id::text, jsonb_build_object('listing_id', v.listing_id, 'revealed_user', other));
  return jsonb_build_object('phone', c.contact_phone, 'whatsapp', c.whatsapp_phone, 'address', d.address_line,
    'door', d.door, 'landmark', d.exact_landmark, 'lat', d.exact_lat, 'lng', d.exact_lng);
end $$;

-- ═════════════ Messages ═════════════
-- Demande d'argent. Miroir côté client : src/lib/scam.ts (avertissement avant envoi).
create function private.looks_like_payment_request(t text) returns boolean
language sql immutable set search_path = '' as $$
  select private.norm_place(t) ~ any (array[
    '\m(orange|moov|mobile|airtel|mtn|coris) money\M', '\m(wave|western union|moneygram|paypal|bitcoin|crypto|mandat cash|pcs|transcash|neosurf)\M',
    '\m(envoie|envoies|envoyer|envoyez|verse|verser|versez|paye|payer|payez|transfere|transferer|transferez|depose|deposer|deposez|regler|reglez|avance|avancer|avancez)\M.{0,60}\m(argent|caution|avance|acompte|fcfa|cfa|xof|euros?|dollars?|usd|frais|loyer|sous|somme|montant|reservation)\M',
    '\m(send|pay|transfer|wire|deposit)\M.{0,60}\m(money|deposit|advance|fees?|euros?|dollars?|usd|cfa|rent|amount|reservation)\M',
    '\m(caution|avance|acompte|frais|deposit|fee)\M.{0,40}\m(avant|before)\M.{0,20}\m(visite|visiter|visit|viewing)\M'])
$$;

create function private.before_message_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid; pub boolean; confirmed boolean; masked text;
begin
  select owner_id, status = 'published' into owner, pub from public.listings where id = new.listing_id;
  if owner is null or new.tenant_id = owner then raise exception 'NOT_ALLOWED'; end if;
  -- Un annonceur répond ; il ne démarche pas. Un fil existant reste ouvert même si l'annonce n'est plus en ligne.
  if not exists (select 1 from public.messages where listing_id = new.listing_id and tenant_id = new.tenant_id)
     and not exists (select 1 from public.visit_requests where listing_id = new.listing_id and tenant_id = new.tenant_id)
     and not (new.sender_id = new.tenant_id and pub) then
    raise exception 'NOT_ALLOWED';
  end if;
  if new.sender_id = new.tenant_id then new.recipient_id := owner;
  elsif new.sender_id = owner then new.recipient_id := new.tenant_id;
  else raise exception 'NOT_ALLOWED'; end if;
  perform private.enforce_limit('message', 20, 60);
  perform private.enforce_limit('message_day', 300, 86400);

  new.read_at := null;
  new.created_at := now();
  new.flagged := private.looks_like_payment_request(new.body);
  -- Numéros masqués tant qu'aucune visite n'est confirmée (8 chiffres et plus, hors montants).
  select exists (select 1 from public.visit_requests where listing_id = new.listing_id and tenant_id = new.tenant_id
                 and status in ('confirmed', 'completed')) into confirmed;
  if not confirmed then
    masked := regexp_replace(new.body, '\+?[0-9](?:[\s.()-]{0,2}[0-9]){7,14}(?![\s.]*[0-9])(?!\s*(?:f\M|fcfa|cfa|xof|xaf|eur|€|\$|usd))', '••••••••', 'gi');
    new.contact_masked := masked <> new.body;
    new.body := masked;
  else
    new.contact_masked := false;
  end if;
  return new;
end $$;
create trigger before_message_insert before insert on public.messages
  for each row execute function private.before_message_insert();

create function private.after_message_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.flagged then
    perform private.audit('message.flagged', 'message', new.id::text,
      jsonb_build_object('listing_id', new.listing_id, 'sender_id', new.sender_id));
  end if;
  return null;
end $$;
create trigger after_message_insert after insert on public.messages
  for each row execute function private.after_message_insert();

create function public.mark_thread_read(p_listing uuid, p_tenant uuid) returns void
language sql security definer set search_path = '' as $$
  update public.messages set read_at = now()
   where listing_id = p_listing and tenant_id = p_tenant and recipient_id = (select auth.uid()) and read_at is null
$$;

-- Liste des conversations : dernier message + non-lus. Droits de l'appelant (RLS active).
create function public.my_threads() returns table
  (listing_id uuid, tenant_id uuid, owner_id uuid, title text, last_body text, last_at timestamptz, unread bigint, flagged boolean)
language sql stable set search_path = '' as $$
  select * from (
    select distinct on (m.listing_id, m.tenant_id) m.listing_id, m.tenant_id, l.owner_id, l.title, m.body, m.created_at,
      count(*) filter (where m.recipient_id = (select auth.uid()) and m.read_at is null) over w,
      bool_or(m.flagged and m.recipient_id = (select auth.uid())) over w
    from public.messages m join public.listings l on l.id = m.listing_id
    where (select auth.uid()) in (m.sender_id, m.recipient_id)
    window w as (partition by m.listing_id, m.tenant_id)
    order by m.listing_id, m.tenant_id, m.created_at desc
  ) t order by 6 desc limit 200
$$;

-- ═════════════ Avis ═════════════
create function private.before_review_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v public.visit_requests;
begin
  select * into v from public.visit_requests where id = new.visit_id;
  if v.id is null or v.status <> 'completed' or v.tenant_id <> new.reviewer_id then
    raise exception 'VISIT_NOT_COMPLETED';
  end if;
  new.listing_id := v.listing_id;
  new.reviewee_id := v.owner_id;
  new.created_at := now();
  return new;
end $$;
create trigger before_review_insert before insert on public.reviews
  for each row execute function private.before_review_insert();

create function private.after_review_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare who uuid := coalesce(new.reviewee_id, old.reviewee_id);
begin
  update public.profiles p set rating_avg = s.a, rating_count = s.n
    from (select round(avg(rating), 1) a, count(*) n from public.reviews where reviewee_id = who) s
   where p.id = who;
  return null;
end $$;
create trigger after_review_change after insert or delete on public.reviews
  for each row execute function private.after_review_change();

-- ═════════════ Signalements : suspension automatique ═════════════
create function private.before_report_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare owner uuid;
begin
  select owner_id into owner from public.listings where id = new.listing_id;
  if owner is null or owner = new.reporter_id then raise exception 'NOT_ALLOWED'; end if;
  perform private.enforce_limit('report', 10, 86400);
  new.reported_user_id := owner;
  new.is_serious := new.reason in ('money_before_visit', 'does_not_exist', 'stolen_photos', 'fake_identity');
  new.status := 'open';
  new.created_at := now();
  return new;
end $$;
create trigger before_report_insert before insert on public.reports
  for each row execute function private.before_report_insert();

create function private.after_report_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
declare serious integer; total integer;
begin
  perform private.audit('report.created', 'report', new.id::text,
    jsonb_build_object('listing_id', new.listing_id, 'reason', new.reason));
  -- Verrou : deux signalements simultanés ne doivent pas se rater l'un l'autre.
  perform 1 from public.listings where id = new.listing_id for update;
  select count(distinct reporter_id) filter (where is_serious), count(distinct reporter_id) into serious, total
    from public.reports where listing_id = new.listing_id and status <> 'dismissed';
  if serious >= private.setting('report_suspend_serious') or total >= private.setting('report_suspend_total') then
    update public.listings set status = 'suspended_review'
     where id = new.listing_id and status in ('published', 'pending_review');
    if found then
      perform private.audit('listing.auto_suspended', 'listing', new.listing_id::text,
        jsonb_build_object('serious_reports', serious, 'total_reports', total));
    end if;
  end if;
  return null;
end $$;
create trigger after_report_insert after insert on public.reports
  for each row execute function private.after_report_insert();

create function private.before_alert_insert() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.search_alerts where user_id = new.user_id) >= 20 then raise exception 'TOO_MANY_ALERTS'; end if;
  return new;
end $$;
create trigger before_alert_insert before insert on public.search_alerts
  for each row execute function private.before_alert_insert();

-- ═════════════ Équipe : modération ═════════════
create function public.my_account() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', id, 'role', role, 'is_suspended', is_suspended, 'display_name', display_name, 'avatar_path', avatar_path,
    'unread_notifications', (select count(*) from public.notifications n where n.user_id = p.id and n.read_at is null),
    'unread_messages', (select count(*) from public.messages m where m.recipient_id = p.id and m.read_at is null))
  from public.profiles p where id = (select auth.uid())
$$;

create function public.review_listing(p_listing uuid, p_approve boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if not p_approve and coalesce(btrim(p_reason), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  update public.listings
     set status = case when p_approve then 'published' else 'rejected' end::public.listing_status,
         rejection_reason = case when p_approve then null else left(p_reason, 500) end,
         published_at = case when p_approve then coalesce(published_at, now()) else published_at end
   where id = p_listing and status in ('pending_review', 'suspended_review');
  if not found then raise exception 'NOT_ALLOWED'; end if;
end $$;

create function public.verify_listing_onsite(p_listing uuid, p_method public.onsite_method) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if p_method = 'live_video' and not exists (select 1 from public.listing_private_details where listing_id = p_listing and video_path is not null) then
    raise exception 'VIDEO_REQUIRED';
  end if;
  update public.listings set onsite_verified_at = now(), onsite_method = p_method,
    has_continuous_video = has_continuous_video or p_method = 'live_video' where id = p_listing;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  perform private.audit('listing.onsite_verified', 'listing', p_listing::text, jsonb_build_object('method', p_method));
end $$;

create function public.review_kyc(p_kyc uuid, p_approve boolean, p_note text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_staff(); who uuid;
begin
  if not p_approve and coalesce(btrim(p_note), '') = '' then raise exception 'REASON_REQUIRED'; end if;
  update public.kyc_verifications
     set status = case when p_approve then 'approved' else 'rejected' end::public.kyc_status,
         review_note = left(p_note, 500), reviewed_by = me, reviewed_at = now()
   where id = p_kyc and status = 'pending' returning user_id into who;
  if who is null then raise exception 'NOT_ALLOWED'; end if;
  if p_approve then update public.profiles set kyc_verified = true where id = who; end if;
  perform private.audit(case when p_approve then 'kyc.approved' else 'kyc.rejected' end, 'kyc', p_kyc::text, jsonb_build_object('user_id', who));
  perform private.notify(who, case when p_approve then 'kyc_approved' else 'kyc_rejected' end, null, null, p_note);
end $$;

create function public.resolve_report(p_report uuid, p_uphold boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := private.require_staff(); lid uuid;
begin
  update public.reports set status = case when p_uphold then 'upheld' else 'dismissed' end::public.report_status,
    resolved_by = me, resolved_at = now() where id = p_report and status = 'open' returning listing_id into lid;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  if p_uphold then
    update public.listings set status = 'suspended_review' where id = lid and status in ('published', 'pending_review');
  end if;
  perform private.audit(case when p_uphold then 'report.upheld' else 'report.dismissed' end, 'report', p_report::text, jsonb_build_object('listing_id', lid));
end $$;

create function public.set_user_suspended(p_user uuid, p_suspended boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  -- Un modérateur ne peut pas suspendre un membre de l'équipe.
  if p_user = auth.uid() or (private.my_role() <> 'admin' and exists (select 1 from public.profiles where id = p_user and role <> 'user')) then
    raise exception 'NOT_ALLOWED';
  end if;
  update public.profiles set is_suspended = p_suspended where id = p_user;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  if p_suspended then
    update public.listings set status = 'suspended_review' where owner_id = p_user and status in ('published', 'pending_review');
  end if;
  perform private.audit(case when p_suspended then 'user.suspended' else 'user.reinstated' end, 'user', p_user::text);
end $$;

create function public.verify_phone_manually(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  update public.profile_private set verified_phone = contact_phone where user_id = p_user and contact_phone is not null;
  if not found then raise exception 'NOT_ALLOWED'; end if;
  perform private.audit('user.phone_verified', 'user', p_user::text);
end $$;

-- Contrôles automatiques présentés au modérateur : ils signalent, l'humain décide.
create function public.listing_risk_signals(p_listing uuid) returns text[]
language plpgsql stable security definer set search_path = '' as $$
declare l public.listings; median numeric; n integer; out text[] := '{}';
begin
  perform private.require_staff();
  select * into l from public.listings where id = p_listing;
  if l.id is null then return out; end if;
  select percentile_cont(0.5) within group (order by monthly_rent), count(*) into median, n
    from public.listings where status = 'published' and id <> l.id and city_key = l.city_key and country_code = l.country_code
     and property_type = l.property_type and currency = l.currency;
  if n >= 5 and l.monthly_rent < median * 0.4 then out := out || 'price_too_low'; end if;
  if exists (select 1 from public.listing_photos a join public.listing_photos b on b.listing_id <> a.listing_id
              join public.listings lb on lb.id = b.listing_id and lb.owner_id <> l.owner_id
             where a.listing_id = l.id and bit_count(a.phash # b.phash) <= 5) then out := out || 'reused_photos'; end if;
  if private.looks_like_payment_request(l.description) then out := out || 'payment_in_text'; end if;
  if l.description ~ '[0-9](?:[\s.-]{0,2}[0-9]){7,}' then out := out || 'phone_in_text'; end if;
  if not exists (select 1 from public.profiles where id = l.owner_id and kyc_verified) then out := out || 'no_kyc'; end if;
  if not exists (select 1 from public.listing_photos where listing_id = l.id and captured_live) then out := out || 'no_live_photo'; end if;
  if l.visit_fee > 0 then out := out || 'visit_fee'; end if;
  return out;
end $$;

-- Journalise l'ouverture d'un document KYC (appelé avant de créer l'URL signée).
create function public.log_document_access(p_type text, p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform private.require_staff();
  if p_type not in ('kyc', 'video') then raise exception 'NOT_ALLOWED'; end if;
  perform private.audit(p_type || '.document_viewed', p_type, p_id::text);
end $$;

-- ═════════════ Serveur uniquement (service_role) ═════════════
create function public.check_rate_limit(p_bucket text, p_max integer, p_seconds integer) returns boolean
language sql security definer set search_path = '' as $$ select private.hit(p_bucket, p_max, p_seconds) $$;

-- ═════════════ Suggestions de villes et quartiers ═════════════
create function public.place_suggestions(p_country text default null) returns table (country_code text, city text, neighborhood text)
language sql stable set search_path = '' as $$
  select distinct l.country_code, l.city, l.neighborhood from public.listings l
   where l.status = 'published' and (p_country is null or l.country_code = p_country) limit 500
$$;
