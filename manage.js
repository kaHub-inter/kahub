const $=id=>document.getElementById(id);
const KEY='kahub-app-link-drafts-v1';
const form=$('add-link'),message=$('owner-feedback'),output=$('catalog-output');
let published=null;
function status(text,tone=''){message.dataset.tone=tone;message.textContent=text;}
function item(row){
  if(typeof row?.title!=='string'||typeof row?.url!=='string')return null;
  const title=row.title.trim();
  if(!title||title.length>90||row.url.length>2048)return null;
  try{const url=new URL(row.url);return url.protocol==='https:'&&!url.username&&!url.password?{title,url:url.href}:null;}
  catch{return null;}
}
function get(){
  try{const data=JSON.parse(localStorage.getItem(KEY)??'[]');return Array.isArray(data)?data.map(item).filter(Boolean):null;}catch{return null;}
}
function save(rows){localStorage.setItem(KEY,JSON.stringify(rows));}
function render(){
  const rows=get();const list=$('owner-list');list.replaceChildren();
  if(!rows){status('อ่านร่างไม่ได้ กรุณาตรวจการตั้งค่าพื้นที่เก็บข้อมูล','error');return;}
  $("json-field").hidden=$("export-actions").hidden=!rows.length||published===null;
  output.value=published===null?'':JSON.stringify([...new Map([...published,...rows].map(r=>[r.url,r])).values()],null,2);
  if(!rows.length){const p=document.createElement('p');p.className='muted';p.textContent='ยังไม่มีร่าง';list.append(p);}
  for(const row of rows){
    const card=document.createElement('article');card.className='card draft-row';
    const title=document.createElement('strong');title.textContent=row.title;
    const link=document.createElement('a');link.className='tap-link';link.href=row.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='ลองเปิดลิงก์';
    const remove=document.createElement('button');remove.type='button';remove.className='secondary';remove.textContent='ลบร่าง';remove.setAttribute('aria-label','ลบร่าง '+row.title);
    const actions=document.createElement('div');actions.className='actions';actions.append(link,remove);
    remove.onclick=()=>{
      const current=get();
      if(!current){status('อ่านรายการร่างไม่ได้','error');return;}
      if(!confirm('ลบร่าง '+row.title+' หรือไม่?'))return;
      try{save(current.filter(r=>r.url!==row.url));render();status('ลบร่างแล้ว','good');form.elements.title.focus();}
      catch{status('ลบร่างไม่ได้ ลองใหม่อีกครั้ง','error');}
    };
    card.append(title,actions);list.append(card);
  }
}
form.addEventListener('input',()=>{form.elements.url.removeAttribute('aria-invalid');});
form.addEventListener('submit',event=>{
  event.preventDefault();
  const next=item({title:form.elements.title.value,url:form.elements.url.value.trim()});const rows=get();
  if(!next){form.elements.url.setAttribute('aria-invalid','true');status('กรอกชื่อแอปและใช้ลิงก์ https://','error');form.elements.url.focus();return;}
  if(!rows){status('อ่านรายการเดิมไม่ได้ จึงยังไม่บันทึก','error');return;}
  if(rows.length>=100&&!rows.some(r=>r.url===next.url)){status('ร่างเต็มแล้ว กรุณาลบร่างก่อนเพิ่มรายการ','error');return;}
  try{save([...rows.filter(r=>r.url!==next.url),next]);form.reset();render();status('บันทึกร่างบนเครื่องนี้แล้ว','good');form.elements.title.focus();}
  catch{status('บันทึกร่างไม่ได้ กรุณาตรวจพื้นที่เก็บข้อมูล','error');}
});
$('copy-catalog').onclick=async()=>{
  try{await navigator.clipboard.writeText(output.value);status('คัดลอกแล้ว ยังไม่ได้เผยแพร่','good');}
  catch{output.focus();output.select();status('เลือกข้อความแล้ว ใช้คำสั่งคัดลอกในเบราว์เซอร์');}
};
render();
(async()=>{
  status('กำลังโหลดรายการที่เผยแพร่อยู่…');
  try{
    const res=await fetch('./apps/catalog.json');
    if(!res.ok)throw Error();
    const data=await res.json();if(!Array.isArray(data)||data.some(row=>!item(row)))throw Error();
    published=data.map(item);render();status('');
  }catch{status('โหลดแค็ตตาล็อกไม่ได้ ยังบันทึกร่างได้ แต่ปิดการคัดลอกเพื่อป้องกันรายการเดิมหาย','error');}
})();
