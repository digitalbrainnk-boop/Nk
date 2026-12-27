
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "app_settings": {
                  Row: {
                    "description": string,"key": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description": string,"key": string,"value": number
                  }
                  Update: {
                    "description"?: string,"key"?: string,"value"?: number
                  }
                  Relationships: [
                    
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string,"id": number,"metadata": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type": string,"id"?: never,"metadata"?: NonNullable<Json>
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string,"id"?: never,"metadata"?: NonNullable<Json>
                  }
                  Relationships: [
                    
                  ]
                },"exchange_rates": {
                  Row: {
                    "currency": string,"per_eur": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "currency": string,"per_eur": number,"updated_at"?: string
                  }
                  Update: {
                    "currency"?: string,"per_eur"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"kyc_verifications": {
                  Row: {
                    "created_at": string,"document_path": string,"document_type": Database["public"]['Enums']["kyc_document"],"id": string,"ownership_proof_path": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"status": Database["public"]['Enums']["kyc_status"],"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"document_path": string,"document_type": Database["public"]['Enums']["kyc_document"],"id"?: string,"ownership_proof_path"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["kyc_status"],"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"document_path"?: string,"document_type"?: Database["public"]['Enums']["kyc_document"],"id"?: string,"ownership_proof_path"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"status"?: Database["public"]['Enums']["kyc_status"],"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "kyc_verifications_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "kyc_verifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_photos": {
                  Row: {
                    "captured_live": boolean,"category": Database["public"]['Enums']["photo_category"],"created_at": string,"height": number,"id": string,"listing_id": string,"path": string,"phash": unknown,"position": number,"width": number
                  }
                  ComputedFields: never
                  Insert: {
                    "captured_live"?: boolean,"category": Database["public"]['Enums']["photo_category"],"created_at"?: string,"height": number,"id"?: string,"listing_id": string,"path": string,"phash": unknown,"position"?: number,"width": number
                  }
                  Update: {
                    "captured_live"?: boolean,"category"?: Database["public"]['Enums']["photo_category"],"created_at"?: string,"height"?: number,"id"?: string,"listing_id"?: string,"path"?: string,"phash"?: unknown,"position"?: number,"width"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_photos_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listing_private_details": {
                  Row: {
                    "address_line": string,"door": string | null,"exact_landmark": string | null,"exact_lat": number,"exact_lng": number,"listing_id": string,"video_path": string | null,"video_uploaded_at": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "address_line": string,"door"?: string | null,"exact_landmark"?: string | null,"exact_lat": number,"exact_lng": number,"listing_id": string,"video_path"?: string | null,"video_uploaded_at"?: string | null
                  }
                  Update: {
                    "address_line"?: string,"door"?: string | null,"exact_landmark"?: string | null,"exact_lat"?: number,"exact_lng"?: number,"listing_id"?: string,"video_path"?: string | null,"video_uploaded_at"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "listing_private_details_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: true
      referencedRelation: "listings"
      referencedColumns: ["id"]
    }
                  ]
                },"listings": {
                  Row: {
                    "advance": number,"agency_fee": number,"approx_lat": number | null,"approx_lng": number | null,"approx_radius_m": number,"availability_confirmed_at": string,"available_from": string,"bathrooms": number,"bedrooms": number,"charges": number,"city": string,"city_key": string | null,"country_code": string,"courtyard": Database["public"]['Enums']["courtyard_kind"],"created_at": string,"currency": string,"deposit": number,"description": string,"electricity": Database["public"]['Enums']["utility_kind"],"furnished": boolean,"has_continuous_video": boolean,"house_rules": string | null,"id": string,"is_sponsored": boolean,"living_rooms": number,"min_duration_months": number,"monthly_rent": number,"nearby": (string)[],"neighborhood": string,"neighborhood_key": string | null,"onsite_method": Database["public"]['Enums']["onsite_method"] | null,"onsite_verified_at": string | null,"owner_id": string,"property_type": Database["public"]['Enums']["property_type"],"public_landmark": string | null,"published_at": string | null,"rejection_reason": string | null,"road": Database["public"]['Enums']["road_access"],"status": Database["public"]['Enums']["listing_status"],"surface_m2": number | null,"title": string,"total_move_in": number | null,"updated_at": string,"visit_fee": number,"water": Database["public"]['Enums']["utility_kind"]
                  }
                  ComputedFields: never
                  Insert: {
                    "advance"?: number,"agency_fee"?: number,"approx_lat"?: number | null,"approx_lng"?: number | null,"approx_radius_m"?: number,"availability_confirmed_at"?: string,"available_from"?: string,"bathrooms"?: number,"bedrooms"?: number,"charges"?: number,"city": string,"city_key"?: never,"country_code": string,"courtyard": Database["public"]['Enums']["courtyard_kind"],"created_at"?: string,"currency": string,"deposit"?: number,"description": string,"electricity": Database["public"]['Enums']["utility_kind"],"furnished"?: boolean,"has_continuous_video"?: boolean,"house_rules"?: string | null,"id"?: string,"is_sponsored"?: boolean,"living_rooms"?: number,"min_duration_months"?: number,"monthly_rent": number,"nearby"?: (string)[],"neighborhood": string,"neighborhood_key"?: never,"onsite_method"?: Database["public"]['Enums']["onsite_method"] | null,"onsite_verified_at"?: string | null,"owner_id"?: string,"property_type": Database["public"]['Enums']["property_type"],"public_landmark"?: string | null,"published_at"?: string | null,"rejection_reason"?: string | null,"road": Database["public"]['Enums']["road_access"],"status"?: Database["public"]['Enums']["listing_status"],"surface_m2"?: number | null,"title": string,"total_move_in"?: never,"updated_at"?: string,"visit_fee"?: number,"water": Database["public"]['Enums']["utility_kind"]
                  }
                  Update: {
                    "advance"?: number,"agency_fee"?: number,"approx_lat"?: number | null,"approx_lng"?: number | null,"approx_radius_m"?: number,"availability_confirmed_at"?: string,"available_from"?: string,"bathrooms"?: number,"bedrooms"?: number,"charges"?: number,"city"?: string,"city_key"?: never,"country_code"?: string,"courtyard"?: Database["public"]['Enums']["courtyard_kind"],"created_at"?: string,"currency"?: string,"deposit"?: number,"description"?: string,"electricity"?: Database["public"]['Enums']["utility_kind"],"furnished"?: boolean,"has_continuous_video"?: boolean,"house_rules"?: string | null,"id"?: string,"is_sponsored"?: boolean,"living_rooms"?: number,"min_duration_months"?: number,"monthly_rent"?: number,"nearby"?: (string)[],"neighborhood"?: string,"neighborhood_key"?: never,"onsite_method"?: Database["public"]['Enums']["onsite_method"] | null,"onsite_verified_at"?: string | null,"owner_id"?: string,"property_type"?: Database["public"]['Enums']["property_type"],"public_landmark"?: string | null,"published_at"?: string | null,"rejection_reason"?: string | null,"road"?: Database["public"]['Enums']["road_access"],"status"?: Database["public"]['Enums']["listing_status"],"surface_m2"?: number | null,"title"?: string,"total_move_in"?: never,"updated_at"?: string,"visit_fee"?: number,"water"?: Database["public"]['Enums']["utility_kind"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "listings_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "exchange_rates"
      referencedColumns: ["currency"]
    },{
      foreignKeyName: "listings_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"messages": {
                  Row: {
                    "body": string,"contact_masked": boolean,"created_at": string,"flagged": boolean,"id": string,"listing_id": string,"read_at": string | null,"recipient_id": string,"sender_id": string,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"contact_masked"?: boolean,"created_at"?: string,"flagged"?: boolean,"id"?: string,"listing_id": string,"read_at"?: string | null,"recipient_id": string,"sender_id"?: string,"tenant_id": string
                  }
                  Update: {
                    "body"?: string,"contact_masked"?: boolean,"created_at"?: string,"flagged"?: boolean,"id"?: string,"listing_id"?: string,"read_at"?: string | null,"recipient_id"?: string,"sender_id"?: string,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "messages_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_recipient_id_fkey"
      columns: ["recipient_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_sender_id_fkey"
      columns: ["sender_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "messages_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notifications": {
                  Row: {
                    "created_at": string,"id": string,"kind": string,"listing_id": string | null,"read_at": string | null,"title": string | null,"user_id": string,"visit_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"kind": string,"listing_id"?: string | null,"read_at"?: string | null,"title"?: string | null,"user_id": string,"visit_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"kind"?: string,"listing_id"?: string | null,"read_at"?: string | null,"title"?: string | null,"user_id"?: string,"visit_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "visit_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"profile_private": {
                  Row: {
                    "contact_phone": string | null,"user_id": string,"verified_phone": string | null,"whatsapp_phone": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "contact_phone"?: string | null,"user_id": string,"verified_phone"?: string | null,"whatsapp_phone"?: string | null
                  }
                  Update: {
                    "contact_phone"?: string | null,"user_id"?: string,"verified_phone"?: string | null,"whatsapp_phone"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "profile_private_user_id_fkey"
      columns: ["user_id"]
isOneToOne: true
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "advertiser_type": Database["public"]['Enums']["advertiser_type"] | null,"avatar_path": string | null,"bio": string | null,"created_at": string,"display_name": string,"id": string,"is_suspended": boolean,"kyc_verified": boolean,"phone_verified": boolean,"rating_avg": number | null,"rating_count": number,"response_rate": number | null,"role": Database["public"]['Enums']["user_role"],"trust_level": number
                  }
                  ComputedFields: never
                  Insert: {
                    "advertiser_type"?: Database["public"]['Enums']["advertiser_type"] | null,"avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string,"id": string,"is_suspended"?: boolean,"kyc_verified"?: boolean,"phone_verified"?: boolean,"rating_avg"?: number | null,"rating_count"?: number,"response_rate"?: number | null,"role"?: Database["public"]['Enums']["user_role"],"trust_level"?: number
                  }
                  Update: {
                    "advertiser_type"?: Database["public"]['Enums']["advertiser_type"] | null,"avatar_path"?: string | null,"bio"?: string | null,"created_at"?: string,"display_name"?: string,"id"?: string,"is_suspended"?: boolean,"kyc_verified"?: boolean,"phone_verified"?: boolean,"rating_avg"?: number | null,"rating_count"?: number,"response_rate"?: number | null,"role"?: Database["public"]['Enums']["user_role"],"trust_level"?: number
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": string,"is_serious": boolean,"listing_id": string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id": string | null,"reporter_id": string,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"],"visit_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"is_serious"?: boolean,"listing_id"?: string | null,"reason": Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"visit_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: string,"is_serious"?: boolean,"listing_id"?: string | null,"reason"?: Database["public"]['Enums']["report_reason"],"reported_user_id"?: string | null,"reporter_id"?: string,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"visit_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reported_user_id_fkey"
      columns: ["reported_user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: false
      referencedRelation: "visit_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "comment": string | null,"created_at": string,"id": string,"listing_id": string,"rating": number,"reviewee_id": string,"reviewer_id": string,"visit_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "comment"?: string | null,"created_at"?: string,"id"?: string,"listing_id": string,"rating": number,"reviewee_id": string,"reviewer_id"?: string,"visit_id": string
                  }
                  Update: {
                    "comment"?: string | null,"created_at"?: string,"id"?: string,"listing_id"?: string,"rating"?: number,"reviewee_id"?: string,"reviewer_id"?: string,"visit_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewee_id_fkey"
      columns: ["reviewee_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_reviewer_id_fkey"
      columns: ["reviewer_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_visit_id_fkey"
      columns: ["visit_id"]
isOneToOne: true
      referencedRelation: "visit_requests"
      referencedColumns: ["id"]
    }
                  ]
                },"saved_listings": {
                  Row: {
                    "created_at": string,"listing_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"listing_id": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"listing_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "saved_listings_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "saved_listings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"search_alerts": {
                  Row: {
                    "city": string,"city_key": string | null,"country_code": string,"created_at": string,"currency": string,"id": string,"max_rent": number | null,"min_bedrooms": number,"neighborhood": string | null,"neighborhood_key": string | null,"property_type": Database["public"]['Enums']["property_type"] | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "city": string,"city_key"?: never,"country_code": string,"created_at"?: string,"currency": string,"id"?: string,"max_rent"?: number | null,"min_bedrooms"?: number,"neighborhood"?: string | null,"neighborhood_key"?: never,"property_type"?: Database["public"]['Enums']["property_type"] | null,"user_id"?: string
                  }
                  Update: {
                    "city"?: string,"city_key"?: never,"country_code"?: string,"created_at"?: string,"currency"?: string,"id"?: string,"max_rent"?: number | null,"min_bedrooms"?: number,"neighborhood"?: string | null,"neighborhood_key"?: never,"property_type"?: Database["public"]['Enums']["property_type"] | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "search_alerts_currency_fkey"
      columns: ["currency"]
isOneToOne: false
      referencedRelation: "exchange_rates"
      referencedColumns: ["currency"]
    },{
      foreignKeyName: "search_alerts_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"visit_requests": {
                  Row: {
                    "cancelled_at": string | null,"cancelled_by": string | null,"completed_at": string | null,"confirmed_at": string | null,"created_at": string,"id": string,"listing_id": string,"note": string | null,"owner_agreed": boolean,"owner_id": string,"price_snapshot": NonNullable<Json>,"responded_at": string | null,"scheduled_at": string,"status": Database["public"]['Enums']["visit_status"],"tenant_agreed": boolean,"tenant_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_at"?: string | null,"cancelled_by"?: string | null,"completed_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"id"?: string,"listing_id": string,"note"?: string | null,"owner_agreed"?: boolean,"owner_id": string,"price_snapshot": NonNullable<Json>,"responded_at"?: string | null,"scheduled_at": string,"status"?: Database["public"]['Enums']["visit_status"],"tenant_agreed"?: boolean,"tenant_id": string
                  }
                  Update: {
                    "cancelled_at"?: string | null,"cancelled_by"?: string | null,"completed_at"?: string | null,"confirmed_at"?: string | null,"created_at"?: string,"id"?: string,"listing_id"?: string,"note"?: string | null,"owner_agreed"?: boolean,"owner_id"?: string,"price_snapshot"?: NonNullable<Json>,"responded_at"?: string | null,"scheduled_at"?: string,"status"?: Database["public"]['Enums']["visit_status"],"tenant_agreed"?: boolean,"tenant_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "visit_requests_cancelled_by_fkey"
      columns: ["cancelled_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_requests_listing_id_fkey"
      columns: ["listing_id"]
isOneToOne: false
      referencedRelation: "listings"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_requests_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "visit_requests_tenant_id_fkey"
      columns: ["tenant_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "check_rate_limit":
{ Args: { "p_bucket": string,"p_max": number,"p_seconds": number }; Returns: boolean
                           },
"confirm_availability":
{ Args: { "p_listing": string }; Returns: undefined
                           },
"listing_risk_signals":
{ Args: { "p_listing": string }; Returns: (string)[]
                           },
"log_document_access":
{ Args: { "p_id": string,"p_type": string }; Returns: undefined
                           },
"mark_thread_read":
{ Args: { "p_listing": string,"p_tenant": string }; Returns: undefined
                           },
"my_account":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"my_threads":
{ Args: Record<PropertyKey, never>; Returns: {
              "flagged": boolean,"last_at": string,"last_body": string,"listing_id": string,"owner_id": string,"tenant_id": string,"title": string,"unread": number
            }[]
                           },
"place_suggestions":
{ Args: { "p_country"?: string }; Returns: {
              "city": string,"country_code": string,"neighborhood": string
            }[]
                           },
"request_visit":
{ Args: { "p_at": string,"p_listing": string,"p_note"?: string }; Returns: string
                           },
"resolve_report":
{ Args: { "p_report": string,"p_uphold": boolean }; Returns: undefined
                           },
"reveal_contact":
{ Args: { "p_visit": string }; Returns: Json
                           },
"review_kyc":
{ Args: { "p_approve": boolean,"p_kyc": string,"p_note"?: string }; Returns: undefined
                           },
"review_listing":
{ Args: { "p_approve": boolean,"p_listing": string,"p_reason"?: string }; Returns: undefined
                           },
"set_listing_state":
{ Args: { "p_listing": string,"p_state": Database["public"]['Enums']["listing_status"] }; Returns: undefined
                           },
"set_user_suspended":
{ Args: { "p_suspended": boolean,"p_user": string }; Returns: undefined
                           },
"submit_listing":
{ Args: { "p_listing": string }; Returns: undefined
                           },
"update_visit":
{ Args: { "p_action": string,"p_at"?: string,"p_visit": string }; Returns: undefined
                           },
"verify_listing_onsite":
{ Args: { "p_listing": string,"p_method": Database["public"]['Enums']["onsite_method"] }; Returns: undefined
                           },
"verify_phone_manually":
{ Args: { "p_user": string }; Returns: undefined
                           }
          }
          Enums: {
            "advertiser_type": "owner"|"agency"|"agent","courtyard_kind": "private"|"shared"|"none","kyc_document": "national_id"|"passport"|"residence_permit"|"driving_license","kyc_status": "pending"|"approved"|"rejected","listing_status": "draft"|"pending_review"|"published"|"rejected"|"suspended_review"|"rented"|"archived","onsite_method": "live_video"|"team_visit","photo_category": "exterior"|"living_room"|"bedroom"|"kitchen"|"bathroom"|"yard_access"|"meters"|"other","property_type": "house"|"apartment"|"studio"|"room"|"furnished_residence"|"shared_flat","report_reason": "money_before_visit"|"wrong_price"|"does_not_exist"|"stolen_photos"|"fake_identity"|"already_rented"|"other","report_status": "open"|"upheld"|"dismissed","road_access": "paved"|"dirt","user_role": "user"|"moderator"|"admin","utility_kind": "individual"|"shared"|"none","visit_status": "pending"|"confirmed"|"completed"|"cancelled"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "advertiser_type": ["owner", "agency", "agent"],"courtyard_kind": ["private", "shared", "none"],"kyc_document": ["national_id", "passport", "residence_permit", "driving_license"],"kyc_status": ["pending", "approved", "rejected"],"listing_status": ["draft", "pending_review", "published", "rejected", "suspended_review", "rented", "archived"],"onsite_method": ["live_video", "team_visit"],"photo_category": ["exterior", "living_room", "bedroom", "kitchen", "bathroom", "yard_access", "meters", "other"],"property_type": ["house", "apartment", "studio", "room", "furnished_residence", "shared_flat"],"report_reason": ["money_before_visit", "wrong_price", "does_not_exist", "stolen_photos", "fake_identity", "already_rented", "other"],"report_status": ["open", "upheld", "dismissed"],"road_access": ["paved", "dirt"],"user_role": ["user", "moderator", "admin"],"utility_kind": ["individual", "shared", "none"],"visit_status": ["pending", "confirmed", "completed", "cancelled"]
          }
        }
} as const
