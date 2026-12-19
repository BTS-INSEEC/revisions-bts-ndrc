/* Calculs guidés : exercices aux chiffres tirés au hasard (infinis), avec un exemple résolu puis des étapes à faire seul·e.
   Chaque générateur renvoie { ctx, steps:[{q, f (formule), v (résultat), u (unité), d (décimales)}] }.
   Formules conformes aux usages du BTS NDRC : taux de marge sur le coût d'achat HT, taux de marque sur le prix de vente HT,
   coefficient multiplicateur = PV TTC ÷ PA HT. */
const CALC = (() => {
  const R = (a, b, step = 1) => a + step * Math.floor(Math.random() * (Math.floor((b - a) / step) + 1));
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const r2 = x => Math.round(x * 100) / 100;
  const PRODUCTS = ["un casque audio", "une valise cabine", "un sac de sport", "une enceinte connectée", "une lampe de bureau", "un coffret de thés", "une paire de baskets", "une montre connectée"];
  const SHOPS = ["Boutique Azur", "Maison Linéa", "Sport'Up", "Ô Comptoir", "Nova Store", "Les Halles du Sud"];

  const G = [
    { id: "marge", n: "Marge, taux de marge, taux de marque", s: ["rcnv", "arc"],
      gen() { const pa = R(20, 120, 2), pv = r2(pa * (1 + R(30, 90, 5) / 100));
        return { ctx: `${pick(SHOPS)} achète ${pick(PRODUCTS)} ${pa} € HT et le revend ${pv} € HT.`,
          steps: [
            { q: "Marge unitaire (€)", f: "Marge = PV HT − PA HT", v: r2(pv - pa), u: "€" },
            { q: "Taux de marge (%)", f: "Taux de marge = Marge ÷ PA HT × 100", v: r2((pv - pa) / pa * 100), u: "%" },
            { q: "Taux de marque (%)", f: "Taux de marque = Marge ÷ PV HT × 100", v: r2((pv - pa) / pv * 100), u: "%" }] }; } },
    { id: "coef", n: "Du coût d'achat au prix TTC (coefficient)", s: ["rcnv", "arc"],
      gen() { const pa = R(10, 90, 5), t = R(20, 80, 10), tva = pick([20, 20, 20, 5.5, 10]); const pvht = r2(pa * (1 + t / 100)), pvttc = r2(pvht * (1 + tva / 100));
        return { ctx: `Un article est acheté ${pa} € HT. Le magasin applique un taux de marge de ${t} % ; TVA à ${String(tva).replace(".", ",")} %.`,
          steps: [
            { q: "Marge unitaire (€)", f: "Marge = PA HT × taux de marge", v: r2(pa * t / 100), u: "€" },
            { q: "Prix de vente HT (€)", f: "PV HT = PA HT + marge", v: pvht, u: "€" },
            { q: "Prix de vente TTC (€)", f: "PV TTC = PV HT × (1 + taux de TVA)", v: pvttc, u: "€" },
            { q: "Coefficient multiplicateur", f: "Coef = PV TTC ÷ PA HT", v: r2(pvttc / pa), u: "" }] }; } },
    { id: "marque", n: "Fixer un prix à partir du taux de marque", s: ["rcnv", "arc"],
      gen() { const pa = R(20, 150, 5), m = pick([20, 25, 30, 35, 40, 50]); const pv = r2(pa / (1 - m / 100));
        return { ctx: `${pick(SHOPS)} veut un taux de marque de ${m} % sur un produit acheté ${pa} € HT.`,
          steps: [
            { q: "Prix de vente HT (€)", f: "PV HT = PA HT ÷ (1 − taux de marque)", v: pv, u: "€" },
            { q: "Marge unitaire (€)", f: "Marge = PV HT − PA HT", v: r2(pv - pa), u: "€" },
            { q: "Taux de marge correspondant (%)", f: "Taux de marge = Marge ÷ PA HT × 100", v: r2((pv - pa) / pa * 100), u: "%" }] }; } },
    { id: "tva", n: "HT, TVA et TTC", s: ["rcnv", "arc", "cejm"],
      gen() { const tva = pick([20, 20, 10, 5.5]), ttc = R(12, 600, 1) + pick([0, .9, .5]);
        return { ctx: `Un client paie ${String(ttc).replace(".", ",")} € TTC (TVA à ${String(tva).replace(".", ",")} %).`,
          steps: [
            { q: "Prix HT (€)", f: "HT = TTC ÷ (1 + taux de TVA)", v: r2(ttc / (1 + tva / 100)), u: "€" },
            { q: "Montant de la TVA (€)", f: "TVA = TTC − HT", v: r2(ttc - ttc / (1 + tva / 100)), u: "€" }] }; } },
    { id: "remise", n: "Impact d'une remise sur la marge", s: ["rcnv", "arc"],
      gen() { const pa = R(20, 80, 2), pv = r2(pa * (1 + R(40, 100, 10) / 100)), rem = pick([5, 10, 15, 20]); const npv = r2(pv * (1 - rem / 100));
        return { ctx: `Un produit acheté ${pa} € HT est vendu ${pv} € HT. Un client demande une remise de ${rem} %.`,
          steps: [
            { q: "Nouveau prix de vente HT (€)", f: "Nouveau PV = PV HT × (1 − remise)", v: npv, u: "€" },
            { q: "Nouvelle marge unitaire (€)", f: "Marge = nouveau PV − PA HT", v: r2(npv - pa), u: "€" },
            { q: "Baisse de la marge (%)", f: "(nouvelle marge − ancienne marge) ÷ ancienne marge × 100", v: r2(((npv - pa) - (pv - pa)) / (pv - pa) * 100), u: "%" }] }; } },
    { id: "clv", n: "Valeur d'un client (CLV)", s: ["rcnv"],
      gen() { const ca = R(5000, 30000, 500), cp = r2(ca * R(40, 65, 5) / 100), acq = R(300, 1500, 100), dev = R(200, 1200, 100), fid = R(100, 800, 100);
        return { ctx: `Un client B2B rapporte ${ca} € HT de chiffre d'affaires par an. Coût des produits vendus : ${cp} €. Coûts de la relation : acquisition ${acq} €, développement ${dev} €, fidélisation ${fid} €.`,
          steps: [
            { q: "Coût total de la relation (€)", f: "Acquisition + développement + fidélisation", v: acq + dev + fid, u: "€" },
            { q: "Valeur du client (€)", f: "CLV = CA HT − coût des produits − coût de la relation", v: r2(ca - cp - acq - dev - fid), u: "€" }] }; } },
    { id: "nps", n: "Calculer un NPS", s: ["rcd"],
      gen() { const n = pick([200, 250, 400, 500]); const pro = R(Math.round(n * .3), Math.round(n * .6)), det = R(Math.round(n * .05), Math.round(n * .3)); const pas = n - pro - det;
        return { ctx: `Sur ${n} clients interrogés (« Recommanderiez-vous notre marque ? », de 0 à 10) : ${pro} ont donné 9 ou 10, ${pas} ont donné 7 ou 8, ${det} ont donné entre 0 et 6.`,
          steps: [
            { q: "% de promoteurs", f: "Promoteurs (9-10) ÷ total × 100", v: r2(pro / n * 100), u: "%" },
            { q: "% de détracteurs", f: "Détracteurs (0-6) ÷ total × 100", v: r2(det / n * 100), u: "%" },
            { q: "NPS (en points)", f: "NPS = % promoteurs − % détracteurs (les passifs ne comptent pas)", v: r2(pro / n * 100 - det / n * 100), u: "" }] }; } },
    { id: "transfo", n: "Taux de transformation et panier moyen", s: ["arc", "rcd"],
      gen() { const vis = R(400, 3000, 50), ach = R(Math.round(vis * .08), Math.round(vis * .35)), pm = R(25, 120, 1); const ca = ach * pm;
        return { ctx: `Sur une journée, ${vis} visiteurs sont entrés (ou se sont connectés), ${ach} ont acheté, pour un chiffre d'affaires de ${ca} € TTC.`,
          steps: [
            { q: "Taux de transformation (%)", f: "Nb d'acheteurs ÷ nb de visiteurs × 100", v: r2(ach / vis * 100), u: "%" },
            { q: "Panier moyen (€)", f: "CA ÷ nb d'acheteurs (de tickets)", v: r2(ca / ach), u: "€" }] }; } },
    { id: "evol", n: "Taux d'évolution", s: ["cejm", "rcd", "arc", "rcnv"],
      gen() { const a = R(800, 9000, 50), b = r2(a * (1 + R(-30, 45, 1) / 100)); const y = pick([2024, 2025]);
        return { ctx: `Le chiffre d'affaires d'une entreprise passe de ${a} k€ en ${y} à ${b} k€ en ${y + 1}.`,
          steps: [
            { q: "Variation en valeur (k€)", f: "Valeur d'arrivée − valeur de départ", v: r2(b - a), u: "k€" },
            { q: "Taux d'évolution (%)", f: "(VA − VD) ÷ VD × 100", v: r2((b - a) / a * 100), u: "%" }] }; } }
  ];
  const parse = s => { s = String(s).replace(/\s/g, "").replace(",", ".").replace(/[€%]|k€/g, ""); return s === "" ? NaN : Number(s); };
  /* tolérance : arrondi au centième, ou 0,5 % d'écart (arrondis intermédiaires) */
  const check = (input, v) => { const x = parse(input); if (isNaN(x)) return false; return Math.abs(x - v) <= Math.max(0.011, Math.abs(v) * 0.005); };
  const fmt = v => String(r2(v)).replace(".", ",");
  return { G, check, fmt, forSubject: s => G.filter(g => g.s.includes(s)) };
})();
