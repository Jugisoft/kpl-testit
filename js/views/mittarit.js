// Valmentajien huone → Mittarit (3.12.2026, Jugi): valmennus asettaa seurattavat mittarit ja tavoitteet.
// Valmiit tunnusluvut lasketaan KPL:n otteluista (kpl_ottelut), omat mittarit kirjataan käsin (valmennus_mittariarvot).
// Talvisuper ja Superpesis erillään: kaikki luvut ja vertailutaso lasketaan valitun sarjan otteluista.
import { sb } from "../db.js";
import { $, $$, esc, ilmoita } from "../util.js";
import { TUNNUSLUVUT, SUOSITUKSET, PIENI_OTANTA, otteluArvo, jaksoArvo, keskiarvo, tila, TILA_TEKSTI, suuntaus, muotoile } from "../mittariydin.js";

const SARJAT = { superpesis: "Superpesis", talvisuper: "Talvisuper" };
const SARJA_AVAIN = "kpl-mittarit-sarja";
const pvmLyhyt = (s) => { const [, m, d] = s.split("-"); return `${+d}.${+m}.`; };
const pvmLyh = (s) => { const [, m, d] = s.split("-"); return `${+d}.${+m}.`; };
const tanaan = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Helsinki" });
const TILA_IKONI = { hyva: "✓", lahella: "!", heikko: "▼" };

let M = null;   // { mittarit, ottelut, arvot }
let sarja = null;

async function lataa() {
  const [m, o, a] = await Promise.all([
    sb.from("valmennus_mittarit").select("*").eq("alue", "sp").eq("aktiivinen", true).order("jarjestys").order("luotu"),
    sb.from("kpl_ottelut").select("id,sarja,kausi,vaihe,pvm,vastustaja,kotona,voitto,tulos,data").order("pvm"),
    sb.from("valmennus_mittariarvot").select("*").order("pvm"),
  ]);
  for (const r of [m, o, a]) if (r.error) throw r.error;
  M = { mittarit: m.data, ottelut: o.data, arvot: a.data };
}

// Valitun sarjan uusin kausi (Talvisuper ja Superpesis erikseen)
function sarjanOttelut(s) {
  const l = M.ottelut.filter((x) => x.sarja === s);
  const kausi = Math.max(...l.map((x) => x.kausi), 0);
  return { kausi, ottelut: l.filter((x) => x.kausi === kausi) };
}

