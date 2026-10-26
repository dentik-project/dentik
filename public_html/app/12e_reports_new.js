/* ======================= گزارش‌های تازه (استاندارد) =======================
   CRM: تبدیل مراحل، پیش‌بینی فروش، دلایل از دست رفتن، سرعت پیگیری، RFM، کوهورت، ارزش مشتری (CLV/CAC)، روند NPS
   کالا و خرید: گردش موجودی (DIO)، نقطهٔ سفارش، حاشیهٔ سود دسته، روند قیمت خرید
   حسابداری: سربه‌سر، نسبت‌های مالی، انحراف بودجه · منابع انسانی: غیبت و تأخیر، مانده مرخصی، هزینهٔ نیرو
   کارها: تسک به‌موقع · ارتباطات: عملکرد گفتگو. همه با بازهٔ مشترک گزارش‌ها (rptPeriod). */
const rnKeyDay = k => k ? mkDayNum(String(Math.floor(k/10000)), MONTHS[Math.floor(k%10000/100)-1], String(k%100)) : null;
const rnSaleKey = s => finKey(s.year, s.month, s.day);
const rnIsoKey = iso => { if(!iso) return 0; const f = isoToFaDateTime(iso); const m = toLatinDigits(String(f.date||'')).match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/); return m ? +m[1]*10000 + +m[2]*100 + +m[3] : 0; };
const rnIso = k => { const [gy, gm, gd] = j2g(Math.floor(k/10000), Math.floor(k%10000/100), k%100); return `${gy}-${String(gm).padStart(2,'0')}-${String(gd).padStart(2,'0')}`; };
const rnNum = (id, label, f, fmt) => ({ id, label, sort:r=>f(r)||0, text:r=>f(r)===null||f(r)===undefined ? '' : f(r), cell:r=>{ const v = f(r); return v===null||v===undefined ? '—' : (fmt ? fmt(v) : fmtNum(Math.round(v))); } });
const rnPctCol = (id, label, a, b) => ({ id, label, sort:r=>b(r) ? a(r)/b(r) : -1, text:r=>b(r) ? Math.round(a(r)/b(r)*100) : '', cell:r=>rptPct(a(r), b(r)) });
const rnDays = v => v===null ? '—' : `${fmtNum(Math.round(v*10)/10)} روز`;
const rnInvoices = () => SALES.filter(s=>s.docType==='invoice' && rptSvcOk(s));
const rnMkReady = () => { if(!MK.loaded) loadMkData().then(render); return MK.loaded; };
const rnWait = t => rptShell(t, '<div class="tf-note">در حال دریافت…</div>');

