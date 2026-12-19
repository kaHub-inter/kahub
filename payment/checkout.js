import {APPS} from './apps.js';
const q=new URLSearchParams(location.search);
const app=q.get('app');
const by=id=>document.getElementById(id);
if(!Object.hasOwn(APPS,app)){by('missing').hidden=false;}
else{
 by('name').textContent=APPS[app];
 by('redeem').action='/apps/access/'+app;
 const invalid=q.get('code')==='invalid';
 by('invalid').hidden=!invalid;
 if(invalid && by('legacy-code'))by('legacy-code').open=true;
 const mode=q.get('kabiz')==='developing'?'developing':'published';
 const liffId=mode==='developing'?'2013113774-WinH0ikP':'2013113776-uTfDKfSa';
 by('stripe-buy').href='https://miniapp.line.me/'+liffId+'/my-app/?kabiz='+mode+'&app='+encodeURIComponent(app);
 by('pay').hidden=false;
}
