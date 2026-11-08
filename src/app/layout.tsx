import type { Metadata } from "next";
import { Barlow_Condensed, Inter_Tight } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SCRIPT_THEME } from "../lib/theme";
import "./globals.css";
import EncreBoutons from "../components/EncreBoutons";
import FermetureMenus from "../components/FermetureMenus";

// Polices de la charte, hébergées avec le site : le navigateur n'appelle jamais Google.
const barlow = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-barlow",
});

const interTight = Inter_Tight({
  subsets: ["latin"],
  variable: "--font-inter-tight",
});

export const metadata: Metadata = {
  title: {
    default: "Trokéo",
    template: "%s — Trokéo",
  },
  description: "Propose ce que tu sais faire, trouve ce dont tu as besoin.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // Le script de thème change <html> avant React : suppressHydrationWarning lui fait garder ce qu'il a posé
    <html lang="fr" className={`${barlow.variable} ${interTight.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_THEME }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <EncreBoutons />
        <FermetureMenus />
        {/* D8 : statistiques de visite sans cookie (Vercel Web Analytics, page Confidentialité) */}
        <Analytics />
      </body>
    </html>
  );
}
