// TEXTES COMMERCIAUX PRÊTS (3 déc. 2026) — rubrique « Mes arguments et outils ».
// Sans prix (les prix sont dans les grilles, tirées du site). Personnalisables : {prenom}, {entreprise}, {activite}.
// Base de départ : ChatGPT préparera des contenus complémentaires, que Rebecca ajoute ou modifie dans l'admin.
// Parrainage des particuliers : non validé, reste en brouillon. Club Partenaires des pros : validé le 3 déc. 2026 (17 h 48).
const SITE = "rebeccaservices.com";
const m = (id, categorie, cible, activite, nom, texte, extra = {}) => ({ id: "msg_" + id, rubrique: "arguments", source: "texte", type: "text/plain", integre: true, statut: "finalise", niveau: "commercial", categorie, cible, activite, nom, texte, version: "2026-12-03", ...extra });

export const MESSAGES_COMMERCIAUX = [
  // Présentation
  m("pres_general", "Présentation", "", "general", "Présentation de Rebecca Services",
    `Bonjour {prenom}, je suis Rebecca, de Rebecca Services à Netanya. Je propose des services de coursier et de livraison, du transport privé et vers l'aéroport, le ramassage scolaire, des prestations beauté et bien-être, des créations en résine et la création de sites et d'applications. Tout se réserve simplement sur ${SITE}. Je reste à votre disposition pour toute question.`),
  m("pres_resto", "Présentation", "restaurant", "restos", "Présentation aux restaurants",
    `Bonjour {prenom}, je suis Rebecca, de Rebecca Services à Netanya. J'accompagne les restaurants et traiteurs comme {entreprise} avec une vitrine et un menu en ligne à votre nom, et des livraisons assurées par mes soins, sans commission sur vos ventes. Vous pouvez voir des exemples sur ${SITE}. Seriez-vous disponible pour un court échange cette semaine ?`),
  m("pres_pro", "Présentation", "pro", "pros", "Présentation aux professionnels",
    `Bonjour {prenom}, je suis Rebecca, de Rebecca Services. Je développe à Netanya un annuaire de professionnels indépendants. L'inscription de base est gratuite et vous rend visible auprès de nos clients. Pour {entreprise}, je peux aussi créer une vraie vitrine professionnelle (présentation, photos, prestations, WhatsApp, rendez-vous). Tout est sur ${SITE}.`),
  m("pres_boutique", "Présentation", "boutique", "pros", "Présentation aux boutiques",
    `Bonjour {prenom}, je suis Rebecca, de Rebecca Services. Je propose aux boutiques comme {entreprise} une vitrine en ligne élégante, reliée à votre WhatsApp et à votre Instagram, et des livraisons à vos clientes dans Netanya et ses environs. Vous pouvez découvrir le concept sur ${SITE}.`),
  // Prospection
  m("pros_premier_resto", "Prospection", "restaurant", "restos", "Premier contact restaurant",
    `Bonjour {prenom}, je me permets de vous contacter au sujet de {entreprise}. Je suis Rebecca, je livre à Netanya et je crée des menus en ligne pour les restaurants, sans commission. Les premiers restaurants partenaires bénéficient d'une offre de lancement. Puis-je vous la présenter en quelques minutes ?`),
  m("pros_premier_pro", "Prospection", "pro", "pros", "Premier contact professionnel",
    `Bonjour {prenom}, je suis Rebecca de Rebecca Services. Je recense les meilleurs professionnels de Netanya en {activite} pour notre annuaire. L'inscription est gratuite et chaque fiche est vérifiée avant publication. Souhaitez-vous que je vous envoie le lien d'inscription ?`),
  m("pros_inscrit", "Prospection", "pro", "pros", "Inscrit gratuit : proposer une vitrine",
    `Bonjour {prenom}, merci pour votre inscription dans l'annuaire Rebecca Services. Votre fiche est bien en ligne. Si vous le souhaitez, je peux aller plus loin pour {entreprise} avec une vitrine personnalisée ou un espace de gestion (agenda, fichier clients, rappels). Quel moment vous conviendrait pour en parler ?`),
  m("pros_particulier", "Prospection", "particulier", "general", "Faire découvrir les services",
    `Bonjour {prenom}, je suis Rebecca. Pour vos livraisons, vos courses, vos trajets vers l'aéroport ou le ramassage des enfants, je m'occupe de tout à Netanya et partout en Israël. Le prix s'affiche directement quand vous réservez sur ${SITE}. N'hésitez pas à m'écrire !`),
  // Argumentaire
  m("arg_resto", "Argumentaire", "restaurant", "restos", "Pourquoi travailler avec moi (restaurants)",
    `Avec Rebecca Services :\n• pas de commission sur vos ventes, vos clients restent les vôtres ;\n• un menu en ligne à votre nom, mis à jour chaque mois ;\n• des livraisons à la demande ou sur des créneaux réservés ;\n• une interlocutrice unique, joignable sur WhatsApp ;\n• sans engagement pour l'abonnement.\nToutes les informations : ${SITE}`),
  m("arg_pro", "Argumentaire", "pro", "pros", "Pourquoi rejoindre l'annuaire",
    `Rejoindre Rebecca Services, c'est :\n• être visible gratuitement auprès de clients de Netanya ;\n• une fiche vérifiée, qui inspire confiance ;\n• des boutons directs WhatsApp, appel et rendez-vous ;\n• la possibilité d'évoluer vers une vitrine ou un espace de gestion quand vous le souhaitez.\nInscription : ${SITE}`),
  m("arg_particulier", "Argumentaire", "particulier", "general", "Pourquoi me choisir (particuliers)",
    `• Prix affiché avant de réserver, sans surprise ;\n• ponctualité et discrétion ;\n• suivi sur WhatsApp ;\n• paiement simple : espèces, carte, Bit, Revolut, virement ou PayPal.\nRéservez sur ${SITE}`),
  // Comparatif
  m("comp_pros", "Comparatif", "pro", "pros", "Comparatif des formules professionnelles",
    `Les formules pour {entreprise} :\n• Référencement : votre fiche dans l'annuaire, gratuite.\n• Vitrine : votre page professionnelle personnalisée (présentation, photos, prestations, WhatsApp, rendez-vous).\n• Business : la Vitrine + votre espace de gestion sur téléphone, avec des modules au choix.\n• Pack Pro : la Vitrine + agenda, fichier clients, rappels et statistiques.\nJe vous envoie la grille détaillée si vous le souhaitez.`),
  m("comp_resto", "Comparatif", "restaurant", "restos", "Formule A ou B (restaurants)",
    `Deux façons de travailler ensemble :\n• Formule A, à la demande : vous m'envoyez une livraison quand vous en avez besoin, sans minimum.\n• Formule B, créneaux réservés : un livreur disponible pour vous à vos heures de pointe, à un prix par livraison plus bas.\nVous pouvez aussi combiner les deux. Je vous envoie la grille ?`),
  // Objections
  m("obj_prix", "Objections", "", "general", "« C'est trop cher »",
    `Je comprends. Le prix comprend le déplacement aller et retour, le temps passé et un service fiable, sans surprise. Je peux aussi vous proposer une formule plus économique selon vos besoins : dites-moi ce qui compte le plus pour vous.`),
  m("obj_temps", "Objections", "pro", "pros", "« Je n'ai pas le temps »",
    `Je m'occupe de tout : vous m'envoyez vos photos et vos informations sur WhatsApp, et je prépare votre fiche ou votre vitrine. Cela vous prend dix minutes.`),
  m("obj_deja", "Objections", "restaurant", "restos", "« J'ai déjà un livreur / une application »",
    `C'est très bien. Je peux venir en complément, pour les heures de pointe ou les livraisons que votre solution ne couvre pas, et sans commission sur vos ventes. Vous gardez le contrôle et vous comparez librement.`),
  m("obj_reflechir", "Objections", "", "general", "« Je vais réfléchir »",
    `Bien sûr, prenez le temps. Je vous laisse le lien ${SITE} pour tout revoir tranquillement. Puis-je vous recontacter dans quelques jours pour répondre à vos questions ?`),
  m("obj_engagement", "Objections", "pro", "pros", "« Je ne veux pas m'engager »",
    `L'inscription dans l'annuaire est gratuite et sans engagement. Vous pouvez commencer par là et voir les résultats avant de choisir une formule plus complète.`),
  // Relances
  m("rel_j3", "Relances", "", "general", "Relance J+3",
    `Bonjour {prenom}, c'est Rebecca de Rebecca Services. Je reviens vers vous au sujet de notre échange pour {entreprise}. Avez-vous eu le temps d'y réfléchir ? Je reste disponible pour répondre à vos questions.`),
  m("rel_j10", "Relances", "", "general", "Relance J+10 (dernière)",
    `Bonjour {prenom}, c'est Rebecca. Je me permets de revenir vers vous une dernière fois. Si le moment n'est pas idéal, aucun souci : dites-moi simplement quand je peux vous recontacter. Belle journée !`),
  m("rel_devis", "Relances", "particulier", "general", "Relance après un devis",
    `Bonjour {prenom}, je reviens vers vous au sujet du devis envoyé. Souhaitez-vous que je bloque la date ? Je reste disponible si vous avez une question.`),
  // Remerciements
  m("merci_client", "Remerciements", "particulier", "general", "Merci après une prestation",
    `Merci {prenom} pour votre confiance ! Ce fut un plaisir. Si vous êtes satisfait(e), un petit avis sur ${SITE} m'aiderait beaucoup. À très bientôt !`),
  m("merci_partenaire", "Remerciements", "", "pros", "Bienvenue à un nouveau partenaire",
    `Bienvenue {prenom} ! {entreprise} fait maintenant partie des partenaires de Rebecca Services. Votre page sera en ligne dès qu'elle sera prête, je vous envoie le lien. N'hésitez pas à me dire si vous souhaitez modifier quoi que ce soit.`),
  // Fidélisation
  m("fid_rappel", "Fidélisation", "particulier", "general", "Prendre des nouvelles",
    `Bonjour {prenom}, c'est Rebecca. J'espère que tout va bien ! Pour vos prochaines livraisons, courses ou trajets, je suis là. Vous réservez en un instant sur ${SITE}.`),
  m("fid_resto", "Fidélisation", "restaurant", "restos", "Point mensuel restaurant",
    `Bonjour {prenom}, petit point du mois pour {entreprise} : souhaitez-vous modifier votre menu, vos photos ou vos horaires ? Je m'en occupe, c'est compris dans votre abonnement.`),
  // Club Partenaires des professionnels (validé le 3 déc. 2026, 17 h 48) : sans montant ici (réglables dans l'admin ;
  // les montants à jour sont dans la grille des pros et dans Admin › Professionnels › Club)
  m("club_presentation", "Parrainage", "pro", "pros", "Club Partenaires : présentation aux pros",
    `Bonjour {prenom}, en tant que professionnel du réseau Rebecca Services, vous faites automatiquement partie du Club Partenaires, gratuitement. Recommandez Rebecca Services aux professionnels que vous connaissez : chaque nouveau professionnel validé grâce à vous compte pour une mise en avant de votre fiche dans l'annuaire, et chaque professionnel qui souscrit une formule Vitrine, Business ou Pack Pro vous rapporte un crédit à utiliser sur vos abonnements, modules, prestations Digital et options de visibilité. Votre code et votre lien personnels sont dans votre espace professionnel, avec le suivi de vos filleuls et de vos récompenses.`),
  m("club_relance", "Parrainage", "pro", "pros", "Club Partenaires : rappel du lien",
    `Bonjour {prenom}, petit rappel : vous connaissez un professionnel en {activite} ou dans un autre métier ? Envoyez-lui votre lien de parrainage (espace professionnel, onglet « Club ») : son inscription dans l'annuaire est gratuite, et vous êtes récompensé dès que son dossier est validé. Merci de faire grandir le réseau avec nous !`),
  // Parrainage des particuliers (non validé : brouillon)
  m("parr_client", "Parrainage", "particulier", "general", "Parrainage des particuliers (non validé)",
    `Bonjour {prenom}, vous appréciez mes services ? Parlez-en autour de vous : bientôt, chaque personne que vous recommandez vous fera bénéficier d'un avantage. Je vous tiens informé(e) dès l'ouverture.`, { statut: "brouillon", note: "Le Club Partenaires validé le 3 déc. concerne les professionnels. Le parrainage des particuliers n'est pas validé : à ne pas utiliser." }),
];
