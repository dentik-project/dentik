/* ======================= محصول › برنامهٔ خرید (migration 0015) =======================
   روش «بازبینی دوره‌ای تا سقف موجودی» (Periodic review, order-up-to) با بازبینی ماهانه:
   - مصرف روزانه = فروش (منهای برگشت) و خروج‌های انبار ۱۲ ماه گذشته ÷ روزها (برای کالای تازه از اولین گردشش)
   - نقطهٔ سفارش = مصرف روزانه × زمان تأمین + حداقل موجودی
   - سقف موجودی = مصرف روزانه × (۳۰ روز + زمان تأمین) + حداقل موجودی
   - اگر موجودی تا ماه بعد به زیر نقطهٔ سفارش برسد: مقدار خرید = سقف − موجودی، گردشده به حداقل سفارش / بسته
   - حداقل موجودی پیشنهادی = ۱٫۶۵ (سطح خدمت ۹۵٪) × انحراف معیار مصرف ماهانه ÷ √۳۰ × √زمان تأمین */
const PLAN_Z = 1.65, PLAN_REVIEW = 30;
const planDay = k => { const y = Math.floor(k/10000), m = Math.floor(k%10000/100), d = k%100; return y*365 + (m<=6 ? (m-1)*31 : 186 + (m-7)*30) + d; };
function planRows(){
  const t = getCurrentPersianYMD(), T = finKey(t.year, t.month, t.day), from = T - 10000, today = planDay(T);
  return invStockProducts().map(p=>{
    const s = invStockOf(p.id), R = s.rows.filter(e=>e.key>from && e.key<=T && (e.type==='sale' || e.type==='out'));
    const out = Math.max(0, -R.reduce((x, e)=>x + e.qty, 0));
    const first = s.rows.length ? s.rows[0].key : T;
    const days = first > from ? Math.max(30, today - planDay(first)) : 365;
    const daily = out / days, monthly = daily * 30;
    /* انحراف معیار مصرف ماهانه در ۱۲ ماه */
    const M = Array(12).fill(0); let maxI = 0; R.forEach(e=>{ const i = Math.min(11, Math.floor((today - planDay(e.key)) / 30.4)); M[i] -= e.qty; maxI = Math.max(maxI, i); });
    const n = Math.max(1, Math.min(12, Math.max(maxI + 1, Math.round(days / 30.4)))), mean = M.slice(0, n).reduce((a, b)=>a + b, 0) / n;
    const sd = Math.sqrt(M.slice(0, n).reduce((a, b)=>a + (b - mean)**2, 0) / n);
    const L = p.leadDays===null ? 0 : p.leadDays, ss = p.minStock===null ? 0 : p.minStock;
    const ssSuggest = out ? Math.ceil(PLAN_Z * sd / Math.sqrt(30) * Math.sqrt(Math.max(L, 1))) : 0;
    const rop = daily * L + ss, top = daily * (PLAN_REVIEW + L) + ss, onHand = s.qty;
    let qty = 0;
    if(onHand - daily * PLAN_REVIEW < rop || onHand <= ss){ qty = Math.max(0, top - onHand); const mo = p.minOrder || 0; if(qty > 0) qty = mo ? Math.ceil(qty / mo) * mo : Math.ceil(qty); }
    const lastBuy = s.rows.filter(e=>e.type==='purchase').pop();
    const cost = (lastBuy && lastBuy.unitCost) || s.avg || 0;
    const supId = p.supplierId || (lastBuy && lastBuy.ref && lastBuy.ref.supplierId) || 0;
    const level = onHand <= ss && (ss > 0 || onHand <= 0) && (out || ss) ? 'urgent' : onHand <= rop && rop > 0 ? 'rop' : qty > 0 ? 'month' : 'ok';
    return { p, out, daily, monthly, onHand, ss, ssSuggest, L, rop, top, qty, cost, amount:qty * cost, supId, level, set: p.minStock!==null || p.leadDays!==null };
  });
}
const PLAN_LEVEL = { urgent:['فوری — زیر حداقل','r'], rop:['زیر نقطهٔ سفارش','a'], month:['خرید این ماه','b'], ok:['کافی','g'] };
/* مقدار اصلاح‌شدهٔ هر کالا برای ماه جاری (همهٔ کاربران خرید یکسان می‌بینند) */
const planPeriod = () => { const t = getCurrentPersianYMD(); return `${toLatinDigits(t.year)}-${MONTHS.indexOf(t.month)+1}`; };
const planEdits = () => (TABLE_SETTINGS['plan:'+planPeriod()] || {});
async function planSetQty(pid, v){
  const e = Object.assign({}, planEdits()), x = toLatinDigits(String(v||'')).replace(/[^0-9.]/g, '');
  if(x==='') delete e[pid]; else e[pid] = +x;
  try{ await api('purchase_plan_save', {method:'POST', body:{ period:planPeriod(), qty:e }}); TABLE_SETTINGS['plan:'+planPeriod()] = e; render(); }
  catch(err){ alert(err.message||'خطا در ذخیره'); }
}
async function planReset(){ if(!await dkConfirm('مقدارهای اصلاح‌شدهٔ این ماه پاک شود و پیشنهاد نرم‌افزار برگردد؟')) return;
  try{ await api('purchase_plan_save', {method:'POST', body:{ period:planPeriod(), qty:{} }}); TABLE_SETTINGS['plan:'+planPeriod()] = {}; render(); }catch(err){ alert(err.message||'خطا'); } }
