// Données des fiches « Coursiers partenaires » tirées du code du site (décisions validées des 18 et 19 nov. 2026) :
// commission, règlement, justificatifs, grille de livraison. Rien n'est écrit à la main dans les fiches.
import { COMMISSION_DEFAUT, commissionCourse, documentsRequis, DOCUMENTS_FACULTATIFS } from "../../app/src/pricing/coursiers.js";
import { REGLEMENT_COURSIERS, VEHICULE_UNIQUE, SERVICES_PARTENAIRE, OSEK } from "../../app/src/pricing/partenaires.js";
import { TARIFS } from "../../app/src/pricing/config.js";

const exemples = [0, 3, 5].map((i) => TARIFS.livraison.paliers[i]).map((p) => {
  const c = commissionCourse(p.prix);
  return { km: p.kmMax, prix: p.prix, commission: c.montant, net: Math.round((p.prix - c.montant) * 100) / 100 };
});
console.log(JSON.stringify({
  commission: COMMISSION_DEFAUT,
  exemples,
  reglement: REGLEMENT_COURSIERS,
  vehicules: VEHICULE_UNIQUE.map((v) => ({ id: v.v, nom: v.l, documents: documentsRequis(v.v).map((d) => d.label) })),
  facultatifs: DOCUMENTS_FACULTATIFS.map((d) => d.label),
  services: SERVICES_PARTENAIRE.map((s) => s.l),
  osek: OSEK.map((o) => o.l),
}));
