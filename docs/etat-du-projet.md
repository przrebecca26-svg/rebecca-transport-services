> **4 déc. 2026, 18 h 30** — en ligne et vérifié jusqu'à la PR #352. Décision aéroport : règle gardée. En attente : drainage (garder / retirer), clé Google de traduction. Feuille de route au propre : https://claude.ai/artifact/XbKo9oUSFVaVqRknboV4ci

> **4 déc. 2026, 18 h 15** — en ligne et vérifié jusqu'à la PR #350 (déploiement 6b12e3a0) : vidéos des vitrines par lien, paiements des pros visibles dans le Calendrier, aperçu hébreu avec retour à l'admin (#348). Tests 1767/1767. Retours de Rebecca : `docs/cahier-des-charges.md` § 12 quinvicies.

> **4 déc. 2026, 17 h 40** — en ligne et vérifié jusqu'à la PR #346 (déploiement 6b12d743, main 76efc73) ; règles v46 à v49 publiées par Rebecca ; tests 1762/1762. Détail : `docs/cahier-des-charges.md` § 12 quattuorvicies. Reste : voir la feuille de route à cocher du 4 déc. au soir.

> **4 déc. 2026, 11 h 15** — en ligne et vérifié : traduction FR des fiches en hébreu, admin allégé, Prospection « Nouveau contact » (PR #310) ; suggestions 2 à 7 (PR #311) ; contrôles complets et recherche corrigée (PR #312) ; règles v46 publiées. Reste : version hébraïque (dernier lot).

# État du projet Rebecca Services — mis à jour le 4 décembre 2026 (10 h 30)

Document de continuité : à lire en premier à chaque nouvelle conversation.
Légende : Validé · À développer · En développement · Développé et testé · Sauvegardé sur GitHub · Déployé et vérifié.

## Accès techniques
- GitHub : accès en écriture rétabli le 3 déc. à 10h27 par l'ajout du dépôt à la session (test de push effectué, branche de test supprimée).
- Un jeton GitHub (`claude-rebecca`) a été créé pendant la reprise mais n'a PAS été utilisé : à supprimer dans les réglages GitHub (Developer settings → Personal access tokens).
- Netlify : site `rebecca-services-netanya`, déploiement par envoi direct (le site n'est pas relié au dépôt). Le déploiement se lance depuis le dépôt à jour avec `npx @netlify/mcp` (voir commande dans la section Déploiement).

## Dernières modifications en ligne (vérifiées)
| PR | Contenu | Tests | Statut |
|---|---|---|---|
| #249 | Grille restaurants A 30/40 ₪, B 25/35 ₪, commande en plus 15 ₪ | 1523/1523 | Fusionnée · en ligne |
| #250 | Numéro d'osek facultatif (gratuit), obligatoire (badge et formules payantes) | 1523/1523 | Fusionnée · en ligne |
| #251 | Catégorie Coursiers « Prochainement » | 1523/1523 | Fusionnée · en ligne |
| #252 | Fiche pro de l'annuaire : boutons lisibles et séparés, prestations à la ligne, photos agrandissables, partage de la fiche, bouton WhatsApp flottant masqué sur l'annuaire | 1523/1523 + compilation OK | Fusionnée (commit 1592d99) · déployée (deploy 6b11296c96536b4bed1a8505, état ready) · code publié vérifié (empreinte identique au build de main) · **affichage sur iPhone à vérifier par Rebecca** |
| #255 | Compteurs « demandes de rendez-vous » et « partages » de la fiche pro ; `firestore.rules` du dépôt = v43 | 1528/1528 + émulateur v43 29/29, v37 34/34 | Fusionnée (328c27c) · déployée (6b112eea035f71a0483be52a, ready) · code publié vérifié |
| #256 | Admin « Prospection commerciale » (étape 1) | 1543/1543 + compilation OK | Fusionnée (e0ad284) · déployée (6b1130814ed83b3c78d5181d, ready) · code publié vérifié · essai réel par Rebecca à faire |
| #285 | Décisions du 3 déc. 17 h 48 : drainage Slim & Lift 250 ₪ / 60 min, Économique 90 ₪ au-delà de 120 km réglable + rentabilité, Eilat en estimation indicative + simulation, Club Partenaires, corrections du calendrier iPhone, tests de cohérence des tarifs | 1629/1629 + compilation OK + émulateur 17/17 | Fusionnée (987616b) · déployée (6b1196977f48cdaec3965000, ready) · vérifiée en ligne · drainage à publier par Rebecca (1 clic) |
| #286–#288 | Kit 46 documents sans brouillon, couvertures, coursiers ; point 7 (anti-écrasement des pages et fiches) | tous réussis + compilation OK | Fusionnées · en ligne · vérifiées |
| #289 | Vitrine autonome Business, agenda payant, conditions coursiers, accès commercial Jérémy, règles v44 (dépôt) | 1643/1643 + émulateur v44 45/45 | Fusionnée (52b05a4) · déployée (6b11f231352a9f81130fcb89) · code publié vérifié · règles v44 **publiées par Rebecca** (vérifié) |
| #291, #292 | Pack Pro : vitrine autonome ; conditions coursiers validées (mention retirée) ; point 8 : parcours complet de la prospection | 1645/1645 + essai émulateur | Fusionnées (454cfb1, c7aa758) · déployées (6b11f7ca9bd20a824b4c2cde) · code publié vérifié |
| #306 | Point 15 : sécurité, sauvegardes complètes, récupération (règles v45 publiées le 4 déc.), plan du site automatique, QR codes, guide administrateur, documentation technique | 1670/1670 + batteries de règles + essais émulateur | Fusionnée (7c3c46f) · déployée (6b12730c17651cb0b7d713e4) · vérifiée en ligne |
| #304 | Point 14 : tournées groupées (rubrique admin, rentabilité, validation manuelle, états des colis, bilan, suivi client) | 1667/1667 + essai émulateur | Fusionnée (9098f2a) · déployée (6b126cd61bb5a6e9f641e215) · code publié vérifié |
| #302 | Point 13 : ventes Epoxy livrées dans les Finances (CA, bénéfice, plafond, Mon mois, exports) | 1657/1657 + essais émulateur | Fusionnée (d173494) · déployée (6b126957d21324fd93b7733b) · code publié vérifié |
| #300 | Point 12 : Beauté / Epoxy / Digital (formulaires préremplis, date lisible, note interne masquée, « sans engagement »), ramassage « dès 25 ₪ » | 1650/1650 + essais émulateur | Fusionnée (52da2e4) · déployée (6b1265b2553cf53801d81864) · vérifiée en ligne |
| #298 | Point 11 : parcours client testé de bout en bout ; réponse « paiement » complétée (virement) | 1649/1649 + essai émulateur | Fusionnée (8f4982b) · déployée (6b125dfb8e97277cff02a9d4) · vérifiée en ligne |
| #296 | Point 10 : ordinateur, tablette, Android (4 corrections) | 1649/1649 + contrôle 3 formats | Fusionnée (2eae786) · déployée (6b1258e78d937b59c05dd3ce) · vérifiée en ligne |
| #294 | Point 9 bis : compteurs Prospection / incidents coursiers / Club, notification vitrine modifiée | 1648/1648 + émulateur | Fusionnée (d6c3703) · déployée (6b124b162cb291e4d5395e7d) · vérifiée |
| #259 | Simulateur commercial (durée, PDF, WhatsApp, proposition gardée) + Prospection étape 2 (Calendrier, notification 7h) | 1550/1550 + compilation OK | Fusionnée (7e60972) · déployée (6b11341d166be88ae04359c0, ready) · code publié vérifié · notification de 7h à constater |

## En attente (à ne pas considérer comme fait)
- **Vérification des tests de l'environnement complet** : `npm ci` ne fonctionne pas (aucun fichier package-lock.json dans le dépôt). Les tests sont lancés avec `npm test` (1550 réussis), la compilation avec `npx vite build` après `npm install --no-save`. À ajouter : un package-lock.json pour rendre l'installation reproductible.

## Chiffres de tests
- 1670 / 1670 réussis sur main (4 déc., après #306).
- Les chiffres 1500, 1507, 1511, 1514, 1516, 1524 et 1537 figurant dans d'anciens documents ne correspondent à aucune mesure reproductible. Ne pas les reprendre.

## Décisions validées (3 déc.) — inchangées
- Référencement gratuit : inscription gratuite, validation manuelle, pas de publication automatique.
- Osek facultatif pour le référencement gratuit ; obligatoire pour le badge « Partenaire vérifié » et pour Vitrine, Business, Pack Pro.
- Catégorie Coursiers conservée, affichée « Prochainement ».
- Restaurants : grille A 30/40 ₪, B 25/35 ₪, commande en plus 15 ₪.
- Développement commercial : inscriptions gratuites, puis démarchage individuel.
- Aucun tarif, condition commerciale ou décision validée n'a été modifié.

## Règles de travail (rappel)
- Une branche GitHub dédiée par étape, sauvegardée dès qu'une étape est terminée.
- Tests avant chaque fusion ; vérification du site réel après chaque déploiement.
- Si GitHub est inaccessible en écriture : archive ZIP du travail.
- Règles Firebase : publiées par Rebecca uniquement, sur bloc complet.

## Déploiement (procédure)
1. `git checkout main && git pull --ff-only origin main`
2. Dans `app/` : `npm install --no-save` puis `npx vite build` (doit réussir).
3. Avant l'envoi : retirer `app/node_modules` et `app/dist` (sinon l'envoi est refusé, erreur 500). Depuis la racine du dépôt : `npx -y @netlify/mcp@latest --site-id c407a8e6-6e29-4623-a3ef-6adb42777726 --proxy-path "<chemin fourni par l'outil Netlify>"`.
4. Vérifier sur https://rebeccaservices.com que le bundle publié correspond au build.
