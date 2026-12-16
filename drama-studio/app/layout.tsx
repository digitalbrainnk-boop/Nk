import type { Metadata, Viewport } from "next";
import { Geist, Playfair_Display } from "next/font/google";
import { EnregistrerServiceWorker } from "@/components/enregistrer-sw";
import "./globals.css";

const corps = Geist({
  variable: "--font-corps",
  subsets: ["latin"],
});

const affiche = Playfair_Display({
  variable: "--font-affiche",
  subsets: ["latin"],
  weight: ["600", "700"],
});

export const metadata: Metadata = {
  title: {
    default: "DB Drama Studio",
    template: "%s · DB Drama Studio",
  },
  description: "Production automatisée de micro-dramas verticaux pour Shorts, TikTok et Reels.",
  applicationName: "DB Drama Studio",
  appleWebApp: {
    capable: true,
    title: "DB Drama",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/apple-touch-icon.png",
  },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#09090b",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${corps.variable} ${affiche.variable} h-full antialiased`}>
      <body className="relative min-h-full font-sans">
        <div className="relative z-10 flex min-h-dvh flex-col">{children}</div>
        <EnregistrerServiceWorker />
      </body>
    </html>
  );
}
