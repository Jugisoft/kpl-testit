// Pelaajan oma Keskus (1.11.2026): #/oma (oma sivu) ja #/oma/<pelaaja_id> (valmentaja katsoo pelaajan sivua).
// Viikon ohjelma (valmentaja antaa pelaajalle tai koko ryhmälle, pelaaja kuittaa), tavoitteet (pelaaja ja valmentaja
// asettavat testeihin), omat testit, reaktioajat ja lyöntimissiot. Oikeudet rajataan tietokannassa (RLS).
import { sb, tila, nimi, lataaTulokset, SUPABASE_URL } from "../db.js";
import { $, $$, esc, muotoile, muotoileMuutos, pvm, pvmLyhyt, kausi, paras, parannus, testiParhaat, kuva, ilmoita, palkki } from "../util.js";
import { laske as laskeMissio } from "./lyonnit.js";
import { piirraMinunPeli } from "../minunpeli.js";
import { piirraMinunPeliTilastot } from "../minunpeli_tilastot.js";
import { piirraLyontianalyysi } from "../lyontianalyysi.js";
import { piirraTalvisuper } from "../talvisuper.js";
import { kayttaaTreenikeskusta, piirraViikkokortti } from "./treenikeskus.js";
import { haeSopimus, sopimusTeksti, haeSiirtomarkkinat, sopimusHakemisto } from "../keskus.js";
import { piirraKuorma, luokitteluTagi, kytkeLuokittelu, poissaNappi, kytkePoissaolot, rasitusValinta, kytkeRasitus, haeOhjelmat } from "../kuorma.js";
import { osat as tapOsat, lyhytOtsikko, oletusRpe } from "../kuormaydin.js";
import { hae as haeHm, lataaNimet, lohko as hmLohko, kytke as hmKytke, valmentajaltaKortti, merkitseNahdyiksi } from "../huomiointi.js";
import { haeViestit, haeLukemattomat, viestiLomake, kytkeViestiLomake, viestiBanneri, kytkeViestiBanneri, nollaaCache as nollaaViestiCache } from "../viestit.js";

const PAIVA = 864e5;
let HM = []; // 14.11.2026: valmentajan huomioinnit tälle pelaajalle (js/huomiointi.js)
const tanaan = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Helsinki" });
const lisaaPv = (s, n) => new Date(new Date(s + "T12:00:00Z").getTime() + n * PAIVA).toISOString().slice(0, 10);
const maanantai = (s) => { const d = new Date(s + "T12:00:00Z"); return lisaaPv(s, -((d.getUTCDay() + 6) % 7)); };
function viikkoNro(s) { // ISO-viikko
  const d = new Date(s + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 3 - ((d.getUTCDay() + 6) % 7));
  const v1 = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  return 1 + Math.round(((d - v1) / PAIVA - 3 + ((v1.getUTCDay() + 6) % 7)) / 7);
}
const luku = (s) => { const x = parseFloat(String(s).replace(",", ".").replace(/\s/g, "")); return Number.isFinite(x) ? x : null; };
const omaEmail = () => (tila.istunto?.user?.email || "").toLowerCase();

let viikko = maanantai(tanaan());
let pid = null;
let upotettu = false;   // 3.12.2026: Pelaajat-näkymän Pelaaja-välilehti piirtää sivun ilman omaa otsikkoa

// Pelaajat → Pelaaja → Viikko ja ohjelma (valmentaja): sama sivu ilman otsikkoaluetta (otsikko on Pelaajat-näkymässä)
export async function piirraUpotettu(el, id) {
  upotettu = true; pid = id;
  await piirra(el);
}

export async function nayta(main, id) {
  upotettu = false;
  pid = id || tila.omaPelaaja || null;
  if (!pid || !tila.pelaaja[pid]) {
    if (tila.ohjaaja) return valitsePelaaja(main);
    main.innerHTML = `<h1>Oma Keskus</h1><p class="ingressi">Tunnustasi ei ole vielä liitetty pelaajaan. Pyydä ylläpitäjää liittämään se (Hallinta → Käyttäjät → sarake Pelaaja), niin näet täällä Minun pelini -osion, omat testisi, tavoitteesi ja viikon ohjelman.</p>`;
    return;
  }
  await piirra(main);
}

function valitsePelaaja(main) {
  const ryhmat = tila.joukkueet.map((j) => [j, tila.pelaajat.filter((p) => p.joukkue_id === j.id && p.aktiivinen)]).filter(([, ps]) => ps.length);
  main.innerHTML = `<h1>Pelaajien oma Keskus</h1>
    <p class="ingressi">Valitse pelaaja, niin näet hänen sivunsa: viikon ohjelman, tavoitteet ja testit. Voit antaa ohjelmaa ja asettaa tavoitteita.</p>
    ${ryhmat.map(([j, ps]) => `<h2>${esc(j.nimi)}</h2><div class="oma-pelaajat">${ps.map((p) => `<a class="oma-pelaajalinkki" href="#/oma/${p.id}">${kuva(p)}<span>${esc(nimi(p))}<small class="oma-sop" data-sop="${esc(nimi(p))}"></small></span></a>`).join("")}</div>`).join("")}`;
  // 27.11.2026: sopimusvuosi pelaajan nimen alle (siirtomarkkinoiden kokoonpanot)
  haeSiirtomarkkinat().then((sm) => { const h = sopimusHakemisto(sm);
    $$("[data-sop]", main).forEach((el) => { const so = h.get(el.dataset.sop.toLowerCase().replace(/\s+/g, " ").trim()); if (so) el.textContent = so.ilman ? "ei sopimusta 2027" : so.optio ? "optio" : `sopimus ${so.asti}${/optio/.test(so.lisa) ? " + optio" : ""}`; }); }).catch(() => {});
}

