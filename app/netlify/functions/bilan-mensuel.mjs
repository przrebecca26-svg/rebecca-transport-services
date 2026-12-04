// BILAN DU MOIS PAR E-MAIL LE 1er (4 déc. 2026, suggestion 5 validée) - Rebecca Services
// Le 1er de chaque mois vers 9 h (Israël) : bilan du mois écoulé envoyé à l'adresse de Rebecca (celle de l'alerte
// « nouvelle demande ») et en notification. Même compte robot et mêmes variables que la sauvegarde du dimanche.
import { documentRest } from "../../src/pricing/rappelsAuto.js";
import { maintenantIsrael } from "../../src/pricing/planningNotif.js";
import { bilanMensuel, moisPrecedent, texteBilanMensuel } from "../../src/pricing/bilanMensuel.js";
import { envoyerNotification } from "../outils/webPush.mjs";

export const config = { schedule: "0 6,7 1 * *" }; // 9 h en Israël l'été (6 h UTC) comme l'hiver (7 h UTC)

const CLE_API = "AIzaSyDZOjiRg9tgHo620Dqw1PYJuBciJ80Enmg";
const BASE = "https://firestore.googleapis.com/v1/projects/rebecca-transport/databases/(default)/documents";
const EMAILJS = { service: "service_apqztvn", cle: "bdJTayNK-YJyKZ79V" };
const env = (k) => process.env[k] || (globalThis.Netlify && Netlify.env && Netlify.env.get(k)) || "";
const enHtml = (t) => String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1">$1</a>').replace(/\n/g, "<br>");

async function toute(entetes, nom) {
  const liste = [];
  let jeton = "";
  for (let page = 0; page < 30; page++) {
    const r = await fetch(`${BASE}/${nom}?pageSize=300${jeton ? `&pageToken=${encodeURIComponent(jeton)}` : ""}`, { headers: entetes });
    if (!r.ok) break;
    const j = await r.json();
    for (const d of j.documents || []) liste.push(documentRest(d));
    if (!j.nextPageToken) break;
    jeton = j.nextPageToken;
  }
  return liste.filter(Boolean);
}

export default async function bilanDuMois() {
  const { date, min } = maintenantIsrael();
  if (date.slice(8) !== "01" || Math.floor(min / 60) !== 9) return new Response("pas l'heure");
  if (!env("ROBOT_EMAIL") || !env("ROBOT_MDP")) return new Response("non configuré");
  const c = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${CLE_API}`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: env("ROBOT_EMAIL"), password: env("ROBOT_MDP"), returnSecureToken: true }),
  });
  if (!c.ok) return new Response("connexion du robot refusée");
  const entetes = { Authorization: `Bearer ${(await c.json()).idToken}`, "Content-Type": "application/json" };
  const lire = async (chemin) => { const r = await fetch(`${BASE}/${chemin}`, { headers: entetes }); return r.ok ? documentRest(await r.json()) || {} : {}; };

  const [demandes, mouvements, depenses, autresRevenus, commandes] = await Promise.all(["demandes", "mouvements", "depenses", "autresRevenus", "commandes"].map((n) => toute(entetes, n)));
  const reglages = await lire("admin/reglages");
  const texte = texteBilanMensuel(bilanMensuel(moisPrecedent(date), { demandes, mouvements, depenses, autresRevenus, commandes }, Number(reglages.plafondOsek) || undefined));

  if (env("VAPID_PRIVEE")) {
    const r = await fetch(`${BASE}/notificationsPush?pageSize=20`, { headers: entetes });
    const abonnes = r.ok ? ((await r.json()).documents || []).map(documentRest) : [];
    for (const a of abonnes) {
      try { await envoyerNotification(a, { titre: texte.split("\n")[0], corps: texte.split("\n").slice(2, 6).join("\n"), tag: `bilan-${date}`, lien: "/admin#/admin" }, env("VAPID_PRIVEE")); } catch {}
    }
  }
  const alerte = await lire("reglages/alerteDemandes");
  const modele = String((await lire("reglages/emails")).modeleClient || "");
  if (alerte.email && modele && env("EMAILJS_PRIVEE")) {
    await fetch("https://api.emailjs.com/api/v1.0/email/send", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ service_id: EMAILJS.service, template_id: modele, user_id: EMAILJS.cle, accessToken: env("EMAILJS_PRIVEE"),
        template_params: { to_email: alerte.email, to_name: "Rebecca", sujet: `${texte.split("\n")[0]} - Rebecca Services`, message: texte, message_html: enHtml(texte) } }),
    });
  }
  return new Response(texte);
}
