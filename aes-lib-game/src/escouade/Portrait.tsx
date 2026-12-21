import { useEffect, useState } from 'react';
import { initiales, nomComplet, type Soldat } from './soldats';
import { useJoueur } from '../interface/joueur';
import { Drapeau } from '../interface/Drapeaux';

/**
 * Portrait d'un soldat : la photo importée par le joueur si elle existe,
 * sinon l'image d'origine (public/assets/soldats/). Si l'image manque ou
 * est abîmée, un badge avec les initiales s'affiche à la place.
 */
export function Portrait({ soldat, petit, apercu }: { soldat: Soldat; petit?: boolean; apercu?: string }) {
  const { photos } = useJoueur();
  const perso = apercu ?? photos[soldat.id];
  const source = perso ?? `./assets/soldats/${soldat.image}`;
  const [erreur, setErreur] = useState(false);
  useEffect(() => setErreur(false), [source]);

  return (
    <div className={`portrait ${petit ? 'petit' : ''}`}>
      {erreur ? (
        <div className="initiales" role="img" aria-label={`${nomComplet(soldat)} (image indisponible)`}>
          {initiales(soldat)}
        </div>
      ) : (
        <img src={source} alt={nomComplet(soldat)} loading="lazy" decoding="async" onError={() => setErreur(true)} />
      )}
      {/* Les portraits d'origine portent déjà l'écusson : on l'ajoute sur les photos importées et le badge. */}
      {perso || erreur ? <Drapeau pays={soldat.pays} className="drapeau-epaule" /> : null}
    </div>
  );
}
