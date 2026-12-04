import { calculerTrajet } from "./routing.js";
import { AEROPORT, DEPART_ACTIVITE, etapesDe, trajetACalculer } from "./services.js";
import { detecterZone } from "./pricing/engine.js";
import { itineraireUtile, pointsDuParcours } from "./pricing/itineraire.js";

// PARCOURS À PLUSIEURS ADRESSES (4 déc. 2026) : remplace le calcul « départ → arrivée » du devis (site et Devis rapide)
// quand il y a d'autres adresses ou quand ni le départ ni l'arrivée ne sont à Netanya (trajet à vide compté).
const ok = (a) => a && Number.isFinite(a.lat) && Number.isFinite(a.lon);
const pos = (a) => (ok(a) ? `${a.lat.toFixed(4)},${a.lon.toFixed(4)}` : "");

export function cleParcours(service, v) {
  const t = trajetACalculer(service, v);
  if (!t) return "";
  const etapes = (service === "transport" || service === "aeroport") && v.typeTrajet !== "ar" ? etapesDe(v) : [];
  return [pos(t.depart), pos(t.arrivee), v.direction || "", v.typeTrajet || "", ...etapes.map((e) => pos(e.adresse) + (e.nom ? `:${e.nom}` : ""))].join("|");
}

export async function calculerParcours(service, v, signal) {
  const t = trajetACalculer(service, v);
  if (!t) return null;
  const simple = () => calculerTrajet(t.depart, t.arrivee, signal);
  if (!(service === "transport" || service === "aeroport") || v.typeTrajet === "ar") return simple();
  const etapes = etapesDe(v).filter((e) => ok(e.adresse));
  const zoneDepart = detecterZone(t.depart.label);
  const zoneArrivee = detecterZone(t.arrivee.label);
  if (!itineraireUtile({ zoneDepart, zoneArrivee, nbEtapes: etapes.length })) return simple();
  const principal = service === "aeroport" ? v.adresse : null;
  const points = pointsDuParcours({ service, direction: v.direction, depart: principal || v.depart, arrivee: principal || v.arrivee, etapes, maison: DEPART_ACTIVITE, aeroport: AEROPORT });
  const avecZone = (p) => ({ label: String((p.adresse && p.adresse.label) || ""), nom: p.nom || "", zone: detecterZone(p.adresse && p.adresse.label) });
  const paires = [];
  if (detecterZone(points[0].adresse && points[0].adresse.label) !== "netanya") paires.push({ de: { adresse: DEPART_ACTIVITE, nom: "" }, a: points[0], vide: true });
  for (let i = 0; i + 1 < points.length; i++) paires.push({ de: points[i], a: points[i + 1], vide: false });
  const legs = await Promise.all(paires.map((p) => calculerTrajet(p.de.adresse, p.a.adresse, signal)));
  const troncons = paires.map((p, i) => ({ de: avecZone(p.de), a: avecZone(p.a), km: Math.round(legs[i].km * 10) / 10, minutes: Math.round(legs[i].minutes), vide: p.vide }));
  const course = troncons.filter((x) => !x.vide);
  const vide = troncons.find((x) => x.vide);
  return {
    km: Math.round(course.reduce((s, x) => s + x.km, 0) * 10) / 10,
    minutes: course.reduce((s, x) => s + x.minutes, 0),
    troncons,
    ...(vide ? { approche: { km: vide.km, minutes: vide.minutes } } : {}),
  };
}

// 4 déc. 2026, 16 h 29 : le devis doit recevoir les tronçons (pas seulement km et minutes), sinon le trajet à vide manque
export const routeDe = (trajet) => (trajet ? { km: trajet.km, minutes: trajet.minutes, ...(Array.isArray(trajet.troncons) ? { troncons: trajet.troncons } : {}), ...(trajet.approche ? { approche: trajet.approche } : {}) } : null);
