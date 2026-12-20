(() => {
  'use strict';
  const page=window.KMCLabelPage,brother=window.KMCBrother;
  if(!page || !brother)return;
  const lang=page.language.split('-')[0];
  const rows={
    labels:['Labels','Labels','Étiquettes'],customer:['Klantlabel','Customer label','Étiquette client'],categories:['Macarons en sweets apart','Separate macarons and sweets','Macarons et douceurs séparés'],both:['Klantlabel + aparte labels','Customer label + separate labels','Étiquette client + étiquettes séparées'],
    print:['Afdrukken met Brother','Print with Brother','Imprimer avec Brother'],settings:['Brother instellen','Brother setup','Configurer Brother'],check:['Koppeling controleren','Check connection','Vérifier la connexion'],printer:['Printernaam in Windows','Printer name in Windows','Nom de l’imprimante Windows'],template:['Sjabloon op deze pc','Template on this PC','Modèle sur ce PC'],
    help:['Eenmalig op de Windows-pc bij de printer: installeer b-PAC en de Chrome-extensie en bewaar het sjabloon.','Once on the Windows PC connected to the printer: install b-PAC and the Chrome extension and save the template.','Sur le PC Windows connecté à l’imprimante : installez b-PAC et l’extension Chrome, puis enregistrez le modèle.'],
    saveTemplate:[' — bewaar als C:\\KissMyCookie\\klantlabel.lbx. Open het eenmalig in P-touch, kies de QL-700 en de doorlopende 62 mm-rol, controleer Automatische lengte en sla op.',' — save as C:\\KissMyCookie\\klantlabel.lbx. Open once in P-touch, select the QL-700 and 62 mm continuous roll, check Auto Length and save.',' — enregistrez dans C:\\KissMyCookie\\klantlabel.lbx. Ouvrez dans P-touch, choisissez la QL-700 et le rouleau continu de 62 mm, vérifiez Longueur automatique et enregistrez.'],
    componentDownload:['Brother b-PAC downloaden','Download Brother b-PAC','Télécharger Brother b-PAC'],extensionDownload:['Brother Chrome-extensie','Brother Chrome extension','Extension Brother pour Chrome'],download:['Kiss My Cookie-sjabloon downloaden','Download Kiss My Cookie template','Télécharger le modèle Kiss My Cookie'],guide:['Installatie en proefafdruk','Setup and test print','Installation et test d’impression'],pdf:['Browser / PDF','Browser / PDF','Navigateur / PDF'],browserHelp:['Afdrukken via browser / PDF','Print via browser / PDF','Imprimer via navigateur / PDF'],browserNote:['62 mm · 100% · geen kop- of voettekst. Bij deze route kan de Windows-driver de paginalengte overschrijven.','62 mm · 100% · no headers or footers. With this route, the Windows driver can override the page length.','62 mm · 100 % · sans en-tête ni pied de page. Avec cette méthode, le pilote Windows peut imposer la longueur de page.'],
    checking:['Koppeling en sjabloon controleren…','Checking connection and template…','Vérification de la connexion et du modèle…'],ready:['Koppeling en sjabloon gevonden. Maak eerst een proefafdruk van één kort en één lang label.','Connection and template found. First test one short and one long label.','Connexion et modèle trouvés. Testez d’abord une étiquette courte et une longue.'],
    sending:['Labels voorbereiden voor Brother…','Preparing labels for Brother…','Préparation des étiquettes pour Brother…'],progress:['{n} van {count} labels verzonden.','{n} of {count} labels submitted.','{n} étiquettes sur {count} envoyées.'],sent:['Alle labels zijn naar Brother verzonden. Controleer de afdrukken en bevestig daarna met “Labels zijn afgedrukt”.','All labels submitted to Brother. Check the printed labels, then confirm with “Labels have been printed”.','Toutes les étiquettes ont été envoyées à Brother. Vérifiez-les puis confirmez avec « Les étiquettes sont imprimées ».'],internalSent:['Label naar Brother verzonden. Controleer de afdruk.','Label submitted to Brother. Check the printed label.','Étiquette envoyée à Brother. Vérifiez l’impression.'],
    partial:['De afdrukopdracht is onderbroken en kan deels afgedrukt zijn. Controleer de printer voordat je opnieuw afdrukt.','Printing was interrupted and some labels may have printed. Check the printer before printing again.','L’impression a été interrompue ; certaines étiquettes ont peut-être été imprimées. Vérifiez avant de réimprimer.'],
    extension:['Installeer eerst de Brother b-PAC-extensie en b-PAC op deze Windows-pc. Open het label daarna opnieuw vanuit het orderoverzicht.','Install the Brother b-PAC extension and b-PAC on this Windows PC, then reopen the label from the order overview.','Installez l’extension Brother b-PAC et b-PAC sur ce PC Windows, puis rouvrez l’étiquette depuis la liste des commandes.'],
    templateError:['Het sjabloon kon niet worden geopend of mist de velden customer, quantity of body. Controleer het .lbx-bestand en het pad.','The template could not be opened or is missing customer, quantity or body. Check the .lbx file and its path.','Le modèle est introuvable ou les champs customer, quantity ou body manquent. Vérifiez le fichier .lbx et son chemin.'],
    printerError:['De printer kon niet worden geselecteerd. Neem de exacte printernaam over uit Windows.','The printer could not be selected. Use its exact name from Windows.','Impossible de sélectionner l’imprimante. Utilisez son nom exact dans Windows.'],
    connection:['Geen verbinding met b-PAC. Controleer of de Brother-component en de extensie geïnstalleerd zijn.','Cannot connect to b-PAC. Check the Brother component and extension are installed.','Connexion à b-PAC impossible. Vérifiez le composant Brother et l’extension.'],
    reload:['Geen tijdige reactie van Brother. Controleer eerst of er al labels zijn afgedrukt. Open de labels daarna opnieuw vanuit het orderoverzicht.','Brother did not respond in time. Check whether any labels printed, then reopen the labels from the order overview.','Brother n’a pas répondu à temps. Vérifiez si des étiquettes ont été imprimées puis rouvrez-les depuis la liste des commandes.'],
    busy:['Er is al een Brother-opdracht actief in een ander labelvenster.','A Brother operation is already running in another label window.','Une opération Brother est déjà en cours dans une autre fenêtre.'],browser:['Gebruik Chrome of Edge op de Windows-pc bij de printer.','Use Chrome or Edge on the Windows PC connected to the printer.','Utilisez Chrome ou Edge sur le PC Windows connecté à l’imprimante.'],operation:['Brother kon de opdracht niet uitvoeren. Controleer de printer, de rol en het sjabloon.','Brother could not complete the operation. Check the printer, roll and template.','Brother n’a pas pu terminer. Vérifiez l’imprimante, le rouleau et le modèle.']
  };
  const t=(key,values={})=>(rows[key][lang==='fr'?2:lang==='en'?1:0]).replace(/\{(\w+)\}/g,(_,name)=>values[name] ?? '');
  const q=selector=>document.querySelector(selector),print=q('#brother-print'),check=q('#brother-check'),status=q('#brother-status'),settings=q('#brother-settings');
  const text=(selector,key)=>q(selector).textContent=t(key);
  text('label[for=label-layout]','labels');text('#label-layout [value=customer]','customer');text('#label-layout [value=categories]','categories');text('#label-layout [value=both]','both');
  text('#brother-print','print');text('#brother-settings>summary','settings');text('#brother-help','help');text('#template-help','saveTemplate');text('#brother-steps a[download]','download');text('#brother-check','check');text('label[for=brother-printer]','printer');text('label[for=brother-template]','template');text('#brother-guide','guide');text('#print','pdf');text('#browser-help-title','browserHelp');
  text('#brother-steps li:nth-child(1)>a','componentDownload');text('#brother-steps li:nth-child(2)>a','extensionDownload');
  text('#print-help','browserNote');
  const storage='kissmycookie.brother';
  try{const saved=JSON.parse(localStorage.getItem(storage));if(saved?.printer)q('#brother-printer').value=saved.printer;if(saved?.template)q('#brother-template').value=saved.template;}catch{}
  function readSettings(){const value={printer:q('#brother-printer').value.trim(),template:q('#brother-template').value.trim()};try{localStorage.setItem(storage,JSON.stringify(value));}catch{}return value;}
  let busy=false,submitted=false;
  function lock(value){busy=value;print.disabled=value || submitted;check.disabled=value;q('#print').disabled=value;q('#label-layout').disabled=value;q('#brother-printer').disabled=value;q('#brother-template').disabled=value;q('#confirm-print').disabled=true;}
  function failure(cause){const keys={template:'templateError',printer:'printerError',timeout:'reload'};status.textContent=t(keys[cause.code] || (rows[cause.code]?cause.code:'operation'));settings.open=true;}
  check.addEventListener('click',async()=>{
    if(busy)return;lock(true);status.textContent=t('checking');
    try{await brother.check(readSettings());status.textContent=t('ready');}
    catch(cause){failure(cause);}finally{lock(false);}
  });
  print.addEventListener('click',async()=>{
    if(busy || submitted)return;lock(true);status.textContent=t('sending');let success=false;
    try{
      await brother.print(readSettings(),page.getBrotherFields(),(n,count)=>{submitted=true;status.textContent=t('progress',{n,count});});
      submitted=true;success=true;status.textContent=t(page.internal?'internalSent':'sent');
    }catch(cause){failure(cause);if(cause.mayHavePrinted || cause.code==='timeout'){submitted=true;status.textContent=t('partial')+' '+status.textContent;}}
    finally{lock(false);if(success && !page.internal)q('#confirm-print').disabled=false;}
  });
  window.addEventListener('kmc:labels-rendered',()=>{if(!busy){submitted=false;print.disabled=false;status.textContent='';}});
})();
