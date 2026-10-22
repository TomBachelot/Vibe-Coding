# Journal du projet Trokéo

Ce journal raconte chaque étape du projet en mots simples : **ce qu'on a fait**,
**pourquoi**, et **comment on a vérifié que ça marche**.
Les étapes sont dans l'ordre, de la plus ancienne à la plus récente.

Petit lexique :
- **Sauvegarde** (un « commit ») : une photo du projet à un instant donné, rangée
  sur GitHub. Chaque sauvegarde a un code, par exemple `3fd77cb`, qui permet
  d'y revenir.
- **Mise en ligne** (un « déploiement ») : Vercel fabrique le site à partir de la
  dernière sauvegarde et le publie sur l'adresse publique.
- **Migration** : un fichier qui décrit une modification de la base de données.

---

## 22 octobre 2026 — Séance 2 : mise en place de l'environnement

### 1. La fiche d'identité
- **Quoi :** un fichier `CLAUDE.md` qui décrit l'appli Trokéo : pour qui, quel
  problème, 3 écrans, les règles d'or, ce que l'IA ne doit jamais faire.
- **Pourquoi :** l'IA le relit à chaque demande. Sans lui, elle part dans tous
  les sens (méthode du cours, séance 1).
- **Vérifié :** le fichier est bien à la racine du projet sur GitHub.
- **Note :** c'est un premier jet, à retravailler.

