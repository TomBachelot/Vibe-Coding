import type { Metadata } from "next";
import { Suspense } from "react";
import CadreAppli from "../../../components/CadreAppli";
import AccesPublier from "./AccesPublier";

export const metadata: Metadata = { title: "Publier une annonce" };
// L'IA de rédaction peut prendre jusqu'à 20 s : la fonction du serveur a un peu plus
export const maxDuration = 30;

// Publier une annonce (B2, en étapes plein écran depuis le 02/11) : le cadre de l'appli sans bandeau de titre,
// puis le parcours, dont chaque étape porte son propre grand titre. Réservé aux comptes : le compte est lu au
// moment de la visite (dans un Suspense), et un visiteur est envoyé vers la connexion, qui le ramène ici.
export default function Page() {
  return (
    <CadreAppli actif="publier">
      <Suspense
        fallback={
          <p role="status" className="text-[15px] text-sur-feuille-doux">
            Chargement…
          </p>
        }
      >
        <AccesPublier />
      </Suspense>
    </CadreAppli>
  );
}
