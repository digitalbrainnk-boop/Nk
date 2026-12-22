// Pick-up armé du Front des Ombres (fiction) : roule jusqu'à sa position,
// puis son tireur arrose les cibles à la mitrailleuse montée.
import { MeshLambertMaterial, Mesh, Vector3, type Group } from 'three';
import { creerHumain, creerPickup, styleEnnemi, type Humain } from './modeles';
import type { ContexteIA } from './agents';
import type { Point3 } from './monde';
import type { Cible, SourceDegats } from './types';

let compteur = 5000;
const tmp = new Vector3();
const tmp2 = new Vector3();
const MATERIAU_EPAVE = new MeshLambertMaterial({ color: 0x2a2724 });

export class Pickup implements Cible {
  readonly id = compteur++;
  readonly camp = 'ennemi' as const;
  readonly pos = new Vector3();
  readonly groupe: Group;
  private tourelle: Group;
  readonly tireur: Humain;
  tireurVivant = true;
  vivant = true;
  accroupi = false;
  vitesse = 0;
  yaw = 0;
  vie: number;
  vieMax: number;
  arrete = false;
  revele = 0;
  repere = 0;
  private i = 0;
  private prochainTir = 0;
  private rafale = 0;
  private cible: Cible | null = null;
  private prochaineDecision = 0;
  private fumee = 0;
  surArret?: () => void;
  surDestruction?: (source: SourceDegats) => void;

  constructor(
    private trajet: Point3[],
    vie: number,
    private precision: number,
    private degats: number,
  ) {
    const { groupe, tourelle } = creerPickup();
    this.groupe = groupe;
    this.tourelle = tourelle;
    this.vie = this.vieMax = vie;
    this.pos.set(trajet[0].x, 0, trajet[0].z);
    // le tireur tient les poignées de la mitrailleuse montée (pas d'arme en main)
    this.tireur = creerHumain({ ...styleEnnemi('fantassin', Math.random), arme: 'fusil', mitrailleur: true, variante: 'ennemi_1' });
    this.tireur.tirer();
    this.tireur.animer(0.1, 0, false, 'normal', 0);
    this.tireur.racine.position.set(0, -0.15, 0.55);
    this.tourelle.add(this.tireur.racine);
    if (trajet.length > 1) this.yaw = Math.atan2(-(trajet[1].x - trajet[0].x), -(trajet[1].z - trajet[0].z));
    this.groupe.position.copy(this.pos);
    this.groupe.rotation.y = this.yaw;
  }

  get ciblable() {
    return this.vivant;
  }
  yeux(v: Vector3) {
    return v.set(this.pos.x, 2.4, this.pos.z);
  }
  centre(v: Vector3) {
    return v.set(this.pos.x, 1.0, this.pos.z);
  }

  /** Rayon contre la carrosserie (boîte orientée) : distance ou null. */
  testerRayon(o: Vector3, d: Vector3, max: number): number | null {
    const c = Math.cos(-this.yaw);
    const s = Math.sin(-this.yaw);
    const ox = o.x - this.pos.x;
    const oz = o.z - this.pos.z;
    const lox = ox * c - oz * s;
    const loz = ox * s + oz * c;
    const ldx = d.x * c - d.z * s;
    const ldz = d.x * s + d.z * c;
    let tmin = 0;
    let tmax = max;
    for (const [oo, dd, a, b] of [
      [lox, ldx, -1.05, 1.05],
      [o.y, d.y, 0.1, 1.8],
      [loz, ldz, -2.65, 2.65],
    ] as const) {
      if (Math.abs(dd) < 1e-9) {
        if (oo < a || oo > b) return null;
        continue;
      }
      let t0 = (a - oo) / dd;
      let t1 = (b - oo) / dd;
      if (t0 > t1) [t0, t1] = [t1, t0];
      tmin = Math.max(tmin, t0);
      tmax = Math.min(tmax, t1);
      if (tmin > tmax) return null;
    }
    return tmin > 0 ? tmin : null;
  }

  /** Position de la tête et du buste du tireur (monde). */
  positionTireur(v: Vector3, tete: boolean) {
    this.groupe.updateMatrixWorld();
    return this.tireur.racine.localToWorld(v.set(0, tete ? 1.65 : 1.2, 0));
  }

  subir(degats: number, source: SourceDegats) {
    if (!this.vivant) return;
    const k = source.explosion ? 1 : 0.3;
    this.vie -= degats * k;
    if (this.vie <= 0) this.detruire(source);
  }

