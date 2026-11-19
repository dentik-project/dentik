/* ======================= گزارش‌ها: محصول، فروش، مالی =======================
   همهٔ گزارش‌ها یک بازهٔ زمانی مشترک دارند (rptPeriod) و جدولشان dentikTable است (نوار جدول: ستون‌ها، پرینت، PDF، Excel).
   گزارش‌های حسابداری از یک دفتر کل ساخته می‌شوند (rptLedger) که هر سند نرم‌افزار را دوطرفه ثبت می‌کند:
     - مانده اول دورهٔ حساب‌های نقد و بانک: بدهکار نقد و بانک / بستانکار سرمایه و مانده‌های اول دوره
     - فروش: بدهکار حساب‌های دریافتنی (شخص) / بستانکار فروش (خالص پس از تخفیف) + مالیات فروش؛
             و بهای تمام‌شده (میانگین موزون، همان invCompute): بدهکار بهای تمام‌شده / بستانکار موجودی کالا
     - خرید: همان سند invJournal — دریافت و پرداخت (فقط انجام‌شده‌ها): همان سند finJournal
     - موجودی اول دورهٔ کالا: بدهکار موجودی کالا / بستانکار سرمایه — اصلاح موجودی و انبارگردانی: موجودی کالا ↔ کسری و اضافات انبار
     - ورود بدون خرید: بدهکار موجودی کالا / بستانکار سایر درآمدها — خروج بدون فروش (به بهای میانگین): بدهکار کسری و اضافات انبار
       (ضایعات)، مصرف داخلی کالا یا نمونه و هدیهٔ کالا / بستانکار موجودی کالا — انتقال بین انبارها سند حسابداری ندارد
   مبلغ‌ها به تومان (همان واحد بخش مالی). */
const RPT_ACC = {
  cash:['1110','موجودی نقد و بانک'], ar:['1130','حساب‌های دریافتنی'], stock:['1150','موجودی کالا'], vatIn:['1160','اعتبار مالیات بر ارزش افزودهٔ خرید'],
  ap:['2110','حساب‌های پرداختنی'], payroll:['2130','حقوق پرداختنی'], advance:['1170','مساعدهٔ کارکنان'], vatOut:['2310','مالیات بر ارزش افزودهٔ فروش'], equity:['3100','سرمایه و مانده‌های اول دوره'],
  sales:['4110','فروش'], otherIncome:['4900','سایر درآمدها'], cogs:['5110','بهای تمام‌شدهٔ کالای فروش‌رفته'], shrink:['5120','کسری و اضافات انبار'],
  internalUse:['5130','مصرف داخلی کالا'], samples:['5140','نمونه و هدیهٔ کالا'],
  retained:['3300','سود (زیان) انباشته'],   warranty:['6120','هزینهٔ گارانتی'], warrantySvc:['4120','خدمات داخلی گارانتی (انتقال هزینه)'],
  salary:['6110','حقوق و دستمزد'], commission:['6111','پورسانت فروش'], bonus:['6112','پاداش'],
};
const RPT_CLASS = [['1','دارایی‌ها'],['2','بدهی‌ها'],['3','حقوق صاحبان سرمایه'],['4','درآمدها'],['5','بهای تمام‌شده'],['6','هزینه‌ها'],['7','سایر'],['8','سایر'],['9','سایر']];

/* دستهٔ کالا در گزارش‌ها: از خود کالا، یا با نام (ردیف‌هایی که فقط نام دارند) */
let RPT_CAT_MAP = null, RPT_CAT_N = -1;
function rptCatOf(x){
  if(x && typeof x==='object') return x.category || '';
  if(RPT_CAT_N!==PRODUCTS.length){ RPT_CAT_MAP = {}; PRODUCTS.forEach(p=>{ RPT_CAT_MAP[p.name] = p.category||''; }); RPT_CAT_N = PRODUCTS.length; }
  return RPT_CAT_MAP[x] || '';
}
const rptCatCol = f => ({ id:'cat', label:'دسته', filter:true, sort:r=>rptCatOf(f(r)), text:r=>rptCatOf(f(r)), cell:r=>rptCatOf(f(r))||'—' });
/* ---- بازهٔ مشترک گزارش‌ها ---- */
function rptPeriod(){
  if(!state.rptRangeMode){ const t = getCurrentPersianYMD(); state.rptRangeMode = 'year'; state.rptDateFrom = {year:fiscalYear(), month:MONTHS[0], day:'۱'}; state.rptDateTo = {year:fiscalYear(), month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))}; }
  const f = state.rptDateFrom, t = state.rptDateTo;
  return { a: f ? finKey(f.year, f.month, f.day) : 0, b: t ? finKey(t.year, t.month, t.day) : 1e9 };
}
const rptTools = (extra) => `${extra||''}${dateFilterDropdownHtml('rpt')}`;
const rptDate = k => k ? faDigits(`${Math.floor(k/10000)}/${String(Math.floor(k%10000/100)).padStart(2,'0')}/${String(k%100).padStart(2,'0')}`) : '—';
const rptMoney = v => `<span class="num ${v<0?'fin-a-payment':''}">${v<0?'−':''}${fmtMoney(Math.abs(Math.round(v)))}</span>`;
const rptSum = (L, f) => L.reduce((s, r)=>s + (f(r)||0), 0);
const rptMoneyCol = (id, label, f, extra) => Object.assign({ id, label, money:true, sort:f, text:r=>Math.round(f(r)||0), cell:r=>rptMoney(f(r)||0), total:L=>rptMoney(rptSum(L, f)) }, extra||{});
const rptQtyCol = (id, label, f) => ({ id, label, sort:f, text:r=>f(r)||0, cell:r=>invQtyFmt(f(r)||0), total:L=>invQtyFmt(rptSum(L, f)) });
/* دکمهٔ «بازگشت» استاندارد و مینیمال برای همهٔ جدول‌ها و جزئیات گزارش‌ها */
const backBtnHtml = (js, label) => `<button type="button" class="back-btn" onclick="${js}" title="${label||'بازگشت'}"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg><span>${label||'بازگشت'}</span></button>`;
const rptBack = (label) => backBtnHtml('state.rptDrill=null;render()', label);
function rptNote(t){ return `<div class="tf-note" style="margin-bottom:10px">${t}</div>`; }
/* فیلترهای حالت/سطح (inv-mode) از نوار ابزار جدا و به‌صورت نوار شیشه‌ای تمام‌عرض بالای جدول می‌آیند */
/* گزارش ادغام‌شده (مثل «تحلیل فروش»): نوار حالت و عنوان را بالای گزارشِ حالت انتخاب‌شده می‌گذارد */
let RPT_MODE_BAR = '', RPT_MODE_TITLE = '', RPT_MODE_USED = false;
/* گزارش‌هایی که pageShell را مستقیم می‌سازند (ابزارشان انتخاب سال است) نوار حالت ادغام را با این می‌گیرند */
function rptModeSegHtml(){ if(!RPT_MODE_BAR) return ''; RPT_MODE_USED = true; return rptModeSegHtmlOf(RPT_MODE_BAR); }
function rptModeSegHtmlOf(bar){ const segs = []; String(bar).replace(/<div class="inv-mode[^"]*">[\s\S]*?<\/div>/g, m=>{ segs.push(m.replace(/ dt-right| fin-budmode/g, '')); return ''; }); return segs.length ? `<div class="rpt-seg">${segs.join('')}</div>` : ''; }
function rptShell(title, body, extraTools){
  if(RPT_MODE_BAR){ extraTools = RPT_MODE_BAR + (extraTools||''); RPT_MODE_USED = true; } if(RPT_MODE_TITLE && !state.rptDrill) title = RPT_MODE_TITLE;
  /* هر جزئیات یا ریز گزارش (rptDrill) دکمهٔ بازگشت دارد، حتی اگر خود گزارش نگذاشته باشد */
  let backBar = '';
  if(state.rptDrill){ extraTools = String(extraTools||'').replace(/<button type="button" class="back-btn"[\s\S]*?<\/button>/g, ''); if(HUB_CTX){ HUB_CTX.crumbBack = true; if(HUB_CTX.crumb) HUB_CTX.crumbLast = title; } else backBar = `<div class="back-bar">${rptBack()}</div>`; }
  const segs = []; extraTools = String(extraTools||'').replace(/<div class="inv-mode[^"]*">[\s\S]*?<\/div>/g, m=>{ segs.push(m.replace(/ dt-right| fin-budmode/g, '')); return ''; });
  const bar = segs.map(g=>`<div class="rpt-seg">${g}</div>`).join('');   /* هر نوار (حالتِ گزارش ادغام‌شده، سطح و … ) ردیف خودش را دارد */
  /* نوار حالت/سطح: زیر کارت‌های خود گزارش و بالای جدول */
  /* نوار حالت دقیقاً به بالای جدول می‌چسبد (کارت‌ها، چیپ‌ها و … بالای نوار می‌مانند) */
  let inner = backBar + body;
  if(bar){ const m = /<div class="(?:dt-wrap|xlsx-wrap)[ "]/.exec(body); inner = m ? backBar + body.slice(0, m.index) + bar + body.slice(m.index) : backBar + bar + body; }
  return pageShell({ title, tools:rptTools(extraTools), body:inner });
}
function rptDrill(rep, id){ state.rptDrill = { rep, id }; render(); }
function rptGoPerson(id){ openPartyLedger(id); }

/* ---- فروش: یک ردیف برای هر قلم فاکتور ---- */
/* گزارش‌های تب «فروش» فقط فاکتورهای کالا، تب «خدمات» فقط فاکتورهای خدمات؛ بقیه (سود و زیان، …) همه */
const rptSvcOk = s => RPT_REF ? saleRefOf(s)===RPT_REF : (!state.rptSvcMode || (state.rptSvcMode==='svc') === saleIsService(s));   /* با فیلتر «مرجع»، خودِ مرجع تعیین می‌کند (نه تفکیک کالا/خدمات گروه گزارش) */
function rptSaleLines(a, b){
  const { cogs } = invCompute(), out = [];
  SALES.forEach(s=>{
    const k = finKey(s.year, s.month, s.day); if(k<a || k>b || !rptSvcOk(s)) return;
    const cfg = saleCfgOf(s);
    saleItemsFor(s.id).forEach(si=>{ const c = saleLineCalc(si, cfg); const pr = invProductForItem(si);
      out.push({ s, si, k, qty:+si.qty||0, gross:c.base, disc:c.disc, net:c.base - c.disc, tax:c.tax, total:c.total, cost: si.warrantyCover ? 0 : (cogs[si.id]||0), stock: !!(pr && pr.isStock!==false),
        pkey: pr ? 'p'+pr.id : si.productId ? 'p'+si.productId : 'n'+(si.productName||''), pname: (pr||{}).name || si.productName || '—' }); });
  });
  return out;
}
function rptByProduct(a, b){
  const by = {};
  rptSaleLines(a, b).forEach(l=>{ const r = by[l.pkey] || (by[l.pkey] = { key:l.pkey, name:l.pname, stock:l.stock, qty:0, gross:0, disc:0, net:0, tax:0, total:0, cost:0, invoices:new Set() });
    r.qty += l.qty; r.gross += l.gross; r.disc += l.disc; r.net += l.net; r.tax += l.tax; r.total += l.total; r.cost += l.cost; r.invoices.add(l.s.id); });
  return Object.values(by).map(r=>Object.assign(r, { gp: r.net - r.cost, invoiceCount: r.invoices.size }));
}

