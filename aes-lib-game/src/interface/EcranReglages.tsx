// Réglages : sensibilité, taille et position des boutons de combat, volumes,
// vibrations, qualité graphique. Tout est enregistré dans le compte.
import { useEffect, useRef, useState, type PointerEvent as PE } from 'react';
import { DISPOSITION_DEFAUT, type BoutonCombat, type Graphismes, type Reglages } from '../comptes/sauvegarde';
import { Ecran, Section } from './Composants';
import { useJoueur } from './joueur';
import { reglerSons, sonClic, sonDeblocage, sonRadio, vibrer } from '../sons/audio';
import { introAuto, reglerIntroAuto } from '../intro/scenario';
import { naviguer } from './navigation';

const NOMS_BOUTONS: Record<BoutonCombat, string> = {
  tirer: 'Tirer',
  viser: 'Viser',
  recharger: 'Recharger',
  grenade: 'Grenade',
  accroupir: 'Accroupir',
  competence: 'Compétence',
};

/** Libellés courts pour l'aperçu (les boutons sont petits). */
const COURTS: Record<BoutonCombat, string> = { tirer: 'Tir', viser: 'Viser', recharger: 'Rech.', grenade: 'Gren.', accroupir: 'Accr.', competence: 'Comp.' };

const GRAPHISMES: { id: Graphismes; nom: string; detail: string }[] = [
  { id: 'bas', nom: 'Bas', detail: 'Téléphones modestes : moins d’effets, animations réduites, batterie économisée.' },
  { id: 'moyen', nom: 'Moyen', detail: 'Recommandé : 30 images/s sur un téléphone moyen.' },
  { id: 'eleve', nom: 'Élevé', detail: 'Ombres, météo et détails de carte en plus. Pour les téléphones récents.' },
];

