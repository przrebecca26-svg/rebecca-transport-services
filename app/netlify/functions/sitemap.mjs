// PLAN DU SITE AUTOMATIQUE (4 déc. 2026, point 15) : le plan fixe (public/sitemap-base.xml : accueil, pages services
// en français et en hébreu) + chaque vitrine de professionnel publiée (/p/adresse), lue dans l'annuaire public.
// Une nouvelle vitrine publiée apparaît toute seule pour Google. En cas de souci, le plan fixe est servi tel quel.
export const config = { path: "/sitemap.xml" };

const CLE_API = "AIzaSyDZOjiRg9tgHo620Dqw1PYJuBciJ80Enmg";
const ANNUAIRE = `https://firestore.googleapis.com/v1/projects/rebecca-transport/databases/(default)/documents/reglages/prosAnnuaire?key=${CLE_API}`;
const echapper = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function vitrinesDe(annuaire, site = "https://rebeccaservices.com") {
  const vues = new Set();
  for (const p of Array.isArray(annuaire) ? annuaire : []) {
    const u = String((p && p.siteDigital) || "");
    if (u.startsWith(`${site}/p/`) && /^[a-z0-9/-]+$/i.test(u.slice(site.length + 3))) vues.add(u);
  }
  return [...vues];
}
export function ajouterAuPlan(base, urls, jour) {
  const lignes = urls.filter((u) => !base.includes(`<loc>${u}</loc>`)).map((u) => `  <url><loc>${echapper(u)}</loc><lastmod>${jour}</lastmod></url>`);
  return lignes.length ? base.replace("</urlset>", `${lignes.join("\n")}\n</urlset>`) : base;
}

export default async function sitemap(req) {
  const origine = new URL(req.url).origin;
  const base = await fetch(`${origine}/sitemap-base.xml`).then((r) => (r.ok ? r.text() : "")).catch(() => "");
  if (!base) return new Response("Plan du site indisponible", { status: 503 });
  let plan = base;
  try {
    const r = await fetch(ANNUAIRE);
    if (r.ok) {
      const j = await r.json();
      const annuaire = JSON.parse((j.fields && j.fields.json && j.fields.json.stringValue) || "[]");
      plan = ajouterAuPlan(base, vitrinesDe(annuaire), new Date().toISOString().slice(0, 10));
    }
  } catch { /* plan fixe */ }
  return new Response(plan, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
