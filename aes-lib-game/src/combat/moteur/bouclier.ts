// Bouclier balistique déployable : un panneau de protection sur béquilles que le
// joueur pose devant lui (bouton « Bouclier » ou touche B). Accroupi derrière,
// il est à l'abri des balles venant de face ; il tire par la meurtrière.
// Il se reprend en passant à côté (action « Reprendre le bouclier »).
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial } from 'three';

export const BOUCLIER = { largeur: 1.1, hauteur: 1.25, epaisseur: 0.06 };

/** Modèle : avant vers -z (côté ennemi), pied au sol en y = 0. */
export function creerBouclier(ombres: boolean): Group {
  const g = new Group();
  const coque = new MeshStandardMaterial({ color: 0x343a2c, metalness: 0.25, roughness: 0.62 });
  const bord = new MeshStandardMaterial({ color: 0x1d1f1b, metalness: 0.3, roughness: 0.7 });
  const vitre = new MeshStandardMaterial({ color: 0x20323a, metalness: 0.9, roughness: 0.08, transparent: true, opacity: 0.75 });
  const acier = new MeshStandardMaterial({ color: 0x3e4144, metalness: 0.7, roughness: 0.4 });
  const { largeur: L, hauteur: H, epaisseur: E } = BOUCLIER;
  // trois panneaux légèrement en V (meilleure protection des flancs)
  const panneau = (w: number, x: number, ry: number) => {
    const m = new Mesh(new BoxGeometry(w, H, E), coque);
    m.position.set(x, H / 2 + 0.06, 0);
    m.rotation.y = ry;
    m.castShadow = ombres;
    m.receiveShadow = true;
    g.add(m);
  };
  panneau(L * 0.44, 0, 0);
  panneau(L * 0.3, -L * 0.36, -0.28);
  panneau(L * 0.3, L * 0.36, 0.28);
  // bordure caoutchouc en haut
  const haut = new Mesh(new BoxGeometry(L * 0.46, 0.04, E + 0.03), bord);
  haut.position.set(0, H + 0.07, 0);
  g.add(haut);
  // hublot de visée et meurtrière
  const hublot = new Mesh(new BoxGeometry(0.3, 0.1, 0.02), vitre);
  hublot.position.set(0, H - 0.12, -E / 2 - 0.005);
  g.add(hublot);
  const fente = new Mesh(new BoxGeometry(0.1, 0.16, 0.02), bord);
  fente.position.set(0.12, H * 0.6, -E / 2 - 0.005);
  g.add(fente);
  // béquilles arrière et patins
  for (const x of [-0.32, 0.32]) {
    const b = new Mesh(new CylinderGeometry(0.018, 0.018, 0.95, 8), acier);
    b.position.set(x, 0.45, 0.28);
    b.rotation.x = -0.55;
    b.castShadow = ombres;
    g.add(b);
    const patin = new Mesh(new BoxGeometry(0.12, 0.03, 0.08), bord);
    patin.position.set(x, 0.015, 0.52);
    g.add(patin);
  }
  // poignées côté tireur
  for (const y of [0.55, 0.85]) {
    const p = new Mesh(new BoxGeometry(0.18, 0.03, 0.05), acier);
    p.position.set(0, y, E / 2 + 0.04);
    g.add(p);
  }
  return g;
}
