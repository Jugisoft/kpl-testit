// Lyöntipäiväkirja (16.10.2026): pelaajan oma setti. Missiot (esim. 2000 pomppua talvikaudella) ja
// kirjaukset (laji + määrä). Pelaaja näkee ja muokkaa vain omiaan, valmentajat seuraavat kaikkia.
import { sb, tila } from "../db.js";
import { $, $$, esc, pvm, ilmoita, palkki } from "../util.js";
import { lataaNimet, kirjoittajanNimi } from "../keskus.js";
import { PROFIILIT } from "../kuormaydin.js";
import { lajiKooste } from "../lyontityypit.js";

// 14.11.2026: pääluokat Pienet ja Kovat korvaavat erittelemättömät
const KAIKKI = "Kaikki lyönnit";   // missio, johon lasketaan kaikki lajit
const PIENET_LAJI = "Pienet";
const KOVAT_LAJI = "Kovat";
const PIENET_TARKEMMAT = ["Näpy", "Ohitus", "Pieni 1-raja", "Pieni 2-raja"];
const KOVAT_TARKEMMAT = ["Pomppu", "Vaakamaila", "Keskipieni", "Rajakova 1-raja", "Rajakova 2-raja", "Kumura", "Saumaveto", "Ilmasauma", "Viistari/pystäri", "Koppi"];
const LAJIT = [PIENET_LAJI, KOVAT_LAJI, ...PIENET_TARKEMMAT, ...KOVAT_TARKEMMAT];
const PIENET = new Set([PIENET_LAJI.toLowerCase(), ...PIENET_TARKEMMAT.map((l) => l.toLowerCase())]);
const onPieni = (laji) => PIENET.has(laji.trim().toLowerCase());
// 18.11.2026 (Niko H.): Kovat- ja Pienet-missioon lasketaan myös tarkemmat lajit samalla jaolla kuin
// viikkopylväissä (pieni = Pienet + PIENET_TARKEMMAT, kaikki muu = kova). Muut missiot: sama laji.
function kuuluuMissioon(mLaji, kLaji) {
  if (sama(mLaji, KAIKKI)) return true;
  // 26.11.2026 (Jugi): pienet ovat myös näpyjä → Näpy-missioon lasketaan kaikki pienet kuten Pienet-missioon
  if (sama(mLaji, PIENET_LAJI) || sama(mLaji, "Näpy")) return onPieni(kLaji);
  if (sama(mLaji, KOVAT_LAJI)) return !onPieni(kLaji);
  return sama(kLaji, mLaji);
}
const LISAYS = [10, 25, 50, 100];
const PAIVA = 864e5;

const oma = () => (tila.istunto?.user?.email || "").toLowerCase();
const tanaan = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Helsinki" });
const pv = (s) => new Date(s + "T12:00:00Z").getTime();
const lisaaPv = (s, n) => new Date(pv(s) + n * PAIVA).toISOString().slice(0, 10);
const sama = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const luku = (n) => Math.round(n).toLocaleString("fi-FI");
const maanantai = (s) => { const d = new Date(s + "T12:00:00Z"); return lisaaPv(s, -((d.getUTCDay() + 6) % 7)); };
function kaudenLoppu() { const t = tanaan(), y = +t.slice(0, 4), m = +t.slice(5, 7); return m >= 4 ? `${y + 1}-03-31` : `${y}-03-31`; }

let valittuLaji = null;
let monta = false;     // 6.11.2026: useita lajeja yhdellä kirjauksella (esim. 50 pomppua, 20 näpyä, 30 vaakamailaa)
let aikaTapa = "pv";   // "pv" = yksi päivä, "jakso" = ajanjakso (kirjataan jakson viimeiselle päivälle)
let maara = 0;

// Mission tila: tehty, odotettu tähän päivään mennessä, tahti
// 4.12.2026 (Jugi): harjoituskauden kokonaismäärä lasketaan tästä päivästä, 4 viikkoa erikseen
export const KAUSI_ALKU = "2026-10-01";
const KAUSI_TXT = "1.10. alkaen";

export function laske(m, kirjaukset) {
  const t = tanaan();
  const omat = kirjaukset.filter((k) => k.omistaja === m.omistaja && kuuluuMissioon(m.laji, k.laji) && k.pvm >= m.alku && k.pvm <= m.loppu);
  const tehty = omat.reduce((s, k) => s + k.maara, 0);
  const kesto = Math.max(1, (pv(m.loppu) - pv(m.alku)) / PAIVA + 1);
  const kulunut = Math.max(0, Math.min(kesto, (pv(t) - pv(m.alku)) / PAIVA + 1));
  const odotettu = (m.tavoite * kulunut) / kesto;
  const jaljella = Math.max(0, kesto - kulunut);
  const vk4 = omat.filter((k) => k.pvm > lisaaPv(t, -28)).reduce((s, k) => s + k.maara, 0);
  const vkTahti = vk4 / Math.min(4, Math.max(1, kulunut / 7));
  const tarvitaan = jaljella > 0 ? Math.max(0, m.tavoite - tehty) / Math.max(1, jaljella / 7) : 0;
  return { omat, tehty, odotettu, ero: tehty - odotettu, pct: (100 * tehty) / m.tavoite, jaljella, vkTahti, tarvitaan, valmis: tehty >= m.tavoite, paattynyt: t > m.loppu };
}

