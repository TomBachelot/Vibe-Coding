import type { Metadata } from "next";
import Bientot from "../../components/Bientot";

export const metadata: Metadata = { title: "Mot de passe oublié" };

// En attendant le morceau A7 (mot de passe oublié)
export default function Page() {
  return <Bientot titre="Mot de passe oublié" />;
}
