/* Comptes élèves (Firebase) : lien reçu par e-mail, Google, et Microsoft si activé (voir firebase-config.js).
   Sans configuration dans js/firebase-config.js, le site fonctionne en « mode local » (progression sur l'appareil).
   Données stockées : users/{uid} = { email, prefs } et users/{uid}/progress/{clé matière} = { p: JSON, u }. */
const cfg = window.FIREBASE_CONFIG;
const V = "10.12.2";
const emit = () => document.dispatchEvent(new Event("cloud-change"));
window.Cloud = { enabled: false, user: null, queue() {}, savePrefs() {} };

async function demarrer() {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`)
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app); auth.languageCode = "fr";
  const db = F.getFirestore(app);
  const timers = {};
  let sortie = false; // déconnexion ou suppression en cours : on attend la fin avant de changer de page
  const progDoc = (uid, s) => F.doc(db, "users", uid, "progress", SUBJECTS[s].sk);

  /* signale à l'écran une sauvegarde en ligne qui échoue, ou qui remarche */
  function etat(ko) { if (!!Cloud.syncKO !== ko) { Cloud.syncKO = ko; document.dispatchEvent(new Event("cloud-etat")); } }
  /* renvoie true si l'enregistrement en ligne a réussi */
  function push(s, P) {
    const u = Cloud.user; if (!u) return Promise.resolve(false);
    return F.setDoc(progDoc(u.uid, s), { p: JSON.stringify(P), u: F.serverTimestamp() }).then(() => { etat(false); return true; }, e => { console.warn("sync", e); etat(true); return false; });
  }
  function flush() {
    const L = Object.keys(timers).map(s => { clearTimeout(timers[s].t); const r = push(s, timers[s].P); delete timers[s]; return r; });
    return Promise.all(L);
  }
  const attendre = (p, ms) => Promise.race([p, new Promise(ok => setTimeout(() => ok(null), ms))]);

  Object.assign(window.Cloud, {
    enabled: true,
    signInGoogle: () => A.signInWithPopup(auth, new A.GoogleAuthProvider()),
    signInMicrosoft: () => { const p = new A.OAuthProvider("microsoft.com"); p.setCustomParameters({ prompt: "select_account" }); return A.signInWithPopup(auth, p); },
    sendLink: (email, url) => A.sendSignInLinkToEmail(auth, email, { url, handleCodeInApp: true }),
    isLink: () => A.isSignInWithEmailLink(auth, location.href),
    finishLink: email => A.signInWithEmailLink(auth, email, location.href),
    async signOut() {
      sortie = true;
      /* tout est bien en ligne → on efface la copie de cet appareil (ordinateur partagé) ; sinon on la garde pour la prochaine connexion */
      const r = await attendre(flush(), 5000);
      if (r && r.every(Boolean)) Store.effacerLocal();
      await A.signOut(auth);
      Acces.retenir(null); Acces.versConnexion();
    },
    queue(s, P) { if (timers[s]) clearTimeout(timers[s].t); timers[s] = { P, t: setTimeout(() => { delete timers[s]; push(s, P); }, 1500) }; },
    savePrefs(p) { const u = Cloud.user; if (u) F.setDoc(F.doc(db, "users", u.uid), { prefs: p, email: u.email || null, u: F.serverTimestamp() }, { merge: true }).catch(e => console.warn(e)); },
    /* supprime les données puis le compte lui-même */
    async deleteAccount() {
      const u = Cloud.user; if (!u) return;
      for (const s in timers) { clearTimeout(timers[s].t); delete timers[s]; }
      await Promise.all(Object.keys(SUBJECTS).map(s => F.deleteDoc(progDoc(u.uid, s))));
      await F.deleteDoc(F.doc(db, "users", u.uid));
      Store.effacerLocal(); sortie = true;
      let complet = true;
      try { await A.deleteUser(u); } catch (e) { complet = false; await A.signOut(auth); }
      Acces.retenir(null);
      return complet;
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });

  A.onAuthStateChanged(auth, async u => {
    if (sortie) return;
    if (!u) { Cloud.user = null; Acces.retenir(null); if (!Acces.surConnexion) return Acces.versConnexion(); return emit(); }
    Acces.retenir(u.uid);
    if (Acces.surConnexion) return Acces.versSite();
    /* un autre compte s'est connecté entre-temps : on recharge pour lire SES données */
    if (Acces.stockage && Acces.uid !== u.uid) return location.reload();
    Cloud.user = u;
    /* on fusionne la progression de ce compte sur l'appareil et en ligne, puis on renvoie ce qui a changé */
    await Promise.all(Object.keys(SUBJECTS).map(async s => {
      try {
        const snap = await F.getDoc(progDoc(u.uid, s));
        const avant = snap.exists() ? snap.data().p : null;
        if (avant) Store.mergeRemote(s, JSON.parse(avant));
        const P = Store.get(s);
        if (Object.keys(P.it).length && JSON.stringify(P) !== avant) push(s, P);
      } catch (e) { console.warn("lecture", s, e); etat(true); }
    }));
    try {
      const us = await F.getDoc(F.doc(db, "users", u.uid));
      const rp = us.exists() && us.data().prefs;
      if (rp && (rp.u || 0) >= (Store.prefs().u || 0)) Store.setPrefs(rp, true); else Cloud.savePrefs(Store.prefs());
    } catch (e) { console.warn(e); }
    emit();
  });
}
if (cfg && cfg.apiKey) {
  try { await demarrer(); } catch (e) { console.warn("comptes", e); window.Cloud.erreur = true; }
}
emit();
