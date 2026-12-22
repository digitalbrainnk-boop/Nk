// Modèles détaillés : pick-up 4x4 armé (fiction, sans marque) et armes vues à
// la première personne. Formes arrondies (profils extrudés, arêtes adoucies)
// et vraies matières : peinture métallisée, vitres, pneus, acier bruni, bois.
import {
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Color,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Tampon, coul } from './geometrie';
import type { Surface } from './materiaux';

const X = new Vector3(1, 0, 0);
const Y = new Vector3(0, 1, 0);
const Z = new Vector3(0, 0, 1);

const cacheArrondi = new Map<string, RoundedBoxGeometry>();

/** Boîte aux arêtes arrondies (coordonnées min/max). */
function arrondi(t: Tampon, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: Color, r = 0.01, rot?: Quaternion) {
  const w = Math.abs(x1 - x0);
  const h = Math.abs(y1 - y0);
  const d = Math.abs(z1 - z0);
  const rayon = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
  const cle = `${w.toFixed(4)}|${h.toFixed(4)}|${d.toFixed(4)}|${rayon.toFixed(4)}`;
  let g = cacheArrondi.get(cle);
  if (!g) {
    g = new RoundedBoxGeometry(w, h, d, 2, rayon);
    cacheArrondi.set(cle, g);
  }
  t.geometrie(g, new Matrix4().compose(new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), rot ?? new Quaternion(), new Vector3(1, 1, 1)), c);
}

/** Cylindre orienté le long d'un axe (centre, rayon, longueur). */
function tube(t: Tampon, centre: Vector3, axe: Vector3, rayon: number, longueur: number, c: Color, cotes = 12, rayon2 = rayon) {
  const g = new CylinderGeometry(rayon2, rayon, longueur, cotes);
  t.geometrie(g, new Matrix4().compose(centre, new Quaternion().setFromUnitVectors(Y, axe.clone().normalize()), new Vector3(1, 1, 1)), c);
  g.dispose();
}

/** Profil 2D (u, v) extrudé sur une épaisseur, centré sur x = 0. Le profil est dans le plan (z, y). */
function profil(t: Tampon, points: [number, number][], epaisseur: number, c: Color, biseau = 0.02, x = 0) {
  const s = new Shape();
  points.forEach(([u, v], i) => (i === 0 ? s.moveTo(u, v) : s.lineTo(u, v)));
  s.closePath();
  const g = new ExtrudeGeometry(s, { depth: Math.max(0.001, epaisseur - 2 * biseau), bevelEnabled: biseau > 0, bevelThickness: biseau, bevelSize: biseau, bevelSegments: 2, curveSegments: 6 });
  // profil (u, v) -> (z, y) ; extrusion -> -x (rotation pure, sans miroir), centrée sur x
  const base = new Matrix4().set(0, 0, -1, x + epaisseur / 2 - biseau, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1);
  t.geometrie(g, base, c);
  g.dispose();
}

function avec(t: Tampon, s: Surface, f: () => void) {
  const a = t.surface;
  t.surface = s;
  f();
  t.surface = a;
}

// ---------------- pick-up ----------------

