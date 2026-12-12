const LINE_URL = 'https://line.me/R/ti/p/@027xedej';
const products = [
  {
    id:'taxtidy',name:'TaxTidy · สมุดบันทึกภาษี',category:'การเงินและเอกสาร',
    artwork:'./artwork/taxtidy.svg',href:'./apps/taxtidy/preview.html',
    summary:'จดรายรับรายจ่ายและเก็บใบเสร็จให้เป็นที่เดียว สำหรับคนขายของและฟรีแลนซ์',
    details:'เก็บหลักฐานและเตรียมข้อมูลให้พร้อม โดยไม่ต้องไล่หาจากแชตและแกลเลอรี',
    price:399, comingSoon:true,
  },
  {
    id:'work-english',name:'ฝึกภาษาอังกฤษ 30 วัน',category:'ภาษาและการทำงาน',
    artwork:'./artwork/english.webp',href:'./apps/english/preview.html',
    price:9,
    summary:'ฝึกสถานการณ์ที่เจอจริงในงาน เช่น คุยกับลูกค้า นัดหมาย และตอบข้อความ',
    details:'เลือกบทฝึกตามวัน ฟังประโยคเมื่ออุปกรณ์รองรับ ลองตอบคำถาม และกลับมาฝึกต่อได้บนเครื่องเดิม',
  },
  {
    id:'live-script',name:'ไลฟ์คล่อง 7 วัน',category:'ขายออนไลน์',
    artwork:'./artwork/live.webp',href:'./apps/live/preview.html',
    price:9,
    summary:'เตรียมสคริปต์เปิดไลฟ์ ตอบคอมเมนต์ และปิดการขายด้วยคำพูดของร้านคุณ',
    details:'เลือกหัวข้อฝึก ใส่ชื่อร้านและสินค้า ปรับบทพูดแล้วคัดลอกไปใช้ได้ แอปนี้เป็นเครื่องมือฝึกบนเว็บ',
  },
];

const select=id=>document.getElementById(id);
const panel=select('panel');
const panelBody=select('panel-body');

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, action, className) {
  const node = element('button', text, className);
  node.type = 'button';
  node.addEventListener('click', action);
  return node;
}

function previewLink(product) {
  const link=element('a','ดูพรีวิว','button');link.href=product.href;link.target='_blank';link.rel='noopener';
  link.setAttribute('aria-label','ดูพรีวิว '+product.name);
  return link;
}

function renderCatalog() {
  const query = select('query').value.trim().normalize().toLocaleLowerCase('th');
  const category = select('category').value;
  const results = products.filter(product =>
    (!category || product.category === category) &&
    [product.name, product.category, product.summary].join(' ').normalize().toLocaleLowerCase('th').includes(query)
  );
  select('result').textContent = results.length
    ? `พบ ${results.length} รายการ`
    : 'ไม่พบรายการ ลองเปลี่ยนคำค้นหรือหมวดหมู่';
  select('products').replaceChildren(...results.map(productCard));
}

function productCard(product) {
  const card = element('article', '', 'card');
  const tile = element('div', '', 'tile');
  const art = element('img');
  art.src = product.artwork;
  art.alt = '';
  art.width = 900;
  art.height = 600;
  tile.append(art);
  const meta = element('div', '', 'meta');
  meta.append(element('span', product.comingSoon ? 'ยังไม่เปิดขาย' : 'จ่ายครั้งเดียว', 'tag'));
  if (product.price) meta.append(element('strong', product.price + ' บาท · จ่ายครั้งเดียว'));
  const actions = element('div', '', 'actions');
  actions.append(previewLink(product));
  card.append(tile, meta, element('h3', product.name), element('p', product.summary, 'muted'), actions);
  return card;
}

function showPanel(title, ...content) {
  select('panel-title').textContent = title;
  panelBody.replaceChildren(...content);
  if (!panel.open) panel.showModal();
  else panel.querySelector('button').focus();
}

function showDetails(product) {
  showPanel(product.name,element('p','เว็บแอป · '+product.category,'muted'),
    element('p', product.details),previewLink(product));
}

