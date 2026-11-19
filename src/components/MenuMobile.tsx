import Link from "next/link";
import { Suspense } from "react";
import type { Compte } from "../lib/compte";
import { CompteMenuMobile } from "./MenuCompte";

// Menu du téléphone : un <details> natif, utilisable au clavier et sans JavaScript.
// A6 : la dernière entrée suit le compte (« Se connecter », ou Mon profil, Mes demandes, le prénom et
// « Se déconnecter »). Il se referme d'un clic ailleurs (FermetureMenus.tsx).
export default function MenuMobile({ compte }: { compte?: Promise<Compte | null> }) {
  return (
    <details className="menu-mobile relative md:hidden">
      <summary className="btn-rond">
        <span className="sr-only">Menu</span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 8h16" />
          <path d="M4 16h16" />
        </svg>
      </summary>
      <nav aria-label="Menu" className="menu-panneau">
        {/* 08/11 : l'accueil complet du site, avec tout (annonces du campus, étapes, univers, IA, questions) */}
        <Link href="/accueil">Accueil</Link>
        <Link href="/annonces">Annonces</Link>
        <Link href="/accueil#comment-ca-marche">Comment ça marche</Link>
        {compte ? (
          <Suspense fallback={<Link href="/connexion">Se connecter</Link>}>
            <CompteMenuMobile compte={compte} />
          </Suspense>
        ) : (
          <Link href="/connexion">Se connecter</Link>
        )}
        {/* L'accueil du téléphone tient sur un écran : les pages légales sont ici */}
        <span aria-hidden="true" className="menu-filet" />
        <Link href="/mentions-legales">Mentions légales</Link>
        <Link href="/confidentialite">Confidentialité</Link>
      </nav>
    </details>
  );
}
