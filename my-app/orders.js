import {APPS} from '/payment/apps.js';
const query=new URL(location.href).searchParams;
const mode=query.get('kabiz'), admin=query.get('view')==='owner';
const ids={developing:'2013113774-WinH0ikP',published:'2013113776-uTfDKfSa'};
const el=id=>document.getElementById(id);
const msg=t=>el('status').textContent=t;
let liff, busy=false, slips=false;
const node=(tag,text)=>{const n=document.createElement(tag); if(text)n.textContent=text;return n};
function btn(name,cb){const b=node('button',name);b.className='button';b.type='button';b.onclick=cb;return b;}
function link(name,href){const a=node('a',name);a.className='button secondary';a.href=href;return a;}
const dialog=el('order-dialog'), detail=el('order-detail');
dialog.addEventListener('close',()=>detail.replaceChildren());
function showDialog(...nodes){
 const payment=nodes[0]?.classList.contains('payment-flow');
 dialog.classList.toggle('payment-sheet',Boolean(payment));
 if(payment) dialog.setAttribute('aria-labelledby','pay-title');
 else dialog.removeAttribute('aria-labelledby');
 detail.replaceChildren(...nodes);if(!dialog.open)dialog.showModal();
}
async function call(op,data={}){
 const token=liff?.getIDToken();if(!token)throw Error('login_required');
 const r=await fetch('/api/mini-orders',{method:'POST',cache:'no-store',credentials:'same-origin',headers:{'content-type':'application/json','authorization':'Bearer '+token},body:JSON.stringify({mode,op,...data})});
 const out=await r.json();if(!r.ok)throw Error(out.error||'unavailable');return out;
}
const messages={invalid_slip:'กรุณาเลือกไฟล์ JPG หรือ PNG ขนาดไม่เกิน 2 MB',slip_missing:'ไม่พบสลิปหรือหมดอายุ ให้ลูกค้าแนบใหม่',slip_changed:'สลิปเปลี่ยนแปลงหรือหมดอายุ กรุณาเปิดดูใหม่',confirm_slip:'กรุณาตรวจยอดและยืนยันก่อนอนุมัติ',not_ready:'ระบบออเดอร์ใหม่ยังไม่เปิดใช้ รหัสเดิมยังใช้จากหน้าร้านได้',owner_only:'หน้านี้สำหรับเจ้าของร้านเท่านั้น',login_required:'กรุณาเปิดผ่าน LINE และอนุญาตให้ยืนยันบัญชี',bank_reference_already_used:'เลขอ้างอิงนี้ถูกใช้ไปแล้ว กรุณาตรวจสลิป',check_reference_and_amount:'ตรวจยอด 9 บาท และกรอกเลขอ้างอิงให้ถูกต้อง',invalid_code:'รหัสไม่ถูกต้อง กรุณาตรวจอีกครั้ง',not_pending:'ออเดอร์นี้ไม่ได้อยู่ในสถานะรอตรวจยอด',not_found:'ไม่พบออเดอร์นี้ในบัญชีของคุณ'};
const report=e=>msg(messages[e.message]||'ยังเชื่อมต่อระบบออเดอร์ไม่ได้ กรุณาลองอีกครั้ง');
async function run(f){if(busy)return;busy=true;try{await f()}catch(e){report(e)}finally{busy=false}}
function paymentStep(number,title,summary){
 const step=node('div');step.className='pay-step';
 const badge=node('span',number);badge.className='pay-step-no';badge.setAttribute('aria-hidden','true');
 const copy=node('div'), info=node('p',summary);info.className='pay-note';copy.append(node('h3',title),info);step.append(badge,copy);return step;
}
function attachSlip(order,test){
 const panel=node('div');
 panel.append(node('h3','แนบสลิปในออเดอร์นี้'),node('p',test?'ใช้ภาพตัวอย่างเท่านั้น ห้ามโอนเงินจริง':'เลือก JPG หรือ PNG ไม่เกิน 2 MB หลักฐานจะถูกเข้ารหัสและลบภาพเมื่ออนุมัติ หรือหมดอายุหลัง 7 วัน'));
 const input=node('input');input.type='file';input.accept='image/jpeg,image/png';input.setAttribute('aria-label','แนบภาพสลิป');
 const feedback=node('p');feedback.setAttribute('role','status');
 const upload=btn(order.hasSlip?'ส่งสลิปใหม่':'ส่งสลิปให้ร้านตรวจ',()=>run(async()=>{
  const file=input.files?.[0];if(!file||!['image/jpeg','image/png'].includes(file.type)||file.size>2*1024*1024){feedback.textContent=messages.invalid_slip;return;}
  upload.disabled=true;feedback.textContent='กำลังส่งสลิป…';
  try{
   const image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});
   await call('upload-slip',{id:order.id,image});dialog.close();await reload();msg('ส่งสลิปแล้ว รอร้านตรวจยอด');
  }catch(e){feedback.textContent=messages[e.message]||'ส่งสลิปไม่สำเร็จ กรุณาลองอีกครั้ง';}
  finally{upload.disabled=false;}
 }));
 panel.append(input,upload,feedback);return panel;
}
function showPending(order,test){
 const box=node('div');
 if(test){box.append(node('h2',order.title),node('p','เลขออเดอร์: '+order.id),node('p','ออเดอร์ทดสอบ กรุณาอย่าโอนเงินจริง'));if(slips)box.append(attachSlip(order,true));showDialog(box);return}
 box.className='payment-flow';
 const title=node('h2','ชำระด้วยพร้อมเพย์');title.id='pay-title';title.className='pay-title';
 const summary=node('div');summary.className='pay-summary';
 const amount=node('strong','9 บาท');amount.className='pay-amount';summary.append(node('h3',order.title),amount);
 const image=node('img');image.src='/payment/promptpay-9.png';image.alt='QR พร้อมเพย์ ยอด 9 บาท';image.width=272;image.height=272;image.className='pay-qr';
 const download=node('div');download.className='pay-download';
 const save=link('บันทึก QR','/payment/promptpay-9.png');save.download='Kahub-PromptPay-9.png';download.append(save);
 const fallback=node('details');fallback.className='pay-fallback';fallback.append(node('summary','ดูเลขออเดอร์ (ถ้าต้องใช้)'),node('p',order.id));
 const draft='แจ้งชำระเงิน KaHub\n'+order.title+' · 9 บาท\nเลขออเดอร์: '+order.id;
 const actions=node('div');actions.className='pay-actions';
 const slip=link('ส่งสลิปใน LINE','https://line.me/R/oaMessage/%40027xedej/?'+encodeURIComponent(draft));slip.className='button';
 const approvalNote=node('p','ตรวจยอดแล้ว เปิดแอปได้ที่ «แอปของฉัน»');approvalNote.className='pay-note';
 if(slips){actions.append(attachSlip(order,false),approvalNote);slip.textContent='ติดต่อร้านทาง LINE';slip.href='https://line.me/R/ti/p/@027xedej';actions.append(slip);}else actions.append(slip,approvalNote);
 box.append(title,summary,paymentStep('1','สแกนหรือบันทึก QR','ตรวจชื่อผู้รับและยอดก่อนโอน'),image,download,paymentStep('2',slips?'แนบสลิป':'ส่งสลิปใน LINE',slips?'แนบรูปในหน้านี้ ระบบจับคู่กับออเดอร์ให้':'ส่งข้อความที่เตรียมไว้ แล้วแนบรูปสลิป'),fallback,actions);showDialog(box);
}
async function open(order,code){const result=await call('open',{id:order.id,code});if(result.url==='/apps/'+order.app+'/')location.assign(result.url);}
function showCode(order){
 return run(async()=>{const out=await call('code',{id:order.id});const input=node('input');input.type='text';input.autocomplete='off';input.setAttribute('aria-label','รหัสเปิดแอป');
 showDialog(node('h2','รหัสเปิด '+order.title),node('p','รหัสนี้ใช้ได้กับบัญชี LINE ของคุณเท่านั้น'),node('p',out.code),input,btn('ยืนยันและเปิดแอป',()=>run(()=>open(order,input.value.trim()))));});
}
function approval(order){
 if(slips)return run(async()=>{
  const out=await call('admin-slip',{id:order.id});
  const box=node('div');box.append(node('h2','ตรวจยอด '+order.title),node('p',order.id+' · ฿'+order.amount),node('p',mode==='developing'?'ภาพทดสอบเท่านั้น ไม่ต้องโอนเงิน':'ตรวจเงินเข้าจริงในแอปธนาคาร ดูยอด ผู้รับ วันเวลา และยืนยันว่ารายการนี้ยังไม่เคยใช้อนุมัติออเดอร์อื่น'));
  const image=node('img');image.src=out.image;image.alt='สลิปของออเดอร์นี้';image.style.cssText='display:block;max-width:100%;max-height:52vh;object-fit:contain;margin:12px auto';
  const feedback=node('p');feedback.setAttribute('role','status');
  const approve=btn(mode==='developing'?'อนุมัติทดสอบ':'ยืนยันเงินเข้าแล้ว · ปลดล็อก',()=>run(async()=>{
   approve.disabled=true;try{await call('approve',{id:order.id,amount:order.amount,confirmed:true,slipHash:out.hash});dialog.close();await reload();msg('อนุมัติแล้ว ลูกค้าเปิดแอปได้ทันที');}
   catch(e){feedback.textContent=messages[e.message]||'อนุมัติไม่สำเร็จ';approve.disabled=false;}
  }));
  box.append(image,approve,feedback);showDialog(box);
 });

 const bank=node('input');bank.type='text';bank.autocomplete='off';bank.setAttribute('aria-label','เลขอ้างอิงจากธนาคาร');
 const test=mode==='developing';
 const box=node('div');box.append(node('h2',test?'อนุมัติออเดอร์ทดสอบ':'ตรวจยอด '+order.id),node('p',test?'ขั้นนี้ไม่ต้องโอนเงิน':'หลังเช็กว่าเงินเข้า 9 บาทจริง ให้ใส่เลขอ้างอิงธนาคารก่อนอนุมัติ'));
 if(!test)box.append(bank);
 box.append(btn(test?'อนุมัติทดสอบ':'ยืนยันว่าตรวจยอดเข้าแล้ว 9 บาท',()=>run(async()=>{await call('approve',{id:order.id,bankRef:test?'TEST-'+order.id:bank.value,amount:9});dialog.close();await reload();})));
 showDialog(box);
}
async function reload(){
 const result=await call(admin?'admin-list':'list');const {orders}=result;slips=Boolean(result.slips);
 const pending = el('purchases');
 const ready = el('ready-apps');
 pending.replaceChildren();
 ready.replaceChildren();
 for (const order of orders) {
  const card = node('li');
  card.className = 'card order-card';
  const heading = node('h3', order.title);
  if (admin) {
   card.append(heading, node('p', order.id + ' · ' + (order.status === 'PENDING' ? (slips&&!order.hasSlip?'รอแนบสลิป':'รอตรวจยอด') : 'ตรวจยอดแล้ว')));
   if (order.status === 'PENDING'&&(!slips||order.hasSlip)) card.append(btn('ตรวจยอด', () => approval(order)));
   pending.append(card);
  } else if (order.status === 'PENDING') {
   const title = node('div');
   title.className = 'order-title';
   title.append(heading, node('strong', '฿9'));
   const steps = node('ol');
   steps.className = 'order-steps';
   const current = node('li', slips&&!order.hasSlip?'รอแนบสลิป':'รอตรวจยอด');
   current.setAttribute('aria-current', 'step');
   steps.append(node('li', '✓ สั่งซื้อ'), current, node('li', 'เปิดแอป'));
   card.classList.add('order-pending');
   card.append(title, steps, btn(slips?(order.hasSlip?'ดู/ส่งสลิปใหม่':'ชำระและแนบสลิป'):'ดูวิธีชำระ', () => showPending(order, mode === 'developing')));
   pending.append(card);
  } else {
   card.classList.add('order-ready');
   card.append(heading, btn('เปิดแอป ›', () => slips||order.opened ? run(() => open(order)) : showCode(order)));
   ready.append(card);
  }
 }
 el('pending-group').hidden = !pending.childElementCount;
 el('ready-group').hidden = !ready.childElementCount;
 msg(orders.length?(admin?'รายการออเดอร์ล่าสุด':'รายการของบัญชี LINE นี้'):(admin?'ยังไม่มีออเดอร์':'ยังไม่มีแอปที่ซื้อในบัญชีนี้'));
 if(!admin)el('buy').hidden=false;
}
async function connect(){
 try{
  const sdk=node('script'); sdk.src='https://static.line-scdn.net/liff/edge/2/sdk.js';sdk.referrerPolicy='no-referrer';
  await new Promise((ok,bad)=>{sdk.onload=ok;sdk.onerror=bad;document.head.append(sdk)});
  liff=window.liff;await liff.init({liffId:ids[mode]});
  if(!liff.isLoggedIn()){
   msg('เข้าสู่ระบบด้วย LINE เพื่อยืนยันบัญชี');
   if(!liff.isInClient()){const b=el('action');b.hidden=false;b.onclick=()=>liff.login({redirectUri:new URL(location.pathname+location.search,location.origin).href});}
   return;
  }
  if(liff.isInClient())el('open-line').hidden=true;
  await reload();
  try{if(!liff.isInClient())return;const p=await liff.getProfile();el('name').textContent=p.displayName||'บัญชี LINE';el('profile').hidden=false;const u=p.pictureUrl?new URL(p.pictureUrl):null;if(u?.protocol==='https:'&&['profile.line-scdn.net','profile.line-apps.com'].includes(u.hostname)){el('avatar').hidden=false;el('avatar').src=u.href;}}catch{}
 }catch(e){report(e)}
}
for(const [id,title] of Object.entries(APPS)){const o=node('option',title);o.value=id;el('product').append(o);}
el('order-button').onclick=()=>run(async()=>{const app=el('product').value;if(!app){msg('เลือกแอปก่อนสร้างออเดอร์');return}const {order,test}=await call('create',{app});await reload();if(order.status==='PENDING')showPending(order,test);});
el('avatar').onerror=()=>{el('avatar').hidden=true};
if (Object.hasOwn(ids,mode)){
 if(admin){document.querySelector('h1').textContent='หลังร้าน Kahub';document.title='หลังร้าน Kahub';}
 el('open-line').href='https://miniapp.line.me/'+ids[mode]+'/my-app/?kabiz='+mode+(admin?'&view=owner':'');
 connect();
} else msg('เปิดจาก LINE MINI App เพื่อยืนยันบัญชี');

