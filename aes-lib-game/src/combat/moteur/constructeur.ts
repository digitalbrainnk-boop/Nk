// Outils pour construire un niveau : murs avec portes et fenêtres, étages,
// escaliers, décors (arbres, caisses, sacs de sable, épaves, étals…).
// Tout est regroupé en un seul maillage et un monde de collisions.
import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  BufferAttribute,
  Quaternion,
  Vector3,
  type Group,
} from 'three';
import { Tampon, varier, coul } from './geometrie';
import { Monde, type Boite, type GenreBoite, type Limites, type Point3, type Sol } from './monde';

export interface Palette {
  sol: number[];
  route: number;
  murs: number[];
  toits: number[];
  feuillage: number[];
  tronc: number;
  /** Arbres type acacia (couronne plate) plutôt que manguiers ronds. */
  acacia: boolean;
}

export const PALETTES: Record<string, Palette> = {
  laterite: { sol: [0xa4532e, 0x9a4b2a, 0xb0603a, 0x8f4a2c], route: 0x5a4a42, murs: [0xc9a27a, 0xd8c29a, 0xb98a5e, 0xe0d2b4, 0xa86a45], toits: [0x7d6b5d, 0x8c3b2a, 0x5f6a70], feuillage: [0x3f6b2e, 0x4c7a33, 0x35602a], tronc: 0x5a3d28, acacia: false },
  sahel: { sol: [0xc59a62, 0xb98d58, 0xd2a86e, 0xaa8150], route: 0x6b5a48, murs: [0xc8a172, 0xb9905f, 0xd6b789, 0xa77c52], toits: [0x8a6a4c, 0x6d5a48], feuillage: [0x6b7a3a, 0x7d8442, 0x5d6b33], tronc: 0x5e4630, acacia: true },
  desert: { sol: [0xd9b97f, 0xe3c48b, 0xcfae73, 0xc8a46a], route: 0x8a7458, murs: [0xc9a57a, 0xd8b98a, 0xbf9566], toits: [0x9a7b58, 0x7a6550], feuillage: [0x6f7c3c, 0x7f8a45], tronc: 0x6a4e34, acacia: true },
  verdure: { sol: [0x6f7f3a, 0x7d6a3a, 0x5f7034, 0x8a6a3e], route: 0x4f4640, murs: [0xc4a37e, 0xd4c3a2, 0xb48a64, 0xe2d6bd], toits: [0x7a3a2a, 0x6a6e70, 0x8c4a30], feuillage: [0x2f6b2a, 0x3c7d32, 0x2a5a26], tronc: 0x4e3524, acacia: false },
  fleuve: { sol: [0x9c7a52, 0x8f6f4a, 0xa8865c, 0x7f6a48], route: 0x55493f, murs: [0xcdb08a, 0xdcc8a6, 0xb99568, 0xe6dcc6], toits: [0x6a6e72, 0x8a4a33, 0x7d6b5d], feuillage: [0x3a6e30, 0x4a7d38, 0x2f5e2a], tronc: 0x553a26, acacia: false },
};

export function paletteDuDecor(decor: string): Palette {
  if (decor.includes('desert') || decor === 'dunes') return PALETTES.desert;
  if (decor === 'sahel') return PALETTES.sahel;
  if (decor === 'verdure' || decor === 'savane-foret' || decor === 'falaises') return PALETTES.verdure;
  if (decor.includes('fleuve')) return PALETTES.fleuve;
  return PALETTES.laterite;
}

export interface Ouverture {
  /** Distance du début du mur au centre de l'ouverture. */
  centre: number;
  largeur: number;
  bas: number;
  haut: number;
}
export const porte = (centre: number, largeur = 1.4): Ouverture => ({ centre, largeur, bas: 0, haut: 2.25 });
export const fenetre = (centre: number, largeur = 1.2): Ouverture => ({ centre, largeur, bas: 1.05, haut: 2.1 });

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

