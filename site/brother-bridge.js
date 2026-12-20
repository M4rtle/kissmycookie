// Original adapter for the document-event interface used by Brother b-PAC 3.4.
// Protocol reference: Brother's bpac.js sample; no vendor implementation bundled.
(() => {
  'use strict';
  let pending=false,uncertain=false;
  const error=code=>Object.assign(new Error(code),{code});
  function request(method,parameters={}){
    if(uncertain)return Promise.reject(error('reload'));
    if(pending)return Promise.reject(error('busy'));
    pending=true;
    return new Promise((resolve,reject)=>{
      let closeReply,closeTimer;
      const finish=()=>{clearTimeout(timer);clearTimeout(closeTimer);document.removeEventListener(method,receive);pending=false;};
      const receive=event=>{
        const result=event.detail;
        // Brother 3.4.3.2 disconnects its native host after Close and sends a
        // second Close event. Wait for that event before opening the next label,
        // otherwise its disconnect can be attributed to the next Open request.
        if(method==='IDocument::Close' && closeReply && result?.connect===false){finish();resolve(closeReply);return;}
        if(method==='IDocument::Close' && result?.connect===true && result.ret!==false){
          closeReply=result;closeTimer=setTimeout(()=>{finish();resolve(result);},1000);return;
        }
        finish();
        if(!result || result.connect===false)reject(Object.assign(error('connection'),{method}));
        else if(result.ret===false)reject(Object.assign(error('operation'),{method}));
        else resolve(result);
      };
      const timer=setTimeout(()=>{finish();uncertain=true;reject(error('timeout'));},15000);
      document.addEventListener(method,receive);
      document.dispatchEvent(new CustomEvent('bpac_send',{detail:{method,...parameters}}));
    });
  }
  function available(){return document.body.classList.contains('bpac-extension-installed');}
  function validate(settings){
    if(!available())throw error('extension');
    if(!/^[A-Za-z]:\\[^\r\n]+\.lbx$/i.test(settings.template))throw error('template');
    if(!settings.printer.trim())throw error('printer');
  }
  async function getObject(name){
    const result=await request('IDocument::GetObject',{name}).catch(cause=>{if(cause.code==='operation'){cause.code='templateField';cause.field=name;}throw cause;});
    const p=Number(result.p);
    if(result.p===undefined || result.p===null || !Number.isInteger(p) || p<0)throw Object.assign(error('templateField'),{field:name});
    return p;
  }
  async function number(method,p,key){
    const value=Number((await request(method,{p}))[key]);
    if(!Number.isFinite(value))throw error('templateLayout');
    return value;
  }
  // The template has the name on top. Put the items there and move the name,
  // totals and logo below them, keeping their distances. Units stay native.
  async function putItemsFirst(handles,textHeight,gap){
    const logo=await getObject('logo'),top=await number('IObject::GetY',handles.customer,'Y');
    const moves=[[handles.body,top]];
    for(const p of [handles.customer,handles.quantity,logo])moves.push([p,Math.ceil(await number('IObject::GetY',p,'Y')+textHeight+gap)]);
    for(const [p,Y] of moves){
      document.dispatchEvent(new CustomEvent('bpac_send',{detail:{method:'IObject::SetY',p,Y}}));
      if(Math.abs(await number('IObject::GetY',p,'Y')-Y)>2)throw error('templateLayout');
    }
  }
  async function fill(settings,{itemsFirst=false,...fields}){
    const handles={};let textHeight=0,gap=0;
    await request('IDocument::Open',{filePath:settings.template}).catch(cause=>{if(cause.code==='operation')cause.code='templateOpen';throw cause;});
    try{
      await request('IDocument::SetPrinter',{name:settings.printer,fit:false}).catch(cause=>{if(cause.code==='operation')cause.code='printer';throw cause;});
      for(const [name,text] of Object.entries(fields)){
        const p=handles[name]=await getObject(name);
        let value=text;
        const lines=text.split('\r\n').length;
        if(name==='quantity' && lines>1){
          const height=Math.ceil(await number('IObject::GetHeight',p,'height')*lines);
          document.dispatchEvent(new CustomEvent('bpac_send',{detail:{method:'IObject::SetHeight',p,height}}));
          if(await number('IObject::GetHeight',p,'height')<height-2)throw error('templateLayout');
        }
        if(name==='body'){
          const font=await request('IObject::GetFontMaxPoint',{p}),point=Number(font.point);
          if(!Number.isFinite(point) || point<=0)throw error('templateFont');
          const canvas=document.createElement('canvas'),context=canvas.getContext('2d');context.font='10pt Arial';
          const layout=window.KMCLabelModel.bodyLayout(text,line=>context.measureText(line).width);
          const size=await request('IObject::GetWidth',{p}),width=Number(size.width);
          if(!Number.isFinite(width) || width<=0)throw error('templateLayout');
          // Width and height use the same native units, so scale by their ratio
          // rather than assuming pixels, points or tenths of a millimetre.
          textHeight=width*layout.textRatio;gap=width*.015;
          const height=Math.ceil(width*layout.heightRatio);
          document.dispatchEvent(new CustomEvent('bpac_send',{detail:{method:'IObject::SetHeight',p,height}}));
          const resized=await request('IObject::GetHeight',{p});
          if(!Number.isFinite(Number(resized.height)) || Number(resized.height)<height-2)throw error('templateLayout');
          // Keep the template's native font value. The SDK's numeric font unit
          // must not be assumed to be the same as a CSS point value.
          await request('IObject::SetFontMaxPoint',{p,point});
          value=layout.text;
          document.dispatchEvent(new CustomEvent('bpac_send',{detail:{method:'IObject::SetText',p,text:value}}));
          const fitted=await request('IObject::GetFontMaxPoint',{p});
          if(!Number.isFinite(Number(fitted.point)) || Number(fitted.point)<point*.95)throw error('templateFont');
        }
        // The SDK exposes Text as a fire-and-forget setter. Reading the same
        // object's Text immediately afterwards confirms native processing.
        if(name!=='body')document.dispatchEvent(new CustomEvent('bpac_send',{detail:{method:'IObject::SetText',p,text:value}}));
        const saved=await request('IObject::GetText',{p});
        const normalized=value=>String(value ?? '').replace(/\r\n?/g,'\n');
        if(normalized(saved.text)!==normalized(value))throw Object.assign(error('templateWrite'),{field:name});
      }
      if(itemsFirst)await putItemsFirst(handles,textHeight,gap);
      return await request('IDocument::GetLength');
    }catch(cause){if(!uncertain)await request('IDocument::Close').catch(()=>{});throw cause;}
  }
  async function exclusive(action){
    if(!navigator.locks)throw error('browser');
    return navigator.locks.request('kmc-brother-print',{ifAvailable:true},lock=>{if(!lock)throw error('busy');return action();});
  }
  async function check(settings){
    validate(settings);
    return exclusive(async()=>{const result=await fill(settings,{customer:'Kiss My Cookie',quantity:'1 macaron',body:'1 × Proeflabel'});await request('IDocument::Close');return result;});
  }
  async function preview(settings,fields){
    validate(settings);
    return exclusive(async()=>{
      await fill(settings,fields);
      try{
        const result=await request('IDocument::GetImageData',{type:4,width:620,height:0});
        if(typeof result.image!=='string' || !/^data:image\/png;base64,[A-Za-z0-9+/=\r\n]+$/.test(result.image) || result.image.length>8000000)throw error('preview');
        return result.image;
      }finally{if(!uncertain)await request('IDocument::Close').catch(()=>{});}
    });
  }
  async function print(settings,labels,onProgress=()=>{}){
    validate(settings);
    return exclusive(async()=>{
      let completed=0,started=false,opened=false,attempted=false;
      try{
        // Validate every label before submitting any physical output.
        for(const label of labels){await fill(settings,label);await request('IDocument::Close');}
        for(const label of labels){
          // Reopen for every label: Brother documents that Long Text can otherwise
          // retain the longest preceding length when printing a batch.
          await fill(settings,label);opened=true;
          await request('IDocument::StartPrint',{docName:'Kiss My Cookie',option:1});started=true;
          attempted=true;
          await request('IDocument::PrintOut',{copyCount:1,option:1});
          await request('IDocument::EndPrint');started=false;
          await request('IDocument::Close');opened=false;
          completed++;onProgress(completed,labels.length);
        }
        return completed;
      }catch(cause){
        cause.completed=completed;
        cause.mayHavePrinted=attempted;
        if(!uncertain){
          if(started)await request('IDocument::EndPrint').catch(()=>{});
          if(opened)await request('IDocument::Close').catch(()=>{});
        }
        throw cause;
      }
    });
  }
  window.KMCBrother={available,check,preview,print};
})();
