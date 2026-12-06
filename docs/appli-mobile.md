# Appli mobile Rebecca Services — préparée le 6 décembre 2026

**État** : préparée, pas publiée (comptes Apple et Google pas encore créés). Dossier `appli-mobile/` (Capacitor 7), sans effet sur le site.

## Principe
- **Une seule appli pour les clientes** : « Rebecca Services » (`com.rebeccaservices.app`) ouvre rebeccaservices.com. Toute modification du site arrive dans l'appli sans republier.
- **Décision de Rebecca (6 déc. 14 h 44) : une seule appli pour tout le monde.** En bas du site et de l'appli, « 🔑 Se connecter » (#/connexion) : cliente (Mon compte) · professionnel partenaire, équipe Rebecca Services et coursiers (connexion de l'admin : chacun arrive dans son espace) · restaurant partenaire (lien privé collé une fois, gardé sur le téléphone). La variante « Rebecca Admin » (APPLI=admin) reste possible mais n'est plus construite.
- Connexion dans l'appli : **e-mail + mot de passe** (la connexion « avec Google » est bloquée par Google dans les applis de ce type).
- Icône et écran de démarrage : médaillon Rebecca Services sur fond noir (`appli-mobile/assets`, régénérer avec `npm run icones`).

## Construire (GitHub › Actions › « Appli mobile » › Run workflow)
- Android : `Rebecca-client.apk` et `Rebecca-admin.apk` à télécharger dans les « Artifacts » (fichiers de test, signés avec la clé de test).
- iOS : vérification que l'appli compile (simulateur), sans compte Apple.

## Installer l'appli sur le Samsung de Jérémy (avant Google Play)
1. Envoyer `Rebecca-client.apk` à Jérémy (WhatsApp ou e-mail).
2. Sur le Samsung : toucher le fichier › autoriser « Installer des applis inconnues » › Installer.
3. Ouvrir « Rebecca Services » › en bas « 🔑 Se connecter » › « Équipe Rebecca Services » › e-mail et mot de passe.

Google Play : un compte personnel récent doit d'abord faire un **test fermé avec au moins 12 testeurs pendant 14 jours** avant de pouvoir publier pour tout le monde (règle Google) ; la vérification d'identité du compte prend aussi quelques jours.

## Avant la publication (quand Rebecca crée les comptes)
- Google Play : compte développeur (25 $ une fois) ; clé de signature de publication à créer et garder ; fichier AAB signé ; fiche (textes ci-dessous, captures, icône 512, image 1024×500) ; questionnaire « sécurité des données ».
- App Store : compte Apple Developer (99 $ par an) ; certificats ; envoi par Xcode ou GitHub (macOS) ; captures iPhone. Risque : Apple refuse parfois les applis qui ne font qu'afficher un site (règle 4.2) — prévoir des fonctions propres à l'appli (notifications avec son propre son, demandé par Rebecca le 19 nov.).
- **Page de confidentialité avec une adresse directe** (obligatoire dans les deux magasins) : à ajouter (aujourd'hui elle s'ouvre seulement depuis le bas de l'accueil).

## Textes de la fiche (proposition)
- Nom : Rebecca Services
- Sous-titre (30 car.) : Services et livraisons, Netanya
- Description courte (80 car.) : Transport, livraisons, beauté et partenaires à Netanya et dans tout Israël.
- Description : Rebecca Services, votre plateforme de services au quotidien en Israël, au départ de Netanya : transport privé et aéroport, livraisons et courses, Espace Beauté (Nails Prestige, Prestige Hair, RegenX, Slim & Lift), Boutique Epoxy, Digital & Applications, annuaire des professionnels partenaires et restaurants partenaires. Réservez en quelques gestes, suivez vos demandes, retrouvez vos crédits et vos cartes cadeaux. Votre temps est précieux, je vous aide à en profiter.
- Catégorie : Style de vie (Google) / Style de vie (Apple). Sans prix dans les visuels.
