// Intelligence artificielle : ennemis (couverture, contournement, repli,
// renforts, reddition), coéquipiers (suivre / tenir / attaquer), civils et
// otages. Les décisions sont prises quelques fois par seconde, le mouvement
// est calculé à chaque image.
import { Vector3 } from 'three';
import type { Effets } from './effets';
import { creerHumain, type Humain, type PoseHumain, type StyleHumain } from './modeles';
import type { Monde, Point3, PointCouvert } from './monde';
import type { Camp, Cible, Ordre, SourceDegats } from './types';
import type { ReglageDifficulte } from '../../ennemis/unites';

export type TypeAgent = 'fantassin' | 'chef' | 'poseur' | 'corrompu' | 'allie' | 'civil' | 'otage';
type Etat = 'garde' | 'combat' | 'repli' | 'enquete' | 'reddition' | 'mort' | 'a-terre' | 'calme' | 'panique' | 'cache' | 'retenu' | 'evacuation' | 'parti';

export interface Bruit {
  x: number;
  y: number;
  z: number;
  rayon: number;
  t: number;
}

export interface ContexteIA {
  monde: Monde;
  temps: number;
  difficulte: ReglageDifficulte;
  joueur: Cible;
  agents: Agent[];
  /** Autres cibles possibles pour l'ennemi (tour de contrôle…). */
  ciblesExtra: Cible[];
  effets: Effets;
  bruits: Bruit[];
  visibilite: number;
  nuit: boolean;
  alea: () => number;
  /** Son spatialisé depuis la position du joueur. */
  son(type: 'tir-ennemi' | 'tir-allie', pos: Vector3): void;
  signaler(evt: EvenementAgent): void;
  /** Multiplicateur du temps de l'IA (compétence « Souffle retenu »). */
  ralenti: number;
}

export type EvenementAgent =
  | { type: 'mort'; agent: Agent; source: SourceDegats }
  | { type: 'touche'; agent: Agent; source: SourceDegats; degats: number }
  | { type: 'reddition'; agent: Agent }
  | { type: 'renforts'; agent: Agent }
  | { type: 'otage-sauve'; agent: Agent }
  | { type: 'a-terre'; agent: Agent }
  | { type: 'parle'; agent: Agent; texte: string };

const tmpA = new Vector3();
const tmpB = new Vector3();
const tmpC = new Vector3();

let compteur = 100;

export interface OptionsAgent {
  type: TypeAgent;
  camp: Camp;
  style: StyleHumain;
  nom: string;
  vie: number;
  pos: Point3;
  yaw?: number;
  /** Peut se rendre quand il est blessé et isolé. */
  peutSeRendre?: boolean;
  contournement?: boolean;
  boss?: boolean;
  degats?: number;
  precision?: number;
  cadence?: number;
  /** Zone de garde / de promenade. */
  zone?: { x: number; z: number; r: number };
  /** Ne bouge pas avant d'avoir vu ou entendu l'ennemi (sentinelle). */
  sentinelle?: boolean;
  refuges?: Point3[];
  sortie?: Point3;
  index?: number;
}

export class Agent implements Cible {
  readonly id = compteur++;
  readonly camp: Camp;
  readonly type: TypeAgent;
  readonly nom: string;
  readonly modele: Humain;
  readonly style: StyleHumain;
  readonly pos = new Vector3();
  yaw = 0;
  vitesse = 0;
  vie: number;
  vieMax: number;
  vivant = true;
  accroupi = false;
  etat: Etat;
  boss: boolean;
  peutSeRendre: boolean;
  contournement: boolean;
  degats: number;
  precision: number;
  cadence: number;
  zone?: { x: number; z: number; r: number };
  sentinelle: boolean;
  refuges: Point3[];
  sortie?: Point3;
  index: number;

  cible: Cible | null = null;
  derniereVue = new Vector3();
  tempsVue = -99;
  alerte = false;
  ordre: Ordre = 'suivre';
  pointTenir = new Vector3();
  revele = 0;
  repere = 0;
  etourdi = 0;
  aTerreJusqua = 0;
  renforts = 0;
  testeReddition = false;
  mortDepuis = 0;

