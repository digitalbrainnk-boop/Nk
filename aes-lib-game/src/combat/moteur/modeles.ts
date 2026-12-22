// Modèles 3D low-poly originaux : soldats, ennemis fictifs, civils, armes
// vues à la première personne, pick-up, avion cargo, drapeaux, cibles.
import {
  Color,
  CylinderGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
} from 'three';
import { Tampon, coul } from './geometrie';

export const MATERIAU = new MeshLambertMaterial({ vertexColors: true });

export type Coiffe = 'casque' | 'beret' | 'cagoule' | 'foulard' | 'aucune' | 'pagne' | 'chapeau';
export type ArmeModele = 'fusil' | 'pistolet' | 'aucune' | 'lourde' | 'sniper';
export type PaysDrapeau = 'bf' | 'mali' | 'niger';

export interface StyleHumain {
  tenue: [number, number, number];
  pantalon?: number;
  peau: number;
  coiffe: Coiffe;
  coiffeCouleur?: number;
  gilet?: number;
  drapeau?: PaysDrapeau;
  arme: ArmeModele;
  brassard?: number;
  echelle?: number;
}

/** Écusson de drapeau (bandes colorées), posé sur le côté gauche de l'épaule. */
function ecusson(t: Tampon, pays: PaysDrapeau, x: number, y: number, z: number) {
  const h = 0.12;
  const l = 0.16;
  const e = 0.012;
  const bande = (y0: number, y1: number, z0: number, z1: number, c: number) => t.boite(x - e, y + y0, z + z0, x + e, y + y1, z + z1, coul(c));
  if (pays === 'bf') {
    bande(h / 2, h, -l / 2, l / 2, 0xce1126);
    bande(0, h / 2, -l / 2, l / 2, 0x009e49);
    t.boite(x - e - 0.004, y + h / 2 - 0.018, z - 0.018, x - e, y + h / 2 + 0.018, z + 0.018, coul(0xfcd116));
  } else if (pays === 'mali') {
    bande(0, h, -l / 2, -l / 6, 0x14b53a);
    bande(0, h, -l / 6, l / 6, 0xfcd116);
    bande(0, h, l / 6, l / 2, 0xce1126);
  } else {
    bande((2 * h) / 3, h, -l / 2, l / 2, 0xe05206);
    bande(h / 3, (2 * h) / 3, -l / 2, l / 2, 0xffffff);
    bande(0, h / 3, -l / 2, l / 2, 0x0db02b);
    t.boite(x - e - 0.004, y + h / 2 - 0.016, z - 0.016, x - e, y + h / 2 + 0.016, z + 0.016, coul(0xe05206));
  }
}

/** Motif de camouflage : petites taches sur une boîte. */
function camoufler(t: Tampon, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, couleurs: [number, number, number], graine: number) {
  t.boite(x0, y0, z0, x1, y1, z1, coul(couleurs[0]));
  let s = graine;
  const alea = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5; i++) {
    const c = coul(couleurs[1 + (i % 2)]);
    const cx = x0 + alea() * (x1 - x0);
    const cy = y0 + alea() * (y1 - y0);
    const w = (x1 - x0) * 0.35;
    const hh = (y1 - y0) * 0.25;
    t.boite(Math.max(x0, cx - w / 2) - 0.004, Math.max(y0, cy - hh / 2), z1, Math.min(x1, cx + w / 2) + 0.004, Math.min(y1, cy + hh / 2), z1 + 0.006, c);
    t.boite(Math.max(x0, cx - w / 2) - 0.004, Math.max(y0, cy - hh / 2), z0 - 0.006, Math.min(x1, cx + w / 2) + 0.004, Math.min(y1, cy + hh / 2), z0, c);
  }
}

const cacheGeom = new Map<string, { corps: BufferGeometry; jambe: BufferGeometry; bras: BufferGeometry; arme: BufferGeometry | null }>();

