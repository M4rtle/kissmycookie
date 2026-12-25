(() => {
  'use strict';
  const {products,calculate,planMixing}=KMCRecipes;
  let defaults={};
  let value={recipes:{},plans:{}},revision=0,savedValue='',data,loaded=false,loading=false,dirty=false,saving=false,shownRound,selectedDocument='bundle',selectedBaseRecipe='shell';
  let expandedSections=new Set();
  const t=(text,params)=>I18n.t(text,params);
  const $=s=>document.querySelector(s),name=id=>KMCWishlistProducts.find(p=>p[0]===id)?.[1] || id;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=t(text);if(cls)n.className=cls;return n;};
  const book=()=>({...defaults,...value.recipes});
  const fmt=n=>new Intl.NumberFormat('nl-BE',{maximumFractionDigits:1}).format(n);
  function status(text){for(const node of document.querySelectorAll('.recipe-status'))node.textContent=t(text);}
  function changed(){dirty=true;window.KMCRecipeDraft?.(true);status('Niet opgeslagen. Bewaar je recepten en planning.');}
  function button(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;}
  function panel(title,root){const p=el('section',undefined,'admin-panel');p.append(el('h2',title));root.append(p);return p;}
  function field(text,val,min,max,step,onchange){const label=el('label'),input=el('input');label.append(el('span',text),input);Object.assign(input,{type:'number',value:val,min,max,step});input.addEventListener('input',changed);input.addEventListener('change',()=>{if(!input.checkValidity()||input.value===''){input.reportValidity();return;}onchange(input.valueAsNumber);changed();});return label;}
  async function save(){
    if(saving||!loaded)return;
    for(const id of ['recipes','production']){
      const form=$('#tab-'+id).querySelector('form');if(!form)return;
      if(form.checkValidity())continue;
      const invalid=form.querySelector(':invalid'),section=invalid.closest('details');if(section)section.open=true;
      if($('#tab-'+id).hidden)$('#nav-'+id)?.click();
      form.reportValidity();return;
    }
    saving=true;const snapshot=JSON.stringify(value);status('Opslaan…');
    try{const result=await KMCRecipeRequest('recipes',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,value:JSON.parse(snapshot)})});revision=result.revision;savedValue=snapshot;dirty=JSON.stringify(value)!==snapshot;const text=dirty?'Niet opgeslagen. Bewaar je recepten en planning.':'Recepten en planning opgeslagen op de server.';status(text);window.KMCRecipeDraft?.(dirty);return {ok:true,message:text};}
    catch(e){const text=t(e.message)+' '+t('Je invoer blijft hier staan. Vernieuw de pagina pas nadat je die hebt veiliggesteld.');status(text);return {ok:false,message:text};}finally{saving=false;}
  }
  function discard(){if(saving||!loaded)return;value=JSON.parse(savedValue);dirty=false;renderBook();renderPlan();window.KMCRecipeDraft?.(false);}
  function footer(root){const p=el('p',undefined,'recipe-status');p.setAttribute('role','status');root.append(button('Recepten en planning opslaan',save),p);}
  function renderBook(){
    const root=$('#tab-recipes');root.replaceChildren();
    root.append(el('p','Overgenomen van je receptfoto’s. 70 shells vormen 35 macarons. Vullingen: de som van de ingrediënten is slechts een geschatte opbrengst vóór verdamping. Vul na het bereiden het gewogen eindgewicht in. Gram, ml, tl, el en blikken blijven afzonderlijke eenheden.'));
    const exportPanel=panel('Documenten',root),exportRow=el('div',undefined,'recipe-export');
    const baseLabel=el('label');baseLabel.append(el('span','Basisrecept'));const baseSelect=el('select');baseSelect.id='base-recipe-document';
    for(const [id,recipe] of Object.entries(book())){const option=el('option',recipe.name);option.value=id;baseSelect.append(option);}
    baseSelect.value=selectedBaseRecipe;baseSelect.addEventListener('change',()=>{selectedBaseRecipe=baseSelect.value;});baseLabel.append(baseSelect);
    exportRow.append(baseLabel,button('PDF downloaden',()=>{
      const id=baseSelect.value,recipe=book()[id],card=KMCRecipePDF.baseCard(recipe);
      downloadPdf({title:recipe.name,roundName:'Basisrecept',names:{},cards:[card]},'basisrecept-'+id+'.pdf');
    }));exportPanel.append(exportRow);
    mixerInfo(root);
    const form=el('form');form.addEventListener('submit',e=>e.preventDefault());root.append(form);
    for(const [id,r] of Object.entries(book())){
      const details=el('details',undefined,'admin-disclosure'),summary=el('summary',r.name);details.append(summary);const content=el('div',undefined,'admin-panel');details.append(content);form.append(details);
      const edit=()=>value.recipes[id] ||= structuredClone(r);
      if(r.kind==='shell')content.append(el('p','Vaste batch: 70 shells = 35 complete macarons. Eén batch per mixerbeurt en spuitzak.'));
      else content.append(field(r.kind==='sweet'?'Porties per bakvorm':'Opbrengst in gram (0 = onbekend)',r.yield,0,100000,1,n=>{edit().yield=n;renderResult();}));
      const capacityCheck=el('div',undefined,'recipe-mixer-check');capacityCheck.dataset.recipeMixer=id;content.append(capacityCheck);
      const ingredientRows=el('div',undefined,'recipe-ingredients');content.append(ingredientRows);
      function drawIngredients(){
        ingredientRows.replaceChildren();const ingredients=value.recipes[id]?.ingredients || r.ingredients;
        ingredients.forEach((ingredient,index)=>{
          const row=el('div',undefined,'recipe-ingredient-row');
          const label=el('label');label.append(el('span','Ingrediënt'));const input=el('input');Object.assign(input,{type:'text',required:true,maxLength:100,value:ingredient.name});label.append(input);
          input.addEventListener('input',()=>{changed();if(input.value.trim()){edit().ingredients[index].name=input.value.trim();renderResult();}});
          const quantity=field('Hoeveelheid',ingredient.quantity,0.001,100000,0.001,n=>{edit().ingredients[index].quantity=n;renderResult();});
          const unitLabel=el('label');unitLabel.append(el('span','Eenheid'));const unit=el('select');
          for(const u of ['g','ml','tl','el','stuk','blik']){const option=el('option',u);option.value=u;unit.append(option);}unit.value=ingredient.unit;unitLabel.append(unit);
          unit.addEventListener('change',()=>{edit().ingredients[index].unit=unit.value;changed();renderResult();});
          const remove=button('Verwijderen',()=>{edit().ingredients.splice(index,1);changed();drawIngredients();renderResult();});remove.className='admin-secondary';remove.disabled=ingredients.length===1;
          row.append(label,quantity,unitLabel);
          if(['pecan-bars','pecan-bars-small'].includes(id)){
            row.classList.add('has-stage');const stageLabel=el('label');stageLabel.append(el('span','Deel recept'));const stage=el('select');
            for(const [value,name] of [['bodem','Bodem'],['vulling','Vulling']]){const option=el('option',name);option.value=value;stage.append(option);}stage.value=ingredient.stage || (index<4?'bodem':'vulling');
            stage.addEventListener('change',()=>{edit().ingredients[index].stage=stage.value;changed();renderResult();});stageLabel.append(stage);row.append(stageLabel);
          }
          row.append(remove);ingredientRows.append(row);
        });
        ingredientRows.append(button('Ingrediënt toevoegen',()=>{const ingredient={name:'Nieuw ingrediënt',quantity:1,unit:'g'};if(['pecan-bars','pecan-bars-small'].includes(id))ingredient.stage='vulling';edit().ingredients.push(ingredient);changed();drawIngredients();renderResult();}));
      }
      drawIngredients();
      const note=el('label');note.append(el('span','Bereiding en aandachtspunten'));const notes=el('textarea');notes.rows=3;notes.value=r.notes;notes.addEventListener('input',()=>{edit().notes=notes.value;changed();renderResult();});note.append(notes);content.append(note);
    }
    footer(root);refreshMixerChecks();
  }
  function mixerInfo(root){
    const details=el('details',undefined,'recipe-mixer-info');details.append(el('summary','Mixerpot 4,5 L: werkruimte en schattingen'));
    details.append(el('p','We houden circa 3 L werkruimte aan en laten 1,5 L vrij. Luchtige crème: circa 1.200 g per beurt. Compactere mengsels: maximaal 2.200 g, of minder als het geschatte volume eerder 3 L bereikt. Volumes, eiergewichten en lepelmaten zijn schattingen; dit zijn geen fabriekslimieten voor jullie exacte model.'));
    const link=el('a','KitchenAid-capaciteitstabel');link.href=KMCRecipes.mixer.source;link.target='_blank';link.rel='noopener noreferrer';details.append(link);root.append(details);
  }
  function mixingCheck(mixing,node){
    node.replaceChildren();if(!mixing)return;
    for(const part of mixing.parts){
      let text;
      if(part.method==='pan')text=t('Panbereiding: mixerpot niet van toepassing. Beoordeel de panruimte apart.');
      else if(part.method==='ready')text=t('Alleen afwegen: geen mixer nodig.');
      else if(mixing.missingExtras)text=t('Potcheck voorlopig: walnotengewicht ontbreekt. De vermelde hoeveelheid bevat alleen de bekende ingrediënten.');
      else if(part.status==='unknown')text=t('Potcheck onvolledig: ingrediëntgewicht onbekend.');
      else if(part.status==='check')text=t('Controleer dit aangepaste shellrecept: de vaste batch overschrijdt de geschatte werkruimte.');
      else text=t('{count} mixerbeurt(en) van ca. {grams} g / {liters} L per beurt. Werklimiet: {limit} g.',{count:part.runs,grams:fmt(Math.ceil(part.loadGrams)),liters:fmt(part.estimatedLiters),limit:fmt(Math.floor(part.limitGrams))});
      if(mixing.parts.length>1)text=t(part.name)+': '+text;node.append(el('p',text));
    }

  }
  function refreshMixerChecks(){const recipes=book();for(const node of document.querySelectorAll('[data-recipe-mixer]')){const recipe=recipes[node.dataset.recipeMixer];if(recipe)mixingCheck(planMixing(recipe,1),node);}}
  function getPlan(){
    const plans=value.plans ||= {};
    return plans[data.selected] ||= {buffer:15,filling:18,loss:10,targets:{},fullTrays:false};
  }
  function renderPlan(){
    const root=$('#tab-production');root.replaceChildren();if(!data.selected){root.append(el('p','Kies eerst een bakronde.'));return;}
    const plan=getPlan(),form=el('form');form.addEventListener('submit',e=>e.preventDefault());root.append(form);
    const setup=el('div',undefined,'recipe-plan-setup');form.append(setup);
    const settings=panel('Buffer en vulling',setup),grid=el('div',undefined,'admin-form-grid');settings.append(grid);
    for(const [key,title,min,max] of [['buffer','Extra productie (%)',0,100],['filling','Vulling per macaron (g)',1,100],['loss','Extra vulling voor spuitverlies (%)',0,100]])grid.append(field(title,plan[key],min,max,1,n=>{plan[key]=n;renderResult();}));
    const modeLabel=el('label');modeLabel.append(el('span','Voor alle smaken'));const mode=el('select');mode.id='production-full-trays';
    for(const [value,title] of [['','Snel instellen…'],['needed','Benodigde stuks met buffer'],['full','Volledige plateaus afwerken']]){const option=el('option',title);option.value=value;mode.append(option);}
    mode.value='';mode.addEventListener('change',()=>{if(!mode.value)return;plan.fullTrays=mode.value==='full';plan.trayOverrides={};changed();renderPlan();});modeLabel.append(mode);grid.append(modeLabel);
    settings.append(el('p','Een plateau is 70 shells = 35 complete macarons. Bij volledige plateaus groeit alle vulling mee, inclusief spuitverlies. De mixerbeurt en spuitzak blijven per 70 shells.'));
    const targets=panel('Gewenste stuks vóór buffer',setup);
    targets.append(el('p','Vul je aantallen in en kies per smaak of je alle plateaus wilt afwerken. Voorbestellingen zijn het minimum.'));
    const source=el('details',undefined,'recipe-source');source.append(el('summary','Starten met de aantallen van de receptfoto'));
    source.append(button('Aantallen van receptfoto gebruiken',()=>{for(const [id,p] of Object.entries(products))plan.targets[id]=p.target;changed();renderPlan();}));targets.append(source);
    const ordered={};for(const o of data.orders || [])if(o.status==='active'&&o.kind==='preorder')for(const i of o.items)ordered[i.product]=(ordered[i.product] || 0)+i.quantity;
    const ids=[...new Set([...data.selection.products,...Object.keys(plan.targets),...Object.keys(ordered)])];
    for(const id of ids){
      const row=el('div',undefined,'recipe-target');row.dataset.product=id;
      const label=field(name(id),Math.max(plan.targets[id]||0,ordered[id]||0),ordered[id]||0,100000,1,n=>{plan.targets[id]=n;renderResult();});label.classList.add('recipe-quantity');row.append(label);
      if(products[id]?.shell){
        const trayLabel=el('label',undefined,'recipe-tray-choice'),checkbox=el('input');checkbox.type='checkbox';checkbox.checked=plan.trayOverrides?.[id] ?? Boolean(plan.fullTrays);
        checkbox.setAttribute('aria-label',t('Volledige plateaus voor {name}',{name:name(id)}));
        checkbox.addEventListener('change',()=>{plan.trayOverrides ||= {};plan.trayOverrides[id]=checkbox.checked;changed();renderResult();});trayLabel.append(checkbox,el('span','Volledige plateaus'));row.append(trayLabel);
      }
      // Name, preorders, quantity and tray choice on one line; a missing recipe stands out.
      const caption=label.querySelector('span');
      if(ordered[id])caption.append(el('small',t('{count} openstaande voorbestellingen{missing}',{count:ordered[id],missing:''})));
      if(!products[id]){const missing=el('small','Geen recept','recipe-missing');missing.title=t('Dit product telt niet mee in bereidingen en ingrediënten.');caption.append(missing);}
      targets.append(row);
    }
    if(!ids.length)targets.append(el('p','Publiceer je bakselectie of gebruik de aantallen van de foto.'));
    const result=el('div');result.id='production-result';form.append(result);footer(root);renderResult();
  }
  function result(){const p=getPlan(),targets={...p.targets};
    const ordered={};for(const o of data.orders || [])if(o.status==='active'&&o.kind==='preorder')for(const i of o.items)ordered[i.product]=(ordered[i.product]||0)+i.quantity;
    for(const [id,n] of Object.entries(ordered))targets[id]=Math.max(targets[id]||0,n);
    return calculate(book(),targets,p);
  }
  function disclosure(title,root,id){const details=el('details',undefined,'admin-disclosure');details.dataset.section=id;details.open=expandedSections.has(id);details.append(el('summary',title));const content=el('div',undefined,'admin-panel');details.append(content);root.append(details);return content;}
  function batchKey(batch){return batch.id+'|'+batch.products.join(',');}
  function renderResult(){
    refreshMixerChecks();
    const root=$('#production-result');if(!root||!data?.selected)return;expandedSections=new Set([...root.querySelectorAll('details[open]')].map(d=>d.dataset.section));root.replaceChildren();const r=result(),b=book(),cards=KMCRecipePDF.cards(b,r);
    const counts=panel('Productieoverzicht',root),wrap=el('div',undefined,'recipe-table-scroll'),table=el('table',undefined,'recipe-plan-table');
    const caption=el('caption','Aantal afgewerkte stuks per product');caption.className='sr-only';table.append(caption);
    // "Afwerken" only appears when full trays make it differ from the buffered count.
    const differs=r.rows.some(row=>row.count!==row.buffered || row.upgraded);
    const head=el('thead'),header=el('tr');for(const title of ['Product','Met buffer',...(differs?['Afwerken']:[]),'Plateaus shells']){const th=el('th',title);th.scope='col';header.append(th);}head.append(header);table.append(head);
    const body=el('tbody');
    for(const row of r.rows){const tr=el('tr'),label=el('th',name(row.id));label.scope='row';const completed=el('td',String(row.count));if(row.upgraded)completed.append(el('small',t('+{count} door opwaarderen',{count:row.upgraded})));tr.append(label,el('td',String(row.buffered)),...(differs?[completed]:[]),el('td',row.plateaus===null?'—':String(row.plateaus)));body.append(tr);}
    table.append(body);wrap.append(table);counts.append(wrap);
    if(!r.rows.length)counts.append(el('p','Vul aantallen in om je productie te berekenen.'));
    const documents=panel('Documenten',root),exportRow=el('div',undefined,'recipe-export'),label=el('label');label.append(el('span','Kies je PDF'));const select=el('select');select.id='production-document';
    for(const [value,title] of [['bundle','Compacte bundel met alle bereidingen'],['shopping','Alleen boodschappenlijst']]){const option=el('option',title);option.value=value;select.append(option);}
    const group=el('optgroup');group.label=t('Eén bereiding');
    r.batches.forEach(batch=>{const option=el('option',b[batch.id].name+' · '+batch.products.map(name).join(', '));option.value='prep:'+batchKey(batch);group.append(option);});select.append(group);
    if(![...select.options].some(option=>option.value===selectedDocument))selectedDocument='bundle';select.value=selectedDocument;select.addEventListener('change',()=>{selectedDocument=select.value;});label.append(select);
    const download=button('PDF downloaden',()=>{
      if(select.value==='bundle')downloadPdf(pdfPayload(r,cards,{overview:true,shopping:true}),'bakronde-recepten.pdf');
      else if(select.value==='shopping')downloadPdf(pdfPayload(r,[],{shopping:true}),'ingredientenlijst.pdf');
      else{const index=r.batches.findIndex(batch=>'prep:'+batchKey(batch)===select.value);if(index<0)return;const batch=r.batches[index];downloadPdf(pdfPayload(r,[cards[index]]),'bereiding-'+batch.id+(b[batch.id].kind==='shell'?'-'+batch.products[0].split(':')[1]:'')+'.pdf');}
    });download.disabled=!r.rows.length;exportRow.append(label,download);documents.append(exportRow);
    documents.append(el('p','Eén downloadknop voor de volledige bundel, boodschappenlijst of een losse bereiding.'));
    const batches=disclosure(t('Bereidingen ({count})',{count:r.batches.length}),root,'preparations');
    r.batches.forEach(batch=>{
      const row=el('div',undefined,'recipe-preparation');
      const summary=b[batch.id].kind==='shell'?t('{count} aparte batches van 70 shells. Hoeveelheden op de fiche zijn per batch.',{count:batch.factor}):b[batch.id].kind==='sweet'?t('{count} bakvormen · {portions} porties in totaal',{count:batch.factor,portions:batch.output}):t('{quantity} g nodig in totaal',{quantity:fmt(batch.quantity)});
      row.append(el('strong',b[batch.id].name),el('p',summary),el('small',batch.products.map(name).join(', ')));
      const capacity=el('div',undefined,'recipe-mixer-check');mixingCheck(batch.mixing || planMixing(b[batch.id]),capacity);if(b[batch.id].kind==='sweet')capacity.prepend(el('strong','Per bakvorm'));else if(b[batch.id].kind==='shell')capacity.prepend(el('strong','Per batch van 70 shells'));else if(batch.factor===null)capacity.prepend(el('strong','Potcheck voor het basisrecept'));row.append(capacity);batches.append(row);
    });
    const list=disclosure(t('Ingrediëntenlijst ({count})',{count:r.ingredients.length}),root,'ingredients'),ul=el('ul',undefined,'recipe-shopping');for(const i of r.ingredients)ul.append(el('li',fmt(Math.ceil(i.quantity*10)/10)+' '+i.unit+' '+i.name));list.append(ul);
    if(r.warnings.length){const warning=disclosure(t('Aandachtspunten ({count})',{count:r.warnings.length}),root,'attention'),ul=el('ul');for(const w of r.warnings)ul.append(el('li',w));warning.append(ul);}
  }
  function pdfPayload(result,cards,options={}){
    return {title:'Bakronde - '+(data.rounds.find(v=>v.id===data.selected)?.name || ''),roundName:data.rounds.find(v=>v.id===data.selected)?.name || '',names:Object.fromEntries(KMCWishlistProducts),settings:getPlan(),result,cards,...options};
  }
  async function downloadPdf(payload,filename){
    const forms=[...document.querySelectorAll('#tab-recipes form,#tab-production form')];
    if(forms.some(form=>!form.checkValidity())){status('Controleer eerst de ingevulde hoeveelheden.');return;}
    status('PDF wordt gemaakt…');
    try{await KMCRecipePDF.download(payload,filename);status(dirty?'Niet opgeslagen. Bewaar je recepten en planning.':'PDF is klaar.');}catch(error){status(error.message || 'PDF maken is niet gelukt. Probeer opnieuw.');}
  }
  window.KMCProduction={save,discard,async update(next){data=next;if(!loaded){if(loading)return;loading=true;try{const saved=await KMCRecipeRequest('recipes');defaults=saved.defaults;value={recipes:{},plans:{},...saved.value};revision=saved.revision;savedValue=JSON.stringify(value);loaded=true;}catch(e){$('#tab-recipes').textContent=e.message;$('#tab-production').textContent=e.message;return;}finally{loading=false;}}
    if(shownRound!==data.selected){shownRound=data.selected;selectedDocument='bundle';renderBook();renderPlan();}else if(!dirty){renderPlan();}
  }};
  if(window.KMCRecipeData?.())window.KMCProduction.update(window.KMCRecipeData());
  document.addEventListener('languagechange',()=>{if(loaded&&!dirty){renderBook();renderPlan();}});
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
})();
