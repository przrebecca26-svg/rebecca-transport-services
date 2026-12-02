// TESTS : WAZE VERS LE BON TERMINAL DE BEN GOURION (2 déc. 2026, Rebecca devant le T1, Waze l'envoyait ailleurs)
import { section, test, egal, vrai } from "./outils.mjs";
import { lienWazePoint, lienWaze, lienGoogleMaps, terminalDe } from "../src/pricing/navigation.js";
import { etapesVol } from "../src/pricing/tournee.js";

section("Aéroport : Waze va au terminal, jamais au milieu des pistes");
const T1 = "ll=31.9951%2C34.8958", T3 = "ll=32.0009%2C34.8711";
test("vol au Terminal 1 → point du T1", () => {
  const e = etapesVol({ type: "transport", id: "x", pour: "Maman", lieu: { label: "Netanya", lat: 32.33, lon: 34.86 }, vol: { sens: "depuis", numero: "6H056", heureVol: "21:15", terminal: "1", partir: "20:15", prise: "21:30", depose: "22:30", retour: "22:45" } });
  vrai(lienWazePoint(e[1].adresse).includes(T1));
});
test("vol au Terminal 3 → point du T3", () => {
  const e = etapesVol({ type: "transport", id: "y", lieu: { label: "Netanya" }, vol: { sens: "depuis", terminal: "3", partir: "20:15", prise: "21:30", depose: "22:30", retour: "22:45" } });
  vrai(lienWazePoint(e[1].adresse).includes(T3));
});
test("point général de l'aéroport (réservation client) → Terminal 3", () => vrai(lienWazePoint({ label: "Aéroport Ben Gourion (TLV)", lat: 32.0055, lon: 34.8854 }).includes(T3)));
test("ancien point approximatif « Terminal 3 » → T3 exact", () => vrai(lienWazePoint({ label: "Ben Gurion Airport Terminal 3", lat: 32.0055, lon: 34.8854, approx: true }).includes(T3)));
test("point sans nom au centre (Demandes) → T3", () => vrai(lienWaze({ lat: 32.0055, lon: 34.8854 }).includes(T3)));
test("Google Maps aussi", () => vrai(lienGoogleMaps({ label: "Aéroport T1", lat: 32.0055, lon: 34.8854 }).includes("31.9951")));
test("terminalDe : T1, terminal 1, טרמינל 1", () => { egal(terminalDe("vol 6H056 · T1"), "1"); egal(terminalDe("Terminal 1"), "1"); egal(terminalDe("טרמינל 1"), "1"); egal(terminalDe("Aéroport"), "3"); egal(terminalDe("Terminal 3"), "3"); });
test("Airport City n'est pas l'aéroport", () => vrai(lienWazePoint({ label: "Airport City, HaMelacha 5", lat: 31.993, lon: 34.876 }).includes("31.993")));
test("une adresse à Netanya ne change pas", () => vrai(lienWazePoint({ label: "Herzl 10, Netanya", lat: 32.33, lon: 34.85 }).includes("32.33")));
