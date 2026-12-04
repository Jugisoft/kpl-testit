// Viikkoni: nuoren urheilijan arki ja kuormitus (1.11.2026). Laskenta: js/kuormaydin.js.
// Lähteet: ryhmän Nimenhuuto-tapahtumat (taulu tapahtumat; valmentaja korjaa luokittelun, pelaaja merkitsee poissaolon),
// omatoimiset kirjaukset ohjelmakirjastosta (omat_treenit + treeniohjelmat), lyöntipäiväkirja (rpc kuorma_lyonnit) ja testipäivät.
import { haeSivuittain } from "./sivutus.js";
import { sb, tila, SUPABASE_URL } from "./db.js";
import { $, $$, esc, ilmoita } from "./util.js";
import { lohko as hmLohko } from "./huomiointi.js";
import { TYYPIT, T, lisaaPv, maanantai, tanaanHki as tanaan, minStr, pvLyh, kokoa, analysoi, osat, kestoMin, maaratTeksti } from "./kuormaydin.js";
export { TYYPIT };

// Nimenhuudon tapahtumat palvelinfunktion kautta (ics-linkki ei tule selaimeen)
export async function haeKalenteri(joukkue, alku, loppu) {
  try {
    const { data: { session } } = await sb.auth.getSession();
    const r = await fetch(`${SUPABASE_URL}/functions/v1/kalenteri?joukkue=${joukkue}&alku=${alku}&loppu=${loppu}`, { headers: { Authorization: `Bearer ${session?.access_token}` } });
    return r.ok ? await r.json() : { virhe: (await r.json().catch(() => ({}))).virhe || `HTTP ${r.status}` };
  } catch (e) { return { virhe: String(e.message || e) }; }
}

let ohjelmaVarasto = null;
export async function haeOhjelmat() {
  if (!ohjelmaVarasto) {
    const { data, error } = await sb.from("treeniohjelmat").select("*").eq("aktiivinen", true).order("jarjestys");
    if (error) return {};
    ohjelmaVarasto = Object.fromEntries((data || []).map((o) => [o.koodi, o]));
  }
  return ohjelmaVarasto;
}

// Pelaajien kuormadata yhdellä kertaa (pelaajan sivu ja valmentajan kooste)
export async function haeKuormaRivit(pelaajat, nh, alku, loppu, testipaivat = {}) {
  const ids = pelaajat.map((p) => p.id);
  const [ohjelmat, omat, poissa, ly, ilmo, ras] = await Promise.all([
    haeOhjelmat(),
    // 4.12.2026: sivuittain (Supabase palauttaa enintään 1000 riviä/haku)
    haeSivuittain((a, l) => sb.from("omat_treenit").select("*").in("pelaaja_id", ids).gte("pvm", alku).lte("pvm", loppu).order("pvm").order("id").range(a, l)).then((data) => ({ data }), (error) => ({ data: null, error })),
    sb.from("poissaolot").select("pelaaja_id,uid").in("pelaaja_id", ids),
    sb.rpc("kuorma_lyonnit", { p_alku: alku, p_loppu: loppu }),
    // 6.11.2026: Nimenhuudon IN/OUT (taulu ilmoittautumiset). 12.11.2026: haetussa tapahtumassa (ilmo_haettu) ei IN = OUT
    // 4.12.2026: Juniorien IN/OUT-rivejä on yli 1000 → osa jäi pois (läsnäolo ja IN-määrät väärin). Sivuittain.
    haeSivuittain((a, l) => sb.from("ilmoittautumiset").select("pelaaja_id,uid,tila").in("pelaaja_id", ids).order("uid").order("nimi").range(a, l)).then((data) => ({ data }), () => ({ data: [] })),
    // 7.11.2026: pelaajan oma rasitusarvio ryhmätreeneille
    sb.from("rasitusarviot").select("pelaaja_id,uid,rpe").in("pelaaja_id", ids).then((r) => r, () => ({ data: [] })),
  ]);
  const virhe = omat.error || poissa.error;
  return { virhe, ohjelmat, omat: omat.data || [], poissa: poissa.data || [], ilmo: ilmo.data || [], tulos: Object.fromEntries(pelaajat.map((p) => [p.id, kokoa({
    nh, ohjelmat,
    poissa: new Set((poissa.data || []).filter((x) => x.pelaaja_id === p.id).map((x) => x.uid)),
    out: new Set((ilmo.data || []).filter((x) => x.pelaaja_id === p.id && x.tila === "OUT").map((x) => x.uid)),
    inn: ilmo.error ? null : new Set((ilmo.data || []).filter((x) => x.pelaaja_id === p.id && x.tila === "IN").map((x) => x.uid)),
    profiili: p.treeniprofiili,
    rasitus: new Map((ras.data || []).filter((x) => x.pelaaja_id === p.id).map((x) => [x.uid, x.rpe])),
    omat: (omat.data || []).filter((o) => o.pelaaja_id === p.id),
    lyonnit: (ly.data || []).filter((l) => l.pelaaja_id === p.id),
    testipaivat: testipaivat[p.id] || [],
  })])) };
}

