(() => {
  'use strict';
  const q = s=>document.querySelector(s), t = s=>I18n.t(s);
  let data, generation = 0;
  const names = {'page:home':'Website','page:privacy':'Privacy','section:bake-round':'Bakronde',
    'section:bakselectie':'Bakselectie','section:collectie':'Macarons','section:ontdek':'Macaron ontdekken',
    'section:sweets':'Cookies & sweets','section:sweets-ontdek':'Sweets ontdekken',
    'section:gemengde-dozen':'Gemengde dozen','section:verhaal':'Ons verhaal','section:bestellen':'Bestellen'};
  function label(target) {
    const product = KMCWishlistProducts.find(p=>p[0]===target);
    return product ? (target.startsWith('macaron:')?'Macaron · ':'Sweet · ')+t(product[1]) : t(names[target] || target);
  }
  function group(rows,key) {
    const totals = new Map();
    for (const row of rows) {const name=key(row);totals.set(name,(totals.get(name)||0)+row.views);}
    return [...totals].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]));
  }
  function table(id,rows,heading) {
    const host=q(id);host.replaceChildren();
    if (!rows.length) {const p=document.createElement('p');p.textContent=t('Nog geen metingen in deze periode.');host.append(p);return;}
    const table=document.createElement('table'),caption=document.createElement('caption');caption.className='sr-only';caption.textContent=t(heading);
    const thead=document.createElement('thead'),header=document.createElement('tr');
    for (const name of [heading,'Weergaven']) {const th=document.createElement('th');th.scope='col';th.textContent=t(name);header.append(th);}
    thead.append(header);const tbody=document.createElement('tbody'),max=Math.max(...rows.map(r=>r[1]),1);
    for (const [name,count] of rows) {
      const tr=document.createElement('tr'),td=document.createElement('td'),value=document.createElement('td');
      td.textContent=name;value.textContent=count.toLocaleString(I18n.language);
      const bar=document.createElement('span');bar.className='admin-meter';bar.style.setProperty('--bar',count/max*100+'%');bar.setAttribute('aria-hidden','true');td.append(bar);
      tr.append(td,value);tbody.append(tr);
    }
    table.append(caption,thead,tbody);host.append(table);
  }
  function render() {
    if (!data) return;
    const rows=data.rows,visits=rows.filter(r=>r.target==='page:home'),sum=items=>items.reduce((n,r)=>n+r.views,0);
    q('#analytics-visits').textContent=sum(visits).toLocaleString(I18n.language);
    q('#analytics-belgium').textContent=sum(visits.filter(r=>r.country==='BE')).toLocaleString(I18n.language);
    q('#analytics-products-count').textContent=sum(rows.filter(r=>/^(macaron|sweet):/.test(r.target))).toLocaleString(I18n.language);
    let regions;try{regions=new Intl.DisplayNames([I18n.language],{type:'region'});}catch{}
    table('#analytics-countries',group(visits,r=>r.country?(regions?.of(r.country)||r.country):t('Onbekend')),'Land');
    table('#analytics-locations',group(visits.filter(r=>r.country==='BE'),r=>[r.city,r.region].filter(Boolean).join(' · ')||t('Onbekend')),'Stad / regio in België');
    table('#analytics-sources',group(visits,r=>r.source||t('Direct / onbekend')),'Herkomst');
    table('#analytics-products',group(rows.filter(r=>/^(macaron|sweet):/.test(r.target)),r=>label(r.target)),'Bekeken producten');
    table('#analytics-sections',group(rows.filter(r=>r.target.startsWith('section:') || r.target==='page:privacy'),r=>label(r.target)),'Bekeken onderdelen');
    const days=new Map();
    for(let d=new Date(data.since+'T12:00:00Z');d.toISOString().slice(0,10)<=data.until;d.setUTCDate(d.getUTCDate()+1))days.set(d.toISOString().slice(0,10),0);
    for(const row of visits)days.set(row.day,(days.get(row.day)||0)+row.views);
    table('#analytics-daily',[...days].map(([day,count])=>[new Date(day+'T12:00:00Z').toLocaleDateString(I18n.language,{timeZone:'Europe/Brussels',day:'numeric',month:'short'}),count]),'Bezoeken per dag');
  }
  async function load() {
    const version=++generation;
    q('#analytics-status').textContent=t('Statistieken laden…');q('#analytics-refresh').disabled=true;
    q('.analytics-grid').hidden=true;q('.analytics-stats').hidden=true;
    try {
      // The main module supplies credentials even when browser storage is blocked.
      const response=await window.KMCAdminAnalyticsRequest(q('#analytics-period').value);
      if(version!==generation)return;
      data=response;render();q('.analytics-grid').hidden=false;q('.analytics-stats').hidden=false;q('#analytics-status').textContent='';
    }catch{if(version===generation)q('#analytics-status').textContent=t('Statistieken niet beschikbaar. Controleer of de databasemigratie is uitgevoerd en probeer opnieuw.');}
    finally{if(version===generation)q('#analytics-refresh').disabled=false;}
  }
  q('[data-tab="analytics"]').addEventListener('click',load);
  q('#analytics-period').addEventListener('change',load);
  q('#analytics-refresh').addEventListener('click',load);
  document.addEventListener('languagechange',render);
})();
