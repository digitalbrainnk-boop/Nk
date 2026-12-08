// Relais SongAPI : compose quand Kie est indisponible, au format attendu par SongAPI, et seulement dans ces cas.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { KieGenerationRequest } from "@/lib/types";

const request: KieGenerationRequest = {
  customMode: true,
  instrumental: false,
  model: "V6",
  prompt: "[Verse]\nMaman Awa, ma lumière",
  style: "Afropop, bright highlife guitars",
  title: "Maman Awa",
  callBackUrl: "https://dbmelo.com/api/kie/callback",
  vocalGender: "f",
  negativeTags: "metal",
  styleWeight: 0.7,
};

type Call = { url: string; method: string; body: Record<string, unknown> | null };
let calls: Call[] = [];

/** Faux Kie et faux SongAPI : chaque test dit comment Kie répond. */
function mockFetch(kie: () => Response | Promise<Response>, songapi?: (url: string, body: Record<string, unknown> | null) => Response) {
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const url = String(input);
    const body = init?.body ? JSON.parse(String(init.body)) : null;
    calls.push({ url, method: init?.method ?? "GET", body });
    if (url.startsWith("https://api.songapi.dev/")) {
      return songapi ? songapi(url, body) : Response.json({ id: "gen_abc", env: "live", status: "queued" }, { status: 202 });
    }
    return kie();
  });
}

let kie: typeof import("@/lib/server/kie");
let songapi: typeof import("@/lib/server/songapi");

beforeAll(async () => {
  vi.stubEnv("DATA_DIR", fs.mkdtempSync(path.join(os.tmpdir(), "dbmelo-songapi-")));
  vi.stubEnv("KIE_API_KEY", "kie-test");
  vi.stubEnv("SONGAPI_API_KEY", "songapi-test");
  vi.stubEnv("SENDMAIL_PATH", "/nexiste/pas");
  kie = await import("@/lib/server/kie");
  songapi = await import("@/lib/server/songapi");
});

afterEach(() => {
  calls = [];
  vi.unstubAllGlobals();
  vi.stubEnv("SONGAPI_API_KEY", "songapi-test");
  vi.stubEnv("SONGAPI_ALLOW_SANDBOX", "");
});

describe("SongAPI", () => {
  it("modèles : les V6 de Kie passent sur v5.5, le plus récent de SongAPI", () => {
    expect(["V6", "V6_MINI", "V5", "V4_5PLUS", "V4_5", "V3_5"].map((m) => songapi.songApiModel(m as never))).toEqual(["v5.5", "v5.5", "v5", "v4.5-plus", "v4.5", "v3.5"]);
  });

  it("envoie les paroles du client dans « lyrics », avec style, titre, voix et modèle", async () => {
    mockFetch(() => Response.json({}));
    expect(await songapi.startSongApiTask(request)).toBe("songapi:gen_abc");
    expect(calls[0]).toMatchObject({ url: "https://api.songapi.dev/v1/generate", method: "POST" });
    expect(calls[0].body).toEqual({
      title: "Maman Awa",
      style: "Afropop, bright highlife guitars",
      model: "v5.5",
      instrumental: false,
      lyrics: "[Verse]\nMaman Awa, ma lumière",
      vocal_gender: "f",
      negative_tags: "metal",
      style_weight: 0.7,
    });
  });

  it("refuse une clé de test (morceaux d'exemple), sauf pour les essais", async () => {
    mockFetch(() => Response.json({}), () => Response.json({ id: "gen_sb", env: "sandbox", status: "queued" }, { status: 202 }));
    await expect(songapi.startSongApiTask(request)).rejects.toThrow(/clé de production/);
    vi.stubEnv("SONGAPI_ALLOW_SANDBOX", "true");
    expect(await songapi.startSongApiTask(request)).toBe("songapi:gen_sb");
  });

  it("lit l'avancement au format Kie : en cours, terminé (2 versions), échec, contenu refusé", async () => {
    const reply = (g: Record<string, unknown>) => mockFetch(() => Response.json({}), () => Response.json({ id: "gen_abc", ...g }));
    reply({ status: "processing", clips: null });
    expect((await songapi.getSongApiTask("songapi:gen_abc")).status).toBe("PENDING");
    expect(calls[0].url).toBe("https://api.songapi.dev/v1/generations/gen_abc");

    reply({
      status: "complete",
      clips: [
        { id: "clip_1", audio_url: "https://cdn/1.mp3", image_url: "https://cdn/1.jpg", title: "Maman Awa", tags: "Afropop", duration_secs: 186 },
        { id: "clip_2", audio_url: "https://cdn/2.mp3", image_url: null, title: "Maman Awa", tags: "Afropop", duration_secs: 125 },
      ],
    });
    const done = await songapi.getSongApiTask("songapi:gen_abc");
    expect(done.status).toBe("SUCCESS");
    expect(done.response?.sunoData).toEqual([
      { id: "clip_1", audioUrl: "https://cdn/1.mp3", imageUrl: "https://cdn/1.jpg", title: "Maman Awa", tags: "Afropop", duration: 186 },
      { id: "clip_2", audioUrl: "https://cdn/2.mp3", imageUrl: undefined, title: "Maman Awa", tags: "Afropop", duration: 125 },
    ]);

    reply({ status: "failed", error: "Generation failed" });
    expect(await songapi.getSongApiTask("songapi:gen_abc")).toMatchObject({ status: "GENERATE_AUDIO_FAILED", errorMessage: "Generation failed" });
    reply({ status: "failed", error: { message: "Lyrics flagged by moderation" } });
    expect((await songapi.getSongApiTask("songapi:gen_abc")).status).toBe("SENSITIVE_WORD_ERROR");
  });
});

