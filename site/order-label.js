(() => {
  const host=document.querySelector('#label');
  try {
    const token=location.hash.slice(1),key='kmc-label-'+token;
    const payload=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key);history.replaceState(null,'',location.pathname);
    if(!payload?.order)throw new Error();
    document.documentElement.lang=payload.language;
    const {order,internal,items}=payload;
    const append=(tag,text,cls,parent=host)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;parent.append(e);return e;};
    const header=append('header','','label-header');
    const details=append('div','','label-details',header);
    const customer=append('h1',order.customer,'',details);
    if(!internal){
      const quantity=items.reduce((sum,item)=>sum+item.quantity,0);
      const macarons=items.length>0 && items.every(item=>item.product?.startsWith('macaron:'));
      const language=(payload.language || 'nl').split('-')[0];
      const unit=macarons ? (quantity===1?'macaron':'macarons') : ({nl:quantity===1?'stuk':'stuks',en:quantity===1?'item':'items',fr:quantity===1?'pièce':'pièces'}[language] || (quantity===1?'stuk':'stuks'));
      append('p',quantity+' '+unit,'quantity',details);
    }
    if(payload.customerOrderLabel)append('p',payload.customerOrderLabel,'order-position',details);if(payload.boxLabel)append('p',payload.boxLabel,'box',details);
    if(!internal){const logo=document.createElement('img');logo.src='/assets/logo-2026-transparent.webp';logo.alt='Kiss My Cookie';header.append(logo);}
    const fitCustomer=()=>{customer.style.fontSize='';let size=parseFloat(getComputedStyle(customer).fontSize);while(customer.scrollWidth>customer.clientWidth && size>1){size-=0.5;customer.style.fontSize=size+'px';}};
    fitCustomer();
    if(internal){if(order.priceEstimate)append('p',payload.priceLabel || 'Prijsinschatting');append('p',new Intl.NumberFormat(payload.language,{style:'currency',currency:'EUR'}).format(items.reduce((s,i)=>s+i.quantity*i.unitCents,0)/100),'total');}
    else {const ul=append('ul','');for(const item of items){const li=document.createElement('li');li.textContent=item.quantity+' × '+item.name;ul.append(li);}}
    const sizePage=()=>{
      fitCustomer();
      // Keep the feed length greater than the roll width to prevent automatic landscape printing.
      const length=Math.max(63,Math.ceil(host.getBoundingClientRect().height*25.4/96*10)/10);
      document.styleSheets[0].cssRules[0].style.setProperty('size','62mm '+length+'mm');
    };
    const imagesReady=Promise.all([...host.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
    imagesReady.then(sizePage);
    window.addEventListener('beforeprint',sizePage);
    document.querySelector('#print').addEventListener('click',async()=>{
      await imagesReady;
      sizePage();
      window.print();
    });
  }catch{host.textContent='Open het label opnieuw vanuit de order. / Reopen the label from the order.';document.querySelector('#print').disabled=true;}
})();
