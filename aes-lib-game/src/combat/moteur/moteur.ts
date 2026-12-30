// Moteur de combat FPS : rendu Three.js, joueur, armes, grenades,
// compétences, ordres aux coéquipiers, IA, missions et HUD.
import {
  ACESFilmicToneMapping,
  CanvasTexture,
  PCFShadowMap,
  Group,
  HemisphereLight,
  DirectionalLight,
  Mesh,
  PerspectiveCamera,
  PointLight,
  Scene,
  SphereGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
  MeshBasicMaterial,
  type Object3D,
} from 'three';
import { Agent, type Bruit, type ContexteIA, type EvenementAgent, type TypeAgent } from './agents';
import { Decor } from './ambiance';
import { armeCombat, degatsADistance, degatsExplosion, GRENADES_COMBAT, type ArmeCombat } from './armesCombat';
import { Constructeur } from './constructeur';
import { Controles, type Entrees } from './controles';
import { Effets } from './effets';
import { creerDrapeau, creerDrone, creerHumain, creerVueArme, couleursTenue, PEAUX, styleCivil, styleEnnemi, styleSoldat, type PoseHumain, type VueArme } from './modeles';
import type { Monde, Point3 } from './monde';
import type { DefinitionMission, ResultatCombat } from './mission';
import type { Cible, Ordre, SourceDegats } from './types';
import { Pickup } from './vehicules';
import { configurerMateriaux, RIDES } from './materiaux';
import { modeleArmeSol, reglerObservateur, type VariantePersonnage } from './personnages';
import { Coffre, contenuCoffre, creerArmeSimple, creerCaisseMunitions, creerChargeurs, tirerRarete } from './objets';
import { Animal, MAX_ANIMAUX } from './animaux';
import { Moto } from './moto';
import { creerVehiculeReel, ENCOMBREMENT, type ModeleVehicule } from './vehiculesReels';
import { CaisseParachute, CibleFrappe, creerAvionCargo, Missile, SOUTIENS, type TypeSoutien } from './soutiens';
import type { CoffreRamasse, RareteCoffre } from './mission';
import { DIFFICULTES, UNITES, type ReglageDifficulte } from '../../ennemis/unites';
import type { Difficulte } from '../../campagne/types';
import type { Soldat } from '../../escouade/soldats';
import type { Graphismes } from '../../comptes/sauvegarde';
import { GRENADES } from '../armes';
import { vibrer } from '../../sons/audio';
import {
  sonCompetence,
  sonDegats,
  sonExplosion,
  sonImpact,
  sonLancer,
  sonObjectif,
  sonPas,
  sonRechargement,
  sonTir,
  sonToucheEnnemi,
  sonVide,
  demarrerVent,
  sonCoffre,
  sonRamasser,
  sonSifflement,
  sonAvion,
  sonAppelSoutien,
  demarrerMoto,
  reglerMoto,
  arreterMoto,
  sonAnimal,
  arreterVent,
} from '../../sons/combat';
import { sonRadio } from '../../sons/audio';

export interface EtatHUD {
  vie: number;
  vieMax: number;
  arme: string;
  categorie: string;
  chargeur: number;
  reserve: number;
  recharge: number | null;
  infini: boolean;
  armeSecondaire: string;
  grenades: number;
  grenadeNom: string;
  competence: { nom: string; pret: number; actif: boolean };
  objectif: string;
  detail: string;
  temps: number;
  interaction: string | null;
  equipe: { nom: string; vie: number; aTerre: boolean }[];
  ordre: Ordre;
  barre: { nom: string; valeur: number } | null;
  visee: boolean;
  lunette: boolean;
  radio: { qui: string; texte: string; langue?: string } | null;
  fautes: number;
  fautesMax: number;
  accroupi: boolean;
  clavier: boolean;
  fin: { succes: boolean; raison: string } | null;
  ips: number;
  ralenti: boolean;
  /** Munitions : chargeur presque vide, à recharger, ou plus rien du tout. */
  alerteMunitions: 'faible' | 'recharger' | 'plus' | null;
  soutiens: { id: TypeSoutien; nom: string; pret: number; restant: number }[];
  moto: { kmh: number } | null;
  notification: string | null;
  coffres: { ouverts: number; total: number };
}

/** Ce que montre la carte complète. */
export interface ElementCarte {
  type: 'joueur' | 'allie' | 'ennemi' | 'civil' | 'otage' | 'objectif' | 'coffre' | 'munitions' | 'moto' | 'largage' | 'arme';
  x: number;
  z: number;
  yaw?: number;
  rarete?: RareteCoffre;
}

export interface ElementsHUD {
  reticule?: HTMLElement | null;
  marqueur?: HTMLElement | null;
  marqueurTexte?: HTMLElement | null;
  minicarte?: HTMLCanvasElement | null;
  degats?: HTMLElement | null;
  touche?: HTMLElement | null;
  eclair?: HTMLElement | null;
  direction?: HTMLElement | null;
}

export interface OptionsMoteur {
  canvas: HTMLCanvasElement;
  zone: HTMLElement;
  graphismes: Graphismes;
  sensibilite: number;
  difficulte: Difficulte;
  soldat: Soldat;
  coequipiers: Soldat[];
  armurerie: { principale: string; secondaire: string; grenade: string; accessoires: string[]; tenue: string };
  mission: DefinitionMission;
  surHUD: (e: EtatHUD) => void;
  surFin: (r: ResultatCombat) => void;
  surPause: () => void;
  surErreur?: (m: string) => void;
  debug?: boolean;
  /** Niveaux d'amélioration des armes achetés avec des diamants. */
  ameliorations?: Record<string, number>;
  /** Qui dirige la mission à la radio. */
  commandant?: 'qg' | 'traore';
}

interface ArmeAuSol {
  groupe: Object3D;
  pos: Vector3;
  id: string;
  chargeur: number;
  reserve: number;
  /** Arme du joueur posée (garde accessoires et améliorations). */
  arme?: ArmeEnMain;
  interaction: Interaction;
  vivant: boolean;
}

interface ArmeEnMain {
  def: ArmeCombat;
  chargeur: number;
  reserve: number;
  vue: VueArme;
}

interface Projectile {
  type: 'gr-frag' | 'gr-fumee' | 'gr-flash' | 'roquette';
  pos: Vector3;
  vel: Vector3;
  fusee: number;
  mesh: Mesh;
  joueur: boolean;
  traine: number;
}

export interface Interaction {
  pos: Vector3;
  rayon: number;
  libelle: string;
  actif: () => boolean;
  action: () => void;
}

export interface CibleEntrainement {
  pos: Vector3;
  rayon: number;
  hauteur: number;
  touchee: boolean;
  surTouche: () => void;
}

const tmp = new Vector3();
const tmp2 = new Vector3();
const tmp3 = new Vector3();
const HAUT = new Vector3(0, 1, 0);

/** Le joueur, vu par l'IA ennemie comme une cible. */
class JoueurCombat implements Cible {
  readonly id = 1;
  readonly camp = 'allie' as const;
  readonly pos = new Vector3();
  readonly vel = new Vector3();
  yaw = 0;
  pitch = 0;
  vy = 0;
  accroupi = false;
  hauteurYeux = 1.62;
  vie = 100;
  vieMax = 100;
  vivant = true;
  vitesse = 0;
  constructor(private surDegats: (d: number, s: SourceDegats) => void) {}
  get ciblable() {
    return this.vivant;
  }
  yeux(v: Vector3) {
    return v.set(this.pos.x, this.pos.y + this.hauteurYeux, this.pos.z);
  }
  centre(v: Vector3) {
    return v.set(this.pos.x, this.pos.y + this.hauteurYeux * 0.7, this.pos.z);
  }
  subir(d: number, s: SourceDegats) {
    this.surDegats(d, s);
  }
}

export class Moteur {
  readonly scene = new Scene();
  readonly camera = new PerspectiveCamera(72, 1, 0.05, 320);
  private sceneArme = new Scene();
  private cameraArme = new PerspectiveCamera(55, 1, 0.01, 10);
  private renderer: WebGLRenderer;
  monde!: Monde;
  readonly effets: Effets;
  private decor: Decor;
  readonly controles: Controles;
  readonly joueur: JoueurCombat;
  readonly agents: Agent[] = [];
  readonly pickups: Pickup[] = [];
  readonly ciblesExtra: Cible[] = [];
  readonly ciblesEntrainement: CibleEntrainement[] = [];
  readonly interactions: Interaction[] = [];
  private projectiles: Projectile[] = [];
  private bruits: Bruit[] = [];
  readonly difficulte: ReglageDifficulte;
  readonly mission: DefinitionMission;
  readonly constructeur: Constructeur;
  private ctx: ContexteIA;
  private o: OptionsMoteur;

  temps = 0;
  private enPause = false;
  private raf = 0;
  private dernier = 0;
  private accumulateur = 0;
  private fin: { succes: boolean; raison: string } | null = null;
  private finDans = 0;
  private finEnvoyee = false;

  // armes
  private armes: ArmeEnMain[] = [];
  private iArme = 0;
  private prochainTir = 0;
  private rechargeFin = 0;
  private rechargeDebut = 0;
  private changementFin = 0;
  private bloom = 0;
  private vide = 0;
  private dernierTirVisuel = 0;
  grenades = 3;
  private typeGrenade: 'gr-frag' | 'gr-fumee' | 'gr-flash';
  private visee = false;
  private groupeArme = new Group();
  private lampe: SpotLight | null = null;
  private eclairBouche: PointLight;

  // compétences
  private competencePrete = 0;
  private competenceFin = 0;
  private chargeJusqua = 0;
  private ralentiJusqua = 0;
  private barrageJusqua = 0;
  private revelationJusqua = 0;
  private drone: Group | null = null;
  private dernierDegat = -99;
  private secousse = 0;
  private bob = 0;
  private aideVisee = 1;

  // mission et HUD
  objectifTexte = '';
  objectifDetail = '';
  private marqueurPos: Vector3 | null = null;
  barre: { nom: string; valeur: number } | null = null;
  private radioFile: { qui: string; texte: string; langue?: string; duree: number }[] = [];
  private radioCourante: { qui: string; texte: string; langue?: string; fin: number } | null = null;
  private elements: ElementsHUD = {};
  private prochainHUD = 0;
  private prochaineCarte = 0;
  private directionDegats = 0;
  private toucheJusqua = 0;
  private ordreActuel: Ordre = 'suivre';
  private interactionCourante: Interaction | null = null;
  private marques = new Map<object, Sprite>();
  private materiauMarque: SpriteMaterial;
  private ips = 60;
  private mesureImages = 0;
  private mesureTemps = 0;
  private ratioPixels: number;
  private ratioMax: number;
  private entreesClavier = false;
  private drapeaux: { groupe: Group; t: number; hauteur: number }[] = [];
  // objets du monde : coffres, caisses, armes au sol, animaux, motos, soutiens
  private coffres: { c: Coffre; pos: Vector3 }[] = [];
  readonly butin: CoffreRamasse[] = [];
  private caissesMunitions: Vector3[] = [];
  private armesSol: ArmeAuSol[] = [];
  private chargeursSol: { groupe: Object3D; pos: Vector3; vivant: boolean }[] = [];
  private animaux: Animal[] = [];
  readonly motos: Moto[] = [];
  private moto: Moto | null = null;
  private regardMoto = 0;
  private prochainBruitMoto = 0;
  private interactionDescendre: Interaction | null = null;
  private soutienPret: Record<TypeSoutien, number> = { missiles: 25, largage: 15, renforts: 40 };
  private largages: { caisse: CaisseParachute; pos: Vector3; pris: boolean }[] = [];
  private notificationTexte: string | null = null;
  private notificationFin = 0;
  private manches: [number, number, number] = [0, 0, 0];
  private peau = 0;
  private prochainCriAnimal = 0;
  private animes: { objet: Object3D; maj: (dt: number) => boolean }[] = [];

  stats = { tirs: 0, touches: 0, eliminations: 0, captures: 0, fautes: 0, civilsSauves: 0 };
  /** Gestes du joueur (utilisés par l'entraînement). */
  readonly compteurs = { rechargements: 0, competences: 0, grenades: 0, suivre: 0, tenir: 0, attaquer: 0, viseeTouche: 0 };
  get viseeActive() {
    return this.visee;
  }
  get accroupi() {
    return this.joueur.accroupi;
  }
  /** Remplit les munitions et les grenades (caisse de ravitaillement). */
  ravitailler() {
    for (const a of this.armes) a.reserve = Math.max(a.reserve, a.def.reserve);
    this.grenades = Math.max(this.grenades, 3);
  }
  readonly quetesReussies = new Set<string>();
  readonly quetesEchouees = new Set<string>();

