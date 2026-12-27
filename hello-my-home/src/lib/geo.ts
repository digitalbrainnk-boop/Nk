// Le flou de position (±500 m) est calculé DANS la base (trigger blur_location) :
// les coordonnées exactes n'ont ainsi jamais à en sortir. Ici : distances et cadres de recherche.
export type LatLng = { lat: number; lng: number }

export function distanceKm(a: LatLng, b: LatLng) {
  const r = Math.PI / 180
  const h = Math.sin(((b.lat - a.lat) * r) / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(((b.lng - a.lng) * r) / 2) ** 2
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)))
}
export function boxAround({ lat, lng }: LatLng, km: number) {
  const dLat = km / 111.32
  const dLng = km / (111.32 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01))
  return { south: lat - dLat, north: lat + dLat, west: lng - dLng, east: lng + dLng }
}
