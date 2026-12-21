// Plan de ville SCHÉMATIQUE (signalé comme tel à l'écran).
// Les rues réelles ne sont pas dessinées : le plan est généré à partir de
// la ville (graine fixe), mais la DIRECTION des routes principales vers les
// autres villes est réelle (calculée avec les vraies coordonnées), de même
// que la présence d'un fleuve. Aucun vrai site militaire n'est représenté :
// les lieux de mission sont fictifs.
import type { VilleCampagne } from '../campagne/types';

export interface Point {
  x: number;
  y: number;
}
export interface RoutePlan {
  vers: string;
  points: Point[];
  angle: number;
}
export interface Quartier {
  nom: string;
  polygone: Point[];
  centre: Point;
  blocs: { x: number; y: number; l: number; h: number; r: number }[];
}
export interface LieuPlan {
  nom: string;
  position: Point;
  type: 'marche' | 'mission1' | 'mission2' | 'aeroport';
  /** Phase de mission concernée (objectifs seulement). */
  phase?: 1 | 2;
}
export interface Plan {
  taille: number;
  /** Fleuve schématique : utilisé seulement si le vrai tracé n'est pas disponible. */
  fleuve: Point[] | null;
  pont: Point | null;
  rocade: Point[];
  routes: RoutePlan[];
  quartiers: Quartier[];
  lieux: LieuPlan[];
  piste: Point[] | null;
}

const T = 1000;
const C = T / 2;

