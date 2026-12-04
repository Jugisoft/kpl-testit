// Tavoiteseuranta (6.11.2026 Pelaajaseurantana, Jugin toive): valmennukselle yksi sivu ryhmän pelaajien tavoitteista.
// 12.11.2026 (Jugi): omatoimiset treenit siirretty Viikkokoosteeseen (avattavat rivit), sivu nimetty Tavoiteseurannaksi.
// #/seuranta, vain valmennus (myös PSU omille ryhmilleen).
import { haeSivuittain } from "../sivutus.js";
import { sb, tila, nimi, lataaTulokset } from "../db.js";
import { $, esc, testiParhaat, muotoile, palkki, pvm } from "../util.js";
import { tavoiteTila } from "./oma.js";
import { tanaanHki, maanantai, pvLyh } from "../kuormaydin.js";
import { laske as laskeMissio } from "./lyonnit.js";
import { hae as haeHm, lataaNimet, lohko as hmLohko, kytke as hmKytke } from "../huomiointi.js";
// 14.11.2026: valmentajan huomiointi tavoitteisiin ja lyöntimissioihin (js/huomiointi.js)
let HM = [];

let joukkue = null;
let valittu = ""; // 12.11.2026 (Jugi): yksittäisen pelaajan tavoitteet ("" = kaikki)
let ikaluokka = null; // 14.11.2026 (Jugi): suodatus syntymävuoden mukaan (null = kaikki)

