/* ======================= سود کالا › گارانتی: هزینهٔ گارانتی به تفکیک کالا و شخص =======================
   هر ردیف «مشمول گارانتی» فاکتور خدمات یک ردیف این گزارش است. در دفتر کل، هزینه فقط یک تفصیلی دارد (شخص تعمیرکار)؛ بعد «کالا» از خود ردیف فاکتور می‌آید
   (بُعد تحلیلی)، پس هر دو از همان سند قابل گزارش‌اند و لازم نیست یک سند دو تفصیلی بگیرد. */
function rptWarrantyCostHtml(){
  const P = rptPeriod(), { cogs } = invCompute(), rows = [];
  SALE_ITEMS.forEach(si=>{
    if(!si.warrantyCover) return;
    const s = saleById(si.saleId); if(!s || s.docType!=='invoice' || s.legacy) return;
    const k = finKey(s.year, s.month, s.day); if(k<P.a || k>P.b) return;
    const pr = si.productId ? invProduct(si.productId) : null, value = Math.max(0, Math.round((+si.price||0) * Math.abs(+si.qty||0)) - Math.abs(+si.discount||0));
    rows.push({ si, s, k, name:(pr||{}).name || si.productName || '—', qty:Math.abs(+si.qty||0), value, cost:saleCoverRowCost(si, cogs), cat:(pr||{}).category || '', person: s.warrantyPerson ? (personLabel(custById(s.warrantyPerson)) || '—') : '—' });
  });
  const cols = [
    { id:'date', label:'تاریخ', sort:r=>r.k, text:r=>rptDate(r.k), cell:r=>`<span class="num">${rptDate(r.k)}</span>` },
    { id:'inv', label:'فاکتور', keepDigits:true, text:r=>faDigits(saleNo(r.s)), cell:r=>`<span class="num">${faDigits(saleNo(r.s))}</span>` },
    { id:'cust', label:'مشتری', align:'right', filter:true, text:r=>r.s.customerName||'', cell:r=>r.s.customerName||'—' },
    rptCatCol(r=>({ category:r.cat })),
    { id:'name', label:'کالا / خدمت', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'person', label:'شخص (تعمیرکار)', align:'right', filter:true, text:r=>r.person, cell:r=>r.person },
    rptQtyCol('qty', 'تعداد', r=>r.qty), rptMoneyCol('value', 'ارزش فروش (نگرفته‌شده)', r=>r.value), rptMoneyCol('cost', 'هزینه (بهای تمام‌شده)', r=>r.cost),
  ];
  return rptShell('سود کالا — گارانتی', `${dentikTable('rptWarrantyCost', { cols, list:rows, totals:true, emptyText:'در این بازه ردیف مشمول گارانتی نیست', rowClick:r=>`openSaleModal(null, ${r.s.id})` })}
    ${rptNote('ارزش فروش = مبلغی که اگر گارانتی نبود از مشتری گرفته می‌شد (در فاکتور صفر است). هزینه = بهای تمام‌شدهٔ ردیف: کالای انباری به بهای انبار، خدمت به قیمت خرید محصول؛ همین مبلغ در دفتر کل روی «هزینه گارانتی» با تفصیلی شخص می‌نشیند.')}`);
}
if(typeof RPT_ITEM!=='undefined') RPT_ITEM.warranty = ['warranty', 'هزینه گارانتی', ()=>true, rptWarrantyCostHtml];
