/* Accès au site : sans compte connecté, on est envoyé sur connexion.html.
   Ce fichier se charge juste après firebase-config.js, avant l'affichage de la page.
   « session-uid » retient quel compte est connecté sur cet appareil ; cloud.js vérifie ensuite auprès de Firebase.
   Sur un ordinateur de développement (localhost), les comptes sont désactivés pour pouvoir tester le site. */
window.Acces = (() => {
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.FIREBASE_CONFIG = null;
  const KEY = "session-uid";
  const actif = !!(window.FIREBASE_CONFIG && FIREBASE_CONFIG.apiKey);
  let stockage = true, uid = null;
  try { localStorage.setItem("__a", "1"); localStorage.removeItem("__a"); uid = localStorage.getItem(KEY); } catch (e) { stockage = false; }
  if (!actif) uid = null;
  const surConnexion = /\/connexion(\.html)?$/.test(location.pathname);
  /* on ne revient que vers une page connue du site */
  const PAGES = ["rcnv", "rcd", "arc", "cejm", "ang", "cge"];
  function versConnexion() {
    if (surConnexion) return;
    document.documentElement.style.visibility = "hidden";
    const p = (location.pathname.split("/").pop() || "").replace(/\.html$/, "");
    location.replace("connexion.html" + (PAGES.includes(p) ? "?page=" + p : ""));
  }
  function versSite() {
    const p = new URLSearchParams(location.search).get("page");
    location.replace(PAGES.includes(p) ? p + ".html" : "./");
  }
  function retenir(u) { try { u ? localStorage.setItem(KEY, u) : localStorage.removeItem(KEY); } catch (e) {} }
  if (actif && stockage && !uid) versConnexion();
  return { actif, stockage, uid, surConnexion, versConnexion, versSite, retenir };
})();
