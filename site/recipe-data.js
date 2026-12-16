(() => {
  const products={
    'macaron:creme-brulee':{target:70,shell:'shell',parts:[['french',0.7],['salted',0.3]]},
    'macaron:pecan-pie':{target:70,shell:'shell',parts:[['milk',0.7],['pecan',0.3]]},
    'macaron:tiramisu':{target:35,shell:'shell',parts:[['tiramisu',1]],note:'Lange vingers en koffie voor de kern apart voorzien; hoeveelheid onbekend.'},
    'macaron:chunky-monkey':{target:70,shell:'shell',parts:[['banana',0.7],['dark',0.3]]},
    'macaron:brownie':{target:70,shell:'chocolate-shell',parts:[['dark',1]]},
    'macaron:bounty':{target:70,shell:'shell',parts:[['milk',0.7],['coconut',0.3]]},
    'macaron:surprise':{target:35,shell:'shell',parts:[['caramel-milk',0.7],['spread',0.3]],note:'Milka = Surprise, bevestigd door de beheerder.'},
    'sweet:brownies':{target:40,recipe:'brownies'},'sweet:pecan-pie':{target:20,recipe:'pecan-bars'}
  };

  // House planning estimates, not model-specific manufacturer ratings.
  const mixer={bowlLiters:4.5,workingLiters:3,loadLimitGrams:2200,source:'https://www.kitchenaid.co.uk/faq/minimum-and-maximum-ingredients-for-the-mixer'};
  const profiles={
    shell:{method:'mixer',density:.4,fixed:true},'chocolate-shell':{method:'mixer',density:.4,fixed:true},
    french:{method:'mixer',density:.4},tiramisu:{method:'mixer',density:.4},
    dark:{method:'mixer',density:.8},milk:{method:'mixer',density:.8},banana:{method:'mixer',density:.8},'caramel-milk':{method:'mixer',density:.8},
    coconut:{method:'mixer',density:.4},salted:{method:'pan'},pecan:{method:'pan'},spread:{method:'ready'},
    brownies:{method:'mixer',density:.85},'brownies-small':{method:'mixer',density:.85}
  };
  const roundWeigh=n=>Math.ceil((n-1e-8)*10)/10;
  function ingredientMass(i){
    if(i.unit==='g')return i.quantity;
    if(i.unit==='ml')return i.quantity; // For bowl estimates only: approximately 1 g/ml.
    const name=i.name.toLocaleLowerCase();
    if(i.unit==='stuk' && /^(?:(?:hele?|grote?)\s+)?(?:ei|eieren)$/.test(name))return i.quantity*50;
    if(i.unit==='blik' && /gecondenseerde melk/.test(name))return i.quantity*397;
    const teaspoon=/zout/.test(name)?6:/vanille/.test(name)?5:/espresso/.test(name)?2:/cacao/.test(name)?2.5:null;
    if(teaspoon!==null && ['tl','el'].includes(i.unit))return i.quantity*(i.unit==='el'?(/cacao/.test(name)?5:teaspoon*3):teaspoon);
    return null;
  }
  function phaseRecipes(recipe){
    if(['pecan-bars','pecan-bars-small'].includes(recipe.id))return [
      {name:'Bodem',profile:{method:'mixer',density:.75,flourLimit:700},ingredients:recipe.ingredients.filter((i,index)=>(i.stage || (index<4?'bodem':'vulling'))==='bodem')},
      {name:'Vulling',profile:{method:'mixer',density:.85},ingredients:recipe.ingredients.filter((i,index)=>(i.stage || (index<4?'bodem':'vulling'))==='vulling')}
    ].filter(phase=>phase.ingredients.length);
    return [{name:'Bereiding',profile:profiles[recipe.id] || {method:'mixer',density:.4},ingredients:recipe.ingredients}];
  }
  function planMixing(recipe,factor=1){
    const parts=phaseRecipes(recipe).map(phase=>{
      const p=phase.profile,limit=p.method==='mixer'?Math.floor(Math.min(mixer.loadLimitGrams,mixer.workingLiters*p.density*1000)+1e-8):null;
      const masses=phase.ingredients.map(ingredientMass),unknown=masses.some(n=>n===null);
      const mass=unknown?null:masses.reduce((sum,n)=>sum+n,0)*factor;
      const flour=phase.ingredients.reduce((sum,i)=>sum+(/bloem/.test(i.name.toLocaleLowerCase())?(ingredientMass(i) || 0):0),0)*factor;
      let runs=p.fixed?1:p.method!=='mixer'||unknown?1:Math.max(1,Math.ceil((mass-1e-8)/limit),p.flourLimit?Math.ceil((flour-1e-8)/p.flourLimit):1);
      const weigh=()=>phase.ingredients.map(i=>({...i,quantity:factor===1&&runs===1?i.quantity:roundWeigh(i.quantity*factor/runs)}));
      let ingredients=weigh(),load=unknown?null:ingredients.reduce((sum,i)=>sum+ingredientMass(i),0);
      if(p.method==='mixer'&&!p.fixed&&!unknown){
        while(load>limit+1e-7 || p.flourLimit&&ingredients.reduce((sum,i)=>sum+(/bloem/.test(i.name.toLocaleLowerCase())?ingredientMass(i):0),0)>p.flourLimit+1e-7){runs++;ingredients=weigh();load=ingredients.reduce((sum,i)=>sum+ingredientMass(i),0);}
      }
      const fits=p.method==='mixer'&&!unknown&&load<=limit+1e-7;
      return {name:phase.name,method:p.method,runs,factor:factor/runs,ingredients,loadGrams:load,estimatedLiters:p.density&&load!==null?Math.ceil(load/p.density/100)/10:null,limitGrams:limit,flourLimitGrams:p.flourLimit || null,
        status:p.method!=='mixer'?'not-applicable':unknown?'unknown':fits?'fits':'check',fixed:Boolean(p.fixed)};
    });
    const missingExtras=recipe.id==='banana' && !recipe.ingredients.some(i=>/walnoot|walnoten/i.test(i.name));
    return {bowlLiters:mixer.bowlLiters,workingLiters:mixer.workingLiters,parts,missingExtras,split:parts.some(p=>p.runs>1),unknown:missingExtras||parts.some(p=>p.status==='unknown'),check:parts.some(p=>p.status==='check')};
  }
  function calculate(book,targets,settings){
    const needs={},warnings=[],rows=[];
    function need(id,quantity,product,separate=false){const key=separate?id+'|'+product:id;const n=needs[key] ||= {id,quantity:0,products:[]};n.quantity+=quantity;if(!n.products.includes(product))n.products.push(product);}
    for(const [id,target] of Object.entries(targets)){
      if(!Number.isFinite(target)||target<=0)continue;
      const p=products[id],buffered=Math.ceil(target*(1+settings.buffer/100));
      const fullTray=Boolean(p?.shell && (settings.trayOverrides?.[id] ?? settings.fullTrays));
      const count=fullTray ? Math.ceil(buffered/35)*35 : buffered;
      rows.push({id,target,buffered,count,fullTray,upgraded:count-buffered,plateaus:p?.shell?Math.ceil(count/35):null});
      if(!p){warnings.push(id+': nog geen recept gekoppeld.');continue;}
      if(p.recipe)need(p.recipe,count,id);
      else{need(p.shell,count*2,id,true);for(const [part,share] of p.parts)need(part,count*settings.filling*share*(1+settings.loss/100),id);}
      if(p.note && /ontbreekt|onbekend|nog aanvullen|nog bepalen|controleer|schatting|geschat|verdamping|voorlopig/i.test(p.note))warnings.push(p.note);
    }
    const ingredients={},batches=[];
    for(const n of Object.values(needs)){
      const {id}=n;
      const r=book[id];if(!r || !(r.yield>0)){warnings.push((r?.name || id)+': opbrengst onbekend; ingrediëntenlijst onvolledig.');batches.push({id,...n,factor:null});continue;}
      const yieldAmount=r.kind==='shell'?70:r.yield;
      let factor=n.quantity/yieldAmount;if(r.kind!=='filling')factor=Math.ceil(factor);
      const mixing=planMixing(r,r.kind==='filling'?factor:1);
      batches.push({id,...n,factor,output:factor*yieldAmount,mixing});
      for(const part of mixing.parts)for(const i of part.ingredients){const key=i.name.toLocaleLowerCase().trim()+'|'+i.unit;const v=ingredients[key] ||= {...i,quantity:0};v.quantity+=i.quantity*part.runs*(r.kind==='filling'?1:factor);}
      if(mixing.unknown)warnings.push(r.name+': potruimte niet volledig te schatten; gewicht van een ingrediënt onbekend.');
      if(mixing.check)warnings.push(r.name+': de vaste shellbatch overschrijdt de geschatte werkruimte; controleer het aangepaste recept.');
      if(r.notes)for(const sentence of r.notes.split(/(?<=[.!?])\s+/))if(/ontbreekt|onbekend|nog aanvullen|nog bepalen|controleer|schatting|geschat|verdamping|voorlopig/i.test(sentence))warnings.push(r.name+': '+sentence);
    }
    return {rows,batches,ingredients:Object.values(ingredients).sort((a,b)=>a.name.localeCompare(b.name)),warnings:[...new Set(warnings)]};
  }
  globalThis.KMCRecipes={products,calculate,mixer,planMixing,ingredientMass};
})();
