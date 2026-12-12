-- Anti-spam (12/12, ton choix) : un même compte ne peut pas avoir deux annonces ouvertes au même titre ou à la même
-- description. La comparaison ignore les majuscules, les accents et les espaces en trop. Vérifié par la base, à la
-- publication, à la modification et à la réouverture, même par requête directe (requêtes de l'appli comprises).
-- Puis ménage des 3 annonces « Vibe coding » publiées en double par un même compte (ton choix après alerte) : la
-- plus ancienne est gardée, les doublons sont supprimés (avec leurs éventuelles demandes de contact, en cascade).
-- Les annonces d'exemple ne sont jamais touchées.

-- Texte ramené à une forme comparable : minuscules, sans accent, espaces réduits à un seul
create function public.texte_comparable(texte text)
returns text
language sql
immutable
set search_path = ''
as $$
  select lower(
    translate(
      regexp_replace(btrim(texte, e' \t\r\n'), '\s+', ' ', 'g'),
      'ÀÂÄÁÃÅÉÈÊËÎÏÍÌÔÖÓÒÕÙÛÜÚÇŸàâäáãåéèêëîïíìôöóòõùûüúçÿŒœÆæ',
      'AAAAAAEEEEIIIIOOOOOUUUUCYaaaaaaeeeeiiiiooooouuuucyOoAa'
    )
  );
$$;

-- 1. Ménage : les doublons « Vibe coding » d'un même compte, sauf le plus ancien
delete from public.annonces a
where a.exemple = false
  and public.texte_comparable(a.titre) = 'vibe coding'
  and exists (
    select 1
    from public.annonces b
    where b.auteur = a.auteur
      and b.exemple = false
      and public.texte_comparable(b.titre) = 'vibe coding'
      and (b.cree_le < a.cree_le or (b.cree_le = a.cree_le and b.id < a.id))
  );

-- 2. La règle, pour la suite. Le verrou par auteur (le même que la limite des 10 annonces ouvertes) empêche deux
-- publications simultanées de passer ensemble.
create function public.refuser_annonce_en_double()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.statut = 'ouverte' then
    perform pg_advisory_xact_lock(hashtextextended('annonces-ouvertes:' || new.auteur::text, 0));
    if exists (
      select 1
      from public.annonces a
      where a.auteur = new.auteur
        and a.statut = 'ouverte'
        and a.id <> new.id
        and (
          public.texte_comparable(a.titre) = public.texte_comparable(new.titre)
          or public.texte_comparable(a.description) = public.texte_comparable(new.description)
        )
    ) then
      raise exception 'Annonce en double : tu as déjà une annonce ouverte avec ce titre ou cette description.'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

revoke execute on function public.refuser_annonce_en_double() from public, anon, authenticated;

create trigger refuser_annonce_en_double
  before insert or update of titre, description, statut on public.annonces
  for each row execute function public.refuser_annonce_en_double();
