const sandboxCatalog=location.hostname!=='app.kahub.biz'&&location.hostname!=='kahub.biz';
const products = [
  {
    id:'taxtidy',name:'TaxTidy · สมุดบันทึกภาษี',category:'เงินและเอกสาร',
    artwork:'./artwork/taxtidy.svg',href:'./apps/taxtidy/preview.html',
    summary:'จดรายรับรายจ่ายและเก็บใบเสร็จให้เป็นที่เดียว สำหรับคนขายของและฟรีแลนซ์',
    price:399, comingSoon:true,
  },
  {
    id:'work-english',name:'ฝึกภาษาอังกฤษ 30 วัน',category:'ภาษาและงาน',
    artwork:'./artwork/english.webp',href:'./apps/english/preview.html',
    price:29,
    summary:'ฝึกสถานการณ์ที่เจอจริงในงาน เช่น คุยกับลูกค้า นัดหมาย และตอบข้อความ',
  },
  {
    id:'live-script',name:'ไลฟ์คล่อง 7 วัน',category:'ขายออนไลน์',
    artwork:'./artwork/live.webp',href:'./apps/live/preview.html',
    price:29,
    summary:'เตรียมสคริปต์เปิดไลฟ์ ตอบคอมเมนต์ และปิดการขายด้วยคำพูดของร้านคุณ',
  },
].filter(item=>!sandboxCatalog||item.id!=='taxtidy');

const select=id=>document.getElementById(id);
const panel=select('panel');
const panelBody=select('panel-body');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showPanel(title, ...content) {
  select('panel-title').textContent = title;
  panelBody.replaceChildren(...content);
  if (!panel.open) panel.showModal();
  else panel.querySelector('button').focus();
}

// Chrome presents the install confirmation only after a person taps a control.
let installPrompt, installBusy = false, installedThisSession = false;
const homeInstall = select('home-install'), desktopInstall = select('install');
const displayMode = window.matchMedia('(display-mode: standalone), (display-mode: window-controls-overlay)');
const isAndroid = navigator.userAgentData?.platform === 'Android' || /Android/i.test(navigator.userAgent);
const isInstalled = () => installedThisSession || displayMode.matches || navigator.standalone === true;
function refreshInstallControls() {
  const unavailable = isInstalled();
  homeInstall.hidden = unavailable || !isAndroid;
  desktopInstall.hidden = unavailable || !installPrompt;
  for (const control of [homeInstall, desktopInstall]) control.disabled = installBusy;
}
function installHelp() {
  const steps=element('ol','','install-steps');
  for (const text of ['เปิด app.kahub.biz ใน Chrome โดยตรง', 'กดเมนูสามจุด ⋮ ข้างแถบที่อยู่', 'เลือก «ติดตั้งและสร้างทางลัด» แล้วกด «ติดตั้ง»']) {
    steps.append(element('li',text));
  }
  showPanel('ติดตั้ง Kahub บน Android',element('p','ถ้าเปิดจาก LINE ให้เลือก «เปิดใน Chrome» ก่อนค่ะ','muted'),steps);
}
async function requestInstall() {
  if (installBusy || isInstalled()) return;
  const prompt = installPrompt;
  if (!prompt) { if (isAndroid) installHelp(); return; }
  installPrompt = undefined;
  installBusy = true;
  refreshInstallControls();
  try {
    const response = await prompt.prompt();
    const selection = response?.outcome ? response : await prompt.userChoice;
    if (selection?.outcome === 'accepted') {
      installedThisSession = true;
      const status=select('install-status');
      status.dataset.tone='good'; status.textContent='ยืนยันการติดตั้งแล้ว เปิด Kahub ได้จากไอคอนบนเครื่อง';
    }
  } catch {
    if(isAndroid) installHelp();
  } finally {
    installBusy=false;
    refreshInstallControls();
  }
}
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  if (isInstalled()) return;
  installPrompt = event;
  refreshInstallControls();
});
window.addEventListener('appinstalled', () => {
  installedThisSession = true; installPrompt = undefined;
  const status=select('install-status');
  status.dataset.tone='good'; status.textContent='ติดตั้ง Kahub แล้ว';
  refreshInstallControls();
});
displayMode.addEventListener?.('change', refreshInstallControls);
homeInstall.addEventListener('click', requestInstall);
desktopInstall.addEventListener('click', requestInstall);
refreshInstallControls();
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Kahub service worker', error));
}

