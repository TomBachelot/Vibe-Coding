-- Lot E (audit de sécurité) : la vérification « contact accepté » quitte l'API.
-- Avant : public.contact_accepte(autre) était appelable par tout compte connecté (/rest/v1/rpc/contact_accepte),
-- signalé par l'outil de sécurité de Supabase. Elle ne servait qu'à la règle « Coordonnées après accord ».
-- Après : elle vit dans un schéma privé, que l'API (PostgREST) n'expose pas ; la règle l'appelle toujours.
-- Rien n'est supprimé ni transformé dans les données : une fonction déplacée, une règle recréée à l'identique.

create schema if not exists prive;
revoke all on schema prive from public, anon, authenticated;
-- La règle des coordonnées est évaluée avec les droits du compte connecté : il doit pouvoir entrer dans le schéma
grant usage on schema prive to authenticated;

-- Y a-t-il une demande acceptée entre moi et cette personne ? Lit les demandes avec les droits de la base, pour la
-- seule personne connectée (même définition qu'en C5).
create function prive.contact_accepte(autre uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.demandes d
    where d.statut = 'acceptee'
      and ((d.demandeur = auth.uid() and d.destinataire = autre) or (d.destinataire = auth.uid() and d.demandeur = autre))
  )
$$;

revoke execute on function prive.contact_accepte(uuid) from public, anon;
grant execute on function prive.contact_accepte(uuid) to authenticated;

-- Règle d'or 1 : même règle, qui appelle la fonction privée
drop policy "Coordonnées après accord" on public.coordonnees;
create policy "Coordonnées après accord"
  on public.coordonnees for select
  to authenticated
  using (prive.contact_accepte(id));

drop function public.contact_accepte(uuid);
