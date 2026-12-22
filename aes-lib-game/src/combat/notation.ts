// Note d'une mission sur 3 étoiles : une pour le temps, une pour la
// précision, une pour les civils protégés (aucune faute).
export interface CriteresNote {
  duree: number;
  parSecondes: number;
  tirs: number;
  touches: number;
  fautes: number;
}

export const PRECISION_MIN = 0.4;

export interface Note {
  etoiles: number;
  temps: boolean;
  precision: boolean;
  civils: boolean;
  precisionPourcent: number;
}

export function noter(c: CriteresNote): Note {
  const precisionValeur = c.tirs > 0 ? c.touches / c.tirs : 0;
  const temps = c.duree <= c.parSecondes;
  const precision = c.tirs > 0 && precisionValeur >= PRECISION_MIN;
  const civils = c.fautes === 0;
  return {
    etoiles: Number(temps) + Number(precision) + Number(civils),
    temps,
    precision,
    civils,
    precisionPourcent: Math.round(precisionValeur * 100),
  };
}

export function formatDuree(s: number): string {
  const m = Math.floor(s / 60);
  const r = Math.floor(s % 60);
  return `${m}:${String(r).padStart(2, '0')}`;
}
