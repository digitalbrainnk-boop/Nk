// Relais OmniaKey : compose quand Kie est indisponible, au format attendu par OmniaKey, et seulement dans ces cas.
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
  style: "Afropop, bright highlife guitars, warm female vocals",
  title: "Maman Awa",
  callBackUrl: "https://dbmelo.com/api/kie/callback",
  vocalGender: "f",
};

type Call = { url: string; method: string; body: Record<string, unknown> | null; headers: Record<string, string> };
let calls: Call[] = [];
let submitted = 0;

const task = (id: string, status: string, extra: Record<string, unknown> = {}) => ({ id, status, type: "audio", ...extra });
const done = (id: string) =>
  task(id, "succeeded", { assets: [{ asset_id: `${id}_asset_0`, kind: "audio", mime_type: "audio/mpeg", url: `https://r2.example/${id}.mp3?sig=1` }] });

/** Faux Kie et faux OmniaKey : chaque test dit comment Kie répond, et comment OmniaKey suit ses tâches. */
function mockFetch(kie: () => Response | Promise<Response>, omnia: (url: string, call: Call) => Response = defaultOmnia) {
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const url = String(input);
    const call = { url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : null, headers: (init?.headers ?? {}) as Record<string, string> };
    calls.push(call);
    if (url.startsWith("https://api.omniakey.com/")) return omnia(url, call);
    return kie();
  });
}

function defaultOmnia(url: string, call: Call): Response {
  if (call.method === "POST") return Response.json(task(`task_${++submitted}`, "queued"), { status: 202 });
  return Response.json(done(url.split("/").pop()!));
}

let kie: typeof import("@/lib/server/kie");
let omnia: typeof import("@/lib/server/omniakey");

beforeAll(async () => {
  vi.stubEnv("DATA_DIR", fs.mkdtempSync(path.join(os.tmpdir(), "dbmelo-omniakey-")));
  vi.stubEnv("KIE_API_KEY", "kie-test");
  vi.stubEnv("OMNIAKEY_API_KEY", "omnia-test");
  vi.stubEnv("SENDMAIL_PATH", "/nexiste/pas");
  kie = await import("@/lib/server/kie");
  omnia = await import("@/lib/server/omniakey");
});

afterEach(() => {
  calls = [];
  submitted = 0;
  vi.unstubAllGlobals();
  vi.stubEnv("OMNIAKEY_API_KEY", "omnia-test");
});

describe("OmniaKey", () => {
  it("deux demandes Suno v6 (un morceau chacune) avec les paroles du client, le titre et le style", async () => {
    mockFetch(() => Response.json({}));
    expect(await omnia.startOmniaKeyTask(request, 2)).toBe("omniakey:task_1+task_2");
    const posts = calls.filter((c) => c.method === "POST");
    expect(posts).toHaveLength(2);
    expect(posts[0].url).toBe("https://api.omniakey.com/v1/media/tasks");
    expect(posts[0].body).toEqual({
      model: "suno-v6",
      type: "audio",
      operation: "generate",
      input: { lyrics: "[Verse]\nMaman Awa, ma lumière" },
      parameters: { title: "Maman Awa", style: "Afropop, bright highlife guitars, warm female vocals" },
    });
    // Une clé d'idempotence par morceau : un nouvel essai ne paie jamais deux fois le même.
    const keys = posts.map((c) => c.headers["Idempotency-Key"]);
    expect(keys[0]).toMatch(/^dbmelo-.+-0$/);
    expect(keys[1]).toMatch(/^dbmelo-.+-1$/);
  });

  it("instrumental : le style sert de description ; une seule version demandée : une seule tâche", async () => {
    mockFetch(() => Response.json({}));
    expect(await omnia.startOmniaKeyTask({ ...request, instrumental: true }, 1)).toBe("omniakey:task_1");
    expect(calls[0].body).toMatchObject({ input: { prompt: request.style }, parameters: { instrumental: true } });
  });

  it("seconde demande refusée : la chanson garde une version ; première refusée : erreur", async () => {
    mockFetch(() => Response.json({}), (_url, call) =>
      call.method === "POST" && ++submitted === 2 ? Response.json({ error: { message: "busy" } }, { status: 503 }) : Response.json(task(`task_${submitted}`, "queued"), { status: 202 }),
    );
    expect(await omnia.startOmniaKeyTask(request, 2)).toBe("omniakey:task_1");
    mockFetch(() => Response.json({}), () => Response.json({ error: { message: "Insufficient balance" } }, { status: 402 }));
    await expect(omnia.startOmniaKeyTask(request, 2)).rejects.toMatchObject({ code: 402, message: expect.stringMatching(/Crédit OmniaKey/) });
  });

  it("suivi au format Kie : en cours, une version prête, les deux prêtes, échec, contenu refusé", async () => {
    const states: Record<string, unknown> = {};
    const reply = (s: Record<string, unknown>) => {
      Object.assign(states, s);
      mockFetch(() => Response.json({}), (url) => Response.json(states[url.split("/").pop()!]));
    };
    reply({ a: task("a", "queued"), b: task("b", "processing") });
    expect((await omnia.getOmniaKeyTask("omniakey:a+b")).status).toBe("PENDING");
    reply({ a: done("a") });
    const first = await omnia.getOmniaKeyTask("omniakey:a+b");
    expect(first.status).toBe("FIRST_SUCCESS");
    expect(first.response?.sunoData).toEqual([{ id: "a", audioUrl: "omniakey:a/0" }]);
    reply({ b: done("b") });
    const both = await omnia.getOmniaKeyTask("omniakey:a+b");
    expect(both.status).toBe("SUCCESS");
    expect(both.response?.sunoData?.map((t) => t.audioUrl)).toEqual(["omniakey:a/0", "omniakey:b/0"]);
    reply({ b: task("b", "failed", { error: { code: "provider_error", message: "Generation failed" } }) });
    expect((await omnia.getOmniaKeyTask("omniakey:a+b")).response?.sunoData).toHaveLength(1);
    reply({ a: task("a", "failed", { error: { code: "invalid_media_request", message: "The request parameters are not supported." } }) });
    expect(await omnia.getOmniaKeyTask("omniakey:a+b")).toMatchObject({ status: "GENERATE_AUDIO_FAILED", errorMessage: expect.any(String) });
    reply({ a: task("a", "failed", { error: { reason: "content_policy", message: "Lyrics flagged by moderation" } }) });
    expect((await omnia.getOmniaKeyTask("omniakey:a")).status).toBe("SENSITIVE_WORD_ERROR");
  });

  it("lien audio frais au téléchargement (les liens signés ne durent qu'une heure)", async () => {
    mockFetch(() => Response.json({}));
    expect(await omnia.freshOmniaKeyUrl("omniakey:task_9/0")).toBe("https://r2.example/task_9.mp3?sig=1");
    expect(calls[0].url).toBe("https://api.omniakey.com/v1/media/tasks/task_9");
  });
});

