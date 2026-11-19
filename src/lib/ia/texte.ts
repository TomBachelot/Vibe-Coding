// Outils de l'IA maison (19/11) : un texte réduit à sa forme la plus simple pour comparer des mots, sans
// majuscules, sans accents ni ponctuation (« Montage VIDÉO ! » devient « montage video »).
export function normaliser(texte: string): string {
  return texte
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, " ")
    .replace(/[^a-z0-9+#]+/g, " ")
    .trim();
}

// Position du premier passage d'une expression dans un texte normalisé, mots entiers seulement (« art » ne se
// trouve pas dans « partage ») ; -1 si elle n'y est pas
export function chercher(texteNormalise: string, expression: string): number {
  const cible = ` ${normaliser(expression)} `;
  const i = ` ${texteNormalise} `.indexOf(cible);
  return i;
}
