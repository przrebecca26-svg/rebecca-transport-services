import { useMemo, useState } from "react";
import DetailCourses from "./DetailCourses.jsx";
import { dateCreation } from "../pricing/tableauBord.js";
import { encaisseBrut } from "../pricing/comptes.js";
import { faitDansPeriode, montantFait } from "../pricing/parts.js";
import { DOMAINES_TB, domaineDeD } from "../pricing/tableauBord.js";

// LES 4 CHIFFRES, CLIQUABLES (13 nov. 2026) - tableau de bord et page de chaque activite.
// Un chiffre touche = la liste des courses qui le font, avec Ouvrir et Supprimer (courses de test).
// Le chiffre d'affaires compte aussi l'argent garde apres une annulation : ces courses annulees sont dans la liste.
const shekels = (n) => { const v = Math.round(Number(n || 0) * 100) / 100; return `${v.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })} ₪`; }; // 181,50 ₪

// general (13 nov. 2026, 10h13, tableau de bord) : chiffre d'affaires total (Rebecca Services + Wolt), Rebecca Services,
// Wolt, prestations terminees, prestations en attente, encaisse (avec Wolt), reste a encaisser.
// wolt = lignes Wolt de la periode ({ debut, fin, livraisons, revenu })
// pros (4 déc. 2026) = paiements des pros de la periode (création du site + abonnement), comptés en Digital et encaissés
// prosARegler (5 déc. 2026) = échéances des pros arrivées dans la période et pas encore reçues (« Reste à encaisser »)
export default function ChiffresDetail({ chiffres, demandes = [], recues = null, mouvements = [], periode, aller = null, peutSupprimer = false, general = false, wolt = [], pros = [], prosARegler = [] }) {
  const [detail, setDetail] = useState("");
  const dansP = (d) => !!d && d >= periode.debut && d <= periode.fin;
  const liste2 = (k) => {
    const annul = k === "ca" ? new Set(mouvements.filter((m) => m.kind === "annulation" && dansP(m.date)).map((m) => m.resId)) : new Set();
    return demandes.filter((d) => faitDansPeriode(d, periode) || annul.has(d.id));
  };
  const liste = useMemo(() => {
    if (!detail) return [];
    const mouv = (kinds) => new Set(mouvements.filter((m) => kinds.includes(m.kind) && dansP(m.date)).map((m) => m.resId));
    if (detail === "ca" || detail === "faites") {
      const annul = detail === "ca" ? mouv(["annulation"]) : new Set();
      return demandes.filter((d) => faitDansPeriode(d, periode) || annul.has(d.id));
    }
    if (detail === "encaisse") {
      const ids = mouv(["paiement", "correction", "remboursement_effectue"]);
      return demandes.filter((d) => ids.has(d.id));
    }
    if (detail === "recues") return (recues || demandes).filter((d) => dansP(dateCreation(d)));
    if (detail === "attente") return demandes.filter((d) => (d.statut === "en attente" || d.statut === "acceptee") && dansP(d.date));
    if (detail === "reste") return demandes.filter((d) => faitDansPeriode(d, periode) && montantFait(d) - encaisseBrut(mouvements, d.id) > 0.009);
    if (detail.startsWith("dom-")) return liste2("ca").filter((d) => domaineDeD(d) === detail.slice(4));
    if (detail === "total" || detail === "rs" || detail === "supp" || detail === "tips") return liste2("ca");
    return [];
  }, [detail, demandes, recues, mouvements, periode.debut, periode.fin]); // eslint-disable-line react-hooks/exhaustive-deps
  const v = (x, argent) => (chiffres ? (argent ? shekels(x) : String(x)) : "…");
  const woltTotal = wolt.reduce((t, l) => t + (Number(l.revenu) || 0), 0);
  const prosTotal = Math.round(pros.reduce((t, p) => t + (Number(p.montant) || 0), 0) * 100) / 100;
  const parDom = (id) => (chiffres && chiffres.parDomaine ? chiffres.parDomaine[id] || 0 : 0) + (id === "digital" ? prosTotal : 0);
  const enAttente = demandes.filter((d) => (d.statut === "en attente" || d.statut === "acceptee") && dansP(d.date)).length;
  const resteProsTotal = Math.round(prosARegler.reduce((t, x) => t + (Number(x.reste) || 0), 0) * 100) / 100;
  const reste = demandes.filter((d) => faitDansPeriode(d, periode)).reduce((t, d) => t + Math.max(0, montantFait(d) - encaisseBrut(mouvements, d.id)), 0) + resteProsTotal;
  const cases = general
    ? [
        // 17 nov. 2026, 14h30 : une case par domaine (prix de base), Wolt, pourboires, supplements / ajouts / deductions,
        // total, argent recu, reste a encaisser. Epoxy et « autres » seulement s'il y a un montant.
        ...DOMAINES_TB.filter((x) => !["epoxy", "autre", "restos"].includes(x.id) || (chiffres && chiffres.parDomaine && chiffres.parDomaine[x.id])).map((x) => ["dom-" + x.id, x.titre, v(parDom(x.id), true)]),
        ["wolt", "Chiffre d'affaires Wolt", v(woltTotal, true)],
        ["tips", "Pourboires", v(chiffres && (chiffres.pourboires || 0), true)],
        ["supp", "Suppléments, ajouts / déductions", v(chiffres && (chiffres.supplements || 0), true)],
        ["total", "Total", v(chiffres && chiffres.caRealise + (chiffres.pourboires || 0) + woltTotal + prosTotal, true)],
        // 17 nov. 2026 : « Argent reçu » = paiements recus dans la periode (meme payes d'avance), + Wolt seulement s'il y en a
        ["encaisse", "Total encaissé", v(chiffres && chiffres.encaisse + (chiffres.pourboires || 0) + woltTotal + prosTotal, true)],
        ["reste", "Reste à encaisser", v(reste, true)],
        ["faites", "Prestations terminées", v(chiffres && chiffres.prestationsTerminees)],
        ["attente", "Prestations en attente", v(enAttente)],
      ]
    : [
        ["ca", "Chiffre d'affaires réalisé", v(chiffres && chiffres.caRealise + prosTotal, true)],
        ["faites", "Prestations terminées", v(chiffres && chiffres.prestationsTerminees)],
        ["encaisse", "Encaissé", v(chiffres && chiffres.encaisse + prosTotal, true)],
        ["recues", "Demandes reçues", v(chiffres && chiffres.demandesRecues)],
      ];
  return (
    <>
      <div className="tdb-grille">
        {cases.map(([id, nom, val]) => (
          <button key={id} type="button" className={"tdb-chiffre tdb-cliquable" + (detail === id ? " ouvert" : "")} onClick={() => setDetail(detail === id ? "" : id)} aria-expanded={detail === id}>
            <span>{nom}</span><b>{val}</b>
          </button>
        ))}
      </div>
      {detail === "wolt" ? (
        <div className="tdb-detail">
          {wolt.length === 0 && <p className="tdb-note">Aucune ligne Wolt sur cette période.</p>}
          {wolt.map((l, i) => <p key={i} className="tdb-note">{l.debut} → {l.fin} · {l.livraisons} livraisons · {shekels(Number(l.revenu) || 0)}</p>)}
          {aller && <button type="button" className="rp-waze" onClick={() => aller("finances")}>Modifier dans Finances → Wolt</button>}
        </div>
      ) : detail && (<>
        {detail === "reste" && prosARegler.length > 0 && (
          <div className="tdb-detail">
            <p className="tb-note"><b>Échéances des pros à encaisser (Digital)</b></p>
            {prosARegler.map((x) => <p key={x.cle} className="tb-note">{x.date.split("-").reverse().join("/")} · {x.nom} · {shekels(x.reste)}{x.statut === "en_retard" ? " · 🔴 en retard" : ""}</p>)}
            {aller && <button type="button" className="rp-waze" onClick={() => aller("pages-pros")}>Voir dans Pages des pros</button>}
          </div>
        )}
        {["dom-digital", "total", "encaisse", "ca"].includes(detail) && pros.length > 0 && (
          <div className="tdb-detail">
            <p className="tdb-note"><b>Paiements des pros (Digital)</b></p>
            {pros.map((p) => <p key={p.cle} className="tdb-note">{p.date.split("-").reverse().join("/")} · {p.nom} · {shekels(p.montant)} ({p.objet === "creation" ? "création du site" : "abonnement"}){p.moyen ? ` · ${p.moyen}` : ""}</p>)}
            {aller && <button type="button" className="rp-waze" onClick={() => aller("pages-pros")}>Voir dans Pages des pros</button>}
          </div>
        )}
        <DetailCourses demandes={liste} mouvements={mouvements} aller={aller} peutSupprimer={peutSupprimer} vide={detail === "dom-digital" && pros.length ? "Aucune course Digital sur cette période." : "Rien sur cette période."} />
      </>)}
    </>
  );
}
