const LINE_URL = 'https://line.me/R/ti/p/@495hrgqt';
const CART_KEY = 'kahub-store-cart-v1';

const products = [
  {
    id: 'work-english',
    name: 'ชุดฝึกภาษาอังกฤษ 30 วัน',
    category: 'ภาษาและการทำงาน',
    artwork: './artwork/english.webp',
    status: 'sample',
    price: 199,
    summary: 'ฝึกประโยคที่ใช้คุยกับลูกค้าและเพื่อนร่วมงาน วันละ 15 นาที',
    details: 'ตัวอย่างบทฝึกสำหรับทักทายลูกค้า นัดหมาย และตอบข้อความในที่ทำงาน',
    prompt: 'ลูกค้าถามว่าสะดวกคุยเวลาไหน ถ้าคุณสะดวกเวลา 10 โมง ควรตอบอย่างไร',
    options: ['I’m available at 10 a.m.', 'I’m available last week.'],
    correct: 0,
    feedback: 'I’m available at 10 a.m. แปลว่า ฉันสะดวกเวลา 10 โมงเช้า',
  },
  {
    id: 'live-script',
    name: 'ชุดสคริปต์ไลฟ์สด 7 วัน',
    category: 'ขายออนไลน์',
    artwork: './artwork/live.webp',
    status: 'sample',
    price: 199,
    summary: 'ซ้อมเปิดไลฟ์ ตอบคอมเมนต์ และปิดการขายสำหรับมือใหม่',
    details: 'ลองซ้อมสคริปต์เปิดไลฟ์สำหรับร้านค้าออนไลน์ โดยเริ่มจากการบอกคนดูว่าวันนี้จะได้เห็นอะไร',
    prompt: 'ลองเลือกประโยคเปิดไลฟ์ที่บอกคนดูชัดเจนว่าวันนี้จะได้อะไร',
    options: ['รอก่อนนะคะ เดี๋ยวค่อยคุยกัน', 'สวัสดีค่ะ วันนี้จะลองให้ดู 3 แบบ พร้อมบอกวิธีเลือกไซซ์ค่ะ'],
    correct: 1,
    feedback: 'การบอกหัวข้อและสิ่งที่จะสาธิตช่วยให้คนดูรู้ว่าควรอยู่ต่อเพื่ออะไร',
  },
];

const byId = new Map(products.map(product => [product.id, product]));
const select = id => document.getElementById(id);
const money = value => new Intl.NumberFormat('th-TH').format(value) + ' บาท';
const label = product => product.status === 'ready' ? 'พร้อมขาย' : 'เดโม';
const panel = select('panel');
const panelBody = select('panel-body');
let cart = restoreCart();

function restoreCart() {
  try {
    const ids = JSON.parse(localStorage.getItem(CART_KEY));
    return new Set(Array.isArray(ids) ? ids.filter(id => byId.get(id)?.status === 'ready') : []);
  } catch {
    return new Set();
  }
}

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

