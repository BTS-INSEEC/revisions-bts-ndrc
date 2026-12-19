// Vérifie les fichiers data/*.js avant publication.
//   node scripts/check-data.mjs                 → contrôles de qualité
//   node scripts/check-data.mjs --base <ref>    → + règle « ne jamais effacer la progression » par rapport à <ref> (git)
// Mots interdits (infos personnelles) : variable d'environnement FORBIDDEN_WORDS="mot1,mot2" (jamais écrite dans le dépôt).
import fs from "node:fs"; import vm from "node:vm"; import { execSync } from "node:child_process";
const args = process.argv.slice(2); const bi = args.indexOf("--base"); const base = bi >= 0 ? args[bi + 1] : null;
const forbidden = (process.env.FORBIDDEN_WORDS || "").split(",").map(s => s.trim()).filter(Boolean);
const ARR = ["CH", "QCM", "VF", "FC", "MATCH", "TROU", "ORDRE", "CAS"];
let errors = 0, warns = 0;
const err = (f, m) => { errors++; console.log(`❌ ${f} : ${m}`); };
const warn = (f, m) => { warns++; console.log(`⚠️  ${f} : ${m}`); };
function load(code, f) { const ctx = { DATA: {} }; vm.createContext(ctx); vm.runInContext(code, ctx, { filename: f }); const k = Object.keys(ctx.DATA); if (k.length !== 1) throw new Error("le fichier doit définir exactement un DATA.<matière>"); return ctx.DATA[k[0]]; }
const files = fs.readdirSync("data").filter(f => f.endsWith(".js"));
for (const file of files) {
  const f = "data/" + file; const code = fs.readFileSync(f, "utf8"); let D;
  try { D = load(code, f); } catch (e) { err(f, "erreur de syntaxe : " + e.message); continue; }
  const ch = new Set(D.CH.map(c => c.id));
  if (ch.size !== D.CH.length) err(f, "deux chapitres ont le même id");
  const use = (c, w) => { if (!ch.has(c)) err(f, `${w} : chapitre « ${c} » absent de CH`); };
  D.QCM.forEach((q, i) => { use(q[0], "QCM " + i); if (!Array.isArray(q[2]) || q[2].length !== 4 || new Set(q[2]).size !== 4) err(f, `QCM ${i} : il faut 4 options différentes`); });
  D.VF.forEach((v, i) => { use(v[0], "VF " + i); if (typeof v[2] !== "boolean") err(f, `VF ${i} : la réponse doit être true ou false`); });
  D.FC.forEach((x, i) => use(x[0], "FC " + i));
  D.TROU.forEach((t, i) => { use(t[0], "TROU " + i); if (t[1].split("___").length !== 2) err(f, `TROU ${i} : il faut exactement un ___`); });
  D.MATCH.forEach((m, i) => { use(m[1], "MATCH " + i); const r = m[2].map(p => p[1]); if (new Set(r).size !== r.length) err(f, `MATCH ${i} : côtés droits en double`); });
  D.ORDRE.forEach((o, i) => use(o[1], "ORDRE " + i));
  D.CAS.forEach((c, i) => { use(c.c, "CAS " + i); ["t", "ctx", "q", "corr"].forEach(k => { if (!c[k]) err(f, `CAS ${i} : champ ${k} manquant`); }); });
  if (!D.CFG || !D.CFG.sk) err(f, "CFG.sk manquant");
  const low = code.toLowerCase();
  forbidden.forEach(w => { if (low.includes(w.toLowerCase())) err(f, `contient un mot interdit (info personnelle) : « ${w} »`); });
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(code)) err(f, "contient une adresse e-mail");
  if (base) {
    let old; try { old = load(execSync(`git show ${base}:${f}`, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }), f); } catch (e) { console.log(`ℹ️  ${f} : nouveau fichier`); continue; }
    if (old.CFG.sk !== D.CFG.sk) err(f, "la clé de stockage CFG.sk a changé : toute la progression serait perdue");
    for (const a of ARR) {
      const o = old[a], n = D[a];
      if (n.length < o.length) { err(f, `${a} : ${o.length - n.length} élément(s) supprimé(s) — interdit, la progression est repérée par position`); continue; }
      for (let i = 0; i < o.length; i++) {
        if (JSON.stringify(o[i]) === JSON.stringify(n[i])) continue;
        if (a === "CH") { if (o[i].id !== n[i].id) err(f, `CH ${i} : l'id d'un chapitre a changé (${o[i].id} → ${n[i].id})`); else warn(f, `CH ${i} : nom modifié`); continue; }
        const chOld = a === "MATCH" || a === "ORDRE" ? o[i][1] : a === "CAS" ? o[i].c : o[i][0];
        const chNew = a === "MATCH" || a === "ORDRE" ? n[i][1] : a === "CAS" ? n[i].c : n[i][0];
        if (chOld !== chNew) err(f, `${a} ${i} : élément déplacé ou remplacé (chapitre ${chOld} → ${chNew}). On ajoute à la fin, on ne réordonne jamais.`);
        else warn(f, `${a} ${i} : texte modifié (correction ? vérifie que c'est voulu)`);
      }
    }
  }
}
console.log(`\n${files.length} matières vérifiées · ${errors} erreur(s) · ${warns} avertissement(s)`);
process.exit(errors ? 1 : 0);
