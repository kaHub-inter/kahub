import {APPS} from '/payment/apps.js';
const query=new URL(location.href).searchParams;
const mode=query.get('kabiz'), admin=query.get('view')==='owner';
const ids={developing:'2013113774-WinH0ikP',published:'2013113776-uTfDKfSa'};
const el=id=>document.getElementById(id);
const msg=t=>el('status').textContent=t;
let liff, busy=false;
const node=(tag,text)=>{const n=document.createElement(tag); if(text)n.textContent=text;return n};
function btn(name,cb){const b=node('button',name);b.className='button';b.type='button';b.onclick=cb;return b;}
function link(name,href){const a=node('a',name);a.className='button secondary';a.href=href;return a;}
const dialog=el('order-dialog'), detail=el('order-detail');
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
 let out={};try{out=await r.json();}catch{}
 if(!r.ok)throw Error(out.error||'unavailable');return out;
}
const messages={not_ready:'ระบบออเดอร์ใหม่ยังไม่เปิดใช้ รหัสเดิมยังใช้จากหน้าร้านได้',owner_only:'หน้านี้สำหรับเจ้าของร้านเท่านั้น',login_required:'กรุณาเปิดผ่าน LINE และอนุญาตให้ยืนยันบัญชี',bank_reference_already_used:'เลขอ้างอิงนี้ถูกใช้ไปแล้ว กรุณาตรวจสลิป',check_reference_and_amount:'ตรวจยอด 9 บาท และกรอกเลขอ้างอิงให้ถูกต้อง',invalid_code:'รหัสไม่ถูกต้อง กรุณาตรวจอีกครั้ง',not_pending:'ออเดอร์นี้ไม่ได้อยู่ในสถานะรอตรวจยอด',not_found:'ไม่พบออเดอร์นี้ในบัญชีของคุณ'};
const report=e=>msg(messages[e.message]||'ยังเชื่อมต่อระบบออเดอร์ไม่ได้ กรุณาลองอีกครั้ง');
async function run(f){if(busy)return;busy=true;try{await f()}catch(e){report(e)}finally{busy=false}}
function paymentStep(number,title,summary){
 const step=node('div');step.className='pay-step';
 const badge=node('span',number);badge.className='pay-step-no';badge.setAttribute('aria-hidden','true');
 const copy=node('div'), info=node('p',summary);info.className='pay-note';copy.append(node('h3',title),info);step.append(badge,copy);return step;
}
async function goToStripeCheckout(order){
 msg('กำลังพาไปหน้าชำระเงิน Stripe…');
 const {url}=await call('checkout',{id:order.id});
 if(url){
  const target=new URL(url);
  if(target.origin!=='https://checkout.stripe.com')throw Error('unavailable');
  location.assign(target.href);
  return;
 }
 if(dialog.open)dialog.close();
 await reload();
 msg('กำลังตรวจสอบยอด กรุณากดอัปเดตสถานะอีกครั้ง');
}
function showPending(order,test){
 if(order.payment==='stripe'){goToStripeCheckout(order).catch(report);return;}
 const box=node('div');
 if(test){box.append(node('h2',order.title),node('p','เลขออเดอร์: '+order.id),node('p','ออเดอร์ทดสอบ กรุณาอย่าโอนเงินจริง'));showDialog(box);return}
 box.className='payment-flow';
 const title=node('h2','ชำระด้วยพร้อมเพย์');title.id='pay-title';title.className='pay-title';
 const summary=node('div');summary.className='pay-summary';
 const amount=node('strong','9 บาท');amount.className='pay-amount';summary.append(node('h3',order.title),amount);
 const image=node('img');image.src='/payment/promptpay-9.png';image.alt='QR พร้อมเพย์ ยอด 9 บาท';image.width=272;image.height=272;image.className='pay-qr';
 const download=node('div');download.className='pay-download';
 const saveHint=node('p','ถ้าบันทึกไม่ขึ้น ให้กดค้างที่รูป QR หรือแคปหน้าจอ');saveHint.className='pay-note';
 const save=btn('บันทึก QR',async()=>{
  try{
   const res=await fetch('/payment/promptpay-9.png');if(!res.ok)throw Error('unavailable');
   const blob=await res.blob();
   const file=new File([blob],'Kahub-PromptPay-9.png',{type:blob.type||'image/png'});
   if(navigator.canShare?.({files:[file]})&&navigator.share){await navigator.share({files:[file],title:'QR พร้อมเพย์ Kahub 9 บาท'});return;}
   const url=URL.createObjectURL(blob);
   const a=node('a');a.href=url;a.download='Kahub-PromptPay-9.png';document.body.append(a);a.click();a.remove();
   setTimeout(()=>URL.revokeObjectURL(url),4000);
  }catch(e){if(e?.name!=='AbortError')saveHint.textContent='กดค้างที่รูป QR ด้านบนเพื่อบันทึกรูป หรือแคปหน้าจอได้เลย';}
 });
 save.className='button secondary';
 download.append(save);
 const fallback=node('details');fallback.className='pay-fallback';fallback.append(node('summary','ดูเลขออเดอร์ (ถ้าต้องใช้)'),node('p',order.id));
 const draft='แจ้งชำระเงิน KaHub\n'+order.title+' · 9 บาท\nเลขออเดอร์: '+order.id;
 const actions=node('div');actions.className='pay-actions';
 const slip=link('ส่งสลิปใน LINE','https://line.me/R/oaMessage/%40027xedej/?'+encodeURIComponent(draft));slip.className='button';
 const approvalNote=node('p','ตรวจยอดแล้ว เปิดแอปได้ที่ «แอปของฉัน»');approvalNote.className='pay-note';
 actions.append(slip,approvalNote);
 box.append(title,summary,paymentStep('1','สแกนหรือบันทึก QR','ตรวจชื่อผู้รับและยอดก่อนโอน'),image,download,saveHint,paymentStep('2','ส่งสลิปใน LINE','ส่งข้อความที่เตรียมไว้ แล้วแนบรูปสลิป'),fallback,actions);showDialog(box);
}
async function open(order,code){const result=await call('open',{id:order.id,code});if(result.url==='/apps/'+order.app+'/')location.assign(result.url);}
function showCode(order){
 return run(async()=>{const out=await call('code',{id:order.id});const input=node('input');input.type='text';input.autocomplete='off';input.setAttribute('aria-label','รหัสเปิดแอป');
 showDialog(node('h2','รหัสเปิด '+order.title),node('p','รหัสนี้ใช้ได้กับบัญชี LINE ของคุณเท่านั้น'),node('p',out.code),input,btn('ยืนยันและเปิดแอป',()=>run(()=>open(order,input.value.trim()))));});
}
function approval(order){
 const bank=node('input');bank.type='text';bank.autocomplete='off';bank.setAttribute('aria-label','เลขอ้างอิงจากธนาคาร');
 const test=mode==='developing';
 const box=node('div');box.append(node('h2',test?'อนุมัติออเดอร์ทดสอบ':'ตรวจยอด '+order.id),node('p',test?'ขั้นนี้ไม่ต้องโอนเงิน':'หลังเช็กว่าเงินเข้า 9 บาทจริง ให้ใส่เลขอ้างอิงธนาคารก่อนอนุมัติ'));
 if(!test)box.append(bank);
 box.append(btn(test?'อนุมัติทดสอบ':'ยืนยันว่าตรวจยอดเข้าแล้ว 9 บาท',()=>run(async()=>{await call('approve',{id:order.id,bankRef:test?'TEST-'+order.id:bank.value,amount:9});dialog.close();await reload();})));
 showDialog(box);
}
async function reload(){
 const {orders}=await call(admin?'admin-list':'list');
 const pending = el('purchases');
 const ready = el('ready-apps');
 pending.replaceChildren();
 ready.replaceChildren();
 for (const order of orders) {
  const card = node('li');
  card.className = 'card order-card';
  const heading = node('h3', order.title);
  if (admin) {
   card.append(heading, node('p', order.id + ' · ' + (order.status === 'PENDING' ? 'รอตรวจยอด' : 'ตรวจยอดแล้ว')));
   if (order.status === 'PENDING' && order.payment==='manual') card.append(btn('ตรวจยอด', () => approval(order)));
   if (order.payment==='stripe') card.append(node('p','Stripe · '+order.amount+' บาท'));
   pending.append(card);
  } else if (order.status === 'PENDING') {
   const title = node('div');
   title.className = 'order-title';
   title.append(heading, node('strong', '฿'+order.amount));
   const steps = node('ol');
   steps.className = 'order-steps';
   const current = node('li', 'รอตรวจยอด');
   current.setAttribute('aria-current', 'step');
   steps.append(node('li', '✓ สั่งซื้อ'), current, node('li', 'เปิดแอป'));
   card.classList.add('order-pending');
   card.append(title, steps, btn(order.payment==='stripe'?'ชำระเงินผ่าน Stripe':'ดูวิธีชำระ', () => order.payment==='stripe' ? run(() => goToStripeCheckout(order)) : showPending(order, mode === 'developing')));
   pending.append(card);
  } else {
   card.classList.add('order-ready');
   card.append(heading, btn('เปิดแอป ›', () => (order.opened||order.payment==='stripe') ? run(() => open(order)) : showCode(order)));
   ready.append(card);
  }
 }
 el('pending-group').hidden = !pending.childElementCount;
 el('ready-group').hidden = !ready.childElementCount;
 msg(orders.length?(admin?'รายการออเดอร์ล่าสุด':'รายการของบัญชี LINE นี้'):(admin?'ยังไม่มีออเดอร์':'ยังไม่มีแอปที่ซื้อในบัญชีนี้'));
 el('refresh-orders').hidden=false;
 if(!admin){el('buy').hidden=false;if(!orders.length)el('buy').open=true;}
 return orders;
}
async function pollPaymentReturn(initialOrders){
 const hasPendingStripe=list=>Array.isArray(list)&&list.some(o=>o.status==='PENDING'&&o.payment==='stripe');
 if(!hasPendingStripe(initialOrders))return;
 msg('กำลังตรวจสอบการชำระเงินกับ Stripe…');
 const delays=[1500,2000,2500,3000,4000,5000,6000];
 for(const wait of delays){
  await new Promise(resolve=>setTimeout(resolve,wait));
  try{
   const latest=await reload();
   if(!hasPendingStripe(latest)){msg('ชำระเงินเรียบร้อยแล้ว เปิดใช้งานแอปได้เลย');return;}
  }catch{}
 }
 msg('ยังรอการยืนยันยอดจากธนาคาร กรุณารอสักครู่แล้วกด «อัปเดตสถานะ»');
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
  const initialOrders=await reload();
  if(!admin && query.get('payment')==='return')await pollPaymentReturn(initialOrders);
  const app=query.get('app');
  if(!admin && Object.hasOwn(APPS,app)){el('buy').open=true;el('product').value=app;}
  try{if(!liff.isInClient())return;const p=await liff.getProfile();el('name').textContent=p.displayName||'บัญชี LINE';el('profile').hidden=false;const u=p.pictureUrl?new URL(p.pictureUrl):null;if(u?.protocol==='https:'&&['profile.line-scdn.net','profile.line-apps.com'].includes(u.hostname)){el('avatar').hidden=false;el('avatar').src=u.href;}}catch{}
 }catch(e){report(e)}
}
for(const [id,title] of Object.entries(APPS)){const o=node('option',title);o.value=id;el('product').append(o);}
el('order-button').onclick=()=>run(async()=>{const app=el('product').value;if(!app){msg('เลือกแอปก่อนสร้างออเดอร์');return}const {order,test}=await call('create',{app});if(order.status==='PENDING'&&order.payment==='stripe'){await goToStripeCheckout(order);return;}await reload();if(order.status==='PENDING')showPending(order,test);});
el('refresh-orders').onclick=()=>run(reload);
el('avatar').onerror=()=>{el('avatar').hidden=true};
if (Object.hasOwn(ids,mode)){
 if(admin){document.querySelector('h1').textContent='หลังร้าน Kahub';document.title='หลังร้าน Kahub';}
 el('open-line').href='https://miniapp.line.me/'+ids[mode]+'/my-app/?kabiz='+mode+(admin?'&view=owner':'');
 connect();
} else msg('เปิดจาก LINE MINI App เพื่อยืนยันบัญชี');