// --- piirto ---
// el = säiliö, p = pelaaja, opt = { viikko, nh: [tapahtumat], testipaivat: [pvm], oma: bool, paivita: fn }
export async function piirraKuorma(el, p, opt) {
  const alku = lisaaPv(opt.viikko, -42), loppu = lisaaPv(opt.viikko, 41);
  const data = await haeKuormaRivit([p], opt.nh || [], alku, loppu, { [p.id]: opt.testipaivat || [] });
  if (data.virhe) { el.innerHTML = `<p class="pieni">Kuormatietoja ei saatu haettua: ${esc(data.virhe.message)}</p>`; return; }
  const rivit = data.tulos[p.id], ohjelmat = data.ohjelmat;
  const a = analysoi(rivit, opt.viikko);
  const omatVk = data.omat.filter((o) => o.pvm >= opt.viikko && o.pvm <= lisaaPv(opt.viikko, 6));
  const poissaVk = new Set(data.poissa.map((x) => x.uid));
  const a2 = analysoi(rivit, lisaaPv(opt.viikko, 7));
  const maxPv = Math.max(120, ...a.paivat.map((d) => d.min), ...a2.paivat.map((d) => d.min));
  const maxVk = Math.max(1, ...a.trendi.map((w) => w.min));
  const tila_ = a.acwr == null ? null : a.acwr > 1.5 ? ["varoitus", "Kuorma nousee jyrkästi"] : a.acwr < 0.6 ? ["info", "Kevyempi jakso"] : ["hyva", "Kuorma tasainen"];

  // Tiivis Viikkoni (1.11.2026, korjaamo): yhteenvedon luvut ja jakauma ovat oman Keskuksen tilannekorteissa,
  // täällä tämä viikko päivittäin, huomiot ja pikakirjaus; ensi viikko, kuusi viikkoa ja kuukausi avattavissa.
  el.innerHTML = `
    <div class="oma-osa-paa">
      <div><h2 id="ku-otsikko">Viikkoni</h2><p class="pieni">Treenit päivittäin</p></div>
      ${tila_ ? `<span class="ku-tila ${tila_[0]}"><span aria-hidden="true">${tila_[0] === "varoitus" ? "▲" : tila_[0] === "hyva" ? "●" : "▽"}</span>${tila_[1]}</span>` : ""}
    </div>
    ${[[a, opt.viikko === maanantai(tanaan()) ? "Tämä viikko" : "Valittu viikko"]].map(([w, otsikko], i) => `
    <div class="ku-vko-paa"><h3>${otsikko}</h3><span class="pieni">${pvLyh(w.paivat[0].pvm)}–${pvLyh(w.paivat[6].pvm)}</span>
      <span class="ku-vko-sum num">${w.yht ? `${i && !w.paivat.some((d) => !d.tuleva) ? "suunniteltu " : ""}${minStr(w.yht)}` : "ei merkittyjä harjoituksia"}</span>
      ${w.yht ? `<span class="ku-jakauma ku-mini" aria-hidden="true">${w.tyypit.map((t) => `<i style="flex:${t.min};background:${t.vari}" data-tip="${esc(`${t.nimi}: ${minStr(t.min)}`)}"></i>`).join("")}</span><span class="pieni">${w.tyypit.map((t) => `${t.nimi.toLowerCase()} ${minStr(t.min)}`).join(" · ")}</span>` : ""}</div>
    ${paivaKaista(w, maxPv)}`).join("")}
    ${a.huomiot.length ? `<ul class="ku-huomiot">${a.huomiot.map((h) => `<li class="${h.taso}"><span aria-hidden="true">${h.taso === "varoitus" ? "▲" : h.taso === "tuleva" ? "◆" : "i"}</span><span>${esc(h.teksti)}</span></li>`).join("")}</ul>` : ""}

    ${opt.oma ? (["msu", "haastaja"].includes(p.treeniprofiili)   // 26.11.2026: miehet ja haastajat kirjaavat Treenikeskuksessa
      ? `<a class="ku-kirjaa" href="#/treenikeskus" onclick="try{sessionStorage.setItem('kpl-tk-kirjaa','1')}catch(e){}"><span><b>Kirjaa treeni</b><small>Treenikeskuksessa: valitse treeni, kesto ja rasitus</small></span><i aria-hidden="true">→</i></a>`
      : `<a class="ku-kirjaa" href="#/treenit"><span><b>Kirjaa omatoiminen treeni</b><small>Treenipäiväkirjassa: valitse treeni, kesto ja päivä</small></span><i aria-hidden="true">→</i></a>`) : ""}
    ${omatVk.length ? `<h3>Omatoimiset tällä viikolla</h3><ul class="ku-omat">${omatVk.map((o) => { const ohj = ohjelmat[o.ohjelma]; const ty = T[o.tyyppi] || T.laji; const lisa = maaratTeksti(o); return `<li><i style="background:${ty.vari}"></i><span><b>${pvLyh(o.pvm)}</b> ${esc(ohj?.nimi || ty.nimi)} · ${o.kesto_min} min${lisa ? ` · ${esc(lisa)}` : ""}${o.rpe ? ` · rasitus ${o.rpe}/10` : ""}${o.huomio ? ` <small>· ${esc(o.huomio)}</small>` : ""}</span>${opt.oma ? `<button class="linkkinappi" data-poista-oma="${o.id}">Poista</button>` : ""}${opt.hm ? hmLohko(opt.hm, p.id, "treeni", o.id) : ""}</li>`; }).join("")}</ul>` : ""}
    <details class="ku-lisaa"><summary>Ensi viikko, kuusi viikkoa ja kuukausi</summary>
    ${[[a2, opt.viikko === maanantai(tanaan()) ? "Ensi viikko" : "Seuraava viikko"]].map(([w, otsikko]) => `
    <div class="ku-vko-paa"><h3>${otsikko}</h3><span class="pieni">${pvLyh(w.paivat[0].pvm)}–${pvLyh(w.paivat[6].pvm)}</span>
      <span class="ku-vko-sum num">${w.yht ? `${!w.paivat.some((d) => !d.tuleva) ? "suunniteltu " : ""}${minStr(w.yht)}` : "ei merkittyjä harjoituksia"}</span>
      ${w.yht ? `<span class="ku-jakauma ku-mini" aria-hidden="true">${w.tyypit.map((t) => `<i style="flex:${t.min};background:${t.vari}" data-tip="${esc(`${t.nimi}: ${minStr(t.min)}`)}"></i>`).join("")}</span><span class="pieni">${w.tyypit.map((t) => `${t.nimi.toLowerCase()} ${minStr(t.min)}`).join(" · ")}</span>` : ""}</div>
    ${paivaKaista(w, maxPv)}`).join("")}
    <p class="pieni ku-pieni">Tulevat päivät ovat suunniteltuja (katkoviiva). Lepo = päivä ilman merkittyä harjoitusta. Omatoimiset kursiivilla.</p>
    <h3>Kuusi viikkoa</h3>
    <div class="ku-trendi" role="img" aria-label="Harjoitusminuutit viikoittain: ${a.trendi.map((w) => `${pvLyh(w.alku)} ${w.min} min`).join(", ")}">
      ${a.trendi.map((w, i) => `<div class="ku-vk${i === 5 ? " valittu" : ""}" data-tip="Viikko ${pvLyh(w.alku)}: ${minStr(w.min)} · kuorma-arvio ${w.au} AU">
        <span class="ku-vk-arvo num">${w.min ? minStr(w.min).replace(" min", "") : ""}</span>
        <div class="ku-vk-pylvas">${w.min ? `<div class="ku-pino" style="height:${Math.max(4, (100 * w.min) / maxVk)}%">${w.tyypit.filter((t) => t.min).map((t) => `<i style="flex:${t.min};background:${T[t.k].vari}"></i>`).join("")}</div>` : ""}</div>
        <span class="ku-vk-nimi">${pvLyh(w.alku)}</span>
      </div>`).join("")}
    </div>
    <ul class="ku-selite pieni-selite">${TYYPIT.map((t) => `<li><i style="background:${t.vari}"></i>${t.nimi}</li>`).join("")}</ul>
    <details class="ku-kk" id="ku-kk"><summary>Kuukausikalenteri</summary><div class="ku-kk-sisalto"></div></details>

    </details>
    <details class="ku-miten"><summary>Mihin arvio perustuu</summary>
      <ul class="ku-perusta-lista pieni">
        <li>Ryhmän treenit Nimenhuudosta: OUT Nimenhuudossa tai Olin poissa = et ollut mukana, muuten oletus on, että olit mukana.</li>
        <li>Omat kirjaukset ja lyöntipäiväkirja (100 lyöntiä ≈ 30 min lajia).</li>
        <li>Testipäivät testituloksista.</li>
        <li>Rasitus on <b>arvio</b>: treenityypin tai ohjelman tyypillinen rasitus × minuutit. Omatoimiselle treenille voit kirjata oman tuntemuksesi (1–10), muuten käytetään oletusta. Ei sykettä.</li>
      </ul>
      <p class="pieni">Jokaiselle harjoitukselle käytetään tyypillistä rasitusta asteikolla 0–10 (laji 5, fysiikka 6, peli 7, aerobinen 4, testi 6, palauttava 2; valmentajan ohjelmilla oma arvio, esim. Voima 1–3 = 7, Liikkuvuus = 2) ja se kerrotaan minuuteilla. Tulos on kuorma-arvio (AU). <b>Kuorma vs. oma taso</b> = viimeisen 7 päivän kuorma jaettuna edellisten (enintään neljän) viikon viikkokeskiarvolla, kun dataa on vähintään kahdelta viikolta: noin 0,8–1,3 on tasaista, yli 1,5 äkillinen nousu, joka kannattaa käydä läpi valmentajan kanssa. Luku on seurannan apuväline, ei vammariskin ennuste. Raskas päivä = vähintään 450 AU (esim. 90 min lajia). Nimenhuudon tapahtumat luokitellaan otsikosta; valmentaja voi korjata. Arvio ei tiedä, miltä treeni tuntui – jos olo on väsynyt, kerro valmentajalle.</p>
    </details>`;

  tooltip(el);
  const kk = $("#ku-kk", el);
  let kkAlku = (opt.viikko === maanantai(tanaan()) ? tanaan() : opt.viikko).slice(0, 8) + "01";
  const piirraKk = () => { $(".ku-kk-sisalto", kk).innerHTML = kuukausi(rivit, kkAlku, alku, loppu); tooltip(kk);
    kk.querySelectorAll("[data-kk]").forEach((b) => (b.onclick = () => { kkAlku = siirraKk(kkAlku, +b.dataset.kk); piirraKk(); })); };
  try { if (localStorage.getItem("ku-kk") === "1") kk.open = true; } catch (_) {}
  if (kk.open) piirraKk();
  kk.ontoggle = () => { try { localStorage.setItem("ku-kk", kk.open ? "1" : "0"); } catch (_) {} if (kk.open) piirraKk(); };
  $$("[data-poista-oma]", el).forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("omat_treenit").delete().eq("id", b.dataset.poistaOma);
    if (error) ilmoita("Poisto ei onnistunut: " + error.message, true); else opt.paivita();
  }));
  return { poissa: poissaVk, a, a2 };
}
// Kuukausikalenteri: ma–su-ruudukko, päivän minuutit pinottuna palkkina tyypeittäin
const KK = ["tammikuu", "helmikuu", "maaliskuu", "huhtikuu", "toukokuu", "kesäkuu", "heinäkuu", "elokuu", "syyskuu", "lokakuu", "marraskuu", "joulukuu"];
function siirraKk(kk, n) { const d = new Date(kk + "T12:00:00Z"); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 8) + "01"; }
function kuukausi(rivit, kkAlku, alku, loppu) {
  const nyt = tanaan(), kkLoppu = lisaaPv(siirraKk(kkAlku, 1), -1);
  const eka = maanantai(kkAlku), paivia = Math.ceil((Date.parse(kkLoppu) - Date.parse(eka)) / 864e5 / 7 + 0.01) * 7;
  const kaikki = [...Array(paivia)].map((_, i) => lisaaPv(eka, i));
  const pv = Object.fromEntries(kaikki.map((d) => [d, rivit.filter((r) => r.pvm === d)]));
  const max = Math.max(120, ...kaikki.map((d) => pv[d].reduce((s, r) => s + r.min, 0)));
  const kkMin = kaikki.filter((d) => d >= kkAlku && d <= kkLoppu).reduce((s, d) => s + pv[d].reduce((a, r) => a + r.min, 0), 0);
  const vkSumma = (i) => kaikki.slice(i, i + 7).reduce((s, d) => s + pv[d].reduce((a, r) => a + r.min, 0), 0);
  const ladattu = (d) => d >= alku && d <= loppu;
  const kk = new Date(kkAlku + "T12:00:00Z");
  return `<div class="ku-kk-paa"><button type="button" class="btn oma-nuoli" data-kk="-1" aria-label="Edellinen kuukausi"${siirraKk(kkAlku, -1) < alku.slice(0, 8) + "01" ? " disabled" : ""}>‹</button>
      <b>${KK[kk.getUTCMonth()]} ${kk.getUTCFullYear()}</b><span class="pieni">${kkMin ? minStr(kkMin) : "ei merkittyjä harjoituksia"}</span>
      <button type="button" class="btn oma-nuoli" data-kk="1" aria-label="Seuraava kuukausi"${siirraKk(kkAlku, 1) > loppu ? " disabled" : ""}>›</button></div>
    <div class="ku-kk-ruudukko" role="grid">
      ${["ma", "ti", "ke", "to", "pe", "la", "su", "vko"].map((x) => `<span class="ku-kk-vp" role="columnheader">${x}</span>`).join("")}
      ${kaikki.map((d, i) => { const r = pv[d], min = r.reduce((s, x) => s + x.min, 0), muu = d < kkAlku || d > kkLoppu;
        const solu = `<div class="ku-kk-pv${muu ? " muu" : ""}${d === nyt ? " tanaan" : ""}${d > nyt ? " tuleva" : ""}${!ladattu(d) ? " eidataa" : ""}" role="gridcell"${min ? ` data-tip="${esc(`${pvLyh(d)}: ${ryhmita(r).map((g) => `${g[0].otsikko} ${g.reduce((s, x) => s + x.min, 0)} min`).join(", ")}`)}"` : ""}>
          <span class="ku-kk-nro">${+d.slice(8, 10)}</span>
          ${min ? `<span class="ku-kk-min num">${minStr(min).replace(" min", "′").replace(" h", " h")}</span><span class="ku-kk-palkki" style="width:${Math.max(10, (100 * min) / max)}%">${TYYPIT.map((t) => { const m = r.filter((x) => x.tyyppi === t.k).reduce((s, x) => s + x.min, 0); return m ? `<i style="flex:${m};background:${t.vari}"></i>` : ""; }).join("")}</span>` : ""}
        </div>`;
        return solu + (i % 7 === 6 ? `<span class="ku-kk-vs num" role="gridcell">${vkSumma(i - 6) ? minStr(vkSumma(i - 6)).replace(" min", "′") : "–"}</span>` : "");
      }).join("")}
    </div>`;
}

