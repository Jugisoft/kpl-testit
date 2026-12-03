// Pelaajat (3.12.2026, Jugi): Valmentajien huoneen yksi paikka pelaajaseurannalle. Korvaa vaiheittain Viikkokoosteen,
// Kuka tarvitsee huomiota -listan, Tavoite- ja Lyöntiseurannan sekä Pelaajien Keskuksen valmentajanäkymän.
// Suunnitelma: Jarvis-vault 02 Projektit/KPL Keskus/Suunnitelma – Seurannan selkeytys.md (Whiteboard).
// Vaihe 1: Tämä viikko – joukkueen toteutunut viikko (kollektiivisesti tehdyt treenit) ja tuleva viikko (treenien
// suunnitteluun), Huomio heti -kuittaukset ja pelaajat liikennevaloin; rivin klikkaus avaa pelaajan.
// MSU / PSU valitaan suodattimella ja valinta muistetaan. Laskenta: kuormaydin.js, huomioydin.js, viikkoydin.js.
import { sb, tila, nimi } from "../db.js";
import { $, $$, esc, ilmoita } from "../util.js";
import { laskeHuomio, renderoi as renderoiHuomio } from "./huomio.js";
import { lataaNimet, valmentajanNimi } from "../huomiointi.js";
import { lisaaPv, kooste as laskeKooste, pvLyh, VKP, T, lyhytOtsikko } from "../kuormaydin.js";
import { yhteisetTreenit, ilmoittautumiset, ohjelmatPaivittain, omatPaivittain } from "../viikkoydin.js";
import { omatAlueet, alueNimi } from "../huoneydin.js";

const VALILEHDET = [["viikko", "Tämä viikko"], ["pelaaja", "Pelaaja"], ["testit", "Testikehitys"]];
const ALUE_JOUKKUEET = { sp: [3], psu: [1, 2] };
const AVAIN = "kpl-pelaajat-valinta";
let valinta = (() => { try { return JSON.parse(localStorage.getItem(AVAIN)) || {}; } catch { return {}; } })();
let toteutunut = "nyt";   // nyt = tämä viikko, viime = edellinen viikko
const tallenna = () => { try { localStorage.setItem(AVAIN, JSON.stringify(valinta)); } catch { /* ohitetaan */ } };

async function omatValmennusalueet() {
  if (tila.admin) return ["sp", "psu"];
  // Katso käyttäjänä: katsotun valmentajan alueet
  const email = (tila.katselu?.email || tila.istunto?.user?.email || "").toLowerCase();
  const { data } = await sb.rpc("valmennuksen_jasenet");
  const mina = (data || []).find((x) => x.email === email) || { rooli: tila.rooli, valmennusalue: [] };
  return omatAlueet(mina).filter((a) => a !== "yhteinen");
}

