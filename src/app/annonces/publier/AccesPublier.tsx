import { redirect } from "next/navigation";
import { lireCompte } from "../../../lib/compte";
import FormulairePublier from "./FormulairePublier";
import { publierAnnonce } from "./actions";

// Sans compte : connexion d'abord, puis retour ici (?suite=). La vraie protection reste la base : seul un compte
// connecté peut écrire une annonce, et toujours à son propre nom (RLS, B1).
export default async function AccesPublier() {
  const compte = await lireCompte();
  if (!compte) redirect(`/connexion?suite=${encodeURIComponent("/annonces/publier")}`);
  return <FormulairePublier action={publierAnnonce} prenom={compte.prenom} />;
}
