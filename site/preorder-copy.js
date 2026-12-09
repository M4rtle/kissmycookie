(() => {
  const rows=[
    ['JOUW KEUZE VOOR DEZE BAKRONDE','YOUR CHOICE FOR THIS BAKING ROUND','VOTRE CHOIX POUR CETTE FOURNÉE'],
    ['Geef je voorbestelling door.','Send your preorder.','Envoyez votre précommande.'],
    ['Vul je naam en aantallen in. Je geeft een aanvraag door, nog geen bevestigde bestelling. Praktische afspraken verlopen via WhatsApp.','Enter your name and quantities. This is a request, not yet a confirmed order. Practical arrangements are made via WhatsApp.','Indiquez votre nom et les quantités. Il s’agit d’une demande, pas encore d’une commande confirmée. Les modalités pratiques se règlent via WhatsApp.'],
    ['Hoe we je gegevens gebruiken','How we use your data','Comment nous utilisons vos données'],
    ['Je naam','Your name','Votre nom'],
    ['De prijsinschatting is een richtprijs. Brownies en pecan pie zijn porties van ongeveer 7 × 7 cm. Vraag bij allergieën vóór het doorgeven naar ingrediënten en allergenen.','The estimate is indicative. Brownies and pecan pie are portions of about 7 × 7 cm. If you have allergies, ask about ingredients and allergens before submitting.','L’estimation est indicative. Les brownies et la pecan pie sont des portions d’environ 7 × 7 cm. En cas d’allergie, renseignez-vous sur les ingrédients et allergènes avant d’envoyer.'],
    ['Voorbestelling doorgeven','Send preorder','Envoyer la précommande'],
    ['Voorbestellingen','Preorders','Précommandes'],
    ['Als je een voorbestelling doorgeeft, bewaren we je naam, gekozen producten en aantallen in ons afgeschermde besteloverzicht om je aanvraag en de bakronde op te volgen. Deze gegevens zijn niet openbaar. Er wordt geen automatische bestelbevestiging verstuurd. Neem via WhatsApp contact op voor vragen over je aanvraag of je gegevens.','When you submit a preorder, we store your name, chosen products and quantities in our private order overview to manage your request and the baking round. This data is not public. No automatic order confirmation is sent. Contact us via WhatsApp with questions about your request or your data.','Lorsque vous envoyez une précommande, nous conservons votre nom, les produits choisis et les quantités dans notre suivi privé pour gérer votre demande et la fournée. Ces données ne sont pas publiques. Aucune confirmation automatique de commande n’est envoyée. Contactez-nous via WhatsApp pour toute question sur votre demande ou vos données.'],
    ['Voor {round}','For {round}','Pour {round}'],
    ['Voorbestellen kan zodra de bakselectie gepubliceerd is. Bekijk het aanbod en de praktische afspraken via WhatsApp.','Preorders open once the baking selection is published. Find the range and practical details via WhatsApp.','Les précommandes ouvrent lorsque la sélection est publiée. Retrouvez l’offre et les informations pratiques via WhatsApp.'],
    ['Niet meer in het aanbod: zet het aantal op 0.','No longer offered: set the quantity to 0.','N’est plus proposé : mettez la quantité à 0.'],
    ['Aantal','Quantity','Quantité'],
    ['Kies minstens één product met een aantal.','Choose at least one product and quantity.','Choisissez au moins un produit et une quantité.'],
    ['Je kunt maximaal 300 stuks per aanvraag doorgeven. Neem voor grotere aantallen contact op via WhatsApp.','You can request up to 300 items. For larger quantities, contact us via WhatsApp.','Vous pouvez demander jusqu’à 300 pièces. Pour des quantités supérieures, contactez-nous via WhatsApp.'],
    ['Het aanbod is intussen gewijzigd. Vernieuw de pagina en controleer je keuze.','The selection has changed. Refresh the page and check your choices.','L’offre a changé. Actualisez la page et vérifiez votre choix.'],
    ['Er komen veel aanvragen binnen. Probeer over een minuut opnieuw of neem contact op via WhatsApp.','We are receiving many requests. Try again in a minute or contact us via WhatsApp.','Nous recevons beaucoup de demandes. Réessayez dans une minute ou contactez-nous via WhatsApp.'],
    ['Verzenden is niet gelukt. Controleer je naam en aantallen en probeer opnieuw.','Submission failed. Check your name and quantities and try again.','L’envoi a échoué. Vérifiez votre nom et les quantités et réessayez.'],
    ['Je aanvraag is ontvangen. Dit is nog geen bevestigde bestelling. Praktische afspraken verlopen via WhatsApp.','Your request has been received. This is not yet a confirmed order. Practical arrangements are made via WhatsApp.','Votre demande a été reçue. Il ne s’agit pas encore d’une commande confirmée. Les modalités pratiques se règlent via WhatsApp.'],
    ['Verzenden is niet gelukt. Je invoer blijft staan. Probeer opnieuw.','Submission failed. Your entries have been kept. Try again.','L’envoi a échoué. Vos données sont conservées dans le formulaire. Réessayez.'],
    ['Even verzenden…','Sending…','Envoi en cours…'],
    ['Prijsinschatting laden…','Loading estimate…','Chargement de l’estimation…'],
    ['Kies je aantallen om een prijsinschatting te zien.','Choose quantities to see an estimate.','Choisissez les quantités pour voir une estimation.'],
    ['Prijsinschatting: {price}','Estimated price: {price}','Prix estimé : {price}'],
    ['Voor deze combinatie volgt de prijsinschatting via WhatsApp.','The estimate for this combination will follow via WhatsApp.','L’estimation de cette combinaison suivra via WhatsApp.'],
    ['Prijsinschatting even niet beschikbaar. Controleer je aantallen of vraag ons via WhatsApp.','The estimate is temporarily unavailable. Check your quantities or ask us via WhatsApp.','L’estimation est temporairement indisponible. Vérifiez les quantités ou contactez-nous via WhatsApp.'],
    ['Geef je keuze en aantallen door via het voorbestelformulier. Praktische afspraken verlopen via WhatsApp.','Send your choices and quantities using the preorder form. Practical arrangements are made via WhatsApp.','Envoyez votre choix et les quantités via le formulaire de précommande. Les modalités pratiques se règlent via WhatsApp.'],
    ['Voornaam','First name','Prénom'],
    ['Achternaam','Last name','Nom de famille'],
    ['Vul je voornaam in.','Enter your first name.','Indiquez votre prénom.'],
    ['Vul je achternaam in.','Enter your last name.','Indiquez votre nom de famille.'],
    ['Gebruik maximaal 100 tekens voor je volledige naam.','Use no more than 100 characters for your full name.','Utilisez au maximum 100 caractères pour votre nom complet.'],
    ['Bekijk de volledige Kiss My Cookie-website','Visit the full Kiss My Cookie website','Voir le site complet de Kiss My Cookie']
  ];
  rows.forEach((row,index)=>{window.KMCTranslations.copy['publicPreorder'+index]=row;window.KMCTranslations.dynamic[row[0]]=row.slice(1);});
  window.KMCTranslations.copy.copy103=['Kies uit de gepubliceerde bakselectie en geef je naam en aantallen door via het voorbestelformulier. Praktische afspraken verlopen via WhatsApp.','Choose from the published baking selection and send your name and quantities using the preorder form. Practical arrangements are made via WhatsApp.','Choisissez dans la sélection publiée et envoyez votre nom et les quantités via le formulaire de précommande. Les modalités pratiques se règlent via WhatsApp.'];
  window.KMCTranslations.copy.copy99=rows[26];
})();
