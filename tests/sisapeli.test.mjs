import { test } from "node:test";
import assert from "node:assert/strict";
import { laatikko, purku, suodata, ruudukko, sarjanRuudukko, ryhmittain } from "../js/sisapeliydin.js";

// tulokset YDIN-järjestyksessä: kunnari, juoksu, laiton, koppi, palo, haava, eteni, ei_edennyt, muu
const [K, J, LA, KO, PA, HA, ET] = [0, 1, 2, 3, 4, 5, 6];

test("laatikot: pitkät ja keskipitkät ±7 m, lyhyissä rajan tuntuma", () => {
  assert.equal(laatikko(-7.1, 51), 0); assert.equal(laatikko(0, 51), 1); assert.equal(laatikko(7.1, 51), 2);
  assert.equal(laatikko(-20, 50), 3); assert.equal(laatikko(-7, 20), 4); assert.equal(laatikko(30, 35), 5);
  // lyhyet: reuna = ulompi 40 % kentän puolikkaasta korjatulla syvyydellä (0,6 · (2 + 19·(y−4)/32))
  assert.equal(laatikko(-8, 19.9), 6); assert.equal(laatikko(0, 10), 7); assert.equal(laatikko(8, 5), 8);
  assert.equal(laatikko(4.7, 14), 7); assert.equal(laatikko(4.85, 14), 8); assert.equal(laatikko(-4.85, 14), 6);
  assert.equal(laatikko(-1.3, 2), 6); assert.equal(laatikko(1.1, 2), 7);
});

const rivit = [
  // lyöjä, x, y, tilanne, palot, lyönti, tulos, vaihe, takapalo, ottelu, vastustaja
  [1, 0, 60, 0, 0, 1, ET, 0, 0, 500, "IPV"],
  [1, 0, 60, 0, 1, 2, PA, 0, 0, 500, "IPV"],
  [2, -10, 10, 1, 0, 1, J, 0, 0, 500, "IPV"],
  [2, 12, 30, 4, 2, 3, KO, 1, 0, 501, "Manse"],
  [3, 12, 30, 6, 0, 1, K, 0, 0, 501, "Manse"],
].map(purku);

test("suodatus: tilannekansio (2 = 2 ja 1–2, T = takatilanteet), palot, lyönti, vaihe, lyöjä, vastustaja", () => {
  assert.equal(suodata(rivit, { kansio: "2" }).length, 1);
  assert.equal(suodata(rivit, { kansio: "T" }).length, 1);
  assert.equal(suodata(rivit, { palot: 0 }).length, 3);
  assert.equal(suodata(rivit, { lyonti: 1 }).length, 3);
  assert.equal(suodata(rivit, { vaihe: "r" }).length, 4);
  assert.equal(suodata(rivit, { lyoja: 2 }).length, 2);
  assert.equal(suodata(rivit, { vastustaja: "Manse" }).length, 2);
  const laiton = purku([4, 0, 90, 0, 0, 1, 2, 0, 0, 500, "IPV"]);
  assert.equal(suodata([...rivit, laiton], { laittomat: false }).length, 5);
  assert.equal(suodata([...rivit, laiton], {}).length, 6);
});

test("ruudukko: osuus laatikoittain ja vaihto-% (kunnari, juoksu ja kärkilyönti onnistuivat)", () => {
  const r = ruudukko(rivit);
  assert.equal(r.n, 5);
  assert.equal(r.laatikot[1].n, 2);
  assert.equal(r.laatikot[1].osuus, 40);
  assert.equal(r.laatikot[1].vaihto, 50);
  assert.equal(r.laatikot[5].vaihto, 50);
  assert.equal(r.vaihto, 60);
  assert.equal(r.palo, 20);
  assert.equal(r.koppi, 20);
  assert.equal(r.laatikot[0].n, 0);
  assert.equal(r.laatikot[0].vaihto, null);
});

test("sarjan ruudukko YDINin sarja.json-koosteesta samoilla suodattimilla", () => {
  const nolla = () => Array(9).fill(0);
  const S = { r: [...Array(8)].map(() => [...Array(3)].map(() => [...Array(4)].map(() => [...Array(9)].map(nolla)))) };
  S.r[0][0][0][1][ET] = 6; S.r[0][0][0][1][PA] = 4; S.r[3][1][0][8][K] = 10;
  const a = sarjanRuudukko(S, { vaihe: "r" });
  assert.equal(a.n, 20); assert.equal(a.laatikot[1].osuus, 50); assert.equal(a.laatikot[1].vaihto, 60); assert.equal(a.vaihto, 80);
  assert.equal(sarjanRuudukko(S, { vaihe: "r", kansio: "0" }).n, 10);
  assert.equal(sarjanRuudukko(S, { vaihe: "r", kansio: "T", palot: 1 }).n, 10);
  assert.equal(sarjanRuudukko(S, { vaihe: "r", kansio: "T", palot: 0 }).n, 0);
  S.r[0][0][0][1][LA] = 5;
  assert.equal(sarjanRuudukko(S, { vaihe: "r" }).n, 25);
  assert.equal(sarjanRuudukko(S, { vaihe: "r", laittomat: false }).n, 20);
});

test("ryhmittäin: lyöjät tai vastustajat, eniten lyöntejä ensin", () => {
  const g = ryhmittain(rivit, (r) => r.lyoja);
  assert.deepEqual(g.map((x) => [x.avain, x.r.n]), [[1, 2], [2, 2], [3, 1]]);
  assert.deepEqual(ryhmittain(rivit, (r) => r.vastustaja).map((x) => x.avain), ["IPV", "Manse"]);
});
