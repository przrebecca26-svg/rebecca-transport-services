// INCIDENT MODE & TENDANCES 26 (3 déc. 2026) : enregistrements partiels, conservation des champs, récupération
import { test, egal, vrai, section } from "./outils.mjs";
import { fusionnerDossiers, normaliserDossier, manquePourBadge, dossierVide } from "../src/pricing/pros.js";
import { champsDepuisVitrine, propositions, completerSansEcraser, dossierDansSauvegarde, differences } from "../src/pricing/recuperationPro.js";

section("Incident Mode & Tendances 26");
const mt = normaliserDossier({ id: "pmx", nomCommercial: "Mode & Tendances 26", categorie: "mode", villes: "Netanya", whatsapp: "+972547006073", formule: "business", modules: ["agenda", "clients", "rappels", "stats"], instagram: "mode.et.tendances26", siteDigital: "https://rebeccaservices.com/p/mode-et-tendances26", description: "Présentation", majLeMs: 2000 });
const autre = normaliserDossier({ id: "p2", nomCommercial: "Nails by Alexia", majLeMs: 1000 });
test("liste périmée : un dossier ajouté entre-temps n'est jamais effacé", () => {
  const nouveau = normaliserDossier({ id: "p3", nomCommercial: "Nouveau", majLeMs: 3000 });
  const r = fusionnerDossiers([mt, autre, nouveau], [mt, autre]);
  egal(r.map((d) => d.id).join(), "pmx,p2,p3");
});
test("liste périmée : une ancienne copie ne remplace pas la version plus récente", () => {
  const ancienne = { ...mt, description: "", majLeMs: 1500 };
  const r = fusionnerDossiers([mt], [ancienne]);
  egal(r[0].description, "Présentation");
});
test("enregistrement d'un seul champ (logo, nom) : tous les autres champs et les 4 modules sont gardés", () => {
  const modifie = normaliserDossier({ ...mt, nomCommercial: "Mode & Tendances 26 (Deborah)", majLeMs: 5000 });
  const r = fusionnerDossiers([mt, autre], [modifie, autre])[0];
  egal(r.nomCommercial, "Mode & Tendances 26 (Deborah)"); egal(r.description, "Présentation"); egal(r.modules.length, 4); egal(r.formule, "business"); egal(r.siteDigital, mt.siteDigital);
});
test("suppression : seulement le dossier demandé", () => {
  egal(fusionnerDossiers([mt, autre], [mt], ["p2"]).map((d) => d.id).join(), "pmx");
  egal(fusionnerDossiers([mt, autre], [mt]).map((d) => d.id).join(), "pmx,p2"); // sans demande explicite, rien ne disparaît
});
test("conversion démo → vraie fiche : seul le champ demo change", () => {
  const demo = normaliserDossier({ ...mt, demo: true });
  const vraie = normaliserDossier({ ...demo, demo: false });
  const diff = Object.keys(vraie).filter((k) => JSON.stringify(vraie[k]) !== JSON.stringify(demo[k]));
  egal(diff.join(), "demo");
});
test("normaliser deux fois ne perd rien (lecture puis écriture)", () => {
  egal(JSON.stringify(normaliserDossier(normaliserDossier(mt))), JSON.stringify(mt));
});
test("récupération depuis la vitrine : seulement les champs vides, jamais d'écrasement", () => {
  const page = { adresse: "mode-et-tendances26", specialite: "Mode féminine – Maroquinerie, chaussures et accessoires", presentation: "Bienvenue…", tarifsTexte: "Prix et disponibilités sur demande.", zone: "Netanya, Israël", produits: [] };
  const fiche = normaliserDossier({ ...dossierVide(), id: "pmx", nomCommercial: "Mode & Tendances 26", tarifs: "Sur devis" });
  const src = champsDepuisVitrine(page);
  const p = propositions(fiche, src).map((x) => x.v);
  vrai(p.includes("metier")); vrai(p.includes("description")); vrai(p.includes("zone")); vrai(!p.includes("tarifs")); // tarifs déjà remplis
  const r = completerSansEcraser(fiche, src, ["metier", "description", "zone", "tarifs"]);
  egal(r.dossier.tarifs, "Sur devis"); egal(r.dossier.zone, "Netanya, Israël"); egal(r.faits.join(), "metier,description,zone");
});
test("récupération depuis une sauvegarde du dimanche", () => {
  const json = JSON.stringify({ donnees: { admin: [{ id: "prosDossiers", json: JSON.stringify([mt]) }] } });
  egal(dossierDansSauvegarde(json, "pmx").nomCommercial, "Mode & Tendances 26");
  egal(dossierDansSauvegarde("{abîmé", "pmx"), null);
  egal(differences(mt, { ...mt, description: "" }).map((x) => x.v).join(), "description");
});
test("badge : impossible sans osek ni justificatifs", () => {
  const m = manquePourBadge({ ...mt, osek: "" }, [{ id: "mode", nom: "Mode" }], "2026-12-03");
  vrai(m.includes("numéro d'osek"));
});
