// Vue « ville » (4e niveau de zoom) : plan stylisé de la ville.
// Tracés RÉELS : frontière/côte, fleuves, lacs et grandes routes (Natural Earth).
// Tracés SCHÉMATIQUES (signalés à l'écran) : quartiers, rues, marché et lieux de mission.
// Aucun vrai site militaire n'est représenté.
import { useEffect, useMemo, useRef, useState } from 'react';
import { geoAzimuthalEquidistant, geoContains, geoPath } from 'd3-geo';
import { select } from 'd3-selection';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { chargerPays, type DonneesPays, type Entite } from './donnees';
import { genererPlan, type LieuPlan, type Point } from './planVille';
import { contreAttaqueActive, etatVille, infoVille, toutesLesVilles } from '../campagne/moteur';
import { useJoueur } from '../interface/joueur';
import { naviguer, retour } from '../interface/navigation';
import { IconeBriefing, IconeCarte, IconeMoins, IconePlus, IconeRecentrer, IconeRetour, PastilleEtat } from '../interface/Icones';
import { sonClic } from '../sons/audio';

/** Rayon du plan en degrés (environ 11 km autour du centre). */
const RAYON_DEGRES = 0.1;
const T = 1000;

const COULEURS_LIEU: Record<LieuPlan['type'], string> = {
  marche: '#e2a63b',
  mission1: '#d9483b',
  mission2: '#e8892f',
  aeroport: '#d9483b',
};

function chemin(points: Point[], ferme = false) {
  if (!points.length) return '';
  return 'M' + points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join('L') + (ferme ? 'Z' : '');
}

