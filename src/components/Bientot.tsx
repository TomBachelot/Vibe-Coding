import Link from "next/link";

// Page d'attente pour une adresse dont le morceau n'est pas encore construit.
// Elle garde la vraie adresse : le morceau viendra remplacer son contenu.
export default function Bientot({ titre }: { titre: string }) {
  return (
    <div className="flex flex-1 flex-col p-3 md:p-[clamp(12px,3vw,40px)]">
      <header className="flex justify-center py-4">
        <Link href="/" aria-label="Trokéo, accueil" className="logo lien inline-flex min-h-11 items-center">
          TROKÉO
        </Link>
      </header>
      <main className="feuille mx-auto mt-4 flex w-full max-w-xl flex-col gap-5 px-[22px] pt-7 pb-6">
        <h1 className="titre-fiche">{titre}</h1>
        <p className="text-base text-texte-doux">Cette page arrive bientôt.</p>
        <Link href="/" className="btn btn-citron">
          Retour à l’accueil
        </Link>
      </main>
    </div>
  );
}
