import { useEffect, useState } from "react";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../firebase.js";
import { etatPlan, paiementsPourEcheance, messageRappel, repartirSelonPlan, paiementsARepartir, bilanFacilite } from "../pricing/planPaiement.js";
import { reduirePhoto } from "../photoReduite.js";
import { enregistrerPreuvePaiement } from "../prosBase.js";
import { lienWhatsApp } from "../pricing/navigation.js";

// ÉCHÉANCIER D'UN PRO (4 déc. 2026) — affiché dans sa fiche (Annuaire) ET dans Pages des pros › Forfait et tarif,
// pour noter le paiement du jour là où le tarif vient d'être accepté. sauver(dossierComplet, message) enregistre.
const shek = (n) => { const v = Math.round((Number(n) || 0) * 100) / 100; return `${v.toLocaleString("fr-FR", { minimumFractionDigits: Number.isInteger(v) ? 0 : 2, maximumFractionDigits: 2 })} ₪`; } // 122,50 ₪ (centimes toujours à 2 chiffres)
const MOYENS_PLAN = ["Bit", "PayBox", "Revolut", "Espèces", "Virement", "PayPal"];
// Échéancier du tarif accepté : un mois par ligne (création + abonnement), reçu / en attente, preuve, rappel WhatsApp
export default function PlanPaiement({ d, ab, sauver }) {
  const auj = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
  const [liens, setLiens] = useState({});
  useEffect(() => onSnapshot(doc(db, "reglages", "paiement"), (x) => setLiens(x.exists() ? x.data() : {}), () => {}), []);
  const [moyen, setMoyen] = useState("Bit");
  const [ouvert, setOuvert] = useState("");
  const [preuve, setPreuve] = useState("");
  const [info, setInfo] = useState("");
  const [tout, setTout] = useState(false);
  const et = etatPlan(ab.plan, ab.paiements, auj);
  const fac = bilanFacilite(ab.plan, ab.paiements, auj);
  const aRepartir = paiementsARepartir(ab.plan, ab.paiements);
  const tel = d.whatsapp || d.telephone;
  // 4 déc. 2026, 14 h 29 : un paiement déjà noté est réparti (création + abonnement) sans créer de 2e encaissement
  const repartir = async () => {
    let liste = [...ab.paiements];
    for (const { x } of aRepartir) {
      const mois = x.mois || String(x.date).slice(0, 7);
      const r = repartirSelonPlan(ab.plan, x, liste.filter((y) => (y.echeance || y.mois || String(y.date).slice(0, 7)) === mois));
      if (r && r.length) liste = liste.flatMap((y) => (y === x ? r : [y]));
    }
    await sauver({ ...d, abonnement: { ...ab, paiements: liste } }, "✓ Paiement réparti selon l'échéancier");
  };
  const choisirPreuve = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try { setPreuve(await reduirePhoto(f, { cote: 1200, qualite: 0.75, maxOctets: 400000 })); } catch (x) { setInfo((x && x.message) || "Photo impossible."); }
  };
  const recu = async (l) => {
    let cle = "";
    if (preuve) {
      cle = Date.now().toString(36);
      try { await enregistrerPreuvePaiement(d.id, cle, preuve); } catch { return setInfo("Preuve non enregistrée (connexion ?). Réessaie."); }
    }
    const lignes = paiementsPourEcheance(l, { date: auj, moyen, preuve: cle });
    await sauver({ ...d, abonnement: { ...ab, paiements: [...lignes, ...ab.paiements] } }, `✓ Paiement du ${l.date.split("-").reverse().join("/")} noté`);
    setOuvert(""); setPreuve(""); setInfo("");
  };
  const STATUT = { recu: ["✅", "Reçu"], en_retard: ["🔴", "En retard"], bientot: ["🟠", "Dans 48 h"], a_venir: ["⚪", "En attente"] };
  const lignes = tout ? et.lignes : et.lignes.filter((l, i) => l.statut !== "a_venir" || i === et.lignes.findIndex((x) => x.statut === "a_venir") || l.date.slice(0, 7) <= auj.slice(0, 7));
  return (
    <div className="pp-bloc" style={{ margin: "8px 0" }}>
      <b>📅 Échéancier</b>
      {aRepartir.length > 0 && (
        <div className="tb-note" style={{ border: "1px solid #e7a9b4", borderRadius: 10, padding: 8, margin: "6px 0" }}>
          ⚠️ {aRepartir.length === 1 ? "Un paiement déjà noté n'est pas encore réparti" : `${aRepartir.length} paiements déjà notés ne sont pas encore répartis`} entre création et abonnement ({aRepartir.map(({ x }) => `${shek(x.montant)} le ${x.date.split("-").reverse().join("/")}`).join(", ")}).
          <br /><button type="button" className="pp-bouton" style={{ marginTop: 6 }} onClick={repartir}>Répartir selon l'échéancier (sans nouvel encaissement)</button>
        </div>
      )}
      {fac && <p className="tb-note"><b>Facilité de paiement :</b> {fac.reglees} mensualité(s) réglée(s) sur {fac.nb} · reste {shek(fac.reste)} sur les {fac.nb} premières · abonnement encaissé {shek(fac.abonnementEncaisse)} · ensuite {shek(fac.ensuite)} / mois</p>}
      <p className="tb-note">{et.creationTotale > 0 ? `Création : ${shek(et.creationRecue)} reçus sur ${shek(et.creationTotale)}${et.creationReste > 0 ? ` (reste ${shek(et.creationReste)})` : " ✓"} · ` : ""}Abonnement : {shek(ab.plan.mensuel)} / mois{et.finEngagement ? ` · engagée jusqu'au ${et.finEngagement.split("-").reverse().join("/")}, puis abonnement résiliable à tout moment` : " · résiliable à tout moment"}</p>
      {lignes.map((l) => {
        const [ic, lib] = STATUT[l.statut];
        const enRetard = l.statut === "en_retard";
        return (
          <div key={l.cle} className="tb-note" style={{ borderTop: "1px solid #3a3034", padding: "6px 0" }}>
            {ic} <b>{l.date.split("-").reverse().join("/")}</b> · <b>{shek(l.total)}</b>{l.creation > 0 && l.abonnement > 0 ? ` (création ${shek(l.creation)}${l.nbVersements > 1 ? ` ${l.rangCreation}/${l.nbVersements}` : ""} + abonnement ${shek(l.abonnement)})` : l.creation > 0 ? " (création)" : " (abonnement)"} · {lib}{l.recu > 0 && l.statut !== "recu" ? ` · déjà reçu ${shek(l.recu)}` : ""}{l.paiements.length ? ` · ${[...new Set(l.paiements.map((x) => x.moyen))].join(", ")}` : ""}
            {l.statut !== "recu" && (
              <div className="tb-actions" style={{ marginTop: 4 }}>
                {ouvert !== l.cle ? <button type="button" className="bouton-secondaire" onClick={() => { setOuvert(l.cle); setPreuve(""); }}>✓ Reçu</button> : (
                  <>
                    <select value={moyen} onChange={(e) => setMoyen(e.target.value)}>{MOYENS_PLAN.map((m) => <option key={m}>{m}</option>)}</select>
                    <label className="bouton-secondaire" style={{ cursor: "pointer" }}>🧾 {preuve ? "Preuve ✓" : "Preuve (facultatif)"}<input type="file" accept="image/*" onChange={choisirPreuve} style={{ display: "none" }} /></label>
                    <button type="button" className="pp-bouton" style={{ marginTop: 0 }} onClick={() => recu(l)}>Confirmer {shek(l.reste)}</button>
                    <button type="button" className="bouton-secondaire" onClick={() => setOuvert("")}>Annuler</button>
                  </>
                )}
                {tel && (l.statut === "bientot" || enRetard || l === et.prochaine) && <a className="bouton-secondaire" href={lienWhatsApp(tel, messageRappel({ prenom: d.prenom, nomCommercial: d.nomCommercial, e: l, liensPaiement: liens, enRetard }))} target="_blank" rel="noopener noreferrer">💬 Rappel</a>}
              </div>
            )}
          </div>
        );
      })}
      <button type="button" className="bouton-secondaire" onClick={() => setTout(!tout)}>{tout ? "Masquer les mois suivants" : "Voir tous les mois"}</button>
      {info && <p className="tb-note">⚠️ {info}</p>}
      <p className="tb-note">« Confirmer » enregistre tout de suite (création et abonnement notés à part). Tu reçois une alerte 48 h avant chaque échéance.</p>
    </div>
  );
}
