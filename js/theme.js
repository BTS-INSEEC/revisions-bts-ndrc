/* Mode jour / nuit. Se charge avant l'affichage pour éviter un flash de la mauvaise couleur.
   Sans choix de l'élève, on suit le réglage de son téléphone ou ordinateur ; son choix est retenu sur l'appareil. */
(() => {
  const KEY = "theme", H = document.documentElement, sys = matchMedia("(prefers-color-scheme:dark)");
  const choix = () => { try { const t = localStorage.getItem(KEY); return t === "jour" || t === "nuit" ? t : null; } catch (e) { return null; } };
  let force = choix();
  function appliquer() {
    const nuit = force ? force === "nuit" : sys.matches;
    H.dataset.theme = nuit ? "nuit" : "jour";
    const b = document.getElementById("theme"); if (!b) return;
    b.setAttribute("aria-checked", nuit); b.title = nuit ? "Passer en mode jour" : "Passer en mode nuit";
  }
  appliquer();
  sys.addEventListener("change", appliquer);
  addEventListener("storage", e => { if (e.key === KEY) { force = choix(); appliquer(); } });
  document.addEventListener("DOMContentLoaded", () => {
    appliquer();
    document.getElementById("theme").onclick = () => {
      force = H.dataset.theme === "nuit" ? "jour" : "nuit";
      try { localStorage.setItem(KEY, force); } catch (e) {}
      appliquer();
    };
  });
})();
