import type { NextConfig } from 'next'

// La Content-Security-Policy des pages est posée dans src/proxy.ts : elle contient un nonce
// différent à chaque requête, ce qu'un en-tête statique ne permet pas.
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=(self), payment=(), usb=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'X-Permitted-Cross-Domain-Policies', value: 'none' },
]

const config: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ['sharp'],
  // Ce projet vit dans un sous-dossier d'un dépôt qui a son propre package-lock.
  turbopack: { root: import.meta.dirname },
  outputFileTracingRoot: import.meta.dirname,
  headers: async () => [
    { source: '/:path*', headers: securityHeaders },
    { source: '/offline.html', headers: [{ key: 'Content-Security-Policy', value: "default-src 'self'; img-src 'self' data: https: http:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'" }] },
    { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
  ],
}
export default config
