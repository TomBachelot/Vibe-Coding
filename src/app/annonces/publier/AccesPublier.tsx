import { redirect } from "next/navigation";
import { libelleCampus } from "../../../lib/campus";
import { lireCompte } from "../../../lib/compte";
import { lireMonCampus } from "../../../lib/mon-campus";
import { resteIA } from "../../../lib/ia/limites";
import { creerClientServeur } from "../../../lib/supabase/serveur";
import ParcoursPublier from "./ParcoursPublier";
import { publierAnnonce, redigerAvecIA } from "./actions";

// Sans compte : connexion d'abord, puis retour ici (?suite=). La vraie protection reste la base : seul un compte
// connecté peut écrire une annonce, et toujours à son propre nom (RLS, B1).
export default async function AccesPublier() {
  const compte = await lireCompte();
  if (!compte) redirect(`/connexion?suite=${encodeURIComponent("/annonces/publier")}`);
  // Campus (05/11) : l'annonce paraît sur le campus de son auteur ; un compte sans campus le choisit d'abord
  const campus = await lireMonCampus();
  if (campus.statut === "aucun") redirect(`/campus?suite=${encodeURIComponent("/annonces/publier")}`);
  // Lot D : l'IA de rédaction (maison, 19/11) et ce qu'il en reste aujourd'hui pour ce compte
  let reste: number | null = null;
  try {
    reste = await resteIA(await creerClientServeur(), "redaction");
  } catch {
    reste = null;
  }
  return (
    <ParcoursPublier
      action={publierAnnonce}
      prenom={compte.prenom}
      campus={campus.statut === "ok" ? libelleCampus(campus.campus) : undefined}
      ia={{ rediger: redigerAvecIA, reste }}
    />
  );
}
