// Intérieurs des maisons : lit avec moustiquaire, armoire, réfrigérateur (porte animée
// par le moteur), table avec plats (tô et sauce, riz, pain, eau), chaises en plastique,
// natte, petit meuble avec téléviseur, bouilloire, seau. Le mobilier est dessiné dans le
// maillage du décor (aucun coût d'affichage en plus) ; les points d'action sont notés
// pour le moteur : ouvrir le frigo, manger, se reposer, se changer.
import { CylinderGeometry, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three';
import type { Constructeur } from './constructeur';
import type { GenreBoite } from './monde';

export type TypeMeuble = 'frigo' | 'lit' | 'armoire' | 'table';

export interface Meuble {
  type: TypeMeuble;
  /** Centre au sol et orientation (la façade regarde vers -z local, tournée de yaw). */
  x: number;
  z: number;
  yaw: number;
  /** Largeur (le long du mur) et profondeur. */
  l: number;
  p: number;
  /** Intérieur de la maison (pour y faire vivre les habitants). */
  piece: { x0: number; z0: number; x1: number; z1: number };
}

type Cote = 'n' | 's' | 'e' | 'o';
interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

const chevauche = (a: Rect, b: Rect, marge = 0.05) => a.x0 < b.x1 + marge && a.x1 > b.x0 - marge && a.z0 < b.z1 + marge && a.z1 > b.z0 - marge;

/** yaw qui tourne la façade (-z local) vers l'intérieur de la pièce, selon le mur. */
const YAW: Record<Cote, number> = { s: 0, n: Math.PI, o: -Math.PI / 2, e: Math.PI / 2 };

/**
 * Pose le mobilier dans une maison (murs de 0,28 m d'épaisseur centrés sur les bords).
 * `portes` : centre de chaque porte le long de son mur (m depuis x0 ou z0).
 */
export function meublerMaison(c: Constructeur, x0: number, z0: number, x1: number, z1: number, portes: { cote: Cote; centre: number }[], cloison: boolean): Meuble[] {
  const ep = 0.16;
  const ix0 = x0 + ep;
  const iz0 = z0 + ep;
  const ix1 = x1 - ep;
  const iz1 = z1 - ep;
  if (ix1 - ix0 < 3.2 || iz1 - iz0 < 3.2) return [];
  // zones à laisser libres : devant chaque porte (et de part et d'autre de la cloison)
  const interdits: Rect[] = portes.map((p) => {
    if (p.cote === 'n') return { x0: x0 + p.centre - 0.95, z0: iz0, x1: x0 + p.centre + 0.95, z1: iz0 + 1.5 };
    if (p.cote === 's') return { x0: x0 + p.centre - 0.95, z0: iz1 - 1.5, x1: x0 + p.centre + 0.95, z1: iz1 };
    if (p.cote === 'o') return { x0: ix0, z0: z0 + p.centre - 0.95, x1: ix0 + 1.5, z1: z0 + p.centre + 0.95 };
    return { x0: ix1 - 1.5, z0: z0 + p.centre - 0.95, x1: ix1, z1: z0 + p.centre + 0.95 };
  });
  const coupe = cloison && x1 - x0 > 7;
  const xm = (x0 + x1) / 2;
  if (coupe) {
    const zc = (z0 + z1) / 2;
    interdits.push({ x0: xm - 0.25, z0: iz0, x1: xm + 0.25, z1: iz1 });
    interdits.push({ x0: xm - 1.4, z0: zc - 0.9, x1: xm + 1.4, z1: zc + 0.9 });
  }
  const poses: Rect[] = [];
  const meubles: Meuble[] = [];
  const piece = { x0: ix0, z0: iz0, x1: ix1, z1: iz1 };
  // une chambre et un séjour si la maison est coupée en deux
  const chambre: Rect = coupe ? (c.alea() < 0.5 ? { x0: ix0, z0: iz0, x1: xm - 0.1, z1: iz1 } : { x0: xm + 0.1, z0: iz0, x1: ix1, z1: iz1 }) : piece;
  const sejour: Rect = coupe ? (chambre.x0 === ix0 ? { x0: xm + 0.1, z0: iz0, x1: ix1, z1: iz1 } : { x0: ix0, z0: iz0, x1: xm - 0.1, z1: iz1 }) : piece;

  /** Emplacement contre un mur de la zone : largeur l le long du mur, profondeur p. */
  const contreMur = (zone: Rect, l: number, p: number): { r: Rect; cote: Cote; cx: number; cz: number } | null => {
    for (let k = 0; k < 24; k++) {
      const cote = (['n', 's', 'e', 'o'] as const)[Math.floor(c.alea() * 4)];
      // le mur doit être un mur extérieur (pas la cloison)
      if (coupe && ((cote === 'e' && zone.x1 < xm) || (cote === 'o' && zone.x0 > xm))) continue;
      const horiz = cote === 'n' || cote === 's';
      const a = horiz ? zone.x0 : zone.z0;
      const b = horiz ? zone.x1 : zone.z1;
      if (b - a < l + 0.1) continue;
      const u = a + l / 2 + 0.05 + c.alea() * (b - a - l - 0.1);
      let r: Rect;
      if (cote === 'n') r = { x0: u - l / 2, z0: zone.z0, x1: u + l / 2, z1: zone.z0 + p };
      else if (cote === 's') r = { x0: u - l / 2, z0: zone.z1 - p, x1: u + l / 2, z1: zone.z1 };
      else if (cote === 'o') r = { x0: zone.x0, z0: u - l / 2, x1: zone.x0 + p, z1: u + l / 2 };
      else r = { x0: zone.x1 - p, z0: u - l / 2, x1: zone.x1, z1: u + l / 2 };
      if (interdits.some((i) => chevauche(i, r)) || poses.some((q) => chevauche(q, r))) continue;
      poses.push(r);
      return { r, cote, cx: (r.x0 + r.x1) / 2, cz: (r.z0 + r.z1) / 2 };
    }
    return null;
  };

  // repère local d'un meuble → monde (yaw multiple de 90°)
  const poser = (cx: number, cz: number, yaw: number) => {
    const co = Math.round(Math.cos(yaw));
    const si = Math.round(Math.sin(yaw));
    const vers = (lx: number, lz: number) => [cx + lx * co + lz * si, cz - lx * si + lz * co] as const;
    /** Boîte locale (façade vers -z local). */
    const boite = (lx0: number, ly0: number, lz0: number, lx1: number, ly1: number, lz1: number, couleur: number, surface: Parameters<Constructeur['sur']>[0], genre: GenreBoite | null = null) => {
      const [ax, az] = vers(lx0, lz0);
      const [bx, bz] = vers(lx1, lz1);
      c.sur(surface, () => c.bloc(Math.min(ax, bx), ly0, Math.min(az, bz), Math.max(ax, bx), ly1, Math.max(az, bz), couleur, genre));
    };
    /** Géométrie locale quelconque (cylindres, sphères). */
    const forme = (g: CylinderGeometry | SphereGeometry, lx: number, ly: number, lz: number, couleur: number, surface: Parameters<Constructeur['sur']>[0], sx = 1, sy = 1, sz = 1) => {
      const [wx, wz] = vers(lx, lz);
      const m = new Matrix4().compose(new Vector3(wx, ly, wz), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw), new Vector3(sx, sy, sz));
      c.sur(surface, () => c.t.geometrie(g, m, c.couleur(couleur, 0.04)));
    };
    return { boite, forme };
  };

  // --- chambre : lit avec moustiquaire, armoire ---
  const lit = contreMur(chambre, 1.45, 2.05);
  if (lit) {
    const yaw = YAW[lit.cote];
    const { boite, forme } = poser(lit.cx, lit.cz, yaw);
    const drap = c.choix([0xc8d8e8, 0xe8d0b0, 0xd8e0c8, 0xe0c0c8]);
    const pagne = c.choix([0x2a5ca8, 0xb03a2a, 0xd09a20, 0x2f7a4a]);
    // cadre en bois, matelas, drap, pagne plié, oreiller ; tête de lit contre le mur (+z local)
    boite(-0.72, 0, -1.0, 0.72, 0.32, 1.0, 0x6a4428, 'bois', 'couvert');
    boite(-0.68, 0.32, -0.97, 0.68, 0.5, 0.97, 0xe8e4d8, 'tissu', 'couvert');
    boite(-0.69, 0.5, -0.98, 0.69, 0.53, 0.55, drap, 'tissu');
    boite(-0.6, 0.53, -0.85, 0.6, 0.58, -0.35, pagne, 'tissu');
    boite(-0.55, 0.5, 0.62, 0.55, 0.64, 0.92, 0xf2f0ea, 'tissu');
    boite(-0.72, 0.32, 0.95, 0.72, 1.05, 1.02, 0x5a3820, 'bois');
    // moustiquaire nouée au-dessus du lit, pendue au plafond par une ficelle
    forme(new CylinderGeometry(0.05, 0.2, 0.75, 10), 0, 2.35, 0.1, 0xf0f0ea, 'toile');
    forme(new SphereGeometry(0.2, 10, 6), 0, 1.98, 0.1, 0xf0f0ea, 'toile', 1, 0.5, 1);
    forme(new CylinderGeometry(0.006, 0.006, 0.5, 4), 0, 2.95, 0.1, 0xd8d0c0, 'toile');
    meubles.push({ type: 'lit', x: lit.cx, z: lit.cz, yaw, l: 1.45, p: 2.05, piece });
  }
  const armoire = contreMur(chambre, 1.1, 0.58);
  if (armoire) {
    const yaw = YAW[armoire.cote];
    const { boite } = poser(armoire.cx, armoire.cz, yaw);
    const bois = c.choix([0x7a4e2c, 0x5e3c22, 0x8a6038]);
    boite(-0.55, 0, -0.29, 0.55, 1.95, 0.29, bois, 'bois', 'mur');
    // deux portes, poignées, miroir
    boite(-0.53, 0.08, -0.31, -0.01, 1.9, -0.29, bois, 'bois');
    boite(0.01, 0.08, -0.31, 0.53, 1.9, -0.29, bois, 'bois');
    boite(-0.06, 0.95, -0.34, -0.03, 1.12, -0.31, 0xc8b070, 'metal');
    boite(0.03, 0.95, -0.34, 0.06, 1.12, -0.31, 0xc8b070, 'metal');
    boite(0.12, 0.7, -0.32, 0.44, 1.7, -0.31, 0xb8c8d0, 'verre');
    meubles.push({ type: 'armoire', x: armoire.cx, z: armoire.cz, yaw, l: 1.1, p: 0.58, piece });
  }

  // --- séjour : frigo, table et chaises, meuble télé, natte, bouilloire ---
  const frigo = contreMur(sejour, 0.66, 0.68);
  if (frigo) {
    const yaw = YAW[frigo.cote];
    const { boite, forme } = poser(frigo.cx, frigo.cz, yaw);
    const blanc = c.choix([0xeeeeea, 0xe4e6e8, 0xd8dadc]);
    // caisse creuse (la porte est posée par le moteur) : dos, côtés, dessus, dessous, clayettes
    boite(-0.33, 0, 0.28, 0.33, 1.7, 0.34, blanc, 'lisse', 'mur');
    boite(-0.33, 0, -0.3, -0.29, 1.7, 0.3, blanc, 'lisse', 'mur');
    boite(0.29, 0, -0.3, 0.33, 1.7, 0.3, blanc, 'lisse', 'mur');
    boite(-0.33, 1.66, -0.3, 0.33, 1.7, 0.3, blanc, 'lisse');
    boite(-0.33, 0, -0.3, 0.33, 0.12, 0.3, 0x3a3a3a, 'lisse', 'couvert');
    boite(-0.29, 1.12, -0.26, 0.29, 1.14, 0.28, 0xdde6ea, 'verre');
    boite(-0.29, 0.68, -0.26, 0.29, 0.7, 0.28, 0xdde6ea, 'verre');
    // compartiment du haut : œufs et sachet de pain
    for (let i = 0; i < 6; i++) forme(new SphereGeometry(0.028, 8, 6), -0.2 + (i % 3) * 0.065, 1.44, 0.12 + Math.floor(i / 3) * 0.065, 0xf0e6d2, 'lisse', 1, 1.25, 1);
    boite(0.02, 1.38, 0.0, 0.26, 1.48, 0.22, 0xd8b070, 'toile');
    boite(-0.29, 1.36, -0.26, 0.29, 1.38, 0.28, 0xdde6ea, 'verre');
    // dedans : bouteilles d'eau, sachets d'eau, bissap (rouge), gingembre (jaune), plat couvert
    const bouteilles = [0x9ec8e8, 0x9ec8e8, 0xb02040, 0xe0c040, 0x9ec8e8];
    for (const [i, col] of bouteilles.entries()) forme(new CylinderGeometry(0.035, 0.035, 0.28, 8), -0.2 + i * 0.1, 0.84, 0.05, col, 'verre');
    forme(new CylinderGeometry(0.13, 0.11, 0.1, 14), 0.05, 1.19, 0.02, 0xc04020, 'lisse');
    boite(-0.24, 1.14, -0.1, -0.08, 1.22, 0.12, 0xe8e4d8, 'toile');
    meubles.push({ type: 'frigo', x: frigo.cx, z: frigo.cz, yaw, l: 0.66, p: 0.68, piece });
  }
  // table au milieu du séjour, loin des portes
  for (let k = 0; k < 20; k++) {
    const cx = sejour.x0 + 1.2 + c.alea() * Math.max(0.1, sejour.x1 - sejour.x0 - 2.4);
    const cz = sejour.z0 + 1.2 + c.alea() * Math.max(0.1, sejour.z1 - sejour.z0 - 2.4);
    const r: Rect = { x0: cx - 1.0, z0: cz - 0.95, x1: cx + 1.0, z1: cz + 0.95 };
    if (interdits.some((i) => chevauche(i, r)) || poses.some((q) => chevauche(q, r))) continue;
    poses.push(r);
    const yaw = c.alea() < 0.5 ? 0 : Math.PI / 2;
    const { boite, forme } = poser(cx, cz, yaw);
    const nappe = c.choix([0xd84a2a, 0x2a7ab8, 0xe8c040, 0x3a8a4a]);
    boite(-0.6, 0.72, -0.4, 0.6, 0.76, 0.4, 0x7a5030, 'bois', 'couvert');
    boite(-0.62, 0.76, -0.42, 0.62, 0.765, 0.42, nappe, 'toile');
    for (const [lx, lz] of [[-0.55, -0.35], [0.55, -0.35], [-0.55, 0.35], [0.55, 0.35]]) boite(lx - 0.03, 0, lz - 0.03, lx + 0.03, 0.72, lz + 0.03, 0x5a3820, 'bois');
    // plats : tô et sauce gombo, riz, pain, bouilloire, gobelets
    forme(new CylinderGeometry(0.16, 0.12, 0.06, 16), -0.28, 0.795, -0.08, 0xe8e2d0, 'lisse');
    forme(new SphereGeometry(0.11, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), -0.28, 0.82, -0.08, 0xf0ead8, 'lisse', 1, 0.6, 1);
    forme(new CylinderGeometry(0.1, 0.08, 0.06, 14), -0.02, 0.795, -0.12, 0x3a5a1a, 'lisse');
    forme(new CylinderGeometry(0.15, 0.11, 0.05, 16), 0.3, 0.79, 0.05, 0xd8d0b8, 'lisse');
    forme(new SphereGeometry(0.12, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0.3, 0.81, 0.05, 0xf4f0e4, 'lisse', 1, 0.45, 1);
    boite(0.02, 0.765, 0.18, 0.3, 0.83, 0.26, 0xd8a050, 'lisse');
    forme(new CylinderGeometry(0.035, 0.03, 0.09, 8), -0.45, 0.81, 0.22, 0x3080c0, 'lisse');
    forme(new CylinderGeometry(0.035, 0.03, 0.09, 8), 0.5, 0.81, -0.22, 0xd04030, 'lisse');
    // chaises en plastique de chaque côté
    const chaise = c.choix([0xf4f4f0, 0x2a6ab0, 0xd03a2a, 0x3a9a4a]);
    for (const s of [-1, 1]) {
      const zc = s * 0.72;
      boite(-0.22, 0.42, zc - 0.2, 0.22, 0.46, zc + 0.2, chaise, 'lisse', 'couvert');
      boite(-0.22, 0.46, zc + s * 0.18, 0.22, 0.88, zc + s * 0.21, chaise, 'lisse');
      for (const [lx, lz] of [[-0.19, -0.17], [0.19, -0.17], [-0.19, 0.17], [0.19, 0.17]]) boite(lx - 0.02, 0, zc + lz - 0.02, lx + 0.02, 0.42, zc + lz + 0.02, chaise, 'lisse');
    }
    meubles.push({ type: 'table', x: cx, z: cz, yaw, l: 1.2, p: 0.8, piece });
    break;
  }
  // meuble bas avec téléviseur et radio
  const tele = contreMur(sejour, 1.1, 0.45);
  if (tele) {
    const { boite } = poser(tele.cx, tele.cz, YAW[tele.cote]);
    boite(-0.55, 0, -0.22, 0.55, 0.55, 0.22, 0x5a3a22, 'bois', 'couvert');
    boite(-0.36, 0.55, -0.05, 0.36, 0.6, 0.12, 0x1a1a1a, 'lisse');
    boite(-0.4, 0.6, -0.02, 0.4, 1.06, 0.05, 0x141414, 'lisse');
    boite(-0.37, 0.63, -0.025, 0.37, 1.03, -0.02, 0x20303a, 'verre');
    boite(0.2, 0.55, -0.2, 0.5, 0.68, -0.06, 0x3a3a3a, 'lisse');
  }
  // natte tressée au sol et bouilloire en plastique
  for (let k = 0; k < 10; k++) {
    const cx = sejour.x0 + 1 + c.alea() * Math.max(0.1, sejour.x1 - sejour.x0 - 2);
    const cz = sejour.z0 + 1 + c.alea() * Math.max(0.1, sejour.z1 - sejour.z0 - 2);
    const r: Rect = { x0: cx - 0.9, z0: cz - 0.6, x1: cx + 0.9, z1: cz + 0.6 };
    if (interdits.some((i) => chevauche(i, r, -0.2)) || poses.some((q) => chevauche(q, r))) continue;
    poses.push(r);
    c.sur('toile', () => c.t.boite(r.x0, 0.03, r.z0, r.x1, 0.045, r.z1, c.couleur(c.choix([0xc8a060, 0xb89048, 0xd4b070]), 0.05)));
    c.sur('toile', () => c.t.boite(r.x0 + 0.1, 0.045, cz - 0.05, r.x1 - 0.1, 0.05, cz + 0.05, c.couleur(c.choix([0xb03a2a, 0x2a5ca8, 0x2f7a4a]), 0.03)));
    const b = contreMur(sejour, 0.3, 0.3);
    if (b) {
      const { forme } = poser(b.cx, b.cz, YAW[b.cote]);
      forme(new CylinderGeometry(0.08, 0.11, 0.24, 12), 0, 0.12, 0, c.choix([0x2a8ac8, 0xd03a2a, 0x3aaa4a, 0xe8c030]), 'lisse');
      forme(new CylinderGeometry(0.012, 0.02, 0.16, 6), 0.11, 0.2, 0, 0x2a8ac8, 'lisse');
    }
    break;
  }
  return meubles;
}
