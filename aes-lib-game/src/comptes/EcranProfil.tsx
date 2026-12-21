// Profil du joueur : grade, XP, pays libérés, missions, précision, médailles,
// sauvegarde (export / import / réinitialisation) et sécurité du compte.
import { useRef, useState } from 'react';
import { CAMPAGNE, nombreVillesLiberees, paysLiberes, progressionGlobale, progressionPays } from '../campagne/moteur';
import { Anneau, Barre, Confirmation, Ecran, Insigne, lireFichierTexte, Modale, Section, telechargerTexte } from '../interface/Composants';
import { Drapeau } from '../interface/Drapeaux';
import { IconeEnvoyer, IconeMedaille, IconeSortie, IconeTelecharger } from '../interface/Icones';
import { useJoueur } from '../interface/joueur';
import { sonClic, sonDeblocage, sonErreur } from '../sons/audio';
import { changerPin, compteParId, ErreurCompte, PIN_MIN, supprimerCompte } from './comptes';
import { construireExport, lireImport, nomFichierExport, type ImportLu } from './fichier';
import { avancementGrade, gradePourXp, gradeSuivant, MEDAILLES, medaillesObtenues, precision } from './grades';
import { blobVersDataUrl, dataUrlVersBlob, ecrirePhoto, photosDuCompte, supprimerPhotosCompte } from './photos';
import { reinitialiserCampagne } from './sauvegarde';
import { envoyerSauvegarde, oublierSession, recupererSauvegarde, synchroConfiguree } from './supabase';

function duree(secondes: number) {
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  return h > 0 ? `${h} h ${String(m).padStart(2, '0')}` : `${m} min`;
}

type Fenetre = null | 'reinitialiser' | 'pin' | 'supprimer' | 'importer' | 'deconnexion';

