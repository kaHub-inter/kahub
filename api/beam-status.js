import {beamConfig,beamRequested,beamProductAllowed} from '../orders/beam.js';
import {ordersConnection} from '../orders/environment.js';
export default {fetch:request=>{
 const config=beamConfig(process.env),requested=beamRequested(process.env);
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(request.method!=='GET')return Response.json({mode:'blocked'},{status:405,headers});
 if(config&&ordersConnection()&&new URL(request.url).origin===config.origin&&beamProductAllowed(config,new URL(request.url).searchParams.get('app')))return Response.json({mode:config.mode},{headers});
 // If rollout is requested but incomplete, never fall back to manual checkout.
 return Response.json({mode:requested?'blocked':'legacy'},{headers});
}};
