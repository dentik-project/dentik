/* ======================= NAV / SHELL ======================= */

/* منوی اصلی: داشبورد و حوزه‌های کاری (DOMAINS در 10a_domains.js)؛ گزارش‌ها، تیکت و تنظیمات (NAV_BOTTOM) جدا، پایین منو */
const NAV_MAIN = [
  ['myMeetingActions','داشبورد',ICO.dash, ()=>perm('dash.view')],
  ['perf','عملیات',ICO.target, ()=>domainVisible('perf')],
  ['person','شخص',ICO.user, ()=>domainVisible('person')],
  ['crm','فرصت',ICO.people||ICO.users, ()=>domainVisible('crm')],
  ['mkt','بازاریابی',ICO.funnel, ()=>domainVisible('mkt')],
  ['sale','فروش',ICO.cart, ()=>domainVisible('sale')],
  ['svc','خدمات',ICO.wrench, ()=>domainVisible('svc')],
  ['product','خرید',ICO.truck, ()=>domainVisible('product')],
  ['goods','انبار',ICO.box, ()=>domainVisible('goods')],
  ['prod','محصول',ICO.tag, ()=>domainVisible('prod')],
  ['finance','مالی',ICO.wallet, ()=>domainVisible('finance')],
  ['acct','حسابداری',ICO.doc, ()=>domainVisible('acct')],
  ['feedbackAdmin','تیکت',ICO.support, ()=>perm('ticket.view')],
  ['reports','گزارش',ICO.report, ()=>domainVisible('reports')],
  ['settingsHub','تنظیمات',ICO.settings, ()=>permAny(['user.view','role.view','businessUnit.view','channel.view','mktSettings.view','calendarSettings.view','audit.view','system.view','company.view','smsSettings.view','siteSettings.view','warehouse.view','finSettings.view','hrSettings.view'])],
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
const FIN_METHODS = [['transfer','واریز به حساب'],['banktr','انتقال'],['c2c','کارت به کارت'],['card','کارتخوان'],['cash','نقد'],['cheque','چک']];
const FIN_ACC_KINDS = [['bank','بانک'],['cash','صندوق'],['petty','تنخواه'],['pos','کارتخوان']];
const FIN_ACC_KINDS_ALL = FIN_ACC_KINDS;
const FIN_CAT_TYPES = [['expense','هزینه'],['income','درآمد'],['balance','ترازنامه‌ای (آورده، وام، پیش‌پرداخت)']];
/* ثبت سند مالی از نوع داده‌شده (دریافت/پرداخت/انتقال) */
const finCanCreate = kind => perm(`${kind}.create`);
/* معینِ تفصیل‌پذیر: انتخاب طرف حساب (تفصیلی) روی آن اجباری است. پیش‌فرض: دریافتنی، پرداختنی، حقوق پرداختنی، مساعده و حساب شرکا؛ با کلید «تفصیل‌پذیر» در فرم سرفصل عوض می‌شود */
const FIN_DETAIL_DEFAULT = ['1130', '2110', '2130', '1170'];
/* معینِ ثابت (بدون ردیف سرفصل): ویرایش‌شدهٔ کاربر، وگرنه پیش‌فرض */
function finCodeIsDetail(code){ const o = (FIN.coaOv||{})[String(code)]; return o && o.detail!==null && o.detail!==undefined ? o.detail : FIN_DETAIL_DEFAULT.includes(String(code)); }
function finCatIsDetail(c){
  if(!c) return false;
  if(c.detail===true || c.detail===false) return c.detail;
  const code = String(c.code || (typeof finCatCode==='function' ? finCatCode(c) : '')); return FIN_DETAIL_DEFAULT.includes(code) || /شرکا/.test(c.name||'');
}
function finMapCats(rows){ return (rows||[]).map(c=>({ unitIds:String(c.unit_ids||'').split(',').map(Number).filter(Boolean), id:+c.id, parentId: c.parent_id? +c.parent_id : 0, name:c.name||'', type:c.type||'expense', code:c.code||'', ctrl:+c.ctrl===1, sys:c.sys||'', active:+c.active!==0, sortOrder:+c.sort_order||0, detail:c.detail===null||c.detail===undefined ? null : +c.detail===1 })); }
/* سرفصل‌های واحد: کاربرِ بدون «همهٔ واحدها» فقط سرفصل‌هایی را می‌بیند که برای واحدش تعیین شده (اگر برای واحدش چیزی تعیین نشده، همه را) */
function finCatAllowed(c){
  return true;   /* واحد از پرداخت حذف شد: همهٔ سرفصل‌ها برای همه */
  if(!c || FIN.allUnits) return true;
  const u = finMyUnitId(), mine = FIN.cats.filter(x=>x.unitIds.includes(u));
  if(!mine.length) return true;
  return c.unitIds.includes(u) || mine.some(x=>x.parentId===c.id);
}
async function loadFinData(){
  try{
    if(!canFin()) throw new Error('no access');
    const d = await api('fin_data');
    FIN.ready = d.ready!==false; FIN.readyError = d.readyError||""; FIN.myUnit = +d.myUnit||0; FIN.allUnits = !!d.allUnits;
    FIN.accounts = (d.accounts||[]).map(a=>({ id:+a.id, name:a.name||'', kind:a.kind||'bank', unitId: a.unit_id? +a.unit_id : 0, accountNo:a.account_no||'', opening:+a.opening_balance||0, active:+a.active!==0, sortOrder:+a.sort_order||0, personId:+a.person_id||0, coaCode:a.coa_code||'', limit:+a.petty_limit||0, catCodes:String(a.cat_codes||'').split(',').filter(Boolean), holderName:a.holder_name||'', ownerUserId: a.owner_user_id ? String(a.owner_user_id) : '' }));
    FIN.costCenters = [].map(c=>({ id:+c.id, parentId:+c.parent_id||0, code:c.code||'', name:c.name||'', sortOrder:+c.sort_order||0, active:+c.active!==0, pettyAccountId:+c.petty_account_id||0 }));
    FIN.myPersons = (d.myPersons||[]).map(Number); FIN.pettySettlements = (d.pettySettlements||[]).map(s=>({ id:+s.id, accountId:+s.account_id, sourceId:+s.source_account_id||0, transferId:+s.transfer_id||0, year:s.year, month:s.month, day:s.day, key:+s.date_key||0, amount:+s.amount||0, n:+s.expense_count||0, note:s.note||'', createdBy:s.created_by||'' }));
    FIN.cats = finMapCats(d.categories);
    FIN.txns = digitsIn(d.transactions||[]).map(t=>({ _v: t._v===undefined ? 1 : +t._v, _vc: +t._vc===1, approval:t.approval||'approved', approvedBy:t.approved_by ? String(t.approved_by) : '', approvedAt:t.approved_at||'', id:+t.id, docNo:+t.doc_no||0, kind:t.kind, year:t.year, month:t.month, day:t.day, key:+t.date_key||0, amount:+t.amount||0,
      accountId: t.account_id? +t.account_id : 0, toAccountId: t.to_account_id? +t.to_account_id : 0, personId: t.person_id? +t.person_id : 0, catId: t.category_id? +t.category_id : 0,
      unitId: t.unit_id? +t.unit_id : 0, saleId: t.sale_id? +t.sale_id : 0, purchaseId: t.purchase_id? +t.purchase_id : 0, method:t.method||'transfer', refNo:t.ref_no||'', chequeNo:t.cheque_no||'',
      dueYear:t.due_year||'', dueMonth:t.due_month||'', dueDay:t.due_day||'', status:status3(t.status), rawStatus:t.status||'', note:t.note||'', filePath:t.file_path||'', fileName:t.file_name||'', settlementId:+t.settlement_id||0, costCenterId:+t.cost_center_id||0,
      reconciled:+t.reconciled===1, createdBy: t.created_by? String(t.created_by) : '', createdAt:t.created_at||'', ownerId: t.owner_user_id ? String(t.owner_user_id) : '', lockedAt:t.locked_at||'', legacyRef: t.legacy_ref||'', legacy: +t.legacy===1,
      sayadNo:t.sayad_no||'', srcChequeId:+t.src_cheque_id||0 }));
    /* چک دریافتیِ خرج‌شده (انتقالی) که پرداختِ خرجش ثبت است، در دفاتر «انجام‌شده» است: به حساب آمده و با همان پرداخت از حساب رفته */
    { const spentBy = new Map(); FIN.txns.forEach(t=>{ if(t.srcChequeId) spentBy.set(t.srcChequeId, t); });
      FIN.txns.forEach(t=>{ const p = spentBy.get(t.id); if(p){ t.spentTo = p; if(t.rawStatus==='spent') t.status = 'done'; } if(t.srcChequeId) t.spentFrom = FIN.txns.find(x=>x.id===t.srcChequeId) || null; }); }
    FIN.budgets = digitsIn(d.budgets||[]).map(b=>({ year:b.year, month:+b.month, catId:+b.category_id, unitId:+b.unit_id||0, amount:+b.amount||0 }));
    FIN.settings = d.settings || {};
    /* ردیف‌های سند یک‌بار بر اساس شمارهٔ سند گروه می‌شوند (قبلاً برای هر سند کل ردیف‌ها پیمایش می‌شد: ده‌ها میلیون مقایسه) */
    const jlBy = new Map(); (d.journalLines || []).forEach(l=>{ const k = +l.journal_id; let a = jlBy.get(k); if(!a) jlBy.set(k, a = []); a.push(l); });
    FIN.journals = digitsIn(d.journals||[]).map(j=>({ _v: j._v===undefined ? 1 : +j._v, kind:j.kind||'', id:+j.id, lockedAt:j.locked_at||'', acctOk:j.acct_ok_at||'', docNo:+j.doc_no||0, year:j.year, month:j.month, day:j.day, key:+j.date_key||0, description:j.legacy_desc||j.description||'', createdBy: j.created_by ? String(j.created_by) : '', createdAt:j.created_at||'', ownerId: j.owner_user_id ? String(j.owner_user_id) : '', legacy: +j.legacy===1, legacyRef: j.legacy_ref||'',
      lines: (jlBy.get(+j.id) || []).map(l=>({ code:String(l.code), name:l.name||'', personId: l.person_id ? +l.person_id : 0, unitId: l.unit_id ? +l.unit_id : 0, debit:+l.debit||0, credit:+l.credit||0, note:l.note||'',
        debitRial: l.debit_rial===null||l.debit_rial===undefined ? null : +l.debit_rial, creditRial: l.credit_rial===null||l.credit_rial===undefined ? null : +l.credit_rial })) }));
    FIN.payroll = digitsIn(d.payroll||[]).map(p=>({ year:p.year, month:p.month, key:+p.date_key||0, employeeId:+p.employee_id, personId:+p.person_id||0, name:p.full_name||'', unitId:+p.unit_id||0,
      salary:+p.salary||0, commission:+p.commission||0, bonus:+p.bonus||0, advance:+p.advance||0, net:+p.net||0 }));
    if(d.assets && typeof assetMap==='function') assetMap(d.assets, d.assetEvents);
    /* حساب‌های معینِ ثابت: نام و تفصیل‌پذیری قابل ویرایش (0132) */
    FIN.coaOv = {}; (d.coaOv||[]).forEach(o=>{ FIN.coaOv[String(o.code)] = { name:o.name||'', detail:o.detail===null||o.detail===undefined ? null : +o.detail===1 }; });
    Object.values(RPT_ACC).forEach(a=>{ if(!a._orig) a._orig = a[1]; const o = FIN.coaOv[a[0]]; a[1] = o && o.name ? o.name : a._orig; });
    FIN.coa = (d.coa||[]).map(c=>({ id:+c.id, code:String(c.code), name:c.name||'', level:+c.level||String(c.code).length }));
    if(FIN.settings.vatRate!==undefined) FIN_VAT = +FIN.settings.vatRate||0;
  }catch(e){ FIN.ready = false; FIN.readyError = (e && e.message) || ""; }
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
/* نام شخص در جدول‌های مالی: کلیک = گردش حساب همان شخص (نه پروفایل) */
function partyLinkHtml(id, name){ const c = id && custByIdS(id); if(!c) return name || '—'; return `<a class="cust-link" title="گردش حساب" onclick="event.stopPropagation();openPartyLedger(${c.id})">${personLabel(c)}</a>`; }
const finKindLabel = k => mkLabel(FIN_KINDS, k);
function finMyUnitId(){
  if(FIN.myUnit) return FIN.myUnit;
  const u = state.authUser && BUSINESS_UNITS.find(b=>b.name===state.authUser.department);
  return u ? +u.id : 0;
}
/* واحدِ انتخاب‌شده در صفحه: 0 = همهٔ واحدها (فقط برای کسی که دسترسی همهٔ واحدها دارد) */
function finScopeUnit(){ return FIN.allUnits ? (+state.finUnit||0) : finMyUnitId(); }
function finAccountsInScope(){ const u = finScopeUnit(); return FIN.accounts.filter(a=>!u || a.unitId===u || !a.unitId); }   /* حساب مرکزی برای همه */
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
/* فاکتورهای نرم‌افزار قبلی: آنجا دریافت و پرداخت به حساب شخص ثبت شده، نه به فاکتور (ستون «دریافت شده» اکثراً صفر است).
   مانده بدهی هر شخص در دفاتر همان نرم‌افزار (حساب‌های دریافتنی / پرداختنی) روی جدیدترین فاکتورهایش می‌نشیند و فاکتورهای قدیمی‌تر تسویه‌اند. */
let LEGACY_PAY = null;
function legacyPayMap(){
  const sig = `${SALES.length}|${(FIN.journals||[]).length}|${(INV.purchases||[]).length}|${SALE_ITEMS.length}|${(INV.items||[]).length}`;
  if(LEGACY_PAY && LEGACY_PAY.sig===sig) return LEGACY_PAY;
  const ar = {}, ap = {}, sale = {}, pur = {};
  (FIN.journals||[]).forEach(j=>{ if(j.legacy) j.lines.forEach(l=>{ if(!l.personId) return;
    if(l.code==='1130') ar[l.personId] = (ar[l.personId]||0) + l.debit - l.credit;
    else if(l.code==='2110') ap[l.personId] = (ap[l.personId]||0) + l.credit - l.debit; }); });
  const alloc = (list, bal, total, out) => { const by = {}; list.forEach(x=>{ (by[x.pid] = by[x.pid] || []).push(x); });
    Object.entries(by).forEach(([pid, L])=>{ let r = Math.max(0, bal[pid]||0);
      L.sort((a, b)=>b.key-a.key || b.id-a.id).forEach(x=>{ const t = total(x.id), un = Math.min(Math.max(t, 0), r); r -= un; out[x.id] = t - un; }); }); };
  alloc(SALES.filter(s=>s.legacy && s.docType==='invoice').map(s=>({ id:+s.id, pid:+s.customerId, key:finKey(s.year, s.month, s.day) })), ar, saleTotal, sale);
  alloc((INV.purchases||[]).filter(p=>p.legacy && p.docType!=='return').map(p=>({ id:p.id, pid:p.supplierId, key:p.key })), ap, invPurchaseTotal, pur);
  LEGACY_PAY = { sig, sale, pur };
  return LEGACY_PAY;
}
/* نمایهٔ دریافت‌ها و مانده‌حساب اشخاص: قبلاً هر فاکتور و هر شخص در هر بار پرسیده‌شدن همهٔ تراکنش‌ها/فاکتورها/سندها را می‌گشت
   (با ده‌ها هزار شخص، جست‌وجو و مرتب‌سازی فهرست اشخاص و فروش را قفل می‌کرد). حالا یک بار ساخته می‌شود و با تغییر داده‌ها (آرایهٔ تازه،
   طول تازه یا هر ذخیره = LOADER_EPOCH) دوباره ساخته می‌شود. نتیجه دقیقاً همان قاعدهٔ قبلی است. */
const NO_ROWS = [];   /* آرایهٔ خالیِ ثابت: «|| []» هر بار آرایهٔ تازه می‌ساخت و نمایه همیشه کهنه حساب می‌شد */
let FIN_IDX = null;
function finIdx(){
  const T = FIN.txns || NO_ROWS, J = FIN.journals || NO_ROWS, PY = FIN.payroll || NO_ROWS, PU = INV.purchases || NO_ROWS, IT = INV.items || NO_ROWS, SI = saleIdx();
  const X = FIN_IDX;
  if(X && X.e===LOADER_EPOCH && X.si===SI && X.T===T && X.nT===T.length && X.J===J && X.nJ===J.length && X.PY===PY && X.nPY===PY.length && X.PU===PU && X.nPU===PU.length && X.IT===IT && X.nIT===IT.length) return X;
  const paid = new Map(), open = new Map(), txById = new Map(), bal = new Map();
  const add = (m, k, v) => m.set(k, (m.get(k) || 0) + v);
  T.forEach(t=>{
    txById.set(t.id, t);
    if(t.kind==='receipt'){ if(finDone(t)) add(paid, t.saleId, t.amount); else add(open, t.saleId, t.amount); }
  });
  SALES.forEach(x=>{ if(!x.legacy) add(bal, +x.customerId, saleTotal(x.id)); });
  PU.forEach(p=>{ if(!p.legacy) add(bal, p.supplierId, -invPurchaseTotal(p.id)); });
  J.forEach(j=>{ j.lines.forEach(l=>{ if(l.personId && /^[123]/.test(l.code)) add(bal, l.personId, l.debit - l.credit); }); });   /* همهٔ سندهای دستی (نه فقط قدیمی‌ها): دفتر کل هم همه را می‌شمارد */
  T.forEach(t=>{
    if(!finDone(t) || t.legacy) return;
    if(t.kind==='receipt' && !t.catId) add(bal, t.personId, -t.amount);
    if(t.kind==='payment' && !t.catId) add(bal, t.personId, t.amount);
    if(t.catId && t.personId && finCatIsDetail(finCat(t.catId))){ if(t.kind==='payment') add(bal, t.personId, t.amount); else if(t.kind==='receipt') add(bal, t.personId, -t.amount); }   /* معینِ تفصیل‌پذیر: مساعدهٔ پرداختی، حساب شرکا، … */
  });
  /* حقوق تأییدشده: خالص پرداختنی به کارمند و قسط مساعدهٔ کسرشده */
  PY.forEach(p=>add(bal, p.personId, -(p.net + p.advance)));
  return FIN_IDX = { e:LOADER_EPOCH, si:SI, T, nT:T.length, J, nJ:J.length, PY, nPY:PY.length, PU, nPU:PU.length, IT, nIT:IT.length, paid, open, txById, bal };
}
/* دریافت‌های یک فاکتور؛ exceptId = تراکنشی که الان در حال ویرایش است و نباید شمرده شود */
function finRcptSum(m, saleId, exceptId, wantDone){
  const k = +saleId; let v = m.get(k) || 0;
  if(exceptId){ const t = finIdx().txById.get(exceptId); if(t && t.kind==='receipt' && t.saleId===k && finDone(t)===wantDone) v -= t.amount; }
  return v;
}
function finSalePaid(saleId, exceptId){ const s = saleById(saleId); const base = s && s.legacy ? (legacyPayMap().sale[+saleId]||0) : 0; return base + finRcptSum(finIdx().paid, saleId, exceptId, true); }
function finSaleOpen(saleId, exceptId){ return finRcptSum(finIdx().open, saleId, exceptId, false); }
/* مانده‌حساب شخص: + = بدهکار (طلب ما)، − = بستانکار */
/* درآمد فروش یک فاکتور = مبلغ پس از تخفیف، بدون مالیات (مالیات بدهی است، نه درآمد) */
function finSaleRevenue(s){ const m = saleSums(saleItemsFor(s.id), saleCfgOf(s)); return m.gross - m.disc; }
function finCatCode(c){ return c ? (c.code || (c.type==='income' ? '4900' : c.type==='expense' ? '6900' : c.type==='purchase' ? '1150' : '1990')) : ''; }
/* سند حسابداری دوطرفهٔ یک تراکنش */
/* اسناد نرم‌افزار قبلی (legacy) در مانده حساب نمی‌آیند؛ به‌جایشان ردیف‌های سندهای حسابداری همان نرم‌افزار روی حساب‌های ترازنامه‌ای شخص (دریافتنی، پرداختنی، اسناد، حقوق، …) */
function finPersonBalance(pid){ return finIdx().bal.get(+pid) || 0; }
const finIsEmployee = pid => { const c = pid && custById(+pid); return !!(c && personHasRole(c, 'employee')); };
function finJournal(t){
  const acc = id => { const a = finAcc(id)||{}; if(a.kind==='petty'){ const k = (FIN.coa||[]).find(c=>c.code===a.coaCode); return { code:a.coaCode||'1110', name:`${k ? k.name : 'تنخواه'} — ${a.name||'؟'}`, personId:a.personId||0 }; } return { code:'1110', name:`موجودی نقد و بانک — ${a.name||'؟'}` }; };
  const pname = personLabel(custById(t.personId));
  const cat = () => { const c = finCat(t.catId); return { code:finCatCode(c), name: c ? catShort(c.name) : '؟' }; };
  const L = [], dr = x => L.push({ ...x, debit:t.amount, credit:0 }), cr = x => L.push({ ...x, debit:0, credit:t.amount });
  if(t.kind==='transfer'){ dr(acc(t.toAccountId)); cr(acc(t.accountId)); }
  else if(t.kind==='receipt'){ dr(acc(t.accountId)); cr(t.catId ? cat() : { code:'1130', name:`حساب‌های دریافتنی — ${pname}` }); }
  /* پرداخت بی‌سرفصل به کارمند = تسویهٔ حقوق پرداختنی */
  else { const emp = finIsEmployee(t.personId); dr(t.catId ? cat() : emp ? { code:'2130', name:`حقوق پرداختنی — ${pname}` } : { code:'2110', name:`حساب‌های پرداختنی — ${pname}` }); cr(acc(t.accountId)); }
  return L;
}
/* سرفصل‌ها به ترتیب درختی: [{c, depth}] */
function finCatTree(types, onlyActive){
  const list = FIN.cats.filter(c=>types.includes(c.type) && (!onlyActive || c.active)).sort((a,b)=>a.sortOrder-b.sortOrder || a.id-b.id);
  const out = [];
  list.filter(c=>!c.parentId || !list.some(p=>p.id===c.parentId)).forEach(c=>{ out.push({ c, depth:0 }); list.filter(k=>k.parentId===c.id).forEach(k=>out.push({ c:k, depth:1 })); });
  return out;
}
/* عنوان سرفصل بدون توضیحِ داخل پرانتز */
const catShort = n => String(n||'').replace(/\s*[\(（][^)）]*[\)）]\s*$/, '').trim() || String(n||'');
function finSubject(t){
  if(t.kind==='transfer') return 'انتقال بین حساب‌ها';
  const c = finCat(t.catId);
  if(c) return catShort(c.name);
  if(t.saleId){ const s = saleById(t.saleId); return s ? `تسویهٔ فاکتور ${faDigits(saleNo(s))}` : 'تسویهٔ فاکتور'; }
  if(t.purchaseId){ const p = invPurchase(t.purchaseId); return p ? `تسویهٔ خرید ${faDigits(p.docNo)}` : 'تسویهٔ خرید'; }
  return t.kind==='receipt' ? 'دریافت از طرف حساب' : 'پرداخت به طرف حساب';
}
function finKindBadge(k){ return stPill(finKindLabel(k), k==='receipt' ? 'g' : k==='payment' ? 'r' : 'b'); }
function finAmountHtml(t){
  const sign = t.kind==='receipt' ? '+' : t.kind==='payment' ? '−' : '';
  return `<span class="num fin-amt fin-a-${t.kind}">${sign}${fmtMoney(t.amount)}</span>`;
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
/* ایندکس واقعی‌ها: یک‌بار برای هر نسخهٔ داده ساخته می‌شود (به‌جای پیمایش همهٔ فروش‌ها، خریدها و اسناد برای هر سرفصل و هر ماه — داشبورد و بودجه ده‌ها هزار بار صدایش می‌زدند) */
let FINACT_IDX = null, FINACT_SIG = '';
function finActIndex(){
  const sig = [DATA_VER, SALES.length, FIN.txns.length, INV.purchases.length].join('|');
  if(FINACT_IDX && FINACT_SIG===sig) return FINACT_IDX;
  const add = (M, k, v)=>M.set(k, (M.get(k)||0) + v), X = { sales:new Map(), pexp:new Map(), pstock:new Map(), tx:new Map() };
  SALES.forEach(s=>add(X.sales, s.year + '|' + (MONTHS.indexOf(s.month)+1), finSaleRevenue(s)));
  INV.purchases.forEach(p=>{
    const m = Math.floor((p.key%10000)/100), u = p.unitId||0, base = p.year + '|' + m + '|';
    invItemsOf(p.id).forEach(i=>{
      if(i.kind==='stock'){ const v = invLineNet(i); add(X.pstock, base + 'A', v); if(u) add(X.pstock, base + u, v); }
      else if(i.kind==='expense'){ const v = invLineNet(i); add(X.pexp, base + 'A|' + i.catId, v); if(u) add(X.pexp, base + u + '|' + i.catId, v); }
    });
  });
  FIN.txns.forEach(t=>{
    const base = t.kind + '|' + t.catId + '|' + t.year + '|' + finMonthOf(t) + '|', d = finDone(t) ? 1 : 0, u = t.unitId||0;
    add(X.tx, base + 'A|' + d, t.amount); if(u) add(X.tx, base + u + '|' + d, t.amount);
  });
  FINACT_IDX = X; FINACT_SIG = sig; return X;
}
function finActual(c, unitId, year, m1, m2){
  const r = { done:0, open:0 }, X = finActIndex(), U = unitId ? String(unitId) : 'A';
  if(c.sys==='sales' && unitId) return r;
  const kind = c.type==='income' ? 'receipt' : 'payment';
  for(let m = m1; m <= m2; m++){
    if(c.sys==='sales') r.done += X.sales.get(year + '|' + m) || 0;
    if(c.type==='purchase'){ r.done += X.pstock.get(year + '|' + m + '|' + U) || 0; continue; }
    if(c.type==='expense') r.done += X.pexp.get(year + '|' + m + '|' + U + '|' + c.id) || 0;
    const k = kind + '|' + c.id + '|' + year + '|' + m + '|' + U + '|';
    r.done += X.tx.get(k + '1') || 0; r.open += X.tx.get(k + '0') || 0;
  }
  return r;
}
/* سرفصل بودجه = سرفصل والد: عملکردش جمع خودش و زیرسرفصل‌هایش است (بودجه را می‌شود فقط روی والد گذاشت، بی‌نیاز از ریزِ هزینه‌ها) */
function finFamily(c){ return c.type==='expense' ? [c.id, ...FIN.cats.filter(k=>k.parentId===c.id).map(k=>k.id)] : [c.id]; }
function finActualRoll(c, unitId, year, m1, m2){
  const r = { done:0, open:0 };
  finFamily(c).forEach(id=>{ const k = finCat(id); if(!k) return; const a = finActual(k, unitId, year, m1, m2); r.done += a.done; r.open += a.open; });
  return r;
}
/* سرفصلی که بودجهٔ یک سرفصل را نگه می‌دارد: خودش، وگرنه والدش (اگر والد بودجه دارد) */
function finBudgetHolder(catId, unitId, year){
  const has = id => FIN.budgets.some(b=>b.catId===id && b.unitId===unitId && b.year===year);
  const c = finCat(catId); if(!c) return null;
  if(has(c.id)) return c;
  const p = c.parentId ? finCat(c.parentId) : null;
  return p && has(p.id) ? p : null;
}
/* وضعیت بودجه برای فرم پرداخت (انباشته تا پایان ماهِ پرداخت) */
function finBudgetStatus(catId, unitId, year, m, exceptId, exceptPurchaseId){
  unitId = +unitId || 0;
  const c0 = finCat(catId);
  if(!c0 || !['expense','purchase'].includes(c0.type)) return null;
  /* بودجهٔ شرکت (بدون واحد) هم کنترل می‌شود: اسناد بدون واحد زیر همان حساب می‌شوند */
  const c = finBudgetHolder(catId, unitId, year); if(!c) return null;
  const fam = finFamily(c), budget = finBudgetSum(c.id, unitId, year, 1, m);
  /* از اولین ماهِ بودجه‌دار (بودجه‌ای که از میانهٔ سال گذاشته شده، هزینهٔ ماه‌های قبل را نمی‌شمارد) */
  const m0 = Math.min(...FIN.budgets.filter(b=>b.catId===c.id && b.unitId===unitId && b.year===year).map(b=>b.month));
  if(m < m0) return null;
  let done = 0, open = 0;
  FIN.txns.forEach(t=>{ if(t.kind!=='payment' || !fam.includes(t.catId) || (+t.unitId||0)!==unitId || t.year!==year || finMonthOf(t)>m || finMonthOf(t)<m0 || t.id===exceptId) return; if(finDone(t)) done += t.amount; else open += t.amount; });
  INV.purchases.forEach(p=>{ const pm = Math.floor((p.key%10000)/100); if(p.id===exceptPurchaseId || (+p.unitId||0)!==unitId || p.year!==year || pm>m || pm<m0) return;
    invItemsOf(p.id).forEach(i=>{ if(c.type==='purchase' ? i.kind==='stock' : (i.kind==='expense' && fam.includes(i.catId))) done += invLineNet(i); }); });
  return { cat:c, budget, done, open, left: budget - done - open };
}
function finPctClass(p){ return p>1 ? 'over' : p>=.9 ? 'warn' : 'ok'; }

/* ======================= صفحه ======================= */
function setFinTab(t){ state.finTab = t; render(); }
function finNotes(){
  if(!FIN.ready) return `<div class="tf-note tf-keep" style="margin-bottom:14px">اطلاعات مالی از دیتابیس خوانده نشد${FIN.readyError ? `: <span dir="ltr" class="fin-dim">${mkEsc(FIN.readyError)}</span>` : ''} — از «تنظیمات › سیستم › دیتابیس» مایگریشن‌های اجرانشده را اجرا کنید.</div>`;
  if(!FIN.allUnits && !finMyUnitId()) return `<div class="tf-note tf-keep" style="margin-bottom:14px">واحد شما در پروفایل کاربری مشخص نیست؛ مدیر سیستم باید در «کاربرها» واحد شما را تعیین کند تا حساب‌ها و بودجهٔ واحدتان را ببینید.</div>`;
  return '';
}
function finUnitPicker(allLabel){
  if(!FIN.allUnits) return '';
  return pgSelectHtml('finUnit', [['', allLabel||'همهٔ واحدها'], ...BUSINESS_UNITS.map(u=>[String(u.id), u.name])], state.finUnit||'', "state.finUnit='%V%';render()");
}

/* ---- دریافت و پرداخت ---- */
/* مالی › دریافت / پرداخت / انتقال: یک صفحه برای هر نوع (kind) */
function finTxnsHtml(kind){
  kind = ['receipt','payment','transfer'].includes(kind) ? kind : 'receipt';
  const P = finPeriod();
  const scope = finTxnsInScope().filter(t=>t.kind===kind && inScope(t));
  const list = scope.filter(t=>t.key>=P.a && t.key<=P.b);
  const kindLabel = mkLabel(FIN_KINDS, kind);
  const party = t => t.personId ? personLabel(custById(t.personId)) : '';
  const accTxt = t => t.kind==='transfer' ? `${(finAcc(t.accountId)||{}).name||'—'} ← ${(finAcc(t.toAccountId)||{}).name||'—'}` : ((finAcc(t.accountId)||{}).name||'—');
  const cols = [
    { id:'no', label:'شماره', width:64, sort:t=>t.docNo, cell:t=>`${faDigits(t.docNo)}${t.lockedAt ? `<span class="dt-lock" title="تأیید و قفل‌شده">${DOC_ICO.lock}</span>` : ''}` },
    { id:'date', label:'تاریخ', width:96, range:'date', sort:t=>t.key, cell:t=>fmtDateShort(t.day, t.month, t.year) },
    ...(kind==='transfer' ? [] : [{ id:'party', label:'طرف حساب', align:'right', keepDigits:true, sort:party, filter:true, text:party, cell:t=>t.personId ? partyLinkHtml(t.personId) : '—' }]),
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:finSubject, cell:finSubject },
    { id:'note', label:'شرح', align:'right', keepDigits:true, ellipsis:true, filter:true, text:t=>t.note||'', cell:t=>t.note ? String(t.note).replace(/</g,'&lt;') : '—' },
    { id:'account', label:'حساب', keepDigits:true, filter:true, text:accTxt, cell:accTxt },
    { id:'method', label:'روش', filter:true, text:t=>mkLabel(FIN_METHODS, t.method), cell:t=>`${mkLabel(FIN_METHODS, t.method)}${t.method==='cheque' && t.dueYear ? `<span class="fin-sub">سررسید ${fmtDateShort(t.dueDay, t.dueMonth, t.dueYear)}</span>` : ''}` },
    { id:'amount', label:'مبلغ (تومان)', range:'num', sort:t=>t.amount, cell:finAmountHtml, total:L=>`<span class="num fin-amt">${fmtMoney(L.reduce((s,t)=>s+t.amount, 0))}</span>` },
    ...(kind==='transfer' ? [] : [docApprovalCol('txn')]),
    { id:'createdBy', label:'ثبت‌کننده', defaultHidden:true, filter:true, text:t=>docUserName(t.createdBy), cell:t=>docUserName(t.createdBy)||'—' },
  ];
  const tk = 'finTxns_'+kind;
  return pageShell({ title:kindLabel, tableKey:tk, tools:`${dateFilterDropdownHtml('fin')}${dtToolsHtml(tk, cols)}${finCanCreate(kind)? `<button class="btn" onclick="openFinTxn('new','${kind}')">+ ثبت ${kindLabel}</button>` : ''}`,
    body:`${finNotes()}${dentikTable(tk, { bulkDelete:{ action:'fin_txn_delete', body:t=>({id:t.id}), can:()=>perm(kind+'.delete'), after:()=>Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]) }, cols, list, totals:true, lockType:'txn', emptyText:`در این دوره سند ${kindLabel} ثبت نشده`, rowClick:t=>`openFinTxn(${t.id})` })}` });
}

/* ---- فرم دریافت / پرداخت / انتقال ---- */
function openFinTxn(id, kind, pre){
  const t = id==='new' ? null : FIN.txns.find(x=>x.id===+id);
  if(id!=='new' && !t){ if(!FIN.loaded){ finEnsure(); } return; }
  sfForgetInputs('closeFinTxn');
  pre = pre || {};
  state.finTxnForm = t ? t.id : 'new';
  state.finTxnKind = t ? t.kind : (kind||'payment');
  state.finTxnStatus = t ? (t.rawStatus||t.status) : (pre.status||'done');
  state.finTxnPerson = t ? t.personId : (pre.personId||0);
  state.finTxnSale = t ? t.saleId : (pre.saleId||0);
  state.finTxnPurchase = t ? t.purchaseId : (pre.purchaseId||0);
  state.finTxnFile = t && t.filePath ? { path:t.filePath, name:t.fileName } : null;
  state.finTxnPre = pre;
  if(!FIN.loaded){ finEnsure(); }
  render();
  if(!t) setTimeout(()=>{ const el = document.getElementById('ft-amount'); if(el && !el.value) el.focus(); }, 30);
}
function closeFinTxn(){ if(state.finTxnInline){ state.finTxnInline = false; state.saleAct = null; } state.finTxnForm = null; state.finTxnPre = null; state.finTxnFile = null; render(); }
function finTxnHarvest(){ const el = document.getElementById('cc-fin-id'); if(el) state.finTxnPerson = +el.value||0; const s = document.getElementById('ft-sale'); if(s) state.finTxnSale = +s.value||0; const p = document.getElementById('ft-pur'); if(p) state.finTxnPurchase = +p.value||0; }
function setFinTxnKind(k){ finTxnHarvest(); state.finTxnKind = k; if(k!=='receipt') state.finTxnSale = 0; if(k!=='payment') state.finTxnPurchase = 0; SF_DIRTY.closeFinTxn = true; render(); }
function finTxnRefresh(){ finTxnHarvest(); render(); }
CC_ON_PICK.fin = id => { state.finTxnPerson = +id||0; state.finTxnSale = 0; state.finTxnPurchase = 0; render(); };
function finTxnPickPurchase(el){
  state.finTxnPurchase = +el.value||0;
  const p = invPurchase(state.finTxnPurchase), amt = document.getElementById('ft-amount');
  if(p && amt){ const own = FIN.txns.find(x=>x.id===+state.finTxnForm); const pd = invPaid(p.id); const left = invPurchaseTotal(p.id) - pd.paid - pd.open + (own && own.purchaseId===p.id ? own.amount : 0); if(left>0) amt.value = moneyIn(left); }
  render();
}
function finTxnPickSale(el){
  state.finTxnSale = +el.value||0;
  const s = SALES.find(x=>+x.id===state.finTxnSale);
  const amt = document.getElementById('ft-amount');
  if(s && amt){ const left = saleTotal(s.id) - finSalePaid(s.id, +state.finTxnForm||0) - finSaleOpen(s.id, +state.finTxnForm||0); if(left>0) amt.value = moneyIn(left); }
  render();
}
function finAmountInput(el){
  const v = parseFa(el.value); el.value = v ? fmtNum(v) : '';
  const w = document.getElementById('ft-words'); if(w) w.textContent = v ? `${faNumWords(v)} ${curInWord()}` : '';   /* عدد همان واحد ورود است */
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
  if(!t) return finCanCreate(state.finTxnKind || 'receipt');
  if(t.lockedAt || t.reconciled) return false;   /* تأییدشده: تا لغو تأیید فقط‌خواندنی */
  if(finLockKey() && t.key<=finLockKey()) return false;
  if(!perm(`${t.kind}.edit`) || !inScope(t)) return false;
  return true;   /* هر کسی که دسترسی ویرایش این نوع سند را دارد (و سند در دامنهٔ دیدش است) می‌تواند ویرایش کند؛ ثبت‌کننده مهم نیست */
}
/* چرا فرم فقط‌خواندنی است؟ (بدون این توضیح، دکمهٔ ثبت بی‌صدا نمی‌آمد) */
function finTxnRoReason(t){
  if(!t) return finCanCreate(state.finTxnKind || 'receipt') ? '' : 'دسترسی ثبت این نوع سند را ندارید.';
  if(t.lockedAt) return 'این سند تأیید و قفل شده است؛ در «حسابداری › تأیید اسناد» قفلش را باز کنید.';
  if(t.reconciled) return 'این سند تأیید حسابداری شده است؛ اول تأیید را لغو کنید.';
  if(finLockKey() && t.key<=finLockKey()) return 'تاریخ سند در دورهٔ قفل‌شده (حسابداری › تنظیمات) است.';
  if(!perm(`${t.kind}.edit`)) return `دسترسی «ویرایش ${finKindLabel(t.kind)}» را ندارید.`;
  if(!inScope(t)) return 'این سند خارج از دامنهٔ مشاهدهٔ شماست (فقط خودتان یا تیمتان).';
  return '';
}
function finBudgetBarHtml(st, amount){
  if(!st) return '';
  const used = st.done + st.open + (amount||0), p = st.budget ? used/st.budget : (used ? 2 : 0);
  const after = st.left - (amount||0);
  const block = after<0 && st.cat.ctrl && !perm('payment.overbudget');
  return `<div class="fin-bud ${after<0?'is-over':''}">
    <div class="fin-bud-h"><span>بودجهٔ «${st.cat.name}»${FIN.allUnits? ` — ${finUnitName(+((document.getElementById('ft-unit')||{}).value)||finScopeUnit())}` : ''} تا پایان این ماه</span><b class="num">${fmtMoney(Math.max(0, st.left))} <small>مانده از ${fmtMoney(st.budget)}</small></b></div>
    <div class="fin-bar"><i class="${finPctClass(p)}" style="width:${Math.min(100, Math.round(p*100))}%"></i></div>
    <div class="fin-bud-f">${st.open? `تعهدشده: ${fmtMoney(st.open)} — ` : ''}${amount? (after<0 ? `<b>${fmtMoney(-after)} تومان بیش از بودجه</b>${block? ' — این سرفصل کنترلی است و پرداخت بیش از بودجه مجاز نیست' : ''}` : `بعد از این پرداخت: ${fmtMoney(after)} تومان`) : ''}</div>
  </div>`;
}
function finTxnFormHtml(){
  if(!state.finTxnForm) return '';
  /* دریافتی که از ردیف کارهای فاکتور باز شده داخل خود فرم فروش نشان داده می‌شود */
  if(state.finTxnInline && !SF_INLINE && state.saleModalOpen) return '';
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
  const curAmount = v('ft-amount')!==undefined ? moneyOut(v('ft-amount')) : (t ? t.amount : (pre.amount||0));
  const curAccount = v('ft-account')!==undefined ? +v('ft-account') : (t ? t.accountId : (pre.accountId || 0));
  const curCat = v('ft-cat')!==undefined ? +v('ft-cat') : (t ? t.catId : (pre.catId||0));
  const defUnit = t ? t.unitId : (pre.unitId || (FIN.allUnits ? (+state.finUnit || (finAcc(curAccount)||{}).unitId || finMyUnitId()) : finMyUnitId()));
  const curUnit = (finAcc(curAccount)||{}).unitId || (FIN.allUnits ? defUnit : finMyUnitId());   /* واحد در فرم نیست: از حساب می‌آید */
  const curYear = v('cal-date-year-fintx') || d.year, curMonth = v('cal-date-month-fintx') || d.month;
  /* حساب تنخواه فقط از «تنخواه» هزینه می‌گیرد؛ در دریافت/پرداخت عادی نیست (انتقال به تنخواه = شارژ) */
  const accounts = FIN.accounts.filter(a=>(a.active || (t && [t.accountId, t.toAccountId].includes(a.id))) && (kind==='transfer' || a.kind!=='petty' || (t && t.accountId===a.id)));
  const accOpts = list => list.map(a=>[a.id, finAccLabel(a)]);
  const catTypes = kind==='payment' ? ['expense','balance'] : ['income','balance'];
  const catOpts = finCatTree(catTypes, true).filter(x=>x.c.sys!=='sales' && (finCatAllowed(x.c) || x.c.id===curCat)).map(x=>`<option value="${x.c.id}" ${curCat===x.c.id?'selected':''}>${x.depth? '— ' : ''}${x.c.code ? faDigits(x.c.code) + ' ' : ''}${catShort(x.c.name)}</option>`).join('');
  const person = state.finTxnPerson;
  const sales = person ? SALES.filter(s=>+s.customerId===+person).map(s=>({ s, left: saleTotal(s.id) - finSalePaid(s.id, t? t.id : 0) - finSaleOpen(s.id, t? t.id : 0) })).filter(x=>x.left>0 || +x.s.id===state.finTxnSale) : [];
  const purchases = kind==='payment' && person ? INV.purchases.filter(p=>p.supplierId===+person).map(p=>{ const pd = invPaid(p.id); const own = t && t.purchaseId===p.id ? t.amount : 0;
    return { p, left: invPurchaseTotal(p.id) - pd.paid - pd.open + own }; }).filter(x=>x.left>0 || x.p.id===state.finTxnPurchase) : [];
  const budget = kind==='payment' && curCat ? finBudgetStatus(curCat, curUnit, curYear, MONTHS.indexOf(curMonth)+1, t? t.id : 0, 0) : null;
  const method = v('ft-method')!==undefined ? v('ft-method') : (t ? t.method : 'transfer');
  const pname = person ? personLabel(custById(+person)) : '';
  const locked = t && finLockKey() && t.key<=finLockKey();
  /* معین انتخاب‌شده تفصیل‌پذیر نباشد ← طرف حساب غیرفعال؛ بدون معین (تسویه/پیش‌پرداخت) یا معینِ تفصیل‌پذیر ← فعال و اجباری */
  const partyOff = kind!=='transfer' && !state.finTxnSale && !state.finTxnPurchase && !!curCat && !finCatIsDetail(finCat(curCat)) && !(t && t.personId);   /* سند قدیمی که طرف حساب دارد، طرف حسابش را نگه می‌دارد (اصلاح تاریخ و … آن را پاک نکند) */
  const body = `
    <!-- هر نوع (دریافت / پرداخت / انتقال) فرم جدای خودش را دارد؛ نوع از تبی که فرم از آن باز شده می‌آید -->
    ${ro ? `<div class="tf-note tf-keep">فقط‌خواندنی: ${finTxnRoReason(t)}</div>` : ''}
    ${locked && !ro ? `<div class="tf-note">این سند در دورهٔ قفل‌شده است و قابل تغییر نیست.</div>` : ''}
    ${t && t.reconciled ? `<div class="tf-note">این سند تأیید شده و قابل ویرایش نیست؛ برای تغییر، اول در «حسابداری › تأیید اسناد» تأییدش را لغو کنید.</div>` : ''}
    <!-- ترتیب استاندارد: تاریخ، مبلغ، توضیحات، از حساب، بابت (سرفصل)، طرف حساب، شیوه، شمارهٔ پیگیری، پیوست -->
    <div class="sf-row">
      <div class="field ft-date"><label>تاریخ</label>${calendarPopupHtml('fintx', d.year, d.month, d.day)}</div>
      <div class="field"><label>مبلغ (تومان)</label><input id="ft-amount" class="num fin-amount-in" inputmode="numeric" placeholder="۰" ${dis} value="${curAmount? moneyIn(curAmount) : ''}" oninput="finAmountInput(this)" onchange="finTxnRefresh()"/>
        <div class="de-hint" id="ft-words">${moneyWords(curAmount)}</div></div>
    </div>
    <div class="field"><label>شرح</label><input id="ft-note" ${dis} value="${t ? String(t.note).replace(/"/g,'&quot;') : String(pre.note||'').replace(/"/g,'&quot;')}"/></div>
    <div class="sf-row">
      <div class="field"><label>${kind==='transfer' ? 'از حساب' : kind==='receipt' ? 'به حساب' : 'از حساب'}</label>${mkSelectHtml('ft-account', accOpts(accounts), curAccount, 'انتخاب حساب', `${dis} onchange="finTxnRefresh()"`)}</div>
      ${kind==='transfer' ? `<div class="field"><label>به حساب</label>${mkSelectHtml('ft-to', accOpts(accounts.filter(a=>a.id!==curAccount)), t ? t.toAccountId : (pre.toAccountId||''), 'انتخاب حساب', dis)}</div>` : ''}
    </div>
    ${kind!=='transfer' ? `
    <div class="sf-row">
      ${kind==='receipt' && sales.length ? `<div class="field"><label>بابت فاکتور</label><select id="ft-sale" ${dis} onchange="finTxnPickSale(this)"><option value="">بدون فاکتور</option>${sales.map(x=>`<option value="${x.s.id}" ${+x.s.id===state.finTxnSale?'selected':''}>فاکتور ${faDigits(saleNo(x.s))} — ${fmtDateShort(x.s.day, x.s.month, x.s.year)} — مانده ${fmtMoney(Math.max(0, x.left))}</option>`).join('')}</select></div>` : ''}
      ${kind==='payment' && purchases.length ? `<div class="field"><label>بابت فاکتور خرید</label><select id="ft-pur" ${dis} onchange="finTxnPickPurchase(this)"><option value="">بدون فاکتور</option>${purchases.map(x=>`<option value="${x.p.id}" ${x.p.id===state.finTxnPurchase?'selected':''}>خرید ${faDigits(x.p.docNo)} — ${fmtDateShort(x.p.day, x.p.month, x.p.year)} — مانده ${fmtMoney(Math.max(0, x.left))}</option>`).join('')}</select></div>` : ''}
      ${(kind==='receipt' && state.finTxnSale) || (kind==='payment' && state.finTxnPurchase) ? `<div class="field"><label>${kind==='receipt' ? 'دریافت' : 'پرداخت'} بابت (سرفصل)</label><div class="tf-static">${kind==='receipt' ? faDigits(RPT_ACC.ar[0])+' '+RPT_ACC.ar[1] : faDigits(RPT_ACC.ap[0])+' '+RPT_ACC.ap[1]} — تسویه فاکتور انتخاب‌شده</div></div>` : `<div class="field"><label>${kind==='receipt' ? 'دریافت' : 'پرداخت'} بابت (سرفصل)</label><select id="ft-cat" ${dis} onchange="finTxnRefresh()"><option value="">${person ? (kind==='receipt' ? `${faDigits(RPT_ACC.ar[0])} ${RPT_ACC.ar[1]} — تسویه / پیش‌دریافت از طرف حساب` : `${faDigits(RPT_ACC.ap[0])} ${RPT_ACC.ap[1]} — تسویه / پیش‌پرداخت به طرف حساب`) : 'انتخاب حساب معین'}</option>${catOpts}</select></div>`}
    </div>
    ${finBudgetBarHtml(budget, curAmount)}` : ''}
    ${kind!=='transfer' ? `<div class="field"><label>${kind==='receipt' ? 'دریافت از' : 'پرداخت به'} (طرف حساب)${partyOff ? '' : ' <span class="fin-req" title="اجباری">*</span>'}</label>${ro ? `<div class="tf-static">${person? customerLinkHtml(person) : '—'}</div>` : partyOff ? `<div class="tf-static fin-dim">این سرفصل تفصیل‌پذیر نیست؛ انتخاب طرف حساب لازم نیست</div>` : customerComboHtml('fin', person||'')}</div>` : ''}
    <div class="sf-row">
      <div class="field"><label>${kind==='receipt' ? 'شیوهٔ دریافت' : kind==='payment' ? 'شیوهٔ پرداخت' : 'شیوهٔ انتقال'}</label><select id="ft-method" ${dis} onchange="finTxnRefresh()">${FIN_METHODS.map(([k,l])=>`<option value="${k}" ${method===k?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>شمارهٔ پیگیری</label>${latinNumInputHtml('ft-ref', t ? t.refNo : '', 'text')}</div>
    </div>
    ${method==='cheque' ? `<div class="sf-row">
      <div class="field"><label>شمارهٔ چک</label>${latinNumInputHtml('ft-cheque', t ? t.chequeNo : '')}</div>
      <div class="field"><label>سررسید</label>${calendarPopupHtml('finduetx', t && t.dueYear || d.year, t && t.dueMonth || d.month, t ? t.dueDay : '')}</div>
    </div>
    <div class="sf-row"><div class="field"><label>شمارهٔ صیاد</label>${latinNumInputHtml('ft-sayad', t ? t.sayadNo : '', 'numeric', '۱۶ رقم')}</div>
      <div class="field"><label>زنجیرهٔ انتقال</label><div class="tf-static">${t && t.spentTo ? `انتقال به ${partyLinkHtml(t.spentTo.personId)} — <a class="cust-link" onclick="openFinTxn(${t.spentTo.id})">پرداخت ${faDigits(t.spentTo.docNo)}</a>` : t && t.spentFrom ? `چک دریافتی از ${partyLinkHtml(t.spentFrom.personId)} — <a class="cust-link" onclick="openFinTxn(${t.spentFrom.id})">دریافت ${faDigits(t.spentFrom.docNo)}</a>` : '—'}</div></div></div>` : ''}
    ${docMetaFieldsHtml('ft', t, dis)}
    <div class="sf-row">
      <div class="field"><label>پیوست (${kind==='receipt' ? 'فیش دریافت' : kind==='payment' ? 'رسید پرداخت' : 'رسید انتقال'})</label>${state.finTxnFile ? `<div class="tf-static fin-file"><a href="${state.finTxnFile.path}" target="_blank" rel="noopener">${state.finTxnFile.name||'فایل'}</a>${ro? '' : `<button type="button" title="حذف پیوست" onclick="finTxnRemoveFile()">×</button>`}</div>` : (ro ? '<div class="tf-static">—</div>' : `<input type="file" onchange="finTxnUpload(this)"/>`)}</div>
    </div>`;
  return stdFormHtml({ entity: isEdit ? `${finKindLabel(t.kind)} ${faDigits(t.docNo)}` : finKindLabel(kind), isEdit, name: isEdit ? (pname || finSubject(t)) : '', width:620, z:1300, readOnly:ro, formKey:'finTxn', actions: isEdit && finDone(t) ? [{ ico:ICO.doc, label:'سند حسابداری', js:`finShowJournal(${t.id})`, ord:60 }] : [], recordId: isEdit ? t.id : null, links: isEdit ? docLinksHtml('txn', t) : '', tools: isEdit ? docToolsHtml('txn', t) : '',
    onSave: ro ? null : 'saveFinTxn()', onClose:'closeFinTxn', onDelete: isEdit && !ro ? `deleteFinTxn(${t.id})` : null, body });
}
function finShowJournal(id){
  const t = FIN.txns.find(x=>x.id===+id); if(!t) return;
  const bg = document.createElement('div'); bg.className = 'dk-confirm-bg'; bg.onclick = e=>{ if(e.target===bg) bg.remove(); };
  bg.innerHTML = `<div class="dk-confirm" style="min-width:420px;max-width:92vw"><div class="dk-confirm-t" style="font-weight:700;margin-bottom:10px">سند حسابداری ${faDigits(t.docNo||'')}</div><table class="fin-jr"><thead><tr><th>کد</th><th>حساب</th><th>بدهکار</th><th>بستانکار</th></tr></thead><tbody>${finJournal(t).map(l=>`<tr><td class="num">${faDigits(l.code)}</td><td>${l.name}</td><td class="num">${l.debit? fmtMoney(l.debit) : ''}</td><td class="num">${l.credit? fmtMoney(l.credit) : ''}</td></tr>`).join('')}</tbody></table><div class="dk-confirm-b"><button type="button" class="btn secondary" onclick="this.closest('.dk-confirm-bg').remove()">بستن</button></div></div>`;
  document.body.appendChild(bg);
}
async function saveFinTxn(){
  finTxnHarvest();
  const v = id => (document.getElementById(id)||{}).value || '';
  const kind = state.finTxnKind, isEdit = state.finTxnForm!=='new';
  const amount = moneyOut(v('ft-amount'));
  if(!(amount>0)){ alert('مبلغ را وارد کنید.'); return; }
  const day = v('cal-date-day-fintx'); if(!day){ alert('تاریخ را انتخاب کنید.'); return; }
  if(!v('ft-account')){ alert('حساب را انتخاب کنید.'); return; }
  if(kind==='transfer' && !v('ft-to')){ alert('حساب مقصد را انتخاب کنید.'); return; }
  const catId = kind==='transfer' || (kind==='receipt' && state.finTxnSale) || (kind==='payment' && state.finTxnPurchase) ? '' : v('ft-cat');
  const keepParty = isEdit && !!(FIN.txns.find(x=>x.id===state.finTxnForm)||{}).personId;
  const partyOff = kind!=='transfer' && !!catId && !finCatIsDetail(finCat(+catId)) && !keepParty;
  if(kind!=='transfer' && !partyOff && !(+state.finTxnPerson)){ alert(catId ? 'این سرفصل تفصیل‌پذیر است؛ طرف حساب (تفصیلی) را انتخاب کنید.' : 'طرف حساب (شخص) را انتخاب کنید؛ دریافت و پرداخت بدون طرف حساب ثبت نمی‌شود.'); return; }
  const personId = kind==='transfer' || partyOff ? '' : (state.finTxnPerson||'');
  if(catId && kind!=='transfer' && !isEdit && !await dkConfirm(`سرفصل (معین) انتخاب شده است؛ با این انتخاب حساب «طرف حساب» ${kind==='payment'?'بدهکار':'بستانکار'} نمی‌شود و فقط به همان سرفصل ثبت می‌شود.\nاگر این ${kind==='payment'?'پرداخت بابت تسویهٔ بدهی به طرف حساب':'دریافت بابت تسویهٔ طلب از طرف حساب'} است، سرفصل را خالی بگذارید. ادامه می‌دهید؟`)) return;
  const unitId = kind==='transfer' ? '' : ((finAcc(v('ft-account'))||{}).unitId || (FIN.allUnits ? '' : finMyUnitId()));   /* واحدِ سند از حساب می‌آید */
  const year = v('cal-date-year-fintx'), month = v('cal-date-month-fintx');
  if(kind==='payment' && catId){
    const st = finBudgetStatus(+catId, +unitId, year, MONTHS.indexOf(month)+1, isEdit ? state.finTxnForm : 0, 0);
    if(st && st.left - amount < 0 && st.cat.ctrl && !perm('payment.overbudget')){ alert(`این پرداخت از بودجهٔ «${st.cat.name}» بیشتر است و این سرفصل کنترلی است.\nمانده بودجه: ${fmtMoney(Math.max(0, st.left))} ${curWord()}`); return; }
  }
  const body = { kind, amount, year, month, day, accountId:v('ft-account'), toAccountId: kind==='transfer' ? v('ft-to') : '', unitId, categoryId:catId, personId,
    saleId: kind==='receipt' ? (state.finTxnSale||'') : '', purchaseId: kind==='payment' ? (state.finTxnPurchase||'') : '', method:v('ft-method'), refNo:readLatinNum('ft-ref'), chequeNo:readLatinNum('ft-cheque'), sayadNo:readLatinNum('ft-sayad'),
    dueYear: v('ft-method')==='cheque' ? v('cal-date-year-finduetx') : '', dueMonth: v('ft-method')==='cheque' ? v('cal-date-month-finduetx') : '', dueDay: v('ft-method')==='cheque' ? v('cal-date-day-finduetx') : '',
    costCenterId: '', status: state.finTxnStatus||'done', note:v('ft-note'), ownerId:v('ft-owner'), filePath: state.finTxnFile ? state.finTxnFile.path : '', fileName: state.finTxnFile ? state.finTxnFile.name : '',
    reconciled: isEdit ? !!(FIN.txns.find(x=>x.id===state.finTxnForm)||{}).reconciled : false };   /* تأیید فقط در «حسابداری › مغایرت‌گیری» */
  if(isEdit) body.id = state.finTxnForm;
  try{
    await api('fin_txn_save', {method:'POST', body});
    await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]);
    showToast(isEdit ? 'ثبت شد' : `${finKindLabel(kind)} ثبت شد`);
    closeFinTxn();
    return true;
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteFinTxn(id){
  if(!await dkConfirm('این سند حذف شود؟')) return;
  try{ await api('fin_txn_delete', {method:'POST', body:{id}}); await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]); SF_DIRTY.closeFinTxn = false; closeFinTxn(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- حساب‌ها ---- */
/* تنخواه‌دار فقط از کارمندانِ در حال همکاری (پروندهٔ منابع انسانی؛ شخصِ ادغام‌شده یا بدون پیوند هم پیدا می‌شود) */
function pettyHolderOptions(a){
  if(typeof hrEnsure==='function') hrEnsure();
  const keep = a ? +a.personId : 0, byId = new Map(), byName = new Map();
  CUSTOMERS.forEach(c=>{ byId.set(+c.id, c); if(personHasRole(c, 'employee') && !c.mergedInto) byName.set(srchNorm(c.name||'').replace(/ /g,''), c); });
  const real = c => { for(let i=0; c && c.mergedInto && i<5; i++) c = byId.get(+c.mergedInto) || null; return c; };   /* شخص ادغام‌شده → شخص اصلی */
  const out = new Map();
  if(typeof HR!=='undefined' && HR.loaded){
    /* فقط کارمندانی که الان «در حال همکاری»اند (قطع همکاری نه) */
    HR.employees.filter(e=>e.active!==false && e.status!=='terminated').forEach(e=>{
      const c = real(byId.get(+e.personId)) || byName.get(srchNorm(e.name||'').replace(/ /g,''));
      if(c) out.set(+c.id, [c.id, personLabel(c)]);
    });
  }
  const cur = keep && real(byId.get(keep)); if(cur && !out.has(+cur.id)) out.set(+cur.id, [cur.id, personLabel(cur)]);   /* تنخواه‌دار فعلیِ حساب همیشه می‌ماند */
  return [...out.values()];
}
function finAccountsHtml(){
  const list = finAccountsInScope();   /* همهٔ حساب‌ها (بانک، صندوق، تنخواه) با هم؛ فقط نوعشان فرق دارد */
  /* ستون‌های استاندارد حساب: نوع، عنوان، صاحب حساب، شماره حساب، مسئول، مانده اول دوره و در آخر موجودی */
  const holder = a => a.holderName || (a.kind==='petty' && a.personId ? personLabel(custById(a.personId)) : '');
  const owner = a => a.ownerUserId ? ((APP_USERS.find(u=>String(u.id)===a.ownerUserId)||{}).fullName||'') : '';
  const cols = [
    { id:'kind', label:'نوع', filter:true, sort:a=>a.kind, text:a=>mkLabel(FIN_ACC_KINDS, a.kind), cell:a=>mkLabel(FIN_ACC_KINDS, a.kind) },
    { id:'name', label:'عنوان', align:'right', strong:true, keepDigits:true, sort:a=>a.name, filter:true, text:a=>a.name, cell:a=>`${a.name}${a.active? '' : ' <span class="fin-sub">غیرفعال</span>'}` },
    { id:'holder', label:'صاحب حساب', align:'right', keepDigits:true, sort:holder, filter:true, text:holder, cell:a=>a.kind==='petty' && a.personId && !a.holderName ? partyLinkHtml(a.personId) : (mkEsc(holder(a))||'—') },
    { id:'status', label:'وضعیت حساب', filter:'select', options:[['all','همهٔ حساب‌ها'],['active','فعال'],['inactive','غیرفعال']], match:(a,v)=>(a.active ? 'active' : 'inactive')===v, sort:a=>a.active ? 0 : 1, text:a=>a.active ? 'فعال' : 'غیرفعال', cell:a=>a.active ? 'فعال' : '<span class="fin-sub">غیرفعال</span>' },
    { id:'no', label:'شماره حساب', sort:a=>a.accountNo, text:a=>a.accountNo, cell:a=>a.accountNo ? `<span class="num">${faDigits(a.accountNo)}</span>` : '—' },
    { id:'owner', label:'مسئول', sort:owner, filter:true, text:owner, cell:a=>owner(a)||'—' },
    ...(FIN.allUnits ? [{ id:'unit', label:'واحد', defaultHidden:true, filter:true, text:a=>finUnitName(a.unitId)||'مرکزی', cell:a=>finUnitName(a.unitId)||'مرکزی' }] : []),
    { id:'opening', label:'مانده اول دوره', money:true, sort:a=>a.opening, cell:a=>`<span class="num">${fmtMoney(a.opening)}</span>`, total:L=>fmtMoney(L.reduce((s,a)=>s+a.opening, 0)) },
    { id:'balance', label:'موجودی', money:true, sort:a=>finAccBalance(a.id), cell:a=>{ const b = finAccBalance(a.id); return `<span class="num fin-amt ${b<0?'fin-a-payment':''}">${b<0?'−':''}${fmtMoney(Math.abs(b))}</span>`; },
      total:L=>fmtMoney(L.reduce((s,a)=>s+finAccBalance(a.id), 0)) },
  ];
  return pageShell({ title:'حساب‌ها', tableKey:'finAccounts', tools:`${finUnitPicker()}${dtToolsHtml('finAccounts', cols)}${perm('finAccount.create')? `<button class="btn" onclick="openFinAccount('new')">+ حساب جدید</button>` : ''}`,
    body:`${finNotes()}${dentikTable('finAccounts', { cols, list, totals:true, emptyText:'هنوز حسابی تعریف نشده', rowClick:a=>`openFinAccount(${a.id})` })}` });
}
function openFinAccount(id){ sfForgetInputs('closeFinAccount'); state.finAccForm = id==='new' ? 'new' : +id; render(); }
function closeFinAccount(){ state.finAccForm = null; render(); }
function finAccountFormHtml(){
  if(!state.finAccForm) return '';
  const isEdit = state.finAccForm!=='new';
  const a = isEdit ? finAcc(state.finAccForm) : null;
  if(isEdit && !a){ state.finAccForm = null; return ''; }
  const ro = !perm('finAccount.edit'), dis = ro ? 'disabled' : '';
  let ledger = '';
  if(a){
    let run = a.opening;
    const rows = FIN.txns.filter(t=>finDone(t) && (t.accountId===a.id || t.toAccountId===a.id)).slice().sort((x,y)=>x.key-y.key || x.id-y.id).map(t=>{
      const inn = (t.kind==='receipt' || (t.kind==='transfer' && t.toAccountId===a.id)) ? t.amount : 0, out = inn ? 0 : t.amount;
      run += inn - out;
      return { t, inn, out, run };
    }).reverse();
    ledger = `<details class="fin-jr-d" data-print="گردش حساب"><summary>گردش حساب${rows.length ? ` <span class="fin-dim">(${fmtNum(rows.length)} ردیف)</span>` : ''}</summary>${rows.length ? `<div class="fin-ledger"><table class="fin-jr"><thead><tr><th>تاریخ</th><th>شماره</th><th>شرح</th><th>واریز</th><th>برداشت</th><th>مانده</th></tr></thead><tbody>
      ${rows.map(r=>`<tr class="fin-ledger-row" onclick="openFinTxn(${r.t.id})"><td class="num">${fmtDateShort(r.t.day, r.t.month, r.t.year)}</td><td class="num">${faDigits(r.t.docNo)}</td><td>${finSubject(r.t)}${r.t.personId? ' — '+personLabel(custById(r.t.personId)) : ''}</td><td class="num">${r.inn? fmtMoney(r.inn) : ''}</td><td class="num">${r.out? fmtMoney(r.out) : ''}</td><td class="num">${fmtMoney(r.run)}</td></tr>`).join('')}
      <tr><td></td><td></td><td>مانده اول دوره</td><td></td><td></td><td class="num">${fmtMoney(a.opening)}</td></tr></tbody></table></div>` : '<div class="de-hint" style="padding:0 12px 10px">هنوز گردشی ندارد.</div>'}</details>`;
  }
  return stdFormHtml({ entity:'حساب', isEdit, name: a ? a.name : '', width:620, readOnly:ro,  onSave: ro ? null : 'saveFinAccount()', onClose:'closeFinAccount', onDelete: isEdit && !ro ? `deleteFinAccount(${a.id})` : null, body:`
    <div class="sf-row">
      <div class="field"><label>نوع</label><select id="fa-kind" ${dis} onchange="document.getElementById('fa-petty').style.display=this.value==='petty'?'':'none'">${FIN_ACC_KINDS.map(([k,l])=>`<option value="${k}" ${(a ? a.kind : 'bank')===k?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>عنوان</label><input id="fa-name" ${dis} value="${a ? a.name.replace(/"/g,'&quot;') : ''}" placeholder="مثلاً بانک ملت — بازاریابی"/></div>
    </div>
    <div class="sf-row">
      <div class="field"><label>صاحب حساب</label><input id="fa-holder" ${dis} value="${a ? mkEsc(a.holderName) : ''}" placeholder="نام دارندهٔ حساب (شخص یا شرکت)"/></div>
      <div class="field"><label>شماره حساب / کارت / شبا</label>${latinNumInputHtml('fa-no', a ? a.accountNo : '', 'text')}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>مسئول</label>${mkSelectHtml('fa-owner', APP_USERS.map(u=>[u.id, u.fullName]), a ? a.ownerUserId : '', 'انتخاب کاربر', dis)}</div>
      <div class="field"><label>مانده اول دوره (تومان)</label><input id="fa-open" class="num" inputmode="numeric" ${dis} value="${a && a.opening ? moneyIn(a.opening) : ''}" placeholder="۰" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
    </div>
    <div class="sf-row">
      ${isEdit ? `<div class="field"><label>وضعیت</label><label class="fin-check"><input type="checkbox" id="fa-active" ${dis} ${a.active?'checked':''}/> فعال (در فرم‌ها قابل انتخاب)</label></div>` : '<div class="field"></div>'}
    </div>
    <div id="fa-petty" style="${a && a.kind==='petty' ? '' : 'display:none'}">
      <div class="sf-row">
        <div class="field"><label>تنخواه‌دار (شخص)</label>${mkSelectHtml('fa-person', pettyHolderOptions(a), a ? a.personId : '', 'انتخاب شخص', dis)}</div>
        <div class="field"><label>سقف تنخواه (تومان)</label><input id="fa-limit" class="num" inputmode="numeric" ${dis} value="${a && a.limit ? moneyIn(a.limit) : ''}" placeholder="۰" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
      </div>
      <div class="field"><label>حساب معین دفتر کل</label>${mkSelectHtml('fa-coa', coaLeaves().filter(x=>/^11/.test(x.code)).map(x=>[x.code, `${faDigits(x.code)} — ${x.name}`]), a ? a.coaCode : '', 'پیش‌فرض: موجودی نقد و بانک (۱۱۱۰)', dis)}</div>
      <div class="field"><label>گروه‌ها و معین‌های مجاز برای ثبت <span class="fin-dim">(خالی = همهٔ سرفصل‌ها؛ با انتخاب یک گروه، زیرمجموعه‌هایش هم مجازند)</span></label>${pettyCatPickerHtml(a ? a.catCodes : [], dis)}</div>
    </div>
    ${a ? `<div class="fin-accbal">موجودی فعلی: <b class="num">${fmtMoney(finAccBalance(a.id))}</b> تومان</div>` : ''}
    ${ledger}` });
}
async function saveFinAccount(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const name = v('fa-name').trim(); if(!name){ alert('نام حساب را وارد کنید.'); return; }
  const body = { name, kind:v('fa-kind'), accountNo:readLatinNum('fa-no'), opening:moneyOut(v('fa-open')), holderName:v('fa-holder').trim(), ownerUserId:v('fa-owner') };
  if(body.kind==='petty'){ if(!v('fa-person')){ alert('تنخواه‌دار را انتخاب کنید.'); return; } Object.assign(body, { personId:v('fa-person'), coaCode:v('fa-coa'), limit:moneyOut(v('fa-limit')), catCodes:pettyPickValue() }); }
  if(state.finAccForm!=='new'){ body.id = state.finAccForm; body.active = !!(document.getElementById('fa-active')||{}).checked; }
  try{ await api('fin_account_save', {method:'POST', body}); await loadFinData(); closeFinAccount(); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteFinAccount(id){
  if(!await dkConfirm('این حساب حذف شود؟')) return;
  try{ await api('fin_account_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closeFinAccount = false; closeFinAccount(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- بودجه ---- */
function setFinBudMode(m){ state.finBudMode = m; render(); }
function finBudgetHtml(){
  const year = state.finBudYear || fiscalYear();
  const mode = state.finBudMode || 'plan';
  /* بودجهٔ هزینه برای هر واحد است؛ واحد پیش‌فرض گذاشته نمی‌شود (این انتخاب در همهٔ صفحه‌های مالی و گزارش‌ها مشترک است):
     با «همهٔ واحدها» جمع واحدها دیده می‌شود و برای ورود بودجهٔ هزینه باید یک واحد را از بالا انتخاب کرد */
  const unit = finScopeUnit();
  /* بودجهٔ درآمد در سطح کل شرکت (unitId = 0) است و با هر واحد انتخاب‌شده هم دیده و ویرایش می‌شود */
  const showIncome = FIN.allUnits || !unit;
  /* بودجهٔ هزینه برای هر واحد، یا با «همهٔ واحدها» برای کل شرکت (اسناد بدون واحد) */
  const canEditExp = perm('budget.edit') && (!!unit || FIN.allUnits), canEditInc = perm('budget.edit') && FIN.allUnits;
  const nowM = (()=>{ const t = getCurrentPersianYMD(); return t.year===year ? MONTHS.indexOf(t.month)+1 : (parseFa(year) < parseFa(t.year) ? 12 : 0); })();
  const uFilter = unit || null;
  const mUnit = dbUnit(Math.max(1, ...FIN.budgets.map(b=>b.amount)));
  /* زیرسرفصل‌های یک سرفصل بودجه‌دار (سرفصل بودجه) پیش‌فرض پنهان‌اند؛ عملکردشان در ردیف والد جمع می‌شود */
  const budYear = id => FIN.budgets.some(b=>b.catId===id && b.year===year);
  const folded = x => x.depth && !state.finBudDetail && budYear(x.c.parentId) && !budYear(x.c.id);
  const nFolded = finCatTree(['expense'], false).filter(folded).length;
  const rowsOf = type => finCatTree([type], false).filter(x=>(x.c.active || budYear(x.c.id)) && !folded(x));
  const budOf = (c, m) => c.type==='income' ? finBudgetCell(c.id, 0, year, m) : unit ? finBudgetCell(c.id, unit, year, m) : mode==='plan' && canEditExp ? finBudgetCell(c.id, 0, year, m) : finBudgetSum(c.id, null, year, m, m);
  const head = `<thead><tr><th class="fin-bt-name">سرفصل</th>${MONTHS.map(m=>`<th>${m}</th>`).join('')}<th>جمع سال</th></tr></thead>`;
  const cellIn = (c, m, val, editable) => editable
    ? `<input class="fin-bcell num" inputmode="numeric" placeholder="—" value="${val? moneyIn(val) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="finBudSet(${c.id},${m},this.value,${c.type==='income'?0:(unit||0)})"/>`
    : `<span class="num">${val? fmtMoney(val) : '—'}</span>`;
  const ctlCell = (bud, act) => {
    const p = bud ? (act.done+act.open)/bud : (act.done+act.open ? 2 : 0);
    const hint = `بودجه: ${fmtMoney(bud)} — انجام‌شده: ${fmtMoney(act.done)}${act.open? ' — تعهدشده: '+fmtMoney(act.open) : ''}${bud? ' — '+Math.round(p*100)+'٪' : ''}`;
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
        /* ردیف والد = خودش + زیرسرفصل‌ها؛ جمع کل فقط از سهم خود هر سرفصل (بدون دوباره‌شماری) */
        const act = finActualRoll(c, uFilter, year, m, m); yAct.done += act.done; yAct.open += act.open;
        return `<td>${ctlCell(bud, act)}</td>`;
      }).join('');
      tot[0] += sum;
      const last = mode==='plan'
        ? (editable ? `<input class="fin-bcell fin-bsum num" inputmode="numeric" title="مبلغ سالانه — به‌طور مساوی بین ۱۲ ماه پخش می‌شود" value="${sum? moneyIn(sum) : ''}" placeholder="سالانه" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="finBudSpread(${c.id},this.value,${c.type==='income'?0:(unit||0)})"/>` : `<b class="num">${sum? fmtMoney(sum) : '—'}</b>`)
        : ctlCell(sum, yAct);
      return `<tr><td class="fin-bt-name ${depth?'fin-child':''}">${c.name}${c.ctrl? ' <span class="fin-ctrl" data-hint="سرفصل کنترلی: پرداخت بیش از بودجه مجاز نیست">●</span>' : ''}</td>${cells}<td class="fin-bt-sum">${last}</td></tr>`;
    }).join('');
    if(mode!=='plan') finCatTree([type], false).forEach(({c})=>MONTHS.forEach((mn, i)=>{ const own = finActual(c, uFilter, year, i+1, i+1);
      tAct[i+1].done += own.done; tAct[i+1].open += own.open; tAct[0].done += own.done; tAct[0].open += own.open; }));
    const foot = `<tr class="fin-bt-tot"><td class="fin-bt-name">جمع ${title}</td>${MONTHS.map((mn,i)=>`<td>${mode==='plan' ? `<span class="num">${tot[i+1]? fmtMoney(tot[i+1]) : '—'}</span>` : ctlCell(tot[i+1], tAct[i+1])}</td>`).join('')}<td class="fin-bt-sum">${mode==='plan' ? `<b class="num">${fmtMoney(tot[0])}</b>` : ctlCell(tot[0], tAct[0])}</td></tr>`;
    return `<tr class="fin-bt-group"><td colspan="14">${title}</td></tr>${body}${foot}`;
  };
  const tools = `${finUnitPicker('همهٔ واحدها')}${pgSelectHtml('finBudYear', YEARS.slice(-4).concat([faDigits(parseFa(YEARS[YEARS.length-1])+1)]).map(y=>[y,y]), year, "state.finBudYear='%V%';render()")}
    <div class="inv-mode fin-budmode dt-right"><button type="button" class="${mode==='control'?'on':''}" onclick="setFinBudMode('control')">کنترل بودجه</button><button type="button" class="${mode==='plan'?'on':''}" onclick="setFinBudMode('plan')">بودجه‌ریزی</button></div>
    ${nFolded || state.finBudDetail ? `<button class="btn secondary small" onclick="state.finBudDetail=!state.finBudDetail;render()">${state.finBudDetail ? 'فقط سرفصل‌های بودجه' : `نمایش ریزسرفصل‌ها (${fmtNum(nFolded)})`}</button>` : ''}
    ${mode==='plan' && (canEditExp || canEditInc) ? `<button class="btn secondary small" onclick="finBudCopyPrev()">کپی از سال قبل</button>` : ''}
    ${mode==='plan' && canEditExp && FIN.allUnits && perm('finCategory.create') && perm('finCategory.edit') ? `<button class="btn small" onclick="openBudPropose()" title="بودجهٔ ماه‌های آینده بر اساس هزینه‌های ۳ ماه گذشته، در چند سرفصل اصلی">پیشنهاد بودجه</button>` : ''}`;
  const hint = mode==='plan'
    ? (unit ? `بودجهٔ هزینهٔ واحد «${finUnitName(unit)}» (واحد دیگر را از بالا انتخاب کنید) و بودجهٔ درآمد کل شرکت، به تومان. هر خانه یا «جمع سال» را وارد کنید؛ جمع سال به‌طور مساوی بین ماه‌ها پخش می‌شود. با تغییر هر خانه ذخیره می‌شود.${perm('budget.edit') ? '' : ' (دسترسی ویرایش بودجه ندارید.)'}`
      : BUSINESS_UNITS.length ? `جمع بودجهٔ همهٔ واحدها. برای ورود یا تغییر بودجهٔ هزینه، واحد را از بالا انتخاب کنید (بودجهٔ هزینهٔ هر واحد جداست)؛ بودجهٔ درآمد کل شرکت همین‌جا ویرایش می‌شود.` : `ابتدا در «واحدها» یک واحد تعریف کنید؛ بودجهٔ هزینه برای هر واحد جداست.`)
    : `هر خانه: هزینهٔ انجام‌شده (${mUnit.word}) و نوار مصرف بودجه (با تعهدشده‌ها). برای جزئیات، نشانگر را روی خانه نگه دارید. درآمد فروش = مبلغ فاکتورها پس از تخفیف و بدون مالیات.`;
  return pageShell({ title:'بودجه', tools, body:`${finNotes()}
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
  try{ await api('fin_budget_save', {method:'POST', body:{ year, unitId, cells }}); showToast('ثبت شد'); }
  catch(e){ showToast(e.message||'خطا در ثبت بودجه'); await loadFinData(); render(); }
}
function finBudSet(catId, m, val, unitId){ const year = state.finBudYear || fiscalYear(); finBudSave(year, +unitId||0, [{ catId, month:m, amount:moneyOut(val) }]); }
function finBudSpread(catId, val, unitId){
  const year = state.finBudYear || fiscalYear(), total = moneyOut(val), base = Math.floor(total/12);
  finBudSave(year, +unitId||0, MONTHS.map((_,i)=>({ catId, month:i+1, amount: i===11 ? total - base*11 : base })));
}
async function finBudCopyPrev(){
  const year = state.finBudYear || fiscalYear(), prev = faDigits(parseFa(year)-1), unit = finScopeUnit();
  const units = unit ? [unit] : [0];
  const cells = {};
  FIN.budgets.filter(b=>b.year===prev && units.includes(b.unitId)).forEach(b=>{ (cells[b.unitId] = cells[b.unitId]||[]).push({ catId:b.catId, month:b.month, amount:b.amount }); });
  const n = Object.values(cells).reduce((s,a)=>s+a.length, 0);
  if(!n){ alert(`برای سال ${prev} بودجه‌ای ثبت نشده.`); return; }
  if(!await dkConfirm(`بودجهٔ سال ${prev} روی سال ${year} کپی شود؟ خانه‌های هم‌نام جایگزین می‌شوند.`)) return;
  Object.entries(cells).forEach(([u, list])=>finBudSave(year, +u, list));
}

/* ---- گزارش‌ها (فقط با دسترسی همهٔ واحدها) ---- */
function finPlReportHtml(chips){
  const year = state.finRepYear || fiscalYear();
  const unit = finScopeUnit() || null;
  const line = (c, m) => finActual(c, unit, year, m, m).done;
  const block = (type, title) => {
    const rows = finCatTree([type], false).map(({c, depth})=>({ c, depth, v: MONTHS.map((_,i)=>line(c, i+1)) })).filter(r=>r.v.some(Boolean));
    const tot = MONTHS.map((_,i)=>rows.reduce((s,r)=>s+r.v[i], 0));
    return { tot, html: `<tr class="fin-bt-group"><td colspan="14">${title}</td></tr>${rows.map(r=>`<tr><td class="fin-bt-name ${r.depth?'fin-child':''}">${r.c.name}</td>${r.v.map(x=>`<td class="num">${x? fmtMoney(x) : '—'}</td>`).join('')}<td class="num fin-bt-sum"><b>${fmtMoney(r.v.reduce((a,b)=>a+b, 0))}</b></td></tr>`).join('') || `<tr><td class="fin-bt-name fin-dim">—</td>${'<td></td>'.repeat(13)}</tr>`}
      <tr class="fin-bt-tot"><td class="fin-bt-name">جمع ${title}</td>${tot.map(x=>`<td class="num">${fmtMoney(x)}</td>`).join('')}<td class="num fin-bt-sum">${fmtMoney(tot.reduce((a,b)=>a+b, 0))}</td></tr>` };
  };
  const inc = block('income', 'درآمدها'), exp = block('expense', 'هزینه‌ها');
  const n = x => `<span class="num ${x<0?'fin-a-payment':''}">${x<0?'−':''}${fmtMoney(Math.abs(x))}</span>`;
  /* بهای تمام‌شده (فقط کل شرکت؛ فروش واحد ندارد) و کسری انبار — میانگین موزون */
  const yk = parseFa(year)*10000, mk = i => [yk + (i+1)*100, yk + (i+1)*100 + 99];
  const cogs = MONTHS.map((_,i)=> unit ? 0 : invSalesCogs(...mk(i)));
  const shrink = MONTHS.map((_,i)=> unit ? 0 : invShrink(...mk(i)));
  /* خروج بدون فروش (مصرف داخلی، نمونه و هدیه) و ورود بدون خرید — اسناد انبار، فقط کل شرکت */
  const internalUse = MONTHS.map((_,i)=> unit ? 0 : invOutCost('internal', ...mk(i)));
  const samples = MONTHS.map((_,i)=> unit ? 0 : invOutCost('sample', ...mk(i)));
  const stockIn = MONTHS.map((_,i)=> unit ? 0 : invInValue(...mk(i)));
  const gross = MONTHS.map((_,i)=>inc.tot[i] - cogs[i]);
  const sumY = a => a.reduce((x,y)=>x+y, 0);
  const lineRow = (label, arr, cls) => `<tr class="${cls||''}"><td class="fin-bt-name">${label}</td>${arr.map(x=>`<td>${n(x)}</td>`).join('')}<td class="fin-bt-sum">${n(sumY(arr))}</td></tr>`;
  const cogsHtml = sumY(cogs) ? lineRow('بهای تمام‌شدهٔ کالای فروش‌رفته', cogs.map(x=>-x)) + lineRow('سود ناخالص', gross, 'fin-bt-tot') : '';
  const shrinkHtml = (sumY(stockIn) ? lineRow('ورود کالا بدون خرید', stockIn) : '') + (sumY(shrink) ? lineRow('کسری و ضایعات انبار', shrink.map(x=>-x)) : '')
    + (sumY(internalUse) ? lineRow('مصرف داخلی کالا', internalUse.map(x=>-x)) : '') + (sumY(samples) ? lineRow('نمونه و هدیهٔ کالا', samples.map(x=>-x)) : '');
  const net = MONTHS.map((_,i)=>gross[i] - exp.tot[i] - shrink[i] - internalUse[i] - samples[i] + stockIn[i]), netY = sumY(net);
  return pageShell({ title:'گزارش‌ها', tools:`${finUnitPicker()}${pgSelectHtml('finRepYear', YEARS.slice(-4).map(y=>[y,y]), year, "state.finRepYear='%V%';render()")}`, body:`${chips}
    <div class="tf-note" style="margin-bottom:10px">بر مبنای اسناد انجام‌شده، به تومان. درآمد فروش = فاکتورهای فروش پس از تخفیف و بدون مالیات (تعهدی). بهای تمام‌شده به روش میانگین موزون. خرید کالا تا فروش نرود هزینه نیست (موجودی است). سرفصل‌های ترازنامه‌ای (آورده، وام، پیش‌پرداخت) در سود و زیان نمی‌آیند.${unit? ' فروش فاکتورها فقط در «همهٔ واحدها» دیده می‌شود.' : ''}</div>
    <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt"><thead><tr><th class="fin-bt-name">${year}</th>${MONTHS.map(m=>`<th>${m}</th>`).join('')}<th>جمع سال</th></tr></thead><tbody>
      ${inc.html}${cogsHtml}${exp.html}${shrinkHtml}
      <tr class="fin-bt-net"><td class="fin-bt-name">سود (زیان) خالص</td>${net.map(x=>`<td>${n(x)}</td>`).join('')}<td class="fin-bt-sum">${n(netY)}</td></tr>
    </tbody></table></div>` });
}

/* حسابداری › تنظیمات: مالیات بر ارزش افزوده و قفل دوره */
/* سال مالی: اولین سال مالی (انتخاب‌گر سال کنار منو از همین سال شروع می‌شود) — در app_settings «fiscal» تا برای همهٔ کاربران باشد */
async function saveFiscalSettings(){
  const first = parseFa((document.getElementById('fs-fyfirst')||{}).value||'');
  if(!(first>1300)){ alert('اولین سال مالی را انتخاب کنید.'); return; }
  try{ await api('app_settings_save', {method:'POST', body:{ key:'fiscal', value:{ first } }}); APP_SET.fiscal = { first }; showToast('سال مالی ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
function fiscalSettingsCard(){
  const set = appSettings().fiscal||{}, cur = parseFa(getCurrentPersianYMD().year), first = +set.first || parseFa(fiscalYears()[0]||cur);
  const opts = YEARS.filter(y=>parseFa(y)>=1390 && parseFa(y)<=cur).reverse().map(y=>`<option value="${parseFa(y)}" ${parseFa(y)===first?'selected':''}>${y}</option>`).join('');
  const books = (FIN.journals||[]).filter(j=>j.legacy).reduce((m, j)=>!m || j.key<m ? j.key : m, 0);
  return `<div class="card card-pad" style="margin-bottom:14px">
      <div class="settings-h" style="margin-bottom:6px">سال مالی</div>
      <div class="tf-note" style="margin:0 0 10px">سال مالی از فروردین تا اسفند است. انتخاب‌گر «سال مالی» کنار منو از «اولین سال مالی» تا سال جاری را نشان می‌دهد؛ هر سالی که سند دارد اینجا باید باشد تا گزارش‌ها و فهرست‌هایش دیده شود.
        ${books ? `<br>دفاتر حسابداری (سند افتتاحیه) از <b class="num">${faDigits(String(books).replace(/(\d{4})(\d\d)(\d\d)/, '$1/$2/$3'))}</b> شروع می‌شود؛ اسناد پیش از آن (فاکتورها و دریافت‌های دیدار از ۱۳۹۸) سابقه‌اند و در گزارش‌های فروش و پروندهٔ مشتری دیده می‌شوند ولی سند حسابداری ندارند.` : ''}</div>
      <div style="display:flex;gap:10px;align-items:flex-end"><div class="field" style="max-width:180px;margin:0"><label>اولین سال مالی</label><select id="fs-fyfirst">${opts}</select></div>
        ${perm('finSettings.edit') ? `<button class="btn" onclick="saveFiscalSettings()">ثبت سال مالی</button>` : ''}</div>
    </div>`;
}
function finSettingsOtherHtml(){
  const s = FIN.settings;
  const lock = s.lockYear ? { year:faDigits(s.lockYear), month:s.lockMonth, day:faDigits(s.lockDay||'') } : null;
  const t = getCurrentPersianYMD();
  return pageShell({ title:'تنظیمات', body:`${finNotes()}
    <div style="max-width:640px">
        ${fiscalSettingsCard()}
        <div class="card card-pad" style="margin-bottom:14px">
          <div class="settings-h" style="margin-bottom:6px">مالیات بر ارزش افزوده</div>
          <div class="tf-note" style="margin:0 0 10px">در فاکتور فروش، مالیات اختیاری است؛ با روشن کردنش همین نرخ روی ردیف‌ها پیشنهاد می‌شود و قابل تغییر است.</div>
          <div class="field" style="max-width:180px"><label>نرخ پیش‌فرض (٪)</label><input id="fs-vat" class="num" inputmode="decimal" value="${s.vatRate!==undefined && s.vatRate!=='' ? faDigits(s.vatRate) : ''}" placeholder="مثلاً ۱۰" onchange="finSaveSettings({vatRate: toLatinDigits(this.value).replace(/[^0-9.]/g,'')})"/></div>
        </div>
        <div class="card card-pad" style="margin-bottom:14px">
          <div class="settings-h" style="margin-bottom:6px">بهای تمام‌شدهٔ کالای فروش‌رفته</div>
          <div class="tf-note" style="margin:0 0 10px">با تورم بالا «آخرین قیمت خرید» بهای واقعی‌تری می‌دهد؛ ارزش موجودی انبار هم با همین روش حساب می‌شود. سندهای نرم‌افزار قبلی تغییری نمی‌کنند.</div>
          <div class="inv-mode tl-mode">${[['last','آخرین قیمت خرید'],['avg','میانگین موزون']].map(([k, l])=>`<button type="button" class="${(s.costMethod==='avg' ? 'avg' : 'last')===k?'on':''}" onclick="finSaveSettings({costMethod:'${k}'}).then(()=>{ INV.costMethod='${k}'; INV_MEMO=null; render(); })">${l}</button>`).join('')}</div>
        </div>
        <div class="card card-pad" style="margin-bottom:14px">
          <div class="settings-h" style="margin-bottom:6px">موجودی منفی</div>
          <div class="tf-note" style="margin:0 0 10px">پیش‌فرض خاموش است: کالای بدون موجودی فقط با پیش‌فاکتور فروخته می‌شود و فاکتور فروش بیش از موجودی صادر نمی‌شود. با روشن کردن آن، خرید و فروش کالا با موجودی منفی ممکن می‌شود.</div>
          <label style="display:flex;align-items:center;gap:8px;cursor:pointer"><input type="checkbox" ${s.allowNegStock==='1' ? 'checked' : ''} onchange="finSaveSettings({allowNegStock:this.checked ? '1' : '0'})"/> امکان خرید و فروش کالا با موجودی منفی</label>
        </div>
        <div class="card card-pad">
          <div class="settings-h" style="margin-bottom:6px">قفل دوره</div>
          <div class="tf-note" style="margin:0 0 10px">اسناد تا این تاریخ (مثلاً پس از بستن ماه یا اظهارنامه) قابل ثبت، ویرایش یا حذف نیستند.</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${calendarPopupHtml('finlock', lock ? lock.year : t.year, lock ? lock.month : t.month, lock ? lock.day : '')}
            <button class="btn small" onclick="finSaveLock()">ثبت قفل</button>${lock? `<button class="btn secondary small" onclick="finSaveSettings({lockYear:'',lockMonth:'',lockDay:''})">برداشتن قفل</button>` : ''}</div>
          <div class="de-hint" style="margin-top:8px">${lock ? `قفل فعلی: تا ${fmtDateShort(lock.day, lock.month, lock.year)}` : 'قفلی تنظیم نشده'}</div>
        </div>
      </div>
  ` });
}
async function finSaveSettings(values){
  try{ await api('fin_settings_save', {method:'POST', body:{ values }}); Object.assign(FIN.settings, values); if(values.vatRate!==undefined) FIN_VAT = +values.vatRate||0; showToast('ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
function finSaveLock(){
  const d = id => (document.getElementById(id)||{}).value || '';
  if(!d('cal-date-day-finlock')){ alert('تاریخ را انتخاب کنید.'); return; }
  finSaveSettings({ lockYear:toLatinDigits(d('cal-date-year-finlock')), lockMonth:d('cal-date-month-finlock'), lockDay:toLatinDigits(d('cal-date-day-finlock')) });
}
function openFinCat(id){ sfForgetInputs('closeFinCat'); state.finCatForm = id==='new' ? 'new' : +id; render(); }
function closeFinCat(){ state.finCatForm = null; state.finCatPrefill = null; render(); }
function finCatFormHtml(){
  if(!state.finCatForm) return '';
  const isEdit = state.finCatForm!=='new';
  const c = isEdit ? finCat(state.finCatForm) : null;
  if(isEdit && !c){ state.finCatForm = null; return ''; }
  const pre = !isEdit && state.finCatPrefill ? state.finCatPrefill : null;   /* معین تازه از درخت حساب‌ها: نوع و کد پیشنهادی */
  const type = (document.getElementById('fc-type')||{}).value || (c ? c.type : pre ? pre.type : 'expense');
  const codeNow = (document.getElementById('fc-code') && readLatinNum('fc-code')) || (c ? c.code : pre ? pre.code : '');
  const parents = FIN.cats.filter(p=>p.type===type && !p.parentId && (!c || p.id!==c.id));
  return stdFormHtml({ entity:'سرفصل', isEdit, name: c ? c.name : '', width:460, noPrint:true, onSave:'saveFinCat()', onClose:'closeFinCat', onDelete: isEdit && !c.sys ? `deleteFinCat(${c.id})` : null, body:`
    <div class="field"><label>نام</label><input id="fc-name" value="${c ? c.name.replace(/"/g,'&quot;') : ''}"/></div>
    <div class="sf-row">
      <div class="field"><label>نوع</label>${type==='purchase' ? `<input type="hidden" id="fc-type" value="purchase"/><div class="tf-static">خرید کالا</div>` : `<select id="fc-type" ${c && c.sys ? 'disabled' : ''} onchange="render()">${FIN_CAT_TYPES.map(([k,l])=>`<option value="${k}" ${type===k?'selected':''}>${l}</option>`).join('')}</select>`}</div>
      <div class="field"><label>کد حساب معین</label>${latinNumInputHtml('fc-code', codeNow, 'numeric', type==='income' ? '۴۹۰۰' : type==='expense' ? '۶۹۰۰' : '۱۹۹۰')}</div>
    </div>
    ${typeof coaPathOf==='function' && coaPathOf(codeNow) ? `<div class="tf-note" style="margin:-4px 0 10px">در درخت حساب‌ها: ${coaPathOf(codeNow)}</div>` : ''}
    ${type==='purchase' ? '' : `<div class="field"><label>زیرمجموعهٔ</label>${mkSelectHtml('fc-parent', parents.map(p=>[p.id, p.name]), c ? c.parentId : '', '— سرفصل اصلی —')}</div>`}
    ${type==='expense' || type==='purchase' ? `<div class="field"><label>کنترل بودجه</label><label class="fin-check"><input type="checkbox" id="fc-ctrl" ${c && c.ctrl ? 'checked' : ''}/> کنترلی — پرداخت بیش از بودجه مجاز نباشد</label></div>` : ''}
    ${type!=='purchase' && BUSINESS_UNITS.length ? `<div class="field"><label>واحدهایی که در فرم دریافت/پرداخت این سرفصل را می‌بینند</label><div class="fc-units" style="display:flex;flex-wrap:wrap;gap:6px 14px">${BUSINESS_UNITS.map(u=>`<label class="fin-check"><input type="checkbox" class="fc-unit" value="${u.id}" ${c && c.unitIds.includes(+u.id) ? 'checked' : ''}/> ${String(u.name).replace(/</g,'&lt;')}</label>`).join('')}</div>
      <div class="tf-note" style="margin-top:4px">هیچ‌کدام = برای همه. کاربر واحدی که برایش سرفصل تعیین شده، فقط همان سرفصل‌ها را می‌بیند (مثلاً بازاریابی فقط سرفصل‌های بازاریابی). کاربر با دسترسی «همهٔ واحدها» همه را می‌بیند.</div></div>` : ''}
    ${type==='purchase' ? '' : `<div class="field"><label>تفصیل</label><label class="fin-check"><input type="checkbox" id="fc-detail" ${(c ? finCatIsDetail(c) : false) ? 'checked' : ''}/> تفصیل‌پذیر — در دریافت، پرداخت و سند دستی انتخاب طرف حساب (تفصیلی) اجباری است</label></div>`}
    ${isEdit ? `<div class="field"><label>وضعیت</label><label class="fin-check"><input type="checkbox" id="fc-active" ${c.active?'checked':''}/> فعال (در فرم‌ها قابل انتخاب)</label></div>` : ''}` });
}
async function saveFinCat(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const name = v('fc-name').trim(); if(!name){ alert('نام سرفصل را وارد کنید.'); return; }
  const body = { name, type:v('fc-type'), code:readLatinNum('fc-code'), parentId:v('fc-parent'), ctrl: !!(document.getElementById('fc-ctrl')||{}).checked };
  if(document.querySelector('.fc-units')) body.unitIds = [...document.querySelectorAll('.fc-unit:checked')].map(x=>+x.value);
  if(document.getElementById('fc-detail')) body.detail = document.getElementById('fc-detail').checked;
  if(state.finCatForm!=='new'){ body.id = state.finCatForm; body.active = !!(document.getElementById('fc-active')||{}).checked; }
  try{ await api('fin_category_save', {method:'POST', body}); await loadFinData(); closeFinCat(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteFinCat(id){
  if(!await dkConfirm('این سرفصل حذف شود؟')) return;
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
/* بدنهٔ کامل ثبت یک سند موجود (برای تغییر سریع وضعیت) */
function finTxnBody(t){
  return { id:t.id, kind:t.kind, amount:t.amount, year:t.year, month:t.month, day:t.day, accountId:t.accountId, toAccountId:t.toAccountId||'', unitId:t.unitId||'', categoryId:t.catId||'',
    personId:t.personId||'', saleId:t.saleId||'', purchaseId:t.purchaseId||'', method:t.method, refNo:t.refNo, chequeNo:t.chequeNo, dueYear:t.dueYear, dueMonth:t.dueMonth, dueDay:t.dueDay,
    status:t.rawStatus||t.status, note:t.note, filePath:t.filePath, fileName:t.fileName, reconciled:t.reconciled, sayadNo:t.sayadNo||'' };
}
async function finSetStatus(id, status){
  const t = FIN.txns.find(x=>x.id===id); if(!t) return;
  try{ await api('fin_txn_save', {method:'POST', body:{ ...finTxnBody(t), status }}); await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]); render(); showToast('ثبت شد'); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
function finChequesHtml(){
  const all = finTxnsInScope().filter(t=>t.method==='cheque' && t.kind!=='transfer' && (t._vc || state.authUser.roleId==='admin'));
  const P = finPeriod(), ck = t => t.dueYear ? finKey(t.dueYear, t.dueMonth, t.dueDay) : t.key;   /* فیلتر تاریخ بر پایهٔ سررسید چک (اگر نداشت تاریخ سند) */
  const list = all.filter(t=>ck(t)>=P.a && ck(t)<=P.b).sort((a,b)=>(finDueDays(a)??1e9)-(finDueDays(b)??1e9) || b.id-a.id);
  const party = t => t.personId ? personLabel(custById(t.personId)) : '';
  const pname = id => id ? personLabel(custById(id)) : '';
  /* زنجیرهٔ انتقال: صادرکننده → دارندهٔ بعدی (چک دریافتیِ خرج‌شده) */
  const chain = t => t.kind==='receipt' ? (t.spentTo ? `${pname(t.personId)} ← ${pname(t.spentTo.personId)}` : '') : (t.spentFrom ? `${pname(t.spentFrom.personId)} ← ${pname(t.personId)}` : '');
  const canAct = t => finTxnCanEdit(t) && !t.srcChequeId;
  const stSel = t => `<select class="chq-st" title="تغییر وضعیت چک" onclick="event.stopPropagation()" onchange="chqSetStatus(${t.id}, this.value, this)">${CHQ_STATUS.filter(([k])=>k!=='spent' || t.kind==='receipt').map(([k,l])=>`<option value="${k}" ${chqStatusOf(t)===k?'selected':''}>${l}</option>`).join('')}</select>`;
  const cols = [
    { id:'date', label:'تاریخ دریافت / پرداخت', width:96, range:'date', sort:t=>t.key, text:t=>fmtDateShort(t.day, t.month, t.year), cell:t=>`<span class="num">${fmtDateShort(t.day, t.month, t.year)}</span>` },
    { id:'due', label:'سررسید', width:96, range:'date', sort:t=>t.dueYear ? finKey(t.dueYear, t.dueMonth, t.dueDay) : 0, text:t=>t.dueYear ? fmtDateShort(t.dueDay, t.dueMonth, t.dueYear) : '', cell:t=>t.dueYear ? fmtDateShort(t.dueDay, t.dueMonth, t.dueYear) : '—' },
    { id:'left', label:'مانده تا سررسید', sort:t=>finDone(t) ? 1e9 : (finDueDays(t)??1e9), cell:finDueBadge },
    { id:'kind', label:'نوع', filter:'select', allOpts:true, options:[['all','دریافتی و پرداختی'],['receipt','دریافتی'],['payment','پرداختی']], match:(t,v)=>t.kind===v, sort:t=>t.kind, text:t=>t.kind==='receipt' ? 'دریافتی' : 'پرداختی', cell:t=>`<span class="fin-kind fin-k-${t.kind}">${t.kind==='receipt' ? 'دریافتی' : 'پرداختی'}</span>` },
    { id:'no', label:'شمارهٔ چک', sort:t=>t.chequeNo, filter:true, text:t=>t.chequeNo, cell:t=>t.chequeNo ? `<span class="num">${faDigits(t.chequeNo)}</span>` : '—' },
    { id:'sayad', label:'شمارهٔ صیاد', sort:t=>t.sayadNo, text:t=>t.sayadNo, cell:t=>t.sayadNo ? `<span class="num">${faDigits(t.sayadNo)}</span>` : '—' },
    { id:'party', label:'طرف حساب', align:'right', keepDigits:true, sort:party, filter:true, text:party, cell:t=>t.personId ? partyLinkHtml(t.personId) : '—' },
    { id:'chain', label:'زنجیرهٔ انتقال', align:'right', keepDigits:true, sort:chain, filter:true, text:chain, cell:t=>chain(t) || '<span class="fin-dim">—</span>' },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, defaultHidden:true, filter:true, text:finSubject, cell:finSubject },
    { id:'note', label:'شرح', align:'right', keepDigits:true, ellipsis:true, filter:true, text:t=>t.note||'', cell:t=>t.note ? String(t.note).replace(/</g,'&lt;') : '—' },
    { id:'account', label:'حساب', keepDigits:true, sort:t=>(finAcc(t.accountId)||{}).name||'', filter:true, text:t=>(finAcc(t.accountId)||{}).name||'', cell:t=>(finAcc(t.accountId)||{}).name||'—' },
    { id:'amount', label:'مبلغ (تومان)', range:'num', sort:t=>t.amount, cell:finAmountHtml, total:L=>`<span class="num fin-amt">${fmtMoney(L.reduce((s,t)=>s+t.amount, 0))}</span>` },
    { id:'status', label:'وضعیت', filter:'select', allOpts:true, options:[['all','همهٔ وضعیت‌ها'], ...CHQ_STATUS], match:(t,v)=>chqStatusOf(t)===v, sort:t=>chqStatusOf(t), text:t=>chqStatusLabel(t), cell:t=>canAct(t) ? stSel(t) : chqStatusPill(t) },
  ];
  return pageShell({ title:'چک‌ها', tableKey:'finCheques', tools:`${finUnitPicker()}${dateFilterDropdownHtml('fin')}
      ${dtToolsHtml('finCheques', cols)}${permAny(['receipt.create','payment.create'])? `<button class="btn" onclick="finNewCheque()">+ ثبت چک</button>` : ''}`,
    body:`${finNotes()}<div class="tf-note" style="margin-bottom:10px">چک همان دریافت یا پرداختی است که روشش «چک» است. تا پاس نشده روی موجودی حساب اثر ندارد. «انتقالی» یعنی چک دریافتی به شخص دیگری داده شد: گیرنده و تاریخ را می‌پرسد و یک پرداخت چکی به او ثبت می‌شود (زنجیرهٔ انتقال). روی نام طرف حساب بزنید تا گردش حسابش باز شود.</div>
    ${dentikTable('finCheques', { bulkDelete:{ action:'fin_txn_delete', body:t=>({id:t.id}), can:()=>perm('receipt.delete') || perm('payment.delete'), after:()=>Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]) }, cols, list, select:true, lockType:'txn', emptyText:'چکی ثبت نشده', rowClick:t=>`openFinTxn(${t.id})` })}` }) + chqSpendFormHtml();
}
/* تغییر وضعیت چک از همان ستون وضعیت؛ «انتقالی» فرم گیرنده را باز می‌کند */
function chqSetStatus(id, v, sel){
  const t = FIN.txns.find(x=>x.id===id); if(!t) return;
  if(v==='spent'){ if(sel) sel.value = chqStatusOf(t); state.chqSpend = id; render(); return; }
  finSetStatus(id, v==='pending' ? 'in_progress' : v);
}
function closeChqSpend(){ state.chqSpend = null; render(); }
function chqSpendFormHtml(){
  const t = state.chqSpend && FIN.txns.find(x=>x.id===state.chqSpend); if(!t) return '';
  const d = getCurrentPersianYMD();
  return stdFormHtml({ entity:'انتقال (خرج) چک', isEdit:false, name:`چک ${faDigits(t.chequeNo||'')} — ${fmtMoney(t.amount)}`, width:520, z:1320, formKey:'chqSpend', onSave:'saveChqSpend()', saveLabel:'ثبت انتقال', onClose:'closeChqSpend', body:`
    <div class="sf-row"><div class="field"><label>صادرکننده / دریافت از</label><div class="tf-static">${t.personId ? partyLinkHtml(t.personId) : '—'}</div></div>
      <div class="field"><label>تاریخ انتقال</label>${calendarPopupHtml('chqsp', d.year, d.month, d.day)}</div></div>
    <div class="field"><label>انتقال به (گیرندهٔ چک)</label>${customerComboHtml('chqto', '')}</div>
    <div class="de-hint">یک «پرداخت» چکی با همین مبلغ، شماره و سررسید به گیرنده ثبت می‌شود؛ بدهی شما به او کم می‌شود و چک «انتقالی» می‌شود.</div>` });
}
async function saveChqSpend(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const to = v('cc-chqto-id'); if(!to){ alert('گیرندهٔ چک را انتخاب کنید.'); return; }
  try{ await api('fin_cheque_spend', {method:'POST', body:{ id:state.chqSpend, personId:to, year:v('cal-date-year-chqsp'), month:v('cal-date-month-chqsp'), day:v('cal-date-day-chqsp') }});
    SF_DIRTY.closeChqSpend = false; state.chqSpend = null; await loadFinData(); showToast('چک منتقل شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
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
    const a = finActualRoll(c, unit, t.year, 1, m);
    return { c, bud, used: a.done + a.open, done:a.done };
  }).filter(r=>r.bud).sort((x,y)=>y.used/y.bud - x.used/x.bud).slice(0, 6);
  return dbCard(`مصرف بودجه تا پایان ${t.month}`, !FIN.loaded ? dbEmpty('در حال دریافت…') : rows.length ? rows.map(r=>{ const p = r.used/r.bud;
      return `<div class="db-hbar" onclick="nav('finance');setFinTab('budget')" style="cursor:pointer" data-hint="${faDigits(`بودجه ${fmtMoney(r.bud)} — انجام‌شده ${fmtMoney(r.done)} — با تعهدشده ${fmtMoney(r.used)}`)}">
        <div class="db-hbar-top"><span class="db-hbar-n">${r.c.name}</span><span class="db-hbar-v">${Math.round(p*100).toLocaleString('fa-IR')}٪</span></div>
        <div class="fin-bar"><i class="${finPctClass(p)}" style="width:${Math.min(100, Math.max(2, Math.round(p*100)))}%"></i></div></div>`; }).join('') : dbEmpty('برای امسال بودجه‌ای تعیین نشده'),
    { tools:`<button class="db-link" onclick="nav('finance');setFinTab('budget')">همه</button>` });
}
function dbFinUpcomingHtml(){
  finEnsure();
  const rows = finTxnsInScope().filter(t=>!finDone(t) && t.kind!=='transfer').sort((a,b)=>(finDueDays(a)??1e9)-(finDueDays(b)??1e9)).slice(0, 6);
  return dbCard('دریافت و پرداخت‌های پیش رو', !FIN.loaded ? dbEmpty('در حال دریافت…') : rows.length ? `<div class="db-list">${rows.map(t=>{ const n = finDueDays(t);
      const who = t.personId ? personLabel(custById(t.personId)) : finSubject(t);
      return `<div class="db-li" onclick="openFinTxn(${t.id})"><div class="db-li-main"><span class="db-li-t">${who}</span>
        <span class="db-li-s">${t.method==='cheque' ? 'چک ' : ''}${t.kind==='receipt' ? 'دریافتی' : 'پرداختی'} · <span class="${n!==null && n<0 ? 'fin-a-payment' : ''}">${n===null ? '' : n<0 ? `${fmtNum(-n)} روز گذشته` : n===0 ? 'امروز' : `${fmtNum(n)} روز دیگر`}</span></span></div>
        ${finAmountHtml(t)}</div>`; }).join('')}</div>` : dbEmpty('سند انجام‌نشده یا چک در جریانی نیست'),
    { tools:`<button class="db-link" onclick="nav('finance');setFinTab('cheques')">چک‌ها</button>` });
}
/* ---- فاکتور فروش: دریافت‌ها و مانده (برای کسی که دسترسی مالی دارد) ---- */
/* بخش «دریافت» فرم فروش: کارت خلاصه (مبلغ فاکتور، دریافت‌شده، در جریان، مانده) با نوار پیشرفت و فهرست دریافت‌ها */
function finSalePayHtml(sale){
  if(!sale || !canFin()) return '';
  finEnsure();
  if(!FIN.loaded || !FIN.ready) return '';
  const total = saleTotal(sale.id), paid = finSalePaid(sale.id), open = finSaleOpen(sale.id), left = Math.max(0, total - paid - open);
  const recs = FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+sale.id).sort((a, b)=>b.key-a.key);
  const pct = v => total ? Math.min(100, Math.round(v/total*1000)/10) : 0;
  const st = paid >= total && total ? ['تسویه شده','g'] : paid + open >= total && total ? ['در جریان وصول','a'] : paid ? ['بخشی دریافت شده','a'] : ['دریافت نشده','r'];
  const can = left>0 && perm('receipt.create');
  const tile = (l, v, cls) => `<div class="sp-tile ${cls||''}"><span>${l}</span><b class="num">${fmtMoney(v)}</b></div>`;
  return `<div class="sp-card" data-print="دریافت‌ها">
    <div class="sp-head"><div class="sp-title">${ICO.wallet||''}<span>دریافت‌ها</span>${stPill(st[0], st[1])}</div>
      ${can ? `<button type="button" class="btn small" onclick="${state.saleModalOpen ? `if(state.saleAct!=='receipt')saleAct('receipt')` : `openFinTxn('new','receipt',{personId:${+sale.customerId}, saleId:${+sale.id}, amount:${left}})`}">+ ثبت دریافت <span class="num">${fmtMoney(left)}</span></button>` : ''}</div>
    <div class="sp-tiles">${tile('مبلغ فاکتور', total)}${tile('دریافت‌شده', paid, 'g')}${open ? tile('در جریان (چک و …)', open, 'a') : ''}${tile('مانده', left, left ? 'r' : '')}</div>
    <div class="sp-bar"><i class="g" style="width:${pct(paid)}%"></i><i class="a" style="width:${pct(open)}%"></i></div>
    ${recs.length ? `<div class="sp-list">${recs.map(t=>`<div class="sp-row" onclick="openFinTxn(${t.id})">
        <span class="sp-doc">${finKindLabel(t.kind)} <span class="num">${faDigits(t.docNo)}</span></span>
        <span class="num fin-dim">${fmtDateShort(t.day, t.month, t.year)}</span>
        <span class="fin-dim">${mkLabel(FIN_METHODS, t.method)||'—'}</span>
        <span>${finDone(t) ? stPill('انجام‌شده','g') : stPill('در جریان','a')}</span>
        <b class="num">${fmtMoney(t.amount)}</b></div>`).join('')}</div>` : `<div class="sp-empty">${paid ? 'دریافت این فاکتور در اسناد نرم‌افزار قبلی ثبت شده است.' : 'هنوز دریافتی برای این فاکتور ثبت نشده است.'}</div>`}
  </div>`;
}

