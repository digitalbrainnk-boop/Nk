// Interface de combat : vie, munitions, mini-carte, objectif, temps,
// radio sous-titrée et boutons tactiles (déplaçables dans les Réglages).
// Les éléments qui bougent à chaque image (réticule, marqueur, mini-carte,
// joystick) sont mis à jour directement par le moteur, sans React.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as PE, type ReactNode } from 'react';
import { CarteComplete } from './CarteComplete';
import type { Reglages } from '../comptes/sauvegarde';
import type { Ordre } from './moteur/types';
import type { EtatHUD, Moteur } from './moteur/moteur';
import { formatDuree } from './notation';

type Action = 'recharger' | 'grenade' | 'competence' | 'interagir' | 'changerArme' | 'accroupir' | 'bouclier' | 'pause';

function stop(e: PE) {
  e.stopPropagation();
  e.preventDefault();
}

function BoutonTactile({
  id,
  libelle,
  position,
  taille,
  actif,
  onDown,
  children,
  className = '',
  style,
}: {
  id: string;
  libelle: string;
  position: { x: number; y: number };
  taille: number;
  actif?: boolean;
  onDown: (e: PE<HTMLButtonElement>) => void;
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <button
      type="button"
      data-bouton={id}
      aria-label={libelle}
      className={`bt ${actif ? 'actif' : ''} ${className}`}
      style={{ left: `${position.x}%`, top: `${position.y}%`, width: taille, height: taille, ...style }}
      onPointerDown={(e) => {
        stop(e);
        onDown(e);
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children ?? <span>{libelle}</span>}
    </button>
  );
}

export function HUD({ etat, moteur, reglages, nomSoldat, debug }: { etat: EtatHUD | null; moteur: Moteur | null; reglages: Reglages; nomSoldat: string; debug?: boolean }) {
  const reticule = useRef<HTMLDivElement>(null);
  const marqueur = useRef<HTMLDivElement>(null);
  const marqueurTexte = useRef<HTMLSpanElement>(null);
  const minicarte = useRef<HTMLCanvasElement>(null);
  const degats = useRef<HTMLDivElement>(null);
  const touche = useRef<HTMLDivElement>(null);
  const eclair = useRef<HTMLDivElement>(null);
  const direction = useRef<HTMLDivElement>(null);
  const joyBase = useRef<HTMLDivElement>(null);
  const joyBouton = useRef<HTMLDivElement>(null);
  const [carte, setCarte] = useState(false);
  const [menuSoutien, setMenuSoutien] = useState(false);

  // touches M (carte) et V (menu soutien)
  useEffect(() => {
    if (!moteur) return;
    moteur.controles.surRaccourci = (r) => {
      if (r === 'carte') setCarte((v) => !v);
      else setMenuSoutien((v) => !v);
    };
    return () => {
      moteur.controles.surRaccourci = undefined;
    };
  }, [moteur]);
  // la mission se termine : on ferme la carte et le menu
  useEffect(() => {
    if (etat?.fin) {
      setCarte(false);
      setMenuSoutien(false);
    }
  }, [etat?.fin]);

  useEffect(() => {
    if (!moteur) return;
    moteur.lierHUD({
      reticule: reticule.current,
      marqueur: marqueur.current,
      marqueurTexte: marqueurTexte.current,
      minicarte: minicarte.current,
      degats: degats.current,
      touche: touche.current,
      eclair: eclair.current,
      direction: direction.current,
    });
    moteur.controles.surJoystick = (j) => {
      const b = joyBase.current;
      const k = joyBouton.current;
      if (!b || !k) return;
      if (!j) {
        b.style.opacity = '0';
        return;
      }
      b.style.opacity = '1';
      b.style.transform = `translate(${j.x0 - 60}px, ${j.y0 - 60}px)`;
      k.style.transform = `translate(${j.dx * 0.8}px, ${j.dy * 0.8}px)`;
    };
    return () => {
      moteur.controles.surJoystick = undefined;
    };
  }, [moteur]);

  const t = 64 * (reglages.tailleBoutons / 100);
  const d = reglages.dispositionBoutons;
  const appui = (a: Action) => moteur?.controles.appui(a);
  const ordre = (o: Ordre) => moteur?.controles.donnerOrdre(o);
  const e = etat;
  const clavier = !!e?.clavier;
  const vie = e ? e.vie / e.vieMax : 1;
  const aMoto = !!e?.moto;
  const veh = e?.vehicule ?? null;
  const soutienPret = !!e?.soutiens.some((x) => x.pret >= 1);

  return (
    <div className={`hud ${clavier ? 'clavier' : ''} ${e?.ralenti ? 'ralenti' : ''}`}>
      <div ref={degats} className="hud-degats" />
      <div ref={eclair} className="hud-eclair" />
      {e?.lunette ? (
        <div className="hud-lunette" aria-hidden="true">
          <div className="hud-lunette-trou" />
        </div>
      ) : null}
      <div ref={direction} className="hud-direction" aria-hidden="true">
        <div />
      </div>

      {/* réticule et marque de touche */}
      <div ref={reticule} className={`hud-reticule ${e?.visee ? 'visee' : ''}`} aria-hidden="true">
        <i className="h" />
        <i className="b" />
        <i className="g" />
        <i className="d" />
        <b />
      </div>
      <div ref={touche} className="hud-touche" aria-hidden="true" />
      <div ref={marqueur} className="hud-marqueur" aria-hidden="true">
        <span className="losange" />
        <span ref={marqueurTexte} className="dist" />
      </div>

      {/* haut gauche : vie et équipe */}
      <div className="hud-vie">
        <div className="nom">{nomSoldat}</div>
        <div className="barre-vie" role="meter" aria-label="Vie" aria-valuenow={e?.vie ?? 0} aria-valuemin={0} aria-valuemax={e?.vieMax ?? 100}>
          <div style={{ width: `${Math.max(0, vie) * 100}%`, background: vie > 0.5 ? 'var(--vert)' : vie > 0.25 ? 'var(--orange)' : 'var(--rouge)' }} />
        </div>
        <div className="valeur">
          {e?.vie ?? '–'} / {e?.vieMax ?? '–'}
          {e?.accroupi ? ' · accroupi' : ''}
        </div>
        {e?.equipe.map((m) => (
          <div key={m.nom} className="equipier">
            <span>{m.nom}</span>
            <div className="mini-barre">
              <div style={{ width: `${Math.max(0, m.vie) * 100}%`, background: m.aTerre ? 'var(--orange)' : 'var(--vert)' }} />
            </div>
            {m.aTerre ? <em>à terre</em> : null}
          </div>
        ))}
      </div>

      {/* haut centre : objectif, temps, barre de cible */}
      <div className="hud-objectif" aria-live="polite">
        <div className="temps">
          {formatDuree(e?.temps ?? 0)}
          {e && e.fautes > 0 ? <span className="fautes"> · fautes {e.fautes}/{e.fautesMax}</span> : null}
          {debug && e ? <span> · {e.ips} i/s</span> : null}
        </div>
        <div className="titre">{e?.objectif}</div>
        {e && e.coffres.total > 0 ? (
          <div className="coffres-hud">
            Coffres {e.coffres.ouverts}/{e.coffres.total}
          </div>
        ) : null}
        {e?.detail ? <div className="detail">{e.detail}</div> : null}
        {e?.barre ? (
          <div className="barre-cible">
            <span>{e.barre.nom}</span>
            <div>
              <div style={{ width: `${Math.max(0, e.barre.valeur) * 100}%` }} />
            </div>
          </div>
        ) : null}
      </div>

      {/* haut droite : mini-carte, pause, ordres */}
      <div className="hud-droite">
        <button
          type="button"
          className="minicarte-bouton"
          aria-label="Ouvrir la carte complète"
          onPointerDown={(ev) => {
            stop(ev);
            setCarte(true);
          }}
        >
          <canvas ref={minicarte} width={132} height={132} className="minicarte" />
          <span className="minicarte-agrandir">{clavier ? 'M · ' : ''}Carte</span>
        </button>
        <button
          type="button"
          className={`bt-soutien ${soutienPret ? 'pret' : ''} ${menuSoutien ? 'ouvert' : ''}`}
          aria-label="Appels de soutien"
          aria-expanded={menuSoutien}
          onPointerDown={(ev) => {
            stop(ev);
            setMenuSoutien((v) => !v);
          }}
        >
          {clavier ? 'V · ' : ''}Soutien
        </button>
        {menuSoutien && e ? (
          <div className="menu-soutien" role="menu" aria-label="Choisir un soutien">
            {e.soutiens.map((x, i) => (
              <button
                key={x.id}
                type="button"
                role="menuitem"
                className={x.pret >= 1 ? 'pret' : ''}
                style={{ ['--pret' as string]: `${x.pret * 100}%` }}
                onPointerDown={(ev) => {
                  stop(ev);
                  moteur?.controles.appelerSoutien(x.id);
                  if (x.pret >= 1) setMenuSoutien(false);
                }}
              >
                <span className="nom">
                  {clavier ? `${i + 7} · ` : ''}
                  {x.nom}
                </span>
                <span className="etat">{x.pret >= 1 ? 'Prêt' : `${x.restant} s`}</span>
              </button>
            ))}
          </div>
        ) : null}
        <button
          type="button"
          className="bt-pause"
          aria-label="Pause"
          onPointerDown={(ev) => {
            stop(ev);
            appui('pause');
          }}
        >
          II
        </button>
        {e && e.equipe.length ? (
          <div className="ordres" role="group" aria-label="Ordres aux coéquipiers">
            {(['suivre', 'tenir', 'attaquer'] as const).map((o, i) => (
              <button
                key={o}
                type="button"
                className={e.ordre === o ? 'actif' : ''}
                onPointerDown={(ev) => {
                  stop(ev);
                  ordre(o);
                }}
              >
                {clavier ? `${i + 3} · ` : ''}
                {o === 'suivre' ? 'Suivre' : o === 'tenir' ? 'Tenir' : 'Attaquer'}
              </button>
            ))}
          </div>
        ) : null}
      </div>

      {/* radio sous-titrée */}
      {e?.radio ? (
        <div className="hud-radio" role="status">
          <strong>{e.radio.qui} :</strong> {e.radio.texte}
          {e.radio.langue ? <div className="langue">{e.radio.langue}</div> : null}
        </div>
      ) : null}

      {/* alertes : munitions, notification, compteur de la moto */}
      {e?.alerteMunitions ? (
        <div className={`hud-alerte-munitions ${e.alerteMunitions}`} role="status">
          {e.alerteMunitions === 'plus'
            ? 'Plus de munitions : caisse verte « Munitions », largage ou arme ennemie'
            : e.alerteMunitions === 'recharger'
              ? 'Rechargement…'
              : `Chargeur presque vide · ${clavier ? 'R' : 'Rech.'} pour recharger`}
        </div>
      ) : null}
      {e?.recharge !== null && e?.recharge !== undefined && !aMoto ? (
        <div className="hud-recharge-centre" aria-hidden="true">
          <span>Rechargement</span>
          <div>
            <div style={{ width: `${e.recharge * 100}%` }} />
          </div>
        </div>
      ) : null}
      {e?.notification ? (
        <div className="hud-notification" role="status">
          {e.notification}
        </div>
      ) : null}
      {e?.moto ? (
        <div className="hud-moto" aria-label={`Vitesse : ${e.moto.kmh} kilomètres par heure`}>
          <strong>{e.moto.kmh}</strong>
          <small>km/h</small>
        </div>
      ) : null}
      {veh ? (
        <div className={`hud-vehicule ${veh.surchauffe ? 'surchauffe' : ''}`} role="status">
          {!veh.fixe ? (
            <div className="vitesse" aria-label={`Vitesse : ${veh.kmh} kilomètres par heure`}>
              <strong>{veh.kmh}</strong>
              <small>km/h</small>
            </div>
          ) : null}
          <div className="arme-lourde">
            <span>{veh.surchauffe ? 'Surchauffe' : 'Mitrailleuse lourde'}</span>
            <div className="chaleur" aria-label={`Chaleur du canon : ${Math.round(veh.chaleur * 100)} %`}>
              <div style={{ width: `${veh.chaleur * 100}%` }} />
            </div>
          </div>
        </div>
      ) : null}

      {/* bas : arme et munitions (toucher = changer d'arme) */}
      <button
        type="button"
        className={`hud-arme ${aMoto || veh ? 'cache' : ''} ${e?.alerteMunitions ? `alerte-${e.alerteMunitions}` : ''}`}
        aria-label={`Changer d'arme (actuelle : ${e?.arme ?? ''})`}
        onPointerDown={(ev) => {
          stop(ev);
          appui('changerArme');
        }}
      >
        <div className="nom">{e?.arme}</div>
        <div className="munitions">
          {e?.infini ? '∞' : e?.chargeur}
          <small> / {e?.infini ? '∞' : e?.reserve}</small>
        </div>
        {e?.recharge !== null && e?.recharge !== undefined ? (
          <div className="recharge">
            <div style={{ width: `${e.recharge * 100}%` }} />
          </div>
        ) : null}
        <div className="autre">
          ⇄ {e?.armeSecondaire?.replace(/ «.*»/, '')} · grenades ×{e?.grenades}
        </div>
      </button>

      {/* joystick (visuel) */}
      <div ref={joyBase} className="joy-base" aria-hidden="true">
        <div ref={joyBouton} className="joy-bouton" />
      </div>

      {/* boutons tactiles */}
      {!clavier && veh ? (
        <div className="hud-boutons">
          <BoutonTactile id="tirer" libelle="Tirer à la mitrailleuse lourde" position={d.tirer} taille={t * 1.35} className={`tir ${veh.surchauffe ? 'vide' : ''}`} onDown={(ev) => moteur?.controles.tirDebut(ev.nativeEvent)} />
          <BoutonTactile id="viser" libelle="Zoom" position={d.viser} taille={t} actif={e?.visee} onDown={() => moteur?.controles.basculerVisee()} />
        </div>
      ) : !clavier && !aMoto ? (
        <div className="hud-boutons">
          <BoutonTactile id="tirer" libelle="Tirer" position={d.tirer} taille={t * 1.35} className="tir" onDown={(ev) => moteur?.controles.tirDebut(ev.nativeEvent)} />
          <BoutonTactile id="viser" libelle="Viser" position={d.viser} taille={t} actif={e?.visee} onDown={() => moteur?.controles.basculerVisee()} />
          <BoutonTactile id="recharger" libelle="Recharger" position={d.recharger} taille={t * 0.85} onDown={() => appui('recharger')}>
            <span>Rech.</span>
          </BoutonTactile>
          <BoutonTactile id="grenade" libelle="Grenade" position={d.grenade} taille={t * 0.85} onDown={() => appui('grenade')} className={e && e.grenades === 0 ? 'vide' : ''}>
            <span>Gren.</span>
            <small>{e?.grenades ?? 0}</small>
          </BoutonTactile>
          <BoutonTactile id="accroupir" libelle="S'accroupir" position={d.accroupir} taille={t * 0.85} actif={e?.accroupi} onDown={() => appui('accroupir')}>
            <span>Accr.</span>
          </BoutonTactile>
          <BoutonTactile
            id="bouclier"
            libelle={e?.bouclier ? 'Reprendre le bouclier' : 'Déployer le bouclier'}
            position={{ x: d.accroupir.x - 2, y: d.accroupir.y - 17 }}
            taille={t * 0.8}
            actif={e?.bouclier}
            className="bouclier"
            onDown={() => appui('bouclier')}
          >
            <svg viewBox="0 0 24 24" width="46%" height="46%" aria-hidden="true">
              <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5l-8-3Z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
              <path d="M8 9h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </BoutonTactile>
          <BoutonTactile
            id="competence"
            libelle={`Compétence : ${e?.competence.nom ?? ''}`}
            position={d.competence}
            taille={t * 0.95}
            actif={e?.competence.actif}
            className={`competence ${e && e.competence.pret >= 1 ? 'prete' : ''}`}
            style={{ ['--pret' as string]: `${(e?.competence.pret ?? 0) * 360}deg` }}
            onDown={() => appui('competence')}
          >
            <span>Comp.</span>
          </BoutonTactile>
        </div>
      ) : clavier ? (
        <div className="hud-aide-clavier">
          {aMoto
            ? 'Z/W : gaz · S : frein · Q/D : direction · souris : regarder · E : descendre · M : carte · Échap : pause'
            : veh
              ? `${veh.fixe ? '' : 'Z/W : gaz · S : frein · Q/D : direction · '}souris : viser · clic : tirer · clic droit : zoom · E : ${veh.fixe ? 'quitter' : 'descendre'} · M : carte · Échap : pause`
              : 'Clic : tirer · clic droit : viser · ZQSD/WASD · Maj : courir · C : accroupi · B : bouclier · R : recharger · G : grenade · F : compétence · E : action · 1/2 : arme · V : soutien (7, 8, 9) · M : carte · Échap : pause'}
        </div>
      ) : null}

      {carte && moteur ? <CarteComplete moteur={moteur} fermer={() => setCarte(false)} /> : null}

      {/* action contextuelle (libérer, ramasser, hisser le drapeau…) */}
      {e?.interaction ? (
        <button
          type="button"
          className={`hud-action ${veh || aMoto ? 'en-vehicule' : ''}`}
          onPointerDown={(ev) => {
            stop(ev);
            appui('interagir');
          }}
        >
          {clavier ? 'E · ' : ''}
          {e.interaction}
        </button>
      ) : null}
    </div>
  );
}