async function piirra(main) {
  const p = tila.pelaaja[pid];
  const oma = pid === tila.omaPelaaja;
  const joukkue = tila.joukkueet.find((j) => j.id === p.joukkue_id);
  const vkLoppu = lisaaPv(viikko, 6);

  const [kaikki, tav, ohj, missiot, kirjaukset, nhLaaja, poissaRes, ilmoRes, treeniOhj, vkTreenit, rasRes, hmLista, kaikkiViestit] = await Promise.all([
    lataaTulokset().then(testiParhaat),
    sb.from("tavoitteet").select("*").eq("pelaaja_id", pid).order("luotu"),
    sb.from("ohjelma").select("*").eq("viikko", viikko).or(`pelaaja_id.eq.${pid},joukkue_id.eq.${p.joukkue_id}`).order("jarjestys").order("luotu"),
    oma ? sb.from("lyonti_missiot").select("*").eq("omistaja", omaEmail()).eq("arkistoitu", false) : Promise.resolve({ data: [] }),
    oma ? sb.from("lyonti_kirjaukset").select("*").eq("omistaja", omaEmail()) : Promise.resolve({ data: [] }),
    // loppu vähintään 90 pv tästä päivästä, jotta tulevat testit näkyvät (6.11.2026)
    haeNimenhuuto(p.joukkue_id, lisaaPv(viikko, -42), [lisaaPv(viikko, 41), lisaaPv(tanaan(), 90)].sort()[1]),
    sb.from("poissaolot").select("uid").eq("pelaaja_id", pid),
    // 6.11.2026: Nimenhuudon IN/OUT (Jarvis tuo taulun ilmoittautumiset); jos taulua ei ole, näkymä toimii ilman
    sb.from("ilmoittautumiset").select("uid,tila,haettu").eq("pelaaja_id", pid).then((r) => r, () => ({ data: [] })),
    // 6.11.2026: valmennuksen harjoite voi olla treeniohjelma (Voima 1 ...); Treenipäiväkirjan kirjaus samalla viikolla = tehty
    haeOhjelmat(),
    sb.from("omat_treenit").select("ohjelma,pvm").eq("pelaaja_id", pid).gte("pvm", viikko).lte("pvm", vkLoppu),
    sb.from("rasitusarviot").select("uid,rpe").eq("pelaaja_id", pid).then((r) => r, () => ({ data: [] })),
    lataaNimet().then(() => haeHm([pid])),
    oma ? haeViestit() : Promise.resolve([]),
  ]);
  HM = hmLista || [];
  // Viestit: selvitä mitkä ovat lukemattomia
  const lukemattomatIdt = oma && kaikkiViestit.length
    ? await haeLukemattomat().then((lm) => new Set(lm.map((v) => v.id)))
    : new Set();
  const poissa = new Set((poissaRes.data || []).map((x) => x.uid));
  const rasitus = new Map((rasRes.data || []).map((x) => [x.uid, x.rpe]));
  const ilmo = new Map((ilmoRes.data || []).map((x) => [x.uid, x.tila]));
  // poissa + OUT; 12.11.2026: haetussa tapahtumassa (ilmo_haettu) ei IN = OUT
  const eiMukana = new Set([...poissa, ...[...ilmo].filter(([, v]) => v === "OUT").map(([u]) => u),
    ...(nhLaaja.tapahtumat || []).filter((e) => e.ilmo_haettu && ilmo.get(e.uid) !== "IN").map((e) => e.uid)]);
  ilmo.haettu = (ilmoRes.data || []).reduce((m, x) => (x.haettu > m ? x.haettu : m), "");
  const nhKaikki = (nhLaaja.tapahtumat || []).filter((e) => e.pvm <= lisaaPv(viikko, 41));
  const tulevat = tulevatTestit(p, nhLaaja.tapahtumat || []);
  const nh = { ...nhLaaja, ilmo, tapahtumat: nhKaikki.filter((e) => e.pvm >= viikko && e.pvm <= vkLoppu) };
  const ohjelma = (ohj.data || []).sort((a, b) => (a.paiva || "9").localeCompare(b.paiva || "9") || a.jarjestys - b.jarjestys);
  const kuit = ohjelma.length ? (await sb.from("ohjelma_kuittaukset").select("*").eq("pelaaja_id", pid).in("ohjelma_id", ohjelma.map((o) => o.id))).data || [] : [];
  const tehdyt = new Set(kuit.map((k) => k.ohjelma_id));
  const kirjatut = new Map(); // treeniohjelma -> kirjauspäivät tällä viikolla
  for (const t of vkTreenit.data || []) if (t.ohjelma) (kirjatut.get(t.ohjelma) || kirjatut.set(t.ohjelma, []).get(t.ohjelma)).push(t.pvm);
  const autoTehty = new Set(ohjelma.filter((o) => o.treeniohjelma && kirjatut.has(o.treeniohjelma)).map((o) => o.id));
  autoTehty.forEach((id) => tehdyt.add(id));

  const omat = kaikki.filter((x) => x.pelaaja === pid && tila.testi[x.testi]);
  const testit = [...new Set(omat.map((x) => x.testi))].sort((a, b) => tila.testi[a].jarjestys - tila.testi[b].jarjestys);
  const nykKausi = kausi(tanaan());
  const kortti = (t) => {
    const a = omat.filter((x) => x.testi === t);
    const viim = a.at(-1), edel = a.at(-2);
    const kaudella = a.filter((x) => kausi(x.pvm) === nykKausi);
    return { t, viim, edel, pb: paras(t, a.map((x) => x.arvo)), kausiParas: kaudella.length ? paras(t, kaudella.map((x) => x.arvo)) : null, sarja: a };
  };
  const normaalit = testit.filter((t) => !t.startsWith("rk_")).map(kortti).sort((a, b) => b.viim.pvm.localeCompare(a.viim.pvm));
  const reaktiot = testit.filter((t) => t.startsWith("rk_")).map(kortti);

  const valmiit = ohjelma.filter((o) => tehdyt.has(o.id)).length;
  const otsikko = oma ? `Hei, ${esc(p.etunimi)}` : esc(nimi(p));
  // 14.11.2026: valmentajan huomioinnit – mihin kukin liittyy
  const tavNimi = Object.fromEntries((tav.data || []).map((g) => [g.id, tila.testi[g.testi]?.nimi || "tavoite"]));
  const kuvausHm = (h) => h.kohde === "viikko" ? `viikko ${viikkoNro(h.kohde_id)}` : h.kohde === "tavoite" ? `tavoite: ${tavNimi[h.kohde_id] || "poistettu tavoite"}`
    : h.kohde === "testi" ? `testi: ${tila.testi[h.kohde_id.split(":")[0]]?.nimi || "testi"}` : h.kohde === "missio" ? "lyöntimissio" : "omatoiminen treeni";
  const hmOsio = `${valmentajaltaKortti(HM, kuvausHm, oma)}${tila.ohjaaja && !oma ? `<section class="paneeli hm-kortti" aria-label="Huomioi pelaajan viikko">
      <div class="oma-osa-paa"><h2>Huomioi viikko ${viikkoNro(viikko)}</h2><span class="pieni">Reaktio tai lyhyt kommentti näkyy vain pelaajalle ja valmennukselle. Treenit, tavoitteet ja testit huomioit niiden kohdalta.</span></div>
      ${hmLohko(HM, pid, "viikko", viikko)}</section>` : ""}`;
  // 14.11.2026: miesten Superpesis-pelaajalle oma pelidata (Minun pelini, Lyöntianalyysi) heti tilannekorttien alle
  const peliEnsin = joukkue?.alue === "sp";
  const peliOsiot = `<section id="minun-peli" aria-labelledby="mp-otsikko"></section>
    <section id="lyontianalyysi" aria-labelledby="la-otsikko"></section>`;

  main.innerHTML = `
    ${upotettu ? "" : `<div class="oma-paa">
      ${kuva(p, true)}
      <div style="flex:1;min-width:0">
        <p class="oma-yla">${oma ? "Oma Keskus" : "Pelaajan oma Keskus"}</p>
        <h1>${otsikko}</h1>
        <p class="pieni oma-ala">${joukkue ? `${esc(joukkue.nimi)} · ` : ""}<span id="oma-sopimus"></span>viikko ${viikkoNro(viikko)}${viikko === maanantai(tanaan()) ? "" : ` (${pvmLyhyt(viikko)}–${pvmLyhyt(vkLoppu)})`}</p>
      </div>
      <div class="oma-linkit">
        ${!oma && tila.ohjaaja ? `<a class="btn" href="#/oma">Vaihda pelaajaa</a>` : ""}
        ${!peliEnsin && p.pesistulokset_id ? `<a class="btn" href="#/minunpeli/${pid}">Minun pelini</a>` : ""}
        ${!peliEnsin ? `<a class="btn" href="#/minunkehitys/${pid}">Minun kehitykseni</a>` : ""}
        <a class="btn" href="#/pelaaja/${pid}">Pelaajakortti</a>
        <a class="btn" href="#/cv/${pid}">Lataa CV</a>
      </div>
    </div>`}

    ${oma ? viestiBanneri(kaikkiViestit, lukemattomatIdt) : ""}

    ${kayttaaTreenikeskusta(p) ? `<section id="tk-kortti" class="paneeli tkk" aria-labelledby="tkk-otsikko"><p class="lataa">Ladataan viikkoja…</p></section>` : ""}

    ${tilanne({ p, oma, joukkue, valmiit, tulevat, ohjelma, nh, poissa: eiMukana, tavRivit: tav.data || [], omat, missiot: missiot.data || [], kirjaukset: kirjaukset.data || [], normaalit })}

    ${hmOsio}

    ${tila.ohjaaja && !oma ? viestiLomake({ pelaajaId: pid, pelaajanNimi: p.etunimi, joukkueId: p.joukkue_id, joukkueenNimi: joukkue?.nimi }) : ""}

    ${peliEnsin ? peliOsiot : ""}

    ${peliEnsin ? `<section id="talvisuper" aria-label="Talvisuper"></section>` : ""}

    <section id="viikkoni" class="paneeli ku" aria-labelledby="ku-otsikko"><p class="lataa">Ladataan viikkoa…</p></section>

    <div class="oma-ruudukko">
      <section class="paneeli oma-ohjelma" id="oma-ohjelma" aria-labelledby="oh-otsikko"${kayttaaTreenikeskusta(p) ? ` style="display:none"` : ""}>
        <div class="oma-osa-paa">
          <div><h2 id="oh-otsikko">Viikon ohjelma</h2><p class="pieni">Viikko ${viikkoNro(viikko)} · ${pvmLyhyt(viikko)}–${pvmLyhyt(vkLoppu)}${viikko === maanantai(tanaan()) ? " · tämä viikko" : ""}</p></div>
          <div class="rivi"><button class="btn oma-nuoli" data-vk="-7" aria-label="Edellinen viikko">‹</button><button class="btn oma-nuoli" data-vk="0" aria-label="Tämä viikko">Nyt</button><button class="btn oma-nuoli" data-vk="7" aria-label="Seuraava viikko">›</button></div>
        </div>
        ${ohjelma.length ? `<div class="oma-edistys">${palkki((100 * valmiit) / ohjelma.length)}<span class="num">${valmiit}/${ohjelma.length} tehty</span></div>` : ""}
        ${nimenhuuto(nh, poissa, oma || tila.ohjaaja, rasitus, oma)}
        <ol class="oma-lista">${ohjelma.map((o) => `
          <li class="oma-harjoite${tehdyt.has(o.id) ? " tehty" : ""}">
            ${autoTehty.has(o.id) ? `<span class="oma-kuittaus staattinen auto" title="Kirjattu Treenipäiväkirjaan" aria-label="Tehty: kirjattu Treenipäiväkirjaan"><span aria-hidden="true">✓</span></span>`
              : oma ? `<button class="oma-kuittaus" data-kuittaa="${o.id}" aria-pressed="${tehdyt.has(o.id)}" aria-label="${tehdyt.has(o.id) ? "Palauta tekemättömäksi" : "Merkitse tehdyksi"}: ${esc(o.otsikko)}"><span aria-hidden="true">✓</span></button>`
                  : `<span class="oma-kuittaus staattinen" aria-label="${tehdyt.has(o.id) ? "Tehty" : "Ei vielä tehty"}"><span aria-hidden="true">${tehdyt.has(o.id) ? "✓" : ""}</span></span>`}
            <div class="oma-harjoite-teksti">
              <div class="rivi" style="gap:8px">${o.paiva ? `<span class="oma-pv-tag">${paivaNimi(o.paiva)}</span>` : ""}<b>${esc(o.otsikko)}</b>${o.maara ? `<span class="oma-maara">${esc(o.maara)}</span>` : ""}${o.joukkue_id ? `<span class="oma-tag">koko ryhmä</span>` : ""}</div>
              ${o.kuvaus ? `<p class="pieni">${esc(o.kuvaus)}</p>` : ""}
              ${o.treeniohjelma && treeniOhj[o.treeniohjelma] ? `<p class="pieni oma-ohj-linkit"><a href="#/ohjelmat/${o.treeniohjelma}">Avaa ohjelma ${esc(treeniOhj[o.treeniohjelma].nimi.replace(/\s*\(.*\)$/, ""))} →</a>${autoTehty.has(o.id) ? ` <span class="oma-auto">kirjattu ${kirjatut.get(o.treeniohjelma).map((d) => paivaNimi(d)).join(", ")}</span>` : oma ? ` · <a href="#/treenit">kirjaa Treenipäiväkirjaan</a>` : ""}</p>` : ""}
            </div>
            ${tila.ohjaaja ? `<button class="linkkinappi" data-poista-ohj="${o.id}" aria-label="Poista harjoite ${esc(o.otsikko)}">Poista</button>` : ""}
          </li>`).join("") || `<li class="tyhja">${nh.tapahtumat && nh.tapahtumat.length ? "Ei valmentajan lisäharjoitteita tälle viikolle – yhteiset treenit yllä." : "Tälle viikolle ei ole vielä ohjelmaa."}</li>`}</ol>
        ${tila.ohjaaja ? `
        <details class="oma-tav-uusi"><summary>+ Lisää harjoite viikolle ${viikkoNro(viikko)}</summary>
        <form id="ohj-uusi" class="oma-lomake">
          <div class="oma-kentat">
            <label class="kentta">Treeniohjelma<select name="treeniohjelma"><option value="">– ei ohjelmaa, oma harjoite –</option>${ohjelmaValinnat(treeniOhj, pid)}</select></label>
            <label class="kentta">Päivä<select name="paiva"><option value="">Mikä tahansa päivä</option>${[0, 1, 2, 3, 4, 5, 6].map((n) => { const d = lisaaPv(viikko, n); return `<option value="${d}">${paivaNimi(d)}</option>`; }).join("")}</select></label>
          </div>
          <div class="oma-kentat">
            <label class="kentta">Harjoite<input type="text" name="otsikko" maxlength="120" placeholder="esim. Kärkilähdöt 1-pesältä (ohjelman nimi, jos tyhjä)"></label>
            <label class="kentta">Määrä<input type="text" name="maara" maxlength="60" placeholder="esim. 3 × 10"></label>
          </div>
          <label class="kentta">Ohje<textarea name="kuvaus" rows="2" maxlength="1000" placeholder="valinnainen"></textarea></label>
          <div class="rivi">
            <label class="chip"><input type="radio" name="kohde" value="pelaaja" checked>Vain ${esc(p.etunimi)}</label>
            <label class="chip"><input type="radio" name="kohde" value="ryhma">Koko ryhmä${joukkue ? ` (${esc(joukkue.nimi)})` : ""}</label>
            <button class="btn ensisij">Lisää</button>
          </div>
        </form>
        </details>` : ""}
      </section>

      <section class="paneeli oma-tavoitteet" id="oma-tavoitteet" aria-labelledby="tav-otsikko">
        <div class="oma-osa-paa"><h2 id="tav-otsikko">Tavoitteet</h2></div>
        <div id="tav-lista">${tavoitteet(tav.data || [], omat)}</div>
        <details class="oma-tav-uusi"${(tav.data || []).length ? "" : " open"}><summary>+ Uusi tavoite</summary>
        <form id="tav-uusi" class="oma-lomake">
          <div class="oma-kentat">
            <label class="kentta">Testi<select name="testi" required>${testiValinnat(testit)}</select></label>
            <label class="kentta">Tavoite<input type="text" name="arvo" required inputmode="decimal" placeholder="esim. 4,20"></label>
            <label class="kentta">Mennessä<input name="takaraja" type="date"></label>
          </div>
          <div class="rivi"><span class="pieni" id="tav-yks"></span><button class="btn ensisij">Lisää tavoite</button></div>
        </form>
        </details>
      </section>
    </div>

    <section id="oma-testit" aria-labelledby="testit-otsikko">
      <div class="oma-osa-paa"><h2 id="testit-otsikko">${oma ? "Minun testini" : "Testit"}</h2><a class="pieni" href="#/pelaaja/${pid}">Kaikki tulokset pelaajakortilla</a></div>
      ${tulevatLista(tulevat)}
      ${normaalit.length ? `<div class="kpi-rivi">${normaalit.slice(0, 12).map((x) => `<div class="oma-testi-w">${testiKortti(x)}${hmLohko(HM, pid, "testi", `${x.t}:${x.viim.pvm}`)}</div>`).join("")}</div>` : `<p class="tyhja">Ei vielä testituloksia.</p>`}
    </section>

    ${reaktiot.length ? `<section aria-labelledby="rk-otsikko"><div class="oma-osa-paa"><h2 id="rk-otsikko">Reaktio ja lähtö</h2><span class="pieni">päivän mediaani, ms</span></div><div class="kpi-rivi">${reaktiot.map(testiKortti).join("")}</div></section>` : ""}

    ${oma ? `<section id="oma-missiot" aria-labelledby="ly-otsikko"><div class="oma-osa-paa"><h2 id="ly-otsikko">Lyöntimissiot</h2><a class="pieni" href="#/lyonnit">Lyöntipäiväkirjaan</a></div>
      ${(missiot.data || []).length ? `<div class="oma-missiot">${(missiot.data || []).map((m) => `<div class="oma-testi-w">${missio(m, kirjaukset.data || [])}${hmLohko(HM, pid, "missio", m.id)}</div>`).join("")}</div>` : `<p class="tyhja">Ei käynnissä olevia missioita. <a href="#/lyonnit">Aloita missio</a></p>`}</section>` : ""}

    `;

  if (peliEnsin) { piirraMinunPeli($("#minun-peli", main), p); piirraLyontianalyysi($("#lyontianalyysi", main), p); piirraTalvisuper($("#talvisuper", main)); }
  // 27.11.2026: sopimustieto (siirtomarkkinoiden kokoonpanot)
  haeSopimus(nimi(p)).then((so) => { const el = $("#oma-sopimus", main); if (el && so && !so.ilman) el.textContent = `${sopimusTeksti(so).split(" · ")[0].replace(/^S/, "s").replace(/^O/, "o")} · `; });
  if (kayttaaTreenikeskusta(p)) piirraViikkokortti($("#tk-kortti", main), pid).then((y) => {   // 26.11.2026: Treenikeskuksen tämä ja ensi viikko
    const el = $("#ti-tk", main);
    if (!el || !y) return;
    const { n, tehty, seur } = y;
    el.outerHTML = kortti_({ id: "ti-tk", kohde: "tk-kortti", otsikko: "Treenikeskus · tämä viikko",
      rengasHtml: rengas(n ? [{ ...pros1((100 * tehty) / n), vari: tehty === n ? "var(--green)" : "var(--cyan)", hehku: true }] : [], n ? `${tehty}/${n}` : "–", n ? "tehty" : ""),
      ala: n ? `${tehty === n ? "Kaikki tehty 👏" : `${tehty} tehty · ${n - tehty} jäljellä`}${seur ? `<br><small>Seuraavaksi ${esc(seur.paiva)}: <b class="ti-seur">${esc(seur.nimi)}</b></small>` : ""}` : "Ei suunnitelmaa tälle viikolle" });
  });
  piirraKuorma($("#viikkoni", main), p, { viikko, nh: nhKaikki, testipaivat: [...new Set(omat.map((x) => x.pvm))], oma, hm: HM, paivita: () => piirra(main) })
    .then((r) => { const el = $("#ti-treeni", main); if (el && r?.a) el.outerHTML = treeniKortti(r.a, viikko === maanantai(tanaan())); });
  kytkeLuokittelu(main, p.joukkue_id, nh.tapahtumat, () => piirra(main));
  kytkePoissaolot(main, p, poissa, () => piirra(main));
  kytkeRasitus(main, p, () => piirra(main));
  hmKytke(main);
  if (oma && HM.some((h) => !h.nahty)) merkitseNahdyiksi(); // kuitataan nähdyiksi; "uutta"-merkki näkyy tämän käynnin ajan

  // --- viestit ---
  if (tila.ohjaaja && !oma) kytkeViestiLomake(main, { pelaajaId: pid, joukkueId: p.joukkue_id });
  if (oma) kytkeViestiBanneri(main, () => piirra(main));

  // --- tapahtumat ---
  $(".ti", main).onclick = (e) => { const a = e.target.closest("[data-ti]"); if (!a) return; e.preventDefault(); $("#" + a.dataset.ti, main)?.scrollIntoView({ behavior: "smooth", block: "start" }); };
  $$("[data-vk]", main).forEach((b) => (b.onclick = () => { const n = +b.dataset.vk; viikko = n ? lisaaPv(viikko, n) : maanantai(tanaan()); piirra(main); }));
  $$("[data-kuittaa]", main).forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    const id = b.dataset.kuittaa, onTehty = b.getAttribute("aria-pressed") === "true";
    const { error } = onTehty
      ? await sb.from("ohjelma_kuittaukset").delete().eq("ohjelma_id", id).eq("pelaaja_id", pid)
      : await sb.from("ohjelma_kuittaukset").insert({ ohjelma_id: id, pelaaja_id: pid });
    if (error) { ilmoita("Kuittaus ei onnistunut: " + error.message, true); b.disabled = false; return; }
    piirra(main);
  }));
  $$("[data-poista-ohj]", main).forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("ohjelma").delete().eq("id", b.dataset.poistaOhj);
    if (error) ilmoita("Poisto ei onnistunut: " + error.message, true); else piirra(main);
  }));
  const fo = $("#ohj-uusi", main);
  if (fo) fo.onsubmit = async (e) => {
    e.preventDefault();
    const f = fo.elements, ryhma = f.kohde.value === "ryhma";
    const to = f.treeniohjelma.value || null;
    const rivi = { viikko, otsikko: f.otsikko.value.trim() || (to ? treeniOhj[to]?.nimi.replace(/\s*\(.*\)$/, "") : ""), maara: f.maara.value.trim() || null, kuvaus: f.kuvaus.value.trim() || null, jarjestys: ohjelma.length,
      pelaaja_id: ryhma ? null : pid, joukkue_id: ryhma ? p.joukkue_id : null, treeniohjelma: to, paiva: f.paiva.value || null };
    if (!rivi.otsikko) return ilmoita("Valitse treeniohjelma tai kirjoita harjoite.", true);
    const { error } = await sb.from("ohjelma").insert(rivi);
    if (error) { ilmoita("Tallennus ei onnistunut: " + error.message, true); return; }
    ilmoita(ryhma ? "Harjoite lisätty koko ryhmälle" : "Harjoite lisätty");
    piirra(main);
  };
  const ft = $("#tav-uusi", main);
  // 14.11.2026: järkevyysraja seuran omista tuloksista (pienin ÷ 1,5 … suurin × 1,5), kun tuloksia on vähintään 5
  const raja = (t) => { const a = kaikki.filter((x) => x.testi === t).map((x) => x.arvo).filter(Number.isFinite);
    return a.length >= 5 ? { lo: Math.min(...a) / 1.5, hi: Math.max(...a) * 1.5 } : null; };
  const fmt = (v) => String(Math.round(v * 100) / 100).replace(".", ",");
  const yks = () => { const T = tila.testi[ft.elements.testi.value], r = raja(ft.elements.testi.value);
    $("#tav-yks", main).textContent = T ? `${T.yksikko} · ${T.pienempi_parempi ? "pienempi on parempi" : "suurempi on parempi"}${r ? ` · tavallisesti ${fmt(r.lo)}–${fmt(r.hi)}` : ""}` : ""; };
  ft.elements.testi.onchange = yks; yks();
  ft.onsubmit = async (e) => {
    e.preventDefault();
    const f = ft.elements, arvo = luku(f.arvo.value);
    if (arvo == null) { ilmoita("Kirjoita tavoite numerona, esim. 4,20", true); return; }
    const r = raja(f.testi.value), T = tila.testi[f.testi.value];
    // Pehmeä tarkistus: poikkeava arvo vaatii toisen painalluksen (esim. talven kertymätavoite 1000 näpyä on tarkoituksellinen)
    const avain = `${f.testi.value}|${arvo}`;
    if (r && (arvo < r.lo || arvo > r.hi) && ft.dataset.vahvistettu !== avain) {
      ft.dataset.vahvistettu = avain;
      ilmoita(`Tavoite ${fmt(arvo)} ${T?.yksikko || ""} poikkeaa seuran tuloksista (tavallisesti ${fmt(r.lo)}–${fmt(r.hi)}). Tarkista testi ja yksikkö – jos tavoite on oikein, paina Lisää uudelleen.`, true); return; }
    const { error } = await sb.from("tavoitteet").insert({ pelaaja_id: pid, testi: f.testi.value, arvo, takaraja: f.takaraja.value || null });
    if (error) { ilmoita("Tallennus ei onnistunut: " + error.message, true); return; }
    ilmoita("Tavoite lisätty"); piirra(main);
  };
  $$("[data-poista-tav]", main).forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("tavoitteet").delete().eq("id", b.dataset.poistaTav);
    if (error) ilmoita("Poisto ei onnistunut: " + error.message, true); else piirra(main);
  }));
}

