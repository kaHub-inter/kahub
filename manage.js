const $=id=>document.getElementById(id);
const KEY='kahub-app-link-drafts-v1';
const form=$('add-link'),urlField=$('draft-url'),titleField=$('draft-title'),message=$('owner-feedback'),output=$('catalog-output');
let published=null,editUrl='',loadError=false;
function status(text,tone=''){message.dataset.tone=tone;message.textContent=text;}
function safeUrl(raw){
  let value=String(raw??'').trim();
  if(!value||value.length>2048||/\s/.test(value))return null;
  if(!/^[a-z][a-z0-9+.-]*:/i.test(value)) {
    if(!/^[a-z0-9_-]+(?:\.[a-z0-9_-]+)+(?:[/?#]|$)/i.test(value))return null;
    value='https://'+value;
  }
  try{const url=new URL(value);return url.protocol==='https:'&&!url.username&&!url.password&&url.hostname.includes('.')&&url.href.length<=2048?url:null;}catch{return null;}
}
function item(row){
  if(typeof row?.title!=='string'||typeof row?.url!=='string')return null;
  const title=row.title.trim().replace(/\s+/g,' '),url=safeUrl(row.url);
  return title&&title.length<=90&&url?{title,url:url.href}:null;
}
function get(){
  try{const vals=JSON.parse(localStorage.getItem(KEY)??'[]');return Array.isArray(vals)?vals.map(item).filter(Boolean):null;}
  catch{return null;}
}
function save(rows){localStorage.setItem(KEY,JSON.stringify(rows));}
function reset(){
  editUrl='';form.reset();
  for(const input of [urlField,titleField])input.removeAttribute('aria-invalid');
  $('owner-title').textContent='เพิ่มแอปใหม่';$('save-draft').textContent='บันทึกร่าง';$('cancel-edit').hidden=true;
}
function make(tag,value='',className=''){
  const el=document.createElement(tag);el.textContent=value;el.className=className;return el;
}
function action(label,handler,className='secondary'){
  const b=make('button',label,className);b.type='button';b.onclick=handler;return b;
}
function edit(row){
  editUrl=row.url;urlField.value=row.url;titleField.value=row.title;
  $('owner-title').textContent='แก้ไขร่าง';$('save-draft').textContent='บันทึกการแก้ไข';$('cancel-edit').hidden=false;
  status('กำลังแก้ไข '+row.title);titleField.focus();
}
async function copyForChat(row,control){
  const text='ช่วยเตรียมลงหน้าร้าน Kahub ให้หน่อยค่ะ\nชื่อแอป: '+row.title+'\nลิงก์: '+row.url;
  try {await navigator.clipboard.writeText(text);control.textContent='คัดลอกแล้ว';status('คัดลอกแล้ว วางในแชตออร่าได้เลย','good');}
  catch {const field=$('chat-copy');field.value=text;$('chat-copy-field').hidden=false;field.focus();field.select();status('เลือกข้อความให้แล้ว ใช้คำสั่งคัดลอกของเบราว์เซอร์ค่ะ');}
}
function render(){
  const rows=get(), list=$('owner-list');list.replaceChildren();
  if(!rows){status('อ่านรายการร่างไม่ได้ กรุณาตรวจพื้นที่เก็บข้อมูล','error');return;}
  $('advanced').hidden=!rows.length||published===null;
  output.value=published===null?'':JSON.stringify([...new Map([...published,...rows].map(r=>[r.url,r])).values()],null,2);
  if(!rows.length)list.append(make('p','ยังไม่มีร่าง','muted'));
  for(const row of rows){
    const card=make('article','','card draft-row');
    card.append(make('h3',row.title),make('p',new URL(row.url).hostname,'muted draft-domain'));
    const actions=make('div','','draft-main-actions');
    const open=make('a','ลองเปิด','button secondary');
    open.href=row.url;open.target='_blank';open.rel='noopener noreferrer';open.setAttribute('aria-label','ลองเปิด '+row.title);
    const editButton=action('แก้ไข',()=>edit(row));editButton.setAttribute('aria-label','แก้ไข '+row.title);
    actions.append(open,editButton);
    const extras=make('details');extras.append(make('summary','ตัวเลือกเพิ่มเติม'));
    const extraActions=make('div','','actions');
    const copy=action('คัดลอกให้ส่งออร่า',()=>copyForChat(row,copy));
    const del=action('ลบร่าง',()=>{
      const rows=get();if(!rows){status('อ่านรายการเดิมไม่ได้','error');return;}
      if(!confirm('ลบร่าง «'+row.title+'» หรือไม่?'))return;
      try{save(rows.filter(d=>d.url!==row.url));if(editUrl===row.url)reset();render();status('ลบร่างแล้ว','good');urlField.focus();}
      catch{status('ลบร่างไม่ได้ ลองใหม่อีกครั้ง','error');}
    });
    del.setAttribute('aria-label','ลบร่าง '+row.title);extraActions.append(copy,del);extras.append(extraActions);card.append(actions,extras);list.append(card);
  }
}
$('paste-url').onclick=async()=>{
  try{
    const pasted=(await navigator.clipboard.readText()).trim();const parsed=safeUrl(pasted);
    if(!parsed){status('ในคลิปบอร์ดยังไม่มีลิงก์ HTTPS ที่ใช้ได้','error');urlField.focus();return;}
    urlField.value=parsed.href;urlField.removeAttribute('aria-invalid');titleField.focus();status('วางลิงก์แล้ว');
  }catch{urlField.focus();status('แตะค้างที่ช่องลิงก์แล้วเลือก «วาง» ได้เลยค่ะ');}
};
$('cancel-edit').onclick=()=>{reset();status('ยกเลิกการแก้ไขแล้ว');urlField.focus();};
form.addEventListener('input',e=>e.target.removeAttribute('aria-invalid'));
form.addEventListener('submit',e=>{
  e.preventDefault();
  const next=item({title:titleField.value,url:urlField.value}),rows=get();
  if(!safeUrl(urlField.value)){urlField.setAttribute('aria-invalid','true');status('ใส่ลิงก์ที่ขึ้นต้นด้วย https:// หรือชื่อเว็บที่ถูกต้อง','error');urlField.focus();return;}
  if(!next){titleField.setAttribute('aria-invalid','true');status('ใส่ชื่อแอปก่อนบันทึกร่าง','error');titleField.focus();return;}
  if(!rows){status('อ่านร่างเดิมไม่ได้ จึงยังไม่บันทึก','error');return;}
  if(rows.some(d=>d.url===next.url&&d.url!==editUrl)){urlField.setAttribute('aria-invalid','true');status('ลิงก์นี้มีร่างอยู่แล้ว กดแก้ไขจากรายการด้านล่างได้ค่ะ','error');urlField.focus();return;}
  if(rows.length>=100&&!editUrl){status('ร่างเต็มแล้ว กรุณาลบร่างก่อนเพิ่มรายการ','error');return;}
  const editing=Boolean(editUrl);
  try{save([next,...rows.filter(d=>d.url!==editUrl)]);reset();render();status(editing?'บันทึกการแก้ไขแล้ว':'บันทึกร่างแล้ว ยังไม่เผยแพร่','good');}
  catch{status('บันทึกร่างไม่ได้ กรุณาตรวจพื้นที่เก็บข้อมูล','error');}
});
$('copy-catalog').onclick=async()=>{
  if(published===null)return;
  try{await navigator.clipboard.writeText(output.value);status('คัดลอกแล้ว ยังไม่ได้เผยแพร่','good');}
  catch{output.focus();output.select();status('เลือกข้อความแล้ว ใช้คำสั่งคัดลอกในเบราว์เซอร์');}
};
render();
(async()=>{
  try{
    const res=await fetch('./apps/catalog.json');if(!res.ok)throw Error();
    const data=await res.json();if(!Array.isArray(data)||data.some(r=>!item(r)))throw Error();
    published=data.map(item);render();
  }catch{loadError=true;if(!message.textContent)status('ยังร่างได้ แต่โหลดรายการเผยแพร่ไม่สำเร็จ จึงซ่อนตัวเลือก GitHub','error');}
})();
