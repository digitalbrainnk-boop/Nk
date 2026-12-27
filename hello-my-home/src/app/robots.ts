import type { MetadataRoute } from 'next'
import { env } from '@/lib/env'
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/profile', '/messages', '/visits', '/alerts', '/publish', '/api/', '/auth/'] }, host: env.siteUrl }
}
