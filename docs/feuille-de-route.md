# Feuille de route — Rebecca Services

État au 3 décembre 2026, 11h55 : correctif iPhone (PR #263), package-lock (PR #264), Mes supports commerciaux (PR #261), Mes modèles (PR #262) en ligne. Avant, à 11h40 : compteurs rendez-vous et partages (PR #255), Prospection commerciale (PR #256), Simulateur commercial et Prospection étape 2 (PR #259) en ligne.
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
| 3 déc. | — | Règles Firebase v43 (compteurs rendez-vous et partages ; blocs admin prospects, propositionsCommerciales, supportsCommerciaux) | Émulateur : v43 29/29, v37 34/34 (3 déc., 10h55) | Publiée par Rebecca (déclaration du 3 déc. à 10h47) · `firestore.rules` du dépôt aligné sur la v43 (PR #255) |
| 3 déc. | #255 | Fiche pro : « Demander un rendez-vous » compte `rdv`, le partage compte `partages` (seulement s'il a lieu) ; 4 compteurs affichés dans l'admin | 1528/1528 + compilation OK | Fusionnée (328c27c) · déployée (6b112eea035f71a0483be52a, ready) · Déployé et vérifié (code publié : bundle index-D4aXlf9I.js identique au build, compteurs présents dans ProsAnnuaire et prosBase) · premier vrai clic à constater dans l'admin [R] |
| 3 déc. | #256 | Admin « Prospection commerciale » (reconstruction, étape 1) | 1543/1543 + compilation OK | Fusionnée (e0ad284) · déployée (6b1130814ed83b3c78d5181d, ready) · Déployé et vérifié (code publié) · essai réel depuis l'admin connectée [R] |
| 3 déc. | #259 | Simulateur commercial (coût sur 6/12/24/36 mois, proposition PDF, message WhatsApp, proposition gardée) + Prospection étape 2 (rendez-vous dans le Calendrier, relances dans la notification de 7h) | 1550/1550 + compilation OK + fonction Netlify chargée | Fusionnée (7e60972) · déployée (6b11341d166be88ae04359c0, ready) · Déployé et vérifié (code publié) · notification de 7h à constater demain matin [R] · essai du PDF avec un vrai prospect [R] |

## 1 bis. Suivi en 18 points demandé par Rebecca (3 déc., 11h43) — référence des comptes rendus par lot

Référence commerciale : projet › `claude/reference-commerciale-officielle.md` (décisions validées, à ne plus redemander).

| # | Lot | Statut au 3 déc. 11h55 |
|---|---|---|
| 1 | Affichage général iPhone | **Déployé et vérifié** : débordements (PR #263), zone de sécurité iOS comptée une seule fois et vide en bas de l'accueil supprimé (PR #268). Contrôle des autres pages à poursuivre |
| 2 | Accueil | **Déployé et vérifié** (PR #268) : Restaurants & Traiteurs toujours affichée, « N avis », bouton vers la page #/avis existante, message Chabbat limité à Rebecca Services |
| 3 | Annuaire | **Déployé et vérifié** (PR #268) : localisation sans doublon, catégories Digital et informatique / Boutiques, artisanat et créations (Epoxy, Digital), « Voir la fiche », initiale si pas de logo, « référencés ». Restent : nom « Mode&tendances26 » à renommer dans sa fiche [R, 30 s], fiches Transport et Coursier dans l'annuaire, présentation française d'une fiche en hébreu |
| 4 | Tests des fiches pros | Partiel : fiche Nails by Alexia validée visuellement par Rebecca ; tests automatiques des liens (WhatsApp, partage, lien direct) à faire |
| 5 | Vitrine Mode & Tendances 26 | Publiée par Rebecca (aucun produit voulu). **Déployé et vérifié** (PR #271) : intitulés boutique, « 26 » insécable, icône WhatsApp, menu sans débordement, espaces réduits ; liens WhatsApp, Instagram et Appeler vérifiés sur la page publiée ; rubriques vides déjà masquées. Restent : aperçus Téléphone/Tablette/Ordinateur et bouton « Retour à l'édition » dans l'admin |
| 6 | Générateur de vitrines selon les métiers | Intitulés selon le métier (boutique, beauté, services) et intitulés personnalisables **en ligne** (PR #271) ; catalogue déjà facultatif ; restent : réglage des intitulés dans l'éditeur, lien de catalogue externe |
| 7 | Prospection | Déployé (PR #256, #259). Étapes « En attente de réponse », « À relancer », « Inscription gratuite », « Formule acceptée » à ajouter ; tests de bout en bout |
| 8 | Longue distance et tournées groupées | Audit du 3 déc. : projet › `claude/audit-livraisons-groupees-3-dec.md`. Calcul des 3 formules en admin : en ligne. À développer : montant client, objet « tournée » multi-clients avec suivi individuel, rentabilité et validation manuelle, délais, notifications, livré/non livré, bascule Express, bilan, rubrique admin, grilles. Eilat : paramètres proposés (référence commerciale § 4) |
| 9 | Conditions restaurants | Validées (retour 3 mois, frais après 60 jours) ; à intégrer dans les documents restaurants |
| 10 | Export des catalogues | **Déployé et vérifié** : PDF (PR #261) + « Copier en texte » avec durées, acomptes et conditions (PR #269) ; fichier texte complet remis à Rebecca le 3 déc. |
| 11 | Club Partenaires (scénario C) | À construire désactivé ; plafonds à confirmer |
| 12 | Coursiers | Commissions déjà conformes ; recrutement fermé par l'interrupteur existant (Réglages › Pages du site) |
| 13 | Interrupteur recrutement | Existe déjà (voir 12) ; à rendre plus visible dans l'admin |
| 14 | Calendrier iPhone | Attente des exemples de Rebecca |
| 15 | Package-lock, Firestore, sécurité | Package-lock **Déployé et vérifié** (PR #264) ; règles v43 testées sur l'émulateur |
| 16 | Non-régression et mises en production | 1564/1564 tests ; chaque mise en ligne vérifiée sur le site réel |
| 17 | Cahier des charges et feuille de route | À jour à chaque lot |
| 18 | Hébreu | En dernier |

### Demandes du 3 déc. 12h14-12h15 (à développer, sur l'existant, sans 2e système)
- **Mes supports commerciaux, version complète** : 6 rubriques avec miniatures — Mes catalogues de présentation (13 sections, ouverture plein écran et défilement des pages sans téléchargement) · Mes grilles tarifaires (système dynamique actuel conservé, données ACTIVES de l'admin comme source, RegenX confidentiel respecté) · Mon livret commercial (sommaire, chapitre seul ou livret complet) · Mes publicités et visuels (par activité et format, sans prix) · Mes arguments et outils commerciaux (messages, relances, objections, comparatifs, offres de lancement) · Mes documents et archives. Actions communes : voir, plein écran, imprimer, PDF, JPG/PNG, partage du vrai fichier (WhatsApp iPhone), copier le texte, versionner. Reprendre le kit commercial déjà réalisé (PDF et images du projet) sans réimport.
- **Gros fichiers** : stockage de fichiers sécurisé (Firebase Storage) au lieu des documents Firestore ; objectifs images 10 Mo, PDF 50 Mo, livret 100 Mo ; import de plusieurs fichiers à la fois. Demandera un bloc de règles Storage à publier par Rebecca.
- **PDF générés** : logo officiel, mise en page sans page presque vide (ex. grille Coursier du 3 déc. : 3e page quasi vide).
- **Prospection** : accès aux supports adaptés depuis la fiche d'un prospect ; test du parcours complet (création, échanges, relances, rendez-vous, proposition, conversion).
- **Admin iPhone** : voile gris corrigé (PR #273) ; titres en double et boutons trop hauts à alléger sur toutes les rubriques (fait sur Prospection et Mes supports).

### Nouvelle demande (3 déc. 11h56) : « Mes supports commerciaux » = espace de présentation sur iPhone — À développer, sur le système existant (pas de 2e système)
- Onglets Présentations · Catalogues · Grilles tarifaires, classés par activité (16 activités, dont longue distance, boutiques, formules pros, Club Partenaires, coursiers).
- Par document : consulter, plein écran, agrandir, télécharger, partager le vrai PDF (WhatsApp, e-mail), imprimer, favori, remplacer par une nouvelle version.
- Gestion : ajout PDF et images, titre, activité, ordre, recherche, date, numéro de version, brouillon / finalisé, archives, suppression confirmée. Les 9 grilles du site y sont rangées automatiquement.
- Niveaux : Public (sans prix) · Commercial · Interne (marges, commissions, rentabilité : jamais public).
- « Mon livret commercial » : tout le finalisé, ou une sélection pour un client, téléchargeable en un seul PDF ; plus tard version imprimable A4 (couverture, sommaire, pagination, QR codes, fonds perdus si besoin).

### Ce que fait Rebecca (avec ChatGPT), liste du 3 déc. 11h42
Développement du réseau (visuel « Professionnels, faites-vous connaître », démarchage, inscriptions gratuites, relances, formules payantes, restaurants et traiteurs, boutiques, autres métiers) · visuels publicitaires sans prix (général, restaurants, boutiques, réseau pro, transport, Nails, Hair, Slim & Lift, RegenX, Epoxy, Digital, formats stories) · livret commercial privé (après réception des catalogues) · dossier juriste · dossier comptable et réglementation.

## 2. Fiche pro de l'annuaire — les 7 points demandés

| # | Point | Statut |
|---|---|---|
| 1 | Bouton WhatsApp : texte visible | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 2 | Boutons séparés, sans chevauchement | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 3 | Libellés « Contacter sur WhatsApp » et « Demander un rendez-vous » | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 4 | Prestations : liste à la ligne après le titre | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 5 | Photos agrandissables au clic | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 6 | Bouton de partage pour la fiche individuelle | Déployé et vérifié (code). Affichage iPhone à confirmer [R] |
| 7 | Statistiques : clics WhatsApp, demandes de rendez-vous et partages | Déployé et vérifié (PR #255). Premiers chiffres à constater dans l'admin [R] |

## 3. Prochaines étapes — Claude [C], dans l'ordre

- **C1 — Compteurs rendez-vous et partages.** Statut : Déployé et vérifié (PR #255, 3 déc.).
- **C2 — Dépannage de la fiche pro.** Si Rebecca signale un défaut sur iPhone, correction sur la même branche de sauvegarde. Statut : À développer (dépend de son retour).
- **C3 — package-lock.json.** Déployé et vérifié (PR #264, validé par Rebecca le 3 déc.).
- **C4 — Prospection commerciale (reconstruction).** Étape 1 Déployé et vérifié (PR #256, 3 déc.) : menu ☰ → Professionnels partenaires → Prospection commerciale. Fiche prospect, offre proposée (formule, modules, détail, montant saisi à la main), statut, historique des échanges, relances J+3 et J+10 après le premier contact (décalées au lendemain si Chabbat ou fête), rendez-vous, signature, conversion en dossier « Brouillon » de l'annuaire, inscrits gratuits avec leurs centres d'intérêt, messages WhatsApp prêts sans prix, statistiques. Données : collection `prospects`.
  - Étape 2 Déployé et vérifié (PR #259) : rendez-vous dans le Calendrier (Rebecca seule), relances et rendez-vous du jour dans la notification de 7h.
  - À essayer par Rebecca [R] : créer un prospect test, ajouter un échange, vérifier la relance, le supprimer.
- **C5 — Simulateur commercial.** Déployé et vérifié (PR #259) dans Pages des pros › Forfait et tarif : coût total sur la durée, proposition en PDF, message WhatsApp prêt, « Garder cette proposition ». Les prix viennent du calcul existant. Reste [C+R] : relecture du texte du PDF par Rebecca ; « transformation en contrat » = bouton existant « Le client accepte ce tarif ».
- **C6 — Mes supports commerciaux (admin).** Déployé et vérifié (PR #261) : 9 grilles PDF tirées des vrais prix, versions datées, documents classés. Lot 4 « Mes modèles » : Déployé et vérifié (PR #262).
- **C7 — Documents.** Mettre à jour cette feuille de route et `docs/etat-du-projet.md` après chaque étape, avec dates, numéros de PR, résultats de tests et état réel des déploiements.

## 4. Ce que fait Rebecca [R]

- Sa liste du 3 déc. 11h42 (section 1 bis) : réseau, visuels, livret, juriste, comptable.
- Tests en vrai sur iPhone après chaque lot (fiches pros : agrandissement photo, WhatsApp, rendez-vous, partage).
- Seuls paramètres encore attendus : Économique longue distance pour Eilat · plafonds exacts du Club Partenaires · exemples du Calendrier iPhone.
- Publier elle-même chaque nouvelle règle Firebase, à partir de la page « Tout copier ».
- Décisions déjà validées (ne plus redemander) : voir `claude/reference-commerciale-officielle.md`.

## 5. Hors plan pour l'instant

- Appli App Store avec sons de notification propres (idée gardée, non planifiée).
- Coursiers : recrutement fermé (interrupteur existant), ouverture décidée par Rebecca quand elle en aura besoin.

## 6. Règles de travail

- Une branche GitHub par étape importante, sauvegardée dès que l'étape est terminée ; archive ZIP si GitHub est inaccessible en écriture.
- Tests avant chaque fusion ; vérification du site réel après chaque déploiement ; aucune fonctionnalité annoncée en ligne sans vérification.
- Aucun tarif, condition commerciale ou décision validée modifié sans accord de Rebecca.
- Règles Firebase : bloc complet à copier, publication par Rebecca uniquement, après son « publié ».
- Déploiement Netlify : procédure dans `docs/etat-du-projet.md`.

## 7. Chiffres de test

- 1571/1571 réussis sur main (après #273). Émulateur : v43 29/29, v37 34/34.
- Ne pas reprendre 1500, 1507, 1511, 1514, 1516, 1524 ni 1537 : aucune mesure reproductible.
