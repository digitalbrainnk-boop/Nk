// Vidéo lyrique (offre « Chanson + vidéo ») : image de fond dessinée ici (photo au centre, photo en
// arrière-plan ou pochette), paroles karaoké en sous-titres ASS, puis ffmpeg assemble le MP4
// vertical 720×1280 avec la chanson. Une vidéo à la fois sur le serveur, en priorité basse.
import { spawn } from "node:child_process";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { ImageResponse } from "next/og";
import { BRAND } from "../constants";
import { alignedToLines, estimateTimings } from "../lyrics/sections";
import type { SongRecord, SongVideo, VariantId, VideoLayout } from "../types";
import { buildAss, VIDEO_HEIGHT, VIDEO_WIDTH } from "../video/ass";
import { jpegOrientation, orientationFilter } from "../video/exif";
import { fullAudio } from "./audio";
import { loadCover } from "./cover";
import { config } from "./env";
import { HttpError } from "./http";
import { songs, uploads, files } from "./store";
import { videoBusy } from "./video-state";

const FPS = 15;
const RENDER_TIMEOUT_MS = 15 * 60_000;
const HEARTBEAT_MS = 10_000;
const FONT_FILES = ["Sora-Bold.ttf", "Manrope-ExtraBold.ttf"];

export const videoFileName = (songId: string) => `video-${songId}.mp4`;

/* ───────────── ffmpeg ───────────── */

interface RunResult {
  code: number | null;
  stdout: string;
  stderr: string;
}

function run(
  args: string[],
  opts: { cwd?: string; timeoutMs?: number; env?: NodeJS.ProcessEnv; onStdout?: (chunk: string) => void; nice?: boolean } = {},
): Promise<RunResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(config.ffmpegPath(), args, { cwd: opts.cwd, env: opts.env ?? process.env, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    if (opts.nice && child.pid) {
      try {
        os.setPriority(child.pid, 15); // le site reste fluide pendant le rendu
      } catch {}
    }
    const timer = setTimeout(() => child.kill("SIGKILL"), opts.timeoutMs ?? 30_000);
    child.stdout.on("data", (d: Buffer) => {
      const s = d.toString();
      if (opts.onStdout) opts.onStdout(s);
      else if (stdout.length < 200_000) stdout += s;
    });
    child.stderr.on("data", (d: Buffer) => {
      stderr = (stderr + d.toString()).slice(-8_000);
    });
    child.on("error", (e) => {
      clearTimeout(timer);
      reject(e);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      resolve({ code, stdout, stderr });
    });
  });
}

export interface VideoEngine {
  ok: boolean;
  reason?: string;
}

let engineCache: { at: number; result: VideoEngine } | null = null;

/** ffmpeg est-il là, avec les sous-titres (libass) et l'encodeur H.264 ? Résultat gardé 10 minutes. */
export async function videoEngine(): Promise<VideoEngine> {
  if (engineCache && Date.now() - engineCache.at < (engineCache.result.ok ? 600_000 : 60_000)) return engineCache.result;
  let result: VideoEngine;
  try {
    const [filters, encoders] = await Promise.all([run(["-hide_banner", "-filters"], { timeoutMs: 15_000 }), run(["-hide_banner", "-encoders"], { timeoutMs: 15_000 })]);
    if (!/\bsubtitles\b/.test(filters.stdout)) result = { ok: false, reason: "ffmpeg sans le filtre « subtitles » (libass)." };
    else if (!/\blibx264\b/.test(encoders.stdout)) result = { ok: false, reason: "ffmpeg sans l'encodeur H.264 (libx264)." };
    else result = { ok: true };
  } catch {
    result = { ok: false, reason: "ffmpeg introuvable sur le serveur." };
  }
  engineCache = { at: Date.now(), result };
  return result;
}

/** Pour les tests. */
export function resetVideoEngineCache() {
  engineCache = null;
}

async function probeDuration(file: string, cwd: string): Promise<number | null> {
  const r = await run(["-hide_banner", "-i", file], { cwd, timeoutMs: 20_000 }).catch(() => null);
  const m = r?.stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
}

/* ───────────── Image de fond ───────────── */

const fontsDir = () => path.join(process.cwd(), "public", "fonts");
const noEmoji = (s: string) => s.replace(/\p{Extended_Pictographic}|️|‍/gu, "").replace(/\s+/g, " ").trim();

function siteHost(): string {
  try {
    return new URL(config.publicBaseUrl()).host.replace(/^www\./, "");
  } catch {
    return "";
  }
}

