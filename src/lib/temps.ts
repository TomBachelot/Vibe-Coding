// Durée écoulée depuis une date, en mots courts (cartes d'annonce, demandes)
const date = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" });

export function ilYa(quand: Date, maintenant = new Date()): string {
  const s = Math.max(0, (maintenant.getTime() - quand.getTime()) / 1000);
  if (s < 60) return "à l’instant";
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`;
  const jours = Math.floor(s / 86400);
  if (jours === 1) return "hier";
  if (jours < 7) return `il y a ${jours} j`;
  // « le 1er décembre », comme on l'écrit en français
  return `le ${date.format(quand).replace(/^1 /, "1er ")}`;
}
