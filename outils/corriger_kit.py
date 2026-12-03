"""Corrections du 3 déc. 2026 (après-midi) sur les PDF du kit : liste exacte des changements."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
import kitfix, pymupdf
from PIL import Image, ImageDraw, ImageFilter

DOCS = "/home/claude/rebecca-transport-services/app/public/brand/kit/docs/"
OUT = "/home/claude/out/"

CHABBAT_PARTENAIRES = ("Rebecca Services ne travaille pas pendant Chabbat et les fêtes juives ; "
                       "les partenaires restent joignables selon leurs propres horaires.")
PARTENAIRES = ["pros-independants", "restaurants", "traiteurs", "boulangeries-patisseries",
               "boutiques-vetements-accessoires", "commerces-alimentaires", "artisans", "pros-beaute",
               "coursiers-partenaires", "presentation-restaurants-traiteurs",
               "presentation-boutiques-commerces", "presentation-reseau-professionnels"]

REGENX_PRIX = ("Sur rendez-vous à Netanya · réservation en ligne sur rebeccaservices.com · pas de rendez-vous pendant "
               "Chabbat et les fêtes. Diagnostic obligatoire : 150 ₪. Les protocoles cheveux, barbe et sourcils ne sont "
               "pas publiés : leur prix vous est communiqué personnellement après le diagnostic, seulement si le "
               "protocole peut vous convenir.")

SPECIFIQUES = {
    "transport-prive": {0: [
        {"cherche": "Les tarifs figurent dans la grille",
         "nouveau": "Longues distances partout en Israël : montant calculé et affiché avant la réservation, sur rebeccaservices.com.", "largeur": 500}]},
    "coursier-et-livraison": {0: [
        {"cherche": "Les tarifs figurent dans la grille",
         "nouveau": "Longue distance (au-delà de 50 km) : 3 formules, Express, Standard ou Économique, avec un montant calculé sur rebeccaservices.com.", "largeur": 500}]},
    "presentation-transport-livraison": {
        0: [{"cherche": "Netanya à toute", "nouveau": "Netanya à tout", "remplace": True}],
        1: [{"cherche": "Départ de Netanya, longues", "suite": ["distances sur devis selon les", "disponibilités."],
             "nouveau": "Départ de Netanya, longues distances : montant calculé et affiché tout de suite."}],
        3: [{"cherche": "Espèces, carte, Bit ou Revolut.",
             "nouveau": "Espèces, carte, Bit, Revolut, virement ou PayPal. Le reste à payer est toujours clair."}]},
    "prestige-hair": {1: [
        {"cherche": "Coiffure de mariée et essai (acompte", "suite": ["demandé)"],
         "nouveau": "Coiffure de mariée et essai (acompte de 40 %)"}]},
    "regenx": {1: [
        {"cherche": "Diagnostic personnalisé (obligatoire", "suite": ["avant tout soin)"],
         "nouveau": "Diagnostic obligatoire : 150 ₪"},
        {"cherche": "Sur rendez-vous à Netanya · réservation", "suite": ["tarifs figurent dans la grille Beauté."],
         "nouveau": REGENX_PRIX}]},
    "beaute-4-activites": {
        2: [{"cherche": "Coiffure de mariée et essai (acompte", "suite": ["demandé)"],
             "nouveau": "Coiffure de mariée et essai (acompte de 40 %)"}],
        3: [{"cherche": "Diagnostic personnalisé (obligatoire", "suite": ["avant tout soin)"],
             "nouveau": "Diagnostic obligatoire : 150 ₪"},
            {"cherche": "Sur rendez-vous à Netanya · réservation", "suite": ["tarifs figurent dans la grille Beauté."],
             "nouveau": REGENX_PRIX}]},
    "catalogue-beaute": {
        2: [{"cherche": "Coiffure de mariée et essai", "nouveau": "Coiffure de mariée et essai (acompte de 40 %)"}],
        3: [{"cherche": "Un diagnostic personnalisé d'abord",
             "nouveau": "Un diagnostic obligatoire d'abord (150 ₪), pour savoir ce qui est adapté à votre cas"},
            {"cherche": "Un programme établi avec vous après le diagnostic",
             "nouveau": "Prix du protocole communiqué après le diagnostic, seulement s'il peut vous convenir"}],
        5: [{"cherche": "Un acompte peut être demandé",
             "nouveau": "Un acompte selon la prestation (40 % pour les mariées) ; je confirme votre rendez-vous."}]},
    "digital-applications": {
        1: [{"cherche": "Maintenance : Sérénité, Confort,", "suite": ["Premium"],
             "nouveau": "Maintenance mensuelle sans engagement : Sérénité, Confort, Premium"}],
        2: [{"cherche": "Corrections, mises à", "suite": ["jour et améliorations,", "avec des délais de", "réponse garantis."],
             "nouveau": "Mensuelle, sans engagement, arrêt quand vous voulez. Corrections, mises à jour, améliorations."}],
        4: [{"cherche": "Formules, options et maintenance : voir la grille",
             "nouveau": "Maintenance mensuelle sans engagement : arrêt quand vous voulez, sans frais, effectif à la fin du mois payé ; le site reste en ligne. Formules et options : voir la grille Digital & Applications.",
             "largeur": 500}]},
    "presentation-digital": {1: [
        {"cherche": "Sérénité, Confort ou", "suite": ["Premium : corrections, mises", "à jour et améliorations."],
         "nouveau": "Sérénité, Confort ou Premium, mensuelle et sans engagement : corrections, mises à jour, améliorations."}]},
    "restaurants": {1: [
        {"cherche": "Pour les 10 premiers restaurants qui",
         "suite": ["signent leur contrat partenaire : la", "création de la vitrine et du menu est", "offerte. Abonnement sans", "engagement, sans commission."],
         "nouveau": "10 premiers restaurants : menu en ligne créé gratuitement, puis 29 ₪ par mois pendant 12 mois. Sans engagement, sans commission."}]},
}


def generiques(nom, page):
    eds = []
    for l in kitfix.lignes(page):
        t = l["texte"]
        if "toute Israël" in t or "Toute Israël" in t:
            eds.append({"cherche": t, "nouveau": t.replace("toute Israël", "tout Israël").replace("Toute Israël", "Tout Israël")})
        if nom in PARTENAIRES and t.strip() == "Aucun service pendant Chabbat et les fêtes juives.":
            eds.append({"cherche": t, "nouveau": CHABBAT_PARTENAIRES, "largeur": 440, "interligne": 17.5})
    return eds


def medaillon():
    chemin = OUT + "medaillon-rond.png"
    im = Image.open("/home/claude/fonts/medaillon1024.png").convert("RGBA")
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).ellipse((10, 10, 1014, 1014), fill=255)
    im.putalpha(m.filter(ImageFilter.GaussianBlur(2)))
    im.resize((480, 480), Image.LANCZOS).save(chemin)
    return chemin


def traiter(nom):
    doc = pymupdf.open(DOCS + nom + ".pdf")
    spec = SPECIFIQUES.get(nom, {})
    changes = 0
    for num, page in enumerate(doc):
        eds = generiques(nom, page)
        deja = {e["cherche"] for e in spec.get(num, [])}
        eds = [e for e in eds if e["cherche"] not in deja] + spec.get(num, [])
        if eds:
            kitfix.corriger(page, eds)
            changes += len(eds)
    if nom == "beaute-4-activites":
        doc[0].insert_image(pymupdf.Rect(466, 574, 550, 658), filename=medaillon())
        changes += 1
    if nom == "catalogue-beaute":
        xref = [i for i in doc[0].get_images() if i[0] == 50]
        if xref:
            doc[0].replace_image(50, filename=medaillon())
            changes += 1
    if changes:
        doc.subset_fonts()
        doc.save(OUT + nom + ".pdf", garbage=4, deflate=True)
    doc.close()
    return changes


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    noms = sys.argv[1:] or sorted(f[:-4] for f in os.listdir(DOCS) if f.endswith(".pdf"))
    for n in noms:
        try:
            print(n, traiter(n))
        except Exception as ex:
            print("ERREUR", n, ex)
