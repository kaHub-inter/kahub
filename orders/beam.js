import {createHmac,timingSafeEqual} from 'node:crypto';
const BASE='https://playground.api.beamcheckout.com/api/v1/payment-links';
const keyFormat=/^[A-Za-z0-9+/]+={0,2}$/;
const validId=x=>typeof x==='string'&&/^KH-[A-F0-9]{20}$/.test(x);
const validLink=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
export function sandboxOrigin(env){
 if(env.VERCEL_ENV==='production'||env.KAHUB_ORDERS_MODE!=='developing')return null;
 try{const u=new URL(env.KAHUB_TEST_ORIGIN);return u.protocol==='https:'&&u.origin===env.KAHUB_TEST_ORIGIN&&u.hostname!=='app.kahub.biz'&&u.hostname!=='kahub.biz'?u.origin:null;}catch{return null;}
}
export function beamEnabled(env){return env.KAHUB_BEAM_PLAYGROUND==='true'&&!!sandboxOrigin(env);}
export function beamConfig(env){
 if(!beamEnabled(env))return null;
 const merchant=env.BEAM_PLAYGROUND_MERCHANT_ID, apiKey=env.BEAM_PLAYGROUND_API_KEY, hmac=env.BEAM_PLAYGROUND_HMAC_KEY;
 if(!validLink(merchant)||typeof apiKey!=='string'||!apiKey||typeof hmac!=='string'||!keyFormat.test(hmac)||Buffer.from(hmac,'base64').length<16)return null;
 return {merchant,apiKey,hmac:Buffer.from(hmac,'base64'),origin:sandboxOrigin(env)};
}
export function validSignature(raw,provided,key){
 if(typeof provided!=='string'||!keyFormat.test(provided)||!key)return false;
 const actual=Buffer.from(provided,'base64'), expected=createHmac('sha256',key).update(raw).digest();
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
function hostedUrl(value,config,id){
 try{const u=new URL(value);return u.origin==='https://playground-pay.beamcheckout.com'&&u.pathname==='/'+config.merchant+'/'+id&&!u.username&&!u.password&&!u.search&&!u.hash?u.href:null;}catch{return null;}
}
async function beamRequest(config,fetcher,path='',options={}){
 const r=await fetcher(BASE+path,{...options,redirect:'error',signal:AbortSignal.timeout(10000),headers:{authorization:'Basic '+Buffer.from(config.merchant+':'+config.apiKey).toString('base64'),...options.headers}});
 if(!r.ok)throw Error('beam_unavailable');
 return r.json();
}
export function paidMatches(payload,row,config){return !!row&&validId(row.id)&&validLink(row.beam_link_id)&&payload?.paymentLinkId===row.beam_link_id&&payload.merchantId===config.merchant&&payload.status==='PAID'&&payload.order?.referenceId===row.id&&payload.order?.currency==='THB'&&payload.order?.netAmount===row.amount_sat;}
export async function applyPaid(sql,payload,config){
 if(!validId(payload?.order?.referenceId)||!validLink(payload?.paymentLinkId))return false;
 const rows=await sql`SELECT id, status, amount_sat, beam_link_id FROM kahub_mini_orders WHERE id=${payload.order.referenceId}`;
 const row=rows[0];if(!paidMatches(payload,row,config))return false;
 // One DB statement grants and records the provider ref; the unique constraint prevents cross-order reuse.
 const updated=await sql`UPDATE kahub_mini_orders SET status='APPROVED', bank_ref=${'BEAM-'+row.beam_link_id}, approved_at=now() WHERE id=${row.id} AND beam_link_id=${row.beam_link_id} AND status='PENDING' AND amount_sat=${row.amount_sat} RETURNING id`;
 return updated.length>0||row.status==='APPROVED'&&(await sql`SELECT id FROM kahub_mini_orders WHERE id=${row.id} AND bank_ref=${'BEAM-'+row.beam_link_id}`).length>0;
}
export async function paymentLink({sql,config,row,fetcher=fetch,checkOnly=false}){
 if(!config)throw Error('beam_unavailable');
 if(row.status==='APPROVED')return {state:'PAID'};
 if(row.beam_link_id){
  const p=await beamRequest(config,fetcher,'/'+encodeURIComponent(row.beam_link_id));
  if(p.paymentLinkId!==row.beam_link_id||p.merchantId!==config.merchant||p.order?.referenceId!==row.id||p.order?.currency!=='THB'||p.order?.netAmount!==row.amount_sat)throw Error('beam_unavailable');
  if(p.status==='PAID'){if(!await applyPaid(sql,p,config))throw Error('beam_unavailable');return {state:'PAID'};}
  const url=hostedUrl(p.url,config,row.beam_link_id);return p.status==='ACTIVE'&&url?{state:'ACTIVE',url}:{state:'CLOSED'};
 }
 if(checkOnly)return {state:'UNCREATED'};
 // Stable request content and unique key. A timed-out request may safely be repeated
 // within this 30-minute window, well below Beam's 12-hour idempotency retention.
 const created=new Date(row.created_at).getTime(), expiry=created+30*60*1000;
 if(!Number.isFinite(expiry)||Date.now()>=expiry-30000)return {state:'CLOSED'};
 const body={order:{currency:'THB',description:'KaHub '+row.app,netAmount:row.amount_sat,referenceId:row.id},linkSettings:{qrPromptPay:{isEnabled:true},card:{isEnabled:true}},collectDeliveryAddress:false,collectPhoneNumber:false,redirectUrl:config.origin+'/my-app/?kabiz=developing',expiresAt:new Date(expiry).toISOString()};
 const p=await beamRequest(config,fetcher,'',{method:'POST',headers:{'content-type':'application/json','x-beam-idempotency-key':row.id},body:JSON.stringify(body)});
 if(!validLink(p.id))throw Error('beam_unavailable');
 const url=hostedUrl(p.url,config,p.id);if(!url)throw Error('beam_unavailable');
 const updated=await sql`UPDATE kahub_mini_orders SET beam_link_id=${p.id} WHERE id=${row.id} AND status='PENDING' AND (beam_link_id IS NULL OR beam_link_id=${p.id}) RETURNING id`;
 if(!updated.length)throw Error('beam_unavailable');
 return {state:'ACTIVE',url};
}
export async function beamWebhook(request,{sql,env=process.env}={}){
 const empty=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return empty(405);
 const config=beamConfig(env);if(!sql||!config)return empty(503);
 if(Number(request.headers.get('content-length')||0)>262144)return empty(413);
 const raw=Buffer.from(await request.arrayBuffer());if(raw.length>262144)return empty(413);
 if(!validSignature(raw,request.headers.get('x-beam-signature'),config.hmac))return empty(401);
 if(request.headers.get('x-beam-event')!=='payment_link.paid')return empty(200);
 try{const p=JSON.parse(raw.toString('utf8'));return empty(await applyPaid(sql,p,config)?200:409);}catch{return empty(503);}
}
