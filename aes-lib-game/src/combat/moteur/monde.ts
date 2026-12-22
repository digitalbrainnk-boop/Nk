// Le monde physique d'une mission : boîtes de collision, sols (étages,
// escaliers), points de couvert et graphe de navigation pour l'IA.
// Aucune dépendance à Three.js : testable directement.

export type GenreBoite = 'mur' | 'couvert' | 'sol';

export interface Boite {
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  genre: GenreBoite;
  actif: boolean;
}

export interface Sol {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  y: number;
  /** Rampe (escalier) : hauteur y0 côté min, y1 côté max, selon l'axe. */
  rampe?: { axe: 'x' | 'z'; y0: number; y1: number };
}

export interface PointCouvert {
  x: number;
  y: number;
  z: number;
  /** Direction qui s'éloigne de l'obstacle. */
  nx: number;
  nz: number;
  /** Obstacle haut (mur) : on se cache derrière et on tire depuis le côté. */
  haut: boolean;
  /** Position pour tirer (identique pour un couvert bas). */
  px: number;
  pz: number;
  occupe: number;
}

export interface NoeudNav {
  x: number;
  y: number;
  z: number;
  v: number[];
}

export interface Impact {
  t: number;
  nx: number;
  ny: number;
  nz: number;
  boite: Boite | null;
}

