// Ohje (16.10.2026): sivu kerrallaan mitä Keskuksessa on, mitä luvut ja laskurit tarkoittavat, sekä lyhenteet.
// Päivitä tätä, kun sivuja tai laskentaa muutetaan.
import { $, $$, esc } from "../util.js";
import { tila } from "../db.js";

const SIVUT = [
  { id: "keskus", nimi: "Keskus", linkki: "#/",
    mita: "Etusivu. Pikakirjaus \"Mitä huomasit?\", viimeisimmät muistiinpanot, siirtomarkkinoiden tärkeimmät uutiset ja pikalinkit pääosioihin.",
    kohdat: [
      ["Pikakirjaus", "Kirjoita havainto ja valitse osio (esim. Ideat, Oma peli tai vastustaja). Ensimmäinen rivi on otsikko. Ctrl + Enter tallentaa."],
      ["Pikalinkkien luvut", "Muistiinpanojen, Pelikirjan kuvioiden, vastustajien pelaajien, siirtojen ja edustuksen testikertojen määrät."],
      ["Tervehdyksen luku", "Valmennuksen omat kirjaukset viimeiseltä 7 päivältä. Jarvisin pelaajaprofiilit mainitaan erikseen."],
      ["Talvisuper-kortti", "KPL:n Talvisuper-ottelut (päivä, vastustaja, halli, kellonaika tai tulos) ja oman alkulohkon taulukko. Näkyy myös miesten pelaajien Oma Keskuksessa. Talvisuper on halliturnaus, joten sen tuloksia ei lasketa Superpesiksen tilastoihin, vertailuihin eikä kuormaan. Data pesistulokset.fi:stä, päivittyy iltaisin. Koko ohjelma ja lohkotaulukot Talvisuper-sivulla."],
    ] },
  { id: "talvisuper", nimi: "Talvisuper", linkki: "#/talvisuper",
    mita: "Miesten Talvisuper omana sivunaan (valikossa Keskuksen alla, 25.11.2026). Talvisuper on oma sarjansa: tilastoidaan samalla tavalla kuin Superpesis ja analysoidaan samoilla mittareilla, mutta lukuja ei lasketa yhteen Superpesiksen kauden kanssa.",
    kohdat: [
      ["Otteluohjelma", "Kaikki ottelut päivittäin. Valinnat Kaikki / Lohko A / Lohko B ja Vain KPL. KPL:n ottelut korostettu. Pelatussa ottelussa tulos ja jaksot (SV = supervuoropari, KK = kotiutuskilpailu). Rivi avaa ottelun pesistulokset.fi:ssä."],
      ["KPL:n ottelut", "Seuraava ottelu korostettuna, koti/vieras, halli ja kellonaika tai tulos."],
      ["Lohkotaulukot", "O, V, H, jaksot (voitetut–hävityt) ja juoksuero. Järjestys voitot, jaksoero, juoksuero (alustava) – virallinen järjestys pesistulokset.fi:ssä."],
      ["Tilastot", "Pelaaja- ja joukkuetilastot ja lyöntikartat lisätään samoilla mittareilla kuin Superpesiksessä, kun ottelut alkavat."],
      ["Data", "pesistulokset.fi, päivittyy iltaisin."],
    ] },
  { id: "muistio", nimi: "Oma peli", linkki: "#/muistio/KPL/yleiskuva",
    mita: "KPL:n oma sivu (sivupalkissa Oma peli, 17.10.2026). Yleiskuvassa myös Laittomat lyönnit: joukkueen laittomat määränä ja osuutena lyönneistä, sija sarjassa (vähiten laittomia ensin) ja pelaajittain; runkosarja tai kaikki ottelut, data pesistulokset.fi:n ottelutapahtumista. Merkattuja laittomia ei pöytäkirjoista erota. Joukkue ja pelaajat: Sisäpeli-välilehdellä Kuka hoitaa mitäkin tilannetta ja pelaajan valinnalla hänen ottelulyöntinsä kentällä, kuten vastustajilla. Lisäksi Pelaajat ja Ottelumuistiot. Muistiinpanot ovat yhdellä sivulla, ja luokka valitaan napeista: Oma peli, Merkkipeli, Ideat, Pelaajat, Muut, Joukkue ja Valmennus (vain valmennus). Vastustajien muistiinpanot ovat kunkin vastustajan sivulla.",
    kohdat: [
      ["Yleiskuva", "Joukkuesivun ensimmäinen välilehti (18.10.2026), sama kuin YDIN 2027:n joukkuesivu: sijoitus ja pisteet 2026, kehitys 2023–2026, pelaajat 2026 (klikkaa pelaajasivulle), pesäväleittäin sisä- ja ulkopeli, joukkue vs. sarja, kokoonpano 2027 ja siirrot. Tilastot päivittyvät YDINistä iltaisin."],
      ["Valmennus-osio", "Valmentajien reflektio omasta joukkueesta. Näkyy vain valmentajille ja ylläpitäjälle, ei pelaajille."],
      ["Jarvisin kooste", "Jarvis kokoaa osion muistiinpanot pyynnöstä: Mitä tiedetään · Hypoteesit (varmuus heikko / kohtalainen / vahva) · Avoimet kysymykset."],
      ["Ottelumuistio", "Päivätty muistio ottelusta. Siihen voi liittää Word-, Excel-, kuva- tai PDF-tiedoston (enintään 25 Mt)."],
      ["Kommentit", "Kortin alle. Jarvisin kommentit näkyvät nimellä Jarvis."],
      ["Yksityinen muistiinpano (🔒 Vain minulle)", "Valitse kirjoittaessa 🔒 Vain minulle, niin muistiinpano näkyy vain sinulle: ei muille pelaajille, valmennukselle eikä ylläpitäjälle. Sopii omiin havaintoihin ja muistutuksiin (esim. pelasin tilanteen näin, tämä pelataan jatkossa näin). Myös liitteet ja kommentit ovat yksityisiä, eikä Jarvis ota niitä koosteisiin. Muokkaa-tilassa valinnan voi poistaa, jolloin muistiinpano näkyy taas osion muille lukijoille. Valintaa voi muuttaa vain kirjoittaja. ⓘ-painike avaa saman selityksen kirjoituskentän vieressä."],
      ["Merkitse tehdyksi", "Kun muistiinpanon asia on hoidettu, paina kortin alalaidasta ✓ Merkitse tehdyksi. Kortti siirtyy listan loppuun avattavaan Tehdyt-osioon, ja siinä näkyy, kuka kuittasi ja milloin. Palauta avoimeksi tuo sen takaisin. Kuka tahansa valmentaja voi kuitata."],
    ] },
  { id: "vastustajat", nimi: "Vastustajat", linkki: "#/muistio/vastustajat",
    mita: "Muistio → Vastustajat → joukkue. Välilehdet Yleiskuva (joukkueen tilastot, kehitys, pelaajat, kokoonpano ja siirrot), Sisäpeli, Ulkopeli, Muistiinpanot ja Ottelumuistiot. Pelaajan sivulla lyönnit, ulkopelin liikkeet ja Jarvisin pelaajaprofiili.",
    kohdat: [
      ["Suunniteltu rooli", "Missä tilanteessa vastustaja todennäköisesti käyttää pelaajaa, esim. 0-tilanne (kentälle pääsy), 1-tilanne (1-tilanteen purku), jokeri."],
      ["Kuka hoitaa mitäkin tilannetta", "Joukkueen Sisäpeli-välilehti, Koko joukkue. Kokoonpano 2027:n pelaajat ja heidän kärkilyöntiyrityksensä runkosarjassa 2026 tilanteittain (0-tilanne = kentälle pääsy, 1- ja 2-tilanteen purku, takatilanne = kotiutus). Iso luku = pelaajan osuus kokoonpanon yrityksistä tilanteessa, alla yritykset ja onnistumis-% (vihreä yli sarjan, punainen alle, harmaa alle 10 yritystä). Pelaajan valinta näyttää hänen ottelulyöntinsä kentällä."],
      ["Ottelulyönnit", "Pelaajan kaikki Superpesis-lyönnit pesistulokset.fi:n ottelutapahtumista (kausi 2026 ja kaudesta 2027 alkaen jokainen ottelu päivittyy samana iltana klo 21.30 ajossa). Kausi valittavissa, myös kaikki kaudet yhdessä. Väri = lopputulos: juoksu/kunnari (vihreä), kärkilyönti eli kärkilyönti (keltainen), palo (punainen), koppi (sininen, sisältää haavat), laiton (harmaa, rajojen ulkopuolella), ei edennyt ja muu (tummat). Suodattimet: tilanne (kansiot 0, 1, 2, Takatilanne tai tarkka pesätilanne), palot, monesko lyönti, runkosarja/pudotuspelit. Tulosta napauttamalla sen voi piilottaa. Pisteet ovat pöytäkirjanpitäjän merkitsemiä, likimääräisiä."],
      ["Lyöntikartta", "Jokainen kirjattu lyönti pisteenä kentällä. x = sivusuunta (3-raja − / 2-raja +), y = syvyys kotirajasta metreinä."],
      ["Lyönnin kirjaus", "Tilanne, palot, monesko lyönti, lyöntityyppi ja lopputulos (onnistui / ei / palo / haava) sekä napautus kentälle."],
      ["Ulkopelin liike", "Pelipaikka, tilanne, painon suunta (eteen, taakse, 2-raja, 3-raja, paikallaan) ja sijainti."],
      ["Fläppitaulu", "Vastustajan ulkopelin kuviot tilanteittain: Asetelma ja Syötöstä, raahattavat pelaajat ja nuolet. Muutokset tulevat voimaan vasta Tallenna-napista. Erillään KPL:n omasta Pelikirjasta."],
      ["Pelaajaprofiili ja vikalista", "Jarvisin yhden sivun profiili. Viereen kirjataan korjaukset (sisältö, terminologia, puuttuu, ulkoasu), Jarvis korjaa ja merkitsee korjatuksi. Versionumero kasvaa jokaisesta päivityksestä."],
    ] },
  { id: "kortti", nimi: "Vastustajakortti", linkki: "#/kortti",
    mita: "Tulostettava A4-tiivistelmä yhdestä vastustajasta ottelupäivää varten. Osiot valitaan itse, tyhjät osiot jäävät pois. Valmennus-osion sisältöä ei tule korttiin.",
    kohdat: [
      ["Lyöjätaulukko", "Kokoonpano 2027 ja pelaajien tilastot runkosarjasta 2026: O, K+L, T, YHT, KL% ja tilanteittain KL0–KL3 (0 = kentälle pääsy, 1–3 = kärkilyönti kärkietenijän pesältä)."],
      ["Joukkueen kärkilyönnit vs. sarja", "Joukkueen onnistumis-% tilanteittain sarjan keskiarvoon verrattuna, sekä sisä- että ulkopelissä (ulkopelissä vastustajan onnistuminen sitä vastaan)."],
      ["Nousijat", "Ura ja PuMu pelasivat 2026 Ykköspesistä, joten Superpesis-lukuja ei ole."],
    ] },
  { id: "siirtomarkkinat", nimi: "Siirtomarkkinat", linkki: "#/siirtomarkkinat",
    mita: "Miesten Superpesiksen sopimukset, siirrot ja pelinjohtajat kaudelle 2027. Jarvis päivittää illalla seurojen tiedotteista.",
    kohdat: [
      ["Siirtopörssi", "Sama näkymä kuin YDIN 2027:n etusivulla. Joka joukkueella on yksi rivi: punainen palkki vasemmalla = lähteneiden pelaajien YHT runkosarjassa 2026, vihreä palkki oikealla = tulleiden. Kasvokuvat ovat siirtyneitä pelaajia, ja katkoviivareunus tarkoittaa, että siirrosta on vain yksi lähde. Klikkaa riviä, niin näet pelaajat ja pelinjohtajan."],
      ["Netto", "Pörssin netto = tulleiden YHT − lähteneiden YHT (vain Superpesis 2026). Prosentti on suhteessa joukkueen omaan YHT:hen 2026. Nousijoilla (Ura, PuMu) vertailua ei ole. Keskuksen kortin netto % ottaa huomioon myös kärkilyönnit ja Ykköspesiksen tasokertoimen."],
      ["Varmuus", "Vahvistettu = seuran tiedote. Koonti = Supervuoron sopimuskoonti, tarkka päivä ei aina tiedossa. Huhu = ei vahvistettu."],
      ["Rajoitus", "Luvut eivät huomioi pelipaikkaa, ulkopeliä eikä nuorten kehitystä: ne kertovat mittakaavan, eivät joukkueen tasoa."],
    ] },
  { id: "analyysi", nimi: "Analyysi", linkki: "#/analyysi",
    mita: "KPL:n sisäpeli 2026 sarjan rinnalla, tietopankki sekä linkit juoksuodotukseen ja vastustajakortteihin.",
    kohdat: [
      ["YHT-sija", "KPL:n kunnarit + lyödyt + tuodut runkosarjassa 2026 ja sija sarjassa."],
      ["KL-sija", "Onnistuneet kärkilyönnit eli kuinka usein lyönnillä saatiin kärkietenijä seuraavalle pesälle (0-tilanteessa lyöjä kentälle)."],
    ] },
  { id: "juoksuodotus", nimi: "Juoksuodotus", linkki: "#/juoksuodotus",
    mita: "Montako juoksua vuoron loppuun mennessä keskimäärin syntyy tietystä pesätilanteesta ja palomäärästä. Pohjana kauden 2026 otteluiden kaikki lyöntivuorot.",
    kohdat: [
      ["Juoksuodotusmatriisi", "8 pesätilannetta × 0–2 paloa. Luku = keskimääräiset juoksut tilanteesta vuoron loppuun. Näkymät: sarja, joukkue ja joukkueen ero sarjaan (väri kyllästyy ±0,30 juoksun kohdalla)."],
      ["Himmeä solu", "Alle 60 lyöntivuoroa, suuntaa-antava."],
      ["Onnistumisen hyöty / epäonnistumisen hinta", "Paljonko onnistunut kärkilyönti nostaa ja epäonnistunut laskee juoksuodotusta tilanteessa."],
      ["Tarvittava onnistuminen (kynnys)", "Onnistumis-%, jolla kärkilyöntiä yrittävä lyöntivuoro on keskimäärin nollan arvoinen (= hinta / (hyöty + hinta)). Jos lyöjä onnistuu useammin, yrittäminen on keskimäärin plussalla. Lyöjän piste = hänen onnistumis-%:nsa samasta tilanteesta, vähintään 10 yritystä."],
      ["Juoksuarvo", "Lyöntivuoron arvo = juoksuodotus lyöntivuoron jälkeen + lyöntivuoron aikana tehdyt juoksut − juoksuodotus ennen. Keskitetty niin, että sarjan keskimääräinen lyöntivuoro = 0. Yhteensä = lisäarvon määrä, /100 lyöntivuoroa = tehokkuus. Kirjataan lyöjälle, joten etenijöiden ratkaisut ja ulkopelin virheet näkyvät myös siinä."],
      ["Tähti *", "Alle 120 lyöntivuoroa, suuntaa-antava."],
    ] },
  { id: "testit", nimi: "Testit", linkki: "#/testit",
    mita: "Edustuksen ja juniorien testitulokset: testikerrat, tulosten syöttö, pelaajakortit ja ikäluokkavertailut. Luokat: Fysiikka, Lyönti- ja heittovoima, Nopeus, Lajitaito. Ulkoasu on sama kuin juoksutesteissä (1.11.2026).",
    kohdat: [
      ["Testikortit", "Jokainen testi on kortti: ryhmän mediaani viimeisimmältä kerralla (Superpesis) tai kaudelta (juniorit), kehityskäyrä ja ennätys. Kortti avaa testin alle."],
      ["Tarkastelu", "Valitse testikerta tai kauden paras tulos. Juniorien ikäluokan voi rajata napeista; Vain nykyiset pelaajat piilottaa entiset."],
      ["Tunnuslukukortit", "Mediaani, paras, kaikkien aikojen ennätys ja kehitys: montako pelaajaa paransi edellisestä kerrasta (testikerta) tai kaudesta (kauden paras) ja muutoksen mediaani."],
      ["Tulostaulu", "Sija, pelaaja, rata (täysi pallo = tulos, ontto = edellinen, viiva = mediaani; oikealla parempi), tulos (PB = uusi ennätys), muutos edelliseen, oma ennätys sekä Superpesiksellä testikertojen määrä ja junioreilla sija omassa ikäluokassa. Sijanumero korostaa pelaajan kehityskaaviossa."],
      ["Pelaajavertailu", "Testit → Vertailu (tai pelaajakortin Vertaa-painike): kaksi pelaajaa rinnakkain, A kulta ja B sininen, vahvempi korostettu. Testit luokittain (kauden paras tai ennätys; palkki = monenko prosentin testatuista pelaaja ohittaa), pelitilastot (Superpesis 2026 runkosarja), Rooli kentällä kärkilyöntiyritysten tilannejakauman mukaan: pääosin nollatilanne = Nollan purkaja, 1-tilanne = 1-tilanteen vaihtaja, 2-tilanne = 2-tilanteen vaihtaja, takatilanne vähintään puolet = Kotiuttaja, takatilanne yleisin mutta alle puolet = Vaihtaja / kotiuttaja, mikään tilanne ei yli 35 % = Monipuolinen. Prosenttijakauma kertoo, kummalle vertailu kääntyy (testit ja pelitilastot, tasapeli puoliksi) ja kehitys samassa iässä tai ajan mukaan. Pelitilastot kaikista virallisista sarjoista ja kausista (pesistulokset.fi), kausi- ja sarjavalinta, ura kausittain."],
      ["Rinnalleveto", "Kaksi testiä: 3 toistoa ja maksimi (yksi toisto). Niitä ei verrata keskenään, joten ennätys ja kehitys lasketaan kummallekin erikseen. Syötössä on oma sarake molemmille."],
      ["Vertailu (pelaajakortti)", "Pelaaja vs. valittu ryhmä: oma ikäluokka, juniorit, miehet (Superpesis) tai kaikki testatut. Joka testistä sija radalla (vihreä = kärjessä, punainen = hännillä), tulos ja ero ryhmän mediaaniin (+ = parempi). Vertailu on kauden paras vs. ryhmän pelaajien kauden parhaat; jos miehillä ei ole tulosta samalta kaudelta, verrataan miesten viimeisimpään kauteen. Yläosassa keskimääräinen 'parempi kuin %', vahvimmat ja kehitettävät testit."],
      ["Paras tulos", "Pelaajan paras hyväksytty yritys testikerralla. Hylätty (esim. haamu) syötetään h-kirjaimella eikä lasketa."],
      ["Lentävä 20 m", "Laskettu: 30 m aika − 10 m väliaika samasta juoksusta."],
      ["30 m ennätys", "Paras kaikista 30 m juoksuista: kennotestit, piikkiajat (yksittäiset kärkiajat) ja nopeuskestävyyden 9×30 m yksittäiset juoksut."],
      ["Ikäluokan rengas", "Montako prosenttia saman ikäluokan pelaajista pelaaja ylitti viimeisimmällä testikerralla."],
      ["Indeksi ja T-pisteet", "Pelaajan tulokset muutettuna T-pisteiksi verrattuna vertailuryhmään: 50 = keskitaso, 60 = selvästi yli. Indeksi = T-pisteiden keskiarvo profiilitesteistä (30 m, 10 m, lentävä 20 m, 9×30 m keskiarvo, Cooper, heitot, lyönti). Juoksuissa nopeampi aika = enemmän pisteitä."],
      ["Ikä", "Ikä, jonka pelaaja täyttää talven aikana (talvella 2025–26 vuonna 2009 syntynyt on 17)."],
      ["Ontto piste", "Alle viisi pelaajaa, suuntaa-antava."],
    ] },
  { id: "reaktioaika", nimi: "Reaktio ja lähtö", linkki: "https://jugisoft.github.io/reaktioaikalaskuri/",
    mita: "Etenijän reaktio- ja lähtöajat mitataan videolta erillisellä Reaktioaika-sovelluksella (puhelin kotinäytölle, läppärillä reaktioaika.html). Kun sovellukseen on kirjauduttu Keskuksen tunnuksella, pelaajat tulevat Keskuksesta ja toistot siirtyvät Keskukseen. Tulokset: Testit → Nopeus → Reaktio ja lähtö, pelaajakortti ja pelaajavertailu.",
    kohdat: [
      ["T0, T1, T2", "T0 = ärsyke (syöttö irtoaa, lyönnin osuma tai mailamiehen signaali), T1 = ensimmäinen liike (valinnainen), T2 = jalka irtoaa pesältä."],
      ["Lähtöaika", "T2 − T0 millisekunteina. Pienempi on parempi. Pääluku."],
      ["Reaktioaika", "T1 − T0 millisekunteina. Vain toistoista, joihin T1 on merkitty."],
      ["Testi per tilanne", "Jokainen ärsyke ja pesä on oma testinsä (esim. Lähtöaika: syöttö, 1-pesä), joten vertailu tehdään aina samassa tilanteessa."],
      ["Päivän tulos", "Saman päivän hyväksyttyjen toistojen mediaani. Vertailuihin ja ennätyksiin vasta, kun toistoja on vähintään 3. Hylätyt toistot eivät ole mukana."],
      ["Testikerta", "Keskus luo jokaisesta mittauspäivästä testikerran Reaktioajat (laskuri) pelaajan joukkueelle automaattisesti."],
      ["Tarkkuus", "Riippuu kuvaustaajuudesta: 240 fps ±8 ms, 120 fps ±17 ms aikavälissä. 30 fps ei riitä vertailuun."],
      ["Videot", "Videot eivät koskaan lähde puhelimelta. Keskukseen siirtyvät vain merkinnät ja ajat."],
    ] },
  { id: "kehittyneet", nimi: "Kehittyneet", linkki: "#/kehittyneet",
    mita: "Valmennukselle: testi kerrallaan pelaajat järjestyksessä sen mukaan, kuinka paljon tulos muuttui edelliseen testiin verrattuna. Eniten parantanut ylimpänä. Löytyy valikosta Testit → Kehittyneet.",
    kohdat: [
      ["Vertailu", "Pelaajan viimeisin testipäivä verrattuna hänen edelliseen testipäiväänsä samassa testissä. Saman päivän useista testikerroista lasketaan paras."],
      ["Tulos", "Kerran paras samalla tavalla kuin Testit-sivulla. 30 m:ssä mukana myös piikkiajat ja 9×30 m:n yksittäiset juoksut."],
      ["Muutos", "+ = parani. Juoksuissa ja muissa pienempi parempi -testeissä parannus tarkoittaa pienempää aikaa. Prosentti on muutos edellisestä tuloksesta."],
      ["Rajaus", "Viimeisin testipäivä (oletus: esim. tänään testatut), Tämä testijakso (syksy elo–joulu, kevät tammi–heinä) tai Kaikki."],
      ["⚠", "Edellisestä testistä on yli 12 kuukautta, joten muutos ei ole suoraan vertailukelpoinen."],
      ["Ei vertailukohtaa", "Pelaajat, joilla on testissä vasta yksi testipäivä."],
    ] },
  { id: "juoksutestit", nimi: "Juoksutestit", linkki: "#/juoksu",
    mita: "30 m (10 m lähtö, lentävä 20 m), nopeuskestävyys 9×30 m ja Cooper yhdessä näkymässä. Ryhmät: Juniorit, Superpesis ja Kaikki testatut. Tulostaulu, kaikki samalla janalla, testikohtainen analyysi, kehitys kausittain ja pelaajan juoksuprofiili.",
    kohdat: [
      ["Tarkastelu", "Yksi testikerta tai kauden paras (kausi heinäkuu–kesäkuu). Vertailut ikäluokkaan ja kaikkiin tehdään aina kauden parhaista tuloksista."],
      ["Piikkiajat", "Piikkiaika = yksittäinen kärkiaika. Se on tavallinen 30 m / 10 m tulos ja vertaillaan muiden juoksujen kanssa. Kaikki testit juostaan piikkareilla."],
      ["30 m ennätys", "Kaikki 30 m juoksut lasketaan: kennotestit, piikkiajat ja nopeuskestävyyden 9×30 m yksittäiset juoksut (merkintä NOK). Sama sääntö pelaajakortilla ja Testit-sivulla."],
      ["Tulostaulu", "Pallo = tulos, rengas = edellinen tulos, viiva = mediaani. Oikealla on aina parempi. PB = uusi ennätys. Sijan nappi korostaa pelaajan kaavioissa."],
      ["Ikäluokassa", "Pelaajan sija oman syntymävuotensa juniorien joukossa (kauden paras). Vihreä = parhaassa kolmanneksessa, punainen = heikoimmassa."],
      ["Huippunopeus", "20 m ÷ lentävä 20 m aika, km/h. Kuvaa maksiminopeutta."],
      ["Lähtö vai huippunopeus", "10 m lähtö vaaka-akselilla, lentävä 20 m pystyakselilla. Oikea yläkulma = vahva molemmissa."],
      ["Nopeuskestävyys 9×30 m", "3 sarjaa × 3 × 30 m, palautus 30 s juoksujen välillä ja 2 min sarjojen välillä. Keskiarvo lasketaan vain, kun kaikki 9 juoksua on kirjattu."],
      ["Pudotus %", "Kuinka paljon 9 juoksun keskiarvo on hitaampi kuin paras juoksu. Pienempi = parempi nopeuskestävyys."],
      ["Juoksut 1–9 -lämpökartta", "Jokainen ruutu on yksi juoksu. Vihreä = lähellä omaa parasta, punainen = noin 8 % hitaampi."],
      ["Cooper", "12 min juoksu, kierros 261 m. Syötössä voi kirjoittaa 11+110 (= 11 kierrosta + 110 m). Hapenottokyvyn arvio (ml/kg/min) = (matka − 504,9) ÷ 44,73."],
      ["Parempi kuin %", "Kuinka monta prosenttia vertailuryhmästä pelaaja on ohittanut kauden parhaalla tuloksellaan."],
    ] },
  { id: "pelikirja", nimi: "Pelikirja", linkki: "pelikirja.html?v=20261221-11",
    mita: "KPL:n omat ulkopelin kuviot. Kirjasto tilannekansioittain (0-tilanne, 1-tilanne, 2-tilanne, Takatilanne), variaatiot vapaasti nimettäviä kansion sisällä.",
    kohdat: [
      ["Pikavalinta (puhelin)", "Puhelimella sivun ylälaidassa pomppuvalikot Tilanne ja Variaatio, joista kirjaston kuvion saa auki rullaamatta alas. ‹ › selaa saman tilanteen variaatioita. Koneella kirjasto on vasemmalla, joten valikkoa ei näytetä."],
      ["Asetelma / Syötöstä", "Vaihe 1 = pelaajien paikat ennen syöttöä, vaihe 2 = liike syötöstä (nuolet). Toista-nappi animoi."],
      ["Saumat", "Avoin leveys lyöjän silmin mitattuna syvemmän pelaajan linjalla, metreinä."],
      ["Mitat", "Etäisyys kotipesästä (S ja 1V), lähimmästä sivurajasta ja polttolinjasta (2- ja 3-pesän välinen linja: + takana, − edessä)."],
      ["Ulottuvuus", "Kuinka paljon pelaaja ehtii peittää sivusuunnassa. Vaikuttaa saumojen leveyteen."],
      ["Ulkopelikuvio", "Joukkueen nimetty kuvio (esim. Mike = Tahko 2, Tappi, Oulu). Lista muokattavissa kirjastossa."],
      ["Koodisana", "Kutsu kentällä."],
      ["Toisen kuvio", "Muutokset toisen tekemään kuvioon tulevat voimaan vasta, kun tallennat ja vahvistat ne. Omat tallentuvat heti."],
    ] },
  { id: "oma", nimi: "Oma Keskus", linkki: "#/oma",
    mita: "Pelaajan oma etusivu (1.11.2026): viikon ohjelma, tavoitteet, omat testit, reaktioajat ja lyöntimissiot. Valmentaja avaa pelaajan sivun Pelaajien Keskus -valikosta tai pelaajakortilta ja voi antaa ohjelmaa ja tavoitteita.",
    kohdat: [
      ["Minun pelini", "Pelaajan jokainen Superpesis-lyönti (ei vain lyöntivuoro) tilanteittain: onnistuneiden lyöntien osuus verrattuna omaan joukkueeseen ja sarjaan, sijoitus sarjassa samassa tilanteessa (vähintään 30 lyöntiä), mihin lyönnit päättyivät, monesko lyönti, roolijakauma, paineen alla (0, 1, 2 paloa) ja lyöntien suunta 3 × 3 -ruudukossa (3-rajan puoli, keskelle, 2-rajan puoli × lyhyt, keskipitkä, pitkä) valitulla lyönnillä ja paloilla. Onnistui = kärkilyönti, juoksu tai kunnari. Suunnassa laittomat eivät ole mukana. Data: pesistulokset.fi:n ottelutapahtumat YDIN 2027:n kautta, päivittyy iltaisin."],
      ["Viikon ohjelma", "Valmentaja lisää harjoitteen pelaajalle tai koko ryhmälle viikoksi (maanantaista sunnuntaihin). Pelaaja kuittaa sen tehdyksi, ja valmentaja näkee kuittauksen pelaajan sivulla. ‹ › selaa viikkoja."],
      ["Viikkoni (arki ja kuormitus)", "Sivun yläosa kokoaa pelaajan viikon: harjoitusminuutit, harjoitusten määrä, lepopäivät ja jakauma tyypeittäin (laji, fysiikka, peli, aerobinen, testi, palauttava). Päiväkaistassa näkyy jokainen päivä, tulevat päivät katkoviivalla. Kuuden viikon pylväät näyttävät, miten määrä on kehittynyt. Lähteinä ovat ryhmän Nimenhuuto-tapahtumat, pelaajan itse lisäämät omat treenit ja testipäivät testituloksista. Rasitus on arvio treenityypistä (ei pelaajan omaa kirjausta): kuorma = arvioitu rasitus 0–10 × minuutit. Luku 'kuorma vs. oma taso' vertaa viimeistä 7 päivää edellisten (enintään neljän) viikon keskitasoon, kun dataa on vähintään kahdelta viikolta; yli 1,5 tarkoittaa äkillistä nousua, joka kannattaa käydä läpi valmentajan kanssa. Luku on seurannan apuväline, ei vammariskin ennuste. Huomiot kertovat myös, jos lepopäiviä ei ole ollut viikkoon, jos raskaita päiviä on ollut kolme tai enemmän peräkkäin tai jos peli tai testi on lähellä."],
      ["Tilannekortit", "Oman Keskuksen yläosassa neljä korttia kertovat kokonaistilanteen (1.11.2026): treenit tällä viikolla (rengas = minuutit tyypeittäin, kolme suurinta ja kuorman tila), viikon ohjelma (tehty / kaikki), tavoitteet (keskimäärin kuljettu matka lähtötasosta tavoitteeseen, saavutetut ja lähimpänä oleva) ja lyöntimissio (tehty-%, edellä tai jäljessä tasaisesta tahdista). Jos käynnissä ei ole missiota, neljäs kortti näyttää kauden testit, uudet ennätykset ja seuraavan tulevan testin. Kortti vie omaan osioonsa."], ["Valmentajalta", "Valmentaja voi reagoida (👍 peukku, 🔥 kova työ, 💪 vahva) tai kirjoittaa lyhyen kommentin pelaajan omatoimiseen treeniin, tavoitteeseen, lyöntimissioon, testitulokseen tai koko viikkoon (14.11.2026). Pelaaja näkee ne Oma Keskuksen Valmentajalta-kortissa ja kohteen kohdalla; uudet on merkitty, ja ne kuitataan nähdyiksi sivun avaamisella. Huomioinnit näkevät vain pelaaja itse ja oman alueen valmennus. Valmentaja reagoi pelaajan Oma Keskuksesta, Viikkokoosteen ▸-riviltä tai Tavoiteseurannasta (tavoitteet ja lyöntimissiot); koosteen yläosassa näkyvät pelaajat, joita ei ole huomioitu 14 päivään."], ["Tulevat testit", "Minun testini -osion alussa näkyvät ryhmän tulevat testit (6.11.2026): valmentajan etukäteen luomat testikerrat (testit lueteltuina) ja Nimenhuudon tapahtumat, joiden otsikossa on testi tai Cooper tai jotka valmentaja on luokitellut testiksi. Peruttuja ei näytetä. Ryhmällä, jolla ei ole Nimenhuutoa (Miehet Superpesis), tapahtumat tulevat valmennuksen viikko-ohjelmasta (Kopla superi 27 -taulukko), ja laatikon otsikkona on Viikko-ohjelma."], ["Mihin arvio perustuu", "Viikkoni-osion lopussa avattavana (Mihin arvio perustuu): 1) ryhmän treenit Nimenhuudosta (mukana vain, jos IN – ei merkintää tai OUT = ei mukana; myös Olin poissa), 2) omatoimiset kirjaukset ja lyöntipäiväkirja (100 lyöntiä ≈ 30 min lajia), 3) testipäivät testituloksista, 4) rasitus on arvio: treenityypin tai ohjelman tyypillinen rasitus 0–10 × minuutit. Omatoimiselle treenille pelaaja voi kirjata oman tuntemuksensa (1–10), muuten käytetään oletusta. Sykettä ei mitata."],
      ["Omatoimiset treenit", "Pelaaja kirjaa omatoimiset treeninsä Treenipäiväkirjassa (valikko: Oma harjoittelu → Treenipäiväkirja, puhelimella alapalkin Treeni). Viikkonissa on linkki sinne, ja tämän viikon omatoimiset näkyvät listana. Lyönnit kirjataan lyöntipäiväkirjaan ja ne lasketaan mukaan automaattisesti. Vain pelaaja lisää ja poistaa omiaan; valmentaja näkee ne."],
      ["Poissaolo ryhmän treenistä", "Viikon ohjelman Nimenhuuto-laatikossa jokaisen tapahtuman kohdalla on Olin poissa -painike. Merkitty treeni ei laske pelaajan kuormaan. Myös valmentaja voi merkitä."],
      ["Nimenhuuto", "Jos ryhmän Nimenhuudon kalenterilinkki on tallennettu Hallintaan (Nimenhuudon kalenterit), ryhmän tapahtumat näkyvät viikon ohjelman yläosassa tiedoksi: päivä, kellonaika ja paikka. Ilmoittautumiset tehdään edelleen Nimenhuudossa. Päivittyy 15 minuutin välein ja tapahtumat tallentuvat historiaksi kuormitusanalyysia varten. Peruttu tapahtuma näkyy yliviivattuna eikä lasketa kuormaan. Jokaisen tapahtuman tyyppi arvataan otsikosta (merkintä auto); valmentaja voi korjata sen Luokittele-painikkeella ja jakaa harjoituksen osiin, esim. laji 60 + fysiikka 30 min."],
      ["Tavoitteet", "Pelaaja tai valmentaja asettaa tavoitteen testiin (esim. 30 m 4,20 s, mennessä-päivä valinnainen). Palkki näyttää edistymisen lähtötasosta (paras tulos ennen tavoitteen asettamista) tavoitteeseen. Vihreä = saavutettu."],
      ["Minun testini", "Ennätys, kauden paras ja viimeisin tulos muutoksineen testeittäin. Kortti avaa pelaajakortin."],
      ["Kuka näkee", "Pelaaja näkee vain omat tavoitteensa, ohjelmansa ja kuittauksensa. Valmentaja (Master, Master-valmennus, PSU omalla alueellaan) näkee ja muokkaa alueensa pelaajien. Tunnus liitetään pelaajaan Hallinnassa."],
    ] },
  { id: "kooste", nimi: "Viikkokooste", linkki: "#/kooste",
    mita: "Valmentajan viikkokooste (1.11.2026): kuka on treenannut minkäkin verran ja mitä huomattavaa. Valmennus → Viikkokooste. Näkyy Masterille, Master-valmennukselle ja PSU-valmennukselle oman alueen ryhmistä.",
    kohdat: [
      ["Havainnot", "Kooste nostaa esiin pelaajat, joiden kuormitus on liian kova (vähintään kaksi merkkiä: kuorma yli 1,5 × oma viikkotaso, ei lepopäivää 7 päivään, vähintään 4 raskasta päivää putkeen – tai nousu yli 1,8), seurattavat (yksi merkki), selvästi tavallista kevyemmät viikot (alle 0,6 × oma taso), poikkeuksellisen paljon omatoimista (yli 2 × ryhmän mediaani; ei haastajaryhmälle eikä muualla asuville, joille omatoiminen on tarkoituksellista) sekä pelaajat, jotka eivät ole kirjanneet omatoimisia. Havainnot ovat keskustelun pohja, eivät diagnoosi."],
      ["Treenimäärät", "Pelaajittain minuutit tyypeittäin (palkki), yhteensä, omatoimiset, kuorma × oma taso, lepopäivät viimeisen 7 päivän aikana sekä määrät (syötöt, km, lyönnit) ja tehdyt ohjelmat. Nimi avaa pelaajan oman Keskuksen. ‹ › selaa viikkoja."],
      ["Osallistuminen", "Ryhmätreeni lasketaan pelaajalle mukaan vain, jos hän on IN Nimenhuudossa – ei merkintää = OUT (12.11.2026). Myös Olin poissa = ei mukana. Pelaajat ohjeistetaan merkitsemään seuraavan viikon IN/OUT sunnuntaisin. Paljon poissa = alle 60 % neljässä viikossa, seuraa = alle 75 %."],
      ["Treeniprofiili", "Hallinta → Pelaajat (12.11.2026). B-ryhmä (oletus): mittari on Nimenhuuto. Haastajaryhmä (treenaa Superpesiksen mukana) ja Asuu muualla: jokainen omatoiminen treeni korvaa saman viikon ryhmätreenin, eli mittari on Nimenhuuto + omatoimiset (merkintä + omat). Ei B:n treeneissä (esim. C-pojat): ei koosteessa eikä hälytyksissä. Kuorma lasketaan aina toteutuneista treeneistä."],
      ["Sunnuntain kooste", "Sunnuntaisin Nimenhuudon IN/OUT haetaan klo 10, palvelin tekee koosteen klo 11.30 (ryhmät joilla on Nimenhuuto-kalenteri), tallentaa sen arkistoon (Sunnuntain koosteet) ja Valmentajien huoneen Raportteihin. Sähköpostia ei lähetetä."],
    ] },
  { id: "kayttooikeudet", nimi: "Käyttöoikeudet", linkki: "#/ohje/kayttooikeudet",
    mita: "Keskuksessa on neljä käyttöoikeusluokkaa (31.10.2026). Rajaus tehdään tietokannassa, joten tunnus näkee vain oman alueensa datan myös suoraan haettuna. Ylläpitäjä vaihtaa luokan Hallinnasta.",
    kohdat: [
      ["Master (ylläpitäjä)", "Kaikki sekä Hallinta (käyttäjät, pelaajat, testit)."],
      ["Master-valmennus", "Kaikki: miesten ja junioreiden testit, Muistio Valmennus-osioineen, vastustajat, Pelikirja, analyysit, siirtomarkkinat."],
      ["Miesten SP -pelaaja", "Miesten asiat: testit, Muistio, vastustajat, Pelikirja, analyysit. Ei junioreiden testituloksia eikä Muistion Valmennus-osiota."],
      ["Juniori-pelaaja", "Oma Keskus, junioreiden testitulokset luettavissa ja lyöntipäiväkirja. Ei syötä tuloksia eikä näe miesten asioita."],
      ["PSU-valmennus", "Poikien Superpesiksen ja Poikien Ykköspesiksen yhteinen valmennus: junioreiden testit, juoksutestit, pelaajakortit, vertailu ja reaktioajat. Ei miesten testituloksia, muistiinpanoja, vastustajia, Pelikirjaa eikä siirtomarkkinoita."],
      ["Alue", "Pelaajaryhmä kuuluu joko miesten alueeseen (Miehet Superpesis) tai PSU:n alueeseen (Juniorit, Vanhat). Testikerta ja tulokset näkyvät sen mukaan, kenen pelaajia niissä on."],
    ] },
  { id: "tarkkailija", nimi: "Tarkkailijana Keskuksessa", linkki: "#/muistio/vastustajat",
    mita: "Tarkkailija (25.11.2026) seuraa yhtä vastustajaa, esimerkiksi toisella paikkakunnalla. Hänellä on täydet oikeudet tämän vastustajan osioon, eikä hän näe muuta Keskuksesta.",
    kohdat: [
      ["Mitä näkyy", "Vastustajan joukkuesivu: Yleiskuva, Sisäpeli, Ulkopeli (myös fläppitaulun kuviot), Muistiinpanot, Ottelumuistiot, pelaajasivut ja Vastustajakortti. Mukana myös valmennuksen aiemmat havainnot ja Jarvisin kooste tästä vastustajasta."],
      ["Mitä voi tehdä", "Kirjata havaintoja ja ottelumuistioita, liittää tiedostoja, kommentoida, lisätä pelaajia, kirjata lyöntejä ja ulkopelin liikkeitä, muokata yhteisiä tekstejä ja piirtää kuvioita fläppitaululle. Muiden kirjauksia voi muokata kuten valmennus; poistaa voi omia kirjauksiaan."],
      ["Mitä ei näy", "KPL:n omat asiat (Oma peli, Valmennus-osio, testit, Pelikirja, pelaajien Keskukset), muut vastustajat, analyysit ja siirtomarkkinasivu. Rajaus on tietokannassa, joten muuta ei näe myöskään kirjoittamalla osoitteen käsin."],
      ["Käyttäjän lisääminen", "Hallinta → Käyttäjät: oikeusryhmä Tarkkailija (yksi vastustaja) ja joukkue sarakkeessa Tarkkailijan vastustaja. Kirjautuminen Google-tunnuksella kuten muillakin."],
    ] },
  { id: "korjaamo", nimi: "Pärnäsen korjaamo", linkki: "#/korjaamo",
    mita: "Korjausehdotukset ja kehitysideat Keskukseen, erillään Muistiosta. Kirjaa mikä ei toimi tai mitä kaipaat, valitse tyyppi (Korjaus / Idea) ja sivu, ja seuraa tilaa.",
    kohdat: [
      ["Tila", "Avoin = odottaa käsittelyä, Työn alla, Korjattu, Ei muutosta (vastauksessa perustelu)."],
      ["Vastaus", "Mitä tehtiin. Jarvis käsittelee avoimet ehdotukset pyynnöstä ja kirjaa vastauksen."],
      ["Oma ehdotus", "Avoimen oman ehdotuksen voi poistaa. Ylläpitäjä vaihtaa tilan ja vastaa."],
    ] },
  { id: "sisapeli", nimi: "Sisäpelin lyönnit", linkki: "#/sisapeli",
    mita: "Miesten pelitapa lyöntien kohdistumisena (4.12.2026, Jugi ja Anssi): mihin lyönnit on kohdistettu, tuliko vaihto ja miten jakauma eroaa sarjasta. Toisessa näkymässä vastustajien lyönnit KPL:ää vastaan eli miten vaihdot on tehty KPL:ää vastaan. Löytyy valikosta Oma peli → Sisäpelin lyönnit, näkyy valmennukselle ja pelaajille. Sivun yläosassa on avattava tulkintaohje (Näin luet tätä sivua). Lähde: pesistulokset.fi:n ottelutapahtumat, Superpesis 2026 (tilannekuva 4.12.2026).",
    kohdat: [
      ["Laatikot", "Kuva-valinnalla Kenttä (pesäpallokentän muoto, syvyys tiivistetty) tai Ruudukko (kaikki luvut). Kenttä kotipesän takaa katsottuna 3 × 3: pitkä (yli 50 m), keskipitkä (20–50 m) ja lyhyt (alle 20 m) × 3-rajan puoli (yli 7 m keskilinjasta), keski (±7 m) ja 2-rajan puoli. Lyhyissä (4.12.2026) reuna = rajan tuntuma: keskikiila kapenee kotipesää kohti (20 m:ssä keski on 60 % kentän leveydestä, kotipesän edessä noin metri), jotta vaihtonäpyt rajaan erottuvat (Minun pelini -suuntakartassa lyhyissäkin ±7 m)."],
      ["Osuus", "Laatikon lyönnit / kaikki lyönnit valinnoilla, vertailuna koko sarja (kaikki Superpesis-joukkueet samoilla valinnoilla). Ero sarjaan prosenttiyksikköinä."],
      ["Vaihto", "Onnistunut kärkilyönti: kärkietenijä eteni (0-tilanteessa lyöjä pääsi kentälle), juoksu tai kunnari; takapalolliset kärkilyönnit mukana. Vihreä = parempi kuin sarja; vastustajien näkymässä vihreä = vastustaja onnistui sarjaa heikommin eli KPL:n ulkopeli toimi. * = alle 10 lyöntiä."],
      ["Valinnat", "Sarja ja kausi (Talvisuper omana sarjanaan, kun sen ottelut alkavat), runkosarja / kaikki ottelut, tilanne (0-, 1-, 2- tai takatilanne), palot ennen lyöntiä, monesko lyönti, pelaaja tai vastustaja, laittomat mukana / pois. Näytä: Lyöntien osuus tai Vaihto-% vaihtaa laatikon ison luvun ja värityksen (toinen luku näkyy pienenä alla)."],
      ["Pelaajat laatikoittain", "Pelaajan lyönnit, vaihto-%, pikkukenttä (tummempi = enemmän lyöntejä), eniten käytetty laatikko, palo- ja koppi-%. Rivin klikkaus näyttää yläpuolella vain sen pelaajan laatikot. Vastustajista lyöjittäin tai joukkueittain."],
      ["Tulossa", "E-pesiksen merkatut ja merkkaamattomat lyönnit samaan näkymään, kun data saadaan."],
    ] },
  { id: "pelaajat", nimi: "Pelaajat (valmennus)", linkki: "#/pelaajaseuranta",
    mita: "Valmentajien huoneen yksi paikka pelaajaseurannalle (3.12.2026, käyttöönotto vaiheittain). Kokoaa Viikkokoosteen, Kuka tarvitsee huomiota -listan ja muut seurantasivut kolmeen välilehteen: Tämä viikko (koko joukkue), Pelaaja (yksittäinen pelaaja) ja Testikehitys. Pelaajat eivät näe tätä.",
    kohdat: [
      ["MSU / PSU", "Yläreunan valinnalla valitaan alue ja ryhmä (esim. Juniorit tai Vanhat). Valinta muistetaan seuraavalla kerralla. Näet vain omien valmennusalueidesi ryhmät."],
      ["Toteutunut", "Joukkueen kollektiivisesti tehdyt treenit päivittäin: yhteiset treenit (Nimenhuuto tai MSU:n yhteinen viikko-ohjelma) ja montako pelaajaa oli mukana, sekä montako pelaajaa kirjasi omatoimisia. Yläosassa pidetyt treenit, osallistuminen, omatoimisia kirjanneet ja treeniajan mediaani pelaajaa kohden. Tämä viikko / Viime viikko vaihtaa viikkoa. Osallistuminen lasketaan kuten Viikkokoosteessa: vain IN = mukana; miehillä mukana, ellei pelaaja ole merkinnyt Olin poissa."],
      ["Tuleva viikko", "Treenien suunnitteluun: tulevan viikon yhteiset treenit, pelit ja testit päivittäin, Nimenhuudon IN / OUT / ? (ei vielä merkintää) tapahtumittain sekä valmennuksen pelaajille antamat ohjelmat (esim. Voima 1 · 3 pelaajaa)."],
      ["Huomio heti", "Tämän viikon kovat kuormavaroitukset ylimpänä. Avaa pelaaja tai kuittaa hoidetuksi – kuittaus poistaa varoituksen kaikilta (sama kuin Viikkokoosteessa) ja näkyy Kuitatut-listassa kuittaajan nimellä."],
      ["Pelaajat", "Pelaaja per rivi liikennevaloin (läsnäolo tai MSU:lla oma suunnitelma, kuorma, kirjaukset, tavoitteet, lyöntimissio, testikehitys), eniten huomiota tarvitsevat ylimpänä. Rivin klikkaus avaa pelaajan Pelaaja-välilehdelle. Puhelimella rivillä näkyvät nimi ja kuusi palloa samassa järjestyksessä."],
      ["Pelaaja-välilehti", "Yksi sivu pelaajasta (3.12.2026). Yläreunassa ‹ › ja valikko vaihtavat pelaajaa samassa järjestyksessä kuin Tämä viikko -lista (● = tarvitsee huomiota), ja valittu osio säilyy – voit käydä koko ryhmän läpi esim. Viikko ja ohjelma -osiossa. Pelaajan tilanne liikennevaloina tekstin kanssa. Osiot: Yleiskuva (sanallinen analyysi, kuorma 12 viikkoa, tavoitteet, lyöntimissiot ja testikehitys), Viikko ja ohjelma (pelaajan oma Keskus: tilannekortit, huomiointi, viesti, viikko ja kuorma, ohjelma, tavoitteet, testit) ja Treenikeskus (miehet ja haastajaryhmä: suunnitelmat ja toteutuneet treenit)."],
      ["Testikehitys-välilehti", "Kaksi osiota (3.12.2026): Kokonaisvertailu – pelaajan kaikki testit T-pisteinä valittuun vertailuryhmään (oma joukkue, ikäluokka, treeniryhmä, koko alue tai kaikki; ryhmän keskiarvo = 50), lisävertailuna toinen pelaaja, ryhmän paras tai oma aiempi kausi. Eniten parantaneet – testi kerrallaan viimeisin tulos vs. edellinen, eniten parantanut ylimpänä, rajaus viimeisimpään testipäivään, testijaksoon tai kaikkiin. Molemmat näyttävät valitun alueen (MSU / PSU) pelaajat. Pelaajan Yleiskuvan Kokonaisvertailu-nappi avaa vertailun suoraan hänestä."],
      ["Arkisto", "Sunnuntain koosteet ja maanantain IN/OUT-raportit ovat Valmentajien huoneen Raportit-välilehdellä."],
    ] },
  { id: "huone", nimi: "Valmentajien huone", linkki: "#/huone",
    mita: "Valmennuksen oma työtila (28.11.2026). Täällä valmentajat kirjaavat havaintonsa ja palaverinsa, sopivat tehtävistä ja löytävät valmentajan työkalut yhdestä paikasta. Pelaajat syöttävät tietoa omiin osioihinsa (Oma Keskus, Treenikeskus, Lyöntipäiväkirja, testit), ja Valmentajien huone kokoaa ja analysoi sen valmennukselle. Pelaajat eivät näe huonetta eivätkä mitään sen sisällöstä. Valikossa Valmennus → Valmentajien huone, puhelimella alapalkin Huone.",
    kohdat: [
      ["Kuka näkee mitä", "Jokainen muistio ja tehtävä kuuluu alueelle: MSU (miesten Superpesis), PSU (pojat ja juniorit) tai Yhteinen (koko valmennus). MSU-valmentajat (Juuso Ilander, Saku Kapanen) näkevät MSU:n ja yhteiset, PSU-valmentajat (Lassi Vuorela, Juho Hacklin, Jukka Mäkelä) PSU:n ja yhteiset, ja molempien alueiden valmentajat (Anssi Lammila, Petri Federley) kaiken. Ylläpitäjä näkee kaiken, myös 🔒-muistiinpanot. Rajaus on tietokannassa, joten sitä ei voi ohittaa."],
      ["Valikko", "Valmennus-ryhmässä ylimpänä Valmentajien huone. Kun olet huoneessa tai sen työkaluissa, sen alla näkyvät alasivut: Huone, Pelaajat (uusi, ks. Pelaajat (valmennus)), Pelaajien Keskus, Viikkokooste, Tavoiteseuranta ja Lyöntiseuranta. Ryhmän muut sivut (Oma peli, Vastustajat, Pelikirja) ovat yhteisiä pelaajien kanssa."],
      ["Aluevalinta", "Jos sinulla on useampi alue, yläreunan valinnoilla Kaikki / MSU / PSU / Yhteinen rajaat, mitä huoneessa näkyy. Valinta säilyy, kunnes vaihdat sen. Yhteiset muistiot näkyvät aina myös MSU- ja PSU-valinnalla."],
      ["Yleiskuva", "Aloitussivu. Minun tehtäväni: sinulle osoitetut avoimet tehtävät kiireellisimmät ensin (punainen reuna = myöhässä, keltainen = tänään, sininen = viikon sisällä). Uusimmat: viimeisimmät muistiinpanot ja palaverit. Työkalut: Pelaaja-analyysi (kokonaisvertailu), Pelianalyysi (joukkueen pelillinen analyysi) sekä pikalinkit Pelaajien Keskukseen, Viikkokoosteeseen, Tavoiteseurantaan, Lyöntiseurantaan, Treenikeskukseen ja Kehittyneisiin – vain ne, jotka koskevat aluettasi."],
      ["Muistiinpano", "Valmentajan havainto, ajatus tai idea. + Muistiinpano → valitse alue ja päivä, kirjoita otsikko ja teksti. Voit liittää pelaajia, joita asia koskee (pelaajavalinta näyttää valitun alueen pelaajat), ja tunnisteita (esim. testit, lyöntijärjestys), joilla muistiinpanon löytää haulla. Rasti 🔒 Vain minulle = näkyy vain sinulle ja ylläpitäjälle."],
      ["Palaverimuistio", "+ Palaveri → alue, päivä, otsikko, osallistujat (napauta nimiä), agenda, keskustelu, päätökset ja tehtävät. Agendan ja päätösten jokainen rivi näkyy omana kohtanaan. Tehtävät kirjoitetaan riveittäin: \"- Varaa halli @Juuso 5.12.\" – @etunimi tai @koko nimi on vastuuhenkilö ja päivämäärä määräpäivä (vuosi päätellään itse). Rivi ilman @-nimeä tai päivää on silti tehtävä."],
      ["Jarvis tekee muistion", "Palaverin raakamuistiinpanot (sanelu, viestiketju, kuva paperista) voi lähettää Jugille, joka antaa ne Jarvisille. Jarvis jäsentää agendan, päätökset ja tehtävät vastuuhenkilöineen ja tallentaa muistion huoneeseen. Muistio näkyy merkinnällä Jarvis, ja sitä voi muokata kuten muitakin."],
      ["Muistion sivu", "Avaa muistio listasta. Muokkaa: kaikki kentät. + Tehtävä: lisää tehtävän muistiinpanoon. Poista: kirjoittaja ja ylläpitäjä; kysyy vahvistuksen, ja poisto vie myös muistion tehtävät ja kommentit. Pelaajan nimi vie pelaajan Keskukseen."],
      ["Tehtävät", "Välilehdellä Minun, Kaikki avoimet ja Tehdyt (luku kertoo määrän). Rasti merkitsee tehdyksi – kuka tahansa alueen valmentaja voi kuitata; poistamalla rastin tehtävä palaa avoimeksi. Tehtävän voi lisätä myös ilman palaveria (teksti, vastuu, määräpäivä, alue). Vastuuhenkilöksi tarjotaan vain valmentajia, jotka näkevät alueen. Avoimet tehtäväsi näkyvät myös Keskuksen etusivulla."],
      ["Haku ja kommentit", "Muistiinpanot- ja Palaverit-välilehtien haku etsii otsikosta, tekstistä, agendasta, päätöksistä, tunnisteista ja pelaajien nimistä. Muistion alle voi kirjoittaa kommentteja muille valmentajille; oman kommentin voi poistaa."],
      ["Katso käyttäjänä", "Ylläpitäjä voi tarkistaa, miltä huone näyttää valitulle valmentajalle: näkyvät vain hänen alueidensa muistiot eikä mitään voi tallentaa."],
      ["Pelaaja-analyysi: kokonaisvertailu", "Yleiskuvan Työkaluista (Pelaaja-analyysi) tai valikosta huoneen alta. Pelaajan kaikki testit T-pisteinä: valitun vertailuryhmän keskiarvo on 50 ja 10 pistettä yksi keskihajonta (60 = selvästi ryhmää parempi, 40 = selvästi heikompi; juoksuissa nopeampi aika = isompi T). Vertailuryhmä: oma joukkue, MSU, juniorit, Vanhat, PSU, oma ikäluokka, oma treeniryhmä tai kaikki. Lisäksi verkkoon voi ottaa toisen pelaajan, ryhmän parhaan (kärkikolmikon keskiarvo) tai pelaajan oman aiemman kauden. Tulos: viimeisin tai paras. Hämähäkkiverkossa ominaisuudet (testien keskiarvo), kokonaisindeksi = ominaisuuksien keskiarvo, jotta monta lyöntitestiä ei ratkaise yksin. Testiprofiilissa jokainen testi palkkina keskiviivasta. Mukana tulokset 24 kk ajalta; yli 12 kk vanha tulos himmeänä, ≈ = vertailuryhmässä alle 8 tulosta, alle 3 tulosta = ei vertailukelpoinen. Vain ryhmän yhteiset testit vertautuvat (esim. junioria MSU:hun)."],
      ["Pelaaja-analyysi: kuka tarvitsee huomiota", "Avattava osio Pelaaja-analyysin ylimpänä: klikkaa otsikkoa, niin signaalit lasketaan ja lista aukeaa (pysyy auki, kunnes suljet). Punainen pallo nimen edessä = tarvitsee huomiota nyt: vähintään kaksi punaista signaalia tai punainen kuorma. Joukkueen pelaajat liikennevaloin (punainen = huomio nyt, keltainen = seuraa, vihreä = kunnossa, harmaa = ei vielä dataa tai odottaa testiä); eniten huomiota tarvitsevat ylimpänä. Signaalit: Läsnäolo (juniorit: ryhmätreenit 4 vk Nimenhuudon mukaan; alle 60 % punainen) tai miehillä Suunnitelma (oman Treenikeskus-suunnitelman päivistä tehtyjä 4 vk; alle 60 % punainen), Kuorma (7 pv vs. oma 4 vk taso kuten Viikkokoosteessa; yli 1,8 tai yli 1,5 ilman lepopäivää punainen), Kirjaukset (viimeisin oma kirjaus; yli 14 pv punainen), Tavoitteet (aikataulussa vai jäljessä; takaraja ohi = punainen, ei tulosta asettamisen jälkeen = odottaa testiä), Lyöntimissio (alle 60 % tasaisesta tahdista punainen, alle 90 % keltainen) ja Testikehitys (viimeisin vs. edellinen tulos; todellinen muutos vähintään 0,2 × ryhmän hajonta; punainen, jos heikentyneitä vähintään 3 ja kaksi kertaa parantuneiden määrä). Lisäksi 🤒 sairauspäivät 2 vk ja milloin pelaajaa on viimeksi huomioitu."],
      ["Pelaajan syväsukellus", "Klikkaa pelaajaa: sanallinen analyysi (taso ryhmässä, vahvuus ja kehityskohde ominaisuusryhmittäin – nopeus, fysiikka, heitto- ja lyöntivoima, lajitaito – ja harjoittelun painopiste, vahvimmat ja heikoimmat testit, testikehitys ja signaalien huomiot), kuorma 12 viikolta, tavoitteet, lyöntimissiot ja testimuutokset. Napit: Kokonaisvertailu, Testikäyrät ja Pelaajan Keskus. Sanallinen analyysi näkyy myös kokonaisvertailussa valitulla vertailuryhmällä."],
    ] },
  { id: "treenikeskus", nimi: "Treenikeskus", linkki: "#/treenikeskus",
    mita: "Miesten pelaajien (MSU) ja haastajaryhmän oma treenaamisen keskus (26.11.2026): oma viikko ja tulevat viikot, omat ohjelmat, toteutuneet treenit, sairauspäivät ja yksityiset huomiot. Valikossa Oma harjoittelu → Treenikeskus, puhelimella alapalkin Treeni.",
    kohdat: [
      ["Viikko", "Viikon jokainen päivä: suunnitellut treenit (oma ohjelma, valmennuksen ohjelma tai yhteinen MSU-ohjelma) ja toteutuneet. ◀ ▶ selaa viikkoja eteen- ja taaksepäin. Kirjaa kuittaa suunnitellun tehdyksi (miesten yhteisissä treeneissä Olin poissa ja oma rasitus, kuten Oma Keskuksessa); jos teit jotain muuta, vaihda treeni, kesto ja rasitus. Muokkaa toimii myös jälkikäteen. + Treeni lisää päivälle treenin, 🤒 merkitsee sairauden (päivä tai jakso) ja 🔒 kirjoittaa oman huomion."],
      ["Rakenna ohjelma", "Ylimpänä omat ohjelmasi. Ohjelma kootaan liikkeistä: valitse kategoria pomppuvalikosta (esim. Alavartalon voima, Nopeus ja juoksu, Hyppelyt, Omat liikkeet), lisää liikkeet ja muokkaa sarjat, toistot ja huomio omiksesi. Anna ohjelmalle nimi, tyyppi (kuormaa varten), kesto ja rasitus ja tallenna. Omia liikkeitä voi luoda (+ Luo oma liike). Valmennuksen liikelistan muokkaa valmennus. Haastajaryhmällä myös valmennuksen valmiit ohjelmat, jotka voi kopioida pohjaksi. Ohjelmatiedostot: lataa Word-, Excel- tai PDF-ohjelmasi; se tallentuu valmennuksen Driveen nimelläsi."],
      ["Suunnittele viikot", "Valitse ohjelmat viikonpäiville, kesto ja rasitus, anna suunnitelmalle nimi ja voimassaoloaika – viikot täyttyvät automaattisesti. Suunnitelmat-listassa voimassaoloaikaa voi muuttaa tai suunnitelman poistaa: tulevat tekemättömät treenit poistuvat, tehdyt kirjaukset jäävät. Seuraan yhteistä viikko-ohjelmaa: valitse jakso, jolloin treenaat valmennuksen yhteisen ohjelman mukaan (Kouvolassa)."],
      ["Oma Keskus", "Oma Keskuksen yläosassa näkyvät Treenikeskuksen tämä ja ensi viikko: suunnitellut treenit päivittäin, ✓ tehdyt ja 🤒 sairauspäivät."],
      ["Asetukset", "Oma rasitusasteikko (1–5 tai 1–10) ja sen värit. Taustalla arvo tallennetaan aina 1–10-asteikolle, jotta valmennus voi verrata ja kuorma laskea yhtenäisesti (1–5: 1 → 2, 2 → 4, 3 → 6, 4 → 8, 5 → 10). Omat liikkeet: luomasi liikkeet."],
      ["Kuka näkee mitä", "Ohjelmat, treenit, rasitukset ja sairauspäivät näkevät pelaaja itse ja valmennus. Toiset pelaajat eivät näe niitä. 🔒-huomiot ja sairauden lisätieto näkyvät vain pelaajalle itselleen – ei valmennukselle, ylläpitäjälle eikä Jarvisin koosteisiin."],
      ["Valmentajalle", "Valitse pelaaja. Näet hänen viikkonsa ja ohjelmansa ja voit rakentaa hänelle ohjelman (näkyy merkinnällä valmennus; pelaaja ei voi poistaa sitä). Tehdyt treenit näkyvät myös pelaajan Oma Keskuksen kuormassa. MSU ei ole sunnuntain viikkoraportissa."],
    ] },
  { id: "treenit", nimi: "Treenipäiväkirja", linkki: "#/treenit",
    mita: "Pelaajan omatoimisten treenien nopea kirjaus omasta valikosta (1.11.2026), lyöntipäiväkirjan tapaan. Puhelimella alapalkissa Treeni.",
    kohdat: [
      ["Treenin valinta", "Isot painikkeet ryhmittäin: Voimat, Juoksut ja Lisäosat (valmennuksen ohjelmat) sekä omatoiminen laji ja kunto. Ylimpänä viimeksi tehdyt. Painikkeessa näkyy ohjelman tyypillinen kesto."],
      ["Henkilökohtaiset ohjelmat", "Valmennus voi tehdä pelaajalle omat ohjelmat (25.11.2026, ensimmäisenä Elmeri Lieto). Ne näkyvät vain pelaajalle itselleen ja valmennukselle, ylimpänä otsikolla Sinun ohjelmasi (valmennus), ja kirjataan kuten muutkin treenit. Valmennuksen kalenterin päivät näkyvät Oma Keskus → Viikon ohjelma -kortissa. Uudet ohjelmat lisää Jarvis: lähetä ohjelmatiedosto ja kalenteri."],
      ["Kirjaus", "Valinta avaa lomakkeen: kesto (−/+15), lajin määrät (esim. tolppasyötöt, matalat, muut) tai lenkillä ja pyöräilyllä matka km, päivä (tänään, eilen, toissapäivänä tai muu enintään 2 viikkoa taaksepäin). Näytä ohjelma avaa ohjelman sisällön, esimerkiksi punttisalilla."],
      ["Valmentajalle", "Valmentaja näkee Treenipäiväkirjan valikossa ja valitsee pelaajan: pelaajan kirjaukset ja yhteenveto (vain luku). Viikon ohjelmaa annetaan pelaajan omassa Keskuksessa kohdasta + Lisää harjoite."],
      ["Yhteenveto ja historia", "Yläosassa treenit ja minuutit tällä viikolla sekä treenit 4 viikossa. Alla viimeisimmät kirjaukset; viimeisen 2 viikon kirjauksia voi poistaa. Kirjaukset näkyvät oman Keskuksen Viikkonissa ja kuorma-arviossa sekä valmentajan viikkokoosteessa."],
    ] },
  { id: "lyonnit", nimi: "Lyöntipäiväkirja", linkki: "#/lyonnit",
    mita: "Pelaajan oma lyöntipäiväkirja. Pelaaja asettaa missiot ja kirjaa lyöntiensä määrän lajeittain, löi hän yhteisissä treeneissä tai omalla ajalla. Valmentajat näkevät Seuranta-välilehdellä kaikkien edistymisen, mutta eivät muokkaa.",
    kohdat: [
      ["Missio", "Laji, tavoitemäärä ja aikaväli, esim. 2000 lyöntiä pieneen 2-rajaan 31.3. mennessä. Mission edistymiseen lasketaan saman lajin kirjaukset mission aikaväliltä. Kovat- ja Pienet-missioon lasketaan myös tarkemmat lajit samalla jaolla kuin viikkopylväissä: pienet = näpy, ohitus, pieni 1-raja ja pieni 2-raja, kaikki muut ovat kovia (18.11.2026)."],
      ["Iso luku / tavoite ja %", "Tehdyt lyönnit / tavoite ja osuus tavoitteesta."],
      ["Edellä / jäljessä aikataulusta", "Tehdyt lyönnit verrattuna tasaiseen tahtiin: tavoite × (kuluneet päivät / mission päivät). Esim. puolivälissä 2000 lyönnin missiota tasainen tahti on 1000."],
      ["Tahti 4 vk", "Lajin lyönnit viimeisen neljän viikon aikana jaettuna neljällä (lyhyemmässä missiossa kuluneilla viikoilla)."],
      ["Tarvitaan /vk", "Jäljellä oleva määrä jaettuna jäljellä olevilla viikoilla. Jos tahti 4 vk on suurempi, tavoite täyttyy nykymenolla."],
      ["Kertymäkäyrä", "Oranssi porrasviiva = kertyneet lyönnit päivittäin, katkoviiva = tasainen tahti alusta tavoitteeseen, pystyviiva = tänään."],
      ["Tällä viikolla / missioiden aikana", "Kaikki kirjatut lyönnit maanantaista alkaen / aikaisimman aktiivisen mission alusta."],
      ["Lyönnit viikoittain", "12 viikkoa, kaikki lajit yhteensä. Vie hiiri pylvään päälle nähdäksesi lajit."],
      ["Lyöntilajit", "Pieni 1-raja, Pieni 2-raja, Keskipieni, Ohitus, Rajakova 1-raja, Rajakova 2-raja, Kumura, Saumaveto, Ilmasauma, Viistari/pystäri, Koppi sekä tarvittaessa Muu laji."],
      ["Seuranta", "Pelaajat, missiot, edistyminen, aikataulu (+/− lyöntiä), lyönnit 4 viikossa ja viimeisin kirjauspäivä. Nimestä aukeaa pelaajan päiväkirja vain luku -tilassa. Alla valitun ryhmän lyöntityypit."],
      ["Lyöntityypit", "Kooste lyönneistä lajeittain (4.12.2026), vaikka lajille ei olisi missiota: Kovat ja Pienet ja näpyt samalla jaolla kuin missioissa (pienet = Pienet, Näpy, Ohitus, Pieni 1- ja 2-raja; kaikki muu on kovaa). Lajin määrä, osuus kaikista lyönneistä ja palkki. Yleiset Kovat- ja Pienet-kirjaukset näkyvät himmeinä merkinnällä erittelemättä; ”lajeittain eritelty %” kertoo, kuinka suuri osa lyönneistä on kirjattu tarkalla lajilla. Jakso: 4 viikkoa, 12 viikkoa tai kaikki. Pelaajalla oma päiväkirjassa, valmennuksella myös koko ryhmälle Seurannassa."],
    ] },
];