export function EcranProfil() {
  const { compte, sauvegarde, modifier, remplacerSauvegarde, rechargerPhotos, deconnexion, notifier } = useJoueur();
  const [fenetre, setFenetre] = useState<Fenetre>(null);
  const [importLu, setImportLu] = useState<ImportLu | null>(null);
  const [enCours, setEnCours] = useState(false);
  const fichier = useRef<HTMLInputElement>(null);

  const c = sauvegarde.campagne;
  const grade = gradePourXp(sauvegarde.xp);
  const suivant = gradeSuivant(sauvegarde.xp);
  const obtenues = medaillesObtenues({ campagne: c, stats: sauvegarde.stats });
  const villes = nombreVillesLiberees(c);
  const liberes = paysLiberes(c);

  async function preparerExport(): Promise<{ nom: string; texte: string }> {
    const actuel = compteParId(compte.id) ?? compte;
    const blobs = await photosDuCompte(compte.id);
    const photos: Record<string, string> = {};
    for (const [id, b] of Object.entries(blobs)) photos[id] = await blobVersDataUrl(b);
    return { nom: nomFichierExport(compte.pseudo), texte: construireExport(actuel.pseudo, actuel.empreinte, sauvegarde, photos) };
  }

  async function exporter() {
    sonClic();
    setEnCours(true);
    try {
      const { nom, texte } = await preparerExport();
      telechargerTexte(nom, texte);
      notifier('Sauvegarde téléchargée. Garde ce fichier en lieu sûr.');
    } catch (e) {
      sonErreur();
      notifier(`Export impossible : ${(e as Error).message}`);
    } finally {
      setEnCours(false);
    }
  }

  const partageFichiers = typeof navigator !== 'undefined' && typeof navigator.canShare === 'function';
  async function partager() {
    sonClic();
    setEnCours(true);
    try {
      const { nom, texte } = await preparerExport();
      const f = new File([texte], nom, { type: 'application/json' });
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: 'Sauvegarde AES LIB GAME' });
      } else {
        telechargerTexte(nom, texte);
        notifier("Partage indisponible sur ce téléphone : le fichier a été téléchargé à la place.");
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') notifier(`Partage impossible : ${(e as Error).message}`);
    } finally {
      setEnCours(false);
    }
  }

  async function choisirFichier(f: File) {
    try {
      setImportLu(lireImport(await lireFichierTexte(f)));
      setFenetre('importer');
    } catch (e) {
      sonErreur();
      notifier((e as Error).message);
    } finally {
      if (fichier.current) fichier.current.value = '';
    }
  }

  async function appliquerImport() {
    if (!importLu) return;
    for (const [id, url] of Object.entries(importLu.photos)) await ecrirePhoto(compte.id, id, dataUrlVersBlob(url));
    remplacerSauvegarde(importLu.sauvegarde);
    await rechargerPhotos();
    setFenetre(null);
    setImportLu(null);
    sonDeblocage();
    notifier('Progression importée.');
  }

  async function synchroniser(sens: 'envoyer' | 'recuperer') {
    sonClic();
    setEnCours(true);
    try {
      if (sens === 'envoyer') {
        const blobs = await photosDuCompte(compte.id);
        await envoyerSauvegarde(compte.id, compte.pseudo, sauvegarde, Object.keys(blobs));
        notifier('Progression envoyée en ligne (sans les photos).');
      } else {
        const s = await recupererSauvegarde(compte.id);
        if (s) {
          remplacerSauvegarde(s);
          notifier('Progression récupérée.');
        } else notifier('Aucune progression en ligne pour ce compte.');
      }
    } catch (e) {
      sonErreur();
      notifier(`Synchronisation impossible : ${(e as Error).message}`);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Ecran titre="Profil">
      <Section className="accent">
        <div className="ligne" style={{ gap: 14, flexWrap: 'nowrap' }}>
          <Anneau pourcentage={progressionGlobale(c)} label="Campagne" />
          <div className="espace" style={{ minWidth: 0 }}>
            <div style={{ fontWeight: 900, fontSize: '1.25rem', overflow: 'hidden', textOverflow: 'ellipsis' }}>{compte.pseudo}</div>
            <div className="ligne">
              <Insigne niveau={grade.insigne} />
              <strong>{grade.nom}</strong>
              <span className="texte-2">· {sauvegarde.xp} XP</span>
            </div>
            <Barre valeur={avancementGrade(sauvegarde.xp)} label="Vers le grade suivant" />
            <div className="tres-petit texte-2" style={{ marginTop: 4 }}>
              {suivant ? `${suivant.xp - sauvegarde.xp} XP avant ${suivant.nom}` : 'Grade maximal atteint'}
            </div>
          </div>
        </div>
      </Section>

      <Section titre="Statistiques">
        <div className="stats">
          <div className="stat">
            <div className="valeur">{liberes.length}/4</div>
            <div className="nom">Pays libérés</div>
          </div>
          <div className="stat">
            <div className="valeur">{sauvegarde.stats.missions}</div>
            <div className="nom">Missions jouées</div>
          </div>
          <div className="stat">
            <div className="valeur">{precision(sauvegarde.stats)} %</div>
            <div className="nom">Précision</div>
          </div>
          <div className="stat">
            <div className="valeur">{villes.principales + villes.secondaires}</div>
            <div className="nom">Villes libérées</div>
          </div>
          <div className="stat">
            <div className="valeur">{obtenues.length}/{MEDAILLES.length}</div>
            <div className="nom">Médailles</div>
          </div>
          <div className="stat">
            <div className="valeur">{sauvegarde.survie.record}</div>
            <div className="nom">Record survie</div>
          </div>
          <div className="stat">
            <div className="valeur">{sauvegarde.stats.fautes}</div>
            <div className="nom">Fautes</div>
          </div>
          <div className="stat">
            <div className="valeur">{duree(sauvegarde.stats.tempsJeuSecondes)}</div>
            <div className="nom">Temps de jeu</div>
          </div>
        </div>
      </Section>

      <Section titre="Pays">
        <div className="colonne">
          {CAMPAGNE.pays.map((p) => {
            const pr = progressionPays(c, p.id);
            return (
              <div key={p.id} className="colonne" style={{ gap: 4 }}>
                <div className="ligne">
                  <Drapeau pays={p.id} className="drapeau-mini" />
                  <strong className="espace">{p.nom}</strong>
                  <span className="petit texte-2">
                    {pr.principalesLiberees}/{pr.principalesTotal} principales
                    {liberes.includes(p.id) ? ' · libéré' : ''}
                  </span>
                </div>
                <Barre valeur={pr.pourcentage / 100} verte={liberes.includes(p.id)} label={`Progression ${p.nom}`} />
              </div>
            );
          })}
        </div>
      </Section>

      <Section titre="Médailles">
        <div className="colonne" style={{ gap: 6 }}>
          {MEDAILLES.map((m) => {
            const ok = obtenues.includes(m.id);
            return (
              <div key={m.id} className={`medaille ${ok ? '' : 'non'}`}>
                <IconeMedaille width={30} height={30} style={{ color: ok ? 'var(--ambre)' : 'var(--gris)', flex: '0 0 30px' }} />
                <div>
                  <strong>{m.nom}</strong>
                  <div className="tres-petit texte-2">
                    {m.description} {ok ? '— obtenue' : ''}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Section>

      <Section titre="Sauvegarde">
        <p className="petit texte-2">
          Ta progression est enregistrée automatiquement sur ce téléphone. Exporte-la dans un fichier pour la garder ou la mettre sur un autre téléphone (photos de
          l'escouade incluses).
        </p>
        <div className="colonne">
          <button className="bouton principal" disabled={enCours} onClick={exporter}>
            <IconeTelecharger width={20} height={20} /> Exporter dans un fichier
          </button>
          {partageFichiers ? (
            <button className="bouton" disabled={enCours} onClick={partager}>
              <IconeEnvoyer width={20} height={20} /> Partager le fichier
            </button>
          ) : null}
          <button
            className="bouton"
            disabled={enCours}
            onClick={() => {
              sonClic();
              fichier.current?.click();
            }}
          >
            Importer un fichier de sauvegarde
          </button>
          <input ref={fichier} type="file" accept=".json,application/json" className="cache" onChange={(e) => e.target.files?.[0] && choisirFichier(e.target.files[0])} />
          <button
            className="bouton danger"
            onClick={() => {
              sonClic();
              setFenetre('reinitialiser');
            }}
          >
            Réinitialiser la campagne
          </button>
        </div>
      </Section>

      <Section titre="Synchronisation en ligne">
        {synchroConfiguree ? (
          <div className="colonne">
            <p className="petit texte-2">Envoie ta progression sur le serveur du jeu (les photos restent sur le téléphone, elles ne sont jamais envoyées).</p>
            <div className="ligne">
              <button className="bouton espace" disabled={enCours} onClick={() => synchroniser('envoyer')}>
                Envoyer
              </button>
              <button className="bouton espace" disabled={enCours} onClick={() => synchroniser('recuperer')}>
                Récupérer
              </button>
            </div>
          </div>
        ) : (
          <p className="petit texte-2">
            Non activée : le jeu fonctionne entièrement hors connexion. Le service est prêt pour Supabase (voir le fichier README) si tu veux l'activer plus tard.
          </p>
        )}
      </Section>

      <Section titre="Compte">
        <div className="colonne">
          <button
            className="bouton"
            onClick={() => {
              sonClic();
              setFenetre('pin');
            }}
          >
            Changer mon code PIN
          </button>
          <button
            className="bouton"
            onClick={() => {
              sonClic();
              setFenetre('deconnexion');
            }}
          >
            <IconeSortie width={20} height={20} /> Se déconnecter
          </button>
          <button
            className="bouton danger"
            onClick={() => {
              sonClic();
              setFenetre('supprimer');
            }}
          >
            Supprimer ce compte
          </button>
        </div>
      </Section>

      {fenetre === 'reinitialiser' ? (
        <Confirmation
          titre="Réinitialiser la campagne"
          message={
            <p>
              Toute la progression de la campagne et l'XP de <strong>{compte.pseudo}</strong> seront effacées. Les réglages, l'escouade, les photos et le record de survie
              sont gardés. Cette action est définitive.
            </p>
          }
          libelle="Tout réinitialiser"
          danger
          mot="OUI"
          onFermer={() => setFenetre(null)}
          onValider={() => {
            modifier((s) => reinitialiserCampagne(s));
            setFenetre(null);
            notifier('Campagne réinitialisée.');
          }}
        />
      ) : null}

      {fenetre === 'importer' && importLu ? (
        <Confirmation
          titre="Importer cette sauvegarde ?"
          message={
            <div className="colonne" style={{ gap: 6 }}>
              <p>
                Fichier de <strong>{importLu.pseudo ?? 'joueur inconnu'}</strong> : {importLu.sauvegarde.xp} XP, {gradePourXp(importLu.sauvegarde.xp).nom},{' '}
                {Object.keys(importLu.photos).length} photo(s).
              </p>
              <p className="info">La progression actuelle de « {compte.pseudo} » sera remplacée. Pense à l'exporter d'abord si tu veux la garder.</p>
            </div>
          }
          libelle="Remplacer ma progression"
          danger
          onFermer={() => {
            setFenetre(null);
            setImportLu(null);
          }}
          onValider={appliquerImport}
        />
      ) : null}

      {fenetre === 'deconnexion' ? (
        <Confirmation
          titre="Se déconnecter ?"
          message={<p>Ta progression reste enregistrée sur ce téléphone. Tu pourras te reconnecter avec ton pseudo et ton code PIN.</p>}
          libelle="Se déconnecter"
          onFermer={() => setFenetre(null)}
          onValider={() => deconnexion()}
        />
      ) : null}

      {fenetre === 'pin' ? <FenetrePin compteId={compte.id} onFermer={() => setFenetre(null)} notifier={notifier} /> : null}
      {fenetre === 'supprimer' ? (
        <FenetreSuppression
          compteId={compte.id}
          pseudo={compte.pseudo}
          onFermer={() => setFenetre(null)}
          onSupprime={() => {
            notifier(`Compte « ${compte.pseudo} » supprimé de ce téléphone.`);
            deconnexion();
          }}
        />
      ) : null}
    </Ecran>
  );
}

function ChampPin({ id, label, valeur, onChange }: { id: string; label: string; valeur: string; onChange: (v: string) => void }) {
  return (
    <div>
      <label className="etiquette" htmlFor={id}>
        {label}
      </label>
      <input id={id} className="champ" type="password" inputMode="numeric" autoComplete="off" value={valeur} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function FenetrePin({ compteId, onFermer, notifier }: { compteId: string; onFermer: () => void; notifier: (m: string) => void }) {
  const [ancien, setAncien] = useState('');
  const [nouveau, setNouveau] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  return (
    <Modale titre="Changer le code PIN" onFermer={onFermer}>
      <form
        className="colonne"
        onSubmit={async (e) => {
          e.preventDefault();
          setErreur(null);
          if (nouveau !== confirmation) {
            setErreur('Les deux nouveaux codes ne sont pas identiques.');
            return;
          }
          setEnCours(true);
          try {
            await changerPin(compteId, ancien, nouveau);
            notifier('Code PIN modifié.');
            onFermer();
          } catch (err) {
            sonErreur();
            setErreur(err instanceof ErreurCompte ? err.message : 'Modification impossible.');
          } finally {
            setEnCours(false);
          }
        }}
      >
        <ChampPin id="pin-ancien" label="Code PIN actuel" valeur={ancien} onChange={setAncien} />
        <ChampPin id="pin-nouveau" label={`Nouveau code PIN (${PIN_MIN} caractères minimum)`} valeur={nouveau} onChange={setNouveau} />
        <ChampPin id="pin-confirmation" label="Confirme le nouveau code" valeur={confirmation} onChange={setConfirmation} />
        {erreur ? <div className="erreur">{erreur}</div> : null}
        <div className="ligne">
          <button type="button" className="bouton espace" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="bouton principal espace" disabled={enCours || !ancien || nouveau.length < PIN_MIN}>
            Valider
          </button>
        </div>
      </form>
    </Modale>
  );
}

function FenetreSuppression({ compteId, pseudo, onFermer, onSupprime }: { compteId: string; pseudo: string; onFermer: () => void; onSupprime: () => void }) {
  const [pin, setPin] = useState('');
  const [mot, setMot] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  return (
    <Modale titre="Supprimer le compte" onFermer={onFermer}>
      <p>
        Le compte <strong>{pseudo}</strong>, sa progression et les photos de son escouade seront effacés de ce téléphone. Cette action est définitive : exporte ta
        sauvegarde avant si tu veux la garder.
      </p>
      <form
        className="colonne"
        onSubmit={async (e) => {
          e.preventDefault();
          setErreur(null);
          setEnCours(true);
          try {
            await supprimerCompte(compteId, pin);
            await supprimerPhotosCompte(compteId);
            oublierSession(compteId);
            onSupprime();
          } catch (err) {
            sonErreur();
            setErreur(err instanceof ErreurCompte ? err.message : 'Suppression impossible.');
            setEnCours(false);
          }
        }}
      >
        <ChampPin id="pin-suppression" label="Ton code PIN" valeur={pin} onChange={setPin} />
        <div>
          <label className="etiquette" htmlFor="mot-suppression">
            Tape « SUPPRIMER » pour confirmer
          </label>
          <input id="mot-suppression" className="champ" value={mot} onChange={(e) => setMot(e.target.value)} autoComplete="off" />
        </div>
        {erreur ? <div className="erreur">{erreur}</div> : null}
        <div className="ligne">
          <button type="button" className="bouton espace" onClick={onFermer}>
            Annuler
          </button>
          <button type="submit" className="bouton danger espace" disabled={enCours || !pin || mot.trim().toUpperCase() !== 'SUPPRIMER'}>
            Supprimer
          </button>
        </div>
      </form>
    </Modale>
  );
}
