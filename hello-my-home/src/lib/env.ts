// Variables publiques (visibles dans le navigateur). La clé secrète est lue dans supabase/admin.ts seulement.
function must(name: string, value: string | undefined) {
  if (!value) throw new Error(`Variable d'environnement manquante : ${name} (voir .env.example)`)
  return value
}
export const env = {
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000').replace(/\/$/, ''),
  supabaseUrl: must('NEXT_PUBLIC_SUPABASE_URL', process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/$/, ''),
  supabaseKey: must('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY),
  // Pour passer à Mapbox : https://api.mapbox.com/styles/v1/mapbox/streets-v12/tiles/{z}/{x}/{y}?access_token=…
  tileUrl: process.env.NEXT_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  tileAttribution: process.env.NEXT_PUBLIC_TILE_ATTRIBUTION || '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
}
