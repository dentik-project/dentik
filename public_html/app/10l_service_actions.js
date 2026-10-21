/* ======================= فرم خدمات: فاکتور خدمات، دریافت و حواله (مثل ردیف کارهای فاکتور) =======================
   زیر فرم اجرای فرایند «خدمات» یک ردیف دکمه است: «فاکتور خدمات» (فاکتور تازه با مشتریِ همین فرم)، «دریافت» (برای فاکتور وصل‌شده)
   و «حواله» (سند انبار خروج با مرجع همان فاکتور). فاکتورهای ساخته‌شده از این فرم در result اجرا (saleIds) نگه داشته می‌شوند
   و همین‌جا با مبلغ و ماندهٔ دریافت دیده و باز می‌شوند. */
const SVC_LINK = { runId:null };
function svcIsServiceRun(){ const p = typeof servicesProcess==='function' ? servicesProcess() : null; return !!p && state.activityRunModal===p.id; }
/* مشتریِ فرم: اولین فیلد «مشتری» (انتخاب از اشخاص) که مقدار دارد — مقدار شناسه یا نام شخص است */
function runCustomerId(){
  for(const s of ACTIVITY_RUN_STEPS){
    const def = runStepDef(s);
    for(const f of (def.fields||[])){
      if(!(f.optionsSource==='customers' || f.type==='customer')) continue;
      let v = (s.fieldValues||{})[f.id]; if(Array.isArray(v)) v = v[0];
      if(v===undefined || v===null || v==='') continue;
      const byId = custByIdS(v); if(byId) return byId.id;
      const n = srchNorm(v), byName = CUSTOMERS.find(c=>!c.mergedInto && srchNorm(c.name)===n); if(byName) return byName.id;
    }
  }
  return 0;
}
const svcSales = () => (state.activityRunSaleIds||[]).map(id=>saleById(id)).filter(Boolean);
function svcActionsHtml(){
  if(!svcIsServiceRun()) return '';
  const saved = !state.activityRunIsDraft && state.activityRunLogId;
  const sales = svcSales(), last = sales[sales.length-1], fin = perm('receipt.create');
  const left = s => saleTotal(s.id) - (FIN.loaded ? finSalePaid(s.id) : 0);
  const btn = (label, js, dis, tip) => `<button type="button" class="sa-btn" ${dis ? `disabled title="${tip||''}" style="opacity:.45;cursor:default"` : `onclick="${js}"`}>${ICO.plus}<span>${label}</span></button>`;
  return `<div class="svc-acts" style="border-top:1px solid var(--border);padding-top:12px;margin-top:4px">
    ${sales.length ? `<div class="svc-sales">${sales.map(s=>{ const l = left(s); return `<a class="svc-sale" onclick="openSaleModal(null, ${s.id})"><span>فاکتور خدمات <b class="num">${faDigits(saleNo(s))}</b></span><span class="num">${fmtMoney(saleTotal(s.id))}</span>${FIN.loaded ? (l>0 ? stPill(`مانده ${fmtNum(l)}`, 'r') : stPill('تسویه', 'g')) : ''}</a>`; }).join('')}</div>` : ''}
    <div class="sa-bar">
      ${btn('حواله', 'svcStockOut()', !saved || !(typeof invMoveKinds==='function' && invMoveKinds().includes('out')), 'اول فرم خدمات را ثبت کنید')}
    </div></div>`;
}
function svcNewInvoice(){
  SVC_LINK.runId = state.activityRunLogId;
  const cid = runCustomerId();
  openSaleModal(cid || null, null, false, { service:true });
  if(!cid) showToast('مشتری در فرم خدمات انتخاب نشده؛ در فاکتور انتخابش کنید');
}
function svcReceipt(){
  const s = svcSales().slice(-1)[0]; if(!s) return;
  finEnsure();
  const left = saleTotal(s.id) - (FIN.loaded ? finSalePaid(s.id) : 0);
  openFinTxn('new', 'receipt', { personId:s.customerId, saleId:s.id, amount: left>0 ? left : '', status:'done' });
}
function svcStockOut(){
  invEnsure();
  const s = svcSales().slice(-1)[0];
  openInvMove('new', 'out');
  if(state.invMove && s) state.invMove.refDoc = 's:' + s.id;
  render();
}
/* بعد از ثبت فاکتور تازه: اگر از فرم خدمات زده شده، به همان اجرا وصل و اجرا ذخیره می‌شود */
async function svcAfterSale(saleId){
  const runId = SVC_LINK.runId; SVC_LINK.runId = null;
  if(!runId || !saleId) return;
  const log = ACTIVITY_LOGS.find(l=>l.id===runId); if(!log) return;
  let data = {}; try{ data = runNormalizeSteps(JSON.parse(log.result||'{}')); }catch(e){}
  const ids = Array.isArray(data.saleIds) ? data.saleIds : [];
  if(!ids.includes(+saleId)) ids.push(+saleId);
  data.saleIds = ids;
  if(state.activityRunLogId===runId) state.activityRunSaleIds = ids.slice();
  try{ const body = { id:log.id, activityId:log.activityId, date:log.date, note:log.note, result:JSON.stringify(data) }; await logActivityApi(body); log.result = body.result; }
  catch(e){ console.error(e); }
}

