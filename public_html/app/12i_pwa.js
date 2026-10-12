/* ======================= وب‌اپلیکیشن (PWA) =======================
   روی گوشی پیشنهاد می‌شود DENTIK به صفحهٔ اصلی گوشی اضافه شود (اندروید: دکمهٔ نصب؛ آیفون: راهنمای «Add to Home Screen»).
   نام اپ روی گوشی DENTIK است (manifest.webmanifest) و ورود با «مرا به خاطر بسپار» سمت سرور باز می‌ماند تا کاربر خارج شود. */
let PWA_PROMPT = null;
const pwaStandalone = () => (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
const pwaIsIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const pwaIsMobile = () => /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function pwaDismissed(){ try{ return Date.now() - (+localStorage.getItem('dentik.pwaDismiss') || 0) < 7 * 864e5; }catch(e){ return false; } }
function pwaDismiss(){ try{ localStorage.setItem('dentik.pwaDismiss', String(Date.now())); }catch(e){} const b = document.getElementById('pwa-banner'); if(b) b.remove(); }
async function pwaInstall(){
  if(PWA_PROMPT){ PWA_PROMPT.prompt(); try{ await PWA_PROMPT.userChoice; }catch(e){} PWA_PROMPT = null; pwaDismiss(); return; }
}
function pwaShowBanner(){
  if(!state.authUser || pwaStandalone() || !pwaIsMobile() || pwaDismissed() || document.getElementById('pwa-banner')) return;
  const ios = pwaIsIOS(); if(!ios && !PWA_PROMPT) return;
  const b = document.createElement('div'); b.id = 'pwa-banner'; b.className = 'pwa-banner';
  b.innerHTML = `<img src="icons/icon-192.png" alt=""/><div class="pwa-t"><b>DENTIK را روی گوشی نصب کنید</b>
      <span>${ios ? `در سافاری دکمهٔ اشتراک‌گذاری ${ICO.share} و بعد «Add to Home Screen» را بزنید.` : 'مثل یک اپ از صفحهٔ اصلی گوشی باز می‌شود و ورودتان باقی می‌ماند.'}</span></div>
    ${ios ? '' : '<button type="button" class="btn small" onclick="pwaInstall()">نصب</button>'}<button type="button" class="pwa-x" title="بستن" onclick="pwaDismiss()">×</button>`;
  document.body.appendChild(b);
}
window.addEventListener('beforeinstallprompt', e=>{ e.preventDefault(); PWA_PROMPT = e; setTimeout(pwaShowBanner, 1500); });
window.addEventListener('appinstalled', ()=>{ PWA_PROMPT = null; pwaDismiss(); });
if('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')){
  window.addEventListener('load', ()=>{ navigator.serviceWorker.register('sw.js').catch(()=>{}); });
}
setTimeout(()=>{ if(pwaIsIOS()) pwaShowBanner(); }, 4000);
