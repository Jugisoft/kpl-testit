// Valmentajien huoneen mittarit (3.12.2026, Jugi): puhdas laskenta, ei DOM:ia eikä tietokantaa (testattava).
// Valmiit tunnusluvut lasketaan KPL:n ottelukohtaisista joukkuetilastoista (taulu kpl_ottelut, kentät kuten
// pesistulokset.fi:n joukkuetilastoissa). Termit pesistulokset.fi:n mukaan: KL% = kärkilyöntiprosentti,
// KL%0 = 0-tilanteessa kentälle pääsy, KL%1/KL%2 = 1-/2-tilanteen purku, KL%3 = kotiutus kolmospesältä.

const n = (d, k) => Number(d?.[k] ?? 0);
const kl = (d, s = "") => n(d, `pe_total_b0${s}`) + n(d, `pe_total_b1${s}`) + n(d, `pe_total_b2${s}`) + n(d, `pe_total_b3${s}`);
const kly = (d, s = "") => n(d, `pe_tries_b0${s}`) + n(d, `pe_tries_b1${s}`) + n(d, `pe_tries_b2${s}`) + n(d, `pe_tries_b3${s}`);
const pros = (onn, yrit) => ({ onn, yrit });              // prosenttimittari: summataan osoittaja ja nimittäjä
const maara = (arvo) => ({ arvo });                        // määrämittari ottelua kohden
// pistemittari (Juuso Ilander, Jugi 16.12.2026): jaot = tilanteiden määrät [2 p, 1 p, 0 p], arvo = pisteet / tilanne (0–2)
const piste = (d, k) => { const jaot = [2, 1, 0].map((p) => n(d, `p3_${k}_${p}`)); return { onn: 2 * jaot[0] + jaot[1], yrit: jaot[0] + jaot[1] + jaot[2], jaot }; };

