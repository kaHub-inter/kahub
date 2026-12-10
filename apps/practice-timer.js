const key='kahub-practice-timer-v1';
const kinds=['สวดมนต์','นั่งสมาธิ','เดินจงกรม'];
const presets=[0,300,600,900,1200];

export function elapsedSeconds(startedAt,now=Date.now()){
  return Math.max(0,Math.floor((now-startedAt)/1000));
}
export function durationText(seconds){
  const n=Math.max(0,Math.floor(Number(seconds)||0));
  return Math.floor(n/60)+' นาที'+(n%60?' '+n%60+' วินาที':'');
}
function get(){
  const raw=localStorage.getItem(key);
  if(raw===null)return null;
  const v=JSON.parse(raw);
  if(!v||typeof v.id!=='string'||!Number.isFinite(v.startedAt)||v.startedAt<=0||!kinds.includes(v.kind))throw Error('อ่านเวลาที่บันทึกไว้ไม่ได้');
  return {...v,target:presets.includes(v.target)?v.target:0};
}
function node(tag,text='',className=''){
  const el=document.createElement(tag);el.textContent=text;el.className=className;return el;
}
function btn(label,style=''){
  const el=node('button',label,style);el.type='button';return el;
}
export function createPracticeTimer(onFinish){
  const box=node('section','','practice-space'),heading=node('h2','เวลาของคุณ');
  const select=node('select');select.id='timer-kind';select.append(...kinds.map(k=>new Option(k,k)));select.value='นั่งสมาธิ';
  const pick=node('label','กิจกรรม');pick.htmlFor='timer-kind';pick.append(select);
  const target=node('select');target.id='timer-target';target.append(...presets.map(n=>new Option(n?n/60+' นาที':'ไม่จำกัดเวลา',String(n))));target.value='0';
  const choose=node('label','ตั้งเวลา');choose.htmlFor='timer-target';choose.append(target);
  const settings=node('div','','practice-settings');settings.append(pick,choose);
  const clock=node('output','00:00:00','practice-clock');clock.setAttribute('aria-live','off');
  const mode=node('span','เวลาที่ผ่านไป','practice-mode');
  const ring=node('div','','practice-ring');ring.append(mode,clock);
  const status=node('p','','feedback');status.setAttribute('role','status');
  const cancel=btn('ยกเลิก','secondary'),start=btn('เริ่มฝึก'),stop=btn('หยุดและบันทึก');
  const controls=node('div','','actions practice-actions');controls.append(start,stop,cancel);
  box.append(heading,settings,ring,controls,status,node('p','ล็อกจอได้ เวลาอิงจากเวลาที่เริ่ม ไม่ส่งเสียงเตือนตอนจอล็อก','muted practice-note'));
  let running=null,interval=0,errorState=false,shownGoal=null;
  function say(text,tone=''){status.dataset.tone=tone;status.textContent=text;}
  function paint(){
    const elapsed=running?elapsedSeconds(running.startedAt):0;
    const goal=running?.target??Number(target.value);
    const seconds=goal?Math.max(0,goal-elapsed):elapsed;
    clock.textContent=[Math.floor(seconds/3600),Math.floor(seconds/60)%60,seconds%60].map(n=>String(n).padStart(2,'0')).join(':');
    mode.textContent=goal?'เวลาที่เหลือ':'เวลาที่ผ่านไป';
    ring.classList.toggle('is-running',Boolean(running)&&(!goal||seconds>0));
    ring.style.setProperty('--arc',goal?String(Math.min(360,Math.round(elapsed/goal*360)))+'deg':(running?(elapsed%60)*6+'deg':'0deg'));
    if(running&&goal&&seconds===0&&shownGoal!==running.id){shownGoal=running.id;say('ครบเวลาแล้ว กดบันทึกการฝึกได้เลย','good');}
    if(running)stop.textContent=goal&&seconds===0?'บันทึกการฝึก':'หยุดและบันทึก';
  }
  function render(){
    start.hidden=Boolean(running);stop.hidden=cancel.hidden=!running;
    start.disabled=errorState;select.disabled=target.disabled=Boolean(running);
    if(running){select.value=running.kind;target.value=String(running.target);}
    clearInterval(interval);interval=0;paint();
    if(running&&!document.hidden)interval=setInterval(paint,1000);
  }
  target.addEventListener('change',paint);
  function sync(){
    try{running=get();errorState=false;}
    catch{errorState=true;say('อ่านเวลาที่บันทึกไว้ไม่ได้ กรุณาตรวจการตั้งค่าพื้นที่เก็บข้อมูล','error');}
    render();
  }
  start.onclick=()=>{
    try{
      const old=get();
      if(old){running=old;render();say('มีการจับเวลาค้างอยู่แล้ว');return;}
      const v={id:crypto.randomUUID(),startedAt:Date.now(),kind:select.value,target:Number(target.value)};
      localStorage.setItem(key,JSON.stringify(v));running=v;render();say('เริ่มจับเวลาแล้ว','good');
    }catch{say('เริ่มจับเวลาไม่ได้ กรุณาอนุญาตให้เว็บเก็บข้อมูลบนเครื่อง','error');}
  };
  stop.onclick=()=>{
    stop.disabled=true;
    try{
      const active=get();if(!active){running=null;render();say('ไม่พบการจับเวลาที่กำลังทำอยู่');return;}
      const elapsed=elapsedSeconds(active.startedAt);
      const seconds=active.target?Math.min(active.target,elapsed):elapsed;
      if(seconds<1){say('ยังไม่ครบหนึ่งวินาที ลองกดหยุดอีกครั้งค่ะ');return;}
      if(!onFinish({...active,seconds})){say('บันทึกผลไม่ได้ เวลาที่เริ่มยังเก็บไว้ ลองบันทึกอีกครั้ง','error');return;}
      localStorage.removeItem(key);running=null;render();say('บันทึกแล้ว '+durationText(seconds),'good');
    }catch{say('บันทึกหรือปิดตัวจับเวลาไม่สำเร็จ กรุณาลองอีกครั้ง','error');}
    finally{stop.disabled=false;}
  };
  cancel.onclick=()=>{
    if(!confirm('ยกเลิกการจับเวลาครั้งนี้โดยไม่บันทึกใช่ไหม?'))return;
    try{localStorage.removeItem(key);running=null;render();say('ยกเลิกการจับเวลาแล้ว');}
    catch{say('ยกเลิกไม่ได้ ลองใหม่อีกครั้ง','error');}
  };
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pageshow',sync);
  window.addEventListener('storage',({key:changed})=>{if(changed===key||changed===null)sync();});
  sync();return box;
}