// Kertymäkaavio: toteutunut porraskäyrä vs. tasainen tavoitetahti
function kertyma(m, s) {
  const W = 560, H = 150, L = 40, R = 10, T = 10, B = 24;
  const x0 = pv(m.alku), x1 = pv(m.loppu) + PAIVA, ymax = Math.max(m.tavoite, s.tehty) * 1.05;
  const X = (d) => L + ((pv(d) - x0) / (x1 - x0)) * (W - L - R), Y = (v) => T + (1 - v / ymax) * (H - T - B);
  const paivat = [...new Set(s.omat.map((k) => k.pvm))].sort();
  let kum = 0, polku = `M${X(m.alku).toFixed(1)},${Y(0).toFixed(1)}`;
  for (const d of paivat) { polku += `H${X(d).toFixed(1)}`; kum += s.omat.filter((k) => k.pvm === d).reduce((a, k) => a + k.maara, 0); polku += `V${Y(kum).toFixed(1)}`; }
  const loppuX = X(tanaan() < m.loppu ? tanaan() : m.loppu);
  polku += `H${Math.max(loppuX, X(paivat.at(-1) || m.alku)).toFixed(1)}`;
  const kk = [];
  for (let d = m.alku.slice(0, 8) + "01"; d <= m.loppu; d = lisaaPv(d, 32).slice(0, 8) + "01") if (d >= m.alku) kk.push(d);
  const KK = ["tammi", "helmi", "maalis", "huhti", "touko", "kesä", "heinä", "elo", "syys", "loka", "marras", "joulu"];
  return `<svg class="ly-kertyma" viewBox="0 0 ${W} ${H}" role="img" aria-label="Kertymä: ${luku(s.tehty)} / ${luku(m.tavoite)}, tavoitetahti katkoviivalla">
    <line x1="${L}" x2="${W - R}" y1="${Y(m.tavoite)}" y2="${Y(m.tavoite)}" stroke="var(--line)" stroke-dasharray="2 4"/>
    <text x="${L - 6}" y="${Y(m.tavoite) + 4}" text-anchor="end" font-size="11" fill="var(--ink-3)">${luku(m.tavoite)}</text>
    <text x="${L - 6}" y="${Y(0) + 4}" text-anchor="end" font-size="11" fill="var(--ink-3)">0</text>
    <line x1="${L}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}" stroke="var(--line)"/>
    ${kk.map((d) => `<text x="${X(d)}" y="${H - 6}" font-size="11" fill="var(--ink-3)">${KK[+d.slice(5, 7) - 1]}</text>`).join("")}
    <line x1="${X(m.alku)}" y1="${Y(0)}" x2="${X(lisaaPv(m.loppu, 1))}" y2="${Y(m.tavoite)}" stroke="var(--ink-3)" stroke-width="1.5" stroke-dasharray="5 5"/>
    <path d="${polku}" fill="none" stroke="var(--kpl)" stroke-width="2.5" stroke-linejoin="round" style="filter:drop-shadow(0 0 4px rgba(245,168,0,.5))"/>
    ${tanaan() >= m.alku && tanaan() <= m.loppu ? `<line x1="${X(tanaan())}" x2="${X(tanaan())}" y1="${T}" y2="${Y(0)}" stroke="var(--ink-2)" stroke-width="1"/><text x="${X(tanaan()) + 4}" y="${T + 10}" font-size="11" fill="var(--ink-2)">tänään</text>` : ""}
  </svg>`;
}

function missioKortti(m, s, muokattava) {
  const tila2 = s.valmis ? `<span class="ly-tila hyva">Tavoite saavutettu</span>`
    : s.paattynyt ? `<span class="ly-tila heikko">Päättyi ${luku(m.tavoite - s.tehty)} lyöntiä vajaana</span>`
    : s.ero >= 0 ? `<span class="ly-tila hyva">${luku(s.ero)} edellä aikataulusta</span>`
    : `<span class="ly-tila heikko">${luku(-s.ero)} jäljessä aikataulusta</span>`;
  return `<article class="ly-missio paneeli">
    <div class="ly-m-paa">
      <div><h3>${esc(m.nimi || `${luku(m.tavoite)} × ${m.laji}`)}</h3><p class="pieni">${esc(m.laji)} · ${pvm(m.alku)}–${pvm(m.loppu)}</p></div>
      ${muokattava ? `<div class="rivi"><button class="btn ly-pieni" data-muokkaa-m="${m.id}" aria-expanded="false" title="Muuta aikaväliä tai tavoitetta">Muokkaa</button><button class="btn ly-pieni" data-arkistoi="${m.id}" title="Siirrä päättyneisiin">Arkistoi</button></div>` : ""}
    </div>
    ${muokattava ? `<form class="ly-m-muokkaa" data-mm="${m.id}" hidden>
      <label class="ly-kentta">Alkaa <input type="date" name="alku" value="${m.alku}" required></label>
      <label class="ly-kentta">Päättyy <input type="date" name="loppu" value="${m.loppu}" required></label>
      <label class="ly-kentta">Tavoite <input type="number" name="tavoite" min="1" value="${m.tavoite}" required inputmode="numeric"></label>
      <button class="btn ensisij ly-pieni">Tallenna</button>
      <p class="pieni">Aikaisempi alkupäivä ottaa mukaan jo kirjatut lyönnit siitä päivästä alkaen.</p></form>` : ""}
    <div class="ly-m-luvut">
      <div><span class="ly-iso num">${luku(s.tehty)}</span><span class="ly-yks">/ ${luku(m.tavoite)}</span></div>
      <div class="ly-pct num">${Math.floor(s.pct)} %</div>
    </div>
    ${palkki(s.pct)}
    <div class="ly-m-ala">${tila2}${!s.valmis && !s.paattynyt ? `<span class="pieni">Tahti 4 vk: <b class="num">${luku(s.vkTahti)}</b>/vk · tarvitaan <b class="num">${luku(s.tarvitaan)}</b>/vk</span>` : ""}</div>
    ${kertyma(m, s)}
  </article>`;
}

