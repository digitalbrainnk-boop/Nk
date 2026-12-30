// Dessins animés de l'intro sur un canevas 2D : viseur et balles, impacts
// sur la vitre, étincelles, braises, drapeau du Burkina qui flotte et cartes
// (vraies frontières Natural Earth du fichier assets/cartes/aes.json).
import { geoCentroid, geoMercator, geoPath } from 'd3-geo';
import type { Collection, Entite } from '../carte/donnees';

const OR = '255, 214, 120';

// ---------- particules ----------

export interface Particule {
  x: number;
  y: number;
  vx: number;
  vy: number;
  vie: number;
  duree: number;
  taille: number;
  couleur: string;
  genre: 'etincelle' | 'braise';
  phase: number;
}

export class Particules {
  liste: Particule[] = [];

  gerbe(x: number, y: number, n: number, vitesse: number, couleur = '255, 190, 90') {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = vitesse * (0.3 + Math.random() * 0.9);
      this.liste.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - vitesse * 0.2, vie: 0, duree: 0.4 + Math.random() * 0.7, taille: 1 + Math.random() * 2, couleur, genre: 'etincelle', phase: 0 });
    }
  }

  braises(l: number, h: number, n: number) {
    for (let i = 0; i < n; i++) {
      this.liste.push({
        x: Math.random() * l,
        y: h + 10 + Math.random() * 40,
        vx: (Math.random() - 0.5) * 20,
        vy: -(30 + Math.random() * 70),
        vie: 0,
        duree: 3 + Math.random() * 4,
        taille: 1.2 + Math.random() * 2.8,
        couleur: Math.random() < 0.5 ? '255, 150, 50' : '255, 200, 90',
        genre: 'braise',
        phase: Math.random() * 10,
      });
    }
  }

  avancer(dt: number) {
    for (const p of this.liste) {
      p.vie += dt;
      if (p.genre === 'etincelle') {
        p.vy += 420 * dt;
        p.vx *= 1 - 1.5 * dt;
      } else {
        p.vx += Math.sin(p.vie * 2 + p.phase) * 18 * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.liste = this.liste.filter((p) => p.vie < p.duree);
  }

  dessiner(c: CanvasRenderingContext2D) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const p of this.liste) {
      const f = 1 - p.vie / p.duree;
      if (p.genre === 'etincelle') {
        c.strokeStyle = `rgba(${p.couleur}, ${f})`;
        c.lineWidth = p.taille;
        c.beginPath();
        c.moveTo(p.x, p.y);
        c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
        c.stroke();
      } else {
        const scint = 0.6 + 0.4 * Math.sin(p.vie * 9 + p.phase);
        c.fillStyle = `rgba(${p.couleur}, ${Math.min(1, f * 1.4) * scint})`;
        c.beginPath();
        c.arc(p.x, p.y, p.taille, 0, Math.PI * 2);
        c.fill();
      }
    }
    c.restore();
  }
}

// ---------- viseur et balles ----------

const lisse = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Cartouche de fusil pointée vers +x, longueur l. */
export function cartouche(c: CanvasRenderingContext2D, l: number) {
  const w = l * 0.27;
  const x0 = -l / 2;
  const epaule = x0 + l * 0.6;
  const col = x0 + l * 0.7;
  const pointe = l / 2;
  // étui en laiton
  const g = c.createLinearGradient(0, -w / 2, 0, w / 2);
  g.addColorStop(0, '#fff0b8');
  g.addColorStop(0.35, '#e9bd57');
  g.addColorStop(0.7, '#a8761f');
  g.addColorStop(1, '#5e4010');
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x0, -w / 2);
  c.lineTo(epaule, -w / 2);
  c.lineTo(col, -w * 0.33);
  c.lineTo(col, w * 0.33);
  c.lineTo(epaule, w / 2);
  c.lineTo(x0, w / 2);
  c.closePath();
  c.fill();
  // culot
  c.fillStyle = '#6b4a12';
  c.fillRect(x0, -w / 2 - 0.5, l * 0.05, w + 1);
  c.fillStyle = 'rgba(0,0,0,0.35)';
  c.fillRect(x0 + l * 0.07, -w / 2, l * 0.025, w);
  // ogive en cuivre
  const g2 = c.createLinearGradient(0, -w / 2, 0, w / 2);
  g2.addColorStop(0, '#ffc49a');
  g2.addColorStop(0.4, '#cf7442');
  g2.addColorStop(1, '#5f2a10');
  c.fillStyle = g2;
  c.beginPath();
  c.moveTo(col, -w * 0.33);
  c.quadraticCurveTo(col + l * 0.22, -w * 0.3, pointe, 0);
  c.quadraticCurveTo(col + l * 0.22, w * 0.3, col, w * 0.33);
  c.closePath();
  c.fill();
}