export async function piirraMittarit(s) {
  s.innerHTML = `<p class="lataa">Ladataan mittareita…</p>`;
  await lataa();
  const olemassa = Object.keys(SARJAT).filter((k) => M.ottelut.some((x) => x.sarja === k) || M.arvot.some((x) => x.sarja === k));
  if (!sarja) { try { sarja = sessionStorage.getItem(SARJA_AVAIN); } catch { /* ohitetaan */ } }
  if (!SARJAT[sarja] || (!olemassa.includes(sarja) && olemassa.length)) sarja = olemassa.includes("talvisuper") && sarjanOttelut("talvisuper").ottelut.length ? "talvisuper" : olemassa[0] || "superpesis";
  const { kausi, ottelut } = sarjanOttelut(sarja);
  const viimeisin = ottelut.at(-1);

  s.innerHTML = `
    <div class="mi-paa">
      <div class="pieni-chipit" role="group" aria-label="Sarja">${Object.entries(SARJAT).map(([k, t]) => `<button type="button" class="chip" data-sarja="${k}" aria-pressed="${sarja === k}">${t}</button>`).join("")}</div>
      <p class="pieni mi-jakso">${ottelut.length ? `${esc(SARJAT[sarja])} ${kausi} · ${ottelut.length} ottelua · viimeisin ${pvmLyh(viimeisin.pvm)} ${viimeisin.kotona ? "KPL–" + esc(viimeisin.vastustaja) : esc(viimeisin.vastustaja) + "–KPL"}` : `Ei vielä ${esc(SARJAT[sarja])}-otteluita. Luvut päivittyvät, kun ottelut on pelattu.`}</p>
      <button class="btn ensisij" id="mi-uusi">+ Lisää mittari</button>
    </div>
    ${M.mittarit.length ? `<div class="mi-ruudukko">${M.mittarit.map((m, i) => kortti(m, ottelut, i)).join("")}</div>
      <p class="pieni mi-selite">Iso luku = mittarin jakson viimeiset ottelut yhteensä (oletus 4; prosenteissa onnistuneet / yritykset, pisteissä pisteet / tilanne, määrissä keskiarvo ottelua kohden). Tila verrataan tavoitteeseen: <b>✓ Tavoitteessa</b>, <b>! Lähellä</b> (oletuksena enintään 3 %-yksikköä, 0,05 pistettä tai 10 % tavoitteesta), <b>▼ Jäljessä</b>. Jakson, lähellä-rajan, Talvisuperin oman tavoitteen ja nimen voi vaihtaa Muokkaa-napista. Kaavio = ottelut järjestyksessä (osoita pistettä nähdäksesi ottelun), katkoviiva = tavoite, avoin piste = ottelu tavoitetta heikompi. Talvisuper ja Superpesis lasketaan erikseen.</p>`
    : tyhja()}`;

  $$("[data-sarja]", s).forEach((b) => (b.onclick = () => { sarja = b.dataset.sarja; try { sessionStorage.setItem(SARJA_AVAIN, sarja); } catch { /* ohitetaan */ } piirraMittarit(s); }));
  $("#mi-uusi", s).onclick = () => lomake({}, s);
  $$("[data-suositus]", s).forEach((b) => (b.onclick = () => lomake({ tunnusluku: b.dataset.suositus }, s)));
  $$("[data-muokkaa]", s).forEach((b) => (b.onclick = () => lomake(M.mittarit.find((m) => m.id === b.dataset.muokkaa), s)));
  $$("[data-kirjaa]", s).forEach((b) => (b.onclick = () => arvoLomake(M.mittarit.find((m) => m.id === b.dataset.kirjaa), s)));
  $$("[data-siirra]", s).forEach((b) => (b.onclick = async () => {
    const i = M.mittarit.findIndex((m) => m.id === b.dataset.siirra), j = i + Number(b.dataset.suunta);
    if (j < 0 || j >= M.mittarit.length) return;
    const l = [...M.mittarit]; [l[i], l[j]] = [l[j], l[i]];
    await Promise.all(l.map((m, k) => sb.from("valmennus_mittarit").update({ jarjestys: k }).eq("id", m.id)));
    piirraMittarit(s);
  }));
  // pisteiden vihjeet (hover / napautus)
  $$(".mi-kaavio", s).forEach((svg) => {
    const vihje = svg.parentElement.querySelector(".mi-vihje");
    $$("[data-v]", svg).forEach((p) => {
      const nayta = () => { vihje.textContent = p.dataset.v; vihje.hidden = false; };
      p.onmouseenter = nayta; p.onfocus = nayta; p.onclick = nayta;
      p.onmouseleave = () => (vihje.hidden = true); p.onblur = () => (vihje.hidden = true);
    });
  });
}

function tyhja() {
  return `<section class="paneeli mi-tyhja">
    <h2>Valitse seurattavat mittarit</h2>
    <p>Mittarit näkyvät tässä ja maanantain prioriteettilistassa. Valitse valmiista tunnusluvuista, jotka lasketaan ottelupöytäkirjoista automaattisesti, tai tee oma mittari, jonka arvon kirjaatte käsin. Jokaiselle asetetaan tavoite.</p>
    <p class="pieni">Ehdotuksia aloitukseen:</p>
    <div class="mi-ehdotukset">${SUOSITUKSET.map((k) => `<button type="button" class="btn" data-suositus="${k}">+ ${esc(TUNNUSLUVUT[k].nimi)}</button>`).join("")}</div>
  </section>`;
}

