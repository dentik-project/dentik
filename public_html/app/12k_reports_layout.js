/* ======================= چیدمان نهایی گزارش‌ها (بر اساس منو) =======================
   تب‌ها به ترتیب منو: کارها · شخص · ارتباط مشتری · بازاریابی · ارتباطات · فروش · خدمات · خرید · انبار · محصول · مالی · حسابداری · منابع انسانی.
   گزارش‌های هر تب به ترتیب اهمیت (داشبورد اول) و با نام کامل (مثلاً «به تفکیک کارشناس»). هر گزارش بالای جدولش کارت شاخص دارد؛
   گزارشی که خودش کارت ندارد، از جمع ستون‌های جدولش کارت می‌گیرد. «شخص» و «محصول» دو تب تازه‌اند (report.person / report.product، 0046). */
const RPT_LAYOUT = [
  ['perf', 'کارها', [['dash','داشبورد'], ['tasks','وضعیت تسک‌ها'], ['onTime','تسک‌های به‌موقع'], ['okr','پیشرفت اهداف'], ['runs','اجرای فرایندها'], ['bottleneck','گلوگاه فرایندها']]],
  ['person', 'شخص', [['newRepeat','مشتری جدید و تکراری'], ['rfm','ارزش مشتریان (RFM)'], ['clv','ارزش طول عمر مشتری'], ['cohort','ماندگاری مشتری (کوهورت)']]],
  ['crm', 'ارتباط مشتری', [['funnel','قیف فروش'], ['forecast','پیش‌بینی فروش'], ['stageConv','نرخ تبدیل مراحل'], ['lost','دلایل از دست رفتن فرصت'], ['speed','سرعت پیگیری لید'], ['surveys','نتایج نظرسنجی'], ['nps','روند رضایت (NPS)']]],
  ['mkt', 'بازاریابی', [['mkDash','داشبورد'], ['mkOverall','گزارش جامع بازاریابی'], ['mkCampaigns','بازده کمپین‌ها'], ['mkAds','بازده تبلیغات'], ['mkChannels','مشتری به تفکیک کانال جذب'], ['mkCostCat','هزینه به تفکیک دسته']]],
  ['site', 'ارتباطات', [['site','بازدید و فرم‌های سایت'], ['chat','عملکرد گفتگوی آنلاین'], ['siteLeads','فرصت‌ها و فروش سایت']]],
  ['sales', 'فروش', [['dash','داشبورد'], ['byProduct','به تفکیک کالا'], ['byExpert','به تفکیک کارشناس'], ['byCustomer','به تفکیک مشتری'], ['byInvoice','به تفکیک فاکتور'], ['discounts','تخفیف‌ها']]],
  ['services', 'خدمات', [['dash','داشبورد'], ['byProduct','به تفکیک خدمت'], ['byExpert','به تفکیک کارشناس'], ['byCustomer','به تفکیک مشتری'], ['byInvoice','به تفکیک فاکتور']]],
  ['purchase', 'خرید', [['dash','داشبورد'], ['purProduct','به تفکیک کالا'], ['purSupplier','به تفکیک تأمین‌کننده'], ['purInvoice','به تفکیک فاکتور'], ['purPrice','روند قیمت خرید']]],
  ['stock', 'انبار', [['dash','داشبورد'], ['stockAt','موجودی تعدادی'], ['stockValue','موجودی مبلغی'], ['stock','گردش کالا'], ['dio','سرعت گردش کالا'], ['reorder','نقطهٔ سفارش کالا'], ['dead','کالای راکد'], ['countDiff','مغایرت انبارگردانی'], ['stockWh','موجودی به تفکیک انبار']]],
  ['product', 'محصول', [['dash','داشبورد'], ['profit','سود به تفکیک کالا'], ['marginCat','سود به تفکیک دسته'], ['svcProfit','سود خدمات'], ['abc','تحلیل ABC کالا']]],
  ['treasury', 'مالی', [['dash','داشبورد'], ['debtors','گردش اشخاص'], ['pettyRep','تنخواه'], ['expenses','گردش هزینه‌ها'], ['cash','گردش حساب'], ['forecast','پیش‌بینی نقدینگی'], ['budget','بودجه در برابر عملکرد'], ['budgetVar','انحراف بودجه'], ['units','مرکز هزینه'], ['wcTurn','گردش سرمایه']]],
  ['statements', 'حسابداری', [['dash','داشبورد'], ['pl','سود و زیان'], ['balance','ترازنامه'], ['trial','تراز آزمایشی'], ['accounts','دفتر کل'], ['journal','دفتر روزنامه'], ['accReview','مرور حساب'], ['cashStmt','جریان وجوه نقد'], ['ratios','نسبت مالی'], ['breakEven','سر به سر'], ['vat','ارزش افزوده'], ['incomeTax','مالیات بر عملکرد']]],
  ['hr', 'منابع انسانی', [['dash','داشبورد'], ['attendance','حضور و غیاب'], ['absence','غیبت و تأخیر'], ['leaves','مرخصی'], ['leaveBal','مانده مرخصی'], ['payroll','حقوق و دستمزد'], ['staffCost','هزینهٔ نیروی انسانی'], ['bonus','پاداش']]],
];
/* کارت شاخص برای گزارشی که خودش کارت ندارد: تعداد ردیف و جمع ستون‌های جدول (تا چهار کارت) */
function rptAutoKpis(html){
  if(typeof html!=='string' || html.indexOf('db-kpis')>=0 || html.indexOf('data-nokpi')>=0 || html.indexOf('dt-wrap')<0) return html;
  const t = document.createElement('template'); t.innerHTML = html;
  const wrap = t.content.querySelector('.dt-wrap'); if(!wrap) return html;
  let anchor = wrap; while(anchor.previousElementSibling && anchor.previousElementSibling.classList.contains('rpt-seg')) anchor = anchor.previousElementSibling;   /* کارت‌ها بالای نوار حالت */
  const tiles = [];
  const cnt = wrap.querySelector('.dt-count'); if(cnt && cnt.textContent.trim()) tiles.push(dbKpi('تعداد ردیف', cnt.textContent.trim(), ''));
  wrap.querySelectorAll('tfoot td[data-l]').forEach(td=>{ const l = (td.getAttribute('data-l')||'').replace(/^جمع\s+/, ''), v = td.textContent.trim();
    if(l && v && v!=='—' && tiles.length<4) tiles.push(dbKpi(l, v, 'جمع')); });
  if(tiles.length<2) return html;
  const box = document.createElement('div'); box.innerHTML = rptKpis(tiles);
  anchor.parentNode.insertBefore(box.firstChild, anchor);
  return t.innerHTML;
}
(function(){
  /* همهٔ گزارش‌های فعلی با شرط تب قبلی‌شان (فقط شرط داده، مثل «همهٔ واحدها» در مالی — نه دسترسی تب) */
  const tabGate = {}; (typeof RPT_TABS!=='undefined' ? RPT_TABS : []).forEach(([id, , , gate])=>{ if(gate) tabGate[id] = gate; });
  const pool = {};
  Object.keys(RPT_GROUPS).forEach(g=>(RPT_GROUPS[g].items||[]).forEach(it=>{ const k = g + ':' + it[0]; pool[k] = { it, gate:tabGate[g] || null }; if(!pool['*:' + it[0]]) pool['*:' + it[0]] = pool[k]; }));
  Object.keys(RPT_ITEM).forEach(id=>{ if(!pool['*:' + id]) pool['*:' + id] = { it:RPT_ITEM[id], gate:id==='pettyRep' ? null : finRpt }; });
  const pick = (g, id) => pool[g + ':' + id] || (id==='dash' && g==='services' ? { it:['dash','داشبورد', ()=>true, RPT_DASH.sales], gate:null } : null) || (id!=='dash' ? pool['*:' + id] : null);
  const oldTabs = {}; DOMAINS.reports.tabs.forEach(t=>{ oldTabs[t[0]] = t; });
  const groups = {};
  RPT_LAYOUT.forEach(([g, , list])=>{
    const items = [];
    list.forEach(([id, label])=>{ const p = pick(g, id); if(!p) return;
      const [, , ok, fn, keep] = p.it, gate = p.gate;
      items.push([id, label, gate ? ()=>gate() && ok() : ok, ()=>rptAutoKpis(fn()), keep]); });
    groups[g] = { key: (RPT_GROUPS[g] && RPT_GROUPS[g].key) || 'rep' + g[0].toUpperCase() + g.slice(1) + 'Tab', items };
  });
  Object.assign(RPT_GROUPS, groups);
  const finTab = g => g==='treasury' || g==='statements';
  DOMAINS.reports.tabs = RPT_LAYOUT.map(([g, label])=>{
    const o = oldTabs[g];
    const vis = ()=>perm('report.' + g) && RPT_GROUPS[g].items.some(it=>it[2]());
    const page = o ? o[4] : ()=>{ invEnsure(); if(canFin()) finEnsure(); if(!MK.loaded) loadMkData().then(render); return pageRptGroup(g); };
    return [g, label, finTab(g) && o ? ()=>o[2]() || (g==='treasury' && perm('petty.view')) : vis, o ? o[3] : (g==='person' ? 'marketingLab' : 'purchasing'), page];
  });
})();
