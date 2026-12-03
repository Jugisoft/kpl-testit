import { test } from "node:test";
import assert from "node:assert/strict";
import { otteluArvo, jaksoArvo, tila, suuntaus, muotoile, TUNNUSLUVUT } from "../js/mittariydin.js";

// KPL–KeKi 10.5.2026 (pesistulokset.fi)
const keki = { runs: 10, runs_opponent: 3, homeruns: 0, homeruns_opponent: 0, pe_tries_b0: 22, pe_tries_b1: 14, pe_tries_b2: 17, pe_tries_b3: 22, pe_total_b0: 12, pe_total_b1: 9, pe_total_b2: 12, pe_total_b3: 9,
  pe_tries_b0_opponent: 16, pe_tries_b1_opponent: 15, pe_tries_b2_opponent: 17, pe_tries_b3_opponent: 12, pe_total_b0_opponent: 10, pe_total_b1_opponent: 9, pe_total_b2_opponent: 8, pe_total_b3_opponent: 3 };
const aa = { runs: 5, runs_opponent: 1, pe_tries_b0: 26, pe_tries_b1: 22, pe_tries_b2: 14, pe_tries_b3: 14, pe_total_b0: 15, pe_total_b1: 9, pe_total_b2: 9, pe_total_b3: 5,
  pe_tries_b0_opponent: 22, pe_tries_b1_opponent: 23, pe_tries_b2_opponent: 11, pe_tries_b3_opponent: 7, pe_total_b0_opponent: 11, pe_total_b1_opponent: 8, pe_total_b2_opponent: 6, pe_total_b3_opponent: 1 };

test("ottelun arvot", () => {
  assert.equal(otteluArvo("kl0", keki).arvo.toFixed(1), "54.5");
  assert.equal(otteluArvo("kl", keki).arvo.toFixed(1), "56.0");   // 42/75
  assert.equal(otteluArvo("juoksutVastaan", keki).arvo, 3);
  assert.equal(otteluArvo("torjunta", keki).arvo.toFixed(1), "50.0"); // (60-30)/60
  assert.equal(otteluArvo("vkl3", keki).yrit, 12);
  assert.equal(otteluArvo("tuntematon", keki), null);
});

test("jakson prosentti on painotettu, ei keskiarvojen keskiarvo", () => {
  const j = jaksoArvo("kl0", [keki, aa]);
  assert.equal(j.onn, 27); assert.equal(j.yrit, 48); assert.equal(j.arvo.toFixed(2), "56.25");
  assert.equal(jaksoArvo("juoksut", [keki, aa]).arvo, 7.5);
  assert.equal(jaksoArvo("kl0", []), null);
});

test("tila tavoitteeseen", () => {
  assert.equal(tila(56, 55, "suurempi"), "hyva");
  assert.equal(tila(53, 55, "suurempi"), "lahella");
  assert.equal(tila(50, 55, "suurempi"), "heikko");
  assert.equal(tila(3, 4, "pienempi", "maara"), "hyva");
  assert.equal(tila(4.3, 4, "pienempi", "maara"), "lahella");
  assert.equal(tila(6, 4, "pienempi", "maara"), "heikko");
  assert.equal(tila(50, null, "suurempi"), null);
  assert.equal(tila(50, 55, "suurempi", "pros", 6), "lahella");   // valmennuksen oma lähellä-raja
  assert.equal(tila(53, 55, "suurempi", "pros", 1), "heikko");
});

test("suuntaus ja muotoilu", () => {
  assert.equal(suuntaus([1, 2, 3], "suurempi"), null);
  assert.deepEqual(suuntaus([50, 50, 50, 50, 60, 60, 60, 60], "suurempi"), { ero: 10, parempi: true });
  assert.equal(suuntaus([5, 5, 3, 3], "pienempi").parempi, true);
  assert.equal(muotoile(56.25, "pros"), "56,3 %");
  assert.equal(muotoile(7.5, "maara"), "7,5");
  assert.equal(muotoile(null, "pros"), "–");
  for (const t of Object.values(TUNNUSLUVUT)) assert.ok(["suurempi", "pienempi"].includes(t.suunta));
});
