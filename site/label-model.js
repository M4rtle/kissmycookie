(() => {
  'use strict';
  const words={nl:{macaron:'macaron',macarons:'macarons',sweet:'sweet',sweets:'sweets',Macarons:'Macarons',Sweets:'Sweets'},en:{macaron:'macaron',macarons:'macarons',sweet:'sweet',sweets:'sweets',Macarons:'Macarons',Sweets:'Sweets'},fr:{macaron:'macaron',macarons:'macarons',sweet:'douceur',sweets:'douceurs',Macarons:'Macarons',Sweets:'Douceurs'}};
  const language=lang=>words[(lang || 'nl').split('-')[0]] || words.nl;
  const isMacaron=item=>item.product?.startsWith('macaron:');
  function counts(items){return items.reduce((result,item)=>{result[isMacaron(item)?'macarons':'sweets']+=item.quantity;return result;},{macarons:0,sweets:0});}
  function summary(items,lang){const copy=language(lang),n=counts(items);return ['macarons','sweets'].filter(key=>n[key]>0).map(key=>n[key]+' '+copy[n[key]===1?key.slice(0,-1):key]).join(' + ');}
  function showBox(label){
    if(!label.boxLabel)return false;
    const position=label.customerOrderLabel?.match(/\d+/g);
    return !position || position.length!==2 || Number(position[0])!==label.order.box?.index || Number(position[1])!==label.order.box?.count;
  }
  function groups(items,lang){return ['macarons','sweets'].map(category=>({category,title:language(lang)[category==='macarons'?'Macarons':'Sweets'],items:items.filter(item=>isMacaron(item)===(category==='macarons')).map(item=>({...item,name:String(item.name || item.product).replace(/\s+\((?:Macaron|Cookies & sweets|Biscuits et douceurs)\)\s*$/i,'')}))})).filter(group=>group.items.length);}
  function partLabel(label,lang){
    if(!label.part || label.part.count<2)return '';
    const {index,count}=label.part;
    return {en:'Part '+index+' of '+count,fr:'Partie '+index+' sur '+count}[(lang || 'nl').split('-')[0]] || 'Deel '+index+' van '+count;
  }
  function expand(labels,layout){
    return labels.flatMap(label=>{
      if(label.internal || layout==='customer')return [label];
      // Keep the whole order's items so each part still shows the order total.
      const macarons=label.items.filter(isMacaron),sweets=label.items.filter(item=>!isMacaron(item));
      // Every macaron box lists all flavours: the bakery decides what goes where.
      const contents=[...Array(Math.max(1,label.macaronBoxes || 1)).fill(macarons),sweets].filter(items=>items.length);
      const parts=contents.map((items,index)=>({...label,items,orderItems:label.items,category:isMacaron(items[0])?'macarons':'sweets',part:{index:index+1,count:contents.length}}));
      return layout==='both'?[label,...parts]:parts;
    });
  }
  // Drawn as text so the line prints with any installed template. Em dashes join
  // into one solid line in Arial and exist in every Windows code page we use.
  const rule='\u2014';
  function bodyLayout(text,measure){
    const width=54*96/25.4,limit=width*.92,lines=[];
    for(const paragraph of String(text).replace(/\r\n?/g,'\n').split('\n')){
      if(paragraph===rule){let line=rule;while(measure(line+rule)<=limit)line+=rule;lines.push(line);continue;}
      const indent=paragraph.match(/^\s*/)[0];let line=indent;
      for(const word of paragraph.split(/\s+/).filter(Boolean)){
        if(line.length>indent.length && measure(line+' '+word)<=limit){line+=' '+word;continue;}
        if(line.length>indent.length){lines.push(line);line=indent;}
        for(const letter of word){if(line.length>indent.length && measure(line+letter)>limit){lines.push(line);line=indent;}line+=letter;}
      }
      lines.push(line);
    }
    return {text:lines.join('\r\n'),lines:lines.length,heightRatio:((lines.length+.5)*(10*96/72)*1.3)/width,
      // Arial's own line pitch: where the text really ends, without the frame's slack.
      textRatio:(lines.length*(10*96/72)*1.17)/width};
  }
  window.KMCLabelModel={counts,summary,showBox,groups,partLabel,expand,bodyLayout,rule,categoryName:(category,lang)=>language(lang)[category==='macarons'?'Macarons':'Sweets']};
})();
