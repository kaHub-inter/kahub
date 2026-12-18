import {createHmac,randomBytes,timingSafeEqual,createHash,createCipheriv,createDecipheriv} from 'node:crypto';
import {APPS} from '../payment/apps.js';
const CHANNEL={developing:'2013113774',published:'2013113776'};
const validId=x=>typeof x==='string'&&/^KH-[A-F0-9]{20}$/.test(x);
const actor=(key,id)=>createHmac('sha256',key).update('kahub-orders-v1:'+id).digest('hex');
const codeFor=(key,id,app,owner)=>'KA-'+createHmac('sha256',key).update('redeem:'+id+':'+app+':'+owner).digest('hex').slice(0,24).toUpperCase();
const equals=(a,b)=>typeof a==='string'&&a.length===b.length&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const publicOrder=r=>({id:r.id,app:r.app,title:APPS[r.app],amount:9,status:r.status,opened:Boolean(r.opened_at)});
// Private receipt storage; no user-supplied URL or executable image formats.
const maxSlip=2*1024*1024;
const receiptKey=secret=>createHmac('sha256',secret).update('kahub-receipt-encryption-v1').digest();
function parseSlip(value){
 if(typeof value!=='string'||value.length>Math.ceil(maxSlip/3)*4+40)return null;
 const m=/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
 if(!m)return null;
 const bytes=Buffer.from(m[2],'base64');
 if(bytes.length<12||bytes.length>maxSlip||bytes.toString('base64')!==m[2])return null;
 const png=bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'));
 const jpeg=bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes.at(-2)===255&&bytes.at(-1)===217;
 if(m[1]==='png'?!png:!jpeg)return null;
 return {hash:createHash('sha256').update(bytes).digest('hex'),data:'data:image/'+m[1]+';base64,'+m[2]};
}
function seal(data,secret,id,hash){
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',receiptKey(secret),iv);
 cipher.setAAD(Buffer.from(id+':'+hash));
 const encrypted=Buffer.concat([cipher.update(data,'utf8'),cipher.final()]);
 return [iv,cipher.getAuthTag(),encrypted].map(v=>v.toString('base64')).join('.');
}
function unseal(value,secret,id,hash){
 const [iv,tag,data]=value.split('.').map(v=>Buffer.from(v,'base64'));
 const d=createDecipheriv('aes-256-gcm',receiptKey(secret),iv);
 d.setAAD(Buffer.from(id+':'+hash));d.setAuthTag(tag);
 return Buffer.concat([d.update(data),d.final()]).toString('utf8');
}
export async function verifyLine(token,mode,fetcher=fetch){
 if(!Object.hasOwn(CHANNEL,mode)||!(/^[A-Za-z0-9._-]{30,6000}$/).test(token??''))return null;
 const r=await fetcher('https://api.line.me/oauth2/v2.1/verify',{method:'POST',body:new URLSearchParams({id_token:token,client_id:CHANNEL[mode]}),signal:AbortSignal.timeout(6500),redirect:'error'});
 if(!r.ok)return null;
 const p=await r.json();
 return p.iss==='https://access.line.me'&&p.aud===CHANNEL[mode]&&Number.isFinite(p.exp)&&p.exp>Date.now()/1000&&/^U[0-9a-f]{32}$/.test(p.sub??'')?p.sub:null;
}
export function orderHandler({sql,env=process.env,identify=verifyLine}={}){
 return async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const respond=(status,data)=>res.status(status).json(data);
  if(req.method!=='POST')return respond(405,{error:'method'});
  if(req.headers.origin!=='https://app.kahub.biz')return respond(403,{error:'origin'});
  const active=env.KAHUB_ORDERS_MODE, secret=env.KAHUB_ORDERS_SECRET, admin=env.KAHUB_ADMIN_LINE_SUB;
  if(!sql||!Object.hasOwn(CHANNEL,active)||typeof secret!=='string'||secret.length<48||!/^U[0-9a-f]{32}$/.test(admin??''))return respond(503,{error:'not_ready'});
  const b=req.body, auth=(req.headers.authorization??'').match(/^Bearer ([A-Za-z0-9._-]{30,6000})$/);
  if(!auth||!b||b.mode!==active)return respond(401,{error:'login_required'});
  try {
   const sub=await identify(auth[1],active);if(!sub)return respond(401,{error:'login_required'});
   const owner=actor(secret,sub);const op=b.op;
   const slips=env.KAHUB_SLIP_UPLOAD_ENABLED==='true';
   if(op==='upload-slip'){
    if(!slips||!validId(b.id))return respond(400,{error:'bad_request'});
    const receipt=parseSlip(b.image);if(!receipt)return respond(400,{error:'invalid_slip'});
    const encrypted=seal(receipt.data,secret,b.id,receipt.hash);
    const rows=await sql`UPDATE kahub_mini_orders SET slip_cipher=${encrypted},slip_hash=${receipt.hash},slip_received_at=now() WHERE id=${b.id} AND account_key=${owner} AND status='PENDING' RETURNING id,app,status,opened_at`;
    return rows[0]?respond(200,{order:{...publicOrder(rows[0]),hasSlip:true}}):respond(404,{error:'not_found'});
   }
   if(op==='admin-slip'){
    if(!equals(sub,admin))return respond(403,{error:'owner_only'});
    if(!slips||!validId(b.id))return respond(400,{error:'bad_request'});
    const rows=await sql`SELECT slip_cipher,slip_hash FROM kahub_mini_orders WHERE id=${b.id} AND status='PENDING' AND slip_received_at>now()-interval '7 days'`;
    const r=rows[0];if(!r?.slip_cipher)return respond(404,{error:'slip_missing'});
    return respond(200,{image:unseal(r.slip_cipher,secret,b.id,r.slip_hash),hash:r.slip_hash});
   }
   if(op==='admin-list'||op==='approve'){
    if(!equals(sub,admin))return respond(403,{error:'owner_only'});
    if(op==='admin-list'){
     if(slips)await sql`UPDATE kahub_mini_orders SET slip_cipher=NULL WHERE slip_cipher IS NOT NULL AND slip_received_at<=now()-interval '7 days'`;
     const rows=slips?await sql`SELECT id,app,status,opened_at,bank_ref,created_at,approved_at,(slip_cipher IS NOT NULL) AS has_slip FROM kahub_mini_orders ORDER BY (status='PENDING') DESC,created_at DESC LIMIT 100`:await sql`SELECT id,app,status,opened_at,bank_ref,created_at,approved_at FROM kahub_mini_orders ORDER BY created_at DESC LIMIT 100`;
     return respond(200,{orders:rows.map(r=>({...publicOrder(r),bankRef:r.bank_ref,createdAt:r.created_at,approvedAt:r.approved_at,hasSlip:Boolean(r.has_slip)})),slips});
    }
    if(slips){
     if(!validId(b.id)||b.amount!==9||b.confirmed!==true||typeof b.slipHash!=='string'||!(/^[a-f0-9]{64}$/).test(b.slipHash))return respond(400,{error:'confirm_slip'});
     const ref='SLIP-'+b.slipHash;
     const rows=await sql`UPDATE kahub_mini_orders SET status='APPROVED',bank_ref=${ref},approved_at=now(),slip_cipher=NULL WHERE id=${b.id} AND status='PENDING' AND amount_sat=900 AND slip_hash=${b.slipHash} AND slip_cipher IS NOT NULL AND slip_received_at>now()-interval '7 days' RETURNING id,app,status,opened_at`;
     return rows[0]?respond(200,{order:publicOrder(rows[0])}):respond(409,{error:'slip_changed'});
    }
    const ref=typeof b.bankRef==='string'?b.bankRef.trim():'';
    if(!validId(b.id)||!(/^[a-zA-Z0-9._-]{5,90}$/).test(ref)||b.amount!==9)return respond(400,{error:'check_reference_and_amount'});
    const rows=await sql`UPDATE kahub_mini_orders SET status='APPROVED',bank_ref=${ref},approved_at=now() WHERE id=${b.id} AND status='PENDING' AND amount_sat=900 RETURNING id,app,status,opened_at`;
    return rows[0]?respond(200,{order:publicOrder(rows[0])}):respond(409,{error:'not_pending'});
   }
   if(op==='list'){
    const rows=slips?await sql`SELECT id,app,status,opened_at,(slip_cipher IS NOT NULL AND slip_received_at>now()-interval '7 days') AS has_slip FROM kahub_mini_orders WHERE account_key=${owner} ORDER BY created_at DESC`:await sql`SELECT id,app,status,opened_at FROM kahub_mini_orders WHERE account_key=${owner} ORDER BY created_at DESC`;
    return respond(200,{orders:rows.map(r=>({...publicOrder(r),hasSlip:Boolean(r.has_slip)})),slips});
   }
   if(op==='create'){
    if(!Object.hasOwn(APPS,b.app))return respond(400,{error:'bad_app'});
    const id='KH-'+randomBytes(10).toString('hex').toUpperCase();
    const rows=await sql`INSERT INTO kahub_mini_orders(id,account_key,app) VALUES(${id},${owner},${b.app}) ON CONFLICT(account_key,app) DO UPDATE SET app=EXCLUDED.app RETURNING id,app,status,opened_at`;
    return respond(200,{order:publicOrder(rows[0]),test:active==='developing'});
   }
   if(!['code','open'].includes(op)||!validId(b.id))return respond(400,{error:'bad_request'});
   const rows=await sql`SELECT id,app,status,opened_at FROM kahub_mini_orders WHERE id=${b.id} AND account_key=${owner} AND status='APPROVED'`;
   if(!rows[0])return respond(404,{error:'not_found'});
   const r=rows[0], code=codeFor(secret,r.id,r.app,owner);
   if(op==='code')return respond(200,{code});
   if(!slips&&!r.opened_at&&!equals(b.code,code))return respond(403,{error:'invalid_code'});
   // The new grant is deliberately short-lived and scoped to one app. Old licenses remain on their separate gate.
   const deadline=Math.floor(Date.now()/1000)+600;
   const raw='v2:'+r.app+':'+deadline;
   const sig=createHmac('sha256',secret).update('grant:'+raw).digest('hex');
   await sql`UPDATE kahub_mini_orders SET opened_at=coalesce(opened_at,now()) WHERE id=${r.id} AND account_key=${owner} AND status='APPROVED'`;
   res.setHeader('Set-Cookie',`kahub_line_v2_${r.app}=${deadline}.${sig}; Max-Age=600; Path=/apps/${r.app}; Secure; HttpOnly; SameSite=Strict`);
   return respond(200,{url:'/apps/'+r.app+'/'});
  } catch(e) {
   if(e?.code==='23505')return respond(409,{error:'bank_reference_already_used'});
   return respond(503,{error:'unavailable'});
  }
 };
}