export interface Impact {
  x: number;
  y: number;
  r: number;
  rayons: { a: number; l: number; b: number }[];
}

export function nouvelImpact(x: number, y: number, r: number): Impact {
  const n = 7 + Math.floor(Math.random() * 5);
  const rayons = Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + Math.random() * 0.5, l: r * (3 + Math.random() * 5), b: Math.random() }));
  return { x, y, r, rayons };
}

export function dessinerImpact(c: CanvasRenderingContext2D, im: Impact, alpha: number) {
  c.save();
  c.translate(im.x, im.y);
  c.globalAlpha = alpha;
  c.strokeStyle = 'rgba(230, 240, 255, 0.75)';
  c.lineWidth = 1.2;
  for (const r of im.rayons) {
    c.beginPath();
    c.moveTo(Math.cos(r.a) * im.r, Math.sin(r.a) * im.r);
    const mx = Math.cos(r.a + 0.08) * r.l * 0.55;
    const my = Math.sin(r.a + 0.08) * r.l * 0.55;
    c.lineTo(mx, my);
    c.lineTo(Math.cos(r.a) * r.l, Math.sin(r.a) * r.l);
    if (r.b > 0.5) {
      c.moveTo(mx, my);
      c.lineTo(Math.cos(r.a + 0.5) * r.l * 0.8, Math.sin(r.a + 0.5) * r.l * 0.8);
    }
    c.stroke();
  }
  for (const k of [1.8, 3.2]) {
    c.beginPath();
    c.arc(0, 0, im.r * k, Math.random() * 0.2, Math.PI * 1.6);
    c.stroke();
  }
  const g = c.createRadialGradient(0, 0, 0, 0, 0, im.r * 1.3);
  g.addColorStop(0, 'rgba(0,0,0,0.95)');
  g.addColorStop(0.6, 'rgba(20,20,20,0.85)');
  g.addColorStop(1, 'rgba(200,210,220,0.0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, im.r * 1.3, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

export const NB_BALLES = 8;
/** Heures des trois tirs (secondes depuis le début de l'intro). */
export const TIRS = [1.75, 2.1, 2.45];
/** Heure du titre (impact). */
export const HEURE_TITRE = 3.4;

/**
 * Viseur au centre : anneau gradué qui se dessine, croix, anneau en segments
 * qui tourne, balles en barillet tout autour ; disparaît en grossissant
 * après l'apparition du titre.
 */
export function dessinerViseur(c: CanvasRenderingContext2D, l: number, h: number, t: number, attente: boolean) {
  const cx = l / 2;
  const cy = h / 2;
  const R = Math.min(l, h) * 0.3;
  const sortie = attente ? 0 : lisse((t - HEURE_TITRE) / 0.7);
  if (sortie >= 1) return;
  const p = attente ? 1 : lisse(t / 1.1);
  c.save();
  c.translate(cx, cy);
  c.scale(1 + sortie * 1.6, 1 + sortie * 1.6);
  c.globalAlpha = 1 - sortie;
  c.lineCap = 'round';

  // anneau principal
  c.strokeStyle = `rgba(${OR}, 0.92)`;
  c.lineWidth = 2.2;
  c.beginPath();
  c.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
  c.stroke();
  // graduations
  for (let d = 0; d < 360; d += 10) {
    if (d / 360 > p) break;
    const a = (d * Math.PI) / 180;
    const long = d % 30 === 0 ? 0.1 : 0.05;
    c.lineWidth = d % 90 === 0 ? 2.4 : 1.2;
    c.beginPath();
    c.moveTo(Math.cos(a) * R, Math.sin(a) * R);
    c.lineTo(Math.cos(a) * R * (1 - long), Math.sin(a) * R * (1 - long));
    c.stroke();
  }
  // anneau intérieur en pointillés qui tourne
  c.save();
  c.rotate(t * 0.6);
  c.setLineDash([R * 0.08, R * 0.05]);
  c.strokeStyle = `rgba(${OR}, ${0.55 * p})`;
  c.lineWidth = 1.4;
  c.beginPath();
  c.arc(0, 0, R * 0.62, 0, Math.PI * 2);
  c.stroke();
  c.restore();
  // anneau extérieur en trois segments, sens inverse
  c.save();
  c.rotate(-t * 0.35);
  c.strokeStyle = `rgba(${OR}, ${0.45 * p})`;
  c.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.arc(0, 0, R * 1.14, (i * 2 * Math.PI) / 3, (i * 2 * Math.PI) / 3 + 1.3);
    c.stroke();
  }
  c.restore();
  // croix (s'arrête avant le centre) et repères millièmes
  const croix = R * 0.95 * p;
  c.strokeStyle = `rgba(${OR}, 0.9)`;
  c.lineWidth = 1.6;
  for (const [dx, dy] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    c.beginPath();
    c.moveTo(dx * R * 0.12, dy * R * 0.12);
    c.lineTo(dx * croix, dy * croix);
    c.stroke();
  }
  for (let k = 1; k <= 4; k++) {
    for (const s of [-1, 1]) {
      const x = s * k * R * 0.17;
      if (Math.abs(x) > croix) continue;
      c.beginPath();
      c.moveTo(x, -R * 0.025);
      c.lineTo(x, R * 0.025);
      c.stroke();
    }
  }
  // point rouge
  const pouls = 0.6 + 0.4 * Math.sin(t * 8);
  c.fillStyle = `rgba(255, 60, 40, ${pouls})`;
  c.beginPath();
  c.arc(0, 0, R * 0.022, 0, Math.PI * 2);
  c.fill();

  // balles en barillet
  const rotation = t * 0.5;
  for (let i = 0; i < NB_BALLES; i++) {
    const tirIndex = i < TIRS.length ? i : -1;
    const arrivee = attente ? 1 : lisse((t - 0.25 - i * 0.12) / 0.55);
    if (arrivee <= 0) continue;
    const angle = rotation + (i / NB_BALLES) * Math.PI * 2 - Math.PI / 2;
    let rayon = R * 1.24 + (1 - arrivee) * Math.max(l, h) * 0.6;
    let echelle = 1;
    if (!attente && tirIndex >= 0 && t >= TIRS[tirIndex]) {
      const v = (t - TIRS[tirIndex]) / 0.09;
      if (v >= 1) continue; // la balle est partie
      rayon *= 1 - v;
      echelle = 1 - v * 0.6;
    }
    c.save();
    c.rotate(angle);
    c.translate(rayon, 0);
    c.rotate(Math.PI); // la pointe vise le centre
    c.scale(echelle, echelle);
    c.globalAlpha = (1 - sortie) * Math.min(1, arrivee * 1.5);
    cartouche(c, R * 0.36);
    c.restore();
  }

  // inscriptions de l'optique
  c.globalAlpha = (1 - sortie) * p;
  c.fillStyle = `rgba(${OR}, 0.8)`;
  c.font = `600 ${Math.round(R * 0.075)}px Teko, 'Arial Narrow', sans-serif`;
  c.textAlign = 'left';
  c.fillText(`DIST ${String(450 + Math.floor((t * 37) % 40)).padStart(4, '0')} M`, R * 0.72, -R * 0.72);
  c.textAlign = 'right';
  c.fillText('AES-01  ▲ 0.0', -R * 0.72, R * 0.8);
  c.restore();
}

// ---------- drapeau du Burkina Faso ----------

let toileDrapeau: HTMLCanvasElement | null = null;

/** Drapeau officiel : rouge en haut, vert en bas, étoile jaune à cinq branches au centre. */
function drapeauPlat(): HTMLCanvasElement {
  if (toileDrapeau) return toileDrapeau;
  const l = 300;
  const h = 200;
  const t = document.createElement('canvas');
  t.width = l;
  t.height = h;
  const c = t.getContext('2d')!;
  c.fillStyle = '#EF2B2D';
  c.fillRect(0, 0, l, h / 2);
  c.fillStyle = '#009E49';
  c.fillRect(0, h / 2, l, h / 2);
  etoile(c, l / 2, h / 2, h / 6, '#FCD116');
  toileDrapeau = t;
  return t;
}

export function etoile(c: CanvasRenderingContext2D, x: number, y: number, r: number, couleur: string) {
  c.fillStyle = couleur;
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 === 0 ? r : r * 0.382;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}

/** Drapeau qui flotte au vent, accroché à un mât à gauche. */
export function dessinerDrapeau(c: CanvasRenderingContext2D, x: number, y: number, l: number, h: number, t: number, alpha = 1) {
  const src = drapeauPlat();
  const n = 60;
  const sl = src.width / n;
  const dl = l / n;
  c.save();
  c.globalAlpha = alpha;
  // mât
  const gm = c.createLinearGradient(x - 8, 0, x, 0);
  gm.addColorStop(0, '#5d6266');
  gm.addColorStop(0.5, '#d9dde0');
  gm.addColorStop(1, '#6d7276');
  c.fillStyle = gm;
  c.fillRect(x - 7, y - h * 0.08, 6, h * 1.9);
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const ampl = h * 0.07 * Math.pow(u, 0.8);
    const ph = u * 9 - t * 4.2;
    const dy = Math.sin(ph) * ampl + Math.sin(ph * 0.47 + 1.3) * ampl * 0.5;
    const pente = Math.cos(ph);
    const hh = h * (1 - 0.04 * u * Math.abs(Math.sin(ph * 0.5)));
    c.drawImage(src, i * sl, 0, sl + 0.6, src.height, x + i * dl, y + dy + (h - hh) / 2, dl + 0.8, hh);
    const ombre = pente * 0.28 * Math.min(1, u * 4);
    c.fillStyle = ombre > 0 ? `rgba(255,255,255,${ombre * 0.5})` : `rgba(0,0,0,${-ombre})`;
    c.fillRect(x + i * dl, y + dy + (h - hh) / 2, dl + 0.8, hh);
  }
  c.restore();
}

