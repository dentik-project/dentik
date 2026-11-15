/* ======================= خرید و انبار =======================
   انبارها (WAREHOUSES): خرید، فروش و هر سند انبار یک انبار دارد؛ خالی = انبار اصلی (کوچک‌ترین id).
   موجودی هر کالا = موجودی اول دوره + ورود − خروج ± انتقال ± انبارگردانی (و اصلاحیه‌های قدیمی) + ردیف‌های کالاییِ فاکتور خرید − ردیف‌های فاکتور فروش (فقط کالای انباری).
   بهای میانگین برای کل شرکت است (انتقال آن را تغییر نمی‌دهد)؛ موجودی هر انبار جدا نگه داشته می‌شود.
   بهای تمام‌شده: میانگین موزون؛ رویدادها به ترتیب تاریخ (در یک روز: ورودها قبل از خروج‌ها) پیمایش می‌شوند (invCompute).
   - فاکتور خرید: ردیف «کالا» به انبار می‌رود و بودجهٔ «خرید کالا»ی واحد را مصرف می‌کند؛ ردیف «هزینه» بودجهٔ سرفصل خودش را.
     مالیات خرید اعتبار مالیاتی است (نه بهای کالا و نه هزینه). سند: بدهکار موجودی/هزینه/اعتبار مالیاتی، بستانکار حساب‌های پرداختنی تأمین‌کننده.
   - فروش بیش از موجودی فقط هشدار می‌دهد. */
let INV = { loaded:false, loading:false, ready:true, allUnits:false, myUnit:0, purchases:[], items:[], adjust:[], paid:{} };
let INV_MEMO = null, STOCK_LEVELS = null, STOCK_BY_WH = null;
/* ثبت/ویرایش فاکتور خرید یا برگشت از خرید */
const invCanCreate = (ret) => perm(ret ? 'purchaseReturn.create' : 'purchaseInvoice.create');
/* ---- انبارها ---- */
let WAREHOUSES = [];
const mapWarehouses = rows => (rows||[]).map(w=>({ id:+w.id, name:w.name||'', active:+w.active!==0, sortOrder:+w.sort_order||0 }));
async function loadWarehouses(){ try{ WAREHOUSES = mapWarehouses(await api('warehouses_list')); }catch(e){ WAREHOUSES = []; } }
const whMain = () => WAREHOUSES.length ? Math.min(...WAREHOUSES.map(w=>w.id)) : 0;
const whOf = id => +id || whMain();
const whName = id => (WAREHOUSES.find(w=>w.id===whOf(id))||{}).name || 'انبار اصلی';
const whActive = () => WAREHOUSES.filter(w=>w.active);
const whMany = () => WAREHOUSES.length > 1;
/* آخرین انبار انتخاب‌شده، پیش‌فرض فرم‌های بعدی (فقط در همین مرورگر) */
function whLast(){ let v = 0; try{ v = +localStorage.getItem('dentik.lastWarehouse')||0; }catch(e){} return whActive().some(w=>w.id===v) ? v : ((whActive()[0]||{}).id || whMain()); }
function whRemember(id){ try{ if(+id) localStorage.setItem('dentik.lastWarehouse', String(+id)); }catch(e){} }
function whSelectHtml(id, cur, attrs, excludeId){
  const list = WAREHOUSES.filter(w=>(w.active || w.id===+cur) && w.id!==+excludeId);
  return `<select id="${id}" ${attrs||''}>${list.map(w=>`<option value="${w.id}" ${+cur===w.id?'selected':''}>${w.name}</option>`).join('')}</select>`;
}
const INV_KINDS = { warranty:'خروج گارانتی', opening:'موجودی اول دوره', in:'ورود', out:'خروج', transfer:'انتقال', count:'انبارگردانی', adjust:'اصلاح موجودی' };
const INV_REASONS = { internal:'مصرف داخلی', sample:'نمونه و هدیه', waste:'ضایعات' };
async function loadInvData(){
  try{
    if(!canInv()) throw new Error('no access');
    const d = await api('inv_data');
    INV.ready = d.ready!==false;
    INV.purchases = digitsIn(d.purchases||[]).map(p=>({ _v: p._v===undefined ? 1 : +p._v, approval:p.approval||'approved', id:+p.id, docNo:+p.doc_no||0, supplierId: p.supplier_id? +p.supplier_id : 0, unitId: p.unit_id? +p.unit_id : 0,
      year:p.year, month:p.month, day:p.day, key:+p.date_key||0, whId: p.warehouse_id ? +p.warehouse_id : 0, docType: p.doc_type==='return' ? 'return' : 'invoice', refId: p.ref_id ? +p.ref_id : 0, refNo:p.ref_no||'', note:p.note||'', filePath:p.file_path||'', fileName:p.file_name||'', createdBy: p.created_by? String(p.created_by) : '',
      createdAt: p.created_at||'', ownerId: p.owner_user_id ? String(p.owner_user_id) : '', legacy: +p.legacy===1, lockedAt: p.locked_at||'', acctOk: p.acct_ok_at||'', legacyRef: p.legacy_ref||'', stockMove: +p.stock_move!==0 }));
    INV.items = (d.items||[]).map(i=>({ id:+i.id, purchaseId:+i.purchase_id, kind:i.kind==='expense' ? 'expense' : 'stock', subKind:i.sub_kind==='service' ? 'service' : '', productId: i.product_id? +i.product_id : 0, catId: i.category_id? +i.category_id : 0,
      description:i.description||'', qty:+i.qty||0, unitCost:+i.unit_cost||0, discount:+i.discount||0, tax:+i.tax||0, whId: i.warehouse_id ? +i.warehouse_id : 0 }));
    INV.adjust = digitsIn(d.adjust||[]).map(a=>({ _v: a._v===undefined ? 1 : +a._v, id:+a.id, kind: INV_KINDS[a.kind] ? a.kind : 'adjust', productId:+a.product_id, year:a.year, month:a.month, day:a.day, key:+a.date_key||0,
      qty:+a.qty||0, unitCost:+a.unit_cost||0, note:a.note||'', docNo: a.doc_no ? +a.doc_no : 0, whId: a.warehouse_id ? +a.warehouse_id : 0, toWhId: a.to_warehouse_id ? +a.to_warehouse_id : 0,
      reason:a.reason||'', refDoc:a.ref_doc||'', counted: a.counted===null||a.counted===undefined ? null : +a.counted, systemQty: a.system_qty===null||a.system_qty===undefined ? null : +a.system_qty, createdBy: a.created_by ? String(a.created_by) : '', createdAt: a.created_at||'', ownerId: a.owner_user_id ? String(a.owner_user_id) : '', legacy: +a.legacy===1, lockedAt: a.locked_at||'', acctOk: a.acct_ok_at||'' }));
    if(Array.isArray(d.warehouses) && d.warehouses.length) WAREHOUSES = mapWarehouses(d.warehouses);
    INV.paid = {}; (d.paid||[]).forEach(r=>{ INV.paid[+r.purchase_id] = { paid:+r.paid||0, open:+r.open||0 }; });
    INV.allUnits = !!d.allUnits; INV.myUnit = +d.myUnit||0;
    if(Array.isArray(d.categories) && !FIN.loaded){ FIN.cats = finMapCats(d.categories); }
    if(d.vatRate!==undefined && d.vatRate!==null) FIN_VAT = +d.vatRate||0;
    INV.costMethod = d.costMethod==='avg' ? 'avg' : 'last';
    INV.allowNeg = !!d.allowNegStock;
  }catch(e){ INV.ready = false; }
  INV.loaded = true; INV_MEMO = null;
}
function invEnsure(){ if(!INV.loaded && !INV.loading){ INV.loading = true; loadInvData().then(()=>{ INV.loading = false; render(); }); } }
async function loadStockLevels(){ try{ const r = await api('stock_levels'); STOCK_LEVELS = r && r.levels ? r.levels : null; STOCK_BY_WH = r && r.byWh ? r.byWh : null; }catch(e){ STOCK_LEVELS = null; STOCK_BY_WH = null; } }
let INV_PUR_MAP = null, INV_PUR_SIG = '';
const invPurchase = id => { const sg = objSig(INV.purchases) + '|' + LOADER_EPOCH; if(INV_PUR_SIG!==sg){ INV_PUR_MAP = new Map(); INV.purchases.forEach(p=>{ if(!INV_PUR_MAP.has(p.id)) INV_PUR_MAP.set(p.id, p); }); INV_PUR_SIG = sg; } return INV_PUR_MAP.get(+id); };
/* ردیف‌های هر فاکتور خرید از روی یک ایندکس (به‌جای پیمایش همهٔ ردیف‌ها برای هر فاکتور)؛ با تازه‌شدن آرایهٔ ردیف‌ها دوباره ساخته می‌شود */
let INV_ITEMS_IDX = null, INV_ITEMS_REF = null, INV_ITEMS_LEN = -1;
const invItemsOf = pid => {
  const it = INV.items;
  if(INV_ITEMS_REF!==it || INV_ITEMS_LEN!==it.length){ const m = new Map(); it.forEach(i=>{ let a = m.get(i.purchaseId); if(!a) m.set(i.purchaseId, a = []); a.push(i); }); INV_ITEMS_IDX = m; INV_ITEMS_REF = it; INV_ITEMS_LEN = it.length; }
  const r = INV_ITEMS_IDX.get(+pid); return r ? r.slice() : [];
};
const invLineNet = i => Math.round(i.qty*i.unitCost) - i.discount;
function invTotals(items){ const r = { gross:0, disc:0, tax:0, total:0, stock:0, expense:0 }; items.forEach(i=>{ const g = Math.round(i.qty*i.unitCost); r.gross += g; r.disc += i.discount; r.tax += i.tax; r.total += g - i.discount + i.tax; r[i.kind] += g - i.discount; }); return r; }
function invPurchaseTotal(pid){ return invTotals(invItemsOf(pid)).total; }
function invPaid(pid){ const p = invPurchase(pid); if(p && p.legacy) return { paid: legacyPayMap().pur[+pid]||0, open:0 }; return INV.paid[+pid] || { paid:0, open:0 }; }
function invSupplierName(p){ return p && p.supplierId ? personLabel(custById(p.supplierId)) : ''; }
/* نام نمایشی شخص (استاندارد حساب تفصیلی): «نام شرکت - نام نماینده / مدیرعامل»؛ اگر نام خودش شامل نام شرکت است همان نام، بدون شرکت همان نام */
const personLabel = c => { if(!c) return ''; const n = String(c.name||'').trim(), co = String(c.company||'').trim(); return !co ? n : (!n || n.includes(co)) ? (n || co) : `${co} - ${n}`; };
function invAllUnits(){ return INV.allUnits || FIN.allUnits; }
function invMyUnit(){ return INV.myUnit || finMyUnitId(); }
function invPurchasesInScope(){ if(invAllUnits()) return INV.purchases; const u = invMyUnit(); return INV.purchases.filter(p=>p.unitId===u); }
let INV_PROD_IDX = null;   /* کالا با شناسه: نمایهٔ Map (با تغییر آرایه، طول یا ثبت تازه دوباره ساخته می‌شود) */
const invProduct = id => { const X = INV_PROD_IDX; if(!X || X.a!==PRODUCTS || X.n!==PRODUCTS.length || X.e!==LOADER_EPOCH){ const m = new Map(); PRODUCTS.forEach(p=>{ if(!m.has(+p.id)) m.set(+p.id, p); }); INV_PROD_IDX = { a:PRODUCTS, n:PRODUCTS.length, e:LOADER_EPOCH, m }; } return INV_PROD_IDX.m.get(+id); };
/* ردیف فروشی که کالایش حذف یا ادغام شده: با نام (بدون فاصله و حروف کوچک/بزرگ) به کالای موجود وصل می‌شود */
const invNameKey = n => toLatinDigits(String(n||'')).toLowerCase().replace(/[\s\u200c\-_]+/g, '');
/* کالای یک ردیف فروش بدون شناسهٔ کالا (فاکتورهای قدیمی) با نام؛ نقشهٔ نام‌ها یک بار ساخته می‌شود (قبلاً برای هر ردیف همهٔ کالاها بررسی می‌شد) */
let INV_NAME_MAP = null, INV_NAME_SRC = null, INV_NAME_N = -1, INV_ITEM_KEY = new Map();
function invProductForItem(si){
  const p = invProduct(si.productId); if(p || !si.productName) return p;
  if(INV_NAME_SRC!==PRODUCTS || INV_NAME_N!==PRODUCTS.length){ INV_NAME_MAP = new Map(); PRODUCTS.forEach(x=>{ const k = invNameKey(x.name); if(k && !INV_NAME_MAP.has(k)) INV_NAME_MAP.set(k, x); }); INV_NAME_SRC = PRODUCTS; INV_NAME_N = PRODUCTS.length; }
  let k = INV_ITEM_KEY.get(si.productName); if(k===undefined){ k = invNameKey(si.productName); INV_ITEM_KEY.set(si.productName, k); }
  return k ? INV_NAME_MAP.get(k) || null : null;
}
const invStockProducts = () => PRODUCTS.filter(p=>p.isStock!==false);   /* همهٔ کالاهای انباری (گزارش‌ها و موجودی) */
/* محصولات قابل خرید در فاکتور خرید: کالا و خدمات (خدمتِ محصولی ردیف هزینه می‌شود و موجودی را تکان نمی‌دهد) */
const invPurchaseProducts = () => { const keep = new Set((state.invRows||[]).map(r=>String(r.productId||''))); return PRODUCTS.filter(p=>p.active!==false || keep.has(String(p.id))); };
/* سرفصل هزینهٔ پیش‌فرض یک خدمت: سرفصلی که نامش با دستهٔ محصول بخواند، وگرنه خالی (کاربر انتخاب می‌کند) */
function invServiceDefaultCat(pr){ const cats = finCatTree(['expense'], true).map(x=>x.c), name = String((pr||{}).category||'').trim(); return (name && cats.find(c=>String(c.name).includes(name))) || null; }
const invPickProducts = () => { const keep = new Set([...(state.invRows||[]), ...((state.invMove||{}).rows||[])].map(r=>String(r.productId||''))); return PRODUCTS.filter(p=>p.isStock!==false && (p.active!==false || keep.has(String(p.id)))); };   /* کالای غیرفعالی که همین الان در ردیف‌های فرمِ باز هست می‌ماند تا ویرایش سند قدیمی خالی نشود */   /* فهرست انتخاب در فرم‌ها: فقط کالای فعال */
function invQtyFmt(q){ return (Math.round(q*100)/100).toLocaleString('fa-IR'); }

