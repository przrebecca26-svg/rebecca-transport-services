// LECTURE D'UN CALENDRIER .ics (25 nov. 2026) - règles pures, testées dans tests/ics.test.mjs
// Rendez-vous de l'agenda iPhone d'un jour donné, à l'heure d'Israël.
// 3 déc. 2026 (audit calendrier iPhone demandé par Rebecca) : répétitions recalculées à l'heure locale (un rendez-vous
// hebdomadaire de 10 h reste à 10 h après le changement d'heure), occurrence déplacée ou modifiée (RECURRENCE-ID)
// sans doublon, occurrences supprimées (EXDATE, plusieurs dates par ligne), répétitions annuelles, mensuelles
// (« le 2e mardi », « le dernier vendredi »), nombre de fois (COUNT) compté sur les vraies occurrences, date de fin
// (UNTIL) incluse, durée (DURATION) quand il n'y a pas de fin.
const deplier = (t) => String(t || "").replace(/\r?\n[ \t]/g, "");
const ISR = "Asia/Jerusalem";
const JOUR_MS = 86400000;
const JOURS_ICS = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

const FORMATS = new Map();
const format = (tz) => {
  if (!FORMATS.has(tz)) FORMATS.set(tz, new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }));
  return FORMATS.get(tz);
};
const parties = (ms, tz) => Object.fromEntries(format(tz).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
function enIsrael(ms) {
  const p = parties(ms, ISR);
  return { date: `${p.year}-${p.month}-${p.day}`, heure: `${p.hour === "24" ? "00" : p.hour}:${p.minute}` };
}
// heure locale d'un fuseau -> instant (ms)
// (décalage du fuseau mesuré à l'heure approchée, puis corrigé une fois : juste aussi les jours de changement d'heure)
function decalage(ms, tz) {
  const p = parties(ms, tz);
  return Date.UTC(+p.year, +p.month - 1, +p.day, p.hour === "24" ? 0 : +p.hour, +p.minute) - Math.floor(ms / 60000) * 60000;
}
function local(a, m, j, h, mi, tz) {
  const zone = tz || ISR;
  const approx = Date.UTC(a, m - 1, j, h, mi);
  const t1 = approx - decalage(approx, zone);
  return approx - decalage(t1, zone);
}
const localIsrael = (date, heure) => {
  const [a, m, j] = date.split("-").map(Number);
  const [h, mi] = heure.split(":").map(Number);
  return local(a, m, j, h, mi, ISR);
};
// Une valeur de date ICS -> { jour, ms }
function lireValeur(val, tz) {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(String(val || "").trim());
  if (!m) return null;
  if (!m[4]) return { jour: true, ms: Date.UTC(+m[1], +m[2] - 1, +m[3]) };
  if (m[7]) return { ms: Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) };
  try { return { ms: local(+m[1], +m[2], +m[3], +m[4], +m[5], tz) }; } catch { return { ms: local(+m[1], +m[2], +m[3], +m[4], +m[5]) }; }
}
const tete = (ligne) => ligne.slice(0, ligne.indexOf(":"));
const valeur = (ligne) => ligne.slice(ligne.indexOf(":") + 1).trim();
const tzDe = (ligne) => (/TZID=("?)([^;:"]+)\1/.exec(tete(ligne)) || [])[2];
function lireDate(ligne) {
  return lireValeur(valeur(ligne), tzDe(ligne));
}
// EXDATE;TZID=…:20261210T100000,20261217T100000 -> plusieurs dates
const lireDates = (ligne) => valeur(ligne).split(",").map((v) => lireValeur(v, tzDe(ligne))).filter(Boolean);
// DURATION:PT1H30M, P1D, P1W -> ms
function lireDuree(v) {
  const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(String(v || "").trim());
  if (!m) return null;
  const ms = (((+m[2] || 0) * 7 + (+m[3] || 0)) * 24 * 3600 + (+m[4] || 0) * 3600 + (+m[5] || 0) * 60 + (+m[6] || 0)) * 1000;
  return ms > 0 ? ms : null;
}
const texte = (v) => String(v || "").replace(/\\n/gi, " ").replace(/\\,/g, ",").replace(/\\;/g, ";").trim();
// Date locale (Israël, ou date seule pour une journée entière) et heure d'un instant
const cleLocale = (ms, jour) => (jour ? new Date(ms).toISOString().slice(0, 10) : (({ date, heure }) => `${date}T${heure}`)(enIsrael(ms)));