function Curseur({
  id,
  label,
  valeur,
  min,
  max,
  pas,
  affichage,
  onChange,
}: {
  id: string;
  label: string;
  valeur: number;
  min: number;
  max: number;
  pas: number;
  affichage: string;
  onChange: (v: number) => void;
}) {
  return (
    <div>
      <div className="ligne">
        <label className="etiquette espace" htmlFor={id} style={{ marginBottom: 0 }}>
          {label}
        </label>
        <strong className="petit" style={{ color: 'var(--ambre)' }}>
          {affichage}
        </strong>
      </div>
      <input id={id} type="range" min={min} max={max} step={pas} value={valeur} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

/** Aperçu de l'écran de combat (paysage) : on glisse les boutons à la place voulue. */
function EditeurDisposition({ reglages, onChange }: { reglages: Reglages; onChange: (d: Reglages['dispositionBoutons']) => void }) {
  const [disp, setDisp] = useState(reglages.dispositionBoutons);
  const [actif, setActif] = useState<BoutonCombat | null>(null);
  const zone = useRef<HTMLDivElement>(null);
  useEffect(() => setDisp(reglages.dispositionBoutons), [reglages.dispositionBoutons]);

  const position = (e: PE) => {
    const r = zone.current!.getBoundingClientRect();
    return {
      x: Math.round(Math.max(34, Math.min(96, ((e.clientX - r.left) / r.width) * 100))),
      y: Math.round(Math.max(10, Math.min(92, ((e.clientY - r.top) / r.height) * 100))),
    };
  };
  const taille = (11 * reglages.tailleBoutons) / 100;

  return (
    <div>
      <div className="apercu-hud" ref={zone} aria-label="Aperçu de l'écran de combat. Glisse les boutons pour les déplacer.">
        <div className="joystick">Joystick</div>
        <div style={{ position: 'absolute', left: '3%', top: '5%', fontSize: '0.6rem', color: '#fff', fontWeight: 800 }}>♥ 100 · 30/90</div>
        {(Object.keys(NOMS_BOUTONS) as BoutonCombat[]).map((b) => (
          <button
            key={b}
            type="button"
            className={`btn-hud ${actif === b ? 'actif' : ''}`}
            style={{ left: `${disp[b].x}%`, top: `${disp[b].y}%`, width: `${taille}%`, aspectRatio: '1' }}
            aria-label={`${NOMS_BOUTONS[b]} : position ${disp[b].x} %, ${disp[b].y} %`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setActif(b);
            }}
            onPointerMove={(e) => {
              if (actif !== b) return;
              const p = position(e);
              setDisp((d) => ({ ...d, [b]: p }));
            }}
            onPointerUp={() => {
              if (actif === b) {
                setActif(null);
                onChange(disp);
              }
            }}
            onPointerCancel={() => setActif(null)}
            onKeyDown={(e) => {
              const pas = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
              if (!pas) return;
              e.preventDefault();
              const n = { ...disp, [b]: { x: Math.max(34, Math.min(96, disp[b].x + pas[0])), y: Math.max(10, Math.min(92, disp[b].y + pas[1])) } };
              setDisp(n);
              onChange(n);
            }}
          >
            {COURTS[b]}
          </button>
        ))}
      </div>
      <p className="tres-petit texte-2">Glisse chaque bouton avec le doigt (ou flèches du clavier). La partie gauche est réservée au joystick.</p>
    </div>
  );
}

export function EcranReglages() {
  const { sauvegarde, modifier, notifier } = useJoueur();
  const r = sauvegarde.reglages;
  const changer = (p: Partial<Reglages>) => modifier((s) => ({ ...s, reglages: { ...s.reglages, ...p } }));
  const [intro, setIntro] = useState(introAuto);

  return (
    <Ecran titre="Réglages">
      <Section titre="Commandes">
        <div className="colonne">
          <Curseur
            id="sensibilite"
            label="Sensibilité de la visée"
            valeur={r.sensibilite}
            min={0.3}
            max={3}
            pas={0.1}
            affichage={`× ${r.sensibilite.toLocaleString('fr-FR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`}
            onChange={(v) => changer({ sensibilite: v })}
          />
          <Curseur
            id="taille-boutons"
            label="Taille des boutons de combat"
            valeur={r.tailleBoutons}
            min={60}
            max={150}
            pas={5}
            affichage={`${r.tailleBoutons} %`}
            onChange={(v) => changer({ tailleBoutons: v })}
          />
        </div>
      </Section>

      <Section titre="Position des boutons">
        <EditeurDisposition reglages={r} onChange={(d) => changer({ dispositionBoutons: d })} />
        <button
          className="bouton plein"
          style={{ marginTop: 8 }}
          onClick={() => {
            sonClic();
            changer({ dispositionBoutons: structuredClone(DISPOSITION_DEFAUT), tailleBoutons: 100 });
            notifier('Disposition par défaut rétablie.');
          }}
        >
          Rétablir la disposition par défaut
        </button>
        <p className="tres-petit texte-2">Sur ordinateur : ZQSD/WASD pour bouger, souris pour viser, clic gauche tirer, clic droit viser, R recharger, G grenade, C s'accroupir, E compétence.</p>
      </Section>

      <Section titre="Son">
        <div className="colonne">
          <Curseur
            id="volume-musique"
            label="Musique (orchestre, djembé, balafon)"
            valeur={Math.round(r.volumeMusique * 100)}
            min={0}
            max={100}
            pas={5}
            affichage={r.volumeMusique === 0 ? 'Coupée' : `${Math.round(r.volumeMusique * 100)} %`}
            onChange={(v) => changer({ volumeMusique: v / 100 })}
          />
          <Curseur
            id="volume-effets"
            label="Effets et radio"
            valeur={Math.round(r.volumeEffets * 100)}
            min={0}
            max={100}
            pas={5}
            affichage={r.volumeEffets === 0 ? 'Coupés' : `${Math.round(r.volumeEffets * 100)} %`}
            onChange={(v) => {
              changer({ volumeEffets: v / 100 });
              reglerSons({ ...r, volumeEffets: v / 100 });
            }}
          />
          <div className="ligne">
            <button
              className="bouton espace"
              onClick={() => {
                sonRadio();
                setTimeout(sonDeblocage, 450);
              }}
            >
              Tester le son
            </button>
          </div>
        </div>
      </Section>

      <Section titre="Intro">
        <div className="ligne">
          <label className="espace" htmlFor="intro-auto" style={{ fontWeight: 700 }}>
            Intro au démarrage (viseur, titre, voix off)
          </label>
          <input
            id="intro-auto"
            type="checkbox"
            className="interrupteur"
            checked={intro}
            onChange={(e) => {
              sonClic();
              reglerIntroAuto(e.target.checked);
              setIntro(e.target.checked);
            }}
          />
        </div>
        <button
          className="bouton plein"
          style={{ marginTop: 8 }}
          onClick={() => {
            sonClic();
            naviguer('intro');
          }}
        >
          Revoir l'intro
        </button>
        <p className="tres-petit texte-2">Ce réglage vaut pour tous les comptes de ce téléphone. Pendant l'intro, « Passer » l'arrête à tout moment.</p>
      </Section>

      <Section titre="Vibrations">
        <div className="ligne">
          <label className="espace" htmlFor="vibrations" style={{ fontWeight: 700 }}>
            Vibrations (tirs, impacts, libérations)
          </label>
          <input
            id="vibrations"
            type="checkbox"
            className="interrupteur"
            checked={r.vibrations}
            onChange={(e) => {
              sonClic();
              changer({ vibrations: e.target.checked });
            }}
          />
        </div>
        <button
          className="bouton plein"
          style={{ marginTop: 8 }}
          onClick={() => {
            if (!r.vibrations) {
              notifier('Active d’abord les vibrations.');
              return;
            }
            if (!('vibrate' in navigator)) {
              notifier('Ce navigateur ne permet pas les vibrations.');
              return;
            }
            vibrer([60, 60, 120]);
          }}
        >
          Tester la vibration
        </button>
      </Section>

      <Section titre="Graphismes">
        <div className="colonne" role="radiogroup" aria-label="Qualité graphique">
          {GRAPHISMES.map((g) => (
            <label key={g.id} className={`objet ${r.graphismes === g.id ? 'equipe' : ''}`} style={{ cursor: 'pointer' }}>
              <input
                type="radio"
                name="graphismes"
                value={g.id}
                checked={r.graphismes === g.id}
                onChange={() => {
                  sonClic();
                  changer({ graphismes: g.id });
                }}
                style={{ accentColor: 'var(--or)', width: 20, height: 20, marginTop: 2 }}
              />
              <span>
                <strong>{g.nom}</strong>
                <br />
                <span className="petit texte-2">{g.detail}</span>
              </span>
            </label>
          ))}
        </div>
      </Section>
    </Ecran>
  );
}
