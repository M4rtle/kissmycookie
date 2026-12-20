// Existing WhatsApp links keep their baking round and open the compact view.
(() => {
  if (!new URLSearchParams(location.search).get('bakronde')) return;
  document.documentElement.classList.add('shared-selection');
  document.addEventListener('DOMContentLoaded',()=>{
    document.querySelector('.brand-lockup').href='/';
    const footer=document.createElement('footer');footer.className='shared-selection-footer';
    const link=document.createElement('a');link.href='/';link.className='text-link';
    const privacy=document.createElement('a');privacy.href='/privacy.html';privacy.textContent='Privacy';
    footer.append(link,privacy);document.querySelector('main').after(footer);
    const render=()=>{link.textContent=I18n.t('Bekijk de volledige Kiss My Cookie-website');privacy.textContent=I18n.t('Privacy');};
    document.addEventListener('languagechange',render);render();
  });
})();