function geometriesHumain(s: StyleHumain) {
  const cle = JSON.stringify(s);
  const deja = cacheGeom.get(cle);
  if (deja) return deja;
  const peau = coul(s.peau);
  // Corps : torse, gilet, tête, coiffe, écusson
  const c = new Tampon();
  camoufler(c, -0.23, 0.95, -0.13, 0.23, 1.5, 0.13, s.tenue, 7);
  if (s.gilet) {
    c.boite(-0.25, 1.05, -0.155, 0.25, 1.44, 0.155, coul(s.gilet));
    c.boite(-0.18, 1.1, -0.17, -0.04, 1.22, -0.155, coul(s.gilet).multiplyScalar(0.8));
    c.boite(0.04, 1.1, -0.17, 0.18, 1.22, -0.155, coul(s.gilet).multiplyScalar(0.8));
  }
  c.boite(-0.24, 0.93, -0.14, 0.24, 1.0, 0.14, coul(0x2a2620));
  c.boite(-0.07, 1.48, -0.07, 0.07, 1.54, 0.07, peau);
  c.boite(-0.11, 1.53, -0.12, 0.11, 1.79, 0.12, peau);
  // yeux
  c.boite(-0.075, 1.66, -0.125, -0.035, 1.685, -0.118, coul(0x111111));
  c.boite(0.035, 1.66, -0.125, 0.075, 1.685, -0.118, coul(0x111111));
  const cc = s.coiffeCouleur;
  switch (s.coiffe) {
    case 'casque':
      c.boite(-0.14, 1.72, -0.15, 0.14, 1.86, 0.15, coul(cc ?? 0x5e5f42));
      c.boite(-0.15, 1.7, -0.16, 0.15, 1.74, 0.16, coul(cc ?? 0x5e5f42).multiplyScalar(0.85));
      break;
    case 'beret':
      c.boite(-0.13, 1.76, -0.13, 0.15, 1.84, 0.13, coul(cc ?? 0x2f5a2a));
      break;
    case 'cagoule':
      c.boite(-0.12, 1.53, -0.13, 0.12, 1.64, 0.13, coul(cc ?? 0x23211e));
      c.boite(-0.12, 1.7, -0.13, 0.12, 1.82, 0.13, coul(cc ?? 0x23211e));
      c.boite(-0.12, 1.64, 0.0, 0.12, 1.7, 0.13, coul(cc ?? 0x23211e));
      break;
    case 'foulard':
      c.boite(-0.125, 1.53, -0.13, 0.125, 1.62, 0.13, coul(cc ?? 0x8a7a5a));
      c.boite(-0.125, 1.72, -0.13, 0.125, 1.84, 0.13, coul(cc ?? 0x8a7a5a));
      break;
    case 'pagne':
      c.boite(-0.13, 1.74, -0.13, 0.13, 1.9, 0.14, coul(cc ?? 0xe2a63b));
      break;
    case 'chapeau':
      c.boite(-0.2, 1.78, -0.2, 0.2, 1.81, 0.2, coul(cc ?? 0xc8b07a));
      c.boite(-0.11, 1.81, -0.11, 0.11, 1.9, 0.11, coul(cc ?? 0xc8b07a));
      break;
    default:
      c.boite(-0.115, 1.76, -0.125, 0.115, 1.81, 0.125, coul(0x15120f));
  }
  if (s.drapeau) ecusson(c, s.drapeau, -0.235, 1.3, 0);
  if (s.brassard) c.boite(0.231, 1.28, -0.08, 0.245, 1.36, 0.08, coul(s.brassard));
  // Jambe (pivot à la hanche)
  const j = new Tampon();
  const pant: [number, number, number] = s.pantalon ? [s.pantalon, s.pantalon, s.pantalon] : s.tenue;
  camoufler(j, -0.09, -0.83, -0.1, 0.09, 0, 0.1, pant, 3);
  j.boite(-0.1, -0.95, -0.14, 0.1, -0.8, 0.11, coul(0x2a221a));
  // Bras (pivot à l'épaule), tendus vers l'avant pour tenir l'arme
  const b = new Tampon();
  if (s.arme === 'aucune') {
    camoufler(b, 0.24, -0.55, -0.07, 0.36, 0.05, 0.07, s.tenue, 5);
    camoufler(b, -0.36, -0.55, -0.07, -0.24, 0.05, 0.07, s.tenue, 9);
    b.boite(0.25, -0.66, -0.06, 0.35, -0.55, 0.06, peau);
    b.boite(-0.35, -0.66, -0.06, -0.25, -0.55, 0.06, peau);
  } else {
    camoufler(b, 0.2, -0.12, -0.42, 0.32, 0.0, 0.02, s.tenue, 5);
    camoufler(b, -0.3, -0.1, -0.5, -0.18, 0.02, 0.02, s.tenue, 9);
    b.boite(0.12, -0.13, -0.5, 0.26, -0.03, -0.4, peau);
    b.boite(-0.05, -0.11, -0.62, 0.08, -0.01, -0.5, peau);
  }
  let a: Tampon | null = null;
  if (s.arme !== 'aucune') {
    a = new Tampon();
    const metal = coul(0x22252a);
    const bois = coul(0x5a3d28);
    if (s.arme === 'pistolet') {
      a.boite(0.11, -0.12, -0.75, 0.17, -0.02, -0.5, metal);
    } else {
      const long = s.arme === 'sniper' ? 1.05 : s.arme === 'lourde' ? 0.95 : 0.85;
      a.boite(0.1, -0.1, -0.2 - long * 0.55, 0.18, 0.0, -0.2, metal);
      a.boite(0.125, -0.07, -0.2 - long, 0.155, -0.03, -0.2 - long * 0.55, metal);
      a.boite(0.1, -0.12, -0.1, 0.18, -0.02, 0.12, bois);
      a.boite(0.11, -0.28, -0.48, 0.17, -0.1, -0.4, metal);
      if (s.arme === 'sniper') a.boite(0.115, 0.0, -0.55, 0.165, 0.07, -0.3, metal);
      if (s.arme === 'lourde') a.boite(0.08, -0.22, -0.45, 0.2, -0.1, -0.3, coul(0x3a4a2a));
    }
  }
  const res = { corps: c.creerGeometrie(), jambe: j.creerGeometrie(), bras: b.creerGeometrie(), arme: a ? a.creerGeometrie() : null };
  cacheGeom.set(cle, res);
  return res;
}

