# Trokéo — charte graphique (validée)

Ce fichier décrit le design validé. Il sert de référence pour coder la charte unique de l'appli (lot A) : un seul fichier de styles avec deux jeux de couleurs.

- **Maquettes source :** `design/maquettes/` (8 écrans, format Claude Design). Elles sont lisibles comme du code, mais ne s'affichent que dans le canevas.
- **Canevas en ligne (privé) :** https://claude.ai/artifact/A6ohv3QQQt1ZNDjtrVbZRF
- **Rangée « Version actuelle » = thème sombre** (`Main`, `AccueilMobile`, `Annonces`, `Demande`). **Rangée « Version claire » = thème clair** (fichiers `…Clair`).

## Couleurs de l'école ESP (depuis le 05/11, à ta demande)
Trokéo devient l'appli d'entraide des étudiants de l'ESP, sur ses 6 campus en France. L'ESD est regroupée sous la seule enseigne ESP : on n'écrit plus « ESD ». Seules les couleurs du site de l'ESP sont gardées ; elles sont relevées dans le code de espub.org. Les valeurs exactes vivent dans `src/app/globals.css`, et les tableaux plus bas décrivent la version verte d'avant.

| Rôle | Avant | Maintenant |
|---|---|---|
| Action principale (« citron ») | `#DDF450` | jaune ESP `#F4F14C`, texte noir |
| Encre | `#13231A` | noir ESP `#0F0F0F` |
| Bouton secondaire, « Je propose », accent clair | vert `#3B6145` | rouge ESP `#D10014` (5,6:1 sur blanc) |
| « Je cherche » | `#6B5320` | ocre foncé `#8A4F00` |
| Fond et feuille, thème sombre | verts nuit | noirs et gris neutres : fond `#0F0F0F` → `#1F1F1F`, feuille `#171717` |
| Liens et accents sur la feuille sombre | `#C4E5BC` | lavande ESP `#C3A9E3` (8,6:1) |
| Carte de l'accueil, sombre / clair | verts | noir doux / lavande claire |
| Mot TROKÉO en verre | vert d'eau / vert profond | verre lavande irisé / verre noir (au moins 3:1, testé) |
| Pièce de troc et favicon | vert profond laqué | rouge ESP laqué, flèche blanche et flèche lavande |
| Univers des catégories | 7 couleurs vives | Photo rouge, Vidéo noir, Dev lavande foncée, Community jaune, Logement lavande, Covoiturage ocre, Autre gris clair |

Gardés : le verre, les objets 3D, Barlow Condensed et Inter Tight, les contrastes (4,5:1 pour le texte, vérifiés par les tests).

**Marque de l'école.** L'étiquette rouge « ESP », inclinée, est collée au logo TROKÉO, sur l'accueil, l'appli et les pages du compte. Sur l'accueil, la ligne fixe « 6 campus ESP » énumère Paris, Lyon, Bordeaux, Toulouse, Nantes et Lille, avec des points rouges : en bas à gauche sur ordinateur (le bouton pause reste seul à droite), sous « Comment ça marche » sur téléphone. Le pied de page dit « l'entraide des étudiants de l'ESP France ».

**Boutons (refaits le 05/11).** Il y a une seule famille. L'action principale est en jaune ESP verni (reflet en haut, ombre douce). Tous les autres sont en verre dépoli : fond translucide flouté, liseré clair, reflet en haut. Cela vaut pour les boutons, les boutons ronds et la navigation de l'accueil. L'animation est la même partout, « encre » : au survol ou au focus, la couleur se répand en cercle depuis le point d'entrée du curseur (0,55 s). Le jaune s'emplit de noir, le verre s'emplit de jaune, sans liseré qui reste ; la flèche glisse. À l'appui, le bouton s'enfonce. En mouvement réduit, la couleur change d'un coup. Les liens du pied de page ont un trait rouge qui s'ouvre depuis le centre. Sur l'accueil, la navigation se réduit à « Comment ça marche ».

**Plus de vie.** Les mouvements ajoutés :
- des lumières rouge, lavande et jaune dérivent lentement dans le bandeau des pages ;
- un éclat jaune traverse le grand titre ;
- les cartes apparaissent au défilement (navigateurs qui le savent) et sont traversées par un reflet au survol ;
- les badges arrivent en sautillant.

