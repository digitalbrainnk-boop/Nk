// Cours burkinabè : portails et portes en tôle peinte (motifs, partie ajourée),
// hangar couvert de secko, canaris, mortier et pilon, bouilloires en plastique,
// foyer, grenier en banco. Les portails sont dessinés à part (texture peinte)
// et regroupés en un maillage par couleur.
import {
  BoxGeometry,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { coul } from './geometrie';
import type { Constructeur } from './constructeur';
import type { Boite } from './monde';

/** Couleurs de tôle peinte vues dans les quartiers : fond et motifs. */
export const SCHEMAS_PORTAIL: { fond: string; motif: string }[] = [
  { fond: '#2a5ca8', motif: '#f0c43a' }, // bleu et jaune
  { fond: '#2f7a4a', motif: '#ece6d6' }, // vert et blanc
  { fond: '#9a2a24', motif: '#e9d9a8' }, // rouge et crème
  { fond: '#5a6a7a', motif: '#c0392b' }, // gris-bleu et rouge
  { fond: '#d0a030', motif: '#2f5a3a' }, // jaune et vert
  { fond: '#3d86c0', motif: '#f4f4f0' }, // bleu ciel et blanc
  { fond: '#2b2b2e', motif: '#c9a23a' }, // noir et or
];

const textures = new Map<string, CanvasTexture>();

/**
 * Texture d'un battant : cadre, partie haute ajourée (barreaux et pointes, transparente),
 * panneaux à losanges, soleil central, rouille et poussière en bas.
 * `porte` : porte de maison (petite grille en haut, poignée), sinon battant de portail.
 */
function texture(schema: number, porte: boolean): CanvasTexture {
  const cle = `${schema}-${porte}`;
  const deja = textures.get(cle);
  if (deja) return deja;
  const s = SCHEMAS_PORTAIL[schema % SCHEMAS_PORTAIL.length];
  const W = 128;
  const H = 256;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d')!;
  x.fillStyle = s.fond;
  x.fillRect(0, 0, W, H);
  // partie haute ajourée : on efface entre les barreaux
  const hautAjoure = porte ? 0 : 52;
  if (hautAjoure) {
    x.clearRect(8, 8, W - 16, hautAjoure - 8);
    x.fillStyle = s.fond;
    for (let i = 0; i < 9; i++) {
      const bx = 10 + i * ((W - 24) / 8);
      x.fillRect(bx, 8, 4, hautAjoure - 8);
      // pointe de lance
      x.beginPath();
      x.moveTo(bx - 3, 16);
      x.lineTo(bx + 2, 4);
      x.lineTo(bx + 7, 16);
      x.closePath();
      x.fill();
    }
    x.fillStyle = s.motif;
    x.fillRect(8, hautAjoure - 6, W - 16, 6);
    // arc au-dessus des barreaux
    x.strokeStyle = s.motif;
    x.lineWidth = 3;
    x.beginPath();
    x.arc(W / 2, hautAjoure + 4, W / 2 - 14, Math.PI * 1.08, Math.PI * 1.92);
    x.stroke();
  }
  // cadre
  x.strokeStyle = s.motif;
  x.lineWidth = 6;
  x.strokeRect(3, 3, W - 6, H - 6);
  // panneaux en relief avec losanges
  const y0 = hautAjoure + 10;
  const panneaux = porte ? [[14, 24, W - 28, 40]] : [];
  const lignes = porte ? 3 : 3;
  const hp = (H - y0 - 40) / lignes;
  for (let r = 0; r < lignes; r++)
    for (let k = 0; k < 2; k++) panneaux.push([12 + k * ((W - 24) / 2) + 2, y0 + r * hp + 4, (W - 24) / 2 - 4, hp - 8]);
  for (const [px, py, pw, ph] of panneaux) {
    x.fillStyle = 'rgba(0,0,0,0.12)';
    x.fillRect(px, py, pw, ph);
    x.strokeStyle = 'rgba(255,255,255,0.22)';
    x.lineWidth = 2;
    x.strokeRect(px + 1, py + 1, pw - 2, ph - 2);
    x.fillStyle = s.motif;
    x.beginPath();
    x.moveTo(px + pw / 2, py + 6);
    x.lineTo(px + pw - 7, py + ph / 2);
    x.lineTo(px + pw / 2, py + ph - 6);
    x.lineTo(px + 7, py + ph / 2);
    x.closePath();
    x.fill();
    x.fillStyle = s.fond;
    x.beginPath();
    x.arc(px + pw / 2, py + ph / 2, Math.min(pw, ph) * 0.12, 0, Math.PI * 2);
    x.fill();
  }
  // soleil (demi-cercle à rayons) sur la traverse du milieu
  const ys = y0 + hp * 1.5;
  x.fillStyle = s.motif;
  x.fillRect(8, ys - 3, W - 16, 6);
  if (!porte) {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI + (i / 8) * Math.PI;
      x.fillRect(W / 2 + Math.cos(a) * 14 - 1.5, ys + Math.sin(a) * 14 - 1.5, 3, 3);
    }
  }
  if (porte) {
    // petite grille d'aération en haut et poignée
    x.clearRect(26, 30, W - 52, 26);
    x.fillStyle = s.fond;
    for (let i = 0; i < 6; i++) x.fillRect(28 + i * ((W - 60) / 5), 30, 3, 26);
    x.fillStyle = '#d8d4c8';
    x.fillRect(W - 22, H * 0.52, 8, 14);
  }
  // rouille, poussière de latérite en bas, rayures
  const g = x.createLinearGradient(0, H * 0.78, 0, H);
  g.addColorStop(0, 'rgba(120,60,30,0)');
  g.addColorStop(1, 'rgba(120,60,30,0.55)');
  x.fillStyle = g;
  x.fillRect(0, H * 0.78, W, H * 0.22);
  for (let i = 0; i < 260; i++) {
    const a = Math.random();
    x.fillStyle = a < 0.5 ? 'rgba(90,45,20,0.25)' : 'rgba(255,255,255,0.08)';
    x.fillRect(Math.random() * W, hautAjoure + Math.random() * (H - hautAjoure), 1 + Math.random() * 2, 1);
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 2;
  textures.set(cle, t);
  return t;
}

/** Géométries peintes en attente (une liste par schéma et par type). */
export type DecorsPeints = Map<string, BufferGeometry[]>;

/** Battant de portail ou de porte, posé pour de bon au moment de finaliser le niveau. */
export interface BattantEnAttente {
  hx: number;
  hz: number;
  axeMur: 'x' | 'z';
  sens: 1 | -1;
  cote: 1 | -1;
  largeur: number;
  hauteur: number;
  schema: number;
  porte: boolean;
  decal: number;
  boite: Boite;
}

/**
 * Battant ouvert à 90° vers l'intérieur, charnière en (hx, hz).
 * axeMur : direction du mur ('x' ou 'z') ; sens : côté où le battant s'ouvre (±1 selon la normale) ;
 * cote : direction le long du mur qui s'éloigne de l'ouverture (pour le rabattre contre le mur si besoin).
 */
export function battant(c: Constructeur, hx: number, hz: number, axeMur: 'x' | 'z', sens: 1 | -1, cote: 1 | -1, largeur: number, hauteur: number, schema: number, porte: boolean, decal = 0) {
  const ep = 0.045;
  let boite: Boite;
  if (axeMur === 'x') {
    const cz = hz + sens * (largeur / 2 + decal);
    boite = { x0: hx - ep, y0: 0, z0: cz - largeur / 2, x1: hx + ep, y1: hauteur, z1: cz + largeur / 2, genre: 'mur', actif: true };
  } else {
    const cx = hx + sens * (largeur / 2 + decal);
    boite = { x0: cx - largeur / 2, y0: 0, z0: hz - ep, x1: cx + largeur / 2, y1: hauteur, z1: hz + ep, genre: 'mur', actif: true };
  }
  c.boites.push(boite);
  c.battants.push({ hx, hz, axeMur, sens, cote, largeur, hauteur, schema, porte, decal, boite });
}

/**
 * Pose les battants : ouverts à 90° quand l'espace derrière leur bout est libre, sinon rabattus
 * à plat contre le mur (sinon un battant pourrait fermer l'accès à une cour ou à une pièce).
 */
export function poserBattants(c: Constructeur) {
  const ep = 0.045;
  for (const b of c.battants) {
    const bout = b.decal + b.largeur;
    // zone de 0,95 m derrière le bout du battant, sur 0,9 m de large
    let zx0: number, zx1: number, zz0: number, zz1: number;
    if (b.axeMur === 'x') {
      const z0 = b.hz + b.sens * bout;
      const z1 = b.hz + b.sens * (bout + 0.95);
      [zx0, zx1, zz0, zz1] = [b.hx - 0.45, b.hx + 0.45, Math.min(z0, z1), Math.max(z0, z1)];
    } else {
      const x0 = b.hx + b.sens * bout;
      const x1 = b.hx + b.sens * (bout + 0.95);
      [zx0, zx1, zz0, zz1] = [Math.min(x0, x1), Math.max(x0, x1), b.hz - 0.45, b.hz + 0.45];
    }
    const gene = c.boites.some((o) => o !== b.boite && o.actif !== false && o.y0 < 1.5 && o.y1 > 0.35 && o.x0 < zx1 && o.x1 > zx0 && o.z0 < zz1 && o.z1 > zz0);
    const y = 0.04 + b.hauteur / 2;
    let g: BufferGeometry;
    const bo = b.boite;
    if (!gene) {
      if (b.axeMur === 'x') {
        g = new BoxGeometry(ep, b.hauteur, b.largeur);
        g.applyMatrix4(new Matrix4().makeTranslation(b.hx, y, (bo.z0 + bo.z1) / 2));
      } else {
        g = new BoxGeometry(b.largeur, b.hauteur, ep);
        g.applyMatrix4(new Matrix4().makeTranslation((bo.x0 + bo.x1) / 2, y, b.hz));
      }
      // points de navigation autour du bout : la grille est trop lâche pour trouver seule
      // le passage entre un battant ouvert et le mur d'en face
      const loin = bout + 0.55;
      const milieu = b.decal + b.largeur * 0.55;
      for (const [long, lat] of [[loin, 0], [loin, 0.6], [loin, -0.6], [milieu, 0.6], [milieu, -0.6]]) {
        if (b.axeMur === 'x') c.navExtra.push({ x: b.hx + lat, y: 0, z: b.hz + b.sens * long });
        else c.navExtra.push({ x: b.hx + b.sens * long, y: 0, z: b.hz + lat });
      }
    } else {
      // rabattu contre la face intérieure du mur, du côté opposé à l'ouverture
      const d = b.decal + 0.1;
      if (b.axeMur === 'x') {
        const cx = b.hx + b.cote * (b.largeur / 2);
        const cz = b.hz + b.sens * d;
        Object.assign(bo, { x0: cx - b.largeur / 2, x1: cx + b.largeur / 2, z0: cz - ep, z1: cz + ep });
        g = new BoxGeometry(b.largeur, b.hauteur, ep);
        g.applyMatrix4(new Matrix4().makeTranslation(cx, y, cz));
      } else {
        const cz = b.hz + b.cote * (b.largeur / 2);
        const cx = b.hx + b.sens * d;
        Object.assign(bo, { x0: cx - ep, x1: cx + ep, z0: cz - b.largeur / 2, z1: cz + b.largeur / 2 });
        g = new BoxGeometry(ep, b.hauteur, b.largeur);
        g.applyMatrix4(new Matrix4().makeTranslation(cx, y, cz));
      }
    }
    const cle = `${b.schema}-${b.porte}`;
    const liste = c.decorsPeints.get(cle) ?? [];
    liste.push(g);
    c.decorsPeints.set(cle, liste);
  }
  c.battants.length = 0;
}

/** Regroupe les battants peints en un maillage par couleur. */
export function maillagesPeints(decors: DecorsPeints, ombres: boolean, groupe: Group) {
  for (const [cle, geoms] of decors) {
    if (!geoms.length) continue;
    const [schema, porte] = cle.split('-');
    const fusion = mergeGeometries(geoms, false);
    for (const g of geoms) g.dispose();
    if (!fusion) continue;
    const m = new Mesh(
      fusion,
      new MeshStandardMaterial({ map: texture(Number(schema), porte === 'true'), metalness: 0.35, roughness: 0.55, alphaTest: 0.5, side: DoubleSide }),
    );
    m.castShadow = ombres;
    m.receiveShadow = ombres;
    m.matrixAutoUpdate = false;
    m.name = 'portails-peints';
    groupe.add(m);
  }
}

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** Vrai si le rectangle ne touche aucun mur, objet ou couvert déjà posé (au niveau du sol). */
export function zoneLibre(c: Constructeur, r: Rect, marge = 0.3): boolean {
  if (r.x0 < c.limites.x0 + 1 || r.z0 < c.limites.z0 + 1 || r.x1 > c.limites.x1 - 1 || r.z1 > c.limites.z1 - 1) return false;
  for (const b of c.boites) {
    if (b.y0 > 2 || b.y1 < 0.1) continue;
    if (b.x1 + marge > r.x0 && b.x0 - marge < r.x1 && b.z1 + marge > r.z0 && b.z0 - marge < r.z1) return false;
  }
  // garder dégagé le devant des portes et des portails
  for (const p of c.passages) {
    const dx = Math.max(r.x0 - p.x, 0, p.x - r.x1);
    const dz = Math.max(r.z0 - p.z, 0, p.z - r.z1);
    if (dx * dx + dz * dz < 1.9 * 1.9) return false;
  }
  return true;
}

/** Hangar (apatam) : quatre poteaux en bois et toit plat de secko (tiges de mil tressées). */
export function hangar(c: Constructeur, x0: number, z0: number, x1: number, z1: number, h = 2.3) {
  c.sur('bois', () => {
    for (const [x, z] of [[x0, z0], [x1, z0], [x0, z1], [x1, z1]]) c.bloc(x - 0.07, 0, z - 0.07, x + 0.07, h, z + 0.07, 0x6e5232, 'mur');
    // traverses
    c.t.boite(x0 - 0.05, h - 0.12, z0 - 0.05, x1 + 0.05, h, z0 + 0.05, coul(0x5e4428));
    c.t.boite(x0 - 0.05, h - 0.12, z1 - 0.05, x1 + 0.05, h, z1 + 0.05, coul(0x5e4428));
  });
  c.sur('herbe', () => {
    c.t.boite(x0 - 0.35, h, z0 - 0.35, x1 + 0.35, h + 0.1, z1 + 0.35, c.couleur(0xc8a860, 0.05), false);
    c.t.boite(x0 - 0.15, h + 0.1, z0 - 0.15, x1 + 0.15, h + 0.18, z1 + 0.15, c.couleur(0xb89850, 0.05), false);
  });
}

/** Canari (jarre en terre cuite) avec couvercle. */
export function canari(c: Constructeur, x: number, z: number, taille = 1) {
  const terre = c.couleur(c.choix([0x9a5a3a, 0x8a4c30, 0xa86a44]), 0.05);
  c.sur('banco', () => {
    c.t.geometrie(new SphereGeometry(0.32 * taille, 14, 10), new Matrix4().compose(new Vector3(x, 0.3 * taille, z), new Quaternion(), new Vector3(1, 0.92, 1)), terre);
    c.t.geometrie(new CylinderGeometry(0.15 * taille, 0.18 * taille, 0.1 * taille, 12), new Matrix4().makeTranslation(x, 0.6 * taille, z), terre.clone().multiplyScalar(0.92));
  });
  c.sur('bois', () => c.t.geometrie(new CylinderGeometry(0.19 * taille, 0.19 * taille, 0.025, 12), new Matrix4().makeTranslation(x, 0.66 * taille, z), coul(0x7a5a3a)));
  c.boites.push({ x0: x - 0.3 * taille, y0: 0, z0: z - 0.3 * taille, x1: x + 0.3 * taille, y1: 0.65 * taille, z1: z + 0.3 * taille, genre: 'couvert', actif: true });
}

/** Mortier en bois et son pilon appuyé contre lui. */
export function mortier(c: Constructeur, x: number, z: number) {
  c.sur('bois', () => {
    c.t.geometrie(new CylinderGeometry(0.23, 0.17, 0.62, 14), new Matrix4().makeTranslation(x, 0.31, z), c.couleur(0x7a5634));
    c.t.geometrie(new CylinderGeometry(0.17, 0.17, 0.02, 14), new Matrix4().makeTranslation(x, 0.62, z), coul(0x3a2a1a));
    const m = new Matrix4().compose(new Vector3(x + 0.18, 0.78, z), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.28), new Vector3(1, 1, 1));
    c.t.geometrie(new CylinderGeometry(0.035, 0.045, 1.6, 8), m, coul(0x9a7a52));
  });
  c.boites.push({ x0: x - 0.24, y0: 0, z0: z - 0.24, x1: x + 0.24, y1: 0.62, z1: z + 0.24, genre: 'couvert', actif: true });
}

