-- Check-up du 17/12 (conseiller de performance de Supabase) : deux clés étrangères sans index. Supprimer un compte
-- efface ses avis donnés et ses invitations envoyées (on delete cascade) : sans index, la base parcourt toute la
-- table à chaque suppression. Migration qui ajoute seulement deux index : aucune donnée, aucune règle ne change.
create index if not exists avis_auteur on public.avis (auteur);
create index if not exists invitations_auteur on public.invitations (auteur);