/** Découpe un rectangle en morceaux qui évitent les trous. */
export function decouper(r: Rect, trous: Rect[]): Rect[] {
  const xs = new Set<number>([r.x0, r.x1]);
  for (const t of trous) {
    if (t.x0 > r.x0 && t.x0 < r.x1) xs.add(t.x0);
    if (t.x1 > r.x0 && t.x1 < r.x1) xs.add(t.x1);
  }
  const bornes = [...xs].sort((a, b) => a - b);
  const res: Rect[] = [];
  for (let i = 0; i < bornes.length - 1; i++) {
    const xa = bornes[i];
    const xb = bornes[i + 1];
    const mx = (xa + xb) / 2;
    const coupes = trous.filter((t) => t.x0 < mx && t.x1 > mx).map((t) => [Math.max(r.z0, t.z0), Math.min(r.z1, t.z1)] as const).sort((a, b) => a[0] - b[0]);
    let z = r.z0;
    for (const [za, zb] of coupes) {
      if (za > z) res.push({ x0: xa, z0: z, x1: xb, z1: za });
      z = Math.max(z, zb);
    }
    if (z < r.z1) res.push({ x0: xa, z0: z, x1: xb, z1: r.z1 });
  }
  return res;
}

export class Constructeur {
  readonly t = new Tampon();
  readonly boites: Boite[] = [];
  readonly sols: Sol[] = [];
  readonly navExtra: Point3[] = [];
  readonly materiau = new MeshLambertMaterial({ vertexColors: true });
  readonly animes: Group[] = [];

  constructor(
    readonly limites: Limites,
    readonly palette: Palette,
    readonly alea: () => number,
  ) {}

  choix<T>(liste: T[]): T {
    return liste[Math.floor(this.alea() * liste.length) % liste.length];
  }
  couleur(c: number | Color, ampleur = 0.06): Color {
    return varier(typeof c === 'number' ? coul(c) : c, this.alea, ampleur);
  }

  bloc(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, couleur: number | Color, genre: GenreBoite | null = 'mur') {
    const a = Math.min(x0, x1);
    const b = Math.max(x0, x1);
    const c = Math.min(z0, z1);
    const d = Math.max(z0, z1);
    // la face du dessous n'est utile que pour ce qui est en hauteur (plafonds, dalles, toits)
    this.t.boite(a, y0, c, b, y1, d, this.couleur(couleur, 0.03), y0 < 0.05);
    if (genre) this.boites.push({ x0: a, y0, z0: c, x1: b, y1, z1: d, genre, actif: true });
  }

  /** Dalle d'étage (sol marchable + plafond de l'étage du dessous). */
  dalle(x0: number, z0: number, x1: number, z1: number, y: number, couleur: number, trous: Rect[] = [], epaisseur = 0.25) {
    for (const r of decouper({ x0, z0, x1, z1 }, trous)) {
      this.bloc(r.x0, y - epaisseur, r.z0, r.x1, y, r.z1, couleur, 'sol');
      this.sols.push({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, y });
    }
  }

