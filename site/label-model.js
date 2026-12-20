(() => {
  'use strict';
  const words={nl:{macaron:'macaron',macarons:'macarons',sweet:'sweet',sweets:'sweets',Macarons:'Macarons',Sweets:'Sweets'},en:{macaron:'macaron',macarons:'macarons',sweet:'sweet',sweets:'sweets',Macarons:'Macarons',Sweets:'Sweets'},fr:{macaron:'macaron',macarons:'macarons',sweet:'douceur',sweets:'douceurs',Macarons:'Macarons',Sweets:'Douceurs'}};
  const language=lang=>words[(lang || 'nl').split('-')[0]] || words.nl;
  const isMacaron=item=>item.product?.startsWith('macaron:');
  function counts(items){return items.reduce((result,item)=>{result[isMacaron(item)?'macarons':'sweets']+=item.quantity;return result;},{macarons:0,sweets:0});}
  function summary(items,lang){const copy=language(lang),n=counts(items);return ['macarons','sweets'].filter(key=>n[key]>0).map(key=>n[key]+' '+copy[n[key]===1?key.slice(0,-1):key]).join(' + ');}
  function expand(labels,layout){
    return labels.flatMap(label=>{
      if(label.internal || layout==='customer')return [label];
      const categories=['macarons','sweets'].map(category=>({...label,category,items:label.items.filter(item=>isMacaron(item)===(category==='macarons'))})).filter(label=>label.items.length);
      return layout==='both'?[label,...categories]:categories;
    });
  }
  window.KMCLabelModel={counts,summary,expand,categoryName:(category,lang)=>language(lang)[category==='macarons'?'Macarons':'Sweets']};
})();
