# Trokéo — failles trouvées et réparées

Une fiche par faille, trouvée par moi, par un voisin ou pendant la chasse aux failles. Une faille n'est « corrigée » que lorsque l'attaque a été refaite et qu'elle échoue.

## Modèle

### F-00 — titre court
- **Trouvée par / le :** …
- **Ce qui a été fait :** les étapes exactes de l'attaque (compte utilisé, adresse, requête).
- **Ce qui a été vu :** ce qui n'aurait pas dû s'afficher ou se produire.
- **Pourquoi c'est grave :** la règle d'or ou la donnée concernée.
- **Correction :** côté base (RLS, contrainte) de préférence, et pas seulement à l'écran.
- **Test qui la vérifie :** le nom du test automatique ajouté.
- **Attaque refaite :** oui / non, avec le résultat.

## Failles

### F-01 — Inscription ouverte à n'importe quelle adresse
- **Trouvée par / le :** Tom, le 28/10, pendant l'essai d'inscription en ligne (A4).
- **Ce qui a été fait :** inscription sur `/inscription` avec une adresse personnelle, hors de l'école.
- **Ce qui a été vu :** le compte a été créé et l'email de confirmation est arrivé. Rien ne réservait l'appli aux élèves.
- **Pourquoi c'est grave :** l'appli est faite pour les élèves de l'école. N'importe qui aurait pu y entrer, lire les profils et demander les coordonnées des élèves, d'autant plus une fois Brevo branché (A5).
- **Correction :**
  - dans la base : un déclencheur sur `auth.users` refuse toute création de compte, ou tout changement d'adresse, hors `@mail-esd.com`, quel que soit le chemin (appli, requête directe à Supabase, tableau de bord). La règle est écrite une seule fois, dans `public.verifier_adresse_ecole`, une fonction que seul Supabase Auth peut appeler ;
  - à l'écran : le formulaire et l'action serveur refusent l'adresse avec « Utilise ton adresse de l'école, en @mail-esd.com. » ;
  - le compte d'essai hors de l'école, jamais confirmé, a été supprimé.
- **Tests qui la vérifient :** `migration-ecole.test.ts` (adresses refusées, adresses pièges, écriture directe dans la base, changement d'adresse, rôle de Supabase Auth, nettoyage) et `inscription-regles.test.ts` (même règle dans le formulaire).
- **Attaque refaite :** en local, oui : écrire directement un compte `pirate@gmail.com` dans la base échoue. En ligne, non : à refaire avec la requête directe à Supabase, qui doit renvoyer une erreur sans créer de compte.

### F-02 — Dépendances avec des failles connues (Next.js, outils de vérification)
- **Trouvée par / le :** Claude, le 19/11, avec `npm audit` (et un avertissement de Next.js pendant la construction du site).
- **Ce qui a été fait :** `npm audit` sur le dépôt.
- **Ce qui a été vu :** 8 failles de gravité moyenne, aucune haute ni critique :
  - **Next.js 16.4.2, dans le site en ligne :** deux fuites possibles de données entre visiteurs par le cache des fonctions `use cache` (GHSA-mfr8-8qww-v76h, GHSA-vc7v-qv4w-wrv8). Trokéo n'écrit aucune fonction `use cache`, mais le cache des composants est activé ;
  - **typescript-eslint et minimatch, outils de vérification du code seulement (absents du site) :** blocage possible de l'outil par un motif piégé (GHSA-g3hv-75wg-m249).
- **Pourquoi c'est grave :** une fuite par le cache pourrait montrer à une personne une page préparée pour une autre. C'est une protection de base de la confidentialité, même sans exploitation connue ici.
- **Correction :** Next.js et eslint-config-next passent en 16.4.6, version fixée et de même version majeure ; les outils de vérification sont mis à jour par `npm audit fix`, sans changement majeur.
- **Tests qui la vérifient :** `npm audit` donne 0 faille. Les 1 093 tests, le lint, les types et la construction passent. Les 72 captures (18 pages, ordinateur et téléphone, nuit et jour) sont identiques avant et après, au pixel près.
- **Attaque refaite :** sans objet (failles de dépendances). Contrôle refait : `npm audit` donne 0 faille, et la construction ne signale plus de faille Next.js.

### F-03 — Annonces publiées en double (spam)
- **Trouvée par / le :** Tom, le 12/12, en regardant les annonces du campus de Bordeaux après l'essai d'un utilisateur (Mat).
- **Ce qui a été fait :** un compte a publié trois fois la même annonce, « Vibe coding », avec la même description.
- **Ce qui a été vu :** les trois annonces identiques s'affichaient côte à côte dans la liste du campus.
- **Pourquoi c'est grave :** rien n'empêchait un compte d'inonder la liste de son campus avec la même annonce (spam). La seule limite était 10 annonces ouvertes par compte.
- **Correction :**
  - dans la base (migration `20261212120000_annonces_sans_doublon.sql`) : un déclencheur refuse qu'un compte ait deux annonces ouvertes au même titre ou à la même description, en ignorant majuscules, accents et espaces en trop, à la publication, à la modification et à la réouverture, même par requête directe ;
  - à l'écran : « Tu as déjà une annonce ouverte avec ce titre ou cette description : modifie-la plutôt que d'en publier une autre. » (et un message à la réouverture) ;
  - les deux doublons « Vibe coding » de Mat les plus récents sont supprimés par la même migration (ton choix après alerte), la première annonce est gardée.
- **Tests qui la vérifient :** `migration-doublons.test.ts` (titre et description en double refusés même écrits autrement, autre compte autorisé, réouverture et modification d'un doublon refusées, ménage des doublons « Vibe coding ») et `publier-action.test.ts` (message clair).
- **Attaque refaite :** en local, oui : publier deux fois la même annonce avec le compte de test de Sam échoue. En ligne : à refaire en publiant deux fois la même annonce avec un compte, la seconde doit être refusée avec le message ci-dessus.
