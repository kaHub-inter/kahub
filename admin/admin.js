const $=id=>document.getElementById(id);
const mode=new URL(location.href).searchParams.get('kabiz')==='developing'?'developing':'published';
const ids={developing:'2013113774-WinH0ikP',published:'2013113776-uTfDKfSa'};
const status=$('status'),editor=$('editor'),form=$('form');let liff,editing=null,busy=false;
const labels={DRAFT:'ฉบับร่าง',PREVIEW:'แสดงตัวอย่าง',HIDDEN:'ซ่อน'};
const errors={not_ready:'ระบบยังไม่เปิดใช้งาน',owner_only:'เฉพาะเจ้าของร้านเท่านั้น',login_required:'กรุณาเข้าสู่ระบบ LINE',invalid_product:'ตรวจสอบข้อมูลและลิงก์ HTTPS',changed:'ข้อมูลถูกแก้ไขแล้ว กรุณาโหลดรายการใหม่',unavailable:'เชื่อมต่อฐานข้อมูลไม่สำเร็จ'};
const element=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n};
async function call(op,data={},endpoint='/api/catalog'){
 const token=liff?.getIDToken();if(!token)throw Error('login_required');
 const r=await fetch(endpoint,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({mode,op,...data})});
 const out=await r.json();if(!r.ok)throw Error(out.error||'unavailable');return out;
}
const readable=e=>errors[e.message]||'เกิดข้อผิดพลาด กรุณาลองใหม่';
async function reloadOrders(){
 const list=$('order-list'), stat=$('order-status');
 $('reload-orders').disabled=true;
 try{
  const {orders}=await call('admin-list',{},'/api/mini-orders');
  if(!Array.isArray(orders))throw Error('unavailable');
  list.replaceChildren();
  for(const o of orders){
   const row=element('li'), label=element('div');
   label.append(element('strong',o.title||o.app),element('small',o.id));
   const status=o.status==='APPROVED'?'ซื้อแล้ว':o.status==='PENDING'?'รอชำระเงิน':o.status==='PAID'?'ชำระแล้ว':o.status==='FAILED'?'ชำระไม่สำเร็จ':o.status==='CANCELLED'?'ยกเลิก':'ตรวจสอบสถานะ';
   row.append(label,element('span',status),element('strong',Number.isFinite(o.amount)?'฿'+o.amount:'—'));
   list.append(row);
  }
  stat.textContent=orders.length?'ออเดอร์ล่าสุด '+orders.length+' รายการ':'ยังไม่มีออเดอร์';
 }catch(e){list.replaceChildren();stat.textContent=readable(e)}
 finally{$('reload-orders').disabled=false}
}
function open(p){
 editing=p;form.reset();$('error').textContent='';$('form-title').textContent=p?'แก้ไขแอป':'เพิ่มแอป';
 if(p)for(const k of ['title','category','summary','previewUrl','artworkUrl','version','status'])form.elements[k].value=p[k];
 if(p)form.elements.price.value=p.priceSat/100;
 editor.showModal();
}
async function reload(){
 const {products}=await call('list');$('count').textContent=products.length;$('drafts').textContent=products.filter(p=>p.status==='DRAFT').length;$('previews').textContent=products.filter(p=>p.status==='PREVIEW').length;
 const list=$('list');list.replaceChildren();
 if(!products.length)list.append(element('p','ยังไม่มีแอปใหม่ กดเพิ่มแอปเพื่อเริ่มต้น'));
 for(const p of products){
  const card=element('article'),copy=element('div'),pic=element('div',p.title.slice(0,1));pic.className='placeholder';
  copy.append(element('strong',p.title),element('p',labels[p.status]+' · ฿'+p.priceSat/100+' · v'+p.version));
  const b=element('button','แก้ไข');b.type='button';b.className='secondary';b.onclick=()=>open(p);card.append(pic,copy,b);list.append(card);
 }
 $('workspace').hidden=false;status.textContent=mode==='developing'?'บัญชีเจ้าของร้าน · โหมดทดสอบ':'บัญชีเจ้าของร้าน';
 void reloadOrders();
}
$('reload-orders').onclick=()=>void reloadOrders();
$('new').onclick=()=>open(null);$('close').onclick=()=>editor.close();
$('orders').href='/my-app/?kabiz='+mode+'&view=owner';
form.onsubmit=async e=>{
 e.preventDefault();if(busy)return;busy=true;$('save').disabled=true;$('error').textContent='';
 try{
  const data=Object.fromEntries(new FormData(form));data.priceSat=Math.round(Number(data.price)*100);delete data.price;
  if(editing){data.id=editing.id;data.revision=editing.revision}
  await call('save',data);editor.close();await reload();status.textContent='บันทึกเรียบร้อย';
 }catch(e){$('error').textContent=readable(e);if(!editor.open)status.textContent=readable(e)}finally{busy=false;$('save').disabled=false}
};
async function init(){
 const sdk=element('script');sdk.src='https://static.line-scdn.net/liff/edge/2/sdk.js';sdk.referrerPolicy='no-referrer';
 await new Promise((ok,bad)=>{sdk.onload=ok;sdk.onerror=bad;document.head.append(sdk)});
 liff=window.liff;await liff.init({liffId:ids[mode]});
 if(!liff.isLoggedIn()){status.textContent='เข้าสู่ระบบเพื่อยืนยันว่าเป็นเจ้าของร้าน';$('login').hidden=false;$('login').onclick=()=>liff.login({redirectUri:location.href});return}
 await reload();
}
init().catch(e=>status.textContent=readable(e));
