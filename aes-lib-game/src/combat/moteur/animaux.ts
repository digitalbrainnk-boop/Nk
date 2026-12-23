// Animaux domestiques des cours et des terrains vagues : chèvres, moutons
// sahéliens, poules, ânes et zébus. Modèles simples (corps, tête, pattes
// articulées) en couleurs par sommet ; ils broutent, se promènent, picorent
// et s'enfuient quand on tire près d'eux. Ils ne sont pas des cibles.
import {
  BoxGeometry,
  BufferAttribute,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { EspeceAnimal } from './cours';
import type { Monde } from './monde';

let materiau: MeshStandardMaterial | null = null;
const mat = () => (materiau ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }));

type Piece = [BufferGeometry, Matrix4, number];

const qx = new Quaternion();
const qy = new Quaternion();
const qz = new Quaternion();
const AX = new Vector3(1, 0, 0);
const AY = new Vector3(0, 1, 0);
const AZ = new Vector3(0, 0, 1);
/** Matrice : position, échelle, puis rotations autour de x, y et z (en radians). */
const M = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new Matrix4().compose(
    new Vector3(x, y, z),
    qx.setFromAxisAngle(AX, rx).clone().multiply(qy.setFromAxisAngle(AY, ry)).multiply(qz.setFromAxisAngle(AZ, rz)),
    new Vector3(sx, sy, sz),
  );

function fusion(pieces: Piece[]): BufferGeometry {
  const gs = pieces.map(([g0, m, c]) => {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m);
    g.deleteAttribute('uv');
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    const r = ((c >> 16) & 255) / 255;
    const v = ((c >> 8) & 255) / 255;
    const b = (c & 255) / 255;
    // couleurs en sRGB → linéaire approximatif
    for (let i = 0; i < n; i++) {
      col[i * 3] = r ** 2.2;
      col[i * 3 + 1] = v ** 2.2;
      col[i * 3 + 2] = b ** 2.2;
    }
    g.setAttribute('color', new BufferAttribute(col, 3));
    return g;
  });
  const f = mergeGeometries(gs, false)!;
  for (const g of gs) g.dispose();
  return f;
}

const sphere = new SphereGeometry(1, 10, 7);
const cyl = new CylinderGeometry(1, 1, 1, 7);
const cone = new ConeGeometry(1, 1, 7);
const cube = new BoxGeometry(1, 1, 1);

interface Gabarit {
  corps: BufferGeometry;
  tete: BufferGeometry;
  /** Position de l'attache de la tête (cou) dans le repère du corps. */
  cou: Vector3;
  jambe: BufferGeometry;
  hanches: [number, number, number][];
  vitesseMarche: number;
  vitesseFuite: number;
  rayon: number;
  /** Amplitude du pas. */
  pas: number;
}

const gabarits = new Map<string, Gabarit>();

/** Pelages : couleur principale et secondaire (taches, tête). */
const PELAGES: Record<EspeceAnimal, [number, number][]> = {
  chevre: [[0x5a3a24, 0xe8e0d0], [0x1e1a18, 0xe8e0d0], [0x8a5a34, 0x3a2a1c], [0xe6dccb, 0x6a4a30], [0xb88a5a, 0xf0e8da]],
  mouton: [[0xe8e2d4, 0x1e1a18], [0xe8e2d4, 0x6a3e24], [0x8a5a3a, 0xe8e2d4], [0xd8ccb4, 0xd8ccb4]],
  poule: [[0x8a4a24, 0xb83a1a], [0xeae4d8, 0xc83a24], [0x2a2622, 0xb83a1a], [0xa88450, 0xc83a24]],
  ane: [[0x8a8580, 0xd8d4cc], [0x6a5a4c, 0xd8d0c0]],
  vache: [[0xe6e0d4, 0x9a9a92], [0x9a5a34, 0xe0d8c8], [0xc8b090, 0x6a5444], [0x2a2420, 0xe6e0d4], [0xb07040, 0xb07040]],
};

