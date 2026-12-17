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
    {id:'contact', label:'LINE', description:'แชทกับร้าน', href:'https://line.me/R/ti/p/@027xedej', icon:'<path d="M21 10.7c0-4-4-7.2-9-7.2s-9 3.2-9 7.2c0 3.6 3.2 6.6 7.5 7.1.3.1.7.2.8.5.1.2 0 .6 0 .9l-.1.7c0 .2-.2.9.8.5s5.2-3.1 7.1-5.3c1.3-1.4 1.9-2.9 1.9-4.4Z"/><text x="12" y="12.2" text-anchor="middle" fill="currentColor" stroke="none" font-size="6.1" font-weight="800" font-family="system-ui, -apple-system, sans-serif">LINE</text>'},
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