export async function nayta(main) {
  if (!tila.ohjaaja) { location.replace("#/oma"); return; }
  const ryhmat = tila.joukkueet.filter((j) => tila.pelaajat.some((p) => p.joukkue_id === j.id && p.aktiivinen));
  if (!joukkue || !ryhmat.some((j) => j.id === joukkue)) joukkue = (ryhmat.find((j) => j.alue === "psu") || ryhmat[0])?.id;
  main.innerHTML = `<h1>Tavoiteseuranta</h1><p class="lataa">Ladataan…</p>`;
  if (!joukkue) { main.innerHTML = `<h1>Tavoiteseuranta</h1><p class="tyhja">Ei ryhmiä.</p>`; return; }
  const kaikkiPelaajat = tila.pelaajat.filter((p) => p.joukkue_id === joukkue && p.aktiivinen).sort((a, b) => nimi(a).localeCompare(nimi(b), "fi"));
  // Ikäluokat: ryhmän pelaajien syntymävuodet
  const ikaluokat = [...new Set(kaikkiPelaajat.map((p) => p.syntymavuosi).filter(Boolean))].sort((a, b) => b - a);
  if (ikaluokka && !ikaluokat.includes(ikaluokka)) ikaluokka = null;
  const pelaajat = ikaluokka ? kaikkiPelaajat.filter((p) => p.syntymavuosi === ikaluokka) : kaikkiPelaajat;
  const ids = pelaajat.map((p) => p.id);
  const viikko = maanantai(tanaanHki());

  const [tulokset, tavRes, lyojat, hm] = await Promise.all([
    lataaTulokset().then(testiParhaat),
    ids.length ? sb.from("tavoitteet").select("*").in("pelaaja_id", ids) : Promise.resolve({ data: [] }),
    sb.rpc("lyojat_pelaajat"),
    lataaNimet().then(() => haeHm(ids)),
  ]);
  HM = hm;
  // lyöntimissiot: omistaja (sähköposti) → ryhmän pelaaja
  const emailP = Object.fromEntries((lyojat.data || []).filter((x) => ids.includes(x.pelaaja_id)).map((x) => [x.email, x.pelaaja_id]));
  const emailit = Object.keys(emailP);
  const [msRes, kirjRes] = emailit.length ? await Promise.all([
    sb.from("lyonti_missiot").select("*").in("omistaja", emailit).eq("arkistoitu", false),
    // 4.12.2026: sivuittain – PSU:n kirjauksia on yli 1000 (Supabasen raja), jolloin osa jäi pois ja
    // missioluvut olivat pienempiä kuin pelaajan omassa lyöntipäiväkirjassa (Viljami Lammila, Jugi)
    haeSivuittain((a, l) => sb.from("lyonti_kirjaukset").select("id,omistaja,laji,pvm,maara").in("omistaja", emailit).order("id").range(a, l)).then((data) => ({ data })),
  ]) : [{ data: [] }, { data: [] }];
  const missiot = (msRes.data || []).map((m) => ({ m, p: tila.pelaaja[emailP[String(m.omistaja).toLowerCase()]], s: laskeMissio(m, kirjRes.data || []) })).filter((x) => x.p)
    .sort((a, b) => nimi(a.p).localeCompare(nimi(b.p), "fi"));
  const tav = tavRes.data || [];
  const uudet = tav.filter((g) => g.luotu.slice(0, 10) >= viikko).length;
  const tila_ = tavoiteRivit(tav, tulokset, viikko);
  const tavPelaajat = pelaajat.map((p) => ({ p, r: tila_.filter((x) => x.g.pelaaja_id === p.id) })).filter((x) => x.r.length);
  if (valittu && !tavPelaajat.some((x) => x.p.id === valittu)) valittu = "";

  main.innerHTML = `
    <div class="ko-paa">
      <div><p class="oma-yla">Valmennus</p><h1>Tavoiteseuranta</h1>
        <p class="ingressi">Pelaajien itse tai valmentajan asettamat testitavoitteet ja niiden eteneminen. Omatoimiset treenit näkyvät <a href="#/kooste">Viikkokoosteessa</a>.</p></div>
      <div class="rivi">
        ${ryhmat.length > 1 ? `<label class="kentta">Ryhmä<select id="se-ryhma">${ryhmat.map((r) => `<option value="${r.id}"${r.id === joukkue ? " selected" : ""}>${esc(r.nimi)}</option>`).join("")}</select></label>` : ""}
        ${ikaluokat.length > 1 ? `<label class="kentta">Ikäluokka<select id="se-ikaluokka"><option value="">Kaikki (${kaikkiPelaajat.length})</option>${ikaluokat.map((v) => `<option value="${v}"${v === ikaluokka ? " selected" : ""}>${v} syntyneet (${kaikkiPelaajat.filter((p) => p.syntymavuosi === v).length})</option>`).join("")}</select></label>` : ""}
        ${tavPelaajat.length ? `<label class="kentta">Pelaaja<select id="se-pelaaja"><option value="">Kaikki pelaajat (${tila_.length})</option>${tavPelaajat.map(({ p, r }) => { const ok = r.filter((x) => x.saavutettu).length; return `<option value="${p.id}"${p.id === valittu ? " selected" : ""}>${esc(nimi(p))} – ${r.length} ${r.length === 1 ? "tavoite" : "tavoitetta"}${ok ? `, ✓ ${ok}` : ""}</option>`; }).join("")}</select></label>` : ""}
      </div>
    </div>
    <div class="tagit ko-tagit">
      <span>Pelaajia<b>${pelaajat.length}</b></span>
      <span>Tavoitteita<b>${tav.length}${uudet ? ` (${uudet} uutta tällä viikolla)` : ""}</b></span>
      <span>Tavoite asetettu<b>${new Set(tav.map((g) => g.pelaaja_id)).size}/${pelaajat.length} pelaajalla</b></span>
    </div>
    ${(() => { const asettaneet = new Set(tav.map((g) => g.pelaaja_id)); const puuttuvat = pelaajat.filter((p) => !asettaneet.has(p.id)); return puuttuvat.length ? `<details class="ko-puuttuvat"><summary>Tavoite puuttuu ${puuttuvat.length} pelaajalta</summary><ul>${puuttuvat.map((p) => `<li>${esc(nimi(p))}</li>`).join("")}</ul></details>` : ""; })()}

    ${valittu ? pelaajanTavoitteet(tila.pelaaja[valittu], tila_.filter((x) => x.g.pelaaja_id === valittu)) : tavoiteOsio(tila_)}
    ${missioOsio(valittu ? missiot.filter((x) => x.p.id === valittu) : missiot)}`;
  hmKytke(main);

  const sel = $("#se-ryhma", main);
  if (sel) sel.onchange = () => { joukkue = +sel.value; valittu = ""; ikaluokka = null; nayta(main); };
  const ik = $("#se-ikaluokka", main);
  if (ik) ik.onchange = () => { ikaluokka = ik.value ? +ik.value : null; valittu = ""; nayta(main); };
  const pel = $("#se-pelaaja", main);
  if (pel) pel.onchange = () => { valittu = pel.value; nayta(main); };
  main.querySelectorAll("[data-valitse]").forEach((b) => (b.onclick = () => { valittu = b.dataset.valitse; nayta(main); }));
}

