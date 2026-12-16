import type { Metadata } from "next";
import { Logo } from "@/components/logo";

export const metadata: Metadata = { title: "Hors ligne" };

export default function PageHorsLigne() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 text-center">
      <Logo className="h-20 w-20 opacity-80" />
      <h1 className="font-titre text-3xl font-bold">Pas de connexion</h1>
      <p className="text-doux">
        DB Drama Studio a besoin d&apos;internet pour écrire et générer tes dramas. Vérifie ton
        réseau puis réessaie.
      </p>
      <a href="/projets" className="btn-or">
        Réessayer
      </a>
    </main>
  );
}
