// Lyöntityyppien kooste (4.12.2026, Jugi): pelaajia on ohjeistettu yksilöimään lyönnit tarkemmin, ja valmennus haluaa
// nähdä lajeittaisen jakauman, vaikka lajille ei olisi missiota. Jako koviin ja pieniin on sama kuin missioissa
// (onPieni tulee lyonnit.js:stä). Yleiset "Kovat" ja "Pienet" ovat erittelemättömiä kirjauksia.
// Testit: node --test tests/lyontityypit.test.mjs
const YLEISET = new Set(["kovat", "pienet"]);
const avain = (l) => l.trim().toLowerCase();

export function lajiKooste(kirjaukset, onPieni, alku = "", loppu = "9999") {
  const lajit = new Map();
  for (const k of kirjaukset || []) {
    if (k.pvm < alku || k.pvm > loppu || !(k.maara > 0)) continue;
    const a = avain(k.laji);
    const x = lajit.get(a) || { laji: k.laji.trim(), maara: 0, pieni: onPieni(k.laji), erittelematon: YLEISET.has(a) };
    x.maara += k.maara;
    lajit.set(a, x);
  }
  const kaikki = [...lajit.values()];
  const yht = kaikki.reduce((s, x) => s + x.maara, 0);
  const ryhma = (pieni) => {
    const l = kaikki.filter((x) => x.pieni === pieni).sort((a, b) => b.maara - a.maara || a.laji.localeCompare(b.laji, "fi"));
    const maara = l.reduce((s, x) => s + x.maara, 0);
    return { maara, pct: yht ? (100 * maara) / yht : 0, lajit: l.map((x) => ({ ...x, pct: yht ? (100 * x.maara) / yht : 0 })) };
  };
  const eritelty = kaikki.filter((x) => !x.erittelematon).reduce((s, x) => s + x.maara, 0);
  return { yht, kovat: ryhma(false), pienet: ryhma(true), eritelty, erittelyPct: yht ? (100 * eritelty) / yht : 0 };
}
