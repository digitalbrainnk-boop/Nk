// Personnages réalistes animés : soldats de la force conjointe, ennemis du
// « Front des Ombres » (groupe inventé) et civils. Corps et vêtements
// générés avec ara3d (données CC0 MakeHuman, animations de capture de
// mouvement CMU), simplifiés et réunis en un seul maillage et une seule image
// par personnage (scripts/personnages). Si les fichiers manquent, le jeu
// garde les silhouettes simples (ModeleHumain).
import {
  CanvasTexture,
  CylinderGeometry,
  RepeatWrapping,
  SphereGeometry,
  TorusGeometry,
  AnimationClip,
  AnimationMixer,
  Bone,
  Color,
  Group,
  LinearMipmapLinearFilter,
  LoopOnce,
  LoopRepeat,
  Mesh,
  MeshLambertMaterial,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SRGBColorSpace,
  Sphere,
  SkinnedMesh,
  TextureLoader,
  Vector3,
  Vector4,
  VectorKeyframeTrack,
  type AnimationAction,
  type BufferGeometry,
  type Material,
  type Texture,
} from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as clonerSquelette } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { ArmeModele, PaysDrapeau, PoseHumain, StyleHumain } from './modeles';
import { Tampon, coul } from './geometrie';

export type VariantePersonnage =
  | 'soldat_h1'
  | 'soldat_h2'
  | 'soldat_h3'
  | 'soldat_f'
  | 'ennemi_1'
  | 'ennemi_2'
  | 'ennemi_chef'
  | 'ennemi_corrompu'
  | 'civil_h1'
  | 'civil_h2'
  | 'civil_h3'
  | 'civil_f1'
  | 'civil_f2'
  | 'civil_f3';

export const VARIANTES: VariantePersonnage[] = ['soldat_h1', 'soldat_h2', 'soldat_h3', 'soldat_f', 'ennemi_1', 'ennemi_2', 'ennemi_chef', 'ennemi_corrompu', 'civil_h1', 'civil_h2', 'civil_h3', 'civil_f1', 'civil_f2', 'civil_f3'];
export const CIVILS: VariantePersonnage[] = ['civil_h1', 'civil_h2', 'civil_h3', 'civil_f1', 'civil_f2', 'civil_f3'];

/** Noms des clips dans animations.glb. */
const CLIPS = {
  idle: 'Idle',
  walk: 'Walk',
  run: 'Run',
  crouch: 'Crouch idle',
  rifle_idle: 'Rifle idle (low ready)',
  rifle_aim: 'Rifle aim idle',
  rifle_fire: 'Rifle fire (full auto)',
  rifle_walk: 'Rifle walk (aiming)',
  rifle_run: 'Rifle run',
  crouch_aim: 'Crouch aim idle',
  crouch_walk: 'Crouch walk (aiming)',
  reload: 'Rifle reload',
  grenade: 'Throw grenade',
  rifle_death_f: 'Rifle death (fall forward)',
  rifle_death_b: 'Rifle death (fall backward)',
  death_f: 'Death (fall forward)',
  death_b: 'Death (fall backward)',
  pistol_idle: 'Pistol idle (low ready)',
  pistol_aim: 'Pistol aim',
  pistol_walk: 'Pistol walk',
  pistol_run: 'Pistol run',
  look: 'Look around',
  talk: 'Talk with gestures',
  sit: 'Sit idle (chair)',
  lie: 'Lie down',
  stumble: 'Stumble and recover',
  cover: 'Cover idle',
  hit: 'Hit from front',
  rifle_hit: 'Rifle hit from front',
} as const;
export type Clip = keyof typeof CLIPS;
const UNE_FOIS: Clip[] = ['rifle_death_f', 'rifle_death_b', 'death_f', 'death_b', 'lie', 'grenade', 'reload', 'hit', 'rifle_hit'];

interface Gabarit {
  scene: Object3D;
  geometrie: BufferGeometry;
  atlas: Texture;
  cellules: Vector4[];
  alpha: boolean;
  hanches: number;
  clips: Map<Clip, AnimationClip>;
}

interface Arme {
  geometrie: BufferGeometry;
  bouche: Vector3;
}

