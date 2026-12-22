(() => {
  'use strict';
  const t = (value,parameters) => window.I18n.t(value,parameters);
  const buttons = [], selected = new Set();
  let bakeProducts = new Set();
  let round, visitor, loading = false, ready = false, stored = true;
  const status = document.createElement('p');
  status.className = 'wishlist-status'; status.setAttribute('role','status');
  let statusTimer, statusSource = '';
  const setStatus = source => {statusSource = source;status.textContent = source ? t(source) : '';};
  new MutationObserver(()=>{
    clearTimeout(statusTimer);
    if (status.textContent) statusTimer = setTimeout(()=>{setStatus('');},5000);
  }).observe(status,{childList:true});
  const intro = document.createElement('aside'); intro.className = 'wishlist-intro sr-only';
  const heading = document.createElement('h3'), note = document.createElement('p'), summary = document.createElement('p');
  intro.append(heading,note,summary);
  document.querySelector('#collectie .section-heading').after(intro,status);
  const storageKey = 'kissmycookie.wishlist.visitor';
  try { visitor = localStorage.getItem(storageKey); } catch { stored = false; }
  if (!/^[a-f0-9]{64}$/.test(visitor || '')) {
    visitor = Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
  }
  const names = new Map(window.KMCWishlistProducts);
  const compact = document.documentElement.classList.contains('shared-selection');
  const selectionSection = document.createElement('section');
  selectionSection.id = 'bakselectie'; selectionSection.className = 'section bake-selection'; selectionSection.hidden = true;
  selectionSection.setAttribute('aria-labelledby','bake-selection-title');
  selectionSection.innerHTML = '<div class="section-heading"><div><p class="eyebrow"></p><h2 id="bake-selection-title"></h2></div><p class="bake-selection-intro"></p></div><div class="product-grid"></div><a class="button preorder-link" href="#voorbestellen" hidden></a>';
  document.querySelector('.bake-round-wrap').after(selectionSection);
  let selectionKey = '', selectionAnchorOpened = false;
  function renderSelection() {
    const data = window.KMCBakeSelection;
    const stockSale=['stock','ended'].includes(data?.round?.state);
    const ids = data?.available ? (stockSale ? [...new Set([...data.products,...(data.stock?.find(item=>item.round.id===data.round.id)?.products || [])])] : ['planned','baking'].includes(data.round?.state) ? data.products : []) : [];
    const sharedUnavailable = Boolean(new URLSearchParams(location.search).get('bakronde')) && data?.available && !ids?.length;
    selectionSection.hidden = !compact && !ids?.length && !sharedUnavailable;
    const key = JSON.stringify([ids,sharedUnavailable,data?.available,data?.round,I18n.language]);
    if (key === selectionKey) return;
    selectionKey = key;
    selectionSection.querySelector('.preorder-link').textContent=t('Voorbestelling doorgeven');
    selectionSection.querySelector('.eyebrow').textContent = t('DEZE BAKRONDE');
    selectionSection.querySelector('h1,h2').textContent = t(sharedUnavailable ? 'Deze selectie is niet meer beschikbaar.' : stockSale ? 'Nog voorraad beschikbaar' : 'Dit gaan we bakken.');
    selectionSection.querySelector('.bake-selection-intro').textContent = t(sharedUnavailable ? 'Bekijk het huidige aanbod op onze website of vraag ons meer info via WhatsApp.' : stockSale ? 'De bakronde is beëindigd. Er is nog voorraad beschikbaar.' : 'De selectie is bepaald. Ontdek de macarons en sweets van deze bakronde.');
    if (compact) {
      const title=selectionSection.querySelector('h2');
      if (title) title.outerHTML='<h1 id="bake-selection-title"></h1>';
      selectionSection.querySelector('h1').textContent=t(!data ? 'Bakronde laden…' : !data.available ? 'Bakrondegegevens even niet beschikbaar' : sharedUnavailable ? 'Deze selectie is niet meer beschikbaar.' : 'Dit gaan we bakken.');
      if (!data || !data.available) selectionSection.querySelector('.bake-selection-intro').textContent=t('Probeer later opnieuw');
      let dates=selectionSection.querySelector('.shared-round-dates');
      if (!dates) {dates=document.createElement('p');dates.className='shared-round-dates';selectionSection.querySelector('.section-heading').after(dates);}
      const round=data?.round;
      const format=value=>new Intl.DateTimeFormat(I18n.language,{day:'numeric',month:'long',year:'numeric',timeZone:'Europe/Brussels'}).format(new Date(value+'T12:00:00Z'));
      dates.textContent=round ? t(round.name)+(round.start_date && round.end_date ? ' · '+format(round.start_date)+' – '+format(round.end_date) : '') : '';
    }
    const grid = selectionSection.querySelector('.product-grid');
    grid.replaceChildren();
    for (const id of ids || []) {
      const [type,product] = id.split(':');
      const source = type === 'macaron' ? document.querySelector('#product-grid [data-flavor="'+product+'"]') : document.querySelector('#sweets [data-sweet="'+product+'"]');
      if (!source) continue;
      const link = document.createElement('a'); link.className = 'product'; link.dataset.product = id;
      link.href = type === 'macaron' ? '#ontdek' : '#sweets-ontdek';
      if (compact) link.href='#voorbestellen';
      link.setAttribute('aria-label',t('Ontdek {name}',{name:t(names.get(id) || product)}));
      if (compact) link.setAttribute('aria-label',t('Aantal')+': '+t(names.get(id) || product));
      const photo = document.createElement('div'); photo.className = 'product-photo';
      const image = source.querySelector('img').cloneNode();
      image.removeAttribute('data-i18n-alt'); photo.append(image);
      const caption = document.createElement('div'); caption.className = 'product-caption';
      const name = document.createElement('h3'), category = document.createElement('p');
      name.textContent = t(names.get(id) || product); category.textContent = t(type === 'macaron' ? 'Macaron' : 'Cookies & sweets');
      const stock = document.createElement('span'); stock.className = 'preorder-stock'; stock.dataset.stock = id;
      stock.id = 'selection-stock-'+id.replace(':','-'); link.setAttribute('aria-describedby',stock.id);
      caption.append(name,category,stock); link.append(photo,caption);
      link.addEventListener('click',event=>{
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (compact) {
          event.preventDefault();
          const input=[...document.querySelectorAll('#preorder-lines input')].find(input=>input.dataset.product===id);
          if (input) {input.scrollIntoView({block:'center',behavior:'smooth'});input.focus({preventScroll:true});}
          return;
        }
        event.preventDefault(); source.click();
      });
      grid.append(link);
    }
  }
  function render() {
    renderSelection();
    // Updated in place: the baking selection shows stock, the general collection does not.
    const selectionData = window.KMCBakeSelection, roundStock = selectionData?.stock?.find(item=>item.round.id === selectionData.round?.id);
    for (const node of selectionSection.querySelectorAll('[data-stock]')) window.KMCShowStock(node,roundStock,node.dataset.stock,['stock','ended'].includes(selectionData?.round?.state));
    status.textContent = statusSource ? t(statusSource) : '';
    heading.textContent = t('Wat bakken we de volgende keer?');
    note.textContent = t('Tik op het hartje bij je favorieten. Je geeft je voorkeur door, geen bestelling.');
    const chosen = [...selected].map(id=>t(names.get(id) || id));
    summary.textContent = chosen.length ? t('Jouw wishlist') + ': ' + chosen.join(' · ') : t('Je hebt nog geen producten gekozen.');
    for (const {button,badge,id:source} of buttons) {
      const id = typeof source === 'function' ? source() : source;
      const selectionLabel = t(window.KMCBakeSelection?.round?.state === 'baking' ? 'Geselecteerd voor deze bakronde' : 'Geselecteerd voor de volgende bakronde');
      badge.textContent = badge.classList.contains('bake-ribbon') ? t('Geselecteerd') : selectionLabel;
      badge.title = selectionLabel;
      badge.setAttribute('aria-label',selectionLabel);
      badge.hidden = !bakeProducts.has(id);
      const active = selected.has(id);
      const label = t(names.get(id) || id) + ': ' + t(active ? 'Van mijn wishlist halen' : 'Op mijn wishlist zetten');
      button.setAttribute('aria-label',label);
      button.title = label;
      button.setAttribute('aria-pressed',String(active));
      button.disabled = !ready || loading;
      const caption = button.querySelector('.wishlist-detail-caption');
      if (caption) caption.textContent = t('Deze wil ik');
    }
  }
  let selectionLoading = false;
  async function loadSelection() {
    if (selectionLoading) return;
    selectionLoading = true;
    try {
      const requested = new URLSearchParams(location.search).get('bakronde');
      const response = await fetch('/api/wishlist/selection'+(requested?'?round='+encodeURIComponent(requested):''),{cache:'no-store'});
      if (!response.ok) throw new Error('unavailable');
      const data = await response.json();
      // Stock is only shown in the order form, never on the product cards.
      bakeProducts = new Set(['planned','baking'].includes(data.round?.state) ? data.selection.products : []);
      window.KMCBakeSelection = {confirmed:data.selection.products.length > 0,available:true,products:data.selection.products,round:data.round,selectionRevision:data.selection.revision,stock:data.stock || []};
    } catch {
      bakeProducts.clear();
      window.KMCBakeSelection = {confirmed:false,available:false};
    } finally {
      selectionLoading = false; render();
      document.dispatchEvent(new Event('bakeselectionchange'));
      if (!selectionAnchorOpened && location.hash === '#bakselectie' && !selectionSection.hidden) {selectionAnchorOpened=true;selectionSection.scrollIntoView({block:'start'});}
    }
  }
  async function load() {
    loading = true; render();
    try {
      const response = await fetch('/api/wishlist',{headers:{'X-Visitor-Id':visitor},cache:'no-store'});
      if (!response.ok) throw new Error('unavailable');
      const data = await response.json(); round = data.round;
      selected.clear(); data.selected.forEach(id=>selected.add(id)); ready = Boolean(round);
      setStatus(stored ? '' : 'Je browser bewaart je keuzes niet na het sluiten.');
    } catch { ready = false; setStatus('De wishlist is even niet beschikbaar. Probeer later opnieuw.'); }
    finally { loading = false; render(); }
  }
  async function toggle(id) {
    if (!ready || loading) return;
    // Persist an identifier only after the visitor chooses to use the wishlist.
    if (stored) try { localStorage.setItem(storageKey,visitor); } catch { stored = false; }
    loading = true; render();
    try {
      const next = !selected.has(id);
      const response = await fetch('/api/wishlist',{method:'PUT',headers:{'Content-Type':'application/json','X-Visitor-Id':visitor},body:JSON.stringify({round:round.id,product:id,selected:next})});
      if (response.status === 409) {
        await load(); setStatus('Er is een nieuwe bakronde gestart. Kies opnieuw je favorieten.'); return;
      }
      if (!response.ok) throw new Error('unavailable');
      if (next) selected.add(id); else selected.delete(id);
      setStatus(next ? 'Je voorkeur is doorgegeven. Dank je!' : 'Je voorkeur is verwijderd.');
    } catch { setStatus('Opslaan is niet gelukt. Probeer opnieuw.'); }
    finally { loading = false; render(); }
  }
  function addButton(container,id) {
    const button = document.createElement('button'); button.type = 'button'; button.className = 'wishlist-button';
    button.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
    button.addEventListener('click',()=>toggle(typeof id === 'function' ? id() : id));
    const badge = document.createElement('span'); badge.className = 'bake-product-badge'; badge.hidden = true;
    buttons.push({button,badge,id}); container.append(button);
    const photo = container.querySelector('.product-photo, .sweet-photo');
    if (photo) {
      badge.classList.add('bake-ribbon');
      photo.append(badge);
    } else container.append(badge);
    return button;
  }
  // Product cards are buttons/links: use sibling controls, never nested interactive elements.
  document.querySelectorAll('#product-grid .product').forEach(card=>{
    const wrap = document.createElement('div'); wrap.className = 'wishlist-product';
    card.before(wrap); wrap.append(card); addButton(wrap,'macaron:' + card.dataset.flavor);
    new MutationObserver(()=>{ wrap.hidden = card.hidden; }).observe(card,{attributes:true,attributeFilter:['hidden']});
  });
  document.querySelectorAll('#sweets [data-sweet]').forEach(card=>{
    const wrap = document.createElement('div'); wrap.className = 'wishlist-product wishlist-sweet';
    card.before(wrap); wrap.append(card); addButton(wrap,'sweet:' + card.dataset.sweet);
  });
  // Detail controls follow both dropdown changes and collection-card navigation.
  for (const [section,select,prefix,name] of [
    ['#ontdek','#flavor-select','macaron:','#flavor-name'],
    ['#sweets-ontdek','#sweet-select','sweet:','#sweet-name']
  ]) {
    const link = document.querySelector(section + ' .flavor-detail a[href="#bestellen"]');
    if (!link) continue;
    const actions = document.createElement('div'); actions.className = 'wishlist-detail-actions';
    link.replaceWith(actions);
    const button = addButton(actions,()=>prefix + document.querySelector(select).value);
    button.classList.add('wishlist-detail-button');
    const caption = document.createElement('span'); caption.className = 'wishlist-detail-caption'; button.prepend(caption);
    document.querySelector(select).addEventListener('change',render);
    new MutationObserver(render).observe(document.querySelector(name),{childList:true,subtree:true,characterData:true});
  }
  document.addEventListener('languagechange',render);
  document.addEventListener('visibilitychange',()=>{if (!document.hidden) {if (!loading) load(); loadSelection();}});
  setInterval(()=>{if (!document.hidden) {loadSelection();if (!loading) load();}},60000);
  window.addEventListener('storage',event=>{if (event.key === storageKey) location.reload();});
  document.addEventListener('kmc:preorder-sent',loadSelection);
  render(); load(); loadSelection();
})();