// Pelaajien tavoitteet (6.11.2026): kaikki ryhmän tavoitteet yhdessä taulukossa, tämän viikon uudet ensin.
function tavoiteRivit(rivit, tulokset, viikko) {
  return rivit.filter((g) => tila.testi[g.testi] && tila.pelaaja[g.pelaaja_id]).map((g) => {
    const omat = tulokset.filter((x) => x.pelaaja === g.pelaaja_id && x.testi === g.testi);
    return { g, uusi: g.luotu.slice(0, 10) >= viikko, ...tavoiteTila(g, omat) };
  }).sort((a, b) => (b.uusi - a.uusi) || (a.saavutettu - b.saavutettu) || nimi(tila.pelaaja[a.g.pelaaja_id]).localeCompare(nimi(tila.pelaaja[b.g.pelaaja_id]), "fi"));
}
const OTSIKOT = (nimiSarake = true) => `<div class="ko-tav-rivi ko-tav-otsikot" role="row">${nimiSarake ? '<span role="columnheader">Pelaaja</span>' : ""}<span role="columnheader">Testi</span><span role="columnheader">Tavoite</span><span role="columnheader">Lähtö → nyt</span><span role="columnheader">Eteneminen</span><span role="columnheader">Mennessä</span></div>`;
function tavRivi({ g, uusi, lahto, nyt, saavutettu, pct }, nimiSarake = true) {
  const T = tila.testi[g.testi];
  return `<div class="ko-tav-rivi${saavutettu ? " saavutettu" : ""}${nimiSarake ? "" : " ilman-nimea"}" role="row">
        ${nimiSarake ? `<span role="cell"><button class="se-nimi" data-valitse="${g.pelaaja_id}" title="Näytä vain tämän pelaajan tavoitteet">${esc(nimi(tila.pelaaja[g.pelaaja_id]))}</button>${uusi ? ' <span class="ko-uusi">uusi</span>' : ""}</span>` : ""}
        <span role="cell">${esc(T.nimi)}${!nimiSarake && uusi ? ' <span class="ko-uusi">uusi</span>' : ""}</span>
        <span role="cell" class="num">${saavutettu ? "✓ " : ""}${muotoile(g.arvo, g.testi)} <small>${esc(T.yksikko)}</small></span>
        <span role="cell" class="num">${lahto != null ? `${muotoile(lahto, g.testi)} → ${muotoile(nyt, g.testi)}` : "ei tuloksia"}</span>
        <span role="cell">${palkki(pct)}</span>
        <span role="cell" class="pieni">${g.takaraja ? pvm(g.takaraja) : "–"}<br>asetettu ${pvLyh(g.luotu.slice(0, 10))}</span>
        ${hmLohko(HM, g.pelaaja_id, "tavoite", g.id)}
      </div>`;
}
// Yksittäisen pelaajan tavoitteet (12.11.2026): odottavat ja saavutetut erikseen
function pelaajanTavoitteet(p, lista) {
  const odottaa = lista.filter((x) => !x.saavutettu), ok = lista.filter((x) => x.saavutettu);
  const ryhma = (otsikko, rivit, tyhja) => `<h3 class="se-ryhma-ots">${otsikko} <span class="num">${rivit.length}</span></h3>
    ${rivit.length ? `<div class="ko-tav" role="table" aria-label="${otsikko}">${OTSIKOT(false)}${rivit.map((x) => tavRivi(x, false)).join("")}</div>` : `<p class="tyhja">${tyhja}</p>`}`;
  return `<section class="paneeli">
    <div class="se-pelaaja-ots"><h2 class="ko-h2">${esc(nimi(p))}</h2><span class="pieni"><a href="#/oma/${p.id}">Pelaajan Keskus →</a> · <button class="se-nimi" data-valitse="">Näytä kaikki pelaajat</button></span></div>
    <div class="tagit ko-tagit"><span>Tavoitteita<b>${lista.length}</b></span><span>Odottaa<b>${odottaa.length}</b></span><span>Saavutettu<b>${ok.length}</b></span></div>
    ${ryhma("Odottavat", odottaa, "Kaikki tavoitteet saavutettu.")}
    ${ryhma("Saavutetut", ok, "Ei vielä saavutettuja tavoitteita.")}
  </section>`;
}
function tavoiteOsio(lista) {
  return `<section class="paneeli">
    <h2 class="ko-h2">Pelaajien tavoitteet</h2>
    <p class="pieni">Pelaajan itse tai valmentajan asettamat testitavoitteet. Lähtötaso = paras tulos ennen tavoitteen asettamista, nyt = paras sen jälkeen. Valitse pelaaja nimestä tai Pelaaja-valinnasta, niin näet hänen odottavat ja saavutetut tavoitteensa erikseen.</p>
    ${lista.length ? `<div class="ko-tav" role="table" aria-label="Pelaajien tavoitteet">
      ${OTSIKOT()}
      ${lista.map((x) => tavRivi(x)).join("")}
    </div>` : `<p class="tyhja">Ryhmän pelaajilla ei ole vielä tavoitteita. Pelaaja asettaa tavoitteen omassa Keskuksessaan (Tavoitteet → + Uusi tavoite).</p>`}
  </section>`;
}

