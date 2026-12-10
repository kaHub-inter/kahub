// Shared customer navigation for narrow and installed touch layouts.
const dock = document.querySelector('[data-mobile-tabs]');
if (dock) {
  const root = new URL('../', import.meta.url);
  const tabs = [
    {id:'home',label:'หน้าแรก',href:root.href,icon:'<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>'},
    {id:'free',label:'แอปฟรี',href:root.href+'#free',icon:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>'},
    {id:'catalog',label:'ร้าน',href:root.href+'#catalog',icon:'<path d="M4 8h16l1 12H3z M9 9V6a3 3 0 0 1 6 0v3"/>'},
    {id:'line',label:'LINE',href:'https://line.me/R/ti/p/@495hrgqt',icon:'<path d="M21 11.5c0 4-4 7-9 7l-4.5 2 .6-2.8C5 16.5 3 14.2 3 11.5 3 7.5 7 5 12 5s9 2.5 9 6.5Z M8 11h8"/>'},
  ];
  for (const tab of tabs) {
    const link=document.createElement('a');link.className='mobile-tab';link.href=!dock.dataset.current&&tab.id!=='line'?(tab.id==='home'?'#':'#'+tab.id):tab.href;link.dataset.tab=tab.id;
    if(tab.id==='line'){link.target='_blank';link.rel='noopener noreferrer';link.setAttribute('aria-label','ติดต่อทาง LINE');}
    link.innerHTML='<span class="mobile-tab-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+tab.icon+'</svg></span>';
    const label=document.createElement('span');label.textContent=tab.label;link.append(label);dock.append(link);
  }
  function activeTab(){
    const active=dock.dataset.current || (location.hash==='#free'?'free':location.hash==='#catalog'?'catalog':'home');
    for(const link of dock.children){
      if(link.dataset.tab===active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
    }
  }
  activeTab();
  window.addEventListener('hashchange',activeTab);
  const appWindow=window.matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
  function setAppNavigation(){
    const inApp=appWindow.matches||navigator.standalone===true;
    dock.hidden=!inApp;
    document.body.classList.toggle('dock-ready',inApp);
  }
  appWindow.addEventListener?.('change',setAppNavigation);
  setAppNavigation();
}

