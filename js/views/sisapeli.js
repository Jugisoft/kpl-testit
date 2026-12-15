// Sisäpelin lyönnit (4.12.2026, Jugi + Anssi): Oma peli → Sisäpelin lyönnit, MSU:n pelitapa lyöntien kohdistumisena.
// Näkyy valmennukselle ja pelaajille (Jugi 4.12.2026); juniori- ja PSU-tunnuksilta rajattu app.js:n sallituilla poluilla.
// Kenttä 3 × 3 laatikkoon: mihin KPL:n lyönnit kohdistuivat, tuliko vaihto ja miten jakauma eroaa sarjasta;
// pelaajittain laatikot. Toinen näkymä: vastustajien lyönnit KPL:ää vastaan (miten vaihdot on tehty KPL:ää vastaan).
// Data: taulu analyysit, avaimet sisapeli_<kausi>_kpl ja sisapeli_<kausi>_sarja (15.12.2026, Jugi: lyöntidataa ei julkaista
// Keskuksen ulkopuolelle, joten EI tiedostoina tähän julkiseen repoon). Data tuotetaan YDIN 2027 -koodilla (ydin/lyonnit.py, kokoa_joukkueet + sarjan_laatikot)
// pesistulokset.fi:n ottelutapahtumista ja kopioidaan tänne. Laskenta js/sisapeliydin.js.
// Talvisuper omana sarjanaan, kun sen ottelut alkavat (KPL 9.1.2027).
// Myöhemmin: E-pesiksen merkatut / merkkaamattomat lyönnit samaan näkymään, kun data saadaan.
import { sb } from "../db.js";
import { $, $$, esc } from "../util.js";
import { purku, suodata, ruudukko, sarjanRuudukko, ryhmittain, puolileveys, keskiRaja } from "../sisapeliydin.js";

const KAUDET = [2027, 2026];   // Superpesis; lisää uusi kausi alkuun
const RIVIT = ["Pitkä", "Keskipitkä", "Lyhyt"], RIVI_ALA = ["yli 50 m", "20–50 m", "alle 20 m"];
const SARAKKEET = ["3-rajan puoli", "Keski", "2-rajan puoli"];
const LAATIKKO_NIMI = (b) => `${RIVIT[Math.floor(b / 3)].toLowerCase()} ${["3-rajan puolelle", "keskelle", "2-rajan puolelle"][b % 3]}`;
const PIENI_N = 10;

