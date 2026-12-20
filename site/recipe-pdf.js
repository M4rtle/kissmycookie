(() => {
  'use strict';
  const roundUp=n=>Math.ceil((n-1e-8)*10)/10;
  const format=n=>new Intl.NumberFormat('nl-BE',{maximumFractionDigits:3}).format(n);
  function recipeCard(recipe,batch,base=false){
    const separate=recipe.kind==='shell'||recipe.kind==='sweet',factor=separate||batch.factor===null?1:batch.factor;
    const mixing=batch.mixing || KMCRecipes.planMixing(recipe,factor),single=mixing.parts.length===1?mixing.parts[0]:null;
    return {id:batch.id,name:recipe.name,kind:recipe.kind,products:batch.products || [],base,
      repeat:separate?batch.factor:single?.runs || 1,unknown:batch.factor===null || base&&recipe.yield===0,
      required:roundUp(batch.quantity || 0),output:recipe.kind==='shell'?70:separate?recipe.yield:roundUp((batch.output || 0)/(single?.runs || 1)),
      totalOutput:batch.output,mixing,sections:mixing.parts,ingredients:mixing.parts.flatMap(p=>p.ingredients),notes:recipe.notes || ''};
  }
  function cards(book,result){return result.batches.map(batch=>recipeCard(book[batch.id],batch));}
  function baseCard(recipe){return recipeCard(recipe,{id:recipe.id,factor:1,quantity:recipe.kind==='shell'?70:recipe.yield,output:recipe.kind==='shell'?70:recipe.yield},true);}
  let assetsPromise;
  async function assets(){
    return assetsPromise ||= Promise.all(['/assets/dm-sans-400-normal.ttf','/assets/dm-serif-display-400-normal.ttf','/assets/logo-2026-transparent.png'].map(async url=>{
      const response=await fetch(url,{cache:'force-cache'});if(!response.ok)throw new Error('De PDF-opmaak kon niet worden geladen. Probeer opnieuw.');
      const bytes=new Uint8Array(await response.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=16384)binary+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(binary);
    })).catch(error=>{assetsPromise=undefined;throw error;});
  }
  function consolidate(cards){
    const result=[];
    for(const card of cards){
      if(card.kind!=='shell'){result.push(card);continue;}
      let group=result.find(c=>c.kind==='shell'&&c.id===card.id&&JSON.stringify(c.ingredients)===JSON.stringify(card.ingredients));
      if(!group){group={...card,repeat:0,products:[],allocations:[]};result.push(group);}
      group.repeat+=card.repeat;group.products.push(...card.products);for(const product of card.products)group.allocations.push({product,repeat:card.repeat});
    }
    return result.sort((a,b)=>({shell:0,filling:1,sweet:2}[a.kind]-{shell:0,filling:1,sweet:2}[b.kind]));
  }
  function build(payload,resources){
    const {jsPDF,bodyFont,titleFont,logo}=resources;
    const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
    pdf.addFileToVFS('KMC-DM.ttf',bodyFont);pdf.addFont('KMC-DM.ttf','KMC','normal');
    pdf.addFileToVFS('KMC-Serif.ttf',titleFont);pdf.addFont('KMC-Serif.ttf','KMCSerif','normal');
    pdf.setProperties({title:payload.title || 'Kiss My Cookie - Recepten',author:'Kiss My Cookie',creator:'Kiss My Cookie Atelierbeheer'});
    const colors={ink:'#452b23',blue:'#2556d8',muted:'#77685f',line:'#e7dccd',tint:'#f6eee2'};
    let y=0,pages=0,section='Bakfiches';
    function text(value,x,top,size=9,color=colors.ink,font='KMC',options={}){pdf.setFont(font,'normal');pdf.setFontSize(size);pdf.setTextColor(color);pdf.text(Array.isArray(value)?value:String(value),x,top,options);}
    function lines(value,width=170,size=9,font='KMC'){pdf.setFont(font,'normal');pdf.setFontSize(size);return pdf.splitTextToSize(String(value),width);}
    function page(label=section){
      if(pages++)pdf.addPage();pdf.setFillColor(colors.blue);pdf.rect(20,12,170,0.7,'F');
      text('KISS MY COOKIE',20,21,10);text(label.toLocaleUpperCase('nl-BE'),20,27,7,colors.muted);
      if(logo)pdf.addImage('data:image/png;base64,'+logo,'PNG',170,14,20,20,undefined,'FAST');
      y=39;
    }
    function ensure(height){if(y+height>274)page();}
    function paragraph(value,{size=9,color=colors.muted,gap=3,width=170}={}){
      if(!value)return;const wrapped=lines(value,width,size),lh=size*0.3528*1.35;
      if(wrapped.length<=12)ensure(wrapped.length*lh+gap);
      for(const row of wrapped){ensure(lh+1);text(row,20,y,size,color);y+=lh;}y+=gap;
    }
    function title(value,size=19){const wrapped=lines(value,170,size,'KMCSerif');for(const row of wrapped){ensure(size*0.42);text(row,20,y,size,colors.ink,'KMCSerif');y+=size*0.42;}y+=2;}
    function rule(){pdf.setDrawColor(colors.line);pdf.line(20,y,190,y);y+=3;}
    function description(card){
      if(card.mixing?.missingExtras)return 'Voorlopig: walnotengewicht ontbreekt. Hoeveelheden en potcheck zijn nog niet volledig.';
      if(card.kind==='shell')return 'Per mixerbeurt: 70 shells (35 macarons). Elke mixerbeurt en spuitzak apart.';
      if(card.kind==='sweet'&&card.mixing?.split)return 'Per bakvorm: herhaal de vermelde mixerbeurten en voeg gelijke onderdelen samen. Maak '+card.repeat+' bakvorm(en).';
      if(card.kind==='sweet')return 'Per bakvorm van '+card.output+' porties. Maak '+card.repeat+' '+(card.repeat===1?'bakvorm':'bakvormen')+'. Hoeveelheden per vermelde mixerbeurt.';
      if(card.unknown&&!card.base)return 'Basisrecept nog niet omgerekend. '+format(card.required)+' g nodig; vul eerst de gewogen opbrengst in.';
      const part=card.mixing?.parts[0];
      if(part?.method==='ready')return 'Alleen afwegen: circa '+format(card.output)+' g. Geen mixer nodig.';
      if(part?.method==='pan')return (card.base?'Basisrecept. ':'Panbereiding: circa '+format(card.output)+' g. ')+'Mixerpot niet van toepassing; panruimte apart beoordelen.';
      if(part?.runs>1)return 'Maak '+part.runs+' gelijke mixerbeurten'+(card.base?' voor dit basisrecept':', inclusief spuitverlies')+'. Onderstaande hoeveelheden zijn per beurt.';
      return card.base?'Basisrecept voor één mixerbeurt.':'Eén mixerbeurt: circa '+format(card.output)+' g, inclusief spuitverlies. Alles is al omgerekend.';
    }
    function capacity(part){
      if(part.method!=='mixer')return '';
      if(part.status==='unknown')return 'Potcheck onvolledig: ingrediëntgewicht onbekend.';
      if(part.status==='check')return 'Vaste shellbatch te groot voor de geschatte werkruimte; recept controleren.';
      return '4,5 L pot · ca. '+format(Math.ceil(part.loadGrams))+' g / '+format(part.estimatedLiters)+' L per beurt · werklimiet '+format(Math.floor(part.limitGrams))+' g (schatting)';
    }
    function cardRows(card){
      return card.sections?card.sections.flatMap(part=>[
        ...(card.sections.length>1?[{section:part.name+' · '+part.runs+' mixerbeurt(en) per bakvorm'+(part.estimatedLiters!==null?' · ca. '+format(Math.ceil(part.loadGrams))+' g / '+format(part.estimatedLiters)+' L':' · potcheck onvolledig')}]:card.mixing?.missingExtras?[{capacity:'Potruimte nog niet te bevestigen: walnotengewicht ontbreekt.'}]:capacity(part)?[{capacity:capacity(part)}]:[]),
        ...part.ingredients.map(i=>({...i,wrapped:lines(i.name,135,9)}))
      ]):card.ingredients.map(i=>({...i,wrapped:lines(i.name,135,9)}));
    }
    function rowHeight(row){return row.section?6:row.capacity?lines(row.capacity,170,7).length*3.4+2:Math.max(5,row.wrapped.length*4+1);}
    function allocation(card){
      if(card.kind==='shell'&&card.allocations?.length)return card.allocations.map(a=>(payload.names[a.product] || a.product)+': '+a.repeat+' aparte '+(a.repeat===1?'batch':'batches')).join(' · ');
      const names=card.products.map(id=>payload.names[id] || id).join(' · ');
      return card.kind==='shell'?(names?names+' · ':'')+card.repeat+' aparte '+(card.repeat===1?'batch':'batches')+' van 70 shells':names;
    }
    const allCards=payload.overview?consolidate(payload.cards || []):payload.cards || [];
    if(payload.overview){
      page();title('Bakfiches');paragraph(payload.roundName,{size:10,color:colors.ink});
      paragraph(payload.settings.buffer+'% extra stuks · '+payload.settings.filling+' g vulling per macaron · '+payload.settings.loss+'% spuitverlies'+(payload.result.rows.some(row=>row.fullTray)?' · plateaus per smaak afgerond':''),{size:8,color:colors.blue,gap:2});
      paragraph(payload.result.rows.map(row=>(payload.names[row.id] || row.id)+': '+row.count).join(' · '),{size:8,gap:5});
    }
    function estimatedHeight(card){
      const name=lines(card.name,170,16,'KMCSerif').length,alloc=allocation(card)?lines(allocation(card),170,8).length*3.8+2:0;
      const desc=lines(description(card),162,8.5).length,notes=card.notes?lines(card.notes,170,8).length:0;
      return 3+name*6.72+2+Math.max(0,alloc-1)+desc*4+6+cardRows(card).reduce((sum,row)=>sum+rowHeight(row),0)+(notes?notes*3.8+3:0)+5;
    }
    const pending=[...allCards];
    while(pending.length){
      let index=0;
      if(pages&&y+estimatedHeight(pending[0])>274){const fit=pending.findIndex(card=>card.kind===pending[0].kind&&y+estimatedHeight(card)<=274);if(fit>=0)index=fit;}
      const [card]=pending.splice(index,1);
      const nameLines=lines(card.name,170,16,'KMCSerif'),allocationLines=lines(allocation(card),170,8),descriptionLines=lines(description(card),162,8.5);
      const notes=card.notes || '';
      const noteLines=notes?lines(notes,170,8):[];
      const rows=cardRows(card);
      const height=3+nameLines.length*6.72+2+(allocation(card)?allocationLines.length*3.8+1:0)+descriptionLines.length*4+6+rows.reduce((sum,row)=>sum+rowHeight(row),0)+(noteLines.length?noteLines.length*3.8+3:0)+5;
      if(!pages)page();ensure(Math.min(height,235));rule();
      title(card.name,16);
      if(allocation(card))paragraph(allocation(card),{size:8,color:colors.blue,gap:1});
      const boxHeight=descriptionLines.length*4+4;ensure(boxHeight+3);pdf.setFillColor(colors.tint);pdf.roundedRect(20,y-2,170,boxHeight,1,1,'F');
      text(descriptionLines,24,y+2,8.5,colors.ink,'KMC',{lineHeightFactor:1.35});y+=boxHeight+2;
      for(const ingredient of rows){
        if(ingredient.section){ensure(12);text(ingredient.section,20,y+2,8,colors.blue);y+=6;continue;}
        if(ingredient.capacity){paragraph(ingredient.capacity,{size:7,gap:2});continue;}
        const rh=Math.max(5,ingredient.wrapped.length*4+1);ensure(rh+1);text(ingredient.wrapped,20,y+2,9);text(format(ingredient.quantity)+' '+ingredient.unit,190,y+2,9,colors.ink,'KMC',{align:'right'});y+=rh;
      }
      if(notes){y+=2;paragraph(notes,{size:8,gap:1});}y+=4;
    }
    if(payload.shopping){
      section='Boodschappenlijst';page();title('Boodschappenlijst');paragraph(payload.roundName,{size:10,color:colors.ink});
      paragraph('Inclusief productiebuffer, alle losse shellbatches en spuitverlies. Gelijke ingrediënten zijn opgeteld; verschillende eenheden blijven apart.',{size:8,gap:5});
      const items=payload.result.ingredients.map(i=>({...i,quantity:roundUp(i.quantity)})),split=Math.ceil(items.length/2),top=y;let bottom=y;
      for(let col=0;col<2;col++){
        let cy=top;const left=col?108:20,right=col?190:102;
        for(const ingredient of items.slice(col*split,(col+1)*split)){
          const wrapped=lines(ingredient.name,57,8.5),rh=Math.max(6,wrapped.length*3.8+2);
          if(cy+rh>270){y=cy;page();cy=y;}
          text(wrapped,left,cy+2,8.5);text(format(ingredient.quantity)+' '+ingredient.unit,right,cy+2,8.5,colors.ink,'KMC',{align:'right'});
          cy+=rh;pdf.setDrawColor(colors.line);pdf.line(left,cy-1,right,cy-1);
        }
        bottom=Math.max(bottom,cy);
      }
      y=bottom+9;
      if(payload.result.warnings.length){ensure(18);text('NOG NA TE KIJKEN',20,y,7,colors.blue);y+=6;for(const warning of payload.result.warnings)paragraph(warning,{size:8,gap:2});}
    }
    if(!pages){page();title('Nog geen bereidingen.');}
    for(let index=1;index<=pdf.getNumberOfPages();index++){
      pdf.setPage(index);pdf.setDrawColor(colors.line);pdf.line(20,282,190,282);text('KISS MY COOKIE  /  MET ZORG GEMAAKT',20,287,7,colors.muted);text(index+' / '+pdf.getNumberOfPages(),190,287,7,colors.muted,'KMC',{align:'right'});
    }
    return pdf;
  }
  let library;
  const loadLibrary=()=>library ||= new Promise((resolve,reject)=>{
    if(globalThis.jspdf){resolve();return;}
    const script=document.createElement('script');script.src='/vendor/jspdf-4.2.1.umd.min.js';script.onload=()=>resolve();
    script.onerror=()=>{library=null;script.remove();reject(new Error('PDF maken is niet gelukt. Probeer opnieuw.'));};document.head.append(script);
  });
  async function download(payload,filename){
    await loadLibrary();
    const [bodyFont,titleFont,logo]=await assets();
    const pdf=build(payload,{jsPDF:globalThis.jspdf.jsPDF,bodyFont,titleFont,logo});await pdf.save(filename,{returnPromise:true});
  }
  globalThis.KMCRecipePDF={cards,baseCard,consolidate,build,download};
})();
