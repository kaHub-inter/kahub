import {pageCount,fullFrame,detectPage,validQuad,straighten} from './scan-geometry.mjs';
import {photosToPdf} from './pdf-export.js';
import {getPdfLib} from './pdf-deps.js';
const by=id=>document.getElementById(id);
export function startPaperScanner({goToSave}){
  const camera=by('camera-photo'), gallery=by('paper-photos'), actions=by('scan-actions'), progress=by('scan-progress'), message=by('paper-selection');
  const stage=by('scan-frame'), preview=by('scan-preview'), review=by('scan-review'), save=by('paper-export'), list=by('paper-list'), output=by('paper-status'), next=by('go-save-photos');
  const handles=[...stage.querySelectorAll('.scan-handle')];
  const polygon=by('scan-outline').querySelector('polygon');
  const hint=by('scan-instructions');
  const confirm=by('scan-confirm'), retry=by('scan-retry');
  const pages=[];
  let queue=[],current=null,points=[],working=false, mode=gallery, drag;
  function refresh(){
    const n=pages.length,complete=n===pageCount;
    progress.textContent=complete?'ครบ 4 หน้าแล้ว':'เก็บแล้ว '+n+' / 4 หน้า · ต่อไปหน้า '+(n+1);
    save.disabled=!complete||working;
    next.hidden=!complete;
    actions.hidden=complete||!!current||working;
    confirm.disabled=working||!validQuad(points);
    retry.disabled=working;
    by('scan-camera').textContent=n?'ถ่ายหน้าถัดไป':'สแกนด้วยกล้อง';
  }
  function corners(){
    polygon.setAttribute('points',points.map(([x,y])=>[x*100,y*100].join(',')).join(' '));
    points.forEach(([x,y],i)=>{handles[i].style.left=(x*100)+'%';handles[i].style.top=(y*100)+'%';});
    confirm.disabled=working||!validQuad(points);
  }
  function move(i,x,y){points[i]=[Math.max(0,Math.min(x,1)),Math.max(0,Math.min(y,1))];corners();}
  handles.forEach((h,i)=>{
    h.addEventListener('pointerdown',e=>{drag=e.pointerId;h.setPointerCapture(e.pointerId);e.preventDefault();});
    h.addEventListener('pointermove',e=>{if(drag!==e.pointerId)return;const r=stage.getBoundingClientRect();move(i,(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height);});
    for(const kind of ['pointerup','pointercancel','lostpointercapture'])h.addEventListener(kind,()=>{drag=undefined;});
    h.addEventListener('keydown',e=>{
      const v={ArrowLeft:[-.015,0],ArrowRight:[.015,0],ArrowUp:[0,-.015],ArrowDown:[0,.015]}[e.key];
      if(v){e.preventDefault();move(i,points[i][0]+v[0],points[i][1]+v[1]);}
    });
  });
  async function inspectNext(){
    if(!queue.length||working||pages.length===pageCount)return;
    const file=queue.shift();working=true;refresh();message.textContent='กำลังเปิดรูป…';
    try{
      const bytes=await file.arrayBuffer();
      const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))).join('-');
      if(pages.some(p=>p.hash===hash))throw Error('รูปนี้ถูกใช้แล้ว เลือกรูปหน้าที่ '+(pages.length+1));
      const bitmap=await createImageBitmap(file);
      const scale=Math.min(1,1850/Math.max(bitmap.width,bitmap.height));
      preview.width=Math.max(2,Math.round(bitmap.width*scale));
      preview.height=Math.max(2,Math.round(bitmap.height*scale));
      const ctx=preview.getContext('2d',{willReadFrequently:true});
      ctx.fillStyle='#fff';ctx.fillRect(0,0,preview.width,preview.height);ctx.drawImage(bitmap,0,0,preview.width,preview.height);bitmap.close();
      const thumb=document.createElement('canvas');const k=300/Math.max(preview.width,preview.height);thumb.width=Math.max(2,Math.round(preview.width*k));thumb.height=Math.max(2,Math.round(preview.height*k));
      const cx=thumb.getContext('2d');cx.drawImage(preview,0,0,thumb.width,thumb.height);
      const found=detectPage(cx.getImageData(0,0,thumb.width,thumb.height));
      points=(found||fullFrame).map(a=>[...a]);current={hash};
      stage.style.aspectRatio=preview.width+' / '+preview.height;
      review.hidden=false;corners();
      hint.textContent=found?'ตรวจกรอบหน้า '+(pages.length+1)+' แล้วลากมุมถ้าต้องแก้':'ยังจับขอบไม่ชัด ลากจุดทั้ง 4 ไปที่มุมกระดาษหน้า '+(pages.length+1);
      message.textContent='';
    }catch(error){message.textContent=error.message||'เปิดรูปไม่ได้ ลองถ่ายใหม่';queue=[];}
    finally{working=false;refresh();}
  }
  for(const [button,input] of [[by('scan-camera'),camera],[by('scan-gallery'),gallery]])button.addEventListener('click',()=>{mode=input;input.click();});
  for(const input of [camera,gallery])input.addEventListener('change',()=>{
    if(working||current||pages.length===pageCount){input.value='';return;}
    const files=[...input.files];input.value='';
    const accepted=files.filter(f=>f.size>0&&f.size<=20*1024*1024);
    if(accepted.length!==files.length){message.textContent='เลือกรูปขนาดไม่เกิน 20 MB ต่อไฟล์';return;}
    if(accepted.length>pageCount-pages.length){message.textContent='เลือกได้อีก '+(pageCount-pages.length)+' รูป';return;}
    queue=accepted;void inspectNext();
  });
  function closeReview(){current=null;points=[];review.hidden=true;preview.width=1;preview.height=1;}
  retry.addEventListener('click',()=>{closeReview();queue=[];refresh();mode.click();});
  confirm.addEventListener('click',async()=>{
    if(working||!current||!validQuad(points)||pages.length===pageCount)return;
    working=true;refresh();message.textContent='กำลังจัดกระดาษให้ตรง…';
    try{
      const ctx=preview.getContext('2d'), src=ctx.getImageData(0,0,preview.width,preview.height);
      const dst=document.createElement('canvas');dst.width=1200;dst.height=1697;
      const dc=dst.getContext('2d');dc.putImageData(new ImageData(straighten(src,dst,points),dst.width,dst.height),0,0);
      const blob=await new Promise(resolve=>dst.toBlob(resolve,'image/jpeg',.94));
      if(!blob)throw Error('เก็บรูปไม่ได้ ลองอีกครั้ง');
      const record={hash:current.hash,blob};
      pages.push(record);closeReview();
      const li=document.createElement('li'),img=document.createElement('img');
      img.src=URL.createObjectURL(blob);img.alt='';li.append(img,document.createTextNode('หน้า '+pages.length+' พร้อมแล้ว'));
      const discard=document.createElement('button');discard.type='button';discard.className='secondary';discard.textContent='ลบรูปท้ายชุด';
      discard.addEventListener('click',()=>{
        if(working||current||pages.at(-1)!==record)return;
        URL.revokeObjectURL(img.src);pages.pop();li.remove();output.textContent='';refresh();
      });
      li.append(discard);list.append(li);message.textContent='';
      if(pages.length===pageCount){queue=[];goToSave();output.textContent='สแกนครบ 4 หน้า พร้อมบันทึก PDF';}
    }catch(error){message.textContent=error.message||'เก็บรูปไม่ได้';}
    finally{working=false;refresh();void inspectNext();}
  });
  save.addEventListener('click',async()=>{
    if(working||pages.length!==pageCount)return;
    working=true;refresh();output.textContent='กำลังทำ PDF…';
    try{
      const bytes=await photosToPdf(pages.map(p=>p.blob),await getPdfLib());
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      const a=document.createElement('a');a.href=url;a.download='MyFont-Kit-scan-4-pages.pdf';document.body.append(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),60000);output.textContent='ส่ง PDF 4 หน้าให้ดาวน์โหลดแล้ว';
    }catch{output.textContent='ทำ PDF ไม่สำเร็จ ลองใหม่ได้ค่ะ';}
    finally{working=false;refresh();}
  });
  refresh();
}
