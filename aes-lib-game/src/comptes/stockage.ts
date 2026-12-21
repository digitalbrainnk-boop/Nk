// Accès au localStorage avec gestion des erreurs (stockage plein, navigation privée).

export class ErreurStockage extends Error {}

function stockage(): Storage {
  if (typeof localStorage === 'undefined') throw new ErreurStockage('Stockage local indisponible sur cet appareil.');
  return localStorage;
}

export function lireJSON<T>(cle: string): T | null {
  try {
    const t = stockage().getItem(cle);
    return t ? (JSON.parse(t) as T) : null;
  } catch {
    return null;
  }
}

export function ecrireJSON(cle: string, valeur: unknown): void {
  try {
    stockage().setItem(cle, JSON.stringify(valeur));
  } catch (e) {
    if (e instanceof ErreurStockage) throw e;
    throw new ErreurStockage("Impossible d'enregistrer : la mémoire du téléphone est peut-être pleine.");
  }
}

export function supprimerCle(cle: string): void {
  try {
    stockage().removeItem(cle);
  } catch {
    /* rien à faire */
  }
}
