import {next} from '@vercel/functions';
import {neon} from '@neondatabase/serverless';
import {ordersConnection} from './orders/environment.js';
import {routePayment} from './payment/gate.js';
export const config = {matcher:['/apps/:path*']};
export default async function middleware(request){
  const verdict=await routePayment(request,{lookupBeam:async(order,app,environment)=>{
   const url=ordersConnection();if(!url)return false;
   const sql=neon(url);
   const rows=await sql`SELECT id FROM kahub_mini_orders WHERE id=${order} AND app=${app} AND beam_environment=${environment} AND beam_link_id IS NOT NULL AND status='APPROVED' AND refunded_sat<amount_sat`;
   return rows.length===1;
  }});
  if(verdict instanceof Response)return verdict;
  if(verdict==='pass-paid')return next({headers:{'Cache-Control':'private, no-store'}});
  return next();
}
