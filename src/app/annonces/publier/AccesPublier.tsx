import { redirect } from "next/navigation";
import { libelleCampus } from "../../../lib/campus";
import { lireCompte } from "../../../lib/compte";
import { lireMonCampus } from "../../../lib/mon-campus";
import ParcoursPublier from "./ParcoursPublier";
import { publierAnnonce } from "./actions";

// Sans compte : connexion d'abord, puis retour ici (?suite=). La vraie protection reste la base : seul un compte
// connecté peut écrire une annonce, et toujours à son propre nom (RLS, B1).
export default async function AccesPublier() {
  const compte = await lireCompte();
  if (!compte) redirect(`/connexion?suite=${encodeURIComponent("/annonces/publier")}`);
  // Campus (05/11) : l'annonce paraît sur le campus de son auteur ; un compte sans campus le choisit d'abord
  const campus = await lireMonCampus();
  if (campus.statut === "aucun") redirect(`/campus?suite=${encodeURIComponent("/annonces/publier")}`);
  return <ParcoursPublier action={publierAnnonce} prenom={compte.prenom} campus={campus.statut === "ok" ? libelleCampus(campus.campus) : undefined} />;
}
