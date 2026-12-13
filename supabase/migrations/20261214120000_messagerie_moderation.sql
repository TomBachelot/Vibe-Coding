-- Lot F (palier 2) : la conversation après accord (F1 à F3), le signalement (F4), le masquage automatique (F5) et
-- la modération (F6). Les règles de chaque table sont dans cette migration (fiche, « Partout »).
-- Ajouts seulement : deux tables, une table privée, des fonctions ; rien n'est supprimé ni transformé.

-- F1 : participant d'une demande acceptée ? Lit la demande avec les droits de la base, pour la seule personne
-- connectée. Rangée dans le schéma privé (créé par l'audit, lot E) : l'API ne l'expose pas.
create function prive.participant_accepte(cible uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.demandes d
    where d.id = cible and d.statut = 'acceptee' and auth.uid() in (d.demandeur, d.destinataire)
  )
$$;

revoke execute on function prive.participant_accepte(uuid) from public, anon;
grant execute on function prive.participant_accepte(uuid) to authenticated;

-- F1-F2 : les messages d'une conversation. Elle n'existe qu'après l'accord ; chaque message fait 1 à 1 000
-- caractères (retours à la ligne permis, aucun autre caractère de contrôle). Les coordonnées sont permises ici :
-- après l'accord, les deux personnes les voient déjà. Un message ne se modifie ni ne se supprime ; seul son
-- destinataire le marque « lu » (badge, F3). Supprimer le compte ou la demande supprime la conversation.
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  demande uuid not null references public.demandes (id) on delete cascade,
  expediteur uuid not null default auth.uid() references public.profils (id) on delete cascade,
  texte text not null check (
    char_length(texte) between 1 and 1000
    and texte = btrim(texte, e' \t\r\n')
    and texte !~ '[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]'
  ),
  lu boolean not null default false,
  cree_le timestamptz not null default now()
);

create index messages_demande on public.messages (demande, cree_le);
create index messages_expediteur on public.messages (expediteur, cree_le);

alter table public.messages enable row level security;
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant insert (demande, texte) on public.messages to authenticated;
grant update (lu) on public.messages to authenticated;

-- Règle d'or 3 : seuls les deux participants d'une demande acceptée lisent la conversation
create policy "Conversation lisible par ses deux participants"
  on public.messages for select
  to authenticated
  using (prive.participant_accepte(demande));

create policy "Écrire en mon nom, après l'accord"
  on public.messages for insert
  to authenticated
  with check (expediteur = (select auth.uid()) and prive.participant_accepte(demande));

create policy "Marquer comme lu un message reçu"
  on public.messages for update
  to authenticated
  using (expediteur <> (select auth.uid()) and prive.participant_accepte(demande))
  with check (expediteur <> (select auth.uid()) and prive.participant_accepte(demande));

-- Avant l'envoi : l'expéditeur, la date et « non lu » sont posés par la base ; 20 messages par minute au plus
-- et par compte (anti-flood, même par requête directe)
create function public.preparer_message()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is not null then
    if new.lu or new.cree_le < now() - interval '1 minute' then
      raise exception 'Un message part non lu, à la date du jour.' using errcode = 'check_violation';
    end if;
    perform pg_advisory_xact_lock(hashtextextended('messages:' || auth.uid()::text, 0));
    if (select count(*) from public.messages m where m.expediteur = auth.uid() and m.cree_le > now() - interval '1 minute') >= 20 then
      raise exception 'Trop de messages en une minute : patiente un instant.' using errcode = 'check_violation';
    end if;
  end if;
  new.lu := false;
  new.cree_le := now();
  return new;
end;
$$;

-- Après l'envoi, « lu » ne revient jamais à « non lu »
create function public.controler_message()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.lu and not new.lu then
    raise exception 'Un message lu le reste.' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

revoke execute on function public.preparer_message() from public, anon, authenticated;
revoke execute on function public.controler_message() from public, anon, authenticated;

create trigger preparer_message
  before insert on public.messages
  for each row execute function public.preparer_message();

create trigger controler_message
  before update on public.messages
  for each row execute function public.controler_message();