/** Photo redressée (EXIF), convertie en JPEG de taille raisonnable : l'outil de dessin ne lit ni WebP ni EXIF. */
async function preparePhoto(uploadId: string, dir: string): Promise<string | null> {
  const up = await uploads.get(uploadId);
  if (!up || up.kind !== "photo") return null;
  let data = up.localPath ? await files.read(up.localPath) : null;
  if (!data && up.publicUrl) {
    const res = await fetch(up.publicUrl, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    if (res?.ok) data = new Uint8Array(await res.arrayBuffer());
  }
  if (!data) return null;
  const ext = up.mime === "image/png" ? "png" : up.mime === "image/webp" ? "webp" : "jpg";
  await fs.writeFile(path.join(dir, `photo-source.${ext}`), data);
  const filters = [...orientationFilter(ext === "jpg" ? jpegOrientation(data) : 1), "scale=1280:1280:force_original_aspect_ratio=decrease"];
  const r = await run(["-hide_banner", "-loglevel", "error", "-y", "-noautorotate", "-i", `photo-source.${ext}`, "-vf", filters.join(","), "-frames:v", "1", "-q:v", "3", "photo.jpg"], {
    cwd: dir,
    timeoutMs: 60_000,
  });
  if (r.code !== 0) return null;
  return `data:image/jpeg;base64,${(await fs.readFile(path.join(dir, "photo.jpg"))).toString("base64")}`;
}

/** Fond 720×1280 : titre en haut, photo (centre ou plein cadre) ou pochette, signature en bas. */
export async function videoBackground(song: SongRecord, layout: VideoLayout, image: string | null): Promise<Uint8Array> {
  const W = VIDEO_WIDTH;
  const H = VIDEO_HEIGHT;
  const title = noEmoji(song.config.title) || "Ma chanson";
  const recipient = song.config.recipientName ? noEmoji(song.config.recipientName) : "";
  const titleSize = title.length > 40 ? 34 : title.length > 24 ? 42 : 50;
  const host = siteHost();
  const full = layout === "fond" && image;
  const res = new ImageResponse(
    (
      <div
        style={{
          width: W,
          height: H,
          display: "flex",
          position: "relative",
          backgroundColor: "#0B0B0F",
          backgroundImage: "radial-gradient(circle at 30% 18%, #3a2a5c 0%, #161622 48%, #0B0B0F 100%)",
          fontFamily: "Sora",
        }}
      >
        {full ? <img src={image} alt="" width={W} height={H} style={{ position: "absolute", top: 0, left: 0, width: W, height: H, objectFit: "cover" }} /> : null}
        {full ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: W,
              height: H,
              backgroundImage:
                "linear-gradient(180deg, rgba(11,11,15,0.82) 0%, rgba(11,11,15,0.2) 24%, rgba(11,11,15,0.12) 46%, rgba(11,11,15,0.82) 66%, rgba(11,11,15,0.94) 100%)",
            }}
          />
        ) : null}
        {layout === "centre" && image ? (
          <div
            style={{
              position: "absolute",
              top: 286,
              left: (W - 452) / 2,
              width: 452,
              height: 452,
              borderRadius: 9999,
              display: "flex",
              backgroundImage: "linear-gradient(135deg, #F3C969, #E5A93C 55%, #9a6b1c)",
              boxShadow: "0 0 90px rgba(229,169,60,0.45)",
            }}
          >
            <img src={image} alt="" width={440} height={440} style={{ margin: 6, width: 440, height: 440, borderRadius: 9999, objectFit: "cover" }} />
          </div>
        ) : null}
        {layout === "pochette" && image ? (
          <img
            src={image}
            alt=""
            width={440}
            height={440}
            style={{ position: "absolute", top: 292, left: (W - 440) / 2, width: 440, height: 440, borderRadius: 28, objectFit: "cover", boxShadow: "0 0 90px rgba(229,169,60,0.4)" }}
          />
        ) : null}
        <div style={{ position: "absolute", top: 22, left: 22, right: 22, bottom: 22, border: "2px solid rgba(229,169,60,0.55)", borderRadius: 32 }} />
        <div style={{ position: "absolute", top: 70, left: 60, right: 60, display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" }}>
          <div style={{ fontSize: 20, letterSpacing: 7, color: "#E5A93C", textTransform: "uppercase" }}>{BRAND.name}</div>
          <div style={{ fontSize: titleSize, lineHeight: 1.1, color: "#ffffff", marginTop: 14, maxHeight: titleSize * 1.1 * 2 + 4, overflow: "hidden" }}>{title}</div>
          {recipient ? <div style={{ fontSize: 26, color: "#F3C969", marginTop: 12 }}>{`pour ${recipient}`}</div> : null}
        </div>
        <div style={{ position: "absolute", bottom: 50, left: 0, right: 0, display: "flex", justifyContent: "center", fontSize: 19, color: "rgba(255,255,255,0.6)" }}>
          {host ? `Chanson créée avec ${BRAND.name} · ${host}` : `Chanson créée avec ${BRAND.name}`}
        </div>
      </div>
    ),
    { width: W, height: H, fonts: [{ name: "Sora", data: await fs.readFile(path.join(fontsDir(), "Sora-Bold.ttf")), weight: 700, style: "normal" }] },
  );
  return new Uint8Array(await res.arrayBuffer());
}

