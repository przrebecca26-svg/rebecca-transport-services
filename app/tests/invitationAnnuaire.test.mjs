// 7 déc. 2026 : invitation WhatsApp dans l'annuaire, depuis la fiche du répertoire
import { section, test, egal, vrai } from "./outils.mjs";
import { messageInvitationAnnuaire, prenomDe, LIEN_INSCRIPTION_PRO } from "../src/pricing/pros.js";
section("Invitation dans l'annuaire");
test("message repris de celui envoyé à Caroline, prix de la grille", () => {
  const t = messageInvitationAnnuaire({ nom: "Shirel Abbou", vitrine: { creation: 490, mois: 59 } });
  egal(prenomDe("Shirel Abbou"), "Shirel");
  vrai(t.startsWith("Coucou Shirel ❤️"));
  vrai(t.includes(LIEN_INSCRIPTION_PRO) && LIEN_INSCRIPTION_PRO.endsWith("#/pro?s=whatsapp"));
  vrai(t.includes("la création est à 490 ₪, puis 59 ₪ par mois"));
  vrai(t.includes("« Référencement »") && t.includes("gratuit"));
  vrai(t.includes("différent du compte client"));
});
test("prix modifiés dans les réglages, sans nom, sans grille", () => {
  const t = messageInvitationAnnuaire({ nom: "", vitrine: { creation: 550, mois: 69 } });
  vrai(t.startsWith("Coucou ❤️") && t.includes("550 ₪, puis 69 ₪"));
  const s = messageInvitationAnnuaire({ nom: "A" });
  vrai(!s.includes("undefined") && !s.includes("NaN") && !s.includes("₪"));
});
