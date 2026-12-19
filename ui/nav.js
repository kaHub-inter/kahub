const dock = document.querySelector('[data-mobile-tabs]');
if (dock) {
  const mode = new URLSearchParams(location.search).get('kabiz');
  const appMode = mode === 'developing' ? 'developing' : 'published';
  const store = new URL('../', import.meta.url);
  const isStore = dock.dataset.mobileTabs === 'store';
  if (mode === 'developing' || mode === 'published') {
    store.searchParams.set('kabiz', mode);
    document.body.classList.add('mini-app-rich-menu');
  }
  const myApps = new URL('my-app/', store);
  myApps.searchParams.set('kabiz', appMode);
  for (const link of document.querySelectorAll('[data-my-app-link]')) link.href = myApps.href;

  const tabs = [
    {id:'home', label:'KAHUB', description:'เลือกดูและซื้อแอป', href:isStore ? '#' : store.href, icon:'<rect x="3" y="8" width="18" height="13" rx="2"/><path d="M8 8V6a4 4 0 0 1 8 0v2"/>'},
    {id:'mine', label:'My App', description:'แอปของฉัน', href:myApps.href, icon:'<rect x="3" y="3" width="7" height="7" rx="1.3"/><rect x="14" y="3" width="7" height="7" rx="1.3"/><rect x="3" y="14" width="7" height="7" rx="1.3"/><rect x="14" y="14" width="7" height="7" rx="1.3"/><path d="m15.7 17.3 1.3 1.3 2.4-2.4"/>'},
    {id:'contact', label:'LINE', description:'ติดต่อร้านทาง LINE', href:'https://line.me/R/ti/p/@027xedej', icon:'<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>'},
  ];
  for (const tab of tabs) {
    const link = document.createElement('a');
    link.className = 'mobile-tab';
    link.dataset.tab = tab.id;
    link.href = tab.href;
    if (tab.id === (isStore ? 'home' : 'mine')) link.setAttribute('aria-current', 'page');
    link.innerHTML = '<span class="mobile-tab-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">' + tab.icon + '</svg></span>';
    const label = document.createElement('span');
    label.className = 'mobile-tab-title';
    label.lang = 'en';
    label.textContent = tab.label;
    const description = document.createElement('span');
    description.className = 'mobile-tab-description';
    description.textContent = tab.description;
    link.append(label, description);
    dock.append(link);
  }
  dock.hidden = false;
  if (isStore) document.body.classList.add('dock-ready');
}