function viikkoPylvaat(kirjaukset) {
  const nyt = maanantai(tanaan()), vkt = Array.from({ length: 12 }, (_, i) => lisaaPv(nyt, -7 * (11 - i)));
  const sum = vkt.map((v) => kirjaukset.filter((k) => k.pvm >= v && k.pvm < lisaaPv(v, 7)));
  const max = Math.max(1, ...sum.map((a) => a.reduce((s, k) => s + k.maara, 0)));
  return `<div class="ly-viikot" role="img" aria-label="Lyönnit viikoittain, 12 viikkoa">${sum.map((a, i) => {
    const n = a.reduce((s, k) => s + k.maara, 0);
    const pienet = a.filter((k) => onPieni(k.laji)).reduce((s, k) => s + k.maara, 0);
    const kovat = n - pienet;
    const lajeittain = Object.entries(a.reduce((o, k) => ((o[k.laji] = (o[k.laji] || 0) + k.maara), o), {})).map(([l, x]) => `${l} ${x}`).join(", ");
    const h = n ? Math.max(4, (100 * n) / max) : 0;
    const pPct = n ? (100 * pienet) / n : 0;
    const kPct = n ? (100 * kovat) / n : 0;
    return `<div class="ly-vk${i === 11 ? " nyt" : ""}" title="Viikko alkaen ${pvm(vkt[i])}: ${n} lyöntiä\nKovat ${kovat} (${n ? Math.round(kPct) : 0} %)\nPienet ${pienet} (${n ? Math.round(pPct) : 0} %)${lajeittain ? "\n" + lajeittain : ""}">
      <span class="ly-vk-n num">${n || ""}</span><div class="ly-vk-p" style="height:${h}%">${kovat ? `<span class="ly-vk-kovat" style="height:${kPct}%"><i>${kovat}</i></span>` : ""}${pienet ? `<span class="ly-vk-pienet" style="height:${pPct}%"><i>${pienet}</i></span>` : ""}</div><span class="ly-vk-l">${+vkt[i].slice(8, 10)}.${+vkt[i].slice(5, 7)}.</span></div>`;
  }).join("")}</div>
  ${(() => {
    const yht = sum.flat().reduce((s, k) => s + k.maara, 0);
    const pn = sum.flat().filter((k) => onPieni(k.laji)).reduce((s, k) => s + k.maara, 0);
    const kv = yht - pn;
    const kP = yht ? Math.round(100 * kv / yht) : 0;
    const pP = yht ? Math.round(100 * pn / yht) : 0;
    // Viikkotaulukko: vain viikot joilla dataa, uusin ensin
    const rivit = sum.map((a, i) => {
      const n = a.reduce((s, k) => s + k.maara, 0);
      if (!n) return "";
      const p = a.filter((k) => onPieni(k.laji)).reduce((s, k) => s + k.maara, 0);
      const ko = n - p;
      const d = vkt[i];
      return `<tr${i === 11 ? ' class="ly-jt-nyt"' : ""}><td>${+d.slice(8, 10)}.${+d.slice(5, 7)}.</td><td class="num">${ko}</td><td class="num pieni">${n ? Math.round(100 * ko / n) : 0} %</td><td class="num">${p}</td><td class="num pieni">${n ? Math.round(100 * p / n) : 0} %</td><td class="num"><b>${n}</b></td></tr>`;
    }).reverse().filter(Boolean);
    return `<div class="ly-selite"><span class="ly-sel-kova"></span>Kovat <b>${kv}</b> (${kP} %) <span class="ly-sel-pieni"></span>Pienet <b>${pn}</b> (${pP} %)<span class="ly-sel-yht">Yhteensä <b>${yht}</b></span></div>
    ${rivit.length ? `<details class="ly-jakauma"><summary>Viikkojakauma</summary><table class="ly-jt"><thead><tr><th>Vko</th><th colspan="2">Kovat</th><th colspan="2">Pienet</th><th>Yht</th></tr></thead><tbody>${rivit.join("")}<tr class="ly-jt-yht"><td>12 vk</td><td class="num">${kv}</td><td class="num pieni">${kP} %</td><td class="num">${pn}</td><td class="num pieni">${pP} %</td><td class="num"><b>${yht}</b></td></tr></tbody></table></details>` : ""}`;
  })()}`;
}

// 4.12.2026 (Jugi): lyöntityyppien kooste – lajeittainen jakauma, vaikka lajille ei olisi missiota.
// Kovat / pienet samalla jaolla kuin missioissa ja viikkopylväissä. Jakso muistetaan sivujen välillä.
// 22.12.2026 (Jugi): oletuksena koko syys-/talvikausi 1.10. alkaen
const TYYPPIJAKSOT = [["4vk", "4 viikkoa"], ["12vk", "12 viikkoa"], ["kausi", "Kausi 1.10. alkaen"], ["kaikki", "Kaikki"]];
let tyyppiJakso = "kausi";
const tyyppiAlku = (j) => (j === "4vk" ? lisaaPv(tanaan(), -27) : j === "12vk" ? lisaaPv(maanantai(tanaan()), -77) : j === "kausi" ? KAUSI_ALKU : "");
const jaksoNimi = () => (TYYPPIJAKSOT.find(([k]) => k === tyyppiJakso) || [, ""])[1];
function lyontityypit(kirjaukset, otsikko = "Lyöntityypit", selite = "") {
  const r = lajiKooste(kirjaukset, onPieni, tyyppiAlku(tyyppiJakso));
  const max = Math.max(1, ...[...r.kovat.lajit, ...r.pienet.lajit].map((x) => x.maara));
  const ryhma = (nimi, g, luokka) => `<div class="ly-tr ${luokka}">
    <h3><span class="${luokka === "ly-tr-kova" ? "ly-sel-kova" : "ly-sel-pieni"}" aria-hidden="true"></span>${nimi} <b class="num">${luku(g.maara)}</b> <small>${Math.round(g.pct)} %</small></h3>
    ${g.lajit.length ? `<ul>${g.lajit.map((x) => `<li${x.erittelematon ? ' class="ly-tr-yleinen"' : ""}>
      <span class="ly-tr-nimi">${esc(x.laji)}${x.erittelematon ? "<small>erittelemättä</small>" : ""}</span>
      <span class="ly-tr-palkki" aria-hidden="true"><i style="width:${(100 * x.maara) / max}%"></i></span>
      <b class="num">${luku(x.maara)}</b><small class="num">${Math.round(x.pct)} %</small></li>`).join("")}</ul>` : `<p class="pieni">Ei kirjauksia.</p>`}
  </div>`;
  return `<section class="ly-tyypit" data-tyypit>
    <div class="ly-tyypit-paa"><h2>${esc(otsikko)}</h2>
      <div class="ly-aika" role="group" aria-label="Jakso">${TYYPPIJAKSOT.map(([k, n]) => `<button type="button" class="chip" data-tjakso="${k}" aria-pressed="${tyyppiJakso === k}">${n}</button>`).join("")}</div></div>
    ${r.yht ? `<p class="pieni ly-tyypit-ala">${selite ? `${esc(selite)} · ` : ""}<b class="num">${luku(r.yht)}</b> lyöntiä · lajeittain eritelty <b class="num">${Math.round(r.erittelyPct)} %</b>${r.erittelyPct < 100 ? " (loput kirjattu pelkkinä Kovat / Pienet)" : ""}</p>
    <div class="ly-tyypit-grid">${ryhma("Kovat", r.kovat, "ly-tr-kova")}${ryhma("Pienet ja näpyt", r.pienet, "ly-tr-pieni")}</div>`
    : `<p class="tyhja">Ei kirjattuja lyöntejä tällä jaksolla.</p>`}
  </section>`;
}
function kytkeTyypit(juuri, kirjaukset, otsikko, selite) {
  const el = $("[data-tyypit]", juuri);
  if (!el) return;
  $$("[data-tjakso]", el).forEach((b) => (b.onclick = () => {
    tyyppiJakso = b.dataset.tjakso;
    el.outerHTML = lyontityypit(kirjaukset, otsikko, selite);
    kytkeTyypit(juuri, kirjaukset, otsikko, selite);
  }));
}

