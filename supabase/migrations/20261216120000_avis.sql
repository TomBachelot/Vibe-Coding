-- Lot H (13/12) : les avis. Ajout seul : aucune donnée existante n'est modifiée ni supprimée, et aucun avis n'est
-- jamais créé par une migration ou un script (fiche : jamais de faux avis).
--   H1 : je ne note que l'autre personne d'une demande acceptée, une seule fois, de 1 à 5, avec un commentaire
--        facultatif de 300 caractères au plus (sans coordonnée : il s'affiche sur le profil public).
--   H2 : ni me noter moi-même, ni modifier ou supprimer l'avis d'un autre ; un avis publié ne change plus (règle
--        d'or 2 : personne ne peut toucher à un avis, pas même son auteur). Avis lisibles par tous sur le profil
--        public, par la fonction avis_publics (note, commentaire, prénom de l'auteur, date : rien d'autre).

create table public.avis (
  id uuid primary key default gen_random_uuid(),
  demande uuid not null references public.demandes (id) on delete cascade,
  auteur uuid not null default auth.uid() references public.profils (id) on delete cascade,
  -- L'autre personne de la demande, posée par la base (jamais choisie par l'auteur)
  cible uuid not null references public.profils (id) on delete cascade,
  note smallint not null check (note between 1 and 5),
  commentaire text check (
    commentaire is null or (
      char_length(commentaire) between 1 and 300
      and commentaire = btrim(commentaire, e' \t\r\n')
      and commentaire !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]'
      and not public.contient_coordonnees(commentaire)
    )
  ),
  cree_le timestamptz not null default now(),
  constraint un_avis_par_demande unique (demande, auteur),
  check (auteur <> cible)
);

create index avis_cible on public.avis (cible, cree_le desc);

alter table public.avis enable row level security;
revoke all on public.avis from anon, authenticated;
grant select on public.avis to authenticated;
grant insert (demande, note, commentaire) on public.avis to authenticated;

-- Lecture directe : l'auteur et la cible seulement (le profil public passe par avis_publics)
create policy "Avis donnés ou reçus"
  on public.avis for select
  to authenticated
  using (auteur = (select auth.uid()) or cible = (select auth.uid()));

-- Écrire en mon nom, sur une demande acceptée dont je suis participant (la cible est posée par le déclencheur)
create policy "Noter l'autre personne d'une demande acceptée"
  on public.avis for insert
  to authenticated
  with check (
    auteur = (select auth.uid())
    and exists (
      select 1 from public.demandes d
       where d.id = demande
         and d.statut = 'acceptee'
         and (select auth.uid()) in (d.demandeur, d.destinataire)
    )
  );

-- Aucune règle de modification ni de suppression : un avis publié ne change plus.

-- La cible est l'autre personne de la demande ; la date est celle du jour
create function public.preparer_avis()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
begin
  select demandeur, destinataire, statut into d from public.demandes where id = new.demande;
  if d is null or d.statut <> 'acceptee' or new.auteur not in (d.demandeur, d.destinataire) then
    raise exception 'On ne note que l''autre personne d''une demande acceptée.' using errcode = 'check_violation';
  end if;
  new.cible := case when new.auteur = d.demandeur then d.destinataire else d.demandeur end;
  new.cree_le := now();
  return new;
end;
$$;

revoke execute on function public.preparer_avis() from public, anon, authenticated;

create trigger preparer_avis
  before insert on public.avis
  for each row execute function public.preparer_avis();

-- Les avis reçus par un profil, pour sa page publique : lisibles par tous, même sans compte. Ni identifiant de
-- demande ni d'auteur : seulement la note, le commentaire, le prénom de l'auteur et la date.
create function public.avis_publics(profil uuid)
returns table (note smallint, commentaire text, prenom_auteur text, cree_le timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.note, a.commentaire, p.prenom, a.cree_le
    from public.avis a
    join public.profils p on p.id = a.auteur
   where a.cible = profil
   order by a.cree_le desc
   limit 100
$$;

revoke execute on function public.avis_publics(uuid) from public;
grant execute on function public.avis_publics(uuid) to anon, authenticated;
