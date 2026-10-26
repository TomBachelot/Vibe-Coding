import type { Metadata } from "next";
import Bientot from "../../components/Bientot";

export const metadata: Metadata = { title: "Connexion" };

// En attendant le morceau A6 (connexion)
export default function Page() {
  return <Bientot titre="Connexion" />;
}