const etat: {
  pret: boolean;
  enCours: Promise<boolean> | null;
  qualite: 'bas' | 'moyen' | 'eleve';
  gabarits: Map<VariantePersonnage, Gabarit>;
  armes: Map<'fusil' | 'pistolet', Arme>;
  materiaux: Map<string, Material>;
  materiauArme: Material | null;
} = { pret: false, enCours: null, qualite: 'moyen', gabarits: new Map(), armes: new Map(), materiaux: new Map(), materiauArme: null };

export const personnagesPrets = () => etat.pret;

/**
 * Atlas 1024 (visage, peau et yeux nets de près) : tous les personnages en qualité élevée,
 * seulement les soldats de l'escouade (vus de près) en qualité moyenne, aucun en qualité basse.
 */
const atlasHD = (v: VariantePersonnage, q: 'bas' | 'moyen' | 'eleve') => q === 'eleve' || (q === 'moyen' && v.startsWith('soldat_'));

const base = () => (import.meta.env?.BASE_URL ?? '/') + 'personnages/';

/** Charge une fois les personnages, leurs images, les armes et les animations. */
export function prechargerPersonnages(qualite: 'bas' | 'moyen' | 'eleve'): Promise<boolean> {
  if (etat.qualite !== qualite) {
    for (const m of etat.materiaux.values()) m.dispose();
    etat.materiaux.clear();
    etat.materiauArme?.dispose();
    etat.materiauArme = null;
    etat.qualite = qualite;
  }
  if (etat.enCours) return etat.enCours;
  etat.enCours = (async () => {
    try {
      const chargeur = new GLTFLoader();
      const tex = new TextureLoader();
      const [anims, armes, ...persos] = await Promise.all([
        chargeur.loadAsync(base() + 'animations.glb'),
        chargeur.loadAsync(base() + 'armes.glb'),
        ...VARIANTES.map((v) => Promise.all([chargeur.loadAsync(base() + v + '.glb'), tex.loadAsync(base() + v + (atlasHD(v, qualite) ? '_hd' : '') + '.webp')])),
      ]);
      const hanchesAnim = anims.scene.getObjectByName('Hips')?.position.y ?? 1;
      armes.scene.traverse((o) => {
        if (o instanceof Mesh && (o.name === 'fusil' || o.name === 'pistolet')) {
          const b = (o.userData.bouche as number[] | undefined) ?? [0, 0.4, 0.3];
          etat.armes.set(o.name, { geometrie: o.geometry, bouche: new Vector3(b[0], b[1], b[2]) });
        }
      });
      persos.forEach(([gltf, atlas], i) => {
        const v = VARIANTES[i];
        etat.gabarits.set(v, gabarit(gltf, atlas, anims, hanchesAnim));
      });
      etat.pret = true;
      return true;
    } catch (e) {
      console.warn('Personnages réalistes indisponibles, silhouettes simples utilisées :', e);
      etat.enCours = null;
      return false;
    }
  })();
  return etat.enCours;
}

function gabarit(gltf: GLTF, atlas: Texture, anims: GLTF, hanchesAnim: number): Gabarit {
  atlas.flipY = false;
  atlas.colorSpace = SRGBColorSpace;
  atlas.minFilter = LinearMipmapLinearFilter;
  atlas.anisotropy = atlas.image && (atlas.image as { width?: number }).width! > 600 ? 4 : 2;
  const maillages: SkinnedMesh[] = [];
  gltf.scene.traverse((o) => {
    if (o instanceof SkinnedMesh) maillages.push(o);
  });
  if (!maillages.length) throw new Error('maillage absent');
  const m = maillages[0];
  const ex = m.userData as { cellules?: number[][]; hanches?: number; alpha?: boolean };
  for (const mm of maillages) {
    const geo = mm.geometry;
    const c = geo.getAttribute('_cellule');
    if (c) {
      geo.setAttribute('cellule', c);
      geo.deleteAttribute('_cellule');
    }
    geo.boundingSphere = new Sphere(new Vector3(0, 0.9, 0), 1.7);
  }
  const g = m.geometry;
  const hanches = ex.hanches ?? hanchesAnim;
  // clips adaptés à la taille du personnage (hauteur des hanches)
  const clips = new Map<Clip, AnimationClip>();
  const k = hanches / hanchesAnim;
  for (const [id, nom] of Object.entries(CLIPS) as [Clip, string][]) {
    const src = anims.animations.find((a) => a.name === nom);
    if (!src) continue;
    const clip = src.clone();
    for (const t of clip.tracks) if (t instanceof VectorKeyframeTrack && t.name.endsWith('.position')) for (let i = 0; i < t.values.length; i++) t.values[i] *= k;
    clips.set(id, clip);
  }
  return {
    scene: gltf.scene,
    geometrie: g,
    atlas,
    cellules: (ex.cellules ?? [[0, 0, 1, 1]]).map((x) => new Vector4(x[0], x[1], x[2], x[3])),
    alpha: !!ex.alpha,
    hanches,
    clips,
  };
}

