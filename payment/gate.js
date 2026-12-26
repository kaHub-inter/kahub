import publicKey from './verify-key.js';
import {APPS} from './apps.js';
const names = Object.keys(APPS);
const known = id => names.includes(id);
const cookieName = id => 'kahub_paid_v1_' + id;
const b64re = /^[A-Za-z0-9_-]+$/;
const dec = value => Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
let publicVerifyKey;
export async function verifyCode(code, id){
  if (typeof code!=='string' || code.length>512 || !known(id)) return false;
  const [data,sig,...extra]=code.split('.');
  if(extra.length || !data || !sig || !b64re.test(data) || !b64re.test(sig))return false;
  try {
    const signature=dec(sig); if(signature.length!==64)return false;
    const token=JSON.parse(new TextDecoder().decode(dec(data)));
    if(token.v!==1 || token.a!==id || !/^[a-f0-9]{32}$/.test(token.n)) return false;
    publicVerifyKey ||= crypto.subtle.importKey('jwk',publicKey,{name:'ECDSA',namedCurve:'P-256'},false,['verify']);
    return await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},await publicVerifyKey,signature,new TextEncoder().encode(data));
  } catch { return false; }
}
const redirect=(path,status=303,headers={}) => new Response(null,{status,headers:{Location:path,'Cache-Control':'private, no-store',...headers}});
const error=(msg,status) => new Response(msg,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});
const cookieFrom=(h,name)=>h?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
async function verifyLineGrant(value,id,secret=process.env.KAHUB_ORDERS_SECRET){
  if(!secret||secret.length<48||!['developing','published'].includes(process.env.KAHUB_ORDERS_MODE))return false;
  const m=/^(\d{10})\.([a-f0-9]{64})$/.exec(value||'');
  const now=Math.floor(Date.now()/1000);
  if(!m||Number(m[1])<=now||Number(m[1])>now+605)return false;
  try{
    const enc=new TextEncoder();
    const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
    const sig=Uint8Array.from(m[2].match(/../g),v=>parseInt(v,16));
    return await crypto.subtle.verify('HMAC',key,sig,enc.encode('grant:v2:'+id+':'+m[1]));
  }catch{return false;}
}
export async function verifyBeamGrant(value,id,{env=process.env,lookupBeam}={}){
 const m=/^(KH-[A-F0-9]{20})\.(playground|production)\.(\d{10})\.([a-f0-9]{64})$/.exec(value||'');
 const secret=env.KAHUB_ORDERS_SECRET, now=Math.floor(Date.now()/1000);
 if(!m||!secret||secret.length<48||typeof lookupBeam!=='function'||Number(m[3])<=now||Number(m[3])>now+605)return false;
 const mode=m[2]==='production'?'published':'developing';
 if(env.KAHUB_ORDERS_MODE!==mode||(m[2]==='production'&&env.VERCEL_ENV!=='production')||(m[2]==='playground'&&env.VERCEL_ENV==='production'))return false;
 try{
  const enc=new TextEncoder();const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
  const sig=Uint8Array.from(m[4].match(/../g),v=>parseInt(v,16));
  if(!await crypto.subtle.verify('HMAC',key,sig,enc.encode('grant:v3:'+id+':'+m[1]+':'+m[2]+':'+m[3])))return false;
  return (await lookupBeam(m[1],id,m[2]))===true;
 }catch{return false;}
}
export async function routePayment(request,options={}){
  const url=new URL(request.url);
  let path;
  try{path=decodeURIComponent(url.pathname).replace(/\/{2,}/g,'/').toLowerCase();}catch{return error('ลิงก์ไม่ถูกต้อง',400);}
  const redeem=path.match(/^\/apps\/access\/([a-z]+)\/?$/);
  if(redeem){
    const id=redeem[1];if(!known(id))return error('ไม่พบแอป',404);
    const pay='/apps/checkout.html?app='+id;
    if(request.method!=='POST')return redirect(pay);
    const origin=request.headers.get('origin');
    if(origin && origin!==url.origin)return error('กรุณาเปิดจาก Kahub',403);
    if(!/^application\/x-www-form-urlencoded\b/i.test(request.headers.get('content-type')||''))return error('รูปแบบไม่ถูกต้อง',415);
    const length=Number(request.headers.get('content-length')||0);
    if(length>2048)return error('รหัสยาวเกินไป',413);
    const raw=await request.text();
    if(raw.length>2048)return error('รหัสยาวเกินไป',413);
    const code=(new URLSearchParams(raw).get('code')||'').trim();
    if(!await verifyCode(code,id))return redirect(pay+'&code=invalid');
    return redirect('/apps/'+id+'/',303,{'Set-Cookie':cookieName(id)+'='+code+'; Max-Age=31536000; Path=/apps; Secure; HttpOnly; SameSite=Lax'});
  }
  let id;
  if(/^\/apps(?:\/index(?:\.html)?)?\/?$/.test(path)) {
    const k=url.searchParams.get('app'); if(known(k))return redirect('/apps/'+k+'/',302);
  }
  const modern=path.match(/^\/apps\/([a-z]+)(?:\/index(?:\.html)?)?\/?$/);
  const legacy=path.match(/^\/apps\/(english|live)\.html\/?$/);
  if(modern&&known(modern[1]))id=modern[1];
  if(legacy)id=legacy[1];
  if(!id)return null;
  if(request.method!=='GET'&&request.method!=='HEAD')return error('ไม่รองรับคำขอ',405);
  const cookie=request.headers.get('cookie');
  if(!await verifyCode(cookieFrom(cookie,cookieName(id)),id) && !await verifyLineGrant(cookieFrom(cookie,'kahub_line_v2_'+id),id) && !await verifyBeamGrant(cookieFrom(cookie,'kahub_beam_v3_'+id),id,options))return redirect('/apps/checkout.html?app='+id,302);
  return 'pass-paid';
}
