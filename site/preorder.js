(() => {
  'use strict';
  const form=document.querySelector('#public-preorder');
  if(!form)return;
  const t=(text,params)=>I18n.t(text,params), fields=form.querySelector('fieldset'), lines=form.querySelector('#preorder-lines');
  const status=document.querySelector('#preorder-status'), availability=document.querySelector('#preorder-availability');
  const names=new Map(KMCWishlistProducts), quantities=new Map();
  let busy=false, id=crypto.randomUUID(), signature='', message='', sent=false, estimateTimer, estimateVersion=0, selection=null, refreshing=false;
  const estimate=document.querySelector('#preorder-estimate');
  function validateName(){
    const first=form.elements.firstName,last=form.elements.lastName;
    first.setCustomValidity(first.value.trim()?'':t('Vul je voornaam in.'));
    last.setCustomValidity(!last.value.trim()?t('Vul je achternaam in.'):(first.value.trim()+' '+last.value.trim()).length>100?t('Gebruik maximaal 100 tekens voor je volledige naam.'):'');
  }
  form.addEventListener('input',validateName);
  form.addEventListener('input',()=>{if(sent){sent=false;message='';status.textContent='';status.dataset.tone='info';}});
  function updateEstimate(){
    clearTimeout(estimateTimer);const version=++estimateVersion,data=available();
    const items=[...quantities].filter(([,n])=>n>0).map(([product,quantity])=>({product,quantity}));
    estimate.textContent=t(items.length?'Prijsinschatting laden…':'Kies je aantallen om een prijsinschatting te zien.');
    if(!data || !items.length)return;
    estimateTimer=setTimeout(async()=>{
      try{
        const r=await fetch('/api/wishlist/estimate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({round:data.round.id,selectionRevision:data.selectionRevision,items})});
        if(!r.ok)throw new Error('HTTP '+r.status);const result=await r.json();if(version!==estimateVersion)return;
        estimate.textContent=result.complete?t('Prijsinschatting: {price}',{price:new Intl.NumberFormat(I18n.language,{style:'currency',currency:'EUR'}).format(result.totalCents/100)}):t('Voor deze combinatie volgt de prijsinschatting via WhatsApp.');
      }catch(error){console.warn('Voorbestelling: prijsinschatting niet beschikbaar.',error.message);if(version===estimateVersion)estimate.textContent=t('Prijsinschatting even niet beschikbaar. Controleer je aantallen of vraag ons via WhatsApp.');}
    },250);
  }
  function available(){const d=selection;return d?.available && ['planned','baking'].includes(d.round?.state) && d.products?.length ? d : null;}
  async function refresh(){
    if(refreshing)return;refreshing=true;
    try{
      const requested=new URLSearchParams(location.search).get('bakronde');
      const r=await fetch('/api/wishlist/selection'+(requested?'?round='+encodeURIComponent(requested):''),{cache:'no-store'});
      if(!r.ok)throw new Error();const d=await r.json();
      selection={available:true,round:d.round,products:d.selection.products,selectionRevision:d.selection.revision};
    }catch{selection=null;}
    finally{refreshing=false;render();}
  }
  function render(){
    const data=available();
    fields.disabled=busy || !data;
    form.dataset.round=data?.round.id || '';form.dataset.selectionRevision=data?.selectionRevision ?? '';
    availability.hidden=!!data;
    availability.textContent=data?'':t('Voorbestellen kan zodra de bakselectie gepubliceerd is. Bekijk het aanbod en de praktische afspraken via WhatsApp.');
    for(const link of document.querySelectorAll('.preorder-link'))link.hidden=!data;
    const next=JSON.stringify([data?.round.id,data?.products,I18n.language]);
    if(signature!==next){
      signature=next;lines.replaceChildren();
      const ids=new Set([...(data?.products || []),...[...quantities].filter(([,n])=>n>0).map(([id])=>id)]);
      for(const product of ids){
        const label=document.createElement('label');label.className='preorder-line';
        const [type,slug]=product.split(':');
        const source=document.querySelector(type==='macaron'?'#product-grid [data-flavor="'+slug+'"] img':'#sweets [data-sweet="'+slug+'"] img');
        const thumbnail=document.createElement('span');thumbnail.className='preorder-thumbnail';
        if(source){const image=source.cloneNode();image.removeAttribute('data-i18n-alt');image.alt='';image.width=64;image.height=64;image.loading='lazy';thumbnail.append(image);}
        const name=document.createElement('span');name.textContent=t(names.get(product) || product)+' · '+t(product.startsWith('macaron:')?'Macaron':'Cookies & sweets');
        if(!data?.products.includes(product))name.textContent+=' · '+t('Niet meer in het aanbod: zet het aantal op 0.');
        const input=document.createElement('input');input.type='number';input.min='0';input.max=data?.products.includes(product)?'100':'0';input.step='1';input.inputMode='numeric';input.value=quantities.get(product) || 0;
        input.dataset.product=product;
        input.setAttribute('aria-label',t('Aantal')+': '+t(names.get(product) || product));
        input.addEventListener('input',()=>{quantities.set(product,input.valueAsNumber);updateEstimate();});
        label.append(thumbnail,name,input);lines.append(label);
      }
      updateEstimate();
    }
    status.textContent=message?t(message):'';status.dataset.tone=sent?'success':'info';
    form.querySelector('button[type=submit]').textContent=t(busy?'Even verzenden…':'Voorbestelling doorgeven');
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();validateName();if(busy || !form.reportValidity())return;
    const data=available();if(!data)return;
    const items=[...quantities].filter(([,quantity])=>quantity>0).map(([product,quantity])=>({product,quantity}));
    if(!items.length){message='Kies minstens één product met een aantal.';render();return;}
    if(items.reduce((sum,i)=>sum+i.quantity,0)>300){message='Je kunt maximaal 300 stuks per aanvraag doorgeven. Neem voor grotere aantallen contact op via WhatsApp.';render();return;}
    busy=true;sent=false;message='';render();
    try{
      const response=await fetch('/api/wishlist/preorders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,round:data.round.id,selectionRevision:data.selectionRevision,customer:form.elements.firstName.value.trim()+' '+form.elements.lastName.value.trim(),website:form.elements.website.value,items})});
      if(!response.ok){message=response.status===409?'Het aanbod is intussen gewijzigd. Vernieuw de pagina en controleer je keuze.':response.status===429?'Er komen veel aanvragen binnen. Probeer over een minuut opnieuw of neem contact op via WhatsApp.':'Verzenden is niet gelukt. Controleer je naam en aantallen en probeer opnieuw.';return;}
      form.reset();quantities.clear();signature='';id=crypto.randomUUID();sent=true;
      message='Je aanvraag is ontvangen. Dit is nog geen bevestigde bestelling. Praktische afspraken verlopen via WhatsApp.';
    }catch{message='Verzenden is niet gelukt. Je invoer blijft staan. Probeer opnieuw.';}
    finally{busy=false;render();}
  });
  document.addEventListener('bakeselectionchange',refresh);document.addEventListener('languagechange',()=>{validateName();render();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});render();refresh();
})();
