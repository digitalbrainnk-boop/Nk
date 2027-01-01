// Véhicules armés et postes de tir que le joueur peut servir :
//  - blindés (sable ou camouflage) et pick-up 6 roues : on monte à la tourelle,
//    on conduit au joystick (avant = gaz, arrière = frein puis marche arrière,
//    côtés = direction) et on tire à la mitrailleuse lourde, regard libre ;
//  - poste de mitrailleuse lourde sur trépied derrière des sacs de sable :
//    fixe, tir sur un secteur de 150° devant lui.
// La mitrailleuse chauffe : au-delà d'une rafale d'environ 10 s, elle s'arrête
// le temps que le canon refroidisse. Le tireur est protégé par le blindage,
// le bouclier de tourelle ou les sacs de sable (dégâts reçus réduits).
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import type { ArmeCombat } from './armesCombat';
import type { VueArme } from './modelesDetail';
import type { Boite, Monde } from './monde';
import { creerVehiculeReel, ENCOMBREMENT, type ModeleVehicule } from './vehiculesReels';

export type TypeVehiculeArme = 'blinde' | 'blinde_camo' | 'pickup6' | 'poste';

export interface CaracVehiculeArme {
  nom: string;
  /** Vitesse maximale (m/s) ; 0 pour un poste fixe. */
  vmax: number;
  accel: number;
  empattement: number;
  /** Yeux du tireur dans le repère du véhicule (avant vers -z). */
  tourelle: [number, number, number];
  /** Multiplicateur des dégâts reçus par le tireur. */
  protection: number;
  /** Secteur de tir de part et d'autre de l'avant (radians) ; Infinity = 360°. */
  secteur: number;
  l: number;
  h: number;
  L: number;
}

export const CARAC_VEHICULES: Record<TypeVehiculeArme, CaracVehiculeArme> = {
  blinde: { nom: 'blindé', vmax: 15, accel: 3.4, empattement: 3.3, tourelle: [0, 2.62, 0.25], protection: 0.35, secteur: Infinity, ...ENCOMBREMENT.blinde },
  blinde_camo: { nom: 'blindé', vmax: 15, accel: 3.4, empattement: 3.2, tourelle: [0, 2.62, 0.2], protection: 0.35, secteur: Infinity, ...ENCOMBREMENT.blinde_camo },
  pickup6: { nom: 'pick-up armé', vmax: 18, accel: 4.4, empattement: 3.9, tourelle: [0, 2.5, 1.15], protection: 0.6, secteur: Infinity, ...ENCOMBREMENT.pickup6 },
  poste: { nom: 'poste de mitrailleuse', vmax: 0, accel: 0, empattement: 1, tourelle: [0, 1.38, 0.55], protection: 0.5, secteur: 1.3, l: 2.6, h: 0.95, L: 2.4 },
};

/** Mitrailleuse lourde des tourelles et des postes (calibre lourd, tir à longue portée). */
export const MITRAILLEUSE_LOURDE: ArmeCombat = {
  id: 'mitrailleuse-lourde',
  nom: 'Mitrailleuse lourde',
  categorie: 'mitrailleuse',
  degats: 62,
  plombs: 1,
  cadence: 8.5,
  dispersion: 0.9,
  dispersionVisee: 0.35,
  recul: 0.0045,
  portee: 320,
  chargeur: 999,
  reserve: 0,
  rechargement: 0,
  fovVisee: 38,
  bruit: 95,
  multiplicateurTete: 1.5,
};

/** Chaleur ajoutée par tir : environ 85 coups d'affilée avant la surchauffe. */
const CHALEUR_TIR = 0.0118;

export interface CommandeConduite {
  gaz: number;
  direction: number;
}

const acierMat = () => new MeshStandardMaterial({ color: 0x2b2d2f, metalness: 0.7, roughness: 0.42 });
const acierClair = () => new MeshStandardMaterial({ color: 0x45484c, metalness: 0.75, roughness: 0.35 });
const blindageMat = (c: number) => new MeshStandardMaterial({ color: c, metalness: 0.35, roughness: 0.7 });
const laiton = () => new MeshStandardMaterial({ color: 0xb8913e, metalness: 0.85, roughness: 0.3 });

function boite(w: number, h: number, l: number, m: MeshStandardMaterial, x: number, y: number, z: number, rx = 0): Mesh {
  const b = new Mesh(new BoxGeometry(w, h, l), m);
  b.position.set(x, y, z);
  b.rotation.x = rx;
  return b;
}

