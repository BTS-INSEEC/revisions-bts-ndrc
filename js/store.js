/* Progression et préférences : enregistrées sur l'appareil, et dans le compte de l'élève quand il est connecté (voir cloud.js).
   Format d'une matière (identique à l'ancien site, pour garder la progression) :
   P = { it: { q0:{ok,ko,last,ts,bx,due,hc}, v3:{…} }, best:{exam,speed,m0…}, cas:{0:80}, nd:{d,n} }
   Les clés q0, v3, f12, t5 = type + position dans le tableau : on n'ajoute donc des questions QU'À LA FIN des tableaux. */
window.DATA = window.DATA || {};
const SUBJECTS = {
  rcnv: { sk: "rcnv-revision-v1", n: "Relation client & négociation-vente", short: "Négociation-vente", e: "🤝", bg: "#ffe3dc" },
  rcd:  { sk: "rcd-revision-v1",  n: "Relation client à distance & digitalisation", short: "Relation client à distance", e: "🎧", bg: "#dde7ff" },
  arc:  { sk: "arc-revision-v1",  n: "Relation client & animation de réseaux", short: "Animation de réseaux", e: "🏬", bg: "#dff3e6" },
  cejm: { sk: "cejm-revision-v1", n: "Culture économique, juridique & managériale", short: "CEJM", e: "⚖️", bg: "#fff1cc" },
  ang:  { sk: "ang-revision-v1",  n: "Anglais", short: "Anglais", e: "🇬🇧", bg: "#e6e0ff" },
  cge:  { sk: "cge-revision-v1",  n: "Culture générale & expression", short: "Culture générale", e: "📚", bg: "#ffe0ee" }
};