/* موجودی، میانگین و بهای تمام‌شده — یک بار در هر رندر */
function invCompute(){
  /* فقط وقتی داده‌ها عوض شده باشد دوباره حساب می‌شود (قبلاً هر رندر ~۱ ثانیه) */
  const sig = `${LOADER_EPOCH}|${INV.adjust.length}|${(INV.items||[]).length}|${(INV.purchases||[]).length}|${SALE_ITEMS_ALL.length}|${SALES.length}|${PRODUCTS.length}|${JSON.stringify((typeof FIN!=='undefined' && FIN.settings) ? FIN.settings.costMethod||'' : '')}`;
  if(INV_MEMO && INV_MEMO.sig===sig) return INV_MEMO;
  const ev = [];
  INV.adjust.forEach(a=>{
    if(a.kind==='transfer'){   /* انتقال: ورود به مقصد و خروج از مبدأ در همان لحظه؛ موجودی کل و میانگین تغییر نمی‌کند */
      ev.push({ pid:a.productId, key:a.key, ord:2, qty:-a.qty, wh:whOf(a.whId), type:'transfer', ref:a });
      ev.push({ pid:a.productId, key:a.key, ord:2, qty:a.qty, wh:whOf(a.toWhId), type:'transfer', ref:a, toSide:true });
      return;
    }
    ev.push({ pid:a.productId, key:a.key, ord: a.kind==='count' ? 4 : a.qty>0 ? 0 : 2, qty:a.qty, cost:a.unitCost, wh:whOf(a.whId), type:a.kind, ref:a });
  });
  INV.items.filter(i=>i.kind==='stock').forEach(i=>{ const p = invPurchase(i.purchaseId); if(!p || p.stockMove===false) return; ev.push({ pid:i.productId, key:p.key, ord:1, qty:i.qty, cost: i.qty ? invLineNet(i)/i.qty : 0, wh:whOf(i.whId || p.whId), type:'purchase', ref:p, item:i }); });
  SALE_ITEMS.forEach(si=>{ const pr = invProductForItem(si); if(!pr || pr.isStock===false) return; const s = saleById(si.saleId); if(!s || s.docType==='proforma' || s.stockMove===false) return;   /* فروش بدون حواله موجودی را تکان نمی‌دهد */
    ev.push({ pid:+pr.id, key:finKey(s.year, s.month, s.day), ord:3, qty:-(+si.qty||0), wh:whOf(si.whId || s.warehouseId), type: si.warrantyCover && s.docType==='invoice' ? 'warranty' : 'sale', ref:s, item:si }); });   /* ردیف «هزینه گارانتی»: سند انبار از نوع گارانتی (فروش حساب نمی‌شود) */
  ev.sort((a,b)=>a.key-b.key || a.ord-b.ord || (a.ref.id||0)-(b.ref.id||0) || (a.toSide?1:0)-(b.toSide?1:0));
  /* روش بهای تمام‌شده (حسابداری › تنظیمات): «last» = آخرین قیمت خرید (پیش‌فرض، به خاطر تورم)، «avg» = میانگین موزون.
     s.avg همیشه میانگین موزون است (برای نمایش)؛ s.unit بهایی است که خروج‌ها و ارزش موجودی با آن حساب می‌شوند. */
  const lastMode = (INV.costMethod || 'last')==='last';
  const st = {}, cogs = {};
  ev.forEach(e=>{
    const s = st[e.pid] || (st[e.pid] = { qty:0, avg:0, last:0, unit:0, rows:[], lastIn:null, wh:{} });
    if(e.type==='transfer') e.unitCost = s.unit;
    else if(e.qty>0){
      const cost = (!e.cost && e.type!=='purchase') ? s.unit : e.cost, base = Math.max(s.qty, 0);
      s.avg = (base*s.avg + e.qty*cost) / (base + e.qty);
      if(e.type!=='sale' && e.cost) s.last = e.cost;   /* آخرین قیمت خرید / ورود با بها */
      s.unit = lastMode ? (s.last || s.avg) : s.avg;
      e.unitCost = cost; s.lastIn = e;
      if(e.type==='sale' || e.type==='warranty') cogs[e.item.id] = -Math.round(e.qty*cost);   /* برگشت از فروش: بهای تمام‌شده برمی‌گردد */
    } else {
      e.unitCost = s.unit;
      if(e.type==='sale' || e.type==='warranty') cogs[e.item.id] = Math.round(-e.qty*s.unit);
    }
    s.qty += e.qty; s.wh[e.wh] = (s.wh[e.wh]||0) + e.qty;
    e.balance = s.qty; e.whBalance = s.wh[e.wh]; e.avg = s.avg; e.unit = s.unit; e.last = s.last; s.rows.push(e);
  });
  INV_MEMO = { st, cogs, ev, sig };
  return INV_MEMO;
}
function invStockOf(pid){ return (invCompute().st[+pid] || { qty:0, avg:0, rows:[], wh:{} }); }
const invWhQty = (pid, wh) => wh ? (invStockOf(pid).wh[whOf(wh)] || 0) : invStockOf(pid).qty;
/* موجودی یک کالا در یک انبار تا پایان روز key، بدون ردیف‌های یک سند (برای انبارگردانی) */
function invWhQtyAt(pid, wh, key, skip){
  return invStockOf(pid).rows.filter(e=>e.key<=key && e.wh===whOf(wh) && !(skip && skip(e.ref))).reduce((t,e)=>t+e.qty, 0);
}
/* موجودی برای هشدار فروش: از داده‌های انبار اگر بارگذاری شده، وگرنه از stock_levels */
function invAvailable(pid, wh){
  if(INV.loaded && INV.ready) return invWhQty(pid, wh);
  if(wh && STOCK_BY_WH && STOCK_BY_WH[pid]) return +(STOCK_BY_WH[pid][whOf(wh)]||0);
  if(STOCK_LEVELS && STOCK_LEVELS[pid]!==undefined) return +STOCK_LEVELS[pid];
  return null;
}
/* بهای تمام‌شده و درآمد خالص فروش‌ها در یک بازهٔ date_key */
function invSalesCogs(a, b){
  const { cogs } = invCompute(); let total = 0;
  SALE_ITEMS.forEach(si=>{ if(cogs[si.id]===undefined) return; const s = saleById(si.saleId); if(!s) return; const k = finKey(s.year, s.month, s.day); if(k>=a && k<=b) total += cogs[si.id]; });
  return total;
}
/* کسری و ضایعات انبار = اصلاح کاهشی، اختلاف انبارگردانی و خروج «ضایعات» منهای اضافهٔ شمارش، به بهای میانگین */
const invIsShrink = e => e.type==='adjust' || e.type==='count' || (e.type==='out' && e.ref.reason!=='internal' && e.ref.reason!=='sample');
function invShrink(a, b){ return invCompute().ev.filter(e=>invIsShrink(e) && e.key>=a && e.key<=b).reduce((s,e)=>s - Math.round(e.qty*e.unitCost), 0); }
/* خروج‌های مصرف داخلی / نمونه و هدیه، و ورود بدون خرید (به بهای واحد خودش یا میانگین) */
function invOutCost(reason, a, b){ return invCompute().ev.filter(e=>e.type==='out' && e.ref.reason===reason && e.key>=a && e.key<=b).reduce((s,e)=>s - Math.round(e.qty*e.unitCost), 0); }
function invInValue(a, b){ return invCompute().ev.filter(e=>e.type==='in' && e.key>=a && e.key<=b).reduce((s,e)=>s + Math.round(e.qty*e.unitCost), 0); }
/* سند حسابداری فاکتور خرید */
function invJournal(p){
  const items = invItemsOf(p.id), t = invTotals(items), L = [];
  if(t.stock) L.push({ code:'1150', name:'موجودی کالا', debit:t.stock, credit:0 });
  const byCat = {}; items.filter(i=>i.kind==='expense').forEach(i=>{ byCat[i.catId] = (byCat[i.catId]||0) + invLineNet(i); });
  Object.entries(byCat).forEach(([cid, v])=>{ const c = finCat(cid); L.push({ code:finCatCode(c), name:c ? c.name : 'هزینه', debit:v, credit:0 }); });
  if(t.tax) L.push({ code:'1160', name:'اعتبار مالیات بر ارزش افزودهٔ خرید', debit:t.tax, credit:0 });
  L.push({ code:'2110', name:`حساب‌های پرداختنی — ${invSupplierName(p)}`, debit:0, credit:t.total });
  return L.map(jrNorm);
}
/* ردیف سند با مبلغ منفی (برگشت‌ها) به طرف مقابل می‌رود: بدهکار منفی = بستانکار */
function jrNorm(l){ const n = (l.debit||0) - (l.credit||0); return Object.assign(l, { debit:Math.max(n, 0), credit:Math.max(-n, 0) }); }

/* ======================= صفحه ======================= */
function setInvTab(t){ state.invTab = t; render(); }
function setGoodsTab(t){ state.goodsTab = t; render(); }
function invNotes(){ return INV.ready ? '' : `<div class="tf-note tf-keep" style="margin-bottom:14px">جدول‌های خرید و انبار هنوز ساخته نشده‌اند — فایل‌های <b>add_finance.sql</b> و <b>add_purchases_inventory.sql</b> را اجرا کنید.</div>`; }
function invPeriod(){
  if(!state.invRangeMode){ const t = getCurrentPersianYMD(); state.invRangeMode = 'year'; state.invDateFrom = {year:t.year, month:MONTHS[0], day:'۱'}; state.invDateTo = {year:t.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))}; }
  const f = state.invDateFrom, t = state.invDateTo;
  return { a: f ? finKey(f.year, f.month, f.day) : 0, b: t ? finKey(t.year, t.month, t.day) : 1e9 };
}

/* ---- خریدها ---- */
function invPurchasesHtml(){
  const P = invPeriod();
  /* خریدها و برگشت‌های از خرید (مبلغ برگشت منفی است و از جمع کم می‌شود) */
  const list = invPurchasesInScope().filter(p=>p.key>=P.a && p.key<=P.b && inScope(p) && seeAny(purchaseEntity(p)));
  const sup = p => invSupplierName(p);
  const itemsTxt = p => invItemsOf(p.id).map(i=> i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : ((finCat(i.catId)||{}).name||'هزینه')).join('، ');
  const left = p => invPurchaseTotal(p.id) - invPaid(p.id).paid;
  const cols = [
    { id:'no', label:'شماره', width:64, sort:p=>p.docNo, cell:p=>`${faDigits(p.docNo)}${p.lockedAt ? `<span class="dt-lock" title="تأیید و قفل‌شده">${DOC_ICO.lock}</span>` : ''}` },
    { id:'date', label:'تاریخ', width:96, range:'date', sort:p=>p.key, cell:p=>fmtDateShort(p.day, p.month, p.year) },
    { id:'supplier', label:'تأمین‌کننده', align:'right', keepDigits:true, sort:sup, filter:true, text:sup, cell:p=>p.supplierId ? customerLinkHtml(p.supplierId) : '—' },
    { id:'wh', label:'انبار', width:150, filter:true, text:p=>invItemsOf(p.id).some(i=>i.kind==='stock') ? whName(p.whId) : '', cell:p=>invItemsOf(p.id).some(i=>i.kind==='stock') ? whName(p.whId) : '—' },
    { id:'items', label:'اقلام', sort:p=>invItemsOf(p.id).length, text:p=>invItemsOf(p.id).length, cell:p=>`<span class="num">${fmtNum(invItemsOf(p.id).length)}</span>` },
    { id:'names', label:'کالا / هزینه', align:'right', keepDigits:true, filter:true, text:itemsTxt, cell:itemsTxt },
    { id:'type', label:'نوع', filter:'select', options:[['all','همه'],['invoice','خرید'],['return','برگشت از خرید']], match:(p,v)=>p.docType===v, sort:p=>p.docType, text:p=>p.docType==='return' ? 'برگشت از خرید' : 'خرید', cell:p=>p.docType==='return' ? stPill('برگشت از خرید','r') : stPill('خرید','n') },
    ...(invAllUnits() ? [{ id:'unit', label:'واحد', filter:true, text:p=>finUnitName(p.unitId), cell:p=>finUnitName(p.unitId)||'—' }] : []),
    ...(()=>{ const sg = p => (p.docType==='return' ? -1 : 1), sum = (p, f) => sg(p) * invItemsOf(p.id).reduce((t, i)=>t + f(i), 0);
      const m = (id, label, f, hid) => ({ id, label, range:'num', defaultHidden:!!hid, sort:p=>sum(p, f), text:p=>String(sum(p, f)), cell:p=>{ const v = sum(p, f); return v ? `<span class="num">${fmtMoney(v)}</span>` : '<span class="fin-dim">—</span>'; }, total:L=>fmtMoney(L.reduce((t, p)=>t + sum(p, f), 0)) });
      return [ m('gross', 'مبلغ قبل از تخفیف', i=>invGross(i)), m('disc', 'تخفیف', i=>+i.discount||0), m('tax', 'مالیات', i=>+i.tax||0), m('net', 'خالص (پس از تخفیف)', i=>invGross(i) - (+i.discount||0), true) ]; })(),
    { id:'total', label:'مبلغ کل (تومان)', range:'num', sort:p=>invPurchaseTotal(p.id), cell:p=>`<b class="num">${fmtMoney(invPurchaseTotal(p.id))}</b>`, total:L=>fmtMoney(L.reduce((s,p)=>s+invPurchaseTotal(p.id), 0)) },
    { id:'left', label:'مانده پرداخت', sort:left, filter:'select', options:[['all','همه'],['due','بستانکار'],['over','بدهکار'],['paid','تسویه']], match:(p,v)=> v==='due' ? left(p)>0 : v==='over' ? left(p)<0 : left(p)===0,
      cell:p=>{ if(p.docType==='return') return '<span class="fin-dim">—</span>'; const l = left(p); return l>0 ? `<span class="num fin-a-payment" title="بستانکار: باید به تأمین‌کننده بپردازیم">${fmtMoney(l)} <small>بستانکار</small></span>` : l<0 ? `<span class="num fin-a-receipt" title="بدهکار: بیش‌پرداخت">${fmtMoney(-l)} <small>بدهکار</small></span>` : '<span class="fin-a-receipt">تسویه</span>'; }, total:L=>fmtMoney(L.reduce((s,p)=>s+Math.max(0, left(p)), 0)) },
    docApprovalCol('purchase'),
    { id:'note', label:'شرح', align:'right', defaultHidden:true, ellipsis:true, text:p=>p.note||'', cell:p=>p.note||'—' },
    { id:'createdBy', label:'ثبت‌کننده', defaultHidden:true, filter:true, text:p=>docUserName(p.createdBy), cell:p=>docUserName(p.createdBy)||'—' },
  ];
  return pageShell({ title:'خرید', tableKey:'invPurchases', tools:`${dateFilterDropdownHtml('inv')}${dtToolsHtml('invPurchases', cols)}${invCanCreate()? `<button class="btn" onclick="openInvPurchase('new')">+ فاکتور خرید</button>` : ''}`,
    body:`${invNotes()}${dentikTable('invPurchases', { bulkDelete:{ action:'inv_purchase_delete', body:p=>({id:p.id}), can:()=>perm('purchaseInvoice.delete'), after:()=>Promise.all([loadInvData(), FIN.loaded ? loadFinData() : null]) }, cols, list, totals:true, lockType:'purchase', emptyText:'در این دوره خریدی ثبت نشده', rowClick:p=>`openInvPurchase(${p.id})` })}` });
}

/* ---- فرم خرید ----
   ردیف‌ها فقط تعداد و مبلغ واحد دارند؛ تخفیف (مبلغ) و مالیات (درصد، پیش‌فرض از تنظیمات مالی) کلی‌اند و با دکمهٔ رادیویی
   کنار برچسبشان روشن می‌شوند. هنگام ذخیره به نسبت مبلغ ردیف‌ها روی ردیف‌ها پخش می‌شوند (سند حسابداری و گزارش‌ها همان ردیف‌ها را می‌خوانند). */
