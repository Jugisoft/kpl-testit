import { test } from "node:test";
import assert from "node:assert/strict";
import { haeSivuittain } from "../js/sivutus.js";

// Supabase (PostgREST) palauttaa enintään 1000 riviä kerralla, vaikka pyydettäisiin enemmän.
function palvelin(n) {
  const rivit = [...Array(n)].map((_, i) => ({ id: i + 1 }));
  return (alku, loppu) => Promise.resolve({ data: rivit.slice(alku, Math.min(loppu + 1, alku + 1000)), error: null });
}

test("hakee kaikki rivit, kun niitä on yli 1000 (esim. PSU:n 1057 lyöntikirjausta)", async () => {
  const r = await haeSivuittain(palvelin(1057));
  assert.equal(r.length, 1057);
  assert.equal(new Set(r.map((x) => x.id)).size, 1057);
});

test("tasan 1000 ja alle 1000 riviä", async () => {
  assert.equal((await haeSivuittain(palvelin(1000))).length, 1000);
  assert.equal((await haeSivuittain(palvelin(0))).length, 0);
  assert.equal((await haeSivuittain(palvelin(2500))).length, 2500);
});

test("virhe välitetään eteenpäin", async () => {
  await assert.rejects(() => haeSivuittain(() => Promise.resolve({ data: null, error: new Error("RLS") })), /RLS/);
});
