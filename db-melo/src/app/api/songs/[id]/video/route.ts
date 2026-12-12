// /api/songs/:id/video : vidéo lyrique de l'offre « Chanson + vidéo ».
//   POST { variant, layout: centre|fond|pochette, photoUploadId? } : lance la création (1 à 3 minutes)
//   GET  [?download=1] : le MP4, servi par morceaux (en-tête Range) pour le lecteur de l'iPhone
import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { BRAND } from "@/lib/constants";
import { videoRequestSchema } from "@/lib/schemas";
import { contentDisposition } from "@/lib/server/audio";
import { apiError, HttpError, readJson } from "@/lib/server/http";
import { visitorLimit } from "@/lib/server/rate-limit";
import { requireSong, toPublicSong } from "@/lib/server/songs";
import { files } from "@/lib/server/store";
import { requestVideo, videoFileName } from "@/lib/server/video";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  try {
    if (!visitorLimit(req, "video", 12, 3600_000).ok) throw new HttpError(429, "Trop de demandes : réessayez plus tard.");
    const input = videoRequestSchema.parse(await readJson(req));
    const song = await requireSong((await params).id);
    const updated = await requestVideo(song, input);
    return NextResponse.json({ song: toPublicSong(updated) }, { status: 202 });
  } catch (e) {
    return apiError(e);
  }
}

export async function GET(req: Request, { params }: Ctx) {
  try {
    const song = await requireSong((await params).id);
    if (song.payment.status !== "paid" || song.payment.plan !== "video") throw new HttpError(403, "La vidéo lyrique est incluse dans l'offre « Chanson + vidéo lyrique ».");
    const video = song.video?.status === "ready" ? await files.locate(videoFileName(song.id)) : null;
    if (!video) throw new HttpError(404, "La vidéo n'est pas encore prête.");

    const title = song.config.title.replace(/[\\/:*?"<>|]+/g, "").trim() || "Ma chanson";
    const download = new URL(req.url).searchParams.get("download") === "1";
    const headers: Record<string, string> = {
      "Content-Type": "video/mp4",
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": contentDisposition(`${title} - ${BRAND.name} (vidéo lyrique).mp4`, !download),
    };
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
    let start = 0;
    let end = video.size - 1;
    if (range && (range[1] || range[2])) {
      start = range[1] ? Number(range[1]) : Math.max(0, video.size - Number(range[2]));
      end = range[1] && range[2] ? Math.min(Number(range[2]), video.size - 1) : video.size - 1;
      if (start >= video.size || start > end) {
        return new Response(null, { status: 416, headers: { ...headers, "Content-Range": `bytes */${video.size}` } });
      }
      headers["Content-Range"] = `bytes ${start}-${end}/${video.size}`;
    }
    headers["Content-Length"] = String(end - start + 1);
    const body = Readable.toWeb(createReadStream(video.file, { start, end })) as ReadableStream;
    return new Response(body, { status: headers["Content-Range"] ? 206 : 200, headers });
  } catch (e) {
    return apiError(e);
  }
}
