// Carte complète du niveau (toucher la mini-carte ou touche M) : tout le
// quartier vu du dessus, nord en haut, avec l'objectif, l'équipe, les ennemis
// repérés, les coffres, les caisses de munitions, les motos et les largages.
// Le temps est arrêté tant qu'elle est ouverte.
import { useEffect, useRef } from 'react';
import type { ElementCarte, Moteur } from './moteur/moteur';

const LEGENDE: { type: ElementCarte['type']; libelle: string; couleur: string; forme: 'rond' | 'carre' | 'losange' | 'fleche' }[] = [
  { type: 'joueur', libelle: 'Vous', couleur: '#f0b54a', forme: 'fleche' },
  { type: 'objectif', libelle: 'Objectif', couleur: '#f0b54a', forme: 'losange' },
  { type: 'allie', libelle: 'Équipe', couleur: '#4caf6a', forme: 'rond' },
  { type: 'ennemi', libelle: 'Ennemi repéré', couleur: '#d9483b', forme: 'rond' },
  { type: 'civil', libelle: 'Civil', couleur: '#9fb4c8', forme: 'rond' },
  { type: 'otage', libelle: 'Civil retenu', couleur: '#ffffff', forme: 'rond' },
  { type: 'coffre', libelle: 'Coffre surprise', couleur: '#ffc93a', forme: 'carre' },
  { type: 'munitions', libelle: 'Munitions', couleur: '#7fc45a', forme: 'carre' },
  { type: 'largage', libelle: 'Largage', couleur: '#b6f08a', forme: 'carre' },
  { type: 'arme', libelle: 'Arme au sol', couleur: '#c9c1b0', forme: 'rond' },
  { type: 'moto', libelle: 'Moto', couleur: '#4aa8ff', forme: 'rond' },
  { type: 'vehicule', libelle: 'Blindé / pick-up armé', couleur: '#4aa8ff', forme: 'carre' },
  { type: 'poste', libelle: 'Mitrailleuse lourde', couleur: '#4aa8ff', forme: 'losange' },
];

const RARETE: Record<string, string> = { bronze: '#c8844c', argent: '#d7dde3', or: '#ffc93a' };

