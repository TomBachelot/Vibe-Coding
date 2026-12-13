# Passation — Trokéo (état au 13/12/2026)

Fichier à lire en premier dans une nouvelle conversation, avec `CLAUDE.md` (fiche du projet, règles d'or, éléments validés), `.claude/rules/methode.md` et `.claude/rules/garde-fous.md` (méthode et garde-fous, obligatoires), `AGENTS.md` (Next.js 16), puis `JOURNAL.md` (69 entrées), `DECISIONS.md` et `FAILLES.md`.

---

## 1. L'objectif

- **Trokéo** : l'appli d'entraide des étudiants de l'ESP (6 campus). Chacun publie un « Talent » (ce qu'il sait faire) ou un « Besoin » (ce qu'il cherche), demande le contact, et les coordonnées ne s'échangent qu'après accord.
- Objectif final : une appli finie, ouverte aux étudiants après le module. Démo de 3 min décrite dans `CLAUDE.md`.
- Le propriétaire (Tom) ne code pas : Claude écrit, teste, sauvegarde sur `main` et met en ligne. Tout en français.
- Adresse : https://vibe-coding-virid-five.vercel.app (projet Vercel `prj_T7HBwjZg6PoRMJfd5vgL9BOH4lPX`, équipe `tom-s-team7`). Supabase applique les migrations automatiquement depuis `main`.

## 2. Où on en est

### Lots de construction (`CLAUDE.md`, « Ordre de construction »)
- **Faits et en ligne :** lot A (charte, accueil, comptes), lot B (annonces), lot C (coordonnées, demandes, badge, suppression du compte), lot D (IA du CV, IA de rédaction, pages légales, Supabase gardé actif, statistiques). En plus : univers libres sous « Autre », site vivant d'exemple (13 profils, 24 annonces « Exemple », à effacer en J1), IA maison gratuite, anti-doublon (12/12).
- **Pas encore faits :** lot E (audit de sécurité, `FAILLES.md`), lot F (messagerie, signalement, modération), lot G (suggestions de personnes, photos), lot H (avis, finition), lot I (démo), lot J (ouverture).

### Le check-up en cours (Tom revoit l'appli page par page)
- **Page 1, l'entrée `/` :** retouches faites.
- **Page 2, l'accueil complet `/accueil` :** validée le 26/11 (élément validé n° 15 dans `CLAUDE.md`), puis modifiée à sa demande le 12/12 et le 13/12.
- **Page 3, Annonces `/annonces` (+ fiche `/annonces/<UUID>`) :** en cours. Dernière version en ligne (entrée 68 du journal), **en attente de son retour**.
- **Pages suivantes, à revoir ensuite :** Publier, Modifier, Mes demandes (et une demande), Mon profil et compétences, Ton campus, Connexion, Inscription, Mot de passe oublié, Mentions légales, Confidentialité.

### À faire confirmer par Tom sur son iPhone (Safari indisponible côté Claude)
1. Menu du téléphone (plein écran) : s'ouvre devant tout, sans anneau jaune ni croix invisible, en haut de page et après défilement (bouton flottant).
2. Bouton flottant du menu visible après défilement (il était caché dans Safari, corrigé le 12/12).
3. Univers de l'accueil (téléphone, jour) : plus de carré gris autour des objets 3D.

### Dernière checklist donnée à Tom (page Annonces, entrée 68)
- Publier deux fois la même annonce avec son compte : la seconde doit être refusée avec un message clair.
- Annonces de Bordeaux (ordinateur) : titres de rubrique rouges le jour, jaunes la nuit ; plus de points de couleur ; un seul bouton « Demander le contact » dans l'aperçu ; une seule annonce « Vibe coding ».
- Fiche d'une annonce : mise en page éditoriale ; « ← Annonces de Bordeaux » ramène à Bordeaux.
- Téléphone : grille de deux colonnes, fiche avec l'encart dessous, univers sans carré gris.
- Connecté sur l'accueil : seulement le bonjour, les dernières annonces du campus et la FAQ.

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
- Tests : `npx vitest run` (73 fichiers, 1 116 tests au 13/12). Lint : `npm run lint`.
- Construction locale, toujours après `rm -rf ./.next` :

```bash
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54321 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=sb_publishable_faux NEXT_TELEMETRY_DISABLED=1 npm run build
```

- Puis `npx next start -p 3100`.

### Vérifier visuellement
- Playwright avec Chromium déjà installé : `NODE_PATH=$(npm root -g) node script.cjs`.
- Captures : ordinateur 1440 × 900 et téléphone `devices["iPhone 13"]`, jour et nuit. Thème choisi par `localStorage.setItem("trokeo-theme", "clair" | "sombre")` dans `addInitScript`.
- Pas de WebKit : Safari se vérifie sur l'iPhone de Tom.
- Pour voir des annonces en local, un faux Supabase (port 54321, à mettre dans le dossier temporaire, jamais dans le dépôt) :
  - `GET /rest/v1/annonces` renvoie une liste filtrée sur `campus=eq.…`, `type=eq.…`, `categorie=eq.…` et `id=eq.…` ; avec l'en-tête `Accept: application/vnd.pgrst.object+json`, il renvoie un seul objet ;
  - `/rest/v1/rpc/univers_libres` renvoie `[]` ;
  - `/auth/v1/*` renvoie 401, donc on est visiteur ;
  - les annonces ont des identifiants UUID valides : `id`, `type`, `categorie`, `titre`, `description`, `statut: "ouverte"`, `cree_le`, `auteur`, `campus`, `exemple`, `univers`, `profils: { prenom }`.

### Données
- Comptes de test Sam, Léa et Intrus seulement dans la base de test PGlite (`__tests__/outils/base.ts`, `comptesDeTest()`), jamais en production.

## 7. Les prochaines étapes que j'avais en tête

1. **Recueillir le retour de Tom sur la page 3 (Annonces et fiche)**, corriger, puis la faire valider. L'ajouter aux éléments validés de `CLAUDE.md`.
2. **Faire confirmer les correctifs Safari** sur son iPhone (menu, bouton flottant, carré d'ombre). Si un problème reste, ne pas retenter des réglages 3D : chercher ce qui enferme l'élément (`overflow`, `transform`, `filter`) et le sortir dans `<body>`.
3. **Continuer le check-up page par page** : Publier (les libellés « Talent / Besoin » y sont déjà ; à revoir visuellement), Modifier, Mes demandes et une demande, Mon profil et compétences, Ton campus, Connexion, Inscription (élément validé), Mot de passe oublié, pages légales. À chaque page, reprendre ce que Tom a déjà demandé ailleurs :
   - épuré et aéré, échelle de tailles de l'accueil ;
   - titres de rubrique rouges le jour et jaunes la nuit ;
   - pas de points de couleur décoratifs, pas de dégradés après le haut de page ;
   - contrastes de 4,5:1 (3:1 pour les objets) ;
   - aucun survol sous 768 px ;
   - 375 px sans débordement, avec `innerWidth` exact ;
   - pas de défilement inutile sur ordinateur.
4. **Vérifier l'accueil d'un compte connecté en vrai** (Tom connecté) : je ne l'ai vu que dans les tests.
5. **Ensuite reprendre la construction dans l'ordre :** lot E (audit de sécurité, attaques depuis Intrus, clés, injections, robustesse ; tout noter dans `FAILLES.md`), puis lot F (messagerie après accord, temps réel, signalement, modération), lot G (suggestions par l'IA maison, invitations, photos d'annonce), lot H (avis, finition), lot I (démo), lot J (ménage des exemples et ouverture).
6. **Points à surveiller :**
   - anti-spam : Tom pourrait demander aussi une limite de publications par jour (proposée, non retenue le 12/12) ;
   - les 24 annonces « Exemple » et les 13 profils simulés sont à effacer en J1 ;
   - l'attaque F-03 est à refaire en ligne (publier deux fois la même annonce).
