// Écran de combat : présentation de la mission, jeu en plein écran
// paysage, pause et bilan (étoiles, XP, déblocages).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './combat.css';
import { useJoueur } from '../interface/joueur';
import { naviguer, retour } from '../interface/navigation';
import { Etoiles, IconeDiamant, IconePiece } from '../interface/Icones';
import { Drapeau } from '../interface/Drapeaux';
import { contexteAudio, sonClic, sonDeblocage, sonErreur } from '../sons/audio';
import { arreterMusique } from '../sons/musique';
import { demanderPaysage } from '../interface/orientation';
import { soldat, SOLDATS, nomComplet } from '../escouade/soldats';
import { CAMPAGNE, estLiberee, infoVille, pays as paysCampagne, villeOuverte } from '../campagne/moteur';
import type { Evenement } from '../campagne/types';
import { DIFFICULTES } from '../ennemis/unites';
import { Moteur, type EtatHUD } from './moteur/moteur';
import { prechargerTextures } from './moteur/materiaux';
import { prechargerPersonnages } from './moteur/personnages';
import { prechargerVehicules } from './moteur/vehiculesReels';
import { prechargerArmes } from './moteur/armesReelles';
import type { ResultatCombat } from './moteur/mission';
import { HUD } from './HUD';
import { estDebloque, TENUES } from './armes';
import { preparerRepos } from '../base/passage';
import { appliquerResultat, type Issue } from './resultat';
import { briefingDe, genreDe, missionJouable, adresseMission, type ModeCombat } from './modes';
import { creerMission } from './fabrique';
import { formatDuree, PRECISION_MIN } from './notation';

type Phase = 'intro' | 'jeu' | 'pause' | 'bilan' | 'erreur';

const NOMS_DIFFICULTE = { recrue: 'Recrue', soldat: 'Soldat', veteran: 'Vétéran' } as const;

function texteEvenement(e: Evenement): string | null {
  switch (e.type) {
    case 'xp':
      return null;
    case 'ville-stabilisee':
      return `${infoVille(e.ville).ville.nom} : zone reprise, stabilisation en cours (orange).`;
    case 'ville-liberee':
      return `${infoVille(e.ville).ville.nom} est libérée ! (vert)`;
    case 'pays-libere':
      return `${paysCampagne(e.pays).nom} : toutes les villes principales sont libérées !`;
    case 'pays-ouvert':
      return `Nouvelle zone d'opérations ouverte : ${paysCampagne(e.pays).nom}.`;
    case 'contre-attaque':
      return `Alerte : contre-attaque ennemie sur ${infoVille(e.ville).ville.nom}.`;
    default:
      return null;
  }
}

/** Plein écran paysage (le reste est géré par le module d'orientation). */
const pleinEcranPaysage = async () => demanderPaysage();

