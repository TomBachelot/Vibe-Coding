import type { Categorie } from "../lib/annonces";

// Icônes à plat des catégories : les mêmes objets que la 3D (appareil photo, bouton lecture, ordinateur, bulle,
// clé, voiture, pièce de troc). Décoratives : le nom de la catégorie est toujours écrit à côté.
const TRACES: Record<Categorie, React.ReactNode> = {
  photo: (
    <>
      <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.8l1.4-2h4.6l1.4 2h1.8A2.5 2.5 0 0 1 20 8.5v8a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5z" />
      <circle cx="12" cy="12.5" r="3.4" />
    </>
  ),
  video: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" />
      <path d="m10 8.5 5.5 3.5-5.5 3.5z" />
    </>
  ),
  dev: (
    <>
      <rect x="3" y="4.5" width="18" height="12" rx="2" />
      <path d="M2 19.5h20" />
      <path d="m9.5 8.5-2.5 2 2.5 2M14.5 8.5l2.5 2-2.5 2" />
    </>
  ),
  "community-management": (
    <>
      <path d="M5.5 4.5h13a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5H11l-4.5 3.5V16.5h-1A2.5 2.5 0 0 1 3 14V7a2.5 2.5 0 0 1 2.5-2.5z" />
      <path d="M8 10.5h.01M12 10.5h.01M16 10.5h.01" />
    </>
  ),
  "logement-coloc": (
    <>
      <circle cx="7.5" cy="12" r="3.5" />
      <path d="M11 12h10M17.5 12v3M20.5 12v2" />
    </>
  ),
  covoiturage: (
    <>
      <path d="M4 15.5V12l1.8-4.2A2 2 0 0 1 7.6 6.5h8.8a2 2 0 0 1 1.8 1.3L20 12v3.5a1 1 0 0 1-1 1h-14a1 1 0 0 1-1-1z" />
      <path d="M4 12h16" />
      <circle cx="7.5" cy="16.5" r="1.6" />
      <circle cx="16.5" cy="16.5" r="1.6" />
    </>
  ),
  autre: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 10h8l-2.5-2.5M16 14H8l2.5 2.5" />
    </>
  ),
};

export default function IconeCategorie({ categorie, taille = 18, className }: { categorie: Categorie; taille?: number; className?: string }) {
  return (
    <svg
      width={taille}
      height={taille}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-categorie={categorie}
      className={className}
    >
      {TRACES[categorie]}
    </svg>
  );
}
