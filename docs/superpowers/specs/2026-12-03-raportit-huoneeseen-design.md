# Raportit Valmentajien huoneeseen + MSU:n prioriteettilista (3.12.2026)

Tausta: valmennuksen palaveri 2.12.2026. Toive viikoittaisesta prioriteettilistasta (pelien tärkeimmät
huomiot, poikkeukset, seurattavat mittarit) ja siitä, että nykyiset sähköpostiraportit siirtyvät huoneeseen.

## Päätökset (Jugi 3.12.2026)

- Prioriteettilista tehdään **MSU:lle**. Saajat: **Juuso Ilander, Saku Kapanen, Anssi Lammila** (tärkeimmät).
- Lähteet: **pesistulokset.fi**, **Keskuksen ottelumuistiot**, **seurojen verkkosivujen otteluraportit**.
- Mittarit asettaa **valmennus Keskuksessa**.
- Lista valmistuu **maanantaiaamuisin**.
- Lista on **mahdollisimman muokattava**.
- Ilmoitus: **vain Keskuksen sisäinen merkki**, ei sähköpostia.
- Huoneeseen siirtyvät myös **sunnuntain viikkokooste (PSU)** ja **maanantain IN/OUT-raportti (PSU)**;
  niiden sähköpostit lopetetaan, kun huoneversio toimii.

## Rakenne

### Uusi välilehti "Raportit" huoneessa

- Lista raporteista uusin ensin, suodatettuna alueen mukaan (MSU / PSU) kuten muu huone.
- Raporttityypit: `prioriteetit` (MSU), `viikkokooste` (PSU), `inout` (PSU).
- Lukematon-merkki: välilehden nimessä ja Keskuksen etusivulla/valikossa piste + määrä.
  Luettu-tila tallennetaan käyttäjäkohtaisesti (taulu `raportti_luettu`).

### Tietokanta

- `valmennus_raportit` (id, alue `sp`/`psu`, tyyppi, viikko (maanantai), otsikko, sisalto jsonb, html,
  luotu, muokattu, muokkaaja). RLS: on_valmennusalue(alue), kuten huoneen muistiot.
- `raportti_luettu` (raportti_id, email, luettu).
- `valmennus_mittarit` (id, alue, nimi, tunnusluku tai "oma", tavoite, suunta parempi=suurempi/pienempi,
  jarjestys, aktiivinen, luoja).

### Prioriteettilistan muokattavuus

Lista koostuu kohdista (sisalto.kohdat[]): { osio: poikkeus / huomio / mittari / oma, otsikko, teksti,
lähde, ottelu, prioriteetti }.
Valmentaja voi: muokata tekstiä, vaihtaa järjestystä (ylös/alas), merkitä kohdan käsitellyksi,
poistaa kohdan, lisätä oman kohdan ja kommentoida kohtaa. Muutokset näkyvät kaikille alueen valmentajille.

### Mittarit

- Huoneessa "Mittarit"-osio: valmis valikoima pesistulokset.fi:n datasta laskettavia tunnuslukuja
  (esim. KL%, KL%0 = nollatilanteen kärkilyönnit, palot, juoksut vastaan/ottelu, kotiutus-%) + oma mittari,
  jonka arvo kirjataan käsin.
- Listassa: viikon arvo, suunta 4 viikon ajalta, värikoodi (tavoitteessa / lähellä / jäljessä).
- Talvisuper ja Superpesis erillään: vertailutaso lasketaan saman sarjan peleistä.

### Tuotanto

- Ajastettu Jarvis-tehtävä maanantaisin noin klo 7: hakee viikon KPL:n pelit (pesistulokset.fi),
  seurojen otteluraportit ja ottelumuistiot, laskee mittarit, kirjoittaa rivin `valmennus_raportit`.
  Hiljaisella viikolla (ei pelejä) lista on lyhyt: mittarit + muistutus.
- Viikkokooste: edge function `viikkokooste` kirjoittaa jo taulun `viikkokoosteet`; lisätään rivi myös
  `valmennus_raportit` (tai huone lukee viikkokoosteet suoraan). Sähköpostin lähettävä tehtävä pois.
- IN/OUT: maanantain ajastettu tehtävä tallentaa raportin huoneeseen sähköpostin sijaan
  (tehtävä on sidottu Jugin koneeseen → kehotteen muutos vaatii Jugin hyväksynnän koneelta).

## Vaiheet

1. Tietokanta + Raportit-välilehti + lukematon-merkki.
2. Viikkokooste ja IN/OUT huoneeseen (sähköpostit pois vasta, kun huoneversio on näkynyt yhden viikon).
3. Mittarit-osio.
4. Prioriteettilista: muokattava näkymä + maanantain ajastettu kokoaminen.

## Tarkennus 3.12.2026 (Jugi): prioriteettilistan tavoite

Lista vastaa kahteen kysymykseen:

1. **Kuluneen viikon tärkeimmät nostot**: omien pelien muutama tärkein asia, poikkeukset omasta tasosta
   ja valmennuksen mittarien tila tavoitteisiin nähden.
2. **Huomiot seuraavaa vastustajaa varten**: seuraava vastustaja otteluohjelmasta; sen viimeisimmät pelit,
   vahvuudet ja heikkoudet tunnusluvuista, poikkeamat ja kokoonpanomuutokset (otteluraportit,
   siirtomarkkinat) sekä Keskukseen kirjatut vastustajahavainnot (Muistion joukkueosio, vastustajakortti).

Valmennuksen toiveet listaan kerätään huoneen muistion "Uutta huoneessa" kommenteista (tehtävät Juuso,
Saku, Anssi, määräpäivä 10.12.2026).
