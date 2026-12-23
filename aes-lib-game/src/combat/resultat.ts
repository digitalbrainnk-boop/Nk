// Applique le résultat d'un combat à la sauvegarde : campagne (phases,
// quêtes, étoiles, déblocages), statistiques et XP. Fonction pure, testée.
import { terminerMission } from '../campagne/moteur';
import type { Evenement, Phase } from '../campagne/types';
import type { Sauvegarde } from '../comptes/sauvegarde';
import type { ResultatCombat } from './moteur/mission';
import { noter, type Note } from './notation';

export type GenreCombat =
  | { genre: 'campagne'; ville: string; phase: Phase }
  | { genre: 'rapide' }
  | { genre: 'entrainement' };

/** Argent et diamants gagnés à la fin d'un combat. */
export interface Gains {
  argent: number;
  diamants: number;
  /** Détail affiché dans le bilan. */
  lignes: { texte: string; argent: number; diamants: number }[];
}

export interface Issue {
  sauvegarde: Sauvegarde;
  xp: number;
  gains: Gains;
  note: Note;
  evenements: Evenement[];
  erreur?: string;
}

export const XP_RAPIDE_BASE = 30;
export const XP_RAPIDE_ETOILE = 10;
export const XP_ENTRAINEMENT = 20;

/** Barème de l'argent du jeu. */
export const ARGENT = { campagne: 150, campagneEtoile: 50, rapide: 80, rapideEtoile: 30, entrainement: 100, echec: 20, elimination: 10 } as const;

export function calculerGains(s: Sauvegarde, genre: GenreCombat, r: ResultatCombat, etoiles: number): Gains {
  const lignes: Gains['lignes'] = [];
  if (r.succes) {
    if (genre.genre === 'campagne') lignes.push({ texte: `Mission réussie (${etoiles} étoile${etoiles > 1 ? 's' : ''})`, argent: ARGENT.campagne + ARGENT.campagneEtoile * etoiles, diamants: etoiles >= 3 ? 1 : 0 });
    else if (genre.genre === 'rapide') lignes.push({ texte: `Opération réussie (${etoiles} étoile${etoiles > 1 ? 's' : ''})`, argent: ARGENT.rapide + ARGENT.rapideEtoile * etoiles, diamants: etoiles >= 3 ? 1 : 0 });
    else if (!s.tutorielFait) lignes.push({ texte: 'Premier entraînement terminé', argent: ARGENT.entrainement, diamants: 2 });
  } else if (genre.genre !== 'entrainement') lignes.push({ texte: 'Solde de mission', argent: ARGENT.echec, diamants: 0 });
  if (r.eliminations > 0 && genre.genre !== 'entrainement') lignes.push({ texte: `${r.eliminations} ennemi(s) neutralisé(s)`, argent: r.eliminations * ARGENT.elimination, diamants: 0 });
  for (const c of r.butin?.coffres ?? []) lignes.push({ texte: `Coffre ${c.rarete === 'or' ? 'en or' : c.rarete === 'argent' ? 'en argent' : 'en bronze'}`, argent: c.argent, diamants: c.diamants });
  return { argent: lignes.reduce((t, l) => t + l.argent, 0), diamants: lignes.reduce((t, l) => t + l.diamants, 0), lignes };
}

export function appliquerResultat(s: Sauvegarde, genre: GenreCombat, r: ResultatCombat, options: { alea?: () => number; maintenant?: Date } = {}): Issue {
  const note = noter(r);
  const stats = {
    ...s.stats,
    missions: s.stats.missions + (r.succes && genre.genre !== 'entrainement' ? 1 : 0),
    tirs: s.stats.tirs + r.tirs,
    touches: s.stats.touches + r.touches,
    fautes: s.stats.fautes + r.fautes,
    tempsJeuSecondes: s.stats.tempsJeuSecondes + Math.max(0, Math.round(r.duree)),
  };
  let suivante: Sauvegarde = { ...s, stats, majLe: (options.maintenant ?? new Date()).toISOString() };
  let xp = 0;
  let evenements: Evenement[] = [];
  let erreur: string | undefined;

  if (r.succes) {
    if (genre.genre === 'campagne') {
      try {
        const bilan = terminerMission(
          s.campagne,
          genre.ville,
          genre.phase,
          { etoiles: note.etoiles, quetesReussies: r.quetes, tirs: r.tirs, touches: r.touches, fautes: r.fautes, dureeSecondes: r.duree },
          { difficulte: s.difficulte, alea: options.alea, maintenant: options.maintenant },
        );
        xp = bilan.xp;
        evenements = bilan.evenements;
        suivante = { ...suivante, campagne: bilan.etat };
      } catch (e) {
        erreur = e instanceof Error ? e.message : String(e);
      }
    } else if (genre.genre === 'rapide') {
      xp = XP_RAPIDE_BASE + XP_RAPIDE_ETOILE * note.etoiles;
      evenements = [{ type: 'xp', gain: xp }];
    } else {
      if (!s.tutorielFait) {
        xp = XP_ENTRAINEMENT;
        evenements = [{ type: 'xp', gain: xp }];
      }
      suivante = { ...suivante, tutorielFait: true };
    }
  }
  const gains = calculerGains(s, genre, r, note.etoiles);
  suivante = {
    ...suivante,
    xp: suivante.xp + xp,
    economie: {
      ...suivante.economie,
      argent: suivante.economie.argent + gains.argent,
      diamants: suivante.economie.diamants + gains.diamants,
      coffres: suivante.economie.coffres + (r.butin?.coffres.length ?? 0),
    },
  };
  return { sauvegarde: suivante, xp, gains, note, evenements, erreur };
}
