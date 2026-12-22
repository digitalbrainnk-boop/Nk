// Arbres réalistes générés : tronc et branches texturés (écorce photographiée),
// feuillage en cartes de feuilles photographiées qui bougent au vent.
// Algorithme adapté de « ez-tree » (licence MIT, © 2024 Daniel Greenheck,
// https://github.com/dgreenheck/ez-tree), réécrit en TypeScript.
// Les arbres identiques sont dessinés « en instances » : un seul appel de
// dessin par variante, quel que soit le nombre d'arbres.
import {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Vector3,
} from 'three';
import { materiauEcorce, materiauFeuilles } from './materiaux';

export type EspeceArbre = 'neem' | 'manguier' | 'acacia' | 'buisson';

interface Niveaux {
  [niveau: number]: number;
}

interface Parametres {
  niveaux: number;
  angle: Niveaux;
  enfants: Niveaux;
  force: number;
  noueux: Niveaux;
  longueur: Niveaux;
  rayon: Niveaux;
  sections: Niveaux;
  segments: Niveaux;
  debut: Niveaux;
  effilement: Niveaux;
  torsion: Niveaux;
  feuilles: { angle: number; nombre: number; debut: number; taille: number; variation: number };
  /** Hauteur finale voulue (mètres). */
  hauteur: number;
  ecorce: 1 | 2;
  typeFeuilles: 'neem' | 'larges';
  teinte: number;
  /** Aplatissement vertical du houppier (acacia). */
  aplatir?: number;
}

const ESPECES: Record<EspeceArbre, Parametres> = {
  // Neem (Azadirachta) : très commun dans les rues de Ouagadougou.
  neem: {
    niveaux: 3,
    angle: { 1: 48, 2: 70, 3: 60 },
    enfants: { 0: 6, 1: 3, 2: 2 },
    force: -0.05,
    noueux: { 0: 0.04, 1: 0.25, 2: 0.2, 3: 0.09 },
    longueur: { 0: 40, 1: 26, 2: 9.5, 3: 4.6 },
    rayon: { 0: 2, 1: 0.63, 2: 0.76, 3: 0.7 },
    sections: { 0: 6, 1: 4, 2: 3, 3: 2 },
    segments: { 0: 8, 1: 4, 2: 3, 3: 3 },
    debut: { 1: 0.3, 2: 0.3, 3: 0 },
    effilement: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    torsion: { 0: 0.09, 1: -0.07, 2: 0, 3: 0 },
    feuilles: { angle: 55, nombre: 5, debut: 0, taille: 5.4, variation: 0.45 },
    hauteur: 8.5,
    ecorce: 2,
    typeFeuilles: 'neem',
    teinte: 0xe4f0d0,
  },
  // Manguier : houppier dense et sombre, grandes feuilles.
  manguier: {
    niveaux: 3,
    angle: { 1: 56, 2: 45, 3: 32 },
    enfants: { 0: 7, 1: 3, 2: 2 },
    force: -0.02,
    noueux: { 0: -0.04, 1: 0.16, 2: -0.06, 3: 0.09 },
    longueur: { 0: 30, 1: 27, 2: 15, 3: 7 },
    rayon: { 0: 2.6, 1: 0.69, 2: 0.69, 3: 1.1 },
    sections: { 0: 6, 1: 4, 2: 3, 3: 2 },
    segments: { 0: 8, 1: 4, 2: 3, 3: 3 },
    debut: { 1: 0.4, 2: 0.1, 3: 0 },
    effilement: { 0: 0.73, 1: 0.42, 2: 0.69, 3: 0.75 },
    torsion: { 0: -0.23, 1: 0.42, 2: 0, 3: 0 },
    feuilles: { angle: 36, nombre: 4, debut: 0.1, taille: 8.5, variation: 0.4 },
    hauteur: 9,
    ecorce: 1,
    typeFeuilles: 'larges',
    teinte: 0xb4c8a0,
  },
  // Acacia du Sahel : tronc tordu, houppier plat en parasol, feuillage clairsemé.
  acacia: {
    niveaux: 3,
    angle: { 1: 62, 2: 48, 3: 40 },
    enfants: { 0: 5, 1: 3, 2: 2 },
    force: 0.02,
    noueux: { 0: 0.12, 1: 0.2, 2: 0.25, 3: 0.1 },
    longueur: { 0: 22, 1: 24, 2: 10, 3: 5 },
    rayon: { 0: 1.6, 1: 0.6, 2: 0.7, 3: 0.7 },
    sections: { 0: 6, 1: 5, 2: 4, 3: 2 },
    segments: { 0: 7, 1: 4, 2: 3, 3: 3 },
    debut: { 1: 0.55, 2: 0.3, 3: 0 },
    effilement: { 0: 0.6, 1: 0.7, 2: 0.7, 3: 0.7 },
    torsion: { 0: 0.2, 1: 0.1, 2: 0, 3: 0 },
    feuilles: { angle: 80, nombre: 5, debut: 0.2, taille: 5.5, variation: 0.4 },
    hauteur: 6,
    ecorce: 2,
    typeFeuilles: 'neem',
    teinte: 0xd8d8a8,
    aplatir: 0.55,
  },
  buisson: {
    niveaux: 2,
    angle: { 1: 22, 2: 62, 3: 60 },
    enfants: { 0: 6, 1: 3, 2: 2 },
    force: -0.02,
    noueux: { 0: 0.11, 1: 0.09, 2: 0.05, 3: 0.09 },
    longueur: { 0: 0.1, 1: 15, 2: 5.6, 3: 4.6 },
    rayon: { 0: 0.58, 1: 0.95, 2: 0.76, 3: 0.7 },
    sections: { 0: 3, 1: 4, 2: 4, 3: 3 },
    segments: { 0: 4, 1: 4, 2: 3, 3: 3 },
    debut: { 1: 0.53, 2: 0.33, 3: 0 },
    effilement: { 0: 0.7, 1: 0.7, 2: 0.7, 3: 0.7 },
    torsion: { 0: 0.3, 1: -0.07, 2: 0, 3: 0 },
    feuilles: { angle: 55, nombre: 5, debut: 0, taille: 5, variation: 0.5 },
    hauteur: 1.4,
    ecorce: 2,
    typeFeuilles: 'neem',
    teinte: 0xd0dcc0,
  },
};

