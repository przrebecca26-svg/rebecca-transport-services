// NAVIGATION ET CONTACT - Rebecca Transport & Services
// Quand Rebecca accepte une course, un bouton ouvre directement Waze (ou Google Maps / Apple Plans)
// sur l'adresse de prise en charge, puis sur chaque etape. Un bouton ouvre aussi WhatsApp vers le client.

const enc = encodeURIComponent;

// Aéroport Ben Gourion (2 déc. 2026, Rebecca devant le Terminal 1 : Waze l'envoyait à l'Autorité des aéroports).
// Le point « aéroport » général est au milieu des pistes : Waze y choisit un bâtiment administratif. On envoie
// toujours au terminal : Terminal 1 si l'adresse le dit (T1, terminal 1, טרמינל 1), sinon Terminal 3.
export const TERMINAUX = {
  "1": { label: "Aéroport Ben Gourion · Terminal 1", lat: 31.9951, lon: 34.8958 },
  "3": { label: "Aéroport Ben Gourion · Terminal 3", lat: 32.0009, lon: 34.8711 },
};
const CENTRE_TLV = { lat: 32.0055, lon: 34.8854 };
export function terminalDe(texte) {
  const t = String(texte || "").toLowerCase();
  return /(terminal|terminale|טרמינל)\s*1\b|\bt1\b|\bt 1\b/.test(t) ? "1" : "3";
}
// Si le point est l'aéroport (à moins de 2,5 km du centre, ou un nom d'aéroport sans point), on le remplace par le terminal
export function versTerminal(point) {
  if (!point) return point;
  const label = point.label || point.adresse || "";
  const aPoint = typeof point.lat === "number" && typeof point.lon === "number";
  const nom = /ben.?go?u?rion|natbag|נתב"?ג|נמל התעופה|a[ée]roport|airport|\btlv\b/i.test(label) && !/airport city|קריית שדה התעופה/i.test(label);
  const centre = aPoint && Math.abs(point.lat - CENTRE_TLV.lat) < 0.003 && Math.abs(point.lon - CENTRE_TLV.lon) < 0.003;
  const zone = aPoint && Math.abs(point.lat - CENTRE_TLV.lat) < 0.022 && Math.abs(point.lon - CENTRE_TLV.lon) < 0.027;
  if (!centre && !(nom && (!aPoint || zone))) return point;
  const t = TERMINAUX[terminalDe(label)];
  return { ...point, lat: t.lat, lon: t.lon, approx: false, label: label || t.label, adresse: point.adresse };
}

function destination({ adresse, lat, lon }) {
  const aCoord = typeof lat === "number" && typeof lon === "number";
  return { adresse: adresse || "", aCoord, coord: aCoord ? `${lat},${lon}` : "" };
}

// Lien universel Waze : ouvre l'application si elle est installee, sinon la page web de Waze
export function lienWaze(etape) {
  const v = versTerminal(etape);
  const d = destination(v && v !== etape ? { ...v, adresse: "" } : etape);
  const p = [];
  if (d.adresse) p.push("q=" + enc(d.adresse));
  if (d.aCoord) p.push("ll=" + enc(d.coord));
  p.push("navigate=yes");
  return `https://waze.com/ul?${p.join("&")}`;
}

// Waze vers la BONNE adresse (12 nov. 2026) :
// - point exact connu (lieu choisi dans les suggestions, position GPS, recherche Google) : on envoie seulement le
//   point. Avec le texte en plus, Waze refaisait sa propre recherche et pouvait partir vers un homonyme ailleurs ;
// - point approximatif (adresse.approx : le service gratuit connaissait la rue mais pas le numero tape) ou pas de
//   point du tout : on envoie le TEXTE avec le numero, car Waze connait les numeros.
export function lienWazePoint(adresse0) {
  const adresse = versTerminal(adresse0);
  const label = (adresse && adresse.label) || "";
  const aPoint = !!adresse && typeof adresse.lat === "number" && typeof adresse.lon === "number";
  if (aPoint && adresse.approx !== true) return `https://waze.com/ul?ll=${enc(`${adresse.lat},${adresse.lon}`)}&navigate=yes`;
  return `https://waze.com/ul?q=${enc(label)}&navigate=yes`;
}

// Lien direct vers l'application Waze (iPhone) : a utiliser si Waze est installe
export function lienWazeApp(etape) {
  return lienWaze(etape).replace("https://waze.com/ul?", "waze://?");
}

export function lienGoogleMaps(etape) {
  const d = destination(versTerminal(etape));
  return `https://www.google.com/maps/dir/?api=1&destination=${enc(d.aCoord ? d.coord : d.adresse)}&travelmode=driving`;
}

export function lienApplePlans(etape) {
  const d = destination(versTerminal(etape));
  return `https://maps.apple.com/?daddr=${enc(d.aCoord ? d.coord : d.adresse)}&dirflg=d`;
}

// Une etape = { role, adresse, lat?, lon? } -> tous les liens de navigation
export function liensEtapes(etapes) {
  return etapes
    .filter((e) => e && (e.adresse || typeof e.lat === "number"))
    .map((e) => ({
      role: e.role,
      adresse: e.adresse,
      waze: lienWaze(e),
      wazeApp: lienWazeApp(e),
      googleMaps: lienGoogleMaps(e),
      applePlans: lienApplePlans(e),
    }));
}

// Numero de telephone israelien -> chiffres internationaux (972...), ou null si invalide
// 17 nov. 2026 : les numeros etrangers (+33 France, +1...) marchent aussi ; un numero qui commence par 0 reste israelien
export function numeroInternational(telephone) {
  let n = String(telephone || "").replace(/[^\d+]/g, "");
  if (n.startsWith("+")) n = n.slice(1);
  if (n.startsWith("00")) n = n.slice(2);
  if (n.startsWith("0")) n = "972" + n.slice(1);
  if (n.startsWith("972")) return /^9725\d{8}$/.test(n) ? n : null;
  return /^[1-9]\d{9,14}$/.test(n) ? n : null;
}

export function lienWhatsApp(telephone, message = "") {
  const n = numeroInternational(telephone);
  if (!n) return null;
  return `https://wa.me/${n}${message ? "?text=" + enc(message) : ""}`;
}

// 5 déc. 2026 (Rebecca : « elle n'a pas WhatsApp ») : SMS avec le message déjà écrit (iPhone et Android)
export function lienSms(telephone, message = "") {
  const n = numeroInternational(telephone);
  if (!n) return null;
  return `sms:+${n}${message ? "?&body=" + enc(message) : ""}`;
}

export const lienAppel = (telephone) => {
  const n = numeroInternational(telephone);
  return n ? `tel:+${n}` : null;
};
