// Les 3 étapes de « Comment ça marche » : un seul texte pour l'accueil complet (cartes qui se retournent,
// CarteEtape.tsx), la fenêtre de la landing (ModaleEtapes.tsx) et le rappel des pages de compte. « details » :
// le dos des cartes de l'accueil (19/11).
export const ETAPES = [
  {
    numero: "01",
    titre: "Publie",
    texte: "Ce que tu sais faire, ou ce que tu cherches.",
    details: [
      "Choisis « Je propose » ou « Je cherche », puis l’univers : photo, vidéo, code, coloc…",
      "Écris deux ou trois phrases : l’IA peut rédiger le titre et la description pour toi.",
      "Ton annonce paraît sur ton campus, sans aucune coordonnée.",
    ],
  },
  {
    numero: "02",
    titre: "Demande",
    texte: "Demande le contact sur une annonce qui t’intéresse.",
    details: [
      "Écris un petit mot à l’auteur : 500 caractères au plus.",
      "Une seule demande par annonce : pas de relance en boucle.",
      "Il accepte ou refuse, et tu le vois dans « Mes demandes », avec un badge.",
    ],
  },
  {
    numero: "03",
    titre: "Échange",
    texte: "Après accord, chacun voit les coordonnées de l’autre.",
    details: [
      "Demande acceptée : vous voyez vos emails, et vos téléphones si vous les avez donnés.",
      "Avant l’accord, rien n’est montré : la base de données le garantit.",
      "Vous vous organisez entre vous : un talent contre un autre, sans argent.",
    ],
  },
];
