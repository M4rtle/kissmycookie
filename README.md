# Kiss My Cookie

Statische website voor Kiss My Cookie. De publiceerbare bestanden staan in `site/`.
De publieke website heeft geen buildstap nodig. De wishlist gebruikt Cloudflare
Pages Functions en D1; de overige pagina's en bestanden blijven statisch.

The 'Milka' vervangt de publieke Surprise-aankondiging. De bestaande productcode
`macaron:surprise` blijft behouden voor wensen, selecties, bestellingen en recepten.
De collectiekaart onthult de macaron met een opgelichte stolp zodra de kaart in
beeld komt. Bij de productdetails kan de bezoeker de onthulling herhalen; met
verminderde beweging verschijnt het product direct. De productvoorstelling,
open vulling en 3D-materialen volgen de aangeleverde productfoto's. De echte foto's
staan bij **Product**. Nieuwe teksten zijn beschikbaar in NL, EN en FR.
Controle: `node tests/milka-ui.mjs` met Playwright beschikbaar via `NODE_PATH`.

De onthulling gebruikt een vrijstaande fotorealistische metalen stolp
(`assets/products/patisserie-cloche.webp`) met een rustige verticale lift en
zachte overgang. `milka-reveal.js` deelt de animatie tussen alle drie de weergaven,
wacht op geladen beelden en herstelt het product bij onderbreken, snel herhalen
of overschakelen naar verminderde beweging.

De aparte WhatsApp-deelpagina staat op `/milka` (`site/milka.html`). De pagina
bevat de onthulling, een eigen statisch linkvoorbeeld en een knop naar
`/#voorbestellen`. Een optionele `?bakronde=...` blijft behouden in de
voorbestellink en de gekopieerde deellink. Zonder ronde verwijst de knop naar
de huidige voorbestelflow; de pagina belooft geen beschikbaarheid buiten de
gepubliceerde selectie. Linktitel en afbeelding staan in de HTML voor WhatsApp.

## Talen en lokale controle

De website en privacypagina zijn beschikbaar in Nederlands, Engels en Frans.
Bij het eerste bezoek wordt de eerste ondersteunde taal uit de browservoorkeuren
gebruikt; zonder ondersteunde taal wordt Nederlands gekozen. De knoppen NL / EN /
FR wisselen direct van taal. Een expliciete keuze wordt lokaal bewaard onder
`kissmycookie.language` en krijgt bij volgende bezoeken voorrang. Als de browser
opslag blokkeert, blijft wisselen op de huidige pagina mogelijk.

Alle teksten, productgegevens, afbeeldingsbeschrijvingen, toegankelijkheidslabels
en paginametadata staan in `site/i18n-data.js`; de wishlist vult de catalogus aan
via `site/wishlist-copy.js`. De gemarkeerde HTML-elementen
worden vertaald door `site/i18n.js`; de interactieve onderdelen gebruiken dezelfde
catalogus. Nieuwe teksten moeten in alle drie de talen worden toegevoegd.
Merk- en collectienamen blijven herkenbaar. De site gebruikt hiervoor geen externe
vertaaldienst. Zonder JavaScript blijft de Nederlandse basispagina beschikbaar.

Start de lokale website met `Start preview.cmd` of met `node preview.cjs` vanuit
de repositoryroot en bezoek `http://127.0.0.1:4173`. Deze preview bevat ook de
lokale wishlist-API, zodat de bakrondebalk zichtbaar is. Gebruik de tijdelijke
beheerlink uit de terminal om lokale bakrondes aan te passen. De scripts voor lokale
browsercontroles staan buiten de gepubliceerde `site/`-map.

## Cloudflare Pages via GitHub

- GitHub-plan: Free; gebruik een privérepository.
- Cloudflare Pages-plan: Free.
- Production branch: `main`.
- Framework preset: `None`.
- Build command: leeg laten.
- Build output directory: `site`.
- Root directory: standaardwaarde (repositoryroot).

Wijzigingen op de productiebranch worden automatisch gepubliceerd door de
Cloudflare Pages Git-integratie. GitHub Actions is hiervoor niet nodig.

Test eerst op het toegewezen `pages.dev`-adres. Koppel daarna `kissmycookie.be`
en `www.kissmycookie.be`. Controleer en behoud bestaande e-mailrecords voordat
de nameservers bij GoDaddy worden gewijzigd.

Bronmateriaal, lokale previews, archieven en controlebeelden worden via
`.gitignore` buiten de repository gehouden.

## Wishlist en opvolgmodule

Bezoekers kunnen per product hun interesse voor de volgende bakronde aangeven.
Macarons en sweets tellen afzonderlijk mee, ook als ze dezelfde smaaknaam hebben.
Een browser telt per product en bakronde eenmaal mee. Opnieuw klikken trekt de
voorkeur in. Dit zijn interessecijfers, geen bestellingen of productieaantallen.
Andere toestellen, gewiste browseropslag of geautomatiseerd stemmen kunnen opnieuw
meetellen: dit is geen fraudebestendige stemming.

De module op `/opvolging` beheert bakrondes, productvoorkeuren, selecties en voorraad.
Je kunt meerdere toekomstige rondes aanmaken met een naam, begindatum en inclusieve
einddatum. Iedere ronde bewaart eigen stemmen, selectie en voorraad. Een nieuwe
ronde aanmaken sluit andere rondes niet af. Datums en de aankondiging op de website
komen nu uit dit beheer; aanpassen van JavaScript is niet meer nodig.

De statussen zijn **Gepland**, **Aan het bakken**, **Bakken klaar / voorraadverkoop**
en **Afgesloten**. De kalender bepaalt wanneer de bakweek loopt en wanneer de
bakperiode afgelopen is; dit zegt niet welke producten daadwerkelijk gebakken zijn.
Na de einddatum blijft alleen expliciet gemarkeerde voorraad beschikbaar. Met de
status voorraadverkoop kun je het bakken ook eerder beëindigen. Afsluiten verbergt
die ronde en haar voorraad op de website, maar bewaart de gegevens in het beheer.
De status kan later opnieuw worden aangepast.

De website toont eerst een lopende ronde, anders de eerstvolgende geplande ronde.
Bij overlappende rondes heeft de vroegste begindatum voorrang. Beschikbare voorraad
uit andere rondes wordt daarnaast getoond. Zonder lopende/toekomstige
ronde wordt een ronde met resterende voorraad aangekondigd. De wishlist telt
voor de aangekondigde lopende/toekomstige ronde; tijdens alleen voorraadverkoop
is stemmen uitgeschakeld.