const LYHENTEET = [
  { ryhma: "Tilastot (pesistulokset.fi)", rivit: [
    ["O", "Ottelut"], ["K", "Kunnarit: lyöjä pääsee omalla lyönnillään kolmospesälle ilman polttoyrityksiä välipesille"],
    ["L", "Lyödyt: lyönnillä kotiin tuodut muut etenijät"], ["K+L", "Kunnarit ja lyödyt, esim. 2+17"],
    ["T", "Tuodut: pelaaja itse juoksi kotiin"], ["YHT", "K + L + T"],
    ["KL", "Onnistuneet kärkilyönnit"], ["KLY", "Kärkilyöntiyritykset"], ["KL%", "Kärkilyöntiprosentti = KL / KLY"],
    ["KL0 / KL%0", "0-tilanne: lyöjä pyrkii kentälle etenijäksi (kentälle pääsy)"],
    ["KL1 / KL%1", "Kärkilyönti 1. pesältä eli 1-tilanteen purku"], ["KL2 / KL%2", "Kärkilyönti 2. pesältä eli 2-tilanteen purku"],
    ["KL3 / KL%3", "Kärkilyönti 3. pesältä eli kotiutus"],
    ["Lähtöpesä", "Pesä, jolla kärkietenijä seisoo lyöntihetkellä. Numerointi viittaa aina siihen."] ] },
  { ryhma: "Tilanteet", rivit: [
    ["0-tilanne", "Kenttäpesillä ei ketään"], ["1-tilanne", "Kärkietenijä ykkösellä"], ["2-tilanne", "Kärkietenijä kakkosella (myös 1–2)"],
    ["Takatilanne", "Etenijä kolmosella (3, 1–3, 2–3, ajolähtö 1–2–3, kotiutus)"], ["Ajolähtö", "Kaikki pesät täynnä, etenijät lähtevät syötöstä"],
    ["Kotiutuskilpailu", "Tasatilanteen ratkaisu: etenijä kolmosella, kolme lyöntiä kotiuttaa"], ["Palot", "Vuoron palot 0–2"] ] },
  { ryhma: "Pelipaikat", rivit: [
    ["L", "Lukkari"], ["S", "Sieppari"], ["1V / 2V / 3V", "Ykkös-, kakkos- ja kolmosvahti"],
    ["2P / 3P", "Kakkos- ja kolmospolttaja"], ["2K / 3K", "2- ja 3-koppari"], ["Ly / E1", "Pelikirjassa vastustajan lyöjä ja etenijä (sininen)"] ] },
  { ryhma: "Lyönnit ja tulokset", rivit: [
    ["Kumura", "Kaarevan lentoradan lyönti"], ["Viistari / pystäri", "Viistomaila- / pystymailalyönti"], ["Sauma", "Lyönti kahden ulkopelaajan väliseen saumaan"],
    ["Onnistui / ei / palo / haava", "Lyönnin lopputulos kirjauksessa: kärkietenijä eteni / ei edennyt / paloi / haavoittui"] ] },
  { ryhma: "Merkinnät", rivit: [
    ["Vahvistettu / koonti / huhu", "Tiedon varmuus siirtomarkkinoilla"], ["Esimerkki", "Pelikirjan esimerkkikuvio, muokkaa vapaasti"],
    ["●", "Pelikirjassa: kuviossa tallentamattomia muutoksia"], ["Suuntaa-antava", "Pieni otos. Juoksuodotuksessa alle 60 lyöntivuoroa, testeissä alle 5 pelaajaa, lyöjävertailuissa alle 10 yritystä"] ] },
];

