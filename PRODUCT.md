# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Un seul utilisateur aujourd'hui : Lionel, éducateur dans une école de foot (catégories U6 à U13). Il prépare les groupes d'entraînement de ses joueurs, soit la veille à la maison, soit sur le terrain juste avant la séance, sur son téléphone.

L'écran n'est fait que pour lui : il n'est pas montré aux enfants ni aux parents. D'autres coachs du club ne l'utilisent pas encore ; le partage entre coachs est envisagé pour plus tard (préparé, désactivé).

## Product Purpose

Faire en une minute des groupes justes avec les présents du jour : groupes de niveau, groupes homogènes (équilibrés) ou répartition manuelle, en respectant les contraintes de l'éducateur (gardiens, postes, joueurs à séparer). Succès : des groupes prêts avant le début de la séance, sans calcul de tête ni papier.

## Positioning

Outil personnel d'éducateur, pensé pour l'école de foot : liste des présents collée depuis WhatsApp, filtre par catégorie (U8, U9…), règles « jamais ensemble », verrous sur des joueurs, historique des répartitions. Pas de compte, pas de serveur, tout reste sur l'appareil.

## Operating Context

- Deux moments d'usage : la veille au calme, et sur le terrain (extérieur, debout, peu de temps, souvent d'une main).
- Les présents arrivent souvent sous forme de liste WhatsApp (bouton « Coller »).
- Plusieurs « groupes » (dossiers) possibles, chacun avec ses joueurs, niveaux, règles et historique.
- Synchronisation entre ses propres appareils par fichier (Envoyer / Fusionner), sauvegarde JSON.

## Capabilities and Constraints

- PWA statique installable (HTML/CSS/JS sans framework ni build), publiée sur GitHub Pages depuis `main`.
- Fonctionne hors ligne (service worker) ; données dans `localStorage` (clé `groupes-foot-v18`), à ne jamais casser entre versions.
- Pages : Mes groupes, Joueurs, Créer, Paramètres, Historique.
- Gratuit, sans compte, en français, tutoiement.
- Version affichée en bas de page ; chaque version est décrite dans README.txt.
- Ouvert : partage multi-coachs (code présent dans `sync.js`, désactivé).

## Brand Commitments

- Nom : « Groupes Foot », émoji ⚽, couleur de thème du manifeste `#166534`.
- Ton : direct, tutoiement, vocabulaire d'éducateur (présents, répartition, groupes de niveau, groupes homogènes).

## Evidence on Hand

Aucun témoignage, chiffre d'usage ni client à citer : n'en inventer aucun.

## Product Principles

1. Rapide sur le terrain : le chemin présents → groupes doit tenir en quelques gestes.
2. Utilisable d'une main sur téléphone quand c'est possible (souhait, pas une contrainte absolue).
3. Ne jamais perdre de données : rien n'écrase sans le dire, sauvegarde toujours possible.
4. Hors ligne d'abord, sans compte.
5. L'éducateur garde la main : il peut verrouiller, déplacer, corriger ce que l'algorithme propose.