// Mittarin pistesarja valitussa sarjassa: [{ pvm, arvo, otsikko, yrit? }]
function pisteet(m, ottelut) {
  if (m.tunnusluku && TUNNUSLUVUT[m.tunnusluku]) {
    return ottelut.map((o) => { const v = otteluArvo(m.tunnusluku, o.data); return v && { pvm: o.pvm, arvo: v.arvo, yrit: v.yrit, onn: v.onn, data: o.data,
      otsikko: `${pvmLyh(o.pvm)} ${o.kotona ? "KPL–" + o.vastustaja : o.vastustaja + "–KPL"}` }; }).filter(Boolean);
  }
  return M.arvot.filter((a) => a.mittari_id === m.id && (!a.sarja || a.sarja === sarja)).map((a) => ({ pvm: a.pvm, arvo: Number(a.arvo), id: a.id, huomio: a.huomio, otsikko: pvmLyh(a.pvm) + (a.huomio ? ` · ${a.huomio}` : "") }));
}

function kortti(m, ottelut, i) {
  const t = TUNNUSLUVUT[m.tunnusluku];
  const tyyppi = t?.tyyppi || "maara", suunta = t ? t.suunta : m.suunta;
  const p = pisteet(m, ottelut);
  const VIIM = m.jakso || 4;
  const tavoite = sarja === "talvisuper" && m.tavoite_talvi != null ? Number(m.tavoite_talvi) : m.tavoite == null ? null : Number(m.tavoite);
  const viim = p.slice(-VIIM);
  const jakso = t ? jaksoArvo(m.tunnusluku, viim.map((x) => x.data)) : keskiarvo(viim.map((x) => x.arvo));
  const kausi = t ? jaksoArvo(m.tunnusluku, p.map((x) => x.data)) : keskiarvo(p.map((x) => x.arvo));
  const ti = tila(jakso?.arvo, tavoite, suunta, tyyppi, m.lahella);
  const su = suuntaus(p.map((x) => x.arvo), suunta, VIIM);
  const viimeisin = p.at(-1);
  const osuus = (x) => (tyyppi === "piste" ? `${x.yrit} til.` : `${x.onn}/${x.yrit}`);
  const pieni = t && tyyppi !== "maara" && jakso && jakso.yrit < PIENI_OTANTA;
  return `<article class="paneeli mi-kortti${ti ? ` mi-${ti}` : ""}">
    <header class="mi-kortti-paa">
      <div><span class="mi-ryhma">${t ? esc(t.ryhma) : "Oma mittari"}</span><h3>${esc(m.nimi)}</h3></div>
      ${ti ? `<span class="mi-tila mi-tila-${ti}"><span aria-hidden="true">${TILA_IKONI[ti]}</span> ${TILA_TEKSTI[ti]}</span>` : tavoite == null ? `<span class="mi-tila">Ei tavoitetta</span>` : ""}
    </header>
    <div class="mi-luvut">
      <div class="mi-iso"><span class="num">${muotoile(jakso?.arvo, tyyppi, m.yksikko)}</span><small>${VIIM === 1 ? (t ? "viimeisin ottelu" : "viimeisin kirjaus") : `viim. ${Math.min(VIIM, p.length) || VIIM} ${t ? "ottelua" : "kirjausta"}`}${pieni ? ` · <b class="mi-otanta" title="Alle ${PIENI_OTANTA} ${tyyppi === "piste" ? "tilannetta" : "yritystä"} – pieni otanta">pieni otanta (${jakso.yrit})</b>` : ""}</small></div>
    </div>
    ${jakso?.jaot ? jakauma(t, jakso) : ""}
    <dl class="mi-pienet">
      <div><dt>Tavoite${sarja === "talvisuper" && m.tavoite_talvi != null ? " (TS)" : ""}</dt><dd class="num">${tavoite == null ? "–" : `${suunta === "pienempi" ? "≤ " : "≥ "}${muotoile(tavoite, tyyppi, m.yksikko)}`}</dd></div>
      <div><dt>${t ? "Viim. ottelu" : "Viimeisin"}</dt><dd class="num">${viimeisin ? muotoile(viimeisin.arvo, tyyppi, m.yksikko) : "–"}</dd><dd class="mi-ala">${viimeisin ? esc(t ? viimeisin.otsikko.replace(/^\S+ /, "") : pvmLyhyt(viimeisin.pvm)) + (viimeisin.yrit != null ? ` · ${osuus(viimeisin)}` : "") : ""}</dd></div>
      <div><dt>${t ? "Koko sarja" : "Kaikki"}</dt><dd class="num">${muotoile(kausi?.arvo, tyyppi, m.yksikko)}</dd><dd class="mi-ala">${kausi ? `${kausi.ottelut} ${t ? "ott." : "kirj."}${kausi.yrit ? ` · ${osuus(kausi)}` : ""}` : ""}</dd></div>
    </dl>
    <div class="mi-kaavio-wrap">${kaavio(p, tavoite, tyyppi, m.yksikko, suunta)}<div class="mi-vihje" role="status" hidden></div></div>
    <footer class="mi-kortti-ala">
      <span class="pieni">${su ? `<span class="${su.parempi ? "mi-ylos" : "mi-alas"}">${su.ero >= 0 ? "↑" : "↓"} ${muotoile(Math.abs(su.ero), tyyppi === "piste" ? "piste" : "maara")}${tyyppi === "pros" ? " %-yks." : ""}</span> viim. ${Math.min(Math.max(2, VIIM), Math.floor(p.length / 2))} vs. edelliset` : p.length ? `Suunta näkyy, kun ${t ? "otteluita" : "kirjauksia"} on enemmän.` : ""}</span>
      <span class="mi-napit">
        ${!t ? `<button type="button" class="btn pieni-nappi" data-kirjaa="${m.id}">+ Kirjaa arvo</button>` : ""}
        <button type="button" class="mi-ikoni" data-siirra="${m.id}" data-suunta="-1" aria-label="Siirrä ylemmäs"${i === 0 ? " disabled" : ""}>↑</button>
        <button type="button" class="mi-ikoni" data-siirra="${m.id}" data-suunta="1" aria-label="Siirrä alemmas"${i === M.mittarit.length - 1 ? " disabled" : ""}>↓</button>
        <button type="button" class="btn pieni-nappi" data-muokkaa="${m.id}">Muokkaa</button>
      </span>
    </footer>
    ${m.kuvaus ? `<p class="pieni mi-kuvaus">${esc(m.kuvaus)}</p>` : ""}
  </article>`;
}