export default function EcranPlanVille({ villeId }: { villeId: string }) {
  const { sauvegarde } = useJoueur();
  const info = useMemo(() => {
    try {
      return infoVille(villeId);
    } catch {
      return null;
    }
  }, [villeId]);
  const [donnees, setDonnees] = useState<DonneesPays | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [choisi, setChoisi] = useState<string | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const groupe = useRef<SVGGElement>(null);
  const comportement = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);

  useEffect(() => {
    if (!info) return;
    chargerPays(info.pays.id)
      .then(setDonnees)
      .catch((e: Error) => setErreur(e.message));
  }, [info]);

  const plan = useMemo(() => {
    if (!info || !donnees) return null;
    const { ville } = info;
    // Projection locale centrée sur la ville (distances justes autour du centre).
    const rayonRad = (RAYON_DEGRES * Math.PI) / 180;
    const projection = geoAzimuthalEquidistant()
      .rotate([-ville.lon, -ville.lat])
      .scale(T / 2 / rayonRad)
      .translate([T / 2, T / 2])
      .clipExtent([
        [-700, -700],
        [T + 700, T + 700],
      ]);
    const p = geoPath(projection);
    const paysEntite = donnees.pays.features[0] as Entite;
    const terre = p(paysEntite) ?? '';
    const fleuves = donnees.fleuves.features.map((f) => p(f) ?? '').filter(Boolean);
    const longueurFleuves = donnees.fleuves.features.reduce((n, f) => n + p.measure(f), 0);
    const lacs = donnees.lacs.features.map((f) => p(f) ?? '').filter(Boolean);
    const routes = donnees.routes.features.map((f) => ({ d: p(f) ?? '', principale: f.properties.type === 'principale' })).filter((r) => r.d);
    const longueurRoutes = donnees.routes.features.reduce((n, f) => n + p.measure(f), 0);

    // Directions réelles vers les villes voisines (données + campagne).
    const autres = new Map<string, { nom: string; lat: number; lon: number }>();
    for (const v of donnees.villes.features) {
      const g = v.geometry as GeoJSON.Point;
      autres.set(v.properties.nom, { nom: v.properties.nom, lon: g.coordinates[0], lat: g.coordinates[1] });
    }
    for (const { ville: v } of toutesLesVilles()) autres.set(v.nom, { nom: v.nom, lat: v.lat, lon: v.lon });
    const schema = genererPlan(ville, [...autres.values()]);

    // Point sur la terre ferme (évite de placer un lieu dans la mer à Port-Soudan).
    const surTerre = (pt: Point) => {
      const ll = projection.invert?.([pt.x, pt.y]);
      return ll ? geoContains(paysEntite, ll) : true;
    };
    const ramener = (pt: Point): Point => {
      let q = pt;
      for (let i = 0; i < 20 && !surTerre(q); i++) q = { x: T / 2 + (q.x - T / 2) * 0.85, y: T / 2 + (q.y - T / 2) * 0.85 };
      return q;
    };
    const lieux = schema.lieux.map((l) => ({ ...l, position: ramener(l.position) }));

    // Pont : sur le vrai fleuve, au point le plus proche du centre.
    let pont: Point | null = null;
    let fleuveReel = false;
    if (longueurFleuves > 150) {
      fleuveReel = true;
      let meilleur = Infinity;
      for (const f of donnees.fleuves.features) {
        const g = f.geometry as GeoJSON.LineString | GeoJSON.MultiLineString;
        const lignes = g.type === 'LineString' ? [g.coordinates] : g.coordinates;
        for (const ligne of lignes)
          for (const c of ligne) {
            const xy = projection(c as [number, number]);
            if (!xy) continue;
            const d = Math.hypot(xy[0] - T / 2, xy[1] - T / 2);
            if (d < meilleur && d < 420) {
              meilleur = d;
              pont = { x: xy[0], y: xy[1] };
            }
          }
      }
    } else if (schema.fleuve) {
      pont = schema.pont;
    }
    return {
      schema,
      terre,
      fleuves,
      fleuveReel,
      fleuveSchematique: !fleuveReel && schema.fleuve ? chemin(schema.fleuve) : null,
      lacs,
      routes,
      routesReelles: longueurRoutes > 500,
      lieux,
      pont,
      cote: ville.eau === 'Mer Rouge',
    };
  }, [info, donnees]);

  // Zoom et déplacement (glisser, pincer, molette).
  useEffect(() => {
    if (!plan || !svg.current) return;
    const s = select(svg.current);
    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([1, 8])
      .translateExtent([
        [-100, -100],
        [T + 100, T + 100],
      ])
      .clickDistance(8)
      .on('zoom', (ev: { transform: ZoomTransform }) => {
        groupe.current?.setAttribute('transform', ev.transform.toString());
        svg.current?.style.setProperty('--k', String(ev.transform.k));
      });
    comportement.current = z;
    s.call(z);
    return () => {
      s.on('.zoom', null);
    };
  }, [plan]);

  const zoomer = (facteur: number | null) => {
    sonClic();
    if (!svg.current || !comportement.current) return;
    const s = select(svg.current);
    if (facteur === null) s.call(comportement.current.transform, zoomIdentity);
    else s.call(comportement.current.scaleBy, facteur);
  };

  if (!info) {
    return (
      <div className="ecran">
        <div className="erreur">Ville inconnue.</div>
        <button className="bouton" onClick={() => naviguer('carte', undefined, true)}>
          Retour à la carte
        </button>
      </div>
    );
  }
  const { ville, pays } = info;
  const etat = etatVille(sauvegarde.campagne, ville.id);
  const contre = contreAttaqueActive(sauvegarde.campagne, ville.id);
  const choix = plan?.lieux.find((l) => l.nom === choisi) ?? null;

  return (
    <div className="ecran-carte plan-ville">
      <div className="carte-barre">
        <button
          className="bouton icone"
          aria-label="Retour"
          onClick={() => {
            sonClic();
            retour('carte');
          }}
        >
          <IconeRetour width={22} height={22} />
        </button>
        <div className="espace" style={{ minWidth: 0 }}>
          <div style={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{ville.nom}</div>
          <div className="tres-petit texte-2">
            {pays.nom} · vue ville
          </div>
        </div>
        <PastilleEtat etat={etat} contreAttaque={contre} />
      </div>
      <div className="info" style={{ borderRadius: 0, borderLeft: 0, borderRight: 0, fontSize: '0.78rem' }}>
        <strong>Plan schématique (non géographique).</strong> Fleuves, côte et grandes routes : vrai tracé (Natural Earth). Aucun vrai site militaire.
      </div>
      <div className="carte-zone">
        {erreur ? <div className="erreur" style={{ margin: 12 }}>Plan indisponible : {erreur}</div> : null}
        {!plan && !erreur ? <div className="chargement">Chargement du plan…</div> : null}
        {plan ? (
          <svg ref={svg} className="carte" viewBox={`0 0 ${T} ${T}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label={`Plan schématique de ${ville.nom}`}>
            <defs>
              <clipPath id="clip-terre">
                <path d={plan.terre} />
              </clipPath>
              <pattern id="motif-sable" width="14" height="14" patternUnits="userSpaceOnUse">
                <rect width="14" height="14" fill="#5a4630" />
                <circle cx="3" cy="4" r="0.9" fill="#6b553a" />
                <circle cx="10" cy="10" r="0.8" fill="#6b553a" />
              </pattern>
            </defs>
            <g ref={groupe}>
              <rect x={-800} y={-800} width={T + 1600} height={T + 1600} fill={plan.cote ? '#1d4a66' : '#3a3f3b'} />
              <path d={plan.terre} fill="url(#motif-sable)" stroke="#e2a63b" strokeWidth={2} strokeDasharray={plan.cote ? undefined : '8 5'} />
              <g clipPath="url(#clip-terre)">
                {plan.schema.quartiers.map((q) => (
                  <g key={q.nom}>
                    <path d={chemin(q.polygone, true)} fill={q.nom === 'Centre-ville' ? '#7a5238' : '#6b4a33'} stroke="#8a6a4c" strokeWidth={1} opacity={0.9} />
                    {q.blocs.map((b, i) => (
                      <rect key={i} x={b.x - b.l / 2} y={b.y - b.h / 2} width={b.l} height={b.h} fill="#a98460" opacity={0.75} transform={`rotate(${b.r} ${b.x} ${b.y})`} />
                    ))}
                  </g>
                ))}
                {plan.schema.piste ? <path d={chemin(plan.schema.piste)} stroke="#2b2f33" strokeWidth={26} strokeLinecap="round" /> : null}
                {plan.schema.piste ? <path d={chemin(plan.schema.piste)} stroke="#f4ead6" strokeWidth={2} strokeDasharray="18 14" /> : null}
                <path d={chemin(plan.schema.rocade, true)} fill="none" stroke="#d8c7a6" strokeWidth={5} opacity={0.8} />
                {!plan.routesReelles
                  ? plan.schema.routes.map((r) => <path key={r.vers} d={chemin(r.points)} fill="none" stroke="#efe3c8" strokeWidth={8} strokeLinecap="round" />)
                  : plan.schema.routes.map((r) => <path key={r.vers} d={chemin(r.points.slice(0, 3))} fill="none" stroke="#d8c7a6" strokeWidth={4} strokeLinecap="round" opacity={0.8} />)}
              </g>
              {plan.lacs.map((d, i) => (
                <path key={i} d={d} fill="#2f6f99" stroke="#4fa3d9" strokeWidth={1.5} />
              ))}
              {plan.fleuves.map((d, i) => (
                <path key={i} d={d} fill="none" stroke="#4fa3d9" strokeWidth={22} strokeLinecap="round" strokeLinejoin="round" opacity={0.95} />
              ))}
              {plan.fleuveSchematique ? <path d={plan.fleuveSchematique} fill="none" stroke="#4fa3d9" strokeWidth={22} strokeLinecap="round" strokeDasharray="1 0" opacity={0.85} /> : null}
              {plan.routes.map((r, i) => (
                <path key={i} d={r.d} fill="none" stroke={r.principale ? '#f4ead6' : '#d8c7a6'} strokeWidth={r.principale ? 9 : 6} strokeLinecap="round" strokeLinejoin="round" />
              ))}
              {plan.pont ? (
                <g transform={`translate(${plan.pont.x} ${plan.pont.y})`}>
                  <rect x={-22} y={-7} width={44} height={14} rx={3} fill="#d8c7a6" stroke="#2b2f33" strokeWidth={2} />
                  <text y={-16} textAnchor="middle" fontSize={28} fill="#cfe9ff" stroke="#0a0e11" strokeWidth={6} fontWeight={800}>
                    Pont
                  </text>
                </g>
              ) : null}
              {plan.schema.quartiers.map((q) => (
                <text key={q.nom} x={q.centre.x} y={q.centre.y} textAnchor="middle" fontSize={q.nom === 'Centre-ville' ? 32 : 26} fill="#ffe3b3" stroke="#0a0e11" strokeWidth={6} fontWeight={700}>
                  {q.nom}
                </text>
              ))}
              {plan.schema.routes.map((r) => {
                const a = (r.angle * Math.PI) / 180;
                const sx = Math.sin(a);
                const x = T / 2 + sx * 470;
                const y = T / 2 - Math.cos(a) * 440;
                // Texte tourné vers l'intérieur pour rester visible sur un écran étroit.
                const ancre = sx > 0.35 ? 'end' : sx < -0.35 ? 'start' : 'middle';
                return (
                  <text key={r.vers} x={x} y={y} textAnchor={ancre} fontSize={28} fill="#fff1cf" stroke="#0a0e11" strokeWidth={6} fontWeight={800}>
                    ➜ {r.vers}
                  </text>
                );
              })}
              {plan.lieux.map((l) => (
                <g
                  key={l.nom}
                  transform={`translate(${l.position.x} ${l.position.y})`}
                  style={{ cursor: 'pointer' }}
                  onClick={() => {
                    sonClic();
                    setChoisi(l.nom);
                  }}
                >
                  <circle r={choisi === l.nom ? 36 : 28} fill={COULEURS_LIEU[l.type]} stroke="#0a0e11" strokeWidth={5} />
                  <text y={10} textAnchor="middle" fontSize={28} fontWeight={900} fill="#1b1408" stroke="none">
                    {l.type === 'marche' ? 'M' : l.type === 'mission2' ? '2' : '1'}
                  </text>
                  <text y={-40} textAnchor="middle" fontSize={30} fill="#fff" stroke="#0a0e11" strokeWidth={7} fontWeight={800}>
                    {l.nom}
                  </text>
                </g>
              ))}
              <g transform="translate(60 70)" aria-hidden="true">
                <circle r={34} fill="rgba(21,27,32,.85)" stroke="#e2a63b" strokeWidth={2} />
                <path d="M0 -26 L9 4 L0 -2 L-9 4 Z" fill="#e2a63b" />
                <text y={24} textAnchor="middle" fontSize={16} fill="#fff" fontWeight={800}>
                  N
                </text>
              </g>
            </g>
          </svg>
        ) : null}
        <div className="carte-outils">
          <button className="bouton icone" aria-label="Zoomer" onClick={() => zoomer(1.6)}>
            <IconePlus width={22} height={22} />
          </button>
          <button className="bouton icone" aria-label="Dézoomer" onClick={() => zoomer(1 / 1.6)}>
            <IconeMoins width={22} height={22} />
          </button>
          <button className="bouton icone" aria-label="Recentrer" onClick={() => zoomer(null)}>
            <IconeRecentrer width={22} height={22} />
          </button>
        </div>
        <div className="legende tres-petit" style={{ bottom: 8 }}>
          <span>
            <b style={{ color: '#d9483b' }}>●1</b> Objectif phase 1 · <b style={{ color: '#e8892f' }}>●2</b> phase 2
          </span>
          <span>
            <b style={{ color: '#e2a63b' }}>●M</b> Grand marché · <b style={{ color: '#4fa3d9' }}>━</b> {plan?.fleuveReel ? 'fleuve (tracé réel)' : 'eau'}
          </span>
        </div>
      </div>
      <div className="feuille" style={{ position: 'relative', maxHeight: '34%', borderRadius: 0 }}>
        {choix ? (
          <div className="colonne" style={{ gap: 6 }}>
            <strong>{choix.nom}</strong>
            <span className="petit texte-2">
              {choix.type === 'marche'
                ? 'Cœur de la vie de la ville : à protéger, beaucoup de civils.'
                : choix.type === 'mission2' || choix.nom === ville.missions.phase2.lieu
                  ? `Phase 2 — ${ville.missions.phase2.titre}`
                  : `Phase 1 — ${ville.missions.phase1.titre}`}
            </span>
          </div>
        ) : (
          <div className="petit texte-2">Touche un lieu pour voir son rôle dans la mission. Glisse pour te déplacer, pince pour zoomer.</div>
        )}
        <div className="ligne" style={{ marginTop: 10 }}>
          <button
            className="bouton principal espace"
            onClick={() => {
              sonClic();
              naviguer('briefing', ville.id);
            }}
          >
            <IconeBriefing width={20} height={20} /> Briefing
          </button>
          <button
            className="bouton espace"
            onClick={() => {
              sonClic();
              naviguer('carte', ville.id);
            }}
          >
            <IconeCarte width={20} height={20} /> Carte
          </button>
        </div>
      </div>
    </div>
  );
}
