import {APPS} from './apps.js';
const q=new URLSearchParams(location.search);
const app=q.get('app');
const by=id=>document.getElementById(id);
async function start(){
 if(!Object.hasOwn(APPS,app)){by('missing').hidden=false;return;}
 by('name').textContent=APPS[app];
 by('receipt-app').textContent=APPS[app];
 by('redeem').action='/apps/access/'+app;
 by('invalid').hidden=q.get('code')!=='invalid';
 by('pay-transfer').hidden=true;by('holding').hidden=false;by('pay').hidden=false;
 const development=location.hostname!=='app.kahub.biz'&&location.hostname!=='kahub.biz';
 if(development){location.replace('/my-app/?kabiz=developing&buy='+encodeURIComponent(app));return;}
 if(q.get('legacy')==='1'||q.get('code')==='invalid'){by('holding').textContent='กรอกรหัสเดิมเพื่อเปิดแอปที่เคยซื้อ';return;}
 try{
  const r=await fetch('/api/beam-status?app='+encodeURIComponent(app),{cache:'no-store'});if(!r.ok)throw Error();
  const {mode}=await r.json();
  if(mode==='published'){location.replace('/my-app/?kabiz=published&buy='+encodeURIComponent(app));return;}
  if(mode!=='legacy')return;
  const live=document.body.dataset.paymode==='live';
  by('pay-transfer').hidden=!live;by('holding').hidden=live;
 }catch{/* Fail closed rather than expose a real QR when configuration is uncertain. */}
}
start();
