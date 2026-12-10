// Download is initiated by the user. No request sends records outside the device.
const button=document.getElementById('export-local'),status=document.getElementById('export-feedback');
const keys=['kahub-personal-apps-v1','kahub_pwa_state_v1','kahub.english-work.v1','kahub.live-practice.v1'];
button.addEventListener('click',()=>{
  try{
    const records={};
    for(const key of keys) {
      const raw=localStorage.getItem(key);if(raw===null)continue;
      try{records[key]=JSON.parse(raw);}catch{records[key]=raw;}
    }
    if(!Object.keys(records).length){status.dataset.tone='';status.textContent='ยังไม่มีข้อมูลจากแอปในเบราว์เซอร์นี้';return;}
    const now=new Date();
    const file=new Blob([JSON.stringify({format:'kahub-device-export',version:1,exportedAt:now.toISOString(),records},null,2)],{type:'application/json;charset=utf-8'});
    const url=URL.createObjectURL(file),link=document.createElement('a');
    link.href=url;link.download='Kahub-data-'+now.toISOString().slice(0,10)+'.json';
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
    status.dataset.tone='good';status.textContent='เตรียมสำเนาข้อมูลแล้ว ดูในรายการดาวน์โหลดของเบราว์เซอร์';
  }catch{status.dataset.tone='error';status.textContent='ดาวน์โหลดข้อมูลไม่ได้ กรุณาตรวจการอนุญาตพื้นที่เก็บข้อมูล';}
});
