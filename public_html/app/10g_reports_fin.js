/* ======================= گزارش‌های مالی تکمیلی =======================
   سود و زیان استاندارد (فروش › بهای تمام‌شده › سود ناخالص › هزینه‌های عملیاتی › سود عملیاتی › غیرعملیاتی › مالیات › سود خالص)،
   سرعت گردش سرمایه (فروش خالص ÷ میانگین سرمایهٔ جاری = نقد و بانک + موجودی کالا) و مالیات بر عملکرد (برآوردی). */
const rptTaxRate = () => { const v = FIN.settings && FIN.settings.incomeTaxRate; return v===undefined || v==='' ? 25 : +v||0; };
const RPT_PL_SECTIONS = [
  ['rev', 'درآمد عملیاتی (فروش خالص)', /^4[0-8]/, 1],
  ['cogs', 'بهای تمام‌شدهٔ کالای فروش‌رفته', /^5110/, -1],
  ['opex', 'هزینه‌های عملیاتی', /^6/, -1],
  ['other', 'سایر درآمدها و هزینه‌های غیرعملیاتی', /^(49|[7-9])/, 1],
];
/* بهای تمام‌شدهٔ اقلام فروشی که سند حسابداریِ بهای تمام‌شده ندارند: فاکتور قدیمی (legacy) و فروش بدون حواله. کالای بدون سابقهٔ خرید بهای صفر دارد. */
function rptExtraCogs(a, b){
  const { cogs, st } = invCompute(); let total = 0;
  SALE_ITEMS.forEach(si=>{
    const s = saleById(si.saleId); if(!s || s.docType==='proforma' || s.warranty) return;
    const k = finKey(s.year, s.month, s.day); if(k<a || k>b) return;
    if(!s.legacy && cogs[si.id]!==undefined) return;   /* در دفتر ثبت شده */
    const pr = invProductForItem(si); if(!pr || pr.isStock===false) return;
    total += cogs[si.id]!==undefined ? cogs[si.id] : Math.round((+si.qty||0) * ((st[+pr.id]||{}).unit||0));
  });
  return total;
}
/* گردش حساب‌های موقت در یک بازه: { 'code|name': { code, name, v } } با v = بستانکار − بدهکار */
function rptPlFlows(a, b, unit){
  const by = {};
  rptLedger().lines.forEach(l=>{ const k = l.entry.key, code = String(l.code); if(k<a || k>b || !/^[4-9]/.test(code)) return; if(unit && (l.unitId||0)!==unit) return;
    const id = code+'|'+l.name, r = by[id] || (by[id] = { code, name:l.name, v:0 }); r.v += l.credit - l.debit; });
  /* بهای تمام‌شدهٔ فروش‌هایی که در دفتر سندِ بهای تمام‌شده ندارند (فاکتورهای نرم‌افزار قبلی، فروش بدون حواله انبار) — همان محاسبهٔ گزارش «فروش به تفکیک کالا» */
  if(!unit){ const x = rptExtraCogs(a, b); if(x){ const id = RPT_ACC.cogs[0] + '|' + RPT_ACC.cogs[1], r = by[id] || (by[id] = { code:RPT_ACC.cogs[0], name:RPT_ACC.cogs[1], v:0 }); r.v -= x; } }
  return by;
}
/* بخش هر حساب در سود و زیان: بهای تمام‌شده = فقط ۵۱۱۰ (کالای فروش‌رفته) و «خرید خدمات» (بهای خدماتی که فروخته می‌شود)؛ بقیهٔ ۵ و ۶ هزینهٔ عملیاتی */
function rptPlSecOf(r){
  const code = String(r.code), name = String(r.name||'');
  if(/^5110/.test(code) || /^خرید خدمات/.test(name)) return 'cogs';
  if(/^5/.test(code)) return 'stockadj';   /* کسری و اضافات انبار، مصرف داخلی، نمونه و خرید کالا: هزینهٔ دورهٔ فروش نیستند؛ زیر جدول جدا نشان داده می‌شوند */
  const hit = RPT_PL_SECTIONS.find(([id, , re])=>id!=='cogs' && re.test(code));
  return hit ? hit[0] : null;
}
function rptPlCompute(a, b, unit){
  const F = rptPlFlows(a, b, unit), sec = { rev:0, cogs:0, opex:0, other:0, stockadj:0 };
  Object.values(F).forEach(r=>{ const id = rptPlSecOf(r); if(id) sec[id] += r.v; });
  const rev = sec.rev, cogs = -sec.cogs, gross = rev - cogs, opex = -sec.opex, op = gross - opex, pbt = op + sec.other;
  const tax = pbt > 0 ? Math.round(pbt * rptTaxRate() / 100) : 0;
  return { F, rev, cogs, gross, opex, op, other:sec.other, stockadj:-sec.stockadj, pbt, tax, net:pbt - tax };
}
function rptPlHtml(){
  const P = rptPeriod(), unit = finScopeUnit(), modes = [['period','کل دوره'],['month','ماهانه']], monthly = rptMode('rptPlMode', modes)==='month';
  const y = Math.floor(P.a/10000) || parseFa(getCurrentPersianYMD().year);
  const spans = monthly ? MONTHS.map((m, i)=>({ label:m, a:y*10000 + (i+1)*100, b:y*10000 + (i+1)*100 + 99 })).concat([{ label:`جمع ${faDigits(y)}`, a:y*10000, b:y*10000 + 9999, sum:true }])
    : [{ label:'مبلغ', a:P.a, b:P.b }];
  const C = spans.map(sp=>rptPlCompute(sp.a, sp.b, unit));
  const n = x => `<span class="num ${x<0?'fin-a-payment':''}">${x<0?'(' : ''}${fmtMoney(Math.abs(Math.round(x)))}${x<0?')':''}</span>`;
  const pctCol = !monthly, revP = C[0].rev;
  const pct = v => pctCol ? `<td class="fin-dim">${revP && Math.round(v) ? rptPct(v, revP) : '—'}</td>` : '';
  const row = (label, vals, cls, child) => `<tr class="${cls||''}"><td class="fin-bt-name ${child?'fin-child':''}">${label}</td>${vals.map(v=>`<td>${n(v)}</td>`).join('')}${pct(vals[0])}</tr>`;
  const leaves = (re, sign) => { const keys = {}; C.forEach(c=>Object.values(c.F).forEach(r=>{ if(re.test(r.code)) keys[r.code+'|'+r.name] = r; }));
    return Object.values(keys).sort((a, b)=>a.code.localeCompare(b.code)).map(r=>row(`<span class="fin-dim num">${faDigits(r.code)}</span> ${r.name}`, C.map(c=>sign*((c.F[r.code+'|'+r.name]||{}).v||0)), '', true)).join(''); };
  const grp = t => `<tr class="fin-bt-group"><td class="fin-bt-name" colspan="${spans.length + 1 + (pctCol?1:0)}">${t}</td></tr>`;
  const body = `
    ${grp('درآمد عملیاتی')}${leaves(/^4[0-8]/, 1)}${row('جمع فروش خالص', C.map(c=>c.rev), 'fin-bt-tot')}
    ${grp('بهای تمام‌شده')}${leaves(/^5110/, -1)}${row('جمع بهای تمام‌شده', C.map(c=>c.cogs), 'fin-bt-tot')}
    ${row('سود (زیان) ناخالص', C.map(c=>c.gross), 'fin-bt-net')}
    ${grp('هزینه‌های عملیاتی')}${leaves(/^6/, -1)}${row('جمع هزینه‌های عملیاتی', C.map(c=>c.opex), 'fin-bt-tot')}
    ${row('سود (زیان) عملیاتی', C.map(c=>c.op), 'fin-bt-net')}
    ${C.some(c=>Math.round(c.other)) || Object.values(C[0].F).some(r=>/^(49|[7-9])/.test(r.code)) ? `${grp('درآمدها و هزینه‌های غیرعملیاتی')}${leaves(/^(49|[7-9])/, 1)}${row('خالص غیرعملیاتی', C.map(c=>c.other), 'fin-bt-tot')}` : ''}
    ${row('سود (زیان) قبل از مالیات', C.map(c=>c.pbt), 'fin-bt-tot')}
    ${row(`مالیات بر عملکرد (برآورد ${faDigits(rptTaxRate())}٪)`, C.map(c=>c.tax))}
    ${row('سود (زیان) خالص', C.map(c=>c.net), 'fin-bt-net')}`;
  const c0 = monthly ? C[C.length-1] : C[0];
  return rptShell('سود و زیان', `${rptKpis([dbKpi('فروش خالص', fmtToman(c0.rev), ''), dbKpi('سود ناخالص', fmtToman(c0.gross), `حاشیه ${rptPct(c0.gross, c0.rev)}`), dbKpi('سود عملیاتی', fmtToman(c0.op), rptPct(c0.op, c0.rev)), dbKpi('سود خالص', fmtToman(c0.net), rptPct(c0.net, c0.rev))])}
    <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt"><thead><tr><th class="fin-bt-name">${monthly ? faDigits(y) : 'شرح'}</th>${spans.map(s=>`<th>${s.label}</th>`).join('')}${pctCol ? '<th>درصد از فروش</th>' : ''}</tr></thead><tbody>${body}</tbody></table></div>
    ${rptNote('از دفتر کل (تعهدی): فروش پس از تخفیف و بدون مالیات، منهای برگشت از فروش؛ بهای تمام‌شده به روش میانگین موزون؛ هزینه‌ها شامل پرداخت‌ها، خریدهای هزینه‌ای، حقوق و اسناد دستی. مالیات بر عملکرد برآوردی است و نرخش در «هزینه‌ها › مالیات بر عملکرد» تنظیم می‌شود. اعداد داخل پرانتز منفی‌اند.')}`,
    `${finUnitPicker()}${rptModeHtml('rptPlMode', modes)}`);
}

