import {APPS} from './apps.js';
const q=new URLSearchParams(location.search);
const app=q.get('app');
const by=id=>document.getElementById(id);
if(!Object.hasOwn(APPS,app)){by('missing').hidden=false;}
else{
 by('name').textContent=APPS[app];
 by('receipt-app').textContent=APPS[app];
 by('redeem').action='/apps/access/'+app;
 by('invalid').hidden=q.get('code')!=='invalid';
 const development=location.hostname!=='app.kahub.biz'&&location.hostname!=='kahub.biz';
 if(development){location.replace('/my-app/?kabiz=developing&buy='+encodeURIComponent(app));}
 const live=!development&&document.body.dataset.paymode==='live';
 by('pay-transfer').hidden=!live;
 by('holding').hidden=live;
 by('pay').hidden=false;
}
