// COPIES DE SAUVEGARDE HORS FIREBASE (4 déc. 2026, suggestion 2 validée) - Rebecca Services
// Le robot du dimanche range aussi chaque sauvegarde dans Netlify Blobs (8 dernières semaines).
// Cette adresse les rend à Rebecca SEULE : son jeton de connexion Firebase est vérifié auprès de Google
// (adresse przrebecca26@gmail.com, vérifiée). Sans date : la liste ; avec ?date=AAAA-MM-JJ : le fichier.
import { getStore } from "@netlify/blobs";

export const config = { path: "/api/sauvegarde-externe" };
const CLE_API = "AIzaSyDZOjiRg9tgHo620Dqw1PYJuBciJ80Enmg";
const ADMIN = "przrebecca26@gmail.com";

export async function estRebecca(jeton, appel = fetch) {
  if (!jeton || jeton.length < 100) return false;
  const r = await appel(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${CLE_API}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ idToken: jeton }),
  });
  if (!r.ok) return false;
  const u = ((await r.json()).users || [])[0] || {};
  return String(u.email || "").toLowerCase() === ADMIN && u.emailVerified === true;
}

export default async function sauvegardeExterne(req) {
  const jeton = String(req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!(await estRebecca(jeton))) return new Response("Accès réservé", { status: 403 });
  const store = getStore("sauvegardes");
  const date = new URL(req.url).searchParams.get("date") || "";
  if (!date) {
    const { blobs } = await store.list();
    const dates = blobs.map((b) => b.key).filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)).sort().reverse();
    return Response.json({ dates });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return new Response("Date invalide", { status: 400 });
  const json = await store.get(date);
  if (!json) return new Response("Introuvable", { status: 404 });
  return new Response(json, { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="sauvegarde-hors-firebase-${date}.json"` } });
}
