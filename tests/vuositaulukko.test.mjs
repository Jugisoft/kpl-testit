// Aja: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { vuositaulukko } from "../js/vuositaulukkoydin.js";

const T = { juoksu: { pienempi_parempi: true, desimaalit: 2, jarjestys: 1 }, veto: { pienempi_parempi: false, desimaalit: 1, jarjestys: 2 } };
const r = (testi, pvm, arvo) => ({ testi, pvm, arvo });

test("vuoden paras, ikä, muutos ja ennätys (pienempi parempi)", () => {
  const { sarakkeet, vuodet } = vuositaulukko([r("juoksu", "2025-03-01", 4.4), r("juoksu", "2025-11-01", 4.3), r("juoksu", "2026-03-01", 4.18)], T, 2009);
  assert.deepEqual(sarakkeet, ["juoksu"]);
  assert.deepEqual(vuodet.map((v) => [v.vuosi, v.ika]), [[2025, 16], [2026, 17]]);
  assert.deepEqual(vuodet[0].solut.juoksu, { arvo: 4.3, muutos: null, ero: null, edellinen: null, ennatys: false });
  assert.deepEqual(vuodet[1].solut.juoksu, { arvo: 4.18, muutos: -0.12, ero: 0.12, edellinen: 2025, ennatys: true });
});

test("välivuosi: muutos lasketaan edelliseen tulokseen", () => {
  const { vuodet } = vuositaulukko([r("veto", "2023-03-01", 60), r("juoksu", "2024-03-01", 4.5), r("veto", "2026-03-01", 55)], T, 2009);
  assert.equal(vuodet[1].solut.veto, undefined);
  assert.deepEqual(vuodet[2].solut.veto, { arvo: 55, muutos: -5, ero: -5, edellinen: 2023, ennatys: false });
  assert.equal(vuodet[0].solut.veto.ennatys, true);
});

test("yhden vuoden testi: ei ennätyskorostusta; tuntematon testi ja syntymävuosi", () => {
  const { sarakkeet, vuodet } = vuositaulukko([r("veto", "2026-03-01", 60), r("muu", "2026-03-01", 1), r("juoksu", "2026-03-01", null)], T);
  assert.deepEqual(sarakkeet, ["veto"]);
  assert.equal(vuodet[0].solut.veto.ennatys, false);
  assert.equal(vuodet[0].ika, null);
  assert.deepEqual(vuositaulukko([], T), { sarakkeet: [], vuodet: [] });
});

test("väli: tyhjät vuodet näkyvät riveinä, muutos lasketaan niiden yli", () => {
  const { vuodet } = vuositaulukko([r("juoksu", "2024-03-01", 4.3), r("juoksu", "2026-03-01", 4.2)], T, 2008, [2023, 2026]);
  assert.deepEqual(vuodet.map((v) => v.ika), [15, 16, 17, 18]);
  assert.deepEqual(vuodet[2].solut, {});
  assert.equal(vuodet[3].solut.juoksu.edellinen, 2024);
});
