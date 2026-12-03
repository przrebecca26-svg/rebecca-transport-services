"""Fiches « Coursiers partenaires » du kit commercial (3 déc. 2026).

Génère, depuis les règles validées du site (donnees.mjs), les deux documents du kit :
  - coursiers-partenaires.pdf (5 pages) et fiche-coursiers-partenaires.pdf (1 page),
  - leurs miniatures (mini/*.jpg) et un JPG de chaque page dans /tmp/kit-coursiers-jpg (contrôle).
À relancer si la commission, le règlement ou les justificatifs changent :
    python3 outils/kit-coursiers/generer.py
Le recrutement reste fermé tant que Rebecca n'ouvre pas la page #/partenaire : les fiches ne promettent rien
et renvoient vers Rebecca (WhatsApp) ou le lien de candidature qu'elle envoie.
"""
import json, os, subprocess, base64, html
from playwright.sync_api import sync_playwright

ICI = os.path.dirname(os.path.abspath(__file__))
RACINE = os.path.dirname(os.path.dirname(ICI))
DOCS = os.path.join(RACINE, "app/public/brand/kit/docs")
D = json.loads(subprocess.check_output(["node", os.path.join(ICI, "donnees.mjs")], cwd=RACINE))

def b64(nom):
    with open(os.path.join(ICI, nom), "rb") as f:
        return base64.b64encode(f.read()).decode()
def b64abs(chemin):
    with open(chemin, "rb") as f:
        return base64.b64encode(f.read()).decode()

FONTS = "".join(
    f"@font-face{{font-family:'{fam}';font-weight:{w};font-style:{st};src:url(data:font/woff2;base64,{b64(f)}) format('woff2');}}"
    for fam, w, st, f in [
        ("Cormorant", 500, "normal", "cormorant-garamond-latin-500-normal.woff2"),
        ("Cormorant", 600, "normal", "cormorant-garamond-latin-600-normal.woff2"),
        ("Cormorant", 500, "italic", "cormorant-garamond-latin-500-italic.woff2"),
        ("Manrope", 300, "normal", "manrope-latin-300-normal.woff2"),
        ("Manrope", 400, "normal", "manrope-latin-400-normal.woff2"),
        ("Manrope", 600, "normal", "manrope-latin-600-normal.woff2"),
        ("Manrope", 700, "normal", "manrope-latin-700-normal.woff2"),
    ]
)
PHOTO = b64("photo-livraison.jpg")
LOGO = b64abs(os.path.join(RACINE, "app/public/brand/logo-rebecca-services.png"))
e = html.escape
shek = lambda x: (f"{x:.2f}".rstrip("0").rstrip(".")).replace(".", ",") + " ₪"
C = D["commission"]
vouvoyer = lambda t: t.replace("Photo de ton sac isotherme (le tien, pas un sac Wolt)", "Photo de votre sac isotherme personnel")

