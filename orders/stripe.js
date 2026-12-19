import {createHmac, timingSafeEqual} from 'node:crypto';
import {APPS} from '../payment/apps.js';
import {orderOrigin} from './environment.js';

export const STRIPE_AMOUNT = 1900;
const liffIds = {developing:'2013113774-WinH0ikP',published:'2013113776-uTfDKfSa'};

export function stripeReady(env) {
  const mode = env.KAHUB_ORDERS_MODE;
  if (!Object.hasOwn(liffIds, mode)) return false;
  const prefix = mode === 'developing' ? 'test' : 'live';
  return env.KAHUB_STRIPE_ENABLED === 'true' && ['sk_', 'rk_'].some(key => env.STRIPE_SECRET_KEY?.startsWith(key+prefix+'_')) && env.STRIPE_WEBHOOK_SECRET?.startsWith('whsec_') && /^pmc_[A-Za-z0-9]+$/.test(env.STRIPE_PAYMENT_METHOD_CONFIGURATION ?? '');
}

async function stripeRequest(env, path, options = {}) {
  const response = await fetch('https://api.stripe.com/v1/' + path, {
    ...options, headers:{Authorization:'Bearer '+env.STRIPE_SECRET_KEY, 'Stripe-Version':'2026-11-18.endive', ...options.headers},
    signal:AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error('stripe_unavailable');
  return response.json();
}

export async function checkoutSession(sql, env, order, request = stripeRequest) {
  // The persisted attempt number also makes concurrent Checkout requests idempotent.
  let attempt = order.stripe_attempt;
  if (order.stripe_session) {
    const session = await request(env, 'checkout/sessions/'+order.stripe_session+'?expand[]=payment_intent');
    if (session.payment_status === 'paid') return null;
    if (session.status === 'open') return session.url;
    const failed = session.status === 'complete' && ['canceled','requires_payment_method'].includes(session.payment_intent?.status);
    if (session.status !== 'expired' && !failed) return null;
    const rows = await sql`UPDATE kahub_mini_orders SET stripe_attempt=stripe_attempt+1, stripe_session=NULL WHERE id=${order.id} AND status='PENDING' AND stripe_session=${order.stripe_session} RETURNING stripe_attempt`;
    if (!rows.length) throw new Error('stripe_retry');
    attempt = rows[0].stripe_attempt;
  }
  const mode = env.KAHUB_ORDERS_MODE;
  const origin = orderOrigin(env);
  const returnUrl = (origin === 'https://app.kahub.biz' ? 'https://miniapp.line.me/'+liffIds[mode] : origin)+'/my-app/?kabiz='+mode;
  const form = new URLSearchParams({mode:'payment',payment_method_configuration:env.STRIPE_PAYMENT_METHOD_CONFIGURATION,integration_identifier:'kahub_hosted_ktmzwray','adaptive_pricing[enabled]':'false',
    'line_items[0][price_data][currency]':'thb','line_items[0][price_data][unit_amount]':String(order.amount_sat),
    'line_items[0][price_data][product_data][name]':APPS[order.app],'line_items[0][quantity]':'1',
    client_reference_id:order.id,'metadata[kahub_order]':order.id,'metadata[kahub_mode]':env.KAHUB_ORDERS_MODE,'metadata[kahub_attempt]':String(attempt),
    success_url:returnUrl+'&payment=return',cancel_url:returnUrl+'&payment=cancel'});
  const session = await request(env,'checkout/sessions',{method:'POST',body:form,headers:{'Idempotency-Key':order.id+'-'+attempt}});
  if (!session.id || !session.url) throw new Error('stripe_unavailable');
  const rows = await sql`UPDATE kahub_mini_orders SET stripe_session=${session.id} WHERE id=${order.id} AND stripe_attempt=${attempt} AND status='PENDING' AND (stripe_session IS NULL OR stripe_session=${session.id}) RETURNING id`;
  return rows.length ? session.url : null;
}

export function verifyStripeEvent(raw, signature, secret, now = Date.now()) {
  if (!secret || !signature) return null;
  const fields = signature.split(',').map(field=>field.split('='));
  const timestamp = fields.find(([name])=>name==='t')?.[1];
  if (!/^\d+$/.test(timestamp || '') || Math.abs(now/1000-Number(timestamp))>300) return null;
  const expected = createHmac('sha256',secret).update(timestamp+'.').update(raw).digest();
  const valid = fields.some(([name,value])=>name==='v1' && /^[a-f0-9]{64}$/.test(value || '') && timingSafeEqual(expected,Buffer.from(value,'hex')));
  if (!valid) return null;
  try {return JSON.parse(raw.toString('utf8'));} catch {return null;}
}

export async function fulfillStripe(sql, env, event) {
  if (!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(event.type)) return;
  const session = event.data?.object;
  if (!session || session.payment_status !== 'paid' || session.mode !== 'payment' || session.currency !== 'thb' ||
      session.amount_total !== STRIPE_AMOUNT || session.metadata?.kahub_mode !== env.KAHUB_ORDERS_MODE ||
      event.livemode !== (env.KAHUB_ORDERS_MODE === 'published') || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(session.id || '') ||
      !/^KH-[A-F0-9]{20}$/.test(session.metadata?.kahub_order || '') || session.client_reference_id !== session.metadata.kahub_order ||
      !/^pi_[A-Za-z0-9]+$/.test(session.payment_intent || '') || !/^\d+$/.test(session.metadata.kahub_attempt || '')) return;
  // The signed event and server-side stored session must refer to the same order.
  const rows = await sql`UPDATE kahub_mini_orders SET stripe_session=${session.id},status='APPROVED',bank_ref=${'STRIPE-'+session.payment_intent},approved_at=now() WHERE id=${session.client_reference_id} AND amount_sat=${STRIPE_AMOUNT} AND stripe_attempt=${Number(session.metadata.kahub_attempt)} AND (stripe_session=${session.id} OR stripe_session IS NULL) AND status='PENDING' RETURNING id`;
  if (rows.length) return;
  const existing = await sql`SELECT status, bank_ref FROM kahub_mini_orders WHERE id=${session.client_reference_id} AND stripe_session=${session.id}`;
  if (existing[0]?.status==='APPROVED' && existing[0].bank_ref==='STRIPE-'+session.payment_intent) return;
  throw new Error('stripe_order_not_ready');
}
