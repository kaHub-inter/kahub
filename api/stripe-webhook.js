import {neon} from '@neondatabase/serverless';
import {ordersConnection} from '../orders/environment.js';
import {stripeReady,verifyStripeEvent,fulfillStripe} from '../orders/stripe.js';

const MAX_WEBHOOK_BYTES = 262_144;
const SECURITY_HEADERS = {'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};

function empty(status, extraHeaders = {}) {
  return new Response(null, {status, headers: {...SECURITY_HEADERS, ...extraHeaders}});
}

export default {async fetch(request) {
  if (request.method !== 'POST') return empty(405, {Allow:'POST'});
  const env = process.env, url = ordersConnection(env);
  if (!url || !stripeReady(env)) return empty(503);
  const declared = Number(request.headers.get('content-length') || 0);
  if (declared > MAX_WEBHOOK_BYTES) return empty(413);
  const raw = Buffer.from(await request.arrayBuffer());
  if (raw.length > MAX_WEBHOOK_BYTES) return empty(413);
  const event = verifyStripeEvent(raw,request.headers.get('stripe-signature'),env.STRIPE_WEBHOOK_SECRET);
  if (!event) return empty(400);
  try {
    await fulfillStripe(neon(url),env,event);
    return Response.json({received:true}, {headers:SECURITY_HEADERS});
  } catch {
    return empty(503);
  }
}};
