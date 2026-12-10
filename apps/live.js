const lessons = [
  ['เปิดไลฟ์ให้อยากฟังต่อ','บอกใน 20 วินาทีว่าไลฟ์นี้เหมาะกับใครและเขาจะได้เห็นอะไร',
    ['2 นาที: เขียนปัญหาของลูกค้าหนึ่งข้อ','5 นาที: อัดเปิดไลฟ์ 3 แบบด้วยมือถือ','3 นาที: ฟังย้อนหลังแล้วเก็บประโยคที่เข้าเรื่องเร็วที่สุด'],
    ['พูดชื่อร้านและสิ่งที่จะโชว์','เปิดด้วยประโยชน์ ไม่เกริ่นยาว'],
    'สวัสดีค่ะ จาก{shop} ใครกำลังมองหา{product} แต่ยังไม่แน่ใจว่าเหมาะกับตัวเองไหม วันนี้จะให้ดูของจริงและบอกวิธีเลือกค่ะ'],
  ['โชว์ของให้เห็นจริง','ให้ลูกค้าเห็นรายละเอียดที่อ่านจากรูปสินค้าอย่างเดียวไม่ได้',
    ['3 นาที: ตั้งกล้องให้เห็นสินค้าชัด','5 นาที: สาธิตใช้หนึ่งครั้งและถ่ายมุมใกล้หนึ่งมุม','4 นาที: ดูย้อนหลังว่าเสียงกับภาพช่วยกันอธิบายหรือไม่'],
    ['เห็นการใช้งานจริง','บอกข้อจำกัดหนึ่งข้ออย่างตรงไปตรงมา'],
    'มาดู{product}ใกล้ ๆ กันค่ะ จุดที่อยากให้สังเกตคือ ___ เดี๋ยวทำให้ดูหนึ่งรอบนะคะ เหมาะกับ ___ แต่ถ้าต้องใช้แบบ ___ แนะนำให้ลองดูตัวอื่นก่อนค่ะ'],
  ['ทำให้เห็นว่าเหมาะกับใคร','อธิบายหนึ่งสถานการณ์จริงแทนการไล่คุณสมบัติทั้งหมด',
    ['3 นาที: เลือกลูกค้าหนึ่งกลุ่ม','5 นาที: เล่าปัญหา วิธีใช้ และผลลัพธ์ที่สังเกตได้','3 นาที: ตัดคำชมที่พิสูจน์ไม่ได้ออก'],
    ['ยกตัวอย่างที่เล่าได้จริง','ไม่รับปากผลลัพธ์เกินข้อมูลที่มี'],
    'ถ้าปกติคุณต้อง ___ ลองใช้{product}แบบนี้ค่ะ เริ่มจาก ___ สิ่งที่สังเกตได้คือ ___ ถ้าเงื่อนไขของคุณต่างออกไป บอกในคอมเมนต์ได้ค่ะ'],
  ['ตอบคอมเมนต์ไม่เสียจังหวะ','ตอบให้จบหนึ่งคำถามก่อน แล้วค่อยพากลับเข้าสินค้าที่กำลังโชว์',
    ['3 นาที: เขียนคำถามยอดฮิตสามข้อ','5 นาที: ฝึกทวนคำถามและตอบสั้น ๆ ทีละข้อ','3 นาที: ซ้อมกรณีที่ยังไม่ทราบคำตอบ'],
    ['ไม่ขอข้อมูลส่วนตัวในคอมเมนต์','กล้าบอกว่าจะเช็กก่อนเมื่อยังไม่แน่ใจ'],
    'มีคนถามว่า{product}ใช้กับ ___ ได้ไหม ข้อนี้ตอบได้ว่า ___ ค่ะ ส่วนเรื่อง ___ ขอเช็กข้อมูลก่อนนะคะ ตอนนี้กลับมาดูวิธีใช้ตรงนี้กันค่ะ'],
  ['บอกราคาและเงื่อนไขชัด ๆ','ให้ลูกค้ารู้ก่อนสั่งว่าต้องจ่ายเท่าไรและได้อะไร',
    ['3 นาที: จดราคา ค่าส่ง และสิ่งที่รวมจริง','5 นาที: ซ้อมบอกเงื่อนไขใน 30 วินาที','2 นาที: ฟังซ้ำแล้วเช็กว่ามีค่าใช้จ่ายไหนตกหล่น'],
    ['ระบุราคาตามจริง','บอกเงื่อนไขก่อนชวนสั่ง'],
    '{product}ราคา ___ บาทค่ะ ราคานี้รวม ___ ค่าส่ง ___ ถ้ามีข้อจำกัดเรื่องรุ่นหรือระยะส่งคือ ___ ทวนข้อมูลนี้ก่อนกดสั่งนะคะ'],
  ['ชวนสั่งแบบไม่กดดัน','ให้คนที่สนใจรู้ว่ากดตรงไหนและจะเกิดอะไรขึ้นต่อ',
    ['3 นาที: เลือกช่องทางรับออเดอร์จริงหนึ่งช่อง','5 นาที: ซ้อมปิดการขายและทวนอีกครั้งสำหรับคนเพิ่งเข้ามา','3 นาที: ลองทำตามเส้นทางสั่งซื้อด้วยตนเองโดยไม่โอนเงินจริง'],
    ['บอกขั้นตอนถัดไปเพียงขั้นเดียว','ไม่ใช้จำนวนหรือเวลาจำกัดถ้าไม่มีจริง'],
    'ถ้าตัดสินใจแล้ว กด ___ เพื่อสั่ง{product}ได้เลยค่ะ หลังจากนั้นจะเห็น ___ ส่วนใครยังลังเล ถามก่อนก็ได้ค่ะ'],
  ['ซ้อมไลฟ์เต็มรอบ','รวมการเปิด โชว์ ตอบคำถาม และสรุปการสั่งให้จบในคลิปเดียว',
    ['2 นาที: เตรียมของ กล้อง และราคา','8 นาที: อัดซ้อมตั้งแต่เปิดจนจบ ไม่ต้องเริ่มใหม่เมื่อพูดสะดุด','5 นาที: ดูย้อนหลังแล้วจดหนึ่งสิ่งที่ทำดีและหนึ่งจุดที่จะปรับ'],
    ['มีการสาธิตและบอกราคาจริง','จบด้วยช่องทางถามหรือสั่งที่ชัด'],
    'สวัสดีค่ะ จาก{shop} วันนี้มาดู{product}กันค่ะ เริ่มจาก ___ นะคะ คำถามที่เจอบ่อยคือ ___ ราคา ___ บาทและได้ ___ สนใจให้กด ___ ขอบคุณที่มาดูด้วยกันค่ะ']
];
const phraseList = ['เปิด: วันนี้พามาดูของจริงก่อนตัดสินใจค่ะ','สาธิต: ตรงนี้ต่างกันอย่างไร เดี๋ยวลองให้ดูค่ะ','แก้ข้อสงสัย: ถ้าใช้กับ ___ แนะนำให้เช็ก ___ ก่อนค่ะ','ยังไม่แน่ใจ: ขอเช็กข้อมูลก่อนนะคะ ไม่อยากตอบให้คลาดเคลื่อน','สรุป: ใครเพิ่งเข้ามา ขอทวนสั้น ๆ ว่าราคาเท่าไรและได้อะไรค่ะ','ปิด: สนใจให้กด ___ ถ้ายังไม่แน่ใจ ส่งคำถามมาที่ ___ ได้ค่ะ'];
const $ = id => document.getElementById(id);
const key = 'kahub.live-practice.v1';
const state = { shop: '', product: '', day: 0, drafts: {}, checks: {}, done: {} };
let storageOK = true;
try {
  const saved = JSON.parse(localStorage.getItem(key) || 'null');
  if (saved && typeof saved === 'object') {
    for (const k of ['shop', 'product']) if (typeof saved[k] === 'string') state[k] = saved[k].slice(0, 80);
    if (Number.isInteger(saved.day) && saved.day >= 0 && saved.day < lessons.length) state.day = saved.day;
    lessons.forEach((_, i) => {
      if (typeof saved.drafts?.[i] === 'string') state.drafts[i] = saved.drafts[i].slice(0, 12000);
      if (Array.isArray(saved.checks?.[i])) state.checks[i] = [saved.checks[i][0] === true, saved.checks[i][1] === true];
      if (saved.done?.[i] === true) state.done[i] = true;
    });
  }
} catch { storageOK = false; }
function save() {
  try { localStorage.setItem(key, JSON.stringify(state)); storageOK = true; }
  catch { storageOK = false; }
  showStorage();
}
function showStorage() {
  $('storage').textContent = storageOK ? 'เก็บร่างและความคืบหน้าในเบราว์เซอร์นี้ ไม่ซิงก์ข้ามเครื่อง' : 'ยังบันทึกลงเครื่องไม่ได้ คัดลอกหรือดาวน์โหลดสคริปต์ก่อนปิดหน้านี้';
}
function scriptFor(i) {
  return state.drafts[i] ?? lessons[i][4].replace(/\{(shop|product)\}/g, (_, k) => state[k].trim() || (k === 'shop' ? '[ชื่อร้าน]' : '[สินค้า]'));
}
const dayButtons = lessons.map((lesson, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = 'วันที่ ' + (i + 1);
  b.setAttribute('aria-label', b.textContent + ': ' + lesson[0]);
  b.addEventListener('click', () => {
    state.day = i; save(); render(); $('feedback').textContent = 'เปิดบทฝึกวันที่ ' + (i + 1);
  });
  $('days').append(b);
  return b;
});
function list(id, values) {
  $(id).replaceChildren(...values.map(value => {
    const li = document.createElement('li');
    li.textContent = value;
    return li;
  }));
}
function completion() {
  const count = Object.values(state.done).filter(Boolean).length;
  $('progress').value = count;
  $('progress-text').textContent = 'ทำแล้ว ' + count + ' จาก 7 วัน';
  $('done').textContent = state.done[state.day] ? 'ยกเลิกเครื่องหมายเสร็จแล้ว' : 'ทำวันนี้เสร็จแล้ว';
}
function render() {
  const i = state.day;
  const [title, goal, steps, checks] = lessons[i];
  dayButtons.forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
  $('lesson-title').textContent = 'วันที่ ' + (i + 1) + ' · ' + title;
  $('goal').textContent = goal;
  list('steps', steps);
  $('checks').replaceChildren(...checks.map((check, j) => {
    const label = document.createElement('label');
    label.className = 'live-check';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = state.checks[i]?.[j] ?? false;
    input.addEventListener('change', () => {
      (state.checks[i] ??= [false,false])[j] = input.checked;
      save();
    });
    label.append(input, document.createTextNode(check));
    return label;
  }));
  $('script').value = scriptFor(i);
  completion();
}
for (const k of ['shop', 'product']) {
  $(k).value = state[k];
  $(k).addEventListener('input', () => {
    state[k] = $(k).value;
    $('script').value = scriptFor(state.day);
    save();
  });
}
$('script').addEventListener('input', () => { state.drafts[state.day] = $('script').value; save(); });
$('done').addEventListener('click', () => {
  const done = !state.done[state.day];
  state.done[state.day] = done; save(); completion();
  $('feedback').textContent = done ? 'ทำบทนี้เสร็จแล้ว' : 'ยกเลิกเครื่องหมายเสร็จแล้ว';
});
$('copy').addEventListener('click', async () => {
  const box = $('script');
  try {
    await navigator.clipboard.writeText(box.value);
    $('feedback').textContent = 'คัดลอกสคริปต์แล้ว';
  } catch {
    box.focus();
    box.select();
    let copied = false;
    try { copied = document.execCommand('copy'); } catch {}
    $('feedback').textContent = copied ? 'คัดลอกสคริปต์แล้ว' : 'เลือกข้อความให้แล้ว แตะค้างแล้วเลือกคัดลอก หรือกดดาวน์โหลด';
  }
});
$('download').addEventListener('click', () => {
  try {
    const url = URL.createObjectURL(new Blob(['\ufeff', $('lesson-title').textContent, '\n\n', $('script').value], { type: 'text/plain;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'kahub-live-day-' + (state.day + 1) + '.txt';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    $('feedback').textContent = 'ส่งไฟล์ไปยังเบราว์เซอร์แล้ว';
  } catch {
    $('feedback').textContent = 'ดาวน์โหลดไม่ได้ ลองกดคัดลอกแทน';
  }
});
list('phrases', phraseList);
showStorage();
render();