export type PoseHumain = 'normal' | 'mains-levees' | 'agenouille' | 'mort' | 'a-terre' | 'etourdi' | 'accroupi-peur';

export class ModeleHumain {
  readonly racine = new Group();
  private haut = new Group();
  private jambeG: Mesh;
  private jambeD: Mesh;
  private bras = new Group();
  private arme: Mesh | null = null;
  private phase = Math.random() * 6;
  private chute = 0;
  private recul = 0;

  constructor(style: StyleHumain) {
    const g = geometriesHumain(style);
    const corps = new Mesh(g.corps, MATERIAU);
    this.haut.add(corps);
    this.jambeG = new Mesh(g.jambe, MATERIAU);
    this.jambeD = new Mesh(g.jambe, MATERIAU);
    this.jambeG.position.set(-0.11, 0.95, 0);
    this.jambeD.position.set(0.11, 0.95, 0);
    this.bras.position.set(0, 1.42, 0);
    this.bras.add(new Mesh(g.bras, MATERIAU));
    if (g.arme) {
      this.arme = new Mesh(g.arme, MATERIAU);
      this.bras.add(this.arme);
    }
    this.haut.add(this.bras);
    this.racine.add(this.haut, this.jambeG, this.jambeD);
    const e = style.echelle ?? 1;
    this.racine.scale.setScalar(e);
  }

