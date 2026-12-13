-- Lot G (13/12) : le seau des photos d'annonce dans Supabase Storage, et ses règles (RLS de storage.objects).
-- Ajout seul ; la table des annonces ne change pas. La photo d'une annonce est le fichier le plus récent du dossier
-- de l'annonce : « <identifiant de l'annonce>/<nom tiré au hasard>.<jpg|png|webp> ». Le seau est privé : une photo
-- n'est lisible que si son annonce l'est (ouverte : visiteur et comptes du campus ; close ou masquée : son auteur
-- seul), et par la modération pour décider.
-- Règle d'or 2 : seul l'auteur dépose une photo dans le dossier de son annonce ou l'en retire ; personne ne
-- modifie un fichier déposé (une nouvelle photo est un nouveau fichier). 2 Mo au plus, JPEG, PNG ou WebP
-- (vérifiés aussi par le stockage lui-même) ; l'appli vérifie en plus les octets et retire les métadonnées (GPS).
-- La base de test n'a pas Supabase Storage : sans lui, cette migration ne fait rien (son test pose le minimum
-- avant de jouer les migrations).

-- Le fichier est-il dans le dossier d'une de mes annonces ? (pour écrire : pas une annonce masquée)
create function prive.photo_de_mon_annonce(nom text, pour_ecrire boolean)
returns boolean
language sql
stable
set search_path = ''
as $$
  select nom ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$'
     and exists (
       select 1 from public.annonces a
        where a.id::text = split_part(nom, '/', 1)
          and a.auteur = (select auth.uid())
          and (not pour_ecrire or a.statut <> 'masquee')
     )
$$;

revoke execute on function prive.photo_de_mon_annonce(text, boolean) from public, anon;
grant execute on function prive.photo_de_mon_annonce(text, boolean) to authenticated;

do $$
begin
  if to_regclass('storage.objects') is null or to_regclass('storage.buckets') is null then
    raise notice 'Pas de Supabase Storage : seau des photos ignoré.';
    return;
  end if;

  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('photos-annonces', 'photos-annonces', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
  on conflict (id) do update
    set public = false, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

  execute $p$
    create policy "Photos des annonces lisibles avec leur annonce"
      on storage.objects for select
      to anon, authenticated
      using (bucket_id = 'photos-annonces' and exists (select 1 from public.annonces a where a.id::text = split_part(objects.name, '/', 1)))
  $p$;

  execute $p$
    create policy "Photos des annonces lisibles par la modération"
      on storage.objects for select
      to authenticated
      using (bucket_id = 'photos-annonces' and prive.est_moderateur())
  $p$;

  execute $p$
    create policy "Déposer la photo de mon annonce"
      on storage.objects for insert
      to authenticated
      with check (bucket_id = 'photos-annonces' and prive.photo_de_mon_annonce(name, true))
  $p$;

  execute $p$
    create policy "Retirer la photo de mon annonce"
      on storage.objects for delete
      to authenticated
      using (bucket_id = 'photos-annonces' and (prive.photo_de_mon_annonce(name, false) or prive.est_moderateur()))
  $p$;
end;
$$;
