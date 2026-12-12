// Vidéo lyrique : sous-titres karaoké, orientation des photos, disponibilité de l'offre, rendu MP4.
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { TimedLine } from "@/lib/lyrics/sections";
import type { SongRecord, UploadRecord } from "@/lib/types";
import { assText, buildAss } from "@/lib/video/ass";
import { jpegOrientation, orientationFilter } from "@/lib/video/exif";

const hasFfmpeg = spawnSync("ffmpeg", ["-version"]).status === 0 && spawnSync("ffprobe", ["-version"]).status === 0;

const dialogues = (ass: string, style: string) => ass.split("\n").filter((l) => l.startsWith("Dialogue:") && l.split(",")[3] === style);
const seconds = (stamp: string) => {
  const [h, m, s] = stamp.split(":");
  return Number(h) * 3600 + Number(m) * 60 + Number(s);
};

describe("sous-titres karaoké (ASS)", () => {
  const lines: TimedLine[] = [
    {
      text: "Awa ma lumière",
      section: "Couplet",
      startS: 10,
      endS: 12.5,
      words: [
        { word: "Awa", startS: 10, endS: 10.6 },
        { word: "ma", startS: 10.8, endS: 11.1 },
        { word: "lumière", startS: 11.2, endS: 12.5 },
      ],
    },
    { text: "Je chante {pour} toi \\N", section: "Couplet", startS: 13, endS: 15 },
    { text: "Après le solo", section: "Refrain", startS: 40, endS: 43 },
  ];
  const ass = buildAss(lines, { layout: "centre", duration: 60 });

  it("remplit le vers d'or mot après mot, aux temps donnés par Suno", () => {
    const [first] = dialogues(ass, "Chante");
    expect(first).toContain("0:00:09.65,0:00:12.65"); // apparaît 0,35 s avant, part avant le vers suivant
    expect(first).toContain("{\\an2\\pos(360,955)\\fad(150,120)}{\\k35}{\\kf80}Awa {\\kf40}ma {\\kf130}lumière");
  });

  it("répartit un vers sans horodatage au prorata des mots, sans balise parasite", () => {
    const second = dialogues(ass, "Chante")[1];
    expect(second).toMatch(/\{\\kf\d+\}Je \{\\kf\d+\}chante \{\\kf\d+\}pour \{\\kf\d+\}toi \{\\kf\d+\}N$/);
    expect(assText("A {b} \\N c ")).toBe("A b N c");
  });

  it("annonce le vers suivant, sauf avant un long passage instrumental", () => {
    const next = dialogues(ass, "Suivant");
    expect(next).toHaveLength(1);
    expect(next[0]).toMatch(/\{\\an8\\pos\(360,995\)\\fad\(150,0\)\}Je chante pour toi N$/);
  });

  it("n'affiche jamais deux vers chantés à la fois", () => {
    const sung = dialogues(ass, "Chante").map((d) => d.split(",").slice(1, 3).map(seconds));
    for (let i = 1; i < sung.length; i++) expect(sung[i][0]).toBeGreaterThanOrEqual(sung[i - 1][1]);
    expect(buildAss(lines, { layout: "fond", duration: 60 })).toContain("\\pos(360,1015)");
  });
});

describe("orientation des photos", () => {
  const exifJpeg = (orientation: number, bigEndian: boolean) => {
    const u16 = (n: number) => (bigEndian ? [n >> 8, n & 255] : [n & 255, n >> 8]);
    const u32 = (n: number) => (bigEndian ? [0, 0, ...u16(n)] : [...u16(n), 0, 0]);
    const tiff = [...(bigEndian ? [0x4d, 0x4d] : [0x49, 0x49]), ...u16(42), ...u32(8), ...u16(1), ...u16(0x0112), ...u16(3), ...u32(1), ...u16(orientation), 0, 0, ...u32(0)];
    const app1 = [..."Exif\0\0"].map((c) => c.charCodeAt(0)).concat(tiff);
    const len = app1.length + 2;
    return Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xe1, len >> 8, len & 255, ...app1, 0xff, 0xda, 0, 2, 0xff, 0xd9]);
  };

  it("lit l'étiquette EXIF, dans les deux ordres d'octets", () => {
    expect(jpegOrientation(exifJpeg(6, false))).toBe(6);
    expect(jpegOrientation(exifJpeg(8, true))).toBe(8);
    expect(jpegOrientation(Uint8Array.of(0xff, 0xd8, 0xff, 0xd9))).toBe(1);
    expect(jpegOrientation(Uint8Array.of(0x89, 0x50, 0x4e, 0x47))).toBe(1);
  });

  it("redresse avec le bon filtre ffmpeg", () => {
    expect(orientationFilter(6)).toEqual(["transpose=1"]);
    expect(orientationFilter(8)).toEqual(["transpose=2"]);
    expect(orientationFilter(3)).toEqual(["hflip", "vflip"]);
    expect(orientationFilter(1)).toEqual([]);
  });
});