export async function nayta(main, osio) {
  // tarkkailija näkee vain omaa työtään koskevat ohjesivut (25.11.2026)
  const SIVUT_N = tila.tarkkailija ? SIVUT.filter((s) => ["tarkkailija", "vastustajat", "kortti", "korjaamo"].includes(s.id)).map((s) => ({ ...s, linkki: s.id === "korjaamo" ? s.linkki : s.id === "kortti" ? `#/kortti/${tila.tarkkailijaJoukkue}` : `#/muistio/${tila.tarkkailijaJoukkue}/yleiskuva` })) : SIVUT;
  const sisalto = SIVUT_N.map((s) => `<section class="oh-sivu" id="oh-${s.id}" data-haku="${esc((s.nimi + " " + s.mita + " " + s.kohdat.flat().join(" ")).toLowerCase())}">
      <div class="oh-paa"><h2>${esc(s.nimi)}</h2><a class="btn oh-avaa" href="${s.linkki}">Avaa sivu</a></div>
      <p class="oh-mita">${esc(s.mita)}</p>
      <dl class="oh-lista">${s.kohdat.map(([t, x]) => `<div data-haku="${esc((t + " " + x).toLowerCase())}"><dt>${esc(t)}</dt><dd>${esc(x)}</dd></div>`).join("")}</dl>
    </section>`).join("");
  const lyh = `<section class="oh-sivu" id="oh-lyhenteet" data-haku="lyhenteet"><div class="oh-paa"><h2>Lyhenteet ja termit</h2></div>
    ${LYHENTEET.map((g) => `<div class="oh-ryhma"><h3>${esc(g.ryhma)}</h3><dl class="oh-lista oh-lyh">${g.rivit.map(([t, x]) => `<div data-haku="${esc((t + " " + x).toLowerCase())}"><dt>${esc(t)}</dt><dd>${esc(x)}</dd></div>`).join("")}</dl></div>`).join("")}</section>`;

  main.innerHTML = `
    <h1>Ohje</h1>
    <p class="ingressi">Mitä Keskuksessa on ja mitä luvut tarkoittavat, sivu kerrallaan. Termit pesistulokset.fi:n mukaan.</p>
    <div class="oh-runko">
      <nav class="oh-sisallys" aria-label="Ohjeen sisällys">
        <input type="search" id="oh-haku" placeholder="Hae termiä, esim. KL% tai tahti" aria-label="Hae ohjeesta">
        ${[...SIVUT_N, { id: "lyhenteet", nimi: "Lyhenteet ja termit" }].map((s) => `<a href="#/ohje/${s.id}" data-oh="${s.id}">${esc(s.nimi)}</a>`).join("")}
      </nav>
      <div class="oh-sisalto">${sisalto}${lyh}<p class="tyhja" id="oh-eitulos" hidden>Ei osumia.</p></div>
    </div>`;

  const haku = $("#oh-haku");
  haku.oninput = () => {
    const q = haku.value.trim().toLowerCase();
    let osumia = 0;
    $$(".oh-sivu").forEach((s) => {
      const rivit = $$("[data-haku]", s);
      let n = 0;
      rivit.forEach((r) => { const ok = !q || r.dataset.haku.includes(q); r.hidden = !ok; n += ok; });
      const ok = !q || n > 0 || s.dataset.haku.includes(q);
      if (q && n === 0 && ok) rivit.forEach((r) => (r.hidden = false));
      s.hidden = !ok; osumia += ok;
      $$(".oh-ryhma", s).forEach((g) => (g.hidden = !!q && $$("dl > div", g).every((r) => r.hidden)));
    });
    $("#oh-eitulos").hidden = osumia > 0;
  };
  const kohde = osio && document.getElementById("oh-" + osio);
  $$("[data-oh]").forEach((a) => a.setAttribute("aria-current", a.dataset.oh === osio ? "true" : "false"));
  if (kohde) kohde.scrollIntoView({ block: "start" });
}
