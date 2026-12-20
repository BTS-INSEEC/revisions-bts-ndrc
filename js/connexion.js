/* Page de connexion, sans mot de passe : Google, ou un lien reçu par e-mail. */
(() => {
  const $ = s => document.querySelector(s);
  const C = Object.assign({ email: true, google: true, microsoft: false }, window.CONNEXIONS);
  const KEY = "email-connexion"; // adresse qui a demandé le lien, pour ne pas la redemander au retour
  let retour = false; // true quand on arrive depuis le lien reçu par e-mail
  const MSG = {
    "auth/popup-closed-by-user": "Fenêtre fermée avant la fin. Réessaie.",
    "auth/cancelled-popup-request": "Fenêtre fermée avant la fin. Réessaie.",
    "auth/popup-blocked": "Ton navigateur a bloqué la fenêtre de connexion : autorise-la, ou utilise ton e-mail.",
    "auth/operation-not-supported-in-this-environment": "Ouvre le site dans Safari ou Chrome (pas depuis WhatsApp ou Instagram).",
    "auth/account-exists-with-different-credential": "Cette adresse est déjà liée à une autre façon de se connecter : utilise celle-là.",
    "auth/unauthorized-domain": "Ce site n'est pas encore autorisé dans Firebase.",
    "auth/unauthorized-continue-uri": "Ce site n'est pas encore autorisé dans Firebase.",
    "auth/admin-restricted-operation": "Cette connexion est bloquée. Utilise une autre méthode.",
    "auth/operation-not-allowed": "La connexion par e-mail n'est pas encore activée. Utilise Google.",
    "auth/quota-exceeded": "Trop de liens ont été envoyés aujourd'hui. Utilise Google, ou réessaie demain.",
    "auth/invalid-email": retourMail,
    "auth/invalid-action-code": "Ce lien a expiré ou a déjà servi. Demandes-en un nouveau.",
    "auth/expired-action-code": "Ce lien a expiré. Demandes-en un nouveau.",
    "auth/too-many-requests": "Trop d'essais. Attends quelques minutes.",
    "auth/network-request-failed": "Pas de connexion internet."
  };
  function retourMail() { return retour ? "Ce n'est pas l'adresse qui a reçu le lien. Vérifie-la." : "Cette adresse e-mail n'est pas valide."; }
  const dire = (t, ok) => { const m = $("#msg"); m.textContent = t; m.className = "cmsg" + (t ? ok ? " ok" : " ko" : ""); };
  const occupe = o => document.querySelectorAll("#boite button").forEach(b => b.disabled = o);
  const err = e => { occupe(false); const m = MSG[e.code]; dire((typeof m === "function" ? m() : m) || "Connexion impossible (" + (e.code || e.message) + ")."); };
  const memo = v => { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {} };
  const lire = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };

  function afficher() {
    $("#gg").hidden = retour || !C.google; $("#ms").hidden = retour || !C.microsoft; $("#form").hidden = !C.email;
    $("#ou").hidden = retour || !(C.email && (C.google || C.microsoft));
    $("#titre").textContent = retour ? "Confirme ton adresse" : "Connexion";
    $("#aide").textContent = retour ? "Écris l'adresse qui a reçu le lien, pour terminer la connexion." : "Tu reçois un lien par e-mail : clique dessus et tu es connecté·e, sans mot de passe.";
    $("#ok").textContent = retour ? "Me connecter" : "Recevoir mon lien";
  }
  function terminer(em) {
    occupe(true); dire("Connexion en cours…", true);
    Cloud.finishLink(em).then(() => memo(null), e => {
      /* lien périmé : on revient au formulaire pour en demander un autre */
      if (/action-code/.test(e.code || "")) { retour = false; memo(null); afficher(); }
      err(e);
    });
  }
  $("#gg").onclick = () => { dire(""); Cloud.signInGoogle().catch(err); };
  $("#ms").onclick = () => { dire(""); Cloud.signInMicrosoft().catch(err); };
  $("#form").onsubmit = ev => {
    ev.preventDefault(); const em = $("#em").value.trim();
    if (retour) return terminer(em);
    dire(""); occupe(true);
    const p = new URLSearchParams(location.search).get("page");
    Cloud.sendLink(em, location.origin + location.pathname + (p ? "?page=" + encodeURIComponent(p) : "")).then(() => {
      memo(em); occupe(false); $("#ok").textContent = "Renvoyer un lien";
      dire("📬 Lien envoyé à " + em + ". Ouvre-le sur cet appareil, et regarde aussi dans les spams.", true);
    }, err);
  };
  afficher(); occupe(true);
  document.addEventListener("cloud-change", () => {
    if (!Cloud.enabled) {
      $("#attente").innerHTML = Cloud.erreur
        ? "La connexion ne se charge pas. Vérifie ton internet, puis recharge la page."
        : 'Les comptes élèves ne sont pas encore activés. <a class="link" href="./">Aller aux révisions</a>';
      return;
    }
    $("#boite").hidden = false; $("#attente").hidden = true; occupe(false);
    if (!retour && Cloud.isLink()) { retour = true; afficher(); const em = lire(); if (em) terminer(em); }
  });
})();
