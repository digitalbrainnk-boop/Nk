// Le joueur connecté : son compte, sa sauvegarde et les photos de son escouade.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Compte } from '../comptes/comptes';
import { enregistrerSauvegarde, type Sauvegarde } from '../comptes/sauvegarde';
import { ecrirePhoto, photosDuCompte, supprimerPhoto } from '../comptes/photos';
import { reglerSons } from '../sons/audio';

export interface Joueur {
  compte: Compte;
  sauvegarde: Sauvegarde;
  modifier: (f: (s: Sauvegarde) => Sauvegarde) => void;
  /** Adresses locales (blob:) des photos personnalisées, par soldat. */
  photos: Record<string, string>;
  changerPhoto: (soldatId: string, photo: Blob | null) => Promise<void>;
  rechargerPhotos: () => Promise<void>;
  remplacerSauvegarde: (s: Sauvegarde) => void;
  deconnexion: () => void;
  notifier: (message: string) => void;
}

const Contexte = createContext<Joueur | null>(null);

export function useJoueur(): Joueur {
  const j = useContext(Contexte);
  if (!j) throw new Error('Aucun joueur connecté');
  return j;
}

export function FournisseurJoueur({
  compte,
  sauvegardeInitiale,
  onDeconnexion,
  notifier,
  children,
}: {
  compte: Compte;
  sauvegardeInitiale: Sauvegarde;
  onDeconnexion: () => void;
  notifier: (m: string) => void;
  children: ReactNode;
}) {
  const [sauvegarde, setSauvegarde] = useState(sauvegardeInitiale);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const urls = useRef<string[]>([]);

  useEffect(() => {
    reglerSons(sauvegarde.reglages);
    document.documentElement.classList.toggle('reduit-animations', sauvegarde.reglages.graphismes === 'bas');
  }, [sauvegarde.reglages]);

  const rechargerPhotos = useCallback(async () => {
    const blobs = await photosDuCompte(compte.id);
    urls.current.forEach((u) => URL.revokeObjectURL(u));
    const nouvelles: Record<string, string> = {};
    for (const [id, b] of Object.entries(blobs)) nouvelles[id] = URL.createObjectURL(b);
    urls.current = Object.values(nouvelles);
    setPhotos(nouvelles);
  }, [compte.id]);

  useEffect(() => {
    void rechargerPhotos();
    return () => urls.current.forEach((u) => URL.revokeObjectURL(u));
  }, [rechargerPhotos]);

  const modifier = useCallback(
    (f: (s: Sauvegarde) => Sauvegarde) => {
      setSauvegarde((avant) => {
        const apres = f(avant);
        try {
          enregistrerSauvegarde(compte.id, apres);
        } catch (e) {
          notifier((e as Error).message);
        }
        return apres;
      });
    },
    [compte.id, notifier],
  );

  const changerPhoto = useCallback(
    async (soldatId: string, photo: Blob | null) => {
      if (photo) await ecrirePhoto(compte.id, soldatId, photo);
      else await supprimerPhoto(compte.id, soldatId);
      await rechargerPhotos();
    },
    [compte.id, rechargerPhotos],
  );

  const valeur = useMemo<Joueur>(
    () => ({
      compte,
      sauvegarde,
      modifier,
      photos,
      changerPhoto,
      rechargerPhotos,
      remplacerSauvegarde: (s) => modifier(() => s),
      deconnexion: onDeconnexion,
      notifier,
    }),
    [compte, sauvegarde, modifier, photos, changerPhoto, rechargerPhotos, onDeconnexion, notifier],
  );
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>;
}
