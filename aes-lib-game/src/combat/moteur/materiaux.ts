// Matériaux réalistes : textures (enduit, parpaing, tôle, goudron, terre…),
// cartes de relief (normales), rugosité et reflets. Chaque surface d'un
// maillage regroupé utilise un « groupe » et un matériau de cette liste.
// Qualité « bas » : matériaux simples (Lambert, sans relief) pour les petits téléphones.
import {
  Color,
  DoubleSide,
  MeshLambertMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  type Material,
  type Texture,
} from 'three';

export type Qualite = 'bas' | 'moyen' | 'eleve';

export const SURFACES = [
  'lisse',
  'enduit',
  'parpaing',
  'banco',
  'beton',
  'tole',
  'goudron',
  'bois',
  'toile',
  'metal',
  'carrosserie',
  'verre',
  'caoutchouc',
  'acier',
  'sol',
  'laterite',
  'gravillons',
  'herbe',
  'eau',
  'tissu',
  'peau',
] as const;
export type Surface = (typeof SURFACES)[number];

interface Def {
  /** Nom du fichier dans public/textures (sans extension). */
  tex?: string;
  /** Taille d'un motif dans le monde (mètres). */
  echelle: number;
  rugosite: number;
  metal?: number;
  relief?: number;
  reflets?: number;
}

const DEFS: Record<Surface, Def> = {
  lisse: { echelle: 1, rugosite: 0.85 },
  enduit: { tex: 'enduit', echelle: 2.6, rugosite: 0.92, relief: 0.9 },
  parpaing: { tex: 'parpaing', echelle: 1.6, rugosite: 0.95, relief: 1.2 },
  banco: { tex: 'banco', echelle: 2.4, rugosite: 0.97, relief: 1.1 },
  beton: { tex: 'beton', echelle: 2.5, rugosite: 0.9, relief: 0.8 },
  tole: { tex: 'tole', echelle: 1.0, rugosite: 0.55, metal: 0.55, relief: 1.2 },
  goudron: { tex: 'goudron', echelle: 2.6, rugosite: 0.86, relief: 0.6 },
  bois: { tex: 'bois', echelle: 1.0, rugosite: 0.8, relief: 0.9 },
  toile: { tex: 'toile', echelle: 0.7, rugosite: 0.95, relief: 1.0 },
  metal: { tex: 'metal', echelle: 1.2, rugosite: 0.55, metal: 0.35, relief: 0.6 },
  carrosserie: { tex: 'metal', echelle: 2.0, rugosite: 0.32, metal: 0.45, relief: 0.35, reflets: 1.3 },
  verre: { echelle: 1, rugosite: 0.06, metal: 0.1, reflets: 2.2 },
  caoutchouc: { echelle: 1, rugosite: 0.92 },
  acier: { tex: 'metal', echelle: 0.5, rugosite: 0.38, metal: 0.85, relief: 0.4, reflets: 1.2 },
  sol: { tex: 'sol', echelle: 5, rugosite: 0.98, relief: 1.0 },
  // photos prises au Burkina Faso (latérite, accotements, goudron)
  laterite: { tex: 'laterite', echelle: 3.2, rugosite: 0.97, relief: 1.0 },
  gravillons: { tex: 'gravillons', echelle: 1.6, rugosite: 0.95, relief: 1.0 },
  eau: { tex: 'eau', echelle: 6, rugosite: 0.04, reflets: 1.6, relief: 0.35 },
  herbe: { tex: 'herbe', echelle: 4, rugosite: 0.95, relief: 0.6 },
  tissu: { tex: 'toile', echelle: 0.35, rugosite: 0.95, relief: 0.6 },
  peau: { echelle: 1, rugosite: 0.6 },
};

export const echelleSurface = (s: Surface) => DEFS[s].echelle;
export const indexSurface = (s: Surface) => SURFACES.indexOf(s);

// ---------------- textures ----------------

const textures = new Map<string, Texture>();
const enCours = new Map<string, Promise<void>>();