  /** Position de la bouche du canon (repère monde). */
  bouche(cible: Vector3): Vector3 {
    cible.set(0.14, -0.05, -1.05);
    this.bras.localToWorld(cible);
    return cible;
  }

  tirer() {
    this.recul = 1;
  }

  animer(dt: number, vitesse: number, accroupi: boolean, pose: PoseHumain, visePitch = 0) {
    if (pose === 'mort' || pose === 'a-terre') {
      this.chute = Math.min(1, this.chute + dt * 3);
      const k = this.chute;
      this.racine.children.forEach(() => undefined);
      this.haut.rotation.x = -k * 1.45;
      this.haut.position.set(0, -k * 0.75, k * 0.5);
      this.jambeG.rotation.x = -k * 1.45;
      this.jambeD.rotation.x = -k * 1.35;
      this.jambeG.position.y = 0.95 - k * 0.78;
      this.jambeD.position.y = 0.95 - k * 0.78;
      this.jambeG.position.z = k * 0.45;
      this.jambeD.position.z = k * 0.45;
      if (this.arme) this.arme.visible = pose === 'a-terre';
      return;
    }
    if (this.chute > 0) {
      this.chute = Math.max(0, this.chute - dt * 2);
      if (this.chute === 0) {
        this.haut.rotation.x = 0;
        this.jambeG.position.z = this.jambeD.position.z = 0;
      }
    }
    if (this.arme) this.arme.visible = pose !== 'mains-levees';
    const baisse = accroupi || pose === 'agenouille' || pose === 'accroupi-peur' ? 0.42 : 0;
    this.haut.position.set(0, -baisse, 0);
    this.haut.rotation.x = pose === 'accroupi-peur' ? 0.35 : 0;
    const sj = baisse ? 0.55 : 1;
    this.jambeG.scale.y = this.jambeD.scale.y = sj;
    this.jambeG.position.y = this.jambeD.position.y = 0.95 * sj;
    if (vitesse > 0.2 && !baisse) {
      this.phase += dt * vitesse * 2.6;
      const a = Math.sin(this.phase) * Math.min(0.7, vitesse * 0.2);
      this.jambeG.rotation.x = a;
      this.jambeD.rotation.x = -a;
    } else {
      this.jambeG.rotation.x *= 0.8;
      this.jambeD.rotation.x *= 0.8;
    }
    this.recul = Math.max(0, this.recul - dt * 10);
    switch (pose) {
      case 'mains-levees':
        this.bras.rotation.set(-2.7, 0, 0);
        break;
      case 'agenouille':
        this.bras.rotation.set(-2.4, 0, 0);
        break;
      case 'etourdi':
        this.bras.rotation.set(-1.9 + Math.sin(this.phase++ * 0.1) * 0.1, 0, 0);
        break;
      case 'accroupi-peur':
        this.bras.rotation.set(-2.5, 0, 0);
        break;
      default:
        this.bras.rotation.set(Math.max(-0.6, Math.min(0.6, visePitch)) + this.recul * 0.12, 0, 0);
    }
  }
}

// ---------------- styles prêts à l'emploi ----------------

export const PEAUX = [0x5a3a26, 0x6b4630, 0x4a2f20, 0x7a5236, 0x3d2619, 0x825a3c];

const TENUES: Record<string, [number, number, number]> = {
  'tenue-sahel': [0xb3a074, 0x857553, 0x66643f],
  'tenue-laterite': [0x9a5a3a, 0x6e3f2a, 0x8a7a5a],
  'tenue-nuit': [0x3a4250, 0x2a3038, 0x4a5260],
  'tenue-desert': [0xc8b083, 0xa8906a, 0xd8c49a],
  'tenue-savane': [0x6b7a45, 0x8a7a4a, 0x4a5a32],
  'tenue-honneur': [0x2f4a35, 0x3a5a40, 0x26402c],
};
export const couleursTenue = (id: string): [number, number, number] => TENUES[id] ?? TENUES['tenue-sahel'];