export function lireIcs(ics) {
  const sortie = [];
  for (const bloc of deplier(ics).split("BEGIN:VEVENT").slice(1)) {
    const corps = bloc.split("END:VEVENT")[0];
    const lignes = corps.split(/\r?\n/);
    const champ = (nom) => lignes.find((l) => l.startsWith(nom + ":") || l.startsWith(nom + ";")) || "";
    const d = lireDate(champ("DTSTART"));
    if (!d) continue;
    if (/^STATUS:CANCELLED/m.test(corps)) continue;
    const f = lireDate(champ("DTEND"));
    const duree = lireDuree(valeur(champ("DURATION")));
    const rid = champ("RECURRENCE-ID");
    const r = rid ? lireDate(rid) : null;
    sortie.push({
      uid: valeur(champ("UID")),
      titre: texte(valeur(champ("SUMMARY"))) || "Rendez-vous",
      lieu: texte(valeur(champ("LOCATION"))),
      debut: d.ms,
      fin: f ? f.ms : d.ms + (duree || (d.jour ? JOUR_MS : 3600000)),
      jour: !!d.jour,
      rrule: rid ? "" : valeur(champ("RRULE")),
      exdates: lignes.filter((l) => l.startsWith("EXDATE")).flatMap(lireDates).map((x) => cleLocale(x.ms, d.jour)),
      remplace: r ? cleLocale(r.ms, d.jour) : "",
    });
  }
  // Occurrences modifiées ou déplacées (même UID + RECURRENCE-ID) : retirées de la série d'origine
  const parUid = new Map();
  for (const e of sortie) if (e.remplace && e.uid) parUid.set(e.uid, [...(parUid.get(e.uid) || []), e.remplace]);
  for (const e of sortie) if (e.rrule && parUid.has(e.uid)) e.exdates = [...e.exdates, ...parUid.get(e.uid)];
  return sortie;
}