// ---------- cartes ----------

export interface Cartes {
  monde: { entite: Entite; chemin: Path2D; aes: boolean; id?: string }[];
  /** Boîtes englobantes en coordonnées « monde » (pixels virtuels de 1000 × 1000). */
  boites: Record<string, [number, number, number, number]>;
  centres: Record<string, [number, number]>;
  vueAfrique: [number, number, number, number];
}

/** Prépare les tracés une fois (projection de Mercator, vraies frontières). */
export function preparerCartes(donnees: { pays: Collection; voisins: Collection }): Cartes {
  const toutes: Collection = { type: 'FeatureCollection', features: [...donnees.voisins.features, ...donnees.pays.features] };
  const projection = geoMercator().fitExtent(
    [
      [0, 0],
      [1000, 1000],
    ],
    toutes,
  );
  const chemin = geoPath(projection);
  const monde = toutes.features.map((f) => {
    const id = f.properties?.id as string | undefined;
    return { entite: f, chemin: new Path2D(chemin(f) ?? ''), aes: id === 'bf' || id === 'mali' || id === 'niger', id };
  });
  const boites: Cartes['boites'] = {};
  const centres: Cartes['centres'] = {};
  for (const f of donnees.pays.features) {
    const id = f.properties?.id as string;
    const b = chemin.bounds(f);
    boites[id] = [b[0][0], b[0][1], b[1][0], b[1][1]];
    const c = projection(geoCentroid(f));
    if (c) centres[id] = [c[0], c[1]];
  }
  // Afrique de l'Ouest et Sahel : de la côte atlantique au lac Tchad
  const ao0 = projection([-18, 25]);
  const ao1 = projection([16, 3]);
  const vueAfrique: [number, number, number, number] = ao0 && ao1 ? [ao0[0], ao0[1], ao1[0], ao1[1]] : [0, 0, 1000, 1000];
  return { monde, boites, centres, vueAfrique };
}