/* ---- سرعت گردش سرمایه: فروش خالص سال ÷ میانگین سرمایهٔ جاری (نقد و بانک + موجودی کالا) ---- */
function rptWcTurnHtml(){
  const y = rptYear('rptWcYear'), yk = parseFa(y);
  const bal = (k, code) => rptAccounts(0, k).filter(r=>String(r.code)===code).reduce((s, r)=>s + r.close, 0);
  const startK = yk*10000 + 100;   /* پیش از ۱ فروردین */
  const open = { cash:bal(startK - 1, RPT_ACC.cash[0]), stock:bal(startK - 1, RPT_ACC.stock[0]) };
  const rows = MONTHS.map((m, i)=>{ const a = yk*10000 + (i+1)*100, b = a + 99, F = rptPlFlows(a, b, 0);
    const sales = Object.values(F).filter(r=>/^4[0-8]/.test(r.code)).reduce((s, r)=>s + r.v, 0);
    const cash = bal(b, RPT_ACC.cash[0]), stock = bal(b, RPT_ACC.stock[0]);
    return { m, i, sales, cash, stock, wc:cash + stock }; });
  const t = getCurrentPersianYMD(), lastM = parseFa(t.year)===yk ? MONTHS.indexOf(t.month) : 11;
  const R = rows.filter(r=>r.i<=lastM), sales = rptSum(R, r=>r.sales);
  const avgWc = R.length ? (open.cash + open.stock + rptSum(R, r=>r.wc)) / (R.length + 1) : 0;
  const months = R.length || 1, annual = sales * 12 / months;
  const turn = avgWc > 0 ? annual / avgWc : null, days = turn ? 365 / turn : null;
  const cols = [
    { id:'m', label:'ماه', align:'right', strong:true, sort:r=>r.i, text:r=>r.m, cell:r=>r.m },
    rptMoneyCol('sales', 'فروش خالص ماه', r=>r.sales),
    { id:'cash', label:'نقد و بانک (پایان ماه)', sort:r=>r.cash, text:r=>Math.round(r.cash), cell:r=>rptMoney(r.cash) },
    { id:'stock', label:'موجودی کالا (پایان ماه)', sort:r=>r.stock, text:r=>Math.round(r.stock), cell:r=>rptMoney(r.stock) },
    { id:'wc', label:'سرمایهٔ جاری', sort:r=>r.wc, text:r=>Math.round(r.wc), cell:r=>rptMoney(r.wc), total:()=>`<span class="fin-dim">میانگین</span> ${rptMoney(avgWc)}` },
    { id:'turn', label:'گردش سالانه (به نرخ همان ماه)', sort:r=>r.wc ? r.sales*12/r.wc : 0, text:r=>r.wc>0 ? Math.round(r.sales*12/r.wc*10)/10 : '', cell:r=>r.wc>0 ? `${(Math.round(r.sales*12/r.wc*10)/10).toLocaleString('fa-IR')} بار` : '—',
      total:()=> turn===null ? '—' : `<b>${(Math.round(turn*10)/10).toLocaleString('fa-IR')} بار در سال</b> <span class="fin-dim">(هر ${fmtNum(days)} روز)</span>` },
  ];
  return pageShell({ title:'گردش سرمایه', tools:rptYearPick('rptWcYear'), body:`${rptKpis([dbKpi('سرعت گردش سرمایه', turn===null ? '—' : `${(Math.round(turn*10)/10).toLocaleString('fa-IR')} بار در سال`, days===null ? '' : `هر ${fmtNum(days)} روز یک دور`),
      dbKpi('میانگین سرمایهٔ جاری', fmtToman(avgWc), 'نقد و بانک + موجودی کالا'), dbKpi(`فروش خالص ${y}`, fmtToman(sales), months<12 ? `${fmtNum(months)} ماه — سالانه ${fmtToman(annual)}` : ''),
      dbKpi('سرمایهٔ جاری اول سال', fmtToman(open.cash + open.stock), '')])}
    ${dentikTable('rptWcTurn', { cols, list:rows.filter(r=>r.i<=lastM), totals:true, paging:false, emptyText:'' })}
    ${rptNote('سرعت گردش سرمایه = فروش خالص سالانه ÷ میانگین سرمایهٔ جاری. سرمایهٔ جاری = موجودی نقد و بانک + موجودی کالا (به بهای تمام‌شده)؛ میانگین از ماندهٔ اول سال و پایان هر ماه. برای سال جاری، فروش ماه‌های گذشته به سالانه تبدیل می‌شود. عدد بزرگ‌تر یعنی سرمایه سریع‌تر به فروش تبدیل می‌شود.')}` });
}