/* ---------- CRM ---------- */
/* تبدیل مراحل: فرصت‌های ثبت‌شده در بازه که به هر مرحله رسیده‌اند (یا جلوتر رفته‌اند)، نرخ تبدیل به مرحلهٔ بعد و سن فرصت‌های باز */
function rptStageConvHtml(){
  if(!rnMkReady()) return rnWait('تبدیل مراحل');
  const P = rptPeriod(), today = finTodayNum(), idx = st => MK_STAGES.findIndex(x=>x[0]===st);
  const L = MK.leads.filter(o=>{ const k = finKey(o.year, o.month, o.day); return k>=P.a && k<=P.b; });
  const rows = MK_STAGES.map(([st, label], i)=>{
    const reached = L.filter(o=>idx(o.stage) >= i || (o.status==='won' && i<=idx('sale'))).length;
    const open = L.filter(o=>o.stage===st && o.status==='open'), lost = L.filter(o=>o.stage===st && o.status==='lost').length;
    const ages = open.map(o=>{ const d = mkDayNum(o.year, o.month, o.day); return d===null ? null : today - d; }).filter(x=>x!==null);
    return { i, label, reached, open:open.length, lost, age: ages.length ? ages.reduce((s, x)=>s+x, 0)/ages.length : null };
  });
  rows.forEach((r, i)=>{ r.next = rows[i+1] ? rows[i+1].reached : null; });
  const won = L.filter(o=>o.status==='won').length;
  const cols = [
    { id:'st', label:'مرحله', align:'right', strong:true, sort:r=>r.i, text:r=>r.label, cell:r=>r.label },
    rnNum('reached', 'رسیده به این مرحله', r=>r.reached), rnPctCol('ofAll', 'از کل فرصت‌ها', r=>r.reached, ()=>L.length),
    { id:'conv', label:'تبدیل به مرحلهٔ بعد', sort:r=>r.next===null||!r.reached ? -1 : r.next/r.reached, text:r=>r.next===null ? '' : r.next, cell:r=>r.next===null ? '—' : rptPct(r.next, r.reached) },
    rnNum('open', 'باز در این مرحله', r=>r.open), rnNum('lost', 'ازدست‌رفته در این مرحله', r=>r.lost), rnNum('age', 'میانگین سن فرصت‌های باز', r=>r.age, rnDays),
  ];
  return rptShell('تبدیل مراحل', `${rptKpis([dbKpi('فرصت در بازه', fmtNum(L.length), ''), dbKpi('موفق', fmtNum(won), rptPct(won, L.length)), dbKpi('ازدست‌رفته', fmtNum(L.filter(o=>o.status==='lost').length), rptPct(L.filter(o=>o.status==='lost').length, L.length))])}
    ${dentikTable('rptStageConv', { cols, list:rows, paging:false, emptyText:'' })}
    ${rptNote('فرصت‌هایی که تاریخ ثبتشان در بازه است. «رسیده» = در همین مرحله یا جلوتر. سن = روزهای گذشته از ثبت فرصت تا امروز برای فرصت‌های باز همان مرحله (تاریخ ورود به هر مرحله ذخیره نمی‌شود).')}`);
}
/* پیش‌بینی فروش: ارزش فرصت‌های باز × احتمال مرحله؛ ارزش = جمع قیمت کالاهای فرصت، وگرنه میانگین فاکتور ۱۲ ماه گذشته */
const RN_STAGE_PROB = { consult:0.1, follow:0.25, visit:0.5, inform:0.6, sale:0.9, survey:1, happy:1 };
function rptSalesForecastHtml(){
  if(!rnMkReady()) return rnWait('پیش‌بینی فروش');
  const today = finTodayNum(), inv = rnInvoices().filter(s=>{ const d = rnKeyDay(rnSaleKey(s)); return d!==null && today - d <= 365; });
  const aov = inv.length ? inv.reduce((t, s)=>t + saleTotal(s.id), 0) / inv.length : 0;
  const val = o => { const v = (o.productIds||[]).reduce((t, id)=>t + ((PRODUCTS.find(p=>String(p.id)===String(id))||{}).price||0), 0); return v || aov; };
  const open = MK.leads.filter(o=>o.status==='open');
  const by = {}; open.forEach(o=>{ const r = by[o.stage] || (by[o.stage] = { st:o.stage, n:0, value:0 }); r.n++; r.value += val(o); });
  const rows = MK_STAGES.filter(([st])=>by[st]).map(([st, label], i)=>({ i, label, n:by[st].n, value:by[st].value, p:RN_STAGE_PROB[st]||0, w:by[st].value*(RN_STAGE_PROB[st]||0) }));
  const owners = {}; open.forEach(o=>{ const id = o.ownerId||''; const r = owners[id] || (owners[id] = { name:(userById(id)||{}).fullName || o.legacyOwner || 'بدون مسئول', n:0, w:0 }); r.n++; r.w += val(o)*(RN_STAGE_PROB[o.stage]||0); });
  const tw = rptSum(rows, r=>r.w), tv = rptSum(rows, r=>r.value);
  const cols = [
    { id:'st', label:'مرحله', align:'right', strong:true, sort:r=>r.i, text:r=>r.label, cell:r=>r.label },
    { id:'n', label:'فرصت باز', sort:r=>r.n, text:r=>r.n, cell:r=>fmtNum(r.n), total:L=>fmtNum(rptSum(L, r=>r.n)) },
    rptMoneyCol('value', 'ارزش', r=>r.value), { id:'p', label:'احتمال', sort:r=>r.p, text:r=>Math.round(r.p*100), cell:r=>rptPct(r.p, 1) }, rptMoneyCol('w', 'پیش‌بینی (وزنی)', r=>r.w),
  ];
  const oCols = [{ id:'name', label:'مسئول', align:'right', strong:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name }, { id:'n', label:'فرصت باز', sort:r=>r.n, text:r=>r.n, cell:r=>fmtNum(r.n) }, rptMoneyCol('w', 'پیش‌بینی (وزنی)', r=>r.w)];
  return rptShell('پیش‌بینی فروش', `${rptKpis([dbKpi('فرصت باز', fmtNum(open.length), ''), dbKpi('ارزش کل', fmtToman(tv), ''), dbKpi('پیش‌بینی وزنی', fmtToman(tw), rptPct(tw, tv) + ' از ارزش'), dbKpi('میانگین فاکتور', fmtToman(aov), '۱۲ ماه گذشته')])}
    ${dentikTable('rptForecast', { cols, list:rows, totals:true, paging:false, emptyText:'فرصت بازی نیست' })}
    <div style="height:12px"></div>${dentikTable('rptForecastOwner', { title:'به تفکیک مسئول', cols:oCols, list:Object.values(owners), totals:true, paging:false, emptyText:'—' })}
    ${rptNote('همهٔ فرصت‌های باز (بدون توجه به بازه). ارزش هر فرصت = جمع قیمت کالاهای انتخاب‌شده در فرصت؛ اگر کالایی ندارد میانگین فاکتورهای ۱۲ ماه گذشته. احتمال مرحله‌ها: مشاوره ۱۰٪، پیگیری ۲۵٪، مراجعه ۵۰٪، اطلاع‌رسانی ۶۰٪، فروش ۹۰٪.')}`);
}
/* دلایل از دست رفتن: به تفکیک دلیل، مسئول و کانال */
/* ریز یک ردیف گزارش دلایل از دست رفتن: فهرست اشخاص (فرصت‌ها)؛ با انتخاب ردیف‌ها، «ارسال پیامک گروهی» */
const oppProductNames = o => { try{ return oppProducts(o).join('، '); }catch(e){ return ''; } };
function rptLostPeopleHtml(L, d, mode){
  const keyOf = o => mode==='owner' ? ((userById(o.ownerId)||{}).fullName || o.legacyOwner || 'بدون مسئول') : mode==='channel' ? (mktChannelName(o.channelId) || '—') : (o.lostReason || 'بدون دلیل');
  const rows = L.filter(o=>keyOf(o)===d.key);
  const cust = o => o.customerId ? custById(o.customerId) : null;
  const mobile = o => (cust(o) && cust(o).phone) || o.phone || '';
  const cols = [
    { id:'name', label:'شخص', align:'right', strong:true, filter:true, text:o=>(cust(o)||{}).name || o.name || '', cell:o=>cust(o) ? customerLinkHtml(o.customerId, cust(o).name) : mkEsc(o.name||'—') },
    { id:'phone', label:'موبایل', text:mobile, cell:o=>mobile(o) ? `<span class="num">${faDigits(mobile(o))}</span>` : '<span class="fin-dim">—</span>' },
    { id:'reason', label:'دلیل', align:'right', filter:true, text:o=>o.lostReason||'بدون دلیل', cell:o=>mkEsc(o.lostReason||'بدون دلیل') },
    { id:'owner', label:'مسئول', filter:true, text:o=>(userById(o.ownerId)||{}).fullName || o.legacyOwner || '', cell:o=>mkEsc((userById(o.ownerId)||{}).fullName || o.legacyOwner || '—') },
    { id:'channel', label:'کانال', filter:true, text:o=>mktChannelName(o.channelId)||'', cell:o=>mkEsc(mktChannelName(o.channelId)||'—') },
    { id:'src', label:'شیوهٔ آشنایی', filter:true, text:o=>o.sourceDetail || mktChannelName(o.channelId) || '', cell:o=>mkEsc(o.sourceDetail || mktChannelName(o.channelId) || '—') },
    { id:'prod', label:'محصول مورد علاقه', align:'right', keepDigits:true, filter:true, text:o=>oppProductNames(o), cell:o=>mkEsc(oppProductNames(o) || '—') },
    { id:'kind', label:'نوع', text:o=>o.kind==='repeat' ? 'خرید مجدد' : 'جدید', cell:o=>o.kind==='repeat' ? 'خرید مجدد' : 'جدید' },
    { id:'stage', label:'مرحلهٔ آخر', text:o=>mkLabel(MK_STAGES, o.stage), cell:o=>mkLabel(MK_STAGES, o.stage) || '—' },
    { id:'created', label:'تاریخ ثبت', sort:o=>finKey(o.year, o.month, o.day||'۱'), text:o=>fmtDateShort(o.day, o.month, o.year), cell:o=>o.year ? fmtDateShort(o.day, o.month, o.year) : '—' },
    { id:'note', label:'توضیحات', align:'right', keepDigits:true, filter:true, ellipsis:true, text:o=>o.note||'', cell:o=>mkEsc(o.note||'—') },
    { id:'date', label:'تاریخ بستن', sort:o=>o.closeYear ? finKey(o.closeYear, o.closeMonth, o.closeDay||'۱') : finKey(o.year, o.month, o.day), text:o=>fmtDateShort(o.closeDay||o.day, o.closeMonth||o.month, o.closeYear||o.year), cell:o=>fmtDateShort(o.closeDay||o.day, o.closeMonth||o.month, o.closeYear||o.year) },
  ];
  const canSms = perm('smsMessage.send');
  const toSms = list => smsSendToPeople(list.map(o=>({ name:(cust(o)||{}).name || o.name || '', mobile:mobile(o), customerId:o.customerId||0 })));
  return rptShell(`${d.key}`, `${dentikTable('rptLostPeople', { cols, list:rows, select:true, bulkActions: canSms ? [['ارسال پیامک گروهی', toSms]] : [], emptyText:'کسی نیست', rowClick:o=>`openMkLead(${o.id})` })}
    ${rptNote(canSms ? 'چند نفر را انتخاب کنید و «ارسال پیامک گروهی» را بزنید؛ همان فهرست به صفحهٔ ارسال گروهی می‌رود.' : '')}`);
}
function rptLostReasonsHtml(){
  if(!rnMkReady()) return rnWait('دلایل از دست رفتن');
  const P = rptPeriod(), L = MK.leads.filter(o=>o.status==='lost' && (k=>k>=P.a && k<=P.b)(o.closeYear ? finKey(o.closeYear, o.closeMonth, o.closeDay||'۱') : finKey(o.year, o.month, o.day)));
  const mode = rptMode('rnLostBy', [['reason','دلیل'],['owner','مسئول'],['channel','کانال']]);
  if(state.rptDrill && state.rptDrill.rep==='lost') return rptLostPeopleHtml(L, state.rptDrill, mode);
  const keyOf = o => mode==='owner' ? ((userById(o.ownerId)||{}).fullName || o.legacyOwner || 'بدون مسئول') : mode==='channel' ? (mktChannelName(o.channelId) || '—') : (o.lostReason || 'بدون دلیل');
  const by = {}; L.forEach(o=>{ const k = keyOf(o); const r = by[k] || (by[k] = { k, n:0, reasons:{} }); r.n++; r.reasons[o.lostReason||'بدون دلیل'] = (r.reasons[o.lostReason||'بدون دلیل']||0) + 1; });
  const top = r => Object.entries(r.reasons).sort((a, b)=>b[1]-a[1]).slice(0, 3).map(([k, v])=>`${k} (${fmtNum(v)})`).join('، ');
  const cols = [
    { id:'k', label:({ reason:'دلیل', owner:'مسئول', channel:'کانال' })[mode], align:'right', strong:true, filter:true, sort:r=>r.k, text:r=>r.k, cell:r=>r.k },
    { id:'n', label:'فرصت ازدست‌رفته', sort:r=>r.n, text:r=>r.n, cell:r=>fmtNum(r.n), total:X=>fmtNum(rptSum(X, r=>r.n)) }, rnPctCol('pct', 'سهم', r=>r.n, ()=>L.length),
    ...(mode==='reason' ? [] : [{ id:'top', label:'دلیل‌های اصلی', align:'right', text:top, cell:top }]),
  ];
  const toggle = viewToggleHtml(mode, `state.rnLostBy='%V%';render()`, [['reason','دلیل'],['owner','مسئول'],['channel','کانال']]);
  return rptShell('دلایل از دست رفتن', `${dentikTable('rptLost', { cols, list:Object.values(by), totals:true, emptyText:'در این بازه فرصتی از دست نرفته', rowClick:r=>`state.rptDrill={rep:'lost',key:'${String(r.k).replace(/\\/g,'').replace(/'/g,"\\'").replace(/"/g,'&quot;')}'};render()` })}
    ${rptNote('فرصت‌های ازدست‌رفته با تاریخ بستن (وگرنه تاریخ ثبت) در بازه.')}`, toggle);
}
/* سرعت پیگیری: فاصلهٔ ثبت فرصت تا اولین اقدام انجام‌شده */
let RN_SPEED = { key:'', rows:null, busy:false };
function rptSpeedToLeadHtml(){
  if(!rnMkReady()) return rnWait('سرعت پیگیری');
  const P = rptPeriod(), key = `${P.a}-${P.b}`;
  if(RN_SPEED.key!==key && !RN_SPEED.busy){ RN_SPEED.busy = true; api(`mk_interactions_list&a=${P.a}&b=${Math.max(P.b, P.a)}`).then(r=>{ RN_SPEED.rows = r||[]; RN_SPEED.key = key; }).catch(()=>{ RN_SPEED.rows = []; RN_SPEED.key = key; }).finally(()=>{ RN_SPEED.busy = false; render(); }); }
  if(!RN_SPEED.rows || RN_SPEED.key!==key) return rnWait('سرعت پیگیری');
  const first = {}; RN_SPEED.rows.forEach(x=>{ if(+x.done!==1 || !x.done_at) return; const k = rnIsoKey(x.done_at); if(!first[x.lead_id] || k < first[x.lead_id]) first[x.lead_id] = k; });
  const L = MK.leads.filter(o=>{ const k = finKey(o.year, o.month, o.day); return k>=P.a && k<=P.b; });
  const by = {}; let n = 0, same = 0, d1 = 0, none = 0, sum = 0;
  L.forEach(o=>{ const id = o.ownerId||''; const r = by[id] || (by[id] = { name:(userById(id)||{}).fullName || o.legacyOwner || 'بدون مسئول', n:0, done:0, same:0, d1:0, sum:0 }); r.n++;
    const f = first[o.id]; if(!f){ none++; return; } const dd = Math.max(0, rnKeyDay(f) - mkDayNum(o.year, o.month, o.day)); r.done++; r.sum += dd; if(dd===0){ r.same++; same++; } if(dd<=1){ r.d1++; d1++; } n++; sum += dd; });
  const cols = [
    { id:'name', label:'مسئول', align:'right', strong:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    rnNum('n', 'فرصت', r=>r.n), rnNum('done', 'پیگیری‌شده', r=>r.done), rnPctCol('same', 'همان روز', r=>r.same, r=>r.done), rnPctCol('d1', 'تا یک روز', r=>r.d1, r=>r.done),
    rnNum('avg', 'میانگین فاصله', r=>r.done ? r.sum/r.done : null, rnDays),
  ];
  return rptShell('سرعت پیگیری', `${rptKpis([dbKpi('میانگین فاصله تا اولین پیگیری', rnDays(n ? sum/n : null), ''), dbKpi('همان روز', rptPct(same, n), `${fmtNum(same)} فرصت`), dbKpi('تا یک روز', rptPct(d1, n), ''), dbKpi('بدون پیگیری انجام‌شده', fmtNum(none), rptPct(none, L.length))])}
    ${dentikTable('rptSpeed', { cols, list:Object.values(by), totals:false, emptyText:'در این بازه فرصتی ثبت نشده' })}
    ${rptNote('فاصله = از روز ثبت فرصت تا روز اولین اقدامِ «انجام‌شده» (تماس، پیام، …) برای همان فرصت، به روز. فرصت‌های ثبت‌شده در بازه.')}`);
}
/* RFM: تازگی (روز از آخرین خرید)، تکرار (تعداد فاکتور) و مبلغ — امتیاز ۱ تا ۵ نسبت به بقیه، و بخش‌بندی */
function rnRfmRows(P){
  const today = rnKeyDay(Math.min(P.b, finKey(getCurrentPersianYMD().year, getCurrentPersianYMD().month, getCurrentPersianYMD().day))) || finTodayNum();
  const by = {}; rnInvoices().forEach(s=>{ const k = rnSaleKey(s); if(k>P.b || !s.customerId) return; const r = by[s.customerId] || (by[s.customerId] = { id:+s.customerId, name:s.customerName||'', last:0, f:0, m:0, first:k }); r.f++; r.m += saleTotal(s.id); if(k>r.last) r.last = k; if(k<r.first) r.first = k; });
  const rows = Object.values(by).filter(r=>r.last>=P.a || P.a===0);
  rows.forEach(r=>{ r.rec = today - (rnKeyDay(r.last)||today); });
  const score = (arr, f, low) => { const s = arr.map(f).sort((a, b)=>a-b); return v => { const i = s.findIndex(x=>x>=v); const q = Math.min(4, Math.floor((i<0 ? s.length-1 : i) / Math.max(1, s.length) * 5)); return low ? 5 - q : q + 1; }; };
  const R = score(rows, r=>r.rec, true), F = score(rows, r=>r.f), M = score(rows, r=>r.m);
  rows.forEach(r=>{ r.r = R(r.rec); r.fs = F(r.f); r.ms = M(r.m);
    r.seg = r.r>=4 && r.fs>=4 ? 'champ' : r.fs>=4 ? 'loyal' : r.r>=4 && r.f<=1 ? 'new' : r.r<=2 && r.fs>=3 ? 'risk' : r.r<=1 ? 'lost' : 'normal'; });
  return rows;
}
function rptRfmHtml(){
  const P = rptPeriod(), rows = rnRfmRows({ a:0, b:P.b });
  const seg = id => RFM_SEG.find(s=>s[0]===id) || RFM_SEG[5];
  const cols = [
    { id:'name', label:'مشتری', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>customerLinkHtml(r.id, r.name) },
    { id:'seg', label:'بخش', filter:'select', options:[['all','همه'], ...RFM_SEG.map(s=>[s[0], s[1]])], match:(r,v)=>r.seg===v, sort:r=>r.seg, text:r=>seg(r.seg)[1], cell:r=>stPill(seg(r.seg)[1], seg(r.seg)[2]) },
    rnNum('rec', 'روز از آخرین خرید', r=>r.rec), rnNum('f', 'تعداد خرید', r=>r.f), rptMoneyCol('m', 'جمع خرید', r=>r.m),
    { id:'score', label:'امتیاز R-F-M', sort:r=>r.r*100 + r.fs*10 + r.ms, text:r=>`${r.r}${r.fs}${r.ms}`, cell:r=>`<span class="num">${faDigits(r.r)}-${faDigits(r.fs)}-${faDigits(r.ms)}</span>` },
  ];
  const cnt = id => rows.filter(r=>r.seg===id).length, mon = id => rptSum(rows.filter(r=>r.seg===id), r=>r.m);
  return rptShell('تحلیل RFM', `${rptKpis(RFM_SEG.map(([id, label])=>dbKpi(label, fmtNum(cnt(id)), `${rptPct(mon(id), rptSum(rows, r=>r.m))} از فروش`)))}
    ${dentikTable('rptRfm', { cols, list:rows, emptyText:'مشتری‌ای با خرید نیست' })}
    ${rptNote('همهٔ خریدهای هر مشتری تا پایان بازه. امتیاز ۱ تا ۵ در مقایسه با بقیهٔ مشتریان (۵ = بهترین). قهرمان: تازه و پرتکرار؛ وفادار: پرتکرار؛ تازه: خرید اول اخیر؛ در خطر: قبلاً پرتکرار ولی مدتی است نخریده؛ از دست رفته: خیلی وقت است نخریده.')}`);
}
/* کوهورت ماندگاری: مشتریان هر ماه (اولین خرید) و درصدی که در ماه‌های بعد دوباره خریده‌اند */
function rptCohortHtml(){
  const y = parseFa(rptYear('rnCohYear')), firstBy = {}, buys = {};
  Object.assign(firstBy, custFirstBuy()); rnInvoices().forEach(s=>{ const k = rnSaleKey(s), c = s.customerId; if(!c) return; (buys[c] = buys[c] || new Set()).add(Math.floor(k/10000)*12 + Math.floor(k%10000/100) - 1); });
  const rows = MONTHS.map((m, i)=>{ const idx = y*12 + i, custs = Object.keys(firstBy).filter(c=>Math.floor(firstBy[c]/10000)*12 + Math.floor(firstBy[c]%10000/100) - 1===idx);
    const r = { i, m, n:custs.length }; for(let j=1; j<=6; j++) r['m'+j] = custs.filter(c=>buys[c].has(idx + j)).length; r.any = custs.filter(c=>[...buys[c]].some(x=>x>idx)).length; return r; });
  const cols = [
    { id:'m', label:'ماه اولین خرید', align:'right', strong:true, sort:r=>r.i, text:r=>r.m, cell:r=>r.m }, rnNum('n', 'مشتری جدید', r=>r.n),
    ...[1,2,3,4,5,6].map(j=>({ id:'m'+j, label:`ماه ${faDigits(j)}`, sort:r=>r.n ? r['m'+j]/r.n : 0, text:r=>r['m'+j], cell:r=>r.n ? `<span class="rn-heat" style="--p:${Math.round(r['m'+j]/r.n*100)}">${rptPct(r['m'+j], r.n)}</span>` : '—' })),
    rnPctCol('any', 'خرید دوباره (تا امروز)', r=>r.any, r=>r.n),
  ];
  return pageShell({ title:'کوهورت ماندگاری', tools:rptYearPick('rnCohYear'), body:`${dentikTable('rptCohort', { cols, list:rows, paging:false, emptyText:'' })}
    ${rptNote('هر ردیف مشتریانی است که اولین خریدشان در آن ماه بوده؛ ستون «ماه ۱» یعنی چند درصدشان یک ماه بعد دوباره خریده‌اند و … .')}` });
}
DT_RIGHT_SELECTS.push('rnCohYear');
/* ارزش مشتری: CLV (میانگین خرید هر مشتری تا امروز) و CAC (هزینهٔ تبلیغ ÷ مشتری جدید) به تفکیک کانال جذب */
function rptClvHtml(){
  if(!rnMkReady()) return rnWait('ارزش مشتری');
  const P = rptPeriod(), da = rnKeyDay(P.a) ?? -1e9, db = rnKeyDay(P.b) ?? 1e9, ctx = mkCtx();
  const tot = {}; rnInvoices().forEach(s=>{ if(s.customerId) tot[s.customerId] = (tot[s.customerId]||0) + saleTotal(s.id); });
  const chOf = id => (custById(+id)||{}).channelId || '';
  const by = {}; Object.keys(tot).forEach(c=>{ const ch = chOf(c); const r = by[ch] || (by[ch] = { ch, n:0, rev:0 }); r.n++; r.rev += tot[c]; });
  const rows = Object.values(by).map(r=>{ const m = r.ch ? mkMetrics(da, db, { channelId:r.ch }, ctx) : null; const clv = r.n ? r.rev/r.n : 0, cac = m && m.newCustomers ? m.cost/m.newCustomers : null;
    return { ...r, name: r.ch ? mktChannelName(r.ch) : 'بدون کانال', clv, cac, cost: m ? m.cost : 0, newC: m ? m.newCustomers : 0, ratio: cac ? clv/cac : null }; });
  const all = mkMetrics(da, db, null, ctx), n = rptSum(rows, r=>r.n), rev = rptSum(rows, r=>r.rev);
  const cols = [
    { id:'name', label:'کانال جذب', align:'right', strong:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name }, rnNum('n', 'مشتری', r=>r.n),
    rptMoneyCol('clv', 'CLV (میانگین خرید هر مشتری)', r=>r.clv, { total:()=>rptMoney(n ? rev/n : 0) }), rptMoneyCol('cost', 'هزینهٔ تبلیغ در بازه', r=>r.cost), rnNum('newC', 'مشتری جدید در بازه', r=>r.newC),
    { id:'cac', label:'CAC', sort:r=>r.cac||0, text:r=>r.cac===null ? '' : Math.round(r.cac), cell:r=>r.cac===null ? '—' : rptMoney(r.cac) },
    { id:'ratio', label:'CLV ÷ CAC', sort:r=>r.ratio||0, text:r=>r.ratio===null ? '' : Math.round(r.ratio*10)/10, cell:r=>r.ratio===null ? '—' : stPill(`${(Math.round(r.ratio*10)/10).toLocaleString('fa-IR')}×`, r.ratio>=3 ? 'g' : r.ratio>=1 ? 'a' : 'r') },
  ];
  return rptShell('ارزش مشتری', `${rptKpis([dbKpi('CLV', fmtToman(n ? rev/n : 0), 'میانگین کل خرید هر مشتری'), dbKpi('CAC', all.newCustomers ? fmtToman(all.cost/all.newCustomers) : '—', 'هزینهٔ تبلیغ ÷ مشتری جدید در بازه'), dbKpi('CLV ÷ CAC', all.newCustomers && all.cost ? `${(Math.round((n ? rev/n : 0)/(all.cost/all.newCustomers)*10)/10).toLocaleString('fa-IR')}×` : '—', 'بالای ۳ خوب است')])}
    ${dentikTable('rptClv', { cols, list:rows, totals:true, emptyText:'خریدی ثبت نشده' })}
    ${rptNote('CLV = جمع همهٔ خریدهای مشتریان هر کانال تا امروز ÷ تعداد آن‌ها. CAC = هزینهٔ تبلیغات همان کانال در بازه ÷ مشتری جدیدی که در بازه از آن کانال آمده. نسبت ۳ به بالا یعنی جذب مشتری سودآور است.')}`);
}
/* روند NPS و رضایت به تفکیک ماه */
function rptNpsTrendHtml(){
  const y = rptYear('rnNpsYear'), R = surveyRows().filter(r=>parseFa(r.y)===parseFa(y));
  const rows = MONTHS.map((m, i)=>{ const L = R.filter(r=>r.m===m), s = surveyStats(L), np = L.filter(r=>r.nps!==null);
    return { i, m, n:s.n, nps:s.nps, avg:s.avg, prom:np.filter(r=>r.nps>=9).length, pas:np.filter(r=>r.nps>=7 && r.nps<=8).length, det:np.filter(r=>r.nps<=6).length }; });
  const S = surveyStats(R);
  const cols = [
    { id:'m', label:'ماه', align:'right', strong:true, sort:r=>r.i, text:r=>r.m, cell:r=>r.m }, rnNum('n', 'نظرسنجی', r=>r.n),
    { id:'nps', label:'NPS', sort:r=>r.nps===null ? -999 : r.nps, text:r=>r.nps===null ? '' : r.nps, cell:r=>r.nps===null ? '—' : stPill(svNpsFmt(r.nps), r.nps>=50 ? 'g' : r.nps>=0 ? 'a' : 'r') },
    rnNum('prom', 'مروج (۹–۱۰)', r=>r.prom), rnNum('pas', 'خنثی (۷–۸)', r=>r.pas), rnNum('det', 'منتقد (۰–۶)', r=>r.det),
    { id:'avg', label:'میانگین رضایت', sort:r=>r.avg||0, text:r=>r.avg===null ? '' : r.avg, cell:r=>svAvgFmt(r.avg) },
  ];
  return pageShell({ title:'روند NPS', tools:rptYearPick('rnNpsYear'), body:`${rptKpis([dbKpi('NPS سال', svNpsFmt(S.nps), `${fmtNum(S.n)} نظرسنجی`), dbKpi('میانگین رضایت', svAvgFmt(S.avg), '')])}
    ${dentikTable('rptNpsTrend', { cols, list:rows, paging:false, emptyText:'' })}${rptNote('NPS = درصد مروج‌ها منهای درصد منتقدها؛ بالای ۵۰ عالی، زیر صفر نگران‌کننده.')}` });
}
DT_RIGHT_SELECTS.push('rnNpsYear');

/* ---------- کالا و خرید ---------- */
/* گردش موجودی و روزهای موجودی (DIO): بهای فروش‌رفته ÷ میانگین ارزش موجودی */
function rptDioHtml(){
  const P = rptPeriod(), { st } = invCompute(), days = Math.max(1, (rnKeyDay(P.b) ?? finTodayNum()) - (rnKeyDay(P.a) ?? finTodayNum()) + 1), costOk = perm('product.cost');
  const valAt = (s, k) => { const L = s.rows.filter(e=>e.key<=k); const e = L[L.length-1]; return e ? Math.max(0, e.balance)*e.unit : 0; };
  const rows = invStockProducts().map(p=>{ const s = st[p.id]; if(!s) return null;
    const cogs = s.rows.filter(e=>e.type==='sale' && e.key>=P.a && e.key<=P.b).reduce((t, e)=>t + (-e.qty)*e.unitCost, 0), sold = s.rows.filter(e=>e.type==='sale' && e.key>=P.a && e.key<=P.b).reduce((t, e)=>t - e.qty, 0);
    const avgInv = (valAt(s, P.a - 1) + valAt(s, P.b)) / 2; if(!cogs && !avgInv) return null;
    const turn = avgInv ? cogs/avgInv : null; return { p, cogs, sold, avgInv, turn, dio: turn ? days/turn : null }; }).filter(Boolean);
  const tc = rptSum(rows, r=>r.cogs), ti = rptSum(rows, r=>r.avgInv), tt = ti ? tc/ti : null;
  const cols = [
    rptCatCol(r=>r.p), { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name },
    rptQtyCol('sold', 'فروش (تعداد)', r=>r.sold), ...(costOk ? [rptMoneyCol('cogs', 'بهای فروش‌رفته', r=>r.cogs), rptMoneyCol('avgInv', 'میانگین موجودی (ارزش)', r=>r.avgInv)] : []),
    rnNum('turn', 'گردش (بار)', r=>r.turn, v=>(Math.round(v*10)/10).toLocaleString('fa-IR')), rnNum('dio', 'روزهای موجودی', r=>r.dio, rnDays),
  ];
  return rptShell('گردش موجودی', `${rptKpis([dbKpi('گردش کل', tt===null ? '—' : `${(Math.round(tt*10)/10).toLocaleString('fa-IR')} بار`, `در ${fmtNum(days)} روز`), dbKpi('روزهای موجودی (DIO)', rnDays(tt ? days/tt : null), 'به طور میانگین هر کالا چند روز در انبار می‌ماند')])}
    ${dentikTable('rptDio', { cols, list:rows, emptyText:'در این بازه گردشی نیست' })}
    ${rptNote('گردش = بهای تمام‌شدهٔ فروش‌رفته در بازه ÷ میانگین ارزش موجودی (اول و آخر بازه). روزهای موجودی = روزهای بازه ÷ گردش. هرچه کمتر، کالا سریع‌تر فروش می‌رود.')}`);
}
/* نقطهٔ سفارش و هشدار کمبود: فروش روزانهٔ ۹۰ روز گذشته × زمان تأمین + حداقل موجودی */
function rptReorderHtml(){
  const { st } = invCompute(), today = finTodayNum();
  const rows = invStockProducts().map(p=>{ const s = st[p.id] || { qty:0, rows:[] };
    const sold90 = s.rows.filter(e=>e.type==='sale' && (rnKeyDay(e.key) ?? 0) >= today - 90).reduce((t, e)=>t - e.qty, 0), daily = Math.max(0, sold90)/90;
    const lead = p.leadDays || 14, min = p.minStock || 0, rop = Math.ceil(daily*lead + min), qty = s.qty, cover = daily ? Math.max(0, qty)/daily : null;
    const status = qty<=0 && (daily || min) ? 'out' : qty<=rop && (daily || min) ? 'low' : cover!==null && cover<=lead*1.5 ? 'soon' : 'ok';
    return { p, qty, daily, lead, min, rop, cover, status, need: Math.max(0, Math.ceil(daily*lead*2 + min - qty)) }; }).filter(r=>r.daily || r.min || r.qty);
  const lab = { out:['تمام شده','r'], low:['زیر نقطهٔ سفارش','r'], soon:['به‌زودی','a'], ok:['کافی','g'] };
  const cols = [
    rptCatCol(r=>r.p), { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name },
    { id:'st', label:'وضعیت', filter:'select', options:[['all','همه'], ...Object.entries(lab).map(([k, v])=>[k, v[0]])], match:(r,v)=>r.status===v, sort:r=>['out','low','soon','ok'].indexOf(r.status), text:r=>lab[r.status][0], cell:r=>stPill(...lab[r.status]) },
    rptQtyCol('qty', 'موجودی', r=>r.qty), rnNum('daily', 'فروش روزانه', r=>r.daily, v=>(Math.round(v*100)/100).toLocaleString('fa-IR')), rnNum('cover', 'کافی برای', r=>r.cover, rnDays),
    rnNum('lead', 'زمان تأمین (روز)', r=>r.lead), rptQtyCol('rop', 'نقطهٔ سفارش', r=>r.rop), rptQtyCol('need', 'پیشنهاد خرید', r=>r.need),
  ];
  const n = k => rows.filter(r=>r.status===k).length;
  return rptShell('نقطهٔ سفارش', `${rptKpis([dbKpi('تمام شده', fmtNum(n('out')), ''), dbKpi('زیر نقطهٔ سفارش', fmtNum(n('low')), ''), dbKpi('به‌زودی', fmtNum(n('soon')), '')])}
    ${dentikTable('rptReorder', { cols, list:rows.sort((a, b)=>['out','low','soon','ok'].indexOf(a.status) - ['out','low','soon','ok'].indexOf(b.status)), emptyText:'کالای انباری با فروش نیست' })}
    ${rptNote('فروش روزانه = میانگین ۹۰ روز گذشته. نقطهٔ سفارش = فروش روزانه × زمان تأمین + حداقل موجودی (هر دو از فرم کالا؛ زمان تأمینِ خالی = ۱۴ روز). پیشنهاد خرید = برای دو برابر زمان تأمین.')}`, '');
}
/* حاشیهٔ سود به تفکیک دسته */
function rptMarginByCatHtml(){
  if(state.rptDrill && state.rptDrill.rep==='sl') return rptSalesLinesDrillHtml();
  const P = rptPeriod(), by = {};
  rptSaleLines(P.a, P.b).forEach(l=>{ const c = rptCatOf(l.pname) || 'بدون دسته'; const r = by[c] || (by[c] = { c, qty:0, net:0, cost:0, prods:new Set() }); r.qty += l.s.docType==='return' ? -l.qty : l.qty; r.net += l.net; r.cost += l.stock ? l.cost : 0; r.prods.add(l.pkey); });
  const rows = Object.values(by), tn = rptSum(rows, r=>r.net), tc = rptSum(rows, r=>r.cost);
  const cols = [
    { id:'c', label:'دسته', align:'right', strong:true, filter:true, sort:r=>r.c, text:r=>r.c, cell:r=>r.c }, rnNum('p', 'کالا', r=>r.prods.size), rptQtyCol('qty', 'تعداد فروش', r=>r.qty),
    rptMoneyCol('net', 'فروش خالص', r=>r.net), rptMoneyCol('cost', 'بهای تمام‌شده', r=>r.cost), rptMoneyCol('gp', 'سود ناخالص', r=>r.net - r.cost),
    { id:'mg', label:'حاشیهٔ سود', sort:r=>r.net ? (r.net-r.cost)/r.net : 0, text:r=>r.net ? Math.round((r.net-r.cost)/r.net*100) : '', cell:r=>rptPct(r.net - r.cost, r.net), total:()=>rptPct(tn - tc, tn) },
    rnPctCol('share', 'سهم از فروش', r=>r.net, ()=>tn),
  ];
  return rptShell('حاشیهٔ سود دسته', `${rptKpis([dbKpi('فروش خالص', fmtToman(tn), ''), dbKpi('سود ناخالص', fmtToman(tn - tc), rptPct(tn - tc, tn) + ' حاشیه')])}
    ${dentikTable('rptMarginCat', { cols, list:rows, totals:true, emptyText:'در این بازه فروشی نیست', rowClick:r=>`rptSlGo('c','${String(r.c).replace(/\\/g,'').replace(/'/g,"\\'").replace(/"/g,'&quot;')}','${String(r.c).replace(/\\/g,'').replace(/'/g,"\\'").replace(/"/g,'&quot;')}')` })}${rptNote('حاشیهٔ سود = (فروش خالص − بهای تمام‌شده) ÷ فروش خالص. خدمات و کالای غیرانباری بها ندارند. برند در فرم کالا ثبت نمی‌شود؛ اگر اضافه شود همین گزارش به تفکیک برند هم ساخته می‌شود.')}`);
}
/* سود خدمات: فروش، بهای تمام‌شده و سود هر خدمت (ردیف‌های غیرانباری) */
function rptSvcProfitHtml(){
  const P = rptPeriod(), by = {};
  rptSaleLines(P.a, P.b).filter(l=>!l.stock).forEach(l=>{ const r = by[l.pkey] || (by[l.pkey] = { name:l.pname, qty:0, net:0, cost:0, inv:new Set() }); r.qty += l.s.docType==='return' ? -l.qty : l.qty; r.net += l.net; r.cost += l.cost; r.inv.add(l.s.id); });
  const rows = Object.values(by), tn = rptSum(rows, r=>r.net), tc = rptSum(rows, r=>r.cost);
  const cols = [
    { id:'name', label:'خدمت', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name }, rnNum('inv', 'فاکتور', r=>r.inv.size), rptQtyCol('qty', 'تعداد', r=>r.qty),
    rptMoneyCol('net', 'فروش خالص', r=>r.net), rptMoneyCol('cost', 'هزینهٔ مستقیم', r=>r.cost), rptMoneyCol('gp', 'سود', r=>r.net - r.cost),
    { id:'mg', label:'حاشیهٔ سود', sort:r=>r.net ? (r.net-r.cost)/r.net : 0, text:r=>r.net ? Math.round((r.net-r.cost)/r.net*100) : '', cell:r=>rptPct(r.net - r.cost, r.net), total:()=>rptPct(tn - tc, tn) },
    rnPctCol('share', 'سهم از فروش', r=>r.net, ()=>tn),
  ];
  return rptShell('سود خدمات', `${rptKpis([dbKpi('فروش خدمات', fmtToman(tn), ''), dbKpi('سود خدمات', fmtToman(tn - tc), rptPct(tn - tc, tn) + ' حاشیه')])}
    ${dentikTable('rptSvcProfit', { cols, list:rows, totals:true, emptyText:'در این بازه خدمتی فروخته نشده' })}${rptNote('ردیف‌های غیرانباری (خدمات) از فاکتورهای فروش بازه؛ هزینهٔ مستقیم = بهای ثبت‌شده برای همان ردیف.')}`);
}
/* داشبورد محصول: سود کالا، سود دسته و خدمات در بازه */
function rptProductDashHtml(){
  const P = rptPeriod(), L = rptSaleLines(P.a, P.b), cost = perm('product.cost');
  const byP = {}, byC = {}, bySvc = {};
  L.forEach(l=>{ const g = l.net - (l.stock ? l.cost : 0), k = l.pname;
    if(l.stock){ byP[k] = (byP[k]||0) + (cost ? g : l.net); const c = rptCatOf(l.pname) || 'بدون دسته'; byC[c] = (byC[c]||0) + (cost ? g : l.net); } else bySvc[k] = (bySvc[k]||0) + l.net; });
  const net = rptSum(L, l=>l.net), gp = rptSum(L, l=>l.net - (l.stock ? l.cost : 0)), svc = rptSum(L.filter(l=>!l.stock), l=>l.net);
  const what = cost ? 'سود' : 'فروش';
  return rptDash('داشبورد محصول', [dbKpi('فروش خالص', fmtToman(net), ''), ...(cost ? [dbKpi('سود ناخالص', fmtToman(gp), rptPct(gp, net) + ' حاشیه')] : []), dbKpi('فروش خدمات', fmtToman(svc), rptPct(svc, net) + ' از فروش')],
    [rdList(`${what} برترین کالاها`, rdTop(byP).map(([k, v])=>[k, fmtToman(v), v])), rdList(`${what} به تفکیک دسته`, rdTop(byC, 8).map(([k, v])=>[k, fmtToman(v), v])), rdList('خدمات پرفروش', rdTop(bySvc).map(([k, v])=>[k, fmtToman(v), v]))]);
}
/* روند قیمت خرید هر کالا: اولین، آخرین، کمترین، بیشترین و میانگین قیمت واحد در بازه */
function rptPurPriceHtml(){
  const P = rptPeriod(), by = {};
  (INV.purchases||[]).filter(p=>p.docType!=='return' && p.key>=P.a && p.key<=P.b).sort((a, b)=>a.key-b.key).forEach(p=>invItemsOf(p.id).forEach(i=>{ if(i.kind!=='stock' || !i.qty) return;
    const u = invLineNet(i)/i.qty, r = by[i.productId] || (by[i.productId] = { pid:i.productId, first:u, firstK:p.key, last:u, lastK:p.key, min:u, max:u, sum:0, qty:0, n:0 });
    r.last = u; r.lastK = p.key; r.min = Math.min(r.min, u); r.max = Math.max(r.max, u); r.sum += u*i.qty; r.qty += i.qty; r.n++; }));
  const rows = Object.values(by).map(r=>({ ...r, p:invProduct(r.pid) || { name:'—' }, avg:r.qty ? r.sum/r.qty : 0, ch:r.first ? (r.last - r.first)/r.first : 0 }));
  const cols = [
    rptCatCol(r=>r.p), { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name }, rnNum('n', 'دفعات خرید', r=>r.n),
    rptMoneyCol('first', 'اولین قیمت', r=>r.first, { total:null }), rptMoneyCol('last', 'آخرین قیمت', r=>r.last, { total:null }), rptMoneyCol('min', 'کمترین', r=>r.min, { total:null }), rptMoneyCol('max', 'بیشترین', r=>r.max, { total:null }), rptMoneyCol('avg', 'میانگین وزنی', r=>r.avg, { total:null }),
    { id:'ch', label:'تغییر', sort:r=>r.ch, text:r=>Math.round(r.ch*100), cell:r=>!r.ch ? '—' : stPill(`${r.ch>0?'+':'−'}${rptPct(Math.abs(r.ch), 1)}`, r.ch>0 ? 'r' : 'g') },
  ];
  const up = rows.filter(r=>r.ch>0), avgCh = rows.length ? rptSum(rows, r=>r.ch)/rows.length : 0;
  return rptShell('روند قیمت خرید', `${rptKpis([dbKpi('کالای خریده‌شده', fmtNum(rows.length), ''), dbKpi('گران‌شده', fmtNum(up.length), rptPct(up.length, rows.length)), dbKpi('میانگین تغییر', `${avgCh>0?'+':''}${rptPct(avgCh, 1)}`, 'از اولین تا آخرین خرید در بازه')])}
    ${dentikTable('rptPurPrice', { cols, list:rows, emptyText:'در این بازه خریدی نیست' })}${rptNote('قیمت واحد پس از تخفیف ردیف و بدون مالیات. تغییر = آخرین قیمت نسبت به اولین قیمت همان بازه.')}`);
}

/* ---------- حسابداری ---------- */
/* سربه‌سر: هزینه‌های ثابت (عملیاتی) ÷ نسبت سود ناخالص، ماه به ماه */
function rptBreakEvenHtml(){
  const y = parseFa(rptYear('rnBeYear')), unit = finScopeUnit();
  const rows = MONTHS.map((m, i)=>{ const a = y*10000 + (i+1)*100, c = rptPlCompute(a, a + 99, unit), gm = c.rev ? c.gross/c.rev : null; return { i, m, rev:c.rev, gross:c.gross, opex:c.opex, gm, be: gm && gm>0 ? c.opex/gm : null }; });
  const Y = rptPlCompute(y*10000, y*10000 + 9999, unit), gmY = Y.rev ? Y.gross/Y.rev : null, act = rows.filter(r=>r.rev || r.opex), beM = gmY && gmY>0 && act.length ? (Y.opex/act.length)/gmY : null;
  const cols = [
    { id:'m', label:'ماه', align:'right', strong:true, sort:r=>r.i, text:r=>r.m, cell:r=>r.m }, rptMoneyCol('rev', 'فروش خالص', r=>r.rev), rptMoneyCol('opex', 'هزینه‌های ثابت (عملیاتی)', r=>r.opex),
    { id:'gm', label:'نسبت سود ناخالص', sort:r=>r.gm||0, text:r=>r.gm===null ? '' : Math.round(r.gm*100), cell:r=>r.gm===null ? '—' : rptPct(r.gm, 1), total:()=>gmY===null ? '—' : rptPct(gmY, 1) },
    { id:'be', label:'فروش سربه‌سر', sort:r=>r.be||0, text:r=>r.be===null ? '' : Math.round(r.be), cell:r=>r.be===null ? '—' : rptMoney(r.be) },
    { id:'gap', label:'فاصله تا سربه‌سر', sort:r=>r.be===null ? 0 : r.rev - r.be, text:r=>r.be===null ? '' : Math.round(r.rev - r.be), cell:r=>r.be===null ? '—' : `<span class="${r.rev>=r.be ? 'fin-a-receipt' : 'fin-a-payment'}">${rptMoney(r.rev - r.be)}</span>` },
  ];
  return pageShell({ title:'سربه‌سر', tools:rptYearPick('rnBeYear'), body:`${rptKpis([dbKpi('فروش سربه‌سر ماهانه', beM===null ? '—' : fmtToman(beM), 'میانگین ماه‌های دارای گردش'), dbKpi('نسبت سود ناخالص سال', gmY===null ? '—' : rptPct(gmY, 1), ''), dbKpi('ماه‌های بالای سربه‌سر', fmtNum(rows.filter(r=>r.be!==null && r.rev>=r.be).length), `از ${fmtNum(act.length)} ماه`)])}
    ${dentikTable('rptBreakEven', { cols, list:rows, totals:true, paging:false, emptyText:'' })}${rptNote('فروش سربه‌سر = هزینه‌های عملیاتی ماه ÷ نسبت سود ناخالص (سود ناخالص ÷ فروش). فروش بالاتر از آن یعنی سود عملیاتی.')}` });
}
DT_RIGHT_SELECTS.push('rnBeYear');
/* نسبت‌های مالی از ترازنامه و سود و زیان بازه */
function rptRatiosHtml(){
  const P = rptPeriod(), acc = rptAccounts(0, P.b), sumOf = (re, sign) => rptSum(acc.filter(r=>re.test(String(r.code))), r=>sign*r.close);
  const ca = sumOf(/^11/, 1), inv = sumOf(/^1150/, 1), cash = sumOf(/^111/, 1), ta = sumOf(/^1/, 1), cl = sumOf(/^2[13]/, -1), tl = sumOf(/^2/, -1);
  const pl = rptPlCompute(P.a, P.b, finScopeUnit()), profitAll = -rptSum(acc.filter(r=>rptIsTemp(r.code)), r=>r.close), eq = sumOf(/^3/, -1) + profitAll;
  const R = (v, d) => d ? v/d : null, x = v => v===null ? '—' : `${(Math.round(v*100)/100).toLocaleString('fa-IR')}`;
  const rows = [
    ['نقدینگی', 'نسبت جاری', R(ca, cl), x, 'دارایی جاری ÷ بدهی جاری — بالای ۱٫۵ خوب', v=>v>=1.5 ? 'g' : v>=1 ? 'a' : 'r'],
    ['نقدینگی', 'نسبت آنی', R(ca - inv, cl), x, '(دارایی جاری − موجودی کالا) ÷ بدهی جاری — بالای ۱ خوب', v=>v>=1 ? 'g' : v>=0.7 ? 'a' : 'r'],
    ['نقدینگی', 'نسبت نقد', R(cash, cl), x, 'نقد و بانک ÷ بدهی جاری', v=>v>=0.5 ? 'g' : v>=0.2 ? 'a' : 'r'],
    ['اهرمی', 'نسبت بدهی', R(tl, ta), v=>rptPct(v, 1), 'کل بدهی ÷ کل دارایی — زیر ۶۰٪ خوب', v=>v<=0.6 ? 'g' : v<=0.8 ? 'a' : 'r'],
    ['اهرمی', 'بدهی به حقوق صاحبان سهام', R(tl, eq), x, 'کل بدهی ÷ حقوق صاحبان سهام', v=>v<=1.5 ? 'g' : v<=3 ? 'a' : 'r'],
    ['سودآوری', 'حاشیهٔ سود ناخالص', R(pl.gross, pl.rev), v=>rptPct(v, 1), 'سود ناخالص ÷ فروش خالص', v=>v>=0.25 ? 'g' : v>=0.1 ? 'a' : 'r'],
    ['سودآوری', 'حاشیهٔ سود عملیاتی', R(pl.op, pl.rev), v=>rptPct(v, 1), 'سود عملیاتی ÷ فروش خالص', v=>v>=0.1 ? 'g' : v>=0 ? 'a' : 'r'],
    ['سودآوری', 'حاشیهٔ سود خالص', R(pl.pbt, pl.rev), v=>rptPct(v, 1), 'سود قبل از مالیات ÷ فروش خالص', v=>v>=0.08 ? 'g' : v>=0 ? 'a' : 'r'],
    ['سودآوری', 'بازده دارایی (ROA)', R(pl.pbt, ta), v=>rptPct(v, 1), 'سود بازه ÷ کل دارایی', v=>v>=0.05 ? 'g' : v>=0 ? 'a' : 'r'],
    ['سودآوری', 'بازده حقوق صاحبان سهام (ROE)', R(pl.pbt, eq), v=>rptPct(v, 1), 'سود بازه ÷ حقوق صاحبان سهام', v=>v>=0.15 ? 'g' : v>=0 ? 'a' : 'r'],
    ['فعالیت', 'گردش دارایی', R(pl.rev, ta), x, 'فروش خالص ÷ کل دارایی', ()=>'n'],
  ].map(([g, name, v, fmt, hint, tone], i)=>({ i, g, name, v, fmt, hint, tone }));
  const cols = [
    { id:'g', label:'گروه', filter:true, sort:r=>r.i, text:r=>r.g, cell:r=>r.g }, { id:'name', label:'نسبت', align:'right', strong:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'v', label:'مقدار', sort:r=>r.v||0, text:r=>r.v===null ? '' : r.v, cell:r=>r.v===null ? '—' : stPill(r.fmt(r.v), r.tone(r.v)) }, { id:'hint', label:'فرمول و معیار', align:'right', text:r=>r.hint, cell:r=>`<span class="fin-dim">${r.hint}</span>` },
  ];
  return rptShell('نسبت‌های مالی', `${dentikTable('rptRatios', { cols, list:rows, paging:false, emptyText:'' })}${rptNote('مانده‌ها در پایان بازه و سود و زیان در طول بازه. معیارها عمومی‌اند و برای خرده‌فروشی تقریبی؛ روند نسبت‌ها مهم‌تر از یک عدد است.')}`);
}
/* انحراف بودجه: بودجه، واقعی و انحراف هر سرفصل در ماه‌های بازه */
function rptBudgetVarHtml(){
  const P = rptPeriod(), y = String(Math.floor(P.a/10000) || parseFa(fiscalYear())), m1 = Math.max(1, Math.floor(P.a%10000/100)), m2 = Math.floor(P.b/10000)===+y ? Math.min(12, Math.floor(P.b%10000/100)) : 12;
  const unit = finScopeUnit() || null;
  const catIds = [...new Set(FIN.budgets.filter(b=>b.year===y || parseFa(b.year)===+y).map(b=>b.catId))];
  const rows = catIds.map(id=>{ const c = finCat(id); if(!c) return null; const budget = finBudgetSum(id, unit, FIN.budgets.find(b=>b.catId===id).year, m1, m2), a = finActualRoll(c, unit, FIN.budgets.find(b=>b.catId===id).year, m1, m2);
    const actual = a.done, inc = c.type==='income'; return { c, budget, actual, open:a.open, v: inc ? actual - budget : budget - actual, inc }; }).filter(r=>r && (r.budget || r.actual));
  const pct = r => r.budget ? r.actual/r.budget : null;
  const cols = [
    { id:'name', label:'سرفصل', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.c.name, text:r=>r.c.name, cell:r=>r.c.name },
    { id:'type', label:'نوع', filter:true, text:r=>r.inc ? 'درآمد' : 'هزینه', cell:r=>r.inc ? stPill('درآمد','b') : stPill('هزینه','n') },
    rptMoneyCol('budget', 'بودجه', r=>r.budget), rptMoneyCol('actual', 'واقعی', r=>r.actual), rptMoneyCol('open', 'تعهدشده', r=>r.open),
    rptMoneyCol('v', 'انحراف', r=>r.v, { cell:r=>`<span class="${r.v>=0 ? 'fin-a-receipt' : 'fin-a-payment'}">${rptMoney(r.v)}</span>` }),
    { id:'p', label:'تحقق', sort:r=>pct(r)||0, text:r=>pct(r)===null ? '' : Math.round(pct(r)*100), cell:r=>pct(r)===null ? '—' : stPill(rptPct(r.actual, r.budget), r.inc ? (pct(r)>=1 ? 'g' : pct(r)>=0.8 ? 'a' : 'r') : (pct(r)<=1 ? 'g' : pct(r)<=1.1 ? 'a' : 'r')) },
  ];
  const over = rows.filter(r=>!r.inc && r.actual > r.budget).length;
  return rptShell('انحراف بودجه', `${rptKpis([dbKpi('سرفصل با بودجه', fmtNum(rows.length), `${MONTHS[m1-1]} تا ${MONTHS[m2-1]} ${faDigits(y)}`), dbKpi('بیش از بودجه', fmtNum(over), 'سرفصل هزینه')])}
    ${dentikTable('rptBudgetVar', { cols, list:rows, totals:true, emptyText:'برای این سال بودجه‌ای ثبت نشده' })}${rptNote('انحراف مثبت = بهتر از بودجه (هزینهٔ کمتر یا درآمد بیشتر). واقعی = انجام‌شده‌ها؛ تعهدشده جدا آمده. ماه‌های بازهٔ گزارش در همان سال.')}`);
}

/* ---------- منابع انسانی ---------- */
/* غیبت و تأخیر: روزهای کاری هر نفر بر اساس شیفت، حضور، غیبت و تأخیر با نرخ */
function rptAbsenceHtml(){
  const P = rptPeriod(), t = getCurrentPersianYMD(), today = finKey(t.year, t.month, t.day), last = Math.min(P.b, today);
  const keys = []; for(let k = Math.max(P.a, 10000101); k<=last && keys.length<400; k = hrKeyNext(k)) keys.push(k);
  const rows = HR.employees.filter(e=>e.active && !e.limited).map(e=>{ const A = HR.attendance.filter(a=>a.employeeId===e.id && a.key>=P.a && a.key<=last);
    const work = keys.filter(k=>{ const sh = hrShiftFor(e.id, k); return !sh.off && hrKeyWd(k)!==6; }).length;
    const present = A.filter(a=>['present','remote','mission'].includes(a.kind)).length, leave = A.filter(a=>a.kind==='leave').length, absent = A.filter(a=>a.kind==='absent').length;
    const late = A.filter(a=>hrLate(a)>0), lateMin = late.reduce((s, a)=>s + hrLate(a), 0);
    return { e, work, present, leave, absent, missing: Math.max(0, work - present - leave - absent), late:late.length, lateMin }; });
  const cols = [
    ...hrNameCols().slice(0, 1).map(c=>Object.assign({}, c, { sort:r=>r.e.name, text:r=>r.e.name, cell:r=>r.e.name })),
    rnNum('work', 'روز کاری', r=>r.work), rnNum('present', 'حضور', r=>r.present), rnNum('leave', 'مرخصی', r=>r.leave), rnNum('absent', 'غیبت', r=>r.absent), rnNum('missing', 'ثبت‌نشده', r=>r.missing),
    rnPctCol('ar', 'نرخ غیبت', r=>r.absent, r=>r.work), rnNum('late', 'تأخیر (بار)', r=>r.late), rnPctCol('lr', 'نرخ تأخیر', r=>r.late, r=>r.present), rnNum('lateMin', 'جمع تأخیر', r=>r.lateMin, hrDur),
  ];
  const W = rptSum(rows, r=>r.work), Ab = rptSum(rows, r=>r.absent), Pr = rptSum(rows, r=>r.present), Lt = rptSum(rows, r=>r.late);
  return rptShell('غیبت و تأخیر', `${rptKpis([dbKpi('نرخ غیبت', rptPct(Ab, W), `${fmtNum(Ab)} روز از ${fmtNum(W)} روز کاری`), dbKpi('نرخ تأخیر', rptPct(Lt, Pr), `${fmtNum(Lt)} بار`), dbKpi('جمع تأخیر', hrDur(rptSum(rows, r=>r.lateMin)), 'ساعت')])}
    ${dentikTable('rptAbsence', { cols, list:rows, emptyText:'کارمند فعالی نیست' })}${rptNote('روز کاری = روزهای بازه (تا امروز) که طبق شیفت هر نفر تعطیل نیست. «ثبت‌نشده» = روز کاری بی هیچ ثبت حضور، مرخصی یا غیبت. تأخیر با شیفت همان روز حساب می‌شود.')}`);
}
/* مانده مرخصی: استحقاق تا پایان سال، استفاده‌شده، کسر کار بابت تأخیرات (تأخیر ورود + تعجیل خروج) و مانده؛ استعلاجی جدا */
function rptLeaveBalHtml(){
  const per = +(String(HR.settings.leavePerMonth||'2.5').replace(/[^\d.]/g,''))||0;
  const rows = HR.employees.filter(e=>e.active && !e.limited).map(e=>({ e, b:hrLeaveBalance(e) }));
  const cols = [
    { id:'name', label:'کارمند', align:'right', strong:true, filter:true, sort:r=>r.e.name, text:r=>r.e.name, cell:r=>r.e.name },
    rnNum('ent', 'استحقاق تا پایان سال', r=>r.b.earned, hrDays), rnNum('used', 'استفاده‌شده', r=>r.b.used, hrDays),
    { id:'late', label:'کسر کار بابت تأخیرات', sort:r=>r.b.lateDays, text:r=>r.b.lateDays ? hrDurDays(r.b.lateDays) : '', cell:r=>r.b.lateDays ? hrDurDays(r.b.lateDays) : '—', total:L=>hrDurDays(rptSum(L, r=>r.b.lateDays)) },
    { id:'bal', label:'مانده', sort:r=>r.b.left, text:r=>hrDurDays(r.b.left), cell:r=>stPill(hrDurDays(r.b.left), r.b.left<0 ? 'r' : r.b.left<=2 ? 'a' : 'g') },
    rnNum('sickUsed', 'استعلاجی استفاده‌شده', r=>r.b.sickUsed, hrDays), { id:'sickLeft', label:'مانده استعلاجی', sort:r=>r.b.sickLeft, text:r=>hrDurDays(r.b.sickLeft), cell:r=>stPill(hrDurDays(r.b.sickLeft), r.b.sickLeft<0 ? 'r' : 'g') },
  ];
  return rptShell('مانده مرخصی', `${dentikTable('rptLeaveBal', { cols, list:rows, emptyText:'کارمند فعالی نیست' })}${rptNote(`استحقاق = ${hrDays(per)} روز برای هر ماه تا پایان سال (از ماه استخدام اگر امسال استخدام شده). «کسر کار بابت تأخیرات» = جمع تأخیر ورود و تعجیل خروج از ابتدای سال تا امروز که از مانده کم می‌شود. مرخصی استعلاجی سالی ${hrDays(hrSickPerYear())} روز است و جدا از استحقاقی حساب می‌شود. مانده به سال بعد منتقل نمی‌شود.`)}`);
}
/* هزینهٔ نیرو: ماه به ماه هزینهٔ کل، سرانه و نسبت به فروش */
function rptStaffCostHtml(){
  const y = parseFa(rptYear('rnScYear'));
  const rows = MONTHS.map((m, i)=>{ const pay = HR.payroll.filter(p=>p.approved && parseFa(p.year)===y && p.month===m);
    const cost = pay.reduce((s, p)=>s + (+p.salary||0) + (+p.commission||0) + (+p.bonus||0), 0), heads = new Set(pay.map(p=>p.employeeId)).size;
    const sales = SALES.filter(s=>s.docType!=='proforma' && parseFa(s.year)===y && s.month===m).reduce((t, s)=>t + (s.docType==='return' ? -1 : 1)*Math.abs(saleTotal(s.id)), 0);
    return { i, m, cost, heads, sales }; });
  const cols = [
    { id:'m', label:'ماه', align:'right', strong:true, sort:r=>r.i, text:r=>r.m, cell:r=>r.m }, rptMoneyCol('cost', 'هزینهٔ نیرو', r=>r.cost), rnNum('heads', 'نفر', r=>r.heads),
    rptMoneyCol('per', 'سرانه', r=>r.heads ? r.cost/r.heads : 0, { total:L=>{ const h = rptSum(L, r=>r.heads); return rptMoney(h ? rptSum(L, r=>r.cost)/h : 0); } }), rptMoneyCol('sales', 'فروش', r=>r.sales),
    { id:'pct', label:'هزینهٔ نیرو ÷ فروش', sort:r=>r.sales ? r.cost/r.sales : 0, text:r=>r.sales ? Math.round(r.cost/r.sales*100) : '', cell:r=>rptPct(r.cost, r.sales), total:L=>rptPct(rptSum(L, r=>r.cost), rptSum(L, r=>r.sales)) },
  ];
  const C = rptSum(rows, r=>r.cost), S = rptSum(rows, r=>r.sales);
  return pageShell({ title:'هزینهٔ نیرو', tools:rptYearPick('rnScYear'), body:`${rptKpis([dbKpi('هزینهٔ نیروی سال', fmtToman(C), ''), dbKpi('نسبت به فروش', rptPct(C, S), ''), dbKpi('فروش به ازای هر تومان هزینهٔ نیرو', C ? `${fmtNum(Math.round(S/C))} تومان` : '—', '')])}
    ${dentikTable('rptStaffCost', { cols, list:rows, totals:true, paging:false, emptyText:'' })}${rptNote('هزینه = حقوق + پورسانت + پاداش ماه‌های تأییدشده. فروش با مالیات، منهای برگشتی‌ها.')}` });
}
DT_RIGHT_SELECTS.push('rnScYear');

/* ---------- کارها ---------- */
/* تسک به‌موقع: تسک‌های یک‌باره با موعد در بازه — به‌موقع، با تأخیر، معوق */
function rptTasksOnTimeHtml(){
  if(state.rptDrill && state.rptDrill.rep==='tk') return rptTasksDrillHtml();
  const P = rptPeriod(), by = {};
  MEETING_ACTIONS.forEach(a=>{ const k = rptTaskDateKey(a); if(k===null || k<P.a || k>P.b) return; const id = a.ownerId || '';
    const r = by[id] || (by[id] = { id, name:(userById(id)||{}).fullName || 'بدون مسئول', n:0, onTime:0, lateDone:0, overdue:0, open:0 }); r.n++;
    if(status3(a.status)==='done'){ const dk = rnIsoKey(a.doneAt); if(!dk || dk<=k) r.onTime++; else r.lateDone++; }
    else if(isActionOverdue(a)) r.overdue++; else r.open++; });
  const rows = Object.values(by);
  const cols = [
    { id:'name', label:'مسئول', align:'right', strong:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name }, rnNum('n', 'تسک', r=>r.n),
    rnNum('onTime', 'به‌موقع', r=>r.onTime), rnNum('lateDone', 'با تأخیر انجام شد', r=>r.lateDone), rnNum('overdue', 'معوق', r=>r.overdue), rnNum('open', 'هنوز وقت دارد', r=>r.open),
    { id:'pct', label:'به‌موقع از انجام‌شده‌ها', sort:r=>(r.onTime + r.lateDone) ? r.onTime/(r.onTime + r.lateDone) : -1, text:r=>(r.onTime + r.lateDone) ? Math.round(r.onTime/(r.onTime + r.lateDone)*100) : '', cell:r=>{ const d = r.onTime + r.lateDone; return d ? stPill(rptPct(r.onTime, d), r.onTime/d>=0.8 ? 'g' : r.onTime/d>=0.5 ? 'a' : 'r') : '—'; } },
  ];
  const on = rptSum(rows, r=>r.onTime), ld = rptSum(rows, r=>r.lateDone);
  return rptShell('تسک به‌موقع', `${rptKpis([dbKpi('به‌موقع', rptPct(on, on + ld), `${fmtNum(on)} از ${fmtNum(on + ld)} انجام‌شده`), dbKpi('معوق', fmtNum(rptSum(rows, r=>r.overdue)), '')])}
    ${dentikTable('rptTasksOnTime', { cols, list:rows, totals:true, emptyText:'در این بازه تسکی نیست', rowClick:r=>`rptTkGo('${r.id}','${String(r.name).replace(/['\\]/g, '')}')` })}${rptNote('تسک‌های یک‌باره با موعد در بازه. به‌موقع = روز انجام تا روز موعد. تسک‌هایی که پیش از ثبت زمان انجام بسته شده‌اند به‌موقع حساب می‌شوند.')}`);
}

/* فرصت‌ها و فروش سایت: هر فرصتی که منشأش «سایت - …» است؛ تا فروش (برنده شدن و مبلغ فاکتورهای بعد از فرصت) */
function rptSiteLeadsHtml(){
  if(!MK.loaded){ if(canMk()) loadMkData().then(render); return rnWait('فرصت‌ها و فروش سایت'); }
  const P = rptPeriod(), inP = o=>{ const k = finKey(o.year, o.month, o.day); return k>=P.a && k<=P.b; };
  const L = MK.leads.filter(o=>/^سایت/.test(o.sourceDetail||'') && inP(o));
  const kindOf = o => /چت/.test(o.sourceDetail) ? 'چت آنلاین' : /فرم:/.test(o.sourceDetail) ? 'فرم‌ساز' : 'فرم مشاوره';
  const byCust = {}; SALES.filter(x=>x.docType==='invoice').forEach(x=>{ (byCust[x.customerId] = byCust[x.customerId] || []).push(x); });
  const rev = o => o.customerId ? rptSum((byCust[o.customerId]||[]).filter(x=>finKey(x.year, x.month, x.day) >= finKey(o.year, o.month, o.day)), x=>saleTotal(x.id)) : 0;
  const mk = () => ({ n:0, open:0, won:0, lost:0, revenue:0, buyers:0 });
  const add = (r, o) => { r.n++; r[o.status==='won' ? 'won' : o.status==='lost' ? 'lost' : 'open']++; const v = o.status==='won' ? rev(o) : 0; r.revenue += v; if(v>0) r.buyers++; };
  const byKind = {}, byOwner = {}, byWeek = {};
  L.forEach(o=>{ add(byKind[kindOf(o)] = byKind[kindOf(o)] || { name:kindOf(o), ...mk() }, o);
    const on = (userById(String(o.ownerId))||{}).fullName || 'بدون مسئول'; add(byOwner[on] = byOwner[on] || { name:on, ...mk() }, o);
    const wk = Math.floor(((mkDayNum(o.year, o.month, o.day)||0) + 3)/7); const wr = byWeek[wk] = byWeek[wk] || { k:wk, name:'', first:finKey(o.year, o.month, o.day), ...mk() }; wr.first = Math.min(wr.first, finKey(o.year, o.month, o.day)); wr.name = 'هفتهٔ از ' + rptDate(wr.first); add(wr, o); });
  const cols = nameLabel => [{ id:'name', label:nameLabel, align:'right', strong:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name }, rnNum('n', 'فرصت', r=>r.n), rnNum('open', 'باز', r=>r.open), rnNum('won', 'برنده', r=>r.won), rnNum('lost', 'ازدست‌رفته', r=>r.lost),
    rnPctCol('wr', 'نرخ برد', r=>r.won, r=>r.n), rptMoneyCol('rev', 'فروش بعد از فرصت', r=>r.revenue), rnNum('buyers', 'خریدار', r=>r.buyers)];
  const tot = mk(); L.forEach(o=>add(tot, o));
  const tbl = (key, label, list) => dbCard(label, dentikTable(key, { cols:cols(label==='هفته' ? 'هفته' : label), list, totals:true, emptyText:'—' }));
  return rptShell('فرصت‌ها و فروش سایت', `${rptKpis([dbKpi('فرصت از سایت', fmtNum(tot.n), `${fmtNum(tot.open)} باز`), dbKpi('برنده', fmtNum(tot.won), rptPct(tot.won, tot.n) + ' نرخ برد'), dbKpi('ازدست‌رفته', fmtNum(tot.lost), ''), dbKpi('فروش بعد از فرصت', fmtToman(tot.revenue), `${fmtNum(tot.buyers)} خریدار`)])}
    <div class="db-grid" style="margin-top:14px">
      <div class="db-cell" style="grid-column:span 6">${tbl('rptSiteLeadKind', 'به تفکیک ورودی', Object.values(byKind))}</div>
      <div class="db-cell" style="grid-column:span 6">${tbl('rptSiteLeadOwner', 'به تفکیک مسئول', Object.values(byOwner))}</div>
      <div class="db-cell" style="grid-column:span 12">${tbl('rptSiteLeadWeek', 'هفته', Object.values(byWeek).sort((a, b)=>b.k-a.k))}</div>
    </div>${rptNote('فرصت‌های منشأ «سایت» (فرم مشاوره، فرم‌ساز، چت آنلاین) در بازه. فروش بعد از فرصت = جمع فاکتورهای فروش همان شخص از تاریخ فرصت به بعد، فقط برای فرصت‌های برنده.')}`);
}
/* ---------- ارتباطات ---------- */
let RN_CHAT = { key:'', rows:null, busy:false };
function rptChatPerfHtml(){
  const P = rptPeriod(), key = `${P.a}-${P.b}`;
  if(RN_CHAT.key!==key && !RN_CHAT.busy){ RN_CHAT.busy = true; api(`site_chat_stats&from=${rnIso(P.a || 14000101)}&to=${rnIso(Math.min(P.b, 14991229))}`).then(r=>{ RN_CHAT.rows = r||[]; RN_CHAT.key = key; }).catch(()=>{ RN_CHAT.rows = []; RN_CHAT.key = key; }).finally(()=>{ RN_CHAT.busy = false; render(); }); }
  if(!RN_CHAT.rows || RN_CHAT.key!==key) return rnWait('عملکرد گفتگو');
  const sec = (a, b) => a && b ? (new Date(b.replace(' ', 'T')) - new Date(a.replace(' ', 'T')))/1000 : null;
  const C = RN_CHAT.rows.map(c=>({ ...c, resp: sec(c.first_visitor, c.first_agent), k: rnIsoKey(c.created_at) }));
  const withV = C.filter(c=>c.first_visitor), answered = withV.filter(c=>c.first_agent), times = answered.map(c=>c.resp).filter(x=>x!==null && x>=0).sort((a, b)=>a-b);
  const median = times.length ? times[Math.floor(times.length/2)] : null, fmtT = s => s===null ? '—' : s<60 ? `${fmtNum(Math.round(s))} ثانیه` : s<3600 ? `${fmtNum(Math.round(s/60))} دقیقه` : `${fmtNum(Math.round(s/360)/10)} ساعت`;
  const by = {}; C.forEach(c=>{ const d = c.k || 0; const r = by[d] || (by[d] = { k:d, n:0, ans:0, leads:0, contact:0, t:[] }); r.n++; if(c.first_agent) r.ans++; if(+c.lead_id) r.leads++; if(+c.has_contact) r.contact++; if(c.resp!==null && c.resp>=0) r.t.push(c.resp); });
  const med = a => { const s = a.slice().sort((x, y)=>x-y); return s.length ? s[Math.floor(s.length/2)] : null; };
  const cols = [
    { id:'d', label:'روز', sort:r=>r.k, text:r=>rptDate(r.k), cell:r=>`<span class="num">${rptDate(r.k)}</span>` }, rnNum('n', 'گفتگو', r=>r.n), rnNum('ans', 'پاسخ‌داده', r=>r.ans), rnPctCol('ap', 'نرخ پاسخ', r=>r.ans, r=>r.n),
    { id:'t', label:'میانهٔ زمان اولین پاسخ', sort:r=>med(r.t)||0, text:r=>med(r.t)||'', cell:r=>fmtT(med(r.t)) }, rnNum('contact', 'شماره داده', r=>r.contact), rnNum('leads', 'فرصت', r=>r.leads), rnPctCol('cv', 'تبدیل به فرصت', r=>r.leads, r=>r.n),
  ];
  const leads = C.filter(c=>+c.lead_id).length;
  return rptShell('عملکرد گفتگو', `${rptKpis([dbKpi('گفتگو', fmtNum(C.length), `${fmtNum(withV.length)} با پیام`), dbKpi('نرخ پاسخ', rptPct(answered.length, withV.length), ''), dbKpi('میانهٔ زمان اولین پاسخ', fmtT(median), ''), dbKpi('تبدیل به فرصت', rptPct(leads, C.length), `${fmtNum(leads)} فرصت`)])}
    ${dentikTable('rptChatPerf', { cols, list:Object.values(by).sort((a, b)=>b.k-a.k), totals:true, emptyText:'در این بازه گفتگویی نبوده' })}${rptNote('زمان اولین پاسخ = از اولین پیام بازدیدکننده تا اولین پاسخ کارشناس. میانه (نه میانگین) تا چند گفتگوی شبانه نتیجه را خراب نکنند.')}`);
}

/* ---------- بازاریابی: هزینه به تفکیک دستهٔ استاندارد ---------- */
function rptMkCostCatHtml(){
  const P = rptPeriod(), a = rnKeyDay(P.a) ?? -1e9, b = rnKeyDay(P.b) ?? 1e9, by = {};
  MKT_ADS.forEach(ad=>{ const sh = mkAdShareIn(ad, a, b); if(!sh) return; const c = mkAdTypeCat(ad.type) || 'none';
    const r = by[c] || (by[c] = { c, cost:0, n:0, types:{} }); const v = (+ad.cost||0)*sh; r.cost += v; r.n++; const t = ad.type || 'بدون روش'; r.types[t] = (r.types[t]||0) + v; });
  const rows = Object.values(by), tot = rptSum(rows, r=>r.cost);
  const top = r => Object.entries(r.types).sort((x, y)=>y[1]-x[1]).slice(0, 3).map(([k, v])=>`${k} (${rptPct(v, r.cost)})`).join('، ');
  const cols = [
    { id:'c', label:'دستهٔ هزینه', align:'right', strong:true, sort:r=>r.c, text:r=>mkCostCatName(r.c)||'بدون دسته', cell:r=>mkCostCatName(r.c)||'<span class="fin-dim">بدون دسته (روش تبلیغ مشخص نشده)</span>' },
    rnNum('n', 'تبلیغ', r=>r.n), rptMoneyCol('cost', 'هزینه در بازه', r=>r.cost), rnPctCol('share', 'سهم', r=>r.cost, ()=>tot),
    { id:'top', label:'روش‌های اصلی', align:'right', text:top, cell:top },
  ];
  const other = rptSum(rows.filter(r=>r.c==='6299' || r.c==='none'), r=>r.cost);
  return rptShell('هزینه به تفکیک دسته', `${rptKpis([dbKpi('هزینهٔ بازاریابی', fmtToman(tot), 'به نسبت روزهای اجرای هر تبلیغ'), dbKpi('سایر / بی‌دسته', rptPct(other, tot), 'هرچه کمتر، گزارش دقیق‌تر')])}
    ${dentikTable('rptMkCostCat', { cols, list:rows, totals:true, emptyText:'در این بازه تبلیغی نیست' })}
    ${rptNote('دسته‌ها استاندارد هزینهٔ بازاریابی‌اند و هر «روش تبلیغ» زیر یکی از آن‌هاست (تنظیمات › ارتباط مشتری و بازاریابی › روش‌های تبلیغات). در حسابداری هم برای پرداخت‌های بازاریابی سرفصل هم‌نام گروه ۶۲ را بزنید.')}`);
}

/* ---------- بازاریابی: گزارش مالی (هزینه‌های بازاریابی در حسابداری، حساب‌های ۶۲xx) ----------
   همهٔ حساب‌های هزینهٔ بازاریابی (حتی بی‌گردش) و همهٔ طرف‌حساب‌ها (مثلاً هر رسانه یا آژانس تبلیغاتی) با گردش واقعی اسناد در بازه */
function rptMkFinanceHtml(){
  const P = rptPeriod(), L = rptLedger(), is62 = c=>/^62/.test(String(c));
  const view = state.mkFinView==='party' ? 'party' : 'acc';
  const by = {}, ps = {};
  coaLeaves().filter(l=>is62(l.code)).forEach(l=>{ by[l.code] = { code:l.code, name:l.name, debit:0, credit:0, n:0 }; });
  L.entries.forEach(e=>{
    if(e.key<P.a || e.key>P.b) return;
    const ref = e.ref || {};
    e.lines.forEach(l=>{
      if(!is62(l.code)) return;
      const a = by[l.code] || (by[l.code] = { code:String(l.code), name:l.name||'', debit:0, credit:0, n:0 });
      a.debit += l.debit||0; a.credit += l.credit||0; a.n++;
      const pid = l.pid || ref.supplierId || ref.personId || 0, pn = pid ? ((custById(pid)||{}).name || '—') : (e.desc || 'بدون طرف حساب'), pk = pid ? 'p'+pid : 'n'+pn;
      const r = ps[pk] || (ps[pk] = { key:pk, pid, name:pn, debit:0, credit:0, n:0 });
      r.debit += l.debit||0; r.credit += l.credit||0; r.n++;
    });
  });
  const net = r => r.debit - r.credit;
  const rows = Object.values(view==='acc' ? by : ps).sort((x, y)=>view==='acc' ? x.code.localeCompare(y.code) : net(y) - net(x));
  const tot = rptSum(rows, net);
  const cols = [
    ...(view==='acc' ? [{ id:'code', label:'کد', sort:r=>r.code, text:r=>r.code, cell:r=>`<span class="num">${faDigits(r.code)}</span>` }] : []),
    { id:'name', label: view==='acc' ? 'حساب' : 'طرف حساب', align:'right', strong:true, keepDigits:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name||'—' },
    rnNum('n', 'ردیف سند', r=>r.n), rptMoneyCol('debit', 'بدهکار', r=>r.debit), rptMoneyCol('credit', 'بستانکار', r=>r.credit), rptMoneyCol('net', 'هزینهٔ خالص', net), rnPctCol('share', 'سهم', net, ()=>tot),
  ];
  const adCost = canMk() ? rptSum(MKT_ADS, ad=>(+ad.cost||0) * (mkAdShareIn(ad, rnKeyDay(P.a) ?? -1e9, rnKeyDay(P.b) ?? 1e9) || 0)) : 0;
  const tool = `<div class="inv-mode fin-budmode dt-right"><button type="button" class="${view==='acc'?'on':''}" onclick="state.mkFinView='acc';render()">به تفکیک حساب</button><button type="button" class="${view==='party'?'on':''}" onclick="state.mkFinView='party';render()">به تفکیک طرف حساب</button></div>`;
  return rptShell('گزارش مالی بازاریابی', `${rptKpis([dbKpi('هزینهٔ بازاریابی در حسابداری', fmtToman(tot), 'حساب‌های ۶۲xx در بازه'), dbKpi('هزینهٔ تبلیغات ثبت‌شده در بازاریابی', fmtToman(adCost), 'تب تبلیغات'), dbKpi('تعداد حساب با گردش', fmtNum(Object.values(by).filter(r=>r.n).length), '')])}
    ${dentikTable('rptMkFinance' + (view==='acc' ? 'Acc' : 'Party'), { cols, list:rows, totals:true, emptyText:'حساب هزینهٔ بازاریابی تعریف نشده' })}
    ${rptNote('هزینهٔ بازاریابی = حساب‌های گروه ۶۲ (تبلیغات دیجیتال، اینفلوئنسر، سئو، محتوا، تبلیغات محیطی و …) در اسناد حسابداری: پرداخت‌ها، فاکتورهای خرید و اسناد دستی. هر حساب تعریف‌شده حتی بدون گردش در فهرست می‌آید.')}`, tool);
}

/* ---------- ثبت در تب‌های گزارش ---------- */
(function(){
  const add = (g, after, it) => { const G = RPT_GROUPS[g]; if(!G) return; const i = after ? G.items.findIndex(x=>x[0]===after) : -1; G.items.splice(i<0 ? G.items.length : i + 1, 0, it); };
  const mk = () => canMk(), sal = () => canSales(), pur = () => canInv(), hrP = () => typeof HR!=='undefined';
  add('crm', 'funnel', ['stageConv','تبدیل مراحل', mk, rptStageConvHtml, true]);
  add('crm', 'stageConv', ['forecast','پیش‌بینی فروش', mk, rptSalesForecastHtml, true]);
  add('crm', 'forecast', ['lost','دلایل از دست رفتن', mk, rptLostReasonsHtml, true]);
  add('crm', 'lost', ['speed','سرعت پیگیری', mk, rptSpeedToLeadHtml, true]);
  add('crm', 'speed', ['rfm','تحلیل RFM', sal, rptRfmHtml, true]);
  add('crm', 'newRepeat', ['cohort','کوهورت', sal, rptCohortHtml, true]);
  add('crm', 'cohort', ['clv','ارزش مشتری', ()=>sal() && mk(), rptClvHtml, true]);
  add('crm', null, ['nps','روند NPS', ()=>seeAny('survey'), rptNpsTrendHtml, true]);
  add('mkt', 'mkAds', ['mkCostCat','هزینه به تفکیک دسته', mk, rptMkCostCatHtml, true]);
  add('mkt', 'mkCostCat', ['mkFinance','گزارش مالی بازاریابی', ()=>canMk() && canFin(), ()=>finReady(rptMkFinanceHtml), true]);
  add('stock', 'abc', ['dio','گردش موجودی', pur, rptDioHtml, true]);
  add('stock', 'dio', ['reorder','نقطهٔ سفارش', pur, rptReorderHtml, true]);
  add('stock', 'reorder', ['marginCat','حاشیهٔ سود دسته', ()=>perm('product.cost'), rptMarginByCatHtml, true]);
  add('product', null, ['dash','داشبورد', ()=>canSales() || canInv(), rptProductDashHtml, true]);
  add('product', null, ['svcProfit','سود خدمات', ()=>canSales() || canInv(), rptSvcProfitHtml, true]);
  add('purchase', null, ['purPrice','روند قیمت خرید', pur, rptPurPriceHtml, true]);
  add('statements', 'profit', ['breakEven','سربه‌سر', ()=>true, rptBreakEvenHtml, true]);
  add('statements', 'balance', ['ratios','نسبت‌های مالی', ()=>true, rptRatiosHtml, true]);
  add('statements', 'budget', ['budgetVar','انحراف بودجه', ()=>true, rptBudgetVarHtml, true]);
  add('hr', 'attendance', ['absence','غیبت و تأخیر', hrP, ()=>hrReady(rptAbsenceHtml), true]);
  add('hr', 'leaves', ['leaveBal','مانده مرخصی', hrP, ()=>hrReady(rptLeaveBalHtml), true]);
  add('hr', 'payroll', ['staffCost','هزینهٔ نیرو', hrP, ()=>hrReady(rptStaffCostHtml), true]);
  add('hr', 'staffCost', ['training','آموزش', ()=>perm('trainingReport.view'), trnReportHtml, true]);
  add('perf', 'tasks', ['onTime','تسک به‌موقع', ()=>perm('task.view'), rptTasksOnTimeHtml, true]);
  /* ارتباطات: «سایت» و «گفتگو» دو گزارش یک تب */
  RPT_GROUPS.site = { key:'repSiteTab', items:[['site','سایت', ()=>perm('report.site'), ()=>pageSiteReport(), true], ['chat','عملکرد گفتگو', ()=>perm('report.site'), rptChatPerfHtml, true], ['siteLeads','فرصت‌ها و فروش', ()=>perm('report.site') && canMk(), rptSiteLeadsHtml, true]] };
  const t = DOMAINS.reports.tabs.find(x=>x[0]==='site'); if(t) t[4] = ()=>pageRptGroup('site');
})();
