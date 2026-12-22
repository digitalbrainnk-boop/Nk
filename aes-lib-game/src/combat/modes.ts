// Modes de combat et adresses (#mission--ville-phase1, #rapide-jeu--…,
// #entrainement). Les adresses n'utilisent que lettres, chiffres et tirets.
import type { Phase } from '../campagne/types';
import { CAMPAGNE, infoVille } from '../campagne/moteur';
// Module léger (sans Three.js) : le menu peut l'importer sans charger le moteur.
import type { Ambiance, Meteo, Moment } from './moteur/ambiance';
import type { GenreCombat } from './resultat';

export type TypeRapide = 'elimination' | 'otages' | 'defense';

export interface ConfigRapide {
  type: TypeRapide;
  decor: string;
  ville: string;
  pays: 'bf' | 'mali' | 'niger' | 'soudan';
  ambiance: Ambiance;
  graine: number;
}

export const NOMS_RAPIDE: Record<TypeRapide, string> = {
  elimination: 'Nettoyage de quartier',
  otages: 'Sauvetage d’otages',
  defense: 'Défense de la place',
};

export type ModeCombat =
  | { genre: 'campagne'; ville: string; phase: Phase }
  | { genre: 'rapide'; config: ConfigRapide }
  | { genre: 'entrainement' };

/** Missions de campagne jouables à cette étape (les autres villes : étape 3). */
export const VILLES_JOUABLES: Record<string, Phase[]> = {
  ouagadougou: ['phase1', 'phase2'],
};

export function missionJouable(ville: string, phase: Phase): boolean {
  return !!VILLES_JOUABLES[ville]?.includes(phase);
}

export const TYPES_RAPIDE: TypeRapide[] = ['elimination', 'otages', 'defense'];
export const MOMENTS: Moment[] = ['jour', 'aube', 'nuit'];
export const METEOS: Meteo[] = ['clair', 'harmattan', 'pluie', 'tempete'];

export function adresseMission(ville: string, phase: Phase) {
  return `${ville}-${phase}`;
}

export function adresseRapide(c: { type: TypeRapide; moment: Moment; meteo: Meteo; graine: number; ville: string }) {
  return `${c.type}-${c.moment}-${c.meteo}-${c.graine}-${c.ville}`;
}

export function lireModeCampagne(param: string | undefined): ModeCombat | null {
  const m = /^(.+)-(phase[12])$/.exec(param ?? '');
  if (!m) return null;
  try {
    infoVille(m[1]);
  } catch {
    return null;
  }
  return { genre: 'campagne', ville: m[1], phase: m[2] as Phase };
}

export function lireModeRapide(param: string | undefined): ModeCombat | null {
  const m = /^([a-z]+)-([a-z]+)-([a-z]+)-(\d+)-(.+)$/.exec(param ?? '');
  if (!m) return null;
  const [, type, moment, meteo, graine, ville] = m;
  if (!TYPES_RAPIDE.includes(type as TypeRapide) || !MOMENTS.includes(moment as Moment) || !METEOS.includes(meteo as Meteo)) return null;
  let info;
  try {
    info = infoVille(ville);
  } catch {
    return null;
  }
  return {
    genre: 'rapide',
    config: {
      type: type as TypeRapide,
      decor: info.ville.decor,
      ville: info.ville.nom,
      pays: info.pays.id,
      ambiance: { moment: moment as Moment, meteo: meteo as Meteo },
      graine: Number(graine) >>> 0,
    },
  };
}

export function genreDe(mode: ModeCombat): GenreCombat {
  if (mode.genre === 'campagne') return { genre: 'campagne', ville: mode.ville, phase: mode.phase };
  return { genre: mode.genre };
}

export function briefingDe(mode: ModeCombat): string {
  if (mode.genre === 'campagne') return infoVille(mode.ville).ville.missions[mode.phase].briefing;
  if (mode.genre === 'entrainement') return 'Deux minutes pour apprendre les gestes de base : se déplacer, viser, tirer, recharger, se mettre à couvert, lancer une grenade, utiliser sa compétence et donner des ordres.';
  const c = mode.config;
  if (c.type === 'elimination') return `Un groupe du Front des Ombres s'est infiltré dans un quartier de ${c.ville}. Neutralisez-le sans toucher les habitants.`;
  if (c.type === 'otages') return `Trois habitants de ${c.ville} sont retenus dans une concession. Libérez-les et couvrez leur évacuation.`;
  return `Tenez la place centrale d'un quartier de ${c.ville} pendant trois vagues ennemies.`;
}

export const XP_CAMPAGNE = CAMPAGNE.xp;
