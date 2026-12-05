import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "./firebase.js";
import { refDemandes, trierDemandes } from "./accesDemandes.js";
import { indicateurs, tuiles } from "./pricing/tableauBord.js";
import { PERIODES_TB, periodeTB } from "./PeriodeTB.jsx";
import PeriodeTB from "./PeriodeTB.jsx";
import TuileActivite from "./components/TuileActivite.jsx";
import ChiffresDetail from "./components/ChiffresDetail.jsx";
import Aujourdhui from "./Aujourdhui.jsx";
import CoursesGroupees from "./components/CoursesGroupees.jsx";
import { attribueA } from "./pricing/equipe.js";
import { chiffresDuMembre, tuileVisible } from "./pricing/espaceEquipe.js";
import { useDossiersPros } from "./prosBase.js";
import { echeancesARegler, paiementsProsPeriode, tuileAvecPros } from "./pricing/encaissementsPros.js";
const dateIsrael = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" });

// Tableau de bord general (D2a, 9 nov. 2026) : 4 indicateurs G3 sur la periode choisie, les 8 activites,
// puis l'ecran « Aujourd'hui » (missions du jour, a venir, alertes). Lecture seule.
// J2 (9 nov. 2026) : un coequipier (membre) voit SES chiffres et seulement ses activites, jamais ceux de Rebecca.

const shekels = (n) => Math.round(n).toLocaleString("fr-FR") + " ₪";

export default function TableauDeBord({ aller, membre = null }) {
  const [demandes, setDemandes] = useState(null);
  const [mouvements, setMouvements] = useState([]);
  const [erreur, setErreur] = useState("");
  const [type, setType] = useState("jour");
  // 12 nov. 2026 : tuile « Wolt » dans Mes activites (revenus Wolt et autres de la personne connectee)
  const [autres, setAutres] = useState([]);
  useEffect(
    () =>
      onSnapshot(
        membre ? query(collection(db, "autresRevenus"), where("operateur", "==", membre.id)) : collection(db, "autresRevenus"),
        (s) => setAutres(s.docs.map((x) => x.data()).filter((x) => (membre ? true : !x.operateur))),
        () => setAutres([])
      ),
    [membre]
  );

  useEffect(() => {
    const echec = () => setErreur("Impossible de charger les chiffres. Vérifiez la connexion.");
    const a = onSnapshot(refDemandes(), (s) => setDemandes(s.docs.map((x) => ({ id: x.id, ...x.data() }))), echec);
    const b = onSnapshot(collection(db, "mouvements"), (s) => setMouvements(s.docs.map((x) => ({ id: x.id, ...x.data() }))), echec);
    return () => {
      a();
      b();
    };
  }, []);

  const periode = periodeTB(type);
  // 4 déc. 2026, 16 h 59 : paiements des pros (création du site + abonnement), notés dans leur dossier = chiffre Digital (Rebecca seule)
  const dossiersPros = useDossiersPros(!membre);
  const pros = useMemo(() => (membre ? [] : paiementsProsPeriode(dossiersPros || [], periode)), [membre, dossiersPros, type]); // eslint-disable-line react-hooks/exhaustive-deps
  const prosARegler = useMemo(() => (membre ? [] : echeancesARegler(dossiersPros || [], periode, dateIsrael())), [membre, dossiersPros, type]); // eslint-disable-line react-hooks/exhaustive-deps
  const vue = useMemo(() => (membre ? chiffresDuMembre({ uid: membre.id, fiche: membre, demandes: demandes || [], mouvements }) : null), [membre, demandes, mouvements]);
  const chiffres = useMemo(() => {
    if (!demandes) return null;
    if (!vue) return indicateurs({ demandes, mouvements, periode });
    return { ...indicateurs({ demandes: vue.siennes, mouvements: vue.mouvements, periode }), demandesRecues: indicateurs({ demandes: vue.visibles, periode }).demandesRecues };
  }, [demandes, mouvements, type, vue]); // eslint-disable-line react-hooks/exhaustive-deps
  const listeTuiles = useMemo(() => {
    const t = tuiles({ demandes: vue ? vue.siennes : demandes || [], mouvements: vue ? vue.mouvements : mouvements, periode });
    const liste = membre ? t.filter((x) => tuileVisible(membre, x.id)) : t;
    const dansPeriode = autres.filter((x) => x.debut && x.debut >= periode.debut && x.debut <= periode.fin);
    const revenu = dansPeriode.reduce((s, x) => s + (Number(x.revenu) || 0), 0);
    const livraisons = dansPeriode.reduce((s, x) => s + (Number(x.livraisons) || 0), 0);
    const wolt = { id: "wolt", titre: "Wolt", etat: "active", icone: "livraison", texte: `${Math.round(revenu).toLocaleString("fr-FR")} ₪ · ${livraisons} livraison${livraisons > 1 ? "s" : ""}` };
    return [...liste.map((x) => tuileAvecPros(x, pros)), wolt];
  }, [demandes, mouvements, type, vue, autres, pros]); // eslint-disable-line react-hooks/exhaustive-deps

  const val = (x, argent) => (chiffres ? (argent ? shekels(x) : String(x)) : "…");

  return (
    <div className="tdb">
      <div className="tdb-tete">
        <h1>Bonjour {membre ? String(membre.nom || "").split(" ")[0] : "Rebecca"}</h1>
        <p className="tdb-sous">{membre ? "Tes courses et tes encaissements" : "Vue générale de Rebecca Services"}</p>
      </div>
      {/* 19 nov. 2026 : courses groupées tout en haut dès qu'une course est partie (test C3) */}
      {demandes && <CoursesGroupees demandes={membre ? demandes.filter((d) => attribueA(d) === membre.id || (d.statut === "en attente" && !d.attribueA)) : demandes} jour={new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jerusalem" })} ouvrir={(id) => aller("demandes", id)} />}
      <PeriodeTB type={type} changer={setType} />
      {erreur && <p className="tdb-erreur" role="alert">{erreur}</p>}
      <ChiffresDetail
        chiffres={chiffres}
        demandes={(vue ? vue.siennes : demandes) || []}
        recues={vue ? vue.visibles : null}
        mouvements={vue ? vue.mouvements : mouvements}
        periode={periode}
        aller={aller}
        peutSupprimer={!membre}
        general
        wolt={autres.filter((x) => x.debut && x.debut >= periode.debut && x.debut <= periode.fin)}
        pros={pros}
        prosARegler={prosARegler}
      />
      <p className="tdb-note">{PERIODES_TB.find((p) => p.id === type).titre} · chaque domaine au prix de base ; suppléments, ajouts / déductions et pourboires à part ; Total et Total encaissé comprennent Wolt, les pourboires et les paiements des pros (Digital) · {membre ? "tes courses" : "Rebecca Services et Wolt"} · touche un chiffre pour voir le détail</p>

      <div className="tdb-titre-ligne">
        <h2>Mes activités</h2>
        <button className="tdb-lien" onClick={() => aller("activites")}>Tout voir</button>
      </div>
      <div className="tdb-tuiles">
        {listeTuiles.map((t) => (
          <TuileActivite key={t.id} activite={t} ouvrir={() => (t.id === "wolt" ? aller(membre ? "mesfinances" : "finances") : aller("activites", t.id))} />
        ))}
      </div>

      <Aujourdhui aller={aller} />
    </div>
  );
}
