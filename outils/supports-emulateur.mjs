// Confidentialité des supports découpés (3 déc. 2026) : morceaux c_, miniatures m_, index, config
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { doc, getDoc, setDoc, getDocs, collection, deleteDoc } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8089 } });
let ok = 0, ko = 0;
const t = async (nom, p) => { try { await p; ok++; console.log("✓", nom); } catch (e) { ko++; console.log("✗", nom, e.message.slice(0, 160)); } };
const admin = env.authenticatedContext("adm", { email: "przrebecca26@gmail.com", email_verified: true }).firestore();
const nonVerif = env.authenticatedContext("adm2", { email: "przrebecca26@gmail.com", email_verified: false }).firestore();
const pub = env.unauthenticatedContext().firestore();
const client = env.authenticatedContext("c1", { email: "cliente@x.com", email_verified: true }).firestore();
const pro = env.authenticatedContext("pro1", { email: "pro@x.com", email_verified: true }).firestore();
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "pros", "pro1"), { uid: "pro1", actif: true }); });
const gros = "A".repeat(700000);
for (const id of ["c_abc_0", "c_abc_1", "m_abc", "index", "config"]) {
  await t(`${id} : Rebecca écrit (${id.startsWith("c_") ? "700 000 caractères" : "petit"})`, assertSucceeds(setDoc(doc(admin, "supportsCommerciaux", id), id.startsWith("c_") ? { d: gros } : { json: "[]" })));
  for (const [qui, db] of [["public", pub], ["cliente", client], ["pro partenaire", pro], ["e-mail non vérifié", nonVerif]]) {
    await t(`${id} : ${qui} ne lit pas`, assertFails(getDoc(doc(db, "supportsCommerciaux", id))));
    await t(`${id} : ${qui} n'écrit pas`, assertFails(setDoc(doc(db, "supportsCommerciaux", id), { d: "x" })));
  }
}
for (const [qui, db] of [["public", pub], ["cliente", client], ["pro", pro]]) await t(`liste : ${qui} refusé`, assertFails(getDocs(collection(db, "supportsCommerciaux"))));
await t("Rebecca relit un morceau intact", getDoc(doc(admin, "supportsCommerciaux", "c_abc_1")).then((s) => { if (s.data().d.length !== 700000) throw new Error("taille"); }));
await t("Rebecca supprime les morceaux", assertSucceeds(deleteDoc(doc(admin, "supportsCommerciaux", "c_abc_0"))));
await t("une cliente ne supprime pas", assertFails(deleteDoc(doc(client, "supportsCommerciaux", "c_abc_1"))));
console.log(`\n${ok} réussis, ${ko} échoués`);
await env.cleanup();
process.exit(ko ? 1 : 0);
