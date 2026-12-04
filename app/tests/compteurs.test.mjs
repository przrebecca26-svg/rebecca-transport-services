import { test, egal } from "./outils.mjs";
import { compteProspection, incidentsOuverts } from "../src/pricing/compteurs.js";
import { SOURCES_SITE, messageSite } from "../src/pricing/planningNotif.js";

const doc = (o) => ({ id: o.id, json: JSON.stringify({ creeLeMs: 1, majLeMs: 1, ...o }) });
test("compteur Prospection : relances dues + rendez-vous du jour ; un coéquipier ne compte que ses prospects", () => {
  const docs = [
    doc({ id: "a", nom: "A", statut: "contacte", premierContact: "2026-11-20", par: "rebecca" }), // relance en retard
    doc({ id: "b", nom: "B", statut: "rdv", rdv: { date: "2026-12-04", heure: "10:00" }, par: "jer" }), // rdv aujourd'hui
    doc({ id: "c", nom: "C", statut: "signe", premierContact: "2026-11-01", par: "jer" }), // clos
    doc({ id: "d", nom: "D", statut: "a_contacter", par: "jer" }), // rien à relancer
  ];
  egal(compteProspection(docs, "2026-12-04"), 2);
  egal(compteProspection(docs, "2026-12-04", "jer"), 1);
  egal(compteProspection([], "2026-12-04"), 0);
});
test("compteur incidents coursiers : ouverts et en vérification seulement", () => {
  egal(incidentsOuverts(JSON.stringify([{ id: "1", statut: "ouvert" }, { id: "2", statut: "en_verification" }, { id: "3", statut: "retenue_validee" }, { id: "4", statut: "classe" }])), 2);
  egal(incidentsOuverts("pas du json"), 0);
  egal(incidentsOuverts(""), 0);
});
test("notification : vitrine modifiée par un professionnel", () => {
  egal(SOURCES_SITE.some((s) => s.collection === "pagesProEdition" && s.champ === "majLe"), true);
  const m = messageSite("pagesProEdition", { auteur: "Salon Test" });
  egal(m.titre, "✏️ Vitrine modifiée par un professionnel");
  egal(m.corps.startsWith("Salon Test a publié"), true);
});

import { sansNoteInterne, catalogueDepart } from "../src/catalogueClient.js";
test("catalogue public : une note interne (avis d'un juriste) n'est jamais affichée aux clientes", () => {
  egal(sansNoteInterne({ nom: "Vase sac", description: "Modèle à logo ou forme de marque : à garder non publié jusqu'à l'avis d'un juriste." }).description, "");
  egal(sansNoteInterne({ nom: "Cendrier", description: "Résine transparente" }).description, "Résine transparente");
  egal(catalogueDepart("epoxy").some((p) => /juriste/.test(p.description || "")), false);
});
