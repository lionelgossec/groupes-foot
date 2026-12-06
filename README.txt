GROUPES FOOT V29

V29 :
- synchroniser deux appareils sans serveur (page « Mes groupes ») : « 📲 Envoyer » sur un appareil (WhatsApp, AirDrop, mail, Drive…), puis « 🔄 Fusionner un fichier » sur l'autre ;
- la fusion n'écrase rien : joueur par joueur, règle par règle, répartition par répartition, la modification la plus récente gagne ; les ajouts des deux côtés sont gardés ; une suppression n'est pas annulée par un ancien fichier ; un groupe supprimé sur l'appareil n'est pas recréé ;
- un rapport indique, par groupe, les ajouts, mises à jour et suppressions ;
- première fusion après passage en V29 : pour un élément modifié des deux côtés avant la V29, c'est la version du fichier qui gagne (les dates de modification n'existaient pas encore) ;
- les anciennes sauvegardes JSON peuvent aussi être fusionnées ; « Restaurer » remplace toujours tout, comme avant ;
- identifiants de joueurs et de répartitions moins susceptibles de se répéter d'un appareil à l'autre ;
- partage multi-coachs préparé dans sync.js mais désactivé (rien n'est envoyé en ligne).

V28 (précédent) :

V28 :
- correctif mise à jour de l'appli installée (mobile) : le service worker passe en « réseau d'abord » (cache seulement hors ligne ou réseau lent), l'installation ne réutilise plus le cache HTTP, la recherche de mise à jour se fait à chaque retour dans l'appli, et un bandeau « Nouvelle version disponible » propose de recharger ;
- la version est affichée en bas de page.
Première mise à jour d'une appli installée en V27 ou avant : l'ouvrir en ligne, la fermer complètement puis la rouvrir (deux fois si besoin).

V27 (précédent) :

V27 :
- catégorie par joueur (U8, U9… texte libre, suggestions U6 à U13 + celles déjà saisies), colonne « Catégorie » dans l'import/export CSV ;
- page Créer : pastilles de catégorie dans « Présents ». Choisir une catégorie limite aussi la génération à cette catégorie (les autres joueurs sont ignorés, même cochés) ; « Toutes » lève la limite.

V26 (précédent) :

V26 :
- bouton « Coller » dans Présents : colle une liste de noms (WhatsApp, notes…) et les joueurs reconnus sont sélectionnés (les autres sont décochés). Numéros, puces, émojis et parenthèses ignorés ; accents/casse indifférents ; un début de prénom suffit s'il est unique. Les noms non reconnus ou ambigus sont signalés.

V25 (précédent) :

V25 :
- recherche par début de prénom (insensible aux accents et à la casse) et filtre par niveau, sur la liste « Mes joueurs » et sur la liste « Présents » ;
- « Tous » / « Aucun » s'appliquent aux joueurs affichés (utile avec un filtre) ; les présents masqués par un filtre restent pris en compte à la génération.

V24 :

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