// Pistemittarin jakauma jaksolta: kuinka monta tilannetta toi 2, 1 ja 0 pistettä
function jakauma(t, j) {
  return `<div class="mi-jako">
    <div class="mi-jako-palkki" aria-hidden="true">${j.jaot.map((x, i) => (x ? `<span class="mi-p${2 - i}" style="flex-grow:${x}"></span>` : "")).join("")}</div>
    <ul>${j.jaot.map((x, i) => `<li><i class="mi-p${2 - i}" aria-hidden="true"></i><b class="num">${2 - i} p</b> ${esc(t.selitteet[i])}<span class="num">${x}</span></li>`).join("")}</ul>
  </div>`;
}

// Ottelukohtainen pistekaavio: viiva 2 px, pisteet, tavoite katkoviivana, viimeisin korostettuna
function kaavio(p, tavoite, tyyppi, yksikko, suunta) {
  if (p.length < 2) return `<div class="mi-kaavio-tyhja pieni">${p.length ? "Kaavio näkyy, kun arvoja on vähintään kaksi." : "Ei vielä arvoja tässä sarjassa."}</div>`;
  const W = 320, H = 92, L = 6, R = 6, T = 8, B = 8;
  const arvot = p.map((x) => x.arvo);
  let min = Math.min(...arvot, tavoite ?? Infinity), max = Math.max(...arvot, tavoite ?? -Infinity);
  if (tyyppi === "pros") { min = Math.max(0, Math.floor((min - 5) / 10) * 10); max = Math.min(100, Math.ceil((max + 5) / 10) * 10); }
  else if (tyyppi === "piste") { min = 0; max = 2; }   // asteikko aina 0–2 p, jotta ottelut ja mittarit ovat vertailtavissa
  else { min = Math.max(0, Math.floor(min - 1)); max = Math.ceil(max + 1); }
  const X = (i) => L + (i * (W - L - R)) / (p.length - 1), Y = (v) => T + (1 - (v - min) / (max - min || 1)) * (H - T - B);
  const polku = p.map((x, i) => `${i ? "L" : "M"}${X(i).toFixed(1)},${Y(x.arvo).toFixed(1)}`).join("");
  const hyva = (v) => tavoite == null ? null : suunta === "pienempi" ? v <= tavoite : v >= tavoite;
  return `<svg class="mi-kaavio" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Ottelukohtaiset arvot, ${p.length} kpl">
    ${tavoite != null ? `<line x1="${L}" x2="${W - R}" y1="${Y(tavoite)}" y2="${Y(tavoite)}" class="mi-tavoiteviiva"/>` : ""}
    <path d="${polku}" class="mi-viiva" vector-effect="non-scaling-stroke"/>
    ${p.map((x, i) => `<circle cx="${X(i).toFixed(1)}" cy="${Y(x.arvo).toFixed(1)}" r="${i === p.length - 1 ? 4.5 : p.length > 20 ? 2.4 : 3.2}" class="mi-piste${i === p.length - 1 ? " viim" : ""}${hyva(x.arvo) === false ? " ali" : ""}" tabindex="0"
      data-v="${esc(`${x.otsikko}: ${muotoile(x.arvo, tyyppi, yksikko)}${x.yrit != null ? ` (${tyyppi === "piste" ? `${x.onn} p / ${x.yrit} til.` : `${x.onn}/${x.yrit}`})` : ""}`)}"><title>${esc(`${x.otsikko}: ${muotoile(x.arvo, tyyppi, yksikko)}`)}</title></circle>`).join("")}
  </svg>
  <div class="mi-akseli pieni"><span>${esc(p[0].otsikko.split(" ")[0])}</span>${tavoite != null ? `<span class="mi-akseli-tav">┄ tavoite</span>` : ""}<span>${esc(p.at(-1).otsikko.split(" ")[0])}</span></div>`;
}