/** Dessine la caisse d'un pick-up dans un tampon (repère local : avant vers -z). `epave` : brûlé, vitres éclatées. */
export function dessinerPickup(t: Tampon, couleurPeinture = 0xd6cfc0, epave = false) {
  const peinture = coul(couleurPeinture);
  if (epave) peinture.lerp(coul(0x6a4630), 0.5).multiplyScalar(0.9);
  const sombre = coul(0x2b2b2a);
  const chrome = coul(0x8a8c8e);
  // caisse : profil latéral (u = longueur, avant vers -z ; v = hauteur), passages de roues découpés
  const arc = (cu: number, debut: number, fin: number) => {
    const pts: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const a = debut + ((fin - debut) * i) / 8;
      pts.push([cu + Math.cos(a) * 0.52, 0.42 + Math.sin(a) * 0.52]);
    }
    return pts;
  };
  const caisse: [number, number][] = [
    [-2.62, 0.58],
    [-2.66, 0.9],
    [-2.56, 1.04],
    [-1.05, 1.12],
    [0.62, 1.12],
    [0.62, 0.96],
    [2.58, 0.96],
    [2.62, 0.58],
    [2.25, 0.5],
    ...arc(1.7, 0.05, Math.PI - 0.05),
    [1.15, 0.5],
    [-1.15, 0.5],
    ...arc(-1.7, 0.05, Math.PI - 0.05),
    [-2.25, 0.5],
  ];
  avec(t, 'carrosserie', () => {
    profil(t, caisse, 1.9, peinture, 0.05);
    // ridelles de la benne
    arrondi(t, -0.95, 0.96, 0.62, -0.87, 1.3, 2.6, peinture, 0.02);
    arrondi(t, 0.87, 0.96, 0.62, 0.95, 1.3, 2.6, peinture, 0.02);
    arrondi(t, -0.95, 0.96, 2.54, 0.95, 1.3, 2.62, peinture, 0.02);
    // toit et montants de la cabine
    arrondi(t, -0.86, 1.74, -0.5, 0.86, 1.8, 0.6, peinture, 0.03);
    for (const sx of [-1, 1]) {
      // montant de pare-brise incliné
      const q = new Quaternion().setFromAxisAngle(X, -0.86);
      arrondi(t, sx * 0.85 - 0.035, 1.1, -0.98, sx * 0.85 + 0.035, 1.82, -0.9, peinture, 0.015, q);
      arrondi(t, sx * 0.86 - 0.04, 1.12, 0.52, sx * 0.86 + 0.04, 1.78, 0.62, peinture, 0.015);
      arrondi(t, sx * 0.86 - 0.04, 1.12, -0.06, sx * 0.86 + 0.04, 1.76, 0.02, peinture, 0.015);
      // rétroviseurs
      arrondi(t, sx * 1.02 - 0.06, 1.22, -0.86, sx * 1.02 + 0.06, 1.34, -0.8, sombre, 0.02);
    }
  });
  avec(t, epave ? 'lisse' : 'verre', () => {
    // habitacle vitré (pare-brise, vitres latérales, lunette) ; noirci sur une épave
    profil(t, [[-1.0, 1.12], [-0.52, 1.75], [0.58, 1.76], [0.6, 1.12]], 1.66, coul(epave ? 0x141210 : 0x3a4448), 0.02);
  });
  avec(t, 'acier', () => {
    // pare-chocs, calandre, pare-buffle
    arrondi(t, -1.0, 0.5, -2.78, 1.0, 0.68, -2.6, sombre, 0.04);
    arrondi(t, -0.7, 0.72, -2.68, 0.7, 0.98, -2.6, coul(0x1a1a1a), 0.02);
    for (let i = 0; i < 5; i++) arrondi(t, -0.68, 0.75 + i * 0.045, -2.7, 0.68, 0.77 + i * 0.045, -2.66, chrome, 0.006);
    arrondi(t, -1.0, 0.5, 2.6, 1.0, 0.64, 2.76, sombre, 0.04);
    for (const sx of [-0.55, 0.55]) tube(t, new Vector3(sx, 0.85, -2.84), Y, 0.03, 0.62, sombre, 8);
    tube(t, new Vector3(0, 1.12, -2.84), X, 0.03, 1.2, sombre, 8);
    // arceau dans la benne
    for (const sx of [-0.82, 0.82]) tube(t, new Vector3(sx, 1.45, 0.72), Y, 0.035, 1.0, sombre, 8);
    tube(t, new Vector3(0, 1.95, 0.72), X, 0.035, 1.68, sombre, 8);
  });
  avec(t, 'lisse', () => {
    // phares et feux
    for (const sx of [-0.78, 0.78]) {
      arrondi(t, sx - 0.17, 0.82, -2.68, sx + 0.17, 0.98, -2.6, coul(0xe8eef0), 0.03);
      arrondi(t, sx - 0.1, 0.78, 2.6, sx + 0.1, 1.0, 2.66, coul(0x9a1a14), 0.02);
    }
  });
  avec(t, 'caoutchouc', () => {
    // dessous sombre (châssis) et pneus
    arrondi(t, -0.8, 0.3, -2.3, 0.8, 0.52, 2.3, coul(0x1d1c1a), 0.05);
    for (const sx of [-1, 1])
      for (const sz of [-1.7, 1.7]) {
        const tore = new TorusGeometry(0.32, 0.11, 10, 24);
        t.geometrie(tore, new Matrix4().compose(new Vector3(sx * 0.86, 0.43, sz), new Quaternion().setFromAxisAngle(Y, Math.PI / 2), new Vector3(1, 1, 1.6)), coul(0x1c1c1c));
        tore.dispose();
      }
  });
  avec(t, 'acier', () => {
    for (const sx of [-1, 1])
      for (const sz of [-1.7, 1.7]) {
        tube(t, new Vector3(sx * 0.9, 0.43, sz), X, 0.23, 0.12, coul(0x9a9a94), 16);
        tube(t, new Vector3(sx * 0.97, 0.43, sz), X, 0.07, 0.04, coul(0x5a5a56), 10);
      }
  });
}

