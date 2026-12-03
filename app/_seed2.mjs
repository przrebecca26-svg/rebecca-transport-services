import { initializeTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, setDoc } from "firebase/firestore";
const env = await initializeTestEnvironment({ projectId: "rebecca-transport", firestore: { host: "127.0.0.1", port: 8089 } });
await env.withSecurityRulesDisabled(async (c) => { await setDoc(doc(c.firestore(), "reglages", "pages"), { pages: { pros: { visible: true }, proInscription: { visible: true } } }); });
await env.cleanup();
