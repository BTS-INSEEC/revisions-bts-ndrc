/* Page d'accueil : compte, révisions du jour toutes matières, évaluations, matières, préférences, sauvegarde. */
(() => {
  const $ = s => document.querySelector(s);
  const esc = Engine.esc;
  const HOME = $("#home"), APP = $("#app");
  const INFO = {
    rcnv: ["Marché, 5P, gamme, Pareto, prospection, SONCAS, CAP", "E4 · oral 40 min · coef 5", "pro"],
    rcd: ["CRC, CRM, RGPD, scoring RFM, 4C, NPS", "E5 · écrit 3 h + pratique 40 min · coef 4", "pro"],
    arc: ["Distribution, référencement, marges, fiches E6", "E6 · oral 40 min · coef 3", "pro"],
    cejm: ["Marchés, contrats, parties prenantes, rôle de l'État", "E3 · écrit 4 h · coef 3", "gen"],
    ang: ["For / since, conditionnel, vente, compte rendu", "E2 · oral 30 min · coef 3", "gen"],
    cge: ["Analyse de texte, essai, le vrai du faux", "E1 · écrit 3 h · coef 3", "gen"]
  };
  const MODES = [["qcm", "🧠 QCM"], ["typed", "✍️ Réponse tapée"], ["blank", "📝 Page blanche"], ["mix", "🔀 Mélange"], ["flash", "🃏 Flashcards"], ["speed", "⚡ Vrai/faux chrono"], ["match", "🔗 Associations"], ["trou", "🔤 Mot manquant"], ["ordre", "🔢 Remets dans l'ordre"], ["calc", "🧮 Calculs guidés"], ["cas", "⚖️ Cas pratiques"], ["timed", "⏱️ Sujet chronométré"], ["exam", "🎓 Examen blanc"], ["fiches", "📖 Fiches express"]];
  let loaded = false;

  /* ---------- chargement des 6 matières (après l'affichage) ---------- */
  function loadAll() {
    return Promise.all(Object.keys(SUBJECTS).map(s => DATA[s] ? 1 : new Promise((ok, ko) => { const sc = document.createElement("script"); sc.src = "data/" + s + ".js"; sc.onload = ok; sc.onerror = ko; document.head.appendChild(sc); })))
      .then(() => { loaded = true; renderAll(); });
  }
  const subs = () => Store.prefs().subjects.filter(s => SUBJECTS[s]);

  /* ---------- matières ---------- */
  function renderSubjects() {
    ["pro", "gen"].forEach(g => {
      $("#" + g).innerHTML = Object.keys(SUBJECTS).filter(s => INFO[s][2] === g).map(s => {
        const S = SUBJECTS[s]; const m = loaded ? Store.mastery(s, "all") : null;
        const q = loaded ? Store.dailyQueue([s]) : null;
        return `<a class="sc" href="${s}.html"><div class="ic" style="background:${S.bg}">${S.e}</div><div class="t"><b>${S.n}</b><small>${INFO[s][0]}</small><span class="tagm">${INFO[s][1]}</span>${loaded ? `<i class="mbar"><s style="width:${m}%"></s></i><small class="mstat">${m} % maîtrisé${q.dueCount ? ` · <b>${q.dueCount} à revoir</b>` : ""}</small>` : ""}</div><div class="go">›</div></a>`;
      }).join("");
    });
  }

  /* ---------- révisions du jour ---------- */
  function renderDaily() {
    if (!loaded) return;
    const q = Store.dailyQueue(subs()); const n = Math.min(q.dueCount, Store.prefs().maxReview);
    $("#dailyTxt").textContent = (n ? n + " à revoir" : "Rien en retard") + (q.freshLeft ? " · " + q.freshLeft + " nouvelles" : "") + " · toutes matières";
    $("#dailyAll").disabled = false; $("#mixAll").disabled = false;
  }
  function openSession(fn) {
    HOME.hidden = true; APP.hidden = false; window.scrollTo(0, 0);
    fn(subs(), APP, () => { APP.hidden = true; APP.innerHTML = ""; HOME.hidden = false; renderAll(); });
  }
  $("#dailyAll").onclick = () => openSession(Engine.dailyAll);
  $("#mixAll").onclick = () => openSession(Engine.mixAll);

  /* ---------- évaluations ---------- */
  function renderEvals() {
    const M = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
    const day = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
    const t0 = new Date(); t0.setHours(0, 0, 0, 0);
    const up = EVALS.filter(x => day(x.e) >= t0).sort((a, b) => a.d < b.d ? -1 : 1);
    function card(x) {
      const d = day(x.d), e = day(x.e), n = Math.round((d - t0) / 864e5); const sj = SUBJECTS[x.s];
      const range = x.d !== x.e ? `du ${d.getDate()} au ${e.getDate()} ${M[e.getMonth()]} ${e.getFullYear()}` : `${["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"][d.getDay()]} ${d.getDate()} ${M[d.getMonth()]} ${d.getFullYear()}`;
      const cd = n < 0 ? "En cours" : n === 0 ? "Aujourd'hui" : n === 1 ? "Demain" : n < 60 ? `J-${n}` : `dans ${Math.round(n / 30)} mois`;
      const open = sj ? `<a class="e" href="${x.s}.html">` : `<div class="e">`;
      return open + `<div class="dt"><b>${d.getDate()}</b><small>${M[d.getMonth()]}</small></div><div class="et"><b>${esc(x.t)}</b><small>${sj ? sj.short : "Toutes matières"} · ${range}${sj ? " · réviser ›" : ""}</small></div><span class="cd ${n <= 7 ? "soon" : ""}">${cd}</span>` + (sj ? "</a>" : "</div>");
    }
    const render = all => { const L = all ? up : up.slice(0, 5); $("#ev").innerHTML = L.length ? L.map(card).join("") : '<div class="empty">Aucune évaluation à venir.</div>'; $("#more").hidden = all || up.length <= 5; };
    $("#more").onclick = () => render(true); render(false);
  }

  /* ---------- compte ---------- */
  function renderAccount() {
    const box = $("#compte"); const C = window.Cloud;
    if (!C) { box.innerHTML = `<p class="mut">Chargement du compte…</p>`; return; }
    if (!C.enabled) { box.innerHTML = `<div class="tag">Mon compte</div><p class="mut">Les comptes élèves ne sont pas encore activés. Ta progression est enregistrée sur cet appareil : pense à copier ton code de sauvegarde (en bas de page).</p>`; return; }
    if (C.user) {
      box.innerHTML = `<div class="acrow"><div><div class="tag">Mon compte</div><b>${esc(C.user.email || C.user.displayName || "Connecté·e")}</b><p class="mut small">☁️ Ta progression est synchronisée sur tous tes appareils.</p></div><button class="btn ghost sm" id="out">Se déconnecter</button></div><button class="link" id="del">Supprimer mes données</button>`;
      $("#out").onclick = () => C.signOut();
      $("#del").onclick = () => { if (confirm("Supprimer définitivement ta progression enregistrée dans ton compte ? (celle de cet appareil reste)")) C.deleteData().then(() => alert("Tes données en ligne ont été supprimées.")); };
      return;
    }
    box.innerHTML = `<div class="tag">Mon compte</div><p class="mut small">Connecte-toi pour retrouver ta progression sur ton téléphone et ton ordinateur.</p>
      <button class="btn ms" id="ms">Continuer avec Outlook / Microsoft (compte école)</button>
      <button class="btn ghost" id="gg">Continuer avec Google</button>
      <form id="lk" class="lk"><input type="email" id="em" required placeholder="ton.adresse@mail.com" autocomplete="email"><button class="btn ghost" type="submit">Recevoir un lien</button></form>
      <p class="mut small" id="am"></p>`;
    const err = e => { const m = { "auth/popup-closed-by-user": "Fenêtre fermée avant la fin.", "auth/account-exists-with-different-credential": "Cette adresse est déjà liée à une autre méthode de connexion : utilise celle-là.", "auth/unauthorized-domain": "Ce site n'est pas encore autorisé dans Firebase.", "auth/admin-restricted-operation": "Ton école bloque cette connexion : utilise le lien par e-mail." }; $("#am").textContent = m[e.code] || ("Connexion impossible (" + (e.code || e.message) + ")."); };
    $("#ms").onclick = () => C.signInMicrosoft().catch(err);
    $("#gg").onclick = () => C.signInGoogle().catch(err);
    $("#lk").onsubmit = ev => { ev.preventDefault(); const em = $("#em").value.trim(); C.sendLink(em).then(() => { $("#am").textContent = "📬 Lien envoyé à " + em + ". Ouvre-le sur cet appareil (pense aux spams)."; }).catch(err); };
  }

  /* ---------- préférences ---------- */
  function renderPrefs() {
    const p = Store.prefs();
    $("#prefbox").innerHTML = `<p class="mut small">Tes jeux préférés s'affichent en premier dans chaque matière. Les « Révisions du jour » restent le cœur du système : c'est la méthode la plus efficace selon la recherche.</p>
      <div class="tag">Mes jeux préférés</div><div class="pchips">${MODES.map(m => `<label class="pc"><input type="checkbox" data-fav="${m[0]}" ${p.fav.includes(m[0]) ? "checked" : ""}><span>${m[1]}</span></label>`).join("")}</div>
      <div class="tag">Révisions du jour</div>
      <label class="prow">Nouvelles cartes par jour <select id="np">${[5, 10, 15, 20, 30].map(n => `<option ${p.newPerDay === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="prow">Cartes à revoir maximum par jour <select id="mr">${[20, 40, 60, 100].map(n => `<option ${p.maxReview === n ? "selected" : ""}>${n}</option>`).join("")}</select></label>
      <label class="prow"><span>Me demander si je suis sûr·e avant la correction</span><input type="checkbox" id="cf" ${p.conf ? "checked" : ""}></label>
      <label class="prow"><span>Me poser des questions « pourquoi ? »</span><input type="checkbox" id="el" ${p.elab ? "checked" : ""}></label>
      <label class="prow"><span>Me faire écrire la réponse sur les notions déjà vues (plus efficace, plus exigeant)</span><input type="checkbox" id="pd" ${p.produce ? "checked" : ""}></label>
      <div class="tag">Matières dans mes révisions du jour</div><div class="pchips">${Object.keys(SUBJECTS).map(s => `<label class="pc"><input type="checkbox" data-sub="${s}" ${p.subjects.includes(s) ? "checked" : ""}><span>${SUBJECTS[s].e} ${SUBJECTS[s].short}</span></label>`).join("")}</div>`;
    const upd = () => {
      Store.setPrefs({
        fav: ["daily"].concat([...document.querySelectorAll("[data-fav]:checked")].map(x => x.dataset.fav)),
        subjects: [...document.querySelectorAll("[data-sub]:checked")].map(x => x.dataset.sub),
        newPerDay: +$("#np").value, maxReview: +$("#mr").value, conf: $("#cf").checked, elab: $("#el").checked, produce: $("#pd").checked
      });
      renderDaily(); renderSubjects();
    };
    $("#prefbox").querySelectorAll("input,select").forEach(x => x.onchange = upd);
  }

  /* ---------- sauvegarde ---------- */
  $("#exp").onclick = () => {
    const code = Store.exportCode();
    const done = () => alert("Code copié ! Colle-le sur l'autre appareil (bouton « Coller un code »).");
    (navigator.clipboard ? navigator.clipboard.writeText(code).then(done) : Promise.reject()).catch(() => prompt("Copie ce code :", code));
  };
  $("#imp").onclick = () => {
    const code = prompt("Colle ton code de sauvegarde :"); if (!code) return;
    try { const n = Store.importCode(code); alert(n ? `Progression récupérée pour ${n} matière${n > 1 ? "s" : ""} ✅` : "Ce code ne contient aucune progression."); renderAll(); }
    catch (e) { alert(e.message || "Code invalide."); }
  };

  function renderAll() { renderAccount(); renderDaily(); renderSubjects(); renderPrefs(); $("#savestate").innerHTML = Engine.saveState(); }
  document.addEventListener("cloud-change", renderAll);
  renderEvals(); renderAll(); loadAll();
  if (location.hash === "#prefs" || location.hash === "#compte") setTimeout(() => { const el = $(location.hash); if (el) el.scrollIntoView(); }, 300);
})();
