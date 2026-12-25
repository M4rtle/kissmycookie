(() => {
  'use strict';
  const q = selector => document.querySelector(selector), t = (value,params) => I18n.t(value,params);
  const storageKey = 'kissmycookie.wishlist.admin';
  const statusNames = {planned:'Gepland',baking:'Aan het bakken',stock:'Bakken klaar / voorraadverkoop',closed:'Afgesloten',ended:'Bakperiode afgelopen'};
  let key, data, busy = false, updated, selectedRound, dirtyMode = null;
  let draft = new Set(), stockDraft = new Map(), stockSnapshot = '';
  let shareSignature = '';
  const selectedLabels=new Set(), printJobs=new Map();
  const collapsedCustomers=new Set();
  // One block per customer per stage (to process, ready, cancelled); each folds on its own.
  const collapseKey=group=>data.selected+':'+group;
  function setCustomerCollapsed(customer,collapsed){
    const key=collapseKey(customer);if(collapsed)collapsedCustomers.add(key);else collapsedCustomers.delete(key);
    for(const group of document.querySelectorAll('.order-customer-group'))if(group.dataset.customerKey===customer){
      group.querySelector('.customer-orders').hidden=collapsed;group.classList.toggle('is-collapsed',collapsed);
      const button=group.querySelector('[data-action=collapse]');button.setAttribute('aria-expanded',String(!collapsed));button.title=t(collapsed?'Orders tonen':'Orders inklappen');
    }
    updateFoldToggle();
  }
  // "Alles uitklappen" as soon as one customer block is folded, else "Alles inklappen".
  function updateFoldToggle(){
    const groups=[...document.querySelectorAll('.order-customer-group')],folded=groups.some(group=>group.querySelector('.customer-orders').hidden);
    q('#collapse-customers').hidden=folded;q('#expand-customers').hidden=!folded;
  }
  // Mobile: one stage at a time (to process, ready, cancelled).
  let orderStageView='pending';
  function setOrderStage(stage){
    orderStageView=stage;
    for(const button of document.querySelectorAll('#order-stage-switch [data-stage]'))button.setAttribute('aria-pressed',String(button.dataset.stage===stage));
    for(const section of document.querySelectorAll('.order-stage'))section.classList.toggle('is-current',section.dataset.stage===stage);
  }
  const tabs = ['bake','stock','orders','recipes','production','analytics','settings'];
  let activeTab = new URLSearchParams(location.search).get('view') || 'analytics';
  if (!tabs.includes(activeTab)) activeTab='analytics';
  selectedRound = new URLSearchParams(location.search).get('round') || undefined;
  let orderId = crypto.randomUUID(), orderItems = [];
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (fragment.has('key')) {
    key = fragment.get('key'); history.replaceState(null,'',location.pathname+location.search);
    try { localStorage.setItem(storageKey,key); } catch { /* Works until closed. */ }
  } else { try { key = localStorage.getItem(storageKey); } catch { /* Access message below. */ } }
  const current = () => data?.rounds.find(r=>r.id === data.selected);
  const editingStatus = round => round?.state === 'ended' ? round.status : round?.state || 'planned';
  const message = (value,tone='info') => { q('#admin-status').textContent = t(value);q('#admin-status').dataset.tone=tone; };
  function closeMore(){q('#nav-more').setAttribute('aria-expanded','false');}
  function setTab(tab,focus=false,analytics=true) {
    activeTab=tab;
    const headings={recipes:['Receptenboek','Je basisrecepten en gedeelde vullingen.'],production:['Productieplanning','Van gewenste stuks naar bereidingen en ingrediënten.'],bake:['Bakronde','Kies je assortiment en plan je volgende bakronde.'],stock:['Voorraad','Een helder overzicht van wat klaar is voor verkoop.'],orders:['Orders','Bestellingen, klantgegevens en labels op één plek.'],analytics:['Overzicht','Wat er nog te doen is en hoe bezoekers je vinden.'],settings:['Instellingen','Je persoonlijke toegang en de app op je toestellen.']};
    for (const button of document.querySelectorAll('[data-tab]')) button.setAttribute('aria-pressed',String(button.dataset.tab===tab));
    q('#nav-more').classList.toggle('is-current',Boolean(q('#nav-more-panel [data-tab="'+tab+'"]')));if(focus)closeMore();
    for (const id of tabs) q('#tab-'+id).hidden=id!==tab;
    q('#tab-planning').hidden=tab!=='bake';
    q('#round-context').hidden=tab==='settings';
    q('#round-readonly').hidden=current()?.status!=='closed' || tab==='settings';
    q('#new-order').hidden=tab!=='orders' || !data;
    q('#workspace-title').textContent=t(headings[tab][0]);
    q('#workspace-description').textContent=t(headings[tab][1]);
    document.title=t(headings[tab][0])+' · Kiss My Cookie';
    if(focus){history.replaceState(null,'',location.pathname+(tab==='analytics'?'':'?view='+tab));q('#workspace-title').focus({preventScroll:true});window.scrollTo({top:0,behavior:'instant'});message('');}
    if(tab==='analytics' && data && analytics)document.dispatchEvent(new Event('kmc:analytics-open'));
  }
  const normalized = value => value.toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  function applyFilters() {
    for (const [prefix,selector] of [['product','#results tr'],['stock','#stock-results .admin-stock-row'],['order','#order-list .order-card']]) {
      const search=normalized(q('#'+prefix+'-search').value.trim()), filter=q('#'+prefix+'-filter').value;
      const rows=[...document.querySelectorAll(selector)];let visible=0;
      for(const row of rows){
        const id=row.dataset.product,stock=stockDraft.get(id);
        const matches=filter==='all' || (prefix==='product' && (filter==='selected'?draft.has(id):id.startsWith(filter+':'))) ||
          (prefix==='stock' && (filter==='available'?stock.available && stock.quantity!==0:filter==='unknown'?stock.quantity===null:!stock.available || stock.quantity===0)) ||
          (prefix==='order' && (row.dataset.state===filter || (row.dataset.state==='active' && (row.dataset.kind===filter || row.dataset.payment===filter || row.dataset.label===filter))));
        row.hidden=!(matches && normalized((row.dataset.customer || '')+' '+row.textContent.replace(row.querySelector('.order-packaging')?.textContent || '','')).includes(search));if(!row.hidden)visible++;
      }
      q('#'+prefix+'-empty').hidden=!rows.length || visible>0;
      if(prefix==='order'){
        for(const group of document.querySelectorAll('.order-customer-group'))group.hidden=![...group.querySelectorAll('.order-card')].some(card=>!card.hidden);
        for(const stage of document.querySelectorAll('.order-stage')){
          const count=[...stage.querySelectorAll('.order-card')].filter(card=>!card.hidden).length;
          stage.querySelector('.count-badge').textContent=count;
          stage.querySelector('.order-stage-empty').hidden=count>0;
          stage.hidden=(filter!=='all' || stage.dataset.stage==='cancelled') && count===0;
          const switchButton=q('#order-stage-switch [data-stage="'+stage.dataset.stage+'"]');switchButton.querySelector('.count-badge').textContent=count;switchButton.hidden=stage.hidden;
          switchButton.querySelector('span').textContent=t({pending:'Te verwerken',ready:'Klaar',cancelled:'Geannuleerd'}[stage.dataset.stage]);
        }
        const stageFilter={preorder:'pending',stock:'ready',cancelled:'cancelled'}[filter];
        // Keep the chosen stage unless it is empty and another stage has orders.
        const counts=new Map([...document.querySelectorAll('.order-stage')].filter(stage=>!stage.hidden).map(stage=>[stage.dataset.stage,stage.querySelectorAll('.order-card:not([hidden])').length]));
        setOrderStage(stageFilter || (counts.get(orderStageView)?orderStageView:[...counts].find(([,count])=>count>0)?.[0] || (counts.has(orderStageView)?orderStageView:'pending')));
        updateFoldToggle();
      }
    }
    updateLabelSelection();
  }
  function productIdentity(id,name) {
    const wrapper=document.createElement('div');wrapper.className='product-identity';
    const image=document.createElement('img');image.alt='';image.loading='lazy';image.width=44;image.height=44;
    image.src=id==='macaron:surprise'?'/assets/products/surprise.webp':id.startsWith('macaron:')?'/assets/products/'+id.split(':')[1]+'.webp':'/assets/sweets/'+(id==='sweet:salted-brownie-cookie'?'salted-brownie-cookie-product':id.split(':')[1])+'.webp';
    const text=document.createElement('div');text.textContent=name;wrapper.append(image,text);return {wrapper,text};
  }
  // Counts every locked action, so a background refresh can tell it was overtaken.
  let actions = 0, refreshing = false;
  function lock(value = busy) {
    if(value && !busy)actions++;
    busy = value;
    const round = current();
    q('#refresh').disabled = busy || Boolean(dirtyMode);
    q('#round-select').disabled = busy || Boolean(dirtyMode);
    q('#round-fields').disabled = busy || !round || Boolean(dirtyMode && dirtyMode !== 'round');
    q('#selection-fields').disabled = busy || !round || !['planned','baking'].includes(round.state) || Boolean(dirtyMode && dirtyMode !== 'selection');
    q('#stock-fields').disabled = busy || !round || round.status === 'closed' || Boolean(dirtyMode && dirtyMode !== 'stock');
    q('#create-round-fields').disabled = busy || Boolean(dirtyMode && dirtyMode!=='planning');
    q('#order-fields').disabled = busy || !round || round.status === 'closed' || Boolean(dirtyMode && dirtyMode !== 'order');
    q('#packaging-fields').disabled=busy || Boolean(dirtyMode && dirtyMode!=='packaging');
    q('#save-packaging').disabled=busy || dirtyMode!=='packaging';
    q('#discard-packaging').disabled=busy || dirtyMode!=='packaging';
    for(const button of document.querySelectorAll('#order-list button'))button.disabled=busy || Boolean(dirtyMode) || (['payment','customer-payment'].includes(button.dataset.action) && round?.status==='closed');
    // Recipes and planning share one draft; block them while another section is being edited.
    for(const id of ['recipes','production'])q('#tab-'+id).inert=Boolean(dirtyMode && dirtyMode!=='recipes');
    updateLabelSelection();
    for (const mode of ['round','selection','stock']) {
      q('#save-'+mode).disabled = busy || dirtyMode !== mode;
      q('#discard-'+mode).disabled = busy || dirtyMode !== mode;
    }
    q('#selection-share').hidden = busy || Boolean(dirtyMode) || !data?.selection.products.length || !['planned','baking'].includes(round?.state);
    q('#new-order').disabled=busy || Boolean(dirtyMode) || !round || round.status==='closed';
    q('#draft-bar').hidden=!dirtyMode;
    q('#draft-context').textContent=dirtyMode?t({round:'Planning en status',selection:'Bakselectie',stock:'Voorraad',order:'Order',planning:'Nieuwe bakronde plannen',packaging:'Dozenvoorraad',recipes:'Recepten en planning'}[dirtyMode]):'';
    for(const id of ['draft-save','draft-discard','draft-edit'])q('#'+id).disabled=busy;
    document.body.classList.toggle('has-draft',Boolean(dirtyMode));
    q('#admin-content').setAttribute('aria-busy',String(busy));
  }
  async function api(path,options = {}) {
    const response = await fetch('/api/wishlist/' + path,{...options,cache:'no-store',headers:{'Authorization':'Bearer ' + key,...options.headers}});
    if (response.status === 401) throw new Error('Deze toegangslink is ongeldig of vervangen. Open je geldige persoonlijke link.');
    if (response.status === 409 && path==='recipes') throw new Error('De recepten of planning zijn op een ander toestel gewijzigd. Bewaar je invoer en herlaad de pagina.');
    if (response.status === 409) throw new Error('De bakronde of voorraad is intussen gewijzigd. Annuleer je wijzigingen en probeer opnieuw.');
    if (response.status === 400) {
      const error=await response.json();
      if(error.error==='unknown_stock')throw new Error('Vul eerst een getelde voorraad in voor deze artikelen.');
      if(error.error==='insufficient_stock')throw new Error('Onvoldoende beschikbare voorraad voor deze order.');
      if(error.error==='box_fit')throw new Error('Dit doosformaat is niet bevestigd voor deze inhoud.');
      if(error.error==='box_stock')throw new Error('Vul eerst voldoende getelde dozenvoorraad in.');
      throw new Error(path==='orders'?'Controleer klantnaam, artikelen, aantallen en prijzen.':'Controleer de datums en aantallen. De einddatum mag niet vóór de begindatum liggen.');
    }
    if (!response.ok) throw new Error('Het overzicht is even niet beschikbaar. Probeer opnieuw.');
    return response.json();
  }
  let recipeTab='production';
  window.KMCRecipeDraft = changed => {
    if(changed && !dirtyMode){dirtyMode='recipes';if(['recipes','production'].includes(activeTab))recipeTab=activeTab;message('');lock();}
    else if(!changed && dirtyMode==='recipes'){dirtyMode=null;lock();}
  };
  window.KMCRecipeData = () => data;
  window.KMCRecipeRequest = (path,options) => api(path,options);
  window.KMCAdminAnalyticsRequest = days => api('analytics?days='+encodeURIComponent(days));
  window.KMCAdminPushRequest = (path,options) => api(path,options);
  navigator.serviceWorker?.addEventListener('message',event=>{
    if(event.data?.type!=='kmc:open-orders')return;
    setTab('orders',true,false);
    if(!dirtyMode)load(event.data.round || undefined);
  });
  function stockItems() { return [...stockDraft.values()]; }
  function reservedQuantity(product,excludeId){
    return (data.orders || []).filter(o=>o.status==='active' && o.kind==='preorder' && o.id!==excludeId)
      .reduce((sum,o)=>sum+o.items.filter(i=>i.product===product).reduce((n,i)=>n+i.quantity,0),0);
  }
  function stockSummary() {
    const items = stockItems(), known = items.reduce((sum,item)=>sum+(item.quantity || 0),0);
    const unknown = items.filter(item=>item.available && item.quantity === null).length;
    q('#stock-summary').textContent = t('Bekende voorraad: {count}. Producten beschikbaar zonder telling: {unknown}.',{count:known,unknown}) + (dirtyMode === 'stock' ? ' '+t('Nog niet opgeslagen') : '');
    q('#stock-units').textContent=known;
    q('#stock-available').textContent=items.filter(item=>item.available && item.quantity!==0).length;
    q('#stock-unknown').textContent=unknown;
  }
  function selectionState() {
    q('#selection-state').textContent = t(dirtyMode === 'selection' ? 'Nog niet gepubliceerd' : data.selection.products.length ? 'Selectie bepaald' : 'Selectie nog niet bepaald');
    q('#selected-count').textContent=draft.size;
    q('#product-filter option[value=selected]').textContent=t('Geselecteerd')+' ('+draft.size+')';
  }
  // Past the planning phase the round shows its own selection first; your own filter choice wins.
  let productFilterTouched=false;
  q('#product-filter').addEventListener('change',()=>{productFilterTouched=true;});
  function phaseDefaults(round){
    const planning=!round || round.state==='planned';
    if(!productFilterTouched)q('#product-filter').value=planning || !data.selection.products.length?'all':'selected';
    // Preference tiles only matter while you still choose what to bake.
    q('#bake-stats').hidden=!planning && !data.visitors && !data.counts.some(item=>item.count);
  }
  function renderShare() {
    const round = current();
    if(!round)return;
    const signature = JSON.stringify([round?.id,round?.name,round?.start_date,round?.end_date,data.selection.products,I18n.language]);
    if(signature===shareSignature)return;
    shareSignature=signature;
    q('#selection-share-status').textContent='';
    const link=new URL('/',location.origin);
    link.searchParams.set('bakronde',data.selected);link.hash='bakselectie';
    q('#selection-share-link').value=link.href;
    const format=value=>new Intl.DateTimeFormat(I18n.language,{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Brussels'}).format(new Date(value+'T12:00:00Z'));
    const lines=['🍪 *Kiss My Cookie*',t('De bakselectie is bekend!'),'', '*'+round.name+'*'];
    if(round?.start_date && round?.end_date)lines.push(t('Bakronde: {start} t/m {end}',{start:format(round.start_date),end:format(round.end_date)}));
    for(const [prefix,title] of [['macaron:','Macarons'],['sweet:','Cookies & sweets']]){
      const products=KMCWishlistProducts.filter(([id])=>id.startsWith(prefix) && data.selection.products.includes(id));
      if(products.length)lines.push('','*'+t(title)+'*',...products.map(([,name])=>'• '+t(name)));
    }
    lines.push('',t('Ontdek de selectie op onze website:'),link.href,'',t('Zin in iets lekkers? Stuur ons een berichtje voor meer info of om te bestellen.'));
    q('#selection-share-message').value=lines.join('\n');
    updateShareHref();
  }
  function updateShareHref(){q('#share-selection-whatsapp').href='https://wa.me/?text='+encodeURIComponent(q('#selection-share-message').value);}
  q('#selection-share-message').addEventListener('input',updateShareHref);
  for(const [button,field,success] of [['#copy-selection-message','#selection-share-message','Bericht gekopieerd. Plak het in je WhatsApp-groep.'],['#copy-selection-link','#selection-share-link','Openbare selectielink gekopieerd.']]){
    q(button).addEventListener('click',async()=>{
      try{await navigator.clipboard.writeText(q(field).value);q('#selection-share-status').textContent=t(success);}
      catch{q(field).focus();q(field).select();q('#selection-share-status').textContent=t('Kopieer de geselecteerde tekst handmatig.');}
    });
  }
  const compactRounds = matchMedia('(max-width:760px)');
  // On a phone the closed select is narrow; dates are already shown below it.
  const roundLabel = round=>round.name + ' · ' + t(statusNames[round.state]) + (round.start_date && !compactRounds.matches ? ' · '+round.start_date : '');
  function render() {
    if (!data) return;
    renderPackaging();
    const chosen = q('#round-select'); chosen.replaceChildren();
    data.rounds.forEach(round=>chosen.add(new Option(roundLabel(round),round.id)));
    chosen.value = data.selected || '';
    const round = current();
    q('#round-state').textContent = round ? t(statusNames[round.state]) : t('Plan je eerste bakronde.');
    q('#round-state').dataset.state=round?.state || '';
    const date=value=>new Date(value+'T12:00:00Z').toLocaleDateString(I18n.language,{timeZone:'Europe/Brussels',day:'numeric',month:'short'});
    q('#round-dates').textContent=round?.start_date?date(round.start_date)+' – '+date(round.end_date):'';
    if(!round)q('#planning-panel').open=true;
    q('#visitor-count').textContent = data.visitors;
    q('#vote-count').textContent = data.counts.reduce((total,item)=>total+item.count,0);
    showUpdated();
    selectionState();phaseDefaults(round);
    renderShare();
    const counts = new Map(data.counts.map(item=>[item.product_id,item.count]));
    const rows = [...KMCWishlistProducts].sort((a,b)=>(counts.get(b[0])||0)-(counts.get(a[0])||0)||t(a[1]).localeCompare(t(b[1])));
    const max = Math.max(1,...counts.values()); q('#results').replaceChildren();
    for (const [id,name] of rows) {
      const tr = document.createElement('tr'), label = document.createElement('td'), value = document.createElement('td');
      tr.dataset.product=id;
      const identity=productIdentity(id,t(name));label.append(identity.wrapper);
      const kind = document.createElement('small'); kind.textContent = id.startsWith('macaron:')?'Macaron':t('Cookies & sweets'); identity.text.append(kind);
      const count = counts.get(id)||0; value.textContent = count;
      const bar = document.createElement('span'); bar.className = 'admin-meter'; bar.style.setProperty('--bar',count/max*100+'%'); bar.setAttribute('aria-hidden','true'); identity.text.append(bar);
      const choice = document.createElement('td'), input = document.createElement('input');
      input.type = 'checkbox'; input.checked = draft.has(id);
      input.setAttribute('aria-label',t('In deze bakronde') + ': ' + t(name) + ' (' + kind.textContent + ')');
      input.addEventListener('change',()=>{
        if (input.checked) draft.add(id); else draft.delete(id);
        dirtyMode = draft.size !== data.selection.products.length || data.selection.products.some(id=>!draft.has(id)) ? 'selection' : null;
        selectionState(); applyFilters(); lock();
      });
      const toggle=document.createElement('label');toggle.className='selection-toggle';toggle.append(input);
      choice.append(toggle); tr.append(label,value,choice); q('#results').append(tr);
    }
    q('#stock-results').replaceChildren();
    // Stock as a compact table: one line per product, photo kept for quick recognition.
    if(stockDraft.size){const head=document.createElement('div');head.className='stock-head';head.setAttribute('aria-hidden','true');for(const title of ['Product','Gebakken','Geteld','Gereserveerd','Vrij']){const cell=document.createElement('span');cell.textContent=t(title);head.append(cell);}q('#stock-results').append(head);}
    for (const [id,name] of KMCWishlistProducts) {
      if (!stockDraft.has(id)) continue;
      const item = stockDraft.get(id), row = document.createElement('div'); row.className = 'admin-stock-row';
      row.dataset.product=id;row.dataset.available=String(item.available);
      const identity=productIdentity(id,t(name)),label=identity.wrapper;
      const kind = document.createElement('small'); kind.textContent = id.startsWith('macaron:')?'Macaron':t('Cookies & sweets'); identity.text.append(kind);
      const availableLabel = document.createElement('label'), available = document.createElement('input'); available.type='checkbox'; available.checked=item.available;
      const caption = document.createElement('span'); caption.className='stock-caption'; caption.textContent=t('Gebakken en beschikbaar'); availableLabel.className='stock-available'; availableLabel.dataset.label=t('Gebakken'); availableLabel.append(available,caption);
      available.setAttribute('aria-label',t('Gebakken en beschikbaar')+': '+t(name)+' ('+kind.textContent+')');
      const quantityLabel = document.createElement('label'), quantityCaption = document.createElement('span'), quantity = document.createElement('input');
      quantityCaption.className='sr-only'; quantityLabel.className='stock-count'; quantityLabel.dataset.label=t('Geteld'); quantityCaption.textContent=t('Aantal (optioneel)'); quantity.placeholder=t('niet geteld'); quantity.type='number'; quantity.min='0'; quantity.max='100000'; quantity.step='1'; quantity.inputMode='numeric'; quantity.value=item.quantity ?? '';
      quantity.setAttribute('aria-label',t('Aantal (optioneel)')+': '+t(name)+' ('+kind.textContent+')'); quantityLabel.append(quantityCaption,quantity);
      const reserved=document.createElement('div'),free=document.createElement('div');reserved.className=free.className='stock-number';reserved.dataset.label=t('Gereserveerd');free.dataset.label=t('Vrij');
      reserved.title=t('Gereserveerd');free.title=t('Vrij beschikbaar');
      function reservationNote(){reserved.textContent=reservedQuantity(id);const left=item.quantity===null?null:Math.max(0,item.quantity-reservedQuantity(id));free.textContent=left===null?'–':left;free.dataset.state=left===null?'unknown':left===0?'empty':left<10?'low':'';}
      reservationNote();
      available.addEventListener('change',()=>{item.available=available.checked;if(item.available && item.quantity===0)item.quantity=null;quantity.value=item.quantity ?? '';changed();});
      quantity.addEventListener('input',()=>{item.quantity=quantity.value==='' ? null : quantity.valueAsNumber;if(item.quantity===0)item.available=false;available.checked=item.available;changed();});
      function changed(){reservationNote();dirtyMode=JSON.stringify(stockItems())!==stockSnapshot?'stock':null;row.dataset.available=String(item.available);stockSummary();applyFilters();lock();}
      row.append(label,availableLabel,quantityLabel,reserved,free);q('#stock-results').append(row);
    }
    if (!stockDraft.size) {const note=document.createElement('p');note.textContent=t('Publiceer eerst de productselectie om voorraad in te voeren.');q('#stock-results').append(note);}
    stockSummary();q('#admin-content').hidden=false;lock();
    renderOrders();renderOverview();
    window.KMCProduction?.update(data);
    applyFilters();setTab(activeTab,false,false);
  }
  function showUpdated(){q('#updated').textContent = t('Laatst bijgewerkt') + ': ' + updated.toLocaleTimeString(I18n.language);}
  let snapshot='';
  function fillDrafts() {
    const round=current();draft=new Set(data.selection.products);
    stockDraft=new Map(data.stock.items.map(item=>[item.product,{...item}]));
    for(const id of data.selection.products)if(!stockDraft.has(id))stockDraft.set(id,{product:id,available:false,quantity:null});
    stockSnapshot=JSON.stringify(stockItems());
    q('#edit-round-name').value=round?.name || '';q('#edit-start').value=round?.start_date || '';q('#edit-end').value=round?.end_date || '';q('#edit-status').value=editingStatus(round);
  }
  function accept(next,received) {
    if(next.selected!==data?.selected){resetOrder();selectedLabels.clear();productFilterTouched=false;}next.orders=(next.orders || []).map(order=>({...order,customer:customerName(order.customer)}));data=next;selectedRound=data.selected;fillDrafts();render();snapshot=received;message('');
  }
  async function load(round=selectedRound) {
    if(busy || dirtyMode)return;
    if(!data)message('Je werkruimte laden…');
    lock(true);
    try {const first=!data,next=await api('admin'+(round?'?round='+encodeURIComponent(round):'')),received=JSON.stringify(next);updated=new Date();
      // An unchanged refresh keeps focus, scroll position and opened sections intact.
      if(received===snapshot){showUpdated();message('');return;}
      accept(next,received);if(first && activeTab==='analytics')document.dispatchEvent(new Event('kmc:analytics-open'));}
    catch(error){message(error.message,'error');}
    finally{lock(false);}
  }
  // The periodic refresh never locks or greys out the page. Its answer is dropped
  // when the user started editing, saving or loading something in the meantime.
  async function refreshQuietly() {
    if(busy || dirtyMode || refreshing)return;
    if(!data){await load();return;}
    refreshing=true;const started=actions,round=selectedRound,overtaken=()=>actions!==started || busy || dirtyMode || selectedRound!==round;
    try{
      const next=await api('admin'+(round?'?round='+encodeURIComponent(round):'')),received=JSON.stringify(next);
      if(overtaken())return;
      updated=new Date();
      if(received===snapshot){showUpdated();return;}
      accept(next,received);lock();
    }catch(error){if(!overtaken())message(error.message,'error');}
    finally{refreshing=false;}
  }
  async function save(path,body,success) {
    if(busy)return;lock(true);let saved=false;
    try{await api(path,{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});if(path==='selection'){data.selection={products:body.products,revision:body.revision+1};renderShare();}dirtyMode=null;if(path==='orders'){resetOrder();q('#order-editor').open=false;}saved=true;}
    catch(error){message(error.message,'error');}
    finally{lock(false);}
    if(saved){await load();message(success);}
  }
  function schedule(prefix){return {name:q(prefix==='edit'?'#edit-round-name':'#round-name').value.trim(),startDate:q('#'+prefix+'-start').value,endDate:q('#'+prefix+'-end').value};}
  q('#round-fields').addEventListener('input',()=>{
    const r=current(),s=schedule('edit');dirtyMode=s.name!==r.name || s.startDate!==(r.start_date || '') || s.endDate!==(r.end_date || '') || q('#edit-status').value!==editingStatus(r)?'round':null;lock();
  });
  q('#round-form').addEventListener('submit',event=>{
    event.preventDefault();if(dirtyMode!=='round')return;
    if(q('#edit-status').value==='closed' && !confirm(t('Deze ronde definitief afsluiten? De voorraad verdwijnt van de website. De gegevens blijven bewaard.')))return;
    save('rounds',{...schedule('edit'),round:data.selected,revision:current().revision,status:q('#edit-status').value},'De bakronde is opgeslagen.');
  });
  q('#save-selection').addEventListener('click',()=>{if(dirtyMode==='selection')save('selection',{round:data.selected,revision:data.selection.revision,products:[...draft]},'De selectie is gepubliceerd op de website.');});
  q('#save-stock').addEventListener('click',()=>{
    if(dirtyMode!=='stock')return;
    if(!q('#stock-fields').reportValidity())return;
    if(stockItems().some(i=>i.quantity!==null && (!Number.isSafeInteger(i.quantity)||i.quantity<0||i.quantity>100000))){message('Vul een geheel aantal tussen 0 en 100000 in.','error');return;}
    save('stock',{round:data.selected,revision:data.stock.revision,roundRevision:current().revision,items:stockItems()},'De voorraad is opgeslagen.');
  });
  for(const mode of ['round','selection','stock'])q('#discard-'+mode).addEventListener('click',()=>{dirtyMode=null;fillDrafts();render();load();});
  q('#round-select').addEventListener('change',event=>load(event.target.value));compactRounds.addEventListener('change',()=>{for(const option of q('#round-select').options){const round=data?.rounds.find(r=>r.id===option.value);if(round)option.textContent=roundLabel(round);}});q('#refresh').addEventListener('click',()=>load());
  q('#create-round-form').addEventListener('submit',async event=>{
    event.preventDefault();if(busy || (dirtyMode && dirtyMode!=='planning'))return;lock(true);let next;
    try{next=await api('rounds',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(schedule('new'))});q('#create-round-form').reset();dirtyMode=null;}
    catch(error){message(error.message,'error');}finally{lock(false);}
    if(next){q('#planning-panel').open=false;await load(next.id);message('De bakronde is aangemaakt.');}
  });
  q('#create-round-form').addEventListener('input',()=>{dirtyMode=[q('#round-name').value,q('#new-start').value,q('#new-end').value].some(Boolean)?'planning':null;lock();});
  q('#copy-link').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(location.origin+'/opvolging#key='+encodeURIComponent(key));message('Persoonlijke link gekopieerd. Bewaar hem privé.');}catch{message('Kopiëren is niet gelukt. Gebruik je oorspronkelijke persoonlijke link.');}});
  const money = cents => new Intl.NumberFormat(I18n.language,{style:'currency',currency:'EUR'}).format(cents/100);
  const productName = id => t(KMCWishlistProducts.find(p=>p[0]===id)?.[1] || id)+' ('+(id.startsWith('macaron:')?'Macaron':t('Cookies & sweets'))+')';
  function resetOrder(){allOrderLines=false;orderId=crypto.randomUUID();orderItems=[];q('#order-form').reset();q('#order-editor-title').textContent=t('Nieuwe order');}
  function markOrder(){dirtyMode='order';lock();}
  function customerName(value){
    return value.normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').trim().replace(/\s+/g,' ')
      .toLocaleLowerCase('nl-BE').replace(/(^|[\s\p{Pd}'’])(\p{L})/gu,(_,separator,letter)=>separator+letter.toLocaleUpperCase('nl-BE'));
  }
  const customerKey = name => normalized(name.normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'')).trim().replace(/\s+/g,' ');
  function groupedCustomerOrders(orders){
    const groups=new Map();
    // Most recently ordered customers first, their orders oldest first.
    for(const order of [...orders].reverse()){
      const customer=customerKey(order.customer);
      if(!groups.has(customer))groups.set(customer,[]);
      groups.get(customer).unshift(order);
    }
    return [...groups.values()].flatMap(group=>{
      const active=group.filter(order=>order.status==='active');
      return group.map(order=>({order,index:active.indexOf(order)+1,count:active.length}));
    });
  }
  function customerOrderLabel(order,hideSingle=false){
    const entry=groupedCustomerOrders(data.orders || []).find(entry=>entry.order.id===order.id);
    return entry?.index && (!hideSingle || entry.count>1) ? t('{n} van {count} bestellingen',{n:entry.index,count:entry.count}) : '';
  }
  let allOrderLines=false;
  function filterOrderLines(){
    const search=normalized(q('#order-line-search').value.trim()),rows=[...document.querySelectorAll('#order-lines .admin-stock-row')];
    const extras=rows.filter(row=>row.dataset.extra==='true').length,collapsible=extras>0 && extras<rows.length;
    for(const row of rows){
      // Never hide a line that is part of the order or still needs correcting.
      const used=orderItems.some(i=>i.product===row.dataset.product && i.quantity!==0) || Boolean(row.querySelector(':invalid'));
      row.hidden=!used && (search?!normalized(row.textContent).includes(search):collapsible && !allOrderLines && row.dataset.extra==='true');
    }
    const toggle=q('#order-line-all');toggle.hidden=!collapsible || Boolean(search);toggle.setAttribute('aria-pressed',String(allOrderLines));toggle.textContent=t(allOrderLines?'Alleen bakselectie tonen':'Alle producten tonen');
    q('.order-line-tools').hidden=!rows.length;q('#order-line-empty').hidden=!rows.length || rows.some(row=>!row.hidden);
  }
  q('#order-line-search').addEventListener('input',filterOrderLines);
  q('#order-line-search').addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault();});
  q('#order-line-all').addEventListener('click',()=>{allOrderLines=!allOrderLines;filterOrderLines();});
  for(const [id,collapsed] of [['collapse-customers',true],['expand-customers',false]])q('#'+id).addEventListener('click',()=>{for(const group of document.querySelectorAll('.order-customer-group'))setCustomerCollapsed(group.dataset.customerKey,collapsed);});
  function renderOrders(){
    const host=q('#order-lines');host.replaceChildren();
    const active=(data.orders || []).filter(order=>order.status==='active');
    q('#order-count').textContent=active.length;
    // Same wording as the overview: how many of these still have to be made.
    q('#order-count').nextElementSibling.textContent=t('{count} nog te verwerken',{count:active.filter(o=>o.kind==='preorder').length});
    q('#order-revenue').textContent=money(active.filter(o=>!o.pricingPending).reduce((sum,order)=>sum+order.items.reduce((n,i)=>n+i.quantity*i.unitCents,0),0));
    q('#order-quantity').textContent=active.reduce((sum,order)=>sum+order.items.reduce((n,i)=>n+i.quantity,0),0);
    q('#order-list-count').textContent=data.orders?.length || 0;
    const old=data.orders?.find(o=>o.id===orderId);
    const preorder=q('#order-kind').value==='preorder';
    q('#order-kind-help').textContent=t(preorder?'Voorbestellingen wijzigen de voorraad niet.':'Opslaan vermindert de voorraad. Vul eerst getelde, beschikbare voorraad in.');
    const summary=q('#preorder-summary');summary.replaceChildren();
    const pending=new Map();
    for(const order of active.filter(o=>o.kind==='preorder'))for(const item of order.items)pending.set(item.product,(pending.get(item.product) || 0)+item.quantity);
    if(!pending.size){const p=document.createElement('p');p.textContent=t('Geen openstaande voorbestellingen.');summary.append(p);}
    for(const [product,quantity] of pending){const p=document.createElement('p');p.textContent=quantity+' × '+productName(product);summary.append(p);}
    q('#preorder-panel summary>span').textContent=t('Openstaande voorbestellingen');q('#order-stage-switch').setAttribute('aria-label',t('Orders per fase'));
    q('#preorder-total').textContent=t('{count} stuks',{count:[...pending.values()].reduce((a,b)=>a+b,0)});
    q('#order-editor-title').textContent=t(old?'Order aanpassen':'Nieuwe order');
    const selection=new Set(data.selection.products),rank=id=>orderItems.some(i=>i.product===id && i.quantity!==0)?0:selection.has(id)?1:2;
    for(const [id] of [...KMCWishlistProducts].sort((a,b)=>rank(a[0])-rank(b[0]))){
      const stock=data.stock.items.find(s=>s.product===id) || {product:id,available:false,quantity:null};
      const previous=old?.kind!=='preorder' ? (old?.items.find(i=>i.product===stock.product)?.quantity || 0) : 0;
      if(!preorder && !stock.available && !old?.items.some(i=>i.product===id) && !orderItems.some(i=>i.product===id && i.quantity>0))continue;
      const row=document.createElement('div');row.className='admin-stock-row';row.dataset.product=id;row.dataset.extra=String(rank(id)===2);
      const name=document.createElement('div'),stockNote=document.createElement('small');name.textContent=productName(stock.product);stockNote.textContent=t('Vrij beschikbaar')+': '+(stock.quantity===null?t('niet geteld'):Math.max(0,stock.quantity-reservedQuantity(id,old?.id)));name.append(stockNote);
      const item=orderItems.find(i=>i.product===stock.product) || {product:stock.product,quantity:0,unitCents:data.unitPrices?.[stock.product] ?? 0};
      if(!orderItems.includes(item))orderItems.push(item);
      const qtyLabel=document.createElement('label'),priceLabel=document.createElement('label');
      const qty=document.createElement('input'),price=document.createElement('input');
      qty.type='number';qty.min='0';qty.max=String(preorder?100000:Math.max(0,(stock.quantity || 0)+previous-reservedQuantity(id,old?.id)));qty.step='1';qty.value=item.quantity;
      price.type='number';price.min='0';price.max='10000';price.step='0.01';price.value=(item.unitCents/100).toFixed(2);
      qty.inputMode='numeric';price.inputMode='decimal';
      qty.setAttribute('aria-label',t('Aantal')+': '+productName(stock.product));price.setAttribute('aria-label',t('Stukprijs (€)')+': '+productName(stock.product));
      qty.disabled=!preorder && stock.quantity===null;price.disabled=!preorder && stock.quantity===null;
      qty.addEventListener('input',()=>{item.quantity=qty.valueAsNumber;markOrder();updateTotal();});
      price.addEventListener('input',()=>{item.unitCents=Math.round(price.valueAsNumber*100);markOrder();updateTotal();});
      qtyLabel.append(qty);priceLabel.append(price);row.append(name,qtyLabel,priceLabel);host.append(row);
    }
    if(!host.children.length){const p=document.createElement('p');p.className='admin-empty';p.textContent=t('Geen beschikbare producten. Werk eerst je voorraad bij.');host.append(p);}
    else{const head=document.createElement('div');head.className='order-lines-head';head.setAttribute('aria-hidden','true');for(const title of ['Product','Aantal','Stukprijs (€)']){const cell=document.createElement('span');cell.textContent=t(title);head.append(cell);}host.prepend(head);}
    filterOrderLines();
    updateTotal();const list=q('#order-list');list.replaceChildren();
    const stages=new Map();
    for(const [state,title,description,empty] of [
      ['pending','Nog te verwerken','Deze bestellingen moeten nog gemaakt worden.','Geen bestellingen meer te verwerken.'],
      ['ready','Klaar','Gemaakt en van de voorraad afgetrokken.','Er staan nog geen bestellingen klaar.'],
      ['cancelled','Geannuleerd','Deze bestellingen tellen niet meer mee.','Geen geannuleerde bestellingen.']
    ]){
      const section=document.createElement('section');section.className='order-stage';section.dataset.stage=state;
      const heading=document.createElement('div');heading.className='order-stage-heading';
      const titleElement=document.createElement('h3');titleElement.id='orders-'+state;titleElement.textContent=t(title);section.setAttribute('aria-labelledby',titleElement.id);
      const count=document.createElement('span');count.className='count-badge';heading.append(titleElement,count);
      const help=document.createElement('p');help.className='order-stage-help';help.textContent=t(description);
      const contents=document.createElement('div');contents.className='order-stage-list';
      const placeholder=document.createElement('p');placeholder.className='order-stage-empty';placeholder.textContent=t(empty);
      section.append(heading,help,contents,placeholder);list.append(section);stages.set(state,contents);
    }
    const customerTotals=new Map();
    for(const order of active){
      const customer=customerKey(order.customer);
      if(!customerTotals.has(customer))customerTotals.set(customer,{count:0,cents:0,pending:false,estimate:false});
      const total=customerTotals.get(customer);total.count++;
      if(order.pricingPending)total.pending=true;
      else {total.cents+=order.items.reduce((sum,item)=>sum+item.quantity*item.unitCents,0);total.estimate ||= Boolean(order.priceEstimate);}
    }
    const customerGroups=new Map(),activeCount=new Map();
    for(const order of active){const customer=customerKey(order.customer);activeCount.set(customer,(activeCount.get(customer) || 0)+1);}
    for(const {order} of groupedCustomerOrders(data.orders || [])){
      const customer=customerKey(order.customer);
      const stage=order.status==='cancelled'?'cancelled':order.kind==='preorder'?'pending':'ready';
      const groupKey=stage+':'+customer;
      if(!customerGroups.has(groupKey)){
        const group=document.createElement('section');group.className='order-customer-group';group.dataset.customerKey=groupKey;
        const heading=document.createElement('h4');
        const orders=document.createElement('div');orders.className='customer-orders';orders.id='customer-orders-'+customerGroups.size;
        const collapsed=collapsedCustomers.has(collapseKey(groupKey));orders.hidden=collapsed;group.classList.toggle('is-collapsed',collapsed);
        const toggle=document.createElement('button');toggle.type='button';toggle.className='order-customer-name';toggle.dataset.action='collapse';const nameText=document.createElement('span');nameText.textContent=order.customer.trim().replace(/\s+/g,' ');toggle.append(nameText);
        toggle.setAttribute('aria-expanded',String(!collapsed));toggle.setAttribute('aria-controls',orders.id);toggle.title=t(collapsed?'Orders tonen':'Orders inklappen');
        toggle.addEventListener('click',()=>setCustomerCollapsed(groupKey,!orders.hidden));heading.append(toggle);
        group.append(heading);
        // Payment status sits on the name line for every customer, so it stays visible when folded.
        if(stage!=='cancelled'){
          const count=activeCount.get(customer) || 0,paid=active.filter(o=>customerKey(o.customer)===customer).every(o=>o.paid===true);
          const button=document.createElement('button');button.type='button';button.className='order-payment-toggle order-customer-payment';button.dataset.action='customer-payment';button.disabled=busy || Boolean(dirtyMode) || current()?.status==='closed';const full=document.createElement('span'),short=document.createElement('span');full.className='payment-full';short.className='payment-short';full.textContent=t(paid?'Betaald':'Nog te betalen');short.textContent=t(paid?'Betaald':'Open');button.append(full,short);button.setAttribute('aria-pressed',String(paid));
          button.setAttribute('aria-label',t(count>1?(paid?'Alles als nog te betalen markeren':'Alles als betaald markeren'):(paid?'Betaald':'Nog te betalen'))+': '+order.customer);if(count>1)button.title=t('Voor alle actieve orders van deze klant in deze bakronde, ook buiten het huidige filter.');
          button.addEventListener('click',()=>{if(busy || dirtyMode || current()?.status==='closed')return;save('orders',{round:data.selected,revision:data.stock.revision,roundRevision:current().revision,id:order.id,action:'customer-payment',paid:!paid},'Betaalstatus opgeslagen.');});heading.append(button);
        }
        const total=customerTotals.get(customer);
        if(stage!=='cancelled' && total){
          const amount=document.createElement('span');amount.className='order-customer-total';
          const word=document.createElement('span');word.className='order-total-word';word.textContent=t('Totaal')+' ';amount.append(word,money(total.cents)+(total.pending?'*':''));
          const description=[t('Totaal voor deze klant')+': '+money(total.cents)];
          if(total.pending)description.push(t('Onvolledig totaal: bestellingen zonder volledige prijs zijn niet meegerekend.'));
          if(total.estimate)description.push(t('Inclusief prijsinschattingen.'));
          amount.title=description.join(' ');amount.setAttribute('aria-label',amount.title);heading.append(amount);
        }
        group.append(orders);stages.get(stage).append(group);customerGroups.set(groupKey,orders);
      }
      const group=customerGroups.get(groupKey);
      const card=document.createElement('article');card.className='order-card';card.dataset.customer=order.customer;card.dataset.state=order.status;card.dataset.kind=order.kind || 'stock';
      card.dataset.id=order.id;
      card.dataset.payment=order.paid===true?'paid':'unpaid';card.dataset.label=order.customerLabelPrintedAt?'printed':'unprinted';
      const header=document.createElement('div');header.className='order-card-header';const name=document.createElement('div');name.className='order-card-meta';
      const indicators=document.createElement('div');indicators.className='order-indicators';
      if(order.status==='active'){
        const choice=document.createElement('label');choice.className='order-label-choice';
        const checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.dataset.labelId=order.id;checkbox.checked=selectedLabels.has(order.id);checkbox.disabled=busy || Boolean(dirtyMode);
        const caption=document.createElement('span');caption.className='sr-only';caption.textContent=t('Klantlabel selecteren');checkbox.setAttribute('aria-label',caption.textContent+': '+order.customer+' · '+order.number);choice.title=checkbox.getAttribute('aria-label');
        checkbox.addEventListener('change',()=>{if(checkbox.checked)selectedLabels.add(order.id);else selectedLabels.delete(order.id);updateLabelSelection();});
        choice.append(checkbox,caption);header.append(choice);
        const status=document.createElement('span');status.className='order-label-status';status.classList.toggle('is-printed',Boolean(order.customerLabelPrintedAt));
        status.textContent=t(order.customerLabelPrintedAt?'Label geprint':'Label te printen');
        status.title=t(order.customerLabelPrintedAt?'Klantlabel afgedrukt':'Klantlabel nog niet afgedrukt');
        if(order.customerLabelPrintedAt)status.title+=' · '+new Intl.DateTimeFormat(I18n.language,{dateStyle:'medium',timeStyle:'short'}).format(new Date(order.customerLabelPrintedAt));indicators.append(status);
      }
      const number=document.createElement('div');number.className='order-number';number.textContent=order.number+' · '+t(order.kind==='preorder'?'Voorbestelling':'Uit voorraad')+(order.source==='website'?' · '+t('Via website'):'')+(order.box?' · '+t('Doosje {n} van {count}',{n:order.box.index,count:order.box.count}):'')+(order.status==='cancelled'?' · '+t('Geannuleerd'):'');name.append(number);
      const position=customerOrderLabel(order,true);if(position){const badge=document.createElement('span');badge.className='order-position';badge.textContent=position;indicators.append(badge);}
      if(order.completedAt && order.status==='active'){const ready=document.createElement('span');ready.className='order-ready';ready.textContent=t('Order klaar');indicators.append(ready);}
      if(indicators.children.length)name.append(indicators);
      const detail=document.createElement('p');detail.textContent=order.items.map(i=>i.quantity+' × '+productName(i.product)).join(', ');
      const total=document.createElement('strong');total.textContent=order.pricingPending?t('Prijs nog aan te vullen'):(order.priceEstimate?t('Prijsinschatting')+': ':'')+money(order.items.reduce((sum,i)=>sum+i.quantity*i.unitCents,0));
      const payment=document.createElement('div');payment.className='order-payment';payment.append(total);
      if(order.status==='active'){
        const paid=order.paid===true,button=document.createElement('button');button.type='button';button.className='order-payment-toggle';button.dataset.action='payment';
        button.textContent=t(paid?'Betaald':'Nog te betalen');button.setAttribute('aria-pressed',String(paid));
        button.setAttribute('aria-label',t('Betaald')+': '+order.customer+' · '+order.number);
        button.title=t(paid?'Markeren als nog te betalen':'Markeren als betaald');
        button.disabled=busy || Boolean(dirtyMode) || current()?.status==='closed';
        button.addEventListener('click',()=>{if(busy || dirtyMode || current()?.status==='closed')return;save('orders',{round:data.selected,revision:data.stock.revision,roundRevision:current().revision,id:order.id,action:'payment',paid:!paid},'Betaalstatus opgeslagen.');});
        payment.append(button);
      }
      header.append(name,payment);
      const actions=document.createElement('div');actions.className='admin-selection-actions order-actions';
      const more=document.createElement('details'),moreSummary=document.createElement('summary'),menu=document.createElement('div');
      more.className='order-more';moreSummary.textContent=t('Meer');moreSummary.setAttribute('aria-label',t('Meer acties')+': '+order.customer+' · '+order.number);menu.className='order-more-menu';more.append(moreSummary,menu);
      // Open upwards when the menu would end behind the bottom navigation or the screen edge.
      more.addEventListener('toggle',()=>{if(!more.open)return;more.classList.remove('is-up');const nav=q('.admin-tabs').getBoundingClientRect(),limit=nav.top>innerHeight/2?nav.top:innerHeight;if(menu.getBoundingClientRect().bottom>limit-8)more.classList.add('is-up');});
      const add=(label,fn,host=actions)=>{const b=document.createElement('button');b.type='button';b.textContent=t(label);if(label==='Order annuleren')b.dataset.action='cancel';if(label==='Order klaar')b.dataset.action='complete';if(label==='Aanpassen')b.dataset.action='edit';b.disabled=busy || Boolean(dirtyMode);b.addEventListener('click',()=>{more.open=false;fn();});host.append(b);};
      if(order.status==='active'){
        const editable=current()?.status!=='closed';
        if(editable && order.kind==='preorder')add('Order klaar',()=>{if(confirm(t('Voorbestelling klaarzetten? De aantallen gaan van de voorraad af.')))save('orders',{round:data.selected,revision:data.stock.revision,roundRevision:current().revision,id:order.id,action:'complete'},'Order klaar. De voorraad is bijgewerkt.');});
        add(order.customerLabelPrintedAt?'Klantlabel opnieuw afdrukken':'Klantlabel',()=>printOrder(order,false));
        if(!order.pricingPending){add('Intern label',()=>printOrder(order,true),menu);add('CSV voor Brother',()=>exportOrder(order),menu);}
        if(editable){
          add('Aanpassen',()=>{orderId=order.id;orderItems=order.items.map(i=>({...i}));q('#order-customer').value=order.customer;q('#order-kind').value=order.kind || 'stock';markOrder();renderOrders();applyFilters();q('#order-editor').open=true;q('#order-customer').focus();},menu);
          add('Order annuleren',()=>{if(confirm(t(order.kind==='preorder'?'Voorbestelling annuleren?':'Order annuleren en de voorraad terugzetten?')))save('orders',orderBody('cancel',order.id),'Order opgeslagen.');},menu);
        }
        if(menu.children.length)actions.append(more);
      }
      const packaging=packagingForOrder(order);card.append(header,detail,...(packaging?[packaging]:[]),...(actions.children.length?[actions]:[]));group.append(card);
    }
  }
  // Work overview on the dashboard: saved data of the chosen round only.
  function renderOverview(){
    const host=q('#round-overview');host.replaceChildren();
    const make=(tag,className,text)=>{const node=document.createElement(tag);if(className)node.className=className;if(text!==undefined)node.textContent=text;return node;};
    const active=(data.orders || []).filter(order=>order.status==='active');
    const pending=active.filter(order=>order.kind==='preorder'),unpaid=active.filter(order=>order.paid!==true);
    const cents=orders=>orders.filter(order=>!order.pricingPending).reduce((sum,order)=>sum+order.items.reduce((n,i)=>n+i.quantity*i.unitCents,0),0);
    const unprinted=active.filter(order=>!order.customerLabelPrintedAt);
    const reserved=new Map();
    for(const order of pending)for(const item of order.items)reserved.set(item.product,(reserved.get(item.product) || 0)+item.quantity);
    const tiles=make('div','admin-stats overview-tiles');
    for(const [title,value,note,filter] of [
      ['Nog te verwerken',pending.length,t('{count} stuks te voorzien',{count:[...reserved.values()].reduce((a,b)=>a+b,0)}),'preorder'],
      ['Nog te betalen',money(cents(unpaid))+(unpaid.some(order=>order.pricingPending)?'*':''),t('{count} van {total} orders',{count:unpaid.length,total:active.length}),'unpaid'],
      ['Labels te printen',unprinted.length,t('{count} van {total} orders',{count:unprinted.length,total:active.length}),'unprinted']
    ]){
      const tile=make('button','overview-tile');tile.type='button';tile.dataset.filter=filter;
      tile.append(make('span','',t(title)),make('strong','',value),make('small','',note));
      tile.addEventListener('click',()=>{q('#order-search').value='';q('#order-filter').value=filter;applyFilters();setTab('orders',true);});tiles.append(tile);
    }
    host.append(tiles);
    if(unpaid.some(order=>order.pricingPending))host.append(make('p','overview-note','* '+t('Onvolledig totaal: bestellingen zonder volledige prijs zijn niet meegerekend.')));
    const panel=(title,help,id,target,label)=>{
      const section=make('section','admin-panel');section.id=id;section.append(make('h3','',t(title)),make('p','admin-muted',t(help)));
      const open=make('button','admin-secondary overview-open',t(label));open.type='button';open.addEventListener('click',target);return {section,open};
    };
    const table=(headings,rows)=>{
      const wrap=make('div','admin-results'),element=make('table'),head=make('thead'),body=make('tbody'),line=make('tr');
      for(const heading of headings){const th=make('th','',t(heading));th.scope='col';line.append(th);}
      for(const cells of rows){const tr=make('tr');for(const cell of cells){const td=make('td');td.append(cell);tr.append(td);}body.append(tr);}
      head.append(line);element.append(head,body);wrap.append(element);return wrap;
    };
    const grid=make('div','analytics-grid overview-grid');
    const items=new Map(data.stock.items.map(item=>[item.product,item])),selected=new Set(data.selection.products);
    // Same calculation as the website: counted stock minus open preorders.
    const stock=[...new Set([...selected,...items.keys(),...reserved.keys()])].filter(id=>selected.has(id) || reserved.has(id) || items.get(id)?.available).map(id=>{
      const quantity=items.get(id)?.quantity ?? null,ordered=reserved.get(id) || 0;return {id,quantity,ordered,left:quantity===null?null:quantity-ordered};
    }).sort((a,b)=>(a.left ?? Infinity)-(b.left ?? Infinity) || b.ordered-a.ordered || productName(a.id).localeCompare(productName(b.id)));
    const stockPanel=panel('Voorraad na voorbestellingen','Getelde voorraad min wat nog te verwerken is.','overview-stock',()=>setTab('stock',true),'Naar voorraad');
    stockPanel.section.append(stock.length?table(['Product','Voorraad','Besteld','Over'],stock.map(row=>{
      const left=make('span','overview-left',row.left===null?t('niet geteld'):row.left);if(row.left===null)left.classList.add('is-unknown');
      const state=row.left===null?'':row.left<0?'Tekort':row.left===0?'Op':row.left<10?'Laatste stuks':'';
      if(state){const badge=make('small','overview-badge',t(state));badge.dataset.state=row.left<0?'short':row.left===0?'empty':'low';left.prepend(badge);}
      return [productName(row.id),row.quantity ?? make('span','overview-unknown','–'),row.ordered,left];
    })):make('p','admin-empty',t('Nog geen producten in deze bakronde.')),stockPanel.open);
    const boxPanel=panel('Dozenvoorraad','Lege dozen voor alle bakrondes.','overview-boxes',()=>{setTab('stock',true);q('#packaging-panel').open=true;q('#packaging-panel').scrollIntoView({block:'start',behavior:'instant'});},'Naar dozen');
    boxPanel.section.append(table(['Formaat','Over'],(data.packaging?.items || []).map(box=>{
      const left=make('span','overview-left',box.quantity ?? t('niet geteld'));if(box.quantity===null)left.classList.add('is-unknown');
      if(box.quantity===0){const badge=make('small','overview-badge',t('Op'));badge.dataset.state='empty';left.prepend(badge);}
      return [boxName(box.id),left];
    })),boxPanel.open);
    grid.append(stockPanel.section,boxPanel.section);host.append(grid);
  }
  let packagingDraft=[];
  const openBoxes=new Set();
  const boxName=id=>id.replaceAll('x',' × ')+' cm';
  function renderPackaging(){
    if(dirtyMode!=='packaging')packagingDraft=(data.packaging?.items || []).map(item=>({...item}));
    const list=q('#packaging-results');list.replaceChildren();
    for(const box of packagingDraft){
      const row=document.createElement('div');row.className='packaging-row';
      const name=document.createElement('strong');name.textContent=boxName(box.id);row.append(name);
      for(const [field,title] of [['quantity','Resterende dozen'],['macarons','Capaciteit macarons']]){
        const label=document.createElement('label'),caption=document.createElement('span'),input=document.createElement('input');
        caption.textContent=t(title);input.type='number';input.min='0';input.max='100000';input.step='1';input.placeholder=t('Onbekend');input.value=box[field]??'';
        input.setAttribute('aria-label',t(title)+' · '+boxName(box.id));
        input.addEventListener('input',()=>{box[field]=input.value===''?null:Number(input.value);dirtyMode=JSON.stringify(packagingDraft)===JSON.stringify(data.packaging.items)?null:'packaging';lock();});
        label.append(caption,input);row.append(label);
      }
      list.append(row);
    }
  }
  q('#save-packaging').addEventListener('click',()=>{
    if(dirtyMode!=='packaging' || !q('#packaging-fields').reportValidity())return;
    save('packaging',{action:'save',revision:data.packaging.revision,items:packagingDraft},'Dozenvoorraad opgeslagen.');
  });
  q('#discard-packaging').addEventListener('click',()=>{dirtyMode=null;renderPackaging();lock();load();});
  const boxNames=ids=>[...new Set(ids)].map(id=>{const n=ids.filter(other=>other===id).length;return n>1?n+' × ('+boxName(id)+')':boxName(id);}).join(' + ');
  // Sets with the fewest boxes that hold the order, without a spare box. Boxes
  // that were never counted still count as an option; sold-out sizes do not.
  const counted=set=>set.every(box=>box.quantity>0);
  function boxSets(items,quantity){
    const stocked=items.filter(box=>box.quantity!==0 && box.macarons>0);
    const capacity=set=>set.reduce((sum,box)=>sum+box.macarons,0);
    let sets=stocked.map(box=>[box]);
    for(let size=2;size<=4;size++){
      sets=sets.flatMap(set=>stocked.slice(stocked.indexOf(set.at(-1))).filter(box=>set.filter(b=>b===box).length<(box.quantity ?? Infinity)).map(box=>[...set,box]));
      const fitting=sets.filter(set=>capacity(set)>=quantity && capacity(set)-Math.min(...set.map(box=>box.macarons))<quantity);
      if(fitting.length)return fitting.sort((a,b)=>counted(b)-counted(a) || capacity(a)-capacity(b)).slice(0,5);
    }
    return [];
  }
  // Smallest box that fits first, then combinations; prefer what is in stock.
  function boxOptions(quantity){
    const items=data.packaging?.items || [];
    const fitting=items.filter(box=>box.macarons>0 && box.macarons>=quantity).sort((a,b)=>a.macarons-b.macarons || a.id.localeCompare(b.id));
    const options=[...fitting.map(box=>[box]),...boxSets(items,quantity)];
    return {options,suggested:options.find(counted) || options.find(set=>set.every(box=>box.quantity!==0)) || options[0]};
  }
  // Box capacities are only known for macarons; sweets are packed by hand.
  const macaronCount=order=>order.items.filter(i=>i.product.startsWith('macaron:')).reduce((s,i)=>s+i.quantity,0);
  // Number of boxes used for the order's macarons, or else suggested.
  function macaronBoxes(order){
    const quantity=macaronCount(order);
    if(!quantity)return 0;
    const used=(data.packaging?.usage || []).filter(u=>u.round===data.selected && u.order===order.id).length;
    return used || boxOptions(quantity).suggested?.length || 1;
  }
  function packagingForOrder(order){
    const section=document.createElement('section');section.className='order-packaging';
    const heading=document.createElement('strong');heading.textContent=t('Verpakking');section.append(heading);
    const note=text=>{const p=document.createElement('p');p.textContent=text;section.append(p);};
    const used=(data.packaging?.usage || []).filter(u=>u.round===data.selected && u.order===order.id);
    const consume=(action,boxes)=>save('packaging',{action,boxes,revision:data.packaging.revision,round:data.selected,order:order.id},action==='use'?'Doos gebruikt. De dozenvoorraad is bijgewerkt.':'Doos teruggezet. De dozenvoorraad is bijgewerkt.');
    if(used.length){
      note(t(used.length>1?'Gebruikte dozen':'Gebruikte doos')+': '+boxNames(used.map(u=>u.box)));
      const capacity=used.reduce((s,u)=>s+(data.packaging.items.find(b=>b.id===u.box)?.macarons || 0),0),quantity=macaronCount(order);
      if(order.status==='cancelled')note(t('Geannuleerd: controleer of de doos terug kan naar de voorraad.'));
      else if(!quantity || quantity>capacity)note(t('Controleer de verpakking opnieuw: inhoud of capaciteit is gewijzigd.'));
      if(current()?.status!=='closed'){
        const button=document.createElement('button');button.type='button';button.disabled=busy || Boolean(dirtyMode);button.textContent=t(used.length>1?'Dozen terugzetten':'Doos terugzetten');button.addEventListener('click',()=>consume('return'));section.append(button);
      }
      return section;
    }
    if(order.status!=='active')return null;
    const quantity=macaronCount(order);
    if(!quantity){note(t('Alleen sweets: controleer handmatig welk doosformaat past.'));return section;}
    const {options,suggested}=boxOptions(quantity),others=options.filter(set=>set!==suggested);
    if(!options.length)note(t('Geen passend formaat met bevestigde capaciteit. Vul de capaciteit in bij Dozenvoorraad.'));
    const option=(set,host)=>{
      const box=set[0],several=set.length>1;
      const row=document.createElement('div');row.className='packaging-option';
      const text=document.createElement('span');text.textContent=boxNames(set.map(b=>b.id))+' · '+quantity+'/'+set.reduce((s,b)=>s+b.macarons,0)+' macarons · '+(several && counted(set)?t('Op voorraad'):several || box.quantity===null?t('Voorraad onbekend'):box.quantity===0?t('Niet op voorraad'):t('{count} dozen beschikbaar',{count:box.quantity}));row.append(text);
      if(counted(set) && current()?.status!=='closed'){
        const button=document.createElement('button');button.type='button';button.className='admin-secondary';button.disabled=busy || Boolean(dirtyMode);button.textContent=t(several?'Dozen gebruiken':'Doos gebruiken');button.addEventListener('click',()=>consume('use',set.map(b=>b.id)));row.append(button);
      }
      host.append(row);
    };
    // Suggest the smallest box in stock; keep every other fitting size one tap away.
    if(suggested)option(suggested,section);
    if(suggested?.some(box=>box.quantity===null))note(t('Vul bij Dozenvoorraad het aantal dozen in om deze doos af te boeken.'));
    if(order.items.some(i=>!i.product.startsWith('macaron:')))note(t('Sweets: kies zelf een doos. Alleen de macarons tellen mee in deze suggestie.'));
    if(others.length){
      const more=document.createElement('details'),summary=document.createElement('summary');more.className='admin-help packaging-more';more.open=openBoxes.has(order.id);
      more.addEventListener('toggle',()=>{if(more.open)openBoxes.add(order.id);else openBoxes.delete(order.id);});
      summary.textContent=t('Andere doos ({count})',{count:others.length});more.append(summary);for(const set of others)option(set,more);section.append(more);
    }
    return section;
  }
  function updateTotal(){q('#order-total').textContent=t('Totaal')+': '+money(orderItems.reduce((s,i)=>s+(i.quantity*i.unitCents || 0),0));}
  function orderBody(action,id=orderId){return {round:data.selected,revision:data.stock.revision,roundRevision:current().revision,id,action,kind:q('#order-kind').value,customer:q('#order-customer').value.trim(),items:orderItems.filter(i=>i.quantity>0)};}
  q('#order-kind').addEventListener('change',()=>{markOrder();renderOrders();applyFilters();});
  q('#order-customer').addEventListener('input',markOrder);
  q('#order-form').addEventListener('submit',event=>{event.preventDefault();if(busy || !q('#order-form').reportValidity())return;if(!orderItems.some(i=>i.quantity>0)){message('Kies minstens één artikel.');return;}save('orders',orderBody('save'),'Order opgeslagen.');});
  q('#discard-order').addEventListener('click',()=>{resetOrder();dirtyMode=null;q('#order-editor').open=false;render();load();});
  for(const button of document.querySelectorAll('[data-tab]'))button.addEventListener('click',()=>setTab(button.dataset.tab,true));
  q('#nav-more').addEventListener('click',()=>q('#nav-more').setAttribute('aria-expanded',String(q('#nav-more').getAttribute('aria-expanded')!=='true')));
  document.addEventListener('click',event=>{if(!event.target.closest('.admin-tabs'))closeMore();for(const menu of document.querySelectorAll('.order-more[open]'))if(!menu.contains(event.target))menu.open=false;});
  document.addEventListener('keydown',event=>{const menu=event.key==='Escape' && document.querySelector('.order-more[open]');if(menu){menu.open=false;menu.querySelector('summary').focus();}});
  for(const button of document.querySelectorAll('#order-stage-switch [data-stage]'))button.addEventListener('click',()=>setOrderStage(button.dataset.stage));
  document.addEventListener('keydown',event=>{if(event.key==='Escape' && q('#nav-more').getAttribute('aria-expanded')==='true'){closeMore();q('#nav-more').focus();}});
  for(const prefix of ['product','stock','order']){q('#'+prefix+'-search').addEventListener('input',applyFilters);q('#'+prefix+'-filter').addEventListener('change',applyFilters);}
  q('#new-order').addEventListener('click',()=>{if(busy || dirtyMode)return;resetOrder();renderOrders();applyFilters();q('#order-editor').open=true;q('#order-customer').focus();});
  function editDraft(){
    const tab={round:'bake',selection:'bake',stock:'stock',order:'orders',planning:'bake',packaging:'stock',recipes:recipeTab}[dirtyMode];if(!tab)return;
    setTab(tab,true,false);
    if(dirtyMode==='round')q('#round-settings').open=true;
    if(dirtyMode==='order')q('#order-editor').open=true;
    if(dirtyMode==='planning')q('#planning-panel').open=true;
    if(dirtyMode==='packaging')q('#packaging-panel').open=true;
    const target=q({recipes:'#tab-'+recipeTab,round:'#round-form',selection:'#selection-fields',stock:'#stock-fields',order:'#order-form',planning:'#create-round-form',packaging:'#packaging-fields'}[dirtyMode]);
    target.scrollIntoView({block:'start',behavior:'instant'});
  }
  q('#draft-edit').addEventListener('click',editDraft);
  // Visitor statistics fold under the work overview; the choice is remembered on this device.
  const visitorKey='kissmycookie.admin.visitors';
  try{q('#visitor-panel').open=localStorage.getItem(visitorKey)==='open';}catch{/* Folded by default. */}
  q('#visitor-panel').addEventListener('toggle',()=>{try{localStorage.setItem(visitorKey,q('#visitor-panel').open?'open':'closed');}catch{/* Not remembered. */}});
  const visitorSummary=()=>{q('#visitor-summary').textContent=t('{count} bezoeken',{count:q('#analytics-visits').textContent})+' · '+q('#analytics-period').selectedOptions[0].textContent;};
  new MutationObserver(visitorSummary).observe(q('#analytics-visits'),{childList:true,characterData:true,subtree:true});
  q('#analytics-period').addEventListener('change',visitorSummary);document.addEventListener('languagechange',visitorSummary);visitorSummary();
  q('#draft-discard').addEventListener('click',()=>{if(dirtyMode==='planning'){q('#create-round-form').reset();dirtyMode=null;lock();}else if(dirtyMode==='recipes')window.KMCProduction.discard();else q('#discard-'+dirtyMode)?.click();});
  q('#draft-save').addEventListener('click',()=>{
    if(busy || !dirtyMode)return;const mode=dirtyMode;
    if(mode==='recipes'){window.KMCProduction.save().then(result=>{if(!result)return;message(result.message,result.ok?'info':'error');if(!result.ok)q('#admin-status').scrollIntoView({block:'center',behavior:'instant'});});return;}
    editDraft();
    if(mode==='planning')q('#create-round-form').requestSubmit();else if(mode==='round' || mode==='order')q('#'+mode+'-form').requestSubmit();else q('#save-'+mode).click();
  });
  function visibleLabelOrders(){
    const ids=new Set([...document.querySelectorAll('#order-list .order-card:not([hidden])[data-state="active"]')].map(card=>card.dataset.id));
    return groupedCustomerOrders(data?.orders || []).map(entry=>entry.order).filter(order=>ids.has(order.id));
  }
  function updateLabelSelection(){
    const visible=visibleLabelOrders(),chosen=visible.filter(order=>selectedLabels.has(order.id)),disabled=busy || Boolean(dirtyMode);
    for(const checkbox of document.querySelectorAll('[data-label-id]'))checkbox.disabled=disabled;
    q('#select-labels').disabled=disabled || !visible.length;
    q('#select-labels').checked=visible.length>0 && chosen.length===visible.length;
    q('#select-labels').indeterminate=chosen.length>0 && chosen.length<visible.length;
    q('#print-selected-labels').disabled=disabled || !chosen.length;
    q('#print-all-labels').disabled=disabled || !visible.length;
    q('#label-selection-count').textContent=t('{n} van {count} labels geselecteerd',{n:chosen.length,count:visible.length});
  }
  q('#select-labels').addEventListener('change',event=>{
    for(const order of visibleLabelOrders()){if(event.target.checked)selectedLabels.add(order.id);else selectedLabels.delete(order.id);}
    for(const checkbox of document.querySelectorAll('[data-label-id]'))checkbox.checked=selectedLabels.has(checkbox.dataset.labelId);
    updateLabelSelection();
  });
  q('#print-selected-labels').addEventListener('click',()=>printOrders(visibleLabelOrders().filter(order=>selectedLabels.has(order.id))));
  q('#print-all-labels').addEventListener('click',()=>printOrders(visibleLabelOrders()));
  function printOrder(order,internal){printOrders([order],internal);}
  function printOrders(orders,internal=false){
    if(busy || dirtyMode || !orders.length)return;
    for(const [id,job] of printJobs)if(job.popup.closed)printJobs.delete(id);
    const token=crypto.randomUUID();
    try{
      const labels=orders.map(order=>({order,internal,macaronBoxes:internal?0:macaronBoxes(order),customerOrderLabel:customerOrderLabel(order,true),priceLabel:t('Prijsinschatting'),boxLabel:order.box?t('Doosje {n} van {count}',{n:order.box.index,count:order.box.count}):'',items:order.items.map(i=>({...i,name:productName(i.product)}))}));
      sessionStorage.setItem('kmc-label-'+token,JSON.stringify({labels,language:I18n.language}));
      const popup=window.open('/order-label.html#'+token,'_blank');
      if(!popup){sessionStorage.removeItem('kmc-label-'+token);throw new Error();}
      if(!internal)printJobs.set(token,{popup,round:data.selected,labels:orders.map(order=>({id:order.id,updatedAt:order.updatedAt || null}))});
    }catch{message('Het label kon niet worden geopend. Sta browseropslag en pop-ups toe.');}
  }
  window.addEventListener('message',async event=>{
    if(event.origin!==location.origin || event.data?.type!=='kmc:labels-printed')return;
    const job=printJobs.get(event.data.token);
    if(!job || job.popup!==event.source)return;
    const reply=message=>event.source.postMessage({type:'kmc:labels-saved',token:event.data.token,...message},location.origin);
    if(busy || dirtyMode){reply({error:true});return;}
    lock(true);
    try{
      await api('orders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({round:job.round,labels:job.labels})});
      reply({ok:true});
    }catch(error){message(error.message,'error');reply({error:true});}
    finally{lock(false);}
    await load();
  });
  function exportOrder(order){
    const cell=v=>'"'+String(v).replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
    const rows=[['Ordernummer','Klantnaam','Totaal EUR','Artikelen'],[order.number,order.customer+' · '+customerOrderLabel(order)+(order.box?' ('+order.box.index+'/'+order.box.count+')':''),(order.items.reduce((s,i)=>s+i.quantity*i.unitCents,0)/100).toFixed(2),order.items.map(i=>i.quantity+' x '+productName(i.product)).join(' | ')]];
    const url=URL.createObjectURL(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=url;a.download='order-'+order.number+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  window.addEventListener('beforeunload',event=>{if(dirtyMode){event.preventDefault();event.returnValue='';}});
  document.addEventListener('languagechange',render);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden && key)refreshQuietly();});
  setInterval(()=>{if(!document.hidden && key)refreshQuietly();},60000);
  lock(false);
  if(/^[A-Za-z0-9_-]{43,128}$/.test(key || ''))load();else message('Open je persoonlijke toegangslink om deze module op dit toestel te activeren.');
})();
