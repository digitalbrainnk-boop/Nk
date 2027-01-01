// Moteur de combat FPS : rendu Three.js, joueur, armes, grenades,
// compétences, ordres aux coéquipiers, IA, missions et HUD.
import {
  ACESFilmicToneMapping,
  CanvasTexture,
  PCFShadowMap,
  BoxGeometry,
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
  MeshStandardMaterial,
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
import { creerVehiculeReel, vehiculeDisponible, type ModeleVehicule } from './vehiculesReels';
import { BOUCLIER, creerBouclier } from './bouclier';
import { creerArmeSol } from './armesReelles';
import type { Boite } from './monde';
import { creerVueMitrailleuseLourde, MITRAILLEUSE_LOURDE, VehiculeArme, type TypeVehiculeArme } from './vehiculeArme';
import { CaisseParachute, CibleFrappe, creerAvionCargo, creerChasseurSimple, creerPostcombustion, Missile, SOUTIENS, type TypeSoutien } from './soutiens';
import type { CoffreRamasse, RareteCoffre } from './mission';
import { DIFFICULTES, UNITES, type ReglageDifficulte } from '../../ennemis/unites';
import type { Difficulte } from '../../campagne/types';
import type { Soldat } from '../../escouade/soldats';
import type { Graphismes } from '../../comptes/sauvegarde';
import { GRENADES, TENUES as TENUES_EQUIP } from '../armes';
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
  sonChasseur,
  sonFrigo,
  sonManger,
  sonTissu,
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
  /** Véhicule armé ou poste de tir servi par le joueur. */
  vehicule: { nom: string; kmh: number; fixe: boolean; chaleur: number; surchauffe: boolean } | null;
  /** Bouclier balistique posé au sol. */
  bouclier: boolean;
  notification: string | null;
  coffres: { ouverts: number; total: number };
}

