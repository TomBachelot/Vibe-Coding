import type { Metadata } from "next";
import { Suspense } from "react";
import EcranCompte from "../../../components/EcranCompte";
import { lireLienRecuperation } from "../../../lib/motdepasse";
import { demanderLien } from "../../mot-de-passe-oublie/actions";
import NouveauMotDePasse from "./NouveauMotDePasse";
import { changerMotDePasse } from "./actions";

// Le lien contient un jeton : la page n'est jamais indexée, et l'adresse n'est envoyée à aucun autre site
export const metadata: Metadata = {
  title: "Nouveau mot de passe",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Recherche = Promise<Record<string, string | string[] | undefined>>;

// Nouveau mot de passe (A7) : page ouverte par le lien de l'email « mot de passe oublié »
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
  const tokenHash = lireLienRecuperation(await searchParams);
  return <NouveauMotDePasse tokenHash={tokenHash} changer={changerMotDePasse} demander={demanderLien} />;
}

function Chargement() {
  return (
    <p aria-busy="true" className="text-base text-sur-feuille-doux">
      Chargement…
    </p>
  );
}
