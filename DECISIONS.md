# Trokéo — décisions et pourquoi

Une ligne par choix structurant : ce qu'on a décidé, pourquoi, ce qu'on a écarté. C'est la base de l'oral.

## Produit
- **Objectif : appli finie, réellement ouverte au campus.** Le cours parle d'une « vraie application » dont la gagnante sera publiée sur le campus. Écarté : viser le seul palier 1 noté.
- **Les 3 paliers, dans l'ordre.** Chaque palier ne s'ouvre que si le précédent tourne en ligne (règle du cours). En cas de retard, on retire les avis, puis les photos, puis le palier 3.
- **Construction en petits morceaux (A1, A2…), un seul à la fois, validé en ligne avant le suivant.** Les petits lots réduisent les pannes et facilitent la relecture (DORA, *Working in small batches* ; étude SmartBear/Cisco : moins d'erreurs repérées au-delà de 200 à 400 lignes relues d'un coup). La page d'accueil passe en premier (A1), comme vitrine.
- **Un seul compte qui propose et cherche.** Imposé par le brief.
- **Le CV est proposé juste après l'inscription, avec un bouton « Passer ».** C'est fidèle au parcours du cours (slide 13) sans bloquer personne.
- **Le message de la demande de contact est limité à 500 caractères.** Sam sait pourquoi on le contacte, et la règle d'or 3 est testable dès le palier 1.
- **Les coordonnées révélées sont l'email et le téléphone facultatif.** Le téléphone aide à s'organiser ; le rendre facultatif respecte la minimisation du RGPD.
- **Les annonces sont visibles sans compte, les coordonnées jamais.** La liste sert de vitrine. C'est la seule exception assumée à « pas de `using (true)` », car ces tables ne contiennent aucune donnée personnelle.
- **Toute adresse email peut s'inscrire.** Les comptes de test et ceux de la chasse aux failles ne dépendent pas d'une adresse d'école.
- **Fonctions en plus :** signalement et modération, notifications dans l'appli, photos d'annonce, avis, clore une annonce, suppression de compte.

## IA
- **IA 1, profil depuis le CV (imposée).** Le PDF est lu puis jeté, et seules les compétences validées sont gardées (minimisation).
- **IA 2, rédaction d'annonce (inventée).**
  - Besoin : écrire une bonne annonce est difficile, et une seule zone de texte libre vaut mieux que quatre champs.
  - Bénéfice : la catégorie est juste, donc la recherche marche.
  - Contrôle humain : rien n'est publié sans relecture.
  - Bonus : elle retire toute coordonnée glissée dans le texte, ce qui protège la règle d'or 1.
- **IA 3, suggestion de personnes (palier 3).**
  - Fidèle aux « rencontres » du cours : on suggère des personnes, pas seulement des annonces.
  - La base présélectionne les profils, l'IA classe et explique ses choix.
  - L'humain invite, et l'invité décide seul de demander le contact. La règle d'or 1 tient donc toujours.
- **Les 3 IA suivent les mêmes règles :**
  - réponse imposée en JSON ;
  - texte fourni traité comme une donnée, jamais comme des instructions (OWASP LLM01) ;
  - solution sans IA en cas d'échec ;
  - limites quotidiennes par compte, pour maîtriser le coût et les abus.
- **Fournisseur : API Anthropic.** Elle lit les PDF directement, donc pas de bibliothèque d'extraction à ajouter.

## Sécurité et données
- **Coordonnées dans une table à part, protégée par la RLS.** Le cours demande de les protéger « dans la base, pas seulement à l'écran ».
- **Mot de passe de 12 caractères, avec 4 types de caractères.** C'est la règle de la recommandation CNIL précédente. La CNIL raisonne aujourd'hui en entropie.
- **Emails d'Auth via Brevo (gratuit, 300 par jour).** Le serveur intégré de Supabase est limité à 2 emails par heure, ce qui empêche la confirmation et le mot de passe oublié.
- **CV de 4 Mo maximum.** Vercel coupe toute requête vers une fonction au-delà de 4,5 Mo.
- **Identifiants en UUID, contenu interdit affiché « introuvable ».** La vraie protection reste la RLS.
- **Statistiques avec Vercel Web Analytics.** L'outil n'utilise pas de cookies, donc pas de bannière de consentement.
- **Appel quotidien à la base.** Supabase gratuit met en pause un projet inactif 7 jours.
- **Dépôt GitHub privé, rendu public juste avant la démo,** après une vérification des clés dans tout l'historique.

