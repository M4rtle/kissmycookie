(() => {
  const rows=[
    ['Meldingen op je gsm','Notifications on your phone','Notifications sur votre téléphone'],
    ['Ontvang een melding bij elke nieuwe voorbestelling via de website, ook als de app niet openstaat. Schakel dit afzonderlijk in op elke gsm.','Receive a notification for each new website preorder, even when the app is closed. Enable this separately on each phone.','Recevez une notification pour chaque nouvelle précommande du site, même lorsque l’application est fermée. Activez cette option sur chaque téléphone.'],
    ['Komt een testmelding op je Xiaomi niet aan? Controleer of Chrome meldingen mag tonen en beperk de batterijbesparing voor Chrome indien nodig.','No test notification on your Xiaomi? Check that Chrome is allowed to show notifications and reduce battery restrictions for Chrome if needed.','Pas de notification de test sur votre Xiaomi ? Vérifiez que Chrome peut afficher des notifications et réduisez ses restrictions de batterie si nécessaire.'],
    ['Meldingen inschakelen','Enable notifications','Activer les notifications'],
    ['Meldingen uitschakelen','Disable notifications','Désactiver les notifications'],
    ['Testmelding sturen','Send test notification','Envoyer une notification de test'],
    ['Meldingen staan uit op dit toestel.','Notifications are off on this device.','Les notifications sont désactivées sur cet appareil.'],
    ['Meldingen staan aan op dit toestel.','Notifications are on on this device.','Les notifications sont activées sur cet appareil.'],
    ['Schakel meldingen opnieuw in om dit toestel opnieuw te koppelen.','Enable notifications again to reconnect this device.','Réactivez les notifications pour reconnecter cet appareil.'],
    ['Deze browser ondersteunt geen meldingen. Open de opvolgapp via Chrome op je gsm.','This browser does not support notifications. Open the management app in Chrome on your phone.','Ce navigateur ne prend pas en charge les notifications. Ouvrez l’application de gestion dans Chrome sur votre téléphone.'],
    ['Meldingen zijn geblokkeerd. Sta ze toe in de site-instellingen van je browser en de meldingsinstellingen van je gsm.','Notifications are blocked. Allow them in your browser’s site settings and your phone’s notification settings.','Les notifications sont bloquées. Autorisez-les dans les paramètres du site et les paramètres de notification de votre téléphone.'],
    ['Meldingen konden niet worden geladen. Vernieuw de app en probeer opnieuw.','Notifications could not be loaded. Refresh the app and try again.','Impossible de charger les notifications. Actualisez l’application et réessayez.'],
    ['Inschakelen is niet gelukt. Controleer je internetverbinding en probeer opnieuw.','Could not enable notifications. Check your internet connection and try again.','Impossible d’activer les notifications. Vérifiez votre connexion internet et réessayez.'],
    ['Uitschakelen is niet gelukt. Probeer opnieuw.','Could not disable notifications. Please try again.','Impossible de désactiver les notifications. Réessayez.'],
    ['Testmelding verstuurd. Controleer de meldingen op je gsm.','Test notification sent. Check the notifications on your phone.','Notification de test envoyée. Consultez les notifications sur votre téléphone.'],
    ['De testmelding kon niet worden verstuurd. Schakel meldingen uit en opnieuw in en probeer opnieuw.','The test notification could not be sent. Disable and re-enable notifications, then try again.','Impossible d’envoyer la notification de test. Désactivez puis réactivez les notifications et réessayez.']
  ];
  rows.forEach((row,index)=>{window.KMCTranslations.copy['push'+index]=row;window.KMCTranslations.dynamic[row[0]]=row.slice(1);});
})();
