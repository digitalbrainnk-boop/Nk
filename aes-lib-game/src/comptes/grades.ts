import { CAMPAGNE, meilleuresEtoiles, nombreVillesLiberees, paysLibere } from '../campagne/moteur';
import type { EtatCampagne } from '../campagne/types';

export interface Grade {
  id: 'soldat' | 'sergent' | 'capitaine' | 'commandant' | 'colonel' | 'general';
  nom: string;
  xp: number;
  /** Nombre de chevrons/étoiles de l'insigne. */
  insigne: number;
}

export const GRADES: Grade[] = [
  { id: 'soldat', nom: 'Soldat', xp: 0, insigne: 1 },
  { id: 'sergent', nom: 'Sergent', xp: 300, insigne: 2 },
  { id: 'capitaine', nom: 'Capitaine', xp: 1000, insigne: 3 },
  { id: 'commandant', nom: 'Commandant', xp: 2400, insigne: 4 },
  { id: 'colonel', nom: 'Colonel', xp: 4200, insigne: 5 },
  { id: 'general', nom: 'Général', xp: 6500, insigne: 6 },
];

export function gradePourXp(xp: number): Grade {
  let g = GRADES[0];
  for (const x of GRADES) if (xp >= x.xp) g = x;
  return g;
}

export function gradeSuivant(xp: number): Grade | null {
  return GRADES.find((g) => g.xp > xp) ?? null;
}

/** Avancement vers le grade suivant, entre 0 et 1 (1 si grade maximal). */
export function avancementGrade(xp: number): number {
  const actuel = gradePourXp(xp);
  const suivant = gradeSuivant(xp);
  if (!suivant) return 1;
  return Math.max(0, Math.min(1, (xp - actuel.xp) / (suivant.xp - actuel.xp)));
}

export interface StatsJoueur {
  missions: number;
  tirs: number;
  touches: number;
  fautes: number;
  tempsJeuSecondes: number;
}

export function precision(stats: StatsJoueur): number {
  return stats.tirs > 0 ? Math.round((stats.touches / stats.tirs) * 100) : 0;
}

export interface Medaille {
  id: string;
  nom: string;
  description: string;
  obtenue: (c: { campagne: EtatCampagne; stats: StatsJoueur }) => boolean;
}

export const MEDAILLES: Medaille[] = [
  { id: 'premiere-liberation', nom: 'Première libération', description: 'Libérer une première ville.', obtenue: ({ campagne }) => nombreVillesLiberees(campagne).principales + nombreVillesLiberees(campagne).secondaires > 0 },
  { id: 'etoile-faso', nom: 'Étoile du Faso', description: 'Libérer toutes les villes principales du Burkina Faso.', obtenue: ({ campagne }) => paysLibere(campagne, 'bf') },
  { id: 'etoile-mali', nom: 'Étoile du Mali', description: 'Libérer toutes les villes principales du Mali.', obtenue: ({ campagne }) => paysLibere(campagne, 'mali') },
  { id: 'etoile-niger', nom: 'Étoile du Niger', description: 'Libérer toutes les villes principales du Niger.', obtenue: ({ campagne }) => paysLibere(campagne, 'niger') },
  { id: 'etoile-nil', nom: 'Étoile du Nil', description: 'Libérer toutes les villes principales du Soudan.', obtenue: ({ campagne }) => paysLibere(campagne, 'soudan') },
  { id: 'trois-frontieres', nom: 'Trois frontières', description: 'Réussir les 3 opérations communes Liptako-Gourma.', obtenue: ({ campagne }) => CAMPAGNE.liptako.every((o) => campagne.liptako[o.id]) },
  { id: 'mission-parfaite', nom: 'Mission parfaite', description: 'Obtenir 3 étoiles sur une mission.', obtenue: ({ campagne }) => meilleuresEtoiles(campagne) >= 3 },
  { id: 'tireur-elite', nom: "Tireur d'élite", description: 'Précision d\'au moins 75 % sur 200 tirs ou plus.', obtenue: ({ stats }) => stats.tirs >= 200 && precision(stats) >= 75 },
  { id: 'rempart', nom: 'Rempart', description: 'Repousser 3 contre-attaques.', obtenue: ({ campagne }) => Object.values(campagne.villes).reduce((n, v) => n + (v.contreAttaquesRepoussees ?? 0), 0) >= 3 },
  { id: 'eclaireur', nom: 'Éclaireur des routes', description: 'Libérer 10 villes secondaires.', obtenue: ({ campagne }) => nombreVillesLiberees(campagne).secondaires >= 10 },
];

export function medaillesObtenues(c: { campagne: EtatCampagne; stats: StatsJoueur }): string[] {
  return MEDAILLES.filter((m) => m.obtenue(c)).map((m) => m.id);
}
