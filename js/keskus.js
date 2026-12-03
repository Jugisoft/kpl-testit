// KPL Keskus: huomiot, kommentit, koosteet, siirtomarkkinat ja AI-kutsu.
import { sb, tila } from "./db.js";
import { esc } from "./util.js";

export const LUOKAT = {
  idea: "Ideat",
  oma_peli: "Oma peli",
  merkkipeli: "Merkkipeli",
  pelaaja: "Pelaajat",
  muu: "Muut",
  vastustaja: "Vastustaja",
  valmennus: "Valmennus",
};
export const JOUKKUEET = ["KPL", "IPV", "JoMa", "KeKi", "KiPa", "Manse", "PattU", "PuMu", "SoJy", "Tahko", "Ura", "ViVe"];
// Osiot muistiossa: aiheet ja vastustajat. Avain: aihe (idea, oma_peli...) tai joukkueen lyhenne.
export const AIHEOSIOT = ["idea", "oma_peli", "merkkipeli", "pelaaja", "muu"];
export const VASTUSTAJAT = JOUKKUEET.filter((j) => j !== "KPL");
export const osioNimi = (o) => (o === "kaikki" ? "Kaikki" : o === "vastustajat" ? "Vastustajat" : LUOKAT[o] || o);
export const osioKentat = (o) => (JOUKKUEET.includes(o) ? { luokka: "vastustaja", vastustaja: o } : { luokka: o, vastustaja: null });
export const huomionOsio = (h) => (h.luokka === "vastustaja" && h.vastustaja ? h.vastustaja : h.luokka);
export const koosteAvain = (o) => (JOUKKUEET.includes(o) ? `vastustaja:${o}` : o);

const valmentajat = new Map();
export async function lataaNimet() {
  if (valmentajat.size) return;
  const { data } = await sb.rpc("valmentajien_nimet");
  (data || []).forEach((v) => valmentajat.set(v.email, v.nimi));
}
export const kirjoittajanNimi = (email, ai = false) => (ai ? "Jarvis" : valmentajat.get(email) || (email || "?").split("@")[0]);
export const omaEmail = () => (tila.istunto?.user?.email || "").toLowerCase();

