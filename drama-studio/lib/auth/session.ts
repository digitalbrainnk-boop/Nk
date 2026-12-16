import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Utilisateur = {
  id: string;
  email: string | null;
  nom: string | null;
  avatar: string | null;
};

/**
 * Utilisateur connecté, lu depuis le jeton vérifié (getClaims).
 * Renvoie vers /connexion si la session est absente ou expirée.
 * Lit les cookies : à appeler sous une limite <Suspense>.
 */
export async function getUtilisateur(): Promise<Utilisateur> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect("/connexion");

  const meta = (claims.user_metadata ?? {}) as Record<string, unknown>;
  const texte = (v: unknown) => (typeof v === "string" && v.length > 0 ? v : null);

  return {
    id: claims.sub,
    email: texte(claims.email),
    nom: texte(meta.full_name) ?? texte(meta.name),
    avatar: texte(meta.avatar_url) ?? texte(meta.picture),
  };
}
