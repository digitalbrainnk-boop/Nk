// Repos à la base après une mission : bilan du territoire, manger, boire, dormir,
// se changer, causer avec l'escouade, s'amuser. Chaque activité donne de la « forme »,
// utilisée au début de la mission suivante (santé en plus, compétence prête).
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import './repos.css';
import { useJoueur } from '../interface/joueur';
import { naviguer } from '../interface/navigation';
import { Etoiles } from '../interface/Icones';
import { Drapeau } from '../interface/Drapeaux';
import { Portrait } from '../escouade/Portrait';
import { soldat, SOLDATS } from '../escouade/soldats';
import { sonClic, sonDeblocage } from '../sons/audio';
import { sonManger, sonTissu } from '../sons/combat';
import { jouerFete } from '../sons/fete';
import { CAMPAGNE, nombreVillesLiberees, progressionGlobale, progressionPays } from '../campagne/moteur';
import { gradePourXp, gradeSuivant, precision } from '../comptes/grades';
import { estDebloque, TENUES } from '../combat/armes';
import { BOISSONS, JEUX, PLATS, recitJeu, SOMMEIL, SUJETS, type Choix, type Sujet } from './donnees';
import { derniereMission, suiteApresRepos } from './passage';

type Onglet = 'bilan' | 'manger' | 'boire' | 'dormir' | 'tenue' | 'causer' | 'jeux';

const ONGLETS: { id: Onglet; nom: string; icone: ReactNode }[] = [
  { id: 'bilan', nom: 'Bilan', icone: <path d="M4 20V10m6 10V4m6 16v-7m6 7H2" /> },
  { id: 'manger', nom: 'Manger', icone: <path d="M6 3v8a2 2 0 0 0 4 0V3M8 11v10M17 3c-2 2-3 5-3 8h4v10" /> },
  { id: 'boire', nom: 'Boire', icone: <path d="M7 3h10l-1.5 17a1 1 0 0 1-1 1h-5a1 1 0 0 1-1-1L7 3zm.5 6h9" /> },
  { id: 'dormir', nom: 'Se reposer', icone: <path d="M3 18V8m0 6h18v4M3 14c0-2 1-3 3-3h3v3m3 0V9h5a4 4 0 0 1 4 4v1" /> },
  { id: 'tenue', nom: 'Se changer', icone: <path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3c-1 2-2.5 3-4 3S9 5 8 3z" /> },
  { id: 'causer', nom: 'Causer', icone: <path d="M4 5h12v8H9l-4 3v-3H4zM18 9h2v8h-1v3l-4-3h-4v-2" /> },
  { id: 'jeux', nom: 'S’amuser', icone: <path d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 4 3 2.2-1.2 3.6h-3.6L9 9.2zM3.5 11 9 9.2m6 0 5.5 1.8M10.2 12.8 8 18m5.8-5.2L16 18" /> },
];

const NOMS: Record<string, string> = Object.fromEntries(SOLDATS.map((s) => [s.id, s.nom]));

function lireFaits(cle: string): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(cle) ?? '[]') as string[]);
  } catch {
    return new Set();
  }
}

