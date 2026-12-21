# Pelaaja-CV

- **Miksi:** pelaajia pyydetään muihin seuroihin; he tarvitsevat tyylikkään koosteen testeistä iän mukaan ja viime kausien peleistä.
- **Kuka:** pelaaja itse ja valmennus (`saaCv`). Keskus ei lähetä CV:tä, ei julkisia linkkejä.
- **Mitä:** yksi A4-sivu: nostot, kehityskäyrät, testit iän mukaan, 3 viime kauden pelit sarjoittain, lyöjänä. Osiot ja enintään 9 testiä valittavissa.
- **Tiedot:** täydennykset vain laitteen localStoragessa, oma kuva ei tallennu. Harrastesarjat pois, Talvisuper omana rivinään mutta ei kauden lyöntiluvuissa.
- **Vaihtoehdot:** tulostusikkuna (hylätty: kömpelö puhelimella), PDF-kirjasto (hylätty: raskas), canvas → PDF (valittu: sama ulkoasu kaikkialla; teksti ei ole kopioitavissa).
- **Kuva:** pesistulokset.fi estää piirtämisen (CORS) → Edge Function `pelaajakuva` välittää vain pelaajakuvat.