export function styleSoldat(pays: PaysDrapeau, tenue: string, peau: number, arme: ArmeModele, medecin = false): StyleHumain {
  return { tenue: couleursTenue(tenue), peau, coiffe: 'casque', gilet: 0x4f5236, drapeau: pays, arme, brassard: medecin ? 0xf2f2f2 : undefined };
}

export function styleEnnemi(type: 'fantassin' | 'chef' | 'poseur', alea: () => number): StyleHumain {
  const tenues: [number, number, number][] = [
    [0x2e2c29, 0x3a3631, 0x24221f],
    [0x3b3a30, 0x2e2d26, 0x46443a],
    [0x463c33, 0x332b25, 0x2b2622],
  ];
  if (type === 'chef') return { tenue: [0x3a3a3f, 0x2c2c30, 0x47474c], peau: PEAUX[Math.floor(alea() * PEAUX.length)], coiffe: 'foulard', coiffeCouleur: 0x5a4e3e, gilet: 0x2b2620, arme: 'fusil', echelle: 1.07 };
  return {
    tenue: tenues[Math.floor(alea() * tenues.length)],
    peau: PEAUX[Math.floor(alea() * PEAUX.length)],
    coiffe: alea() < 0.6 ? 'cagoule' : 'foulard',
    coiffeCouleur: alea() < 0.5 ? 0x23211e : 0x4a4236,
    gilet: alea() < 0.6 ? 0x3e3426 : undefined,
    arme: type === 'poseur' ? 'pistolet' : alea() < 0.15 ? 'lourde' : 'fusil',
  };
}

export function styleCivil(alea: () => number): StyleHumain {
  const vives = [0xe2a63b, 0x2f7a8a, 0xd9483b, 0x4caf6a, 0x8a3a8a, 0xe8892f, 0xf0e6d2, 0x3a5aa8];
  const c = vives[Math.floor(alea() * vives.length)];
  const c2 = vives[Math.floor(alea() * vives.length)];
  const femme = alea() < 0.5;
  return {
    tenue: [c, c2, c],
    pantalon: femme ? c : [0x3a3a3a, 0x5a4a3a, 0x2a3a5a][Math.floor(alea() * 3)],
    peau: PEAUX[Math.floor(alea() * PEAUX.length)],
    coiffe: femme ? 'pagne' : alea() < 0.3 ? 'chapeau' : 'aucune',
    coiffeCouleur: vives[Math.floor(alea() * vives.length)],
    arme: 'aucune',
  };
}

// ---------------- armes à la première personne ----------------

export interface VueArme {
  groupe: Group;
  bouche: Vector3;
  flamme: Mesh;
}

