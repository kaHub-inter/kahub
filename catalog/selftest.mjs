import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {catalogHandler} from './core.js';
const pg=new PGlite();const schema=fs.readFileSync(new URL('./schema.sql',import.meta.url),'utf8');await pg.exec(schema);await pg.exec(schema);
const sql=async(parts,...args)=>(await pg.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),args)).rows;
const owner='U'+'1'.repeat(32),other='U'+'2'.repeat(32),env={KAHUB_CATALOG_ENABLED:'true',KAHUB_ORDERS_MODE:'developing',KAHUB_ADMIN_LINE_SUB:owner};
const h=catalogHandler({sql,env,identify:async token=>token[0]==='A'?owner:token[0]==='B'?other:null});
async function req({who='A',method='POST',op='list',body={},query={mode:'developing'},origin='https://app.kahub.biz'}={}){
 let out;const res={headers:{},setHeader(k,v){this.headers[k]=v},status(n){this.code=n;return this},json(b){out=b}};
 await h({method,headers:{origin,authorization:'Bearer '+who.repeat(70)},query,body:{mode:'developing',op,...body}},res);assert.equal(res.headers['Cache-Control'],'private, no-store');return {code:res.code,...out}
}
const data={title:'แอปตัวอย่าง',category:'ชีวิตประจำวัน',summary:'',version:'1.0',priceSat:19900,previewUrl:'https://test.example/app',artworkUrl:'',status:'DRAFT'};
assert.equal((await req({who:'B'})).code,403);
assert.equal((await req({who:'X'})).code,401);
assert.equal((await req({who:'B',op:'save',body:data})).code,403);
assert.equal((await req({op:'save',body:{...data,mode:'published'}})).code,401);
assert.equal((await req({origin:'https://wrong.example'})).code,403);
assert.equal((await req({op:'save',body:{...data,previewUrl:'javascript:alert(1)'}})).code,400);
assert.equal((await req({op:'save',body:{...data,priceSat:-1}})).code,400);
const created=await req({op:'save',body:data});assert.equal(created.code,201);
assert.equal((await req({method:'GET'})).products.length,0);
assert.equal((await req({method:'GET',query:{mode:'published'}})).code,404);
const id=created.product.id,revision=created.product.revision;
const published=await req({op:'save',body:{...data,id,revision,status:'PREVIEW'}});
assert.equal(published.code,200);
const changedPrice=await req({op:'save',body:{...data,id,revision:published.product.revision,status:'PREVIEW',priceSat:39900}});
assert.equal(changedPrice.code,200);
assert.equal((await req({who:'B',op:'save',body:{...data,id,revision:changedPrice.product.revision,status:'HIDDEN'}})).code,403);
const listing=await req({method:'GET'});assert.equal(listing.products.length,1);assert.equal(listing.products[0].priceSat,39900);assert.equal(listing.products[0].sellerId,undefined);
assert.equal((await req({op:'save',body:{...data,id,revision}})).code,409);
assert.equal((await req({op:'save',body:{...data,id,revision:changedPrice.product.revision,status:'HIDDEN'}})).code,200);
assert.equal((await req({method:'GET'})).products.length,0);
// Future creator previews must not leak through the KaHub platform catalog.
await pg.exec("INSERT INTO kahub_sellers(id,name,role,status) VALUES('other','Other','CREATOR','ACTIVE'); INSERT INTO kahub_products(id,seller_id,title,category,summary,price_sat,preview_url,status) VALUES('cat-000000000000000000000000','other','Other app','Other','','100','https://test.example/other','PREVIEW')");
assert.equal((await req({method:'GET'})).products.length,0);
assert.equal((await req()).products.length,1);
assert.equal((await req({op:'save',body:{...data,id:'cat-000000000000000000000000',revision:1}})).code,409);
env.KAHUB_CATALOG_ENABLED='false';assert.equal((await req()).code,503);
await pg.close();console.log('Catalog migration, owner auth, origin, validation, draft visibility, preview publication, price, revision, hide, mode isolation and disabled feature: passed');