function cylZ(r: number, l: number, m: MeshStandardMaterial, x: number, y: number, z: number, seg = 14): Mesh {
  const c = new Mesh(new CylinderGeometry(r, r, l, seg), m);
  c.rotation.x = Math.PI / 2;
  c.position.set(x, y, z);
  return c;
}

/**
 * Mitrailleuse lourde générique vue par le tireur : poignées « bêche »,
 * boîtier, canon à manchon perforé, frein de bouche, caisse de munitions et
 * bande de cartouches, bouclier de tourelle (sauf poste fixe).
 * Repère caméra : l'arme pointe vers -z, le tireur est à l'origine.
 */
export function creerVueMitrailleuseLourde(bouclier: boolean, teinte = 0x6f7552): VueArme {
  const g = new Group();
  const acier = acierMat();
  const clair = acierClair();
  const y = -0.24;
  // boîtier, couvercle d'alimentation, plaque arrière
  g.add(boite(0.12, 0.14, 0.52, acier, 0, y, -0.46));
  g.add(boite(0.105, 0.03, 0.26, clair, 0, y + 0.085, -0.4));
  g.add(boite(0.13, 0.15, 0.03, clair, 0, y, -0.2));
  // poignées bêche et détente papillon
  for (const sx of [-1, 1]) {
    const p = new Mesh(new CylinderGeometry(0.017, 0.017, 0.13, 10), new MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.8 }));
    p.position.set(sx * 0.075, y - 0.01, -0.15);
    g.add(p);
    g.add(boite(0.05, 0.02, 0.05, clair, sx * 0.05, y + 0.055, -0.17));
  }
  g.add(boite(0.07, 0.035, 0.012, clair, 0, y, -0.18));
  // hausse et guidon
  g.add(boite(0.025, 0.05, 0.012, clair, 0, y + 0.11, -0.3));
  // canon, manchon perforé (anneaux), frein de bouche, poignée de transport
  g.add(cylZ(0.021, 1.05, acier, 0, y, -1.2));
  g.add(cylZ(0.036, 0.34, new MeshStandardMaterial({ color: 0x1e2022, metalness: 0.6, roughness: 0.55 }), 0, y, -0.88));
  for (let i = 0; i < 6; i++) {
    const a = new Mesh(new TorusGeometry(0.037, 0.005, 6, 16), clair);
    a.position.set(0, y, -0.74 - i * 0.055);
    g.add(a);
  }
  g.add(cylZ(0.032, 0.11, clair, 0, y, -1.74));
  g.add(boite(0.012, 0.045, 0.012, clair, 0, y + 0.045, -1.66));
  const anse = new Mesh(new TorusGeometry(0.05, 0.008, 6, 14, Math.PI), clair);
  anse.position.set(0, y + 0.03, -0.78);
  g.add(anse);
  // berceau et pivot
  g.add(boite(0.09, 0.07, 0.24, acier, 0, y - 0.1, -0.5));
  const pivot = new Mesh(new CylinderGeometry(0.03, 0.04, 0.35, 10), acier);
  pivot.position.set(0, y - 0.3, -0.5);
  g.add(pivot);
  // caisse de munitions à gauche et bande de cartouches
  g.add(boite(0.12, 0.17, 0.28, blindageMat(0x4a5236), -0.15, y - 0.03, -0.45));
  g.add(boite(0.125, 0.02, 0.285, blindageMat(0x3a4128), -0.15, y + 0.06, -0.45));
  const l = laiton();
  for (let i = 0; i < 7; i++) {
    const c = new Mesh(new CylinderGeometry(0.009, 0.011, 0.085, 8), l);
    c.rotation.x = Math.PI / 2;
    c.position.set(-0.11 + i * 0.016, y + 0.05 + Math.sin(i / 6 * Math.PI) * 0.025, -0.44);
    g.add(c);
  }
  if (bouclier) {
    const m = blindageMat(teinte);
    const z = -0.95;
    // plaque frontale basse avec une fente pour le canon ; petites ailes sur les côtés
    g.add(boite(0.42, 0.5, 0.025, m, -0.27, -0.37, z, -0.1));
    g.add(boite(0.42, 0.5, 0.025, m, 0.27, -0.37, z, -0.1));
    g.add(boite(0.14, 0.26, 0.025, m, 0, -0.5, z + 0.01, -0.1));
    const aile = (sx: number) => {
      const w = boite(0.3, 0.62, 0.025, m, sx * 0.62, -0.32, z + 0.12, -0.08);
      w.rotation.y = sx * 0.75;
      g.add(w);
    };
    aile(-1);
    aile(1);
    // rebord supérieur et boulons
    const rebord = blindageMat(0x3c4030);
    g.add(boite(0.98, 0.02, 0.04, rebord, 0, -0.115, z - 0.01));
    for (const x of [-0.42, -0.14, 0.14, 0.42]) {
      const bl = new Mesh(new CylinderGeometry(0.008, 0.008, 0.01, 6), clair);
      bl.rotation.x = Math.PI / 2;
      bl.position.set(x, -0.18, z + 0.02);
      g.add(bl);
    }
  }
  const bouche = new Vector3(0, y, -1.8);
  const flamme = new Mesh(new SphereGeometry(0.09, 8, 6), new MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.92, depthWrite: false }));
  flamme.position.copy(bouche);
  flamme.scale.set(1.2, 1.2, 2.6);
  flamme.visible = false;
  g.add(flamme);
  g.visible = false;
  return { groupe: g, bouche, flamme };
}

