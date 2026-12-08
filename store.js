const LINE_URL = 'https://line.me/R/ti/p/@495hrgqt';
const SAVED_KEY = 'kahub-store-saved-v1';
const PICK_KEY = 'kahub-store-recommendation-v1';
const CART_KEY = 'kahub-store-cart-v1';

const products = [
  {
    id: 'work-english',
    name: 'ชุดฝึกภาษาอังกฤษ 30 วัน',
    category: 'ภาษาและการทำงาน',
    symbol: 'Aa',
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
    symbol: 'LIVE',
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
const label = product => product.status === 'ready' ? 'พร้อมขาย' : 'ตัวอย่าง';
const panel = select('panel');
const panelBody = select('panel-body');
const cart = restoreItems(CART_KEY);
const saved = restoreItems(SAVED_KEY);

function restoreItems(key) {
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    return new Set(Array.isArray(ids) ? ids.filter(id => byId.has(id)) : []);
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
  const tile = element('div', product.symbol, product.id === 'live-script' ? 'tile live' : 'tile');
  tile.setAttribute('aria-hidden', 'true');
  const meta = element('div', '', 'meta');
  meta.append(element('span', label(product), 'tag'), element('strong', money(product.price)));
  const actions = element('div', '', 'actions');
  actions.append(
    button('ดูรายละเอียด', () => showDetails(product)),
    button('ทดลองใช้', () => showDemo(product), 'secondary')
  );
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
    if (cart.has(product.id)) return;
    cart.add(product.id);
    saveCart('เพิ่มรายการลงตะกร้าแล้ว');
    add.textContent = 'อยู่ในตะกร้าแล้ว';
    add.setAttribute('aria-disabled', 'true');
  }, 'secondary');
  add.setAttribute('aria-disabled', String(cart.has(product.id)));
  const favorite = button(saved.has(product.id) ? 'นำออกจากรายการบันทึก' : 'บันทึกแอป', () => {
    if (saved.has(product.id)) saved.delete(product.id);
    else saved.add(product.id);
    const active = saved.has(product.id);
    favorite.textContent = active ? 'นำออกจากรายการบันทึก' : 'บันทึกแอป';
    favorite.setAttribute('aria-pressed', String(active));
    savePreference(SAVED_KEY, JSON.stringify([...saved]));
    renderSaved();
  }, 'secondary');
  favorite.setAttribute('aria-pressed', String(saved.has(product.id)));
  actions.append(button('ทดลองใช้', () => showDemo(product)), add, favorite);
  showPanel(product.name,
    element('p', `${label(product)} · ${product.category} · ${money(product.price)}`, 'muted'),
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
    button('กลับไปดูรายละเอียด', () => showDetails(product), 'secondary'));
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

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    select('notice').textContent = 'เบราว์เซอร์นี้เก็บการตั้งค่าข้ามการเปิดหน้าไม่ได้';
  }
}

function renderSaved() {
  select('saved-items').replaceChildren(...[...saved].map(id => productCard(byId.get(id))));
  select('saved-empty').hidden = saved.size > 0;
}

function route() {
  const requested = location.hash.slice(1);
  const view = ['store', 'search', 'saved', 'account'].includes(requested) ? requested : 'store';
  document.querySelectorAll('[data-view]').forEach(section => {
    section.hidden = section.dataset.view !== view;
  });
  document.querySelectorAll('[data-route]').forEach(link => {
    if (link.dataset.route === view) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  window.scrollTo(0, 0);
}

function showRecommendation(enabled) {
  select('recommendation').hidden = !enabled;
  select('recommendation-setting').checked = enabled;
}

const recommended = products[new Date().getHours() < 15 ? 0 : 1];
select('pick-content').append(element('p', recommended.name),
  button('ทดลองใช้', () => showDemo(recommended)));
try {
  showRecommendation(localStorage.getItem(PICK_KEY) !== 'off');
} catch {
  showRecommendation(true);
}
select('hide-recommendation').addEventListener('click', () => {
  showRecommendation(false);
  savePreference(PICK_KEY, 'off');
  document.querySelector('[data-route="store"]').focus();
});
select('recommendation-setting').addEventListener('change', event => {
  showRecommendation(event.target.checked);
  savePreference(PICK_KEY, event.target.checked ? 'on' : 'off');
});
select('featured').replaceChildren(...products.map(productCard));
renderSaved();
window.addEventListener('hashchange', route);
route();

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
