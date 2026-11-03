/* شمارهٔ بعدیِ سندها همان لحظهٔ ثبت جدید نشان داده می‌شود (هیچ‌جا «خودکار» نوشته نمی‌شود). شماره هنگام ذخیره از سرور با همین قاعده داده می‌شود. */
function nextSaleNo(){ let m = 0; for(const s of SALES){ const n = +s.invoiceNo || 0; if(n > m) m = n; } return m + 1; }
function nextPurchaseNo(){ const y = String(getCurrentPersianYMD().year); let m = 0; (INV.purchases||[]).forEach(p=>{ if(String(p.year)===y && (+p.docNo||0) > m) m = +p.docNo; }); return m + 1; }
function nextEmpCode(){ let m = 0; ((typeof HR!=='undefined' && HR.employees) || []).forEach(e=>{ const n = +toLatinDigits(String(e.empCode||'')).replace(/\D/g,'') || 0; if(n > m) m = n; }); return m + 1; }
/* کد کالا: بر اساس دستهٔ انتخاب‌شده از سرور گرفته می‌شود */
async function prShowNextCode(){
  const el = document.getElementById('pr-code-show'); if(!el) return;
  const cat = (document.getElementById('pr-category-select')||{}).value || '', kind = (document.getElementById('pr-type')||{}).value;
  if(!cat || cat==='__manage__'){ el.textContent = '—'; return; }
  try{ const r = await api('product_next_code&category=' + encodeURIComponent(cat) + '&stock=' + (kind==='service' ? 0 : 1)); el.textContent = faDigits(r.code || '—'); }catch(e){ el.textContent = '—'; }
}
/* تبلیغ‌های دارای مبلغ که هنوز سند پرداخت ندارند: روزی یک‌بار (فقط مدیر) برایشان سند پرداخت «تبلیغات» ساخته می‌شود */
async function adsSyncCheck(){
  try{
    if(!state.authUser || state.authUser.roleId!=='admin' || PREVIEW_UID) return;
    const k = 'dentik.adsync.' + bizUid(), today = new Date().toISOString().slice(0, 10);
    if(localStorage.getItem(k)===today) return;
    const r = await api('ads_sync_payments', { method:'POST', body:{} });
    localStorage.setItem(k, today);
    if(r && r.created){ showToast(fmtNum(r.created) + ' سند پرداخت تبلیغات ثبت شد'); if(typeof loadFinData==='function') loadFinData(); }
  }catch(e){}
}
