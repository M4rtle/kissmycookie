(() => {
const rows=[
  [
    "Bezoekersdashboard",
    "Visitor dashboard",
    "Tableau des visites"
  ],
  [
    "Dashboard",
    "Dashboard",
    "Tableau de bord"
  ],
  [
    "Periode",
    "Period",
    "Période"
  ],
  [
    "7 dagen",
    "7 days",
    "7 jours"
  ],
  [
    "30 dagen",
    "30 days",
    "30 jours"
  ],
  [
    "90 dagen",
    "90 days",
    "90 jours"
  ],
  [
    "Bezoeken",
    "Visits",
    "Visites"
  ],
  [
    "Bezoeken uit België",
    "Visits from Belgium",
    "Visites de Belgique"
  ],
  [
    "Productweergaven",
    "Product views",
    "Vues de produits"
  ],
  [
    "Herkomst",
    "Source",
    "Provenance"
  ],
  [
    "Land",
    "Country",
    "Pays"
  ],
  [
    "Stad / regio in België",
    "City / region in Belgium",
    "Ville / région en Belgique"
  ],
  [
    "Bekeken producten",
    "Viewed products",
    "Produits consultés"
  ],
  [
    "Bekeken onderdelen",
    "Viewed sections",
    "Rubriques consultées"
  ],
  [
    "Bezoeken per dag",
    "Visits per day",
    "Visites par jour"
  ],
  [
    "Weergaven",
    "Views",
    "Vues"
  ],
  [
    "Onbekend",
    "Unknown",
    "Inconnu"
  ],
  [
    "Direct / onbekend",
    "Direct / unknown",
    "Direct / inconnu"
  ],
  [
    "Nog geen metingen in deze periode.",
    "No measurements in this period yet.",
    "Aucune mesure pour cette période."
  ],
  [
    "Statistieken laden…",
    "Loading statistics…",
    "Chargement des statistiques…"
  ],
  [
    "Statistieken niet beschikbaar. Controleer of de databasemigratie is uitgevoerd en probeer opnieuw.",
    "Statistics unavailable. Check that the database migration has been applied and try again.",
    "Statistiques indisponibles. Vérifiez la migration de la base de données et réessayez."
  ],
  [
    "Geaggregeerde metingen vanaf de ingebruikname, los van de gekozen bakronde. Bezoeken zijn openingen van de homepage, geen unieke personen. Onderdelen en producten tellen eenmaal per geopende pagina.",
    "Aggregate measurements since activation, independent of the selected baking round. Visits are homepage loads, not unique people. Sections and products count once per page load.",
    "Mesures agrégées depuis la mise en service, indépendantes de la fournée choisie. Les visites sont des chargements de la page d’accueil, pas des personnes uniques. Rubriques et produits comptent une fois par page chargée."
  ],
  [
    "Locaties zijn schattingen van de internetverbinding en kunnen ontbreken of afwijken, bijvoorbeeld bij mobiel internet of VPN. Herkomst is alleen zichtbaar als de verwijzende website die doorgeeft. WhatsApp verschijnt vaak als direct / onbekend.",
    "Locations are estimates of the internet connection and may be missing or inaccurate, for example on mobile networks or VPNs. Sources are only visible when the referring website supplies them. WhatsApp often appears as direct / unknown.",
    "Les lieux sont des estimations de la connexion internet, parfois absentes ou inexactes, notamment sur réseau mobile ou VPN. La provenance dépend des informations transmises par le site référent. WhatsApp apparaît souvent comme direct / inconnu."
  ],
  [
    "Geen cookies, bezoekers-ID’s, IP-opslag of individuele surfgeschiedenis. Alleen dagtotalen; gegevens ouder dan 90 dagen worden bij nieuwe metingen verwijderd. Geblokkeerde metingen en niet-herkende bots kunnen de cijfers beïnvloeden.",
    "No cookies, visitor IDs, stored IP addresses or individual browsing history. Daily totals only; data older than 90 days is removed when new measurements arrive. Blocked measurements and unrecognized bots may affect counts.",
    "Aucun cookie, identifiant visiteur, stockage d’IP ou historique individuel. Uniquement des totaux quotidiens ; les données de plus de 90 jours sont supprimées lors de nouvelles mesures. Les blocages et robots non reconnus peuvent influencer les chiffres."
  ],
  [
    "Website",
    "Website",
    "Site web"
  ],
  [
    "Macaron ontdekken",
    "Explore macarons",
    "Découvrir les macarons"
  ],
  [
    "Sweets ontdekken",
    "Explore sweets",
    "Découvrir les douceurs"
  ],
  [
    "Gemengde dozen",
    "Mixed boxes",
    "Boîtes assorties"
  ],
  [
    "Ons verhaal",
    "Our story",
    "Notre histoire"
  ],
  [
    "Bestellen",
    "Ordering",
    "Commander"
  ],
  [
    "Bakselectie",
    "Baking selection",
    "Sélection à préparer"
  ],
  [
    "Bezoekersstatistieken",
    "Visitor statistics",
    "Statistiques de visites"
  ],
  [
    "We tellen bezoeken en bekeken onderdelen en producten op per dag, met het verwijzende domein, het land en voor België de vermoedelijke stad en regio die onze hostingprovider doorgeeft. We bewaren hiervoor geen IP-adressen, cookies, bezoekers-ID’s of individuele surfgeschiedenis. De dagtotalen worden maximaal 90 dagen in het dashboard getoond en bij nieuwe metingen opgeschoond.",
    "We count visits and viewed sections and products per day, with the referring domain, country and, for Belgium, the approximate city and region supplied by our hosting provider. We store no IP addresses, cookies, visitor IDs or individual browsing history for this purpose. Daily totals are shown for up to 90 days and cleaned up when new measurements arrive.",
    "Nous comptons les visites et les rubriques et produits consultés par jour, avec le domaine référent, le pays et, pour la Belgique, la ville et la région approximatives fournies par notre hébergeur. Nous ne conservons à cet effet ni adresses IP, ni cookies, ni identifiants visiteurs, ni historique individuel. Les totaux sont affichés pendant 90 jours maximum et nettoyés lors de nouvelles mesures."
  ]
];
rows.forEach((row,index)=>{const key='analyticsCopy'+index;KMCTranslations.copy[key]=row;KMCTranslations.dynamic[row[0]]=row.slice(1);document.querySelectorAll('h2,h3,p,label,button,option,article>span').forEach(e=>{if(!e.dataset.i18n && e.textContent===row[0])e.dataset.i18n=key;});});
})();
