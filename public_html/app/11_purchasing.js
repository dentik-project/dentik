/* ======================= خرید و انبار =======================
   یک انبار. موجودی هر کالا = موجودی اول دوره + اصلاحیه‌ها + ردیف‌های کالاییِ فاکتور خرید − ردیف‌های فاکتور فروش (فقط کالای انباری).
   بهای تمام‌شده: میانگین موزون؛ رویدادها به ترتیب تاریخ (در یک روز: ورودها قبل از خروج‌ها) پیمایش می‌شوند (invCompute).
   - فاکتور خرید: ردیف «کالا» به انبار می‌رود و بودجهٔ «خرید کالا»ی واحد را مصرف می‌کند؛ ردیف «هزینه» بودجهٔ سرفصل خودش را.
     مالیات خرید اعتبار مالیاتی است (نه بهای کالا و نه هزینه). سند: بدهکار موجودی/هزینه/اعتبار مالیاتی، بستانکار حساب‌های پرداختنی تأمین‌کننده.
   - فروش بیش از موجودی فقط هشدار می‌دهد. */
let INV = { loaded:false, loading:false, ready:true, allUnits:false, myUnit:0, purchases:[], items:[], adjust:[], paid:{} };
let INV_MEMO = null, STOCK_LEVELS = null;
const invCan = k => can('purchasing', k);
async function loadInvData(){
  try{
    const d = await api('inv_data');
    INV.ready = d.ready!==false;
    INV.purchases = digitsIn(d.purchases||[]).map(p=>({ id:+p.id, docNo:+p.doc_no||0, supplierId: p.supplier_id? +p.supplier_id : 0, unitId: p.unit_id? +p.unit_id : 0,
      year:p.year, month:p.month, day:p.day, key:+p.date_key||0, refNo:p.ref_no||'', note:p.note||'', filePath:p.file_path||'', fileName:p.file_name||'', createdBy: p.created_by? String(p.created_by) : '' }));
    INV.items = (d.items||[]).map(i=>({ id:+i.id, purchaseId:+i.purchase_id, kind:i.kind==='expense' ? 'expense' : 'stock', productId: i.product_id? +i.product_id : 0, catId: i.category_id? +i.category_id : 0,
      description:i.description||'', qty:+i.qty||0, unitCost:+i.unit_cost||0, discount:+i.discount||0, tax:+i.tax||0 }));
    INV.adjust = digitsIn(d.adjust||[]).map(a=>({ id:+a.id, kind:a.kind==='opening' ? 'opening' : 'adjust', productId:+a.product_id, year:a.year, month:a.month, day:a.day, key:+a.date_key||0,
      qty:+a.qty||0, unitCost:+a.unit_cost||0, note:a.note||'' }));
    INV.paid = {}; (d.paid||[]).forEach(r=>{ INV.paid[+r.purchase_id] = { paid:+r.paid||0, open:+r.open||0 }; });
    INV.allUnits = !!d.allUnits; INV.myUnit = +d.myUnit||0;
    if(Array.isArray(d.categories) && !FIN.loaded){ FIN.cats = finMapCats(d.categories); }
    if(d.vatRate!==undefined && d.vatRate!==null) FIN_VAT = +d.vatRate||0;
  }catch(e){ INV.ready = false; }
  INV.loaded = true; INV_MEMO = null;
}
function invEnsure(){ if(!INV.loaded && !INV.loading){ INV.loading = true; loadInvData().then(()=>{ INV.loading = false; render(); }); } }
async function loadStockLevels(){ try{ const r = await api('stock_levels'); STOCK_LEVELS = r && r.levels ? r.levels : null; }catch(e){ STOCK_LEVELS = null; } }
const invPurchase = id => INV.purchases.find(p=>p.id===+id);
const invItemsOf = pid => INV.items.filter(i=>i.purchaseId===+pid);
const invLineNet = i => Math.round(i.qty*i.unitCost) - i.discount;
const invLineTotal = i => invLineNet(i) + i.tax;
function invTotals(items){ const r = { gross:0, disc:0, tax:0, total:0, stock:0, expense:0 }; items.forEach(i=>{ const g = Math.round(i.qty*i.unitCost); r.gross += g; r.disc += i.discount; r.tax += i.tax; r.total += g - i.discount + i.tax; r[i.kind] += g - i.discount; }); return r; }
function invPurchaseTotal(pid){ return invTotals(invItemsOf(pid)).total; }
function invPaid(pid){ return INV.paid[+pid] || { paid:0, open:0 }; }
function invSupplierName(p){ return p && p.supplierId ? ((CUSTOMERS.find(c=>c.id===p.supplierId)||{}).name||'') : ''; }
function invAllUnits(){ return INV.allUnits || FIN.allUnits; }
function invMyUnit(){ return INV.myUnit || finMyUnitId(); }
function invPurchasesInScope(){ if(invAllUnits()) return INV.purchases; const u = invMyUnit(); return INV.purchases.filter(p=>p.unitId===u); }
const invProduct = id => PRODUCTS.find(p=>+p.id===+id);
const invStockProducts = () => PRODUCTS.filter(p=>p.isStock!==false);
function invQtyFmt(q){ return (Math.round(q*100)/100).toLocaleString('fa-IR'); }

