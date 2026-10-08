/* ======================= NAV / SHELL ======================= */
const NAV_CUSTOMERS = [['persons','اشخاص',ICO.people], ['products','محصولات',ICO.funnel], ['sales','فروش',ICO.report], ['ads','تبلیغات',ICO.funnel], ['customers','کانال‌های بازاریابی',ICO.edit], ['customerReports','گزارش بازاریابی و فروش',ICO.funnel]];
const NAV_MEETINGS = [['meetings','صورتجلسات',ICO.activity], ['activities','فرایندها',ICO.activity], ['okr','اهداف',ICO.target], ['meetingActionsAdmin','تسک‌ها',ICO.report]];

function navLinks(items){
  return items.map(([p,label,icon])=>`<a class="nav-item ${state.page===p?'active':''}" href="#/${p}" onclick="event.preventDefault();nav('${p}')">${icon}${label}</a>`).join('');
}
function navGroup(key, label, items){
  if(!items.length) return '';
  return `
  <div class="nav-group-head ${state.navOpen[key]?'open':''}" onclick="toggleNavSection('${key}')">
    <span>${label}</span><span class="chev">›</span>
  </div>
  ${state.navOpen[key] ? `<div class="nav-group-items">${navLinks(items)}</div>` : ''}
  `;
}
const NAV_MAIN = [
  ['myMeetingActions','داشبورد',ICO.dash, ()=>hasPerm('myMeetingActions')],
  ['meetingActionsAdmin','تسک‌ها',ICO.checkmark, ()=>hasPerm('meetingActionsAdmin')],
  ['activities','فرایندها',ICO.activity, ()=>hasPerm('activities')],
  ['meetings','جلسات',ICO.doc, ()=>hasPerm('meetings')],
  ['okr','اهداف',ICO.target, ()=>hasPerm('okr')],
  ['brandingSegmentation','برندینگ',ICO.people, ()=>hasPerm('brandingSegmentation')],
  ['marketingHub','بازاریابی',ICO.funnel, ()=>hasAnyPerm(['ads','campaigns','customers','customerReports'])],
  ['marketingLab','بازاریابی (آزمایشی)',ICO.funnel, ()=>hasPerm('marketingLab')],
  ['salesHub','فروش',ICO.report, ()=>hasAnyPerm(['persons','products','sales'])],
  ['services','خدمات',ICO.support, ()=>hasPerm('services')],
  ['finance','مالی',ICO.wallet, ()=>hasPerm('finance')],
  ['purchasing','خرید و انبار',ICO.box, ()=>hasPerm('purchasing')],
  ['feedbackAdmin','نرم‌افزار',ICO.dots, ()=>hasPerm('feedbackAdmin')],
  ['settingsHub','تنظیمات',ICO.settings, ()=>hasAnyPerm(['users','roles','businessUnits','mktChannelsAdmin','adTypesSettings','settingsCalendar','activityAudit','tablesSettings','menuSettings'])],
];

/* ======================= مالی: دریافت و پرداخت، حساب‌ها، بودجه =======================
   کاربر فقط «دریافت / پرداخت / انتقال» ثبت می‌کند؛ سند دوطرفهٔ هر تراکنشِ انجام‌شده از finJournal ساخته می‌شود.
   - وضعیت سه‌حالتهٔ استاندارد: انجام‌نشده = برنامه‌ریزی‌شده، در حال انجام = در جریان (مثلاً چک وصول‌نشده)، انجام‌شده = واقعی.
     موجودی حساب‌ها و «واقعی» بودجه فقط از انجام‌شده‌ها؛ بقیه «تعهدشده» حساب می‌شوند.
   - واحدها: کاربری که «همهٔ واحدها» ندارد فقط حساب‌ها، اسناد و بودجهٔ واحد خودش (واحد پروفایل کاربر) را می‌بیند؛ api.php هم همین را اعمال می‌کند.
   - بودجه: سال × ماه × سرفصل × واحد. هزینه برای هر واحد، درآمد در سطح کل شرکت (unitId = 0).
     کنترل: بودجهٔ انباشته از ابتدای سال تا پایان ماهِ پرداخت − (انجام‌شده + تعهدشده). سرفصل «کنترلی» اجازهٔ عبور نمی‌دهد.
   - فاکتور فروش = طلب از مشتری (بدهکار ۱۱۳۰ / بستانکار فروش ۴۱۱۰ + مالیات ۲۳۱۰)؛ دریافتِ متصل به فاکتور آن را تسویه می‌کند. */
let FIN = { loaded:false, loading:false, ready:true, myUnit:0, allUnits:false, accounts:[], cats:[], txns:[], budgets:[], settings:{} };
let FIN_VAT = null;
const FIN_KINDS = [['receipt','دریافت'],['payment','پرداخت'],['transfer','انتقال']];
const FIN_METHODS = [['transfer','انتقال / کارت به کارت'],['card','کارتخوان'],['cash','نقد'],['cheque','چک']];
const FIN_ACC_KINDS = [['bank','بانک'],['cash','صندوق'],['petty','تنخواه']];
const FIN_CAT_TYPES = [['expense','هزینه'],['income','درآمد'],['balance','ترازنامه‌ای (آورده، وام، پیش‌پرداخت)']];
const finCan = k => can('finance', k);
function finMapCats(rows){ return (rows||[]).map(c=>({ id:+c.id, parentId: c.parent_id? +c.parent_id : 0, name:c.name||'', type:c.type||'expense', code:c.code||'', ctrl:+c.ctrl===1, sys:c.sys||'', active:+c.active!==0, sortOrder:+c.sort_order||0 })); }
async function loadFinData(){
  try{
    const d = await api('fin_data');
    FIN.ready = d.ready!==false; FIN.myUnit = +d.myUnit||0; FIN.allUnits = !!d.allUnits;
    FIN.accounts = (d.accounts||[]).map(a=>({ id:+a.id, name:a.name||'', kind:a.kind||'bank', unitId: a.unit_id? +a.unit_id : 0, accountNo:a.account_no||'', opening:+a.opening_balance||0, active:+a.active!==0, sortOrder:+a.sort_order||0 }));
    FIN.cats = finMapCats(d.categories);
    FIN.txns = digitsIn(d.transactions||[]).map(t=>({ id:+t.id, docNo:+t.doc_no||0, kind:t.kind, year:t.year, month:t.month, day:t.day, key:+t.date_key||0, amount:+t.amount||0,
      accountId: t.account_id? +t.account_id : 0, toAccountId: t.to_account_id? +t.to_account_id : 0, personId: t.person_id? +t.person_id : 0, catId: t.category_id? +t.category_id : 0,
      unitId: t.unit_id? +t.unit_id : 0, saleId: t.sale_id? +t.sale_id : 0, purchaseId: t.purchase_id? +t.purchase_id : 0, method:t.method||'transfer', refNo:t.ref_no||'', chequeNo:t.cheque_no||'',
      dueYear:t.due_year||'', dueMonth:t.due_month||'', dueDay:t.due_day||'', status:status3(t.status), note:t.note||'', filePath:t.file_path||'', fileName:t.file_name||'',
      reconciled:+t.reconciled===1, createdBy: t.created_by? String(t.created_by) : '', createdAt:t.created_at||'' }));
    FIN.budgets = digitsIn(d.budgets||[]).map(b=>({ year:b.year, month:+b.month, catId:+b.category_id, unitId:+b.unit_id||0, amount:+b.amount||0 }));
    FIN.settings = d.settings || {};
    if(FIN.settings.vatRate!==undefined) FIN_VAT = +FIN.settings.vatRate||0;
  }catch(e){ FIN.ready = false; }
  FIN.loaded = true;
}
function finEnsure(){
  if(!FIN.loaded && !FIN.loading){ FIN.loading = true; loadFinData().then(()=>{ FIN.loading = false; render(); }); }
  invEnsure();
}
async function loadFinVat(){ if(FIN_VAT!==null) return; try{ const r = await api('fin_vat_get'); FIN_VAT = r && r.vatRate!==null ? +r.vatRate : 0; }catch(e){ FIN_VAT = 0; } }

