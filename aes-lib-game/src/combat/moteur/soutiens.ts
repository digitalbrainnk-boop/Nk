// Appels de soutien : frappe de missiles (cible marquée au sol, missiles qui
// tombent du ciel), avion de transport qui largue une caisse sous parachute,
// renforts de la base. Modèles originaux et génériques (aucun appareil réel).
import {
  AdditiveBlending,
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  SphereGeometry,
  Vector3,
} from 'three';

export type TypeSoutien = 'missiles' | 'largage' | 'renforts';

export const SOUTIENS: { id: TypeSoutien; nom: string; recharge: number; description: string }[] = [
  { id: 'missiles', nom: 'Frappe de missiles', recharge: 90, description: 'Trois missiles sur le point visé, 4 s après l’appel. Refusée si des civils ou vos soldats sont trop près.' },
  { id: 'largage', nom: 'Largage (avion cargo)', recharge: 60, description: 'Un avion de transport largue une caisse : munitions, grenades et soins.' },
  { id: 'renforts', nom: 'Renforts de la base', recharge: 120, description: 'Deux soldats de la base vous rejoignent.' },
];

/** Cercle rouge clignotant au sol et colonne lumineuse : zone de la frappe. */
export class CibleFrappe {
  readonly groupe = new Group();
  private t = 0;
  private anneau: Mesh;
  private colonne: Mesh;
  constructor(pos: Vector3, readonly rayon: number) {
    this.anneau = new Mesh(
      new RingGeometry(rayon * 0.92, rayon, 40),
      new MeshBasicMaterial({ color: 0xff3020, transparent: true, opacity: 0.8, side: DoubleSide, depthWrite: false }),
    );
    this.anneau.rotation.x = -Math.PI / 2;
    this.anneau.position.y = 0.06;
    const centre = new Mesh(new RingGeometry(0.2, 0.5, 20), this.anneau.material);
    centre.rotation.x = -Math.PI / 2;
    centre.position.y = 0.06;
    this.colonne = new Mesh(
      new CylinderGeometry(0.25, 0.25, 40, 8, 1, true),
      new MeshBasicMaterial({ color: 0xff4020, transparent: true, opacity: 0.28, blending: AdditiveBlending, depthWrite: false }),
    );
    this.colonne.position.y = 20;
    this.groupe.add(this.anneau, centre, this.colonne);
    this.groupe.position.copy(pos);
  }
  maj(dt: number) {
    this.t += dt;
    const k = 0.5 + 0.5 * Math.sin(this.t * 10);
    (this.anneau.material as MeshBasicMaterial).opacity = 0.45 + k * 0.45;
    this.anneau.scale.setScalar(1 + 0.04 * k);
  }
}

/** Missile qui tombe en piqué vers sa cible, avec une traînée lumineuse. */
export class Missile {
  readonly groupe = new Group();
  private depart: Vector3;
  private t = 0;
  constructor(
    readonly cible: Vector3,
    readonly duree: number,
  ) {
    const corps = new Mesh(new CylinderGeometry(0.12, 0.12, 1.8, 10), new MeshStandardMaterial({ color: 0x8a8e88, metalness: 0.6, roughness: 0.4 }));
    const nez = new Mesh(new ConeGeometry(0.12, 0.4, 10), corps.material);
    nez.position.y = -1.1;
    nez.rotation.x = Math.PI;
    const flamme = new Mesh(new ConeGeometry(0.2, 1.6, 8), new MeshBasicMaterial({ color: 0xffb040, transparent: true, opacity: 0.9, blending: AdditiveBlending, depthWrite: false }));
    flamme.position.y = 1.7;
    const traine = new Mesh(new CylinderGeometry(0.08, 0.5, 14, 8, 1, true), new MeshBasicMaterial({ color: 0xd8d0c4, transparent: true, opacity: 0.35, depthWrite: false }));
    traine.position.y = 8.5;
    this.groupe.add(corps, nez, flamme, traine);
    // arrive de haut, avec un angle, depuis le sud-ouest
    this.depart = cible.clone().add(new Vector3(-35 + Math.random() * 10, 140, 30 + Math.random() * 10));
    // orienter l'axe -y du missile vers la cible
    const dir = cible.clone().sub(this.depart).normalize();
    this.groupe.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), dir);
    this.groupe.position.copy(this.depart);
  }
  /** Renvoie true à l'impact. */
  maj(dt: number): boolean {
    this.t += dt;
    const k = Math.min(1, this.t / this.duree);
    this.groupe.position.lerpVectors(this.depart, this.cible, k * k);
    return k >= 1;
  }
}

function materiaux() {
  return {
    coque: new MeshStandardMaterial({ color: 0x5e6656, metalness: 0.35, roughness: 0.6 }),
    sombre: new MeshStandardMaterial({ color: 0x2c302a, metalness: 0.3, roughness: 0.7 }),
    vitre: new MeshStandardMaterial({ color: 0x1a2228, metalness: 0.8, roughness: 0.15 }),
  };
}

