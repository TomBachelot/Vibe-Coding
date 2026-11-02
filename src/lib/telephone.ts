// Téléphone facultatif (C1) : un mobile français, 06 ou 07, ou en +33. Les espaces, points, tirets et « (0) »
// sont retirés ; 0033 devient +33. La base applique la même règle (migration *_contacts.sql).
const MOBILE = /^(0[67][0-9]{8}|\+33[67][0-9]{8})$/;
export const MESSAGE_TELEPHONE = "Indique un mobile en 06 ou 07 (10 chiffres), ou en +33.";

export function validerTelephone(brut: unknown): { valeur: string | null; erreur?: string } {
  const saisi = typeof brut === "string" ? brut.trim() : "";
  if (!saisi) return { valeur: null };
  const nettoye = saisi.replace(/\(0\)/g, "").replace(/[\s.\-()]/g, "").replace(/^0033/, "+33");
  return MOBILE.test(nettoye) ? { valeur: nettoye } : { valeur: null, erreur: MESSAGE_TELEPHONE };
}

// Affichage lisible : 06 12 34 56 78, ou +33 6 12 34 56 78
export function afficherTelephone(tel: string): string {
  if (tel.startsWith("+33")) return `+33 ${tel[3]} ${tel.slice(4).replace(/(\d{2})(?=\d)/g, "$1 ")}`;
  return tel.replace(/(\d{2})(?=\d)/g, "$1 ");
}
