import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PublishWizard, type Draft } from '@/components/publish-wizard'
import { getListing, getPlaceSuggestions } from '@/lib/data'
import { getCurrency, getI18n } from '@/lib/i18n/server'
import { getIdentity } from '@/lib/identity'
import { uuid } from '@/lib/schemas'
import { requireAccount } from '@/lib/session'
import { getDb } from '@/lib/supabase/server'

export async function generateMetadata(): Promise<Metadata> { return { title: (await getI18n()).t('publish.title') } }

export default async function PublishPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const { id } = await searchParams
  const me = await requireAccount(id && uuid.safeParse(id).success ? `/publish?id=${id}` : '/publish')
  const [identity, places, currency] = await Promise.all([getIdentity(me.id), getPlaceSuggestions(), getCurrency()])
  let initial: Draft = {
    country_code: 'BF', city: '', neighborhood: '', public_landmark: '', address_line: '', door: '', exact_landmark: '', exact_lat: null, exact_lng: null,
    title: '', description: '', property_type: null, currency, monthly_rent: '', deposit: '0', advance: '0', charges: '0', agency_fee: '0', visit_fee: '0', min_duration_months: '1',
    bedrooms: '1', living_rooms: '1', bathrooms: '1', surface_m2: '', furnished: false, water: null, electricity: null, road: null, courtyard: null, nearby: [], house_rules: '',
    available_from: new Date().toISOString().slice(0, 10),
  }
  if (!id) return <div className="page-narrow"><PublishWizard key="new" id={null} status={null} reason={null} photos={[]} hasVideo={false} {...{ initial, identity, places }} /></div>

  const l = uuid.safeParse(id).success ? await getListing(id) : null
  if (!l || l.owner_id !== me.id || ['suspended_review', 'archived'].includes(l.status)) notFound()
  const { data: secret } = await (await getDb()).from('listing_private_details').select('*').eq('listing_id', id).maybeSingle()
  const s = (v: string | number | null | undefined) => (v == null ? '' : String(v))
  initial = {
    country_code: l.country_code, city: l.city, neighborhood: l.neighborhood, public_landmark: s(l.public_landmark),
    address_line: s(secret?.address_line), door: s(secret?.door), exact_landmark: s(secret?.exact_landmark), exact_lat: secret?.exact_lat ?? null, exact_lng: secret?.exact_lng ?? null,
    title: l.title, description: l.description, property_type: l.property_type, currency: l.currency as Draft['currency'], monthly_rent: s(l.monthly_rent), deposit: s(l.deposit), advance: s(l.advance),
    charges: s(l.charges), agency_fee: s(l.agency_fee), visit_fee: s(l.visit_fee), min_duration_months: s(l.min_duration_months), bedrooms: s(l.bedrooms), living_rooms: s(l.living_rooms), bathrooms: s(l.bathrooms),
    surface_m2: s(l.surface_m2), furnished: l.furnished, water: l.water, electricity: l.electricity, road: l.road, courtyard: l.courtyard, nearby: l.nearby as Draft['nearby'], house_rules: s(l.house_rules), available_from: l.available_from,
  }
  return <div className="page-narrow"><PublishWizard key={id} id={id} status={l.status} reason={l.status === 'rejected' ? l.rejection_reason : null} photos={l.photos} hasVideo={!!secret?.video_path} {...{ initial, identity, places }} /></div>
}