// Kenttäkuva (4.12.2026, Jugi): laatikot oikean miesten pesäpallokentän rajoilla (OKM/SLA-kenttäpiirros, käännetty
// kotipesä alas). Metreinä kotipesästä: kentän leveys 42 m (±21), etukentän rajat kotipesältä viistosti 32 m:iin,
// 2- ja 3-pesä 35,5 m, takaraja 96 m, 1-pesä lähtöpolulla 20 m (3-rajan puolella). Laatikot: keski ±7 m,
// lyhyt alle 20 m, pitkä yli 50 m; lyhyissä reuna = rajan tuntuma (sisapeliydin.js laatikko(), kiilat kotipesältä). Takakenttä (yli 50 m) tiivistetty puoleen, muuten mittakaava 0,8, jotta kuva
// mahtuu ruudulle; etukentän muoto ja pesät säilyvät oikeina.
const syv = (y) => (y <= 50 ? y * 0.8 : 40 + (y - 50) * 0.5);   // 0 → 0, 96 → 63
const KORKEUS = syv(96);
const kx = (x) => x.toFixed(2), ky = (y) => (KORKEUS - syv(y)).toFixed(2);
const KENTTA = [[-2, 0], [2, 0], [21, 32], [21, 96], [-21, 96], [-21, 32]];
const PESAT = [[-10.9, 18.9, "1"], [21, 35.5, "2"], [-21, 35.5, "3"]];
const RAJAT_X = [-21, -7, 7, 21], RAJAT_Y = [96, 50, 20, 0];
function kenttaKuva(oma, sr, vari, kaanna, nayta = "osuus") {   // nayta: iso luku osuus | vaihto (4.12.2026, Jugi)
  const pol = KENTTA.map(([x, y]) => `${kx(x)},${ky(y)}`).join(" ");
  const ero = (o, sa, k) => { const t = pp(o, sa, k).replace(/<[^>]+>/g, ""); return t ? ` (${t})` : ""; };
  const luokka = (o, sa, k) => { const h = pp(o, sa, k); return /hyva/.test(h) ? "hyva" : /heikko/.test(h) ? "heikko" : ""; };
  const laat = oma.laatikot.map((b, i) => {
    const r = Math.floor(i / 3), c = i % 3;
    const x0 = RAJAT_X[c], x1 = RAJAT_X[c + 1], y1 = RAJAT_Y[r], y0 = RAJAT_Y[r + 1];
    const s = sr.laatikot[i], pieni = b.n < PIENI_N;
    // lyhyiden reunalaatikoiden kentälle jää vain kapea kolmio 20 m:n rajan alla: tiivis merkintä (osuus ja vaihto),
    // sarjavertailu ja määrä hiirellä tai Ruudukossa
    const ulko = r === 2 && c !== 1;
    const tyyli = `style="--t:${(0.08 + 0.62 * vari(b)).toFixed(2)}" clip-path="url(#sp-k-clip)"`;
    // lyhyet: kiilat kotipesältä – keski = sisempi puolikas kentän leveydestä, reunat rajan tuntumassa
    const reuna = [0, 4, 8, 12, 16, 20].map((y) => [keskiRaja(y), y]);   // keskikiilan reuna (kapenee alas)
    const kiila = c === 1 ? [...reuna.map(([x, y]) => [-x, y]), ...reuna.reverse().map(([x, y]) => [x, y])]
      : c === 0 ? [[-21, 0], ...reuna.map(([x, y]) => [-x, y]), [-21, 20]] : [[21, 0], ...reuna.map(([x, y]) => [x, y]), [21, 20]];
    const rect = r === 2
      ? `<polygon points="${kiila.map(([x, y]) => `${kx(x)},${ky(y)}`).join(" ")}" ${tyyli}/>`
      : `<rect x="${kx(x0)}" y="${ky(y1)}" width="${x1 - x0}" height="${(syv(y1) - syv(y0)).toFixed(2)}" ${tyyli}/>`;
    const otsake = `<title>${esc(LAATIKKO_NIMI(i))}: ${b.n} lyöntiä · osuus ${fi(b.osuus)} % (sarja ${fi(s.osuus)} %) · vaihto ${b.vaihto == null ? "–" : fi(b.vaihto) + " %"} (sarja ${fi(s.vaihto)} %)</title>`;
    const vPct = b.vaihto == null ? "–" : fi(b.vaihto) + " %";
    const vLuokka = pieni ? "" : luokka(b.vaihto, s.vaihto, kaanna);
    const V = nayta === "vaihto";
    if (ulko) {
      // teksti rajan tuntuman kaistan keskelle kullakin syvyydellä (3/4 puolileveydestä)
      const ux = (y) => (c === 0 ? -1 : 1) * 0.82 * puolileveys(y);
      return `<g class="sp-k-laatikko ulko">${otsake}${rect}
        <text x="${kx(ux(15.8))}" y="${ky(15.8)}" class="sp-k-iso ${V ? vLuokka : ""}" style="font-size:1.8px">${V ? vPct + (pieni ? "*" : "") : fi(b.osuus) + " %"}</text>
        ${V ? `<text x="${kx(ux(14.2))}" y="${ky(14.2)}" class="sp-k-pieni" style="font-size:1.05px">osuus ${fi(b.osuus)} %</text>`
          : `<text x="${kx(ux(14.2))}" y="${ky(14.2)}" class="sp-k-v ${vLuokka}" style="font-size:1.05px">V ${vPct}${pieni ? "*" : ""}</text>`}
        <text x="${kx(ux(12.8))}" y="${ky(12.8)}" class="sp-k-n" style="font-size:.95px">${b.n} kpl</text></g>`;
    }
    const cx = (x0 + x1) / 2;
    const cyy = r === 2 ? KORKEUS - 11.4 : KORKEUS - (syv(y0) + syv(y1)) / 2;
    const rivit = V
      ? [`<text x="${kx(cx)}" y="${(cyy - 1.5).toFixed(2)}" class="sp-k-iso ${vLuokka}" style="font-size:3px">${vPct}${pieni ? "*" : ""}</text>`,
         `<text x="${kx(cx)}" y="${(cyy + 0.9).toFixed(2)}" class="sp-k-pieni">sarja ${b.vaihto == null ? "–" : fi(s.vaihto)}${pieni ? "" : ero(b.vaihto, s.vaihto, kaanna)}</text>`,
         `<text x="${kx(cx)}" y="${(cyy + 3).toFixed(2)}" class="sp-k-v">osuus ${fi(b.osuus)} %${ero(b.osuus, s.osuus, null)}</text>`]
      : [`<text x="${kx(cx)}" y="${(cyy - 1.5).toFixed(2)}" class="sp-k-iso" style="font-size:3px">${fi(b.osuus)} %</text>`,
         `<text x="${kx(cx)}" y="${(cyy + 0.9).toFixed(2)}" class="sp-k-pieni">sarja ${fi(s.osuus)}${ero(b.osuus, s.osuus, null)}</text>`,
         `<text x="${kx(cx)}" y="${(cyy + 3).toFixed(2)}" class="sp-k-v ${vLuokka}">V ${vPct}${pieni ? "*" : ero(b.vaihto, s.vaihto, kaanna)}</text>`];
    return `<g class="sp-k-laatikko">${otsake}${rect}
      ${rivit.join("")}
      <text x="${kx(cx)}" y="${(cyy + (r === 2 ? 4.6 : 4.9)).toFixed(2)}" class="sp-k-n"${r === 2 ? ' style="font-size:1.1px"' : ""}>${b.n} lyöntiä</text></g>`;
  }).join("");
  const P = Object.fromEntries(PESAT.map(([x, y, t]) => [t, [x, y]]));
  const polku = (a, b) => `<line x1="${kx(a[0])}" y1="${ky(a[1])}" x2="${kx(b[0])}" y2="${ky(b[1])}" class="sp-k-polku"/>`;
  const pesa = ([x, y, t]) => `<g class="sp-k-pesa"><circle cx="${kx(x)}" cy="${ky(y)}" r="1.25"/><text x="${kx(x)}" y="${(+ky(y) + 0.6).toFixed(2)}">${t}</text></g>`;
  return `<svg class="sp-svg" viewBox="-25 -3 50 ${(KORKEUS + 9).toFixed(1)}" role="img" aria-label="Lyönnit laatikoittain miesten pesäpallokentällä">
    <defs><clipPath id="sp-k-clip"><polygon points="${pol}"/></clipPath></defs>
    <polygon points="${pol}" class="sp-k-pohja"/>
    ${laat}
    ${[-1, 1].map((m) => `<line x1="${kx(7 * m)}" y1="${ky(96)}" x2="${kx(7 * m)}" y2="${ky(20)}" class="sp-k-raja" clip-path="url(#sp-k-clip)"/><polyline points="${[0, 4, 8, 12, 16, 20].map((y) => `${kx(m * keskiRaja(y))},${ky(y)}`).join(" ")}" class="sp-k-raja" fill="none" clip-path="url(#sp-k-clip)"/>`).join("")}
    ${[50, 20].map((y) => `<line x1="${kx(-21)}" y1="${ky(y)}" x2="${kx(21)}" y2="${ky(y)}" class="sp-k-raja" clip-path="url(#sp-k-clip)"/><text x="${kx(-24.6)}" y="${(+ky(y) + 0.6).toFixed(2)}" class="sp-k-m">${y} m</text>`).join("")}
    ${polku(P[1], P[2])}${polku(P[2], P[3])}
    <polygon points="${pol}" class="sp-k-reuna"/>
    ${PESAT.map(pesa).join("")}
    <path d="M ${kx(-3)} ${ky(0)} A 3 3 0 0 0 ${kx(3)} ${ky(0)}" class="sp-k-kotipesa"/>
    <line x1="${kx(-8)}" y1="${ky(0)}" x2="${kx(8)}" y2="${ky(0)}" class="sp-k-reuna"/>
    <text x="${kx(0)}" y="${(+ky(0) + 5.2).toFixed(2)}" class="sp-k-m keski">kotipesä</text>
    <text x="${kx(-20.5)}" y="${(+ky(96) - 1).toFixed(2)}" class="sp-k-m">3-raja</text>
    <text x="${kx(20.5)}" y="${(+ky(96) - 1).toFixed(2)}" class="sp-k-m loppu">2-raja</text>
  </svg>`;
}