  constructor(o: OptionsMoteur) {
    this.o = o;
    this.mission = o.mission;
    this.difficulte = DIFFICULTES[o.difficulte];
    this.typeGrenade = (GRENADES.some((g) => g.id === o.armurerie.grenade) ? o.armurerie.grenade : 'gr-frag') as 'gr-frag';
    const g = o.graphismes;
    this.renderer = new WebGLRenderer({ canvas: o.canvas, antialias: g === 'eleve', powerPreference: 'high-performance', stencil: false });
    this.ratioMax = Math.min(window.devicePixelRatio || 1, g === 'bas' ? 0.75 : g === 'moyen' ? 1.1 : 1.6);
    this.ratioPixels = this.ratioMax;
    this.renderer.setPixelRatio(this.ratioPixels);
    this.renderer.autoClear = false;
    // rendu réaliste : tons « cinéma » (ACES) et ombres du soleil
    this.renderer.toneMapping = ACESFilmicToneMapping;
    if (g !== 'bas') {
      this.renderer.shadowMap.enabled = true;
      this.renderer.shadowMap.type = PCFShadowMap;
    }
    o.canvas.addEventListener('webglcontextlost', this.surPerteContexte);
    configurerMateriaux(g);

    this.camera.rotation.order = 'YXZ';
    this.decor = new Decor(this.scene, this.mission.ambiance, g === 'eleve' ? 'douces' : g === 'moyen' ? 'simples' : 'aucune', this.renderer, g !== 'bas');
    this.renderer.toneMappingExposure = this.decor.reglage.exposition;
    this.effets = new Effets(this.scene);
    this.eclairBouche = new PointLight(0xffc070, 0, 8, 2);
    this.scene.add(this.eclairBouche);

    // Construction du niveau
    let graine = 1234567;
    for (const ch of this.mission.id) graine = (graine * 31 + ch.charCodeAt(0)) >>> 0;
    const alea = () => ((graine = (graine * 1664525 + 1013904223) >>> 0) / 4294967296);
    this.constructeur = new Constructeur(this.mission.limites, this.mission.palette, alea);
    const { depart, yaw } = this.mission.construire(this.constructeur);
    const { maillage, monde, vegetation } = this.constructeur.finaliser(this.mission.espacementNav ?? 1.6, { qualite: g, ombres: g !== 'bas' });
    this.monde = monde;
    if (g !== 'bas') {
      maillage.castShadow = true;
      maillage.receiveShadow = true;
    }
    this.scene.add(maillage, vegetation);
    const sol = this.constructeur.creerSol(Math.max(this.mission.limites.x1 - this.mission.limites.x0, this.mission.limites.z1 - this.mission.limites.z0) + 500);
    sol.receiveShadow = g !== 'bas';
    this.scene.add(sol);

    // Joueur
    this.joueur = new JoueurCombat((d, s) => this.subirJoueur(d, s));
    const st = o.soldat.stats;
    this.joueur.vie = this.joueur.vieMax = 70 + st.vie * 6;
    this.joueur.pos.set(depart.x, depart.y, depart.z);
    this.joueur.yaw = yaw;

    // Armes
    const manches = couleursTenue(o.armurerie.tenue);
    const peau = PEAUX[(o.soldat.id.charCodeAt(0) + o.soldat.id.length) % PEAUX.length];
    this.manches = manches;
    this.peau = peau;
    for (const id of [o.armurerie.principale, o.armurerie.secondaire]) {
      const def = armeCombat(id, o.armurerie.accessoires, o.ameliorations?.[id] ?? 0);
      const vue = creerVueArme(def.categorie, manches, peau);
      vue.groupe.visible = false;
      this.groupeArme.add(vue.groupe);
      this.armes.push({ def, chargeur: def.chargeur, reserve: def.reserve, vue });
    }
    this.armes[0].vue.groupe.visible = true;
    this.sceneArme.add(this.groupeArme);
    const r = this.decor.reglage;
    this.sceneArme.add(new HemisphereLight(r.hemiCiel, r.hemiSol, this.decor.hemi.intensity * 1.1));
    const dl = new DirectionalLight(r.soleil, r.intensiteSoleil * 0.75);
    dl.position.set(0.5, 1, 0.3);
    this.sceneArme.add(dl);
    // l'arme reflète le même ciel que la scène
    this.sceneArme.environment = this.scene.environment;
    this.sceneArme.environmentIntensity = this.scene.environmentIntensity;
    if (this.mission.ambiance.moment === 'nuit' || o.armurerie.accessoires.includes('acc-lampe')) {
      this.lampe = new SpotLight(0xfff2d8, this.mission.ambiance.moment === 'nuit' ? 30 : 0, 40, 0.45, 0.5, 1.5);
      this.scene.add(this.lampe, this.lampe.target);
    }

    // Marques au-dessus des ennemis révélés
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    if (x) {
      x.fillStyle = '#d9483b';
      x.strokeStyle = '#fff';
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(32, 6);
      x.lineTo(58, 32);
      x.lineTo(32, 58);
      x.lineTo(6, 32);
      x.closePath();
      x.fill();
      x.stroke();
    }
    this.materiauMarque = new SpriteMaterial({ map: new CanvasTexture(c), depthTest: false, transparent: true });

    this.controles = new Controles(o.zone, o.canvas, () => this.o.sensibilite);

    this.ctx = {
      monde: this.monde,
      temps: 0,
      difficulte: this.difficulte,
      joueur: this.joueur,
      agents: this.agents,
      ciblesExtra: this.ciblesExtra,
      effets: this.effets,
      bruits: this.bruits,
      visibilite: this.decor.reglage.visibilite,
      nuit: this.mission.ambiance.moment === 'nuit',
      alea: Math.random,
      son: (type, pos) => sonTir(type === 'tir-ennemi' ? 'ennemi' : 'fusil-assaut', this.spatial(pos)),
      signaler: (e) => this.surEvenement(e),
      ralenti: 1,
    };

    // Coéquipiers : chacun garde son allure (béret rouge, forces spéciales, patrouille), sans doublon
    const pris = new Set<VariantePersonnage>();
    const lookCoequipier = (id: string, i: number): VariantePersonnage => {
      const prefere: Record<string, VariantePersonnage> = { zongo: 'soldat_h2', sawadogo: 'soldat_h1', ouedraogo: 'soldat_h3', diallo: 'soldat_h1', maiga: 'soldat_h3', zara: 'soldat_f' };
      let v = prefere[id] ?? (['soldat_h1', 'soldat_h2', 'soldat_h3'] as const)[i % 3];
      if (pris.has(v) && v !== 'soldat_f') v = (['soldat_h1', 'soldat_h3', 'soldat_h2'] as const).find((x) => !pris.has(x)) ?? v;
      pris.add(v);
      return v;
    };
    // Coéquipiers
    if (!this.mission.sansCoequipiers) {
      o.coequipiers.slice(0, 2).forEach((s, i) => {
        const a = new Agent({
          type: 'allie',
          camp: 'allie',
          style: styleSoldat(s.pays, o.armurerie.tenue, PEAUX[(i * 3 + 1) % PEAUX.length], s.armeFavorite.startsWith('sn') ? 'sniper' : s.armeFavorite.startsWith('mt') ? 'lourde' : 'fusil', s.id === 'zara', lookCoequipier(s.id, i)),
          nom: `${s.grade} ${s.nom}`,
          vie: 70 + s.stats.vie * 6,
          // derrière le joueur, un de chaque côté
          pos: { x: depart.x + Math.sin(yaw) * 1.8 + Math.cos(yaw) * (i ? -1.6 : 1.6), y: depart.y, z: depart.z + Math.cos(yaw) * 1.8 - Math.sin(yaw) * (i ? -1.6 : 1.6) },
          yaw,
          degats: 24,
          precision: 0.3 + s.stats.precision * 0.03,
          cadence: 6,
          index: i,
        });
        this.ajouterAgent(a);
      });
    }
    this.competencePrete = 6;
    this.mission.demarrer(this);
    if (o.commandant === 'traore')
      this.radioFile.unshift({ qui: 'Cne Traoré', texte: 'Ici le capitaine Traoré. Avancez groupés, protégez la population et ne tirez que sur une menace sûre. Bonne mission.', duree: 6 });
    this.placerObjetsMonde(depart);
    this.redimensionner();
    window.addEventListener('resize', this.redimensionner);
    document.addEventListener('visibilitychange', this.surVisibilite);
    if (this.decor.reglage.vent > 0) demarrerVent(this.decor.reglage.vent);
    if (o.debug) (window as unknown as { __aesMoteur?: Moteur }).__aesMoteur = this;
  }

  // ---------------- cycle de vie ----------------

  demarrer() {
    this.dernier = performance.now();
    const boucle = (t: number) => {
      this.raf = requestAnimationFrame(boucle);
      const dt = Math.min(0.05, (t - this.dernier) / 1000);
      this.dernier = t;
      if (this.o.graphismes === 'bas') {
        this.accumulateur += dt;
        if (this.accumulateur < 1 / 31) return;
        this.iteration(Math.min(0.05, this.accumulateur));
        this.accumulateur = 0;
      } else this.iteration(dt);
    };
    this.raf = requestAnimationFrame(boucle);
  }

  /** Dessine une image sans faire avancer le jeu (aperçu derrière l'intro). */
  apercu() {
    this.rendre();
  }

  /** Accélération du temps (outils de test uniquement). */
  vitesseDebug = 1;

  private iteration(dt: number) {
    if (!this.enPause && !this.fige) for (let k = 0; k < this.vitesseDebug; k++) this.miseAJour(dt);
    this.rendre();
    this.mesurer(dt);
  }

  pause() {
    if (this.enPause || this.finEnvoyee) return;
    this.enPause = true;
    if (this.moto) reglerMoto(0);
    this.controles.relacher();
    if (document.pointerLockElement) document.exitPointerLock?.();
    this.o.surPause();
  }
  reprendre() {
    this.enPause = false;
    this.dernier = performance.now();
  }
  get pause_() {
    return this.enPause;
  }
  reglerSensibilite(s: number) {
    this.o.sensibilite = s;
  }

  lierHUD(e: ElementsHUD) {
    this.elements = e;
  }