function dessiner(c: HTMLCanvasElement, m: Moteur) {
  const d = m.elementsCarte();
  const x = c.getContext('2d');
  if (!x) return;
  const L = d.limites;
  const W = c.width;
  const H = c.height;
  const lx = L.x1 - L.x0;
  const lz = L.z1 - L.z0;
  const e = Math.min(W / lx, H / lz) * 0.96;
  const ox = (W - lx * e) / 2;
  const oz = (H - lz * e) / 2;
  const X = (v: number) => ox + (v - L.x0) * e;
  const Z = (v: number) => oz + (v - L.z0) * e;
  x.clearRect(0, 0, W, H);
  x.fillStyle = '#2a2a22';
  x.fillRect(X(L.x0), Z(L.z0), lx * e, lz * e);
  x.fillStyle = '#3a372e';
  for (const r of d.routes) x.fillRect(X(r.x0), Z(r.z0), (r.x1 - r.x0) * e, (r.z1 - r.z0) * e);
  for (const b of d.murs) {
    x.fillStyle = b.couvert ? 'rgba(181,150,110,0.75)' : 'rgba(215,205,185,0.92)';
    x.fillRect(X(b.x0), Z(b.z0), Math.max(1, (b.x1 - b.x0) * e), Math.max(1, (b.z1 - b.z0) * e));
  }
  // quadrillage tous les 20 m
  x.strokeStyle = 'rgba(255,255,255,0.06)';
  x.lineWidth = 1;
  for (let v = Math.ceil(L.x0 / 20) * 20; v < L.x1; v += 20) {
    x.beginPath();
    x.moveTo(X(v), Z(L.z0));
    x.lineTo(X(v), Z(L.z1));
    x.stroke();
  }
  for (let v = Math.ceil(L.z0 / 20) * 20; v < L.z1; v += 20) {
    x.beginPath();
    x.moveTo(X(L.x0), Z(v));
    x.lineTo(X(L.x1), Z(v));
    x.stroke();
  }
  const r = Math.max(4, e * 1.6);
  const ordre: ElementCarte['type'][] = ['arme', 'munitions', 'largage', 'moto', 'vehicule', 'poste', 'coffre', 'civil', 'otage', 'allie', 'ennemi', 'objectif', 'joueur'];
  const tries = [...d.elements].sort((a, b) => ordre.indexOf(a.type) - ordre.indexOf(b.type));
  for (const el of tries) {
    const leg = LEGENDE.find((l) => l.type === el.type)!;
    const px = X(el.x);
    const pz = Z(el.z);
    x.fillStyle = el.type === 'coffre' && el.rarete ? RARETE[el.rarete] : leg.couleur;
    x.strokeStyle = 'rgba(0,0,0,0.7)';
    x.lineWidth = 1.5;
    x.beginPath();
    if (leg.forme === 'carre') x.rect(px - r * 0.8, pz - r * 0.8, r * 1.6, r * 1.6);
    else if (leg.forme === 'losange') {
      x.moveTo(px, pz - r * 1.5);
      x.lineTo(px + r * 1.5, pz);
      x.lineTo(px, pz + r * 1.5);
      x.lineTo(px - r * 1.5, pz);
      x.closePath();
    } else if (leg.forme === 'fleche') {
      // le joueur regarde vers -z quand yaw = 0 (nord en haut)
      const a = -(el.yaw ?? 0);
      const p = (dx: number, dz: number) => [px + dx * Math.cos(a) - dz * Math.sin(a), pz + dx * Math.sin(a) + dz * Math.cos(a)] as const;
      x.moveTo(...p(0, -r * 2.2));
      x.lineTo(...p(r * 1.4, r * 1.4));
      x.lineTo(...p(0, r * 0.6));
      x.lineTo(...p(-r * 1.4, r * 1.4));
      x.closePath();
    } else x.arc(px, pz, el.type === 'civil' ? r * 0.7 : r, 0, Math.PI * 2);
    x.fill();
    x.stroke();
  }
  // nord et échelle
  x.fillStyle = '#e8dcc0';
  x.font = `600 ${Math.round(14 * (W / 600))}px Teko, sans-serif`;
  x.fillText('N ▲', X(L.x0) + 8, Z(L.z0) + 18);
  const e20 = 20 * e;
  x.fillRect(X(L.x1) - e20 - 10, Z(L.z1) - 12, e20, 3);
  x.fillText('20 m', X(L.x1) - e20 - 10, Z(L.z1) - 18);
}

export function CarteComplete({ moteur, fermer }: { moteur: Moteur; fermer: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    moteur.figer(true);
    const c = canvas.current;
    if (c) {
      const r = c.getBoundingClientRect();
      const k = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.max(200, Math.round(r.width * k));
      c.height = Math.max(200, Math.round(r.height * k));
      dessiner(c, moteur);
    }
    return () => moteur.figer(false);
  }, [moteur]);
  const presents = new Set(moteur.elementsCarte().elements.map((e) => e.type));
  return (
    <div
      className="carte-complete"
      role="dialog"
      aria-label="Carte complète"
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
    >
      <div className="carte-complete-cadre">
        <canvas ref={canvas} aria-label="Plan du secteur" />
      </div>
      <aside className="carte-complete-legende">
        <h2>Carte du secteur</h2>
        <p className="aide-carte">Temps arrêté. Nord en haut.</p>
        <ul>
          {LEGENDE.filter((l) => presents.has(l.type) || l.type === 'joueur').map((l) => (
            <li key={l.type}>
              <i className={`forme ${l.forme}`} style={{ background: l.couleur }} />
              {l.libelle}
            </li>
          ))}
        </ul>
        <button type="button" className="bouton principal" onClick={fermer}>
          Fermer la carte
        </button>
      </aside>
    </div>
  );
}