export function EcranRepos() {
  const { sauvegarde, modifier } = useJoueur();
  const [onglet, setOnglet] = useState<Onglet>('bilan');
  // une soirée de repos par mission jouée : ce qui a déjà donné de la forme
  const cle = `aes-repos-${sauvegarde.stats.missions}-${sauvegarde.xp}`;
  const [faits, setFaits] = useState(() => lireFaits(cle));
  const [message, setMessage] = useState<{ texte: string; gain: number } | null>(null);
  const [nuit, setNuit] = useState(false);
  const [sujet, setSujet] = useState<Sujet | null>(null);
  const [nbRepliques, setNbRepliques] = useState(0);
  const [danse, setDanse] = useState(false);
  const arretMusique = useRef<(() => void) | null>(null);
  const forme = sauvegarde.forme;

  useEffect(() => () => arretMusique.current?.(), []);
  useEffect(() => {
    if (!sujet || nbRepliques >= sujet.repliques.length) return;
    const id = window.setTimeout(() => setNbRepliques((n) => n + 1), nbRepliques === 0 ? 150 : 1900);
    return () => window.clearTimeout(id);
  }, [sujet, nbRepliques]);

  /** Donne la forme d'une activité (une seule fois par soirée) et raconte ce qui se passe. */
  const gagner = (id: string, gain: number, recit: string) => {
    const deja = faits.has(id);
    const reel = deja ? 0 : Math.min(gain, 100 - forme);
    if (!deja) {
      const n = new Set(faits).add(id);
      setFaits(n);
      try {
        sessionStorage.setItem(cle, JSON.stringify([...n]));
      } catch {
        /* stockage de session indisponible : la soirée n'est simplement pas mémorisée */
      }
      if (reel > 0) modifier((s) => ({ ...s, forme: Math.min(100, s.forme + reel) }));
    }
    setMessage({ texte: deja ? `${recit} (forme déjà comptée ce soir)` : recit, gain: reel });
  };

  const choisirOnglet = (o: Onglet) => {
    sonClic();
    setOnglet(o);
    setMessage(null);
    if (o !== 'causer') setSujet(null);
  };

  const manger = (c: Choix) => {
    sonManger(false);
    // un seul vrai repas compte
    const repas = PLATS.some((p) => faits.has(p.id));
    if (repas && !faits.has(c.id)) {
      setMessage({ texte: `${c.recit} Vous êtes rassasié : la forme du repas est déjà comptée.`, gain: 0 });
      return;
    }
    gagner(c.id, c.forme, c.recit);
  };
  const boire = (c: Choix) => {
    sonManger(true);
    gagner(c.id, c.forme, c.recit);
  };
  const dormir = () => {
    sonTissu();
    setNuit(true);
    window.setTimeout(() => {
      gagner(SOMMEIL.id, SOMMEIL.forme, SOMMEIL.recit);
      setNuit(false);
      sonDeblocage();
    }, 2600);
  };
  const changer = (id: string, nom: string) => {
    sonTissu();
    modifier((s) => ({ ...s, armurerie: { ...s.armurerie, tenue: id } }));
    gagner('tenue', 10, `Douche, puis tenue propre : ${nom}. Elle sera portée à la prochaine mission.`);
  };
  const causer = (s: Sujet) => {
    sonClic();
    setSujet(s);
    setNbRepliques(0);
    gagner(`causer-${s.id}`, s.forme, 'L’escouade discute autour du feu.');
  };
  const jouer = (c: Choix) => {
    sonClic();
    if (c.id === 'musique') {
      arretMusique.current?.();
      arretMusique.current = jouerFete(9);
      setDanse(true);
      window.setTimeout(() => setDanse(false), 9000);
    }
    gagner(c.id, c.forme, c.recit || recitJeu(c.id, NOMS));
  };
  const continuer = () => {
    sonClic();
    arretMusique.current?.();
    const s = suiteApresRepos();
    naviguer(s.nom, s.param, true);
  };

  const tenues = TENUES.filter((t) => estDebloque(t, sauvegarde.xp, sauvegarde.economie.achats));
  const escouade = useMemo(() => [sauvegarde.escouade.principal, ...sauvegarde.escouade.coequipiers].map(soldat), [sauvegarde.escouade]);

  return (
    <div className="repos">
      <div
        className="repos-fond"
        aria-hidden="true"
        style={{ backgroundImage: 'linear-gradient(90deg, rgba(4,6,8,0.88) 0%, rgba(4,6,8,0.45) 38%, rgba(4,6,8,0.25) 60%, rgba(4,6,8,0.82) 100%), url(./assets/menu/base-repos.webp)' }}
      />
      <header className="repos-entete">
        <div className="repos-titre">
          <small>Base avancée · fin de journée</small>
          <h1>Repos de l’escouade</h1>
        </div>
        <div className="repos-forme" aria-label={`Forme : ${forme} sur 100`}>
          <div className="ligne" style={{ justifyContent: 'space-between' }}>
            <span>Forme</span>
            <strong>{forme}/100</strong>
          </div>
          <div className="repos-jauge">
            <i style={{ width: `${forme}%` }} />
          </div>
          <small>
            Mission suivante : +{Math.round(forme / 5)} % de santé{forme >= 80 ? ' · compétence prête' : ' · compétence prête à 80'}
          </small>
        </div>
        <button className="bouton principal repos-continuer" onClick={continuer}>
          Continuer
        </button>
      </header>

      <div className="repos-corps">
        <nav className="repos-actions" aria-label="Activités">
          {ONGLETS.map((o) => (
            <button key={o.id} className={`repos-action ${onglet === o.id ? 'actif' : ''}`} onClick={() => choisirOnglet(o.id)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                {o.icone}
              </svg>
              <span>{o.nom}</span>
            </button>
          ))}
        </nav>

        <section className="repos-panneau">
          {message ? (
            <p className="repos-message" role="status">
              {message.texte}
              {message.gain > 0 ? <b> +{message.gain} forme</b> : null}
            </p>
          ) : null}

          {onglet === 'bilan' ? <Bilan /> : null}

          {onglet === 'manger' ? (
            <Liste titre="Le dîner est servi" choix={PLATS} faits={faits} action={manger} libelle="Manger" />
          ) : null}

          {onglet === 'boire' ? <Liste titre="À boire, au frais" choix={BOISSONS} faits={faits} action={boire} libelle="Boire" /> : null}

          {onglet === 'dormir' ? (
            <div className="repos-grille">
              <div className="repos-choix">
                <strong>{SOMMEIL.nom}</strong>
                <small>{SOMMEIL.detail}</small>
                <small className="or">+{SOMMEIL.forme} forme</small>
                <button className="bouton" onClick={dormir} disabled={nuit}>
                  {faits.has(SOMMEIL.id) ? 'Se recoucher' : 'Dormir'}
                </button>
              </div>
              <div className="repos-choix">
                <strong>Sieste à l’ombre</strong>
                <small>Sous le hangar, sur une natte</small>
                <small className="or">+{Math.min(15, 100 - forme)} forme</small>
                <button
                  className="bouton"
                  onClick={() => {
                    sonTissu();
                    gagner('sieste', 15, 'Une heure de sieste sur la natte, à l’ombre du hangar. Le vent du soir est doux.');
                  }}
                >
                  Faire la sieste
                </button>
              </div>
            </div>
          ) : null}

          {onglet === 'tenue' ? (
            <div className="repos-grille">
              {tenues.map((t) => (
                <button key={t.id} className={`repos-choix bouton-choix ${sauvegarde.armurerie.tenue === t.id ? 'porte' : ''}`} onClick={() => changer(t.id, t.nom)}>
                  <span className={`echantillon-tenue ${t.id}`} aria-hidden="true" />
                  <strong>{t.nom}</strong>
                  <small>{sauvegarde.armurerie.tenue === t.id ? 'Portée actuellement' : 'Mettre cette tenue'}</small>
                </button>
              ))}
            </div>
          ) : null}

          {onglet === 'causer' ? (
            sujet ? (
              <div className="repos-dialogue">
                {sujet.repliques.slice(0, nbRepliques).map((r, i) => (
                  <div key={i} className={`repos-replique ${i % 2 ? 'droite' : ''}`}>
                    <Portrait soldat={soldat(r.qui)} petit />
                    <div>
                      <strong>{NOMS[r.qui]}</strong>
                      <p>{r.texte}</p>
                    </div>
                  </div>
                ))}
                {nbRepliques >= sujet.repliques.length ? (
                  <button className="bouton" onClick={() => setSujet(null)}>
                    Autre sujet
                  </button>
                ) : (
                  <p className="texte-2 petit">…</p>
                )}
              </div>
            ) : (
              <div className="repos-grille">
                {SUJETS.map((s) => (
                  <button key={s.id} className="repos-choix bouton-choix" onClick={() => causer(s)}>
                    <strong>{s.nom}</strong>
                    <small>{faits.has(`causer-${s.id}`) ? 'Déjà raconté · réécouter' : `+${s.forme} forme`}</small>
                  </button>
                ))}
              </div>
            )
          ) : null}

          {onglet === 'jeux' ? (
            <>
              <Liste titre="La soirée continue" choix={JEUX} faits={faits} action={jouer} libelle="Jouer" />
              {danse ? (
                <div className="repos-danse" aria-hidden="true">
                  {escouade.map((s, i) => (
                    <span key={s.id} style={{ animationDelay: `${i * 0.13}s` }}>
                      <Portrait soldat={s} petit />
                    </span>
                  ))}
                </div>
              ) : null}
            </>
          ) : null}
        </section>
      </div>
      {nuit ? (
        <div className="repos-nuit" role="status">
          <span>Zzz… Bonne nuit, soldat</span>
        </div>
      ) : null}
    </div>
  );
}

function Liste({ titre, choix, faits, action, libelle }: { titre: string; choix: Choix[]; faits: Set<string>; action: (c: Choix) => void; libelle: string }) {
  return (
    <>
      <div className="titre-section">{titre}</div>
      <div className="repos-grille">
        {choix.map((c) => (
          <button key={c.id} className="repos-choix bouton-choix" onClick={() => action(c)}>
            <strong>{c.nom}</strong>
            <small>{c.detail}</small>
            <small className="or">{faits.has(c.id) ? `✓ ${libelle} encore` : `${libelle} · +${c.forme} forme`}</small>
          </button>
        ))}
      </div>
    </>
  );
}

function Bilan() {
  const { sauvegarde } = useJoueur();
  const m = derniereMission();
  const g = gradePourXp(sauvegarde.xp);
  const sg = gradeSuivant(sauvegarde.xp);
  const villes = nombreVillesLiberees(sauvegarde.campagne);
  const heures = Math.floor(sauvegarde.stats.tempsJeuSecondes / 3600);
  const minutes = Math.floor((sauvegarde.stats.tempsJeuSecondes % 3600) / 60);
  return (
    <div className="repos-bilan">
      {m ? (
        <div className="repos-carte">
          <div className="ligne" style={{ justifyContent: 'space-between' }}>
            <strong>Dernière mission</strong>
            <Etoiles n={m.etoiles} />
          </div>
          <small className="texte-2">{m.titre}</small>
          <div className="repos-chiffres">
            <span>
              <b>{m.eliminations}</b>ennemis neutralisés
            </span>
            <span>
              <b>{m.captures}</b>redditions
            </span>
            <span>
              <b>{m.precision} %</b>précision
            </span>
            <span>
              <b>+{m.xp}</b>XP
            </span>
          </div>
          {m.villeLiberee ? <small className="or">Ville libérée : le drapeau flotte sur la place.</small> : null}
        </div>
      ) : null}
      <div className="repos-carte">
        <div className="ligne" style={{ justifyContent: 'space-between' }}>
          <strong>Territoire reconquis</strong>
          <strong className="or">{progressionGlobale(sauvegarde.campagne)} %</strong>
        </div>
        <small className="texte-2">
          {villes.principales} ville(s) principale(s) et {villes.secondaires} secondaire(s) libérée(s)
        </small>
        {CAMPAGNE.pays.map((p) => {
          const pr = progressionPays(sauvegarde.campagne, p.id);
          return (
            <div key={p.id} className="repos-pays">
              <Drapeau pays={p.id} className="drapeau-mini" />
              <span>{p.nom}</span>
              <div className="repos-jauge petite">
                <i style={{ width: `${pr.pourcentage}%` }} />
              </div>
              <small>{pr.ouvert ? `${pr.principalesLiberees}/${pr.principalesTotal}` : 'fermé'}</small>
            </div>
          );
        })}
      </div>
      <div className="repos-carte">
        <strong>Carrière</strong>
        <div className="repos-chiffres">
          <span>
            <b>{g.nom}</b>
            {sg ? `${sauvegarde.xp}/${sg.xp} XP vers ${sg.nom}` : `${sauvegarde.xp} XP · grade maximal`}
          </span>
          <span>
            <b>{sauvegarde.stats.missions}</b>missions
          </span>
          <span>
            <b>{precision(sauvegarde.stats)} %</b>précision
          </span>
          <span>
            <b>
              {heures ? `${heures} h ` : ''}
              {minutes} min
            </b>
            de terrain
          </span>
        </div>
      </div>
    </div>
  );
}
