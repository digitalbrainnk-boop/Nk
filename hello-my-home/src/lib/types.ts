import type { Database } from './database.types'

export type Tables = Database['public']['Tables']
export type Listing = Tables['listings']['Row']
export type Photo = Pick<Tables['listing_photos']['Row'], 'id' | 'path' | 'category' | 'position' | 'width' | 'height' | 'captured_live' | 'created_at'>
export type Profile = Pick<Tables['profiles']['Row'], 'id' | 'display_name' | 'avatar_path' | 'advertiser_type' | 'bio' | 'phone_verified' | 'kyc_verified' | 'trust_level' | 'response_rate' | 'rating_avg' | 'rating_count' | 'created_at'>
export type Visit = Tables['visit_requests']['Row']
export type ListingWithOwner = Listing & { photos: Photo[]; owner: Profile }
export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }
