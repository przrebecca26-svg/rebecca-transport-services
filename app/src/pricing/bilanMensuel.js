// BILAN DU MOIS ENVOYÉ TOUT SEUL LE 1er (4 déc. 2026, suggestion 5 validée) — règles pures
// Le 1er de chaque mois vers 9 h : le mois qui vient de finir (encaissé, dépenses, bénéfice réel, reste à encaisser)
// et l'osek patur de Rebecca (cumul de l'année, % du plafond). Mêmes calculs que Finances › Mon mois et › Année.
import { monMois } from "./monMois.js";
import { syntheseMembre, ADMIN_ID } from "./equipe.js";
import { NOMS_MOIS, PLAFOND_DEFAUT, jourDansAnnee, joursAnnee } from "./financesAnnee.js";

const shek = (n) => `${Math.round(Number(n) || 0).toLocaleString("fr-FR").replace(/[\u00a0\u202f]/g, " ")} ₪`;
// Mois précédent d'une date AAAA-MM-JJ → « AAAA-MM »
export function moisPrecedent(date) {
  const a = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
  return m === 1 ? `${a - 1}-12` : `${a}-${String(m - 1).padStart(2, "0")}`;
}
export function bilanMensuel(mois, donnees, plafondOsek = PLAFOND_DEFAUT) {
  const r = monMois(mois, donnees);
  const annee = Number(mois.slice(0, 4));
  const finMois = new Date(Date.UTC(annee, Number(mois.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const s = syntheseMembre(ADMIN_ID, { annee, ...donnees, plafond: plafondOsek, jourDeLAnnee: jourDansAnnee(finMois) });
  return { mois, r, cumul: s.cumulPlafond, plafond: s.plafond, joursAnnee: joursAnnee(annee) };
}
export function texteBilanMensuel({ mois, r, cumul, plafond }, site = "https://rebeccaservices.com") {
  const nom = `${NOMS_MOIS[Number(mois.slice(5, 7)) - 1]} ${mois.slice(0, 4)}`;
  const lignes = [
    `📊 Bilan de ${nom}`,
    "",
    `💰 Encaissé : ${shek(r.totalGagne)}`,
    `🧾 Dépenses : ${shek(r.totalDepenses)}${r.essenceTravail ? ` · essence de travail : ${shek(r.essenceTravail)}` : ""}`,
    `✅ Ce que tu as vraiment gagné : ${shek(r.beneficeReel)}`,
    ...(r.resteAEncaisser > 0 ? [`⏳ Reste à encaisser : ${shek(r.resteAEncaisser)}`] : []),
    "",
    `🏛 Osek patur ${mois.slice(0, 4)} : ${shek(cumul)} sur ${shek(plafond.plafond)} (${String(plafond.pourcent).replace(".", ",")} %)${plafond.niveau === "depasse" ? " ⚠️ plafond dépassé" : plafond.niveau === "attention" ? " ⚠️ attention, plus de 80 %" : ""}`,
    ...(plafond.estimationDepasse ? [`À ce rythme, l'année finirait vers ${shek(plafond.estimation)} : au-dessus du plafond, parles-en à ton comptable.`] : []),
    "",
    `Le détail et le fichier « Tout pour le comptable » : ${site}/#/admin (Finances › Bilan).`,
  ];
  return lignes.join("\n");
}
