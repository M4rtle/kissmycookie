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
      batches.push({id,...n,factor,output:factor*yieldAmount});
      for(const i of r.ingredients){const key=i.name.toLocaleLowerCase().trim()+'|'+i.unit;const v=ingredients[key] ||= {...i,quantity:0};const perPreparation=r.kind==='filling'?Math.ceil((i.quantity*factor-1e-8)*10)/10:i.quantity;v.quantity+=perPreparation*(r.kind==='filling'?1:factor);}
      if(r.notes)for(const sentence of r.notes.split(/(?<=[.!?])\s+/))if(/ontbreekt|onbekend|nog aanvullen|nog bepalen|controleer|schatting|geschat|verdamping|voorlopig/i.test(sentence))warnings.push(r.name+': '+sentence);
    }
    return {rows,batches,ingredients:Object.values(ingredients).sort((a,b)=>a.name.localeCompare(b.name)),warnings:[...new Set(warnings)]};
  }
  globalThis.KMCRecipes={products,calculate};
})();
