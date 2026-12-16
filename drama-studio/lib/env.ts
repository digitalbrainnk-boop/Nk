// Variables d'environnement publiques (lisibles par le navigateur).
// On ne plante pas si elles manquent : l'écran de connexion affiche
// un message clair pour aider à finir la configuration sur Vercel.

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

export function supabaseConfigure(): boolean {
  return SUPABASE_URL.startsWith("https://") && SUPABASE_PUBLISHABLE_KEY.length > 20;
}

export function variablesManquantes(): string[] {
  const manquantes: string[] = [];
  if (!SUPABASE_URL.startsWith("https://")) manquantes.push("NEXT_PUBLIC_SUPABASE_URL");
  if (SUPABASE_PUBLISHABLE_KEY.length <= 20)
    manquantes.push("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  return manquantes;
}