-- F3 : messages non lus du compte connecté, par conversation (lit avec ses droits : RLS des messages)
create function public.messages_non_lus()
returns table (demande uuid, nombre integer)
language sql
stable
set search_path = ''
as $$
  select m.demande, count(*)::integer
  from public.messages m
  where m.expediteur <> auth.uid() and not m.lu
  group by m.demande
$$;

revoke execute on function public.messages_non_lus() from public, anon;
grant execute on function public.messages_non_lus() to authenticated;

-- F3 : temps réel. Les nouveaux messages sont publiés par Supabase Realtime, qui applique la RLS ci-dessus à
-- chaque abonné : Intrus n'en reçoit aucun. (La publication existe dans tout projet Supabase.)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.messages;
  end if;
end;
$$;

-- F6 : les modérateurs, dans le schéma privé (ni lisibles ni modifiables par l'API). Désigné par cette
-- migration : le 1er compte réel de Trokéo, celui de Tom (son choix, QCM du 13/12), reconnu sans écrire son adresse
-- dans le dépôt (même règle que la migration du site vivant). Sur une base sans compte réel : personne.
create table prive.moderateurs (
  compte uuid primary key references auth.users (id) on delete cascade,
  designe_le timestamptz not null default now()
);

alter table prive.moderateurs enable row level security;
revoke all on prive.moderateurs from public, anon, authenticated;

insert into prive.moderateurs (compte)
select u.id from auth.users u
where coalesce(u.raw_app_meta_data ->> 'exemple', '') <> 'true'
order by u.created_at
limit 1
on conflict (compte) do nothing;

create function prive.est_moderateur()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from prive.moderateurs where compte = auth.uid())
$$;

revoke execute on function prive.est_moderateur() from public, anon;
grant execute on function prive.est_moderateur() to authenticated;

-- Pour l'appli : afficher (ou non) l'écran de modération. La protection reste dans chaque fonction ci-dessous.
create function public.suis_moderateur()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select prive.est_moderateur()
$$;

revoke execute on function public.suis_moderateur() from public, anon;
grant execute on function public.suis_moderateur() to authenticated;

-- F4 : signalements. Un compte signale une annonce une seule fois, avec un motif de la liste fermée (6 motifs,
-- choix de Tom), seulement une annonce ouverte qu'il peut voir (son campus) et qui n'est pas la sienne. Chacun ne
-- lit que ses propres signalements ; le modérateur les voit par annonces_signalees().
create table public.signalements (
  id uuid primary key default gen_random_uuid(),
  annonce uuid not null references public.annonces (id) on delete cascade,
  auteur uuid not null default auth.uid() references public.profils (id) on delete cascade,
  motif text not null check (motif in ('spam', 'arnaque', 'harcelement', 'contenu-sexuel', 'coordonnees', 'autre')),
  cree_le timestamptz not null default now(),
  traite_le timestamptz,
  constraint un_signalement_par_compte unique (annonce, auteur)
);

create index signalements_annonce on public.signalements (annonce) where traite_le is null;
create index signalements_auteur on public.signalements (auteur);

alter table public.signalements enable row level security;
revoke all on public.signalements from anon, authenticated;
grant select on public.signalements to authenticated;
grant insert (annonce, motif) on public.signalements to authenticated;

create policy "Mes signalements"
  on public.signalements for select
  to authenticated
  using (auteur = (select auth.uid()));

-- La sous-requête lit les annonces avec les droits du compte (RLS) : il ne signale que ce qu'il voit
create policy "Signaler une annonce que je vois, en mon nom"
  on public.signalements for insert
  to authenticated
  with check (
    auteur = (select auth.uid())
    and traite_le is null
    and exists (
      select 1 from public.annonces a
      where a.id = annonce and a.statut = 'ouverte' and a.auteur <> (select auth.uid())
    )
  );

-- F5 : au 3e signalement non traité de comptes différents, l'annonce est masquée jusqu'à la décision du
-- modérateur. Écrit avec les droits de la base (« masquée » est interdite aux comptes).
create function public.masquer_si_signalee()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(distinct s.auteur) from public.signalements s where s.annonce = new.annonce and s.traite_le is null) >= 3 then
    update public.annonces set statut = 'masquee' where id = new.annonce and statut = 'ouverte';
  end if;
  return null;