/* ======================= دفتر کل ======================= */
/* روز قبل از یک کلید تاریخ (YYYYMMDD جلالی) */
function rptPrevKey(K){ const y = Math.floor(K/10000), m = Math.floor(K/100)%100, d = K%100; if(d>1) return K-1; if(m>1) return y*10000 + (m-1)*100 + (m-1<=6 ? 31 : m-1<=11 ? 30 : 29); return (y-1)*10000 + 1229; }
let RPT_FORCE_B = 0;   /* ساخت سند افتتاحیه: دفتر کامل (همهٔ اختتامیه‌ها) */
function rptLedger(){
  const hasOpen = (FIN.journals||[]).some(j=>j.kind==='opening'), curB = hasOpen ? (RPT_FORCE_B || rptPeriod().b) : 0;
  if(RPT_MEMO && (!hasOpen || RPT_MEMO.b===curB)) return RPT_MEMO;
  const E = [];
  const ln = (acc, name, debit, credit, x) => Object.assign({ code:acc[0], name: name || acc[1], debit:Math.round(debit||0), credit:Math.round(credit||0) }, x||{});
  const salesCat = (FIN.cats||[]).find(c=>c.sys==='sales');
  const salesAcc = salesCat ? [finCatCode(salesCat), salesCat.name] : RPT_ACC.sales;
  /* مانده اول دورهٔ حساب‌های نقد و بانک */
  (FIN.accounts||[]).forEach(acc=>{ if(acc.opening) E.push({ key:0, doc:'مانده اول دوره', desc:acc.name, kind:'opening', lines:[
    ln(RPT_ACC.cash, `${RPT_ACC.cash[1]} — ${acc.name}`, acc.opening, 0, { accId:acc.id, unitId:acc.unitId }), ln(RPT_ACC.equity, null, 0, acc.opening) ] }); });
  /* فروش و بهای تمام‌شده */
  const { cogs, ev } = invCompute();
  /* اسناد نرم‌افزار قبلی (legacy): حسابداری‌شان همان سندهای آن نرم‌افزار است (پایین، «سند دستی»)، سند دوم ساخته نمی‌شود */
  SALES.forEach(s=>{
    if(s.legacy) return;
    const items = saleItemsFor(s.id), m = saleSums(items, saleCfgOf(s)), rev = m.gross - m.disc;
    const pname = personLabel(custById(+s.customerId)) || s.customerName || '';
    if(s.warranty){   /* گارانتی: هزینه به‌جای فروش؛ قطعه از موجودی، خدمات به‌عنوان انتقال داخلی؛ طرف حساب بدهکار نمی‌شود */
      const w = saleWarrantyCost(s), WL = [ ln(RPT_ACC.warranty, null, w.total, 0) ];
      if(w.parts) WL.push(ln(RPT_ACC.stock, null, 0, w.parts));
      if(w.svc) WL.push(ln(RPT_ACC.warrantySvc, null, 0, w.svc));
      E.push({ key:finKey(s.year, s.month, s.day), doc:`گارانتی ${faDigits(saleNo(s))}`, desc:pname, kind:'sale', ref:s, lines:WL }); return;
    }
    const L = [ ln(RPT_ACC.ar, `${RPT_ACC.ar[1]} — ${pname}`, m.payable, 0, { pid:+s.customerId }), ln(salesAcc, null, 0, rev) ];
    if(m.tax) L.push(ln(RPT_ACC.vatOut, null, 0, m.tax));
    /* بهای فروش‌رفته فقط برای ردیف‌های عادی؛ ردیف «هزینه گارانتی» یک سند جدا می‌گیرد: بدهکار «هزینه گارانتی»، بستانکار موجودی (کالای انباری) یا «خدمات داخل گارانتی» (خدمت)؛ پرداخت نیست و فروش حساب نمی‌شود */
    const c = items.reduce((t, si)=>t + (si.warrantyCover ? 0 : (cogs[si.id]||0)), 0);
    if(c){ L.push(ln(RPT_ACC.cogs, null, c, 0)); L.push(ln(RPT_ACC.stock, null, 0, c)); }
    { let wst = 0, wsv = 0; items.forEach(si=>{ if(!si.warrantyCover || s.docType!=='invoice') return; const v = saleCoverRowCost(si, cogs), pr = si.productId ? invProduct(si.productId) : null; if(pr && pr.isStock!==false) wst += v; else wsv += v; });
      if(wst + wsv){ const WL = [ ln(RPT_ACC.warranty, null, wst + wsv, 0) ]; if(wst) WL.push(ln(RPT_ACC.stock, null, 0, wst)); if(wsv) WL.push(ln(RPT_ACC.warrantySvc, null, 0, wsv));
        E.push({ key:finKey(s.year, s.month, s.day), doc:`هزینه گارانتی ${faDigits(saleNo(s))}`, desc:pname, kind:'sale', ref:s, lines:WL }); } }
    E.push({ key:finKey(s.year, s.month, s.day), doc:`${s.docType==='return' ? 'برگشت از فروش' : 'فروش'} ${faDigits(saleNo(s))}`, desc:pname, kind:'sale', ref:s, lines:L });
  });
  /* خرید */
  (INV.purchases||[]).forEach(p=>{ if(p.legacy) return; const sup = p.supplierId;
    E.push({ key:p.key, doc:`خرید ${faDigits(p.docNo)}`, desc:invSupplierName(p), kind:'purchase', ref:p,
      lines: invJournal(p).map(l=>Object.assign({}, l, { debit:Math.round(l.debit), credit:Math.round(l.credit), unitId:p.unitId }, l.code===RPT_ACC.ap[0] ? { pid:sup } : {})) }); });
  /* دریافت و پرداخت (انجام‌شده) */
  (FIN.txns||[]).filter(t=>finDone(t) && !t.legacy).forEach(t=>{
    E.push({ key:t.key, doc:`سند ${faDigits(t.docNo)}`, desc:finSubject(t), kind:t.kind, ref:t,
      lines: finJournal(t).map((l, i)=>Object.assign({}, l, { unitId:t.unitId },
        [RPT_ACC.ar[0], RPT_ACC.ap[0], RPT_ACC.payroll[0], RPT_ACC.advance[0]].includes(l.code) || (t.personId && t.catId && finCatIsDetail(finCat(t.catId)) && ((t.kind==='receipt' && i===1) || (t.kind==='payment' && i===0))) ? { pid:t.personId } : {},   /* معینِ تفصیل‌پذیر (و حساب شرکا): تفصیلی شخص */   /* واریز و برداشت شرکا: تفصیلی شخص */
        l.code===RPT_ACC.cash[0] ? { accId: t.kind==='transfer' ? (i===0 ? t.toAccountId : t.accountId) : t.accountId } : {})) });
  });
  /* اسناد انبار (به بهای میانگین همان invCompute)؛ انتقال سند ندارد */
  ev.filter(e=>['opening','adjust','count','in','out'].includes(e.type) && !(e.ref && e.ref.legacy)).forEach(e=>{
    const v = Math.round(Math.abs(e.qty) * (e.unitCost||0)); if(!v) return;
    const name = (invProduct(e.pid)||{}).name || '', a = e.ref;
    const other = e.type==='opening' ? RPT_ACC.equity : e.type==='in' ? RPT_ACC.otherIncome
      : e.type==='out' && a.reason==='internal' ? RPT_ACC.internalUse : e.type==='out' && a.reason==='sample' ? RPT_ACC.samples : RPT_ACC.shrink;
    const L = e.qty>0 ? [ln(RPT_ACC.stock, null, v, 0), ln(other, null, 0, v)] : [ln(other, null, v, 0), ln(RPT_ACC.stock, null, 0, v)];
    E.push({ key:e.key, doc:`${INV_KINDS[a.kind]||'اصلاح موجودی'}${a.docNo ? ' '+faDigits(a.docNo) : ''}`, desc:name, kind:e.type, ref:a, lines:L });
  });
  /* سندهای حسابداری دستی (0012) */
  /* سطرهای «موجودی نقد و بانک — نام حساب» اسناد دستی و نرم‌افزار قبلی به همان حساب بانک/صندوق وصل می‌شوند (برای گردش حساب‌ها) */
  const accNorm = x => toLatinDigits(String(x||'')).replace(/\s+/g, ' ').trim();
  const accByName = {}; (FIN.accounts||[]).forEach(a=>{ accByName[accNorm(a.name)] = a.id; });
  const accOfLine = l => { if(l.code!==RPT_ACC.cash[0]) return null; const n = accNorm(l.name), i = n.indexOf(' — '); return accByName[i>=0 ? n.slice(i + 3) : n] || accByName[n] || null; };
  (FIN.journals||[]).forEach(j=>E.push({ key:j.key, doc: j.legacy ? `سند ${faDigits(j.legacyRef||j.docNo)}` : `سند دستی ${faDigits(j.docNo)}`, desc:j.description, kind:'manual', ref:j,
    lines: j.lines.map(l=>Object.assign({ code:l.code, name:l.name, debit:l.debit, credit:l.credit }, l.personId ? { pid:l.personId } : {}, l.unitId ? { unitId:l.unitId } : {}, accOfLine(l) ? { accId:accOfLine(l) } : {})) }));
  /* حقوق ماهانهٔ تأییدشده (منابع انسانی): هزینهٔ حقوق، پورسانت و پاداش در برابر حقوق پرداختنی و کسر قسط مساعده */
  const hrM = {};
  (FIN.payroll||[]).forEach(p=>{ (hrM[p.key] = hrM[p.key] || []).push(p); });
  Object.keys(hrM).forEach(k=>{ const R = hrM[k], L = [];
    R.forEach(p=>{ const u = { unitId:p.unitId }, who = ` — ${p.name}`;
      if(p.salary) L.push(ln(RPT_ACC.salary, null, p.salary, 0, u));
      if(p.commission) L.push(ln(RPT_ACC.commission, null, p.commission, 0, u));
      if(p.bonus) L.push(ln(RPT_ACC.bonus, null, p.bonus, 0, u));
      const pid = p.personId || rptPidByName(p.name);   /* کارمندی که به «شخص» وصل نشده: از روی نام پیدا می‌شود */
      if(p.advance) L.push(ln(RPT_ACC.advance, RPT_ACC.advance[1] + who, 0, p.advance, { pid }));
      L.push(ln(RPT_ACC.payroll, RPT_ACC.payroll[1] + who, 0, p.net, { pid })); });
    E.push({ key:+k, doc:`حقوق ${R[0].month} ${faDigits(R[0].year)}`, desc:`${fmtNum(R.length)} نفر`, kind:'payroll', lines:L }); });
  /* اموال (0041): تحصیل، استهلاک ماهانه، کاهش ارزش، تجدید ارزیابی و واگذاری */
  if(typeof assetLedgerEntries==='function') assetLedgerEntries(E, ln);
  E.forEach(e=>{ e.lines = e.lines.map(jrNorm).filter(l=>l.debit || l.credit); jrTitle(e, salesAcc[0]); });
  /* سند منتقل‌شده از نرم‌افزار قبلی: تاریخ سند حسابداری همیشه تاریخِ «سند اصلی» (فاکتور، دریافت، پرداخت) است؛ ویرایش تاریخ سند اصلی فوری در دفتر می‌نشیند */
  E.forEach(e=>{ if(e.kind!=='manual' || !e.ref || !e.ref.legacy) return;
    const L = rptLegacySrc(e); let k = 0;
    if(L){ const d = L.kind==='sale' ? SALES.find(x=>+x.id===L.id) : L.kind==='purchase' ? (INV.purchases||[]).find(x=>x.id===L.id) : (FIN.txns||[]).find(x=>x.id===L.id); k = d ? (L.kind==='sale' ? finKey(d.year, d.month, d.day) : d.key) : 0; }
    else if(['receipt','payment','transfer'].includes(e.type)){ const t = rptLegacyIdx().txn.get(String(e.ref.legacyRef || e.ref.docNo)); if(t && t.key) k = t.key; }
    if(k && k!==e.key) e.key = k; });
  /* سال مالی: برای هر «سند افتتاحیه» (سند دستی با نوع opening) یک «سند اختتامیه»ی خودکار در روز قبلش ساخته می‌شود که همهٔ حساب‌ها را تا آن روز صفر می‌کند؛ سند افتتاحیه مانده‌های دائمی را از نو می‌آورد.
     نتیجه: سود و زیان هر سال از صفر شروع می‌شود، سود سال قبل در سرمایه/سود انباشته می‌نشیند و مانده هر شخص و حساب از سند افتتاحیهٔ قابل ویرایش می‌آید. اختتامیه فقط در گزارش‌هایی که تا بعد از آن سال ادامه دارند دیده می‌شود. */
  if(hasOpen){
    E.forEach(e=>{ if(e.kind==='manual' && e.ref && e.ref.kind==='opening'){ e.opening = true; e.type = 'opening'; e.title = 'سند افتتاحیه'; } });
    (FIN.journals||[]).filter(j=>j.kind==='opening').sort((a, b)=>a.key-b.key).forEach(j=>{
      const K = j.key; if(curB < K) return;
      const sums = new Map();
      E.forEach(e=>{ if(e.key>=K) return; e.lines.forEach(l=>{ const g = [l.code, l.name, l.pid||0, l.accId||0, l.unitId||0].join('\u0001'); const r = sums.get(g); if(r) r.s += l.debit - l.credit; else sums.set(g, { l, s:l.debit - l.credit }); }); });
      const lines = []; sums.forEach(({ l, s })=>{ s = Math.round(s); if(!s) return; lines.push(Object.assign({ code:l.code, name:l.name, debit:s<0 ? -s : 0, credit:s>0 ? s : 0 }, l.pid ? { pid:l.pid } : {}, l.accId ? { accId:l.accId } : {}, l.unitId ? { unitId:l.unitId } : {})); });
      if(lines.length) E.push({ key:rptPrevKey(K), doc:`اختتامیه ${faDigits(Math.floor(K/10000)-1)}`, desc:'بستن همهٔ حساب‌ها در پایان سال مالی (خودکار؛ سند افتتاحیه سال بعد مانده‌ها را برمی‌گرداند)', kind:'closing', closing:true, type:'closing', title:'سند اختتامیه', num:'', lines });
    });
  }
  E.sort((x, y)=>x.key-y.key);
  E.forEach((e, i)=>{ e.no = i+1; e.lines.forEach(l=>{ l.entry = e; }); });
  RPT_MEMO = { entries:E, lines:E.flatMap(e=>e.lines), b:curB };
  return RPT_MEMO;
}
let RPT_MEMO = null;
/* عنوان استاندارد هر سند (نوع سند) + شماره؛ شرح جدا. سندهای نرم‌افزار قبلی از روی شرح و سطرها دسته‌بندی می‌شوند
   و شرح‌های تکراری/بی‌معنی (مثل «سند حسابداری» یا متن گارانتی پای فاکتور) با نام طرف حساب عوض می‌شوند */
const JR_TITLES = { sale:'سند فروش', saleReturn:'سند برگشت از فروش', purchase:'سند خرید', purReturn:'سند برگشت از خرید', receipt:'سند دریافت', payment:'سند پرداخت',
  transfer:'سند انتقال وجه', payroll:'سند حقوق', opening:'سند افتتاحیه', stock:'سند انبار', manual:'سند حسابداری' };
