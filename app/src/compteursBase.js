import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "./firebase.js";
import { refDemandes } from "./accesDemandes.js";
import { avisADemander, rappelsDemain, recusAFaire, relancesClientes } from "./pricing/finCourse.js";
import { rappelsRdvDemain } from "./pricing/suiteClient.js";
import { aTraiterAssistance } from "./pricing/assistance.js";
import { compteProspection, incidentsOuverts } from "./pricing/compteurs.js";
import { lireCommercial } from "./pricing/espaceEquipe.js";
import { analyserClub } from "./pricing/club.js";
import { useDossiersPros } from "./prosBase.js";
import { useReglagesClub, useRegistreClub } from "./clubBase.js";

// COMPTEURS DU MENU (15 nov. 2026, demande de Rebecca) : a cote de chaque rubrique, le nombre de choses a traiter,
// pour savoir ou aller voir sans ouvrir chaque onglet.
// - Demandes et missions : demandes en attente (Rebecca : toutes ; un coequipier : ses services) ;
// - Ramassage scolaire : demandes du site encore en cours (devis modifiables) ;
// - Commandes Epoxy : commandes en attente ; Equipe : demandes d'acces ; Clients : recharges de credit a confirmer.
function useCompte(actif, fabrique, filtre = () => true) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!actif) {
      setN(0);
      return undefined;
    }
    return onSnapshot(fabrique(), (s) => setN(s.docs.filter((d) => filtre(d.data())).length), () => setN(0));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actif]);
  return n;
}

export function useCompteurs(role, fiche = null, moiId = "") {
  const admin = role === "admin";
  const equipe = role === "admin" || role === "equipe";
  const demandes = useCompte(equipe, () => refDemandes(), (d) => d.statut === "en attente");
  const ramassage = useCompte(admin, () => query(collection(db, "trajetsPartages"), where("statut", "==", "en cours")));
  const epoxy = useCompte(admin, () => query(collection(db, "commandes"), where("statut", "==", "en attente")));
  const acces = useCompte(admin, () => query(collection(db, "demandesEquipe"), where("statut", "==", "en_attente")));
  const recharges = useCompte(admin, () => query(collection(db, "recharges"), where("statut", "==", "en attente")));
  // 17 nov. 2026 : nouvelles demandes de devis Digital et nouvelles candidatures de partenaires
  const digital = useCompte(admin, () => query(collection(db, "projetsDigital"), where("statut", "==", "nouvelle")));
  const candidats = useCompte(admin, () => query(collection(db, "candidaturesPartenaires"), where("statut", "in", ["nouvelle", "soumis"])));
  const aActiver = useCompte(admin, () => query(collection(db, "coursiers"), where("statut", "==", "a_activer"))); // 18 nov. 2026
  const restosSignes = useCompte(admin, () => query(collection(db, "contratsRestos"), where("statut", "==", "signe"))); // 19 nov. 2026 : restaurants à activer
  const assistance = useCompte(admin, () => collection(db, "assistance"), aTraiterAssistance); // 19 nov. 2026
  const avenants = useCompte(admin, () => query(collection(db, "avenantsResto"), where("statut", "==", "demandee"))); // 20 nov. 2026 : changements de formule demandés par un restaurant
  const menus = useCompte(admin, () => query(collection(db, "menusRestos"), where("statut", "==", "a_valider"))); // 26 nov. 2026 : menus proposés par un restaurant (règles v38)
  // 27 nov. 2026 (Rebecca : une inscription à l'annuaire n'apparaissait nulle part) : inscriptions des pros à vérifier
  const pros = useCompte(admin, () => collection(db, "prosCandidatures"));
  // 27 nov. 2026 : cartes cadeaux annoncées payées par l'acheteur, à confirmer
  const cartesAConfirmer = useCompte(admin, () => query(collection(db, "cartesCadeaux"), where("statut", "==", "a_payer")), (c) => !!c.annonceLe);
  // 4 déc. 2026 (point 9 bis) : relances et rendez-vous de prospection du jour, incidents coursiers ouverts, récompenses du Club prêtes
  const droitProsp = admin || (role === "equipe" && fiche && lireCommercial(fiche.commercial).prospection);
  const [prospection, setProspection] = useState(0);
  useEffect(() => {
    if (!droitProsp) { setProspection(0); return undefined; }
    return onSnapshot(collection(db, "prospects"), (s) => setProspection(compteProspection(s.docs.map((x) => ({ id: x.id, json: x.data().json })), new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" }), admin ? "" : moiId)), () => setProspection(0));
  }, [droitProsp, admin, moiId]);
  const [incidents, setIncidents] = useState(0);
  useEffect(() => (admin ? onSnapshot(doc(db, "admin", "coursiersIncidents"), (s) => setIncidents(incidentsOuverts(s.exists() ? s.data().json : "")), () => setIncidents(0)) : undefined), [admin]);
  const dossiersPros = useDossiersPros(admin);
  const reglagesClub = useReglagesClub();
  const registreClub = useRegistreClub(admin);
  let club = 0;
  try {
    if (admin && dossiersPros && reglagesClub && registreClub) club = analyserClub(dossiersPros, reglagesClub, registreClub, new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" })).recompenses.filter((r) => r.statut === "en_attente" && r.pret).length;
  } catch { club = 0; }
  const partenaires = (incidents || 0) + (candidats || 0) + (aActiver || 0) + (restosSignes || 0) + (avenants || 0) + (menus || 0);
  // 17 nov. 2026 : rappels, avis, relances et recus a faire (onglet Aujourd'hui du Tableau de bord)
  const [aFaire, setAFaire] = useState(0);
  useEffect(() => {
    if (!admin) return undefined;
    return onSnapshot(refDemandes(), (s) => {
      const jour = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });
      const toutes = s.docs.map((x) => ({ id: x.id, ...x.data() }));
      const ids = new Set([...rappelsDemain(toutes, jour), ...avisADemander(toutes, jour), ...recusAFaire(toutes), ...relancesClientes(toutes, jour), ...rappelsRdvDemain(toutes, jour)].map((d) => d.id));
      setAFaire(ids.size);
    }, () => setAFaire(0));
  }, [admin]);
  // 17 nov. 2026, 16h31 : paiements annonces par les clientes, a confirmer
  const [declares, setDeclares] = useState(0);
  useEffect(() => {
    if (!admin) return undefined;
    return onSnapshot(query(collection(db, "paiementsDeclares"), where("statut", "==", "a confirmer")), (s) => setDeclares(new Set(s.docs.map((x) => { const p = x.data(); return `${p.resId}|${p.montant}|${p.sorte}`; })).size), () => setDeclares(0));
  }, [admin]);
  return { tableau: aFaire + declares, demandes, ramassage, "commandes-epoxy": epoxy, equipe: acces, clients: (recharges || 0) + (cartesAConfirmer || 0), pros: (pros || 0) + club, prospection, "projets-digital": digital, partenaires, assistance };
}
