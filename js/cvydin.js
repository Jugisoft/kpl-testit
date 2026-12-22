// Pelaaja-CV (21.12.2026): kokoaa CV:n sisällön. Puhdas – ei DOM:ia eikä tietokantaa, testit tests/cv.test.mjs.
import { vuositaulukko } from "./vuositaulukkoydin.js";

export const MAX_TESTIT = 9;
const MAX_IAT = 6;
const LYHYT = { "30m": "30 m", "10m": "10 m", nok_30m: "9×30 m, keskiarvo", cooper: "Cooper", leuat_lisapaino_kg: "Leuanveto lisäpaino", leuat_toistot: "Leuanveto toistot",
  rinnalleveto_3_kg: "Rinnalleveto 3 sarja", rinnalleveto_2_kg: "Rinnalleveto 2 sarja", rinnalleveto_kg: "Rinnalleveto maksimi", rinnalleveto_polvilta_kg: "Rinnalleveto polvilta",
  maastaveto_kg: "Maastaveto trap bar", kuntopallo_jvt_3kg: "Kuntopallo taakse 3 kg", dynaaminen_hyppy: "Dynaaminen hyppy", nap: "" };
export const testinNimi = (T) => LYHYT[T.koodi] || T.nimi.replace(/^Edustuksen lyöntitesti: /, "Lyöntitesti: ");
// Oletustestit tärkeysjärjestyksessä; loput saa valita itse
const OLETUS = ["lyonti", "heitto_vauhti", "30m", "10m", "heitto_paikalta", "cooper", "tasatassut", "rinnalleveto_kg", "rinnalleveto_3_kg", "leuat_lisapaino_kg", "maastaveto_kg", "kyykky_kg", "penkki_kg", "kuntopallo_taakse_2kg", "kuntopallo_eteen_2kg", "kuntopallo_jvt_3kg", "leuat_toistot"];
export const oletusTestit = (koodit) => OLETUS.filter((t) => koodit.includes(t)).slice(0, MAX_TESTIT);

const SUMMAT = ["O", "K", "L", "T", "KL", "KLY", "KL0", "KL1", "KL2", "KL3", "KLY0", "KLY1", "KLY2", "KLY3"];
const summa = (ss) => Object.fromEntries(SUMMAT.map((k) => [k, ss.reduce((a, s) => a + (s[k] || 0), 0)]));
export const onMiehet = (s) => /miesten/i.test(s.nimi);
const harraste = (s) => /harraste/i.test(s.taso || "") || /firma|harraste|näpyturnaus/i.test(s.nimi);
const talvi = (s) => /talvisuper/i.test(s.nimi); // Talvisuper pidetään erillään kauden luvuista
const siisti = (n) => n.replace(/^Aluesarjat \d{4}: /, "").replace(/^./, (c) => c.toUpperCase());

/** Kaudet uusimmasta: [{ kausi, rivit: [{ nimi, miehet, O, K, L, T, YHT, KL, KLY }] }], enintään `maxRivit` riviä/kausi (loput yhteen). */
export function peliKaudet(tilastot, { kausia = 3, maxRivit = 4 } = {}) {
  return [...tilastot].sort((a, b) => b.kausi - a.kausi).map((r) => {
    const ss = (r.data?.sarjat || []).filter((s) => s.O > 0 && !harraste(s)).sort((a, b) => onMiehet(b) - onMiehet(a) || b.O - a.O);
    const nayta = ss.length > maxRivit ? ss.slice(0, maxRivit - 1) : ss, muut = ss.slice(nayta.length);
    const rivit = nayta.map((s) => ({ nimi: siisti(s.nimi), miehet: onMiehet(s), ...summa([s]) }));
    if (muut.length) rivit.push({ nimi: `Muut sarjat (${muut.length})`, miehet: false, ...summa(muut) });
    rivit.forEach((x) => (x.YHT = x.K + x.L + x.T));
    return { kausi: r.kausi, rivit };
  }).filter((k) => k.rivit.length).slice(0, kausia);
}

/**
 * @param p { syntymavuosi }, rivit = pelaajan testiParhaat, testit = tila.testi, tilastot = [{ kausi, data }]
 * @param v { testit: [koodi], osiot: { kehitys, testit, pelit, lyojana } }, rooli = (d) => { nimi, syy, tyhja }
 */
