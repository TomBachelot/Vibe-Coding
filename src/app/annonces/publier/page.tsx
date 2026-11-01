import type { Metadata } from "next";
import { Suspense } from "react";
import EcranCompte from "../../../components/EcranCompte";
import AccesPublier from "./AccesPublier";

export const metadata: Metadata = { title: "Publier une annonce" };

// Publier une annonce (B2) : même cadre que l'inscription. Réservé aux comptes : le compte est lu au moment de la
// visite (dans un Suspense), et un visiteur est envoyé vers la connexion, qui le ramène ici.
export default function Page() {
  return (
    <EcranCompte>
      <Suspense
        fallback={
          <p role="status" className="text-[15px] text-sur-feuille-doux">
            Chargement du formulaire…
          </p>
        }
      >
        <AccesPublier />
      </Suspense>
    </EcranCompte>
  );
}
