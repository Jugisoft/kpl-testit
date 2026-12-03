// Pelaajat-näkymän Tämä viikko -välilehti (3.12.2026, Jugi): puhdas logiikka ilman selain- tai tietokantariippuvuuksia.
// Testit: node --test tests/viikko.test.mjs. Valmennus näkee joukkueen kollektiivisesti tehdyt treenit ja tulevan viikon,
// jotta treenit voi suunnitella. Kuorma ja liikennevalot lasketaan kuten ennenkin (kuormaydin.js, huomioydin.js).
import { lisaaPv, osat } from "./kuormaydin.js";

export const viikonPaivat = (viikko) => [...Array(7)].map((_, i) => lisaaPv(viikko, i));

// Yhteiset treenit (Nimenhuuto tai MSU:n yhteinen ohjelma, taulu tapahtumat) viikon päiville.
// tila: tehty (ennen tätä päivää), tanaan, tulossa, peruttu. Perutut eivät ole suunniteltujen määrässä.
export function yhteisetTreenit(tapahtumat, viikko, tanaan) {
  const pv = viikonPaivat(viikko);
  const omat = (tapahtumat || []).filter((e) => e.pvm >= pv[0] && e.pvm <= pv[6]);
  const tila = (e) => (e.peruttu ? "peruttu" : e.pvm < tanaan ? "tehty" : e.pvm === tanaan ? "tanaan" : "tulossa");
  const paivat = pv.map((d) => ({
    pvm: d,
    tapahtumat: omat.filter((e) => e.pvm === d).sort((a, b) => (a.alku || "").localeCompare(b.alku || ""))
      .map((e) => ({ ...e, tila: tila(e), tyyppi: osat(e).osat[0]?.tyyppi || "laji" })),
  }));
  const voimassa = omat.filter((e) => !e.peruttu);
  return { paivat, suunniteltu: voimassa.length, tehty: voimassa.filter((e) => e.pvm < tanaan).length, peruttu: omat.length - voimassa.length };
}

// Nimenhuudon IN/OUT tapahtumittain ryhmän aktiivisista pelaajista: Map(uid → { in, out, merkitsematta })
export function ilmoittautumiset(ilmo, pelaajaIdt) {
  const ryhma = new Set(pelaajaIdt), out = new Map();
  for (const r of ilmo || []) {
    if (!ryhma.has(r.pelaaja_id)) continue;
    const x = out.get(r.uid) || { in: 0, out: 0, merkitsematta: 0 };
    if (r.tila === "IN") x.in++; else if (r.tila === "OUT") x.out++;
    out.set(r.uid, x);
  }
  for (const x of out.values()) x.merkitsematta = Math.max(0, ryhma.size - x.in - x.out);
  return out;
}

// Valmennuksen antamat ohjelmat (taulu ohjelma) viikon päiville: sama ohjelma samana päivänä yhdeksi riviksi,
// pelaajia = montako eri pelaajaa, koko = annettu koko ryhmälle. Päivättömät viikon rivit erikseen (viikolle).
export function ohjelmatPaivittain(rivit, viikko) {
  const pv = viikonPaivat(viikko);
  const kokoa = (lista) => {
    const m = new Map();
    for (const r of lista) {
      const k = r.otsikko || "Ohjelma";
      const x = m.get(k) || { otsikko: k, pelaajat: new Set(), koko: false };
      if (r.pelaaja_id) x.pelaajat.add(r.pelaaja_id); else x.koko = true;
      m.set(k, x);
    }
    return [...m.values()].map((x) => ({ otsikko: x.otsikko, pelaajia: x.pelaajat.size, koko: x.koko })).sort((a, b) => a.otsikko.localeCompare(b.otsikko, "fi"));
  };
  const viikon = (rivit || []).filter((r) => (r.paiva ? r.paiva >= pv[0] && r.paiva <= pv[6] : r.viikko === viikko));
  return {
    paivat: pv.map((d) => kokoa(viikon.filter((r) => r.paiva === d))),
    viikolle: kokoa(viikon.filter((r) => !r.paiva)),
    pelaajia: new Set(viikon.filter((r) => r.pelaaja_id).map((r) => r.pelaaja_id)).size,
  };
}

// Omatoimiset kirjaukset: montako eri pelaajaa kirjasi kunakin viikon päivänä
export function omatPaivittain(omat, viikko) {
  return viikonPaivat(viikko).map((d) => new Set((omat || []).filter((o) => o.pvm === d).map((o) => o.pelaaja_id)).size);
}
