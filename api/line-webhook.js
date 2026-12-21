import {createHmac,timingSafeEqual} from 'node:crypto';
import {waitUntil} from '@vercel/functions';
const MAX=262144;
const sign=(secret,body)=>createHmac('sha256',secret).update(body).digest('base64');
export function validSignature(raw,signature,secret){if(!secret||typeof signature!=='string')return false;const expected=Buffer.from(sign(secret,raw));const supplied=Buffer.from(signature);return expected.length===supplied.length&&timingSafeEqual(expected,supplied);}
const empty=status=>new Response(null,{status,headers:{'Cache-Control':'no-store'}});
export async function handleLineWebhook(request,env=process.env,fetchImpl=fetch,schedule){
 if(request.method!=='POST')return empty(405);
 const {LINE_CHANNEL_SECRET,LINE_OWNER_USER_ID,LINE_RELAY_SECRET,LINE_APPS_SCRIPT_URL}=env;
 if(!LINE_CHANNEL_SECRET||!LINE_OWNER_USER_ID||!LINE_RELAY_SECRET||!LINE_APPS_SCRIPT_URL)return empty(503);
 let target;try{target=new URL(LINE_APPS_SCRIPT_URL);if(target.origin!=='https://script.google.com'||!/^\/macros\/s\/[\w-]+\/exec$/.test(target.pathname)||target.search||target.hash)return empty(503);}catch{return empty(503);}
 if(Number(request.headers.get('content-length')||0)>MAX)return empty(413);
 const raw=Buffer.from(await request.arrayBuffer());if(raw.length>MAX)return empty(413);
 if(!validSignature(raw,request.headers.get('x-line-signature'),LINE_CHANNEL_SECRET))return empty(401);
 let p;try{p=JSON.parse(raw.toString('utf8'));if(!Array.isArray(p.events))return empty(400);}catch{return empty(400);}
 const events=p.events.filter(e=>e?.source?.type==='user'&&e.source.userId===LINE_OWNER_USER_ID&&e.type==='message'&&e.message?.type==='text').map(({webhookEventId,source,type,message,replyToken})=>({webhookEventId,source:{type:source.type,userId:source.userId},type,message:{type:message.type,text:message.text},replyToken}));
 if(!events.length)return empty(200);
 const body=JSON.stringify({events}),ts=String(Date.now());
 const forward=async()=>{try{const r=await fetchImpl(target,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ts,body,signature:sign(LINE_RELAY_SECRET,ts+'.'+body)}),redirect:'follow',signal:AbortSignal.timeout(25000)});if(!r.ok)return false;const result=await r.json();return result.ok===true;}catch{return false;}};
 if(schedule){schedule(forward().then(ok=>{if(!ok)console.error('LINE relay delivery failed');}));return empty(200);}
 return empty(await forward()?200:502);
}
export default {fetch:request=>handleLineWebhook(request,process.env,fetch,waitUntil)};
