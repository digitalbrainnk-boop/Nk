// Carte interactive : vue globale > pays > région > ville (plan).
// Glisser pour se déplacer, pincer pour zoomer, bouton « recentrer »,
// recherche de ville. Données : Natural Earth et geoBoundaries.
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { select } from 'd3-selection';
import { zoom as d3zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import 'd3-transition';
import { chargerAES, chargerPays, creerProjection, HAUTEUR, LARGEUR, normaliserNom, type DonneesAES, type DonneesPays, type Entite, type Projection } from './donnees';
import { CAMPAGNE, contreAttaqueActive, etatVille, infoVille, paysLibere, paysOuvert, prochainePhase, prochaineVillePrincipale, toutesLesVilles } from '../campagne/moteur';
import type { EtatCampagne, IdPays } from '../campagne/types';
import { useJoueur } from '../interface/joueur';
import { naviguer, retour } from '../interface/navigation';
import { IconeBriefing, IconeEtat, IconeFermer, IconeLoupe, IconeMoins, IconePlus, IconeRecentrer, IconeRetour, IconeVille, PastilleEtat, IconeAlerte } from '../interface/Icones';
import { sonClic } from '../sons/audio';

type Selection = { pays?: IdPays; region?: string };
type Feuille =
  | { type: 'ville'; id: string }
  | { type: 'lieu'; nom: string; pays: IdPays; region?: string; lat: number; lon: number }
  | { type: 'region'; pays: IdPays; id: string }
  | null;

const IDS_PAYS: IdPays[] = ['bf', 'mali', 'niger', 'soudan'];
const NOMS_CAMPAGNE = new Set(toutesLesVilles().map((i) => normaliserNom(i.ville.nom)));

function etatPays(c: EtatCampagne, id: IdPays): 'libre' | 'ouvert' | 'ferme' {
  if (paysLibere(c, id)) return 'libre';
  return paysOuvert(c, id) ? 'ouvert' : 'ferme';
}

/** Couche de fond (ne bouge pas avec la progression : rendue une seule fois). */
const Fond = memo(function Fond({ aes, chemin }: { aes: DonneesAES; chemin: Projection['chemin'] }) {
  const voisins = useMemo(() => aes.voisins.features.map((f) => chemin(f) ?? '').join(' '), [aes, chemin]);
  return (
    <>
      <path className="voisin" d={voisins} />
      {aes.voisins.features.map((f, i) => {
        const c = chemin.centroid(f);
        if (!Number.isFinite(c[0]) || c[0] < -50 || c[0] > LARGEUR + 50 || c[1] < -50 || c[1] > HAUTEUR + 50) return null;
        return (
          <text key={i} className="etiquette-voisin" x={c[0]} y={c[1]} textAnchor="middle">
            {f.properties.nom}
          </text>
        );
      })}
    </>
  );
});

export default function EcranCarte({ villeFocus }: { villeFocus?: string }) {
  const { sauvegarde } = useJoueur();
  const c = sauvegarde.campagne;
  const graphismes = sauvegarde.reglages.graphismes;
  const [aes, setAes] = useState<DonneesAES | null>(null);
  const [paysDonnees, setPaysDonnees] = useState<Partial<Record<IdPays, DonneesPays>>>({});
  const [erreur, setErreur] = useState<string | null>(null);
  const [span, setSpan] = useState(60); // largeur visible en degrés de longitude
  const [selection, setSelection] = useState<Selection>({});
  const [feuille, setFeuille] = useState<Feuille>(null);
  const [recherche, setRecherche] = useState('');
  const [rechercheOuverte, setRechercheOuverte] = useState(false);

  const zone = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const groupe = useRef<SVGGElement>(null);
  const comportement = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const transformation = useRef<ZoomTransform>(zoomIdentity);
  const focusFait = useRef(false);

  useEffect(() => {
    chargerAES()
      .then(setAes)
      .catch((e: Error) => setErreur(e.message));
    Promise.all(IDS_PAYS.map((id) => chargerPays(id).then((d) => [id, d] as const)))
      .then((liste) => setPaysDonnees(Object.fromEntries(liste)))
      .catch((e: Error) => setErreur(e.message));
  }, []);

  const proj = useMemo(() => (aes ? creerProjection(aes) : null), [aes]);

  const taille = () => ({ w: zone.current?.clientWidth ?? 360, h: zone.current?.clientHeight ?? 600 });

  // ---------- zoom ----------
  useEffect(() => {
    if (!proj || !svg.current) return;
    const s = select(svg.current);
    const z = d3zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.3, 400])
      .clickDistance(8)
      .on('zoom', (ev: { transform: ZoomTransform }) => {
        transformation.current = ev.transform;
        groupe.current?.setAttribute('transform', ev.transform.toString());
        svg.current?.style.setProperty('--k', String(ev.transform.k));
        const visible = (taille().w / ev.transform.k) * proj.degresParUnite;
        setSpan((avant) => (Math.abs(avant - visible) / avant > 0.08 ? visible : avant));
      });
    comportement.current = z;
    s.call(z);
    const { w, h } = taille();
    s.call(z.transform, transformPourBoite([[0, 0], [LARGEUR, HAUTEUR]], w, h, 0.98));
    return () => {
      s.on('.zoom', null);
    };
  }, [proj]);

  function transformPourBoite(b: [[number, number], [number, number]], w: number, h: number, marge = 0.86, hauteurUtile = h) {
    const [[x0, y0], [x1, y1]] = b;
    const k = Math.min(400, marge / Math.max((x1 - x0) / w, (y1 - y0) / hauteurUtile));
    return zoomIdentity
      .translate(w / 2, hauteurUtile / 2)
      .scale(k)
      .translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
  }

  const allerA = useCallback((t: ZoomTransform, duree = 650) => {
    if (!svg.current || !comportement.current) return;
    const s = select(svg.current);
    if (duree === 0 || sauvegarde.reglages.graphismes === 'bas') s.call(comportement.current.transform, t);
    else s.transition().duration(duree).call(comportement.current.transform, t);
  }, [sauvegarde.reglages.graphismes]);

  const cadrer = useCallback(
    (f: Entite | GeoJSON.FeatureCollection, avecFeuille = false) => {
      if (!proj) return;
      const { w, h } = taille();
      allerA(transformPourBoite(proj.chemin.bounds(f as GeoJSON.Feature), w, h, 0.86, avecFeuille ? h * 0.58 : h));
    },
    [proj, allerA],
  );

  const centrerSur = useCallback(
    (lon: number, lat: number, largeurDegres: number) => {
      if (!proj) return;
      const p = proj.projection([lon, lat]);
      if (!p) return;
      const { w, h } = taille();
      const k = w / (largeurDegres / proj.degresParUnite);
      allerA(zoomIdentity.translate(w / 2, h * 0.3).scale(k).translate(-p[0], -p[1]));
    },
    [proj, allerA],
  );

  function recentrer() {
    sonClic();
    if (!aes || !proj) return;
    const d = selection.pays ? paysDonnees[selection.pays] : undefined;
    const r = selection.region && d ? d.regions.features.find((f) => f.properties.id === selection.region) : undefined;
    if (r) cadrer(r, !!feuille);
    else if (d) cadrer(d.pays, !!feuille);
    else {
      const { w, h } = taille();
      allerA(transformPourBoite([[0, 0], [LARGEUR, HAUTEUR]], w, h, 0.98));
    }
  }

  function zoomer(facteur: number) {
    sonClic();
    if (!svg.current || !comportement.current) return;
    select(svg.current).transition().duration(250).call(comportement.current.scaleBy, facteur);
  }

  // Désélectionne quand le joueur dézoome nettement au-delà de la sélection
  // (seulement en dézoomant : un zoom vers une ville ne doit rien effacer).
  const spanPrecedent = useRef(span);
  useEffect(() => {
    const dezoome = span > spanPrecedent.current;
    spanPrecedent.current = span;
    if (!dezoome) return;
    if (selection.region && span > 14) setSelection((s) => ({ pays: s.pays }));
    else if (selection.pays && span > 32) setSelection({});
  }, [span, selection]);

  // Ville demandée dans l'adresse (#/carte/ouagadougou) : on y va directement.
  useEffect(() => {
    if (!proj || focusFait.current || !villeFocus) return;
    try {
      const { ville, pays } = infoVille(villeFocus);
      focusFait.current = true;
      setSelection({ pays: pays.id, region: ville.region });
      setFeuille({ type: 'ville', id: ville.id });
      setTimeout(() => centrerSur(ville.lon, ville.lat, 4), 50);
    } catch {
      focusFait.current = true;
    }
  }, [proj, villeFocus, centrerSur]);

  // ---------- recherche ----------
  const index = useMemo(() => {
    const out: { nom: string; pays: IdPays; region?: string; lat: number; lon: number; campagne?: string }[] = [];
    for (const { ville, pays } of toutesLesVilles()) out.push({ nom: ville.nom, pays: pays.id, region: ville.region, lat: ville.lat, lon: ville.lon, campagne: ville.id });
    for (const id of IDS_PAYS) {
      for (const f of paysDonnees[id]?.villes.features ?? []) {
        const nom = f.properties.nom as string;
        if (out.some((o) => normaliserNom(o.nom) === normaliserNom(nom))) continue;
        const [lon, lat] = (f.geometry as GeoJSON.Point).coordinates;
        out.push({ nom, pays: id, region: f.properties.region, lat, lon });
      }
    }
    return out;
  }, [paysDonnees]);
  const resultats = useMemo(() => {
    const q = normaliserNom(recherche);
    if (!q) return [];
    return index.filter((v) => normaliserNom(v.nom).includes(q)).slice(0, 12);
  }, [index, recherche]);

  function choisirResultat(r: (typeof index)[number]) {
    sonClic();
    setRechercheOuverte(false);
    setRecherche('');
    setSelection({ pays: r.pays, region: r.region });
    setFeuille(r.campagne ? { type: 'ville', id: r.campagne } : { type: 'lieu', nom: r.nom, pays: r.pays, region: r.region, lat: r.lat, lon: r.lon });
    centrerSur(r.lon, r.lat, 3.5);
  }

  // ---------- rendu ----------
  const etage = {
    regions: span <= 34,
    etiquettesRegions: span <= 24,
    routes: graphismes !== 'bas' && span <= (graphismes === 'eleve' ? 16 : 10),
    provinces: graphismes !== 'bas' && span <= 7,
    villes: span <= 12,
    etiquettesVilles: span <= 7,
    secondaires: span <= 34,
  };

  const prochaine = prochaineVillePrincipale(c);
  const nomsCampagne = NOMS_CAMPAGNE;
  const nomRegion = (pays: IdPays, id?: string) => (id ? paysDonnees[pays]?.regions.features.find((f) => f.properties.id === id)?.properties.nom : undefined);

  if (erreur) {
    return (
      <div className="ecran">
        <p className="erreur">Impossible d'ouvrir la carte : {erreur}</p>
        <button className="bouton" onClick={() => retour()}>
          Retour
        </button>
      </div>
    );
  }

  const niveau = selection.region ? 'Région' : selection.pays ? 'Pays' : 'Vue globale';

  return (
    <div className="ecran-carte">
      <div className="carte-barre">
        <button className="bouton icone" aria-label="Retour" onClick={() => (sonClic(), retour())}>
          <IconeRetour width={22} />
        </button>
        <div className="espace" style={{ position: 'relative' }}>
          <input
            className="champ"
            style={{ minHeight: 44, paddingLeft: 38 }}
            placeholder="Rechercher une ville…"
            value={recherche}
            onFocus={() => setRechercheOuverte(true)}
            onChange={(e) => {
              setRecherche(e.target.value);
              setRechercheOuverte(true);
            }}
            aria-label="Rechercher une ville"
          />
          <IconeLoupe width={20} style={{ position: 'absolute', left: 10, top: 12, color: 'var(--texte-2)' }} />
        </div>
      </div>
      <nav className="fil" aria-label="Niveau de la carte">
        <button aria-current={!selection.pays} onClick={() => (setSelection({}), setFeuille(null), recentrerGlobal())}>
          AES · 4 pays
        </button>
        {selection.pays ? (
          <>
            ›
            <button
              aria-current={!selection.region}
              onClick={() => {
                setSelection({ pays: selection.pays });
                setFeuille(null);
                const d = paysDonnees[selection.pays!];
                if (d) cadrer(d.pays);
              }}
            >
              {CAMPAGNE.pays.find((p) => p.id === selection.pays)?.nom}
            </button>
          </>
        ) : null}
        {selection.region && selection.pays ? (
          <>
            › <button aria-current="true">{nomRegion(selection.pays, selection.region) ?? selection.region}</button>
          </>
        ) : null}
      </nav>
      <div className="carte-zone" ref={zone}>
        {!aes || !proj ? <div className="chargement">Chargement des cartes…</div> : null}
        <svg ref={svg} className="carte" role="img" aria-label="Carte de la campagne">
          <defs>
            <pattern id="hachures" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="8" height="8" fill="rgba(240,181,74,0.08)" />
              <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(240,181,74,0.45)" strokeWidth="2" />
            </pattern>
          </defs>
          <g ref={groupe}>
            {aes && proj ? (
              <>
                <Fond aes={aes} chemin={proj.chemin} />
                {aes.pays.features.map((f) => {
                  const id = f.properties.id as IdPays;
                  return (
                    <path
                      key={id}
                      className={`pays ${etatPays(c, id)}`}
                      d={proj.chemin(f) ?? ''}
                      onClick={() => {
                        sonClic();
                        setSelection({ pays: id });
                        setFeuille(null);
                        cadrer(paysDonnees[id]?.pays ?? f);
                      }}
                    >
                      <title>{f.properties.nom}</title>
                    </path>
                  );
                })}
                {etage.regions
                  ? IDS_PAYS.map((id) =>
                      paysDonnees[id]?.regions.features.map((r) => (
                        <path
                          key={id + r.properties.id}
                          className={`region ${etatPays(c, id) === 'ferme' ? 'ferme' : ''} ${selection.region === r.properties.id && selection.pays === id ? 'choisie' : ''}`}
                          d={proj.chemin(r) ?? ''}
                          onClick={() => {
                            sonClic();
                            setSelection({ pays: id, region: r.properties.id });
                            setFeuille({ type: 'region', pays: id, id: r.properties.id });
                            cadrer(r, true);
                          }}
                        />
                      )),
                    )
                  : null}
                {etage.provinces && paysDonnees.bf?.provinces ? <path className="province" d={paysDonnees.bf.provinces.features.map((f) => proj.chemin(f) ?? '').join(' ')} /> : null}
                {aes.lacs.features.map((f, i) => (
                  <path key={'l' + i} className="lac" d={proj.chemin(f) ?? ''} />
                ))}
                <path className="fleuve" d={(etage.regions ? IDS_PAYS.flatMap((id) => paysDonnees[id]?.fleuves.features ?? []) : aes.fleuves.features).map((f) => proj.chemin(f) ?? '').join(' ')} />
                {etage.routes
                  ? IDS_PAYS.map((id) => {
                      const r = paysDonnees[id]?.routes.features ?? [];
                      return (
                        <g key={'r' + id}>
                          <path className="route-principale" d={r.filter((x) => x.properties.type === 'principale').map((x) => proj.chemin(x) ?? '').join(' ')} />
                          <path className="route-secondaire" d={r.filter((x) => x.properties.type === 'secondaire').map((x) => proj.chemin(x) ?? '').join(' ')} />
                        </g>
                      );
                    })
                  : null}
                <path className="zone-liptako" d={proj.chemin(aes.zoneLiptako.features[0]) ?? ''} />

                {/* étiquettes */}
                {!etage.etiquettesRegions
                  ? aes.pays.features.map((f) => {
                      const [x, y] = proj.chemin.centroid(f);
                      return (
                        <text key={'e' + f.properties.id} className="etiquette-pays" x={x} y={y} textAnchor="middle">
                          {f.properties.nom}
                        </text>
                      );
                    })
                  : IDS_PAYS.map((id) =>
                      paysDonnees[id]?.regions.features.map((r) => {
                        const [x, y] = proj.chemin.centroid(r);
                        return (
                          <text key={'er' + id + r.properties.id} className="etiquette-region" x={x} y={y} textAnchor="middle">
                            {r.properties.nom}
                          </text>
                        );
                      }),
                    )}
                {etage.villes
                  ? IDS_PAYS.map((id) =>
                      paysDonnees[id]?.villes.features.map((v) => {
                        // Une ville de la campagne a déjà son marqueur : pas de doublon.
                        if (nomsCampagne.has(normaliserNom(v.properties.nom))) return null;
                        const p = proj.projection((v.geometry as GeoJSON.Point).coordinates as [number, number]);
                        if (!p) return null;
                        const lon = (v.geometry as GeoJSON.Point).coordinates[0];
                        const lat = (v.geometry as GeoJSON.Point).coordinates[1];
                        return (
                          <g
                            key={'v' + id + v.properties.nom}
                            transform={`translate(${p[0]},${p[1]})`}
                            className="marqueur"
                            onClick={() => {
                              sonClic();
                              setFeuille({ type: 'lieu', nom: v.properties.nom, pays: id, region: v.properties.region, lat, lon });
                            }}
                          >
                            <g className="echelle-inverse">
                              <circle r={14} fill="transparent" />
                              <circle r={v.properties.capitale ? 4.5 : 3} className={`point-ville ${v.properties.capitale ? 'capitale' : ''}`} />
                              {etage.etiquettesVilles ? (
                                <text x={6} y={-6} className="etiquette-ville" style={{ fontSize: 11, strokeWidth: 2.5 }}>
                                  {v.properties.nom}
                                </text>
                              ) : null}
                            </g>
                          </g>
                        );
                      }),
                    )
                  : null}

                {/* villes de la campagne : couleur + icône d'état */}
                {toutesLesVilles()
                  .filter((i) => i.principale || etage.secondaires)
                  .map(({ ville, principale }) => {
                    const p = proj.projection([ville.lon, ville.lat]);
                    if (!p) return null;
                    const etat = etatVille(c, ville.id);
                    const contre = contreAttaqueActive(c, ville.id);
                    // Vue globale : petits marqueurs, seul le nom de la prochaine ville est écrit.
                    const vueGlobale = span > 34;
                    const rayon = vueGlobale ? 7 : principale ? 11 : 8;
                    const etiquette = vueGlobale ? ville.id === prochaine?.id : span <= 24 || principale;
                    return (
                      <g
                        key={ville.id}
                        className={`marqueur ${etat} ${principale ? '' : 'secondaire'}`}
                        transform={`translate(${p[0]},${p[1]})`}
                        onClick={() => {
                          sonClic();
                          const pays = infoVille(ville.id).pays.id;
                          setSelection({ pays, region: ville.region });
                          setFeuille({ type: 'ville', id: ville.id });
                        }}
                      >
                        <title>{`${ville.nom} — ${etat}`}</title>
                        <g className="echelle-inverse">
                          <circle r={22} fill="transparent" />
                          {etat === 'a_liberer' && prochainePhase(c, ville.id) ? <circle className="halo" r={rayon + 2} /> : null}
                          <circle className="fond" r={rayon} />
                          <g transform={`translate(${-rayon * 0.62},${-rayon * 0.62}) scale(${(rayon * 1.24) / 24})`} style={{ color: '#fff' }}>
                            <IconeEtat etat={etat} width={24} height={24} strokeWidth={2.6} />
                          </g>
                          {contre ? (
                            <g transform={`translate(${rayon - 2},${-rayon - 8}) scale(0.6)`} style={{ color: '#ffd166' }}>
                              <IconeAlerte width={24} height={24} strokeWidth={3} />
                            </g>
                          ) : null}
                          {etiquette ? (
                            <text x={rayon + 4} y={4} className="etiquette-ville" style={{ fontSize: principale ? 12 : 10.5, strokeWidth: 3 }}>
                              {ville.nom}
                            </text>
                          ) : null}
                        </g>
                      </g>
                    );
                  })}
              </>
            ) : null}
          </g>
        </svg>

        <span className="carte-niveau">{niveau}</span>
        <div className="carte-outils">
          <button className="bouton icone" aria-label="Zoomer" onClick={() => zoomer(1.8)}>
            <IconePlus width={22} />
          </button>
          <button className="bouton icone" aria-label="Dézoomer" onClick={() => zoomer(1 / 1.8)}>
            <IconeMoins width={22} />
          </button>
          <button className="bouton icone" aria-label="Recentrer" onClick={recentrer}>
            <IconeRecentrer width={22} />
          </button>
          <button className="bouton vue-ensemble" aria-label="Vue d'ensemble : tout le territoire" onClick={() => (setSelection({}), setFeuille(null), recentrerGlobal())}>
            Vue
            <br />
            d’ensemble
          </button>
        </div>
        {!feuille ? <Legende /> : null}
        <span className="carte-source">© Natural Earth · geoBoundaries (OCHA)</span>

        {rechercheOuverte && recherche ? (
          <div className="recherche-resultats" role="listbox">
            {resultats.length === 0 ? <p className="petit" style={{ padding: 12 }}>Aucune ville trouvée.</p> : null}
            {resultats.map((r) => (
              <button key={r.pays + r.nom} role="option" aria-selected={false} onClick={() => choisirResultat(r)}>
                {r.campagne ? <PastilleEtat etat={etatVille(c, r.campagne)} /> : <span className="puce">Ville</span>}
                <span className="espace">
                  <strong>{r.nom}</strong>
                  <br />
                  <span className="tres-petit texte-2">
                    {CAMPAGNE.pays.find((p) => p.id === r.pays)?.nom}
                    {nomRegion(r.pays, r.region) ? ` · ${nomRegion(r.pays, r.region)}` : ''}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ) : null}

        {feuille ? <FeuilleInfo feuille={feuille} c={c} paysDonnees={paysDonnees} onFermer={() => setFeuille(null)} onCadrerRegion={(f) => cadrer(f, true)} /> : null}
      </div>
    </div>
  );

  function recentrerGlobal() {
    sonClic();
    const { w, h } = taille();
    allerA(transformPourBoite([[0, 0], [LARGEUR, HAUTEUR]], w, h, 0.98));
  }
}

function Legende() {
  const [ouverte, setOuverte] = useState(false);
  return (
    <div className="legende">
      <button className="bouton discret petit" style={{ minHeight: 30, padding: '2px 6px' }} onClick={() => setOuverte(!ouverte)} aria-expanded={ouverte}>
        Légende {ouverte ? '▾' : '▸'}
      </button>
      {ouverte ? (
        <>
          <PastilleEtat etat="a_liberer" />
          <PastilleEtat etat="stabilisation" />
          <PastilleEtat etat="liberee" />
          <PastilleEtat etat="verrouillee" />
          <PastilleEtat etat="liberee" contreAttaque />
          <span className="tres-petit" style={{ color: 'var(--ambre)' }}>
            ▨ Zone Liptako-Gourma
          </span>
          <span className="tres-petit" style={{ color: '#8fd0ff' }}>
            ━ Fleuves
          </span>
          <span className="tres-petit">┅ Routes principales</span>
        </>
      ) : null}
    </div>
  );
}

function FeuilleInfo({
  feuille,
  c,
  paysDonnees,
  onFermer,
  onCadrerRegion,
}: {
  feuille: NonNullable<Feuille>;
  c: EtatCampagne;
  paysDonnees: Partial<Record<IdPays, DonneesPays>>;
  onFermer: () => void;
  onCadrerRegion: (f: Entite) => void;
}) {
  const fermer = (
    <button className="bouton icone discret" aria-label="Fermer" onClick={onFermer}>
      <IconeFermer width={20} />
    </button>
  );
  if (feuille.type === 'ville') {
    const { ville, pays, principale, index } = infoVille(feuille.id);
    const etat = etatVille(c, ville.id);
    const phase = prochainePhase(c, ville.id);
    const region = paysDonnees[pays.id]?.regions.features.find((r) => r.properties.id === ville.region)?.properties.nom;
    return (
      <div className="feuille">
        <div className="ligne" style={{ flexWrap: 'nowrap' }}>
          <h2 className="espace">{ville.nom}</h2>
          {fermer}
        </div>
        <div className="ligne" style={{ margin: '6px 0' }}>
          <PastilleEtat etat={etat} contreAttaque={contreAttaqueActive(c, ville.id)} />
          <span className="puce">{principale ? `Principale n° ${index + 1}` : 'Secondaire'}</span>
          <span className="puce">
            {pays.nom}
            {region ? ` · ${region}` : ''}
          </span>
        </div>
        <p className="petit texte-2">
          {phase ? `Prochaine mission : ${ville.missions[phase].titre}` : etat === 'liberee' ? 'Ville libérée.' : 'Ville verrouillée.'} · {ville.lat.toFixed(3)}°, {ville.lon.toFixed(3)}°
        </p>
        <div className="ligne" style={{ marginTop: 8 }}>
          <button className="bouton principal espace" onClick={() => naviguer('briefing', ville.id)}>
            <IconeBriefing width={18} /> Briefing
          </button>
          <button className="bouton espace" onClick={() => naviguer('ville', ville.id)}>
            <IconeVille width={18} /> Vue ville
          </button>
        </div>
      </div>
    );
  }
  if (feuille.type === 'lieu') {
    const region = paysDonnees[feuille.pays]?.regions.features.find((r) => r.properties.id === feuille.region)?.properties.nom;
    return (
      <div className="feuille">
        <div className="ligne" style={{ flexWrap: 'nowrap' }}>
          <h2 className="espace">{feuille.nom}</h2>
          {fermer}
        </div>
        <p className="petit texte-2">
          {CAMPAGNE.pays.find((p) => p.id === feuille.pays)?.nom}
          {region ? ` · région ${region}` : ''} · {feuille.lat.toFixed(3)}°, {feuille.lon.toFixed(3)}°
        </p>
        <p className="petit">Ville hors campagne (pas de mission ici pour l'instant).</p>
      </div>
    );
  }
  const r = paysDonnees[feuille.pays]?.regions.features.find((x) => x.properties.id === feuille.id);
  if (!r) return null;
  const p = r.properties;
  const villes = toutesLesVilles().filter((i) => i.pays.id === feuille.pays && i.ville.region === feuille.id);
  return (
    <div className="feuille">
      <div className="ligne" style={{ flexWrap: 'nowrap' }}>
        <h2 className="espace">Région : {p.nom}</h2>
        {fermer}
      </div>
      <p className="petit texte-2">
        {CAMPAGNE.pays.find((x) => x.id === feuille.pays)?.nom} · chef-lieu : {p.chefLieu}
        {p.ex ? ` · ancienne région : ${p.ex}` : ''}
      </p>
      {Array.isArray(p.provinces) && p.provinces.length ? <p className="petit">Provinces : {p.provinces.join(', ')}</p> : null}
      {Array.isArray(p.nouvelles) && p.nouvelles.length ? (
        <p className="tres-petit texte-2">Nouvelle province 2025 (limites pas encore publiées en données ouvertes) : {p.nouvelles.join(', ')}</p>
      ) : null}
      {villes.length ? (
        <div className="liste-villes" style={{ marginTop: 8 }}>
          {villes.map(({ ville }) => (
            <button key={ville.id} className="ville-ligne" onClick={() => naviguer('briefing', ville.id)}>
              <span className="espace nom">{ville.nom}</span>
              <PastilleEtat etat={etatVille(c, ville.id)} contreAttaque={contreAttaqueActive(c, ville.id)} />
            </button>
          ))}
        </div>
      ) : (
        <p className="petit texte-2">Aucune ville de campagne dans cette région.</p>
      )}
      <button className="bouton plein" style={{ marginTop: 8 }} onClick={() => onCadrerRegion(r)}>
        <IconeRecentrer width={18} /> Cadrer la région
      </button>
    </div>
  );
}