/** Avion de transport générique à ailes hautes et quatre hélices (modèle original). */
export function creerAvionCargo(): Group {
  const m = materiaux();
  const g = new Group();
  const fuselage = new Mesh(new CylinderGeometry(2.0, 2.0, 26, 16), m.coque);
  fuselage.rotation.x = Math.PI / 2;
  g.add(fuselage);
  const nez = new Mesh(new SphereGeometry(2.0, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), m.coque);
  nez.rotation.x = -Math.PI / 2;
  nez.position.z = -13;
  nez.scale.set(1, 1.4, 1);
  g.add(nez);
  const cockpit = new Mesh(new BoxGeometry(2.2, 0.6, 1.4), m.vitre);
  cockpit.position.set(0, 1.2, -13.4);
  g.add(cockpit);
  // queue relevée (rampe de chargement) et empennage en T
  const queue = new Mesh(new ConeGeometry(2.0, 9, 16), m.coque);
  queue.rotation.x = -Math.PI / 2 - 0.12;
  queue.position.set(0, 0.6, 17.3);
  g.add(queue);
  const derive = new Mesh(new BoxGeometry(0.35, 7, 4.5), m.coque);
  derive.position.set(0, 4.8, 19.5);
  derive.rotation.x = -0.35;
  g.add(derive);
  const stab = new Mesh(new BoxGeometry(14, 0.3, 3), m.coque);
  stab.position.set(0, 8.0, 20.6);
  g.add(stab);
  // ailes hautes et moteurs
  const aile = new Mesh(new BoxGeometry(40, 0.5, 4.2), m.coque);
  aile.position.set(0, 1.9, -2);
  g.add(aile);
  for (const x of [-13, -6.5, 6.5, 13]) {
    const nacelle = new Mesh(new CylinderGeometry(0.75, 0.8, 4.2, 12), m.sombre);
    nacelle.rotation.x = Math.PI / 2;
    nacelle.position.set(x, 1.3, -3.6);
    g.add(nacelle);
    const helice = new Mesh(new CylinderGeometry(2.0, 2.0, 0.05, 20), new MeshBasicMaterial({ color: 0x222222, transparent: true, opacity: 0.35, depthWrite: false }));
    helice.rotation.x = Math.PI / 2;
    helice.position.set(x, 1.3, -5.8);
    g.add(helice);
  }
  // carénages du train d'atterrissage
  for (const s of [-1, 1]) {
    const c = new Mesh(new BoxGeometry(1.2, 1.4, 6), m.coque);
    c.position.set(s * 2.1, -1.2, 0);
    g.add(c);
  }
  return g;
}

/** Caisse de ravitaillement sous parachute (la toile s'affaisse à l'atterrissage). */
export class CaisseParachute {
  readonly groupe = new Group();
  readonly caisse = new Group();
  private toile: Group;
  posee = false;
  private apresPose = 0;
  readonly vitesseChute = 9;
  constructor(depart: Vector3, readonly sol: number) {
    const bois = new MeshStandardMaterial({ color: 0x5a6a3a, roughness: 0.8 });
    const sangle = new MeshStandardMaterial({ color: 0x1e1e1a, roughness: 0.9 });
    const c = new Mesh(new BoxGeometry(1.1, 0.8, 1.1), bois);
    c.position.y = 0.4;
    this.caisse.add(c);
    for (const r of [0, Math.PI / 2]) {
      const s = new Mesh(new BoxGeometry(1.14, 0.84, 0.08), sangle);
      s.position.y = 0.4;
      s.rotation.y = r;
      this.caisse.add(s);
    }
    const croix = new Mesh(new BoxGeometry(0.5, 0.02, 0.14), new MeshStandardMaterial({ color: 0xeeeeee }));
    croix.position.set(0, 0.81, 0);
    const croix2 = croix.clone();
    croix2.rotation.y = Math.PI / 2;
    this.caisse.add(croix, croix2);
    this.groupe.add(this.caisse);
    this.toile = new Group();
    const dome = new Mesh(
      new SphereGeometry(2.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.4),
      new MeshStandardMaterial({ color: 0x6a7a4a, roughness: 0.95, side: DoubleSide }),
    );
    dome.position.y = 4.2;
    dome.scale.set(1, 0.7, 1);
    this.toile.add(dome);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const fil = new Mesh(new CylinderGeometry(0.01, 0.01, 4, 3), sangle);
      fil.position.set(Math.cos(a) * 1.1, 2.6, Math.sin(a) * 1.1);
      fil.rotation.z = Math.cos(a) * 0.45;
      fil.rotation.x = -Math.sin(a) * 0.45;
      this.toile.add(fil);
    }
    this.groupe.add(this.toile);
    this.groupe.position.copy(depart);
  }
  /** Renvoie false quand l'animation est terminée (la caisse reste posée). */
  maj(dt: number): boolean {
    if (!this.posee) {
      this.groupe.position.y -= this.vitesseChute * dt;
      this.groupe.rotation.y += dt * 0.4;
      this.toile.rotation.z = Math.sin(this.groupe.position.y * 0.4) * 0.06;
      if (this.groupe.position.y <= this.sol) {
        this.groupe.position.y = this.sol;
        this.posee = true;
      }
      return true;
    }
    this.apresPose += dt;
    // la toile retombe à côté puis disparaît
    const k = Math.min(1, this.apresPose / 1.6);
    this.toile.scale.set(1 + k * 0.3, Math.max(0.05, 1 - k), 1 + k * 0.3);
    this.toile.position.x = k * 1.6;
    if (this.apresPose > 5) {
      this.toile.visible = false;
      return false;
    }
    return true;
  }
}
