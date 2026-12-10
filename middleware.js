import {next} from '@vercel/functions';
import {routePayment} from './payment/gate.js';
export const config = {matcher:['/apps/:path*']};
export default async function middleware(request){
  const verdict=await routePayment(request);
  if(verdict instanceof Response)return verdict;
  if(verdict==='pass-paid')return next({headers:{'Cache-Control':'private, no-store'}});
  return next();
}
