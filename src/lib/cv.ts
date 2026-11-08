// Dépôt du CV (D2) : un PDF de 4 Mo au plus. Vérifié à l'écran avant l'envoi, puis sur le serveur, qui lit aussi
// le début du fichier : un autre fichier renommé en .pdf est refusé. Le CV n'est jamais enregistré.
export const CV_TAILLE_MAX = 4 * 1024 * 1024;

export const MESSAGES_CV = {
  absent: "Choisis ton CV au format PDF.",
  trop: "Ton CV dépasse 4 Mo : enregistre-le en PDF plus léger, ou ajoute tes compétences à la main.",
  format: "Ton CV doit être un fichier PDF.",
} as const;

// Messages de l'analyse par l'IA (D3) : chaque échec propose la saisie à la main, qui reste toujours possible
export const LIMITE_CV = 5;
export const MESSAGES_CV_IA = {
  connexion: "Ta session a expiré : reconnecte-toi pour utiliser l’IA.",
  indisponible: "L’analyse du CV par l’IA n’est pas encore disponible : ajoute tes compétences à la main.",
  limite: `Tu as utilisé tes ${LIMITE_CV} analyses de CV aujourd’hui : reviens demain, ou ajoute tes compétences à la main.`,
  delai: "L’IA a mis plus de 20 secondes à répondre : ajoute tes compétences à la main, ou réessaie plus tard.",
  panne: "L’IA ne peut pas lire ton CV pour le moment : ajoute tes compétences à la main.",
  vide: "L’IA n’a trouvé aucune compétence dans ce document : ajoute-les à la main.",
  reseau: "Connexion impossible pour le moment : vérifie ta connexion, puis réessaie.",
} as const;

export function erreurFichierCv(fichier: { size: number; type: string; name: string } | null | undefined): string | undefined {
  if (!fichier || fichier.size === 0) return MESSAGES_CV.absent;
  if (fichier.size > CV_TAILLE_MAX) return MESSAGES_CV.trop;
  const pdf = fichier.type === "application/pdf" || (!fichier.type && fichier.name.toLowerCase().endsWith(".pdf"));
  if (!pdf) return MESSAGES_CV.format;
}

// Un vrai PDF commence par « %PDF- » (la norme tolère quelques octets avant : on regarde le premier kilo-octet)
export function estUnPdf(octets: Uint8Array): boolean {
  const signature = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  const fin = Math.min(octets.length, 1024) - signature.length;
  for (let i = 0; i <= fin; i++) if (signature.every((octet, j) => octets[i + j] === octet)) return true;
  return false;
}