/** Matière d'un personnage : lit la bonne case de l'atlas, motif de tissu répété, camouflage recoloré selon la tenue. */
function materiau(v: VariantePersonnage, g: Gabarit, tenue: [number, number, number]): Material {
  const cle = v + ':' + tenue.join(',');
  const deja = etat.materiaux.get(cle);
  if (deja) return deja;
  const opts = { map: g.atlas, alphaTest: g.alpha ? 0.5 : 0 };
  const mat = etat.qualite === 'bas' ? new MeshLambertMaterial(opts) : new MeshStandardMaterial({ ...opts, roughness: 0.86, metalness: 0 });
  const cellules = Array.from({ length: 32 }, (_, i) => g.cellules[i] ?? new Vector4(0, 0, 1, 1));
  const couleurs = tenue.map((h) => new Color(h));
  mat.onBeforeCompile = (s) => {
    s.uniforms.cellules = { value: cellules };
    s.uniforms.tenue0 = { value: couleurs[0] };
    s.uniforms.tenue1 = { value: couleurs[1] };
    s.uniforms.tenue2 = { value: couleurs[2] };
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 cellule;
uniform vec4 cellules[32];
varying vec4 vCase;
varying vec2 vUvBrut;
varying vec2 vModes;
varying float vMatiere;`,
      )
      .replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
vCase = cellules[int(cellule.x + 0.5)];
vModes = cellule.yz;
vMatiere = cellule.w;
vUvBrut = uv;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec4 vCase;
varying vec2 vUvBrut;
varying vec2 vModes;
varying float vMatiere;
uniform vec3 tenue0;
uniform vec3 tenue1;
uniform vec3 tenue2;`,
      )
      .replace(
        '#include <map_fragment>',
        `{
  vec2 uvCase = vModes.x > 0.5 ? fract(vUvBrut) : clamp(vUvBrut, 0.0, 1.0);
  vec2 uvA = vCase.xy + uvCase * vCase.zw;
  vec2 gr = vUvBrut * vCase.zw;
  vec4 texel = textureGrad(map, uvA, dFdx(gr), dFdy(gr));
  if (vModes.y > 0.5) {
    float l = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
    vec3 cc = mix(tenue2, tenue1, smoothstep(0.08, 0.14, l));
    cc = mix(cc, tenue0, smoothstep(0.32, 0.45, l));
    texel.rgb = cc;
  }
  // yeux : le blanc de l'œil n'est jamais blanc pur (sinon regard « exorbité »)
  if (vMatiere > 1.5) texel.rgb *= vec3(0.74, 0.7, 0.68);
  diffuseColor *= texel;
}`,
      )
      // peau : brillant doux ; yeux : humides
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
if (vMatiere > 1.5) roughnessFactor = 0.18;
else if (vMatiere > 0.5) roughnessFactor = 0.5;`,
      )
      // peau : lumière diffusée sous la surface (ombres chaudes, pas grises) et léger reflet rasant
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
if (vMatiere > 0.5 && vMatiere < 1.5) {
  float rasant = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 3.0);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.45, 0.22, 0.13) * 0.2;
  reflectedLight.directSpecular += vec3(0.9, 0.78, 0.66) * rasant * 0.05;
}`,
      );
  };
  mat.customProgramCacheKey = () => 'personnage-atlas';
  etat.materiaux.set(cle, mat);
  return mat;
}

function materiauArme(): Material {
  if (!etat.materiauArme) etat.materiauArme = etat.qualite === 'bas' ? new MeshLambertMaterial({ vertexColors: true }) : new MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.5 });
  return etat.materiauArme;
}

