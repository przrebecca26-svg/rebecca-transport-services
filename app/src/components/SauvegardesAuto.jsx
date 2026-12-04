import { useEffect, useState } from "react";
import { Timestamp, collection, doc, getDoc, getDocs, query, serverTimestamp, setDoc, where } from "firebase/firestore";
import { fichesDisparues, ficheAEcrire, lireSauvegarde } from "../pricing/sauvegarde.js";
import { auth, db } from "../firebase.js";

// SAUVEGARDES AUTOMATIQUES (18 nov. 2026) : copie complete faite par le robot chaque dimanche vers 21h,
// les 8 dernieres semaines. Un appui = le fichier complet (.json) se telecharge.
const dateFr = (d) => String(d || "").split("-").reverse().join("/");

export default function SauvegardesAuto() {
  const [liste, setListe] = useState(null);
  const [info, setInfo] = useState("");
  useEffect(() => {
    getDocs(query(collection(db, "sauvegardes"), where("partie", "==", 0)))
      .then((s) => setListe(s.docs.map((x) => x.data()).sort((a, b) => String(b.date).localeCompare(String(a.date)))))
      .catch(() => setListe([]));
  }, []);
  const telecharger = async (date) => {
    setInfo("Préparation…");
    try {
      const s = await getDocs(query(collection(db, "sauvegardes"), where("date", "==", date)));
      const json = s.docs.map((x) => x.data()).sort((a, b) => a.partie - b.partie).map((x) => x.json).join("");
      const url = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `sauvegarde-complete-${date}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setInfo("");
    } catch {
      setInfo("Téléchargement impossible (règles Firebase v26 ?).");
    }
  };
  if (!liste) return null;
  return (
    <div className="tb-bloc">
      <h3>💾 Sauvegardes automatiques</h3>
      <p className="tb-note">Chaque dimanche vers 21h, une copie complète de tes données est faite toute seule (les 8 dernières semaines sont gardées). Tu reçois une notification et un e-mail.</p>
      {liste.length === 0 && <p className="tb-note">Pas encore de sauvegarde automatique : la première sera faite dimanche soir.</p>}
      {liste.map((x) => (
        <button key={x.date} className="tb-bouton tb-clair" onClick={() => telecharger(x.date)}>
          ⬇️ {dateFr(x.date)} · {Math.round((Number(x.taille) || 0) / 1024)} Ko
        </button>
      ))}
      {info && <p className="tb-note">{info}</p>}
      <CopiesExternes />
      <Recuperer />
    </div>
  );
}

// ♻️ RÉCUPÉRER DES FICHES DISPARUES (4 déc. 2026, point 15) : à partir d'un fichier de sauvegarde, recrée SEULEMENT
// les fiches qui n'existent plus. Une fiche existante n'est jamais écrasée (vérifiée juste avant d'écrire).
function Recuperer() {
  const [etat, setEtat] = useState({ etape: "", info: "", disparues: null, date: "" });
  const lire = async (fichier) => {
    if (!fichier) return;
    setEtat({ etape: "lecture", info: "Lecture du fichier et comparaison avec la base…", disparues: null, date: "" });
    const r = lireSauvegarde(await fichier.text());
    if (r.erreur) return setEtat({ etape: "", info: r.erreur, disparues: null, date: "" });
    const existants = {};
    for (const nom of Object.keys(r.collections)) {
      try { existants[nom] = new Set((await getDocs(collection(db, nom))).docs.map((x) => x.id)); } catch { existants[nom] = null; }
    }
    const lisibles = Object.fromEntries(Object.entries(r.collections).filter(([nom]) => existants[nom]));
    const d = fichesDisparues(lisibles, existants);
    const total = Object.values(d).reduce((s, l) => s + l.length, 0);
    return setEtat({ etape: "choix", info: total ? `${total} fiche${total > 1 ? "s" : ""} de cette sauvegarde n'existe${total > 1 ? "nt" : ""} plus dans la base.` : "Rien n'a disparu : toutes les fiches de cette sauvegarde sont encore dans la base.", disparues: d, date: r.date });
  };
  const recreer = async (nom) => {
    const liste = etat.disparues[nom] || [];
    let faites = 0, refusees = 0, presentes = 0;
    for (const f of liste) {
      try {
        const ref = doc(db, nom, f.id);
        if ((await getDoc(ref)).exists()) { presentes += 1; continue; } // jamais d'écrasement
        await setDoc(ref, { ...ficheAEcrire(f, (iso) => Timestamp.fromDate(new Date(iso))), restaureLe: serverTimestamp() }); // règles v45
        faites += 1;
      } catch { refusees += 1; }
    }
    const reste = { ...etat.disparues };
    delete reste[nom];
    setEtat({ ...etat, disparues: reste, info: `${nom} : ${faites} recréée${faites > 1 ? "s" : ""}${presentes ? `, ${presentes} déjà revenue${presentes > 1 ? "s" : ""}` : ""}${refusees ? `, ${refusees} refusée${refusees > 1 ? "s" : ""} par la sécurité (à me signaler)` : ""}.` });
  };
  return (
    <details style={{ marginTop: 12 }}>
      <summary>♻️ Récupérer des fiches disparues</summary>
      <p className="tb-note">Choisis un fichier de sauvegarde (celui du dimanche ou celui du bouton « Sauvegarder »). Seules les fiches qui n'existent plus sont recréées ; rien n'est jamais écrasé.</p>
      <input type="file" accept="application/json,.json" onChange={(e) => lire(e.target.files && e.target.files[0])} />
      {etat.info && <p className="tb-note" role="status">{etat.info}</p>}
      {etat.disparues && Object.entries(etat.disparues).map(([nom, l]) => (
        <p key={nom} style={{ margin: "6px 0" }}>
          <strong>{nom}</strong> : {l.length} fiche{l.length > 1 ? "s" : ""} ({l.slice(0, 3).map((x) => x.nom || x.serviceTitre || x.id).join(", ")}{l.length > 3 ? "…" : ""}){" "}
          <button type="button" className="tb-bouton tb-clair" onClick={() => window.confirm(`Recréer ${l.length} fiche(s) dans « ${nom} » ?`) && recreer(nom)}>Recréer</button>
        </p>
      ))}
    </details>
  );
}

// 4 déc. 2026 (suggestion 2) : copies rangées HORS de Firebase (Netlify), au cas où le compte Firebase aurait un souci.
function CopiesExternes() {
  const [dates, setDates] = useState(null);
  const [info, setInfo] = useState("");
  const appel = async (q = "") => {
    const u = auth.currentUser;
    if (!u) throw new Error("Connecte-toi d'abord.");
    const r = await fetch(`/api/sauvegarde-externe${q}`, { headers: { Authorization: `Bearer ${await u.getIdToken()}` } });
    if (!r.ok) throw new Error(r.status === 403 ? "Accès refusé." : "Copie indisponible.");
    return r;
  };
  const ouvrir = async () => {
    setInfo("Chargement…");
    try { setDates((await (await appel()).json()).dates || []); setInfo(""); } catch (e) { setInfo(e.message); }
  };
  const telecharger = async (date) => {
    setInfo("Préparation…");
    try {
      const url = URL.createObjectURL(await (await appel(`?date=${date}`)).blob());
      const a = document.createElement("a"); a.href = url; a.download = `sauvegarde-hors-firebase-${date}.json`; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000); setInfo("✓ Téléchargée.");
    } catch (e) { setInfo(e.message); }
  };
  return (
    <details style={{ marginTop: 12 }} onToggle={(e) => e.currentTarget.open && dates === null && ouvrir()}>
      <summary>☁️ Copies hors Firebase</summary>
      <p className="tb-note">La même sauvegarde du dimanche, rangée aussi en dehors de Firebase (chez Netlify). À utiliser si un jour Firebase ne répond plus.</p>
      {dates && !dates.length && <p className="tb-note">Pas encore de copie : la première sera faite dimanche soir.</p>}
      {(dates || []).map((d) => <button key={d} type="button" className="tb-bouton tb-clair" onClick={() => telecharger(d)}>⬇️ {dateFr(d)}</button>)}
      {info && <p className="tb-note" role="status">{info}</p>}
    </details>
  );
}