function historia(kirjaukset, muokattava) {
  const viim = [...kirjaukset].sort((a, b) => b.pvm.localeCompare(a.pvm) || b.luotu.localeCompare(a.luotu)).slice(0, 40);
  if (!viim.length) return `<p class="tyhja">Ei vielä kirjauksia.</p>`;
  return `<ul class="ly-hist">${viim.map((k) => `<li><span class="ly-h-pvm">${pvm(k.pvm)}</span><span class="ly-h-laji">${esc(k.laji)}${k.huomio ? `<small>${esc(k.huomio)}</small>` : ""}</span><span class="ly-h-maara num">${luku(k.maara)}</span>${muokattava ? `<button class="ly-poista" data-poista="${k.id}" aria-label="Poista kirjaus ${esc(k.laji)} ${k.maara}">✕</button>` : ""}</li>`).join("")}</ul>`;
}

// 3.12.2026: Supabase palauttaa enintään 1000 riviä kerralla (.limit(5000) ei ohita sitä). Seurannassa
// kaikkien pelaajien kirjauksia on yli 1000, jolloin vanhimmat jäivät pois ja missioluvut näkyivät
// pienempinä kuin pelaajan omassa päiväkirjassa. Haetaan kirjaukset sivuittain, kunnes kaikki on saatu.
const SIVU = 1000;
async function haeKirjaukset(email) {
  const kaikki = [];
  for (let alku = 0; ; alku += SIVU) {
    let q = sb.from("lyonti_kirjaukset").select("*").order("pvm", { ascending: false }).order("id", { ascending: true }).range(alku, alku + SIVU - 1);
    if (email) q = q.eq("omistaja", email);
    const { data, error } = await q;
    if (error) throw error;
    kaikki.push(...data);
    if (data.length < SIVU) return kaikki;
  }
}

async function hae(email) {
  let qm = sb.from("lyonti_missiot").select("*").order("alku", { ascending: false });
  if (email) qm = qm.eq("omistaja", email);
  const [m, kirjaukset] = await Promise.all([qm, haeKirjaukset(email)]);
  if (m.error) throw m.error;
  return { missiot: m.data, kirjaukset };
}

// 17.11.2026: seuranta myös PSU-valmennukselle; tietokanta (RLS) rajaa heille vain heille näkyvät pelaajat
const seuraa = () => tila.valmennus || tila.psu;
const valilehdet = (aktiivinen) => seuraa() ? `<div class="ly-tabit" role="tablist">
  <a href="#/lyonnit" role="tab" aria-selected="${aktiivinen === "oma"}">Oma päiväkirja</a>
  <a href="#/lyonnit/seuranta" role="tab" aria-selected="${aktiivinen === "seuranta"}">Seuranta</a></div>` : "";

export async function nayta(main, osa, kenen) {
  await lataaNimet();
  if (osa === "seuranta") return seuranta(main);
  if (osa === "p" && kenen) return paivakirja(main, decodeURIComponent(kenen).toLowerCase(), false);
  return paivakirja(main, oma(), true);
}