export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface Limites {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

const CELL = 4;
const RAYON_CORPS = 0.36;

export function hauteurSurSol(s: Sol, x: number, z: number): number {
  if (!s.rampe) return s.y;
  const t = s.rampe.axe === 'x' ? (x - s.x0) / (s.x1 - s.x0) : (z - s.z0) / (s.z1 - s.z0);
  return s.rampe.y0 + Math.max(0, Math.min(1, t)) * (s.rampe.y1 - s.rampe.y0);
}

export class Monde {
  readonly boites: Boite[];
  readonly sols: Sol[];
  readonly limites: Limites;
  couverts: PointCouvert[] = [];
  noeuds: NoeudNav[] = [];
  fumees: { x: number; y: number; z: number; r: number; fin: number }[] = [];
  temps = 0;

  private nx: number;
  private nz: number;
  private cellBoites: number[][];
  private cellSols: number[][];
  private cellNoeuds: number[][] = [];
  private cellCouverts: number[][] = [];
  private marque: Uint32Array;
  private tampon = 1;

  constructor(limites: Limites, boites: Boite[], sols: Sol[]) {
    this.limites = limites;
    this.boites = boites;
    this.sols = sols;
    this.nx = Math.ceil((limites.x1 - limites.x0) / CELL) + 1;
    this.nz = Math.ceil((limites.z1 - limites.z0) / CELL) + 1;
    this.cellBoites = Array.from({ length: this.nx * this.nz }, () => []);
    this.cellSols = Array.from({ length: this.nx * this.nz }, () => []);
    this.marque = new Uint32Array(Math.max(1, boites.length));
    boites.forEach((b, i) => this.inserer(this.cellBoites, b.x0, b.z0, b.x1, b.z1, i));
    sols.forEach((s, i) => this.inserer(this.cellSols, s.x0, s.z0, s.x1, s.z1, i));
  }

  /** Ajoute un obstacle pendant la partie (véhicule arrêté, épave). */
  ajouterBoite(b: Boite) {
    this.boites.push(b);
    if (this.marque.length < this.boites.length) {
      const m = new Uint32Array(this.boites.length * 2);
      m.set(this.marque);
      this.marque = m;
    }
    this.inserer(this.cellBoites, b.x0, b.z0, b.x1, b.z1, this.boites.length - 1);
  }

  private cx(x: number) {
    return Math.max(0, Math.min(this.nx - 1, Math.floor((x - this.limites.x0) / CELL)));
  }
  private cz(z: number) {
    return Math.max(0, Math.min(this.nz - 1, Math.floor((z - this.limites.z0) / CELL)));
  }
  private inserer(grille: number[][], x0: number, z0: number, x1: number, z1: number, i: number) {
    for (let a = this.cx(x0); a <= this.cx(x1); a++) for (let b = this.cz(z0); b <= this.cz(z1); b++) grille[b * this.nx + a].push(i);
  }

  /** Boîtes candidates autour d'une zone (sans doublon). */
  boitesDans(x0: number, z0: number, x1: number, z1: number): Boite[] {
    const t = ++this.tampon;
    const res: Boite[] = [];
    for (let a = this.cx(x0); a <= this.cx(x1); a++)
      for (let b = this.cz(z0); b <= this.cz(z1); b++)
        for (const i of this.cellBoites[b * this.nx + a]) {
          if (this.marque[i] === t) continue;
          this.marque[i] = t;
          const bo = this.boites[i];
          if (bo.actif) res.push(bo);
        }
    return res;
  }

  dansLimites(x: number, z: number) {
    const l = this.limites;
    return x >= l.x0 && x <= l.x1 && z >= l.z0 && z <= l.z1;
  }

  /** Hauteur du sol le plus haut atteignable sous (x, z), sans dépasser yMax. */
  hauteurSol(x: number, z: number, yMax: number): number {
    let best = 0;
    for (const i of this.cellSols[this.cz(z) * this.nx + this.cx(x)]) {
      const s = this.sols[i];
      if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) continue;
      const h = hauteurSurSol(s, x, z);
      if (h <= yMax && h > best) best = h;
    }
    return best;
  }

  /** Écarte un cercle (corps) des obstacles. Modifie p et renvoie true en cas de contact. */
  collision(p: { x: number; z: number }, r: number, yBas: number, yHaut: number): boolean {
    let touche = false;
    for (let iter = 0; iter < 2; iter++) {
      for (const b of this.boitesDans(p.x - r, p.z - r, p.x + r, p.z + r)) {
        if (b.y1 <= yBas || b.y0 >= yHaut) continue;
        const cx = Math.max(b.x0, Math.min(p.x, b.x1));
        const cz = Math.max(b.z0, Math.min(p.z, b.z1));
        const dx = p.x - cx;
        const dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 >= r * r) continue;
        touche = true;
        if (d2 > 1e-10) {
          const d = Math.sqrt(d2);
          p.x += (dx / d) * (r - d);
          p.z += (dz / d) * (r - d);
        } else {
          const gauche = p.x - b.x0;
          const droite = b.x1 - p.x;
          const avant = p.z - b.z0;
          const arriere = b.z1 - p.z;
          const m = Math.min(gauche, droite, avant, arriere);
          if (m === gauche) p.x = b.x0 - r;
          else if (m === droite) p.x = b.x1 + r;
          else if (m === avant) p.z = b.z0 - r;
          else p.z = b.z1 + r;
        }
      }
    }
    const l = this.limites;
    p.x = Math.max(l.x0 + r, Math.min(l.x1 - r, p.x));
    p.z = Math.max(l.z0 + r, Math.min(l.z1 - r, p.z));
    return touche;
  }

  /** Le corps tient-il à cet endroit (aucun obstacle) ? */
  libre(x: number, y: number, z: number, r = RAYON_CORPS, hauteur = 1.7): boolean {
    if (!this.dansLimites(x, z)) return false;
    for (const b of this.boitesDans(x - r, z - r, x + r, z + r)) {
      if (b.y1 <= y + 0.35 || b.y0 >= y + hauteur) continue;
      const cx = Math.max(b.x0, Math.min(x, b.x1));
      const cz = Math.max(b.z0, Math.min(z, b.z1));
      if ((x - cx) ** 2 + (z - cz) ** 2 < r * r) return false;
    }
    return true;
  }

  /** Premier obstacle touché par un rayon (direction normalisée). */
  rayon(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, max: number): Impact | null {
    let best = max;
    let res: Impact | null = null;
    if (dy < -1e-6) {
      const tg = -oy / dy;
      if (tg >= 0 && tg < best) {
        best = tg;
        res = { t: tg, nx: 0, ny: 1, nz: 0, boite: null };
      }
    }
    const t = ++this.tampon;
    let cx = this.cx(ox);
    let cz = this.cz(oz);
    const pasX = dx > 0 ? 1 : -1;
    const pasZ = dz > 0 ? 1 : -1;
    const bordX = this.limites.x0 + (cx + (dx > 0 ? 1 : 0)) * CELL;
    const bordZ = this.limites.z0 + (cz + (dz > 0 ? 1 : 0)) * CELL;
    let tMaxX = Math.abs(dx) > 1e-9 ? (bordX - ox) / dx : Infinity;
    let tMaxZ = Math.abs(dz) > 1e-9 ? (bordZ - oz) / dz : Infinity;
    const tDX = Math.abs(dx) > 1e-9 ? CELL / Math.abs(dx) : Infinity;
    const tDZ = Math.abs(dz) > 1e-9 ? CELL / Math.abs(dz) : Infinity;
    for (let n = 0; n < 400; n++) {
      for (const i of this.cellBoites[cz * this.nx + cx]) {
        if (this.marque[i] === t) continue;
        this.marque[i] = t;
        const b = this.boites[i];
        if (!b.actif) continue;
        const hit = rayonBoite(ox, oy, oz, dx, dy, dz, b, best);
        if (hit) {
          best = hit.t;
          res = { ...hit, boite: b };
        }
      }
      const sortie = Math.min(tMaxX, tMaxZ);
      if (sortie >= best) break;
      if (tMaxX < tMaxZ) {
        cx += pasX;
        tMaxX += tDX;
      } else {
        cz += pasZ;
        tMaxZ += tDZ;
      }
      if (cx < 0 || cz < 0 || cx >= this.nx || cz >= this.nz) break;
    }
    return res;
  }

  /** Ligne de vue entre deux points (murs et fumée). */
  visible(a: Point3, b: Point3, avecFumee = true): boolean {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dz = b.z - a.z;
    const d = Math.hypot(dx, dy, dz);
    if (d < 0.01) return true;
    const hit = this.rayon(a.x, a.y, a.z, dx / d, dy / d, dz / d, d);
    if (hit && hit.t < d - 0.08) return false;
    if (avecFumee) for (const f of this.fumees) if (f.fin > this.temps && distSegmentPoint(a, b, f) < f.r) return false;
    return true;
  }

  // ---------------- navigation ----------------

  /** Le passage en ligne droite de a à b est-il praticable à pied ? */
  passage(a: Point3, b: Point3): boolean {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.max(1, Math.ceil(d / 0.4));
    let y = a.y;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const x = a.x + (b.x - a.x) * t;
      const z = a.z + (b.z - a.z) * t;
      const attendu = a.y + (b.y - a.y) * t;
      const h = this.hauteurSol(x, z, Math.max(y, attendu) + 0.55);
      if (Math.abs(h - attendu) > 0.5 || h - y > 0.55) return false;
      if (!this.libre(x, h, z, 0.3)) return false;
      y = h;
    }
    return true;
  }

  construireNavigation(espacement: number, extra: Point3[] = []) {
    const pts: Point3[] = [];
    const ajouter = (x: number, y: number, z: number) => {
      if (!this.libre(x, y, z)) return;
      pts.push({ x, y, z });
    };
    const l = this.limites;
    const surfaces: Sol[] = [{ x0: l.x0, z0: l.z0, x1: l.x1, z1: l.z1, y: 0 }, ...this.sols];
    for (const s of surfaces) {
      const ax = Math.ceil(s.x0 / espacement) * espacement;
      const az = Math.ceil(s.z0 / espacement) * espacement;
      for (let x = ax; x <= s.x1; x += espacement)
        for (let z = az; z <= s.z1; z += espacement) {
          const y = hauteurSurSol(s, x, z);
          if (Math.abs(this.hauteurSol(x, z, y + 0.5) - y) > 0.05) continue;
          ajouter(x, y, z);
        }
      if (s.rampe) {
        const long = s.rampe.axe === 'x' ? s.x1 - s.x0 : s.z1 - s.z0;
        const n = Math.ceil(long / 0.8);
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const x = s.rampe.axe === 'x' ? s.x0 + t * (s.x1 - s.x0) : (s.x0 + s.x1) / 2;
          const z = s.rampe.axe === 'z' ? s.z0 + t * (s.z1 - s.z0) : (s.z0 + s.z1) / 2;
          ajouter(x, hauteurSurSol(s, x, z), z);
        }
      }
    }
    for (const p of extra) {
      const y = this.hauteurSol(p.x, p.z, p.y + 0.5);
      ajouter(p.x, y, p.z);
    }
    this.noeuds = pts.map((p) => ({ ...p, v: [] }));
    this.cellNoeuds = Array.from({ length: this.nx * this.nz }, () => []);
    this.noeuds.forEach((n, i) => this.cellNoeuds[this.cz(n.z) * this.nx + this.cx(n.x)].push(i));
    const portee = espacement * 1.5 + 0.01;
    this.noeuds.forEach((n, i) => {
      for (const j of this.noeudsAutour(n.x, n.z, portee)) {
        if (j <= i) continue;
        const m = this.noeuds[j];
        const d = Math.hypot(m.x - n.x, m.z - n.z);
        if (d > portee || d < 0.05) continue;
        if (Math.abs(m.y - n.y) > d * 0.8 + 0.3) continue;
        if (this.passage(n, m)) {
          n.v.push(j);
          m.v.push(i);
        }
      }
    });
  }

  private noeudsAutour(x: number, z: number, r: number): number[] {
    const res: number[] = [];
    for (let a = this.cx(x - r); a <= this.cx(x + r); a++) for (let b = this.cz(z - r); b <= this.cz(z + r); b++) res.push(...this.cellNoeuds[b * this.nx + a]);
    return res;
  }

  noeudProche(x: number, y: number, z: number, rayonMax = 4): number {
    let best = -1;
    let bd = Infinity;
    for (let r = 2; r <= rayonMax + 2; r += 2) {
      for (const i of this.noeudsAutour(x, z, r)) {
        const n = this.noeuds[i];
        const dy = Math.abs(n.y - y);
        if (dy > 1.6) continue;
        const d = Math.hypot(n.x - x, n.z - z) + dy * 2;
        if (d < bd && n.v.length > 0) {
          bd = d;
          best = i;
        }
      }
      if (best >= 0) return best;
    }
    return best;
  }

  /** Chemin (liste de points) entre deux positions, ou null si aucun. */
  chemin(de: Point3, vers: Point3, maxIter = 6000): Point3[] | null {
    const a = this.noeudProche(de.x, de.y, de.z);
    const b = this.noeudProche(vers.x, vers.y, vers.z);
    if (a < 0 || b < 0) return null;
    if (a === b) return [{ x: vers.x, y: this.noeuds[b].y, z: vers.z }];
    const N = this.noeuds.length;
    const g = new Float64Array(N).fill(Infinity);
    const parent = new Int32Array(N).fill(-1);
    const ferme = new Uint8Array(N);
    const tas = new Tas();
    const cible = this.noeuds[b];
    const h = (i: number) => {
      const n = this.noeuds[i];
      return Math.hypot(n.x - cible.x, n.y - cible.y, n.z - cible.z);
    };
    g[a] = 0;
    tas.ajouter(a, h(a));
    let iter = 0;
    while (tas.taille && iter++ < maxIter) {
      const i = tas.retirer();
      if (i === b) break;
      if (ferme[i]) continue;
      ferme[i] = 1;
      const n = this.noeuds[i];
      for (const j of n.v) {
        if (ferme[j]) continue;
        const m = this.noeuds[j];
        const c = g[i] + Math.hypot(m.x - n.x, m.y - n.y, m.z - n.z);
        if (c < g[j]) {
          g[j] = c;
          parent[j] = i;
          tas.ajouter(j, c + h(j));
        }
      }
    }
    if (parent[b] < 0) return null;
    const res: Point3[] = [];
    for (let i = b; i !== a && i >= 0; i = parent[i]) res.push({ x: this.noeuds[i].x, y: this.noeuds[i].y, z: this.noeuds[i].z });
    res.reverse();
    if (Math.hypot(vers.x - cible.x, vers.z - cible.z) < 2.5 && Math.abs(vers.y - cible.y) < 0.6) res.push({ ...vers });
    return res;
  }

  // ---------------- couverts ----------------

  construireCouverts() {
    const pts: PointCouvert[] = [];
    const ajouter = (x: number, z: number, nx: number, nz: number, haut: boolean, px: number, pz: number, yRef: number) => {
      const y = this.hauteurSol(x, z, yRef + 0.5);
      if (Math.abs(y - yRef) > 0.6) return;
      if (!this.libre(x, y, z, 0.3) || !this.libre(px, y, pz, 0.3)) return;
      if (pts.some((p) => Math.abs(p.x - x) < 0.7 && Math.abs(p.z - z) < 0.7 && Math.abs(p.y - y) < 1)) return;
      pts.push({ x, y, z, nx, nz, haut, px, pz, occupe: -1 });
    };
    for (const b of this.boites) {
      if (b.genre === 'sol') continue;
      const base = this.hauteurSol((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.y0 + 0.3);
      const h = b.y1 - Math.max(base, b.y0);
      if (h < 0.85 || b.y0 - base > 0.6) continue;
      const haut = h > 1.45;
      const faces: [number, number, number, number, number, number][] = [
        // [ax, az, bx, bz, nx, nz] : arête de la face et normale
        [b.x0, b.z0, b.x1, b.z0, 0, -1],
        [b.x0, b.z1, b.x1, b.z1, 0, 1],
        [b.x0, b.z0, b.x0, b.z1, -1, 0],
        [b.x1, b.z0, b.x1, b.z1, 1, 0],
      ];
      for (const [ax, az, bx, bz, nx, nz] of faces) {
        const long = Math.hypot(bx - ax, bz - az);
        if (long < 0.6) continue;
        const tx = (bx - ax) / long;
        const tz = (bz - az) / long;
        const off = 0.6;
        if (!haut) {
          const n = Math.max(1, Math.floor(long / 1.4));
          for (let i = 0; i < n; i++) {
            const t = (i + 0.5) * (long / n);
            const x = ax + tx * t + nx * off;
            const z = az + tz * t + nz * off;
            ajouter(x, z, nx, nz, false, x, z, base);
          }
        } else {
          // Aux deux coins : se cacher près du coin, tirer en sortant du coin.
          for (const s of [0.55, long - 0.55]) {
            const x = ax + tx * s + nx * off;
            const z = az + tz * s + nz * off;
            const dir = s < long / 2 ? -1 : 1;
            ajouter(x, z, nx, nz, true, x + tx * dir * 1.0, z + tz * dir * 1.0, base);
          }
        }
      }
    }
    this.couverts = pts;
    this.cellCouverts = Array.from({ length: this.nx * this.nz }, () => []);
    pts.forEach((p, i) => this.cellCouverts[this.cz(p.z) * this.nx + this.cx(p.x)].push(i));
  }

  couvertsProches(x: number, y: number, z: number, r: number): PointCouvert[] {
    const res: PointCouvert[] = [];
    for (let a = this.cx(x - r); a <= this.cx(x + r); a++)
      for (let b = this.cz(z - r); b <= this.cz(z + r); b++)
        for (const i of this.cellCouverts[b * this.nx + a]) {
          const p = this.couverts[i];
          if (Math.abs(p.y - y) < 2 && Math.hypot(p.x - x, p.z - z) <= r) res.push(p);
        }
    return res;
  }
}