export function creerVueArme(categorie: string, manches: [number, number, number], peau: number): VueArme {
  const t = new Tampon();
  const metal = coul(0x24272c);
  const metal2 = coul(0x33373d);
  const polymere = coul(0x3d3a33);
  const bois = coul(0x6a4528);
  let bouche = new Vector3(0, 0.02, -0.75);
  switch (categorie) {
    case 'pistolet':
      t.boite(-0.025, -0.02, -0.32, 0.025, 0.045, -0.08, metal);
      t.boite(-0.022, -0.14, -0.14, 0.022, -0.02, -0.07, polymere);
      bouche = new Vector3(0, 0.012, -0.33);
      break;
    case 'fusil-pompe':
      t.boite(-0.03, -0.02, -0.75, 0.03, 0.04, -0.1, metal);
      t.boite(-0.035, -0.07, -0.6, 0.035, -0.02, -0.38, bois);
      t.boite(-0.035, -0.08, -0.12, 0.035, 0.03, 0.15, bois);
      bouche = new Vector3(0, 0.01, -0.76);
      break;
    case 'sniper':
      t.boite(-0.025, -0.02, -0.95, 0.025, 0.03, -0.15, metal);
      t.boite(-0.035, -0.06, -0.5, 0.035, 0.0, 0.12, coul(0x4a4f3a));
      t.boite(-0.03, 0.04, -0.42, 0.03, 0.1, -0.12, metal2);
      bouche = new Vector3(0, 0.005, -0.96);
      break;
    case 'mitrailleuse':
      t.boite(-0.04, -0.03, -0.85, 0.04, 0.05, -0.1, metal);
      t.boite(-0.06, -0.12, -0.35, 0.06, -0.03, -0.18, coul(0x3a4a2a));
      t.boite(-0.035, -0.06, -0.1, 0.035, 0.03, 0.16, polymere);
      bouche = new Vector3(0, 0.01, -0.86);
      break;
    case 'lance-roquettes':
      t.geometrie(new CylinderGeometry(0.06, 0.06, 1.0, 8), new Matrix4().compose(new Vector3(0, 0.02, -0.3), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2), new Vector3(1, 1, 1)), coul(0x4a5a3a));
      t.geometrie(new CylinderGeometry(0.075, 0.03, 0.16, 8), new Matrix4().compose(new Vector3(0, 0.02, -0.86), new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2), new Vector3(1, 1, 1)), coul(0x6a6a5a));
      t.boite(-0.02, -0.14, -0.3, 0.02, -0.04, -0.22, polymere);
      bouche = new Vector3(0, 0.02, -0.95);
      break;
    default:
      // fusil d'assaut
      t.boite(-0.028, -0.02, -0.68, 0.028, 0.04, -0.12, metal);
      t.boite(-0.014, 0.0, -0.8, 0.014, 0.025, -0.68, metal2);
      t.boite(-0.024, -0.13, -0.42, 0.024, -0.02, -0.35, metal);
      t.boite(-0.03, -0.07, -0.6, 0.03, -0.01, -0.44, polymere);
      t.boite(-0.03, -0.08, -0.12, 0.03, 0.03, 0.14, polymere);
      t.boite(-0.01, 0.04, -0.3, 0.01, 0.07, -0.2, metal2);
      bouche = new Vector3(0, 0.012, -0.81);
  }
  // mains et manches
  t.boite(0.02, -0.12, -0.15, 0.09, -0.04, -0.06, coul(peau));
  t.boite(0.04, -0.17, -0.06, 0.12, -0.07, 0.25, coul(manches[0]));
  if (categorie !== 'pistolet') {
    t.boite(-0.05, -0.08, -0.55, 0.03, -0.01, -0.46, coul(peau));
    t.boite(-0.14, -0.13, -0.48, -0.04, -0.04, -0.2, coul(manches[1]));
  } else {
    t.boite(-0.06, -0.12, -0.13, 0.0, -0.04, -0.06, coul(peau));
  }
  const groupe = new Group();
  groupe.add(t.creerMaillage(MATERIAU));
  const flamme = new Mesh(new SphereGeometry(categorie === 'lance-roquettes' ? 0.12 : 0.05, 6, 4), new MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, depthWrite: false }));
  flamme.position.copy(bouche);
  flamme.scale.set(1, 1, 2.2);
  flamme.visible = false;
  groupe.add(flamme);
  return { groupe, bouche, flamme };
}

// ---------------- véhicules et objets ----------------