/** Bouilloire en plastique coloré (pour les ablutions et le thé). */
export function bouilloire(c: Constructeur, x: number, z: number) {
  const col = c.couleur(c.choix([0x2a7ad0, 0xd03a2a, 0x2aa04a, 0xe0b020, 0xd04a9a]), 0.04);
  c.sur('lisse', () => {
    c.t.geometrie(new CylinderGeometry(0.08, 0.11, 0.2, 12), new Matrix4().makeTranslation(x, 0.1, z), col);
    c.t.geometrie(new SphereGeometry(0.08, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new Matrix4().makeTranslation(x, 0.2, z), col);
    const bec = new Matrix4().compose(new Vector3(x + 0.12, 0.16, z), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -0.9), new Vector3(1, 1, 1));
    c.t.geometrie(new CylinderGeometry(0.012, 0.022, 0.16, 6), bec, col);
  });
}

/** Foyer : trois pierres et une marmite noire. */
export function foyer(c: Constructeur, x: number, z: number) {
  c.sur('beton', () => {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      c.t.geometrie(new SphereGeometry(0.11, 8, 6), new Matrix4().compose(new Vector3(x + Math.cos(a) * 0.2, 0.07, z + Math.sin(a) * 0.2), new Quaternion(), new Vector3(1, 0.75, 1)), c.couleur(0x6a645c));
    }
  });
  c.sur('metal', () => {
    c.t.geometrie(new SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), new Matrix4().makeTranslation(x, 0.36, z), coul(0x1c1c1c));
    c.t.geometrie(new CylinderGeometry(0.2, 0.22, 0.06, 12), new Matrix4().makeTranslation(x, 0.38, z), coul(0x242424));
  });
  // cendres
  c.sur('sol', () => c.t.geometrie(new CylinderGeometry(0.4, 0.4, 0.01, 12), new Matrix4().makeTranslation(x, 0.006, z), coul(0x3a3632)));
}