  tuerTireur() {
    if (!this.tireurVivant) return;
    this.tireurVivant = false;
    this.tireur.racine.rotation.x = -1.2;
    this.tireur.racine.position.y = -0.6;
  }

  private detruire(source: SourceDegats) {
    this.vivant = false;
    this.tuerTireur();
    this.groupe.traverse((o) => {
      if (o instanceof Mesh) o.material = MATERIAU_EPAVE;
    });
    this.groupe.rotation.z = 0.08;
    this.surDestruction?.(source);
  }

  mettreAJour(dt: number, ctx: ContexteIA) {
    const k = dt * ctx.ralenti;
    if (!this.vivant) {
      this.fumee -= dt;
      if (this.fumee <= 0) {
        this.fumee = 0.25;
        ctx.effets.impact(tmp.set(this.pos.x + (Math.random() - 0.5), 2 + Math.random(), this.pos.z + (Math.random() - 0.5)), 0x2f2b28, 1.2);
      }
      return;
    }
    if (!this.arrete) {
      const c = this.trajet[this.i + 1];
      if (!c) {
        this.arrete = true;
        this.vitesse = 0;
        this.surArret?.();
      } else {
        const dx = c.x - this.pos.x;
        const dz = c.z - this.pos.z;
        const d = Math.hypot(dx, dz);
        const v = this.i + 2 >= this.trajet.length ? Math.max(2, Math.min(9, d * 0.8)) : 9;
        if (d < 1) this.i++;
        else {
          this.pos.x += (dx / d) * v * k;
          this.pos.z += (dz / d) * v * k;
          const yaw = Math.atan2(-dx, -dz);
          let dy = yaw - this.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          this.yaw += dy * Math.min(1, k * 3);
        }
        this.vitesse = v;
      }
    }
    this.groupe.position.copy(this.pos);
    this.groupe.rotation.y = this.yaw;
    if (this.vie < this.vieMax * 0.45) {
      this.fumee -= dt;
      if (this.fumee <= 0) {
        this.fumee = 0.35;
        ctx.effets.impact(tmp.set(this.pos.x, 1.6, this.pos.z), 0x4a4540, 0.8);
      }
    }
    if (!this.tireurVivant) return;
    this.tireur.animer(dt, 0, false, 'normal', 0);
    if (ctx.temps > this.prochaineDecision) {
      this.prochaineDecision = ctx.temps + 0.5;
      const yeux = this.yeux(tmp);
      let best: Cible | null = null;
      let bd = Infinity;
      const cands: Cible[] = [];
      if (ctx.joueur.vivant) cands.push(ctx.joueur);
      for (const a of ctx.agents) if (a.camp === 'allie' && a.ciblable) cands.push(a);
      for (const c of ctx.ciblesExtra) if (c.vivant) cands.push(c);
      for (const c of cands) {
        const d = c.pos.distanceTo(this.pos);
        if (d > ctx.visibilite * 1.3 || d > bd) continue;
        if (ctx.monde.visible(yeux, c.centre(tmp2))) {
          best = c;
          bd = d;
        }
      }
      this.cible = best;
    }
    const c = this.cible;
    if (!c || !c.vivant) return;
    const local = this.groupe.worldToLocal(c.pos.clone());
    this.tourelle.rotation.y = Math.atan2(-local.x, -(local.z - 0.9));
    if (ctx.temps < this.prochainTir) return;
    if (this.rafale <= 0) this.rafale = 6 + Math.floor(ctx.alea() * 6);
    this.rafale--;
    this.prochainTir = ctx.temps + 0.11 + (this.rafale <= 0 ? 1.2 + ctx.alea() : 0);
    const origine = this.tourelle.localToWorld(tmp.set(0, 0.95, -1.2));
    const centre = c.centre(tmp2);
    const d = origine.distanceTo(centre);
    let p = this.precision * Math.max(0.2, Math.min(1, 1.2 - d / 50));
    if (c.accroupi) p *= 0.6;
    const touche = ctx.alea() < p;
    const fin = centre.clone();
    if (!touche) fin.add(new Vector3((ctx.alea() - 0.5) * 3, (ctx.alea() - 0.3) * 1.5, (ctx.alea() - 0.5) * 3));
    if (!ctx.monde.visible(origine, centre)) return;
    this.tireur.tirer();
    ctx.effets.traceur(origine, fin, 0xffb070);
    ctx.son('tir-ennemi', this.pos);
    this.repere = ctx.temps + 3;
    if (touche) c.subir(this.degats, { pos: this.pos, camp: 'ennemi', joueur: false });
  }
}