export function kokoaCv({ p, rivit, testit, tilastot, v, rooli, palkinnot = [] }) {
  const { sarakkeet, vuodet } = vuositaulukko(rivit.filter((x) => v.testit.includes(x.testi)), testit, p.syntymavuosi,
    rivit.length ? (() => { const y = rivit.filter((x) => v.testit.includes(x.testi)).map((x) => +x.pvm.slice(0, 4)); return y.length ? [Math.min(...y), Math.max(...y)] : null; })() : null);
  const sv = v.osiot.saavutukset === false ? null : saavutukset(palkinnot);
  const iat = vuodet.slice(sv ? -(MAX_IAT - 1) : -MAX_IAT);   // saavutusten kanssa 5 ikää, jotta sivu mahtuu
  const sar = sarakkeet.filter((t) => iat.some((r) => r.solut[t])).map((t) => {
    const arvot = vuodet.map((r) => r.solut[t]?.arvo).filter((x) => x != null), T = testit[t];
    return { t, nimi: testinNimi(T), yksikko: T.yksikko, inv: !!T.pienempi_parempi, des: arvot.every(Number.isInteger) ? 0 : T.desimaalit ?? 2,
      paras: (T.pienempi_parempi ? Math.min : Math.max)(...arvot), pisteet: iat.map((r, i) => (r.solut[t] ? { i, arvo: r.solut[t].arvo } : null)).filter(Boolean) };
  });
  const jarj = (a) => { const i = OLETUS.indexOf(a.t); return i < 0 ? 99 : i; };
  const tarkeat = [...sar].sort((a, b) => jarj(a) - jarj(b));

  const kaudet = v.osiot.pelit ? peliKaudet(tilastot, sv ? { kausia: 3, maxRivit: 3 } : {}) : [];
  const virall = tilastot.map((r) => ({ kausi: r.kausi, ss: (r.data?.sarjat || []).filter((s) => s.O > 0 && !harraste(s) && !talvi(s)) })).filter((r) => r.ss.length);
  let lyojana = null;
  if (v.osiot.lyojana) {
    const uusin = [...virall].sort((a, b) => b.kausi - a.kausi)[0];
    const d = uusin && summa(uusin.ss);
    if (d && d.KLY >= 20) lyojana = { kausi: uusin.kausi, d, rooli: rooli(d) };
  }
  const nostot = tarkeat.slice(0, 4).map((s) => ({ arvo: s.paras, des: s.des, yksikko: s.yksikko, selite: s.nimi === "30 m" ? "30 m juoksu" : s.nimi }));
  if (v.osiot.pelit) {
    const m = virall.map((r) => ({ kausi: r.kausi, O: r.ss.filter(onMiehet).reduce((a, s) => a + s.O, 0) })).filter((r) => r.O);
    const joukko = m.length ? m : virall.map((r) => ({ kausi: r.kausi, O: r.ss.reduce((a, s) => a + s.O, 0) }));
    if (joukko.length) {
      const ks = joukko.map((r) => r.kausi), a = Math.min(...ks), b = Math.max(...ks);
      nostot.splice(3, 1, { arvo: joukko.reduce((x, r) => x + r.O, 0), des: 0, yksikko: "ottelua", selite: `${m.length ? "miesten sarjoissa" : "virallisissa sarjoissa"} ${a === b ? a : `${a}–${String(b).slice(2)}`}` });
    }
  }
  const pelaako = kaudet.length || lyojana;
  return {
    nostot, saavutukset: sv,
    kehitys: v.osiot.kehitys ? tarkeat.filter((s) => s.pisteet.length >= 2).slice(0, pelaako ? 3 : 6) : [],
    iat, sarakkeet: v.osiot.testit ? sar : [], kaudet, lyojana,
  };
}

// Saavutukset (22.12.2026, Jugi): pesistulokset.fi:n Palkinnot-välilehti → SM-mitalit, Itä–Länsi-valinnat ja muut palkinnot.
// rivit: [[kausi, sarja, palkinto, lisätieto, joukkue], ...]
const MITALIT = [["kulta", "SM-kulta", /^Suomen mestaruus/], ["hopea", "SM-hopea", /^SM-hopea/], ["pronssi", "SM-pronssi", /^SM-pronssi/]];
const lyhytSarja = (s) => s.replace(/^Aluesarjat \d{4}: /, "").replace(/^Nuorisoleiri: /, "Nuorisoleiri, ").replace(/, kilpasarja$/, "").replace(/^./, (c) => c.toUpperCase());
export function saavutukset(rivit = []) {
  const mitalit = MITALIT.map(([laji, nimi, re]) => ({ laji, nimi, kohteet: rivit.filter((r) => re.test(r[2])).map((r) => ({ kausi: r[0], sarja: lyhytSarja(r[1] || "") + (/talvikausi/.test(r[2]) && !/talvi/i.test(r[1] || "") ? " (talvi)" : "") })).sort((a, b) => b.kausi - a.kausi) })).filter((m) => m.kohteet.length);
  const il = rivit.filter((r) => /Itä-Länsi-ottelu$/.test(r[2])).map((r) => ({ kausi: r[0], nimi: r[2].replace(/ Itä-Länsi-ottelu$/, "").replace(/^Miesten Ykköspesiksen$/, "Ykköspesis").replace(/^Miesten$/, "Miehet").replace(/^Poikien$/, "Pojat").replace(/^C-poikien$/, "C-pojat") })).sort((a, b) => b.kausi - a.kausi);
  const muut = rivit.filter((r) => !MITALIT.some(([, , re]) => re.test(r[2])) && !/Itä-Länsi-ottelu$/.test(r[2])).map((r) => ({ kausi: r[0], nimi: r[2] + (r[3] ? ` (${r[3]})` : "") })).sort((a, b) => b.kausi - a.kausi);
  return mitalit.length || il.length || muut.length ? { mitalit, itaLansi: il, muut } : null;
}
