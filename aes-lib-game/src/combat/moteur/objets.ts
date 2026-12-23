// Objets à ramasser pendant les missions : coffres surprise (bronze, argent, or),
// caisses de munitions, armes lâchées par les ennemis et chargeurs.
import { AdditiveBlending, BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, SRGBColorSpace, type Material } from 'three';
import type { CoffreRamasse, RareteCoffre } from './mission';

const boite = (l: number, h: number, p: number, mat: Material, x = 0, y = 0, z = 0) => {
  const m = new Mesh(new BoxGeometry(l, h, p), mat);
  m.position.set(x, y, z);
  return m;
};

const COULEURS: Record<RareteCoffre, { cerclage: number; faisceau: number; nom: string }> = {
  bronze: { cerclage: 0xb8743c, faisceau: 0xffa860, nom: 'bronze' },
  argent: { cerclage: 0xd7dde3, faisceau: 0xcfe6ff, nom: 'argent' },
  or: { cerclage: 0xffc93a, faisceau: 0xffe070, nom: 'or' },
};

/** Tirage de la rareté : bronze 60 %, argent 30 %, or 10 %. */
export function tirerRarete(alea: () => number): RareteCoffre {
  const r = alea();
  return r < 0.1 ? 'or' : r < 0.4 ? 'argent' : 'bronze';
}

/** Contenu d'un coffre (révélé dans le bilan de mission). */
export function contenuCoffre(rarete: RareteCoffre, alea: () => number): CoffreRamasse {
  if (rarete === 'or') return { rarete, argent: 250 + Math.round(alea() * 10) * 25, diamants: 2 + Math.floor(alea() * 2) };
  if (rarete === 'argent') return { rarete, argent: 120 + Math.round(alea() * 6) * 20, diamants: alea() < 0.35 ? 1 : 0 };
  return { rarete, argent: 50 + Math.round(alea() * 5) * 10, diamants: 0 };
}

/** Coffre en bois cerclé de métal, avec un faisceau lumineux qui le signale de loin. */
export class Coffre {
  readonly groupe = new Group();
  private couvercle: Group;
  private faisceau: Mesh;
  ouvert = false;
  private t = Math.random() * 6;
  private ouverture = 0;

  constructor(readonly rarete: RareteCoffre) {
    const c = COULEURS[rarete];
    const bois = new MeshStandardMaterial({ color: rarete === 'or' ? 0x4a2c16 : 0x5a3a20, roughness: 0.85 });
    const metal = new MeshStandardMaterial({ color: c.cerclage, roughness: 0.35, metalness: 0.85, emissive: rarete === 'or' ? 0x3a2600 : 0x000000 });
    const caisse = new Group();
    caisse.add(boite(0.8, 0.36, 0.5, bois, 0, 0.18, 0));
    for (const x of [-0.3, 0.3]) caisse.add(boite(0.06, 0.38, 0.52, metal, x, 0.19, 0));
    caisse.add(boite(0.82, 0.05, 0.52, metal, 0, 0.36, 0));
    this.groupe.add(caisse);
    // couvercle bombé (pivote vers l'arrière à l'ouverture)
    this.couvercle = new Group();
    this.couvercle.position.set(0, 0.38, -0.25);
    const dessus = new Mesh(new CylinderGeometry(0.25, 0.25, 0.8, 12, 1, false, 0, Math.PI), bois);
    dessus.rotation.z = Math.PI / 2;
    dessus.position.set(0, 0, 0.25);
    this.couvercle.add(dessus);
    for (const x of [-0.3, 0.3]) {
      const b = new Mesh(new CylinderGeometry(0.262, 0.262, 0.06, 12, 1, false, 0, Math.PI), metal);
      b.rotation.z = Math.PI / 2;
      b.position.set(x, 0, 0.25);
      this.couvercle.add(b);
    }
    this.couvercle.add(boite(0.12, 0.14, 0.04, metal, 0, -0.04, 0.51));
    this.groupe.add(this.couvercle);
    this.faisceau = new Mesh(
      new CylinderGeometry(0.22, 0.4, 7, 10, 1, true),
      new MeshBasicMaterial({ color: c.faisceau, transparent: true, opacity: rarete === 'or' ? 0.32 : 0.22, blending: AdditiveBlending, depthWrite: false }),
    );
    this.faisceau.position.y = 3.6;
    this.groupe.add(this.faisceau);
  }