/** Arme posée au sol (ramassable) : le canon à l'horizontale. Null si les modèles ne sont pas chargés. */
export function modeleArmeSol(type: 'fusil' | 'pistolet'): Group | null {
  const def = etat.armes.get(type);
  if (!def) return null;
  const m = new Mesh(def.geometrie, materiauArme());
  m.quaternion.setFromUnitVectors(def.bouche.clone().normalize(), new Vector3(1, 0, 0));
  const g = new Group();
  g.add(m);
  g.rotation.x = Math.PI / 2;
  const h = new Group();
  h.add(g);
  return h;
}

/** Choix d'une variante selon le style demandé par le jeu. */
export function varianteDe(style: StyleHumain): VariantePersonnage | null {
  return (style.variante as VariantePersonnage | undefined) ?? null;
}

const tmpV = new Vector3();
/** Position de la caméra : les personnages lointains s'animent moins souvent (économie sur téléphone). */
const observateur = new Vector3(0, 0, 0);
export const reglerObservateur = (p: Vector3) => observateur.copy(p);
const AXE_OS = new Vector3(0, 1, 0);
const qA = new Quaternion();
const qB = new Quaternion();
const qCorps = new Quaternion();

/** Directions des bras (repère du personnage : +x à sa gauche, +y en haut, +z devant). */
const POSES_BRAS = {
  // reddition : bras levés, mains au-dessus des épaules
  haut: { bras: new Vector3(0.5, 0.84, 0.18).normalize(), avant: new Vector3(-0.08, 1, 0.12).normalize() },
  // otage : mains sur la tête
  tete: { bras: new Vector3(0.82, 0.42, 0.38).normalize(), avant: new Vector3(-0.78, 0.5, -0.1).normalize() },
};

const cacheEcussons = new Map<PaysDrapeau, Mesh>();
/** Écusson du drapeau, cousu sur le haut du bras gauche (repère de l'os : +y le long du bras, +z devant). */
function ecusson(pays: PaysDrapeau): Mesh {
  const deja = cacheEcussons.get(pays);
  if (deja) return deja.clone();
  const t = new Tampon();
  const x0 = -0.072;
  const x1 = -0.066;
  const L = 0.085; // le long du bras
  const W = 0.06; // avant-arrière
  const y0 = 0.07;
  const bande = (a: number, b: number, za: number, zb: number, c: number) => t.boite(x0, y0 + a * L, -W / 2 + za * W, x1, y0 + b * L, -W / 2 + zb * W, coul(c));
  if (pays === 'bf') {
    bande(0, 0.5, 0, 1, 0xce1126);
    bande(0.5, 1, 0, 1, 0x009e49);
    t.boite(x0 - 0.002, y0 + 0.4 * L, -0.012, x0, y0 + 0.6 * L, 0.012, coul(0xfcd116));
  } else if (pays === 'mali') {
    bande(0, 1, 2 / 3, 1, 0x14b53a);
    bande(0, 1, 1 / 3, 2 / 3, 0xfcd116);
    bande(0, 1, 0, 1 / 3, 0xce1126);
  } else {
    bande(0, 1 / 3, 0, 1, 0xe05206);
    bande(1 / 3, 2 / 3, 0, 1, 0xffffff);
    bande(2 / 3, 1, 0, 1, 0x0db02b);
    t.boite(x0 - 0.002, y0 + 0.43 * L, -0.008, x0, y0 + 0.57 * L, 0.008, coul(0xe05206));
  }
  const m = t.creerMaillage();
  cacheEcussons.set(pays, m);
  return m.clone();
}

// ---------- turban (chèche) et brassard ----------

