# État du projet Rebecca Services — mis à jour le 3 décembre 2026 (11h15)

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

## En attente (à ne pas considérer comme fait)
- **Prospection commerciale, étape 2** : rendez-vous de prospection dans le Calendrier admin, rappel des relances dans les notifications. Statut : À développer.
- **Simulateur commercial** : à compléter (l'existant est dans Pages pros › Forfait et tarif). Statut : À développer.
- **Mes supports commerciaux** (admin) : Statut : À développer.
- **Vérification des tests de l'environnement complet** : `npm ci` ne fonctionne pas (aucun fichier package-lock.json dans le dépôt). Les tests sont lancés avec `npm test` (1543 réussis), la compilation avec `npx vite build` après `npm install --no-save`. À ajouter : un package-lock.json pour rendre l'installation reproductible.

## Chiffres de tests
- 1543 / 1543 réussis sur main (3 déc., après #256).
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
3. Depuis la racine du dépôt : `npx -y @netlify/mcp@latest --site-id c407a8e6-6e29-4623-a3ef-6adb42777726 --proxy-path "<chemin fourni par l'outil Netlify>"`.
4. Vérifier sur https://rebeccaservices.com que le bundle publié correspond au build.
