// 4.12.2026: Supabase (PostgREST) palauttaa yhdellä haulla enintään 1000 riviä – .limit(5000) ei ohita rajaa, vaan
// ylimenevät rivit jäävät hiljaa pois. Tämä hakee rivit sivuittain, kunnes kaikki on saatu.
// sivu(alku, loppu) tekee yhden haun (.range(alku, loppu)) vakaalla järjestyksellä ja palauttaa { data, error }.
// Testit: node --test tests/sivutus.test.mjs
export const SIVU = 1000;
export async function haeSivuittain(sivu) {
  const kaikki = [];
  for (let alku = 0; ; alku += SIVU) {
    const { data, error } = await sivu(alku, alku + SIVU - 1);
    if (error) throw error;
    kaikki.push(...(data || []));
    if (!data || data.length < SIVU) return kaikki;
  }
}
