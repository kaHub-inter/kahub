import {neon} from '@neondatabase/serverless';
import {ordersConnection} from '../orders/environment.js';
import {stripeReady,verifyStripeEvent,fulfillStripe} from '../orders/stripe.js';

export default {async fetch(request) {
  if (request.method !== 'POST') return new Response(null,{status:405});
  const env = process.env, url = ordersConnection(env);
  if (!url || !stripeReady(env)) return new Response(null,{status:503});
  const raw = Buffer.from(await request.arrayBuffer());
  const event = verifyStripeEvent(raw,request.headers.get('stripe-signature'),env.STRIPE_WEBHOOK_SECRET);
  if (!event) return new Response(null,{status:400});
  try {
    await fulfillStripe(neon(url),env,event);
    return Response.json({received:true});
  } catch {return new Response(null,{status:503});}
}};