/* ---- مالیات بر عملکرد (برآوردی): سود قبل از مالیات سال × نرخ ---- */
function rptIncomeTaxHtml(){
  const y = rptYear('rptItYear'), yk = parseFa(y), rate = rptTaxRate();
  let cum = 0;
  const rows = MONTHS.map((m, i)=>{ const a = yk*10000 + (i+1)*100, c = rptPlCompute(a, a + 99, 0); cum += c.pbt; return { m, i, rev:c.rev, gross:c.gross, opex:c.opex, pbt:c.pbt, cum, tax:Math.max(0, Math.round(cum * rate / 100)) }; });
  const year = rptPlCompute(yk*10000, yk*10000 + 9999, 0);
  const cols = [
    { id:'m', label:'ماه', align:'right', strong:true, sort:r=>r.i, text:r=>r.m, cell:r=>r.m },
    rptMoneyCol('rev', 'فروش خالص', r=>r.rev), rptMoneyCol('gross', 'سود ناخالص', r=>r.gross), rptMoneyCol('opex', 'هزینه‌های عملیاتی', r=>r.opex), rptMoneyCol('pbt', 'سود قبل از مالیات', r=>r.pbt),
    { id:'cum', label:'سود انباشتهٔ سال', sort:r=>r.cum, text:r=>Math.round(r.cum), cell:r=>rptMoney(r.cum), total:()=>rptMoney(year.pbt) },
    { id:'tax', label:'مالیات برآوردی تا این ماه', sort:r=>r.tax, text:r=>r.tax, cell:r=>rptMoney(r.tax), total:()=>`<b>${rptMoney(year.tax)}</b>` },
  ];
  const ed = perm('finSettings.edit');
  const rateTool = ed ? `<label class="pg-ctl dt-right" style="gap:6px">نرخ ٪<input class="num" style="width:48px;border:0;background:transparent" value="${faDigits(rate)}" onchange="finSaveSettings({ incomeTaxRate: toLatinDigits(this.value).replace(/[^0-9.]/g,'') })"/></label>` : '';
  return pageShell({ title:'مالیات بر عملکرد', tools:`${rptYearPick('rptItYear')}${rateTool}`, body:`${rptModeSegHtml()}${rptKpis([dbKpi('سود قبل از مالیات', fmtToman(year.pbt), `سال ${y}`), dbKpi('مالیات برآوردی', fmtToman(year.tax), `نرخ ${faDigits(rate)}٪`), dbKpi('سود پس از مالیات', fmtToman(year.net), '')])}
    ${dentikTable('rptIncomeTax', { cols, list:rows, totals:true, paging:false, emptyText:'' })}
    ${rptNote('برآورد مالیات بر عملکرد از سود قبل از مالیات دفاتر همین نرم‌افزار (نرخ پیش‌فرض ۲۵٪ مالیات شرکت‌ها؛ قابل تغییر). معافیت‌ها، هزینه‌های غیرقابل‌قبول و تعدیلات مالیاتی در نظر گرفته نشده‌اند.')}` });
}
DT_RIGHT_SELECTS.push('rptWcYear', 'rptItYear');

/* ترتیب تب‌های گزارش (تب منابع انسانی را 10f_hr اضافه کرده) */
(function(){
  const order = ['perf','crm','site','mkt','sales','services','purchase','stock','treasury','statements','hr'];
  DOMAINS.reports.tabs.sort((a, b)=>{ const i = order.indexOf(a[0]), j = order.indexOf(b[0]); return (i<0 ? 99 : i) - (j<0 ? 99 : j); });
})();
