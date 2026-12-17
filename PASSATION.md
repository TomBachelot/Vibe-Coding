# Passation — Trokéo (état au 13/12/2026)

Fichier à lire en premier dans une nouvelle conversation, avec `CLAUDE.md` (fiche du projet, règles d'or, éléments validés), `.claude/rules/methode.md` et `.claude/rules/garde-fous.md` (méthode et garde-fous, obligatoires), `AGENTS.md` (Next.js 16), puis `JOURNAL.md` (75 entrées), `DECISIONS.md` et `FAILLES.md`.

---

## 1. L'objectif

- **Trokéo** : l'appli d'entraide des étudiants de l'ESP (6 campus). Chacun publie un « Talent » (ce qu'il sait faire) ou un « Besoin » (ce qu'il cherche), demande le contact, et les coordonnées ne s'échangent qu'après accord.
- Objectif final : une appli finie, ouverte aux étudiants après le module. Démo de 3 min décrite dans `CLAUDE.md`.
- Le propriétaire (Tom) ne code pas : Claude écrit, teste, sauvegarde sur `main` et met en ligne. Tout en français.
- Adresse : https://vibe-coding-virid-five.vercel.app (projet Vercel `prj_T7HBwjZg6PoRMJfd5vgL9BOH4lPX`, équipe `tom-s-team7`). Supabase applique les migrations automatiquement depuis `main`.

## 2. Où on en est

### Lots de construction (`CLAUDE.md`, « Ordre de construction »)
- **Faits et en ligne :** lots A à D, puis, dans la passe finale du 13/12 : lot E (audit de sécurité, `FAILLES.md` F-04 à F-09), lot F (messagerie en temps réel, signalement, modération), lot G (suggestions de personnes par l'IA maison, invitations, photos d'annonce), lot H (avis, profil public, pages d'erreur, check-up de toutes les pages restantes), lot I (étiquette « Exemple » partout, clés vérifiées dans tout l'historique). Détail dans `JOURNAL.md`, entrées 70 à 75.
- **Reste du lot I, avec l'accord de Tom :** ouvrir les deux comptes de démo en production (Tom les crée lui-même, ou donne son accord), puis rejouer la démo 3 fois en ligne (script ci-dessous). I2 (17/12, accord de Tom) : historique relu (aucune clé, aucun secret, aucun fichier .env) ; l'adresse personnelle de Tom, auteur des 2 premiers commits, est remplacée par son adresse anonyme GitHub (historique réécrit, contenu identique, envoi forcé sur `main`). Dépôt rendu public par Tom le 17/12 (vérifié : visible sans compte). Demande au support GitHub envoyée par Tom pour effacer les 2 anciens commits, encore joignables par leur identifiant exact tant que le support n'a pas fait le ménage.
- **Lot J (après le module) :** rien de fait, seulement la liste au § 7.
- **Tout attend la validation de Tom en une fois** (checklist de fin de passe, dans la conversation du 13/12).
- **Checklist vérifiée en ligne le 17/12 avec les comptes de démo** (JOURNAL, entrée 78) : `<script>`, emojis et accents, doublon refusé, faux .jpg et image de 3 Mo refusés, GPS retiré de la photo, CV de 3 Mo analysé, téléphone `12345` refusé et `+33` accepté. Tout ce qui a été créé a été retiré.
- **Reste pour Tom, impossible ou interdit côté Claude :**
  - Safari sur iPhone (pas de WebKit ici), partage de connexion du téléphone ;
  - laisser un avis à la main (aucun avis par script) ;
  - signalement par 3 comptes différents et « Supprimer mon compte » en ligne (il faudrait d'autres comptes réels, non autorisés) : prouvés dans la base de test.

### Script de la démo (3 min, `CLAUDE.md`)
1. Sam (compte 1, téléphone) : Mon profil → Compétences → « Analyser mon CV » (un PDF avec « photographie ») → Valider.
2. Léa (compte 2, ordinateur) : Publier → « Rédiger avec l'IA » : « je cherche un photographe pour le gala de mon asso » → vérifier le formulaire pré-rempli (Besoin, Photo) → Publier.
3. Léa, sur sa fiche : « Voir les personnes suggérées » → Sam apparaît avec sa raison → « Inviter ».
4. Sam : badge → Mes demandes → Invitations → ouvrir l'annonce → « Demander le contact » (message) → Léa est prévenue.
5. Léa : badge → Mes demandes → Reçues → Accepter → coordonnées visibles des deux côtés.
6. Conversation : un message de chaque côté, il arrive sans recharger.
7. Avis : chacun laisse une note ; elle apparaît sur le profil public de l'autre.
- Comptes de démo ouverts le 13/12 (accord de Tom) : Sam (`trokeo-demo-sam@mail-esp.com`) et Léa (`trokeo-demo-lea@mail-esp.com`), campus de Bordeaux, activés par la migration `20261217120000_comptes_demo.sql` (sans le lien de l'email, choix de Tom). Mots de passe dans un fichier du dossier temporaire de la session du 13/12 (à recopier par Tom dans son gestionnaire de mots de passe), jamais écrits dans le dépôt. Gardés après les répétitions (choix de Tom), non marqués « exemple ».
- Démo répétée 3 fois en ligne le 13/12 (voir JOURNAL, entrée 77), sans l'étape de l'avis : « aucun avis n'est jamais créé par un script ». En direct, l'avis se laisse à la main.
- Avant la démo en direct : partage de connexion du téléphone testé, code gelé la veille. Les analyses de CV de Sam sont limitées à 5 par jour.

### À faire confirmer par Tom sur son iPhone (Safari indisponible côté Claude)
1. Menu du téléphone (plein écran) : s'ouvre devant tout, sans anneau jaune ni croix invisible, en haut de page et après défilement (bouton flottant).
2. Bouton flottant du menu visible après défilement (il était caché dans Safari, corrigé le 12/12).
3. Univers de l'accueil (téléphone, jour) : plus de carré gris autour des objets 3D.
4. Conversation : les bulles s'empilent et le clavier ne cache pas le champ.

## 3. Les changements des dernières passes (26/11 → 13/12)

Détail complet dans `JOURNAL.md`, entrées 48 à 69.

- **Accueil `/accueil`** (`src/app/accueil/page.tsx`, `src/components/accueil/*`) :
  - plein écran une partie par écran, diapos à la molette sur ordinateur (`Diapos.tsx`), défilement normal sur téléphone (l'aimantation a été retirée) ;
  - démo vidéo inclinée, étapes « Comment ça marche ? » en cartes qui se retournent au survol sur ordinateur, au toucher sur téléphone (`CarteEtape.tsx`) ;
  - univers en 7 cartes de même taille, en carrousel automatique sur téléphone (`CarrouselUnivers.tsx`, 4 s, sans contrôle) ; mini-interfaces IA et protections (`Scenes.tsx`, plus de pastille « Bientôt ») ;
  - moins de texte sur téléphone (étiquettes des coins, long texte du premier écran, phrases des mini-interfaces, descriptions des annonces masquées) ;
  - **deux versions** : visiteur (accueil complet) ; compte connecté (`AccueilCompte` : bonjour + titre, dernières annonces du campus, FAQ, pied de page).
- **Menu du téléphone** (`MenuMobile.tsx`, `MenuTelephone.tsx`, `FermetureMenus.tsx`, `MenuSuiveur.tsx`) :
  - plein écran façon Apple, posé dans `<body>` par un portail React ;
  - bouton flottant aussi dans `<body>` ;
  - focus sur la fenêtre, jamais d'anneau dans le menu (choix de Tom) ;
  - Échap ferme et rend le focus au bouton visible ; sans JavaScript, le petit panneau d'origine sert de secours.
- **Annonces** (`src/app/annonces/ListeAnnonces.tsx`, `DeuxVolets.tsx`) :
  - ordinateur en trois colonnes sans défilement de la page : volet campus et filtres, liste qui défile seule, aperçu ;
  - type dans un contrôle segmenté « Tout | Talents | Besoins », univers avec leur objet 3D ;
  - titres de rubrique rouges le jour, jaunes la nuit ; plus aucun point de couleur décoratif ;
  - aperçu avec un seul bouton « Demander le contact » ;
  - téléphone en grille de deux colonnes ;
  - visiteur : six cartes de campus sur toute la largeur, « Campus de X · Changer → ».
- **Fiche d'une annonce** (`src/app/annonces/[id]/FicheAnnonce.tsx`) : éditoriale (petit objet 3D + « Talent · Photo », grand titre, qui et quand, description), encart de l'auteur avec la demande de contact (fixe à droite sur ordinateur) ; retour « ← Annonces de <campus> » vers le campus de l'annonce.
- **Objets 3D des univers** (`src/components/ObjetUnivers.tsx`, `public/univers/*.webp` nacrés, `public/univers/jour/*.webp` rouges) :
  - nacrés la nuit, rouges le jour (contraste d'au moins 3:1) ;
  - sur une carte remplie de sa couleur, l'objet le plus lisible ;
  - plus d'ombre portée CSS (carré dans Safari).
- **Wording** (`src/lib/annonces.ts`, `TYPES_ANNONCE`) : « Talent / Besoin » (pluriel dans les filtres, `aide` pour Publier) ; identifiants `propose` / `cherche` inchangés dans la base.
- **Anti-doublon** (migration `supabase/migrations/20261212120000_annonces_sans_doublon.sql`, faille F-03) :
  - un déclencheur refuse deux annonces ouvertes d'un même compte au même titre ou à la même description (fonction `texte_comparable`), à la publication, à la modification et à la réouverture ;
  - la migration a supprimé les 2 doublons « Vibe coding » de Mat (accord de Tom après alerte) ;
  - messages : `src/app/annonces/publier/actions.ts` (`MESSAGE_DOUBLON`), `src/app/annonces/[id]/actions.ts` et `FicheAnnonce.tsx` (`doublon`).
- **Cadre de l'appli** (`CadreAppli.tsx`, charte) : feuille sans coins arrondis ni ligne de nuit, bandeau plus court, bouton « Revenir en haut » (`BoutonHaut.tsx`), aucun effet au survol sous 768 px (partout).
- **Charte** `src/app/globals.css` : ~8 900 lignes, blocs datés ajoutés à la fin. L'empreinte des règles d'avant B2 (`__tests__/charte-publier.test.ts`, `EMPREINTE_AVANT_B2`) a été recalculée le 12/12 (seul changement : la condition de 768 px des survols).

## 4. Les fichiers les plus touchés récemment

- `src/app/accueil/page.tsx` (`Contenu`, `AccueilVisiteur`, `AccueilCompte`, `PiedAccueil`)
- `src/components/accueil/` : `CarrouselUnivers.tsx`, `CarteEtape.tsx`, `Diapos.tsx`, `Scenes.tsx`, `EffetsCampus.tsx`, `EffetsHeros.tsx`, `Mouvements.tsx`
- `src/components/` : `MenuTelephone.tsx`, `MenuMobile.tsx`, `FermetureMenus.tsx`, `ObjetUnivers.tsx`, `BoutonHaut.tsx`, `MenuSuiveur.tsx`, `CadreAppli.tsx`
- `src/app/annonces/` : `ListeAnnonces.tsx`, `DeuxVolets.tsx`, `[id]/FicheAnnonce.tsx`, `[id]/actions.ts`, `publier/actions.ts`
- `src/lib/annonces.ts`, `src/lib/publier.ts`, `src/components/etapes.ts`, `src/components/CarteUnivers.tsx`
- `src/app/globals.css`
- `supabase/migrations/20261212120000_annonces_sans_doublon.sql`
- Tests : `__tests__/menu-telephone.test.tsx`, `migration-doublons.test.ts`, `objet-univers.test.tsx`, `accueil-complet.test.tsx`, `accueil.test.tsx`, `fiche-annonce.test.tsx`, `deux-volets.test.tsx`, `carte-etape.test.tsx`, `palier1-ecrans.test.tsx`, `publier-*.test.*`

## 5. Les tentatives ratées (à ne pas refaire)

1. **Menu du téléphone derrière le premier bloc dans Safari.** Trois corrections ratées :
   - transform 3D sur le conteneur du menu : le panneau fixé perdait sa place ;
   - `translate` 3D sur le panneau : Safari dessinait le contenu du `<details>` fermé, d'où une barre noire ;
   - `translate` seulement sur le panneau ouvert : sans effet.

   **Vraie cause :** l'en-tête `.bandeau-appli` a `overflow: hidden`, et Safari y enferme les éléments `position: fixed`. **Solution :** portail React vers `<body>` (menu plein écran, puis bouton flottant). Règle : tout élément qui doit passer devant la page ne doit pas vivre dans l'en-tête.
2. **Aimantation du défilement sur téléphone** (`scroll-snap` vertical) : elle créait des sauts. Retirée à la demande de Tom ; ne pas la remettre.
3. **Cartes d'étapes figées au clic** sur ordinateur : remplacé par un état qui suit le survol et le focus ; le clic n'agit qu'au toucher.
4. **Contrôle de débordement sur téléphone faussé :** comparer `scrollWidth` à `innerWidth` ne voit rien, car le téléphone élargit sa fenêtre (502 px au lieu de 375). Il faut vérifier que `innerWidth` vaut exactement 375 en émulation `isMobile`.
5. **Prettier n'est pas un outil du projet :** il a reformaté tout un fichier. Ne pas le lancer ; garder le style existant (lignes longues).
6. **Ménage CSS trop brutal** (retirer tout sélecteur qui contient une classe morte) : il a supprimé des règles vivantes où la classe morte n'était que dans `:is(…)` ou `:not(…)`, d'où 6 règles à restaurer. Toujours comparer les retraits avec `git diff` et traiter `:is()` et `:not()` à part.
7. **`filter: drop-shadow` sur des images déplacées ou tournées :** carré d'ombre dans Safari. Ne pas en remettre sur les objets des univers.
8. **Page sans défilement :** il a fallu `flex: none` sur le cadre (sinon il s'étire avec son contenu) et `grid-template-rows: minmax(0, 1fr)` sur les deux grilles (sinon la rangée prend la hauteur du contenu).
9. **Objets « jour » :**
   - un premier rendu en `#D10014` était trop clair (2,9:1) ; il faut `#A8000F` ;
   - remplacer aussi le citron rendait les détails rouge sur rouge : seul l'objet de la clé passe le citron en rouge.
10. **Lint :**
    - `setState` dans un `useEffect` est refusé : utiliser `useSyncExternalStore` pour « dans le navigateur » ;
    - un fichier `"use server"` ne peut exporter que des fonctions.
11. **Commandes Bash avec heredoc + `rm`** : bloquées par la vérification de sécurité. Écrire les scripts avec l'outil d'écriture de fichiers, et lancer les `rm` à part, en syntaxe simple.
12. **Détecter la mise en ligne en cherchant une classe dans les fichiers JS** : peu fiable. Utiliser `mcp__Vercel__list_deployments` (état `READY`), puis vérifier un changement visible dans la page.
13. **Faux serveur Supabase :** des identifiants d'annonce d'un caractère de trop font afficher « introuvable » (les adresses vérifient le format UUID).

## 6. Comment travailler (rappels pratiques)

### Règles de la méthode
- Branche de session `claude/determined-cannon-yg21xl`.
- Tout part sur `main` : `git push origin HEAD:main`, puis aussi sur la branche de session.
- Pied des commits : `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` et `Claude-Session: https://claude.ai/code/session_01RWZ8PBLgMACx7x2XTPFHoZ`, ou le pied de la nouvelle session.
- Questions qui bloquent : QCM avec l'outil de questions à choix. Une section « Mes choix » pour les décisions techniques.
- Bloc **⚠️ ALERTE** + QCM avant tout ce qui touche :
  - la sécurité ou les tests de sécurité (y compris changer les données de départ d'un test protégé) ;
  - les données en ligne (aucune lecture ni écriture sans accord) ;
  - un élément validé.
- Modifier un élément validé : captures avant/après jour et nuit, puis accord.
- Fin de passe :
  - tests, lint, types et build ;
  - entrée dans `JOURNAL.md`, et dans `DECISIONS.md` ou `FAILLES.md` si besoin ;
  - mise à jour de l'élément validé dans `CLAUDE.md` ;
  - push, vérification en ligne et checklist pour Tom.
- Travail propre : retirer le code et le CSS rendus inutiles, aucun fichier temporaire dans le dépôt.

### Nouveau conteneur
- `npm ci` avant tout.
- `npx tsc --noEmit` a besoin des types générés par le build (`LayoutProps`).
- Tests : `npx vitest run` (96 fichiers, 1 373 tests au 17/12). Lint : `npm run lint`.
- Construction locale, toujours après `rm -rf ./.next` :

```bash
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_faux NEXT_TELEMETRY_DISABLED=1 npm run build
```

- Puis `npx next start -p 3100`.

### Vérifier visuellement
- Playwright avec Chromium déjà installé : `NODE_PATH=$(npm root -g) node script.cjs`.
- Captures : ordinateur 1440 × 900 et téléphone `devices["iPhone 13"]`, jour et nuit. Thème choisi par `localStorage.setItem("trokeo-theme", "clair" | "sombre")` dans `addInitScript`.
- Pas de WebKit : Safari se vérifie sur l'iPhone de Tom.
- Écrans connectés en local (13/12) : le faux Supabase répond aussi `/auth/v1/user` (Léa) pour un jeton HS256 dont la signature est en base64url ; le cookie `sb-localhost-auth-token` vaut `base64-` + la session en JSON encodée en base64url. Le client serveur appelle `connection()` avant de lire la session.
- Pour voir des annonces en local, un faux Supabase (port 54321, à mettre dans le dossier temporaire, jamais dans le dépôt) :
  - `GET /rest/v1/annonces` renvoie une liste filtrée sur `campus=eq.…`, `type=eq.…`, `categorie=eq.…` et `id=eq.…` ; avec l'en-tête `Accept: application/vnd.pgrst.object+json`, il renvoie un seul objet ;
  - `/rest/v1/rpc/univers_libres` renvoie `[]` ;
  - `/auth/v1/*` renvoie 401, donc on est visiteur ;
  - les annonces ont des identifiants UUID valides : `id`, `type`, `categorie`, `titre`, `description`, `statut: "ouverte"`, `cree_le`, `auteur`, `campus`, `exemple`, `univers`, `profils: { prenom }`.

### Données
- Comptes de test Sam, Léa et Intrus seulement dans la base de test PGlite (`__tests__/outils/base.ts`, `comptesDeTest()`), jamais en production.

## 7. Les prochaines étapes

1. **Validation de Tom** sur la checklist de fin de passe (13/12). Les écrans changés pendant la passe (Publier à plat, Mes demandes, une demande, Mon profil, profil public, pages d'erreur) attendent son avis sur captures ou en ligne.
2. **Attaques anonymes en ligne : faites le 13/12, avec l'accord de Tom, toutes bloquées** (voir JOURNAL, entrée 76). F-03 et les attaques connectées restent dans la checklist.
3. **Démo :** comptes de démo ouverts et démo répétée 3 fois en ligne le 13/12 (§ 2). Le 17/12, présentation avec le seul compte de Léa (parcours et images de l'inscription et des emails hors dépôt) ; site rempli (JOURNAL, entrée 80) : avis de Léa et Sam laissés dans l'appli, à la demande de Tom ; le wifi suffit (pas de partage de connexion).
4. **Lot J (après le module), à faire seulement quand Tom le demandera :**
   - migration de ménage : supprimer les 32 annonces « exemple » (dont celle de Tom, marquée exemple) (`delete from public.annonces where exemple`) et les 13 comptes simulés (`delete from auth.users where raw_app_meta_data ->> 'exemple' = 'true'`), qui emportent leurs profils, demandes, invitations, messages, avis « exemple » et photos ; supprimer aussi les 2 avis échangés par Sam et Léa (comptes de démo), ou les deux comptes de démo eux-mêmes (alerte à afficher : suppression de données en production) ;
   - retirer ensuite la colonne `avis.exemple` et sa pastille, et remettre la règle « aucun avis n'est jamais créé par un script » (test `migration-avis`) ;
   - retirer ensuite le code devenu inutile : étiquette « Exemple », filtre des comptes d'exemple dans les suggestions et le choix du modérateur, `src/lib/exemples.ts`, tests associés ;
   - désigner le modérateur pour de bon si ce n'est plus le 1er compte réel ;
   - réglages hors code, demandés à Tom : protection des mots de passe fuités (offre payante de Supabase), limites d'envoi de Brevo pour plus d'inscriptions, éventuel domaine ;
   - annonce de l'ouverture au campus (hors appli).
5. **Points à surveiller :**
   - F-09 : une photo envoyée directement à l'API de stockage (sans passer par l'appli) n'est pas nettoyée ; limite acceptée et documentée ;
   - anti-spam : une limite de publications par jour reste possible (proposée le 12/12, non retenue) ;
   - les captures se font sur un faux Supabase local (session simulée de Léa), décrit au § 6.
