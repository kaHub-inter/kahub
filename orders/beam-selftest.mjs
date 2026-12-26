import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {orderHandler} from './core.js';
import {beamConfig,beamWebhook} from './beam.js';
const owner='U'+'1'.repeat(32), a='U'+'2'.repeat(32), b='U'+'3'.repeat(32);
const env={KAHUB_ORDERS_MODE:'developing',KAHUB_TEST_ORIGIN:'https://sandbox.example.org',KAHUB_ORDERS_SECRET:'x'.repeat(64),KAHUB_ADMIN_LINE_SUB:owner,KAHUB_BEAM_PLAYGROUND:'true',BEAM_PLAYGROUND_MERCHANT_ID:'test-merchant',BEAM_PLAYGROUND_API_KEY:'test-only-fixture',BEAM_PLAYGROUND_HMAC_KEY:Buffer.alloc(32,1).toString('base64')};
const rows=[];let createCalls=0, grants=0, remoteState='ACTIVE', lastOrder;
const sql=async(parts,...args)=>{
 const q=parts.join('?');
 if(q.startsWith('INSERT')){let row=rows.find(r=>r.account_key===args[1]&&r.app===args[2]);if(!row){row={id:args[0],account_key:args[1],app:args[2],status:'PENDING',amount_sat:900,created_at:new Date(),beam_link_id:null};rows.push(row);}return [row];}
 if(q.startsWith('SELECT')){if(q.includes('WHERE account_key='))return rows.filter(r=>r.account_key===args[0]);return rows.filter(r=>r.id===args[0]&&(!q.includes('AND account_key=')||r.account_key===args[1])&&(!q.includes("status='APPROVED'")||r.status==='APPROVED')&&(!q.includes('bank_ref=')||r.bank_ref===args[1]));}
 if(q.includes('SET beam_link_id=')){const r=rows.find(x=>x.id===args[1]&&x.status==='PENDING'&&(!x.beam_link_id||x.beam_link_id===args[0]));if(r){r.beam_link_id=args[0];return [r];}return [];}
 if(q.includes("SET status='APPROVED'")){const r=rows.find(x=>x.id===args[1]&&x.beam_link_id===args[2]&&x.status==='PENDING'&&x.amount_sat===args[3]);if(r){r.status='APPROVED';r.bank_ref=args[0];grants++;return [r];}return [];}
 if(q.includes('SET opened_at=')){const r=rows.find(x=>x.id===args[0]&&x.account_key===args[1]&&x.status==='APPROVED');if(r)r.opened_at=new Date();return [];}
 throw Error('unexpected SQL');
};
const remote=async(url,options)=>{
 assert.equal(new URL(url).hostname,'playground.api.beamcheckout.com');
 if(options.method==='POST'){createCalls++;lastOrder=JSON.parse(options.body).order;assert.equal(options.headers['x-beam-idempotency-key'],lastOrder.referenceId);assert.equal(lastOrder.netAmount,900);return Response.json({id:'link-1',url:'https://playground-pay.beamcheckout.com/test-merchant/link-1'});}
 assert.equal(url,'https://playground.api.beamcheckout.com/api/v1/payment-links/link-1');return Response.json({paymentLinkId:'link-1',merchantId:'test-merchant',url:'https://playground-pay.beamcheckout.com/test-merchant/link-1',status:remoteState,order:lastOrder});
};
const handler=orderHandler({sql,env,identify:async token=>({A:a,B:b,O:owner})[token[0]],fetcher:remote});
async function req(who,op,data={},actual=handler,origin=env.KAHUB_TEST_ORIGIN){
 let result;const response={h:{},setHeader(k,v){this.h[k]=v},status(i){this.s=i;return this},json(v){result=v}};
 await actual({method:'POST',headers:{origin,authorization:'Bearer '+who.repeat(70)},body:{mode:'developing',op,...data}},response);return {status:response.s,...result,headers:response.h};
}
async function webhook(p,event='payment_link.paid',signed=true){
 const raw=JSON.stringify(p);const sig=createHmac('sha256',beamConfig(env).hmac).update(raw).digest('base64');
 return (await beamWebhook(new Request('https://sandbox.example.org/api/beam-webhook',{method:'POST',headers:{'x-beam-event':event,'x-beam-signature':signed?sig:'not-a-signature'},body:raw}),{sql,env})).status;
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
assert.equal((await req('O','approve',{id,amount:9})).status,403);
assert.equal((await req('A','beam-check',{id})).state,'UNCREATED');
assert.equal(createCalls,0);
assert.equal((await req('A','beam-pay',{id})).state,'ACTIVE');
assert.equal((await req('A','beam-pay',{id})).state,'ACTIVE');
assert.equal(createCalls,1);
const paid={merchantId:'test-merchant',paymentLinkId:'link-1',status:'PAID',order:{currency:'THB',netAmount:900,referenceId:id}};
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
assert.equal((await req('A','open',{id})).url,'/apps/money/');
assert.equal((await req('B','open',{id})).status,404);
assert.deepEqual((await req('B','list')).orders,[]);
console.log('PASS: mocked payment creation, idempotency, cancel/expiry, signed webhook, provider status reconciliation, duplicate fulfillment, account isolation, no-code grant, production-off');

