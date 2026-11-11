/* ======================= چیدمان نهایی گزارش‌ها (بر اساس منو) =======================
   تب‌ها به ترتیب منو: کارها · شخص · ارتباط مشتری · بازاریابی · ارتباطات · فروش · خدمات · خرید · انبار · محصول · مالی · حسابداری · منابع انسانی.
   گزارش‌های هر تب به ترتیب اهمیت (داشبورد اول) و با نام کامل (مثلاً «به تفکیک کارشناس»). هر گزارش بالای جدولش کارت شاخص دارد؛
   گزارشی که خودش کارت ندارد، از جمع ستون‌های جدولش کارت می‌گیرد. «شخص» و «محصول» دو تب تازه‌اند (report.person / report.product، 0046). */
const RPT_LAYOUT = [
  ['perf', 'عملیات', [['dash','داشبورد'], ['tasks','گردش تسک‌ها'], ['onTime','تسک‌های به‌موقع'], ['referrals','ارجاع'], ['runs','گردش فرایندها'], ['bottleneck','گلوگاه فرایندها'], ['okr','گردش اهداف']]],
  ['mkt', 'بازاریابی', [['mkDash','داشبورد'], ['mkOverall','گردش بازاریابی'], ['mkCampaigns','بازده کمپین‌ها'], ['mkAds','بازده تبلیغات'], ['mkChannels','مشتری به تفکیک کانال جذب'], ['mkCostCat','هزینه به تفکیک دسته']]],
  ['site', 'ارتباط', [['site','گزارش سایت'], ['siteLeads','فرصت‌ها و فروش سایت'], ['chat','گردش چت بات']]],
  ['crm', 'فرصت', [['funnel','گردش فرصت‌ها'], ['forecast','پیش‌بینی فروش'], ['stageConv','نرخ تبدیل مراحل'], ['lost','دلایل از دست رفتن فرصت'], ['speed','سرعت پیگیری لید'], ['surveys','رضایت مشتری'], ['nps','روند رضایت (NPS)']]],
  ['purchase', 'خرید', [['dash','داشبورد'], ['purProduct','به تفکیک کالا'], ['purSupplier','به تفکیک تأمین‌کننده'], ['purInvoice','به تفکیک فاکتور'], ['purPrice','روند قیمت خرید']]],
  ['sales', 'فروش', [['dash','داشبورد'], ['byProduct','به تفکیک کالا'], ['byExpert','به تفکیک کارشناس'], ['byCustomer','به تفکیک مشتری'], ['byInvoice','به تفکیک فاکتور'], ['discounts','تخفیف‌ها']]],
  ['services', 'خدمات', [['dash','داشبورد'], ['byProduct','به تفکیک خدمت'], ['byExpert','به تفکیک کارشناس'], ['byCustomer','به تفکیک مشتری'], ['byInvoice','به تفکیک فاکتور'], ['stageChart','به تفکیک مراحل']]],
  ['treasury', 'مالی', [['dash','داشبورد'], ['debtors','گردش اشخاص'], ['cash','گردش حساب'], ['expenses','گردش هزینه'], ['wcTurn','گردش سرمایه'], ['pettyRep','گردش تنخواه'], ['budget','گردش بودجه'], ['forecast','پیش‌بینی نقدینگی']]],
  ['statements', 'حسابداری', [['dash','داشبورد'], ['pl','سود و زیان'], ['balance','ترازنامه'], ['trial','تراز آزمایشی'], ['journal','دفتر روزنامه'], ['accReview','دفتر کل'], ['cashStmt','جریان وجوه نقد'], ['ratios','نسبت مالی'], ['breakEven','سر به سر'], ['vat','ارزش افزوده'], ['incomeTax','مالیات بر عملکرد']]],
  ['hr', 'منابع انسانی', [['dash','داشبورد'], ['attendance','حضور و غیاب'], ['leaves','مرخصی'], ['payroll','حقوق و دستمزد'], ['staffCost','هزینهٔ نیروی انسانی'], ['bonus','پاداش']]],
  ['person', 'شخص', [['newRepeat','تحلیل مشتری'], ['rfm','ارزش مشتریان (RFM)'], ['clv','ارزش طول عمر مشتری'], ['cohort','ماندگاری مشتری (کوهورت)']]],
  ['stock', 'انبار', [['dash','داشبورد'], ['stockAt','موجودی تعدادی'], ['stockValue','موجودی مبلغی'], ['stockWh','موجودی به تفکیک انبار'], ['stock','گردش کالا'], ['cardex','کاردکس کالا'], ['dio','سرعت گردش کالا'], ['reorder','نقطهٔ سفارش کالا'], ['dead','کالای راکد'], ['countDiff','انبارگردانی']]],
  ['product', 'محصول', [['dash','داشبورد'], ['profit','سود به تفکیک کالا'], ['marginCat','سود به تفکیک دسته'], ['svcProfit','سود خدمات'], ['warranty','هزینه گارانتی'], ['abc','تحلیل ABC کالا']]],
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
/* دسترسی هر گزارش جدا (0072): کلید «rep<بخش>.<گزارش>»؛ نقشی که هیچ کلید rep* ندارد (مایگریشن هنوز اجرا نشده) مثل قبل با کلید کل بخش (report.<بخش>) همهٔ گزارش‌های آن را می‌بیند */
const rptKey = (g, id) => 'rep' + g[0].toUpperCase() + g.slice(1) + '.' + id;
let RPT_SPLIT_ON = null;
function rptPerm(g, id){
  if(!state.authUser) return false;
  if(state.authUser.roleId==='admin') return true;
  const ps = state.authUser.permissions || [];
  if(RPT_SPLIT_ON===null || RPT_SPLIT_ON!==ps.length){ RPT_SPLIT_ON = ps.length; RPT_HAS_REP = ps.some(k=>/^rep[A-Z]\w*\./.test(k)); }
  return RPT_HAS_REP ? perm(rptKey(g, id)) : true;
}
let RPT_HAS_REP = false;
/* خدمات › فرم‌ها به تفکیک مراحل: سهم هر مرحلهٔ جاری از کل فرم‌های خدمات (دونات + ستونی + جدول) */
const STAGE_PAL = ['#3b5bdb', '#4c6ef5', '#7048e8', '#9c36b5', '#d6336c', '#f76707', '#f59f00', '#1098ad'];
function rptStageCharts(rows, total){
  const col = (r, i) => r.done ? '#2f9e44' : r.other ? '#adb5bd' : STAGE_PAL[i % STAGE_PAL.length];
  const pc = v => faDigits((Math.round(v*10)/10).toString()) + '٪';
  const live = rows.filter(r=>r.n > 0);
  /* دونات */
  const R = 78, r = 50, cx = 90, cy = 90; let a0 = -Math.PI/2;
  const pt = (ang, rad) => `${(cx + rad*Math.cos(ang)).toFixed(2)},${(cy + rad*Math.sin(ang)).toFixed(2)}`;
  const arcs = live.map(x=>{ const i = rows.indexOf(x), f = x.n/total, a1 = a0 + f*2*Math.PI, lg = f>0.5 ? 1 : 0;
    const d = f>=0.9999 ? `M${cx},${cy-R} A${R},${R} 0 1,1 ${cx-0.01},${cy-R} L${cx-0.01},${cy-r} A${r},${r} 0 1,0 ${cx},${cy-r} Z` : `M${pt(a0,R)} A${R},${R} 0 ${lg},1 ${pt(a1,R)} L${pt(a1,r)} A${r},${r} 0 ${lg},0 ${pt(a0,r)} Z`;
    a0 = a1; return `<path d="${d}" fill="${col(x, i)}" stroke="#fff" stroke-width="2.5" data-hint="${formEsc(x.label)}: ${fmtNum(x.n)} فرم (${pc(x.pct)})"/>`; }).join('');
  const donut = `<svg viewBox="0 0 180 180" class="stc-donut">${arcs}<text x="90" y="86" text-anchor="middle" class="stc-dc">${fmtNum(total)}</text><text x="90" y="105" text-anchor="middle" class="stc-ds">فرم خدمات</text></svg>`;
  const legend = `<div class="stc-legend">${rows.map((x, i)=>`<div class="stc-lg ${x.n ? '' : 'z'}"><span class="stc-sw" style="background:${col(x, i)}"></span><span class="stc-ln">${formEsc(x.label)}</span><b class="num">${fmtNum(x.n)}</b><span class="stc-lp num">${pc(x.pct)}</span></div>`).join('')}</div>`;
  /* ستونی */
  const W = 640, H = 270, L = 34, T = 26, B = 62, n = rows.length, mx = Math.max(1, ...rows.map(x=>x.n));
  const nice = (() => { const e = Math.pow(10, Math.floor(Math.log10(mx))), m = mx/e; return (m<=1 ? 1 : m<=2 ? 2 : m<=5 ? 5 : 10) * e; })();
  const bw = Math.min(46, (W - L - 10) / n * 0.58), gap = (W - L - 10) / n, ph = H - T - B;
  const grid = [0, 0.25, 0.5, 0.75, 1].map(g=>{ const y = T + ph*(1-g); return `<line x1="${L}" x2="${W-6}" y1="${y}" y2="${y}" stroke="#ececE8" stroke-width="1" ${g? 'stroke-dasharray="3 4"' : ''}/><text x="${L-6}" y="${y+3.5}" text-anchor="end" class="stc-ax">${fmtNum(Math.round(nice*g))}</text>`; }).join('');
  const bars = rows.map((x, i)=>{ const h = Math.max(x.n ? 3 : 0, ph * x.n / nice), bx = L + gap*i + (gap - bw)/2, by = T + ph - h, cxm = bx + bw/2;
    const words = String(x.label).split(/\s+/), lines = []; words.forEach(w=>{ const l = lines[lines.length-1]; if(l!==undefined && (l + ' ' + w).length <= 11) lines[lines.length-1] = l + ' ' + w; else lines.push(w); });
    return `<g data-hint="${formEsc(x.label)}: ${fmtNum(x.n)} فرم (${pc(x.pct)})"><rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${bw.toFixed(1)}" height="${h.toFixed(1)}" rx="6" fill="${col(x, i)}" opacity="${x.n ? 1 : 0.25}"/>
      ${x.n ? `<text x="${cxm.toFixed(1)}" y="${(by - 7).toFixed(1)}" text-anchor="middle" class="stc-v">${fmtNum(x.n)}</text>` : ''}
      ${lines.slice(0, 3).map((ln, k)=>`<text x="${cxm.toFixed(1)}" y="${(T + ph + 16 + k*12).toFixed(1)}" text-anchor="middle" class="stc-lb">${formEsc(ln)}</text>`).join('')}</g>`; }).join('');
  const cols = `<svg viewBox="0 0 ${W} ${H}" class="stc-cols" preserveAspectRatio="xMidYMid meet">${grid}${bars}</svg>`;
  return `<div class="stc-grid"><div class="card card-pad stc-card"><div class="settings-h">سهم هر مرحله</div><div class="stc-dwrap">${donut}${legend}</div></div>
    <div class="card card-pad stc-card"><div class="settings-h">تعداد فرم در هر مرحله</div>${cols}</div></div>`;
}
function rptSvcStageHtml(){
  const proc = servicesProcess();
  if(!proc) return rptShell('فرم‌ها به تفکیک مراحل', dbEmpty('فرایند «خدمات» تعریف نشده'));
  const items = ACTIVITY_LOGS.filter(l=>l.activityId===proc.id && l.result && inScope(l)).map(l=>{ let d={}; try{ d=runNormalizeSteps(JSON.parse(l.result)); }catch(e){} return {log:l, data:d}; })
    .filter(x=>x.data && !Array.isArray(x.data) && x.data.status);
  const cnt = new Map(); let other = 0;
  items.forEach(it=>{ const k = runCurKey(proc, it); if(!k){ other++; return; } cnt.set(k, (cnt.get(k)||0) + 1); });
  const rows = sortedSteps(proc.id).map(st=>({ label:st.title, n:cnt.get('s'+st.id)||0 }));
  rows.push({ label:'پایان‌یافته', n:cnt.get('done')||0, done:true });
  if(other) rows.push({ label:'نامشخص', n:other, other:true });
  const total = items.length;
  rows.forEach(r=>{ r.pct = total ? r.n / total * 100 : 0; });
  const pc = v => faDigits((Math.round(v*10)/10).toString()) + '٪';
  const cols = [
    { id:'label', label:'مرحله', align:'right', strong:true, sort:r=>r.label, text:r=>r.label, cell:r=>formEsc(r.label) },
    { id:'n', label:'تعداد فرم', sort:r=>r.n, text:r=>r.n, cell:r=>fmtNum(r.n), total:L=>fmtNum(L.reduce((s,r)=>s+r.n, 0)) },
    { id:'pct', label:'درصد از کل', sort:r=>r.pct, text:r=>Math.round(r.pct*10)/10, cell:r=>pc(r.pct) },
  ];
  return rptShell('فرم‌ها به تفکیک مراحل', total ? `${rptKpis([dbKpi('کل فرم‌های خدمات', fmtNum(total), ''), dbKpi('در جریان', fmtNum(total - (cnt.get('done')||0)), ''), dbKpi('پایان‌یافته', fmtNum(cnt.get('done')||0), '')])}
    ${rptStageCharts(rows, total)}
    ${dentikTable('rptSvcStage', { cols, list:rows, totals:true, emptyText:'فرمی نیست' })}
    ${rptNote('هر فرم خدمات در مرحلهٔ جاری‌اش شمرده می‌شود؛ درصدها نسبت به کل فرم‌های خدماتی است که به آن‌ها دسترسی دارید.')}` : dbEmpty('هنوز فرم خدماتی ثبت نشده'));
}
RPT_ITEM.stageChart = ['stageChart', 'فرم‌ها به تفکیک مراحل', ()=>true, rptSvcStageHtml];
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
    list.forEach(([id, label])=>{ if(id==='dash' || id==='mkDash') return;   /* داشبوردها به داشبورد اصلی رفته‌اند */
      const p = pick(g, id); if(!p) return;
      const [, , ok, fn, keep] = p.it, gate = p.gate, base = gate ? ()=>gate() && ok() : ok;
      items.push([id, label, ()=>rptPerm(g, id) && base(), ()=>rptStripKpis(fn()), keep]); });   /* گزارش‌ها فقط جدول‌اند: کارت شاخص نه */
    groups[g] = { key: (RPT_GROUPS[g] && RPT_GROUPS[g].key) || 'rep' + g[0].toUpperCase() + g.slice(1) + 'Tab', items };
  });
  Object.assign(RPT_GROUPS, groups);
  /* گزارش‌های ادغام‌شده: چند گزارش هم‌خانواده یک جدول با نوار حالت‌اند. نام همه «گردش …»؛ دسترسی هر حالت همان دسترسی قبلی گزارش خودش است. */
  const merge = (g, spec)=>{ const G = groups[g], S = groups[spec.from || g]; if(!G || !S) return;   /* spec.from: گزارش‌ها از گروهی دیگر می‌آیند؛ spec.after: بعد از کدام گزارش بنشیند */
    const by = {}; S.items.forEach(it=>{ by[it[0]] = it; });
    const modes = spec.modes.filter(m=>m[2] ? m[2].some(id=>by[id]) : by[m[0]]);
    if(modes.length<2) return;
    const okOf = m => m[2] ? m[2].some(id=>by[id] && by[id][2]()) : by[m[0]][2]();
    const html = m => m[3] ? m[3](by) : by[m[0]][3]();
    const fn = ()=>{ const avail = modes.filter(okOf); if(!avail.length) return '';
      const cur = rptMode(spec.key, avail);
      RPT_MODE_BAR = avail.length>1 ? rptModeHtml(spec.key, avail.map(m=>[m[0], m[1]])).replace(/;render\(\)/g, ';state.rptDrill=null;render()') : ''; RPT_MODE_TITLE = spec.title; RPT_MODE_USED = false;
      try{ let h = html(avail.find(m=>m[0]===cur));
        /* گزارشی که از rptShell/rptModeSegHtml نگذشته (صفحهٔ خودساخته): نوار حالت را دقیقاً بالای اولین جدول می‌گذاریم */
        if(RPT_MODE_BAR && !RPT_MODE_USED){ const bar = rptModeSegHtmlOf(RPT_MODE_BAR), m = /<div class="(?:dt-wrap|xlsx-wrap)[ "]/.exec(h); if(bar) h = m ? h.slice(0, m.index) + bar + h.slice(m.index) : bar + h; }
        return h;
      }finally{ RPT_MODE_BAR = ''; RPT_MODE_TITLE = ''; RPT_MODE_USED = false; } };
    const gone = new Set([...(spec.modes.flatMap(m=>m[2] || [m[0]])), ...(spec.drop||[])]);
    const rm = it=>!gone.has(it[0]), mergedItem = [spec.id, spec.title, ()=>modes.some(okOf), fn];
    if(S!==G){ S.items = S.items.filter(rm); const rest = G.items.filter(it=>it[0]!==spec.id), i = rest.findIndex(it=>it[0]===spec.after); rest.splice(i>=0 ? i+1 : rest.length, 0, mergedItem); G.items = rest; return; }
    const at = Math.max(0, G.items.findIndex(it=>gone.has(it[0]))), rest = G.items.filter(rm), before = G.items.slice(0, at).filter(rm).length;   /* جای گزارش ادغام‌شده = جای اولین گزارش منبعش */
    rest.splice(before, 0, mergedItem); G.items = rest; };
  merge('perf', { id:'tasks', title:'گردش تسک‌ها', key:'rptTaskMode', modes:[['tasks','وضعیت'], ['onTime','به‌موقع'], ['referrals','ارجاع']] });
  merge('perf', { id:'runs', title:'گردش فرایندها', key:'rptRunMode', modes:[['runs','اجرا'], ['bottleneck','گلوگاه']] });
  merge('mkt', { id:'mkTurnover', title:'گردش بازاریابی', key:'rptMkMode', modes:[['mkOverall','جامع'], ['mkCampaigns','کمپین'], ['mkAds','تبلیغات'], ['mkChannels','کانال جذب'], ['mkCostCat','هزینه']] });
  merge('site', { id:'site', title:'گزارش سایت', key:'rptSiteMode', modes:[['site','بازدید و فرم'], ['siteLeads','فرصت و فروش']] });
  merge('crm', { id:'funnel', title:'گردش فرصت‌ها', key:'rptOppMode', modes:[['funnel','قیف'], ['stageConv','تبدیل مراحل'], ['forecast','پیش‌بینی'], ['lost','ازدست‌رفته'], ['speed','سرعت پیگیری']] });
  merge('crm', { id:'surveys', title:'رضایت مشتری', key:'rptSatMode', modes:[['surveys','نظرسنجی'], ['nps','NPS']] });
  merge('person', { id:'newRepeat', title:'تحلیل مشتری', key:'rptCustMode', modes:[['newRepeat','جدید و تکراری'], ['rfm','RFM'], ['clv','ارزش طول عمر'], ['cohort','کوهورت']] });
  merge('sales', { id:'turnover', title:'گردش فروش', key:'rptSalesMode', modes:[['byProduct','کالا'], ['byExpert','کارشناس'], ['byCustomer','مشتری'], ['byInvoice','فاکتور'], ['discounts','تخفیف']] });
  merge('services', { id:'turnover', title:'گردش خدمات', key:'rptSvcModeBar', modes:[['byProduct','خدمت'], ['byExpert','کارشناس'], ['byCustomer','مشتری'], ['byInvoice','فاکتور'], ['stageChart','مرحله']] });
  merge('purchase', { id:'turnover', title:'گردش خرید', key:'rptPurModeBar', modes:[['purProduct','کالا'], ['purSupplier','تأمین‌کننده'], ['purInvoice','فاکتور']], drop:['purPrice'] });
  merge('stock', { id:'turnover', title:'گردش کالا', key:'rptStockModeBar', modes:[['stockAt','تعداد'], ['stockValue','مبلغ'], ['stockWh','انبار'], ['health','وضعیت', ['dio','reorder','dead'], ()=>rptStockHealthHtml()]], drop:['stock','cardex'] });
  const cashMode = kinds => by => { RPT_CASH_KINDS = kinds; try{ return by.cash[3](); }finally{ RPT_CASH_KINDS = null; } };
  merge('treasury', { id:'cash', title:'گردش حساب', key:'rptCashMode', modes:[['all','همه',['cash'], cashMode(null)], ['bank','بانک',['cash'], cashMode(['bank'])], ['cashbox','صندوق',['cash'], cashMode(['cash'])], ['pos','کارتخوان',['cash'], cashMode(['pos'])], ['petty','تنخواه',['pettyRep'], by=>by.pettyRep[3]()]] });
  merge('statements', { from:'product', after:'pl', id:'productProfit', title:'سود کالا', key:'rptProfitMode', modes:[['profit','کالا'], ['marginCat','دسته'], ['svcProfit','خدمات'], ['warranty','گارانتی']] });
  merge('statements', { id:'tax', title:'مالیات', key:'rptTaxMode', modes:[['vat','ارزش افزوده'], ['incomeTax','عملکرد']] });
  const finTab = g => g==='treasury' || g==='statements';
  DOMAINS.reports.tabs = RPT_LAYOUT.map(([g, label])=>{
    const o = oldTabs[g];
    const vis = ()=>perm('report.' + g) && RPT_GROUPS[g].items.some(it=>it[2]());
    const page = o ? o[4] : ()=>{ invEnsure(); if(canFin()) finEnsure(); if(!MK.loaded) loadMkData().then(render); return pageRptGroup(g); };
    /* تب مالیِ گزارش‌ها فقط وقتی دیده می‌شود که دست‌کم یک گزارش داخلش برای کاربر باز باشد (قبلاً فقط شرط کلی مالی بود و تب خالی می‌ماند) */
    return [g, label, finTab(g) && o ? ()=>(o[2]() || (g==='treasury' && perm('petty.view')) || (g==='statements' && RPT_GROUPS.statements.items.some(it=>it[0]==='productProfit' && it[2]()))) && RPT_GROUPS[g].items.some(it=>it[2]()) : vis, o ? o[3] : (g==='person' ? 'marketingLab' : 'purchasing'), page];
  });
})();
