"use client";

// Offre « Chanson + vidéo lyrique » : le client choisit sa photo (au centre ou en arrière-plan, ou
// la pochette), le serveur crée le MP4 vertical, puis téléchargement et envoi WhatsApp.
import { CheckCircle2, Clapperboard, Disc3, Image as ImageIcon, Loader, MessageCircle, RefreshCw, Smartphone, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { canShareFiles, downloadToMobile, prepareFile, shareOnWhatsApp } from "@/lib/client/download-to-mobile";
import { BRAND, variantLabel } from "@/lib/constants";
import type { PublicSong, VariantId, VideoLayout } from "@/lib/types";
import { PhotoPicker } from "../creator/PhotoPicker";

const LAYOUTS: { id: VideoLayout; label: string; hint: string; Icon: typeof UserRound }[] = [
  { id: "centre", label: "Photo au centre", hint: "dans un cercle doré", Icon: UserRound },
  { id: "fond", label: "Photo en arrière-plan", hint: "plein écran", Icon: ImageIcon },
  { id: "pochette", label: "Sans photo", hint: "avec la pochette", Icon: Disc3 },
];

export function LyricVideoPanel({ song, variant, onSong }: { song: PublicSong; variant: VariantId; onSong: (s: PublicSong) => void }) {
  const video = song.video ?? null;
  const [layout, setLayout] = useState<VideoLayout>(video?.layout ?? "centre");
  const [photo, setPhoto] = useState<string | null>(video?.photoUploadId ?? song.config.photoUploadId ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState<"download" | "whatsapp" | null>(null);
  const [progress, setProgress] = useState(0);
  const [file, setFile] = useState<File | null>(null);

  const working = video?.status === "queued" || video?.status === "rendering";
  const ready = video?.status === "ready";
  const src = ready ? `/api/songs/${song.id}/video?v=${video.finishedAt ?? 0}` : null;
  const title = song.config.title.replace(/[\\/:*?"<>|]+/g, "").trim() || "Ma chanson";
  const filename = `${title} - ${BRAND.name} (vidéo lyrique).mp4`;
  const message = `🎬 « ${song.config.title} » — la vidéo de ta chanson, créée avec ${BRAND.name}.`;

  // Pendant la création : nouvelles de la chanson toutes les 3 secondes.
  useEffect(() => {
    if (!working) return;
    const t = setInterval(() => {
      api<{ song: PublicSong }>(`/api/songs/${song.id}`)
        .then((r) => onSong(r.song))
        .catch(() => {});
    }, 3000);
    return () => clearInterval(t);
  }, [working, song.id, onSong]);

  // Nouvelle vidéo : le fichier préparé pour le partage n'est plus le bon.
  useEffect(() => setFile(null), [src]);

  const create = async () => {
    setError(null);
    setStatus(null);
    if (layout !== "pochette" && !photo) return setError("Ajoutez votre photo, ou choisissez « Sans photo ».");
    setBusy(true);
    try {
      const r = await api<{ song: PublicSong }>(`/api/songs/${song.id}/video`, { body: { variant, layout, photoUploadId: layout === "pochette" ? null : photo } });
      onSong(r.song);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    if (!src) return;
    setSaving("download");
    setStatus(null);
    try {
      const r = await downloadToMobile(file ?? `${src}&download=1`, { filename, title: song.config.title, text: message, mimeType: "video/mp4", onProgress: setProgress });
      if (!r.cancelled) setStatus(r.method === "share" ? "Choisissez où enregistrer ou partager la vidéo." : "Vidéo enregistrée dans Téléchargements (ou Fichiers sur iPhone).");
    } catch (e) {
      setStatus((e as Error).message);
    } finally {
      setSaving(null);
    }
  };

  const whatsapp = async () => {
    if (!src) return;
    setStatus(null);
    let f = file;
    if (!f) {
      setSaving("whatsapp");
      try {
        f = await prepareFile(`${src}&download=1`, { filename, mimeType: "video/mp4", onProgress: setProgress });
        setFile(f);
      } catch (e) {
        setSaving(null);
        return setStatus((e as Error).message);
      }
      setSaving(null);
    }
    if (canShareFiles(f)) {
      try {
        await navigator.share({ files: [f], text: message });
        return;
      } catch (e) {
        const name = (e as DOMException).name;
        if (name === "AbortError") return;
        // Téléchargement trop long pour le geste du doigt : le fichier est prêt, un second appui suffit.
        if (name === "NotAllowedError") return setStatus("Vidéo prête : appuyez encore sur « Envoyer sur WhatsApp ».");
      }
    }
    shareOnWhatsApp(`${message}\nTéléchargez la vidéo puis envoyez-la depuis WhatsApp (trombone > Galerie).`);
  };

  return (
    <section className="card space-y-5 p-5 sm:p-6" aria-labelledby="video-title">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gold/15 text-gold">
          <Clapperboard className="size-6" />
        </span>
        <div>
          <h2 id="video-title" className="font-display text-xl font-bold">
            Votre vidéo lyrique
          </h2>
          <p className="text-sm text-muted">Les paroles défilent au rythme de la chanson. Format vertical, prêt pour WhatsApp, TikTok et Facebook.</p>
        </div>
      </div>

      {ready && src && (
        <div className="space-y-3">
          <video key={src} src={src} controls playsInline preload="metadata" className="mx-auto aspect-[9/16] max-h-[70vh] w-full max-w-sm rounded-2xl bg-black" />
          {video.variant !== variant && <p className="text-center text-xs text-muted">Cette vidéo utilise la {variantLabel(song.variants[video.variant]).toLowerCase()}.</p>}
          <div className="grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={download} disabled={!!saving} className="btn btn-gold py-4">
              {saving === "download" ? <Loader className="size-5 animate-spin" /> : <Smartphone className="size-5" />} Télécharger la vidéo
            </button>
            <button type="button" onClick={whatsapp} disabled={!!saving} className="btn btn-ghost py-4">
              {saving === "whatsapp" ? <Loader className="size-5 animate-spin" /> : <MessageCircle className="size-5 text-[#25D366]" />} Envoyer sur WhatsApp
            </button>
          </div>
          {saving && (
            <div className="h-1.5 overflow-hidden rounded-full bg-line" aria-label="Préparation de la vidéo">
              <div className="h-full bg-gold transition-all" style={{ width: `${Math.max(5, progress * 100)}%` }} />
            </div>
          )}
          {status && (
            <p className="flex items-start gap-2 rounded-2xl border border-success/30 bg-success/10 p-3 text-sm text-cream">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-success" /> {status}
            </p>
          )}
        </div>
      )}

      {working ? (
        <div className="space-y-3 rounded-2xl border border-gold/30 bg-gold/5 p-4" role="status">
          <p className="flex items-center gap-2 text-sm">
            <Loader className="size-4 animate-spin text-gold" />
            {video.status === "queued" ? "Votre vidéo est en file d'attente…" : "Création de votre vidéo… (1 à 3 minutes)"}
          </p>
          <div className="h-2 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-gold transition-all duration-700" style={{ width: `${Math.max(4, (video.progress ?? 0) * 100)}%` }} />
          </div>
          <p className="text-xs text-muted">Vous pouvez quitter la page : la vidéo vous attendra ici.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {ready && <p className="text-sm font-semibold">Changer la photo ou la version ?</p>}
          <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Photo dans la vidéo">
            {LAYOUTS.map(({ id, label, hint, Icon }) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={layout === id}
                onClick={() => setLayout(id)}
                className={`flex items-center gap-3 rounded-2xl border p-3 text-left transition ${layout === id ? "border-gold bg-gold/10" : "border-line bg-studio-2/60 hover:border-gold/40"}`}
              >
                <Icon className="size-5 shrink-0 text-gold" />
                <span>
                  <span className="block text-sm font-semibold">{label}</span>
                  <span className="block text-xs text-muted">{hint}</span>
                </span>
              </button>
            ))}
          </div>
          {layout !== "pochette" && <PhotoPicker value={photo} onChange={setPhoto} label="Votre photo" hint="Un portrait net et bien éclairé rend le mieux." />}
          <p className="text-xs text-muted">Version utilisée : {variantLabel(song.variants[variant]).toLowerCase()} (changez-la au-dessus du lecteur).</p>
          {video?.status === "failed" && video.error && <p className="text-sm text-danger">{video.error}</p>}
          {error && <p className="text-sm text-danger">{error}</p>}
          {video && video.rendersLeft === 0 ? (
            <p className="text-sm text-muted">Vous avez créé toutes les vidéos incluses : écrivez-nous sur WhatsApp pour en refaire une.</p>
          ) : (
            <button type="button" onClick={create} disabled={busy} className={ready ? "btn btn-ghost w-full" : "btn btn-gold w-full py-4 text-base"}>
              {busy ? <Loader className="size-5 animate-spin" /> : ready ? <RefreshCw className="size-5" /> : <Clapperboard className="size-5" />}
              {ready ? "Refaire la vidéo avec ces choix" : video?.status === "failed" ? "Relancer la création" : "Créer ma vidéo"}
            </button>
          )}
          {video && video.rendersLeft > 0 && video.rendersLeft < 3 && (
            <p className="text-center text-xs text-muted">
              Encore {video.rendersLeft} vidéo{video.rendersLeft > 1 ? "s" : ""} possible{video.rendersLeft > 1 ? "s" : ""}.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