/** Poste de tir : trépied, mitrailleuse lourde et muret de sacs de sable en U (ouvert à l'arrière). */
function creerPoste(ombres: boolean): Group {
  const g = new Group();
  const sable = [0xb7a27a, 0xa8936a, 0xc2ad84, 0x9c8860].map((c) => new MeshStandardMaterial({ color: c, roughness: 0.95 }));
  const sac = new SphereGeometry(1, 10, 6);
  const poser = (x: number, y: number, z: number, ry: number) => {
    const s = new Mesh(sac, sable[Math.floor(Math.random() * sable.length)]);
    s.scale.set(0.32, 0.13, 0.19);
    s.position.set(x, y, z);
    s.rotation.y = ry + (Math.random() - 0.5) * 0.15;
    s.castShadow = ombres;
    s.receiveShadow = true;
    g.add(s);
  };
  // arc de sacs devant et sur les côtés, trois rangs en quinconce
  for (let rang = 0; rang < 4; rang++) {
    const yy = 0.12 + rang * 0.23;
    const n = 11;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI * 0.62 + ((i + (rang % 2) * 0.5) / (n - 0.5)) * Math.PI * 1.24;
      const r = 1.15;
      poser(Math.sin(a) * r, yy, -Math.cos(a) * r, -a);
    }
  }
  // trépied et mitrailleuse
  const acier = acierMat();
  const clair = acierClair();
  for (const a of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
    const jambe = new Mesh(new CylinderGeometry(0.02, 0.025, 1.05, 8), acier);
    jambe.position.set(Math.sin(a) * 0.3, 0.45, -0.35 - Math.cos(a) * 0.3);
    jambe.rotation.set(Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55);
    jambe.castShadow = ombres;
    g.add(jambe);
  }
  const arme = new Group();
  arme.add(boite(0.13, 0.15, 0.55, acier, 0, 0, 0));
  arme.add(cylZ(0.022, 1.1, acier, 0, 0, -0.8));
  arme.add(cylZ(0.037, 0.34, acier, 0, 0, -0.42));
  arme.add(cylZ(0.033, 0.11, clair, 0, 0, -1.36));
  arme.add(boite(0.12, 0.17, 0.28, blindageMat(0x4a5236), -0.15, -0.02, 0.02));
  arme.position.set(0, 1.08, -0.3);
  arme.traverse((o) => (o.castShadow = ombres));
  g.add(arme);
  return g;
}

export class VehiculeArme {
  readonly groupe = new Group();
  readonly pos = new Vector3();
  readonly carac: CaracVehiculeArme;
  yaw: number;
  vitesse = 0;
  private braquage = 0;
  private tangage = 0;
  pilote = false;
  /** Boîtes de collision à l'arrêt : la caisse en trois tronçons (suit bien un véhicule en biais). */
  private boites: Boite[] = [];
  /** Boîtes des sacs de sable (poste). */
  private murets: Boite[] = [];
  chaleur = 0;
  surchauffeJusqua = 0;
  private dernierTir = -10;

  constructor(
    readonly type: TypeVehiculeArme,
    x: number,
    y: number,
    z: number,
    yaw: number,
    ombres: boolean,
  ) {
    this.carac = CARAC_VEHICULES[type];
    const modele = type === 'poste' ? creerPoste(ombres) : creerVehiculeReel(type as ModeleVehicule, ombres);
    if (modele) this.groupe.add(modele);
    this.pos.set(x, y, z);
    this.yaw = yaw;
    this.placer();
  }

  get fixe() {
    return this.carac.vmax === 0;
  }

  get kmh() {
    return Math.round(Math.abs(this.vitesse) * 3.6);
  }

