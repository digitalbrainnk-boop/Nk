// Effets visuels réutilisés (pools) : traçantes, impacts de poussière,
// explosions, fumigènes, flashs. Aucun sang : poussière et étincelles.
import { BoxGeometry, Color, Mesh, MeshBasicMaterial, PointLight, SphereGeometry, Vector3, type Scene } from 'three';

interface Particule {
  mesh: Mesh;
  mat: MeshBasicMaterial;
  vie: number;
  duree: number;
  taille0: number;
  taille1: number;
  opacite: number;
  vitesse: Vector3;
  actif: boolean;
}

const geoSphere = new SphereGeometry(1, 7, 5);
const geoBoite = new BoxGeometry(1, 1, 1);

export class Effets {
  private traceurs: Particule[] = [];
  private particules: Particule[] = [];
  private lumiere: PointLight;
  private lumiereVie = 0;
  private flashEcran = 0;

  constructor(scene: Scene) {
    for (let i = 0; i < 24; i++) this.traceurs.push(this.creer(geoBoite, 0xffe2a0, scene));
    for (let i = 0; i < 70; i++) this.particules.push(this.creer(geoSphere, 0xb09a80, scene));
    this.lumiere = new PointLight(0xffa040, 0, 22, 2);
    scene.add(this.lumiere);
  }

  private creer(geo: BoxGeometry | SphereGeometry, couleur: number, scene: Scene): Particule {
    const mat = new MeshBasicMaterial({ color: couleur, transparent: true, depthWrite: false, fog: true });
    const mesh = new Mesh(geo, mat);
    mesh.visible = false;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, mat, vie: 0, duree: 1, taille0: 1, taille1: 1, opacite: 1, vitesse: new Vector3(), actif: false };
  }

  private libre(pool: Particule[]): Particule {
    let p = pool.find((x) => !x.actif);
    if (!p) {
      p = pool.reduce((a, b) => (a.vie / a.duree > b.vie / b.duree ? a : b));
    }
    return p;
  }

  traceur(a: Vector3, b: Vector3, couleur = 0xffe2a0) {
    const p = this.libre(this.traceurs);
    const d = a.distanceTo(b);
    if (d < 0.5) return;
    // segment court qui file vers la cible
    const longueur = Math.min(d, 6);
    const milieu = new Vector3().lerpVectors(a, b, Math.min(0.5, 3 / d));
    p.mesh.position.copy(milieu);
    p.mesh.lookAt(b);
    p.mesh.scale.set(0.025, 0.025, longueur);
    p.mat.color.setHex(couleur);
    p.vitesse.subVectors(b, a).normalize().multiplyScalar(Math.min(d * 12, 380));
    p.vie = 0;
    p.duree = Math.min(0.12, d / 300 + 0.03);
    p.opacite = 0.85;
    p.taille0 = p.taille1 = -1;
    p.actif = true;
    p.mesh.visible = true;
  }

  impact(point: Vector3, couleur = 0xb09a80, taille = 0.18) {
    const p = this.libre(this.particules);
    p.mesh.position.copy(point);
    p.mat.color.setHex(couleur);
    p.vie = 0;
    p.duree = 0.35;
    p.taille0 = taille * 0.4;
    p.taille1 = taille;
    p.opacite = 0.8;
    p.vitesse.set(0, 0.6, 0);
    p.actif = true;
    p.mesh.visible = true;
  }

  explosion(point: Vector3, rayon: number) {
    const boule = this.libre(this.particules);
    boule.mesh.position.copy(point);
    boule.mat.color.setHex(0xffa040);
    boule.vie = 0;
    boule.duree = 0.35;
    boule.taille0 = 0.4;
    boule.taille1 = rayon * 0.55;
    boule.opacite = 0.95;
    boule.vitesse.set(0, 0, 0);
    boule.actif = true;
    boule.mesh.visible = true;
    for (let i = 0; i < 5; i++) {
      const f = this.libre(this.particules);
      f.mesh.position.copy(point).add(new Vector3((Math.random() - 0.5) * 1.5, Math.random() * 0.8, (Math.random() - 0.5) * 1.5));
      f.mat.color.setHex(i % 2 ? 0x5a5550 : 0x3a3530);
      f.vie = 0;
      f.duree = 1.6 + Math.random();
      f.taille0 = 0.6;
      f.taille1 = rayon * 0.45;
      f.opacite = 0.7;
      f.vitesse.set((Math.random() - 0.5) * 1.5, 1.2 + Math.random(), (Math.random() - 0.5) * 1.5);
      f.actif = true;
      f.mesh.visible = true;
    }
    this.lumiere.position.copy(point).add(new Vector3(0, 1, 0));
    this.lumiere.intensity = 40;
    this.lumiereVie = 0.25;
  }

  fumee(point: Vector3, rayon: number, duree: number) {
    for (let i = 0; i < 7; i++) {
      const f = this.libre(this.particules);
      const a = (i / 7) * Math.PI * 2;
      f.mesh.position.copy(point).add(new Vector3(Math.cos(a) * rayon * 0.35, 0.8 + (i % 3) * 0.7, Math.sin(a) * rayon * 0.35));
      f.mat.color.setHex(0xcfcac0);
      f.vie = 0;
      f.duree = duree;
      f.taille0 = 1;
      f.taille1 = rayon * 0.7;
      f.opacite = 0.92;
      f.vitesse.set(0, 0.05, 0);
      f.actif = true;
      f.mesh.visible = true;
    }
  }

  flash(point: Vector3) {
    const b = this.libre(this.particules);
    b.mesh.position.copy(point);
    b.mat.color.setHex(0xffffff);
    b.vie = 0;
    b.duree = 0.25;
    b.taille0 = 0.5;
    b.taille1 = 5;
    b.opacite = 1;
    b.vitesse.set(0, 0, 0);
    b.actif = true;
    b.mesh.visible = true;
    this.lumiere.position.copy(point);
    this.lumiere.intensity = 60;
    this.lumiereVie = 0.2;
  }

  /** Éclair à l'écran du joueur (grenade assourdissante proche). */
  eclairEcran(force: number) {
    this.flashEcran = Math.max(this.flashEcran, force);
  }
  lireEclair(): number {
    return this.flashEcran;
  }

  mettreAJour(dt: number) {
    for (const p of this.traceurs) {
      if (!p.actif) continue;
      p.vie += dt;
      p.mesh.position.addScaledVector(p.vitesse, dt);
      p.mat.opacity = p.opacite * (1 - p.vie / p.duree);
      if (p.vie >= p.duree) {
        p.actif = false;
        p.mesh.visible = false;
      }
    }
    for (const p of this.particules) {
      if (!p.actif) continue;
      p.vie += dt;
      const k = Math.min(1, p.vie / p.duree);
      p.mesh.position.addScaledVector(p.vitesse, dt);
      const s = p.taille0 + (p.taille1 - p.taille0) * Math.min(1, k * 2.2);
      p.mesh.scale.setScalar(s);
      p.mat.opacity = p.opacite * (k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      if (p.vie >= p.duree) {
        p.actif = false;
        p.mesh.visible = false;
      }
    }
    if (this.lumiereVie > 0) {
      this.lumiereVie -= dt;
      this.lumiere.intensity = Math.max(0, this.lumiereVie * 160);
    } else this.lumiere.intensity = 0;
    this.flashEcran = Math.max(0, this.flashEcran - dt * 0.5);
  }

  couleurFumee(c: Color) {
    for (const p of this.particules) if (p.actif && p.duree > 3) p.mat.color.copy(c);
  }
}
