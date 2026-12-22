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

export interface Issue {
  sauvegarde: Sauvegarde;
  xp: number;
  note: Note;
  evenements: Evenement[];
  erreur?: string;
}

export const XP_RAPIDE_BASE = 30;
export const XP_RAPIDE_ETOILE = 10;
export const XP_ENTRAINEMENT = 20;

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
  suivante = { ...suivante, xp: suivante.xp + xp };
  return { sauvegarde: suivante, xp, note, evenements, erreur };
}
