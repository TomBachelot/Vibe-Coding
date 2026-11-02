import type { Metadata } from "next";
import Link from "next/link";
import EcranCompte from "../../components/EcranCompte";

export const metadata: Metadata = { title: "Compte supprimé" };

// Après « Supprimer mon compte » (C7) : tout est effacé, la session est fermée
export default function Page() {
  return (
    <EcranCompte>
      <div className="flex flex-col gap-4">
        <h1 className="titre-fiche">Compte supprimé</h1>
        <p className="text-base">Ton profil, tes coordonnées, tes annonces et tes demandes ont été effacés. Merci d’avoir troqué tes talents avec nous.</p>
        <Link href="/" className="btn btn-citron">
          Retour à l’accueil
        </Link>
      </div>
    </EcranCompte>
  );
}
