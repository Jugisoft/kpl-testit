"""Sisäpelin lyönnit -sivun data (data/sisapeli/lyonnit_<kausi>/) YDIN 2027 -ajon joukkuetiedostoista.

Käyttö: python3 tyokalut/sisapeli_data.py <YDIN-hakemisto>/data/out/lyonnit_<kausi> [--kausi 2026]
  - kopioi joukkueet/KPL.json sellaisenaan
  - laskee sarja.json kaikkien joukkueiden omista lyönneistä (jokainen lyönti kerran) Keskuksen laatikoilla.
HUOM (15.12.2026, Jugi): tulostiedostoja EI viedä tähän julkiseen repoon (data/ on .gitignoressa). Ne tallennetaan Keskuksen
tauluun analyysit avaimilla sisapeli_<kausi>_kpl ja sisapeli_<kausi>_sarja (edge function keskus-vienti, {analyysi: {avain, data}}).
Laatikot pidettävä samoina kuin js/sisapeliydin.js laatikko() (testi tests/sisapeli.test.mjs).
4.12.2026 (Jugi): lyhyissä (alle 20 m) reunalaatikko = rajan tuntuma kentän puolikkaasta
kyseisellä syvyydellä (etukentän rajat kotipesältä viistosti: puolileveys 2 + 19·y/32 m): ulompi 40 % (REUNA 0,6),
syvyys korjattu −4 m (pesistulokset.fi:n kuvan etukenttä, ks. js/sisapeliydin.js).
"""
REUNA, REUNA_ALA, Y_KORJAUS = 0.6, 0.25, 4   # keskikiila kapenee alas (0,25 kotipesällä → 0,6 20 m:ssä)
import json, os, sys, argparse

def puolileveys(y):
    return min(21.0, 2 + 19 * max(y, 0) / 32)

def keski_raja(y):
    return (REUNA_ALA + (REUNA - REUNA_ALA) * min(max(y, 0), 20) / 20) * puolileveys(y)

def laatikko(x, y):
    r = 0 if y > 50 else 1 if y >= 20 else 2
    raja = keski_raja(y - Y_KORJAUS) if r == 2 else 7
    s = 0 if x < -raja else 2 if x > raja else 1
    return r * 3 + s

def main():
    ap = argparse.ArgumentParser(); ap.add_argument("lahde"); ap.add_argument("--kausi", type=int); a = ap.parse_args()
    kausi = a.kausi or int(os.path.basename(a.lahde.rstrip("/")).split("_")[-1])
    jk = os.path.join(a.lahde, "joukkueet")
    TUL = TIL = None
    s = None
    for f in sorted(os.listdir(jk)):
        d = json.load(open(os.path.join(jk, f), encoding="utf-8"))
        TUL, TIL = d["tulokset"], d["tilanteet"]
        if s is None:
            s = {v: [[[[[0] * len(TUL) for _ in range(9)] for _ in range(4)] for _ in range(3)] for _ in range(len(TIL))] for v in ("r", "k")}
        for _, x, y, t, palot, lyonti, tul, vaihe, *_ in d["omat"]:
            b = laatikko(x, y)
            for v in ("r", "k") if vaihe == 0 else ("k",):
                for ly in {0, lyonti if lyonti in (1, 2, 3) else 0}:
                    s[v][t][min(palot, 2)][ly][b][tul] += 1
    kohde = os.path.join(os.path.dirname(__file__), "..", "data", "sisapeli", f"lyonnit_{kausi}")
    os.makedirs(os.path.join(kohde, "joukkueet"), exist_ok=True)
    with open(os.path.join(jk, "KPL.json"), encoding="utf-8") as fi, open(os.path.join(kohde, "joukkueet", "KPL.json"), "w", encoding="utf-8") as fo:
        fo.write(fi.read())
    s = {"kausi": kausi, "tilanteet": TIL, "tulokset": TUL,
         "selite": "vaihe (r runko, k kaikki) → tilanne → palot 0–2 → lyönti (0 = kaikki, 1–3) → laatikko 0–8 (rivi pitkä/keski/lyhyt × sarake 3-raja/keski/2-raja; lyhyissä reuna = rajan tuntuma) → määrät tuloksittain", **s}
    json.dump(s, open(os.path.join(kohde, "sarja.json"), "w", encoding="utf-8"), separators=(",", ":"))
    print(f"Sisäpeli {kausi}: KPL.json ja sarja.json → {os.path.normpath(kohde)}")

if __name__ == "__main__":
    main()
