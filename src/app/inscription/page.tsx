import type { Metadata } from "next";
import Bientot from "../../components/Bientot";

export const metadata: Metadata = { title: "Inscription" };

// En attendant le morceau A4 (inscription)
export default function Page() {
  return <Bientot titre="Inscription" />;
}
