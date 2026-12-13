-- Comptes de démo (13/12, accord de Tom) : Sam et Léa, au campus de Bordeaux, pour répéter la démo en ligne.
-- Inscrits par la vraie page d'inscription (mot de passe choisi alors, jamais écrit dans le dépôt), avec deux
-- adresses de l'école inventées que personne ne lit. Tom a choisi de les activer sans le lien de l'email : cette
-- migration les active, eux seuls, comme le ferait le clic sur le lien.
-- Ce ne sont pas des comptes « exemple » : ils doivent apparaître dans les suggestions pendant la démo. Ils sont
-- gardés après les répétitions (choix de Tom) ; « Supprimer mon compte » les efface comme tout compte.
-- Ni modérateurs (le modérateur reste le 1er compte réel), ni Sam, Léa et Intrus des tests (base de test seulement).
-- Garde-fou : sur une base sans ces deux adresses (base de test, base vide), elle ne fait rien.

update auth.users
   set email_confirmed_at = now(),
       confirmation_token = '',
       updated_at = now()
 where email in ('trokeo-demo-sam@mail-esp.com', 'trokeo-demo-lea@mail-esp.com')
   and email_confirmed_at is null;
