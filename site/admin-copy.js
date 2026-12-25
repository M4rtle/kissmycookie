(() => {
  const rows=[
  ['Gereserveerd','Reserved','Réservé'],
  ['Vrij beschikbaar','Available to order','Disponible à commander'],

  ['Meer','More','Plus'],
  ['Overzicht','Overview','Aperçu'],
  ['Gebakken','Baked','Cuit'],
  ['Open','Due','À payer'],
  ['{count} nog te verwerken','{count} still to process','{count} encore à traiter'],
  ['{count} bezoeken','{count} visits','{count} visites'],
  ['Geen recept','No recipe','Pas de recette'],
  ['Dit product telt niet mee in bereidingen en ingrediënten.','This product is left out of preparations and ingredients.','Ce produit n’est pas compté dans les préparations et les ingrédients.'],
  ['Geteld','Counted','Compté'],
  ['Vrij','Available','Disponible'],
  ['niet geteld','not counted','non compté'],
  ['Naar voorraad','Go to stock','Vers le stock'],
  ['Naar dozen','Go to boxes','Vers les boîtes'],
  ['Meer acties','More actions','Plus d’actions'],
  ['{count} stuks','{count} pieces','{count} pièces'],
  ['Te verwerken','To process','À traiter'],
  ['Orders per fase','Orders by stage','Commandes par étape'],
  ['Productie','Production','Production'],
  ['Recepten en planning','Recipes and planning','Recettes et planning'],
  ['Alle producten tonen','Show all products','Afficher tous les produits'],
  ['Alleen bakselectie tonen','Show baking selection only','Afficher la sélection uniquement'],
  ['Andere doos ({count})','Other box ({count})','Autre boîte ({count})'],
  ['Je invoer blijft hier staan. Vernieuw de pagina pas nadat je die hebt veiliggesteld.','Your input stays here. Only refresh the page after you have saved it elsewhere.','Votre saisie reste ici. N’actualisez la page qu’après l’avoir mise en sécurité.'],
  [
    "Beheer — Kiss My Cookie",
    "Administration — Kiss My Cookie",
    "Gestion — Kiss My Cookie"
  ],
  [
    "ATELIERBEHEER",
    "ATELIER MANAGEMENT",
    "GESTION DE L’ATELIER"
  ],
  [
    "Jouw werkruimte",
    "Your workspace",
    "Votre espace de travail"
  ],
  [
    "WERKRUIMTE",
    "WORKSPACE",
    "ESPACE DE TRAVAIL"
  ],
  [
    "Instellingen",
    "Settings",
    "Paramètres"
  ],
  [
    "Bekijk de website",
    "View website",
    "Voir le site"
  ],
  [
    "Naar de inhoud",
    "Skip to content",
    "Aller au contenu"
  ],
  [
    "Met zorg gemaakt.",
    "Made with care.",
    "Fait avec soin."
  ],
  [
    "Met overzicht beheerd.",
    "Managed with clarity.",
    "Géré avec clarté."
  ],
  [
    "Kies je assortiment en plan je volgende bakronde.",
    "Choose your selection and plan your next baking round.",
    "Choisissez votre assortiment et planifiez votre prochaine fournée."
  ],
  [
    "Van eerste voorkeur tot verse bakronde.",
    "From first favourites to a fresh baking round.",
    "Des premiers coups de cœur à une nouvelle fournée."
  ],
  [
    "Een helder overzicht van wat klaar is voor verkoop.",
    "A clear view of what is ready to sell.",
    "Une vue claire de ce qui est prêt à vendre."
  ],
  [
    "Bestellingen, klantgegevens en labels op één plek.",
    "Orders, customer details and labels in one place.",
    "Commandes, clients et étiquettes au même endroit."
  ],
  [
    "Wat er nog te doen is en hoe bezoekers je vinden.",
    "What still needs doing and how visitors find you.",
    "Ce qu’il reste à faire et comment les visiteurs vous trouvent."
  ],
  ["{count} stuks te voorzien","{count} pieces to prepare","{count} pièces à prévoir"],
  ["{count} van {total} orders","{count} of {total} orders","{count} commandes sur {total}"],
  ["Labels te printen","Labels to print","Étiquettes à imprimer"],
  ["Openen","Open","Ouvrir"],
  ["Voorraad na voorbestellingen","Stock after preorders","Stock après précommandes"],
  ["Getelde voorraad min wat nog te verwerken is.","Counted stock minus what still has to be processed.","Stock compté moins ce qui reste à traiter."],
  ["Lege dozen voor alle bakrondes.","Empty boxes shared by all baking rounds.","Boîtes vides pour toutes les tournées."],
  ["Nog geen producten in deze bakronde.","No products in this baking round yet.","Pas encore de produits dans cette tournée."],
  ["Besteld","Ordered","Commandé"],
  ["Over","Left","Restant"],
  ["Tekort","Short","Manque"],
  ["Op","None left","Épuisé"],
  ["Laatste stuks","Last pieces","Dernières pièces"],
  ["Formaat","Size","Format"],
  ["Over deze metingen","About these measurements","À propos de ces mesures"],
  [
    "Je persoonlijke toegang en de app op je toestellen.",
    "Your personal access and the app on your devices.",
    "Votre accès personnel et l’application sur vos appareils."
  ],
  [
    "Interesse voor deze ronde",
    "Interest in this round",
    "Intérêt pour cette fournée"
  ],
  [
    "Alle gekozen favorieten",
    "All selected favourites",
    "Tous les favoris choisis"
  ],
  [
    "In je bakselectie",
    "In your baking selection",
    "Dans votre sélection"
  ],
  [
    "Producten om te bakken",
    "Products to bake",
    "Produits à préparer"
  ],
  [
    "Hoe werkt de bakselectie?",
    "How does the baking selection work?",
    "Comment fonctionne la sélection ?"
  ],
  [
    "Hoe werkt de voorraad?",
    "How does stock management work?",
    "Comment gérer le stock ?"
  ],
  [
    "Wat betekent deze status?",
    "What does this status mean?",
    "Que signifie ce statut ?"
  ],
  [
    "Over meerdere bakrondes",
    "About multiple baking rounds",
    "À propos des différentes fournées"
  ],
  [
    "Planning en status aanpassen",
    "Edit schedule and status",
    "Modifier le planning et le statut"
  ],
  [
    "Nieuwe bakronde plannen",
    "Plan a new baking round",
    "Planifier une nouvelle fournée"
  ],
  [
    "Planning en status",
    "Schedule and status",
    "Planning et statut"
  ],
  [
    "Nieuwe order",
    "New order",
    "Nouvelle commande"
  ],
  [
    "Order aanpassen",
    "Edit order",
    "Modifier la commande"
  ],
  [
    "Bericht aanpassen",
    "Edit message",
    "Modifier le message"
  ],
  [
    "Zoek een product",
    "Search products",
    "Rechercher un produit"
  ],
  [
    "Zoek in de voorraad",
    "Search stock",
    "Rechercher dans le stock"
  ],
  [
    "Zoek op klant of ordernummer",
    "Search customer or order number",
    "Rechercher un client ou un numéro"
  ],
  [
    "Filter",
    "Filter",
    "Filtre"
  ],
  [
    "Alle producten",
    "All products",
    "Tous les produits"
  ],
  [
    "Geselecteerd",
    "Selected",
    "Sélectionnés"
  ],
  [
    "Geen resultaten. Pas je zoekopdracht of filter aan.",
    "No results. Adjust your search or filter.",
    "Aucun résultat. Modifiez la recherche ou le filtre."
  ],
  [
    "Getelde voorraad",
    "Counted stock",
    "Stock compté"
  ],
  [
    "Stuks in deze bakronde",
    "Units in this baking round",
    "Pièces dans cette fournée"
  ],
  [
    "Beschikbare producten",
    "Available products",
    "Produits disponibles"
  ],
  [
    "Klaar voor verkoop",
    "Ready to sell",
    "Prêts à vendre"
  ],
  [
    "Zonder telling",
    "Not counted",
    "Sans comptage"
  ],
  [
    "Nog even natellen",
    "Still to be counted",
    "Encore à compter"
  ],
  [
    "Beschikbaar",
    "Available",
    "Disponible"
  ],
  [
    "Niet beschikbaar",
    "Unavailable",
    "Indisponible"
  ],
  [
    "Actieve orders",
    "Active orders",
    "Commandes actives"
  ],
  [
    "In deze bakronde",
    "In this baking round",
    "Dans cette fournée"
  ],
  [
    "Orderwaarde",
    "Order value",
    "Valeur des commandes"
  ],
  [
    "Exclusief geannuleerde orders",
    "Excluding cancelled orders",
    "Hors commandes annulées"
  ],
  [
    "Bestelde stuks",
    "Units ordered",
    "Pièces commandées"
  ],
  [
    "Te verpakken voor je klanten",
    "To pack for your customers",
    "À emballer pour vos clients"
  ],
  [
    "Alle orders",
    "All orders",
    "Toutes les commandes"
  ],
  [
    "Actief",
    "Active",
    "Actives"
  ],
  [
    "Labels en afdrukken",
    "Labels and printing",
    "Étiquettes et impression"
  ],
  [
    "Geen beschikbare producten. Werk eerst je voorraad bij.",
    "No products available. Update your stock first.",
    "Aucun produit disponible. Mettez votre stock à jour."
  ],
  [
    "Niet-opgeslagen wijzigingen",
    "Unsaved changes",
    "Modifications non enregistrées"
  ],
  [
    "Verder bewerken",
    "Continue editing",
    "Continuer la modification"
  ],
  [
    "Annuleren",
    "Discard",
    "Annuler"
  ],
  [
    "Opslaan",
    "Save",
    "Enregistrer"
  ],
  [
    "Order",
    "Order",
    "Commande"
  ],
  [
    "De bakronde is aangemaakt.",
    "Baking round created.",
    "La fournée a été créée."
  ]
];
  rows.push(['Met zorg gemaakt.<br>Met overzicht beheerd.','Made with care.<br>Managed with clarity.','Fait avec soin.<br>Géré avec clarté.'],['Je werkruimte laden…','Loading your workspace…','Chargement de votre espace…'],['Vul een geheel aantal tussen 0 en 100000 in.','Enter a whole number between 0 and 100000.','Saisissez un nombre entier entre 0 et 100000.'],['Deze bakronde is afgesloten. Je kunt de gegevens bekijken. Pas de status aan onder Bakronde om opnieuw te bewerken.','This baking round is closed. You can view its details. Change the status under Baking round to edit again.','Cette fournée est clôturée. Vous pouvez consulter ses données. Modifiez le statut sous Fournée pour pouvoir les modifier.']);
  rows.forEach((row,index)=>{KMCTranslations.copy['adminWorkspace'+index]=row;KMCTranslations.dynamic[row[0]]=row.slice(1);});
  const keys=new Map(Object.entries(KMCTranslations.copy).map(([key,row])=>[row[0],key]));
  document.querySelectorAll('title,button,summary,h1,h2,h3,p,small,label>span,option,nav span,strong,.sr-only,article>span,.admin-header-label,.sidebar-label,.admin-skip,.admin-website').forEach(element=>{
    if(!element.dataset.i18n && keys.has(element.innerHTML.trim()))element.dataset.i18n=keys.get(element.innerHTML.trim());
  });
  const placeholders=[...document.querySelectorAll('input[placeholder]')].map(input=>[input,input.placeholder]);
  const translatePlaceholders=()=>placeholders.forEach(([input,text])=>{input.placeholder=I18n.t(text);});
  document.addEventListener('languagechange',translatePlaceholders);
  document.addEventListener('DOMContentLoaded',translatePlaceholders);
})();
