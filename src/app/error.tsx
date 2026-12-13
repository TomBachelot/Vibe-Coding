"use client";

import Link from "next/link";

// Erreur imprévue pendant l'affichage d'une page (H3) : jamais une page blanche. Un message clair, « Réessayer »
// (relit la page) et un chemin de retour. Le détail de l'erreur n'est jamais montré (Next le masque en ligne).
export default function ErreurPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="page-incident">
      <div className="page-incident-feuille" role="alert">
        <p className="etiquette">Trokéo</p>
        <h1 className="titre-annonce">Cette page n’a pas pu s’afficher</h1>
        <p className="text-sur-feuille-doux">La connexion a peut-être coupé, ou le service est momentanément indisponible. Rien de ce que tu as enregistré n’est perdu.</p>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <button type="button" onClick={() => retry()} className="btn btn-contour-feuille">
            Réessayer
          </button>
          <Link href="/annonces" className="lien-feuille">
            Voir les annonces
          </Link>
        </div>
      </div>
    </main>
  );
}