/** Générateur pseudo-aléatoire de ez-tree (reproductible). */
class Alea {
  private w: number;
  private z: number;
  constructor(graine: number) {
    this.w = (123456789 + graine) & 0xffffffff;
    this.z = (987654321 - graine) & 0xffffffff;
  }
  /** Nombre entre min et max. */
  n(max = 1, min = 0) {
    this.z = (36969 * (this.z & 65535) + (this.z >> 16)) & 0xffffffff;
    this.w = (18000 * (this.w & 65535) + (this.w >> 16)) & 0xffffffff;
    const r = (((this.z << 16) + (this.w & 65535)) >>> 0) / 4294967296;
    return (max - min) * r + min;
  }
}

interface Branche {
  origine: Vector3;
  orientation: Euler;
  longueur: number;
  rayon: number;
  niveau: number;
  sections: number;
  segments: number;
}

interface Section {
  origine: Vector3;
  orientation: Euler;
  rayon: number;
}

const HAUT = new Vector3(0, 1, 0);
const AXE_X = new Vector3(1, 0, 0);

/** Génère la géométrie d'un arbre (branches + feuilles), en mètres. */
export function genererArbre(espece: EspeceArbre, graine: number): { branches: BufferGeometry; feuilles: BufferGeometry } {
  const p = ESPECES[espece];
  const rng = new Alea(graine);
  const bv: number[] = [];
  const bn: number[] = [];
  const buv: number[] = [];
  const bi: number[] = [];
  const fv: number[] = [];
  const fuv: number[] = [];
  const fi: number[] = [];
  const file: Branche[] = [
    { origine: new Vector3(), orientation: new Euler(), longueur: p.longueur[0], rayon: p.rayon[0], niveau: 0, sections: p.sections[0], segments: p.segments[0] },
  ];
  const qForce = new Quaternion().setFromUnitVectors(HAUT, HAUT);

  const feuille = (origine: Vector3, orientation: Euler) => {
    const t = p.feuilles.taille * (1 + rng.n(p.feuilles.variation, -p.feuilles.variation));
    for (const rot of [0, Math.PI / 2]) {
      let i = fv.length / 3;
      const coins = [
        new Vector3(-t / 2, t, 0),
        new Vector3(-t / 2, 0, 0),
        new Vector3(t / 2, 0, 0),
        new Vector3(t / 2, t, 0),
      ].map((v) => v.applyEuler(new Euler(0, rot, 0)).applyEuler(orientation).add(origine));
      for (const c of coins) fv.push(c.x, c.y, c.z);
      fuv.push(0, 1, 0, 0, 1, 0, 1, 1);
      fi.push(i, i + 1, i + 2, i, i + 2, i + 3);
      i += 4;
    }
  };

  const interpoler = (sections: Section[], debut: number) => {
    const t = rng.n(1, debut);
    const k = Math.floor(t * (sections.length - 1));
    const a = sections[k];
    const b = sections[Math.min(k + 1, sections.length - 1)];
    const alpha = (t - k / (sections.length - 1)) / (1 / (sections.length - 1));
    const origine = new Vector3().lerpVectors(a.origine, b.origine, alpha);
    const qa = new Quaternion().setFromEuler(a.orientation);
    const qb = new Quaternion().setFromEuler(b.orientation);
    const orientation = new Euler().setFromQuaternion(qb.slerp(qa, alpha));
    return { t, origine, orientation, a, b, alpha };
  };

  while (file.length) {
    const br = file.shift()!;
    const depart = bv.length / 3;
    const orientation = br.orientation.clone();
    const origine = br.origine.clone();
    const longSection = br.longueur / br.sections;
    const sections: Section[] = [];
    const tour = 2 * Math.PI * Math.max(0.3, br.rayon);
    // les brindilles du dernier niveau sont cachées par les feuilles : on ne les dessine pas
    const dessiner = br.niveau < p.niveaux || p.niveaux < 2;
    for (let i = 0; i <= br.sections; i++) {
      let r = br.rayon;
      if (i === br.sections && br.niveau === p.niveaux) r = 0.001;
      else r *= 1 - p.effilement[br.niveau] * (i / br.sections);
      const v = (i * longSection) / tour;
      for (let j = 0; j <= br.segments && dessiner; j++) {
        const ang = (2 * Math.PI * (j % br.segments)) / br.segments;
        const n = new Vector3(Math.cos(ang), 0, Math.sin(ang)).applyEuler(orientation).normalize();
        const s = n.clone().multiplyScalar(r).add(origine);
        bv.push(s.x, s.y, s.z);
        bn.push(n.x, n.y, n.z);
        buv.push(j / br.segments, v);
      }
      sections.push({ origine: origine.clone(), orientation: orientation.clone(), rayon: r });
      origine.add(new Vector3(0, longSection, 0).applyEuler(orientation));
      const g = Math.max(1, 1 / Math.sqrt(Math.max(r, 0.01))) * p.noueux[br.niveau];
      orientation.x += rng.n(g, -g);
      orientation.z += rng.n(g, -g);
      const q = new Quaternion().setFromEuler(orientation);
      q.multiply(new Quaternion().setFromAxisAngle(HAUT, p.torsion[br.niveau]));
      q.rotateTowards(qForce, p.force / Math.max(r, 0.01));
      orientation.setFromQuaternion(q);
    }
    const N = br.segments + 1;
    for (let i = 0; i < br.sections && dessiner; i++)
      for (let j = 0; j < br.segments; j++) {
        const v1 = depart + i * N + j;
        const v2 = v1 + 1;
        bi.push(v1, v1 + N, v2, v2, v1 + N, v2 + N);
      }
    const derniere = sections[sections.length - 1];
    if (br.niveau < p.niveaux) {
      // branche terminale qui prolonge la branche mère
      file.push({ origine: derniere.origine, orientation: derniere.orientation, longueur: p.longueur[br.niveau + 1], rayon: derniere.rayon, niveau: br.niveau + 1, sections: br.sections, segments: br.segments });
      const niv = br.niveau + 1;
      const decal = rng.n();
      const n = p.enfants[br.niveau];
      for (let i = 0; i < n; i++) {
        const { origine: o, orientation: po, a, b, alpha } = interpoler(sections, p.debut[niv]);
        const rayon = p.rayon[niv] * ((1 - alpha) * a.rayon + alpha * b.rayon);
        const q1 = new Quaternion().setFromAxisAngle(AXE_X, (p.angle[niv] * Math.PI) / 180);
        const q2 = new Quaternion().setFromAxisAngle(HAUT, 2 * Math.PI * (decal + i / n));
        const q3 = new Quaternion().setFromEuler(po);
        file.push({ origine: o, orientation: new Euler().setFromQuaternion(q3.multiply(q2.multiply(q1))), longueur: p.longueur[niv], rayon, niveau: niv, sections: p.sections[niv], segments: p.segments[niv] });
      }
    } else {
      feuille(derniere.origine, derniere.orientation);
      const decal = rng.n();
      const n = p.feuilles.nombre;
      for (let i = 0; i < n; i++) {
        const { origine: o, orientation: po } = interpoler(sections, p.feuilles.debut);
        const q1 = new Quaternion().setFromAxisAngle(AXE_X, (p.feuilles.angle * Math.PI) / 180);
        const q2 = new Quaternion().setFromAxisAngle(HAUT, 2 * Math.PI * (decal + i / n));
        const q3 = new Quaternion().setFromEuler(po);
        feuille(o, new Euler().setFromQuaternion(q3.multiply(q2.multiply(q1))));
      }
    }
  }

  const branches = new BufferGeometry();
  branches.setAttribute('position', new BufferAttribute(new Float32Array(bv), 3));
  branches.setAttribute('normal', new BufferAttribute(new Float32Array(bn), 3));
  branches.setAttribute('uv', new BufferAttribute(new Float32Array(buv), 2));
  branches.setIndex(bi);
  const feuilles = new BufferGeometry();
  feuilles.setAttribute('position', new BufferAttribute(new Float32Array(fv), 3));
  feuilles.setAttribute('uv', new BufferAttribute(new Float32Array(fuv), 2));
  feuilles.setIndex(fi);

  // mise à l'échelle : hauteur voulue en mètres, houppier éventuellement aplati
  const boite = new Box3().setFromBufferAttribute(branches.getAttribute('position') as BufferAttribute);
  boite.union(new Box3().setFromBufferAttribute(feuilles.getAttribute('position') as BufferAttribute));
  const k = p.hauteur / Math.max(0.01, boite.max.y);
  const m = new Matrix4().makeScale(k, k * (p.aplatir ? 1 : 1), k);
  branches.applyMatrix4(m);
  feuilles.applyMatrix4(m);
  if (p.aplatir) {
    // tasse le haut du houppier pour l'effet « parasol »
    const seuil = p.hauteur * 0.45;
    for (const g of [branches, feuilles]) {
      const pos = g.getAttribute('position') as BufferAttribute;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y > seuil) pos.setY(i, seuil + (y - seuil) * p.aplatir);
      }
    }
  }
  feuilles.computeVertexNormals();
  // normales du feuillage orientées vers l'extérieur du houppier : éclairage plus doux et crédible
  const centre = new Box3().setFromBufferAttribute(feuilles.getAttribute('position') as BufferAttribute).getCenter(new Vector3());
  const pos = feuilles.getAttribute('position') as BufferAttribute;
  const nor = feuilles.getAttribute('normal') as BufferAttribute;
  const d = new Vector3();
  for (let i = 0; i < pos.count; i++) {
    d.set(pos.getX(i) - centre.x, (pos.getY(i) - centre.y) * 0.6 + 0.4, pos.getZ(i) - centre.z).normalize();
    nor.setXYZ(i, d.x, d.y, d.z);
  }
  branches.computeBoundingSphere();
  feuilles.computeBoundingSphere();
  return { branches, feuilles };
}