// tyyppi "pros": arvo = 100 × onn / yrit (jakson arvo = summat, ei keskiarvojen keskiarvo); "maara": keskiarvo / ottelu; "piste": pisteet / tilanne
export const TUNNUSLUVUT = {
  kl: { nimi: "Kärkilyöntiprosentti (KL%)", lyh: "KL%", ryhma: "Sisäpeli", tyyppi: "pros", suunta: "suurempi", laske: (d) => pros(kl(d), kly(d)), kuvaus: "Onnistuneet kärkilyönnit / kärkilyöntiyritykset, kaikki tilanteet." },
  kl0: { nimi: "0-tilanteessa kentälle pääsy (KL%0)", lyh: "KL%0", ryhma: "Sisäpeli", tyyppi: "pros", suunta: "suurempi", laske: (d) => pros(n(d, "pe_total_b0"), n(d, "pe_tries_b0")), kuvaus: "Kenttäpesät tyhjinä lyöjä pääsee kentälle etenijäksi." },
  kl1: { nimi: "1-tilanteen purku (KL%1)", lyh: "KL%1", ryhma: "Sisäpeli", tyyppi: "pros", suunta: "suurempi", laske: (d) => pros(n(d, "pe_total_b1"), n(d, "pe_tries_b1")), kuvaus: "Kärkilyönti 1. pesältä: kärkietenijä ykköseltä kakkoselle." },
  kl2: { nimi: "2-tilanteen purku (KL%2)", lyh: "KL%2", ryhma: "Sisäpeli", tyyppi: "pros", suunta: "suurempi", laske: (d) => pros(n(d, "pe_total_b2"), n(d, "pe_tries_b2")), kuvaus: "Kärkilyönti 2. pesältä: kärkietenijä kakkoselta kolmoselle." },
  kl3: { nimi: "Kotiutus kolmospesältä (KL%3)", lyh: "KL%3", ryhma: "Sisäpeli", tyyppi: "pros", suunta: "suurempi", laske: (d) => pros(n(d, "pe_total_b3"), n(d, "pe_tries_b3")), kuvaus: "Kärkilyönti 3. pesältä: kärkietenijä kolmoselta kotiin." },
  juoksut: { nimi: "Juoksut / ottelu", lyh: "Juoksut", ryhma: "Sisäpeli", tyyppi: "maara", suunta: "suurempi", laske: (d) => maara(n(d, "runs")), kuvaus: "Tehdyt juoksut ottelussa (ilman kotiutuskilpailua)." },
  kunnarit: { nimi: "Kunnarit / ottelu", lyh: "Kunnarit", ryhma: "Sisäpeli", tyyppi: "maara", suunta: "suurempi", laske: (d) => maara(n(d, "homeruns")), kuvaus: "Kunnarit kappalemäärinä." },
  kolmostilanteet: { nimi: "Kolmostilanteet / ottelu", lyh: "3-tilanteet", ryhma: "Sisäpeli", tyyppi: "maara", suunta: "suurempi", laske: (d) => maara(n(d, "pe_tries_b3")), kuvaus: "Kotiutusyritykset kolmospesältä, eli kuinka usein päästään kotiutustilanteeseen." },
  juoksutVastaan: { nimi: "Juoksut vastaan / ottelu", lyh: "Vastaan", ryhma: "Ulkopeli", tyyppi: "maara", suunta: "pienempi", laske: (d) => maara(n(d, "runs_opponent")), kuvaus: "Vastustajan juoksut ottelussa." },
  torjunta: { nimi: "Kärkilyöntien torjunta-%", lyh: "Torjunta", ryhma: "Ulkopeli", tyyppi: "pros", suunta: "suurempi", laske: (d) => pros(kly(d, "_opponent") - kl(d, "_opponent"), kly(d, "_opponent")), kuvaus: "Vastustajan epäonnistuneet kärkilyönnit / yritykset, kaikki tilanteet." },
  vkl0: { nimi: "Vastustajan 0-tilanteen kentälle pääsy", lyh: "Vast. KL%0", ryhma: "Ulkopeli", tyyppi: "pros", suunta: "pienempi", laske: (d) => pros(n(d, "pe_total_b0_opponent"), n(d, "pe_tries_b0_opponent")), kuvaus: "Kuinka usein vastustaja pääsee 0-tilanteessa kentälle." },
  vkl3: { nimi: "Vastustajan kotiutus kolmospesältä", lyh: "Vast. KL%3", ryhma: "Ulkopeli", tyyppi: "pros", suunta: "pienempi", laske: (d) => pros(n(d, "pe_total_b3_opponent"), n(d, "pe_tries_b3_opponent")), kuvaus: "Vastustajan kärkilyönnit 3. pesältä." },
  vkunnarit: { nimi: "Vastustajan kunnarit / ottelu", lyh: "Vast. kunnarit", ryhma: "Ulkopeli", tyyppi: "maara", suunta: "pienempi", laske: (d) => maara(n(d, "homeruns_opponent")), kuvaus: "Annetut kunnarit kappalemäärinä." },
  sisaPisteet: { nimi: "Vaihtotilanteen 3. lyönti, pisteet", lyh: "Sisäp. pisteet", ryhma: "Sisäpeli", tyyppi: "piste", suunta: "suurempi", laske: (d) => piste(d, "sisa"),
    selitteet: ["Keula etenee, ei paloa", "Keula etenee, takapalo", "Keula ei etene"],
    kuvaus: "Oma 3. lyönti, kun etenijä on ykkösellä, kakkosella tai molemmilla (kolmonen tyhjä). 2 p = keula etenee eikä tule paloa, 1 p = keula etenee mutta tulee takapalo, 0 p = keula ei etene (koppi, keulapalo, laiton tai jää pesälle). Kausi 2026: KPL 0,47, sarja 0,43, paras 0,58 (runkosarja)." },
  ulkoPisteet: { nimi: "1-tilanteen 3. lyönti vastaan, pisteet", lyh: "Ulkop. pisteet", ryhma: "Ulkopeli", tyyppi: "piste", suunta: "suurempi", laske: (d) => piste(d, "ulko"),
    selitteet: ["Keula pysäytetty", "Keula kakkoselle, takapalo", "Keula kakkoselle, ei paloa"],
    kuvaus: "Vastustajan 3. lyönti, kun etenijä on vain ykkösellä. 2 p = keula ei pääse kakkoselle (koppi, keulapalo, laiton tai jää ykköselle), 1 p = keula pääsee mutta tulee takapalo, 0 p = keula pääsee eikä tule paloa. Kausi 2026: KPL 1,53, sarja 1,50, paras 1,57 (runkosarja)." },
};
export const SUOSITUKSET = ["kl0", "kl3", "torjunta", "juoksutVastaan"];
export const PIENI_OTANTA = 10;   // alle 10 yritystä → merkitään näkyviin