export default function EcranCombat({ mode }: { mode: ModeCombat }) {
  const { sauvegarde, modifier, notifier } = useJoueur();
  const definition = useMemo(() => creerMission(mode), [mode]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [tentative, setTentative] = useState(0);
  const [moteur, setMoteur] = useState<Moteur | null>(null);
  const [etat, setEtat] = useState<EtatHUD | null>(null);
  const [erreur, setErreur] = useState('');
  const [bilan, setBilan] = useState<{ r: ResultatCombat; issue: Issue } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const moteurDemarre = useRef(new WeakSet<Moteur>());
  const derniere = useRef(sauvegarde);
  derniere.current = sauvegarde;
  const debug = typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');

  const principal = soldat(sauvegarde.escouade.principal);
  const coequipiers = sauvegarde.escouade.coequipiers.map((id) => SOLDATS.find((s) => s.id === id)).filter((s): s is NonNullable<typeof s> => !!s);

  useEffect(() => {
    arreterMusique();
  }, []);

  const surFin = useCallback(
    (r: ResultatCombat) => {
      const issue = appliquerResultat(derniere.current, genreDe(mode), r);
      if (issue.erreur) notifier(issue.erreur);
      modifier(() => issue.sauvegarde);
      setBilan({ r, issue });
      setPhase('bilan');
      if (r.succes) sonDeblocage();
      else sonErreur();
    },
    [mode, modifier, notifier],
  );

  // Création du moteur (et re-création pour « Recommencer »)
  useEffect(() => {
    if (!definition || !canvas.current || !zone.current) return;
    let m: Moteur | null = null;
    let annule = false;
    const id = window.setTimeout(async () => {
      try {
        const s = derniere.current;
        // textures réalistes (sol, murs, écorces…) chargées une seule fois
        await Promise.all([prechargerTextures(s.reglages.graphismes), prechargerPersonnages(s.reglages.graphismes), prechargerVehicules(s.reglages.graphismes), prechargerArmes(s.reglages.graphismes)]);
        if (annule || !canvas.current || !zone.current) return;
        m = new Moteur({
          canvas: canvas.current!,
          zone: zone.current!,
          graphismes: s.reglages.graphismes,
          sensibilite: s.reglages.sensibilite,
          difficulte: s.difficulte,
          soldat: principal,
          coequipiers,
          armurerie: s.armurerie,
          mission: creerMission(mode)!, // toujours neuve : l'état de la mission vit dans sa fermeture
          surHUD: setEtat,
          surFin,
          surPause: () => setPhase((p) => (p === 'jeu' ? 'pause' : p)),
          surErreur: (msg) => notifier(msg),
          debug,
          ameliorations: s.economie.ameliorations,
          commandant: s.commandant,
          tenuesDispo: TENUES.filter((t) => estDebloque(t, s.xp, s.economie.achats)).map((t) => t.id),
          surTenue: (id) => modifier((x) => ({ ...x, armurerie: { ...x.armurerie, tenue: id } })),
          forme: s.forme,
        });
        // la forme du repos ne sert qu'une fois
        if (s.forme > 0) modifier((x) => ({ ...x, forme: 0 }));
        m.apercu();
        setMoteur(m);
      } catch (e) {
        console.error(e);
        setErreur(
          /webgl|context/i.test(String(e))
            ? 'Ce téléphone ou ce navigateur ne permet pas l’affichage 3D (WebGL). Essayez avec Chrome à jour ou l’application APK.'
            : `Impossible de préparer la mission : ${(e as Error).message}`,
        );
        setPhase('erreur');
      }
    }, 40);
    return () => {
      annule = true;
      window.clearTimeout(id);
      m?.detruire();
      setMoteur(null);
      setEtat(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [definition, tentative]);

  const commencer = async () => {
    sonClic();
    void contexteAudio()?.resume?.();
    await pleinEcranPaysage();
    if (!moteur) return;
    setPhase('jeu');
    if (!moteurDemarre.current.has(moteur)) {
      moteurDemarre.current.add(moteur);
      moteur.demarrer();
    }
  };
  const reprendre = () => {
    sonClic();
    void pleinEcranPaysage();
    moteur?.reprendre();
    setPhase('jeu');
  };
  const recommencer = () => {
    sonClic();
    setBilan(null);
    setPhase('intro');
    setTentative((t) => t + 1);
  };
  const quitter = () => {
    sonClic();
    if (mode.genre === 'campagne') retour(`briefing--${mode.ville}`);
    else if (mode.genre === 'rapide') retour('rapide');
    else retour('menu');
  };

  const verrou =
    mode.genre !== 'campagne'
      ? ''
      : !villeOuverte(sauvegarde.campagne, mode.ville) && !estLiberee(sauvegarde.campagne, mode.ville)
        ? `${infoVille(mode.ville).ville.nom} est encore verrouillée dans la campagne.`
        : mode.phase === 'phase2' && !sauvegarde.campagne.villes[mode.ville]?.phase1
          ? 'La phase 2 s’ouvre quand la phase 1 est réussie.'
          : '';
  if (verrou && phase !== 'bilan') {
    return (
      <div className="combat-message">
        <p>{verrou}</p>
        <button className="bouton principal" onClick={() => naviguer('briefing', mode.genre === 'campagne' ? mode.ville : undefined, true)}>
          Briefing
        </button>
      </div>
    );
  }
  if (!definition) {
    return (
      <div className="combat-message">
        <p>Cette mission n’est pas encore jouable : elle arrive à l’étape 3.</p>
        <button className="bouton principal" onClick={() => retour('campagne')}>
          Retour
        </button>
      </div>
    );
  }

  const quetes = definition.quetes;
  const diff = DIFFICULTES[sauvegarde.difficulte];

  return (
    <div className="combat">
      <div ref={zone} className="combat-zone" key={`zone-${tentative}`}>
        <canvas ref={canvas} className="combat-canvas" />
      </div>
      {phase === 'jeu' || phase === 'pause' ? <HUD etat={etat} moteur={moteur} reglages={sauvegarde.reglages} nomSoldat={nomComplet(principal)} debug={debug} /> : null}

      {phase === 'intro' ? (
        <div className="combat-voile">
          <div className="combat-carte">
            <div className="ligne" style={{ justifyContent: 'space-between' }}>
              <span className="puce">{mode.genre === 'campagne' ? (mode.phase === 'phase1' ? 'Phase 1' : 'Phase 2') : mode.genre === 'rapide' ? 'Opération rapide' : 'Entraînement'}</span>
              <span className="puce">Difficulté : {NOMS_DIFFICULTE[sauvegarde.difficulte]}</span>
            </div>
            <h2 style={{ marginTop: 8 }}>{definition.titre}</h2>
            <p className="texte-2 petit">{definition.lieu}</p>
            <p>{briefingDe(mode)}</p>
            {quetes.length ? (
              <>
                <div className="titre-section">Quêtes secondaires (+{CAMPAGNE.xp.quete} XP)</div>
                <ul className="petit" style={{ margin: '2px 0 6px', paddingLeft: 20 }}>
                  {quetes.map((q) => (
                    <li key={q.id}>{q.texte}</li>
                  ))}
                </ul>
              </>
            ) : null}
            <p className="tres-petit texte-2">
              Vous jouez {nomComplet(principal)} · compétence « {principal.competence.nom} » : {principal.competence.description}
              {definition.sansCoequipiers || mode.genre === 'entrainement' ? '' : ` Coéquipiers IA : ${coequipiers.map((c) => c.nom).join(' et ')}.`} Fautes permises : {diff.fautesMax - 1}.
            </p>
            <p className="tres-petit texte-2">
              Téléphone : joystick à gauche, glisser à droite pour regarder ; bouton « Soutien » (missiles, avion cargo, renforts) ; touchez la mini-carte pour voir tout le secteur. Clavier : ZQSD/WASD, souris, R, G, C, F, E, V, M. Temps de référence : {formatDuree(definition.parSecondes)}.
            </p>
            <div className="ligne" style={{ marginTop: 10 }}>
              <button className="bouton principal" onClick={() => void commencer()} disabled={!moteur}>
                {moteur ? 'Commencer' : 'Préparation du terrain…'}
              </button>
              <button className="bouton" onClick={quitter}>
                Retour
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {phase === 'pause' ? (
        <div className="combat-voile">
          <div className="combat-carte">
            <h2>Pause</h2>
            <p className="petit">
              <strong>Objectif :</strong> {etat?.objectif} {etat?.detail ? `— ${etat.detail}` : ''}
            </p>
            {quetes.length ? (
              <ul className="petit" style={{ margin: '2px 0 6px', paddingLeft: 20 }}>
                {quetes.map((q) => (
                  <li key={q.id}>{q.texte}</li>
                ))}
              </ul>
            ) : null}
            <label className="etiquette" htmlFor="sens-combat">
              Sensibilité de la visée : {sauvegarde.reglages.sensibilite.toFixed(1)}
            </label>
            <input
              id="sens-combat"
              type="range"
              min={0.3}
              max={3}
              step={0.1}
              value={sauvegarde.reglages.sensibilite}
              onChange={(e) => {
                const v = Number(e.target.value);
                moteur?.reglerSensibilite(v);
                modifier((s) => ({ ...s, reglages: { ...s.reglages, sensibilite: v } }));
              }}
              style={{ width: '100%' }}
            />
            <div className="ligne" style={{ marginTop: 10 }}>
              <button className="bouton principal" onClick={reprendre}>
                Reprendre
              </button>
              <button className="bouton" onClick={recommencer}>
                Recommencer
              </button>
              <button className="bouton danger" onClick={quitter}>
                Quitter la mission
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {phase === 'bilan' && bilan ? <Bilan bilan={bilan} mode={mode} titre={definition.titre} onRejouer={recommencer} onQuitter={quitter} /> : null}

      {phase === 'erreur' ? (
        <div className="combat-voile">
          <div className="combat-carte">
            <h2>Affichage impossible</h2>
            <p>{erreur}</p>
            <button className="bouton principal" onClick={quitter}>
              Retour
            </button>
          </div>
        </div>
      ) : null}

    </div>
  );
}

/** Coffres surprise à ouvrir (toucher) puis récapitulatif de l'argent et des diamants gagnés. */
function Butin({ bilan }: { bilan: { r: ResultatCombat; issue: Issue } }) {
  const coffres = bilan.r.butin?.coffres ?? [];
  const [ouverts, setOuverts] = useState<boolean[]>(() => coffres.map(() => false));
  const tous = ouverts.every(Boolean);
  const g = bilan.issue.gains;
  if (!g.lignes.length && !coffres.length) return null;
  const nom = (r: string) => (r === 'or' ? 'Or' : r === 'argent' ? 'Argent' : 'Bronze');
  return (
    <>
      {coffres.length ? (
        <>
          <div className="titre-section">{tous ? 'Coffres ouverts' : 'Touchez les coffres pour les ouvrir'}</div>
          <div className="coffres-bilan">
            {coffres.map((c, i) => (
              <button
                key={i}
                type="button"
                className={`coffre ${c.rarete} ${ouverts[i] ? 'ouvert' : ''}`}
                aria-label={ouverts[i] ? `Coffre ${nom(c.rarete)} : ${c.argent} pièces${c.diamants ? ` et ${c.diamants} diamant(s)` : ''}` : `Ouvrir le coffre ${nom(c.rarete)}`}
                onClick={() => {
                  if (ouverts[i]) return;
                  sonDeblocage();
                  setOuverts((o) => o.map((v, k) => (k === i ? true : v)));
                }}
              >
                <span className="boite" aria-hidden="true" />
                <span className="rarete">{nom(c.rarete)}</span>
                {ouverts[i] ? (
                  <span className="contenu">
                    <span>
                      <IconePiece /> {c.argent}
                    </span>
                    {c.diamants ? (
                      <span>
                        <IconeDiamant /> {c.diamants}
                      </span>
                    ) : null}
                  </span>
                ) : (
                  <span className="tres-petit">Toucher</span>
                )}
              </button>
            ))}
          </div>
        </>
      ) : null}
      {tous ? (
        <div className="gains">
          {g.lignes.map((l, i) => (
            <div key={i} className="ligne-gain">
              <span>{l.texte}</span>
              <span>
                +{l.argent} pièces{l.diamants ? ` · +${l.diamants} diamant${l.diamants > 1 ? 's' : ''}` : ''}
              </span>
            </div>
          ))}
          <div className="total">
            <span>
              <IconePiece /> +{g.argent}
            </span>
            {g.diamants ? (
              <span>
                <IconeDiamant /> +{g.diamants}
              </span>
            ) : null}
            <button type="button" className="bouton discret" onClick={() => naviguer('boutique', undefined, true)}>
              Boutique
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function Bilan({ bilan, mode, titre, onRejouer, onQuitter }: { bilan: { r: ResultatCombat; issue: Issue }; mode: ModeCombat; titre: string; onRejouer: () => void; onQuitter: () => void }) {
  const { r, issue } = bilan;
  const n = issue.note;
  const evenements = issue.evenements.map(texteEvenement).filter((t): t is string => !!t);
  const liberee = issue.evenements.some((e) => e.type === 'ville-liberee');
  const paysDrapeau = mode.genre === 'campagne' ? infoVille(mode.ville).pays.id : mode.genre === 'rapide' ? mode.config.pays : 'bf';
  const suite = mode.genre === 'campagne' && r.succes && mode.phase === 'phase1' && missionJouable(mode.ville, 'phase2');
  // après une victoire : soirée de repos à la base, puis on reprend où le bilan menait
  const allerAuRepos = () => {
    sonClic();
    preparerRepos(
      { titre, eliminations: r.eliminations, captures: r.captures, precision: n.precisionPourcent, etoiles: n.etoiles, xp: issue.xp, duree: r.duree, villeLiberee: liberee },
      suite
        ? { nom: 'mission', param: adresseMission(mode.ville, 'phase2') }
        : mode.genre === 'campagne'
          ? { nom: 'campagne', param: infoVille(mode.ville).pays.id }
          : mode.genre === 'rapide'
            ? { nom: 'rapide' }
            : { nom: 'menu' },
    );
    naviguer('repos', undefined, true);
  };

  return (
    <div className="combat-voile">
      <div className="combat-carte bilan">
        <div className="ligne" style={{ justifyContent: 'space-between' }}>
          <h2>{r.succes ? 'Mission accomplie' : 'Mission échouée'}</h2>
          {r.succes ? <Etoiles n={n.etoiles} /> : null}
        </div>
        <p className="texte-2 petit">
          {titre} · {r.raison}
        </p>
        {liberee ? (
          <div className="ligne bilan-drapeau">
            <Drapeau pays={paysDrapeau} className="drapeau-mini" />
            <strong>Le drapeau est levé.</strong>
          </div>
        ) : null}
        <div className="bilan-grille">
          <div className={n.temps ? 'ok' : ''}>
            <span>Temps</span>
            <strong>{formatDuree(r.duree)}</strong>
            <small>référence {formatDuree(r.parSecondes)}</small>
          </div>
          <div className={n.precision ? 'ok' : ''}>
            <span>Précision</span>
            <strong>{n.precisionPourcent} %</strong>
            <small>
              {r.touches}/{r.tirs} tirs · objectif {Math.round(PRECISION_MIN * 100)} %
            </small>
          </div>
          <div className={n.civils ? 'ok' : ''}>
            <span>Civils protégés</span>
            <strong>{r.fautes === 0 ? 'Oui' : `${r.fautes} faute${r.fautes > 1 ? 's' : ''}`}</strong>
            <small>{r.civilsSauves ? `${r.civilsSauves} civil(s) évacué(s)` : 'aucune faute = 1 étoile'}</small>
          </div>
          <div>
            <span>Ennemis</span>
            <strong>{r.eliminations}</strong>
            <small>{r.captures ? `${r.captures} reddition(s)` : 'neutralisés'}</small>
          </div>
        </div>
        {r.quetes.length || r.quetesEchouees.length ? (
          <p className="petit">
            Quêtes : {r.quetes.length ? `réussies ${r.quetes.length}` : ''}
            {r.quetes.length && r.quetesEchouees.length ? ' · ' : ''}
            {r.quetesEchouees.length ? `ratées ${r.quetesEchouees.length}` : ''}
          </p>
        ) : null}
        <p className="bilan-xp">{issue.xp > 0 ? `+${issue.xp} XP` : r.succes ? 'Aucune XP nouvelle (déjà gagnée)' : 'Pas d’XP : réessayez !'}</p>
        <Butin bilan={bilan} />
        {evenements.map((t) => (
          <p key={t} className="info petit">
            {t}
          </p>
        ))}
        <div className="ligne" style={{ marginTop: 10 }}>
          {r.succes && mode.genre !== 'entrainement' ? (
            <button className="bouton principal" onClick={allerAuRepos}>
              Repos à la base
            </button>
          ) : null}
          {suite ? (
            <button className="bouton" onClick={() => naviguer('mission', adresseMission(mode.ville, 'phase2'), true)}>
              Phase 2 : {infoVille(mode.ville).ville.missions.phase2.titre}
            </button>
          ) : null}
          {mode.genre === 'campagne' && r.succes && !suite ? (
            <button className="bouton" onClick={() => naviguer('campagne', infoVille(mode.ville).pays.id, true)}>
              Campagne
            </button>
          ) : null}
          {mode.genre === 'rapide' ? (
            <button className={`bouton ${r.succes ? '' : 'principal'}`} onClick={() => naviguer('rapide', undefined, true)}>
              Nouvelle opération
            </button>
          ) : null}
          <button className={`bouton ${!r.succes ? 'principal' : ''}`} onClick={onRejouer}>
            {r.succes ? 'Rejouer' : 'Réessayer'}
          </button>
          <button className="bouton" onClick={mode.genre === 'campagne' ? () => naviguer('briefing', mode.ville, true) : onQuitter}>
            {mode.genre === 'campagne' ? 'Briefing' : 'Quitter'}
          </button>
          <button className="bouton discret" onClick={() => naviguer('menu', undefined, true)}>
            Menu
          </button>
        </div>
      </div>
    </div>
  );
}
