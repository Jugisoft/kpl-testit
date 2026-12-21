// Kehitys vuosittain (21.12.2026): puhdas apufunktio – ei DOM:ia eikä tietokantaa, testit tests/vuositaulukko.test.mjs.
// Vuosi = kalenterivuosi, ikä = vuosi – syntymävuosi. Solussa vuoden paras tulos, muutos edelliseen
// vuoteen, jolta testistä on tulos (ero > 0 = parani, pienempi parempi käännetty), ja oma ennätys.

/**
 * @param rivit [{ testi, pvm, arvo }] yhden pelaajan kerran parhaat
 * @param testit { koodi: { pienempi_parempi, desimaalit, jarjestys } }
 * @param syntymavuosi numero tai null
 * @param vali [ensimmäinen, viimeinen] vuosi: välin tyhjätkin vuodet tulevat riveiksi (solut {}), tai null
 * @returns { sarakkeet: [koodi], vuodet: [{ vuosi, ika, solut: { koodi: { arvo, muutos, ero, edellinen, ennatys } } }] }
 */
export function vuositaulukko(rivit, testit, syntymavuosi = null, vali = null) {
  const parhaat = new Map(); // testi -> Map(vuosi -> paras)
  for (const { testi, pvm, arvo } of rivit) {
    const T = testit[testi];
    if (!T || arvo == null || Number.isNaN(arvo)) continue;
    const v = +pvm.slice(0, 4);
    const m = parhaat.get(testi) || parhaat.set(testi, new Map()).get(testi);
    const vanha = m.get(v);
    if (vanha == null || (T.pienempi_parempi ? arvo < vanha : arvo > vanha)) m.set(v, arvo);
  }
  const sarakkeet = [...parhaat.keys()].sort((a, b) => testit[a].jarjestys - testit[b].jarjestys || a.localeCompare(b));
  const vuodet = new Map();
  const riviV = (v) => vuodet.get(v) || vuodet.set(v, { vuosi: v, ika: syntymavuosi ? v - syntymavuosi : null, solut: {} }).get(v);
  if (vali) for (let v = vali[0]; v <= vali[1]; v++) riviV(v);
  for (const t of sarakkeet) {
    const T = testit[t], m = parhaat.get(t), tarkkuus = 10 ** (T.desimaalit ?? 2);
    const pyor = (x) => Math.round(x * tarkkuus) / tarkkuus;
    const huippu = pyor((T.pienempi_parempi ? Math.min : Math.max)(...m.values()));
    let edellinen = null;
    for (const v of [...m.keys()].sort((a, b) => a - b)) {
      const arvo = pyor(m.get(v));
      const muutos = edellinen ? pyor(arvo - edellinen.arvo) : null;
      riviV(v).solut[t] = { arvo, muutos, ero: muutos == null ? null : T.pienempi_parempi ? 0 - muutos : muutos, edellinen: edellinen?.vuosi ?? null, ennatys: m.size > 1 && arvo === huippu };
      edellinen = { vuosi: v, arvo };
    }
  }
  return { sarakkeet, vuodet: [...vuodet.values()].sort((a, b) => a.vuosi - b.vuosi) };
}