const invEmptyRow = () => ({ kind:'stock', productId:'', catId:'', description:'', qty:1, unitCost:0, discount:0, tax:0 });
const invGross = r => Math.round((+r.qty||0)*(+r.unitCost||0));
/* برگشت از خرید (docType = 'return'): همان فرم با ردیف‌های فاکتور اصلی؛ در دیتابیس تعداد، تخفیف و مالیات منفی‌اند و فرم مقدار مثبت نشان می‌دهد */
const invRowsOf = (p, asReturn) => { const ref = (p.docType==='return' ? 'pr:' : 'p:') + p.id, used = {};
  return invItemsOf(p.id).map(i=>{ const pid = i.productId||'', all = !asReturn && pid ? serialsOfRef(ref, pid) : [], q = Math.round(Math.abs(i.qty)), from = used[pid]||0; used[pid] = from + q;
    return { kind:i.kind==='expense' && i.subKind==='service' ? 'service' : i.kind, productId:pid, catId:i.catId||'', description:i.description, qty:Math.abs(i.qty), unitCost:i.unitCost, discount:Math.abs(i.discount), tax:Math.abs(i.tax), whId:i.whId||0, serials: all.slice(from, from+q) }; }); };
function startPurchaseReturn(id){
  const p = invPurchase(id); if(!p) return;
  closeInvPurchase();
  openInvPurchase('new', { docType:'return', refId:p.id, src:p });
}
function openInvPurchase(id, opts){
  const p = id==='new' ? null : invPurchase(id), src = opts && opts.src;
  if(id!=='new' && !p) return;
  sfForgetInputs('closeInvPurchase');
  state.invPurForm = p ? p.id : 'new';
  state.invDocType = p ? p.docType : (opts && opts.docType) || 'invoice';
  state.invRefId = p ? p.refId : (opts && opts.refId) || 0;
  state.invPrefill = src ? { unitId:src.unitId, whId:src.whId } : null;
  state.invSupplier = p ? p.supplierId : src ? src.supplierId : 0;
  serialsEnsure();
  state.invKindDef = 'stock'; state.invStockMove = p ? p.stockMove!==false : false;   /* ثبت خرید جدید: سند انبار پیش‌فرض خاموش */
  state.invRows = p ? invRowsOf(p) : src ? invRowsOf(src, true) : [invEmptyRow()];
  state.invFile = p && p.filePath ? { path:p.filePath, name:p.fileName } : null;
  /* تخفیف و مالیات کلی از ردیف‌های ذخیره‌شده */
  const disc = state.invRows.reduce((s,r)=>s+(+r.discount||0), 0), tax = state.invRows.reduce((s,r)=>s+(+r.tax||0), 0);
  const net = state.invRows.reduce((s,r)=>s+invGross(r)-(+r.discount||0), 0);
  state.invAdj = { disc: disc>0, tax: tax>0, taxPct: tax>0 && net>0 ? Math.round(tax/net*10000)/100 : null };
  if(!FIN_VAT && FIN_VAT!==0) loadFinVat();
  render();
}
function closeInvPurchase(){ state.purPayRows = null; state.purPayFor = null; state.invPurForm = null; state.invRows = null; state.invFile = null; state.invDocType = 'invoice'; state.invRefId = 0; state.invPrefill = null; render(); }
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
    return { ...r, kind: g('kind') ? g('kind').value : r.kind, productId: g('product') ? g('product').value : r.productId, catId: g('cat') ? g('cat').value : r.catId,
      description: g('desc') ? g('desc').value : r.description, qty: parseDec(g('qty').value)||0, unitCost: moneyOut(g('cost').value), discount: g('disc') ? moneyOut(g('disc').value) : r.discount, serials: g('serials') ? serialSplit(g('serials').value) : r.serials, whId: g('wh') ? +g('wh').value||0 : (r.whId||0) };
  });
  const adj = state.invAdj || (state.invAdj = {});
  const t = document.getElementById('ip-all-tax'); if(t) adj.taxPct = t.value.trim()==='' ? null : parseDec(t.value);
}
/* ردیف‌ها با تخفیف (مبلغ هر ردیف، دستی یا پخش‌شده از تخفیف کل) و مالیات کلی (درصد × مبلغ پس از تخفیف) */
function invSpread(rows){
  const a = state.invAdj || {}, pct = a.tax ? invTaxPct() : 0;
  return rows.map(r=>{ const g = invGross(r), disc = a.disc && g>0 ? Math.min(g, Math.max(0, +r.discount||0)) : 0;
    return { ...r, discount:disc, tax: pct ? Math.round((g - disc)*pct/100) : 0 }; });
}
/* تخفیف کل: درصد یا مبلغ روی ردیف‌ها پخش می‌شود (ردیف‌ها بعد از آن هم دستی قابل تغییرند) */
function invDiscAll(mode, el){
  invReadDom();
  const gross = state.invRows.map(invGross);
  if(mode==='amt'){ const v = parseFa(el.value); el.value = v ? fmtNum(v) : ''; } else faDigitsInput(el);
  const amounts = mode==='pct' ? docSpreadPct(gross, parseDec(el.value)) : docSpreadAmount(gross, moneyOut(el.value));
  state.invRows.forEach((r, i)=>{ r.discount = amounts[i]; const inp = document.getElementById(`ip-${i}-disc`); if(inp) inp.value = amounts[i] ? moneyIn(amounts[i]) : ''; });
  invRecalc();
}
const invTaxPct = () => { const a = state.invAdj || {}; return a.taxPct===null || a.taxPct===undefined ? (FIN_VAT||0) : +a.taxPct; };
function invToggleStock(){ invHarvest(); state.invStockMove = state.invStockMove===false; SF_DIRTY.closeInvPurchase = true; render(); }
function setPurKind(k){ invHarvest(); state.invKindDef = k; (state.invRows||[]).forEach(r=>{ if(!r.productId && !r.catId && !r.description) r.kind = k; }); SF_DIRTY.closeInvPurchase = true; render(); }
function invRowAdd(){ invHarvest(); state.invRows.push(invEmptyRow()); SF_DIRTY.closeInvPurchase = true; render(); }
function invRowDel(i){ invHarvest(); state.invRows.splice(i, 1); if(!state.invRows.length) state.invRows.push(invEmptyRow()); SF_DIRTY.closeInvPurchase = true; render(); }
function invRowRefresh(){ invHarvest(); render(); }
function invPickProduct(i, el){ invHarvest(); const r = state.invRows[i];
  if(r && el.value){ const pr = PRODUCTS.find(x=>String(x.id)===String(el.value));
    if(pr && pr.isStock===false){ r.kind = 'service'; if(!r.catId){ const c = invServiceDefaultCat(pr); if(c) r.catId = String(c.id); } if(!r.unitCost && pr.buyPrice) r.unitCost = pr.buyPrice; }   /* خدمت: ردیف هزینه (موجودی تغییر نمی‌کند) */
    else { r.kind = 'stock'; r.catId = ''; if(!r.unitCost){ const st = invStockOf(el.value); if(st.avg) r.unitCost = Math.round(st.avg); } } }
  render(); }
function invMoneyInput(el){ const v = parseFa(el.value); el.value = v ? fmtNum(v) : ''; invRecalc(); }
function invRecalc(){
  invReadDom();
  const sp = invSpread(state.invRows), t = invTotals(sp);
  sp.forEach((r,i)=>{ const el = document.getElementById(`ip-${i}-total`); if(el){ const n = invGross(r) - r.discount; el.textContent = n ? fmtMoney(n) : ''; } });
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = fmtMoney(v); };
  set('ip-sum-gross', t.gross); set('ip-sum-tax', t.tax); set('ip-sum-total', t.total);
  docDiscShow('ip-all-disc', t.disc, t.gross);
}
/* دکمهٔ رادیویی تخفیف / مالیات؛ مالیات با نرخ تنظیمات مالی روشن می‌شود */
/* نوع فاکتور: حقیقی = بدون ارزش افزوده؛ حقوقی = مالیات خودکار روشن و ۱۰٪ */
function invSetLegal(on){ invHarvest(); const a = state.invAdj || (state.invAdj = {}); a.tax = !!on; if(on) a.taxPct = 10; SF_DIRTY.closeInvPurchase = true; render(); }
function invAdjToggle(kind){
  invHarvest();
  const a = state.invAdj || (state.invAdj = {});
  a[kind] = !a[kind];
  if(kind==='tax' && a.tax && (a.taxPct===null || a.taxPct===undefined)) a.taxPct = FIN_VAT||0;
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
  if(p ? !permRow(purchaseEntity(p), 'edit', p) : !invCanCreate()) return false;
  if(p && p.lockedAt) return false;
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
  const pre = state.invPrefill, isRet = state.invDocType==='return', ref = state.invRefId ? invPurchase(state.invRefId) : null;
  const curUnit = invAllUnits() ? (v('ip-unit')!==undefined ? +v('ip-unit') : (p ? p.unitId : pre ? pre.unitId : (invMyUnit() || +state.finUnit))) : invMyUnit();
  const curYear = v('cal-date-year-invp') || d.year, curMonth = v('cal-date-month-invp') || d.month;
  const products = invPurchaseProducts();
  const expCats = finCatTree(['expense'], true);
  const t = invTotals(invSpread(rows)), adj = state.invAdj || {};
  /* انبار هر ردیف (چند انبار): پیش‌فرض همان انبار فاکتور */
  const stockOn = state.invStockMove!==false, rowWh = whMany() && stockOn, hdrWh = v('ip-wh') || (p ? whOf(p.whId) : pre ? whOf(pre.whId) : whLast());
  const money = (i, f, val) => `<input id="ip-${i}-${f}" class="inv-in num" data-no-value-restore inputmode="numeric" ${dis} value="${val? moneyIn(val) : ''}" placeholder="—" oninput="invMoneyInput(this)"/>`;
  const showKind = rows.some(r=>r.kind==='expense' || (r.kind==='service' && !r.productId)), kd = showKind ? '' : ' style="display:none"';   /* «نوع» ردیف فقط برای فاکتورهای قدیمیِ هزینه/خدمات دیده می‌شود */
  const rowHtml = (r, i) => `<tr>
    <td class="num ip-n">${faDigits(i+1)}</td>
    <td${kd}><select id="ip-${i}-kind" class="inv-in" data-no-value-restore ${dis} onchange="invRowRefresh()"><option value="stock" ${r.kind==='stock'?'selected':''}>کالا</option><option value="service" ${r.kind==='service'?'selected':''}>خدمات</option><option value="expense" ${r.kind==='expense'?'selected':''}>هزینه</option></select></td>
    <td>${r.kind==='stock' || (r.kind==='service' && r.productId)
      ? `<select id="ip-${i}-product" class="inv-in" data-no-value-restore ${dis} onchange="invPickProduct(${i}, this)"><option value="">انتخاب محصول</option>${(()=>{ const opt = x=>`<option value="${x.id}" ${String(r.productId)===String(x.id)?'selected':''}>${x.name}</option>`, g = products.filter(x=>x.isStock!==false), sv = products.filter(x=>x.isStock===false); return sv.length ? `<optgroup label="کالا">${g.map(opt).join('')}</optgroup><optgroup label="خدمات">${sv.map(opt).join('')}</optgroup>` : g.map(opt).join(''); })()}</select>`
      : `<select id="ip-${i}-cat" class="inv-in" data-no-value-restore ${dis} onchange="invRowRefresh()"><option value="">انتخاب سرفصل</option>${expCats.map(x=>`<option value="${x.c.id}" ${String(r.catId)===String(x.c.id)?'selected':''}>${x.depth?'— ':''}${x.c.name}</option>`).join('')}</select>`}</td>
    <td ${r.kind==='service' && r.productId ? 'data-stack="1"' : ''}>${r.kind==='service' && r.productId ? `<select id="ip-${i}-cat" class="inv-in" data-no-value-restore ${dis} onchange="invRowRefresh()" title="سرفصل هزینهٔ این خدمت"><option value="">سرفصل هزینه…</option>${expCats.map(x=>`<option value="${x.c.id}" ${String(r.catId)===String(x.c.id)?'selected':''}>${x.depth?'— ':''}${x.c.name}</option>`).join('')}</select>` : ''}${r.kind==='stock' && r.productId && isSerialProduct(r.productId) ? serialCellHtml('ip', i, r, isRet ? 'out' : 'in', ro, p ? 'pr:'+p.id : '')
      : `<input id="ip-${i}-desc" class="inv-in" data-no-value-restore ${dis} value="${String(r.description||'').replace(/"/g,'&quot;')}" placeholder="—"/>`}</td>
    ${rowWh ? `<td>${r.kind==='stock' ? whSelectHtml(`ip-${i}-wh`, r.whId || hdrWh, `class="inv-in" data-no-value-restore ${dis}`) : ''}</td>` : ''}
    <td>${money(i, 'cost', r.unitCost)}</td>
    <td><input id="ip-${i}-qty" class="inv-in num ip-qty" data-no-value-restore inputmode="decimal" ${dis} value="${r.qty? faDigits(r.qty) : ''}" oninput="faDigitsInput(this);invRecalc()"/></td>
    ${adj.disc ? `<td>${money(i, 'disc', r.discount)}</td>` : ''}
    <td class="num ip-total" id="ip-${i}-total">${fmtMoney(invGross(r) - (adj.disc ? Math.min(invGross(r), +r.discount||0) : 0)) || ''}</td>
    <td>${ro ? '' : `<button type="button" class="ip-del" title="حذف ردیف" onclick="invRowDel(${i})">×</button>`}</td>
  </tr>`;
  /* نوار بودجه: «خرید کالا» و هر سرفصل هزینه (فقط برای کسی که دسترسی مالی دارد) */
  let bars = '';
  if(FIN.loaded && curUnit && !isRet){
    const m = MONTHS.indexOf(curMonth)+1, stockCat = FIN.cats.find(c=>c.sys==='stock');
    const parts = [];
    if(stockCat && t.stock) parts.push([stockCat.id, t.stock]);
    const byCat = {}; invSpread(rows).filter(r=>r.kind!=='stock' && r.catId).forEach(r=>{ byCat[r.catId] = (byCat[r.catId]||0) + invGross(r) - r.discount; });
    Object.entries(byCat).forEach(([c, a])=>parts.push([+c, a]));
    bars = parts.map(([c, a])=>finBudgetBarHtml(finBudgetStatus(c, curUnit, curYear, m, 0, p ? p.id : 0), a)).join('');
  }
  const pay = p && !isRet ? (()=>{ const total = invPurchaseTotal(p.id), pd = invPaid(p.id), left = total - pd.paid - pd.open;
    const txns = FIN.loaded ? FIN.txns.filter(x=>x.purchaseId===p.id) : [];
    return `<div class="fin-salepay" data-print="پرداخت‌ها"><span>پرداخت‌شده: <b class="num">${fmtMoney(pd.paid)}</b></span>${pd.open? `<span>در جریان: <b class="num">${fmtMoney(pd.open)}</b></span>` : ''}
      <span class="${left>0?'fin-a-payment':'fin-a-receipt'}">${left>0 ? `مانده: <b class="num">${fmtMoney(left)}</b>` : 'تسویه شده'}</span>
      ${txns.map(x=>`<a class="cust-link" onclick="openFinTxn(${x.id})">پرداخت ${faDigits(x.docNo)}</a>`).join('')}
      ${left>0 && perm('payment.create') ? `<button type="button" class="btn secondary small" onclick="openFinTxn('new','payment',{personId:${p.supplierId}, purchaseId:${p.id}, amount:${left}, unitId:${p.unitId||0}})">ثبت پرداخت</button>` : ''}</div>`; })() : '';
  const label = isRet ? 'برگشت از خرید' : 'خرید';
  return stdFormHtml({ entity: p ? `${label} ${faDigits(p.docNo)}` : label, isEdit, name: p ? invSupplierName(p) : '', width:1000, readOnly:ro, stayOpen:true, formKey:'invPurchase', recordId: p ? p.id : null, saveLabel: isRet && !isEdit ? 'ثبت برگشت' : null,
    links: p ? docLinksHtml('purchase', p) : '', tools: (p ? docToolsHtml('purchase', p) : '') + (p && !isRet && !ro ? `<button type="button" class="sf-ico" title="برگشت از خرید" onclick="startPurchaseReturn(${p.id})">${ICO.refresh||'↺'}</button>` : ''),
    onSave: ro ? null : 'saveInvPurchase()', onClose:'closeInvPurchase', onDelete: isEdit && !ro ? `deleteInvPurchase(${p.id})` : null, body:`
    ${ref ? `<div class="tf-note tf-keep" style="margin-bottom:10px">برگشت از <a class="cust-link" onclick="openInvPurchase(${ref.id})">خرید ${faDigits(ref.docNo)}</a> — تعداد کالاهای برگشتی را وارد کنید؛ کالاها از انبار خارج می‌شوند و مبلغ از بدهی به تأمین‌کننده کم می‌شود.</div>` : ''}
    <div class="ipx-head ip-inl">
      <div class="ipx-r ipx-r1">
      <div class="field"><label>شمارهٔ فاکتور</label>${!ro && perm('purchaseInvoice.number') ? latinNumInputHtml('ip-no', p ? p.docNo : '', 'text', faDigits(nextPurchaseNo())) : `<div class="tf-static num">${p ? faDigits(p.docNo) : faDigits(nextPurchaseNo())}</div>`}</div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('invp', d.year, d.month, d.day)}</div>
      ${!ro ? `<div class="field"><label>نوع فاکتور</label><div class="seg2 seg-min doc-kind"><button type="button" class="${!(state.invAdj||{}).tax?'on':''}" title="بدون ارزش افزوده" onclick="invSetLegal(false)">حقیقی</button><button type="button" class="${(state.invAdj||{}).tax?'on':''}" title="مالیات ۱۰٪ خودکار روشن می‌شود" onclick="invSetLegal(true)">حقوقی</button></div></div>` : ''}
      </div>
      <div class="ipx-r ipx-r2">
      <div class="field"><label>تأمین‌کننده</label>${ro ? `<div class="tf-static">${p && p.supplierId ? customerLinkHtml(p.supplierId) : '—'}</div>` : customerComboHtml('inv', state.invSupplier||'')}</div>
      <div class="field"><label>کارشناس</label><select id="ip-owner" ${dis}><option value="">—</option>${APP_USERS.map(u=>`<option value="${u.id}" ${String(p ? (p.ownerId||'') : (state.authUser ? state.authUser.id : ''))===String(u.id)?'selected':''}>${u.fullName}</option>`).join('')}</select></div>
      <div class="field ipx-vch"><label>سند انبار</label><div class="sale-vch">${ro ? `<span class="fin-dim">${stockOn ? 'فعال' : 'غیرفعال'}</span>` : invTogHtml(stockOn, 'invToggleStock()', 'فعال/غیرفعال کردن صدور سند انبار خودکار')}</div></div>
      </div>
      <input type="hidden" id="ip-wh" value="${hdrWh}"/><input type="hidden" id="ip-unit" value="${curUnit||''}"/>
    </div>
    <div class="field" data-print="اقلام"><div class="ip-wrap"><table class="ip-table ip-t2 ${adj.disc ? 'ip-hasdisc' : ''}">
      <thead><tr><th>#</th><th${kd}>نوع</th><th>${showKind ? 'محصول / سرفصل' : 'محصول'}</th><th>شرح / سریال</th>${rowWh ? '<th>انبار</th>' : ''}<th>مبلغ واحد</th><th>تعداد</th>${adj.disc ? '<th>تخفیف</th>' : ''}<th>جمع</th><th></th></tr></thead>
      <tbody>${rows.map(rowHtml).join('')}</tbody></table></div>
      <div class="ip-foot">
        ${ro ? '<span></span>' : `<button type="button" class="inv-add" onclick="invRowAdd()">+ افزودن ردیف</button>`}
        <table class="ip-sums"><tr><td>مجموع</td><td class="num" id="ip-sum-gross">${fmtMoney(t.gross)}</td></tr>
          <tr class="${adj.disc?'':'off'}"><td><span class="ip-adj"><span class="ip-adj-l">تخفیف</span>${ro ? '' : invTogHtml(adj.disc, `invAdjToggle('disc')`)}${adj.disc ? docDiscPctHtml('ip-all-disc', t.disc, t.gross, dis, 'invDiscAll') : ''}</span></td><td class="num">${adj.disc
            ? docDiscAmtHtml('ip-all-disc', t.disc, dis, 'invDiscAll') : '۰'}</td></tr>
          <tr class="${adj.tax?'':'off'}"><td><span class="ip-adj"><span class="ip-adj-l">مالیات</span>${ro ? '' : invTogHtml(adj.tax, `invAdjToggle('tax')`)}${adj.tax
            ? `<input id="ip-all-tax" class="ip-adj-in ip-adj-pct num" data-no-value-restore inputmode="decimal" ${dis} value="${faDigits(invTaxPct())}" oninput="faDigitsInput(this);invRecalc()"/>٪` : ''}</span></td><td class="num" id="ip-sum-tax">${fmtMoney(t.tax)}</td></tr>
          <tr class="ip-grand"><td>مبلغ کل (تومان)</td><td class="num" id="ip-sum-total">${fmtMoney(t.total)}</td></tr></table>
      </div></div>
    ${bars}
    <div class="sf-row">
      <div class="field"><label>توضیحات</label><textarea id="ip-note" ${dis} rows="2">${p ? String(p.note).replace(/</g,'&lt;') : ''}</textarea></div>
      <div class="field"><label>پیوست</label>${state.invFile ? `<div class="tf-static fin-file"><a href="${state.invFile.path}" target="_blank" rel="noopener">${state.invFile.name||'فایل'}</a>${ro? '' : `<button type="button" title="حذف پیوست" onclick="invHarvest();state.invFile=null;SF_DIRTY.closeInvPurchase=true;render()">×</button>`}</div>` : (ro ? '<div class="tf-static">—</div>' : `<input type="file" onchange="invUpload(this)"/>`)}</div>
    </div>
    ${p && !isRet ? purPayTabsHtml(p) : ''}
