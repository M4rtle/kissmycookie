(() => {
  const products={
    'macaron:creme-brulee':{target:70,shell:'shell',parts:[['french',0.7],['salted',0.3]],note:'Gekaramelliseerde suiker voor de afwerking apart voorzien.'},
    'macaron:pecan-pie':{target:70,shell:'shell',parts:[['milk',0.7],['pecan',0.3]],note:'Pecannoten toevoegen aan de kern; hoeveelheid nog bepalen.'},
    'macaron:tiramisu':{target:35,shell:'shell',parts:[['tiramisu',1]],note:'Lange vingers en koffie voor de kern apart voorzien; hoeveelheid onbekend.'},
    'macaron:chunky-monkey':{target:70,shell:'shell',parts:[['banana',0.7],['milk',0.3]],note:'Foto gebruikt melkchocolade als kern; website noemt fondant. Planning volgt de receptfoto. Walnoten nog aanvullen.'},
    'macaron:brownie':{target:70,shell:'chocolate-shell',parts:[['dark',1]]},
    'macaron:bounty':{target:70,shell:'shell',parts:[['milk',0.7],['coconut',0.3]]},
    'macaron:surprise':{target:35,shell:'shell',parts:[['caramel-milk',0.7],['spread',0.3]],note:'Milka = Surprise, bevestigd door de beheerder.'},
    'sweet:brownies':{target:40,recipe:'brownies'},'sweet:pecan-pie':{target:20,recipe:'pecan-bars'}
  };

  function calculate(book,targets,settings){
    const needs={},warnings=[],rows=[];
    function need(id,quantity,product){const n=needs[id] ||= {quantity:0,products:[]};n.quantity+=quantity;if(!n.products.includes(product))n.products.push(product);}
    for(const [id,target] of Object.entries(targets)){
      if(!Number.isFinite(target)||target<=0)continue;
      const p=products[id],count=Math.ceil(target*(1+settings.buffer/100));rows.push({id,target,count});
      if(!p){warnings.push(id+': nog geen recept gekoppeld.');continue;}
      if(p.recipe)need(p.recipe,count,id);
      else{need(p.shell,count*2,id);for(const [part,share] of p.parts)need(part,count*settings.filling*share*(1+settings.loss/100),id);}
      if(p.note)warnings.push(p.note);
    }
    const ingredients={},batches=[];
    for(const [id,n] of Object.entries(needs)){
      const r=book[id];if(!r || !(r.yield>0)){warnings.push((r?.name || id)+': opbrengst onbekend; ingrediëntenlijst onvolledig.');batches.push({id,...n,factor:null});continue;}
      let factor=n.quantity/r.yield;if(r.kind!=='filling')factor=Math.ceil(factor);
      batches.push({id,...n,factor,output:factor*r.yield});
      for(const i of r.ingredients){const key=i.name.toLocaleLowerCase().trim()+'|'+i.unit;const v=ingredients[key] ||= {...i,quantity:0};v.quantity+=i.quantity*factor;}
      if(r.notes)warnings.push(r.name+': '+r.notes);
    }
    return {rows,batches,ingredients:Object.values(ingredients).sort((a,b)=>a.name.localeCompare(b.name)),warnings:[...new Set(warnings)]};
  }
  globalThis.KMCRecipes={products,calculate};
})();