export function creerPickup(couleurPeinture = 0xd6cfc0): { groupe: Group; tourelle: Group } {
  const t = new Tampon();
  dessinerPickup(t, couleurPeinture);
  const sombre = coul(0x2b2b2a);
  const groupe = new Group();
  const caisseMesh = t.creerMaillage();
  groupe.add(caisseMesh);

  // tourelle : mitrailleuse sur affût
  const tourelle = new Group();
  const m = new Tampon();
  avec(m, 'acier', () => {
    tube(m, new Vector3(0, 0.45, 0), Y, 0.05, 0.9, sombre, 10);
    arrondi(m, -0.07, 0.86, -0.35, 0.07, 1.02, 0.25, coul(0x26282b), 0.015);
    tube(m, new Vector3(0, 0.94, -0.85), Z, 0.025, 1.0, coul(0x1e2022), 10);
    tube(m, new Vector3(0, 0.94, -1.38), Z, 0.04, 0.12, coul(0x1e2022), 10);
    // bouclier
    arrondi(m, -0.32, 0.76, -0.27, 0.32, 1.12, -0.23, coul(0x4a4c40), 0.01);
    // poignées
    for (const sx of [-0.09, 0.09]) arrondi(m, sx - 0.015, 0.82, 0.22, sx + 0.015, 0.98, 0.26, sombre, 0.008);
  });
  avec(m, 'metal', () => arrondi(m, 0.08, 0.82, -0.2, 0.26, 0.98, 0.0, coul(0x4a5236), 0.01));
  tourelle.add(m.creerMaillage());
  tourelle.position.set(0, 1.05, 0.9);
  groupe.add(tourelle);
  return { groupe, tourelle };
}

// ---------------- armes à la première personne ----------------

export interface VueArme {
  groupe: Group;
  bouche: Vector3;
  flamme: Mesh;
}

function chargeurCourbe(t: Tampon, z: number, y: number, c: Color) {
  // chargeur incurvé vers l'avant, en tronçons
  let zz = z;
  let yy = y;
  for (let i = 0; i < 7; i++) {
    const a = 0.08 + i * 0.075;
    const q = new Quaternion().setFromAxisAngle(X, a);
    arrondi(t, -0.016, yy - 0.034, zz - 0.034, 0.016, yy, zz + 0.034, c, 0.006, q);
    yy -= 0.03 * Math.cos(a);
    zz -= 0.03 * Math.sin(a);
  }
}

function fusilAssaut(t: Tampon) {
  const acier = coul(0x2a2c30);
  const acier2 = coul(0x3a3d42);
  const bois = coul(0x9a5630);
  avec(t, 'acier', () => {
    // boîte de culasse et couvercle
    arrondi(t, -0.026, -0.036, -0.37, 0.026, 0.022, 0.02, acier, 0.008);
    arrondi(t, -0.024, 0.018, -0.33, 0.024, 0.034, 0.0, acier2, 0.012);
    // canon, bloc de gaz, frein de bouche, guidon
    tube(t, new Vector3(0, 0.0, -0.6), Z, 0.009, 0.46, acier, 10);
    tube(t, new Vector3(0, 0.0, -0.81), Z, 0.014, 0.06, acier2, 10);
    arrondi(t, -0.014, -0.012, -0.64, 0.014, 0.042, -0.6, acier, 0.005);
    tube(t, new Vector3(0, 0.03, -0.5), Z, 0.011, 0.24, acier, 10);
    arrondi(t, -0.012, 0.0, -0.76, 0.012, 0.03, -0.73, acier, 0.004);
    arrondi(t, -0.003, 0.03, -0.75, 0.003, 0.058, -0.745, acier, 0.001);
    // hausse
    arrondi(t, -0.018, 0.03, -0.37, 0.018, 0.048, -0.3, acier2, 0.004);
    // levier d'armement et sélecteur (côté droit)
    tube(t, new Vector3(0.035, 0.004, -0.1), X, 0.007, 0.03, acier2, 8);
    arrondi(t, 0.026, -0.02, -0.25, 0.029, 0.008, -0.06, acier2, 0.002);
    // pontet et détente
    arrondi(t, -0.006, -0.075, -0.13, 0.006, -0.068, -0.05, acier, 0.003);
    arrondi(t, -0.004, -0.07, -0.105, 0.004, -0.036, -0.095, acier2, 0.002);
    chargeurCourbe(t, -0.2, -0.036, coul(0x6a3a1e));
  });
  avec(t, 'bois', () => {
    // garde-main inférieur et supérieur
    arrondi(t, -0.03, -0.04, -0.6, 0.03, 0.012, -0.37, bois, 0.014);
    arrondi(t, -0.022, 0.02, -0.56, 0.022, 0.046, -0.37, bois, 0.011);
    // poignée pistolet inclinée
    const q = new Quaternion().setFromAxisAngle(X, 0.32);
    arrondi(t, -0.018, -0.15, -0.06, 0.018, -0.03, -0.0, bois, 0.012, q);
    // crosse (profil) : du talon de la boîte de culasse vers la plaque de couche
    profil(t, [[0.0, 0.018], [0.3, -0.006], [0.31, -0.11], [0.27, -0.112], [0.02, -0.04]], 0.044, bois, 0.008);
  });
  return new Vector3(0, 0.0, -0.85);
}