for (const category of new Set(products.map(product => product.category))) {
  select('category').add(new Option(category, category));
}
select('query').addEventListener('input', renderCatalog);
select('category').addEventListener('change', renderCatalog);
renderCatalog();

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
function externalTile(item) {
  const link = element('a','','app-tile');
  link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';
  const icon=element('span','↗','app-icon');icon.setAttribute('aria-hidden','true');
  const copy=element('span','','app-copy');copy.append(element('strong',item.title),element('small','เปิดเว็บแอป'));
  link.append(icon,copy,element('span','เปิด','tag'));return link;
}
function openView(focus=false) {
  const hash=location.hash;
  const view=hash==='#free'?'free':hash==='#catalog'?'catalog':'home';
  const changed=view!==currentView;
  currentView=view;
  for(const key of ['home','free','catalog'])select(key).hidden=key!==view;
  select('section-nav').hidden=view==='home';
  select('main').classList.toggle('with-search-home',view==='home');
  for(const a of document.querySelectorAll('#section-nav nav a')){
    if(a.hash==='#'+view)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  }
  if(changed&&focus){
    window.scrollTo(0,0);
    if(view==='home')search.focus({preventScroll:true});
    else select(view==='free'?'free-title':'catalog-title').focus({preventScroll:true});
  }
}
const storeFilters = select('store-filters');
let filter = '';
const appId = link => new URL(link.href).pathname.split('/').at(-2);
const featured = ['money', 'certificates', 'practice'];
const builtIn = [...builtInLinks].sort((left, right) => {
  const rank = link => (featured.indexOf(appId(link)) + 1 || featured.length + 1);
  return rank(left) - rank(right);
}).map(link => ({
  id: appId(link),
  name: link.querySelector('strong').textContent,
  summary: link.querySelector('small').textContent,
  keywords: link.dataset.appSearch,
  href: link.href,
  price: 9,
  icon: link.querySelector('.app-icon'),
}));

function storeCover(item) {
  const cover = element('div', '', 'store-cover store-cover--' + item.id);
  cover.setAttribute('aria-hidden', 'true');
  if (item.id === 'money') {
    const sheet = element('div', '', 'cover-sheet cover-money');
    sheet.append(element('small', 'ยอดคงเหลือ'), element('strong', '฿8,750'));
    const bars = element('div', '', 'cover-bars');
    for (const height of [36, 62, 52, 79, 68, 100]) {
      const bar = element('span');
      bar.style.setProperty('--height', height + '%');
      bars.append(bar);
    }
    sheet.append(bars, element('small', 'รายรับวันนี้  + ฿1,200'));
    cover.append(sheet);
  } else if (item.id === 'certificates') {
    const sheet = element('div', '', 'cover-sheet cover-certificate');
    sheet.append(item.icon.cloneNode(true), element('strong', 'ใบประกาศของฉัน'), element('small', 'หลักสูตร · รุ่น · วันที่'));
    cover.append(sheet);
  } else if (item.id === 'practice') {
    cover.append(element('span', '05:00', 'cover-timer'));
  } else if (item.artwork) {
    const image = element('img', '', 'store-cover-image');
    image.src = item.artwork;
    image.alt = '';
    image.loading = 'lazy';
    cover.append(image);
  } else {
    cover.append(item.icon?.cloneNode(true) || element('span', '↗', 'app-icon'));
  }
  cover.append(element('span', item.external ? '↗' : '▷', 'cover-action'));
  return cover;
}

function storeCard(item) {
  const link = element('a', '', 'store-card');
  link.href = item.href;
  if (item.external) {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
  const info = element('div', '', 'store-card-info');
  const heading = element('div', '', 'store-card-title');
  heading.append(element('h2', item.name), element('span', item.external ? 'เว็บภายนอก' : '฿' + item.price, 'store-price'));
  info.append(heading, element('p', item.summary));
  if (item.comingSoon) info.append(element('span', 'ยังไม่เปิดขาย', 'store-status'));
  link.append(storeCover(item), info);
  return link;
}

function renderGlobal() {
  const query = normalize(search.value);
  const tokens = query.split(/\s+/);
  const items = [...builtIn, ...products, ...links.map(item => ({
    id: 'external', name: item.title, summary: 'เปิดเว็บแอป', href: item.url, external: true,
  }))];
  const results = items.filter(item => {
    const text = normalize([item.name, item.summary, item.keywords, item.category].join(' '));
    const price = item.external ? 'external' : String(item.price);
    return (!filter || filter === price) && tokens.every(word => text.includes(word));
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
        return url.protocol==='https:'&&!url.username&&!url.password?[{title,url:url.href}]:[];
      }catch{return [];}
    });
    const list=select('external-apps');
    list.replaceChildren(...links.map(externalTile));list.hidden=!links.length;
    select('link-status').textContent=links.length?`โหลดแอปเพิ่มเติม ${links.length} รายการแล้ว`:'ไม่มีลิงก์แอปเพิ่มเติม';
    renderGlobal();
  }catch{select('link-status').textContent='โหลดลิงก์แอปเพิ่มเติมไม่ได้ แอปเดิมยังใช้งานได้';}
}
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
renderGlobal();
void loadLinks();