// 3.12.2026: Supabase palauttaa enintään 1000 riviä kerralla → haetaan sivuittain, ettei vanhimpia huomioita jää pois
export async function haeHuomiot() {
  const out = [];
  for (let alku = 0; ; alku += 1000) {
    const { data, error } = await sb.from("huomiot").select("*").order("luotu", { ascending: false }).order("id").range(alku, alku + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}
export async function haeHuomio(id) {
  const [h, k] = await Promise.all([
    sb.from("huomiot").select("*").eq("id", id).maybeSingle(),
    sb.from("huomio_kommentit").select("*").eq("huomio_id", id).order("luotu"),
  ]);
  if (h.error) throw h.error;
  return { huomio: h.data, kommentit: k.data || [] };
}
export async function kommenttimaarat() {
  const { data } = await sb.from("huomio_kommentit").select("huomio_id,ai");
  const m = new Map();
  (data || []).forEach((r) => { const o = m.get(r.huomio_id) || { n: 0, ai: 0 }; o.n++; if (r.ai) o.ai++; m.set(r.huomio_id, o); });
  return m;
}

// Tallentaa muistiinpanon osioon. Ensimmäinen rivi = otsikko, loput = teksti.
export async function tallennaMuistiinpano(teksti, osio, lisa = {}) {
  const rivit = (teksti.trim() || lisa.otsikko || "").split("\n");
  let otsikko = rivit[0].replace(/^#+\s*/, "").trim();
  let runko = rivit.slice(1).join("\n").trim();
  if (otsikko.length > 160) { runko = (otsikko + "\n" + runko).trim(); otsikko = otsikko.slice(0, 120).replace(/\s+\S*$/, "") + "…"; }
  const { otsikko: _o, ...muut } = lisa;
  const { data, error } = await sb.from("huomiot").insert({ otsikko, teksti: runko, ...osioKentat(osio), ...muut }).select().single();
  if (error) throw error;
  return data;
}
export const muistiinpanonTeksti = (h) => (h.teksti ? `${h.otsikko}\n${h.teksti}` : h.otsikko);
export async function paivitaMuistiinpano(id, teksti, osio) {
  const rivit = teksti.trim().split("\n");
  const muutos = { otsikko: rivit[0].replace(/^#+\s*/, "").trim().slice(0, 160), teksti: rivit.slice(1).join("\n").trim() };
  if (osio) Object.assign(muutos, osioKentat(osio));
  const { data, error } = await sb.from("huomiot").update(muutos).eq("id", id).select().single();
  if (error) throw error;
  return data;
}

export async function haeKoosteet() {
  const { data, error } = await sb.from("koosteet").select("*").order("paivitetty", { ascending: false });
  if (error) throw error;
  return data;
}

let smValimuisti = null;
// 27.11.2026 (Jugi): pelaajien sopimustieto (kaikki Superpesis-joukkueet) siirtomarkkinoiden kokoonpanoista
const normNimi = (n) => String(n || "").toLowerCase().replace(/\s+/g, " ").trim();
// Muodot: "Nimi 2028", "Nimi 2028 (optio 2030)", "Nimi 2027+2028" (kaksi kautta → 2028), "Nimi 2027+1" (+1 optiovuosi)
export function sopimusHakemisto(sm) {
  const h = new Map();
  for (const [joukkue, k] of Object.entries(sm?.kokoonpanot || {})) {
    const osat = (t) => (t || "").split(";").map((x) => x.trim().replace(/^\*/, "")).filter(Boolean);
    for (const r of osat(k.sopimus)) {
      const m = r.match(/^(.*?)\s+((?:19|20)\d\d)(?:\+((?:19|20)\d\d|\d))?(?:\s*\((.*)\))?\s*$/);
      if (!m) continue;
      const pitka = m[3] && m[3].length === 4, plus = m[3] && !pitka ? `+${m[3]} v optio` : "";
      h.set(normNimi(m[1]), { joukkue, asti: pitka ? m[3] : m[2], lisa: [plus, m[4]].filter(Boolean).join(", ") });
    }
    for (const r of osat(k.optio)) { const n = r.replace(/\s*\(.*\)\s*$/, ""); if (!h.has(normNimi(n))) h.set(normNimi(n), { joukkue, optio: true, lisa: (r.match(/\((.*)\)/) || [])[1] || "" }); }
    for (const r of osat(k.ilman)) { const n = r.replace(/\s*\(.*\)\s*$/, ""); if (!h.has(normNimi(n))) h.set(normNimi(n), { joukkue, ilman: true, lisa: (r.match(/\((.*)\)/) || [])[1] || "" }); }
  }
  return h;
}
export async function haeSopimus(nimi) {
  const sm = await haeSiirtomarkkinat().catch(() => null);
  return sm ? sopimusHakemisto(sm).get(normNimi(nimi)) || null : null;
}
export function sopimusTeksti(s) {
  if (!s) return "";
  if (s.ilman) return `Ei sopimusta kaudelle 2027${s.lisa ? ` · ${s.lisa}` : ""}`;
  if (s.optio) return `Optiosopimus${s.lisa ? ` · ${s.lisa}` : ""}`;
  return `Sopimus ${s.asti} asti${s.lisa ? ` · ${s.lisa}` : ""}`;
}

export async function haeSiirtomarkkinat(pakota = false) {
  if (smValimuisti && !pakota) return smValimuisti;
  const { data, error } = await sb.from("siirtomarkkinat").select("data,paivitetty").eq("id", "nykyinen").maybeSingle();
  if (error) throw error;
  smValimuisti = data ? { ...data.data, paivitetty: data.paivitetty } : null;
  return smValimuisti;
}

// --- muotoilu

export function aikaSitten(s) {
  const d = new Date(s), nyt = Date.now(), min = Math.round((nyt - d) / 60000);
  if (min < 1) return "juuri nyt";
  if (min < 60) return `${min} min sitten`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} t sitten`;
  const pv = Math.round(h / 24);
  if (pv < 7) return pv === 1 ? "eilen" : `${pv} pv sitten`;
  return d.toLocaleDateString("fi-FI", { day: "numeric", month: "numeric", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
}

// Pieni ja turvallinen markdown: ensin escape, sitten **lihavointi**, *kursiivi*, `koodi`, [linkki](https), otsikot ja listat.
export function md(teksti) {
  const inline = (s) => esc(s)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>")
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, t, u) => `<a href="${u.replace(/"/g, "%22")}" target="_blank" rel="noopener">${t}</a>`);
  const out = [];
  let lista = null;
  const sulje = () => { if (lista) { out.push(`</${lista}>`); lista = null; } };
  for (const rivi of String(teksti || "").split("\n")) {
    const l = rivi.trimEnd();
    let m;
    if ((m = l.match(/^\s*[-*]\s+(.*)/))) { if (lista !== "ul") { sulje(); out.push("<ul>"); lista = "ul"; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = l.match(/^\s*\d+[.)]\s+(.*)/))) { if (lista !== "ol") { sulje(); out.push("<ol>"); lista = "ol"; } out.push(`<li>${inline(m[1])}</li>`); }
    else if ((m = l.match(/^(#{1,4})\s+(.*)/))) { sulje(); out.push(`<h4>${inline(m[2])}</h4>`); }
    else if (!l.trim()) { sulje(); }
    else { sulje(); out.push(`<p>${inline(l)}</p>`); }
  }
  sulje();
  return out.join("");
}

export const luokkaMerkki = (h) =>
  `<a class="luokka l-${esc(h.luokka)}" href="#/muistio/${esc(huomionOsio(h))}">${esc(h.luokka === "vastustaja" ? h.vastustaja || "Vastustaja" : LUOKAT[h.luokka] || h.luokka)}</a>`;

let pelaajaValimuisti = null;
export async function haePelaajat(pakota = false) {
  if (pelaajaValimuisti && !pakota) return pelaajaValimuisti;
  const { data, error } = await sb.from("vastustajapelaajat").select("*").order("nimi");
  if (error) throw error;
  pelaajaValimuisti = new Map(data.map((p) => [p.id, p]));
  return pelaajaValimuisti;
}
export const sukunimiJarjestys = (a, b) => (a.nimi.split(" ").at(-1) + a.nimi).localeCompare(b.nimi.split(" ").at(-1) + b.nimi, "fi");
export const pvmFi = (s) => (s ? new Date(s + "T12:00:00").toLocaleDateString("fi-FI") : "");
