/* ======================= گزارش‌های تازه و تب‌های گزارش =======================
   گزارش‌ها دو سطح‌اند: تب‌های اصلی (RPT_TABS، پایین همین فایل) › گزارش‌های هر تب.
   گزارش‌های این فایل همان داده‌های بارگذاری‌شده را می‌خوانند (دفتر کل rptLedger، invCompute، SALES، FIN، MK)؛ چیزی ذخیره نمی‌کنند.
   تب تازهٔ «عملکرد و مدیریت»: تسک‌ها به تفکیک مسئول، اجرای فرایندها و پیشرفت اهداف. */
const rptTodayKey = () => { const t = getCurrentPersianYMD(); return finKey(t.year, t.month, t.day); };
/* تاریخ «در پایان بازه» برای گزارش‌های مانده‌ای: پایان بازه، ولی نه بعد از امروز */
const rptEndKey = P => Math.min(P.b, rptTodayKey());
/* شمارهٔ روز (برای فاصلهٔ روزها) از date_key؛ کلید ۰ (مانده اول دوره) = null */
const rptKeyDay = k => { if(!k) return null; const m = Math.floor(k%10000/100); return MONTHS[m-1] ? mkDayNum(String(Math.floor(k/10000)), MONTHS[m-1], String(k%100||1)) : null; };
const rptPct = (a, b) => b ? `${(Math.round(a/b*1000)/10).toLocaleString('fa-IR')}٪` : '—';
const rptYear = key => state[key] || fiscalYear();
const rptYearPick = key => pgSelectHtml(key, YEARS.slice(-5).map(y=>[y,y]), rptYear(key), `state.${key}='%V%';render()`);
const rptMode = (key, opts) => opts.some(o=>o[0]===state[key]) ? state[key] : opts[0][0];
const rptModeHtml = (key, opts) => { const cur = rptMode(key, opts);
  return `<div class="inv-mode fin-budmode dt-right">${opts.map(([v,l])=>`<button type="button" class="${cur===v?'on':''}" onclick="state.${key}='${v}';render()">${l}</button>`).join('')}</div>`; };
const rptPersonName = id => personLabel(custById(+id)) || '—';
const rptKpis = tiles => `<div class="db-kpis mk-kpis" style="margin-bottom:14px">${tiles.join('')}</div>`;
const rptDelta = (cur, prev) => { if(!prev) return cur ? '<span class="fin-dim">تازه</span>' : '—'; const d = (cur - prev)/Math.abs(prev);
  return `<span class="num ${d>=0?'fin-a-receipt':'fin-a-payment'}">${d>=0?'+':'−'}${(Math.round(Math.abs(d)*1000)/10).toLocaleString('fa-IR')}٪</span>`; };
DT_RIGHT_SELECTS.push('rptVatYear', 'rptTrendYear', 'rptBudYear', 'rptBudUpto', 'rptNrYear');

