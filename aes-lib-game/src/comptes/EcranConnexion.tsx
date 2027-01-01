import { useRef, useState, type FormEvent } from 'react';
import { ajouterCompteImporte, connecter, creerCompte, ErreurCompte, listerComptes, PIN_MIN, PSEUDO_MIN, type Compte } from './comptes';
import { lireImport } from './fichier';
import { chargerSauvegarde, enregistrerSauvegarde } from './sauvegarde';
import { dataUrlVersBlob, ecrirePhoto } from './photos';
import { messageRadio } from '../sons/repliques';
import { sonClic, sonErreur, sonRadio } from '../sons/audio';
import { lireFichierTexte } from '../interface/Composants';
import { BRAISES, FondAnime } from '../interface/EcranMenu';
import { gradePourXp } from './grades';
import './connexion.css';
import { IconeTelecharger } from '../interface/Icones';

type Mode = 'connexion' | 'creation';

export function EcranConnexion({ onConnecte, notifier }: { onConnecte: (c: Compte) => void; notifier: (m: string) => void }) {
  const comptes = listerComptes();
  const [mode, setMode] = useState<Mode>(comptes.length ? 'connexion' : 'creation');
  const [pseudo, setPseudo] = useState(comptes[0]?.pseudo ?? '');
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [clavierChiffres, setClavierChiffres] = useState(true);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);

  async function valider(e: FormEvent) {
    e.preventDefault();
    setErreur(null);
    if (mode === 'creation' && pin !== pin2) {
      setErreur('Les deux codes PIN ne sont pas identiques.');
      sonErreur();
      return;
    }
    setEnCours(true);
    try {
      let c: Compte;
      if (mode === 'creation') {
        c = await creerCompte(pseudo, pin);
        const s = chargerSauvegarde(c.id);
        s.campagne.journal.unshift(messageRadio(`QG Ouaga à ${c.pseudo} : bienvenue dans la force commune. Première mission : Ouagadougou.`, new Date(), 'bf', 0));
        enregistrerSauvegarde(c.id, s);
      } else {
        c = await connecter(pseudo, pin);
      }
      sonRadio();
      onConnecte(c);
    } catch (err) {
      sonErreur();
      setErreur(err instanceof ErreurCompte || err instanceof Error ? err.message : 'Erreur inconnue.');
    } finally {
      setEnCours(false);
      setPin('');
      setPin2('');
    }
  }

  async function importer(f: File) {
    setErreur(null);
    try {
      const lu = lireImport(await lireFichierTexte(f));
      if (!lu.pseudo || !lu.empreinte) throw new Error('Ce fichier ne contient pas de compte complet. Importe-le depuis ton Profil.');
      const c = ajouterCompteImporte(lu.pseudo, lu.empreinte, lu.sauvegarde);
      for (const [id, url] of Object.entries(lu.photos)) await ecrirePhoto(c.id, id, dataUrlVersBlob(url));
      notifier(`Compte « ${c.pseudo} » importé. Connecte-toi avec son code PIN.`);
      setMode('connexion');
      setPseudo(c.pseudo);
    } catch (err) {
      sonErreur();
      setErreur((err as Error).message);
    }
  }

  const typePin = clavierChiffres ? 'numeric' : 'text';
  const changerMode = (m: Mode) => {
    sonClic();
    setMode(m);
    setErreur(null);
    if (m === 'creation') setPseudo('');
    else setPseudo(comptes[0]?.pseudo ?? '');
  };
  return (
    <div className="accueil connexion-cod">
      <div className="accueil-scene">
        <FondAnime anime />
        <div className="connexion-ombre" aria-hidden="true" />
        <div className="accueil-braises" aria-hidden="true">
          {BRAISES.map((b, i) => (
            <i key={i} style={{ left: `${b.gauche}%`, animationDelay: `${b.retard}s`, animationDuration: `${b.duree}s`, width: b.taille, height: b.taille }} />
          ))}
        </div>

        <div className="connexion-logo">
          <img src="./assets/intro/logo.webp" alt="AES LIB GAME" draggable={false} />
          <div className="accueil-logo-reflet" aria-hidden="true" style={{ WebkitMaskImage: 'url(./assets/intro/logo.webp)', maskImage: 'url(./assets/intro/logo.webp)' }} />
          <div className="connexion-devise">Force commune · Reconquête</div>
        </div>

        <section className="connexion-panneau" aria-label="Connexion">
          <div className="connexion-onglets" role="tablist">
            <button role="tab" aria-selected={mode === 'connexion'} onClick={() => changerMode('connexion')}>
              Connexion
            </button>
            <button role="tab" aria-selected={mode === 'creation'} onClick={() => changerMode('creation')}>
              Créer un compte
            </button>
          </div>

          <form className="connexion-formulaire" onSubmit={valider}>
            {mode === 'connexion' ? (
              comptes.length ? (
                <div className="connexion-soldats" role="radiogroup" aria-label="Soldat">
                  {comptes.map((c) => {
                    const g = gradePourXp(chargerSauvegarde(c.id).xp);
                    return (
                      <button
                        type="button"
                        role="radio"
                        key={c.id}
                        aria-checked={c.pseudo === pseudo}
                        className="connexion-soldat"
                        onClick={() => {
                          sonClic();
                          setPseudo(c.pseudo);
                        }}
                      >
                        <span className="connexion-insigne" aria-hidden="true">
                          {c.pseudo.slice(0, 2).toUpperCase()}
                        </span>
                        <span className="connexion-nom">
                          <strong>{c.pseudo}</strong>
                          <small>{g.nom}</small>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="connexion-vide">Aucun soldat sur ce téléphone.</p>
              )
            ) : (
              <label className="connexion-champ">
                <span>Nom de code</span>
                <input id="pseudo" value={pseudo} onChange={(e) => setPseudo(e.target.value)} autoComplete="username" maxLength={20} placeholder={`${PSEUDO_MIN} caractères minimum`} required />
              </label>
            )}

            {mode === 'creation' || comptes.length ? (
              <>
                <label className="connexion-champ">
                  <span>Code PIN{mode === 'creation' ? ` (${PIN_MIN} caractères min.)` : ''}</span>
                  <span className="connexion-pin">
                    <input
                      id="pin"
                      type="password"
                      inputMode={typePin}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      autoComplete={mode === 'creation' ? 'new-password' : 'current-password'}
                      maxLength={32}
                      placeholder="• • • •"
                      required
                    />
                    <button type="button" onClick={() => setClavierChiffres(!clavierChiffres)} aria-label="Changer de clavier">
                      {clavierChiffres ? 'ABC' : '123'}
                    </button>
                  </span>
                </label>
                {mode === 'creation' ? (
                  <label className="connexion-champ">
                    <span>Confirmer le PIN</span>
                    <input id="pin2" type="password" inputMode={typePin} value={pin2} onChange={(e) => setPin2(e.target.value)} autoComplete="new-password" maxLength={32} placeholder="• • • •" required />
                  </label>
                ) : null}
                {erreur ? (
                  <p className="connexion-erreur" role="alert">
                    {erreur}
                  </p>
                ) : null}
                <button className="bouton principal connexion-entrer" type="submit" disabled={enCours}>
                  {enCours ? 'Vérification…' : mode === 'creation' ? 'S’enrôler' : 'Entrer en service'}
                </button>
                <p className="connexion-securite">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" />
                  </svg>
                  PIN chiffré, jamais gardé en clair
                </p>
              </>
            ) : null}
          </form>

          <input ref={fichier} type="file" accept=".json,application/json" className="cache" onChange={(e) => e.target.files?.[0] && importer(e.target.files[0])} />
          <button type="button" className="connexion-importer" onClick={() => (sonClic(), fichier.current?.click())}>
            <IconeTelecharger width={16} /> Importer un compte (changement de téléphone)
          </button>
        </section>

        <p className="connexion-fiction">Fiction dans un futur proche · personnages et événements inventés</p>
      </div>
    </div>
  );
}