function rayonBoite(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, b: Boite, max: number): Omit<Impact, 'boite'> | null {
  let tmin = 0;
  let tmax = max;
  let nx = 0;
  let ny = 0;
  let nz = 0;
  const axes: [number, number, number, number, 0 | 1 | 2][] = [
    [ox, dx, b.x0, b.x1, 0],
    [oy, dy, b.y0, b.y1, 1],
    [oz, dz, b.z0, b.z1, 2],
  ];
  for (const [o, d, a0, a1, axe] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o < a0 || o > a1) return null;
      continue;
    }
    let t0 = (a0 - o) / d;
    let t1 = (a1 - o) / d;
    let signe = -1;
    if (t0 > t1) {
      [t0, t1] = [t1, t0];
      signe = 1;
    }
    if (t0 > tmin) {
      tmin = t0;
      nx = axe === 0 ? signe : 0;
      ny = axe === 1 ? signe : 0;
      nz = axe === 2 ? signe : 0;
    }
    if (t1 < tmax) tmax = t1;
    if (tmin > tmax) return null;
  }
  if (tmin <= 0) return null; // origine à l'intérieur : on ignore
  return { t: tmin, nx, ny, nz };
}

export function distSegmentPoint(a: Point3, b: Point3, p: Point3): number {
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const l2 = abx * abx + aby * aby + abz * abz;
  let t = l2 > 0 ? ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(a.x + abx * t - p.x, a.y + aby * t - p.y, a.z + abz * t - p.z);
}

