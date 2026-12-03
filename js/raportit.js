// Valmentajien huoneen raportit (3.12.2026, Jugi): viikkokooste, IN/OUT ja MSU:n prioriteettilista tallentuvat
// tauluun valmennus_raportit (RLS: on_valmennusalue). Luettu-tila käyttäjäkohtaisesti taulussa raportti_luettu.
// Ilmoitus uudesta raportista on vain Keskuksen sisäinen lukematon-merkki (ei sähköpostia).
import { sb, tila } from "./db.js";
import { lukemattomat } from "./huoneydin.js";
export { lukemattomat };

export const TYYPIT = { prioriteetit: "Prioriteettilista", viikkokooste: "Viikkokooste", inout: "IN/OUT" };
export const tyyppiNimi = (t) => TYYPIT[t] || "Raportti";
export async function haeRaportit() {
  const [r, l] = await Promise.all([
    sb.from("valmennus_raportit").select("id,alue,tyyppi,viikko,otsikko,luotu,muokattu").order("viikko", { ascending: false }).order("luotu", { ascending: false }).limit(200),
    sb.from("raportti_luettu").select("raportti_id"),
  ]);
  if (r.error) throw r.error;
  return { raportit: r.data || [], luetut: (l.data || []).map((x) => x.raportti_id) };
}

export async function haeRaportti(id) {
  const { data, error } = await sb.from("valmennus_raportit").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  return data;
}

export async function merkitseLuetuksi(id) {
  if (tila.katselu) return;   // Katso käyttäjänä -tilassa ei muuteta toisen luettu-tilaa
  await sb.from("raportti_luettu").upsert({ raportti_id: id }, { onConflict: "raportti_id,email", ignoreDuplicates: true });
  valimuisti = null;
}

// Lukematon-merkki valikkoon ("Valmentajien huone" / "Huone"). Lasketaan enintään minuutin välein.
let valimuisti = null;
export async function lukemattomiaMaara() {
  if (!tila.ohjaaja) return 0;
  if (valimuisti && Date.now() - valimuisti.t < 60e3) return valimuisti.n;
  try {
    const { raportit, luetut } = await haeRaportit();
    valimuisti = { t: Date.now(), n: lukemattomat(raportit, luetut).length };
  } catch { valimuisti = { t: Date.now(), n: 0 }; }
  return valimuisti.n;
}
export const tyhjennaValimuisti = () => (valimuisti = null);

export async function paivitaMerkki() {
  const n = await lukemattomiaMaara();
  document.querySelectorAll('a[href="#/huone"]').forEach((a) => {
    a.querySelector(".nav-merkki")?.remove();
    if (!n || a.closest(".vh-murupolku, .nav-ali, .vh-valilehdet")) return;
    const b = document.createElement("b");
    b.className = "vh-luku nav-merkki";
    b.textContent = n;
    b.title = `${n} uutta raporttia`;
    b.setAttribute("aria-label", `${n} uutta raporttia`);
    a.append(b);
  });
}
