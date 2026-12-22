// Fabrication de géométries regroupées : un seul maillage par niveau (ou par
// objet), découpé en « groupes » selon la surface (enduit, tôle, goudron…),
// chacun avec son matériau texturé. Très peu d'appels de dessin, idéal pour
// les téléphones modestes.
import { BufferAttribute, BufferGeometry, Color, Matrix3, Matrix4, Mesh, Vector3 } from 'three';
import { echelleSurface, indexSurface, listeMateriaux, type Surface } from './materiaux';

const tmp = new Vector3();
const tmpN = new Vector3();
const ta = new Vector3();
const tb = new Vector3();
const tc = new Vector3();
const fn = new Vector3();
const bp = new Vector3();
const bn = new Vector3();
const bf = new Vector3();

class Couche {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];
  uv: number[] = [];
}

export class Tampon {
  /** Surface (texture) des prochains éléments ajoutés. */
  surface: Surface = 'lisse';
  /** Assombrit le bas des murs (ombre de contact au sol, « occlusion ambiante »). */
  occlusion = false;
  private couches = new Map<Surface, Couche>();
  /** Transformation appliquée à tout ce qu'on ajoute (objet tourné et placé), ou null. */
  private base: Matrix4 | null = null;
  private baseN = new Matrix3();

  placer(m: Matrix4 | null) {
    this.base = m;
    if (m) this.baseN.getNormalMatrix(m);
  }

  private couche(): Couche {
    let c = this.couches.get(this.surface);
    if (!c) {
      c = new Couche();
      this.couches.set(this.surface, c);
    }
    return c;
  }

  /** Coordonnées de texture « projetées » selon l'orientation de la face (en mètres). */
  private uv(c: Couche, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
    const e = echelleSurface(this.surface);
    const ax = Math.abs(nx);
    const ay = Math.abs(ny);
    const az = Math.abs(nz);
    if (ay >= ax && ay >= az) c.uv.push(x / e, z / e);
    else if (ax >= az) c.uv.push(z / e, y / e);
    else c.uv.push(x / e, y / e);
  }

  private sommet(c: Couche, p: ArrayLike<number>, n: ArrayLike<number>, col: Color, f: ArrayLike<number>) {
    if (this.base) {
      bp.set(p[0], p[1], p[2]).applyMatrix4(this.base);
      bn.set(n[0], n[1], n[2]).applyMatrix3(this.baseN).normalize();
      bf.set(f[0], f[1], f[2]).applyMatrix3(this.baseN).normalize();
      p = [bp.x, bp.y, bp.z];
      n = [bn.x, bn.y, bn.z];
      f = [bf.x, bf.y, bf.z];
    }
    c.pos.push(p[0], p[1], p[2]);
    c.nor.push(n[0], n[1], n[2]);
    let k = 1;
    if (this.occlusion) k = 0.68 + 0.32 * Math.min(1, Math.max(0, p[1]) / 2.4);
    c.col.push(col.r * k, col.g * k, col.b * k);
    this.uv(c, p[0], p[1], p[2], f[0], f[1], f[2]);
  }

  private tri(a: number[], b: number[], c: number[], n: number[], col: Color) {
    const k = this.couche();
    this.sommet(k, a, n, col, n);
    this.sommet(k, b, n, col, n);
    this.sommet(k, c, n, col, n);
  }
  private quad(a: number[], b: number[], c: number[], d: number[], n: number[], col: Color) {
    this.tri(a, b, c, n, col);
    this.tri(a, c, d, n, col);
  }

  /** Boîte alignée sur les axes. `sansDessous` évite une face invisible. */
  boite(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, couleur: Color, sansDessous = true) {
    const haut = couleur.clone().multiplyScalar(1.04);
    const cote = couleur;
    this.quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], haut);
    if (!sansDessous) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], cote);
    this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], cote);
    this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], cote);
    this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], cote);
    this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], cote);
  }

  /** Ajoute une géométrie Three.js quelconque (transformée, colorée). */
  geometrie(g: BufferGeometry, m: Matrix4, couleur: Color) {
    const src = g.index ? g.toNonIndexed() : g;
    const p = src.getAttribute('position');
    // on garde les normales lisses d'origine (cylindres, sphères) si elles existent
    if (!src.getAttribute('normal')) src.computeVertexNormals();
    const n = src.getAttribute('normal');
    const nm = new Matrix4().copy(m).invert().transpose();
    const k = this.couche();
    const pts: number[][] = [];
    const nrs: number[][] = [];
    for (let i = 0; i < p.count; i++) {
      tmp.fromBufferAttribute(p, i).applyMatrix4(m);
      tmpN.fromBufferAttribute(n, i).transformDirection(nm);
      pts.push([tmp.x, tmp.y, tmp.z]);
      nrs.push([tmpN.x, tmpN.y, tmpN.z]);
      if (pts.length === 3) {
        // normale de la face pour la projection de texture
        ta.fromArray(pts[0]);
        tb.fromArray(pts[1]);
        tc.fromArray(pts[2]);
        fn.subVectors(tc, tb).cross(tmp.subVectors(ta, tb)).normalize();
        const f = [fn.x, fn.y, fn.z];
        for (let j = 0; j < 3; j++) this.sommet(k, pts[j], nrs[j], couleur, f);
        pts.length = 0;
        nrs.length = 0;
      }
    }
    if (src !== g) src.dispose();
  }

  vide() {
    for (const c of this.couches.values()) if (c.pos.length) return false;
    return true;
  }

  /** Géométrie unique, avec un groupe par surface (index du matériau = ordre de SURFACES). */
  creerGeometrie(): BufferGeometry {
    const cles = [...this.couches.keys()].sort((a, b) => indexSurface(a) - indexSurface(b));
    let total = 0;
    for (const c of cles) total += this.couches.get(c)!.pos.length / 3;
    const pos = new Float32Array(total * 3);
    const nor = new Float32Array(total * 3);
    const col = new Float32Array(total * 3);
    const uv = new Float32Array(total * 2);
    const g = new BufferGeometry();
    let debut = 0;
    for (const s of cles) {
      const c = this.couches.get(s)!;
      const nb = c.pos.length / 3;
      if (!nb) continue;
      pos.set(c.pos, debut * 3);
      nor.set(c.nor, debut * 3);
      col.set(c.col, debut * 3);
      uv.set(c.uv, debut * 2);
      g.addGroup(debut, nb, indexSurface(s));
      debut += nb;
    }
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('normal', new BufferAttribute(nor, 3));
    g.setAttribute('color', new BufferAttribute(col, 3));
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.computeBoundingSphere();
    return g;
  }

  creerMaillage(): Mesh {
    return new Mesh(this.creerGeometrie(), listeMateriaux());
  }
}

/** Variation légère d'une couleur. */
export function varier(c: Color, alea: () => number, ampleur = 0.08): Color {
  const k = 1 + (alea() * 2 - 1) * ampleur;
  return c.clone().multiplyScalar(k);
}

export const coul = (hex: number) => new Color(hex);