/* ---- پایه ---- */
const finKey = (y, m, d) => parseFa(y)*10000 + (MONTHS.indexOf(m)+1)*100 + parseFa(d);
const finMonthOf = t => Math.floor((t.key%10000)/100);
const finAcc = id => FIN.accounts.find(a=>a.id===+id);
const finCat = id => FIN.cats.find(c=>c.id===+id);
const finUnitName = id => (BUSINESS_UNITS.find(u=>+u.id===+id)||{}).name || '';
const finDone = t => t.status==='done';
const finKindLabel = k => mkLabel(FIN_KINDS, k);
function finMyUnitId(){
  if(FIN.myUnit) return FIN.myUnit;
  const u = state.authUser && BUSINESS_UNITS.find(b=>b.name===state.authUser.department);
  return u ? +u.id : 0;
}
/* واحدِ انتخاب‌شده در صفحه: 0 = همهٔ واحدها (فقط برای کسی که دسترسی همهٔ واحدها دارد) */
function finScopeUnit(){ return FIN.allUnits ? (+state.finUnit||0) : finMyUnitId(); }
function finAccountsInScope(){ const u = finScopeUnit(); return FIN.accounts.filter(a=>!u || a.unitId===u); }
function finTxnsInScope(){
  const u = finScopeUnit(); if(!u) return FIN.txns;
  return FIN.txns.filter(t=>t.unitId===u || (t.kind==='transfer' && [t.accountId, t.toAccountId].some(id=>(finAcc(id)||{}).unitId===u)));
}
function finAccLabel(a){ return a ? `${a.name}${FIN.allUnits && a.unitId ? ` (${finUnitName(a.unitId)})` : ''}` : '—'; }
function finAccBalance(id, uptoKey){
  const a = finAcc(id); let b = a ? a.opening : 0;
  FIN.txns.forEach(t=>{
    if(!finDone(t) || (uptoKey && t.key>uptoKey)) return;
    if(t.kind==='receipt' && t.accountId===id) b += t.amount;
    else if(t.kind==='payment' && t.accountId===id) b -= t.amount;
    else if(t.kind==='transfer'){ if(t.accountId===id) b -= t.amount; if(t.toAccountId===id) b += t.amount; }
  });
  return b;
}
/* فاکتور: مبلغ دریافت‌شده (انجام‌شده) و در جریان */
function finSalePaid(saleId, exceptId){ return FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+saleId && finDone(t) && t.id!==exceptId).reduce((s,t)=>s+t.amount, 0); }
function finSaleOpen(saleId, exceptId){ return FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+saleId && !finDone(t) && t.id!==exceptId).reduce((s,t)=>s+t.amount, 0); }
/* مانده‌حساب شخص: + = بدهکار (طلب ما)، − = بستانکار */
function finPersonBalance(pid){
  let b = SALES.filter(s=>+s.customerId===+pid).reduce((s,x)=>s+saleTotal(x.id), 0);
  b -= INV.purchases.filter(p=>p.supplierId===+pid).reduce((s,p)=>s+invPurchaseTotal(p.id), 0);
  FIN.txns.forEach(t=>{
    if(!finDone(t) || t.personId!==+pid) return;
    if(t.kind==='receipt' && !t.catId) b -= t.amount;
    if(t.kind==='payment' && !t.catId) b += t.amount;
  });
  return b;
}
/* درآمد فروش یک فاکتور = مبلغ پس از تخفیف، بدون مالیات (مالیات بدهی است، نه درآمد) */
function finSaleRevenue(s){ const m = saleSums(saleItemsFor(s.id), saleCfgOf(s)); return m.gross - m.disc; }
function finCatCode(c){ return c ? (c.code || (c.type==='income' ? '4900' : c.type==='expense' ? '6900' : c.type==='purchase' ? '1150' : '1990')) : ''; }
/* سند حسابداری دوطرفهٔ یک تراکنش */
function finJournal(t){
  const acc = id => ({ code:'1110', name:`موجودی نقد و بانک — ${(finAcc(id)||{}).name||'؟'}` });
  const pname = (CUSTOMERS.find(c=>c.id===t.personId)||{}).name || '';
  const cat = () => { const c = finCat(t.catId); return { code:finCatCode(c), name: c ? c.name : '؟' }; };
  const L = [], dr = x => L.push({ ...x, debit:t.amount, credit:0 }), cr = x => L.push({ ...x, debit:0, credit:t.amount });
  if(t.kind==='transfer'){ dr(acc(t.toAccountId)); cr(acc(t.accountId)); }
  else if(t.kind==='receipt'){ dr(acc(t.accountId)); cr(t.catId ? cat() : { code:'1130', name:`حساب‌های دریافتنی — ${pname}` }); }
  else { dr(t.catId ? cat() : { code:'2110', name:`حساب‌های پرداختنی — ${pname}` }); cr(acc(t.accountId)); }
  return L;
}
/* سرفصل‌ها به ترتیب درختی: [{c, depth}] */
function finCatTree(types, onlyActive){
  const list = FIN.cats.filter(c=>types.includes(c.type) && (!onlyActive || c.active)).sort((a,b)=>a.sortOrder-b.sortOrder || a.id-b.id);
  const out = [];
  list.filter(c=>!c.parentId || !list.some(p=>p.id===c.parentId)).forEach(c=>{ out.push({ c, depth:0 }); list.filter(k=>k.parentId===c.id).forEach(k=>out.push({ c:k, depth:1 })); });
  return out;
}
function finSubject(t){
  if(t.kind==='transfer') return 'انتقال بین حساب‌ها';
  const c = finCat(t.catId);
  if(c) return c.name;
  if(t.saleId){ const s = SALES.find(x=>+x.id===t.saleId); return s ? `تسویهٔ فاکتور ${faDigits(saleNo(s))}` : 'تسویهٔ فاکتور'; }
  if(t.purchaseId){ const p = invPurchase(t.purchaseId); return p ? `تسویهٔ خرید ${faDigits(p.docNo)}` : 'تسویهٔ فاکتور خرید'; }
  return t.kind==='receipt' ? 'دریافت از طرف حساب' : 'پرداخت به طرف حساب';
}
function finKindBadge(k){ return `<span class="fin-kind fin-k-${k}">${finKindLabel(k)}</span>`; }
function finAmountHtml(t){
  const sign = t.kind==='receipt' ? '+' : t.kind==='payment' ? '−' : '';
  return `<span class="num fin-amt fin-a-${t.kind}">${sign}${fmtNum(t.amount)}</span>`;
}
function finPeriod(){
  if(!state.finRangeMode){
    const t = getCurrentPersianYMD();
    state.finRangeMode = 'year';
    state.finDateFrom = {year:t.year, month:MONTHS[0], day:'۱'};
    state.finDateTo = {year:t.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const f = state.finDateFrom, t = state.finDateTo;
  return { a: f ? finKey(f.year, f.month, f.day) : 0, b: t ? finKey(t.year, t.month, t.day) : 1e9 };
}
function finLockKey(){ const s = FIN.settings; return s.lockYear ? finKey(faDigits(s.lockYear), s.lockMonth, faDigits(s.lockDay||'0')) : 0; }

/* ---- بودجه ---- */
function finBudgetSum(catId, unitId, year, m1, m2){
  return FIN.budgets.filter(b=>b.catId===catId && b.year===year && b.month>=m1 && b.month<=m2 && (unitId===null ? true : b.unitId===unitId)).reduce((s,b)=>s+b.amount, 0);
}
function finBudgetCell(catId, unitId, year, m){ const b = FIN.budgets.find(x=>x.catId===catId && x.unitId===unitId && x.year===year && x.month===m); return b ? b.amount : 0; }
/* واقعیِ یک سرفصل در یک ماه: { done, open } — unitId null = همهٔ واحدها */
function finActual(c, unitId, year, m1, m2){
  const r = { done:0, open:0 };
  if(c.sys==='sales'){
    if(unitId) return r;
    SALES.forEach(s=>{ if(s.year!==year) return; const m = MONTHS.indexOf(s.month)+1; if(m>=m1 && m<=m2) r.done += finSaleRevenue(s); });
  }
  if(c.type==='expense' || c.type==='purchase'){
    INV.purchases.forEach(p=>{
      if(p.year!==year || (unitId && p.unitId!==unitId)) return;
      const m = Math.floor((p.key%10000)/100); if(m<m1 || m>m2) return;
      invItemsOf(p.id).forEach(i=>{ if(c.type==='purchase' ? i.kind==='stock' : (i.kind==='expense' && i.catId===c.id)) r.done += invLineNet(i); });
    });
    if(c.type==='purchase') return r;
  }
  const kind = c.type==='income' ? 'receipt' : 'payment';
  FIN.txns.forEach(t=>{
    if(t.kind!==kind || t.catId!==c.id || t.year!==year || (unitId && t.unitId!==unitId)) return;
    const m = finMonthOf(t); if(m<m1 || m>m2) return;
    if(finDone(t)) r.done += t.amount; else r.open += t.amount;
  });
  return r;
}
/* وضعیت بودجه برای فرم پرداخت (انباشته تا پایان ماهِ پرداخت) */
function finBudgetStatus(catId, unitId, year, m, exceptId, exceptPurchaseId){
  const c = finCat(catId);
  if(!c || !['expense','purchase'].includes(c.type) || !unitId || !FIN.budgets.some(b=>b.catId===catId && b.unitId===unitId && b.year===year)) return null;
  const budget = finBudgetSum(catId, unitId, year, 1, m);
  let done = 0, open = 0;
  FIN.txns.forEach(t=>{ if(t.kind!=='payment' || t.catId!==catId || t.unitId!==unitId || t.year!==year || finMonthOf(t)>m || t.id===exceptId) return; if(finDone(t)) done += t.amount; else open += t.amount; });
  INV.purchases.forEach(p=>{ if(p.id===exceptPurchaseId || p.unitId!==unitId || p.year!==year || Math.floor((p.key%10000)/100)>m) return;
    invItemsOf(p.id).forEach(i=>{ if(c.type==='purchase' ? i.kind==='stock' : (i.kind==='expense' && i.catId===catId)) done += invLineNet(i); }); });
  return { cat:c, budget, done, open, left: budget - done - open };
}
function finPctClass(p){ return p>1 ? 'over' : p>=.9 ? 'warn' : 'ok'; }

/* ======================= صفحه ======================= */
function setFinTab(t){ state.finTab = t; render(); }
function finTabsList(){
  return [['txns','دریافت و پرداخت'],['cheques','چک‌ها'],['accounts','حساب‌ها'],['budget','بودجه'],['reports','گزارش‌ها'],['settings','تنظیمات']]
    .filter(([k])=> k==='settings' ? finCan('settings') : k==='reports' ? FIN.allUnits : true);
}
function pageFinance(){
  finEnsure();
  if(FIN.loaded && !SALES.length && !state.finSalesLoaded){ state.finSalesLoaded = true; Promise.all([loadSales(), loadCustomers()]).then(render); }
  const tabs = finTabsList();
  let tab = state.finTab; if(!tabs.find(t=>t[0]===tab)) tab = 'txns';
  const sub = { txns:finTxnsHtml, cheques:finChequesHtml, accounts:finAccountsHtml, budget:finBudgetHtml, reports:finReportsHtml, settings:finSettingsHtml }[tab];
  const u = !FIN.allUnits && finMyUnitId() ? ` — ${finUnitName(finMyUnitId())}` : '';
  return hubRender('مالی'+u, stdTabsHtml(tabs, tab, 'setFinTab'), ()=> !FIN.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات مالی…</div>` }) : sub());
}
function finNotes(){
  if(!FIN.ready) return `<div class="tf-note" style="margin-bottom:14px">جدول‌های مالی هنوز در دیتابیس ساخته نشده‌اند — فایل <b>add_finance.sql</b> را اجرا کنید.</div>`;
  if(!FIN.allUnits && !finMyUnitId()) return `<div class="tf-note" style="margin-bottom:14px">واحد شما در پروفایل کاربری مشخص نیست؛ مدیر سیستم باید در «کاربرها» واحد شما را تعیین کند تا حساب‌ها و بودجهٔ واحدتان را ببینید.</div>`;
  return '';
}
function finUnitPicker(allLabel){
  if(!FIN.allUnits) return '';
  return pgSelectHtml('finUnit', [['', allLabel||'همهٔ واحدها'], ...BUSINESS_UNITS.map(u=>[String(u.id), u.name])], state.finUnit||'', "state.finUnit='%V%';render()");
}

/* ---- دریافت و پرداخت ---- */
function finTxnsHtml(){
  const P = finPeriod();
  const scope = finTxnsInScope();
  const list = scope.filter(t=>t.key>=P.a && t.key<=P.b);
  const cash = finAccountsInScope().reduce((s,a)=>s+finAccBalance(a.id), 0);
  const sumOf = (kind, done) => list.filter(t=>t.kind===kind && finDone(t)===done).reduce((s,t)=>s+t.amount, 0);
  const openIn = sumOf('receipt', false), openOut = sumOf('payment', false);
  const tiles = [
    dbKpi('موجودی نقد و بانک', fmtToman(cash), `${fmtNum(finAccountsInScope().length)} حساب`, 'موجودی امروزِ حساب‌ها (فقط اسناد انجام‌شده)'),
    dbKpi('دریافت', fmtToman(sumOf('receipt', true)), openIn ? `در جریان: ${fmtToman(openIn)}` : '', 'دریافت‌های انجام‌شدهٔ دوره'),
    dbKpi('پرداخت', fmtToman(sumOf('payment', true)), openOut ? `در جریان: ${fmtToman(openOut)}` : '', 'پرداخت‌های انجام‌شدهٔ دوره'),
    dbKpi('خالص', fmtToman(sumOf('receipt', true) - sumOf('payment', true)), '', 'دریافت − پرداخت (انجام‌شده)'),
  ];
  const party = t => t.personId ? ((CUSTOMERS.find(c=>c.id===t.personId)||{}).name||'') : '';
  const accTxt = t => t.kind==='transfer' ? `${(finAcc(t.accountId)||{}).name||'—'} ← ${(finAcc(t.toAccountId)||{}).name||'—'}` : ((finAcc(t.accountId)||{}).name||'—');
  const cols = [
    { id:'no', label:'شماره', width:64, sort:t=>t.docNo, cell:t=>faDigits(t.docNo) },
    { id:'date', label:'تاریخ', width:96, sort:t=>t.key*100000+t.id, cell:t=>fmtDateShort(t.day, t.month, t.year) },
    { id:'kind', label:'نوع', width:80, filter:'select', options:[['all','همهٔ انواع'], ...FIN_KINDS], match:(t,v)=>t.kind===v, cell:t=>finKindBadge(t.kind) },
    { id:'party', label:'طرف حساب', align:'right', keepDigits:true, sort:party, filter:true, text:party, cell:t=>t.personId ? customerLinkHtml(t.personId) : '—' },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:finSubject, cell:t=>`${finSubject(t)}${t.note? `<span class="fin-sub">${String(t.note).replace(/</g,'&lt;')}</span>` : ''}` },
    ...(FIN.allUnits ? [{ id:'unit', label:'واحد', filter:true, text:t=>finUnitName(t.unitId), cell:t=>finUnitName(t.unitId)||'—' }] : []),
    { id:'account', label:'حساب', keepDigits:true, filter:true, text:accTxt, cell:accTxt },
    { id:'method', label:'روش', filter:true, text:t=>mkLabel(FIN_METHODS, t.method), cell:t=>`${mkLabel(FIN_METHODS, t.method)}${t.method==='cheque' && t.dueYear ? `<span class="fin-sub">سررسید ${fmtDateShort(t.dueDay, t.dueMonth, t.dueYear)}</span>` : ''}` },
    { id:'amount', label:'مبلغ (تومان)', sort:t=>t.amount, cell:finAmountHtml,
      total:L=>{ const n = L.reduce((s,t)=>s + (t.kind==='receipt' ? t.amount : t.kind==='payment' ? -t.amount : 0), 0); return `<span class="num fin-amt ${n<0?'fin-a-payment':'fin-a-receipt'}">${n<0?'−':''}${fmtNum(Math.abs(n))}</span>`; } },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همهٔ وضعیت‌ها'], ...Object.entries(ACTION_STATUS_LABEL)], match:(t,v)=>t.status===v, cell:t=>statusBadge3(t.status) },
  ];
  return pageShell({ title:'دریافت و پرداخت', tableKey:'finTxns', tools:`${finUnitPicker()}${dateFilterDropdownHtml('fin')}${dtToolsHtml('finTxns', cols)}${finCan('record')? `<button class="btn" onclick="openFinTxn('new','payment')">+ ثبت دریافت یا پرداخت</button>` : ''}`,
    body:`${finNotes()}<div class="db-kpis mk-kpis" style="margin-bottom:14px">${tiles.join('')}</div>
    ${dentikTable('finTxns', { cols, list, totals:true, emptyText:'در این دوره دریافت یا پرداختی ثبت نشده', rowClick:t=>`openFinTxn(${t.id})` })}` });
}

/* ---- فرم دریافت / پرداخت / انتقال ---- */
function openFinTxn(id, kind, pre){
  const t = id==='new' ? null : FIN.txns.find(x=>x.id===+id);
  if(id!=='new' && !t){ if(!FIN.loaded){ finEnsure(); } return; }
  sfForgetInputs('closeFinTxn');
  pre = pre || {};
  state.finTxnForm = t ? t.id : 'new';
  state.finTxnKind = t ? t.kind : (kind||'payment');
  state.finTxnStatus = t ? t.status : (pre.status||'done');
  state.finTxnPerson = t ? t.personId : (pre.personId||0);
  state.finTxnSale = t ? t.saleId : (pre.saleId||0);
  state.finTxnPurchase = t ? t.purchaseId : (pre.purchaseId||0);
  state.finTxnFile = t && t.filePath ? { path:t.filePath, name:t.fileName } : null;
  state.finTxnPre = pre;
  if(!FIN.loaded){ finEnsure(); }
  render();
  if(!t) setTimeout(()=>{ const el = document.getElementById('ft-amount'); if(el && !el.value) el.focus(); }, 30);
}
function closeFinTxn(){ state.finTxnForm = null; state.finTxnPre = null; state.finTxnFile = null; render(); }
function finTxnHarvest(){ const el = document.getElementById('cc-fin-id'); if(el) state.finTxnPerson = +el.value||0; const s = document.getElementById('ft-sale'); if(s) state.finTxnSale = +s.value||0; const p = document.getElementById('ft-pur'); if(p) state.finTxnPurchase = +p.value||0; }
function setFinTxnKind(k){ finTxnHarvest(); state.finTxnKind = k; if(k!=='receipt') state.finTxnSale = 0; if(k!=='payment') state.finTxnPurchase = 0; SF_DIRTY.closeFinTxn = true; render(); }
function finTxnRefresh(){ finTxnHarvest(); render(); }
CC_ON_PICK.fin = id => { state.finTxnPerson = +id||0; state.finTxnSale = 0; state.finTxnPurchase = 0; render(); };
function finTxnPickPurchase(el){
  state.finTxnPurchase = +el.value||0;
  const p = invPurchase(state.finTxnPurchase), amt = document.getElementById('ft-amount');
  if(p && amt){ const own = FIN.txns.find(x=>x.id===+state.finTxnForm); const pd = invPaid(p.id); const left = invPurchaseTotal(p.id) - pd.paid - pd.open + (own && own.purchaseId===p.id ? own.amount : 0); if(left>0) amt.value = fmtNum(left); }
  render();
}
function finTxnPickSale(el){
  state.finTxnSale = +el.value||0;
  const s = SALES.find(x=>+x.id===state.finTxnSale);
  const amt = document.getElementById('ft-amount');
  if(s && amt){ const left = saleTotal(s.id) - finSalePaid(s.id, +state.finTxnForm||0) - finSaleOpen(s.id, +state.finTxnForm||0); if(left>0) amt.value = fmtNum(left); }
  render();
}
function finAmountInput(el){
  const v = parseFa(el.value); el.value = v ? fmtNum(v) : '';
  const w = document.getElementById('ft-words'); if(w) w.textContent = v ? faNumWords(v)+' تومان' : '';
}
async function finTxnUpload(el){
  const file = el.files[0]; if(!file) return;
  const fd = new FormData(); fd.append('file', file);
  try{
    const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd });
    const data = await res.json();
    if(!res.ok) throw new Error(data.error || 'خطا در آپلود');
    finTxnHarvest(); state.finTxnFile = { path:data.path, name:data.name }; SF_DIRTY.closeFinTxn = true; render();
  }catch(e){ showToast(e.message||'خطا در آپلود فایل'); }
}
function finTxnRemoveFile(){ finTxnHarvest(); state.finTxnFile = null; SF_DIRTY.closeFinTxn = true; render(); }
function finTxnCanEdit(t){
  if(!t) return finCan('record');
  if(finLockKey() && t.key<=finLockKey()) return false;
  return finCan('edit') || (finCan('record') && state.authUser && t.createdBy===String(state.authUser.id));
}
function finBudgetBarHtml(st, amount){
  if(!st) return '';
  const used = st.done + st.open + (amount||0), p = st.budget ? used/st.budget : (used ? 2 : 0);
  const after = st.left - (amount||0);
  const block = after<0 && st.cat.ctrl && !finCan('overbudget');
  return `<div class="fin-bud ${after<0?'is-over':''}">
    <div class="fin-bud-h"><span>بودجهٔ «${st.cat.name}»${FIN.allUnits? ` — ${finUnitName(+((document.getElementById('ft-unit')||{}).value)||finScopeUnit())}` : ''} تا پایان این ماه</span><b class="num">${fmtNum(Math.max(0, st.left))} <small>مانده از ${fmtNum(st.budget)}</small></b></div>
    <div class="fin-bar"><i class="${finPctClass(p)}" style="width:${Math.min(100, Math.round(p*100))}%"></i></div>
    <div class="fin-bud-f">${st.open? `تعهدشده: ${fmtNum(st.open)} — ` : ''}${amount? (after<0 ? `<b>${fmtNum(-after)} تومان بیش از بودجه</b>${block? ' — این سرفصل کنترلی است و پرداخت بیش از بودجه مجاز نیست' : ''}` : `بعد از این پرداخت: ${fmtNum(after)} تومان`) : ''}</div>
  </div>`;
}
function finTxnFormHtml(){
  if(!state.finTxnForm) return '';
  const isEdit = state.finTxnForm!=='new';
  const t = isEdit ? FIN.txns.find(x=>x.id===state.finTxnForm) : null;
  if(isEdit && !t){ state.finTxnForm = null; return ''; }
  const pre = state.finTxnPre || {};
  const ro = !finTxnCanEdit(t);
  const dis = ro ? 'disabled' : '';
  const kind = state.finTxnKind;
  const today = getCurrentPersianYMD();
  const d = t ? { year:t.year, month:t.month, day:t.day } : today;
  const v = id => (document.getElementById(id)||{}).value;
  /* مقدارهای جاری فرم (برای نوار بودجه و فهرست فاکتورها) */
  const curAmount = v('ft-amount')!==undefined ? parseFa(v('ft-amount')) : (t ? t.amount : (pre.amount||0));
  const curAccount = v('ft-account')!==undefined ? +v('ft-account') : (t ? t.accountId : (pre.accountId || (finAccountsInScope().filter(a=>a.active)[0]||{}).id || 0));
  const curCat = v('ft-cat')!==undefined ? +v('ft-cat') : (t ? t.catId : (pre.catId||0));
  const defUnit = t ? t.unitId : (pre.unitId || (FIN.allUnits ? (+state.finUnit || (finAcc(curAccount)||{}).unitId || finMyUnitId()) : finMyUnitId()));
  const curUnit = FIN.allUnits ? (v('ft-unit')!==undefined ? +v('ft-unit') : defUnit) : finMyUnitId();
  const curYear = v('cal-date-year-fintx') || d.year, curMonth = v('cal-date-month-fintx') || d.month;
  const accounts = FIN.accounts.filter(a=>a.active || (t && [t.accountId, t.toAccountId].includes(a.id)));
  const accOpts = list => list.map(a=>[a.id, finAccLabel(a)]);
  const catTypes = kind==='payment' ? ['expense','balance'] : ['income','balance'];
  const catOpts = finCatTree(catTypes, true).filter(x=>x.c.sys!=='sales').map(x=>`<option value="${x.c.id}" ${curCat===x.c.id?'selected':''}>${x.depth? '— ' : ''}${x.c.name}</option>`).join('');
  const person = state.finTxnPerson;
  const sales = person ? SALES.filter(s=>+s.customerId===+person).map(s=>({ s, left: saleTotal(s.id) - finSalePaid(s.id, t? t.id : 0) - finSaleOpen(s.id, t? t.id : 0) })).filter(x=>x.left>0 || +x.s.id===state.finTxnSale) : [];
  const purchases = kind==='payment' && person ? INV.purchases.filter(p=>p.supplierId===+person).map(p=>{ const pd = invPaid(p.id); const own = t && t.purchaseId===p.id ? t.amount : 0;
    return { p, left: invPurchaseTotal(p.id) - pd.paid - pd.open + own }; }).filter(x=>x.left>0 || x.p.id===state.finTxnPurchase) : [];
  const budget = kind==='payment' && curCat ? finBudgetStatus(curCat, curUnit, curYear, MONTHS.indexOf(curMonth)+1, t? t.id : 0, 0) : null;
  const method = v('ft-method')!==undefined ? v('ft-method') : (t ? t.method : 'transfer');
  const pname = person ? ((CUSTOMERS.find(c=>c.id===+person)||{}).name||'') : '';
  const locked = t && finLockKey() && t.key<=finLockKey();
  const body = `
    ${!isEdit || !ro ? `<div class="fin-kindbar"><div class="inv-mode fin-kindsel">${FIN_KINDS.map(([k,l])=>`<button type="button" class="${kind===k?'on':''}" ${dis} onclick="setFinTxnKind('${k}')">${l}</button>`).join('')}</div></div>` : ''}
    ${locked? `<div class="tf-note">این سند در دورهٔ قفل‌شده است و قابل تغییر نیست.</div>` : ''}
    <div class="sf-row">
      <div class="field"><label>مبلغ (تومان)</label><input id="ft-amount" class="num fin-amount-in" inputmode="numeric" placeholder="۰" ${dis} value="${curAmount? fmtNum(curAmount) : ''}" oninput="finAmountInput(this)" onchange="finTxnRefresh()"/>
        <div class="de-hint" id="ft-words">${curAmount? faNumWords(curAmount)+' تومان' : ''}</div></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('fintx', d.year, d.month, d.day)}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>${kind==='receipt' ? 'واریز به حساب' : kind==='payment' ? 'پرداخت از حساب' : 'از حساب'}</label>${mkSelectHtml('ft-account', accOpts(accounts), curAccount, 'انتخاب حساب', `${dis} onchange="finTxnRefresh()"`)}</div>
      ${kind==='transfer' ? `<div class="field"><label>به حساب</label>${mkSelectHtml('ft-to', accOpts(accounts.filter(a=>a.id!==curAccount)), t ? t.toAccountId : '', 'انتخاب حساب', dis)}</div>`
        : (FIN.allUnits ? `<div class="field"><label>واحد</label>${mkSelectHtml('ft-unit', BUSINESS_UNITS.map(u=>[u.id, u.name]), curUnit, 'انتخاب واحد', `${dis} onchange="finTxnRefresh()"`)}</div>`
          : `<div class="field"><label>واحد</label><div class="tf-static">${finUnitName(finMyUnitId())||'—'}</div></div>`)}
    </div>
    ${kind!=='transfer' ? `
    <div class="sf-row">
      <div class="field"><label>${kind==='receipt' ? 'دریافت از' : 'پرداخت به'} (طرف حساب)</label>${ro ? `<div class="tf-static">${person? customerLinkHtml(person) : '—'}</div>` : customerComboHtml('fin', person||'')}</div>
      ${kind==='receipt' && sales.length ? `<div class="field"><label>بابت فاکتور</label><select id="ft-sale" ${dis} onchange="finTxnPickSale(this)"><option value="">بدون فاکتور</option>${sales.map(x=>`<option value="${x.s.id}" ${+x.s.id===state.finTxnSale?'selected':''}>فاکتور ${faDigits(saleNo(x.s))} — ${fmtDateShort(x.s.day, x.s.month, x.s.year)} — مانده ${fmtNum(Math.max(0, x.left))}</option>`).join('')}</select></div>` : ''}
      ${kind==='payment' && purchases.length ? `<div class="field"><label>بابت فاکتور خرید</label><select id="ft-pur" ${dis} onchange="finTxnPickPurchase(this)"><option value="">بدون فاکتور</option>${purchases.map(x=>`<option value="${x.p.id}" ${x.p.id===state.finTxnPurchase?'selected':''}>خرید ${faDigits(x.p.docNo)} — ${fmtDateShort(x.p.day, x.p.month, x.p.year)} — مانده ${fmtNum(Math.max(0, x.left))}</option>`).join('')}</select></div>` : ''}
      ${!(kind==='receipt' && state.finTxnSale) && !(kind==='payment' && state.finTxnPurchase) ? `<div class="field"><label>بابت (سرفصل)</label><select id="ft-cat" ${dis} onchange="finTxnRefresh()"><option value="">${person ? (kind==='receipt' ? 'دریافت از طرف حساب (تسویه / پیش‌دریافت)' : 'پرداخت به طرف حساب (تسویه / پیش‌پرداخت)') : 'انتخاب سرفصل'}</option>${catOpts}</select></div>` : ''}
    </div>
    ${finBudgetBarHtml(budget, curAmount)}` : ''}
    <div class="sf-row">
      <div class="field"><label>روش</label><select id="ft-method" ${dis} onchange="finTxnRefresh()">${FIN_METHODS.map(([k,l])=>`<option value="${k}" ${method===k?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>شمارهٔ پیگیری</label>${latinNumInputHtml('ft-ref', t ? t.refNo : '', 'text')}</div>
    </div>
    ${method==='cheque' ? `<div class="sf-row">
      <div class="field"><label>شمارهٔ چک</label>${latinNumInputHtml('ft-cheque', t ? t.chequeNo : '')}</div>
      <div class="field"><label>سررسید</label>${calendarPopupHtml('finduetx', t && t.dueYear || d.year, t && t.dueMonth || d.month, t ? t.dueDay : '')}</div>
    </div>` : ''}
    <div class="field"><label>شرح</label><textarea id="ft-note" ${dis} rows="2">${t ? String(t.note).replace(/</g,'&lt;') : (pre.note||'')}</textarea></div>
    <div class="sf-row">
      <div class="field"><label>پیوست (رسید / فیش)</label>${state.finTxnFile ? `<div class="tf-static fin-file"><a href="${state.finTxnFile.path}" target="_blank" rel="noopener">${state.finTxnFile.name||'فایل'}</a>${ro? '' : `<button type="button" title="حذف پیوست" onclick="finTxnRemoveFile()">×</button>`}</div>` : (ro ? '<div class="tf-static">—</div>' : `<input type="file" onchange="finTxnUpload(this)"/>`)}</div>
      <div class="field"><label>تطبیق بانکی</label><label class="fin-check"><input type="checkbox" id="ft-rec" ${dis} ${t && t.reconciled ? 'checked' : ''}/> با صورت‌حساب بانک تطبیق داده شد</label></div>
    </div>
    ${t && finDone(t) ? `<div class="field" data-print="سند حسابداری"><label>سند حسابداری</label><table class="fin-jr"><thead><tr><th>کد</th><th>حساب</th><th>بدهکار</th><th>بستانکار</th></tr></thead><tbody>
      ${finJournal(t).map(l=>`<tr><td class="num">${faDigits(l.code)}</td><td>${l.name}</td><td class="num">${l.debit? fmtNum(l.debit) : ''}</td><td class="num">${l.credit? fmtNum(l.credit) : ''}</td></tr>`).join('')}</tbody></table></div>`
      : (t ? `<div class="de-hint">سند حسابداری پس از «انجام‌شده» صادر می‌شود.</div>` : '')}`;
  return stdFormHtml({ entity: isEdit ? `${finKindLabel(t.kind)} ${faDigits(t.docNo)}` : finKindLabel(kind), isEdit, name: isEdit ? (pname || finSubject(t)) : '', width:620, readOnly:ro,
    status:{ value:state.finTxnStatus, onchange:`finTxnHarvest();state.finTxnStatus=this.value;SF_DIRTY.closeFinTxn=true;render()` },
    onSave: ro ? null : 'saveFinTxn()', onClose:'closeFinTxn', onDelete: isEdit && !ro ? `deleteFinTxn(${t.id})` : null, body });
}
async function saveFinTxn(){
  finTxnHarvest();
  const v = id => (document.getElementById(id)||{}).value || '';
  const kind = state.finTxnKind, isEdit = state.finTxnForm!=='new';
  const amount = parseFa(v('ft-amount'));
  if(!(amount>0)){ alert('مبلغ را وارد کنید.'); return; }
  const day = v('cal-date-day-fintx'); if(!day){ alert('تاریخ را انتخاب کنید.'); return; }
  if(!v('ft-account')){ alert('حساب را انتخاب کنید.'); return; }
  if(kind==='transfer' && !v('ft-to')){ alert('حساب مقصد را انتخاب کنید.'); return; }
  const catId = kind==='transfer' || (kind==='receipt' && state.finTxnSale) || (kind==='payment' && state.finTxnPurchase) ? '' : v('ft-cat');
  const personId = kind==='transfer' ? '' : (state.finTxnPerson||'');
  if(kind!=='transfer' && !catId && !personId){ alert('«بابت» یا «طرف حساب» را مشخص کنید.'); return; }
  const unitId = kind==='transfer' ? '' : (FIN.allUnits ? v('ft-unit') : finMyUnitId());
  if(kind!=='transfer' && !unitId){ alert('واحد را انتخاب کنید.'); return; }
  const year = v('cal-date-year-fintx'), month = v('cal-date-month-fintx');
  if(kind==='payment' && catId){
    const st = finBudgetStatus(+catId, +unitId, year, MONTHS.indexOf(month)+1, isEdit ? state.finTxnForm : 0, 0);
    if(st && st.left - amount < 0 && st.cat.ctrl && !finCan('overbudget')){ alert(`این پرداخت از بودجهٔ «${st.cat.name}» بیشتر است و این سرفصل کنترلی است.\nمانده بودجه: ${fmtNum(Math.max(0, st.left))} تومان`); return; }
  }
  const body = { kind, amount, year, month, day, accountId:v('ft-account'), toAccountId: kind==='transfer' ? v('ft-to') : '', unitId, categoryId:catId, personId,
    saleId: kind==='receipt' ? (state.finTxnSale||'') : '', purchaseId: kind==='payment' ? (state.finTxnPurchase||'') : '', method:v('ft-method'), refNo:readLatinNum('ft-ref'), chequeNo:readLatinNum('ft-cheque'),
    dueYear: v('ft-method')==='cheque' ? v('cal-date-year-finduetx') : '', dueMonth: v('ft-method')==='cheque' ? v('cal-date-month-finduetx') : '', dueDay: v('ft-method')==='cheque' ? v('cal-date-day-finduetx') : '',
    status: state.finTxnStatus||'done', note:v('ft-note'), filePath: state.finTxnFile ? state.finTxnFile.path : '', fileName: state.finTxnFile ? state.finTxnFile.name : '',
    reconciled: !!(document.getElementById('ft-rec')||{}).checked };
  if(isEdit) body.id = state.finTxnForm;
  try{
    await api('fin_txn_save', {method:'POST', body});
    await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]);
    showToast(isEdit ? 'ذخیره شد' : `${finKindLabel(kind)} ثبت شد`);
    closeFinTxn();
    return true;
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteFinTxn(id){
  if(!confirm('این سند حذف شود؟')) return;
  try{ await api('fin_txn_delete', {method:'POST', body:{id}}); await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]); SF_DIRTY.closeFinTxn = false; closeFinTxn(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- حساب‌ها ---- */
function finAccountsHtml(){
  const list = finAccountsInScope();
  const cols = [
    { id:'name', label:'حساب', align:'right', strong:true, keepDigits:true, sort:a=>a.name, filter:true, text:a=>a.name, cell:a=>`${a.name}${a.active? '' : ' <span class="fin-sub">غیرفعال</span>'}` },
    { id:'kind', label:'نوع', filter:true, text:a=>mkLabel(FIN_ACC_KINDS, a.kind), cell:a=>mkLabel(FIN_ACC_KINDS, a.kind) },
    ...(FIN.allUnits ? [{ id:'unit', label:'واحد', filter:true, text:a=>finUnitName(a.unitId)||'مرکزی', cell:a=>finUnitName(a.unitId)||'مرکزی' }] : []),
    { id:'no', label:'شمارهٔ حساب / کارت', cell:a=>a.accountNo ? `<span class="num">${faDigits(a.accountNo)}</span>` : '—' },
    { id:'opening', label:'مانده اول دوره', sort:a=>a.opening, cell:a=>fmtNum(a.opening) },
    { id:'balance', label:'موجودی (تومان)', sort:a=>finAccBalance(a.id), cell:a=>{ const b = finAccBalance(a.id); return `<span class="num fin-amt ${b<0?'fin-a-payment':''}">${b<0?'−':''}${fmtNum(Math.abs(b))}</span>`; },
      total:L=>fmtNum(L.reduce((s,a)=>s+finAccBalance(a.id), 0)) },
  ];
  return pageShell({ title:'حساب‌ها', tableKey:'finAccounts', tools:`${finUnitPicker()}${dtToolsHtml('finAccounts', cols)}${finCan('settings')? `<button class="btn" onclick="openFinAccount('new')">+ حساب جدید</button>` : ''}`,
    body:`${finNotes()}${dentikTable('finAccounts', { cols, list, totals:true, emptyText:'هنوز حسابی تعریف نشده', rowClick:a=>`openFinAccount(${a.id})` })}` });
}
function openFinAccount(id){ sfForgetInputs('closeFinAccount'); state.finAccForm = id==='new' ? 'new' : +id; render(); }
function closeFinAccount(){ state.finAccForm = null; render(); }
function finAccountFormHtml(){
  if(!state.finAccForm) return '';
  const isEdit = state.finAccForm!=='new';
  const a = isEdit ? finAcc(state.finAccForm) : null;
  if(isEdit && !a){ state.finAccForm = null; return ''; }
  const ro = !finCan('settings'), dis = ro ? 'disabled' : '';
  let ledger = '';
  if(a){
    let run = a.opening;
    const rows = FIN.txns.filter(t=>finDone(t) && (t.accountId===a.id || t.toAccountId===a.id)).slice().sort((x,y)=>x.key-y.key || x.id-y.id).map(t=>{
      const inn = (t.kind==='receipt' || (t.kind==='transfer' && t.toAccountId===a.id)) ? t.amount : 0, out = inn ? 0 : t.amount;
      run += inn - out;
      return { t, inn, out, run };
    }).reverse();
    ledger = `<div class="field" data-print="گردش حساب"><label>گردش حساب</label>${rows.length ? `<div class="fin-ledger"><table class="fin-jr"><thead><tr><th>تاریخ</th><th>شماره</th><th>شرح</th><th>واریز</th><th>برداشت</th><th>مانده</th></tr></thead><tbody>
      ${rows.map(r=>`<tr class="fin-ledger-row" onclick="openFinTxn(${r.t.id})"><td class="num">${fmtDateShort(r.t.day, r.t.month, r.t.year)}</td><td class="num">${faDigits(r.t.docNo)}</td><td>${finSubject(r.t)}${r.t.personId? ' — '+((CUSTOMERS.find(c=>c.id===r.t.personId)||{}).name||'') : ''}</td><td class="num">${r.inn? fmtNum(r.inn) : ''}</td><td class="num">${r.out? fmtNum(r.out) : ''}</td><td class="num">${fmtNum(r.run)}</td></tr>`).join('')}
      <tr><td></td><td></td><td>مانده اول دوره</td><td></td><td></td><td class="num">${fmtNum(a.opening)}</td></tr></tbody></table></div>` : '<div class="de-hint">هنوز گردشی ندارد.</div>'}</div>`;
  }
  return stdFormHtml({ entity:'حساب', isEdit, name: a ? a.name : '', width:620, readOnly:ro, onSave: ro ? null : 'saveFinAccount()', onClose:'closeFinAccount', onDelete: isEdit && !ro ? `deleteFinAccount(${a.id})` : null, body:`
    <div class="sf-row">
      <div class="field"><label>نام حساب</label><input id="fa-name" ${dis} value="${a ? a.name.replace(/"/g,'&quot;') : ''}" placeholder="مثلاً بانک ملت — بازاریابی"/></div>
      <div class="field"><label>نوع</label><select id="fa-kind" ${dis}>${FIN_ACC_KINDS.map(([k,l])=>`<option value="${k}" ${(a ? a.kind : 'bank')===k?'selected':''}>${l}</option>`).join('')}</select></div>
    </div>
    <div class="sf-row">
      <div class="field"><label>واحد صاحب حساب</label>${mkSelectHtml('fa-unit', BUSINESS_UNITS.map(u=>[u.id, u.name]), a ? a.unitId : (+state.finUnit||''), 'مرکزی (کل شرکت)', dis)}</div>
      <div class="field"><label>شمارهٔ حساب / کارت / شبا</label>${latinNumInputHtml('fa-no', a ? a.accountNo : '', 'text')}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>مانده اول دوره (تومان)</label><input id="fa-open" class="num" inputmode="numeric" ${dis} value="${a && a.opening ? fmtNum(a.opening) : ''}" placeholder="۰" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
      ${isEdit ? `<div class="field"><label>وضعیت</label><label class="fin-check"><input type="checkbox" id="fa-active" ${dis} ${a.active?'checked':''}/> فعال (در فرم‌ها قابل انتخاب)</label></div>` : '<div class="field"></div>'}
    </div>
    ${a ? `<div class="fin-accbal">موجودی فعلی: <b class="num">${fmtNum(finAccBalance(a.id))}</b> تومان</div>` : ''}
    ${ledger}` });
}
async function saveFinAccount(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const name = v('fa-name').trim(); if(!name){ alert('نام حساب را وارد کنید.'); return; }
  const body = { name, kind:v('fa-kind'), unitId:v('fa-unit'), accountNo:readLatinNum('fa-no'), opening:parseFa(v('fa-open')) };
  if(state.finAccForm!=='new'){ body.id = state.finAccForm; body.active = !!(document.getElementById('fa-active')||{}).checked; }
  try{ await api('fin_account_save', {method:'POST', body}); await loadFinData(); closeFinAccount(); showToast('ذخیره شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteFinAccount(id){
  if(!confirm('این حساب حذف شود؟')) return;
  try{ await api('fin_account_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closeFinAccount = false; closeFinAccount(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- بودجه ---- */
function setFinBudMode(m){ state.finBudMode = m; render(); }
function finBudgetHtml(){
  const year = state.finBudYear || getCurrentPersianYMD().year;
  const mode = state.finBudMode || 'control';
  const unit = finScopeUnit();
  const showIncome = !unit;
  const canEditExp = finCan('budget') && !!unit, canEditInc = finCan('budget') && FIN.allUnits && !unit;
  const nowM = (()=>{ const t = getCurrentPersianYMD(); return t.year===year ? MONTHS.indexOf(t.month)+1 : (parseFa(year) < parseFa(t.year) ? 12 : 0); })();
  const uFilter = unit || null;
  const mUnit = dbUnit(Math.max(1, ...FIN.budgets.map(b=>b.amount)));
  const rowsOf = type => finCatTree([type], false).filter(x=>x.c.active || FIN.budgets.some(b=>b.catId===x.c.id && b.year===year));
  const budOf = (c, m) => unit ? finBudgetCell(c.id, unit, year, m) : (c.type==='income' ? finBudgetCell(c.id, 0, year, m) : finBudgetSum(c.id, null, year, m, m));
  const head = `<thead><tr><th class="fin-bt-name">سرفصل</th>${MONTHS.map(m=>`<th>${m}</th>`).join('')}<th>جمع سال</th></tr></thead>`;
  const cellIn = (c, m, val, editable) => editable
    ? `<input class="fin-bcell num" inputmode="numeric" placeholder="—" value="${val? fmtNum(val) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="finBudSet(${c.id},${m},this.value,${c.type==='income'?0:unit})"/>`
    : `<span class="num">${val? fmtNum(val) : '—'}</span>`;
  const ctlCell = (bud, act) => {
    const p = bud ? (act.done+act.open)/bud : (act.done+act.open ? 2 : 0);
    const hint = `بودجه: ${fmtNum(bud)} — انجام‌شده: ${fmtNum(act.done)}${act.open? ' — تعهدشده: '+fmtNum(act.open) : ''}${bud? ' — '+Math.round(p*100)+'٪' : ''}`;
    if(!bud && !act.done && !act.open) return '<span class="fin-dim">—</span>';
    return `<div class="fin-cc" data-hint="${faDigits(hint)}"><span class="num">${dbNum(act.done, mUnit)}</span><span class="fin-mini"><i class="${finPctClass(p)}" style="width:${Math.min(100, Math.round(p*100))}%"></i></span></div>`;
  };
  const section = (type, title, editable) => {
    const rows = rowsOf(type);
    if(!rows.length) return '';
    const tot = Array(13).fill(0), tAct = Array(13).fill(0).map(()=>({done:0, open:0}));
    const body = rows.map(({c, depth})=>{
      let sum = 0; const yAct = { done:0, open:0 };
      const cells = MONTHS.map((mn, i)=>{
        const m = i+1, bud = budOf(c, m); sum += bud; tot[m] += bud;
        if(mode==='plan') return `<td>${cellIn(c, m, bud, editable)}</td>`;
        const act = finActual(c, uFilter, year, m, m); yAct.done += act.done; yAct.open += act.open; tAct[m].done += act.done; tAct[m].open += act.open;
        return `<td>${ctlCell(bud, act)}</td>`;
      }).join('');
      tot[0] += sum; tAct[0].done += yAct.done; tAct[0].open += yAct.open;
      const last = mode==='plan'
        ? (editable ? `<input class="fin-bcell fin-bsum num" inputmode="numeric" title="مبلغ سالانه — به‌طور مساوی بین ۱۲ ماه پخش می‌شود" value="${sum? fmtNum(sum) : ''}" placeholder="سالانه" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="finBudSpread(${c.id},this.value,${c.type==='income'?0:unit})"/>` : `<b class="num">${sum? fmtNum(sum) : '—'}</b>`)
        : ctlCell(sum, yAct);
      return `<tr><td class="fin-bt-name ${depth?'fin-child':''}">${c.name}${c.ctrl? ' <span class="fin-ctrl" data-hint="سرفصل کنترلی: پرداخت بیش از بودجه مجاز نیست">●</span>' : ''}</td>${cells}<td class="fin-bt-sum">${last}</td></tr>`;
    }).join('');
    const foot = `<tr class="fin-bt-tot"><td class="fin-bt-name">جمع ${title}</td>${MONTHS.map((mn,i)=>`<td>${mode==='plan' ? `<span class="num">${tot[i+1]? fmtNum(tot[i+1]) : '—'}</span>` : ctlCell(tot[i+1], tAct[i+1])}</td>`).join('')}<td class="fin-bt-sum">${mode==='plan' ? `<b class="num">${fmtNum(tot[0])}</b>` : ctlCell(tot[0], tAct[0])}</td></tr>`;
    return `<tr class="fin-bt-group"><td colspan="14">${title}</td></tr>${body}${foot}`;
  };
  /* شاخص‌های سال تا امروز */
  const expRows = rowsOf('expense').concat(rowsOf('purchase'));
  const ytd = nowM || 12;
  const eBud = expRows.reduce((s,{c})=>s + MONTHS.slice(0, 12).reduce((a,_,i)=>a+budOf(c, i+1), 0), 0);
  const eBudYtd = expRows.reduce((s,{c})=>s + MONTHS.slice(0, ytd).reduce((a,_,i)=>a+budOf(c, i+1), 0), 0);
  const eAct = expRows.reduce((s,{c})=>{ const a = finActual(c, uFilter, year, 1, 12); return { done:s.done+a.done, open:s.open+a.open }; }, {done:0, open:0});
  const tiles = [
    dbKpi('بودجهٔ هزینه و خرید سال', fmtToman(eBud), `تا پایان ${MONTHS[ytd-1]}: ${fmtToman(eBudYtd)}`),
    dbKpi('هزینه و خرید انجام‌شده', fmtToman(eAct.done), eBudYtd ? `${Math.round(eAct.done/eBudYtd*100).toLocaleString('fa-IR')}٪ بودجهٔ تا امروز` : ''),
    dbKpi('تعهدشده', fmtToman(eAct.open), 'پرداخت‌های انجام‌نشده یا در جریان'),
    dbKpi('مانده بودجهٔ سال', fmtToman(eBud - eAct.done - eAct.open), ''),
  ];
  if(showIncome){
    const incRows = rowsOf('income');
    const iBud = incRows.reduce((s,{c})=>s + MONTHS.reduce((a,_,i)=>a+budOf(c, i+1), 0), 0);
    const iAct = incRows.reduce((s,{c})=>s + finActual(c, null, year, 1, 12).done, 0);
    tiles.push(dbKpi('درآمد', fmtToman(iAct), iBud ? `از بودجهٔ ${fmtToman(iBud)} (${Math.round(iAct/iBud*100).toLocaleString('fa-IR')}٪)` : 'بودجهٔ درآمد تعیین نشده'));
  }
  const tools = `${finUnitPicker('همهٔ واحدها')}${pgSelectHtml('finBudYear', YEARS.slice(-4).concat([faDigits(parseFa(YEARS[YEARS.length-1])+1)]).map(y=>[y,y]), year, "state.finBudYear='%V%';render()")}
    <div class="inv-mode fin-budmode"><button type="button" class="${mode==='control'?'on':''}" onclick="setFinBudMode('control')">کنترل بودجه</button><button type="button" class="${mode==='plan'?'on':''}" onclick="setFinBudMode('plan')">بودجه‌ریزی</button></div>
    ${mode==='plan' && (canEditExp || canEditInc) ? `<button class="btn secondary small" onclick="finBudCopyPrev()">کپی از سال قبل</button>` : ''}`;
  const hint = mode==='plan'
    ? (unit ? `بودجهٔ هزینهٔ واحد «${finUnitName(unit)}» به تومان. هر خانه یا «جمع سال» را وارد کنید؛ جمع سال به‌طور مساوی بین ماه‌ها پخش می‌شود. با تغییر هر خانه ذخیره می‌شود.`
      : `بودجهٔ درآمد کل شرکت قابل ویرایش است. بودجهٔ هزینه جمع واحدهاست؛ برای ویرایش، واحد را انتخاب کنید.`)
    : `هر خانه: هزینهٔ انجام‌شده (${mUnit.word}) و نوار مصرف بودجه (با تعهدشده‌ها). برای جزئیات، نشانگر را روی خانه نگه دارید. درآمد فروش = مبلغ فاکتورها پس از تخفیف و بدون مالیات.`;
  return pageShell({ title:'بودجه', tools, body:`${finNotes()}
    ${mode==='control' ? `<div class="db-kpis" style="grid-template-columns:repeat(${tiles.length},minmax(0,1fr));margin-bottom:14px">${tiles.join('')}</div>` : ''}
    <div class="tf-note" style="margin-bottom:10px">${hint}</div>
    <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt ${mode==='plan'?'is-plan':''}">${head}<tbody>
      ${section('expense', 'هزینه‌ها', canEditExp)}
      ${section('purchase', 'خرید کالا', canEditExp)}
      ${showIncome ? section('income', 'درآمدها', canEditInc) : ''}
    </tbody></table></div>` });
}
function finBudLocalSet(year, unitId, catId, m, amount){
  FIN.budgets = FIN.budgets.filter(b=>!(b.year===year && b.unitId===unitId && b.catId===catId && b.month===m));
  if(amount) FIN.budgets.push({ year, month:m, catId, unitId, amount });
}
async function finBudSave(year, unitId, cells){
  cells.forEach(c=>finBudLocalSet(year, unitId, c.catId, c.month, c.amount));
  render();
  try{ await api('fin_budget_save', {method:'POST', body:{ year, unitId, cells }}); showToast('ذخیره شد'); }
  catch(e){ showToast(e.message||'خطا در ذخیرهٔ بودجه'); await loadFinData(); render(); }
}
function finBudSet(catId, m, val, unitId){ const year = state.finBudYear || getCurrentPersianYMD().year; finBudSave(year, +unitId||0, [{ catId, month:m, amount:parseFa(val) }]); }
function finBudSpread(catId, val, unitId){
  const year = state.finBudYear || getCurrentPersianYMD().year, total = parseFa(val), base = Math.floor(total/12);
  finBudSave(year, +unitId||0, MONTHS.map((_,i)=>({ catId, month:i+1, amount: i===11 ? total - base*11 : base })));
}
function finBudCopyPrev(){
  const year = state.finBudYear || getCurrentPersianYMD().year, prev = faDigits(parseFa(year)-1), unit = finScopeUnit();
  const units = unit ? [unit] : [0];
  const cells = {};
  FIN.budgets.filter(b=>b.year===prev && units.includes(b.unitId)).forEach(b=>{ (cells[b.unitId] = cells[b.unitId]||[]).push({ catId:b.catId, month:b.month, amount:b.amount }); });
  const n = Object.values(cells).reduce((s,a)=>s+a.length, 0);
  if(!n){ alert(`برای سال ${prev} بودجه‌ای ثبت نشده.`); return; }
  if(!confirm(`بودجهٔ سال ${prev} روی سال ${year} کپی شود؟ خانه‌های هم‌نام جایگزین می‌شوند.`)) return;
  Object.entries(cells).forEach(([u, list])=>finBudSave(year, +u, list));
}

/* ---- گزارش‌ها (فقط با دسترسی همهٔ واحدها) ---- */
function setFinRep(t){ state.finRep = t; render(); }
function finReportsHtml(){
  const rep = state.finRep || 'pl';
  const chips = `<div class="fin-repchips">${[['pl','سود و زیان'],['persons','مانده اشخاص']].map(([k,l])=>`<button class="chip-filter ${rep===k?'active':''}" onclick="setFinRep('${k}')">${l}</button>`).join('')}</div>`;
  return rep==='persons' ? finPersonsReportHtml(chips) : finPlReportHtml(chips);
}
function finPlReportHtml(chips){
  const year = state.finRepYear || getCurrentPersianYMD().year;
  const unit = finScopeUnit() || null;
  const line = (c, m) => finActual(c, unit, year, m, m).done;
  const block = (type, title) => {
    const rows = finCatTree([type], false).map(({c, depth})=>({ c, depth, v: MONTHS.map((_,i)=>line(c, i+1)) })).filter(r=>r.v.some(Boolean));
    const tot = MONTHS.map((_,i)=>rows.reduce((s,r)=>s+r.v[i], 0));
    return { tot, html: `<tr class="fin-bt-group"><td colspan="14">${title}</td></tr>${rows.map(r=>`<tr><td class="fin-bt-name ${r.depth?'fin-child':''}">${r.c.name}</td>${r.v.map(x=>`<td class="num">${x? fmtNum(x) : '—'}</td>`).join('')}<td class="num fin-bt-sum"><b>${fmtNum(r.v.reduce((a,b)=>a+b, 0))}</b></td></tr>`).join('') || `<tr><td class="fin-bt-name fin-dim">—</td>${'<td></td>'.repeat(13)}</tr>`}
      <tr class="fin-bt-tot"><td class="fin-bt-name">جمع ${title}</td>${tot.map(x=>`<td class="num">${fmtNum(x)}</td>`).join('')}<td class="num fin-bt-sum">${fmtNum(tot.reduce((a,b)=>a+b, 0))}</td></tr>` };
  };
  const inc = block('income', 'درآمدها'), exp = block('expense', 'هزینه‌ها');
  const n = x => `<span class="num ${x<0?'fin-a-payment':''}">${x<0?'−':''}${fmtNum(Math.abs(x))}</span>`;
  /* بهای تمام‌شده (فقط کل شرکت؛ فروش واحد ندارد) و کسری انبار — میانگین موزون */
  const yk = parseFa(year)*10000, mk = i => [yk + (i+1)*100, yk + (i+1)*100 + 99];
  const cogs = MONTHS.map((_,i)=> unit ? 0 : invSalesCogs(...mk(i)));
  const shrink = MONTHS.map((_,i)=> unit ? 0 : invShrink(...mk(i)));
  const gross = MONTHS.map((_,i)=>inc.tot[i] - cogs[i]);
  const sumY = a => a.reduce((x,y)=>x+y, 0);
  const lineRow = (label, arr, cls) => `<tr class="${cls||''}"><td class="fin-bt-name">${label}</td>${arr.map(x=>`<td>${n(x)}</td>`).join('')}<td class="fin-bt-sum">${n(sumY(arr))}</td></tr>`;
  const cogsHtml = sumY(cogs) ? lineRow('بهای تمام‌شدهٔ کالای فروش‌رفته', cogs.map(x=>-x)) + lineRow('سود ناخالص', gross, 'fin-bt-tot') : '';
  const shrinkHtml = sumY(shrink) ? lineRow('کسری و ضایعات انبار', shrink.map(x=>-x)) : '';
  const net = MONTHS.map((_,i)=>gross[i] - exp.tot[i] - shrink[i]), netY = sumY(net);
  return pageShell({ title:'گزارش‌ها', tools:`${finUnitPicker()}${pgSelectHtml('finRepYear', YEARS.slice(-4).map(y=>[y,y]), year, "state.finRepYear='%V%';render()")}`, body:`${chips}
    <div class="tf-note" style="margin-bottom:10px">بر مبنای اسناد انجام‌شده، به تومان. درآمد فروش = فاکتورهای فروش پس از تخفیف و بدون مالیات (تعهدی). بهای تمام‌شده به روش میانگین موزون. خرید کالا تا فروش نرود هزینه نیست (موجودی است). سرفصل‌های ترازنامه‌ای (آورده، وام، پیش‌پرداخت) در سود و زیان نمی‌آیند.${unit? ' فروش فاکتورها فقط در «همهٔ واحدها» دیده می‌شود.' : ''}</div>
    <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt"><thead><tr><th class="fin-bt-name">${year}</th>${MONTHS.map(m=>`<th>${m}</th>`).join('')}<th>جمع سال</th></tr></thead><tbody>
      ${inc.html}${cogsHtml}${exp.html}${shrinkHtml}
      <tr class="fin-bt-net"><td class="fin-bt-name">سود (زیان) خالص</td>${net.map(x=>`<td>${n(x)}</td>`).join('')}<td class="fin-bt-sum">${n(netY)}</td></tr>
    </tbody></table></div>` });
}
function finPersonsReportHtml(chips){
  const ids = new Set([...SALES.map(s=>+s.customerId), ...FIN.txns.filter(t=>t.personId).map(t=>t.personId), ...INV.purchases.map(p=>p.supplierId).filter(Boolean)]);
  const list = [...ids].map(id=>{
    const c = CUSTOMERS.find(x=>x.id===id); if(!c) return null;
    const inv = SALES.filter(s=>+s.customerId===id).reduce((s,x)=>s+saleTotal(x.id), 0);
    const rec = FIN.txns.filter(t=>finDone(t) && t.personId===id && t.kind==='receipt' && !t.catId).reduce((s,t)=>s+t.amount, 0);
    const pay = FIN.txns.filter(t=>finDone(t) && t.personId===id && t.kind==='payment' && !t.catId).reduce((s,t)=>s+t.amount, 0);
    const pur = INV.purchases.filter(p=>p.supplierId===id).reduce((s,p)=>s+invPurchaseTotal(p.id), 0);
    return { c, inv, pur, rec, pay, bal: inv - pur - rec + pay };
  }).filter(r=>r && (r.inv || r.pur || r.rec || r.pay));
  const balCell = r => r.bal ? `<span class="num ${r.bal<0?'fin-a-receipt':'fin-a-payment'}">${fmtNum(Math.abs(r.bal))}</span> <span class="fin-sub" style="display:inline">${r.bal>0?'بدهکار':'بستانکار'}</span>` : '<span class="fin-dim">تسویه</span>';
  const cols = [
    { id:'name', label:'شخص', align:'right', strong:true, keepDigits:true, sort:r=>r.c.name, filter:true, text:r=>r.c.name, cell:r=>customerLinkHtml(r.c.id, r.c.name) },
    { id:'inv', label:'فاکتورهای فروش', sort:r=>r.inv, cell:r=>r.inv? fmtNum(r.inv) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.inv, 0)) },
    { id:'pur', label:'فاکتورهای خرید', sort:r=>r.pur, cell:r=>r.pur? fmtNum(r.pur) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.pur, 0)) },
    { id:'rec', label:'دریافتی', sort:r=>r.rec, cell:r=>r.rec? fmtNum(r.rec) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.rec, 0)) },
    { id:'pay', label:'پرداختی', sort:r=>r.pay, cell:r=>r.pay? fmtNum(r.pay) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.pay, 0)) },
    { id:'bal', label:'مانده (تومان)', sort:r=>r.bal, filter:'select', options:[['all','همه'],['debt','بدهکاران'],['credit','بستانکاران'],['zero','تسویه‌شده']], match:(r,v)=> v==='debt' ? r.bal>0 : v==='credit' ? r.bal<0 : r.bal===0, cell:balCell },
  ];
  return pageShell({ title:'گزارش‌ها', tableKey:'finPersons', tools:dtToolsHtml('finPersons', cols), body:`${chips}
    <div class="tf-note" style="margin-bottom:10px">مانده = فاکتورهای فروش − فاکتورهای خرید − دریافت‌های تسویه‌ای + پرداخت‌های تسویه‌ای (فقط اسناد انجام‌شده). دریافت یا پرداختی که «سرفصل» دارد درآمد یا هزینه است و در مانده نمی‌آید.</div>
    ${dentikTable('finPersons', { cols, list, totals:true, emptyText:'هنوز گردشی با اشخاص ثبت نشده', rowClick:r=>`openPersonHistory(${r.c.id})` })}` });
}

/* ---- تنظیمات ---- */
DND_HANDLERS.fcat = (g, from, to)=>{
  const type = g.split(':')[1];
  const ids = finCatTree([type], false).filter(x=>!x.depth).map(x=>x.c.id);
  arrMove(ids, from, to);
  const order = [];
  [...FIN_CAT_TYPES.map(x=>x[0]), 'purchase'].forEach(t=>{ (t===type ? ids : finCatTree([t], false).filter(x=>!x.depth).map(x=>x.c.id)).forEach(id=>{ order.push(id); FIN.cats.filter(k=>k.parentId===id).sort((a,b)=>a.sortOrder-b.sortOrder).forEach(k=>order.push(k.id)); }); });
  order.forEach((id,i)=>{ const c = finCat(id); if(c) c.sortOrder = i+1; });
  render();
  api('fin_category_reorder', {method:'POST', body:{order}}).catch(()=>showToast('خطا در ذخیرهٔ ترتیب'));
};
function finSettingsHtml(){
  const s = FIN.settings;
  const group = ([type, title]) => {
    const tops = finCatTree([type], false);
    let topIdx = -1;
    return `<div class="fin-cat-group"><div class="fin-cat-gh">${title}</div>${tops.map(({c, depth})=>{ if(!depth) topIdx++;
      return `<div class="mn-row fin-cat-row ${c.active?'':'off'} ${depth?'fin-child':''}" ${depth? '' : dndRow('fcat:'+type, topIdx)} onclick="openFinCat(${c.id})">
        ${depth? '<span class="fin-indent"></span>' : dndGrip('fcat:'+type, topIdx)}
        <span class="fin-cat-name">${c.name}${c.active? '' : ' <span class="fin-sub" style="display:inline">غیرفعال</span>'}</span>
        <span class="fin-cat-code num">${faDigits(finCatCode(c))}</span>
        <span class="fin-cat-flag">${c.ctrl? 'کنترلی' : ''}${c.sys==='sales'? 'فاکتورهای فروش' : ''}</span>
      </div>`; }).join('') || '<div class="de-hint">سرفصلی تعریف نشده</div>'}</div>`;
  };
  const lock = s.lockYear ? { year:faDigits(s.lockYear), month:s.lockMonth, day:faDigits(s.lockDay||'') } : null;
  const t = getCurrentPersianYMD();
  return pageShell({ title:'تنظیمات', body:`${finNotes()}
    <div class="fin-set-grid">
      <div class="card card-pad">
        <div class="settings-h" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">سرفصل‌ها <button class="btn secondary small" onclick="openFinCat('new')">+ سرفصل جدید</button></div>
        <div class="tf-note" style="margin:0 0 10px">ترتیب با کشیدن. «کنترلی» یعنی پرداخت بیش از بودجه در آن سرفصل مجاز نیست (مگر با دسترسی «پرداخت بیش از بودجه»)؛ بقیه فقط هشدار می‌دهند.</div>
        ${FIN_CAT_TYPES.map(x=>group([x[0], mkLabel(FIN_CAT_TYPES, x[0])])).join('')}${FIN.cats.some(c=>c.type==='purchase') ? group(['purchase', 'خرید کالا (بودجهٔ خرید هر واحد)']) : ''}
      </div>
      <div>
        <div class="card card-pad" style="margin-bottom:14px">
          <div class="settings-h" style="margin-bottom:6px">مالیات بر ارزش افزوده</div>
          <div class="tf-note" style="margin:0 0 10px">در فاکتور فروش، مالیات اختیاری است؛ با روشن کردنش همین نرخ روی ردیف‌ها پیشنهاد می‌شود و قابل تغییر است.</div>
          <div class="field" style="max-width:180px"><label>نرخ پیش‌فرض (٪)</label><input id="fs-vat" class="num" inputmode="decimal" value="${s.vatRate!==undefined && s.vatRate!=='' ? faDigits(s.vatRate) : ''}" placeholder="مثلاً ۱۰" onchange="finSaveSettings({vatRate: toLatinDigits(this.value).replace(/[^0-9.]/g,'')})"/></div>
        </div>
        <div class="card card-pad">
          <div class="settings-h" style="margin-bottom:6px">قفل دوره</div>
          <div class="tf-note" style="margin:0 0 10px">اسناد تا این تاریخ (مثلاً پس از بستن ماه یا اظهارنامه) قابل ثبت، ویرایش یا حذف نیستند.</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${calendarPopupHtml('finlock', lock ? lock.year : t.year, lock ? lock.month : t.month, lock ? lock.day : '')}
            <button class="btn small" onclick="finSaveLock()">ثبت قفل</button>${lock? `<button class="btn secondary small" onclick="finSaveSettings({lockYear:'',lockMonth:'',lockDay:''})">برداشتن قفل</button>` : ''}</div>
          <div class="de-hint" style="margin-top:8px">${lock ? `قفل فعلی: تا ${fmtDateShort(lock.day, lock.month, lock.year)}` : 'قفلی تنظیم نشده'}</div>
        </div>
      </div>
    </div>` });
}
async function finSaveSettings(values){
  try{ await api('fin_settings_save', {method:'POST', body:{ values }}); Object.assign(FIN.settings, values); if(values.vatRate!==undefined) FIN_VAT = +values.vatRate||0; showToast('ذخیره شد'); render(); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function finSaveLock(){
  const d = id => (document.getElementById(id)||{}).value || '';
  if(!d('cal-date-day-finlock')){ alert('تاریخ را انتخاب کنید.'); return; }
  finSaveSettings({ lockYear:toLatinDigits(d('cal-date-year-finlock')), lockMonth:d('cal-date-month-finlock'), lockDay:toLatinDigits(d('cal-date-day-finlock')) });
}
function openFinCat(id){ sfForgetInputs('closeFinCat'); state.finCatForm = id==='new' ? 'new' : +id; render(); }
function closeFinCat(){ state.finCatForm = null; render(); }
function finCatFormHtml(){
  if(!state.finCatForm) return '';
  const isEdit = state.finCatForm!=='new';
  const c = isEdit ? finCat(state.finCatForm) : null;
  if(isEdit && !c){ state.finCatForm = null; return ''; }
  const type = (document.getElementById('fc-type')||{}).value || (c ? c.type : 'expense');
  const parents = FIN.cats.filter(p=>p.type===type && !p.parentId && (!c || p.id!==c.id));
  return stdFormHtml({ entity:'سرفصل', isEdit, name: c ? c.name : '', width:460, noPrint:true, onSave:'saveFinCat()', onClose:'closeFinCat', onDelete: isEdit && !c.sys ? `deleteFinCat(${c.id})` : null, body:`
    <div class="field"><label>نام</label><input id="fc-name" value="${c ? c.name.replace(/"/g,'&quot;') : ''}"/></div>
    <div class="sf-row">
      <div class="field"><label>نوع</label>${type==='purchase' ? `<input type="hidden" id="fc-type" value="purchase"/><div class="tf-static">خرید کالا</div>` : `<select id="fc-type" ${c && c.sys ? 'disabled' : ''} onchange="render()">${FIN_CAT_TYPES.map(([k,l])=>`<option value="${k}" ${type===k?'selected':''}>${l}</option>`).join('')}</select>`}</div>
      <div class="field"><label>کد حساب</label>${latinNumInputHtml('fc-code', c ? c.code : '', 'numeric', type==='income' ? '۴۹۰۰' : type==='expense' ? '۶۹۰۰' : '۱۹۹۰')}</div>
    </div>
    ${type==='purchase' ? '' : `<div class="field"><label>زیرمجموعهٔ</label>${mkSelectHtml('fc-parent', parents.map(p=>[p.id, p.name]), c ? c.parentId : '', '— سرفصل اصلی —')}</div>`}
    ${type==='expense' || type==='purchase' ? `<div class="field"><label>کنترل بودجه</label><label class="fin-check"><input type="checkbox" id="fc-ctrl" ${c && c.ctrl ? 'checked' : ''}/> کنترلی — پرداخت بیش از بودجه مجاز نباشد</label></div>` : ''}
    ${isEdit ? `<div class="field"><label>وضعیت</label><label class="fin-check"><input type="checkbox" id="fc-active" ${c.active?'checked':''}/> فعال (در فرم‌ها قابل انتخاب)</label></div>` : ''}` });
}
async function saveFinCat(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const name = v('fc-name').trim(); if(!name){ alert('نام سرفصل را وارد کنید.'); return; }
  const body = { name, type:v('fc-type'), code:readLatinNum('fc-code'), parentId:v('fc-parent'), ctrl: !!(document.getElementById('fc-ctrl')||{}).checked };
  if(state.finCatForm!=='new'){ body.id = state.finCatForm; body.active = !!(document.getElementById('fc-active')||{}).checked; }
  try{ await api('fin_category_save', {method:'POST', body}); await loadFinData(); closeFinCat(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteFinCat(id){
  if(!confirm('این سرفصل حذف شود؟')) return;
  try{ await api('fin_category_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closeFinCat = false; closeFinCat(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* ---- چک‌ها: دریافتی و پرداختی، به ترتیب سررسید ---- */
function finTodayNum(){ const t = getCurrentPersianYMD(); return mkDayNum(t.year, t.month, t.day); }
/* روزهای مانده تا سررسید (چک) یا تاریخ سند (سایر اسناد انجام‌نشده)؛ منفی = گذشته */
function finDueDays(t){
  const d = t.method==='cheque' && t.dueYear ? mkDayNum(t.dueYear, t.dueMonth, t.dueDay) : mkDayNum(t.year, t.month, t.day);
  return d===null ? null : d - finTodayNum();
}
function finDueBadge(t){
  if(finDone(t)) return '<span class="fin-dim">—</span>';
  const n = finDueDays(t); if(n===null) return '—';
  const cls = n<0 ? 'red' : n<=7 ? 'amber' : 'gray';
  return `<span class="status ${cls}"><span class="dot"></span>${n<0 ? `${fmtNum(-n)} روز گذشته` : n===0 ? 'امروز' : `${fmtNum(n)} روز مانده`}</span>`;
}
/* بدنهٔ کامل ذخیرهٔ یک سند موجود (برای تغییر سریع وضعیت) */
function finTxnBody(t){
  return { id:t.id, kind:t.kind, amount:t.amount, year:t.year, month:t.month, day:t.day, accountId:t.accountId, toAccountId:t.toAccountId||'', unitId:t.unitId||'', categoryId:t.catId||'',
    personId:t.personId||'', saleId:t.saleId||'', purchaseId:t.purchaseId||'', method:t.method, refNo:t.refNo, chequeNo:t.chequeNo, dueYear:t.dueYear, dueMonth:t.dueMonth, dueDay:t.dueDay,
    status:t.status, note:t.note, filePath:t.filePath, fileName:t.fileName, reconciled:t.reconciled };
}
async function finSetStatus(id, status){
  const t = FIN.txns.find(x=>x.id===id); if(!t) return;
  try{ await api('fin_txn_save', {method:'POST', body:{ ...finTxnBody(t), status }}); await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]); render(); showToast('ذخیره شد'); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function finChequesHtml(){
  const all = finTxnsInScope().filter(t=>t.method==='cheque' && t.kind!=='transfer');
  const show = state.finChqShow || 'open';
  const list = all.filter(t=>show==='all' || !finDone(t)).sort((a,b)=>(finDueDays(a)??1e9)-(finDueDays(b)??1e9) || b.id-a.id);
  const open = all.filter(t=>!finDone(t));
  const sum = (k, f) => open.filter(t=>t.kind===k && (!f || f(t))).reduce((s,t)=>s+t.amount, 0);
  const soon = t => { const n = finDueDays(t); return n!==null && n<=7; };
  const tiles = [
    dbKpi('چک‌های دریافتنی در جریان', fmtToman(sum('receipt')), `${fmtNum(open.filter(t=>t.kind==='receipt').length)} چک`),
    dbKpi('چک‌های پرداختنی در جریان', fmtToman(sum('payment')), `${fmtNum(open.filter(t=>t.kind==='payment').length)} چک`),
    dbKpi('سررسید تا ۷ روز آینده', fmtToman(sum('receipt', soon) + sum('payment', soon)), `دریافتنی ${fmtToman(sum('receipt', soon))} — پرداختنی ${fmtToman(sum('payment', soon))}`),
    dbKpi('سررسید گذشته', fmtNum(open.filter(t=>(finDueDays(t)??0)<0).length) + ' چک', 'وصول یا پاس‌نشده'),
  ];
  const party = t => t.personId ? ((CUSTOMERS.find(c=>c.id===t.personId)||{}).name||'') : '';
  const cols = [
    { id:'due', label:'سررسید', width:96, sort:t=>finDueDays(t)??1e9, cell:t=>t.dueYear ? fmtDateShort(t.dueDay, t.dueMonth, t.dueYear) : '—' },
    { id:'left', label:'مانده تا سررسید', sort:t=>finDone(t) ? 1e9 : (finDueDays(t)??1e9), cell:finDueBadge },
    { id:'kind', label:'نوع', filter:'select', options:[['all','دریافتی و پرداختی'],['receipt','دریافتی'],['payment','پرداختی']], match:(t,v)=>t.kind===v, cell:t=>`<span class="fin-kind fin-k-${t.kind}">${t.kind==='receipt' ? 'دریافتی' : 'پرداختی'}</span>` },
    { id:'no', label:'شمارهٔ چک', cell:t=>t.chequeNo ? `<span class="num">${faDigits(t.chequeNo)}</span>` : '—' },
    { id:'party', label:'طرف حساب', align:'right', keepDigits:true, filter:true, text:party, cell:t=>t.personId ? customerLinkHtml(t.personId) : '—' },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:finSubject, cell:finSubject },
    { id:'account', label:'حساب', keepDigits:true, filter:true, text:t=>(finAcc(t.accountId)||{}).name||'', cell:t=>(finAcc(t.accountId)||{}).name||'—' },
    { id:'amount', label:'مبلغ (تومان)', sort:t=>t.amount, cell:finAmountHtml },
    { id:'status', label:'وضعیت', cell:t=>statusBadge3(t.status) },
  ];
  const canAct = t => !finDone(t) && finTxnCanEdit(t);
  return pageShell({ title:'چک‌ها', tableKey:'finCheques', tools:`${finUnitPicker()}
      <div class="inv-mode fin-budmode"><button type="button" class="${show==='open'?'on':''}" onclick="state.finChqShow='open';render()">در جریان</button><button type="button" class="${show==='all'?'on':''}" onclick="state.finChqShow='all';render()">همه</button></div>
      ${dtToolsHtml('finCheques', cols)}${finCan('record')? `<button class="btn" onclick="finNewCheque()">+ ثبت چک</button>` : ''}`,
    body:`${finNotes()}<div class="db-kpis mk-kpis" style="margin-bottom:14px">${tiles.join('')}</div>
    <div class="tf-note" style="margin-bottom:10px">چک همان دریافت یا پرداختی است که روشش «چک» است. تا وصول یا پاس نشده «در حال انجام» است و روی موجودی حساب اثر ندارد؛ با «وصول شد / پاس شد» انجام‌شده می‌شود. چک برگشتی را «انجام‌نشده» کنید و در شرح بنویسید.</div>
    ${dentikTable('finCheques', { cols, list, emptyText: show==='open' ? 'چک در جریانی نیست' : 'چکی ثبت نشده', rowClick:t=>`openFinTxn(${t.id})`,
      rowActions:t=>`<td class="dt-actions" style="white-space:nowrap" onclick="event.stopPropagation()">${canAct(t) ? `<button type="button" class="btn secondary small" onclick="finSetStatus(${t.id},'done')">${t.kind==='receipt' ? 'وصول شد' : 'پاس شد'}</button>` : ''}</td>`, actionsWidth:96 })}` });
}
function finNewCheque(){
  openFinTxn('new', 'receipt', { status:'in_progress' });
  setTimeout(()=>{ const m = document.getElementById('ft-method'); if(m){ m.value = 'cheque'; finTxnRefresh(); } }, 0);
}

/* ---- ویجت‌های داشبورد ---- */
function dbFinCashHtml(){
  finEnsure();
  const accs = finAccountsInScope().filter(a=>a.active);
  const total = accs.reduce((s,a)=>s+finAccBalance(a.id), 0);
  return dbCard('موجودی نقد و بانک', !FIN.loaded ? dbEmpty('در حال دریافت…') : accs.length ? `<div class="db-list">${accs.map(a=>{ const b = finAccBalance(a.id);
      return `<div class="db-li" onclick="nav('finance');setFinTab('accounts');openFinAccount(${a.id})"><div class="db-li-main"><span class="db-li-t">${a.name}</span><span class="db-li-s">${mkLabel(FIN_ACC_KINDS, a.kind)}${FIN.allUnits && a.unitId ? ' · '+finUnitName(a.unitId) : ''}</span></div>
        <span class="db-li-v ${b<0?'fin-a-payment':''}">${b<0?'−':''}${fmtToman(Math.abs(b))}</span></div>`; }).join('')}
      <div class="db-li fin-db-total"><div class="db-li-main"><span class="db-li-t">جمع</span></div><span class="db-li-v">${fmtToman(total)}</span></div></div>` : dbEmpty('حسابی تعریف نشده'),
    { tools:`<button class="db-link" onclick="nav('finance');setFinTab('accounts')">همه</button>` });
}
function dbFinBudgetHtml(){
  finEnsure();
  const t = getCurrentPersianYMD(), m = MONTHS.indexOf(t.month)+1, unit = finScopeUnit() || null;
  const rows = finCatTree(['expense','purchase'], false).map(({c})=>{
    const bud = unit ? finBudgetSum(c.id, unit, t.year, 1, m) : finBudgetSum(c.id, null, t.year, 1, m);
    const a = finActual(c, unit, t.year, 1, m);
    return { c, bud, used: a.done + a.open, done:a.done };
  }).filter(r=>r.bud).sort((x,y)=>y.used/y.bud - x.used/x.bud).slice(0, 6);
  return dbCard(`مصرف بودجه تا پایان ${t.month}`, !FIN.loaded ? dbEmpty('در حال دریافت…') : rows.length ? rows.map(r=>{ const p = r.used/r.bud;
      return `<div class="db-hbar" onclick="nav('finance');setFinTab('budget')" style="cursor:pointer" data-hint="${faDigits(`بودجه ${fmtNum(r.bud)} — انجام‌شده ${fmtNum(r.done)} — با تعهدشده ${fmtNum(r.used)}`)}">
        <div class="db-hbar-top"><span class="db-hbar-n">${r.c.name}</span><span class="db-hbar-v">${Math.round(p*100).toLocaleString('fa-IR')}٪</span></div>
        <div class="fin-bar"><i class="${finPctClass(p)}" style="width:${Math.min(100, Math.max(2, Math.round(p*100)))}%"></i></div></div>`; }).join('') : dbEmpty('برای امسال بودجه‌ای تعیین نشده'),
    { tools:`<button class="db-link" onclick="nav('finance');setFinTab('budget')">همه</button>` });
}
function dbFinUpcomingHtml(){
  finEnsure();
  const rows = finTxnsInScope().filter(t=>!finDone(t) && t.kind!=='transfer').sort((a,b)=>(finDueDays(a)??1e9)-(finDueDays(b)??1e9)).slice(0, 6);
  return dbCard('دریافت و پرداخت‌های پیش رو', !FIN.loaded ? dbEmpty('در حال دریافت…') : rows.length ? `<div class="db-list">${rows.map(t=>{ const n = finDueDays(t);
      const who = t.personId ? ((CUSTOMERS.find(c=>c.id===t.personId)||{}).name||'') : finSubject(t);
      return `<div class="db-li" onclick="openFinTxn(${t.id})"><div class="db-li-main"><span class="db-li-t">${who}</span>
        <span class="db-li-s">${t.method==='cheque' ? 'چک ' : ''}${t.kind==='receipt' ? 'دریافتی' : 'پرداختی'} · <span class="${n!==null && n<0 ? 'fin-a-payment' : ''}">${n===null ? '' : n<0 ? `${fmtNum(-n)} روز گذشته` : n===0 ? 'امروز' : `${fmtNum(n)} روز دیگر`}</span></span></div>
        ${finAmountHtml(t)}</div>`; }).join('')}</div>` : dbEmpty('سند انجام‌نشده یا چک در جریانی نیست'),
    { tools:`<button class="db-link" onclick="nav('finance');setFinTab('cheques')">چک‌ها</button>` });
}
/* ---- فاکتور فروش: دریافت‌ها و مانده (برای کسی که دسترسی مالی دارد) ---- */
function finSalePayHtml(sale){
  if(!sale || !hasPerm('finance')) return '';
  finEnsure();
  if(!FIN.loaded || !FIN.ready) return '';
  const total = saleTotal(sale.id), paid = finSalePaid(sale.id), open = finSaleOpen(sale.id), left = total - paid - open;
  const recs = FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+sale.id);
  return `<div class="fin-salepay" data-print="دریافت‌ها">
    <span>دریافت‌شده: <b class="num">${fmtNum(paid)}</b></span>${open? `<span>در جریان: <b class="num">${fmtNum(open)}</b></span>` : ''}
    <span class="${left>0?'fin-a-payment':'fin-a-receipt'}">${left>0 ? `مانده: <b class="num">${fmtNum(left)}</b>` : 'تسویه شده'}</span>
    ${recs.map(t=>`<a class="cust-link" onclick="openFinTxn(${t.id})">${finKindLabel(t.kind)} ${faDigits(t.docNo)}</a>`).join('')}
    ${left>0 && finCan('record') ? `<button type="button" class="btn secondary small" onclick="openFinTxn('new','receipt',{personId:${+sale.customerId}, saleId:${+sale.id}, amount:${left}})">ثبت دریافت</button>` : ''}
  </div>`;
}

