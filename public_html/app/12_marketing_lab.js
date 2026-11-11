/* ======================= بازاریابی (آزمایشی) =======================
   نسخهٔ جدید بازاریابی کنار نسخهٔ فعلی، روی همان داده‌های واقعی؛ اطلاعات اضافه فقط در جدول‌های جانبی mk_*.
   مدل: کانال ← کمپین ← تبلیغ ← لید ← مشتری (اولین خرید) ← فروش.  فرمول‌ها فقط در mkMetrics تعریف می‌شوند.
   - هزینه/نمایش/کلیکِ تبلیغ بازه‌ای به نسبت روزها بین دوره‌ها تقسیم می‌شود.
   - لید = لیدهای ثبت‌شده + تعداد دستی (channel_stats.leads برای کانال، manual_leads برای کمپین).
   - مشتری جدید = کسی که اولین فاکتورش در دوره است؛ فروش منتسب = فاکتورهای مشتریانی که منبعشان همان کانال/کمپین است.
   - منبع مشتری: انتساب دستی ← لیدِ تبدیل‌شده ← «شیوهٔ آشنایی» (first-touch).  ROAS = فروش منتسب ÷ هزینه. */
let MK = { ready:true, loaded:false, leads:[], interactions:[], hist:{}, custHist:{}, nextByOpp:{}, channelMeta:{}, adMeta:{}, campaignMeta:{}, attribution:{}, settings:{} };
/* مرحله‌های فرصت (0025) و وضعیت جدا از آن: باز / موفق / ازدست‌رفته. فروش، نظرسنجی و هپی‌کال = بعد از خرید (موفق).
   «پیگیری» یک مرحله است با شمارنده (هر تماس/پیام/پیگیریِ انجام‌شده در این مرحله یکی) و نشان «بلندمدت». */
