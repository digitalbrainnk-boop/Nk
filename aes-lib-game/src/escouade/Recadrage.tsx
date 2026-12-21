// Recadrage d'une photo : aperçu, déplacement au doigt, pincement pour
// zoomer, rotation, puis compression en JPEG carré (512 × 512).
// Tout se passe sur le téléphone : la photo n'est envoyée nulle part.
import { useEffect, useRef, useState } from 'react';
import { Modale } from '../interface/Composants';

const TAILLE_SORTIE = 512;
const QUALITE = 0.85;

interface Vue {
  x: number;
  y: number;
  zoom: number;
}

function chargerImage(url: string): Promise<HTMLImageElement> {
  return new Promise((ok, ko) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => ko(new Error("Cette image n'a pas pu être ouverte."));
    img.src = url;
  });
}

export function Recadrage({ fichier, onValider, onAnnuler }: { fichier: Blob; onValider: (photo: Blob) => void | Promise<void>; onAnnuler: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [vue, setVue] = useState<Vue>({ x: 0, y: 0, zoom: 1 });
  const [cote, setCote] = useState(300);
  const [enCours, setEnCours] = useState(false);
  const cadre = useRef<HTMLDivElement>(null);
  const pointeurs = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    const u = URL.createObjectURL(fichier);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [fichier]);

  useEffect(() => {
    if (!url) return;
    chargerImage(url)
      .then((i) => {
        setImg(i);
        setVue({ x: 0, y: 0, zoom: 1 });
      })
      .catch((e: Error) => setErreur(e.message));
  }, [url]);

  useEffect(() => {
    const maj = () => cadre.current && setCote(cadre.current.clientWidth);
    maj();
    window.addEventListener('resize', maj);
    return () => window.removeEventListener('resize', maj);
  }, [img]);

  const base = img ? Math.max(cote / img.naturalWidth, cote / img.naturalHeight) : 1;
  const echelle = base * vue.zoom;

  function borner(v: Vue): Vue {
    if (!img) return v;
    const s = base * v.zoom;
    const largeur = img.naturalWidth * s;
    const hauteur = img.naturalHeight * s;
    return { zoom: v.zoom, x: Math.min(0, Math.max(cote - largeur, v.x)), y: Math.min(0, Math.max(cote - hauteur, v.y)) };
  }

  // Au premier affichage : image centrée.
  useEffect(() => {
    if (!img) return;
    const s = base;
    setVue({ zoom: 1, x: (cote - img.naturalWidth * s) / 2, y: (cote - img.naturalHeight * s) / 2 });
  }, [img, cote, base]);

  function zoomerAutour(nouveauZoom: number, cx: number, cy: number) {
    setVue((v) => {
      const z = Math.max(1, Math.min(5, nouveauZoom));
      const k = z / v.zoom;
      return borner({ zoom: z, x: cx - (cx - v.x) * k, y: cy - (cy - v.y) * k });
    });
  }

  function surBas(e: React.PointerEvent) {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointeurs.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function surDeplacement(e: React.PointerEvent) {
    const p = pointeurs.current;
    const avant = p.get(e.pointerId);
    if (!avant) return;
    const rect = cadre.current!.getBoundingClientRect();
    if (p.size === 1) {
      setVue((v) => borner({ ...v, x: v.x + e.clientX - avant.x, y: v.y + e.clientY - avant.y }));
    } else if (p.size === 2) {
      const autre = [...p.entries()].find(([id]) => id !== e.pointerId)![1];
      const d0 = Math.hypot(avant.x - autre.x, avant.y - autre.y);
      const d1 = Math.hypot(e.clientX - autre.x, e.clientY - autre.y);
      if (d0 > 0) zoomerAutour(vue.zoom * (d1 / d0), (e.clientX + autre.x) / 2 - rect.left, (e.clientY + autre.y) / 2 - rect.top);
    }
    p.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function surHaut(e: React.PointerEvent) {
    pointeurs.current.delete(e.pointerId);
  }

  async function tourner() {
    if (!img) return;
    const c = document.createElement('canvas');
    c.width = img.naturalHeight;
    c.height = img.naturalWidth;
    const ctx = c.getContext('2d')!;
    ctx.translate(c.width / 2, c.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
    const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.95));
    if (b) setUrl(URL.createObjectURL(b));
  }

  async function valider() {
    if (!img) return;
    setEnCours(true);
    try {
      const c = document.createElement('canvas');
      c.width = TAILLE_SORTIE;
      c.height = TAILLE_SORTIE;
      const ctx = c.getContext('2d')!;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, -vue.x / echelle, -vue.y / echelle, cote / echelle, cote / echelle, 0, 0, TAILLE_SORTIE, TAILLE_SORTIE);
      const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', QUALITE));
      if (!b) throw new Error('Compression impossible.');
      await onValider(b);
    } catch (e) {
      setErreur((e as Error).message);
    } finally {
      setEnCours(false);
    }
  }

  return (
    <Modale titre="Recadrer la photo" onFermer={onAnnuler}>
      {erreur ? <p className="erreur">{erreur}</p> : null}
      <div
        ref={cadre}
        className="recadrage"
        onPointerDown={surBas}
        onPointerMove={surDeplacement}
        onPointerUp={surHaut}
        onPointerCancel={surHaut}
        onWheel={(e) => {
          const r = cadre.current!.getBoundingClientRect();
          zoomerAutour(vue.zoom * (e.deltaY < 0 ? 1.1 : 0.9), e.clientX - r.left, e.clientY - r.top);
        }}
      >
        {img && url ? (
          <img src={url} alt="Aperçu" style={{ width: img.naturalWidth, height: img.naturalHeight, transform: `translate(${vue.x}px, ${vue.y}px) scale(${echelle})` }} />
        ) : (
          <div className="chargement">Ouverture…</div>
        )}
        <div className="grille" />
      </div>
      <label className="etiquette" htmlFor="zoom-photo">
        Zoom
      </label>
      <input id="zoom-photo" type="range" min={1} max={5} step={0.01} value={vue.zoom} onChange={(e) => zoomerAutour(Number(e.target.value), cote / 2, cote / 2)} />
      <p className="tres-petit texte-2">Glisse pour déplacer, pince pour zoomer. La photo est compressée (512 × 512) et reste sur ce téléphone.</p>
      <div className="ligne">
        <button className="bouton" onClick={tourner} disabled={!img}>
          Tourner ↻
        </button>
        <button className="bouton espace" onClick={onAnnuler}>
          Annuler
        </button>
        <button className="bouton principal espace" onClick={valider} disabled={!img || enCours}>
          {enCours ? 'Enregistrement…' : 'Valider'}
        </button>
      </div>
    </Modale>
  );
}
