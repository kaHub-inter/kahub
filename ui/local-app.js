if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register(new URL('../sw.js', import.meta.url), {scope:new URL('../',import.meta.url).href})
    .catch(()=>{ /* Online use remains available if offline storage is blocked. */ });
}