/* ---- مرحلهٔ «صدور فاکتور» و «تسویه مالی»: به‌جای فیلد، دکمهٔ افزودن یا انتخاب از سندهای موجود ---- */
function svcStepKind(s){
  if(!s || !svcIsServiceRun()) return '';
  const t = String(s.title||'').trim();
  return t==='فاکتور و تسویه' ? 'both' : t==='صدور فاکتور' ? 'invoice' : t==='تسویه مالی' ? 'settle' : '';
}
function svcPick(k){ state.svcPickKind = state.svcPickKind===k ? null : k; render(); }
async function svcSaveSaleIds(ids){
  const log = ACTIVITY_LOGS.find(l=>l.id===state.activityRunLogId); if(!log) return;
  let data = {}; try{ data = runNormalizeSteps(JSON.parse(log.result||'{}')); }catch(e){}
  data.saleIds = ids; state.activityRunSaleIds = ids.slice();
  const body = { id:log.id, activityId:log.activityId, date:log.date, note:log.note, result:JSON.stringify(data) };
  await logActivityApi(body); log.result = body.result;
}
async function svcLinkSale(id){
  const ids = (state.activityRunSaleIds||[]).slice(); if(!ids.includes(+id)) ids.push(+id);
  try{ await svcSaveSaleIds(ids); state.svcPickKind = null; showToast('فاکتور به این فرم وصل شد'); render(); }catch(e){ alert(e.message||'وصل نشد'); }
}
async function svcUnlinkSale(id){
  if(!await dkConfirm('این فاکتور از فرم جدا شود؟ (خود فاکتور حذف نمی‌شود)')) return;
  try{ await svcSaveSaleIds((state.activityRunSaleIds||[]).filter(x=>+x!==+id)); render(); }catch(e){ alert(e.message||'جدا نشد'); }
}
function svcNewWarranty(){
  SVC_LINK.runId = state.activityRunLogId;
  const cid = runCustomerId();
  openSaleModal(cid || null, null, false, { service:true, warranty:true });
  if(!cid) showToast('مشتری در فرم خدمات انتخاب نشده؛ در فاکتور انتخابش کنید');
}
async function svcLinkReceipt(txnId){
  const s = svcSales().slice(-1)[0]; if(!s){ alert('اول فاکتور خدمات را وصل کنید.'); return; }
  try{ await api('fin_txn_link_sale', {method:'POST', body:{ id:txnId, saleId:s.id }}); await loadFinData(); state.svcPickKind = null; showToast('دریافت به فاکتور وصل شد'); render(); }
  catch(e){ alert(e.message||'وصل نشد'); }
}
function svcStepDocsHtml(kind){
  if(kind==='both') return svcStepDocsHtml('invoice') + svcStepDocsHtml('settle');
  finEnsure(); const saved = !state.activityRunIsDraft && state.activityRunLogId, ro = runReadOnly && runReadOnly();
  const cid = runCustomerId(), sales = svcSales(), last = sales[sales.length-1], fin = perm('receipt.create'), pick = state.svcPickKind;
  const btn = (label, js, dis, tip) => `<button type="button" class="sa-btn" ${dis ? `disabled title="${tip||''}" style="opacity:.45;cursor:default"` : `onclick="${js}"`}>${ICO.plus}<span>${label}</span></button>`;
  const pickBtn = (label, k, dis, tip) => `<button type="button" class="sa-btn ${pick===k?'on':''}" ${dis ? `disabled title="${tip||''}" style="opacity:.45;cursor:default"` : `onclick="svcPick('${k}')"`}><span>${label}</span></button>`;
  if(kind==='invoice'){
    const linked = new Set(sales.map(s=>+s.id));
    const avail = SALES.filter(s=>cid && +s.customerId===+cid && s.docType==='invoice' && saleIsService(s) && !linked.has(+s.id)).sort((a, b)=>b.id - a.id).slice(0, 30);
    return `<div class="svc-step">
      ${sales.length ? `<div class="svc-sales">${sales.map(s=>`<div class="svc-sale"><a onclick="openSaleModal(null, ${s.id})"><span>${s.warranty ? 'فاکتور گارانتی' : 'فاکتور خدمات'} <b class="num">${faDigits(saleNo(s))}</b></span></a>
        <span class="num">${s.warranty ? 'هزینهٔ گارانتی ' + fmtMoney(saleWarrantyCost(s).total) : fmtMoney(saleTotal(s.id))}</span>${ro ? '' : `<button type="button" class="icon-only-btn" title="جدا کردن از این فرم" onclick="svcUnlinkSale(${s.id})">×</button>`}</div>`).join('')}</div>` : '<div class="fin-dim" style="margin-bottom:8px">هنوز فاکتوری به این فرم وصل نشده است.</div>'}
      <div class="sa-bar">${btn('فاکتور خدمات جدید', 'svcNewInvoice()', !saved || !canSales(), 'اول فرم خدمات را ثبت کنید')}${btn('فاکتور گارانتی', 'svcNewWarranty()', !saved || !canSales(), 'اول فرم خدمات را ثبت کنید')}${pickBtn('انتخاب از فاکتورهای موجود', 'sale', !saved || !cid, !cid ? 'مشتری در فرم انتخاب نشده' : 'اول فرم را ثبت کنید')}</div>
      ${pick==='sale' ? `<div class="svc-pick">${avail.length ? avail.map(s=>`<button type="button" onclick="svcLinkSale(${s.id})"><span>${s.warranty ? 'گارانتی' : 'خدمات'} ${faDigits(saleNo(s))} · ${fmtDateShort(s.day, s.month, s.year)}</span><b class="num">${fmtMoney(saleTotal(s.id))}</b></button>`).join('') : '<div class="fin-dim">فاکتور خدمات دیگری برای این مشتری نیست.</div>'}</div>` : ''}
    </div>`;
  }
  /* تسویه مالی */
  const left = s => s.warranty ? 0 : saleTotal(s.id) - (FIN.loaded ? finSalePaid(s.id) : 0);
  const rec = FIN.loaded && last ? FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+last.id).sort((a, b)=>a.key - b.key) : [];
  const free = FIN.loaded && cid ? FIN.txns.filter(t=>t.kind==='receipt' && +t.personId===+cid && !t.saleId).sort((a, b)=>b.key - a.key).slice(0, 30) : [];
  return `<div class="svc-step">
    ${sales.length ? `<div class="svc-sales">${sales.map(s=>{ const l = left(s); return `<div class="svc-sale"><a onclick="openSaleModal(null, ${s.id})"><span>${s.warranty ? 'فاکتور گارانتی' : 'فاکتور خدمات'} <b class="num">${faDigits(saleNo(s))}</b></span></a>
      <span class="num">${s.warranty ? 'گارانتی — بدون دریافت' : l>0 ? 'مانده ' + fmtNum(l) : 'تسویه‌شده'}</span></div>`; }).join('')}</div>` : '<div class="fin-dim" style="margin-bottom:8px">اول در مرحلهٔ «صدور فاکتور» فاکتور خدمات را وصل کنید.</div>'}
    ${rec.length ? `<div class="sa-list">${rec.map(t=>`<div onclick="openFinTxn(${t.id})" style="cursor:pointer"><span>${fmtDateShort(t.day, t.month, t.year)} · ${mkLabel(FIN_METHODS, t.method)}${(finAcc(t.accountId)||{}).name ? ' · ' + finAcc(t.accountId).name : ''}</span><b class="num">${fmtMoney(t.amount)}</b></div>`).join('')}</div>` : ''}
    <div class="sa-bar">${btn('ثبت دریافت', 'svcReceipt()', !last || !fin || last.warranty, !last ? 'اول فاکتور خدمات را وصل کنید' : last.warranty ? 'فاکتور گارانتی دریافت ندارد' : 'دسترسی ثبت دریافت ندارید')}${pickBtn('انتخاب از دریافت‌های موجود', 'receipt', !last || !free.length || last.warranty, 'دریافتِ بدون فاکتورِ این مشتری نیست')}</div>
    ${pick==='receipt' ? `<div class="svc-pick">${free.map(t=>`<button type="button" onclick="svcLinkReceipt(${t.id})"><span>${fmtDateShort(t.day, t.month, t.year)} · ${mkLabel(FIN_METHODS, t.method)}</span><b class="num">${fmtMoney(t.amount)}</b></button>`).join('')}</div>` : ''}
  </div>`;
}