function jrTitle(e, salesCode){
  const r = e.ref || {}, L = e.lines, has = (code, side) => L.some(l=>l.code===code && l[side]);
  const party = () => [...new Set(L.filter(l=>l.pid && l.name.includes(' — ')).map(l=>l.name.split(' — ').slice(1).join(' — ')))].join('، ');
  let t = 'manual', num = '';
  if(e.kind==='sale'){ t = r.docType==='return' ? 'saleReturn' : 'sale'; num = saleNo(r); }
  else if(e.kind==='purchase'){ t = r.docType==='return' ? 'purReturn' : 'purchase'; num = r.docNo; }
  else if(['receipt','payment','transfer'].includes(e.kind)){ t = e.kind; num = r.docNo; }
  else if(e.kind==='payroll'){ t = 'payroll'; num = e.doc.replace(/^حقوق /, ''); }
  else if(e.kind==='opening' && !e.ref){ t = 'opening'; }
  else if(['opening','adjust','count','in','out'].includes(e.kind)){ t = 'stock'; num = (e.doc.match(/[\d۰-۹]+$/)||[''])[0]; }
  else if(e.kind==='manual'){
    num = r.legacy ? (r.legacyRef || r.docNo) : r.docNo;
    if(r.legacy){ const d = toLatinDigits(e.desc||'');
      t = /افتتاحیه/.test(d) ? 'opening' : /برگشت از فروش|مرجوعی فروش/.test(d) ? 'saleReturn' : /برگشت از خرید|مرجوعی خرید/.test(d) ? 'purReturn'
        : /^سند دریافت|دریافت وجه/.test(d) ? 'receipt' : /^سند پرداخت|پرداخت وجه|هزینه وجه/.test(d) ? 'payment' : /انتقال وجه/.test(d) ? 'transfer'
        : /فاکتور خرید/.test(d) ? 'purchase' : /گارانتی|تحویل کالا|فاکتور فروش/.test(d) || has(salesCode, 'credit') || has(RPT_ACC.sales[0], 'credit') ? 'sale'
        : has(RPT_ACC.ap[0], 'credit') && has(RPT_ACC.stock[0], 'debit') ? 'purchase' : 'manual';
      if(!d.trim() || d.length > 70 || /^(سند ?حساب|سند حسابدا|سند دریافت|سند پرداخت|هزینه وجه|پرداخت وجه|دریافت وجه|انتقال وجه|فاکتور خرید|فاکتور فروش|سند ?افتتاحیه|افتتاحیه)|undefined|NaN|گارانتی|تحویل کالا/.test(d) || /^\d+$/.test(d.trim()))
        e.desc = party() || (/^سند (دریافت|پرداخت) فاکتور شماره( های)? \d+/.test(d) ? d.replace(/#/g, '') : '');
    }
  }
  e.title = JR_TITLES[t]; e.type = t; e.num = num ? faDigits(String(num)) : '';
  e.doc = e.title + (e.num ? ' ' + e.num : '');
}
/* حساب‌ها: کد + نام (زیرحساب‌ها مثل «نقد و بانک — بانک ملت» جدا) */
/* ردیفی که «مانده اول دوره» حساب می‌شود: قبل از شروع بازه، یا سند افتتاحیهٔ دقیقاً همان روز شروع */
const rptIsOpen = (l, a) => l.entry.key<a || (l.entry.opening && l.entry.key<=a);
function rptAccounts(a, b){
  const by = {};
  rptLedger().lines.forEach(l=>{ const k = l.entry.key; if(k>b) return;
    const id = l.code+'|'+l.name, r = by[id] || (by[id] = { id, code:l.code, name:l.name, open:0, debit:0, credit:0 });
    if(rptIsOpen(l, a)) r.open += l.debit - l.credit; else { r.debit += l.debit; r.credit += l.credit; } });
  return Object.values(by).map(r=>Object.assign(r, { close: r.open + r.debit - r.credit })).sort((x, y)=>x.code.localeCompare(y.code) || x.name.localeCompare(y.name, 'fa'));
}
const rptClassOf = code => (RPT_CLASS.find(c=>c[0]===String(code)[0])||['','سایر'])[1];
const rptIsTemp = code => /^[4-9]/.test(String(code));   /* حساب‌های موقت (درآمد و هزینه) */

/* ======================= گزارش‌های مالی ======================= */
/* inAcct: در «حسابداری › سند حسابداری» با دکمهٔ «سند دستی»؛ ردیف سند دستی فرمش را باز می‌کند */
function rptJournalHtml(inAcct){
  if(inAcct) return acctDocsHtml();
  const P = rptPeriod(), list = rptLedger().lines.filter(l=>l.entry.key>=P.a && l.entry.key<=P.b);
  const cols = [
    { id:'no', label:'ردیف سند', sort:l=>l.entry.no, cell:l=>`<span class="num">${faDigits(l.entry.no)}</span>`, text:l=>l.entry.no },
    { id:'date', label:'تاریخ', sort:l=>l.entry.key, cell:l=>`<span class="num">${rptDate(l.entry.key)}</span>`, text:l=>rptDate(l.entry.key) },
    { id:'num', label:'شماره سند', keepDigits:true, sort:l=>parseFa(l.entry.num)||0, text:l=>l.entry.num, cell:l=>l.entry.num ? `<span class="num">${l.entry.num}</span>` : '—' },
    { id:'doc', label:'نوع سند', sort:l=>l.entry.title, filter:'select', options:[['all','همه'], ...Object.values(JR_TITLES).map(t=>[t, t])], match:(l, v)=>l.entry.title===v, text:l=>l.entry.title, cell:l=>l.entry.title },
    { id:'desc', label:'شرح', align:'right', keepDigits:true, filter:true, text:l=>l.entry.desc, cell:l=>l.entry.desc||'—' },
    { id:'code', label:'کد حساب', sort:l=>l.code, text:l=>l.code, cell:l=>`<span class="num">${faDigits(l.code)}</span>` },
    { id:'acc', label:'حساب', align:'right', keepDigits:true, filter:true, sort:l=>l.name, text:l=>l.name, cell:l=>l.name },
    rptMoneyCol('debit', 'بدهکار', l=>l.debit), rptMoneyCol('credit', 'بستانکار', l=>l.credit),
  ];
  const man = inAcct && perm('journal.create');
  return rptShell(inAcct ? 'سند حسابداری' : 'دفتر روزنامه', `<span data-nokpi hidden></span>${dentikTable('rptJournal', { cols, list, totals:true, emptyText:'در این بازه سندی نیست', rowClick: l=>rptEntryOpen(l.entry) })}
    ${rptNote('همهٔ اسناد این بازه، دوطرفه: فروش، بهای تمام‌شده، خرید، دریافت و پرداخت انجام‌شده، موجودی و اصلاح انبار، و سندهای دستی. جمع بدهکار و بستانکار همیشه برابر است.' + (man ? ' سندهای خودکار از روی فاکتورها و تراکنش‌ها ساخته می‌شوند؛ برای اصلاح یا ثبت‌های دیگر (استهلاک، اصلاحی، افتتاحیه) «سند دستی» بزنید.' : ''))}`,
    man ? `<button class="btn" onclick="openFinJournal('new')">+ سند</button>` : '');
}
/* حسابداری › سند حسابداری: فهرست خود اسناد (هر ردیف یک سند)؛ کلیک = اقلام همان سند؛ کلیک روی هر قلم = سند مرتبط (فاکتور، دریافت، …) */
function acctDocsHtml(){
  const d = state.rptDrill;
  if(d && d.rep==='jdoc'){ const e = rptLedger().entries.find(x=>x.no===+d.id); if(e) return acctDocItemsHtml(e); state.rptDrill = null; }
  const P = rptPeriod(), list = rptLedger().entries.filter(e=>e.key>=P.a && e.key<=P.b && e.lines.length);
  const sum = e => e.lines.reduce((t, l)=>t + l.debit, 0);
  const cols = [
    { id:'no', label:'ردیف', sort:e=>e.no, text:e=>e.no, cell:e=>`<span class="num">${faDigits(e.no)}</span>` },
    { id:'date', label:'تاریخ', range:'date', sort:e=>e.key, text:e=>rptDate(e.key), cell:e=>`<span class="num">${rptDate(e.key)}</span>` },
    { id:'doc', label:'نوع سند', sort:e=>e.title, filter:'select', options:[['all','همه'], ...Object.values(JR_TITLES).map(t=>[t, t])], match:(e, v)=>e.title===v, text:e=>e.title, cell:e=>e.title },
    { id:'num', label:'شماره سند', keepDigits:true, sort:e=>parseFa(e.num)||0, text:e=>e.num, cell:e=>e.num ? `<span class="num">${e.num}</span>` : '—' },
    { id:'desc', label:'شرح', align:'right', keepDigits:true, filter:true, sort:e=>e.desc||'', text:e=>e.desc||'', cell:e=>e.desc||'—' },
    { id:'n', label:'اقلام', sort:e=>e.lines.length, text:e=>e.lines.length, cell:e=>fmtNum(e.lines.length) },
    rptMoneyCol('amount', 'مبلغ سند', sum),
  ];
  return rptShell('سند حسابداری', `<span data-nokpi hidden></span>${dentikTable('acctDocs', { cols, list, totals:true, paging:true, emptyText:'در این بازه سندی نیست', rowClick:e=>`acctDocOpen(${e.no})` })}
    ${fjDetailNote()}
    ${rptNote('هر ردیف یک سند حسابداری است (خودکارِ فاکتور، دریافت و پرداخت، انبار، حقوق یا دستی). روی سند بزنید تا روکش سند باز شود (سند دستی همان‌جا ویرایش می‌شود)؛ روی هر قلم بزنید تا سند مرتبطش (فاکتور، دریافت، …) باز شود.')}`,
    perm('journal.create') ? `<button class="btn" onclick="openFinJournal('new')">+ سند</button>` : '');
}
/* کلیک روی سند حسابداری: روکش سند روی صفحه. سند دستی (و دستیِ انتقالی) همان فرم سند دستی است و تاریخ، شرح و ردیف‌هایش ویرایش و ثبت می‌شود؛
   سند خودکار (فاکتور، دریافت/پرداخت، انبار، حقوق) فقط‌خواندنی است و از منوی عملیات سند اصلی‌اش برای ویرایش باز می‌شود */
function acctDocOpen(no){
  const e = rptLedger().entries.find(x=>x.no===+no); if(!e) return;
  if(e.kind==='manual' && e.ref && e.ref.id && !rptLegacySrc(e)){ finEnsure(); openFinJournal(e.ref.id); return; }
  state.acctDocView = +no; render();
}
function closeAcctDocView(){ state.acctDocView = null; render(); }
function acctDocViewHtml(){
  if(!state.acctDocView) return '';
  const e = rptLedger().entries.find(x=>x.no===state.acctDocView); if(!e){ state.acctDocView = null; return ''; }
  const open = rptEntryOpen(e), qa = t => String(t).replace(/"/g, '&quot;');
  const d = e.lines.reduce((t, l)=>t + l.debit, 0), c = e.lines.reduce((t, l)=>t + l.credit, 0);
  const canJr = e.kind==='manual' && e.ref && e.ref.id;
  return stdFormHtml({ entity:`${e.title}${e.num ? ' ' + e.num : ''}`, isEdit:true, name:rptDate(e.key), width:760, readOnly:true, noRecActs:false, onClose:'closeAcctDocView', links:docLinksHtml('acct', e),
    actions:[ open ? { ico:ICO.doc, label:'باز کردن سند اصلی (برای ویرایش)', js:open, ord:20 } : null, canJr ? { ico:ICO.edit, label:'سند حسابداری دستی', js:`openFinJournal(${e.ref.id})`, ord:22 } : null ],
    body:`${e.desc ? `<div class="field"><label>شرح</label><div class="tf-static">${e.desc}</div></div>` : ''}
      <div class="field" data-print="ردیف‌های سند"><table class="fin-jr"><thead><tr><th>کد</th><th>حساب</th><th>تفصیلی</th><th>بدهکار</th><th>بستانکار</th></tr></thead><tbody>
      ${e.lines.map(l=>{ const o = rptLineOpen(e, l) || open; return `<tr class="${o ? 'fin-ledger-row' : ''}" ${o ? `onclick="${qa(o)}"` : ''}><td class="num">${faDigits(l.code)}</td><td>${l.name}</td><td>${l.pid ? rptPersonName(l.pid) : '—'}</td><td class="num">${l.debit ? fmtMoney(l.debit) : ''}</td><td class="num">${l.credit ? fmtMoney(l.credit) : ''}</td></tr>`; }).join('')}
      <tr><td></td><td><b>جمع</b></td><td></td><td class="num"><b>${fmtMoney(d)}</b></td><td class="num"><b>${fmtMoney(c)}</b></td></tr></tbody></table></div>
${open ? `<div class="tf-note tf-keep">سند خودکار صادر شده و قابل ویرایش نمی‌باشد. ردیف‌هایش از روی «${e.title.replace(/^سند /, '')}» حساب می‌شوند؛ برای تغییر، <a class="cust-link" onclick="${qa(open)}">سند اصلی</a> را باز و ویرایش کنید. روی هر ردیف بزنید تا سند مرتبطش باز شود.</div>` : ''}` });
}
function acctDocItemsHtml(e){
  const open = rptEntryOpen(e);
  const cols = [
    { id:'code', label:'کد حساب', sort:l=>l.code, text:l=>l.code, cell:l=>`<span class="num">${faDigits(l.code)}</span>` },
    { id:'acc', label:'حساب', align:'right', keepDigits:true, sort:l=>l.name, text:l=>l.name, cell:l=>l.name },
    { id:'person', label:'تفصیلی (شخص)', align:'right', keepDigits:true, sort:l=>l.pid ? rptPersonName(l.pid) : '', text:l=>l.pid ? rptPersonName(l.pid) : '', cell:l=>l.pid ? partyLinkHtml(l.pid) : '—' },
    rptMoneyCol('debit', 'بدهکار', l=>l.debit), rptMoneyCol('credit', 'بستانکار', l=>l.credit),
  ];
  return rptShell(`${e.title}${e.num ? ' ' + e.num : ''} — ${rptDate(e.key)}`, `<span data-nokpi hidden></span>
    ${dentikTable('acctDocItems', { cols, list:e.lines, totals:true, emptyText:'قلمی ندارد', rowClick:l=>rptLineOpen(e, l) || open })}${rptNote(`${e.desc ? e.desc + ' — ' : ''}${open ? 'سند خودکار صادر شده و قابل ویرایش نمی‌باشد. روی هر قلم بزنید تا سند مرتبطِ همان قلم (فاکتور، دریافت/پرداخت یا سند انبار) باز شود.' : 'این سند، سند مرتبط دیگری ندارد.'}`)}`,
    rptBack('بازگشت به اسناد') + (open ? `<button class="btn secondary" onclick="${open.replace(/"/g, '&quot;')}">سند مرتبط</button>` : ''));
}
function rptTrialHtml(){
  const P = rptPeriod(), list = rptAccounts(P.a, P.b).filter(r=>r.open || r.debit || r.credit);
  const cols = [
    { id:'code', label:'کد', sort:r=>r.code, text:r=>r.code, cell:r=>`<span class="num">${faDigits(r.code)}</span>` },
    { id:'name', label:'حساب', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'class', label:'گروه', sort:r=>r.code, text:r=>rptClassOf(r.code), cell:r=>rptClassOf(r.code) },
    rptMoneyCol('debit', 'گردش بدهکار', r=>r.debit), rptMoneyCol('credit', 'گردش بستانکار', r=>r.credit),
    rptMoneyCol('cd', 'مانده بدهکار', r=>Math.max(0, r.close)), rptMoneyCol('cc', 'مانده بستانکار', r=>Math.max(0, -r.close)),
  ];
  return rptShell('تراز آزمایشی', `${rptNote('گردش‌ها مربوط به همین بازه است؛ مانده‌ها از ابتدا تا پایان بازه.')}
    ${dentikTable('rptTrial', { cols, list, totals:true, emptyText:'حسابی گردش ندارد', rowClick:r=>`rptDrill('acc','${r.id.replace(/'/g,"\\'")}')` })}`);
}
function rptAccountsReviewHtml(){
  const P = rptPeriod(), d = state.rptDrill;
  if(d && d.rep==='acc'){
    const acc0 = rptAccounts(P.a, P.b).find(r=>r.id===d.id) || { name:'', open:0 };
    /* اگر در «مرور حساب» تفصیلی (شخص) انتخاب شده، ریز گردش هم فقط ردیف‌های همان شخص است (قبلاً کل حساب را نشان می‌داد و جمع با لیست نمی‌خواند) */
    const pids = typeof rvSel==='function' ? (rvSel().taf || []) : [];
    const mine = l=>(l.code+'|'+l.name)===d.id && (!pids.length || pids.includes(String(l.pid || 0)));
    const inAcc = rptLedger().lines.filter(l=>mine(l) && l.entry.key<=P.b);
    const acc = pids.length ? { name:acc0.name, open:inAcc.filter(l=>rptIsOpen(l, P.a)).reduce((t, l)=>t + l.debit - l.credit, 0), close:inAcc.reduce((t, l)=>t + l.debit - l.credit, 0) } : acc0;
    let run = acc.open;
    const list = inAcc.filter(l=>l.entry.key>=P.a).map(l=>({ l, bal:(run += l.debit - l.credit) }));
    const cols = [
      { id:'date', label:'تاریخ', sort:r=>r.l.entry.key, text:r=>rptDate(r.l.entry.key), cell:r=>`<span class="num">${rptDate(r.l.entry.key)}</span>` },
      { id:'doc', label:'سند', keepDigits:true, text:r=>r.l.entry.doc, cell:r=>r.l.entry.doc },
      { id:'desc', label:'شرح', align:'right', keepDigits:true, filter:true, text:r=>r.l.entry.desc, cell:r=>r.l.entry.desc||'—' },
      rptMoneyCol('debit', 'بدهکار', r=>r.l.debit), rptMoneyCol('credit', 'بستانکار', r=>r.l.credit),
      { id:'bal', label:'مانده', text:r=>r.bal, cell:r=>rptMoney(r.bal) },
    ];
    return rptShell(`گردش حساب — ${acc.name}`, `${rptNote(`${pids.length ? 'فقط ' + pids.map(x=>rptPersonName(+x)).join('، ') + ' — ' : ''}مانده ابتدای بازه: ${rptMoney(acc.open)} — مانده پایان بازه: ${rptMoney(acc.close||0)}`)}
      ${dentikTable('rptAccDetail', { cols, list, totals:true, paging:true, emptyText:'در این بازه گردشی نیست', rowClick:r=>rptEntryOpen(r.l.entry, r.l.pid) })}`, rptBack('همهٔ حساب‌ها'));
  }
  const list = rptAccounts(P.a, P.b).filter(r=>r.open || r.debit || r.credit);
  const cols = [
    { id:'code', label:'کد', sort:r=>r.code, text:r=>r.code, cell:r=>`<span class="num">${faDigits(r.code)}</span>` },
    { id:'name', label:'حساب', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    rptMoneyCol('open', 'مانده ابتدای بازه', r=>r.open), rptMoneyCol('debit', 'بدهکار', r=>r.debit), rptMoneyCol('credit', 'بستانکار', r=>r.credit), rptMoneyCol('close', 'مانده پایان بازه', r=>r.close),
  ];
  return rptShell('دفتر کل', `${rptNote('روی هر حساب بزنید تا ریز گردش آن با ماندهٔ جاری باز شود. مانده مثبت = بدهکار، منفی = بستانکار.')}
    ${dentikTable('rptAccReview', { cols, list, totals:true, emptyText:'حسابی گردش ندارد', rowClick:r=>`rptDrill('acc','${r.id.replace(/'/g,"\\'")}')` })}`);
}
function rptBalanceSheetHtml(){
  const P = rptPeriod(), acc = rptAccounts(0, P.b);
  /* دریافتنی و پرداختنی اشخاص یک سطر جمع می‌شوند (ریزشان در «بدهکاران و بستانکاران») */
  const ctrl = { [RPT_ACC.ar[0]]:RPT_ACC.ar[1], [RPT_ACC.ap[0]]:RPT_ACC.ap[1] };
  const bal = (cls, sign) => { const out = [];
    acc.filter(r=>String(r.code)[0]===cls && r.close).forEach(r=>{ const v = sign*r.close;
      if(ctrl[r.code]){ const g = out.find(x=>x.code===r.code); if(g) g.v += v; else out.push({ name:ctrl[r.code], code:r.code, v }); }
      else out.push({ name:r.name, code:r.code, v }); });
    return out.filter(r=>Math.round(r.v)!==0); };
  const assets = bal('1', 1), liab = bal('2', -1), equity = bal('3', -1);
  const profit = -rptSum(acc.filter(r=>rptIsTemp(r.code)), r=>r.close);
  const tA = rptSum(assets, r=>r.v), tL = rptSum(liab, r=>r.v), tE = rptSum(equity, r=>r.v) + profit;
  const block = (title, rows, extra) => `<tr class="fin-bt-group"><td colspan="2">${title}</td></tr>${rows.map(r=>`<tr><td class="fin-bt-name">${r.name} <span class="fin-dim num">${faDigits(r.code)}</span></td><td>${rptMoney(r.v)}</td></tr>`).join('')}${extra||''}`;
  const tot = (label, v) => `<tr class="fin-bt-tot"><td class="fin-bt-name">${label}</td><td>${rptMoney(v)}</td></tr>`;
  const ok = Math.abs(tA - tL - tE) < 1;
  return rptShell('ترازنامه', `${rptNote(`وضعیت حساب‌ها در پایان بازه (${rptDate(P.b)}). سود (زیان) انباشته = جمع درآمدها منهای هزینه‌ها از ابتدا تا این تاریخ. ${ok ? 'دارایی‌ها با بدهی‌ها + حقوق صاحبان سرمایه برابر است.' : '<b>عدم توازن: '+rptMoney(tA - tL - tE)+'</b>'}`)}
    <div class="fin-set-grid">
      <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt rpt-bs"><tbody>${block('دارایی‌ها', assets)}${tot('جمع دارایی‌ها', tA)}</tbody></table></div>
      <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt rpt-bs"><tbody>${block('بدهی‌ها', liab)}${tot('جمع بدهی‌ها', tL)}
        ${block('حقوق صاحبان سرمایه', equity, `<tr><td class="fin-bt-name">سود (زیان) انباشته</td><td>${rptMoney(profit)}</td></tr>`)}${tot('جمع حقوق صاحبان سرمایه', tE)}${tot('جمع بدهی‌ها و حقوق صاحبان سرمایه', tL + tE)}</tbody></table></div>
    </div>`);
}
/* گردش سرمایه (صورت تغییرات حقوق صاحبان سرمایه): برای هر حساب سرمایه (کد ۳) و سود انباشته —
   مانده ابتدای بازه + آورده − برداشت + سود (زیان) دوره = مانده پایان بازه (همان «جمع حقوق صاحبان سرمایه» ترازنامه در پایان بازه) */
/* اشخاص: ماندهٔ هر شخص = دریافتنی منهای پرداختنی (مثبت = بدهکار به ما) */
function rptPersons(a, b){
  const by = {};
  rptLedger().lines.forEach(l=>{ if(!l.pid) return; const k = l.entry.key; if(k>b) return;
    const r = by[l.pid] || (by[l.pid] = { id:l.pid, name:personLabel(custById(l.pid)) || '—', open:0, debit:0, credit:0 });
    if(rptIsOpen(l, a)) r.open += l.debit - l.credit; else { const m = r._m || (r._m = new Map()), x = m.get(l.entry) || { d:0, c:0 }; x.d += l.debit; x.c += l.credit; m.set(l.entry, x); } });
  /* هر سند برای هر شخص «خالص» می‌شود: یک سند فقط بدهکار یا فقط بستانکار است (مانده همان است) */
  return Object.values(by).map(r=>{ (r._m ? [...r._m.values()] : []).forEach(x=>{ const n = x.d - x.c; if(n>0) r.debit += n; else r.credit -= n; }); delete r._m; return Object.assign(r, { close: r.open + r.debit - r.credit }); });
}
let RPT_NAME_IDX = null, RPT_NAME_N = -1;
function rptPidByName(name){
  if(!name) return 0;
  if(!RPT_NAME_IDX || RPT_NAME_N!==CUSTOMERS.length){ RPT_NAME_IDX = new Map(); RPT_NAME_N = CUSTOMERS.length; CUSTOMERS.forEach(c=>{ if(c.mergedInto) return; const k = String(c.name||'').replace(/\s+/g,' ').trim(); if(k && !RPT_NAME_IDX.has(k)) RPT_NAME_IDX.set(k, c.id); }); }
  return RPT_NAME_IDX.get(String(name).replace(/\s+/g,' ').trim()) || 0;
}
function rptPType(id){ const c = custById(+id); return c ? personTypeOf(c) : ''; }
function rptDebtorsHtml(){
  const P = rptPeriod(), d = state.rptDrill;
  if(d && d.rep==='person') return rptPersonLedgerHtml(+d.id, 'همهٔ طرف حساب‌ها');
  /* ۲ ستونی: مانده؛ ۴ ستونی: گردش + مانده؛ ۶ ستونی: اول دوره + گردش + مانده (هر کدام بدهکار و بستانکار) */
  const modes = [['2','۲ ستونی'],['4','۴ ستونی'],['6','۶ ستونی']], m = rptMode('rptArapMode', modes);
  const list = rptPersons(P.a, P.b);   /* همهٔ اشخاصی که هر سابقهٔ حسابداری دارند (حتی تسویه‌شده یا بدون گردش در این بازه)؛ با فیلتر «وضعیت» قابل‌تفکیک‌اند */
  const dc = (id, label, f) => [rptMoneyCol(id+'d', `${label} بدهکار`, r=>Math.max(0, f(r))), rptMoneyCol(id+'c', `${label} بستانکار`, r=>Math.max(0, -f(r)))];
  const cols = [
    { id:'name', label:'طرف حساب', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'ptype', label:'نوع شخص', width:90, filter:'select', options:[['all','همه'],['customer','مشتری'],['supplier','تأمین‌کننده'],['employee','کارمند'],['lead','لید']], match:(r, v)=>rptPType(r.id)===v, sort:r=>rptPType(r.id), text:r=>({customer:'مشتری',supplier:'تأمین‌کننده',employee:'کارمند',lead:'لید'})[rptPType(r.id)]||'', cell:r=>({customer:'مشتری',supplier:'تأمین‌کننده',employee:'کارمند',lead:'لید'})[rptPType(r.id)]||'—' },
    { id:'side', label:'وضعیت', filter:'select', options:[['all','همه'],['d','بدهکار'],['c','بستانکار'],['z','تسویه']], match:(r, v)=>v==='d' ? Math.round(r.close)>0 : v==='c' ? Math.round(r.close)<0 : !Math.round(r.close), sort:r=>r.close>0?0:1, text:r=>Math.round(r.close)>0?'بدهکار':Math.round(r.close)<0?'بستانکار':'تسویه', cell:r=>Math.round(r.close)>0 ? 'بدهکار' : Math.round(r.close)<0 ? 'بستانکار' : '<span class="fin-dim">تسویه</span>' },
    ...(m==='6' ? dc('o', 'اول دوره', r=>r.open) : []),
    ...(m!=='2' ? [rptMoneyCol('td', 'گردش بدهکار', r=>r.debit), rptMoneyCol('tc', 'گردش بستانکار', r=>r.credit)] : []),
    ...dc('b', 'مانده', r=>r.close),
  ];
  return rptShell('طرف حساب‌ها', `${rptNote(`اول دوره = تا ${rptDate(P.a)}؛ گردش = در همین بازه؛ مانده = پایان بازه (${rptDate(rptEndKey(P))}). بدهکار = باید به ما بپردازد؛ بستانکار = ما باید بپردازیم. روی هر ردیف بزنید تا دفتر حساب همان شخص باز شود.`)}
    ${dentikTable('rptDebtors', { cols, list, totals:true, paging:true, emptyText:'شخصی گردش یا مانده ندارد', rowClick:r=>`rptDrill('person',${r.id})` })}`, rptModeHtml('rptArapMode', modes) + dtFilterSelectsHtml('rptDebtors', cols));
}
/* دفتر یک طرف حساب در گزارش‌ها (همان بازه): ماندهٔ اول، ردیف‌ها با ماندهٔ جاری؛ کلیک = سند منبع */
/* گردش یک شخص: هر ردیف یک سند تجاری (فاکتور فروش و خرید، برگشت، دریافت، پرداخت، حقوق، سند حسابداری)، نه سطرهای حسابداری؛
   سند افتتاحیه همیشه «مانده اول دوره» است (ردیف اول)، نه یک گردش داخل بازه. کلیک = همان سند در همین‌جا */
const PL_TYPE = { sale:'فاکتور فروش', saleReturn:'برگشت از فروش', purchase:'فاکتور خرید', purReturn:'برگشت از خرید', receipt:'دریافت', payment:'پرداخت', transfer:'انتقال', payroll:'حقوق', opening:'افتتاحیه', stock:'سند انبار', manual:'سند حسابداری' };
function personDocRows(pid, a, b){
  const by = new Map(), priorN = new Set(), openJ = new Set(), priorV = new Map(); let open = 0, openDoc = 0;
  rptLedger().lines.forEach(l=>{ if(+l.pid!==+pid || l.entry.key>(b||99999999)) return;
    const e = l.entry, v = l.debit - l.credit;
    if(e.type==='opening' || (a && e.key<a)){ open += v; priorN.add(e); priorV.set(e, (priorV.get(e)||0) + v); if(e.type==='opening'){ openDoc += v; if(e.kind==='manual' && e.ref && e.ref.id) openJ.add(e.ref.id); } return; }
    let r = by.get(e); if(!r){ r = { e, debit:0, credit:0 }; by.set(e, r); } r.debit += l.debit; r.credit += l.credit; });
  let run = open;
  /* یک سند برای یک شخص فقط یک سمت دارد: بدهکار و بستانکارِ همان سند (مثلاً سند چندردیفی دریافت) خالص می‌شود و جمع ناخالص در r.gross می‌ماند */
  by.forEach(r=>{ if(r.debit>0 && r.credit>0){ r.gross = [r.debit, r.credit]; const n = r.debit - r.credit; r.debit = Math.max(0, n); r.credit = Math.max(0, -n); } });
  const rows = [...by.values()].sort((x, y)=>x.e.key-y.e.key || 0).map(r=>Object.assign(r, { bal:(run += r.debit - r.credit) }));
  return { open, openDoc, rows, close:run, openJ:[...openJ], priorN:priorN.size, prior:[...priorV.entries()].map(([e, v])=>({ e, v })).sort((x, y)=>x.e.key-y.e.key) };
}
/* ردیف «مانده اول دوره» در گردش حساب شخص: اگر سند افتتاحیه دارد همان سند (قابل اصلاح) باز می‌شود؛ وگرنه معلوم می‌شود مانده از کجا آمده یا سند افتتاحیه تازه ثبت می‌شود */
function rptPriorDocsPopup(pid, prior, a){
  const bg = document.createElement('div'); bg.className = 'dk-confirm-bg'; bg.setAttribute('role', 'dialog');
  const box = document.createElement('div'); box.className = 'dk-confirm'; box.style.cssText = 'max-width:640px;width:92vw;max-height:80vh;overflow:auto';
  const rows = prior.map((x, i)=>`<tr class="fin-ledger-row" data-i="${i}" style="cursor:pointer"><td class="num">${rptDate(x.e.key)}</td><td>${x.e.doc||''}</td><td>${faDigits(x.e.num||'')}</td><td class="num">${rptMoney(Math.abs(x.v))} <span class="fin-dim">${x.v>0 ? 'بد' : x.v<0 ? 'بس' : ''}</span></td></tr>`).join('');
  box.innerHTML = `<div class="dk-confirm-t" style="margin-bottom:8px">اسنادی که مانده اول دوره (قبل از ${rptDate(a)}) از آن‌ها می‌آید — روی هر سند بزنید تا باز و ویرایش شود:</div><table class="ln-tbl"><thead><tr><th>تاریخ</th><th>سند</th><th>شماره</th><th>مبلغ برای این شخص</th></tr></thead><tbody>${rows}</tbody></table><div class="dk-confirm-b"><button type="button" class="btn secondary">بستن</button></div>`;
  bg.appendChild(box); document.body.appendChild(bg);
  const close = ()=>bg.remove();
  bg.onclick = e=>{ if(e.target===bg) close(); }; box.querySelector('button').onclick = close;
  box.querySelectorAll('tr[data-i]').forEach(tr=>{ tr.onclick = ()=>{ const x = prior[+tr.dataset.i], code = rptEntryOpen(x.e, pid); close(); if(code){ finEnsure(); invEnsure(); (new Function(code))(); } }; });
}
function rptOpenRowClick(pid){
  const P = rptPeriod(), D = personDocRows(pid, P.a, rptEndKey(P));
  if(D.openJ.length){ finEnsure(); openFinJournal(D.openJ[0]); return; }
  /* مانده از سندهای قبل از بازه می‌آید: همان سندها (هرکدام قابل ویرایش) باز می‌شوند؛ یکی باشد مستقیم، چندتا باشد فهرست */
  if(D.prior.length===1){ const x = rptEntryOpen(D.prior[0].e, pid); if(x){ finEnsure(); invEnsure(); (new Function(x))(); return; } }
  if(D.prior.length>1){ rptPriorDocsPopup(pid, D.prior, P.a); return; }
  if(!perm('journal.create')){ showToast('برای این شخص مانده‌ای قبل از این بازه نیست.'); return; }
  finEnsure(); openFinJournal('new');
  state.fjCopyDesc = `سند افتتاحیه — ${rptPersonName(pid)}`;
  state.fjLines = [{ code:RPT_ACC.ar[0], personId:pid, debit:0, credit:0, note:'' }, { code:RPT_ACC.equity[0], personId:'', debit:0, credit:0, note:'' }];
  render();
  setTimeout(()=>{ const el = document.getElementById('fj-desc'); if(el && !el.value) el.value = state.fjCopyDesc; }, 50);
}
function rptPersonLedgerHtml(pid, back){
  const P = rptPeriod(), D = personDocRows(pid, P.a, rptEndKey(P));
  const openRow = { e:{ key:P.a, type:'opening', doc:'مانده اول دوره', desc: D.openDoc ? 'شامل سند افتتاحیه' : '' }, debit:Math.max(0, D.open), credit:Math.max(0, -D.open), bal:D.open, isOpen:true };
  const list = [openRow, ...D.rows];
  const typ = r => r.isOpen ? 'اول دوره' : (PL_TYPE[r.e.type] || 'سند');
  const cols = [
    { id:'date', label:'تاریخ', range:'date', sort:r=>r.isOpen ? 0 : r.e.key, text:r=>r.isOpen ? '' : rptDate(r.e.key), cell:r=>r.isOpen ? '—' : `<span class="num">${rptDate(r.e.key)}</span>` },
    { id:'type', label:'نوع سند', filter:'select', options:[['all','همه'], ...[...new Set(list.map(typ))].map(x=>[x, x])], match:(r, v)=>typ(r)===v, sort:typ, text:typ, cell:r=>r.isOpen ? '<b>مانده اول دوره</b>' : typ(r) },
    { id:'no', label:'شماره', sort:r=>+toLatinDigits(r.e.num||'')||0, text:r=>r.e.num||'', cell:r=>r.e.num ? `<span class="num">${r.e.num}</span>` : '—' },
    { id:'desc', label:'شرح', align:'right', keepDigits:true, filter:true, text:r=>r.e.desc||'', cell:r=>`${r.e.desc||''}${r.gross ? ` <span class="fin-dim" title="بدهکار ${fmtMoney(r.gross[0])} و بستانکار ${fmtMoney(r.gross[1])} در همین سند">(خالص سند)</span>` : ''}` },
    rptMoneyCol('debit', 'بدهکار', r=>r.debit), rptMoneyCol('credit', 'بستانکار', r=>r.credit),
    { id:'bal', label:'مانده', text:r=>r.bal, cell:r=>`${rptMoney(Math.abs(r.bal))} <span class="fin-dim">${r.bal>0 ? 'بد' : r.bal<0 ? 'بس' : ''}</span>` },
  ];
  return rptShell(`گردش حساب — ${rptPersonName(pid)}`, `${rptNote(`مانده اول دوره (با سند افتتاحیه): ${rptMoney(Math.abs(D.open))} ${D.open>0?'بدهکار':D.open<0?'بستانکار':''} — مانده پایان بازه: ${rptMoney(Math.abs(D.close))} ${D.close>0?'بدهکار':D.close<0?'بستانکار':''}. هر ردیف یک سند است (فاکتور، برگشت، دریافت، پرداخت)؛ روی هر ردیف بزنید تا خود سند باز شود.`)}
    ${dentikTable('rptPersonLedger', { cols, list, totals:true, paging:true, emptyText:'در این بازه گردشی نیست', rowClick:r=>r.isOpen ? `rptOpenRowClick(${pid})` : rptEntryOpen(r.e, pid) })}`, rptBack(back||'بازگشت'));
}
let RPT_CASH_KINDS = null;   /* حالت‌های «گردش حساب»: فقط این نوع حساب‌ها (null = همه) */
function rptCashFlowHtml(){
  const P = rptPeriod(), d = state.rptDrill;
  const accs = (FIN.accounts||[]).filter(a=>!RPT_CASH_KINDS || RPT_CASH_KINDS.includes(a.kind)).map(acc=>{ const L = rptLedger().lines.filter(l=>l.accId===acc.id);
    const open = rptSum(L.filter(l=>rptIsOpen(l, P.a)), l=>l.debit - l.credit), inn = rptSum(L.filter(l=>!rptIsOpen(l, P.a) && l.entry.key>=P.a && l.entry.key<=P.b), l=>l.debit), out = rptSum(L.filter(l=>!rptIsOpen(l, P.a) && l.entry.key>=P.a && l.entry.key<=P.b), l=>l.credit);
    return { acc, L, open, inn, out, close: open + inn - out }; });
  if(d && d.rep==='cash'){
    const r = accs.find(x=>x.acc.id===+d.id); if(!r){ state.rptDrill = null; return rptCashFlowHtml(); }
    let run = r.open;
    const list = r.L.filter(l=>l.entry.key>=P.a && l.entry.key<=P.b).map(l=>({ l, bal:(run += l.debit - l.credit) }));
    const cols = [
      { id:'date', label:'تاریخ', sort:x=>x.l.entry.key, text:x=>rptDate(x.l.entry.key), cell:x=>`<span class="num">${rptDate(x.l.entry.key)}</span>` },
      { id:'doc', label:'سند', keepDigits:true, text:x=>x.l.entry.doc, cell:x=>x.l.entry.doc },
      { id:'desc', label:'شرح', align:'right', keepDigits:true, text:x=>x.l.entry.desc, cell:x=>x.l.entry.desc||'—' },
      rptMoneyCol('in', 'ورود', x=>x.l.debit), rptMoneyCol('out', 'خروج', x=>x.l.credit), { id:'bal', label:'مانده', text:x=>x.bal, cell:x=>rptMoney(x.bal) },
    ];
    return rptShell(`گردش حساب — ${r.acc.name}`, `${rptNote(`مانده ابتدای بازه: ${rptMoney(r.open)} — مانده پایان بازه: ${rptMoney(r.close)}`)}${dentikTable('rptCashDetail', { cols, list, totals:true, emptyText:'در این بازه گردشی نیست', rowClick:x=>rptEntryOpen(x.l.entry) })}`, rptBack('همهٔ حساب‌ها'));
  }
  const cols = [
    { id:'name', label:'حساب', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.acc.name, text:r=>r.acc.name, cell:r=>r.acc.name },
    { id:'kind', label:'نوع', sort:r=>r.acc.kind, text:r=>mkLabel(FIN_ACC_KINDS_ALL, r.acc.kind), cell:r=>mkLabel(FIN_ACC_KINDS_ALL, r.acc.kind) },
    rptMoneyCol('open', 'مانده ابتدای بازه', r=>r.open), rptMoneyCol('in', 'ورود', r=>r.inn), rptMoneyCol('out', 'خروج', r=>r.out), rptMoneyCol('close', 'مانده پایان بازه', r=>r.close),
  ];
  return rptShell('گردش حساب', `${rptNote('حساب‌های بانک، صندوق، کارتخوان و تنخواه. فقط اسناد انجام‌شده؛ روی هر حساب بزنید تا ریز گردش باز شود.')}
    ${dentikTable('rptCashFlow', { cols, list:accs, totals:true, emptyText:'حسابی تعریف نشده', rowClick:r=>`rptDrill('cash',${r.acc.id})` })}`);
}
/* مرکز هزینه = واحد کسب‌وکار */
function rptCostCenterHtml(){
  const P = rptPeriod(), d = state.rptDrill;
  const L = rptLedger().lines.filter(l=>rptIsTemp(l.code) && l.entry.key>=P.a && l.entry.key<=P.b);
  const unitName = id => id ? (finUnitName(id) || '—') : 'بدون واحد (کل شرکت)';
  const uid = l => l.unitId || 0;
  if(d && d.rep==='unit'){
    const by = {};
    L.filter(l=>uid(l)===+d.id).forEach(l=>{ const k = l.code+'|'+l.name, r = by[k] || (by[k] = { code:l.code, name:l.name, inc:0, exp:0 }); if(/^4/.test(l.code)) r.inc += l.credit - l.debit; else r.exp += l.debit - l.credit; });
    const cols = [
      { id:'code', label:'کد', sort:r=>r.code, text:r=>r.code, cell:r=>`<span class="num">${faDigits(r.code)}</span>` },
      { id:'name', label:'سرفصل', align:'right', strong:true, keepDigits:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
      rptMoneyCol('inc', 'درآمد', r=>r.inc), rptMoneyCol('exp', 'هزینه', r=>r.exp), rptMoneyCol('net', 'خالص', r=>r.inc - r.exp),
    ];
    return rptShell(`مرکز هزینه — ${unitName(+d.id)}`, dentikTable('rptUnitDetail', { cols, list:Object.values(by), totals:true, emptyText:'گردشی نیست' }), rptBack('همهٔ واحدها'));
  }
  const by = {};
  L.forEach(l=>{ const u = uid(l), r = by[u] || (by[u] = { id:u, name:unitName(u), inc:0, exp:0 }); if(/^4/.test(l.code)) r.inc += l.credit - l.debit; else r.exp += l.debit - l.credit; });
  /* هزینهٔ نیروی انسانی هر واحد (حقوق، پورسانت و پاداش ماه‌های تأییدشده) — همان «هزینهٔ واحد» منابع انسانی، برای کسی که دسترسی حقوق دارد */
  const hrOk = perm('payroll.view') && typeof hrEnsure==='function'; if(hrOk) hrEnsure();
  const staff = {}, heads = {};
  if(hrOk && HR.loaded) hrRptEmpRows().forEach(r=>{ staff[r.unit] = (staff[r.unit]||0) + r.cost; if(r.e.active) heads[r.unit] = (heads[r.unit]||0) + 1; });
  if(hrOk && HR.loaded) Object.keys(staff).forEach(n=>{ if(!Object.values(by).some(r=>r.name===n)) by['hr:'+n] = { id:0, name:n, inc:0, exp:0, hrOnly:true }; });
  const cols = [
    { id:'name', label:'واحد', align:'right', strong:true, keepDigits:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    rptMoneyCol('inc', 'درآمد', r=>r.inc), rptMoneyCol('exp', 'هزینه و بهای تمام‌شده', r=>r.exp), rptMoneyCol('net', 'خالص', r=>r.inc - r.exp),
    ...(hrOk ? [{ id:'n', label:'کارمندان', sort:r=>heads[r.name]||0, text:r=>heads[r.name]||0, cell:r=>fmtNum(heads[r.name]||0) }, rptMoneyCol('staff', 'هزینهٔ نیروی انسانی', r=>staff[r.name]||0)] : []),
  ];
  return rptShell('گردش مرکز هزینه', `${rptNote('هر واحد کسب‌وکار یک مرکز هزینه است. فروش‌ها واحد ندارند و در «بدون واحد» می‌آیند. روی هر واحد بزنید تا به تفکیک سرفصل باز شود.')}
    ${dentikTable('rptCostCenter', { cols, list:Object.values(by), totals:true, emptyText:'در این بازه درآمد یا هزینه‌ای نیست', rowClick:r=>r.hrOnly ? null : `rptDrill('unit',${r.id})` })}`);
}

/* ======================= گزارش‌های محصول ======================= */
function rptProductProfitHtml(){
  if(state.rptDrill && state.rptDrill.rep==='sl') return rptSalesLinesDrillHtml();
  /* فقط کالا (خدمات و کالای غیرانباری در این گزارش نمی‌آیند) */
  const P = rptPeriod(), list = rptByProduct(P.a, P.b).filter(r=>r.stock), noCost = list.filter(r=>r.qty>0 && !(r.cost>0)).length, zeroOpen = invZeroOpening().length;
  const tot = { rev:rptSum(list, r=>r.net), cost:rptSum(list, r=>r.cost) };
  const cols = [
    rptCatCol(r=>r.name),
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, sort:r=>r.name, filter:true, text:r=>r.name, cell:r=>r.name },
    rptQtyCol('qty', 'تعداد فروش', r=>r.qty), rptMoneyCol('net', 'فروش خالص', r=>r.net),
    rptMoneyCol('cost', 'بهای تمام‌شده', r=>r.cost, { cell:r=>r.cost>0 ? rptMoney(r.cost) : stPill('بدون بها','a') }),
    rptMoneyCol('gp', 'سود ناخالص', r=>r.gp), { id:'margin', label:'حاشیهٔ سود', sort:r=>r.net ? r.gp/r.net : 0, text:r=>r.net ? Math.round(r.gp/r.net*100) : '', cell:r=>r.net ? `${Math.round(r.gp/r.net*100).toLocaleString('fa-IR')}٪` : '—' },
  ];
  return rptShell('سود و زیان کالا', `<div class="db-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:14px">
      ${dbKpi('فروش خالص', fmtToman(tot.rev), 'پس از تخفیف، بدون مالیات')}${dbKpi('بهای تمام‌شده', fmtToman(tot.cost), (INV.costMethod||'last')==='last' ? 'آخرین قیمت خرید' : 'میانگین موزون')}${dbKpi('سود ناخالص', fmtToman(tot.rev - tot.cost), tot.rev ? `حاشیهٔ سود ${Math.round((tot.rev-tot.cost)/tot.rev*100).toLocaleString('fa-IR')}٪` : '')}</div>
    ${dentikTable('rptProductProfit', { cols, list, totals:true, emptyText:'در این بازه فروشی نیست', rowClick:r=>`rptSlGo('p','${String(r.key).replace(/'/g,"\\'")}','${String(r.name).replace(/\\/g,'').replace(/'/g,"\\'").replace(/"/g,'&quot;')}')` })}
    ${noCost ? `<div class="tf-note tf-keep">${fmtMoney(noCost)} کالا بهای تمام‌شده ندارند: موجودی اول دورهٔ آن‌ها از نرم‌افزار قبلی بدون قیمت منتقل شده و از آن زمان خریدی هم برایشان ثبت نشده، پس قیمت سال قبلشان در داده‌ها نیست.
      ${zeroOpen && perm('product.cost') ? `<a href="#" onclick="event.preventDefault();openInvOpeningCost()">ثبت بهای اول دورهٔ ${fmtNum(zeroOpen)} کالا</a>` : ''}</div>` : ''}`);
}
/* ۲۰٪ برتر: کالاهایی که بیشترین سهم را دارند (به تعداد ۲۰٪ کالاهای فروش‌رفته) */
function rptStockFlowHtml(){
  const P = rptPeriod(), d = state.rptDrill, { st } = invCompute();
  /* با انتخاب یک انبار، فقط گردش و ماندهٔ همان انبار؛ بدون آن، انتقال‌ها (یک خروج و یک ورود هم‌اندازه) در جمع ورود و خروج نمی‌آیند */
  const wh = whMany() && state.rptWh ? +state.rptWh : 0, bal = e => wh ? e.whBalance : e.balance;
  const flow = pid => { const s = st[pid] || { rows:[] }, rows = s.rows.filter(e=>wh ? e.wh===wh : e.type!=='transfer');
    const before = rows.filter(e=>e.key<P.a), inP = rows.filter(e=>e.key>=P.a && e.key<=P.b);
    const open = before.length ? bal(before[before.length-1]) : 0, last = inP.length ? inP[inP.length-1] : (before[before.length-1] || null);
    return { inP, open, inQ:rptSum(inP.filter(e=>e.qty>0), e=>e.qty), outQ:-rptSum(inP.filter(e=>e.qty<0), e=>e.qty), close: last ? bal(last) : 0, avg: last ? last.avg : 0, unit: last ? last.unit : 0 }; };
  const typeLabel = e => e.type==='purchase' ? 'خرید' : e.type==='sale' ? 'فروش' : e.type==='warranty' ? 'خروج گارانتی' : (INV_KINDS[e.type] || e.type);
  const whPick = whMany() ? pgSelectHtml('rptWh', [['','همهٔ انبارها'], ...WAREHOUSES.map(w=>[String(w.id), w.name])], wh ? String(wh) : '', "state.rptWh='%V%';render()") : '';
  if(d && d.rep==='stock'){
    const pr = invProduct(d.id) || { name:'' }, f = flow(+d.id);
    const cols = [
      { id:'date', label:'تاریخ', sort:e=>e.key, text:e=>rptDate(e.key), cell:e=>`<span class="num">${rptDate(e.key)}</span>` },
      { id:'type', label:'نوع', text:typeLabel, cell:typeLabel },
      { id:'doc', label:'سند', keepDigits:true, text:e=>invEventLabel(e), cell:e=>invEventLabel(e) },
      ...(whMany() && !wh ? [{ id:'wh', label:'انبار', text:e=>whName(e.wh), cell:e=>whName(e.wh) }] : []),
      rptQtyCol('in', 'ورود', e=>e.qty>0 ? e.qty : 0), rptQtyCol('out', 'خروج', e=>e.qty<0 ? -e.qty : 0),
      { id:'bal', label:'مانده', text:e=>bal(e), cell:e=>invQtyFmt(bal(e)) },
      ...(perm('product.cost') ? [rptMoneyCol('amt', 'مبلغ (بهای واحد × تعداد)', e=>Math.round(e.qty*(e.unitCost||0))), rptMoneyCol('unit', 'بهای واحد', e=>e.unitCost||0, { total:null })] : []),
    ];
    return rptShell(`گردش کالا — ${pr.name}`, `${rptNote(`موجودی ابتدای بازه: ${invQtyFmt(f.open)} — موجودی پایان بازه: ${invQtyFmt(f.close)}`)}${dentikTable('rptStockDetail', { cols, list:f.inP, totals:true, emptyText:'در این بازه گردشی نیست', rowClick:e=>invEventOpen(e) })}`, rptBack('همهٔ کالاها') + whPick);
  }
  const crit = (INV.costMethod||'last')==='last' ? 'آخرین قیمت خرید' : 'میانگین موزون', cst = perm('product.cost');
  const list = invStockProducts().map(p=>{ const f = invStockFlow(p.id, wh, P.a, P.b); return Object.assign({ p }, flow(p.id), { openV:f.openV, inV:f.inV, outV:f.outV, closeV:f.closeV }); }).filter(r=>r.open || r.inQ || r.outQ || r.close);
  const cols = [
    rptCatCol(r=>r.p),
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name },
    rptQtyCol('open', 'موجودی ابتدای بازه', r=>r.open), rptQtyCol('in', 'ورود', r=>r.inQ), rptQtyCol('out', 'خروج', r=>r.outQ), rptQtyCol('close', 'موجودی پایان بازه', r=>r.close),
    ...(cst ? [rptMoneyCol('openV', `اول دوره (مبلغ — ${crit})`, r=>r.openV), rptMoneyCol('inV', 'ورود (مبلغ)', r=>r.inV), rptMoneyCol('outV', 'خروج (مبلغ)', r=>r.outV), rptMoneyCol('value', `موجودی پایان (مبلغ — ${crit})`, r=>r.closeV)] : []),
  ];
  return rptShell('گردش کالا', `${rptNote(`ورود = خرید، موجودی اول دوره، ورود بدون خرید و اضافهٔ انبارگردانی؛ خروج = فروش، خروج بدون فروش و کسری انبارگردانی${wh ? '؛ انتقال‌ها هم ورود یا خروج همین انبار هستند' : ''}. روی هر کالا بزنید تا کاردکس آن باز شود.`)}
    <div class="rpt-open-search">${dentikTable('rptStockFlow', { cols, list, totals:true, emptyText:'کالای انباری گردشی ندارد', rowClick:r=>`rptDrill('stock',${r.p.id})` })}</div>`, whPick);
}
function rptPurchaseLines(a, b){
  return (INV.items||[]).map(i=>({ i, p:invPurchase(i.purchaseId) })).filter(x=>x.p && x.p.key>=a && x.p.key<=b);
}
function rptPurchasesByProductHtml(){
  const P = rptPeriod(), by = {};
  rptPurchaseLines(P.a, P.b).forEach(({ i, p })=>{ const name = i.kind==='stock' ? ((invProduct(i.productId)||{}).name || '—') : `${(finCat(i.catId)||{}).name || 'هزینه'} (هزینه)`;
    const key = i.kind==='stock' ? 'p'+i.productId : 'c'+i.catId, r = by[key] || (by[key] = { name, qty:0, net:0, tax:0, docs:new Set(), stock:i.kind==='stock' });
    r.qty += i.qty; r.net += invLineNet(i); r.tax += i.tax; r.docs.add(p.id); });
  const list = Object.values(by);
  const cols = [
    { id:'name', label:'کالا / هزینه', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    rptQtyCol('qty', 'تعداد', r=>r.stock ? r.qty : 0), { id:'docs', label:'تعداد فاکتور', sort:r=>r.docs.size, text:r=>r.docs.size, cell:r=>fmtNum(r.docs.size) },
    rptMoneyCol('net', 'مبلغ خالص', r=>r.net), { id:'avg', label:'میانگین بهای واحد', sort:r=>r.qty ? r.net/r.qty : 0, text:r=>r.stock && r.qty ? Math.round(r.net/r.qty) : '', cell:r=>r.stock && r.qty ? rptMoney(r.net/r.qty) : '—' },
    rptMoneyCol('tax', 'مالیات', r=>r.tax),
  ];
  return rptShell('خرید به تفکیک کالا', dentikTable('rptPurByProduct', { cols, list, totals:true, emptyText:'در این بازه خریدی نیست' }));
}
/* گزارش «فاکتور» خرید و فروش با ستون‌ها و فیلترهای یکسان (ردیف: { no, k, kind, party, pid, who, items, gross, disc, tax, total, paid }) */
function rptInvoiceTable(key, title, rows, o){
  const st = r => r.paid===null ? '' : r.total<=0 ? '' : r.paid >= r.total ? 'تسویه' : r.paid > 0 ? 'بخشی' : 'تسویه‌نشده';
  const cols = [
    { id:'no', label:'شماره', sort:r=>+r.no||0, text:r=>r.no, cell:r=>`<span class="num">${faDigits(r.no)}</span>` },
    { id:'date', label:'تاریخ', sort:r=>r.k, text:r=>rptDate(r.k), cell:r=>`<span class="num">${rptDate(r.k)}</span>` },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'],['invoice','فاکتور'],['return','برگشت']], match:(r,v)=>r.kind===v, text:r=>r.kind==='return' ? 'برگشت' : 'فاکتور', cell:r=>r.kind==='return' ? stPill('برگشت','a') : stPill('فاکتور','n') },
    { id:'party', label:o.party, align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.party, text:r=>r.party, cell:r=>r.pid ? customerLinkHtml(r.pid, r.party) : (r.party||'—') },
    { id:'who', label:o.who, filter:true, sort:r=>r.who, text:r=>r.who, cell:r=>r.who||'—' },
    { id:'items', label:'اقلام', sort:r=>r.items, text:r=>r.items, cell:r=>fmtNum(r.items) },
    ...(whMany() ? [{ id:'wh', label:'انبار', filter:true, text:r=>whName(r.wh), cell:r=>whName(r.wh)||'—' }] : []),
    rptMoneyCol('gross', 'مبلغ', r=>r.gross), rptMoneyCol('disc', 'تخفیف', r=>r.disc), rptMoneyCol('net', 'پس از تخفیف', r=>r.gross - r.disc), rptMoneyCol('tax', 'مالیات', r=>r.tax), rptMoneyCol('total', 'جمع فاکتور', r=>r.total),
    ...(o.money ? [rptMoneyCol('paid', o.paid, r=>r.paid||0), rptMoneyCol('rest', 'مانده', r=>r.total - (r.paid||0)),
      { id:'st', label:'وضعیت', filter:'select', options:[['all','همه'],['تسویه','تسویه'],['بخشی','بخشی'],['تسویه‌نشده','تسویه‌نشده']], match:(r,v)=>st(r)===v, text:st, cell:r=>{ const x = st(r); return x ? stPill(x, x==='تسویه' ? 'g' : x==='بخشی' ? 'a' : 'r') : '—'; } }] : []),
  ];
  return rptShell(title, dentikTable(key, { cols, list:rows, totals:true, emptyText:'در این بازه فاکتوری نیست', rowClick:o.open }));
}
function rptPurchasesByInvoiceHtml(){
  const P = rptPeriod(), sg = x => x;
  const rows = (INV.purchases||[]).filter(p=>p.key>=P.a && p.key<=P.b).map(p=>{ const t = invTotals(invItemsOf(p.id)), ret = p.docType==='return', m = ret ? -1 : 1;
    return { id:p.id, no:p.docNo, k:p.key, kind: ret ? 'return' : 'invoice', party:invSupplierName(p), pid:p.supplierId, who:(userById(p.createdBy)||{}).fullName||'', items:invItemsOf(p.id).length, wh:p.whId,
      gross:m*t.gross, disc:m*t.disc, tax:m*t.tax, total:m*t.total, paid: ret ? null : invPaid(p.id).paid }; });
  return rptInvoiceTable('rptPurByInvoice', 'خرید به تفکیک فاکتور', rows, { party:'تأمین‌کننده', who:'ثبت‌کننده', paid:'پرداخت‌شده', money:true, open:r=>`openInvPurchase(${r.id})` });
}
function rptDeadStockHtml(){
  const P = rptPeriod(), { st } = invCompute();
  const list = invStockProducts().map(p=>{ const s = st[p.id]; if(!s) return null;
    const upto = s.rows.filter(e=>e.key<=P.b), last = upto[upto.length-1]; if(!last || last.balance<=0) return null;
    const sold = s.rows.some(e=>e.type==='sale' && e.key>=P.a && e.key<=P.b); if(sold) return null;
    const lastSale = s.rows.filter(e=>e.type==='sale' && e.key<=P.b).pop();
    return { p, qty:last.balance, value:last.balance*last.unit, lastSale: lastSale ? lastSale.key : 0 }; }).filter(Boolean);
  const cols = [
    rptCatCol(r=>r.p),
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name },
    rptQtyCol('qty', 'موجودی', r=>r.qty), ...(perm('product.cost') ? [rptMoneyCol('value', 'ارزش موجودی', r=>r.value)] : []),
    { id:'last', label:'آخرین فروش', sort:r=>r.lastSale, text:r=>r.lastSale ? rptDate(r.lastSale) : 'هرگز', cell:r=>r.lastSale ? `<span class="num">${rptDate(r.lastSale)}</span>` : '<span class="fin-dim">هرگز</span>' },
  ];
  return rptShell('کالاهای راکد', `${rptNote('کالاهای انباری که در پایان بازه موجودی دارند ولی در این بازه هیچ فروشی نداشته‌اند.')}${dentikTable('rptDeadStock', { cols, list, totals:true, emptyText:'کالای راکدی نیست' })}`);
}

/* ======================= گزارش‌های فروش ======================= */
function rptSalesByProductHtml(){
  if(state.rptDrill && state.rptDrill.rep==='sl') return rptSalesLinesDrillHtml();
  const P = rptPeriod(), list = rptByProduct(P.a, P.b);
  const cols = [
    rptCatCol(r=>r.name),
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    rptQtyCol('qty', 'تعداد', r=>r.qty), { id:'inv', label:'تعداد فاکتور', sort:r=>r.invoiceCount, text:r=>r.invoiceCount, cell:r=>fmtNum(r.invoiceCount) },
    rptMoneyCol('gross', 'مبلغ', r=>r.gross), rptMoneyCol('disc', 'تخفیف', r=>r.disc), rptMoneyCol('net', 'فروش خالص', r=>r.net), rptMoneyCol('tax', 'مالیات', r=>r.tax), rptMoneyCol('total', 'جمع', r=>r.total),
  ];
  return rptShell('فروش به تفکیک کالا', dentikTable('rptSalesByProduct', { cols, list, totals:true, emptyText:'در این بازه فروشی نیست', rowClick:r=>`rptSlGo('p','${String(r.key).replace(/'/g,"\\'")}','${String(r.name).replace(/\\/g,'').replace(/'/g,"\\'").replace(/"/g,'&quot;')}')` }));
}
/* ریز فروش: هر ردیف یک قلم فاکتور — فاکتور، کالا، مشتری، تاریخ، فروشنده، تخفیف، مالیات، انبار */
function rptSalesLinesHtml(){
  const P = rptPeriod(), expert = x => x.ownerName || ((APP_USERS.find(u=>String(u.id)===String(x.ownerId))||{}).fullName) || '';
  const list = rptSaleLines(P.a, P.b).filter(l=>l.s.docType==='invoice' || l.s.docType==='return').map((l, i)=>Object.assign(l, { id:l.si.id || i }));
  const cols = [
    { id:'no', label:'فاکتور', sort:l=>+saleNo(l.s)||0, text:l=>saleNo(l.s), cell:l=>`<span class="num">${faDigits(saleNo(l.s))}</span>${l.s.docType==='return' ? ' '+stPill('برگشت','a') : ''}` },
    { id:'date', label:'تاریخ', range:'date', sort:l=>l.k, text:l=>rptDate(l.k), cell:l=>`<span class="num">${rptDate(l.k)}</span>` },
    { id:'product', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:l=>l.pname, text:l=>l.pname, cell:l=>l.pname },
    { id:'customer', label:'مشتری', align:'right', keepDigits:true, filter:true, sort:l=>l.s.customerName||'', text:l=>l.s.customerName||'', cell:l=>customerLinkHtml(l.s.customerId, l.s.customerName) },
    { id:'seller', label:'کارشناس', filter:true, sort:l=>expert(l.s), text:l=>expert(l.s), cell:l=>expert(l.s)||'—' },
    ...(whMany() ? [{ id:'wh', label:'انبار', filter:true, text:l=>whName(l.s.warehouseId), cell:l=>whName(l.s.warehouseId)||'—' }] : []),
    rptQtyCol('qty', 'تعداد', l=>l.qty),
    rptMoneyCol('gross', 'مبلغ', l=>l.gross), rptMoneyCol('disc', 'تخفیف', l=>l.disc), rptMoneyCol('tax', 'مالیات', l=>l.tax), rptMoneyCol('total', 'جمع', l=>l.total),
  ];
  return rptShell('ریز فروش (ردیف فاکتورها)', dentikTable('rptSalesLines', { cols, list, totals:true, paging:true, emptyText:'در این بازه فروشی نیست', rowClick:l=>`openSaleDetailModal(${l.s.id})` }));
}
/* ریز خرید: هر ردیف یک قلم فاکتور خرید */
function rptPurchaseLinesHtml(){
  const P = rptPeriod();
  const list = rptPurchaseLines(P.a, P.b).map(({ i, p })=>{ const m = p.docType==='return' ? -1 : 1, g = invGross(i);
    return { id:i.id, i, p, name: i.kind==='stock' ? ((invProduct(i.productId)||{}).name || '—') : `${(finCat(i.catId)||{}).name || 'هزینه'} (هزینه)`, qty:m*i.qty, gross:m*g, disc:m*(+i.discount||0), tax:m*(+i.tax||0), total:m*(g - (+i.discount||0) + (+i.tax||0)) }; });
  const cols = [
    { id:'no', label:'فاکتور', sort:r=>r.p.docNo, text:r=>r.p.docNo, cell:r=>`<span class="num">${faDigits(r.p.docNo)}</span>${r.p.docType==='return' ? ' '+stPill('برگشت','a') : ''}` },
    { id:'date', label:'تاریخ', range:'date', sort:r=>r.p.key, text:r=>rptDate(r.p.key), cell:r=>`<span class="num">${rptDate(r.p.key)}</span>` },
    { id:'product', label:'کالا / هزینه', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'supplier', label:'تأمین‌کننده', align:'right', keepDigits:true, filter:true, sort:r=>invSupplierName(r.p), text:r=>invSupplierName(r.p), cell:r=>r.p.supplierId ? customerLinkHtml(r.p.supplierId) : '—' },
    { id:'by', label:'ثبت‌کننده', filter:true, text:r=>(userById(r.p.createdBy)||{}).fullName||'', cell:r=>(userById(r.p.createdBy)||{}).fullName||'—' },
    ...(whMany() ? [{ id:'wh', label:'انبار', filter:true, text:r=>whName(r.p.whId), cell:r=>whName(r.p.whId)||'—' }] : []),
    rptQtyCol('qty', 'تعداد', r=>r.i.kind==='stock' ? r.qty : 0),
    rptMoneyCol('gross', 'مبلغ', r=>r.gross), rptMoneyCol('disc', 'تخفیف', r=>r.disc), rptMoneyCol('tax', 'مالیات', r=>r.tax), rptMoneyCol('total', 'جمع', r=>r.total),
  ];
  return rptShell('ریز خرید (ردیف فاکتورها)', dentikTable('rptPurLines', { cols, list, totals:true, paging:true, emptyText:'در این بازه خریدی نیست', rowClick:r=>`openInvPurchase(${r.p.id})` }));
}
function rptSalesByInvoiceHtml(){
  const P = rptPeriod(), fin = FIN.loaded && canFin();
  const expert = x => x.ownerName || ((APP_USERS.find(u=>String(u.id)===String(x.ownerId))||{}).fullName) || '';
  const rows = SALES.filter(s=>(s.docType==='invoice' || s.docType==='return') && rptSvcOk(s) && (k=>k>=P.a && k<=P.b)(finKey(s.year, s.month, s.day))).map(s=>{ const m = saleSums(saleItemsFor(s.id), saleCfgOf(s)), ret = s.docType==='return', g = ret ? -1 : 1;
    return { id:s.id, no:saleNo(s), k:finKey(s.year, s.month, s.day), kind: ret ? 'return' : 'invoice', party:s.customerName||'', pid:+s.customerId||0, who:expert(s), items:saleItemsFor(s.id).length, wh:s.warehouseId,
      gross:g*Math.abs(m.gross), disc:g*Math.abs(m.disc), tax:g*Math.abs(m.tax), total:g*Math.abs(m.payable), paid: fin && !ret ? finSalePaid(s.id) : null }; });
  return rptInvoiceTable('rptSalesByInvoice', 'فروش به تفکیک فاکتور', rows, { party:'مشتری', who:'کارشناس', paid:'دریافت‌شده', money:fin, open:r=>`openSaleDetailModal(${r.id})` });
}
function rptSalesByExpertHtml(){
  const P = rptPeriod(), by = {};
  rptSaleLines(P.a, P.b).forEach(l=>{ const id = l.s.ownerId || '', r = by[id] || (by[id] = { id, name: l.s.ownerName || ((APP_USERS.find(u=>String(u.id)===String(id))||{}).fullName) || 'بدون کارشناس', inv:new Set(), cust:new Set(), qty:0, net:0, total:0 });
    r.inv.add(l.s.id); r.cust.add(l.s.customerId); r.qty += l.qty; r.net += l.net; r.total += l.total; });
  const list = Object.values(by);
  const cols = [
    { id:'name', label:'کارشناس', align:'right', strong:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'inv', label:'تعداد فاکتور', sort:r=>r.inv.size, text:r=>r.inv.size, cell:r=>fmtNum(r.inv.size), total:L=>fmtNum(rptSum(L, r=>r.inv.size)) },
    { id:'cust', label:'تعداد مشتری', sort:r=>r.cust.size, text:r=>r.cust.size, cell:r=>fmtNum(r.cust.size) },
    rptQtyCol('qty', 'تعداد کالا', r=>r.qty), rptMoneyCol('net', 'فروش خالص', r=>r.net), rptMoneyCol('total', 'جمع با مالیات', r=>r.total),
    { id:'avg', label:'میانگین فاکتور', sort:r=>r.inv.size ? r.total/r.inv.size : 0, text:r=>r.inv.size ? Math.round(r.total/r.inv.size) : '', cell:r=>r.inv.size ? rptMoney(r.total/r.inv.size) : '—' },
  ];
  return rptShell('فروش به تفکیک کارشناس', dentikTable('rptSalesByExpert', { cols, list, totals:true, emptyText:'در این بازه فروشی نیست', rowClick:r=>r.id ? `state.rptSeller='${r.id}';state.rptSellerOpen=true;render()` : null }) + rptNote('روی هر فروشنده بزنید تا گزارش کاملش (روند ماهانه، کالا و مشتریان اصلی، فرصت‌ها) باز شود.'));
}

/* ======================= گروه‌ها (تب‌های گزارش‌ها) ======================= */
const RPT_GROUPS = {
  product: { key:'repProductTab', items:[
    ['profit','سود و زیان کالا', ()=>perm('product.cost'), rptProductProfitHtml],
    ['stock','گردش کالا', ()=>canInv(), rptStockFlowHtml],
    ['purProduct','خرید به تفکیک کالا', ()=>canInv(), rptPurchasesByProductHtml],
    ['purInvoice','خرید به تفکیک فاکتور', ()=>canInv(), rptPurchasesByInvoiceHtml],
    ['purLines','ریز خرید', ()=>canInv(), rptPurchaseLinesHtml],
    ['dead','کالاهای راکد', ()=>canInv(), rptDeadStockHtml],
  ]},
  sale: { key:'repSaleTab', items:[
    ['byProduct','فروش به تفکیک کالا', ()=>canSales(), rptSalesByProductHtml],
    ['byInvoice','فروش به تفکیک فاکتور', ()=>canSales(), rptSalesByInvoiceHtml],
    ['lines','ریز فروش', ()=>canSales(), rptSalesLinesHtml],
    ['byExpert','فروش به تفکیک کارشناس', ()=>canSales(), rptSalesByExpertHtml],
    ['seller','گزارش کامل کارشناس فروش', ()=>canSales(), ()=>{ if(canMk() && !MK.loaded) loadMkData().then(render); return rptSellersHtml(); }, true],
    ['overall','گزارش جامع', ()=>permAny(['report.sales','report.mkt']), ()=>pageCustomerReports()],
  ]},
  finance: { key:'repFinTab', items:[
    ['pl','سود و زیان', ()=>true, ()=>finPlReportHtml('')],
    ['balance','ترازنامه', ()=>true, rptBalanceSheetHtml],
    ['trial','تراز آزمایشی', ()=>true, rptTrialHtml],
    ['journal','دفتر روزنامه', ()=>true, rptJournalHtml],
    ['accounts','مرور حساب‌ها', ()=>true, rptAccountsReviewHtml],
    ['cash','گردش حساب‌ها', ()=>true, rptCashFlowHtml],
    ['debtors','طرف حساب‌ها', ()=>true, rptDebtorsHtml],
    ['personItems','مرور اشخاص', ()=>true, rptPersonItemsHtml],
  ]},
};
function rptGroupVisible(g){ return RPT_GROUPS[g].items.some(it=>it[2]()); }
function setRptSub(g, id){ state[RPT_GROUPS[g].key] = id; state.rptDrill = null; render(); }
let RPT_REF_ON = false;
function pageRptGroup(g){
  RPT_REF_ON = RPT_REF_GROUPS.includes(g); RPT_REF = RPT_REF_ON ? (state.rptRef||'') : '';
  try{ return pageRptGroup0(g); }finally{ RPT_REF = ''; RPT_REF_ON = false; }
}
function pageRptGroup0(g){
  state.rptSvcMode = g==='services' ? 'svc' : g==='sales' ? 'goods' : null;
  const G = RPT_GROUPS[g], items = G.items.filter(it=>it[2]());
  let cur = items.find(it=>it[0]===state[G.key]) || items[0];
  if(!cur) return pageShell({ body:'<div class="tf-note">به گزارشی در این بخش دسترسی ندارید.</div>' });
  if(state.rptDrillGroup!==g+':'+cur[0]){ state.rptDrill = null; state.rptDrillGroup = g+':'+cur[0]; }
  RPT_MEMO = null;
  if(HUB_CTX){ const gl = (typeof RPT_LAYOUT!=='undefined' && RPT_LAYOUT.find(x=>x[0]===g)||[])[1]; HUB_CTX.crumb = [gl||'', cur[1]].filter(Boolean); }
  if(HUB_CTX) HUB_CTX.subTabs = items.length < 2 ? '' : items.map(([id, label])=>`<button class="chip-filter ${cur[0]===id?'active':''}" onclick="setRptSub('${g}','${id}')">${label}</button>`).join('');
  return cur[3]();
}

/* ======================= گزارش کامل کارشناس فروش =======================
   یک کارشناس فروش در بازه: فروش، برگشت، تخفیف، فاکتور و مشتری (جدید / تکراری)، فرصت‌ها (باز، موفق، ازدست‌رفته، نرخ تبدیل، اقدام‌های عقب‌افتاده)،
   روند ماهانه، کالاها و مشتریان اصلی. */
function rptSellerFullHtml(){
  const P = rptPeriod(), lines = rptSaleLines(P.a, P.b);
  const sellers = [...new Set(lines.map(l=>l.s.ownerId).concat((MK.leads||[]).map(o=>o.ownerId)).filter(Boolean))]
    .map(id=>[String(id), (userById(String(id))||{}).fullName || (lines.find(l=>l.s.ownerId===id)||{s:{}}).s.ownerName || '—']).sort((a, b)=>a[1].localeCompare(b[1], 'fa'));
  if(!sellers.length) return rptShell('گزارش کامل کارشناس فروش', '<div class="tf-note">در این بازه فروش یا فرصتی با کارشناس ثبت نشده است.</div>');
  let sid = state.rptSeller; if(!sellers.some(s=>s[0]===sid)) sid = (state.authUser && sellers.some(s=>s[0]===String(state.authUser.id))) ? String(state.authUser.id) : sellers[0][0];
  const picker = pgSelectHtml('rptSeller', sellers, sid, "state.rptSeller='%V%';render()");
  const L = lines.filter(l=>String(l.s.ownerId)===sid), inv = L.filter(l=>l.s.docType!=='return'), ret = L.filter(l=>l.s.docType==='return');
  const sum = (A, f) => A.reduce((s, l)=>s + (f(l)||0), 0);
  const net = sum(inv, l=>l.net), retAmt = -sum(ret, l=>l.net) || 0, disc = sum(inv, l=>l.disc), invIds = new Set(inv.map(l=>l.s.id)), custs = new Set(inv.map(l=>l.s.customerId));
  /* مشتری جدید: اولین فاکتورش (در کل) همین بازه و با همین کارشناس */
  const firstSale = {}; SALES.filter(s=>s.docType==='invoice' && rptRefOk(s)).forEach(s=>{ const k = finKey(s.year, s.month, s.day); if(!firstSale[s.customerId] || k < firstSale[s.customerId].k) firstSale[s.customerId] = { k, s }; });
  const newCust = [...custs].filter(c=>{ const k = custFirstKey(c); return k && k===(firstSale[c]||{}).k && k>=P.a && k<=P.b && String(firstSale[c].s.ownerId)===sid; }).length;
  const inP = o => { const d = finKey(o.year, o.month, o.day); return d>=P.a && d<=P.b; };
  const opps = (MK.leads||[]).filter(o=>String(o.ownerId)===sid && inP(o)), won = opps.filter(o=>o.status==='won').length, lost = opps.filter(o=>o.status==='lost').length;
  const openNow = (MK.leads||[]).filter(o=>String(o.ownerId)===sid && o.status==='open');
  const late = openNow.filter(o=>{ const x = oppNextInteraction(o); return x && intOverdue(x); }).length;
  const kpis = `<div class="db-kpis">${dbKpi('فروش خالص', rptMoney(net), `${fmtNum(invIds.size)} فاکتور`)}${dbKpi('میانگین فاکتور', invIds.size ? rptMoney(net/invIds.size) : '—', '')}
    ${dbKpi('مشتری', fmtNum(custs.size), `${fmtNum(newCust)} مشتری جدید`)}${dbKpi('برگشت از فروش', rptMoney(retAmt), net ? `${rptPct(retAmt, net)} فروش` : '')}
    ${dbKpi('تخفیف داده‌شده', rptMoney(disc), net+disc ? `${rptPct(disc, net+disc)} مبلغ` : '')}${dbKpi('فرصت‌ها', fmtNum(opps.length), `${fmtNum(won)} موفق · ${fmtNum(lost)} ازدست‌رفته`)}
    ${dbKpi('نرخ تبدیل', won+lost ? rptPct(won, won+lost) : '—', 'موفق از بسته‌شده‌ها')}${dbKpi('فرصت باز', fmtNum(openNow.length), late ? `<span class="fin-a-payment">${fmtNum(late)} اقدام عقب‌افتاده</span>` : 'بدون اقدام عقب‌افتاده')}</div>`;
  /* روند ماهانه */
  const byM = {}; L.forEach(l=>{ const m = Math.floor(l.k/100), r = byM[m] || (byM[m] = { m, inv:new Set(), net:0, ret:0, cust:new Set() }); if(l.s.docType==='return') r.ret -= l.net; else { r.net += l.net; r.inv.add(l.s.id); r.cust.add(l.s.customerId); } });
  opps.forEach(o=>{ const m = Math.floor(finKey(o.year, o.month, o.day)/100), r = byM[m] || (byM[m] = { m, inv:new Set(), net:0, ret:0, cust:new Set() }); r.opp = (r.opp||0) + 1; if(o.status==='won') r.won = (r.won||0) + 1; });
  const mName = m => `${MONTHS[m%100-1]} ${faDigits(Math.floor(m/100))}`;
  const mCols = [
    { id:'m', label:'ماه', sort:r=>r.m, text:r=>mName(r.m), cell:r=>mName(r.m) },
    { id:'inv', label:'فاکتور', sort:r=>r.inv.size, text:r=>r.inv.size, cell:r=>fmtNum(r.inv.size), total:L=>fmtNum(rptSum(L, r=>r.inv.size)) },
    { id:'cust', label:'مشتری', sort:r=>r.cust.size, text:r=>r.cust.size, cell:r=>fmtNum(r.cust.size) },
    rptMoneyCol('net', 'فروش خالص', r=>r.net), rptMoneyCol('ret', 'برگشت', r=>r.ret),
    { id:'opp', label:'فرصت', sort:r=>r.opp||0, text:r=>r.opp||0, cell:r=>fmtNum(r.opp||0), total:L=>fmtNum(rptSum(L, r=>r.opp||0)) },
    { id:'won', label:'موفق', sort:r=>r.won||0, text:r=>r.won||0, cell:r=>fmtNum(r.won||0), total:L=>fmtNum(rptSum(L, r=>r.won||0)) },
  ];
  const byP = {}; inv.forEach(l=>{ const r = byP[l.pkey] || (byP[l.pkey] = { name:l.pname, qty:0, net:0 }); r.qty += l.qty; r.net += l.net; });
  const pCols = [rptCatCol(r=>r.name), { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, sort:r=>r.name, text:r=>r.name, cell:r=>mkEsc(r.name) }, rptQtyCol('qty', 'تعداد', r=>r.qty), rptMoneyCol('net', 'فروش خالص', r=>r.net)];
  const byC = {}; inv.forEach(l=>{ const r = byC[l.s.customerId] || (byC[l.s.customerId] = { id:l.s.customerId, name:l.s.customerName||'', inv:new Set(), net:0 }); r.inv.add(l.s.id); r.net += l.net; });
  const cCols = [{ id:'name', label:'مشتری', align:'right', strong:true, keepDigits:true, sort:r=>r.name, text:r=>r.name, cell:r=>customerLinkHtml(r.id, r.name) },
    { id:'inv', label:'فاکتور', sort:r=>r.inv.size, text:r=>r.inv.size, cell:r=>fmtNum(r.inv.size) }, rptMoneyCol('net', 'فروش خالص', r=>r.net)];
  const top = (o, n) => Object.values(o).sort((a, b)=>b.net-a.net).slice(0, n);
  return rptShell('گزارش کامل کارشناس فروش', `${kpis}
    <div class="db-grid" style="margin-top:14px">
      <div class="db-cell" style="grid-column:span 12">${dbCard('روند ماهانه', dentikTable('rptSellerMonths', { cols:mCols, list:Object.values(byM).sort((a, b)=>a.m-b.m), totals:true, paging:false, emptyText:'—' }))}</div>
      <div class="db-cell" style="grid-column:span 6">${dbCard('کالاهای اصلی', dentikTable('rptSellerProducts', { cols:pCols, list:top(byP, 15), totals:true, paging:false, emptyText:'—' }))}</div>
      <div class="db-cell" style="grid-column:span 6">${dbCard('مشتریان اصلی', dentikTable('rptSellerCustomers', { cols:cCols, list:top(byC, 15), totals:true, paging:false, emptyText:'—' }))}</div>
    </div>
    ${rptNote('فروش خالص = مبلغ ردیف‌ها پس از تخفیف و بدون مالیات؛ برگشت‌ها جدا آمده‌اند. مشتری جدید = کسی که اولین فاکتورش در این بازه و با همین کارشناس است. فرصت‌ها بر اساس تاریخ ثبت فرصت در بازه.')}`, `<button class="btn secondary dt-right" onclick="state.rptSellerOpen=false;render()">همهٔ فروشنده‌ها</button>${picker}`);
}
/* گزارش «فروشنده» (ادغام «به تفکیک کارشناس» و «گزارش کامل کارشناس فروش»): جدول همهٔ فروشنده‌ها؛ کلیک روی هر نفر = گزارش کامل همان نفر */
function rptSellersHtml(){ return state.rptSellerOpen ? rptSellerFullHtml() : rptSalesByExpertHtml(); }

/* ---- بهای اول دوره: موجودی اول دوره‌ای که بدون قیمت از نرم‌افزار قبلی آمده ----
   پیشنهاد هر ردیف = اولین قیمت خرید بعدی همان کالا (اگر هست)، وگرنه خالی. فقط بهای واحد همان ردیف اول دوره عوض می‌شود. */
const invZeroOpening = () => (INV.adjust||[]).filter(a=>a.kind==='opening' && !(a.unitCost>0) && a.qty>0);
function openInvOpeningCost(){ sfForgetInputs('closeInvOpeningCost'); state.invOpenCost = true; render(); }
function closeInvOpeningCost(){ state.invOpenCost = false; render(); }
function invOpeningCostHtml(){
  if(!state.invOpenCost) return '';
  const rows = invZeroOpening().map(a=>{ const p = invProduct(a.productId) || {}, nx = (INV.items||[]).filter(i=>+i.productId===+a.productId && i.qty).map(i=>({ i, p:invPurchase(i.purchaseId) })).filter(x=>x.p).sort((x, y)=>x.p.key-y.p.key)[0];
    return { a, name:p.name||'—', sug: nx ? Math.round(invLineNet(nx.i)/nx.i.qty) : 0 }; }).sort((x, y)=>x.name.localeCompare(y.name, 'fa'));
  return stdFormHtml({ entity:'بهای اول دوره', isEdit:false, name:'', width:620, noPrint:true, saveLabel:'ثبت', onSave:'saveInvOpeningCost()', onClose:'closeInvOpeningCost', body:`
    <div class="de-hint" style="margin-bottom:8px">بهای واحد موجودی اول دورهٔ هر کالا را بنویسید (تومان). «پیشنهاد» = اولین قیمت خرید ثبت‌شدهٔ بعدی همان کالا؛ خالی بماند یعنی تغییر نکند.</div>
    <div class="sa-list">${rows.map(r=>`<div><span>${mkEsc(r.name)} <span class="fin-dim num">(${invQtyFmt(r.a.qty)})</span></span>
      <input id="ioc-${r.a.id}" class="num" inputmode="numeric" style="width:150px" value="${r.sug ? moneyIn(r.sug) : ''}" placeholder="${r.sug ? '' : 'قیمت سال قبل'}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>`).join('') || '<div>همهٔ موجودی‌های اول دوره بها دارند.</div>'}</div>` });
}
async function saveInvOpeningCost(){
  const rows = invZeroOpening().map(a=>({ id:a.id, unitCost: moneyOut((document.getElementById('ioc-'+a.id)||{}).value||'') })).filter(r=>r.unitCost>0);
  if(!rows.length){ closeInvOpeningCost(); return true; }
  try{ await api('inv_opening_cost_save', {method:'POST', body:{ rows }}); state.invOpenCost = false; await loadInvData(); INV_MEMO = null; RPT_MEMO = null; showToast(`بهای اول دورهٔ ${fmtNum(rows.length)} کالا ثبت شد`); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); return false; }
}


/* ===== مرور اشخاص: هر شخص (مشتری، تأمین‌کننده، کارمند…) با ریز خرید و فروش به تفکیک کالا + دریافت‌ها و پرداخت‌ها ===== */
function rptPersonItemsHtml(){
  const d = state.rptDrill;
  if(d && d.rep==='personItems') return rptPersonItemsDetailHtml(+d.id);
  const P = rptPeriod();
  const list = rptPersons(P.a, P.b);
  const cols = [
    { id:'name', label:'شخص', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'ptype', label:'نوع شخص', width:90, filter:'select', options:[['all','همه'],['customer','مشتری'],['supplier','تأمین‌کننده'],['employee','کارمند'],['lead','لید']], match:(r, v)=>rptPType(r.id)===v, sort:r=>rptPType(r.id), text:r=>({customer:'مشتری',supplier:'تأمین‌کننده',employee:'کارمند',lead:'لید'})[rptPType(r.id)]||'', cell:r=>({customer:'مشتری',supplier:'تأمین‌کننده',employee:'کارمند',lead:'لید'})[rptPType(r.id)]||'—' },
    rptMoneyCol('d', 'گردش بدهکار', r=>r.debit), rptMoneyCol('c', 'گردش بستانکار', r=>r.credit), rptMoneyCol('b', 'مانده', r=>r.close),
  ];
  return rptShell('مرور اشخاص', `${rptNote('روی هر شخص بزنید تا ریز خرید و فروش او به تفکیک کالا، و دریافت‌ها و پرداخت‌هایش را ببینید.')}
    ${dentikTable('rptPersonBrowse', { cols, list, totals:true, paging:true, select:true, emptyText:'شخصی سابقه ندارد', rowClick:r=>`rptDrill('personItems',${r.id})` })}`);
}
function rptPersonItemsDetailHtml(pid){
  const c = custById(pid), P = rptPeriod(), rows = [];
  const inP = k => k>=P.a && k<=P.b;
  (SALES||[]).filter(s=>+s.customerId===pid && s.docType!=='proforma').forEach(s=>{ const k = finKey(s.year, s.month, s.day); if(!inP(k)) return; const sg = s.docType==='return' ? -1 : 1;
    saleItemsFor(s.id).forEach(i=>rows.push({ k, kind:s.docType==='return' ? 'برگشت از فروش' : 'فروش', no:saleNo(s), what:i.productName||'—', qty:sg*Math.abs(i.qty||0), amt:sg*Math.abs(saleLineCalc ? (saleLineCalc(i, saleCfgOf(s)).base||0) : (i.qty*i.price)), open:`openSaleDetailModal(${s.id})` })); });
  ((INV&&INV.purchases)||[]).filter(p=>+p.supplierId===pid).forEach(p=>{ if(!inP(p.key)) return; const sg = p.docType==='return' ? -1 : 1;
    invItemsOf(p.id).forEach(i=>rows.push({ k:p.key, kind:p.docType==='return' ? 'برگشت از خرید' : 'خرید', no:p.docNo, what: i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : catShort((finCat(i.catId)||{}).name||'هزینه'), qty:sg*Math.abs(i.qty||0), amt:sg*invGross(i), open:`openInvPurchase(${p.id})` })); });
  (FIN.txns||[]).filter(t=>+t.personId===pid && t.kind!=='transfer' && inP(t.key)).forEach(t=>rows.push({ k:t.key, kind:t.kind==='receipt' ? 'دریافت' : 'پرداخت', no:t.docNo, what:finSubject(t), qty:'', amt:t.kind==='payment' ? -t.amount : t.amount, open:`openFinTxn(${t.id})` }));
  rows.sort((a, b)=>b.k - a.k);
  const cols = [
    { id:'date', label:'تاریخ', width:96, range:'date', sort:r=>r.k, text:r=>rptDate(r.k), cell:r=>`<span class="num">${rptDate(r.k)}</span>` },
    { id:'kind', label:'نوع', width:110, filter:true, sort:r=>r.kind, text:r=>r.kind, cell:r=>r.kind },
    { id:'no', label:'شماره', width:70, sort:r=>+r.no||0, text:r=>String(r.no||''), cell:r=>`<span class="num">${faDigits(r.no||'')}</span>` },
    { id:'what', label:'کالا / بابت', align:'right', keepDigits:true, filter:true, sort:r=>r.what, text:r=>r.what, cell:r=>r.what },
    { id:'qty', label:'تعداد', width:80, sort:r=>+r.qty||0, text:r=>String(r.qty), cell:r=>r.qty==='' ? '' : `<span class="num">${fmtNum(r.qty)}</span>` },
    rptMoneyCol('amt', 'مبلغ', r=>r.amt),
  ];
  return rptShell('مرور شخص — ' + (c ? personLabel(c) : ''), `${dentikTable('rptPersonItems', { cols, list:rows, totals:true, paging:true, select:true, emptyText:'در این بازه سابقه‌ای نیست', rowClick:r=>r.open })}`, rptBack('بازگشت به مرور اشخاص'));
}