const Store = (() => {
  const INT = [0, 1, 3, 7, 16, 35, 80]; // intervalles en jours par « boîte » (répétition espacée)
  const PK = "revisions-prefs";
  const DEF_PREFS = {
    modes: ["daily", "qcm", "typed", "blank", "mix", "flash", "speed", "match", "trou", "ordre", "calc", "cas", "timed", "exam", "fiches"],
    fav: ["daily", "qcm", "typed", "blank", "flash", "calc"],
    newPerDay: 10, maxReview: 40, conf: true, elab: true, produce: true,
    subjects: Object.keys(SUBJECTS)
  };
  let storageOK = true;
  try { const t = "__t"; localStorage.setItem(t, "1"); localStorage.removeItem(t); } catch (e) { storageOK = false; }
  const cache = {};
  /* chaque compte a son propre rangement sur l'appareil : deux élèves sur le même ordinateur ne se mélangent pas */
  const UID = window.Acces && Acces.uid; const rang = key => UID ? key + "@" + UID : key;

  const pad = n => String(n).padStart(2, "0");
  const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
  const today = () => { const s = todayStr(); return Math.floor(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / 864e5); };

  function read(key) { try { return JSON.parse(localStorage.getItem(rang(key)) || "null"); } catch (e) { return null; } }
  function write(key, v) { try { localStorage.setItem(rang(key), JSON.stringify(v)); } catch (e) { storageOK = false; } }

  function get(s) {
    if (!cache[s]) {
      const P = { it: {}, best: {}, cas: {} };
      const x = read(SUBJECTS[s].sk);
      if (x && x.it) Object.assign(P, x);
      cache[s] = P;
    }
    return cache[s];
  }
  function save(s) {
    const P = get(s); P.u = Date.now();
    write(SUBJECTS[s].sk, P);
    if (window.Cloud && Cloud.user) Cloud.queue(s, P);
  }

  /* boîte et date de révision d'un élément (les anciennes réponses n'en ont pas : on les étale sur la semaine) */
  function box(r) { if (!r) return -1; if (r.bx != null) return r.bx; return r.last === 0 ? 0 : Math.min(Math.max(0, r.ok - r.ko), 3); }
  function due(r, k) {
    if (!r) return null;
    if (r.due != null) return r.due;
    if (r.last === 0) return today();
    let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) % 997;
    return today() + 1 + (h % 7);
  }

  /* conf : "high" (sûr·e), "low" (pas sûr·e / à moitié) ou undefined */
  function mark(s, k, ok, conf) {
    const P = get(s);
    const old = P.it[k];
    const r = old ? Object.assign({}, old) : { ok: 0, ko: 0, last: null };
    let bx = box(old); if (bx < 0) bx = 0;
    ok ? r.ok++ : r.ko++; r.last = ok ? 1 : 0; r.ts = Date.now();
    if (ok) { bx = conf === "low" ? Math.max(bx, 1) : Math.min(bx + 1, INT.length - 1); delete r.hc; }
    else { bx = 0; if (conf === "high") r.hc = 1; }
    r.bx = bx; r.due = today() + INT[bx];
    if (!old) { const t = today(); if (!P.nd || P.nd.d !== t) P.nd = { d: t, n: 0 }; P.nd.n++; }
    P.it[k] = r; save(s);
    return r;
  }

  /* tous les éléments « questions » d'une matière */
  function items(s) {
    const D = DATA[s]; if (!D) return [];
    const L = [];
    D.QCM.forEach((q, i) => L.push({ s, k: "q" + i, t: "q", c: q[0], d: q }));
    D.VF.forEach((v, i) => L.push({ s, k: "v" + i, t: "v", c: v[0], d: v }));
    D.FC.forEach((f, i) => L.push({ s, k: "f" + i, t: "f", c: f[0], d: f }));
    D.TROU.forEach((t, i) => L.push({ s, k: "t" + i, t: "t", c: t[0], d: t }));
    return L;
  }

  function newToday(subs) { const t = today(); return subs.reduce((a, s) => { const P = get(s); return a + (P.nd && P.nd.d === t ? P.nd.n : 0); }, 0); }

  /* file des révisions du jour : d'abord les erreurs faites avec assurance, puis les plus en retard, puis quelques nouveautés */
  function dailyQueue(subs, opt) {
    opt = opt || {}; const pr = prefs(); const t = today();
    let dueL = [], fresh = [];
    subs.forEach(s => {
      const P = get(s);
      items(s).forEach(x => {
        if (opt.ch && x.c !== opt.ch) return;
        const r = P.it[x.k];
        if (!r) fresh.push(x);
        else { const d = due(r, x.k); if (d <= t) dueL.push({ x, d, hc: r.hc ? 1 : 0 }); }
      });
    });
    dueL.sort((a, b) => b.hc - a.hc || a.d - b.d || Math.random() - .5);
    const rev = dueL.slice(0, pr.maxReview).map(o => o.x);
    const nNew = Math.max(0, pr.newPerDay - newToday(subs));
    /* nouveautés : on alterne les matières et les chapitres (pratique entrelacée) */
    const byKey = {}; fresh.forEach(x => (byKey[x.s + x.c] = byKey[x.s + x.c] || []).push(x));
    const groups = Object.values(byKey).map(g => shuffle(g)); const nw = [];
    while (nw.length < nNew && groups.some(g => g.length)) groups.forEach(g => { if (g.length && nw.length < nNew) nw.push(g.shift()); });
    return { review: rev, fresh: nw, dueCount: dueL.length, freshLeft: nNew };
  }

  function mastery(s, ch) {
    const P = get(s); const its = items(s).filter(x => !ch || ch === "all" || x.c === ch);
    if (!its.length) return 0;
    return Math.round(100 * its.filter(x => { const r = P.it[x.k]; return r && r.last === 1; }).length / its.length);
  }

  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- fusion (appareil + compte, ou import d'un code) ---------- */
  function mergeP(A, B) {
    if (!B || !B.it) return A;
    for (const k in B.it) {
      const a = A.it[k], b = B.it[k];
      if (!a) A.it[k] = b;
      else {
        const ta = a.ts || 0, tb = b.ts || 0;
        if (tb > ta || (tb === ta && (b.ok + b.ko) > (a.ok + a.ko))) A.it[k] = b;
      }
    }
    A.best = A.best || {};
    for (const k in (B.best || {})) {
      const a = A.best[k], b = B.best[k];
      if (a == null) A.best[k] = b;
      else if (/^m\d+$/.test(k)) A.best[k] = Math.min(a, b); // associations : moins d'erreurs = mieux
      else if (typeof b === "number") A.best[k] = Math.max(a, b);
    }
    A.cas = A.cas || {};
    for (const k in (B.cas || {})) A.cas[k] = A.cas[k] == null ? B.cas[k] : Math.max(A.cas[k], B.cas[k]);
    if (B.nd && (!A.nd || B.nd.d > A.nd.d || (B.nd.d === A.nd.d && B.nd.n > A.nd.n))) A.nd = B.nd;
    return A;
  }
  function mergeRemote(s, remote) { const P = get(s); mergeP(P, remote); write(SUBJECTS[s].sk, P); return P; }
  function subjectBySk(sk) { return Object.keys(SUBJECTS).find(s => SUBJECTS[s].sk === sk); }

  /* ---------- préférences ---------- */
  let PR = null;
  function prefs() {
    if (!PR) { PR = Object.assign({}, DEF_PREFS, read(PK) || {}); PR.modes = DEF_PREFS.modes; }
    return PR;
  }
  function setPrefs(p, fromCloud) {
    PR = Object.assign({}, prefs(), p); PR.u = fromCloud && p.u ? p.u : Date.now();
    write(PK, PR);
    if (!fromCloud && window.Cloud && Cloud.user) Cloud.savePrefs(PR);
  }

  /* efface de cet appareil les données du compte connecté */
  function effacerLocal() {
    try { Object.values(SUBJECTS).map(x => x.sk).concat(PK).forEach(k => localStorage.removeItem(rang(k))); } catch (e) {}
    Object.keys(cache).forEach(k => delete cache[k]); PR = null;
  }

  /* ---------- sauvegarde par code (changer d'appareil sans compte) ---------- */
  function exportCode() {
    const p = {}; Object.keys(SUBJECTS).forEach(s => { const P = get(s); if (Object.keys(P.it).length || Object.keys(P.best || {}).length) p[SUBJECTS[s].sk] = P; });
    const json = JSON.stringify({ v: 1, p, prefs: prefs() });
    return "REV1:" + btoa(unescape(encodeURIComponent(json)));
  }
  function importCode(code) {
    code = String(code || "").trim().replace(/\s+/g, "");
    if (!code.startsWith("REV1:")) throw new Error("Ce code n'est pas un code de sauvegarde valide.");
    const o = JSON.parse(decodeURIComponent(escape(atob(code.slice(5)))));
    let n = 0;
    for (const sk in (o.p || {})) { const s = subjectBySk(sk); if (s) { mergeP(get(s), o.p[sk]); save(s); n++; } }
    return n;
  }

  return { get, save, mark, items, due, box, dailyQueue, mastery, mergeRemote, mergeP, prefs, setPrefs, exportCode, importCode, effacerLocal, shuffle, today, storageOK: () => storageOK, INT };
})();