// Lyöntimissiot (14.11.2026): ryhmän pelaajien käynnissä olevat missiot + valmentajan huomiointi
const luku = (x) => Math.round(x).toLocaleString("fi-FI");
function missioOsio(lista) {
  return `<section class="paneeli">
    <h2 class="ko-h2">Lyöntimissiot</h2>
    <p class="pieni">Pelaajien käynnissä olevat lyöntimissiot Lyöntipäiväkirjasta. Aikataulu = tehdyt lyönnit verrattuna tasaiseen tahtiin. Reaktio tai kommentti näkyy pelaajan omassa Keskuksessa.</p>
    ${lista.length ? `<ul class="se-missiot">${lista.map(({ m, p, s }) => `<li>
      <div class="rivi vali"><span><b>${esc(nimi(p))}</b> · ${esc(m.nimi || `${luku(m.tavoite)} × ${m.laji}`)} <small class="pieni">${esc(m.laji)} · päättyy ${pvm(m.loppu)}</small></span>
        <span class="num">${luku(s.tehty)} / ${luku(m.tavoite)} <small class="pieni">${s.valmis ? "valmis" : s.ero >= 0 ? `+${luku(s.ero)} tahdista` : `−${luku(-s.ero)} tahdista`}</small></span></div>
      ${palkki(s.pct)}
      ${hmLohko(HM, p.id, "missio", m.id)}
    </li>`).join("")}</ul>` : `<p class="tyhja">Ryhmän pelaajilla ei ole käynnissä olevia lyöntimissioita.</p>`}
  </section>`;
}
