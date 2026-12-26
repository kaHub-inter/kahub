import {neon} from '@neondatabase/serverless';
import {ordersConnection} from '../orders/environment.js';
import {beamWebhook,beamConfig} from '../orders/beam.js';
export default {fetch:request=>{
 const url=beamConfig(process.env,{forWebhook:true})?ordersConnection():null;
 return beamWebhook(request,{sql:url?neon(url):null});
}};