end;
$$;

revoke execute on function public.masquer_si_signalee() from public, anon, authenticated;

create trigger masquer_si_signalee
  after insert on public.signalements
  for each row execute function public.masquer_si_signalee();

-- F6 : les annonces à modérer (signalées et pas encore traitées, ou masquées), pour le modérateur seul. Tout autre
-- compte est refusé par la base.
create function public.annonces_signalees()
returns table (
  annonce uuid,
  titre text,
  description text,
  type text,
  categorie text,
  univers text,
  statut text,
  campus text,
  auteur uuid,
  prenom_auteur text,
  signalements integer,
  motifs text[],
  dernier timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not prive.est_moderateur() then
    raise exception 'Réservé à la modération.' using errcode = 'insufficient_privilege';
  end if;
  return query
    select a.id, a.titre, a.description, a.type, a.categorie, a.univers, a.statut, a.campus, a.auteur, p.prenom,
           count(s.id)::integer, coalesce(array_agg(distinct s.motif order by s.motif) filter (where s.id is not null), '{}'), max(s.cree_le)
    from public.annonces a
    join public.profils p on p.id = a.auteur
    left join public.signalements s on s.annonce = a.id and s.traite_le is null
    where a.statut = 'masquee' or s.id is not null
    group by a.id, p.prenom
    order by (a.statut = 'masquee') desc, count(s.id) desc, max(s.cree_le) desc nulls last;
end;
$$;

revoke execute on function public.annonces_signalees() from public, anon;
grant execute on function public.annonces_signalees() to authenticated;

-- F6 : la décision du modérateur sur une annonce : rétablir (elle revient, ses signalements sont traités),
-- masquer (à la main), supprimer (avec ses demandes et signalements). Refusée à tout autre compte.
create function public.moderer_annonce(annonce_id uuid, decision text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not prive.est_moderateur() then
    raise exception 'Réservé à la modération.' using errcode = 'insufficient_privilege';
  end if;
  if decision = 'retablir' then
    update public.annonces set statut = 'ouverte' where id = annonce_id and statut = 'masquee';
    update public.signalements set traite_le = now() where annonce = annonce_id and traite_le is null;
  elsif decision = 'masquer' then
    update public.annonces set statut = 'masquee' where id = annonce_id and statut = 'ouverte';
    update public.signalements set traite_le = now() where annonce = annonce_id and traite_le is null;
  elsif decision = 'supprimer' then
    delete from public.annonces where id = annonce_id;
  else
    raise exception 'Décision inconnue.' using errcode = 'check_violation';
  end if;
end;
$$;

revoke execute on function public.moderer_annonce(uuid, text) from public, anon;
grant execute on function public.moderer_annonce(uuid, text) to authenticated;

-- Pour le badge du modérateur : annonces masquées qui attendent sa décision (0 pour tout autre compte)
create function prive.a_moderer()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select case when prive.est_moderateur() then (
    select count(*)::integer from public.annonces a
    where a.statut = 'masquee' and exists (select 1 from public.signalements s where s.annonce = a.id and s.traite_le is null)
  ) else 0 end
$$;

revoke execute on function prive.a_moderer() from public, anon;
grant execute on function prive.a_moderer() to authenticated;

-- C6 complétée (F3, F6) : demandes reçues non vues, acceptations non vues, messages non lus et, pour le
-- modérateur, annonces masquées à décider. Lit avec les droits de la personne connectée.
create or replace function public.nombre_notifications()
returns integer
language sql
stable
set search_path = ''
as $$
  select (
    select count(*)::integer from public.demandes d
    where (d.destinataire = auth.uid() and not d.vue_par_destinataire and d.statut = 'en_attente')
       or (d.demandeur = auth.uid() and d.statut = 'acceptee' and not d.vue_par_demandeur)
  ) + (
    select count(*)::integer from public.messages m where m.expediteur <> auth.uid() and not m.lu
  ) + prive.a_moderer()
$$;