In het productoverzicht vink je de definitieve **bakselectie** aan en kies je
**Selectie publiceren**. Pas dan krijgen de gekozen macarons en sweets op de
website en in de productdetails het label **Geselecteerd voor de volgende bakronde**,
of **Geselecteerd voor deze bakronde** tijdens de bakweek. De aankondiging
toont automatisch dat de selectie bepaald is.
Een aparte sectie onder de bakrondeaankondiging toont alle geselecteerde macarons
en sweets met hun productdetails na een klik. De link in de aankondiging springt
naar deze selectie. Zonder gepubliceerde selectie blijft deze sectie verborgen.
De website haalt wijzigingen bij openen, terugkeren en elke minuut op.
Na publicatie verschijnt in het beheer **Deel de bakselectie** met een openbare
link en een aanpasbaar WhatsApp-bericht met datums en de gepubliceerde producten.
Kopieer het bericht of de link, of open WhatsApp en kies zelf je groep.
De gedeelde link opent een compacte pagina met de bakselectie, meteen gevolgd
door het voorbestelformulier. Onderaan staat een link naar de volledige website.
Dit geldt ook voor eerder gedeelde links met `?bakronde=...`; de gewone homepage
blijft volledig beschikbaar.
De link bevat alleen de bakronde-ID en blijft naar die ronde verwijzen;
een ingetrokken, afgelopen of afgesloten selectie toont een melding.
Tijdens niet-opgeslagen wijzigingen is delen verborgen.
Publiceer een lege selectie om de beslissing
in te trekken. Ongepubliceerde wijzigingen blijven tijdens automatische verversing
staan; gelijktijdige wijzigingen op een ander toestel worden niet overschreven.
Nieuwe rondes starten zonder selectie. De selectie kan voor toekomstige en lopende
rondes aangepast worden; na beëindiging blijft deze ter inzage bewaard.

Onder **Voorraad beheren** kun je per geselecteerd product beschikbaarheid en
optioneel een geheel aantal (0–100000) invoeren. Leeg betekent onbekend, 0 is
uitverkocht. Een positief aantal maakt een product nooit automatisch beschikbaar.
Vink **Gebakken en beschikbaar** pas aan als dat product werkelijk klaar is voor
verkoop. Dit kan per product tijdens de bakweek: andere producten blijven alleen
geselecteerd. Zelfs een toekomstige datum, het begin/einde van de bakweek of de
status voorraadverkoop zetten deze aanduiding nooit vanzelf aan. Het vinkje maakt
het product expliciet beschikbaar, ook als het al vóór de geplande datum klaar is.
De website toont voorraad in het voorbestelformulier en bij de bakrondeselectie
(ook via de deelbare link): **Nog 12 op voorraad**,
de telling min de open voorbestellingen. Onder de 10 valt dat op als **Laatste 8
stuks**; is alles gereserveerd, dan verdwijnt de aanduiding. Zonder telling staat er
**Nog op voorraad**. De gewone
productcollectie toont nooit voorraad. Het vinkje
uitzetten verbergt beschikbaarheid maar bewaart de interne telling; 0 schakelt
beschikbaarheid uit.
Een product met geregistreerde voorraad blijft beheerbaar als je het later uit de
selectie haalt. Handmatige tellingen blijven mogelijk. Het tabblad **Orders**
vermindert de voorraad automatisch bij het opslaan van een bestelling.

Sla iedere sectie op voordat je een andere bewerkt. Niet-opgeslagen wijzigingen
blokkeren verversen en wisselen van ronde; gelijktijdige wijzigingen vanaf een
ander toestel geven een conflict in plaats van stilzwijgend tellingen te vervangen.

Voer bij een bestaande database vóór het publiceren van deze uitbreiding ook uit:

```powershell
npx wrangler d1 execute kissmycookie-wishlist --remote --file=migrations/0002_bake_selection.sql
npx wrangler d1 execute kissmycookie-wishlist --remote --file=migrations/0003_round_management.sql
```

### Eenmalige Cloudflare-configuratie

### Dozenvoorraad

Onder **Voorraad > Dozenvoorraad** staat de gedeelde voorraad lege dozen voor alle
bakrondes: 15 × 15 × 5, 15 × 15 × 8, 19 × 19 × 5, 19 × 19 × 8, 21 × 21 × 5,
21 × 21 × 8 en 21 × 21 × 10 cm. Het doorgestreepte formaat is niet opgenomen.
Voorraad en geteste macaroncapaciteit starten onbekend; leeg is onbekend en 0 is
geen voorraad of geen capaciteit. Capaciteiten moeten fysiek bevestigd worden,
inclusief eventuele lagen en tussenleggers. Afmetingen alleen bewijzen geen pasvorm.

Iedere macaronorder stelt het kleinste passende formaat voor dat op voorraad is;
de overige formaten met voldoende bevestigde capaciteit staan onder **Andere doos**. De gemeten capaciteiten 9 (15 × 15 × 5), 18 (15 × 15 × 8), 16 (19 × 19 × 5) en 32 (19 × 19 × 8) worden
éénmalig ingevuld waar nog niets stond. Ook zonder getelde voorraad verschijnt een
suggestie; afboeken kan pas na een telling. Past een order niet in één doos, dan stelt de tool combinaties voor, met getelde
voorraad eerst en zo weinig mogelijk dozen (bijvoorbeeld 16 + 9 voor 20 macarons).
Een combinatie wordt in één keer afgeboekt en teruggezet. Bij een gemengde order tellen
alleen de macarons mee; voor sweets kies je zelf een doos. **Doos gebruiken** boekt één doos af en bewaart het
gebruik bij die order; herhalen boekt niet opnieuw af. **Doos terugzetten** telt
een herbruikbare doos opnieuw bij. Annuleren zet de doos niet vanzelf terug:
controleer eerst of ze nog bruikbaar is. Reeds geboekte dozen blijven zichtbaar.
Sweets en gemengde inhoud vragen voorlopig een handmatige pascontrole; hiervoor
wordt geen automatische pasvorm beloofd. Handmatige voorraadtellingen blijven mogelijk.
De voorraad is privé en revisiebeveiligd, ook tussen verschillende bakrondes.
De tabel wordt bij de eerste beheeractie automatisch aangemaakt; geen aparte
migratie nodig. Controle: `node --test tests/packaging.test.mjs`.

