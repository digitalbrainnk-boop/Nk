import { describe, expect, it } from "vitest";
import { cheminPublic, cheminSur } from "@/lib/auth/chemins";

describe("cheminSur (redirection après connexion)", () => {
  it("garde un chemin interne", () => {
    expect(cheminSur("/projets/abc?x=1")).toBe("/projets/abc?x=1");
    expect(cheminSur("/parametres")).toBe("/parametres");
  });

  it("renvoie la page des projets par défaut", () => {
    expect(cheminSur(null)).toBe("/projets");
    expect(cheminSur("")).toBe("/projets");
  });

  it("refuse les redirections vers un autre site", () => {
    expect(cheminSur("https://pirate.example")).toBe("/projets");
    expect(cheminSur("//pirate.example")).toBe("/projets");
    expect(cheminSur("/\\pirate.example")).toBe("/projets");
    expect(cheminSur("javascript:alert(1)")).toBe("/projets");
    expect(cheminSur("/%0d%0aSet-Cookie:x")).toBe("/%0d%0aSet-Cookie:x");
    expect(cheminSur("/\nx")).toBe("/projets");
  });
});

describe("cheminPublic", () => {
  it("laisse passer la connexion, le retour Google et les fichiers PWA", () => {
    for (const p of ["/connexion", "/auth/callback", "/hors-ligne", "/sw.js", "/manifest.webmanifest", "/icons/icon-192.png"]) {
      expect(cheminPublic(p)).toBe(true);
    }
  });

  it("protège le reste de l'application", () => {
    for (const p of ["/", "/projets", "/projets/nouveau", "/parametres", "/connexion-piege", "/authentique"]) {
      expect(cheminPublic(p)).toBe(false);
    }
  });
});