  /** Mur droit (aligné sur un axe) avec portes et fenêtres. */
  mur(ax: number, az: number, bx: number, bz: number, yBase: number, hauteur: number, ep: number, couleur: number, ouvertures: Ouverture[] = [], genre: GenreBoite = 'mur') {
    const enX = Math.abs(bz - az) < 1e-6;
    const long = enX ? Math.abs(bx - ax) : Math.abs(bz - az);
    const sens = enX ? Math.sign(bx - ax) || 1 : Math.sign(bz - az) || 1;
    const point = (s: number) => (enX ? { x: ax + sens * s, z: az } : { x: ax, z: az + sens * s });
    const piece = (s0: number, s1: number, y0: number, y1: number) => {
      if (s1 - s0 < 0.02 || y1 - y0 < 0.02) return;
      const p0 = point(s0);
      const p1 = point(s1);
      const e = ep / 2;
      if (enX) this.bloc(p0.x, y0, az - e, p1.x, y1, az + e, couleur, genre);
      else this.bloc(ax - e, y0, p0.z, ax + e, y1, p1.z, couleur, genre);
    };
    const ouv = [...ouvertures].sort((a, b) => a.centre - b.centre);
    let s = 0;
    for (const o of ouv) {
      const d = Math.max(0, o.centre - o.largeur / 2);
      const f = Math.min(long, o.centre + o.largeur / 2);
      piece(s, d, yBase, yBase + hauteur);
      piece(d, f, yBase, yBase + o.bas);
      piece(d, f, yBase + o.haut, yBase + hauteur);
      if (o.bas < 0.3) {
        const c = point(o.centre);
        const nx = enX ? 0 : 1;
        const nz = enX ? 1 : 0;
        this.navExtra.push({ x: c.x, y: yBase, z: c.z }, { x: c.x + nx * 0.9, y: yBase, z: c.z + nz * 0.9 }, { x: c.x - nx * 0.9, y: yBase, z: c.z - nz * 0.9 });
      } else {
        // appui de fenêtre plus foncé
        const p0 = point(d);
        const p1 = point(f);
        const e = ep / 2 + 0.04;
        const c = coul(couleur).multiplyScalar(0.7);
        if (enX) this.t.boite(p0.x, yBase + o.bas - 0.06, az - e, p1.x, yBase + o.bas, az + e, c);
        else this.t.boite(ax - e, yBase + o.bas - 0.06, p0.z, ax + e, yBase + o.bas, p1.z, c);
      }
      s = f;
    }
    piece(s, long, yBase, yBase + hauteur);
  }

