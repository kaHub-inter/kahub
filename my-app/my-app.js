const qs = new URL(location.href).searchParams;
const mode = qs.get('kabiz');
const ids = {developing:'2013113774-WinH0ikP',published:'2013113776-uTfDKfSa'};
const el = id => document.getElementById(id);
const message = v => {el('status').textContent=v};
function action(label, onClick) {
  el('action').textContent=label; el('action').onclick=onClick; el('action').hidden=false;
}
let sdk;
function loadSDK(){
  return sdk ||= new Promise((resolve,reject)=>{
    const script=document.createElement('script');
    script.src='https://static.line-scdn.net/liff/edge/2/sdk.js'; script.referrerPolicy='no-referrer';
    script.onload=()=>window.liff ? resolve(window.liff) : reject(Error('LINE SDK unavailable'));
    script.onerror=()=>{script.remove();reject(Error('LINE SDK unavailable'));};
    document.head.append(script);
  }).catch(e=>{sdk=null;throw e});
}
function show(items) {
  for (const item of items) {
    if (!/^[a-z]+$/.test(item.id)||typeof item.title!=='string') continue;
    const li=document.createElement('li'); li.className='card';
    const title=document.createElement('h2'); title.textContent=item.title;
    const link=document.createElement('a'); link.className='button'; link.textContent='เปิดแอป';
    // Keep the existing access gate. Listing a purchase never grants access.
    link.href='/apps/'+encodeURIComponent(item.id)+'/';
    li.append(title,link); el('purchases').append(li);
  }
}
async function connect() {
  el('action').hidden=true; el('purchases').replaceChildren(); el('profile').hidden=true;
  message('กำลังเชื่อมต่อ LINE…');
  try {
    const liff=await loadSDK();
    await liff.init({liffId:ids[mode]});
    if(!liff.isLoggedIn()){
      message('เข้าสู่ระบบด้วย LINE เพื่อดูแอปของคุณ');
      if(!liff.isInClient()) action('เข้าสู่ระบบด้วย LINE',()=>{
        try { liff.login({redirectUri:new URL('/my-app/?kabiz='+mode,location.origin).href}); }
        catch {message('เปิดหน้าเข้าสู่ระบบไม่ได้ ลองอีกครั้งได้ค่ะ');}
      });
      return;
    }
    if(liff.isInClient()) el('open-line').hidden=true;
    const token=liff.getIDToken();
    if(!token) {
      message('LINE ยังไม่ได้ยืนยันบัญชี เปิดผ่าน LINE แล้วให้สิทธิ์ตามที่แอปขอ');
      return;
    }
    try {
      const profile=await liff.getProfile();
      el('name').textContent=profile.displayName||'บัญชี LINE ของฉัน';
      el('profile').hidden=false;el('avatar').hidden=true;
      const picture=profile.pictureUrl ? new URL(profile.pictureUrl):null;
      if(picture?.protocol==='https:' && ['profile.line-scdn.net','profile.line-apps.com'].includes(picture.hostname)){
        el('avatar').src=picture.href; el('avatar').hidden=false;
      }
    } catch { /* profile decoration is optional */ }
    message('กำลังตรวจรายการซื้อ…');
    const response=await fetch('/api/my-app',{method:'POST',cache:'no-store',credentials:'omit',
      headers:{'content-type':'application/json','authorization':'Bearer '+token},body:JSON.stringify({mode})});
    if(response.status===503){message('ระบบรายการซื้อยังไม่เปิดใช้ รหัสเดิมยังใช้ได้จากหน้าร้าน');return;}
    if(!response.ok)throw Error('Purchase lookup unavailable');
    const data=await response.json(); show(data.apps);
    message(data.apps.length?'แอปที่ซื้อด้วยบัญชี LINE นี้':'ยังไม่พบรายการซื้อใหม่ในบัญชี LINE นี้');
  } catch {message('ยังตรวจรายการซื้อไม่ได้ ลองอีกครั้งหรือติดต่อร้าน'); action('ลองอีกครั้ง',connect);}
}
el('avatar').onerror=()=>{el('avatar').hidden=true};
if (Object.hasOwn(ids,mode)) {
  el('open-line').href='https://miniapp.line.me/'+ids[mode]+'/my-app/?kabiz='+mode;
  connect();
} else { message('หน้านี้ยังอยู่ในช่วงทดสอบ รายการซื้อจะดูได้จาก LINE เมื่อเปิดระบบ'); }