/** File de priorité minimale (tas binaire). */
class Tas {
  private ids: number[] = [];
  private cles: number[] = [];
  get taille() {
    return this.ids.length;
  }
  ajouter(id: number, cle: number) {
    const ids = this.ids;
    const cles = this.cles;
    ids.push(id);
    cles.push(cle);
    let i = ids.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (cles[p] <= cles[i]) break;
      [ids[p], ids[i]] = [ids[i], ids[p]];
      [cles[p], cles[i]] = [cles[i], cles[p]];
      i = p;
    }
  }
  retirer(): number {
    const ids = this.ids;
    const cles = this.cles;
    const top = ids[0];
    const dernierId = ids.pop()!;
    const derniereCle = cles.pop()!;
    if (ids.length) {
      ids[0] = dernierId;
      cles[0] = derniereCle;
      let i = 0;
      for (;;) {
        const g = 2 * i + 1;
        const d = g + 1;
        let m = i;
        if (g < ids.length && cles[g] < cles[m]) m = g;
        if (d < ids.length && cles[d] < cles[m]) m = d;
        if (m === i) break;
        [ids[m], ids[i]] = [ids[i], ids[m]];
        [cles[m], cles[i]] = [cles[i], cles[m]];
        i = m;
      }
    }
    return top;
  }
}
