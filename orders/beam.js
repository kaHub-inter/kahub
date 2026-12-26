import {createHmac,timingSafeEqual} from 'node:crypto';
const keyFormat=/^[A-Za-z0-9+/]+={0,2}$/;
const validId=x=>typeof x==='string'&&/^KH-[A-F0-9]{20}$/.test(x);
const validLink=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x);
export function sandboxOrigin(env){
 if(env.VERCEL_ENV==='production'||env.KAHUB_ORDERS_MODE!=='developing')return null;
 try{const u=new URL(env.KAHUB_TEST_ORIGIN);return u.protocol==='https:'&&u.origin===env.KAHUB_TEST_ORIGIN&&u.hostname!=='app.kahub.biz'&&u.hostname!=='kahub.biz'?u.origin:null;}catch{return null;}
}
export function beamRequested(env){return env.KAHUB_BEAM_PLAYGROUND==='true'||env.KAHUB_BEAM_PRODUCTION==='true';}
export function beamMode(env){
 const test=env.KAHUB_BEAM_PLAYGROUND==='true', live=env.KAHUB_BEAM_PRODUCTION==='true';
 if(test&&live)return null;
 if(test&&sandboxOrigin(env))return 'playground';
 if(live&&env.VERCEL_ENV==='production'&&env.KAHUB_ORDERS_MODE==='published'&&env.KAHUB_BEAM_PRODUCTION_APPROVED==='true'&&env.KAHUB_LINE_PAID_ITEMS_APPROVED==='true')return 'production';
 return null;
}
export function beamEnabled(env){return !!beamMode(env);}
export function beamProductAllowed(config,app){return config?.environment!=='production'||app==='money';}
export function beamConfig(env,{forWebhook=false}={}){
 const processLive=forWebhook&&env.KAHUB_BEAM_PRODUCTION_WEBHOOKS==='true'&&env.KAHUB_BEAM_PRODUCTION_APPROVED==='true'&&env.KAHUB_BEAM_PLAYGROUND!=='true'&&env.VERCEL_ENV==='production'&&env.KAHUB_ORDERS_MODE==='published';
 const environment=processLive?'production':beamMode(env);if(!environment)return null;
 const prefix=environment==='production'?'BEAM_PRODUCTION_':'BEAM_PLAYGROUND_';
 const merchant=env[prefix+'MERCHANT_ID'], apiKey=env[prefix+'API_KEY'], hmac=env[prefix+'HMAC_KEY'];
 if(!validLink(merchant)||typeof apiKey!=='string'||!apiKey||typeof hmac!=='string'||!keyFormat.test(hmac)||Buffer.from(hmac,'base64').length<16)return null;
 const live=environment==='production';
 return {merchant,apiKey,hmac:Buffer.from(hmac,'base64'),environment,mode:live?'published':'developing',origin:live?'https://app.kahub.biz':sandboxOrigin(env),apiOrigin:live?'https://api.beamcheckout.com':'https://playground.api.beamcheckout.com',payOrigin:live?'https://pay.beamcheckout.com':'https://playground-pay.beamcheckout.com'};
}
export function validSignature(raw,provided,key){
 if(typeof provided!=='string'||!keyFormat.test(provided)||!key)return false;
 const actual=Buffer.from(provided,'base64'), expected=createHmac('sha256',key).update(raw).digest();
 return actual.length===expected.length&&timingSafeEqual(actual,expected);
}
function hostedUrl(value,config,id){
 try{const u=new URL(value);return u.origin===config.payOrigin&&u.pathname==='/'+config.merchant+'/'+id&&!u.username&&!u.password&&!u.search&&!u.hash?u.href:null;}catch{return null;}
}
async function beamRequest(config,fetcher,path,options={}){
 const r=await fetcher(config.apiOrigin+'/api/v1/'+path,{...options,redirect:'error',signal:AbortSignal.timeout(10000),headers:{authorization:'Basic '+Buffer.from(config.merchant+':'+config.apiKey).toString('base64'),...options.headers}});
 if(!r.ok)throw Error('beam_unavailable');
 return r.json();
}
export function paidMatches(payload,row,config){return !!row&&validId(row.id)&&row.beam_environment===config.environment&&validLink(row.beam_link_id)&&payload?.paymentLinkId===row.beam_link_id&&payload.merchantId===config.merchant&&payload.status==='PAID'&&payload.order?.referenceId===row.id&&payload.order?.currency==='THB'&&payload.order?.netAmount===row.amount_sat;}
export async function applyPaid(sql,payload,config){
 if(!validId(payload?.order?.referenceId)||!validLink(payload?.paymentLinkId))return false;
 const rows=await sql`SELECT id,status,amount_sat,beam_link_id,beam_environment FROM kahub_mini_orders WHERE id=${payload.order.referenceId}`;
 const row=rows[0];if(!paidMatches(payload,row,config))return false;
 const updated=await sql`UPDATE kahub_mini_orders SET status='APPROVED',bank_ref=${'BEAM-'+row.beam_link_id},approved_at=now() WHERE id=${row.id} AND beam_link_id=${row.beam_link_id} AND status='PENDING' AND amount_sat=${row.amount_sat} AND beam_environment=${config.environment} RETURNING id`;
 // Do a fresh duplicate check, including concurrent webhook delivery.
 return updated.length>0||(await sql`SELECT id FROM kahub_mini_orders WHERE id=${row.id} AND bank_ref=${'BEAM-'+row.beam_link_id} AND beam_environment=${config.environment}`).length>0;
}
export async function applyRefund(sql,payload,config,fetcher=fetch){
 if(!validId(payload?.referenceId)||!validLink(payload?.refundId)||!validLink(payload?.chargeId)||payload.merchantId!==config.merchant||payload.status!=='SUCCEEDED'||payload.currency!=='THB'||!Number.isSafeInteger(payload.amount)||payload.amount<=0)return false;
 // Verify both refund and original charge from the merchant-authenticated API, not event metadata alone.
 const verified=await beamRequest(config,fetcher,'refunds/'+encodeURIComponent(payload.refundId));
 const keys=['referenceId','refundId','chargeId','merchantId','status','currency','amount'];
 if(!keys.every(k=>verified[k]===payload[k]))return false;
 const charge=await beamRequest(config,fetcher,'charges/'+encodeURIComponent(payload.chargeId));
 const rows=await sql`SELECT id,status,amount_sat,beam_link_id,beam_environment,refunded_sat FROM kahub_mini_orders WHERE id=${payload.referenceId}`;
 const row=rows[0];
 if(!row||row.beam_environment!==config.environment||!validLink(row.beam_link_id)||charge.chargeId!==payload.chargeId||charge.merchantId!==config.merchant||charge.referenceId!==row.id||charge.currency!=='THB'||charge.status!=='SUCCEEDED'||charge.source!=='PAYMENT_LINK'||charge.sourceId!==row.beam_link_id||charge.amount!==row.amount_sat||payload.amount>row.amount_sat)return false;
 // Insert immutable provider refund ID and increment its verified amount in one statement.
 // Any DB constraint failure rolls back the ledger and balance together.
 const changed=await sql`WITH added AS (INSERT INTO kahub_beam_refunds(refund_id,order_id,charge_id,amount_sat,environment) VALUES(${payload.refundId},${row.id},${payload.chargeId},${payload.amount},${config.environment}) ON CONFLICT(refund_id) DO NOTHING RETURNING amount_sat)
 UPDATE kahub_mini_orders SET refunded_sat=refunded_sat+added.amount_sat FROM added WHERE id=${row.id} AND beam_environment=${config.environment} RETURNING id`;
 if(changed.length)return true;
 return (await sql`SELECT refund_id FROM kahub_beam_refunds WHERE refund_id=${payload.refundId} AND order_id=${row.id} AND charge_id=${payload.chargeId} AND amount_sat=${payload.amount} AND environment=${config.environment}`).length>0;
}
export async function paymentLink({sql,config,row,fetcher=fetch,checkOnly=false}){
 if(!config||!beamProductAllowed(config,row.app)||row.beam_environment!==config.environment)throw Error('beam_unavailable');
 if(row.refunded_sat>=row.amount_sat)return {state:'REFUNDED'};
 if(row.status==='APPROVED')return {state:'PAID'};
 if(row.beam_link_id){
  const p=await beamRequest(config,fetcher,'payment-links/'+encodeURIComponent(row.beam_link_id));
  if(p.paymentLinkId!==row.beam_link_id||p.merchantId!==config.merchant||p.order?.referenceId!==row.id||p.order?.currency!=='THB'||p.order?.netAmount!==row.amount_sat)throw Error('beam_unavailable');
  if(p.status==='PAID'){if(!await applyPaid(sql,p,config))throw Error('beam_unavailable');return {state:'PAID'};}
  const url=hostedUrl(p.url,config,row.beam_link_id);return p.status==='ACTIVE'&&url?{state:'ACTIVE',url}:{state:'CLOSED'};
 }
 if(checkOnly)return {state:'UNCREATED'};
 const created=new Date(row.created_at).getTime(), expiry=created+30*60*1000;
 if(!Number.isFinite(expiry)||Date.now()>=expiry-30000)return {state:'CLOSED'};
 const returnUrl=config.origin+'/my-app/?kabiz='+config.mode;
 const body={order:{currency:'THB',description:'KaHub '+row.app,netAmount:row.amount_sat,referenceId:row.id},linkSettings:{qrPromptPay:{isEnabled:true},card:{isEnabled:true}},collectDeliveryAddress:false,collectPhoneNumber:false,redirectUrl:returnUrl,cancelUrl:returnUrl,expiresAt:new Date(expiry).toISOString()};
 const p=await beamRequest(config,fetcher,'payment-links',{method:'POST',headers:{'content-type':'application/json','x-beam-idempotency-key':row.id},body:JSON.stringify(body)});
 if(!validLink(p.id))throw Error('beam_unavailable');
 const url=hostedUrl(p.url,config,p.id);if(!url)throw Error('beam_unavailable');
 const updated=await sql`UPDATE kahub_mini_orders SET beam_link_id=${p.id} WHERE id=${row.id} AND status='PENDING' AND (beam_link_id IS NULL OR beam_link_id=${p.id}) AND beam_environment=${config.environment} RETURNING id`;
 if(!updated.length)throw Error('beam_unavailable');
 return {state:'ACTIVE',url};
}
export async function beamWebhook(request,{sql,env=process.env,fetcher=fetch}={}){
 const empty=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
 if(request.method!=='POST')return empty(405);
 const config=beamConfig(env,{forWebhook:true});if(!sql||!config||new URL(request.url).origin!==config.origin)return empty(503);
 if(Number(request.headers.get('content-length')||0)>262144)return empty(413);
 const raw=Buffer.from(await request.arrayBuffer());if(raw.length>262144)return empty(413);
 if(!validSignature(raw,request.headers.get('x-beam-signature'),config.hmac))return empty(401);
 const event=request.headers.get('x-beam-event');
 if(!['payment_link.paid','refund.succeeded'].includes(event))return empty(200);
 try{const p=JSON.parse(raw.toString('utf8'));const ok=event==='payment_link.paid'?await applyPaid(sql,p,config):await applyRefund(sql,p,config,fetcher);return empty(ok?200:409);}catch{return empty(503);}
}