/* ======================= مالی ======================= */
/* سن مطالبات (و بدهی‌ها): مانده‌های باز هر شخص، اول‌به‌اول (FIFO) تسویه‌شده با دریافت‌ها/پرداخت‌ها، به تفکیک عمر در پایان بازه */
const RPT_AGING_B = [[30,'۰ تا ۳۰ روز'],[60,'۳۱ تا ۶۰ روز'],[90,'۶۱ تا ۹۰ روز'],[1e9,'بیش از ۹۰ روز']];
/* صورت جریان وجوه نقد (روش مستقیم): هر سندی که حساب نقد و بانک را تغییر داده، به تفکیک طرف مقابلش */
function rptCashStmtHtml(){
  const P = rptPeriod(), cash = RPT_ACC.cash[0];
  const group = code => { code = String(code); if([RPT_ACC.ar[0], RPT_ACC.ap[0], RPT_ACC.vatIn[0], RPT_ACC.vatOut[0]].includes(code) || /^[4-9]/.test(code)) return 'op'; return /^[23]/.test(code) ? 'fin' : 'inv'; };
  const label = l => l.code===RPT_ACC.ar[0] ? 'دریافت از مشتریان و اشخاص' : l.code===RPT_ACC.ap[0] ? 'پرداخت به تأمین‌کنندگان و اشخاص' : l.name;
  let open = 0; const by = {};
  rptLedger().entries.forEach(e=>{
    const net = rptSum(e.lines.filter(l=>l.code===cash), l=>l.debit - l.credit);
    if(!e.lines.some(l=>l.code===cash)) return;
    if(e.kind==='opening' || e.key<P.a){ open += net; return; }
    if(e.key>P.b || !net) return;
    const other = e.lines.filter(l=>l.code!==cash), w = rptSum(other, l=>Math.abs(l.debit - l.credit)) || 1;
    other.forEach(l=>{ const v = net * Math.abs(l.debit - l.credit) / w, g = group(l.code), k = g+'|'+label(l);
      const r = by[k] || (by[k] = { g, code:l.code, name:label(l), inn:0, out:0 }); if(v>0) r.inn += v; else r.out -= v; });
  });
  const G = [['op','فعالیت‌های عملیاتی'],['inv','فعالیت‌های سرمایه‌گذاری و سایر دارایی‌ها'],['fin','فعالیت‌های تأمین مالی (سرمایه و وام)']];
  const rows = Object.values(by).sort((a,b)=>a.code.localeCompare(b.code));
  const tr = (name, inn, out, cls) => `<tr class="${cls||''}"><td class="fin-bt-name">${name}</td><td>${rptMoney(inn)}</td><td>${rptMoney(-out)}</td><td class="fin-bt-sum">${rptMoney(inn - out)}</td></tr>`;
  let netAll = 0;
  const body = G.map(([g, title])=>{ const L = rows.filter(r=>r.g===g); if(!L.length) return ''; const i = rptSum(L, r=>r.inn), o = rptSum(L, r=>r.out); netAll += i - o;
    return `<tr class="fin-bt-group"><td colspan="4">${title}</td></tr>${L.map(r=>tr(r.name, r.inn, r.out)).join('')}${tr(`خالص ${title}`, i, o, 'fin-bt-tot')}`; }).join('');
  return rptShell('جریان وجوه نقد', `<div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt"><thead><tr><th class="fin-bt-name">${rptDate(P.a)} تا ${rptDate(rptEndKey(P))}</th><th>ورود وجه</th><th>خروج وجه</th><th>خالص</th></tr></thead><tbody>
      ${body || '<tr><td class="fin-bt-name fin-dim" colspan="4">در این بازه گردش نقدی نیست</td></tr>'}
      <tr class="fin-bt-tot"><td class="fin-bt-name">خالص تغییر وجه نقد</td><td></td><td></td><td class="fin-bt-sum">${rptMoney(netAll)}</td></tr>
      <tr><td class="fin-bt-name">موجودی نقد و بانک ابتدای بازه</td><td></td><td></td><td class="fin-bt-sum">${rptMoney(open)}</td></tr>
      <tr class="fin-bt-net"><td class="fin-bt-name">موجودی نقد و بانک پایان بازه</td><td></td><td></td><td class="fin-bt-sum">${rptMoney(open + netAll)}</td></tr>
    </tbody></table></div>
    ${rptNote('روش مستقیم: هر دریافت و پرداخت انجام‌شده بر اساس طرف مقابلش طبقه‌بندی می‌شود — عملیاتی: مشتریان، تأمین‌کنندگان، درآمدها، هزینه‌ها و مالیات؛ تأمین مالی: سرفصل‌های سرمایه و وام (کد ۲ و ۳)؛ سرمایه‌گذاری: سایر دارایی‌ها. انتقال بین حساب‌ها اثری ندارد. مانده پایان بازه با «گردش حساب‌ها» یکی است.')}`);
}
/* مالیات بر ارزش افزوده: فصلی — مالیات فروش منهای اعتبار مالیات خرید */
function rptVatHtml(){
  const y = rptYear('rptVatYear'), yk = parseFa(y)*10000, SEASONS = ['بهار','تابستان','پاییز','زمستان'];
  const Q = SEASONS.map((name, q)=>({ q, name: `${name} (${MONTHS[q*3]} تا ${MONTHS[q*3+2]})`, a: yk + (q*3+1)*100, b: yk + (q*3+3)*100 + 99, sBase:0, sTax:0, pBase:0, pTax:0, nS:0, nP:0 }));
  const qOf = k => Q.find(x=>k>=x.a && k<=x.b);
  SALES.forEach(s=>{ const q = qOf(finKey(s.year, s.month, s.day)); if(!q) return; const cfg = saleCfgOf(s); let any = false;
    saleItemsFor(s.id).forEach(si=>{ const c = saleLineCalc(si, cfg); if(c.tax){ q.sBase += c.base - c.disc; q.sTax += c.tax; any = true; } }); if(any) q.nS++; });
  (INV.purchases||[]).forEach(p=>{ const q = qOf(p.key); if(!q) return; let any = false;
    invItemsOf(p.id).forEach(i=>{ if(i.tax){ q.pBase += invLineNet(i); q.pTax += i.tax; any = true; } }); if(any) q.nP++; });
  const cols = [
    { id:'name', label:'فصل', align:'right', strong:true, sort:r=>r.q, text:r=>r.name, cell:r=>r.name },
    { id:'nS', label:'فاکتور فروش مشمول', sort:r=>r.nS, text:r=>r.nS, cell:r=>fmtNum(r.nS), total:L=>fmtNum(rptSum(L, r=>r.nS)) },
    rptMoneyCol('sBase', 'فروش مشمول', r=>r.sBase), rptMoneyCol('sTax', 'مالیات فروش', r=>r.sTax),
    { id:'nP', label:'فاکتور خرید مشمول', sort:r=>r.nP, text:r=>r.nP, cell:r=>fmtNum(r.nP), total:L=>fmtNum(rptSum(L, r=>r.nP)) },
    rptMoneyCol('pBase', 'خرید مشمول', r=>r.pBase), rptMoneyCol('pTax', 'اعتبار مالیات خرید', r=>r.pTax),
    rptMoneyCol('net', 'خالص قابل پرداخت', r=>r.sTax - r.pTax),
  ];
  return pageShell({ title:'مالیات بر ارزش افزوده', tools:rptYearPick('rptVatYear'), body:`${rptModeSegHtml()}${dentikTable('rptVat', { cols, list:Q, totals:true, paging:false, emptyText:'' })}
    ${rptNote('مشمول = ردیف‌هایی که مالیات دارند (مبلغ پس از تخفیف). خالص مثبت = بدهی مالیاتی فصل، منفی = اعتبار قابل انتقال. نرخ پیش‌فرض از تنظیمات مالی؛ مبلغ مالیات هر فاکتور همان مبلغ ثبت‌شده است.')}` });
}
/* بودجه در برابر عملکرد: انباشته از ابتدای سال تا پایان ماه انتخابی */
function rptBudgetHtml(){
  const y = rptYear('rptBudYear'), unit = finScopeUnit() || null, t = getCurrentPersianYMD();
  const upto = +state.rptBudUpto || (y===t.year ? MONTHS.indexOf(t.month)+1 : 12);
  const typeL = { income:'درآمد', expense:'هزینه', purchase:'خرید کالا' };
  /* سرفصل والدِ بودجه‌دار عملکرد زیرسرفصل‌هایش را هم می‌گیرد و زیرسرفصل‌هایش جدا نمی‌آیند (جمع دوباره شمرده نمی‌شود) */
  const budgeted = id => FIN.budgets.some(b=>b.catId===id && (b.year===y || parseFa(b.year)===+y));
  const list = finCatTree(['income','expense','purchase'], false).filter(({ c })=>!(c.parentId && budgeted(c.parentId))).map(({ c, depth })=>{
    const budget = finBudgetSum(c.id, unit, y, 1, upto), a = budgeted(c.id) ? finActualRoll(c, unit, y, 1, upto) : finActual(c, unit, y, 1, upto);
    return { c, depth, budget, done:a.done, open:a.open }; }).filter(r=>r.budget || r.done || r.open);
  const pctOf = r => r.budget ? (r.done + r.open)/r.budget : null;
  const tone = r => { const p = pctOf(r); if(p===null) return 'n'; if(r.c.type==='income') return p>=1 ? 'g' : p>=.9 ? 'a' : 'r'; const k = finPctClass(p); return k==='over' ? 'r' : k==='warn' ? 'a' : 'g'; };
  const cols = [
    { id:'name', label:'سرفصل', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.c.name, text:r=>r.c.name, cell:r=>`${r.depth ? '<span class="fin-dim">— </span>' : ''}${r.c.name}` },
    { id:'type', label:'نوع', filter:true, sort:r=>r.c.type, text:r=>typeL[r.c.type]||'', cell:r=>typeL[r.c.type]||'—' },
    rptMoneyCol('budget', 'بودجه', r=>r.budget), rptMoneyCol('done', 'عملکرد', r=>r.done), rptMoneyCol('open', 'در جریان', r=>r.open),
    rptMoneyCol('left', 'مانده بودجه', r=>r.budget - r.done - r.open),
    rptMoneyCol('dev', 'انحراف', r=>r.c.type==='income' ? r.done - r.budget : r.budget - r.done, { cell:r=>{ const v = r.c.type==='income' ? r.done - r.budget : r.budget - r.done; return `<span class="${v>=0 ? 'fin-a-receipt' : 'fin-a-payment'}">${rptMoney(v)}</span>`; } }),
    { id:'pct', label:'درصد تحقق', sort:r=>pctOf(r)||0, text:r=>pctOf(r)===null ? '' : Math.round(pctOf(r)*100), cell:r=>pctOf(r)===null ? '<span class="fin-dim">بدون بودجه</span>' : stPill(rptPct(r.done + r.open, r.budget), tone(r)) },
  ];
  const tools = `${finUnitPicker()}${rptYearPick('rptBudYear')}${pgSelectHtml('rptBudUpto', MONTHS.map((m, i)=>[String(i+1), `تا پایان ${m}`]), String(upto), "state.rptBudUpto='%V%';render()")}`;
  return pageShell({ title:'گردش بودجه', tools, body:`${dentikTable('rptBudget', { cols, list, totals:true, emptyText:'برای این سال بودجه یا عملکردی ثبت نشده' })}
    ${rptNote(`از ابتدای ${y} تا پایان ${MONTHS[upto-1]}. عملکرد = اسناد انجام‌شده و فاکتورهای خرید؛ «در جریان» = اسناد انجام‌نشده. درآمد فروش فقط در «همهٔ واحدها». برای هزینه‌ها، بالای ۱۰۰٪ قرمز است؛ برای درآمد، زیر ۹۰٪.`)}` });
}
/* سررسید چک‌ها: چک‌های در جریان به تفکیک ماه سررسید */
/* پیش‌بینی نقدینگی: موجودی امروز + دریافت و پرداخت‌های انجام‌نشده (چک به سررسید، بقیه به تاریخ سند)، هفته‌به‌هفته */
function rptForecastHtml(){
  const accs = finAccountsInScope(), now = rptSum(accs, a=>finAccBalance(a.id));
  const W = 13, rows = [{ i:-1, label:'سررسید گذشته', inn:0, out:0 }, ...Array.from({ length:W }, (_, i)=>({ i, label:`هفتهٔ ${faDigits(i+1)}`, sub:`روز ${faDigits(i*7)} تا ${faDigits(i*7+6)}`, inn:0, out:0 })), { i:W, label:'بعد از سه ماه', inn:0, out:0 }];
  finTxnsInScope().filter(t=>!finDone(t) && t.kind!=='transfer').forEach(t=>{ const n = finDueDays(t); const r = n===null ? rows[rows.length-1] : n<0 ? rows[0] : rows[Math.min(W, Math.floor(n/7)) + 1];
    if(t.kind==='receipt') r.inn += t.amount; else r.out += t.amount; });
  let bal = now; rows.forEach(r=>{ bal += r.inn - r.out; r.bal = bal; });
  const list = rows.filter(r=>r.inn || r.out || (r.i>=0 && r.i<W));
  const unplanned = finScopeUnit() ? 0 : rptSum(SALES, s=>Math.max(0, saleTotal(s.id) - finSalePaid(s.id) - finSaleOpen(s.id)));
  const cols = [
    { id:'label', label:'دوره', align:'right', strong:true, text:r=>r.label, cell:r=>`${r.i<0 ? stPill(r.label, 'r') : r.label}${r.sub ? ` <span class="fin-dim">${r.sub}</span>` : ''}` },
    rptMoneyCol('inn', 'ورود پیش‌بینی', r=>r.inn), rptMoneyCol('out', 'خروج پیش‌بینی', r=>r.out), rptMoneyCol('net', 'خالص', r=>r.inn - r.out),
    { id:'bal', label:'موجودی پیش‌بینی', text:r=>Math.round(r.bal), cell:r=>r.bal<0 ? stPill(rptMoney(r.bal), 'r') : rptMoney(r.bal) },
  ];
  const low = list.reduce((m, r)=>Math.min(m, r.bal), now);
  return pageShell({ title:'پیش‌بینی نقدینگی', tools:finUnitPicker(), body:`${rptKpis([dbKpi('موجودی امروز', fmtToman(now), `${fmtNum(accs.length)} حساب`), dbKpi('کمترین موجودی پیش‌بینی', fmtToman(low), low<0 ? 'کسری نقدینگی' : ''),
      dbKpi('موجودی پس از همهٔ اسناد باز', fmtToman(bal), ''), ...(unplanned ? [dbKpi('مطالبات بدون برنامهٔ دریافت', fmtToman(unplanned), 'مانده فاکتورهای فروش')] : [])])}
    ${dentikTable('rptForecast', { cols, list, totals:false, paging:false, emptyText:'' })}
    ${rptNote('ورود و خروج = دریافت‌ها و پرداخت‌های «انجام‌نشده» یا «در حال انجام»: چک به تاریخ سررسید، بقیه به تاریخ سند. برای دقیق‌تر شدن، دریافت‌ها و پرداخت‌های آینده (قسط، اجاره، حقوق) را با وضعیت «انجام‌نشده» ثبت کنید.')}` });
}
/* سود و زیان به تفکیک واحد: سرفصل‌های درآمد و هزینه در ستون‌های واحدها */

