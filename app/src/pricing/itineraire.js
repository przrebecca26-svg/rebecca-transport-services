// ITINÉRAIRE À PLUSIEURS ADRESSES (4 déc. 2026, règle validée par Rebecca à 15 h 54 : « oui, la somme des tronçons »)
// Rebecca part toujours de chez elle (Netanya). Le prix complet = la somme des tronçons réellement faits :
//   - trajet à vide jusqu'à la 1re personne (seulement si elle n'est pas à Netanya) ;
//   - chaque tronçon avec des passagers ;
// chaque tronçon au prix d'un aller simple de sa grille (ville de la grille depuis/vers Netanya = prix fixe,
// sinon grille au kilomètre). Exemple : Netanya → Ra'anana (à vide) 105 + Ra'anana → Tel-Aviv ≈ 120 + Tel-Aviv →
// aéroport 125 = 350 ₪. Un trajet qui part de Netanya ou y revient, sans autre adresse, garde son prix habituel.
import { TARIFS } from "./config.js";
import { prixTransportKm } from "./engine.js";
import { kmEntre } from "./coursesGroupees.js";

const H = /^([01]\d|2[0-3]):[0-5]\d$/;
const enMin = (h) => (H.test(h || "") ? Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5)) : null);
const enHeure = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`; };
const ok = (a) => a && Number.isFinite(a.lat) && Number.isFinite(a.lon);

// Faut-il un itinéraire ? Oui s'il y a d'autres adresses, ou si ni le départ ni l'arrivée ne sont à Netanya
export function itineraireUtile({ zoneDepart, zoneArrivee, nbEtapes = 0 }) {
  return nbEtapes > 0 || (zoneDepart !== "netanya" && zoneArrivee !== "netanya");
}

// Ordre des adresses : la plus proche d'abord (depuis « debut »), puis la plus proche de la précédente.
// Les adresses sans position gardent l'ordre donné, à la fin.
export function ordonner(debut, adresses = []) {
  const avec = adresses.filter((x) => ok(x.adresse));
  const sans = adresses.filter((x) => !ok(x.adresse));
  const res = [];
  let pos = debut;
  while (avec.length) {
    let i = 0;
    if (ok(pos)) avec.forEach((x, j) => { if (kmEntre(pos, x.adresse) < kmEntre(pos, avec[i].adresse)) i = j; });
    const [x] = avec.splice(i, 1);
    res.push(x);
    pos = x.adresse;
  }
  return [...res, ...sans];
}

// Les points du parcours, dans l'ordre, selon le service :
//   aller à l'aéroport / transport : [personnes à récupérer…] puis la destination ;
//   depuis l'aéroport : l'aéroport puis [personnes à déposer…].
// p = { service, direction, depart, arrivee, etapes: [{ adresse, nom }], maison, aeroport }
export function pointsDuParcours(p) {
  const etapes = (p.etapes || []).filter((e) => e && e.adresse);
  if (p.service === "aeroport" && p.direction === "depuis") {
    return [{ adresse: p.aeroport, nom: "Aéroport", role: "depart" }, ...ordonner(p.aeroport, [{ adresse: p.arrivee, nom: p.nomPrincipal || "", role: "depose" }, ...etapes.map((e) => ({ ...e, role: "depose" }))])];
  }
  if (p.service === "aeroport") {
    return [...ordonner(p.maison, [{ adresse: p.depart, nom: p.nomPrincipal || "", role: "prise" }, ...etapes.map((e) => ({ ...e, role: "prise" }))]), { adresse: p.aeroport, nom: "Aéroport", role: "arrivee" }];
  }
  // transport : le départ donné reste le premier, les autres adresses sont rangées entre le départ et l'arrivée
  return [{ adresse: p.depart, nom: p.nomPrincipal || "", role: "prise" }, ...ordonner(p.depart, etapes.map((e) => ({ ...e, role: "arret" }))), { adresse: p.arrivee, nom: "", role: "arrivee" }];
}

// Prix d'un tronçon = prix d'un aller simple de la grille (même règle que le devis habituel)
export function prixTroncon(zoneDe, zoneA, km, t = TARIFS) {
  const z = (id) => (id && t.zones && t.zones[id] ? t.zones[id] : null);
  let ville = 0;
  if (zoneDe === "netanya" && zoneA && zoneA !== "netanya" && z(zoneA)) ville = (z(zoneA).grilleB || {}).simple || z(zoneA).minimum;
  else if (zoneA === "netanya" && zoneDe && zoneDe !== "netanya" && z(zoneDe)) ville = (z(zoneDe).grilleB || {}).simple || z(zoneDe).minimum;
  const parKm = prixTransportKm(km, t);
  const intra = zoneDe === "netanya" && zoneA === "netanya" && km <= ((t.netanyaPlafond || {}).kmMax || 15);
  const base = ville || parKm || 0;
  return Math.round(Math.min(base, intra ? (t.netanyaPlafond || {}).prix || Infinity : Infinity));
}

// troncons = [{ de: { label, zone }, a: { label, zone }, km, minutes, vide }] (le 1er peut être le trajet à vide)
export function lignesItineraire(troncons = [], t = TARIFS) {
  return troncons.map((x) => {
    const montant = x.vide && x.a.zone === "netanya" ? 0 : prixTroncon(x.vide ? "netanya" : x.de.zone, x.a.zone, x.km, t);
    const court = (l) => String(l || "").split(",")[0].trim();
    return { libelle: x.vide ? `Trajet à vide : Netanya → ${court(x.a.label)}` : `${court(x.de.label)} → ${court(x.a.label)}`, montant, base: true, km: Math.round(x.km * 10) / 10 };
  }).filter((l) => !(l.montant === 0 && l.libelle.startsWith("Trajet à vide")));
}

// Horaires : en avant depuis l'heure de la 1re prise en charge, ou en arrière depuis l'heure d'arrivée voulue.
// arretMinutes = temps pour faire monter (ou descendre) les passagers à chaque adresse.
// ancre (5 déc. 2026) : index de l'adresse dont l'heure est connue (0 = la 1re prise ; k = après k tronçons)
export function horaires(troncons = [], { heureDebut = "", heureArrivee = "", arretMinutes = 5, ancre = 0 } = {}) {
  const passages = [];
  const course = troncons.filter((x) => !x.vide);
  const vide = troncons.find((x) => x.vide);
  if (!course.length) return null;
  const duree = (x) => Math.max(1, Math.round(Number(x.minutes) || 0));
  let debut;
  if (enMin(heureArrivee) != null) {
    const total = course.reduce((s, x) => s + duree(x), 0) + arretMinutes * course.length;
    debut = enMin(heureArrivee) - total;
  } else if (enMin(heureDebut) != null) {
    const k = Math.max(0, Math.min(course.length, Number(ancre) || 0));
    debut = enMin(heureDebut) - course.slice(0, k).reduce((s, x) => s + duree(x) + arretMinutes, 0);
  }
  else return null;
  let m = debut;
  if (vide) passages.push({ heure: enHeure(m - duree(vide)), label: "Départ de chez toi (Netanya)", role: "maison" });
  passages.push({ heure: enHeure(m), label: course[0].de.label, nom: course[0].de.nom || "", role: "prise" });
  course.forEach((x, i) => {
    m += arretMinutes + duree(x);
    passages.push({ heure: enHeure(m), label: x.a.label, nom: x.a.nom || "", role: i === course.length - 1 ? "arrivee" : "etape" });
  });
  return { passages, depart: passages[0].heure, premierePrise: enHeure(debut), arrivee: enHeure(m) };
}

// Index de l'adresse dont l'heure est connue (heurePour = "adresse" | "etape1".."etape3" ; vide = la 1re sur la route)
export function indexAncre(troncons = [], v = {}) {
  const cible = v && v.heurePour ? v[v.heurePour] : null;
  if (!cible || !cible.label) return 0;
  const course = troncons.filter((x) => !x.vide);
  const labels = course.length ? [course[0].de.label, ...course.map((x) => x.a.label)] : [];
  const i = labels.findIndex((l) => l === cible.label);
  return i > 0 ? i : 0;
}
