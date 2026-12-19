import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {APPS} from '../payment/apps.js';
import {STRIPE_AMOUNT,stripeReady,checkoutSession} from './stripe.js';
import {orderOrigin} from './environment.js';
const CHANNEL={developing:'2013113774',published:'2013113776'};
const validId=x=>typeof x==='string'&&/^KH-[A-F0-9]{20}$/.test(x);
const actor=(key,id)=>createHmac('sha256',key).update('kahub-orders-v1:'+id).digest('hex');
const codeFor=(key,id,app,owner)=>'KA-'+createHmac('sha256',key).update('redeem:'+id+':'+app+':'+owner).digest('hex').slice(0,24).toUpperCase();
const equals=(a,b)=>typeof a==='string'&&a.length===b.length&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
const publicOrder=r=>({id:r.id,app:r.app,title:APPS[r.app],amount:r.amount_sat/100,payment:r.amount_sat===STRIPE_AMOUNT?'stripe':'manual',status:r.status,opened:Boolean(r.opened_at)});
export async function verifyLine(token,mode,fetcher=fetch){
 if(!Object.hasOwn(CHANNEL,mode)||!(/^[A-Za-z0-9._-]{30,6000}$/).test(token??''))return null;
 const r=await fetcher('https://api.line.me/oauth2/v2.1/verify',{method:'POST',body:new URLSearchParams({id_token:token,client_id:CHANNEL[mode]}),signal:AbortSignal.timeout(6500),redirect:'error'});
 if(!r.ok)return null;
 const p=await r.json();
 return p.iss==='https://access.line.me'&&p.aud===CHANNEL[mode]&&Number.isFinite(p.exp)&&p.exp>Date.now()/1000&&/^U[0-9a-f]{32}$/.test(p.sub??'')?p.sub:null;
}
export function orderHandler({sql,env=process.env,identify=verifyLine, stripeRequest}={}){
 return async function handler(req,res){
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const respond=(status,data)=>res.status(status).json(data);
  if(req.method!=='POST')return respond(405,{error:'method'});
  if(req.headers.origin!==orderOrigin(env))return respond(403,{error:'origin'});
  const active=env.KAHUB_ORDERS_MODE, secret=env.KAHUB_ORDERS_SECRET, admin=env.KAHUB_ADMIN_LINE_SUB;
  if(!sql||!Object.hasOwn(CHANNEL,active)||typeof secret!=='string'||secret.length<48||!/^U[0-9a-f]{32}$/.test(admin??''))return respond(503,{error:'not_ready'});
  const b=req.body, auth=(req.headers.authorization??'').match(/^Bearer ([A-Za-z0-9._-]{30,6000})$/);
  if(!auth||!b||b.mode!==active)return respond(401,{error:'login_required'});
  try {
   const sub=await identify(auth[1],active);if(!sub)return respond(401,{error:'login_required'});
   const owner=actor(secret,sub);const op=b.op;
   if(op==='admin-list'||op==='approve'){
    if(!equals(sub,admin))return respond(403,{error:'owner_only'});
    if(op==='admin-list'){
     const rows=await sql`SELECT id,app,amount_sat,status,opened_at,bank_ref,created_at,approved_at FROM kahub_mini_orders ORDER BY created_at DESC LIMIT 100`;
     return respond(200,{orders:rows.map(r=>({...publicOrder(r),bankRef:r.bank_ref,createdAt:r.created_at,approvedAt:r.approved_at}))});
    }
    const ref=typeof b.bankRef==='string'?b.bankRef.trim():'';
    if(!validId(b.id)||!(/^[a-zA-Z0-9._-]{5,90}$/).test(ref)||b.amount!==9)return respond(400,{error:'check_reference_and_amount'});
    const rows=await sql`UPDATE kahub_mini_orders SET status='APPROVED',bank_ref=${ref},approved_at=now() WHERE id=${b.id} AND status='PENDING' AND amount_sat=900 RETURNING id,app,amount_sat,status,opened_at`;
    return rows[0]?respond(200,{order:publicOrder(rows[0])}):respond(409,{error:'not_pending'});
   }
   if(op==='list'){
    const rows=await sql`SELECT id,app,amount_sat,status,opened_at FROM kahub_mini_orders WHERE account_key=${owner} ORDER BY created_at DESC`;
    return respond(200,{orders:rows.map(publicOrder)});
   }
   if(op==='create'){
    if(!Object.hasOwn(APPS,b.app))return respond(400,{error:'bad_app'});
    if(!stripeReady(env))return respond(503,{error:'not_ready'});
    const id='KH-'+randomBytes(10).toString('hex').toUpperCase();
    const rows=await sql`INSERT INTO kahub_mini_orders(id,account_key,app,amount_sat) VALUES(${id},${owner},${b.app},${STRIPE_AMOUNT}) ON CONFLICT(account_key,app) DO UPDATE SET app=EXCLUDED.app RETURNING id,app,amount_sat,status,opened_at`;
    return respond(200,{order:publicOrder(rows[0]),test:active==='developing'});
   }
   if(op==='checkout'){
    if(!stripeReady(env)||!validId(b.id))return respond(503,{error:'stripe_unavailable'});
    const rows=await sql`SELECT id,app,amount_sat,stripe_session,stripe_attempt FROM kahub_mini_orders WHERE id=${b.id} AND account_key=${owner} AND status='PENDING' AND amount_sat=${STRIPE_AMOUNT}`;
    if(!rows[0])return respond(404,{error:'not_found'});
    const url=await checkoutSession(sql,env,rows[0],stripeRequest);
    return respond(200,{url});
   }
   if(!['code','open'].includes(op)||!validId(b.id))return respond(400,{error:'bad_request'});
   const rows=await sql`SELECT id,app,amount_sat,status,opened_at FROM kahub_mini_orders WHERE id=${b.id} AND account_key=${owner} AND status='APPROVED'`;
   if(!rows[0])return respond(404,{error:'not_found'});
   const r=rows[0], code=codeFor(secret,r.id,r.app,owner);
   if(op==='code')return respond(200,{code});
   if(r.amount_sat!==STRIPE_AMOUNT&&!r.opened_at&&!equals(b.code,code))return respond(403,{error:'invalid_code'});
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
