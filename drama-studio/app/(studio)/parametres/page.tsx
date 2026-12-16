import type { Metadata } from "next";
import { Suspense } from "react";
import { Bientot } from "@/components/bientot";
import { InstallerPwa } from "@/components/installer-pwa";
import { getUtilisateur } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Paramètres" };

export default function PageParametres() {
  return (
    <div className="space-y-6">
      <div>
        <p className="etiquette">Réglages</p>
        <h1 className="mt-1 font-titre text-4xl font-bold">Paramètres</h1>
      </div>

      <section className="carte space-y-4 p-5">
        <p className="etiquette">Mon compte</p>
        <Suspense fallback={<div className="h-14 animate-pulse rounded-2xl bg-surface-2" />}>
          <Compte />
        </Suspense>
        <form action="/auth/deconnexion" method="post">
          <button type="submit" className="btn-sombre">
            Se déconnecter
          </button>
        </form>
      </section>

      <section className="carte space-y-4 p-5">
        <p className="etiquette">Application</p>
        <InstallerPwa />
      </section>

      <Bientot
        etape={2}
        texte="Fournisseurs d'IA (Claude, Gemini, OpenAI), clés API chiffrées, choix des modèles, bouton « Tester la connexion », mode de validation et prix unitaires."
      />
    </div>
  );
}

async function Compte() {
  const u = await getUtilisateur();
  return (
    <div className="flex items-center gap-4">
      {u.avatar ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={u.avatar} alt="" referrerPolicy="no-referrer" className="h-14 w-14 rounded-full border border-bord" />
      ) : (
        <div className="flex h-14 w-14 items-center justify-center rounded-full bg-surface-2 font-titre text-2xl text-or">
          {(u.nom ?? u.email ?? "?").slice(0, 1).toUpperCase()}
        </div>
      )}
      <div className="min-w-0">
        <p className="truncate text-lg font-medium">{u.nom ?? "Sans nom"}</p>
        <p className="truncate text-sm text-doux">{u.email}</p>
      </div>
    </div>
  );
}
