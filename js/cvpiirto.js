// Pelaaja-CV:n piirto (21.12.2026): A4 canvakselle (300 dpi) ja siitä yhden sivun PDF ilman lisäkirjastoja.
// Sama kuva esikatselussa, PDF:ssä ja puhelimen jaossa. Mitat millimetreinä.
const W = 2480, H = 3508, S = W / 210, PT = 0.3528;
const M = "#181818", K = "#F5A800", H1 = "#57514A", H2 = "#6B655C", VIIVA = "#E8E2D7", VAALEA = "#FAF7F1";
const BC = '"Barlow Condensed"', PO = "Poppins";
const FONTIT = [`500 20px ${BC}`, `600 20px ${BC}`, `700 20px ${BC}`, `italic 700 20px ${BC}`, `italic 800 20px ${BC}`, `400 20px ${PO}`, `600 20px ${PO}`];
export const lataaFontit = () => Promise.race([Promise.all(FONTIT.map((f) => document.fonts.load(f, "Aäö0"))), new Promise((ok) => setTimeout(ok, 4000))]).catch(() => null);
const luku = (x, d) => (x == null ? "–" : x.toFixed(d).replace(".", ","));

export function piirraCv(canvas, { nimi, tiedot, yhteys, kuva, logo, malli, pvm, tilastoPvm, syntymavuosi }) {
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d");
  const font = (f, pt) => { const m = f.match(/^(.*?) ?(BC|PO)$/); c.font = `${m[1]} ${pt * PT * S}px ${m[2] === "BC" ? BC : PO}, sans-serif`; };
  const t = (s, x, y, f, pt, vari = M, tasaus = "left") => { font(f, pt); c.fillStyle = vari; c.textAlign = tasaus; c.fillText(s, x * S, y * S); return c.measureText(s).width / S; };
  const lev = (s, f, pt) => { font(f, pt); return c.measureText(s).width / S; };
  const mahtuu = (s, f, pt, max) => { while (pt > 5 && lev(s, f, pt) > max) pt -= 0.25; return pt; };
  const laatikko = (x, y, w, h, vari, r = 0) => { c.fillStyle = vari; c.beginPath(); r ? pyorea(x, y, w, h, r) : c.rect(x * S, y * S, w * S, h * S); c.fill(); };
  function pyorea(x, y, w, h, r) { const a = [x, y, w, h, r].map((v) => v * S); c.moveTo(a[0] + a[4], a[1]); c.arcTo(a[0] + a[2], a[1], a[0] + a[2], a[1] + a[3], a[4]); c.arcTo(a[0] + a[2], a[1] + a[3], a[0], a[1] + a[3], a[4]); c.arcTo(a[0], a[1] + a[3], a[0], a[1], a[4]); c.arcTo(a[0], a[1], a[0] + a[2], a[1], a[4]); c.closePath(); }
  const viiva = (x1, x2, y, vari = VIIVA, w = 0.2) => laatikko(x1, y - w / 2, x2 - x1, w, vari);
  const rivita = (s, f, pt, max) => { const out = [""]; for (const sana of s.split(" ")) { const e = (out.at(-1) + " " + sana).trim(); if (out.at(-1) && lev(e, f, pt) > max) out.push(sana); else out[out.length - 1] = e; } return out; };
  const otsikko = (s, selite, x, y) => { const w = t(s.toUpperCase(), x, y, "italic 800 BC", 15); if (selite) t(selite, x + w + 2.2, y, "400 PO", 8.4, H2); };

  laatikko(0, 0, 210, 297, "#fff");
  // Yläosa
  laatikko(0, 0, 210, 53, M);
  c.save(); c.beginPath(); [[0, 0], [46, 0], [38.6, 53], [0, 53]].forEach(([x, y], i) => (i ? c.lineTo(x * S, y * S) : c.moveTo(x * S, y * S))); c.closePath(); c.clip();
  const g = c.createLinearGradient(0, 0, 30 * S, 53 * S); g.addColorStop(0, K); g.addColorStop(1, "#C98A00"); c.fillStyle = g; c.fillRect(0, 0, 46 * S, 53 * S);
  if (kuva) {
    const kw = kuva.naturalWidth || kuva.width, kh = kuva.naturalHeight || kuva.height, k = Math.max(42 / kw, 50 / kh), w = kw * k;
    c.imageSmoothingQuality = "high"; c.drawImage(kuva, (21.2 - w / 2) * S, 3 * S, w * S, kh * k * S);
  } else t(nimi.map((s) => s[0]).join(""), 20.5, 34, "italic 800 BC", 62, M, "center");
  c.restore();
  laatikko(0, 53, 210, 2.2, K);
  if (logo) c.drawImage(logo, 184 * S, 7 * S, 17 * S, 17 * S);
  t(nimi[0].toUpperCase(), 51, 19, "italic 800 BC", mahtuu(nimi[0].toUpperCase(), "italic 800 BC", 40, 128), "#fff");
  t(nimi[1].toUpperCase(), 51, 33.6, "italic 800 BC", mahtuu(nimi[1].toUpperCase(), "italic 800 BC", 40, 128), K);
  let x = 51;
  for (const [o, a] of tiedot) { t(o, x, 40, "400 PO", 8.2, "#CBC3B6"); const w = t(a, x, 44.8, "600 BC", 13, "#fff"); x += Math.max(w, lev(o, "400 PO", 8.2)) + 6.5; }
  if (yhteys) t(yhteys, 51, 50.2, "400 PO", mahtuu(yhteys, "400 PO", 8.6, 150), "#fff");

  // Nostot
  const L = 11, R = 199, V = R - L;
  let y = 61;
  if (malli.nostot.length) {
    malli.nostot.forEach((n, i) => {
      const nx = L + (i * V) / 4;
      laatikko(nx, y, 0.9, 14, K);
      const w = t(luku(n.arvo, n.des), nx + 4.4, y + 8, "700 BC", 27);
      t(n.yksikko, nx + 5.4 + w, y + 8, "600 BC", 12, H2);
      t(n.selite, nx + 4.4, y + 13, "400 PO", mahtuu(n.selite, "400 PO", 8.6, V / 4 - 6), H1);
    });
    y += 18; viiva(L, R, y, "#DDD6CA", 0.3); y += 8.5;
  } else y += 4;

  // Saavutukset (22.12.2026): SM-mitalit, Itä–Länsi ja muut palkinnot pesistulokset.fi:stä
  if (malli.saavutukset) {
    const { mitalit, itaLansi, muut } = malli.saavutukset;
    const VARI = { kulta: ["#E8B923", "#9A7300"], hopea: ["#C9CED6", "#6E7480"], pronssi: ["#C98B52", "#7A4C22"] };
    const ika = (k) => (syntymavuosi ? ` (${k - syntymavuosi} v)` : "");
    otsikko("Saavutukset", "pesistulokset.fi", L, y); y += 4.5;
    const rivit = [];
    for (const m of mitalit) rivit.push({ m, teksti: m.kohteet.map((k) => `${k.sarja} ${k.kausi}${ika(k.kausi)}`).join(" · ") });
    if (itaLansi.length) rivit.push({ nimi: "Itä–Länsi", teksti: itaLansi.map((k) => `${k.nimi} ${k.kausi}`).join(" · ") });
    if (muut.length) rivit.push({ nimi: "Palkinnot", teksti: muut.map((k) => `${k.nimi} ${k.kausi}`).join(" · ") });
    for (const r of rivit.slice(0, 5)) {
      const ty = y + 4.6;
      if (r.m) {
        const [v1, v2] = VARI[r.m.laji];
        c.beginPath(); c.arc((L + 2.6) * S, (y + 3.1) * S, 2.6 * S, 0, 7); c.fillStyle = v1; c.fill(); c.lineWidth = 0.35 * S; c.strokeStyle = v2; c.stroke();
        t(String(r.m.kohteet.length), L + 2.6, y + 4.3, "700 BC", 8.6, M, "center");
        t(r.m.nimi, L + 7, ty, "700 BC", 11.5);
      } else t(r.nimi, L + 7, ty, "700 BC", 11.5);
      const tx = L + 29, max = R - tx, fs = mahtuu(r.teksti, "400 PO", 8.2, max);
      t(fs >= 6.8 ? r.teksti : rivita(r.teksti, "400 PO", 7.4, max - 4)[0].replace(/ ·$/, "") + " …", tx, ty, "400 PO", fs >= 6.8 ? fs : 7.4, M);
      y += 5.9;
    }
    y += 5;
  }

  // Korkeudet: pelitaulukon rivit joustavat, jotta kaikki mahtuu yhdelle sivulle
  const tiivis = !!malli.saavutukset, ikaRivi = tiivis ? 6 : 7.2, pelirivit = malli.kaudet.reduce((a, k) => a + k.rivit.length, 0);
  const kaavioR = Math.ceil(malli.kehitys.length / 3);
  if (malli.kehitys.length) {
    otsikko("Kehitys", malli.iat[0]?.ika != null ? "paras tulos kussakin iässä" : "vuoden paras tulos", L, y); y += 3;
    const w = (V - 10) / 3, h = tiivis ? 26 : 34;
    malli.kehitys.forEach((s, i) => kaavio(s, L + (i % 3) * (w + 5), y + Math.floor(i / 3) * (h + 4), w, h));
    y += kaavioR * (h + 4) + 5.5;
  }
  function kaavio(s, kx, ky, w, h) {
    laatikko(kx, ky, w, h, VAALEA, 2);
    const nw = t(s.nimi === "30 m" ? "30 m juoksu" : s.nimi, kx + 3.6, ky + 5.2, "600 PO", 8.4);
    const ys = s.inv ? `${s.yksikko} · ylös = nopeampi` : s.yksikko;
    if (nw + lev(ys, "400 PO", 8) < w - 9) t(ys, kx + w - 3.6, ky + 5.2, "400 PO", 8, H2, "right");
    const a = s.pisteet.map((q) => q.arvo), lo = Math.min(...a), hi = Math.max(...a), vali = hi - lo || 1, n = malli.iat.length;
    const X = (i) => kx + 5.5 + (n > 1 ? (i * (w - 11)) / (n - 1) : (w - 11) / 2), Y = (v) => ky + 12 + (s.inv ? v - lo : hi - v) / vali * (h - 20);
    const P = s.pisteet.map((q) => [X(q.i) * S, Y(q.arvo) * S]), pohja = (ky + h - 6) * S;
    c.beginPath(); P.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.lineTo(P.at(-1)[0], pohja); c.lineTo(P[0][0], pohja); c.closePath(); c.fillStyle = "rgba(245,168,0,.14)"; c.fill();
    c.beginPath(); P.forEach((q, i) => (i ? c.lineTo(...q) : c.moveTo(...q))); c.strokeStyle = K; c.lineWidth = 0.6 * S; c.lineJoin = "round"; c.stroke();
    malli.iat.forEach((r, i) => t(r.ika != null ? `${r.ika} v` : String(r.vuosi), X(i), ky + h - 2.2, "500 BC", 7.4, H2, "center"));
    s.pisteet.forEach((q, i) => {
      const viim = i === P.length - 1;
      c.beginPath(); c.arc(P[i][0], P[i][1], (viim ? 1.05 : 0.8) * S, 0, 7); c.fillStyle = viim ? M : "#fff"; c.fill(); c.strokeStyle = viim ? M : K; c.lineWidth = 0.5 * S; c.stroke();
      t(luku(q.arvo, s.des), X(q.i), Y(q.arvo) - 2.3, viim ? "700 BC" : "600 BC", viim ? 11.5 : 9.4, viim ? M : H1, "center");
    });
  }

  if (malli.sarakkeet.length) {
    const ika = malli.iat.some((r) => r.ika != null), n = malli.sarakkeet.length, alku = L + 21, sw = Math.min(24, (R - alku) / n);
    otsikko(ika ? "Testit iän mukaan" : "Testit vuosittain", "korostus = oma ennätys", L, y); y += 12.5;
    const loppu = alku + n * sw;
    t(ika ? "Ikä" : "Vuosi", L + 1, y, "400 PO", 7.4, H1);
    malli.sarakkeet.forEach((s, i) => {
      const cx = alku + (i + 1) * sw - 1.6;
      t(s.yksikko, cx, y, "400 PO", 6.8, "#8A8378", "right");
      const r = rivita(s.nimi, "400 PO", 7.2, sw - 1.5).slice(0, 3);
      r.forEach((q, j) => t(q, cx, y - 3 * (r.length - j), "400 PO", mahtuu(q, "400 PO", 7.2, sw - 1), H1, "right"));
    });
    y += 1.8;
    malli.iat.forEach((r) => {
      malli.sarakkeet.forEach((s, i) => { if (r.solut[s.t]?.ennatys) laatikko(alku + i * sw, y, sw, ikaRivi, "#FDEEC8"); });
      viiva(L, loppu, y);
      const w = t(r.ika != null ? `${r.ika} v` : String(r.vuosi), L + 1, y + ikaRivi * 0.7, "700 BC", 12);
      if (r.ika != null) t(String(r.vuosi), L + 2.8 + w, y + ikaRivi * 0.7, "400 PO", 7.4, H2);
      malli.sarakkeet.forEach((s, i) => { const o = r.solut[s.t]; t(o ? luku(o.arvo, s.des) : "–", alku + (i + 1) * sw - 1.6, y + ikaRivi * 0.7, o?.ennatys ? "700 BC" : "500 BC", 12, o ? M : "#B5ADA0", "right"); });
      y += ikaRivi;
    });
    y += tiivis ? 7.5 : 9;
  }

  const kaksi = pelirivit && malli.lyojana, pelitY = y;
  if (pelirivit) {
    const k = malli.kaudet, pr = kaksi ? L + 112 : R, rh = Math.max(4.6, Math.min(7.1, (280.5 - y - 9.5) / pelirivit)), fs = Math.min(11.8, rh * 1.72), a0 = k.at(-1).kausi, b0 = k[0].kausi;
    otsikko(`Pelit ${a0 === b0 ? a0 : `${a0}–${b0}`}`, k.some((q) => q.rivit.some((r) => r.miehet)) ? "lihavoitu = miesten sarja" : "", L, y); y += 7;
    const sar = [["KL%", 0], ["YHT", 18], ["T", 28], ["K+L", 36.5], ["O", 49]];
    t("Sarja", L + 15.5, y, "400 PO", 7.4, H1); sar.forEach(([n, d]) => t(n, pr - 1.5 - d, y, "400 PO", 7.4, H1, "right"));
    y += 1.8;
    for (const q of k) {
      viiva(L, pr, y, M, 0.35);
      { const w = t(String(q.kausi), L + 0.5, y + rh * 0.72, "700 BC", fs); if (syntymavuosi) t(`${q.kausi - syntymavuosi} v`, L + 1.6 + w, y + rh * 0.72, "400 PO", 6.8, H2); }
      q.rivit.forEach((r, i) => {
        if (i) viiva(L + 14, pr, y);
        const by = y + rh * 0.72, f = r.miehet ? "600 PO" : "400 PO";
        t(r.nimi, L + 15.5, by, f, mahtuu(r.nimi, f, Math.min(8.6, fs * 0.76), pr - L - 72));
        const arvot = [r.KLY ? `${luku((100 * r.KL) / r.KLY, 1)} %${r.KLY < 10 ? "*" : ""}` : "–", r.YHT, r.T, `${r.K}+${r.L}`, r.O];
        arvot.forEach((v, j) => t(String(v), pr - 1.5 - sar[j][1], by, j < 2 ? "700 BC" : "500 BC", fs, M, "right"));
        y += rh;
      });
    }
  }
  if (malli.lyojana) {
    const { d, kausi, rooli } = malli.lyojana, lx = kaksi ? L + 120 : L, lr = kaksi ? R : L + 90;
    let ly = pelitY; const rh = Math.max(7.6, Math.min(12.2, (280.5 - pelitY - 38) / 4));
    otsikko(`Lyöjänä ${kausi}`, "", lx, ly); t("Onnistumisprosentti tilanteittain", lx, ly + 4.6, "400 PO", 8.4, H2); ly += 7.4;
    [["0-tilanne", "kentälle pääsy"], ["1-tilanne", "purku ykköseltä"], ["2-tilanne", "purku kakkoselta"], ["3-tilanne", "kotiutus"]].forEach(([a, b], i) => {
      const n = d[`KLY${i}`], o = d[`KL${i}`], pc = n ? (100 * o) / n : null;
      viiva(lx, lr, ly);
      t(a, lx, ly + rh * 0.45, "700 BC", 11.5); t(b, lx, ly + rh * 0.45 + 3.6, "400 PO", 7.2, H2);
      const px = lx + 28, pw = lr - px - 20;
      laatikko(px, ly + rh / 2 - 1.6, pw, 3.2, "#EFE9DD", 1); if (pc >= 5) laatikko(px, ly + rh / 2 - 1.6, (pw * pc) / 100, 3.2, K, 1);
      t(pc == null ? "–" : `${Math.round(pc)} %${n < 10 ? "*" : ""}`, lr, ly + rh * 0.45, "700 BC", 13, M, "right"); t(`${o}/${n} yritystä`, lr, ly + rh * 0.45 + 3.6, "400 PO", 7.2, H2, "right");
      ly += rh;
    });
    // Rooli ja yritysten jakauma: eri asia kuin onnistumisprosentti, siksi oma otsikko (21.12.2026, Jugi)
    laatikko(lx, ly + 1.5, lr - lx, 26.5, M, 2);
    { const w = t("Rooli: ", lx + 3.5, ly + 7.3, "italic 700 BC", 14, "#fff"); t(rooli.nimi, lx + 3.5 + w, ly + 7.3, "italic 700 BC", mahtuu(rooli.nimi, "italic 700 BC", 14, lr - lx - 7 - w), K); }
    t("Tilanteiden osuus kaikista yrityksistä", lx + 3.5, ly + 11.6, "400 PO", 7.4, "#CBC3B6");
    const os = [0, 1, 2, 3].map((n) => d[`KLY${n}`] / d.KLY), suurin = Math.max(...os), ow = (lr - lx - 7) / 4;
    os.forEach((o, n) => { t(`${Math.round(100 * o)} %`, lx + 3.5 + n * ow, ly + 17.4, "700 BC", 13, o === suurin ? K : "#fff"); t(`${n}-tilanne`, lx + 3.5 + n * ow, ly + 20.6, "400 PO", 6.8, "#CBC3B6"); });
    t(`Yhteensä onnistui ${luku((100 * d.KL) / d.KLY, 1)} % yrityksistä (${d.KL}/${d.KLY})`, lx + 3.5, ly + 25.4, "400 PO", 7.4, "#fff");
  }

  // Alaosa
  const peli = pelirivit || malli.lyojana;
  if (peli) t("O ottelut · K+L kunnarit ja lyödyt · T tuodut · YHT yhteensä · KL% onnistuneet kärkilyönnit yrityksistä · * alle 10 yritystä", L, 285.4, "400 PO", 6.8, H2);
  if (malli.lyojana) t("Tilanteen numero = pesä, jolta kärkietenijä lähtee. 0-tilanteessa lyöjä pyrkii itse kentälle, 3-tilanteessa etenijä lyödään kotiin.", L, 288.4, "400 PO", 6.8, H2);
  t(`Testit: KPL Keskus.${peli ? ` Pelitilastot: pesistulokset.fi${tilastoPvm ? `, päivitetty ${tilastoPvm}` : ""}.` : ""}`, L, 291.4, "400 PO", 6.8, H2);
  t(`KPL Keskus · ${pvm}`, R, 291.4, "400 PO", 6.8, H2, "right");
}