async function paivakirja(main, email, muokattava) {
  if (!muokattava && !seuraa()) { location.hash = "#/lyonnit"; return; }
  const { missiot, kirjaukset } = await hae(email);
  const aktiiviset = missiot.filter((m) => !m.arkistoitu);
  const arkisto = missiot.filter((m) => m.arkistoitu);
  const kaytetyt = [...new Set([...aktiiviset.map((m) => m.laji), ...kirjaukset.map((k) => k.laji)])];
  const lajit = [...LAJIT, ...kaytetyt.filter((l) => !LAJIT.some((x) => sama(x, l)))];
  if (!valittuLaji || !lajit.some((l) => sama(l, valittuLaji))) valittuLaji = aktiiviset[0]?.laji || null;
  const t = tanaan(), vk = maanantai(t);
  const tamaVk = kirjaukset.filter((k) => k.pvm >= vk).reduce((s, k) => s + k.maara, 0);
  const kausi = kirjaukset.filter((k) => k.pvm >= KAUSI_ALKU).reduce((s, k) => s + k.maara, 0);
  const vk4yht = kirjaukset.filter((k) => k.pvm > lisaaPv(t, -28)).reduce((s, k) => s + k.maara, 0);
  const nimi = muokattava ? "" : kirjoittajanNimi(email) || email;

  main.innerHTML = `
    ${valilehdet(muokattava ? "oma" : "")}
    <div class="ly-otsikko"><div>
      <h1>${muokattava ? "Lyöntipäiväkirja" : esc(nimi)}</h1>
      <p class="ingressi">${muokattava ? "Oma lyöntisi: kirjaa laji ja määrä, lyöt sitten yhteisissä treeneissä tai omalla ajalla. Missio näyttää, missä mennään." : `Lyöntipäiväkirja · vain luku${tila.valmennus ? ` · <a href="#/lyonnit/seuranta">takaisin seurantaan</a>` : ""}`}</p></div>
      <div class="ly-yht"><div><span class="num">${luku(tamaVk)}</span><small>tällä viikolla</small></div><div><span class="num">${luku(vk4yht)}</span><small>4 viikkoa</small></div><div><span class="num">${luku(kausi)}</span><small>${KAUSI_TXT}</small></div></div>
    </div>

    ${muokattava ? `<form id="ly-kirjaus" class="paneeli ly-kirjaus">
      <div class="ly-kirjaus-paa"><h2>Kirjaa lyönnit</h2>
        <div class="ly-aika" role="group" aria-label="Kirjaustapa">
          <button type="button" class="chip" data-monta="0" aria-pressed="${!monta}">Yksi laji</button>
          <button type="button" class="chip" data-monta="1" aria-pressed="${monta}">Useita lajeja</button></div></div>
      <div class="ly-monta" ${monta ? "" : "hidden"}>
        <div class="ly-monta-ruudukko">${lajit.map((l) => `<label class="ly-monta-rivi"><span>${esc(l)}</span><input type="number" inputmode="numeric" min="0" max="5000" placeholder="0" data-monta-laji="${esc(l)}" aria-label="${esc(l)}, määrä"></label>`).join("")}</div>
        <p class="ly-monta-yht">Yhteensä <b class="num" data-monta-yht>0</b> lyöntiä</p>
      </div>
      <div class="ly-yksi" ${monta ? "hidden" : ""}>
      <div class="ly-lajit" role="group" aria-label="Laji">${lajit.map((l) => `<button type="button" class="chip" data-laji="${esc(l)}" aria-pressed="${!!valittuLaji && sama(l, valittuLaji)}">${esc(l)}</button>`).join("")}</div>
      <div class="ly-maara">
        <button type="button" class="btn ly-pm" data-delta="-10" aria-label="Vähennä 10">−</button>
        <input name="maara" type="number" inputmode="numeric" min="1" max="5000" value="${maara || ""}" placeholder="0" aria-label="Määrä">
        ${LISAYS.map((n) => `<button type="button" class="btn ly-pm" data-delta="${n}">+${n}</button>`).join("")}
      </div></div>
      <div class="rivi">
        <div class="ly-kentta">Ajankohta
          <div class="ly-aika" role="group" aria-label="Ajankohta">
            <button type="button" class="chip" data-aika="pv" aria-pressed="${aikaTapa === "pv"}">Yksi päivä</button>
            <button type="button" class="chip" data-aika="jakso" aria-pressed="${aikaTapa === "jakso"}">Ajanjakso</button></div></div>
        <label class="ly-kentta" data-jakso ${aikaTapa === "jakso" ? "" : "hidden"}>Alkaen <input type="date" name="alku" value="${maanantai(t)}" max="${t}"></label>
        <label class="ly-kentta"><span data-pvm-otsikko>${aikaTapa === "jakso" ? "Päättyen" : "Päivä"}</span> <input type="date" name="pvm" value="${t}" max="${t}" required></label>
        <label class="ly-kentta ly-kasvaa">Huomio (vapaaehtoinen) <input type="text" name="huomio" maxlength="500" placeholder="esim. syöttökone, 2-raja"></label>
        <button class="btn ensisij ly-tallenna">Tallenna</button>
      </div>
      <div class="ly-pikajakso" data-jakso ${aikaTapa === "jakso" ? "" : "hidden"}>
        <button type="button" class="chip" data-pika="tama">Tämä viikko</button>
        <button type="button" class="chip" data-pika="viime">Viime viikko</button>
        <button type="button" class="chip" data-pika="7">Viimeiset 7 päivää</button>
        <span class="pieni">Jakson lyönnit kirjataan yhtenä rivinä jakson viimeiselle päivälle.</span></div>
    </form>` : ""}

    <div class="osio-paa"><h2>Missiot</h2>${muokattava ? `<button class="btn" id="ly-uusi-m">+ Uusi missio</button>` : ""}</div>
    ${muokattava ? `<form id="ly-missio" class="paneeli ly-uusi" hidden>
      <div class="rivi">
        <label class="ly-kentta">Laji <select name="laji" required><option value="${KAIKKI}">${KAIKKI}</option>${lajit.map((l) => `<option value="${esc(l)}">${esc(l)}</option>`).join("")}</select></label>
        <label class="ly-kentta">Tavoite (lyöntiä) <input name="tavoite" type="number" min="1" required placeholder="2000" style="width:130px"></label>
        <label class="ly-kentta">Alkaa <input name="alku" type="date" value="${t}" required></label>
        <label class="ly-kentta">Päättyy <input name="loppu" type="date" value="${kaudenLoppu()}" required></label>
        <label class="ly-kentta ly-kasvaa">Nimi (vapaaehtoinen) <input type="text" name="nimi" maxlength="80" placeholder="esim. Talven 2-rajat"></label>
      </div>
      <div class="rivi"><button class="btn ensisij">Luo missio</button><button type="button" class="btn" id="ly-peru-m">Peru</button></div>
      <p class="pieni">Mission edistymiseen lasketaan saman lajin kirjaukset mission aikaväliltä. <b>Kovat</b>- ja <b>Pienet</b>-missioon lasketaan myös tarkemmat lajit (esim. pomppu ja koppi koviin, näpy ja ohitus pieniin). <b>Kaikki lyönnit</b> laskee mukaan kaikki kirjaukset.</p>
    </form>` : ""}
    <details class="ly-selite"><summary>Mitä missiokortti näyttää?</summary>
      <dl>
        <div><dt>Iso luku / tavoite ja %</dt><dd>Tehdyt lyönnit mission lajissa mission aikavälillä ja osuus tavoitteesta.</dd></div>
        <div><dt>Edellä / jäljessä aikataulusta</dt><dd>Tehdyt lyönnit verrattuna tasaiseen tahtiin: tavoite × kuluneet päivät / mission päivät. Esimerkki: 2000 lyönnin missiossa puolivälissä tasainen tahti on 1000.</dd></div>
        <div><dt>Tahti 4 vk</dt><dd>Lajin lyönnit viimeiseltä neljältä viikolta jaettuna neljällä (lyhyemmässä missiossa kuluneilla viikoilla).</dd></div>
        <div><dt>Tarvitaan /vk</dt><dd>Jäljellä oleva määrä jaettuna jäljellä olevilla viikoilla. Kun tahti 4 vk on tätä suurempi, tavoite täyttyy nykymenolla.</dd></div>
        <div><dt>Kertymäkäyrä</dt><dd>Oranssi porrasviiva = kertyneet lyönnit, katkoviiva = tasainen tahti alusta tavoitteeseen, pystyviiva = tänään.</dd></div>
      </dl>
      <p class="pieni">Kaikki Keskuksen laskurit ja lyhenteet: <a href="#/ohje/lyonnit">Ohje</a>.</p>
    </details>
    <div class="ly-missiot">${aktiiviset.map((m) => missioKortti(m, laske(m, kirjaukset), muokattava)).join("") || `<p class="tyhja">${muokattava ? "Ei vielä missiota. Aseta esimerkiksi 2000 lyöntiä pieneen 2-rajaan talvikaudelle." : "Ei aktiivisia missioita."}</p>`}</div>

    <div class="ly-alaosa">
      <section><h2>Lyönnit viikoittain</h2>${viikkoPylvaat(kirjaukset)}</section>
      <section><h2>Viimeisimmät kirjaukset</h2>${historia(kirjaukset, muokattava)}</section>
    </div>
    ${lyontityypit(kirjaukset)}
    ${arkisto.length ? `<details class="ly-arkisto"><summary>Päättyneet missiot (${arkisto.length})</summary><div class="ly-missiot">${arkisto.map((m) => missioKortti(m, laske(m, kirjaukset), false)).join("")}</div></details>` : ""}`;

  kytkeTyypit(main, kirjaukset);
  if (!muokattava) return;
  const f = $("#ly-kirjaus"), mi = f.elements.maara;
  const valitse = (l) => { valittuLaji = l; $$("[data-laji]", f).forEach((b) => b.setAttribute("aria-pressed", sama(b.dataset.laji, l || "~"))); };
  $$("[data-laji]", f).forEach((b) => (b.onclick = () => { valitse(b.dataset.laji); }));
  $$("[data-delta]", f).forEach((b) => (b.onclick = () => { mi.value = Math.max(0, (+mi.value || 0) + +b.dataset.delta) || ""; maara = +mi.value || 0; }));
  mi.oninput = () => (maara = +mi.value || 0);
  const ae = f.elements.alku, pe = f.elements.pvm;
  $$("[data-monta]", f).forEach((b) => (b.onclick = () => {
    monta = b.dataset.monta === "1";
    $$("[data-monta]", f).forEach((x) => x.setAttribute("aria-pressed", x === b));
    $(".ly-monta", f).hidden = !monta; $(".ly-yksi", f).hidden = monta;
  }));
  const montaRivit = () => $$("[data-monta-laji]", f).map((i) => ({ laji: i.dataset.montaLaji, maara: Math.round(+i.value || 0) })).filter((x) => x.maara > 0);
  $$(".ly-monta input", f).forEach((i) => (i.oninput = () => ($("[data-monta-yht]", f).textContent = luku(montaRivit().reduce((s2, x) => s2 + x.maara, 0)))));
  $$("[data-aika]", f).forEach((b) => (b.onclick = () => {
    aikaTapa = b.dataset.aika;
    $$("[data-aika]", f).forEach((x) => x.setAttribute("aria-pressed", x === b));
    $$("[data-jakso]", f).forEach((x) => (x.hidden = aikaTapa !== "jakso"));
    $("[data-pvm-otsikko]", f).textContent = aikaTapa === "jakso" ? "Päättyen" : "Päivä";
  }));
  $$("[data-pika]", f).forEach((b) => (b.onclick = () => {
    const ma = maanantai(t);
    const [a, l] = b.dataset.pika === "tama" ? [ma, t] : b.dataset.pika === "viime" ? [lisaaPv(ma, -7), lisaaPv(ma, -1)] : [lisaaPv(t, -6), t];
    ae.value = a; pe.value = l;
  }));
  f.onsubmit = async (e) => {
    e.preventDefault();
    const laji = valittuLaji || "";
    const rivit = monta ? montaRivit() : [{ laji, maara: +mi.value }];
    if (monta && !rivit.length) return ilmoita("Anna määrä vähintään yhdelle lajille.", true);
    if (!monta && !laji) return ilmoita("Valitse laji.", true);
    if (!monta && !(+mi.value > 0)) return ilmoita("Anna määrä.", true);
    const jakso = aikaTapa === "jakso" && ae.value && ae.value < pe.value;
    if (aikaTapa === "jakso" && ae.value > pe.value) return ilmoita("Alkupäivä on päättymispäivän jälkeen.", true);
    const huom = [jakso ? `Jakso ${pvm(ae.value)}–${pvm(pe.value)}` : "", f.elements.huomio.value.trim()].filter(Boolean).join(" · ");
    const nappi = f.querySelector(".ly-tallenna"); nappi.disabled = true;
    const { error } = await sb.from("lyonti_kirjaukset").insert(rivit.map((x) => ({ laji: x.laji, maara: x.maara, pvm: pe.value, huomio: huom || null })));
    nappi.disabled = false;
    if (error) return ilmoita("Tallennus epäonnistui: " + error.message, true);
    ilmoita(`Tallennettu: ${rivit.map((x) => `${x.laji} ${x.maara}`).join(", ")}`);
    maara = 0; if (!monta) valittuLaji = laji;
    paivakirja(main, email, true);
  };
  const mf = $("#ly-missio");
  $("#ly-uusi-m").onclick = () => { mf.hidden = false; mf.elements.laji.value = valittuLaji || ""; mf.elements.laji.focus(); };
  $("#ly-peru-m").onclick = () => (mf.hidden = true);
  mf.onsubmit = async (e) => {
    e.preventDefault();
    const x = mf.elements;
    if (x.loppu.value < x.alku.value) return ilmoita("Päättymispäivä on ennen alkua.", true);
    const { error } = await sb.from("lyonti_missiot").insert({ laji: x.laji.value.trim(), tavoite: +x.tavoite.value, alku: x.alku.value, loppu: x.loppu.value, nimi: x.nimi.value.trim() || null });
    if (error) return ilmoita("Tallennus epäonnistui: " + error.message, true);
    ilmoita("Missio luotu"); valittuLaji = x.laji.value.trim();
    paivakirja(main, email, true);
  };
  // 26.11.2026 (Jugi): mission aikavälin ja tavoitteen muokkaus (esim. aiemmin kirjatut lyönnit mukaan)
  $$("[data-muokkaa-m]").forEach((b) => (b.onclick = () => {
    const f = $(`[data-mm="${b.dataset.muokkaaM}"]`); f.hidden = !f.hidden; b.setAttribute("aria-expanded", !f.hidden);
  }));
  $$("[data-mm]").forEach((f) => (f.onsubmit = async (e) => {
    e.preventDefault();
    const x = f.elements;
    if (x.loppu.value < x.alku.value) return ilmoita("Päättymispäivä on ennen alkua.", true);
    const { error } = await sb.from("lyonti_missiot").update({ alku: x.alku.value, loppu: x.loppu.value, tavoite: +x.tavoite.value }).eq("id", f.dataset.mm);
    if (error) return ilmoita("Tallennus epäonnistui: " + error.message, true);
    ilmoita("Missio päivitetty");
    paivakirja(main, email, true);
  }));
  $$("[data-arkistoi]").forEach((b) => (b.onclick = async () => {
    if (b.dataset.vahvista !== "1") { b.dataset.vahvista = "1"; b.textContent = "Arkistoidaanko?"; b.classList.add("vaara"); return; }
    const { error } = await sb.from("lyonti_missiot").update({ arkistoitu: true }).eq("id", b.dataset.arkistoi);
    if (error) return ilmoita("Ei onnistunut: " + error.message, true);
    paivakirja(main, email, true);
  }));
  $$("[data-poista]").forEach((b) => (b.onclick = async () => {
    if (b.dataset.vahvista !== "1") { b.dataset.vahvista = "1"; b.textContent = "Poista?"; b.classList.add("vahvista"); return; }
    const { error } = await sb.from("lyonti_kirjaukset").delete().eq("id", b.dataset.poista);
    if (error) return ilmoita("Poisto epäonnistui: " + error.message, true);
    ilmoita("Kirjaus poistettu");
    paivakirja(main, email, true);
  }));
}

