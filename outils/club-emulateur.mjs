// Club Partenaires et devis Eilat (3 déc. 2026) : vérifiés sur l'émulateur avec les règles publiées (v43), sans nouvelle règle.
// Lancer depuis app/ (émulateur Firestore sur 127.0.0.1:8089) : node ../outils/club-emulateur.mjs
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp, collection, addDoc } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-club", firestore: { rules: readFileSync("../firestore.rules", "utf8"), host: "127.0.0.1", port: 8089 } });
let ok = 0, ko = 0;
const t = async (nom, p) => { try { await p; ok++; console.log("✓", nom); } catch (e) { ko++; console.log("✗", nom, String(e.message).slice(0, 200)); } };
const admin = env.authenticatedContext("adm", { email: "przrebecca26@gmail.com", email_verified: true }).firestore();
const pub = env.unauthenticatedContext().firestore();
const pro1 = env.authenticatedContext("pro1", { email: "pro1@x.com", email_verified: true }).firestore();
const pro2 = env.authenticatedContext("pro2", { email: "pro2@x.com", email_verified: true }).firestore();
const cliente = env.authenticatedContext("c1", { email: "c@x.com", email_verified: true }).firestore();
await env.withSecurityRulesDisabled(async (c) => {
  const f = c.firestore();
  await setDoc(doc(f, "prosComptes", "pro1"), { proId: "pA", nom: "Pro A", code: "x", email: "pro1@x.com", statut: "actif", creeLe: new Date() });
  await setDoc(doc(f, "prosComptes", "pro2"), { proId: "pB", nom: "Pro B", code: "y", email: "pro2@x.com", statut: "actif", creeLe: new Date() });
  await setDoc(doc(f, "activites", "coursier"), { acces: "public", public: true });
});
// Réglages publics du Club
await t("Rebecca enregistre les réglages du Club", assertSucceeds(setDoc(doc(admin, "reglages", "clubPartenaires"), { json: "{\"actif\":true}", majLe: serverTimestamp() })));
await t("le public lit les réglages (page d'inscription)", assertSucceeds(getDoc(doc(pub, "reglages", "clubPartenaires"))));
await t("un pro ne modifie pas les réglages", assertFails(setDoc(doc(pro1, "reglages", "clubPartenaires"), { json: "{}" })));
// Registre privé
await t("Rebecca écrit le registre", assertSucceeds(setDoc(doc(admin, "admin", "clubPartenaires"), { json: "{}", majLe: serverTimestamp() })));
for (const [qui, db] of [["public", pub], ["pro", pro1], ["cliente", cliente]]) {
  await t(`registre : ${qui} ne lit pas`, assertFails(getDoc(doc(db, "admin", "clubPartenaires"))));
  await t(`registre : ${qui} n'écrit pas`, assertFails(setDoc(doc(db, "admin", "clubPartenaires"), { json: "{}" })));
}
// Tableau de bord du pro
await t("Rebecca écrit le résumé du Club dans le compte du pro", assertSucceeds(setDoc(doc(admin, "prosComptes", "pro1"), { club: "{\"code\":\"RSABCDEF\"}" }, { merge: true })));
await t("le pro lit son résumé", getDoc(doc(pro1, "prosComptes", "pro1")).then((s) => { if (!JSON.parse(s.data().club).code) throw new Error("absent"); }));
await t("un autre pro ne lit pas ce résumé", assertFails(getDoc(doc(pro2, "prosComptes", "pro1"))));
await t("le pro ne modifie pas son solde", assertFails(updateDoc(doc(pro1, "prosComptes", "pro1"), { club: "{\"solde\":9999}" })));
await t("le public ne lit pas les comptes", assertFails(getDoc(doc(pub, "prosComptes", "pro1"))));
// Inscription avec code de parrainage (même document qu'avant : un seul texte json)
await t("inscription en ligne avec un code de parrainage", assertSucceeds(addDoc(collection(pub, "prosCandidatures"), { json: JSON.stringify({ nomCommercial: "Nouveau pro", parrain: "RSABCDEF", description: "x".repeat(40) }), creeLe: serverTimestamp() })));
// Demande Eilat : estimation indicative et formule dans les détails (sans prix ferme)
const demande = { service: "livraison", serviceTitre: "Services coursier", date: "2026-12-20", heure: "10:00", nom: "Test", telephone: "0541234567", moyenPaiement: "Bit", prixEstime: null, surDevis: true, kmEstime: 360, minutesEstimees: 240, details: { formuleLD: "economique", estimationIndicative: "190-210" }, message: "x", statut: "en attente", source: "site", creeLe: serverTimestamp() };
await t("demande Eilat envoyée sans compte (estimation indicative dans les détails)", assertSucceeds(addDoc(collection(pub, "demandes"), demande)));
console.log(`\n${ok} réussis, ${ko} échoués`);
await env.cleanup();
process.exit(ko ? 1 : 0);
