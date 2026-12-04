// Règles v45 (4 déc. 2026) : Rebecca recrée une fiche disparue depuis une sauvegarde (restaureLe = maintenant).
// Lancement : copier firestore.rules dans app/, puis depuis app/ : node ../outils/regles-v45-emulateur.mjs (émulateur sur 127.0.0.1:8089)
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { doc, setDoc, Timestamp, serverTimestamp } from "firebase/firestore";
import { COLLECTIONS_SAUVEGARDE } from "../app/src/pricing/sauvegarde.js";
const env = await initializeTestEnvironment({ projectId: "demo-v45", firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8089 } });
await env.clearFirestore();
const admin = env.authenticatedContext("adm", { email: "przrebecca26@gmail.com", email_verified: true }).firestore();
const jer = env.authenticatedContext("uJ", { email: "jeremy@x.com", email_verified: true }).firestore();
const anonyme = env.unauthenticatedContext().firestore();
let ok = 0, ko = 0; const t = async (n, p) => { try { await p; ok++; } catch (e) { ko++; console.log("✗", n, String(e.message).slice(0, 120)); } };
const fiche = () => ({ nom: "Test", statut: "en attente", creeLe: Timestamp.fromDate(new Date("2026-11-20T08:00:00Z")), json: "[]", restaureLe: serverTimestamp() });
for (const c of ["demandes", "mouvements", "depenses", ...COLLECTIONS_SAUVEGARDE]) await t("Rebecca recrée dans " + c, assertSucceeds(setDoc(doc(admin, c, "r1"), fiche())));
await t("sans la marque restaureLe : refus", assertFails(setDoc(doc(admin, "demandes", "r2"), { nom: "x" })));
await t("restaureLe faux : refus", assertFails(setDoc(doc(admin, "demandes", "r3"), { nom: "x", restaureLe: Timestamp.fromDate(new Date("2026-01-01")) })));
await t("Jérémy ne peut pas restaurer", assertFails(setDoc(doc(jer, "demandes", "r4"), fiche())));
await t("Jérémy ne peut pas restaurer (clients)", assertFails(setDoc(doc(jer, "clients", "r5"), fiche())));
await t("un inconnu ne peut pas restaurer", assertFails(setDoc(doc(anonyme, "clients", "r6"), fiche())));
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "demandes", "existe"), { nom: "Original" }); });
await t("un inconnu ne peut pas écraser une fiche existante", assertFails(setDoc(doc(anonyme, "demandes", "existe"), fiche())));
console.log(`v45 : ${ok} réussis, ${ko} échoués`); process.exit(0);