CSS = FONTS + """
@page{size:A4;margin:0}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#0d0a0b;color:#e7dbd8;font-family:Manrope;font-weight:400;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.page{width:210mm;height:297mm;position:relative;overflow:hidden;page-break-after:always;
 background:radial-gradient(ellipse at 50% -10%,#2a1d1f 0%,#120d0e 45%,#0b0809 100%);padding:16mm 16mm 20mm}
.page:last-child{page-break-after:auto}
.sur{font-weight:600;font-size:8.5pt;letter-spacing:.32em;color:#d9a093;text-transform:uppercase}
h1{font-family:Cormorant;font-weight:600;font-size:30pt;color:#fbf3f0;line-height:1.08;margin:6mm 0 4mm}
h2{font-family:Cormorant;font-weight:600;font-size:15pt;color:#f3d9d2;margin:0 0 2mm}
.filet{width:22mm;height:1.2px;background:linear-gradient(90deg,#d9a093,#f1c6b8);margin:0 0 6mm}
p,li{font-size:9.6pt;line-height:1.55;color:#d9ccc9}
.intro{font-size:10.5pt;color:#e7dbd8;margin-bottom:6mm}
.grille{display:grid;grid-template-columns:1fr 1fr;gap:4mm}
.g3{grid-template-columns:1fr 1fr 1fr}
.carte{border:1px solid rgba(217,160,147,.28);border-radius:4mm;padding:5mm;background:linear-gradient(160deg,rgba(255,255,255,.045),rgba(255,255,255,.01))}
.carte p{font-size:9pt}
ul{padding-left:4.5mm}
li{margin-bottom:1.6mm}
li::marker{color:#d9a093}
.chiffre{font-family:Cormorant;font-weight:600;font-size:24pt;color:#f1aeb7;line-height:1}
.pied{position:absolute;left:16mm;right:16mm;bottom:9mm;border-top:1px solid rgba(217,160,147,.25);padding-top:3mm;display:flex;justify-content:space-between;font-size:7.5pt;letter-spacing:.06em;color:#9c8d8f}
table{width:100%;border-collapse:collapse;margin-top:2mm}
th,td{text-align:left;font-size:9pt;padding:2.4mm 2mm;border-bottom:1px solid rgba(217,160,147,.18);vertical-align:top}
th{font-weight:600;color:#f3d9d2;font-size:8.5pt;letter-spacing:.04em}
td.n{white-space:nowrap;text-align:right}
.note{font-size:8.3pt;color:#a99a9c;line-height:1.5;margin-top:3mm}
.etapes{counter-reset:e;display:grid;grid-template-columns:1fr;gap:2.6mm}
.etape{display:flex;gap:4mm;align-items:flex-start}
.etape b{font-family:Cormorant;font-weight:600;font-size:17pt;color:#f1aeb7;min-width:7mm;line-height:1}
.etape p strong{color:#f3d9d2;font-weight:600}
.badge{display:inline-block;border:1px solid rgba(217,160,147,.5);border-radius:99px;padding:1.2mm 3.5mm;font-size:8pt;letter-spacing:.12em;color:#f1c6b8;text-transform:uppercase}
/* couverture */
.couv{padding:0;display:flex;flex-direction:column;align-items:center;text-align:center}
.couv .haut{padding:18mm 16mm 0}
.couv img.logo{width:30mm;height:30mm;border-radius:50%;box-shadow:0 0 18px rgba(241,174,183,.35)}
.couv h1{font-size:44pt;margin:7mm 0 3mm}
.couv .sous{font-family:Cormorant;font-style:italic;font-weight:500;font-size:16pt;color:#f1c6b8;margin-bottom:8mm}
.couv .photo{width:168mm;height:109mm;border-radius:5mm;overflow:hidden;border:1px solid rgba(217,160,147,.35);box-shadow:0 10px 40px rgba(0,0,0,.6)}
.couv .photo img{width:100%;height:100%;object-fit:cover}
.couv .lignes{margin-top:9mm;font-size:8.5pt;letter-spacing:.28em;color:#d9a093;text-transform:uppercase}
.couv .contact{position:absolute;bottom:14mm;left:0;right:0;font-size:9pt;letter-spacing:.12em;color:#cbbcb9}
.couv .illu{position:absolute;bottom:5mm;right:8mm;font-size:6pt;color:#7d7072}
.cadre{position:absolute;inset:7mm;border:1px solid rgba(217,160,147,.22);border-radius:3mm;pointer-events:none}
"""

def pied(titre="COURSIERS PARTENAIRES"):
    return f'<div class="pied"><span>REBECCA SERVICES · {titre}</span><span>rebeccaservices.com</span></div>'

def couverture():
    return f"""<section class="page couv"><div class="cadre"></div>
<div class="haut"><img class="logo" src="data:image/png;base64,{LOGO}"><div class="sur" style="margin-top:7mm">Partenaires Rebecca Services</div>
<h1>Coursiers partenaires</h1><div class="sous">Livraisons et courses, en indépendant, à votre rythme.</div></div>
<div class="photo"><img src="data:image/jpeg;base64,{PHOTO}"></div>
<div class="lignes">Livraisons · Courses et achats · Netanya et tout Israël</div>
<div class="contact">rebeccaservices.com &nbsp;·&nbsp; WhatsApp 054-738-0193 &nbsp;·&nbsp; @rebecca_services</div>
<div class="illu">Visuel d'illustration</div></section>"""