// Sanallinen analyysi (4.12.2026, Jugi): tärkeimmät havainnot kauden datasta. Laskettu runkosarjasta laittomat
// mukana; sijat = KPL:n sija 12 joukkueen joukossa (laskettu kaikkien joukkueiden lyönneistä samalla ydinkoodilla).
// Päivitä, kun kauden data vaihtuu.
const ANALYYSI = {
  2026: {
    oma: [
      ["Pitkä keski on KPL:n tavaramerkki", "KPL löi sarjan eniten pitkälle keskelle: 25 % lyönneistä (sarja 20 %, 1./12). Takatilanteessa jopa 30 % (1./12). Vaihto sieltä on sarjatasoa (20 %), eli lyönti ei ole erityisen tehokas, mutta sillä pelataan paljon."],
      ["Pitkät rajoille jäävät vähälle", "Pitkiä 3-rajalle (14 %) ja 2-rajalle (16 %) KPL löi sarjan toiseksi vähiten (11./12). Takatilanteessa pitkä 2-raja oli sarjan vähiten käytetty (15 %, vastustajilla KPL:ää vastaan 25 %). Pitkä 2-raja toi kuitenkin vaihdon 24 %:ssa (4./12)."],
      ["Keskipitkä keski on selkein kehityskohde", "Keskipitkiä keskelle lyötiin sarjan toiseksi eniten (13 %), mutta vaihto oli vain 17 % (10./12). 0-tilanteessa kentälle pääsy sieltä onnistui 12 %:ssa, sarjan heikoin."],
      ["2-rajan puoli on vähän käytetty mahdollisuus", "Keskipitkiä 2-rajalle lyötiin vähän (11 %, 10./12), mutta vaihto oli 26 % (3./12). 0-tilanteessa sinne lyötiin sarjan vähiten (14 %), vaikka kentälle pääsy onnistui 31 %:ssa."],
      ["0-tilanne: pitkät keskelle ja 2-rajalle", "0-tilanteessa kentälle pääsy onnistui 29 %:ssa (4./12). KPL hakee 0-tilanteessa sarjan eniten pitkiä keskelle (24 %) ja 2-rajalle (20 %). Lyhyt keskelle (näpy) käytettiin vähän (5 %, 11./12), vaikka kentälle pääsy sillä onnistui 36 %:ssa, sarjan paras (1./12)."],
      ["Rajan tuntuman näpyt: 2-raja toimii, 3-raja ei", "Lyhyistä rajan tuntumaan lyödyistä 2-rajan puoli toi vaihdon 35 %:ssa (2./12). 1-tilanteessa KPL lyö sinne sarjan eniten (6 %, 1./12) ja vaihto tulee 64 %:ssa, sarjan paras. 3-rajan tuntumasta vaihto tuli vain 21 %:ssa (9./12), 1-tilanteessa 23 %:ssa (10./12)."],
      ["Kokonaisuus", "Vaihto 22 % kaikista lyönneistä on sarjan keskitasoa (8./12). Laittomia 19 % (sarja 21 %)."],
    ],
    vastaan: [
      ["Ulkopeli on sarjan kärkeä", "Vastustajat saivat KPL:ää vastaan vaihdon 20 %:ssa lyönneistä, sarjan toiseksi vähiten (2./12). 2-tilanteessa ja takatilanteessa samoin sarjan toiseksi parhaat."],
      ["Lyhyet torjutaan sarjan parhaiten", "Vastustajien lyhyet toivat KPL:ää vastaan vaihdon harvemmin kuin yhtäkään muuta joukkuetta vastaan: keskelle 20 %, 3-rajan tuntumaan 18 % ja 2-rajan tuntumaan 19 % (kaikki 1./12). Myös pitkät keskelle ja 3-rajalle pysäytettiin hyvin (vaihto 18 %, 3./12)."],
      ["Heikoin kohta: keskipitkä 2-raja", "Vastustajat lyövät KPL:ää vastaan keskipitkiä 2-rajalle enemmän (13 %) kuin KPL itse, ja vaihto tuli 26 %:ssa (10./12). 1-tilanteessa se oli sarjan heikoimmin torjuttu laatikko (12./12)."],
      ["Takatilanteessa vastustajat hakevat pitkää 2-rajaa", "Takatilanteessa vastustajat löivät KPL:ää vastaan 25 % lyönneistään pitkälle 2-rajalle. Vaihto sieltä pysyi 12 %:ssa, eli ulkopeli kesti, mutta painotus kannattaa tunnistaa."],
    ],
  },
};

