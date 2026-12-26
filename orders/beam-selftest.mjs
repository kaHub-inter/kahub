import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {orderHandler} from './core.js';
import {routePayment} from '../payment/gate.js';
import {beamConfig,beamWebhook,beamProductAllowed} from './beam.js';
const owner='U'+'1'.repeat(32), a='U'+'2'.repeat(32), b='U'+'3'.repeat(32);
const env={KAHUB_ORDERS_MODE:'developing',KAHUB_TEST_ORIGIN:'https://sandbox.example.org',KAHUB_ORDERS_SECRET:'x'.repeat(64),KAHUB_ADMIN_LINE_SUB:owner,KAHUB_BEAM_PLAYGROUND:'true',BEAM_PLAYGROUND_MERCHANT_ID:'test-merchant',BEAM_PLAYGROUND_API_KEY:'test-only-fixture',BEAM_PLAYGROUND_HMAC_KEY:Buffer.alloc(32,1).toString('base64')};
const rows=[],refunds=[];let createCalls=0, grants=0, remoteState='ACTIVE', lastOrder;
const sql=async(parts,...args)=>{
 const q=parts.join('?');
 if(q.startsWith('INSERT')){let row=rows.find(r=>r.account_key===args[1]&&r.app===args[2]);if(!row){row={id:args[0],account_key:args[1],app:args[2],status:'PENDING',amount_sat:args[4],created_at:new Date(),beam_link_id:null,beam_environment:args[3],refunded_sat:0};rows.push(row);}return [row];}
 if(q.startsWith('SELECT refund_id'))return refunds.filter(r=>r.refund_id===args[0]&&r.order_id===args[1]&&r.charge_id===args[2]&&r.amount_sat===args[3]&&r.environment===args[4]);
 if(q.startsWith('SELECT')){if(q.includes('WHERE account_key='))return rows.filter(r=>r.account_key===args[0]);return rows.filter(r=>r.id===args[0]&&(!q.includes('AND account_key=')||r.account_key===args[1])&&(!q.includes("status='APPROVED'")||r.status==='APPROVED')&&(!q.includes('bank_ref=')||r.bank_ref===args[1])&&(!q.includes('refunded_sat<amount_sat')||r.refunded_sat<r.amount_sat));}
 if(q.includes('SET beam_link_id=')){const r=rows.find(x=>x.id===args[1]&&x.status==='PENDING'&&(!x.beam_link_id||x.beam_link_id===args[0]));if(r){r.beam_link_id=args[0];return [r];}return [];}
 if(q.startsWith('WITH added')){const old=refunds.find(r=>r.refund_id===args[0]);if(old)return [];const row=rows.find(r=>r.id===args[5]&&r.beam_environment===args[6]);if(!row||row.refunded_sat+args[3]>row.amount_sat)throw Error('refund constraint');refunds.push({refund_id:args[0],order_id:args[1],charge_id:args[2],amount_sat:args[3],environment:args[4]});row.refunded_sat+=args[3];return [row];}
 if(q.includes("SET status='APPROVED'")){const r=rows.find(x=>x.id===args[1]&&x.beam_link_id===args[2]&&x.status==='PENDING'&&x.amount_sat===args[3]);if(r){r.status='APPROVED';r.bank_ref=args[0];grants++;return [r];}return [];}
 if(q.includes('SET opened_at=')){const r=rows.find(x=>x.id===args[0]&&x.account_key===args[1]&&x.status==='APPROVED');if(r)r.opened_at=new Date();return [];}
 throw Error('unexpected SQL');
};
const refundFixtures={};
const remote=async(url,options)=>{
 assert.equal(new URL(url).hostname,'playground.api.beamcheckout.com');
 if(url.includes('/refunds/'))return Response.json(refundFixtures[url.split('/').pop()]);
 if(url.includes('/charges/'))return Response.json({chargeId:'ch_1',merchantId:'test-merchant',status:'SUCCEEDED',referenceId:lastOrder.referenceId,currency:'THB',amount:2900,source:'PAYMENT_LINK',sourceId:'link-1'});
 if(options.method==='POST'){createCalls++;lastOrder=JSON.parse(options.body).order;assert.equal(options.headers['x-beam-idempotency-key'],lastOrder.referenceId);assert.equal(lastOrder.netAmount,2900);return Response.json({id:'link-1',url:'https://playground-pay.beamcheckout.com/test-merchant/link-1'});}
 assert.equal(url,'https://playground.api.beamcheckout.com/api/v1/payment-links/link-1');return Response.json({paymentLinkId:'link-1',merchantId:'test-merchant',url:'https://playground-pay.beamcheckout.com/test-merchant/link-1',status:remoteState,order:lastOrder});
};
const handler=orderHandler({sql,env,identify:async token=>({A:a,B:b,O:owner})[token[0]],fetcher:remote});
async function req(who,op,data={},actual=handler,origin=env.KAHUB_TEST_ORIGIN){
 let result;const response={h:{},setHeader(k,v){this.h[k]=v},status(i){this.s=i;return this},json(v){result=v}};
 await actual({method:'POST',headers:{origin,authorization:'Bearer '+who.repeat(70)},body:{mode:'developing',op,...data}},response);return {status:response.s,...result,headers:response.h};
}
async function webhook(p,event='payment_link.paid',signed=true){
 const raw=JSON.stringify(p);const sig=createHmac('sha256',beamConfig(env).hmac).update(raw).digest('base64');
 return (await beamWebhook(new Request('https://sandbox.example.org/api/beam-webhook',{method:'POST',headers:{'x-beam-event':event,'x-beam-signature':signed?sig:'not-a-signature'},body:raw}),{sql,env,fetcher:remote})).status;
}
assert.equal(beamConfig({...env,VERCEL_ENV:'production'}),null);
assert.equal(beamConfig({...env,KAHUB_ORDERS_MODE:'published'}),null);
assert.equal(beamConfig({...env,KAHUB_TEST_ORIGIN:'https://app.kahub.biz'}),null);
assert.equal((await req('A','list',{},handler,'https://evil.example')).status,403);
assert.equal((await req('A','create',{app:'taxtidy'})).status,400);
const first=await req('A','create',{app:'money'}),id=first.order.id;
assert.equal(first.order.status,'PENDING');
assert.equal((await req('A','create',{app:'money'})).order.id,id);
assert.equal((await req('B','beam-pay',{id})).status,404);
assert.equal((await req('A','open',{id})).status,404);
assert.equal((await req('O','approve',{id,amount:29,bankRef:'TEST-123'})).status,409);
assert.equal((await req('A','beam-check',{id})).state,'UNCREATED');
assert.equal(createCalls,0);
assert.equal((await req('A','beam-pay',{id})).state,'ACTIVE');
assert.equal((await req('A','beam-pay',{id})).state,'ACTIVE');
assert.equal(createCalls,1);
const paid={merchantId:'test-merchant',paymentLinkId:'link-1',status:'PAID',order:{currency:'THB',netAmount:2900,referenceId:id}};
assert.equal(await webhook(paid,'payment_link.paid',false),401);
assert.equal(await webhook({...paid,merchantId:'other'}),409);
assert.equal(await webhook({...paid,order:{...paid.order,netAmount:901}}),409);
assert.equal(await webhook({...paid,status:'ACTIVE'}),409);
assert.equal(await webhook({...paid,paymentLinkId:'wrong-link'}),409);
assert.equal(await webhook({...paid,order:{...paid.order,currency:'USD'}}),409);
assert.equal(await webhook(paid,'charge.failed'),200);
assert.equal((await req('A','list')).orders[0].status,'PENDING');
remoteState='EXPIRED';assert.equal((await req('A','beam-check',{id})).state,'CLOSED');
assert.equal(createCalls,1);assert.equal((await req('A','open',{id})).status,404);
remoteState='PAID';assert.equal((await req('A','beam-check',{id})).state,'PAID');
assert.equal(await webhook(paid),200);assert.equal(grants,1);
assert.equal((await req('A','list')).orders[0].status,'APPROVED');
assert.equal((await req('A','create',{app:'money'})).order.status,'APPROVED');
assert.equal((await req('A','beam-pay',{id})).state,'PAID');
assert.equal(createCalls,1);
const grant=await req('A','open',{id});assert.equal(grant.url,'/apps/money/');
assert.equal((await req('B','open',{id})).status,404);
assert.deepEqual((await req('B','list')).orders,[]);
const lookupBeam=async(id,app,environment)=>rows.some(o=>o.id===id&&o.app===app&&o.beam_environment===environment&&o.status==='APPROVED'&&o.refunded_sat<o.amount_sat);
const cookie=grant.headers['Set-Cookie'].split(';')[0];
const request=new Request('https://sandbox.example.org/apps/money/',{headers:{cookie}});
assert.equal(await routePayment(request,{env,lookupBeam}),'pass-paid');
assert.equal(await routePayment(request,{env,lookupBeam:async()=>false}) instanceof Response,true);
const refund={refundId:'re_1',chargeId:'ch_1',merchantId:'test-merchant',referenceId:id,amount:300,currency:'THB',status:'SUCCEEDED'};
refundFixtures.re_1=refund;
assert.equal(await webhook({...refund,amount:301},'refund.succeeded'),409);
assert.equal(await webhook(refund,'refund.succeeded',false),401);
assert.equal(await webhook(refund,'refund.succeeded'),200);
assert.equal(await webhook(refund,'refund.succeeded'),200);
assert.equal(rows[0].refunded_sat,300);
assert.equal(await routePayment(request,{env,lookupBeam}),'pass-paid');
const full={...refund,refundId:'re_2',amount:2600};refundFixtures.re_2=full;
assert.equal(await webhook(full,'refund.succeeded'),200);
assert.equal(await webhook(full,'refund.succeeded'),200);
assert.equal(await webhook(paid),200); // late duplicate payment never restores entitlement
assert.equal((await req('A','list')).orders[0].status,'REFUNDED');
assert.equal((await req('A','open',{id})).status,404);
assert.equal(await routePayment(request,{env,lookupBeam}) instanceof Response,true);
assert.equal((await req('A','create',{app:'money'})).order.status,'REFUNDED');
const prod={VERCEL_ENV:'production',KAHUB_ORDERS_MODE:'published',KAHUB_BEAM_PRODUCTION:'true',KAHUB_BEAM_PRODUCTION_APPROVED:'true',KAHUB_LINE_PAID_ITEMS_APPROVED:'true',BEAM_PRODUCTION_MERCHANT_ID:'prod-test-fixture',BEAM_PRODUCTION_API_KEY:'fixture',BEAM_PRODUCTION_HMAC_KEY:Buffer.alloc(32,2).toString('base64')};
assert.equal(beamConfig({...prod,KAHUB_LINE_PAID_ITEMS_APPROVED:'false'}),null);
assert.equal(beamConfig({...prod,KAHUB_BEAM_PRODUCTION_APPROVED:'false'}),null);
assert.equal(beamConfig({...prod,KAHUB_BEAM_PRODUCTION:'false'}),null);
assert.equal(beamConfig({...prod,VERCEL_ENV:'preview'}),null);
assert.equal(beamConfig({...prod,KAHUB_BEAM_PLAYGROUND:'true'}),null);
assert.equal(beamConfig({...prod,KAHUB_BEAM_PRODUCTION:'false',KAHUB_BEAM_PRODUCTION_WEBHOOKS:'true'},{forWebhook:true}).environment,'production');
const pc=beamConfig(prod);assert.equal(pc.apiOrigin,'https://api.beamcheckout.com');assert.equal(pc.payOrigin,'https://pay.beamcheckout.com');assert.equal(pc.mode,'published');
assert.equal(beamProductAllowed(pc,'money'),true);assert.equal(beamProductAllowed(pc,'taxtidy'),false);assert.equal(beamProductAllowed(pc,'health'),false);
console.log('PASS refund ledger, partial/full refund, signed provider matching, late paid event does not restore, fresh online grant revocation, production flags and allowlist');
console.log('PASS: mocked payment creation, idempotency, cancel/expiry, signed webhook, provider status reconciliation, duplicate fulfillment, account isolation, no-code grant, production-off');


