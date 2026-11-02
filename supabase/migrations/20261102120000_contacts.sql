-- Lot C (palier 1) : coordonnées, demandes de contact, accord, notifications, suppression du compte.
-- Les règles de chaque table sont dans cette migration (fiche, « Partout »). Les trois règles d'or :
--   1. coordonnées visibles par leur propriétaire, ou par l'autre personne d'une demande acceptée ;
--   2. chacun ne modifie que ses propres contenus ;
--   3. une demande (et son message) n'est lisible que par ses deux participants.

-- C1 : préférences du compte, à part du profil public (qui reste prénom seul) : « apparaître dans les
-- suggestions » (oui par défaut). Lues et modifiées par leur seul propriétaire ; la présélection du palier 3
-- les lira dans la base.
create table public.preferences (
  id uuid primary key references auth.users (id) on delete cascade,
  suggestions boolean not null default true
);

alter table public.preferences enable row level security;
revoke all on public.preferences from anon, authenticated;
grant select on public.preferences to authenticated;
grant update (suggestions) on public.preferences to authenticated;

create policy "Mes préférences"
  on public.preferences for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Modifier mes préférences"
  on public.preferences for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- C1 : coordonnées, dans une table à part. L'email vient du compte (recopié par la base), le téléphone est
-- facultatif : un mobile français, 06 ou 07, écrit 0612345678 ou +33612345678 (l'appli retire les espaces).
create table public.coordonnees (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  telephone text check (telephone ~ '^(0[67][0-9]{8}|\+33[67][0-9]{8})$'),
  modifie_le timestamptz not null default now()
);

alter table public.coordonnees enable row level security;
revoke all on public.coordonnees from anon, authenticated;
grant select on public.coordonnees to authenticated;
grant update (telephone) on public.coordonnees to authenticated;

-- C2 : demandes de contact. Le destinataire est l'auteur de l'annonce, posé par la base. Une seule demande par
-- personne et par annonce, même après un refus. Message de 1 à 500 caractères, sans coordonnées (elles passent
-- par l'accord, jamais par le message).
create table public.demandes (
  id uuid primary key default gen_random_uuid(),
  annonce uuid not null references public.annonces (id) on delete cascade,
  demandeur uuid not null default auth.uid() references public.profils (id) on delete cascade,
  destinataire uuid not null references public.profils (id) on delete cascade,
  message text not null check (
    char_length(message) between 1 and 500
    and message = btrim(message, e' \t\r\n')
    and message !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]'
    and not public.contient_coordonnees(message)
  ),
  statut text not null default 'en_attente' check (statut in ('en_attente', 'acceptee', 'refusee')),
  -- Notifications (C6) : la demande est-elle vue par celui qu'elle concerne ?
  vue_par_destinataire boolean not null default false,
  vue_par_demandeur boolean not null default true,
  cree_le timestamptz not null default now(),
  repondue_le timestamptz,
  constraint une_demande_par_annonce unique (annonce, demandeur)
);

create index demandes_demandeur on public.demandes (demandeur);
create index demandes_destinataire on public.demandes (destinataire);

alter table public.demandes enable row level security;
revoke all on public.demandes from anon, authenticated;
grant select on public.demandes to authenticated;
grant insert (annonce, message) on public.demandes to authenticated;
grant update (statut, vue_par_destinataire, vue_par_demandeur) on public.demandes to authenticated;

-- Règle d'or 3 : seuls les deux participants lisent la demande
create policy "Demandes lisibles par leurs deux participants"
  on public.demandes for select
  to authenticated
  using ((select auth.uid()) in (demandeur, destinataire));

create policy "Demander le contact en mon nom"
  on public.demandes for insert
  to authenticated
  with check (demandeur = (select auth.uid()) and statut = 'en_attente');

-- Ce que chacun peut changer est contrôlé par le déclencheur controler_demande
create policy "Répondre ou marquer comme vue"
  on public.demandes for update
  to authenticated
  using ((select auth.uid()) in (demandeur, destinataire))
  with check ((select auth.uid()) in (demandeur, destinataire));

-- Avant l'enregistrement d'une demande : l'annonce existe et est ouverte, ce n'est pas la sienne ; le
-- destinataire est son auteur. Lit l'annonce avec les droits de la base (règles vérifiées ici même).
create function public.preparer_demande()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  a record;
begin
  select auteur, statut into a from public.annonces where id = new.annonce;
  if not found or a.statut <> 'ouverte' then
    raise exception 'Cette annonce n''est plus ouverte.' using errcode = 'check_violation';
  end if;
  if a.auteur = new.demandeur then
    raise exception 'Tu ne peux pas demander le contact sur ta propre annonce.' using errcode = 'check_violation';
  end if;
  new.destinataire := a.auteur;
  new.statut := 'en_attente';
  new.vue_par_destinataire := false;
  new.vue_par_demandeur := true;
  new.cree_le := now();
  new.repondue_le := null;
  return new;
end;
$$;

-- Avant une modification : le destinataire répond une seule fois (acceptée ou refusée) et coche « vue » pour
-- lui ; le demandeur ne coche que « vue » pour lui. Une acceptation prévient le demandeur (notification).
create function public.controler_demande()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  moi uuid := auth.uid();
begin
  if moi is null then
    return new;
  end if;
  if new.statut is distinct from old.statut then
    if moi <> old.destinataire or old.statut <> 'en_attente' or new.statut not in ('acceptee', 'refusee') then
      raise exception 'Seul le destinataire répond, une seule fois.' using errcode = 'insufficient_privilege';
    end if;
    new.repondue_le := now();
    if new.statut = 'acceptee' then
      new.vue_par_demandeur := false;
    end if;
  end if;
  if new.vue_par_destinataire is distinct from old.vue_par_destinataire and (moi <> old.destinataire or not new.vue_par_destinataire) then
    raise exception 'Notification d''un autre compte.' using errcode = 'insufficient_privilege';
  end if;
  if new.vue_par_demandeur is distinct from old.vue_par_demandeur and new.statut is not distinct from old.statut
     and (moi <> old.demandeur or not new.vue_par_demandeur) then
    raise exception 'Notification d''un autre compte.' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

revoke execute on function public.preparer_demande() from public, anon, authenticated;
revoke execute on function public.controler_demande() from public, anon, authenticated;

create trigger preparer_demande
  before insert on public.demandes
  for each row execute function public.preparer_demande();

create trigger controler_demande
  before update on public.demandes
  for each row execute function public.controler_demande();

-- C5 (règle d'or 1) : y a-t-il une demande acceptée entre moi et cette personne ? Lit les demandes avec les
-- droits de la base, pour la seule personne connectée.
create function public.contact_accepte(autre uuid)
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

revoke execute on function public.contact_accepte(uuid) from public, anon;
grant execute on function public.contact_accepte(uuid) to authenticated;

create policy "Mes coordonnées"
  on public.coordonnees for select
  to authenticated
  using (id = (select auth.uid()));

create policy "Coordonnées après accord"
  on public.coordonnees for select
  to authenticated
  using (public.contact_accepte(id));

create policy "Modifier mon téléphone"
  on public.coordonnees for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- Coordonnées et préférences créées à l'inscription, et email tenu à jour si l'adresse du compte change
create function public.creer_coordonnees()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.coordonnees (id, email) values (new.id, coalesce(new.email, ''));
    insert into public.preferences (id) values (new.id);
  elsif new.email is distinct from old.email then
    update public.coordonnees set email = coalesce(new.email, ''), modifie_le = now() where id = new.id;
  end if;
  return new;
end;
$$;

revoke execute on function public.creer_coordonnees() from public, anon, authenticated;

create trigger creer_coordonnees
  after insert or update of email on auth.users
  for each row execute function public.creer_coordonnees();

-- Comptes déjà inscrits : leurs coordonnées et préférences sont créées (rien n'est modifié ni supprimé)
insert into public.coordonnees (id, email)
select id, coalesce(email, '') from auth.users
on conflict (id) do nothing;
insert into public.preferences (id)
select id from auth.users
on conflict (id) do nothing;

-- C3 : mes demandes, reçues et envoyées, avec le titre de l'annonce (même pourvue), le prénom de l'autre et le
-- sens. Réservé à la personne connectée : ne renvoie que les demandes dont elle est participante.
create function public.mes_demandes()
returns table (
  id uuid,
  annonce uuid,
  titre text,
  categorie text,
  type text,
  statut_annonce text,
  recue boolean,
  autre uuid,
  prenom_autre text,
  message text,
  statut text,
  nouvelle boolean,
  cree_le timestamptz,
  repondue_le timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.annonce, a.titre, a.categorie, a.type, a.statut,
         d.destinataire = auth.uid() as recue,
         case when d.destinataire = auth.uid() then d.demandeur else d.destinataire end as autre,
         p.prenom as prenom_autre,
         d.message, d.statut,
         case when d.destinataire = auth.uid() then not d.vue_par_destinataire else not d.vue_par_demandeur end as nouvelle,
         d.cree_le, d.repondue_le
  from public.demandes d
  join public.annonces a on a.id = d.annonce
  join public.profils p on p.id = case when d.destinataire = auth.uid() then d.demandeur else d.destinataire end
  where auth.uid() in (d.demandeur, d.destinataire)
  order by d.cree_le desc
$$;

revoke execute on function public.mes_demandes() from public, anon;
grant execute on function public.mes_demandes() to authenticated;

-- C6 : nombre de notifications (demandes reçues pas encore vues, acceptations pas encore vues). Lit avec les
-- droits de la personne connectée (RLS des demandes).
create function public.nombre_notifications()
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::integer from public.demandes d
  where (d.destinataire = auth.uid() and not d.vue_par_destinataire and d.statut = 'en_attente')
     or (d.demandeur = auth.uid() and d.statut = 'acceptee' and not d.vue_par_demandeur)
$$;

revoke execute on function public.nombre_notifications() from public, anon;
grant execute on function public.nombre_notifications() to authenticated;

-- C7 : supprimer mon compte. Supprime le compte de la personne connectée, et rien d'autre ; la base efface en
-- cascade son profil, ses coordonnées, ses annonces et ses demandes (envoyées et reçues).
create function public.supprimer_mon_compte()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Connexion requise.' using errcode = 'insufficient_privilege';
  end if;
  delete from auth.users where id = auth.uid();
end;
$$;

revoke execute on function public.supprimer_mon_compte() from public, anon;
grant execute on function public.supprimer_mon_compte() to authenticated;
