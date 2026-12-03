import { test, egal, section } from "./outils.mjs";
import { lireIcs, rdvDuJour } from "../src/pricing/ics.js";
const ICS = `BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART;TZID=Asia/Jerusalem:20261126T100000
DTEND;TZID=Asia/Jerusalem:20261126T113000
SUMMARY:Dentiste
LOCATION:Herzl 5\\, Netanya
END:VEVENT
BEGIN:VEVENT
DTSTART:20261126T150000Z
DTEND:20261126T160000Z
SUMMARY:Appel
END:VEVENT
BEGIN:VEVENT
DTSTART;TZID=Asia/Jerusalem:20261101T180000
DTEND;TZID=Asia/Jerusalem:20261101T190000
RRULE:FREQ=WEEKLY;BYDAY=SU
SUMMARY:Sport
END:VEVENT
BEGIN:VEVENT
DTSTART;VALUE=DATE:20261126
DTEND;VALUE=DATE:20261127
SUMMARY:Anniversaire
END:VEVENT
END:VCALENDAR`;
section("Agenda iPhone (.ics)");
const ev = lireIcs(ICS);
test("4 rendez-vous lus", () => egal(ev.length, 4));
test("jeudi 26 : dentiste 10h-11h30 + appel 17h (UTC+2) + journée", () => egal(rdvDuJour(ev, "2026-11-26").map((r) => [r.titre, r.debut, r.fin, r.lieu]), [["Anniversaire", "", "", ""], ["Dentiste", "10:00", "11:30", "Herzl 5, Netanya"], ["Appel", "17:00", "18:00", ""]]));
test("répétition chaque dimanche", () => egal(rdvDuJour(ev, "2026-11-29").map((r) => r.titre + r.debut), ["Sport18:00"]));
test("pas le lundi", () => egal(rdvDuJour(ev, "2026-11-30").length, 0));

