// Sisäpelin lyönnit (4.12.2026, Jugi + Anssi): mihin lyönnit on kohdistettu (kenttä 3 × 3 laatikkoon), tuliko vaihto
// ja mikä on pelaajan / joukkueen lyöntien jakauma laatikoittain – mittaa pelitapaa. Samalla laskennalla vastustajien
// lyönnit KPL:ää vastaan. Data: YDIN lyonnit_<kausi>/joukkueet/<LYH>.json ja sarja.json (pesistulokset.fi:n
// ottelutapahtumat). Laatikot ja rajat samat kuin YDIN ydin/lyonnit.py laatikko() ja Minun pelini (js/minunpeli.js):
// rivi 0 = pitkä (> 50 m), 1 = keskipitkä (20–50 m), 2 = lyhyt (< 20 m); sarake 0 = 3-rajan puoli (x < −7 m),
// 1 = keski, 2 = 2-rajan puoli (x > 7 m), kotipesän takaa katsottuna. Testit: node --test tests/sisapeli.test.mjs
export const TULOKSET = ["kunnari", "juoksu", "laiton", "koppi", "palo", "haava", "eteni", "ei_edennyt", "muu"];
const ONNISTUI = new Set([0, 1, 6]);   // vaihto = onnistunut kärkilyönti: kärkietenijä eteni, juoksu tai kunnari
const LAITON = 2, KOPPI = 3, PALO = 4, HAAVA = 5;
export const KANSIO_T = { 0: "0", 1: "1", 2: "2", 4: "2", 3: "T", 5: "T", 6: "T", 7: "T" };

export function laatikko(x, y) {
  const s = x < -7 ? 0 : x > 7 ? 2 : 1;
  const r = y > 50 ? 0 : y >= 20 ? 1 : 2;
  return r * 3 + s;
}

// YDIN-rivi [lyöjä, x, y, tilanne, palot, lyönti, tulos, vaihe, takapalo, ottelu, vastustaja / lyövä joukkue]
export const purku = ([lyoja, x, y, tilanne, palot, lyonti, tulos, vaihe, takapalo, ottelu, vastustaja]) =>
  ({ lyoja, x, y, tilanne, palot, lyonti, tulos, vaihe, takapalo, ottelu, vastustaja, laatikko: laatikko(x, y) });

// s: { vaihe: "r" (runkosarja) | "k", kansio: "0" | "1" | "2" | "T", palot: 0–2, lyonti: 1–3, lyoja, vastustaja,
//      laittomat: false = laittomat pois (laatikoissa vain sallitut lyönnit) }
export function suodata(rivit, s = {}) {
  return rivit.filter((r) => (s.vaihe !== "r" || r.vaihe === 0)
    && (s.kansio == null || KANSIO_T[r.tilanne] === s.kansio)
    && (s.palot == null || Math.min(r.palot, 2) === s.palot)
    && (s.lyonti == null || r.lyonti === s.lyonti)
    && (s.lyoja == null || r.lyoja === s.lyoja)
    && (s.vastustaja == null || r.vastustaja === s.vastustaja)
    && (s.laittomat !== false || r.tulos !== LAITON));
}

const pct = (a, b) => (b ? (100 * a) / b : null);
// määrät[laatikko][tulos] → laatikoittain osuus ja vaihto-%, kokonaisuutena vaihto-, palo-, koppi- ja laiton-%
function koosta(maarat) {
  const nL = maarat.map((t) => t.reduce((s, x) => s + x, 0));
  const n = nL.reduce((s, x) => s + x, 0);
  const summa = (pred) => maarat.reduce((s, t) => s + t.reduce((a, x, i) => a + (pred(i) ? x : 0), 0), 0);
  return {
    n,
    laatikot: maarat.map((t, b) => ({ n: nL[b], onn: t.reduce((a, x, i) => a + (ONNISTUI.has(i) ? x : 0), 0), osuus: pct(nL[b], n) ?? 0, vaihto: pct(t.reduce((a, x, i) => a + (ONNISTUI.has(i) ? x : 0), 0), nL[b]) })),
    vaihto: pct(summa((i) => ONNISTUI.has(i)), n), palo: pct(summa((i) => i === PALO || i === HAAVA), n), koppi: pct(summa((i) => i === KOPPI), n), laiton: pct(summa((i) => i === LAITON), n),
  };
}
const tyhjat = () => [...Array(9)].map(() => Array(TULOKSET.length).fill(0));

export function ruudukko(rivit) {
  const m = tyhjat();
  for (const r of rivit) m[r.laatikko][r.tulos]++;
  return koosta(m);
}

// sarja.json: [vaihe][tilanne 0–7][palot 0–2][lyönti 0 = kaikki, 1–3][laatikko][tulos]
export function sarjanRuudukko(S, s = {}) {
  // laittomat pois: tulos LAITON nollataan alla
  const V = S?.[s.vaihe === "r" ? "r" : "k"];
  const m = tyhjat();
  if (!V) return koosta(m);
  V.forEach((T, t) => {
    if (s.kansio != null && KANSIO_T[t] !== s.kansio) return;
    T.forEach((P, p) => {
      if (s.palot != null && p !== s.palot) return;
      P[s.lyonti ?? 0].forEach((tul, b) => tul.forEach((x, i) => (m[b][i] += s.laittomat === false && i === LAITON ? 0 : x)));
    });
  });
  return koosta(m);
}

export function ryhmittain(rivit, avain) {
  const g = new Map();
  for (const r of rivit) { const k = avain(r); if (!g.has(k)) g.set(k, []); g.get(k).push(r); }
  return [...g].map(([k, l]) => ({ avain: k, r: ruudukko(l) })).sort((a, b) => b.r.n - a.r.n);
}