  private chemin: Point3[] | null = null;
  private iChemin = 0;
  private destination: Point3 | null = null;
  private vitesseVoulue = 0;
  private couvert: PointCouvert | null = null;
  private phaseTir = false;
  private finPhase = 0;
  private arriveCouvert = 0;
  private prochaineDecision = 0;
  private prochainTir = 0;
  private rafale = 0;
  /** Dernier tir « réel » sur le joueur (partage des tireurs). */
  dernierTirJoueur = -99;
  private prochainSaut = 0;
  private bloque = 0;
  private dernierePos = new Vector3();
  private regardYaw = 0;
  private prochaineBalade = 0;
  private parole = 0;
  private ctx?: ContexteIA;

  constructor(o: OptionsAgent) {
    this.camp = o.camp;
    this.type = o.type;
    this.nom = o.nom;
    this.modele = creerHumain(o.style);
    this.style = o.style;
    this.pos.set(o.pos.x, o.pos.y, o.pos.z);
    this.yaw = this.regardYaw = o.yaw ?? 0;
    this.vie = this.vieMax = o.vie;
    this.boss = !!o.boss;
    this.peutSeRendre = !!o.peutSeRendre;
    this.contournement = !!o.contournement;
    this.degats = o.degats ?? 9;
    this.precision = o.precision ?? 0.4;
    this.cadence = o.cadence ?? 5;
    this.zone = o.zone;
    this.sentinelle = !!o.sentinelle;
    this.refuges = o.refuges ?? [];
    this.sortie = o.sortie;
    this.index = o.index ?? 0;
    this.etat = o.type === 'otage' ? 'retenu' : o.type === 'civil' ? 'calme' : 'garde';
    this.prochaineDecision = Math.random() * 0.5;
    this.modele.racine.position.copy(this.pos);
    this.modele.racine.rotation.y = this.yaw;
  }

  get ciblable() {
    return this.vivant && this.etat !== 'a-terre' && this.etat !== 'reddition' && this.etat !== 'parti' && this.camp !== 'civil';
  }
  get rendu() {
    return this.etat === 'reddition';
  }
  get parti() {
    return this.etat === 'parti';
  }
  get aTerre() {
    return this.etat === 'a-terre';
  }
  get estRetenu() {
    return this.etat === 'retenu';
  }

  yeux(v: Vector3) {
    return v.set(this.pos.x, this.pos.y + (this.accroupi ? 1.12 : 1.62), this.pos.z);
  }
  centre(v: Vector3) {
    return v.set(this.pos.x, this.pos.y + (this.accroupi ? 0.75 : 1.15), this.pos.z);
  }
  hauteurCorps() {
    if (!this.vivant || this.etat === 'a-terre') return 0.45;
    return this.accroupi || this.etat === 'retenu' || this.etat === 'cache' ? 1.25 : 1.8;
  }

  subir(degats: number, source: SourceDegats, ctxDonne?: ContexteIA) {
    const ctx = ctxDonne ?? this.ctx;
    if (!this.vivant || this.etat === 'parti') return;
    if (this.camp === 'allie' && this.etat === 'a-terre') return;
    this.vie -= degats;
    if (this.camp === 'ennemi') {
      this.alerte = true;
      this.derniereVue.copy(source.pos);
      this.tempsVue = Math.max(this.tempsVue, (ctx?.temps ?? 0) - 1);
      this.prochaineDecision = 0;
    }
    if (this.camp === 'civil' && this.etat === 'calme') this.etat = 'panique';
    ctx?.signaler({ type: 'touche', agent: this, source, degats });
    if (this.vie <= 0) {
      if (this.camp === 'allie') {
        this.vie = 0;
        this.etat = 'a-terre';
        this.aTerreJusqua = (ctx?.temps ?? 0) + 12;
        this.chemin = null;
        ctx?.signaler({ type: 'a-terre', agent: this });
        return;
      }
      this.vivant = false;
      this.etat = 'mort';
      this.chemin = null;
      if (this.couvert) this.couvert.occupe = -1;
      ctx?.signaler({ type: 'mort', agent: this, source });
    }
  }

  relever(vie: number) {
    if (this.etat !== 'a-terre') {
      this.vie = Math.min(this.vieMax, this.vie + vie);
      return;
    }
    this.vie = Math.min(this.vieMax, vie);
    this.etat = 'garde';
  }

  liberer() {
    if (this.etat !== 'retenu') return;
    this.etat = 'evacuation';
    this.prochaineDecision = 0;
  }

  // ---------------- mouvement ----------------

