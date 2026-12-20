(() => {
  const container=document.querySelector('#label');
  try {
    const token=location.hash.slice(1),key='kmc-label-'+token;
    const payload=JSON.parse(sessionStorage.getItem(key));sessionStorage.removeItem(key);history.replaceState(null,'',location.pathname);
    const labels=payload?.labels || (payload?.order?[payload]:[]);if(!labels.length)throw new Error();
    const model=window.KMCLabelModel;
    const layout=document.querySelector('#label-layout');
    const internal=labels.some(label=>label.internal);
    document.querySelector('#label-options').hidden=internal;
    document.documentElement.lang=payload.language;
    const language=payload.language || 'nl';
    const copy={nl:['Afdrukken / opslaan als PDF','Labels zijn afgedrukt','Afdrukstatus opgeslagen. Je kunt dit venster sluiten.','Opslaan mislukt. Houd het orderoverzicht open, sla eventuele wijzigingen op en probeer opnieuw.','Na afdrukken met Brother gebeurt dit vanzelf. Bevestig bij browser / PDF pas als alle labels zijn afgedrukt.','Brother QL · 62 mm · 100% · geen kop- of voettekst. Schakel automatisch afsnijden na elke pagina in. Alle labels vormen één afdrukopdracht.'],en:['Print / save as PDF','Labels have been printed','Print status saved. You can close this window.','Saving failed. Keep the order overview open, save any changes and try again.','After printing with Brother this happens automatically. For browser / PDF, confirm only once all labels are printed.','Brother QL · 62 mm · 100% · no headers or footers. Enable automatic cutting after every page. All labels form one print job.'],fr:['Imprimer / enregistrer en PDF','Les étiquettes sont imprimées','Statut enregistré. Vous pouvez fermer cette fenêtre.','Échec. Gardez la liste des commandes ouverte, enregistrez les modifications et réessayez.','Avec Brother, cela se fait automatiquement. Pour navigateur / PDF, confirmez uniquement après impression de toutes les étiquettes.','Brother QL · 62 mm · 100 % · sans en-tête ni pied de page. Activez la coupe automatique après chaque page. Toutes les étiquettes forment un seul travail d’impression.']}[language.split('-')[0]];
    document.querySelector('#print').textContent=copy[0];document.querySelector('#confirm-print').textContent=copy[1];document.querySelector('#print-help').textContent=copy[5];
    document.querySelector('#confirm-help').textContent=copy[4];
    document.querySelector('#confirm-print').hidden=labels.some(label=>label.internal);
    document.querySelector('#confirm-help').hidden=labels.some(label=>label.internal);
    let fitters=[],imagesReady=Promise.resolve(),currentLabels=[];
    // Update the trusted external stylesheet through CSSOM. An inline <style>
    // element would be blocked by the production style-src 'self' policy.
    const pageSizes=document.styleSheets[0],pageRules=[];
    function renderLabels(){
    fitters=[];container.replaceChildren();
    currentLabels=model.expand(labels,layout.value);
    document.querySelector('#confirm-print').disabled=true;
    document.querySelector('#print-status').textContent='';
    for(const label of currentLabels){
      const {order,internal,items}=label;
      const host=document.createElement('article');host.className='label';container.append(host);
      const append=(tag,text,cls,parent=host)=>{const e=document.createElement(tag);e.textContent=text;if(cls)e.className=cls;parent.append(e);return e;};
      const header=append('header','','label-header');
      const details=append('div','','label-details',header);
      const customer=append('h1',order.customer,'',details);
      if(!internal){
        append('p',model.summary(label.orderItems || items,payload.language),'quantity',details);
        const part=model.partLabel(label,payload.language);if(part)append('p',part,'box',details);
      }
      if(label.customerOrderLabel)append('p',label.customerOrderLabel,'order-position',details);if(model.showBox(label))append('p',label.boxLabel,'box',details);
      if(!internal){const logo=document.createElement('img');logo.src='/assets/logo-2026-transparent.webp';logo.alt='Kiss My Cookie';header.append(logo);}
      const fitCustomer=()=>{customer.style.fontSize='';let size=parseFloat(getComputedStyle(customer).fontSize);while(customer.scrollWidth>customer.clientWidth && size>1){size-=0.5;customer.style.fontSize=size+'px';}};
      fitCustomer();
      if(internal){if(order.priceEstimate)append('p',label.priceLabel || 'Prijsinschatting','price-label');append('p',new Intl.NumberFormat(payload.language,{style:'currency',currency:'EUR'}).format(items.reduce((s,i)=>s+i.quantity*i.unitCents,0)/100),'total');}
      else {
        const groups=model.groups(items,payload.language);
        for(const group of groups){
          const section=append('section','','label-item-group');
          if(groups.length>1)append('h2',group.title,'category item-category',section);
          const ul=append('ul','','',section);
          for(const item of group.items)append('li',item.quantity+' × '+item.name,'',ul);
        }
      }
      // Customer labels list the items first; name, totals and logo close the label.
      if(!internal){host.classList.add('items-first');host.append(header);}
      fitters.push(fitCustomer);
    }
    imagesReady=Promise.all([...container.querySelectorAll('img')].map(img=>img.decode().catch(()=>{})));
    imagesReady.then(sizePage);
    window.dispatchEvent(new Event('kmc:labels-rendered'));
    }
    const sizePage=()=>{
      fitters.forEach(fit=>fit());
      const hosts=[...container.querySelectorAll('.label')];
      // Measure natural content again, including when beforeprint runs a second time.
      hosts.forEach(host=>host.style.height='auto');
      const lengths=[];
      const pages=hosts.map((host,index)=>{
        // Round up with one pixel of tolerance to avoid an extra page from print rounding.
        const length=Math.ceil((host.getBoundingClientRect().height+1)*25.4/96*10)/10;
        lengths.push(length);
        const page='order-label-'+index;
        host.style.page=page;
        host.style.setProperty('--label-length',length+'mm');
        return '@page '+page+'{size:62mm '+length+'mm;margin:0}';
      }).join('\n');
      // Some print dialogs use the unnamed page to select their paper size.
      // Keep that fallback content-sized too; named pages retain individual lengths.
      while(pageRules.length)pageSizes.deleteRule(pageRules.pop());
      for(const rule of ['@page{size:62mm '+Math.max(...lengths)+'mm;margin:0}',...pages.split('\n')]){
        const index=pageSizes.cssRules.length;pageSizes.insertRule(rule,index);pageRules.push(index);
      }
      hosts.forEach(host=>host.style.removeProperty('height'));
    };
    renderLabels();
    layout.addEventListener('change',renderLabels);
    window.KMCLabelPage={language,internal,getBrotherFields:()=>[...container.querySelectorAll('.label')].map(host=>{
      const itemsFirst=host.classList.contains('items-first');
      const customer=host.querySelector('h1').textContent,quantity=host.querySelector('.quantity')?.textContent || '';
      const positions=[...host.querySelectorAll('.order-position,.box')].map(node=>node.textContent);
      const content=[...host.querySelectorAll('.price-label,.item-category,li,.total')].map(node=>(node.matches('li')?'\u2002\u2002':'')+node.textContent);
      // The rule sits where the on-screen label draws the header's border.
      return itemsFirst
        ?{customer,quantity:[quantity,...positions].join('\r\n'),body:[...content,model.rule].join('\r\n'),itemsFirst}
        :{customer,quantity,body:[...positions,model.rule,...content].join('\r\n'),itemsFirst};
    })};
    window.addEventListener('beforeprint',sizePage);
    document.querySelector('#print').addEventListener('click',async()=>{
      await imagesReady;
      sizePage();
      window.print();
      document.querySelector('#confirm-print').disabled=false;
    });
    let replyTimeout;
    document.querySelector('#confirm-print').addEventListener('click',()=>{
      const button=document.querySelector('#confirm-print');
      if(!window.opener || window.opener.closed){document.querySelector('#print-status').textContent=copy[3];return;}
      button.disabled=true;document.querySelector('#print-status').textContent='';
      window.opener.postMessage({type:'kmc:labels-printed',token},location.origin);
      replyTimeout=setTimeout(()=>{button.disabled=false;document.querySelector('#print-status').textContent=copy[3];},15000);
    });
    window.addEventListener('message',event=>{
      if(event.origin!==location.origin || event.source!==window.opener || event.data?.type!=='kmc:labels-saved' || event.data.token!==token)return;
      clearTimeout(replyTimeout);document.querySelector('#confirm-print').disabled=Boolean(event.data.ok);
      document.querySelector('#print-status').textContent=copy[event.data.ok?2:3];
    });
  }catch{
    container.textContent='Open het label opnieuw vanuit de order. / Reopen the label from the order.';
    for(const button of document.querySelectorAll('nav button'))button.disabled=true;
    document.querySelector('#label-options').hidden=true;
    document.querySelector('#brother-settings').hidden=true;
  }
})();