function url(nom: string) {
  const base = (import.meta.env?.BASE_URL as string | undefined) ?? '/';
  return `${base}textures/${nom}`;
}

function charger(chargeur: TextureLoader, fichier: string): Promise<void> {
  return new Promise((ok) => {
    chargeur.load(
      url(fichier),
      (t) => {
        t.wrapS = t.wrapT = RepeatWrapping;
        t.anisotropy = 4;
        // les cartes de relief (_n) restent en valeurs linéaires
        if (!fichier.includes('_n.')) t.colorSpace = SRGBColorSpace;
        textures.set(fichier, t);
        ok();
      },
      undefined,
      () => {
        // texture manquante : le matériau reste uni (le jeu continue)
        console.warn('Texture introuvable :', fichier);
        ok();
      },
    );
  });
}

const FICHIERS = ['enduit', 'parpaing', 'banco', 'beton', 'tole', 'goudron', 'bois', 'toile', 'metal', 'sol', 'laterite', 'gravillons', 'herbe', 'ecorce', 'ecorce2'];
const FEUILLES = ['feuilles_neem.png', 'feuilles_larges.png', 'touffe.png'];

/** Charge les textures nécessaires avant la création d'une mission (une seule fois chacune). */
export function prechargerTextures(qualite: Qualite): Promise<void> {
  const chargeur = new TextureLoader();
  const voulus = [...FICHIERS.map((n) => `${n}.jpg`), ...FEUILLES];
  if (qualite !== 'bas') voulus.push(...FICHIERS.filter((n) => n !== 'herbe').map((n) => `${n}_n.jpg`), 'eau_n.jpg');
  return Promise.all(
    voulus.map((f) => {
      let p = enCours.get(f);
      if (!p) {
        p = charger(chargeur, f);
        enCours.set(f, p);
      }
      return p;
    }),
  ).then(() => undefined);
}

export const texture = (fichier: string) => textures.get(fichier) ?? null;

// ---------------- matériaux ----------------

let qualiteActive: Qualite = 'moyen';
let liste: Material[] | null = null;

/** À appeler par le moteur au début de chaque mission. */
export function configurerMateriaux(q: Qualite) {
  if (q !== qualiteActive) {
    liste?.forEach((m) => m.dispose());
    liste = null;
  }
  qualiteActive = q;
}

export const qualiteMateriaux = () => qualiteActive;

/** Surfaces de sol : on mélange deux échelles de la même photo pour casser la répétition. */
const ANTI_REPETITION = new Set<Surface>(['sol', 'laterite', 'gravillons', 'goudron', 'herbe']);

function antiRepetition(m: MeshStandardMaterial | MeshLambertMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <map_fragment>',
      `#ifdef USE_MAP
        vec4 texA = texture2D( map, vMapUv );
        // couleur moyenne de la photo (plus petit niveau de mipmap) et grande échelle
        vec3 moyenneTex = textureLod( map, vec2( 0.5 ), 12.0 ).rgb;
        vec3 texB = texture2D( map, vMapUv * 0.137 + vec2( 0.37, 0.71 ) ).rgb;
        vec3 macro = clamp( texB / max( moyenneTex, vec3( 0.04 ) ), 0.6, 1.5 );
        vec4 sampledDiffuseColor = vec4( texA.rgb * mix( vec3( 1.0 ), macro, 0.55 ), texA.a );
        diffuseColor *= sampledDiffuseColor;
      #endif`,
    );
  };
  m.customProgramCacheKey = () => 'anti-repetition';
}

/** Eau des marigots : reflets du ciel, rides animées, transparence. */
export const RIDES = { decalage: new Vector2() };

function creerEau(): Material {
  const n = texture('eau_n.jpg');
  if (qualiteActive === 'bas') {
    return new MeshLambertMaterial({ color: 0x3f6466, transparent: true, opacity: 0.88 });
  }
  const m = new MeshStandardMaterial({
    color: 0x2e5558,
    roughness: 0.05,
    metalness: 0.0,
    envMapIntensity: 1.7,
    transparent: true,
    opacity: 0.9,
    normalMap: n,
    normalScale: new Vector2(0.35, 0.35),
  });
  if (n) {
    n.offset = RIDES.decalage;
    n.repeat.set(1, 1);
  }
  return m;
}

