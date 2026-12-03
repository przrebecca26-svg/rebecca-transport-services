// TESTS DES REGLES FIREBASE v43 (compteurs rendez-vous et partages, blocs admin commerciaux) SUR L EMULATEUR - 3 dec. 2026 : 29 reussis sur 29 (v37 relance a part : 34 sur 34).
// Lancement (hors tests habituels) : copier firestore.rules a cote, puis
// npx firebase-tools emulators:exec --only firestore --project demo-test "node v43-emulateur.mjs"
import { initializeTestEnvironment, assertFails, assertSucceeds } from "@firebase/rules-unit-testing";
import { readFileSync } from "fs";
import { doc, getDoc, setDoc, increment } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "demo-test", firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8089 } });
let ok = 0, ko = 0;
const t = async (nom, p) => { try { await p; ok++; console.log("✓", nom); } catch (e) { ko++; console.log("✗", nom, e.message.slice(0, 200)); } };
const admin = env.authenticatedContext("adm", { email: "przrebecca26@gmail.com", email_verified: true }).firestore();
const pub = env.unauthenticatedContext().firestore();
const client = env.authenticatedContext("c1", { email: "cliente@x.com", email_verified: true }).firestore();
const setPage = (v) => setDoc(doc(admin, "reglages", "pages"), { pages: { pros: { visible: v } } });

// Annuaire caché : aucun compteur
await setPage(false);
await t("caché : pas de compteur rdv", assertFails(setDoc(doc(pub, "prosStats", "p1"), { rdv: 1 })));
await t("caché : pas de compteur partages", assertFails(setDoc(doc(pub, "prosStats", "p1"), { partages: 1 })));
// Annuaire ouvert
await setPage(true);
await t("ouvert : 1re demande de rendez-vous (création)", assertSucceeds(setDoc(doc(pub, "prosStats", "p1"), { rdv: increment(1) }, { merge: true })));
await t("ouvert : partage +1", assertSucceeds(setDoc(doc(pub, "prosStats", "p1"), { partages: increment(1) }, { merge: true })));
await t("ouvert : rdv +1 encore", assertSucceeds(setDoc(doc(pub, "prosStats", "p1"), { rdv: increment(1) }, { merge: true })));
await t("ouvert : visites +1 (v37 inchangé)", assertSucceeds(setDoc(doc(pub, "prosStats", "p1"), { visites: increment(1) }, { merge: true })));
await t("ouvert : whatsapp +1 (v37 inchangé)", assertSucceeds(setDoc(doc(pub, "prosStats", "p1"), { whatsapp: increment(1) }, { merge: true })));
await t("ouvert : partages +5 refusé", assertFails(setDoc(doc(pub, "prosStats", "p1"), { partages: 6 }, { merge: true })));
await t("ouvert : rdv à la baisse refusé", assertFails(setDoc(doc(pub, "prosStats", "p1"), { rdv: 0 }, { merge: true })));
await t("ouvert : deux compteurs à la fois refusé", assertFails(setDoc(doc(pub, "prosStats", "p1"), { rdv: 3, partages: 2 }, { merge: true })));
await t("ouvert : champ inconnu refusé", assertFails(setDoc(doc(pub, "prosStats", "p1"), { likes: 1 }, { merge: true })));
await t("création à 2 refusée", assertFails(setDoc(doc(pub, "prosStats", "p2"), { partages: 2 })));
await t("le public ne lit pas les compteurs", assertFails(getDoc(doc(pub, "prosStats", "p1"))));
const lu = await getDoc(doc(admin, "prosStats", "p1"));
await t("Rebecca lit les compteurs (visites 1, whatsapp 1, rdv 2, partages 1)", Promise.resolve().then(() => { const d = lu.data(); if (!(d.visites === 1 && d.whatsapp === 1 && d.rdv === 2 && d.partages === 1)) throw new Error(JSON.stringify(d)); }));
// Collections commerciales : Rebecca seule
for (const c of ["prospects", "propositionsCommerciales", "supportsCommerciaux"]) {
  await t(`${c} : Rebecca écrit`, assertSucceeds(setDoc(doc(admin, c, "x1"), { nom: "Test" })));
  await t(`${c} : Rebecca lit`, assertSucceeds(getDoc(doc(admin, c, "x1"))));
  await t(`${c} : le public ne lit pas`, assertFails(getDoc(doc(pub, c, "x1"))));
  await t(`${c} : une cliente connectée ne lit pas`, assertFails(getDoc(doc(client, c, "x1"))));
  await t(`${c} : une cliente connectée n'écrit pas`, assertFails(setDoc(doc(client, c, "x2"), { nom: "Intrus" })));
}
console.log(`\nv43 : ${ok} réussis sur ${ok + ko}`);
await env.cleanup();
process.exit(ko ? 1 : 0);