/* ---------- Répétitions (RRULE) en heure locale ---------- */
const jourUTC = (date) => Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10));
const versDate = (ms) => new Date(ms).toISOString().slice(0, 10);
const joursEntre = (a, b) => Math.round((jourUTC(b) - jourUTC(a)) / JOUR_MS);
const lundi = (date) => versDate(jourUTC(date) - ((new Date(jourUTC(date)).getUTCDay() + 6) % 7) * JOUR_MS);
const jourSemaine = (date) => new Date(jourUTC(date)).getUTCDay();
const finDuMois = (a, m) => new Date(Date.UTC(a, m, 0)).getUTCDate();
// « 2TU » = 2e mardi du mois, « -1FR » = dernier vendredi
function nemeJour(date, code) {
  const m = /^([+-]?\d{1,2})?([A-Z]{2})$/.exec(code);
  if (!m) return false;
  const js = JOURS_ICS.indexOf(m[2]);
  if (js < 0 || jourSemaine(date) !== js) return false;
  if (!m[1]) return true;
  const n = Number(m[1]);
  const j = +date.slice(8, 10);
  const fin = finDuMois(+date.slice(0, 4), +date.slice(5, 7));
  return n > 0 ? Math.ceil(j / 7) === n : Math.ceil((fin - j + 1) / 7) === -n;
}
function regle(rrule) {
  return Object.fromEntries(String(rrule || "").split(";").filter(Boolean).map((x) => [x.split("=")[0].toUpperCase(), x.split("=").slice(1).join("=")]));
}
// La date (locale) est-elle une occurrence de la série, sans tenir compte de COUNT ni UNTIL ?
function correspond(r, d0, date) {
  if (date < d0) return false;
  if (date === d0) return true;
  const inter = Math.max(1, Number(r.INTERVAL) || 1);
  const byday = r.BYDAY ? r.BYDAY.split(",") : null;
  const bymd = r.BYMONTHDAY ? r.BYMONTHDAY.split(",").map(Number) : null;
  const bymois = r.BYMONTH ? r.BYMONTH.split(",").map(Number) : null;
  const [a0, m0, j0] = d0.split("-").map(Number);
  const [a, m, j] = date.split("-").map(Number);
  const jourDuMois = (liste) => liste.some((x) => (x > 0 ? j === x : j === finDuMois(a, m) + x + 1));
  if (bymois && !bymois.includes(m)) return false;
  switch (r.FREQ) {
    case "DAILY":
      return joursEntre(d0, date) % inter === 0 && (!byday || byday.some((x) => JOURS_ICS.indexOf(x.slice(-2)) === jourSemaine(date)));
    case "WEEKLY": {
      if (Math.round(joursEntre(lundi(d0), lundi(date)) / 7) % inter !== 0) return false;
      return byday ? byday.some((x) => JOURS_ICS.indexOf(x.slice(-2)) === jourSemaine(date)) : jourSemaine(date) === jourSemaine(d0);
    }
    case "MONTHLY": {
      if (((a - a0) * 12 + (m - m0)) % inter !== 0) return false;
      if (byday) return byday.some((x) => nemeJour(date, x));
      return bymd ? jourDuMois(bymd) : j === j0;
    }
    case "YEARLY": {
      if ((a - a0) % inter !== 0) return false;
      if (byday) return (bymois ? true : m === m0) && byday.some((x) => nemeJour(date, x));
      if (bymd) return (bymois ? true : m === m0) && jourDuMois(bymd);
      return (bymois ? true : m === m0) && j === j0;
    }
    default:
      return false;
  }
}
// Préparation d'une série (une seule fois par événement) : règle, premier jour, heure, occurrences comptées (COUNT)
const series = new WeakMap();
function serie(e) {
  let x = series.get(e);
  if (x) return x;
  const r = regle(e.rrule);
  const d0 = e.jour ? versDate(e.debut) : enIsrael(e.debut).date;
  const heure = e.jour ? "00:00" : enIsrael(e.debut).heure;
  const u = r.UNTIL ? lireValeur(r.UNTIL) : null;
  let compte = null;
  const max = Number(r.COUNT) || 0;
  if (max) {
    // les vraies occurrences, dans l'ordre, jusqu'au nombre demandé (10 ans au plus)
    compte = new Set();
    for (let k = 0; k <= 3700 && compte.size < max; k++) {
      const jx = versDate(jourUTC(d0) + k * JOUR_MS);
      if (correspond(r, d0, jx)) compte.add(jx);
    }
  }
  x = { r, d0, heure, u, compte };
  series.set(e, x);
  return x;
}
// Occurrence (date locale) d'un événement ? Tient compte de COUNT (vraies occurrences) et UNTIL (inclus).
function estOccurrence(e, date) {
  const { r, d0, heure, u, compte } = serie(e);
  if (compte) return compte.has(date) && (!u || (u.jour ? date <= versDate(u.ms) : (e.jour ? jourUTC(date) : localIsrael(date, heure)) <= u.ms));
  if (!correspond(r, d0, date)) return false;
  if (u) {
    if (u.jour) { if (date > versDate(u.ms)) return false; }
    else if ((e.jour ? jourUTC(date) : localIsrael(date, heure)) > u.ms) return false;
  }
  return true;
}

// Rendez-vous d'une date (AAAA-MM-JJ) : { debut "HH:MM", fin "HH:MM", titre, lieu, journee }
export function rdvDuJour(evenements, date) {
  const res = [];
  for (const e of evenements) {
    const duree = Math.max(0, e.fin - e.debut);
    const occurrences = [];
    if (!e.rrule) occurrences.push(e.debut);
    else {
      const { heure } = serie(e);
      // une occurrence qui commence quelques jours avant peut encore être en cours ce jour-là (nuit, plusieurs jours)
      const avant = Math.min(31, Math.ceil(duree / JOUR_MS));
      for (let k = avant; k >= 0; k--) {
        const x = versDate(jourUTC(date) - k * JOUR_MS);
        if (!estOccurrence(e, x)) continue;
        const cle = e.jour ? x : `${x}T${heure}`;
        if (e.exdates.includes(cle)) continue;
        occurrences.push(e.jour ? jourUTC(x) : localIsrael(x, heure));
      }
    }
    for (const o of occurrences) {
      if (e.jour) {
        const d0 = versDate(o);
        const d1 = versDate(o + Math.max(duree, 1) - 1);
        if (date >= d0 && date <= d1) res.push({ titre: e.titre, lieu: e.lieu, journee: true, debut: "", fin: "" });
        continue;
      }
      const s = enIsrael(o);
      const f = enIsrael(o + duree);
      if (s.date <= date && f.date >= date) res.push({ titre: e.titre, lieu: e.lieu, journee: false, debut: s.date < date ? "00:00" : s.heure, fin: f.date > date ? "23:59" : f.heure });
    }
  }
  return res.sort((x, y) => (x.debut || "").localeCompare(y.debut || ""));
}
