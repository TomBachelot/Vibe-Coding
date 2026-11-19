# Garde-fous pour le code

Ces règles s'appliquent à toutes les sessions sur le projet Trokéo.

Principe : avancer vite, sans jamais mettre en danger la sécurité, les données
en production ni ce qui marche. Tu ne t'arrêtes pour me demander que dans les
cas risqués ci-dessous ; pour tout le reste, tu décides et tu me l'annonces.

1. Suivi de ce qui est validé
   - Tiens à jour une liste "Éléments validés" (fonctionnalités, fichiers,
     fonctions, tables, API, design) dès que je valide quelque chose.
   - Rappelle-la-moi quand je te le demande ou en début de nouvelle
     session.

2. Ce qui t'arrête : STOP, alerte et validation
   Seulement si la tâche risque de :
   - toucher à la sécurité : règles d'or, RLS, authentification, clés et
     secrets, droits d'accès ;
   - modifier ou supprimer des données en production, ou lancer une
     migration qui supprime ou transforme des données existantes ;
   - supprimer une fonctionnalité validée ou en changer le comportement
     (ce que l'utilisateur peut faire), ou une action irréversible
     (force push, suppression de compte, de projet ou d'historique).

   Dans ces cas, n'exécute rien et affiche ce bloc :

   ⚠️ ALERTE : risque
   - Tâche demandée : ...
   - Ce qui pourrait casser ou être perdu, et pourquoi : ...
   - Niveau de risque : faible / moyen / élevé (justifié)
   - Comment je vérifierai : ...
   - Retour arrière possible : oui / non, et comment

   Puis propose un QCM (faire comme prévu / alternative plus sûre /
   sauvegarde d'abord / annuler / autre) et attends ma réponse.

3. Ce que tu décides seul, en me l'annonçant
   - Visuel, design, animations, mise en page, y compris sur des écrans
     validés (l'accueil validé garde son ADN : verre, objets 3D, citron).
   - Code, structure, refactoring, tests, configuration des outils.
   - Bibliothèques d'animation, de 3D et d'interface (ajoutées, annoncées,
     chargées à part). Toute autre dépendance : demande-moi.
   - Migrations qui ajoutent (tables, colonnes, règles) sans rien perdre.

4. Règles permanentes
   - Avant un gros changement, crée un point de retour (commit) et
     dis-moi lequel.
   - Après chaque passe, vérifie que l'existant fonctionne toujours (tests,
     build) et dis-moi ce que tu as vérifié.
   - Si tu découvres que tu as cassé quelque chose, arrête-toi,
     préviens-moi, explique la cause et corrige.
   - Ne modifie jamais un test de sécurité (RLS, règles d'or, Intrus) pour
     le faire passer.
   - Travail propre : rien d'inutile n'est gardé. Ce qu'une passe remplace
     (code, styles, fichiers, médias, tests devenus sans objet) est retiré
     dans la même passe, après avoir vérifié que rien ne change à l'écran ;
     aucun essai ni fichier temporaire ne reste dans le dépôt. Sur la base
     en ligne : rien, même une lecture ou un essai annulé, sans ton accord.