/** Yhden sivun A4-PDF, jossa canvas on JPEG-kuvana. */
export async function pdfBlob(canvas, otsikko) {
  const jpg = await new Promise((ok, ei) => canvas.toBlob((b) => (b ? ok(b) : ei(new Error("Kuvan luonti epäonnistui"))), "image/jpeg", 0.93));
  return koostaPdf(new Uint8Array(await jpg.arrayBuffer()), canvas.width, canvas.height, otsikko);
}
export function koostaPdf(jpg, w, h, otsikko) {
  const enc = new TextEncoder(), osat = [], alut = []; let pit = 0;
  const lisaa = (x) => { const b = typeof x === "string" ? enc.encode(x) : x; osat.push(b); pit += b.length; };
  const obj = (n, ...sis) => { alut[n] = pit; lisaa(`${n} 0 obj\n`); sis.forEach(lisaa); lisaa("\nendobj\n"); };
  const hex = "FEFF" + [...otsikko].map((m) => m.charCodeAt(0).toString(16).padStart(4, "0")).join("");
  const sisalto = "q 595.28 0 0 841.89 0 0 cm /K Do Q";
  lisaa("%PDF-1.4\n");
  obj(1, "<</Type/Catalog/Pages 2 0 R/Lang(fi)/ViewerPreferences<</DisplayDocTitle true>>>>");
  obj(2, "<</Type/Pages/Kids[3 0 R]/Count 1>>");
  obj(3, "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</K 4 0 R>>>>/Contents 5 0 R>>");
  obj(4, `<</Type/XObject/Subtype/Image/Width ${w}/Height ${h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, "\nendstream");
  obj(5, `<</Length ${sisalto.length}>>\nstream\n${sisalto}\nendstream`);
  obj(6, `<</Title<${hex}>/Creator(KPL Keskus)>>`);
  const x = pit;
  lisaa(`xref\n0 7\n0000000000 65535 f \n${alut.slice(1).map((a) => String(a).padStart(10, "0") + " 00000 n \n").join("")}trailer\n<</Size 7/Root 1 0 R/Info 6 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(osat, { type: "application/pdf" });
}