// 17.11.2026 (Jugi): treeniryhmän valitsin, ettei MSU ja B-ryhmä mene sekaisin. Ryhmä = pelaajan treeniprofiili
// (rpc lyojien_ryhmat: kirjaajan sähköposti -> pelaaja). Valinta muistetaan selaimessa.
const RYHMA_AVAIN = "kpl-lyonnit-ryhma";
let seurantaRyhma = null;
async function seuranta(main) {
  if (!seuraa()) { location.hash = "#/lyonnit"; return; }
  const [{ missiot, kirjaukset }, rr] = await Promise.all([hae(null), sb.rpc("lyojien_ryhmat")]);
  const ryhmaOf = new Map((rr.data || []).map((r) => [r.email, r.treeniprofiili || "b"]));
  const ryhma = (e) => ryhmaOf.get(e) || "muut";
  const t = tanaan(), raja4 = lisaaPv(t, -28);
  const kaikki = [...new Set([...missiot.filter((m) => !m.arkistoitu).map((m) => m.omistaja), ...kirjaukset.map((k) => k.omistaja)])];
  const maarat = new Map();
  kaikki.forEach((e) => maarat.set(ryhma(e), (maarat.get(ryhma(e)) || 0) + 1));
  const NIMET = { ...PROFIILIT, msu: "MSU", muut: "Ei liitetty pelaajaan" };
  const jarj = [...Object.keys(PROFIILIT).filter((k) => k === "msu"), ...Object.keys(PROFIILIT).filter((k) => k !== "msu"), "muut"].filter((k) => maarat.get(k));
  if (seurantaRyhma === null) { try { seurantaRyhma = localStorage.getItem(RYHMA_AVAIN); } catch { /* ohitetaan */ } }
  if (seurantaRyhma !== "kaikki" && !jarj.includes(seurantaRyhma)) seurantaRyhma = jarj[0] || "kaikki";
  const henkilot = seurantaRyhma === "kaikki" ? kaikki : kaikki.filter((e) => ryhma(e) === seurantaRyhma);
  const valitsin = jarj.length > 1 ? `<div class="chipit ly-ryhmat" role="group" aria-label="Treeniryhmä">${jarj.map((k) => `<button type="button" class="chip" data-ryhma="${k}" aria-pressed="${seurantaRyhma === k}">${esc(NIMET[k] || k)} <span class="pieni">${maarat.get(k)}</span></button>`).join("")}<button type="button" class="chip" data-ryhma="kaikki" aria-pressed="${seurantaRyhma === "kaikki"}">Kaikki <span class="pieni">${kaikki.length}</span></button></div>` : "";
  const rivit = henkilot.map((e) => {
    const omat = kirjaukset.filter((k) => k.omistaja === e);
    const ms = missiot.filter((m) => m.omistaja === e && !m.arkistoitu).map((m) => ({ m, s: laske(m, kirjaukset) }));
    // 22.12.2026 (Jugi): yksi rivi per pelaaja, kovat ja pienet ensin; erittely pelaajan sivulla
    const ja = omat.filter((k) => k.pvm >= tyyppiAlku(tyyppiJakso)), summa = (a) => a.reduce((s, k) => s + k.maara, 0);
    const jkovat = summa(ja.filter((k) => !onPieni(k.laji))), jyht = summa(ja);
    return { e, nimi: kirjoittajanNimi(e) || e.split("@")[0], ms, vk4: summa(omat.filter((k) => k.pvm > raja4)), kausi: summa(omat.filter((k) => k.pvm >= KAUSI_ALKU)), jyht, jkovat, jpienet: jyht - jkovat, viim: omat[0]?.pvm };
  }).sort((a, b) => a.nimi.localeCompare(b.nimi, "fi"));
  // 4.12.2026: lyöntityypit koko valitulle ryhmälle
  const valitut = new Set(henkilot);
  const ryhmanKirjaukset = kirjaukset.filter((k) => valitut.has(k.omistaja));
  const ryhmanOtsikko = `Lyöntityypit · ${seurantaRyhma === "kaikki" ? "kaikki" : NIMET[seurantaRyhma] || seurantaRyhma}`;
  const jaljessa = rivit.flatMap((r) => r.ms).filter(({ s }) => !s.valmis && !s.paattynyt && s.ero < 0).length;

  main.innerHTML = `${valilehdet("seuranta")}
    <h1>Lyöntipäiväkirjat · seuranta</h1>
    <p class="ingressi">Pelaajien omat missiot ja kirjaukset. Vain valmennus näkee tämän sivun. Pelaajat näkevät vain oman päiväkirjansa.</p>
    ${valitsin}
    <div class="kpi-rivi">
      <div class="kpi"><div class="otsikko">Kirjaajia</div><div class="arvo">${rivit.length}</div></div>
      <div class="kpi"><div class="otsikko">Aktiivisia missioita</div><div class="arvo">${rivit.reduce((s, r) => s + r.ms.length, 0)}</div><div class="ala">${jaljessa ? `${jaljessa} jäljessä aikataulusta` : "kaikki aikataulussa"}</div></div>
      <div class="kpi"><div class="otsikko">Lyönnit, 4 viikkoa</div><div class="arvo">${luku(rivit.reduce((s, r) => s + r.vk4, 0))}</div></div>
      <div class="kpi"><div class="otsikko">Lyönnit, ${KAUSI_TXT}</div><div class="arvo">${luku(rivit.reduce((s, r) => s + r.kausi, 0))}</div></div>
    </div>
    ${rivit.length ? `<div class="ly-tyypit-paa" style="margin:24px 0 10px"><h2>Pelaajat · ${esc(jaksoNimi())}</h2>
      <div class="ly-aika" role="group" aria-label="Jakso">${TYYPPIJAKSOT.map(([k, n]) => `<button type="button" class="chip" data-pjakso="${k}" aria-pressed="${tyyppiJakso === k}">${n}</button>`).join("")}</div></div>
      <div class="taulu-wrap"><table class="ly-seuranta ly-pelaajat"><thead><tr><th>Pelaaja</th><th class="n"><span class="ly-sel-kova" aria-hidden="true"></span>Kovat</th><th class="n"><span class="ly-sel-pieni" aria-hidden="true"></span>Pienet</th><th style="min-width:150px">Kovat / pienet</th><th class="n">Yhteensä</th><th>Missiot</th><th>Viimeisin</th></tr></thead><tbody>
      ${rivit.map((r) => { const kP = r.jyht ? (100 * r.jkovat) / r.jyht : 0, jal = r.ms.filter(({ s }) => !s.valmis && !s.paattynyt && s.ero < 0).length; return `<tr>
        <td><a href="#/lyonnit/p/${encodeURIComponent(r.e)}">${esc(r.nimi)}</a></td>
        <td class="n num">${luku(r.jkovat)}<div class="pieni">${r.jyht ? Math.round(kP) + " %" : ""}</div></td>
        <td class="n num">${luku(r.jpienet)}<div class="pieni">${r.jyht ? 100 - Math.round(kP) + " %" : ""}</div></td>
        <td>${r.jyht ? `<div class="ly-jako" role="img" aria-label="Kovat ${Math.round(kP)} %, pienet ${100 - Math.round(kP)} %"><span class="ly-vk-kovat" style="width:${kP}%"></span><span class="ly-vk-pienet" style="width:${100 - kP}%"></span></div>` : `<span class="pieni">ei lyöntejä jaksolla</span>`}</td>
        <td class="n num"><b>${luku(r.jyht)}</b></td>
        <td>${r.ms.length ? `${r.ms.length} ${r.ms.length === 1 ? "missio" : "missiota"}<div class="pieni">${jal ? `<span class="ly-tila heikko">${jal} jäljessä</span>` : `<span class="ly-tila hyva">aikataulussa</span>`}</div>` : `<span class="pieni">ei missiota</span>`}</td>
        <td>${r.viim ? pvm(r.viim) : "–"}</td>
      </tr>`; }).join("")}</tbody></table></div>
      <p class="vihje">Kovat ja pienet = kirjatut lyönnit valitulta jaksolta samalla jaolla kuin missioissa (pienet = Pienet, Näpy, Ohitus, Pieni 1-raja ja Pieni 2-raja; muut ovat kovia). Jakso koskee myös alla olevia lyöntityyppejä. Lajeittainen erittely, missiot ja viikkojakauma aukeavat pelaajan nimestä.</p>`
    : `<p class="tyhja">${kaikki.length ? "Tässä ryhmässä ei ole vielä kirjauksia." : "Kukaan ei ole vielä kirjannut lyöntejä."}</p>`}
    ${rivit.length ? lyontityypit(ryhmanKirjaukset, ryhmanOtsikko, `${rivit.length} pelaajaa`) + `<p class="vihje">Pelaajan oma jakauma: avaa pelaaja nimestä.</p>` : ""}`;
  kytkeTyypit(main, ryhmanKirjaukset, ryhmanOtsikko, `${rivit.length} pelaajaa`);
  // sama jakso taulukossa ja lyöntityypeissä: kumpi tahansa valinta päivittää koko sivun
  $$("[data-tjakso]", main).forEach((b) => (b.onclick = () => { tyyppiJakso = b.dataset.tjakso; seuranta(main); }));
  $$("[data-pjakso]").forEach((b) => (b.onclick = () => { tyyppiJakso = b.dataset.pjakso; seuranta(main); }));
  $$("[data-ryhma]").forEach((b) => (b.onclick = () => {
    seurantaRyhma = b.dataset.ryhma;
    try { localStorage.setItem(RYHMA_AVAIN, seurantaRyhma); } catch { /* ohitetaan */ }
    seuranta(main);
  }));
}
