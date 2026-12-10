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
function showDialog(...nodes){detail.replaceChildren(...nodes);if(!dialog.open)dialog.showModal();}
async function call(op,data={}){
 const token=liff?.getIDToken();if(!token)throw Error('login_required');
 const r=await fetch('/api/mini-orders',{method:'POST',cache:'no-store',credentials:'same-origin',headers:{'content-type':'application/json','authorization':'Bearer '+token},body:JSON.stringify({mode,op,...data})});
 const out=await r.json();if(!r.ok)throw Error(out.error||'unavailable');return out;
}
const messages={not_ready:'ระบบออเดอร์ใหม่ยังไม่เปิดใช้ รหัสเดิมยังใช้จากหน้าร้านได้',owner_only:'หน้านี้สำหรับเจ้าของร้านเท่านั้น',login_required:'กรุณาเปิดผ่าน LINE และอนุญาตให้ยืนยันบัญชี',bank_reference_already_used:'เลขอ้างอิงนี้ถูกใช้ไปแล้ว กรุณาตรวจสลิป',check_reference_and_amount:'ตรวจยอด 9 บาท และกรอกเลขอ้างอิงให้ถูกต้อง',invalid_code:'รหัสไม่ถูกต้อง กรุณาตรวจอีกครั้ง',not_pending:'ออเดอร์นี้ไม่ได้อยู่ในสถานะรอตรวจยอด',not_found:'ไม่พบออเดอร์นี้ในบัญชีของคุณ'};
const report=e=>msg(messages[e.message]||'ยังเชื่อมต่อระบบออเดอร์ไม่ได้ กรุณาลองอีกครั้ง');
async function run(f){if(busy)return;busy=true;try{await f()}catch(e){report(e)}finally{busy=false}}
function showPending(order,test){
 const box=node('div');
 box.append(node('h2',order.title),node('p','เลขออเดอร์: '+order.id));
 if(test){box.append(node('p','ออเดอร์ทดสอบ กรุณาอย่าโอนเงินจริง'));showDialog(box);return}
 box.append(node('p','โอน 9 บาทหลังตรวจชื่อผู้รับ แล้วส่งสลิปพร้อมเลขออเดอร์ทาง LINE'));
 const image=node('img');image.src='/payment/promptpay-9.png';image.alt='QR พร้อมเพย์ 9 บาท';image.width=176;image.height=176;
 const save=link('บันทึก QR','/payment/promptpay-9.png');save.download='Kahub-PromptPay-9.png';
 const copy=btn('คัดลอกเลขออเดอร์',async()=>{try{await navigator.clipboard.writeText(order.id+' '+order.title);copy.textContent='คัดลอกแล้ว'}catch{copy.textContent='คัดลอกเลขที่แสดงด้านบน'}});
 box.append(image,node('br'),save,copy,link('เปิด LINE เพื่อส่งสลิป','https://line.me/R/ti/p/@027xedej'));showDialog(box);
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
 const list=el('purchases');list.replaceChildren();
 for(const order of orders) {
  const card=node('li');card.className='card';card.append(node('h2',order.title));
  if(order.status==='PENDING'||admin)card.append(node('p',order.id+' · '+(order.status==='PENDING'?'รอตรวจยอด':'ตรวจยอดแล้ว')));
  if(admin) {
   if(order.status==='PENDING')card.append(btn('ตรวจยอด',()=>approval(order)));
  } else if(order.status==='PENDING')card.append(btn('ดูวิธีชำระ',()=>showPending(order,mode==='developing')));
  else card.append(btn('เปิดแอป',()=>order.opened?run(()=>open(order)):showCode(order)));
  list.append(card);
 }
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
  try{const p=await liff.getProfile();el('name').textContent=p.displayName||'บัญชี LINE';el('profile').hidden=false;const u=p.pictureUrl?new URL(p.pictureUrl):null;if(u?.protocol==='https:'&&['profile.line-scdn.net','profile.line-apps.com'].includes(u.hostname)){el('avatar').hidden=false;el('avatar').src=u.href;}}catch{}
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