/** Grenier en banco à toit de paille conique. */
export function grenier(c: Constructeur, x: number, z: number) {
  c.sur('banco', () => c.t.geometrie(new CylinderGeometry(0.85, 0.95, 1.9, 16), new Matrix4().makeTranslation(x, 0.95, z), c.couleur(0xa0704a)));
  c.sur('herbe', () => c.t.geometrie(new ConeGeometry(1.15, 1.1, 16), new Matrix4().makeTranslation(x, 2.45, z), c.couleur(0xc0a060)));
  c.boites.push({ x0: x - 0.9, y0: 0, z0: z - 0.9, x1: x + 0.9, y1: 1.9, z1: z + 0.9, genre: 'mur', actif: true });
}

/**
 * Aménage une cour : hangar, canaris, mortier, foyer, bouilloires, parfois un grenier,
 * une moto garée et des animaux. Ne pose rien sur ce qui existe déjà.
 */
export function amenagerCour(c: Constructeur, x0: number, z0: number, x1: number, z1: number, opts: { rural?: boolean } = {}) {
  const tenter = (l: number, p: number, f: (x: number, z: number) => void, essais = 14) => {
    for (let k = 0; k < essais; k++) {
      const x = x0 + 1 + l / 2 + c.alea() * Math.max(0.1, x1 - x0 - 2 - l);
      const z = z0 + 1 + p / 2 + c.alea() * Math.max(0.1, z1 - z0 - 2 - p);
      if (zoneLibre(c, { x0: x - l / 2, z0: z - p / 2, x1: x + l / 2, z1: z + p / 2 })) {
        f(x, z);
        return true;
      }
    }
    return false;
  };
  // hangar avec, dessous, une moto garée
  tenter(4.2, 3.4, (x, z) => {
    hangar(c, x - 1.8, z - 1.4, x + 1.8, z + 1.4);
    if (c.alea() < 0.75) {
      c.placesMotos.push({ x, z: z + 0.2, yaw: c.alea() < 0.5 ? Math.PI / 2 : -Math.PI / 2 });
      // place réservée (inactive pour les collisions : la moto pose sa propre boîte)
      c.boites.push({ x0: x - 1, y0: 0, z0: z - 0.3, x1: x + 1, y1: 1, z1: z + 0.7, genre: 'couvert', actif: false });
    }
  });
  // coin cuisine : canaris, foyer, mortier, bouilloires
  tenter(2.4, 1.4, (x, z) => {
    canari(c, x - 0.7, z, 1);
    canari(c, x + 0.05, z + 0.1, 0.8);
    bouilloire(c, x + 0.7, z - 0.25);
    if (c.alea() < 0.6) bouilloire(c, x + 0.85, z + 0.2);
  });
  tenter(1.2, 1.2, (x, z) => foyer(c, x, z));
  tenter(1.0, 1.0, (x, z) => mortier(c, x, z));
  if (opts.rural || c.alea() < 0.3) tenter(2.2, 2.2, (x, z) => grenier(c, x, z));
  // animaux de la cour
  const r = 2.6;
  tenter(r * 2, r * 2, (x, z) => {
    const especes = c.alea() < 0.5 ? ['chevre', 'chevre', 'poule', 'poule'] : c.alea() < 0.5 ? ['mouton', 'chevre', 'poule'] : ['poule', 'poule', 'poule', 'chevre'];
    c.zonesAnimaux.push({ x, z, r, especes: especes as EspeceAnimal[] });
  }, 10);
}

export type EspeceAnimal = 'chevre' | 'mouton' | 'poule' | 'ane' | 'vache';