function paivaKaista(w, maxPv) {
  return `<div class="ku-paivat" role="list" aria-label="Päivät ${pvLyh(w.paivat[0].pvm)}–${pvLyh(w.paivat[6].pvm)}">
      ${w.paivat.map((d) => `<div class="ku-pv${d.tanaan ? " tanaan" : ""}${d.tuleva ? " tuleva" : ""}" role="listitem">
        <div class="ku-pylvas" aria-hidden="true">${d.min ? `<div class="ku-pino" style="height:${Math.max(8, (100 * d.min) / maxPv)}%">${TYYPIT.map((t) => { const m = d.rivit.filter((r) => r.tyyppi === t.k).reduce((s, r) => s + r.min, 0); return m ? `<i style="flex:${m};background:${t.vari}"></i>` : ""; }).join("")}</div>` : `<span class="ku-lepo">${d.tuleva ? "vapaa" : "lepo"}</span>`}</div>
        <div class="ku-pv-nimi"><b>${d.vkp}</b> ${pvLyh(d.pvm)}</div>
        <div class="ku-pv-min num">${d.min ? minStr(d.min) : ""}</div>
        <ul class="ku-pv-lista">${ryhmita(d.rivit).map((g) => `<li class="${g[0].lahde === "nh" ? "" : "oma"}" data-tip="${esc(g[0].otsikko)} · ${g.map((r) => `${T[r.tyyppi].nimi} ${r.min} min`).join(" + ")}${g[0].lisa ? ` · ${esc(g[0].lisa)}` : ""}${LAHDE[g[0].lahde]}">${g.map((r) => `<i style="background:${T[r.tyyppi].vari}"></i>`).join("")}${esc(g[0].otsikko)}</li>`).join("")}</ul>
      </div>`).join("")}
    </div>`;
}
const LAHDE = { nh: " · ryhmän treeni", oma: " · omatoiminen", lyonti: " · lyöntipäiväkirja", testi: " · testitulokset" };
const linkit = (l) => esc(l).replace(/(https?:\/\/[^\s]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener">video ↗</a>`);

// saman tapahtuman osat yhdeksi riviksi päivälistassa
function ryhmita(rivit) {
  const m = new Map();
  for (const r of rivit) { const k = r.lahde + "|" + (r.id || r.otsikko); (m.get(k) || m.set(k, []).get(k)).push(r); }
  return [...m.values()];
}

export function tooltip(el) {
  let tip = document.getElementById("ku-tip");
  if (!tip) { tip = document.createElement("div"); tip.id = "ku-tip"; tip.className = "ku-tip"; tip.setAttribute("role", "tooltip"); document.body.appendChild(tip); }
  const nayta = (t, x, y) => { tip.textContent = t; tip.style.left = Math.min(x + 12, innerWidth - tip.offsetWidth - 8) + "px"; tip.style.top = y + 14 + "px"; tip.classList.add("nakyy"); };
  $$("[data-tip]", el).forEach((m) => {
    m.onmousemove = (e) => nayta(m.dataset.tip, e.clientX, e.clientY);
    m.onmouseleave = () => tip.classList.remove("nakyy");
  });
}

// --- valmentajan luokittelueditori Nimenhuudon tapahtumille ---
export function poissaNappi(e, poissa, voi) {
  if (e.peruttu || !voi) return "";
  const on = poissa.has(e.uid);
  return `<button class="linkkinappi ku-poissa${on ? " on" : ""}" data-poissa="${esc(e.uid)}" aria-pressed="${on}">${on ? "Poissa ✓" : "Olin poissa"}</button>`;
}
// 7.11.2026: pelaaja säätää ryhmätreenin rasituksen (oletus = treenityypin arvio); valmentaja näkee arvion
export function rasitusValinta(e, rasitus, voi, oletus) {
  if (e.peruttu) return "";
  const oma = rasitus.get(e.uid);
  if (!voi) return oma ? `<span class="oma-tag oma-rpe-tag" title="Pelaajan oma rasitusarvio">rasitus ${oma}/10</span>` : "";
  return `<label class="oma-rpe${oma ? " asetettu" : ""}"><span>Rasitus</span><select data-rasitus="${esc(e.uid)}" aria-label="Rasitus: ${esc(e.otsikko)}">
    <option value="">oletus ${oletus}</option>${Array.from({ length: 10 }, (_, i) => i + 1).map((r) => `<option value="${r}"${r === oma ? " selected" : ""}>${r}/10</option>`).join("")}</select></label>`;
}
export function kytkeRasitus(el, p, paivita) {
  $$("[data-rasitus]", el).forEach((s) => (s.onchange = async () => {
    s.disabled = true;
    const uid = s.dataset.rasitus, v = +s.value;
    const { error } = v
      ? await sb.from("rasitusarviot").upsert({ pelaaja_id: p.id, uid, rpe: v }, { onConflict: "pelaaja_id,uid" })
      : await sb.from("rasitusarviot").delete().eq("pelaaja_id", p.id).eq("uid", uid);
    if (error) { ilmoita("Tallennus ei onnistunut: " + error.message, true); s.disabled = false; return; }
    ilmoita(v ? `Rasitus ${v}/10 tallennettu` : "Palautettu oletukseen"); paivita();
  }));
}
export function kytkePoissaolot(el, p, poissa, paivita) {
  $$("[data-poissa]", el).forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    const uid = b.dataset.poissa;
    const { error } = poissa.has(uid)
      ? await sb.from("poissaolot").delete().eq("pelaaja_id", p.id).eq("joukkue_id", p.joukkue_id).eq("uid", uid)
      : await sb.from("poissaolot").insert({ pelaaja_id: p.id, joukkue_id: p.joukkue_id, uid });
    if (error) { ilmoita("Tallennus ei onnistunut: " + error.message, true); b.disabled = false; return; }
    paivita();
  }));
}
export function luokitteluTagi(e, ohjaaja) {
  if (e.peruttu) return "";
  const { osat: o, korjattu } = osat(e);
  return `<span class="ku-luokka${korjattu ? " korjattu" : ""}">${o.map((x) => `<span><i style="background:${T[x.tyyppi].vari}"></i>${T[x.tyyppi].nimi} ${x.min}</span>`).join("")}${korjattu ? "" : '<em title="automaattinen arvio otsikosta">auto</em>'}</span>
    ${ohjaaja ? `<button class="linkkinappi" data-luokittele="${esc(e.uid)}">Luokittele</button>` : ""}`;
}
export function kytkeLuokittelu(el, joukkue, tapahtumat, paivita) {
  $$("[data-luokittele]", el).forEach((b) => (b.onclick = () => {
    const e = tapahtumat.find((t) => t.uid === b.dataset.luokittele);
    const li = b.closest("li");
    if (li.querySelector(".ku-editori")) return;
    const nyk = osat(e).osat;
    const rivit = [...nyk, ...Array(Math.max(0, 3 - nyk.length)).fill({ tyyppi: "", min: "" })].slice(0, 3);
    const lomake = document.createElement("form");
    lomake.className = "ku-editori";
    lomake.innerHTML = `<p class="pieni">Jaa harjoitus osiin (yhteensä ${kestoMin(e)} min kalenterissa).</p>
      ${rivit.map((r, i) => `<div class="rivi"><select name="t${i}" aria-label="Osa ${i + 1} tyyppi"><option value="">–</option>${TYYPIT.map((t) => `<option value="${t.k}"${r.tyyppi === t.k ? " selected" : ""}>${t.nimi}</option>`).join("")}</select>
        <input type="number" name="m${i}" min="5" max="600" value="${r.min || ""}" aria-label="Osa ${i + 1} minuutit" placeholder="min"></div>`).join("")}
      <div class="rivi"><button class="btn ensisij">Tallenna</button><button type="button" class="btn" data-auto>Palauta automaattinen</button><button type="button" class="linkkinappi" data-peru>Peru</button></div>`;
    li.appendChild(lomake);
    const tallenna = async (arvo) => {
      const { error } = await sb.from("tapahtumat").update({ osat: arvo, korjannut: (tila.istunto?.user?.email || "").toLowerCase() }).eq("joukkue_id", joukkue).eq("uid", e.uid);
      if (error) { ilmoita("Tallennus ei onnistunut: " + error.message, true); return; }
      ilmoita(arvo ? "Luokittelu tallennettu" : "Palautettu automaattiseen"); paivita();
    };
    lomake.onsubmit = (ev) => {
      ev.preventDefault();
      const x = lomake.elements, o = [0, 1, 2].map((i) => ({ tyyppi: x["t" + i].value, min: +x["m" + i].value })).filter((r) => r.tyyppi && r.min >= 5);
      if (!o.length) { ilmoita("Valitse vähintään yksi tyyppi ja minuutit", true); return; }
      tallenna(o);
    };
    lomake.querySelector("[data-auto]").onclick = () => tallenna(null);
    lomake.querySelector("[data-peru]").onclick = () => lomake.remove();
  }));
}