Tout s'arrête si l'appareil demande moins de mouvement, ou avec le bouton pause.

**Campus.** Les tuiles des 6 campus (choix du visiteur, écran « Ton campus ») ont chacune une couleur de l'école. Le campus suivi est rappelé en haut de la liste ; seul un visiteur peut y en changer.

## Direction
- Inspiration Crush : grand mot TROKÉO en verre, fond en verre dépoli, objets 3D flottants en temps réel.
- Les objets 3D parlent de l'appli : une pièce de troc (deux flèches) au centre, puis un objet par catégorie. Appareil photo = Photo, ordinateur = Dev, clé = Logement/coloc, voiture = Covoiturage, bouton lecture = Vidéo.
- Peu de texte. Une seule action principale par écran, en citron.
- Le contenu (listes, fiches, formulaires) est toujours posé sur une feuille : blanche en thème clair, vert nuit en thème sombre (changement demandé en A4 ; les maquettes montrent une feuille blanche dans les deux thèmes).

## Deux thèmes
- **Au premier lancement :** le thème suit le réglage de l'appareil (`prefers-color-scheme`), même s'il change pendant la visite.
- **Bouton soleil/lune dans l'en-tête** (44 px). Son nom accessible est « Passer en thème clair » ou « Passer en thème sombre ». Le choix est mémorisé sur l'appareil, sans cookie, et l'emporte ensuite sur le réglage de l'appareil.
- **Icône :** le soleil en thème sombre (il propose le clair), la lune en thème clair.
- **Sans clignement :** le thème est posé avant le premier affichage (`<html data-theme="clair|sombre">`, `src/lib/theme.ts`). Sans JavaScript, la page reste en thème sombre.
- **Dans la charte (`globals.css`) :** le bloc `:root[data-theme="clair"]` ne redéfinit que les couleurs et effets « par rôle ». Les écrans ne changent pas.
- **Place du bouton :**
  - ordinateur : à gauche de « Se connecter » ;
  - téléphone : à droite, à côté du menu (8 px d'écart, pour tenir à 320 px sans toucher le logo) ;
  - écrans de l'appli : à côté de la cloche ;
  - fiche demande : en haut à droite, en face du retour.

## Polices (Google Fonts)
| Usage | Police | Détail |
|---|---|---|
| Titres, mot TROKÉO, étiquettes | Barlow Condensed 500/600/700 | Majuscules, interlettrage 0,01–0,06 em |
| Texte, boutons | Inter Tight 300/400/500/600 | Accroche « Troque tes talents. » en 300 |

**Tailles :**
- accroche : 30–48 px sur ordinateur, 28 px sur téléphone ;
- titre d'écran : 52 px (Annonces) ou 34 px (fiche) ;
- texte : 15–16 px ;
- mentions : 12–13 px minimum.

## Couleurs communes
| Rôle | Valeur |
|---|---|
| Citron (action principale, 1 par écran) | `#DDF450`, texte `#13231A` |
| Vert profond (boutons secondaires pleins, badges, onglet actif) | `#3B6145`, texte blanc |
| Texte principal sur blanc | `#13231A` |
| Texte secondaire sur blanc | `#4A5A4E` |
| Étiquette « Je propose » | `#3B6145` |
| Étiquette « Je cherche » | `#6B5320` |
| Surfaces douces | `#F3F6F1` (citation), `#EEF3EC` (onglets) |
| Bordures | `#E3E9E1`, `#DDE5DA` |
| Texte indicatif des champs | `#5B6B5F` |
| Vignette « Je propose » (dégradé) | `#FFFFFF → #E3EFDF → #CFE3CA` |
| Vignette « Je cherche » (dégradé) | `#FFFFFF → #F6EEDC → #EADBB8` |

## Thème sombre (version actuelle)
| Rôle | Valeur |
|---|---|
| Fond extérieur | `#24452F → #0F1F16` |
| Carte d'accueil (dégradé radial) | `#4F7957 → #4A7552 → #436A4B → #3F6447 → #2E4E36` (lumière adoucie après A2) |
| Mot TROKÉO en verre vert d'eau irisé | `#E8F6E3 → #C4E5BC → #B0DBA8`, reflet fixe en biais, reflets irisés (bleuté, citron), bord blanc lumineux de 2 px, et le rayon blanc et vert d'eau qui passe, sans jaune (le vert sur vert de la maquette était à 1,7:1) |
| Texte sur fond vert | `#FFFFFF` |
| Bouton contour | bord blanc 85 %, fond `rgba(15,31,22,0.22)` |
| Barre du bas (téléphone) | `#13231A`, liens inactifs `#C9D8C6` |
| Bouton « Laisser un avis » | `#13231A` |
| Feuille (A4) | fond `#182D20` (vert nuit, un peu plus clair que le fond, bordé d'un liseré blanc à 14 % en haut et 6 % autour), texte `#F3F6F1` (13,4:1), texte secondaire `#B3C6B1` (8,1:1), liens et « Afficher » `#C4E5BC` (10,7:1), règle remplie citron (11,9:1), erreurs `#FF9A8B` (7,1:1) |
| Champs sur la feuille (A4) | fond `#0F1F16` (creusé), bord `#6E9472` de 1,5 px (4,3:1), texte `#F3F6F1` |
| Bouton rond posé sur la feuille | fond `#223B2B`, bord `#3A5A45`, icône `#F3F6F1` |
| Logo survolé à la souris | verre vert d'eau du mot TROKÉO, traversé une fois par un rayon blanc et vert d'eau (0,8 s), légère lueur |

## Thème clair
| Rôle | Valeur |
|---|---|
| Fond extérieur | `#F7FAF4 → #DFEADB` |
| Carte d'accueil (dégradé radial) | `#FFFFFF → #EEF6EB → #D9EAD5 → #C7DFC3 → #B6D4B2` |
| Mot TROKÉO en verre vert profond (A3) | `#24563A → #1C4A30 → #163E27`, bord `#3F7652` de 2 px, reflets adoucis (biais blanc 10 %, irisé sauge et vert d'eau 15 %, rayon blanc et vert d'eau 16 %) : au pire 3,42:1 sur toute la course du rayon. Le vert clair de la maquette (`#A9CDA9 → #79A97C`) n'avait que 1,7 à 2,7:1 |
| Texte sur fond clair | `#13231A` (10,2:1 sur le bord le plus foncé de la carte) |
| Texte discret (pied de page, étapes) | `#3F5046` (5,3:1 au pire) |
| Survol d'un lien | souligné, sans changer de couleur (le citron serait illisible) |
| Bouton contour | bord `#13231A`, fond blanc 50 % ; au survol, bord `#3B6145` |
| Filets (pied de page, étapes) | encre 15 % |
| Étapes « Comment ça marche » (téléphone) | verre blanc : fond blanc 45 %, bord blanc 90 % |
| Menu du téléphone | le même panneau encre à texte blanc que le thème sombre |
| Champ de recherche | bord `#5B7A60` 1,5 px |
| Pastille de la cloche | `#3B6145`, texte blanc |
| Barre du bas (téléphone) | blanc 82 % en verre, bord `#C6D6C2`, liens inactifs `#3F5046`, bouton + citron bordé `#13231A` |
| Flèches « Voir l'annonce », bouton « Laisser un avis » | `#3B6145` |
| Feuille | inchangée : blanche, texte `#13231A`, texte secondaire `#4A5A4E`, liens `#3B6145`, erreurs `#B42318`, bord des champs `#5B7A60` |
| Logo survolé à la souris | verre vert profond du mot TROKÉO, rayon adouci (blanc 20 %), sans lueur ; jamais souligné |

## Formes
- **Boutons principaux :** pilule (`border-radius: 999px`), 56 px de haut sur téléphone, 60 px sur ordinateur.
- **Boutons ronds :** 44 px (pause, thème, menu, cloche, retour, flèches).
- **Grandes cartes et feuilles :** coins 30 px. **Vignettes :** 64 px, coins 16 px.

## Accueil plein écran (changement demandé après A1)
Remplace la carte flottante des maquettes `Main` et `AccueilMobile` :
- **Téléphone :** la carte verte va bord à bord et occupe toute la hauteur de l'écran (`100svh`), sans coins arrondis ni fond autour.
- **Ordinateur :** la carte occupe toute la fenêtre, avec une marge de 16 px et des coins de 36 px.
- **Pied de page** (« Trokéo — l'entraide du campus », Mentions légales, Confidentialité) : dans la carte, en bas, sous un filet blanc à 15 % ; centré sur téléphone.
- **Agencement sur téléphone :**
  - le premier écran montre TROKÉO, l'accroche, les 2 boutons et « J'ai déjà un compte » (souligné) ;
  - en faisant défiler : « Comment ça marche », avec les 3 étapes expliquées chacune en une phrase dans un cadre en verre, puis le pied de page ;
  - sur ordinateur, les étapes « 01 Publie · 02 Demande · 03 Échange » ne sont pas sur l'accueil : seul le bouton pause reste en bas à droite. « Comment ça marche », en haut à gauche après « Annonces », ouvre les 3 étapes dans une fenêtre (feuille de 560 px au-dessus de l'accueil assombri, bouton « Fermer », puis « Créer mon compte ») ;
  - les lumières de la carte restent calées sur le premier écran.
- **Mention « Coordonnées cachées jusqu'à ton accord » retirée de l'accueil** (téléphone et ordinateur). Elle n'est pas obligatoire, et l'étape 03 dit déjà la même chose. L'avertissement exigé reste dans le formulaire de demande de contact (lot C).
- **Mot TROKÉO :** la zone de remplissage brillant monte de 0,2 em au-dessus des lettres, pour que l'accent du É soit entièrement rempli.
- **Lumière de la carte :** une lumière douce centrée sur le mot géant. Elle reste assez foncée pour que le mot nacré se détache (au moins 3:1 à l'intérieur des lettres) et que tout texte blanc reste lisible, même au centre (4,5:1).
- **Écrans de l'appli sur téléphone :** la feuille descend jusqu'en bas de l'écran, seuls les coins du haut sont arrondis (comme les maquettes `Annonces` et `Demande`).

## Inscription et formulaires (A4)
- **Ordinateur :** écran partagé bord à bord, sans marge.
  - À gauche, le panneau vert de l'accueil : le mot TROKÉO immobile (pas de bouton pause sur cette page), « Troque tes talents. » et les 3 étapes.
  - À droite, la feuille et le formulaire, dans une colonne de 440 px centrée.
  - Le logo est en haut à gauche, sur le panneau. Le bouton soleil/lune est en haut à droite, sur la feuille, dont il prend les couleurs.
- **Téléphone :**
  - en-tête puis 16 px, puis la feuille jusqu'en bas ;
  - « J'ai déjà un compte » centré à 24 px sous le bouton, « Confidentialité » seul tout en bas ;
  - sur un écran trop court (moins de 600 px de haut, ou moins de 360 px de large et 660 px de haut), ou quand des erreurs s'affichent, les deux liens sont côte à côte sous le bouton.
- **Aucun défilement au repos,** de 320 × 568 à 1 920 × 1 080, dans les deux thèmes.
- **Formulaire compact (`.form-compact`) :**
  - l'aide est sur la même ligne que le libellé, en 13 px (« visible de tous sur ton profil », « @mail-esd.com, jamais affiché ») ;
  - un libellé est à 8 px de son champ (6 px sur un très petit écran) ;
  - entre les blocs, 8 px plus un espace élastique qui prend la place libre, jusqu'à 32 px sur téléphone ; sur ordinateur, l'écart suit la hauteur visible (8 à 24 px) ;
  - les champs font 44 à 54 px de haut, le bouton 44 à 60 px ;
  - les règles du mot de passe sont sur 2 colonnes, et sur 1 colonne sous 360 px pour ne pas couper « (a-z) » ;
  - « Afficher » garde une cible de 44 px, sans agrandir la ligne du libellé ;
  - avec des erreurs, les blocs se resserrent.
- **Erreurs :** sous le champ, avec une icône, et le bord du champ passe en couleur d'erreur (jamais la couleur seule).
- **Logo (toutes les pages) :** jamais souligné. Avec une souris, il prend le verre du mot TROKÉO et un rayon le traverse une fois. Rien au toucher (`@media (hover: hover)`), pas de rayon si l'appareil demande moins de mouvement, jamais d'agrandissement (texte flou).

## Survol des boutons et formulaire qui évolue (retouches après A6)
- **Survol (souris et focus clavier) :** chaque bouton porte un remplissage replié à gauche, qui se déplie en 220 ms ; la flèche glisse de 4 px.
  - Citron : un citron plus lumineux (`--citron-survol`).
  - Contour et rond : citron en sombre, vert en clair (`--contour-remplissage`), texte encre ou blanc (`--contour-texte-survol`).
  - Vert : encre (`--vert-survol`).
  - À l'appui : `scale(0.97)`. Rien au toucher en dehors de l'appui ; couleur seule si le mouvement est réduit.
- **Formulaire :**
  - coche à droite du champ bon, et son bord prend la couleur « bon » (`--color-feuille-ok`) ;
  - aide de l'email sur la ligne du libellé, en couleur « bon » à l'adresse de l'école ;
  - bouton d'envoi éteint (surface de la feuille, texte de la feuille), puis allumé en citron et traversé une fois par un reflet.

## 3D (Three.js 0.186, morceau A2)
- **Matériaux brillants** (`MeshPhysicalMaterial` avec vernis et irisation) et éclairage d'ambiance `RoomEnvironment`.
- **Thème sombre :** corps nacrés `#F5F8F2`, accents sauge `#8FB592`, citron `#DDF450`, vert foncé `#24472F`, verre `#14281B`.
- **La pièce de troc, logo de l'appli, domine :** seul objet foncé, en vert profond laqué `#24472F` (vernis brillant, léger irisé), parmi les objets nacrés, avec un filet sauge, une flèche blanche nacrée en haut et une flèche sauge en bas, et au moins 1,8 fois plus grande que chacun d'eux. Ses mesures sont dans `src/components/piece.ts`, partagées avec le favicon.
- **Thème clair (A3) :** corps `#3B6145` et accents nacrés, pour rester lisibles sur fond clair. La pièce de troc garde ses couleurs. Au changement de thème, seules les couleurs changent, sans reconstruire la scène (pas de clignement) ; en pause, la scène est redessinée une fois.
- **Vignettes des listes :** objets foncés (`#3B6145`, olive `#4F6409`, `#1F3B2A`) sur les vignettes pastel, contraste d'au moins 3:1. Elles sont calculées une seule fois en image.
- **Si la 3D ne charge pas :** la page reste complète sans elle.
- **Couleurs :** lues dans la charte (`--color-3d-nacre`, `--color-3d-sauge`, `--color-3d-profond`, `--color-3d-verre` et `--color-citron`). Le corps et les accents des objets autres que la pièce passent par `--color-3d-corps` et `--color-3d-accent`, qui changent avec le thème.
- **Disposition :** en portrait sur téléphone (moins de 48rem, la limite de la mise en page) et partout où la zone 3D est plus haute que large (tablette en portrait) ; d'ordinateur ailleurs. Jamais d'après la seule forme de la zone : sur un vrai téléphone, les barres du navigateur la rendent plus large que haute.
- **Placement sur ordinateur :** calculé à partir des vraies zones du mot, de l'accroche et des boutons (`src/components/placement3d.ts`), pour qu'aucun objet ne passe sur un texte, à toutes les tailles d'écran. Les objets ne sont placés et montrés qu'une fois le texte à sa place définitive (polices chargées, apparition terminée) : ils ne bougent pas au chargement.
  - La pièce de troc, 1,5 fois plus grande que dans la maquette, mord sur le bas du O (un quart d'elle au plus), à droite des boutons. Elle ne touche jamais l'accent, l'accroche ni les boutons, et aucun objet ne la touche.
  - L'appareil photo et la voiture se placent dans les marges, à gauche et à droite du mot ; ils rétrécissent si la marge est étroite.
  - La clé et le bouton lecture se placent au-dessus des lettres, loin de l'accent du É. Sur un écran peu haut, la clé passe à gauche entre le mot et les boutons, et le bouton lecture est caché.
  - L'ordinateur portable se place à gauche des boutons.
- **Placement en portrait (téléphone, tablette en portrait) :** d'après la maquette `AccueilMobile`, ajustée. Les places validées sur un écran de 390 × 844 suivent la taille du mot, puis chaque objet reste dans son espace, calculé à partir des vraies zones du texte (`placerTelephone`).
  - La pièce de troc, 1,2 fois plus grande que dans la maquette, est remontée au-dessus du mot, et le mot et l'accroche sont descendus de 20 px.
  - L'appareil photo et l'ordinateur, plus petits, se placent dans les coins du haut, sans toucher la pièce ni sortir de l'écran ; la clé et la voiture restent sous l'accroche (et sous les boutons, sur tablette).
  - Sur un écran peu haut (barres du navigateur), la pièce monte au plus haut. Elle peut descendre dans l'espace réservé à l'accent, au-dessus des lettres, sans toucher les lettres ni l'accent du É. Elle rétrécit seulement si cela ne suffit pas : environ 65 % de sa taille sur un iPhone dans Safari, 54 % sur un iPhone SE. Elle domine toujours (1,8 fois), et les autres objets rétrécissent avec elle.
  - La 3D va jusqu'aux bords de l'écran.
- **Effets lumineux retenus :** le reflet qui traverse TROKÉO (7 s) et les 2 bulles qui dérivent (16 et 20 s). Le faisceau et l'éclat de la maquette sont écartés.
- **Bouton pause :**
  - placé en haut à gauche sur téléphone, seul en bas à droite sur ordinateur ;
  - il arrête la 3D et les effets CSS, et le choix est mémorisé sur l'appareil ;
  - il est caché quand l'appareil demande moins de mouvement : tout est alors figé.
- **Économies :**
  - la 3D est chargée après l'affichage, quand la page est au repos ;
  - elle n'est jamais chargée sans carte graphique, sans WebGL ou en mode « économie de données » ;
  - elle s'arrête hors écran ;
  - elle se fige si l'appareil peine : après 10 images de démarrage, la durée médiane de 30 images dépasse 50 ms ;
  - elle n'est jamais vidée sans être redessinée aussitôt (pas de clignement).

## Favicon (icône de l'onglet)
- **Dessin :** la pièce de troc de l'accueil, dessinée à plat avec ses mesures exactes (disque, filet, flèches et leur biseau, `src/components/piece.ts`). Un test vérifie que le dessin reste identique à la pièce 3D.
- **Couleurs « logo »,** relevées sur la pièce 3D telle qu'affichée : disque `#4F8A62 → #4A865E → #3F7652`, tranche `#B2CAB6`, filet `#C4D8C8`, flèche du haut `#F7F7F7`, flèche du bas `#E1ECE1`.
- **Fichiers** (conventions Next.js) : `src/app/icon.svg` (la source), `favicon.ico` (16, 32 et 48 px) et `apple-icon.png` (180 px, fond encre, pour l'écran d'accueil de l'iPhone), rendus depuis le SVG.

## Accessibilité (vérifiée sur les maquettes)
- **Contrastes mesurés :**
  - citron + `#13231A` : 13,35:1 ;
  - blanc sur `#3B6145` : 7,04:1 ;
  - `#6B5320` sur blanc : 7,28:1 ;
  - `#4A5A4E` sur blanc : 7,33:1 ;
  - `#13231A` sur fond clair : 11,23:1 ;
  - bord de recherche : 3,61:1 ;
  - liens inactifs clairs : 8,58:1 ;
  - liens inactifs sombres : 11,01:1 ;
  - accueil clair, mesuré sur les pixels (A3) : texte le moins contrasté à 5,33:1, mot TROKÉO au pire à 3,42:1 sur toute la course du rayon (thème sombre : 3,79:1).
- **Cible :** 4,5:1 pour le texte, 3:1 pour le grand texte et les éléments graphiques (WCAG 1.4.3 et 1.4.11).
- **Focus visible :** `outline: 3px solid #DDF450; outline-offset: 3px; box-shadow: 0 0 0 7px #13231A`.
- **Cibles tactiles :** 44 px minimum.
- **Animations :** bouton pause pour celles qui durent plus de 5 s (WCAG 2.2.2), et arrêt si l'appareil demande moins de mouvement (`prefers-reduced-motion`).
- **Éléments décoratifs :** le mot géant, la 3D et les vignettes sont masqués aux lecteurs d'écran (`aria-hidden`).
- **Liens « Voir l'annonce » :** un nom complet, par exemple « Voir l'annonce : … ».
