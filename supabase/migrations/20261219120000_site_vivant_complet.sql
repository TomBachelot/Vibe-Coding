-- Site vivant complet (17/12, accord de Tom après alerte) : l'appli bien remplie pour la présentation.
--   1. Avis d'exemple : une colonne « exemple » sur les avis (jamais modifiable par un compte : elle n'est pas dans
--      les colonnes qu'un compte peut écrire), renvoyée par avis_publics pour afficher la pastille « Exemple ».
--      La règle « aucun avis n'est jamais créé par un script » devient : seuls des avis « exemple », entre profils
--      d'exemple, sont créés par une migration ; ils partent avec eux au lot J1.
--      Les profils d'exemple ont tous reçu un avis « exemple » : leur page publique porte donc la pastille.
--   2. Compte de démo de Léa : ses 7 annonces en double des répétitions sont effacées (avec leurs demandes,
--      invitations et messages) ; on garde la dernière et sa demande acceptée, sans les messages « (tour N) ».
--   3. Les 13 profils d'exemple reçoivent des compétences ; 7 annonces d'exemple de plus à Bordeaux ; 13 échanges
--      acceptés entre profils d'exemple du même campus, avec quelques messages et des avis « exemple ».
-- Aucun vrai compte n'est touché (ni le tien, ni les autres) ; tout passe par les règles de la base (campus,
-- coordonnées, doublons, 10 annonces ouvertes). Sur une base sans profils d'exemple (base de test), la partie 3
-- ne fait rien.

-- 1. Avis d'exemple
alter table public.avis add column exemple boolean not null default false;

drop function public.avis_publics(uuid);

