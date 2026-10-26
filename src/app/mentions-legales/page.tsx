import type { Metadata } from "next";
import Bientot from "../../components/Bientot";

export const metadata: Metadata = { title: "Mentions légales" };

// En attendant le morceau D6 (mentions légales)
export default function Page() {
  return <Bientot titre="Mentions légales" />;
}
