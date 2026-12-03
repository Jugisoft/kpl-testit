// Valmentajan viikkokooste (1.11.2026): #/kooste. Kuka on treenannut minkäkin verran, omatoimiset kirjaukset ja
// havainnot (esim. liian kova kuormitus). Sama laskenta kuin pelaajan Viikkoni-osiossa (js/kuormaydin.js).
// Sunnuntaisin palvelin tallentaa koosteen arkistoon ja se lähetetään valmentajille sähköpostilla klo 12.
// 14.11.2026: valmentajan huomiointi omatoimisiin treeneihin (▸) ja "huomioimatta 14 päivään" -lista.
import { sb, tila, nimi, lataaTulokset } from "../db.js";
import { $, $$, esc, testiParhaat, ilmoita } from "../util.js";
import { haeKuormaRivit, haeKalenteri, tooltip } from "../kuorma.js";
import { hae as haeHm, lataaNimet, valmentajanNimi, lohko as hmLohko, kytke as hmKytke, huomioimatta } from "../huomiointi.js";
import { TYYPIT, T, lisaaPv, maanantai, tanaanHki, minStr, pvLyh, desi, OS_RAJA, OS_SEURAA, ika, maaratTeksti, kooste as laskeKooste } from "../kuormaydin.js";

let viikko = maanantai(tanaanHki());
let joukkue = null;

