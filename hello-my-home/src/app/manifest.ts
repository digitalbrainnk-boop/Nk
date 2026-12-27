import type { MetadataRoute } from 'next'
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Hello my Home', short_name: 'My Home', description: 'Location de logements vérifiés, sans arnaque.', id: '/', start_url: '/', display: 'standalone', background_color: '#f5f7f3', theme_color: '#0b5d43', lang: 'fr', categories: ['lifestyle', 'travel'],
    icons: [{ src: '/icons/192.png', sizes: '192x192', type: 'image/png' }, { src: '/icons/512.png', sizes: '512x512', type: 'image/png' }, { src: '/icons/maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }],
    shortcuts: [{ name: 'Mes visites', url: '/visits' }, { name: 'Favoris', url: '/favorites' }],
  }
}
