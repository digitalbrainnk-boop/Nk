import type { Ambiance } from './ambiance';
import type { Constructeur, Palette } from './constructeur';
import type { EvenementAgent } from './agents';
import type { Limites, Point3 } from './monde';
import type { Moteur } from './moteur';
import type { Vector3 } from 'three';

export interface DefinitionMission {
  id: string;
  titre: string;
  lieu: string;
  ambiance: Ambiance;
  palette: Palette;
  limites: Limites;
  /** Temps de référence (secondes) pour l'étoile « temps ». */
  parSecondes: number;
  quetes: { id: string; texte: string }[];
  pays: 'bf' | 'mali' | 'niger' | 'soudan';
  espacementNav?: number;
  sansCoequipiers?: boolean;
  /** Entraînement : pas d'échec par fautes, pas de note. */
  entrainement?: boolean;
  construire(c: Constructeur): { depart: Point3; yaw: number };
  demarrer(m: Moteur): void;
  mettreAJour(m: Moteur, dt: number): void;
  surEvenement?(m: Moteur, e: EvenementAgent): void;
  surExplosion?(m: Moteur, pos: Vector3, rayon: number): void;
}

export interface ResultatCombat {
  succes: boolean;
  raison: string;
  duree: number;
  parSecondes: number;
  tirs: number;
  touches: number;
  eliminations: number;
  captures: number;
  fautes: number;
  civilsSauves: number;
  quetes: string[];
  quetesEchouees: string[];
}
