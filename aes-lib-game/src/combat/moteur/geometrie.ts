// Fabrication de géométries low-poly regroupées (un seul maillage par
// niveau : très peu d'appels de dessin, idéal pour les téléphones modestes).
import { BufferAttribute, BufferGeometry, Color, Matrix4, Mesh, Vector3, type Material } from 'three';

const tmp = new Vector3();
const tmpN = new Vector3();

export class Tampon {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];

  private tri(a: number[], b: number[], c: number[], n: number[], col: Color) {
    this.pos.push(...a, ...b, ...c);
    this.nor.push(...n, ...n, ...n);
    for (let i = 0; i < 3; i++) this.col.push(col.r, col.g, col.b);
  }
  private quad(a: number[], b: number[], c: number[], d: number[], n: number[], col: Color) {
    this.tri(a, b, c, n, col);
    this.tri(a, c, d, n, col);
  }

  /** Boîte alignée sur les axes. `sansDessous` évite une face invisible. */
  boite(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, couleur: Color, sansDessous = true) {
    const haut = couleur.clone().multiplyScalar(1.06);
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
    src.computeVertexNormals();
    const n = src.getAttribute('normal');
    const nm = new Matrix4().copy(m).invert().transpose();
    for (let i = 0; i < p.count; i++) {
      tmp.fromBufferAttribute(p, i).applyMatrix4(m);
      tmpN.fromBufferAttribute(n, i).transformDirection(nm);
      this.pos.push(tmp.x, tmp.y, tmp.z);
      this.nor.push(tmpN.x, tmpN.y, tmpN.z);
      this.col.push(couleur.r, couleur.g, couleur.b);
    }
    if (src !== g) src.dispose();
  }

  vide() {
    return this.pos.length === 0;
  }

  creerGeometrie(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3));
    g.computeBoundingSphere();
    return g;
  }

  creerMaillage(materiau: Material): Mesh {
    return new Mesh(this.creerGeometrie(), materiau);
  }
}

/** Variation légère d'une couleur (aspect « peint à la main »). */
export function varier(c: Color, alea: () => number, ampleur = 0.08): Color {
  const k = 1 + (alea() * 2 - 1) * ampleur;
  return c.clone().multiplyScalar(k);
}

export const coul = (hex: number) => new Color(hex);
