-- Lot G (13/12) : palier 3 (présélection des personnes à suggérer, invitations) et photo d'annonce.
-- Ajouts seuls : aucune donnée existante n'est modifiée ni supprimée.
--   G1 : la base présélectionne les profils dont les compétences touchent l'univers d'une annonce « Je cherche » :
--        jamais l'auteur, jamais un profil qui a refusé les suggestions, jamais un compte d'exemple ou pas encore
--        activé, seulement le campus de l'annonce ; prénom et compétences (profil public) seulement, jamais une
--        coordonnée. L'IA maison classe ensuite au plus 5 personnes (src/lib/ia/suggestion.ts).
--   G4 : l'auteur invite une personne présélectionnée, une seule fois par annonce ; l'invité la voit, l'ignore
--        ou demande le contact (le parcours habituel, qu'il décide seul).
--   G5-G6 : la photo d'annonce vit dans le stockage (seau privé « photos-annonces », migration suivante), dans le
--        dossier de l'annonce : la table des annonces ne change pas.

-- === G1 : présélection ===========================================================================================
-- Mots qui rattachent une compétence à un univers : expressions régulières lues en début de mot, sur la compétence
-- en minuscules et sans accents (« \mphoto » trouve « Photographie », « Retouche photo », « Photoshop »).
-- Un univers de base par son identifiant, un univers libre (sous « Autre ») par son nom en minuscules.
create table prive.motifs_univers (
  univers text not null,
  motif text not null,
  primary key (univers, motif)
);
revoke all on prive.motifs_univers from public, anon, authenticated;

insert into prive.motifs_univers (univers, motif)
select v.univers, unnest(v.motifs)
from (values
  ('photo', array['photo', 'portrait', 'reflex', 'lightroom', 'shooting', 'retouche', 'packshot', 'appareil']),
  ('video', array['video', 'montage', 'tournage', 'cadrage', 'premiere pro', 'after effects', 'davinci', 'final cut',
                  'capcut', 'motion design', 'sous-titr', 'drone', 'prise de son', 'mixage', 'formats verticaux',
                  'cameraman', 'realisation']),
  ('dev', array['developpement', 'developpeu', 'html', 'css', 'javascript', 'typescript', 'react', 'next\.js',
                'vue\.js', 'node\.js', 'python', 'java\M', 'php', 'c / c\+\+', 'c#', 'sql', 'wordpress', 'shopify',
                'applications? mobiles?', 'git\M', 'data', 'reseaux informatiques', 'design ux', 'programmation']),
  ('community-management', array['reseaux sociaux', 'community', 'instagram', 'tiktok', 'linkedin', 'redaction',
                'copywriting', 'communication', 'marketing', 'canva', 'seo\M', 'newsletter', 'contenu',
                'social media', 'relations presse']),
  ('covoiturage', array['permis', 'conduite']),
  ('design', array['graphis', 'illustrat', 'design', 'figma', 'canva', 'identite visuelle', 'indesign', 'blender']),
  ('musique', array['musique', 'musicien', 'guitare', 'piano', 'chant', 'batterie', 'basse\M', 'violon', 'solfege',
                    'mao\M', 'dj\M', 'composition', 'beatmaking']),
  ('cuisine', array['cuisin', 'patisserie', 'boulangerie', 'traiteur']),
  ('sport', array['sport', 'coach', 'fitness', 'musculation', 'football', 'basket', 'tennis', 'natation', 'yoga',
                  'running', 'course a pied']),
  ('langues', array['anglais', 'espagnol', 'allemand', 'italien', 'chinois', 'japonais', 'arabe', 'portugais', 'russe',
                    'langue', 'traduction', 'english', 'spanish', 'german', 'toeic', 'toefl', 'ielts']),
  ('soutien scolaire', array['soutien', 'cours particuliers', 'mathematiques', 'maths?\M', 'physique', 'francais',
                    'tutorat', 'aide aux devoirs', 'orthographe']),
  ('couture', array['couture', 'tricot', 'broderie', 'stylisme']),
  ('bricolage', array['bricolage', 'menuiserie', 'electricite', 'plomberie', 'peinture', 'montage de meubles',
                      'reparation']),
  ('danse', array['danse', 'choregraphie', 'salsa', 'hip.?hop'])
) as v(univers, motifs);

create function prive.sans_accents(texte text)
returns text
language sql
immutable
set search_path = ''
as $$
  select translate(lower(texte), 'àâäáãéèêëíîïìóôöòõúûüùçñœ', 'aaaaaeeeeiiiiooooouuuucno')
$$;

-- La présélection, pour l'auteur seul d'une annonce « Je cherche » ouverte. « correspondances » : combien de ses
-- compétences touchent l'univers ; la liste est triée par ce nombre (c'est le « tri par catégorie » montré si
-- l'IA est en panne). Univers libre inconnu : tous les profils qui ont au moins une compétence, l'IA les classe
-- d'après le texte de l'annonce. Logement : personne (aucune compétence n'y répond).
create function public.candidats_suggestion(annonce_id uuid)
returns table (profil uuid, prenom text, competences text[], correspondances integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  a record;
  cle text;
  stricte boolean;
begin
  select an.id, an.auteur, an.type, an.statut, an.categorie, an.univers, an.campus
    into a
    from public.annonces an
   where an.id = annonce_id;
  if a.id is null or auth.uid() is null or a.auteur <> auth.uid() then
    raise exception 'Annonce introuvable.' using errcode = 'insufficient_privilege';
  end if;
  if a.type <> 'cherche' or a.statut <> 'ouverte' then
    raise exception 'Les suggestions sont réservées à une annonce « Je cherche » ouverte.' using errcode = 'check_violation';
  end if;

  cle := case when a.categorie = 'autre' and a.univers is not null then prive.sans_accents(a.univers) else a.categorie end;
  stricte := a.categorie <> 'autre' or exists (select 1 from prive.motifs_univers m where m.univers = cle);

  return query
  select x.id, x.prenom, x.competences, x.n
  from (
    select p.id, p.prenom, p.competences,
           (select count(*)::integer
              from unnest(p.competences) as comp(libelle)
             where exists (select 1 from prive.motifs_univers m
                            where m.univers = cle and prive.sans_accents(comp.libelle) ~ ('\m' || m.motif))) as n
    from public.profils p
    join public.preferences pr on pr.id = p.id
    join auth.users u on u.id = p.id
    where p.id <> a.auteur
      and pr.suggestions
      and pr.campus is not distinct from a.campus
      and u.email_confirmed_at is not null
      and (u.banned_until is null or u.banned_until < now())
      and coalesce(u.raw_app_meta_data ->> 'exemple', '') <> 'true'
      and cardinality(p.competences) > 0
  ) as x
  where (not stricte or x.n > 0) and a.categorie <> 'logement-coloc'
  order by x.n desc, x.prenom, x.id
  limit 50;
end;
$$;

revoke execute on function public.candidats_suggestion(uuid) from public, anon;
grant execute on function public.candidats_suggestion(uuid) to authenticated;
revoke execute on function prive.sans_accents(text) from public, anon, authenticated;

-- === G4 : invitations ============================================================================================
create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  annonce uuid not null references public.annonces (id) on delete cascade,
  auteur uuid not null default auth.uid() references public.profils (id) on delete cascade,
  invite uuid not null references public.profils (id) on delete cascade,
  vue boolean not null default false,
  ignoree boolean not null default false,
  cree_le timestamptz not null default now(),
  unique (annonce, invite),
  check (auteur <> invite)
);

create index invitations_invite on public.invitations (invite);

alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant select, delete on public.invitations to authenticated;
grant insert (annonce, invite) on public.invitations to authenticated;
grant update (vue, ignoree) on public.invitations to authenticated;

-- Une personne présélectionnée pour cette annonce (donc : annonce « Je cherche » ouverte du compte connecté)
create function prive.peut_inviter(annonce_id uuid, cible uuid)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  return exists (select 1 from public.candidats_suggestion(annonce_id) c where c.profil = cible);
exception when others then
  return false;
end;
$$;

revoke execute on function prive.peut_inviter(uuid, uuid) from public, anon;
grant execute on function prive.peut_inviter(uuid, uuid) to authenticated;

-- Règle d'or 2 : l'auteur et l'invité seuls voient l'invitation ; l'invité seul la marque vue ou l'ignore ;
-- l'auteur seul l'écrit, en son nom, ou la supprime.
create policy "Invitations envoyées ou reçues"
  on public.invitations for select
  to authenticated
  using (auteur = (select auth.uid()) or invite = (select auth.uid()));

create policy "Inviter en mon nom une personne présélectionnée"
  on public.invitations for insert
  to authenticated
  with check (auteur = (select auth.uid()) and prive.peut_inviter(annonce, invite));

create policy "Marquer vue ou ignorer une invitation reçue"
  on public.invitations for update
  to authenticated
  using (invite = (select auth.uid()))
  with check (invite = (select auth.uid()));

create policy "Supprimer mes invitations envoyées"
  on public.invitations for delete
  to authenticated
  using (auteur = (select auth.uid()));

-- 20 invitations au plus par annonce (contre l'envoi en masse) ; une invitation part non vue, à la date du jour ;
-- « vue » et « ignorée » ne reviennent jamais en arrière.
create function public.controler_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    perform pg_advisory_xact_lock(hashtext('invitations:' || new.annonce::text));
    if (select count(*) from public.invitations i where i.annonce = new.annonce) >= 20 then
      raise exception 'Tu as déjà invité 20 personnes sur cette annonce.' using errcode = 'check_violation';
    end if;
    if new.vue or new.ignoree then
      raise exception 'Une invitation part non vue.' using errcode = 'check_violation';
    end if;
    new.cree_le := now();
  else
    if (old.vue and not new.vue) or (old.ignoree and not new.ignoree) then
      raise exception 'Une invitation vue ou ignorée le reste.' using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.controler_invitation() from public, anon, authenticated;

create trigger controler_invitation
  before insert or update on public.invitations
  for each row execute function public.controler_invitation();

-- Badge (G4) : les invitations reçues pas encore vues s'ajoutent aux demandes, messages et signalements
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
  ) + (
    select count(*)::integer from public.invitations i where i.invite = auth.uid() and not i.vue and not i.ignoree
  ) + prive.a_moderer()
$$;
