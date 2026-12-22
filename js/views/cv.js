// Pelaaja-CV (21.12.2026, Jugi): yhden sivun kooste testeistä ja peleistä muille seuroille. Pelaaja itse ja valmennus.
// Keskus ei lähetä CV:tä kenellekään. Yhteystiedot ja muut täydennykset jäävät vain tälle laitteelle, oma kuva ei tallennu.
import { sb, tila, nimi, lataaTulokset, SUPABASE_URL, SUPABASE_KEY } from "../db.js";
import { $, $$, esc, testiParhaat, ilmoita } from "../util.js";
import { ika } from "../kuormaydin.js";
import { rooli } from "../minunpeli_tilastot.js";
import { kokoaCv, oletusTestit, testinNimi, MAX_TESTIT } from "../cvydin.js";
import { piirraCv, pdfBlob, lataaFontit } from "../cvpiirto.js";

export const saaCv = (id) => tila.ohjaaja || (!!id && id === tila.omaPelaaja);
const OSIOT = [["saavutukset", "Saavutukset"], ["kehitys", "Kehityskäyrät"], ["testit", "Testitaulukko"], ["pelit", "Pelit"], ["lyojana", "Lyöjänä"], ["kuva", "Kuva"]];
const KENTAT = [["pelipaikka", "Pelipaikka", "esim. 2-vahti", 24], ["katisyys", "Kätisyys", "esim. oikea", 14], ["pituus", "Pituus (cm)", "esim. 183", 5], ["puhelin", "Puhelin", "", 20], ["sahkoposti", "Sähköposti", "", 50]];
const avain = (id) => `kpl-cv-${id}`;
const lue = (id) => { try { return JSON.parse(localStorage.getItem(avain(id)) || "null") || {}; } catch { return {}; } };
const talleta = (id, v) => { try { localStorage.setItem(avain(id), JSON.stringify(v)); } catch { /* ei tallennusta */ } };
const fiPvm = (d) => `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
const lataaKuva = (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

// pesistulokset.fi ei salli kuvan piirtämistä toisella sivustolla → haetaan oman välittäjän kautta (Edge Function pelaajakuva)
async function haePelaajakuva(url) {
  const t = (url || "").match(/^https:\/\/www\.pesistulokset\.fi\/storage\/pelaajakuvat\/([\w-]+\.\w+)$/)?.[1];
  if (!t) return null;
  try {
    const { data } = await sb.auth.getSession();
    const hae = (n) => fetch(`${SUPABASE_URL}/functions/v1/pelaajakuva?t=${encodeURIComponent(n)}`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${data?.session?.access_token || SUPABASE_KEY}` } });
    // tarkempi 500 px:n kuva ensin, jotta kuva on terävä myös tulostettuna
    const iso = t.replace("-maxWidth125.", "-maxWidth500.");
    let r = await hae(iso);
    if (!r.ok && iso !== t) r = await hae(t);
    if (!r.ok) return null;
    const u = URL.createObjectURL(await r.blob()), k = await lataaKuva(u);
    URL.revokeObjectURL(u); return k;
  } catch { return null; }
}

