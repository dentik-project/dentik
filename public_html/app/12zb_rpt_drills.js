/* ======================= ریز ردیف‌های گزارش‌های سود (کلیک روی ردیف) =======================
   • سود و زیان کالا / ABC / حاشیهٔ سود دسته: روی هر ردیف، فاکتورهای فروش همان کالا یا دسته در همان بازه
   • سود و زیان (درختی): «بهای تمام‌شدهٔ کالای فروش‌رفته» ← فاکتورهای خرید کالا؛ «خرید خدمات» ← فاکتورهای خریدِ دارای هزینهٔ خدمات */
function rptSlGo(kind, val, title){ state.rptDrill = { rep:'sl', kind, val, title }; render(); }
function rptSalesLinesDrillHtml(){
  const d = state.rptDrill, P = rptPeriod();
  const lines = rptSaleLines(P.a, P.b).filter(l=>d.kind==='c' ? (rptCatOf(l.pname) || 'بدون دسته')===d.val : l.pkey===d.val);
  const cols = [
    { id:'no', label:'شماره', sort:l=>+saleNo(l.s), text:l=>String(saleNo(l.s)), cell:l=>`<span class="num">${faDigits(saleNo(l.s))}</span>` },
    { id:'date', label:'تاریخ', sort:l=>l.k, text:l=>rptDate(l.k), cell:l=>`<span class="num">${rptDate(l.k)}</span>` },
    { id:'cust', label:'مشتری', align:'right', strong:true, filter:true, sort:l=>l.s.customerName, text:l=>l.s.customerName||'', cell:l=>l.s.customerName||'—' },
    ...(d.kind==='c' ? [{ id:'prod', label:'کالا', align:'right', filter:true, keepDigits:true, text:l=>l.pname, cell:l=>l.pname }] : []),
    rptQtyCol('qty', 'تعداد', l=>l.qty), rptMoneyCol('net', 'فروش خالص', l=>l.net),
    ...(perm('product.cost') ? [rptMoneyCol('cost', 'بهای تمام‌شده', l=>l.cost), rptMoneyCol('gp', 'سود', l=>l.net - l.cost)] : []),
  ];
  return rptShell(d.title || 'ریز فروش', `${dentikTable('rptSalesDrill', { cols, list:lines.sort((a, b)=>b.k - a.k), totals:true, emptyText:'در این بازه فروشی نیست', rowClick:l=>`openSaleDetailModal(${l.s.id})` })}
    ${rptNote('فاکتورهای فروش این ' + (d.kind==='c' ? 'دسته' : 'کالا') + ' در بازهٔ انتخاب‌شدهٔ گزارش؛ روی هر ردیف بزنید تا فاکتور باز شود.')}`);
}
function rptPuGo(mode, title, name){ state.rptDrill = { rep:'pu', mode, title, name: name || '' }; render(); }
function rptPurchDrillHtml(){
  const d = state.rptDrill, P = rptPeriod(), svc = d.mode==='svc';
  const rows = [];
  (INV.purchases||[]).forEach(p=>{ if(p.key<P.a || p.key>P.b) return;
    const items = invItemsOf(p.id).filter(i=>svc ? i.kind==='expense' : i.kind==='stock'); if(!items.length) return;
    const amt = items.reduce((t, i)=>t + invLineNet(i), 0);
    rows.push({ p, amt, sign: p.docType==='return' ? -1 : 1, what: items.map(i=>svc ? ((finCat(i.catId)||{}).name || i.description || 'هزینه') : ((invProduct(i.productId)||{}).name || i.description || '')).filter(Boolean).slice(0, 3).join('، ') }); });
  const cols = [
    { id:'no', label:'شمارهٔ خرید', sort:r=>r.p.docNo, text:r=>String(r.p.docNo), cell:r=>`<span class="num">${faDigits(r.p.docNo)}</span>` },
    { id:'date', label:'تاریخ', sort:r=>r.p.key, text:r=>rptDate(r.p.key), cell:r=>`<span class="num">${rptDate(r.p.key)}</span>` },
    { id:'sup', label:'تأمین‌کننده', align:'right', strong:true, filter:true, sort:r=>invSupplierName(r.p), text:r=>invSupplierName(r.p), cell:r=>invSupplierName(r.p)||'—' },
    { id:'what', label:svc ? 'هزینه' : 'کالاها', align:'right', ellipsis:true, text:r=>r.what, cell:r=>mkEsc(r.what||'—') },
    rptMoneyCol('amt', svc ? 'مبلغ خدمات' : 'مبلغ کالا', r=>r.sign*r.amt),
  ];
  return rptShell(d.title || 'ریز خرید', `${dentikTable('rptPurchDrill', { cols, list:rows.sort((a, b)=>b.p.key - a.p.key), totals:true, emptyText:'در این بازه فاکتور خریدی نیست', rowClick:r=>`openInvPurchase(${r.p.id})` })}
    ${rptNote(svc ? 'فاکتورهای خرید دارای هزینهٔ خدمات در بازه (ردیف‌های هزینه)؛ پرداخت‌های ثبت‌شده با دستهٔ هزینهٔ همین حساب هم در «دفتر کل» همین حساب دیده می‌شود.' : 'فاکتورهای خرید کالا در بازه (ردیف‌های کالا). بهای تمام‌شدهٔ فروش‌رفته از فروش‌ها و بهای واحد کالا حساب می‌شود، نه از جمع خرید.')}`);
}
