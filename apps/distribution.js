import '../ui/local-app.js';

if (new URLSearchParams(location.search).get('kabiz') === 'developing') {
  for (const link of document.querySelectorAll('a[href*="checkout.html?"]')) {
    const url = new URL(link.href);
    url.searchParams.set('kabiz', 'developing');
    link.href = url.href;
  }
}

const display = matchMedia('(display-mode: standalone)');
const controls = document.querySelector('[data-install-controls]');
const button = controls?.querySelector('[data-install]');
const status = controls?.querySelector('[data-install-status]');
const help = controls?.querySelector('[data-install-help]');
let pending, installed = false, busy = false;
function refresh() {
  if (!controls) return;
  controls.hidden = display.matches || navigator.standalone === true;
  button.hidden = installed;
  button.disabled = busy;
}
refresh();
display.addEventListener?.('change', refresh);
window.addEventListener('beforeinstallprompt', event => {
  if (!controls) return;
  event.preventDefault();
  pending = event;
});
window.addEventListener('appinstalled', () => {
  installed = true;
  pending = undefined;
  if (status) status.textContent = 'ติดตั้งแล้ว เปิดจากไอคอนของแอปบนหน้าจอหลักได้เลย';
  if (help) help.hidden = true;
  refresh();
});
function showHelp() {
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
  help.querySelector('[data-install-instructions]').textContent = apple
    ? 'เปิดหน้านี้ใน Safari แล้วแตะ แชร์ → เพิ่มไปยังหน้าจอโฮม'
    : 'เปิดหน้านี้ใน Chrome หรือ Edge โดยตรง แล้วเลือก ติดตั้งแอป หรือ เพิ่มลงในหน้าจอหลัก ในเมนูเบราว์เซอร์ หากติดตั้งแล้วให้เปิดจากไอคอนเดิม';
  help.hidden = false;
  help.open = true;
}
button?.addEventListener('click', async () => {
  if (busy || installed) return;
  if (!pending) { showHelp(); return; }
  const event = pending;
  pending = undefined;
  busy = true;
  refresh();
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (!installed) status.textContent = outcome === 'accepted' ? 'ยืนยันแล้ว เบราว์เซอร์กำลังติดตั้ง' : 'ยังไม่ได้ติดตั้ง';
  } catch {
    showHelp();
  } finally {
    busy = false;
    refresh();
  }
});