const muisti = new Map();
const hae = async (avain) => {
  if (muisti.has(avain)) return muisti.get(avain);
  const { data } = await sb.from("analyysit").select("data").eq("avain", avain).maybeSingle();
  if (data?.data) muisti.set(avain, data.data);   // epäonnistunutta hakua ei jätetä muistiin
  return data?.data || null;
};

const S = { kuva: "kentta", nako: "oma", kausi: null, vaihe: "r", kansio: null, palot: null, lyonti: null, lyoja: null, vastustaja: null, vari: "osuus", ryhma: "lyojat", laittomat: "mukana" };

const fi = (x, d = 0) => (x == null ? "–" : x.toFixed(d).replace(".", ","));
// kaanna = null: neutraali ero (esim. lyöntien osuus ei ole hyvä tai huono)
const pp = (oma, sarja, kaanna = false) => {
  if (oma == null || sarja == null) return "";
  const e = oma - sarja, hyva = kaanna ? e < 0 : e > 0;
  if (Math.abs(e) < 0.5) return `<span class="sp-ero">±0</span>`;
  return `<span class="sp-ero ${kaanna === null ? "" : hyva ? "hyva" : "heikko"}">${e > 0 ? "+" : "−"}${fi(Math.abs(e))}</span>`;
};
const chipit = (nimi, avain, valinnat) => `<div class="sp-ryhma" role="group" aria-label="${nimi}"><span class="sp-ryhma-n">${nimi}</span>${valinnat.map(([v, t, pois]) =>
  `<button type="button" class="chip" data-s="${avain}" data-v="${v ?? ""}" aria-pressed="${String(S[avain] ?? "") === String(v ?? "")}"${pois ? ` disabled title="${esc(pois)}"` : ""}>${t}</button>`).join("")}</div>`;

