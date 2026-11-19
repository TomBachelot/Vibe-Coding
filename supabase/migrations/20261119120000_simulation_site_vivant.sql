-- Simulation d'un site vivant (19/11, ta demande) : pour ton check-up en ligne, le site se remplit comme si les
-- étudiants l'utilisaient déjà.
--
-- Tes choix : en ligne, sans étiquette à l'écran, mais tout est marqué « exemple » dans la base pour être effacé
-- d'un coup avant l'ouverture au campus (lot J1) :
--   delete from public.annonces where exemple;
--   delete from auth.users where raw_app_meta_data ->> 'exemple' = 'true';
--
-- Ce que fait cette migration, une seule fois :
--   1. supprime ton annonce « [Test] », créée avant les campus et invisible (ta demande) ;
--   2. pose ton campus à Bordeaux (ton choix), seulement s'il est vide ;
--   3. ajoute 13 profils simulés (2 ou 3 par campus) : prénom seul, adresse de l'école inventée, sans mot de passe
--      et bloqués, donc impossibles à connecter ; leur profil, leurs coordonnées et leur campus sont créés par les
--      déclencheurs de l'inscription, comme pour un vrai compte ;
--   4. ajoute 24 annonces (4 par campus, les 7 univers), sans aucune coordonnée (vérifié par la base), puis une
--      annonce à ton nom à Bordeaux, et 3 demandes de contact reçues dessus, de 3 profils de Bordeaux.
-- Tout passe par les règles de la base (campus posé par la base, 10 annonces au plus, jamais sa propre annonce,
-- même campus pour demander) : aucune règle n'est contournée.
--
-- Garde-fou : sur une base sans compte réel (base de test, base vide), elle ne fait rien.

do $$
declare
  proprietaire uuid;
  mienne uuid;
