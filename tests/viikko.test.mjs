import { test } from "node:test";
import assert from "node:assert/strict";
import { viikonPaivat, yhteisetTreenit, ilmoittautumiset, ohjelmatPaivittain, omatPaivittain } from "../js/viikkoydin.js";

const VK = "2026-11-30"; // maanantai

test("viikon päivät ma–su", () => {
  const p = viikonPaivat(VK);
  assert.equal(p.length, 7);
  assert.equal(p[0], "2026-11-30");
  assert.equal(p[6], "2026-12-06");
});

test("yhteiset treenit: tehty, tänään, tulossa, perutut erikseen", () => {
  const e = [
    { uid: "a", pvm: "2026-11-30", otsikko: "Laji klo 17.00-18.30", alku: "17:00" },
    { uid: "b", pvm: "2026-12-02", otsikko: "Sali", alku: "18:00" },
    { uid: "c", pvm: "2026-12-03", otsikko: "Laji", peruttu: true },
    { uid: "d", pvm: "2026-12-05", otsikko: "Ottelu vs. KPL B" },
    { uid: "x", pvm: "2026-12-08", otsikko: "Seuraava viikko" },
  ];
  const y = yhteisetTreenit(e, VK, "2026-12-02");
  assert.equal(y.suunniteltu, 3);   // peruttu ja seuraavan viikon tapahtuma eivät ole mukana
  assert.equal(y.tehty, 1);         // vain ennen tätä päivää pidetty
  assert.equal(y.peruttu, 1);
  assert.equal(y.paivat[0].tapahtumat[0].tila, "tehty");
  assert.equal(y.paivat[2].tapahtumat[0].tila, "tanaan");
  assert.equal(y.paivat[5].tapahtumat[0].tila, "tulossa");
  assert.equal(y.paivat[5].tapahtumat[0].tyyppi, "peli");
  assert.equal(y.paivat[3].tapahtumat[0].tila, "peruttu");
  assert.equal(y.paivat[1].tapahtumat.length, 0);
});

test("ilmoittautumiset: IN, OUT ja merkitsemättä aktiivisista pelaajista", () => {
  const ilmo = [
    { pelaaja_id: "p1", uid: "a", tila: "IN" },
    { pelaaja_id: "p2", uid: "a", tila: "OUT" },
    { pelaaja_id: "p9", uid: "a", tila: "IN" },   // ei ryhmän pelaaja → ei lasketa
    { pelaaja_id: "p1", uid: "b", tila: "IN" },
  ];
  const r = ilmoittautumiset(ilmo, ["p1", "p2", "p3"]);
  assert.deepEqual(r.get("a"), { in: 1, out: 1, merkitsematta: 1 });
  assert.deepEqual(r.get("b"), { in: 1, out: 0, merkitsematta: 2 });
  assert.equal(r.get("zz"), undefined);
});

test("valmennuksen ohjelmat päivittäin: pelaajat lasketaan kerran per ohjelma", () => {
  const rivit = [
    { pelaaja_id: "p1", paiva: "2026-12-01", otsikko: "Voima 1" },
    { pelaaja_id: "p2", paiva: "2026-12-01", otsikko: "Voima 1" },
    { pelaaja_id: "p2", paiva: "2026-12-01", otsikko: "Voima 1" },
    { pelaaja_id: "p1", paiva: "2026-12-01", otsikko: "Hyppelyt" },
    { pelaaja_id: null, joukkue_id: 1, paiva: "2026-12-03", otsikko: "Kuminauhat" },
    { pelaaja_id: "p1", paiva: "2026-12-09", otsikko: "Seuraava viikko" },
    { pelaaja_id: "p1", paiva: null, viikko: VK, otsikko: "Viikon tehtävä" },
  ];
  const r = ohjelmatPaivittain(rivit, VK);
  assert.deepEqual(r.paivat[1], [{ otsikko: "Hyppelyt", pelaajia: 1, koko: false }, { otsikko: "Voima 1", pelaajia: 2, koko: false }]);
  assert.deepEqual(r.paivat[3], [{ otsikko: "Kuminauhat", pelaajia: 0, koko: true }]);
  assert.equal(r.paivat[2].length, 0);
  assert.deepEqual(r.viikolle, [{ otsikko: "Viikon tehtävä", pelaajia: 1, koko: false }]);
  assert.equal(r.pelaajia, 2);
});

test("omatoimiset päivittäin: kirjanneiden pelaajien määrä", () => {
  const omat = [
    { pelaaja_id: "p1", pvm: "2026-11-30" }, { pelaaja_id: "p1", pvm: "2026-11-30" },
    { pelaaja_id: "p2", pvm: "2026-11-30" }, { pelaaja_id: "p2", pvm: "2026-12-04" },
    { pelaaja_id: "p3", pvm: "2026-11-29" },
  ];
  assert.deepEqual(omatPaivittain(omat, VK), [2, 0, 0, 0, 1, 0, 0]);
});
