// VENTES DE LA BOUTIQUE EPOXY DANS LES FINANCES (4 déc. 2026, point 13)
// Les commandes Epoxy vivent dans la collection « commandes », pas dans « demandes » : elles n'entraient ni dans le
// chiffre d'affaires, ni dans le bénéfice, ni dans le cumul du plafond de l'osek patur. Une commande compte quand elle
// est livrée (statut « terminée », date livreeLe) ; montant = prixFinal s'il existe, sinon prix unitaire × quantité.
// Une commande sur devis sans prix noté compte 0 ₪ et est signalée (« sans prix »).
const DATE_OK = /^\d{4}-\d{2}-\d{2}$/;
const nb = (x) => (Number.isFinite(Number(x)) ? Number(x) : 0);
const cents = (x) => Math.round(x * 100) / 100;

function dateVente(c) {
  if (DATE_OK.test(String(c.livreeLe || ""))) return c.livreeLe;
  const t = c.majLe || c.creeLe;
  const d = t && typeof t.toDate === "function" ? t.toDate() : t && typeof t.seconds === "number" ? new Date(t.seconds * 1000) : null;
  return d ? d.toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" }) : "";
}
export function montantCommande(c = {}) {
  if (typeof c.prixFinal === "number") return cents(c.prixFinal);
  if (typeof c.prixUnitaire === "number") return cents(c.prixUnitaire * Math.max(1, Math.round(nb(c.quantite) || 1)));
  return 0;
}
// [{ id, date, montant, sansPrix, libelle }] : commandes livrées seulement
export function ventesEpoxy(commandes = []) {
  return (commandes || [])
    .filter((c) => c && c.statut === "terminée")
    .map((c) => {
      const montant = montantCommande(c);
      return { id: c.id, date: dateVente(c), montant, sansPrix: montant === 0, libelle: `${c.produit || "Commande"}${c.varianteNom ? ` (${c.varianteNom})` : ""} × ${c.quantite || 1}` };
    })
    .filter((v) => DATE_OK.test(v.date));
}
