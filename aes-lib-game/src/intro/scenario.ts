// Déroulé de l'intro : d'abord le viseur et le titre (7 s), puis la voix off
// (hommage au Burkina Faso) avec ses sous-titres et ses tableaux.
// Les horaires des phrases viennent des sous-titres fournis avec la voix
// (assets/audio/voix-intro.mp3) : temps en secondes depuis le début de la voix.

/** Durée de l'ouverture « viseur + titre », avant la voix off. */
export const DEBUT_VOIX = 7;
/** Fin de l'intro, en secondes depuis le début de la voix. */
export const FIN_VOIX = 71;
/** Durée totale de l'intro. */
export const DUREE_INTRO = DEBUT_VOIX + FIN_VOIX;

/**
 * Position de départ dans la musique : le final orchestral (vers 1 min 31)
 * tombe sur « La patrie ou la mort, nous vaincrons ! ».
 */
export const DEPART_MUSIQUE = 22.2;

export interface Phrase {
  debut: number;
  fin: number;
  texte: string;
}

export const PHRASES: Phrase[] = [
  { debut: 0.2, fin: 6.6, texte: "Au cœur de l'Afrique de l'Ouest bat un pays unique : le Burkina Faso, la patrie des hommes intègres." },
  { debut: 6.84, fin: 11.16, texte: "Un peuple fier et travailleur, qui a fait de l'honneur et de la dignité sa boussole." },
  { debut: 11.76, fin: 21.52, texte: 'En 1983, un jeune capitaine, Thomas Sankara, lui donne un nouveau souffle, puis un nouveau nom : Burkina Faso.' },
  { debut: 22.72, fin: 27.0, texte: 'Le 15 octobre 1987, Sankara est assassiné.' },
  { debut: 27.56, fin: 30.44, texte: 'Mais ses idées, elles, ne sont jamais mortes.' },
  { debut: 31.32, fin: 36.08, texte: 'Trente-cinq ans plus tard, un autre jeune capitaine se lève : Ibrahim Traoré.' },
  { debut: 36.52, fin: 42.4, texte: "Pour beaucoup, c'est un don du ciel, comme si Sankara renaissait de ses cendres pour reprendre le flambeau." },
  {
    debut: 43.0,
    fin: 54.36,
    texte:
      "Aujourd'hui, avec ses frères du Mali et du Niger, unis dans l'Alliance des États du Sahel, le Burkina reconquiert son territoire, village après village, pour que chaque famille puisse rentrer chez elle en paix.",
  },
  { debut: 55.48, fin: 57.64, texte: "Soldat, l'heure est venue." },
  { debut: 58.16, fin: 59.44, texte: 'Protège les civils.' },
  { debut: 59.96, fin: 61.24, texte: 'Libère ta patrie.' },
  { debut: 61.76, fin: 65.4, texte: 'La patrie ou la mort, nous vaincrons !' },
];

/** Ce que montre chaque tableau. */
export type GenreTableau =
  | 'carte-afrique' // Afrique de l'Ouest puis zoom sur le Burkina (vraies frontières)
  | 'image' // photo avec lent travelling
  | 'noir' // fond noir (date)
  | 'braises' // braises qui montent
  | 'drapeau' // drapeau du Burkina qui flotte
  | 'carte-aes'; // Burkina, Mali, Niger aux couleurs de leurs drapeaux

export interface Tableau {
  debut: number;
  fin: number;
  genre: GenreTableau;
  image?: string;
  /** Grand titre affiché sur le tableau (facultatif). */
  titre?: string;
  /** Petite ligne sous le titre. */
  sousTitre?: string;
  /** Mot barré remplacé par le titre (changement de nom du pays). */
  barre?: string;
  /** Ajoute des braises qui montent. */
  braises?: boolean;
  /** Ajoute le drapeau qui flotte. */
  drapeau?: boolean;
  /** Mots frappés à l'écran, avec leur heure d'apparition. */
  tampons?: { quand: number; texte: string }[];
}

export const TABLEAUX: Tableau[] = [
  { debut: 0, fin: 6.75, genre: 'carte-afrique', titre: "Afrique de l'Ouest", sousTitre: 'Burkina Faso' },
  { debut: 6.75, fin: 11.6, genre: 'image', image: 'peuple', titre: 'Un peuple fier' },
  { debut: 11.6, fin: 22.6, genre: 'image', image: 'savane', titre: '1983', sousTitre: 'Burkina Faso, le pays des hommes intègres (4 août 1984)', barre: 'Haute-Volta', drapeau: true },
  { debut: 22.6, fin: 27.4, genre: 'noir', titre: '15 octobre 1987' },
  { debut: 27.4, fin: 31.2, genre: 'braises' },
  { debut: 31.2, fin: 36.4, genre: 'drapeau', titre: '2022', sousTitre: 'Capitaine Ibrahim Traoré' },
  { debut: 36.4, fin: 42.8, genre: 'image', image: 'aube', braises: true, titre: 'Le flambeau' },
  { debut: 42.8, fin: 48.6, genre: 'carte-aes', titre: 'Alliance des États du Sahel' },
  { debut: 48.6, fin: 55.2, genre: 'image', image: 'convoi', titre: 'Village après village' },
  {
    debut: 55.2,
    fin: 61.6,
    genre: 'image',
    image: 'front',
    tampons: [
      { quand: 55.5, texte: "L'heure est venue" },
      { quand: 58.1, texte: 'Protège les civils' },
      { quand: 59.9, texte: 'Libère ta patrie' },
    ],
  },
  { debut: 61.6, fin: 66.2, genre: 'drapeau', titre: 'La patrie ou la mort', sousTitre: 'Nous vaincrons !', braises: true },
  { debut: 66.2, fin: FIN_VOIX, genre: 'noir' },
];

export const IMAGES_INTRO = ['peuple', 'savane', 'aube', 'convoi', 'front'] as const;

export function phraseA(t: number): Phrase | null {
  for (const p of PHRASES) if (t >= p.debut - 0.05 && t <= p.fin + 0.35) return p;
  return null;
}

export function tableauA(t: number): number {
  for (let i = TABLEAUX.length - 1; i >= 0; i--) if (t >= TABLEAUX[i].debut) return i;
  return 0;
}

/** Réglage « intro au démarrage », commun à tous les comptes du téléphone. */
const CLE = 'aes-intro-auto';
export function introAuto(): boolean {
  try {
    return localStorage.getItem(CLE) !== '0';
  } catch {
    return true;
  }
}
export function reglerIntroAuto(oui: boolean) {
  try {
    localStorage.setItem(CLE, oui ? '1' : '0');
  } catch {
    /* stockage plein ou interdit */
  }
}