create function public.avis_publics(profil uuid)
returns table (note smallint, commentaire text, prenom_auteur text, cree_le timestamptz, exemple boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select a.note, a.commentaire, p.prenom, a.cree_le, a.exemple
    from public.avis a
    join public.profils p on p.id = a.auteur
   where a.cible = profil
   order by a.cree_le desc
   limit 100
$$;

revoke execute on function public.avis_publics(uuid) from public;
grant execute on function public.avis_publics(uuid) to anon, authenticated;

do $$
declare
  lea uuid;
  gardee constant uuid := '5740a537-46cc-4e48-8f88-f4e50bf8ab5c';
  e record;
  a uuid;
  d uuid;
  m uuid;
  i integer;
begin
  -- 2. Compte de démo de Léa
  select u.id into lea from auth.users u where u.email = 'trokeo-demo-lea@mail-esp.com';
  if lea is not null and exists (select 1 from public.annonces where id = gardee and auteur = lea) then
    delete from public.annonces
     where auteur = lea
       and id <> gardee
       and statut = 'pourvue'
       and titre = 'Je cherche un photographe pour le gala de mon asso';
    delete from public.messages m
     using public.demandes dd
     where m.demande = dd.id
       and dd.annonce = gardee
       and m.texte ~ '\(tour [^)]*\)$';
  end if;

  -- 3. Les profils d'exemple
  if (select count(*) from auth.users u
       where u.id::text like 'e0000000-0000-4000-8000-0000000000%'
         and u.raw_app_meta_data ->> 'exemple' = 'true') < 13 then
    raise notice 'Pas de profils d''exemple : remplissage ignoré.';
    return;
  end if;

  -- Compétences (seulement si le profil n'en a pas)
  update public.profils p
     set competences = v.c
    from (values
      ('e0000000-0000-4000-8000-000000000001', array['Photographie portrait', 'Retouche photo', 'Lightroom', 'Éclairage studio']),
      ('e0000000-0000-4000-8000-000000000002', array['Montage vidéo', 'Premiere Pro', 'Tournage événementiel', 'Motion design']),
      ('e0000000-0000-4000-8000-000000000003', array['Community management', 'Instagram', 'Canva', 'Rédaction web', 'Organisation d''événements']),
      ('e0000000-0000-4000-8000-000000000004', array['Anglais courant', 'Guitare', 'Pédagogie', 'Traduction']),
      ('e0000000-0000-4000-8000-000000000005', array['Développement web', 'HTML et CSS', 'WordPress', 'UX design', 'Figma']),
      ('e0000000-0000-4000-8000-000000000006', array['Réalisation', 'Écriture de scénario', 'Gestion de projet', 'Espagnol']),
      ('e0000000-0000-4000-8000-000000000007', array['Photographie produit', 'Retouche photo', 'Photoshop', 'Direction artistique']),
      ('e0000000-0000-4000-8000-000000000008', array['Python', 'JavaScript', 'Bots Discord', 'Permis B']),
      ('e0000000-0000-4000-8000-000000000009', array['Montage vidéo', 'Sous-titrage', 'CapCut', 'TikTok', 'Théâtre']),
      ('e0000000-0000-4000-8000-000000000010', array['Photographie portrait', 'Relecture', 'Rédaction', 'Lightroom']),
      ('e0000000-0000-4000-8000-000000000011', array['Stratégie Instagram', 'Community management', 'Canva', 'Photographie mobile']),
      ('e0000000-0000-4000-8000-000000000012', array['Entrepreneuriat', 'Pitch', 'Gestion de projet', 'Excel']),
      ('e0000000-0000-4000-8000-000000000013', array['Mathématiques', 'Statistiques', 'Comptabilité', 'Excel', 'Soutien scolaire'])
    ) as v(id, c)
   where p.id = v.id::uuid
     and p.competences = '{}';

  -- 7 annonces d'exemple de plus à Bordeaux (Nora, Lucas, Jade), tous les univers couverts
  insert into public.annonces (auteur, type, categorie, univers, titre, description, exemple, cree_le, modifie_le)
  select v.auteur::uuid, v.type, v.categorie, v.univers, v.titre, v.description, true, now() - v.age, now() - v.age
    from (values
      ('e0000000-0000-4000-8000-000000000005', 'propose', 'community-management', null, 'J''anime la page Instagram de ton asso',
       'Je prépare un calendrier de posts, des visuels sur Canva et des stories pour tes événements. Idéal pour une asso qui démarre ou un BDE débordé.', interval '4 days 2 hours'),
      ('e0000000-0000-4000-8000-000000000005', 'cherche', 'logement-coloc', null, 'Une colocataire pour un T3 près de la Victoire',
       'Chambre lumineuse dans un T3 calme, à dix minutes à pied du tram. Loyer autour de 450 € charges comprises, à partir de février.', interval '2 days 5 hours'),
      ('e0000000-0000-4000-8000-000000000006', 'propose', 'covoiturage', null, 'Covoit'' Bordeaux – Toulouse le vendredi soir',
       'Je rentre presque chaque vendredi vers 18 h et je reviens le dimanche soir. Trois places libres, on partage l''essence et le péage.', interval '3 days 1 hour'),
      ('e0000000-0000-4000-8000-000000000006', 'propose', 'video', null, 'Je monte ta vidéo de présentation en 48 h',
       'Vidéo de projet, de candidature ou de pitch : je fais le montage, la musique libre de droits et les sous-titres. Tu choisis le format, vertical ou horizontal.', interval '1 day 4 hours'),
      ('e0000000-0000-4000-8000-000000000006', 'propose', 'autre', 'Langues', 'Conversation en espagnol contre un coup de main sur Figma',
       'Je suis bilingue espagnol : je te propose une heure de conversation par semaine, contre quelques conseils pour prendre en main Figma.', interval '8 days'),
      ('e0000000-0000-4000-8000-000000000007', 'cherche', 'autre', 'Musique', 'Une chanteuse pour notre groupe de fin d''année',
       'Notre groupe de reprises pop joue au gala de printemps. Il nous manque une voix : répétitions le mardi soir au campus, ambiance détendue.', interval '5 days 3 hours'),
      ('e0000000-0000-4000-8000-000000000007', 'cherche', 'dev', null, 'Une petite boutique en ligne pour mes tirages photo',
       'Je vends des tirages de mes photos de voyage et j''aimerais une boutique simple, avec paiement en ligne. Je t''offre un shooting en échange.', interval '6 days 6 hours')
    ) as v(auteur, type, categorie, univers, titre, description, age)
   where not exists (select 1 from public.annonces x where x.auteur = v.auteur::uuid and x.titre = v.titre);

  -- Échanges acceptés entre profils d'exemple : demande, messages (le 1er par la personne qui a accepté), avis
  for e in
    select * from (values
      -- Paris
      ('e0000000-0000-4000-8000-000000000002', 'e0000000-0000-4000-8000-000000000001', 'Portraits pro pour ton profil LinkedIn 📸', 12,
       'Salut Inès ! J''aurais besoin d''un portrait propre pour mon profil LinkedIn avant mes candidatures de stage. Tu aurais un créneau ?',
       array['Avec plaisir ! Jeudi midi devant la bibliothèque, ça te va ?', 'Parfait, j''apporte une chemise.', 'Les photos sont prêtes, je te les envoie ce soir.'],
       5, 'Super séance, rapide et détendue. Mes portraits sont nickel, je recommande !', 5, 'À l''heure, souriant et très facile à photographier.'),
      ('e0000000-0000-4000-8000-000000000001', 'e0000000-0000-4000-8000-000000000002', 'Aftermovie de ta soirée d''asso', 9,
       'Hello Théo, notre asso organise une soirée le mois prochain : tu pourrais faire l''aftermovie ?',
       array['Carrément ! Donne-moi la date et le lieu.', 'Le 6, au foyer, à partir de 21 h.'],
       5, 'Aftermovie livré en trois jours, tout le bureau l''a adoré.', 4, 'Soirée bien organisée, consignes claires. Merci !'),
      -- Lyon
      ('e0000000-0000-4000-8000-000000000004', 'e0000000-0000-4000-8000-000000000003', 'Je fais vivre les réseaux de ton BDE pendant un mois', 10,
       'Coucou Hugo ! Mon asso de musique a besoin d''un coup de boost sur Instagram, ton offre m''intéresse.',
       array['Top ! On fait un point de vingt minutes demain pour caler le planning ?', 'Oui, au café du campus à midi.'],
       5, 'Des posts réguliers et soignés : on a doublé nos abonnés en un mois.', 5, 'Très réactive pour valider les contenus, un plaisir.'),
      ('e0000000-0000-4000-8000-000000000003', 'e0000000-0000-4000-8000-000000000004', 'Cours d''anglais contre cours de guitare', 7,
       'Salut Manon, je veux progresser en anglais avant mon semestre à l''étranger. Je joue un peu de guitare !',
       array['Génial, on commence mardi ? Une heure chacun.', 'Ça marche, je ramène ma guitare.'],
       5, 'Patiente et pédagogue, mon oral a vraiment progressé.', 4, 'Bons conseils à la guitare, toujours ponctuel.'),
      -- Bordeaux
      ('e0000000-0000-4000-8000-000000000005', 'e0000000-0000-4000-8000-000000000007', 'Shooting produits pour ta marque', 9,
       'Salut Jade ! Je lance une petite marque de bougies, j''aurais besoin de photos pour ma boutique en ligne.',
       array['Avec plaisir ! En lumière naturelle, samedi après-midi ?', 'Parfait, j''apporte une dizaine de bougies.', 'Les retouches sont finies, tu vas adorer.'],
       5, 'Des photos magnifiques, livrées en deux jours. Ma boutique a enfin de l''allure.', 5, 'Produits prêts et idées claires : séance très agréable.'),
      ('e0000000-0000-4000-8000-000000000006', 'e0000000-0000-4000-8000-000000000005', 'Je crée le site vitrine de ton projet', 8,
       'Hello Nora, il nous faudrait une page simple pour présenter notre court-métrage et l''équipe.',
       array['Bonne idée ! Envoie-moi l''affiche et le résumé, je te fais une maquette.', 'C''est envoyé, merci beaucoup !'],
       5, 'Site clair et beau, en ligne en une semaine. Merci Nora !', 4, 'Textes et visuels fournis à temps, projet très sympa.'),
      ('e0000000-0000-4000-8000-000000000007', 'e0000000-0000-4000-8000-000000000006', 'Quelqu''un pour filmer notre court-métrage', 6,
       'Coucou Lucas ! Je fais surtout de la photo, mais je peux filmer et faire les photos de plateau en même temps.',
       array['Parfait ! Tournage samedi et dimanche au parc Bordelais, ça te va ?', 'Je bloque le week-end.'],
       5, 'Très à l''aise sur le plateau, et les photos de tournage sont superbes.', 5, 'Tournage bien préparé, équipe adorable.'),
      -- Toulouse
      ('e0000000-0000-4000-8000-000000000009', 'e0000000-0000-4000-8000-000000000008', 'Covoit'' Toulouse – Montpellier le dimanche', 11,
       'Salut Yanis ! Il te reste une place dimanche prochain ? Je participe à l''essence bien sûr.',
       array['Oui ! Départ à 17 h devant le campus.', 'Top, à dimanche !'],
       5, 'Conduite prudente et bonne playlist, je referai le trajet avec plaisir.', 5, 'Ponctuelle et de très bonne compagnie.'),
      ('e0000000-0000-4000-8000-000000000008', 'e0000000-0000-4000-8000-000000000009', 'Sous-titres et montage pour tes réels', 6,
       'Hello Léna, je lance une chaîne sur le code et j''aimerais des réels sous-titrés.',
       array['Avec plaisir, envoie-moi tes rushs !', 'C''est parti, merci !'],
       4, 'Montage dynamique et sous-titres sans faute, merci !', 5, 'Des rushs bien rangés, ça facilite tout.'),
      -- Nantes
      ('e0000000-0000-4000-8000-000000000011', 'e0000000-0000-4000-8000-000000000010', 'Photos de CV et de profil, entre deux cours', 9,
       'Coucou Camille ! Il me faudrait une photo pro pour mon CV, tu as un créneau cette semaine ?',
       array['Oui, mercredi à 13 h dans le hall ?', 'Parfait, merci !'],
       5, 'Dix minutes chrono et une photo parfaite pour mon CV.', 5, 'Très sympa et à l''heure.'),
      ('e0000000-0000-4000-8000-000000000010', 'e0000000-0000-4000-8000-000000000011', 'Une stratégie Instagram pour ton projet perso', 6,
       'Salut Sacha ! Je lance un compte sur la photo de rue, j''aimerais tes conseils.',
       array['Avec plaisir ! On regarde ton compte ensemble jeudi ?', 'Génial, à jeudi.'],
       4, 'Conseils concrets et un calendrier de posts facile à suivre.', 5, 'Un projet plein d''idées, c''était chouette de l''aider.'),
      -- Lille
      ('e0000000-0000-4000-8000-000000000013', 'e0000000-0000-4000-8000-000000000012', 'Une chambre libre dans notre coloc', 13,
       'Bonjour Mathis ! La chambre m''intéresse à partir de janvier, je peux passer la visiter ?',
       array['Bien sûr ! Samedi à 11 h ?', 'Super, à samedi.', 'Ravi que ça te plaise, bienvenue dans la coloc !'],
       5, 'Visite bien organisée, coloc très accueillante.', 5, 'Sérieuse et sympa, on a hâte qu''elle emménage.'),
      ('e0000000-0000-4000-8000-000000000012', 'e0000000-0000-4000-8000-000000000013', 'Aide en maths et en stats pour tes partiels', 7,
       'Salut Zoé, je bloque sur les tests statistiques avant mon partiel, tu pourrais m''aider ?',
       array['Bien sûr, deux séances avant ton partiel ?', 'Parfait, merci beaucoup !'],
       5, 'Explications ultra claires, j''ai eu ma meilleure note du semestre.', 5, 'Motivé et très bien préparé à chaque séance.')
    ) as v(demandeur, auteur, titre, jours, message, messages, note_demandeur, avis_demandeur, note_auteur, avis_auteur)
  loop
    select x.id into a
      from public.annonces x
     where x.auteur = e.auteur::uuid and x.titre = e.titre and x.exemple and x.statut = 'ouverte';
    continue when a is null
               or exists (select 1 from public.demandes x where x.annonce = a and x.demandeur = e.demandeur::uuid);

    insert into public.demandes (annonce, demandeur, message)
    values (a, e.demandeur::uuid, e.message)
    returning id into d;

    update public.demandes
       set statut = 'acceptee',
           vue_par_destinataire = true,
           vue_par_demandeur = true,
           cree_le = now() - make_interval(days => e.jours),
           repondue_le = now() - make_interval(days => e.jours) + interval '3 hours'
     where id = d;

    for i in 1 .. cardinality(e.messages) loop
      insert into public.messages (demande, expediteur, texte)
      values (d, case when i % 2 = 1 then e.auteur::uuid else e.demandeur::uuid end, e.messages[i])
      returning id into m;
      update public.messages
         set lu = true,
             cree_le = now() - make_interval(days => e.jours) + make_interval(hours => 4 + i * 2)
       where id = m;
    end loop;

    insert into public.avis (demande, auteur, note, commentaire, exemple)
    values (d, e.demandeur::uuid, e.note_demandeur, e.avis_demandeur, true),
           (d, e.auteur::uuid, e.note_auteur, e.avis_auteur, true);
    update public.avis
       set cree_le = now() - make_interval(days => e.jours) + make_interval(days => 3)
     where demande = d;
  end loop;
end;
$$;