function mains(t: Tampon, manches: [number, number, number], peau: number, pistolet: boolean) {
  const p = coul(peau);
  avec(t, 'peau', () => {
    // main droite sur la poignée
    arrondi(t, 0.006, -0.12, -0.11, 0.052, -0.03, -0.02, p, 0.02);
    arrondi(t, -0.02, -0.07, -0.13, 0.02, -0.04, -0.1, p, 0.012);
    if (!pistolet) {
      // main gauche sous le garde-main
      arrondi(t, -0.05, -0.075, -0.56, 0.03, -0.02, -0.46, p, 0.022);
    } else {
      arrondi(t, -0.05, -0.12, -0.11, -0.006, -0.04, -0.03, p, 0.02);
    }
  });
  avec(t, 'tissu', () => {
    tube(t, new Vector3(0.07, -0.13, 0.1), new Vector3(0.25, -0.2, 1), 0.045, 0.34, coul(manches[0]), 10, 0.05);
    if (!pistolet) tube(t, new Vector3(-0.11, -0.13, -0.3), new Vector3(-0.55, -0.25, 1), 0.04, 0.4, coul(manches[1]), 10, 0.048);
    else tube(t, new Vector3(-0.09, -0.13, 0.1), new Vector3(-0.3, -0.2, 1), 0.045, 0.34, coul(manches[1]), 10, 0.05);
  });
}

