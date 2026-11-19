import type { Campus } from "./campus";

// Photos des cartes de campus (19/11) : photos libres de Wikimedia Commons, recadrées et allégées (public/campus/),
// sans données de position. Le photographe est crédité sur la carte ; licence et lien d'origine dans les mentions légales.
export const PHOTOS_CAMPUS: Record<Campus, { lieu: string; auteur: string; licence: string; source: string }> = {
  paris: { lieu: "Tour Eiffel", auteur: "Carlos Delgado", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Pont_des_Invalides_et_Tour_Eiffel_-_01.jpg" },
  lyon: { lieu: "Fourvière", auteur: "Chabe01", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Basilique_Notre-Dame_Fourvi%C3%A8re_vue_depuis_Pont_Feuill%C3%A9e_Lyon_1.jpg" },
  bordeaux: { lieu: "Place de la Bourse", auteur: "Patrick Despoix", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:139_-_Place_de_la_Bourse_et_le_miroir_d%27eau_-_Bordeaux.jpg" },
  toulouse: { lieu: "Capitole", auteur: "Benh Lieu Song", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Toulouse_Capitole_Night_Wikimedia_Commons.jpg" },
  nantes: { lieu: "Tour LU", auteur: "François de Dijon", licence: "CC BY-SA 4.0", source: "https://commons.wikimedia.org/wiki/File:Nantes_-_Tour_LU_-_01.jpg" },
  lille: { lieu: "Vieille Bourse", auteur: "Frédéric Kuhlmann", licence: "CC BY-SA 3.0", source: "https://commons.wikimedia.org/wiki/File:Vieille_Bourse_de_Lille_-_France.jpg" },
};