  allerVers(p: Point3, vitesse: number, ctx: ContexteIA) {
    if (this.destination && Math.hypot(this.destination.x - p.x, this.destination.z - p.z) < 0.8 && this.chemin) {
      this.vitesseVoulue = vitesse;
      return true;
    }
    const ch = ctx.monde.chemin(this.pos, p);
    this.destination = { x: p.x, y: p.y, z: p.z };
    this.chemin = ch;
    this.iChemin = 0;
    this.vitesseVoulue = vitesse;
    return !!ch;
  }

  arreter() {
    this.chemin = null;
    this.destination = null;
    this.vitesseVoulue = 0;
  }

  arrive() {
    return !this.chemin;
  }

  private deplacer(dt: number, ctx: ContexteIA) {
    let vx = 0;
    let vz = 0;
    if (this.chemin && this.iChemin < this.chemin.length) {
      const c = this.chemin[this.iChemin];
      const dx = c.x - this.pos.x;
      const dz = c.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.45) {
        this.iChemin++;
        if (this.iChemin >= this.chemin.length) this.arreter();
      } else {
        vx = (dx / d) * this.vitesseVoulue;
        vz = (dz / d) * this.vitesseVoulue;
      }
      if (this.chemin && ctx.temps > this.prochainSaut && this.iChemin + 1 < this.chemin.length) {
        this.prochainSaut = ctx.temps + 0.5;
        const suivant = this.chemin[this.iChemin + 1];
        if (Math.abs(suivant.y - this.pos.y) < 0.3 && ctx.monde.passage(this.pos, suivant)) this.iChemin++;
      }
    }
    // séparation entre personnages
    for (const a of ctx.agents) {
      if (a === this || !a.vivant || a.etat === 'parti') continue;
      const dx = this.pos.x - a.pos.x;
      const dz = this.pos.z - a.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 0.49 && d2 > 1e-6 && Math.abs(a.pos.y - this.pos.y) < 1) {
        const d = Math.sqrt(d2);
        vx += (dx / d) * (0.7 - d) * 4;
        vz += (dz / d) * (0.7 - d) * 4;
      }
    }
    const j = ctx.joueur;
    {
      const dx = this.pos.x - j.pos.x;
      const dz = this.pos.z - j.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 0.6 && d2 > 1e-6 && Math.abs(j.pos.y - this.pos.y) < 1) {
        const d = Math.sqrt(d2);
        vx += (dx / d) * (0.78 - d) * 5;
        vz += (dz / d) * (0.78 - d) * 5;
      }
    }
    const k = dt * ctx.ralenti;
    const p = { x: this.pos.x + vx * k, z: this.pos.z + vz * k };
    const hc = this.hauteurCorps();
    ctx.monde.collision(p, 0.32, this.pos.y + 0.4, this.pos.y + hc);
    const sol = ctx.monde.hauteurSol(p.x, p.z, this.pos.y + 0.6);
    this.pos.x = p.x;
    this.pos.z = p.z;
    this.pos.y = sol < this.pos.y ? Math.max(sol, this.pos.y - 9 * k) : sol;
    const v = Math.hypot(vx, vz);
    this.vitesse = v;
    if (v > 0.3 && !this.cible) this.regardYaw = Math.atan2(-vx, -vz);
    // anti-blocage
    if (this.chemin && v > 0.5) {
      if (this.dernierePos.distanceTo(this.pos) < 0.02 * v) this.bloque += k;
      else this.bloque = Math.max(0, this.bloque - k);
      if (this.bloque > 1.2) {
        this.bloque = 0;
        const dest = this.destination;
        this.arreter();
        if (dest && ctx.alea() < 0.6) this.allerVers(dest, this.vitesseVoulue || 3, ctx);
      }
    }
    this.dernierePos.copy(this.pos);
  }

  private tourner(dt: number, ctx: ContexteIA) {
    if (this.cible && (this.etat === 'combat' || this.camp === 'allie')) {
      this.regardYaw = Math.atan2(-(this.cible.pos.x - this.pos.x), -(this.cible.pos.z - this.pos.z));
    }
    let d = this.regardYaw - this.yaw;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.yaw += d * Math.min(1, dt * ctx.ralenti * 8);
  }

  // ---------------- perception ----------------

  private hostiles(ctx: ContexteIA): Cible[] {
    if (this.camp === 'ennemi') {
      const res: Cible[] = [];
      if (ctx.joueur.vivant) res.push(ctx.joueur);
      for (const a of ctx.agents) if (a.camp === 'allie' && a.ciblable) res.push(a);
      for (const c of ctx.ciblesExtra) if (c.vivant) res.push(c);
      return res;
    }
    return ctx.agents.filter((a) => a.camp === 'ennemi' && a.ciblable);
  }

  private percevoir(ctx: ContexteIA) {
    const oeil = this.yeux(tmpA);
    let best: Cible | null = null;
    let bd = Infinity;
    const portee = ctx.visibilite * (this.camp === 'allie' ? 1.1 : 1);
    for (const h of this.hostiles(ctx)) {
      const d = h.pos.distanceTo(this.pos);
      if (d > portee || d > bd) continue;
      if (!this.alerte && d > 5 && this.camp === 'ennemi') {
        const ang = Math.atan2(-(h.pos.x - this.pos.x), -(h.pos.z - this.pos.z)) - this.yaw;
        const a = Math.abs(Math.atan2(Math.sin(ang), Math.cos(ang)));
        if (a > 1.2) continue;
        // à couvert et accroupi : difficile à repérer de loin
        if (h.accroupi && d > portee * 0.5) continue;
      }
      const vu = ctx.monde.visible(oeil, h.centre(tmpB)) || ctx.monde.visible(oeil, h.yeux(tmpB));
      if (vu) {
        best = h;
        bd = d;
      }
    }
    if (best) {
      if (!this.alerte && this.camp === 'ennemi') this.prevenirVoisins(ctx, best.pos);
      // temps de réaction avant le premier tir sur une nouvelle cible
      if (best !== this.cible || ctx.temps - this.tempsVue > 2.5) {
        const reaction = this.camp === 'ennemi' ? (0.55 + ctx.alea() * 0.5) / (0.6 + ctx.difficulte.precisionEnnemis) : 0.3;
        this.prochainTir = Math.max(this.prochainTir, ctx.temps + reaction);
      }
      this.cible = best;
      this.derniereVue.copy(best.pos);
      this.tempsVue = ctx.temps;
      this.alerte = true;
      return;
    }
    if (this.cible && (!this.cible.vivant || !this.cible.ciblable)) this.cible = null;
    if (this.camp === 'ennemi') {
      for (const b of ctx.bruits) {
        if (ctx.temps - b.t > 0.6) continue;
        const d = Math.hypot(b.x - this.pos.x, b.z - this.pos.z) + Math.abs(b.y - this.pos.y) * 2;
        if (d < b.rayon) {
          if (!this.alerte) this.prevenirVoisins(ctx, tmpC.set(b.x, b.y, b.z));
          this.alerte = true;
          if (ctx.temps - this.tempsVue > 3) {
            this.derniereVue.set(b.x, b.y, b.z);
            this.tempsVue = ctx.temps - 3;
          }
        }
      }
    }
  }

  private prevenirVoisins(ctx: ContexteIA, ou: Vector3) {
    for (const a of ctx.agents) {
      if (a === this || a.camp !== 'ennemi' || !a.vivant || a.alerte) continue;
      if (a.pos.distanceTo(this.pos) < 20) {
        a.alerte = true;
        a.derniereVue.copy(ou);
        a.tempsVue = ctx.temps - 2;
        a.prochaineDecision = ctx.temps + 0.3 + Math.random() * 0.6;
      }
    }
  }

  // ---------------- tir ----------------

  private tirer(ctx: ContexteIA, enMouvement: boolean) {
    const c = this.cible;
    if (!c || !c.vivant || ctx.temps < this.prochainTir || this.etourdi > ctx.temps) return;
    const oeil = this.yeux(tmpA);
    const centre = c.centre(tmpB);
    if (!ctx.monde.visible(oeil, centre)) {
      const tete = c.yeux(tmpB);
      if (!ctx.monde.visible(oeil, tete)) return;
    }
    const d = oeil.distanceTo(centre);
    if (d > ctx.visibilite * 1.2) return;
    if (this.rafale <= 0) this.rafale = 2 + Math.floor(ctx.alea() * 4);
    this.rafale--;
    this.prochainTir = ctx.temps + (1 / this.cadence) * (0.8 + ctx.alea() * 0.4) + (this.rafale <= 0 ? 0.5 + ctx.alea() * 0.9 : 0);
    let p = this.precision * Math.max(0.15, Math.min(0.95, 1.15 - d / 40));
    // Pas plus de 2 à 4 ennemis (selon la difficulté) peuvent toucher le joueur
    // en même temps : les autres tirent pour l'obliger à rester à couvert.
    if (this.camp === 'ennemi' && c === ctx.joueur) {
      const max = ctx.difficulte.precisionEnnemis < 0.3 ? 2 : ctx.difficulte.precisionEnnemis < 0.5 ? 3 : 4;
      let n = 0;
      for (const a of ctx.agents) if (a !== this && a.camp === 'ennemi' && a.vivant && ctx.temps - a.dernierTirJoueur < 1.2) n++;
      if (n >= max) p = 0;
      else this.dernierTirJoueur = ctx.temps;
    }
    if (c.accroupi) p *= 0.7;
    if (c.vitesse > 2.5) p *= 0.75;
    if (enMouvement) p *= 0.6;
    if (ctx.nuit) p *= 0.8;
    const touche = ctx.alea() < p;
    const bouche = this.modele.bouche(tmpC);
    const fin = tmpB.copy(centre);
    if (!touche) fin.add(new Vector3((ctx.alea() - 0.5) * 2.4, (ctx.alea() - 0.3) * 1.4, (ctx.alea() - 0.5) * 2.4));
    ctx.effets.traceur(bouche, fin, this.camp === 'ennemi' ? 0xffb070 : 0xfff0b0);
    this.modele.tirer();
    this.repere = ctx.temps + 2.5;
    ctx.son(this.camp === 'ennemi' ? 'tir-ennemi' : 'tir-allie', this.pos);
    if (touche) {
      const tete = this.camp === 'allie' && ctx.alea() < 0.15;
      c.subir(this.degats * (tete ? 1.8 : 1), { pos: this.pos, camp: this.camp, joueur: false, tete });
    } else {
      // impact au sol ou sur un mur derrière la cible
      const dir = fin.clone().sub(bouche).normalize();
      const hit = ctx.monde.rayon(bouche.x, bouche.y, bouche.z, dir.x, dir.y, dir.z, 80);
      if (hit) ctx.effets.impact(bouche.clone().addScaledVector(dir, hit.t));
    }
  }

  // ---------------- couverts ----------------

  private choisirCouvert(ctx: ContexteIA, menace: Vector3, mode: 'normal' | 'contourne' | 'repli' | 'proche', centre?: Vector3) {
    const base = centre ?? this.pos;
    const cands = ctx.monde
      .couvertsProches(base.x, base.y, base.z, mode === 'proche' ? 10 : 22)
      .filter((c) => c.occupe === -1 || c.occupe === this.id)
      .sort((a, b) => Math.hypot(a.x - base.x, a.z - base.z) - Math.hypot(b.x - base.x, b.z - base.z))
      .slice(0, 16);
    const yeuxMenace = tmpA.set(menace.x, menace.y + 1.5, menace.z);
    let best: PointCouvert | null = null;
    let bs = Infinity;
    for (const c of cands) {
      const dM = Math.hypot(c.x - menace.x, c.z - menace.z);
      if (dM < 4 || dM > 50) continue;
      // l'obstacle doit être entre la menace et le couvert
      const vers = { x: menace.x - c.x, z: menace.z - c.z };
      if (c.nx * vers.x + c.nz * vers.z > 0) continue;
      if (ctx.monde.visible(yeuxMenace, tmpB.set(c.x, c.y + (c.haut ? 1.5 : 0.95), c.z), false)) continue;
      const dMoi = Math.hypot(c.x - this.pos.x, c.z - this.pos.z);
      let s = dMoi + Math.abs(dM - 15) * 0.5;
      if (mode === 'repli') s = dMoi * 0.4 - dM * 1.4;
      if (mode === 'contourne') {
        const a1 = Math.atan2(this.pos.z - menace.z, this.pos.x - menace.x);
        const a2 = Math.atan2(c.z - menace.z, c.x - menace.x);
        let da = Math.abs(a2 - a1);
        if (da > Math.PI) da = Math.PI * 2 - da;
        s = dMoi * 0.6 - da * 12 + Math.abs(dM - 12) * 0.4;
      }
      if (mode === 'proche') s = Math.hypot(c.x - base.x, c.z - base.z) * 2 + dMoi * 0.3;
      if (mode === 'normal' && this.camp === 'allie' && this.ordre === 'attaquer') s = dM * 1.2 + dMoi * 0.3;
      if (s < bs) {
        bs = s;
        best = c;
      }
    }
    if (best) {
      if (this.couvert) this.couvert.occupe = -1;
      best.occupe = this.id;
      this.couvert = best;
      this.phaseTir = false;
      this.allerVers(best, mode === 'repli' ? 4.2 : 3.8, ctx);
      this.arriveCouvert = 0;
      return true;
    }
    return false;
  }

  private couvertCompromis(ctx: ContexteIA): boolean {
    if (!this.couvert || !this.cible) return true;
    const c = this.couvert;
    const m = this.cible.yeux(tmpA);
    return ctx.monde.visible(m, tmpB.set(c.x, c.y + (c.haut ? 1.4 : 0.9), c.z), false);
  }

  // ---------------- décisions ----------------

  mettreAJour(dt: number, ctx: ContexteIA) {
    this.ctx = ctx;
    if (!this.vivant) {
      this.mortDepuis += dt;
      this.modele.animer(dt, 0, false, 'mort');
      this.modele.racine.position.copy(this.pos);
      return;
    }
    if (this.etat === 'parti') return;
    if (ctx.temps >= this.prochaineDecision) {
      this.prochaineDecision = ctx.temps + (0.3 + ctx.alea() * 0.3) / Math.max(0.2, ctx.ralenti);
      this.decider(ctx);
    }
    // tir continu pendant la phase de tir
    if (this.vivant && this.cible && (this.camp === 'ennemi' || this.camp === 'allie') && this.etat !== 'reddition' && this.etat !== 'a-terre') {
      const auCouvert = !!this.couvert && this.arrive();
      if (this.camp === 'allie' || this.phaseTir || !auCouvert) {
        if (ctx.temps - this.tempsVue < 0.8) this.tirer(ctx, !this.arrive());
      }
    }
    this.deplacer(dt, ctx);
    this.tourner(dt, ctx);
    let pose: PoseHumain = 'normal';
    if (this.etat === 'reddition') pose = 'mains-levees';
    else if (this.etat === 'retenu') pose = 'agenouille';
    else if (this.etat === 'a-terre') pose = 'a-terre';
    else if (this.etat === 'cache') pose = 'accroupi-peur';
    else if (this.etourdi > ctx.temps) pose = 'etourdi';
    let pitch = 0;
    if (this.cible) {
      const dy = this.cible.pos.y - this.pos.y;
      pitch = Math.atan2(dy, Math.max(1, this.cible.pos.distanceTo(this.pos)));
    }
    this.modele.animer(dt * ctx.ralenti, this.vitesse, this.accroupi, pose, pitch);
    this.modele.racine.position.copy(this.pos);
    this.modele.racine.rotation.y = this.yaw;
  }

  private decider(ctx: ContexteIA) {
    switch (this.type) {
      case 'civil':
        return this.deciderCivil(ctx);
      case 'otage':
        return this.deciderOtage(ctx);
      case 'allie':
        return this.deciderAllie(ctx);
      default:
        return this.deciderEnnemi(ctx);
    }
  }

  private deciderEnnemi(ctx: ContexteIA) {
    if (this.etat === 'reddition') {
      this.arreter();
      this.accroupi = false;
      return;
    }
    if (this.etourdi > ctx.temps) {
      this.arreter();
      return;
    }
    this.percevoir(ctx);
    if (!this.alerte) {
      this.accroupi = false;
      if (this.zone && !this.sentinelle && ctx.temps > this.prochaineBalade) {
        this.prochaineBalade = ctx.temps + 4 + ctx.alea() * 6;
        const a = ctx.alea() * Math.PI * 2;
        const r = ctx.alea() * this.zone.r;
        this.allerVers({ x: this.zone.x + Math.cos(a) * r, y: this.pos.y, z: this.zone.z + Math.sin(a) * r }, 1.3, ctx);
      } else if (this.arrive() && ctx.alea() < 0.15) this.regardYaw += (ctx.alea() - 0.5) * 2;
      return;
    }
    this.etat = this.etat === 'garde' ? 'combat' : this.etat;
    const vu = ctx.temps - this.tempsVue < 0.8;
    const menace = this.derniereVue;

    // Chef de zone : appelle des renforts
    if (this.boss && this.renforts < 2 && this.vie < this.vieMax * (this.renforts === 0 ? 0.65 : 0.35)) {
      this.renforts++;
      ctx.signaler({ type: 'renforts', agent: this });
    }
    // Blessé : se rendre (s'il est isolé) ou se replier
    if (this.vie < this.vieMax * 0.3 && !this.boss && this.etat !== 'repli') {
      if (!this.testeReddition && this.peutSeRendre) {
        this.testeReddition = true;
        const seul = !ctx.agents.some((a) => a !== this && a.camp === 'ennemi' && a.ciblable && a.pos.distanceTo(this.pos) < 14);
        if (seul && ctx.alea() < 0.6) {
          this.etat = 'reddition';
          this.cible = null;
          this.arreter();
          if (this.couvert) this.couvert.occupe = -1;
          this.couvert = null;
          ctx.signaler({ type: 'reddition', agent: this });
          return;
        }
      }
      this.etat = 'repli';
      this.choisirCouvert(ctx, menace, 'repli');
      return;
    }
    if (this.etat === 'repli' && !this.arrive()) return;
    if (this.etat === 'repli') this.etat = 'combat';

    if (!vu && ctx.temps - this.tempsVue > 7) {
      // Enquête : va voir là où la cible a été vue pour la dernière fois
      this.etat = 'enquete';
      this.accroupi = false;
      if (this.couvert) this.couvert.occupe = -1;
      this.couvert = null;
      if (this.arrive() && this.pos.distanceTo(menace) > 3) this.allerVers(menace, 2.6, ctx);
      else if (this.arrive()) {
        this.tempsVue = ctx.temps - 4;
        this.regardYaw += 1.5;
      }
      return;
    }
    this.etat = 'combat';
    const auCouvert = this.couvert && this.arrive();
    if (!this.couvert || (auCouvert && this.couvertCompromis(ctx) && vu) || (auCouvert && ctx.temps - this.arriveCouvert > 14 + ctx.alea() * 8)) {
      const mode = this.contournement && ctx.alea() < 0.4 ? 'contourne' : 'normal';
      if (!this.choisirCouvert(ctx, menace, mode)) {
        // aucun couvert : avance un peu vers la cible ou tient la position
        this.accroupi = ctx.alea() < 0.5;
        if (this.arrive() && this.pos.distanceTo(menace) > 14) {
          this.allerVers(tmpC.lerpVectors(this.pos, menace, 0.4), 3, ctx);
        }
      }
      return;
    }
    if (auCouvert) {
      if (this.arriveCouvert === 0) {
        this.arriveCouvert = ctx.temps;
        this.finPhase = ctx.temps + 0.6 + ctx.alea() * 0.8;
        this.phaseTir = false;
      }
      if (ctx.temps > this.finPhase) {
        this.phaseTir = !this.phaseTir;
        this.finPhase = ctx.temps + (this.phaseTir ? 1.3 + ctx.alea() * 1.7 : 0.9 + ctx.alea() * 1.6);
        const c = this.couvert!;
        if (this.phaseTir && c.haut) this.allerVers({ x: c.px, y: c.y, z: c.pz }, 2.5, ctx);
        if (!this.phaseTir && c.haut) this.allerVers(c, 2.5, ctx);
      }
      this.accroupi = !this.phaseTir && !this.couvert!.haut;
    }
  }

  private deciderAllie(ctx: ContexteIA) {
    if (this.etat === 'a-terre') {
      if (ctx.temps > this.aTerreJusqua) {
        this.relever(this.vieMax * 0.4);
        ctx.signaler({ type: 'parle', agent: this, texte: 'Je suis de retour, on continue !' });
      }
      return;
    }
    this.percevoir(ctx);
    const j = ctx.joueur;
    const enCombat = this.cible && ctx.temps - this.tempsVue < 4;
    if (this.ordre === 'tenir') {
      const d = this.pos.distanceTo(this.pointTenir);
      if (d > 1.5 && this.arrive()) this.allerVers(this.pointTenir, 3.5, ctx);
      this.accroupi = !!enCombat && this.arrive() && ctx.alea() < 0.6;
      return;
    }
    if (this.ordre === 'attaquer') {
      const ennemi = this.cible ?? ctx.agents.find((a) => a.camp === 'ennemi' && a.ciblable && a.alerte);
      if (ennemi) {
        if ((!this.couvert || this.arrive()) && ctx.temps - this.arriveCouvert > 6) {
          this.arriveCouvert = ctx.temps;
          if (!this.choisirCouvert(ctx, ennemi.pos, 'normal')) this.allerVers(tmpC.lerpVectors(this.pos, ennemi.pos, 0.35), 3.6, ctx);
        }
        this.accroupi = this.arrive() && !!this.couvert && !this.couvert.haut && ctx.alea() < 0.3;
        return;
      }
    }
    // suivre (et attaquer sans ennemi connu)
    const cote = this.index % 2 === 0 ? 1 : -1;
    const dist = this.pos.distanceTo(j.pos);
    if (enCombat && this.cible) {
      const couvertLoin = !this.couvert || this.couvert.occupe !== this.id || Math.hypot(this.couvert.x - j.pos.x, this.couvert.z - j.pos.z) > 12;
      if (couvertLoin && this.arrive()) {
        this.choisirCouvert(ctx, this.cible.pos, 'proche', j.pos as Vector3);
      }
      this.accroupi = this.arrive() && ctx.alea() < 0.4;
      if (dist > 14 && this.arrive()) this.allerVers(j.pos, 4.2, ctx);
      return;
    }
    if (this.couvert) {
      this.couvert.occupe = -1;
      this.couvert = null;
    }
    this.accroupi = j.accroupi;
    if (dist > 4.5) {
      const cible = { x: j.pos.x + cote * 1.6, y: j.pos.y, z: j.pos.z + 1.5 };
      if (!this.destination || Math.hypot(this.destination.x - cible.x, this.destination.z - cible.z) > 2.5 || this.arrive()) {
        this.destination = null;
        this.allerVers(cible, dist > 10 ? 4.8 : 3.4, ctx);
      }
    } else if (dist < 2.5) this.arreter();
  }

  private deciderCivil(ctx: ContexteIA) {
    const danger = ctx.bruits.some((b) => ctx.temps - b.t < 1 && Math.hypot(b.x - this.pos.x, b.z - this.pos.z) < b.rayon * 0.9);
    if (danger && this.etat === 'calme') this.etat = 'panique';
    if (this.etat === 'panique') {
      if (this.arrive()) {
        const refuge = this.refugeLePlusSur(ctx);
        if (refuge && Math.hypot(refuge.x - this.pos.x, refuge.z - this.pos.z) > 1.5) this.allerVers(refuge, 4.2, ctx);
        else this.etat = 'cache';
      }
      if (this.parole < ctx.temps && ctx.alea() < 0.05) this.parole = ctx.temps + 20;
      return;
    }
    if (this.etat === 'cache') {
      this.arreter();
      return;
    }
    if (this.zone && ctx.temps > this.prochaineBalade) {
      this.prochaineBalade = ctx.temps + 5 + ctx.alea() * 8;
      if (ctx.alea() < 0.6) {
        const a = ctx.alea() * Math.PI * 2;
        const r = ctx.alea() * this.zone.r;
        this.allerVers({ x: this.zone.x + Math.cos(a) * r, y: this.pos.y, z: this.zone.z + Math.sin(a) * r }, 1.1, ctx);
      }
    }
  }

  private refugeLePlusSur(ctx: ContexteIA): Point3 | null {
    if (!this.refuges.length) return null;
    let best: Point3 | null = null;
    let bs = Infinity;
    for (const r of this.refuges) {
      let danger = 0;
      for (const a of ctx.agents) if (a.camp === 'ennemi' && a.ciblable) danger += 30 / (1 + Math.hypot(a.pos.x - r.x, a.pos.z - r.z));
      const s = Math.hypot(r.x - this.pos.x, r.z - this.pos.z) * 0.3 + danger;
      if (s < bs) {
        bs = s;
        best = r;
      }
    }
    return best;
  }

  private deciderOtage(ctx: ContexteIA) {
    if (this.etat === 'retenu') return;
    if (this.etat === 'evacuation' && this.sortie) {
      if (Math.hypot(this.sortie.x - this.pos.x, this.sortie.z - this.pos.z) < 1.6 && Math.abs(this.sortie.y - this.pos.y) < 1) {
        this.etat = 'parti';
        this.modele.racine.visible = false;
        ctx.signaler({ type: 'otage-sauve', agent: this });
        return;
      }
      if (this.arrive()) this.allerVers(this.sortie, 3.6, ctx);
    }
  }
}