### Orders en labels (uitbreiding november 2026)

Onder het bedrag van elke actieve bestelling staat een compact betaalstatuslabel.
Klik op **Nog te betalen** om de order als **Betaald** te markeren, of klik nogmaals
om dit terug te zetten. Het orderfilter bevat beide betaalstatussen. Bestaande en
nieuwe orders starten als nog te betalen; de status blijft behouden bij aanpassen
en klaarzetten. Dit registreert de betaling per bestelling, zonder voorraadwijziging.
De status is privé en kan in afgesloten bakrondes alleen worden bekeken.

In **Orders** kun je klantlabels aanvinken of alle zichtbare labels samen afdrukken.
Zoekopdracht en filter bepalen welke labels zichtbaar zijn; geannuleerde orders
worden overgeslagen. De labels openen samen in één venster. **Browser / PDF**
verstuurt ze als één opdracht, met één pagina van 62 mm breed per label; daarbij
moet de driver na iedere pagina afsnijden (schaal 100%, geen kop- of voettekst).
**Afdrukken met Brother** verstuurt na één klik elk label afzonderlijk via b-PAC,
met automatische lengte en afsnijden per label.

Zodra alle labels naar Brother verzonden zijn, worden de orders vanzelf als
afgedrukt gemarkeerd. Bevestig na **Browser / PDF** zelf één keer **Labels zijn
afgedrukt**. Laat in beide gevallen het orderoverzicht open. De browser kan de fysieke
afdruk en het snijmechanisme niet controleren. De status wordt bij de orders
opgeslagen en blijft zichtbaar op andere toestellen. Opnieuw afdrukken blijft
mogelijk. Een gewijzigde klantnaam of gewijzigde artikelen wissen de oude
afdrukindicatie. Een verouderd labelvenster kan een gewijzigde order niet als
afgedrukt markeren. Er is geen nieuwe databasemigratie nodig.

Controle: `node --test tests/orders.test.mjs tests/public-preorders.test.mjs` en
`node tests/batch-labels-ui.mjs` (Playwright beschikbaar via `NODE_PATH`).

De opvolgapp heeft afzonderlijke tabbladen **Bakronde**, **Voorraad** en **Orders**.
De rondekeuze geldt voor alle tabbladen. Orders bevatten een klantnaam, automatisch
ordernummer en artikelen met aantallen en stukprijzen in euro. De totaalprijs wordt
uit de regels berekend; bedragen worden in gehele eurocenten opgeslagen.

Nieuwe orders starten als **Voorbestelling**: klant, artikelen, aantallen en prijzen
kunnen al vóór het bakken worden vastgelegd, zonder voorraad te wijzigen.
Het overzicht **Openstaande voorbestellingen** telt de benodigde stuks per product
in de gekozen bakronde. Geannuleerde orders tellen niet mee.
Klik bij een klaargemaakte voorbestelling op **Order klaar** en bevestig om de
getelde voorraad één keer af te trekken. De order toont daarna **Order klaar** en
valt onder **Uit voorraad**. Bij onvoldoende voorraad blijft de
voorbestelling behouden. Voorbestellingen kunnen ook worden aangepast of geannuleerd
zonder voorraadmutatie. Labels en CSV zijn voor beide types beschikbaar.
Bestaande orders blijven voorraadorders; er is geen nieuwe databasemigratie nodig.

Het orderoverzicht groepeert klanten apart onder **Nog te verwerken** (voorbestellingen)
en **Klaar** (voorraadorders). Beide blokken hebben een teller en een lege toestand.
Geannuleerde bestellingen staan apart onderaan. Zoeken en filteren werken over alle
blokken; de nummering per klant blijft over de actieve bestellingen heen behouden.
Klantnamen worden in het beheer, de labels en de CSV uniform weergegeven met
beginhoofdletters en enkele spaties, ook voor bestaande orders. Accenten,
koppeltekens en apostroffen blijven behouden; de oorspronkelijke website-invoer
blijft opgeslagen voor het herkennen van herhaalde inzendingen.

Bezoekers kunnen onder **Voorbestellen** op de website hun naam en aantallen
doorgeven, uitsluitend voor de gepubliceerde selectie van een geplande of lopende
bakronde. Gedeelde bakrondelinks houden hun eigen ronde aan. Zonder gepubliceerde
selectie of na beëindiging is het formulier uitgeschakeld. De server controleert
de selectie bij zowel de prijsinschatting als de inzending.
De gebruiker ziet alleen een totale **prijsinschatting**, geen catalogusprijzen:
macarons €2/stuk; brownies en pecan pie €4/portie van circa 7 × 7 cm.
Voor andere sweets zonder vastgelegde prijs verwijst de inschatting naar WhatsApp.
De prijzen worden op de server bepaald; meegestuurde prijzen worden genegeerd.
Website-aanvragen verschijnen als **Voorbestelling · Via website**, met de
inschatting of **Prijs nog aan te vullen**, en tellen mee in de producttotalen.
Ze wijzigen geen voorraad en sturen geen automatische bestelbevestiging.
Opslaan door de beheerder legt de ingegeven prijzen vast.
De API begrenst inzendingen op 100 stuks per product, 300 per aanvraag, 20 nieuwe
website-aanvragen per minuut per ronde en 500 website-aanvragen per ronde.
Een honeypot, strikte herkomstcontrole en herhaalveilige inzending-ID beperken
ongewenste of dubbele inzendingen. De ontvangstmelding bevat geen klant- of orderdata.
`POST /api/wishlist/estimate` geeft uitsluitend het geschatte totaal terug;
`POST /api/wishlist/preorders` bewaart de aanvraag atomair met de beheerrevisie.
Publieke GET-endpoints tonen nooit namen, orders, individuele prijzen of aantallen.

Voor **Uit voorraad** kan alleen getelde, beschikbare voorraad worden besteld.
Onbekende of onvoldoende voorraad blokkeert opslaan. Aanpassen verwerkt het verschil; annuleren zet aantallen
terug en bewaart de geannuleerde order. Orders en voorraad worden samen atomair
opgeslagen. Een gedeelde revisie voorkomt overschrijven vanaf een ander toestel;
opnieuw verzenden van dezelfde opgeslagen order vermindert de voorraad niet opnieuw.
Gesloten rondes zijn alleen leesbaar. Klantnamen, prijzen en aantallen blijven achter
de persoonlijke beheerlink en verschijnen niet in de openbare API.