/* موجودی، میانگین و بهای تمام‌شده — یک بار در هر رندر */
function invCompute(){
  if(INV_MEMO) return INV_MEMO;
  const ev = [];
  INV.adjust.forEach(a=>ev.push({ pid:a.productId, key:a.key, ord: a.qty>0 ? 0 : 2, qty:a.qty, cost:a.unitCost, type:a.kind, ref:a }));
  INV.items.filter(i=>i.kind==='stock').forEach(i=>{ const p = invPurchase(i.purchaseId); if(!p) return; ev.push({ pid:i.productId, key:p.key, ord:1, qty:i.qty, cost: i.qty ? invLineNet(i)/i.qty : 0, type:'purchase', ref:p, item:i }); });
  SALE_ITEMS.forEach(si=>{ const pr = invProduct(si.productId); if(!pr || pr.isStock===false) return; const s = SALES.find(x=>+x.id===+si.saleId); if(!s) return;
    ev.push({ pid:+si.productId, key:finKey(s.year, s.month, s.day), ord:3, qty:-(+si.qty||0), type:'sale', ref:s, item:si }); });
  ev.sort((a,b)=>a.key-b.key || a.ord-b.ord || (a.ref.id||0)-(b.ref.id||0));
  const st = {}, cogs = {};
  ev.forEach(e=>{
    const s = st[e.pid] || (st[e.pid] = { qty:0, avg:0, rows:[], lastIn:null });
    if(e.qty>0){
      const cost = (e.type==='adjust' && !e.cost) ? s.avg : e.cost, base = Math.max(s.qty, 0);
      s.avg = (base*s.avg + e.qty*cost) / (base + e.qty);
      e.unitCost = cost; s.lastIn = e;
    } else {
      e.unitCost = s.avg;
      if(e.type==='sale') cogs[e.item.id] = Math.round(-e.qty*s.avg);
    }
    s.qty += e.qty; e.balance = s.qty; e.avg = s.avg; s.rows.push(e);
  });
  INV_MEMO = { st, cogs, ev };
  return INV_MEMO;
}
function invStockOf(pid){ return (invCompute().st[+pid] || { qty:0, avg:0, rows:[] }); }
/* موجودی برای هشدار فروش: از داده‌های انبار اگر بارگذاری شده، وگرنه از stock_levels */
function invAvailable(pid){
  if(INV.loaded && INV.ready) return invStockOf(pid).qty;
  if(STOCK_LEVELS && STOCK_LEVELS[pid]!==undefined) return +STOCK_LEVELS[pid];
  return null;
}
/* بهای تمام‌شده و درآمد خالص فروش‌ها در یک بازهٔ date_key */
function invSalesCogs(a, b){
  const { cogs } = invCompute(); let total = 0;
  SALE_ITEMS.forEach(si=>{ if(cogs[si.id]===undefined) return; const s = SALES.find(x=>+x.id===+si.saleId); if(!s) return; const k = finKey(s.year, s.month, s.day); if(k>=a && k<=b) total += cogs[si.id]; });
  return total;
}
/* کسری/ضایعات (اصلاح کاهشی) منهای اضافهٔ شمارش، به بهای میانگین */
function invShrink(a, b){ return invCompute().ev.filter(e=>e.type==='adjust' && e.key>=a && e.key<=b).reduce((s,e)=>s - Math.round(e.qty*e.unitCost), 0); }
/* سند حسابداری فاکتور خرید */
function invJournal(p){
  const items = invItemsOf(p.id), t = invTotals(items), L = [];
  if(t.stock) L.push({ code:'1150', name:'موجودی کالا', debit:t.stock, credit:0 });
  const byCat = {}; items.filter(i=>i.kind==='expense').forEach(i=>{ byCat[i.catId] = (byCat[i.catId]||0) + invLineNet(i); });
  Object.entries(byCat).forEach(([cid, v])=>{ const c = finCat(cid); L.push({ code:finCatCode(c), name:c ? c.name : 'هزینه', debit:v, credit:0 }); });
  if(t.tax) L.push({ code:'1160', name:'اعتبار مالیات بر ارزش افزودهٔ خرید', debit:t.tax, credit:0 });
  L.push({ code:'2110', name:`حساب‌های پرداختنی — ${invSupplierName(p)}`, debit:0, credit:t.total });
  return L;
}