export async function nayta(main, id) {
  const p = tila.pelaaja[id];
  if (!p) throw new Error("Pelaajaa ei löytynyt.");
  if (!saaCv(id)) { main.innerHTML = `<p class="tyhja">CV:n voi ladata vain pelaaja itse tai valmennus.</p>`; return; }
  const [tulokset, tilasto, , logo, profiilikuva, palk] = await Promise.all([
    lataaTulokset(),
    p.pesistulokset_id ? sb.from("tilastot").select("kausi,data,paivitetty").eq("tyyppi", "pelaaja").eq("vaihe", "kpl_kaikki").eq("ref_id", p.pesistulokset_id) : { data: [] },
    lataaFontit(), lataaKuva("img/kpl-logo-512.png"), haePelaajakuva(p.kuva_url),
    p.pesistulokset_id ? sb.from("tilastot").select("data").eq("tyyppi", "pelaaja").eq("vaihe", "palkinnot").eq("kausi", 0).eq("ref_id", p.pesistulokset_id) : { data: [] },
  ]);
  const palkinnot = palk.data?.[0]?.data?.rivit || [];
  if (tilasto.error) throw tilasto.error;
  const tilastot = tilasto.data || [];
  const rivit = testiParhaat(tulokset.filter((r) => r.pelaaja_id === id)).filter((x) => tila.testi[x.testi] && x.testi !== "lentava20");
  const kaikkiTestit = [...new Set(rivit.map((x) => x.testi))].sort((a, b) => tila.testi[a].jarjestys - tila.testi[b].jarjestys);
  const vanha = lue(id);
  const v = { kentat: vanha.kentat || {}, osiot: { saavutukset: true, kehitys: true, testit: true, pelit: true, lyojana: true, kuva: true, ...vanha.osiot }, testit: (vanha.testit || oletusTestit(kaikkiTestit)).filter((t) => kaikkiTestit.includes(t)) };
  let omaKuva = null, tiedosto = null, kierros = 0;
  const tnimi = `Pelaaja-CV ${nimi(p)}`.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^\w .-]/g, "") + ".pdf";
  const osaaJakaa = (() => { try { return !!navigator.canShare?.({ files: [new File(["x"], "x.pdf", { type: "application/pdf" })] }); } catch { return false; } })();

  main.innerHTML = `
    <div class="murupolku"><a href="#/pelaaja/${id}">‹ Pelaajakortti</a></div>
    <h1>Pelaaja-CV</h1>
    <p class="ingressi">${esc(nimi(p))}: testit ja pelit yhdellä A4-sivulla. Täydennä tiedot, valitse mitä näkyy ja lataa.</p>
    <div class="cv-sivu">
      <div class="cv-asetukset">
        <div class="rivi"><button class="btn ensisij" id="cv-lataa" disabled>Lataa PDF</button>${osaaJakaa ? `<button class="btn" id="cv-jaa" disabled>Jaa</button>` : ""}</div>
        <div class="paneeli"><h2>Tiedot</h2>
          <div class="cv-kentat">${KENTAT.map(([k, n, e, m]) => `<label class="kentta">${n}<input type="${k === "sahkoposti" ? "email" : "text"}" data-cv-k="${k}" maxlength="${m}" placeholder="${e}" value="${esc(v.kentat[k] || "")}" autocomplete="off"></label>`).join("")}
          <label class="kentta">Oma kuva<input type="file" accept="image/*" id="cv-kuva"></label></div>
          <p class="vihje">Tyhjät kentät jäävät pois CV:stä. Tiedot tallentuvat vain tälle laitteelle, eivät Keskukseen. Omaa kuvaa ei tallenneta.</p></div>
        <div class="paneeli"><h2>Mitä näkyy</h2><div class="chipit">${OSIOT.map(([k, n]) => `<button class="chip" data-cv-o="${k}" aria-pressed="${v.osiot[k]}">${n}</button>`).join("")}</div></div>
        ${kaikkiTestit.length ? `<div class="paneeli"><h2>Testit <span class="pieni" id="cv-lkm"></span></h2><div class="chipit">${kaikkiTestit.map((t) => `<button class="chip" data-cv-t="${t}" aria-pressed="${v.testit.includes(t)}">${esc(testinNimi(tila.testi[t]))}</button>`).join("")}</div></div>` : ""}
        ${tilastot.length ? "" : `<p class="vihje">Pelitilastoja ei löytynyt${p.pesistulokset_id ? "" : ", koska pelaajalta puuttuu pesistulokset.fi-tunnus"}. CV:hen tulevat vain testit.</p>`}
        <p class="vihje">Keskus ei lähetä CV:tä kenellekään. Pelaaja päättää, kenelle sen antaa, alaikäinen yhdessä huoltajansa kanssa.</p>
      </div>
      <div class="cv-esikatselu"><canvas id="cv" role="img" aria-label="Pelaaja-CV:n esikatselu: ${esc(nimi(p))}"></canvas></div>
    </div>`;

  const paivita = async () => {
    const oma = ++kierros; tiedosto = null;
    $$("#cv-lataa, #cv-jaa").forEach((b) => (b.disabled = true));
    if ($("#cv-lkm")) $("#cv-lkm").textContent = `${v.testit.length}/${MAX_TESTIT}`;
    const k = Object.fromEntries(Object.entries(v.kentat).map(([a, b]) => [a, (b || "").trim()]));
    const malli = kokoaCv({ p, rivit, testit: tila.testi, tilastot, v, rooli, palkinnot });
    const pv = tilastot.map((r) => r.paivitetty).filter(Boolean).sort().at(-1);
    piirraCv($("#cv"), {
      nimi: [p.etunimi || "", p.sukunimi || ""], malli, logo, syntymavuosi: p.syntymavuosi, kuva: v.osiot.kuva ? omaKuva || profiilikuva : null,
      tiedot: [p.syntymavuosi && ["Syntynyt", `${p.syntymavuosi} (${ika(p.syntymavuosi)} v)`], ["Seura", "KPL"], k.pelipaikka && ["Pelipaikka", k.pelipaikka], k.katisyys && ["Kätisyys", k.katisyys], k.pituus && ["Pituus", `${k.pituus.replace(/\s*cm$/i, "")} cm`]].filter(Boolean),
      yhteys: [k.puhelin, k.sahkoposti].filter(Boolean).join("  ·  "), pvm: fiPvm(new Date()), tilastoPvm: pv ? fiPvm(new Date(pv)) : "",
    });
    // Tiedosto valmiiksi, jotta puhelimen jako avautuu heti painalluksesta
    try {
      const b = await pdfBlob($("#cv"), `Pelaaja-CV – ${nimi(p)}`);
      if (oma !== kierros || !$("#cv-lataa")) return;
      tiedosto = new File([b], tnimi, { type: "application/pdf" });
      $$("#cv-lataa, #cv-jaa").forEach((n) => (n.disabled = false));
    } catch (e) { ilmoita("CV:n luonti epäonnistui: " + e.message, true); }
  };
  let ajastin;
  $$("[data-cv-k]").forEach((i) => (i.oninput = () => { v.kentat[i.dataset.cvK] = i.value; talleta(id, v); clearTimeout(ajastin); ajastin = setTimeout(() => $("#cv") && paivita(), 350); }));
  $$("[data-cv-o]").forEach((b) => (b.onclick = () => { const k = b.dataset.cvO; v.osiot[k] = !v.osiot[k]; b.setAttribute("aria-pressed", v.osiot[k]); talleta(id, v); paivita(); }));
  $$("[data-cv-t]").forEach((b) => (b.onclick = () => {
    const t = b.dataset.cvT, on = v.testit.includes(t);
    if (!on && v.testit.length >= MAX_TESTIT) return ilmoita(`CV:hen mahtuu ${MAX_TESTIT} testiä. Poista ensin jokin.`, true);
    v.testit = on ? v.testit.filter((x) => x !== t) : [...v.testit, t]; b.setAttribute("aria-pressed", !on); talleta(id, v); paivita();
  }));
  $("#cv-kuva").onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    const u = URL.createObjectURL(f), k = await lataaKuva(u); URL.revokeObjectURL(u);
    if (!k) return ilmoita("Kuvaa ei voitu avata.", true);
    omaKuva = k; paivita();
  };
  $("#cv-lataa").onclick = () => { if (!tiedosto) return; const u = URL.createObjectURL(tiedosto), a = document.createElement("a"); a.href = u; a.download = tnimi; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); };
  if ($("#cv-jaa")) $("#cv-jaa").onclick = () => { if (tiedosto) navigator.share({ files: [tiedosto], title: `Pelaaja-CV – ${nimi(p)}` }).catch((e) => { if (e.name !== "AbortError") ilmoita("Jako ei onnistunut. Kokeile Lataa PDF.", true); }); };
  await paivita();
}
