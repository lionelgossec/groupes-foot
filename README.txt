GROUPES FOOT V24

PWA de gestion des groupes de football. Données stockées localement (clé inchangée : tes données V23 sont conservées).

V24 :
- glisser-déposer réellement actif en mode manuel (la V23 ne rendait aucun joueur déplaçable) ;
- suppression d'un joueur (fiche joueur > Supprimer), avec nettoyage des règles liées ;
- régénération avec verrous et « Compléter automatiquement » : l'équilibre et les règles « jamais ensemble » tiennent maintenant compte des joueurs déjà placés/verrouillés ;
- reprise d'une répartition manuelle : « Recommencer » ne fait plus perdre les joueurs ;
- « Reprendre » puis « Enregistrer » propose de mettre à jour l'original (ou d'enregistrer une copie) ; « Voir » ouvre l'affichage match ;
- le groupe cible du mode manuel n'est plus réinitialisé à chaque clic ;
- joueurs non placés signalés (avec bouton « Placer ») et avertissement avant d'enregistrer une répartition incomplète ;
- alerte « jamais ensemble » aussi en mode généré ; la case du résultat est synchronisée avec celle de « Créer » ;
- présences conservées (Aucun / nouveau joueur coché par défaut) ;
- sauvegarde / restauration JSON complète (page « Mes groupes »), stockage persistant demandé, erreur de stockage signalée ;
- correctifs : retours à la ligne du rapport d'import, 🔒 retiré du texte copié/partagé.

Le mode « Groupes de niveau » reste volontairement déterministe (niveau puis nom).

Publication GitHub Pages : remplacer les fichiers à la racine du dépôt par ceux de cette archive. Sur une PWA déjà installée, fermer puis rouvrir l'application ; le service worker V24 utilise un nouveau cache.
