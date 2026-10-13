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
      const byId = CUSTOMERS.find(c=>String(c.id)===String(v)); if(byId) return byId.id;
      const n = srchNorm(v), byName = CUSTOMERS.find(c=>!c.mergedInto && srchNorm(c.name)===n); if(byName) return byName.id;
    }
  }
  return 0;
}
const svcSales = () => (state.activityRunSaleIds||[]).map(id=>saleById(id)).filter(Boolean);
function svcActionsHtml(){
  if(!svcIsServiceRun()) return '';
  const saved = !state.activityRunIsDraft && state.activityRunLogId;
  const sales = svcSales(), last = sales[sales.length-1], fin = hasPerm('finance') && finCan('record');
  const left = s => saleTotal(s.id) - (FIN.loaded ? finSalePaid(s.id) : 0);
  const btn = (label, js, dis, tip) => `<button type="button" class="sa-btn" ${dis ? `disabled title="${tip||''}" style="opacity:.45;cursor:default"` : `onclick="${js}"`}>${ICO.plus}<span>${label}</span></button>`;
  return `<div class="svc-acts" style="border-top:1px solid var(--border);padding-top:12px;margin-top:4px">
    ${sales.length ? `<div class="svc-sales">${sales.map(s=>{ const l = left(s); return `<a class="svc-sale" onclick="openSaleModal(null, ${s.id})"><span>فاکتور خدمات <b class="num">${faDigits(saleNo(s))}</b></span><span class="num">${fmtNum(saleTotal(s.id))}</span>${FIN.loaded ? (l>0 ? stPill(`مانده ${fmtNum(l)}`, 'r') : stPill('تسویه', 'g')) : ''}</a>`; }).join('')}</div>` : ''}
    <div class="sa-bar">
      ${btn('فاکتور خدمات', 'svcNewInvoice()', !saved || !hasPerm('sales'), 'اول فرم خدمات را ثبت کنید')}
      ${btn('دریافت', 'svcReceipt()', !last || !fin, !last ? 'اول فاکتور خدمات بزنید' : 'دسترسی ثبت دریافت ندارید')}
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
  let data = {}; try{ data = JSON.parse(log.result||'{}'); }catch(e){}
  const ids = Array.isArray(data.saleIds) ? data.saleIds : [];
  if(!ids.includes(+saleId)) ids.push(+saleId);
  data.saleIds = ids;
  if(state.activityRunLogId===runId) state.activityRunSaleIds = ids.slice();
  try{ const body = { id:log.id, activityId:log.activityId, date:log.date, note:log.note, result:JSON.stringify(data) }; await logActivityApi(body); log.result = body.result; }
  catch(e){ console.error(e); }
}
