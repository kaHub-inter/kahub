import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {orderHandler} from './core.js';
import {createHmac,randomBytes} from 'node:crypto';
import {fulfillStripe,verifyStripeEvent} from './stripe.js';
import {routePayment} from '../payment/gate.js';
const pg=new PGlite();
await pg.exec(fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8'));
const sql=async (parts,...args)=>(await pg.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),args)).rows;
const owner='U'+'1'.repeat(32), a='U'+'2'.repeat(32), b='U'+'3'.repeat(32);
const env={KAHUB_ORDERS_MODE:'developing',KAHUB_ORDERS_SECRET:'x'.repeat(64),KAHUB_ADMIN_LINE_SUB:owner};
Object.assign(process.env,env);
const handler=orderHandler({sql,env,identify:async token=>({A:a,B:b,O:owner})[token[0]]});
async function req(who,op,data={},actual=handler){
 let result;
 const r={h:{},setHeader(k,v){this.h[k]=v},status(i){this.s=i;return this},json(v){result=v}};
 await actual({method:'POST',headers:{origin:'https://app.kahub.biz',authorization:'Bearer '+who.repeat(70)},body:{mode:'developing',op,...data}},r);
 assert.equal(r.h['Cache-Control'],'private, no-store');return {status:r.s,...result,headers:r.h};
}
async function legacyOrder(sub,app){
 const account=createHmac('sha256',env.KAHUB_ORDERS_SECRET).update('kahub-orders-v1:'+sub).digest('hex');
 const id='KH-'+randomBytes(10).toString('hex').toUpperCase();
 await sql`INSERT INTO kahub_mini_orders(id,account_key,app,amount_sat) VALUES(${id},${account},${app},900)`;
 return {order:{id}};
}
assert.equal((await req('A','create',{app:'money'})).status,503);
const first=await legacyOrder(a,'money');
assert.equal((await req('A','admin-list')).status,403);
assert.equal((await req('B','approve',{id:first.order.id,bankRef:'bank002',amount:9})).status,403);
assert.equal((await req('A','code',{id:first.order.id})).status,404);
assert.deepEqual((await req('B','list')).orders,[]);
assert.equal((await req('O','approve',{id:first.order.id,bankRef:'bank002',amount:8})).status,400);
assert.equal((await req('O','approve',{id:first.order.id,bankRef:'bank002',amount:9})).status,200);
const next=await legacyOrder(b,'money');
assert.equal((await req('O','approve',{id:next.order.id,bankRef:'bank002',amount:9})).error,'bank_reference_already_used');
assert.equal((await req('O','admin-list')).orders.length,2);
const issued=await req('A','code',{id:first.order.id});assert.match(issued.code,/^KA-[A-F0-9]{24}$/);
assert.equal((await req('B','open',{id:first.order.id,code:issued.code})).status,404);
assert.equal((await req('A','open',{id:first.order.id,code:'bad'})).status,403);
const open=await req('A','open',{id:first.order.id,code:issued.code});
assert.equal(open.url,'/apps/money/');
const cookie=open.headers['Set-Cookie'].split(';')[0];
assert.equal(await routePayment(new Request('https://app.kahub.biz/apps/money/',{headers:{cookie}})),'pass-paid');
assert.equal((await routePayment(new Request('https://app.kahub.biz/apps/health/',{headers:{cookie}}))).status,302);
assert.equal((await routePayment(new Request('https://app.kahub.biz/apps/money/',{headers:{cookie:cookie.slice(0,-1)}}))).status,302);
assert.equal((await req('A','list',{},orderHandler({env:{},sql}))).status,503);
const stripeEnv={...env,KAHUB_STRIPE_ENABLED:'true',STRIPE_SECRET_KEY:'sk_test_mock',STRIPE_WEBHOOK_SECRET:'whsec_mock',STRIPE_PAYMENT_METHOD_CONFIGURATION:'pmc_mock'};
const checkoutUrl='https://checkout.stripe.com/c/pay/cs_test_example';
let calls=0;
const stripeHandler=orderHandler({sql,env:stripeEnv,identify:async token=>({A:a,B:b,O:owner})[token[0]],stripeRequest:async (_env,path,options)=>{
 if(options){calls++;assert.equal(path,'checkout/sessions');assert.equal(options.body.has('payment_method_types[0]'),false);assert.equal(options.body.get('payment_method_configuration'),'pmc_mock');assert.equal(options.body.get('adaptive_pricing[enabled]'),'false');assert.equal(options.body.get('line_items[0][price_data][unit_amount]'),'1900');assert.equal(options.body.get('integration_identifier'),'kahub_hosted_ktmzwray');}
 return {id:'cs_test_example',url:checkoutUrl,status:'open',payment_status:'unpaid'};
}});
const stripeOrder=(await req('A','create',{app:'health'},stripeHandler)).order;
assert.equal(stripeOrder.amount,19);assert.equal(stripeOrder.payment,'stripe');
assert.equal((await req('A','create',{app:'health'},stripeHandler)).order.id,stripeOrder.id);
assert.equal((await req('A','create',{app:'money'},stripeHandler)).order.id,first.order.id);
assert.equal((await req('B','checkout',{id:stripeOrder.id},stripeHandler)).status,404);
assert.equal((await req('O','approve',{id:stripeOrder.id,bankRef:'manual1900',amount:9},stripeHandler)).status,409);
assert.equal((await req('A','checkout',{id:stripeOrder.id},stripeHandler)).url,checkoutUrl);
assert.equal((await req('A','checkout',{id:stripeOrder.id},stripeHandler)).url,checkoutUrl);
assert.equal(calls,1);
const event={type:'checkout.session.completed',livemode:false,data:{object:{id:'cs_test_example',mode:'payment',currency:'thb',amount_total:1900,payment_status:'paid',payment_intent:'pi_example',client_reference_id:stripeOrder.id,metadata:{kahub_mode:'developing',kahub_order:stripeOrder.id,kahub_attempt:'0'}}}};
const raw=Buffer.from(JSON.stringify(event));const t=Math.floor(Date.now()/1000);const sig=createHmac('sha256',stripeEnv.STRIPE_WEBHOOK_SECRET).update(t+'.').update(raw).digest('hex');
assert.deepEqual(verifyStripeEvent(raw,`t=${t},v1=${sig}`,stripeEnv.STRIPE_WEBHOOK_SECRET),event);
assert.equal(verifyStripeEvent(raw,`t=${t},v1=${'0'.repeat(64)}`,stripeEnv.STRIPE_WEBHOOK_SECRET),null);
await fulfillStripe(sql,stripeEnv,{...event,data:{object:{...event.data.object,amount_total:900}}});
await fulfillStripe(sql,stripeEnv,{...event,data:{object:{...event.data.object,payment_status:'unpaid'}}});
assert.equal((await req('A','open',{id:stripeOrder.id},stripeHandler)).status,404);
await fulfillStripe(sql,stripeEnv,{...event,type:'checkout.session.async_payment_succeeded'});await fulfillStripe(sql,stripeEnv,event);
assert.equal((await req('A','open',{id:stripeOrder.id},stripeHandler)).url,'/apps/health/');
assert.equal((await req('B','open',{id:stripeOrder.id},stripeHandler)).status,404);
const retryOrder=(await req('A','create',{app:'practice'},stripeHandler)).order;
const createKeys=[];
const retryHandler=orderHandler({sql,env:stripeEnv,identify:async()=>a,stripeRequest:async (_env,path,options)=>{
 if(options){
  createKeys.push(options.headers['Idempotency-Key']);
  const id='cs_test_retry'+createKeys.length;
  return {id,url:'https://checkout.stripe.com/c/pay/'+id,status:'open',payment_status:'unpaid'};
 }
 return {status:'complete',payment_status:'unpaid',payment_intent:{status:'requires_payment_method'}};
}});
assert.match((await req('A','checkout',{id:retryOrder.id},retryHandler)).url,/retry1$/);
assert.match((await req('A','checkout',{id:retryOrder.id},retryHandler)).url,/retry2$/);
assert.deepEqual(createKeys,[retryOrder.id+'-0',retryOrder.id+'-1']);
const raceOrder=(await req('A','create',{app:'english'},stripeHandler)).order;
const raceSession={...event.data.object,id:'cs_test_race',payment_intent:'pi_race',client_reference_id:raceOrder.id,metadata:{...event.data.object.metadata,kahub_order:raceOrder.id}};
await fulfillStripe(sql,stripeEnv,{...event,data:{object:raceSession}});
assert.equal((await req('A','open',{id:raceOrder.id},stripeHandler)).url,'/apps/english/');
console.log('Stripe PromptPay order, session reuse, signature, amount, idempotent fulfillment and account isolation: passed.');
await pg.close();
console.log('Database, manual approval, duplicate bank reference, LINE isolation, code, and one-app gate: passed.');
