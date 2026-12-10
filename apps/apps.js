import {createPracticeTimer,durationText} from './practice-timer.js';
const apps = {
  certificates: {
    title: 'สมุดใบประกาศแห่งความภาคภูมิใจ',
    intro: 'เก็บชื่อหลักสูตร ผู้ได้รับ และรูปใบประกาศไว้ในเครื่องนี้',
    fields: [['course','ชื่อหลักสูตร'],['recipient','ชื่อผู้ได้รับ'],['batchYear','รุ่นหรือปี'],['branch','สถานที่หรือหน่วยงาน'],['note','บันทึกความภูมิใจ'],['image','รูปใบประกาศ','file']],
    name: 'course', details: ['recipient','batchYear','branch','note'],
  },
  practice: {
    title: 'บันทึกสวดมนต์และนั่งสมาธิ',
    intro: 'บันทึกการฝึกประจำวันที่ทำและดูเวลาสะสม',
    fields: [['kind','กิจกรรม',['สวดมนต์','นั่งสมาธิ','เดินจงกรม']],['date','วันที่','date'],['minutes','จำนวน นาที','number'],['note','หมายเหตุ']],
    name: 'kind', details: ['date','minutes','note'],
  },
  health: {
    title: 'เตือนกินยาและนัดพบหมอ',
    intro: 'บันทึกเวลาที่กำหนดเองและกดเพิ่มลงปฏิทิน เปิดการแจ้งเตือนในแอปปฏิทินหลังเพิ่มรายการ',
    fields: [['kind','ประเภท',['เตือนกินยา','นัดพบหมอ']],['name','ชื่อยา หรือสถานที่นัด'],['when','วันและเวลา','datetime-local'],['daily','เตือนซ้ำทุกวัน','checkbox'],['note','หมายเหตุ']],
    name: 'name', details: ['kind','when','note','legacyTime'],
  },
  money: {
    title: 'สมุดรายรับรายจ่าย ฉบับผู้ใหญ่',
    intro: 'จดเงินเข้า เงินออก และดูยอดคงเหลือรายเดือน',
    fields: [['type','ประเภท',['รายรับ','รายจ่าย']],['amount','จำนวนเงิน (บาท)','number'],['date','วันที่','date'],['category','หมวดหมู่'],['note','หมายเหตุ']],
    name: 'category', details: ['type','amount','date','note'],
  },
  contacts: {
    title: 'สมุดเบอร์โทรฉุกเฉินและลูกหลาน',
    intro: 'เก็บเบอร์คนสำคัญไว้ในเครื่อง กดโทรเพื่อเปิดแอปโทรศัพท์',
    fields: [['name','ชื่อ'],['phone','เบอร์โทร','tel'],['relation','ความสัมพันธ์'],['isEmergency','ปักไว้ด้านบน','checkbox']],
    name: 'name', details: ['relation','phone'],
  },
};
const emergency = [
  { name: 'การแพทย์ฉุกเฉิน', phone: '1669' },
  { name: 'ตำรวจ', phone: '191' },
  { name: 'ดับเพลิง', phone: '199' },
];
const query = document.body.dataset.appKey || new URLSearchParams(location.search).get('app');
const key = Object.hasOwn(apps, query) ? query : null;
const app = apps[key];
const byId = id => document.getElementById(id);
const dialog = byId('editor');
const form = byId('fields');
const status = byId('status');
const content = byId('content');
const storageKey = 'kahub-personal-apps-v1';
const dates = new Intl.DateTimeFormat('th-TH', { dateStyle:'medium', timeStyle:'short' });
const baht = new Intl.NumberFormat('th-TH', { style:'currency', currency:'THB' });
const localDate = () => {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
let records = [];
let month = localDate().slice(0, 7);
let timerPanel;
let practicePage='timer';

function node(tag, label, className) {
  const element = document.createElement(tag);
  if (label) element.textContent = label;
  if (className) element.className = className;
  return element;
}
function action(label, callback, className = 'secondary') {
  const button = node('button', label, className);
  button.type = 'button';
  button.addEventListener('click', callback);
  return button;
}
function link(label, href, className = 'button secondary') {
  const element = node('a', label, className);
  element.href = href;
  return element;
}
function legacyRecords() {
  const old = JSON.parse(localStorage.getItem('kahub_pwa_state_v1') || '{}') || {};
  // The old app generated custom IDs with Unix timestamps. Skip its seeded examples.
  const own = list => Array.isArray(list) ? list.filter(item => /-\d{10,}$/.test(item?.id || '')) : [];
  return {
    certificates: own(old.certificates).map(item => ({ ...item, image: item.imageData })),
    practice: own(old.meditation?.logs).map(item => ({ ...item, kind: item.label, date: '', note: item.date })),
    health: [
      ...own(old.meds?.items).map(item => ({ ...item, kind:'เตือนกินยา', legacyTime:item.slot })),
      ...own(old.meds?.appointments).map(item => ({ ...item, kind:'นัดพบหมอ', name:item.doctor, legacyTime:item.date })),
    ],
    money: own(old.expenses).map(item => ({ ...item, type:item.type === 'income' ? 'รายรับ' : 'รายจ่าย', date:'' })),
    contacts: own(old.contacts),
  };
}
function readAll() {
  const raw = localStorage.getItem(storageKey);
  if (raw) return JSON.parse(raw);
  return legacyRecords();
}
function save(update) {
  try {
    const all = readAll();
    const current = Array.isArray(all[key]) ? all[key] : [];
    const next = update(current);
    localStorage.setItem(storageKey, JSON.stringify({ ...all, [key]:next }));
    records = next;
    render();
    status.dataset.tone = 'good';
    status.textContent = 'บันทึกบนเครื่องนี้แล้ว';
    return true;
  } catch {
    status.dataset.tone = 'error';
    status.textContent = 'บันทึกไม่ได้ พื้นที่จัดเก็บอาจเต็มหรือเบราว์เซอร์ปิดการจัดเก็บข้อมูล';
    return false;
  }
}
function fieldValue(record, field) {
  const value = record[field];
  if (field === 'amount') return baht.format(Number(value));
  if (field === 'minutes') return Number.isSafeInteger(record.durationSeconds) ? durationText(record.durationSeconds) : `${value} นาที`;
  if (field === 'when' && value && Number.isFinite(new Date(value).getTime())) return dates.format(new Date(value));
  return value;
}
function download(name, body, type) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const element = link(name, url);
  element.download = name;
  document.body.append(element);
  element.click();
  element.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
function addCalendar(record) {
  const escape = value => String(value || '').replace(/\\/g, '\\\\').replace(/\r\n|\r|\n/g, '\\n').replace(/([,;])/g, '\\$1');
  const date = value => value.replace(/[-:]/g,'') + '00';
  const utc = new Date().toISOString().replace(/[-:]|\.\d{3}/g,'');
  const summary = escape(record.kind + ' ' + record.name);
  const lines = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Kahub.biz//Personal Apps//TH','BEGIN:VEVENT',
    'UID:' + record.id + '@kahub.biz','DTSTAMP:' + utc,'DTSTART:' + date(record.when),
    'SUMMARY:' + summary,'DESCRIPTION:' + escape(record.note)];
  if (record.daily) lines.push('RRULE:FREQ=DAILY');
  lines.push('BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:' + (record.kind === 'นัดพบหมอ' ? '-PT1H' : 'PT0M'),
    'DESCRIPTION:' + summary,'END:VALARM','END:VEVENT','END:VCALENDAR');
  download('kahub-reminder.ics', lines.join('\r\n') + '\r\n', 'text/calendar;charset=utf-8');
  status.dataset.tone = '';
  status.textContent = 'เปิดไฟล์ .ics ด้วยแอปปฏิทิน นำเข้ารายการ แล้วตรวจว่าการแจ้งเตือนเปิดอยู่';
}
function contactCall(record) {
  const phone = String(record.phone || '').replace(/[^\d+]/g,'');
  return /^\+?\d{3,15}$/.test(phone) ? link('โทร ' + record.phone, 'tel:' + phone, 'button') : null;
}
function card(record, editable = true) {
  const article = node('article','', 'tool-card');
  article.append(node('h3',record[app.name]));
  const details = app.details.filter(field => record[field]).map(field => fieldValue(record,field));
  if (details.length) article.append(node('p',details.join('\n'),'muted'));
  if (key === 'certificates' && /^data:image\/(jpeg|png|webp);base64,/i.test(record.image || '')) {
    const image = node('img');
    image.src = record.image;
    image.alt = 'รูปใบประกาศ ' + record.course;
    article.append(image);
  }
  const buttons = node('div','','tool-controls');
  if (key === 'contacts') {
    const call = contactCall(record);
    if (call) buttons.append(call);
  }
  if (key === 'health') {
    if (record.when) buttons.append(action('เพิ่มในปฏิทิน',() => addCalendar(record)));
    if (record.kind === 'เตือนกินยา') {
      const takenToday = record.takenOn === localDate();
      buttons.append(action(takenToday ? 'กินแล้ววันนี้ · ยกเลิก' : 'บันทึกว่ากินแล้ววันนี้', () => {
        save(items => items.map(item => item.id === record.id
          ? { ...item, takenOn:item.takenOn === localDate() ? '' : localDate() } : item));
      }));
    }
  }
  if (editable) buttons.append(action('แก้ไข',() => edit(record)),action('ลบ',() => {
    if (confirm('ลบรายการนี้หรือไม่')) save(items => items.filter(item => item.id !== record.id));
  },'danger'));
  if (buttons.childElementCount) article.append(buttons);
  return article;
}
function render() {
  const controls = node('div','','tool-controls');
  const addLabels={certificates:'เพิ่มใบประกาศ',practice:'บันทึกการฝึก',health:'เพิ่มรายการเตือน',money:'เพิ่มรายรับ / รายจ่าย',contacts:'เพิ่มเบอร์สำคัญ'};
  const add=action(addLabels[key] ?? 'เพิ่มรายการ',() => edit(), 'button');add.id='primary-add';controls.append(add);
  const list = node('div','','tool-list');
  let visible = [...records];
  if (key === 'money') {
    const filter = node('input');
    filter.type = 'month';
    filter.value = month;
    filter.setAttribute('aria-label','เลือกเดือน');
    filter.addEventListener('change',() => { month = filter.value || localDate().slice(0,7); render(); });
    controls.append(filter);
    visible = visible.filter(record => !record.date || record.date.startsWith(month));
    const total = type => visible.filter(item => item.date && item.type === type).reduce((sum,item) => sum + Math.round(Number(item.amount)*100),0);
    const income = total('รายรับ'), expense = total('รายจ่าย');
    list.append(node('p',`รายรับ ${baht.format(income/100)} · รายจ่าย ${baht.format(expense/100)} · คงเหลือ ${baht.format((income-expense)/100)}`));
    if (visible.some(item => !item.date)) list.append(node('p','แก้ไขวันที่ของรายการเก่าเพื่อรวมเข้ายอดประจำเดือน','muted'));
  }
  if (key === 'practice') {
    timerPanel ??= createPracticeTimer(record=>{
      const date=new Date(record.startedAt);
      const day=new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,10);
      return save(items=>items.some(item=>item.id===record.id)?items:[
        {id:record.id,kind:record.kind,date:day,minutes:Math.max(1,Math.round(record.seconds/60)),durationSeconds:record.seconds},...items]);
    });
    const total=visible.reduce((sum,item)=>sum+(Number.isSafeInteger(item.durationSeconds)?item.durationSeconds:Math.round(Number(item.minutes||0)*60)),0);
    list.append(node('p','เวลาฝึกสะสม '+durationText(total),'practice-total'));
  }
  if (key === 'contacts') {
    list.append(node('h2','สายด่วนในประเทศไทย'), ...emergency.map(record => card(record,false)),
      link('ที่มาหมายเลขฉุกเฉิน', 'https://www.tourismthailand.org/Plan-Your-Trip/Useful-Call', ''),
      node('h2','เบอร์ที่บันทึก'));
    visible.sort((a,b) => Number(Boolean(b.isEmergency)) - Number(Boolean(a.isEmergency)));
  }
  if (key === 'health') visible.sort((a,b) => (a.when || '9999').localeCompare(b.when || '9999'));
  if (key === 'money' || key === 'practice') visible.sort((a,b) => (b.date || '').localeCompare(a.date || ''));
  if (!visible.length) list.append(node('p','ยังไม่มีรายการ เริ่มจากปุ่มด้านบนได้เลย','muted'));
  else list.append(...visible.map(record => card(record)));
  if(key==='practice'){
    const tabs=node('nav','','practice-switch');
    tabs.setAttribute('aria-label','มุมมองสมาธิ');
    for(const [id,label] of [['timer','จับเวลา'],['history','ประวัติ']]){
      const tab=action(label,()=>{
        if(practicePage!==id){practicePage=id;render();byId('practice-'+id)?.focus({preventScroll:true});}
      },'secondary');
      tab.id='practice-'+id;tab.setAttribute('aria-pressed',String(practicePage===id));tabs.append(tab);
    }
    if(practicePage==='timer')content.replaceChildren(tabs,timerPanel);
    else {add.textContent='เพิ่มบันทึกย้อนหลัง';content.replaceChildren(tabs,controls,list);}
  } else content.replaceChildren(controls,list);
}
function edit(record = {}) {
  byId('editor-title').textContent = record.id ? 'แก้ไขรายการ' : 'เพิ่มรายการ';
  form.replaceChildren();
  const message = node('p','','feedback');
  message.setAttribute('role','status');
  for (const [name,caption,type = 'text'] of app.fields) {
    const label = node('label',caption);
    const input = node(Array.isArray(type) ? 'select' : 'input');
    input.name = name;
    if (type === 'checkbox') label.className = 'check-field';
    if (Array.isArray(type)) {
      for (const option of type) input.add(new Option(option,option));
      input.value = type.includes(record[name]) ? record[name] : type[0];
    } else {
      input.type = type;
      if (type === 'checkbox') input.checked = Boolean(record[name]);
      else if (type === 'file') input.accept = 'image/jpeg,image/png,image/webp';
      else input.value = record[name] ?? (type === 'date' ? localDate() : '');
      if (type === 'number') {
        input.min = key === 'money' ? '0.01' : '1';
        input.step = key === 'money' ? '0.01' : '1';
      }
      if (type === 'text') input.maxLength = name === 'note' ? 1000 : 200;
    }
    input.required = !['note','branch','batchYear','relation','checkbox','file'].some(optional => optional === type || optional === name);
    label.append(input);
    form.append(label);
  }
  if (record.image) {
    const label = node('label','นำรูปเดิมออก','check-field');
    const checkbox = node('input');
    checkbox.type = 'checkbox';
    checkbox.name = 'removeImage';
    label.append(checkbox);
    form.append(label);
  }
  form.append(node('button','บันทึก'),message);
  form.onsubmit = async event => {
    event.preventDefault();
    const button = form.querySelector('button');
    button.disabled = true;
    message.dataset.tone = '';
    message.textContent = 'กำลังบันทึก…';
    try {
      const updated = { ...record, id:record.id || crypto.randomUUID() };
      for (const [name,,type] of app.fields) {
        const input = form.elements.namedItem(name);
        if (type === 'checkbox') updated[name] = input.checked;
        else if (type === 'number') updated[name] = Number(input.value);
        else if (type !== 'file') updated[name] = input.value.trim();
        if (input.required && !updated[name]) throw Error('กรุณากรอกข้อมูลที่จำเป็นให้ครบ');
      }
      if (key === 'practice' && Number.isSafeInteger(record.durationSeconds) && Number(updated.minutes)!==Number(record.minutes)) updated.durationSeconds=Math.round(updated.minutes*60);
      if (key === 'contacts' && !contactCall(updated)) throw Error('กรุณาตรวจสอบเบอร์โทร');
      if (key === 'certificates') {
        delete updated.imageData;
        if (form.elements.namedItem('removeImage')?.checked) delete updated.image;
        const photo = form.elements.namedItem('image').files[0];
        if (photo) {
          if (!/^image\/(jpeg|png|webp)$/.test(photo.type) || photo.size > 1024*1024) {
            throw Error('เลือกรูป JPG, PNG หรือ WebP ขนาดไม่เกิน 1 MB');
          }
          updated.image = await new Promise((resolve,reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = () => reject(Error('อ่านรูปไม่สำเร็จ'));
            reader.readAsDataURL(photo);
          });
        }
      }
      if (save(items => record.id ? items.map(item => item.id === record.id ? updated : item) : [updated,...items])) { dialog.close(); byId('primary-add')?.focus(); }
      else { message.dataset.tone = 'error'; message.textContent = status.textContent; }
    } catch (error) {
      message.dataset.tone = 'error';
      message.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
  dialog.showModal();
}
if (app) {
  const manifest = node('link');
  manifest.rel = 'manifest';
  manifest.href = './' + key + '.webmanifest';
  if(!document.body.dataset.appKey) document.head.append(manifest);
  document.title = app.title + ' | Kahub.biz';
  if(key==='practice')document.body.classList.add('practice-app');
  byId('title').textContent = app.title;
  byId('intro').textContent = key==='practice' ? 'ให้เวลากับตัวเองทีละนิด' : app.intro + ' ข้อมูลเก็บในเบราว์เซอร์นี้';
  try {
    const stored = readAll()[key];
    records = Array.isArray(stored) ? stored : [];
  } catch {
    status.textContent = 'เปิดข้อมูลเดิมไม่ได้ โปรดตรวจการตั้งค่าพื้นที่จัดเก็บของเบราว์เซอร์';
  }
  render();
} else {
  const list = node('div','','tool-list');
  for (const [id,entry] of Object.entries(apps)) {
    const card = node('article','','tool-card');
    card.append(node('h2',entry.title),node('p',entry.intro,'muted'),link('เปิดแอป', './' + id + '/preview.html', 'button'));
    list.append(card);
  }
  content.append(list);
}
window.addEventListener('beforeinstallprompt', event => {
  if (!app || document.body.dataset.appKey) return;
  event.preventDefault();
  const button = byId('install');
  button.hidden = false;
  button.onclick = async () => {
    button.hidden = true;
    await event.prompt();
  };
});
if ('serviceWorker' in navigator) navigator.serviceWorker.register(new URL('../sw.js',import.meta.url)).catch(() => {});