export function creerPickup(): { groupe: Group; tourelle: Group } {
  const t = new Tampon();
  const caisse = coul(0xc8c0ae);
  const sombre = coul(0x3a3630);
  t.boite(-1.0, 0.45, -2.6, 1.0, 1.05, 2.6, caisse);
  t.boite(-0.95, 1.05, -2.4, 0.95, 1.75, -0.6, caisse);
  t.boite(-0.9, 1.15, -2.42, 0.9, 1.65, -2.38, coul(0x1d2a30));
  t.boite(-0.97, 1.15, -2.2, 0.97, 1.6, -0.8, coul(0x1d2a30));
  t.boite(-1.0, 1.05, -0.4, -0.9, 1.5, 2.6, caisse);
  t.boite(0.9, 1.05, -0.4, 1.0, 1.5, 2.6, caisse);
  t.boite(-1.0, 1.05, 2.5, 1.0, 1.5, 2.6, caisse);
  t.boite(-1.02, 0.4, -2.65, 1.02, 0.6, -2.5, sombre);
  for (const sx of [-1, 1])
    for (const sz of [-1.7, 1.7]) {
      const m = new Matrix4().compose(new Vector3(sx * 0.95, 0.42, sz), new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2), new Vector3(1, 1, 1));
      t.geometrie(new CylinderGeometry(0.42, 0.42, 0.3, 10), m, coul(0x1a1a1a));
    }
  const groupe = new Group();
  groupe.add(t.creerMaillage(MATERIAU));
  const tourelle = new Group();
  const m = new Tampon();
  m.boite(-0.06, 0, -0.06, 0.06, 0.9, 0.06, sombre);
  m.boite(-0.08, 0.85, -1.2, 0.08, 1.0, 0.2, coul(0x22252a));
  m.boite(-0.3, 0.75, -0.25, 0.3, 1.1, -0.2, coul(0x4a4a40));
  tourelle.add(m.creerMaillage(MATERIAU));
  tourelle.position.set(0, 1.05, 0.9);
  groupe.add(tourelle);
  return { groupe, tourelle };
}

export function creerAvionCargo(): Group {
  const t = new Tampon();
  const blanc = coul(0xd8d8d0);
  const gris = coul(0x9a9a94);
  const q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  t.geometrie(new CylinderGeometry(2.2, 2.2, 30, 10), new Matrix4().compose(new Vector3(0, 3, 0), q, new Vector3(1, 1, 1)), blanc);
  t.geometrie(new CylinderGeometry(0.4, 2.2, 6, 10), new Matrix4().compose(new Vector3(18, 3.3, 0), q, new Vector3(1, 1, 1)), blanc);
  t.geometrie(new CylinderGeometry(2.2, 0.8, 4, 10), new Matrix4().compose(new Vector3(-17, 3.2, 0), q, new Vector3(1, 1, 1)), blanc);
  t.boite(-3, 4.4, -18, 3, 4.8, 18, gris);
  t.boite(-14, 4.5, -6, -10, 4.8, 6, gris);
  t.boite(-15, 4.8, -0.3, -11, 10, 0.3, gris);
  t.boite(-15, 9, -0.32, -12.5, 10, 0.32, coul(0xe2a63b));
  for (const z of [-11, -6, 6, 11]) t.geometrie(new CylinderGeometry(0.8, 0.8, 3.5, 8), new Matrix4().compose(new Vector3(1.5, 3.9, z), q, new Vector3(1, 1, 1)), gris);
  t.boite(10, 3.4, -2.25, 12, 4.2, 2.25, coul(0x1d2a30));
  const g = new Group();
  g.add(t.creerMaillage(MATERIAU));
  return g;
}

