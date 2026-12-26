import {APPS} from '/payment/apps.js';
const query=new URL(location.href).searchParams;
const mode=query.get('kabiz'), admin=query.get('view')==='owner';
const ids={developing:'2013113774-WinH0ikP',published:'2013113776-uTfDKfSa'};
const el=id=>document.getElementById(id);
const msg=t=>el('status').textContent=t;
let liff, busy=false, beam=false;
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
 const out=await r.json();if(!r.ok)throw Error(out.error||'unavailable');return out;
}
const messages={not_ready:'ระบบออเดอร์ใหม่ยังไม่เปิดใช้ รหัสเดิมยังใช้จากหน้าร้านได้',owner_only:'หน้านี้สำหรับเจ้าของร้านเท่านั้น',login_required:'กรุณาเปิดผ่าน LINE และอนุญาตให้ยืนยันบัญชี',bank_reference_already_used:'เลขอ้างอิงนี้ถูกใช้ไปแล้ว กรุณาตรวจสลิป',check_reference_and_amount:'ตรวจยอด 9 บาท และกรอกเลขอ้างอิงให้ถูกต้อง',invalid_code:'รหัสไม่ถูกต้อง กรุณาตรวจอีกครั้ง',not_pending:'ออเดอร์นี้ไม่ได้อยู่ในสถานะรอตรวจยอด',not_found:'ไม่พบออเดอร์นี้ในบัญชีของคุณ'};
const report=e=>msg(messages[e.message]||'ยังเชื่อมต่อระบบออเดอร์ไม่ได้ กรุณาลองอีกครั้ง');
async function run(f){if(busy)return;busy=true;try{await f()}catch(e){report(e)}finally{busy=false}}
function paymentStep(number,title,summary){
 const step=node('div');step.className='pay-step';
 const badge=node('span',number);badge.className='pay-step-no';badge.setAttribute('aria-hidden','true');
 const copy=node('div'), info=node('p',summary);info.className='pay-note';copy.append(node('h3',title),info);step.append(badge,copy);return step;
}
function showPending(order,test){
 const box=node('div');
 if(order.provider==='beam'){if(!beam){box.append(node('h2',order.title),node('p','ระบบชำระเงินยังไม่พร้อม กรุณารอหรือติดต่อร้าน'));showDialog(box);return;}box.append(node('h2',order.title),node('p',test?'Beam Playground · ทดสอบ 9 บาท ไม่ใช้เงินจริง':'ยอด '+order.amount+' บาท · จ่ายครั้งเดียว'),btn(test?'ชำระทดสอบผ่าน Beam':'ชำระเงินผ่าน Beam',()=>run(async()=>{const result=await call('beam-pay',{id:order.id});if(result.state==='ACTIVE'){location.assign(result.url);return;} dialog.close();await reload();if(result.state==='CLOSED')msg('ลิงก์หมดอายุ กรุณาติดต่อร้านเพื่อตรวจสอบก่อนสั่งใหม่');if(result.state==='REFUNDED')msg('ออเดอร์นี้คืนเงินแล้ว');})));showDialog(box);return;}
 if(beam){box.append(node('h2',order.title),node('p','ออเดอร์เดิม กรุณาติดต่อร้านเพื่อตรวจยอดก่อนชำระเพิ่มเติม'));showDialog(box);return;}
 if(test){box.append(node('h2',order.title),node('p','เลขออเดอร์: '+order.id),node('p','ออเดอร์ทดสอบ กรุณาอย่าโอนเงินจริง'));showDialog(box);return}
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
 actions.append(slip,approvalNote);
 box.append(title,summary,paymentStep('1','สแกนหรือบันทึก QR','ตรวจชื่อผู้รับและยอดก่อนโอน'),image,download,paymentStep('2','ส่งสลิปใน LINE','ส่งข้อความที่เตรียมไว้ แล้วแนบรูปสลิป'),fallback,actions);showDialog(box);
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
 let result=await call(admin?'admin-list':'list');beam=Boolean(result.beam);
 if(beam&&!admin){for(const o of result.orders.filter(x=>x.status==='PENDING'&&x.provider==='beam').slice(0,3)){try{await call('beam-check',{id:o.id});}catch{}} result=await call('list');}
 const {orders}=result;
 if(beam&&mode==='published'){for(const option of el('product').options)if(option.value&&option.value!=='money')option.disabled=true;}
 const pending = el('purchases');
 const ready = el('ready-apps');
 pending.replaceChildren();
 ready.replaceChildren();
 for (const order of orders) {
  const card = node('li');
  card.className = 'card order-card';
  const heading = node('h3', order.title);
  if (admin) {
   card.append(heading, node('p', order.id + ' · ' + (order.status === 'REFUNDED'?'คืนเงินแล้ว':order.status === 'PENDING' ? 'รอตรวจยอด' : 'ตรวจยอดแล้ว')));
   if (order.status === 'PENDING'&&order.provider==='legacy') card.append(btn('ตรวจยอด', () => approval(order)));
   pending.append(card);
  } else if(order.status==='REFUNDED'){card.append(heading,node('p','คืนเงินแล้ว · ไม่สามารถเปิดแอปได้'));pending.append(card);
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
   card.append(title, steps, btn('ดูวิธีชำระ', () => showPending(order, mode === 'developing')));
   pending.append(card);
  } else {
   card.classList.add('order-ready');if(order.refunded>0)card.append(node('p','คืนเงินบางส่วน '+order.refunded+' บาท'));
   card.append(heading, btn('เปิดแอป ›', () => order.provider==='beam'||order.opened ? run(() => open(order)) : showCode(order)));
   ready.append(card);
  }
 }
 el('pending-group').hidden = !pending.childElementCount;
 el('ready-group').hidden = !ready.childElementCount;
 msg(orders.length?(admin?'รายการออเดอร์ล่าสุด':'รายการของบัญชี LINE นี้'):(admin?'ยังไม่มีออเดอร์':'ยังไม่มีแอปที่ซื้อในบัญชีนี้'));
 if(!admin)el('buy').hidden=false;
 if(beam&&!admin){const refresh=el('action');refresh.textContent='อัปเดตสถานะการชำระ';refresh.onclick=()=>run(reload);refresh.hidden=false;}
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
  const selected=query.get('buy');if(!admin&&beam&&Object.hasOwn(APPS,selected)){el('product').value=selected;el('buy').open=true;}
  try{if(!liff.isInClient())return;const p=await liff.getProfile();el('name').textContent=p.displayName||'บัญชี LINE';el('profile').hidden=false;const u=p.pictureUrl?new URL(p.pictureUrl):null;if(u?.protocol==='https:'&&['profile.line-scdn.net','profile.line-apps.com'].includes(u.hostname)){el('avatar').hidden=false;el('avatar').src=u.href;}}catch{}
 }catch(e){report(e)}
}
for(const [id,title] of Object.entries(APPS)){const o=node('option',title);o.value=id;el('product').append(o);}
const legacyLink=link('มีรหัสเดิม','/apps/checkout.html?legacy=1');
legacyLink.onclick=e=>{if(!Object.hasOwn(APPS,el('product').value)){e.preventDefault();msg('เลือกแอปที่มีรหัสเดิมก่อน');return;}legacyLink.href='/apps/checkout.html?legacy=1&app='+encodeURIComponent(el('product').value);};
el('buy').append(legacyLink);
window.addEventListener('pageshow',()=>{if(liff?.isLoggedIn())run(reload)});
el('order-button').onclick=()=>run(async()=>{const app=el('product').value;if(!app){msg('เลือกแอปก่อนสร้างออเดอร์');return}const {order,test}=await call('create',{app});await reload();if(order.status==='PENDING')showPending(order,test);else if(order.status==='REFUNDED')msg('ออเดอร์นี้คืนเงินแล้ว กรุณาติดต่อร้านก่อนซื้อใหม่');});
el('avatar').onerror=()=>{el('avatar').hidden=true};
if (Object.hasOwn(ids,mode)){
 if(admin){document.querySelector('h1').textContent='หลังร้าน Kahub';document.title='หลังร้าน Kahub';}
 el('open-line').href='https://miniapp.line.me/'+ids[mode]+'/my-app/?kabiz='+mode+(admin?'&view=owner':'');
 connect();
} else msg('เปิดจาก LINE MINI App เพื่อยืนยันบัญชี');
