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
  function bodyLayout(text,measure){
    const width=54*96/25.4,limit=width*.92,lines=[];
    for(const paragraph of String(text).replace(/\r\n?/g,'\n').split('\n')){
      let line='';
      for(const word of paragraph.split(/\s+/).filter(Boolean)){
        if(line && measure(line+' '+word)<=limit){line+=' '+word;continue;}
        if(line){lines.push(line);line='';}
        for(const letter of word){if(line && measure(line+letter)>limit){lines.push(line);line='';}line+=letter;}
      }
      lines.push(line);
    }
    return {text:lines.join('\r\n'),lines:lines.length,heightRatio:((lines.length+.5)*(10*96/72)*1.3)/width};
  }
  window.KMCLabelModel={counts,summary,expand,bodyLayout,categoryName:(category,lang)=>language(lang)[category==='macarons'?'Macarons':'Sweets']};
})();