function lineLink() {
  const link = element('a', 'สอบถาม Kaka Digital ทาง LINE', 'button');
  link.href = LINE_URL;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function renderCatalog() {
  const query = select('query').value.trim().normalize().toLocaleLowerCase('th');
  const category = select('category').value;
  const status = select('availability').value;
  const results = products.filter(product =>
    (!category || product.category === category) &&
    (!status || product.status === status) &&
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
  meta.append(element('span', label(product), 'tag'));
  if (product.status === 'ready') meta.append(element('strong', money(product.price)));
  const actions = element('div', '', 'actions');
  actions.append(button(product.status === 'ready' ? 'ลองฟรี' : 'ลองเดโม', () => showDemo(product)));
  actions.append(button('ดูรายละเอียด', () => showDetails(product), 'secondary'));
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
  const actions = element('div', '', 'actions');
  const add = button(cart.has(product.id) ? 'อยู่ในตะกร้าแล้ว' : 'เพิ่มลงตะกร้าทดลอง', () => {
    cart.add(product.id);
    saveCart('เพิ่มรายการลงตะกร้าแล้ว');
    add.textContent = 'อยู่ในตะกร้าแล้ว';
    add.setAttribute('aria-disabled', 'true');
  }, 'secondary');
  add.setAttribute('aria-disabled', String(cart.has(product.id)));
  actions.append(button(product.status === 'ready' ? 'ลองฟรี' : 'ลองเดโม', () => showDemo(product)));
  if (product.status === 'ready') actions.append(add);
  showPanel(product.name,
    element('p', `${label(product)} · ${product.category}${product.status === 'ready' ? ` · ${money(product.price)}` : ''}`, 'muted'),
    element('p', product.details), actions);
}

function showDemo(product) {
  const options = element('div', '', 'actions');
  const feedback = element('p', '', 'feedback');
  feedback.setAttribute('role', 'status');
  product.options.forEach((answer, index) => {
    options.append(button(answer, () => {
      const correct = index === product.correct;
      feedback.dataset.tone = correct ? 'good' : 'error';
      feedback.textContent = correct ? product.feedback : 'ลองอีกคำตอบหนึ่งค่ะ';
    }, 'secondary'));
  });
  showPanel(`ทดลองใช้ · ${product.name}`, element('p', product.prompt), options, feedback,
    button('ดูรายละเอียดเดโม', () => showDetails(product), 'secondary'));
}

function saveCart(message) {
  select('count').textContent = cart.size;
  try {
    localStorage.setItem(CART_KEY, JSON.stringify([...cart]));
  } catch {
    message += ' เบราว์เซอร์นี้เก็บรายการข้ามการเปิดหน้าไม่ได้';
  }
  select('notice').textContent = message;
}

function showCart() {
  const items = [...cart].map(id => byId.get(id));
  const rows = items.map(product => {
    const row = element('div', '', 'cart-row');
    const remove = button('นำออก', () => {
      cart.delete(product.id);
      saveCart('นำรายการออกจากตะกร้าแล้ว');
      showCart();
    }, 'secondary');
    remove.setAttribute('aria-label', `นำ ${product.name} ออกจากตะกร้า`);
    row.append(element('span', `${product.name} · ${money(product.price)}`), remove);
    return row;
  });
  const total = items.reduce((sum, product) => sum + product.price, 0);
  showPanel('ตะกร้าทดลอง', ...rows,
    element('p', items.length ? `ยอดรวม ${money(total)}` : 'ตะกร้ายังว่าง'),
    element('p', 'ยังไม่เปิดรับคำสั่งซื้อหรือชำระเงิน', 'muted'),
    lineLink());
}

for (const category of new Set(products.map(product => product.category))) {
  select('category').add(new Option(category, category));
}
select('query').addEventListener('input', renderCatalog);
select('category').addEventListener('change', renderCatalog);
select('availability').addEventListener('change', renderCatalog);
select('cart').addEventListener('click', showCart);
select('count').textContent = cart.size;
select('cart').hidden = !products.some(p => p.status === 'ready');
renderCatalog();

// Chrome presents the install confirmation only after a person taps a control.
let installPrompt, installBusy = false, installedThisSession = false;
const homeInstall = select('home-install'), desktopInstall = select('install');
const displayMode = window.matchMedia('(display-mode: standalone), (display-mode: fullscreen), (display-mode: window-controls-overlay)');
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
function renderGlobal(){
  const query=normalize(search.value);
  const list=select('found-list');
  select('global-results').hidden=!query;
  select('clear-global').hidden=!query;
  if(!query){list.replaceChildren();select('global-status').textContent='';return;}
  const tokens=query.split(/\s+/);
  const match=value=>tokens.every(w=>normalize(value).includes(w));
  const nodes = builtInLinks.filter(a=>match(a.textContent+' '+a.dataset.appSearch)).map(a=>a.cloneNode(true));
  nodes.push(...links.filter(x=>match(x.title)).map(externalTile));
  for(const p of products.filter(p=>match([p.name,p.summary,p.category].join(' ')))){
    const b=button('',()=>showDetails(p),'app-tile secondary');
    const icon=element('span',p.id==='live-script'?'▶':'Aa','app-icon');icon.setAttribute('aria-hidden','true');
    const label=element('span','','app-copy');label.append(element('strong',p.name),element('small',labelForSearch(p)));
    b.append(icon,label,element('span','ดู','tag'));nodes.push(b);
  }
  list.replaceChildren(...(nodes.length?nodes:[element('p','ไม่พบแอป ลองคำค้นอื่น เช่น ยา หรือ ไลฟ์สด','muted')]));
  select('global-status').textContent=nodes.length?`พบ ${nodes.length} รายการ`:'ไม่พบแอป';
}
function labelForSearch(p){return p.status==='ready'?'สินค้า':'เดโม';}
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
    if(search.value)renderGlobal();
  }catch{select('link-status').textContent='โหลดลิงก์แอปเพิ่มเติมไม่ได้ แอปเดิมยังใช้งานได้';}
}
search.addEventListener('input',renderGlobal);
select('global-search').addEventListener('submit',e=>{e.preventDefault();renderGlobal();if(!select('global-results').hidden)select('global-results-title').focus();});
select('clear-global').addEventListener('click',()=>{search.value='';renderGlobal();search.focus();});
document.querySelector('.skip-link').addEventListener('click',event=>{event.preventDefault();select('main').focus();});
window.addEventListener('hashchange',()=>openView(true));
openView();
void loadLinks();
