// MES QR CODES (4 déc. 2026, point 15) : un QR code pour chaque page publique de Rebecca Services, à télécharger
// (affiches, cartes de visite, voiture). Les QR des vitrines des pros restent dans Pages des pros.
import { useEffect, useState } from "react";
import QRCode from "qrcode";

const SITE = "https://rebeccaservices.com";
export const PAGES_QR = [
  { id: "site", l: "Site (accueil)", lien: `${SITE}/` },
  { id: "avis", l: "Laisser un avis", lien: `${SITE}/#/avis` },
  { id: "annuaire", l: "Annuaire des professionnels", lien: `${SITE}/#/pros` },
  { id: "pro", l: "Vous êtes professionnel ? (inscription)", lien: `${SITE}/#/pro` },
  { id: "restaurant", l: "Devenir restaurant partenaire", lien: `${SITE}/#/restaurant-partenaire` },
  { id: "restaurants", l: "Nos restaurants partenaires", lien: `${SITE}/#/restaurants` },
  { id: "cadeau", l: "Offrir une carte cadeau", lien: `${SITE}/#/cadeau` },
  { id: "ramassage", l: "Ramassage scolaire", lien: `${SITE}/#/ramassage` },
  { id: "assistance", l: "Assistance", lien: `${SITE}/#/assistance` },
];

export default function QrCodesSite() {
  const [images, setImages] = useState({});
  const [ouvert, setOuvert] = useState(false);
  useEffect(() => {
    if (!ouvert) return;
    Promise.all(PAGES_QR.map((p) => QRCode.toDataURL(p.lien, { margin: 2, width: 800, errorCorrectionLevel: "M" }).then((d) => [p.id, d], () => [p.id, ""])))
      .then((l) => setImages(Object.fromEntries(l)));
  }, [ouvert]);
  return (
    <details className="tb-bloc" onToggle={(e) => setOuvert(e.currentTarget.open)} style={{ margin: "10px 0" }}>
      <summary>📱 Mes QR codes (site, avis, annuaire, restaurants…)</summary>
      <p className="tb-note">Pour tes affiches, cartes de visite ou la voiture. Chaque QR ouvre directement la bonne page.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 12 }}>
        {PAGES_QR.map((p) => (
          <div key={p.id} style={{ textAlign: "center" }}>
            {images[p.id] ? <img src={images[p.id]} alt={`QR code : ${p.l}`} style={{ width: "100%", maxWidth: 160, background: "#fff", padding: 6, borderRadius: 10 }} /> : <div style={{ height: 160 }} />}
            <p style={{ margin: "4px 0", fontSize: 14 }}>{p.l}</p>
            {images[p.id] && <a className="bouton-secondaire" href={images[p.id]} download={`qr-rebecca-services-${p.id}.png`}>Télécharger</a>}
          </div>
        ))}
      </div>
    </details>
  );
}
