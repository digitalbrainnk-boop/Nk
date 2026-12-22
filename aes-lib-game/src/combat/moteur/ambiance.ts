// Ciel, lumière, brouillard et météo : jour, nuit, aube, harmattan, tempête, pluie.
// Le ciel est calculé (dégradé physique simplifié, halo et disque du soleil) et
// sert aussi d'« environnement » : il éclaire et se reflète sur les matériaux
// (carrosseries, vitres, eau des marigots), avec le rebond rouge de la latérite.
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
  PMREMGenerator,
  Points,
  PointsMaterial,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Texture,
  type WebGLRenderer,
} from 'three';

export type Meteo = 'clair' | 'harmattan' | 'tempete' | 'pluie';
export type Moment = 'jour' | 'nuit' | 'aube';

export interface Ambiance {
  meteo: Meteo;
  moment: Moment;
}

interface Reglage {
  zenith: number;
  horizon: number;
  /** Couleur du sol vue dans le ciel (rebond de lumière). */
  solCiel: number;
  brouillard: number;
  densite: number;
  soleil: number;
  intensiteSoleil: number;
  /** Hauteur du soleil (radians) et direction (azimut). */
  elevation: number;
  azimut: number;
  halo: number;
  disque: number;
  hemiCiel: number;
  hemiSol: number;
  intensiteHemi: number;
  /** Lumière d'environnement (matériaux réalistes). */
  environnement: number;
  exposition: number;
  visibilite: number;
  vent: number;
}

export function reglageAmbiance(a: Ambiance): Reglage {
  // Saison sèche au Burkina Faso : ciel bleu profond, horizon pâle, soleil haut et franc.
  let r: Reglage = {
    zenith: 0x2c68c0,
    horizon: 0xc4d8ea,
    solCiel: 0x8a6a56,
    brouillard: 0xc8d6e2,
    densite: 0.0052,
    soleil: 0xfff3e0,
    intensiteSoleil: 2.4,
    elevation: 0.95,
    azimut: 0.6,
    halo: 1,
    disque: 40,
    hemiCiel: 0xbcd4f0,
    hemiSol: 0x8a6a58,
    intensiteHemi: 1.25,
    environnement: 0.8,
    exposition: 0.85,
    visibilite: 90,
    vent: 0,
  };
  if (a.meteo === 'harmattan')
    r = { ...r, zenith: 0x8fa0b0, horizon: 0xd8c6a2, solCiel: 0xa07050, brouillard: 0xd0b890, densite: 0.017, soleil: 0xffe4b8, intensiteSoleil: 2.3, halo: 2.2, disque: 12, hemiCiel: 0xeadcc4, intensiteHemi: 1.5, environnement: 0.7, visibilite: 55, vent: 0.45 };
  if (a.meteo === 'tempete')
    r = { ...r, zenith: 0x9a805c, horizon: 0xb8925e, solCiel: 0x8a6440, brouillard: 0xb08a5c, densite: 0.035, soleil: 0xffd8a0, intensiteSoleil: 1.4, halo: 3, disque: 4, hemiCiel: 0xe0c098, intensiteHemi: 1.6, environnement: 0.8, visibilite: 30, vent: 1 };
  if (a.meteo === 'pluie')
    r = { ...r, zenith: 0x4c5864, horizon: 0x8c949b, solCiel: 0x5a4a40, brouillard: 0x7f878e, densite: 0.015, soleil: 0xdde4ea, intensiteSoleil: 1.0, halo: 0.6, disque: 0, hemiCiel: 0xb8c4cc, intensiteHemi: 1.6, environnement: 0.9, visibilite: 55, vent: 0.3 };
  if (a.moment === 'nuit') {
    r = {
      ...r,
      zenith: 0x050a16,
      horizon: 0x16223a,
      solCiel: 0x120f0c,
      brouillard: 0x0e1726,
      densite: Math.max(r.densite, 0.016),
      soleil: 0x9fb4e0,
      intensiteSoleil: 0.5,
      elevation: 0.9,
      azimut: -2.2,
      halo: 0.25,
      disque: 3,
      hemiCiel: 0x4a5f8a,
      hemiSol: 0x2a2420,
      intensiteHemi: 0.6,
      environnement: 0.35,
      exposition: 1.15,
      visibilite: Math.min(r.visibilite, 38),
    };
  }
  if (a.moment === 'aube') r = { ...r, zenith: 0x4a68a8, horizon: 0xf0a878, soleil: 0xffc890, intensiteSoleil: 2.4, elevation: 0.2, azimut: 1.4, halo: 1.8 };
  return r;
}