### 2. Le projet de départ
- **Quoi :** un projet Next.js (l'outil qui fabrique le site), écrit en
  TypeScript, avec une page d'accueil en français et un premier test.
- **Pourquoi :** le cours demande de mettre en ligne une page simple avant de
  soigner le moindre écran.
- **Choix fait en route :** les polices de Google ont été retirées au profit de la
  police de l'appareil, car elles n'étaient pas joignables pendant la
  construction et le design n'est pas une priorité.
- **Vérifié :** le test passe (la page affiche « Trokéo »), la construction et le
  contrôle du code ne signalent aucune erreur.

### 3. La première mise en ligne
- **Quoi :** GitHub relié à Vercel, et la protection Vercel retirée pour que
  l'adresse soit publique : https://vibe-coding-virid-five.vercel.app
- **Problème rencontré :** les premières mises en ligne étaient **bloquées**.
  Sur l'offre gratuite de Vercel, seules les sauvegardes signées par le
  propriétaire du compte GitHub sont publiées, et elles étaient signées avec une
  autre adresse e-mail.
- **Correction :** les sauvegardes sont maintenant signées avec l'adresse GitHub
  de TomBachelot.
- **Vérifié :** l'adresse s'ouvre sans connexion et affiche la page Trokéo.

### 4. La mise à jour automatique
- **Quoi :** test d'une modification : « Bientôt en ligne » est devenu « En ligne ».
- **Pourquoi :** le cours demande qu'une sauvegarde apparaisse en ligne toute
  seule.
- **Vérifié :** la nouvelle phrase est apparue en ligne en une vingtaine de
  secondes, sans aucune action manuelle.

### 5. Les liaisons entre les outils
- **Quoi :** vérification que GitHub, Vercel et Supabase sont reliés dans les
  deux sens. Dans Supabase, le déploiement automatique depuis la branche `main`
  a été activé.
- **Pourquoi :** une seule sauvegarde doit suffire à mettre à jour l'appli ET la
  base de données.
- **Vérifié :** une migration de test, qui ne modifie rien
  (`supabase/migrations/20261022120500_test_liaison_github.sql`), a été
  appliquée toute seule par Supabase. Vercel et Supabase ont chacun renvoyé un
  statut « réussi » à GitHub.

### 6. La sécurité des accès
- **Quoi :** Vercel n'a plus accès qu'au dépôt `vibe-coding`, et plus à tous les
  dépôts GitHub.
- **Pourquoi :** donner à un outil seulement les accès dont il a besoin réduit les
  risques.
- **Vérifié :** la mise en ligne suivante a fonctionné malgré l'accès limité.

### 7. La règle de la base de données
- **Quoi :** ajout d'un interdit dans la fiche : la base ne se modifie jamais
  directement, seulement par des fichiers de migration sauvegardés sur `main`.
- **Pourquoi :** avec le déploiement automatique, un changement fait directement
  risquerait d'être appliqué deux fois.

### 8. La checklist Vercel
- **Quoi :** les suggestions de Vercel ont été traitées (5/5) : domaine payant,
  prévisualisations, statistiques et option payante ont été volontairement
  ignorés.
- **Pourquoi :** l'adresse Vercel suffit pour le cours, on travaille uniquement
  sur `main`, et les statistiques de visite viendront après le palier 1.

### 9. Le nettoyage du projet
- **Quoi :** suppression de 5 images d'exemple du dossier `public/`, livrées avec
  Next.js et jamais utilisées.
- **Pourquoi :** garder un projet propre, où chaque fichier a une raison d'être.
- **Point de retour :** la sauvegarde `3fd77cb`, qui contient encore ces images.
- **Vérifié :** aucune référence à ces images dans le code ; test, construction
  et contrôle du code sans erreur ; page en ligne inchangée.

### 10. Ce journal
- **Quoi :** création de ce fichier.
- **Pourquoi :** pouvoir comprendre et expliquer chaque action du projet, et
  montrer la méthode de travail (30 % de la note).

### 11. Mes règles de travail, permanentes pour Claude Code
- **Quoi :** ajout de deux fichiers dans `.claude/rules/` : `methode.md` (comment
  Claude doit répondre : reformuler, poser les QCM, justifier ses choix) et
  `garde-fous.md` (ne jamais casser ce qui est validé sans alerte et accord).
- **Pourquoi :** Claude Code charge ce dossier au début de chaque session, et
  seulement pour ce projet. Plus besoin de recoller ces règles à chaque fois.
  Les conversations de réflexion, elles, utilisent les instructions du projet
  Trokéo dans claude.ai.
- **Point de retour :** la sauvegarde `61fde94`, sans ces deux fichiers.
- **Vérifié :** test, construction et contrôle du code sans erreur ; page en
  ligne inchangée.

### 12. La fiche d'identité complète
- **Quoi :** `CLAUDE.md` est remplacé par la fiche cadrée en conversation (appli
  complète, 3 IA, critères vérifiables, ordre de construction). Ajout de
  `DECISIONS.md` (chaque choix et son pourquoi) et de `FAILLES.md` (registre des
  failles, au format de la chasse aux failles du cours).
- **Pourquoi :** l'IA relit cette fiche à chaque demande ; plus elle est précise
  et vérifiable, moins elle part dans tous les sens. `DECISIONS.md` prépare
  l'oral, `FAILLES.md` la séance de sécurité.
- **Point de retour :** la sauvegarde `905d288`, avec l'ancienne fiche.
- **Vérifié :** aucun fichier de code touché ; test, construction et contrôle du
  code sans erreur ; page en ligne inchangée.

### 13. Le tri avant de coder
- **Quoi :** la fiche `CLAUDE.md` appelle maintenant `AGENTS.md`, le fichier
  fourni par Next.js 16. La migration de test est volontairement gardée.
- **Pourquoi :** Next.js 16 a beaucoup changé ; `AGENTS.md` oblige l'IA à lire la
  documentation à jour avant de coder, au lieu de se fier à ses souvenirs. La
  migration de test est déjà enregistrée par Supabase : supprimer le fichier
  pourrait faire échouer les prochaines migrations.
- **Point de retour :** la sauvegarde `7cfe14d`, sans cet appel.
- **Vérifié :** test, construction et contrôle du code sans erreur ; la page
  d'accueil en ligne affiche le titre et ses deux phrases.