const search = select('global-query');
let links = [];
let currentView;
function normalize(value) { return String(value).normalize('NFKC').trim().toLocaleLowerCase('th'); }
const builtInLinks = [...document.querySelectorAll('[data-app-search]')];
function appTile(item) {
  const link = element('a', '', 'app-tile');
  link.href = item.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  const icon = element('span', item.external ? '↗' : '', 'app-icon');
  icon.setAttribute('aria-hidden', 'true');
  if (item.artwork) {
    const image = document.createElement('img');
    image.src = item.artwork;
    image.alt = '';
    image.width = 32;
    image.height = 32;
    icon.append(image);
  }
  const copy = element('span', '', 'app-copy');
  copy.append(element('strong', item.name));
  if (item.comingSoon) copy.append(element('small', 'ยังไม่เปิดขาย', 'store-status'));
  link.append(icon, copy, element('span', item.external ? 'เว็บ' : '฿' + item.price, 'tag'));
  return link;
}
function openView(focus=false) {
  const hash=location.hash;
  const view = hash === '#free' || hash === '#catalog' ? 'free' : 'home';
  const changed=view!==currentView;
  currentView=view;
  for(const key of ['home','free'])select(key).hidden=key!==view;
  select('section-nav').hidden=view==='home';
  select('main').classList.toggle('with-search-home',view==='home');
  for(const a of document.querySelectorAll('#section-nav nav a')){
    if(a.hash==='#'+view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  if(changed&&focus){
    window.scrollTo(0,0);
    if(view==='home')select('home-title').focus({preventScroll:true});
    else select('free-title').focus({preventScroll:true});
  }
}
const storeFilters = select('store-filters');
let filter = '';
const taxFilter=storeFilters.querySelector('[data-filter="399"]');if(sandboxCatalog)taxFilter?.remove();else if(taxFilter)taxFilter.hidden=false;
const builtIn = builtInLinks.map(link => ({
  id: new URL(link.href).pathname.split('/').at(-2),
  name: link.querySelector('strong').textContent,
  summary: link.dataset.summary,
  keywords: link.dataset.appSearch,
  category: link.dataset.category,
  href: link.href,
  price:29,
  icon: link.querySelector('.app-icon'),
  tile: link,
}));
const featured = ['money', 'practice', 'certificates'];
const featuredRank = item => (featured.indexOf(item.id) + 1 || featured.length + 1);
const homeBuiltIn = [...builtIn].sort((left, right) => featuredRank(left) - featuredRank(right));

const appSearch = select('query');
const appSearchForm = select('app-search');
const appSearchToggle = select('app-search-toggle');
const appCategories = select('app-categories');
let databaseProducts = [];
const listedApps = [...builtIn, ...products].sort((a, b) => Number(Boolean(a.comingSoon)) - Number(Boolean(b.comingSoon)));
let selectedCategory = '';

function addCategory(category) {
  const button = element('button', category, 'secondary');
  button.type = 'button';
  button.dataset.category = category;
  button.setAttribute('aria-pressed', 'false');
  appCategories.append(button);
}

for (const category of new Set(listedApps.map(item => item.category))) addCategory(category);

function appMatches(item, query) {
  const text = normalize([item.name, item.summary, item.keywords, item.category].join(' '));
  return query.split(/\s+/).every(word => text.includes(word));
}

function renderAppList() {
  const query = normalize(appSearch.value);
  const results = [...listedApps, ...links, ...databaseProducts].filter(item =>
    (!selectedCategory || item.category === selectedCategory) && appMatches(item, query)
  );
  select('free-apps').replaceChildren(...results.map(item => item.tile ?? appTile(item)));
  const status = select('result');
  status.classList.toggle('sr-only', results.length > 0);
  status.textContent = results.length ? `พบ ${results.length} รายการ` : 'ไม่พบแอป ลองเปลี่ยนคำค้นหรือหมวดหมู่';
}

function setAppSearchOpen(open) {
  appSearchForm.hidden = !open;
  appSearchToggle.setAttribute('aria-expanded', String(open));
  appSearchToggle.setAttribute('aria-label', open ? 'ปิดการค้นหา' : 'ค้นหาแอป');
  if (open) {
    appSearch.focus();
  } else {
    appSearch.value = '';
    renderAppList();
    appSearchToggle.focus();
  }
}

function storeCover(item) {
  const cover = element('div', '', 'store-cover store-cover--' + item.id);
  cover.setAttribute('aria-hidden', 'true');
  const image = element('img', '', 'store-cover-image');
  image.src = './artwork/money-feature.jpg';
  image.alt = '';
  image.fetchPriority = 'high';
  cover.append(image);
  return cover;
}

function storeIcon(item) {
  const icon = item.icon?.cloneNode(true) || element('span', item.external ? '↗' : '', 'app-icon');
  icon.setAttribute('aria-hidden', 'true');
  if (!item.icon && item.artwork) {
    const image = element('img');
    image.src = item.artwork;
    image.alt = '';
    image.loading = 'lazy';
    icon.append(image);
  }
  return icon;
}

function storeCard(item) {
  const featured = item.id === 'money';
  const link = element('a', '', featured ? 'store-card store-card-featured' : 'store-card store-card-compact');
  link.href = item.href;
  if (item.external) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  const info = element('div', '', 'store-card-info');
  const price = element('span', item.external ? 'เว็บภายนอก' : '฿' + item.price, 'store-price');
  info.append(element('h2', item.name));
  if (featured) {
    const actions = element('div', '', 'store-card-actions');
    actions.append(price, element('span', 'ดูแอป', 'store-card-action'));
    info.append(element('p', item.summary), actions);
  } else {
    info.append(price);
  }
  if (item.comingSoon) info.append(element('span', 'ยังไม่เปิดขาย', 'store-status'));
  link.append(featured ? storeCover(item) : storeIcon(item), info);
  return link;
}

function renderGlobal() {
  const query = normalize(search.value);
  const results = [...homeBuiltIn, ...products, ...links, ...databaseProducts].filter(item => {
    const price = item.external ? 'external' : String(item.price);
    return (!filter || filter === price) && appMatches(item, query);
  });
  select('clear-global').hidden = !query;
  select('found-list').replaceChildren(...(results.length
    ? results.map(storeCard)
    : [element('p', 'ไม่พบแอป ลองเปลี่ยนคำค้นหรือตัวกรอง', 'muted')]));
  select('global-status').textContent = `พบ ${results.length} รายการ`;
}
async function loadLinks(){
  select('link-status').textContent='กำลังโหลดลิงก์แอปเพิ่มเติม';
  try{
    const response=await fetch('./apps/catalog.json');
    if(!response.ok)throw Error();
    const values=await response.json();
    if(!Array.isArray(values))throw Error();
    links=values.flatMap(item=>{
      const title=typeof item?.title==='string'?item.title.trim():'';
      if(!title || title.length>90 || typeof item.url!=='string' || item.url.length>2048)return [];
      try{
        const url=new URL(item.url);
        return url.protocol === 'https:' && !url.username && !url.password
          ? [{id: 'external', name: title, summary: 'เปิดเว็บแอป', href: url.href, external: true, category: 'เว็บภายนอก'}]
          : [];
      }catch{return [];}
    });
    if (links.length) addCategory('เว็บภายนอก');
    renderAppList();
    select('link-status').textContent=links.length?`โหลดแอปเพิ่มเติม ${links.length} รายการแล้ว`:'ไม่มีลิงก์แอปเพิ่มเติม';
    renderGlobal();
  }catch{select('link-status').textContent='โหลดลิงก์แอปเพิ่มเติมไม่ได้ แอปเดิมยังใช้งานได้';}
}
appSearch.addEventListener('input', renderAppList);
appSearchToggle.addEventListener('click', () => setAppSearchOpen(appSearchForm.hidden));
appSearchForm.addEventListener('submit', event => {
  event.preventDefault();
  appSearchToggle.focus();
});
appSearchForm.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  setAppSearchOpen(false);
});
appCategories.addEventListener('click', event => {
  const button = event.target.closest('button[data-category]');
  if (!button) return;
  appCategories.querySelector('[aria-pressed="true"]').setAttribute('aria-pressed', 'false');
  button.setAttribute('aria-pressed', 'true');
  selectedCategory = button.dataset.category;
  renderAppList();
});
search.addEventListener('input',renderGlobal);
select('global-search').addEventListener('submit', event => event.preventDefault());
storeFilters.addEventListener('click', event => {
  const target = event.target.closest('button[data-filter]');
  if (!target) return;
  filter = target.dataset.filter;
  for (const button of storeFilters.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button === target));
  }
  renderGlobal();
});
select('clear-global').addEventListener('click',()=>{search.value='';renderGlobal();search.focus();});
document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();select('main').focus();});
window.addEventListener('hashchange',()=>openView(true));
openView();
renderAppList();
renderGlobal();
void loadLinks();