def partenariat():
    return f"""<section class="page"><div class="sur">Le partenariat</div><h1>Travailler avec Rebecca Services</h1><div class="filet"></div>
<p class="intro">Rebecca Services livre colis, clés, documents et achats à Netanya et partout en Israël. Je confie une partie de ces missions à des coursiers indépendants, sérieux et ponctuels, validés un par un.</p>
<div class="grille">
<div class="carte"><h2>Vos missions</h2><ul>{''.join(f'<li>{e(s)}</li>' for s in D['services'])}<li>Jamais de transport de personnes, ni les autres activités de Rebecca Services.</li></ul></div>
<div class="carte"><h2>Ce que je vous apporte</h2><ul><li>Des missions proposées selon vos jours, vos horaires et votre secteur.</li><li>Un prix fixé par la grille du site : rien à négocier avec le client.</li><li>Votre espace coursier : missions, preuves de livraison, relevés.</li></ul></div>
<div class="carte"><h2>Vous restez indépendant</h2><ul><li>Vous travaillez sous votre osek ({e(' ou '.join(o.lower() for o in D['osek']))}) et déclarez vous-même vos revenus.</li><li>Vous choisissez vos disponibilités et acceptez les missions qui vous conviennent.</li></ul></div>
<div class="carte"><h2>Confiance et confidentialité</h2><ul><li>Chaque candidature est vérifiée par Rebecca.</li><li>Vos documents sont visibles par Rebecca seule.</li><li>Vous respectez la confidentialité de ce que vous transportez.</li></ul></div>
</div>
<div class="carte" style="margin-top:4mm"><h2>Moyens de déplacement acceptés</h2><p>{e(' · '.join(v['nom'] for v in D['vehicules']))}</p></div>
{pied()}</section>"""

def remuneration():
    ex = "".join(f"<tr><td>Livraison jusqu'à {x['km']} km</td><td class='n'>{shek(x['prix'])}</td><td class='n'>{shek(x['commission'])}</td><td class='n'><b style='color:#f3d9d2'>{shek(x['net'])}</b></td></tr>" for x in D["exemples"])
    n, c = C["normale"], C["commercant"]
    return f"""<section class="page"><div class="sur">Rémunération</div><h1>Ce que vous gagnez</h1><div class="filet"></div>
<p class="intro">Chaque course est payée par le client au prix de la grille Rebecca Services. Vous recevez ce prix, moins la commission de Rebecca Services.</p>
<div class="grille g3">
<div class="carte"><div class="chiffre">{n['taux']} %</div><p style="margin-top:2mm">Commission sur chaque course, minimum {shek(n['minimum'])}, espèces comprises.</p></div>
<div class="carte"><div class="chiffre">{c['taux']} %</div><p style="margin-top:2mm">Seulement {c['taux']} % (minimum {shek(c['minimum'])}) pour un commerçant que vous avez apporté et que Rebecca a validé.</p></div>
<div class="carte"><div class="chiffre">100 %</div><p style="margin-top:2mm">Les pourboires sont entièrement pour vous.</p></div>
</div>
<h2 style="margin-top:7mm">Exemples (grille Livraison actuelle)</h2>
<table><tr><th>Course</th><th class="n">Prix client</th><th class="n">Commission</th><th class="n">Pour vous</th></tr>{ex}</table>
<p class="note">Le taux est fixé au moment où vous acceptez la course : il ne change jamais après. Exemples hors pourboire et hors suppléments.</p>
<h2 style="margin-top:7mm">Paiements et versements</h2>
<ul><li>Paiements par Bit, Revolut, PayPal ou carte : encaissés par Rebecca et reversés selon la fréquence fixée par Rebecca Services (chaque semaine, tous les 15 jours ou chaque mois).</li>
<li>Espèces : vous les gardez ; leur commission est déduite de votre compte.</li>
<li>À chaque versement : relevé détaillé. Si Rebecca vous doit de l'argent, elle vous le verse ; si les commissions dépassent ce qu'elle a encaissé pour vous, vous lui versez la différence.</li>
<li>Vos frais sont à votre charge : carburant, stationnement et parking, péages, entretien du véhicule, assurance et frais de votre activité.</li>
<li>Au-delà de {shek(C['plafondDette'])} dus, plus de nouvelles courses jusqu'au règlement.</li>
<li>Versement sur le moyen que vous indiquez : Bit, PayBox ou compte bancaire. Retenue à la source seulement si Rebecca doit en régler une pour vous (0 % avec une exonération, אישור ניכוי במקור).</li></ul>
{pied()}</section>"""