export async function nayta(main, vl = "viikko") {
  if (!tila.ohjaaja) { location.replace("#/"); return; }
  if (!VALILEHDET.some(([k]) => k === vl)) vl = "viikko";
  const alueet = await omatValmennusalueet();
  if (!alueet.length) { main.innerHTML = `<h1>Pelaajat</h1><p class="ingressi">Tunnuksellesi ei ole vielä annettu valmennusaluetta (MSU tai PSU). Pyydä ylläpitäjää lisäämään se.</p>`; return; }
  if (!alueet.includes(valinta.alue)) valinta.alue = alueet[0];
  const joukkueet = tila.joukkueet.filter((j) => ALUE_JOUKKUEET[valinta.alue].includes(j.id) && tila.pelaajat.some((p) => p.joukkue_id === j.id && p.aktiivinen));
  if (!joukkueet.some((j) => j.id === valinta.joukkue)) valinta.joukkue = joukkueet[0]?.id;
  tallenna();

  main.innerHTML = `
    <header class="vh-paa">
      <div><p class="vh-murupolku"><a href="#/huone">← Valmentajien huone</a></p><h1>Pelaajat</h1>
        <p class="ingressi">Joukkueen viikko, pelaajat ja testikehitys yhdessä paikassa. Vain valmennukselle.</p></div>
      <div class="ps-suodatin">
        ${alueet.length > 1 ? `<div class="pieni-chipit" role="group" aria-label="Alue">${alueet.map((a) => `<button type="button" class="chip" data-alue="${a}" aria-pressed="${valinta.alue === a}">${esc(alueNimi(a))}</button>`).join("")}</div>` : ""}
        ${joukkueet.length > 1 ? `<div class="pieni-chipit" role="group" aria-label="Ryhmä">${joukkueet.map((j) => `<button type="button" class="chip" data-joukkue="${j.id}" aria-pressed="${valinta.joukkue === j.id}">${esc(j.nimi)}</button>`).join("")}</div>` : ""}
      </div>
    </header>
    <nav class="tk-valilehdet vh-valilehdet" aria-label="Pelaajat">${VALILEHDET.map(([k, t]) => `<a class="chip" href="#/pelaajaseuranta/${k}" aria-pressed="${vl === k}">${t}</a>`).join("")}</nav>
    <div id="ps-sisalto"><p class="lataa">Lasketaan…</p></div>`;
  $$("[data-alue]", main).forEach((b) => (b.onclick = () => { valinta.alue = b.dataset.alue; valinta.joukkue = null; nayta(main, vl); }));
  $$("[data-joukkue]", main).forEach((b) => (b.onclick = () => { valinta.joukkue = +b.dataset.joukkue; nayta(main, vl); }));
  const s = $("#ps-sisalto", main);
  if (!valinta.joukkue) { s.innerHTML = `<p class="tyhja">Alueella ei ole aktiivisia pelaajia.</p>`; return; }
  try {
    if (vl === "viikko") await tamaViikko(s, valinta.joukkue);
    else if (vl === "pelaaja") pelaajaValinta(s, valinta.joukkue);
    else testikehitys(s);
  } catch (e) { console.error(e); s.innerHTML = `<p class="pieni">Tietoja ei voitu ladata: ${esc(e.message || e)}</p>`; }
}

