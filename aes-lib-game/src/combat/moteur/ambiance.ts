// Ciel, lumière, brouillard et météo : jour, nuit, harmattan, tempête, pluie.
import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
  type Scene,
  type Vector3,
} from 'three';

export type Meteo = 'clair' | 'harmattan' | 'tempete' | 'pluie';
export type Moment = 'jour' | 'nuit' | 'aube';

export interface Ambiance {
  meteo: Meteo;
  moment: Moment;
}

interface Reglage {
  cielHaut: number;
  cielBas: number;
  brouillard: number;
  densite: number;
  soleil: number;
  intensiteSoleil: number;
  hemiCiel: number;
  hemiSol: number;
  intensiteHemi: number;
  visibilite: number;
  vent: number;
}

export function reglageAmbiance(a: Ambiance): Reglage {
  let r: Reglage = { cielHaut: 0x5f95d0, cielBas: 0xd9cdb0, brouillard: 0xcfc2a2, densite: 0.0075, soleil: 0xfff0d6, intensiteSoleil: 2.6, hemiCiel: 0xcfe2ff, hemiSol: 0x8a5a3a, intensiteHemi: 1.5, visibilite: 85, vent: 0 };
  if (a.meteo === 'harmattan') r = { ...r, cielHaut: 0xc4a77c, cielBas: 0xd9bf94, brouillard: 0xcdb08a, densite: 0.02, soleil: 0xffe3b8, intensiteSoleil: 1.8, hemiCiel: 0xf0dcc0, intensiteHemi: 1.7, visibilite: 50, vent: 0.45 };
  if (a.meteo === 'tempete') r = { ...r, cielHaut: 0xa8865a, cielBas: 0xb8925e, brouillard: 0xb08a5c, densite: 0.038, soleil: 0xffd8a0, intensiteSoleil: 1.2, hemiCiel: 0xe0c098, intensiteHemi: 1.6, visibilite: 30, vent: 1 };
  if (a.meteo === 'pluie') r = { ...r, cielHaut: 0x5d6873, cielBas: 0x8c949b, brouillard: 0x7f878e, densite: 0.016, soleil: 0xdde4ea, intensiteSoleil: 1.1, hemiCiel: 0xb8c4cc, intensiteHemi: 1.5, visibilite: 55, vent: 0.3 };
  if (a.moment === 'nuit') {
    r = { ...r, cielHaut: 0x070d1a, cielBas: 0x18243a, brouillard: 0x101a2a, densite: Math.max(r.densite, 0.018), soleil: 0x9fb4e0, intensiteSoleil: 0.55, hemiCiel: 0x4a5f8a, hemiSol: 0x2a2420, intensiteHemi: 0.75, visibilite: Math.min(r.visibilite, 38) };
  }
  if (a.moment === 'aube') r = { ...r, cielHaut: 0x6a7fae, cielBas: 0xf0a070, soleil: 0xffc890, intensiteSoleil: 1.9 };
  return r;
}

export class Decor {
  readonly reglage: Reglage;
  readonly soleil: DirectionalLight;
  private pluie: LineSegments | null = null;
  private ciel: Mesh;

  constructor(scene: Scene, a: Ambiance, ombres: boolean) {
    const r = (this.reglage = reglageAmbiance(a));
    scene.background = new Color(r.brouillard);
    scene.fog = new FogExp2(r.brouillard, r.densite);
    const hemi = new HemisphereLight(r.hemiCiel, r.hemiSol, r.intensiteHemi);
    scene.add(hemi);
    this.soleil = new DirectionalLight(r.soleil, r.intensiteSoleil);
    this.soleil.position.set(40, 70, 25);
    if (ombres) {
      this.soleil.castShadow = true;
      this.soleil.shadow.mapSize.set(1024, 1024);
      const s = this.soleil.shadow.camera;
      s.left = s.bottom = -40;
      s.right = s.top = 40;
      s.near = 1;
      s.far = 200;
      this.soleil.shadow.bias = -0.0008;
    }
    scene.add(this.soleil, this.soleil.target);
    // dôme du ciel en dégradé
    // rayon inférieur au plan lointain de la caméra (320 m), sinon le dôme est coupé
    const R = 280;
    const g = new SphereGeometry(R, 16, 10);
    const p = g.getAttribute('position');
    const couleurs = new Float32Array(p.count * 3);
    const haut = new Color(r.cielHaut);
    const bas = new Color(r.cielBas);
    const c = new Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) / R;
      c.lerpColors(bas, haut, Math.max(0, Math.min(1, y * 1.6)));
      couleurs.set([c.r, c.g, c.b], i * 3);
    }
    g.setAttribute('color', new BufferAttribute(couleurs, 3));
    this.ciel = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false }));
    this.ciel.renderOrder = -1;
    scene.add(this.ciel);
    if (a.moment !== 'nuit' && a.meteo === 'clair') {
      const soleil = new Mesh(new SphereGeometry(12, 10, 8), new MeshBasicMaterial({ color: 0xfff6dc, fog: false }));
      soleil.position.set(110, 190, 70);
      this.ciel.add(soleil);
    }
    if (a.moment === 'nuit') {
      const lune = new Mesh(new SphereGeometry(8, 10, 8), new MeshBasicMaterial({ color: 0xe8ecf4, fog: false }));
      lune.position.set(-100, 180, -80);
      this.ciel.add(lune);
    }
    if (a.meteo === 'pluie') {
      const n = 700;
      const pos = new Float32Array(n * 6);
      for (let i = 0; i < n; i++) {
        const x = (Math.random() - 0.5) * 40;
        const y = Math.random() * 20;
        const z = (Math.random() - 0.5) * 40;
        pos.set([x, y, z, x + 0.05, y - 0.6, z], i * 6);
      }
      const gp = new BufferGeometry();
      gp.setAttribute('position', new BufferAttribute(pos, 3));
      this.pluie = new LineSegments(gp, new LineBasicMaterial({ color: 0xaab8c4, transparent: true, opacity: 0.55 }));
      this.pluie.frustumCulled = false;
      scene.add(this.pluie);
    }
  }

  suivre(camera: Vector3, dt: number) {
    this.ciel.position.set(camera.x, 0, camera.z);
    this.soleil.position.set(camera.x + 40, 70, camera.z + 25);
    this.soleil.target.position.set(camera.x, 0, camera.z);
    if (this.pluie) {
      const p = this.pluie.geometry.getAttribute('position') as BufferAttribute;
      const a = p.array as Float32Array;
      for (let i = 0; i < a.length; i += 6) {
        a[i + 1] -= dt * 22;
        a[i + 4] -= dt * 22;
        if (a[i + 4] < 0) {
          a[i + 1] += 20;
          a[i + 4] += 20;
        }
      }
      p.needsUpdate = true;
      this.pluie.position.set(camera.x, 0, camera.z);
    }
  }
}