describe("relais Kie → SongAPI", () => {
  it("Kie en maintenance (455) : SongAPI compose à sa place", async () => {
    mockFetch(() => Response.json({ code: 455, msg: "maintenance" }));
    expect(await kie.startSunoTask(request)).toBe("songapi:gen_abc");
    expect(calls.map((c) => new URL(c.url).hostname)).toEqual(["api.kie.ai", "api.songapi.dev"]);
  });

  it("Kie à court de crédit (402), clé refusée (401), serveur en panne (500) ou injoignable : relais", async () => {
    for (const kieReply of [() => Response.json({ code: 402 }), () => Response.json({ code: 401 }), () => new Response("oups", { status: 500 })]) {
      mockFetch(kieReply);
      expect(await kie.startSunoTask(request)).toBe("songapi:gen_abc");
    }
    mockFetch(() => Promise.reject(new TypeError("fetch failed")));
    expect(await kie.startSunoTask(request)).toBe("songapi:gen_abc");
  });

  it("Kie refuse seulement le modèle : pas de relais (DB.Mélo réessaie chez Kie avec le modèle de secours)", async () => {
    mockFetch(() => Response.json({ code: 400, msg: "model not supported" }));
    await expect(kie.startSunoTask(request)).rejects.toMatchObject({ code: 400 });
    expect(calls.every((c) => !c.url.includes("songapi"))).toBe(true);
  });

  it("pas de relais sans clé SongAPI, ni pour une chanson d'après un morceau de référence", async () => {
    vi.stubEnv("SONGAPI_API_KEY", "");
    mockFetch(() => Response.json({ code: 455 }));
    await expect(kie.startSunoTask(request)).rejects.toMatchObject({ code: 455 });
    vi.stubEnv("SONGAPI_API_KEY", "songapi-test");
    mockFetch(() => Response.json({ code: 455 }));
    await expect(kie.startSunoTask({ ...request, uploadUrl: "https://files/ref.mp3" })).rejects.toMatchObject({ code: 455 });
  });

  it("SongAPI échoue aussi : l'erreur de Kie reste celle qu'on connaît (message au client, alerte crédit)", async () => {
    mockFetch(() => Response.json({ code: 402 }), () => Response.json({ error: "insufficient_credits" }, { status: 402 }));
    await expect(kie.startSunoTask(request)).rejects.toMatchObject({ code: 402, message: expect.stringMatching(/Kie/) });
  });

  it("le suivi d'une chanson relayée passe par SongAPI ; ni karaoké mot à mot ni WAV", async () => {
    mockFetch(() => Response.json({}), () => Response.json({ id: "gen_abc", status: "queued" }));
    expect((await kie.getSunoTask("songapi:gen_abc")).status).toBe("PENDING");
    expect(calls[0].url).toContain("api.songapi.dev/v1/generations/gen_abc");
    expect(await kie.getTimestampedLyrics("songapi:gen_abc", "clip_1")).toEqual({ words: [], waveform: [] });
    await expect(kie.startWavTask("songapi:gen_abc", "clip_1", "https://x")).rejects.toThrow(/WAV/);
  });
});