// ---------- Tämä viikko ----------
async function tamaViikko(s, joukkue) {
  const ctx = await laskeHuomio(joukkue);
  const { pelaajat, nh, data, k, vk, tn } = ctx;
  const ids = pelaajat.map((p) => p.id);
  const tulevaVk = lisaaPv(vk, 7);
  const [ohjRes, kuit] = await Promise.all([
    sb.from("ohjelma").select("pelaaja_id,joukkue_id,paiva,viikko,otsikko").or(`joukkue_id.eq.${joukkue}${ids.length ? `,pelaaja_id.in.(${ids.join(",")})` : ""}`).limit(5000),
    sb.from("kooste_kuittaukset").select("*").eq("joukkue_id", joukkue).eq("viikko", vk),
    lataaNimet(),
  ]);
  const tapahtumat = nh.tapahtumat || [];
  const ilmo = ilmoittautumiset(data.ilmo, ids);
  // toteutunut osallistuminen tapahtumittain: kokoa() on jo päätellyt jokaiselle pelaajalle mukana / OUT / poissa
  const mukana = new Map();
  for (const id of ids) for (const r of data.tulos[id]?.ryhma || []) if (r.mukana) mukana.set(r.uid, (mukana.get(r.uid) || 0) + 1);

  const totVk = toteutunut === "viime" ? lisaaPv(vk, -7) : vk;
  const kTot = toteutunut === "viime" ? laskeKooste(pelaajat.map((p) => ({ id: p.id, nimi: nimi(p), profiili: p.treeniprofiili, rivit: data.tulos[p.id] })), totVk, tn) : k;
  const yTot = yhteisetTreenit(tapahtumat, totVk, tn), yTul = yhteisetTreenit(tapahtumat, tulevaVk, tn);
  const omatPv = omatPaivittain(data.omat, totVk);
  const ohjTul = ohjelmatPaivittain(ohjRes.data || [], tulevaVk);
  const tunnit = (min) => (min >= 60 ? `${(min / 60).toFixed(1).replace(".", ",")} h` : `${min} min`);
  const mediaani = (a) => { const x = [...a].sort((p, q) => p - q); return x.length ? x[Math.floor(x.length / 2)] : 0; };
  const pelitTul = yTul.paivat.flatMap((p) => p.tapahtumat).filter((e) => e.tila !== "peruttu" && (e.tyyppi === "peli" || e.tyyppi === "testi")).length;
  const tulUid = new Set(yTul.paivat.flatMap((p) => p.tapahtumat).map((e) => e.uid));
  const merkinneet = new Set((data.ilmo || []).filter((r) => tulUid.has(r.uid) && ids.includes(r.pelaaja_id)).map((r) => r.pelaaja_id)).size;
  const ilmoKaytossa = (data.ilmo || []).some((r) => tulUid.has(r.uid)) || joukkue !== 3;

  // Huomio heti (tämä viikko): kovat kuormavaroitukset, kuittaus poistaa kaikilta näkyvistä (sama taulu kuin Viikkokoosteessa)
  const kuittaukset = new Map((kuit.data || []).map((x) => [x.pelaaja_id, x]));
  const varoitukset = k.havainnot.filter((h) => h.taso === "varoitus");
  const kiireet = varoitukset.filter((h) => !kuittaukset.has(h.pelaajaId)), kuitatut = varoitukset.filter((h) => kuittaukset.has(h.pelaajaId));

  const tapahtumaRivi = (e, tuleva) => {
    const ty = T[e.tyyppi] || T.laji, x = ilmo.get(e.uid), m = mukana.get(e.uid);
    const osall = e.tila === "peruttu" ? "peruttu"
      : tuleva ? (x ? `<span title="IN / OUT / ei merkintää">IN ${x.in} · OUT ${x.out} · ? ${x.merkitsematta}</span>` : ilmoKaytossa ? '<span class="tyhja">ei merkintöjä</span>' : "")
      : e.tila === "tehty" ? `${m || 0}/${ids.length} mukana` : e.tila === "tanaan" ? "tänään" : "tulossa";
    return `<li class="ps-tap ps-t-${e.tila}${e.tyyppi === "peli" || e.tyyppi === "testi" ? " ps-tarkea" : ""}">
      <i style="background:${ty.vari}" title="${esc(ty.nimi)}"></i>
      <span class="ps-tap-nimi">${e.alku ? `<b class="num">${esc(e.alku.slice(0, 5))}</b> ` : ""}${esc(lyhytOtsikko(e.otsikko))}</span>
      <span class="ps-tap-os num">${osall}</span></li>`;
  };
  const paivaLista = (y, tuleva) => `<ol class="ps-paivat">${y.paivat.map((p, i) => {
    const ohj = tuleva ? ohjTul.paivat[i] : [];
    const omat = tuleva ? 0 : omatPv[i];
    const tyhja = !p.tapahtumat.length && !ohj.length && !omat;
    return `<li class="ps-pv${p.pvm === tn ? " ps-tanaan" : ""}${tyhja ? " ps-vapaa" : ""}">
      <span class="ps-pv-nimi"><b>${VKP[i]}</b> <span class="num">${pvLyh(p.pvm)}</span></span>
      <div>${tyhja ? '<span class="tyhja">–</span>' : ""}
        ${p.tapahtumat.length ? `<ul class="ps-tapahtumat">${p.tapahtumat.map((e) => tapahtumaRivi(e, tuleva)).join("")}</ul>` : ""}
        ${ohj.length ? `<ul class="ps-ohjelmat">${ohj.map((o) => `<li>${esc(o.otsikko)} <small>${o.koko ? "koko ryhmä" : `${o.pelaajia} pelaaja${o.pelaajia === 1 ? "" : "a"}`}</small></li>`).join("")}</ul>` : ""}
        ${omat ? `<p class="ps-omat pieni">Omatoimisia: ${omat} pelaaja${omat === 1 ? "" : "a"}</p>` : ""}
      </div></li>`;
  }).join("")}</ol>`;
  const luku = (arvo, teksti, title = "") => `<div${title ? ` title="${esc(title)}"` : ""}><b class="num">${arvo}</b><span>${teksti}</span></div>`;

  s.innerHTML = `
    ${kiireet.length ? `<section class="paneeli ko-kiire ps-kiire" aria-label="Huomio heti">
      <h2 class="ko-h2">Huomio heti</h2>
      <ul class="ku-huomiot">${kiireet.map((h) => `<li class="varoitus"><span aria-hidden="true">▲</span><span>${esc(h.teksti)}</span><span class="ps-kiire-napit"><a class="btn pieni-nappi" href="#/oma/${h.pelaajaId}">Avaa pelaaja</a><button type="button" class="btn pieni-nappi" data-kuittaa="${h.pelaajaId}" title="Merkitse hoidetuksi – poistuu kaikilta näkyvistä">✓ Kuittaa hoidetuksi</button></span></li>`).join("")}</ul>
    </section>` : ""}
    ${kuitatut.length ? `<details class="paneeli ko-kuitatut"><summary>Kuitatut varoitukset (${kuitatut.length})</summary>
      <ul class="ku-huomiot">${kuitatut.map((h) => { const q = kuittaukset.get(h.pelaajaId); return `<li><span aria-hidden="true">✓</span><span>${esc(h.teksti)}<small class="pieni ko-kuittaaja">Kuittasi ${esc(valmentajanNimi(q.kuittaaja))} ${new Date(q.kuitattu).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki", dateStyle: "short", timeStyle: "short" })}</small></span><button type="button" class="btn pieni-nappi" data-palauta="${h.pelaajaId}">Palauta</button></li>`; }).join("")}</ul>
    </details>` : ""}

    <div class="ps-grid">
      <section class="paneeli ps-viikko" aria-labelledby="ps-tot">
        <header class="ps-otsikko"><div><h2 class="ko-h2" id="ps-tot">Toteutunut</h2><p class="pieni">${pvLyh(totVk)}–${pvLyh(lisaaPv(totVk, 6))}${toteutunut === "nyt" ? ` · laskettu ${pvLyh(k.viite)} asti` : ""}</p></div>
          <div class="pieni-chipit" role="group" aria-label="Toteutunut viikko"><button type="button" class="chip" data-tot="nyt" aria-pressed="${toteutunut === "nyt"}">Tämä viikko</button><button type="button" class="chip" data-tot="viime" aria-pressed="${toteutunut === "viime"}">Viime viikko</button></div></header>
        <div class="hu-kpi ps-kpi">
          ${luku(`${yTot.tehty}/${yTot.suunniteltu}`, "yhteistä treeniä pidetty", yTot.peruttu ? `Peruttu ${yTot.peruttu}` : "")}
          ${luku(kTot.os == null ? "–" : `${kTot.os} %`, "osallistuminen", joukkue === 3 ? "Miehet: mukana, ellei pelaaja ole merkinnyt Olin poissa" : "Vain IN Nimenhuudossa = mukana")}
          ${luku(`${kTot.kirjanneet}/${kTot.rivit.length}`, "kirjasi omatoimisia")}
          ${luku(tunnit(mediaani(kTot.rivit.map((r) => r.min))), "treeniaika / pelaaja", "Mediaani: yhteiset + omatoimiset + lyönnit")}
        </div>
        ${paivaLista(yTot, false)}
      </section>

      <section class="paneeli ps-viikko" aria-labelledby="ps-tul">
        <header class="ps-otsikko"><div><h2 class="ko-h2" id="ps-tul">Tuleva viikko</h2><p class="pieni">${pvLyh(tulevaVk)}–${pvLyh(lisaaPv(tulevaVk, 6))} · treenien suunnitteluun</p></div></header>
        <div class="hu-kpi ps-kpi">
          ${luku(yTul.suunniteltu, "yhteistä treeniä")}
          ${luku(pelitTul, "peliä tai testiä")}
          ${ilmoKaytossa ? luku(`${merkinneet}/${ids.length}`, "merkinnyt IN/OUT", "Pelaajat, joilla on vähintään yksi IN- tai OUT-merkintä tulevan viikon tapahtumiin") : ""}
          ${luku(ohjTul.pelaajia, "pelaajalla valmennuksen ohjelma")}
        </div>
        ${ohjTul.viikolle.length ? `<p class="pieni ps-viikolle">Koko viikolle: ${ohjTul.viikolle.map((o) => `${esc(o.otsikko)} (${o.koko ? "koko ryhmä" : `${o.pelaajia} pel.`})`).join(" · ")}</p>` : ""}
        ${paivaLista(yTul, true)}
      </section>
    </div>

    <section class="paneeli ps-pelaajat" aria-labelledby="ps-pel">
      <h2 class="ko-h2" id="ps-pel">Pelaajat</h2>
      <p class="pieni">Eniten huomiota tarvitsevat ylimpänä. Avaa pelaaja klikkaamalla riviä. <span class="ps-mobiili-selite">Pallot: ${joukkue === 3 ? "suunnitelma" : "läsnäolo"} · kuorma · kirjaukset · tavoitteet · lyöntimissio · testit.</span></p>
      <div id="ps-hu"></div>
    </section>
    <p class="pieni ps-arkisto">Sunnuntain koosteet ja maanantain IN/OUT-raportit: <a href="#/huone/raportit">Valmentajien huone → Raportit</a>.</p>`;

  renderoiHuomio($("#ps-hu", s), ctx, null, { avaa: (pid) => { location.hash = `#/oma/${pid}`; } });
  $$("[data-tot]", s).forEach((b) => (b.onclick = () => { toteutunut = b.dataset.tot; tamaViikko(s, joukkue); }));
  $$("[data-kuittaa]", s).forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    const { error } = await sb.from("kooste_kuittaukset").insert({ joukkue_id: joukkue, viikko: vk, pelaaja_id: b.dataset.kuittaa, taso: "varoitus" });
    if (error && error.code !== "23505") { b.disabled = false; ilmoita("Kuittaus epäonnistui: " + error.message, true); return; }
    ilmoita("Kuitattu hoidetuksi"); tamaViikko(s, joukkue);
  }));
  $$("[data-palauta]", s).forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("kooste_kuittaukset").delete().match({ joukkue_id: joukkue, viikko: vk, pelaaja_id: b.dataset.palauta, taso: "varoitus" });
    if (error) { ilmoita("Palautus epäonnistui: " + error.message, true); return; }
    tamaViikko(s, joukkue);
  }));
}