type Boite = [number, number, number, number];
const melange = (a: Boite, b: Boite, k: number): Boite => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
const elargir = (b: Boite, m: number): Boite => {
  const w = b[2] - b[0];
  const h = b[3] - b[1];
  return [b[0] - w * m, b[1] - h * m, b[2] + w * m, b[3] + h * m];
};
const reunir = (...bs: Boite[]): Boite => [Math.min(...bs.map((b) => b[0])), Math.min(...bs.map((b) => b[1])), Math.max(...bs.map((b) => b[2])), Math.max(...bs.map((b) => b[3]))];

/** Place la boîte b (coordonnées « monde ») dans la zone de l'écran z, sans déformer. */
function cadrer(c: CanvasRenderingContext2D, b: Boite, z: Boite): number {
  const s = Math.min((z[2] - z[0]) / (b[2] - b[0]), (z[3] - z[1]) / (b[3] - b[1]));
  c.translate((z[0] + z[2]) / 2, (z[1] + z[3]) / 2);
  c.scale(s, s);
  c.translate(-(b[0] + b[2]) / 2, -(b[1] + b[3]) / 2);
  return s;
}

function fondCarte(c: CanvasRenderingContext2D, l: number, h: number) {
  const g = c.createRadialGradient(l / 2, h / 2, 0, l / 2, h / 2, Math.max(l, h) * 0.7);
  g.addColorStop(0, '#16222b');
  g.addColorStop(1, '#05080b');
  c.fillStyle = g;
  c.fillRect(0, 0, l, h);
  // quadrillage militaire
  c.strokeStyle = 'rgba(120, 170, 190, 0.07)';
  c.lineWidth = 1;
  const pas = Math.max(l, h) / 16;
  c.beginPath();
  for (let x = 0; x < l; x += pas) {
    c.moveTo(x, 0);
    c.lineTo(x, h);
  }
  for (let y = 0; y < h; y += pas) {
    c.moveTo(0, y);
    c.lineTo(l, y);
  }
  c.stroke();
}

