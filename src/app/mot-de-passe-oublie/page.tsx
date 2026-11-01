import type { Metadata } from "next";
import EcranCompte from "../../components/EcranCompte";
import DemandeLien from "./DemandeLien";
import { demanderLien } from "./actions";

export const metadata: Metadata = { title: "Mot de passe oublié" };

// Mot de passe oublié (A7) : même cadre que la connexion. Le lien de l'email ouvre /auth/nouveau-mot-de-passe.
export default function Page() {
  return (
    <EcranCompte>
      <DemandeLien demander={demanderLien} />
    </EcranCompte>
  );
}