/* ───────────── Demande et file d'attente ───────────── */

export interface VideoRequest {
  variant: VariantId;
  layout: VideoLayout;
  photoUploadId?: string | null;
}

let chain: Promise<void> = Promise.resolve();
/** Vidéos en attente ou en cours dans ce processus, avec leur avancement : signe de vie régulier. */
const pending = new Map<string, { startedAt: number; progress: number }>();
let beat: ReturnType<typeof setInterval> | null = null;

function track(id: string, startedAt: number) {
  pending.set(id, { startedAt, progress: 0 });
  if (beat) return;
  beat = setInterval(() => {
    if (!pending.size && beat) {
      clearInterval(beat);
      beat = null;
      return;
    }
    for (const [songId, p] of pending) void patchVideo(songId, p.startedAt, { heartbeatAt: Date.now(), progress: p.progress }).catch(() => {});
  }, HEARTBEAT_MS);
  beat.unref?.();
}

/** Contrôles, puis mise en file d'attente ; renvoie la chanson à jour (vidéo « queued »). */
export async function requestVideo(song: SongRecord, req: VideoRequest): Promise<SongRecord> {
  if (song.payment.status !== "paid") throw new HttpError(402, "La vidéo lyrique se débloque avec le paiement.");
  if (song.payment.plan !== "video") throw new HttpError(403, "La vidéo lyrique est incluse dans l'offre « Chanson + vidéo lyrique ».");
  const v = song.variants[req.variant];
  if (v?.status !== "SUCCESS" || !v.tracks[0]) throw new HttpError(409, "Cette version de la chanson n'est pas prête.");
  if (videoBusy(song.video)) throw new HttpError(409, "Votre vidéo est déjà en cours de création.");
  if ((song.video?.renders ?? 0) >= config.videoRendersMax()) {
    throw new HttpError(429, "Nombre maximal de vidéos atteint pour cette chanson : écrivez-nous sur WhatsApp.");
  }
  let photoUploadId: string | null = null;
  if (req.layout !== "pochette") {
    photoUploadId = req.photoUploadId || song.config.photoUploadId || null;
    const up = photoUploadId ? await uploads.get(photoUploadId) : null;
    if (!up || up.kind !== "photo") throw new HttpError(400, "Ajoutez votre photo, ou choisissez « Sans photo ».");
  }
  const engine = await videoEngine();
  if (!engine.ok) {
    console.error(`[DB.Mélo] Vidéo lyrique impossible : ${engine.reason}`);
    throw new HttpError(503, "La création de vidéos est momentanément indisponible : réessayez plus tard.");
  }
  const now = Date.now();
  const updated = await songs.update(song.id, (s) => {
    s.video = { status: "queued", variant: req.variant, layout: req.layout, photoUploadId, startedAt: now, heartbeatAt: now, progress: 0, renders: s.video?.renders ?? 0 };
    s.updatedAt = now;
  });
  if (!updated) throw new HttpError(404, "Chanson introuvable.");
  track(song.id, now);
  chain = chain.then(() => renderVideo(song.id, now)).catch(() => {});
  return updated;
}

async function patchVideo(id: string, startedAt: number, patch: Partial<SongVideo>) {
  await songs.update(id, (s) => {
    if (!s.video || s.video.startedAt !== startedAt) return; // une demande plus récente a pris la place
    Object.assign(s.video, patch);
  });
}