describe("relais Kie → OmniaKey", () => {
  it("Kie en maintenance (455) : OmniaKey compose à sa place, deux versions", async () => {
    mockFetch(() => Response.json({ code: 455, msg: "maintenance" }));
    expect(await kie.startSunoTask(request)).toBe("omniakey:task_1+task_2");
    expect(calls.map((c) => new URL(c.url).hostname)).toEqual(["api.kie.ai", "api.omniakey.com", "api.omniakey.com"]);
  });

  it("une version par composition (versions « rythmée » et « acoustique ») : une seule demande", async () => {
    mockFetch(() => Response.json({ code: 455 }));
    expect(await kie.startSunoTask(request, { takes: 1 })).toBe("omniakey:task_1");
  });

  it("Kie à court de crédit (402), clé refusée (401), serveur en panne (500) ou injoignable : relais", async () => {
    for (const kieReply of [() => Response.json({ code: 402 }), () => Response.json({ code: 401 }), () => new Response("oups", { status: 500 })]) {
      mockFetch(kieReply);
      expect(await kie.startSunoTask(request)).toMatch(/^omniakey:/);
      submitted = 0;
    }
    mockFetch(() => Promise.reject(new TypeError("fetch failed")));
    expect(await kie.startSunoTask(request)).toMatch(/^omniakey:/);
  });

  it("Kie refuse seulement le modèle : pas de relais (DB.Mélo réessaie chez Kie avec le modèle de secours)", async () => {
    mockFetch(() => Response.json({ code: 400, msg: "model not supported" }));
    await expect(kie.startSunoTask(request)).rejects.toMatchObject({ code: 400 });
    expect(calls.every((c) => !c.url.includes("omniakey"))).toBe(true);
  });

  it("pas de relais sans clé OmniaKey, ni pour une chanson d'après un morceau de référence", async () => {
    vi.stubEnv("OMNIAKEY_API_KEY", "");
    mockFetch(() => Response.json({ code: 455 }));
    await expect(kie.startSunoTask(request)).rejects.toMatchObject({ code: 455 });
    vi.stubEnv("OMNIAKEY_API_KEY", "omnia-test");
    mockFetch(() => Response.json({ code: 455 }));
    await expect(kie.startSunoTask({ ...request, uploadUrl: "https://files/ref.mp3" })).rejects.toMatchObject({ code: 455 });
  });

  it("OmniaKey échoue aussi : l'erreur de Kie reste celle qu'on connaît (message au client, alerte crédit)", async () => {
    mockFetch(() => Response.json({ code: 402 }), () => Response.json({ error: { message: "Insufficient balance" } }, { status: 402 }));
    await expect(kie.startSunoTask(request)).rejects.toMatchObject({ code: 402, message: expect.stringMatching(/Kie/) });
  });

  it("le suivi d'une chanson relayée passe par OmniaKey ; ni karaoké mot à mot ni WAV", async () => {
    mockFetch(() => Response.json({}), () => Response.json(task("task_1", "processing")));
    expect((await kie.getSunoTask("omniakey:task_1")).status).toBe("PENDING");
    expect(calls[0].url).toContain("api.omniakey.com/v1/media/tasks/task_1");
    expect(await kie.getTimestampedLyrics("omniakey:task_1", "task_1")).toEqual({ words: [], waveform: [] });
    await expect(kie.startWavTask("omniakey:task_1", "task_1", "https://x")).rejects.toThrow(/WAV/);
  });
});