Voer **vóór publicatie** op de bestaande database uit:

```powershell
npx wrangler d1 execute kissmycookie-wishlist --remote --file=migrations/0004_orders.sql
```

Bij een nieuwe database moet ook deze vierde migratie na 0001–0003 worden uitgevoerd.
De lokale preview en API-tests voeren alle migraties automatisch uit.

Orders van dezelfde klant staan per bakronde onder één klantnaam, met de doosjes
ingesprongen eronder, van oud naar nieuw.
De klant met de recentste bestelling staat bovenaan. Klantnamen worden vergeleken
zonder verschil in hoofdletters, accenten, onzichtbare tekens of extra spaties. Elke actieve bestelling toont
“1 van x bestellingen”; geannuleerde bestellingen tellen niet mee. Dezelfde
indicatie staat op klantlabels, interne labels en in de klantnaam van de Brother-CSV.
De aparte doosjesnummering blijft behouden. Filters veranderen de nummering niet.

Elke actieve order biedt een klantlabel met logo en inhoud, een intern label met
klantnaam, ordernummer en totaalprijs, en een CSV-download voor een P-touch Editor-
sjabloon (kolommen Ordernummer, Klantnaam, Totaal EUR, Artikelen). CSV bevat gegevens,
geen opmaak. Bewaar downloads en afdrukken zorgvuldig: ze bevatten klantgegevens.

Labels openen in een apart venster, met 62 mm breedte en per label een lengte op
basis van de inhoud, ook bij meerdere labels in één afdrukopdracht. De inhoud begint
bovenaan met 4 mm rand; korte labels hebben geen vaste minimumhoogte van 63 mm.
Gebruik op Windows de QL-700 via USB, de juiste Brother-driver en
doorlopende 62 mm-rol, schaal 100%, geen browserkoppen/-voeten en automatisch
afsnijden in de driver. Via het afdrukvenster kan ook een PDF worden opgeslagen.
Een echte proefafdruk is nodig om de papierinstellingen en het snijden te bevestigen.
**Browser / PDF** opent het gewone afdrukvenster. De vaste papierlengte in de
Windows-driver kan daarbij de inhoudsafhankelijke paginamaten overschrijven.

**Afdrukken met Brother** gebruikt de officiële b-PAC Chrome-extensie en de b-PAC
Client Component op de Windows-pc bij de USB-printer. Installatie en proefafdruk:
`site/brother/installatie.html`. Bewaar `site/brother/klantlabel.lbx` op die pc als
`C:\KissMyCookie\klantlabel.lbx`, open het in P-touch en bevestig de QL-700,
doorlopende 62 mm-rol, staand papier en automatische lengte. Laat de meegeleverde
tekstvakopmaak staan. De objectnamen `customer`, `quantity` en `body`
moeten behouden blijven. De exacte printernaam en het sjabloonpad worden
alleen op dit toestel opgeslagen; de website stuurt geen klantgegevens naar Brother.

Klantlabels tonen eerst de artikelen, dan de lijn en daaronder naam, aantallen en
logo. De koppeling verschuift daarvoor de velden `body`, `customer`, `quantity` en
`logo` van het sjabloon; een nieuw sjabloon is niet nodig. De website zet de scheidingslijn als tekstregel (—)
in `body`, omdat b-PAC de getekende lijn uit het sjabloon niet afdrukte. De koppeling opent
het voor ieder label opnieuw, breekt lange artikelnamen af en vergroot het tekstvak
vóór het invullen. De artikeltekst blijft op 10 pt; extra regels vergroten de lengte.
De native afmetingen worden met dezelfde eenheden teruggelezen en gecontroleerd.
Elk label vraagt automatisch afsnijden aan. Andere
labelvensters kunnen dezelfde koppeling niet tegelijkertijd gebruiken. Een fout of
time-out wordt nooit automatisch opnieuw afgedrukt. “Verzonden” bewijst geen fysieke
afdruk, maar telt na een volledige opdracht wel als afgedrukt. Een onderbroken
opdracht markeert niets. Er is geen zelfgebouwde achtergrondservice nodig.

Klantlabels tonen de aantallen macarons en sweets apart, bijvoorbeeld **5 macarons +
4 sweets**. Standaard staat **Apart label per doos** aan: macarons en sweets
apart, en een macaronlabel voor elke geboekte (of anders voorgestelde) doos. Elk
macaronlabel toont alle smaken; de website verdeelt ze niet. Elk deel toont het totaal van de bestelling en bijvoorbeeld
**Deel 1 van 2**. In het labelvenster kan ook **Klantlabel** of **Klantlabel +
aparte labels** gekozen worden. De aparte labels bevatten alleen de macarons of
de sweets, zonder prijzen. Lege categorieën worden niet afgedrukt.

`scripts/build-brother-template.cjs` bouwt het LBX-bestand opnieuw met `sharp` en
`jszip` op `NODE_PATH`. `tests/brother-labels-ui.mjs` controleert de webflow met een
simulatie van het Brother-eventprotocol; `tests/label-model.test.mjs` controleert
de aantallen en categorieën. Die tests bewijzen niet de compatibiliteit met een
fysieke QL-700 of een specifieke P-touch-versie. Controleer kort, lang en daarna
hetzelfde korte label voordat een volledige batch wordt gebruikt.