function hasard(graine: string) {
  let h = 2166136261;
  for (const ch of graine) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Cap (0 = nord, sens horaire) entre deux points géographiques. */
export function cap(de: { lat: number; lon: number }, vers: { lat: number; lon: number }): number {
  const r = Math.PI / 180;
  const y = Math.sin((vers.lon - de.lon) * r) * Math.cos(vers.lat * r);
  const x = Math.cos(de.lat * r) * Math.sin(vers.lat * r) - Math.sin(de.lat * r) * Math.cos(vers.lat * r) * Math.cos((vers.lon - de.lon) * r);
  return (Math.atan2(y, x) / r + 360) % 360;
}

const versXY = (angleDeg: number, rayon: number): Point => {
  const a = (angleDeg * Math.PI) / 180;
  return { x: C + Math.sin(a) * rayon, y: C - Math.cos(a) * rayon };
};

const NOMS_QUARTIERS = ['Quartier résidentiel', 'Zone artisanale', 'Quartier des écoles', 'Cité nouvelle', 'Vieux quartier', 'Quartier des jardins', 'Gare routière', 'Quartier commerçant'];
const POINTS_CARDINAUX = ['Nord', 'Nord-Est', 'Est', 'Sud-Est', 'Sud', 'Sud-Ouest', 'Ouest', 'Nord-Ouest'];

function pointCardinal(angle: number) {
  return POINTS_CARDINAUX[Math.round(angle / 45) % 8];
}

export function genererPlan(ville: VilleCampagne, autres: { nom: string; lat: number; lon: number }[]): Plan {
  // « autres » : villes réelles (données Natural Earth + campagne) servant
  // seulement à orienter les routes dans la bonne direction.
  const alea = hasard(ville.id);

  // Routes principales : vers les villes voisines réelles, directions distinctes.
  const candidates = autres
    .filter((a) => a.nom !== ville.nom)
    .map((a) => ({ ...a, d: Math.hypot(a.lat - ville.lat, (a.lon - ville.lon) * Math.cos((ville.lat * Math.PI) / 180)), angle: cap(ville, a) }))
    .sort((a, b) => a.d - b.d);
  const choisies: typeof candidates = [];
  for (const c of candidates) {
    if (choisies.length >= 5) break;
    if (choisies.every((x) => Math.abs(((x.angle - c.angle + 540) % 360) - 180) > 40)) choisies.push(c);
  }
  const routes: RoutePlan[] = choisies.map((c) => {
    const pts: Point[] = [];
    for (let i = 0; i <= 6; i++) {
      const r = (i / 6) * C * 1.05;
      const derive = (alea() - 0.5) * 6 * (i / 6);
      pts.push(versXY(c.angle + derive, r));
    }
    return { vers: c.nom, points: pts, angle: c.angle };
  });

  // Rocade (boulevard circulaire) irrégulière.
  const rocade: Point[] = [];
  for (let a = 0; a < 360; a += 15) rocade.push(versXY(a, 250 + (alea() - 0.5) * 40));

  // Fleuve : seulement si la ville est vraiment au bord d'un fleuve.
  let fleuve: Point[] | null = null;
  let pont: Point | null = null;
  const lieux: LieuPlan[] = [];
  if (ville.eau && /Niger|Nil|Bani/.test(ville.eau)) {
    const angle = 20 + alea() * 50;
    const decalage = 90 + alea() * 60;
    fleuve = [];
    for (let i = -6; i <= 6; i++) {
      const t = i / 6;
      const base = versXY(angle + 90, t * 720);
      const n = versXY(angle, decalage + Math.sin(t * 3 + alea()) * 40);
      fleuve.push({ x: base.x + (n.x - C), y: base.y + (n.y - C) });
    }
    pont = versXY(angle, decalage);
  }

  // Quartiers : secteurs entre les routes principales.
  const angles = routes.map((r) => r.angle).sort((a, b) => a - b);
  if (angles.length < 3) angles.push(...[0, 120, 240].slice(angles.length));
  angles.sort((a, b) => a - b);
  const quartiers: Quartier[] = [];
  const centrePoly: Point[] = [];
  for (let a = 0; a < 360; a += 30) centrePoly.push(versXY(a, 110));
  quartiers.push({ nom: 'Centre-ville', polygone: centrePoly, centre: { x: C, y: C + 6 }, blocs: blocs(alea, centrePoly, 26) });
  angles.forEach((a0, i) => {
    let a1 = angles[(i + 1) % angles.length];
    if (a1 <= a0) a1 += 360;
    const poly: Point[] = [];
    for (let a = a0 + 3; a <= a1 - 3; a += 8) poly.push(versXY(a, 125));
    for (let a = a1 - 3; a >= a0 + 3; a -= 8) poly.push(versXY(a, 420 + alea() * 40));
    const milieu = (a0 + a1) / 2;
    const nom = `${NOMS_QUARTIERS[Math.floor(alea() * NOMS_QUARTIERS.length)]} ${pointCardinal(milieu % 360)}`;
    quartiers.push({ nom, polygone: poly, centre: versXY(milieu, 270), blocs: blocs(alea, poly, 46) });
  });

  // Marché près du centre, objectifs de mission dans deux secteurs différents.
  lieux.push({ nom: 'Grand marché', position: versXY(alea() * 360, 55), type: 'marche' });
  const m1 = ville.missions.phase1.lieu;
  const m2 = ville.missions.phase2.lieu;
  let piste: Point[] | null = null;
  const placer = (nom: string, type: 'mission1' | 'mission2', angle: number) => {
    if (/aéroport/i.test(nom)) {
      const p = versXY(angle, 400);
      const q = versXY(angle + 90, 120);
      const dx = q.x - C;
      const dy = q.y - C;
      piste = [
        { x: p.x - dx, y: p.y - dy },
        { x: p.x + dx, y: p.y + dy },
      ];
      lieux.push({ nom, position: p, type: 'aeroport', phase: type === 'mission1' ? 1 : 2 });
    } else {
      lieux.push({ nom, position: versXY(angle, 150 + alea() * 230), type, phase: type === 'mission1' ? 1 : 2 });
    }
  };
  const base = alea() * 360;
  placer(m1, 'mission1', base);
  placer(m2, 'mission2', base + 140 + alea() * 80);

  return { taille: T, fleuve, pont, rocade, routes, quartiers, lieux, piste };
}

function dedans(p: Point, poly: Point[]) {
  let ok = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i];
    const b = poly[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) ok = !ok;
  }
  return ok;
}

function blocs(alea: () => number, poly: Point[], n: number) {
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const out: Quartier['blocs'] = [];
  for (let essai = 0; essai < n * 6 && out.length < n; essai++) {
    const x = x0 + alea() * (x1 - x0);
    const y = y0 + alea() * (y1 - y0);
    if (dedans({ x, y }, poly)) out.push({ x, y, l: 10 + alea() * 16, h: 8 + alea() * 14, r: Math.round(alea() * 40 - 20) });
  }
  return out;
}
