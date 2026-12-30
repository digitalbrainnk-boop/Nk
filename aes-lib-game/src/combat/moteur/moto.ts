// Moto pilotable : modèle réaliste (tout-terrain militaire, police ou 125 des villes)
// quand il est chargé ; sinon petite 125 cm³ dessinée pièce par pièce : cadre, réservoir,
// selle, fourche qui braque, roues à rayons qui tournent, pot d'échappement,
// porte-bagages avec un bidon jaune. Conduite : joystick avant/arrière = gaz
// et frein, gauche/droite = direction ; la moto penche dans les virages.
import {
  BoxGeometry,
  BufferAttribute,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Boite, Monde } from './monde';
import { creerVehiculeReel, type ModeleVehicule } from './vehiculesReels';

type Piece = [BufferGeometry, Matrix4, number];

const qa = new Quaternion();
const qb = new Quaternion();
const qc = new Quaternion();
const AX = new Vector3(1, 0, 0);
const AY = new Vector3(0, 1, 0);
const AZ = new Vector3(0, 0, 1);
const M = (x: number, y: number, z: number, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) =>
  new Matrix4().compose(
    new Vector3(x, y, z),
    qa.setFromAxisAngle(AX, rx).clone().multiply(qb.setFromAxisAngle(AY, ry)).multiply(qc.setFromAxisAngle(AZ, rz)),
    new Vector3(sx, sy, sz),
  );

/** Tube entre deux points (cylindre orienté). */
function tube(a: [number, number, number], b: [number, number, number], r: number, c: number): Piece {
  const va = new Vector3(...a);
  const vb = new Vector3(...b);
  const d = vb.clone().sub(va);
  const L = d.length();
  const q = new Quaternion().setFromUnitVectors(AY, d.normalize());
  return [new CylinderGeometry(1, 1, 1, 8), new Matrix4().compose(va.add(vb).multiplyScalar(0.5), q, new Vector3(r, L, r)), c];
}

function fusion(pieces: Piece[]): BufferGeometry {
  const gs = pieces.map(([g0, m, c]) => {
    const g = (g0.index ? g0.toNonIndexed() : g0.clone()).applyMatrix4(m);
    g.deleteAttribute('uv');
    const n = g.getAttribute('position').count;
    const col = new Float32Array(n * 3);
    const r = (((c >> 16) & 255) / 255) ** 2.2;
    const v = (((c >> 8) & 255) / 255) ** 2.2;
    const b = ((c & 255) / 255) ** 2.2;
    for (let i = 0; i < n; i++) col.set([r, v, b], i * 3);
    g.setAttribute('color', new BufferAttribute(col, 3));
    return g;
  });
  const f = mergeGeometries(gs, false)!;
  for (const g of gs) g.dispose();
  return f;
}

let matBrillant: MeshStandardMaterial | null = null;
let matMat: MeshStandardMaterial | null = null;
const brillant = () => (matBrillant ??= new MeshStandardMaterial({ vertexColors: true, metalness: 0.55, roughness: 0.32 }));
const mat = () => (matMat ??= new MeshStandardMaterial({ vertexColors: true, metalness: 0.05, roughness: 0.85 }));

const CHROME = 0xc8ccd0;
const NOIR = 0x161616;
const GRIS = 0x4a4c50;
const R_ROUE = 0.3;
const EMPATTEMENT = 1.3;

/** Couleurs de carrosserie fréquentes. */
const PEINTURES = [0xb01e1e, 0x1e3e8a, 0x1a1a1c, 0xd0d0cc, 0x2a6a3a, 0x8a1a5a];

function roue(): { brillant: BufferGeometry; mat: BufferGeometry } {
  const b: Piece[] = [
    [new TorusGeometry(0.215, 0.014, 6, 24), M(0, 0, 0, 1, 1, 1, 0, Math.PI / 2), CHROME],
    [new CylinderGeometry(0.05, 0.05, 0.12, 10), M(0, 0, 0, 1, 1, 1, 0, 0, Math.PI / 2), CHROME],
  ];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.push([new CylinderGeometry(0.004, 0.004, 0.2, 4), M(0, Math.cos(a) * 0.11, Math.sin(a) * 0.11, 1, 1, 1, a, 0, 0), CHROME]);
  }
  const m: Piece[] = [[new TorusGeometry(0.255, 0.052, 8, 28), M(0, 0, 0, 1, 1, 1, 0, Math.PI / 2), NOIR]];
  return { brillant: fusion(b), mat: fusion(m) };
}

let cacheRoue: ReturnType<typeof roue> | null = null;