Bronnen: [Brother webintegratie](https://support.brother.com/g/s/es/htmldoc/dev/bpac_webapplication_eng2.pdf)
en [b-PAC FAQ over automatische lengte](https://support.brother.com/g/s/es/dev/en/bpac/faq/index.html?c=eu_ot&comple=on&lang=en&navi=offall&redirect=on).

Validatie: `node --test tests/*.test.mjs`.

### Basisconfiguratie

Behoud het bestaande Pages-project, de Git-koppeling, de lege build command en
outputmap `site`. Er is geen nieuw hostingplatform of betaald plan nodig.
Zolang de binding ontbreekt, toont de wishlist een melding en blijft stemmen
uitgeschakeld; voorkeuren worden niet als succesvol opgeslagen voorgesteld.

1. Maak in Cloudflare **Storage & databases > D1** een database
   `kissmycookie-wishlist` aan op het Free-plan. Kies bij voorkeur een Europese
   locatie. Dit kan ook via `npx wrangler d1 create kissmycookie-wishlist`.
2. Voer vanuit de repository de migratie uit na `npx wrangler login`:

   ```powershell
   npx wrangler d1 execute kissmycookie-wishlist --remote --file=migrations/0001_wishlist.sql
   npx wrangler d1 execute kissmycookie-wishlist --remote --file=migrations/0002_bake_selection.sql
   npx wrangler d1 execute kissmycookie-wishlist --remote --file=migrations/0003_round_management.sql
   ```

   Voer migraties één keer uit, in deze volgorde. De derde migratie bewaart de
   oorspronkelijke decemberdatums voor de nog open eerste ronde. De SQL kan ook
   via de D1-console worden uitgevoerd. Gebruik voor previews
   een afzonderlijke database om teststemmen uit productie te houden.
3. Open het bestaande **Workers & Pages > Pages-project > Settings > Bindings**.
   Voeg een D1-binding toe met naam **WISHLIST_DB**, gekoppeld aan die database.
4. Genereer lokaal één persoonlijke sleutel:

   ```powershell
   node scripts/create-wishlist-access.mjs https://kissmycookie.be
   ```

   Het script maakt `wishlist-access.txt` buiten `site/`; dit bestand is door
   `.gitignore` uitgesloten. Het overschrijft nooit een bestaand bestand.
   Voeg de waarde uit dit bestand in Cloudflare Pages **Settings > Variables
   and Secrets** toe als **Secret** met naam **WISHLIST_ADMIN_KEY**. Sla de
   sleutel nooit op in Git, HTML, een manifest of een URL-queryparameter.
5. Publiceer de wijzigingen via de bestaande Git-integratie en herpubliceer na
   wijzigingen aan bindings/secrets. De rootmap `functions/`, `migrations/` en
   de nieuwe bestanden in `site/` moeten worden meegepubliceerd in Git.
6. Open de persoonlijke link uit `wishlist-access.txt` op desktop en gsm. De
   sleutel staat achter `#key=` en wordt dus niet in het paginaverzoek naar de
   host verzonden. De pagina bewaart hem lokaal, verwijdert het fragment uit de
   adresbalk en stuurt de sleutel alleen in de Authorization-header naar de API.
   Zonder sleutel blijven beheerdata en beheeracties ontoegankelijk.
7. Desktop: installeer de module via Chrome/Edge; gsm: voeg toe aan beginscherm.
   Installatie en overdracht van browseropslag verschillen per toestel. Als de
   geïnstalleerde app om de persoonlijke link vraagt, open die link in de app.
   Internet is nodig; er worden geen beheerdata offline gecachet. Pushmeldingen
   kun je per toestel inschakelen onder **Instellingen**. Blokkeert het toestel lokale opslag, dan moet de link
   bij een volgend bezoek opnieuw worden geopend.

Wie de link bezit kan de module beheren. Om een gedeelde of verloren link in te
trekken: genereer een nieuwe willekeurige sleutel, vervang het Cloudflare Secret
en herpubliceer. Open de nieuwe link op je eigen toestellen; oude sleutels werken
dan niet meer. Maak geen openbare link naar de opvolgmodule of de geheime link.

### Meldingen en appicoon (december 2026)

Onder **Instellingen > Meldingen op je gsm** kan iedere beheerder zijn eigen
toestel aanmelden, een echte push-testmelding sturen en dat toestel weer afmelden.
Na toestemming komt bij een nieuwe website-voorbestelling een generieke melding,
ook wanneer de opvolgapp gesloten is. Tikken opent Orders voor de juiste bakronde.
Een inzending met meerdere doosjes geeft één melding per toestel; opnieuw verzenden
van dezelfde inzending geeft geen extra melding. Handmatig ingevoerde orders geven
geen melding. Klantnamen, producten en bedragen staan nooit in de pushmelding.

De bestaande Cloudflare D1-binding volstaat. De API maakt de tabellen en een
blijvend VAPID-sleutelpaar automatisch aan; er is geen extra dienst, npm-pakket,
Cloudflare-binding of handmatig in te voeren secret nodig. Dezelfde tabellen staan
ook in `migrations/0006_push.sql` voor expliciete provisioning. De privésleutel en
toestelabonnementen blijven in D1, uitsluitend achter de bestaande beheerautorisatie.
Een vervanging van `WISHLIST_ADMIN_KEY` stopt meldingen naar oude aanmeldingen;
eigen toestellen melden zich opnieuw aan wanneer de app met de nieuwe sleutel opent.
Alleen bekende HTTPS-pushdiensten zijn toegestaan, redirects worden niet gevolgd en
verlopen abonnementen (404/410) worden verwijderd. Maximaal 30 toestelabonnementen.

Push wordt na het opslaan met Pages `waitUntil` verstuurd en heeft een time-out.
Een storing bij de pushdienst verandert niets aan de opgeslagen voorbestelling.
Er is geen duurzame verzendwachtrij met automatische herpogingen: meldingen zijn
een hulpmiddel, de Orders-tab blijft het volledige overzicht. Toestelinstellingen,
internetverbinding en batterijbesparing kunnen meldingen vertragen of blokkeren.
Bij Xiaomi: test op beide gsm's en controleer zo nodig Chrome-meldingen en
batterijbeperkingen. Op iPhone is installatie op het beginscherm en iOS 16.4+ nodig.

De service worker heeft alleen `/opvolging` als scope en cachet geen gegevens.
Appnaam en nieuwe iconen gebruiken Kiss My Cookie en het bestaande volledige logo.
De manifest-ID blijft gelijk om de bestaande app-identiteit te behouden. Android
kan naam en icoon pas later bijwerken; voeg de app zo nodig opnieuw toe via de
persoonlijke link en schakel meldingen daarna opnieuw in.

Controle: `node --test tests/*.test.mjs` bevat pushautorisatie, twee toestellen,
onafhankelijke verificatie van VAPID en decryptie van RFC 8291-payloads, ontdubbeling,
afmelden, verlopen abonnementen, sleutelvervanging en falende bezorging.
Met Miniflare op `NODE_PATH` voert `tests/push-runtime.test.mjs` ook een controle
in de echte Workers-runtime uit, voor oude en recente compatibility dates. De
pushverzender gebruikt `redirect: 'manual'`: Workers weigert de waarde `'error'`
zonder een aanvullende compatibility flag. Een redirect wordt nooit gevolgd.

### Controle en lokaal testen

Node 24 of nieuwer is nodig voor de lokale SQL-tests en preview; productie draait
op Cloudflare Pages Functions met D1 en heeft geen Node-installatie nodig.

```powershell
node --test tests/wishlist.test.mjs
node scripts/preview-wishlist.mjs
```

De preview draait op `http://127.0.0.1:4174` met een tijdelijke database en toont
een tijdelijke lokale beheerlink in de terminal. Dit is alleen een demo: de
stemmen en wijzigingen verdwijnen bij stoppen. `Start preview.cmd` en
`node preview.cjs` starten dezelfde volledige demo op poort 4173. Lokale
bakrondes staan los van de live website. Een toekomstige bakronde toont de
aftelling; tijdens het bakken toont de balk **De bakronde is bezig!**.

De browserregressie `node tests/round-management-ui.mjs` gebruikt Playwright en
Chrome met een tijdelijke database en onderschepte lokale requests. Ze controleert
plannen, selecteren, voorraad met en zonder telling, beëindigen, uitverkopen,
archiveren, talen en mobiele weergave. Playwright moet via de Node-modulezoekpaden
beschikbaar zijn. Screenshots worden onder `research/round-management-*.png` gezet.

Controleer na livegang met twee browsers: een voorkeur toevoegen, vernieuwen,
opnieuw klikken, het beheertotaal bekijken en een testronde afsluiten. Controleer
ook dat `/api/wishlist/admin` zonder geldige sleutel HTTP 401 geeft.

De gratis quota worden gedeeld met eventueel ander Cloudflare-gebruik op het
account. Beperkingen zijn geen garantie voor onbeperkt gratis gebruik; bij het
bereiken van het Free-planlimiet kan de API tijdelijk niet beschikbaar zijn.
Er worden geen IP-adressen, namen of contactgegevens in de wishlist-database
opgeslagen. Een willekeurige browsersleutel wordt per ronde gehasht voor
ontdubbeling; beheerders ontvangen uitsluitend totalen.

## Bezoekersdashboard

De beheertool opent op **Overzicht** (intern nog `view=analytics`). Bovenaan staat het werkoverzicht van de gekozen bakronde:
orders die nog te verwerken, te betalen of te labelen zijn, de getelde voorraad min
open voorbestellingen (dezelfde berekening als op de website) en de dozenvoorraad.
Een klik op een tegel opent **Orders** met de bijbehorende filter. Controle:
`node tests/dashboard-ui.mjs`.

Daaronder staat het ingeklapte **Bezoekersdashboard** (de keuze om het open te
houden blijft bewaard op het toestel). Het toont bezoeken per dag, verwijzende
domeinen, landen, vermoedelijke Belgische steden/regio’s en bekeken onderdelen
en producten. Kies 7, 30 of 90 dagen; deze cijfers staan los van de bakronde.
Bezoeken zijn homepage-openingen, geen unieke bezoekers. Productkeuzes en zichtbare
onderdelen tellen eenmaal per paginaopening. Alleen nieuwe metingen vanaf activatie
verschijnen; historische bezoeken kunnen niet worden teruggehaald.

Er worden geen analyticscookies, browseropslag, bezoekers-ID’s, IP-adressen of
individuele surfgeschiedenissen bijgehouden. De API verhoogt direct dagtotalen.
Herkomst bevat uitsluitend het verwijzende domein. Stad/regio wordt alleen voor
België uit Cloudflare request.cf gehaald; dit is een schatting en kan ontbreken,
vooral bij mobiel internet of VPN. Lokaal ontbreekt deze metadata. WhatsApp geeft
vaak geen verwijzer door en telt dan als **Direct / onbekend**. Bekende bots worden
overgeslagen; niet-herkende bots en geblokkeerde scripts kunnen de telling beïnvloeden.

De app maakt de nieuwe statistiektabel automatisch aan via haar bestaande D1-binding
bij de eerste geldige meting of dashboardopvraag. Bestaande tabellen worden niet
aangepast. Handmatig vooraf uitvoeren kan ook:

```powershell
npx wrangler d1 execute kissmycookie-wishlist --remote --file=migrations/0005_analytics.sql
```

Bij handmatige databaseconfiguratie kan deze migratie na 0001–0004 worden uitgevoerd.
De preview en tests voeren ze automatisch uit. Beheerdata vereisen dezelfde persoonlijke sleutel als
de andere tabbladen. Alleen de publieke POST voor tellers is zonder sleutel bereikbaar;
deze vereist dezelfde origin en accepteert uitsluitend bekende onderdelen/producten.
Totalen ouder dan 90 dagen worden bij nieuwe metingen verwijderd en niet getoond.
De privacytekst is bijgewerkt in NL/EN/FR.

Validatie: `node --test tests/analytics.test.mjs tests/wishlist.test.mjs tests/orders.test.mjs`.
De headless fallback `node tests/analytics-ui.mjs` vereist Playwright in NODE_PATH en
controleert registraties, dashboard, perioden, tabbladen, talen en mobiel.

## Vernieuwde opvolgmodule

De beheertool heeft een zijmenu op desktop en vaste navigatie onderaan op gsm.
Volgorde: Overzicht, Orders, Voorraad, Productieplanning, Bakronde, Receptenboek
en Instellingen. Op gsm staan Bakronde, Receptenboek en Instellingen onder **Meer**.
Elk onderdeel heeft een eigen scherm.
De rondekeuze verschijnt alleen bij onderdelen die bij een bakronde horen. Het
actieve scherm blijft via de parameter `view` behouden bij herladen.

Zoek- en statusfilters helpen om producten, voorraad en orders terug te vinden.
Kerncijfers tonen de selectie, getelde voorraad, beschikbare producten en actieve
orders met orderwaarde en stuks. Planning, uitleg en printerinstellingen zijn
uitklapbaar; nieuwe orders starten via **Nieuwe order**. Een blijvende bewaarbalk
laat niet-opgeslagen wijzigingen verder bewerken, opslaan of annuleren, ook nadat
je naar een ander onderdeel bent gegaan. Dit geldt ook voor nieuwe bakrondes,
recepten en productieplanning. Een nieuwe order toont eerst de bakselectie; zoek of
kies **Alle producten tonen** voor het volledige assortiment.
Orders en voorraad blijven dezelfde bestaande API en revisiecontrole gebruiken.

De volledige actuele browsercontrole is `node tests/admin-workspace-ui.mjs`
(met Playwright in NODE_PATH). Deze test gebruikt een tijdelijke database en
controleert selectie, voorraad, orders aanmaken/wijzigen/annuleren, tellingen,
zoekfilters, concepten, rondeplanning, herladen, drie talen en schermbreedtes
320, 390 en 1440 px. De dashboardcontrole blijft `node tests/analytics-ui.mjs`.

### Receptenboek en productieplanning (december 2026)

Het beheer heeft tabbladen **Receptenboek** en **Productieplanning**. De recepten
van de aangeleverde foto’s staan achter de bestaande beheerautorisatie; de
openbare JavaScript-bestanden bevatten geen receptgewichten. Ingrediënten,
opbrengst en bereidingsnotities kunnen worden aangepast. De API maakt de tabel
`recipe_workspace` automatisch aan; een aparte migratie is niet nodig. Recepten
en plannen worden samen op de server opgeslagen, met revisiecontrole tegen
overschrijven door een ander toestel. Gebruik **Recepten en planning opslaan**.

Elk plan hoort bij een bakronde. Openstaande actieve voorbestellingen vormen een
minimum; stemmen zijn geen bestellingen. De foto-aantallen zijn optioneel over
te nemen: 70 macarons van Crème Brûlée, Pecan, Chunky Monkey, Fondant en Bounty;
35 van Tiramisu en Surprise (Milka), twee kartons brownie en één karton pecan pie.
De brownie-opbrengst is geschat op 20 porties per grote vorm, pecan pie volgt de
20 porties op de foto. De kleinere recepten zijn ook opgenomen in het boek.

De aanpasbare startwaarden zijn 15% extra stuks, 18 g totale vulling per macaron
en daarnaast 10% spuitverlies. Dubbele vullingen gebruiken een geschatte verhouding
70% crème en 30% kern. Eén shellrecept geeft 70 shells = 35 complete macarons.
Shells worden per smaak op hele recepten afgerond; sweets op hele bakvormen.
Standaard wordt vulling voor de benodigde macarons inclusief buffer berekend.
Per smaak kun je **Volledige plateaus** aanvinken: het aantal na buffer wordt
opgerond op 35 complete macarons per plateau en alle bijbehorende vulling groeit
mee. De mixerbeurten en spuitzakken blijven afzonderlijk per 70 shells. Met
**Voor alle smaken** stel je alle smaken tegelijk in; daarna blijven afwijkende
keuzes per smaak mogelijk. Bestaande plannen behouden hun eerdere aantallen
totdat je expliciet opwaardeert. Gedeelde vullingen
worden samengeteld vóór het schalen. Identieke ingrediënten met dezelfde eenheid
worden opgeteld; er wordt niet gegokt op conversies tussen g, ml, lepels en blikken.
De ingrediëntenlijst kan als verzorgde A4-PDF worden gedownload.

De meeste vullingsopbrengsten zijn voorlopig de som van de gewichten vóór
verdamping. Weeg de bereiding en pas de opbrengst aan voor een nauwkeuriger plan.
Kokos gebruikt het Nestlé-blik van 305 ml = 397 g; de opbrengst is voorlopig
geschat op 997 g (350 g kokos + 397 g melk + 250 ml kokosroom, geschat als 250 g).
De gewogen opbrengst kan die schatting later vervangen. Walnoten zijn voorlopig op circa 75 g per basisrecept banaanganache gezet.
Koffie en lange vingers zonder opgegeven hoeveelheid blijven zichtbaar als nog
aan te vullen.
Chunky Monkey volgt de correcte fondantkern op de website; de receptfoto was
onjuist. De pecankaramel bevat circa 40 g gehakte pecannoten per basisrecept.
Gekaramelliseerde suiker voor de afwerking is voorzien.

Controle: `node --test tests/*.test.mjs`. De recepttests verifiëren buffer,
shellconversie, gedeelde vullingen, ingrediëntenaggregatie, onbekende opbrengsten,
Surprise/Milka, autorisatie, opslag en revisieconflicten.


### PDF-receptfiches

Bij elke bereiding kun je een PDF met omgerekende afweeghoeveelheden downloaden.
**Alle bereidingen als PDF** geeft de planning, alle fiches en de boodschappenlijst
in één compacte bundel. Meerdere bereidingen delen een pagina; de shellbasis
staat één keer met het aantal aparte batches per smaak. De boodschappenlijst
staat compact in twee kolommen. Voor de foto-aantallen omvat de bundel zes
pagina’s inclusief één pagina boodschappenlijst. In het receptenboek staat
daarnaast **Basisrecept als PDF**.
PDF's gebruiken het eigen logo, DM Sans, DM Serif en de crème-, chocolade- en
blauwtinten van Kiss My Cookie. De export gebeurt in de browser met lokaal
meegeleverde jsPDF 4.2.1 (MIT, licentie in site/vendor); recepten gaan niet naar
een externe PDF-dienst.

Elke shellfiche blijft exact één recept van 70 shells. Het benodigde aantal
mixerbeurten/spuitzakken staat erbij; verschillende smaken blijven gescheiden,
ook bij dezelfde basis. De boodschappenlijst telt wel alle herhalingen op.
Sweets worden per bakvorm vermeld, met het aantal herhalingen. Vullingen tonen
de totale afweeghoeveelheden voor de gedeelde bereiding, inclusief spuitverlies.
Omgerekende vullingen ronden naar boven af op 0,1; basisrecepten per shellbatch
of bakvorm behouden hun exacte hoeveelheden. De boodschappenlijst telt de
werkelijke afweegbedragen op. Onbekende opbrengsten krijgen expliciet een
basisfiche die nog niet voor de ronde is omgerekend.

### Overzicht en opwaarderen per smaak

Bij iedere bekende macaronsmaak staat een eigen keuze **Volledige plateaus**.
Voorbeeld: 70 gewenste stuks + 15% buffer = 81; met opwaarderen worden dit 105
complete macarons op drie plateaus van 35. De hoeveelheid crème en kern wordt
voor alle 105 stuks berekend, inclusief spuitverlies. De keuzes per smaak worden
in de bakronde bewaard. Gedeelde vullingen tellen de afzonderlijk gekozen
aantallen op. Sweets blijven op hun bestaande bakvormberekening.

De productiepagina toont een tabel met buffer, af te werken stuks en plateaus.
Bereidingen, ingrediënten en aandachtspunten zijn uitklapbaar. Onder
**Documenten** kies je de compacte bundel, boodschappenlijst of één bereiding;
er is één PDF-downloadknop per tabblad. In het receptenboek selecteer je op
dezelfde manier een basisrecept. De keuzelijst en geopende secties blijven staan
als je aantallen aanpast.

De rekentests omvatten nu ook gemengde plateaukeuzes, gedeelde vullingen en
opslagvalidatie. De DOM-controle staat in `tests/recipe-planning-dom.mjs` en gebruikt
`jsdom` op het Node-modulezoekpad. Ze controleert keuzes per smaak, bulkkeuzes met
uitzonderingen, alle PDF-opties, het aantal downloadknoppen en opslaan.


### Mixerpot van 4,5 liter

Alle basisrecepten en productiehoeveelheden krijgen een potcheck. Voor de
opgegeven pot van 4,5 L wordt circa 3 L werkruimte aangehouden, met 1,5 L vrij
voor toevoegen, mengen en luchtinslag. Dit zijn conservatieve werkinstellingen
voor de planning, geen gemeten of gegarandeerde fabriekslimieten voor het exacte
apparaat. De foto identificeert de modelfamilie, niet het precieze typenummer.

De huisgrens is maximaal 2.200 g per mixerbeurt en maximaal 3 L geschat volume.
Geschatte werkdichtheden: 0,4 kg/L voor luchtige botercrème en kokos; 0,8 voor
ganache; 0,85 voor brownie-/pecanbeslag; 0,75 voor de pecanbodem. Daardoor geldt
voor luchtige crème en kokos circa 1.200 g per beurt. De pecanbodem blijft ook
onder 700 g bloem per beurt. Deze aannames kunnen later worden verfijnd na wegen
en een echte proefbereiding. KitchenAid onderscheidt zelf maxima per soort
mengsel en model; zie de [capaciteitstabel](https://www.kitchenaid.co.uk/faq/minimum-and-maximum-ingredients-for-the-mixer).

Potgewicht wordt berekend uit de ingrediënten, ook wanneer een gewogen
receptopbrengst lager ligt door verdamping. Alleen voor deze schatting worden
ml als circa 1 g/ml, een heel ei als circa 50 g en bekende lepelmaten als geschat
gewicht behandeld. Deze omzettingen veranderen de ingrediënteenheden op de
boodschappenlijst niet. Onbekende gewichten krijgen een onvolledige potcheck.

Te grote bereidingen worden in gelijke mixerbeurten verdeeld. De fiche vermeldt
het aantal herhalingen en de al omgerekende hoeveelheden per beurt. Naar boven
afgeronde afweeghoeveelheden worden opnieuw aan de werklimiet getoetst en de
boodschappenlijst telt precies deze hoeveelheden maal de herhalingen op. Shells
blijven steeds één vaste batch van 70; een ongewoon aangepast shellrecept dat
te groot wordt krijgt een melding in plaats van een grotere mixerbeurt.

Brownies blijven per bakvorm. Pecan pie controleert bodem en vulling afzonderlijk;
deelrecepten zijn bij elk ingrediënt vastgelegd, zodat verwijderen of toevoegen
de indeling niet stilzwijgend verschuift. In de editor kun je Bodem of Vulling
kiezen. Karamel is een panbereiding waarvoor de mixerpot niet van toepassing is;
een voldoende grote pan moet apart worden beoordeeld. Speculoospasta wordt
alleen afgewogen.

De banaanganache bevat voorlopig circa 75 g getoaste, gehakte walnoten, zoals
opgegeven. De geschatte basisopbrengst is daarom van 449 naar 524 g aangepast;
reeds ingevulde afwijkende opbrengsten blijven behouden. De compacte bundel
blijft meerdere bereidingen per pagina gebruiken; herhalingen leveren geen
extra kopieën van een recept op.

Na de bakperiode en tijdens voorraadverkoop blijft het voorbestelformulier open
voor expliciet beschikbare voorraad. Open aanvragen reserveren de vrije telling;
de controle telt alle doosjes samen. Producten uit de bakselectie zonder vrije
voorraad blijven zichtbaar met **Sold Out** en kunnen niet besteld worden.
Afgesloten rondes blijven uitgesloten.

In Orders staat op de lijn van elke klant, naast naam en klanttotaal, de betaalstatus
(**Betaald** of **Nog te betalen**, op gsm kort **Open**). Die blijft zichtbaar als het
blok is ingeklapt. Een tik erop zet alle actieve orders van die klant in de gekozen
bakronde samen op betaald of terug, ook over de blokken Nog te verwerken en Klaar en
buiten het huidige filter. Geannuleerde orders worden overgeslagen. Een klik op de
klantnaam klapt dat blok in of uit; **Alles inklappen** / **Alles uitklappen**
bedient het hele overzicht.

Voorraad is een tabel met één regel per product: foto, Gebakken, Geteld,
Gereserveerd en Vrij. Bakronde toont na de planningsfase eerst de geselecteerde
producten, zonder scrollvak; de voorkeurtegels verdwijnen dan als er geen voorkeuren
zijn. In Productieplanning staan smaak, voorbestellingen, aantal en plateaus op één
regel, valt **Geen recept** op, en verschijnt de kolom Afwerken alleen als die
afwijkt van Met buffer.

Elke order toont de stap die bij zijn blok past (**Order klaar** en **Klantlabel**
bij Nog te verwerken, **Klantlabel** bij Klaar). Intern label, CSV voor Brother,
Aanpassen en Order annuleren staan onder **Meer**. De verpakking staat op één regel
met het voorgestelde formaat. Openstaande voorbestellingen zijn ingeklapt met het
totaal aantal stuks. Op gsm toont Orders één blok tegelijk via de knoppen Te
verwerken, Klaar en Geannuleerd, met hun aantallen. De inklapkeuze blijft behouden bij verversen binnen de geopende pagina.
