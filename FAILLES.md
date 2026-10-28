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
