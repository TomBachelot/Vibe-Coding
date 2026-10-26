import type { Metadata } from "next";
import Bientot from "../../components/Bientot";

export const metadata: Metadata = { title: "Confidentialité" };

// En attendant le morceau D6 (confidentialité)
export default function Page() {
  return <Bientot titre="Confidentialité" />;
}