export async function nayta(main) {
  if (!tila.ohjaaja) { location.replace("#/oma"); return; }
  const ryhmat = tila.joukkueet.filter((j) => tila.pelaajat.some((p) => p.joukkue_id === j.id && p.aktiivinen));
  if (!joukkue || !ryhmat.some((j) => j.id === joukkue)) joukkue = (ryhmat.find((j) => j.alue === "psu") || ryhmat[0])?.id;
  main.innerHTML = `<h1>Viikkokooste</h1><p class="lataa">Lasketaan…</p>`;
  if (!joukkue) { main.innerHTML = `<h1>Viikkokooste</h1><p class="tyhja">Ei ryhmiä.</p>`; return; }
  const j = tila.joukkueet.find((x) => x.id === joukkue);
  // 12.11.2026: ei B:n treeneissä (esim. C-pojat) ei kuulu koosteeseen
  const pelaajat = tila.pelaajat.filter((p) => p.joukkue_id === joukkue && p.aktiivinen && p.treeniprofiili !== "ei_b");
  const poisJatetyt = tila.pelaajat.filter((p) => p.joukkue_id === joukkue && p.aktiivinen && p.treeniprofiili === "ei_b").length;
  const alku = lisaaPv(viikko, -35), loppu = lisaaPv(viikko, 6);

  const hmAlku = lisaaPv(tanaanHki(), -14) < lisaaPv(viikko, -14) ? lisaaPv(tanaanHki(), -14) : lisaaPv(viikko, -14);
  const [nh, tulokset, arkisto, tavRes, hm, kuit] = await Promise.all([
    haeKalenteri(joukkue, alku, loppu),
    lataaTulokset().then(testiParhaat),
    sb.from("viikkokoosteet").select("id,viikko,luotu,teksti,lahetetty").eq("joukkue_id", joukkue).order("viikko", { ascending: false }).limit(12),
    pelaajat.length ? sb.from("tavoitteet").select("luotu").in("pelaaja_id", pelaajat.map((p) => p.id)) : Promise.resolve({ data: [] }),
    lataaNimet().then(() => haeHm(pelaajat.map((p) => p.id), hmAlku)),
    sb.from("kooste_kuittaukset").select("*").eq("joukkue_id", joukkue).eq("viikko", viikko),
  ]);
  const testipaivat = {};
  for (const t of tulokset) if (t.pvm >= alku && t.pvm <= loppu) (testipaivat[t.pelaaja] ||= new Set()).add(t.pvm);
  const data = await haeKuormaRivit(pelaajat, nh.tapahtumat || [], alku, loppu, Object.fromEntries(Object.entries(testipaivat).map(([k, v]) => [k, [...v]])));
  const k = laskeKooste(pelaajat.map((p) => ({ id: p.id, nimi: nimi(p), profiili: p.treeniprofiili, rivit: data.tulos[p.id] })), viikko);
  const ikaP = Object.fromEntries(pelaajat.map((p) => [p.id, ika(p.syntymavuosi)]));
  // 12.11.2026 (Jugi): omatoimiset kirjaukset avattavina rivin alla (siirretty Pelaajaseurannasta, nyk. Tavoiteseuranta)
  const vkLoppu = lisaaPv(viikko, 6);
  const omatVk = {};
  for (const o of data.omat || []) if (o.pvm >= viikko && o.pvm <= vkLoppu) (omatVk[o.pelaaja_id] ||= []).push(o);
  for (const l of Object.values(omatVk)) l.sort((a, b) => b.pvm.localeCompare(a.pvm));
  const omaLista = (lista) => `<ul class="se-lista">${lista.map((o) => { const oh = data.ohjelmat[o.ohjelma]; const ty = T[o.tyyppi] || T[oh?.tyyppi] || T.laji; const lisa = maaratTeksti(o); return `<li>
    <span class="num">${pvLyh(o.pvm)}</span>
    <span><i style="background:${ty.vari}"></i>${esc(oh?.nimi || o.huomio || `Oma ${ty.nimi.toLowerCase()}`)}${lisa ? ` <small>${esc(lisa)}</small>` : ""}${o.rpe ? ` <small>· rasitus ${o.rpe}/10</small>` : ""}${oh && o.huomio ? ` <small>· ${esc(o.huomio)}</small>` : ""}</span>
    <span class="num">${minStr(o.kesto_min || 0)}</span>${hmLohko(hm, o.pelaaja_id, "treeni", o.id)}</li>`; }).join("")}</ul>`;
  const maxMin = Math.max(60, ...k.rivit.map((r) => r.min));
  // 12.11.2026 (Jugi): kovat kuormavaroitukset ylimmäksi, sitten treenimäärät, sitten muut havainnot
  // 3.12.2026 (Jugi): Huomio heti -varoituksen voi kuitata hoidetuksi → poistuu kaikilta, kuittaaja näkyy
  const kuittaukset = new Map((kuit.data || []).map((x) => [x.pelaaja_id, x]));
  const kaikkiKiireet = k.havainnot.filter((h) => h.taso === "varoitus");
  const kiireet = kaikkiKiireet.filter((h) => !kuittaukset.has(h.pelaajaId)), kuitatut = kaikkiKiireet.filter((h) => kuittaukset.has(h.pelaajaId));
  const muutHav = k.havainnot.filter((h) => h.taso !== "varoitus");
  const nyt = viikko === maanantai(tanaanHki());

  main.innerHTML = `
    <div class="ko-paa">
      <div><p class="oma-yla">Valmennus</p><h1>Viikkokooste</h1>
        <p class="ingressi">Kuka on treenannut minkäkin verran ja mitä huomattavaa. Valmistuu automaattisesti sunnuntaisin ja tallentuu Valmentajien huoneen Raportteihin (sekä sähköpostiin klo 12) (Nimenhuudon IN/OUT päivitetään klo 10).</p></div>
      <div class="rivi">
        ${ryhmat.length > 1 ? `<label class="kentta">Ryhmä<select id="ko-ryhma">${ryhmat.map((r) => `<option value="${r.id}"${r.id === joukkue ? " selected" : ""}>${esc(r.nimi)}</option>`).join("")}</select></label>` : ""}
        <div class="rivi"><button class="btn oma-nuoli" data-vk="-7" aria-label="Edellinen viikko">‹</button><button class="btn oma-nuoli" data-vk="0">Nyt</button><button class="btn oma-nuoli" data-vk="7" aria-label="Seuraava viikko">›</button></div>
      </div>
    </div>
    <div class="tagit ko-tagit">
      <span>Ryhmä<b>${esc(j.nimi)}</b></span>
      <span>Viikko<b>${pvLyh(viikko)}–${pvLyh(lisaaPv(viikko, 6))}</b></span>
      <span>Laskettu<b>${nyt ? `ma–${pvLyh(k.viite)}` : "koko viikko"}</b></span>
      <span>Osallistuminen viikolla<b>${k.os == null ? "–" : `${k.os} %`}</b></span>
      <span>Osallistuminen 4 vk<b>${k.os4 == null ? "–" : `${k.os4} %`}</b></span>
      <a class="ko-tag-linkki" href="#/seuranta">Tavoitteita<b>${(tavRes.data || []).length}${(tavRes.data || []).filter((g) => g.luotu.slice(0, 10) >= viikko).length ? ` (${(tavRes.data || []).filter((g) => g.luotu.slice(0, 10) >= viikko).length} uutta)` : ""} →</b></a>
      <span>Omatoimisia kirjanneet<b>${k.kirjanneet}/${k.rivit.length}</b></span>
      <span>Omatoimisten mediaani<b>${minStr(k.mediaaniOma)}</b></span>
      ${poisJatetyt ? `<span title="Treeniprofiili Ei B:n treeneissä (Hallinta → Pelaajat)">Ei koosteessa<b>${poisJatetyt} pelaajaa</b></span>` : ""}
    </div>

    ${kiireet.length ? `<section class="paneeli ko-kiire" aria-label="Huomio heti">
      <h2 class="ko-h2">Huomio heti</h2>
      <ul class="ku-huomiot">${kiireet.map((h) => `<li class="varoitus"><span aria-hidden="true">▲</span><span>${esc(h.teksti)}</span>${h.pelaajaId ? `<button type="button" class="btn pieni-nappi ko-kuittaa" data-kuittaa="${h.pelaajaId}" title="Merkitse hoidetuksi – poistuu kaikilta näkyvistä">✓ Kuittaa hoidetuksi</button>` : ""}</li>`).join("")}</ul>
    </section>` : ""}
    ${kuitatut.length ? `<details class="paneeli ko-kuitatut"><summary>Kuitatut varoitukset (${kuitatut.length})</summary>
      <ul class="ku-huomiot">${kuitatut.map((h) => { const q = kuittaukset.get(h.pelaajaId); return `<li><span aria-hidden="true">✓</span><span>${esc(h.teksti)}<small class="pieni ko-kuittaaja">Kuittasi ${esc(valmentajanNimi(q.kuittaaja))} ${new Date(q.kuitattu).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki", dateStyle: "short", timeStyle: "short" })}</small></span><button type="button" class="btn pieni-nappi" data-palauta="${h.pelaajaId}">Palauta</button></li>`; }).join("")}</ul>
    </details>` : ""}

    ${nyt ? (() => { const eiH = huomioimatta(pelaajat, hm, lisaaPv(tanaanHki(), -14)); return eiH.length ? `<section class="paneeli hm-huomioimatta" aria-label="Huomioimatta">
      <h2 class="ko-h2">Huomioimatta 14 päivään: ${eiH.length} pelaajaa</h2>
      <p class="pieni">Kukaan valmennuksesta ei ole reagoinut näiden pelaajien treeneihin, tavoitteisiin tai viikkoon kahteen viikkoon. Avaa pelaajan rivi (▸) tai hänen oma Keskuksensa.</p>
      <p>${eiH.map((p) => `<a href="#/oma/${p.id}">${esc(nimi(p))}</a>`).join(" · ")}</p>
    </section>` : ""; })() : ""}

    <section class="paneeli">
      <h2 class="ko-h2">Treenimäärät pelaajittain</h2>
      <p class="pieni">Järjestys suurimmasta kuorma-arviosta. Palkki = minuutit tyypeittäin. ▸ avaa pelaajan viikon omatoimiset kirjaukset. Ryhmätreenit = mukana / ryhmän treenit viikolla: mukana vain IN Nimenhuudossa (ei merkintää = OUT). Haastajaryhmällä ja muualla asuvilla omatoiminen treeni korvaa saman viikon ryhmätreenin (merkintä ”+ omat”).</p>
      <div class="ko-taulu" role="table" aria-label="Treenimäärät pelaajittain">
        <div class="ko-rivi ko-otsikko" role="row"><span role="columnheader">Pelaaja</span><span role="columnheader">Minuutit tyypeittäin</span><span role="columnheader">Yht.</span><span role="columnheader" title="Mukana / ryhmän treenit tällä viikolla ja osallistumis-% 4 viikossa (vain IN Nimenhuudossa = mukana)">Osallis&shy;tuminen</span><span role="columnheader">Omat</span><span role="columnheader" title="Viimeiset 7 pv / edellisten 4 viikon keskiarvo">Kuorma × taso</span><span role="columnheader">Lepo 7 pv</span><span role="columnheader">Määrät ja ohjelmat</span></div>
        ${k.rivit.map((r) => `<div class="ko-rivi" role="row">
          <a role="cell" href="#/oma/${r.id}" class="ko-nimi">${esc(r.nimi)}${ikaP[r.id] ? ` <small class="pieni">${ikaP[r.id]} v</small>` : ""}</a>
          <span role="cell" class="ko-palkki"><span class="ku-jakauma" style="width:${Math.max(2, (100 * r.min) / maxMin)}%">${TYYPIT.filter((t) => r.tyypit[t.k]).map((t) => `<i style="flex:${r.tyypit[t.k]};background:${t.vari}" data-tip="${t.nimi}: ${minStr(r.tyypit[t.k])}"></i>`).join("")}</span></span>
          <span role="cell" class="num">${r.min ? minStr(r.min) : "–"}</span>
          <span role="cell" class="num ko-ryhma" title="4 viikkoa: ${r.ry4Mukana}/${r.ry4Yht}${r.ry4Out ? `, OUT ${r.ry4Out}` : ""}${r.korvattu ? `, josta omatoimisilla ${r.korvattu}` : ""}">${r.ryhmaYht ? `${r.ryhmaMukana}/${r.ryhmaYht}` : "–"}${r.korvattu ? `<small>+ omat</small>` : ""}${r.os4 == null ? "" : `<small class="${r.os4 < OS_RAJA ? "ala" : r.os4 < OS_SEURAA ? "seuraa" : ""}">${r.os4} % 4 vk</small>`}</span>
          <span role="cell" class="num">${r.omaMin ? minStr(r.omaMin) : "–"}</span>
          <span role="cell" class="num ko-acwr ${r.acwr == null ? "" : r.acwr > 1.5 ? "korkea" : r.acwr < 0.6 ? "matala" : "ok"}">${r.acwr == null ? "–" : `${r.acwr > 1.5 ? "▲ " : ""}${desi(r.acwr, 2)}`}</span>
          <span role="cell" class="num${r.lepoViim7 === 0 ? " ko-ei" : ""}">${r.lepoViim7}</span>
          <span role="cell" class="ko-maarat">${omatVk[r.id] ? `<button class="ko-avaa" data-avaa="${r.id}" aria-expanded="false" aria-controls="ko-omat-${r.id}" title="Näytä omatoimiset kirjaukset">▸ ${omatVk[r.id].length}</button> ` : ""}${[...Object.entries(r.maarat).map(([a, b]) => `${esc(a.toLowerCase())} ${b}`), r.km ? `${desi(r.km)} km` : "", r.lyonnit ? `${r.lyonnit} lyöntiä` : "", ...r.ohjelmat.map(esc)].filter(Boolean).join(" · ") || '<span class="tyhja">–</span>'}</span>
        </div>${omatVk[r.id] ? `<div class="ko-omat" id="ko-omat-${r.id}" hidden>${omaLista(omatVk[r.id])}</div>` : ""}`).join("")}
      </div>
      <ul class="ku-selite pieni-selite">${TYYPIT.map((t) => `<li><i style="background:${t.vari}"></i>${t.nimi}</li>`).join("")}</ul>
    </section>

    <section class="paneeli">
      <h2 class="ko-h2">Havainnot</h2>
      ${muutHav.length ? `<ul class="ku-huomiot">${muutHav.map((h) => `<li class="${h.taso === "huomio" ? "tuleva" : ""}"><span aria-hidden="true">${h.taso === "huomio" ? "◆" : "i"}</span><span>${esc(h.teksti)}</span></li>`).join("")}</ul>` : `<p class="tyhja">${kiireet.length ? "Ei muita havaintoja." : "Ei erityisiä havaintoja tältä viikolta."}</p>`}
    </section>

    <section class="paneeli ku-perusta ko-perusta">
      <b>Mihin arvio perustuu</b>
      <ul>
        <li><span>1</span><span>Ryhmän treenit Nimenhuudosta (valmentaja voi korjata tyypin ja keston). Mukana vain, jos pelaaja on IN – ei merkintää tai OUT = ei mukana, samoin pelaajan Olin poissa. Haastajaryhmä ja muualla asuvat: omatoiminen treeni korvaa saman viikon ryhmätreenin. Ei B:n treeneissä -pelaajat (esim. C-pojat) eivät ole koosteessa.</span></li>
        <li><span>2</span><span>Pelaajan omat kirjaukset ohjelmakirjastosta (Voima 1–3, Piiri 1–2, juoksut, syötöt määrinä, lenkit km) ja lyöntipäiväkirja.</span></li>
        <li><span>3</span><span>Rasitus = treenityypin tai ohjelman <b>arvio</b> 0–10 × minuutit. Pelaaja voi kirjata omatoimiselle treenille oman tuntemuksensa (1–10), muuten oletus. Ei sykettä.</span></li>
        <li><span>4</span><span>Kuorma × taso = viim. 7 pv / edellisten (enintään 4) viikon keskiarvo, kun dataa on vähintään 2 viikolta. Seurannan apuväline, ei vammariskin ennuste. <b>Liian kova</b> = vähintään kaksi merkkiä (nousu > 1,5, ei lepopäivää 7 pv:ään, 4+ raskasta päivää putkeen) tai nousu > 1,8.</span></li>
      </ul>
    </section>

    <section class="paneeli">
      <h2 class="ko-h2">Sunnuntain koosteet</h2>
      ${(arkisto.data || []).length ? `<ul class="ko-arkisto">${arkisto.data.map((a) => `<li><details><summary><b>Viikko ${pvLyh(a.viikko)}</b> <span class="pieni">tehty ${new Date(a.luotu).toLocaleString("fi-FI", { timeZone: "Europe/Helsinki", dateStyle: "short", timeStyle: "short" })}${a.lahetetty ? " · lähetetty sähköpostilla" : ""}</span></summary><pre>${esc(a.teksti)}</pre></details></li>`).join("")}</ul>` : `<p class="tyhja">Ensimmäinen kooste tallentuu sunnuntaina klo 11.30.</p>`}
    </section>`;

  tooltip(main);
  hmKytke(main);
  $$("[data-kuittaa]", main).forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    const { error } = await sb.from("kooste_kuittaukset").insert({ joukkue_id: joukkue, viikko, pelaaja_id: b.dataset.kuittaa, taso: "varoitus" });
    if (error && error.code !== "23505") { b.disabled = false; ilmoita("Kuittaus epäonnistui: " + error.message, true); return; }
    ilmoita("Kuitattu hoidetuksi"); nayta(main);
  }));
  $$("[data-palauta]", main).forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("kooste_kuittaukset").delete().match({ joukkue_id: joukkue, viikko, pelaaja_id: b.dataset.palauta, taso: "varoitus" });
    if (error) { ilmoita("Palautus epäonnistui: " + error.message, true); return; }
    nayta(main);
  }));
  $$("[data-avaa]", main).forEach((b) => (b.onclick = () => {
    const el = $(`#ko-omat-${b.dataset.avaa}`, main), auki = el.hidden;
    el.hidden = !auki; b.setAttribute("aria-expanded", String(auki)); b.textContent = `${auki ? "▾" : "▸"} ${b.textContent.slice(2)}`;
  }));
  $$("[data-vk]", main).forEach((b) => (b.onclick = () => { const n = +b.dataset.vk; viikko = n ? lisaaPv(viikko, n) : maanantai(tanaanHki()); nayta(main); }));
  const sel = $("#ko-ryhma", main);
  if (sel) sel.onchange = () => { joukkue = +sel.value; nayta(main); };
}

