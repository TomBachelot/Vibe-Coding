import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import CadreAppli from "../../../../components/CadreAppli";
import { lireSession } from "../../../../lib/session";
import FormulairePublier from "../../publier/FormulairePublier";
import { modifierAnnonce } from "../../publier/actions";
import { lireAnnonce } from "../lire";

export const metadata: Metadata = { title: "Modifier mon annonce" };

type Props = { params: Promise<{ id: string }> };

// B5 : modifier son annonce, avec le formulaire de la publication pré-rempli. Pour un autre compte (Intrus),
// l'annonce est « introuvable » ; la vraie protection reste la RLS (B1).
export default function Page({ params }: Props) {
  return (
    <CadreAppli titre="Modifier mon annonce" sousTitre="Un détail à corriger ? L’aperçu suit chaque frappe." actif="publier">
      <Suspense fallback={<p role="status" className="text-[15px] text-sur-feuille-doux">Chargement de l’annonce…</p>}>
        <Modifier params={params} />
      </Suspense>
    </CadreAppli>
  );
}

async function Modifier({ params }: Props) {
  const { id } = await params;
  const session = await lireSession();
  if (!session) redirect(`/connexion?suite=${encodeURIComponent(`/annonces/${id}/modifier`)}`);
  const lecture = await lireAnnonce(id);
  if (lecture.statut === "erreur") {
    return (
      <p role="alert" className="message-erreur">
        Impossible de charger l’annonce : vérifie ta connexion, puis recharge la page.
      </p>
    );
  }
  if (lecture.statut === "introuvable" || lecture.annonce.auteur !== session.id || lecture.annonce.statut === "masquee") {
    return (
      <div className="flex flex-col gap-4">
        <h2 className="titre-annonce">Annonce introuvable</h2>
        <p className="text-sur-feuille-doux">Elle n’existe pas, ou ce n’est pas la tienne.</p>
        <Link href="/annonces" className="lien-feuille self-start">
          Toutes les annonces
        </Link>
      </div>
    );
  }
  const a = lecture.annonce;
  return (
    <FormulairePublier
      action={modifierAnnonce}
      prenom={session.prenom}
      initial={{ type: a.type, categorie: a.categorie, titre: a.titre, description: a.description, univers: a.univers ?? "" }}
      annonce={a.id}
      bouton="Enregistrer"
      enCoursTexte="Enregistrement…"
      annuler={`/annonces/${a.id}`}
    />
  );
}
