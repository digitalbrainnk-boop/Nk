import { useRef, useState, type FormEvent } from 'react';
import { ajouterCompteImporte, connecter, creerCompte, ErreurCompte, listerComptes, PIN_MIN, PSEUDO_MIN, type Compte } from './comptes';
import { lireImport } from './fichier';
import { chargerSauvegarde, enregistrerSauvegarde } from './sauvegarde';
import { dataUrlVersBlob, ecrirePhoto } from './photos';
import { messageRadio } from '../sons/repliques';
import { sonClic, sonErreur, sonRadio } from '../sons/audio';
import { Embleme, lireFichierTexte } from '../interface/Composants';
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
  return (
    <div className="ecran" style={{ maxWidth: 520 }}>
      <div className="menu-titre">
        <Embleme taille={96} />
        <h1>AES LIB GAME</h1>
        <div className="sous-titre">Force commune · reconquête</div>
      </div>

      <div className="onglets" role="tablist" style={{ justifyContent: 'center', marginBottom: 12 }}>
        <button role="tab" className="onglet" aria-selected={mode === 'connexion'} onClick={() => (sonClic(), setMode('connexion'), setErreur(null))}>
          Connexion
        </button>
        <button role="tab" className="onglet" aria-selected={mode === 'creation'} onClick={() => (sonClic(), setMode('creation'), setErreur(null))}>
          Créer un compte
        </button>
      </div>

      <form className="carte-ui colonne" onSubmit={valider}>
        {mode === 'connexion' && comptes.length > 0 ? (
          <div>
            <span className="etiquette">Comptes sur ce téléphone</span>
            <div className="ligne">
              {comptes.map((c) => (
                <button type="button" key={c.id} className="onglet" aria-selected={c.pseudo === pseudo} onClick={() => setPseudo(c.pseudo)}>
                  {c.pseudo}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        {mode === 'connexion' && comptes.length === 0 ? <p className="info">Aucun compte sur ce téléphone : crée-en un, ou importe une sauvegarde.</p> : null}

        <div>
          <label className="etiquette" htmlFor="pseudo">
            Pseudo ({PSEUDO_MIN} caractères minimum)
          </label>
          <input id="pseudo" className="champ" value={pseudo} onChange={(e) => setPseudo(e.target.value)} autoComplete="username" maxLength={20} required />
        </div>
        <div>
          <label className="etiquette" htmlFor="pin">
            Code PIN ({PIN_MIN} caractères minimum)
          </label>
          <div className="ligne" style={{ flexWrap: 'nowrap' }}>
            <input
              id="pin"
              className="champ"
              type="password"
              inputMode={typePin}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              autoComplete={mode === 'creation' ? 'new-password' : 'current-password'}
              maxLength={32}
              required
            />
            <button type="button" className="bouton" onClick={() => setClavierChiffres(!clavierChiffres)} aria-label="Changer de clavier">
              {clavierChiffres ? 'ABC' : '123'}
            </button>
          </div>
        </div>
        {mode === 'creation' ? (
          <div>
            <label className="etiquette" htmlFor="pin2">
              Confirme le code PIN
            </label>
            <input id="pin2" className="champ" type="password" inputMode={typePin} value={pin2} onChange={(e) => setPin2(e.target.value)} autoComplete="new-password" maxLength={32} required />
            <p className="tres-petit texte-2">Ton code PIN n'est jamais enregistré en clair : seule une empreinte chiffrée est gardée sur ce téléphone.</p>
          </div>
        ) : null}
        {erreur ? (
          <p className="erreur" role="alert">
            {erreur}
          </p>
        ) : null}
        <button className="bouton principal plein" type="submit" disabled={enCours}>
          {enCours ? 'Vérification…' : mode === 'creation' ? 'Créer mon compte' : 'Me connecter'}
        </button>
      </form>

      <div className="carte-ui" style={{ marginTop: 12 }}>
        <div className="titre-section">Changer de téléphone</div>
        <p className="petit texte-2">Tu as exporté ta sauvegarde depuis ton profil ? Importe le fichier ici pour retrouver ton compte.</p>
        <input ref={fichier} type="file" accept=".json,application/json" className="cache" onChange={(e) => e.target.files?.[0] && importer(e.target.files[0])} />
        <button className="bouton plein" onClick={() => fichier.current?.click()}>
          <IconeTelecharger width={20} /> Importer un compte
        </button>
      </div>
      <p className="avertissement-fiction">Fiction dans un futur proche. Personnages, organisations et événements inventés.</p>
    </div>
  );
}
