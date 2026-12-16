"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ONGLETS = [
  { href: "/projets", libelle: "Projets", icone: IconeClap },
  { href: "/parametres", libelle: "Paramètres", icone: IconeReglages },
];

// Barre d'onglets en bas de l'écran, à portée de pouce.
export function Navigation() {
  const chemin = usePathname();
  return <Barre actif={(href) => chemin === href || chemin.startsWith(`${href}/`)} />;
}

export function NavigationStatique() {
  return <Barre actif={() => false} />;
}

function Barre({ actif }: { actif: (href: string) => boolean }) {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-bord bg-noir/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-lg">
      <ul className="mx-auto grid max-w-md grid-cols-2">
        {ONGLETS.map(({ href, libelle, icone: Icone }) => {
          const estActif = actif(href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={estActif ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition ${
                  estActif ? "text-or" : "text-doux"
                }`}
              >
                <Icone />
                {libelle}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function IconeClap() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 10h16v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9Z" />
      <path d="m4 10-.6-3.2a1 1 0 0 1 .8-1.2l13.6-2.4a1 1 0 0 1 1.2.8L19.6 7 4 10Z" />
      <path d="m8.5 5 2 4M13.5 4.2l2 4" />
    </svg>
  );
}

function IconeReglages() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" strokeLinecap="round" />
      <circle cx="16" cy="6" r="2" />
      <circle cx="10" cy="12" r="2" />
      <circle cx="18" cy="18" r="2" />
    </svg>
  );
}
