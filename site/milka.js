(() => {
  const image=document.querySelector('#milka-photo'),lid=document.querySelector('#milka-lid'),replay=document.querySelector('#milka-replay');
  function reveal(){
    KMCMilkaReveal.play(lid,image);
  }
  replay.hidden=false;replay.addEventListener('click',reveal);
  if(image.complete&&image.naturalWidth)reveal();else image.addEventListener('load',reveal,{once:true});
  const round=new URLSearchParams(location.search).get('bakronde');
  if(round)document.querySelector('#milka-preorder').href='/?bakronde='+encodeURIComponent(round)+'#voorbestellen';
  const button=document.querySelector('#milka-copy'),status=document.querySelector('#milka-copy-status'),fallback=document.querySelector('#milka-copy-fallback');
  const url=new URL('/milka',location.origin);if(round)url.searchParams.set('bakronde',round);
  button.hidden=false;let copyState='';
  button.addEventListener('click',async()=>{
    try {await navigator.clipboard.writeText(url.href);copyState='milkaCopied';fallback.hidden=true;}
    catch {copyState='milkaFallback';fallback.value=url.href;fallback.hidden=false;fallback.focus();fallback.select();}
    status.textContent=I18n.t(KMCTranslations.copy[copyState][0]);
  });
  document.addEventListener('languagechange',()=>{if(copyState)status.textContent=I18n.t(KMCTranslations.copy[copyState][0]);});
})();
