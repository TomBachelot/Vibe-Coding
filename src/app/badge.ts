"use server";

import { refresh } from "next/cache";

// C6 : le badge des notifications vit dans l'en-tête, calculé en même temps que la page. Quand la page vient de
// marquer quelque chose comme vu (une demande, une invitation, un message reçu), on rafraîchit l'affichage pour que
// le badge s'éteigne tout de suite, sans attendre la page suivante. Ne lit ni n'écrit rien dans la base.
// Hors d'une action serveur (rendu de test), rien n'est fait : le badge s'éteindra à la page suivante.
export async function actualiserBadge() {
  try {
    refresh();
  } catch {
    // Pas d'actualisation possible ici
  }
}
