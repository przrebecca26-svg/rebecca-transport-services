"""Correction de texte dans les PDF du kit (générés par Chromium) sans changer la mise en page.

Principe : on repère la ligne (ou le paragraphe) d'origine, on efface uniquement son texte
(images et décors conservés), puis on réécrit le nouveau texte avec la même police, la même
taille, la même couleur et le même alignement.
"""
import sys
import pymupdf

FONTS = "/home/claude/fonts/"
FONTMAP = [
    ("CormorantGaramondLight-I", FONTS + "CormorantI-400.ttf", "corI"),
    ("CormorantGaramondLight-S", FONTS + "Cormorant-600.ttf", "cor6"),
    ("ManropeExtraLight-Bold", FONTS + "Manrope-700.ttf", "man7"),
    ("ManropeExtraLight-SemiBo", FONTS + "Manrope-600.ttf", "man6"),
    ("ManropeExtraLight-Regula", FONTS + "Manrope-400.ttf", "man4"),
]
_FONTS = {}


def police(nom):
    for prefixe, fichier, alias in FONTMAP:
        if nom.startswith(prefixe):
            if alias not in _FONTS:
                _FONTS[alias] = pymupdf.Font(fontfile=fichier)
            return fichier, alias, _FONTS[alias]
    raise ValueError("police inconnue : " + nom)


def lignes(page):
    out = []
    for b in page.get_text("dict")["blocks"]:
        if b["type"] != 0:
            continue
        for l in b["lines"]:
            spans = [s for s in l["spans"] if s["text"]]
            if not spans:
                continue
            out.append({"bbox": pymupdf.Rect(l["bbox"]), "spans": spans,
                        "texte": "".join(s["text"] for s in spans)})
    out.sort(key=lambda l: (round(l["bbox"].y0), l["bbox"].x0))
    return out


def trouver(page, cherche):
    ls = lignes(page)
    res = [i for i, l in enumerate(ls) if cherche in l["texte"]]
    if len(res) > 1:
        exact = [i for i in res if ls[i]["texte"].strip() == cherche.strip()]
        if len(exact) == 1:
            res = exact
    if len(res) != 1:
        raise ValueError(f"« {cherche} » trouvé {len(res)} fois")
    return ls, res[0]


def zone(l):
    s0 = l["spans"][0]
    y = s0["origin"][1]
    t = s0["size"]
    return pymupdf.Rect(l["bbox"].x0 - 0.5, y - t * 0.78, l["bbox"].x1 + 0.5, y + t * 0.22)


def corriger(page, edits):
    """edits : liste de dict {cherche, nouveau, n (lignes, défaut 1), align, largeur, interligne}."""
    plan = []
    redac = []
    for e in edits:
        ls, i = trouver(page, e["cherche"])
        bloc = [ls[i]]
        for autre in e.get("suite", []):
            res = [l for l in ls if autre in l["texte"] and l is not ls[i]]
            if len(res) != 1:
                raise ValueError(f"suite « {autre} » trouvé {len(res)} fois")
            bloc.append(res[0])
        n = len(bloc)
        l0 = bloc[0]
        largeur_page = page.rect.width
        centre = (l0["bbox"].x0 + l0["bbox"].x1) / 2
        align = e.get("align", "auto")
        if align == "auto":
            align = "center" if abs(centre - largeur_page / 2) < 4 and l0["bbox"].x0 > 50 else "left"
        for l in bloc:
            redac.append(zone(l))
        if n == 1 and "nouveau" in e and isinstance(e["nouveau"], str) and len(l0["spans"]) > 1 and e.get("spans", True):
            # ligne à plusieurs styles : on remplace le texte dans les morceaux, on garde chaque style
            texte = l0["texte"].replace(e["cherche"], e["nouveau"]) if e.get("remplace") else None
            morceaux = []
            restant = e["nouveau"] if texte is None else texte
            for s in l0["spans"]:
                morceaux.append([s, s["text"]])
            if texte is not None:
                # applique la substitution morceau par morceau
                for m in morceaux:
                    if e["cherche"] in m[1]:
                        m[1] = m[1].replace(e["cherche"], e["nouveau"])
                plan.append(("ligne", morceaux, align, l0, centre))
                continue
        s0 = l0["spans"][0]
        if e.get("remplace") and n == 1:
            nouveau = l0["texte"].replace(e["cherche"], e["nouveau"])
        else:
            nouveau = e["nouveau"]
        if n == 1 and "\n" not in nouveau and not e.get("largeur"):
            plan.append(("ligne", [[s0, nouveau]], align, l0, centre))
        else:
            inter = e.get("interligne") or (bloc[1]["spans"][0]["origin"][1] - s0["origin"][1] if n > 1 else s0["size"] * 1.35)
            largeur = e.get("largeur") or max(l["bbox"].width for l in bloc) + 2
            plan.append(("para", s0, nouveau, align, l0, centre, inter, largeur))
    for r in redac:
        page.add_redact_annot(r, fill=False)
    page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_NONE,
                          graphics=pymupdf.PDF_REDACT_LINE_ART_NONE,
                          text=pymupdf.PDF_REDACT_TEXT_REMOVE)
    for p in plan:
        if p[0] == "ligne":
            _, morceaux, align, l0, centre = p
            total = 0
            for s, t in morceaux:
                f = police(s["font"])[2]
                total += f.text_length(t, s["size"])
            x = l0["bbox"].x0 if align == "left" else centre - total / 2
            y = morceaux[0][0]["origin"][1]
            for s, t in morceaux:
                fichier, alias, f = police(s["font"])
                page.insert_text((x, y), t, fontname=alias, fontfile=fichier, fontsize=s["size"],
                                 color=pymupdf.sRGB_to_pdf(s["color"]))
                x += f.text_length(t, s["size"])
        else:
            _, s0, texte, align, l0, centre, inter, largeur = p
            fichier, alias, f = police(s0["font"])
            taille = s0["size"]
            lignes_txt = []
            for para in texte.split("\n"):
                mots, cur = para.split(" "), ""
                for m in mots:
                    essai = (cur + " " + m).strip()
                    if f.text_length(essai, taille) <= largeur or not cur:
                        cur = essai
                    else:
                        lignes_txt.append(cur)
                        cur = m
                lignes_txt.append(cur)
            y = s0["origin"][1]
            x0 = l0["bbox"].x0
            for t in lignes_txt:
                w = f.text_length(t, taille)
                x = x0 if align == "left" else centre - w / 2
                page.insert_text((x, y), t, fontname=alias, fontfile=fichier, fontsize=taille,
                                 color=pymupdf.sRGB_to_pdf(s0["color"]))
                y += inter
    return plan


def appliquer(src, dst, par_page):
    doc = pymupdf.open(src)
    for num, edits in par_page.items():
        corriger(doc[num], edits)
    doc.subset_fonts()
    doc.save(dst, garbage=4, deflate=True)
    doc.close()
