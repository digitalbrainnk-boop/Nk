// État d'une vidéo lyrique tel que le voit le navigateur (sans dépendance lourde : importé par songs.ts).
import type { PublicSong, SongVideo } from "../types";
import { config } from "./env";

/** Sans signe de vie depuis ce délai, le rendu a été interrompu (redémarrage du serveur…). */
export const VIDEO_STALE_MS = 120_000;

export function videoBusy(v: SongVideo | null | undefined, now = Date.now()): boolean {
  return !!v && (v.status === "queued" || v.status === "rendering") && now - (v.heartbeatAt ?? v.startedAt) < VIDEO_STALE_MS;
}

export function publicVideo(v: SongVideo | null | undefined, now = Date.now()): PublicSong["video"] {
  if (!v) return null;
  const interrupted = (v.status === "queued" || v.status === "rendering") && !videoBusy(v, now);
  return {
    status: interrupted ? "failed" : v.status,
    variant: v.variant,
    layout: v.layout,
    photoUploadId: v.photoUploadId ?? null,
    startedAt: v.startedAt,
    progress: v.progress,
    finishedAt: v.finishedAt,
    error: interrupted ? "La création de la vidéo a été interrompue : relancez-la." : v.error,
    size: v.size,
    rendersLeft: Math.max(0, config.videoRendersMax() - v.renders),
  };
}
