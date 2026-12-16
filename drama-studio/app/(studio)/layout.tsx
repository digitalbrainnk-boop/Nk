import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Navigation, NavigationStatique } from "@/components/navigation";

export default function StudioLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="sticky top-0 z-20 border-b border-bord/60 bg-noir/80 pt-[env(safe-area-inset-top)] backdrop-blur-lg">
        <div className="mx-auto flex h-14 max-w-md items-center gap-3 px-5">
          <Link href="/projets" className="flex items-center gap-2">
            <Logo className="h-8 w-8" />
            <span className="font-titre text-lg font-bold tracking-wide">
              DB Drama <span className="text-or">Studio</span>
            </span>
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-5 pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))]">
        {children}
      </main>
      <Suspense fallback={<NavigationStatique />}>
        <Navigation />
      </Suspense>
    </>
  );
}