export function creerVueArme(categorie: string, manches: [number, number, number], peau: number): VueArme {
  const t = new Tampon();
  const acier = coul(0x2a2c30);
  const acier2 = coul(0x3a3d42);
  const polymere = coul(0x3a3832);
  const bois = coul(0x9a5630);
  let bouche = new Vector3(0, 0.0, -0.85);
  switch (categorie) {
    case 'pistolet':
      avec(t, 'acier', () => {
        arrondi(t, -0.016, -0.012, -0.3, 0.016, 0.03, -0.1, acier2, 0.006);
        arrondi(t, -0.015, -0.03, -0.29, 0.015, -0.01, -0.12, acier, 0.005);
        tube(t, new Vector3(0, 0.008, -0.305), Z, 0.006, 0.01, coul(0x111111), 8);
      });
      avec(t, 'lisse', () => arrondi(t, -0.017, -0.13, -0.13, 0.017, -0.02, -0.07, polymere, 0.01, new Quaternion().setFromAxisAngle(X, 0.25)));
      bouche = new Vector3(0, 0.008, -0.31);
      break;
    case 'fusil-pompe':
      avec(t, 'acier', () => {
        tube(t, new Vector3(0, 0.012, -0.42), Z, 0.013, 0.7, acier, 12);
        tube(t, new Vector3(0, -0.018, -0.4), Z, 0.012, 0.56, acier2, 12);
        arrondi(t, -0.025, -0.04, -0.16, 0.025, 0.03, 0.02, acier, 0.008);
      });
      avec(t, 'bois', () => {
        arrondi(t, -0.03, -0.045, -0.58, 0.03, 0.0, -0.4, bois, 0.014);
        profil(t, [[0.0, 0.02], [0.3, 0.0], [0.31, -0.11], [0.27, -0.112], [0.02, -0.04]], 0.044, bois, 0.008);
        arrondi(t, -0.018, -0.14, -0.06, 0.018, -0.03, -0.0, bois, 0.012, new Quaternion().setFromAxisAngle(X, 0.3));
      });
      bouche = new Vector3(0, 0.012, -0.78);
      break;
    case 'sniper':
      avec(t, 'acier', () => {
        tube(t, new Vector3(0, 0.0, -0.6), Z, 0.011, 0.72, acier, 12);
        arrondi(t, -0.024, -0.03, -0.25, 0.024, 0.024, 0.02, acier, 0.008);
        // lunette
        tube(t, new Vector3(0, 0.07, -0.25), Z, 0.022, 0.3, acier2, 16);
        tube(t, new Vector3(0, 0.07, -0.42), Z, 0.03, 0.06, acier2, 16, 0.022);
        tube(t, new Vector3(0, 0.07, -0.08), Z, 0.028, 0.05, acier2, 16, 0.022);
        for (const z of [-0.3, -0.18]) arrondi(t, -0.012, 0.024, z - 0.012, 0.012, 0.05, z + 0.012, acier, 0.003);
      });
      avec(t, 'metal', () => {
        arrondi(t, -0.032, -0.06, -0.55, 0.032, 0.0, -0.25, coul(0x5a5e48), 0.015);
        profil(t, [[0.0, 0.01], [0.32, -0.01], [0.33, -0.12], [0.27, -0.125], [0.02, -0.05]], 0.046, coul(0x5a5e48), 0.01);
        arrondi(t, -0.018, -0.15, -0.06, 0.018, -0.03, -0.0, coul(0x5a5e48), 0.012, new Quaternion().setFromAxisAngle(X, 0.3));
      });
      bouche = new Vector3(0, 0.0, -0.97);
      break;
    case 'mitrailleuse':
      avec(t, 'acier', () => {
        arrondi(t, -0.035, -0.04, -0.4, 0.035, 0.04, 0.02, acier, 0.01);
        tube(t, new Vector3(0, 0.0, -0.66), Z, 0.014, 0.52, acier, 12);
        tube(t, new Vector3(0, 0.0, -0.66), Z, 0.022, 0.3, coul(0x1e2022), 12);
        arrondi(t, -0.06, -0.14, -0.32, 0.06, -0.04, -0.16, coul(0x4a5236), 0.012);
      });
      avec(t, 'lisse', () => {
        profil(t, [[0.0, 0.02], [0.28, 0.0], [0.29, -0.1], [0.25, -0.105], [0.02, -0.04]], 0.05, polymere, 0.01);
        arrondi(t, -0.018, -0.15, -0.06, 0.018, -0.03, -0.0, polymere, 0.012, new Quaternion().setFromAxisAngle(X, 0.3));
      });
      bouche = new Vector3(0, 0.0, -0.93);
      break;
    case 'lance-roquettes':
      avec(t, 'metal', () => {
        tube(t, new Vector3(0, 0.02, -0.3), Z, 0.055, 1.0, coul(0x4f5a3c), 16);
        tube(t, new Vector3(0, 0.02, 0.22), Z, 0.07, 0.08, coul(0x3a4430), 16, 0.055);
      });
      avec(t, 'acier', () => {
        tube(t, new Vector3(0, 0.02, -0.86), Z, 0.075, 0.18, coul(0x5a5a50), 16, 0.03);
        arrondi(t, -0.018, -0.14, -0.3, 0.018, -0.03, -0.22, polymere, 0.01);
        arrondi(t, 0.05, 0.06, -0.3, 0.08, 0.12, -0.2, acier, 0.005);
      });
      bouche = new Vector3(0, 0.02, -0.95);
      break;
    default:
      bouche = fusilAssaut(t);
  }
  mains(t, manches, peau, categorie === 'pistolet');
  const groupe = new Group();
  groupe.add(t.creerMaillage());
  const flamme = new Mesh(new SphereGeometry(categorie === 'lance-roquettes' ? 0.12 : 0.05, 8, 6), new MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9, depthWrite: false }));
  flamme.position.copy(bouche);
  flamme.scale.set(1, 1, 2.2);
  flamme.visible = false;
  groupe.add(flamme);
  return { groupe, bouche, flamme };
}

