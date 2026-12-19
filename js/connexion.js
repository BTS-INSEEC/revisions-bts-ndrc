/* Page de connexion : se connecter, créer un compte, mot de passe oublié. */
(() => {
  const $ = s => document.querySelector(s);
  const C = Object.assign({ email: true, google: true, microsoft: false }, window.CONNEXIONS);
  let creation = false;
  const MSG = {
    "auth/popup-closed-by-user": "Fenêtre fermée avant la fin. Réessaie.",
    "auth/cancelled-popup-request": "Fenêtre fermée avant la fin. Réessaie.",
    "auth/popup-blocked": "Ton navigateur a bloqué la fenêtre de connexion : autorise-la, ou utilise ton e-mail.",
    "auth/operation-not-supported-in-this-environment": "Ouvre le site dans Safari ou Chrome (pas depuis WhatsApp ou Instagram).",
    "auth/account-exists-with-different-credential": "Cette adresse est déjà liée à une autre façon de se connecter : utilise celle-là.",
    "auth/unauthorized-domain": "Ce site n'est pas encore autorisé dans Firebase.",
    "auth/admin-restricted-operation": "Cette connexion est bloquée. Utilise une autre méthode.",
    "auth/operation-not-allowed": "Cette méthode de connexion n'est pas activée dans Firebase.",
    "auth/invalid-credential": "E-mail ou mot de passe incorrect.",
    "auth/wrong-password": "E-mail ou mot de passe incorrect.",
    "auth/user-not-found": "E-mail ou mot de passe incorrect.",
    "auth/invalid-email": "Cette adresse e-mail n'est pas valide.",
    "auth/email-already-in-use": "Un compte existe déjà avec cette adresse : connecte-toi.",
    "auth/weak-password": "Choisis un mot de passe d'au moins 8 caractères.",
    "auth/too-many-requests": "Trop d'essais. Attends quelques minutes.",
    "auth/network-request-failed": "Pas de connexion internet."
  };
  const dire = (t, ok) => { const m = $("#msg"); m.textContent = t; m.className = "cmsg" + (t ? ok ? " ok" : " ko" : ""); };
  const err = e => { occupe(false); dire(MSG[e.code] || "Connexion impossible (" + (e.code || e.message) + ")."); };
  const occupe = o => document.querySelectorAll("#boite button").forEach(b => b.disabled = o);

  function mode(c) {
    creation = c; dire("");
    $("#titre").textContent = c ? "Créer mon compte" : "Connexion";
    $("#ok").textContent = c ? "Créer mon compte" : "Se connecter";
    $("#bascule").textContent = c ? "J'ai déjà un compte" : "Créer un compte";
    $("#oubli").hidden = c; $("#aide").hidden = !c;
    $("#mdp").autocomplete = c ? "new-password" : "current-password";
  }
  $("#gg").hidden = !C.google; $("#ms").hidden = !C.microsoft; $("#form").hidden = !C.email; $("#bascule").hidden = !C.email;
  $("#ou").hidden = !(C.email && (C.google || C.microsoft));
  $("#bascule").onclick = () => mode(!creation);
  $("#gg").onclick = () => { dire(""); Cloud.signInGoogle().catch(err); };
  $("#ms").onclick = () => { dire(""); Cloud.signInMicrosoft().catch(err); };
  $("#form").onsubmit = ev => {
    ev.preventDefault(); const em = $("#em").value.trim(), m = $("#mdp").value;
    if (creation && m.length < 8) return dire(MSG["auth/weak-password"]);
    dire(""); occupe(true);
    (creation ? Cloud.signUp(em, m) : Cloud.signIn(em, m)).catch(err);
  };
  $("#oubli").onclick = () => {
    const em = $("#em").value.trim(); if (!em) { dire("Écris d'abord ton adresse e-mail."); return $("#em").focus(); }
    const fait = () => dire("Si un compte existe pour " + em + ", tu vas recevoir un e-mail pour changer ton mot de passe (regarde aussi les spams).", true);
    Cloud.resetPassword(em).then(fait, e => e.code === "auth/user-not-found" ? fait() : err(e));
  };
  mode(false); occupe(true);
  document.addEventListener("cloud-change", () => {
    if (Cloud.enabled) { $("#boite").hidden = false; $("#attente").hidden = true; occupe(false); return; }
    $("#attente").innerHTML = Cloud.erreur
      ? "La connexion ne se charge pas. Vérifie ton internet, puis recharge la page."
      : 'Les comptes élèves ne sont pas encore activés. <a class="link" href="./">Aller aux révisions</a>';
  });
})();