const MK_STAGES = [['consult','مشاوره'],['follow','پیگیری'],['visit','مراجعه'],['sale','فروش'],['survey','نظرسنجی'],['happy','هپی‌کال'],['inform','اطلاع‌رسانی']];
const MK_AFTER = new Set(['sale','survey','happy','inform']);
const MK_STATUSES = [['open','باز'],['won','موفق'],['lost','ازدست‌رفته']];
const MK_OLD_STAGE = { new:'consult', contacted:'follow', qualified:'follow', proposal:'visit', won:'sale', lost:'consult' };
const mkQualified = o => o.status==='won' || MK_STAGES.findIndex(s=>s[0]===o.stage) >= 2;
const MK_CHANNEL_GROUPS = [['paid_social','شبکه اجتماعی پولی'],['organic_social','شبکه اجتماعی ارگانیک'],['display','تبلیغات نمایشی / بنری'],['search','جست‌وجو'],['website','سایت'],['referral','ارجاع / معرفی'],['offline','حضوری / شوروم'],['event','نمایشگاه و رویداد'],['other','سایر']];
const MK_OBJECTIVES = [['awareness','آگاهی از برند'],['leads','جذب لید'],['sales','فروش'],['loyalty','وفاداری / خرید مجدد']];
const MK_DEFAULT_LOST = ['قیمت بالا','خرید از رقیب','عدم پاسخ‌گویی','نیاز نداشت','موجود نبودن کالا','سایر'];
const mkEsc = x => String(x||'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
const mkLabel = (list, k) => (list.find(x=>x[0]===k)||[])[1] || '';

function mkLeadRow(l){ return { _v: l._v===undefined ? 1 : +l._v, id:+l.id, name:l.name||'', phone:l.phone||'', year:l.year||'', month:l.month||'', day:l.day||'',
      channelId: l.channel_id? String(l.channel_id) : '', campaignId: l.campaign_id? String(l.campaign_id) : '', adId: l.ad_id? String(l.ad_id) : '',
      productId: l.product_id? String(l.product_id) : '', ownerId: l.owner_user_id? String(l.owner_user_id) : '', stage: MK_OLD_STAGE[l.stage] || l.stage || 'consult',
      status: ['won','lost'].includes(l.status) ? l.status : (l.stage==='won' ? 'won' : l.stage==='lost' ? 'lost' : 'open'), followN:+l.follow_n||0, followLong:+l.follow_long===1,
      closeYear:l.close_year||'', closeMonth:l.close_month||'', closeDay:l.close_day||'', interest:l.interest||'', sourceDetail:l.source_detail||'', legacyOwner:l.legacy_owner||'', legacyRef:l.legacy_ref||'',
      lostReason:l.lost_reason||'', customerId: l.customer_id? +l.customer_id : null, note:l.note||'',
      productIds: String(l.product_ids || l.product_id || '').split(',').filter(Boolean), kind: l.opp_kind==='repeat' ? 'repeat' : 'new' }; }
/* بعد از ثبت/ویرایش یک فرصت فقط همان فرصت از سرور خوانده می‌شود (همهٔ دادهٔ بازاریابی ~۷۰۰ کیلوبایت است) */
async function refreshMkLead(id){
  id = +id; if(!id || !MK.loaded) return loadMkData();
  try{
    const rows = digitsIn(await api('mk_lead_get&id=' + id) || []), r = rows[0];
    const i = MK.leads.findIndex(x=>x.id===id);
    if(!r){ if(i>=0) MK.leads.splice(i, 1); } else if(i>=0) MK.leads[i] = mkLeadRow(r); else MK.leads.unshift(mkLeadRow(r));
    MK.leads = MK.leads.slice(); MK.hist = {}; MK.custHist = {};
    if(typeof loaderFresh==='function') loaderFresh('loadMkData');
  }catch(e){ await loadMkData(); }
}
async function loadMkData(){
  if(!canMk()){ MK.loaded = true; MK.ready = false; return; }
  try{
    const d = await api('mk_data');
    /* پاسخ تو در تو است؛ ستون‌های تاریخ/تلفن هر ردیف را مثل بقیهٔ API نرمال می‌کنیم */
    ['leads','campaign_meta','interactions'].forEach(k=>{ d[k] = digitsIn(d[k]||[]); });
    MK.hist = {}; MK.custHist = {};
    const byKey = (rows, k) => { const o = {}; (rows||[]).forEach(r=>{ o[String(r[k])] = r; }); return o; };
    MK.ready = d.ready!==false;
    MK.leads = (d.leads||[]).map(mkLeadRow);
    MK.interactions = (d.interactions||[]).map(mkIntRow);
    MK.nextByOpp = {};
    MK.interactions.forEach(x=>{ if(x.done || !x.dueYear) return; const c = MK.nextByOpp[x.oppId]; if(!c || mkIntDueKey(x) < mkIntDueKey(c)) MK.nextByOpp[x.oppId] = x; });
    MK.channelMeta = byKey(d.channel_meta, 'channel_id');
    MK.adMeta = byKey(d.ad_meta, 'ad_id');
    MK.campaignMeta = byKey(d.campaign_meta, 'run_id');
    MK.attribution = byKey(d.attribution, 'customer_id');
    MK.settings = {}; (d.settings||[]).forEach(r=>{ try{ MK.settings[r.k] = JSON.parse(r.v); }catch(e){} });
    MK.loaded = true;
  }catch(e){ MK.loaded = true; MK.ready = false; showToast(e.message||'خطا در دریافت داده‌های بازاریابی آزمایشی'); }
}
const mkIntRow = x => ({ _v: x._v===undefined ? 1 : +x._v, id:+x.id, oppId:+x.lead_id, kind:x.kind||'تماس', text:x.text||'', dueYear:x.due_year||'', dueMonth:x.due_month||'', dueDay:x.due_day||'',
  dueTime:x.due_time||'', done:+x.done===1, userId:x.user_id? String(x.user_id) : '', legacyUser:x.legacy_user||'', createdAt:x.created_at||'' });
const mkNoteRow = n => ({ id:+n.id, entityType:n.entity_type||'', entityId:+n.entity_id, text:n.text||'', userId:n.user_id? String(n.user_id) : '', legacyUser:n.legacy_user||'', createdAt:n.created_at||'' });
const mkIntDueKey = x => (mkDayNum(x.dueYear, x.dueMonth, x.dueDay)||0)*10000 + (parseInt(toLatinDigits(String(x.dueTime||'').replace(':','')))||0);
/* سوابق کامل (اقدام‌های انجام‌شده و یادداشت‌ها) فقط وقتی فرم فرصت یا پروندهٔ شخص باز می‌شود گرفته می‌شود */
async function loadMkHistory(q){
  const d = await api('mk_history' + (q.customer ? '&customer='+q.customer : '&id='+q.id));
  const ints = digitsIn(d.interactions||[]).map(mkIntRow), notes = (d.notes||[]).map(mkNoteRow);
  (d.ids||[]).forEach(id=>{ MK.hist[+id] = { interactions: ints.filter(x=>x.oppId===+id), notes: notes.filter(n=>n.entityId===+id) }; });
  if(q.customer) MK.custHist[+q.customer] = (d.person_notes||[]).map(mkNoteRow);
}
function mkHist(oppId){
  const h = MK.hist[oppId]; if(h) return h;
  if(!MK.hist['p'+oppId]){ MK.hist['p'+oppId] = 1; loadMkHistory({ id:oppId }).then(()=>render()).catch(()=>{}); }
  return null;
}
function mkIntById(id){
  const x = MK.interactions.find(i=>i.id===+id); if(x) return x;
  for(const k in MK.hist){ const h = MK.hist[k]; if(h && h.interactions){ const y = h.interactions.find(i=>i.id===+id); if(y) return y; } }
  return null;
}
/* بعد از هر ثبت: داده‌های اصلی و سوابق همان فرصت دوباره */
async function mkReload(oppId){ await loadMkData(); if(oppId) await loadMkHistory({ id:oppId }).catch(()=>{}); }
function mkLostReasons(){ const v = MK.settings.lostReasons; return Array.isArray(v) && v.length ? v : MK_DEFAULT_LOST; }

/* ---- تاریخ: هر تاریخ شمسی ← شمارهٔ روز (برای همپوشانی بازه‌ها) ---- */
const MK_DAYNUM = new Map();
function mkDayNum(y, m, d){
  if(!y || !m) return null;
  const key = y + '|' + m + '|' + d, hit = MK_DAYNUM.get(key); if(hit!==undefined) return hit;
  const mi = MONTHS.indexOf(m); if(mi<0) return null;
  const [gy,gm,gd] = j2g(parseFa(y), mi+1, Math.max(1, parseFa(d)||1));
  const v = Math.round(Date.UTC(gy, gm-1, gd)/86400000);
  if(MK_DAYNUM.size > 20000) MK_DAYNUM.clear();
  MK_DAYNUM.set(key, v); return v;
}
function mkMonthSpan(y, m){ const s = mkDayNum(y, m, '۱'); return s===null ? null : [s, s + calendarMonthLength(m) - 1]; }
function mkFrac(s, e, a, b){ if(s===null || e===null) return 0; if(e<s) e = s; const o = Math.min(e,b) - Math.max(s,a) + 1; return o>0 ? o/(e-s+1) : 0; }
/* هزینهٔ تبلیغی که چند روز/چند ماه اجرا شده به نسبت روزها بین ماه‌ها پخش می‌شود (همهٔ گزارش‌ها و داشبوردها از همین‌ها می‌خوانند) */
function mkMonthBounds(y, m){ const i = MONTHS.indexOf(m), a = mkDayNum(y, m, '1'); if(a===null) return [null, null];
  const n = i===11 ? mkDayNum(String(parseFa(y)+1), MONTHS[0], '1') : mkDayNum(y, MONTHS[i+1], '1'); return [a, n - 1]; }
const mkAdShareIn = (ad, a, b) => { const [s, e] = mkAdSpan(ad); return a===null ? 0 : mkFrac(s, e, a, b); };
/* جمع هزینه (یا خروجی) تبلیغ‌هایی که filter را دارند در یک ماه، یا در کل سال اگر ماه ندهید */
function mkAdsSum(filter, y, m, field){ const [a, b] = m ? mkMonthBounds(y, m) : [mkMonthBounds(y, MONTHS[0])[0], mkMonthBounds(y, MONTHS[11])[1]];
  return MKT_ADS.filter(filter).reduce((t, ad)=>t + (+ad[field||'cost']||0) * mkAdShareIn(ad, a, b), 0); }
const mkAdsInMonth = (filter, y, m) => MKT_ADS.filter(ad=>filter(ad) && mkAdShareIn(ad, ...mkMonthBounds(y, m)) > 0);
/* بازهٔ اجرای تبلیغ؛ تبلیغِ بی‌تاریخ پایان که در کمپینی با تاریخ پایان است تا پایان همان کمپین حساب می‌شود */
function mkAdSpan(ad){
  let s = mkDayNum(ad.year, ad.month, ad.day), e = ad.dayTo ? mkDayNum(ad.yearTo||ad.year, ad.monthTo||ad.month, ad.dayTo) : null;
  if(e===null){ const cm = (MK.campaignMeta||{})[mkAdCampaign(ad)];
    if(cm && cm.end_year){ const ce = mkDayNum(cm.end_year, cm.end_month, cm.end_day||'1'); if(ce!==null && (s===null || ce>=s)) e = ce;
      if(s===null && cm.start_year) s = mkDayNum(cm.start_year, cm.start_month, cm.start_day||'1'); } }
  return [s, e===null ? s : e];
}
/* دورهٔ انتخابی صفحه (پیش‌فرض: سال جاری) و دورهٔ قبلِ هم‌طول */
function mkPeriod(){
  if(!state.mkRangeMode){
    const t = getCurrentPersianYMD();
    state.mkRangeMode = 'year';
    state.mkDateFrom = {year:fiscalYear(), month:MONTHS[0], day:'۱'};
    state.mkDateTo = {year:fiscalYear(), month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const f = state.mkDateFrom, t = state.mkDateTo;
  const a = f ? mkDayNum(f.year, f.month, f.day) : -1e9, b = t ? mkDayNum(t.year, t.month, t.day) : 1e9;
  const len = b - a + 1;
  return { a, b, pa: a - len, pb: a - 1, label: periodLabelOf(f, t) || 'کل دوره' };
}
const MK_ALL = [-1e9, 1e9];

/* ---- منبع مشتری و تبلیغ ---- */
function mkAdCampaign(ad){ const m = MK.adMeta[String(ad.id)]; return m && m.campaign_id ? String(m.campaign_id) : (ad.campaignId||''); }
function mkAdNums(ad){
  const m = MK.adMeta[String(ad.id)];
  if(m) return { impressions:+m.impressions||0, clicks:+m.clicks||0 };
  return { impressions: /نمایش|بازدید|ویو|view/i.test(ad.inputType||'') ? (+ad.input||0) : 0, clicks: /کلیک|click/i.test(ad.outputType||'') ? (+ad.output||0) : 0 };
}
function mkSourceMap(){
  const out = {};
  const leadByCust = {};
  MK.leads.filter(l=>l.customerId).sort((x,y)=>x.id-y.id).forEach(l=>{ if(!leadByCust[l.customerId]) leadByCust[l.customerId] = l; });
  CUSTOMERS.forEach(c=>{
    const man = MK.attribution[String(c.id)];
    if(man && (man.channel_id || man.campaign_id)) out[c.id] = { channelId: man.channel_id? String(man.channel_id) : '', campaignId: man.campaign_id? String(man.campaign_id) : '', how:'manual' };
    else if(leadByCust[c.id] && (leadByCust[c.id].campaignId || !c.channelId)) out[c.id] = { channelId: oppChannel(leadByCust[c.id]) || c.channelId || '', campaignId: leadByCust[c.id].campaignId, how:'lead' };
    else out[c.id] = { channelId: c.channelId||'', campaignId:'', how: c.channelId ? 'customer' : 'none' };
  });
  return out;
}
const MK_HOW = { manual:'دستی', lead:'از لید', customer:'شیوهٔ آشنایی', none:'نامشخص' };

/* ---- موتور شاخص‌ها: f = { channelId, campaignId } (هر دو اختیاری) ---- */
function mkMetrics(a, b, f, ctx){
  f = f || {};
  ctx = ctx || mkCtx();
  const inR = d => d!==null && d>=a && d<=b;
  const m = { cost:0, impressions:0, clicks:0, visitors:0, leadsRec:0, leadsAgain:0, leadsRepeat:0, leadsManual:0, qualified:0, newCustomers:0, revenue:0, invoices:0, buyers:0, repeatBuyers:0 };
  MKT_ADS.forEach(ad=>{
    if(f.channelId && String(ad.channelId)!==String(f.channelId)) return;
    if(f.campaignId && mkAdCampaign(ad)!==String(f.campaignId)) return;
    const [s,e] = mkAdSpan(ad), fr = mkFrac(s, e, a, b); if(!fr) return;
    const n = mkAdNums(ad);
    m.cost += (+ad.cost||0)*fr; m.impressions += n.impressions*fr; m.clicks += n.clicks*fr;
  });
  if(!f.campaignId){
    CHANNEL_STATS.forEach(st=>{
      if(f.channelId && st.channelId!==String(f.channelId)) return;
      const sp = mkMonthSpan(st.year, st.month); if(!sp) return;
      if(ctx.oppMonths && ctx.oppMonths.has(toLatinDigits(st.year)+'|'+st.month)) return;   /* این ماه فرصت‌های CRM منبع است */
      const fr = mkFrac(sp[0], sp[1], a, b); if(!fr) return;
      m.visitors += st.visitors*fr; m.leadsManual += st.leads*fr;
    });
  } else {
    const cm = MK.campaignMeta[String(f.campaignId)];
    if(cm && +cm.manual_leads){
      const s = mkDayNum(cm.start_year, cm.start_month, cm.start_day), e = mkDayNum(cm.end_year, cm.end_month, cm.end_day);
      m.leadsManual += (s===null ? 1 : mkFrac(s, e===null? s : e, a, b)) * (+cm.manual_leads);
    }
  }
  MK.leads.forEach(l=>{
    if(f.channelId && oppChannel(l)!==String(f.channelId)) return;
    if(f.campaignId && l.campaignId!==String(f.campaignId)) return;
    if(!inR(mkDayNum(l.year, l.month, l.day))) return;

    /* هر فرصتِ ثبت‌شده در بازه یک لید است، حتی برای کسی که قبلاً هم فرصت داشته یا مشتری بوده؛ تفکیکشان فقط توضیح کارت است */
    const lf = l.customerId ? ctx.leadFirst[l.customerId] : null;
    if(l.kind==='repeat') m.leadsRepeat++; else if(lf && lf.id!==l.id) m.leadsAgain++;
    m.leadsRec++; if(mkQualified(l)) m.qualified++;
  });
  const match = cid => { const s = ctx.src[cid]; if(!s) return !f.channelId && !f.campaignId;
    return (!f.channelId || s.channelId===String(f.channelId)) && (!f.campaignId || s.campaignId===String(f.campaignId)); };
  const buyersInR = new Set();
  SALES.forEach(s=>{
    const d = ctx.saleDay[s.id]; if(!inR(d) || !match(s.customerId) || !rptRefOk(s)) return;
    m.revenue += saleTotal(s.id); m.invoices++; buyersInR.add(s.customerId);
  });
  buyersInR.forEach(cid=>{ m.buyers++; const fd = ctx.firstDay[cid]; if(inR(fd)) m.newCustomers++; if(fd===undefined || fd<a || ctx.saleCountIn(cid, a, b)>1) m.repeatBuyers++; });
  /* لید جدید = اولین فرصت هر شخص (نه فرصت دوبارهٔ همان شخص یا خرید مجدد مشتری) + آمار دستی کانال فقط برای ماهی که در CRM فرصتی ثبت نشده (وگرنه دوبار شمرده می‌شد) */
  m.leadsNew = m.leadsRec - m.leadsRepeat - m.leadsAgain;
  m.leads = m.leadsNew + m.leadsManual;
  m.cpl = m.leads>0 ? m.cost/m.leads : null;
  m.cac = m.newCustomers>0 ? m.cost/m.newCustomers : null;
  m.roas = m.cost>0 ? m.revenue/m.cost : null;
  m.conv = m.leads>0 ? rate(m.newCustomers, m.leads) : null;
  m.ctr = m.impressions>0 ? rate(m.clicks, m.impressions) : null;
  m.cpc = m.clicks>0 ? m.cost/m.clicks : null;
  m.cpm = m.impressions>0 ? m.cost/m.impressions*1000 : null;
  m.aov = m.invoices>0 ? m.revenue/m.invoices : null;
  return m;
}
/* داده‌های پایه که در هر رندر یک بار ساخته می‌شوند */
function mkCtx(){
  const saleDay = {}, firstDay = {}, saleCount = {}, byCust = {};
  SALES.forEach(s=>{
    if(!rptRefOk(s)) return;
    const d = mkDayNum(s.year, s.month, s.day); saleDay[s.id] = d;
    saleCount[s.customerId] = (saleCount[s.customerId]||0) + 1;
    (byCust[s.customerId] = byCust[s.customerId] || []).push(d);
  });
  /* «مشتری جدید» = اولین فاکتور کالا (نه فقط خدمات)؛ مشتری بدون آن قدیمی است و جدید شمرده نمی‌شود */
  Object.entries(custFirstBuy()).forEach(([cid, k])=>{ const d = mkDayNum(String(Math.floor(k/10000)), MONTHS[Math.floor(k%10000/100)-1], String(k%100)); if(d!==null) firstDay[cid] = d; });
  /* «لید جدید» = اولین فرصت هر شخص؛ فرصت‌های بعدیِ همان شخص (که قبلاً در فهرست بوده) لید تازه شمرده نمی‌شوند */
  const leadFirst = {};
  MK.leads.forEach(l=>{ if(l.kind==='repeat' || !l.customerId) return; const d = mkDayNum(l.year, l.month, l.day); if(d===null) return;
    const f = leadFirst[l.customerId]; if(!f || d < f.d || (d===f.d && l.id < f.id)) leadFirst[l.customerId] = { d, id:l.id }; });
  const oppMonths = new Set(MK.leads.map(l=>toLatinDigits(l.year)+'|'+l.month));
  return { src: mkSourceMap(), leadFirst, oppMonths, saleDay, firstDay, saleCount, saleCountIn:(cid,a,b)=>(byCust[cid]||[]).filter(d=>d!==null && d>=a && d<=b).length };
}
const mkMoney = v => v===null||v===undefined ? '—' : fmtToman(Math.round(v));
const mkInt = v => fmtNum(Math.round(v||0));
const mkRoas = v => v===null ? '—' : `${(Math.round(v*10)/10).toLocaleString('fa-IR')}×`;
const mkPct = v => v===null ? '—' : fmtPct(v);
/* تغییر نسبت به دورهٔ قبل؛ برای هزینه‌ها (CPL، CAC) کاهش سبز است */
function mkDelta(cur, prev, label, lowerBetter){
  const h = dbDelta(cur, prev, label);
  return lowerBetter ? h.replace('db-delta up', 'db-delta __d').replace('db-delta down', 'db-delta up').replace('db-delta __d', 'db-delta down') : h;
}

/* ======================= صفحه و تب‌ها ======================= */
function setMkTab(t){ state.mkTab = t; render(); }
function mkNotReadyHtml(){
  return MK.loaded && !MK.ready ? `<div class="tf-note tf-keep" style="margin-bottom:14px">جدول‌های بازاریابی آزمایشی هنوز در دیتابیس ساخته نشده‌اند — فایل <b>add_marketing_lab.sql</b> را اجرا کنید. تا آن موقع گزارش‌ها از داده‌های فعلی نمایش داده می‌شوند ولی ثبت لید و اطلاعات جانبی ذخیره نمی‌شود.</div>` : '';
}
const mkPeriodTool = () => dateFilterDropdownHtml('mk');
/* ورود و خروج Excel تبلیغات و آمار ماهانهٔ کانال‌ها — همان قالب صفحه‌های قبلی بازاریابی (همان جدول‌ها: mkt_ads، channel_stats).
   آمار کانال‌ها سالانه است: سالِ پایان بازهٔ انتخاب‌شده. آپلود فقط با دسترسی «ویرایش کمپین، تبلیغ، کانال». */
function mkExcelYear(){ state.mktEntryYear = (state.mkDateTo && state.mkDateTo.year) || getCurrentPersianYMD().year; return state.mktEntryYear; }
function mkExcelTools(kind){
  const dl = kind==='ads' ? 'downloadMktAdsSheet()' : 'mkExcelYear();downloadChannelsSheet()';
  const tpl = kind==='ads' ? `<button type="button" class="icon-only-btn" title="دانلود قالب خالی Excel" onclick="downloadMktAdsTemplate()">${ICO.excel||ICO.download}</button>` : '';
  const up = (kind==='ads' ? perm('ad.import') : perm('channel.import')) ? `<input type="file" id="mk-up-${kind}" accept=".xlsx,.xls" style="display:none" onchange="${kind==='ads' ? 'handleMktAdsUpload(this)' : 'mkExcelYear();handleChannelsUpload(this)'}"/>
    <button type="button" class="icon-only-btn" title="${kind==='ads' ? 'آپلود Excel تبلیغات تازه — هر ردیف یک تبلیغ جدید ثبت می‌شود (برای ورود از «قالب خالی» استفاده کنید)' : 'آپلود Excel آمار ماهانهٔ کانال‌ها (سال پایان بازه)'}" onclick="document.getElementById('mk-up-${kind}').click()">${ICO.upload}</button>` : '';
  return `<button type="button" class="icon-only-btn" title="${kind==='ads' ? 'دانلود Excel تبلیغات' : 'دانلود Excel آمار ماهانهٔ کانال‌ها (سال پایان بازه)'}" onclick="${dl}">${ICO.download}</button>${tpl}${up}`;
}

/* ---- نمای کلی ---- */
function mkOverviewHtml(){
  const P = mkPeriod(), ctx = mkCtx();
  const m = mkMetrics(P.a, P.b, null, ctx), pv = mkMetrics(P.pa, P.pb, null, ctx);
  const prev = 'دورهٔ قبل';
  const tiles = [
    dbKpi('هزینهٔ تبلیغات', mkMoney(m.cost), dbDelta(m.cost, pv.cost, prev), 'هزینهٔ تبلیغ‌های بازه‌ای به نسبت روزها تقسیم شده'),
    dbKpi('لید', mkInt(m.leads), dbDelta(m.leads, pv.leads, prev), `شخص تازه در CRM: ${mkInt(m.leadsNew)}${m.leadsManual ? ` — آمار دستی کانال: ${mkInt(m.leadsManual)}` : ''}${m.leadsAgain || m.leadsRepeat ? ` (شمرده نشده: ${m.leadsAgain ? mkInt(m.leadsAgain)+' فرصت دوبارهٔ افراد قبلی' : ''}${m.leadsAgain && m.leadsRepeat ? '، ' : ''}${m.leadsRepeat ? mkInt(m.leadsRepeat)+' خرید مجدد' : ''})` : ''}`),
    dbKpi('هزینهٔ هر لید (CPL)', mkMoney(m.cpl), mkDelta(m.cpl||0, pv.cpl||0, prev, true), 'هزینه ÷ لید'),
    dbKpi('نرخ تبدیل لید', mkPct(m.conv), dbDelta(m.conv||0, pv.conv||0, prev), 'مشتری جدید ÷ لید'),
    dbKpi('مشتری جدید', mkInt(m.newCustomers), dbDelta(m.newCustomers, pv.newCustomers, prev), 'اولین فاکتورشان در این دوره است'),
    dbKpi('هزینهٔ جذب مشتری (CAC)', mkMoney(m.cac), mkDelta(m.cac||0, pv.cac||0, prev, true), 'هزینه ÷ مشتری جدید'),
    dbKpi('فروش', mkMoney(m.revenue), dbDelta(m.revenue, pv.revenue, prev), `${mkInt(m.invoices)} فاکتور — میانگین ${mkMoney(m.aov)}`),
    dbKpi('بازده تبلیغات (ROAS)', mkRoas(m.roas), m.roas===null ? '<span class="db-delta">بدون هزینهٔ ثبت‌شده</span>' : `<span class="db-delta-l">هر ۱ تومان ← ${fmtNum(Math.round(m.roas))} تومان فروش</span>`, 'فروش ÷ هزینهٔ تبلیغات'),
  ];
  const stages = [];
  if(m.visitors>0) stages.push({ label:'بازدیدکننده', value:Math.round(m.visitors) });
  stages.push({ label:'لید', value:Math.round(m.leads) });
  if(m.leadsRec>0) stages.push({ label:'واجد شرایط', value:m.qualified });
  stages.push({ label:'مشتری جدید', value:m.newCustomers });
  const funnel = stages.every(s=>!s.value) ? dbEmpty('برای این دوره بازدید، لید یا فروشی ثبت نشده') : funnelSvg(stages)
    + `<div class="mk-funnel-note">${m.leadsRec>0? '«واجد شرایط» فقط از لیدهای ثبت‌شده شمرده می‌شود — ' : ''}خرید مجدد: <b class="num">${mkInt(m.repeatBuyers)}</b> مشتری (${mkPct(m.buyers? rate(m.repeatBuyers, m.buyers) : null)} از خریداران)</div>`;
  const chRows = MKT_CHANNELS.map(ch=>({ ch, m: mkMetrics(P.a, P.b, {channelId:ch.id}, ctx) })).filter(r=>r.m.leads||r.m.revenue||r.m.cost||r.m.visitors).sort((x,y)=>y.m.revenue-x.m.revenue);
  const chTable = chRows.length ? `<table class="db-table"><thead><tr><th>کانال</th><th>لید</th><th>مشتری جدید</th><th>فروش</th><th>هزینه</th><th>ROAS</th></tr></thead><tbody>
    ${chRows.map(r=>`<tr class="db-li-row" onclick="setMkTab('channels')"><td class="db-strong">${r.ch.name}</td><td class="num">${mkInt(r.m.leads)}</td><td class="num">${mkInt(r.m.newCustomers)}</td><td class="num">${mkMoney(r.m.revenue)}</td><td class="num">${mkMoney(r.m.cost)}</td><td class="num">${mkRoas(r.m.roas)}</td></tr>`).join('')}
  </tbody></table>` : dbEmpty();
  const cpRows = campaignRunsList().map(c=>({ c, m: mkMetrics(MK_ALL[0], MK_ALL[1], {campaignId:c.id}, ctx) })).filter(r=>r.m.cost||r.m.leads||r.m.revenue).sort((x,y)=>y.m.revenue-x.m.revenue).slice(0,6);
  const cpTable = cpRows.length ? `<table class="db-table"><thead><tr><th>کمپین</th><th>هزینه</th><th>لید</th><th>فروش</th><th>ROAS</th></tr></thead><tbody>
    ${cpRows.map(r=>`<tr class="db-li-row" onclick="openMkCampaign(${r.c.id})"><td class="db-strong">${r.c.name}</td><td class="num">${mkMoney(r.m.cost)}</td><td class="num">${mkInt(r.m.leads)}</td><td class="num">${mkMoney(r.m.revenue)}</td><td class="num">${mkRoas(r.m.roas)}</td></tr>`).join('')}
  </tbody></table>` : dbEmpty('هنوز تبلیغ یا لیدی به کمپینی وصل نشده');
  void funnel;   /* قیف کامل در گزارش › ارتباط مشتری › قیف فروش */
  return pageShell({ title:'داشبورد بازاریابی', tools: mkPeriodTool(), body:`${mkNotReadyHtml()}
    <div class="db-kpis mk-kpis">${tiles.join('')}</div>
    <div class="db-grid" style="margin-top:14px">
      <div class="db-cell" style="grid-column:span 12">${dbCard('کانال‌ها', chTable)}</div>
      <div class="db-cell" style="grid-column:span 12">${dbCard('کمپین‌ها (کل دوره)', cpTable)}</div>
    </div>` });
}
const MK_INT_KINDS = ['تماس','پیام','واتس‌آپ','پیگیری','مراجعه','جلسه','هپی کال','سایر'];
const MK_INT_ICON = {
  'تماس':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  'مراجعه':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>',
  'جلسه':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.8.4 5 2.6 5 5.8"/></svg>',
  'واتس‌آپ':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1.4-4A8 8 0 1 1 8 18.6z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 .8"/></svg>',
  'پیام':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h16v11H8l-4 4z"/></svg>',
  'هپی کال':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/></svg>',
  'سایر':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/></svg>',
  'پیگیری':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/><path d="M12 8v4l2.5 2"/></svg>',
};
function toggleMkKindMenu(){ mkHarvestOpp(); state.mkKindOpen = !state.mkKindOpen; render(); }
function pickMkKind(k){ mkHarvestOpp(); state.mkIntKind = k; state.mkKindOpen = false; render(); }
/* شخص فرصت از نقشهٔ شناسه‌ها (با هزاران فرصت و شخص، find در هر ردیف کند است) */
let MK_CUST_MAP = null, MK_CUST_SRC = null, MK_CUST_N = -1;
function custById(id){
  if(MK_CUST_SRC!==CUSTOMERS || MK_CUST_N!==CUSTOMERS.length){ MK_CUST_MAP = new Map(CUSTOMERS.map(c=>[+c.id, c])); MK_CUST_SRC = CUSTOMERS; MK_CUST_N = CUSTOMERS.length; }
  return MK_CUST_MAP.get(+id) || null;
}
const oppPerson = o => o && o.customerId ? custById(o.customerId) : null;
/* مسئول: کاربر، یا نام کارشناس سابق از دیدار */
const oppOwnerName = o => (userById(o.ownerId)||{}).fullName || o.legacyOwner || '';
const oppOwnerKey = o => o.ownerId ? String(o.ownerId) : (o.legacyOwner ? 'L:'+o.legacyOwner : '');
const oppName = o => { const p = oppPerson(o); return p ? p.name : (o.name||'—'); };
const oppChannel = o => { const p = oppPerson(o); return p ? (p.channelId||'') : (o.channelId||''); };
let PROD_NAME_MAP = null, PROD_NAME_SIG = '';
const prodNameById = id => { const sg = objSig(PRODUCTS); if(PROD_NAME_SIG!==sg){ PROD_NAME_MAP = new Map(); PRODUCTS.forEach(p=>{ const k = String(p.id); if(!PROD_NAME_MAP.has(k)) PROD_NAME_MAP.set(k, p.name); }); PROD_NAME_SIG = sg; } return PROD_NAME_MAP.get(String(id)); };
const oppProducts = o => (o.productIds||[]).map(id=>prodNameById(id)).filter(Boolean);
const oppIsOpen = o => o.status==='open';
/* مشتری‌هایی که فاکتور فروش دارند (یک بار ساخته می‌شود؛ قبلاً برای هر شخصِ بی‌نوع کل فاکتورها گشته می‌شد) */
let SALE_CUST_SET = null, SALE_CUST_SIG = '';
function personHasSale(cid){
  const sg = objSig(SALES) + '|' + LOADER_EPOCH;
  if(SALE_CUST_SIG!==sg){ SALE_CUST_SET = new Set(SALES.map(s=>+s.customerId)); SALE_CUST_SIG = sg; }
  return SALE_CUST_SET.has(+cid);
}
/* تعامل زمان‌دارِ بعدی (انجام‌نشده) یک فرصت */
function oppNextInteraction(o){ return MK.nextByOpp[o.id] || null; }
/* موعد کوتاه برای کارت: «۷/۲۰ ۱۳:۰۰» (سال فقط اگر سال جاری نیست) */
function mkShortDue(x){
  const mi = MONTHS.indexOf(x.dueMonth)+1, cur = parseFa(getCurrentPersianYMD().year)===parseFa(x.dueYear);
  return faDigits(`${cur ? '' : parseFa(x.dueYear)%100+'/'}${mi}/${parseFa(x.dueDay)}`) + (x.dueTime ? ' '+faDigits(x.dueTime) : '');
}
function intDueLabel(x){ return x.dueYear ? `${fmtDateShort(x.dueDay,x.dueMonth,x.dueYear)}${x.dueTime? ' ساعت '+faDigits(x.dueTime) : ''}` : ''; }
function intOverdue(x){ const t = getCurrentPersianYMD(); return !x.done && x.dueYear && mkDayNum(x.dueYear,x.dueMonth,x.dueDay) < mkDayNum(t.year,t.month,t.day); }
function isReferralChannel(id){
  if(!id) return false;
  const meta = MK.channelMeta[String(id)];
  if(meta && meta.grp==='referral') return true;
  const ch = MKT_CHANNELS.find(c=>String(c.id)===String(id));
  return !!(ch && /ارجاع|معرف|معرفی/.test(ch.name));
}

function setMkLeadView(v){ setViewPref('mkLeads', v); render(); }
function setMkOppStatus(v){ setViewPref('mkOppStatus', v); render(); }
/* برچسب مرحله: «پیگیری ۲»، «پیگیری · بلندمدت»؛ ازدست‌رفته قرمز، بعد از خرید سبز */
function mkStageText(o){
  let t = mkLabel(MK_STAGES, o.stage) || '—';
  if(o.stage==='follow'){ if(o.followN) t += ' '+fmtNum(o.followN); if(o.followLong) t += ' · بلندمدت'; }
  return t;
}
function mkStageBadge(o){
  const cls = o.status==='won' ? 'green' : o.status==='lost' ? 'red' : o.stage==='consult' ? 'gray' : 'amber';
  return `<span class="status ${cls}"><span class="dot"></span>${o.status==='lost' ? 'ازدست‌رفته · ' : ''}${mkStageText(o)}</span>`;
}
function mkLeadsHtml(){
  const P = mkPeriod();
  const inPeriod = l => { const d = mkDayNum(l.year, l.month, l.day); return d===null || (d>=P.a && d<=P.b); };
  const view = viewPref('mkLeads')==='board' ? 'board' : 'list';
  const status = viewPref('mkOppStatus') || 'all';
  const cacheSig = dtSig('mkLeads', [objSig(MK.leads), objSig(MK.nextByOpp), objSig(CUSTOMERS), objSig(PRODUCTS), objSig(MKT_CHANNELS), objSig(APP_USERS), view, status, JSON.stringify(P), state.authUser && state.authUser.id].join('|'));
  const chName = id => id ? mktChannelName(id) : '—';
  let list = MK.leads.filter(inPeriod).filter(inScope);
  if(view==='list' && status!=='all') list = list.filter(o=>o.status===status);
  /* فیلترهای مهم (آیکون فیلتر، در لیست و کانبان): مسئول، شیوهٔ آشنایی، محصول، مرحله، نوع، اقدام */
  const uniq = (arr) => [...new Set(arr.filter(Boolean))].sort((a, b)=>String(a).localeCompare(String(b), 'fa'));
  const prodOpts = uniq(MK.leads.flatMap(oppProducts)).map(n=>[n, n]);
  const ownerOpts = uniq(MK.leads.map(oppOwnerKey)).map(k=>[k, k.startsWith('L:') ? k.slice(2)+' (سابق)' : (userById(k)||{}).fullName||'—']);
  const chOpts = uniq(MK.leads.map(o=>oppChannel(o))).map(id=>[String(id), chName(id)]);
  const nextState = o => { const x = oppNextInteraction(o); return !x ? 'none' : intOverdue(x) ? 'late' : 'has'; };
  const cols = [
    { id:'name', label:'شخص', align:'right', strong:true, keepDigits:true, sort:oppName, text:oppName, cell:o=> o.customerId ? customerLinkHtml(o.customerId, oppName(o)) : oppName(o) },
    { id:'phone', label:'تلفن', text:o=>(oppPerson(o)||{}).phone||'', cell:o=>{ const ph = (oppPerson(o)||{}).phone; return ph? faDigits(ph) : '—'; } },
    { id:'date', label:'تاریخ', sort:o=>mkDayNum(o.year,o.month,o.day)||0, cell:o=>o.year? fmtDateShort(o.day,o.month,o.year) : '—' },
    { id:'channel', label:'شیوهٔ آشنایی', filter:'select', options:[['all','همه'], ...chOpts], match:(o,v)=>String(oppChannel(o)||'')===v, text:o=>o.sourceDetail || chName(oppChannel(o)), cell:o=>o.sourceDetail || chName(oppChannel(o)) },
    { id:'products', label:'محصول مورد علاقه', keepDigits:true, filter:'select', options:[['all','همه'], ...prodOpts], match:(o,v)=>oppProducts(o).includes(v), text:o=>oppProducts(o).join('، '), cell:o=>oppProducts(o).join('، ')||'—' },
    { id:'owner', label:'مسئول', filter:'select', options:[['all','همه'], ...ownerOpts], match:(o,v)=>oppOwnerKey(o)===String(v), text:oppOwnerName, cell:o=>oppOwnerName(o)||'—' },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'],['new','جدید'],['repeat','خرید مجدد']], match:(o,v)=>(o.kind==='repeat'?'repeat':'new')===v, text:o=>o.kind==='repeat'?'خرید مجدد':'جدید', cell:o=>o.kind==='repeat'? 'خرید مجدد' : 'جدید' },
    { id:'next', label:'اقدام بعدی', filter:'select', options:[['all','همه'],['late','اقدام عقب‌افتاده'],['has','دارای اقدام پیش رو'],['none','بدون اقدام']], match:(o,v)=>nextState(o)===v,
      cell:o=>{ const x = oppNextInteraction(o); return x ? `<span class="${intOverdue(x)?'opp-late':''}">${x.kind} · ${intDueLabel(x)}</span>` : '—'; } },
    { id:'stage', label:'مرحله', sort:o=>MK_STAGES.findIndex(s=>s[0]===o.stage), filter:'select', options:[['all','همه'], ...MK_STAGES.map(s=>[s[0], s[1]]), ['follow_long','پیگیری بلندمدت']], match:(o,v)=> v==='follow_long' ? (o.stage==='follow' && o.followLong) : o.stage===v, text:mkStageText, cell:o=>mkStageBadge(o) },
    { id:'lost', label:'دلیل ازدست‌رفتن', filter:'select', options:[['all','همه'], ...uniq(MK.leads.map(o=>o.lostReason)).map(r=>[r, r])], match:(o,v)=>o.lostReason===v, text:o=>o.lostReason, cell:o=>o.lostReason||'—' },
  ];
  const statusTabs = view==='list' ? viewToggleHtml(status, `setMkOppStatus('%V%')`, [['open','باز'],['won','موفق'],['lost','ازدست‌رفته'],['all','همه']]).replace('dt-views','') : '';
  /* کانبان هم همان جست‌وجو و فیلترهای جدول را دارد (بالای کانبان) */
  const board = view==='board' ? dtBoardBar('mkLeads', cols, list.filter(o=>o.status!=='lost'), 'فرصت') : null;
  const body = board ? board.bar + mkLeadBoardHtml(board.list) : dentikTable('mkLeads', { cols, list, cacheSig, emptyText:'فرصتی در این دوره نیست', rowClick: o=>`openMkLead(${o.id})`, bulkActions:bulkDelActions('opportunity','mkLeads') });
  return pageShell({ title:'فرصت‌ها', tools:`${mkPeriodTool()}${viewToggleHtml(view, `setMkLeadView('%V%')`)}${statusTabs}${dtSearchBoxHtml('mkLeads', cols)}
      ${perm('mktSettings.edit')? `<button class="icon-only-btn" title="دلایل ازدست‌رفتن" onclick="openMkLostReasons()">${ICO.settings}</button>` : ''}
      ${perm('opportunity.create')? `<button class="btn" onclick="openMkLead()">+ فرصت جدید</button>` : ''}`,
    body:`${mkNotReadyHtml()}${body}` });
}
/* کانبان: همهٔ مرحله‌ها (فرصت‌های باز و، از «فروش» به بعد، موفق‌ها)؛ «ازدست‌رفته» ناحیهٔ رها کردن هنگام کشیدن.
   رها کردن در «فروش» = موفق و فرم فروش همان شخص */
function mkLeadBoardHtml(list){
  const can = perm('opportunity.edit');
  const endZones = can ? `<div class="kb-endzones">
      <div class="kb-zone lost" ondragover="mkColOver(event)" ondragleave="this.classList.remove('dnd-over')" ondrop="mkColDrop(event,'lost')">✕ ازدست‌رفته</div>
    </div>` : '';
  /* هر کارت دقیقاً دو خط کامل (عنوان، اقدام بعدی)؛ ستون‌ها هم‌عرض و به اندازهٔ پهن‌ترین کارت (شبکهٔ max-content با ستون‌های 1fr) */
  return endZones + `<div class="mk-board-wrap"><div class="mk-board kb-even" style="grid-template-columns:repeat(${MK_STAGES.length},1fr)">${MK_STAGES.map(([st, label])=>{
    const items = list.filter(l=>l.stage===st);
    return `<div class="mk-col" ${can? `ondragover="mkColOver(event)" ondragleave="this.classList.remove('dnd-over')" ondrop="mkColDrop(event,'${st}')"` : ''}><div class="mk-col-h"><span>${label}</span><span class="num mk-col-n">${fmtNum(items.length)}</span></div>
      ${items.map(o=>{ const nx = oppNextInteraction(o), prods = oppProducts(o), what = prods.length ? prods.join('، ') : mkEsc(o.interest||'');
        return `<div class="mk-card" ${can? `draggable="true" ondragstart="mkCardDrag(event,${o.id})" ondragend="dndEnd()"` : ''} onclick="openMkLead(${o.id})">
          <div class="mk-card-t">${faDigits(mkEsc(oppName(o)))}${o.stage==='follow' && (o.followN || o.followLong) ? ` <span class="mk-card-n">${[o.followN? fmtNum(o.followN)+' بار' : '', o.followLong? 'بلندمدت' : ''].filter(Boolean).join(' · ')}</span>` : ''}</div>
          ${nx ? `<div class="mk-card-a"><span class="opp-next ${intOverdue(nx)?'late':''}" onclick="event.stopPropagation();openMkInteraction(${nx.id})">⏰ ${nx.kind} · ${mkShortDue(nx)}</span></div>`
               : `<div class="mk-card-a mk-card-s">${what ? faDigits(what) : 'بدون اقدام بعدی'}</div>`}
        </div>`; }).join('') || '<div class="mk-col-empty">—</div>'}
    </div>`; }).join('')}</div></div>`;
}
function mkLeadBody(l){ return { id:l.id, name:oppName(l), phone:l.phone, year:l.year, month:l.month, day:l.day, channelId:l.channelId, campaignId:l.campaignId, adId:l.adId, ownerId:l.ownerId, stage:l.stage, status:l.status, lostReason:l.lostReason, customerId:l.customerId, note:l.note, productIds:l.productIds||[], oppKind:l.kind||'new' }; }
/* کشیدن کارت: ستون دیگر = تغییر مرحله؛ «موفق» = فرم فروش همان شخص؛ «ازدست‌رفته» = پرسیدن دلیل */
let MK_DRAG_LEAD = null;
function mkCardDrag(e, id){ MK_DRAG_LEAD = id; document.body.classList.add('kb-dragging'); e.dataTransfer.effectAllowed = 'move'; try{ e.dataTransfer.setData('text/plain', String(id)); }catch(_){} const c = e.currentTarget; setTimeout(()=>c.classList.add('dnd-drag'), 0); }
function mkColOver(e){ if(MK_DRAG_LEAD===null) return; e.preventDefault(); e.currentTarget.classList.add('dnd-over'); }
async function mkColDrop(e, stage){
  e.preventDefault(); e.currentTarget.classList.remove('dnd-over'); document.body.classList.remove('kb-dragging');
  const id = MK_DRAG_LEAD; MK_DRAG_LEAD = null; if(id===null) return;
  await mkSetStage(id, stage);
}
/* تغییر مرحله (از کانبان یا از خود فرم). «lost» = ازدست‌رفته در همان مرحله؛ هر مرحلهٔ دیگر فرصتِ ازدست‌رفته را دوباره باز می‌کند.
   رسیدن به «فروش» (یا بعد از آن) = موفق؛ برگشتن به مرحلهٔ قبل از فروش = باز */
async function mkSetStage(id, v){
  const l = MK.leads.find(x=>x.id===+id); if(!l) return;
  const stage = v==='lost' ? l.stage : v, status = v==='lost' ? 'lost' : (MK_AFTER.has(v) ? 'won' : 'open');
  if(stage===l.stage && status===l.status) return;
  if(state.mkLeadForm) mkHarvestOpp();
  let lostReason = l.lostReason;
  if(status==='lost'){
    const reasons = mkLostReasons();
    const pick = prompt(`دلیل ازدست‌رفتن «${oppName(l)}»:\n${reasons.map((r,i)=>`${faDigits(i+1)}. ${r}`).join('\n')}\n\nشماره یا متن دلیل را بنویسید:`, '');
    if(pick===null) return;
    const n = parseFa(pick); lostReason = (n && reasons[n-1]) || pick.trim();
  }
  const prev = [l.stage, l.status], wasWon = l.status==='won'; l.stage = stage; l.status = status; render();
  try{
    await api('mk_leads_save', {method:'POST', body:{ ...mkLeadBody(l), stage, status, lostReason }}); await mkReload(state.mkLeadForm ? l.id : null); render();
    if(status==='won' && !wasWon && l.customerId){ await Promise.all([loadProducts(), loadSales()]); openSaleModal(l.customerId); showToast('فرصت موفق شد — فاکتور را ثبت کنید؛ هپی‌کال ۶ ماه بعد گذاشته شد'); }
  }catch(err){ [l.stage, l.status] = prev; render(); alert(err.message||'خطا در ثبت'); }
}
async function mkSetFollowLong(id, on){
  const l = MK.leads.find(x=>x.id===+id); if(!l) return;
  mkHarvestOpp();
  try{ await api('mk_leads_save', {method:'POST', body:{ ...mkLeadBody(l), followLong:on }}); await mkReload(l.id); render(); }catch(e){ alert(e.message||'خطا در ثبت'); }
}

/* ---- فرم فرصت ---- */
function openMkLead(id){ state.mkLeadForm = id ? String(id) : 'new'; state.mkComposer = state.mkComposer || 'note'; state.mkOppProducts = null; sfForgetInputs('closeMkLead'); render(); }
function closeMkLead(){ state.mkLeadForm = null; state.mkOppProducts = null; render(); }
function mkSelectHtml(id, options, cur, empty, attrs){
  return `<select id="${id}" ${attrs||''}><option value="">${empty||'—'}</option>${options.map(([v,l])=>`<option value="${v}" ${String(cur||'')===String(v)?'selected':''}>${l}</option>`).join('')}</select>`;
}
/* انتخاب چندتایی محصول با جست‌وجو (چیپ‌ها) */
function prodChipsHtml(ids){
  const chips = ids.map(id=>{ const p = PRODUCTS.find(x=>String(x.id)===String(id)); return p ? `<span class="pc-chip">${p.name}<button type="button" onclick="prodChipRemove('${id}')">×</button></span>` : ''; }).join('');
  return `<div class="pc-box" onclick="document.getElementById('pc-input').focus()">${chips}
    <input id="pc-input" class="pc-input" data-no-value-restore autocomplete="off" placeholder="${ids.length? '' : 'نام محصول را تایپ کنید…'}" oninput="prodChipsSearch(this)" onfocus="prodChipsSearch(this)" onkeydown="if(event.key==='Enter'){event.preventDefault();const b=document.querySelector('#pc-list .st-item');if(b)b.click();}"/>
    <div class="st-list" id="pc-list" style="display:none"></div></div>`;
}
function prodChipsSearch(el){
  const q = el.value.trim().toLowerCase(), sel = state.mkOppProducts||[];
  const items = PRODUCTS.filter(p=>p.active!==false && !sel.includes(String(p.id)) && (!q || srchMatch([p.name, p.category], q) || (p.category||'').toLowerCase().includes(q)));
  const list = document.getElementById('pc-list');
  list.innerHTML = items.map(p=>`<button type="button" class="st-item" onmousedown="event.preventDefault()" onclick="prodChipAdd('${p.id}')"><span>${p.name}</span><i>${p.category||''}</i></button>`).join('') || '<div class="st-head">محصولی پیدا نشد</div>';
  list.style.display = 'block';
}
function mkHarvestOpp(){ /* مقدارهای فرم قبل از رندرِ داخلی */
  const keep = {}; ['mko-first','mko-last','mko-owner','mko-text','mko-kind','mko-channel','cc-opp-id','cc-oppref-id'].forEach(id=>{ const el = document.getElementById(id); if(el) keep[id] = el.value; });
  state.mkOppKeep = keep;
}
function prodChipAdd(id){ mkHarvestOpp(); state.mkOppProducts = [...(state.mkOppProducts||[]), String(id)]; render(); setTimeout(()=>{ const el = document.getElementById('pc-input'); if(el){ el.focus(); } }, 0); }
function prodChipRemove(id){ mkHarvestOpp(); state.mkOppProducts = (state.mkOppProducts||[]).filter(x=>x!==String(id)); SF_DIRTY['closeMkLead'] = true; render(); }
function setMkComposer(v){ mkHarvestOpp(); state.mkComposer = v; render(); }
function mkOppRefToggle(sel){ const r = document.getElementById('mko-ref-row'); if(r) r.style.display = isReferralChannel(sel.value) ? '' : 'none'; }
function mkLeadFormHtml(){
  if(!state.mkLeadForm) return '';
  const isEdit = state.mkLeadForm!=='new';
  const o = isEdit ? MK.leads.find(x=>String(x.id)===state.mkLeadForm) : null;
  if(isEdit && !o){ state.mkLeadForm = null; return ''; }
  if(!state.mkOppProducts) state.mkOppProducts = o ? (o.productIds||[]).map(String) : [];
  const keep = state.mkOppKeep || {}; state.mkOppKeep = null;
  const ro = o ? !permRow('opportunity', 'edit', o) : !perm('opportunity.create');
  const person = o ? oppPerson(o) : null;
  const ownerDefault = keep['mko-owner']!==undefined ? keep['mko-owner'] : (o ? o.ownerId : (state.authUser? String(state.authUser.id) : ''));
  const q = x => String(x||'').replace(/"/g,'&quot;');
  const personBlock = isEdit
    ? `<div class="opp-line">
        ${person? `<a class="cust-link opp-person" title="پروفایل و ویرایش شخص" onclick="event.stopPropagation();openCustomerProfile(${person.id})">${person.name}</a>` : `<b class="opp-person">${oppName(o)}</b>`}
        ${[person && person.phone ? `<span class="num">${faDigits(person.phone)}</span>` : '', oppChannel(o) ? `<span>${mktChannelName(oppChannel(o))}</span>` : '', o.kind==='repeat' ? '<span>خرید مجدد</span>' : ''].filter(Boolean).map(x=>`<i>·</i>${x}`).join('')}
        <span class="opp-stage">${ro ? mkStageBadge(o) : `${o.stage==='follow' && o.status==='open' ? `<label class="opp-long" title="پیگیری بلندمدت"><input type="checkbox" ${o.followLong?'checked':''} onchange="mkSetFollowLong(${o.id}, this.checked)"/> بلندمدت</label>` : ''}
          ${o.stage==='follow' && o.followN ? `<span class="opp-follow-n" title="تعداد پیگیری‌های انجام‌شده">${fmtNum(o.followN)} پیگیری</span>` : ''}
          <select class="opp-stage-sel st-${o.status}" title="مرحلهٔ فرصت" onchange="mkSetStage(${o.id}, this.value)">${MK_STAGES.map(([k, l])=>`<option value="${k}" ${o.status!=='lost' && o.stage===k?'selected':''}>${l}</option>`).join('')}<option value="lost" ${o.status==='lost'?'selected':''}>ازدست‌رفته</option></select>`}</span>
      </div>
      ${o.status==='lost' && o.lostReason ? `<div class="de-hint">دلیل ازدست‌رفتن: ${mkEsc(o.lostReason)}</div>` : ''}
      ${o.interest ? `<div class="de-hint">کالای مورد نظر: ${mkEsc(o.interest)}</div>` : ''}`
    : `<div class="field"><label>شخص موجود</label>${customerComboHtml('opp', keep['cc-opp-id']||'')}<div class="de-hint" style="margin-top:4px">اگر شخص جدید است، خالی بگذارید و مشخصاتش را پایین وارد کنید.</div></div>
      <div id="mko-newperson">
        <div class="sf-row"><div class="field"><label>نام</label><input id="mko-first" value="${q(keep['mko-first'])}"/></div><div class="field"><label>نام خانوادگی</label><input id="mko-last" value="${q(keep['mko-last'])}"/></div></div>
        <div class="sf-row"><div class="field"><label>تلفن</label>${latinNumInputHtml('mko-phone', '', 'tel', 'مثلاً: 09121234567')}</div>
          <div class="field"><label>شیوهٔ آشنایی</label>${mkSelectHtml('mko-channel', MKT_CHANNELS.map(c=>[c.id, c.name]), keep['mko-channel']||'', null, 'onchange="mkOppRefToggle(this)"')}</div></div>
        <div class="field" id="mko-ref-row" style="${isReferralChannel(keep['mko-channel'])? '' : 'display:none'}"><label>معرف</label>${customerComboHtml('oppref', keep['cc-oppref-id']||'')}</div>
      </div>`;
  const timeline = isEdit ? mkOppTimelineHtml(o, keep, ro) : '';
  return stdFormHtml({ recordId: o? o.id : null, entity:'فرصت', isEdit, name: o? oppName(o) : '', formKey:'mkLead', width:600, readOnly:ro, stayOpen:true,
    onSave: ro? null : 'saveMkLead()', onClose:'closeMkLead', onDelete: isEdit && !ro ? `deleteMkLead(${o.id})` : null, body:`
    ${personBlock}
    <div class="field"><label>محصول مورد علاقه</label>${prodChipsHtml(state.mkOppProducts)}</div>
    <div class="field"><label>مسئول پیگیری</label>${mkSelectHtml('mko-owner', APP_USERS.map(u=>[u.id, u.fullName]), ownerDefault, o && !o.ownerId && o.legacyOwner ? o.legacyOwner+' (کارشناس سابق)' : null)}</div>
    ${timeline}` });
}
/* سوابق فرصت: کادر ثبت (یادداشت | تعامل) + فهرست به ترتیب زمان */
function mkOppTimelineHtml(o, keep, ro){
  const mode = state.mkComposer==='int' ? 'int' : 'note';
  const ts = x => x.createdAt || '';
  const h = mkHist(o.id);
  const events = [
    ...(h ? h.notes : []).map(n=>({ t:ts(n), kind:'note', n })),
    ...(h ? h.interactions : MK.interactions.filter(x=>x.oppId===o.id)).map(x=>({ t:ts(x), kind:'int', x })),
  ].sort((a,b)=> String(b.t).localeCompare(String(a.t)) || ((b.n||b.x).id - (a.n||a.x).id));
  /* اقدام‌های موعددارِ انجام‌نشده بالای فهرست (نزدیک‌ترین موعد اول) تا کاربر اول کارهای پیش رویش را ببیند */
  const due = e => e.kind==='int' && !e.x.done && e.x.dueYear;
  const pend = events.filter(due).sort((a, b)=>mkIntDueKey(a.x) - mkIntDueKey(b.x));
  events.splice(0, events.length, ...pend, ...events.filter(e=>!due(e)));
  const when = t => { if(!t) return ''; const f = isoToFaDateTime(t); return `${f.date}${f.time? ' '+f.time : ''}`; };
  const who = r => (userById(String(r.userId))||{}).fullName || r.legacyUser || '';
  const rows = events.map(e=> e.kind==='note'
    ? `<div class="tl-row"><span class="tl-ico">✎</span><div class="tl-body"><div class="tl-text">${String(e.n.text).replace(/</g,'&lt;')}</div><div class="tl-meta">یادداشت · ${who(e.n)} · <span class="num">${when(e.t)}</span></div></div>
        ${ro? '' : `<button type="button" class="tl-del" title="حذف" onclick="deleteMkNote(${e.n.id})">×</button>`}</div>`
    : `<div class="tl-row tl-int ${e.x.done?'done':''}" onclick="openMkInteraction(${e.x.id})">
        <span class="tl-check ${e.x.done?'on':''}" title="${e.x.done?'انجام شده':'انجام شد'}" onclick="event.stopPropagation();toggleMkInteractionDone(${e.x.id})">${e.x.done? ICO.checkmark : ''}</span>
        <div class="tl-body"><div class="tl-text"><span class="tl-kind-ico">${MK_INT_ICON[e.x.kind]||''}</span><b>${e.x.kind}</b>${e.x.text? ' — '+String(e.x.text).replace(/</g,'&lt;') : ''}</div>
          <div class="tl-meta">${e.x.dueYear? `<span class="${intOverdue(e.x)?'opp-late':''}">⏰ ${intDueLabel(e.x)}</span> · ` : ''}${who(e.x)} · <span class="num">${when(e.t)}</span></div></div>
        ${permRow('crmAction', 'edit', e.x) ? `<button type="button" class="tl-del tl-ed" title="ویرایش اقدام" onclick="event.stopPropagation();openMkInteraction(${e.x.id})">✎</button>` : ''}${permRow('crmAction', 'delete', e.x) ? `<button type="button" class="tl-del" title="حذف اقدام" onclick="event.stopPropagation();deleteMkInteraction(${e.x.id})">×</button>` : ''}</div>`).join('');
  const created = `<div class="tl-row tl-start"><span class="tl-ico">●</span><div class="tl-body"><div class="tl-text">فرصت ثبت شد${oppChannel(o)? ' — '+mktChannelName(oppChannel(o)) : ''}</div><div class="tl-meta num">${o.year? fmtDateShort(o.day,o.month,o.year) : ''}</div></div></div>`;
  return `<div class="field" data-print="سوابق"><label>سوابق</label>
    ${ro? '' : `<div class="tl-composer">
      <div class="tl-bar">
        <div class="inv-mode tl-mode"><button type="button" class="${mode==='note'?'on':''}" onclick="setMkComposer('note')">+ یادداشت</button><button type="button" class="${mode==='int'?'on':''}" onclick="setMkComposer('int')">+ اقدام</button></div>
        ${mode==='int'? (()=>{ const k = state.mkIntKind || 'تماس'; return `<input type="hidden" id="mko-kind" value="${k}"/>
          <div class="tl-kind"><button type="button" class="tl-kind-btn" onclick="toggleMkKindMenu()">${MK_INT_ICON[k]}<span>${k}</span><b>▾</b></button>
            ${state.mkKindOpen? `<div class="tl-kind-menu">${MK_INT_KINDS.map(x=>`<button type="button" class="${x===k?'on':''}" onclick="pickMkKind('${x}')">${MK_INT_ICON[x]}<span>${x}</span></button>`).join('')}</div>` : ''}</div>
          <div class="tl-due">${calendarPopupHtml('mkodue', getCurrentPersianYMD().year, getCurrentPersianYMD().month, '', true)}</div>`; })() : ''}
      </div>
      <div class="tl-send"><textarea id="mko-text" placeholder="${mode==='note'? 'یادداشت…' : 'شرح اقدام (اختیاری)…'}">${String(keep['mko-text']||'').replace(/</g,'&lt;')}</textarea>
        <button type="button" class="sf-saveico mk-send" title="ثبت" aria-label="ثبت" onclick="mkTimelineAdd(${o.id})"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg></button></div>
    </div>`}
    <div class="tl-list">${rows}${h ? created : '<div class="de-hint">در حال گرفتن سوابق…</div>'}</div></div>`;
}
async function mkTimelineAdd(oppId){
  const text = (document.getElementById('mko-text')||{}).value || '';
  const mode = state.mkComposer==='int' ? 'int' : 'note';
  try{
    if(mode==='note'){
      if(!text.trim()){ alert('متن یادداشت را بنویسید.'); return; }
      await api('notes_save', {method:'POST', body:{ entityType:'opportunity', entityId:oppId, text:text.trim() }});
    } else {
      const day = (document.getElementById('cal-date-day-mkodue')||{}).value || '';
      await api('mk_interactions_save', {method:'POST', body:{ oppId, kind:(document.getElementById('mko-kind')||{}).value||'تماس', text:text.trim(),
        dueYear: day? document.getElementById('cal-date-year-mkodue').value : '', dueMonth: day? document.getElementById('cal-date-month-mkodue').value : '', dueDay: day,
        dueTime: day? readCalendarPopupTime('mkodue') : '', done: !day }});
      delete state['mkodueCalPick']; delete state['cf_mkodueTime'];
    }
    mkHarvestOpp(); if(state.mkOppKeep) state.mkOppKeep['mko-text'] = '';
    const t = document.getElementById('mko-text'); if(t) t.value = '';
    await mkReload(oppId); render();
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteMkNote(id){
  if(!await dkConfirm('این یادداشت حذف شود؟')) return;
  try{ mkHarvestOpp(); await api('notes_delete', {method:'POST', body:{id}}); await mkReload(state.mkLeadForm && state.mkLeadForm!=='new' ? +state.mkLeadForm : null); render(); }catch(e){ alert(e.message||'خطا در حذف'); }
}
async function toggleMkInteractionDone(id){
  const x = mkIntById(id); if(!x) return;
  try{ mkHarvestOpp(); await api('mk_interactions_save', {method:'POST', body:{ ...mkIntBody(x), done:!x.done }}); await mkReload(x.oppId); render(); }catch(e){ alert(e.message||'خطا'); }
}
function mkIntBody(x){ return { id:x.id, oppId:x.oppId, kind:x.kind, text:x.text, dueYear:x.dueYear, dueMonth:x.dueMonth, dueDay:x.dueDay, dueTime:x.dueTime, done:!!x.done }; }
async function saveMkLead(){
  const isEdit = state.mkLeadForm!=='new';
  const o = isEdit ? MK.leads.find(x=>String(x.id)===state.mkLeadForm) : null;
  const v = id => (document.getElementById(id)||{}).value || '';
  const productIds = (state.mkOppProducts||[]).slice();
  try{
    if(isEdit){
      await api('mk_leads_save', {method:'POST', body:{ ...mkLeadBody(o), productIds, ownerId:v('mko-owner') || o.ownerId }});
      await refreshMkLead(o.id); showToast('فرصت ثبت شد'); closeMkLead(); return true;
    }
    let cid = +v('cc-opp-id') || null;
    if(!cid){
      const first = v('mko-first').trim(), last = v('mko-last').trim();
      if(!first && !last){ alert('شخص موجود را انتخاب کنید یا نام شخص جدید را بنویسید.'); return; }
      const name = (first+' '+last).trim(), phone = readLatinNum('mko-phone');
      const dup = personDupByPhone(phone);
      if(dup && await dkConfirm(`«${dup.name}» از قبل ثبت شده — فرصت برای همین شخص ثبت شود؟`)) cid = dup.id;
      else if(dup){ return; }
      else {
        const t = getCurrentPersianYMD(), channelId = v('mko-channel');
        const res = await saveCustomerApi({ name, phone, city:'', address:'', birthYear:'', birthMonth:'', birthDay:'', acqYear:t.year, acqMonth:t.month, acqDay:parseFa(t.day),
          channelId, occupation:'', nationalId:'', note:'', referrerId: isReferralChannel(channelId) ? v('cc-oppref-id') : '' });
        cid = res && res.id; await refreshCustomer(cid);
      }
    }
    const person = custById(cid) || {};
    const t = getCurrentPersianYMD();
    const res = await api('mk_leads_save', {method:'POST', body:{ name:person.name||'', customerId:cid, productIds, ownerId:v('mko-owner'), stage:'consult', status:'open',
      oppKind: personHasSale(cid) ? 'repeat' : 'new', year:t.year, month:t.month, day:t.day }});
    await refreshMkLead(res && res.id); showToast('فرصت ثبت شد');
    if(res && res.id){ state.mkLeadForm = String(res.id); state.mkOppProducts = null; sfForgetInputs('closeMkLead'); render(); }
    return true;
  }catch(e){ alert(e.message||'خطا در ثبت فرصت'); }
}
async function deleteMkLead(id){
  if(!await dkConfirm('این فرصت و سوابقش حذف شود؟')) return;
  try{ await api('mk_leads_delete', {method:'POST', body:{id}}); await loadMkData(); closeMkLead(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* ---- فرم یک تعامل (از کارت کانبان یا سوابق) ---- */
function openMkInteraction(id){ state.mkIntForm = id; const x = mkIntById(id); delete state['mkintdueCalPick']; delete state['mkintdueCalCleared']; state['cf_mkintdueTime'] = x ? (x.dueTime||'') : ''; render(); }
function closeMkInteraction(){ state.mkIntForm = null; render(); }
function mkInteractionFormHtml(){
  if(!state.mkIntForm) return '';
  const x = mkIntById(state.mkIntForm);
  if(!x){ state.mkIntForm = null; return ''; }
  const o = MK.leads.find(l=>l.id===x.oppId);
  const ro = x.id ? !(permRow('crmAction', 'edit', x) || permRow('crmAction', 'done', x)) : !perm('crmAction.create');
  const t = getCurrentPersianYMD();
  return stdFormHtml({ entity:'اقدام', isEdit:true, name: `${x.kind}${o? ' — '+oppName(o) : ''}`, width:440, z:1300, readOnly:ro, noPrint:true,
    onSave: ro? null : 'saveMkInteraction()', onClose:'closeMkInteraction', onDelete: ro? null : `deleteMkInteraction(${x.id})`,
    links: o? `<button type="button" class="sf-ico" title="باز کردن فرصت" onclick="stdFormClose('closeMkInteraction').then(()=>openMkLead(${o.id}))">${ICO.form}</button>` : '', body:`
    <div class="sf-row"><div class="field"><label>نوع</label>${mkSelectHtml('mki-kind', MK_INT_KINDS.map(k=>[k,k]), x.kind).replace('<option value="">—</option>','')}</div>
      <div class="field"><label>زمان</label>${calendarPopupHtml('mkintdue', x.dueYear||t.year, x.dueMonth||t.month, x.dueDay||'', true)}</div></div>
    <div class="field"><label>شرح</label><textarea id="mki-text">${String(x.text||'').replace(/</g,'&lt;')}</textarea></div>
    <label class="ts-row"><input type="checkbox" id="mki-done" ${x.done?'checked':''}/> انجام شده</label>` });
}
async function saveMkInteraction(){
  const x = mkIntById(state.mkIntForm); if(!x) return true;
  const v = id => (document.getElementById(id)||{}).value || '';
  const day = v('cal-date-day-mkintdue');
  try{
    await api('mk_interactions_save', {method:'POST', body:{ ...mkIntBody(x), kind:v('mki-kind'), text:v('mki-text'),
      dueYear: day? v('cal-date-year-mkintdue') : '', dueMonth: day? v('cal-date-month-mkintdue') : '', dueDay: day, dueTime: day? readCalendarPopupTime('mkintdue') : '',
      done: !!(document.getElementById('mki-done')||{}).checked }});
    await mkReload(x.oppId); closeMkInteraction(); return true;
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteMkInteraction(id){
  if(!await dkConfirm('این اقدام حذف شود؟')) return;
  const x = mkIntById(id);
  try{ await api('mk_interactions_delete', {method:'POST', body:{id}}); await mkReload(x && x.oppId); closeMkInteraction(); }catch(e){ alert(e.message||'خطا در حذف'); }
}
/* ---- بانک یادداشت‌ها ---- */
function openMkLostReasons(){ state.mkLostForm = true; render(); }
function closeMkLostReasons(){ state.mkLostForm = false; render(); }
function mkLostReasonsFormHtml(){
  if(!state.mkLostForm) return '';
  return stdFormHtml({ entity:'دلایل ازدست‌رفتن لید', isEdit:true, name:'', width:420, noPrint:true, saveLabel:'ثبت', onSave:'saveMkLostReasons()', onClose:'closeMkLostReasons', body:`
    <div class="field"><label>هر دلیل در یک خط</label><textarea id="mk-lost-list" style="min-height:180px">${mkLostReasons().join('\n')}</textarea></div>` });
}
async function saveMkLostReasons(){
  const list = (document.getElementById('mk-lost-list').value||'').split('\n').map(s=>s.trim()).filter(Boolean);
  try{ await api('mk_settings_save', {method:'POST', body:{ key:'lostReasons', value:list }}); await loadMkData(); closeMkLostReasons(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}

/* ---- کمپین‌ها (نتایج کلِ عمر کمپین) ---- */
/* rpt: نسخهٔ گزارش (گزارش › مارکتینگ › کمپین‌ها): نتایج در بازهٔ تاریخ، بدون افزودن و ویرایش */
function mkCampaignsHtml(rpt){
  const ctx = mkCtx(), P = rpt ? mkPeriod() : null;
  const rows = campaignRunsList().map(c=>{ const meta = MK.campaignMeta[String(c.id)] || {}; return { ...c, meta, m: mkMetrics(P ? P.a : MK_ALL[0], P ? P.b : MK_ALL[1], {campaignId:c.id}, ctx) }; })
    .sort((x,y)=>y.log.id-x.log.id);
  const period = r => r.meta.start_year ? `${fmtDateShort(r.meta.start_day, r.meta.start_month, r.meta.start_year)}${r.meta.end_year? ' تا '+fmtDateShort(r.meta.end_day, r.meta.end_month, r.meta.end_year) : ''}` : '—';
  const cols = [
    { id:'name', label:'کمپین', align:'right', strong:true, keepDigits:true, sort:r=>r.name, filter:true, text:r=>r.name, cell:r=>r.name },
    { id:'status', label:'وضعیت', cell:r=>statusBadge3(r.data.status) },
    { id:'objective', label:'هدف', filter:true, text:r=>mkLabel(MK_OBJECTIVES, r.meta.objective), cell:r=>mkLabel(MK_OBJECTIVES, r.meta.objective)||'—' },
    { id:'period', label:'بازه', cell:period },
    { id:'budget', label:'بودجه', sort:r=>+r.meta.budget||0, cell:r=>+r.meta.budget? fmtMoney(r.meta.budget) : '—' },
    { id:'cost', label:'هزینه', sort:r=>r.m.cost, cell:r=>fmtMoney(Math.round(r.m.cost)) },
    { id:'used', label:'مصرف بودجه', sort:r=>+r.meta.budget? r.m.cost/r.meta.budget : 0, cell:r=>+r.meta.budget? mkPct(rate(r.m.cost, +r.meta.budget)) : '—' },
    { id:'leads', label:'لید', sort:r=>r.m.leads, cell:r=>mkInt(r.m.leads) },
    { id:'cust', label:'مشتری جدید', sort:r=>r.m.newCustomers, cell:r=>mkInt(r.m.newCustomers) },
    { id:'revenue', label:'فروش', sort:r=>r.m.revenue, cell:r=>fmtMoney(Math.round(r.m.revenue)) },
    { id:'cpl', label:'CPL', sort:r=>r.m.cpl||0, cell:r=>r.m.cpl===null? '—' : fmtMoney(Math.round(r.m.cpl)) },
    { id:'cac', label:'CAC', sort:r=>r.m.cac||0, cell:r=>r.m.cac===null? '—' : fmtMoney(Math.round(r.m.cac)) },
    { id:'roas', label:'ROAS', sort:r=>r.m.roas||0, cell:r=>mkRoas(r.m.roas) },
  ];
  if(rpt) return pageShell({ title:'کمپین‌ها', tools:`${mkPeriodTool()}${dtSearchBoxHtml('rptMkCampaigns', cols)}`, body:`${mkNotReadyHtml()}${dentikTable('rptMkCampaigns', { cols, list:rows, totals:false, emptyText:'کمپینی ثبت نشده' })}
    <div class="tf-note">هزینه، لید، مشتری جدید و فروش هر کمپین در بازهٔ انتخاب‌شده. CPL = هزینه ÷ لید، CAC = هزینه ÷ مشتری جدید، ROAS = فروش ÷ هزینه.</div>` });
  return pageShell({ title:'کمپین‌ها', tools:`${dtSearchBoxHtml('mkCampaigns', cols)}${perm('campaign.create')? `<button class="btn" onclick="startProcessRunNew('campaigns')">+ کمپین جدید</button>` : ''}`,
    body:`${mkNotReadyHtml()}<div class="tf-note" style="margin-bottom:12px">هر کمپین همان اجرای فرایند «برگزاری کمپین» است؛ اینجا هدف، بودجه و نتایجش اضافه شده. مبلغ‌ها به تومان؛ نتایج از ابتدای کمپین تا امروز.</div>
    ${dentikTable('mkCampaigns', { cols, list:rows, emptyText:'کمپینی ثبت نشده', rowClick:r=>`openMkCampaign(${r.id})` })}` });
}
/* انتخاب چند محصول بر اساس دسته‌بندی: هر دسته جمع‌شونده با «همهٔ این دسته»، و جست‌وجو */
function mkProdPickHtml(name, sel, ro){
  const groups = {};
  PRODUCTS.forEach(p=>{ const c = p.category || 'بدون دسته'; (groups[c] = groups[c] || []).push(p); });
  const cats = Object.keys(groups).sort((a, b)=>a.localeCompare(b, 'fa'));
  return `<div class="pp-box">
    ${ro ? '' : `<input class="pp-q" placeholder="جست‌وجوی محصول…" autocomplete="off" data-no-value-restore oninput="mkProdPickFilter(this)"/>`}
    ${cats.map(c=>{ const items = groups[c], n = items.filter(p=>sel.includes(String(p.id))).length;
      return `<details class="pp-cat" ${n ? 'open' : ''}><summary><label onclick="event.stopPropagation()"><input type="checkbox" ${n && n===items.length ? 'checked' : ''} ${ro?'disabled':''} onchange="mkProdPickAll(this)"/></label>
        <b>${mkEsc(c)}</b><span class="pp-n num">${n ? fmtNum(n)+' از ' : ''}${fmtNum(items.length)}</span></summary>
        <div class="mk-checks">${items.map(p=>`<label data-q="${mkEsc((p.name+' '+(p.code||'')).toLowerCase())}"><input type="checkbox" name="${name}" value="${p.id}" ${sel.includes(String(p.id))?'checked':''} ${ro?'disabled':''} onchange="mkProdPickCount(this)"/> ${mkEsc(p.name)}</label>`).join('')}</div></details>`; }).join('')}
  </div>`;
}
function mkProdPickAll(el){ const d = el.closest('.pp-cat'); d.querySelectorAll('.mk-checks input').forEach(i=>{ if(i.closest('label').style.display!=='none') i.checked = el.checked; }); mkProdPickCount(el); }
function mkProdPickCount(el){
  const d = el.closest('.pp-cat'), all = d.querySelectorAll('.mk-checks input'), n = [...all].filter(i=>i.checked).length;
  d.querySelector('.pp-n').textContent = (n ? fmtNum(n)+' از ' : '') + fmtNum(all.length);
  d.querySelector('summary input').checked = n>0 && n===all.length;
}
function mkProdPickFilter(el){
  const q = el.value.trim().toLowerCase(), box = el.closest('.pp-box');
  box.querySelectorAll('.pp-cat').forEach(d=>{ let any = false;
    d.querySelectorAll('.mk-checks label').forEach(l=>{ const ok = !q || l.dataset.q.includes(q); l.style.display = ok ? '' : 'none'; if(ok) any = true; });
    d.style.display = any ? '' : 'none'; if(q && any) d.open = true; });
}
async function deleteMkCampaign(id){ state.mkCampaignForm = null; await deleteProcessRun(+id); }
function openMkCampaign(id){ state.mkCampaignForm = String(id); render(); }
function closeMkCampaign(){ state.mkCampaignForm = null; render(); }
function mkCampaignFormHtml(){
  if(!state.mkCampaignForm) return '';
  const c = campaignRunsList().find(x=>String(x.id)===state.mkCampaignForm);
  if(!c){ state.mkCampaignForm = null; return ''; }
  const meta = MK.campaignMeta[String(c.id)] || {};
  const m = mkMetrics(MK_ALL[0], MK_ALL[1], {campaignId:c.id});
  const ro = !perm('campaign.edit');
  const chIds = String(meta.channel_ids||'').split(',').filter(Boolean), prIds = String(meta.product_ids||'').split(',').filter(Boolean);
  const checks = (name, list, sel) => `<div class="mk-checks">${list.map(([v,l])=>`<label><input type="checkbox" name="${name}" value="${v}" ${sel.includes(String(v))?'checked':''} ${ro?'disabled':''}/> ${l}</label>`).join('') || '<span style="color:var(--ink-faint)">—</span>'}</div>`;
  const money = (id, v) => `<input id="${id}" type="text" inputmode="numeric" value="${+v? moneyIn(v) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/>`;
  const today = getCurrentPersianYMD();
  const tgtL = +meta.target_leads, tgtR = +meta.target_revenue;
  return stdFormHtml({ entity:'کمپین', isEdit:true, name:c.name, width:620, readOnly:ro, onSave: ro? null : 'saveMkCampaign()', onClose:'closeMkCampaign',
    onDelete: perm('campaign.delete') ? `deleteMkCampaign(${c.id})` : null,
    links:`<button type="button" class="sf-ico" title="فرم اجرای فرایند کمپین" onclick="stdFormClose('closeMkCampaign').then(()=>openActivityRunLog(${c.id}))">${ICO.activity}</button>`, body:`
    <div class="mk-results" data-print="نتایج">
      <div><span>هزینه</span><b class="num">${fmtMoney(Math.round(m.cost))}</b>${+meta.budget? `<i>${mkPct(rate(m.cost, +meta.budget))} از بودجه</i>` : ''}</div>
      <div><span>لید</span><b class="num">${mkInt(m.leads)}</b>${tgtL? `<i>هدف: ${fmtNum(tgtL)}</i>` : ''}</div>
      <div><span>مشتری جدید</span><b class="num">${mkInt(m.newCustomers)}</b><i>${statusBadge3(c.data.status)}</i></div>
      <div><span>فروش</span><b class="num">${fmtMoney(Math.round(m.revenue))}</b>${tgtR? `<i>${mkPct(rate(m.revenue, tgtR))} از هدف</i>` : ''}</div>
      <div><span>CPL</span><b class="num">${m.cpl===null?'—':fmtMoney(Math.round(m.cpl))}</b></div>
      <div><span>ROAS</span><b class="num">${mkRoas(m.roas)}</b></div>
    </div>
    <div class="sf-row"><div class="field"><label>هدف کمپین</label>${mkSelectHtml('mkc-objective', MK_OBJECTIVES, meta.objective, null, ro?'disabled':'')}</div>
      <div class="field"><label>مسئول</label>${mkSelectHtml('mkc-owner', APP_USERS.map(u=>[u.id, u.fullName]), meta.owner_user_id, null, ro?'disabled':'')}</div></div>
    <div class="sf-row"><div class="field"><label>شروع</label>${calendarPopupHtml('mkcstart', meta.start_year||today.year, meta.start_month||today.month, meta.start_day||'')}</div>
      <div class="field"><label>پایان</label>${calendarPopupHtml('mkcend', meta.end_year||today.year, meta.end_month||today.month, meta.end_day||'')}</div></div>
    <div class="sf-row"><div class="field"><label>بودجه (تومان)</label>${money('mkc-budget', meta.budget)}</div>
      <div class="field"><label>بخش مشتری هدف</label>${mkSelectHtml('mkc-segment', CUSTOMER_SEGMENTS.map(s=>[s.id, s.name]), meta.segment_id, null, ro?'disabled':'')}</div></div>
    <div class="sf-row"><div class="field"><label>هدف تعداد لید</label><input id="mkc-tleads" inputmode="numeric" value="${tgtL? fmtNum(tgtL) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
      <div class="field"><label>هدف فروش (تومان)</label>${money('mkc-trevenue', tgtR)}</div></div>
    <div class="field"><label>لیدهای ثبت‌نشده (تعداد دستی)</label><input id="mkc-mleads" inputmode="numeric" value="${+meta.manual_leads? fmtNum(meta.manual_leads) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
    <div class="field"><label>کانال‌ها</label>${checks('mkc-ch', MKT_CHANNELS.map(x=>[x.id, x.name]), chIds)}</div>
    <div class="field"><label>محصولات</label>${mkProdPickHtml('mkc-pr', prIds, ro)}</div>` });
}
async function saveMkCampaign(){
  const id = state.mkCampaignForm; if(!id) return true;
  const v = x => (document.getElementById(x)||{}).value || '';
  const checked = name => [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(x=>x.value);
  const sd = v('cal-date-day-mkcstart'), ed = v('cal-date-day-mkcend');
  const body = { runId:id, objective:v('mkc-objective'), ownerId:v('mkc-owner'),
    startYear: sd? v('cal-date-year-mkcstart') : '', startMonth: sd? v('cal-date-month-mkcstart') : '', startDay: sd,
    endYear: ed? v('cal-date-year-mkcend') : '', endMonth: ed? v('cal-date-month-mkcend') : '', endDay: ed,
    budget:moneyOut(v('mkc-budget')), segmentId:v('mkc-segment'), targetLeads:parseFa(v('mkc-tleads')), targetRevenue:moneyOut(v('mkc-trevenue')),
    manualLeads:parseFa(v('mkc-mleads')), channelIds:checked('mkc-ch'), productIds:checked('mkc-pr') };
  try{ await api('mk_campaign_meta_save', {method:'POST', body}); await loadMkData(); closeMkCampaign(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت کمپین'); }
}

/* ---- تبلیغات ---- */
function mkAdsHtml(rpt){
  const P = mkPeriod();
  const ctx = mkCtx();
  /* هزینه، نمایش و کلیکِ تبلیغ بازه‌ای به نسبت روزهایی که در بازهٔ انتخابی است (مثلاً تبلیغ ۱۵ مهر تا ۱۵ آبان: نصفش در مهر) */
  const list = MKT_ADS.filter(ad=>{ const [s,e] = mkAdSpan(ad); return s===null || mkFrac(s, e, P.a, P.b)>0; }).map(ad=>{
    const [s, e] = mkAdSpan(ad), fr = s===null ? 1 : mkFrac(s, e, P.a, P.b), n0 = mkAdNums(ad);
    const n = { ...n0, impressions:(n0.impressions||0)*fr, clicks:(n0.clicks||0)*fr }, leads = MK.leads.filter(l=>l.adId===String(ad.id)).length;
    return { ad, n, leads, cost:(+ad.cost||0)*fr, full:+ad.cost||0, fr, days: s===null ? 0 : e - s + 1, campaignId: mkAdCampaign(ad) };
  });
  const dateStr = r => r.ad.dayTo ? `${fmtDateShort(r.ad.day,r.ad.month,r.ad.year)} تا ${fmtDateShort(r.ad.dayTo,r.ad.monthTo||r.ad.month,r.ad.yearTo||r.ad.year)}` : fmtDateShort(r.ad.day,r.ad.month,r.ad.year);
  const cols = [
    { id:'date', label:'تاریخ', sort:r=>mkAdSpan(r.ad)[0]||0, cell:dateStr },
    { id:'title', label:'عنوان', align:'right', strong:true, keepDigits:true, sort:r=>r.ad.title, filter:true, text:r=>r.ad.title||'', cell:r=>r.ad.title||'—' },
    { id:'channel', label:'کانال', filter:true, text:r=>mktChannelName(r.ad.channelId), cell:r=>mktChannelName(r.ad.channelId) },
    { id:'campaign', label:'کمپین', keepDigits:true, filter:true, text:r=>campaignName(r.campaignId), cell:r=>campaignName(r.campaignId)||'—' },
    { id:'cat', label:'دستهٔ هزینه', filter:true, text:r=>mkCostCatName(mkAdTypeCat(r.ad.type)), cell:r=>mkCostCatName(mkAdTypeCat(r.ad.type))||'—' },
    { id:'type', label:'روش', filter:true, text:r=>r.ad.type||'', cell:r=>r.ad.type||'—' },
    { id:'cost', label:'هزینه در بازه', sort:r=>r.cost, cell:r=>`${fmtMoney(Math.round(r.cost))}${r.fr<0.999 ? ` <span class="fin-dim" title="سهم روزهای داخل بازه از کل ${fmtNum(r.days)} روز اجرای تبلیغ">(${fmtNum(Math.round(r.fr*100))}٪)</span>` : ''}`, total:l=>fmtNum(Math.round(l.reduce((s,r)=>s+r.cost,0))) },
    { id:'full', label:'کل هزینهٔ تبلیغ', defaultHidden:true, sort:r=>r.full, cell:r=>fmtMoney(r.full) },
    { id:'imp', label:'نمایش', sort:r=>r.n.impressions, cell:r=>r.n.impressions? fmtNum(Math.round(r.n.impressions)) : '—' },
    { id:'clicks', label:'کلیک', sort:r=>r.n.clicks, cell:r=>r.n.clicks? fmtNum(Math.round(r.n.clicks)) : '—' },
    { id:'ctr', label:'CTR', cell:r=>r.n.impressions? fmtPct(rate(r.n.clicks, r.n.impressions)) : '—' },
    { id:'cpc', label:'CPC', cell:r=>r.n.clicks? fmtMoney(Math.round(r.cost/r.n.clicks)) : '—' },
    { id:'cpm', label:'CPM', cell:r=>r.n.impressions? fmtMoney(Math.round(r.cost/r.n.impressions*1000)) : '—' },
    { id:'leads', label:'لید', sort:r=>r.leads, cell:r=>fmtNum(r.leads) },
    { id:'cpl', label:'CPL', cell:r=>r.leads? fmtMoney(Math.round(r.cost/r.leads)) : '—' },
  ];
  if(rpt) return pageShell({ title:'تبلیغات', tools:`${mkPeriodTool()}${dtSearchBoxHtml('rptMkAds', cols)}`, body:`${mkNotReadyHtml()}${dentikTable('rptMkAds', { cols, list, totals:true, emptyText:'تبلیغی در این دوره ثبت نشده' })}
    <div class="tf-note">تبلیغ‌های بازهٔ انتخاب‌شده با هزینه، نمایش، کلیک و لید. هزینه، نمایش و کلیکِ تبلیغ چندروزه به نسبت روزهای داخل همین بازه حساب می‌شود (درصد کنار هزینه). CTR = کلیک ÷ نمایش، CPC = هزینه ÷ کلیک، CPM = هزینهٔ هزار نمایش، CPL = هزینه ÷ لید.</div>` });
  return pageShell({ title:'تبلیغات', tools:`${mkPeriodTool()}${dtSearchBoxHtml('mkAds', cols)}${mkExcelTools('ads')}${perm('ad.create')? `<button class="btn" onclick="openMkAd()">+ تبلیغ جدید</button>` : ''}`,
    body:`${mkNotReadyHtml()}<div class="tf-note" style="margin-bottom:12px">همان تبلیغ‌های بخش فعلی؛ کمپین و معیارهای ثابت (نمایش، کلیک) اینجا اضافه می‌شوند. ستون «لید» از لیدهای ثبت‌شده با همین تبلیغ شمرده می‌شود.</div>
    ${dentikTable('mkAds', { cols, list, totals:true, emptyText:'تبلیغی در این دوره ثبت نشده', rowClick:r=>`openMkAd(${r.ad.id})` })}` });
}
function openMkAd(id){
  state.mkAdForm = id ? String(id) : 'new';
  state.mkAdFormRangeMode = null; state.mkAdFormRangePickStart = null; state.mkAdFormDateMenuOpen = false;
  const ad = id ? MKT_ADS.find(x=>x.id===id) : null;
  state.mkAdFormDateFrom = ad && ad.year ? {year:ad.year, month:ad.month, day:ad.day} : null;
  state.mkAdFormDateTo = ad && ad.year ? (ad.dayTo ? {year:ad.yearTo||ad.year, month:ad.monthTo||ad.month, day:ad.dayTo} : {year:ad.year, month:ad.month, day:ad.day}) : null;
  if(state.mkAdFormDateFrom) state.mkAdFormRangeMode = 'custom';
  render();
}
function closeMkAd(){ state.mkAdForm = null; render(); }
function mkAdFormHtml(){
  if(!state.mkAdForm) return '';
  const isEdit = state.mkAdForm!=='new';
  const ad = isEdit ? MKT_ADS.find(x=>String(x.id)===state.mkAdForm) : null;
  if(isEdit && !ad){ state.mkAdForm = null; return ''; }
  const n = ad ? mkAdNums(ad) : {impressions:0, clicks:0};
  const ro = isEdit ? !perm('ad.edit') : !perm('ad.create');
  const num = (id, v) => `<input id="${id}" type="text" inputmode="numeric" value="${v? fmtNum(v) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" ${ro?'disabled':''}/>`;
  return stdFormHtml({ recordId: ad? ad.id : null, entity:'تبلیغ', isEdit, name: ad? ad.title : '', width:560, readOnly:ro, onSave: ro? null : 'saveMkAd()', onClose:'closeMkAd', body:`
    <div class="field"><label>تاریخ (تک‌روز یا بازه)</label>${dateFilterDropdownHtml('mkAdForm', { label: state.mkAdFormDateFrom? null : 'انتخاب تاریخ', labelHasValue:false })}</div>
    <div class="field"><label>عنوان</label><input id="mka-title" value="${(ad? ad.title||'' : nextSeqTitle('تبلیغات', MKT_ADS.map(x=>x.title))).replace(/"/g,'&quot;')}" ${ro?'disabled':''}/></div>
    <div class="sf-row"><div class="field"><label>کانال</label>${mkSelectHtml('mka-channel', MKT_CHANNELS.map(c=>[c.id, c.name]), ad? ad.channelId : '', null, ro?'disabled':'')}</div>
      <div class="field"><label>کمپین</label>${mkSelectHtml('mka-campaign', campaignRunsList().map(c=>[c.id, c.name]), ad? mkAdCampaign(ad) : '', 'بدون کمپین', ro?'disabled':'')}</div></div>
    <div class="sf-row"><div class="field"><label>روش تبلیغ</label><select id="mka-type" ${ro?'disabled':''}><option value="">—</option>${mkAdTypeOptionsHtml(ad? ad.type : '')}</select></div>
      <div class="field"><label>هزینه (تومان)</label>${num('mka-cost', ad && ad.cost ? Math.round(ad.cost * curIn()) : 0)}</div></div>
    <div class="sf-row"><div class="field"><label>نمایش (Impressions)</label>${num('mka-imp', n.impressions)}</div>
      <div class="field"><label>کلیک / بازدید</label>${num('mka-clicks', n.clicks)}</div></div>
    ${isEdit?'':adPayAccField('mka-payacc')}
    <div class="field"><label>توضیحات</label><textarea id="mka-note" ${ro?'disabled':''}>${ad? String(ad.note||'').replace(/</g,'&lt;') : ''}</textarea></div>` });
}
async function saveMkAd(){
  const isEdit = state.mkAdForm!=='new';
  const ad = isEdit ? MKT_ADS.find(x=>String(x.id)===state.mkAdForm) : null;
  const v = x => (document.getElementById(x)||{}).value || '';
  let from = state.mkAdFormDateFrom, to = state.mkAdFormDateTo;
  if(!from){ alert('تاریخ تبلیغ را انتخاب کنید.'); return; }
  if(!v('mka-channel')){ alert('کانال را انتخاب کنید.'); return; }
  const single = !to || (to.year===from.year && to.month===from.month && parseFa(to.day)===parseFa(from.day));
  const imp = parseFa(v('mka-imp')), clicks = parseFa(v('mka-clicks'));
  /* فیلدهای قدیمی ورودی/خروجی دست نمی‌خورند؛ برای تبلیغ جدید با نمایش/کلیک پر می‌شوند تا نسخهٔ فعلی هم نشانشان دهد */
  const body = { year:from.year, month:from.month, day:parseFa(from.day), yearTo: single? '' : to.year, monthTo: single? '' : to.month, dayTo: single? '' : parseFa(to.day),
    title:v('mka-title'), channelId:v('mka-channel'), campaignId: ad ? (ad.campaignId||'') : '', type:v('mka-type'), cost:moneyOut(v('mka-cost')), note:v('mka-note'), payAccountId:v('mka-payacc'),
    input: ad ? (ad.input===null||ad.input===undefined ? '' : ad.input) : (imp||''), inputType: ad ? ad.inputType : (imp? 'نمایش' : ''),
    output: ad ? ad.output : clicks, outputType: ad ? ad.outputType : (clicks? 'کلیک' : '') };
  if(isEdit) body.id = ad.id;
  try{
    const res = await saveMktAdApi(body);
    const adId = isEdit ? ad.id : (res && res.id);
    if(adId && MK.ready) await api('mk_ad_meta_save', {method:'POST', body:{ adId, campaignId:v('mka-campaign'), impressions:imp, clicks }});
    await Promise.all([loadMktAds(), loadMkData()]);
    showToast(isEdit? 'تبلیغ ثبت شد' : 'تبلیغ ثبت شد'); closeMkAd(); return true;
  }catch(e){ alert(e.message||'خطا در ثبت تبلیغ'); }
}

/* ---- کانال‌ها ---- */
function mkChannelsHtml(){
  const P = mkPeriod(), ctx = mkCtx();
  const list = MKT_CHANNELS.map(ch=>{ const meta = MK.channelMeta[String(ch.id)] || {}; return { ch, meta, m: mkMetrics(P.a, P.b, {channelId:ch.id}, ctx) }; });
  const cols = [
    { id:'name', label:'کانال', align:'right', strong:true, keepDigits:true, sort:r=>r.ch.name, filter:true, text:r=>r.ch.name, cell:r=>r.ch.name },
    { id:'grp', label:'گروه', filter:true, text:r=>mkLabel(MK_CHANNEL_GROUPS, r.meta.grp), cell:r=>mkLabel(MK_CHANNEL_GROUPS, r.meta.grp)||'<span style="color:var(--ink-faint)">تعیین نشده</span>' },
    { id:'paid', label:'نوع', filter:true, text:r=>+r.meta.is_paid? 'پولی' : 'ارگانیک', cell:r=>r.meta.grp===undefined && r.meta.is_paid===undefined ? '—' : (+r.meta.is_paid? 'پولی' : 'ارگانیک') },
    { id:'visitors', label:'بازدیدکننده', sort:r=>r.m.visitors, cell:r=>mkInt(r.m.visitors) },
    { id:'leads', label:'لید', sort:r=>r.m.leads, cell:r=>`${mkInt(r.m.leads)}${r.m.leadsManual? `<span class="mk-sub"> (دستی ${mkInt(r.m.leadsManual)})</span>` : ''}` },
    { id:'cust', label:'مشتری جدید', sort:r=>r.m.newCustomers, cell:r=>mkInt(r.m.newCustomers) },
    { id:'revenue', label:'فروش منتسب', sort:r=>r.m.revenue, cell:r=>fmtMoney(Math.round(r.m.revenue)), total:l=>fmtMoney(Math.round(l.reduce((s,r)=>s+r.m.revenue,0))) },
    { id:'cost', label:'هزینه', sort:r=>r.m.cost, cell:r=>fmtMoney(Math.round(r.m.cost)), total:l=>fmtMoney(Math.round(l.reduce((s,r)=>s+r.m.cost,0))) },
    { id:'cpl', label:'CPL', cell:r=>r.m.cpl===null? '—' : fmtMoney(Math.round(r.m.cpl)) },
    { id:'cac', label:'CAC', cell:r=>r.m.cac===null? '—' : fmtMoney(Math.round(r.m.cac)) },
    { id:'roas', label:'ROAS', sort:r=>r.m.roas||0, cell:r=>mkRoas(r.m.roas) },
  ];
  return pageShell({ title:'کانال‌ها', tools:`${mkPeriodTool()}${dtSearchBoxHtml('mkChannels', cols)}${mkExcelTools('channels')}`,
    body:`${mkNotReadyHtml()}<div class="tf-note" style="margin-bottom:12px">روی هر کانال بزنید تا گروه و نوعش را تعیین کنید و بازدیدکننده و لیدهای ثبت‌نشدهٔ هر ماه را وارد کنید. افزودن یا تغییر نام کانال از تنظیمات › کانال‌ها.</div>
    ${dentikTable('mkChannels', { cols, list, totals:true, emptyText:'کانالی تعریف نشده', rowClick:r=>`openMkChannel(${r.ch.id})` })}` });
}
function openMkChannel(id){ state.mkChannelForm = id; state.mkChannelYear = state.mkChannelYear || getCurrentPersianYMD().year; render(); }
function closeMkChannel(){ state.mkChannelForm = null; render(); }
function setMkChannelYear(y){ state.mkChannelYear = y; render(); }
function mkChannelFormHtml(){
  if(!state.mkChannelForm) return '';
  const ch = MKT_CHANNELS.find(x=>x.id===state.mkChannelForm);
  if(!ch){ state.mkChannelForm = null; return ''; }
  const meta = MK.channelMeta[String(ch.id)] || {};
  const ro = !perm('channel.edit');
  const y = state.mkChannelYear;
  const cell = (m, field) => { const s = channelStatFor(ch.id, y, m); return `<input class="dt-cell-num" type="text" inputmode="numeric" placeholder="۰" value="${s[field]? fmtNum(s[field]) : ''}" ${ro?'disabled':''}
      oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="saveMkChannelStat(${ch.id},'${m}','${field}',this.value)"/>`; };
  return stdFormHtml({ entity:'کانال', isEdit:true, name:ch.name, width:560, readOnly:ro, onSave: ro? null : 'saveMkChannel()', onClose:'closeMkChannel', body:`
    <div class="sf-row"><div class="field"><label>گروه کانال</label>${mkSelectHtml('mkch-grp', MK_CHANNEL_GROUPS, meta.grp, null, ro?'disabled':'')}</div>
      <div class="field"><label>نوع</label><select id="mkch-paid" ${ro?'disabled':''}><option value="0" ${+meta.is_paid?'':'selected'}>ارگانیک</option><option value="1" ${+meta.is_paid?'selected':''}>پولی</option></select></div></div>
    <div class="field" data-print="آمار ماهانه"><label style="display:flex;align-items:center;justify-content:space-between">آمار ماهانه ${pgSelectHtml('mkChYear', YEARS.map(x=>[x,x]), y, "setMkChannelYear('%V%')")}</label>
      <div class="xlsx-wrap"><table class="xlsx mk-stat"><thead><tr><th>ماه</th><th>بازدیدکننده</th><th>لید ثبت‌نشده (دستی)</th><th>لید ثبت‌شده</th></tr></thead><tbody>
      ${MONTHS.map(m=>{ const sp = mkMonthSpan(y, m); const rec = sp ? MK.leads.filter(l=>oppChannel(l)===String(ch.id) && (d=>d!==null && d>=sp[0] && d<=sp[1])(mkDayNum(l.year,l.month,l.day))).length : 0;
        return `<tr><td style="font-weight:700">${m}</td><td>${cell(m,'visitors')}</td><td>${cell(m,'leads')}</td><td class="num">${fmtNum(rec)}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="de-hint">آمار ماهانه همان آمار تب «کانال‌ها»ی نسخهٔ فعلی است و با تغییر هر خانه ذخیره می‌شود.</div></div>` });
}
async function saveMkChannelStat(channelId, month, field, val){
  const y = state.mkChannelYear, s = channelStatFor(channelId, y, month);
  const body = { channelId, year:y, month, visitors:s.visitors||0, leads:s.leads||0 }; body[field] = parseFa(val);
  try{ await saveChannelStatApi(body); await loadChannelStats(); showToast('ثبت شد'); }
  catch(e){ showToast(e.message||'خطا در ثبت'); }
}
async function saveMkChannel(){
  const id = state.mkChannelForm; if(!id) return true;
  try{ await api('mk_channel_meta_save', {method:'POST', body:{ channelId:id, grp:(document.getElementById('mkch-grp')||{}).value||'', isPaid:(document.getElementById('mkch-paid')||{}).value==='1' }}); await loadMkData(); closeMkChannel(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}

/* ---- منبع مشتریان (انتساب) ---- */
function closeMkAttr(){ state.mkAttrForm = null; render(); }
function mkAttrFormHtml(){
  if(!state.mkAttrForm) return '';
  const c = custById(state.mkAttrForm);
  if(!c){ state.mkAttrForm = null; return ''; }
  const man = MK.attribution[String(c.id)] || {};
  const auto = mkSourceMap()[c.id] || {};
  const ro = !perm('campaign.edit');
  return stdFormHtml({ entity:'منبع مشتری', isEdit:true, name:c.name, width:460, readOnly:ro, onSave: ro? null : 'saveMkAttr()', onClose:'closeMkAttr', body:`
    <div class="tf-note">${auto.how==='manual' ? 'منبع این مشتری دستی تعیین شده است. برای برگشت به حالت خودکار هر دو فیلد را خالی کنید.' : `منبع خودکار: <b>${auto.channelId? mktChannelName(auto.channelId) : 'نامشخص'}</b>${auto.campaignId? ' / '+campaignName(auto.campaignId) : ''} (${MK_HOW[auto.how||'none']})`}</div>
    <div class="field"><label>کانال منبع</label>${mkSelectHtml('mkat-channel', MKT_CHANNELS.map(x=>[x.id, x.name]), man.channel_id, 'خودکار', ro?'disabled':'')}</div>
    <div class="field"><label>کمپین منبع</label>${mkSelectHtml('mkat-campaign', campaignRunsList().map(x=>[x.id, x.name]), man.campaign_id, 'خودکار', ro?'disabled':'')}</div>` });
}
async function saveMkAttr(){
  const id = state.mkAttrForm; if(!id) return true;
  try{ await api('mk_attribution_save', {method:'POST', body:{ customerId:id, channelId:(document.getElementById('mkat-channel')||{}).value||'', campaignId:(document.getElementById('mkat-campaign')||{}).value||'' }}); await loadMkData(); closeMkAttr(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}

/* ---- گزارش‌ها: روند ماهانه + گروه‌های کانال ---- */
function mkReportsHtml(){
  const y = state.mkReportYear || fiscalYear();
  const ctx = mkCtx();
  const months = MONTHS.map(mo=>{ const sp = mkMonthSpan(y, mo); return { mo, m: sp ? mkMetrics(sp[0], sp[1], null, ctx) : mkMetrics(1, 0, null, ctx) }; });
  const ys = mkMonthSpan(y, MONTHS[0]), ye = mkMonthSpan(y, MONTHS[11]);
  const tot = ys && ye ? mkMetrics(ys[0], ye[1], null, ctx) : null;
  const tr = (label, m, bold) => `<tr${bold?' style="font-weight:800"':''}><td style="font-weight:700">${label}</td><td class="num">${fmtMoney(Math.round(m.cost))}</td><td class="num">${mkInt(m.leads)}</td><td class="num">${m.cpl===null?'—':fmtNum(Math.round(m.cpl))}</td>
    <td class="num">${mkInt(m.newCustomers)}</td><td class="num">${mkPct(m.conv)}</td><td class="num">${m.cac===null?'—':fmtMoney(Math.round(m.cac))}</td><td class="num">${fmtMoney(Math.round(m.revenue))}</td><td class="num">${mkRoas(m.roas)}</td></tr>`;
  const head = `<thead><tr><th>__</th><th>هزینه</th><th>لید</th><th>CPL</th><th>مشتری جدید</th><th>نرخ تبدیل</th><th>CAC</th><th>فروش</th><th>ROAS</th></tr></thead>`;
  const groups = MK_CHANNEL_GROUPS.concat([['', 'تعیین‌نشده']]).map(([g, label])=>{
    const chs = MKT_CHANNELS.filter(ch=>((MK.channelMeta[String(ch.id)]||{}).grp||'')===g);
    if(!chs.length || !tot) return '';
    const ms = chs.map(ch=>mkMetrics(ys[0], ye[1], {channelId:ch.id}, ctx));
    const sum = k => ms.reduce((s,x)=>s+(x[k]||0), 0);
    const m = { cost:sum('cost'), leads:sum('leads'), newCustomers:sum('newCustomers'), revenue:sum('revenue') };
    m.cpl = m.leads? m.cost/m.leads : null; m.cac = m.newCustomers? m.cost/m.newCustomers : null; m.roas = m.cost? m.revenue/m.cost : null; m.conv = m.leads? rate(m.newCustomers, m.leads) : null;
    return tr(`${label} <span class="mk-sub">(${chs.map(c=>c.name).join('، ')})</span>`, m);
  }).join('');
  /* یک جدول در هر نما (بدون کارت و عنوان): روند ماهانه یا به تفکیک گروه کانال */
  const views = [['month','ماهانه'],['group','گروه کانال']], view = views.some(v=>v[0]===state.mkRepView) ? state.mkRepView : 'month';
  const viewTool = `<div class="inv-mode fin-budmode dt-right">${views.map(([v,l])=>`<button type="button" class="${view===v?'on':''}" onclick="state.mkRepView='${v}';render()">${l}</button>`).join('')}</div>`;
  const table = view==='month'
    ? `<div class="xlsx-wrap"><table class="xlsx white-table clean-table compact">${head.replace('__','ماه')}<tbody>${months.map(x=>tr(x.mo, x.m)).join('')}</tbody>${tot? `<tfoot>${tr('جمع سال', tot, true)}</tfoot>` : ''}</table></div>
       <div class="de-hint">مبلغ‌ها به تومان. «فروش» = همهٔ فاکتورهای ماه؛ «مشتری جدید» = اولین خرید در همان ماه.</div>`
    : `<div class="xlsx-wrap"><table class="xlsx white-table clean-table compact">${head.replace('__','گروه کانال')}<tbody>${groups || '<tr><td colspan="9" style="color:var(--ink-faint)">کانالی تعریف نشده</td></tr>'}</tbody></table></div>
       <div class="de-hint">فروش منتسب بر اساس منبع مشتری. گروه هر کانال را از تب «کانال‌ها» تعیین کنید.</div>`;
  return pageShell({ title:'گزارش جامع', tools:`${pgSelectHtml('mkRepYear', YEARS.slice(-5).reverse().map(x=>[x,x]), y, "state.mkReportYear='%V%';render()")}${viewTool}`, body:`${mkNotReadyHtml()}${table}` });
}

