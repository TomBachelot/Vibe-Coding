import type { Metadata } from "next";
import Link from "next/link";
import BoutonTheme from "../../components/BoutonTheme";
import FormulaireInscription from "./FormulaireInscription";
import { sInscrire } from "./actions";

export const metadata: Metadata = { title: "Inscription" };

// Inscription (A4) : prénom, email, mot de passe. Le contenu est posé sur la feuille blanche de la charte.
export default function Page() {
  return (
    <div className="flex flex-1 flex-col md:p-[clamp(12px,3vw,40px)]">
      <header className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 px-5 py-3 md:mx-auto md:w-full md:max-w-xl md:px-0">
        <span aria-hidden="true" />
        <Link href="/" aria-label="Trokéo, accueil" className="logo lien inline-flex min-h-11 items-center">
          TROKÉO
        </Link>
        <div className="flex justify-end">
          <BoutonTheme />
        </div>
      </header>
      {/* Sur téléphone, la feuille descend jusqu'en bas (maquettes Annonces et Demande) */}
      <main className="feuille mt-2 flex w-full flex-1 flex-col rounded-b-none px-[22px] pt-7 pb-8 md:mx-auto md:mt-4 md:max-w-xl md:flex-none md:rounded-b-feuille md:px-10 md:pt-9 md:pb-10">
        <FormulaireInscription action={sInscrire} />
      </main>
    </div>
  );
}
