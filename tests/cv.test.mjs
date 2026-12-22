// Aja: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { kokoaCv, peliKaudet, oletusTestit } from "../js/cvydin.js";
import { koostaPdf } from "../js/cvpiirto.js";

const T = { "30m": { koodi: "30m", nimi: "30 m juoksu", yksikko: "s", pienempi_parempi: true, desimaalit: 2, jarjestys: 10 }, maastaveto_kg: { koodi: "maastaveto_kg", nimi: "Trap bar", yksikko: "kg", desimaalit: 1, jarjestys: 52 } };
const s = (nimi, O, x = {}) => ({ nimi, O, K: 0, L: 1, T: 1, KL: 0, KLY: 0, ...x });
const osiot = { kehitys: true, testit: true, pelit: true, lyojana: true };
const rooli = () => ({ nimi: "R", syy: "syy" });

test("pelit: miehet ensin, harraste pois, ylimenevät yhteen", () => {
  const [k] = peliKaudet([{ kausi: 2026, data: { sarjat: [s("Poikien Superpesis", 20), s("Kymenlaakson harrastepesissarja", 9), s("Miesten suomensarja", 5), s("Aluesarjat 2026: C-pojat, kilpasarja", 4), s("A", 3), s("B", 2)] } }]);
  assert.deepEqual(k.rivit.map((r) => [r.nimi, r.O]), [["Miesten suomensarja", 5], ["Poikien Superpesis", 20], ["C-pojat, kilpasarja", 4], ["Muut sarjat (2)", 5]]);
  assert.equal(k.rivit[3].YHT, 4);
});

test("malli: nostot, miesten ottelut ilman Talvisuperia, lyöjänä, desimaalit", () => {
  const rivit = [{ testi: "30m", pvm: "2024-01-01", arvo: 4.4 }, { testi: "30m", pvm: "2026-01-01", arvo: 4.2 }, { testi: "maastaveto_kg", pvm: "2026-01-01", arvo: 175 }];
  const tilastot = [{ kausi: 2026, data: { sarjat: [s("Miesten suomensarja", 5, { KL: 15, KLY: 30 }), s("Miesten Talvisuper", 7, { KL: 9, KLY: 9 })] } }];
  const m = kokoaCv({ p: { syntymavuosi: 2008 }, rivit, testit: T, tilastot, rooli, v: { testit: ["30m", "maastaveto_kg"], osiot } });
  assert.deepEqual(m.iat.map((r) => r.ika), [16, 17, 18]);
  assert.equal(m.sarakkeet[1].des, 0);
  assert.equal(m.nostot[0].arvo, 4.2);
  assert.deepEqual([m.nostot.at(-1).arvo, m.nostot.at(-1).selite], [5, "miesten sarjoissa 2026"]);
  assert.equal(m.lyojana.d.KLY, 30);
  assert.equal(m.kehitys.length, 1);
});

test("ei dataa → tyhjä malli ilman virhettä", () => {
  const m = kokoaCv({ p: {}, rivit: [], testit: T, tilastot: [], rooli, v: { testit: [], osiot } });
  assert.deepEqual([m.nostot, m.kehitys, m.iat, m.kaudet, m.lyojana], [[], [], [], [], null]);
  assert.deepEqual(oletusTestit(["muu", "30m"]), ["30m"]);
});

test("PDF: xref osoittaa objekteihin", async () => {
  const b = new TextDecoder("latin1").decode(await koostaPdf(new Uint8Array([255, 216, 255, 217]), 10, 14, "Ä").arrayBuffer());
  const x = +b.match(/startxref\n(\d+)/)[1]; assert.equal(b.slice(x, x + 4), "xref");
  [...b.matchAll(/(\d{10}) 00000 n/g)].forEach((m, i) => assert.ok(b.slice(+m[1]).startsWith(`${i + 1} 0 obj`)));
});

test("saavutukset: mitalit lajeittain, Itä–Länsi ja muut", async () => {
  const { saavutukset } = await import("../js/cvydin.js");
  const s = saavutukset([[2026, "Poikien Superpesis", "SM-hopeamitali", "", "KPL"], [2025, "Nuorisoleiri: C-pojat, kilpasarja", "Suomen mestaruus", "", "KPL Yellow"], [2024, "C-pojat, kilpasarja", "Suomen mestaruus", "", "KPL Black"], [2025, "Miesten Talvisuper", "SM-pronssimitali (talvikausi)", "", "KPL"], [2024, "C-pojat, kilpasarja", "C-poikien Itä-Länsi-ottelu", "", "Itä"], [2023, "Poikien Superpesis", "Vuoden poikalukkari", "", "KPL"]]);
  assert.deepEqual(s.mitalit.map((m) => [m.nimi, m.kohteet.map((k) => `${k.sarja} ${k.kausi}`)]), [["SM-kulta", ["Nuorisoleiri, C-pojat 2025", "C-pojat 2024"]], ["SM-hopea", ["Poikien Superpesis 2026"]], ["SM-pronssi", ["Miesten Talvisuper 2025"]]]);
  assert.deepEqual(s.itaLansi, [{ kausi: 2024, nimi: "C-pojat" }]);
  assert.equal(s.muut[0].nimi, "Vuoden poikalukkari");
  assert.equal(saavutukset([]), null);
});