export interface ArbrePlace {
  x: number;
  z: number;
  taille: number;
  espece: EspeceArbre;
}

const cache = new Map<string, { branches: BufferGeometry; feuilles: BufferGeometry }>();
const VARIANTES = 3;

/** Construit toute la végétation d'un niveau (instances regroupées par variante). */
export function creerVegetation(arbres: ArbrePlace[], ombres: boolean, alea: () => number): Group {
  const groupe = new Group();
  groupe.name = 'vegetation';
  const parVariante = new Map<string, Matrix4[]>();
  const q = new Quaternion();
  const s = new Vector3();
  const t = new Vector3();
  for (const a of arbres) {
    const v = Math.floor(alea() * VARIANTES);
    const cle = `${a.espece}:${v}`;
    let liste = parVariante.get(cle);
    if (!liste) parVariante.set(cle, (liste = []));
    const e = a.taille * (0.85 + alea() * 0.3);
    q.setFromAxisAngle(HAUT, alea() * Math.PI * 2);
    liste.push(new Matrix4().compose(t.set(a.x, -0.05, a.z), q, s.set(e, e * (0.9 + alea() * 0.2), e)));
  }
  for (const [cle, matrices] of parVariante) {
    const [espece, v] = cle.split(':') as [EspeceArbre, string];
    let g = cache.get(cle);
    if (!g) {
      g = genererArbre(espece, 1000 + Number(v) * 7919);
      cache.set(cle, g);
    }
    const p = ESPECES[espece];
    const tronc = new InstancedMesh(g.branches, materiauEcorce(p.ecorce), matrices.length);
    const feuilles = new InstancedMesh(g.feuilles, materiauFeuilles(p.typeFeuilles, p.teinte), matrices.length);
    matrices.forEach((m, i) => {
      tronc.setMatrixAt(i, m);
      feuilles.setMatrixAt(i, m);
    });
    for (const im of [tronc, feuilles]) {
      im.castShadow = ombres;
      im.receiveShadow = ombres;
      im.computeBoundingSphere();
      groupe.add(im);
    }
  }
  return groupe;
}
