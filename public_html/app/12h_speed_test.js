/* ======================= تست سرعت (تنظیمات › سیستم) =======================
   جدا می‌کند کندی از کجاست: اینترنت تا هاست (پینگ و سرعت دانلود)، خود هاست (پردازش PHP، دیتابیس، دیسک، OPcache)،
   فهرست‌های اصلی نرم‌افزار (زمان و حجم واقعی هر کدام) و مرورگر/دستگاه کاربر (زمان رندر). نتیجه با «خوب / قابل قبول / کند» و یک جمع‌بندی. */
let SPEED = null;
const spRate = (v, good, ok, lowerBetter=true) => v===null || v===undefined ? 'n' : lowerBetter ? (v<=good ? 'g' : v<=ok ? 'a' : 'r') : (v>=good ? 'g' : v>=ok ? 'a' : 'r');
const spPill = r => ({ g:stPill('خوب','g'), a:stPill('قابل قبول','a'), r:stPill('کند','r'), n:'—' })[r];
async function spTime(fn){ const t = performance.now(); const v = await fn(); return { ms: performance.now() - t, v }; }
async function speedRun(){
  if(SPEED && SPEED.busy) return;
  SPEED = { busy:true, step:'پینگ…', rows:[] }; render();
  const R = SPEED, step = s => { R.step = s; render(); };
  try{
    /* ۱) پینگ: ۱۰ درخواست کوچک پشت‌سرهم */
    const pings = []; for(let i=0; i<10; i++){ const t = await spTime(()=>api('speed_ping')); pings.push(t.ms); }
    pings.sort((a, b)=>a-b); R.ping = { min:pings[0], med:pings[5] };
    /* ۲) سرعت دانلود از هاست (۱ مگابایت، دو بار) */
    step('سرعت دانلود…'); let best = 0;
    for(let i=0; i<2; i++){ const t = performance.now(); const r = await fetch(API_BASE + '?action=speed_blob&kb=1024&r=' + Math.random(), { credentials:'include' }); const b = await r.arrayBuffer(); const s = (performance.now() - t) / 1000; best = Math.max(best, b.byteLength * 8 / 1e6 / s); }
    R.mbps = best;
    /* ۳) خود هاست */
    step('پردازش هاست و دیتابیس…'); const h = await spTime(()=>api('speed_test')); R.host = h.v; R.hostMs = h.ms;
    /* ۴) فهرست‌های اصلی: زمان و حجم واقعی (بی کش) */
    R.lists = [];
    for(const [a, l] of [['customers_list','اشخاص'],['sales_list','فاکتورها'],['sale_items_list','ردیف‌های فاکتور'],['products_list','کالاها'],['fin_data','اسناد مالی'],['mk_data','فرصت‌ها']]){
      step(`دریافت ${l}…`); const t = performance.now();
      try{ const r = await fetch(API_BASE + '?action=' + a + '&r=' + Math.random(), { credentials:'include' }); const txt = await r.text(); const ms = performance.now() - t;
        const e = performance.getEntriesByType('resource').filter(x=>x.name.includes('action=' + a)).pop();
        R.lists.push({ l, ms, kb: txt.length/1024, wire: e && e.transferSize ? e.transferSize/1024 : null, ttfb: e ? e.responseStart - e.requestStart : null, ok:r.ok }); }
      catch(e){ R.lists.push({ l, ms:null, kb:0, ok:false }); }
    }
    /* ۵) مرورگر و دستگاه */
    step('رندر در مرورگر…'); const keep = state.page; let rs = [];
    for(let i=0; i<3; i++){ const t = performance.now(); render(); rs.push(performance.now() - t); }
    R.render = rs.reduce((s, x)=>s + x, 0) / rs.length;
    const t = performance.now(); let x = 0; for(let i=0; i<3e6; i++) x += i % 7; R.deviceCpu = performance.now() - t;
    state.page = keep;
  }catch(e){ R.error = e.message || 'خطا'; }
  R.busy = false; R.at = new Date(); render();
}
function speedTestHtml(){
  const R = SPEED, h = R && R.host || {};
  const row = (l, v, r, hint) => `<tr><td class="pm-name">${l}</td><td class="pm-c num">${v}</td><td class="pm-c">${spPill(r)}</td><td class="fin-dim" style="font-size:11.5px">${hint||''}</td></tr>`;
  const ms = v => v===null || v===undefined ? '—' : `${fmtNum(Math.round(v))} ms`;
  let body = `<div class="tf-note">این تست جدا می‌کند کندی از کجاست: اینترنت شما تا هاست، خود هاست (پردازش، دیتابیس، دیسک)، حجم داده‌های نرم‌افزار، یا مرورگر و دستگاه شما. حدود ۲۰ ثانیه طول می‌کشد؛ بهتر است چند بار و در ساعت‌های مختلف اجرا شود.</div>
    <div style="margin:12px 0"><button class="btn" ${R && R.busy ? 'disabled' : ''} onclick="speedRun()">${R && R.busy ? `در حال تست — ${R.step}` : R ? 'تست دوباره' : 'شروع تست سرعت'}</button></div>`;
  if(R && R.error) body += `<div style="color:var(--red)">${mkEsc(R.error)}</div>`;
  if(R && !R.busy && !R.error){
    const rows = [], verdict = [];
    const pr = spRate(R.ping.med, 150, 400); rows.push(row('پینگ (رفت و برگشت تا هاست)', `${ms(R.ping.med)} <span class="fin-dim">(کمترین ${ms(R.ping.min)})</span>`, pr, 'زمان یک درخواست خالی؛ اگر بالاست، فاصله یا اینترنت تا هاست کند است'));
    const dr = spRate(R.mbps, 10, 3, false); rows.push(row('سرعت دانلود از هاست', `${R.mbps.toFixed(1)} Mbps`, dr, 'پهنای باند بین شما و هاست'));
    const cr = spRate(h.cpu_ms, 60, 150); rows.push(row('پردازش PHP روی هاست', ms(h.cpu_ms), cr, 'یک محاسبهٔ ثابت؛ روی هاست خوب زیر ۶۰ میلی‌ثانیه'));
    const or = h.opcache ? 'g' : 'r'; rows.push(row('OPcache (کش کد PHP)', h.opcache ? 'روشن' : 'خاموش', or, h.opcache ? '' : 'خاموش بودنش هر درخواست را کند می‌کند؛ از پشتیبانی هاست بخواهید روشن کنند (cPanel › Select PHP Version › opcache)'));
    const br = spRate(h.db_roundtrip_ms, 1, 5); rows.push(row('رفت و برگشت دیتابیس', `${h.db_roundtrip_ms} ms`, br, 'هر پرس‌وجوی کوچک'));
    const jr = spRate(h.db_customers_ms, 300, 900); rows.push(row(`خواندن همهٔ اشخاص از دیتابیس (${fmtNum(h.customers||0)})`, ms(h.db_customers_ms), jr, ''));
    const kr = spRate(h.disk_4mb_ms, 60, 250); rows.push(row('دیسک هاست (نوشتن و خواندن ۴ مگابایت)', ms(h.disk_4mb_ms), kr, ''));
    R.lists.forEach(x=>{ const r = x.ok ? spRate(x.ms, 800, 2500) : 'r'; rows.push(row(`دریافت ${x.l}`, `${ms(x.ms)} <span class="fin-dim">· ${fmtNum(Math.round(x.wire || x.kb))} KB${x.ttfb!==null && x.ttfb!==undefined ? ` · آماده‌سازی هاست ${ms(x.ttfb)}` : ''}</span>`, r, x.ok ? '' : 'خطا')); });
    const rr = spRate(R.render, 60, 200); rows.push(row('رندر صفحه در مرورگر', ms(R.render), rr, 'به سرعت دستگاه و مرورگر شما بستگی دارد'));
    const dv = spRate(R.deviceCpu, 40, 120); rows.push(row('پردازش دستگاه شما', ms(R.deviceCpu), dv, ''));
    if(pr==='r' || dr==='r') verdict.push('اینترنت شما تا هاست کند است (پینگ یا سرعت دانلود). اگر هاست خارج از ایران است، هاست داخل ایران معمولاً خیلی سریع‌تر است.');
    if(cr==='r' || br==='r' || kr==='r' || or==='r' || R.lists.some(x=>x.ttfb>1500)) verdict.push('خود هاست کند است (پردازش، دیتابیس، دیسک یا OPcache). اگر OPcache خاموش است اول آن را روشن کنید؛ اگر باز کند بود، هاست با منابع بیشتر (CPU/رم بیشتر، دیسک NVMe) لازم است.');
    if(rr==='r' || dv==='r') verdict.push('دستگاه یا مرورگر کند است؛ مرورگر به‌روز (کروم) و بستن تب‌های اضافه کمک می‌کند.');
    if(!verdict.length) verdict.push('همه‌چیز در محدودهٔ خوب است.');
    body += `<div class="pm-wrap"><table class="pm-table"><thead><tr><th class="pm-name">مورد</th><th>نتیجه</th><th>ارزیابی</th><th></th></tr></thead><tbody>${rows.join('')}</tbody></table></div>
      <div class="card card-pad" style="margin-top:12px"><div class="settings-h" style="margin-bottom:6px">جمع‌بندی</div>${verdict.map(v=>`<div style="line-height:2">• ${v}</div>`).join('')}
      <div class="fin-dim" style="font-size:11.5px;margin-top:8px">هاست: ${mkEsc(h.server||'')} · PHP ${mkEsc(h.php||'')} · دیتابیس ${mkEsc(h.db_version||'')} (${fmtNum(h.db_size_mb||0)} MB) · حافظهٔ PHP ${mkEsc(h.memory_limit||'')}${h.load ? ` · بار سرور ${h.load.map(v=>(+v).toFixed(2)).join(' / ')}` : ''}</div></div>`;
  }
  return body;
}