function gabarit(espece: EspeceAnimal, variante: number): Gabarit {
  const cle = `${espece}-${variante}`;
  const deja = gabarits.get(cle);
  if (deja) return deja;
  const [c1, c2] = PELAGES[espece][variante % PELAGES[espece].length];
  const corne = 0x3a3028;
  const sabot = 0x2a2420;
  let g: Gabarit;
  if (espece === 'poule') {
    const corps = fusion([
      [sphere, M(0, 0.24, 0, 0.13, 0.12, 0.17), c1],
      [cone, M(0, 0.33, 0.13, 0.07, 0.18, 0.04, -0.7), c1],
      [sphere, M(0, 0.2, -0.02, 0.11, 0.09, 0.13), c1],
    ]);
    const tete = fusion([
      [sphere, M(0, 0.07, -0.03, 0.055, 0.06, 0.06), c1],
      [cube, M(0, 0.135, -0.03, 0.012, 0.04, 0.06), c2],
      [cone, M(0, 0.07, -0.1, 0.015, 0.04, 0.015, -Math.PI / 2), 0xd8a830],
      [sphere, M(0, 0.03, -0.075, 0.015, 0.025, 0.015), c2],
    ]);
    const jambe = fusion([[cyl, M(0, -0.06, 0, 0.012, 0.12, 0.012), 0xd8a830]]);
    g = { corps, tete, cou: new Vector3(0, 0.3, -0.12), jambe, hanches: [[-0.05, 0.14, 0], [0.05, 0.14, 0]], vitesseMarche: 0.35, vitesseFuite: 2.6, rayon: 0.18, pas: 0.6 };
  } else {
    // quadrupèdes : dimensions selon l'espèce
    const d = {
      chevre: { h: 0.42, L: 0.42, l: 0.2, hc: 0.24, tete: 0.11, jambe: 0.022 },
      mouton: { h: 0.5, L: 0.48, l: 0.22, hc: 0.26, tete: 0.12, jambe: 0.024 },
      ane: { h: 0.68, L: 0.62, l: 0.28, hc: 0.32, tete: 0.15, jambe: 0.04 },
      vache: { h: 0.74, L: 0.82, l: 0.36, hc: 0.4, tete: 0.17, jambe: 0.05 },
    }[espece];
    const yC = d.h + d.hc * 0.9;
    const pieces: Piece[] = [
      [sphere, M(0, yC, 0, d.l, d.hc, d.L), c1],
      [sphere, M(0, yC - d.hc * 0.25, d.L * 0.3, d.l * 0.92, d.hc * 0.8, d.L * 0.55), espece === 'chevre' && variante % 2 ? c2 : c1],
      // queue
      [cyl, M(0, yC - (espece === 'vache' || espece === 'ane' ? d.hc * 0.7 : 0), d.L * 0.98, 0.015 + d.jambe * 0.25, espece === 'vache' || espece === 'ane' ? d.h * 0.85 : d.hc * 0.7, 0.015 + d.jambe * 0.25, espece === 'chevre' ? 0.9 : 0.15), c1],
    ];
    if (espece === 'vache') {
      pieces.push([sphere, M(0, yC + d.hc * 0.85, -d.L * 0.55, d.l * 0.55, d.hc * 0.55, d.L * 0.22), c1]); // bosse du zébu
      pieces.push([sphere, M(0, yC - d.hc * 0.75, -d.L * 0.7, d.l * 0.3, d.hc * 0.6, d.L * 0.25), c1]); // fanon
      pieces.push([sphere, M(0, yC + 0.3 - d.hc * 0.3, d.L * 1.0 + 0.05, 0.05, 0.12, 0.05), 0x1e1a18]);
    }
    if (espece === 'ane') pieces.push([cube, M(0, yC + d.hc * 0.95, 0, 0.04, 0.02, d.L * 1.6), 0x3a3430]); // raie dorsale
    const corps = fusion(pieces);
    // tête et cou, repère : attache du cou à l'origine, tête vers -z
    const t = d.tete;
    const tetePieces: Piece[] = [
      [cyl, M(0, t * 1.2, -t * 0.7, t * 0.6, t * 2.6, t * 0.6, -0.55), c1],
      [sphere, M(0, t * 2.3, -t * 2.0, t * 0.75, t * 0.75, t * 1.25, 0.25), espece === 'mouton' || espece === 'chevre' ? c2 : c1],
      [sphere, M(0, t * 1.95, -t * 3.0, t * 0.5, t * 0.48, t * 0.55), espece === 'ane' ? c2 : espece === 'vache' ? 0x3a3028 : c2],
    ];
    const oreille = espece === 'ane' ? [0.18, 0.05, -0.15] : espece === 'mouton' || espece === 'chevre' ? [0.13, 0.03, 0.9] : [0.1, 0.03, 1.1];
    for (const s of [-1, 1]) {
      tetePieces.push([sphere, M(s * t * 0.85, t * 2.6 + (espece === 'ane' ? t * 0.9 : 0), -t * 1.7, oreille[1] * 2.5, espece === 'ane' ? oreille[0] * 1.6 : oreille[1] * 1.5, oreille[0] * 0.55, 0, 0, s * oreille[2]), c1]);
      if (espece === 'chevre') tetePieces.push([cone, M(s * t * 0.35, t * 3.15, -t * 1.6, t * 0.12, t * 1.1, t * 0.12, 0.7, 0, s * 0.15), corne]);
      if (espece === 'vache') {
        tetePieces.push([cone, M(s * t * 1.05, t * 3.25, -t * 1.75, t * 0.15, t * 1.5, t * 0.15, 0.2, 0, -s * 0.45), 0xd8ccb0]);
        tetePieces.push([cyl, M(s * t * 0.6, t * 2.8, -t * 1.75, t * 0.16, t * 0.7, t * 0.16, 0, 0, -s * 1.1), 0xd8ccb0]);
      }
    }
    if (espece === 'chevre') tetePieces.push([cone, M(0, t * 1.35, -t * 3.0, t * 0.12, t * 0.6, t * 0.12, Math.PI), 0x2a2420]); // barbiche
    if (espece === 'ane') tetePieces.push([cube, M(0, t * 2.4, -t * 0.4, 0.03, t * 1.6, t * 1.6, -0.5), 0x2a2622]); // crinière
    const tete = fusion(tetePieces);
    const lj = d.h;
    const jambe = fusion([
      [cyl, M(0, -lj / 2, 0, d.jambe, lj, d.jambe), espece === 'mouton' && variante % 2 === 0 ? c2 : c1],
      [cyl, M(0, -lj + 0.03, 0, d.jambe * 1.15, 0.06, d.jambe * 1.15), sabot],
    ]);
    const hx = d.l * 0.55;
    g = {
      corps,
      tete,
      cou: new Vector3(0, yC + d.hc * 0.35, -d.L * 0.85),
      jambe,
      hanches: [[-hx, d.h, -d.L * 0.62], [hx, d.h, -d.L * 0.62], [-hx, d.h, d.L * 0.62], [hx, d.h, d.L * 0.62]],
      vitesseMarche: espece === 'vache' ? 0.6 : espece === 'ane' ? 0.7 : 0.55,
      vitesseFuite: espece === 'vache' ? 3.8 : espece === 'ane' ? 4.2 : 3.6,
      rayon: d.L * 0.8,
      pas: 0.45,
    };
  }
  gabarits.set(cle, g);
  return g;
}