/* ======================= محصول و انبار ======================= */
/* موجودی و ارزش کالا در پایان بازه، به تفکیک انبار */
/* موجودی کالا در گزارش‌ها: تعدادی، مبلغی (با تعداد) و به تفکیک انبار — همه در پایان بازه */
function rptStockQtyHtml(){ return rptStockAtHtml('qty'); }
function rptStockValueHtml(){ return rptStockAtHtml('value'); }
function rptStockWhHtml(){ return rptStockAtHtml('wh'); }
function rptStockAtHtml(mode){
  mode = mode || 'qty';
  const P = rptPeriod(), endK = rptEndKey(P), { st } = invCompute(), allWhs = WAREHOUSES.length ? WAREHOUSES : [{ id:whMain(), name:'انبار اصلی' }];
  /* فیلتر انبار (پویا از فهرست انبارها) فقط در گزارش به تفکیک انبار */
  const selWh = whMany() ? String(state.rptStkWh || '') : '', whs = selWh && mode==='wh' ? allWhs.filter(w=>String(w.id)===selWh) : allWhs;
  const whPickHtml = whMany() ? `<div style="margin:0 0 10px">${pgSelectHtml('rptStkWh', [['','همهٔ انبارها'], ...allWhs.map(w=>[String(w.id), w.name])], selWh, "state.rptStkWh='%V%';render()")}</div>` : '';
  const list = invStockProducts().map(p=>{ const s = st[p.id]; if(!s) return null; const rows = s.rows.filter(e=>e.key<=endK); if(!rows.length) return null;
    const last = rows[rows.length-1], w = {}; rows.forEach(e=>{ w[e.wh] = (w[e.wh]||0) + e.qty; });
    return Object.assign({ p, w, qty:last.balance, avg:last.avg, last:last.last, value:Math.max(0, last.balance)*last.unit }, (()=>{ const f = invStockFlow(p.id, 0, P.a, P.b); return { open:f.open, inQ:f.inQ, outQ:f.outQ, openV:f.openV, inV:f.inV, outV:f.outV, unit:f.unit }; })()); }).filter(r=>r && (Math.round(r.qty*100) || Object.values(r.w).some(v=>Math.round(v*100)) || r.inQ || r.outQ)).filter(r=>!selWh || Math.round((r.w[selWh]||0)*100));
  /* انبار انتخاب‌شده: تعداد و مبلغ فقط همان انبار */
  if(selWh) list.forEach(r=>{ r.qty = r.w[selWh] || 0; r.value = Math.max(0, r.qty) * (r.unit || 0); });
  const whNames = r => allWhs.filter(w=>Math.round((r.w[w.id]||0)*100)!==0).map(w=>w.name).join('، ');
  const crit = (INV.costMethod||'last')==='last' ? 'آخرین قیمت خرید' : 'میانگین موزون';
  const cost = perm('product.cost') && mode==='value', byWh = mode==='wh' && whMany();
  const cols = [
    { id:'cat', label:'دسته', filter:true, sort:r=>r.p.category||'', text:r=>r.p.category||'', cell:r=>r.p.category||'—' },
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name },
    ...(!byWh && whMany() ? [{ id:'wh', label:'انبار', align:'right', filter:'select', options:[['all','همه'], ...allWhs.map(w=>[String(w.id), w.name])], match:(r, v)=>Math.round((r.w[v]||0)*100)!==0, sort:whNames, text:whNames, cell:r=>whNames(r) || '—' }] : []),
    ...(byWh ? whs.map(w=>rptQtyCol('w'+w.id, w.name, r=>r.w[w.id]||0)) : []),
    /* مبلغ موجودی هر انبار = تعداد همان انبار × بهای واحد کالا (همان معیار ارزش‌گذاری) */
    ...(byWh && perm('product.cost') ? whs.map(w=>rptMoneyCol('wv'+w.id, `مبلغ ${w.name}`, r=>Math.max(0, r.w[w.id]||0)*(r.unit||0))) : []),
    ...(byWh ? [] : [rptQtyCol('open', 'اول دوره', r=>r.open), rptQtyCol('inQ', 'ورود', r=>r.inQ), rptQtyCol('outQ', 'خروج', r=>r.outQ)]),
    rptQtyCol('qty', byWh ? (selWh ? 'موجودی انبار' : 'جمع موجودی') : 'موجودی (تعداد)', r=>r.qty),
    ...(byWh && perm('product.cost') ? [rptMoneyCol('value', `جمع مبلغ موجودی (${crit})`, r=>r.value)] : []),
    ...(cost ? [rptMoneyCol('unit', `بهای واحد (${crit})`, r=>r.unit||0, { total:null }), rptMoneyCol('avg', 'بهای میانگین', r=>r.avg, { total:null }), rptMoneyCol('last', 'آخرین قیمت خرید', r=>r.last||0, { total:null }), rptMoneyCol('value', `ارزش موجودی (${crit})`, r=>r.value)] : []),
  ];
  return rptShell('گردش کالا', `${whPickHtml}${cost ? rptKpis([dbKpi('ارزش موجودی', fmtToman(rptSum(list, r=>r.value)), `معیار: ${crit} · در ${rptDate(endK)}`), dbKpi('کالای دارای موجودی', fmtNum(list.filter(r=>r.qty>0).length), '')]) : ''}
    ${dentikTable('rptStockAt_' + mode, { cols, list, totals:true, emptyText:'کالای انباری موجودی ندارد', rowClick:r=>`openInvCardex(${r.p.id})` })}
    ${rptNote(`موجودی هر کالا در پایان بازه (${rptDate(endK)}) ؛ ارزش موجودی به ${(INV.costMethod||'last')==='last' ? 'آخرین قیمت خرید' : 'بهای میانگین موزون'} همان تاریخ (روش در حسابداری › تنظیمات). برای تاریخ دیگر، پایان بازه را عوض کنید.`)}`);
}
/* اختلاف انبارگردانی: هر ردیف شمارش با موجودی سیستم، شمارش‌شده، اختلاف و ارزش اختلاف */
function rptCountDiffHtml(){
  const P = rptPeriod(), cost = perm('product.cost');
  const list = invCompute().ev.filter(e=>e.type==='count' && e.key>=P.a && e.key<=P.b && !e.toSide).map(e=>({ e, name:(invProduct(e.pid)||{}).name || '—', diff:e.qty, value:e.qty*(e.unitCost||0) }));
  const cols = [
    { id:'date', label:'تاریخ', sort:r=>r.e.key, text:r=>rptDate(r.e.key), cell:r=>`<span class="num">${rptDate(r.e.key)}</span>` },
    { id:'doc', label:'سند', keepDigits:true, text:r=>invEventLabel(r.e), cell:r=>invEventLabel(r.e) },
    ...(whMany() ? [{ id:'wh', label:'انبار', filter:true, text:r=>whName(r.e.wh), cell:r=>whName(r.e.wh) }] : []),
    rptCatCol(r=>r.name),
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'sys', label:'موجودی سیستم', sort:r=>r.e.ref.systemQty||0, text:r=>r.e.ref.systemQty, cell:r=>r.e.ref.systemQty===null ? '—' : invQtyFmt(r.e.ref.systemQty) },
    { id:'cnt', label:'شمارش‌شده', sort:r=>r.e.ref.counted||0, text:r=>r.e.ref.counted, cell:r=>r.e.ref.counted===null ? '—' : invQtyFmt(r.e.ref.counted) },
    { id:'diff', label:'اختلاف', sort:r=>r.diff, text:r=>r.diff, cell:r=>`<span class="num ${r.diff<0?'fin-a-payment':r.diff>0?'fin-a-receipt':''}">${r.diff>0?'+':''}${invQtyFmt(r.diff)}</span>`, total:L=>invQtyFmt(rptSum(L, r=>r.diff)) },
    ...(cost ? [rptMoneyCol('value', 'ارزش اختلاف', r=>r.value)] : []),
  ];
  const short = -rptSum(list.filter(r=>r.value<0), r=>r.value), extra = rptSum(list.filter(r=>r.value>0), r=>r.value);
  return rptShell('انبارگردانی', `${rptKpis([dbKpi('ردیف شمارش', fmtNum(list.length), `${fmtNum(list.filter(r=>r.diff).length)} ردیف با اختلاف`), ...(cost ? [dbKpi('کسری', fmtToman(short), ''), dbKpi('اضافه', fmtToman(extra), ''), dbKpi('خالص', fmtToman(extra - short), '')] : [])])}
    ${dentikTable('rptCountDiff', { cols, list, totals:true, emptyText:'در این بازه انبارگردانی ثبت نشده' })}
    ${rptNote('اختلاف = شمارش‌شده منهای موجودی سیستم در زمان ثبت؛ ارزش به بهای میانگین همان زمان (در سود و زیان: کسری و اضافات انبار).')}`);
}
/* خروج‌های بدون فروش به تفکیک علت */
/* تحلیل ABC: الف = کالاهایی که ۸۰٪ اول را می‌سازند، ب = ۱۵٪ بعدی، ج = بقیه (جای سه گزارش ۲۰٪ قبلی) */
function rptAbcHtml(){
  if(state.rptDrill && state.rptDrill.rep==='sl') return rptSalesLinesDrillHtml();
  const P = rptPeriod(), cost = perm('product.cost');
  /* معیارها: پرفروش (مبلغ فروش خالص)، پرتعداد، پرسود (سود ناخالص)، پرسود-پرفروش (جمع سهم از فروش و سهم از سود) */
  const opts = [['net','پرفروش'], ['qty','پرتعداد'], ...(cost ? [['gp','پرسود'], ['both','پرسود-پرفروش']] : [])], by = rptMode('rptAbcBy', opts);
  const byL = { net:'فروش خالص', qty:'تعداد فروش', gp:'سود ناخالص', both:'سهم فروش و سود' }[by];
  const all = rptByProduct(P.a, P.b), tn = rptSum(all, r=>Math.max(0, r.net)) || 1, tg = rptSum(all, r=>Math.max(0, r.gp)) || 1;
  all.forEach(r=>{ r.both = Math.max(0, r.net)/tn + Math.max(0, r.gp)/tg; });
  const list = all.filter(r=>r[by]>0).sort((a,b)=>b[by]-a[by]);
  const total = rptSum(list, r=>r[by]) || 1; let cum = 0;
  list.forEach((r, i)=>{ r.rank = i+1; const before = cum; cum += r[by]; r.share = r[by]/total; r.cum = cum/total; r.cls = before/total < .8 ? 'A' : before/total < .95 ? 'B' : 'C'; });
  const CL = { A:['الف','g'], B:['ب','a'], C:['ج','n'] };
  const cols = [
    { id:'rank', label:'رتبه', sort:r=>r.rank, text:r=>r.rank, cell:r=>`<span class="num">${faDigits(r.rank)}</span>` },
    rptCatCol(r=>r.name),
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'cls', label:'گروه', filter:'select', options:[['all','همه'],['A','الف'],['B','ب'],['C','ج']], match:(r, v)=>r.cls===v, sort:r=>r.cls, text:r=>CL[r.cls][0], cell:r=>stPill(CL[r.cls][0], CL[r.cls][1]) },
    rptQtyCol('qty', 'تعداد فروش', r=>r.qty), rptMoneyCol('net', 'فروش خالص', r=>r.net), ...(cost ? [rptMoneyCol('gp', 'سود ناخالص', r=>r.gp)] : []),
    { id:'share', label:`سهم از ${byL}`, sort:r=>r.share, text:r=>Math.round(r.share*1000)/10, cell:r=>rptPct(r.share, 1) },
    { id:'cum', label:'سهم انباشته', sort:r=>r.cum, text:r=>Math.round(r.cum*1000)/10, cell:r=>rptPct(r.cum, 1) },
  ];
  const tile = c => { const L = list.filter(r=>r.cls===c); return dbKpi(`گروه ${CL[c][0]}`, `${fmtNum(L.length)} کالا`, `${rptPct(rptSum(L, r=>r[by]), total)} ${byL}`); };
  return rptShell('تحلیل ABC', `${rptKpis(['A','B','C'].map(tile))}${dentikTable('rptAbc', { cols, list, totals:false, emptyText:'در این بازه فروشی نیست', rowClick:r=>`rptSlGo('p','${String(r.key).replace(/'/g,"\\'")}','${String(r.name).replace(/\\/g,'').replace(/'/g,"\\'").replace(/"/g,'&quot;')}')` })}
    ${rptNote(`کالاها به ترتیب ${byL}: گروه الف ۸۰٪ اول، ب ۱۵٪ بعدی، ج بقیه. پرفروش بر اساس مبلغ فروش خالص، پرتعداد بر اساس تعداد، پرسود بر اساس سود ناخالص و پرسود-پرفروش بر اساس جمع سهم هر کالا از فروش و از سود.`)}`, rptModeHtml('rptAbcBy', opts));
}
function rptPurchasesBySupplierHtml(){
  const P = rptPeriod(), by = {};
  (INV.purchases||[]).filter(p=>p.key>=P.a && p.key<=P.b).forEach(p=>{ const id = p.supplierId||0, t = invTotals(invItemsOf(p.id)), pd = invPaid(p.id);
    const r = by[id] || (by[id] = { id, name: id ? rptPersonName(id) : 'بدون تأمین‌کننده', docs:0, net:0, tax:0, total:0, paid:0, last:0 });
    r.docs++; r.net += t.total - t.tax; r.tax += t.tax; r.total += t.total; r.paid += pd.paid; r.last = Math.max(r.last, p.key); });
  const list = Object.values(by);
  const cols = [
    { id:'name', label:'تأمین‌کننده', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'docs', label:'تعداد فاکتور', sort:r=>r.docs, text:r=>r.docs, cell:r=>fmtNum(r.docs), total:L=>fmtNum(rptSum(L, r=>r.docs)) },
    rptMoneyCol('net', 'مبلغ پس از تخفیف', r=>r.net), rptMoneyCol('tax', 'مالیات', r=>r.tax), rptMoneyCol('total', 'جمع خرید', r=>r.total),
    rptMoneyCol('paid', 'پرداخت‌شده', r=>r.paid), rptMoneyCol('rest', 'مانده', r=>r.total - r.paid),
    { id:'share', label:'سهم از خرید', sort:r=>r.total, text:r=>r.total, cell:r=>rptPct(r.total, rptSum(list, x=>x.total)) },
    { id:'last', label:'آخرین خرید', sort:r=>r.last, text:r=>rptDate(r.last), cell:r=>`<span class="num">${rptDate(r.last)}</span>` },
  ];
  return rptShell('خرید به تفکیک تأمین‌کننده', dentikTable('rptPurBySupplier', { cols, list, totals:true, emptyText:'در این بازه خریدی نیست', rowClick:r=>r.id ? `openCustomerProfile(${r.id})` : '' }));
}

/* ======================= فروش و مشتریان ======================= */
const rptExpertOf = s => s.ownerName || ((APP_USERS.find(u=>String(u.id)===String(s.ownerId))||{}).fullName) || '—';
function rptSalesByCustomerHtml(){
  const P = rptPeriod(), fin = FIN.loaded && canFin(), by = {};
  rptSaleLines(P.a, P.b).forEach(l=>{ const id = +l.s.customerId||0, r = by[id] || (by[id] = { id, name: l.s.customerName || rptPersonName(id), inv:new Set(), qty:0, net:0, tax:0, total:0, last:0 });
    r.inv.add(l.s.id); r.qty += l.qty; r.net += l.net; r.tax += l.tax; r.total += l.total; r.last = Math.max(r.last, l.k); });
  const list = Object.values(by); list.forEach(r=>{ r.paid = fin ? rptSum([...r.inv], id=>finSalePaid(id)) : 0; });
  const all = rptSum(list, r=>r.net);
  const cols = [
    { id:'name', label:'مشتری', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'inv', label:'تعداد فاکتور', sort:r=>r.inv.size, text:r=>r.inv.size, cell:r=>fmtNum(r.inv.size), total:L=>fmtNum(rptSum(L, r=>r.inv.size)) },
    rptQtyCol('qty', 'تعداد کالا', r=>r.qty), rptMoneyCol('net', 'فروش خالص', r=>r.net), rptMoneyCol('total', 'جمع با مالیات', r=>r.total),
    { id:'share', label:'سهم از فروش', sort:r=>r.net, text:r=>r.net, cell:r=>rptPct(r.net, all) },
    { id:'avg', label:'میانگین فاکتور', sort:r=>r.total/r.inv.size, text:r=>Math.round(r.total/r.inv.size), cell:r=>rptMoney(r.total/r.inv.size) },
    ...(fin ? [rptMoneyCol('paid', 'دریافت‌شده', r=>r.paid), rptMoneyCol('rest', 'مانده', r=>r.total - r.paid)] : []),
    { id:'last', label:'آخرین خرید', sort:r=>r.last, text:r=>rptDate(r.last), cell:r=>`<span class="num">${rptDate(r.last)}</span>` },
  ];
  return rptShell('فروش به تفکیک مشتری', dentikTable('rptSalesByCustomer', { cols, list, totals:true, emptyText:'در این بازه فروشی نیست', rowClick:r=>r.id ? `openCustomerProfile(${r.id})` : '' }));
}
/* روند ماهانهٔ فروش و مقایسه با همان ماه سال قبل */
function rptDiscountsHtml(){
  const P = rptPeriod();
  const all = SALES.filter(s=>{ const k = finKey(s.year, s.month, s.day); return k>=P.a && k<=P.b; }).map(s=>({ s, k:finKey(s.year, s.month, s.day), m:saleSums(saleItemsFor(s.id), saleCfgOf(s)) }));
  const list = all.filter(r=>r.m.disc>0), gross = rptSum(all, r=>r.m.gross), disc = rptSum(list, r=>r.m.disc);
  const cols = [
    { id:'no', label:'شماره', sort:r=>+saleNo(r.s), text:r=>saleNo(r.s), cell:r=>`<span class="num">${faDigits(saleNo(r.s))}</span>` },
    { id:'date', label:'تاریخ', sort:r=>r.k, text:r=>rptDate(r.k), cell:r=>`<span class="num">${rptDate(r.k)}</span>` },
    { id:'cust', label:'مشتری', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.s.customerName, text:r=>r.s.customerName, cell:r=>r.s.customerName||'—' },
    { id:'exp', label:'کارشناس', filter:true, sort:r=>rptExpertOf(r.s), text:r=>rptExpertOf(r.s), cell:r=>rptExpertOf(r.s) },
    rptMoneyCol('gross', 'مبلغ', r=>r.m.gross), rptMoneyCol('disc', 'تخفیف', r=>r.m.disc),
    { id:'pct', label:'درصد تخفیف', sort:r=>r.m.disc/r.m.gross, text:r=>Math.round(r.m.disc/r.m.gross*1000)/10, cell:r=>rptPct(r.m.disc, r.m.gross), total:L=>rptPct(rptSum(L, r=>r.m.disc), rptSum(L, r=>r.m.gross)) },
    rptMoneyCol('net', 'فروش خالص', r=>r.m.gross - r.m.disc),
  ];
  return rptShell('تخفیف‌ها', `${rptKpis([dbKpi('جمع تخفیف', fmtToman(disc), `${rptPct(disc, gross)} از کل فروش`), dbKpi('فاکتور با تخفیف', fmtNum(list.length), `از ${fmtNum(all.length)} فاکتور (${rptPct(list.length, all.length)})`),
      dbKpi('میانگین تخفیف هر فاکتور', list.length ? fmtToman(disc/list.length) : '—', list.length ? `${rptPct(disc, rptSum(list, r=>r.m.gross))} مبلغ همان فاکتورها` : '')])}
    ${dentikTable('rptDiscounts', { cols, list, totals:true, emptyText:'در این بازه فاکتوری با تخفیف نیست', rowClick:r=>`openSaleDetailModal(${r.s.id})` })}`);
}
/* مشتریان جدید (اولین خرید در همان ماه) در برابر تکراری */
function rptNewRepeatHtml(){
  const y = rptYear('rptNrYear'), yk = parseFa(y), first = {};
  Object.assign(first, custFirstBuy());   /* اولین فاکتور کالا؛ مشتری بدون آن قدیمی است */
  const M = MONTHS.map((mo, i)=>({ mo, i, buyers:new Set(), nw:new Set(), revN:0, revR:0 })), yearB = new Set(), yearN = new Set();
  SALES.forEach(s=>{ if(parseFa(s.year)!==yk) return; const i = MONTHS.indexOf(s.month); if(i<0) return; const r = M[i], mk = Math.floor(first[s.customerId]/100), isNew = mk===yk*100 + i+1, v = saleTotal(s.id);
    r.buyers.add(s.customerId); yearB.add(s.customerId); if(isNew){ r.nw.add(s.customerId); yearN.add(s.customerId); r.revN += v; } else r.revR += v; });
  const rep = r => r.buyers.size - r.nw.size;
  const cols = [
    { id:'mo', label:'ماه', align:'right', strong:true, sort:r=>r.i, text:r=>r.mo, cell:r=>r.mo },
    { id:'b', label:'خریدار', sort:r=>r.buyers.size, text:r=>r.buyers.size, cell:r=>fmtNum(r.buyers.size), total:()=>fmtNum(yearB.size) },
    { id:'n', label:'مشتری جدید', sort:r=>r.nw.size, text:r=>r.nw.size, cell:r=>fmtNum(r.nw.size), total:()=>fmtNum(yearN.size) },
    { id:'r', label:'مشتری تکراری', sort:rep, text:rep, cell:r=>fmtNum(rep(r)), total:()=>fmtNum(yearB.size - yearN.size) },
    { id:'rp', label:'سهم تکراری', sort:r=>r.buyers.size ? rep(r)/r.buyers.size : 0, text:r=>r.buyers.size ? Math.round(rep(r)/r.buyers.size*100) : '', cell:r=>rptPct(rep(r), r.buyers.size), total:()=>rptPct(yearB.size - yearN.size, yearB.size) },
    rptMoneyCol('revN', 'فروش به مشتری جدید', r=>r.revN), rptMoneyCol('revR', 'فروش به مشتری تکراری', r=>r.revR),
  ];
  return pageShell({ title:'مشتریان جدید و تکراری', tools:rptYearPick('rptNrYear'), body:`${rptKpis([dbKpi('خریدار در سال', fmtNum(yearB.size), ''), dbKpi('مشتری جدید', fmtNum(yearN.size), rptPct(yearN.size, yearB.size)), dbKpi('مشتری تکراری', fmtNum(yearB.size - yearN.size), rptPct(yearB.size - yearN.size, yearB.size))])}
    ${dentikTable('rptNewRepeat', { cols, list:M, totals:true, paging:false, emptyText:'' })}
    ${rptNote('مشتری جدید = اولین خریدش در همان ماه است؛ تکراری = پیش از آن ماه هم خرید داشته. ستون‌های جمع، تعداد یکتای مشتریان سال است. فروش با مالیات.')}` });
}
/* RFM: تازگی (روز از آخرین خرید)، تکرار و مبلغ در بازه؛ امتیاز ۱ تا ۵ نسبت به بقیهٔ مشتریان */
const RFM_SEG = [['champ','قهرمان','g'],['loyal','وفادار','g'],['new','تازه','b'],['risk','در خطر','a'],['lost','از دست رفته','r'],['normal','معمولی','n']];

/* ======================= مارکتینگ: هزینهٔ جذب و بازده ======================= */

/* ======================= عملکرد و مدیریت ======================= */
/* تسک‌ها به تفکیک مسئول: تسک‌های یک‌باره‌ای که تاریخشان در بازه است (تکراری‌ها شمرده نمی‌شوند) */
function rptTaskDateKey(a){ if(!['on','until','range'].includes(a.scheduleType) || !a.schYear || !a.schMonth) return null; return finKey(a.schYear, a.schMonth, a.schDay||'۱'); }
/* ریز تسک‌های یک مسئول در بازهٔ گزارش (کلیک روی ردیف گزارش‌های تسک)؛ همان‌جا باز می‌شود و دکمهٔ بازگشت دارد، هر ردیف خود تسک را باز می‌کند */
function rptTkGo(ownerId, title){ state.rptDrill = { rep:'tk', owner:String(ownerId||''), title }; render(); }
function rptTasksDrillHtml(){
  const d = state.rptDrill, P = rptPeriod();
  const list = MEETING_ACTIONS.filter(a=>{ const k = rptTaskDateKey(a); return k!==null && k>=P.a && k<=P.b && String(a.ownerId||'')===d.owner; }).sort((x, y)=>rptTaskDateKey(y) - rptTaskDateKey(x));
  const late = a => a.status!=='done' && isActionOverdue(a);
  const cols = [
    { id:'title', label:'تسک', align:'right', strong:true, keepDigits:true, filter:true, sort:a=>a.title||a.description||'', text:a=>a.title||a.description||'', cell:a=>mkEsc(a.title||a.description||'—') },
    { id:'due', label:'موعد', sort:a=>rptTaskDateKey(a), text:a=>scheduleLabel(a), cell:a=>`<span class="num">${scheduleLabel(a)}</span>` },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'], ['done','انجام‌شده'], ['in_progress','در حال انجام'], ['pending','انجام‌نشده']], match:(a, v)=>status3(a.status)===v, text:a=>ACTION_STATUS_LABEL[a.status]||'', cell:a=>processRunBadge({ status:a.status }) },
    { id:'late', label:'تأخیر', sort:a=>late(a) ? 1 : 0, text:a=>late(a) ? 'تأخیر' : '', cell:a=>late(a) ? stPill('تأخیر','r') : '—' },
  ];
  return rptShell(d.title || 'تسک‌های مسئول', `${dentikTable('rptTasksDrill', { cols, list, emptyText:'تسکی نیست', rowClick:a=>`openActionDetail(${a.id})` })}
    ${rptNote('تسک‌های یک‌بارهٔ این مسئول که تاریخشان در بازهٔ گزارش است؛ روی هر ردیف بزنید تا خود تسک باز شود.')}`);
}
function rptTasksByOwnerHtml(){
  if(state.rptDrill && state.rptDrill.rep==='tk') return rptTasksDrillHtml();
  const P = rptPeriod(), by = {};
  MEETING_ACTIONS.forEach(a=>{ const k = rptTaskDateKey(a); if(k===null || k<P.a || k>P.b) return; const id = a.ownerId || '';
    const r = by[id] || (by[id] = { id, name:(userById(id)||{}).fullName || 'بدون مسئول', n:0, done:0, prog:0, pend:0, late:0 });
    const s = status3(a.status); r.n++; if(s==='done') r.done++; else if(s==='in_progress') r.prog++; else r.pend++; if(isActionOverdue(a)) r.late++; });
  const list = Object.values(by), cnt = (id, label, f) => ({ id, label, sort:f, text:f, cell:r=>fmtNum(f(r)), total:L=>fmtNum(rptSum(L, f)) });
  const cols = [
    { id:'name', label:'مسئول', align:'right', strong:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    cnt('n', 'تسک', r=>r.n), cnt('done', 'انجام‌شده', r=>r.done), cnt('prog', 'در حال انجام', r=>r.prog), cnt('pend', 'انجام‌نشده', r=>r.pend),
    { id:'late', label:'تأخیر', sort:r=>r.late, text:r=>r.late, cell:r=>r.late ? stPill(fmtNum(r.late), 'r') : '۰', total:L=>fmtNum(rptSum(L, r=>r.late)) },
    { id:'pct', label:'درصد انجام', sort:r=>r.done/r.n, text:r=>Math.round(r.done/r.n*100), cell:r=>rptPct(r.done, r.n), total:L=>rptPct(rptSum(L, r=>r.done), rptSum(L, r=>r.n)) },
  ];
  const n = rptSum(list, r=>r.n), d = rptSum(list, r=>r.done), l = rptSum(list, r=>r.late);
  return rptShell('تسک‌ها به تفکیک مسئول', `${rptKpis([dbKpi('تسک در بازه', fmtNum(n), ''), dbKpi('انجام‌شده', fmtNum(d), rptPct(d, n)), dbKpi('با تأخیر', fmtNum(l), rptPct(l, n))])}
    ${dentikTable('rptTasksByOwner', { cols, list, totals:true, emptyText:'در این بازه تسکی نیست', rowClick:r=>`rptTkGo('${r.id}','${String(r.name).replace(/['\\]/g, '')}')` })}
    ${rptNote('تسک‌های یک‌باره (در تاریخ، تا تاریخ، بازه) که تاریخشان در بازه است؛ تسک‌های تکراری شمرده نمی‌شوند. تأخیر = موعد گذشته و انجام‌نشده.')}`);
}
/* اجرای فرایندها: تعداد، وضعیت و سن اجراهای باز (تاریخ پایان اجرا ثبت نمی‌شود؛ زمان چرخه از سن اجراهای باز دیده می‌شود) */
function rptProcessRunsHtml(){
  const P = rptPeriod(), today = finTodayNum(), by = {};
  ACTIVITY_LOGS.forEach(l=>{ const a = ACTIVITIES.find(x=>x.id===l.activityId); if(!a || !l.result) return; const d = runDataOf(l); if(!d || !d.status) return;
    const [y, m, dd] = String(l.date||'').split('-'), k = y && MONTHS.includes(m) ? finKey(y, m, dd||'۱') : null; if(k===null || k<P.a || k>P.b) return;
    const r = by[a.id] || (by[a.id] = { id:a.id, name:a.title || '—', dept:a.department || '', n:0, done:0, prog:0, pend:0, ages:[] });
    const s = status3(d.status); r.n++; if(s==='done') r.done++; else { if(s==='in_progress') r.prog++; else r.pend++; const day = mkDayNum(y, m, dd); if(day!==null) r.ages.push(today - day); } });
  const list = Object.values(by), avg = r => r.ages.length ? rptSum(r.ages, x=>x)/r.ages.length : null;
  const cnt = (id, label, f) => ({ id, label, sort:f, text:f, cell:r=>fmtNum(f(r)), total:L=>fmtNum(rptSum(L, f)) });
  const cols = [
    { id:'name', label:'فرایند', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'dept', label:'واحد', filter:true, sort:r=>r.dept, text:r=>r.dept, cell:r=>r.dept||'—' },
    cnt('n', 'اجرا', r=>r.n), cnt('done', 'انجام‌شده', r=>r.done), cnt('prog', 'در حال انجام', r=>r.prog), cnt('pend', 'انجام‌نشده', r=>r.pend),
    { id:'avg', label:'میانگین سن اجراهای باز (روز)', sort:r=>avg(r)||0, text:r=>avg(r)===null ? '' : Math.round(avg(r)), cell:r=>avg(r)===null ? '—' : fmtNum(Math.round(avg(r))) },
    { id:'max', label:'قدیمی‌ترین اجرای باز (روز)', sort:r=>r.ages.length ? Math.max(...r.ages) : 0, text:r=>r.ages.length ? Math.max(...r.ages) : '', cell:r=>r.ages.length ? fmtNum(Math.max(...r.ages)) : '—' },
  ];
  return rptShell('اجرای فرایندها', `${dentikTable('rptProcessRuns', { cols, list, totals:true, emptyText:'در این بازه اجرایی شروع نشده' })}
    ${rptNote('اجراهایی که در این بازه شروع شده‌اند. سن = روزهای گذشته از شروع تا امروز برای اجراهای باز. تاریخ پایان اجرا در نرم‌افزار ثبت نمی‌شود، پس زمان چرخهٔ اجراهای تمام‌شده هنوز قابل محاسبه نیست.')}`);
}
/* پیشرفت اهداف: هر نتیجهٔ کلیدی با پیشرفت (از مقدار پایه تا هدف) */
function rptOkrHtml(){
  const objName = id => (OKR_OBJECTIVES.find(o=>+o.id===+id)||{}).title || '—', objDept = id => (OKR_OBJECTIVES.find(o=>+o.id===+id)||{}).department || '';
  const list = OKR_KRS.map(k=>Object.assign({ k, obj:objName(k.objectiveId), dept:objDept(k.objectiveId), p:k.progress||0 }));
  const tone = p => p>=70 ? 'g' : p>=40 ? 'a' : 'r', n = v => `${fmtNum(v)}`;
  const cols = [
    { id:'obj', label:'هدف', align:'right', keepDigits:true, filter:true, sort:r=>r.obj, text:r=>r.obj, cell:r=>r.obj },
    { id:'dept', label:'واحد', filter:true, sort:r=>r.dept, text:r=>r.dept, cell:r=>r.dept||'—' },
    { id:'kr', label:'نتیجهٔ کلیدی', align:'right', strong:true, keepDigits:true, sort:r=>r.k.title, text:r=>r.k.title, cell:r=>r.k.title },
    { id:'owner', label:'مسئول', filter:true, sort:r=>(userById(r.k.ownerId)||{}).fullName||'', text:r=>(userById(r.k.ownerId)||{}).fullName||'', cell:r=>(userById(r.k.ownerId)||{}).fullName||'—' },
    { id:'base', label:'پایه', sort:r=>r.k.baseline, text:r=>r.k.baseline, cell:r=>n(r.k.baseline) },
    { id:'cur', label:'فعلی', sort:r=>r.k.current, text:r=>r.k.current, cell:r=>n(r.k.current) },
    { id:'target', label:'هدف', sort:r=>r.k.target, text:r=>r.k.target, cell:r=>`${n(r.k.target)}${r.k.unit ? ` <span class="fin-dim">${r.k.unit}</span>` : ''}` },
    { id:'p', label:'پیشرفت', sort:r=>r.p, text:r=>r.p, cell:r=>stPill(`${fmtNum(r.p)}٪`, tone(r.p)), total:L=>L.length ? `${fmtNum(Math.round(rptSum(L, r=>r.p)/L.length))}٪` : '—' },
  ];
  const objs = [...new Set(list.map(r=>r.k.objectiveId))].map(id=>{ const L = list.filter(r=>r.k.objectiveId===id); return rptSum(L, r=>r.p)/L.length; });
  const avgAll = list.length ? Math.round(rptSum(list, r=>r.p)/list.length) : 0;
  return pageShell({ title:'پیشرفت اهداف', body:`${rptKpis([dbKpi('میانگین پیشرفت', `${fmtNum(avgAll)}٪`, `${fmtNum(list.length)} نتیجهٔ کلیدی`), dbKpi('هدف', fmtNum(objs.length), `${fmtNum(objs.filter(p=>p>=70).length)} هدف بالای ۷۰٪`),
      dbKpi('عقب از برنامه', fmtNum(list.filter(r=>r.p<40).length), 'نتیجهٔ کلیدی زیر ۴۰٪')])}
    ${dentikTable('rptOkr', { cols, list, totals:true, emptyText:'نتیجهٔ کلیدی‌ای ثبت نشده', rowClick:()=>`nav('mgmt')` })}
    ${rptNote('پیشرفت = (فعلی − پایه) ÷ (هدف − پایه)، بین ۰ و ۱۰۰٪. سبز: ۷۰٪ و بیشتر، زرد: ۴۰ تا ۷۰٪، قرمز: زیر ۴۰٪.')}` });
}

/* ======================= ثبت در گروه‌ها و زیرگروه‌ها ======================= */
(function(){
  const G = RPT_GROUPS, fin = ()=>true, pur = ()=>canInv(), sal = ()=>canSales();
  const add = (g, after, items) => { const i = G[g].items.findIndex(x=>x[0]===after); G[g].items.splice(i<0 ? G[g].items.length : i+1, 0, ...items); };
  add('product', 'profit', [['abc','تحلیل ABC', ()=>sal() || pur(), rptAbcHtml]]);
  add('product', 'stock', [['stockAt','موجودی تعدادی', pur, rptStockQtyHtml], ['stockValue','موجودی مبلغی', ()=>pur() && perm('product.cost'), rptStockValueHtml], ['stockWh','موجودی به تفکیک انبار', ()=>pur() && whMany(), rptStockWhHtml], ['cardex','کاردکس کالا', pur, ()=>invReady(invCardexPageHtml)]]);
  add('product', 'dead', [['countDiff','اختلاف انبارگردانی', pur, rptCountDiffHtml]]);
  add('product', 'purInvoice', [['purSupplier','خرید به تفکیک تأمین‌کننده', pur, rptPurchasesBySupplierHtml]]);
  add('sale', 'byExpert', [['byCustomer','فروش به تفکیک مشتری', sal, rptSalesByCustomerHtml], ['discounts','تخفیف‌ها', sal, rptDiscountsHtml],
    ['newRepeat','مشتریان جدید و تکراری', sal, rptNewRepeatHtml]]);
  add('finance', 'equity', [['cashStmt','جریان وجوه نقد', fin, rptCashStmtHtml]]);
  add('finance', 'cash', [['forecast','پیش‌بینی نقدینگی', fin, rptForecastHtml]]);
  add('finance', 'units', [['budget','بودجه در برابر عملکرد', fin, rptBudgetHtml], ['vat','مالیات بر ارزش افزوده', fin, rptVatHtml]]);
  const acc = G.finance.items.find(x=>x[0]==='accounts'); if(acc) acc[1] = 'دفتر کل';
  G.perf = { key:'repPerfTab', items:[
    ['tasks','تسک‌ها به تفکیک مسئول', ()=>perm('task.view'), rptTasksByOwnerHtml],
    ['runs','اجرای فرایندها', ()=>perm('process.view'), rptProcessRunsHtml],
    ['okr','پیشرفت اهداف', ()=>perm('objective.view'), rptOkrHtml],
  ]};
})();
/* ======================= هزینه‌ها به تفکیک سرفصل ======================= */
/* حساب‌های هزینه و بهای تمام‌شده (کد ۵ تا ۹) زیر حساب کلشان؛ هر دو سطح از بزرگ به کوچک */
function rptExpensesHtml(){
  const P = rptPeriod(), unit = finScopeUnit(), by = {};
  rptLedger().lines.forEach(l=>{ if(!/^[5-9]/.test(String(l.code)) || l.entry.key<P.a || l.entry.key>P.b || (unit && (l.unitId||0)!==unit)) return;
    const k = l.code+'|'+l.name, r = by[k] || (by[k] = { code:String(l.code), name:l.name, v:0 }); r.v += l.debit - l.credit; });
  const leaves = Object.values(by).filter(r=>Math.round(r.v)), total = rptSum(leaves, r=>r.v);
  const kolOf = code => (FIN.coa||[]).find(c=>c.level===2 && code.startsWith(c.code)) || { code:code.slice(0, 2), name:'—' };
  const groups = {}; leaves.forEach(r=>{ const k = kolOf(r.code), g = groups[k.code] || (groups[k.code] = { k, rows:[], v:0 }); g.rows.push(r); g.v += r.v; });
  const G = Object.values(groups).sort((a,b)=>b.v-a.v); G.forEach(g=>g.rows.sort((a,b)=>b.v-a.v));
  const bar = v => `<span class="rpt-bar"><i style="width:${total ? Math.max(1, Math.round(v/total*100)) : 0}%"></i></span>`;
  const body = G.map(g=>`<tr class="fin-bt-group"><td class="fin-bt-name">${faDigits(g.k.code)} ${g.k.name}</td><td>${rptMoney(g.v)}</td><td>${rptPct(g.v, total)}</td><td>${bar(g.v)}</td></tr>
    ${g.rows.map(r=>`<tr><td class="fin-bt-name fin-child"><span class="fin-dim num">${faDigits(r.code)}</span> ${r.name}</td><td>${rptMoney(r.v)}</td><td>${rptPct(r.v, total)}</td><td>${bar(r.v)}</td></tr>`).join('')}`).join('');
  return rptShell('هزینه‌ها به تفکیک سرفصل', `${rptKpis([dbKpi('جمع هزینه‌ها', fmtToman(total), `${fmtNum(leaves.length)} سرفصل`), ...G.slice(0, 3).map(g=>dbKpi(g.k.name, fmtToman(g.v), rptPct(g.v, total)))])}
    <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt rpt-exp"><thead><tr><th class="fin-bt-name">سرفصل</th><th>مبلغ</th><th>سهم</th><th></th></tr></thead><tbody>
      ${body || '<tr><td class="fin-bt-name fin-dim" colspan="4">در این بازه هزینه‌ای نیست</td></tr>'}
      ${G.length ? `<tr class="fin-bt-net"><td class="fin-bt-name">جمع هزینه‌ها</td><td>${rptMoney(total)}</td><td>${rptPct(total, total)}</td><td></td></tr>` : ''}</tbody></table></div>
    ${rptNote('هزینه‌ها و بهای تمام‌شده (حساب‌های کد ۵ تا ۹) زیر حساب کل خودشان در درخت حساب‌ها، هر دو سطح از بزرگ‌ترین. شامل پرداخت‌های هزینه‌ای، خریدهای هزینه‌ای، بهای تمام‌شدهٔ فروش و کسری و مصرف انبار.')}`, finUnitPicker());
}

/* ======================= تب‌های گزارش (دو سطح: تب › گزارش) ======================= */
/* گزارش‌های گروه‌های قبلی با شناسه‌شان؛ تب‌ها از همین‌ها ساخته می‌شوند */
const RPT_ITEM = {};
['product','sale','finance','perf'].forEach(g=>RPT_GROUPS[g].items.forEach(it=>{ RPT_ITEM[it[0]] = it; }));
const finRpt = () => FIN.allUnits || !FIN.loaded;
const mkRpt = fn => ()=>{ if(!MK.loaded) loadMkData().then(render); return fn(); };
Object.assign(RPT_ITEM, {
  expenses:['expenses','به تفکیک سرفصل', ()=>true, rptExpensesHtml],
  /* مارکتینگ */
  mkDash:['mkDash','داشبورد', ()=>canMk(), mkRpt(()=>mkOverviewHtml()), true],
  funnel:['funnel','قیف فروش', ()=>funnelReportAllowed(), ()=>pageSalesFunnel()],
  mkOverall:['mkOverall','گزارش جامع', ()=>canMk(), mkRpt(()=>mkReportsHtml())],
  mkCampaigns:['mkCampaigns','کمپین‌ها', ()=>canMk(), mkRpt(()=>mkCampaignsHtml(true))],
  mkAds:['mkAds','تبلیغات‌ها', ()=>canMk(), mkRpt(()=>mkAdsHtml(true))],
  mkChannels:['mkChannels','کانال‌ها', ()=>permAny(['report.sales','report.mkt']), ()=>pageCustomerReports('channels')],
  /* فروش: گزارش جامع (ماهانهٔ لید، مشتری، فروش و هزینهٔ جذب) */
  overall:['overall','گزارش جامع', ()=>permAny(['report.sales','report.mkt']), ()=>pageCustomerReports('comprehensive')],
  /* مالی */
  pl:['pl','سود و زیان', ()=>true, rptPlHtml],
  wcTurn:['wcTurn','گردش سرمایه', ()=>true, rptWcTurnHtml],
  incomeTax:['incomeTax','مالیات بر عملکرد', ()=>true, rptIncomeTaxHtml],
  bottleneck:['bottleneck','گلوگاه فرایندها', ()=>perm('process.view'), ()=>rptBottleneckHtml()],
});
/* نام‌های کوتاه در زیرتب‌ها (عنوان تب اصلی موضوع را می‌گوید) */
const RPT_LABELS = { accReview:'دفتر کل',
  tasks:'تسک', okr:'هدف', runs:'فرایند', bottleneck:'گلوگاه',
  stockAt:'موجودی', stock:'گردش کالا', dead:'کالای راکد', countDiff:'انبارگردانی', abc:'تحلیل ABC',
  funnel:'قیف فروش', surveys:'نظرسنجی', newRepeat:'تکرار خرید',
  mkOverall:'خلاصه', mkCampaigns:'کمپین', mkAds:'تبلیغات', mkChannels:'کانال',
  purInvoice:'فاکتور', purProduct:'کالا', purSupplier:'تأمین‌کننده',
  overall:'خلاصه', byInvoice:'فاکتور', byProduct:'کالا', profit:'سود کالا', byCustomer:'مشتری', byExpert:'کارشناس', seller:'فروشنده', byExpert:'فروشنده', discounts:'تخفیف',
  cash:'گردش وجه', debtors:'گردش اشخاص', personItems:'مرور اشخاص', forecast:'پیش‌بینی نقدینگی', wcTurn:'گردش سرمایه',
  pl:'سود و زیان', balance:'ترازنامه', cashStmt:'جریان وجوه نقد', trial:'تراز آزمایشی', journal:'دفتر روزنامه', accounts:'دفتر کل',
  expenses:'هزینه', units:'واحد', budget:'بودجه', incomeTax:'مالیات عملکرد', vat:'ارزش افزوده' };
/* تب اصلی: [id, عنوان, گزارش‌ها, شرط تب, صفحهٔ دادهٔ آن] — بقیهٔ گزارش‌های قبلی فعلاً برداشته شده‌اند */
/* ترتیب تب‌ها همان ترتیب منو؛ گزارش‌های هر تب: داشبورد ← کار روزانه ← تحلیل */
const RPT_TABS = [
  ['perf','عملیات', ['tasks','okr','runs','bottleneck'], null, 'meetingActionsAdmin'],
  ['stock','انبار', ['stockAt','stock','dead','countDiff','abc']],
  ['crm','فرصت', ['funnel','newRepeat','surveys'], null, 'marketingLab'],
  ['mkt','بازاریابی', ['mkDash','mkOverall','mkCampaigns','mkAds','mkChannels'], null, 'marketingLab'],
  ['purchase','خرید', ['purInvoice','purProduct','purSupplier']],
  ['sales','فروش', ['byInvoice','byProduct','byCustomer','seller','discounts']],
  /* خدمات: همان گزارش‌های فروش فقط برای فاکتورهای خدمات (فروش = فقط کالا؛ گزارش‌های مالی = هر دو) */
  ['services','خدمات', ['byInvoice','byProduct','byCustomer','seller']],
  ['treasury','مالی', ['cash','debtors','personItems','forecast','wcTurn'], finRpt, 'finance'],
  ['statements','حسابداری', ['pl','profit','balance','cashStmt','trial','journal','accounts','expenses','units','budget','vat'], finRpt, 'finance'],
];
(function(){
  RPT_TABS.forEach(([id, , ids])=>{ RPT_GROUPS[id] = { key:'rep'+id[0].toUpperCase()+id.slice(1)+'Tab', items: ids.map(x=>RPT_ITEM[x]).filter(Boolean).map(it=>{ const c = it.slice(); if(RPT_LABELS[c[0]]) c[1] = RPT_LABELS[c[0]]; return c; }) }; });
  /* هر گروه گزارش یک تیک دارد (گزارش › <گروه>) */
  DOMAINS.reports.tabs = RPT_TABS.map(([id, label, ids, gate, leaf])=>[id, label, ()=>perm('report.' + id) && (!gate || gate()) && rptGroupVisible(id), leaf || 'purchasing',
    ()=>{ invEnsure(); if(canFin()) finEnsure(); return gate ? finReady(()=>pageRptGroup(id)) : pageRptGroup(id); }]);
})();

/* ======================= داشبورد هر تب گزارش =======================
   اولین گزارش هر تب «داشبورد» است: شاخص‌ها و چند فهرست کوتاه از همان بخش. بقیهٔ گزارش‌ها فقط جدول استاندارد‌اند (کارت‌هایشان برداشته می‌شود). */
const rdList = (title, rows, empty) => { const max = Math.max(1, ...rows.map(r=>Math.abs(r[2]||0)));
  return `<div class="card card-pad rd-panel"><div class="settings-h">${title}</div>${rows.length ? rows.map(([l, v, n])=>`<div class="rd-row"><span class="rd-l">${l}</span><span class="rpt-bar"><i style="width:${Math.round(Math.abs(n||0)/max*100)}%"></i></span><b class="num">${v}</b></div>`).join('') : `<div class="de-hint">${empty||'داده‌ای نیست'}</div>`}</div>`; };
const rdTop = (obj, n) => Object.entries(obj).sort((a,b)=>b[1]-a[1]).slice(0, n||5);
let RPT_DASH_RAW = false;   /* ویجت‌های داشبورد اصلی همین محاسبه‌ها را بدون صفحهٔ گزارش می‌گیرند */
function rptDash(title, tiles, panels, tools){
  if(RPT_DASH_RAW) return { title, tiles, panels };
  return pageShell({ title, tools: tools===undefined ? rptTools() : tools, body:`${rptKpis(tiles)}<div class="rd-grid">${panels.join('')}</div>` });
}
const rptInP = (P, s) => { const k = finKey(s.year, s.month, s.day); return k>=P.a && k<=P.b; };
const RPT_DASH = {
  sales(){
    const P = rptPeriod(), L = rptSaleLines(P.a, P.b), inv = SALES.filter(s=>s.docType==='invoice' && rptInP(P, s) && rptSvcOk(s)), fin = FIN.loaded && canFin();
    const net = rptSum(L, l=>l.net), tot = rptSum(inv, s=>saleTotal(s.id)), disc = rptSum(L, l=>l.disc);
    const byP = {}, byC = {}, byE = {}, byM = {};
    L.forEach(l=>{ byP[l.pname] = (byP[l.pname]||0) + l.net; const c = l.s.customerName||'—'; byC[c] = (byC[c]||0) + l.net; const e = rptExpertOf(l.s); byE[e] = (byE[e]||0) + l.net; const m = l.s.month; byM[m] = (byM[m]||0) + l.net; });
    const due = fin ? rptSum(inv, s=>Math.max(0, saleTotal(s.id) - finSalePaid(s.id))) : null;
    return rptDash('داشبورد فروش', [dbKpi('فروش خالص', fmtToman(net), 'پس از تخفیف، بدون مالیات'), dbKpi('تعداد فاکتور', fmtNum(inv.length), inv.length ? `میانگین ${fmtToman(tot/inv.length)}` : ''),
      dbKpi('تخفیف', fmtToman(disc), rptPct(disc, net + disc) + ' از مبلغ'), ...(due===null ? [] : [dbKpi('دریافت‌نشده', fmtToman(due), 'مانده فاکتورهای همین دوره')])],
      [rdList('پرفروش‌ترین کالاها', rdTop(byP).map(([k, v])=>[k, fmtToman(v), v])), rdList('مشتریان برتر', rdTop(byC).map(([k, v])=>[k, fmtToman(v), v])),
       rdList('فروش به تفکیک کارشناس', rdTop(byE, 8).map(([k, v])=>[k, fmtToman(v), v])), rdList('فروش ماهانه', MONTHS.filter(m=>byM[m]).map(m=>[m, fmtToman(byM[m]), byM[m]]))]);
  },
  stock(){
    const P = rptPeriod(), endK = rptEndKey(P), cost = perm('product.cost'), { st } = invCompute();
    const rows = invStockProducts().map(p=>{ const s = st[p.id]; const R = s ? s.rows.filter(e=>e.key<=endK) : []; const last = R[R.length-1]; return { p, q: last ? last.balance : 0, v: last ? Math.max(0, last.balance)*last.unit : 0 }; });
    const byV = {}, byCat = {}; rows.forEach(r=>{ if(r.v) byV[r.p.name] = r.v; byCat[r.p.category||'—'] = (byCat[r.p.category||'—']||0) + (cost ? r.v : Math.max(0, r.q)); });
    const outs = rows.filter(r=>r.q<=0).map(r=>[r.p.name, invQtyFmt(r.q), 1]);
    return rptDash('داشبورد کالا و انبار', [...(cost ? [dbKpi('ارزش موجودی', fmtToman(rptSum(rows, r=>r.v)), `در ${rptDate(endK)}`)] : []), dbKpi('کالای موجود', fmtNum(rows.filter(r=>r.q>0).length), `از ${fmtNum(rows.length)} کالای انباری`),
      dbKpi('ناموجود', fmtNum(rows.filter(r=>r.q===0).length), ''), dbKpi('موجودی منفی', fmtNum(rows.filter(r=>r.q<0).length), 'نیاز به اصلاح')],
      [...(cost ? [rdList('بیشترین ارزش موجودی', rdTop(byV).map(([k, v])=>[k, fmtToman(v), v]))] : []), rdList(cost ? 'ارزش موجودی به تفکیک دسته' : 'تعداد موجودی به تفکیک دسته', rdTop(byCat, 8).map(([k, v])=>[k, cost ? fmtToman(v) : invQtyFmt(v), v])),
       rdList('ناموجود و منفی', outs.slice(0, 8), 'همهٔ کالاها موجودند')]);
  },
  purchase(){
    const P = rptPeriod(), list = (INV.purchases||[]).filter(p=>p.key>=P.a && p.key<=P.b), inv = list.filter(p=>p.docType!=='return'), ret = list.filter(p=>p.docType==='return');
    const byS = {}, byI = {}; inv.forEach(p=>{ const n = invSupplierName(p)||'—'; byS[n] = (byS[n]||0) + invPurchaseTotal(p.id);
      invItemsOf(p.id).forEach(i=>{ const k = i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : `${(finCat(i.catId)||{}).name||'هزینه'} (هزینه)`; byI[k] = (byI[k]||0) + invLineNet(i); }); });
    const due = rptSum(inv, p=>Math.max(0, invPurchaseTotal(p.id) - invPaid(p.id).paid));
    return rptDash('داشبورد خرید', [dbKpi('خرید دوره', fmtToman(rptSum(inv, p=>invPurchaseTotal(p.id))), `${fmtNum(inv.length)} فاکتور`), dbKpi('برگشت از خرید', fmtToman(-rptSum(ret, p=>invPurchaseTotal(p.id))), `${fmtNum(ret.length)} سند`),
      dbKpi('پرداخت‌نشده', fmtToman(due), 'مانده خریدهای همین دوره')],
      [rdList('تأمین‌کنندگان اصلی', rdTop(byS).map(([k, v])=>[k, fmtToman(v), v])), rdList('بیشترین خرید', rdTop(byI).map(([k, v])=>[k, fmtToman(v), v]))]);
  },
  statements(){
    const P = rptPeriod(), acc = rptAccounts(P.a, P.b), endAcc = rptAccounts(0, rptEndKey(P));
    const flow = re => -rptSum(acc.filter(r=>re.test(r.code)), r=>r.debit - r.credit);
    const rev = flow(/^4/), cogs = -flow(/^5/), exp = -flow(/^[6-9]/), bal = (re, sg) => sg*rptSum(endAcc.filter(r=>re.test(r.code)), r=>r.close);
    const assets = bal(/^1/, 1), liab = bal(/^2/, -1), cash = rptSum(endAcc.filter(r=>r.code===RPT_ACC.cash[0]), r=>r.close);
    return rptDash('داشبورد صورت‌های مالی', [dbKpi('درآمد', fmtToman(rev), 'در این دوره'), dbKpi('سود ناخالص', fmtToman(rev - cogs), rptPct(rev - cogs, rev) + ' حاشیه'), dbKpi('سود (زیان) خالص', fmtToman(rev - cogs - exp), rptPct(rev - cogs - exp, rev) + ' از درآمد'), dbKpi('موجودی نقد و بانک', fmtToman(cash), `در ${rptDate(rptEndKey(P))}`)],
      [rdList('سود و زیان دوره', [['درآمدها', fmtToman(rev), rev], ['بهای تمام‌شده', fmtToman(cogs), cogs], ['هزینه‌ها', fmtToman(exp), exp], ['سود (زیان) خالص', fmtToman(rev - cogs - exp), rev - cogs - exp]]),
       rdList('ترازنامه در پایان دوره', [['دارایی‌ها', fmtToman(assets), assets], ['بدهی‌ها', fmtToman(liab), liab], ['حقوق صاحبان سرمایه', fmtToman(assets - liab), assets - liab]])]);
  },
  treasury(){
    const P = rptPeriod(), accs = finAccountsInScope(), cashL = rptLedger().lines.filter(l=>l.code===RPT_ACC.cash[0] && l.entry.key>=P.a && l.entry.key<=P.b && l.entry.kind!=='transfer');
    const open = finTxnsInScope().filter(t=>!finDone(t) && t.kind!=='transfer'), soon = open.filter(t=>{ const n = finDueDays(t); return n!==null && n<=28; });
    return rptDash('داشبورد تراکنش', [dbKpi('موجودی امروز', fmtToman(rptSum(accs, a=>finAccBalance(a.id))), `${fmtNum(accs.length)} حساب`), dbKpi('ورود دوره', fmtToman(rptSum(cashL, l=>l.debit)), ''), dbKpi('خروج دوره', fmtToman(rptSum(cashL, l=>l.credit)), ''),
      dbKpi('خالص چهار هفتهٔ آینده', fmtToman(rptSum(soon, t=>t.kind==='receipt' ? t.amount : -t.amount)), 'دریافت و پرداخت‌های باز')],
      [rdList('موجودی حساب‌ها', accs.map(a=>[a.name, fmtToman(finAccBalance(a.id)), finAccBalance(a.id)]).sort((a,b)=>b[2]-a[2])), rdList('اسناد باز تا چهار هفتهٔ آینده', soon.sort((a,b)=>(finDueDays(a)??0)-(finDueDays(b)??0)).slice(0, 8).map(t=>[`${finKindLabel(t.kind)} — ${finSubject(t)}`, fmtToman(t.amount), t.amount]), 'سند بازی نیست')]);
  },
  costs(){
    const P = rptPeriod(), by = {}; rptLedger().lines.forEach(l=>{ if(!/^[5-9]/.test(String(l.code)) || l.entry.key<P.a || l.entry.key>P.b) return; by[l.name] = (by[l.name]||0) + l.debit - l.credit; });
    const tot = rptSum(Object.values(by), v=>v), y = getCurrentPersianYMD().year, m = MONTHS.indexOf(getCurrentPersianYMD().month)+1;
    const cats = FIN.cats.filter(c=>c.type==='expense' || c.type==='purchase'), bud = rptSum(cats, c=>finBudgetSum(c.id, null, y, 1, m)), act = rptSum(cats, c=>finActual(c, null, y, 1, m).done);
    const over = cats.map(c=>{ const b = finBudgetSum(c.id, null, y, 1, m), a = finActual(c, null, y, 1, m).done; return [c.name, b ? a/b : 0, b]; }).filter(x=>x[2]).sort((a,b)=>b[1]-a[1]).slice(0, 6);
    return rptDash('داشبورد هزینه و بودجه', [dbKpi('هزینه‌های دوره', fmtToman(tot), `${fmtNum(Object.keys(by).length)} سرفصل`), dbKpi('مصرف بودجهٔ هزینه', rptPct(act, bud), `تا پایان ${MONTHS[m-1]} ${y}`), dbKpi('مانده بودجه', fmtToman(bud - act), '')],
      [rdList('بزرگ‌ترین هزینه‌ها', rdTop(by, 6).map(([k, v])=>[k, fmtToman(v), v])), rdList('بیشترین مصرف بودجه', over.map(([k, p])=>[k, rptPct(p, 1), p]), 'بودجه‌ای تعیین نشده')]);
  },
  perf(){
    const P = rptPeriod(), T = MEETING_ACTIONS.filter(a=>{ const k = rptTaskDateKey(a); return k!==null && k>=P.a && k<=P.b; }), done = T.filter(a=>status3(a.status)==='done').length, late = T.filter(isActionOverdue).length;
    const byO = {}; T.forEach(a=>{ const n = (userById(a.ownerId)||{}).fullName || '—'; byO[n] = byO[n] || [0, 0]; byO[n][0]++; if(status3(a.status)==='done') byO[n][1]++; });
    const okr = OKR_KRS.length ? Math.round(rptSum(OKR_KRS, k=>k.progress||0)/OKR_KRS.length) : null;
    const runs = ACTIVITY_LOGS.filter(l=>{ const d = l.result ? runDataOf(l) : null; return d && d.status && status3(d.status)!=='done'; }).length;
    return rptDash('داشبورد عملکرد', [dbKpi('تسک در دوره', fmtNum(T.length), `${rptPct(done, T.length)} انجام‌شده`), dbKpi('با تأخیر', fmtNum(late), ''), dbKpi('اجرای باز فرایند', fmtNum(runs), ''), dbKpi('پیشرفت اهداف', okr===null ? '—' : `${fmtNum(okr)}٪`, `${fmtNum(OKR_KRS.length)} نتیجهٔ کلیدی`)],
      [rdList('درصد انجام تسک به تفکیک مسئول', Object.entries(byO).map(([k, [n, d]])=>[k, `${fmtNum(d)}/${fmtNum(n)}`, d/n]).sort((a,b)=>b[2]-a[2]).slice(0, 8)),
       rdList('پیشرفت اهداف', OKR_OBJECTIVES.map(o=>{ const K = OKR_KRS.filter(k=>k.objectiveId===o.id); const p = K.length ? Math.round(rptSum(K, k=>k.progress||0)/K.length) : 0; return [o.title, `${fmtNum(p)}٪`, p]; }).sort((a,b)=>b[2]-a[2]).slice(0, 8))]);
  },
};
/* اولین زیرتب هر تب داشبورد است؛ کارت‌های شاخص هر گزارش نگه داشته می‌شوند (12k_reports_layout برای گزارش بی‌کارت از جمع جدول کارت می‌سازد) */
function rptStripKpis(html){ const t = document.createElement('template'); t.innerHTML = html; t.content.querySelectorAll('.db-kpis').forEach(n=>n.remove()); return t.innerHTML; }
const RPT_DASH_OF = { sales:'sales', stock:'stock', purchase:'purchase', statements:'statements', treasury:'treasury', perf:'perf' };
(function(){
  RPT_TABS.forEach(([id])=>{ const G = RPT_GROUPS[id]; if(!G) return;
    const d = RPT_DASH[RPT_DASH_OF[id]];
    if(d) G.items.unshift(['dash', 'داشبورد', ()=>G.items.some(it=>it[0]!=='dash' && it[2]()), d]); });
})();
