/* ======================= گزارش خطاها (0049) =======================
   خطاهای جاوااسکریپت مرورگر (و Promiseهای ردشده) برای سرور فرستاده می‌شوند تا مدیر در «تنظیمات › سیستم › گزارش خطاها» ببیند؛
   خطاهای ۵۰۰ و خطاهای مرگبار PHP را خود سرور ثبت می‌کند. هر خطای تکراری در همین صفحه فقط یک بار فرستاده می‌شود. */
const errEsc = s => String(s===undefined||s===null ? "" : s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const ERR_SENT = new Set();
function errReport(message, detail, where){
  try{
    message = String(message||'').slice(0, 500);
    if(!message || !state.authUser || PREVIEW_UID) return;
    if(/ResizeObserver loop|^Script error\.?$|اتصال به سرور برقرار نشد|نشست شما پایان یافته/.test(message)) return;
    if(ERR_SENT.has(message) || ERR_SENT.size >= 15) return;
    ERR_SENT.add(message);
    const page = state.page + (state.settingsHubTab ? "/" + state.settingsHubTab : "");
    api('app_error_log', {method:'POST', body:{ message, detail:String(detail||'').slice(0, 3500) + (where ? '\n@ ' + where : ''), url:page + ' · ' + (navigator.userAgent||'').slice(0, 120) }}).catch(()=>{});
  }catch(e){}
}
window.addEventListener('error', e=>{
  /* خطای افزونه‌های مرورگر یا اسکریپت‌های بیرونی ثبت نمی‌شود */
  if(e.filename && !e.filename.startsWith(location.origin)) return;
  errReport(e.message, e.error && e.error.stack, e.filename ? e.filename.split('/').pop() + ':' + e.lineno + ':' + e.colno : '');
});
window.addEventListener('unhandledrejection', e=>{
  const r = e.reason; if(!r) return;
  /* پیام‌های عادی سرور (مثلاً «دسترسی ندارید») خطای برنامه نیستند؛ فقط خطاهای واقعی کد */
  if(r instanceof Error && !(r instanceof TypeError || r instanceof ReferenceError || r instanceof SyntaxError || r instanceof RangeError)) return;
  errReport(r && r.message || String(r), r && r.stack, 'promise');
});
let APP_ERRORS = null;
function loadAppErrors(){ api('app_errors_list').then(d=>{ APP_ERRORS = d; render(); }).catch(e=>{ APP_ERRORS = { ready:false, rows:[], error:e.message }; render(); }); }
async function clearAppErrors(){
  if(!await dkConfirm('همهٔ خطاهای ثبت‌شده پاک شوند؟')) return;
  try{ await api('app_errors_clear', {method:'POST'}); APP_ERRORS = null; render(); }catch(e){ showToast(e.message); }
}
function settingsErrorsHtml(){
  if(APP_ERRORS===null){ APP_ERRORS = { loading:true, rows:[] }; loadAppErrors(); }
  const D = APP_ERRORS;
  if(D.loading) return '<div class="card card-pad fin-dim">در حال خواندن…</div>';
  if(D.ready===false) return `<div class="card card-pad fin-dim">${D.error ? errEsc(D.error) : 'جدول گزارش خطاها هنوز ساخته نشده — تغییر 0049 را در «دیتابیس» اعمال کنید.'}</div>`;
  const kind = { js:'مرورگر', php:'سرور (PHP)', api:'سرور (۵۰۰)' };
  const rows = D.rows.map(r=>`<tr>
      <td style="padding:8px 10px;white-space:nowrap">${(d=>d.date + ' ' + d.time)(isoToFaDateTime(r.last_at))}</td>
      <td style="padding:8px 10px;white-space:nowrap"><span class="pill">${kind[r.kind]||errEsc(r.kind)}</span></td>
      <td style="padding:8px 10px"><details><summary style="cursor:pointer" dir="auto">${errEsc(r.message)}</summary>
        <pre dir="ltr" style="white-space:pre-wrap;font-size:11px;color:var(--ink-soft);margin:6px 0 0">${errEsc(r.detail||'')}${r.url ? '\n\n' + errEsc(r.url) : ''}</pre></details></td>
      <td style="padding:8px 10px;white-space:nowrap">${errEsc(r.user_name||'—')}</td>
      <td style="padding:8px 10px;text-align:center">${fmtNum(+r.n)}</td></tr>`).join('');
  return `<div class="tf-clean st-page"><div class="card card-pad">
    <div class="st-sec"><div class="st-h">گزارش خطاها</div>
      <div class="st-d">خطاهایی که در مرورگر کاربران یا روی سرور رخ داده‌اند (هر خطای یکسان در هر روز یک ردیف با تعداد تکرار؛ ۶۰ روز نگه داشته می‌شود). اگر خطایی مدام تکرار می‌شود، متن آن را برای پشتیبانی بفرستید.</div></div>
    <div class="st-actions" style="margin-bottom:10px"><button class="btn secondary small" onclick="APP_ERRORS=null;render()">تازه‌سازی</button>${D.rows.length ? '<button class="btn secondary small" onclick="clearAppErrors()">پاک کردن همه</button>' : ''}</div>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr style="color:var(--ink-soft);text-align:right"><th style="padding:8px 10px">آخرین بار</th><th style="padding:8px 10px">نوع</th><th style="padding:8px 10px">خطا</th><th style="padding:8px 10px">کاربر</th><th style="padding:8px 10px">تکرار</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="5" style="padding:14px;color:var(--ink-faint)">خطایی ثبت نشده — همه‌چیز مرتب است.</td></tr>'}</tbody></table>
  </div></div>`;
}
