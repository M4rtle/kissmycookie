(() => {
  const image=document.querySelector('#milka-photo'),lid=document.querySelector('#milka-lid'),replay=document.querySelector('#milka-replay');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  function reveal(){
    lid.getAnimations().forEach(animation=>animation.cancel());
    if(reduce.matches){lid.hidden=true;return;}
    lid.hidden=false;
    const animation=lid.animate([{transform:'translateY(0)',opacity:1,offset:0},{transform:'translateY(-8%) rotate(-2deg)',opacity:1,offset:.25},{transform:'translateY(-115%) rotate(-7deg)',opacity:0,offset:1}],{duration:1600,delay:350,easing:'cubic-bezier(.22,.61,.36,1)',fill:'both'});
    animation.finished.then(()=>{lid.hidden=true;animation.cancel();}).catch(()=>{});
  }
  replay.hidden=false;replay.addEventListener('click',reveal);
  if(image.complete&&image.naturalWidth)reveal();else image.addEventListener('load',reveal,{once:true});
  reduce.addEventListener('change',()=>{if(reduce.matches){lid.getAnimations().forEach(animation=>animation.cancel());lid.hidden=true;}});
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
