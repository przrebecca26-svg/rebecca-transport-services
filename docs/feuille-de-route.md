# Feuille de route — Rebecca Services

État au 3 décembre 2026, après publication des règles Firebase v43 par Rebecca (déclarée à 10h47, non vérifiable depuis Claude).
À lire en premier avec `docs/etat-du-projet.md` (accès, procédure de déploiement, règles de travail).

Légende des statuts : Validé · À développer · En développement · Développé et testé · Sauvegardé sur GitHub · Déployé et vérifié.
Responsables : [C] Claude fait seul · [R] Rebecca · [C+R] Claude prépare, Rebecca valide avant la mise en ligne.

## 1. Fait ce mois-ci

| Date | PR | Contenu | Tests | Statut |
|---|---|---|---|---|
| 25–26 nov. | antérieur | Annuaire pros, formules Digital, lancement | — | Déployé et vérifié |
| 3 déc. | #249 | Grille restaurants A 30/40 ₪, B 25/35 ₪, commande en plus 15 ₪ | 1523/1523 | Fusionnée · déployée · Déployé et vérifié |
| 3 déc. | #250 | Osek facultatif (référencement gratuit), obligatoire (badge et formules payantes) | 1523/1523 | Fusionnée · déployée · Déployé et vérifié |
| 3 déc. | #251 | Catégorie Coursiers « Prochainement » | 1523/1523 | Fusionnée · déployée · Déployé et vérifié |
| 3 déc. | #252 | Fiche pro : boutons lisibles et séparés, libellés, prestations à la ligne, photos agrandissables, partage de la fiche, bouton WhatsApp flottant masqué sur l'annuaire | 1523/1523 + compilation OK | Fusionnée (1592d99) · déployée (6b11296c96536b4bed1a8505, ready) · code publié vérifié · affichage iPhone à confirmer [R] |
| 3 déc. | #253 | Documents de continuité | — | Fusionnée |
| 3 déc. | — | Règles Firebase v43 (compteurs rendez-vous et partages ; blocs admin prospects, propositionsCommerciales, supportsCommerciaux) | non testé dans l'émulateur | Publiée par Rebecca (déclaration du 3 déc. à 10h47) · Compteurs non encore alimentés par le site (voir C1) |

## 2. Fiche pro de l'annuaire — les 7 points demandés

| # | Point | Statut |
|---|---|---|
| 1 | Bouton WhatsApp : texte visible | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 2 | Boutons séparés, sans chevauchement | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 3 | Libellés « Contacter sur WhatsApp » et « Demander un rendez-vous » | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 4 | Prestations : liste à la ligne après le titre | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 5 | Photos agrandissables au clic | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 6 | Bouton de partage pour la fiche individuelle | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 7 | Statistiques : clics WhatsApp (en place), demandes de rendez-vous et partages (compteurs à brancher) | Règles v43 publiées. Code du site À développer (C1) |

## 3. Prochaines étapes — Claude [C], dans l'ordre

- **C1 — Compteurs rendez-vous et partages.** Le bouton « Demander un rendez-vous » doit compter `rdv` (et non plus `whatsapp`) ; le bouton de partage doit compter `partages`. Branche `fiche-pro-stats-rdv-partage`. Statut : À développer. Étapes : code, tests, fusion, déploiement, vérification des compteurs sur le site réel.
- **C2 — Dépannage de la fiche pro.** Si Rebecca signale un défaut sur iPhone, correction sur la même branche de sauvegarde. Statut : À développer (dépend de son retour).
- **C3 — package-lock.json.** Rend `npm ci` utilisable. Statut : À développer [C+R] (décision à valider : impact sur l'installation).
- **C4 — Prospection commerciale (reconstruction).** Aucun code retrouvé (ni branche, ni fichier, ni sauvegarde) ; le chiffre de 1 537 tests ne peut pas être vérifié. Reconstruction à partir du cahier des charges, une branche par étape, validation de Rebecca à chaque étape importante. Statut : À développer.
- **C5 — Simulateur commercial.** Compléter l'existant (Pages pros › Forfait et tarif) sans le dupliquer. Statut : À développer [C+R].
- **C6 — Mes supports commerciaux (admin).** Visible par Rebecca seule (collections admin uniquement). Export des grilles tarifaires réelles. Statut : À développer [C+R].
- **C7 — Documents.** Mettre à jour cette feuille de route et `docs/etat-du-projet.md` après chaque étape, avec dates, numéros de PR, résultats de tests et état réel des déploiements.

## 4. Ce que fait Rebecca [R]

- Confirmer l'affichage de la fiche pro sur iPhone (points 1 à 6 de la section 2).
- Supprimer le jeton GitHub inutilisé « claude-rebecca » (réglages GitHub).
- Valider les décisions en attente :
  - formules longue distance (Express, Standard, livraison économique en 48 à 72 h) ;
  - conditions restaurants : retour gratuit sous 3 mois, mise à jour mensuelle incluse, frais de création après 60 jours, relance à J+5, archivage sans suppression automatique, validation juridique ;
  - Club Partenaires (reste désactivé jusqu'à validation) ;
  - grilles Beauté et Digital ;
  - vérification finale Mode & Tendances 26 ;
  - vérification du Calendrier.
- Publier elle-même chaque nouvelle règle Firebase, à partir de la page « Tout copier ».
- Traduction en hébreu : en dernier.

## 5. Hors plan pour l'instant

- Appli App Store avec sons de notification propres (idée gardée, non planifiée).
- Coursiers : affichés « Prochainement » (décision du 3 déc.), pas de développement avant décision.

## 6. Règles de travail

- Une branche GitHub par étape importante, sauvegardée dès que l'étape est terminée ; archive ZIP si GitHub est inaccessible en écriture.
- Tests avant chaque fusion ; vérification du site réel après chaque déploiement ; aucune fonctionnalité annoncée en ligne sans vérification.
- Aucun tarif, condition commerciale ou décision validée modifié sans accord de Rebecca.
- Règles Firebase : bloc complet à copier, publication par Rebecca uniquement, après son « publié ».
- Déploiement Netlify : procédure dans `docs/etat-du-projet.md`.

## 7. Chiffres de test

- 1523/1523 réussis sur main (après #252).
- Ne pas reprendre 1500, 1507, 1511, 1514, 1516, 1524 ni 1537 : aucune mesure reproductible.
