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
  if (product.status === 'ready') actions.append(button('ดูสินค้า', () => showDetails(product), 'secondary'));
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
      feedback.textContent = index === product.correct ? product.feedback : 'ลองอีกคำตอบหนึ่งค่ะ';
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
renderCatalog();

let installPrompt;
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  installPrompt = event;
  select('install').hidden = false;
});
select('install').addEventListener('click', async () => {
  const prompt = installPrompt;
  installPrompt = undefined;
  select('install').hidden = true;
  if (prompt) await prompt.prompt();
});
window.addEventListener('appinstalled', () => {
  installPrompt = undefined;
  select('install').hidden = true;
});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(error => console.warn('Kahub service worker', error));
}

const draftKey = 'kahub-app-link-drafts-v1';
let catalogRows = [];
function linkRow(value) {
  const title = String(value?.title ?? '').trim();
  if (!title || title.length > 90) return null;
  try {
    const url = new URL(String(value?.url ?? '').trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.href.length > 2048) return null;
    return {title, url:url.href};
  } catch { return null; }
}
function getDrafts() {
  try { const v = JSON.parse(localStorage.getItem(draftKey) ?? '[]'); return Array.isArray(v) ? v.map(linkRow).filter(Boolean) : []; }
  catch { return []; }
}
async function loadLinks() {
  try {
    const response = await fetch('./apps/catalog.json');
    if (!response.ok) return;
    const list = await response.json();
    if (!Array.isArray(list)) return;
    catalogRows = list.map(linkRow).filter(Boolean);
    const box = select('external-apps');
    for (const item of catalogRows) {
      const link = element('a', item.title, 'button secondary');
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      box.append(link);
    }
    box.hidden = !box.children.length;
  } catch { /* Built-in apps remain available. */ }
}
function openLinkDraft() {
  const form = element('form', '', 'link-draft-form');
  const fields = [['ชื่อแอป','text',90,'ชื่อที่ลูกค้าจะเห็น'],['ลิงก์แอป','url',2048,'https://…']];
  const inputs = fields.map(([caption,type,maxLength,placeholder])=>{
    const label=element('label',caption);
    const input=element('input');Object.assign(input,{type,maxLength,placeholder,required:true});
    label.append(input);form.append(label);return input;
  });
  const result=element('p','','feedback');result.setAttribute('role','status');
  const queued=element('ul'); const output=element('textarea');output.readOnly=true;output.rows=5;
  const notes=element('label','รายการ JSON สำหรับนำขึ้น GitHub');notes.append(output);notes.hidden=true;
  const copy=button('คัดลอกรายการ',async ()=>{
    try { await navigator.clipboard.writeText(output.value);result.textContent='คัดลอกแล้ว';}
    catch {output.focus();output.select();result.textContent='เลือกข้อความแล้ว แตะค้างเพื่อคัดลอก';}
  },'secondary');copy.hidden=true;
  const submit=element('button','บันทึกร่าง');submit.type='submit';form.append(submit);
  const refresh=()=>{
    const drafts=getDrafts();queued.replaceChildren();
    for(const item of drafts){
      const li=element('li',item.title+' ');
      const remove=button('ลบ',()=>{
        try {localStorage.setItem(draftKey,JSON.stringify(getDrafts().filter(d=>d.url!==item.url)));refresh();}
        catch {result.textContent='ยังลบร่างไม่ได้';}
      },'secondary');
      remove.setAttribute('aria-label','ลบร่าง '+item.title);li.append(remove);queued.append(li);
    }
    output.value=JSON.stringify([...new Map([...catalogRows,...drafts].map(item=>[item.url,item])).values()],null,2);
    notes.hidden=copy.hidden=!drafts.length;
  };
  form.addEventListener('submit',event=>{
    event.preventDefault();
    const row=linkRow({title:inputs[0].value,url:inputs[1].value});
    if(!row){result.textContent='กรอกชื่อและใช้ลิงก์ https:// ที่เปิดได้';return;}
    try {
      const drafts=getDrafts().filter(d=>d.url!==row.url);
      if(drafts.length>=100){result.textContent='ลบร่างเก่าก่อนเพิ่มรายการใหม่';return;}
      localStorage.setItem(draftKey,JSON.stringify([...drafts,row]));
      form.reset(); refresh(); result.textContent='บันทึกร่างบนเครื่องนี้แล้ว ยังไม่ขึ้นหน้าร้าน';
    } catch {result.textContent='เบราว์เซอร์นี้บันทึกร่างไม่ได้';}
  });
  refresh();
  showPanel('ร่างลิงก์แอป',element('p','ร่างอยู่บนเครื่องนี้เท่านั้น ถ้าต้องการให้ทุกคนเห็น ให้นำรายการไปอัปเดตไฟล์ apps/catalog.json ใน GitHub','muted'),form,result,queued,notes,copy);
}
select('draft-link').addEventListener('click',openLinkDraft);
void loadLinks();