// Nimenhuudon tapahtumat (1.11.2026): palvelinfunktio kalenteri hakee ryhmän ics-kalenterin, linkki ei tule selaimeen
async function haeNimenhuuto(joukkue, alku, loppu) {
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`${SUPABASE_URL}/functions/v1/kalenteri?joukkue=${joukkue}&alku=${alku}&loppu=${loppu}`, { headers: { Authorization: `Bearer ${session?.access_token}` } });
    return r.ok ? await r.json() : { virhe: (await r.json().catch(() => ({}))).virhe || `HTTP ${r.status}` };
  } catch (e) { return { virhe: String(e.message || e) }; }
}
const VKP = ["su", "ma", "ti", "ke", "to", "pe", "la"];
function nimenhuuto(nh, poissa, voiMerkita, rasitus = new Map(), omaPelaaja = false) {
  if (!nh || nh.kalenteri === false) return "";
  if (nh.virhe) return `<p class="pieni oma-nh-virhe">Nimenhuudon tapahtumia ei saatu haettua: ${esc(nh.virhe)}</p>`;
  const t = nh.tapahtumat || [];
  const ohj = nh.lahde === "ohjelma"; // 6.11.2026: ryhmä ilman Nimenhuutoa, tapahtumat valmennuksen viikko-ohjelmasta
  const ilmo = nh.ilmo || new Map();
  const ilmoMerkki = (e) => {
    if (ohj || e.peruttu || (!ilmo.haettu && !e.ilmo_haettu)) return "";
    const v = ilmo.get(e.uid);
    return v === "IN" ? '<span class="oma-ilmo in" title="Ilmoittautunut Nimenhuudossa">IN</span>'
      : v === "OUT" ? '<span class="oma-ilmo out" title="Ilmoittanut poissaolon Nimenhuudossa">OUT</span>'
      : e.ilmo_haettu ? '<span class="oma-ilmo out" title="Ei merkintää Nimenhuudossa – lasketaan OUT">OUT</span>'
      : '<span class="oma-ilmo ei" title="Ei ilmoittautumista Nimenhuudossa">–</span>';
  };
  const haettuTxt = ilmo.haettu ? (() => { const d = new Date(ilmo.haettu); return `IN/OUT päivitetty ${d.getDate()}.${d.getMonth() + 1}. klo ${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`; })() : "";
  return `<div class="oma-nh">
    <div class="oma-nh-paa"><span class="oma-nh-merkki">${ohj ? "Viikko-ohjelma" : "Nimenhuuto"}</span><span class="pieni">${t.length ? `${t.length} tapahtumaa tällä viikolla` : "ei tapahtumia tällä viikolla"}</span></div>
    ${t.length && voiMerkita ? `<p class="pieni oma-nh-ohje">${ohj ? "Valmennuksen viikko-ohjelma (muutokset mahdollisia)." : "Tiedoksi – ilmoittautumiset tehdään Nimenhuudossa. Vain IN-treeni laskee kuormaan (ei merkintää = OUT)."} Jos et ollut mukana muuten, paina <b>Olin poissa</b>, niin kuorma-arvio pysyy oikeana.</p>` : ""}
    ${t.length ? `<ul class="oma-nh-lista">${t.map((e) => { const d = new Date(e.pvm + "T12:00:00Z"); return `<li class="${e.peruttu ? "peruttu" : ""}${poissa.has(e.uid) || ilmo.get(e.uid) === "OUT" ? " poissa" : ""}">
      <span class="oma-nh-pv"><b>${VKP[d.getUTCDay()]}</b>${d.getUTCDate()}.${d.getUTCMonth() + 1}.</span>
      <span class="oma-nh-teksti"><b>${esc(e.otsikko)}</b>${e.peruttu ? ' <span class="oma-tag">peruttu</span>' : ""}<small>${e.alku ? `klo ${e.alku}${e.loppu ? `–${e.loppu}` : ""}` : (ohj ? "aika tarkentuu" : "koko päivä")}${e.paikka ? ` · ${esc(e.paikka)}` : ""}</small></span>
      <span class="oma-nh-luokka">${ilmoMerkki(e)}${luokitteluTagi(e, tila.ohjaaja)}${ilmo.get(e.uid) === "OUT" ? "" : poissaNappi(e, poissa, voiMerkita)}${ilmo.get(e.uid) === "OUT" || poissa.has(e.uid) || e.pvm > tanaan() ? "" : rasitusValinta(e, rasitus, omaPelaaja, oletusRpe(e))}</span>
    </li>`; }).join("")}</ul>` : ""}
    ${t.length && haettuTxt && !ohj ? `<p class="pieni oma-ilmo-aika">${haettuTxt} · lähde Nimenhuuto</p>` : ""}
  </div>`;
}

