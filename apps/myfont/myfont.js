import {getPdfLib,getPdfViewer} from './pdf-deps.js';
import {exportMarkedPdf} from './pdf-export.js';
const by=id=>document.getElementById(id);
const paper=by('paper'), ink=by('ink'), sheet=by('sheet'), region=by('writing');
const pageStatus=by('page-state'), workStatus=by('writing-state'), fileStatus=by('template-name'), exportStatus=by('export-state');
let source, view, strokes=[], page=0, active=null, busy=false, rendering=false, saved=true;
const panes=['form','write','save'];
let selected=null;
function showPane(key, focus=false){
  selected=key;
  for(const part of panes){
    by('choice-'+part).setAttribute('aria-expanded',String(part===key));
    by('pane-'+part).hidden=part!==key;
  }
  by('mf-disclosure').hidden=key===null;
  if(focus&&key)by('choice-'+key).focus();
}
for(const part of panes)by('choice-'+part).addEventListener('click',()=>showPane(selected===part?null:part));
for(const c of document.querySelectorAll('[data-show]'))c.addEventListener('click',()=>showPane(c.dataset.show,true));
showPane(null);
function sync(){
  by('previous').disabled=busy||rendering||page===0;
  by('following').disabled=busy||rendering||!view||page===view.numPages-1;
  by('undo').disabled=busy||rendering||!strokes[page]?.length;
  const hasInk=strokes.some(a=>a.length);
  by('export').disabled=busy||rendering||!hasInk;
  by('continue-write').hidden=!source||busy;
  by('need-form').hidden=!!source;
  by('save-hint').textContent=hasInk?'บันทึกไฟล์พร้อมลายมือไว้ในเครื่อง':'เขียนบนจอหรือเลือกรูปใน «เขียนลายมือ» ก่อนค่ะ';
  by('template-file').disabled=busy;by('print-template').disabled=busy||!source;by('download-template').disabled=busy||!source;
  pageStatus.textContent=view?'หน้า '+(page+1)+' / '+view.numPages:'';
}
function draw(){
  const ctx=ink.getContext('2d');ctx.clearRect(0,0,ink.width,ink.height);ctx.strokeStyle='#100d14';ctx.fillStyle='#100d14';ctx.lineCap='round';ctx.lineJoin='round';
  for(const {points,width} of strokes[page] || []){
    ctx.lineWidth=width*ink.width;
    const [x,y]=points[0];
    ctx.beginPath();
    if(points.length===1){ctx.arc(x*ink.width,y*ink.height,ctx.lineWidth/2,0,Math.PI*2);ctx.fill();continue;}
    ctx.moveTo(x*ink.width,y*ink.height);
    for(const [a,b] of points.slice(1))ctx.lineTo(a*ink.width,b*ink.height);
    ctx.stroke();
  }
}
async function render(){
  rendering=true;active=null;sync();
  try {
    const p=await view.getPage(page+1);
    const unit=p.getViewport({scale:1});
    const viewport=p.getViewport({scale:1200/unit.width});
    sheet.style.aspectRatio=unit.width+' / '+unit.height;
    paper.width=ink.width=Math.round(viewport.width);paper.height=ink.height=Math.round(viewport.height);
    await p.render({canvasContext:paper.getContext('2d'),viewport}).promise;draw();
    workStatus.textContent='';
  } catch {workStatus.textContent='เปิดหน้านี้ไม่สำเร็จ';}
  finally{rendering=false;sync();}
}
async function openPdf(bytes,name){
  if(busy)return;
  if(!saved&&!window.confirm('เปิดแบบฟอร์มใหม่แล้วลายมือที่ยังไม่ได้ดาวน์โหลดจะหายไป เปิดต่อไหม?'))return;
  let candidate;
  busy=true;sync();fileStatus.textContent='กำลังเปิดแบบฟอร์ม…';
  try {
    if(bytes.byteLength>15*1024*1024)throw Error('เลือก PDF ขนาดไม่เกิน 15 MB');
    const [pdfjs,lib]=await Promise.all([getPdfViewer(),getPdfLib()]);
    candidate=await pdfjs.getDocument({data:bytes.slice(),isEvalSupported:false,enableXfa:false,useSystemFonts:true}).promise;
    if(candidate.numPages!==4)throw Error('กรุณาเปิดแบบฟอร์ม PDF ที่มี 4 หน้า');
    const editable=await lib.PDFDocument.load(bytes);
    if(editable.getPages().some(p=>p.getRotation().angle%360))throw Error('กรุณาเลือกแบบฟอร์มที่ตั้งตรง');
    if(view)await view.destroy();
    source=bytes;view=candidate;page=0;saved=true;
    strokes=Array.from({length:view.numPages},()=>[]);
    region.hidden=false;fileStatus.textContent=name+' · '+view.numPages+' หน้า';exportStatus.textContent='';
    await render();
  } catch(error) {if(candidate&&candidate!==view)await candidate.destroy();fileStatus.textContent=error.message||'เปิดแบบฟอร์มไม่สำเร็จ';}
  finally {busy=false;sync();}
}
by('template-file').addEventListener('change',async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file)return;
  if(file.size>15*1024*1024){fileStatus.textContent='เลือก PDF ขนาดไม่เกิน 15 MB';return;}
  try {await openPdf(new Uint8Array(await file.arrayBuffer()),file.name);}
  catch {fileStatus.textContent='อ่านไฟล์ไม่ได้ ลองเลือก PDF อีกครั้ง';}
});
for(const [id,delta] of [['previous',-1],['following',1]])by(id).addEventListener('click',()=>{page+=delta;void render();});
by('zoom').addEventListener('click',e=>{const zoom=sheet.classList.toggle('zoomed');e.currentTarget.setAttribute('aria-pressed',String(zoom));e.currentTarget.textContent=zoom?'ขนาดพอดีจอ':'ขยาย';});
by('pan').addEventListener('click',e=>{const pan=ink.classList.toggle('panning');e.currentTarget.setAttribute('aria-pressed',String(pan));e.currentTarget.textContent=pan?'กลับไปเขียน':'เลื่อนกระดาษ';});
function coord(e){
  const r=ink.getBoundingClientRect();
  const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  return [Math.max(0,Math.min(1,x)), Math.max(0,Math.min(1,y))];
}
ink.addEventListener('pointerdown',e=>{
  if(busy||rendering||active||ink.classList.contains('panning')||e.button!==0)return;
  const stroke={width:.0034,points:[coord(e)]};
  strokes[page].push(stroke);active={id:e.pointerId,stroke};ink.setPointerCapture(e.pointerId);saved=false;draw();sync();
});
ink.addEventListener('pointermove',e=>{
  if(active?.id!==e.pointerId)return;
  const points=e.getCoalescedEvents?.();for(const p of points?.length?points:[e]){if(active.stroke.points.length<6000)active.stroke.points.push(coord(p));}
  draw();
});
for(const type of ['pointerup','pointercancel','lostpointercapture'])ink.addEventListener(type,e=>{if(active?.id===e.pointerId)active=null;});
by('undo').addEventListener('click',()=>{active=null;strokes[page].pop();saved=false;draw();sync();});
by('export').addEventListener('click',async()=>{
  busy=true;sync();exportStatus.textContent='กำลังเตรียม PDF…';
  try{
    const result=await exportMarkedPdf(source,strokes);
    const url=URL.createObjectURL(new Blob([result],{type:'application/pdf'}));
    const a=document.createElement('a');a.href=url;a.download='MyFont-Kit-handwriting.pdf';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    saved=true;exportStatus.textContent='ส่ง PDF ให้เบราว์เซอร์ดาวน์โหลดแล้ว';
  }catch {exportStatus.textContent='ทำ PDF ไม่สำเร็จ ลายมือยังอยู่ในหน้านี้ ลองใหม่ได้';}
  finally{busy=false;sync();}
});
sync();
by('print-template').addEventListener('click',()=>{
  if(!source)return;
  const url=URL.createObjectURL(new Blob([source],{type:'application/pdf'}));
  const tab=window.open(url,'_blank');
  if(tab){try{tab.opener=null;}catch{} fileStatus.textContent='เปิด PDF แล้ว ใช้เมนูพิมพ์ในหน้าที่เปิดใหม่';}
  else{const a=document.createElement('a');a.href=url;a.download='MyFont-Kit-form.pdf';document.body.append(a);a.click();a.remove();fileStatus.textContent='เปิดไฟล์ที่ดาวน์โหลด แล้วเลือกพิมพ์';}
  setTimeout(()=>URL.revokeObjectURL(url),120000);
});
by('download-template').addEventListener('click',()=>{
  if(!source)return;
  const url=URL.createObjectURL(new Blob([source],{type:'application/pdf'}));
  const a=document.createElement('a');a.href=url;a.download='MyFont-Kit-form.pdf';document.body.append(a);a.click();a.remove();
  fileStatus.textContent='ส่งแบบฟอร์มให้ดาวน์โหลดแล้ว';setTimeout(()=>URL.revokeObjectURL(url),60000);
});

import {startPaperScanner} from './paper-scanner.js';
startPaperScanner({goToSave:()=>showPane('save',true)});
