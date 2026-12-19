/* Comptes élèves (Firebase) : connexion par lien e-mail, Google ou Microsoft (Outlook de l'école).
   Sans configuration dans js/firebase-config.js, le site fonctionne en « mode local » (progression sur l'appareil).
   Données stockées : users/{uid} = { email, prefs } et users/{uid}/progress/{clé matière} = { p: JSON, u }. */
const cfg = window.FIREBASE_CONFIG;
const V = "10.12.2";
const emit = () => document.dispatchEvent(new Event("cloud-change"));
window.Cloud = { enabled: false, user: null, queue() {}, savePrefs() {} };

if (cfg && cfg.apiKey) {
  const [{ initializeApp }, A, F] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`)
  ]);
  const app = initializeApp(cfg);
  const auth = A.getAuth(app); auth.languageCode = "fr";
  const db = F.getFirestore(app);
  const timers = {};
  const progDoc = (uid, s) => F.doc(db, "users", uid, "progress", SUBJECTS[s].sk);

  async function popup(provider) {
    try { await A.signInWithPopup(auth, provider); }
    catch (e) {
      if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") return A.signInWithRedirect(auth, provider);
      throw e;
    }
  }
  function push(s, P) {
    const u = Cloud.user; if (!u) return;
    return F.setDoc(progDoc(u.uid, s), { p: JSON.stringify(P), u: F.serverTimestamp() }).catch(e => console.warn("sync", e));
  }
  function flush() { for (const s in timers) { clearTimeout(timers[s].t); push(s, timers[s].P); delete timers[s]; } }

  Object.assign(window.Cloud, {
    enabled: true,
    signInGoogle: () => popup(new A.GoogleAuthProvider()),
    signInMicrosoft: () => { const p = new A.OAuthProvider("microsoft.com"); p.setCustomParameters({ prompt: "select_account" }); return popup(p); },
    async sendLink(email) {
      await A.sendSignInLinkToEmail(auth, email, { url: location.origin + location.pathname, handleCodeInApp: true });
      try { localStorage.setItem("emailForSignIn", email); } catch (e) {}
    },
    signOut: () => { flush(); return A.signOut(auth); },
    queue(s, P) { if (timers[s]) clearTimeout(timers[s].t); timers[s] = { P, t: setTimeout(() => { push(s, P); delete timers[s]; }, 1500) }; },
    savePrefs(p) { const u = Cloud.user; if (u) F.setDoc(F.doc(db, "users", u.uid), { prefs: p, email: u.email || null, u: F.serverTimestamp() }, { merge: true }).catch(e => console.warn(e)); },
    async deleteData() {
      const u = Cloud.user; if (!u) return;
      await Promise.all(Object.keys(SUBJECTS).map(s => F.deleteDoc(progDoc(u.uid, s))));
      await F.deleteDoc(F.doc(db, "users", u.uid));
    }
  });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flush(); });

  /* retour depuis le lien reçu par e-mail */
  if (A.isSignInWithEmailLink(auth, location.href)) {
    let email = null; try { email = localStorage.getItem("emailForSignIn"); } catch (e) {}
    if (!email) email = prompt("Confirme ton adresse e-mail pour terminer la connexion :");
    if (email) {
      try { await A.signInWithEmailLink(auth, email, location.href); try { localStorage.removeItem("emailForSignIn"); } catch (e) {} }
      catch (e) { alert("Ce lien de connexion a expiré ou a déjà servi. Demande-en un nouveau."); }
    }
    history.replaceState(null, "", location.pathname + location.hash);
  }

  A.onAuthStateChanged(auth, async u => {
    Cloud.user = u;
    if (u) {
      /* on fusionne la progression de l'appareil et celle du compte, puis on renvoie le résultat */
      await Promise.all(Object.keys(SUBJECTS).map(async s => {
        try {
          const snap = await F.getDoc(progDoc(u.uid, s));
          const local = Store.get(s); const hadLocal = Object.keys(local.it).length > 0;
          if (snap.exists()) Store.mergeRemote(s, JSON.parse(snap.data().p));
          if (hadLocal) push(s, Store.get(s));
        } catch (e) { console.warn("lecture", s, e); }
      }));
      try {
        const us = await F.getDoc(F.doc(db, "users", u.uid));
        const rp = us.exists() && us.data().prefs;
        if (rp && (rp.u || 0) >= (Store.prefs().u || 0)) Store.setPrefs(rp, true); else Cloud.savePrefs(Store.prefs());
      } catch (e) { console.warn(e); }
    }
    emit();
  });
}
emit();
