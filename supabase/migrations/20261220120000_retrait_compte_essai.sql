-- Grand nettoyage (17/12, accord de Tom) : retrait du compte d'essai « Mat », créé par Tom le 19/11 avec une adresse
-- de l'école pour essayer l'inscription, resté avec une annonce. Effacé comme le ferait « Supprimer mon compte » :
-- la suppression dans auth.users emporte, par cascade, profil, coordonnées, préférences, annonce et tout le reste.
-- Garde-fou : ce seul identifiant, et seulement si son prénom est toujours « Mat » ; sur une autre base (base de
-- test, base vide), elle ne fait rien. Aucune adresse email n'est écrite dans le dépôt.

delete from auth.users u
 where u.id = '6f1206fe-ca5f-41ce-be5e-6196606eeea9'
   and exists (select 1 from public.profils p where p.id = u.id and p.prenom = 'Mat');