  get nom() {
    return COULEURS[this.rarete].nom;
  }

  ouvrir() {
    this.ouvert = true;
  }

  /** Animation : faisceau qui pulse, couvercle qui s'ouvre. Renvoie false quand l'objet peut être retiré. */
  maj(dt: number): boolean {
    this.t += dt;
    if (!this.ouvert) {
      (this.faisceau.material as MeshBasicMaterial).opacity = (this.rarete === 'or' ? 0.26 : 0.16) + Math.sin(this.t * 3) * 0.07;
      return true;
    }
    this.ouverture = Math.min(1, this.ouverture + dt * 2.2);
    this.couvercle.rotation.x = -this.ouverture * 1.9;
    this.faisceau.scale.y = Math.max(0.01, 1 - this.ouverture);
    this.faisceau.visible = this.ouverture < 1;
    return true;
  }
}

let materiauEtiquette: MeshStandardMaterial | null = null;
function etiquetteMunitions(): MeshStandardMaterial {
  if (materiauEtiquette) return materiauEtiquette;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 96;
  const x = c.getContext('2d')!;
  x.fillStyle = '#4b5530';
  x.fillRect(0, 0, 256, 96);
  x.fillStyle = '#e8c547';
  x.fillRect(0, 34, 256, 28);
  x.fillStyle = '#1e2212';
  x.font = 'bold 24px sans-serif';
  x.textAlign = 'center';
  x.fillText('MUNITIONS', 128, 56);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  materiauEtiquette = new MeshStandardMaterial({ map: t, roughness: 0.8 });
  return materiauEtiquette;
}

/** Caisse de munitions verte (toucher « Munitions » : tout est rechargé). */
export function creerCaisseMunitions(): Group {
  const g = new Group();
  const vert = new MeshStandardMaterial({ color: 0x4b5530, roughness: 0.8 });
  const sombre = new MeshStandardMaterial({ color: 0x2c3120, roughness: 0.7, metalness: 0.3 });
  const corps = new Mesh(new BoxGeometry(1, 0.46, 0.55), [vert, vert, vert, vert, etiquetteMunitions(), etiquetteMunitions()]);
  corps.position.y = 0.23;
  g.add(corps);
  g.add(boite(1.04, 0.06, 0.59, sombre, 0, 0.47, 0));
  for (const x of [-0.42, 0.42]) g.add(boite(0.08, 0.06, 0.6, sombre, x, 0.3, 0));
  // deuxième caisse posée dessus, de travers
  const haut = new Mesh(new BoxGeometry(0.7, 0.3, 0.4), [vert, vert, vert, vert, etiquetteMunitions(), etiquetteMunitions()]);
  haut.position.set(0.05, 0.65, 0.02);
  haut.rotation.y = 0.35;
  g.add(haut);
  return g;
}

/** Chargeurs tombés au sol (ramassés en passant dessus). */
export function creerChargeurs(): Group {
  const g = new Group();
  const m = new MeshStandardMaterial({ color: 0x2a2a26, roughness: 0.5, metalness: 0.5 });
  const poche = new MeshStandardMaterial({ color: 0x4e4a36, roughness: 0.9 });
  g.add(boite(0.24, 0.07, 0.16, poche, 0, 0.035, 0));
  for (const x of [-0.06, 0.05]) {
    const c = boite(0.05, 0.035, 0.2, m, x, 0.09, 0.02);
    c.rotation.x = 0.25;
    g.add(c);
  }
  return g;
}

/** Arme simple (si les modèles réalistes ne sont pas chargés). */
export function creerArmeSimple(): Group {
  const g = new Group();
  const m = new MeshStandardMaterial({ color: 0x2b2a28, roughness: 0.5, metalness: 0.6 });
  const bois = new MeshStandardMaterial({ color: 0x6a4a2a, roughness: 0.8 });
  g.add(boite(0.75, 0.06, 0.05, m, 0, 0.04, 0));
  g.add(boite(0.22, 0.08, 0.05, bois, -0.42, 0.04, 0));
  g.add(boite(0.05, 0.05, 0.16, m, 0.05, 0.03, 0.08));
  return g;
}