  detruire() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.redimensionner);
    document.removeEventListener('visibilitychange', this.surVisibilite);
    this.o.canvas.removeEventListener('webglcontextlost', this.surPerteContexte);
    this.controles.detruire();
    arreterVent();
    arreterMoto();
    this.scene.traverse((o) => {
      if (o instanceof Mesh && o.geometry && !o.geometry.userData.partage && o.geometry.attributes.position?.count > 5000) o.geometry.dispose();
    });
    this.decor.liberer();
    this.renderer.dispose();
    const w = window as unknown as { __aesMoteur?: Moteur };
    if (w.__aesMoteur === this) delete w.__aesMoteur;
  }

  private surVisibilite = () => {
    if (document.visibilityState === 'hidden') this.pause();
  };
  private surPerteContexte = (e: Event) => {
    e.preventDefault();
    this.pause();
    this.o.surErreur?.('Le téléphone a interrompu l’affichage 3D. Quittez puis relancez la mission.');
  };

  private redimensionner = () => {
    const w = this.o.canvas.clientWidth || window.innerWidth;
    const h = this.o.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.cameraArme.aspect = w / h;
    this.cameraArme.updateProjectionMatrix();
  };

  private mesurer(dt: number) {
    this.mesureImages++;
    this.mesureTemps += dt;
    if (this.mesureTemps < 2) return;
    this.ips = Math.round(this.mesureImages / this.mesureTemps);
    // résolution adaptative pour tenir au moins 30 images/s
    if (this.ips < 28 && this.ratioPixels > 0.5) this.ratioPixels = Math.max(0.5, this.ratioPixels * 0.85);
    else if (this.ips > 52 && this.ratioPixels < this.ratioMax) this.ratioPixels = Math.min(this.ratioMax, this.ratioPixels * 1.1);
    if (Math.abs(this.renderer.getPixelRatio() - this.ratioPixels) > 0.01) {
      this.renderer.setPixelRatio(this.ratioPixels);
      this.redimensionner();
    }
    this.mesureImages = 0;
    this.mesureTemps = 0;
  }

  // ---------------- API pour les missions ----------------

  ajouterAgent(a: Agent) {
    this.agents.push(a);
    this.scene.add(a.modele.racine);
    if (this.o.graphismes !== 'bas') a.modele.racine.traverse((o) => (o.castShadow = true));
    return a;
  }

  private corrompusAnnonces = false;
  ajouterEnnemi(type: 'fantassin' | 'chef' | 'poseur' | 'corrompu', pos: Point3, opts: { zone?: { x: number; z: number; r: number }; sentinelle?: boolean; yaw?: number; alerte?: boolean } = {}) {
    // environ un fantassin sur cinq est un soldat corrompu passé à l'ennemi
    if (type === 'fantassin' && !this.mission.entrainement && Math.random() < 0.2) type = 'corrompu';
    if (type === 'corrompu' && !this.corrompusAnnonces) {
      this.corrompusAnnonces = true;
      this.radio('QG', 'Attention : des soldats corrompus combattent avec l’ennemi. Treillis sans drapeau, brassard rouge. Ce ne sont pas des nôtres.', undefined, 5.5);
    }
    const u = UNITES.find((x) => x.id === `fdo-${type}`)!;
    const d = this.difficulte;
    const a = new Agent({
      type,
      camp: 'ennemi',
      style: styleEnnemi(type, Math.random),
      nom: u.nom,
      vie: u.vie * d.vieEnnemis,
      pos,
      yaw: opts.yaw ?? Math.random() * Math.PI * 2,
      peutSeRendre: type !== 'chef',
      contournement: u.comportements.includes('contournement'),
      boss: !!u.boss,
      degats: type === 'chef' ? 10 : type === 'corrompu' ? 8 : 7,
      precision: d.precisionEnnemis * (type === 'corrompu' ? 1.15 : 1),
      cadence: 5.5,
      zone: opts.zone,
      sentinelle: opts.sentinelle,
    });
    if (opts.alerte) {
      a.alerte = true;
      a.derniereVue.copy(this.joueur.pos);
      a.tempsVue = this.temps - 3;
    }
    return this.ajouterAgent(a);
  }

  ajouterCivil(pos: Point3, opts: { zone?: { x: number; z: number; r: number }; refuges?: Point3[] } = {}) {
    return this.ajouterAgent(new Agent({ type: 'civil', camp: 'civil', style: styleCivil(Math.random), nom: 'Civil', vie: 60, pos, zone: opts.zone, refuges: opts.refuges }));
  }

  ajouterOtage(pos: Point3, sortie: Point3, yaw = 0) {
    const a = this.ajouterAgent(new Agent({ type: 'otage', camp: 'civil', style: styleCivil(Math.random), nom: 'Civil retenu', vie: 60, pos, sortie, yaw }));
    this.ajouterInteraction({
      pos: a.pos,
      rayon: 2,
      libelle: 'Libérer',
      actif: () => a.vivant && a.estRetenu,
      action: () => {
        a.liberer();
        this.radio('Civil', 'Merci ! Barka !', 'Mooré : « Barka ! » (Merci !)');
      },
    });
    return a;
  }

  ajouterPickup(trajet: Point3[]) {
    const p = new Pickup(trajet, 600 * this.difficulte.vieEnnemis, this.difficulte.precisionEnnemis * 0.8, 7);
    this.pickups.push(p);
    this.scene.add(p.groupe);
    if (this.o.graphismes !== 'bas') p.groupe.traverse((o) => (o.castShadow = true));
    p.surArret = () => {
      const c = Math.abs(Math.cos(p.yaw));
      const lx = c > 0.7 ? 1.0 : 2.6;
      const lz = c > 0.7 ? 2.6 : 1.0;
      this.monde.ajouterBoite({ x0: p.pos.x - lx, y0: 0, z0: p.pos.z - lz, x1: p.pos.x + lx, y1: 1.5, z1: p.pos.z + lz, genre: 'couvert', actif: true });
    };
    return p;
  }

  ajouterInteraction(i: Interaction) {
    this.interactions.push(i);
    return i;
  }

  ajouterObjet(o: Object3D) {
    this.scene.add(o);
    return o;
  }
  retirerObjet(o: Object3D) {
    this.scene.remove(o);
  }

  objectif(texte: string, detail = '') {
    const nouveau = texte !== this.objectifTexte;
    this.objectifTexte = texte;
    this.objectifDetail = detail;
    if (nouveau && this.temps > 1) sonObjectif();
  }
  detailObjectif(detail: string) {
    this.objectifDetail = detail;
  }
  marqueur(p: Point3 | null) {
    this.marqueurPos = p ? new Vector3(p.x, p.y, p.z) : null;
  }

  radio(qui: string, texte: string, langue?: string, duree = 4.5) {
    if (qui === 'QG' && this.o.commandant === 'traore') qui = 'Cne Traoré';
    this.radioFile.push({ qui, texte, langue, duree });
  }

  /** Message bref au centre de l'écran (ramassage, coffre…). */
  notifier(texte: string, duree = 2.2) {
    this.notificationTexte = texte;
    this.notificationFin = this.temps + duree;
  }

  quete(id: string, reussie: boolean) {
    if (reussie) {
      if (!this.quetesEchouees.has(id)) this.quetesReussies.add(id);
    } else {
      this.quetesReussies.delete(id);
      this.quetesEchouees.add(id);
    }
  }

  terminer(succes: boolean, raison: string, delai = 2.5) {
    if (this.fin) return;
    this.fin = { succes, raison };
    arreterMoto();
    this.finDans = delai;
    this.controles.relacher();
    if (succes) sonObjectif();
  }

  ennemisVivants(filtre?: (a: Agent) => boolean) {
    return this.agents.filter((a) => a.camp === 'ennemi' && a.vivant && !a.rendu && (!filtre || filtre(a)));
  }

  joueurDans(x0: number, z0: number, x1: number, z1: number, yMin = -1, yMax = 99) {
    const p = this.joueur.pos;
    return p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1 && p.y >= yMin && p.y <= yMax;
  }

  bruit(pos: Point3, rayon: number) {
    this.bruits.push({ x: pos.x, y: pos.y, z: pos.z, rayon, t: this.temps });
  }

  /** Hisse le drapeau du pays libéré sur un mât. */
  hisserDrapeau(pos: Point3, hauteur = 6, avecMat = true) {
    if (avecMat) {
      const mat = new Mesh(new SphereGeometry(1, 6, 4), new MeshBasicMaterial({ color: 0xcccccc }));
      mat.scale.set(0.06, hauteur / 2, 0.06);
      mat.position.set(pos.x, pos.y + hauteur / 2, pos.z);
      this.scene.add(mat);
    }
    const d = creerDrapeau(this.mission.pays);
    d.position.set(pos.x + 0.06, pos.y + 1, pos.z);
    this.scene.add(d);
    this.drapeaux.push({ groupe: d, t: 0, hauteur: pos.y + hauteur - 1.25 });
  }

  animer(objet: Object3D, maj: (dt: number) => boolean) {
    this.scene.add(objet);
    this.animes.push({ objet, maj });
  }

  // ---------------- événements ----------------

  private surEvenement(e: EvenementAgent) {
    if (e.type === 'mort') {
      if (e.agent.camp === 'ennemi') {
        this.stats.eliminations++;
        if (e.source.joueur) this.toucheJusqua = this.temps + 0.25;
        if (!this.mission.entrainement) this.lacherButin(e.agent);
      }
      if (e.agent.camp === 'civil' && e.source.joueur) this.faute('Un civil a été tué.');
    }
    if (e.type === 'touche' && e.source.joueur) {
      if (e.agent.camp === 'civil') this.faute(e.agent.type === 'otage' ? 'Un civil retenu a été touché.' : 'Un civil a été touché.');
    }
    if (e.type === 'reddition') {
      this.stats.captures++;
      this.radio('Ennemi', 'Je me rends ! Ne tirez pas !', undefined, 3);
    }
    if (e.type === 'renforts') {
      this.radio('QG', 'Le chef de zone appelle des renforts ! Restez à couvert.');
      this.mission.surEvenement?.(this, e);
      return;
    }
    if (e.type === 'otage-sauve') this.stats.civilsSauves++;
    if (e.type === 'a-terre') this.radio(e.agent.nom, 'Je suis touché ! Je suis à terre !', undefined, 3);
    if (e.type === 'parle') this.radio(e.agent.nom, e.texte, undefined, 3);
    this.mission.surEvenement?.(this, e);
  }

  private faute(raison: string) {
    if (this.mission.entrainement) return;
    this.stats.fautes++;
    this.radio('QG', `Faute : ${raison} (${this.stats.fautes}/${this.difficulte.fautesMax})`, undefined, 3.5);
    vibrer([80, 60, 80]);
    if (this.stats.fautes >= this.difficulte.fautesMax) this.terminer(false, 'Trop de fautes : la population doit être protégée.');
  }

  /** Outils de test : le joueur ne perd pas de vie. */
  invincibleDebug = false;

  private subirJoueur(d: number, s: SourceDegats) {
    if (this.fin || !this.joueur.vivant || this.invincibleDebug) return;
    let k = this.difficulte.degatsRecus;
    if (this.chargeJusqua > this.temps) k *= 0.7;
    if (s.joueur) k *= 0.6;
    if (this.mission.entrainement) k *= 0.5;
    this.joueur.vie -= d * k;
    this.dernierDegat = this.temps;
    const dx = s.pos.x - this.joueur.pos.x;
    const dz = s.pos.z - this.joueur.pos.z;
    this.directionDegats = Math.atan2(-dx, -dz) - this.joueur.yaw;
    const el = this.elements.degats;
    if (el) {
      el.style.opacity = String(Math.min(0.85, 0.35 + (1 - this.joueur.vie / this.joueur.vieMax) * 0.5));
    }
    const dir = this.elements.direction;
    if (dir) {
      dir.style.transform = `translate(-50%, -50%) rotate(${-this.directionDegats}rad)`;
      dir.style.opacity = '1';
    }
    sonDegats();
    vibrer(35);
    if (this.joueur.vie <= 0) {
      this.joueur.vie = 0;
      this.joueur.vivant = false;
      this.terminer(false, 'Vous êtes tombé au combat. Vos coéquipiers vous évacuent.');
    }
  }

  private spatial(pos: Vector3) {
    const dx = pos.x - this.joueur.pos.x;
    const dz = pos.z - this.joueur.pos.z;
    const d = Math.hypot(dx, dz);
    const droite = Math.cos(this.joueur.yaw) * dx - Math.sin(this.joueur.yaw) * dz;
    return { pan: d > 0.5 ? droite / d : 0, distance: d };
  }

  // ---------------- mise à jour ----------------

  private miseAJour(dt: number) {
    this.temps += dt;
    this.monde.temps = this.temps;
    this.ctx.temps = this.temps;
    this.ctx.ralenti = this.ralentiJusqua > this.temps ? 0.45 : 1;
    const e = this.controles.lire();
    this.entreesClavier = e.clavier;
    if (e.pause) {
      this.pause();
      return;
    }
    const dtMonde = dt * this.ctx.ralenti;
    if (!this.fin) this.majJoueur(dt, e);
    reglerObservateur(this.camera.position);
    for (const a of this.agents) a.mettreAJour(dt, this.ctx);
    for (const p of this.pickups) p.mettreAJour(dt, this.ctx);
    this.majProjectiles(dtMonde);
    this.effets.mettreAJour(dt);
    for (let i = this.bruits.length - 1; i >= 0; i--) if (this.temps - this.bruits[i].t > 1.2) this.bruits.splice(i, 1);
    if (!this.fin) this.mission.mettreAJour(this, dt);
    this.majDrapeaux(dt);
    for (let i = this.animes.length - 1; i >= 0; i--) if (!this.animes[i].maj(dt)) this.animes.splice(i, 1);
    this.majObjetsMonde(dt);
    if (e.soutien && !this.fin) this.appelerSoutien(e.soutien);
    // santé qui remonte à l'abri
    if (this.joueur.vivant && this.temps - this.dernierDegat > this.difficulte.delaiSoin) {
      this.joueur.vie = Math.min(this.joueur.vieMax, this.joueur.vie + (8 + this.o.soldat.stats.endurance * 1.4) * dt);
    }
    const el = this.elements.degats;
    if (el && this.temps - this.dernierDegat > 0.3) el.style.opacity = String(Math.max(0, Number(el.style.opacity || 0) - dt * 0.8));
    const dir = this.elements.direction;
    if (dir && this.temps - this.dernierDegat > 0.8) dir.style.opacity = String(Math.max(0, Number(dir.style.opacity || 0) - dt * 2));
    // radio
    if (this.radioCourante && this.temps > this.radioCourante.fin) this.radioCourante = null;
    if (!this.radioCourante && this.radioFile.length) {
      const r = this.radioFile.shift()!;
      this.radioCourante = { ...r, fin: this.temps + r.duree };
      sonRadio();
    }
    // marques des ennemis révélés
    for (const a of this.agents) {
      const visible = a.camp === 'ennemi' && a.vivant && !a.rendu && a.revele > this.temps;
      let s = this.marques.get(a);
      if (visible && !s) {
        s = new Sprite(this.materiauMarque);
        s.scale.setScalar(0.5);
        s.renderOrder = 10;
        this.marques.set(a, s);
        this.scene.add(s);
      }
      if (s) {
        s.visible = visible;
        if (visible) s.position.set(a.pos.x, a.pos.y + 2.3, a.pos.z);
      }
    }
    for (const p of this.pickups) {
      let s = this.marques.get(p);
      const visible = p.vivant && p.revele > this.temps;
      if (visible && !s) {
        s = new Sprite(this.materiauMarque);
        s.scale.setScalar(0.8);
        s.renderOrder = 10;
        this.marques.set(p, s);
        this.scene.add(s);
      }
      if (s) {
        s.visible = visible;
        if (visible) s.position.set(p.pos.x, 3.2, p.pos.z);
      }
    }
    if (this.drone) {
      if (this.revelationJusqua < this.temps) {
        this.scene.remove(this.drone);
        this.drone = null;
      } else {
        const t = this.temps * 0.8;
        this.drone.position.set(this.joueur.pos.x + Math.cos(t) * 6, this.joueur.pos.y + 9, this.joueur.pos.z + Math.sin(t) * 6);
        this.drone.rotation.y += dt * 6;
      }
    }
    // fin de mission
    if (this.fin && !this.finEnvoyee) {
      this.finDans -= dt;
      if (this.finDans <= 0) {
        this.finEnvoyee = true;
        this.controles.relacher();
        if (document.pointerLockElement) document.exitPointerLock?.();
        this.o.surFin(this.resultat());
      }
    }
    this.emettreHUD();
  }

  resultat(): ResultatCombat {
    return {
      succes: !!this.fin?.succes,
      raison: this.fin?.raison ?? '',
      duree: Math.round(this.temps),
      parSecondes: this.mission.parSecondes,
      ...this.stats,
      quetes: [...this.quetesReussies],
      quetesEchouees: [...this.quetesEchouees],
      butin: { coffres: [...this.butin] },
    };
  }

  private get arme() {
    return this.armes[this.iArme];
  }

  private majJoueur(dt: number, e: Entrees) {
    const j = this.joueur;
    if (!j.vivant) return;
    if (this.moto) {
      this.majConduite(dt, e);
      if (e.ordre) this.donnerOrdre(e.ordre);
      this.majInteractions(e);
      return;
    }
    const a = this.arme;
    // regard (avec aide à la visée sur écran tactile)
    const fovK = this.camera.fov / 72;
    const k = 0.0034 * fovK * (e.clavier ? 1 : this.aideVisee);
    j.yaw -= e.regardX * k;
    j.pitch = Math.max(-1.45, Math.min(1.45, j.pitch - e.regardY * k));
    // accroupi
    if (e.accroupir) {
      if (j.accroupi) {
        if (this.monde.libre(j.pos.x, j.pos.y, j.pos.z, 0.3, 1.8)) j.accroupi = false;
      } else j.accroupi = true;
    }
    // visée
    const voulueVisee = e.visee && this.rechargeFin === 0 && this.changementFin <= this.temps;
    this.visee = voulueVisee;
    // déplacement
    const st = this.o.soldat.stats;
    let v = 3.3 + st.vitesse * 0.16;
    if (j.accroupi) v *= 0.5;
    if (this.visee) v *= 0.6;
    const sprint = e.sprint && !this.visee && !e.tir && !j.accroupi;
    if (sprint) v *= 1.35;
    const fx = -Math.sin(j.yaw);
    const fz = -Math.cos(j.yaw);
    const rx = Math.cos(j.yaw);
    const rz = -Math.sin(j.yaw);
    const cx = (rx * e.deplX + fx * e.deplY) * v;
    const cz = (rz * e.deplX + fz * e.deplY) * v;
    const acc = Math.min(1, dt * 12);
    j.vel.x += (cx - j.vel.x) * acc;
    j.vel.z += (cz - j.vel.z) * acc;
    const p = { x: j.pos.x + j.vel.x * dt, z: j.pos.z + j.vel.z * dt };
    const hc = j.accroupi ? 1.2 : 1.78;
    this.monde.collision(p, 0.34, j.pos.y + 0.4, j.pos.y + hc);
    const sol = this.monde.hauteurSol(p.x, p.z, j.pos.y + 0.55);
    j.pos.x = p.x;
    j.pos.z = p.z;
    if (sol < j.pos.y - 0.02) {
      j.vy -= 22 * dt;
      j.pos.y = Math.max(sol, j.pos.y + j.vy * dt);
      if (j.pos.y === sol) j.vy = 0;
    } else {
      j.pos.y = sol;
      j.vy = 0;
    }
    j.vitesse = Math.hypot(j.vel.x, j.vel.z);
    j.hauteurYeux += ((j.accroupi ? 1.08 : 1.62) - j.hauteurYeux) * Math.min(1, dt * 10);
    if (j.vitesse > 0.6) {
      this.bob += dt * j.vitesse * 2.1;
      sonPas(j.vitesse);
    }
    // changement d'arme
    if (e.changerArme && this.rechargeFin === 0) {
      this.armes[this.iArme].vue.groupe.visible = false;
      this.iArme = (this.iArme + 1) % this.armes.length;
      this.armes[this.iArme].vue.groupe.visible = true;
      this.changementFin = this.temps + 0.45;
    }
    // rechargement
    const barrage = this.barrageJusqua > this.temps;
    // rechargement : bouton, ou automatique dès que le chargeur est vide
    const videAuto = a.chargeur === 0 && this.temps >= this.prochainTir && this.changementFin <= this.temps;
    if ((e.recharger || videAuto) && this.rechargeFin === 0 && a.chargeur < a.def.chargeur && a.reserve > 0 && !barrage) {
      this.rechargeFin = this.temps + a.def.rechargement;
      this.rechargeDebut = this.temps;
      this.compteurs.rechargements++;
      sonRechargement();
    }
    if (this.rechargeFin > 0 && this.temps >= this.rechargeFin) {
      const n = Math.min(a.def.chargeur - a.chargeur, a.reserve);
      a.chargeur += n;
      a.reserve -= n;
      this.rechargeFin = 0;
    }
    // tir
    this.bloom = Math.max(0, this.bloom - dt * 5);
    if (e.tir && this.rechargeFin === 0 && this.changementFin <= this.temps) {
      if (a.chargeur <= 0 && !barrage) {
        if (this.temps > this.vide) {
          this.vide = this.temps + 0.35;
          sonVide();
        }
      } else if (this.temps >= this.prochainTir) this.tirer(a, j, barrage);
    }
    // grenade
    if (e.grenade && this.grenades > 0) this.lancerGrenade();
    // compétence
    if (e.competence) this.activerCompetence();
    // ordres
    if (e.ordre) this.donnerOrdre(e.ordre);
    this.majInteractions(e);
    // aide à la visée
    this.aideVisee = 1;
    if (!e.clavier) {
      const o = j.yeux(tmp);
      const dir = tmp2.set(0, 0, -1).applyEuler(this.camera.rotation);
      for (const ag of this.agents) {
        if (ag.camp !== 'ennemi' || !ag.ciblable) continue;
        const c = ag.centre(tmp3).sub(o);
        const d = c.length();
        if (d > 70) continue;
        const ang = Math.acos(Math.max(-1, Math.min(1, c.dot(dir) / d)));
        if (ang < Math.max(0.035, 0.6 / d)) {
          this.aideVisee = 0.55;
          break;
        }
      }
    }
  }

  /** Interaction la plus proche (à moto : seulement « Descendre »). */
  private majInteractions(e: Entrees) {
    const j = this.joueur;
    let best: Interaction | null = null;
    let bd = Infinity;
    for (const i of this.interactions) {
      if (this.moto && i !== this.interactionDescendre) continue;
      if (!i.actif()) continue;
      const d = i.pos.distanceTo(tmp.set(j.pos.x, j.pos.y + 0.8, j.pos.z));
      if (d < i.rayon && d < bd) {
        best = i;
        bd = d;
      }
    }
    this.interactionCourante = best;
    if (e.interagir && best) best.action();
  }

  private tirer(a: ArmeEnMain, j: JoueurCombat, barrage: boolean) {
    const def = a.def;
    this.prochainTir = this.temps + 1 / def.cadence;
    if (!barrage) a.chargeur--;
    this.stats.tirs++;
    const origine = j.yeux(new Vector3());
    let disp = this.visee ? def.dispersionVisee : def.dispersion;
    disp *= 1.25 - this.o.soldat.stats.precision * 0.05;
    if (j.accroupi) disp *= 0.8;
    if (j.vitesse > 1) disp *= 1.35;
    if (this.ralentiJusqua > this.temps && this.visee) disp *= 0.2;
    disp += this.bloom * (this.visee ? 0.3 : 1);
    this.bloom = Math.min(3.5, this.bloom + (def.categorie === 'mitrailleuse' ? 0.25 : 0.45));
    const avant = new Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    if (def.categorie === 'lance-roquettes') {
      this.lancerRoquette(origine, avant);
    } else {
      let touche = false;
      let tete = false;
      for (let i = 0; i < def.plombs; i++) {
        const d = this.disperser(avant, disp);
        const r = this.tirRayon(origine, d, def, i === 0);
        if (r.touche) touche = true;
        if (r.tete) tete = true;
      }
      if (touche) {
        this.stats.touches++;
        this.toucheJusqua = Math.max(this.toucheJusqua, this.temps + 0.12);
        sonToucheEnnemi(tete);
      }
    }
    // recul
    const rk = (this.visee ? 0.6 : 1) * (j.accroupi ? 0.7 : 1);
    j.pitch = Math.min(1.45, j.pitch + def.recul * rk);
    j.yaw += (Math.random() - 0.5) * def.recul * 0.5 * rk;
    this.dernierTirVisuel = this.temps;
    a.vue.flamme.visible = true;
    a.vue.flamme.rotation.z = Math.random() * Math.PI;
    this.eclairBouche.position.copy(origine).addScaledVector(avant, 1);
    this.eclairBouche.intensity = 6;
    const silencieux = def.bruit < 20;
    sonTir(def.categorie, {}, silencieux);
    this.bruit(j.pos, def.bruit);
    if (def.categorie === 'fusil-pompe' || def.categorie === 'sniper' || def.categorie === 'lance-roquettes') vibrer(25);
  }

  private disperser(dir: Vector3, degres: number): Vector3 {
    if (degres <= 0) return dir.clone();
    const r = ((degres * Math.PI) / 180) * Math.sqrt(Math.random());
    const a = Math.random() * Math.PI * 2;
    const haut = Math.abs(dir.y) > 0.95 ? new Vector3(1, 0, 0) : HAUT;
    const droite = new Vector3().crossVectors(dir, haut).normalize();
    const dessus = new Vector3().crossVectors(droite, dir).normalize();
    return dir
      .clone()
      .addScaledVector(droite, Math.cos(a) * Math.tan(r))
      .addScaledVector(dessus, Math.sin(a) * Math.tan(r))
      .normalize();
  }

  /** Tir instantané : murs, personnages, véhicules, cibles. */
  private tirRayon(o: Vector3, d: Vector3, def: ArmeCombat, traceur: boolean): { touche: boolean; tete: boolean } {
    const max = 400;
    const mur = this.monde.rayon(o.x, o.y, o.z, d.x, d.y, d.z, max);
    let tBest = mur ? mur.t : max;
    let quoi: { agent?: Agent; tete?: boolean; pickup?: Pickup; tireur?: boolean; cible?: CibleEntrainement } = {};
    for (const a of this.agents) {
      if (!a.vivant || a.parti) continue;
      const t = this.rayonAgent(o, d, a, tBest);
      if (t && t.t < tBest) {
        tBest = t.t;
        quoi = { agent: a, tete: t.tete };
      }
    }
    for (const p of this.pickups) {
      if (p.tireurVivant) {
        for (const tete of [true, false]) {
          const c = p.positionTireur(tmp3, tete);
          const t = rayonSphere(o, d, c, tete ? 0.16 : 0.3);
          if (t !== null && t < tBest) {
            tBest = t;
            quoi = { pickup: p, tireur: true, tete };
          }
        }
      }
      if (!p.vivant && !p.arrete) continue;
      const t = p.testerRayon(o, d, tBest);
      if (t !== null && t < tBest) {
        tBest = t;
        quoi = { pickup: p };
      }
    }
    for (const c of this.ciblesEntrainement) {
      if (c.touchee) continue;
      const centre = tmp3.set(c.pos.x, c.pos.y + c.hauteur, c.pos.z);
      const t = rayonSphere(o, d, centre, c.rayon);
      if (t !== null && t < tBest) {
        tBest = t;
        quoi = { cible: c };
      }
    }
    const point = o.clone().addScaledVector(d, tBest);
    if (traceur && this.temps - this.dernierTirVisuel > 0.05) {
      const bouche = this.boucheMonde();
      this.effets.traceur(bouche, point);
    }
    let touche = false;
    let tete = false;
    const source: SourceDegats = { pos: this.joueur.pos, camp: 'allie', joueur: true };
    if (quoi.agent) {
      const a = quoi.agent;
      if (a.camp === 'allie') return { touche: false, tete: false };
      let deg = degatsADistance(def, tBest) * (quoi.tete ? def.multiplicateurTete : 1);
      if (this.chargeJusqua > this.temps) deg *= 1.3;
      if (a.camp === 'ennemi' && a.rendu) {
        this.faute('Un ennemi qui se rendait a été touché.');
      } else if (a.camp === 'ennemi') {
        touche = true;
        tete = !!quoi.tete;
      }
      a.subir(deg, { ...source, tete: quoi.tete }, this.ctx);
      this.effets.impact(point, 0x9a8a70, 0.12);
    } else if (quoi.pickup) {
      const p = quoi.pickup;
      if (quoi.tireur) {
        p.tuerTireur();
        this.stats.eliminations++;
        touche = true;
        tete = !!quoi.tete;
        this.radio('QG', 'Tireur du pick-up neutralisé !', undefined, 2.5);
      } else if (p.vivant) {
        p.subir(degatsADistance(def, tBest), source);
        touche = true;
        this.effets.impact(point, 0xffd070, 0.1);
        if (!p.vivant) this.explosionVehicule(p);
      }
    } else if (quoi.cible) {
      if (this.visee) this.compteurs.viseeTouche++;
      quoi.cible.touchee = true;
      quoi.cible.surTouche();
      touche = true;
    } else if (mur) {
      this.effets.impact(point);
      if (Math.random() < 0.3) sonImpact(this.spatial(point));
    }
    return { touche, tete };
  }

  private rayonAgent(o: Vector3, d: Vector3, a: Agent, max: number): { t: number; tete: boolean } | null {
    // rejet rapide
    const cx = a.pos.x - o.x;
    const cz = a.pos.z - o.z;
    const proj = cx * d.x + cz * d.z;
    if (proj < 0 || proj > max + 2) return null;
    const lat = Math.hypot(cx - d.x * proj, cz - d.z * proj);
    if (lat > 1.2) return null;
    const bas = a.hauteurCorps() < 1;
    const h = a.hauteurCorps();
    const teteY = a.pos.y + h - 0.17;
    const tt = bas ? null : rayonSphere(o, d, tmp3.set(a.pos.x, teteY, a.pos.z), 0.16);
    const tb = rayonBoite(o, d, a.pos.x - 0.27, a.pos.y + 0.02, a.pos.z - 0.27, a.pos.x + 0.27, a.pos.y + h - 0.32, a.pos.z + 0.27, bas ? 0.9 : 0.27);
    if (tt !== null && (tb === null || tt < tb)) return { t: tt, tete: true };
    if (tb !== null) return { t: tb, tete: false };
    return null;
  }

  private boucheMonde(): Vector3 {
    const v = this.arme.vue.bouche.clone();
    this.arme.vue.groupe.localToWorld(v);
    // repère de l'arme → repère caméra du monde
    v.applyMatrix4(this.cameraArme.matrixWorldInverse);
    return v.applyMatrix4(this.camera.matrixWorld);
  }

  private lancerRoquette(o: Vector3, d: Vector3) {
    const mesh = new Mesh(new SphereGeometry(0.09, 6, 4), new MeshBasicMaterial({ color: 0x3a3a30 }));
    mesh.scale.set(1, 1, 3);
    const pos = o.clone().addScaledVector(d, 0.8);
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.projectiles.push({ type: 'roquette', pos, vel: d.clone().multiplyScalar(48), fusee: 6, mesh, joueur: true, traine: 0 });
  }

  private lancerGrenade() {
    this.grenades--;
    this.compteurs.grenades++;
    const j = this.joueur;
    const dir = new Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    const pos = j.yeux(new Vector3()).addScaledVector(dir, 0.5);
    const vel = dir.clone().multiplyScalar(14).add(new Vector3(0, 3.5, 0)).add(j.vel);
    const couleur = this.typeGrenade === 'gr-frag' ? 0x3d4a2a : this.typeGrenade === 'gr-fumee' ? 0x8a8a80 : 0x2a3a5a;
    const mesh = new Mesh(new SphereGeometry(0.08, 6, 4), new MeshBasicMaterial({ color: couleur }));
    mesh.position.copy(pos);
    this.scene.add(mesh);
    this.projectiles.push({ type: this.typeGrenade, pos, vel, fusee: GRENADES_COMBAT[this.typeGrenade].fusee, mesh, joueur: true, traine: 0 });
    sonLancer();
  }

  private majProjectiles(dt: number) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.fusee -= dt;
      if (p.type === 'roquette') {
        p.vel.y -= 1.5 * dt;
        const pas = p.vel.length() * dt;
        const d = p.vel.clone().normalize();
        const hit = this.monde.rayon(p.pos.x, p.pos.y, p.pos.z, d.x, d.y, d.z, pas);
        let tHit = hit ? hit.t : Infinity;
        for (const a of this.agents) {
          if (!a.vivant || a.camp === 'allie' || a.parti) continue;
          const t = this.rayonAgent(p.pos, d, a, pas);
          if (t && t.t < tHit) tHit = t.t;
        }
        for (const v of this.pickups) {
          const t = v.testerRayon(p.pos, d, pas);
          if (t !== null && t < tHit) tHit = t;
        }
        p.traine -= dt;
        if (p.traine <= 0) {
          p.traine = 0.03;
          this.effets.impact(p.pos, 0xb0a898, 0.25);
        }
        if (tHit <= pas || p.fusee <= 0) {
          p.pos.addScaledVector(d, Math.min(tHit, pas));
          this.exploser(p.pos, 260, 5.5, true);
          this.retirerProjectile(i);
          continue;
        }
        p.pos.addScaledVector(d, pas);
        p.mesh.position.copy(p.pos);
        p.mesh.lookAt(p.pos.clone().add(d));
        continue;
      }
      p.vel.y -= 9.8 * dt;
      const pas = p.vel.length() * dt;
      if (pas > 1e-4) {
        const d = p.vel.clone().normalize();
        const hit = this.monde.rayon(p.pos.x, p.pos.y, p.pos.z, d.x, d.y, d.z, pas + 0.08);
        if (hit) {
          p.pos.addScaledVector(d, Math.max(0, hit.t - 0.08));
          const n = new Vector3(hit.nx, hit.ny, hit.nz);
          p.vel.reflect(n).multiplyScalar(0.42);
          if (hit.ny > 0.7 && p.vel.length() < 1) p.vel.set(0, 0, 0);
        } else p.pos.addScaledVector(d, pas);
      }
      if (p.pos.y < 0.08) {
        p.pos.y = 0.08;
        p.vel.y = Math.abs(p.vel.y) * 0.35;
        p.vel.x *= 0.6;
        p.vel.z *= 0.6;
      }
      p.mesh.position.copy(p.pos);
      if (p.fusee <= 0) {
        if (p.type === 'gr-frag') this.exploser(p.pos, GRENADES_COMBAT['gr-frag'].degats, GRENADES_COMBAT['gr-frag'].rayon, p.joueur);
        else if (p.type === 'gr-fumee') {
          this.monde.fumees.push({ x: p.pos.x, y: p.pos.y + 1, z: p.pos.z, r: 5, fin: this.temps + 12 });
          this.effets.fumee(p.pos, 6, 12);
          this.bruit(p.pos, 15);
        } else this.eclairAssourdissant(p.pos);
        this.retirerProjectile(i);
      }
    }
  }

  private retirerProjectile(i: number) {
    const p = this.projectiles[i];
    this.scene.remove(p.mesh);
    p.mesh.geometry.dispose();
    this.projectiles.splice(i, 1);
  }

  /** Explosion : dégâts de zone (bloqués par les murs), son, secousse. */
  exploser(pos: Vector3, degats: number, rayon: number, joueur: boolean) {
    this.effets.explosion(pos, rayon);
    sonExplosion(this.spatial(pos));
    this.bruit(pos, 70);
    const dj = pos.distanceTo(this.joueur.pos);
    this.secousse = Math.max(this.secousse, Math.max(0, 1 - dj / 25));
    if (dj < 15) vibrer(dj < 6 ? 120 : 50);
    const centre = tmp.copy(pos).add(new Vector3(0, 0.4, 0));
    const source: SourceDegats = { pos: pos.clone(), camp: joueur ? 'allie' : 'ennemi', joueur, explosion: true };
    for (const a of [...this.agents]) {
      if (!a.vivant || a.parti) continue;
      if (joueur && a.camp === 'allie') continue;
      const c = a.centre(tmp2);
      const d = c.distanceTo(centre);
      if (d > rayon || !this.monde.visible(centre, c, false)) continue;
      const deg = degatsExplosion(degats, rayon, d);
      if (joueur && a.camp === 'ennemi' && a.rendu) this.faute('Un ennemi qui se rendait a été touché.');
      a.subir(deg, source, this.ctx);
    }
    for (const p of this.pickups) {
      if (!p.vivant) continue;
      const d = p.centre(tmp2).distanceTo(centre);
      if (d < rayon + 2.5) {
        p.subir(degatsExplosion(degats * 1.1, rayon + 2.5, d), source);
        if (p.tireurVivant && d < rayon) p.tuerTireur();
        if (!p.vivant) this.explosionVehicule(p);
      }
    }
    for (const c of this.ciblesEntrainement) {
      if (c.touchee) continue;
      if (c.pos.distanceTo(pos) < rayon) {
        c.touchee = true;
        c.surTouche();
      }
    }
    if (dj < rayon && this.monde.visible(centre, this.joueur.centre(tmp2), false)) this.subirJoueur(degatsExplosion(degats, rayon, dj) * 0.6, source);
    for (const c of this.ciblesExtra) {
      if (!c.vivant) continue;
      const d = c.centre(tmp2).distanceTo(centre);
      if (d < rayon + 3) c.subir(degatsExplosion(degats, rayon + 3, d), source);
    }
    this.mission.surExplosion?.(this, pos, rayon);
  }

  private explosionVehicule(p: Pickup) {
    this.stats.eliminations++;
    const c = p.centre(new Vector3());
    this.effets.explosion(c, 7);
    sonExplosion(this.spatial(c));
    this.radio('QG', 'Pick-up armé détruit !', undefined, 2.5);
  }

  private eclairAssourdissant(pos: Vector3) {
    this.effets.flash(pos);
    sonExplosion(this.spatial(pos));
    this.bruit(pos, 40);
    for (const a of this.agents) {
      if (a.camp !== 'ennemi' || !a.vivant) continue;
      if (a.pos.distanceTo(pos) < 9 && this.monde.visible(tmp.copy(pos).setY(pos.y + 0.5), a.yeux(tmp2), false)) a.etourdi = this.temps + 5;
    }
    const d = pos.distanceTo(this.joueur.pos);
    if (d < 12 && this.monde.visible(tmp.copy(pos).setY(pos.y + 0.5), this.joueur.yeux(tmp2), false)) {
      const dir = new Vector3(0, 0, -1).applyEuler(this.camera.rotation);
      const vers = pos.clone().sub(this.joueur.yeux(tmp2)).normalize();
      const face = Math.max(0, dir.dot(vers));
      this.effets.eclairEcran(Math.min(1, (1 - d / 12) * (0.4 + face)));
    }
  }

  private activerCompetence() {
    if (this.temps < this.competencePrete) return;
    const s = this.o.soldat;
    const t = this.temps;
    let message = '';
    switch (s.id) {
      case 'zongo':
        this.chargeJusqua = this.competenceFin = t + 8;
        message = "Charge d'assaut : dégâts et résistance +30 %.";
        break;
      case 'sawadogo':
        this.revelationJusqua = this.competenceFin = t + 10;
        for (const a of this.agents) if (a.camp === 'ennemi' && a.pos.distanceTo(this.joueur.pos) < 60) a.revele = t + 10;
        for (const p of this.pickups) if (p.pos.distanceTo(this.joueur.pos) < 60) p.revele = t + 10;
        message = 'Œil de faucon : ennemis proches repérés.';
        break;
      case 'ouedraogo':
        this.revelationJusqua = this.competenceFin = t + 12;
        for (const a of this.agents) if (a.camp === 'ennemi' && a.pos.distanceTo(this.joueur.pos) < 110) a.revele = t + 12;
        for (const p of this.pickups) p.revele = t + 12;
        this.drone = creerDrone();
        this.scene.add(this.drone);
        message = 'Drone en vol : ennemis marqués.';
        break;
      case 'diallo':
        this.ralentiJusqua = this.competenceFin = t + 6;
        message = 'Souffle retenu : le temps ralentit.';
        break;
      case 'maiga':
        this.barrageJusqua = this.competenceFin = t + 8;
        message = 'Tir de barrage : munitions illimitées.';
        break;
      case 'zara':
        this.competenceFin = t + 1;
        this.joueur.vie = Math.min(this.joueur.vieMax, this.joueur.vie + 50);
        for (const a of this.agents) if (a.camp === 'allie') a.relever(50);
        message = "Soins de combat : toute l'escouade +50.";
        break;
    }
    this.competencePrete = t + s.competence.rechargeSecondes;
    this.compteurs.competences++;
    sonCompetence();
    this.radio(`${s.grade} ${s.nom}`, message, undefined, 3);
  }

  donnerOrdre(o: Ordre) {
    this.ordreActuel = o;
    this.compteurs[o]++;
    const allies = this.agents.filter((a) => a.camp === 'allie' && a.vivant);
    if (!allies.length) return;
    for (const a of allies) {
      a.ordre = o;
      if (o === 'tenir') a.pointTenir.copy(a.pos);
    }
    const parleur = allies[Math.floor(Math.random() * allies.length)];
    const idSoldat = this.o.coequipiers[allies.indexOf(parleur)]?.pays;
    if (o === 'suivre') this.radio(parleur.nom, 'Bien reçu, on vous suit.', undefined, 2.5);
    if (o === 'tenir') this.radio(parleur.nom, 'Compris, on tient la position.', undefined, 2.5);
    if (o === 'attaquer') {
      if (idSoldat === 'mali') this.radio(parleur.nom, 'An ka taa !', 'Bambara : « Allons-y ! »', 2.5);
      else if (idSoldat === 'niger') this.radio(parleur.nom, 'Mu tafi !', 'Haoussa : « Allons-y ! »', 2.5);
      else this.radio(parleur.nom, 'On avance ! À l’assaut !', undefined, 2.5);
    }
  }

  private majDrapeaux(dt: number) {
    for (const d of this.drapeaux) {
      if (d.groupe.position.y < d.hauteur) d.groupe.position.y = Math.min(d.hauteur, d.groupe.position.y + dt * 1.6);
      d.t += dt;
      d.groupe.rotation.y = Math.sin(d.t * 2) * 0.15;
    }
  }

  // ---------------- rendu ----------------

  private rendre() {
    const j = this.joueur;
    const bobY = Math.sin(this.bob * 2) * 0.035 * Math.min(1, j.vitesse / 3);
    const bobX = Math.cos(this.bob) * 0.025 * Math.min(1, j.vitesse / 3);
    this.camera.position.set(j.pos.x, j.pos.y + j.hauteurYeux + bobY, j.pos.z);
    if (this.secousse > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.secousse * 0.15;
      this.camera.position.y += (Math.random() - 0.5) * this.secousse * 0.15;
      this.secousse = Math.max(0, this.secousse - 0.05);
    }
    this.camera.rotation.set(j.pitch, j.yaw, 0);
    if (this.moto && j.vivant) {
      this.moto.yeux(this.camera.position);
      this.camera.rotation.z = this.moto.inclinaison * 0.55;
    }
    if (!j.vivant) {
      this.camera.position.y = j.pos.y + 0.4;
      this.camera.rotation.z = 0.6;
    }
    // champ de vision
    const def = this.arme.def;
    const lunette = this.visee && def.fovVisee < 25;
    const fov = this.visee ? def.fovVisee : this.controles.e.sprint ? 78 : 72;
    if (Math.abs(this.camera.fov - fov) > 0.1) {
      this.camera.fov += (fov - this.camera.fov) * 0.25;
      this.camera.updateProjectionMatrix();
    }
    this.camera.updateMatrixWorld();
    this.decor.suivre(this.camera.position, 1 / 60);
    // rides des marigots
    RIDES.decalage.set(this.temps * 0.012, this.temps * 0.007);
    if (this.lampe) {
      this.lampe.position.copy(this.camera.position);
      this.lampe.target.position.copy(this.camera.position).add(new Vector3(0, 0, -10).applyEuler(this.camera.rotation));
    }
    // arme à la première personne
    const g = this.arme.vue.groupe;
    const recul = Math.max(0, 1 - (this.temps - this.dernierTirVisuel) * 12);
    const pistolet = this.arme.def.categorie === 'pistolet';
    const base = this.visee ? new Vector3(0, -0.062, -0.3) : new Vector3(0.15, -0.15, -0.42);
    if (pistolet) base.copy(this.visee ? new Vector3(0, -0.045, -0.3) : new Vector3(0.13, -0.12, -0.3));
    g.position.lerp(base.add(new Vector3(this.visee ? 0 : bobX, this.visee ? 0 : bobY * 0.6, recul * 0.05)), 0.35);
    let rotX = recul * 0.06;
    if (this.rechargeFin > 0) {
      const k = (this.temps - this.rechargeDebut) / Math.max(0.1, this.rechargeFin - this.rechargeDebut);
      rotX -= Math.sin(Math.min(1, k) * Math.PI) * 0.7;
    }
    if (this.changementFin > this.temps) g.position.y -= (this.changementFin - this.temps) * 0.8;
    g.rotation.x += (rotX - g.rotation.x) * 0.4;
    this.groupeArme.visible = !lunette && j.vivant && !this.moto;
    this.arme.vue.flamme.visible = this.temps - this.dernierTirVisuel < 0.05;
    this.eclairBouche.intensity = this.arme.vue.flamme.visible ? 5 : 0;
    // rendu de la scène puis de l'arme (jamais coupée par les murs)
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    this.renderer.clearDepth();
    this.renderer.render(this.sceneArme, this.cameraArme);
    this.majHUDDirect(lunette);
  }

  private majHUDDirect(lunette: boolean) {
    const el = this.elements;
    if (el.reticule) {
      const disp = (this.visee ? this.arme.def.dispersionVisee : this.arme.def.dispersion) + this.bloom;
      const px = Math.max(4, Math.min(60, disp * 9 * (72 / this.camera.fov)));
      el.reticule.style.setProperty('--ecart', `${px}px`);
      el.reticule.style.opacity = lunette ? '0' : '1';
    }
    if (el.touche) el.touche.style.opacity = this.toucheJusqua > this.temps ? '1' : '0';
    if (el.eclair) el.eclair.style.opacity = String(this.effets.lireEclair());
    if (el.marqueur) {
      if (!this.marqueurPos || this.fin) el.marqueur.style.display = 'none';
      else {
        const p = this.marqueurPos.clone().project(this.camera);
        const derriere = p.z > 1;
        let x = p.x;
        let y = p.y;
        if (derriere) {
          x = -x;
          y = -1;
        }
        x = Math.max(-0.92, Math.min(0.92, x));
        y = Math.max(-0.85, Math.min(0.8, y));
        el.marqueur.style.display = 'block';
        el.marqueur.style.transform = `translate(${((x + 1) / 2) * 100}vw, ${((1 - y) / 2) * 100}vh) translate(-50%, -50%)`;
        if (el.marqueurTexte && this.temps > this.prochaineCarte - 0.05) el.marqueurTexte.textContent = `${Math.round(this.marqueurPos.distanceTo(this.joueur.pos))} m`;
      }
    }
  }

  private emettreHUD() {
    if (this.temps < this.prochainHUD) return;
    this.prochainHUD = this.temps + 0.1;
    const a = this.arme;
    const s = this.o.soldat;
    const pret = this.temps >= this.competencePrete ? 1 : 1 - (this.competencePrete - this.temps) / s.competence.rechargeSecondes;
    const autre = this.armes[(this.iArme + 1) % this.armes.length];
    this.o.surHUD({
      vie: Math.ceil(this.joueur.vie),
      vieMax: this.joueur.vieMax,
      arme: a.def.nom,
      categorie: a.def.categorie,
      chargeur: a.chargeur,
      reserve: a.reserve,
      recharge: this.rechargeFin > 0 ? (this.temps - this.rechargeDebut) / (this.rechargeFin - this.rechargeDebut) : null,
      infini: this.barrageJusqua > this.temps,
      armeSecondaire: autre.def.nom,
      grenades: this.grenades,
      grenadeNom: GRENADES.find((g) => g.id === this.typeGrenade)?.nom ?? 'Grenade',
      competence: { nom: s.competence.nom, pret: Math.max(0, Math.min(1, pret)), actif: this.competenceFin > this.temps },
      objectif: this.objectifTexte,
      detail: this.objectifDetail,
      temps: this.temps,
      interaction: this.interactionCourante?.libelle ?? null,
      equipe: this.agents.filter((x) => x.camp === 'allie').map((x) => ({ nom: x.nom, vie: x.vie / x.vieMax, aTerre: x.aTerre })),
      ordre: this.ordreActuel,
      barre: this.barre,
      visee: this.visee,
      lunette: this.visee && a.def.fovVisee < 25,
      radio: this.radioCourante ? { qui: this.radioCourante.qui, texte: this.radioCourante.texte, langue: this.radioCourante.langue } : null,
      fautes: this.stats.fautes,
      fautesMax: this.difficulte.fautesMax,
      accroupi: this.joueur.accroupi,
      clavier: this.entreesClavier,
      fin: this.fin,
      ips: this.ips,
      ralenti: this.ralentiJusqua > this.temps,
      alerteMunitions: this.barrageJusqua > this.temps || this.moto ? null : a.chargeur === 0 && a.reserve === 0 ? 'plus' : a.chargeur === 0 ? 'recharger' : a.chargeur <= Math.max(1, Math.floor(a.def.chargeur * 0.25)) && this.rechargeFin === 0 ? 'faible' : null,
      soutiens: SOUTIENS.map((x) => ({ id: x.id, nom: x.nom, pret: Math.max(0, Math.min(1, 1 - (this.soutienPret[x.id] - this.temps) / x.recharge)), restant: Math.max(0, Math.ceil(this.soutienPret[x.id] - this.temps)) })),
      moto: this.moto ? { kmh: this.moto.kmh } : null,
      notification: this.notificationFin > this.temps ? this.notificationTexte : null,
      coffres: { ouverts: this.coffres.filter((c) => c.c.ouvert).length, total: this.coffres.length },
    });
    if (this.temps >= this.prochaineCarte) {
      this.prochaineCarte = this.temps + 0.12;
      this.dessinerCarte();
    }
  }

  private dessinerCarte() {
    const c = this.elements.minicarte;
    if (!c) return;
    const x = c.getContext('2d');
    if (!x) return;
    const taille = c.width;
    const j = this.joueur;
    const echelle = taille / 70;
    x.clearRect(0, 0, taille, taille);
    x.save();
    x.beginPath();
    x.arc(taille / 2, taille / 2, taille / 2 - 1, 0, Math.PI * 2);
    x.clip();
    x.fillStyle = 'rgba(15,20,24,0.72)';
    x.fillRect(0, 0, taille, taille);
    x.translate(taille / 2, taille / 2);
    x.rotate(j.yaw);
    x.scale(echelle, echelle);
    x.translate(-j.pos.x, -j.pos.z);
    const r = 40;
    for (const b of this.monde.boitesDans(j.pos.x - r, j.pos.z - r, j.pos.x + r, j.pos.z + r)) {
      if (b.y1 < j.pos.y + 0.5 || b.y0 > j.pos.y + 1.9) continue;
      x.fillStyle = b.genre === 'couvert' ? 'rgba(181,150,110,0.7)' : 'rgba(205,195,175,0.85)';
      x.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
    }
    const point = (px: number, pz: number, couleur: string, rayon: number) => {
      x.fillStyle = couleur;
      x.beginPath();
      x.arc(px, pz, rayon / echelle, 0, Math.PI * 2);
      x.fill();
    };
    for (const a of this.agents) {
      if (!a.vivant || a.parti) continue;
      if (Math.abs(a.pos.y - j.pos.y) > 2.5) continue;
      if (a.camp === 'allie') point(a.pos.x, a.pos.z, a.aTerre ? '#e8892f' : '#4caf6a', 3.5);
      else if (a.camp === 'civil') point(a.pos.x, a.pos.z, a.type === 'otage' ? '#ffffff' : '#9fb4c8', 2.6);
      else if (a.rendu) point(a.pos.x, a.pos.z, '#e2a63b', 3);
      else if (a.revele > this.temps || a.repere > this.temps) point(a.pos.x, a.pos.z, '#d9483b', 3.5);
    }
    for (const p of this.pickups) if (p.vivant && (p.revele > this.temps || p.repere > this.temps)) point(p.pos.x, p.pos.z, '#d9483b', 5);
    const carre = (px: number, pz: number, couleur: string, cote: number) => {
      x.fillStyle = couleur;
      x.fillRect(px - cote / echelle / 2, pz - cote / echelle / 2, cote / echelle, cote / echelle);
    };
    for (const m of this.caissesMunitions) carre(m.x, m.z, '#7fc45a', 6);
    for (const l of this.largages) if (!l.pris) carre(l.pos.x, l.pos.z, '#7fc45a', 7);
    for (const c of this.coffres) if (!c.c.ouvert && c.pos.distanceTo(j.pos) < 45) carre(c.pos.x, c.pos.z, c.c.rarete === 'or' ? '#ffc93a' : c.c.rarete === 'argent' ? '#d7dde3' : '#c8844c', 6);
    for (const m of this.motos) if (m !== this.moto) point(m.pos.x, m.pos.z, '#4aa8ff', 3);
    if (this.marqueurPos) point(this.marqueurPos.x, this.marqueurPos.z, '#f0b54a', 4);
    x.restore();
    // le joueur (flèche au centre)
    x.fillStyle = '#f0b54a';
    x.beginPath();
    x.moveTo(taille / 2, taille / 2 - 7);
    x.lineTo(taille / 2 + 5, taille / 2 + 5);
    x.lineTo(taille / 2, taille / 2 + 2);
    x.lineTo(taille / 2 - 5, taille / 2 + 5);
    x.closePath();
    x.fill();
    x.strokeStyle = 'rgba(226,166,59,0.8)';
    x.lineWidth = 2;
    x.beginPath();
    x.arc(taille / 2, taille / 2, taille / 2 - 1, 0, Math.PI * 2);
    x.stroke();
  }


  // ---------------- objets du monde ----------------

  /** Points de navigation au sol, à ciel ouvert, assez dégagés. */
  private pointsDegages(filtre: (x: number, z: number) => boolean, rayon = 0.7): Vector3[] {
    const res: Vector3[] = [];
    for (const n of this.monde.noeuds) {
      if (n.y > 0.4 || !filtre(n.x, n.z)) continue;
      if (!this.monde.libre(n.x, n.y, n.z, rayon, 1.2)) continue;
      if (this.monde.rayon(n.x, n.y + 0.5, n.z, 0, 1, 0, 40)) continue; // sous un toit
      res.push(new Vector3(n.x, n.y, n.z));
    }
    return res;
  }

  private tirerPoints(points: Vector3[], n: number, ecart: number, deja: Vector3[] = []): Vector3[] {
    const pris: Vector3[] = [];
    const melange = [...points].sort(() => Math.random() - 0.5);
    for (const p of melange) {
      if (pris.length >= n) break;
      if ([...pris, ...deja].some((q) => Math.hypot(q.x - p.x, q.z - p.z) < ecart)) continue;
      pris.push(p);
    }
    return pris;
  }

  /** Un ou deux véhicules de l'armée (blindé, pick-up 6 roues) garés dans un espace dégagé près du départ. */
  private placerBlindes(depart: Point3, ombres: boolean) {
    const types: ModeleVehicule[] = ['blinde', 'blinde_camo', 'pickup6'].sort(() => Math.random() - 0.5) as ModeleVehicule[];
    const points = this.pointsDegages((x, z) => {
      const d = Math.hypot(x - depart.x, z - depart.z);
      return d > 9 && d < 30;
    }, 4.4);
    const pris = this.tirerPoints(points, 2, 12);
    for (const [i, p] of pris.entries()) {
      const nom = types[i];
      const g = creerVehiculeReel(nom, ombres);
      if (!g) return;
      const dim = ENCOMBREMENT[nom];
      // aligné sur les rues (nord-sud ou est-ouest), nez tourné vers le départ, léger désordre
      const versDepart = Math.atan2(-(depart.x - p.x), -(depart.z - p.z));
      const yaw = Math.round(versDepart / (Math.PI / 2)) * (Math.PI / 2);
      g.position.copy(p);
      g.rotation.y = yaw + (Math.random() - 0.5) * 0.12;
      this.scene.add(g);
      const travers = Math.abs(Math.sin(yaw)) > 0.5;
      const lx = (travers ? dim.L : dim.l) / 2;
      const lz = (travers ? dim.l : dim.L) / 2;
      this.monde.ajouterBoite({ x0: p.x - lx, y0: p.y, z0: p.z - lz, x1: p.x + lx, y1: p.y + dim.h, z1: p.z + lz, genre: 'mur', actif: true });
    }
  }

  /** Coffres surprise, caisses de munitions, motos garées et animaux domestiques. */
  private placerObjetsMonde(depart: Point3) {
    const g = this.o.graphismes;
    const ombres = g !== 'bas';
    const loinDepart = (d: number) => (x: number, z: number) => Math.hypot(x - depart.x, z - depart.z) >= d;
    // caisses de munitions : une près du départ, une ou deux plus loin
    const pres = this.pointsDegages((x, z) => {
      const d = Math.hypot(x - depart.x, z - depart.z);
      return d > 3.5 && d < 11;
    }, 0.9);
    const loin = this.pointsDegages(loinDepart(30), 0.9);
    const caisses = [...this.tirerPoints(pres, 1, 5), ...this.tirerPoints(loin, this.mission.entrainement ? 0 : 2, 40)];
    for (const p of caisses) {
      const m = creerCaisseMunitions();
      m.position.copy(p);
      m.rotation.y = Math.random() * Math.PI;
      if (ombres) m.traverse((o) => (o.castShadow = true));
      this.scene.add(m);
      this.monde.ajouterBoite({ x0: p.x - 0.55, y0: p.y, z0: p.z - 0.55, x1: p.x + 0.55, y1: p.y + 0.8, z1: p.z + 0.55, genre: 'couvert', actif: true });
      this.caissesMunitions.push(p);
      this.ajouterInteraction({
        pos: new Vector3(p.x, p.y + 0.6, p.z),
        rayon: 2.1,
        libelle: 'Munitions',
        actif: () => this.armes.some((a) => a.reserve < a.def.reserve || a.chargeur < a.def.chargeur) || this.grenades < 3,
        action: () => {
          for (const a of this.armes) {
            a.reserve = Math.max(a.reserve, a.def.reserve);
            if (a !== this.arme || this.rechargeFin === 0) {
              const n = Math.min(a.def.chargeur - a.chargeur, a.reserve);
              a.chargeur += n;
              a.reserve -= n;
              a.reserve = Math.max(a.reserve, a.def.reserve);
            }
          }
          this.grenades = Math.max(this.grenades, 3);
          sonRamasser();
          this.notifier('Munitions et grenades rechargées');
        },
      });
    }
    // coffres surprise (pas à l'entraînement)
    if (!this.mission.entrainement) {
      const n = 2 + (Math.random() < 0.5 ? 1 : 0);
      for (const p of this.tirerPoints(this.pointsDegages(loinDepart(22), 0.6), n, 28, caisses)) {
        const c = new Coffre(tirerRarete(Math.random));
        c.groupe.position.copy(p);
        c.groupe.rotation.y = Math.random() * Math.PI * 2;
        if (ombres) c.groupe.traverse((o) => (o.castShadow = o instanceof Mesh && !(o.material instanceof MeshBasicMaterial)));
        this.scene.add(c.groupe);
        this.coffres.push({ c, pos: p });
        this.ajouterInteraction({
          pos: new Vector3(p.x, p.y + 0.5, p.z),
          rayon: 1.9,
          libelle: `Ouvrir le coffre (${c.nom})`,
          actif: () => !c.ouvert,
          action: () => {
            c.ouvrir();
            sonCoffre(c.rarete);
            vibrer(40);
            this.butin.push(contenuCoffre(c.rarete, Math.random));
            this.notifier(`Coffre ${c.nom} récupéré : contenu révélé au bilan`, 3);
          },
        });
      }
    }
    // blindés et pick-up de l'armée garés près du départ (couvert, décor réaliste)
    if (!this.mission.entrainement) this.placerBlindes(depart, ombres);
    // motos garées : la première est une moto militaire, les autres des 125 des villes ou des motos de police
    const places = [...this.constructeur.placesMotos].slice(0, 1).concat([...this.constructeur.placesMotos].slice(1).sort(() => Math.random() - 0.5).slice(0, 3));
    for (const [i, p] of places.entries()) {
      const y = this.monde.hauteurSol(p.x, p.z, 0.5);
      if (!this.monde.libre(p.x, y, p.z, 0.5, 1)) continue;
      const modele: ModeleVehicule = i === 0 ? 'moto_militaire' : Math.random() < 0.3 ? 'moto_police' : 'moto_civile';
      const m = new Moto(p.x, y, p.z, p.yaw, ombres, modele);
      m.garer(this.monde);
      this.scene.add(m.groupe);
      this.motos.push(m);
      this.ajouterInteraction({
        pos: m.pos,
        rayon: 1.9,
        libelle: 'Monter sur la moto',
        actif: () => !this.moto && !m.pilotee && Math.abs(m.vitesse) < 0.5,
        action: () => this.monter(m),
      });
    }
    this.interactionDescendre = this.ajouterInteraction({
      pos: this.joueur.pos,
      rayon: 3,
      libelle: 'Descendre de la moto',
      actif: () => !!this.moto,
      action: () => this.descendre(),
    });
    // animaux des cours et des terrains vagues
    let reste: number = MAX_ANIMAUX[g];
    for (const z of [...this.constructeur.zonesAnimaux].sort(() => Math.random() - 0.5)) {
      for (const espece of z.especes) {
        if (reste <= 0) break;
        for (let k = 0; k < 6; k++) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * z.r;
          const x = z.x + Math.cos(a) * r;
          const zz = z.z + Math.sin(a) * r;
          if (!this.monde.libre(x, 0, zz, 0.35, 0.9)) continue;
          const an = new Animal(espece, x, zz, z, ombres && g === 'eleve');
          this.scene.add(an.groupe);
          this.animaux.push(an);
          reste--;
          break;
        }
      }
    }
  }

  private majObjetsMonde(dt: number) {
    const j = this.joueur;
    if (this.moto && !j.vivant) arreterMoto();
    for (const c of this.coffres) c.c.maj(dt);
    // chargeurs ramassés en passant dessus
    for (const ch of this.chargeursSol) {
      if (!ch.vivant || this.moto) continue;
      if (Math.hypot(ch.pos.x - j.pos.x, ch.pos.z - j.pos.z) < 1.3 && Math.abs(ch.pos.y - j.pos.y) < 1.2) {
        if (!this.armes.some((a) => a.reserve < a.def.reserve * 2)) continue;
        ch.vivant = false;
        this.scene.remove(ch.groupe);
        let total = 0;
        for (const a of this.armes) {
          const n = Math.min(a.def.chargeur, Math.max(0, a.def.reserve * 2 - a.reserve));
          a.reserve += n;
          total += n;
        }
        sonRamasser();
        this.notifier(`+${total} munitions`);
      }
    }
    // largages
    for (const l of this.largages) l.caisse.maj(dt);
    // motos (celle qu'on conduit est gérée avec le joueur)
    for (const m of this.motos) if (m !== this.moto && (Math.abs(m.vitesse) > 0.01 || m.pilotee)) {
      m.maj(dt, null, this.monde);
      if (Math.abs(m.vitesse) <= 0.01) {
        m.pilotee = false;
        m.garer(this.monde);
      }
    }
    // animaux
    if (this.animaux.length) {
      const crier = (espece: Parameters<typeof sonAnimal>[0], pos: Vector3) => {
        if (this.temps < this.prochainCriAnimal) return;
        this.prochainCriAnimal = this.temps + 1.5;
        sonAnimal(espece, this.spatial(pos));
      };
      for (const a of this.animaux) a.maj(dt, this.temps, this.monde, this.bruits, j.pos, this.camera.position, crier);
    }
  }

  /** Un ennemi tombé lâche son arme (à ramasser) et parfois des chargeurs. */
  private lacherButin(agent: Agent) {
    const type = agent.style.arme;
    if (type === 'aucune' || agent.style.mitrailleur) return;
    const id = type === 'pistolet' ? 'pa-sahel' : type === 'lourde' ? 'mt-tonnerre' : type === 'sniper' ? 'sn-faucon' : 'fa-harmattan';
    const def = armeCombat(id, [], 0);
    agent.modele.lacherArme?.();
    const a = Math.random() * Math.PI * 2;
    const pos = new Vector3(agent.pos.x + Math.cos(a) * 0.6, agent.pos.y, agent.pos.z + Math.sin(a) * 0.6);
    pos.y = this.monde.hauteurSol(pos.x, pos.z, agent.pos.y + 0.5);
    this.deposerArme(pos, id, Math.round(def.chargeur * (0.35 + Math.random() * 0.65)), def.chargeur * (1 + Math.floor(Math.random() * 2)), type === 'lourde' ? 1.12 : 1);
    if (Math.random() < 0.6) {
      const g = creerChargeurs();
      const b = a + 2;
      g.position.set(agent.pos.x + Math.cos(b) * 0.7, pos.y, agent.pos.z + Math.sin(b) * 0.7);
      g.rotation.y = Math.random() * 6;
      this.scene.add(g);
      this.chargeursSol.push({ groupe: g, pos: g.position, vivant: true });
      if (this.chargeursSol.length > 12) {
        const v = this.chargeursSol.shift()!;
        this.scene.remove(v.groupe);
      }
    }
  }

  private deposerArme(pos: Vector3, id: string, chargeur: number, reserve: number, echelle = 1, arme?: ArmeEnMain) {
    const def = arme?.def ?? armeCombat(id, [], 0);
    const groupe = modeleArmeSol(def.categorie === 'pistolet' ? 'pistolet' : 'fusil') ?? creerArmeSimple();
    groupe.scale.setScalar(echelle);
    groupe.position.set(pos.x, pos.y + 0.05, pos.z);
    groupe.rotation.y = Math.random() * Math.PI * 2;
    this.scene.add(groupe);
    const sol: ArmeAuSol = {
      groupe,
      pos: groupe.position,
      id,
      chargeur,
      reserve,
      arme,
      vivant: true,
      interaction: null as unknown as Interaction,
    };
    const court = def.nom.replace(/ «.*»/, '').replace(/ \+\d$/, '');
    const armes = this.armes;
    sol.interaction = this.ajouterInteraction({
      pos: new Vector3(pos.x, pos.y + 0.3, pos.z),
      rayon: 1.6,
      // même modèle que l'une de ses armes : on ne prend que les balles
      get libelle() {
        return !arme && armes.some((x) => x.def.id === id) ? `Prendre les munitions (${court})` : `Prendre : ${court}`;
      },
      actif: () => sol.vivant && !this.moto,
      action: () => this.prendreArme(sol),
    });
    this.armesSol.push(sol);
    // pas plus de 8 armes au sol
    const vivantes = this.armesSol.filter((x) => x.vivant);
    if (vivantes.length > 8) this.retirerArmeSol(vivantes[0]);
  }

  private retirerArmeSol(sol: ArmeAuSol) {
    sol.vivant = false;
    this.scene.remove(sol.groupe);
    const i = this.interactions.indexOf(sol.interaction);
    if (i >= 0) this.interactions.splice(i, 1);
    this.armesSol = this.armesSol.filter((x) => x.vivant);
  }

  /** Ramasse une arme : même modèle → on prend ses balles ; sinon on l'échange contre la sienne. */
  private prendreArme(sol: ArmeAuSol) {
    if (!sol.vivant) return;
    const meme = this.armes.find((x) => x.def.id === sol.id);
    if (meme && !sol.arme) {
      const n = sol.chargeur + sol.reserve;
      meme.reserve += n;
      this.retirerArmeSol(sol);
      sonRamasser();
      this.notifier(`+${n} munitions (${meme.def.nom.replace(/ «.*»/, '')})`);
      return;
    }
    const nouvelle: ArmeEnMain = sol.arme ?? (() => {
      const def = armeCombat(sol.id, [], 0);
      const vue = creerVueArme(def.categorie, this.manches, this.peau);
      return { def, chargeur: sol.chargeur, reserve: sol.reserve, vue };
    })();
    const emplacement = nouvelle.def.categorie === 'pistolet' ? 1 : 0;
    const ancienne = this.armes[emplacement];
    this.retirerArmeSol(sol);
    // on pose son ancienne arme à ses pieds (elle reste ramassable)
    this.groupeArme.remove(ancienne.vue.groupe);
    const j = this.joueur;
    this.deposerArme(new Vector3(j.pos.x - Math.sin(j.yaw) * 0.8, j.pos.y, j.pos.z - Math.cos(j.yaw) * 0.8), ancienne.def.id, ancienne.chargeur, ancienne.reserve, 1, ancienne);
    this.armes[emplacement] = nouvelle;
    for (const a of this.armes) a.vue.groupe.visible = false;
    this.groupeArme.add(nouvelle.vue.groupe);
    this.iArme = emplacement;
    nouvelle.vue.groupe.visible = true;
    this.rechargeFin = 0;
    this.changementFin = this.temps + 0.5;
    sonRamasser();
    this.notifier(`Arme récupérée : ${nouvelle.def.nom}`);
  }

  // ---------------- moto ----------------

  private monter(m: Moto) {
    if (this.moto) return;
    this.moto = m;
    m.enfourcher();
    this.rechargeFin = 0;
    this.visee = false;
    this.controles.forcerVisee(false);
    this.joueur.accroupi = false;
    this.regardMoto = 0;
    this.joueur.yaw = m.yaw;
    demarrerMoto();
    this.notifier('Joystick : avant = gaz, arrière = frein, gauche/droite = direction', 3.5);
  }

  private descendre() {
    const m = this.moto;
    if (!m) return;
    if (Math.abs(m.vitesse) > 4) {
      this.notifier('Ralentissez pour descendre (joystick vers l’arrière)');
      return;
    }
    const c = Math.cos(m.yaw);
    const s = Math.sin(m.yaw);
    // à gauche, à droite, puis derrière la moto
    const essais = [
      [-c * 1.0, s * 1.0],
      [c * 1.0, -s * 1.0],
      [s * 1.6, c * 1.6],
    ];
    const j = this.joueur;
    for (const [dx, dz] of essais) {
      const x = m.pos.x + dx;
      const z = m.pos.z + dz;
      const y = this.monde.hauteurSol(x, z, m.pos.y + 0.6);
      if (!this.monde.libre(x, y, z)) continue;
      j.pos.set(x, y, z);
      j.vel.set(0, 0, 0);
      j.yaw = m.yaw + this.regardMoto;
      this.moto = null;
      m.vitesse = 0;
      m.pilotee = false;
      m.garer(this.monde);
      arreterMoto();
      return;
    }
    this.notifier('Pas de place pour descendre ici');
  }

  private majConduite(dt: number, e: Entrees) {
    const m = this.moto!;
    const j = this.joueur;
    const choc = m.maj(dt, { gaz: e.deplY, direction: e.deplX }, this.monde);
    if (choc > 7) {
      this.subirJoueur((choc - 7) * 5, { pos: m.pos.clone(), camp: 'ennemi', joueur: false });
      this.secousse = Math.max(this.secousse, 0.6);
      vibrer(90);
    }
    // regard libre autour du guidon, qui revient doucement vers l'avant
    const k = 0.0034 * (e.clavier ? 1 : 1.1);
    this.regardMoto = Math.max(-1.8, Math.min(1.8, this.regardMoto - e.regardX * k));
    if (Math.abs(e.regardX) < 0.5) this.regardMoto *= 1 - Math.min(1, dt * 1.2);
    j.pitch = Math.max(-1.2, Math.min(1.0, j.pitch - e.regardY * k));
    j.yaw = m.yaw + this.regardMoto;
    j.pos.copy(m.pos);
    j.vel.set(-Math.sin(m.yaw) * m.vitesse, 0, -Math.cos(m.yaw) * m.vitesse);
    j.vitesse = Math.abs(m.vitesse);
    j.vy = 0;
    reglerMoto(Math.abs(m.vitesse) / 17 + Math.max(0, e.deplY) * 0.15);
    // le moteur s'entend de loin
    if (this.temps > this.prochainBruitMoto) {
      this.prochainBruitMoto = this.temps + 0.6;
      this.bruit(m.pos, 18 + Math.abs(m.vitesse) * 1.5);
    }
  }

  // ---------------- appels de soutien ----------------

  appelerSoutien(t: TypeSoutien) {
    if (this.fin || !this.joueur.vivant) return;
    const def = SOUTIENS.find((x) => x.id === t)!;
    if (this.temps < this.soutienPret[t]) {
      this.notifier(`${def.nom} : disponible dans ${Math.ceil(this.soutienPret[t] - this.temps)} s`);
      return;
    }
    const ok = t === 'missiles' ? this.frappeMissiles() : t === 'largage' ? this.largage() : this.renforts();
    if (ok) {
      this.soutienPret[t] = this.temps + def.recharge;
      sonAppelSoutien();
    }
  }

  private frappeMissiles(): boolean {
    const o = this.camera.position;
    const dir = tmp2.set(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const hit = this.monde.rayon(o.x, o.y, o.z, dir.x, dir.y, dir.z, 180);
    if (!hit) {
      this.notifier('Visez le sol ou un bâtiment pour guider la frappe');
      return false;
    }
    const cible = new Vector3(o.x + dir.x * hit.t, o.y + dir.y * hit.t, o.z + dir.z * hit.t);
    if (hit.ny < 0.5) cible.addScaledVector(new Vector3(hit.nx, 0, hit.nz), 0.6);
    cible.y = Math.max(0, cible.y);
    if (this.monde.rayon(cible.x, cible.y + 0.3, cible.z, 0, 1, 0, 60)) {
      this.notifier('Cible à couvert : visez une zone à ciel ouvert');
      return false;
    }
    const R = 7.5;
    if (cible.distanceTo(this.joueur.pos) < 13) {
      this.notifier('Trop près de vous : visez à plus de 13 m');
      return false;
    }
    if (this.agents.some((a) => a.vivant && a.camp === 'allie' && a.pos.distanceTo(cible) < R + 3)) {
      this.radio('QG', 'Frappe refusée : vos soldats sont trop près de la cible.', undefined, 3.5);
      return false;
    }
    if (this.agents.some((a) => a.vivant && !a.parti && a.camp === 'civil' && a.pos.distanceTo(cible) < R * 2)) {
      this.radio('QG', 'Frappe refusée : des civils sont à proximité de la cible. Protégez la population.', undefined, 4);
      return false;
    }
    this.radio('QG', 'Frappe de missiles confirmée. Impact dans 4 secondes, restez à couvert !', undefined, 3.5);
    const marque = new CibleFrappe(cible, R);
    this.scene.add(marque.groupe);
    let t = 0;
    const lances: boolean[] = [false, false, false];
    const missiles: (Missile | null)[] = [null, null, null];
    let impacts = 0;
    this.animes.push({
      objet: marque.groupe,
      maj: (dt) => {
        t += dt;
        marque.maj(dt);
        for (let i = 0; i < 3; i++) {
          const depart = 2.9 + i * 0.35;
          if (!lances[i] && t >= depart) {
            lances[i] = true;
            const p = cible.clone().add(new Vector3((Math.random() - 0.5) * 5, 0, (Math.random() - 0.5) * 5));
            const m = new Missile(p, 1.1);
            missiles[i] = m;
            this.scene.add(m.groupe);
            sonSifflement(this.spatial(p));
          }
          const m = missiles[i];
          if (m && m.maj(dt)) {
            this.scene.remove(m.groupe);
            missiles[i] = null;
            impacts++;
            this.exploser(m.cible, 230, R, true);
          }
        }
        if (impacts >= 3) {
          this.scene.remove(marque.groupe);
          return false;
        }
        return true;
      },
    });
    return true;
  }

  private largage(): boolean {
    const j = this.joueur;
    const points = this.pointsDegages((x, z) => {
      const d = Math.hypot(x - j.pos.x, z - j.pos.z);
      return d > 6 && d < 18;
    }, 1);
    let p = points.sort((a, b) => a.distanceTo(j.pos) - b.distanceTo(j.pos))[Math.floor(Math.random() * Math.min(4, points.length))];
    if (!p) {
      if (this.monde.rayon(j.pos.x, j.pos.y + 1, j.pos.z, 0, 1, 0, 40)) {
        this.notifier('Sortez à découvert pour recevoir le largage');
        return false;
      }
      p = new Vector3(j.pos.x - Math.sin(j.yaw) * 3, j.pos.y, j.pos.z - Math.cos(j.yaw) * 3);
    }
    this.radio('QG', 'Avion de transport en approche. Largage de ravitaillement près de votre position.', undefined, 4);
    const avion = creerAvionCargo();
    const a = Math.random() * Math.PI * 2;
    const d = new Vector3(Math.cos(a), 0, Math.sin(a));
    const alt = 62;
    const debut = p.clone().addScaledVector(d, -260).setY(alt);
    const fin = p.clone().addScaledVector(d, 260).setY(alt + 15);
    avion.position.copy(debut);
    avion.lookAt(fin);
    avion.rotateY(Math.PI); // l'avant de l'avion est vers -z
    this.scene.add(avion);
    sonAvion(7.5);
    let t = 0;
    let lache = false;
    const duree = 520 / 72;
    this.animes.push({
      objet: avion,
      maj: (dt) => {
        t += dt;
        const k = Math.min(1, t / duree);
        avion.position.lerpVectors(debut, fin, k);
        if (!lache && k >= 0.5) {
          lache = true;
          const sol = this.monde.hauteurSol(p.x, p.z, p.y + 0.5);
          const caisse = new CaisseParachute(new Vector3(p.x, alt - 4, p.z), sol);
          this.scene.add(caisse.groupe);
          const l = { caisse, pos: new Vector3(p.x, sol, p.z), pris: false };
          this.largages.push(l);
          this.ajouterInteraction({
            pos: new Vector3(p.x, sol + 0.6, p.z),
            rayon: 2.2,
            libelle: 'Ravitaillement (soins, munitions, grenades)',
            actif: () => caisse.posee && !l.pris,
            action: () => {
              l.pris = true;
              for (const a of this.armes) {
                a.reserve = Math.max(a.reserve, Math.round(a.def.reserve * 1.5));
                const n = Math.min(a.def.chargeur - a.chargeur, a.reserve);
                a.chargeur += n;
                a.reserve -= n;
              }
              this.grenades = Math.max(this.grenades, 4);
              this.joueur.vie = this.joueur.vieMax;
              for (const al of this.agents) if (al.camp === 'allie' && al.vivant && !al.aTerre) al.vie = al.vieMax;
              sonRamasser();
              this.notifier('Ravitaillé : vie, munitions et grenades au maximum', 3);
              setTimeout(() => this.scene.remove(caisse.groupe), 600);
            },
          });
        }
        if (k >= 1) {
          this.scene.remove(avion);
          return false;
        }
        return true;
      },
    });
    return true;
  }

  private renforts(): boolean {
    const allies = this.agents.filter((a) => a.camp === 'allie' && a.vivant).length;
    if (allies >= 4) {
      this.notifier('Votre groupe est déjà au complet (4 soldats)');
      return false;
    }
    const j = this.joueur;
    let points = this.pointsDegages((x, z) => {
      const d = Math.hypot(x - j.pos.x, z - j.pos.z);
      return d > 18 && d < 40;
    }, 0.5);
    if (!points.length) points = this.pointsDegages((x, z) => Math.hypot(x - j.pos.x, z - j.pos.z) < 18, 0.5);
    if (!points.length) {
      this.notifier('Aucun accès pour les renforts ici');
      return false;
    }
    // de préférence derrière le joueur, hors de vue des ennemis
    const arriere = new Vector3(Math.sin(j.yaw), 0, Math.cos(j.yaw));
    points.sort((a, b) => b.clone().sub(j.pos).dot(arriere) - a.clone().sub(j.pos).dot(arriere));
    const p = points[0];
    const NOMS = ['Sgt Kaboré', 'Cpl Sanou', 'Sdt Ilboudo', 'Cpl Yaméogo', 'Sdt Bationo', 'Cpl Somé', 'Sdt Ouattara'];
    const pris = new Set(this.agents.map((a) => a.nom));
    const libres = NOMS.filter((n) => !pris.has(n));
    const n = Math.min(2, 4 - allies);
    for (let i = 0; i < n; i++) {
      const variante: VariantePersonnage = i === 0 ? 'soldat_h1' : 'soldat_h3';
      const a = new Agent({
        type: 'allie',
        camp: 'allie',
        style: styleSoldat('bf', this.o.armurerie.tenue, PEAUX[(i * 2 + 3) % PEAUX.length], i === 1 && Math.random() < 0.4 ? 'lourde' : 'fusil', false, variante),
        nom: libres[i] ?? `Renfort ${i + 1}`,
        vie: 110,
        pos: { x: p.x + i * 1.2, y: p.y, z: p.z + i * 0.8 },
        yaw: j.yaw,
        degats: 22,
        precision: 0.45,
        cadence: 6,
        index: allies + i,
      });
      a.ordre = this.ordreActuel;
      this.ajouterAgent(a);
    }
    this.radio('QG', 'Deux soldats de la base arrivent en renfort sur votre position.', undefined, 4);
    return true;
  }

  // ---------------- carte complète ----------------

  /** Le niveau entier, vu du dessus, avec ce qui est connu. */
  elementsCarte(): { limites: { x0: number; z0: number; x1: number; z1: number }; murs: { x0: number; z0: number; x1: number; z1: number; couvert: boolean }[]; routes: { x0: number; z0: number; x1: number; z1: number }[]; elements: ElementCarte[] } {
    const l = this.mission.limites;
    const j = this.joueur;
    const murs = this.monde
      .boitesDans(l.x0, l.z0, l.x1, l.z1)
      .filter((b) => b.y0 < 1.2 && b.y1 > 1.0 && (b.genre === 'mur' || b.genre === 'couvert'))
      .map((b) => ({ x0: b.x0, z0: b.z0, x1: b.x1, z1: b.z1, couvert: b.genre === 'couvert' }));
    const el: ElementCarte[] = [];
    if (this.marqueurPos) el.push({ type: 'objectif', x: this.marqueurPos.x, z: this.marqueurPos.z });
    for (const a of this.agents) {
      if (!a.vivant || a.parti) continue;
      if (a.camp === 'allie') el.push({ type: 'allie', x: a.pos.x, z: a.pos.z });
      else if (a.camp === 'civil') el.push({ type: a.type === 'otage' ? 'otage' : 'civil', x: a.pos.x, z: a.pos.z });
      else if (!a.rendu && (a.revele > this.temps || a.repere > this.temps)) el.push({ type: 'ennemi', x: a.pos.x, z: a.pos.z });
    }
    for (const c of this.coffres) if (!c.c.ouvert) el.push({ type: 'coffre', x: c.pos.x, z: c.pos.z, rarete: c.c.rarete });
    for (const m of this.caissesMunitions) el.push({ type: 'munitions', x: m.x, z: m.z });
    for (const ls of this.largages) if (!ls.pris) el.push({ type: 'largage', x: ls.pos.x, z: ls.pos.z });
    for (const m of this.motos) if (m !== this.moto) el.push({ type: 'moto', x: m.pos.x, z: m.pos.z, yaw: m.yaw });
    for (const a of this.armesSol) if (a.vivant) el.push({ type: 'arme', x: a.pos.x, z: a.pos.z });
    el.push({ type: 'joueur', x: j.pos.x, z: j.pos.z, yaw: j.yaw });
    return { limites: l, murs, routes: this.constructeur.routes, elements: el };
  }

  /** Arrête le temps sans ouvrir le menu pause (carte complète ouverte). */
  figer(v: boolean) {
    if (v) {
      this.controles.relacher();
      if (this.moto) reglerMoto(0);
    } else this.dernier = performance.now();
    this.fige = v;
  }
  private fige = false;

  // ---------------- outils de test (mode débogage) ----------------

  debugTeleporter(x: number, y: number, z: number) {
    this.joueur.pos.set(x, y, z);
  }
  debugEliminer(filtre?: (a: Agent) => boolean) {
    for (const a of this.agents) if (a.camp === 'ennemi' && a.vivant && (!filtre || filtre(a))) a.subir(9999, { pos: this.joueur.pos, camp: 'allie', joueur: true }, this.ctx);
    for (const p of this.pickups) if (p.vivant && !filtre) {
      p.subir(99999, { pos: this.joueur.pos, camp: 'allie', joueur: true, explosion: true });
      this.explosionVehicule(p);
    }
  }
  /** Pose un personnage immobile (revue des tenues et des allures). */
  debugPersonnage(variante: VariantePersonnage, x: number, z: number, yaw: number, tenue = this.o.armurerie.tenue, pose: PoseHumain = 'normal') {
    const style = variante.startsWith('soldat') ? styleSoldat('bf', tenue, PEAUX[0], 'fusil', false, variante) : variante === 'ennemi_corrompu' ? styleEnnemi('corrompu', Math.random) : variante.startsWith('ennemi') ? { ...styleEnnemi(variante === 'ennemi_chef' ? 'chef' : 'fantassin', Math.random), variante } : { ...styleCivil(Math.random), variante };
    const h = creerHumain(style);
    h.racine.position.set(x, this.monde.hauteurSol(x, z, 3), z);
    h.racine.rotation.y = yaw;
    for (let k = 0; k < 30; k++) h.animer(0.05, 0, false, pose, 0);
    this.scene.add(h.racine);
    return h;
  }
  debugInteragir() {
    this.interactionCourante?.action();
  }
  debugEtat() {
    return {
      temps: this.temps,
      pos: this.joueur.pos.toArray(),
      vie: this.joueur.vie,
      objectif: this.objectifTexte,
      ennemis: this.ennemisVivants().length,
      agents: this.agents.length,
      noeuds: this.monde.noeuds.length,
      couverts: this.monde.couverts.length,
      interaction: this.interactionCourante?.libelle ?? null,
      fin: this.fin,
      ips: this.ips,
      stats: this.stats,
    };
  }
  typeAgent(a: Agent): TypeAgent {
    return a.type;
  }
}

function rayonSphere(o: Vector3, d: Vector3, c: Vector3, r: number): number | null {
  const ox = o.x - c.x;
  const oy = o.y - c.y;
  const oz = o.z - c.z;
  const b = ox * d.x + oy * d.y + oz * d.z;
  const cc = ox * ox + oy * oy + oz * oz - r * r;
  const disc = b * b - cc;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  return t > 0 ? t : null;
}

function rayonBoite(o: Vector3, d: Vector3, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, _r: number): number | null {
  let tmin = 0;
  let tmax = Infinity;
  for (const [oo, dd, a, b] of [
    [o.x, d.x, x0, x1],
    [o.y, d.y, y0, y1],
    [o.z, d.z, z0, z1],
  ]) {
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