// Lisää / muokkaa mittari
function lomake(m, s) {
  const uusi = !m.id;
  const d = document.createElement("dialog"); d.className = "tk-dialogi vh-dialogi"; document.body.append(d);
  const ryhmat = [...new Set(Object.values(TUNNUSLUVUT).map((t) => t.ryhma))];
  d.innerHTML = `<form method="dialog" class="tk-lomake">
    <header><h2>${uusi ? "Uusi mittari" : "Muokkaa mittaria"}</h2><button class="tr-sulje" value="peru" aria-label="Sulje">✕</button></header>
    <label class="tk-kentta"><span>Tunnusluku</span><select name="tunnusluku"${!uusi && !m.tunnusluku ? " disabled" : ""}>
      ${ryhmat.map((r) => `<optgroup label="${r}">${Object.entries(TUNNUSLUVUT).filter(([, t]) => t.ryhma === r).map(([k, t]) => `<option value="${k}"${m.tunnusluku === k ? " selected" : ""}>${esc(t.nimi)}</option>`).join("")}</optgroup>`).join("")}
      ${uusi || !m.tunnusluku ? `<optgroup label="Muu"><option value=""${!uusi && !m.tunnusluku ? " selected" : ""}>Oma mittari (arvo kirjataan käsin)</option></optgroup>` : ""}
    </select></label>
    <p class="pieni" id="mi-kuvaus-ohje"></p>
    <label class="tk-kentta"><span>Nimi</span><input name="nimi" required maxlength="80" value="${esc(m.nimi || "")}"></label>
    <div class="tk-kentta-rivi" id="mi-oma"${m.tunnusluku || uusi ? " hidden" : ""}>
      <label class="tk-kentta"><span>Parempi on</span><select name="suunta"><option value="suurempi"${m.suunta !== "pienempi" ? " selected" : ""}>suurempi</option><option value="pienempi"${m.suunta === "pienempi" ? " selected" : ""}>pienempi</option></select></label>
      <label class="tk-kentta"><span>Yksikkö <small>(valinnainen)</small></span><input name="yksikko" maxlength="20" value="${esc(m.yksikko || "")}" placeholder="esim. kpl, km/h"></label>
    </div>
    <div class="tk-kentta-rivi">
      <label class="tk-kentta"><span>Tavoite <small id="mi-tavoite-ohje"></small></span><input name="tavoite" type="number" step="0.01" inputmode="decimal" value="${m.tavoite ?? ""}"></label>
      <label class="tk-kentta"><span>Talvisuperin tavoite <small>(tyhjä = sama)</small></span><input name="tavoite_talvi" type="number" step="0.01" inputmode="decimal" value="${m.tavoite_talvi ?? ""}"></label>
    </div>
    <div class="tk-kentta-rivi">
      <label class="tk-kentta"><span>Tila lasketaan</span><select name="jakso">${[1, 2, 3, 4, 5, 6, 8, 10, 15, 20].map((k) => `<option value="${k}"${(m.jakso || 4) === k ? " selected" : ""}>${k === 1 ? "viimeisimmästä" : `${k} viimeisimmästä`}</option>`).join("")}</select></label>
      <label class="tk-kentta"><span>"Lähellä"-raja <small id="mi-lahella-ohje"></small></span><input name="lahella" type="number" step="0.01" min="0" inputmode="decimal" value="${m.lahella ?? ""}"></label>
    </div>
    <label class="tk-kentta"><span>Miksi seurataan <small>(valinnainen, näkyy kortissa)</small></span><textarea name="kuvaus" rows="2" maxlength="300">${esc(m.kuvaus || "")}</textarea></label>
    <div class="tk-napit">${uusi ? "" : `<button type="button" class="btn" id="mi-poista">Poista mittari</button>`}<button class="btn ensisij" value="ok">Tallenna</button></div>
  </form>`;
  const f = $("form", d), el = f.elements;
  const paivita = (vaihdettu) => {
    const t = TUNNUSLUVUT[el.tunnusluku.value];
    $("#mi-oma", d).style.display = t ? "none" : "";
    $("#mi-kuvaus-ohje", d).textContent = t ? t.kuvaus : "Oma mittari: kirjaatte arvon käsin, esim. kerran viikossa tai ottelun jälkeen.";
    $("#mi-tavoite-ohje", d).textContent = t ? `(${t.tyyppi === "pros" ? "%" : t.tyyppi === "piste" ? "pistettä / tilanne, 0–2" : "ottelua kohden"}, parempi on ${t.suunta})` : "";
    $("#mi-lahella-ohje", d).textContent = t?.tyyppi === "pros" ? "(%-yks., tyhjä = 3)" : t?.tyyppi === "piste" ? "(pistettä, tyhjä = 0,05)" : "(tyhjä = 10 % tavoitteesta)";
    if (vaihdettu && t && (!el.nimi.value || Object.values(TUNNUSLUVUT).some((x) => x.nimi === el.nimi.value))) el.nimi.value = t.nimi;
  };
  el.tunnusluku.onchange = () => paivita(true);
  paivita(uusi && !m.nimi);
  d.addEventListener("close", () => d.remove());
  $("#mi-poista", d)?.addEventListener("click", async () => {
    const { error } = await sb.from("valmennus_mittarit").update({ aktiivinen: false, muokattu: new Date().toISOString() }).eq("id", m.id);
    if (error) { ilmoita("Poisto epäonnistui: " + error.message, true); return; }
    d.close(); ilmoita("Mittari poistettu"); piirraMittarit(s);
  });
  f.onsubmit = async (e) => {
    if (e.submitter?.value === "peru") return;
    e.preventDefault();
    const t = TUNNUSLUVUT[el.tunnusluku.value];
    const luku = (x) => (x.value === "" ? null : Number(x.value));
    const rivi = { nimi: el.nimi.value.trim(), tavoite: luku(el.tavoite), tavoite_talvi: luku(el.tavoite_talvi), jakso: Number(el.jakso.value), lahella: luku(el.lahella), kuvaus: el.kuvaus.value.trim() || null };
    if (uusi) Object.assign(rivi, { alue: "sp", tunnusluku: t ? el.tunnusluku.value : null, jarjestys: M.mittarit.length,
      suunta: t ? t.suunta : el.suunta.value, yksikko: t ? null : el.yksikko.value.trim() || null });
    else {
      rivi.muokattu = new Date().toISOString();
      if (m.tunnusluku && t) Object.assign(rivi, { tunnusluku: el.tunnusluku.value, suunta: t.suunta });   // valmiin mittarin tunnusluvun voi vaihtaa
      if (!m.tunnusluku) Object.assign(rivi, { suunta: el.suunta.value, yksikko: el.yksikko.value.trim() || null });
    }
    const { error } = uusi ? await sb.from("valmennus_mittarit").insert(rivi) : await sb.from("valmennus_mittarit").update(rivi).eq("id", m.id);
    if (error) { ilmoita("Tallennus epäonnistui: " + error.message, true); return; }
    d.close(); ilmoita(uusi ? "Mittari lisätty" : "Mittari päivitetty"); piirraMittarit(s);
  };
  d.showModal();
}