begin
  select u.id into proprietaire
    from auth.users u
   where coalesce(u.raw_app_meta_data ->> 'exemple', '') <> 'true'
   order by u.created_at
   limit 1;

  if proprietaire is null then
    raise notice 'Aucun compte réel : simulation ignorée.';
    return;
  end if;

  -- 1. L'annonce « [Test] », sans campus
  delete from public.annonces
   where auteur = proprietaire and campus is null and titre like '[Test]%';

  -- 2. Ton campus
  update public.preferences set campus = 'bordeaux' where id = proprietaire and campus is null;

  -- 3. Les profils simulés
  insert into auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at, banned_until,
    confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select
    v.id::uuid, '00000000-0000-0000-0000-000000000000'::uuid, 'authenticated', 'authenticated',
    'trokeo-exemple-' || v.adresse || '@mail-esp.com', '', now() - v.inscrit,
    '{"provider": "email", "providers": ["email"], "exemple": true}'::jsonb,
    jsonb_build_object('prenom', v.prenom, 'campus', v.campus),
    now() - v.inscrit, now() - v.inscrit, '2999-01-01'::timestamptz,
    '', '', '', ''
  from (values
    ('e0000000-0000-4000-8000-000000000001', 'Inès',    'ines',    'paris',    interval '19 days'),
    ('e0000000-0000-4000-8000-000000000002', 'Théo',    'theo',    'paris',    interval '15 days'),
    ('e0000000-0000-4000-8000-000000000003', 'Hugo',    'hugo',    'lyon',     interval '18 days'),
    ('e0000000-0000-4000-8000-000000000004', 'Manon',   'manon',   'lyon',     interval '12 days'),
    ('e0000000-0000-4000-8000-000000000005', 'Nora',    'nora',    'bordeaux', interval '20 days'),
    ('e0000000-0000-4000-8000-000000000006', 'Lucas',   'lucas',   'bordeaux', interval '14 days'),
    ('e0000000-0000-4000-8000-000000000007', 'Jade',    'jade',    'bordeaux', interval '9 days'),
    ('e0000000-0000-4000-8000-000000000008', 'Yanis',   'yanis',   'toulouse', interval '17 days'),
    ('e0000000-0000-4000-8000-000000000009', 'Léna',    'lena',    'toulouse', interval '11 days'),
    ('e0000000-0000-4000-8000-000000000010', 'Camille', 'camille', 'nantes',   interval '16 days'),
    ('e0000000-0000-4000-8000-000000000011', 'Sacha',   'sacha',   'nantes',   interval '10 days'),
    ('e0000000-0000-4000-8000-000000000012', 'Mathis',  'mathis',  'lille',    interval '13 days'),
    ('e0000000-0000-4000-8000-000000000013', 'Zoé',     'zoe',     'lille',    interval '8 days')
  ) as v(id, prenom, adresse, campus, inscrit);

  -- 4. Les annonces (le campus est posé par la base, d'après l'auteur)
  insert into public.annonces (auteur, type, categorie, titre, description, exemple, cree_le, modifie_le)
  select v.auteur::uuid, v.type, v.categorie, v.titre, v.description, true, now() - v.age, now() - v.age
  from (values
    -- Paris
    ('e0000000-0000-4000-8000-000000000001', 'propose', 'photo', 'Portraits pro pour ton profil LinkedIn 📸',
     'J''ai un reflex et un petit kit de lumière : je fais des portraits nets pour ton profil, ton CV ou ton book. Séance de 30 minutes au campus, retouches légères comprises.', interval '2 days 3 hours'),
    ('e0000000-0000-4000-8000-000000000002', 'cherche', 'dev', 'Un coup de main sur mon portfolio en React',
     'Mon site de portfolio plante dès que j''ajoute une galerie d''images. Je cherche quelqu''un à l''aise avec React pour une heure de débogage. En échange, je peux t''aider en motion design.', interval '5 hours'),
    ('e0000000-0000-4000-8000-000000000001', 'cherche', 'logement-coloc', 'Je cherche une coloc dans l''est parisien dès février',
     'Étudiante en deuxième année, calme et organisée. Budget autour de 700 € charges comprises, idéalement à moins de 30 minutes du campus. Je cuisine volontiers pour toute la coloc !', interval '6 days'),
    ('e0000000-0000-4000-8000-000000000002', 'propose', 'video', 'Aftermovie de ta soirée d''asso',
     'Je monte vos rushs de soirée ou d''événement en un aftermovie d''une à deux minutes, avec musique, rythme et titres. Compte une semaine environ.', interval '11 days'),
    -- Lyon
    ('e0000000-0000-4000-8000-000000000003', 'propose', 'community-management', 'Je fais vivre les réseaux de ton BDE pendant un mois',
     'Calendrier de publications, visuels et stories : je m''occupe du compte de ton asso pendant un mois. J''ai déjà géré celui de mon ancien lycée, avec de bons retours.', interval '1 day 4 hours'),
    ('e0000000-0000-4000-8000-000000000004', 'cherche', 'covoiturage', 'Covoit'' Lyon – Grenoble le vendredi soir',
     'Je rentre chez moi presque tous les week-ends. Je cherche quelqu''un qui fait le trajet le vendredi vers 18 h : je participe à l''essence et à la playlist 🎶', interval '3 days'),
    ('e0000000-0000-4000-8000-000000000003', 'cherche', 'photo', 'Photographe pour le gala de notre asso',
     'Notre gala a lieu le 6 décembre. On cherche quelqu''un pour couvrir la soirée de 20 h à minuit. En échange : ta place offerte et un coup de main sur tes réseaux.', interval '8 days'),
    ('e0000000-0000-4000-8000-000000000004', 'propose', 'autre', 'Cours d''anglais contre cours de guitare',
     'Je suis bilingue et je peux t''aider à préparer un oral ou le TOEIC. En retour, j''aimerais apprendre les bases de la guitare. Une heure par semaine, ça te dit ?', interval '13 days'),
    -- Bordeaux
    ('e0000000-0000-4000-8000-000000000005', 'propose', 'dev', 'Je crée le site vitrine de ton projet',
     'Next.js, design soigné, mise en ligne comprise. Idéal pour un projet de fin d''année ou une asso. On en parle autour d''un café à la cafét'' ?', interval '1 day'),
    ('e0000000-0000-4000-8000-000000000006', 'cherche', 'video', 'Quelqu''un pour filmer notre court-métrage',
     'On tourne un court-métrage de dix minutes sur deux week-ends en janvier. Il nous manque une personne à l''aise avec une caméra et un stabilisateur. Repas fournis sur le tournage !', interval '4 days'),
    ('e0000000-0000-4000-8000-000000000007', 'propose', 'photo', 'Shooting produits pour ta marque',
     'Fond blanc, lumière douce, retouches comprises : je photographie tes créations (bijoux, vêtements, céramique) pour ta boutique ou tes réseaux.', interval '7 days'),
    ('e0000000-0000-4000-8000-000000000006', 'cherche', 'logement-coloc', 'Sous-location d''une chambre de janvier à mars',
     'Je pars en stage pour trois mois et je cherche une chambre meublée près du tram, de janvier à mars. Budget 500 € au maximum, je suis quelqu''un de discret.', interval '12 days'),
    -- Toulouse
    ('e0000000-0000-4000-8000-000000000008', 'propose', 'covoiturage', 'Covoit'' Toulouse – Montpellier le dimanche',
     'Je fais l''aller-retour presque chaque week-end, départ le dimanche vers 17 h. Trois places libres, on partage les frais d''essence.', interval '20 hours'),
    ('e0000000-0000-4000-8000-000000000009', 'cherche', 'community-management', 'Quelqu''un pour lancer le TikTok de notre troupe',
     'Notre asso de théâtre veut se lancer sur TikTok. On cherche une personne créative pour imaginer les premiers formats. En échange, des places pour tous nos spectacles 🎭', interval '5 days'),
    ('e0000000-0000-4000-8000-000000000008', 'cherche', 'dev', 'Aide pour un bot Discord en Python',
     'Je code un petit bot pour le serveur de ma promo et je bloque sur les commandes. Une heure avec quelqu''un qui connaît la bibliothèque Discord pour Python me sauverait.', interval '9 days'),
    ('e0000000-0000-4000-8000-000000000009', 'propose', 'video', 'Sous-titres et montage pour tes réels',
     'Je sous-titre et je rythme tes vidéos verticales pour qu''elles soient regardées jusqu''au bout. Rendu en 48 h, deux allers-retours de corrections compris.', interval '14 days'),
    -- Nantes
    ('e0000000-0000-4000-8000-000000000010', 'propose', 'photo', 'Photos de CV et de profil, entre deux cours',
     'Fond neutre et bonne lumière : je fais tes photos pour ton CV ou ton badge en dix minutes, directement au campus. Tu choisis tes deux préférées.', interval '2 days'),
    ('e0000000-0000-4000-8000-000000000011', 'cherche', 'covoiturage', 'Une place pour le Hellfest à Clisson',
     'Je cherche une place dans une voiture pour le festival en juin. Je partage l''essence, je ramène le goûter et je ne critique jamais la musique du conducteur.', interval '6 days 5 hours'),
    ('e0000000-0000-4000-8000-000000000010', 'cherche', 'autre', 'Quelqu''un pour relire mon mémoire',
     'Mon mémoire fait une quarantaine de pages et je cherche une relecture attentive de l''orthographe et de la structure. En échange, je t''aide sur la mise en page de tes dossiers.', interval '10 days'),
    ('e0000000-0000-4000-8000-000000000011', 'propose', 'community-management', 'Une stratégie Instagram pour ton projet perso',
     'On fait le point ensemble sur ton compte : ligne éditoriale, rythme de publication, idées de formats. Une heure d''échange, et je te laisse un plan simple pour le mois.', interval '15 days'),
    -- Lille
    ('e0000000-0000-4000-8000-000000000012', 'propose', 'logement-coloc', 'Une chambre libre dans notre coloc',
     'Coloc de trois étudiants près de la gare, chambre de 12 m² meublée, 420 € charges comprises. Libre dès le 1er janvier, on aime les soirées jeux de société.', interval '1 day 8 hours'),
    ('e0000000-0000-4000-8000-000000000013', 'cherche', 'photo', 'Photographe pour mon premier book',
     'Je débute comme mannequin et je cherche quelqu''un pour un shooting en extérieur, en lumière naturelle. Je peux poser pour ton portfolio en échange.', interval '3 days 6 hours'),
    ('e0000000-0000-4000-8000-000000000012', 'cherche', 'video', 'Monteur pour la vidéo de pitch de notre start-up',
     'Projet étudiant incubé à l''école : il nous faut une vidéo d''une minute pour notre pitch. Les rushs sont déjà tournés, il reste le montage et le son.', interval '8 days 2 hours'),
    ('e0000000-0000-4000-8000-000000000013', 'propose', 'autre', 'Aide en maths et en stats pour tes partiels',
     'Je suis à l''aise en statistiques et en compta. Je te propose des séances d''une heure avant les partiels, contre un coup de main sur une vidéo.', interval '16 days')
  ) as v(auteur, type, categorie, titre, description, age);

  -- Ton annonce à Bordeaux, puis les 3 demandes reçues dessus
  insert into public.annonces (auteur, type, categorie, titre, description, exemple, cree_le, modifie_le)
  values (proprietaire, 'propose', 'photo', 'Photos de tes soirées étudiantes 📸',
          'J''ai un reflex et un flash : je couvre vos soirées, galas et anniversaires. Une sélection de photos retouchées, livrée sous 48 h.',
          true, now() - interval '3 days', now() - interval '3 days')
  returning id into mienne;

  insert into public.demandes (annonce, demandeur, message)
  values
    (mienne, 'e0000000-0000-4000-8000-000000000005',
     'Salut ! On organise la soirée de Noël de notre promo le 13 décembre, tu serais dispo pour quelques photos ? Je peux te faire un site portfolio en échange.'),
    (mienne, 'e0000000-0000-4000-8000-000000000006',
     'Hello, j''aurais besoin de photos de plateau pendant le tournage de notre court-métrage en janvier. Ça te tente ?'),
    (mienne, 'e0000000-0000-4000-8000-000000000007',
     'Coucou ! Je fais aussi de la photo : ça te dirait qu''on couvre le prochain gala ensemble ?');
end;
$$;
