import type { Metadata } from "next";
import Bientot from "../../components/Bientot";

export const metadata: Metadata = { title: "Annonces" };

// En attendant le morceau B3 (liste des annonces)
export default function Page() {
  return <Bientot titre="Annonces" />;
}
