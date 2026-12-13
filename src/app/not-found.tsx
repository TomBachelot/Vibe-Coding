import type { Metadata } from "next";
import Link from "next/link";
import CadreAppli from "../components/CadreAppli";
import ObjetUnivers from "../components/ObjetUnivers";

export const metadata: Metadata = { title: "Page introuvable", robots: { index: false } };

// Adresse inconnue (ou notFound()) : la page reste dans le cadre de l'appli, avec un chemin de retour.
export default function PageIntrouvable() {
  return (
    <CadreAppli>
      <div className="fiche-vide">
        <ObjetUnivers univers="autre" taille="140px" className="etat-vide-piece" />
        <div className="flex flex-col gap-4">
          <h1 className="titre-annonce">Page introuvable</h1>
          <p className="text-sur-feuille-doux">Cette adresse ne mène nulle part : elle a peut-être changé, ou le contenu a été supprimé.</p>
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <Link href="/annonces" className="lien-feuille">
              Voir les annonces
            </Link>
            <Link href="/" className="lien-feuille">
              Revenir à l’accueil
            </Link>
          </div>
        </div>
      </div>
    </CadreAppli>
  );
}