// ---------- Pelaaja ja Testikehitys (vaiheet 2–3; siihen asti linkit nykyisiin sivuihin) ----------
function pelaajaValinta(s, joukkue) {
  const pelaajat = tila.pelaajat.filter((p) => p.joukkue_id === joukkue && p.aktiivinen && p.treeniprofiili !== "ei_b").sort((a, b) => nimi(a).localeCompare(nimi(b), "fi"));
  s.innerHTML = `<section class="paneeli">
    <h2 class="ko-h2">Valitse pelaaja</h2>
    <p class="pieni">Pelaajan oma sivu kokoaa viikon, kuorman, tavoitteet, missiot ja testit. Tulossa: Treenikeskus ja syväsukellus samalle sivulle.</p>
    <div class="ps-pelaajalista">${pelaajat.map((p) => `<a class="chip" href="#/oma/${p.id}">${esc(nimi(p))}</a>`).join("")}</div>
  </section>`;
}
function testikehitys(s) {
  s.innerHTML = `<section class="paneeli">
    <h2 class="ko-h2">Testikehitys</h2>
    <p class="pieni">Tulossa tähän välilehteen: kokonaisvertailu ja eniten parantaneet yhdessä. Siihen asti:</p>
    <p class="ps-pelaajalista"><a class="btn" href="#/huone/pelaaja">Kokonaisvertailu</a> <a class="btn" href="#/kehittyneet">Eniten parantaneet</a></p>
  </section>`;
}
