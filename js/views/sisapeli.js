// Sisäpelin lyönnit (4.12.2026, Jugi + Anssi): Valmentajien huone → MSU:n pelitapa lyöntien kohdistumisena.
// Kenttä 3 × 3 laatikkoon: mihin KPL:n lyönnit kohdistuivat, tuliko vaihto ja miten jakauma eroaa sarjasta;
// pelaajittain laatikot. Toinen näkymä: vastustajien lyönnit KPL:ää vastaan (miten vaihdot on tehty KPL:ää vastaan).
// Data: YDIN 2027 -repon lyonnit_<kausi>/joukkueet/KPL.json ja sarja.json (pesistulokset.fi:n ottelutapahtumat,
// iltaajo). Laskenta js/sisapeliydin.js. Talvisuper omana sarjanaan, kun sen lyönnit tulevat YDINiin (KPL 9.1.2027).
// Myöhemmin: E-pesiksen merkatut / merkkaamattomat lyönnit samaan näkymään, kun data saadaan.
import { tila } from "../db.js";
import { $, $$, esc } from "../util.js";
import { purku, suodata, ruudukko, sarjanRuudukko, ryhmittain } from "../sisapeliydin.js";

const LAHDE = "https://raw.githubusercontent.com/Jugisoft/ydin-2027/main/data/out";
const JOUKKUE = "KPL";
const KAUDET = [2027, 2026];   // Superpesis; lisää uusi kausi alkuun
const RIVIT = ["Pitkä", "Keskipitkä", "Lyhyt"], RIVI_ALA = ["yli 50 m", "20–50 m", "alle 20 m"];
const SARAKKEET = ["3-rajan puoli", "Keski", "2-rajan puoli"];
const LAATIKKO_NIMI = (b) => `${RIVIT[Math.floor(b / 3)].toLowerCase()} ${["3-rajan puolelle", "keskelle", "2-rajan puolelle"][b % 3]}`;
const PIENI_N = 10;