## Design
- **Direction inspirée de Crush : verre dépoli, mot TROKÉO géant, objets 3D liés à l'appli** (pièce de troc + un objet par catégorie). Le contenu reste sur des feuilles blanches pour la lisibilité. Détail : `design/CHARTE.md`.
- **Deux thèmes, sombre et clair, avec un bouton soleil/lune.** Au premier lancement, le thème suit le réglage de l'appareil (`prefers-color-scheme`, recommandé par Apple), puis le choix est mémorisé sur l'appareil. Écarté : un seul thème imposé.
- **Accessibilité visée : WCAG 2.1 AA.** Contraste 4,5:1 pour le texte, 3:1 pour les éléments graphiques, cibles de 44 px, bouton pause pour les animations.
- **Charte unique dans `src/app/globals.css` (Tailwind v4, `@theme`).** Couleurs, polices, formes et boutons au même endroit ; un test refuse toute couleur écrite en dur dans un écran et vérifie les contrastes. Écarté : des couleurs réparties dans chaque écran.
- **Polices hébergées avec le site (`next/font`).** Le navigateur n'appelle jamais Google : le tribunal de Munich (20/01/2022, 3 O 17493/20) a jugé l'appel direct à Google Fonts contraire au RGPD. Écarté : le lien direct vers Google Fonts.
- **Titre de l'accueil lu par les lecteurs d'écran : « Trokéo ».** Le mot géant reste décoratif et « Troque tes talents. » sert d'accroche ; l'écran est identique à la maquette.
- **Lumière de la carte d'accueil centrée sur le mot géant.** Sur téléphone, la maquette plaçait l'accroche sur la zone claire (2,6:1) ; elle passe à 5,5:1.
- **Accueil plein écran (retour après A1).** Sur téléphone, la carte verte occupe tout l'écran, sans fond autour ; sur ordinateur, toute la fenêtre avec une marge de 16 px. Le pied de page est rangé dans la carte. Écarté : la carte flottante de la maquette, qui laissait un fond vide autour et en dessous.
- **Sur téléphone, un premier écran épuré, puis la suite en faisant défiler.** Le premier écran garde l'action (boutons, connexion, pastille cadenas) ; « Comment ça marche » et le pied de page viennent en dessous. Selon NN/g (*Scrolling and Attention*, 2018), 57 % du temps de lecture se passe sur le premier écran et 74 % sur les deux premiers. Écarté : tout tenir sur un seul écran (trop serré, surtout sur iPhone SE).
- **Mention « Coordonnées cachées jusqu'à ton accord » retirée de l'accueil.** Rien ne l'impose : le RGPD demande d'informer les gens dans la page Confidentialité et au moment du partage, et la fiche place l'avertissement dans le formulaire de demande de contact. Sur l'accueil, elle chargeait l'écran et faisait doublon avec l'étape 03.
- **3D avec Three.js 0.186, chargée à part après l'affichage.** Le premier chargement ne prend que 0,9 Ko de plus ; Three.js (145 Ko compressés) arrive ensuite, quand la page est au repos. Écarté : un CDN (serveur tiers, même souci RGPD que Google Fonts) et une image fixe sur téléphone.
- **La 3D ne s'impose jamais.** Sans carte graphique, sans WebGL ou en « économie de données », elle n'est pas téléchargée. Si l'appareil peine (images de plus de 50 ms, moins de 20 par seconde), la scène se fige ; hors écran, elle s'arrête. La page reste toujours complète sans elle.
- **La 3D ne se fige que sur une mesure fiable, et ne clignote jamais.** Les 10 premières images, lentes partout (envoi des formes à la puce graphique), ne comptent pas ; on juge sur la médiane de 30 images, que des à-coups isolés ne faussent pas. Écarté : chronométrer la toute première image, qui pouvait figer pour de bon la scène d'un téléphone. Le canvas n'est redimensionné que si sa taille change, puis redessiné aussitôt : la norme HTML efface un canvas à chaque redimensionnement, même identique, ce qui faisait clignoter les objets une fois, quelques secondes après l'ouverture.
- **Objets 3D placés une fois le texte à sa place définitive.** Sur ordinateur, ils se placent d'après la position du texte, qui monte de 18 px pendant son apparition (0,7 s) : mesurés trop tôt, ils remontaient ensuite d'autant. La 3D attend donc la fin de l'apparition et le chargement des polices avant de placer et de montrer les objets, puis suit la taille du mot. Écarté : le recalage à l'aveugle 1,2 s après le démarrage, qui produisait ce saut.
- **Un seul bouton pause pour toute l'animation (3D et CSS), mémorisé sur l'appareil.** Une animation de plus de 5 s doit pouvoir s'arrêter (WCAG 2.2.2). Il est caché quand l'appareil demande moins de mouvement, puisque tout est alors figé.
- **Effets lumineux limités au reflet et aux bulles.** Le faisceau et l'éclat de la maquette sont écartés, pour ne pas surcharger l'écran. Le rayon qui traverse le titre est blanc et vert d'eau, assorti au verre : la touche citron de la maquette faisait jaune.
- **Objets 3D placés à partir des vraies zones du texte (ordinateur).** Des positions fixes ne marchaient qu'à une taille d'écran. Le placement est donc calculé à partir du mot, de l'accroche et des boutons mesurés dans la page, et un test le vérifie à 4 tailles d'écran. À l'écran, 0 pixel d'objet sur l'accroche, les boutons et l'accent. Écarté : la pièce posée au milieu du mot (maquette), qui cachait des lettres.
- **Mot TROKÉO en verre vert d'eau irisé, lumière de la carte adoucie (retours après A2).** Le vert sur vert de la maquette mesurait 1,74:1 sur l'écran, sous le minimum de 3:1 pour un grand texte (WCAG 1.4.3). Le blanc nacré qui l'a remplacé passait (4,7:1) mais faisait trop classique. Le verre vert d'eau garde le contraste (tout l'intérieur des lettres au-dessus de 3:1, au pire 3,81:1) avec un vrai effet de verre : reflet fixe en biais, reflets irisés, bord lumineux. Écartés : le vert forêt (30 % des lettres sous 3:1), la menthe et le vert d'eau sans reflets irisés (moins « verre »).
- **Pièce de troc dominante : vert profond laqué, 1,5 fois plus grande (1,2 fois sur téléphone).** La taille est le premier levier de hiérarchie visuelle (Nielsen Norman Group, *Visual Hierarchy in UX*, 2021), et un objet d'une autre couleur que ses voisins se remarque en premier (effet d'isolement, von Restorff, 1933). Seule pièce foncée parmi les objets nacrés, dans la couleur de la marque, avec une flèche blanche et une flèche sauge. Elle mord sur le bas du O, au plus un quart d'elle, et jamais sur l'accent, l'accroche ou les boutons. Sur un écran peu haut, le bouton lecture est caché pour lui laisser la place. Écartés : le citron, trop « doré », puis l'argent satiné, préféré un temps puis remplacé par le vert de la marque, et le verre transparent, plus coûteux à afficher sur téléphone.
- **Favicon : la pièce de la page dessinée à plat, à l'identique.** Ses mesures viennent du même fichier que la 3D (`piece.ts`) et ses couleurs sont relevées sur la pièce affichée ; un test vérifie que le dessin reste identique. `icon.svg` est la source, et `favicon.ico` (16, 32, 48 px) et `apple-icon.png` (180 px) sont rendus depuis lui : c'est l'ensemble conseillé par le guide d'Evil Martians (*How to Favicon*), cité par la documentation de Next.js. Écartés : une image de la 3D (moins nette en 16 px) et l'icône par défaut de Next.js.
- **Couleurs 3D écrites en entier dans le code.** Tailwind ne publie une couleur de la charte que s'il trouve son nom dans les fichiers du projet. Les couleurs 3D ne tenaient qu'à leur mention dans `CHARTE.md` : un test vérifie maintenant que le code 3D les nomme.
- **Étapes « Comment ça marche » : section sur téléphone, fenêtre sur ordinateur.** Sur l'accueil d'ordinateur, elles se mêlaient au bouton pause et en sont retirées. « Comment ça marche », en haut à gauche, les ouvre dans une fenêtre `<dialog>` native : clavier gardé dans la fenêtre, Échap pour fermer, fond inerte (modèle « Dialog (Modal) » des WAI-ARIA Authoring Practices). C'est un bouton et non un lien, puisqu'il n'ouvre pas de page. Le texte des étapes est écrit une seule fois (`etapes.ts`) pour la section et la fenêtre. Écartés : une page à part et les étapes réaffichées sur l'accueil.
- **Pages « Bientôt » à leurs vraies adresses.** Aucun lien cassé pendant la construction ; chaque morceau remplace le contenu sans changer l'adresse. Écarté : masquer les boutons ou afficher « introuvable ».
- **Animations continues (reflet, bulles) en A2, avec la 3D et le bouton pause.** Une animation de plus de 5 s exige un bouton pause (WCAG 2.2.2) : un seul morceau gère tout le mouvement.

## Démo
- **Annonces d'exemple étiquetées « Exemple »,** supprimées avant l'ouverture au campus. Jamais de faux avis.
- **Parcours :** Sam crée son profil depuis son CV → Léa publie son besoin avec l'IA → l'IA lui suggère Sam, elle l'invite → Sam demande le contact, Léa accepte, les coordonnées s'affichent → conversation → avis.