function meshes(b: BufferGeometry, m: BufferGeometry, ombres: boolean): Group {
  const g = new Group();
  const a = new Mesh(b, brillant());
  const c = new Mesh(m, mat());
  a.castShadow = c.castShadow = ombres;
  g.add(a, c);
  return g;
}

/** Repère de la moto : avant vers -z, sol à y = 0, roue avant en z = -0.65. */
function construire(couleur: number, ombres: boolean) {
  const zA = -EMPATTEMENT / 2;
  const zR = EMPATTEMENT / 2;
  const peint = couleur;
  const b: Piece[] = [
    // réservoir, caches latéraux, garde-boue arrière
    [new SphereGeometry(1, 14, 10), M(0, 0.86, -0.2, 0.15, 0.11, 0.27), peint],
    [new BoxGeometry(1, 1, 1), M(0, 0.66, 0.12, 0.2, 0.16, 0.3), peint],
    [new SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(0, 0.62, zR, 0.09, 0.16, 0.32, -0.25), peint],
    // moteur et ailettes
    [new BoxGeometry(1, 1, 1), M(0, 0.36, -0.08, 0.2, 0.22, 0.32), GRIS],
    ...Array.from({ length: 5 }, (_, i): Piece => [new BoxGeometry(1, 1, 1), M(0, 0.5 + i * 0.025, -0.24, 0.24, 0.012, 0.14, 0.35), GRIS]),
    // cadre
    tube([0, 0.92, zA + 0.2], [0, 0.42, -0.2], 0.03, peint),
    tube([0, 0.92, zA + 0.2], [0, 0.82, 0.05], 0.028, peint),
    tube([0, 0.82, 0.05], [0, 0.4, 0.18], 0.028, peint),
    // bras oscillant et amortisseurs
    tube([-0.09, 0.4, 0.15], [-0.09, R_ROUE, zR], 0.02, GRIS),
    tube([0.09, 0.4, 0.15], [0.09, R_ROUE, zR], 0.02, GRIS),
    tube([-0.1, 0.33, zR - 0.08], [-0.1, 0.78, zR - 0.22], 0.022, CHROME),
    tube([0.1, 0.33, zR - 0.08], [0.1, 0.78, zR - 0.22], 0.022, CHROME),
    // échappement chromé côté droit
    tube([0.06, 0.3, -0.22], [0.15, 0.26, 0.05], 0.025, CHROME),
    tube([0.15, 0.26, 0.05], [0.16, 0.35, zR - 0.05], 0.045, CHROME),
    // porte-bagages
    tube([-0.11, 0.84, zR - 0.15], [-0.11, 0.84, zR + 0.15], 0.012, CHROME),
    tube([0.11, 0.84, zR - 0.15], [0.11, 0.84, zR + 0.15], 0.012, CHROME),
    tube([-0.11, 0.84, zR + 0.15], [0.11, 0.84, zR + 0.15], 0.012, CHROME),
    // feu arrière
    [new BoxGeometry(1, 1, 1), M(0, 0.76, zR + 0.27, 0.1, 0.05, 0.04), 0xc01010],
    // repose-pieds
    tube([-0.22, 0.3, 0.02], [0.22, 0.3, 0.02], 0.014, CHROME),
    // béquille
    tube([-0.1, 0.32, 0.1], [-0.3, 0.02, 0.18], 0.012, GRIS),
  ];
  const m: Piece[] = [
    // selle longue
    [new BoxGeometry(1, 1, 1), M(0, 0.85, 0.27, 0.24, 0.07, 0.58), NOIR],
    [new SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(0, 0.885, 0.27, 0.12, 0.04, 0.29), 0x202020],
    // plaque (vierge) et bidon jaune sanglé sur le porte-bagages
    [new BoxGeometry(1, 1, 1), M(0, 0.68, zR + 0.32, 0.18, 0.1, 0.01, 0.3), 0xe8e2c8],
    [new BoxGeometry(1, 1, 1), M(0, 1.0, zR + 0.02, 0.2, 0.3, 0.16), 0xe0b818],
    [new CylinderGeometry(0.025, 0.025, 0.04, 8), M(0.05, 1.17, zR + 0.02), 0x2a2a2a],
    [new BoxGeometry(1, 1, 1), M(0, 1.0, zR + 0.02, 0.215, 0.025, 0.175), NOIR],
  ];
  const chassis = meshes(fusion(b), fusion(m), ombres);

  // fourche, phare, guidon (tournent ensemble autour de la colonne de direction)
  const tete = new Vector3(0, 0.95, zA + 0.17);
  const rel = (x: number, y: number, z: number): [number, number, number] => [x - tete.x, y - tete.y, z - tete.z];
  const fb: Piece[] = [
    tube(rel(-0.075, 1.0, zA + 0.14), rel(-0.075, R_ROUE, zA), 0.02, CHROME),
    tube(rel(0.075, 1.0, zA + 0.14), rel(0.075, R_ROUE, zA), 0.02, CHROME),
    tube(rel(-0.32, 1.08, zA + 0.24), rel(0.32, 1.08, zA + 0.24), 0.013, CHROME),
    [new SphereGeometry(1, 12, 8), M(...rel(0, 0.9, zA + 0.04), 0.085, 0.085, 0.07), CHROME],
    [new CylinderGeometry(0.07, 0.07, 0.01, 12), M(...rel(0, 0.9, zA - 0.022), 1, 1, 1, Math.PI / 2), 0xfff4d0],
    // compteur
    [new CylinderGeometry(0.05, 0.05, 0.04, 12), M(...rel(0, 1.06, zA + 0.15), 1, 1, 1, -1.0), GRIS],
    // rétroviseurs
    tube(rel(-0.24, 1.08, zA + 0.24), rel(-0.27, 1.26, zA + 0.24), 0.007, CHROME),
    tube(rel(0.24, 1.08, zA + 0.24), rel(0.27, 1.26, zA + 0.24), 0.007, CHROME),
    [new CylinderGeometry(0.05, 0.05, 0.012, 12), M(...rel(-0.27, 1.29, zA + 0.24), 1, 1, 1, Math.PI / 2), CHROME],
    [new CylinderGeometry(0.05, 0.05, 0.012, 12), M(...rel(0.27, 1.29, zA + 0.24), 1, 1, 1, Math.PI / 2), CHROME],
    // garde-boue avant
    [new SphereGeometry(1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(...rel(0, R_ROUE + 0.07, zA), 0.075, 0.09, 0.3), peint],
  ];
  const fm: Piece[] = [
    // poignées et leviers
    [new CylinderGeometry(0.02, 0.02, 0.12, 8), M(...rel(-0.29, 1.08, zA + 0.24), 1, 1, 1, 0, 0, Math.PI / 2), NOIR],
    [new CylinderGeometry(0.02, 0.02, 0.12, 8), M(...rel(0.29, 1.08, zA + 0.24), 1, 1, 1, 0, 0, Math.PI / 2), NOIR],
    [new BoxGeometry(1, 1, 1), M(...rel(0, 1.0, zA + 0.16), 0.17, 0.05, 0.07), NOIR],
  ];
  const fourche = meshes(fusion(fb), fusion(fm), ombres);
  fourche.position.copy(tete);
  cacheRoue ??= roue();
  const roueAv = meshes(cacheRoue.brillant, cacheRoue.mat, ombres);
  const roueAr = meshes(cacheRoue.brillant, cacheRoue.mat, ombres);
  roueAv.position.set(0, R_ROUE - tete.y, zA - tete.z);
  fourche.add(roueAv);
  roueAr.position.set(0, R_ROUE, zR);
  return { chassis, fourche, roueAv, roueAr };
}

export interface CommandeMoto {
  /** -1 (frein / marche arrière) à 1 (plein gaz). */
  gaz: number;
  /** -1 (gauche) à 1 (droite). */
  direction: number;
}

export class Moto {
  readonly groupe = new Group();
  private corps = new Group();
  private fourche: Group;
  private roueAv: Group;
  private roueAr: Group;
  readonly pos = new Vector3();
  yaw: number;
  vitesse = 0;
  private braquage = 0;
  private roulis = 0;
  private angleRoues = 0;
  pilotee = false;
  boite: Boite | null = null;
  /** Modèle réaliste utilisé (absent : moto dessinée). */
  modele?: ModeleVehicule;

  constructor(x: number, y: number, z: number, yaw: number, ombres: boolean, modele?: ModeleVehicule) {
    // modèle réaliste (militaire, police ou 125 des villes) s'il est chargé, sinon moto dessinée pièce par pièce
    const reel = modele ? creerVehiculeReel(modele, ombres) : null;
    if (reel) {
      this.modele = modele;
      this.fourche = new Group();
      this.roueAv = new Group();
      this.roueAr = new Group();
      this.corps.add(reel);
    } else {
      const p = construire(PEINTURES[Math.floor(Math.random() * PEINTURES.length)], ombres);
      this.fourche = p.fourche;
      this.roueAv = p.roueAv;
      this.roueAr = p.roueAr;
      this.corps.add(p.chassis, p.fourche, p.roueAr);
    }
    this.groupe.add(this.corps);
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.roulis = -0.13;
    this.placer();
  }

  /** km/h affichés au compteur. */
  get kmh() {
    return Math.round(Math.abs(this.vitesse) * 3.6);
  }

  /** Boîte de collision quand elle est garée. */
  garer(monde: Monde) {
    if (this.boite) this.boite.actif = false;
    const c = Math.abs(Math.cos(this.yaw));
    const lx = c > 0.7 ? 0.35 : 0.95;
    const lz = c > 0.7 ? 0.95 : 0.35;
    this.boite = { x0: this.pos.x - lx, y0: this.pos.y, z0: this.pos.z - lz, x1: this.pos.x + lx, y1: this.pos.y + 1.0, z1: this.pos.z + lz, genre: 'couvert', actif: true };
    monde.ajouterBoite(this.boite);
  }

  enfourcher() {
    this.pilotee = true;
    if (this.boite) this.boite.actif = false;
  }

  /**
   * Fait avancer la moto. Renvoie la vitesse du choc contre un obstacle (0 si aucun).
   */
  maj(dt: number, cmd: CommandeMoto | null, monde: Monde): number {
    let choc = 0;
    const v = this.vitesse;
    if (cmd) {
      const VMAX = 17;
      if (cmd.gaz > 0.05) this.vitesse += (v < 0 ? 9 : 6.2 * (1 - Math.max(0, v) / (VMAX * 1.05))) * cmd.gaz * dt;
      else if (cmd.gaz < -0.05) this.vitesse -= (v > 0.4 ? 11 : 2.5) * -cmd.gaz * dt;
      this.vitesse = Math.max(-2.2, Math.min(VMAX, this.vitesse));
      const maxBraquage = 0.55 - 0.33 * Math.min(1, Math.abs(this.vitesse) / VMAX);
      this.braquage += (cmd.direction * maxBraquage - this.braquage) * Math.min(1, dt * 7);
    } else this.braquage *= 1 - Math.min(1, dt * 4);
    // frottements
    const frottement = (cmd && Math.abs(cmd.gaz) > 0.05 ? 0.12 : 0.9) + Math.abs(this.vitesse) * 0.025;
    if (Math.abs(this.vitesse) < frottement * dt) this.vitesse = 0;
    else this.vitesse -= Math.sign(this.vitesse) * frottement * dt;
    // virage : vitesse angulaire du modèle « bicyclette »
    this.yaw -= (this.vitesse * Math.tan(this.braquage) / EMPATTEMENT) * dt;
    if (Math.abs(this.vitesse) > 0.01) {
      const p = { x: this.pos.x - Math.sin(this.yaw) * this.vitesse * dt, z: this.pos.z - Math.cos(this.yaw) * this.vitesse * dt };
      const voulu = { x: p.x, z: p.z };
      const touche = monde.collision(p, 0.5, this.pos.y + 0.3, this.pos.y + 1.3);
      if (touche) {
        const perdu = Math.hypot(p.x - voulu.x, p.z - voulu.z) / Math.max(1e-4, Math.abs(this.vitesse) * dt);
        if (perdu > 0.5 && Math.abs(this.vitesse) > 2) {
          choc = Math.abs(this.vitesse);
          this.vitesse *= 0.25;
        } else this.vitesse *= 1 - Math.min(0.5, dt * 3);
      }
      this.pos.x = p.x;
      this.pos.z = p.z;
      const sol = monde.hauteurSol(this.pos.x, this.pos.z, this.pos.y + 0.45);
      this.pos.y += (sol - this.pos.y) * Math.min(1, dt * 12);
    }
    // animation : roues, fourche, inclinaison (sur la béquille quand elle est garée)
    this.angleRoues -= (this.vitesse / R_ROUE) * dt;
    const roulisVoulu = !this.pilotee && Math.abs(this.vitesse) < 0.2 ? -0.13 : -this.braquage * Math.min(1, Math.abs(this.vitesse) / 7) * 0.9;
    this.roulis += (roulisVoulu - this.roulis) * Math.min(1, dt * 5);
    this.placer();
    return choc;
  }

  private placer() {
    this.groupe.position.copy(this.pos);
    this.groupe.rotation.set(0, this.yaw, 0);
    this.corps.rotation.z = this.roulis;
    this.fourche.rotation.y = -this.braquage;
    this.roueAv.rotation.x = this.angleRoues;
    this.roueAr.rotation.x = this.angleRoues;
  }

  /** Position des yeux du pilote (assis sur la selle) : repère de la moto penchée puis tournée. */
  yeux(v: Vector3): Vector3 {
    const h = 1.5;
    const zl = 0.14;
    const xl = -h * Math.sin(this.roulis);
    const yl = h * Math.cos(this.roulis);
    const c = Math.cos(this.yaw);
    const s = Math.sin(this.yaw);
    return v.set(this.pos.x + xl * c + zl * s, this.pos.y + yl, this.pos.z - xl * s + zl * c);
  }

  get inclinaison() {
    return this.roulis;
  }
}
