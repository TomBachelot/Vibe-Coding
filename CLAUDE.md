# Trokéo — fiche d'identité du projet

## Ce qu'on construit
- **Pour qui :** tous les étudiants du campus.
- **Problème :** chaque étudiant propose ce qu'il sait faire (photo, vidéo, dev…) et trouve quelqu'un pour ce dont il a besoin. Un seul compte : la même personne propose et cherche.
- **3 écrans :** la liste des annonces · la demande de contact · mon profil.
- **Stack :** Next.js · GitHub · Vercel · Supabase.

## Les 3 règles d'or (toujours vraies, protégées dans la base)
1. Mes coordonnées ne sont visibles qu'après mon accord.
2. Je ne peux modifier que mes propres annonces.
3. Une conversation n'est lisible que par ses deux participants.

## Ce que tu ne fais jamais
- Pas de bonus (messagerie, suggestions) tant que le palier 1 ne tourne pas en ligne.
- Pas de travail de design tant que la fonctionnalité ne marche pas.
- Jamais de clé d'API ou de secret dans le code : tout passe par les variables Vercel.
- Jamais de modification directe de la base Supabase : chaque changement est un fichier dans `supabase/migrations/`, sauvegardé sur `main`, que Supabase applique tout seul.
