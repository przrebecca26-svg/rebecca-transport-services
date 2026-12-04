// 4 déc. 2026 (point 12) : formulaires de réservation Beauté (Nails, Hair, Slim & Lift, RegenX)
import { useEffect } from "react";
import { useClient, compteOuvert } from "./client.js";
import { valeursDepuisProfil } from "./services.js";

// Cliente connectée : nom, téléphone et moyen de paiement préférés repris de son compte (sans écraser ce qu'elle a tapé)
export function useCoordonneesCompte(setClient) {
  const compteClient = useClient();
  useEffect(() => {
    if (!compteOuvert(compteClient)) return;
    const v = valeursDepuisProfil(compteClient.profil);
    setClient((c) => (c.nom || c.telephone ? c : { ...c, nom: v.nom || "", telephone: v.telephone || "", moyenPaiement: v.moyenPaiement || c.moyenPaiement }));
  }, [compteClient, setClient]);
}

// « dimanche 6 décembre » (la date reste lisible, jamais au format 2026-12-06)
export function dateLongue(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ""))) return String(date || "");
  return new Date(`${date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}