` });
}
/* ===== تب «پرداخت» فاکتور خرید: دقیقاً مثل تب «دریافت» فرم فروش — هر ردیف یک پرداخت (تاریخ / مبلغ / حساب / شیوه / پیگیری / پیوست) ===== */
const purPayLeft = (p, used) => Math.max(0, invPurchaseTotal(p.id) - invPaid(p.id).paid - invPaid(p.id).open - (used||0));
function purPayNewRow(amount){
  const t = getCurrentPersianYMD();
  return { date:`${toLatinDigits(t.year)}/${String(MONTHS.indexOf(t.month) + 1).padStart(2, '0')}/${String(toLatinDigits(t.day)).padStart(2, '0')}`, method:'', accountId:'', amount:amount ? String(Math.round(amount)) : '', ref:'', cheque:'', due:'', file:null };
}
function purPayHarvest(){
  (state.purPayRows||[]).forEach((r, i)=>{ const g = k => document.getElementById(`spay-${i}-${k}`); if(!g('amount')) return;
    r.date = toLatinDigits(g('date').value).trim(); r.method = g('method').value; r.accountId = g('acc').value; r.amount = String(moneyOut(g('amount').value) || '');
    r.ref = g('ref') ? g('ref').value : ''; r.due = g('due') ? g('due').value : ''; r.cheque = r.method==='cheque' ? r.ref : ''; });
}
function purPayAdd(){
  const p = invPurchase(state.purPayFor); if(!p) return;
  purPayHarvest();
  const used = (state.purPayRows||[]).reduce((t, x)=>t + (+x.amount||0), 0);
  (state.purPayRows = state.purPayRows || []).push(purPayNewRow(purPayLeft(p, used)));
  render();
}
function purPayMethod(i){ purPayHarvest(); render(); }
function purPayLeftUpd(i, left0){ const el = document.getElementById(`spay-${i}-left`), a = document.getElementById(`spay-${i}-amount`); if(el && a) el.textContent = 'مانده ' + fmtMoney(Math.max(0, left0 - (moneyOut(a.value) || 0))); }
async function purPayFile(i, el){
  const file = el.files[0]; if(!file) return; purPayHarvest();
  const fd = new FormData(); fd.append('file', file);
  try{ const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd }), data = await res.json();
    if(!res.ok) throw new Error(data.error || 'خطا در آپلود'); state.purPayRows[i].file = { path:data.path, name:data.name }; render();
  }catch(e){ showToast(e.message || 'خطا در آپلود فایل'); }
}
function purPayTabsHtml(p){
  if(!FIN.loaded){ finEnsure(); return '<div class="fin-dim" style="padding:8px">در حال دریافت…</div>'; }
  if(!state.purPayRows || state.purPayFor!==p.id){ state.purPayFor = p.id; state.purPayRows = []; }
  const rows = state.purPayRows, accs = finAccountsInScope().filter(a=>a.active), left0 = purPayLeft(p);
  const prev = FIN.txns.filter(t=>t.kind==='payment' && t.purchaseId===p.id).sort((a, b)=>a.key - b.key), can = perm('payment.create');
  const ATT = ICO.attach || ICO.doc || '';
  const ro = v => `<input class="inv-in" readonly tabindex="-1" value="${mkEsc(v)}"/>`;
  const old = t => `<div class="srec-row srec-old">
      <input class="inv-in num" readonly tabindex="-1" value="${faDigits(fmtDateShort(t.day, t.month, t.year))}"/><input class="inv-in num" readonly tabindex="-1" value="${moneyIn(t.amount)}"/>${ro((finAcc(t.accountId)||{}).name || '')}${ro(mkLabel(FIN_METHODS, t.method))}
      <span class="srec-ref">${ro(t.chequeNo || t.refNo || '')}</span>
      ${t.filePath ? `<a class="srec-file" title="پیوست" href="${mkEsc(t.filePath)}" target="_blank">${ATT}</a>` : `<span class="srec-file off" title="بدون پیوست">${ATT}</span>`}<button type="button" class="icon-only-btn srec-save" title="ویرایش پرداخت" onclick="openFinTxn(${t.id})">${ICO.edit}</button><span class="srec-left"></span></div>`;
  const row = (r, i)=>`<div class="srec-row">
      <input id="spay-${i}-date" class="inv-in num" placeholder="۱۴۰۵/۰۷/۲۰" value="${faDigits(r.date||'')}"/>
      <input id="spay-${i}-amount" class="inv-in num" inputmode="numeric" placeholder="مبلغ" value="${r.amount ? moneyIn(+r.amount) : ''}" oninput="this.value = fmtNum(+toLatinDigits(this.value).replace(/[^\\d]/g,'') || 0) || '';purPayLeftUpd(${i}, ${left0})"/>
      <select id="spay-${i}-acc" class="inv-in"><option value="">انتخاب حساب</option>${accs.map(a=>`<option value="${a.id}" ${String(a.id)===String(r.accountId)?'selected':''}>${a.name}</option>`).join('')}</select>
      <select id="spay-${i}-method" class="inv-in" onchange="purPayMethod(${i})"><option value="">انتخاب شیوه</option>${FIN_METHODS.map(([v, l])=>`<option value="${v}" ${r.method===v?'selected':''}>${l}</option>`).join('')}</select>
      <span class="srec-ref"><input id="spay-${i}-ref" class="inv-in" placeholder="${r.method==='cheque' ? 'شمارهٔ چک' : 'شمارهٔ پیگیری'}" value="${mkEsc(r.method==='cheque' ? r.cheque || r.ref : r.ref)}"/>${r.method==='cheque' ? `<input id="spay-${i}-due" class="inv-in num" placeholder="سررسید" value="${mkEsc(r.due)}"/>` : ''}</span>
      <label class="srec-file" title="${r.file ? mkEsc(r.file.name) : 'پیوست'}">${r.file ? '✓' : ATT}<input type="file" hidden onchange="purPayFile(${i}, this)"/></label>
      <button type="button" class="icon-only-btn srec-save" title="ثبت پرداخت" onclick="purPaySave(${i})"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
      <span class="srec-left" id="spay-${i}-left" title="مانده فاکتور">مانده ${fmtMoney(Math.max(0, left0 - (+r.amount||0)))}</span></div>`;
  return `<div class="sa-tabs"><button type="button" class="sa-tab on ${prev.length ? 'has' : ''}">پرداخت${prev.length ? ` (${fmtNum(prev.length)})` : ''}</button></div>
    <div class="sa-panel open" data-k="pay"><div class="srec">${prev.length || (can && rows.length) ? '<div class="srec-row srec-h"><span>تاریخ</span><span>مبلغ</span><span>حساب</span><span>شیوه</span><span>پیگیری</span><span>پیوست</span><span></span><span></span></div>' : ''}
      ${prev.map(old).join('')}${can ? rows.map(row).join('') : ''}${can ? `<div class="srec-add"><button type="button" class="inv-add" onclick="purPayAdd()">+ افزودن پرداخت</button></div>` : ''}</div></div>`;
}
async function purPaySave(i){
  purPayHarvest();
  const p = invPurchase(state.invPurForm), r = (state.purPayRows||[])[i]; if(!p || !r) return;
  if(!(+r.amount > 0)){ alert('مبلغ پرداخت را وارد کنید.'); return; }
  if(!r.accountId){ alert('حساب را انتخاب کنید.'); return; }
  if(!r.method){ alert('شیوهٔ پرداخت را انتخاب کنید.'); return; }
  const d = toLatinDigits(r.date).split('/'); if(d.length!==3 || !(+d[0] > 1300) || !(+d[1] >= 1 && +d[1] <= 12) || !(+d[2] >= 1 && +d[2] <= 31)){ alert('تاریخ را مثل ۱۴۰۵/۰۷/۲۰ وارد کنید.'); return; }
  if(r.method==='cheque' && (!r.cheque.trim() || !/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(toLatinDigits(r.due).trim()))){ alert('برای چک، شمارهٔ چک و سررسید (مثل ۱۴۰۵/۰۸/۱۵) را وارد کنید.'); return; }
  const acc = FIN.accounts.find(a=>String(a.id)===String(r.accountId)) || {}, due = r.method==='cheque' ? toLatinDigits(r.due).trim().split('/') : [];
  try{
    await api('fin_txn_save', {method:'POST', body:{ kind:'payment', amount:+r.amount, year:faDigits(String(+d[0])), month:MONTHS[+d[1]-1], day:faDigits(String(+d[2])), accountId:String(r.accountId), toAccountId:'', unitId: FIN.allUnits ? (acc.unitId||p.unitId||'') : finMyUnitId(),
      categoryId:'', personId:String(p.supplierId), saleId:'', purchaseId:String(p.id), method:r.method, refNo: r.method==='cheque' ? '' : toLatinDigits(r.ref||''), chequeNo: r.method==='cheque' ? toLatinDigits(r.cheque) : '',
      dueYear: due[0] ? faDigits(due[0]) : '', dueMonth: due[1] ? MONTHS[+due[1]-1] : '', dueDay: due[2] ? faDigits(String(+due[2])) : '', status: r.method==='cheque' ? 'pending' : 'done', note:'', filePath: r.file ? r.file.path : '', fileName: r.file ? r.file.name : '', reconciled:false }});
    await Promise.all([loadFinData(), loadInvData()]);
    state.purPayRows.splice(i, 1);
    showToast('پرداخت ثبت شد'); render();
  }catch(e){ alert(e.message || 'خطا در ثبت پرداخت'); }
}
async function saveInvPurchase(){
  invHarvest();
  const v = id => (document.getElementById(id)||{}).value || '';
  if(!state.invSupplier){ alert('تأمین‌کننده را انتخاب کنید.'); return; }
  const day = v('cal-date-day-invp'); if(!day){ alert('تاریخ را انتخاب کنید.'); return; }
  const unitId = invAllUnits() ? (v('ip-unit') || (state.finUnit||'') || invMyUnit()) : invMyUnit();
  if(!unitId){ alert('واحد را انتخاب کنید.'); return; }
  const items = [];
  for(const [i, r] of invSpread(state.invRows).entries()){
    const empty = !r.productId && !r.catId && !r.unitCost && !r.description;
    if(empty) continue;
    if(r.kind==='stock' && !r.productId){ alert(`ردیف ${faDigits(i+1)}: محصول را انتخاب کنید.`); return; }
    if(r.kind!=='stock' && !r.catId){ alert(`ردیف ${faDigits(i+1)}: سرفصل هزینه را انتخاب کنید.`); return; }
    if(!(r.qty>0)){ alert(`ردیف ${faDigits(i+1)}: تعداد را وارد کنید.`); return; }
    if(r.kind==='stock' && isSerialProduct(r.productId) && (r.serials||[]).length!==Math.round(r.qty)){ alert(`ردیف ${faDigits(i+1)}: کالای سریال‌دار است؛ برای ${faDigits(Math.round(r.qty))} عدد، همان تعداد سریال لازم است (یا «ساخت خودکار»).`); return; }
    items.push({ kind:r.kind==='stock' ? 'stock' : 'expense', subKind:r.kind==='service' ? 'service' : '', productId:r.productId, categoryId:r.catId, description:r.description, qty:r.qty, unitCost:r.unitCost, discount:r.discount, tax:r.tax, serials:r.serials||[], warehouseId: r.kind==='stock' && whMany() && r.whId ? r.whId : '' });
  }
  if(!items.length){ alert('حداقل یک ردیف وارد کنید.'); return; }
  const isEdit = state.invPurForm!=='new';
  const body = { stockMove: state.invStockMove!==false, docNo:(document.getElementById('ip-no') ? readLatinNum('ip-no') : ''), supplierId:state.invSupplier, unitId, warehouseId:v('ip-wh'), year:v('cal-date-year-invp'), month:v('cal-date-month-invp'), day, refNo:(isEdit && invPurchase(state.invPurForm) ? invPurchase(state.invPurForm).refNo : ''), note:v('ip-note'), ownerId:v('ip-owner'),
    filePath: state.invFile ? state.invFile.path : '', fileName: state.invFile ? state.invFile.name : '', items, docType: state.invDocType || 'invoice', refId: state.invRefId || null };
  if(isEdit) body.id = state.invPurForm;
  try{
    const res = await api('inv_purchase_save', {method:'POST', body});
    whRemember(body.warehouseId);
    await Promise.all([loadInvData(), loadSerials()]);
    showToast(isEdit ? 'ثبت شد' : state.invDocType==='return' ? 'برگشت از خرید ثبت شد' : 'خرید ثبت شد');
    if(!isEdit){ state.invPurForm = res.id; sfForgetInputs('closeInvPurchase'); }
    render();
    return true;
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteInvPurchase(id){
  if(!await dkConfirm('این خرید حذف شود؟ پرداخت‌های آن به‌صورت پیش‌پرداخت به تأمین‌کننده باقی می‌مانند.')) return;
  try{ await api('inv_purchase_delete', {method:'POST', body:{id}}); await Promise.all([loadInvData(), FIN.loaded ? loadFinData() : null]); SF_DIRTY.closeInvPurchase = false; closeInvPurchase(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- موجودی کالا و کاردکس ---- */
/* موجودی کالا در یک بازه: اول دوره، ورود، خروج و پایان دوره — تعدادی (mode = 'qty') یا مبلغی (mode = 'value'، دسترسی «مشاهدهٔ بهای تمام‌شده»).
   ارزش = تعداد × بهای میانگین موزون که از بهای خرید (پس از تخفیف، بدون مالیات)، موجودی اول دوره و ورودها ساخته می‌شود (invCompute).
   با انتخاب یک انبار فقط گردش همان انبار؛ بدون آن انتقال‌ها (خروج و ورود هم‌اندازه) در ورود و خروج نمی‌آیند. */
function invStockFlow(pid, wh, a, b){
  const s = invStockOf(pid), rows = s.rows.filter(e=>wh ? e.wh===wh : e.type!=='transfer'), bal = e => wh ? e.whBalance : e.balance;
  const before = rows.filter(e=>e.key<a), inP = rows.filter(e=>e.key>=a && e.key<=b), last0 = before[before.length-1], last = inP[inP.length-1] || last0;
  const r = { open: last0 ? bal(last0) : 0, openAvg: last0 ? last0.avg : 0, openUnit: last0 ? last0.unit : 0, inQ:0, outQ:0, inV:0, outV:0, close: last ? bal(last) : 0, avg: last ? last.avg : 0, unit: last ? last.unit : 0 };
  inP.forEach(e=>{ const v = Math.abs(e.qty)*(e.unitCost||0); if(e.qty>0){ r.inQ += e.qty; r.inV += v; } else { r.outQ -= e.qty; r.outV += v; } });
  r.openV = Math.max(0, r.open)*r.openUnit; r.closeV = Math.max(0, r.close)*r.unit;
  return r;
}
function invStockHtml(){
  const mode = perm('product.cost') ? (state.invStockMode || 'qty') : 'qty';
  const val = mode==='value', many = whMany(), P = invPeriod();
  const fw = many && state.invWh ? +state.invWh : 0;   /* فیلتر انبار؛ ۰ = همه */
  const list = invStockProducts().map(p=>Object.assign({ p }, invStockFlow(p.id, fw, P.a, P.b)));
  const q = (id, label, f, extra) => Object.assign({ id, label, sort:f, text:f, cell:r=>{ const v = f(r); return `<span class="num ${v<0?'fin-a-payment':v===0?'fin-dim':''}">${invQtyFmt(v)}</span>`; }, total:L=>invQtyFmt(L.reduce((t,r)=>t+f(r), 0)) }, extra||{});
  const m = (id, label, f) => ({ id, label, money:true, sort:f, text:r=>Math.round(f(r)), cell:r=>f(r) ? `<span class="num">${fmtMoney(Math.round(f(r)))}</span>` : '<span class="fin-dim">—</span>', total:L=>fmtMoney(Math.round(L.reduce((t,r)=>t+f(r), 0))) });
  const cols = [
    { id:'code', label:'کد', sort:r=>+r.p.code||0, text:r=>r.p.code||'', cell:r=>r.p.code ? `<span class="num">${faDigits(r.p.code)}</span>` : '—' },
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, sort:r=>r.p.name, filter:true, text:r=>r.p.name, cell:r=>r.p.name },
    { id:'cat', label:'دسته', filter:true, text:r=>r.p.category||'', cell:r=>r.p.category||'—' },
    ...(val ? [m('close', `ارزش موجودی (${(INV.costMethod||'last')==='last' ? 'آخرین قیمت خرید' : 'میانگین موزون'})`, r=>r.closeV),
      { id:'avg', label:`بهای واحد (${(INV.costMethod||'last')==='last' ? 'آخرین قیمت خرید' : 'میانگین موزون'})`, sort:r=>r.unit, money:true, text:r=>Math.round(r.unit), cell:r=>r.unit ? `<span class="num">${fmtMoney(Math.round(r.unit))}</span>` : '—' }]
      : [q('open', 'اول دوره', r=>r.open), q('in', 'ورود', r=>r.inQ), q('out', 'خروج', r=>r.outQ),
         q('close', 'موجودی', r=>r.close, { filter:'select', options:[['all','همه'],['in','موجود'],['out','ناموجود'],['neg','منفی']], match:(r,v)=> v==='in' ? r.close>0 : v==='out' ? r.close<=0 : r.close<0 })]),
  ];
  /* به تفکیک انبار (وقتی چند انبار هست و روی «همهٔ انبارها»): هر انبار یک ستون؛ در حالت مبلغی = موجودی آن انبار × بهای واحد */
  if(many && !fw) WAREHOUSES.forEach(w=>{
    const f = r=>{ const rows = invStockOf(r.p.id).rows; let qn = 0; for(let i = rows.length - 1; i >= 0; i--){ const e = rows[i]; if(e.wh===whOf(w.id) && e.key<=P.b){ qn = e.whBalance; break; } } return val ? Math.max(0, qn) * (r.unit || 0) : qn; };
    cols.push(val ? m('wh' + w.id, 'انبار ' + w.name, f) : q('wh' + w.id, 'انبار ' + w.name, f));
  });
  const neg = list.filter(r=>r.close<0).length, key = val ? 'invStockValue' : 'invStock';
  const whPick = many ? pgSelectHtml('invWh', [['','همهٔ انبارها'], ...WAREHOUSES.map(w=>[String(w.id), w.name])], fw ? String(fw) : '', "state.invWh='%V%';render()") : '';
  const modeTog = perm('product.cost') ? `<div class="inv-mode fin-budmode dt-right"><button type="button" class="${val?'':'on'}" onclick="state.invStockMode='qty';render()">تعدادی</button><button type="button" class="${val?'on':''}" onclick="state.invStockMode='value';render()">مبلغی</button></div>` : '';
  return pageShell({ title:'موجودی', tableKey:key, tools:`${dateFilterDropdownHtml('inv')}${modeTog}${whPick}${dtToolsHtml(key, cols)}${invMoveKinds().length ? `<button class="btn" onclick="addMenuOpen(event,'stock')">+ سند انبار</button>` : ''}`,
    body:`${invNotes()}${dentikTable(key, { cols, list, totals:true, emptyText:'کالای انباری تعریف نشده', rowClick:r=>`openInvCardex(${r.p.id})` })}
    ${neg ? `<div class="tf-note tf-keep">${fmtNum(neg)} کالا موجودی منفی دارد — یعنی بیش از خرید ثبت‌شده فروخته شده. موجودی اول دوره یا فاکتور خرید آن را ثبت کنید.</div>` : ''}
    <div class="tf-note">${val ? `ارزش به ${(INV.costMethod||'last')==='last' ? 'آخرین قیمت خرید' : 'بهای میانگین موزون'} (پس از تخفیف، بدون مالیات)؛ روش در حسابداری › تنظیمات.` : 'ورود = خرید، موجودی اول دوره، ورود بدون خرید، اضافهٔ انبارگردانی و برگشت از فروش؛ خروج = فروش، خروج بدون فروش، کسری انبارگردانی و برگشت از خرید.'} روی هر کالا بزنید تا کاردکس آن باز شود.</div>` });
}
function openInvCardex(pid){ state.invCardex = +pid; render(); }
/* انبار › کاردکس کالا: گردش یک کالا (یا همهٔ کالاها) در بازه با ماندهٔ جاری؛ کلیک روی ردیف = سند منبع */
function invCardexPageHtml(){
  /* هر کالا یک رکورد: اول دوره، ورود، خروج و موجودی پایان دوره (تعداد و مبلغ)؛ با کلیک، همهٔ گردش همان کالا باز می‌شود */
  const P = invPeriod(), { st } = invCompute(), cost = false /* کاردکس فقط تعداد؛ مبلغ ندارد */, many = whMany(), fw = many && state.invWh ? +state.invWh : 0;
  const list = invStockProducts().filter(p=>st[p.id] && st[p.id].rows.length).sort((a, b)=>a.name.localeCompare(b.name, 'fa')).map(p=>Object.assign({ p, id:p.id, s:st[p.id] }, invStockFlow(p.id, fw, P.a, P.b)));
  const q = (id, label, f, extra) => Object.assign({ id, label, sort:f, text:f, cell:r=>{ const v = f(r); return `<span class="num ${v<0?'fin-a-payment':v===0?'fin-dim':''}">${invQtyFmt(v)}</span>`; }, total:L=>invQtyFmt(L.reduce((t, r)=>t + f(r), 0)) }, extra||{});
  const m = (id, label, f) => ({ id, label, money:true, sort:f, text:r=>Math.round(f(r)), cell:r=>f(r) ? `<span class="num">${fmtMoney(Math.round(f(r)))}</span>` : '<span class="fin-dim">—</span>', total:L=>`<span class="num">${fmtMoney(Math.round(L.reduce((t, r)=>t + f(r), 0)))}</span>` });
  const lastKey = r => r.s.rows.reduce((mx, e)=>e.key>mx ? e.key : mx, 0);
  const cols = [
    { id:'code', label:'کد', sort:r=>+r.p.code||0, text:r=>r.p.code||'', cell:r=>r.p.code ? `<span class="num">${faDigits(r.p.code)}</span>` : '—' },
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name },
    { id:'cat', label:'دسته', filter:true, text:r=>r.p.category||'', cell:r=>r.p.category||'—' },
    q('open', 'اول دوره', r=>r.open), q('in', 'ورود', r=>r.inQ), q('out', 'خروج', r=>r.outQ), q('close', 'موجودی', r=>r.close),
    ...(cost ? [m('openV', 'اول دوره (تومان)', r=>r.openV), m('inV', 'ورود (تومان)', r=>r.inV), m('outV', 'خروج (تومان)', r=>r.outV), m('closeV', 'موجودی (تومان)', r=>r.closeV)] : []),
    { id:'n', label:'تعداد گردش', defaultHidden:true, sort:r=>r.s.rows.length, text:r=>r.s.rows.length, cell:r=>`<span class="num">${fmtNum(r.s.rows.length)}</span>` },
    { id:'last', label:'آخرین گردش', range:'date', defaultHidden:true, sort:lastKey, text:r=>rptDate(lastKey(r)), cell:r=>`<span class="num">${rptDate(lastKey(r))}</span>` },
  ];
  const whPick = many ? pgSelectHtml('invWh', [['','همهٔ انبارها'], ...WAREHOUSES.map(w=>[String(w.id), w.name])], fw ? String(fw) : '', "state.invWh='%V%';render()") : '';
  return pageShell({ title:'کاردکس کالا', tableKey:'invCardexPage', tools:`${dateFilterDropdownHtml('inv')}${whPick}${dtToolsHtml('invCardexPage', cols)}`,
    body:`${dentikTable('invCardexPage', { cols, list, totals:true, select:true, emptyText:'کالایی گردش نداشته', rowClick:r=>`openInvCardex(${r.p.id})` })}
    <div class="tf-note">اول دوره، جمع ورود و خروج و موجودی پایان هر کالا در بازهٔ انتخابی (فقط تعداد)؛ روی هر کالا بزنید تا همهٔ گردش آن به ترتیب تاریخ باز شود و هر ردیفِ آن سند منبعش را باز کند.</div>` });
}
function closeInvCardex(){ state.invCardex = null; render(); }
/* شرح یک ردیف گردش (کاردکس و گزارش گردش کالا) */
function invEventLabel(e){
  if(e.type==='purchase') return `خرید ${faDigits(e.ref.docNo)} — ${invSupplierName(e.ref)}`;
  if(e.type==='sale') return `فروش ${faDigits(saleNo(e.ref))} — ${e.ref.customerName||''}`;
  if(e.type==='warranty') return `خروج گارانتی ${faDigits(saleNo(e.ref))} — ${e.ref.customerName||''}`;
  const a = e.ref, no = a.docNo ? ` ${faDigits(a.docNo)}` : '';
  const extra = a.kind==='out' && a.reason ? ` (${INV_REASONS[a.reason]||a.reason})` : a.kind==='transfer' ? ` (${whName(a.whId)} ← ${whName(a.toWhId)})` : '';
  return `${INV_KINDS[a.kind]||'اصلاح موجودی'}${no}${extra}${a.note ? ' — '+a.note : ''}`;
}
/* کاردکس: هر ردیف سند انبار خودش را باز می‌کند (برای خرید و فروش، سند انبار خودکار همان فاکتور؛ فاکتور از «سندهای مرتبط» آن) */
function invEventOpen(e){ return e.type==='purchase' ? `openInvAutoDoc('p',${e.ref.id})` : e.type==='sale' ? `openInvAutoDoc('s',${e.ref.id})` : e.type==='warranty' ? `openInvAutoDoc('w',${e.ref.id})` : `openInvMove('${invDocKey(e.ref)}')`; }
function invCardexFormHtml(){
  if(!state.invCardex) return '';
  const p = invProduct(state.invCardex); if(!p){ state.invCardex = null; return ''; }
  const s = invStockOf(p.id), showCost = false, many = whMany();   /* کاردکس فقط تعداد؛ مبلغ ندارد */
  const rows = s.rows.slice().reverse();
  const tin = rows.reduce((t, e)=>t + Math.max(0, e.qty), 0), tout = rows.reduce((t, e)=>t + Math.max(0, -e.qty), 0);
  const vin = rows.reduce((t, e)=>t + Math.max(0, e.qty) * (e.unitCost||0), 0), vout = rows.reduce((t, e)=>t + Math.max(0, -e.qty) * (e.unitCost||0), 0);
  const first = s.rows.find(e=>e.type==='opening');
  const whTxt = many ? Object.entries(s.wh).filter(([,q])=>q).map(([w,q])=>`${whName(+w)}: <b class="num">${invQtyFmt(q)}</b>`).join(' — ') : '';
  return stdFormHtml({ entity:'کاردکس', isEdit:true, name:p.name, width:820, readOnly:true, onClose:'closeInvCardex', body:`
    <div class="fin-accbal">${first ? `اول دوره: <b class="num">${invQtyFmt(first.qty)}</b> — ` : ''}جمع ورود: <b class="num">${invQtyFmt(tin)}</b>${showCost ? ` (${fmtMoney(Math.round(vin))} تومان)` : ''} — جمع خروج: <b class="num">${invQtyFmt(tout)}</b>${showCost ? ` (${fmtMoney(Math.round(vout))} تومان)` : ''} — موجودی: <b class="num">${invQtyFmt(s.qty)}</b>${showCost && s.avg ? ` — میانگین بهای واحد: <b class="num">${fmtMoney(Math.round(s.avg))}</b> تومان` : ''}${whTxt ? `<div class="de-hint" style="margin:4px 0 0">${whTxt}</div>` : ''}</div>
    <div class="field" data-print="کاردکس">${rows.length ? `<div class="fin-ledger" style="max-height:420px"><table class="fin-jr"><thead><tr><th>تاریخ</th><th>شرح</th>${many ? '<th>انبار</th>' : ''}<th>ورود</th><th>خروج</th><th>مانده</th>${showCost ? '<th>بهای واحد</th>' : ''}</tr></thead><tbody>
      ${rows.map(e=>`<tr class="fin-ledger-row" onclick="${invEventOpen(e)}"><td class="num">${fmtDateShort(e.ref.day, e.ref.month, e.ref.year)}</td><td>${invEventLabel(e)}</td>${many ? `<td>${whName(e.wh)}</td>` : ''}<td class="num">${e.qty>0 ? invQtyFmt(e.qty) : ''}</td><td class="num">${e.qty<0 ? invQtyFmt(-e.qty) : ''}</td><td class="num">${invQtyFmt(e.balance)}</td>${showCost ? `<td class="num">${e.unitCost ? fmtMoney(Math.round(e.unitCost)) : '—'}</td>` : ''}</tr>`).join('')}
      </tbody></table></div>` : '<div class="de-hint">هنوز گردشی ندارد.</div>'}</div>` });
}

/* ======================= گردش‌ها: اسناد انبار =======================
   پنج نوع سند چندردیفی: موجودی اول دوره، ورود (بدون خرید)، خروج (بدون فروش، با علت)، انتقال بین انبارها، انبارگردانی (شمارش).
   ردیف‌های یک سند یک شمارهٔ سند (doc_no در هر سال) دارند؛ اصلاحیه‌های قدیمیِ بی‌شماره هر کدام یک سند جدا هستند.
   خرید و فروش هم در جدول گردش‌ها دیده می‌شوند (با کلیک، فاکتور خودشان باز می‌شود). */
/* سند انبار: سال-شماره؛ ردیف‌های بی‌شمارهٔ نرم‌افزار قبلی (موجودی اول دوره) یک سند در هر روز؛ بقیهٔ ردیف‌های بی‌شماره جدا */
const invDocKey = a => a.docNo ? `${parseFa(a.year)}-${a.docNo}` : a.legacy ? `lg${a.kind}${a.key}` : `id${a.id}`;
function invDocs(){
  const by = {};
  INV.adjust.forEach(a=>{ const k = invDocKey(a); (by[k] = by[k] || { key:k, rows:[] }).rows.push(a); });
  return Object.values(by).map(d=>Object.assign(d, (({ kind, year, month, day, key:dateKey, docNo, whId, toWhId, reason, note, id, refDoc })=>({ kind, year, month, day, dateKey, docNo, whId, toWhId, reason, note, id, refDoc }))(d.rows[0])));
}
/* نوع‌هایی که کاربر می‌تواند ثبت کند */
function invMoveKinds(){
  const k = [];
  ['in','out','count','opening'].forEach(x=>{ if(perm(stockEntity(x) + '.create')) k.push(x); });
  if(perm('stockTransfer.create') && whMany()) k.splice(2, 0, 'transfer');
  return k;
}
const invMoveCanKind = kind => perm(stockEntity(kind) + '.create');
/* گردش‌ها (مثل پیش‌نمایش): هر ردیف یک قلم کالا — سندهای انبار، ردیف‌های کالاییِ خرید و فروش.
   تاریخ · نوع · کالا · از انبار · به انبار · سند مرجع · مقدار (+ ورود، − خروج)؛ کلیک = همان سند یا فاکتور */
const INV_MOVE_TONE = { opening:'g', in:'g', purchase:'g', out:'r', sale:'r', transfer:'b', count:'a', adjust:'a' };
function invMoveLines(){
  const L = [], pname = id => (invProduct(id)||{}).name || '';
  INV.adjust.forEach(a=>{
    const doc = `${INV_KINDS[a.kind]||'اصلاح موجودی'}${a.docNo ? ' '+faDigits(a.docNo) : ''}`, inc = a.qty>=0;
    L.push({ note:a.note||'', kind:a.kind, key:a.key, d:a, item:pname(a.productId),
      from: a.kind==='transfer' || !inc ? whName(a.whId) : '',
      to: a.kind==='transfer' ? whName(a.toWhId) : inc ? whName(a.whId) : '',
      doc: a.kind==='out' && a.reason ? `${doc} (${INV_REASONS[a.reason]||''})` : a.kind==='count' ? `${doc} (شمارش ${invQtyFmt(a.counted||0)})` : doc,
      qty: a.kind==='transfer' ? Math.abs(a.qty) : a.qty, signed: a.kind!=='transfer', open:`openInvMove('${invDocKey(a)}')`, no:a.docNo||0 });
  });
  INV.items.filter(i=>i.kind==='stock').forEach(i=>{ const p = invPurchase(i.purchaseId); if(!p || p.stockMove===false) return;
    L.push({ kind:'purchase', key:p.key, d:p, item:pname(i.productId), from:'', to:whName(i.whId || p.whId), doc:`خرید ${faDigits(p.docNo)} — ${invSupplierName(p)}`, qty:i.qty, signed:true, open:`openInvPurchase(${p.id})`, no:p.docNo }); });
  SALE_ITEMS.forEach(si=>{ const pr = invProduct(si.productId); if(!pr || pr.isStock===false) return; const sl = saleById(si.saleId); if(!sl) return;
    L.push({ kind:'sale', key:finKey(sl.year, sl.month, sl.day), d:sl, item:pr.name, from:whName(si.whId || sl.warehouseId), to:'', doc:`فروش ${faDigits(saleNo(sl))} — ${sl.customerName||''}`, qty:-(+si.qty||0), signed:true, open:`openSaleModal(null, ${sl.id})`, no:+saleNo(sl)||0 }); });
  return L;
}
function invMovesHtml(){
  const P = invPeriod();
  const list = invMoveLines().filter(r=>r.key>=P.a && r.key<=P.b).sort((a,b)=>b.key-a.key || b.no-a.no);
  const kindLabel = r => r.kind==='purchase' ? 'خرید' : r.kind==='sale' ? 'فروش' : INV_KINDS[r.kind];
  const qtyTxt = r => r.signed ? `${r.qty>0?'+':r.qty<0?'−':''}${invQtyFmt(Math.abs(r.qty))}` : invQtyFmt(r.qty);
  const cols = [
    { id:'date', label:'تاریخ', width:100, sort:r=>r.key, text:r=>fmtDateShort(r.d.day, r.d.month, r.d.year), cell:r=>`<span class="num">${fmtDateShort(r.d.day, r.d.month, r.d.year)}</span>` },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همهٔ انواع'], ...Object.entries(INV_KINDS).filter(([k])=>k!=='adjust' || INV.adjust.some(a=>a.kind==='adjust')), ['purchase','خرید'], ['sale','فروش']], match:(r,v)=>r.kind===v, text:kindLabel, cell:r=>stPill(kindLabel(r), INV_MOVE_TONE[r.kind]) },
    { id:'item', label:'محصول', strong:true, keepDigits:true, sort:r=>r.item, text:r=>r.item, cell:r=>r.item||'—' },
    { id:'from', label:'از انبار', text:r=>r.from, cell:r=>r.from||'—' },
    { id:'to', label:'به انبار', text:r=>r.to, cell:r=>r.to||'—' },
    { id:'doc', label:'سند مرجع', keepDigits:true, text:r=>r.doc, cell:r=>`<span class="fin-dim">${r.doc}</span>` },
    { id:'note', label:'شرح', align:'right', keepDigits:true, ellipsis:true, filter:true, text:r=>r.note||'', cell:r=>r.note ? String(r.note).replace(/</g,'&lt;') : '—' },
    { id:'qty', label:'مقدار', sort:r=>r.qty, text:r=>r.qty, cell:r=>`<b class="num" dir="ltr">${qtyTxt(r)}</b>` },
  ];
  return pageShell({ title:'گردش', tableKey:'invMoves', tools:`${dateFilterDropdownHtml('inv')}${dtToolsHtml('invMoves', cols)}${invMoveKinds().length ? `<button class="btn" onclick="addMenuOpen(event,'stock')">+ سند انبار</button>` : ''}`,
    body:`${invNotes()}${dentikTable('invMoves', { cols, list, select:true, emptyText:'در این دوره گردشی نیست', rowClick:r=>r.open })}` });
}

/* ---- فرم سند انبار ---- */
const imEmptyRow = () => ({ productId:'', qty:'', unitCost:0, counted:'' });
function openInvMove(key, kind){
  sfForgetInputs('closeInvMove');
  if(key==='new'){
    const kinds = invMoveKinds(); if(!kinds.length) return;
    state.invMove = { doc:null, kind: kinds.includes(kind) ? kind : kinds[0], rows:[imEmptyRow()] };
  } else {
    const d = invDocs().find(x=>x.key===key); if(!d) return;
    serialsEnsure();
    const ref = `m:${parseFa(d.year)}-${d.docNo}`, used = {};
    state.invMove = { doc:d, kind:d.kind, refDoc:d.refDoc||'', rows:d.rows.map(r=>{ const all = serialsOfRef(ref, r.productId), q = Math.round(Math.abs(r.qty)), from = used[r.productId]||0; used[r.productId] = from + q;
      return { productId:r.productId, qty:Math.abs(r.qty), unitCost:r.unitCost, counted: r.counted===null ? '' : r.counted, systemQty:r.systemQty, serials: all.slice(from, from+q) }; }) };
  }
  render();
}
function closeInvMove(){ state.invMove = null; render(); }
const imVal = id => (document.getElementById(id)||{}).value;
function imReadDom(){
  const m = state.invMove; if(!m) return;
  const k = imVal('im-kind'); if(k) m.kind = k;
  if(imVal('im-ref')!==undefined) m.refDoc = imVal('im-ref');
  m.rows = m.rows.map((r, i)=>{
    const g = f => document.getElementById(`im-${i}-${f}`);
    if(!g('product')) return r;
    return Object.assign({}, r, { productId:g('product').value, qty: g('qty') ? (parseDec(g('qty').value)||'') : r.qty, unitCost: g('cost') ? parseFa(g('cost').value) : r.unitCost,
      counted: g('counted') ? (g('counted').value.trim()==='' ? '' : parseDec(g('counted').value)) : r.counted, serials: g('serials') ? serialSplit(g('serials').value) : r.serials });
  });
}
function imRefresh(){
  imReadDom();
  /* سند انبار: کالای بدون سریال تکراری هنگام انتخاب تجمیع می‌شود (تعداد ردیف قبلی زیاد می‌شود)؛ کالای سریال‌دار هر بار ردیف جدا می‌گیرد */
  const seen = new Map(), rows = state.invMove.rows;
  for(let i = 0; i<rows.length; i++){ const r = rows[i]; if(!r.productId || isSerialProduct(r.productId) || state.invMove.kind==='count') continue;
    const k = String(r.productId);
    if(seen.has(k)){ const t = rows[seen.get(k)]; t.qty = (+t.qty||0) + (+r.qty||1); showToast(`«${(invProduct(r.productId)||{}).name || 'کالا'}» از قبل در ردیف ${faDigits(seen.get(k)+1)} بود؛ تعدادها جمع شد`); rows.splice(i--, 1); if(!rows.length) rows.push(imEmptyRow()); } else seen.set(k, i); }
  SF_DIRTY.closeInvMove = true; render(); }
function imRowAdd(){ imReadDom(); state.invMove.rows.push(imEmptyRow()); SF_DIRTY.closeInvMove = true; render(); }
function imRowDel(i){ imReadDom(); state.invMove.rows.splice(i, 1); if(!state.invMove.rows.length) state.invMove.rows.push(imEmptyRow()); SF_DIRTY.closeInvMove = true; render(); }
/* انبارگردانی: همهٔ کالاهای انباری که هنوز در سند نیستند */
function imAddAll(){
  imReadDom(); const m = state.invMove, have = new Set(m.rows.map(r=>String(r.productId)).filter(Boolean));
  m.rows = m.rows.filter(r=>r.productId);
  invPickProducts().forEach(p=>{ if(!have.has(String(p.id))) m.rows.push({ productId:String(p.id), qty:'', unitCost:0, counted:'' }); });
  if(!m.rows.length) m.rows.push(imEmptyRow());
  SF_DIRTY.closeInvMove = true; render();
}
function imKeyNow(){ const d = (state.invMove && state.invMove.doc) || getCurrentPersianYMD(); return finKey(imVal('cal-date-year-invm') || d.year, imVal('cal-date-month-invm') || d.month, imVal('cal-date-day-invm') || d.day); }
function imRecalc(){
  const m = state.invMove; if(!m || m.kind!=='count') return;
  imReadDom();
  m.rows.forEach((r, i)=>{ const el = document.getElementById(`im-${i}-diff`), sy = document.getElementById(`im-${i}-sys`); if(!el || !sy) return;
    const sys = +sy.getAttribute('data-q')||0, diff = r.counted==='' ? null : r.counted - sys;
    el.innerHTML = diff===null ? '' : `<b class="num ${diff<0?'fin-a-payment':diff>0?'fin-a-receipt':'fin-dim'}">${diff>0?'+':diff<0?'−':''}${invQtyFmt(Math.abs(diff))}</b>`; });
}
function invMoveFormHtml(){
  const m = state.invMove; if(!m) return '';
  const d = m.doc, isEdit = !!d;
  if(isEdit && !invDocs().some(x=>x.key===d.key)){ state.invMove = null; return ''; }
  const kinds = invMoveKinds(), kind = m.kind;
  const locked = isEdit && (finLockKey() && d.rows.some(r=>r.key<=finLockKey()) || d.rows.some(r=>r.lockedAt));
  const ro = !invMoveCanKind(kind) || (isEdit && !invMoveCanKind(d.kind)) || locked, dis = ro ? 'disabled' : '';
  const date = d || getCurrentPersianYMD();
  const wh = imVal('im-wh') || (d ? whOf(d.whId) : whLast());
  const toWh = imVal('im-towh') || (d && d.toWhId ? d.toWhId : (WAREHOUSES.find(w=>w.active && w.id!==+wh)||{}).id || '');
  const reason = imVal('im-reason') || (d ? d.reason : '') || 'internal';
  const key = imKeyNow(), mine = r => d && d.rows.includes(r);
  const products = invPickProducts();
  /* بهای واحد در فرم نیست (بهای اول دوره از «بهای اول دوره» در گزارش‌ها؛ ورود بدون خرید = بهای میانگین)؛ جایش ستون سریال */
  const serCol = ['opening','in','out'].includes(kind), count = kind==='count';
  const kindOpts = (isEdit && !kinds.includes(d.kind) ? [d.kind, ...kinds] : kinds);
  const rowHtml = (r, i) => {
    const sys = count ? (ro && r.systemQty!==null && r.systemQty!==undefined ? r.systemQty : (r.productId ? invWhQtyAt(r.productId, wh, key, mine) : 0)) : 0;
    const diff = count && r.counted!=='' && r.counted!==null && r.counted!==undefined ? r.counted - sys : null;
    return `<tr>
    <td class="num ip-n">${faDigits(i+1)}</td>
    <td><select id="im-${i}-product" class="inv-in" data-no-value-restore ${dis} onchange="imRefresh()"><option value="">انتخاب محصول</option>${products.map(x=>`<option value="${x.id}" ${String(r.productId)===String(x.id)?'selected':''}>${x.name}</option>`).join('')}</select></td>
    ${count ? `<td class="num" id="im-${i}-sys" data-q="${sys}">${r.productId ? invQtyFmt(sys) : ''}</td>
      <td><input id="im-${i}-counted" class="inv-in num ip-qty" data-no-value-restore inputmode="decimal" ${dis} value="${r.counted!=='' && r.counted!==null && r.counted!==undefined ? faDigits(r.counted) : ''}" placeholder="—" oninput="faDigitsInput(this);imRecalc()"/></td>
      <td class="num" id="im-${i}-diff">${diff===null ? '' : `<b class="num ${diff<0?'fin-a-payment':diff>0?'fin-a-receipt':'fin-dim'}">${diff>0?'+':diff<0?'−':''}${invQtyFmt(Math.abs(diff))}</b>`}</td>`
    : `<td>${r.productId && !ro ? `<span class="de-hint" style="margin:0">موجودی ${invQtyFmt(invWhQty(r.productId, wh))}</span>` : ''}</td>
      <td><input id="im-${i}-qty" class="inv-in num ip-qty" data-no-value-restore inputmode="decimal" ${dis} value="${r.qty ? faDigits(r.qty) : ''}" oninput="faDigitsInput(this)"/></td>
      ${serCol ? `<td>${r.productId && isSerialProduct(r.productId) ? serialCellHtml('im', i, r, kind==='out' ? 'out' : 'in', ro, d && d.docNo ? `m:${parseFa(d.year)}-${d.docNo}` : '') : '<span class="fin-dim">—</span>'}</td>` : ''}`}
    <td>${ro ? '' : `<button type="button" class="ip-del" title="حذف ردیف" onclick="imRowDel(${i})">×</button>`}</td>
  </tr>`; };
  const head = count ? '<th>کالا</th><th class="im-w">موجودی سیستم</th><th class="im-w">شمارش‌شده</th><th class="im-w">اختلاف</th>' : `<th>کالا</th><th class="im-w"></th><th class="im-w">تعداد</th>${serCol ? '<th class="im-ser">سریال</th>' : ''}`;
  /* فاکتور مرتبط (فقط مرجع، بدون اثر انبار): ورود ← فاکتورهای خرید و برگشت از فروش، خروج ← فاکتورهای فروش و برگشت از خرید */
  const refNow = imVal('im-ref')!==undefined ? imVal('im-ref') : (m.refDoc!==undefined ? m.refDoc : (d && d.refDoc) || '');
  const refOpts = kind==='in' ? [...(INV.purchases||[]).filter(p=>p.docType!=='return').map(p=>[`p:${p.id}`, `خرید ${faDigits(p.docNo)} — ${invSupplierName(p)}`]), ...SALES.filter(s=>s.docType==='return').map(s=>[`s:${s.id}`, `برگشت از فروش ${faDigits(saleNo(s))} — ${s.customerName||''}`])]
    : kind==='out' ? [...SALES.filter(s=>s.docType==='invoice').map(s=>[`s:${s.id}`, `فروش ${faDigits(saleNo(s))} — ${s.customerName||''}`]), ...(INV.purchases||[]).filter(p=>p.docType==='return').map(p=>[`p:${p.id}`, `برگشت از خرید ${faDigits(p.docNo)} — ${invSupplierName(p)}`])] : [];
  return stdFormHtml({ entity: d ? `سند انبار ${INV_KINDS[d.kind]}${d.docNo ? ' '+faDigits(d.docNo) : ''}` : `سند انبار ${INV_KINDS[kind]||''}`, isEdit, name:'', width:820, readOnly:ro, stayOpen:true, formKey:'invMove', recordId: d ? d.id : null, links: d ? docLinksHtml('stock', d) : '', tools: d && d.docNo ? docToolsHtml('stock', Object.assign({}, d, { lockedAt: d.rows.some(r=>r.lockedAt) ? d.rows.find(r=>r.lockedAt).lockedAt : '' })) : '',
    onSave: ro ? null : 'saveInvMove()', onClose:'closeInvMove', onDelete: isEdit && !ro ? 'deleteInvMove()' : null, body:`
    <div class="ip-head ip-head-eq3">
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('invm', date.year, date.month, date.day)}</div>
      <div class="field"><label>${kind==='transfer' ? 'از انبار' : 'انبار'}</label>${whSelectHtml('im-wh', wh, `${dis} onchange="imRefresh()"`)}</div>
      ${kind==='transfer' ? `<div class="field"><label>به انبار</label>${whSelectHtml('im-towh', toWh, dis, wh)}</div>`
        : kind==='out' ? `<div class="field"><label>علت خروج</label><select id="im-reason" ${dis}>${Object.entries(INV_REASONS).map(([k,l])=>`<option value="${k}" ${k===reason?'selected':''}>${l}</option>`).join('')}</select></div>` : ''}
      ${refOpts.length ? `<div class="field"><label>فاکتور مرتبط</label><select id="im-ref" ${dis}><option value="">—</option>${refOpts.map(([v, l])=>`<option value="${v}" ${v===refNow?'selected':''}>${l}</option>`).join('')}</select></div>` : ''}
    </div>
    <div class="field" data-print="اقلام"><div class="ip-wrap"><table class="ip-table im-table">
      <thead><tr><th>#</th>${head}<th class="im-x"></th></tr></thead>
      <tbody>${m.rows.map(rowHtml).join('')}</tbody></table></div>
      ${ro ? '' : `<div class="ip-actions" style="margin-top:8px"><button type="button" class="btn secondary small" onclick="imRowAdd()">+ ردیف</button>${count ? `<button type="button" class="btn secondary small" onclick="imAddAll()">همهٔ کالاها</button>` : ''}</div>`}</div>
    ${docMetaFieldsHtml('im', d ? d.rows[0] : null, dis)}
    <div class="field"><label>توضیحات</label><textarea id="im-note" class="im-note" ${dis} rows="3">${d ? String(d.note||'').replace(/</g,'&lt;') : ''}</textarea></div>` });
}
async function saveInvMove(){
  imReadDom();
  const m = state.invMove; if(!m) return;
  const day = imVal('cal-date-day-invm'); if(!day){ alert('تاریخ را انتخاب کنید.'); return; }
  const items = [];
  for(const [i, r] of m.rows.entries()){
    if(!r.productId){ if(r.qty || r.counted!=='') { alert(`ردیف ${faDigits(i+1)}: کالا را انتخاب کنید.`); return; } continue; }
    if(m.kind==='count'){ if(r.counted==='' || r.counted===null){ alert(`ردیف ${faDigits(i+1)}: تعداد شمارش‌شده را وارد کنید.`); return; } items.push({ productId:r.productId, counted:r.counted }); continue; }
    if(!(r.qty>0)){ alert(`ردیف ${faDigits(i+1)}: تعداد را وارد کنید.`); return; }
    if(m.kind==='opening' && !r.unitCost){ alert(`ردیف ${faDigits(i+1)}: بهای واحد موجودی اول دوره را وارد کنید.`); return; }
    if(['opening','in','out'].includes(m.kind) && isSerialProduct(r.productId) && (r.serials||[]).length!==Math.round(r.qty)){ alert(`ردیف ${faDigits(i+1)}: کالای سریال‌دار است؛ برای ${faDigits(Math.round(r.qty))} عدد، همان تعداد سریال لازم است.`); return; }
    items.push({ productId:r.productId, qty:r.qty, unitCost:r.unitCost||0, serials:r.serials||[] });
  }
  const wh = imVal('im-wh');
  const body = { kind:m.kind, year:imVal('cal-date-year-invm'), month:imVal('cal-date-month-invm'), day, warehouseId:wh, toWarehouseId:imVal('im-towh')||'', reason:imVal('im-reason')||'', note:imVal('im-note')||'', ownerId:imVal('im-owner')||'', refDoc: ['in','out'].includes(m.kind) ? (m.refDoc||'') : '', items };
  if(m.doc) body.doc = m.doc.docNo ? { year:parseFa(m.doc.year), docNo:m.doc.docNo } : m.doc.rows.length>1 ? { ids:m.doc.rows.map(r=>r.id) } : { id:m.doc.id };   /* سند قدیمی بی‌شماره (چندردیفی هم) قابل ویرایش است */
  try{
    const res = await api('inv_move_save', {method:'POST', body});
    whRemember(wh);
    await Promise.all([loadInvData(), loadSerials()]);
    const key = `${parseFa(String(res.year))}-${parseFa(String(res.docNo))}`;
    showToast(m.doc ? 'ثبت شد' : 'سند ثبت شد');
    sfForgetInputs('closeInvMove'); SF_DIRTY.closeInvMove = false;
    const nd = invDocs().find(x=>x.key===key);
    state.invMove = nd ? { doc:nd, kind:nd.kind, rows:nd.rows.map(r=>({ productId:r.productId, qty:Math.abs(r.qty), unitCost:r.unitCost, counted: r.counted===null ? '' : r.counted, systemQty:r.systemQty })) } : null;
    render();
    return true;
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteInvMove(){
  const d = state.invMove && state.invMove.doc; if(!d) return;
  if(!await dkConfirm('این سند انبار حذف شود؟')) return;
  try{ await api('inv_move_delete', {method:'POST', body: d.docNo ? { year:parseFa(d.year), docNo:d.docNo } : d.rows && d.rows.length>1 ? { ids:d.rows.map(r=>r.id) } : { id:d.id }}); await loadInvData(); SF_DIRTY.closeInvMove = false; closeInvMove(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- تنظیمات › انبارها ---- */
SIMPLE_ENTITIES.warehouse = { entity:'انبار', plural:'انبارها', list:()=>WAREHOUSES, placeholder:'مثلاً: شوروم', del:'deleteWarehouse',
  extra: w=>`<div class="field"><label style="cursor:pointer"><input type="checkbox" id="sf-wh-active" ${(!w || w.active)?'checked':''} style="width:16px;height:16px;padding:0"/> فعال</label></div>`,
  read: ()=>({ active: document.getElementById('sf-wh-active').checked }),
  save: async (id, d)=>{ await api('warehouse_save', {method:'POST', body:Object.assign(id? {id} : {}, { name:d.name, active:d.active })}); await loadWarehouses(); INV_MEMO = null; } };
async function deleteWarehouse(id){
  if(!await dkConfirm('این انبار حذف شود؟')) return;
  try{ await api('warehouse_delete', {method:'POST', body:{id}}); state.simpleForm = null; await loadWarehouses(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function settingsWarehousesHtml(){
  const cols = [
    { id:'name', label:'نام انبار', align:'right', strong:true, sort:w=>w.name, filter:true, text:w=>w.name, cell:w=>`${w.name}${w.id===whMain() ? ' <span class="fin-dim">(اصلی)</span>' : ''}` },
    { id:'active', label:'وضعیت', width:110, sort:w=>w.active?0:1, cell:w=>w.active ? 'فعال' : '<span class="fin-dim">غیرفعال</span>' },
  ];
  return pageShell({ title:'انبار', tableKey:'warehouses', tools:`${dtToolsHtml('warehouses', cols)}<button class="btn" onclick="openSimpleForm('warehouse')">+ انبار</button>`,
    body: dentikTable('warehouses', { cols, list:WAREHOUSES, emptyText:'هنوز انباری تعریف نشده', rowClick:w=>`openSimpleForm('warehouse',${w.id})` }) });
}

/* ---- سود کالاها: فروش خالص − بهای تمام‌شده (میانگین موزون) ---- */


/* ---- معامله › بازگشت: برگشت از فروش و برگشت از خرید در یک فهرست (ساخته‌شده از داخل فاکتور اصلی) ---- */
function pageReturnsTab(only){
  const P = invPeriod(), rows = [];
  if(seeAny('saleReturn') && only!=='purchase') SALES.filter(s=>s.docType==='return' && inScope(s)).forEach(s=>{ const k = finKey(s.year, s.month, s.day); if(k<P.a || k>P.b) return;
    const ref = s.refId ? saleById(s.refId) : null;
    rows.push({ kind:'sale', id:s.id, no:saleNo(s), k, y:s.year, m:s.month, d:s.day, party:s.customerName||'', pid:+s.customerId, ref: ref ? `فروش ${faDigits(saleNo(ref))}` : '—',
      items: saleItemsFor(s.id).map(i=>i.productName).join('، '), n: saleItemsFor(s.id).length, total: -saleTotal(s.id) }); });
  if(seeAny('purchaseReturn') && only!=='sale') invPurchasesInScope().filter(p=>p.docType==='return' && inScope(p) && p.key>=P.a && p.key<=P.b).forEach(p=>{ const ref = p.refId ? invPurchase(p.refId) : null;
    rows.push({ kind:'purchase', id:p.id, no:p.docNo, k:p.key, y:p.year, m:p.month, d:p.day, party:invSupplierName(p), pid:p.supplierId, ref: ref ? `خرید ${faDigits(ref.docNo)}` : '—',
      items: invItemsOf(p.id).map(i=> i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : ((finCat(i.catId)||{}).name||'هزینه')).join('، '), n: invItemsOf(p.id).length, total: -invPurchaseTotal(p.id) }); });
  const cols = [
    { id:'no', label:'شماره', width:64, sort:r=>+r.no, text:r=>r.no, cell:r=>`<span class="num">${faDigits(r.no)}</span>` },
    { id:'date', label:'تاریخ', width:96, sort:r=>r.k, text:r=>fmtDateShort(r.d, r.m, r.y), cell:r=>fmtDateShort(r.d, r.m, r.y) },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'],['sale','برگشت از فروش'],['purchase','برگشت از خرید']], match:(r,v)=>r.kind===v, sort:r=>r.kind, text:r=>r.kind==='sale' ? 'برگشت از فروش' : 'برگشت از خرید', cell:r=>r.kind==='sale' ? stPill('برگشت از فروش','r') : stPill('برگشت از خرید','a') },
    { id:'party', label:'طرف حساب', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.party, text:r=>r.party, cell:r=>r.pid ? customerLinkHtml(r.pid, r.party) : '—' },
    { id:'ref', label:'سند اصلی', keepDigits:true, text:r=>r.ref, cell:r=>r.ref },
    { id:'n', label:'اقلام', sort:r=>r.n, text:r=>r.n, cell:r=>`<span class="num">${fmtNum(r.n)}</span>` },
    { id:'items', label:'کالا', align:'right', keepDigits:true, filter:true, text:r=>r.items, cell:r=>r.items||'—' },
    { id:'total', label:'مبلغ (تومان)', sort:r=>r.total, text:r=>r.total, cell:r=>`<span class="num">${fmtMoney(r.total)}</span>`, total:L=>`<span class="num">${fmtMoney(L.reduce((t,r)=>t+r.total, 0))}</span>` },
  ];
  /* فروش › برگشتی = برگشت از فروش، خرید › برگشتی = برگشت از خرید (ستون «نوع» فقط وقتی هر دو در یک جدول‌اند) */
  const tk = only ? 'returns_' + only : 'returns', C = only ? cols.filter(c=>c.id!=='kind') : cols;
  const title = only==='sale' ? 'برگشت از فروش' : only==='purchase' ? 'برگشت از خرید' : 'برگشتی';
  const addRet = k => (k==='sale' ? perm('saleReturn.create') : perm('purchaseReturn.create')) ? `<button class="btn" onclick="openRetPick('${k}')">+ ${k==='sale' ? 'برگشت از فروش' : 'برگشت از خرید'}</button>` : '';
  return pageShell({ title, tableKey:tk, tools:`${dateFilterDropdownHtml('inv')}${dtToolsHtml(tk, C)}${only ? addRet(only) : addRet('sale') + addRet('purchase')}`, body:`
    ${dentikTable(tk, { cols:C, list:rows, totals:true, emptyText:'در این دوره برگشتی ثبت نشده', rowClick:r=>r.kind==='sale' ? `openSaleDetailModal(${r.id})` : `openInvPurchase(${r.id})` })}
    <div class="tf-note">با «+ برگشت» فاکتور اصلی را (اختیاری) انتخاب کنید تا ردیف‌هایش بیاید، یا برگشت مستقل بزنید. از داخل خود فاکتور هم (آیکون ↺) می‌شود.</div>` });
}

/* ---- محصول › حواله: هر سند انبار یک ردیف (ورود، خروج، انتقال، انبارگردانی، موجودی اول دوره) ---- */
function invDocsHtml(){
  const P = invPeriod(), refLabel = r => { const [t, id] = String(r||'').split(':'); if(t==='s'){ const s = saleById(id); return s ? `${s.docType==='return' ? 'برگشت از فروش' : 'فروش'} ${faDigits(saleNo(s))}` : ''; } if(t==='p'){ const p = invPurchase(id); return p ? `${p.docType==='return' ? 'برگشت از خرید' : 'خرید'} ${faDigits(p.docNo)}` : ''; } return ''; };
  /* حواله‌های خودکار: هر خرید / فروش (و برگشتشان) که کالای انباری دارد، خودش ورود یا خروج انبار است */
  const auto = [];
  invPurchasesInScope().filter(p=>p.key>=P.a && p.key<=P.b && inScope(p) && seeAny(stockEntity(p.docType==='return' ? 'out' : 'in'))).forEach(p=>{ const rows = invItemsOf(p.id).filter(i=>i.kind==='stock'); if(!rows.length) return;
    auto.push({ auto:'p', autoNo:p.docNo, kind: p.docType==='return' ? 'out' : 'in', k:p.key, year:p.year, month:p.month, day:p.day, whId:p.whId, rows, refText:`${p.docType==='return' ? 'برگشت از خرید' : 'خرید'} ${faDigits(p.docNo)} `, open:`openInvPurchase(${p.id})`, srcId:p.id, no:p.docNo }); });
  SALES.forEach(s=>{ const k = finKey(s.year, s.month, s.day); if(k<P.a || k>P.b || !inScope(s) || !seeAny(stockEntity(s.docType==='return' ? 'in' : 'out'))) return; const rows = saleItemsFor(s.id).filter(i=>{ const pr = invProduct(i.productId); return pr && pr.isStock!==false; }); if(!rows.length) return;
    auto.push({ auto:'s', autoNo:saleNo(s), kind: s.docType==='return' ? 'in' : 'out', k, year:s.year, month:s.month, day:s.day, whId:s.warehouseId, rows, refText:`${s.docType==='return' ? 'برگشت از فروش' : 'فروش'} ${faDigits(saleNo(s))} `, open:`openSaleDetailModal(${s.id})`, srcId:s.id, no:+saleNo(s)||0 }); });
  const list = invDocs().map(d=>Object.assign(d, { k:finKey(d.year, d.month, d.day) })).filter(d=>d.k>=P.a && d.k<=P.b && seeAny(stockEntity(d.kind)) && inScope(d.rows[0])).concat(auto).sort((a,b)=>b.k-a.k || (b.docNo||b.no||0)-(a.docNo||a.no||0));
  const items = d => d.rows.map(r=>(invProduct(r.productId)||{}).name || r.productName || '').filter(Boolean).join('، ');
  const src = d => d.auto==='p' ? 'خرید' : d.auto==='s' ? 'فروش' : 'سند انبار';
  const cols = [
    { id:'no', label:'شماره', width:64, sort:d=>d.docNo||+d.autoNo||0, text:d=>d.docNo||d.autoNo||'', cell:d=>d.docNo ? `<span class="num">${faDigits(d.docNo)}</span>` : d.autoNo ? `<span class="num" title="شمارهٔ فاکتور مبدأ">${faDigits(d.autoNo)}</span>` : '—' },
    { id:'src', label:'منشأ', width:90, filter:'select', options:[['all','همه'],['doc','سند انبار'],['p','خرید و برگشت از خرید'],['s','فروش و برگشت از فروش']], match:(d,v)=>(d.auto||'doc')===v, text:src, cell:d=>src(d) },
    { id:'date', label:'تاریخ', width:96, sort:d=>d.k, text:d=>fmtDateShort(d.day, d.month, d.year), cell:d=>`<span class="num">${fmtDateShort(d.day, d.month, d.year)}</span>` },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'], ...Object.entries(INV_KINDS).filter(([k])=>k!=='adjust' || INV.adjust.some(a=>a.kind==='adjust'))], match:(d,v)=>d.kind===v, sort:d=>d.kind, text:d=>INV_KINDS[d.kind], cell:d=>stPill(INV_KINDS[d.kind], INV_MOVE_TONE[d.kind]) },
    { id:'wh', label:'انبار', filter:true, text:d=>whName(d.whId), cell:d=>d.kind==='transfer' ? `${whName(d.whId)} ← ${whName(d.toWhId)}` : whName(d.whId) },
    { id:'reason', label:'علت', width:90, text:d=>d.kind==='out' ? (INV_REASONS[d.reason]||'') : '', cell:d=>d.kind==='out' ? (INV_REASONS[d.reason]||'—') : '' },
    { id:'ref', label:'فاکتور مرتبط', width:150, keepDigits:true, text:d=>d.auto ? d.refText : refLabel(d.refDoc), cell:d=>{ const t = d.auto ? d.refText : refLabel(d.refDoc); if(!t) return '—'; const [rt, rid] = String(d.refDoc||'').split(':'), js = d.auto ? d.open : (rt==='s' ? `openSaleDetailModal(${rid})` : rt==='p' ? `openInvPurchase(${rid})` : ''); return js ? `<a class="cust-link" style="white-space:nowrap" onclick="event.stopPropagation();${js}">${t}</a>` : t; } },
    { id:'items', label:'اقلام', align:'right', ellipsis:true, keepDigits:true, filter:true, text:items, cell:d=>items(d)||'—' },
    { id:'n', label:'تعداد ردیف', width:80, sort:d=>d.rows.length, text:d=>d.rows.length, cell:d=>fmtNum(d.rows.length) },
  ];
  return pageShell({ title:'سند انبار', tableKey:'invDocs', tools:`${dateFilterDropdownHtml('inv')}${dtToolsHtml('invDocs', cols)}${invMoveKinds().length ? `<button class="btn" onclick="addMenuOpen(event,'stock')">+ سند انبار</button>` : ''}`,
    body:`${invNotes()}${dentikTable('invDocs', { cols, list, select:true, emptyText:'در این دوره سند انباری ثبت نشده', rowClick:d=>d.auto ? `openInvAutoDoc('${d.auto}',${d.srcId})` : `openInvMove('${d.key}')`, rowKey:d=>d.auto ? d.auto + d.srcId : d.key })}
    <div class="tf-note">هر فاکتور خرید و فروش (و برگشتشان) که کالای انباری دارد، خودش حوالهٔ ورود یا خروج است و اینجا با «خودکار» می‌آید؛ با زدن رویش سند انبار آن (و از آنجا فاکتور) باز می‌شود. ورود و خروج بدون فاکتور، انتقال و انبارگردانی با «+ حواله».</div>` });
}

/* ---- «+» فروش و خرید: منوی کوچک (فاکتور / برگشت) و انتخاب فاکتور اصلیِ برگشت ---- */
const ADD_MENUS = {
  sale: ()=>[['فاکتور فروش', 'openSaleModal()'], ['برگشت از فروش', "openRetPick('sale')"]],
  purchase: ()=>[['فاکتور خرید', "openInvPurchase('new')"], ['برگشت از خرید', "openRetPick('purchase')"]],
  /* سند انبار: ورود، خروج، انتقال بین انبارها، انبارگردانی، موجودی اول دوره */
  stock: ()=>{ const k = invMoveKinds(), L = [['in','ورود به انبار'],['out','خروج از انبار'],['transfer','انتقال بین انبارها'],['count','انبارگردانی'],['opening','موجودی اول دوره']];
    const out = L.filter(([x])=>k.includes(x)).map(([x, l])=>[l, `openInvMove('new','${x}')`]);
    if(!k.includes('transfer') && perm('stockTransfer.create')) out.splice(2, 0, ['انتقال بین انبارها', "showToast('برای انتقال، اول انبار دوم را در «انبار › انبار» تعریف کنید')"]);
    return out; },
};
function addMenuOpen(ev, key){
  ev.stopPropagation();
  const items = ADD_MENUS[key]();
  document.querySelectorAll('.add-menu-pop').forEach(e=>e.remove());
  const b = ev.currentTarget.getBoundingClientRect(), m = document.createElement('div');
  m.className = 'row-menu-panel add-menu-pop';
  m.style.cssText = `position:fixed;top:${Math.round(b.bottom+6)}px;left:${Math.round(b.left)}px;z-index:1500;min-width:170px`;
  m.innerHTML = items.map(([label, js])=>`<button type="button" class="row-menu-item" onclick="document.querySelectorAll('.add-menu-pop').forEach(e=>e.remove());${js}">${label}</button>`).join('');
  document.body.appendChild(m);
  setTimeout(()=>document.addEventListener('click', function off(){ m.remove(); document.removeEventListener('click', off); }), 0);
}
function openRetPick(kind){ state.retPick = kind; render(); setTimeout(()=>{ const i = document.getElementById('retpick-q'); if(i) i.focus(); }, 0); }
function closeRetPick(){ state.retPick = null; render(); }
function retPickFilter(el){
  const q = toLatinDigits(el.value.trim().toLowerCase());
  document.querySelectorAll('#retpick-list .retpick-row').forEach(r=>{ r.style.display = !q || r.dataset.q.includes(q) ? '' : 'none'; });
}
function retPickGo(id){
  const kind = state.retPick; state.retPick = null;
  if(!id){ /* برگشت مستقل، بدون فاکتور مرتبط */
    if(kind==='sale') openSaleModal(null, null, false, { docType:'return' }); else openInvPurchase('new', { docType:'return' });
    return;
  }
  if(kind==='sale') startSaleReturn(id); else startPurchaseReturn(id);
}
/* فاکتور اصلی برگشت: جدیدترین‌ها اول، جست‌وجو با نام، شماره یا کالا */
function retPickHtml(){
  const kind = state.retPick; if(!kind) return '';
  const rows = kind==='sale'
    ? SALES.filter(s=>s.docType==='invoice').map(s=>({ id:s.id, k:finKey(s.year, s.month, s.day), no:saleNo(s), date:fmtDateShort(s.day, s.month, s.year), party:s.customerName||'', items:saleItemsFor(s.id).map(i=>i.productName).filter(Boolean).join('، '), total:saleTotal(s.id) }))
    : invPurchasesInScope().filter(p=>p.docType!=='return').map(p=>({ id:p.id, k:p.key, no:p.docNo, date:fmtDateShort(p.day, p.month, p.year), party:invSupplierName(p), items:invItemsOf(p.id).map(i=> i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : ((finCat(i.catId)||{}).name||'هزینه')).join('، '), total:invPurchaseTotal(p.id) }));
  rows.sort((a, b)=>b.k-a.k || b.id-a.id);
  const qa = x => String(x).replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return stdFormHtml({ entity: kind==='sale' ? 'برگشت از فروش' : 'برگشت از خرید', isEdit:false, width:560, noPrint:true, onSave:null, onClose:'closeRetPick', body:`
    <button type="button" class="btn secondary" style="width:100%;margin-bottom:12px" onclick="retPickGo(0)">برگشت بدون فاکتور مرتبط (مستقل)</button>
    <div class="field"><label>${kind==='sale' ? 'فاکتور فروشی که برمی‌گردد (اختیاری)' : 'فاکتور خریدی که برمی‌گردد (اختیاری)'}</label>
      <input id="retpick-q" autocomplete="off" placeholder="نام ${kind==='sale' ? 'مشتری' : 'تأمین‌کننده'}، شماره یا کالا…" oninput="retPickFilter(this)"/></div>
    <div id="retpick-list" class="retpick-list">${rows.map(r=>`<button type="button" class="retpick-row" data-q="${qa(toLatinDigits((r.party+' '+r.no+' '+r.items).toLowerCase()))}" onclick="retPickGo(${r.id})">
      <span class="num">${faDigits(r.no)}</span><span class="num">${r.date}</span><b>${qa(r.party||'—')}</b><i>${qa(r.items)}</i><span class="num">${fmtMoney(r.total)}</span></button>`).join('') || '<div class="tf-note">فاکتوری نیست</div>'}</div>
    <div class="de-hint">فرم برگشت با همان ${kind==='sale' ? 'مشتری' : 'تأمین‌کننده'} و ردیف‌های فاکتور باز می‌شود؛ تعداد هر ردیف را می‌توانید کم کنید.</div>` });
}
