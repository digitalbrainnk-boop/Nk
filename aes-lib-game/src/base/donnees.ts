// Repos à la base : plats, boissons, conversations et jeux de l'escouade.
// Textes originaux ; l'escouade est fictive.

export interface Choix {
  id: string;
  nom: string;
  detail: string;
  /** Forme gagnée (0 à 100 au total). */
  forme: number;
  /** Ce qui s'affiche une fois choisi. */
  recit: string;
}

export const PLATS: Choix[] = [
  { id: 'riz-gras', nom: 'Riz gras', detail: 'Riz à la tomate et à la viande, comme au maquis', forme: 25, recit: 'Une grande assiette de riz gras bien chaud. L’escouade se sert deux fois.' },
  { id: 'to', nom: 'Tô sauce gombo', detail: 'Pâte de mil et sauce gombo au soumbala', forme: 25, recit: 'Le tô est ferme, la sauce gombo est parfaite. On mange avec la main, à la burkinabè.' },
  { id: 'poulet', nom: 'Poulet bicyclette braisé', detail: 'Poulet du village grillé au feu de bois', forme: 25, recit: 'Le poulet bicyclette grille sur la braise. Tout le monde se rapproche du feu.' },
  { id: 'brochettes', nom: 'Brochettes et alloco', detail: 'Brochettes de mouton, bananes plantain frites', forme: 25, recit: 'Brochettes épicées et alloco doré : le cuisinier de la base s’est surpassé.' },
];

export const BOISSONS: Choix[] = [
  { id: 'eau', nom: 'Eau fraîche', detail: 'Bouteille sortie du frigo', forme: 8, recit: 'L’eau est glacée. Après une journée sous le soleil, rien de meilleur.' },
  { id: 'bissap', nom: 'Jus de bissap', detail: 'Fleurs d’hibiscus, menthe et sucre', forme: 10, recit: 'Le bissap rouge et sucré rafraîchit toute l’escouade.' },
  { id: 'gingembre', nom: 'Jus de gingembre', detail: 'Piquant et frais', forme: 10, recit: 'Le gingembre pique la gorge. Ouédraogo tousse, tout le monde rit.' },
  { id: 'biere', nom: 'Bière fraîche', detail: 'Pour trinquer à la victoire (hors service)', forme: 12, recit: '« À la victoire et aux habitants libérés ! » Les bouteilles s’entrechoquent.' },
  { id: 'dolo', nom: 'Dolo', detail: 'Bière de mil traditionnelle, servie dans une calebasse', forme: 12, recit: 'La calebasse de dolo passe de main en main. Zongo raconte l’histoire de son village.' },
];

export const JEUX: Choix[] = [
  { id: 'cartes', nom: 'Partie de cartes', detail: 'Belote autour de la table', forme: 15, recit: '' },
  { id: 'musique', nom: 'Musique et danse', detail: 'Djembé et balafon autour du feu', forme: 15, recit: 'Diallo prend le djembé, Maïga le balafon. Toute la base danse !' },
  { id: 'foot', nom: 'Match de foot', detail: 'Burkina contre Mali-Niger, sur le terrain de la base', forme: 15, recit: '' },
];

export const SOMMEIL: Choix = { id: 'dormir', nom: 'Dormir sous la tente', detail: 'Une vraie nuit de sommeil', forme: 40, recit: 'Vous dormez profondément. Au réveil, le café est chaud et vous êtes en pleine forme.' };

export interface Replique {
  qui: 'zongo' | 'sawadogo' | 'ouedraogo' | 'diallo' | 'maiga' | 'zara';
  texte: string;
}

export interface Sujet {
  id: string;
  nom: string;
  forme: number;
  repliques: Replique[];
}

export const SUJETS: Sujet[] = [
  {
    id: 'mission',
    nom: 'La mission du jour',
    forme: 12,
    repliques: [
      { qui: 'zongo', texte: 'Bon travail, tout le monde. Les habitants du quartier peuvent rentrer chez eux ce soir.' },
      { qui: 'sawadogo', texte: 'J’ai repéré leur guetteur sur le toit avant qu’il nous voie. Vous avez vu ça ?' },
      { qui: 'zara', texte: 'On a vu, Sawadogo. Et tu vas nous le raconter jusqu’à demain matin.' },
      { qui: 'diallo', texte: 'Le plus important : aucun civil blessé. C’est ça, notre fierté.' },
      { qui: 'ouedraogo', texte: 'Demain on recommence. Mais ce soir, on mange !' },
    ],
  },
  {
    id: 'famille',
    nom: 'Nouvelles de la famille',
    forme: 12,
    repliques: [
      { qui: 'maiga', texte: 'Ma fille a eu son certificat d’études. Première de sa classe !' },
      { qui: 'zongo', texte: 'Félicitations, Maïga ! Elle tient ça de sa mère, j’espère ?' },
      { qui: 'maiga', texte: '(rires) Ça, c’est certain. Pas de moi en tout cas.' },
      { qui: 'ouedraogo', texte: 'Ma mère m’a envoyé du soumbala du village. Ce soir, la sauce sera meilleure.' },
      { qui: 'zara', texte: 'Voilà une vraie bonne nouvelle. Dis-lui merci de notre part.' },
    ],
  },
  {
    id: 'foot',
    nom: 'Le football',
    forme: 12,
    repliques: [
      { qui: 'diallo', texte: 'Samedi, il y a le grand match. Vous êtes pour qui ?' },
      { qui: 'sawadogo', texte: 'Pour l’équipe qui gagne, comme toujours.' },
      { qui: 'zara', texte: 'Girouette ! Moi je reste fidèle au club de mon quartier.' },
      { qui: 'ouedraogo', texte: 'Demain, match à la base : Burkina contre Mali-Niger !' },
      { qui: 'diallo', texte: 'Accepté. Préparez-vous à perdre, mon frère.' },
    ],
  },
  {
    id: 'blagues',
    nom: 'Histoires et blagues',
    forme: 12,
    repliques: [
      { qui: 'ouedraogo', texte: 'Vous vous rappelez quand le capitaine a pris le pick-up du chef à la place du sien ?' },
      { qui: 'zongo', texte: 'Il était de la même couleur ! Et la clé marchait…' },
      { qui: 'zara', texte: 'La clé marchait parce que tu l’avais laissée dessus, mon capitaine !' },
      { qui: 'maiga', texte: '(éclats de rire) Celle-là, on la racontera encore dans dix ans.' },
      { qui: 'sawadogo', texte: 'Dans vingt ans, mon capitaine. Dans vingt ans.' },
    ],
  },
];

/** Récit d'une partie de cartes ou d'un match, avec un gagnant au hasard. */
export function recitJeu(id: string, noms: Record<string, string>, alea = Math.random): string {
  const ids = Object.keys(noms);
  const g = noms[ids[Math.floor(alea() * ids.length)]];
  if (id === 'cartes') {
    const fins = ['et réclame sa revanche avant même la fin', 'sans tricher… paraît-il', 'et danse autour de la table', 'grâce à un dernier atout sorti de nulle part'];
    return `${g} gagne la partie de belote ${fins[Math.floor(alea() * fins.length)]}.`;
  }
  if (id === 'foot') {
    const a = 1 + Math.floor(alea() * 4);
    const b = Math.floor(alea() * 4);
    const bf = alea() < 0.5;
    return `Score final : Burkina ${bf ? Math.max(a, b) : Math.min(a, b)} – ${bf ? Math.min(a, b) : Math.max(a, b)} Mali-Niger. ${g} marque le plus beau but de la soirée !`;
  }
  return '';
}