type Etat = 'paitre' | 'marcher' | 'fuir';

export interface Bruit {
  x: number;
  y: number;
  z: number;
  rayon: number;
  t: number;
}

export class Animal {
  readonly groupe = new Group();
  readonly pos = new Vector3();
  private yaw = Math.random() * Math.PI * 2;
  private tete: Mesh;
  private jambes: Mesh[] = [];
  private g: Gabarit;
  private etat: Etat = 'paitre';
  private minuteur = Math.random() * 4;
  private cible = new Vector3();
  private vitesse = 0;
  private phase = Math.random() * 6;
  private prochainCri = 4 + Math.random() * 14;
  private dernierBruit = -99;

  constructor(
    readonly espece: EspeceAnimal,
    x: number,
    z: number,
    private zone: { x: number; z: number; r: number },
    ombres: boolean,
  ) {
    this.g = gabarit(espece, Math.floor(Math.random() * 5));
    this.pos.set(x, 0, z);
    const corps = new Mesh(this.g.corps, mat());
    corps.castShadow = ombres;
    this.groupe.add(corps);
    this.tete = new Mesh(this.g.tete, mat());
    this.tete.position.copy(this.g.cou);
    this.groupe.add(this.tete);
    for (const [hx, hy, hz] of this.g.hanches) {
      const j = new Mesh(this.g.jambe, mat());
      j.position.set(hx, hy, hz);
      this.jambes.push(j);
      this.groupe.add(j);
    }
    const e = espece === 'poule' ? 0.9 + Math.random() * 0.25 : 0.88 + Math.random() * 0.22;
    this.groupe.scale.setScalar(e);
    this.groupe.position.copy(this.pos);
    this.groupe.rotation.y = this.yaw;
    this.cible.copy(this.pos);
  }

