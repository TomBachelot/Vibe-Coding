import type { Metadata } from "next";
import { Suspense } from "react";
import EcranCompte from "../../../components/EcranCompte";
import { lireLien } from "../../../lib/activation";
import Activation from "./Activation";
import { activerCompte, renvoyerEmail } from "./actions";

// Le lien contient un jeton : la page n'est jamais indexée, et l'adresse n'est envoyée à aucun autre site
export const metadata: Metadata = {
  title: "Activer mon compte",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Recherche = Promise<Record<string, string | string[] | undefined>>;

// Activation du compte (A5) : page ouverte par le lien de l'email de confirmation
export default function Page({ searchParams }: { searchParams: Recherche }) {
  return (
    <EcranCompte>
      {/* Le jeton est lu dans l'adresse au moment de la visite : le cadre s'affiche tout de suite */}
      <Suspense fallback={<Chargement />}>
        <Lien searchParams={searchParams} />
      </Suspense>
    </EcranCompte>
  );
}

async function Lien({ searchParams }: { searchParams: Recherche }) {
  const tokenHash = lireLien(await searchParams);
  return <Activation tokenHash={tokenHash} activer={activerCompte} renvoyer={renvoyerEmail} />;
}

function Chargement() {
  return (
    <p aria-busy="true" className="text-base text-sur-feuille-doux">
      Chargement…
    </p>
  );
}