function invPlanHtml(){
  const ed = canInv(), E = planEdits();
  const all = planRows().map(r=>{ r.suggest = r.qty; if(E[r.p.id]!==undefined){ r.qty = +E[r.p.id]; r.edited = true; r.amount = r.qty * r.cost; } return r; }), q = v => invQtyFmt(Math.round(v*10)/10);
  const cols = [
    { id:'cat', label:'دسته', filter:true, sort:r=>r.p.category, text:r=>r.p.category||'', cell:r=>r.p.category||'—' },
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name },
    { id:'level', label:'وضعیت', filter:'select', options:[['buy','نیاز به خرید'],['all','همه'],['urgent','فوری'],['rop','زیر نقطهٔ سفارش'],['month','خرید این ماه'],['ok','کافی'],['unset','بدون تنظیم']],
      match:(r, v)=> v==='buy' ? r.qty>0 : v==='unset' ? !r.set : r.level===v, sort:r=>['urgent','rop','month','ok'].indexOf(r.level), text:r=>PLAN_LEVEL[r.level][0], cell:r=>stPill(PLAN_LEVEL[r.level][0], PLAN_LEVEL[r.level][1]) },
    { id:'onHand', label:'موجودی', sort:r=>r.onHand, text:r=>r.onHand, cell:r=>`<span class="${r.onHand<=0?'fin-a-payment':''}">${q(r.onHand)}</span>` },
    { id:'monthly', label:'مصرف ماهانه', sort:r=>r.monthly, text:r=>Math.round(r.monthly*10)/10, cell:r=>r.out ? q(r.monthly) : '—' },
    { id:'ss', label:'حداقل موجودی', sort:r=>r.ss, text:r=>r.ss, cell:r=>r.p.minStock===null ? `<span class="fin-dim">— (پیشنهاد ${q(r.ssSuggest)})</span>` : q(r.ss) },
    { id:'lead', label:'زمان تأمین (روز)', sort:r=>r.L, text:r=>r.L, cell:r=>r.p.leadDays===null ? '<span class="fin-dim">—</span>' : fmtNum(r.L) },
    { id:'rop', label:'نقطهٔ سفارش', sort:r=>r.rop, text:r=>Math.round(r.rop), cell:r=>r.rop ? q(r.rop) : '—' },
    { id:'top', label:'سقف موجودی', sort:r=>r.top, text:r=>Math.round(r.top), cell:r=>r.top ? q(r.top) : '—' },
    { id:'qty', label:'مقدار خرید', sort:r=>r.qty, text:r=>r.qty, cell:r=> ed ? `<input class="inv-in num plan-qty" data-no-value-restore inputmode="decimal" value="${r.qty ? faDigits(Math.round(r.qty*100)/100) : ''}" placeholder="—" title="${r.edited ? `پیشنهاد نرم‌افزار: ${q(r.suggest)}` : 'پیشنهاد نرم‌افزار'}" onclick="event.stopPropagation()" onchange="planSetQty(${r.p.id}, this.value)"/>${r.edited ? `<span class="fin-dim plan-sug" title="پیشنهاد نرم‌افزار">${q(r.suggest)}</span>` : ''}` : (r.qty ? `<b>${q(r.qty)}</b>` : '—') },
    { id:'supplier', label:'تأمین‌کننده', filter:true, sort:r=>rptPersonName(r.supId), text:r=>r.supId ? rptPersonName(r.supId) : '', cell:r=>r.supId ? rptPersonName(r.supId) : '—' },
    ...(perm('product.cost') ? [{ id:'cost', label:'آخرین بهای خرید', sort:r=>r.cost, text:r=>Math.round(r.cost), cell:r=>r.cost ? fmtMoney(r.cost) : '—' },
      { id:'amount', label:'مبلغ تقریبی', sort:r=>r.amount, text:r=>Math.round(r.amount), cell:r=>r.amount ? fmtMoney(r.amount) : '—', total:L=>fmtMoney(L.reduce((s, r)=>s + r.amount, 0)) }] : []),
  ];
  const st = getTableState('invPlan'); if(st.filters.level===undefined) st.filters.level = 'buy';
  const t = getCurrentPersianYMD();
  return pageShell({ title:`برنامهٔ خرید ${t.month} ${t.year}`, tableKey:'invPlan', tools:`${dtSearchBoxHtml('invPlan', cols)}${ed && Object.keys(E).length ? `<button class="btn secondary" title="برگرداندن پیشنهاد نرم‌افزار" onclick="planReset()">برگرداندن پیشنهادها</button>` : ''}`, body:`
    ${dentikTable('invPlan', { cols, list:all, totals:true, emptyText:'کالای انباری ثبت نشده', rowClick: perm('product.edit') ? r=>`editProduct(${r.p.id})` : null })}
    <div class="tf-note">مصرف از فروش و خروج‌های ۱۲ ماه گذشته. نقطهٔ سفارش = مصرف روزانه × زمان تأمین + حداقل موجودی؛ سقف = مصرف روزانه × (۳۰ روز + زمان تأمین) + حداقل موجودی. کالایی که تا ماه بعد به زیر نقطهٔ سفارش می‌رسد خرید پیشنهادی (سقف − موجودی، گردشده به حداقل سفارش) می‌گیرد. حداقل موجودی پیشنهادی برای سطح خدمت ۹۵٪ است. مقدار خرید هر ردیف قابل اصلاح است (برای همین ماه ذخیره می‌شود و پیشنهاد نرم‌افزار کنارش می‌ماند). حداقل موجودی، زمان تأمین، حداقل سفارش و تأمین‌کننده را در فرم هر کالا وارد کنید (روی ردیف بزنید).</div>` });
}
(function(){
  /* آخرین تب محصول */
  DOMAINS.product.tabs.push(['plan','برنامهٔ خرید', ()=>perm('purchasePlan.view'), 'purchasing', ()=>invReady(invPlanHtml)]);
})();