  /** Boîte de collision à l'arrêt (véhicule) ou murets de sacs de sable (poste). */
  garer(monde: Monde) {
    const c = this.carac;
    if (this.fixe) {
      if (this.murets.length) return;
      // trois boîtes : devant, gauche, droite (l'arrière reste ouvert pour entrer)
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = Math.cos(this.yaw);
      const rz = -Math.sin(this.yaw);
      const bloc = (av: number, dr: number, demi: number) => {
        const cx = this.pos.x + fx * av + rx * dr;
        const cz = this.pos.z + fz * av + rz * dr;
        const b: Boite = { x0: cx - demi, y0: this.pos.y, z0: cz - demi, x1: cx + demi, y1: this.pos.y + c.h, z1: cz + demi, genre: 'couvert', actif: true };
        this.murets.push(b);
        monde.ajouterBoite(b);
      };
      bloc(1.1, 0, 0.35);
      bloc(0.6, -0.9, 0.3);
      bloc(0.6, 0.9, 0.3);
      bloc(0.0, -1.15, 0.22);
      bloc(0.0, 1.15, 0.22);
      return;
    }
    for (const b of this.boites) b.actif = false;
    this.boites = [];
    const cs = Math.abs(Math.cos(this.yaw));
    const sn = Math.abs(Math.sin(this.yaw));
    const troncon = c.L / 3;
    const hx = (cs * c.l + sn * troncon) / 2;
    const hz = (sn * c.l + cs * troncon) / 2;
    const fx = -Math.sin(this.yaw);
    const fz = -Math.cos(this.yaw);
    for (const k of [-troncon, 0, troncon]) {
      const x = this.pos.x + fx * k;
      const z = this.pos.z + fz * k;
      const b: Boite = { x0: x - hx, y0: this.pos.y, z0: z - hz, x1: x + hx, y1: this.pos.y + c.h, z1: z + hz, genre: 'mur', actif: true };
      this.boites.push(b);
      monde.ajouterBoite(b);
    }
  }

  monter() {
    this.pilote = true;
    for (const b of this.boites) b.actif = false;
  }

  descendre(monde: Monde) {
    this.pilote = false;
    this.vitesse = 0;
    this.braquage = 0;
    this.garer(monde);
  }

  /** Avance le véhicule ; `bloque` : quelqu'un devant (+1) ou derrière (-1). Renvoie la vitesse d'un choc (0 sinon). */
  maj(dt: number, cmd: CommandeConduite | null, monde: Monde, bloque = 0): number {
    if (this.fixe) return 0;
    const c = this.carac;
    let choc = 0;
    const v = this.vitesse;
    let acc = 0;
    if (cmd) {
      if (cmd.gaz > 0.05) acc = (v < -0.3 ? 8 : c.accel * (1 - Math.max(0, v) / (c.vmax * 1.05))) * cmd.gaz;
      else if (cmd.gaz < -0.05) acc = -(v > 0.4 ? 9 : 2.4) * -cmd.gaz;
      this.vitesse = Math.max(-4, Math.min(c.vmax, this.vitesse + acc * dt));
      const maxBraquage = 0.6 - 0.34 * Math.min(1, Math.abs(this.vitesse) / c.vmax);
      this.braquage += (cmd.direction * maxBraquage - this.braquage) * Math.min(1, dt * 4);
    } else this.braquage *= 1 - Math.min(1, dt * 3);
    // personne devant / derrière : on s'arrête (jamais écraser quelqu'un)
    if ((bloque > 0 && this.vitesse > 0) || (bloque < 0 && this.vitesse < 0)) this.vitesse *= Math.max(0, 1 - dt * 12);
    const frottement = (cmd && Math.abs(cmd.gaz) > 0.05 ? 0.35 : 1.8) + Math.abs(this.vitesse) * 0.03;
    if (Math.abs(this.vitesse) < frottement * dt) this.vitesse = 0;
    else this.vitesse -= Math.sign(this.vitesse) * frottement * dt;
    this.yaw -= ((this.vitesse * Math.tan(this.braquage)) / c.empattement) * dt;
    if (Math.abs(this.vitesse) > 0.01) {
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const vx = this.pos.x + fx * this.vitesse * dt;
      const vz = this.pos.z + fz * this.vitesse * dt;
      let nx = vx;
      let nz = vz;
      // trois cercles le long de la caisse
      const r = (c.l / 2) * 0.95;
      const demi = Math.max(0, c.L / 2 - r);
      let touche = false;
      for (let it = 0; it < 2; it++) {
        for (const k of [-demi, 0, demi]) {
          const q = { x: nx + fx * k, z: nz + fz * k };
          const qx = q.x;
          const qz = q.z;
          if (monde.collision(q, r, this.pos.y + 0.5, this.pos.y + c.h)) {
            touche = true;
            nx += q.x - qx;
            nz += q.z - qz;
          }
        }
      }
      if (touche) {
        const perdu = Math.hypot(nx - vx, nz - vz) / Math.max(1e-4, Math.abs(this.vitesse) * dt);
        if (perdu > 0.5 && Math.abs(this.vitesse) > 3) {
          choc = Math.abs(this.vitesse);
          this.vitesse *= 0.2;
        } else this.vitesse *= 1 - Math.min(0.5, dt * 3);
      }
      this.pos.x = nx;
      this.pos.z = nz;
      const sol = monde.hauteurSol(this.pos.x, this.pos.z, this.pos.y + 0.6);
      this.pos.y += (sol - this.pos.y) * Math.min(1, dt * 10);
    }
    // la caisse se cabre un peu à l'accélération et plonge au freinage
    this.tangage += (Math.max(-0.035, Math.min(0.035, acc * 0.006)) - this.tangage) * Math.min(1, dt * 4);
    this.placer();
    return choc;
  }

