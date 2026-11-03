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
/* حساب پرداختِ تبلیغ: فقط هنگام ثبت تبلیغ جدید دارای هزینه نشان داده می‌شود؛ بدون انتخاب، سند پرداخت ساخته نمی‌شود */
function adPayAccField(id){
  const accs = (typeof FIN!=='undefined' && FIN.accounts || []).filter(a=>a.active && a.kind!=='petty');
  return `<div class="field"><label>حساب پرداخت هزینه</label><select id="${id}"><option value="">— بدون ثبت سند پرداخت —</option>${accs.map(a=>`<option value="${a.id}">${formEsc(a.name)}</option>`).join('')}</select></div>`;
}
/* تبلیغ‌های قدیمیِ دارای مبلغ و بدون سند پرداخت: فقط یک‌بار (مدیر) و با حسابی که خودش انتخاب می‌کند */
async function adsSyncCheck(){
  try{
    if(!state.authUser || state.authUser.roleId!=='admin' || PREVIEW_UID) return;
    const k = 'dentik.adsync2.' + bizUid();
    if(localStorage.getItem(k)) return;
    const c = await api('ads_sync_payments&count=1', { method:'POST', body:{} });
    if(!c || !c.created){ localStorage.setItem(k, '1'); return; }
    const accs = (FIN.accounts||[]).filter(a=>a.active && a.kind!=='petty');
    if(!accs.length) return;
    const w = document.createElement('div'); w.id = 'ads-sync-ov'; w.className = "modal-bg";
    w.innerHTML = `<div class="modal tf-clean sf" style="width:480px;min-height:0"><div class="sf-head"><div class="sf-title">سند پرداخت تبلیغات قبلی</div></div><div class="sf-body"><p style="font-size:13px;line-height:1.9">${fmtNum(c.created)} تبلیغِ دارای هزینه هنوز سند پرداخت ندارد. این عملیات فقط یک‌بار انجام می‌شود؛ حسابی را که هزینه‌ها از آن پرداخت شده انتخاب کنید.</p><div class="field"><label>حساب پرداخت</label><select id="ads-sync-acc"><option value="">انتخاب کنید…</option>${accs.map(a=>`<option value="${a.id}">${formEsc(a.name)}</option>`).join('')}</select></div></div><div class="sf-foot"><button class="btn secondary" onclick="localStorage.setItem('${k}','1');document.getElementById('ads-sync-ov').remove()">بعداً / نیازی نیست</button><button class="btn" onclick="adsSyncRun('${k}')">ثبت اسناد</button></div></div>`;
    document.body.appendChild(w);
  }catch(e){}
}
async function adsSyncRun(k){
  const accountId = +(document.getElementById('ads-sync-acc')||{}).value;
  if(!accountId){ alert('حساب پرداخت را انتخاب کنید.'); return; }
  try{
    const r = await api('ads_sync_payments', { method:'POST', body:{ accountId } });
    localStorage.setItem(k, '1');
    const o = document.getElementById('ads-sync-ov'); if(o) o.remove();
    showToast(fmtNum(r.created||0) + ' سند پرداخت تبلیغات ثبت شد'); if(typeof loadFinData==='function') loadFinData();
  }catch(e){ alert(e.message||'خطا'); }
}
