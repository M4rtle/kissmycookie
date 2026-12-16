(() => {
  'use strict';
  const {products,calculate}=KMCRecipes;
  let defaults={};
  let value={recipes:{},plans:{}},revision=0,data,loaded=false,loading=false,dirty=false,saving=false,shownRound;
  const t=(text,params)=>I18n.t(text,params);
  const $=s=>document.querySelector(s),name=id=>KMCWishlistProducts.find(p=>p[0]===id)?.[1] || id;
  const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=t(text);if(cls)n.className=cls;return n;};
  const book=()=>({...defaults,...value.recipes});
  const fmt=n=>new Intl.NumberFormat('nl-BE',{maximumFractionDigits:1}).format(n);
  function status(text){for(const node of document.querySelectorAll('.recipe-status'))node.textContent=t(text);}
  function changed(){dirty=true;status('Niet opgeslagen. Bewaar je recepten en planning.');}
  function button(text,fn){const b=el('button',text);b.type='button';b.addEventListener('click',fn);return b;}
  function panel(title,root){const p=el('section',undefined,'admin-panel');p.append(el('h2',title));root.append(p);return p;}
  function field(text,val,min,max,step,onchange){const label=el('label'),input=el('input');label.append(el('span',text),input);Object.assign(input,{type:'number',value:val,min,max,step});input.addEventListener('change',()=>{if(!input.checkValidity()||input.value===''){input.reportValidity();return;}onchange(input.valueAsNumber);changed();});return label;}
  async function save(){
    if(saving||!loaded)return;
    if(!$('#tab-recipes').querySelector('form')?.reportValidity() || !$('#tab-production').querySelector('form')?.reportValidity())return;
    saving=true;const snapshot=JSON.stringify(value);status('Opslaan…');
    try{const result=await KMCRecipeRequest('recipes',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({revision,value:JSON.parse(snapshot)})});revision=result.revision;dirty=JSON.stringify(value)!==snapshot;status(dirty?'Niet opgeslagen. Bewaar je recepten en planning.':'Recepten en planning opgeslagen op de server.');}
    catch(e){status(e.message+' Je invoer blijft hier staan. Vernieuw de pagina pas nadat je die hebt veiliggesteld.');}finally{saving=false;}
  }
  function footer(root){const p=el('p',undefined,'recipe-status');p.setAttribute('role','status');root.append(button('Recepten en planning opslaan',save),p);}
  function renderBook(){
    const root=$('#tab-recipes');root.replaceChildren();
    root.append(el('p','Overgenomen van je receptfoto’s. 70 shells vormen 35 macarons. Vullingen: de som van de ingrediënten is slechts een geschatte opbrengst vóór verdamping. Vul na het bereiden het gewogen eindgewicht in. Gram, ml, tl, el en blikken blijven afzonderlijke eenheden.'));
    const form=el('form');form.addEventListener('submit',e=>e.preventDefault());root.append(form);
    for(const [id,r] of Object.entries(book())){
      const details=el('details',undefined,'admin-disclosure'),summary=el('summary',r.name);details.append(summary);const content=el('div',undefined,'admin-panel');details.append(content);form.append(details);
      const edit=()=>value.recipes[id] ||= structuredClone(r);
      if(r.kind==='shell')content.append(el('p','Vaste batch: 70 shells = 35 complete macarons. Eén batch per mixerbeurt en spuitzak.'));
      else content.append(field(r.kind==='sweet'?'Porties per bakvorm':'Opbrengst in gram (0 = onbekend)',r.yield,0,100000,1,n=>{edit().yield=n;renderResult();}));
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
          row.append(label,quantity,unitLabel,remove);ingredientRows.append(row);
        });
        ingredientRows.append(button('Ingrediënt toevoegen',()=>{edit().ingredients.push({name:'Nieuw ingrediënt',quantity:1,unit:'g'});changed();drawIngredients();renderResult();}));
      }
      drawIngredients();
      content.append(button('Basisrecept als PDF',()=>{
        const recipe=book()[id],card={id,name:recipe.name,kind:recipe.kind,products:[],repeat:1,base:true,unknown:recipe.yield===0,required:0,output:recipe.kind==='shell'?70:recipe.yield,ingredients:recipe.ingredients,notes:recipe.notes};
        downloadPdf({title:recipe.name,roundName:'Basisrecept',names:{},cards:[card]},'basisrecept-'+id+'.pdf');
      }));
      const note=el('label');note.append(el('span','Bereiding en aandachtspunten'));const notes=el('textarea');notes.rows=3;notes.value=r.notes;notes.addEventListener('input',()=>{edit().notes=notes.value;changed();renderResult();});note.append(notes);content.append(note);
    }
    footer(root);
  }
  function getPlan(){
    const plans=value.plans ||= {};
    return plans[data.selected] ||= {buffer:15,filling:18,loss:10,targets:{}};
  }
  function renderPlan(){
    const root=$('#tab-production');root.replaceChildren();if(!data.selected){root.append(el('p','Kies eerst een bakronde.'));return;}
    const plan=getPlan(),form=el('form');form.addEventListener('submit',e=>e.preventDefault());root.append(form);
    const settings=panel('Buffer en vulling',form),grid=el('div',undefined,'admin-form-grid');settings.append(grid);
    for(const [key,title,min,max] of [['buffer','Extra productie (%)',0,100],['filling','Vulling per macaron (g)',1,100],['loss','Extra vulling voor spuitverlies (%)',0,100]])grid.append(field(title,plan[key],min,max,1,n=>{plan[key]=n;renderResult();}));
    settings.append(el('p','Startadvies: 15% extra stuks, royaal 18 g vulling per macaron en 10% spuitverlies. Bij een dubbele vulling gaat 70% naar de buitenste crème en 30% naar de kern. Shells worden per smaak op hele recepten afgerond; sweets op hele bakvormen. Vulling wordt berekend voor de geplande complete macarons, zonder de overtollige shells uit de afronding.'));
    const targets=panel('Gewenste stuks vóór buffer',form);
    targets.append(el('p','Voorbestellingen zijn een minimum. Interessecijfers zijn geen orders. Neem eventueel de aantallen van de foto over: 2 plateaus = 70 macarons, 1 plateau = 35; daarnaast 2 kartons brownie en 1 karton pecan pie.'));
    targets.append(button('Aantallen van receptfoto gebruiken',()=>{for(const [id,p] of Object.entries(products))plan.targets[id]=p.target;changed();renderPlan();}));
    const ordered={};for(const o of data.orders || [])if(o.status==='active'&&o.kind==='preorder')for(const i of o.items)ordered[i.product]=(ordered[i.product] || 0)+i.quantity;
    const ids=[...new Set([...data.selection.products,...Object.keys(plan.targets),...Object.keys(ordered)])];
    for(const id of ids){const row=el('div',undefined,'recipe-target');const label=field(name(id),Math.max(plan.targets[id]||0,ordered[id]||0),ordered[id]||0,100000,1,n=>{plan.targets[id]=n;renderResult();});row.append(label,el('small',t('{count} openstaande voorbestellingen{missing}',{count:ordered[id]||0,missing:products[id]?'':t(' · recept ontbreekt')})));targets.append(row);}
    if(!ids.length)targets.append(el('p','Publiceer je bakselectie of gebruik de aantallen van de foto.'));
    const result=el('div');result.id='production-result';form.append(result);footer(root);renderResult();
  }
  function result(){const p=getPlan(),targets={...p.targets};
    const ordered={};for(const o of data.orders || [])if(o.status==='active'&&o.kind==='preorder')for(const i of o.items)ordered[i.product]=(ordered[i.product]||0)+i.quantity;
    for(const [id,n] of Object.entries(ordered))targets[id]=Math.max(targets[id]||0,n);
    return calculate(book(),targets,p);
  }
  function renderResult(){
    const root=$('#production-result');if(!root||!data?.selected)return;root.replaceChildren();const r=result(),b=book();
    const counts=panel('Te maken stuks',root);for(const row of r.rows)counts.append(el('p',t('{name}: {target} gewenst + buffer = {count} stuks',{name:name(row.id),target:row.target,count:row.count})));
    const batches=panel('Bereidingen · gedeelde vullingen samengevoegd',root);
    const cards=KMCRecipePDF.cards(b,r);
    batches.append(button('Alle bereidingen als PDF',()=>downloadPdf(pdfPayload(r,cards,{overview:true,shopping:true}),'bakronde-recepten.pdf')));
    r.batches.forEach((batch,index)=>{
      const card=cards[index],row=el('div',undefined,'recipe-preparation');
      row.append(el('strong',b[batch.id].name),el('p',b[batch.id].kind==='shell'?t('{count} aparte batches van 70 shells. Hoeveelheden op de fiche zijn per batch.',{count:batch.factor}):batch.factor===null?t('{quantity} g nodig · opbrengst nog invullen',{quantity:fmt(batch.quantity)}):t('{quantity} {unit} nodig · {factor} × recept',{quantity:fmt(batch.quantity),unit:t(b[batch.id].kind==='sweet'?'porties':'g'),factor:fmt(batch.factor)})+(b[batch.id].kind!=='filling'?t(' ({count} beschikbaar)',{count:fmt(batch.output)}):'')),el('small',batch.products.map(name).join(', ')));
      row.append(button('Bereiding als PDF',()=>downloadPdf(pdfPayload(r,[card]),'bereiding-'+batch.id+(b[batch.id].kind==='shell'?'-'+batch.products[0].split(':')[1]:'')+'.pdf')));batches.append(row);
    });
    const list=panel(r.warnings.length?'Ingrediëntenlijst · controleer aandachtspunten':'Ingrediëntenlijst',root);
    const ul=el('ul');for(const i of r.ingredients)ul.append(el('li',`${fmt(Math.ceil(i.quantity*10)/10)} ${i.unit} ${i.name}`));list.append(ul);
    if(r.warnings.length){const warning=panel('Nog te controleren of aan te vullen',root);const ul=el('ul');for(const w of r.warnings)ul.append(el('li',w));warning.append(ul);}
    list.append(button('Ingrediëntenlijst als PDF',()=>downloadPdf(pdfPayload(r,[],{shopping:true}),'ingredientenlijst.pdf')));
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
  window.KMCProduction={async update(next){data=next;if(!loaded){if(loading)return;loading=true;try{const saved=await KMCRecipeRequest('recipes');defaults=saved.defaults;value={recipes:{},plans:{},...saved.value};revision=saved.revision;loaded=true;}catch(e){$('#tab-recipes').textContent=e.message;$('#tab-production').textContent=e.message;return;}finally{loading=false;}}
    if(shownRound!==data.selected){shownRound=data.selected;renderBook();renderPlan();}else if(!dirty){renderPlan();}
  }};
  if(window.KMCRecipeData?.())window.KMCProduction.update(window.KMCRecipeData());
  document.addEventListener('languagechange',()=>{if(loaded&&!dirty){renderBook();renderPlan();}});
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
})();