  /** Le tireur ne peut pas pivoter au-delà du secteur d'un poste fixe. */
  limiterYaw(yaw: number): number {
    if (!Number.isFinite(this.carac.secteur)) return yaw;
    let d = yaw - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    return this.yaw + Math.max(-this.carac.secteur, Math.min(this.carac.secteur, d));
  }

  /** Surchauffe en cours ? */
  surchauffe(temps: number) {
    return temps < this.surchauffeJusqua;
  }

  /** Un tir : renvoie true si la mitrailleuse vient de surchauffer. */
  chauffer(temps: number): boolean {
    this.dernierTir = temps;
    this.chaleur += CHALEUR_TIR;
    if (this.chaleur >= 1) {
      this.chaleur = 1;
      this.surchauffeJusqua = temps + 3.5;
      return true;
    }
    return false;
  }

  /** Le canon refroidit dès qu'on relâche la détente (environ 4 s pour revenir à froid). */
  refroidir(dt: number, temps: number) {
    const enSurchauffe = this.surchauffe(temps);
    if (!enSurchauffe && temps - this.dernierTir < 0.4) return;
    this.chaleur = Math.max(0, this.chaleur - dt * (enSurchauffe ? 0.28 : 0.25));
  }

  /** Quelqu'un (x, z) se trouve-t-il juste devant (+1) ou derrière (-1) le véhicule ? */
  obstacle(x: number, z: number): number {
    const c = this.carac;
    const dx = x - this.pos.x;
    const dz = z - this.pos.z;
    const av = -(dx * Math.sin(this.yaw) + dz * Math.cos(this.yaw));
    const lat = dx * Math.cos(this.yaw) - dz * Math.sin(this.yaw);
    if (Math.abs(lat) > c.l / 2 + 0.45) return 0;
    if (av > c.L / 2 - 0.3 && av < c.L / 2 + 1.6) return 1;
    if (av < -c.L / 2 + 0.3 && av > -c.L / 2 - 1.6) return -1;
    return 0;
  }

  /** Points où descendre : côté gauche, côté droit, arrière. */
  sorties(): Vector3[] {
    const c = this.carac;
    const co = Math.cos(this.yaw);
    const si = Math.sin(this.yaw);
    const pt = (dr: number, av: number) => new Vector3(this.pos.x + co * dr - si * av, this.pos.y, this.pos.z - si * dr - co * av);
    if (this.fixe) return [pt(0, -0.2), pt(0, -1.6), pt(-0.6, -1.4), pt(0.6, -1.4)];
    const s = [pt(-(c.l / 2 + 0.6), 0.3), pt(c.l / 2 + 0.6, 0.3), pt(0, -(c.L / 2 + 0.9)), pt(0, c.L / 2 + 0.9)];
    // plus loin si le véhicule est en biais (boîtes plus larges)
    return [...s, pt(-(c.l / 2 + 1.5), 0), pt(c.l / 2 + 1.5, 0)];
  }

  /** Yeux du tireur (tourelle ou derrière le trépied). */
  yeux(v: Vector3): Vector3 {
    const [x, y, z] = this.carac.tourelle;
    const co = Math.cos(this.yaw);
    const si = Math.sin(this.yaw);
    return v.set(this.pos.x + x * co + z * si, this.pos.y + y, this.pos.z - x * si + z * co);
  }

  private placer() {
    this.groupe.position.copy(this.pos);
    this.groupe.rotation.set(this.tangage, this.yaw, 0, 'YXZ');
  }
}