// ---------- Tulevat testit (6.11.2026): ryhmän tulevat testikerrat + Nimenhuudon / viikko-ohjelman testitapahtumat
// (otsikossa testi/Cooper tai valmentaja luokitellut Testi-osan). Samana päivänä testikerta ja tapahtuma yhdistetään.
function tulevatTestit(p, tapahtumat) {
  const nyt = tanaan();
  const lista = (tila.kerrat || []).filter((k) => k.joukkue_id === p.joukkue_id && k.pvm >= nyt)
    .map((k) => ({ pvm: k.pvm, alku: null, paikka: null, otsikko: k.nimi || "Testikerta", testit: (k.testit || []).filter((t) => tila.testi[t]).map((t) => tila.testi[t].nimi) }));
  for (const e of tapahtumat) {
    if (e.peruttu || e.pvm < nyt || !tapOsat(e).osat.some((o) => o.tyyppi === "testi")) continue;
    const k = lista.find((x) => x.pvm === e.pvm && !x.alku);
    if (k) Object.assign(k, { alku: e.alku, paikka: e.paikka });
    else lista.push({ pvm: e.pvm, alku: e.alku, paikka: e.paikka, otsikko: lyhytOtsikko(e.otsikko) || "Testit", testit: [] });
  }
  return lista.sort((a, b) => (a.pvm + (a.alku || "")).localeCompare(b.pvm + (b.alku || "")));
}
function pvNimi(e) {
  const nyt = tanaan();
  if (e.pvm === nyt) return "tänään";
  if (e.pvm === lisaaPv(nyt, 1)) return "huomenna";
  const d = new Date(e.pvm + "T12:00:00Z"); return `${VKP[d.getUTCDay()]} ${d.getUTCDate()}.${d.getUTCMonth() + 1}.`;
}
function tulevatLista(t) {
  if (!t.length) return "";
  const nyt = tanaan();
  return `<div class="oma-tulevat"><div class="oma-nh-paa"><span class="oma-nh-merkki">Tulevat testit</span><span class="pieni">${t.length} tulossa</span></div>
    <ul class="oma-nh-lista">${t.slice(0, 5).map((e) => { const d = new Date(e.pvm + "T12:00:00Z"), pv = Math.round((Date.parse(e.pvm) - Date.parse(nyt)) / PAIVA);
      const milloin = pv === 0 ? "tänään" : pv === 1 ? "huomenna" : `${pv} pv päästä`;
      return `<li><span class="oma-nh-pv"><b>${VKP[d.getUTCDay()]}</b>${d.getUTCDate()}.${d.getUTCMonth() + 1}.</span>
      <span class="oma-nh-teksti"><b>${esc(e.otsikko)}</b><small>${milloin}${e.alku ? ` · klo ${esc(e.alku)}` : ""}${e.paikka ? ` · ${esc(e.paikka.split(",")[0])}` : ""}${e.testit.length ? ` · ${esc(e.testit.join(", "))}` : ""}</small></span></li>`; }).join("")}</ul>
    ${t.length > 5 ? `<p class="pieni">+ ${t.length - 5} muuta</p>` : ""}</div>`;
}

