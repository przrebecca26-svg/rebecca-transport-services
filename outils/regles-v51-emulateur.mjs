// Test des règles v51 (fidélité des restaurants dans restos/{cle}) — depuis app/ : node ../outils/regles-v51-emulateur.mjs
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-v51", firestore: { rules: readFileSync("../firestore.rules", "utf8"), host: "127.0.0.1", port: 8089 } });
await env.clearFirestore();
const admin = env.authenticatedContext("adm", { email: "przrebecca26@gmail.com", email_verified: true }).firestore();
const anonyme = env.unauthenticatedContext().firestore();
const CLE = "AbCdEfGhIjKlMnOpQrSt12";
const r = (x = {}) => ({ nom: "Resto", telephone: "0541112222", adresse: null, tarifs: { jusqua3: 30, de3a6: 40, enPlus: 15, tresLourd: 5 }, moyen: "Bit", ficheId: "r1", actif: true, formule: "A", majLe: serverTimestamp(), ...x });
let ok = 0, ko = 0; const t = async (n, p) => { try { await p; ok++; } catch (e) { ko++; console.log("✗", n, String(e.message).slice(0, 120)); } };
await t("restaurant sans fidélité : toujours possible", assertSucceeds(setDoc(doc(admin, "restos", CLE), r())));
await t("Rebecca valide Gold (−8 %)", assertSucceeds(setDoc(doc(admin, "restos", CLE), r({ fidelite: { mois: "2026-12", niveau: "gold", remise: 8, prioritaire: true } }))));
await t("le restaurant lit sa fidélité", assertSucceeds(getDoc(doc(anonyme, "restos", CLE))));
await t("remise > 50 % refusée", assertFails(setDoc(doc(admin, "restos", CLE), r({ fidelite: { mois: "2026-12", niveau: "x", remise: 80, prioritaire: false } }))));
await t("mois mal écrit refusé", assertFails(setDoc(doc(admin, "restos", CLE), r({ fidelite: { mois: "déc.", niveau: "gold", remise: 8, prioritaire: true } }))));
await t("champ en plus dans la fidélité refusé", assertFails(setDoc(doc(admin, "restos", CLE), r({ fidelite: { mois: "2026-12", niveau: "gold", remise: 8, prioritaire: true, cadeau: 1 } }))));
await t("un inconnu n'écrit pas la fidélité", assertFails(setDoc(doc(anonyme, "restos", CLE), r({ fidelite: { mois: "2026-12", niveau: "vip", remise: 10, prioritaire: true } }))));
console.log(`v51 : ${ok} réussis, ${ko} échoués`); process.exit(0);