// Additive preview catalog; legacy paid items and checkout remain unchanged.
async function loadDatabaseCatalog(){
 try{
  const mode=new URLSearchParams(location.search).get('kabiz')==='developing'?'developing':'published';
  const r=await fetch('/api/catalog?mode='+mode,{cache:'no-store'});if(!r.ok)return;
  const data=await r.json();if(!Array.isArray(data.products))return;
  const safe=raw=>{try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}};
  databaseProducts=data.products.flatMap(p=>{
   const href=safe(p.previewUrl);if(sandboxCatalog&&(/taxtidy/i.test(p.title||'')||/\/taxtidy\//i.test(href||'')))return [];if(!href||typeof p.title!=='string'||!Number.isInteger(p.priceSat)||!/^cat-[a-f0-9]{24}$/.test(p.id))return [];
   return [{id:p.id,name:p.title,category:p.category,summary:p.summary,href,artwork:safe(p.artworkUrl),price:p.priceSat/100,comingSoon:true}];
  });
  const categories=new Set([...appCategories.querySelectorAll('[data-category]')].map(x=>x.dataset.category));
  for(const p of databaseProducts)if(!categories.has(p.category)){addCategory(p.category);categories.add(p.category)}
  for(const p of databaseProducts){
   const price=String(p.price);
   if(![...storeFilters.querySelectorAll('[data-filter]')].some(x=>x.dataset.filter===price)){
    const b=element('button','฿'+price,'secondary');b.type='button';b.dataset.filter=price;b.setAttribute('aria-pressed','false');storeFilters.append(b);
   }
  }
  renderAppList();renderGlobal();
 }catch{/* Unavailable database must not break the current storefront. */}
}
void loadDatabaseCatalog();
