// 6 déc. 2026 : une seule appli pour les clientes (rebeccaservices.com) ; la même, réglée avec APPLI=admin,
// donne « Rebecca Admin » (ouvre directement l'admin) pour Rebecca et Jérémy, à installer par fichier sur Android.
const admin = process.env.APPLI === "admin";
module.exports = {
  appId: admin ? "com.rebeccaservices.admin" : "com.rebeccaservices.app",
  appName: admin ? "Rebecca Admin" : "Rebecca Services",
  webDir: "www",
  server: {
    url: admin ? "https://rebeccaservices.com/#/admin" : "https://rebeccaservices.com",
    cleartext: false,
    allowNavigation: ["rebeccaservices.com", "*.rebeccaservices.com"],
  },
  ios: { contentInset: "never", backgroundColor: "#0b0809" },
  android: { backgroundColor: "#0b0809" },
  plugins: {
    SplashScreen: { launchShowDuration: 1200, backgroundColor: "#0b0809", showSpinner: false },
    StatusBar: { style: "DARK", backgroundColor: "#0b0809", overlaysWebView: false },
  },
};
