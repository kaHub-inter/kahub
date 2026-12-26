import { randomBytes } from 'node:crypto';
import { verifyLine } from '../orders/core.js';
const modes=['developing','published'];
const idOK=v=>typeof v==='string'&&/^cat-[a-f0-9]{24}$/.test(v);
export function safeUrl(raw,optional=false){
 if(optional && raw==='')return '';
 if(typeof raw!=='string'||raw.length>2048||/\s/.test(raw))return null;
 try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.includes('.')?u.href:null}catch{return null}
}
function parse(b){
 const str=(key,max,empty=false)=>typeof b[key]==='string'&&b[key].trim().length<=max&&(empty||b[key].trim())?b[key].trim():null;
 const title=str('title',100),category=str('category',60),summary=str('summary',500,true),version=str('version',32);
 const preview=safeUrl(b.previewUrl),artwork=safeUrl(b.artworkUrl??'',true),status=b.status,price=b.priceSat;
 if([title,category,summary,version,preview,artwork].includes(null)||!Number.isInteger(price)||price<0||price>10000000||!['DRAFT','PREVIEW','HIDDEN'].includes(status))return null;
 return {title,category,summary,version,preview,artwork,status,price};
}
const product=r=>({id:r.id,sellerId:r.seller_id,title:r.title,category:r.category,summary:r.summary,priceSat:r.price_sat,previewUrl:r.preview_url,artworkUrl:r.artwork_url,version:r.version,status:r.status,revision:r.revision});
export function catalogHandler({sql,env=process.env,identify=verifyLine}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');
  const reply=(n,b)=>res.status(n).json(b);
  const mode=env.KAHUB_ORDERS_MODE;
  if(env.KAHUB_CATALOG_ENABLED!=='true'||!sql||!modes.includes(mode))return reply(503,{error:'not_ready'});
  if(req.method==='GET'){
   // The developing database is never returned to ordinary storefront visitors.
   if((req.query?.mode??'published')!==mode)return reply(404,{error:'not_found'});
   try{
    const rows=await sql`SELECT id,title,category,summary,price_sat,preview_url,artwork_url,version FROM kahub_products WHERE status='PREVIEW' AND seller_id='kahub' ORDER BY updated_at DESC LIMIT 200`;
    return reply(200,{products:rows.map(r=>({id:r.id,title:r.title,category:r.category,summary:r.summary,priceSat:r.price_sat,previewUrl:r.preview_url,artworkUrl:r.artwork_url,version:r.version}))});
   }catch{return reply(503,{error:'unavailable'})}
  }
  if(req.method!=='POST')return reply(405,{error:'method'});
  const origin=mode==='developing'?(env.KAHUB_CATALOG_TEST_ORIGIN||'https://app.kahub.biz'):'https://app.kahub.biz';
  if(req.headers.origin!==origin)return reply(403,{error:'origin'});
  const admin=env.KAHUB_ADMIN_LINE_SUB,b=req.body,auth=(req.headers.authorization??'').match(/^Bearer ([A-Za-z0-9._-]{30,6000})$/);
  if(!/^U[0-9a-f]{32}$/.test(admin??'')||!b||b.mode!==mode||!auth)return reply(401,{error:'login_required'});
  try{
   const sub=await identify(auth[1],mode);
   if(!sub)return reply(401,{error:'login_required'});
   if(sub!==admin)return reply(403,{error:'owner_only'});
   if(b.op==='list'){
    const rows=await sql`SELECT * FROM kahub_products WHERE seller_id='kahub' ORDER BY updated_at DESC LIMIT 200`;
    return reply(200,{products:rows.map(product)});
   }
   if(b.op!=='save')return reply(400,{error:'bad_request'});
   const p=parse(b);if(!p)return reply(400,{error:'invalid_product'});
   if(b.id){
    if(!idOK(b.id)||!Number.isInteger(b.revision))return reply(400,{error:'invalid_product'});
    const rows=await sql`UPDATE kahub_products SET title=${p.title},category=${p.category},summary=${p.summary},price_sat=${p.price},preview_url=${p.preview},artwork_url=${p.artwork},version=${p.version},status=${p.status},revision=revision+1,updated_at=now() WHERE id=${b.id} AND seller_id='kahub' AND revision=${b.revision} RETURNING *`;
    return rows[0]?reply(200,{product:product(rows[0])}):reply(409,{error:'changed'});
   }
   const id='cat-'+randomBytes(12).toString('hex');
   const rows=await sql`INSERT INTO kahub_products(id,seller_id,title,category,summary,price_sat,preview_url,artwork_url,version,status) VALUES(${id},'kahub',${p.title},${p.category},${p.summary},${p.price},${p.preview},${p.artwork},${p.version},${p.status}) RETURNING *`;
   return reply(201,{product:product(rows[0])});
  }catch{return reply(503,{error:'unavailable'})}
 };
}
