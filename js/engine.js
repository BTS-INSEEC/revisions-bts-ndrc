/* Moteur des révisions : commun aux 6 matières et à l'accueil.
   Ne contient aucune question : les questions sont dans data/<matière>.js. */
const Engine = (() => {
  const $ = s => document.querySelector(s);
  let ROOT = null;                       // conteneur de l'écran courant
  const app = () => ROOT;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const shuf = a => Store.shuffle(a);
  const norm = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^(l'|la |le |les |un |une |des |d')/, "").replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  let S = null, D = null, P = null, chap = "all", EXIT = null;
  const inCh = c => chap === "all" || c === chap;
  let timer = null; function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  const chName = (s, id) => { const d = DATA[s]; const c = d && d.CH.find(x => x.id === id); return c ? c.e + " " + c.n : ""; };
  const subjTag = it => (it.s !== S ? SUBJECTS[it.s].e + " " + SUBJECTS[it.s].short + " · " : "") + chName(it.s, it.c);
  const pr = () => Store.prefs();

  function topBar(title, extra = "") { return `<div class="top"><button class="back" id="back" aria-label="Retour">←</button><div class="tt">${title}</div><div class="tx">${extra}</div></div>`; }
  function bindBack(fn) { $("#back").onclick = () => { stopTimer(); (fn || EXIT)(); }; }
  function burst() { const d = document.createElement("div"); d.className = "burst"; d.innerHTML = ["🎉", "⭐", "✨", "💯", "🔥"].map((e, i) => `<span style="--i:${i}">${e}</span>`).join(""); document.body.appendChild(d); setTimeout(() => d.remove(), 1400); }
  function confirmBox(msg, yes) { const d = document.createElement("div"); d.className = "modal"; d.innerHTML = `<div class="box"><p>${msg}</p><div class="row"><button class="btn ghost" id="no">Annuler</button><button class="btn" id="yes">Oui</button></div></div>`; document.body.appendChild(d); d.querySelector("#no").onclick = () => d.remove(); d.querySelector("#yes").onclick = () => { d.remove(); yes(); }; }
  const top0 = () => window.scrollTo(0, 0);

  /* tirage pondéré : jamais vus et ratés d'abord */
  function pick(pool, n) {
    const w = x => { const r = Store.get(x.s).it[x.k]; if (!r) return 3; if (r.last === 0) return 4; return 1 / (1 + r.ok); };
    return pool.map(x => ({ x, s: Math.random() * w(x) })).sort((a, b) => b.s - a.s).slice(0, n).map(o => o.x);
  }
  /* pratique entrelacée : on alterne les chapitres (et les matières) */
  function interleave(pool, n) {
    const g = {}; pool.forEach(x => (g[x.s + "|" + x.c] = g[x.s + "|" + x.c] || []).push(x));
    const groups = shuf(Object.values(g)).map(a => pick(a, a.length)); const out = []; let last = null, gi = 0;
    while (out.length < n) {
      const live = groups.filter(a => a.length); if (!live.length) break;
      let a = live[gi % live.length];
      if (live.length > 1 && a[0].s + a[0].c === last) { gi++; a = live[gi % live.length]; }
      const x = a.shift(); out.push(x); last = x.s + x.c; gi++;
    }
    return out;
  }

  /* =====================================================================
     SESSION : une file de questions de tous formats
     opt : title, exam, relearn, typed, daily, again, onEnd
     ===================================================================== */
  function session(items, opt) {
    stopTimer();
    if (!items.length) { app().innerHTML = topBar(opt.title) + `<div class="card center"><p class="big">✅</p><p class="msg">${opt.empty || "Rien à revoir pour l'instant. Reviens demain !"}</p><button class="btn" id="h">Retour</button></div>`; bindBack(); $("#h").onclick = EXIT; return; }
    const queue = items.slice(); const seen = new Set(); const requeued = new Set();
    let i = 0, score = 0, first = 0; const miss = []; const t0 = Date.now(); const exam = !!opt.exam;
    const fmtOf = it => {
      if (exam) return it.t === "v" ? "vf" : "choice";
      const r = Store.get(it.s).it[it.k]; const bx = Store.box(r);
      if (it.t === "q") return opt.typed || (opt.daily && pr().produce && bx >= 2) ? "typed" : "choice";
      if (it.t === "v") return "vf";
      if (it.t === "f") return opt.typed || (opt.daily && pr().produce && bx >= 1) ? "ftyped" : "flip";
      return "trou";
    };
    function result(it, ok, conf, info) {
      const isFirst = !seen.has(it.s + it.k); seen.add(it.s + it.k);
      Store.mark(it.s, it.k, ok, conf);
      if (isFirst) { first++; if (ok) score++; else miss.push(Object.assign({ it }, info)); }
      if (!ok && opt.relearn && !requeued.has(it.s + it.k)) { requeued.add(it.s + it.k); queue.splice(Math.min(queue.length, i + 4), 0, it); }
    }
    function head(it, bare) {
      const bonus = it.t === "q" && it.d[4] ? `<span class="star">⭐ hors notes, au programme</span>` : "";
      const again = requeued.has(it.s + it.k) && seen.has(it.s + it.k) ? `<span class="star again">🔁 on la revoit</span>` : "";
      return topBar(opt.title, exam ? `<span id="clock">0:00</span>` : `${score} ✔`) + `<div class="prog"><s style="width:${100 * i / queue.length}%"></s></div>` +
        (bare ? `<p class="hint">${i + 1}/${queue.length}${again ? " · 🔁 on la revoit" : ""}</p>` : `<div class="card qcard"><div class="tag">${subjTag(it)} · ${i + 1}/${queue.length}</div>${bonus}${again}`);
    }
    const nextBtn = () => `<button class="btn" id="next">${i + 1 < queue.length ? "Suivant →" : "Voir mon bilan"}</button>`;
    function bindNext() { const b = $("#next"); b.onclick = () => { i++; render(); }; b.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    const praise = () => ["Exact !", "Bien joué !", "Parfait !", "Yes !"][Math.floor(Math.random() * 4)];
    const selfGrade = `<div class="grade"><p class="tag">Compare honnêtement avec ta réponse :</p><div class="g3"><button class="btn vf-f" data-g="ko">❌ Faux</button><button class="btn half" data-g="low">🟡 À moitié</button><button class="btn vf-v" data-g="ok">✅ Juste</button></div></div>`;

    function render() {
      top0();
      if (i >= queue.length) return end();
      const it = queue[i], d = it.d, f = fmtOf(it);
      if (f === "choice" || f === "vf") {
        const q = d[1], good = f === "vf" ? (d[2] ? "Vrai" : "Faux") : d[2][0], opts = f === "vf" ? ["Vrai", "Faux"] : shuf(d[2]), expl = d[3];
        app().innerHTML = head(it) + `<h3>${f === "vf" ? "Vrai ou faux ? " : ""}${esc(q)}</h3>
          <div class="opts ${f === "vf" ? "two" : ""}">${opts.map(o => `<button class="opt" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div><div id="fb"></div></div>`;
        bindBack();
        if (exam) { const c = () => { const s = Math.floor((Date.now() - t0) / 1000); const el = $("#clock"); if (el) el.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }; c(); timer = setInterval(c, 1000); }
        app().querySelectorAll(".opt").forEach(b => b.onclick = () => {
          const ok = b.dataset.o === good;
          if (exam) { result(it, ok, undefined, { q, good, pick: b.dataset.o, expl }); i++; stopTimer(); render(); return; }
          app().querySelectorAll(".opt").forEach(x => { x.disabled = true; if (x === b) x.classList.add("chosen"); });
          const reveal = conf => {
            result(it, ok, conf, { q, good, pick: b.dataset.o, expl });
            app().querySelectorAll(".opt").forEach(x => { if (x.dataset.o === good) x.classList.add("good"); else if (x === b) x.classList.add("bad"); });
            const hc = !ok && conf === "high" ? `<p class="hcn">⚠️ Tu étais sûr·e de toi : c'est l'erreur qui se corrige le mieux si tu lis bien l'explication. Elle reviendra en priorité.</p>` : "";
            if (ok && pr().elab && Math.random() < .35) {
              $("#fb").innerHTML = `<div class="fb ok"><b>${praise()}</b><p>🤔 Avant de lire l'explication : <b>pourquoi</b> est-ce la bonne réponse ? Réponds dans ta tête en une phrase.</p></div><button class="btn ghost" id="why">Voir l'explication</button>`;
              $("#why").onclick = () => { $("#fb").innerHTML = `<div class="fb ok"><b>Explication</b><p>${esc(expl)}</p></div>` + nextBtn(); bindNext(); };
              return;
            }
            $("#fb").innerHTML = `<div class="fb ${ok ? "ok" : "ko"}"><b>${ok ? praise() : "Raté — la bonne réponse : " + esc(good)}</b><p>${esc(expl)}</p>${hc}</div>` + nextBtn();
            bindNext();
          };
          if (pr().conf) {
            $("#fb").innerHTML = `<div class="conf"><span>Tu étais…</span><button class="btn ghost" data-c="high">🎯 Sûr·e</button><button class="btn ghost" data-c="low">🤔 Pas sûr·e</button></div>`;
            app().querySelectorAll("[data-c]").forEach(c => c.onclick = () => reveal(c.dataset.c));
          } else reveal();
        });
        return;
      }
      if (f === "typed" || f === "ftyped") {
        const q = f === "typed" ? d[1] : d[1], ans = f === "typed" ? d[2][0] : d[2], expl = f === "typed" ? d[3] : "";
        app().innerHTML = head(it) + `<div class="tag">${f === "typed" ? "✍️ Réponds sans choix proposés" : "✍️ Donne la définition"}</div><h3>${esc(q)}</h3>
          <textarea id="ta" class="short" placeholder="Écris ta réponse (quelques mots suffisent)…"></textarea>
          <button class="btn" id="sh">Voir la réponse</button><div id="fb"></div></div>`;
        bindBack();
        $("#sh").onclick = () => {
          $("#sh").remove(); $("#ta").readOnly = true;
          $("#fb").innerHTML = `<div class="fb neutral"><b>Réponse attendue</b><p>${esc(ans)}</p>${expl ? `<p class="mut">${esc(expl)}</p>` : ""}</div>` + selfGrade;
          app().querySelectorAll("[data-g]").forEach(b => b.onclick = () => {
            const g = b.dataset.g; result(it, g !== "ko", g === "low" ? "low" : undefined, { q, good: ans, pick: $("#ta").value || "—", expl });
            i++; render();
          });
          $("#fb").scrollIntoView({ behavior: "smooth", block: "nearest" });
        };
        return;
      }
      if (f === "flip") {
        app().innerHTML = head(it, true) + `<div class="flip" id="fl"><div class="face front"><div class="tag">${subjTag(it)}</div><h3>${esc(d[1])}</h3><small>Donne la définition à voix haute, puis touche la carte</small></div><div class="face verso"><div class="tag">${esc(d[1])}</div><p>${esc(d[2])}</p></div></div>
          <div class="vfb" id="ans" style="visibility:hidden"><button class="btn vf-f" id="no">😕 À revoir</button><button class="btn vf-v" id="yes">😎 Je savais</button></div>`;
        bindBack();
        $("#fl").onclick = () => { $("#fl").classList.add("on"); $("#ans").style.visibility = "visible"; };
        $("#yes").onclick = () => { result(it, true); i++; render(); };
        $("#no").onclick = () => { result(it, false, undefined, { q: d[1], good: d[2], pick: "—", expl: "" }); i++; render(); };
        return;
      }
      /* mot manquant */
      const parts = d[1].split("___");
      app().innerHTML = head(it) + `<h3 class="trou">${esc(parts[0])}<input id="in" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="…">${esc(parts[1] || "")}</h3><div id="fb"></div><button class="btn" id="ck">Vérifier</button><button class="link" id="idk">Je ne sais pas</button></div>`;
      bindBack();
      const inp = $("#in"); inp.focus();
      const check = giveup => {
        const ok = !giveup && d[2].some(a => norm(a) === norm(inp.value)); result(it, ok, undefined, { q: d[1].replace("___", "…"), good: d[2][0], pick: inp.value || "—", expl: "" });
        inp.disabled = true; inp.classList.add(ok ? "good" : "bad");
        $("#fb").innerHTML = `<div class="fb ${ok ? "ok" : "ko"}"><b>${ok ? "Exact !" : "Réponse : " + esc(d[2][0])}</b></div>`; $("#idk").remove();
        $("#ck").textContent = i + 1 < queue.length ? "Suivant →" : "Voir mon bilan"; $("#ck").onclick = () => { i++; render(); };
      };
      $("#ck").onclick = () => check(false); $("#idk").onclick = () => check(true);
      inp.onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); if (!inp.disabled) check(false); else { i++; render(); } } };
    }
    function end() {
      stopTimer(); top0();
      const n = first || 1; const note = Math.round(20 * score / n * 2) / 2; const s = Math.round((Date.now() - t0) / 1000);
      if (opt.onEnd) opt.onEnd({ score, n, note });
      if (score / n >= .8) burst();
      const msg = score === n ? "Sans faute. Incollable 🔥" : score / n >= .8 ? "Excellent, encore un effort pour le sans-faute !" : score / n >= .5 ? "Pas mal : relis les explications ci-dessous." : "On reprend : relis les explications, elles reviendront bientôt.";
      const nxt = opt.daily ? `<p class="mut">Les questions ratées reviennent demain, les réussies dans quelques jours : c'est la répétition espacée.</p>` : "";
      app().innerHTML = topBar(opt.title) + `<div class="card center"><div class="big">${exam ? note + "<small>/20</small>" : score + "<small>/" + n + "</small>"}</div>
        ${exam ? `<p>${score}/${n} bonnes réponses · ${Math.floor(s / 60)} min ${s % 60} s</p>` : ""}<p class="msg">${msg}</p>${nxt}
        <div class="row"><button class="btn ghost" id="h">Retour</button>${opt.again ? `<button class="btn" id="again">Encore</button>` : ""}</div></div>
        ${miss.length ? `<h2 class="sec">À retenir (${miss.length})</h2>` + miss.map(m => `<div class="card miss"><div class="tag">${subjTag(m.it)}</div><b>${esc(m.q)}</b>${m.pick && m.pick !== "—" ? `<p class="ko-t">Ta réponse : ${esc(m.pick)}</p>` : ""}<p class="ok-t">Bonne réponse : ${esc(m.good)}</p>${m.expl ? `<p>${esc(m.expl)}</p>` : ""}</div>`).join("") : ""}`;
      bindBack(); $("#h").onclick = EXIT; if (opt.again) $("#again").onclick = opt.again;
    }
    render();
  }

  /* =====================================================================
     RÉVISIONS DU JOUR (une matière, ou toutes depuis l'accueil)
     ===================================================================== */
  function dailyItems(subs, ch) {
    const q = Store.dailyQueue(subs, { ch });
    const out = q.review.slice(); q.fresh.forEach((x, n) => out.splice(Math.min(out.length, 2 + n * 3), 0, x));
    return out;
  }
  function daily(subs, title) {
    const again = () => daily(subs, title);
    session(dailyItems(subs, S ? (chap === "all" ? null : chap) : null), { title: title || "📅 Révisions du jour", daily: true, relearn: true, again, empty: "Tout est à jour 🎉 Reviens demain, ou lance un mélange pour t'entraîner quand même." });
  }

  /* =====================================================================
     PAGE BLANCHE : écrire de mémoire, puis vérifier notion par notion
     ===================================================================== */
  function blank() {
    stopTimer(); top0();
    const chs = D.CH.filter(c => D.FC.some(f => f[0] === c.id));
    app().innerHTML = topBar("📝 Page blanche") + `<p class="hint">Choisis un chapitre. Écris de mémoire <b>tout</b> ce que tu sais (définitions, exemples, chiffres), sans regarder tes cours. Ensuite, le site te montre les notions à connaître et tu coches celles que tu avais trouvées.</p>` +
      chs.map(c => { const n = D.FC.filter(f => f[0] === c.id).length; const b = P.best["pb_" + c.id]; return `<button class="card list" data-c="${c.id}"><b>${c.e} ${c.n}</b><small>${n} notions${b != null ? ` · dernier score : ${b} %` : ""}</small></button>`; }).join("");
    bindBack();
    app().querySelectorAll("[data-c]").forEach(b => b.onclick = () => write(b.dataset.c));
    function write(cid) {
      top0(); const c = D.CH.find(x => x.id === cid); const t0 = Date.now();
      app().innerHTML = topBar("📝 " + c.n, `<span id="clock">0:00</span>`) + `<div class="card"><div class="tag">Écris tout ce dont tu te souviens</div><textarea id="ta" class="tall" placeholder="Définitions, exemples, chiffres, méthodes… Sans regarder !"></textarea><p class="mut">Conseil : 5 à 10 minutes. Ce n'est pas grave si c'est incomplet : c'est l'effort de rappel qui fait retenir.</p><button class="btn" id="dn">J'ai fini, vérifier</button></div>`;
      bindBack(blank);
      timer = setInterval(() => { const s = Math.floor((Date.now() - t0) / 1000); const el = $("#clock"); if (el) el.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); }, 1000);
      $("#dn").onclick = () => {
        stopTimer(); const txt = $("#ta").value;
        const fcs = D.FC.map((f, i) => ({ f, k: "f" + i })).filter(x => x.f[0] === cid);
        app().innerHTML = topBar("📝 " + c.n) + `<details class="card"><summary>Ce que tu as écrit</summary><p class="pre">${esc(txt) || "<i>(vide)</i>"}</p></details>
          <div class="card"><div class="tag">Coche les notions que tu avais retrouvées</div>${fcs.map(x => `<label class="ck"><input type="checkbox" data-k="${x.k}"><span><b>${esc(x.f[1])}</b><br><small class="mut">${esc(x.f[2])}</small></span></label>`).join("")}<div class="scoreline" id="sl">0 / ${fcs.length}</div></div>
          <button class="btn" id="sv">Enregistrer</button>`;
        bindBack(blank);
        const upd = () => { $("#sl").textContent = app().querySelectorAll(".ck input:checked").length + " / " + fcs.length; };
        app().querySelectorAll(".ck input").forEach(x => x.onchange = upd);
        $("#sv").onclick = () => {
          let n = 0; app().querySelectorAll(".ck input").forEach(x => { Store.mark(S, x.dataset.k, x.checked); if (x.checked) n++; });
          P.best["pb_" + cid] = Math.round(100 * n / fcs.length); Store.save(S); if (n === fcs.length) burst();
          app().innerHTML = topBar("📝 " + c.n) + `<div class="card center"><div class="big">${n}<small>/${fcs.length}</small></div><p class="msg">notions retrouvées de mémoire</p><p class="mut">Les notions oubliées sont ajoutées à tes révisions du jour.</p><div class="row"><button class="btn ghost" id="h">Retour</button><button class="btn" id="ag">Autre chapitre</button></div></div>`;
          bindBack(); $("#h").onclick = EXIT; $("#ag").onclick = blank;
        };
      };
    }
  }

  /* =====================================================================
     CALCULS GUIDÉS : exemple résolu → à compléter → seul·e
     ===================================================================== */
  function calc() {
    stopTimer(); top0();
    const gens = CALC.forSubject(S);
    const lv = id => P.best["calc_" + id] || 0;
    const L = ["Exemple résolu", "À compléter", "Seul·e", "Maîtrisé"];
    app().innerHTML = topBar("🧮 Calculs guidés") + `<p class="hint">Les chiffres changent à chaque fois. Niveau 1 : tu lis un exemple entièrement résolu. Niveau 2 : tu fais la dernière étape. Niveau 3 : tu fais tout seul·e. Deux réussites d'affilée = niveau suivant.</p>` +
      gens.map(g => `<button class="card list" data-g="${g.id}"><b>${g.n}</b><small>Niveau ${Math.min(lv(g.id) + 1, 3)} · ${L[Math.min(lv(g.id), 3)]}</small></button>`).join("");
    bindBack();
    app().querySelectorAll("[data-g]").forEach(b => b.onclick = () => play(gens.find(g => g.id === b.dataset.g)));
    function play(g) {
      top0(); const ex = g.gen(); const level = Math.min(lv(g.id), 2); const st = ex.steps;
      const solveFrom = level === 0 ? st.length : level === 1 ? st.length - 1 : 0;
      app().innerHTML = topBar("🧮 " + g.n, `Niv. ${level + 1}`) + `<div class="card"><div class="tag">Énoncé</div><p>${esc(ex.ctx)}</p></div>` +
        st.map((s, n) => n < solveFrom
          ? `<div class="card step done"><div class="tag">Étape ${n + 1} · ${esc(s.q)}</div><p class="f">${esc(s.f)}</p><p class="res">= <b>${CALC.fmt(s.v)} ${s.u}</b></p></div>`
          : `<div class="card step"><div class="tag">Étape ${n + 1} · ${esc(s.q)}</div>${level === 2 ? `<details><summary class="link">Voir la formule</summary><p class="f">${esc(s.f)}</p></details>` : `<p class="f">${esc(s.f)}</p>`}<div class="inrow"><input class="num" data-n="${n}" inputmode="decimal" autocomplete="off" placeholder="Ton résultat"><span>${s.u}</span></div><div class="fbx" id="fx${n}"></div></div>`).join("") +
        `<button class="btn" id="ck">${solveFrom === st.length ? "J'ai compris → passer au niveau 2" : "Vérifier"}</button><div id="res"></div>`;
      bindBack(calc);
      $("#ck").onclick = () => {
        if (solveFrom === st.length) { P.best["calc_" + g.id] = 1; P.best["calc_ok_" + g.id] = 0; Store.save(S); return play(g); }
        let all = true;
        app().querySelectorAll("input.num").forEach(inp => { const s = st[+inp.dataset.n]; const ok = CALC.check(inp.value, s.v); all = all && ok; inp.classList.add(ok ? "good" : "bad"); inp.disabled = true;
          $("#fx" + inp.dataset.n).innerHTML = ok ? `<span class="ok-t">✔ Juste</span>` : `<span class="ko-t">✗ Résultat attendu : ${CALC.fmt(s.v)} ${s.u}</span><p class="f">${esc(s.f)}</p>`; });
        let k = (P.best["calc_ok_" + g.id] || 0); k = all ? k + 1 : 0; P.best["calc_ok_" + g.id] = k;
        let up = false; if (all && k >= 2 && lv(g.id) < 3) { P.best["calc_" + g.id] = lv(g.id) + 1; P.best["calc_ok_" + g.id] = 0; up = true; }
        if (!all && lv(g.id) > 1) P.best["calc_" + g.id] = lv(g.id) - 1;
        Store.save(S); if (all) burst();
        $("#ck").remove();
        $("#res").innerHTML = `<div class="fb ${all ? "ok" : "ko"}"><b>${all ? (up ? "Bravo, niveau suivant débloqué !" : "Tout juste !") : "Pas encore : relis la formule de l'étape ratée."}</b></div><div class="row"><button class="btn ghost" id="ls">Autres calculs</button><button class="btn" id="ag">Nouvel exercice</button></div>`;
        $("#ls").onclick = calc; $("#ag").onclick = () => play(g);
      };
    }
  }

  /* =====================================================================
     SUJET CHRONOMÉTRÉ : des cas pratiques en conditions d'examen
     ===================================================================== */
  function timed() {
    stopTimer(); top0();
    const n = D.CAS.length;
    app().innerHTML = topBar("⏱️ Sujet chronométré") + `<p class="hint">Comme le jour J : un ou plusieurs cas, un temps limité, sans corrigé avant la fin. Rédige au brouillon dans les cadres, puis corrige-toi avec la grille.</p>` +
      [[20, 1], [40, 2], [60, 3]].filter(x => x[1] <= n).map(x => `<button class="card list" data-m="${x[0]}" data-k="${x[1]}"><b>${x[0]} minutes</b><small>${x[1]} cas pratique${x[1] > 1 ? "s" : ""}</small></button>`).join("") +
      (P.best.timed != null ? `<p class="mut center">Meilleure note : ${P.best.timed}/20</p>` : "");
    bindBack();
    app().querySelectorAll("[data-m]").forEach(b => b.onclick = () => run(+b.dataset.m, +b.dataset.k));
    function run(min, k) {
      top0(); const idx = shuf(D.CAS.map((_, j) => j)).slice(0, k); const end = Date.now() + min * 60000;
      app().innerHTML = topBar("⏱️ Sujet · " + min + " min", `<span id="clock"></span>`) + `<div class="timer"><s id="tb"></s></div>` + idx.map((j, m) => { const c = D.CAS[j]; return `<div class="card"><div class="tag">Dossier ${m + 1} — ${esc(c.t.replace(/^📝 Exercice : /, ""))}</div><p>${esc(c.ctx).replace(/\n/g, "<br>")}</p>${c.ann.map((a, z) => `<details class="ann"><summary>📎 Annexe ${z + 1} — ${esc(a[0])}</summary><p>${esc(a[1])}</p></details>`).join("")}<p><b>${esc(c.q)}</b></p><textarea data-j="${j}" placeholder="Ta réponse…"></textarea></div>`; }).join("") + `<button class="btn" id="dn">Rendre ma copie</button>`;
      bindBack(timed);
      const tick = () => { const left = Math.max(0, end - Date.now()); const s = Math.ceil(left / 1000); const el = $("#clock"); if (el) el.textContent = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"); const tb = $("#tb"); if (tb) tb.style.width = (100 * left / (min * 60000)) + "%"; if (left <= 0) correct(true); };
      tick(); timer = setInterval(tick, 500);
      $("#dn").onclick = () => correct(false);
      function correct(late) {
        stopTimer(); top0();
        const ans = {}; app().querySelectorAll("textarea[data-j]").forEach(t => ans[t.dataset.j] = t.value);
        app().innerHTML = topBar("⏱️ Correction") + (late ? `<div class="fb ko"><b>Temps écoulé !</b> On corrige ce que tu as écrit.</div>` : "") + idx.map((j, m) => { const c = D.CAS[j]; return `<div class="card"><div class="tag">Dossier ${m + 1} — ta réponse</div><p class="pre">${esc(ans[j] || "") || "<i>(vide)</i>"}</p></div><div class="card"><div class="tag">Coche ce que ta réponse contient</div>${c.pts.map((p, z) => `<label class="ck"><input type="checkbox" data-j="${j}"><span>${esc(p)}</span></label>`).join("")}</div><div class="card corr"><div class="tag">Corrigé</div><p>${c.corr}</p></div>`; }).join("") +
          `<div class="scoreline" id="sl"></div><button class="btn" id="sv">Enregistrer ma note</button>`;
        bindBack(timed);
        const tot = app().querySelectorAll(".ck input").length;
        const note = () => Math.round(20 * app().querySelectorAll(".ck input:checked").length / tot * 2) / 2;
        const upd = () => { $("#sl").textContent = "Note estimée : " + String(note()).replace(".", ",") + "/20"; }; upd();
        app().querySelectorAll(".ck input").forEach(x => x.onchange = upd);
        $("#sv").onclick = () => { const nt = note(); idx.forEach(j => { const b = app().querySelectorAll(`.ck input[data-j="${j}"]`); const n = [...b].filter(x => x.checked).length; P.cas[j] = Math.max(P.cas[j] || 0, Math.round(100 * n / b.length)); }); if (P.best.timed == null || nt > P.best.timed) P.best.timed = nt; Store.save(S); if (nt >= 16) burst(); timed(); };
      }
    }
  }

  /* =====================================================================
     MODES CLASSIQUES (repris de l'ancien site)
     ===================================================================== */
  function speed() {
    stopTimer(); const pool = shuf(Store.items(S).filter(x => x.t === "v" && inCh(x.c))); let i = 0, score = 0, combo = 0, maxc = 0; const miss = []; let left = 60;
    app().innerHTML = topBar("⚡ Vrai ou faux chrono") + `<div class="card center"><p class="msg">60 secondes. Un maximum de bonnes réponses.<br>Une erreur casse ton combo.</p><button class="btn" id="go">C'est parti !</button></div>`; bindBack();
    $("#go").onclick = () => {
      app().innerHTML = topBar("⚡ Chrono", `<span id="sc">0</span> pts`) + `<div class="timer"><s id="tb"></s></div><div class="combo" id="cb"></div><div class="card qcard vf"><div class="tag" id="tg"></div><h3 id="st"></h3></div><div class="vfb"><button class="btn vf-f" data-v="0">✗ Faux</button><button class="btn vf-v" data-v="1">✓ Vrai</button></div>`; bindBack();
      const show = () => { if (i >= pool.length) i = 0; const it = pool[i]; $("#st").textContent = it.d[1]; $("#tg").textContent = chName(S, it.c); }; show();
      app().querySelectorAll("[data-v]").forEach(b => b.onclick = () => {
        const it = pool[i]; const ok = (b.dataset.v === "1") === it.d[2]; Store.mark(S, it.k, ok);
        const card = $(".vf"); card.classList.remove("flash-ok", "flash-ko"); void card.offsetWidth; card.classList.add(ok ? "flash-ok" : "flash-ko");
        if (ok) { score += 1 + Math.floor(combo / 3); combo++; maxc = Math.max(maxc, combo); } else { combo = 0; miss.push(it); }
        $("#sc").textContent = score; $("#cb").innerHTML = combo >= 3 ? `🔥 Combo ×${combo} <small>(+${1 + Math.floor(combo / 3)} pts)</small>` : ""; i++; show();
      });
      const t0 = Date.now(); timer = setInterval(() => { left = 60 - (Date.now() - t0) / 1000; const tb = $("#tb"); if (tb) tb.style.width = Math.max(0, 100 * left / 60) + "%"; if (left <= 0) fin(); }, 100);
    };
    function fin() {
      stopTimer(); const rec = P.best.speed == null || score > P.best.speed; if (rec) { P.best.speed = score; Store.save(S); burst(); }
      app().innerHTML = topBar("⚡ Chrono") + `<div class="card center"><div class="big">${score}<small> pts</small></div><p>Meilleur combo : ×${maxc}${rec ? " · 🏆 Nouveau record !" : " · Record : " + P.best.speed}</p><div class="row"><button class="btn ghost" id="h">Retour</button><button class="btn" id="again">Rejouer</button></div></div>
      ${miss.length ? `<h2 class="sec">Tes erreurs</h2>` + miss.map(it => `<div class="card miss"><b>${esc(it.d[1])}</b><p class="ok-t">C'est ${it.d[2] ? "VRAI" : "FAUX"}</p><p>${esc(it.d[3])}</p></div>`).join("") : ""}`; bindBack(); $("#h").onclick = EXIT; $("#again").onclick = speed;
    }
  }

  function flash() {
    const deck = shuf(Store.items(S).filter(x => x.t === "f" && inCh(x.c))); let i = 0, know = 0; const rev = [];
    function r() {
      top0(); if (i >= deck.length) return end(); const it = deck[i];
      app().innerHTML = topBar("🃏 Flashcards", `${i + 1}/${deck.length}`) + `<div class="prog"><s style="width:${100 * i / deck.length}%"></s></div>
      <div class="flip" id="fl"><div class="face front"><div class="tag">${chName(S, it.c)}</div><h3>${esc(it.d[1])}</h3><small>Donne la définition à voix haute, puis touche la carte</small></div><div class="face verso"><div class="tag">${esc(it.d[1])}</div><p>${esc(it.d[2])}</p></div></div>
      <div class="vfb" id="ans" style="visibility:hidden"><button class="btn vf-f" id="no">😕 À revoir</button><button class="btn vf-v" id="yes">😎 Je savais</button></div>`; bindBack();
      $("#fl").onclick = () => { $("#fl").classList.add("on"); $("#ans").style.visibility = "visible"; };
      $("#yes").onclick = () => { Store.mark(S, it.k, 1); know++; i++; r(); }; $("#no").onclick = () => { Store.mark(S, it.k, 0); rev.push(it); i++; r(); };
    }
    function end() {
      if (know === deck.length) burst();
      app().innerHTML = topBar("🃏 Flashcards") + `<div class="card center"><div class="big">${know}<small>/${deck.length}</small></div><p class="msg">cartes maîtrisées</p><div class="row"><button class="btn ghost" id="h">Retour</button>${rev.length ? `<button class="btn" id="rv">Revoir les ${rev.length} ratées</button>` : `<button class="btn" id="rv">Rejouer</button>`}</div></div>`; bindBack(); $("#h").onclick = EXIT;
      $("#rv").onclick = () => { if (rev.length) { deck.length = 0; rev.splice(0).forEach(x => deck.push(x)); } else { const d = shuf(deck); deck.length = 0; d.forEach(x => deck.push(x)); } i = 0; know = 0; r(); };
    }
    r();
  }

  function match() {
    const sets = D.MATCH.filter(s => inCh(s[1]));
    app().innerHTML = topBar("🔗 Associations") + `<p class="hint">Choisis un jeu. Touche une notion à gauche, puis sa correspondance à droite.</p>` + sets.map(s => { const j = D.MATCH.indexOf(s); const b = P.best["m" + j]; return `<button class="card list" data-j="${j}"><b>${s[0]}</b><small>${chName(S, s[1])}${b != null ? ` · meilleur : ${b} erreur${b > 1 ? "s" : ""}` : ""}</small></button>`; }).join(""); bindBack();
    app().querySelectorAll("[data-j]").forEach(b => b.onclick = () => play(+b.dataset.j));
    function play(j) {
      const s = D.MATCH[j]; const L = shuf(s[2].map((p, k) => ({ k, t: p[0] }))), R = shuf(s[2].map((p, k) => ({ k, t: p[1] }))); let sel = null, err = 0, done = 0;
      app().innerHTML = topBar("🔗 " + s[0], `<span id="er">0</span> erreur`) + `<div class="mgrid"><div>${L.map(x => `<button class="mt l" data-k="${x.k}">${esc(x.t)}</button>`).join("")}</div><div>${R.map(x => `<button class="mt r" data-k="${x.k}">${esc(x.t)}</button>`).join("")}</div></div><div id="mend"></div>`; bindBack(match);
      app().querySelectorAll(".mt.l").forEach(b => b.onclick = () => { if (b.disabled) return; app().querySelectorAll(".mt.l").forEach(x => x.classList.remove("sel")); b.classList.add("sel"); sel = b; });
      app().querySelectorAll(".mt.r").forEach(b => b.onclick = () => {
        if (!sel || b.disabled) return;
        if (sel.dataset.k === b.dataset.k) {
          [sel, b].forEach(x => { x.disabled = true; x.classList.remove("sel"); x.classList.add("done"); }); sel = null; done++;
          if (done === s[2].length) { const pb = P.best["m" + j]; if (pb == null || err < pb) { P.best["m" + j] = err; Store.save(S); } if (!err) burst(); $("#mend").innerHTML = `<div class="card center"><p class="msg">${err ? `Terminé avec ${err} erreur${err > 1 ? "s" : ""}.` : "Parfait, zéro erreur !"}</p><div class="row"><button class="btn ghost" id="ls">Autres jeux</button><button class="btn" id="ag">Rejouer</button></div></div>`; $("#ls").onclick = match; $("#ag").onclick = () => play(j); $("#mend").scrollIntoView({ behavior: "smooth" }); }
        } else { err++; $("#er").textContent = err; b.classList.add("shake"); sel.classList.add("shake"); const a = sel; setTimeout(() => { b.classList.remove("shake"); a.classList.remove("shake"); }, 450); }
      });
    }
  }

  function ordre() {
    const sets = D.ORDRE.filter(s => inCh(s[1]));
    app().innerHTML = topBar("🔢 Remets dans l'ordre") + `<p class="hint">Touche les étapes dans le bon ordre.</p>` + sets.map(s => `<button class="card list" data-j="${D.ORDRE.indexOf(s)}"><b>${s[0]}</b><small>${chName(S, s[1])}</small></button>`).join(""); bindBack();
    app().querySelectorAll("[data-j]").forEach(b => b.onclick = () => play(+b.dataset.j));
    function play(j) {
      const s = D.ORDRE[j]; const pool = shuf(s[2].map((t, k) => ({ t, k }))); const seq = [];
      const r = () => {
        app().innerHTML = topBar("🔢 " + s[0]) + `<div class="seq">${s[2].map((_, n) => `<div class="slot">${n + 1}. ${seq[n] ? esc(seq[n].t) : "<i>…</i>"}</div>`).join("")}</div><div class="pool">${pool.filter(p => !seq.includes(p)).map(p => `<button class="mt" data-k="${p.k}">${esc(p.t)}</button>`).join("")}</div><div class="row"><button class="btn ghost" id="undo">Annuler</button><button class="btn" id="ck" ${seq.length < s[2].length ? "disabled" : ""}>Vérifier</button></div><div id="res"></div>`; bindBack(ordre);
        app().querySelectorAll(".pool .mt").forEach(b => b.onclick = () => { seq.push(pool.find(p => p.k == b.dataset.k)); r(); });
        $("#undo").onclick = () => { seq.pop(); r(); };
        $("#ck").onclick = () => {
          const ok = seq.every((p, n) => p.k === n); const slots = app().querySelectorAll(".slot"); seq.forEach((p, n) => slots[n].classList.add(p.k === n ? "good" : "bad")); if (ok) burst();
          $("#res").innerHTML = `<div class="fb ${ok ? "ok" : "ko"}"><b>${ok ? "Parfait !" : "Pas tout à fait. Le bon ordre :"}</b>${ok ? "" : "<ol>" + s[2].map(t => `<li>${esc(t)}</li>`).join("") + "</ol>"}</div><div class="row"><button class="btn ghost" id="ls">Autres séquences</button><button class="btn" id="ag">Rejouer</button></div>`; $("#undo").disabled = true; $("#ck").disabled = true; $("#ls").onclick = ordre; $("#ag").onclick = () => play(j);
        };
      }; r();
    }
  }

  function cas() {
    const list = D.CAS.filter(c => inCh(c.c));
    app().innerHTML = topBar("⚖️ Cas pratiques BTS") + `<p class="hint">${D.CFG.casHint || "Lis le contexte, rédige ta réponse, puis compare avec le corrigé et coche ce que tu as trouvé."}</p>` + list.map(c => { const k = D.CAS.indexOf(c); const s = P.cas[k]; return `<button class="card list" data-j="${k}"><b>${c.t}</b><small>${chName(S, c.c)}${s != null ? ` · dernier score : ${s}%` : ""}</small></button>`; }).join(""); bindBack();
    app().querySelectorAll("[data-j]").forEach(b => b.onclick = () => open(+b.dataset.j));
    function open(j) {
      top0(); const c = D.CAS[j];
      app().innerHTML = topBar("⚖️ " + c.t) + `<div class="card"><div class="tag">Contexte</div><p>${esc(c.ctx).replace(/\n/g, "<br>")}</p></div>
      ${c.ann.map((a, n) => `<details class="card ann"><summary>📎 Annexe ${n + 1} — ${esc(a[0])}</summary><p>${esc(a[1])}</p></details>`).join("")}
      <div class="card"><div class="tag">Travail à faire</div><p><b>${esc(c.q)}</b></p><textarea id="ta" placeholder="Rédige ta réponse ici (brouillon, il n'est pas enregistré)…"></textarea><button class="btn" id="sh">Voir le corrigé</button></div><div id="cr"></div>`; bindBack(cas);
      $("#sh").onclick = () => {
        $("#sh").remove();
        $("#cr").innerHTML = `<div class="card"><div class="tag">Coche ce que ta réponse contient</div>${c.pts.map((p, n) => `<label class="ck"><input type="checkbox" data-n="${n}"><span>${esc(p)}</span></label>`).join("")}<div class="scoreline" id="sl">0 / ${c.pts.length}</div></div><div class="card corr"><div class="tag">Corrigé rédigé</div><p>${c.corr}</p></div><button class="btn" id="dn">Enregistrer mon score</button>`;
        const upd = () => { const n = app().querySelectorAll(".ck input:checked").length; $("#sl").textContent = n + " / " + c.pts.length + " → " + Math.round(20 * n / c.pts.length * 2) / 2 + "/20"; }; app().querySelectorAll(".ck input").forEach(x => x.onchange = upd);
        $("#dn").onclick = () => { const n = app().querySelectorAll(".ck input:checked").length; P.cas[j] = Math.round(100 * n / c.pts.length); Store.save(S); if (n === c.pts.length) burst(); cas(); };
        $("#cr").scrollIntoView({ behavior: "smooth" });
      };
    }
  }

  function fiches() {
    top0();
    app().innerHTML = topBar("📖 Fiches express") + `<p class="hint">Relire seul retient peu : utilise les fiches <b>après</b> t'être testé·e, pour vérifier.</p>` + D.CH.filter(c => inCh(c.id)).map(c => `<details class="card fiche" ${chap !== "all" ? "open" : ""}><summary>${c.e} ${c.n}</summary>${D.FC.filter(f => f[0] === c.id).map(f => `<div class="fi"><b>${esc(f[1])}</b><p>${esc(f[2])}</p></div>`).join("")}</details>`).join("") + `<div class="card"><div class="tag">Sources</div><p>${D.CFG.src || ""}</p></div>`; bindBack();
  }

  /* =====================================================================
     ACCUEIL D'UNE MATIÈRE
     ===================================================================== */
  const errorsPool = () => Store.items(S).filter(x => (x.t === "q" || x.t === "v") && P.it[x.k] && P.it[x.k].last === 0 && inCh(x.c));
  function modesList() {
    const its = Store.items(S).filter(x => inCh(x.c)); const n = t => its.filter(x => x.t === t).length;
    const q = Store.dailyQueue([S], { ch: chap === "all" ? null : chap });
    const calcN = CALC.forSubject(S).length;
    return {
      daily: ["📅", "Révisions du jour", (q.dueCount + q.freshLeft) + " cartes", "Répétition espacée : le bon moment pour chaque notion", () => daily([S])],
      qcm: ["🧠", "QCM", n("q") + " questions", D.CFG.qcmSub || "Comme les QCM de début de cours", () => session(pick(its.filter(x => x.t === "q"), 15), { title: "🧠 QCM", again: GO.qcm })],
      typed: ["✍️", "Réponse tapée", (n("q") + n("f")) + " questions", "Sans choix proposés : tu produis la réponse", () => session(pick(its.filter(x => x.t === "q" || x.t === "f"), 10), { title: "✍️ Réponse tapée", typed: true, relearn: true, again: GO.typed })],
      blank: ["📝", "Page blanche", D.CH.length + " chapitres", "Écris tout de mémoire, puis vérifie", blank],
      mix: ["🔀", "Mélange", "tous chapitres", "Chapitres mélangés, comme le jour de l'examen", () => session(interleave(Store.items(S).filter(x => x.t !== "f"), 15), { title: "🔀 Mélange", relearn: true, again: GO.mix })],
      flash: ["🃏", "Flashcards", n("f") + " cartes", "Définitions à connaître par cœur", flash],
      speed: ["⚡", "Vrai ou faux chrono", n("v") + " affirmations", "60 secondes, enchaîne les combos", speed],
      match: ["🔗", "Associations", D.MATCH.filter(s => inCh(s[1])).length + " jeux", "Relie chaque notion à son exemple", match],
      trou: ["🔤", "Mot manquant", n("t") + " phrases", "Tape le mot exact", () => session(pick(its.filter(x => x.t === "t"), 10), { title: "🔤 Mot manquant", again: GO.trou })],
      ordre: ["🔢", "Remets dans l'ordre", D.ORDRE.filter(s => inCh(s[1])).length + " séquences", "Raisonnements et mécanismes", ordre],
      calc: calcN ? ["🧮", "Calculs guidés", calcN + " types de calcul", "Exemple résolu, puis de moins en moins d'aide", calc] : null,
      cas: ["⚖️", "Cas pratiques BTS", D.CAS.filter(c => inCh(c.c)).length + " cas", D.CFG.casSub || "Études de cas corrigées", cas],
      timed: D.CAS.length ? ["⏱️", "Sujet chronométré", "20 à 60 min", "Conditions d'examen, corrigé à la fin", timed] : null,
      exam: ["🎓", "Examen blanc /20", "20 questions", "Tous chapitres, correction à la fin", GO.exam],
      fiches: ["📖", "Fiches express", n("f") + " notions", "Pour vérifier après t'être testé·e", fiches]
    };
  }
  const GO = {
    qcm() { modesList().qcm[4](); }, typed() { modesList().typed[4](); }, mix() { modesList().mix[4](); }, trou() { modesList().trou[4](); },
    exam() {
      const pool = Store.items(S).filter(x => x.t === "q"); const byCh = {}; pool.forEach(x => (byCh[x.c] = byCh[x.c] || []).push(x));
      let sel = []; D.CH.forEach(c => { if (byCh[c.id]) sel = sel.concat(pick(byCh[c.id], 2)); }); sel = sel.concat(pick(pool.filter(x => !sel.includes(x)), 20 - sel.length));
      session(shuf(sel).slice(0, 20), { title: "🎓 Examen blanc", exam: true, again: GO.exam, onEnd: r => { if (P.best.exam == null || r.note > P.best.exam) { P.best.exam = r.note; Store.save(S); } } });
    }
  };

  function home() {
    stopTimer(); top0(); P = Store.get(S);
    const m = Store.mastery(S, "all"); const err = errorsPool().length; const M = modesList(); const p = pr();
    const fav = p.fav.filter(k => M[k]), others = Object.keys(M).filter(k => M[k] && !fav.includes(k));
    const q = Store.dailyQueue([S], { ch: chap === "all" ? null : chap });
    const card = k => { const x = M[k]; return `<button class="mode" data-go="${k}"><span class="mi">${x[0]}</span><b>${x[1]}</b><small>${x[2]}</small><em>${x[3]}</em></button>`; };
    app().innerHTML = `
    <header class="hero"><div><div class="kicker">${D.CFG.kicker}</div><h1>Objectif <span>20/20</span></h1><p class="sub">${D.CFG.sub}</p></div>
      <div class="ring" style="--p:${m}"><b>${m}%</b><small>maîtrisé</small></div></header>
    <div class="chips">${[{ id: "all", e: "✨", n: "Tout le cours" }].concat(D.CH).map(c => `<button class="chip ${chap === c.id ? "on" : ""}" data-ch="${c.id}">${c.e} ${c.id === "all" ? c.n : c.n.split(" ")[0] + (c.n.split(" ").length > 1 ? "…" : "")}</button>`).join("")}</div>
    ${chap !== "all" ? `<div class="filt">Filtre : <b>${chName(S, chap)}</b> <button class="link" data-ch="all">retirer</button></div>` : ""}
    <button class="today" data-go="daily"><span class="ti">📅</span><span><b>Révisions du jour</b><small>${q.dueCount ? `${Math.min(q.dueCount, p.maxReview)} à revoir` : "Rien en retard"}${q.freshLeft ? ` · ${q.freshLeft} nouvelles` : ""}</small></span><span class="tgo">Commencer →</span></button>
    ${err ? `<button class="errbar" data-err="1">🔁 <b>${err}</b> question${err > 1 ? "s" : ""} ratée${err > 1 ? "s" : ""} à retravailler <span>→</span></button>` : ""}
    <h2 class="sec">Mes façons de réviser</h2>
    <div class="grid">${fav.filter(k => k !== "daily").map(card).join("")}</div>
    ${others.length ? `<details class="more-modes"><summary>Autres façons de réviser (${others.length})</summary><div class="grid">${others.map(card).join("")}</div></details>` : ""}
    <h2 class="sec">Ma maîtrise par chapitre</h2>
    <div class="bars">${D.CH.map(c => { const v = Store.mastery(S, c.id); return `<button class="bar" data-ch="${c.id}"><span>${c.e} ${c.n}</span><i><s style="width:${v}%"></s></i><b>${v}%</b></button>`; }).join("")}</div>
    <div class="foot">${P.best.exam != null ? `🏆 Meilleur examen blanc : <b>${P.best.exam}/20</b> · ` : ""}${P.best.speed != null ? `⚡ Record chrono : <b>${P.best.speed}</b> · ` : ""}<span id="savestate">${saveState()}</span><br><a class="link" href="./#prefs">Choisir mes façons de réviser</a> · <button class="link" id="reset">Remettre à zéro</button></div>`;
    app().querySelectorAll("[data-ch]").forEach(b => b.onclick = () => { chap = b.dataset.ch; home(); });
    app().querySelectorAll("[data-go]").forEach(b => b.onclick = () => M[b.dataset.go][4]());
    const eb = app().querySelector("[data-err]"); if (eb) eb.onclick = () => session(shuf(errorsPool()).slice(0, 20), { title: "🔁 Mes erreurs", relearn: true, again: () => home() });
    $("#reset").onclick = () => confirmBox("Effacer toute ta progression dans cette matière ?", () => { const Q = Store.get(S); Q.it = {}; Q.best = {}; Q.cas = {}; delete Q.nd; Store.save(S); home(); });
  }
  function saveState() {
    if (!Store.storageOK()) return `<b class="ko-t">⚠️ Ton navigateur bloque l'enregistrement : ouvre le site dans Safari ou Chrome (pas depuis WhatsApp/Instagram), ou connecte-toi.</b>`;
    if (window.Cloud && Cloud.user && Cloud.syncKO) return "⚠️ La sauvegarde en ligne ne marche pas pour le moment. Ta progression reste sur cet appareil.";
    if (window.Cloud && Cloud.user) return `☁️ Progression synchronisée avec ton compte (${esc(Cloud.user.email || "connecté·e")}).`;
    return window.Acces && Acces.actif ? "Connexion à ton compte…" : "Progression enregistrée sur cet appareil.";
  }

  /* point d'entrée d'une page matière */
  function initSubject(s) {
    S = s; D = DATA[s]; P = Store.get(s); ROOT = $("#app"); EXIT = home;
    document.title = SUBJECTS[s].short + " — Mes révisions";
    home();
    document.addEventListener("cloud-change", () => { P = Store.get(S); if (document.querySelector(".hero")) home(); });
  }
  /* point d'entrée « révisions du jour toutes matières » depuis l'accueil */
  function dailyAll(subs, root, onExit) { S = null; ROOT = root; EXIT = onExit; daily(subs, "📅 Révisions du jour"); }
  function mixAll(subs, root, onExit) { S = null; ROOT = root; EXIT = onExit; const pool = [].concat(...subs.map(s => Store.items(s).filter(x => x.t !== "f"))); const again = () => mixAll(subs, root, onExit); session(interleave(pool, 20), { title: "🔀 Mélange toutes matières", relearn: true, again }); }

  return { initSubject, dailyAll, mixAll, esc, saveState };
})();