def fonctionnement():
    etapes = [("Proposition", "Je vous propose une mission (adresses, horaire, prix) selon vos disponibilités."),
              ("Acceptation", "Vous l'acceptez dans votre espace : la commission est fixée à ce moment."),
              ("Récupération", "Vous récupérez le colis, les clés, les documents ou les achats."),
              ("Livraison", "Vous livrez avec soin et à l'heure prévue."),
              ("Preuve", "Une photo de preuve de livraison est obligatoire pour terminer la course."),
              ("Relevé", "La course apparaît dans votre relevé du mois, avec sa commission.")]
    r = D["reglement"]
    # Vouvoiement du règlement validé (contrôle : chaque règle source doit être présente, sinon on s'arrête)
    for cle in ["sac isotherme", "Chabbat", "code de la route", "suspendre", "photo de preuve"]:
        assert any(cle in x for x in r), "règlement modifié : relire les règles de la fiche (" + cle + ")"
    regles = ["Vous avez votre propre sac isotherme (photo envoyée à l'inscription) : Rebecca Services n'en fournit pas et ne demande pas de caution. Vous n'utilisez jamais un sac prêté par une autre société.",
              "Vous ne travaillez jamais pendant Chabbat et les fêtes juives.",
              "Vous respectez les clients, le code de la route et la confidentialité de ce que vous transportez.",
              "Vous ne faites que des livraisons et des courses : jamais de transport de personnes.",
              "Rebecca Services ne vous avance aucun argent : une course avec des achats ne vous est confiée que si le client les a déjà payés.",
              "Une course acceptée est faite jusqu'au bout. Annulation sans motif légitime ou abandon : une retenue du montant de la course peut être appliquée (jamais en cas d'annulation du client ou de force majeure).",
              "Colis perdu, abîmé ou livré à une mauvaise adresse par votre faute : la course, la valeur justifiée du colis et la commande remboursée peuvent vous être réclamées, après examen des preuves et validation de Rebecca.",
              "Vous ne démarchez jamais directement les clients confiés par Rebecca Services et ne détournez aucune commande.",
              "Rebecca peut suspendre votre compte en cas de manquement établi. Aucune retenue n'est jamais automatique."]
    return f"""<section class="page"><div class="sur">Fonctionnement</div><h1>Une mission, pas à pas</h1><div class="filet"></div>
<div class="etapes">{''.join(f'<div class="etape"><b>{i}</b><p><strong>{e(t)}</strong> — {e(x)}</p></div>' for i, (t, x) in enumerate(etapes, 1))}</div>
<h2 style="margin-top:8mm">Les règles de la collaboration</h2>
<ul>{''.join(f'<li>{e(x)}</li>' for x in regles)}</ul>
<div class="carte" style="margin-top:6mm"><h2>Votre espace coursier</h2><ul><li>Les missions proposées et acceptées, avec adresses et horaires.</li><li>Les preuves de livraison en photo.</li><li>Votre relevé : courses, commissions, pourboires, espèces gardées, retenues éventuelles, solde de la période.</li></ul></div>
<p class="note">Le règlement complet est présenté et accepté au moment de la candidature, avant tout accord. Conditions applicables sous réserve de validation juridique.</p>
{pied()}</section>"""

def inscription():
    lignes = "".join(f"<tr><td style='white-space:nowrap'><b style='color:#f3d9d2'>{e(v['nom'])}</b></td><td>{e(', '.join(vouvoyer(d) for d in v['documents']))}</td></tr>" for v in D["vehicules"])
    return f"""<section class="page"><div class="sur">Inscription</div><h1>Devenir coursier partenaire</h1><div class="filet"></div>
<div class="grille">
<div class="carte"><h2>Conditions</h2><ul><li>18 ans ou plus.</li><li>Osek patour ou mourché.</li><li>Un moyen de déplacement : {e(', '.join(v['nom'].lower() for v in D['vehicules']))}.</li><li>Vos jours de disponibilité (Chabbat et fêtes exclus).</li><li>Votre sac isotherme personnel.</li><li>L'acceptation du règlement des coursiers.</li></ul></div>
<div class="carte"><h2>Les étapes</h2><div class="etapes"><div class="etape"><b>1</b><p><strong>Candidature</strong> en ligne, avec vos documents en photo.</p></div><div class="etape"><b>2</b><p><strong>Vérification</strong> par Rebecca ; complément demandé si besoin.</p></div><div class="etape"><b>3</b><p><strong>Validation</strong>, puis accès à votre espace coursier.</p></div><div class="etape"><b>4</b><p><strong>Premières missions</strong> selon vos disponibilités.</p></div></div></div>
</div>
<h2 style="margin-top:6mm">Justificatifs selon votre moyen de déplacement</h2>
<table>{lignes}</table>
<p class="note">Facultatif : {e(vouvoyer(D['facultatifs'][0]).replace(', si tu en as une', ', si vous en avez une'))}. Vos documents sont visibles par Rebecca seule.</p>
<div class="carte" style="margin-top:6mm;text-align:center"><span class="badge">Candidature</span><p style="margin-top:3mm;font-size:10.5pt;color:#f3d9d2">Écrivez-moi sur WhatsApp au 054-738-0193 : je vous envoie le lien de candidature.</p><p class="note" style="margin-top:2mm">rebeccaservices.com · @rebecca_services · Départ de Netanya, tout Israël selon les disponibilités. Rebecca Services ne travaille pas pendant Chabbat et les fêtes juives.</p></div>
{pied()}</section>"""