export async function nayta(main, nako) {
  S.nako = nako === "vastaan" ? "vastaan" : "oma";
  main.innerHTML = `<p class="lataa">Ladataan lyöntejä…</p>`;
  const saatavilla = [];
  for (const k of KAUDET) { const d = await hae(`sisapeli_${k}_kpl`); if (d) saatavilla.push(k); }
  if (!saatavilla.length) { main.innerHTML = `<h1>Sisäpelin lyönnit</h1><p class="tyhja">Lyöntidataa ei saatu ladattua.</p>`; return; }
  if (!saatavilla.includes(S.kausi)) S.kausi = saatavilla[0];
  const [D, sarja] = await Promise.all([hae(`sisapeli_${S.kausi}_kpl`), hae(`sisapeli_${S.kausi}_sarja`)]);
  const rivit = (S.nako === "oma" ? D.omat : D.vastaan).map(purku);
  const nimi = (id) => D.nimet[String(id)] || `#${id}`;

  const piirra = () => {
    const suod = { vaihe: S.vaihe, kansio: S.kansio, palot: S.palot, lyonti: S.lyonti };
    // tunnusluvut (laiton-% ym.) aina kaikista lyönneistä, laatikot ja taulukko valinnan mukaan ilman laittomia
    const kaikkiR = suodata(rivit, { ...suod, lyoja: S.lyoja, vastustaja: S.vastustaja });
    const tunn = ruudukko(kaikkiR), srTunn = sarjanRuudukko(sarja, suod);
    if (S.laittomat === "pois") suod.laittomat = false;
    const R = suodata(rivit, { ...suod, lyoja: S.lyoja, vastustaja: S.vastustaja });
    const oma = ruudukko(R), sr = sarjanRuudukko(sarja, suod);
    const kaanna = S.nako === "vastaan";   // vastustajan vaihto on KPL:n ulkopelille huono
    const maxO = Math.max(1, ...oma.laatikot.map((b) => b.osuus));
    const lyojat = [...new Set(rivit.map((r) => r.lyoja))].map((id) => [id, nimi(id)]).sort((a, b) => a[1].localeCompare(b[1], "fi"));
    const vastustajat = [...new Set(rivit.map((r) => r.vastustaja))].sort();
    // 4.12.2026 (Juuso): vastustajavalinta myös KPL:n omiin lyönteihin – miten KPL on pelannut tiettyä vastustajaa vastaan
    const otteluita = (v) => new Set(rivit.filter((r) => r.vastustaja === v && suodata([r], { vaihe: S.vaihe }).length).map((r) => r.ottelu)).size;
    const kohde = (S.lyoja != null ? nimi(S.lyoja) : S.nako === "oma" ? "KPL" : S.vastustaja || "Vastustajat")
      + (S.nako === "oma" ? (S.vastustaja ? ` vs ${S.vastustaja}` : "") : " KPL:ää vastaan");

    const variF = (b) => (S.vari === "osuus" ? b.osuus / maxO : b.vaihto == null ? 0 : Math.max(0, Math.min(1, (b.vaihto - 5) / 35)));
    const solu = (b, i) => {
      const s = sr.laatikot[i], vari = variF(b);
      const pieni = b.n < PIENI_N;
      return `<div class="sp-laatikko${pieni ? " sp-pieni" : ""}" style="--t:${(0.08 + 0.62 * vari).toFixed(2)}" title="${esc(LAATIKKO_NIMI(i))}: ${b.n} lyöntiä">
        ${S.vari === "vaihto"
          ? `<div class="sp-l-osuus"><b class="num">${b.vaihto == null ? "–" : `${fi(b.vaihto)} %`}${pieni ? "*" : ""}</b><small>vaihto · sarja ${fi(s.vaihto)} % ${pieni ? "" : pp(b.vaihto, s.vaihto, kaanna)}</small></div>
        <div class="sp-l-vaihto">Osuus <b class="num">${fi(b.osuus)} %</b> <small>sarja ${fi(s.osuus)} % ${pp(b.osuus, s.osuus, null)}</small></div>`
          : `<div class="sp-l-osuus"><b class="num">${fi(b.osuus)} %</b><small>osuus · sarja ${fi(s.osuus)} % ${pp(b.osuus, s.osuus, null)}</small></div>
        <div class="sp-l-vaihto">Vaihto <b class="num">${b.vaihto == null ? "–" : `${fi(b.vaihto)} %`}</b>${pieni ? "*" : ""} <small>sarja ${fi(s.vaihto)} % ${pieni ? "" : pp(b.vaihto, s.vaihto, kaanna)}</small></div>`}
        <div class="sp-l-n num">${b.n} lyöntiä</div></div>`;
    };
    const mini = (r) => `<span class="sp-mini" aria-hidden="true">${r.laatikot.map((b) => `<i style="--t:${(0.06 + 0.8 * (b.osuus / Math.max(1, ...r.laatikot.map((x) => x.osuus)))).toFixed(2)}"></i>`).join("")}</span>`;
    const paa = (r) => { const b = r.laatikot.reduce((m, x, i) => (x.n > r.laatikot[m].n ? i : m), 0); return r.n ? `${LAATIKKO_NIMI(b)} ${fi(r.laatikot[b].osuus)} %` : "–"; };
    const ryhmat = S.nako === "vastaan" && S.ryhma === "joukkueet" ? ryhmittain(suodata(rivit, { ...suod, lyoja: S.lyoja }), (r) => r.vastustaja) : ryhmittain(suodata(rivit, { ...suod, vastustaja: S.vastustaja }), (r) => r.lyoja);
    const onJoukkueet = S.nako === "vastaan" && S.ryhma === "joukkueet";

    main.innerHTML = `
      <header class="vh-paa"><div><p class="vh-murupolku"><a href="#/muistio/KPL/yleiskuva">← Oma peli</a></p><h1>Sisäpelin lyönnit</h1>
        <p class="ingressi">Mihin lyönnit kohdistuvat ja tuleeko vaihto. Kenttä on jaettu yhdeksään laatikkoon kotipesän takaa katsottuna.</p></div></header>
      <details class="paneeli sp-ohje"${S.ohjeAuki ?? innerWidth > 700 ? " open" : ""}><summary>Näin luet tätä sivua</summary>
        <ol>
          <li><b>Laatikko</b> = kentän alue, johon lyönti meni: pitkä (yli 50 m), keskipitkä (20–50 m) tai lyhyt (alle 20 m) × 3-rajan puoli, keski (±7 m keskilinjasta) tai 2-rajan puoli. Lyhyissä reunalaatikko on rajan tuntuma: kaista rajan vieressä, joka levenee kotipesää kohti (keskikiila on kotipesän edessä vain noin metrin levyinen), eli vaihtonäpyt rajaan erottuvat keskinäpyistä. Kuva on kotipesältä katsottuna, kotipesä alhaalla.</li>
          <li><b>Osuus</b> kertoo pelitavasta: kuinka suuri osa lyönneistä meni laatikkoon. Vertaa sarjaan: +5 = KPL lyö sinne 5 prosenttiyksikköä enemmän kuin sarjan joukkueet keskimäärin samoissa tilanteissa. Osuus ei ole hyvä tai huono, siksi se ei ole värikoodattu.</li>
          <li><b>Vaihto-%</b> kertoo tehosta: kuinka moni laatikon lyönneistä toi vaihdon eli onnistuneen kärkilyönnin (kärkietenijä eteni, 0-tilanteessa lyöjä pääsi kentälle, juoksu tai kunnari). Vihreä = sarjaa parempi, punainen = heikompi.</li>
          <li><b>Lue yhdessä:</b> paljon lyöntejä ja hyvä vaihto-% = toimiva ase. Paljon lyöntejä ja heikko vaihto-% = vastustaja on varautunut tai lyönti ei osu. Vähän lyöntejä ja hyvä vaihto-% = käyttämätön mahdollisuus (tarkista otanta).</li>
          <li><b>Vastustajat KPL:ää vastaan</b> = sama vastustajien lyönneistä. Värit käännetty: vihreä = vastustaja onnistui sarjaa heikommin eli KPL:n ulkopeli toimi siinä laatikossa.</li>
          <li><b>Rajaa tilanteella:</b> 0-tilanteen (kentälle pääsy), 1- ja 2-tilanteen sekä takatilanteen lyönnit ovat eri pelejä. Tilanne-, palo- ja lyöntivalinnat koskevat myös sarjavertailua.</li>
          <li><b>Tietty vastustaja:</b> valitse Vastustaja, niin näet miten KPL on lyönyt sitä vastaan (otteluiden määrä suluissa). Valinta säilyy, kun vaihdat Vastustajat KPL:ää vastaan -näkymään, eli näet saman parin toisinpäin. Sarjavertailu on silloinkin koko sarjan keskiarvo.</li>
          <li><b>Pieni otanta:</b> * = alle ${PIENI_N} lyöntiä. Yksittäisen pelaajan prosentit heiluvat paljon, katso myös lyöntimäärä.</li>
          <li><b>Laittomat:</b> laittoman lyönnin kohta on usein rajan takana ja vääristää reunalaatikoita. Valitse Laittomat pois, kun tutkit sijoittelua.</li>
        </ol></details>
      <nav class="tk-valilehdet vh-valilehdet" aria-label="Näkymä">
        <a class="chip" href="#/sisapeli/oma" aria-pressed="${S.nako === "oma"}">KPL:n sisäpeli</a>
        <a class="chip" href="#/sisapeli/vastaan" aria-pressed="${S.nako === "vastaan"}">Vastustajat KPL:ää vastaan</a></nav>
      <section class="paneeli sp-suodattimet">
        ${(() => {
          // 4.12.2026 (Juuso, Jugi): päällä olevat rajaukset näkyviin, ettei edellinen valinta (esim. vastustaja) jää huomaamatta
          const KT = { 0: "0-tilanne", 1: "1-tilanne", 2: "2-tilanne", T: "Takatilanne" };
          const valit = [
            S.vaihe !== "r" && ["vaihe", "Kaikki ottelut"],
            S.kansio != null && ["kansio", KT[S.kansio]],
            S.palot != null && ["palot", `${S.palot} paloa`],
            S.lyonti != null && ["lyonti", `${S.lyonti}. lyönti`],
            S.lyoja != null && ["lyoja", nimi(S.lyoja)],
            S.vastustaja && ["vastustaja", `${S.nako === "oma" ? "vs " : ""}${S.vastustaja}`],
            S.laittomat === "pois" && ["laittomat", "Laittomat pois"],
          ].filter(Boolean);
          return `<div class="sp-aktiiviset"><span class="sp-ryhma-n">Rajaukset</span>${valit.length
            ? valit.map(([k, t]) => `<button type="button" class="chip sp-poista" data-poista="${k}" title="Poista rajaus">${esc(t)} ×</button>`).join("") + `<button type="button" class="sp-tyhjenna" data-poista="kaikki">Tyhjennä valinnat</button>`
            : `<span class="pieni">Ei rajauksia: runkosarja, kaikki tilanteet ja lyönnit, koko ${S.nako === "oma" ? "joukkue" : "vastustajajoukko"}.</span>`}</div>`;
        })()}
        ${chipit("Sarja", "kausi", [...saatavilla.map((k) => [k, `Superpesis ${k}`]), ["talvi", "Talvisuper 2027", "Tulossa: Talvisuperin lyönnit tulevat, kun ottelut alkavat (KPL 9.1.2027)"]])}
        ${chipit("Ottelut", "vaihe", [["r", "Runkosarja"], ["k", "Kaikki"]])}
        ${chipit("Tilanne", "kansio", [[null, "Kaikki"], ["0", "0-tilanne"], ["1", "1-tilanne"], ["2", "2-tilanne"], ["T", "Takatilanne"]])}
        ${chipit("Palot", "palot", [[null, "Kaikki"], [0, "0"], [1, "1"], [2, "2"]])}
        ${chipit("Lyönti", "lyonti", [[null, "Kaikki"], [1, "1."], [2, "2."], [3, "3."]])}
        <div class="sp-ryhma"><label class="sp-ryhma-n" for="sp-lyoja">${S.nako === "oma" ? "Pelaaja" : "Lyöjä"}</label>
          <select id="sp-lyoja"><option value="">${S.nako === "oma" ? "Koko joukkue" : "Kaikki lyöjät"}</option>${lyojat.map(([id, n]) => `<option value="${id}"${S.lyoja === id ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
          <label class="sp-ryhma-n" for="sp-vast">Vastustaja</label><select id="sp-vast"><option value="">Kaikki</option>${vastustajat.map((v) => `<option value="${esc(v)}"${S.vastustaja === v ? " selected" : ""}>${esc(v)} (${otteluita(v)} ott.)</option>`).join("")}</select></div>
      </section>

      <div class="hu-kpi sp-kpi">
        <div><b class="num">${tunn.n}</b><span>lyöntiä · ${esc(kohde)}</span></div>
        <div><b class="num">${fi(tunn.vaihto)} %</b><span>vaihto · sarja ${fi(srTunn.vaihto)} % ${pp(tunn.vaihto, srTunn.vaihto, kaanna)}</span></div>
        <div><b class="num">${fi(tunn.palo)} %</b><span>palo tai haava · sarja ${fi(srTunn.palo)} %</span></div>
        <div><b class="num">${fi(tunn.koppi)} %</b><span>koppi · sarja ${fi(srTunn.koppi)} %</span></div>
        <div><b class="num">${fi(tunn.laiton)} %</b><span>laiton · sarja ${fi(srTunn.laiton)} %</span></div>
      </div>

      <section class="paneeli sp-kentta-paneeli">
        <div class="sp-kentta-paa"><h2 class="ko-h2">Laatikot · ${esc(kohde)}</h2><div class="sp-ryhma">${chipit("Kuva", "kuva", [["kentta", "Kenttä"], ["ruudukko", "Ruudukko"]])}${chipit("Laittomat", "laittomat", [["mukana", "Mukana"], ["pois", "Pois"]])}${chipit("Näytä", "vari", [["osuus", "Lyöntien osuus"], ["vaihto", "Vaihto-%"]])}</div></div>
        ${S.kuva === "kentta" ? `<div class="sp-kentta-kuva">${kenttaKuva(oma, sr, variF, kaanna, S.vari)}
          <ul class="sp-k-selite pieni">${S.vari === "vaihto"
            ? `<li><b>Näytä: Vaihto-%</b>. Iso luku = vaihto-% eli kuinka moni laatikon lyönneistä toi vaihdon. Väri: mitä tummempi, sitä ${kaanna ? "useammin vastustaja sai vaihdon" : "parempi vaihto-%"}.</li><li><b>sarja</b> = koko sarjan vaihto-% samassa laatikossa, suluissa ero prosenttiyksikköinä${kaanna ? " (vihreä = vastustaja onnistui sarjaa heikommin eli KPL:n ulkopeli toimi)" : " (vihreä = sarjaa parempi, punainen = heikompi)"}</li><li><b>osuus</b> = kuinka suuri osa lyönneistä meni laatikkoon, suluissa ero sarjaan</li>`
            : `<li><b>Näytä: Lyöntien osuus</b>. Iso luku = kuinka suuri osa lyönneistä meni laatikkoon. Väri: mitä tummempi, sitä enemmän lyöntejä.</li><li><b>sarja</b> = koko sarjan osuus samassa laatikossa, suluissa ero prosenttiyksikköinä (osuus ei ole hyvä tai huono, vaan kertoo pelitavasta)</li><li><b>V</b> = vaihto-% laatikon lyönneistä, suluissa ero sarjaan${kaanna ? " (vihreä = vastustaja onnistui sarjaa heikommin)" : " (vihreä = sarjaa parempi)"}</li>`}<li>Vaihda Näytä-valinnasta, kumpi luku on isona ja mihin väri perustuu.</li><li>Kentän rajat ja pesät miesten kentän mitoin. takakenttä on tiivistetty, jotta kenttä mahtuu ruudulle. Lyhyissä kiilat kotipesältä: reunat ovat rajan tuntuma (keskikiila kapenee kotipesää kohti), niissä näkyy osuus, vaihto-% ja lyöntimäärä (kpl). Vie hiiri laatikon päälle tai avaa Ruudukko, niin näet kaikki luvut.</li></ul></div>` : `
        <div class="sp-kentta" role="table" aria-label="Lyönnit laatikoittain">
          <span></span>${SARAKKEET.map((s) => `<span class="sp-sar">${s}</span>`).join("")}
          ${[0, 1, 2].map((r) => `<span class="sp-riv"><b>${RIVIT[r]}</b><small>${RIVI_ALA[r]}</small></span>${[0, 1, 2].map((c) => solu(oma.laatikot[r * 3 + c], r * 3 + c)).join("")}`).join("")}
          <span></span><span class="sp-koti" aria-hidden="true">▲ kotipesä</span>
        </div>`}
        <p class="vihje">Osuus = laatikon lyönnit / kaikki lyönnit valinnoilla. Vaihto = onnistunut kärkilyönti: kärkietenijä eteni (0-tilanteessa lyöjä pääsi kentälle), juoksu tai kunnari; takapalolliset kärkilyönnit mukana. Laittomat pois = laatikoissa ja taulukossa vain sallitut lyönnit (laittoman lyönnin kohta on usein rajan takana). Sarja = kaikkien Superpesis-joukkueiden lyönnit samoilla valinnoilla. ${kaanna ? "Vastustajien kohdalla vihreä = vastustaja onnistui sarjaa heikommin (KPL:n ulkopeli onnistui)." : "Vihreä = parempi kuin sarja."} * = alle ${PIENI_N} lyöntiä.</p>
      </section>

      ${ANALYYSI[S.kausi]?.[S.nako] ? `<section class="paneeli sp-analyysi">
        <h2 class="ko-h2">Tärkeimmät havainnot · Superpesis ${S.kausi}</h2>
        <p class="pieni">${S.nako === "oma" ? "KPL:n omat lyönnit" : "Vastustajien lyönnit KPL:ää vastaan"}, runkosarja, laittomat mukana. Sija = KPL:n sija 12 joukkueen joukossa${S.nako === "vastaan" ? " (1. = vastustajat onnistuivat vähiten)" : ""}. Luvut voi tarkistaa yllä olevista valinnoista.</p>
        <ol class="sp-havainnot">${ANALYYSI[S.kausi][S.nako].map(([o, t]) => `<li><b>${esc(o)}.</b> ${esc(t)}</li>`).join("")}</ol>
      </section>` : ""}
      <section class="paneeli sp-pelaajat">
        <div class="sp-kentta-paa"><h2 class="ko-h2">${onJoukkueet ? "Vastustajat joukkueittain" : S.nako === "oma" ? "Pelaajat laatikoittain" : "Vastustajien lyöjät"}</h2>
          ${S.nako === "vastaan" ? chipit("Ryhmittely", "ryhma", [["lyojat", "Lyöjittäin"], ["joukkueet", "Joukkueittain"]]) : ""}</div>
        <p class="pieni">Pikkukenttä = lyöntien jakauma laatikoihin (tummempi = enemmän). ${onJoukkueet ? "" : "Rivin klikkaus näyttää vain sen pelaajan laatikot."}</p>
        <div class="taulu-wrap"><table class="sp-taulu"><thead><tr><th>${onJoukkueet ? "Joukkue" : "Pelaaja"}</th><th class="n">Lyönnit</th><th class="n">Vaihto</th><th>Laatikot</th><th>Eniten</th><th class="n">Palo</th><th class="n">Koppi</th></tr></thead><tbody>
          ${ryhmat.map(({ avain, r }) => `<tr${onJoukkueet ? "" : ` data-lyoja="${avain}" tabindex="0"`} class="${!onJoukkueet && S.lyoja === avain ? "sp-valittu" : ""}">
            <td>${esc(onJoukkueet ? avain : nimi(avain))}</td><td class="n num">${r.n}</td>
            <td class="n num">${fi(r.vaihto)} %${r.n < PIENI_N ? "*" : ""}</td><td>${mini(r)}</td><td class="pieni">${esc(paa(r))}</td>
            <td class="n num pieni">${fi(r.palo)} %</td><td class="n num pieni">${fi(r.koppi)} %</td></tr>`).join("") || `<tr><td colspan="7" class="tyhja">Ei lyöntejä näillä valinnoilla.</td></tr>`}
        </tbody></table></div>
      </section>
      <p class="pieni sp-lahde">Lähde: pesistulokset.fi:n ottelutapahtumat, Superpesis 2026 (tilannekuva 4.12.2026). Lyönnin kohta kenttäkuvasta metreiksi: sivurajat ±42 m, kotipesä 0 m. Merkatut ja merkkaamattomat lyönnit tulevat näkymään, kun E-pesiksen data saadaan.</p>`;

    const oh = $(".sp-ohje", main); if (oh) oh.ontoggle = () => { S.ohjeAuki = oh.open; };
    const OLETUS = { vaihe: "r", kansio: null, palot: null, lyonti: null, lyoja: null, vastustaja: null, laittomat: "mukana" };
    $$("[data-poista]", main).forEach((b) => (b.onclick = () => {
      if (b.dataset.poista === "kaikki") Object.assign(S, OLETUS); else S[b.dataset.poista] = OLETUS[b.dataset.poista];
      piirra();
    }));
    $$("[data-s]", main).forEach((b) => (b.onclick = () => {
      const k = b.dataset.s, v = b.dataset.v;
      if (k === "kausi") { if (v === "talvi") return; S.kausi = +v; nayta(main, S.nako); return; }
      S[k] = v === "" ? null : ["palot", "lyonti"].includes(k) ? +v : v;
      piirra();
    }));
    $("#sp-lyoja", main).onchange = (e) => { S.lyoja = e.target.value ? +e.target.value : null; piirra(); };
    const vs = $("#sp-vast", main); if (vs) vs.onchange = (e) => { S.vastustaja = e.target.value || null; piirra(); };
    $$("[data-lyoja]", main).forEach((tr) => (tr.onclick = tr.onkeydown = (e) => {
      if (e.type === "keydown" && e.key !== "Enter") return;
      const id = +tr.dataset.lyoja; S.lyoja = S.lyoja === id ? null : id; piirra();
      $(".sp-kentta-paneeli", main)?.scrollIntoView({ behavior: "smooth", block: "start" });
    }));
  };
  if (S.lyoja != null && !rivit.some((r) => r.lyoja === S.lyoja)) S.lyoja = null;
  piirra();
}
