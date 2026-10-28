import Link from "next/link";

// Page d'attente pour une adresse dont le morceau n'est pas encore construit.
// Elle garde la vraie adresse : le morceau viendra remplacer son contenu.
export default function Bientot({ titre }: { titre: string }) {
  return (
    <div className="flex flex-1 flex-col md:p-[clamp(12px,3vw,40px)]">
      <header className="flex justify-center py-4">
        <Link href="/" aria-label="Trokéo, accueil" className="logo lien inline-flex min-h-11 items-center">
          TROKÉO
        </Link>
      </header>
      {/* Sur téléphone, la feuille descend jusqu'en bas (maquettes Annonces et Demande) */}
      <main className="feuille mt-2 flex w-full flex-1 flex-col gap-5 rounded-b-none px-[22px] pt-7 pb-6 md:mx-auto md:mt-4 md:max-w-xl md:flex-none md:rounded-b-feuille">
        <h1 className="titre-fiche">{titre}</h1>
        <p className="text-base text-sur-feuille-doux">Cette page arrive bientôt.</p>
        <Link href="/" className="btn btn-citron">
          Retour à l’accueil
        </Link>
      </main>
    </div>
  );
}
