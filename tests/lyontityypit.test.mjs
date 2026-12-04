import { test } from "node:test";
import assert from "node:assert/strict";
import { lajiKooste } from "../js/lyontityypit.js";

const PIENET = new Set(["pienet", "näpy", "ohitus", "pieni 1-raja", "pieni 2-raja"]);
const onPieni = (l) => PIENET.has(l.trim().toLowerCase());
const k = (laji, maara, pvm = "2026-12-01") => ({ laji, maara, pvm });

test("lajit ryhmitellään koviin ja pieniin samalla jaolla kuin missioissa", () => {
  const r = lajiKooste([k("Pomppu", 100), k("Kumura", 50), k("Näpy", 30), k("Pieni 2-raja", 20), k("pomppu ", 10)], onPieni);
  assert.equal(r.yht, 210);
  assert.equal(r.kovat.maara, 160);
  assert.equal(r.pienet.maara, 50);
  // sama laji eri kirjoitusasulla yhdistetään, suurin ensin
  assert.deepEqual(r.kovat.lajit.map((x) => [x.laji, x.maara]), [["Pomppu", 110], ["Kumura", 50]]);
  assert.deepEqual(r.pienet.lajit.map((x) => [x.laji, x.maara]), [["Näpy", 30], ["Pieni 2-raja", 20]]);
});

test("yleiset Kovat / Pienet -kirjaukset ovat erittelemättömiä, muut eriteltyjä", () => {
  const r = lajiKooste([k("Kovat", 300), k("Pomppu", 100), k("Pienet", 50), k("Ohitus", 50)], onPieni);
  assert.equal(r.eritelty, 150);
  assert.equal(Math.round(r.erittelyPct), 30);
  const kovat = r.kovat.lajit.find((x) => x.laji === "Kovat");
  assert.equal(kovat.erittelematon, true);
  assert.equal(r.kovat.lajit.find((x) => x.laji === "Pomppu").erittelematon, false);
});

test("aikaväli rajaa kirjaukset, tyhjä kooste ilman jakoa nollalla", () => {
  const r = lajiKooste([k("Pomppu", 100, "2026-10-01"), k("Pomppu", 40, "2026-12-01")], onPieni, "2026-11-01", "2026-12-31");
  assert.equal(r.yht, 40);
  const t = lajiKooste([], onPieni);
  assert.equal(t.yht, 0);
  assert.equal(t.erittelyPct, 0);
  assert.equal(t.kovat.pct, 0);
});