describe("offre « Chanson + vidéo lyrique »", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("n'est proposée qu'avec le moteur vidéo et, avec Chariow, son produit à 2 500 F", async () => {
    const { availablePlans } = await import("@/lib/server/plans");
    const video = await import("@/lib/server/video");
    vi.stubEnv("FFMPEG_PATH", "/introuvable/ffmpeg");
    video.resetVideoEngineCache();
    expect((await availablePlans()).map((p) => p.id)).toEqual(["essentiel"]);
    if (!hasFfmpeg) return;
    vi.stubEnv("FFMPEG_PATH", "ffmpeg");
    video.resetVideoEngineCache();
    vi.stubEnv("CHARIOW_API_KEY", "sk_live_x");
    vi.stubEnv("CHARIOW_PRODUCT_ID", "prd_chanson");
    vi.stubEnv("CHARIOW_PRODUCT_ID_VIDEO", "");
    expect((await availablePlans()).map((p) => p.id)).toEqual(["essentiel"]);
    vi.stubEnv("CHARIOW_PRODUCT_ID_VIDEO", "prd_video");
    expect((await availablePlans()).map((p) => p.id)).toEqual(["essentiel", "video"]);
  });
});

describe.skipIf(!hasFfmpeg)("rendu de la vidéo lyrique", () => {
  let data: string;
  let store: typeof import("@/lib/server/store");
  let video: typeof import("@/lib/server/video");
  let route: typeof import("@/app/api/songs/[id]/video/route");

  const song = (id: string, over: Partial<SongRecord> = {}): SongRecord =>
    ({
      id,
      giftSlug: `g${id}`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
      config: {
        mode: "studio",
        title: "Pour Awa 🎶",
        recipientName: "Awa",
        lyrics: "[Couplet]\nAwa, ma lumière du matin\nTon sourire éclaire mon chemin\n[Refrain]\nJe chante pour toi, mon amour\nAujourd'hui, demain et pour toujours",
        language: "fr",
        voice: "female",
        emotion: "romantic",
        styles: ["afropop"],
        instruments: [],
      },
      generation: { status: "ready" },
      variants: {
        A: { id: "A", mood: "take", take: 0, status: "SUCCESS", tracks: [{ audioId: "a", audioUrl: "demo", duration: 48 }] },
        B: { id: "B", mood: "take", take: 1, status: "SUCCESS", tracks: [{ audioId: "b", audioUrl: "demo", duration: 48 }] },
      },
      payment: { status: "paid", plan: "video" },
      demo: true,
      ...over,
    }) as SongRecord;

  beforeAll(async () => {
    data = fs.mkdtempSync(path.join(os.tmpdir(), "dbmelo-video-"));
    vi.stubEnv("DATA_DIR", data);
    // DBMELO_TEST_FFMPEG : version autonome à valider avant publication (voir le workflow o2switch).
    vi.stubEnv("FFMPEG_PATH", process.env.DBMELO_TEST_FFMPEG || "ffmpeg");
    store = await import("@/lib/server/store");
    video = await import("@/lib/server/video");
    route = await import("@/app/api/songs/[id]/video/route");
    video.resetVideoEngineCache();
    // Photo de téléphone en paysage 800×600 (dégradé), comme envoyée par le formulaire.
    fs.mkdirSync(path.join(data, "files"), { recursive: true });
    execFileSync("ffmpeg", ["-v", "error", "-f", "lavfi", "-i", "testsrc2=s=800x600", "-frames:v", "1", path.join(data, "files", "photo1.jpg")]);
    await store.uploads.put({ id: "photo1", kind: "photo", fileName: "awa.jpg", mime: "image/jpeg", size: 1, localPath: "photo1.jpg", createdAt: Date.now() } as UploadRecord);
  }, 30_000);

  it("refuse sans l'offre vidéo, sans paiement ou sans photo", async () => {
    await expect(video.requestVideo(song("v0", { payment: { status: "unpaid" } }), { variant: "A", layout: "pochette" })).rejects.toMatchObject({ status: 402 });
    await expect(video.requestVideo(song("v0", { payment: { status: "paid", plan: "essentiel" } }), { variant: "A", layout: "pochette" })).rejects.toMatchObject({ status: 403 });
    await expect(video.requestVideo(song("v0"), { variant: "A", layout: "centre" })).rejects.toMatchObject({ status: 400 });
  });

  it("crée le MP4 vertical avec la chanson, puis le sert par morceaux", async () => {
    await store.songs.put(song("v1"));
    const queued = await video.requestVideo((await store.songs.get("v1"))!, { variant: "B", layout: "centre", photoUploadId: "photo1" });
    expect(queued.video).toMatchObject({ status: "queued", variant: "B", layout: "centre", photoUploadId: "photo1", renders: 0 });
    await expect(video.requestVideo(queued, { variant: "A", layout: "pochette" })).rejects.toMatchObject({ status: 409 });
    await video.videoQueueIdle();
    const done = (await store.songs.get("v1"))!;
    expect(done.video).toMatchObject({ status: "ready", renders: 1, progress: 1 });

    const file = path.join(data, "files", "video-v1.mp4");
    const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_format", "-show_streams", file], { encoding: "utf8" }));
    const v = info.streams.find((s: { codec_type: string }) => s.codec_type === "video");
    const a = info.streams.find((s: { codec_type: string }) => s.codec_type === "audio");
    expect([v.codec_name, v.width, v.height, v.pix_fmt]).toEqual(["h264", 720, 1280, "yuv420p"]);
    expect(a.codec_name).toBe("aac");
    expect(Number(info.format.duration)).toBeGreaterThan(46);
    expect(Number(info.format.duration)).toBeLessThan(50);
    if (process.env.DBMELO_VIDEO_APERCU) fs.copyFileSync(file, process.env.DBMELO_VIDEO_APERCU);

    const res = await route.GET(new Request("http://x/api/songs/v1/video", { headers: { range: "bytes=0-99" } }), { params: Promise.resolve({ id: "v1" }) });
    expect(res.status).toBe(206);
    expect(res.headers.get("content-type")).toBe("video/mp4");
    expect(res.headers.get("content-range")).toBe(`bytes 0-99/${fs.statSync(file).size}`);
    expect((await res.arrayBuffer()).byteLength).toBe(100);
    const dl = await route.GET(new Request("http://x/api/songs/v1/video?download=1"), { params: Promise.resolve({ id: "v1" }) });
    expect(dl.headers.get("content-disposition")).toMatch(/^attachment; filename="Pour Awa  - DB.Melo \(video lyrique\).mp4"/);
  }, 120_000);

  it("refait la vidéo avec la pochette, jusqu'à la limite fixée", async () => {
    vi.stubEnv("VIDEO_RENDERS_MAX", "2");
    const res = await route.POST(new Request("http://x", { method: "POST", body: JSON.stringify({ variant: "A", layout: "pochette" }) }), { params: Promise.resolve({ id: "v1" }) });
    expect(res.status).toBe(202);
    expect((await res.json()).song.video).toMatchObject({ status: "queued", layout: "pochette", rendersLeft: 1 });
    await video.videoQueueIdle();
    expect((await store.songs.get("v1"))!.video).toMatchObject({ status: "ready", renders: 2 });
    await expect(video.requestVideo((await store.songs.get("v1"))!, { variant: "A", layout: "pochette" })).rejects.toMatchObject({ status: 429 });
  }, 120_000);
});