/* ======================= صفحه ======================= */
function setInvTab(t){ state.invTab = t; render(); }
function invTabsList(){ return [['purchases','خریدها'],['stock','موجودی کالا'],['adjust','اصلاحیه‌ها'],['profit','سود کالاها']].filter(([k])=> k==='profit' ? invCan('cost') : true); }
function pagePurchasing(){
  invEnsure();
  if(hasPerm('finance')) finEnsure();
  const tabs = invTabsList();
  let tab = state.invTab; if(!tabs.find(t=>t[0]===tab)) tab = 'purchases';
  const sub = { purchases:invPurchasesHtml, stock:invStockHtml, adjust:invAdjustListHtml, profit:invProfitHtml }[tab];
  return hubRender('خرید و انبار', stdTabsHtml(tabs, tab, 'setInvTab'), ()=> !INV.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات…</div>` }) : sub());
}
function invNotes(){ return INV.ready ? '' : `<div class="tf-note" style="margin-bottom:14px">جدول‌های خرید و انبار هنوز ساخته نشده‌اند — فایل‌های <b>add_finance.sql</b> و <b>add_purchases_inventory.sql</b> را اجرا کنید.</div>`; }
function invPeriod(){
  if(!state.invRangeMode){ const t = getCurrentPersianYMD(); state.invRangeMode = 'year'; state.invDateFrom = {year:t.year, month:MONTHS[0], day:'۱'}; state.invDateTo = {year:t.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))}; }
  const f = state.invDateFrom, t = state.invDateTo;
  return { a: f ? finKey(f.year, f.month, f.day) : 0, b: t ? finKey(t.year, t.month, t.day) : 1e9 };
}

/* ---- خریدها ---- */
function invPurchasesHtml(){
  const P = invPeriod();
  const list = invPurchasesInScope().filter(p=>p.key>=P.a && p.key<=P.b);
  const sumK = k => list.reduce((s,p)=>s+invTotals(invItemsOf(p.id))[k], 0);
  const due = invPurchasesInScope().reduce((s,p)=>s + Math.max(0, invPurchaseTotal(p.id) - invPaid(p.id).paid), 0);
  const tiles = [
    dbKpi('خرید دوره', fmtToman(sumK('total')), `${fmtNum(list.length)} فاکتور`),
    dbKpi('خرید کالا', fmtToman(sumK('stock')), 'بدون مالیات'),
    dbKpi('خرید هزینه‌ای', fmtToman(sumK('expense')), 'بدون مالیات'),
    dbKpi('بدهی به تأمین‌کنندگان', fmtToman(due), 'مانده پرداخت‌نشدهٔ همهٔ فاکتورها'),
  ];
  const sup = p => invSupplierName(p);
  const itemsTxt = p => invItemsOf(p.id).map(i=> i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : ((finCat(i.catId)||{}).name||'هزینه')).join('، ');
  const left = p => invPurchaseTotal(p.id) - invPaid(p.id).paid;
  const cols = [
    { id:'no', label:'شماره', width:64, sort:p=>p.docNo, cell:p=>faDigits(p.docNo) },
    { id:'date', label:'تاریخ', width:96, sort:p=>p.key*100000+p.id, cell:p=>fmtDateShort(p.day, p.month, p.year) },
    { id:'supplier', label:'تأمین‌کننده', align:'right', keepDigits:true, sort:sup, filter:true, text:sup, cell:p=>p.supplierId ? customerLinkHtml(p.supplierId) : '—' },
    { id:'items', label:'اقلام', align:'right', keepDigits:true, filter:true, text:itemsTxt, cell:itemsTxt },
    { id:'ref', label:'شمارهٔ فاکتور فروشنده', cell:p=>p.refNo ? `<span class="num">${faDigits(p.refNo)}</span>` : '—' },
    ...(invAllUnits() ? [{ id:'unit', label:'واحد', filter:true, text:p=>finUnitName(p.unitId), cell:p=>finUnitName(p.unitId)||'—' }] : []),
    { id:'total', label:'مبلغ کل (تومان)', sort:p=>invPurchaseTotal(p.id), cell:p=>`<b class="num">${fmtNum(invPurchaseTotal(p.id))}</b>`, total:L=>fmtNum(L.reduce((s,p)=>s+invPurchaseTotal(p.id), 0)) },
    { id:'left', label:'مانده پرداخت', sort:left, filter:'select', options:[['all','همه'],['due','پرداخت‌نشده'],['paid','تسویه‌شده']], match:(p,v)=> v==='due' ? left(p)>0 : left(p)<=0,
      cell:p=>{ const l = left(p); return l>0 ? `<span class="num fin-a-payment">${fmtNum(l)}</span>` : '<span class="fin-a-receipt">تسویه</span>'; }, total:L=>fmtNum(L.reduce((s,p)=>s+Math.max(0, left(p)), 0)) },
  ];
  return pageShell({ title:'خریدها', tableKey:'invPurchases', tools:`${dateFilterDropdownHtml('inv')}${dtToolsHtml('invPurchases', cols)}${invCan('record')? `<button class="btn" onclick="openInvPurchase('new')">+ فاکتور خرید</button>` : ''}`,
    body:`${invNotes()}<div class="db-kpis mk-kpis" style="margin-bottom:14px">${tiles.join('')}</div>
    ${dentikTable('invPurchases', { cols, list, totals:true, emptyText:'در این دوره خریدی ثبت نشده', rowClick:p=>`openInvPurchase(${p.id})` })}` });
}

/* ---- فرم فاکتور خرید ---- */
const invEmptyRow = () => ({ kind:'stock', productId:'', catId:'', description:'', qty:1, unitCost:0, discount:0, tax:0 });
function openInvPurchase(id){
  const p = id==='new' ? null : invPurchase(id);
  if(id!=='new' && !p) return;
  sfForgetInputs('closeInvPurchase');
  state.invPurForm = p ? p.id : 'new';
  state.invSupplier = p ? p.supplierId : 0;
  state.invRows = p ? invItemsOf(p.id).map(i=>({ kind:i.kind, productId:i.productId||'', catId:i.catId||'', description:i.description, qty:i.qty, unitCost:i.unitCost, discount:i.discount, tax:i.tax })) : [invEmptyRow()];
  state.invFile = p && p.filePath ? { path:p.filePath, name:p.fileName } : null;
  if(!FIN_VAT && FIN_VAT!==0) loadFinVat();
  render();
}
function closeInvPurchase(){ state.invPurForm = null; state.invRows = null; state.invFile = null; render(); }
CC_ON_PICK.inv = id => { invHarvest(); state.invSupplier = +id||0; render(); };
/* invHarvest = خواندن فرم پیش از تغییر state در یک کنترل‌کننده؛ رندرِ بعدی دوباره از DOM نمی‌خواند */
let INV_SYNCED = false;
function invHarvest(){ invReadDom(); INV_SYNCED = true; }
function invReadDom(){
  const sup = document.getElementById('cc-inv-id'); if(sup) state.invSupplier = +sup.value||0;
  if(!state.invRows) return;
  state.invRows = state.invRows.map((r,i)=>{
    const g = f => document.getElementById(`ip-${i}-${f}`);
    if(!g('qty')) return r;
    return { kind: g('kind') ? g('kind').value : r.kind, productId: g('product') ? g('product').value : r.productId, catId: g('cat') ? g('cat').value : r.catId,
      description: g('desc').value, qty: parseDec(g('qty').value)||0, unitCost: parseFa(g('cost').value), discount: parseFa(g('disc').value), tax: parseFa(g('tax').value) };
  });
}
function invRowAdd(){ invHarvest(); state.invRows.push(invEmptyRow()); SF_DIRTY.closeInvPurchase = true; render(); }
function invRowDel(i){ invHarvest(); state.invRows.splice(i, 1); if(!state.invRows.length) state.invRows.push(invEmptyRow()); SF_DIRTY.closeInvPurchase = true; render(); }
function invRowRefresh(){ invHarvest(); render(); }
function invPickProduct(i, el){ invHarvest(); const r = state.invRows[i]; if(r && el.value && !r.unitCost){ const st = invStockOf(el.value); if(st.avg) r.unitCost = Math.round(st.avg); } render(); }
function invMoneyInput(el){ const v = parseFa(el.value); el.value = v ? fmtNum(v) : ''; invRecalc(); }
function invRecalc(){
  invReadDom();
  const t = invTotals(state.invRows.map(r=>({ ...r, kind:r.kind })));
  state.invRows.forEach((r,i)=>{ const el = document.getElementById(`ip-${i}-total`); if(el){ const n = Math.round(r.qty*r.unitCost) - r.discount + r.tax; el.textContent = n ? fmtNum(n) : ''; } });
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = fmtNum(v); };
  set('ip-sum-gross', t.gross); set('ip-sum-disc', t.disc); set('ip-sum-tax', t.tax); set('ip-sum-total', t.total);
}
function invApplyVat(){
  invHarvest();
  const rate = FIN_VAT || 0; if(!rate){ alert('نرخ مالیات در مالی › تنظیمات تعیین نشده.'); return; }
  state.invRows = state.invRows.map(r=>({ ...r, tax: Math.round((Math.round(r.qty*r.unitCost) - r.discount)*rate/100) }));
  SF_DIRTY.closeInvPurchase = true; render();
}
async function invUpload(el){
  const file = el.files[0]; if(!file) return;
  const fd = new FormData(); fd.append('file', file);
  try{
    const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd });
    const data = await res.json(); if(!res.ok) throw new Error(data.error || 'خطا در آپلود');
    invHarvest(); state.invFile = { path:data.path, name:data.name }; SF_DIRTY.closeInvPurchase = true; render();
  }catch(e){ showToast(e.message||'خطا در آپلود فایل'); }
}
function invCanEdit(p){
  if(!invCan('record')) return false;
  return !(p && finLockKey() && p.key<=finLockKey());
}
function invPurchaseFormHtml(){
  if(!state.invPurForm) return '';
  const isEdit = state.invPurForm!=='new';
  const p = isEdit ? invPurchase(state.invPurForm) : null;
  if(isEdit && !p){ state.invPurForm = null; return ''; }
  const ro = !invCanEdit(p), dis = ro ? 'disabled' : '';
  const rows = state.invRows || [invEmptyRow()];
  const today = getCurrentPersianYMD(), d = p ? { year:p.year, month:p.month, day:p.day } : today;
  const v = id => (document.getElementById(id)||{}).value;
  const curUnit = invAllUnits() ? (v('ip-unit')!==undefined ? +v('ip-unit') : (p ? p.unitId : (+state.finUnit || invMyUnit()))) : invMyUnit();
  const curYear = v('cal-date-year-invp') || d.year, curMonth = v('cal-date-month-invp') || d.month;
  const products = invStockProducts();
  const expCats = finCatTree(['expense'], true);
  const t = invTotals(rows);
  const money = (i, f, val) => `<input id="ip-${i}-${f}" class="inv-in num" data-no-value-restore inputmode="numeric" ${dis} value="${val? fmtNum(val) : ''}" placeholder="—" oninput="invMoneyInput(this)"/>`;
  const rowHtml = (r, i) => `<tr>
    <td class="num ip-n">${faDigits(i+1)}</td>
    <td><select id="ip-${i}-kind" class="inv-in" data-no-value-restore ${dis} onchange="invRowRefresh()"><option value="stock" ${r.kind==='stock'?'selected':''}>کالا</option><option value="expense" ${r.kind==='expense'?'selected':''}>هزینه</option></select></td>
    <td>${r.kind==='stock'
      ? `<select id="ip-${i}-product" class="inv-in" data-no-value-restore ${dis} onchange="invPickProduct(${i}, this)"><option value="">انتخاب کالا</option>${products.map(x=>`<option value="${x.id}" ${String(r.productId)===String(x.id)?'selected':''}>${x.name}</option>`).join('')}</select>`
      : `<select id="ip-${i}-cat" class="inv-in" data-no-value-restore ${dis} onchange="invRowRefresh()"><option value="">انتخاب سرفصل</option>${expCats.map(x=>`<option value="${x.c.id}" ${String(r.catId)===String(x.c.id)?'selected':''}>${x.depth?'— ':''}${x.c.name}</option>`).join('')}</select>`}</td>
    <td><input id="ip-${i}-desc" class="inv-in" data-no-value-restore ${dis} value="${String(r.description||'').replace(/"/g,'&quot;')}" placeholder="—"/></td>
    <td><input id="ip-${i}-qty" class="inv-in num ip-qty" data-no-value-restore inputmode="decimal" ${dis} value="${r.qty? faDigits(r.qty) : ''}" oninput="faDigitsInput(this);invRecalc()"/></td>
    <td>${money(i, 'cost', r.unitCost)}</td>
    <td>${money(i, 'disc', r.discount)}</td>
    <td>${money(i, 'tax', r.tax)}</td>
    <td class="num ip-total" id="ip-${i}-total">${fmtNum(Math.round(r.qty*r.unitCost) - r.discount + r.tax) || ''}</td>
    <td>${ro ? '' : `<button type="button" class="ip-del" title="حذف ردیف" onclick="invRowDel(${i})">×</button>`}</td>
  </tr>`;
  /* نوار بودجه: «خرید کالا» و هر سرفصل هزینه (فقط برای کسی که دسترسی مالی دارد) */
  let bars = '';
  if(FIN.loaded && curUnit){
    const m = MONTHS.indexOf(curMonth)+1, stockCat = FIN.cats.find(c=>c.sys==='stock');
    const parts = [];
    if(stockCat && t.stock) parts.push([stockCat.id, t.stock]);
    const byCat = {}; rows.filter(r=>r.kind==='expense' && r.catId).forEach(r=>{ byCat[r.catId] = (byCat[r.catId]||0) + Math.round(r.qty*r.unitCost) - r.discount; });
    Object.entries(byCat).forEach(([c, a])=>parts.push([+c, a]));
    bars = parts.map(([c, a])=>finBudgetBarHtml(finBudgetStatus(c, curUnit, curYear, m, 0, p ? p.id : 0), a)).join('');
  }
  const pay = p ? (()=>{ const total = invPurchaseTotal(p.id), pd = invPaid(p.id), left = total - pd.paid - pd.open;
    const txns = FIN.loaded ? FIN.txns.filter(x=>x.purchaseId===p.id) : [];
    return `<div class="fin-salepay" data-print="پرداخت‌ها"><span>پرداخت‌شده: <b class="num">${fmtNum(pd.paid)}</b></span>${pd.open? `<span>در جریان: <b class="num">${fmtNum(pd.open)}</b></span>` : ''}
      <span class="${left>0?'fin-a-payment':'fin-a-receipt'}">${left>0 ? `مانده: <b class="num">${fmtNum(left)}</b>` : 'تسویه شده'}</span>
      ${txns.map(x=>`<a class="cust-link" onclick="openFinTxn(${x.id})">پرداخت ${faDigits(x.docNo)}</a>`).join('')}
      ${left>0 && hasPerm('finance') && finCan('record') ? `<button type="button" class="btn secondary small" onclick="openFinTxn('new','payment',{personId:${p.supplierId}, purchaseId:${p.id}, amount:${left}, unitId:${p.unitId||0}})">ثبت پرداخت</button>` : ''}</div>`; })() : '';
  return stdFormHtml({ entity: p ? `خرید ${faDigits(p.docNo)}` : 'فاکتور خرید', isEdit, name: p ? invSupplierName(p) : '', width:1000, readOnly:ro, stayOpen:true,
    onSave: ro ? null : 'saveInvPurchase()', onClose:'closeInvPurchase', onDelete: isEdit && !ro ? `deleteInvPurchase(${p.id})` : null, body:`
    <div class="ip-head">
      <div class="field"><label>تأمین‌کننده</label>${ro ? `<div class="tf-static">${p && p.supplierId ? customerLinkHtml(p.supplierId) : '—'}</div>` : customerComboHtml('inv', state.invSupplier||'')}</div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('invp', d.year, d.month, d.day)}</div>
      <div class="field"><label>واحد</label>${invAllUnits() ? mkSelectHtml('ip-unit', BUSINESS_UNITS.map(u=>[u.id, u.name]), curUnit, 'انتخاب واحد', `${dis} onchange="invRowRefresh()"`) : `<div class="tf-static">${finUnitName(invMyUnit())||'—'}</div>`}</div>
      <div class="field"><label>شمارهٔ فاکتور فروشنده</label>${latinNumInputHtml('ip-ref', p ? p.refNo : '', 'text')}</div>
    </div>
    <div class="field" data-print="اقلام"><div class="ip-wrap"><table class="ip-table">
      <thead><tr><th>#</th><th>نوع</th><th>کالا / سرفصل</th><th>شرح</th><th>تعداد</th><th>مبلغ واحد</th><th>تخفیف</th><th>مالیات</th><th>جمع</th><th></th></tr></thead>
      <tbody>${rows.map(rowHtml).join('')}</tbody></table></div>
      <div class="ip-foot">
        ${ro ? '<span></span>' : `<div class="ip-actions"><button type="button" class="btn secondary small" onclick="invRowAdd()">+ ردیف</button><button type="button" class="btn secondary small" onclick="invApplyVat()" title="مالیات بر ارزش افزوده با نرخ تنظیمات روی همهٔ ردیف‌ها">مالیات ${FIN_VAT? faDigits(FIN_VAT)+'٪' : ''}</button></div>`}
        <table class="ip-sums"><tr><td>مجموع</td><td class="num" id="ip-sum-gross">${fmtNum(t.gross)}</td></tr><tr><td>تخفیف</td><td class="num" id="ip-sum-disc">${fmtNum(t.disc)}</td></tr>
          <tr><td>مالیات</td><td class="num" id="ip-sum-tax">${fmtNum(t.tax)}</td></tr><tr class="ip-grand"><td>مبلغ کل (تومان)</td><td class="num" id="ip-sum-total">${fmtNum(t.total)}</td></tr></table>
      </div></div>
    ${bars}
    <div class="sf-row">
      <div class="field"><label>توضیحات</label><textarea id="ip-note" ${dis} rows="2">${p ? String(p.note).replace(/</g,'&lt;') : ''}</textarea></div>
      <div class="field"><label>پیوست (فاکتور فروشنده)</label>${state.invFile ? `<div class="tf-static fin-file"><a href="${state.invFile.path}" target="_blank" rel="noopener">${state.invFile.name||'فایل'}</a>${ro? '' : `<button type="button" title="حذف پیوست" onclick="invHarvest();state.invFile=null;SF_DIRTY.closeInvPurchase=true;render()">×</button>`}</div>` : (ro ? '<div class="tf-static">—</div>' : `<input type="file" onchange="invUpload(this)"/>`)}</div>
    </div>
    ${pay}
    ${p && hasPerm('finance') ? `<div class="field" data-print="سند حسابداری"><label>سند حسابداری</label><table class="fin-jr"><thead><tr><th>کد</th><th>حساب</th><th>بدهکار</th><th>بستانکار</th></tr></thead><tbody>
      ${invJournal(p).map(l=>`<tr><td class="num">${faDigits(l.code)}</td><td>${l.name}</td><td class="num">${l.debit? fmtNum(l.debit) : ''}</td><td class="num">${l.credit? fmtNum(l.credit) : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}` });
}
async function saveInvPurchase(){
  invHarvest();
  const v = id => (document.getElementById(id)||{}).value || '';
  if(!state.invSupplier){ alert('تأمین‌کننده را انتخاب کنید.'); return; }
  const day = v('cal-date-day-invp'); if(!day){ alert('تاریخ را انتخاب کنید.'); return; }
  const unitId = invAllUnits() ? v('ip-unit') : invMyUnit();
  if(!unitId){ alert('واحد را انتخاب کنید.'); return; }
  const items = [];
  for(const [i, r] of state.invRows.entries()){
    const empty = !r.productId && !r.catId && !r.unitCost && !r.description;
    if(empty) continue;
    if(r.kind==='stock' && !r.productId){ alert(`ردیف ${faDigits(i+1)}: کالا را انتخاب کنید.`); return; }
    if(r.kind==='expense' && !r.catId){ alert(`ردیف ${faDigits(i+1)}: سرفصل هزینه را انتخاب کنید.`); return; }
    if(!(r.qty>0)){ alert(`ردیف ${faDigits(i+1)}: تعداد را وارد کنید.`); return; }
    items.push({ kind:r.kind, productId:r.productId, categoryId:r.catId, description:r.description, qty:r.qty, unitCost:r.unitCost, discount:r.discount, tax:r.tax });
  }
  if(!items.length){ alert('حداقل یک ردیف وارد کنید.'); return; }
  const isEdit = state.invPurForm!=='new';
  const body = { supplierId:state.invSupplier, unitId, year:v('cal-date-year-invp'), month:v('cal-date-month-invp'), day, refNo:readLatinNum('ip-ref'), note:v('ip-note'),
    filePath: state.invFile ? state.invFile.path : '', fileName: state.invFile ? state.invFile.name : '', items };
  if(isEdit) body.id = state.invPurForm;
  try{
    const res = await api('inv_purchase_save', {method:'POST', body});
    await loadInvData();
    showToast(isEdit ? 'ذخیره شد' : 'فاکتور خرید ثبت شد');
    if(!isEdit){ state.invPurForm = res.id; sfForgetInputs('closeInvPurchase'); }
    render();
    return true;
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteInvPurchase(id){
  if(!confirm('این فاکتور خرید حذف شود؟ پرداخت‌های آن به‌صورت پیش‌پرداخت به تأمین‌کننده باقی می‌مانند.')) return;
  try{ await api('inv_purchase_delete', {method:'POST', body:{id}}); await Promise.all([loadInvData(), FIN.loaded ? loadFinData() : null]); SF_DIRTY.closeInvPurchase = false; closeInvPurchase(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- موجودی کالا و کاردکس ---- */
function invStockHtml(){
  const showCost = invCan('cost');
  const list = invStockProducts().map(p=>({ p, s:invStockOf(p.id) }));
  const value = r => Math.round(Math.max(0, r.s.qty)*r.s.avg);
  const cols = [
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, sort:r=>r.p.name, filter:true, text:r=>r.p.name, cell:r=>r.p.name },
    { id:'cat', label:'دسته', filter:true, text:r=>r.p.category||'', cell:r=>r.p.category||'—' },
    { id:'code', label:'کد', cell:r=>r.p.code ? `<span class="num">${faDigits(r.p.code)}</span>` : '—' },
    { id:'qty', label:'موجودی', sort:r=>r.s.qty, filter:'select', options:[['all','همه'],['in','موجود'],['out','ناموجود'],['neg','منفی']], match:(r,v)=> v==='in' ? r.s.qty>0 : v==='out' ? r.s.qty<=0 : r.s.qty<0,
      cell:r=>`<b class="num ${r.s.qty<0?'fin-a-payment':r.s.qty===0?'fin-dim':''}">${invQtyFmt(r.s.qty)}</b>` },
    ...(showCost ? [
      { id:'avg', label:'میانگین بهای واحد', sort:r=>r.s.avg, cell:r=>r.s.avg ? fmtNum(Math.round(r.s.avg)) : '—' },
      { id:'value', label:'ارزش موجودی (تومان)', sort:value, cell:r=>value(r) ? fmtNum(value(r)) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+value(r), 0)) },
    ] : []),
    { id:'last', label:'آخرین ورود', sort:r=>r.s.lastIn ? r.s.lastIn.key : 0, cell:r=>{ const e = r.s.lastIn; if(!e) return '—'; const d = e.ref; return fmtDateShort(d.day, d.month, d.year); } },
  ];
  const neg = list.filter(r=>r.s.qty<0).length;
  return pageShell({ title:'موجودی کالا', tableKey:'invStock', tools:`${dtToolsHtml('invStock', cols)}${invCan('adjust')? `<button class="btn" onclick="openInvAdjust('new')">+ موجودی اول دوره / اصلاح</button>` : ''}`,
    body:`${invNotes()}${neg ? `<div class="tf-note" style="margin-bottom:10px">${fmtNum(neg)} کالا موجودی منفی دارد — یعنی بیش از خرید ثبت‌شده فروخته شده. موجودی اول دوره یا فاکتور خرید آن را ثبت کنید.</div>` : ''}
    ${dentikTable('invStock', { cols, list, totals:showCost, emptyText:'کالای انباری تعریف نشده', rowClick:r=>`openInvCardex(${r.p.id})` })}` });
}
function openInvCardex(pid){ state.invCardex = +pid; render(); }
function closeInvCardex(){ state.invCardex = null; render(); }
function invCardexFormHtml(){
  if(!state.invCardex) return '';
  const p = invProduct(state.invCardex); if(!p){ state.invCardex = null; return ''; }
  const s = invStockOf(p.id), showCost = invCan('cost');
  const label = e => e.type==='purchase' ? `خرید ${faDigits(e.ref.docNo)} — ${invSupplierName(e.ref)}` : e.type==='sale' ? `فروش ${faDigits(saleNo(e.ref))} — ${e.ref.customerName||''}` : e.type==='opening' ? 'موجودی اول دوره' : `اصلاح موجودی${e.ref.note? ' — '+e.ref.note : ''}`;
  const open = e => e.type==='purchase' ? `openInvPurchase(${e.ref.id})` : e.type==='sale' ? `openSaleModal(null, ${e.ref.id})` : `openInvAdjust(${e.ref.id})`;
  const rows = s.rows.slice().reverse();
  return stdFormHtml({ entity:'کاردکس', isEdit:true, name:p.name, width:760, readOnly:true, onClose:'closeInvCardex', body:`
    <div class="fin-accbal">موجودی: <b class="num">${invQtyFmt(s.qty)}</b>${showCost && s.avg ? ` — میانگین بهای واحد: <b class="num">${fmtNum(Math.round(s.avg))}</b> تومان` : ''}</div>
    <div class="field" data-print="کاردکس">${rows.length ? `<div class="fin-ledger" style="max-height:420px"><table class="fin-jr"><thead><tr><th>تاریخ</th><th>شرح</th><th>ورود</th><th>خروج</th><th>مانده</th>${showCost ? '<th>بهای واحد</th>' : ''}</tr></thead><tbody>
      ${rows.map(e=>`<tr class="fin-ledger-row" onclick="${open(e)}"><td class="num">${fmtDateShort(e.ref.day, e.ref.month, e.ref.year)}</td><td>${label(e)}</td><td class="num">${e.qty>0 ? invQtyFmt(e.qty) : ''}</td><td class="num">${e.qty<0 ? invQtyFmt(-e.qty) : ''}</td><td class="num">${invQtyFmt(e.balance)}</td>${showCost ? `<td class="num">${e.unitCost ? fmtNum(Math.round(e.unitCost)) : '—'}</td>` : ''}</tr>`).join('')}
      </tbody></table></div>` : '<div class="de-hint">هنوز گردشی ندارد.</div>'}</div>` });
}

/* ---- موجودی اول دوره و اصلاحیه‌ها ---- */
function invAdjustListHtml(){
  const showCost = invCan('cost');
  const list = INV.adjust.slice().sort((a,b)=>b.key-a.key || b.id-a.id);
  const pname = a => (invProduct(a.productId)||{}).name || '';
  const cols = [
    { id:'date', label:'تاریخ', width:96, sort:a=>a.key, cell:a=>fmtDateShort(a.day, a.month, a.year) },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'],['opening','موجودی اول دوره'],['adjust','اصلاح موجودی']], match:(a,v)=>a.kind===v, cell:a=>a.kind==='opening' ? 'موجودی اول دوره' : 'اصلاح موجودی' },
    { id:'product', label:'کالا', align:'right', keepDigits:true, filter:true, text:pname, cell:pname },
    { id:'qty', label:'تعداد', sort:a=>a.qty, cell:a=>`<b class="num ${a.qty<0?'fin-a-payment':'fin-a-receipt'}">${a.qty>0?'+':'−'}${invQtyFmt(Math.abs(a.qty))}</b>` },
    ...(showCost ? [{ id:'cost', label:'بهای واحد', cell:a=>a.unitCost ? fmtNum(a.unitCost) : 'میانگین' }] : []),
    { id:'note', label:'شرح', align:'right', ellipsis:true, filter:true, text:a=>a.note, cell:a=>String(a.note||'—').replace(/</g,'&lt;') },
  ];
  return pageShell({ title:'اصلاحیه‌ها', tableKey:'invAdjust', tools:`${dtToolsHtml('invAdjust', cols)}${invCan('adjust')? `<button class="btn" onclick="openInvAdjust('new')">+ موجودی اول دوره / اصلاح</button>` : ''}`,
    body:`${invNotes()}<div class="tf-note" style="margin-bottom:10px">موجودی اول دوره را یک بار برای هر کالا با بهای واحد ثبت کنید. کسری، ضایعات یا اختلاف شمارش را با «اصلاح موجودی» ثبت کنید؛ کاهش به بهای میانگین در سود و زیان «کسری و ضایعات انبار» می‌شود.</div>
    ${dentikTable('invAdjust', { cols, list, emptyText:'هنوز موجودی اول دوره یا اصلاحیه‌ای ثبت نشده', rowClick:a=>`openInvAdjust(${a.id})` })}` });
}
function openInvAdjust(id){ sfForgetInputs('closeInvAdjust'); state.invAdjForm = id==='new' ? 'new' : +id; render(); }
function closeInvAdjust(){ state.invAdjForm = null; render(); }
function invAdjustFormHtml(){
  if(!state.invAdjForm) return '';
  const isEdit = state.invAdjForm!=='new';
  const a = isEdit ? INV.adjust.find(x=>x.id===state.invAdjForm) : null;
  if(isEdit && !a){ state.invAdjForm = null; return ''; }
  const ro = !invCan('adjust') || (a && finLockKey() && a.key<=finLockKey()), dis = ro ? 'disabled' : '';
  const kind = (document.getElementById('ia-kind')||{}).value || (a ? a.kind : 'opening');
  const dir = (document.getElementById('ia-dir')||{}).value || (a && a.qty<0 ? 'out' : 'in');
  const today = getCurrentPersianYMD(), d = a ? { year:a.year, month:a.month, day:a.day } : today;
  const pid = (document.getElementById('ia-product')||{}).value || (a ? a.productId : '');
  const st = pid ? invStockOf(pid) : null;
  return stdFormHtml({ entity: a ? (a.kind==='opening' ? 'موجودی اول دوره' : 'اصلاح موجودی') : 'موجودی اول دوره / اصلاح', isEdit, name: a ? (invProduct(a.productId)||{}).name : '', width:520, readOnly:ro, noPrint:true,
    onSave: ro ? null : 'saveInvAdjust()', onClose:'closeInvAdjust', onDelete: isEdit && !ro ? `deleteInvAdjust(${a.id})` : null, body:`
    <div class="sf-row">
      <div class="field"><label>نوع</label><select id="ia-kind" ${dis} onchange="render()"><option value="opening" ${kind==='opening'?'selected':''}>موجودی اول دوره</option><option value="adjust" ${kind==='adjust'?'selected':''}>اصلاح موجودی (شمارش، کسری، ضایعات)</option></select></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('inva', d.year, d.month, d.day)}</div>
    </div>
    <div class="field"><label>کالا</label><select id="ia-product" ${dis} onchange="render()"><option value="">انتخاب کالا</option>${invStockProducts().map(x=>`<option value="${x.id}" ${String(pid)===String(x.id)?'selected':''}>${x.name}</option>`).join('')}</select>
      ${st ? `<div class="de-hint">موجودی فعلی: ${invQtyFmt(st.qty)}${invCan('cost') && st.avg ? ` — میانگین بهای واحد: ${fmtNum(Math.round(st.avg))}` : ''}</div>` : ''}</div>
    <div class="sf-row">
      ${kind==='adjust' ? `<div class="field"><label>جهت</label><select id="ia-dir" ${dis} onchange="render()"><option value="in" ${dir==='in'?'selected':''}>افزایش</option><option value="out" ${dir==='out'?'selected':''}>کاهش (کسری / ضایعات)</option></select></div>` : ''}
      <div class="field"><label>تعداد</label><input id="ia-qty" class="num" inputmode="decimal" ${dis} value="${a ? faDigits(Math.abs(a.qty)) : ''}" oninput="faDigitsInput(this)"/></div>
      ${kind==='opening' || dir==='in' ? `<div class="field"><label>بهای واحد (تومان)</label><input id="ia-cost" class="num" inputmode="numeric" ${dis} value="${a && a.unitCost ? fmtNum(a.unitCost) : ''}" placeholder="${kind==='opening' ? 'بهای خرید' : 'خالی = میانگین فعلی'}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>` : ''}
    </div>
    <div class="field"><label>شرح</label><input id="ia-note" ${dis} value="${a ? String(a.note).replace(/"/g,'&quot;') : ''}" placeholder="مثلاً شمارش پایان سال"/></div>` });
}
async function saveInvAdjust(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const kind = v('ia-kind'), qty = parseDec(v('ia-qty'));
  if(!v('ia-product')){ alert('کالا را انتخاب کنید.'); return; }
  if(!(qty>0)){ alert('تعداد را وارد کنید.'); return; }
  if(!v('cal-date-day-inva')){ alert('تاریخ را انتخاب کنید.'); return; }
  if(kind==='opening' && !parseFa(v('ia-cost'))){ alert('بهای واحد موجودی اول دوره را وارد کنید.'); return; }
  const out = kind==='adjust' && v('ia-dir')==='out';
  const body = { kind, productId:v('ia-product'), year:v('cal-date-year-inva'), month:v('cal-date-month-inva'), day:v('cal-date-day-inva'), qty: out ? -qty : qty, unitCost: out ? 0 : parseFa(v('ia-cost')), note:v('ia-note') };
  if(state.invAdjForm!=='new') body.id = state.invAdjForm;
  try{ await api('inv_adjust_save', {method:'POST', body}); await loadInvData(); closeInvAdjust(); showToast('ذخیره شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteInvAdjust(id){
  if(!confirm('این سند حذف شود؟')) return;
  try{ await api('inv_adjust_delete', {method:'POST', body:{id}}); await loadInvData(); SF_DIRTY.closeInvAdjust = false; closeInvAdjust(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- سود کالاها: فروش خالص − بهای تمام‌شده (میانگین موزون) ---- */
function invProfitHtml(){
  const P = invPeriod(), { cogs } = invCompute();
  const by = {};
  SALE_ITEMS.forEach(si=>{
    const s = SALES.find(x=>+x.id===+si.saleId); if(!s) return;
    const k = finKey(s.year, s.month, s.day); if(k<P.a || k>P.b) return;
    const c = saleLineCalc(si, saleCfgOf(s));
    const key = si.productId ? 'p'+si.productId : 'n'+si.productName;
    const r = by[key] || (by[key] = { name: (invProduct(si.productId)||{}).name || si.productName || '—', qty:0, rev:0, cost:0, stock: !!(invProduct(si.productId) && invProduct(si.productId).isStock!==false) });
    r.qty += +si.qty||0; r.rev += c.base - c.disc; r.cost += cogs[si.id]||0;
  });
  const list = Object.values(by);
  const gp = r => r.rev - r.cost, mg = r => r.rev ? gp(r)/r.rev : 0;
  const tot = list.reduce((s,r)=>({ rev:s.rev+r.rev, cost:s.cost+r.cost }), { rev:0, cost:0 });
  const tiles = [
    dbKpi('فروش خالص', fmtToman(tot.rev), 'پس از تخفیف، بدون مالیات'),
    dbKpi('بهای تمام‌شده', fmtToman(tot.cost), 'میانگین موزون'),
    dbKpi('سود ناخالص', fmtToman(tot.rev - tot.cost), tot.rev ? `حاشیهٔ سود ${Math.round((tot.rev-tot.cost)/tot.rev*100).toLocaleString('fa-IR')}٪` : ''),
  ];
  const cols = [
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, sort:r=>r.name, filter:true, text:r=>r.name, cell:r=>r.name },
    { id:'qty', label:'تعداد فروش', sort:r=>r.qty, cell:r=>invQtyFmt(r.qty) },
    { id:'rev', label:'فروش خالص', sort:r=>r.rev, cell:r=>fmtNum(r.rev), total:L=>fmtNum(L.reduce((s,r)=>s+r.rev, 0)) },
    { id:'cost', label:'بهای تمام‌شده', sort:r=>r.cost, cell:r=>r.stock ? fmtNum(r.cost) : '<span class="fin-dim">خدمت</span>', total:L=>fmtNum(L.reduce((s,r)=>s+r.cost, 0)) },
    { id:'gp', label:'سود ناخالص', sort:gp, cell:r=>`<b class="num ${gp(r)<0?'fin-a-payment':''}">${gp(r)<0?'−':''}${fmtNum(Math.abs(gp(r)))}</b>`, total:L=>fmtNum(L.reduce((s,r)=>s+gp(r), 0)) },
    { id:'margin', label:'حاشیهٔ سود', sort:mg, cell:r=>r.rev ? `${Math.round(mg(r)*100).toLocaleString('fa-IR')}٪` : '—' },
  ];
  return pageShell({ title:'سود کالاها', tableKey:'invProfit', tools:`${dateFilterDropdownHtml('inv')}${dtToolsHtml('invProfit', cols)}`, body:`${invNotes()}
    <div class="db-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:14px">${tiles.join('')}</div>
    <div class="tf-note" style="margin-bottom:10px">بهای تمام‌شدهٔ هر فروش = میانگین موزون بهای کالا در تاریخ فروش. اگر کالا موجودی اول دوره یا خرید ثبت‌شده نداشته باشد، بهایش صفر حساب می‌شود.</div>
    ${dentikTable('invProfit', { cols, list, totals:true, emptyText:'در این دوره فروشی ثبت نشده' })}` });
}

