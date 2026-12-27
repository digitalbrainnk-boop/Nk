// Favoris hors ligne. Uniquement des données déjà publiques : ni adresse, ni téléphone.
export type SavedCard = { id: string; title: string; place: string; rent: string; total: string; photo: string | null }
const KEY = 'hmh-saved'

export function readSaved(): SavedCard[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') } catch { return [] }
}
export function writeSaved(cards: SavedCard[]) {
  try { localStorage.setItem(KEY, JSON.stringify(cards.slice(0, 100))) } catch { /* stockage plein ou bloqué */ }
  window.dispatchEvent(new Event('hmh-saved'))
}
