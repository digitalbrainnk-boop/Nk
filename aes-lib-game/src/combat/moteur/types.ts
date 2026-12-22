import type { Vector3 } from 'three';

export type Camp = 'allie' | 'ennemi' | 'civil';

/** Tout ce qui peut être visé : joueur, soldats, civils, véhicules, tour. */
export interface Cible {
  id: number;
  camp: Camp;
  pos: Vector3;
  vivant: boolean;
  accroupi: boolean;
  vitesse: number;
  /** Peut être pris pour cible par l'IA (pas à terre, pas rendu). */
  ciblable: boolean;
  yeux(v: Vector3): Vector3;
  centre(v: Vector3): Vector3;
  subir(degats: number, source: SourceDegats): void;
}

export interface SourceDegats {
  pos: Vector3;
  camp: Camp;
  joueur: boolean;
  tete?: boolean;
  explosion?: boolean;
}

export type Ordre = 'suivre' | 'tenir' | 'attaquer';