const SOMMETS = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENTS = /* glsl */ `
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 solCiel;
uniform vec3 soleilCouleur;
uniform vec3 soleilDir;
uniform float halo;
uniform float disque;
varying vec3 vDir;
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 c;
  if (h >= 0.0) {
    c = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.42));
  } else {
    c = mix(horizon, solCiel, clamp(-h * 5.0, 0.0, 1.0));
  }
  float cs = max(dot(d, soleilDir), 0.0);
  c += soleilCouleur * halo * (pow(cs, 5.0) * 0.18 + pow(cs, 90.0) * 0.5);
  c += soleilCouleur * smoothstep(0.99955, 0.9998, cs) * disque;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function materiauCiel(r: Reglage, dirSoleil: Vector3) {
  return new ShaderMaterial({
    uniforms: {
      zenith: { value: new Color(r.zenith) },
      horizon: { value: new Color(r.horizon) },
      solCiel: { value: new Color(r.solCiel) },
      soleilCouleur: { value: new Color(r.soleil) },
      soleilDir: { value: dirSoleil },
      halo: { value: r.halo },
      disque: { value: r.disque },
    },
    vertexShader: SOMMETS,
    fragmentShader: FRAGMENTS,
    side: BackSide,
    depthWrite: false,
    fog: false,
  });
}

export class Decor {
  readonly reglage: Reglage;
  readonly soleil: DirectionalLight;
  readonly hemi: HemisphereLight;
  /** Direction vers le soleil (ou la lune la nuit). */
  readonly dirSoleil: Vector3;
  private pluie: LineSegments | null = null;
  private ciel: Mesh;
  private env: Texture | null = null;
  private decalOmbre = 45;

  constructor(scene: Scene, a: Ambiance, ombres: 'aucune' | 'simples' | 'douces', renderer?: WebGLRenderer, realiste = true) {
    const r = (this.reglage = reglageAmbiance(a));
    this.dirSoleil = new Vector3(Math.cos(r.elevation) * Math.cos(r.azimut), Math.sin(r.elevation), Math.cos(r.elevation) * Math.sin(r.azimut)).normalize();
    scene.background = new Color(r.brouillard);
    scene.fog = new FogExp2(r.brouillard, r.densite);
    // avec les matériaux réalistes, une bonne part de la lumière d'ambiance vient du ciel calculé
    this.hemi = new HemisphereLight(r.hemiCiel, r.hemiSol, realiste ? r.intensiteHemi * 0.7 : r.intensiteHemi);
    scene.add(this.hemi);
    this.soleil = new DirectionalLight(r.soleil, r.intensiteSoleil);
    this.soleil.position.copy(this.dirSoleil).multiplyScalar(this.decalOmbre);
    if (ombres !== 'aucune') {
      this.soleil.castShadow = true;
      const taille = ombres === 'douces' ? 2048 : 1024;
      this.soleil.shadow.mapSize.set(taille, taille);
      const s = this.soleil.shadow.camera;
      const e = ombres === 'douces' ? 45 : 32;
      s.left = s.bottom = -e;
      s.right = s.top = e;
      s.near = 1;
      s.far = 160;
      this.soleil.shadow.bias = -0.0006;
      this.soleil.shadow.normalBias = 0.04;
    }
    scene.add(this.soleil, this.soleil.target);

    // dôme du ciel (rayon inférieur au plan lointain de la caméra, 320 m)
    this.ciel = new Mesh(new SphereGeometry(280, 32, 16), materiauCiel(r, this.dirSoleil));
    this.ciel.renderOrder = -1;
    this.ciel.frustumCulled = false;
    scene.add(this.ciel);

    if (a.moment === 'nuit') {
      // étoiles
      const n = 900;
      const pos = new Float32Array(n * 3);
      const v = new Vector3();
      for (let i = 0; i < n; i++) {
        v.set(Math.random() * 2 - 1, Math.random() * 0.95 + 0.05, Math.random() * 2 - 1).normalize().multiplyScalar(270);
        pos.set([v.x, v.y, v.z], i * 3);
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(pos, 3));
      const etoiles = new Points(g, new PointsMaterial({ color: 0xdfe8ff, size: 1.3, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.85, depthWrite: false }));
      etoiles.renderOrder = -1;
      this.ciel.add(etoiles);
    }

    // environnement calculé une fois à partir du ciel (éclairage et reflets)
    if (renderer && realiste) {
      const sceneEnv = new Scene();
      sceneEnv.add(new Mesh(new SphereGeometry(50, 32, 16), materiauCiel(r, this.dirSoleil)));
      const pmrem = new PMREMGenerator(renderer);
      this.env = pmrem.fromScene(sceneEnv, 0.02, 0.1, 200).texture;
      pmrem.dispose();
      sceneEnv.traverse((o) => {
        if (o instanceof Mesh) {
          o.geometry.dispose();
          (o.material as ShaderMaterial).dispose();
        }
      });
      scene.environment = this.env;
      scene.environmentIntensity = r.environnement;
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
    // la zone d'ombres suit le joueur ; on l'aligne sur la grille des texels pour éviter le scintillement
    const pas = 0.5;
    const cx = Math.round(camera.x / pas) * pas;
    const cz = Math.round(camera.z / pas) * pas;
    this.soleil.position.set(cx + this.dirSoleil.x * this.decalOmbre, this.dirSoleil.y * this.decalOmbre, cz + this.dirSoleil.z * this.decalOmbre);
    this.soleil.target.position.set(cx, 0, cz);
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

  liberer() {
    this.env?.dispose();
    this.ciel.geometry.dispose();
    (this.ciel.material as ShaderMaterial).dispose();
  }
}