/** Drapeau du pays libéré (sur un mât), hissé à la fin d'une mission. */
export function creerDrapeau(pays: 'bf' | 'mali' | 'niger' | 'soudan'): Group {
  const t = new Tampon();
  const L = 1.8;
  const H = 1.2;
  const e = 0.02;
  const bande = (y0: number, y1: number, x0: number, x1: number, c: number) => t.boite(x0, y0, -e, x1, y1, e, coul(c));
  if (pays === 'bf') {
    bande(H / 2, H, 0, L, 0xce1126);
    bande(0, H / 2, 0, L, 0x009e49);
    t.boite(L / 2 - 0.15, H / 2 - 0.15, -e - 0.01, L / 2 + 0.15, H / 2 + 0.15, e + 0.01, coul(0xfcd116));
  } else if (pays === 'mali') {
    bande(0, H, 0, L / 3, 0x14b53a);
    bande(0, H, L / 3, (2 * L) / 3, 0xfcd116);
    bande(0, H, (2 * L) / 3, L, 0xce1126);
  } else if (pays === 'niger') {
    bande((2 * H) / 3, H, 0, L, 0xe05206);
    bande(H / 3, (2 * H) / 3, 0, L, 0xffffff);
    bande(0, H / 3, 0, L, 0x0db02b);
    t.boite(L / 2 - 0.13, H / 2 - 0.13, -e - 0.01, L / 2 + 0.13, H / 2 + 0.13, e + 0.01, coul(0xe05206));
  } else {
    bande((2 * H) / 3, H, 0, L, 0xd21034);
    bande(H / 3, (2 * H) / 3, 0, L, 0xffffff);
    bande(0, H / 3, 0, L, 0x111111);
    // triangle vert au mât, en marches
    for (let i = 0; i < 6; i++) {
      const y0 = (i / 12) * H;
      const y1 = H - (i / 12) * H;
      t.boite(i * 0.07, y0, -e - 0.005, (i + 1) * 0.07, y1, e + 0.005, coul(0x007229));
    }
  }
  const g = new Group();
  g.add(t.creerMaillage(MATERIAU));
  return g;
}

/** Cible d'entraînement (panneau à anneaux sur pied). */
export function creerCible(): { groupe: Group; panneau: Group } {
  const pied = new Tampon();
  pied.boite(-0.05, 0, -0.05, 0.05, 0.9, 0.05, coul(0x5a4a3a));
  pied.boite(-0.35, 0, -0.2, 0.35, 0.08, 0.2, coul(0x4a3a2a));
  const p = new Tampon();
  const anneaux = [0xf2ead8, 0xd9483b, 0xf2ead8, 0xd9483b, 0xe2a63b];
  anneaux.forEach((c, i) => {
    const r = 0.45 - i * 0.09;
    p.boite(-r, 0.45 - r, -0.03 - i * 0.004, r, 0.45 + r, 0.03 + i * 0.004, coul(c));
  });
  const panneau = new Group();
  panneau.add(p.creerMaillage(MATERIAU));
  panneau.position.y = 0.9;
  const groupe = new Group();
  groupe.add(pied.creerMaillage(MATERIAU), panneau);
  return { groupe, panneau };
}

/** Objet ramassable (caisse de registres, munitions…), avec couleur. */
export function creerObjet(couleur: number, taille = 0.5): Mesh {
  const t = new Tampon();
  t.boite(-taille / 2, 0, -taille / 2.6, taille / 2, taille * 0.6, taille / 2.6, coul(couleur));
  t.boite(-taille / 2 - 0.01, taille * 0.25, -taille / 2.6 - 0.01, taille / 2 + 0.01, taille * 0.32, taille / 2.6 + 0.01, new Color(couleur).multiplyScalar(0.6));
  return t.creerMaillage(MATERIAU);
}

export function creerDrone(): Group {
  const t = new Tampon();
  t.boite(-0.15, -0.05, -0.15, 0.15, 0.05, 0.15, coul(0x3a3f45));
  for (const [x, z] of [[-0.3, -0.3], [0.3, -0.3], [-0.3, 0.3], [0.3, 0.3]]) {
    t.boite(Math.min(0, x), -0.02, Math.min(0, z), Math.max(0, x), 0.02, Math.max(0, z), coul(0x2a2e33));
    t.boite(x - 0.12, 0.03, z - 0.12, x + 0.12, 0.04, z + 0.12, coul(0x8a8f95));
  }
  const g = new Group();
  g.add(t.creerMaillage(MATERIAU));
  return g;
}