const liveEnv={...prod,KAHUB_ORDERS_SECRET:'z'.repeat(64),KAHUB_ADMIN_LINE_SUB:owner};
let productionCalled=0,liveRef;
const liveHandler=orderHandler({sql,env:liveEnv,identify:async token=>token[0]==='B'?b:null,fetcher:async(url,options)=>{
 assert.equal(url,'https://api.beamcheckout.com/api/v1/payment-links');productionCalled++;
 const j=JSON.parse(options.body);assert.equal(j.order.netAmount,2900);assert.equal(j.redirectUrl,'https://app.kahub.biz/my-app/?kabiz=published');assert.equal(j.cancelUrl,j.redirectUrl);liveRef=j.order.referenceId;
 return Response.json({id:'prod-link',url:'https://pay.beamcheckout.com/prod-test-fixture/prod-link'});
}});
async function liveReq(op,data={}){
 let result;const response={h:{},setHeader(k,v){this.h[k]=v},status(i){this.s=i;return this},json(v){result=v}};
 await liveHandler({method:'POST',headers:{origin:'https://app.kahub.biz',authorization:'Bearer '+'B'.repeat(70)},body:{mode:'published',op,...data}},response);return {status:response.s,...result};
}
assert.equal((await liveReq('create',{app:'health'})).status,400);
const live=(await liveReq('create',{app:'money'})).order;
assert.equal((await liveReq('beam-pay',{id:live.id})).url,'https://pay.beamcheckout.com/prod-test-fixture/prod-link');
assert.equal(liveRef,live.id);assert.equal(productionCalled,1);
console.log('PASS production route with synthetic merchant and injected fetch only, never sends a live request');
