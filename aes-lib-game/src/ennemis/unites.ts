// Catalogue des ennemis (organisations FICTIVES) et réglages de difficulté.
// Utilisé dès maintenant par les briefings ; le combat 3D (étapes 2 à 4)
// s'appuiera sur ces mêmes valeurs.
import type { Difficulte } from '../campagne/types';

export type IdFaction = 'fdo' | 'fe' | 'msn';
export type Comportement = 'couvert' | 'contournement' | 'repli' | 'renforts' | 'pose-mines' | 'charge' | 'suppression' | 'survol';

export interface Unite {
  id: string;
  faction: IdFaction;
  nom: string;
  /** Points de vie de base (difficulté « Soldat »). */
  vie: number;
  vehicule: boolean;
  /** Boss : barre de vie dédiée et phases d'attaque. */
  boss?: boolean;
  comportements: Comportement[];
  description: string;
}

export const UNITES: Unite[] = [
  // Front des Ombres
  { id: 'fdo-fantassin', faction: 'fdo', nom: 'Fantassin', vie: 100, vehicule: false, comportements: ['couvert', 'contournement', 'repli'], description: 'Se cache derrière les murets et tente de vous prendre à revers.' },
  { id: 'fdo-moto', faction: 'fdo', nom: 'Moto', vie: 140, vehicule: true, comportements: ['charge', 'repli'], description: 'Deux hommes par moto, attaques rapides puis fuite.' },
  { id: 'fdo-pickup', faction: 'fdo', nom: 'Pick-up armé', vie: 600, vehicule: true, comportements: ['suppression', 'renforts'], description: 'Mitrailleuse montée : visez le tireur ou utilisez le lance-roquettes.' },
  { id: 'fdo-poseur', faction: 'fdo', nom: 'Poseur de mines', vie: 80, vehicule: false, comportements: ['pose-mines', 'repli'], description: 'Piège les routes ; le drone de Ouédraogo révèle ses mines.' },
  { id: 'fdo-corrompu', faction: 'fdo', nom: 'Soldat corrompu', vie: 120, vehicule: false, comportements: ['couvert', 'contournement', 'repli'], description: 'Déserteur passé à l’ennemi : treillis sans drapeau, casque sombre et brassard rouge. Mieux entraîné qu’un fantassin.' },
  { id: 'fdo-chef', faction: 'fdo', nom: 'Chef de zone', vie: 400, vehicule: false, boss: true, comportements: ['couvert', 'renforts', 'repli'], description: 'Appelle des renforts tant qu’il est en vie.' },
  // Armée française (fiction, chapitre Niger)
  { id: 'fe-infanterie', faction: 'fe', nom: 'Infanterie', vie: 120, vehicule: false, comportements: ['couvert', 'contournement', 'suppression'], description: 'Avance par binômes, l’un couvre l’autre.' },
  { id: 'fe-fs', faction: 'fe', nom: 'Forces spéciales', vie: 160, vehicule: false, comportements: ['contournement', 'couvert', 'repli'], description: 'Discrets et précis, attaquent de nuit par les flancs.' },
  { id: 'fe-blinde', faction: 'fe', nom: 'Blindé léger', vie: 1200, vehicule: true, comportements: ['suppression', 'renforts'], description: 'Seul le lance-roquettes l’arrête vraiment.' },
  { id: 'fe-drone', faction: 'fe', nom: 'Drone', vie: 150, vehicule: true, comportements: ['survol'], description: 'Repère l’escouade pour les tirs ennemis : abattez-le vite.' },
  { id: 'fe-helico', faction: 'fe', nom: 'Hélicoptère', vie: 3000, vehicule: true, boss: true, comportements: ['survol', 'suppression', 'repli'], description: 'Boss d’Agadez : se met à l’abri derrière les bâtiments en terre.' },
  // Milices du Scorpion Noir (Soudan)
  { id: 'msn-milicien', faction: 'msn', nom: 'Milicien', vie: 100, vehicule: false, comportements: ['couvert', 'charge', 'repli'], description: 'Mobile et imprévisible dans les ruelles.' },
  { id: 'msn-technique', faction: 'msn', nom: 'Véhicule « technique »', vie: 700, vehicule: true, comportements: ['suppression', 'renforts'], description: 'Pick-up lourdement armé qui bloque les ponts.' },
  { id: 'msn-chef', faction: 'msn', nom: 'Commandant de milice', vie: 500, vehicule: false, boss: true, comportements: ['couvert', 'renforts'], description: 'Tient les carrefours et appelle les « techniques ».' },
];

export interface ReglageDifficulte {
  nom: string;
  /** Multiplicateur des dégâts reçus par le joueur. */
  degatsRecus: number;
  /** Multiplicateur de la vie ennemie. */
  vieEnnemis: number;
  /** Précision des ennemis (0 à 1). */
  precisionEnnemis: number;
  /** Secondes avant que la santé remonte à couvert. */
  delaiSoin: number;
  /** Nombre de fautes (civils, ennemis qui se rendent) avant l'échec. */
  fautesMax: number;
}

export const DIFFICULTES: Record<Difficulte, ReglageDifficulte> = {
  recrue: { nom: 'Recrue', degatsRecus: 0.6, vieEnnemis: 0.8, precisionEnnemis: 0.25, delaiSoin: 3, fautesMax: 5 },
  soldat: { nom: 'Soldat', degatsRecus: 1, vieEnnemis: 1, precisionEnnemis: 0.4, delaiSoin: 4, fautesMax: 3 },
  veteran: { nom: 'Vétéran', degatsRecus: 1.5, vieEnnemis: 1.25, precisionEnnemis: 0.6, delaiSoin: 6, fautesMax: 2 },
};

export const unitesDe = (faction: string): Unite[] => UNITES.filter((u) => u.faction === faction);
