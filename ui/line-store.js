const mode = new URLSearchParams(location.search).get('kabiz');
const ids = new Map([
  ['developing', '2013113774-WinH0ikP'],
  ['published', '2013113776-uTfDKfSa'],
]);

async function connectLine() {
  const sdk = document.createElement('script');
  sdk.src = 'https://static.line-scdn.net/liff/edge/2/sdk.js';
  sdk.referrerPolicy = 'no-referrer';
  await new Promise((resolve, reject) => {
    sdk.onload = resolve;
    sdk.onerror = reject;
    document.head.append(sdk);
  });

  const liff = window.liff;
  await liff.init({liffId: ids.get(mode)});
  if (!liff.isInClient()) return;

  document.body.classList.add('kahub-line');
  const dock = document.getElementById('line-dock');
  const myApps = new URL('./my-app/', location.href);
  myApps.searchParams.set('kabiz', mode);
  dock.querySelector('a').href = './?kabiz=' + mode;
  document.getElementById('line-dock-apps').href = myApps.href;
  document.getElementById('line-profile-link').href = myApps.href;
  dock.hidden = false;
  if (!liff.isLoggedIn()) return;

  const profile = await liff.getProfile();
  const displayName = (profile.displayName || '').trim();
  document.getElementById('line-greeting').textContent = displayName ? 'สวัสดีค่ะ ' + displayName : 'สวัสดีค่ะ';
  document.getElementById('line-profile').hidden = false;
  if (!profile.pictureUrl) return;

  const photo = new URL(profile.pictureUrl);
  if (photo.protocol !== 'https:' || !['profile.line-scdn.net', 'profile.line-apps.com'].includes(photo.hostname)) return;
  const avatar = document.getElementById('line-avatar');
  avatar.addEventListener('load', () => {
    avatar.hidden = false;
    document.getElementById('line-avatar-fallback').hidden = true;
  }, {once: true});
  avatar.src = photo.href;
}

if (ids.has(mode)) connectLine().catch(() => {
  // The public catalog remains available when LINE cannot initialize.
});
