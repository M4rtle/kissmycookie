(() => {
  'use strict';
  const form=document.querySelector('#public-preorder');
  if(!form)return;
  const t=(text,params)=>I18n.t(text,params), fields=form.querySelector('fieldset'), lines=form.querySelector('#preorder-lines');
  const status=document.querySelector('#preorder-status'), availability=document.querySelector('#preorder-availability'), boxBar=form.querySelector('#preorder-boxes');
  const names=new Map(KMCWishlistProducts), MAX_BOXES=10;
  // Each box is packed and labelled separately; one name covers all of them.
  const newBox=quantities=>({id:crypto.randomUUID(),quantities:new Map(quantities)});
  let boxes=[newBox()], active=0;
  let busy=false, id=crypto.randomUUID(), signature='', message='', sent=false, estimateTimer, estimateVersion=0, selection=null, refreshing=false;
  const estimate=document.querySelector('#preorder-estimate');
  const itemsOf=box=>[...box.quantities].filter(([,n])=>n>0).map(([product,quantity])=>({product,quantity}));
  const countOf=box=>itemsOf(box).reduce((sum,i)=>sum+i.quantity,0);
  function validateName(){
    const first=form.elements.firstName,last=form.elements.lastName;
    first.setCustomValidity(first.value.trim()?'':t('Vul je voornaam in.'));
    last.setCustomValidity(!last.value.trim()?t('Vul je achternaam in.'):(first.value.trim()+' '+last.value.trim()).length>100?t('Gebruik maximaal 100 tekens voor je volledige naam.'):'');
  }
  form.addEventListener('input',validateName);
  form.addEventListener('input',()=>{if(sent){sent=false;message='';status.textContent='';status.dataset.tone='info';}});
  function updateEstimate(){
    clearTimeout(estimateTimer);const version=++estimateVersion,data=available();
    // One estimate for everything: quantities are added up across all boxes.
    const totals=new Map();for(const box of boxes)for(const i of itemsOf(box))totals.set(i.product,(totals.get(i.product) || 0)+i.quantity);
    const items=[...totals].map(([product,quantity])=>({product,quantity})), pieces=items.reduce((s,i)=>s+i.quantity,0);
    const prefix=boxes.length>1?t('{boxes} doosjes · {pieces} stuks',{boxes:boxes.length,pieces})+' · ':'';
    estimate.textContent=items.length?prefix+t('Prijsinschatting laden…'):t('Kies je aantallen om een prijsinschatting te zien.');
    if(!data || !items.length)return;
    if(pieces>300){estimate.textContent=prefix+t('Je kunt maximaal 300 stuks per aanvraag doorgeven. Neem voor grotere aantallen contact op via WhatsApp.');return;}
    estimateTimer=setTimeout(async()=>{
      try{
        const r=await fetch('/api/wishlist/estimate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({round:data.round.id,selectionRevision:data.selectionRevision,items})});
        if(!r.ok)throw new Error('HTTP '+r.status);const result=await r.json();if(version!==estimateVersion)return;
        estimate.textContent=prefix+(result.complete?t('Prijsinschatting: {price}',{price:new Intl.NumberFormat(I18n.language,{style:'currency',currency:'EUR'}).format(result.totalCents/100)}):t('Voor deze combinatie volgt de prijsinschatting via WhatsApp.'));
      }catch(error){console.warn('Voorbestelling: prijsinschatting niet beschikbaar.',error.message);if(version===estimateVersion)estimate.textContent=t('Prijsinschatting even niet beschikbaar. Controleer je aantallen of vraag ons via WhatsApp.');}
    },250);
  }
  function available(){const d=selection;return d?.available && ['planned','baking','stock','ended'].includes(d.round?.state) && d.products?.length ? d : null;}
  async function refresh(){
    if(refreshing)return;refreshing=true;
    try{
      const requested=new URLSearchParams(location.search).get('bakronde');
      const r=await fetch('/api/wishlist/selection'+(requested?'?round='+encodeURIComponent(requested):''),{cache:'no-store'});
      if(!r.ok)throw new Error();const d=await r.json();
      const stock=(d.stock || []).find(item=>item.round.id===d.round?.id);
      selection={available:true,round:d.round,products:['stock','ended'].includes(d.round?.state)?(stock?.products || []):d.selection.products,selectionRevision:d.selection.revision,stock,displayProducts:[...new Set([...d.selection.products,...(stock?.products || [])])]};
    }catch{selection=null;}
    finally{refreshing=false;render();}
  }
  function fillTab(button,box,index){
    const count=countOf(box), badge=document.createElement('span');
    badge.className='preorder-box-count';badge.textContent=count?t('{count} st.',{count}):'';
    button.replaceChildren(t('Doosje {n}',{n:index+1}),badge);
  }
  function select(index,focus){active=index;signature='';render();if(focus)boxBar.querySelector('[aria-pressed=true]')?.focus();}
  function renderBoxes(){
    boxBar.replaceChildren();
    const tabs=document.createElement('div');tabs.className='preorder-box-tabs';tabs.setAttribute('role','group');tabs.setAttribute('aria-label',t('Doosjes'));
    boxes.forEach((box,index)=>{
      const button=document.createElement('button');button.type='button';button.className='preorder-box-tab';
      fillTab(button,box,index);button.setAttribute('aria-pressed',String(index===active));
      button.addEventListener('click',()=>select(index,true));tabs.append(button);
    });
    if(boxes.length<MAX_BOXES){
      const add=document.createElement('button');add.type='button';add.className='preorder-box-tab preorder-box-add';add.textContent='+ '+t('Doosje toevoegen');add.setAttribute('aria-label',t('Doosje toevoegen'));
      add.addEventListener('click',()=>{boxes.push(newBox());select(boxes.length-1,true);});tabs.append(add);
    }
    boxBar.append(tabs);
    const tools=document.createElement('div');tools.className='preorder-box-tools';
    const heading=document.createElement('p');heading.className='preorder-box-heading';
    heading.textContent=boxes.length>1?t('Je vult nu doosje {n} van {count}.',{n:active+1,count:boxes.length}):t('Bestel je meerdere doosjes, bv. als cadeau? Voeg een doosje toe. Elk doosje wordt apart ingepakt.');
    tools.append(heading);
    const tool=(label,fn,disabled)=>{const b=document.createElement('button');b.type='button';b.className='preorder-box-action';b.textContent=t(label);b.disabled=disabled;b.addEventListener('click',fn);tools.append(b);};
    tool('Dit doosje kopiëren',()=>{boxes.splice(active+1,0,newBox(boxes[active].quantities));select(active+1,true);},boxes.length>=MAX_BOXES || !countOf(boxes[active]));
    if(boxes.length>1)tool('Dit doosje verwijderen',()=>{boxes.splice(active,1);select(Math.min(active,boxes.length-1),true);},false);
    boxBar.append(tools);
  }
  function render(){
    const data=available();
    fields.disabled=busy || !data;
    form.dataset.round=data?.round.id || '';form.dataset.selectionRevision=data?.selectionRevision ?? '';
    availability.hidden=!!data;
    availability.textContent=data?'':t('Voorbestellen kan zodra de bakselectie gepubliceerd is. Bekijk het aanbod en de praktische afspraken via WhatsApp.');
    for(const link of document.querySelectorAll('.preorder-link'))link.hidden=!data;
    const next=JSON.stringify([data?.round.id,data?.products,selection?.displayProducts,selection?.round?.state,I18n.language,boxes.length,active]);
    if(signature!==next){
      signature=next;lines.replaceChildren();renderBoxes();
      const box=boxes[active];
      const ids=new Set([...(data?.products || []),...(['stock','ended'].includes(selection?.round?.state)?selection.displayProducts:[]),...[...box.quantities].filter(([,n])=>n>0).map(([id])=>id)]);
      for(const product of ids){
        const label=document.createElement('label');label.className='preorder-line';
        const [type,slug]=product.split(':');
        const source=document.querySelector(type==='macaron'?'#product-grid [data-flavor="'+slug+'"] img':'#sweets [data-sweet="'+slug+'"] img');
        const thumbnail=document.createElement('span');thumbnail.className='preorder-thumbnail';
        if(source){const image=source.cloneNode();image.removeAttribute('data-i18n-alt');image.alt='';image.width=64;image.height=64;image.loading='lazy';thumbnail.append(image);}
        const name=document.createElement('span');name.textContent=t(names.get(product) || product)+' · '+t(product.startsWith('macaron:')?'Macaron':'Cookies & sweets');
        if(!data?.products.includes(product) && !['stock','ended'].includes(selection?.round?.state))name.textContent+=' · '+t('Niet meer in het aanbod: zet het aantal op 0.');
        const stock=document.createElement('span');stock.className='preorder-stock';stock.id='preorder-stock-'+product.replace(':','-');stock.dataset.stock=product;name.append(stock);
        const input=document.createElement('input');input.type='number';input.setAttribute('aria-describedby',stock.id);input.min='0';input.max=data?.products.includes(product)?'100':'0';input.disabled=!data?.products.includes(product) && !(box.quantities.get(product)>0);input.step='1';input.inputMode='numeric';input.value=box.quantities.get(product) || 0;
        input.dataset.product=product;
        input.setAttribute('aria-label',t('Aantal')+': '+t(names.get(product) || product)+(boxes.length>1?' · '+t('Doosje {n}',{n:active+1}):''));
        input.addEventListener('input',()=>{
          box.quantities.set(product,Number.isFinite(input.valueAsNumber)?input.valueAsNumber:0);
          const tab=boxBar.querySelectorAll('.preorder-box-tab')[active];if(tab)fillTab(tab,box,active);
          const copy=[...boxBar.querySelectorAll('.preorder-box-action')][0];if(copy)copy.disabled=boxes.length>=MAX_BOXES || !countOf(box);
          updateEstimate();
        });
        label.append(thumbnail,name,input);lines.append(label);
      }
      updateEstimate();
    }
    // Update stock in place, so a refresh never replaces a field someone is typing in.
    for(const note of lines.querySelectorAll('[data-stock]'))KMCShowStock(note,selection?.stock,note.dataset.stock,['stock','ended'].includes(selection?.round?.state));
    status.textContent=message?t(message.text || message,message.params):'';status.dataset.tone=sent?'success':'info';
    form.querySelector('button[type=submit]').textContent=boxes.length>1?t(busy?'Even verzenden…':'{count} doosjes voorbestellen',{count:boxes.length}):t(busy?'Even verzenden…':'Voorbestelling doorgeven');
  }
  form.addEventListener('submit',async event=>{
    event.preventDefault();validateName();if(busy || !form.reportValidity())return;
    const data=available();if(!data)return;
    const filled=boxes.map(itemsOf);
    if(!filled.some(items=>items.length)){message='Kies minstens één product met een aantal.';render();return;}
    const empty=filled.findIndex(items=>!items.length);
    if(empty>=0){message={text:'Doosje {n} is nog leeg. Vul het aan of verwijder het.',params:{n:empty+1}};active=empty;signature='';render();return;}
    if(filled.flat().reduce((sum,i)=>sum+i.quantity,0)>300){message='Je kunt maximaal 300 stuks per aanvraag doorgeven. Neem voor grotere aantallen contact op via WhatsApp.';render();return;}
    busy=true;sent=false;message='';render();
    try{
      const customer=form.elements.firstName.value.trim()+' '+form.elements.lastName.value.trim();
      const payload={id,round:data.round.id,selectionRevision:data.selectionRevision,customer,website:form.elements.website.value};
      if(boxes.length===1)payload.items=filled[0];else payload.boxes=boxes.map((box,index)=>({id:box.id,items:filled[index]}));
      const response=await fetch('/api/wishlist/preorders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
      if(!response.ok){message=response.status===409?'Het aanbod is intussen gewijzigd. Vernieuw de pagina en controleer je keuze.':response.status===429?'Er komen veel aanvragen binnen. Probeer over een minuut opnieuw of neem contact op via WhatsApp.':'Verzenden is niet gelukt. Controleer je naam en aantallen en probeer opnieuw.';return;}
      const count=boxes.length;
      form.reset();boxes=[newBox()];active=0;signature='';id=crypto.randomUUID();sent=true;
      message=count>1?{text:'Je aanvraag voor {count} doosjes is ontvangen. Dit is nog geen bevestigde bestelling. Praktische afspraken verlopen via WhatsApp.',params:{count}}:'Je aanvraag is ontvangen. Dit is nog geen bevestigde bestelling. Praktische afspraken verlopen via WhatsApp.';
    }catch{message='Verzenden is niet gelukt. Je invoer blijft staan. Probeer opnieuw.';}
    finally{busy=false;signature='';render();if(sent)document.dispatchEvent(new Event('kmc:preorder-sent'));}
  });
  document.addEventListener('bakeselectionchange',refresh);document.addEventListener('languagechange',()=>{validateName();render();});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});render();refresh();
})();