/** Remplit un pays avec les couleurs de son drapeau (découpé à sa forme). */
function remplirDrapeau(c: CanvasRenderingContext2D, id: string, chemin: Path2D, b: Boite) {
  const [x0, y0, x1, y1] = b;
  const w = x1 - x0;
  const h = y1 - y0;
  c.save();
  c.clip(chemin);
  if (id === 'bf') {
    c.fillStyle = '#EF2B2D';
    c.fillRect(x0, y0, w, h / 2);
    c.fillStyle = '#009E49';
    c.fillRect(x0, y0 + h / 2, w, h / 2);
    etoile(c, x0 + w / 2, y0 + h / 2, h * 0.2, '#FCD116');
  } else if (id === 'mali') {
    ['#14B53A', '#FCD116', '#CE1126'].forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect(x0 + (w * i) / 3, y0, w / 3 + 0.5, h);
    });
  } else if (id === 'niger') {
    ['#E05206', '#FFFFFF', '#0DB02B'].forEach((col, i) => {
      c.fillStyle = col;
      c.fillRect(x0, y0 + (h * i) / 3, w, h / 3 + 0.5);
    });
    c.fillStyle = '#E05206';
    c.beginPath();
    c.arc(x0 + w / 2, y0 + h / 2, h * 0.1, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

/**
 * Carte animée. `k` : avancement 0 → 1 du tableau.
 * - « afrique » : vue de l'Afrique de l'Ouest puis zoom sur le Burkina.
 * - « aes » : les trois pays de l'Alliance aux couleurs de leurs drapeaux.
 */
export function dessinerCarte(c: CanvasRenderingContext2D, l: number, h: number, cartes: Cartes, mode: 'afrique' | 'aes', k: number, t: number) {
  fondCarte(c, l, h);
  const bf = cartes.boites.bf;
  const aes = reunir(cartes.boites.bf, cartes.boites.mali, cartes.boites.niger);
  let vue: Boite;
  if (mode === 'afrique') vue = melange(elargir(cartes.vueAfrique, 0.02), elargir(bf, 0.25), lisse((k - 0.25) / 0.6));
  else vue = melange(elargir(aes, 0.22), elargir(aes, 0.04), lisse(k));
  // zone libre : sous le titre (en haut à gauche), au-dessus des sous-titres
  const zone: Boite = mode === 'aes' ? [l * 0.1, h * 0.24, l * 0.96, h * 0.76] : [l * 0.06, h * 0.12, l * 0.94, h * 0.76];
  c.save();
  const s = cadrer(c, vue, zone);
  const lw = 1 / s;
  for (const p of cartes.monde) {
    const aesPays = p.aes;
    const visible = mode === 'aes' ? aesPays : p.id === 'bf';
    c.fillStyle = aesPays && mode === 'aes' ? '#22333d' : '#18242c';
    c.fill(p.chemin);
    if (visible && p.id) {
      const apparition = mode === 'afrique' ? lisse((k - 0.45) / 0.3) : lisse((k * 3 - (p.id === 'mali' ? 0 : p.id === 'bf' ? 0.5 : 1)) / 0.8);
      if (apparition > 0) {
        c.save();
        c.globalAlpha = apparition;
        remplirDrapeau(c, p.id, p.chemin, cartes.boites[p.id]);
        c.restore();
      }
    }
    c.strokeStyle = visible ? `rgba(${OR}, 0.95)` : 'rgba(140, 170, 185, 0.35)';
    c.lineWidth = (visible ? 2.2 : 0.9) * lw;
    c.stroke(p.chemin);
  }
  // pulsation sur Ouagadougou / sur les capitales
  c.restore();
  c.save();
  cadrer(c, vue, zone);
  const ids = mode === 'aes' ? ['mali', 'bf', 'niger'] : ['bf'];
  for (const id of ids) {
    const ctr = cartes.centres[id];
    if (!ctr) continue;
    const r = ((t * 0.8) % 1) * 26 * lw * 4;
    c.strokeStyle = `rgba(${OR}, ${1 - ((t * 0.8) % 1)})`;
    c.lineWidth = 2 * lw;
    c.beginPath();
    c.arc(ctr[0], ctr[1], r, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
  // noms des pays de l'Alliance
  if (mode === 'aes') {
    c.save();
    const s2 = Math.min((zone[2] - zone[0]) / (vue[2] - vue[0]), (zone[3] - zone[1]) / (vue[3] - vue[1]));
    const versEcran = (p: [number, number]) => [(zone[0] + zone[2]) / 2 + (p[0] - (vue[0] + vue[2]) / 2) * s2, (zone[1] + zone[3]) / 2 + (p[1] - (vue[1] + vue[3]) / 2) * s2];
    c.font = `600 ${Math.round(Math.min(l, h) * 0.055)}px Teko, 'Arial Narrow', sans-serif`;
    c.textAlign = 'center';
    c.lineWidth = 4;
    c.strokeStyle = 'rgba(0,0,0,0.75)';
    c.fillStyle = '#fff';
    for (const [id, nom] of [
      ['mali', 'MALI'],
      ['bf', 'BURKINA FASO'],
      ['niger', 'NIGER'],
    ] as const) {
      const ctr = cartes.centres[id];
      if (!ctr) continue;
      const [x, y] = versEcran(ctr);
      const a = lisse((k * 3 - (id === 'mali' ? 0 : id === 'bf' ? 0.5 : 1)) / 0.8);
      c.globalAlpha = a;
      const dy = id === 'bf' ? -h * 0.06 : 0;
      c.strokeText(nom, x, y + dy);
      c.fillText(nom, x, y + dy);
    }
    c.restore();
  }
}
