# Rebecca Services — Documentation technique

*Version du 4 décembre 2026 (fin du point 15). Pour reprendre le projet sans rien perdre : architecture, déploiement, sécurité, tests, sauvegardes.*

## 1. Vue d'ensemble

| Élément | Valeur |
|---|---|
| Site | https://rebeccaservices.com (espace privé : /admin) |
| Dépôt | GitHub `przrebecca26-svg/rebecca-transport-services`, branche **main** |
| Hébergement | Netlify, site `rebecca-services-netanya` (id c407a8e6-6e29-4623-a3ef-6adb42777726) |
| Base de données | Firebase Firestore, projet `rebecca-transport` ; authentification Firebase (Google ou e-mail vérifié) |
| Application | React 19 + Vite, une seule page (routes en `#/…`) ; PWA (manifest, service worker `public/sw.js`) |
| Bibliothèques | firebase 11, jszip, pdf-lib, pdfjs-dist, qrcode |
| Administratrice | `przrebecca26@gmail.com` (adresse vérifiée) = `estAdmin()` dans les règles |

## 2. Organisation du code (`app/`)

| Dossier | Contenu |
|---|---|
| `src/*.jsx` | Écrans (site client, `Admin.jsx` + rubriques, `Finances.jsx`, `Bilan.jsx`, `EspacePro.jsx`…) |
| `src/components/` | Composants (catalogues Beauté / Epoxy / Digital, `TourneesGroupees`, `VitrinePro`, `IncidentsCoursiers`, `QrCodesSite`, `SauvegardesAuto`…) |
| `src/pricing/` | **Règles pures, sans base de données**, toutes testées : moteur de prix (`engine.js`, `config.js` = TARIFS, `etudePrix.js`), finances (`financesAnnee.js`, `monMois.js`, `ventesEpoxy.js`, `statistiques.js`), tournées (`tourneesGroupees.js`, `coursesGroupees.js`), pros (`pros.js`, `pagesPro.js`, `club.js`), coursiers, prospection, sauvegarde, assistance… |
| `src/*Base.js` | Lecture / écriture Firestore (transactions pour éviter les écrasements : pages pros, dossiers, Club, tournées) |
| `netlify/functions/` | Fonctions serveur (voir § 4) |
| `public/` | Fichiers servis tels quels : kit PDF (`brand/kit/`), pages de référencement (`services/`, `he/services/`), `sitemap-base.xml`, `robots.txt`, manifest, icônes |
| `tests/` | `lancer.mjs` lance toutes les suites (1 670 tests au 4 déc.) ; `empreintes.json` = non-régression ; `tests/regles/` = tests des règles sur émulateur |
| `../outils/` | Générateurs (PDF du kit, pages SEO) et tests de règles v44 / v45 / Club / supports |
| `../firestore.rules` | Règles en vigueur (en-tête = historique des versions) |
| `../docs/` | Cahier des charges (décisions, PR, essais), état du projet, feuille de route, ce document, guide administrateur |

## 3. Données (Firestore)

