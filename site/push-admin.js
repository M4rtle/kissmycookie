(() => {
  'use strict';
  const q=id=>document.getElementById(id), t=value=>I18n.t(value);
  const enable=q('push-enable'), disable=q('push-disable'), test=q('push-test'), status=q('push-status');
  const supported=window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  let registration, subscription, running=false, synced=false;
  let statusText='Meldingen staan uit op dit toestel.';
  const api=(path,body)=>window.KMCAdminPushRequest(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined);
  function render(){
    status.textContent=t(statusText);
    enable.textContent=t('Meldingen inschakelen');test.textContent=t('Testmelding sturen');disable.textContent=t('Meldingen uitschakelen');
    enable.disabled=running || !supported || Notification.permission==='denied';
    enable.hidden=Boolean(subscription && synced);
    test.hidden=disable.hidden=!subscription;
    test.disabled=running || !synced;disable.disabled=running;
  }
  function message(text){statusText=text;render();}
  async function save(){
    await api('push',{action:'subscribe',...subscription.toJSON(),language:I18n.language});
    synced=true;
  }
  const decodeKey=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0));
  async function init(){
    if(!supported){message('Deze browser ondersteunt geen meldingen. Open de opvolgapp via Chrome op je gsm.');return;}
    running=true;render();
    try {
      registration=await navigator.serviceWorker.register('/opvolging-sw.js',{scope:'/opvolging',updateViaCache:'none'});
      subscription=await registration.pushManager.getSubscription();
      if(subscription && Notification.permission==='granted'){
        const config=await api('push');
        if(subscription.options.applicationServerKey && !sameKey(subscription.options.applicationServerKey,decodeKey(config.publicKey)))message('Schakel meldingen opnieuw in om dit toestel opnieuw te koppelen.');
        else {await save();message('Meldingen staan aan op dit toestel.');}
      }
      else if(Notification.permission==='denied')message('Meldingen zijn geblokkeerd. Sta ze toe in de site-instellingen van je browser en de meldingsinstellingen van je gsm.');
    }catch{message('Meldingen konden niet worden geladen. Vernieuw de app en probeer opnieuw.');}
    finally{running=false;render();}
  }
  enable.addEventListener('click',async()=>{
    running=true;render();
    try {
      // Ask directly inside the tap handler, before any network request.
      const permission=await Notification.requestPermission();
      if(permission!=='granted'){
        message(permission==='denied'?'Meldingen zijn geblokkeerd. Sta ze toe in de site-instellingen van je browser en de meldingsinstellingen van je gsm.':'Meldingen staan uit op dit toestel.');return;
      }
      const config=await api('push');
      registration=await navigator.serviceWorker.register('/opvolging-sw.js',{scope:'/opvolging',updateViaCache:'none'});
      await navigator.serviceWorker.ready;
      subscription=await registration.pushManager.getSubscription();
      const publicKey=decodeKey(config.publicKey);
      if(subscription?.options.applicationServerKey && !sameKey(subscription.options.applicationServerKey,publicKey)){
        await api('push',{action:'remove',endpoint:subscription.endpoint});await subscription.unsubscribe();subscription=null;
      }
      subscription ||= await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:publicKey});
      await save();message('Meldingen staan aan op dit toestel.');
    }catch{synced=false;message('Inschakelen is niet gelukt. Controleer je internetverbinding en probeer opnieuw.');}
    finally{running=false;render();}
  });
  function sameKey(a,b){const bytes=new Uint8Array(a);return bytes.length===b.length && bytes.every((v,i)=>v===b[i]);}
  disable.addEventListener('click',async()=>{
    running=true;render();
    try{
      await api('push',{action:'remove',endpoint:subscription.endpoint});
      await subscription.unsubscribe();subscription=null;synced=false;message('Meldingen staan uit op dit toestel.');
    }catch{message('Uitschakelen is niet gelukt. Probeer opnieuw.');}
    finally{running=false;render();}
  });
  test.addEventListener('click',async()=>{
    running=true;render();
    try{await api('push/test',{endpoint:subscription.endpoint});message('Testmelding verstuurd. Controleer de meldingen op je gsm.');}
    catch{message('De testmelding kon niet worden verstuurd. Schakel meldingen uit en opnieuw in en probeer opnieuw.');}
    finally{running=false;render();}
  });
  document.addEventListener('languagechange',()=>{
    render();if(subscription && synced && !running)save().catch(()=>{});
  });
  render();init();
})();