def fiche():
    n, c = C["normale"], C["commercant"]
    return f"""<section class="page"><div class="sur">Partenaires Rebecca Services</div><h1 style="font-size:34pt">Coursiers partenaires</h1><div class="filet"></div>
<p class="intro">Vous êtes coursier ou livreur indépendant ? Faites des livraisons et des courses avec Rebecca Services, à votre rythme.</p>
<div style="height:52mm;border-radius:4mm;overflow:hidden;border:1px solid rgba(217,160,147,.3);margin-bottom:5mm"><img src="data:image/jpeg;base64,{PHOTO}" style="width:100%;height:100%;object-fit:cover"></div>
<div class="grille">
<div class="carte"><h2>Vos missions</h2><p>Livraisons (colis, clés, documents), courses et achats. Jamais de transport de personnes.</p></div>
<div class="carte"><h2>Rémunération</h2><p>Prix de la grille du site moins la commission : {n['taux']} % (min. {shek(n['minimum'])}), {c['taux']} % pour un commerçant que vous apportez. Pourboires 100 % pour vous. Relevé et versement chaque semaine, tous les 15 jours ou chaque mois. Frais à votre charge, aucune avance d'argent.</p></div>
<div class="carte"><h2>Fonctionnement</h2><p>Missions proposées selon vos disponibilités, acceptées dans votre espace, photo de preuve à la livraison. Sac isotherme personnel. Jamais pendant Chabbat et les fêtes.</p></div>
<div class="carte"><h2>Inscription</h2><p>18 ans ou plus, osek patour ou mourché, pièce d'identité, et selon le véhicule : permis, carte grise, assurance. Chaque candidature est vérifiée par Rebecca.</p></div>
</div>
<div class="carte" style="margin-top:5mm;text-align:center"><p style="font-size:10.5pt;color:#f3d9d2">Candidature : écrivez-moi sur WhatsApp au 054-738-0193</p><p class="note" style="margin-top:1mm">rebeccaservices.com · @rebecca_services · Visuel d'illustration</p></div>
{pied()}</section>"""

def doc(pages):
    return f"<!doctype html><html lang='fr'><head><meta charset='utf-8'><style>{CSS}</style></head><body>{''.join(pages)}</body></html>"

if __name__ == "__main__":
    import pymupdf
    from PIL import Image
    import io
    os.makedirs("/tmp/kit-coursiers-jpg", exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        for nom, pages in [("coursiers-partenaires", [couverture(), partenariat(), remuneration(), fonctionnement(), inscription()]), ("fiche-coursiers-partenaires", [fiche()])]:
            pg.set_content(doc(pages), wait_until="networkidle")
            pg.wait_for_timeout(500)
            sortie = os.path.join(DOCS, nom + ".pdf")
            pg.pdf(path=sortie, format="A4", print_background=True, prefer_css_page_size=True)
            d = pymupdf.open(sortie)
            for i, page in enumerate(d):
                page.get_pixmap(dpi=110).save(f"/tmp/kit-coursiers-jpg/{nom}-{i+1}.png")
            mini = Image.open(io.BytesIO(d[0].get_pixmap(dpi=40).tobytes("png"))).convert("RGB").resize((255, 360), Image.LANCZOS)
            mini.save(os.path.join(DOCS, "mini", nom + ".jpg"), quality=85)
            print(nom, len(d), "pages", os.path.getsize(sortie), "octets")
        b.close()
