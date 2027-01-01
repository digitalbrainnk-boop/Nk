// Outils pour construire un niveau : murs avec portes et fenêtres, étages,
// escaliers, décors (arbres, caisses, sacs de sable, épaves, étals…).
// Tout est regroupé en un seul maillage et un monde de collisions.
import {
  BoxGeometry,
  BufferAttribute,
  CircleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';
import { Tampon, varier, coul } from './geometrie';
import { Monde, type Boite, type GenreBoite, type Limites, type Point3, type Sol } from './monde';
import { echelleSurface, materiau, materiauTouffe, type Qualite, type Surface } from './materiaux';
import { creerVegetation, type ArbrePlace, type EspeceArbre } from './arbres';
import { dessinerPickup } from './modelesDetail';
import { amenagerCour, battant, maillagesPeints, poserBattants, type BattantEnAttente, type DecorsPeints, type EspeceAnimal } from './cours';
import { meublerMaison, type Meuble } from './interieurs';

export interface Palette {
  sol: number[];
  route: number;
  murs: number[];
  toits: number[];
  feuillage: number[];
  tronc: number;
  /** Arbres type acacia (couronne plate) plutôt que neems et manguiers. */
  acacia: boolean;
  /** Matière du sol : latérite photographiée ou terre teintée par la palette. */
  surfaceSol: Surface;
  /** Matières des murs (tirées au hasard pour chaque maison). */
  surfacesMurs: Surface[];
}

export const PALETTES: Record<string, Palette> = {
  // latérite : couleurs du sol proches du blanc, car la photo porte déjà la vraie teinte
  laterite: { sol: [0xffffff, 0xf2ece6, 0xfff4ee, 0xe8e0da], route: 0xf2eee8, murs: [0xc9a27a, 0xd8c29a, 0xb98a5e, 0xe0d2b4, 0xa86a45, 0xb08268], toits: [0x9a9a96, 0x8c3b2a, 0x7d7a76], feuillage: [0x3f6b2e, 0x4c7a33, 0x35602a], tronc: 0x5a3d28, acacia: false, surfaceSol: 'laterite', surfacesMurs: ['enduit', 'enduit', 'banco', 'parpaing'] },
  sahel: { sol: [0xc59a62, 0xb98d58, 0xd2a86e, 0xaa8150], route: 0xe8e0d0, murs: [0xc8a172, 0xb9905f, 0xd6b789, 0xa77c52], toits: [0x8a6a4c, 0x6d5a48], feuillage: [0x6b7a3a, 0x7d8442, 0x5d6b33], tronc: 0x5e4630, acacia: true, surfaceSol: 'sol', surfacesMurs: ['banco', 'banco', 'enduit'] },
  desert: { sol: [0xd9b97f, 0xe3c48b, 0xcfae73, 0xc8a46a], route: 0xe6dcc8, murs: [0xc9a57a, 0xd8b98a, 0xbf9566], toits: [0x9a7b58, 0x7a6550], feuillage: [0x6f7c3c, 0x7f8a45], tronc: 0x6a4e34, acacia: true, surfaceSol: 'sol', surfacesMurs: ['banco', 'banco', 'enduit'] },
  verdure: { sol: [0xffffff, 0xeef0e2, 0xf4ece0, 0xe6e8d6], route: 0xeeeae4, murs: [0xc4a37e, 0xd4c3a2, 0xb48a64, 0xe2d6bd], toits: [0x7a3a2a, 0x6a6e70, 0x8c4a30], feuillage: [0x2f6b2a, 0x3c7d32, 0x2a5a26], tronc: 0x4e3524, acacia: false, surfaceSol: 'laterite', surfacesMurs: ['enduit', 'enduit', 'parpaing'] },
  fleuve: { sol: [0x9c7a52, 0x8f6f4a, 0xa8865c, 0x7f6a48], route: 0xeeeae4, murs: [0xcdb08a, 0xdcc8a6, 0xb99568, 0xe6dcc6], toits: [0x6a6e72, 0x8a4a33, 0x7d6b5d], feuillage: [0x3a6e30, 0x4a7d38, 0x2f5e2a], tronc: 0x553a26, acacia: false, surfaceSol: 'sol', surfacesMurs: ['enduit', 'banco', 'parpaing'] },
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

interface Marigot {
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export interface OptionsFinales {
  qualite: Qualite;
  ombres: boolean;
}

export class Constructeur {
  readonly t = new Tampon();
  readonly boites: Boite[] = [];
  readonly sols: Sol[] = [];
  readonly navExtra: Point3[] = [];
  /** Centres des portes et portails : on n'y pose pas de mobilier de cour. */
  readonly passages: { x: number; z: number }[] = [];
  readonly animes: Group[] = [];
  /** Arbres et buissons (dessinés en instances, voir arbres.ts). */
  readonly arbres: ArbrePlace[] = [];
  /** Emprise des routes (pour ne pas y faire pousser d'herbe). */
  readonly routes: Rect[] = [];
  readonly marigots: Marigot[] = [];
  /** Portails et portes en tôle peinte (dessinés à part, avec leur texture). */
  readonly decorsPeints: DecorsPeints = new Map();
  /** Battants de portails et de portes, posés (ouverts ou rabattus) au moment de finaliser. */
  readonly battants: BattantEnAttente[] = [];
  /** Où promener les animaux domestiques (cours, terrains vagues). */
  readonly zonesAnimaux: { x: number; z: number; r: number; especes: EspeceAnimal[] }[] = [];
  /** Motos garées (pilotables). */
  readonly placesMotos: { x: number; z: number; yaw: number }[] = [];
  /** Mobilier des maisons avec lequel on peut agir (frigo, lit, armoire, table). */
  readonly meubles: Meuble[] = [];
  /** Nombre de maisons meublées (limité pour le téléphone). */
  private maisonsMeublees = 0;

  constructor(
    readonly limites: Limites,
    readonly palette: Palette,
    readonly alea: () => number,
  ) {
    this.t.occlusion = true;
    this.t.surface = palette.surfacesMurs[0];
  }

  choix<T>(liste: T[]): T {
    return liste[Math.floor(this.alea() * liste.length) % liste.length];
  }
  couleur(c: number | Color, ampleur = 0.06): Color {
    return varier(typeof c === 'number' ? coul(c) : c, this.alea, ampleur);
  }

  /** Dessine avec une matière donnée, puis revient à la précédente. */
  sur<T>(surface: Surface, f: () => T): T {
    const avant = this.t.surface;
    this.t.surface = surface;
    try {
      return f();
    } finally {
      this.t.surface = avant;
    }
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
    this.sur('beton', () => {
      for (const r of decouper({ x0, z0, x1, z1 }, trous)) {
        this.bloc(r.x0, y - epaisseur, r.z0, r.x1, y, r.z1, couleur, 'sol');
        this.sols.push({ x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, y });
      }
    });
  }

  /** Persienne métallique dans une fenêtre (comme sur les maisons du Burkina). */
  private persienne(enX: boolean, p0: { x: number; z: number }, p1: { x: number; z: number }, axe: number, y0: number, y1: number) {
    const c = this.couleur(this.choix([0x5a6a5e, 0x6a5040, 0x4a5a6e, 0x7a6a58, 0x3e4a44]), 0.05);
    const e = 0.03;
    const n = Math.max(3, Math.round((y1 - y0) / 0.11));
    this.sur('metal', () => {
      // cadre
      const [a0, a1] = enX ? [Math.min(p0.x, p1.x), Math.max(p0.x, p1.x)] : [Math.min(p0.z, p1.z), Math.max(p0.z, p1.z)];
      const cadre = (b0: number, b1: number, h0: number, h1: number) => {
        if (enX) this.t.boite(b0, h0, axe - e, b1, h1, axe + e, c);
        else this.t.boite(axe - e, h0, b0, axe + e, h1, b1, c);
      };
      cadre(a0, a0 + 0.05, y0, y1);
      cadre(a1 - 0.05, a1, y0, y1);
      cadre(a0, a1, y1 - 0.05, y1);
      cadre(a0, a1, y0, y0 + 0.05);
      cadre((a0 + a1) / 2 - 0.02, (a0 + a1) / 2 + 0.02, y0, y1);
      // lames inclinées (simplifiées en lames décalées)
      for (let i = 1; i < n; i++) {
        const h = y0 + ((y1 - y0) * i) / n;
        if (enX) this.t.boite(a0 + 0.05, h - 0.035, axe - e - 0.012, a1 - 0.05, h + 0.012, axe + e - 0.01, c.clone().multiplyScalar(0.92));
        else this.t.boite(axe - e - 0.012, h - 0.035, a0 + 0.05, axe + e - 0.01, h + 0.012, a1 - 0.05, c.clone().multiplyScalar(0.92));
      }
    });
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
        if (yBase < 0.3) this.passages.push({ x: c.x, z: c.z });
        // linteau en béton au-dessus de la porte
        if (o.haut < hauteur - 0.05) {
          const p0 = point(d - 0.1);
          const p1 = point(f + 0.1);
          const e = ep / 2 + 0.02;
          this.sur('beton', () => {
            if (enX) this.t.boite(Math.min(p0.x, p1.x), yBase + o.haut, az - e, Math.max(p0.x, p1.x), yBase + o.haut + 0.18, az + e, coul(0xb8b2a8));
            else this.t.boite(ax - e, yBase + o.haut, Math.min(p0.z, p1.z), ax + e, yBase + o.haut + 0.18, Math.max(p0.z, p1.z), coul(0xb8b2a8));
          });
        }
      } else {
        // appui de fenêtre en béton et persienne métallique
        const p0 = point(d);
        const p1 = point(f);
        const e = ep / 2 + 0.04;
        const c = coul(0xb8b2a8);
        this.sur('beton', () => {
          if (enX) this.t.boite(Math.min(p0.x, p1.x) - 0.05, yBase + o.bas - 0.07, az - e, Math.max(p0.x, p1.x) + 0.05, yBase + o.bas, az + e, c);
          else this.t.boite(ax - e, yBase + o.bas - 0.07, Math.min(p0.z, p1.z) - 0.05, ax + e, yBase + o.bas, Math.max(p0.z, p1.z) + 0.05, c);
        });
        if (genre === 'mur' && f - d > 0.5) this.persienne(enX, p0, p1, enX ? az : ax, yBase + o.bas, yBase + o.haut);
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
    this.sur('beton', () => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * long;
        const b = ((i + 1) / n) * long;
        const h = yBas + (i + 1) * hm;
        const [s0, s1] = montee === 1 ? [a, b] : [long - b, long - a];
        if (axe === 'x') this.bloc(x0 + s0, yBas, z0, x0 + s1, h, z1, i % 2 ? couleur : coul(couleur).multiplyScalar(0.93), 'sol');
        else this.bloc(x0, yBas, z0 + s0, x1, h, z0 + s1, i % 2 ? couleur : coul(couleur).multiplyScalar(0.93), 'sol');
      }
    });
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
    const surface = this.choix(this.palette.surfacesMurs);
    // les parpaings nus restent gris, l'enduit et le banco prennent la couleur de la palette
    const c = opts.couleur ?? (surface === 'parpaing' ? this.choix([0xb4b0a8, 0xa8a49c, 0xbcb6aa]) : this.choix(this.palette.murs));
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
    this.sur(surface, () => {
      this.mur(x0, z1, x1, z1, 0, h, ep, c, ouvertures.s);
      this.mur(x0, z0, x1, z0, 0, h, ep, c, ouvertures.n);
      this.mur(x0, z0 + ep / 2, x0, z1 - ep / 2, 0, h, ep, c, ouvertures.o);
      this.mur(x1, z0 + ep / 2, x1, z1 - ep / 2, 0, h, ep, c, ouvertures.e);
    });
    // portes en tôle peinte, ouvertes à 90° vers l'intérieur
    const schemaPorte = Math.floor(this.alea() * 7);
    for (const p of opts.portes ?? []) {
      const horiz = p.cote === 'n' || p.cote === 's';
      const long = horiz ? x1 - x0 : z1 - z0;
      const centre = Math.max(1, Math.min(long - 1, p.pos * long));
      const dedans: 1 | -1 = p.cote === 'n' || p.cote === 'o' ? 1 : -1;
      const u = centre - 0.66;
      if (horiz) battant(this, x0 + u, p.cote === 'n' ? z0 : z1, 'x', dedans, -1, 1.05, 2.2, schemaPorte, true, ep / 2);
      else battant(this, p.cote === 'o' ? x0 : x1, z0 + u, 'z', dedans, -1, 1.05, 2.2, schemaPorte, true, ep / 2);
    }
    // sol intérieur et toit
    this.sur('beton', () => {
      this.t.boite(x0 + ep / 2, 0, z0 + ep / 2, x1 - ep / 2, 0.03, z1 - ep / 2, this.couleur(0xa09888));
      this.bloc(x0 - 0.1, h, z0 - 0.1, x1 + 0.1, h + 0.22, z1 + 0.1, opts.toit ?? 0xb0aaa0, 'sol');
    });
    this.sols.push({ x0: x0 - 0.1, z0: z0 - 0.1, x1: x1 + 0.1, z1: z1 + 0.1, y: h + 0.22 });
    this.sur(surface, () => {
      this.bloc(x0 - 0.1, h + 0.22, z0 - 0.1, x1 + 0.1, h + 0.6, z0 + 0.12, c, null);
      this.bloc(x0 - 0.1, h + 0.22, z1 - 0.12, x1 + 0.1, h + 0.6, z1 + 0.1, c, null);
      this.bloc(x0 - 0.1, h + 0.22, z0, x0 + 0.12, h + 0.6, z1, c, null);
      this.bloc(x1 - 0.12, h + 0.22, z0, x1 + 0.1, h + 0.6, z1, c, null);
      if (opts.cloison && x1 - x0 > 7) {
        const xm = (x0 + x1) / 2;
        this.mur(xm, z0 + ep, xm, z1 - ep, 0, h, 0.2, c, [porte((z1 - z0) / 2 - ep, 1.2)]);
      }
    });
    // mobilier intérieur (la plupart des maisons, dans la limite de 20 par carte)
    if (this.maisonsMeublees < 20 && this.alea() < 0.8) {
      const portes = (opts.portes ?? []).map((q) => {
        const long = q.cote === 'n' || q.cote === 's' ? x1 - x0 : z1 - z0;
        return { cote: q.cote, centre: Math.max(1, Math.min(long - 1, q.pos * long)) };
      });
      const m = meublerMaison(this, x0, z0, x1, z1, portes, !!opts.cloison);
      if (m.length) {
        this.maisonsMeublees++;
        this.meubles.push(...m);
      }
    }
    // auvent en tôle au-dessus d'une porte (fréquent devant les maisons)
    const p = (opts.portes ?? [])[0];
    if (p && this.alea() < 0.55) {
      const long = p.cote === 'n' || p.cote === 's' ? x1 - x0 : z1 - z0;
      const pos = Math.max(1, Math.min(long - 1, p.pos * long));
      const hA = 2.55;
      this.sur('tole', () => {
        const col = this.couleur(0xd8d4ce, 0.05);
        if (p.cote === 's') this.t.boite(x0 + pos - 1.3, hA, z1, x0 + pos + 1.3, hA + 0.04, z1 + 1.2, col, false);
        if (p.cote === 'n') this.t.boite(x0 + pos - 1.3, hA, z0 - 1.2, x0 + pos + 1.3, hA + 0.04, z0, col, false);
        if (p.cote === 'e') this.t.boite(x1, hA, z0 + pos - 1.3, x1 + 1.2, hA + 0.04, z0 + pos + 1.3, col, false);
        if (p.cote === 'o') this.t.boite(x0 - 1.2, hA, z0 + pos - 1.3, x0, hA + 0.04, z0 + pos + 1.3, col, false);
      });
    }
  }

  /** Mur d'enceinte avec portail (soubassement en pierre, portail métallique rouge ou vert). */
  enceinte(x0: number, z0: number, x1: number, z1: number, hauteur: number, couleur: number, portails: { cote: 'n' | 's' | 'e' | 'o'; pos: number; largeur?: number }[]) {
    const ouv = (cote: 'n' | 's' | 'e' | 'o', long: number) =>
      portails.filter((p) => p.cote === cote).map((p) => ({ centre: p.pos * long, largeur: p.largeur ?? 3.2, bas: 0, haut: hauteur + 1 }));
    const surface = this.choix(this.palette.surfacesMurs);
    const c = surface === 'parpaing' ? 0xb0aca4 : couleur;
    this.sur(surface, () => {
      this.mur(x0, z1, x1, z1, 0, hauteur, 0.35, c, ouv('s', x1 - x0));
      this.mur(x0, z0, x1, z0, 0, hauteur, 0.35, c, ouv('n', x1 - x0));
      this.mur(x0, z0, x0, z1, 0, hauteur, 0.35, c, ouv('o', z1 - z0));
      this.mur(x1, z0, x1, z1, 0, hauteur, 0.35, c, ouv('e', z1 - z0));
    });
    // Points de navigation le long de la face intérieure : entre l'enceinte et une maison proche,
    // le couloir peut être plus étroit que le pas de la grille.
    for (let x = x0 + 1; x <= x1 - 1; x += 1.2) this.navExtra.push({ x, y: 0, z: z0 + 0.8 }, { x, y: 0, z: z1 - 0.8 });
    for (let z = z0 + 1; z <= z1 - 1; z += 1.2) this.navExtra.push({ x: x0 + 0.8, y: 0, z }, { x: x1 - 0.8, y: 0, z });
    // piliers en béton et portail en tôle peinte, les deux battants ouverts vers l'intérieur
    const schema = Math.floor(this.alea() * 7);
    for (const p of portails) {
      const horiz = p.cote === 'n' || p.cote === 's';
      const long = horiz ? x1 - x0 : z1 - z0;
      const l = p.largeur ?? 3.2;
      const centre = p.pos * long;
      const zc = p.cote === 'n' ? z0 : p.cote === 's' ? z1 : 0;
      const xc = p.cote === 'o' ? x0 : p.cote === 'e' ? x1 : 0;
      // l'intérieur de la concession : +z pour le mur nord, -z pour le sud, etc.
      const dedans: 1 | -1 = p.cote === 'n' || p.cote === 'o' ? 1 : -1;
      for (const s of [-1, 1]) {
        const a = centre + s * (l / 2 + 0.2);
        this.sur('beton', () => {
          if (horiz) this.bloc(x0 + a - 0.22, 0, zc - 0.25, x0 + a + 0.22, hauteur + 0.35, zc + 0.25, 0xc8c2b6, 'mur');
          else this.bloc(xc - 0.25, 0, z0 + a - 0.22, xc + 0.25, hauteur + 0.35, z0 + a + 0.22, 0xc8c2b6, 'mur');
        });
        // charnière au bord de l'ouverture, battant à 90°
        const u = centre + s * (l / 2 - 0.04);
        if (horiz) battant(this, x0 + u, zc, 'x', dedans, s as 1 | -1, l / 2, hauteur + 0.15, schema, false, 0.2);
        else battant(this, xc, z0 + u, 'z', dedans, s as 1 | -1, l / 2, hauteur + 0.15, schema, false, 0.2);
      }
    }
  }

  /** Concession complète : enceinte avec portail peint et cour aménagée (hangar, canaris, moto, animaux). */
  cour(x0: number, z0: number, x1: number, z1: number, opts: { rural?: boolean } = {}) {
    amenagerCour(this, x0, z0, x1, z1, opts);
  }

  /** Route goudronnée, avec accotements en gravillons et marquage central en tirets. */
  route(x0: number, z0: number, x1: number, z1: number, couleur = this.palette.route) {
    const a = Math.min(x0, x1);
    const b = Math.max(x0, x1);
    const c = Math.min(z0, z1);
    const d = Math.max(z0, z1);
    this.routes.push({ x0: a, z0: c, x1: b, z1: d });
    this.sur('goudron', () => this.t.boite(a, 0, c, b, 0.035, d, this.couleur(couleur, 0.03)));
    const enX = b - a > d - c;
    const largeur = enX ? d - c : b - a;
    const longueur = enX ? b - a : d - c;
    const acc = 1.3;
    this.sur('gravillons', () => {
      const g = this.couleur(0xf4f0ea, 0.04);
      if (enX) {
        this.t.boite(a, 0, c - acc, b, 0.022, c, g);
        this.t.boite(a, 0, d, b, 0.022, d + acc, g);
      } else {
        this.t.boite(a - acc, 0, c, a, 0.022, d, g);
        this.t.boite(b, 0, c, b + acc, 0.022, d, g);
      }
    });
    if (largeur >= 5 && longueur > 12) {
      const blanc = coul(0xd8d4cc);
      for (let s = 2; s + 3 < longueur; s += 9) {
        if (enX) this.t.boite(a + s, 0.035, (c + d) / 2 - 0.07, a + s + 3, 0.039, (c + d) / 2 + 0.07, blanc);
        else this.t.boite((a + b) / 2 - 0.07, 0.035, c + s, (a + b) / 2 + 0.07, 0.039, c + s + 3, blanc);
      }
    }
  }

  /** Revêtement plat (piste, parking, cour) d'une matière donnée. */
  revetement(x0: number, z0: number, x1: number, z1: number, h: number, couleur: number | Color, surface: Surface = 'goudron') {
    this.sur(surface, () => this.t.boite(Math.min(x0, x1), 0, Math.min(z0, z1), Math.max(x0, x1), h, Math.max(z0, z1), typeof couleur === 'number' ? this.couleur(couleur, 0.02) : couleur));
  }

  // ---------------- décors ----------------

  caisse(x: number, z: number, taille = 1, y = 0) {
    const h = taille * 0.9;
    this.sur('bois', () => {
      this.bloc(x - taille / 2, y, z - taille / 2, x + taille / 2, y + h, z + taille / 2, this.choix([0xb08a60, 0x9a7a54, 0x8a8a62]), 'couvert');
      this.t.boite(x - taille / 2 - 0.02, y + h * 0.45, z - taille / 2 - 0.02, x + taille / 2 + 0.02, y + h * 0.55, z + taille / 2 + 0.02, coul(0x6a5434));
    });
  }

  sacs(x: number, z: number, longueur: number, axe: 'x' | 'z', y = 0) {
    const n = Math.max(1, Math.round(longueur / 0.6));
    const l = longueur / n;
    const coussin = new BoxGeometry(1, 1, 1, 2, 2, 2);
    // arrondit le coussin (sac rempli de sable)
    const p = coussin.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const k = 1 - 0.18 * (Math.abs(vx) + Math.abs(vz)) * (Math.abs(vy) > 0.4 ? 1 : 0.3);
      p.setXYZ(i, vx * k, vy * (1 - 0.15 * Math.abs(vx) * 2), vz * k);
    }
    coussin.computeVertexNormals();
    this.sur('toile', () => {
      for (let rang = 0; rang < 3; rang++) {
        for (let i = 0; i < n; i++) {
          const decal = rang % 2 ? l / 2 : 0;
          const s = -longueur / 2 + i * l + decal;
          if (s + l > longueur / 2 + 0.01) continue;
          const c = this.couleur(this.choix([0xd8c8a4, 0xcbb894, 0xe0d2b0, 0xb8a888]), 0.05);
          const y0 = y + rang * 0.34;
          const m = new Matrix4().compose(
            axe === 'x' ? new Vector3(x + s + l / 2, y0 + 0.18, z) : new Vector3(x, y0 + 0.18, z + s + l / 2),
            new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), (this.alea() - 0.5) * 0.12 + (axe === 'x' ? 0 : Math.PI / 2)),
            new Vector3(l - 0.03, 0.36, 0.64),
          );
          this.t.geometrie(coussin, m, c);
        }
      }
    });
    if (axe === 'x') this.boites.push({ x0: x - longueur / 2, y0: y, z0: z - 0.34, x1: x + longueur / 2, y1: y + 1.08, z1: z + 0.34, genre: 'couvert', actif: true });
    else this.boites.push({ x0: x - 0.34, y0: y, z0: z - longueur / 2, x1: x + 0.34, y1: y + 1.08, z1: z + longueur / 2, genre: 'couvert', actif: true });
  }

  baril(x: number, z: number, couleur?: number) {
    const c = this.couleur(couleur ?? this.choix([0x2f5d7a, 0x7a2f2a, 0x3d5a3a, 0x8a7a3a]));
    this.sur('metal', () => {
      this.t.geometrie(new CylinderGeometry(0.3, 0.3, 0.88, 16), new Matrix4().makeTranslation(x, 0.45, z), c);
      // cerclages
      for (const y of [0.3, 0.6]) this.t.geometrie(new CylinderGeometry(0.31, 0.31, 0.03, 16), new Matrix4().makeTranslation(x, y, z), c.clone().multiplyScalar(0.8));
    });
    this.boites.push({ x0: x - 0.3, y0: 0, z0: z - 0.3, x1: x + 0.3, y1: 0.9, z1: z + 0.3, genre: 'couvert', actif: true });
  }

  arbre(x: number, z: number, taille = 1) {
    const espece: EspeceArbre = this.palette.acacia ? (this.alea() < 0.7 ? 'acacia' : 'neem') : this.choix(['neem', 'neem', 'manguier', 'manguier', 'acacia'] as EspeceArbre[]);
    this.arbres.push({ x, z, taille, espece });
    const r = 0.22 * taille;
    this.boites.push({ x0: x - r, y0: 0, z0: z - r, x1: x + r, y1: 3, z1: z + r, genre: 'mur', actif: true });
  }

  buisson(x: number, z: number) {
    this.arbres.push({ x, z, taille: 0.8 + this.alea() * 0.6, espece: 'buisson' });
  }

  /** Marigot : mare d'eau claire avec berge de terre humide. */
  marigot(x: number, z: number, rx: number, rz: number) {
    this.marigots.push({ x, z, rx, rz });
    const disque = new CircleGeometry(1, 40);
    disque.rotateX(-Math.PI / 2);
    // berge irrégulière
    const p = disque.getAttribute('position');
    for (let i = 1; i < p.count; i++) {
      const a = Math.atan2(p.getZ(i), p.getX(i));
      const k = 1 + 0.12 * Math.sin(a * 3 + x) + 0.07 * Math.sin(a * 7 + z);
      p.setX(i, p.getX(i) * k);
      p.setZ(i, p.getZ(i) * k);
    }
    this.sur('sol', () => {
      this.t.geometrie(disque, new Matrix4().compose(new Vector3(x, 0.006, z), new Quaternion(), new Vector3(rx * 1.35, 1, rz * 1.35)), coul(0x6a5444));
      this.t.geometrie(disque, new Matrix4().compose(new Vector3(x, 0.012, z), new Quaternion(), new Vector3(rx * 1.12, 1, rz * 1.12)), coul(0x4a3a30));
    });
    this.sur('eau', () => this.t.geometrie(disque, new Matrix4().compose(new Vector3(x, 0.03, z), new Quaternion(), new Vector3(rx, 1, rz)), coul(0xffffff)));
    // touffes et arbustes sur la berge
    for (let i = 0; i < 6; i++) {
      const a = this.alea() * Math.PI * 2;
      if (this.alea() < 0.5) this.buisson(x + Math.cos(a) * rx * 1.4, z + Math.sin(a) * rz * 1.4);
    }
  }

  /** Épave de pick-up (brûlée, couvert bas). */
  epave(x: number, z: number, axe: 'x' | 'z', couleur?: number) {
    const c = couleur ?? this.choix([0xd6cfc0, 0x8a3a2a, 0x3a4a5a, 0xa89a7a, 0x6a6e70]);
    const [lx, lz] = axe === 'x' ? [2.6, 1.0] : [1.0, 2.6];
    const m = new Matrix4().compose(
      new Vector3(x, -0.06, z),
      new Quaternion().setFromEuler(new Euler(0.02, (axe === 'x' ? Math.PI / 2 : 0) + (this.alea() - 0.5) * 0.2, (this.alea() - 0.5) * 0.06)),
      new Vector3(1, 1, 1),
    );
    this.t.placer(m);
    dessinerPickup(this.t, c, true);
    this.t.placer(null);
    this.boites.push({ x0: x - lx, y0: 0, z0: z - lz, x1: x + lx, y1: 1.1, z1: z + lz, genre: 'couvert', actif: true });
  }

  /** Étal de marché avec auvent de bâche colorée. */
  etal(x: number, z: number) {
    const couleurs = [0xd9483b, 0xe2a63b, 0x2f7a8a, 0x4caf6a, 0x8a3a8a, 0xe8892f, 0x3a5aa8];
    this.sur('bois', () => {
      this.bloc(x - 1.2, 0, z - 0.6, x + 1.2, 0.9, z + 0.6, 0x9a7a54, 'couvert');
      for (const [dx, dz] of [[-1.15, -0.55], [1.15, -0.55], [-1.15, 0.55], [1.15, 0.55]]) this.t.boite(x + dx - 0.05, 0.9, z + dz - 0.05, x + dx + 0.05, 2.3, z + dz + 0.05, coul(0x7a6040));
    });
    this.sur('toile', () => this.t.boite(x - 1.4, 2.3, z - 0.9, x + 1.4, 2.36, z + 0.9, this.couleur(this.choix(couleurs), 0.05), false));
    for (let i = 0; i < 4; i++) {
      const g = new CylinderGeometry(0.16, 0.12, 0.12, 10);
      this.t.geometrie(g, new Matrix4().makeTranslation(x - 0.8 + i * 0.5, 0.96, z), this.couleur(this.choix([0xe8892f, 0xd9483b, 0x9ab040, 0xe2c43b])));
    }
  }

  citerne(x: number, z: number) {
    this.sur('metal', () => {
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.bloc(x + dx * 1.2 - 0.1, 0, z + dz * 1.2 - 0.1, x + dx * 1.2 + 0.1, 6, z + dz * 1.2 + 0.1, 0x7a7a76, 'mur');
      this.t.geometrie(new CylinderGeometry(1.8, 1.8, 2.4, 24), new Matrix4().makeTranslation(x, 7.2, z), this.couleur(0xd0ccc2));
      this.t.geometrie(new ConeGeometry(1.9, 0.8, 24), new Matrix4().makeTranslation(x, 8.8, z), this.couleur(0xa8a49a));
    });
  }

  lampadaire(x: number, z: number) {
    this.sur('metal', () => {
      this.bloc(x - 0.08, 0, z - 0.08, x + 0.08, 5, z + 0.08, 0x8a8a86, 'mur');
      this.t.boite(x - 0.08, 4.9, z - 0.08, x + 0.9, 5.0, z + 0.08, coul(0x8a8a86));
      // panneau solaire (lampadaires solaires très répandus)
      this.t.boite(x - 0.45, 5.05, z - 0.3, x + 0.25, 5.09, z + 0.3, coul(0x26304a));
    });
    this.t.boite(x + 0.6, 4.75, z - 0.15, x + 1.0, 4.9, z + 0.15, coul(0xf0e0a0));
  }

  antenne(x: number, z: number, h: number, y = 0) {
    this.sur('metal', () => {
      this.bloc(x - 0.12, y, z - 0.12, x + 0.12, y + h, z + 0.12, 0x9a9a9a, 'mur');
      for (let i = 1; i < 4; i++) this.t.boite(x - 0.6 / i, y + h * (i / 4), z - 0.05, x + 0.6 / i, y + h * (i / 4) + 0.08, z + 0.05, coul(0xa8a8a8));
    });
    this.t.boite(x - 0.08, y + h, z - 0.08, x + 0.08, y + h + 0.2, z + 0.08, coul(0xd9483b));
  }

  /** Poteau électrique en béton avec traverse (comme au bord des routes). */
  poteau(x: number, z: number, angle = 0) {
    const h = 9;
    this.sur('beton', () => {
      this.bloc(x - 0.13, 0, z - 0.13, x + 0.13, h, z + 0.13, 0xc4bcb0, 'mur');
      // échelons
      for (let y = 1; y < h - 1; y += 0.45) this.t.boite(x - 0.15, y, z - 0.02, x + 0.15, y + 0.04, z + 0.02, coul(0x9a9488));
    });
    this.sur('metal', () => {
      const c = Math.cos(angle);
      const s = Math.sin(angle);
      const m = new Matrix4().compose(new Vector3(x, h - 0.4, z), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), angle), new Vector3(1, 1, 1));
      this.t.geometrie(new BoxGeometry(2.2, 0.1, 0.1), m, coul(0x6a6a66));
      for (const k of [-1, 0, 1]) this.t.geometrie(new CylinderGeometry(0.04, 0.05, 0.16, 8), new Matrix4().makeTranslation(x + c * k, h - 0.27, z - s * k), coul(0xd8d8d0));
    });
  }

  /** Ligne électrique entre deux points : poteaux tous les ~35 m et câbles qui pendent. */
  ligneElectrique(x0: number, z0: number, x1: number, z1: number) {
    const d = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(d / 35));
    const angle = Math.atan2(-(z1 - z0), x1 - x0) + Math.PI / 2;
    const pts: { x: number; z: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const p = { x: x0 + ((x1 - x0) * i) / n, z: z0 + ((z1 - z0) * i) / n };
      pts.push(p);
      this.poteau(p.x, p.z, angle);
    }
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const cable = coul(0x1e1e1e);
    this.sur('caoutchouc', () => {
      for (let i = 0; i < n; i++) {
        for (const k of [-1, 0, 1]) {
          const a = { x: pts[i].x + c * k, z: pts[i].z - s * k };
          const b = { x: pts[i + 1].x + c * k, z: pts[i + 1].z - s * k };
          const seg = 10;
          for (let j = 0; j < seg; j++) {
            const t0 = j / seg;
            const t1 = (j + 1) / seg;
            const y = (t: number) => 8.75 - 1.1 * 4 * t * (1 - t);
            const p0 = new Vector3(a.x + (b.x - a.x) * t0, y(t0), a.z + (b.z - a.z) * t0);
            const p1 = new Vector3(a.x + (b.x - a.x) * t1, y(t1), a.z + (b.z - a.z) * t1);
            const l = p0.distanceTo(p1);
            const m = new Matrix4().compose(
              p0.clone().add(p1).multiplyScalar(0.5),
              new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), p1.clone().sub(p0).normalize()),
              new Vector3(1, l, 1),
            );
            this.t.geometrie(new CylinderGeometry(0.012, 0.012, 1, 3, 1, true), m, cable);
          }
        }
      }
    });
  }

  /** Quartiers et rideau d'arbres au loin (pas de collision). */
  horizon(rayon: number) {
    const n = 60;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + this.alea() * 0.05;
      const r = rayon + this.alea() * 30;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const l = 6 + this.alea() * 10;
      const h = 3 + this.alea() * 3;
      this.sur(this.choix(this.palette.surfacesMurs), () => this.t.boite(x - l / 2, 0, z - l / 2, x + l / 2, h, z + l / 2, this.couleur(this.choix(this.palette.murs), 0.1)));
      if (i % 3 === 0) this.arbres.push({ x: x + l * 0.8, z, taille: 1 + this.alea() * 0.4, espece: this.palette.acacia ? 'acacia' : this.choix(['neem', 'manguier'] as EspeceArbre[]) });
    }
  }

  /** Grand sol texturé (latérite photographiée ou terre teintée), avec variations de teinte. */
  creerSol(etendue: number): Mesh {
    const g = new PlaneGeometry(etendue, etendue, 64, 64);
    g.rotateX(-Math.PI / 2);
    const p = g.getAttribute('position');
    const uv = g.getAttribute('uv');
    const e = echelleSurface(this.palette.surfaceSol);
    const couleurs = new Float32Array(p.count * 3);
    const base = this.palette.sol.map((c) => coul(c));
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const k = Math.sin(x * 0.07) * Math.cos(z * 0.05) + Math.sin((x + z) * 0.13) * 0.5;
      const c = base[Math.abs(Math.floor(k * 2 + this.alea() * 1.2)) % base.length].clone().multiplyScalar(0.93 + this.alea() * 0.1);
      couleurs.set([c.r, c.g, c.b], i * 3);
      p.setY(i, -0.02);
      uv.setXY(i, x / e, z / e);
    }
    g.setAttribute('color', new BufferAttribute(couleurs, 3));
    g.computeVertexNormals();
    return new Mesh(g, materiau(this.palette.surfaceSol));
  }

  boiteVisuelle(geom: BoxGeometry, m: Matrix4, c: number) {
    this.t.geometrie(geom, m, this.couleur(c));
  }

  private occupe(x: number, z: number, marge: number) {
    for (const r of this.routes) if (x > r.x0 - marge && x < r.x1 + marge && z > r.z0 - marge && z < r.z1 + marge) return true;
    for (const b of this.boites) if (b.y0 < 0.5 && x > b.x0 - marge && x < b.x1 + marge && z > b.z0 - marge && z < b.z1 + marge) return true;
    for (const s of this.sols) if (s.y > 0.5 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1) return true;
    for (const m of this.marigots) if (((x - m.x) / m.rx) ** 2 + ((z - m.z) / m.rz) ** 2 < 1.1) return true;
    return false;
  }

  /** Herbe sèche en touffes (cartes croisées en instances), surtout en bord de route et en terrain vague. */
  private herbes(qualite: Qualite, ombres: boolean): InstancedMesh | null {
    const max = qualite === 'eleve' ? 2200 : qualite === 'moyen' ? 1300 : 500;
    const { x0, z0, x1, z1 } = this.limites;
    const pos: Matrix4[] = [];
    const q = new Quaternion();
    const v = new Vector3();
    const sc = new Vector3();
    let essais = 0;
    while (pos.length < max && essais++ < max * 12) {
      const x = x0 + this.alea() * (x1 - x0);
      const z = z0 + this.alea() * (z1 - z0);
      // champs d'herbe en taches (comme sur les photos), plus denses près des routes et des marigots
      const tache = Math.sin(x * 0.11 + 1.7) * Math.cos(z * 0.09 - 0.4) + 0.5 * Math.sin((x - z) * 0.21);
      let prob = tache > 0.25 ? 0.9 : 0.12;
      for (const r of this.routes) {
        const dx = Math.max(r.x0 - x, 0, x - r.x1);
        const dz = Math.max(r.z0 - z, 0, z - r.z1);
        if (Math.max(dx, dz) < 4) prob = Math.max(prob, 0.75);
      }
      for (const m of this.marigots) if (((x - m.x) / (m.rx * 1.8)) ** 2 + ((z - m.z) / (m.rz * 1.8)) ** 2 < 1) prob = 1;
      if (this.alea() > prob || this.occupe(x, z, 1.4)) continue;
      const e = 0.55 + this.alea() * 0.75;
      q.setFromAxisAngle(v.set(0, 1, 0), this.alea() * Math.PI);
      pos.push(new Matrix4().compose(v.set(x, 0, z), q, sc.set(e * (0.8 + this.alea() * 0.5), e, e)));
    }
    if (!pos.length) return null;
    // deux cartes croisées de 1,2 m de large et 1 m de haut
    const g = new PlaneGeometry(1.2, 1, 1, 1);
    g.translate(0, 0.5, 0);
    const g2 = g.clone().rotateY(Math.PI / 2);
    const fusion = new PlaneGeometry(1, 1);
    const posA = [...(g.getAttribute('position').array as Float32Array), ...(g2.getAttribute('position').array as Float32Array)];
    const uvA = [...(g.getAttribute('uv').array as Float32Array), ...(g2.getAttribute('uv').array as Float32Array)];
    const idx = [0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5];
    fusion.setAttribute('position', new BufferAttribute(new Float32Array(posA), 3));
    fusion.setAttribute('uv', new BufferAttribute(new Float32Array(uvA), 2));
    // normales vers le haut : l'herbe prend la lumière du ciel comme le sol
    fusion.setAttribute('normal', new BufferAttribute(new Float32Array(posA.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    fusion.setIndex(idx);
    g.dispose();
    g2.dispose();
    const im = new InstancedMesh(fusion, materiauTouffe(), pos.length);
    pos.forEach((m, i) => im.setMatrixAt(i, m));
    im.receiveShadow = ombres;
    im.computeBoundingSphere();
    return im;
  }

  finaliser(espacementNav = 1.6, opts: OptionsFinales = { qualite: 'moyen', ombres: false }): { maillage: Mesh; monde: Monde; vegetation: Group } {
    poserBattants(this);
    const monde = new Monde(this.limites, this.boites, this.sols);
    monde.construireNavigation(espacementNav, this.navExtra);
    monde.construireCouverts();
    const maillage = this.t.creerMaillage();
    maillage.matrixAutoUpdate = false;
    const vegetation = creerVegetation(this.arbres, opts.ombres, this.alea);
    const herbe = this.herbes(opts.qualite, opts.ombres);
    if (herbe) vegetation.add(herbe);
    maillagesPeints(this.decorsPeints, opts.ombres, vegetation);
    return { maillage, monde, vegetation };
  }
}