const muisti = new Map();
const hae = (polku) => {
  if (!muisti.has(polku)) muisti.set(polku, fetch(`${LAHDE}/${polku}`, { cache: "no-cache" }).then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return muisti.get(polku);
};

const S = { nako: "oma", kausi: null, vaihe: "r", kansio: null, palot: null, lyonti: null, lyoja: null, vastustaja: null, vari: "osuus", ryhma: "lyojat", laittomat: "mukana" };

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
  if (!(tila.valmennus || tila.admin)) { location.replace("#/huone"); return; }
  S.nako = nako === "vastaan" ? "vastaan" : "oma";
  main.innerHTML = `<p class="lataa">Ladataan lyöntejä…</p>`;
  const saatavilla = [];
  for (const k of KAUDET) { const d = await hae(`lyonnit_${k}/joukkueet/${JOUKKUE}.json`); if (d) saatavilla.push(k); }
  if (!saatavilla.length) { main.innerHTML = `<h1>Sisäpelin lyönnit</h1><p class="tyhja">Lyöntidataa ei saatu ladattua (YDIN 2027 -repo).</p>`; return; }
  if (!saatavilla.includes(S.kausi)) S.kausi = saatavilla[0];
  const [D, sarja] = await Promise.all([hae(`lyonnit_${S.kausi}/joukkueet/${JOUKKUE}.json`), hae(`lyonnit_${S.kausi}/sarja.json`)]);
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
    const kohde = S.lyoja != null ? nimi(S.lyoja) : S.nako === "oma" ? "KPL" : S.vastustaja ? `${S.vastustaja} KPL:ää vastaan` : "Vastustajat KPL:ää vastaan";

    const solu = (b, i) => {
      const s = sr.laatikot[i], vari = S.vari === "osuus" ? b.osuus / maxO : b.vaihto == null ? 0 : Math.max(0, Math.min(1, (b.vaihto - 20) / 60));
      const pieni = b.n < PIENI_N;
      return `<div class="sp-laatikko${pieni ? " sp-pieni" : ""}" style="--t:${(0.08 + 0.62 * vari).toFixed(2)}" title="${esc(LAATIKKO_NIMI(i))}: ${b.n} lyöntiä">
        <div class="sp-l-osuus"><b class="num">${fi(b.osuus)} %</b><small>sarja ${fi(s.osuus)} % ${pp(b.osuus, s.osuus, null)}</small></div>
        <div class="sp-l-vaihto">Vaihto <b class="num">${b.vaihto == null ? "–" : `${fi(b.vaihto)} %`}</b>${pieni ? "*" : ""} <small>sarja ${fi(s.vaihto)} % ${pieni ? "" : pp(b.vaihto, s.vaihto, kaanna)}</small></div>
        <div class="sp-l-n num">${b.n} lyöntiä</div></div>`;
    };
    const mini = (r) => `<span class="sp-mini" aria-hidden="true">${r.laatikot.map((b) => `<i style="--t:${(0.06 + 0.8 * (b.osuus / Math.max(1, ...r.laatikot.map((x) => x.osuus)))).toFixed(2)}"></i>`).join("")}</span>`;
    const paa = (r) => { const b = r.laatikot.reduce((m, x, i) => (x.n > r.laatikot[m].n ? i : m), 0); return r.n ? `${LAATIKKO_NIMI(b)} ${fi(r.laatikot[b].osuus)} %` : "–"; };
    const ryhmat = S.nako === "vastaan" && S.ryhma === "joukkueet" ? ryhmittain(suodata(rivit, { ...suod, lyoja: S.lyoja }), (r) => r.vastustaja) : ryhmittain(suodata(rivit, { ...suod, vastustaja: S.vastustaja }), (r) => r.lyoja);
    const onJoukkueet = S.nako === "vastaan" && S.ryhma === "joukkueet";

    main.innerHTML = `
      <header class="vh-paa"><div><p class="vh-murupolku"><a href="#/huone">← Valmentajien huone</a></p><h1>Sisäpelin lyönnit</h1>
        <p class="ingressi">Mihin lyönnit kohdistuvat ja tuleeko vaihto. Kenttä on jaettu yhdeksään laatikkoon kotipesän takaa katsottuna. Vain valmennukselle.</p></div></header>
      <nav class="tk-valilehdet vh-valilehdet" aria-label="Näkymä">
        <a class="chip" href="#/sisapeli/oma" aria-pressed="${S.nako === "oma"}">KPL:n sisäpeli</a>
        <a class="chip" href="#/sisapeli/vastaan" aria-pressed="${S.nako === "vastaan"}">Vastustajat KPL:ää vastaan</a></nav>
      <section class="paneeli sp-suodattimet">
        ${chipit("Sarja", "kausi", [...saatavilla.map((k) => [k, `Superpesis ${k}`]), ["talvi", "Talvisuper 2027", "Tulossa: Talvisuperin lyönnit tulevat, kun ottelut alkavat (KPL 9.1.2027)"]])}
        ${chipit("Ottelut", "vaihe", [["r", "Runkosarja"], ["k", "Kaikki"]])}
        ${chipit("Tilanne", "kansio", [[null, "Kaikki"], ["0", "0-tilanne"], ["1", "1-tilanne"], ["2", "2-tilanne"], ["T", "Takatilanne"]])}
        ${chipit("Palot", "palot", [[null, "Kaikki"], [0, "0"], [1, "1"], [2, "2"]])}
        ${chipit("Lyönti", "lyonti", [[null, "Kaikki"], [1, "1."], [2, "2."], [3, "3."]])}
        <div class="sp-ryhma"><label class="sp-ryhma-n" for="sp-lyoja">${S.nako === "oma" ? "Pelaaja" : "Lyöjä"}</label>
          <select id="sp-lyoja"><option value="">${S.nako === "oma" ? "Koko joukkue" : "Kaikki lyöjät"}</option>${lyojat.map(([id, n]) => `<option value="${id}"${S.lyoja === id ? " selected" : ""}>${esc(n)}</option>`).join("")}</select>
          ${S.nako === "vastaan" ? `<label class="sp-ryhma-n" for="sp-vast">Vastustaja</label><select id="sp-vast"><option value="">Kaikki</option>${vastustajat.map((v) => `<option${S.vastustaja === v ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>` : ""}</div>
      </section>

      <div class="hu-kpi sp-kpi">
        <div><b class="num">${tunn.n}</b><span>lyöntiä · ${esc(kohde)}</span></div>
        <div><b class="num">${fi(tunn.vaihto)} %</b><span>vaihto · sarja ${fi(srTunn.vaihto)} % ${pp(tunn.vaihto, srTunn.vaihto, kaanna)}</span></div>
        <div><b class="num">${fi(tunn.palo)} %</b><span>palo tai haava · sarja ${fi(srTunn.palo)} %</span></div>
        <div><b class="num">${fi(tunn.koppi)} %</b><span>koppi · sarja ${fi(srTunn.koppi)} %</span></div>
        <div><b class="num">${fi(tunn.laiton)} %</b><span>laiton · sarja ${fi(srTunn.laiton)} %</span></div>
      </div>

      <section class="paneeli sp-kentta-paneeli">
        <div class="sp-kentta-paa"><h2 class="ko-h2">Laatikot · ${esc(kohde)}</h2><div class="sp-ryhma">${chipit("Laittomat", "laittomat", [["mukana", "Mukana"], ["pois", "Pois"]])}${chipit("Väri", "vari", [["osuus", "Lyöntien osuus"], ["vaihto", "Vaihto-%"]])}</div></div>
        <div class="sp-kentta" role="table" aria-label="Lyönnit laatikoittain">
          <span></span>${SARAKKEET.map((s) => `<span class="sp-sar">${s}</span>`).join("")}
          ${[0, 1, 2].map((r) => `<span class="sp-riv"><b>${RIVIT[r]}</b><small>${RIVI_ALA[r]}</small></span>${[0, 1, 2].map((c) => solu(oma.laatikot[r * 3 + c], r * 3 + c)).join("")}`).join("")}
          <span></span><span class="sp-koti" aria-hidden="true">▲ kotipesä</span>
        </div>
        <p class="vihje">Osuus = laatikon lyönnit / kaikki lyönnit valinnoilla. Vaihto = onnistunut kärkilyönti: kärkietenijä eteni (0-tilanteessa lyöjä pääsi kentälle), juoksu tai kunnari; takapalolliset kärkilyönnit mukana. Laittomat pois = laatikoissa ja taulukossa vain sallitut lyönnit (laittoman lyönnin kohta on usein rajan takana). Sarja = kaikkien Superpesis-joukkueiden lyönnit samoilla valinnoilla. ${kaanna ? "Vastustajien kohdalla vihreä = vastustaja onnistui sarjaa heikommin (KPL:n ulkopeli onnistui)." : "Vihreä = parempi kuin sarja."} * = alle ${PIENI_N} lyöntiä.</p>
      </section>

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
      <p class="pieni sp-lahde">Lähde: pesistulokset.fi:n ottelutapahtumat (YDIN 2027, päivittyy iltaisin). Lyönnin kohta kenttäkuvasta metreiksi: sivurajat ±42 m, kotipesä 0 m. Merkatut ja merkkaamattomat lyönnit tulevat näkymään, kun E-pesiksen data saadaan.</p>`;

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
