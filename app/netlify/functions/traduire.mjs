// TRADUCTION AUTOMATIQUE DES FICHES EN HÉBREU (4 déc. 2026, suggestion 1 validée par Rebecca à 11 h 09)
// Rebecca seule (jeton Firebase vérifié chez Google). Service : Google Cloud Translation (paiement à l'usage,
// 500 000 caractères gratuits par mois). Clé secrète dans la variable Netlify GOOGLE_TRADUCTION_CLE (jamais dans le code).
import { estRebecca } from "./sauvegarde-externe.mjs";

export const config = { path: "/api/traduire" };
const env = (k) => process.env[k] || (globalThis.Netlify && Netlify.env && Netlify.env.get(k)) || "";
const decoder = (s) => String(s).replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

export default async function traduire(req) {
  if (req.method !== "POST") return new Response("POST seulement", { status: 405 });
  const jeton = String(req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!(await estRebecca(jeton))) return new Response("Accès réservé", { status: 403 });
  const cle = env("GOOGLE_TRADUCTION_CLE");
  if (!cle) return Response.json({ erreur: "cle" }, { status: 503 });
  let corps = {};
  try { corps = await req.json(); } catch { return new Response("Demande illisible", { status: 400 }); }
  const entrees = Object.entries(corps.textes || {}).filter(([k, v]) => /^[a-zA-Z]{2,20}$/.test(k) && typeof v === "string" && v.trim()).slice(0, 10).map(([k, v]) => [k, v.slice(0, 1500)]);
  if (!entrees.length) return Response.json({ traductions: {} });
  const r = await fetch(`https://translation.googleapis.com/language/translate/v2?key=${encodeURIComponent(cle)}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ q: entrees.map(([, v]) => v), source: "he", target: "fr", format: "text" }),
  });
  if (!r.ok) return Response.json({ erreur: `google ${r.status}` }, { status: 502 });
  const l = ((await r.json()).data || {}).translations || [];
  return Response.json({ traductions: Object.fromEntries(entrees.map(([k], i) => [k, decoder((l[i] || {}).translatedText || "")])) });
}