// Oman mittarin arvon kirjaus (ja aiempien poisto)
function arvoLomake(m, s) {
  const d = document.createElement("dialog"); d.className = "tk-dialogi"; document.body.append(d);
  const aiemmat = M.arvot.filter((a) => a.mittari_id === m.id).slice(-8).reverse();
  d.innerHTML = `<form method="dialog" class="tk-lomake">
    <header><h2>${esc(m.nimi)}</h2><button class="tr-sulje" value="peru" aria-label="Sulje">✕</button></header>
    <div class="tk-kentta-rivi">
      <label class="tk-kentta"><span>Päivä</span><input type="date" name="pvm" value="${tanaan()}" required></label>
      <label class="tk-kentta"><span>Arvo${m.yksikko ? ` (${esc(m.yksikko)})` : ""}</span><input name="arvo" type="number" step="0.1" inputmode="decimal" required></label>
    </div>
    <label class="tk-kentta"><span>Sarja</span><select name="sarja">${Object.entries(SARJAT).map(([k, t]) => `<option value="${k}"${k === sarja ? " selected" : ""}>${t}</option>`).join("")}</select></label>
    <label class="tk-kentta"><span>Huomio <small>(valinnainen, esim. vastustaja)</small></span><input name="huomio" maxlength="120"></label>
    ${aiemmat.length ? `<div class="tk-kentta"><span>Viimeisimmät</span><ul class="mi-arvolista">${aiemmat.map((a) => `<li><span>${pvmLyh(a.pvm)}${a.huomio ? ` · ${esc(a.huomio)}` : ""}</span><b class="num">${muotoile(Number(a.arvo), "maara", m.yksikko)}</b><button type="button" class="mi-ikoni" data-poista-arvo="${a.id}" aria-label="Poista arvo">✕</button></li>`).join("")}</ul></div>` : ""}
    <div class="tk-napit"><button class="btn ensisij" value="ok">Tallenna</button></div>
  </form>`;
  const f = $("form", d);
  d.addEventListener("close", () => d.remove());
  $$("[data-poista-arvo]", d).forEach((b) => (b.onclick = async () => {
    const { error } = await sb.from("valmennus_mittariarvot").delete().eq("id", b.dataset.poistaArvo);
    if (error) { ilmoita("Poisto epäonnistui: " + error.message, true); return; }
    b.closest("li").remove(); await lataa();
  }));
  f.onsubmit = async (e) => {
    if (e.submitter?.value === "peru") { piirraMittarit(s); return; }
    e.preventDefault();
    const el = f.elements;
    const { error } = await sb.from("valmennus_mittariarvot").insert({ mittari_id: m.id, pvm: el.pvm.value, arvo: Number(el.arvo.value), sarja: el.sarja.value, huomio: el.huomio.value.trim() || null });
    if (error) { ilmoita("Tallennus epäonnistui: " + error.message, true); return; }
    d.close(); ilmoita("Arvo kirjattu"); piirraMittarit(s);
  };
  d.showModal();
}
