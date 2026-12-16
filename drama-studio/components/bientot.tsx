// Carte « bientôt disponible » pour les écrans des étapes suivantes.
export function Bientot({ etape, texte }: { etape: number; texte: string }) {
  return (
    <div className="carte space-y-2 p-5">
      <p className="etiquette">Arrive à l&apos;étape {etape}</p>
      <p className="text-doux">{texte}</p>
    </div>
  );
}