// 3 déc. 2026 : audit du calendrier iPhone (répétitions, changement d'heure, modifications, suppressions)
const cal = (...ev) => "BEGIN:VCALENDAR\r\n" + ev.map((e) => "BEGIN:VEVENT\r\n" + e.join("\r\n") + "\r\nEND:VEVENT").join("\r\n") + "\r\nEND:VCALENDAR";
const vue = (ics, d) => rdvDuJour(lireIcs(ics), d).map((r) => (r.journee ? "journée" : r.debut + "-" + r.fin) + " " + r.titre);
test("répétition hebdo : toujours 10h après le passage à l'heure d'hiver (pas de décalage d'une heure)", () => {
  egal(vue(cal(["UID:b", "DTSTART;TZID=Asia/Jerusalem:20260910T100000", "DTEND;TZID=Asia/Jerusalem:20260910T110000", "RRULE:FREQ=WEEKLY", "SUMMARY:Pilates"]), "2026-12-10"), ["10:00-11:00 Pilates"]);
});
test("occurrence déplacée sur l'iPhone : affichée une seule fois, à sa nouvelle heure", () => {
  egal(vue(cal(["UID:c", "DTSTART;TZID=Asia/Jerusalem:20261203T100000", "DTEND;TZID=Asia/Jerusalem:20261203T110000", "RRULE:FREQ=WEEKLY", "SUMMARY:Cours"], ["UID:c", "RECURRENCE-ID;TZID=Asia/Jerusalem:20261210T100000", "DTSTART;TZID=Asia/Jerusalem:20261210T150000", "DTEND;TZID=Asia/Jerusalem:20261210T160000", "SUMMARY:Cours"]), "2026-12-10"), ["15:00-16:00 Cours"]);
});
test("occurrences supprimées (plusieurs dates sur une ligne EXDATE)", () => {
  const ics = cal(["UID:d", "DTSTART;TZID=Asia/Jerusalem:20261203T100000", "DTEND;TZID=Asia/Jerusalem:20261203T110000", "RRULE:FREQ=WEEKLY", "EXDATE;TZID=Asia/Jerusalem:20261210T100000,20261217T100000", "SUMMARY:Cours"]);
  egal([vue(ics, "2026-12-10").length, vue(ics, "2026-12-17").length, vue(ics, "2026-12-24").length], [0, 0, 1]);
});
test("répétitions annuelles, « 2e mardi du mois », « dernier vendredi »", () => {
  egal(vue(cal(["UID:e", "DTSTART;VALUE=DATE:20250815", "DTEND;VALUE=DATE:20250816", "RRULE:FREQ=YEARLY", "SUMMARY:Anniv"]), "2026-08-15"), ["journée Anniv"]);
  const m = cal(["UID:f", "DTSTART;TZID=Asia/Jerusalem:20261013T090000", "DTEND;TZID=Asia/Jerusalem:20261013T100000", "RRULE:FREQ=MONTHLY;BYDAY=2TU", "SUMMARY:Réunion"]);
  egal([vue(m, "2026-11-10").length, vue(m, "2026-12-08").length, vue(m, "2026-12-01").length], [1, 1, 0]);
  egal(vue(cal(["UID:g", "DTSTART;TZID=Asia/Jerusalem:20261030T090000", "DTEND;TZID=Asia/Jerusalem:20261030T100000", "RRULE:FREQ=MONTHLY;BYDAY=-1FR", "SUMMARY:Bilan"]), "2026-12-25"), ["09:00-10:00 Bilan"]);
});
test("nombre de fois (COUNT) et date de fin (UNTIL) respectés, fin incluse", () => {
  const c = cal(["UID:h", "DTSTART;TZID=Asia/Jerusalem:20261201T090000", "DTEND;TZID=Asia/Jerusalem:20261201T100000", "RRULE:FREQ=WEEKLY;BYDAY=TU,TH;COUNT=4", "SUMMARY:Kiné"]);
  egal(["2026-12-01", "2026-12-03", "2026-12-08", "2026-12-10", "2026-12-15"].map((d) => vue(c, d).length), [1, 1, 1, 1, 0]);
  const u = cal(["UID:i", "DTSTART;TZID=Asia/Jerusalem:20261201T100000", "DTEND;TZID=Asia/Jerusalem:20261201T110000", "RRULE:FREQ=DAILY;UNTIL=20261205", "SUMMARY:Stage"]);
  egal([vue(u, "2026-12-05").length, vue(u, "2026-12-06").length], [1, 0]);
});
test("durée (DURATION) et répétition qui passe minuit", () => {
  egal(vue(cal(["UID:j", "DTSTART;TZID=Asia/Jerusalem:20261210T100000", "DURATION:PT2H", "SUMMARY:Long"]), "2026-12-10"), ["10:00-12:00 Long"]);
  const n = cal(["UID:k", "DTSTART;TZID=Asia/Jerusalem:20261203T230000", "DTEND;TZID=Asia/Jerusalem:20261204T010000", "RRULE:FREQ=WEEKLY", "SUMMARY:Nuit"]);
  egal([vue(n, "2026-12-10"), vue(n, "2026-12-11")], [["23:00-23:59 Nuit"], ["00:00-01:00 Nuit"]]);
});
test("300 rendez-vous sur 30 jours : lecture rapide", () => {
  const ics = cal(...Array.from({ length: 300 }, (_, i) => [`UID:x${i}`, `DTSTART;TZID=Asia/Jerusalem:2026${String(1 + (i % 11)).padStart(2, "0")}0${1 + (i % 8)}T0${i % 10}0000`, "DURATION:PT1H", i % 3 ? "RRULE:FREQ=WEEKLY;COUNT=40" : "RRULE:FREQ=DAILY", "SUMMARY:x"]));
  const t0 = Date.now();
  const e = lireIcs(ics);
  for (let k = 0; k < 30; k++) rdvDuJour(e, new Date(Date.UTC(2026, 11, 1 + k)).toISOString().slice(0, 10));
  egal(Date.now() - t0 < 5000, true);
});
