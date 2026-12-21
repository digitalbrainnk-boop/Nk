// L'escouade : 6 soldats de fiction de la force commune.
import type { IdPays } from '../campagne/types';

export interface Soldat {
  id: string;
  grade: string;
  nom: string;
  pays: Exclude<IdPays, 'soudan'>;
  role: string;
  image: string;
  armeFavorite: string;
  competence: { nom: string; description: string; rechargeSecondes: number };
  bio: string;
  stats: { vie: number; vitesse: number; precision: number; endurance: number };
}

export const SOLDATS: Soldat[] = [
  {
    id: 'zongo', grade: 'Capitaine', nom: 'Zongo', pays: 'bf', role: 'Assaut', image: 'zongo.jpg', armeFavorite: 'fa-harmattan',
    competence: { nom: "Charge d'assaut", description: '+30 % de dégâts et de résistance pendant 8 secondes.', rechargeSecondes: 45 },
    bio: "Chef d'escouade calme et déterminé. Il passe toujours le premier la porte.",
    stats: { vie: 9, vitesse: 7, precision: 6, endurance: 8 },
  },
  {
    id: 'sawadogo', grade: 'Sergent', nom: 'Sawadogo', pays: 'bf', role: 'Éclaireur', image: 'sawadogo.jpg', armeFavorite: 'fa-harmattan',
    competence: { nom: 'Œil de faucon', description: 'Révèle les ennemis proches sur la mini-carte pendant 10 secondes.', rechargeSecondes: 40 },
    bio: 'Le plus rapide de la force. Il connaît chaque piste du Nord.',
    stats: { vie: 6, vitesse: 10, precision: 7, endurance: 8 },
  },
  {
    id: 'ouedraogo', grade: 'Caporal', nom: 'Ouédraogo', pays: 'bf', role: 'Drone et démineur', image: 'ouedraogo.jpg', armeFavorite: 'fp-baobab',
    competence: { nom: 'Drone de reconnaissance', description: 'Un drone marque les ennemis et les mines pendant 12 secondes.', rechargeSecondes: 50 },
    bio: 'Ingénieur patient : il a désamorcé plus de mines que quiconque.',
    stats: { vie: 7, vitesse: 6, precision: 6, endurance: 7 },
  },
  {
    id: 'diallo', grade: 'Lieutenant', nom: 'Diallo', pays: 'mali', role: "Tireur d'élite", image: 'diallo.jpg', armeFavorite: 'sn-faucon',
    competence: { nom: 'Souffle retenu', description: 'Stabilise la visée et ralentit le temps pendant 6 secondes.', rechargeSecondes: 40 },
    bio: 'Une patience de pêcheur du fleuve. Un tir, une cible.',
    stats: { vie: 6, vitesse: 6, precision: 10, endurance: 6 },
  },
  {
    id: 'maiga', grade: 'Sergent-chef', nom: 'Maïga', pays: 'mali', role: 'Soutien et arme lourde', image: 'maiga.jpg', armeFavorite: 'mt-tonnerre',
    competence: { nom: 'Tir de barrage', description: 'Munitions illimitées à la mitrailleuse pendant 8 secondes.', rechargeSecondes: 55 },
    bio: 'Solide comme un baobab, il tient la position quoi qu\'il arrive.',
    stats: { vie: 10, vitesse: 5, precision: 5, endurance: 10 },
  },
  {
    id: 'zara', grade: 'Adjudante', nom: 'Zara', pays: 'niger', role: 'Médecin de combat', image: 'zara.jpg', armeFavorite: 'fa-harmattan',
    competence: { nom: 'Soins de combat', description: 'Soigne toute l\'escouade de 50 points de vie.', rechargeSecondes: 50 },
    bio: 'Elle a sauvé des dizaines de vies sous le feu, sans jamais perdre son sang-froid.',
    stats: { vie: 7, vitesse: 7, precision: 7, endurance: 8 },
  },
];

export function soldat(id: string): Soldat {
  const s = SOLDATS.find((x) => x.id === id);
  if (!s) throw new Error(`Soldat inconnu : ${id}`);
  return s;
}

export function nomComplet(s: Soldat): string {
  return `${s.grade} ${s.nom}`;
}

/** Initiales pour le badge affiché si la photo manque. */
export function initiales(s: Soldat): string {
  return (s.grade[0] + s.nom[0]).toUpperCase();
}

export const NOMS_PAYS: Record<string, string> = { bf: 'Burkina Faso', mali: 'Mali', niger: 'Niger', soudan: 'Soudan' };
