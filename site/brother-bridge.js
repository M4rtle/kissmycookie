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
      const finish=()=>{clearTimeout(timer);document.removeEventListener(method,receive);pending=false;};
      const receive=event=>{
        const result=event.detail;
        finish();
        if(!result || result.connect===false)reject(error('connection'));
        else if(result.ret===false)reject(error('operation'));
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
  async function fill(settings,fields){
    await request('IDocument::Open',{filePath:settings.template}).catch(cause=>{if(cause.code==='operation')cause.code='template';throw cause;});
    try{
      await request('IDocument::SetPrinter',{name:settings.printer,fit:false}).catch(cause=>{if(cause.code==='operation')cause.code='printer';throw cause;});
      for(const [name,text] of Object.entries(fields)){
        const result=await request('IDocument::GetTextIndex',{name}).catch(cause=>{if(cause.code==='operation')cause.code='template';throw cause;});
        if(!Number.isInteger(result.index) || result.index<0)throw error('template');
        await request('IDocument::SetText',{index:result.index,text});
      }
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
  window.KMCBrother={available,check,print};
})();