  /** Escalier droit : marches (collision) + rampe douce pour marcher. */
  escalier(x0: number, x1: number, z0: number, z1: number, axe: 'x' | 'z', yBas: number, yHaut: number, montee: 1 | -1, couleur: number) {
    const long = axe === 'x' ? x1 - x0 : z1 - z0;
    const n = Math.max(2, Math.round((yHaut - yBas) / 0.2));
    const hm = (yHaut - yBas) / n;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * long;
      const b = ((i + 1) / n) * long;
      const h = yBas + (i + 1) * hm;
      const [s0, s1] = montee === 1 ? [a, b] : [long - b, long - a];
      if (axe === 'x') this.bloc(x0 + s0, yBas, z0, x0 + s1, h, z1, i % 2 ? couleur : coul(couleur).multiplyScalar(0.93), 'sol');
      else this.bloc(x0, yBas, z0 + s0, x1, h, z0 + s1, i % 2 ? couleur : coul(couleur).multiplyScalar(0.93), 'sol');
    }
    this.sols.push({ x0, z0, x1, z1, y: yHaut, rampe: { axe, y0: montee === 1 ? yBas : yHaut, y1: montee === 1 ? yHaut : yBas } });
    const m = 0.6;
    if (axe === 'x') {
      const zc = (z0 + z1) / 2;
      const bas = montee === 1 ? x0 : x1;
      const haut = montee === 1 ? x1 : x0;
      this.navExtra.push({ x: bas - montee * m, y: yBas, z: zc }, { x: haut + montee * m, y: yHaut, z: zc });
    } else {
      const xc = (x0 + x1) / 2;
      const bas = montee === 1 ? z0 : z1;
      const haut = montee === 1 ? z1 : z0;
      this.navExtra.push({ x: xc, y: yBas, z: bas - montee * m }, { x: xc, y: yHaut, z: haut + montee * m });
    }
  }

  /** Bâtiment simple d'un niveau, toit-terrasse avec acrotère. */
  maison(x0: number, z0: number, x1: number, z1: number, opts: { hauteur?: number; portes?: { cote: 'n' | 's' | 'e' | 'o'; pos: number }[]; fenetres?: boolean; couleur?: number; toit?: number; cloison?: boolean } = {}) {
    const h = opts.hauteur ?? 3.2;
    const c = opts.couleur ?? this.choix(this.palette.murs);
    const ep = 0.28;
    const ouvertures: Record<'n' | 's' | 'e' | 'o', Ouverture[]> = { n: [], s: [], e: [], o: [] };
    for (const p of opts.portes ?? []) {
      const long = p.cote === 'n' || p.cote === 's' ? x1 - x0 : z1 - z0;
      ouvertures[p.cote].push(porte(Math.max(1, Math.min(long - 1, p.pos * long))));
    }
    if (opts.fenetres !== false) {
      for (const cote of ['n', 's', 'e', 'o'] as const) {
        const long = cote === 'n' || cote === 's' ? x1 - x0 : z1 - z0;
        const nb = Math.floor(long / 4);
        for (let i = 0; i < nb; i++) {
          const centre = ((i + 0.5) / nb) * long;
          if (ouvertures[cote].some((o) => Math.abs(o.centre - centre) < 1.6)) continue;
          ouvertures[cote].push(fenetre(centre, 1));
        }
      }
    }
    this.mur(x0, z1, x1, z1, 0, h, ep, c, ouvertures.s);
    this.mur(x0, z0, x1, z0, 0, h, ep, c, ouvertures.n);
    this.mur(x0, z0 + ep / 2, x0, z1 - ep / 2, 0, h, ep, c, ouvertures.o);
    this.mur(x1, z0 + ep / 2, x1, z1 - ep / 2, 0, h, ep, c, ouvertures.e);
    // sol intérieur un peu plus clair et toit
    this.t.boite(x0 + ep / 2, 0, z0 + ep / 2, x1 - ep / 2, 0.03, z1 - ep / 2, this.couleur(0x8c7a66));
    const toit = opts.toit ?? this.choix(this.palette.toits);
    this.bloc(x0 - 0.1, h, z0 - 0.1, x1 + 0.1, h + 0.22, z1 + 0.1, toit, 'sol');
    this.sols.push({ x0: x0 - 0.1, z0: z0 - 0.1, x1: x1 + 0.1, z1: z1 + 0.1, y: h + 0.22 });
    this.bloc(x0 - 0.1, h + 0.22, z0 - 0.1, x1 + 0.1, h + 0.6, z0 + 0.12, c, null);
    this.bloc(x0 - 0.1, h + 0.22, z1 - 0.12, x1 + 0.1, h + 0.6, z1 + 0.1, c, null);
    this.bloc(x0 - 0.1, h + 0.22, z0, x0 + 0.12, h + 0.6, z1, c, null);
    this.bloc(x1 - 0.12, h + 0.22, z0, x1 + 0.1, h + 0.6, z1, c, null);
    if (opts.cloison && x1 - x0 > 7) {
      const xm = (x0 + x1) / 2;
      this.mur(xm, z0 + ep, xm, z1 - ep, 0, h, 0.2, c, [porte((z1 - z0) / 2 - ep, 1.2)]);
    }
  }

  /** Mur d'enceinte avec portail. */
  enceinte(x0: number, z0: number, x1: number, z1: number, hauteur: number, couleur: number, portails: { cote: 'n' | 's' | 'e' | 'o'; pos: number; largeur?: number }[]) {
    const ouv = (cote: 'n' | 's' | 'e' | 'o', long: number) =>
      portails.filter((p) => p.cote === cote).map((p) => ({ centre: p.pos * long, largeur: p.largeur ?? 3.2, bas: 0, haut: hauteur + 1 }));
    this.mur(x0, z1, x1, z1, 0, hauteur, 0.35, couleur, ouv('s', x1 - x0));
    this.mur(x0, z0, x1, z0, 0, hauteur, 0.35, couleur, ouv('n', x1 - x0));
    this.mur(x0, z0, x0, z1, 0, hauteur, 0.35, couleur, ouv('o', z1 - z0));
    this.mur(x1, z0, x1, z1, 0, hauteur, 0.35, couleur, ouv('e', z1 - z0));
  }

  route(x0: number, z0: number, x1: number, z1: number, couleur = this.palette.route) {
    this.t.boite(Math.min(x0, x1), 0, Math.min(z0, z1), Math.max(x0, x1), 0.035, Math.max(z0, z1), this.couleur(couleur, 0.04));
  }

  // ---------------- décors ----------------

  caisse(x: number, z: number, taille = 1, y = 0) {
    const h = taille * 0.9;
    this.bloc(x - taille / 2, y, z - taille / 2, x + taille / 2, y + h, z + taille / 2, this.choix([0x7a5a3a, 0x6b5034, 0x5c6b44]), 'couvert');
    this.t.boite(x - taille / 2 - 0.02, y + h * 0.45, z - taille / 2 - 0.02, x + taille / 2 + 0.02, y + h * 0.55, z + taille / 2 + 0.02, coul(0x3f3324));
  }

  sacs(x: number, z: number, longueur: number, axe: 'x' | 'z', y = 0) {
    const n = Math.max(1, Math.round(longueur / 0.6));
    const l = longueur / n;
    for (let rang = 0; rang < 3; rang++) {
      for (let i = 0; i < n; i++) {
        const decal = rang % 2 ? l / 2 : 0;
        const s = -longueur / 2 + i * l + decal;
        if (s + l > longueur / 2 + 0.01) continue;
        const c = this.couleur(this.choix([0xb59a6a, 0xa68b5e, 0xc2a876]), 0.05);
        const y0 = y + rang * 0.36;
        if (axe === 'x') this.t.boite(x + s + 0.03, y0, z - 0.32, x + s + l - 0.03, y0 + 0.34, z + 0.32, c);
        else this.t.boite(x - 0.32, y0, z + s + 0.03, x + 0.32, y0 + 0.34, z + s + l - 0.03, c);
      }
    }
    if (axe === 'x') this.boites.push({ x0: x - longueur / 2, y0: y, z0: z - 0.34, x1: x + longueur / 2, y1: y + 1.08, z1: z + 0.34, genre: 'couvert', actif: true });
    else this.boites.push({ x0: x - 0.34, y0: y, z0: z - longueur / 2, x1: x + 0.34, y1: y + 1.08, z1: z + longueur / 2, genre: 'couvert', actif: true });
  }

  baril(x: number, z: number, couleur?: number) {
    const m = new Matrix4().makeTranslation(x, 0.45, z);
    this.t.geometrie(new CylinderGeometry(0.3, 0.3, 0.9, 8), m, this.couleur(couleur ?? this.choix([0x2f5d7a, 0x7a2f2a, 0x3d5a3a, 0x8a7a3a])));
    this.boites.push({ x0: x - 0.3, y0: 0, z0: z - 0.3, x1: x + 0.3, y1: 0.9, z1: z + 0.3, genre: 'couvert', actif: true });
  }

  arbre(x: number, z: number, taille = 1) {
    const h = (2.2 + this.alea() * 1.5) * taille;
    const m = new Matrix4().makeTranslation(x, h / 2, z);
    this.t.geometrie(new CylinderGeometry(0.16 * taille, 0.26 * taille, h, 6), m, this.couleur(this.palette.tronc));
    const f = this.couleur(this.choix(this.palette.feuillage), 0.1);
    if (this.palette.acacia) {
      const g = new IcosahedronGeometry(1.9 * taille, 0);
      const mm = new Matrix4().compose(new Vector3(x, h + 0.35 * taille, z), new Quaternion(), new Vector3(1.25, 0.32, 1.25));
      this.t.geometrie(g, mm, f);
    } else {
      const g = new IcosahedronGeometry(1.7 * taille, 0);
      const mm = new Matrix4().compose(new Vector3(x, h + 0.8 * taille, z), new Quaternion(), new Vector3(1, 0.85, 1));
      this.t.geometrie(g, mm, f);
      const g2 = new IcosahedronGeometry(1.1 * taille, 0);
      this.t.geometrie(g2, new Matrix4().makeTranslation(x + 0.8 * taille, h + 0.3 * taille, z - 0.4 * taille), f.clone().multiplyScalar(0.9));
    }
    this.boites.push({ x0: x - 0.25 * taille, y0: 0, z0: z - 0.25 * taille, x1: x + 0.25 * taille, y1: h, z1: z + 0.25 * taille, genre: 'mur', actif: true });
  }

  buisson(x: number, z: number) {
    const g = new IcosahedronGeometry(0.6 + this.alea() * 0.4, 0);
    this.t.geometrie(g, new Matrix4().compose(new Vector3(x, 0.35, z), new Quaternion(), new Vector3(1, 0.7, 1)), this.couleur(this.choix(this.palette.feuillage), 0.12));
  }

  /** Épave de voiture (couvert bas). */
  epave(x: number, z: number, axe: 'x' | 'z', couleur?: number) {
    const c = couleur ?? this.choix([0x6a6e70, 0x8a3a2a, 0x3a4a5a, 0xa89a7a, 0x2f2f2f]);
    const [lx, lz] = axe === 'x' ? [2.1, 0.9] : [0.9, 2.1];
    this.bloc(x - lx, 0.3, z - lz, x + lx, 1.05, z + lz, c, 'couvert');
    const [cx, cz] = axe === 'x' ? [1.2, 0.8] : [0.8, 1.2];
    this.bloc(x - cx, 1.05, z - cz, x + cx * 0.6, 1.55, z + cz, coul(c).multiplyScalar(0.8), null);
    this.t.boite(x - cx + 0.05, 1.1, z - cz - 0.02, x + cx * 0.6 - 0.05, 1.5, z + cz + 0.02, coul(0x1d2a30));
    for (const sx of [-1, 1])
      for (const sz of [-1, 1]) {
        const px = axe === 'x' ? x + sx * 1.4 : x + sx * 0.95;
        const pz = axe === 'x' ? z + sz * 0.95 : z + sz * 1.4;
        const m = new Matrix4().compose(new Vector3(px, 0.32, pz), new Quaternion().setFromAxisAngle(new Vector3(axe === 'x' ? 1 : 0, 0, axe === 'x' ? 0 : 1), Math.PI / 2), new Vector3(1, 1, 1));
        this.t.geometrie(new CylinderGeometry(0.32, 0.32, 0.25, 8), m, coul(0x1a1a1a));
      }
    this.boites.push({ x0: x - lx, y0: 0, z0: z - lz, x1: x + lx, y1: 0.3, z1: z + lz, genre: 'couvert', actif: true });
  }

  /** Étal de marché avec auvent coloré. */
  etal(x: number, z: number) {
    const couleurs = [0xd9483b, 0xe2a63b, 0x2f7a8a, 0x4caf6a, 0x8a3a8a, 0xe8892f];
    this.bloc(x - 1.2, 0, z - 0.6, x + 1.2, 0.9, z + 0.6, 0x7a5a3a, 'couvert');
    for (const [dx, dz] of [[-1.15, -0.55], [1.15, -0.55], [-1.15, 0.55], [1.15, 0.55]]) this.t.boite(x + dx - 0.05, 0.9, z + dz - 0.05, x + dx + 0.05, 2.3, z + dz + 0.05, coul(0x4a3a2a));
    this.t.boite(x - 1.4, 2.3, z - 0.9, x + 1.4, 2.4, z + 0.9, this.couleur(this.choix(couleurs), 0.05), false);
    for (let i = 0; i < 4; i++) {
      const g = new IcosahedronGeometry(0.16, 0);
      this.t.geometrie(g, new Matrix4().makeTranslation(x - 0.8 + i * 0.5, 1.0, z), this.couleur(this.choix([0xe8892f, 0xd9483b, 0x9ab040, 0xe2c43b])));
    }
  }

  citerne(x: number, z: number) {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.bloc(x + dx * 1.2 - 0.1, 0, z + dz * 1.2 - 0.1, x + dx * 1.2 + 0.1, 6, z + dz * 1.2 + 0.1, 0x5a5a5a, 'mur');
    this.t.geometrie(new CylinderGeometry(1.8, 1.8, 2.4, 10), new Matrix4().makeTranslation(x, 7.2, z), this.couleur(0xb8b0a0));
    this.t.geometrie(new ConeGeometry(1.9, 0.8, 10), new Matrix4().makeTranslation(x, 8.8, z), this.couleur(0x8a8478));
  }

  lampadaire(x: number, z: number) {
    this.bloc(x - 0.08, 0, z - 0.08, x + 0.08, 5, z + 0.08, 0x4a4a4a, 'mur');
    this.t.boite(x - 0.08, 4.9, z - 0.08, x + 0.9, 5.0, z + 0.08, coul(0x4a4a4a));
    this.t.boite(x + 0.6, 4.75, z - 0.15, x + 1.0, 4.9, z + 0.15, coul(0xf0e0a0));
  }

  antenne(x: number, z: number, h: number, y = 0) {
    this.bloc(x - 0.12, y, z - 0.12, x + 0.12, y + h, z + 0.12, 0x8a8a8a, 'mur');
    for (let i = 1; i < 4; i++) this.t.boite(x - 0.6 / i, y + h * (i / 4), z - 0.05, x + 0.6 / i, y + h * (i / 4) + 0.08, z + 0.05, coul(0x9a9a9a));
    this.t.boite(x - 0.08, y + h, z - 0.08, x + 0.08, y + h + 0.2, z + 0.08, coul(0xd9483b));
  }

  /** Silhouettes de quartiers au loin (pas de collision). */
  horizon(rayon: number) {
    const n = 60;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.alea() * 0.05;
      const r = rayon + this.alea() * 30;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const l = 6 + this.alea() * 10;
      const h = 3 + this.alea() * 6;
      this.t.boite(x - l / 2, 0, z - l / 2, x + l / 2, h, z + l / 2, this.couleur(this.choix(this.palette.murs), 0.1));
      if (this.alea() < 0.5) {
        const g = new IcosahedronGeometry(2.5 + this.alea() * 2, 0);
        this.t.geometrie(g, new Matrix4().makeTranslation(x + l, 3, z), this.couleur(this.choix(this.palette.feuillage)));
      }
    }
  }

  /** Sol en tuiles colorées (latérite, sable…) sur une grande surface. */
  creerSol(etendue: number): Mesh {
    const g = new PlaneGeometry(etendue, etendue, 48, 48);
    g.rotateX(-Math.PI / 2);
    const p = g.getAttribute('position');
    const couleurs = new Float32Array(p.count * 3);
    const base = this.palette.sol.map((c) => coul(c));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const k = Math.sin(x * 0.07) * Math.cos(z * 0.05) + Math.sin((x + z) * 0.13) * 0.5;
      const c = base[Math.abs(Math.floor(k * 2 + this.alea() * 1.2)) % base.length].clone().multiplyScalar(0.95 + this.alea() * 0.1);
      couleurs.set([c.r, c.g, c.b], i * 3);
      p.setY(i, -0.02);
    }
    g.setAttribute('color', new BufferAttribute(couleurs, 3));
    g.computeVertexNormals();
    return new Mesh(g, this.materiau);
  }

  boiteVisuelle(geom: BoxGeometry, m: Matrix4, c: number) {
    this.t.geometrie(geom, m, this.couleur(c));
  }

  finaliser(espacementNav = 1.6): { maillage: Mesh; monde: Monde } {
    const monde = new Monde(this.limites, this.boites, this.sols);
    monde.construireNavigation(espacementNav, this.navExtra);
    monde.construireCouverts();
    const maillage = this.t.creerMaillage(this.materiau);
    maillage.matrixAutoUpdate = false;
    return { maillage, monde };
  }
}
