import Link from "next/link";

// Menu du téléphone : un <details> natif, utilisable au clavier et sans JavaScript.
export default function MenuMobile() {
  return (
    <details className="menu-mobile relative md:hidden">
      <summary className="btn-rond">
        <span className="sr-only">Menu</span>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <path d="M4 8h16" />
          <path d="M4 16h16" />
        </svg>
      </summary>
      <nav aria-label="Navigation principale" className="menu-panneau">
        <Link href="/annonces">Annonces</Link>
        <a href="#comment-ca-marche">Comment ça marche</a>
        <Link href="/connexion">Se connecter</Link>
      </nav>
    </details>
  );
}
