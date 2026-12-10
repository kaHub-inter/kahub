const assets={
  "lib": {
    "url": "https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js",
    "sha256": "0f9a5cad07941f0826586c94e089d89b918c46e5c17cf2d5a3c6f666e3bc694f"
  },
  "viewer": {
    "url": "https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.min.mjs",
    "sha256": "27fc2a057a00f92a4334ad06e17dbd7259912954e9fb7f76400bcca5fd190a9c"
  },
  "worker": {
    "url": "https://unpkg.com/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs",
    "sha256": "1baa1844c89c80a5b2797c916e75ab29254be46d8e9cb53cb6364d7aad84be36"
  }
};
let libPromise, viewerPromise;
const CACHE='myfont-pdf-tools-v1';
async function verifiedScript(name){
  const {url,sha256}=assets[name];
  let cache;
  try{if('caches' in globalThis)cache=await caches.open(CACHE);}catch{}
  let stored;
  try{stored=await cache?.match(url);}catch{}
  if(!stored&&!navigator.onLine)throw Error('เชื่อมอินเทอร์เน็ตเพื่อเปิดเครื่องมือ PDF ครั้งแรก');
  const response=stored||await fetch(url,{mode:'cors',credentials:'omit'});
  if(!response.ok)throw Error('เปิดเครื่องมือ PDF ไม่สำเร็จ ลองใหม่ค่ะ');
  const bytes=await response.arrayBuffer();
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
  if(hash!==sha256){try{await cache?.delete(url);}catch{}throw Error('ตรวจไฟล์เครื่องมือไม่ผ่าน ลองใหม่ค่ะ');}
  if(!stored&&cache){try{await cache.put(url,new Response(bytes));}catch{}}
  return URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
}
export function getPdfLib(){
  if(!libPromise)libPromise=verifiedScript('lib').then(src=>new Promise((resolve,reject)=>{
    const s=document.createElement('script');s.src=src;
    s.onload=()=>{URL.revokeObjectURL(src);s.remove();globalThis.PDFLib?resolve(globalThis.PDFLib):reject(Error('เปิดเครื่องมือ PDF ไม่สำเร็จ'));};
    s.onerror=()=>{URL.revokeObjectURL(src);s.remove();reject(Error('เปิดเครื่องมือ PDF ไม่สำเร็จ'));};
    document.head.append(s);
  })).catch(error=>{libPromise=null;throw error;});
  return libPromise;
}
export function getPdfViewer(){
  if(!viewerPromise)viewerPromise=Promise.all([verifiedScript('viewer'),verifiedScript('worker')]).then(async ([module,worker])=>{
    const pdfjs=await import(module);
    pdfjs.GlobalWorkerOptions.workerSrc=worker;
    return pdfjs;
  }).catch(error=>{viewerPromise=null;throw error;});
  return viewerPromise;
}
