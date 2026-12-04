// 4 déc. 2026 : bilan du mois envoyé le 1er
import { section, test, egal, vrai } from "./outils.mjs";
import { bilanMensuel, moisPrecedent, texteBilanMensuel } from "../src/pricing/bilanMensuel.js";
section("Bilan du mois par e-mail");
test("mois précédent", () => { egal(moisPrecedent("2027-01-01"), "2026-12"); egal(moisPrecedent("2026-12-01"), "2026-11"); });
test("bilan et texte", () => {
  const demandes = [{ id: "a", service: "livraison", statut: "terminee", date: "2026-11-10", prixFinal: 100 }];
  const mouvements = [{ resId: "a", kind: "paiement", montant: 100, date: "2026-11-10" }];
  const depenses = [{ date: "2026-11-12", montant: 20, categorie: "autre" }];
  const b = bilanMensuel("2026-11", { demandes, mouvements, depenses, autresRevenus: [], commandes: [] }, 120000);
  egal(b.r.totalGagne, 100);
  const t = texteBilanMensuel(b);
  vrai(t.startsWith("📊 Bilan de Novembre 2026"), t);
  vrai(t.includes("Encaissé : 100 ₪") && t.includes("sur 120 000 ₪"), t);
  vrai(!/undefined|NaN/.test(t), t);
});
