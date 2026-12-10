import {createHmac,createSign} from 'node:crypto';
import {APPS} from '../payment/apps.js';
const channels={developing:'2013113774',published:'2013113776'};
const now=()=>Math.floor(Date.now()/1000);
const signed=(value,key)=>createSign('RSA-SHA256').update(value).sign(key,'base64url');
const b64=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
const opts={signal:AbortSignal.timeout(7000)};
async function readOrders(g,fetcher) {
  const t=now();
  const data=b64({alg:'RS256',typ:'JWT'})+'.'+b64({iss:g.email,scope:'https://www.googleapis.com/auth/spreadsheets.readonly',aud:'https://oauth2.googleapis.com/token',iat:t,exp:t+300});
  const r=await fetcher('https://oauth2.googleapis.com/token',{...opts,method:'POST',body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion:data+'.'+signed(data,g.key)})});
  if(!r.ok)throw Error('Storage auth unavailable');
  const {access_token}=await r.json();
  if(typeof access_token!=='string'||!access_token)throw Error('Storage auth unavailable');
  const s=await fetcher('https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(g.sheet)+'/values/Orders!A1:E',{...opts,headers:{authorization:'Bearer '+access_token}});
  if(!s.ok)throw Error('Storage unavailable');
  return (await s.json()).values ?? [];
}
export function purchasesFor(rows,buyer){
  const header=['เลขออเดอร์','รหัสแอป','ยอด (บาท)','สถานะ','บัญชีผู้ซื้อ (ค่าแฮช)'];
  if(!Array.isArray(rows)||header.some((v,i)=>rows[0]?.[i]!==v))throw Error('Invalid order schema');
  const ids=new Set(rows.slice(1).filter(r=>r[0]&&r[4]===buyer&&r[3]==='APPROVED'&&Number(r[2])===9&&Object.hasOwn(APPS,r[1])).map(r=>r[1]));
  return [...ids].map(id=>({id,title:APPS[id]}));
}
export function handlerFactory({env=process.env,fetcher=fetch,load=readOrders}={}){
  return async function handler(req,res){
    res.setHeader('Cache-Control','private, no-store'); res.setHeader('X-Content-Type-Options','nosniff');
    if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'method'});}
    if(req.headers.origin!=='https://app.kahub.biz')return res.status(403).json({error:'origin'});
    const {KAHUB_MY_APP_ENABLED:enabled,KAHUB_SHEETS_PRIVATE_KEY:key,KAHUB_SHEETS_CLIENT_EMAIL:email,KAHUB_ORDERS_SHEET_ID:sheet,KAHUB_ORDER_HMAC_KEY:hashKey}=env;
    if(enabled!=='true'||!key||!email||!sheet||!hashKey||hashKey.length<32)return res.status(503).json({error:'not_ready'});
    const mode=req.body?.mode;
    const auth=(req.headers.authorization??'').match(/^Bearer ([A-Za-z0-9._-]{30,6000})$/);
    if(!Object.hasOwn(channels,mode)||!auth)return res.status(401).json({error:'login_required'});
    try {
      const r=await fetcher('https://api.line.me/oauth2/v2.1/verify',{...opts,method:'POST',body:new URLSearchParams({id_token:auth[1],client_id:channels[mode]})});
      if(!r.ok)return res.status(r.status>=500?503:401).json({error:'line_verification'});
      const p=await r.json();
      if(p.iss!=='https://access.line.me'||p.aud!==channels[mode]||!(p.exp>now())||!/^U[0-9a-f]{32}$/.test(p.sub??''))return res.status(401).json({error:'line_verification'});
      const buyer=createHmac('sha256',hashKey).update('kahub-order-v1:'+p.sub).digest('hex');
      const rows=await load({email,key:key.replace(/\\n/g,'\n'),sheet},fetcher);
      return res.status(200).json({apps:purchasesFor(rows,buyer)});
    } catch { return res.status(503).json({error:'order_lookup_unavailable'}); }
  }
}
export default handlerFactory();
