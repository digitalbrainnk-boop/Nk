export type IdPays = 'bf' | 'mali' | 'niger' | 'soudan';
export type Phase = 'phase1' | 'phase2';
export type Difficulte = 'recrue' | 'soldat' | 'veteran';

/** États d'une ville sur la carte. Chaque état a une couleur ET une icône. */
export type EtatVille = 'verrouillee' | 'a_liberer' | 'stabilisation' | 'liberee';

export interface Quete {
  id: string;
  texte: string;
}

export interface Mission {
  type: string;
  titre: string;
  lieu: string;
  briefing: string;
  ennemis: string[];
  meteo?: 'clair' | 'harmattan' | 'tempete' | 'pluie';
  nuit?: boolean;
  quetes: Quete[];
}

export interface VilleCampagne {
  id: string;
  nom: string;
  lat: number;
  lon: number;
  region: string;
  decor: string;
  eau?: string;
  /** Pour une ville secondaire : la ville principale qui l'ouvre. */
  apres?: string;
  missions: Record<Phase, Mission>;
}

export interface PaysCampagne {
  id: IdPays;
  nom: string;
  carte: string;
  armee: string;
  principales: VilleCampagne[];
  secondaires: VilleCampagne[];
}

export interface OperationLiptako {
  id: string;
  titre: string;
  apres: string;
  armees: IdPays[];
  type: string;
  briefing: string;
  quetes: Quete[];
}

export interface DonneesCampagne {
  version: number;
  avertissement: string;
  xp: { phase1: number; phase2: number; quete: number; defense: number; liptako: number };
  factions: Record<string, { nom: string; description: string }>;
  typesMission: Record<string, string>;
  pays: PaysCampagne[];
  liptako: OperationLiptako[];
}

/** Progression d'une ville dans la sauvegarde d'un joueur. */
export interface ProgressionVille {
  phase1: boolean;
  phase2: boolean;
  /** Meilleure note (0 à 3 étoiles) par phase. */
  etoiles: Partial<Record<Phase, number>>;
  /** Quêtes secondaires réussies, sous la forme "phase1:q1". */
  quetes: string[];
  contreAttaque?: boolean;
  contreAttaquesRepoussees?: number;
}

export interface EntreeRadio {
  date: string;
  texte: string;
  /** Réplique dans une langue locale (sous-titrée en français). */
  langue?: { code: 'mos' | 'bm' | 'ha'; texte: string };
}

export interface EtatCampagne {
  villes: Record<string, ProgressionVille>;
  liptako: Record<string, boolean>;
  journal: EntreeRadio[];
}

export interface ResultatMission {
  etoiles: number;
  quetesReussies: string[];
  tirs: number;
  touches: number;
  fautes: number;
  dureeSecondes: number;
}

export type Evenement =
  | { type: 'xp'; gain: number }
  | { type: 'ville-stabilisee'; ville: string }
  | { type: 'ville-liberee'; ville: string }
  | { type: 'pays-libere'; pays: IdPays }
  | { type: 'pays-ouvert'; pays: IdPays }
  | { type: 'contre-attaque'; ville: string }
  | { type: 'contre-attaque-repoussee'; ville: string }
  | { type: 'liptako'; operation: string };
