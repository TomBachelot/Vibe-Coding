// Dans les tests, « server-only » ne garde rien : il protège le site (Next refuse qu'un module du serveur parte
// dans le navigateur), pas les tests, qui importent volontairement le code du serveur pour le vérifier.
export {};