/** Ce que montre la carte complète. */
export interface ElementCarte {
  type: 'joueur' | 'allie' | 'ennemi' | 'civil' | 'otage' | 'objectif' | 'coffre' | 'munitions' | 'moto' | 'vehicule' | 'poste' | 'largage' | 'arme';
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
  /** Tenues débloquées (armoires des maisons : se changer). */
  tenuesDispo?: string[];
  /** Le joueur a changé de tenue dans une maison (gardée dans la sauvegarde). */
  surTenue?: (id: string) => void;
  /** Forme gagnée au repos à la base (0 à 100) : santé en plus, compétence prête. */
  forme?: number;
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
  /** Il faut voir l'objet (pas d'action à travers un mur : mobilier des maisons). */
  vue?: boolean;
  /** Action secondaire (mobilier) : ne passe jamais devant une action de mission à portée. */
  secondaire?: boolean;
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
  // véhicules armés (blindés, pick-up) et postes de mitrailleuse
  readonly vehiculesArmes: VehiculeArme[] = [];
  private vehicule: VehiculeArme | null = null;
  private vueLourde = creerVueMitrailleuseLourde(true);
  private vueLourdePoste = creerVueMitrailleuseLourde(false);
  private interactionDescendreVehicule: Interaction | null = null;
  private prochainKlaxon = 0;
  /** Point de départ de la mission (outils de test). */
  readonly pointDepart = new Vector3();
  // bouclier balistique déployé (un seul)
  private bouclier: { groupe: Group; boites: Boite[]; pos: Vector3 } | null = null;
  private posBouclier = new Vector3(0, -100, 0);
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
    this.pointDepart.set(depart.x, depart.y, depart.z);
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
    this.sceneArme.add(this.groupeArme, this.vueLourde.groupe, this.vueLourdePoste.groupe);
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
    // repos à la base : jusqu'à +20 % de santé, compétence prête dès le départ si la forme dépasse 80
    const forme = Math.max(0, Math.min(100, o.forme ?? 0));
    if (forme > 0) {
      const bonus = Math.round(forme / 5);
      this.joueur.vieMax = Math.round(this.joueur.vieMax * (1 + bonus / 100));
      this.joueur.vie = this.joueur.vieMax;
      if (forme >= 80) this.competencePrete = 0;
      this.notifier(`Reposé à la base : +${bonus} % de santé${forme >= 80 ? ' · compétence prête' : ''}`, 4);
    }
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
    if (this.sommeil && !this.enPause) {
      this.majSommeil();
      this.rendre();
      return;
    }
    if (!this.enPause && !this.fige) for (let k = 0; k < this.vitesseDebug; k++) this.miseAJour(dt);
    this.rendre();
    this.mesurer(dt);
  }

  pause() {
    if (this.enPause || this.finEnvoyee) return;
    this.enPause = true;
    if (this.moto || this.vehicule) reglerMoto(0);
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
    this.sommeil?.voile.remove();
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
    if (this.vehicule) k *= this.vehicule.carac.protection;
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
    if (this.vehicule) {
      this.majTourelle(dt, e);
      if (e.ordre) this.donnerOrdre(e.ordre);
      if (e.grenade && this.grenades > 0 && !this.vehicule.fixe) this.notifier('Descendez du véhicule pour lancer une grenade');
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
    // bouclier balistique : déployer devant soi, ou reprendre
    if (e.bouclier) this.basculerBouclier();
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
      if (this.vehicule && i !== this.interactionDescendreVehicule) continue;
      if (!i.actif()) continue;
      const d = i.pos.distanceTo(tmp.set(j.pos.x, j.pos.y + 0.8, j.pos.z));
      const cle = i.secondaire ? d + 100 : d;
      if (d < i.rayon && cle < bd && (!i.vue || this.monde.visible(tmp.set(j.pos.x, j.pos.y + j.hauteurYeux, j.pos.z), i.pos, false))) {
        best = i;
        bd = cle;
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
        const r = this.avecBouclierTraversable(() => this.tirRayon(origine, d, def, i === 0));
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
    const vue = this.vehicule ? this.vueTourelle : this.arme.vue;
    const v = vue.bouche.clone();
    vue.groupe.localToWorld(v);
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
    // à la tourelle, le plan proche s'éloigne pour ne pas voir l'intérieur de la tourelle du modèle
    const proche = this.vehicule && !this.vehicule.fixe && j.vivant ? 0.85 : 0.05;
    if (this.camera.near !== proche) {
      this.camera.near = proche;
      this.camera.updateProjectionMatrix();
    }
    if (this.vehicule && j.vivant) {
      const v = this.vehicule;
      v.yeux(this.camera.position);
      // vibrations du moteur et de la piste
      const k = Math.min(1, Math.abs(v.vitesse) / 8);
      this.camera.position.y += Math.sin(this.temps * 31) * 0.006 * k + Math.sin(this.temps * 7.3) * 0.012 * k;
      if (this.secousse > 0) this.camera.position.x += (Math.random() - 0.5) * this.secousse * 0.1;
    }
    if (!j.vivant) {
      this.camera.position.y = j.pos.y + 0.4;
      this.camera.rotation.z = 0.6;
    }
    // champ de vision
    const def = this.vehicule ? MITRAILLEUSE_LOURDE : this.arme.def;
    const lunette = this.visee && def.fovVisee < 25;
    const fov = this.visee ? def.fovVisee : this.controles.e.sprint && !this.vehicule ? 78 : 72;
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
    // en visée, l'œil s'aligne sur les organes de visée de l'arme
    const hausse = this.arme.vue.hausse;
    const yVisee = hausse !== undefined ? -(hausse + 0.015) : pistolet ? -0.045 : -0.062;
    const base = this.visee ? new Vector3(0, yVisee, -0.3) : new Vector3(0.15, -0.15, -0.42);
    if (pistolet) base.copy(this.visee ? new Vector3(0, yVisee, -0.3) : new Vector3(0.13, -0.12, -0.3));
    g.position.lerp(base.add(new Vector3(this.visee ? 0 : bobX, this.visee ? 0 : bobY * 0.6, recul * 0.05)), 0.35);
    let rotX = recul * 0.06;
    if (this.rechargeFin > 0) {
      const k = (this.temps - this.rechargeDebut) / Math.max(0.1, this.rechargeFin - this.rechargeDebut);
      rotX -= Math.sin(Math.min(1, k) * Math.PI) * 0.7;
    }
    if (this.changementFin > this.temps) g.position.y -= (this.changementFin - this.temps) * 0.8;
    g.rotation.x += (rotX - g.rotation.x) * 0.4;
    this.groupeArme.visible = !lunette && j.vivant && !this.moto && !this.vehicule;
    this.majVueTourelle(j.vivant);
    this.arme.vue.flamme.visible = this.temps - this.dernierTirVisuel < 0.05;
    this.eclairBouche.intensity = this.arme.vue.flamme.visible || this.vueTourelle.flamme.visible ? 5 : 0;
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
      alerteMunitions: this.barrageJusqua > this.temps || this.moto || this.vehicule ? null : a.chargeur === 0 && a.reserve === 0 ? 'plus' : a.chargeur === 0 ? 'recharger' : a.chargeur <= Math.max(1, Math.floor(a.def.chargeur * 0.25)) && this.rechargeFin === 0 ? 'faible' : null,
      soutiens: SOUTIENS.map((x) => ({ id: x.id, nom: x.nom, pret: Math.max(0, Math.min(1, 1 - (this.soutienPret[x.id] - this.temps) / x.recharge)), restant: Math.max(0, Math.ceil(this.soutienPret[x.id] - this.temps)) })),
      moto: this.moto ? { kmh: this.moto.kmh } : null,
      vehicule: this.vehicule
        ? { nom: this.vehicule.carac.nom, kmh: this.vehicule.kmh, fixe: this.vehicule.fixe, chaleur: this.vehicule.chaleur, surchauffe: this.vehicule.surchauffe(this.temps) }
        : null,
      bouclier: !!this.bouclier,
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
    for (const v of this.vehiculesArmes) if (v !== this.vehicule) carre(v.pos.x, v.pos.z, '#4aa8ff', v.fixe ? 5 : 8);
    if (this.bouclier) point(this.bouclier.pos.x, this.bouclier.pos.z, '#4aa8ff', 3);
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
  /** Blindés et pick-up armés garés près du départ, et un poste de mitrailleuse lourde. */
  private placerVehiculesArmes(depart: Point3, ombres: boolean) {
    const types = (['blinde', 'blinde_camo', 'pickup6'] as TypeVehiculeArme[])
      .filter((t) => vehiculeDisponible(t as ModeleVehicule))
      .sort(() => Math.random() - 0.5);
    const points = this.pointsDegages((x, z) => {
      const d = Math.hypot(x - depart.x, z - depart.z);
      return d > 9 && d < 30;
    }, 4.4);
    const pris = types.length ? this.tirerPoints(points, 2, 12) : [];
    for (const [i, p] of pris.entries()) {
      // aligné sur les rues (nord-sud ou est-ouest), nez tourné vers le départ, léger désordre
      const versDepart = Math.atan2(-(depart.x - p.x), -(depart.z - p.z));
      const yaw = Math.round(versDepart / (Math.PI / 2)) * (Math.PI / 2) + (Math.random() - 0.5) * 0.12;
      this.ajouterVehiculeArme(new VehiculeArme(types[i % types.length], p.x, p.y, p.z, yaw, ombres));
    }
    // poste de mitrailleuse : sacs de sable tournés vers l'extérieur du point de départ
    const loinVehicules = (x: number, z: number) => this.vehiculesArmes.every((v) => Math.hypot(v.pos.x - x, v.pos.z - z) > 6);
    const postes = this.pointsDegages((x, z) => {
      const d = Math.hypot(x - depart.x, z - depart.z);
      return d > 5 && d < 16 && loinVehicules(x, z);
    }, 1.8);
    const [pp] = this.tirerPoints(postes, 1, 5);
    if (pp) {
      const yaw = Math.atan2(-(pp.x - depart.x), -(pp.z - depart.z));
      this.ajouterVehiculeArme(new VehiculeArme('poste', pp.x, pp.y, pp.z, yaw, ombres));
    }
    const moteur = this;
    this.interactionDescendreVehicule = this.ajouterInteraction({
      pos: this.joueur.pos,
      rayon: 4,
      get libelle() {
        return moteur.vehicule?.fixe ? 'Quitter la mitrailleuse' : 'Descendre du véhicule';
      },
      actif: () => !!this.vehicule,
      action: () => this.descendreVehicule(),
    });
  }

  private ajouterVehiculeArme(v: VehiculeArme) {
    this.scene.add(v.groupe);
    this.vehiculesArmes.push(v);
    this.finaliserVehiculeArme(v);
  }

  /** Garé : boîtes de collision et action « Monter » (ou « Utiliser » pour un poste). */
  private finaliserVehiculeArme(v: VehiculeArme) {
    v.garer(this.monde);
    this.ajouterInteraction({
      pos: v.fixe ? v.pos : new Vector3(),
      rayon: v.fixe ? 1.9 : 3.7,
      libelle: v.fixe ? 'Utiliser la mitrailleuse lourde' : `Monter dans le ${v.carac.nom} (conduite et tourelle)`,
      actif: () => {
        if (this.moto || this.vehicule || v.pilote) return false;
        // au plus près de la caisse : distance mesurée au point le plus proche de l'axe du véhicule
        if (!v.fixe) {
          const j = this.joueur.pos;
          const fx = -Math.sin(v.yaw);
          const fz = -Math.cos(v.yaw);
          const demi = v.carac.L / 2 - 0.8;
          const k = Math.max(-demi, Math.min(demi, (j.x - v.pos.x) * fx + (j.z - v.pos.z) * fz));
          return Math.hypot(j.x - v.pos.x - fx * k, j.z - v.pos.z - fz * k) < v.carac.l / 2 + 1.6;
        }
        return true;
      },
      action: () => this.monterVehicule(v),
    });
    // l'interaction d'un véhicule suit le joueur : la vraie distance est testée dans actif()
    if (!v.fixe) {
      const i = this.interactions[this.interactions.length - 1];
      i.pos = this.joueur.pos;
      i.rayon = 3;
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
    if (!this.mission.entrainement) this.placerVehiculesArmes(depart, ombres);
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
        actif: () => !this.moto && !this.vehicule && !m.pilotee && Math.abs(m.vitesse) < 0.5,
        action: () => this.monter(m),
      });
    }
    this.placerInterieurs(ombres);
    this.ajouterInteraction({
      pos: this.posBouclier,
      rayon: 1.9,
      libelle: 'Reprendre le bouclier',
      actif: () => !!this.bouclier && !this.moto && !this.vehicule,
      action: () => this.reprendreBouclier(),
    });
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
    if ((this.moto || this.vehicule) && !j.vivant) arreterMoto();
    for (const c of this.coffres) c.c.maj(dt);
    // chargeurs ramassés en passant dessus
    for (const ch of this.chargeursSol) {
      if (!ch.vivant || this.moto || this.vehicule) continue;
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
    const groupe = creerArmeSol(def.categorie, this.o.graphismes !== 'bas') ?? modeleArmeSol(def.categorie === 'pistolet' ? 'pistolet' : 'fusil') ?? creerArmeSimple();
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
      actif: () => sol.vivant && !this.moto && !this.vehicule,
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

  // ---------------- véhicules armés et postes de mitrailleuse ----------------

  private get vueTourelle() {
    return this.vehicule?.fixe ? this.vueLourdePoste : this.vueLourde;
  }

  private monterVehicule(v: VehiculeArme) {
    if (this.vehicule || this.moto) return;
    const j = this.joueur;
    this.vehicule = v;
    v.monter();
    this.rechargeFin = 0;
    this.visee = false;
    this.controles.forcerVisee(false);
    j.accroupi = false;
    j.yaw = v.yaw;
    j.pitch = 0;
    if (!v.fixe) demarrerMoto();
    sonRamasser();
    this.notifier(
      v.fixe
        ? 'Tirer : mitrailleuse lourde · Viser : zoom · relâchez pour éviter la surchauffe'
        : 'Joystick : conduire · glisser : tourner la tourelle · Tirer : mitrailleuse lourde',
      4,
    );
  }

  private descendreVehicule() {
    const v = this.vehicule;
    if (!v) return;
    if (Math.abs(v.vitesse) > 3) {
      this.notifier('Ralentissez pour descendre (joystick vers l’arrière)');
      return;
    }
    const j = this.joueur;
    v.descendre(this.monde);
    for (const p of v.sorties()) {
      const y = this.monde.hauteurSol(p.x, p.z, v.pos.y + 0.6);
      if (Math.abs(y - v.pos.y) > 1.2 || !this.monde.libre(p.x, y, p.z)) continue;
      j.pos.set(p.x, y, p.z);
      j.vel.set(0, 0, 0);
      j.pitch = 0;
      this.vehicule = null;
      this.visee = false;
      this.controles.forcerVisee(false);
      if (!v.fixe) arreterMoto();
      return;
    }
    v.monter();
    this.notifier('Pas de place pour descendre ici');
  }

  private majTourelle(dt: number, e: Entrees) {
    const v = this.vehicule!;
    const j = this.joueur;
    this.bloom = Math.max(0, this.bloom - dt * 5);
    if (!v.fixe) {
      // jamais écraser quelqu'un : le véhicule s'arrête devant une personne
      let bloque = 0;
      for (const a of this.agents) {
        if (!a.vivant || a.parti) continue;
        const o = v.obstacle(a.pos.x, a.pos.z);
        if (o && Math.sign(o) === Math.sign(v.vitesse || e.deplY)) {
          bloque = o;
          break;
        }
      }
      const yaw0 = v.yaw;
      const choc = v.maj(dt, { gaz: e.deplY, direction: e.deplX }, this.monde, bloque);
      j.yaw += v.yaw - yaw0; // la tourelle tourne avec la caisse
      if (choc > 6) {
        this.secousse = Math.max(this.secousse, 0.5);
        vibrer(80);
        sonImpact(this.spatial(v.pos));
      }
      if (bloque && Math.abs(e.deplY) > 0.3 && this.temps > this.prochainKlaxon) {
        this.prochainKlaxon = this.temps + 3;
        this.notifier('Attention : quelqu’un devant le véhicule !', 1.6);
      }
      reglerMoto(0.04 + (Math.abs(v.vitesse) / v.carac.vmax) * 0.34 + Math.max(0, Math.abs(e.deplY)) * 0.06);
      if (this.temps > this.prochainBruitMoto) {
        this.prochainBruitMoto = this.temps + 0.6;
        this.bruit(v.pos, 24 + Math.abs(v.vitesse) * 1.5);
      }
    }
    // visée libre (poste fixe : secteur de 150°)
    const fovK = this.camera.fov / 72;
    const k = 0.0034 * fovK * (e.clavier ? 1 : 1.05);
    j.yaw = v.limiterYaw(j.yaw - e.regardX * k);
    j.pitch = Math.max(v.fixe ? -0.42 : -0.55, Math.min(0.75, j.pitch - e.regardY * k));
    this.visee = e.visee;
    j.pos.copy(v.pos);
    j.vel.set(-Math.sin(v.yaw) * v.vitesse, 0, -Math.cos(v.yaw) * v.vitesse);
    j.vitesse = Math.abs(v.vitesse);
    j.vy = 0;
    j.accroupi = false;
    v.refroidir(dt, this.temps);
    if (e.tir && this.temps >= this.prochainTir) {
      if (v.surchauffe(this.temps)) {
        if (this.temps > this.vide) {
          this.vide = this.temps + 0.6;
          sonVide();
        }
      } else this.tirerTourelle();
    }
  }

  private tirerTourelle() {
    const v = this.vehicule!;
    const j = this.joueur;
    const def = MITRAILLEUSE_LOURDE;
    this.prochainTir = this.temps + 1 / def.cadence;
    this.stats.tirs++;
    const origine = this.camera.position.clone();
    let disp = this.visee ? def.dispersionVisee : def.dispersion;
    if (Math.abs(v.vitesse) > 1) disp *= 1.6;
    disp += this.bloom * 0.25;
    this.bloom = Math.min(2, this.bloom + 0.08);
    const avant = new Vector3(0, 0, -1).applyEuler(this.camera.rotation);
    const r = this.tirRayon(origine, this.disperser(avant, disp), def, true);
    if (r.touche) {
      this.stats.touches++;
      this.toucheJusqua = Math.max(this.toucheJusqua, this.temps + 0.12);
      sonToucheEnnemi(r.tete);
    }
    j.pitch = Math.min(0.75, j.pitch + def.recul);
    j.yaw = v.limiterYaw(j.yaw + (Math.random() - 0.5) * def.recul * 0.6);
    this.dernierTirVisuel = this.temps;
    this.eclairBouche.position.copy(origine).addScaledVector(avant, 1.6);
    this.eclairBouche.intensity = 6;
    sonTir('lourde');
    this.bruit(j.pos, def.bruit);
    this.secousse = Math.max(this.secousse, 0.12);
    if (v.chauffer(this.temps)) {
      this.notifier('Surchauffe ! Le canon refroidit…', 3);
      sonVide();
    }
  }

  /** Mitrailleuse lourde vue par le tireur : recul, vibrations, flamme. */
  private majVueTourelle(vivant: boolean) {
    const vue = this.vueTourelle;
    const autre = vue === this.vueLourde ? this.vueLourdePoste : this.vueLourde;
    autre.groupe.visible = false;
    const v = this.vehicule;
    vue.groupe.visible = !!v && vivant;
    if (!v || !vivant) return;
    const recul = Math.max(0, 1 - (this.temps - this.dernierTirVisuel) * 14);
    const k = Math.min(1, Math.abs(v.vitesse) / 8);
    const g = vue.groupe;
    g.position.set(
      Math.sin(this.temps * 23) * 0.003 * k + (Math.random() - 0.5) * recul * 0.006,
      (this.visee ? 0.1 : 0) + Math.sin(this.temps * 29) * 0.004 * k + (Math.random() - 0.5) * recul * 0.004,
      (this.visee ? 0.08 : 0) + recul * 0.035,
    );
    vue.flamme.visible = this.temps - this.dernierTirVisuel < 0.05;
    vue.flamme.rotation.z = Math.random() * Math.PI;
  }

  // ---------------- bouclier balistique ----------------

  private basculerBouclier() {
    const j = this.joueur;
    const b = this.bouclier;
    if (b) {
      if (Math.hypot(b.pos.x - j.pos.x, b.pos.z - j.pos.z) < 3) this.reprendreBouclier();
      else this.notifier('Votre bouclier est resté plus loin : approchez-vous pour le reprendre (point bleu sur la carte)');
      return;
    }
    const fx = -Math.sin(j.yaw);
    const fz = -Math.cos(j.yaw);
    const p = new Vector3(j.pos.x + fx * 0.95, 0, j.pos.z + fz * 0.95);
    p.y = this.monde.hauteurSol(p.x, p.z, j.pos.y + 0.5);
    if (Math.abs(p.y - j.pos.y) > 0.4 || !this.monde.libre(p.x, p.y, p.z, 0.35, 1.2)) {
      this.notifier('Pas de place pour déployer le bouclier ici');
      return;
    }
    const groupe = creerBouclier(this.o.graphismes !== 'bas');
    groupe.position.copy(p);
    groupe.rotation.y = j.yaw;
    this.scene.add(groupe);
    // le panneau en trois tronçons de collision (suit bien un bouclier posé en biais)
    const boites: Boite[] = [];
    const rx = Math.cos(j.yaw);
    const rz = -Math.sin(j.yaw);
    const cs = Math.abs(rx);
    const sn = Math.abs(rz);
    const hx = cs * 0.2 + sn * 0.08;
    const hz = sn * 0.2 + cs * 0.08;
    for (const k of [-0.37, 0, 0.37]) {
      const x = p.x + rx * k;
      const z = p.z + rz * k;
      const bo: Boite = { x0: x - hx, y0: p.y, z0: z - hz, x1: x + hx, y1: p.y + BOUCLIER.hauteur + 0.06, z1: z + hz, genre: 'couvert', actif: true };
      boites.push(bo);
      this.monde.ajouterBoite(bo);
    }
    this.bouclier = { groupe, boites, pos: p };
    this.posBouclier.set(p.x, p.y + 0.6, p.z);
    sonRamasser();
    vibrer(30);
    this.notifier('Bouclier déployé : accroupissez-vous derrière (Accr.) pour être à l’abri des balles', 3.5);
  }

  private reprendreBouclier() {
    const b = this.bouclier;
    if (!b) return;
    for (const bo of b.boites) bo.actif = false;
    this.scene.remove(b.groupe);
    this.bouclier = null;
    sonRamasser();
    this.notifier('Bouclier repris');
  }

  /** Vos tirs passent par la meurtrière de votre propre bouclier. */
  private avecBouclierTraversable<T>(f: () => T): T {
    const b = this.bouclier;
    if (!b) return f();
    for (const bo of b.boites) bo.actif = false;
    try {
      return f();
    } finally {
      for (const bo of b.boites) bo.actif = true;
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
    this.radio('QG', 'Frappe aérienne confirmée. Avion de chasse en approche, impact dans 4 secondes : restez à couvert !', undefined, 3.5);
    const marque = new CibleFrappe(cible, R);
    this.scene.add(marque.groupe);
    // l'avion de chasse arrive en piqué léger, tire ses missiles à ~250 m de la cible puis remonte
    const avion = creerVehiculeReel('avion_chasse', this.o.graphismes !== 'bas') ?? creerChasseurSimple();
    avion.add(creerPostcombustion(0.55, 8.3));
    const cap = Math.random() * Math.PI * 2;
    const dirA = new Vector3(Math.sin(cap), 0, Math.cos(cap));
    const V = 190;
    const tir = 2.85;
    const pos0 = cible.clone().addScaledVector(dirA, -(250 + V * tir)).setY(cible.y + 110);
    const posTir = cible.clone().addScaledVector(dirA, -250).setY(cible.y + 70);
    const posFin = cible.clone().addScaledVector(dirA, 900).setY(cible.y + 320);
    const placerAvion = (ta: number) => {
      const a = ta <= tir ? pos0.clone().lerp(posTir, ta / tir) : posTir.clone().lerp(posFin, Math.min(1, (ta - tir) / 6));
      const b = ta + 0.05 <= tir ? pos0.clone().lerp(posTir, (ta + 0.05) / tir) : posTir.clone().lerp(posFin, Math.min(1, (ta + 0.05 - tir) / 6));
      avion.position.copy(a);
      avion.lookAt(b);
      avion.rotateY(Math.PI); // l'avant du modèle est vers -z
      if (ta > tir) avion.rotateZ(Math.min(0.5, (ta - tir) * 0.35)); // virage de dégagement
    };
    placerAvion(0);
    this.scene.add(avion);
    sonChasseur(7);
    let ta = 0;
    this.animes.push({
      objet: avion,
      maj: (dt) => {
        ta += dt;
        placerAvion(ta);
        if (ta > tir + 6) {
          this.scene.remove(avion);
          return false;
        }
        return true;
      },
    });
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
            // lancés sous les ailes de l'avion
            const depart = avion.position.clone().add(new Vector3(0, -1, 0)).addScaledVector(new Vector3(-dirA.z, 0, dirA.x), (i - 1) * 3);
            const m = new Missile(p, 1.1, depart);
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
    const vehicule = this.blindeDeRenfort(p);
    this.radio(
      'QG',
      vehicule ? 'Un blindé de la base arrive avec deux soldats en renfort. Sa tourelle est à votre disposition.' : 'Deux soldats de la base arrivent en renfort sur votre position.',
      undefined,
      4,
    );
    return true;
  }

  /** Un blindé de la base roule jusqu'au point de renfort puis se gare (le joueur peut s'en servir). */
  private blindeDeRenfort(p: Vector3): VehiculeArme | null {
    if (this.mission.entrainement || this.vehiculesArmes.filter((v) => !v.fixe).length >= 4) return null;
    const type = (['blinde', 'blinde_camo', 'pickup6'] as TypeVehiculeArme[]).find((t) => vehiculeDisponible(t as ModeleVehicule));
    if (!type) return null;
    const j = this.joueur;
    // à côté du point d'arrivée des soldats, dans une zone assez large
    const places = this.pointsDegages((x, z) => Math.hypot(x - p.x, z - p.z) < 14 && Math.hypot(x - j.pos.x, z - j.pos.z) > 9, 4.4);
    const arrivee = places.sort((a, b) => a.distanceTo(p) - b.distanceTo(p))[0];
    if (!arrivee) return null;
    const vers = Math.atan2(-(j.pos.x - arrivee.x), -(j.pos.z - arrivee.z));
    const yaw = Math.round(vers / (Math.PI / 2)) * (Math.PI / 2);
    // départ 14 m en arrière si la route est libre : le blindé arrive en roulant
    const fx = -Math.sin(yaw);
    const fz = -Math.cos(yaw);
    let recul = 14;
    for (let d = 2; d <= 14; d += 2) {
      const x = arrivee.x - fx * d;
      const z = arrivee.z - fz * d;
      if (!this.monde.libre(x, this.monde.hauteurSol(x, z, arrivee.y + 0.5), z, 1.5, 2)) {
        recul = d - 2;
        break;
      }
    }
    const x0 = arrivee.x - fx * recul;
    const z0 = arrivee.z - fz * recul;
    const v = new VehiculeArme(type, x0, this.monde.hauteurSol(x0, z0, arrivee.y + 0.5), z0, yaw, this.o.graphismes !== 'bas');
    this.scene.add(v.groupe);
    this.vehiculesArmes.push(v);
    v.pilote = true; // personne ne peut monter tant qu'il roule
    const moteur = this;
    let parcouru = 0;
    let t = 0;
    const depart = v.pos.clone();
    this.animes.push({
      objet: v.groupe,
      maj: (dt) => {
        t += dt;
        parcouru = Math.hypot(v.pos.x - depart.x, v.pos.z - depart.z);
        const freine = parcouru >= recul - 3 || t > 8;
        // s'arrête devant le joueur ou un soldat
        let bloque = v.obstacle(moteur.joueur.pos.x, moteur.joueur.pos.z);
        for (const a of moteur.agents) if (!bloque && a.vivant && !a.parti) bloque = v.obstacle(a.pos.x, a.pos.z);
        v.maj(dt, { gaz: freine ? -1 : 0.55, direction: 0 }, moteur.monde, bloque);
        if (freine && Math.abs(v.vitesse) < 0.05) {
          v.vitesse = 0;
          v.pilote = false;
          moteur.finaliserVehiculeArme(v);
          return false;
        }
        return true;
      },
    });
    if (recul > 0) this.bruit(v.pos, 30);
    return v;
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
    for (const v of this.vehiculesArmes) if (v !== this.vehicule) el.push({ type: v.fixe ? 'poste' : 'vehicule', x: v.pos.x, z: v.pos.z, yaw: v.yaw });
    for (const a of this.armesSol) if (a.vivant) el.push({ type: 'arme', x: a.pos.x, z: a.pos.z });
    el.push({ type: 'joueur', x: j.pos.x, z: j.pos.z, yaw: j.yaw });
    return { limites: l, murs, routes: this.constructeur.routes, elements: el };
  }

  /** Arrête le temps sans ouvrir le menu pause (carte complète ouverte). */
  figer(v: boolean) {
    if (v) {
      this.controles.relacher();
      if (this.moto || this.vehicule) reglerMoto(0);
    } else this.dernier = performance.now();
    this.fige = v;
  }
  private fige = false;

  // ---------- Maisons : frigo, repas, lit, armoire, habitants ----------

  /** Sommeil en cours (fondu au noir, le monde est arrêté). */
  private sommeil: { debut: number; soigne: boolean; voile: HTMLDivElement } | null = null;
  private tenueCourante = '';

  /** Soigne le joueur et dit ce qu'il a pris. */
  private restaurer(vie: number, texte: string) {
    const j = this.joueur;
    const avant = j.vie;
    j.vie = Math.min(j.vieMax, j.vie + vie);
    const gain = Math.round(j.vie - avant);
    const el = this.elements.degats;
    if (el) el.style.opacity = '0';
    this.notifier(gain > 0 ? `${texte} : +${gain} santé` : `${texte} (santé déjà au maximum)`, 3);
  }

  private placerInterieurs(ombres: boolean) {
    const meubles = this.constructeur.meubles;
    if (!meubles.length) return;
    this.tenueCourante = this.o.armurerie.tenue;
    const blanc = new MeshStandardMaterial({ color: 0xeeeeea, roughness: 0.35, metalness: 0.1 });
    const joint = new MeshStandardMaterial({ color: 0xd8dcdc, roughness: 0.6 });
    const lumiere = new MeshBasicMaterial({ color: 0xe6f0f4 });
    const poignee = new MeshStandardMaterial({ color: 0x9aa0a4, roughness: 0.3, metalness: 0.7 });
    const j = this.joueur;
    let habitants = this.mission.entrainement ? 0 : 4;
    for (const m of meubles) {
      const co = Math.cos(m.yaw);
      const si = Math.sin(m.yaw);
      /** Point du repère du meuble (façade vers -z local). */
      const local = (lx: number, y: number, lz: number) => new Vector3(m.x + lx * co + lz * si, y, m.z - lx * si + lz * co);
      if (m.type === 'frigo') {
        // porte sur charnière (côté droit), face intérieure avec balconnets, lumière intérieure
        const pivot = new Group();
        pivot.position.copy(local(0.33, 0, -0.31));
        pivot.rotation.y = m.yaw;
        const porte = new Mesh(new BoxGeometry(0.66, 1.52, 0.05), blanc);
        porte.position.set(-0.33, 0.89, -0.025);
        const p2 = new Mesh(new BoxGeometry(0.03, 0.42, 0.04), poignee);
        p2.position.set(-0.6, 1.08, -0.07);
        const interieur = new Mesh(new BoxGeometry(0.56, 1.36, 0.02), joint);
        interieur.position.set(-0.33, 0.89, 0.01);
        // joint entre le freezer et le bas, petite poignée du freezer
        const fente = new Mesh(new BoxGeometry(0.64, 0.012, 0.01), poignee);
        fente.position.set(-0.33, 1.3, -0.053);
        const p3 = new Mesh(new BoxGeometry(0.03, 0.14, 0.04), poignee);
        p3.position.set(-0.6, 1.45, -0.07);
        pivot.add(porte, p2, interieur, fente, p3);
        for (const y of [0.55, 1.0, 1.38]) {
          const b = new Mesh(new BoxGeometry(0.5, 0.06, 0.07), joint);
          b.position.set(-0.33, y, 0.05);
          pivot.add(b);
        }
        if (ombres) porte.castShadow = true;
        this.scene.add(pivot);
        // parois intérieures éclairées (visibles porte ouverte) : fond, côtés, plafond
        const eclairage = new Group();
        eclairage.position.copy(local(0, 0, 0));
        eclairage.rotation.y = m.yaw;
        for (const [l, h, e, x, y, z] of [[0.56, 1.52, 0.01, 0, 0.89, 0.27], [0.01, 1.52, 0.56, -0.285, 0.89, 0], [0.01, 1.52, 0.56, 0.285, 0.89, 0], [0.56, 0.01, 0.56, 0, 1.655, 0]]) {
          const paroi = new Mesh(new BoxGeometry(l, h, e), x === 0 && y > 1 ? joint : lumiere);
          paroi.position.set(x, y, z);
          eclairage.add(paroi);
        }
        eclairage.visible = false;
        this.scene.add(eclairage);
        const stock = [
          { nom: 'Vous buvez une bouteille d’eau fraîche', court: 'Boire de l’eau fraîche', vie: 15, boire: true },
          { nom: 'Vous mangez le riz gras gardé au frais', court: 'Manger le riz gras', vie: 25, boire: false },
          { nom: 'Vous buvez un jus de bissap bien frais', court: 'Boire le jus de bissap', vie: 15, boire: true },
          { nom: 'Vous buvez un jus de gingembre', court: 'Boire le jus de gingembre', vie: 15, boire: true },
        ].sort(() => Math.random() - 0.5).slice(0, 3);
        let ouvert = false;
        let angle = 0;
        const basculer = (v: boolean) => {
          ouvert = v;
          sonFrigo(v);
        };
        this.animes.push({
          objet: pivot,
          maj: (dt) => {
            // la porte se referme toute seule quand on s'éloigne
            if (ouvert && Math.hypot(j.pos.x - m.x, j.pos.z - m.z) > 3.5) basculer(false);
            const cible = ouvert ? -1.75 : 0;
            angle += Math.sign(cible - angle) * Math.min(Math.abs(cible - angle), dt * 4.5);
            pivot.rotation.y = m.yaw + angle;
            eclairage.visible = angle < -0.2;
            return true;
          },
        });
        this.ajouterInteraction({
          pos: local(0, 1.0, -0.75),
          rayon: 1.35,
          vue: true,
          secondaire: true,
          get libelle() {
            if (!ouvert) return 'Ouvrir le réfrigérateur';
            const s0 = stock[0];
            return s0 ? `${s0.court} (+${s0.vie} santé)` : 'Fermer le réfrigérateur (vide)';
          },
          actif: () => !this.moto && !this.vehicule,
          action: () => {
            if (!ouvert) return basculer(true);
            const s0 = stock.shift();
            if (!s0) return basculer(false);
            sonManger(s0.boire);
            this.restaurer(s0.vie, s0.nom);
          },
        });
      } else if (m.type === 'table') {
        const plats = [
          { nom: 'Vous mangez le tô sauce gombo', court: 'Manger le tô sauce gombo', vie: 35 },
          { nom: 'Vous mangez le riz sauce arachide', court: 'Manger le riz sauce arachide', vie: 35 },
          { nom: 'Vous mangez le haricot et le pain', court: 'Manger le haricot et le pain', vie: 30 },
        ];
        const plat = plats[Math.floor(Math.random() * plats.length)];
        let mange = false;
        this.ajouterInteraction({
          pos: local(0, 1.05, 0),
          rayon: 1.5,
          vue: true,
          secondaire: true,
          libelle: `${plat.court} (+${plat.vie} santé)`,
          actif: () => !mange && !this.moto && !this.vehicule,
          action: () => {
            mange = true;
            sonManger(false);
            this.restaurer(plat.vie, plat.nom);
          },
        });
        // une famille à la maison : on peut saluer, l'habitant renseigne sur les ennemis
        if (habitants > 0 && Math.random() < 0.6) {
          const pos = this.pointsDegages((x, z) => x > m.piece.x0 + 0.4 && x < m.piece.x1 - 0.4 && z > m.piece.z0 + 0.4 && z < m.piece.z1 - 0.4 && Math.hypot(x - m.x, z - m.z) > 1.1, 0.4)[0];
          if (pos) {
            habitants--;
            const civ = this.ajouterCivil(pos, { zone: { x: (m.piece.x0 + m.piece.x1) / 2, z: (m.piece.z0 + m.piece.z1) / 2, r: Math.min(m.piece.x1 - m.piece.x0, m.piece.z1 - m.piece.z0) / 2 - 0.5 } });
            let salue = false;
            this.ajouterInteraction({
              pos: civ.pos,
              rayon: 1.8,
              vue: true,
          secondaire: true,
              libelle: 'Saluer l’habitant',
              actif: () => !salue && civ.vivant && !this.moto && !this.vehicule,
              action: () => {
                salue = true;
                const proches = this.ennemisVivants((a) => a.pos.distanceTo(j.pos) < 70);
                for (const a of proches) a.revele = this.temps + 12;
                const phrases = proches.length
                  ? ['Merci d’être venus. Des hommes armés sont passés par là, faites attention !', 'Ils se cachent plus loin dans le quartier. Que Dieu vous protège.', 'Nous avons entendu des tirs de ce côté. Mangez un peu avant de repartir.']
                  : ['Le quartier est calme maintenant. Merci, soldat !', 'Asseyez-vous, il y a du tô sur la table.', 'Les enfants sont rentrés, tout va bien ici.'];
                this.radioFile.push({ qui: 'Habitant', texte: phrases[Math.floor(Math.random() * phrases.length)], duree: 4.5 });
                if (proches.length) this.notifier(`${proches.length} ennemi(s) signalé(s) sur la carte`, 3);
              },
            });
          }
        }
      } else if (m.type === 'lit') {
        this.ajouterInteraction({
          pos: local(0, 0.85, -0.35),
          rayon: 1.5,
          vue: true,
          secondaire: true,
          libelle: 'Se reposer sur le lit (santé au maximum)',
          actif: () => !this.moto && !this.vehicule && !this.sommeil,
          action: () => {
            const menace = this.ennemisVivants((a) => a.alerte && a.pos.distanceTo(j.pos) < 35);
            if (menace.length) return this.notifier('Impossible de dormir : des ennemis sont tout près', 2.5);
            this.dormir();
          },
        });
      } else if (m.type === 'armoire') {
        const dispo = [...new Set(['tenue-sahel', 'tenue-faso', ...(this.o.tenuesDispo ?? []), this.o.armurerie.tenue])];
        const nomTenue = (id: string) => TENUES_EQUIP.find((t) => t.id === id)?.nom ?? id;
        const suivante = () => dispo[(dispo.indexOf(this.tenueCourante) + 1) % dispo.length];
        this.ajouterInteraction({
          pos: local(0, 1.0, -0.8),
          rayon: 1.4,
          vue: true,
          secondaire: true,
          get libelle() {
            return `Se changer : ${nomTenue(suivante())}`;
          },
          actif: () => !this.moto && !this.vehicule,
          action: () => {
            const id = suivante();
            this.changerTenue(id);
            sonTissu();
            this.notifier(`Tenue changée : ${nomTenue(id)}`, 2.5);
            this.o.surTenue?.(id);
          },
        });
      }
    }
  }

  /** Change la tenue du joueur : ses manches en vue subjective sont redessinées. */
  private changerTenue(id: string) {
    this.tenueCourante = id;
    this.manches = couleursTenue(id);
    for (const a of this.armes) {
      const visible = a.vue.groupe.visible;
      this.groupeArme.remove(a.vue.groupe);
      a.vue = creerVueArme(a.def.categorie, this.manches, this.peau);
      a.vue.groupe.visible = visible;
      this.groupeArme.add(a.vue.groupe);
    }
  }

  /** Se coucher : fondu au noir, le temps passe, santé au maximum au réveil. */
  private dormir() {
    const voile = document.createElement('div');
    voile.className = 'voile-sommeil';
    voile.innerHTML = '<span>Vous vous reposez…</span>';
    this.o.zone.appendChild(voile);
    this.controles.relacher();
    this.joueur.accroupi = false;
    sonTissu();
    this.sommeil = { debut: performance.now(), soigne: false, voile };
  }

  private majSommeil() {
    const s = this.sommeil!;
    const e = (performance.now() - s.debut) / 1000;
    s.voile.style.opacity = String(e < 0.7 ? e / 0.7 : e < 2.3 ? 1 : Math.max(0, 1 - (e - 2.3) / 0.8));
    if (!s.soigne && e > 1) {
      s.soigne = true;
      this.joueur.vie = this.joueur.vieMax;
      const el = this.elements.degats;
      if (el) el.style.opacity = '0';
      this.notifier('Bien reposé : santé au maximum', 3);
    }
    if (e > 3.1) {
      s.voile.remove();
      this.sommeil = null;
      this.dernier = performance.now();
    }
  }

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
