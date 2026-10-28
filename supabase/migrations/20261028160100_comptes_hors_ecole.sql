-- Nettoyage demandé : les comptes d'essai créés avant la règle, jamais confirmés et hors @mail-esd.com, sont
-- supprimés (leur profil part avec eux). Les comptes confirmés et ceux de l'école ne sont pas touchés.
-- Sur une base neuve, cette migration ne supprime rien.
delete from auth.users
where email_confirmed_at is null
  and not (public.verifier_adresse_ecole(jsonb_build_object('user', jsonb_build_object('email', email))) = '{}'::jsonb);
