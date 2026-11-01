import type { Metadata } from "next";
import { Suspense } from "react";
import CadreAppli from "../../../components/CadreAppli";
import AccesPublier from "./AccesPublier";

export const metadata: Metadata = { title: "Publier une annonce" };

// Publier une annonce (B2), dans le cadre de l'appli : bandeau vert pleine largeur, puis le formulaire et son
// aperçu en direct. Réservé aux comptes : le compte est lu au moment de la visite (dans un Suspense), et un
// visiteur est envoyé vers la connexion, qui le ramène ici.
export default function Page() {
  return (
    <CadreAppli
      titre="Publier une annonce"
      sousTitre="Un talent à partager, un coup de main à trouver ? Lance-toi, le campus fait le reste."
      actif="publier"
      decor={[
        { nom: "piece", x: 0.66, y: -0.12, taille: 0.5 },
        { nom: "appareilPhoto", x: 0.36, y: 0.16, taille: 0.2, angle: 0.3 },
        { nom: "bulle", x: 0.9, y: -0.5, taille: 0.18, angle: -0.4 },
      ]}
    >
      <Suspense
        fallback={
          <p role="status" className="text-[15px] text-sur-feuille-doux">
            Chargement du formulaire…
          </p>
        }
      >
        <AccesPublier />
      </Suspense>
    </CadreAppli>
  );
}