// Yhden ottelun arvo { arvo, yrit? } tai null
export function otteluArvo(avain, data) {
  const t = TUNNUSLUVUT[avain];
  if (!t || !data) return null;
  const r = t.laske(data);
  if (t.tyyppi === "maara") return { arvo: r.arvo };
  if (!r.yrit) return null;
  return t.tyyppi === "piste" ? { arvo: r.onn / r.yrit, ...r } : { arvo: (100 * r.onn) / r.yrit, onn: r.onn, yrit: r.yrit };
}

// Jakson arvo usealta ottelulta: prosenteissa summat (painotettu), määrissä keskiarvo / ottelu
export function jaksoArvo(avain, datat) {
  const t = TUNNUSLUVUT[avain];
  if (!t || !datat.length) return null;
  if (t.tyyppi === "maara") return { arvo: datat.reduce((s, d) => s + t.laske(d).arvo, 0) / datat.length, ottelut: datat.length };
  if (t.tyyppi === "piste") {
    const jaot = [0, 0, 0]; let o = 0;
    for (const d of datat) { const r = t.laske(d); r.jaot.forEach((x, i) => (jaot[i] += x)); if (r.yrit) o++; }
    const yrit = jaot[0] + jaot[1] + jaot[2], onn = 2 * jaot[0] + jaot[1];
    return yrit ? { arvo: onn / yrit, onn, yrit, jaot, ottelut: o } : null;
  }
  let onn = 0, yrit = 0;
  for (const d of datat) { const r = t.laske(d); onn += r.onn; yrit += r.yrit; }
  return yrit ? { arvo: (100 * onn) / yrit, onn, yrit, ottelut: datat.length } : null;
}

// Omien (käsin kirjattujen) mittarien jaksoarvo: keskiarvo
export const keskiarvo = (arvot) => (arvot.length ? { arvo: arvot.reduce((s, x) => s + Number(x), 0) / arvot.length, ottelut: arvot.length } : null);

// Tila tavoitteeseen nähden. Lähellä = enintään 3 %-yksikköä (prosentit), 0,05 p (pisteet / tilanne) tai 10 % tavoitteesta (määrät) huonompi.
export const oletusLahella = (tavoite, tyyppi) => (tyyppi === "pros" ? 3 : tyyppi === "piste" ? 0.05 : Math.max(0.5, Math.abs(Number(tavoite)) * 0.1));
export function tila(arvo, tavoite, suunta, tyyppi = "pros", raja = null) {
  if (arvo == null || tavoite == null || tavoite === "") return null;
  const ero = suunta === "pienempi" ? Number(tavoite) - arvo : arvo - Number(tavoite);
  if (ero >= 0) return "hyva";
  const lahella = raja == null || raja === "" ? oletusLahella(tavoite, tyyppi) : Number(raja);
  return -ero <= lahella + 1e-9 ? "lahella" : "heikko";
}
export const TILA_TEKSTI = { hyva: "Tavoitteessa", lahella: "Lähellä", heikko: "Jäljessä" };

// Suunta: viimeisten <jakso> ottelun keskiarvo vs. sitä edeltävät yhtä monta (vähintään 2 + 2). Palauttaa erotuksen tai null.
export function suuntaus(sarja, suunta, jakso = 4) {
  const j = Math.max(2, jakso);
  if (sarja.length < 4) return null;
  const k = Math.min(j, Math.floor(sarja.length / 2));
  const ka = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const ero = ka(sarja.slice(-k)) - ka(sarja.slice(-2 * k, -k));
  return { ero, parempi: suunta === "pienempi" ? ero < 0 : ero > 0 };
}

export function muotoile(arvo, tyyppi, yksikko) {
  if (arvo == null || Number.isNaN(arvo)) return "–";
  if (tyyppi === "piste") return arvo.toLocaleString("fi-FI", { maximumFractionDigits: 2, minimumFractionDigits: 2 });
  const s = tyyppi === "pros" ? arvo.toLocaleString("fi-FI", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : arvo.toLocaleString("fi-FI", { maximumFractionDigits: 1 });
  return tyyppi === "pros" ? `${s} %` : yksikko ? `${s} ${yksikko}` : s;
}
