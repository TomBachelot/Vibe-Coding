# Journal du projet Trokéo

Ce journal raconte chaque étape qui fait avancer l'appli, rangée par séance du
cours, en mots simples : **ce qu'on a fait**, **pourquoi**, et **comment on a
vérifié que ça marche**.

Petit lexique :
- **Sauvegarde** (un « commit ») : une photo du projet à un instant donné, rangée
  sur GitHub. Chaque sauvegarde a un code, par exemple `905d288`, qui permet
  d'y revenir.
- **Mise en ligne** (un « déploiement ») : Vercel fabrique le site à partir de la
  dernière sauvegarde et le publie sur l'adresse publique.
- **Migration** : un fichier qui décrit une modification de la base de données.

---

## Séance 1 — L'appli en ligne

### 1. La fiche d'identité
- **Quoi :** un fichier `CLAUDE.md` qui décrit l'appli Trokéo : pour qui, quel
  problème, 3 écrans, les règles d'or, ce que l'IA ne doit jamais faire.
- **Pourquoi :** l'IA le relit à chaque demande. Sans lui, elle part dans tous
  les sens (méthode du cours, séance 1).
- **Vérifié :** le fichier est bien à la racine du projet sur GitHub.
- **Note :** c'est un premier jet, complété à la séance 2 (étape 9).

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

---

## Séance 2 — Le cadrage avant de coder

### 8. Mes règles de travail pour Claude Code
- **Quoi :** deux fichiers dans `.claude/rules/` : `methode.md` (comment Claude
  doit répondre : reformuler, poser les QCM, justifier ses choix) et
  `garde-fous.md` (ne jamais casser ce qui est validé sans alerte et accord).
- **Pourquoi :** le cours demande de garder la main sur l'IA. Claude Code charge
  ce dossier au début de chaque session, pour ce projet seulement.
- **Vérifié :** test, construction et contrôle du code sans erreur ; page en
  ligne inchangée.

### 9. La fiche d'identité complète
- **Quoi :** `CLAUDE.md` est remplacé par la fiche cadrée en conversation : appli
  complète, 3 paliers, 3 IA, critères vérifiables, ordre de construction. Elle
  fait aussi lire `AGENTS.md`, les règles de Next.js 16. Ajout de
  `DECISIONS.md` (chaque choix et son pourquoi) et de `FAILLES.md` (registre des
  failles, au format de la chasse aux failles du cours).
- **Pourquoi :** plus la fiche est précise et vérifiable, moins l'IA part dans
  tous les sens. Next.js 16 a beaucoup changé : `AGENTS.md` oblige l'IA à lire la
  documentation à jour. `DECISIONS.md` prépare l'oral, `FAILLES.md` la séance
  de sécurité.
- **Point de retour :** la sauvegarde `905d288`, avec l'ancienne fiche.
- **Vérifié :** aucun fichier de code touché ; test, construction et contrôle du
  code sans erreur ; page en ligne inchangée.

### 10. La charte et le nouvel accueil (A1)
- **Quoi :** un seul fichier de styles, `src/app/globals.css`, qui contient la
  charte : couleurs, polices, boutons et focus clavier. Le nouvel accueil, en
  thème sombre, reprend les maquettes ordinateur et téléphone, sans 3D. Ses
  boutons mènent à des pages « Bientôt » (inscription, connexion, annonces,
  mentions légales, confidentialité), qui garderont leur adresse une fois
  construites.
- **Pourquoi :** une charte unique garantit que tous les écrans se ressemblent ;
  un test refuse toute couleur écrite ailleurs. Les polices de la charte
  reviennent (retirées à la séance 1, car injoignables), mais hébergées avec le
  site : le navigateur des visiteurs n'appelle jamais Google (RGPD).
- **Problème rencontré :** sur téléphone, « Troque tes talents. » tombait sur la
  partie claire du dégradé (contraste 2,6:1, trop faible). Correction : la
  lumière est centrée sur le mot géant, et l'accroche reste sur le vert foncé
  (5,5:1).
- **Point de retour :** la sauvegarde `4f3ba4c`, avec l'ancien accueil.
- **Vérifié :** 25 tests automatiques, dont celui de l'ancien accueil, inchangé ;
  contrôle du code et construction sans erreur ; captures à 375, 390 et
  1 440 px ; aucun défilement horizontal à 320 px ; parcours complet au clavier ;
  tous les textes mesurés au-dessus de 4,5:1 ; aucune requête vers Google ;
  mise en ligne réussie sur Vercel (sauvegarde `7cdddc2`).
- **Retouche après relecture :** la carte verte occupe maintenant tout l'écran
  (bord à bord sur téléphone, fine marge sur ordinateur) et le pied de page est
  rangé dans la carte, centré sur téléphone. Sur les pages « Bientôt », la
  feuille blanche descend jusqu'en bas. La charte (`design/CHARTE.md`) note ce
  changement. Vérifié : 27 tests, carte à 100 % de l'écran à 375 et 390 px,
  aucun fond visible autour, tous les textes au-dessus de 5,4:1.
- **Deuxième retouche, sur téléphone :** sous les boutons, tout était collé et
  se ressemblait. Le premier écran ne garde que l'essentiel : les boutons, le
  lien « J'ai déjà un compte » souligné et une pastille avec le cadenas. En
  faisant défiler, on trouve « Comment ça marche », avec une phrase par étape,
  puis le pied de page. Vérifié : 28 tests ; le premier écran s'arrête bien
  à la pastille (iPhone SE compris) ; textes au-dessus de 5,4:1 ; ordinateur
  identique au pixel près à la version validée.
- **Troisième retouche :**
  - **Mention retirée :** « Coordonnées cachées jusqu'à ton accord » disparaît de l'accueil, sur téléphone et sur ordinateur. Elle n'est pas obligatoire et l'étape 03 dit la même chose.
  - **Accent du É réparé :** il n'était rempli qu'à moitié. Le mot a des lignes très serrées, et le remplissage brillant s'arrêtait en haut du mot, sous le haut de l'accent. La zone de remplissage monte maintenant un peu plus haut, sans déplacer le mot.
  - **Vérifié :** 29 tests passent. Sur ordinateur, seuls l'accent, le brillant voisin et la ligne retirée changent ; les 3 étapes restent en bas à droite.
- **Validé :** accueil accepté en ligne, sur téléphone et sur ordinateur (sauvegarde `3e5931f`). C'est le nouvel élément validé n° 1 de la fiche.