let texturePlis: CanvasTexture | null = null;
/** Plis du tissu enroulé (niveaux de gris, multipliés par la couleur). */
function plis(): CanvasTexture {
  if (texturePlis) return texturePlis;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x = c.getContext('2d')!;
  x.fillStyle = '#d8d8d8';
  x.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 26; i++) {
    const y = (i / 26) * 128 + (Math.sin(i * 1.7) * 3);
    x.strokeStyle = `rgba(0,0,0,${0.12 + (i % 3) * 0.06})`;
    x.lineWidth = 1 + (i % 2);
    x.beginPath();
    x.moveTo(0, y);
    x.bezierCurveTo(20, y + 4, 44, y - 4, 64, y + 2);
    x.stroke();
  }
  for (let i = 0; i < 300; i++) {
    x.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},0.05)`;
    x.fillRect(Math.random() * 64, Math.random() * 128, 1, 1);
  }
  texturePlis = new CanvasTexture(c);
  texturePlis.wrapS = texturePlis.wrapT = RepeatWrapping;
  texturePlis.colorSpace = SRGBColorSpace;
  return texturePlis;
}

const cacheTurbans = new Map<number, Group>();
/**
 * Turban (chèche) enroulé sur la tête, avec un pan qui retombe dans le dos.
 * Repère de l'os de la tête : +y vers le haut du crâne, +z devant.
 */
function turban(couleur: number): Group {
  const deja = cacheTurbans.get(couleur);
  if (deja) return deja.clone();
  const mat = new MeshStandardMaterial({ color: couleur, map: plis(), roughness: 0.95, metalness: 0 });
  const g = new Group();
  g.name = 'turban';
  // tours de tissu : du front au sommet, légèrement inclinés
  const tours = [
    { y: 0.085, r: 0.104, t: 0.024, rx: 0.2, rz: 0.06 },
    { y: 0.108, r: 0.103, t: 0.026, rx: 0.08, rz: -0.1 },
    { y: 0.132, r: 0.098, t: 0.025, rx: 0.16, rz: 0.12 },
    { y: 0.154, r: 0.088, t: 0.024, rx: -0.05, rz: -0.06 },
    { y: 0.172, r: 0.07, t: 0.022, rx: 0.12, rz: 0.1 },
  ];
  for (const k of tours) {
    const m = new Mesh(new TorusGeometry(k.r, k.t, 6, 18), mat);
    m.rotation.set(Math.PI / 2 + k.rx, 0, k.rz);
    m.position.set(0, k.y, -0.008);
    m.scale.set(1, 1.12, 1);
    g.add(m);
  }
  const dessus = new Mesh(new SphereGeometry(0.088, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat);
  dessus.position.set(0, 0.16, -0.01);
  dessus.scale.set(1, 0.55, 1.12);
  g.add(dessus);
  // pan qui retombe sur la nuque et l'épaule
  const pan = new Mesh(new CylinderGeometry(0.04, 0.06, 0.24, 8, 1, true), mat);
  pan.position.set(0.035, 0.0, -0.095);
  pan.rotation.set(0.25, 0, -0.18);
  pan.scale.set(1, 1, 0.35);
  g.add(pan);
  cacheTurbans.set(couleur, g);
  return g.clone();
}

const cacheBrassards = new Map<number, Mesh>();
/** Brassard autour du haut du bras gauche (soldats corrompus : rouge ; infirmier : blanc). */
function brassard(couleur: number): Mesh {
  const deja = cacheBrassards.get(couleur);
  if (deja) return deja.clone();
  const m = new Mesh(new CylinderGeometry(0.062, 0.058, 0.075, 12, 1, true), new MeshStandardMaterial({ color: couleur, roughness: 0.85, side: 2 }));
  m.position.set(0, 0.14, 0);
  cacheBrassards.set(couleur, m);
  return m.clone();
}


export class PersonnageRealiste {
  readonly racine = new Group();
  private corps: Object3D;
  private melangeur: AnimationMixer;
  private actions = new Map<Clip, AnimationAction>();
  private courante: Clip | null = null;
  private os = new Map<string, Bone>();
  private arme: Mesh | null = null;
  private armeLachee = false;
  lacherArme() {
    this.armeLachee = true;
    if (this.arme) this.arme.visible = false;
  }
  private bouchelocale = new Vector3();
  private typeArme: ArmeModele;
  private dernierTir = -99;
  private horloge = 0;
  private recul = 0;
  private chuteChoisie: Clip | null = null;
  private gabarit: Gabarit;
  /** Geste au repos (civils) : immobile, parle ou regarde autour. */
  private repos: Clip;
  /** Version détaillée (proche) et version allégée (loin). */
  private proche: SkinnedMesh | null = null;
  private loin: SkinnedMesh | null = null;
  private enAttente = 0;
  private tour = Math.floor(Math.random() * 4);

  constructor(variante: VariantePersonnage, style: StyleHumain) {
    const g = etat.gabarits.get(variante)!;
    this.gabarit = g;
    this.typeArme = style.arme;
    this.corps = clonerSquelette(g.scene);
    const mat = materiau(variante, g, style.tenue);
    this.corps.traverse((o) => {
      if (o instanceof SkinnedMesh) {
        o.material = mat;
        o.frustumCulled = true;
        if (o.name.endsWith('_loin')) this.loin = o;
        else this.proche = o;
      }
      if (o instanceof Bone) this.os.set(o.name, o);
    });
    // le personnage regarde vers +z ; le jeu vers -z
    this.corps.rotation.y = Math.PI;
    this.racine.add(this.corps);
    this.melangeur = new AnimationMixer(this.corps);
    // arme dans la main droite (os WeaponR, poignée à l'origine)
    const main = this.os.get('WeaponR');
    const type = style.arme === 'pistolet' ? 'pistolet' : style.arme === 'aucune' ? null : 'fusil';
    const def = type ? etat.armes.get(type) : null;
    if (main && def && !style.mitrailleur) {
      this.arme = new Mesh(def.geometrie, materiauArme());
      if (style.arme === 'lourde') this.arme.scale.setScalar(1.12);
      if (style.arme === 'sniper') this.arme.scale.set(1, 1.15, 1.15);
      this.bouchelocale.copy(def.bouche);
      main.add(this.arme);
    }
    const e = style.echelle ?? 1;
    this.racine.scale.setScalar(e);
    const brasG = this.os.get('LeftArm');
    if (style.drapeau && brasG) brasG.add(ecusson(style.drapeau));
    if (style.brassard !== undefined && brasG) brasG.add(brassard(style.brassard));
    const tete = this.os.get('Head');
    if (tete && style.coiffe === 'foulard' && variante !== 'ennemi_corrompu' && variante.startsWith('ennemi')) tete.add(turban(style.coiffeCouleur ?? 0x8c7b5c));
    const r = Math.random();
    this.repos = r < 0.5 ? 'idle' : r < 0.78 ? 'talk' : 'look';
    this.jouer(this.typeArme === 'aucune' ? 'idle' : this.typeArme === 'pistolet' ? 'pistol_idle' : 'rifle_idle', 0);
    this.melangeur.update(Math.random() * 2);
  }

  private action(c: Clip): AnimationAction | null {
    let a = this.actions.get(c);
    if (!a) {
      const clip = this.gabarit.clips.get(c);
      if (!clip) return null;
      a = this.melangeur.clipAction(clip);
      if (UNE_FOIS.includes(c)) {
        a.setLoop(LoopOnce, 1);
        a.clampWhenFinished = true;
      } else a.setLoop(LoopRepeat, Infinity);
      this.actions.set(c, a);
    }
    return a;
  }

  private jouer(c: Clip, fondu = 0.22, vitesse = 1) {
    const a = this.action(c);
    if (!a) return;
    a.timeScale = vitesse;
    if (this.courante === c) return;
    const avant = this.courante ? this.actions.get(this.courante) : null;
    a.reset();
    a.setEffectiveWeight(1);
    a.play();
    if (avant && fondu > 0) a.crossFadeFrom(avant, fondu, false);
    else if (avant) avant.stop();
    this.courante = c;
  }

  /** Position de la bouche du canon (repère monde). */
  bouche(cible: Vector3): Vector3 {
    if (this.arme) {
      this.arme.updateWorldMatrix(true, false);
      return this.arme.localToWorld(cible.copy(this.bouchelocale));
    }
    return this.racine.localToWorld(cible.set(0.15, 1.35, -0.6));
  }

  tirer() {
    this.dernierTir = this.horloge;
    this.recul = 1;
  }

  animer(dt: number, vitesse: number, accroupi: boolean, pose: PoseHumain, visePitch = 0) {
    this.horloge += dt;
    const arme = this.typeArme;
    const fusil = arme !== 'aucune' && arme !== 'pistolet';
    let mainsLevees = false;
    let mainsTete = false;
    if (pose === 'mort') {
      if (!this.chuteChoisie) this.chuteChoisie = (fusil ? (Math.random() < 0.5 ? 'rifle_death_f' : 'rifle_death_b') : Math.random() < 0.5 ? 'death_f' : 'death_b') as Clip;
      this.jouer(this.chuteChoisie, 0.12);
      if (this.arme && this.horloge > 0) this.arme.visible = false;
    } else {
      this.chuteChoisie = null;
      if (this.arme) this.arme.visible = pose !== 'mains-levees' && pose !== 'a-terre' && !this.armeLachee;
      if (pose === 'a-terre') this.jouer('lie', 0.3);
      else if (pose === 'mains-levees') {
        this.jouer('idle', 0.3);
        mainsLevees = true;
      } else if (pose === 'agenouille') {
        this.jouer('crouch', 0.3);
        mainsTete = true;
      } else if (pose === 'accroupi-peur') this.jouer('cover', 0.3); else if (pose === 'etourdi') this.jouer('stumble', 0.2, 0.7);
      else if (arme === 'aucune') {
        if (vitesse > 2.6) this.jouer('run', 0.2, Math.min(1.4, vitesse / 3.6));
        else if (vitesse > 0.25) this.jouer('walk', 0.25, Math.max(0.6, Math.min(1.5, vitesse / 1.35)));
        else this.jouer(this.repos, 0.35);
      } else if (arme === 'pistolet') {
        const vise = this.horloge - this.dernierTir < 3;
        if (vitesse > 2.6) this.jouer('pistol_run', 0.2, Math.min(1.4, vitesse / 3.6));
        else if (vitesse > 0.25) this.jouer('pistol_walk', 0.25, Math.max(0.6, Math.min(1.5, vitesse / 1.35)));
        else this.jouer(vise ? 'pistol_aim' : 'pistol_idle', 0.25);
      } else {
        const vise = this.horloge - this.dernierTir < 3.5;
        if (accroupi) this.jouer(vitesse > 0.25 ? 'crouch_walk' : 'crouch_aim', 0.25, vitesse > 0.25 ? Math.max(0.6, Math.min(1.4, vitesse / 1.1)) : 1);
        else if (vitesse > 2.8) this.jouer('rifle_run', 0.2, Math.min(1.4, vitesse / 3.8));
        else if (vitesse > 0.25) this.jouer('rifle_walk', 0.25, Math.max(0.6, Math.min(1.5, vitesse / 1.35)));
        else if (this.horloge - this.dernierTir < 0.3) this.jouer('rifle_fire', 0.08);
        else this.jouer(vise ? 'rifle_aim' : 'rifle_idle', 0.25);
      }
    }
    // les personnages lointains sont animés moins souvent (le temps s'accumule)
    this.enAttente += dt;
    // position dans le monde (le tireur du pick-up est attaché à la tourelle)
    const d2 = tmpV.setFromMatrixPosition(this.racine.matrixWorld).distanceToSquared(observateur);
    // niveau de détail : version allégée au-delà de 24 m ; ombres portées seulement de près
    if (this.proche && this.loin) {
      const pres = d2 < 24 * 24;
      this.proche.visible = pres;
      this.loin.visible = !pres;
      this.proche.castShadow = etat.qualite !== 'bas' && d2 < 18 * 18;
      this.loin.castShadow = false;
    }
    const pas = d2 > 70 * 70 ? 4 : d2 > 35 * 35 ? 2 : 1;
    this.tour++;
    if (pas > 1 && this.tour % pas !== 0 && pose !== 'mort') return;
    this.melangeur.update(this.enAttente);
    this.enAttente = 0;
    // retouches après l'animation : visée en hauteur, recul, mains levées
    this.recul = Math.max(0, this.recul - dt * 12);
    const buste = this.os.get('Spine2');
    if (buste && pose === 'normal') {
      buste.rotateX(-Math.max(-0.5, Math.min(0.5, visePitch)) * 0.7 - this.recul * 0.05);
    }
    if (mainsLevees) this.placerBras(POSES_BRAS.haut);
    else if (mainsTete) this.placerBras(POSES_BRAS.tete);
  }

  /** Oriente bras et avant-bras vers les directions voulues (l'os suit son axe +y). */
  private placerBras(p: { bras: Vector3; avant: Vector3 }) {
    this.corps.getWorldQuaternion(qCorps);
    for (const [cote, s] of [['Left', 1], ['Right', -1]] as const) {
      for (const [nom, dir] of [[cote + 'Arm', p.bras], [cote + 'ForeArm', p.avant]] as const) {
        const os = this.os.get(nom);
        if (!os?.parent) continue;
        tmpV.set(dir.x * s, dir.y, dir.z).applyQuaternion(qCorps);
        qA.setFromUnitVectors(AXE_OS, tmpV);
        os.parent.getWorldQuaternion(qB);
        os.quaternion.copy(qB.invert().multiply(qA));
        os.updateMatrixWorld(true);
      }
    }
  }
}