- Collections principales : `demandes` (toutes les prestations, avec `suivi/{id}` = copie lisible par la cliente), `mouvements` (paiements), `depenses`, `autresRevenus` (Wolt), `clients`, `commandes` (Epoxy), `projetsDigital`, `catalogue`, `reglages/*` (publics sauf quelques-uns), `admin/*` (Rebecca seule : `prosDossiers`, `clubPartenaires`, `tourneesGroupees`, `coursiersIncidents`, `wolt`, `reglages`…), restaurants (`restos`, `contratsRestos`, `menusRestos`, `commandesResto`…), pros (`prosComptes`, `prosAgenda`, `prosRdv`, `pagesPubliques`, `pagesProEdition`, `pagesDroits`…), `prospects`, `assistance` (+ sous-collection `messages`).
- Les gros contenus sont rangés en JSON texte dans un champ `json` (dossiers, tournées, incidents, registres).
- Dates : `creeLe` / `majLe` = horodatages serveur ; dates métier = texte `AAAA-MM-JJ` (heure d'Israël).

## 4. Fonctions Netlify

| Fonction | Déclenchement | Rôle |
|---|---|---|
| `alerte-demandes` | toutes les 5 min | Notifications (nouvelle demande, commande, vitrine modifiée…), journée du soir / du matin (avec la prospection), rappels 15 min avant, vols |
| `rappels-auto` | 17 h UTC chaque jour | Rappels par e-mail aux clientes |
| `releve-restos` | dimanche 7 h UTC | Relevé de la semaine aux restaurants |
| `sauvegarde-hebdo` | dimanche 18-19 h UTC (21 h Israël) | Copie complète (59 collections + messages d'assistance) dans `sauvegardes`, 8 semaines gardées |
| `assistance`, `commande-resto`, `contrat-resto` | appel du site | Notification immédiate |
| `insertion` | appel du site | Une course peut-elle s'insérer dans la journée |
| `agenda-ics` | appel | Agenda iPhone (abonnement ICS) |
| `page-pro` (`/p/*`), `page-photo` (`/p-photo/*`) | adresse | Vitrine d'un pro avec aperçu de partage, photo d'aperçu |
| `sitemap` (`/sitemap.xml`) | adresse | Plan fixe + vitrines publiées |

Variables Netlify : `ROBOT_EMAIL`, `ROBOT_MDP` (compte robot ; fiche `robots/{uid}` active), `EMAILJS_PRIVEE`, `VAPID_PRIVEE` (notifications push). Le robot **lit** toute la base (règle générale v26) et n'écrit que là où les règles le prévoient.

## 5. Sécurité (règles Firestore)

- Fichier `firestore.rules`. Publication **par Rebecca** (console Firebase › Firestore › Règles), à partir d'une page « Tout copier ».
- Versions récentes : v43 (3 déc.), **v44** (4 déc., publiée : droits des pros, vitrine autonome, agenda payant, accès commercial de l'équipe), **v45** (4 déc., à publier : `allow create` pour Rebecca seulement si `restaureLe == request.time`, pour la récupération des fiches disparues).
- Audit du 4 déc. : 73 collections testées depuis l'extérieur ; 65 fermées, 8 publiques sans donnée privée (activités, agenda sans nom, créneaux, fermetures, photos du catalogue, disponibilités de l'équipe, agendas des pros).
- Tests de règles : démarrer l'émulateur (`npx firebase-tools@13 emulators:start --only auth,firestore --project rebecca-transport`, Firestore sur 127.0.0.1:8089), copier `firestore.rules` dans `app/`, puis depuis `app/` : `node ../outils/regles-v45-emulateur.mjs`, `node ../outils/regles-v44-emulateur.mjs`, etc. (`@firebase/rules-unit-testing` installé avec `--no-save`).

## 6. Travailler, tester, déployer

1. `cd app && npm install` (une fois).
2. Branche de travail ; modifications ; **`npm test`** (toutes les suites doivent passer) ; **`npx vite build`**.
3. Essai sur émulateur si besoin : `VITE_EMULATEUR=1 npx vite build --outDir /tmp/dist-emu` puis `npx vite preview --outDir /tmp/dist-emu --port 4173`.
4. PR vers `main` (fusion « squash ») ; une branche `sauvegarde-avant-pr-N` garde l'ancien `main`.
5. Déploiement Netlify (outil MCP Netlify `deploy-site`, puis la commande `npx @netlify/mcp … --proxy-path …` depuis la racine du dépôt). **Avant** : sortir `app/node_modules` (sinon erreur 500) et supprimer `app/dist` ; les remettre après.
6. Vérification en ligne : pages publiques sans erreur, nouveaux fichiers servis (comparaison des noms de fichiers construits), écrans admin par Rebecca.
7. Mettre à jour `docs/cahier-des-charges.md` (§ numéroté, PR, tests, déploiement), `docs/etat-du-projet.md`, `docs/feuille-de-route-finale.md` et, dans le projet Claude, `claude/suivi-3-dec-soir.md` — **au fur et à mesure** (règle du 4 déc.).

## 7. Non-régression

`tests/reference.test.mjs` calcule une empreinte par groupe de résultats et la compare à `tests/empreintes.json`. Si un ajout volontaire change une empreinte, **vérifier d'abord** que l'ancienne empreinte est retrouvée sans les champs ajoutés, puis ne mettre à jour **que** la ligne concernée (ne pas lancer `--enregistrer` seul : d'autres groupes dépendent de l'ordre des suites).

## 8. Sauvegardes

- Liste commune : `src/pricing/sauvegarde.js` (`COLLECTIONS_SAUVEGARDE`, `SOUS_COLLECTIONS`, `HORS_SAUVEGARDE`), utilisée par le bouton du Bilan et par `sauvegarde-hebdo`.
- Récupération : `lireSauvegarde` (deux formats), `fichesDisparues`, `ficheAEcrire` (dates « …Le » redeviennent des horodatages) ; écran Finances › Bilan › Sauvegardes automatiques › « Récupérer des fiches disparues ». Jamais d'écrasement.
- Pages des pros : sauvegarde / restauration ZIP propre (Pages des pros).

## 9. Référencement

`index.html` (titre, description, Open Graph, vérification Google), pages statiques `services/` et `he/services/` (générateur `outils/generer-pages-seo.py`, qui écrit `sitemap-base.xml` et `robots.txt`), plan du site dynamique (`/sitemap.xml`), vitrines `/p/…` avec aperçu de partage. QR codes : vitrines (Pages des pros) et pages de Rebecca (Mes supports commerciaux › Mes QR codes).

## 10. Points connus / à faire

- 16. Version hébraïque complète (en dernier, relecture par une personne qui lit l'hébreu).
- Agenda iPhone : vérifications réelles de Rebecca.
- Gestes en attente de Rebecca : voir `claude/suivi-3-dec-soir.md`.
