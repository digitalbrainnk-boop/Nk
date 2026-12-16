import type { Metadata } from "next";
import Link from "next/link";
import { Bientot } from "@/components/bientot";

export const metadata: Metadata = { title: "Nouveau projet" };

export default function PageNouveauProjet() {
  return (
    <div className="space-y-6">
      <div>
        <p className="etiquette">Phase 0</p>
        <h1 className="mt-1 font-titre text-4xl font-bold">Nouveau projet</h1>
      </div>
      <Bientot
        etape={3}
        texte="Ici tu choisiras l'univers, le style, la langue des dialogues et la durée. Le nombre de scènes sera calculé tout seul."
      />
      <Link href="/projets" className="btn-sombre">
        Retour aux projets
      </Link>
    </div>
  );
}