// ---------- Tilannekortit (1.11.2026, korjaamo): kokonaistilanne yhdellä silmäyksellä.
// Neljä korttia renkailla: viikon treenit (minuutit tyypeittäin), viikon ohjelma, tavoitteet, lyöntimissio
// (tai testit, jos missioita ei ole / valmentaja katsoo). Kortti vierittää omaan osioonsa.
function rengas(osat, keski, ala, koko = 96) {
  const r = 42, c = 2 * Math.PI * r, yht = osat.reduce((x, o) => x + o.v, 0);
  let kulma = 0;
  const kaaret = yht > 0 ? osat.filter((o) => o.v > 0).map((o) => { const pit = (o.v / Math.max(yht, o.max || yht)) * c, rako = osat.length > 1 && o.v < yht ? 2 : 0;
    const k = `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${o.vari}" stroke-width="11" stroke-dasharray="${Math.max(0, pit - rako)} ${c}" stroke-dashoffset="${-kulma}" stroke-linecap="${osat.length > 1 ? "butt" : "round"}"${o.hehku ? ' class="ti-hehku"' : ""}/>`; kulma += pit; return k; }).join("") : "";
  return `<svg class="ti-rengas" viewBox="0 0 100 100" width="${koko}" height="${koko}" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--line-2)" stroke-width="11"/><g transform="rotate(-90 50 50)">${kaaret}</g>
    <text x="50" y="${ala ? 50 : 56}" text-anchor="middle" class="ti-keski">${keski}</text>${ala ? `<text x="50" y="66" text-anchor="middle" class="ti-keski-ala">${ala}</text>` : ""}</svg>`;
}
const pros1 = (pct) => ({ v: Math.max(0, Math.min(100, pct)), max: 100 });
function kortti_({ id, kohde, otsikko, rengasHtml, iso, ala, tila: tl }) {
  return `<a class="ti-kortti" href="#${kohde}" data-ti="${kohde}"${id ? ` id="${id}"` : ""}>
    <span class="ti-ots">${otsikko}</span>
    <span class="ti-runko">${rengasHtml}<span class="ti-teksti">${iso ? `<b class="num">${iso}</b>` : ""}${ala ? `<span>${ala}</span>` : ""}</span></span>
    ${tl ? `<span class="ti-tila ${tl[0]}">${tl[1]}</span>` : ""}
  </a>`;
}
function treeniKortti(a, tamaViikko) {
  const tl = a.acwr == null ? null : a.acwr > 1.5 ? ["varoitus", "▲ Kuorma nousee jyrkästi"] : a.acwr < 0.6 ? ["info", "▽ Kevyempi jakso"] : ["hyva", "● Kuorma tasainen"];
  const h = Math.floor(a.yht / 60), m = a.yht % 60;
  const keski = a.yht ? (h ? `${h}<tspan class="ti-yks">h</tspan>${m ? ` ${m}` : ""}` : `${m}<tspan class="ti-yks">min</tspan>`) : "–";
  const top = [...a.tyypit].sort((x, y) => y.min - x.min).slice(0, 3);
  return kortti_({ id: "ti-treeni", kohde: "viikkoni", otsikko: tamaViikko ? "Treenit tällä viikolla" : "Treenit valitulla viikolla",
    rengasHtml: rengas(a.tyypit.map((t) => ({ v: t.min, vari: t.vari })), keski, a.yht ? "yhteensä" : ""),
    ala: a.yht ? `<span class="ti-selite">${top.map((t) => `<span><i style="background:${t.vari}"></i><span>${esc(t.nimi)}</span><b>${minStrLyh(t.min)}</b></span>`).join("")}</span>` : (tamaViikko ? "Ei vielä treenejä tällä viikolla – kirjaa Treenipäiväkirjaan" : "Ei treenejä valitulla viikolla"),
    iso: "", tila: tl });
}
const minStrLyh = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ""}` : `${m} min`);
function tilanne({ p, oma, valmiit, tulevat = [], ohjelma, nh, poissa, tavRivit, omat, missiot, kirjaukset, normaalit }) {
  const kortit = [];
  kortit.push(`<a class="ti-kortti ti-lataa" id="ti-treeni" href="#viikkoni" data-ti="viikkoni"><span class="ti-ots">Treenit tällä viikolla</span><span class="ti-runko">${rengas([], "…", "")}</span></a>`);
  // Viikon ohjelma = valmentajan harjoitteet + Nimenhuudon tapahtumat (6.11.2026: Cooper ym. puuttuivat kortista).
  // Tapahtuma lasketaan tehdyksi, kun sen päivä on ohi (ei peruttu, ei "Olin poissa").
  const tnyt = tanaan();
  const nhT = ((nh && nh.tapahtumat) || []).filter((e) => !e.peruttu && !(poissa && poissa.has(e.uid)));
  const nhOhi = nhT.filter((e) => e.pvm < tnyt).length;
  const n = ohjelma.length + nhT.length, tehty = valmiit + nhOhi;
  const seur = nhT.filter((e) => e.pvm >= tnyt).sort((a, b) => (a.pvm + (a.alku || "")).localeCompare(b.pvm + (b.alku || "")))[0];
  const lyhyt = (t) => String(t || "").replace(/^[^:]{1,20}:\s*/, "");
  const osat = [ohjelma.length ? `${ohjelma.length - valmiit} harjoitetta jäljellä` : "", nhT.length ? `${nhT.length} yhteistä treeniä` : ""].filter(Boolean).join(" · ");
  // 26.11.2026 (Jugi): miehillä ja haastajilla Viikon ohjelman tilalla Treenikeskuksen viikko (täytetään piirraViikkokortin jälkeen)
  if (kayttaaTreenikeskusta(p)) kortit.push(`<a class="ti-kortti ti-lataa" id="ti-tk" href="#tk-kortti" data-ti="tk-kortti"><span class="ti-ots">Treenikeskus · tämä viikko</span><span class="ti-runko">${rengas([], "…", "")}</span></a>`);
  else kortit.push(kortti_({ kohde: "oma-ohjelma", otsikko: "Viikon ohjelma",
    rengasHtml: rengas(n ? [{ ...pros1((100 * tehty) / n), vari: tehty === n ? "var(--green)" : "var(--cyan)", hehku: true }] : [], n ? `${tehty}/${n}` : "–", n ? "tehty" : ""),
    ala: n ? `${tehty === n ? "Kaikki tehty 👏" : esc(osat)}${seur ? `<br><small>Seuraavaksi ${esc(pvNimi(seur))}${seur.alku ? ` klo ${esc(seur.alku.slice(0, 5))}` : ""}: <b class="ti-seur">${esc(lyhyt(seur.otsikko))}</b></small>` : ""}` : "Ei ohjelmaa tälle viikolle" }));
  const tt = tavRivit.filter((g) => tila.testi[g.testi]).map((g) => ({ g, ...tavoiteTila(g, omat) }));
  const saav = tt.filter((x) => x.saavutettu).length, ka = tt.length ? tt.reduce((x, y) => x + y.pct, 0) / tt.length : 0;
  const lahin = tt.filter((x) => !x.saavutettu).sort((a, b) => b.pct - a.pct)[0];
  kortit.push(kortti_({ kohde: "oma-tavoitteet", otsikko: "Tavoitteet",
    rengasHtml: rengas(tt.length ? [{ ...pros1(ka), vari: "var(--cyan)", hehku: true }] : [], tt.length ? `${Math.round(ka)}<tspan class="ti-yks">%</tspan>` : "–", tt.length ? "matkasta" : ""),
    ala: tt.length ? `${saav}/${tt.length} saavutettu${lahin ? `<br><small>Lähimpänä: ${esc(tila.testi[lahin.g.testi].nimi)} ${Math.round(lahin.pct)} %</small>` : ""}` : "Aseta ensimmäinen tavoite" }));
  const ms = oma ? missiot.map((m) => ({ m, s: laskeMissio(m, kirjaukset) })).filter((x) => !x.s.valmis).sort((a, b) => a.m.loppu.localeCompare(b.m.loppu)) : [];
  if (ms.length) {
    const { m, s } = ms[0];
    kortit.push(kortti_({ kohde: "oma-missiot", otsikko: "Lyöntimissio",
      rengasHtml: rengas([{ ...pros1(s.pct), vari: s.ero >= 0 ? "var(--green)" : "var(--red)", hehku: true }], `${Math.round(s.pct)}<tspan class="ti-yks">%</tspan>`, "tehty"),
      ala: `${esc(m.nimi || m.laji)}<br><small class="${s.ero >= 0 ? "plus" : "miinus"}">${s.ero >= 0 ? "Edellä" : "Jäljessä"} tahdista ${Math.abs(Math.round(s.ero)).toLocaleString("fi-FI")}</small>${ms.length > 1 ? `<br><small>+ ${ms.length - 1} muuta missiota</small>` : ""}` }));
  } else {
    const ka2 = kausi(tanaan());
    const pbt = normaalit.filter((x) => x.kausiParas != null && x.pb === x.kausiParas && x.sarja.some((y) => kausi(y.pvm) !== ka2));
    const kaudella = normaalit.filter((x) => x.kausiParas != null).length;
    kortit.push(kortti_({ kohde: "oma-testit", otsikko: "Testit tällä kaudella",
      rengasHtml: rengas(kaudella ? [{ ...pros1((100 * pbt.length) / kaudella), vari: "var(--green)", hehku: true }] : [], kaudella ? `${pbt.length}/${kaudella}` : "–", kaudella ? "ennätystä" : ""),
      ala: (kaudella ? (pbt.length ? `Uusi ennätys: ${pbt.slice(0, 2).map((x) => esc(tila.testi[x.t].nimi)).join(", ")}` : "Ei vielä uusia ennätyksiä") : "Ei testejä tällä kaudella")
        + (tulevat.length ? `<br><small>Seuraava ${esc(pvNimi(tulevat[0]))}: <b class="ti-seur">${esc(tulevat[0].otsikko)}</b></small>` : "") }));
  }
  return `<section class="ti" aria-label="Kokonaistilanne">${kortit.join("")}</section>`;
}

function testiValinnat(omatTestit) {
  const kaikki = tila.testit.filter((t) => !t.johdettu && t.aktiivinen !== false);
  const ensin = kaikki.filter((t) => omatTestit.includes(t.koodi)), muut = kaikki.filter((t) => !omatTestit.includes(t.koodi));
  const opt = (t) => `<option value="${t.koodi}">${esc(t.nimi)}</option>`;
  return (ensin.length ? `<optgroup label="Testatut">${ensin.map(opt).join("")}</optgroup>` : "") + `<optgroup label="Muut testit">${muut.map(opt).join("")}</optgroup>`;
}

export function tavoiteTila(g, omat) {
  const a = omat.filter((x) => x.testi === g.testi), raja = g.luotu.slice(0, 10);
  const ennen = a.filter((x) => x.pvm < raja), jalkeen = a.filter((x) => x.pvm >= raja);
  const lahto = ennen.length ? paras(g.testi, ennen.map((x) => x.arvo)) : a[0]?.arvo ?? null;
  const nyt = a.length ? paras(g.testi, (jalkeen.length ? jalkeen : a).map((x) => x.arvo)) : null;
  const saavutettu = nyt != null && parannus(g.testi, nyt, g.arvo) >= 0;
  const matka = lahto != null ? parannus(g.testi, g.arvo, lahto) : null;
  const pct = saavutettu ? 100 : lahto != null && nyt != null && matka > 0 ? Math.max(0, Math.min(100, (100 * parannus(g.testi, nyt, lahto)) / matka)) : 0;
  return { lahto, nyt, saavutettu, pct };
}

// Tavoitteen eteneminen: lähtötaso = paras tulos ennen tavoitteen asettamista (tai ensimmäinen tulos), nyt = paras sen jälkeen
function tavoitteet(rivit, omat) {
  if (!rivit.length) return `<p class="tyhja">Ei vielä tavoitteita. Aseta ensimmäinen alla.</p>`;
  return `<ul class="oma-tav">${rivit.map((g) => {
    const T = tila.testi[g.testi]; if (!T) return "";
    const { lahto, nyt, saavutettu, pct } = tavoiteTila(g, omat);
    const puuttuu = nyt != null && !saavutettu ? Math.abs(nyt - g.arvo) : null;
    const voi = g.asettaja === omaEmail() || tila.ohjaaja || g.pelaaja_id === tila.omaPelaaja;
    return `<li class="${saavutettu ? "saavutettu" : ""}">
      <div class="rivi vali"><b>${esc(T.nimi)}</b><span class="oma-tav-arvo num">${saavutettu ? "✓ " : ""}${muotoile(g.arvo, g.testi)}<small> ${esc(T.yksikko)}</small></span></div>
      ${palkki(pct)}
      <div class="rivi vali pieni">
        <span>${lahto != null ? `Lähtötaso ${muotoile(lahto, g.testi)} · nyt ${muotoile(nyt, g.testi)}` : "Ei vielä tuloksia"}${puuttuu != null ? ` · puuttuu ${muotoile(puuttuu, g.testi)}` : ""}${saavutettu ? " · saavutettu" : ""}</span>
        <span>${g.takaraja ? `${pvm(g.takaraja)} mennessä · ` : ""}${voi ? `<button class="linkkinappi" data-poista-tav="${g.id}" aria-label="Poista tavoite ${esc(T.nimi)}">Poista</button>` : ""}</span>
      </div>${hmLohko(HM, g.pelaaja_id, "tavoite", g.id)}</li>`;
  }).join("")}</ul>`;
}

function testiKortti(x) {
  const T = tila.testi[x.t], muutos = x.edel ? parannus(x.t, x.viim.arvo, x.edel.arvo) : null;
  const nimiT = x.t === "nok_30m" ? "9×30 m, keskiarvo" : T.nimi;
  return `<a class="kpi lukema oma-testi" href="#/pelaaja/${pid}">
    <div class="otsikko">${esc(nimiT)}</div>
    <div><div class="arvo">${muotoile(x.pb, x.t)}<small>${esc(T.yksikko)}</small></div><div class="pieni">ennätys${x.kausiParas != null ? ` · kausi ${muotoile(x.kausiParas, x.t)}` : ""}</div></div>
    <div class="ala">Viimeisin ${muotoile(x.viim.arvo, x.t)} <span class="pieni">${pvmLyhyt(x.viim.pvm)}</span>${muutos != null ? ` <span class="${muutos > 0 ? "pb" : muutos < 0 ? "huono" : ""}">${muotoileMuutos(x.viim.arvo - x.edel.arvo, x.t)}</span>` : ""}</div>
  </a>`;
}

function missio(m, kirjaukset) {
  const s = laskeMissio(m, kirjaukset);
  return `<a class="paneeli oma-missio" href="#/lyonnit">
    <div class="rivi vali"><b>${esc(m.nimi || m.laji)}</b><span class="num">${Math.round(s.tehty).toLocaleString("fi-FI")} / ${m.tavoite.toLocaleString("fi-FI")}</span></div>
    ${palkki(s.pct)}
    <p class="pieni">${s.valmis ? "Valmis" : s.ero >= 0 ? `Edellä tahdista ${Math.round(s.ero)}` : `Jäljessä tahdista ${Math.round(-s.ero)}`} · päättyy ${pvm(m.loppu)}</p>
  </a>`;
}

// 6.11.2026: valmennuksen harjoitteen päivä ja treeniohjelmavalinta
const PV_NIMET = ["Su", "Ma", "Ti", "Ke", "To", "Pe", "La"];
function paivaNimi(d) { const x = new Date(d + "T12:00:00Z"); return `${PV_NIMET[x.getUTCDay()]} ${x.getUTCDate()}.${x.getUTCMonth() + 1}.`; }
function ohjelmaValinnat(oh, pid) {
  // 25.11.2026: henkilökohtaiset ohjelmat vain kyseiselle pelaajalle, ensimmäisinä
  const lista = Object.values(oh || {}).filter((o) => o.kuvaus && o.kuvaus.trim() && (!o.pelaaja_id || o.pelaaja_id === pid));
  const ryhmat = [...new Set(lista.map((o) => o.ryhma))].sort((a, b) => lista.some((o) => o.ryhma === b && o.pelaaja_id) - lista.some((o) => o.ryhma === a && o.pelaaja_id));
  return ryhmat.map((r) => `<optgroup label="${esc(r)}">${lista.filter((o) => o.ryhma === r).map((o) => `<option value="${o.koodi}">${esc(o.nimi)}</option>`).join("")}</optgroup>`).join("");
}
