import type { Metadata } from "next";
import { Suspense } from "react";
import EcranCompte from "../../components/EcranCompte";
import { cheminSuite } from "../../lib/connexion";
import { renvoyerEmail } from "../auth/confirmer/actions";
import FormulaireConnexion from "./FormulaireConnexion";
import { seConnecter } from "./actions";

export const metadata: Metadata = { title: "Connexion" };

type Recherche = Promise<Record<string, string | string[] | undefined>>;

// Connexion (A6) : même cadre que l'inscription. ?suite=/chemin ramène à la page d'origine après la connexion.
export default function Page({ searchParams }: { searchParams: Recherche }) {
  return (
    <EcranCompte>
      {/* La page d'origine est lue dans l'adresse au moment de la visite : le cadre s'affiche tout de suite */}
      <Suspense fallback={<FormulaireConnexion action={seConnecter} renvoyer={renvoyerEmail} suite="/" />}>
        <Formulaire searchParams={searchParams} />
      </Suspense>
    </EcranCompte>
  );
}

async function Formulaire({ searchParams }: { searchParams: Recherche }) {
  const suite = cheminSuite((await searchParams).suite);
  return <FormulaireConnexion action={seConnecter} renvoyer={renvoyerEmail} suite={suite} />;
}