  /**
   * Fait vivre l'animal. `bruits` : coups de feu et explosions récents ;
   * `observateur` : la caméra (l'animal est caché et figé au-delà de 70 m).
   */
  maj(dt: number, temps: number, monde: Monde, bruits: Bruit[], joueur: Vector3, observateur: Vector3, crier: (espece: EspeceAnimal, pos: Vector3) => void) {
    const loin = this.pos.distanceToSquared(observateur) > 70 * 70;
    this.groupe.visible = !loin;
    // un coup de feu proche : fuite
    for (const b of bruits) {
      if (b.t <= this.dernierBruit) continue;
      const d = Math.hypot(b.x - this.pos.x, b.z - this.pos.z);
      if (d < Math.max(14, b.rayon * 0.6)) {
        this.dernierBruit = b.t;
        const dx = this.pos.x - b.x || Math.random() - 0.5;
        const dz = this.pos.z - b.z || Math.random() - 0.5;
        const n = Math.hypot(dx, dz) || 1;
        const r = Math.max(this.zone.r * 2.5, 9);
        this.cible.set(this.pos.x + (dx / n) * 9, 0, this.pos.z + (dz / n) * 9);
        // rester dans les parages de la zone
        const ox = this.cible.x - this.zone.x;
        const oz = this.cible.z - this.zone.z;
        const no = Math.hypot(ox, oz);
        if (no > r) this.cible.set(this.zone.x + (ox / no) * r, 0, this.zone.z + (oz / no) * r);
        if (this.etat !== 'fuir' && !loin) crier(this.espece, this.pos);
        this.etat = 'fuir';
        this.minuteur = 3.5 + Math.random() * 2;
      }
    }
    // le joueur trop près : on s'écarte
    const dj = Math.hypot(joueur.x - this.pos.x, joueur.z - this.pos.z);
    if (this.etat === 'paitre' && dj < 1.8) {
      const n = dj || 1;
      this.cible.set(this.pos.x + ((this.pos.x - joueur.x) / n) * 3, 0, this.pos.z + ((this.pos.z - joueur.z) / n) * 3);
      this.etat = 'marcher';
      this.minuteur = 3;
    }
    this.minuteur -= dt;
    if (this.minuteur <= 0) {
      if (this.etat === 'paitre') {
        this.etat = 'marcher';
        const a = Math.random() * Math.PI * 2;
        const r = Math.sqrt(Math.random()) * this.zone.r;
        this.cible.set(this.zone.x + Math.cos(a) * r, 0, this.zone.z + Math.sin(a) * r);
        this.minuteur = 8;
      } else {
        this.etat = 'paitre';
        this.minuteur = 3 + Math.random() * 6;
      }
    }
    // déplacement vers la cible
    const dx = this.cible.x - this.pos.x;
    const dz = this.cible.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const vVoulue = this.etat === 'paitre' || d < 0.25 ? 0 : this.etat === 'fuir' ? this.g.vitesseFuite : this.g.vitesseMarche;
    this.vitesse += (vVoulue - this.vitesse) * Math.min(1, dt * (this.etat === 'fuir' ? 6 : 3));
    if (this.etat === 'marcher' && d < 0.25) {
      this.etat = 'paitre';
      this.minuteur = 3 + Math.random() * 6;
    }
    if (this.vitesse > 0.02 && d > 0.01) {
      // forward = -z : yaw tel que (-sin, -cos) pointe vers la cible
      const voulu = Math.atan2(-dx, -dz);
      let ecart = voulu - this.yaw;
      while (ecart > Math.PI) ecart -= Math.PI * 2;
      while (ecart < -Math.PI) ecart += Math.PI * 2;
      this.yaw += ecart * Math.min(1, dt * (this.etat === 'fuir' ? 7 : 3));
      const p = { x: this.pos.x - Math.sin(this.yaw) * this.vitesse * dt, z: this.pos.z - Math.cos(this.yaw) * this.vitesse * dt };
      const avant = { x: p.x, z: p.z };
      monde.collision(p, this.g.rayon * 0.6, 0.2, 0.8);
      const bloque = Math.hypot(p.x - avant.x, p.z - avant.z) > this.vitesse * dt * 0.6;
      this.pos.x = p.x;
      this.pos.z = p.z;
      if (bloque && this.etat !== 'fuir') {
        this.etat = 'paitre';
        this.minuteur = 1 + Math.random() * 2;
      }
      this.pos.y = monde.hauteurSol(this.pos.x, this.pos.z, 0.6);
    }
    if (loin) return;
    // cris de temps en temps
    this.prochainCri -= dt;
    if (this.prochainCri <= 0) {
      this.prochainCri = 9 + Math.random() * 18;
      if (this.pos.distanceToSquared(observateur) < 25 * 25) crier(this.espece, this.pos);
    }
    // animation : pattes en diagonale, tête qui broute ou picore
    const v = this.vitesse;
    this.phase += dt * (this.espece === 'poule' ? 14 : 5.5) * Math.min(2.2, v / this.g.vitesseMarche + 0.001) * (v > 0.03 ? 1 : 0);
    const amp = Math.min(0.75, this.g.pas * Math.min(1.6, v / this.g.vitesseMarche));
    this.jambes.forEach((j, i) => {
      const opp = this.jambes.length === 2 ? i : i === 0 || i === 3 ? 0 : 1;
      j.rotation.x = Math.sin(this.phase + opp * Math.PI) * amp;
    });
    let tx = 0;
    if (this.etat === 'paitre') tx = this.espece === 'poule' ? (Math.sin(temps * 9 + this.phase) > 0.6 ? 1.1 : 0.2) : 0.85 + Math.sin(temps * 1.3 + this.phase) * 0.1;
    else if (this.etat === 'fuir') tx = -0.15;
    // rotation négative autour de x : la tête s'abaisse vers l'avant
    this.tete.rotation.x += (-tx - this.tete.rotation.x) * Math.min(1, dt * 6);
    this.groupe.position.set(this.pos.x, this.pos.y + (v > 0.5 ? Math.abs(Math.sin(this.phase)) * 0.03 : 0), this.pos.z);
    this.groupe.rotation.y = this.yaw;
  }
}

/** Combien d'animaux au plus, selon les graphismes. */
export const MAX_ANIMAUX = { bas: 10, moyen: 18, eleve: 28 } as const;