function creer(s: Surface): Material {
  const d = DEFS[s];
  if (s === 'eau') return creerEau();
  const map = d.tex ? texture(`${d.tex}.jpg`) : null;
  if (qualiteActive === 'bas') {
    const l = new MeshLambertMaterial({ vertexColors: true, map });
    if (map && ANTI_REPETITION.has(s)) antiRepetition(l);
    return l;
  }
  const m = new MeshStandardMaterial({
    vertexColors: true,
    map,
    roughness: d.rugosite,
    metalness: d.metal ?? 0,
    envMapIntensity: d.reflets ?? 1,
  });
  const n = d.tex ? texture(`${d.tex}_n.jpg`) : null;
  if (n && d.relief) {
    m.normalMap = n;
    m.normalScale = new Vector2(d.relief, d.relief);
  }
  if (s === 'verre') {
    m.color = new Color(0.55, 0.6, 0.62);
  }
  if (map && ANTI_REPETITION.has(s)) antiRepetition(m);
  return m;
}

/** Liste des matériaux, dans l'ordre de SURFACES (pour les groupes d'un maillage). */
export function listeMateriaux(): Material[] {
  if (!liste) liste = SURFACES.map((s) => creer(s));
  return liste;
}

export function materiau(s: Surface): Material {
  return listeMateriaux()[indexSurface(s)];
}

// ---------------- végétation ----------------

const cacheVegetal = new Map<string, Material>();

/** Écorce (photo, CC0 Poly Haven via ez-tree). */
export function materiauEcorce(variante: 1 | 2): Material {
  const cle = `ecorce${variante}-${qualiteActive}`;
  let m = cacheVegetal.get(cle);
  if (m) return m;
  const nom = variante === 1 ? 'ecorce' : 'ecorce2';
  const map = texture(`${nom}.jpg`);
  if (qualiteActive === 'bas') m = new MeshLambertMaterial({ map, color: 0xd8d0c4 });
  else {
    const s = new MeshStandardMaterial({ map, color: 0xd8d0c4, roughness: 0.95 });
    const n = texture(`${nom}_n.jpg`);
    if (n) s.normalMap = n;
    m = s;
  }
  cacheVegetal.set(cle, m);
  return m;
}

/** Feuillage (cartes de feuilles photographiées, découpées par transparence). */
export function materiauFeuilles(type: 'neem' | 'larges', teinte: number): Material {
  const cle = `f-${type}-${teinte}-${qualiteActive}`;
  let m = cacheVegetal.get(cle);
  if (m) return m;
  const map = texture(type === 'neem' ? 'feuilles_neem.png' : 'feuilles_larges.png');
  const opts = { map, color: teinte, side: DoubleSide, alphaTest: 0.5 };
  m = qualiteActive === 'bas' ? new MeshLambertMaterial(opts) : new MeshStandardMaterial({ ...opts, roughness: 0.8 });
  cacheVegetal.set(cle, m);
  return m;
}

/** Touffes d'herbe sèche (cartes croisées). */
export function materiauTouffe(): Material {
  const cle = `touffe-${qualiteActive}`;
  let m = cacheVegetal.get(cle);
  if (m) return m;
  const opts = { map: texture('touffe.png'), side: DoubleSide, alphaTest: 0.45, color: 0xf0e6d6 };
  m = qualiteActive === 'bas' ? new MeshLambertMaterial(opts) : new MeshStandardMaterial({ ...opts, roughness: 0.95 });
  cacheVegetal.set(cle, m);
  return m;
}

/** Libère tout (changement de qualité, sortie du jeu). */
export function liberer() {
  liste?.forEach((m) => m.dispose());
  liste = null;
  cacheVegetal.forEach((m) => m.dispose());
  cacheVegetal.clear();
}