/** Rendu d'une vidéo demandée (appelé par la file d'attente). */
async function renderVideo(id: string, startedAt: number): Promise<void> {
  const state = pending.get(id);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "dbmelo-video-"));
  try {
    const song = await songs.get(id);
    const video = song?.video;
    if (!song || !video || video.startedAt !== startedAt) return;
    await patchVideo(id, startedAt, { status: "rendering", heartbeatAt: Date.now() });

    const audio = await fullAudio(song, video.variant, 0);
    const audioFile = `chanson.${audio.ext}`;
    await fs.writeFile(path.join(dir, audioFile), audio.data);
    const variant = song.variants[video.variant];
    const duration = (await probeDuration(audioFile, dir)) ?? variant.tracks[0]?.duration ?? 0;
    if (!duration) throw new Error("durée de la chanson inconnue");

    const image =
      video.layout === "pochette"
        ? await loadCover(song)
            .then((c) => `data:${c.mime};base64,${Buffer.from(c.data).toString("base64")}`)
            .catch(() => null) // sans pochette lisible : titre et paroles seuls
        : await preparePhoto(video.photoUploadId ?? "", dir);
    if (!image && video.layout !== "pochette") throw new Error("photo illisible");
    await fs.writeFile(path.join(dir, "fond.png"), await videoBackground(song, video.layout, image));

    // Mots horodatés par Suno quand on les a (Kie), sinon vers répartis sur la durée (relais).
    const lines = variant.alignedWords?.length ? alignedToLines(variant.alignedWords) : estimateTimings(song.config.lyrics, duration);
    await fs.writeFile(path.join(dir, "paroles.ass"), buildAss(lines, { layout: video.layout, duration }));
    await fs.mkdir(path.join(dir, "polices"));
    for (const f of FONT_FILES) await fs.copyFile(path.join(fontsDir(), f), path.join(dir, "polices", f));
    await fs.writeFile(
      path.join(dir, "fonts.conf"),
      `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig><dir>${path.join(dir, "polices")}</dir><cachedir>${path.join(dir, "cache")}</cachedir><include ignore_missing="yes">/etc/fonts/fonts.conf</include></fontconfig>\n`,
    );

    const args = [
      "-hide_banner", "-nostdin", "-y", "-loglevel", "error", "-nostats", "-progress", "pipe:1",
      "-loop", "1", "-framerate", String(FPS), "-i", "fond.png",
      "-i", audioFile,
      "-vf", "subtitles=filename=paroles.ass:fontsdir=polices,format=yuv420p",
      "-map", "0:v", "-map", "1:a",
      "-c:v", "libx264", "-preset", "veryfast", "-tune", "stillimage", "-crf", "26", "-profile:v", "main", "-g", String(FPS * 10),
      "-c:a", "aac", "-b:a", "160k", "-ac", "2", "-ar", "44100",
      "-t", duration.toFixed(2), "-shortest", "-movflags", "+faststart", "-threads", "2",
      "video.mp4",
    ];
    const r = await run(args, {
      cwd: dir,
      timeoutMs: RENDER_TIMEOUT_MS,
      nice: true,
      env: { ...process.env, FONTCONFIG_FILE: path.join(dir, "fonts.conf") },
      onStdout: (chunk) => {
        const us = [...chunk.matchAll(/out_time_us=(\d+)/g)].pop()?.[1];
        if (us && state?.startedAt === startedAt) state.progress = Math.min(0.99, Number(us) / 1e6 / duration);
      },
    });
    const out = await fs.stat(path.join(dir, "video.mp4")).catch(() => null);
    if (r.code !== 0 || !out || out.size < 10_000) throw new Error(`ffmpeg (code ${r.code}) : ${r.stderr.trim().split("\n").slice(-3).join(" | ") || "aucune sortie"}`);
    const saved = await files.copyIn(videoFileName(id), path.join(dir, "video.mp4"));
    await songs.update(id, (s) => {
      if (!s.video || s.video.startedAt !== startedAt) return;
      s.video = { ...s.video, status: "ready", progress: 1, finishedAt: Date.now(), size: saved.size, error: undefined, renders: s.video.renders + 1 };
    });
    console.log(`[DB.Mélo] Vidéo lyrique ${id} prête (${Math.round(saved.size / 1024)} Ko, ${Math.round((Date.now() - startedAt) / 1000)} s).`);
  } catch (e) {
    console.error(`[DB.Mélo] Vidéo lyrique ${id} :`, (e as Error).message);
    await patchVideo(id, startedAt, { status: "failed", error: "La création de la vidéo a échoué : réessayez, ou écrivez-nous sur WhatsApp.", finishedAt: Date.now() }).catch(() => {});
  } finally {
    if (pending.get(id)?.startedAt === startedAt) pending.delete(id);
    await fs.rm(dir, { recursive: true, force: true }).catch(() => {});
  }
}

/** Attend la fin des rendus en file (tests). */
export function videoQueueIdle(): Promise<void> {
  return chain;
}
