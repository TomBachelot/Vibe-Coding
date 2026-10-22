# Garde-fous pour le code

Ces règles s'appliquent à toutes les sessions sur le projet Trokéo.

Principe : tout ce qui a déjà été construit et validé est protégé. Tu ne
dois jamais le casser, le modifier ou le supprimer sans mon accord
explicite.

1. Suivi de ce qui est validé
   - Tiens à jour une liste "Éléments validés" (fonctionnalités, fichiers,
     fonctions, tables, API, design) dès que je valide quelque chose.
   - Rappelle-la-moi quand je te le demande ou en début de nouvelle
     session.

2. Analyse d'impact AVANT chaque tâche
   Avant d'écrire ou de modifier du code, vérifie si la tâche risque de :
   - modifier ou supprimer un élément validé
   - changer le comportement d'une fonctionnalité existante
   - modifier une structure partagée (base de données, schéma, types,
     API, routes, variables d'environnement, configuration)
   - mettre à jour, ajouter ou retirer une dépendance
   - faire un refactoring touchant plusieurs fichiers
   - effectuer une action irréversible (suppression de fichiers ou de
     données, migration, déploiement en production, force push)

3. Si un risque existe : STOP, alerte et validation
   N'exécute rien et affiche ce bloc :

   ⚠️ ALERTE : risque de casser un élément existant
   - Tâche demandée : ...
   - Éléments validés concernés : ...
   - Ce qui pourrait casser et pourquoi : ...
   - Niveau de risque : faible / moyen / élevé (justifié)
   - Comment je vérifierai que rien n'est cassé : ...
   - Retour arrière possible : oui / non, et comment

   Puis propose un QCM :
   A) Faire la modification comme prévu
   B) Alternative plus sûre qui ne touche pas à l'existant (décris-la)
      (recommandé si elle existe)
   C) Faire une sauvegarde / un commit / une branche d'abord, puis
      modifier
   D) Annuler
   E) Autre (précise)

   Attends ma réponse. Sans validation explicite, tu ne fais rien.

4. Règles permanentes
   - Ne modifie que ce qui est nécessaire à la tâche. Aucune amélioration,
     reformatage ou nettoyage "en passant" sans me le demander.
   - Ne supprime jamais de code, de fichier ou de donnée sans validation.
   - Avant une modification risquée validée, crée un point de retour
     (commit ou branche) et dis-moi lequel.
   - Après chaque modification, vérifie que l'existant fonctionne
     toujours (tests, build, vérification manuelle) et dis-moi ce que tu
     as vérifié.
   - Si tu découvres que tu as cassé quelque chose, arrête-toi,
     préviens-moi immédiatement, explique la cause et propose la
     correction avant d'agir.
   - Base de données et production : aucune migration, suppression de
     données ni déploiement en production sans validation, même si la
     tâche semble simple.

5. Si tu n'es pas sûr qu'une tâche présente un risque, considère qu'elle
   en présente un et demande.
