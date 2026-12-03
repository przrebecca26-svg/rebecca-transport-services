# Rebecca Services — Feuille de route jusqu'à la finalisation

*Mise à jour : jeudi 3 décembre 2026, 13 h (heure d'Israël). Dernière PR fusionnée : #276. Site en ligne vérifié après le déploiement de 12 h 50.*

**Légende**
- ✅ Déployé et vérifié
- 🟡 En ligne, à essayer par Rebecca sur son iPhone (connexion admin nécessaire)
- 🔨 En développement
- ⬜ À développer
- ⏸ Attend une décision de Rebecca

Les décisions déjà validées ne sont pas reprises : elles sont dans `claude/reference-commerciale-officielle.md`.

---

## A. Ce que Claude doit faire (dans cet ordre)

### 1. Stabilisation iPhone et ergonomie
- ✅ Accueil : zones sûres, Restaurants dans le bloc partenaires, avis, message Chabbat (PR #268).
- ✅ Annuaire : largeur de l'écran, « Voir la fiche », villes non répétées (PR #263, #268, #275).
- ✅ Vitrines : intitulés selon le métier, menu « Rubriques », bouton WhatsApp sans chevauchement (PR #271, #275).
- ✅ Admin : voile gris, onglets compacts, titre en double (PR #273).
- ⬜ Alléger les titres et boutons dans les autres rubriques admin (Demandes, Finances, Calendrier, Réglages…).
- ⬜ Vérifier menus, en-têtes, pieds de page, zones de défilement : ordinateur, tablette, Android.
- ⬜ Contrôler les liens Waze, Google Maps et Plans (terminaux de l'aéroport).
- ⬜ Vérifier les notifications et les compteurs réels.

### 2. Mes supports commerciaux (PR #261, #269, #276)
- ✅ Six rubriques distinctes : catalogues, grilles, livret, publicités, arguments, documents et archives.
- ✅ Kit commercial intégré sans réimport : 17 visuels classés dans Publicités, sans prix.
- ✅ Miniatures de chaque document (images et 1re page des PDF).
- ✅ Plein écran, glissement entre les pages, zoom, mode présentation sans boutons admin.
- ✅ Impression ; partage du vrai fichier par WhatsApp, un seul ou plusieurs à la fois ; copie du texte.
- ✅ Recherche, filtres (activité, type, mois), favoris.
- ✅ Catégories et sous-catégories créées par toi (ajouter, renommer, monter, retirer).
- ✅ Ajouter (plusieurs fichiers à la fois), remplacer (nouvelle version, l'ancienne est archivée), renommer, déplacer, archiver, supprimer avec confirmation.
- ✅ Grilles consultables à l'écran, tirées des tarifs ACTIFS de l'admin ; RegenX marquée interne.
- ✅ PDF des grilles : logo officiel, plus de dernière page presque vide.
- ✅ Livret : choix des chapitres, couverture avec logo, sommaire, numéros de page, un seul PDF.
- ✅ Accès depuis la fiche prospect (bouton « Mes supports commerciaux »).
- 🟡 Essai réel sur ton iPhone avec tes propres fichiers (voir partie B).
- ⬜ Téléchargement d'un PDF en JPG/PNG page par page (aujourd'hui : PDF ou image d'origine).
- ⬜ Ajouter dans « Arguments » les textes du kit : avantages, comparatif des formules, réponses aux objections, offres de lancement.
- ⬜ Contrôle de cohérence PDF ↔ admin ↔ site client, rubrique par rubrique.

### 3. Stockage et sécurité des documents
- ✅ Stockage Firestore découpé, gratuit, 25 Mo par fichier, 600 Mo réservés : le site garde toujours au moins 400 Mo.
- ✅ Compteur, alertes à 50, 70 et 80 %, estimation des coûts (0 ₪ aujourd'hui).
- ✅ Compression des images sans perte visible ; doublons détectés ; contrôle d'intégrité à chaque ouverture.
- ✅ Imports interrompus nettoyés automatiquement ; suppression complète des morceaux.
- ✅ Cache sur le téléphone ; sauvegarde complète en ZIP.
- ✅ Confidentialité vérifiée sur l'émulateur (51 contrôles) : public, clientes, partenaires et e-mail non vérifié refusés.
- ⏸ Exclusion des données binaires des index Firestore : réglage dans la console, à faire par toi (partie B).
- ⬜ Migration future vers Firebase Storage (seulement si tu décides un jour du forfait payant) : les catégories, favoris et archives sont déjà prévus pour suivre.

### 4. Catalogues
- ⬜ Ajouter : ramassage scolaire ; les 3 formules longue distance ; explication RegenX (diagnostic seul) ; Nails, dépose offerte pour tes poses (60/80 ₪ sinon) ; Hair, acompte mariée 40 % ; conditions de maintenance Digital (250/450/750 ₪ par mois, sans engagement).
- ⬜ Export complet des catalogues (PDF + texte copiable) depuis la rubrique.

### 5. Tarifs et moteur de calcul
- ⬜ Comparer admin, PDF et moteur de réservation (transport, courses, Hatan & Kala, déménagement, scolaire, restaurants, pros, Beauté, Digital).
- ⬜ Vérifier plafond Netanya, prix fixes par ville, aller-retour, suppléments (nuit, urgence, attente, arrêts, bagages, péages).
- ⬜ Appliquer l'acompte mariée de 40 % à la réservation Hair.

### 6. Transport privé et coursier
- ⬜ Montant estimatif longue distance affiché au client (moteur du Devis rapide réutilisé).
- ⬜ Les 3 formules longue distance (Eilat : ⏸ attend ta validation).
- ⬜ Fiches Transport et Coursier Rebecca Services dans l'annuaire.
- ⬜ Test complet : aller simple, aller-retour, aéroport avec et sans vol, scolaire, urgent, programmé, acomptes, annulations, rentabilité avec retour à vide.

### 7. Livraisons et tournées groupées
- ⬜ Objet « tournée » complet : particuliers, boutiques, pros et restaurants dans une même tournée.
- ⬜ Regroupement par destination, secteur et créneau ; ordre des arrêts ; délai par colis.
- ⬜ Rentabilité de la tournée entière avant validation manuelle (jamais de départ automatique).
- ⬜ Notifications et suivi individuels ; livré / non livré / à repasser ; bascule vers Express ; bilan financier.
- ⬜ Les trois formules et leurs délais affichés au client.

### 8. Annuaire des professionnels
- ⬜ Vrais logos des pros sur les cartes à la place des initiales.
- ⬜ Un pro visible dans toutes ses sous-catégories pertinentes.
- ⬜ Contrôle des descriptions, coordonnées, filtres ville / métier / spécialité, compteurs.
- ✅ Activités Rebecca Services toujours en tête ; validation manuelle conservée.

### 9. Vitrines professionnelles
- ⬜ Contrôler PR #271 et #275 sur toutes les vitrines et sur le générateur.
- ⬜ Vérifier Vitrine / Business / Pack Pro, galeries, quotas, rubriques vides masquées, agendas sans double réservation.

### 10. Restaurants
- ⬜ Vérifier les 7 modèles, les commandes (site externe, panier WhatsApp, menu PDF), formules A et B, suivi des livreurs.
- ⬜ Suivi des offres de lancement et des places restantes (10 premiers).

### 11. Prospection
- 🟡 Rubrique en ligne (Suivi, Inscrits gratuits, Statistiques, relances J+3 / J+10 hors Chabbat, simulateur, proposition PDF).
- ⬜ Étapes supplémentaires, test du parcours complet, lien vers les contrats partenaires.

### 12. Club Partenaires
- ⬜ Construire le Club **désactivé** (scénario C), paramètres réglables ; ⏸ chiffres définitifs à valider par toi.

### 13 à 15. Beauté, Epoxy, Digital
- ⬜ Vérifier prestations, durées, réservations, rappels, cartes cadeaux (Beauté).
- ⬜ Produits, options, commandes et fabrication (Epoxy).
- ⬜ Offres et maintenance mensuelle sans engagement (Digital).

### 16 à 20. Agenda, comptes, finances, espace client, sécurité
- ⬜ Agenda iPhone ⏸ (attend tes exemples), doubles réservations, Chabbat et fêtes.
- ⬜ Droits de Jérémy et des opérateurs, séparation des finances.
- ⬜ Finances : chiffre d'affaires, bénéfice, Wolt, coûts kilométriques, exports.
- ⬜ Parcours client complet, 17 sujets d'assistance.
- ⬜ Audit des règles publiées (v43), sauvegardes et restauration, nettoyage des données de démonstration.

### 21 à 25. Fin du projet
- ⬜ Référencement Google, aperçus de partage, QR codes.
- ⬜ Version hébraïque complète (en dernier).
- ⬜ Recette finale, sauvegarde finale, guide administrateur, documentation technique.

---

## B. Ce que Rebecca doit faire

### Aujourd'hui, sur l'iPhone (5 minutes)
- [ ] Admin › Mes supports commerciaux : ouvrir les 6 rubriques et vérifier que tout s'affiche.
- [ ] Publicités : ouvrir un visuel en plein écran, glisser vers le suivant, essayer « Présenter ».
- [ ] « Sélectionner » 2 visuels › « Partager » › WhatsApp : vérifier que les vraies images partent.
- [ ] Catalogues › « Ajouter » : importer 1 PDF et 2 images (plusieurs à la fois).
- [ ] Grilles : ouvrir une grille, puis « PDF / WhatsApp » (logo en haut, pas de page presque vide).
- [ ] Livret : cocher 3 chapitres, « Créer le livret ».
- [ ] Prospection : ouvrir une fiche prospect › « Mes supports commerciaux ».
- [ ] Me dire ce qui ne va pas, avec une capture si possible.

### Réglage Firebase (facultatif, recommandé, 3 minutes)
- [ ] Console Firebase › Firestore › Index › onglet « Exemptions » (Single field) › « Ajouter une exemption ».
- [ ] Collection : `supportsCommerciaux` · champ : `d` · décocher tous les index › Enregistrer.
- [ ] Recommencer avec le champ `donnees`.

Ce réglage évite d'indexer inutilement le contenu des fichiers. Il ne change rien au fonctionnement ni à la sécurité, et ne coûte rien.

### Décisions à me donner
- [ ] Valider les paramètres d'Eilat (150 ₪ par colis, 1 500 ₪ minimum, « À la prochaine tournée confirmée »).
- [ ] Valider les chiffres du Club Partenaires (plafonds, parrain 30 ₪, filleul 10 ₪).
- [ ] M'envoyer des exemples pour le calendrier.
- [ ] Me dire si un jour tu veux passer au stockage payant (sinon tout reste gratuit).

### Hors site
- [ ] Faire relire les conditions par un juriste ; voir le comptable ; choisir le logiciel de facturation agréé.
- [ ] Diffuser le visuel de recrutement des pros dans les groupes WhatsApp.
- [ ] Démarcher les restaurants et les pros (10 places à l'offre de lancement).

---

## C. Liste pour ChatGPT (relecture et visuels, jamais de prix)

- [ ] Créer les visuels publicitaires sans prix (posts, stories, flyers) dans l'identité noir, or rose, rose poudré, avec les vrais logos. Les ajouter ensuite dans « Mes publicités et visuels ».
- [ ] Relire les textes des catalogues ajoutés (ramassage, longue distance, RegenX, maintenance Digital) : style et clarté seulement.
- [ ] Proposer des réponses aux objections et des arguments de vente. Claude vérifie leur cohérence avec le site avant de les intégrer.
- [ ] En toute fin de projet : relire la traduction en hébreu.
