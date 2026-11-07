/* ======================= کمپین‌ها ======================= */
function campaignProcess(){ return PROCESS_RUN_PAGES.campaigns.getProc(); }
/* کارهای دوره‌ای را سرور در موعدشان می‌سازد (routines_materialize در api/core.php) */
/* ======================= قیف فروش (Funnel) ======================= */
function monthOverlapsRange(year, month, from, to){
  if(!from || !to) return true;
  const lastDay = fmtNum(calendarMonthLength(month));
  return compareYMD(year,month,'۱', to.year,to.month,to.day) <= 0 && compareYMD(year,month,lastDay, from.year,from.month,from.day) >= 0;
}
function dateInRange(y,m,d, from, to){
  if(!from || !to) return true;
  return compareYMD(y,m,d, from.year,from.month,from.day) >= 0 && compareYMD(y,m,d, to.year,to.month,to.day) <= 0;
}
/* fmtTomanShort1 / fmtToman / fmtMoney: 12v_currency.js (واحد پول هر کاربر) */
function funnelStageValues(from, to){
  const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
  let visitors=0, leads=0;
  YEARS.forEach(year=>{ MONTHS.forEach(m=>{
    if(!monthOverlapsRange(year, m, from, to)) return;
    acqChannels.forEach(ch=>{ const s = channelStatFor(ch.id, year, m); visitors += s.visitors; leads += s.leads; });
  }); });
  const periodCustomers = CUSTOMERS.filter(c=>{ const n = c.channelId && custNewYMD(c); return n && dateInRange(n.year, n.month, n.day, from, to); });
  const won = periodCustomers.filter(c=>customerPurchases(c.id).length>0);
  const repeat = won.filter(c=>customerPurchases(c.id).length>1);
  const referralChannelIds = MKT_CHANNELS.filter(ch=>/معرفی|ارجاع|توصیه|دهان/.test(ch.name)).map(ch=>ch.id);
  const referred = referralChannelIds.length ? periodCustomers.filter(c=>referralChannelIds.includes(Number(c.channelId))) : [];
  return {
    main: [ { label:'بازدیدکننده', value:visitors }, { label:'لید', value:leads }, { label:'مشتری', value:periodCustomers.length } ],
    won, repeat, referred, hasReferralChannel: referralChannelIds.length>0, customersCount: periodCustomers.length,
  };
}
const FUNNEL_W = 300, FUNNEL_MIN_W = FUNNEL_W*0.38, FUNNEL_MAX_W = FUNNEL_W*0.94;
function funnelStageWidths(stages){
  const maxV = Math.max(stages[0].value, 1);
  return stages.map(s => FUNNEL_MIN_W + (FUNNEL_MAX_W-FUNNEL_MIN_W) * Math.sqrt((maxV? s.value/maxV : 0)));
}
function funnelSvg(stages){
  const W = FUNNEL_W, H = 50, gap = 8;
  const minW = FUNNEL_MIN_W;
  const widths = funnelStageWidths(stages);
  let y = 4, body = '';
  stages.forEach((s,i)=>{
    const wTop = widths[i];
    const wBot = i < stages.length-1 ? widths[i+1] : Math.max(widths[i]*0.8, minW*0.72);
    const x1t=(W-wTop)/2, x2t=(W+wTop)/2, x1b=(W-wBot)/2, x2b=(W+wBot)/2;
    const opacity = (1 - i*0.26).toFixed(2);
    if(i>0){
      const conv = rate(s.value, stages[i-1].value);
      const seamY = y - gap/2;
      body += `<text x="${(x2t+12).toFixed(1)}" y="${seamY.toFixed(1)}" text-anchor="start" dominant-baseline="middle" font-size="11" font-weight="700" fill="#8a8a85">${fmtPct(conv)}</text>`;
    }
    body += `<path d="M${x1t.toFixed(1)},${y} L${x2t.toFixed(1)},${y} L${x2b.toFixed(1)},${y+H} L${x1b.toFixed(1)},${y+H} Z" fill="#111" opacity="${opacity}"/>`;
    body += `<text x="${W/2}" y="${y+H/2-3}" text-anchor="middle" font-size="13.5" font-weight="800" fill="#fff">${fmtNum(s.value)}</text>`;
    body += `<text x="${W/2}" y="${y+H/2+14}" text-anchor="middle" font-size="10.5" fill="#fff" opacity="0.92">${s.label}</text>`;
    y += H + gap;
  });
  return `<svg viewBox="0 0 ${W} ${y-gap+4}" style="width:100%;height:auto;max-width:320px;display:block;margin:0 auto;direction:ltr">${body}</svg>`;
}
function funnelSecondaryHtml(data){
  const n = data.customersCount;
  const widths = funnelStageWidths(data.main);
  const custWidthPct = Math.round((widths[widths.length-1]/FUNNEL_W)*100);
  const pill = (label, value, pct, hint) => `<div class="funnel-sec-pill">
      <div class="funnel-sec-v">${fmtNum(value)}</div>
      <div class="funnel-sec-l">${label}</div>
      <div class="funnel-sec-pct">${n ? `${fmtPct(pct)} از مشتریان` : '—'}</div>
      ${hint? `<div class="funnel-sec-hint">${hint}</div>` : ''}
    </div>`;
  const repeatPct = rate(data.repeat.length, n);
  const referredPct = rate(data.referred.length, n);
  return `<div class="funnel-sec-wrap">
    <div class="funnel-sec-line"></div>
    <div class="funnel-sec-row" style="max-width:${custWidthPct}%">
      ${pill('خرید مجدد', data.repeat.length, repeatPct)}
      ${pill('ارجاع', data.referred.length, referredPct, data.hasReferralChannel? '' : 'کانالی برای ارجاع تعریف نشده')}
    </div>
  </div>`;
}
function periodLabelOf(from, to){
  if(!from || !to) return '';
  if(from.year===to.year && from.month===to.month && from.day==='۱' ) return `${from.month} ${from.year}`;
  if(from.year===to.year && from.month===to.month) return `${from.month} ${from.year}`;
  return `${fmtDateShort(from.day,from.month,from.year)} تا ${fmtDateShort(to.day,to.month,to.year)}`;
}
function funnelCardHtml(from, to, opts){
  opts = opts || {};
  const data = funnelStageValues(from, to);
  const revenue = data.won.reduce((s,c)=>s+customerPurchaseTotal(c.id),0);
  const overall = rate(data.main[2].value, data.main[1].value);
  const empty = data.main.every(s=>s.value===0);
  const pl = periodLabelOf(from, to);
  return `<div class="${opts.plain?'':'dash-card'} funnel-card">
    <div class="dash-h">قیف فروش${pl?` — ${pl}`:''}</div>
    ${empty ? `<div class="dt-empty-box" style="padding:30px 0">${ICO.inbox}<span>برای این بازه هنوز آماری از بازدید/لید یا مشتری ثبت نشده</span></div>` : funnelSvg(data.main) + funnelSecondaryHtml(data)}
    <div class="funnel-stats">
      <div><span class="num">${data.won.length? fmtTomanShort1(Math.round(revenue/data.won.length)) : '—'}</span><span>میانگین سبد خرید</span></div>
      <div><span class="num">${fmtPct(overall)}</span><span>نرخ تبدیل کل</span></div>
      <div><span class="num">${fmtTomanShort1(revenue)}</span><span>جمع فروش (تومان)</span></div>
    </div>
  </div>`;
}
function pageSalesFunnel(){
  if(!state.funnelRangeMode){
    state.funnelRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.funnelDateFrom = {year:today.year, month:MONTHS[0], day:'۱'};
    state.funnelDateTo = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  return pageShell({ title:'قیف فروش', tools:dateFilterDropdownHtml('funnel'),
    body: funnelCardHtml(state.funnelDateFrom, state.funnelDateTo, {plain:true}) });
}

function setSalesHubTab(t){ state.salesHubTab = t; render(); }
/* ---- ساختار استاندارد صفحهٔ «لیست اجراهای یک فرایند» — برای هر فرایندی که در منو نمایش می‌دهیم ---- */
/* صفحه‌های خدمات/کمپین فرایند خود را با کلید ثابت (activities.system_key) پیدا می‌کنند؛ جست‌وجو با عنوان فقط پشتیبان است */
function processBySystemKey(k){ return ACTIVITIES.find(a=>!a.parentId && a.systemKey===k) || null; }
function processByTitleMatch(...needles){
  const tops = ACTIVITIES.filter(a=>!a.parentId);
  for(const n of needles){ const f = tops.find(a=>a.title.includes(n)); if(f) return f; }
  return null;
}
function processRunFieldColumns(processId){
  const steps = newUnifiedRunSteps(processId);
  const cols = [];
  steps.forEach(s => { (s.fields||[]).forEach(f => cols.push({stepId:s.id, fid:f.id, label:f.label, type:f.type, src: f.optionsSource || (f.type==='customer'? 'customers' : '')})); });
  return cols;
}
function processRunFieldCell(data, col){
  const steps = Array.isArray(data.steps) ? data.steps : [];
  const step = steps.find(s=>s.id===col.stepId);
  const val = step && step.fieldValues ? step.fieldValues[col.fid] : undefined;
  if(val===undefined || val===null || val==='') return '—';
  if(Array.isArray(val) && val.length && val.every(x=>typeof x==='string')) return val.join('، ');
  if(Array.isArray(val)) return val.filter(Boolean).length ? `${fmtNum(val.filter(Boolean).length)} مورد` : '—';
  if(val===true) return 'بله'; if(val===false) return 'خیر';
  if(col.type==='money'){ const n = parseFa(val); return n ? fmtMoney(n) : String(val); }
  return String(val);
}
function processRunBadge(data){ return data && data.status==='revisit' ? '<span class="st-pill st-r">مراجعه مجدد</span>' : statusBadge3(data && data.status); }
function processRunListPageHtml(opts){
  const { title, tableKey, proc, canManage, itemLabel, emptyProcMsg, emptyListMsg, extraTools, headHtml, leadCols } = opts;
  let items = [];
  const dk = 'run_'+tableKey;
  if(!state[dk+'RangeMode']){
    const today = getCurrentPersianYMD();
    state[dk+'RangeMode'] = 'year';
    state[dk+'DateFrom'] = {year:today.year, month:MONTHS[0], day:'۱'};
    state[dk+'DateTo'] = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const rf = state[dk+'DateFrom'], rt = state[dk+'DateTo'];
  if(proc){
    items = ACTIVITY_LOGS.filter(l=>l.activityId===proc.id && l.result && inScope(l)).map(l=>{ let d={}; try{ d=runNormalizeSteps(JSON.parse(l.result)); }catch(e){} return {log:l, data:d}; })
      .filter(x=>x.data && !Array.isArray(x.data) && x.data.status)
      .filter(x=>{ const [y,m,d] = (x.log.date||'').split('-'); return !y || dateInRange(y, m, d||'۱', rf, rt); })
      .sort((a,b)=>b.log.id-a.log.id);
  }
  const fieldCols = proc ? processRunFieldColumns(proc.id) : [];
  const nameOf = it => runLogTitle(it.log);
  const cols = [
    ...(leadCols || []),
    { id:'name', label:'عنوان', align:'right', strong:true, sort:nameOf, filter:true, text:nameOf, cell:it=>nameOf(it) },
    ...fieldCols.map((col, ci)=>({ id:`f:${col.stepId}:${col.fid}`, label:col.label, defaultHidden: ci >= 4, filter:true, keepDigits:/عنوان|نام/.test(col.label||'') || col.src==='customers', text:it=>processRunFieldCell(it.data, col),
      cell:it=> col.src==='customers' ? customerNamesLinkHtml(processRunFieldCell(it.data, col)) : processRunFieldCell(it.data, col) })),
    /* مرحلهٔ جاری و مسئولش (برای فیلتر کانبان و لیست) */
    { id:'stage', label:'مرحلهٔ جاری', filter:'select', options:[['all','همهٔ مرحله‌ها'], ...(proc ? sortedSteps(proc.id).map(st=>['s'+st.id, st.title]) : []), ['done','پایان‌یافته']],
      match:(it,v)=>runCurKey(proc, it)===v, sort:it=>runCurKey(proc, it), text:it=>runCurTitle(proc, it), cell:it=>runCurTitle(proc, it)||'—' },
    { id:'assignee', label:'مسئول مرحله', filter:'select', options:[['all','همه'], ...APP_USERS.filter(u=>u.active).map(u=>[u.id, u.fullName])], match:(it,v)=>runCurOwnerId(proc, it)===String(v), text:it=>runCurOwner(proc, it), cell:it=>runCurOwner(proc, it)||'—' },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['in_progress','در جریان'],['done','انجام‌شده']], match:(it,v)=>status3(it.data.status)===v, text:it=>status3(it.data.status), cell:it=>processRunBadge(it.data) },
  ];
  const view = viewPref('run_'+tableKey)==='board' ? 'board' : 'list';
  const board = view==='board' ? dtBoardBar(tableKey, cols, items) : null;   /* کانبان هم جست‌وجو و فیلتر بالای خودش */
  return pageShell({ title, tools: (extraTools||'') + dateFilterDropdownHtml(dk) + viewToggleHtml(view, `setRunView('${tableKey}','%V%')`) + dtSearchBoxHtml(tableKey, cols) + (canManage && proc ? `<button class="btn" onclick="startProcessRunNew('${tableKey}')">+ ${itemLabel} جدید</button>` : ''), body:`
  ${proc ? (headHtml||'') : `<div class="dt-empty-box" style="margin-bottom:14px">${ICO.inbox}<span>${emptyProcMsg}</span></div>`}
  ${board ? board.bar + runBoardHtml(proc, board.list, nameOf) : dentikTable(tableKey, { cols, list:items, emptyText:emptyListMsg,
    rowClick: it=>`openActivityRunLog(${it.log.id})` })}
  ${activityRunModalHtml()}` });
}
/* آخرین حالت نمایش (لیست / کانبان) هر صفحه برای هر کاربر در همین مرورگر می‌ماند */
const viewPrefKey = k => `dentik.view.${bizUid()}.${k}`;
function viewPref(k){ if(state['vp_'+k]!==undefined) return state['vp_'+k]; let v = null; try{ v = localStorage.getItem(viewPrefKey(k)); }catch(e){} state['vp_'+k] = v; return v; }
function setViewPref(k, v){ state['vp_'+k] = v; try{ localStorage.setItem(viewPrefKey(k), v); }catch(e){} }
function setRunView(tableKey, v){ setViewPref('run_'+tableKey, v); render(); }
/* انتخاب حالت نمایش جدول‌های مرحله‌دار: لیست / کانبان (از تنظیمات › جدول‌ها قابل پنهان‌کردن: «انتخاب حالت نمایش») */
function viewToggleHtml(cur, expr, opts){
  /* لیست / کانبان: فقط آیکون، با نگه داشتن موس «حالت لیست» / «حالت کانبان» */
  if(!opts){
    const ic = { list:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1" fill="currentColor"/><circle cx="4.5" cy="12" r="1" fill="currentColor"/><circle cx="4.5" cy="18" r="1" fill="currentColor"/></svg>',
      board:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="4" width="4.5" height="16" rx="1.2"/><rect x="9.75" y="4" width="4.5" height="11" rx="1.2"/><rect x="16" y="4" width="4.5" height="7" rx="1.2"/></svg>' };
    return `<div class="inv-mode mk-view dt-views dt-viewicons">${[['list','حالت لیست'],['board','حالت کانبان']].map(([v,l])=>`<button type="button" class="${cur===v?'on':''}" title="${l}" aria-label="${l}" onclick="${expr.replace('%V%', v)}">${ic[v]}</button>`).join('')}</div>`;
  }
  return `<div class="inv-mode mk-view dt-views">${opts.map(([v,l])=>`<button type="button" class="${cur===v?'on':''}" onclick="${expr.replace('%V%', v)}">${l}</button>`).join('')}</div>`;
}
/* کانبان اجراهای یک فرایند (روال استاندارد همهٔ فرایندها): فقط مرحله‌های خود فرایند ستون‌اند و فقط اجراهای در جریان.
   هر اجرا در اولین مرحلهٔ انجام‌نشده‌اش؛ اجراهای انجام‌شده در کانبان نمی‌آیند (در «لیست» هستند).
   کارت: عنوان، و زیرش خیلی خلاصه «تاریخ · مشتری · محصول»؛ با نگه داشتن موس: دلیل مراجعه و خدمات انجام‌شده. */
function runFieldByLabel(data, re, src){
  const steps = Array.isArray(data.steps) ? data.steps : [];
  for(const st of steps){
    const fields = (st.fields && st.fields.length ? st.fields : (ACTIVITIES.find(a=>a.id===st.id) ? activityFormFields(ACTIVITIES.find(a=>a.id===st.id)) : []));
    for(const f of fields){
      if((src && (f.optionsSource===src || f.type===src.replace(/s$/,''))) || (re && re.test(f.label||''))){
        const v = st.fieldValues ? st.fieldValues[f.id] : undefined;
        if(v!==undefined && v!==null && v!=='' && !(Array.isArray(v) && !v.length)) return Array.isArray(v) ? v.filter(x=>typeof x==='string').join('، ') : String(v);
      }
    }
  }
  return '';
}
/* مرحلهٔ جاریِ یک اجرا: اولین مرحلهٔ انجام‌نشده (کلید «s+شناسه»؛ پایان‌یافته = done) */
function runCurStep(proc, it){
  if(!proc || status3(it.data.status)==='done') return null;
  const runSteps = Array.isArray(it.data.steps) ? it.data.steps : [];
  return sortedSteps(proc.id).find(s=>{ const rs = runSteps.find(x=>x.id===s.id); return !rs || !computeStepDone(rs); }) || null;
}
const runCurKey = (proc, it) => { const s = runCurStep(proc, it); return s ? 's'+s.id : (status3(it.data.status)==='done' ? 'done' : ''); };
const runCurTitle = (proc, it) => { const s = runCurStep(proc, it); return s ? s.title : (status3(it.data.status)==='done' ? 'پایان‌یافته' : ''); };
/* مسئول مرحلهٔ جاری: صاحب تسکِ آن مرحله، وگرنه مسئول تعیین‌شده در اجرا، وگرنه مسئول تعریف مرحله */
function runCurOwnerId(proc, it){
  const s = runCurStep(proc, it); if(!s) return '';
  const rs = (it.data.steps||[]).find(x=>x.id===s.id), t = rs && rs.delegatedTaskId ? MEETING_ACTIONS.find(x=>x.id===+rs.delegatedTaskId) : null;
  return String((t && t.ownerId && t.ownerId!=='0' ? t.ownerId : '') || (rs && rs.assignedUserId) || s.ownerRoleId || '');
}
function runCurOwner(proc, it){ const uid = runCurOwnerId(proc, it); return uid ? (userById(uid)||{}).fullName || '' : ''; }
/* صفحهٔ اجرای هر فرایندی که «فقط در صفحهٔ خود فرایند» اجرا می‌شود */
function runPageOf(proc){
  if(!proc) return null;
  const is = k => { const p = PROCESS_RUN_PAGES[k] && PROCESS_RUN_PAGES[k].getProc(); return p && p.id===proc.id; };
  if(is('services')) return { key:'services', go:()=>{ nav('svc'); setSvcTab('form'); } };
  if(is('surveys')) return { key:'surveys', go:()=>{ nav('crm'); setCrmTab('surveys'); } };
  if(is('campaigns')) return { key:'mkCampaigns', go:()=>{ nav('mkt'); setMkTab('campaigns'); } };
  return null;
}
/* داشبورد: اجراهای در جریانِ فرایندهای «صفحهٔ خود فرایند» که مرحلهٔ جاری‌شان با من است */
function myPageRuns(){
  const me = state.authUser ? String(state.authUser.id) : '';
  return ACTIVITIES.filter(a=>!a.parentId && a.runPlace==='page').map(proc=>{
    const items = ACTIVITY_LOGS.filter(l=>l.activityId===proc.id && l.result && inScope(l)).map(l=>{ let d = null; try{ d = runNormalizeSteps(JSON.parse(l.result)); }catch(e){} return d && !Array.isArray(d) ? { log:l, data:d } : null; })
      .filter(it=>it && status3(it.data.status)!=='done' && runCurOwnerId(proc, it)===me);
    return { proc, n:items.length };
  }).filter(r=>r.n);
}
function openMyPageRuns(procId){
  const proc = ACTIVITIES.find(a=>a.id===+procId), pg = runPageOf(proc); if(!pg) return;
  const me = state.authUser ? String(state.authUser.id) : '';
  if(pg.key!=='mkCampaigns'){ const st = getTableState(pg.key); st.filters.assignee = me; st.page = 1; }
  pg.go();
}
function runBoardHtml(proc, items, nameOf){
  if(!proc) return '';
  const steps = sortedSteps(proc.id), manual = proc.advanceMode!=='auto';
  const cols = steps.length ? steps.map(s=>({ id:'s'+s.id, label:s.title })) : [{ id:'all', label:proc.title }];
  const last = cols[cols.length-1].id;
  const colOf = it => {
    if(!steps.length) return 'all';
    if(status3(it.data.status)==='done') return last;
    const runSteps = Array.isArray(it.data.steps) ? it.data.steps : [];
    const next = steps.find(s=>{ const rs = runSteps.find(x=>x.id===s.id); return !rs || !computeStepDone(rs); });
    return next ? 's'+next.id : last;
  };
  const esc = x => String(x||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  const by = {}; items.filter(it=>status3(it.data.status)!=='done').forEach(it=>{ (by[colOf(it)] = by[colOf(it)] || []).push(it); });
  const card = it => {
    const [ly,lm,ld] = (it.log.date||'').split('-');
    const cust = runFieldByLabel(it.data, /مشتری/, 'customers'), prod = runFieldByLabel(it.data, /محصول|کالا/, 'products');
    const reason = runFieldByLabel(it.data, /دلیل|علت|مراجعه|مشکل/), done = runFieldByLabel(it.data, /خدمات انجام|انجام‌شده|انجام شده|شرح خدمات|اقدام/);
    const hint = [reason? `دلیل مراجعه: ${reason}` : '', done? `خدمات انجام‌شده: ${done}` : ''].filter(Boolean).join('\n');
    const sub = [ld? fmtDateShort(ld,lm,ly) : '', cust, prod].filter(Boolean);
    const canAdvance = manual && steps.length && colOf(it)!==last && perm('process.view');
    return `<div class="mk-card run-card" onclick="openActivityRunLog(${it.log.id})" ${hint? `data-hint="${esc(hint).replace(/\n/g,'&#10;')}"` : ''}>
      <div class="mk-card-t">${nameOf(it)}</div>
      ${sub.length? `<div class="run-sub">${sub.map(x=>`<span>${esc(x)}</span>`).join('<i>·</i>')}</div>` : ''}
      ${canAdvance ? `<button type="button" class="run-next" onclick="event.stopPropagation();advanceRunLog(${it.log.id})">${ICO.arrow}<span>مرحلهٔ بعد</span></button>` : ''}</div>`;
  };
  return `<div class="mk-board" style="grid-template-columns:repeat(${cols.length},minmax(150px,1fr))">${cols.map(c=>`<div class="mk-col">
    <div class="mk-col-h"><span>${c.label}</span><span class="num mk-col-n">${fmtNum((by[c.id]||[]).length)}</span></div>
    ${(by[c.id]||[]).map(card).join('') || '<div class="mk-col-empty">—</div>'}
  </div>`).join('')}</div>`;
}
const PROCESS_RUN_PAGES = {
  termination: { getProc: ()=>processBySystemKey('termination') || processByTitleMatch('پایان همکاری'), notFoundMsg:'فرایند «پایان همکاری» تعریف نشده — از صفحهٔ فرایندها آن را بسازید.', itemLabel:'پایان همکاری' },
  services: { getProc: ()=>processBySystemKey('services') || processByTitleMatch('خدمات پس از فروش','خدمات'), notFoundMsg:'فرایند «خدمات» پیدا نشد.', itemLabel:'فرم خدمات' },
  campaigns: { getProc: ()=>processBySystemKey('campaigns') || processByTitleMatch('برگزاری کمپین بازاریابی','کمپین'), notFoundMsg:'فرایند «برگزاری کمپین بازاریابی» پیدا نشد — از صفحهٔ فرایندها بسازیدش.', itemLabel:'کمپین' },
};
/* عنوان پیش‌فرض هر فرم = نام کوتاه فرم + شمارهٔ بعدی (مثلاً «خدمات ۲۴»، «کمپین ۱۳») */
/* شماره با «#» (مثلاً «خدمات ۶۶#») تا معلوم باشد شماره است؛ عنوان‌های قدیمی بدون # هم همین‌طور نمایش داده می‌شوند */
function seqTitleLabel(t){ return String(t||'').replace(/^(.*\S)\s+([0-9۰-۹]+)$/, (m, a, n)=>`${a} ${faDigits(n)}#`); }
function nextSeqTitle(label, titles){
  const re = new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s+#?([0-9۰-۹]+)#?$');
  let max = titles.length;
  titles.forEach(t=>{ const m = String(t||'').trim().match(re); if(m) max = Math.max(max, parseFa(m[1])); });
  return `${label} ${faDigits(max+1)}#`;
}
function runShortLabel(processId){
  const svc = PROCESS_RUN_PAGES.services.getProc(), cmp = PROCESS_RUN_PAGES.campaigns.getProc();
  if(svc && svc.id===processId) return 'خدمات';
  if(cmp && cmp.id===processId) return 'کمپین';
  const sv = PROCESS_RUN_PAGES.surveys && PROCESS_RUN_PAGES.surveys.getProc();
  if(sv && sv.id===processId) return 'نظرسنجی';
  return (ACTIVITIES.find(a=>a.id===processId)||{}).title || 'فرم';
}
function processRunLogs(processId){ return ACTIVITY_LOGS.filter(l=>l.activityId===processId && l.result).sort((a,b)=>a.id-b.id); }
/* اجراهای قدیمیِ فرایند خدمات ۷ مرحله دارند؛ هنگام خواندن به ۴ مرحلهٔ فعلی تبدیل می‌شوند (مرحلهٔ ادغام‌شده فقط وقتی انجام‌شده است که هر دو انجام شده باشند) */
const RUN_MERGE = { 'عیب‌یابی و برآورد هزینه':['پذیرش کالا','پذیرش کالا و عیب‌یابی'], 'کنترل کیفیت و تست نهایی':['انجام خدمات','انجام خدمات و تست'], 'تسویه مالی':['صدور فاکتور','فاکتور و تسویه'] };
const RUN_RENAME = { 'پذیرش کالا':'پذیرش کالا و عیب‌یابی', 'انجام خدمات':'انجام خدمات و تست', 'صدور فاکتور':'فاکتور و تسویه' };
function runNormalizeSteps(d){
  const st = d && d.steps; if(!Array.isArray(st) || !st.some(x=>x && RUN_MERGE[x.title])) return d;
  const out = [];
  st.forEach(x=>{
    const m = x && RUN_MERGE[x.title]; if(!m) { out.push(x); return; }
    const t = st.find(y=>y && y.title===m[0]);
    if(!t){ out.push(Object.assign({}, x, { title:m[1] })); return; }
    t.manualDone = !!(t.manualDone && x.manualDone);
    t.fields = (t.fields||[]).concat((x.fields||[]).filter(f=>!(t.fields||[]).some(g=>g.id===f.id)));
    t.fieldValues = Object.assign({}, x.fieldValues||{}, t.fieldValues||{});
  });
  out.forEach(x=>{ if(x && RUN_RENAME[x.title]){ x.title = RUN_RENAME[x.title]; x.checklist = ''; x.checklistDone = []; } });
  d.steps = out; return d;
}
function runDataOf(l){ let d={}; try{ d = JSON.parse(l.result||'{}'); }catch(e){} return Array.isArray(d)? {status:'done', steps:runNormalizeSteps({steps:d}).steps} : runNormalizeSteps(d||{}); }
function nextRunTitle(processId){ return nextSeqTitle(runShortLabel(processId), processRunLogs(processId).map(l=>runDataOf(l).title||'')); }
/* عنوان نمایشی یک اجرا: عنوان ثبت‌شده، وگرنه «نام کوتاه + شمارهٔ ردیف» */
function runLogTitle(l){
  const t = (runDataOf(l).title||'').trim(); if(t) return seqTitleLabel(t);
  const idx = processRunLogs(l.activityId).findIndex(x=>x.id===l.id);
  return `${runShortLabel(l.activityId)} ${faDigits(idx+1)}#`;
}
function openUnifiedRunDraft(processId, campaignId){
  const steps = newUnifiedRunSteps(processId);
  if(!steps.length){ alert('این فرایند مرحله‌ای ندارد.'); return; }
  ACTIVITY_RUN_STEPS = steps;
  state.activityRunModal = processId;
  state.activityRunLogId = null;
  state.activityRunStatus = 'in_progress';
  state.activityRunCampaignId = campaignId||null; state.activityRunSaleIds = [];
  state.activityRunTitle = nextRunTitle(processId);
  state.activityRunIsDraft = true;
  state.activityRunStartDate = getCurrentPersianYMD();
  render();
}
function startProcessRunNew(tableKey){
  const cfg = PROCESS_RUN_PAGES[tableKey];
  const p = cfg && cfg.getProc();
  if(!p){ alert((cfg && cfg.notFoundMsg) || 'فرایند پیدا نشد.'); return; }
  openUnifiedRunDraft(p.id, null);
}
async function startDraftActivityRun(){
  harvestActivityRunTitle();
  /* نظرسنجی یک‌مرحله‌ای است: با «ثبت» انجام‌شده می‌شود، پس همهٔ فیلدهای اجباری از همین حالا لازم‌اند */
  const sv = PROCESS_RUN_PAGES.surveys && PROCESS_RUN_PAGES.surveys.getProc(), isSurvey = !!(sv && sv.id===state.activityRunModal);
  if(isSurvey) for(const s of ACTIVITY_RUN_STEPS){ const missing = validateFields(runStepDef(s).fields, s.fieldValues); if(missing){ alert(`فیلد «${missing}» اجباری است.`); return; } }
  const header = ACTIVITY_RUN_STEPS[0];
  if(header){
    const def = runStepDef(header);
    const missing = validateFields(def.fields, header.fieldValues);
    if(missing){ alert(`فیلد «${missing}» اجباری است.`); return; }
  }
  const d = state.activityRunStartDate || getCurrentPersianYMD();
  try{
    const res = await logActivityApi({
      activityId: state.activityRunModal, date:`${d.year}-${d.month}-${d.day}`,
      note:'اجرای فرایند در حال انجام', result:JSON.stringify({status:'in_progress', campaignId:state.activityRunCampaignId||null, title:state.activityRunTitle||'', steps:ACTIVITY_RUN_STEPS}),
    });
    state.activityRunLogId = res.id;
    state.activityRunIsDraft = false;
    /* اجرا همین‌جا ساخته شده؛ خطای بارگذاری‌های بعدی (ارجاع گام اول، فهرست اجراها) «خطای شروع» نیست */
    try{ if(isSurvey){ await finishActivityRun(); } }catch(e2){ showToast(e2.message || 'خطا در پایان نظرسنجی'); }
    try{ await loadMeetingActions(); }catch(e2){}   /* سرور گام اول را به مسئولانش ارجاع می‌دهد (runs_advance) */
    try{ ACTIVITY_LOGS = await loadActivityLogs(); }catch(e2){}
    render();
  }catch(e){ showToast(e && e.message ? 'خطا در شروع اجرا: ' + e.message : 'خطا در شروع اجرا'); }
}
async function deleteProcessRun(logId){
  if(!await dkConfirm('این مورد کلاً حذف شود؟')) return;
  const log = ACTIVITY_LOGS.find(l=>l.id===logId);
  try{
    await deleteActivityLogApi(logId, log?activityLogDisplayTitle(log):'');
    if(state.activityRunLogId===logId) closeActivityRunModal();
    ACTIVITY_LOGS = await loadActivityLogs();
    render();
    showToast('حذف شد');
  }catch(e){ showToast(e.message||'خطا در حذف'); }
}
function servicesProcess(){ return PROCESS_RUN_PAGES.services.getProc(); }
/* فرم‌های خدمات (0044): شمارهٔ هر فرم و خلاصه‌اش از جدول service_orders (با هر ثبت فرم به‌روز می‌شود) */
const SVCO = { loaded:false, loading:false, byRun:{} };
function svcOrdersEnsure(){
  const p = servicesProcess(); if(!p || SVCO.loading) return;
  const missing = ACTIVITY_LOGS.some(l=>l.activityId===p.id && l.result && !SVCO.byRun[l.id]);
  if(SVCO.loaded && !missing) return;
  if(SVCO.loaded && missing && SVCO.retried===ACTIVITY_LOGS.length) return;
  SVCO.loading = true; SVCO.retried = ACTIVITY_LOGS.length;
  api('service_orders_list').then(r=>{ SVCO.byRun = {}; (r.rows||[]).forEach(x=>{ SVCO.byRun[+x.run_id] = x; }); })
    .catch(()=>{}).finally(()=>{ SVCO.loading = false; SVCO.loaded = true; render(); });
}
function pageServicesTab(){
  svcOrdersEnsure();
  const so = it => SVCO.byRun[it.log.id] || {};
  return processRunListPageHtml({
    leadCols:[{ id:'docNo', label:'شماره', width:70, sort:it=>+so(it).doc_no||0, filter:true, text:it=>String(so(it).doc_no||''), cell:it=>so(it).doc_no ? `<span class="num">${faDigits(so(it).doc_no)}</span>` : '—' },
      { id:'serial', label:'سریال', defaultHidden:true, keepDigits:true, filter:true, text:it=>so(it).serial||'', cell:it=>so(it).serial ? `<span class="num">${String(so(it).serial).replace(/</g,'&lt;')}</span>` : '—' }],
    title:'خدمات', tableKey:'services', proc:servicesProcess(), canManage:perm('serviceForm.create'), itemLabel:PROCESS_RUN_PAGES.services.itemLabel,
    emptyProcMsg:'فرایند «خدمات» تعریف نشده — از صفحهٔ فرایندها آن را بسازید.', emptyListMsg:'هنوز خدماتی ثبت نشده',
  });
}
/* منابع انسانی › پایان همکاری: اجراهای فرایند «پایان همکاری» */
function pageTerminationTab(){
  return processRunListPageHtml({ leadCols:[], title:'پایان همکاری', tableKey:'termination', proc:PROCESS_RUN_PAGES.termination.getProc(), canManage:perm('termination.create'), itemLabel:'پایان همکاری',
    emptyProcMsg:PROCESS_RUN_PAGES.termination.notFoundMsg, emptyListMsg:'هنوز همکاری‌ای قطع نشده' });
}
function setSettingsHubTab(t){ if(state.settingsHubTab!==t) state.settingsSubTab = null; state.settingsHubTab = t; render(); }
/* تنظیمات دوسطحی مثل گزارش‌ها: تب اصلی به ترتیب منو، زیرتب‌ها تنظیمات همان بخش (تنظیمات هر منو اینجا هم هست) */
function settingsGroups(){
  const isAdmin = !!state.authUser && state.authUser.roleId==='admin';
  return [
    ['general','عمومی', [
      ['company','اطلاعات شرکت', perm('company.view'), settingsCompanyHtml],
      ['units','واحدها', perm('businessUnit.view'), ()=>settingsBusinessHtml(true, false, false)],
      ['calendar','تقویم‌ها', perm('calendarSettings.view'), settingsCalendarHtml],
      /* واحد پول: فعلاً برای همه فقط ریال (تب انتخاب واحد برداشته شد) */
      ['businesses','کسب‌وکارها', !!(state.authUser && state.authUser.canManageBusinesses && perm('business.manage')), ()=>settingsBusinessesHtml()]]],
    ['access','کاربران و دسترسی', [
      ['users','کاربرها', perm('user.view'), ()=>settingsUsersRolesHtml(true, false)],
      ['roles','نقش‌ها', perm('role.view'), ()=>settingsUsersRolesHtml(false, true)],
      ['perms','دسترسی', perm('role.view'), ()=>{ const rs = (ROLES||[]).filter(r=>r.id!=='admin' || (state.authUser && state.authUser.roleId==='admin')); const rid = state.permsTabRoleId && roleById(state.permsTabRoleId) ? state.permsTabRoleId : (rs[0] || {}).id; if(!rid) return '<div class="tf-note">نقشی تعریف نشده</div>'; if(!PERM_REGISTRY){ loadPermRegistry().then(render); } return pagePermsEditor(rid, true); }],
      ['audit','تاریخچه', perm('audit.view'), settingsActivityAuditHtml],
      ['login','ورود', perm('role.permissions'), settingsLoginHtml]]],
    ['crm','بازاریابی و فرصت', [
      ['channels','کانال‌ها', perm('channel.view'), ()=>settingsBusinessHtml(false, true, false)],
      ['adTypes','روش‌های تبلیغات', perm('mktSettings.view'), ()=>settingsBusinessHtml(false, false, true)]]],
    ['comm','ارتباط', [
      ['sms','پیامک', perm('smsSettings.view'), ()=>smsSettingsHtml()],
      ['site','سایت', perm('siteSettings.view'), ()=>pageSiteInstall()],
      ['builder','فرم‌ساز', perm('siteSettings.view') || perm('siteForm.view'), ()=>pageFormBuilder()]]],
    ['acct','حسابداری', [
      ['finance','مالی و حسابداری', perm('finSettings.view'), ()=>{ finEnsure(); return finReady(finSettingsOtherHtml); }],
      ['costCenters','مرکز هزینه', perm('finCategory.view'), ()=>{ finEnsure(); return finReady(settingsCostCentersHtml); }]]],
    ['hr','منابع انسانی', [
      ['hr','منابع انسانی', perm('hrSettings.view'), ()=>{ hrPre(); return hrReady(hrSettingsHtml); }]]],
    ['goods','انبار', [
      ['warehouses','انبارها', perm('warehouse.view'), ()=>{ invEnsure(); return invReady(settingsWarehousesHtml); }]]],
    ['system','سیستم', [
      ['menus','منوها', perm('system.view'), settingsMenusHtml],
      ['tables','جدول‌ها', perm('system.view'), settingsTablesHtml],
      ['database','دیتابیس', isAdmin, settingsDatabaseHtml],
      ['errors','گزارش خطاها', isAdmin, ()=>settingsErrorsHtml()],
      ['speed','تست سرعت', isAdmin || perm('system.view'), speedTestHtml]]],
  ].map(([id, label, subs])=>[id, label, subs.filter(x=>x[2])]).filter(g=>g[2].length);
}
/* تنظیمات ورود: ورود با پیامک برای همه فعال است (اگر پنل پیامک تنظیم شده باشد)؛ «فقط پیامک» ورود با رمز را جز برای مدیر سیستم می‌بندد */
function settingsLoginHtml(){
  const S = appSettings(); if(!S.loaded) return '<div class="card card-pad fin-dim">در حال خواندن…</div>';
  const a = S.auth || {}, sms = S.sms || {}, ready = !!(sms.hasKey && sms.lineNumber);
  return `<div class="card card-pad" style="max-width:680px">
    <div class="st-sec"><div class="st-h">روش ورود</div>
      <div class="st-d">${ready ? 'هر کاربر می‌تواند با رمز یا با کد پیامکی وارد شود (کد ۵ رقمی، ۲ دقیقه اعتبار، با همان شمارهٔ موبایلی که نام کاربری اوست).' : 'برای ورود با پیامک، اول در «ارتباطات › پیامک» کلید پنل و شمارهٔ خط را ثبت کنید.'}
        پنج تلاش ناموفق در ۱۵ دقیقه ورود همان شماره را ۱۵ دقیقه قفل می‌کند.</div>
      <label class="ts-row"><input type="checkbox" id="auth-smsonly" ${a.smsOnly ? 'checked' : ''} ${ready ? '' : 'disabled'}/><span>فقط ورود با پیامک (ورود با رمز فقط برای مدیر سیستم می‌ماند تا اگر پنل پیامک از کار افتاد، کسی پشت در نماند)</span></label>
      <div class="st-actions"><button class="btn" onclick="saveAuthSettings()">ثبت</button></div></div></div>`;
}
async function saveAuthSettings(){
  const smsOnly = !!(document.getElementById('auth-smsonly')||{}).checked;
  if(smsOnly && !await dkConfirm('از این به بعد کاربران (جز مدیر سیستم) فقط با کد پیامکی وارد می‌شوند. ادامه می‌دهید؟')) return;
  try{ await api('app_settings_save', {method:'POST', body:{ key:'auth', value:{ smsOnly } }}); APP_SET.auth = { smsOnly }; showToast('ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
function setSettingsSubTab(t){ state.settingsSubTab = t; render(); }
function pageSettingsHub(){
  if(state.permsEditorRoleId) return pageShell({ title:'تنظیمات', body: pagePermsEditor(state.permsEditorRoleId) });
  const groups = settingsGroups();
  if(!groups.length) return pageShell({ title:'تنظیمات', body:'<div class="tf-note">به تنظیماتی دسترسی ندارید.</div>' });
  /* پیوندهای قدیمی (settingsHubTab = نام زیرتب، مثل users) به گروه همان زیرتب می‌روند */
  let g = groups.find(x=>x[0]===state.settingsHubTab);
  if(!g){ const owner = groups.find(x=>x[2].some(t=>t[0]===state.settingsHubTab)); if(owner){ state.settingsSubTab = state.settingsHubTab; g = owner; } else g = groups[0]; }
  const subs = g[2], cur = subs.find(t=>t[0]===state.settingsSubTab) || subs[0];
  const tabsHtml = stdTabsHtml(groups.map(x=>[x[0], x[1]]), g[0], 'setSettingsHubTab');
  const subHtml = subs.length > 1 ? subs.map(([id, label])=>`<button class="chip-filter ${cur[0]===id?'active':''}" onclick="setSettingsSubTab('${id}')">${label}</button>`).join('') : '';
  return hubRender('تنظیمات', tabsHtml, ()=>{
    if(HUB_CTX) HUB_CTX.subTabs = subHtml;
    /* تبی که جدول استاندارد دارد { tools, body } برمی‌گرداند تا ابزارهایش در نوار جدول بنشیند */
    /* همهٔ صفحه‌های تنظیمات فیلدهای مینیمال فرم‌های نرم‌افزار را دارند (tf-clean) */
    const wrap = h => `<div class="tf-clean st-page">${h}</div>`;
    const out = cur[3]();
    if(out && out.body!==undefined) return pageShell({ title:'تنظیمات', tools:out.tools, body:wrap(out.body) });
    return typeof out==='string' ? (HUB_CTX && !HUB_CTX.used ? pageShell({ title:'تنظیمات', body:wrap(out) }) : wrap(out)) : out;
  });
}
const userEmp = u => typeof HR!=='undefined' && HR.loaded ? HR.employees.find(e=>e.userId===String(u.id) && e.status!=='terminated') || HR.employees.find(e=>e.userId===String(u.id)) : null;
/* موبایل مؤثر کاربر: نام کاربری اگر موبایل است، وگرنه تلفن پروندهٔ کارمندی (تلفن خود کارمند یا شخص وصل‌شده) */
const mobNorm = v => { const m = toLatinDigits(String(v||'')).replace(/\D/g, ''); const x = /^989\d{9}$/.test(m) ? '0'+m.slice(2) : /^9\d{9}$/.test(m) ? '0'+m : m; return /^09\d{9}$/.test(x) ? x : ''; };
const userMobileOf = u => { if(!u) return ''; const e = typeof userEmp==='function' ? userEmp(u) : null, per = e && e.personId && typeof custById==='function' ? custById(e.personId) : null;
  return mobNorm(u.username) || (e && mobNorm(e.phone)) || (per && mobNorm(per.phone)) || ''; };
const userEmpLabel = u => { const e = userEmp(u); if(!e) return ''; const p = hrPos(e.positionId); return `${e.empCode ? faDigits(e.empCode)+' · ' : ''}${p ? p.title : e.name}`; };
function settingsUsersRolesHtml(showUsers, showRoles){
  if(typeof hrEnsure==='function') hrEnsure();
  if(state.permsEditorRoleId) return pagePermsEditor(state.permsEditorRoleId);
  const userCols = [
    { id:'name', label:'نام کامل', align:'right', strong:true, sort:u=>u.fullName, filter:true, text:u=>u.fullName, cell:u=>u.fullName },
    { id:'username', label:'موبایل (ورود)', align:'right', sort:u=>userMobileOf(u)||u.username, filter:true, text:u=>userMobileOf(u)||u.username, cell:u=>{ const m = userMobileOf(u); return /^09\d{9}$/.test(u.username) ? `<span class="num" dir="ltr">${faDigits(u.username)}</span>` : m ? `<span class="num" dir="ltr">${faDigits(m)}</span> <span class="st-pill st-a" title="این شماره از پروندهٔ کارمندی آمده؛ هنوز نام کاربری ورود همان نیست. فرم کاربر را باز کنید و «ثبت» بزنید تا شمارهٔ ورود شود">از پروندهٔ کارمندی</span>` : `<span class="num">${u.username}</span> <span class="st-pill st-a" title="هنوز با نام کاربری قدیمی وارد می‌شود؛ در فرم کاربر شمارهٔ موبایلش را بزنید">موبایل ثبت نشده</span>`; } },
    { id:'role', label:'نقش', align:'right', sort:u=>(roleById(u.roleId)||{}).name||'', cell:u=>(roleById(u.roleId)||{}).name||'—' },
    { id:'dept', label:'واحد', align:'right', sort:u=>u.department||'', cell:u=>u.department||'—' },
    /* پروندهٔ کارمندیِ همین کاربر (منابع انسانی) */
    { id:'emp', label:'کارمند · عنوان شغلی', align:'right', sort:u=>userEmpLabel(u), text:userEmpLabel, cell:u=>{ const e = userEmp(u); return e ? `<a class="cust-link" onclick="event.stopPropagation();nav('hr');setHrTab('employees');hrOpen('emp',${e.id})">${userEmpLabel(u)}</a>` : '<span class="fin-dim">—</span>'; } },
    { id:'status', label:'وضعیت', align:'right', sort:u=>u.active?0:1, cell:u=>`<span class="status ${u.active?'green':'gray'}"><span class="dot"></span>${u.active?'فعال':'غیرفعال'}</span>` },
  ];
  const roleCols = [
    { id:'name', label:'نقش', align:'right', strong:true, sort:ro=>ro.name, filter:true, text:ro=>ro.name, cell:ro=>ro.name },
    { id:'users', label:'کاربران', width:110, sort:ro=>APP_USERS.filter(u=>u.roleId===ro.id).length, cell:ro=>{ const n = APP_USERS.filter(u=>u.roleId===ro.id).length; return n? `${fmtNum(n)} کاربر` : '—'; } },
  ];
  /* هر تب یک جدول استاندارد؛ ابزارها در نوار جدول (بدون عنوان بالای جدول) */
  const oldNames = APP_USERS.filter(u=>!/^09\d{9}$/.test(u.username)).length, isAdm = state.authUser && state.authUser.roleId==='admin';
  if(showUsers) return { tools:`${dtToolsHtml('users', userCols)}${oldNames && isAdm ? `<button class="btn secondary" title="شمارهٔ موبایل هر کاربر از پروندهٔ کارمندیِ او برداشته و نام کاربری‌اش می‌شود" onclick="usersMobileFill()">تبدیل ${fmtNum(oldNames)} نام کاربری به موبایل</button>` : ''}<button class="btn" onclick="openUserModal()">+ کاربر</button>`,
    body: dentikTable('users', { cols:userCols, list:APP_USERS, emptyText:'کاربری نیست', rowClick:u=>`editUser('${u.id}')`,
      ...(perm('role.permissions') ? { actionsWidth:84, rowActions:u=>`<td class="dt-actions" style="white-space:nowrap" onclick="event.stopPropagation()"><button class="icon-only-btn" title="پیش‌نمایش: نرم‌افزار با نمای این کاربر (تب جدید)" style="width:30px;height:30px" onclick="openUserPreview(${u.id})">${ICO.eye}</button>${u.roleId ? `<button class="icon-only-btn" title="دسترسی‌های این کاربر" style="width:30px;height:30px" onclick="openPermsEditor('${u.roleId}','${u.id}')">${ICO.settings}</button>` : ''}</td>` } : {}) }) };
  return { tools:`${dtToolsHtml('roles', roleCols)}<button class="btn" onclick="openRoleModal()">+ نقش</button>`, body:
    dentikTable('roles', { cols:roleCols, list:ROLES, emptyText:'نقشی نیست', actionsWidth:84, rowClick:ro=>`editRole('${ro.id}')`,
      rowActions:ro=>`<td class="dt-actions" style="white-space:nowrap" onclick="event.stopPropagation()">
          ${perm('role.permissions') ? `<button class="icon-only-btn" title="پیش‌نمایش: نرم‌افزار با نمای کاربرِ این نقش (تب جدید)" style="width:30px;height:30px" onclick="openRolePreview('${ro.id}')">${ICO.eye}</button>
          <button class="icon-only-btn" title="تنظیم دسترسی‌ها" style="width:30px;height:30px" onclick="openPermsEditor('${ro.id}')">${ICO.settings}</button>` : ''}</td>` }) };
}
function settingsDragHandleCol(){
  return { id:'drag', label:'', width:26, align:'right', cell:()=>`<span style="cursor:grab;color:#b5b5b0;display:inline-flex" title="بکشید و رها کنید">${DRAG_GRIP_SVG}</span>` };
}
function settingsBusinessHtml(showUnits, showChannels, showAdTypes){
  const nameCol = label => ({ id:'name', label, align:'right', strong:true, sort:x=>x.name, filter:true, text:x=>x.name, cell:x=>x.name });
  const dragAttrs = (varName, dropFn) => x=>`draggable="true" ondragstart="${varName}=${x.id}" ondragover="event.preventDefault()" ondrop="${dropFn}(event,${x.id})"`;
  const block = (key, kind, cols, list, dragVar, dropFn, emptyText) => ({ tools:`${dtToolsHtml(key, cols)}<button class="btn" onclick="openSimpleForm('${kind}')">+ ${SIMPLE_ENTITIES[kind].entity}</button>`,
    body: dentikTable(key, { cols:[settingsDragHandleCol(), ...cols], list, emptyText, rowAttrs:dragAttrs(dragVar, dropFn), rowClick:x=>`openSimpleForm('${kind}',${x.id})` }) });
  if(showUnits) return block('businessUnits','unit',[nameCol('نام واحد')],BUSINESS_UNITS,'buDragId','buDrop','هنوز واحدی تعریف نشده');
  if(showChannels) return block('mktChannels','channel',[nameCol('نام'), { id:'acq', label:'کانال جذب', width:110, sort:c=>c.isAcquisition?0:1, cell:c=>c.isAcquisition? 'بله' : '—' }],MKT_CHANNELS,'chDragId','chDrop','هنوز موردی تعریف نشده');
  if(showAdTypes) return block('adTypes','adType',[nameCol('روش تبلیغ'), { id:'cat', label:'دستهٔ هزینه', filter:true, sort:t=>t.category, text:t=>mkCostCatName(t.category), cell:t=>mkCostCatName(t.category)||'—' }],AD_TYPES_LIST,'atDragId','atDrop','هنوز روشی تعریف نشده');
  return '';
}
/* ---- فرم استانداردِ موجودیت‌های ساده (فقط نام): واحد، کانال، روش تبلیغ ---- */
const SIMPLE_ENTITIES = {
  unit: { entity:'واحد', plural:'واحدها', list:()=>BUSINESS_UNITS, placeholder:'مثلاً: خدمات', del:'deleteBusinessUnit',
    save: async (id, d)=>{ await saveBusinessUnitApi(id? {id, name:d.name} : {name:d.name}); await loadBusinessUnits(); } },
  channel: { entity:'کانال', plural:'کانال‌ها', list:()=>MKT_CHANNELS, placeholder:'مثلاً: تلگرام', del:'deleteMktChannel',
    extra: c=>`<div class="field"><label style="cursor:pointer"><input type="checkbox" id="sf-acq" ${(!c || c.isAcquisition)?'checked':''} style="width:16px;height:16px;padding:0"/> کانال جذب</label><div class="de-hint" style="margin:0">لیدهای این کانال در گزارش جامع محاسبه می‌شود و در فرم مشتری به‌عنوان «شیوه آشنایی» قابل انتخاب است.</div></div>`,
    read: ()=>({ isAcquisition: document.getElementById('sf-acq').checked }),
    save: async (id, d)=>{ await saveMktChannelApi(Object.assign(id? {id} : {}, { name:d.name, isAcquisition:d.isAcquisition })); await loadMktChannels(); } },
  category: { entity:'دسته‌بندی', plural:'دسته‌بندی‌ها', list:()=>PRODUCT_CATEGORIES, placeholder:'مثلاً: ایمپلنت', del:'deleteProductCategory',
    extra: c=>{ const k = c ? c.kind : (state.catKind || 'stock'); return `<div class="field"><label>نوع محصول</label><select id="sf-catkind"><option value="stock" ${k==='stock'?'selected':''}>کالا</option><option value="service" ${k==='service'?'selected':''}>خدمات</option><option value="both" ${k==='both'?'selected':''}>هر دو</option></select><div class="de-hint" style="margin:0">این دسته فقط در فرم و جدول همین نوع محصول دیده می‌شود.</div></div>`; },
    read: ()=>({ kind:(document.getElementById('sf-catkind')||{}).value || 'stock' }),
    save: async (id, d)=>{ await saveProductCategoryApi(id? {id, name:d.name, kind:d.kind} : {name:d.name, kind:d.kind}); await Promise.all([loadProductCategories(), loadProducts()]); } },
  adType: { entity:'روش تبلیغ', plural:'روش‌های تبلیغات', list:()=>AD_TYPES_LIST, placeholder:'مثلاً: استوری اینستاگرام', del:'deleteAdType',
    extra: t=>`<div class="field"><label>دستهٔ هزینهٔ بازاریابی</label><select id="sf-adcat">${MK_COST_CATS.map(([c, l])=>`<option value="${c}" ${(t ? t.category : '6299')===c ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <div class="de-hint" style="margin:0">هزینهٔ تبلیغ‌های این روش در گزارش‌ها زیر همین دسته می‌آید؛ در حسابداری هم سرفصل هم‌نام (کد ${'۶۲'}…) را بزنید.</div></div>`,
    read: ()=>({ category: (document.getElementById('sf-adcat')||{}).value || '' }),
    save: async (id, d)=>{ await saveAdTypeApi(Object.assign(id? {id} : {}, { name:d.name, category:d.category })); await Promise.all([loadAdTypes(), loadMktAds()]); } },
};
function openSimpleForm(kind, id){ state.simpleForm = { kind, id: id||null }; render(); setTimeout(()=>{ const el=document.getElementById('sf-name'); if(el) el.focus(); }, 40); }
function closeSimpleForm(){ state.simpleForm = null; render(); }
function simpleFormHtml(){
  const f = state.simpleForm; if(!f) return '';
  const def = SIMPLE_ENTITIES[f.kind];
  const x = f.id ? def.list().find(r=>r.id===f.id) : null;
  return stdFormHtml({ recordId: x? x.id : null, entity:def.entity, isEdit:!!x, name: x? x.name : '', width:420, z:1300, formKey:f.kind==='unit'?'unit':f.kind,
    onSave:'saveSimpleForm()', onClose:'closeSimpleForm', onDelete: x? `${def.del}(${x.id})` : null, body:`
      <div class="field"><label>عنوان</label><input id="sf-name" value="${x? String(x.name).replace(/"/g,'&quot;') : ''}" placeholder="${def.placeholder}" onkeydown="if(event.key==='Enter'){event.preventDefault();saveSimpleForm();}"/></div>
      ${def.extra? def.extra(x) : ''}` });
}
async function saveSimpleForm(){
  const f = state.simpleForm; if(!f) return;
  const def = SIMPLE_ENTITIES[f.kind];
  const name = document.getElementById('sf-name').value.trim();
  if(!name){ alert('عنوان را وارد کنید.'); return; }
  const d = Object.assign({ name }, def.read? def.read() : {});
  try{ await def.save(f.id, d); state.simpleForm = null; render(); dentikToast(f.id? 'ثبت شد' : `${def.entity} اضافه شد`); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
/* فهرستِ قابل‌مدیریت از داخل یک فرم دیگر (مثلاً دسته‌بندی‌ها در فرم محصول): کلیک روی هر ردیف = همان فرم استاندارد */
function listManagerHtml(kind, closeFn){
  const def = SIMPLE_ENTITIES[kind];
  const rows = def.list().map(x=>`<div class="sf-list-row" onclick="openSimpleForm('${kind}',${x.id})">${x.name}</div>`).join('')
    || `<div style="color:var(--ink-faint);font-size:13px;padding:8px 2px">هنوز موردی تعریف نشده</div>`;
  return stdFormHtml({ entity:def.plural, isEdit:true, name:'', width:400, z:200, readOnly:true, onClose:closeFn,
    tools:`<button type="button" class="icon-only-btn" title="ثبت ${def.entity}" onclick="openSimpleForm('${kind}')">${ICO.plus}</button>`,
    body:`<div class="sf-list">${rows}</div>` });
}
function categoryManagerModalHtml(){ return state.categoryManagerOpen ? listManagerHtml('category', 'closeCategoryManager') : ''; }
function adTypeManagerModalHtml(){ return state.adTypeManagerOpen ? listManagerHtml('adType', 'closeAdTypeManager') : ''; }
/* نام‌های قدیمی — همه به همان فرم استاندارد می‌روند */
function settingsCalendarHtml(){
  return `<div class="card card-pad" style="max-width:640px">
    <div class="settings-h" style="margin-bottom:6px">تقویم‌ها</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:16px">این تقویم‌ها تنها نسخهٔ مرجع‌اند. هر جا در نرم‌افزار تقویم لازم باشد از همین‌ها استفاده می‌شود و هر تغییری در آن‌ها، در همهٔ جاها اعمال می‌شود. ردیف ساعت در پایین آن‌ها دلخواه است.</div>
    <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start">
      <div><div class="tk-side-label">بازه‌ای، با ساعت</div>${dateFilterDropdownHtml('calRef', {time:true})}</div>
      <div><div class="tk-side-label">تک‌روزه</div>${dateFilterDropdownHtml('calRefSingle', {single:true, time:true})}</div>
      <div><div class="tk-side-label">تکرارپذیر</div>${scheduleFieldHtml('calRefSched', null)}</div>
      <div style="min-width:260px"><div class="tk-side-label">زمان (در تاریخ، تا تاریخ، در بازه — با ساعت)</div>${scheduleWhenHtml('calRefParts', null)}</div>
      <div style="min-width:260px"><div class="tk-side-label">تکرار (روزانه، ماهانه، سالیانه)</div>${scheduleRepeatHtml('calRefParts', null)}</div>
    </div>
  </div>`;
}
/* ---- تنظیمات › دیتابیس: بکاپ و به‌روزرسانی (فقط مدیر؛ موتور: database/lib.php) ----
   به‌روزرسانی همیشه اول بکاپ می‌گیرد و فقط تغییرهای «اضافه‌کردنی» را اجرا می‌کند؛ هیچ داده‌ای حذف نمی‌شود. */
let DB_STATUS = null;
async function loadDbStatus(){
  try{ DB_STATUS = await api('db_status'); }catch(e){ DB_STATUS = { error:e.message }; }
  try{ DB_STATUS.legacy = await api('legacy_import_status'); }catch(e){}
  try{ DB_STATUS.didar = await api('didar_import_status'); }catch(e){}
  try{ DB_STATUS.didarSales = await api('didar_sales_status'); }catch(e){}
  try{ DB_STATUS.didarCust = await api('didar_customers_status'); }catch(e){}
  render();
}
/* بکاپ آفلاین: فایل بکاپ روی کامپیوتر مدیر ذخیره می‌شود */
const dbDownloadUrl = f => `${API_BASE}?action=db_backup_download&file=${encodeURIComponent(f)}`;
function dbMarkDownloaded(f){ try{ localStorage.setItem('dentik.backupDl', f); }catch(e){} state.backupReminder = null; setTimeout(render, 300); }
/* بعد از ورود: بکاپ خودکار روزانه (اگر امروز گرفته نشده) و یادآوری دانلود نسخهٔ آفلاین برای مدیر (روزی یک بار) */
async function dbDailyBackupCheck(){
  try{ const r = await api('db_daily_backup', {method:'POST', body:{}}); const l = r && r.latest;
    let seen = ''; try{ seen = localStorage.getItem('dentik.backupDl') || ''; }catch(e){}
    if(l && l.file!==seen){ state.backupReminder = l; render(); } }catch(e){}
}
function backupReminderHtml(){
  const b = state.backupReminder; if(!b) return '';
  return `<div class="bk-remind">${ICO.download||''}<span>بکاپ ${faDigits(String(b.at||'').slice(0, 10))} آماده است (${dbSizeLabel(b.bytes)}) — یک نسخه برای نگهداری آفلاین روی کامپیوتر خودتان ذخیره کنید.</span>
    <a class="btn small" href="${dbDownloadUrl(b.file)}" download onclick="dbMarkDownloaded('${b.file}')">دانلود</a><button type="button" class="btn secondary small" onclick="state.backupReminder=null;render()">بعداً</button></div>`;
}
function dbSizeLabel(b){ return b>=1048576 ? faDigits((b/1048576).toFixed(1))+' مگابایت' : fmtNum(b/1024)+' کیلوبایت'; }
/* بکاپ بیرون از هاست: هر بکاپ روزانه بعد از ساخته شدن به یک سرور FTP/FTPS دیگر هم فرستاده می‌شود */
let OFFSITE = null;
function loadOffsite(){ api('db_offsite_get').then(r=>{ OFFSITE = r; render(); }).catch(e=>{ OFFSITE = { error:e.message }; render(); }); }
function dbOffsiteHtml(){
  if(OFFSITE===null){ OFFSITE = {}; loadOffsite(); }
  if(!OFFSITE.cfg) return '';
  const c = OFFSITE.cfg, st = OFFSITE.status, q = v => String(v===undefined||v===null ? '' : v).replace(/"/g,'&quot;');
  return `<div class="tf-clean" style="margin-top:22px">
    <div class="settings-h" style="margin-bottom:6px">بکاپ بیرون از هاست</div>
    <div class="st-d">هر بکاپ روزانه بعد از ساخته شدن به یک سرور FTP دیگر (هاست دوم، NAS یا فضای ابری با FTP) هم فرستاده می‌شود؛ آنجا ۳۰ نسخهٔ آخر می‌ماند.
      ${OFFSITE.ftp ? '' : '<b style="color:var(--red)">افزونهٔ FTP روی این هاست فعال نیست؛ از پشتیبانی هاست بخواهید فعالش کنند.</b>'}</div>
    <div class="st-grid"><div class="field"><label>سرور (host)</label><input id="off-host" dir="ltr" value="${q(c.host)}" placeholder="backup.example.com"/></div>
      <div class="field"><label>پورت</label><input id="off-port" class="num" dir="ltr" value="${q(c.port||21)}"/></div>
      <div class="field"><label>نام کاربری</label><input id="off-user" dir="ltr" value="${q(c.user)}" autocomplete="off"/></div>
      <div class="field"><label>رمز</label><input id="off-pass" type="password" dir="ltr" autocomplete="new-password" placeholder="${c.hasPass ? '•••••• ثبت شده' : ''}"/></div>
      <div class="field"><label>پوشه در مقصد</label><input id="off-dir" dir="ltr" value="${q(c.dir)}" placeholder="dentik-backups"/></div>
      <div class="field"><label>&nbsp;</label><label class="ts-row" style="margin:8px 0 0 !important"><input type="checkbox" id="off-ssl" ${c.ssl ? 'checked' : ''}/><span>اتصال امن (FTPS)</span></label></div></div>
    <div class="st-actions"><button class="btn" onclick="dbOffsiteSave()">ثبت</button>${c.host ? `<button class="btn secondary" onclick="dbOffsiteSend('')">ارسال آخرین بکاپ همین حالا</button>` : ''}
      ${st ? `<span class="fin-dim" style="color:${st.ok ? 'var(--green)' : 'var(--red)'}">${st.ok ? `آخرین ارسال: ${faDigits(st.at)} — ${st.file}` : `ارسال ناموفق (${faDigits(st.at)}): ${st.error||''}`}</span>` : ''}</div>
    <div class="st-d" style="margin-top:10px">بازگردانی آزمایشی: اگر در config.php یک دیتابیس خالی جدا با <span dir="ltr" class="num">define('BACKUP_TEST_DB', 'نام_دیتابیس');</span> تعریف شود، «بررسی سلامت» فایل را واقعاً در همان دیتابیس بازمی‌گرداند و شمارش جدول‌ها را مقایسه می‌کند${OFFSITE.testDb ? ` (الان: <b dir="ltr">${OFFSITE.testDb}</b>)` : ''}؛ بدون آن، کامل بودن و سالم بودن فایل و تعداد ردیف‌ها بررسی می‌شود.</div>
  </div>`;
}
async function dbOffsiteSave(){
  const v = id => (document.getElementById(id)||{}).value || '';
  try{ await api('db_offsite_save', {method:'POST', body:{ host:v('off-host'), port:v('off-port'), user:v('off-user'), pass:v('off-pass'), dir:v('off-dir'), ssl:!!(document.getElementById('off-ssl')||{}).checked }}); showToast('ثبت شد'); loadOffsite(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function dbOffsiteSend(file){
  showToast('در حال ارسال…');
  try{ const r = await api('db_offsite_send', {method:'POST', body:{ file }}); showToast(`فرستاده شد: ${r.file}`); }
  catch(e){ alert(e.message||'ارسال نشد'); }
  loadOffsite();
}
async function dbVerify(file){
  state.dbVerify = { file, busy:true }; render();
  try{ state.dbVerify = Object.assign({ file }, await api('db_backup_verify', {method:'POST', body:{ file }})); }
  catch(e){ state.dbVerify = { file, error:e.message }; }
  render();
}
function dbVerifyHtml(v){
  if(v.busy) return '<div class="fin-dim">در حال بررسی…</div>';
  if(v.error) return `<div style="color:var(--red)">${v.error}</div>`;
  const ok = v.complete && v.hashOk!==false && (!v.restore || v.restore.ok);
  const line = (good, t) => `<div style="color:${good ? 'var(--green)' : 'var(--red)'}">${good ? '✓' : '✕'} ${t}</div>`;
  return `<div class="db-verify" style="background:#F7F7F5;border-radius:10px;padding:10px 12px;font-size:12px;line-height:2">
    <b>${ok ? 'بکاپ سالم است' : 'بکاپ مشکل دارد'}</b>
    ${line(v.complete, v.complete ? `فایل کامل است (${fmtNum(v.tables)} جدول، ${fmtNum(v.rows)} ردیف)` : 'فایل ناقص است (پایان بکاپ پیدا نشد)')}
    ${v.hashOk===null ? '' : line(v.hashOk, v.hashOk ? 'فایل از زمان ساخت دست نخورده' : 'فایل بعد از ساخت تغییر کرده یا خراب شده')}
    ${v.restore ? line(v.restore.ok, v.restore.ok ? `بازگردانی آزمایشی موفق (${fmtNum(v.restore.statements)} دستور)` : `بازگردانی آزمایشی: ${v.restore.mismatch.join('، ')}`) : '<div class="fin-dim">بازگردانی آزمایشی: دیتابیس آزمایشی تعریف نشده</div>'}
    ${v.diff && v.diff.length ? `<div class="fin-dim">تغییر از زمان بکاپ (عادی است): ${v.diff.slice(0, 6).map(d=>`${d.table} ${fmtNum(d.backup)}←${d.now===null ? 'حذف' : fmtNum(d.now)}`).join('، ')}${v.diff.length>6 ? ' …' : ''}</div>` : ''}
  </div>`;
}
async function dbRunBackup(){
  if(state.dbBusy) return;
  state.dbBusy = 'backup'; state.dbResult = null; render();
  try{ const r = await api('db_backup', {method:'POST', body:{}}); state.dbResult = { ok:true, text:`بکاپ گرفته شد: ${r.file} — ${fmtNum(r.tables)} جدول، ${fmtNum(r.rows)} ردیف، ${dbSizeLabel(r.bytes)}` }; }
  catch(e){ state.dbResult = { ok:false, text:e.message }; }
  state.dbBusy = null; await loadDbStatus();
}
async function dbRunMigrate(){
  if(state.dbBusy) return;
  state.dbBusy = 'migrate'; state.dbResult = null; render();
  try{
    const r = (await api('db_migrate', {method:'POST', body:{}})) || { message:'پاسخ سرور خوانده نشد؛ فهرست بالا را دوباره باز کنید تا ببینید چه چیزی اعمال شده', applied:[] };
    const changes = Object.entries(r.changes||{}).map(([t,c])=>`${t}: ${fmtNum(c.before)} ← ${fmtNum(c.after)}`).join('، ');
    state.dbResult = { ok:!(r.lost||[]).length, text:[r.message, r.backup? 'بکاپ: '+r.backup : '', (r.applied||[]).length? 'اعمال شد: '+r.applied.join('، ') : '', changes? 'تغییر تعداد ردیف‌ها: '+changes : ''].filter(Boolean).join(' — ') };
  }catch(e){ state.dbResult = { ok:false, text:e.message }; }
  state.dbBusy = null; await loadDbStatus();
}
/* ورود اطلاعات نرم‌افزار قبلی (api/legacy.php): «بررسی» همه را اجرا و برمی‌گرداند (چیزی ذخیره نمی‌شود)؛ «ورود» اول بکاپ می‌گیرد */
const LEGACY_LABELS = { persons:'شخص', persons_by_mobile:'شخص (با موبایل)', persons_by_name:'شخص (با نام)', persons_by_code:'شخص (با کد)', products:'کالا و خدمات', product_categories:'دستهٔ کالا',
  accounts:'حساب معین', fin_accounts:'بانک، صندوق و تنخواه', sales:'فاکتور فروش', sales_already_in_dentik:'فاکتور فروش', purchases:'فاکتور خرید و برگشت',
  journals:'سند حسابداری', treasury_movements:'دریافت، پرداخت و انتقال', stock_opening:'موجودی اول دورهٔ کالا', warehouses:'انبار' };
async function legacyImportRun(apply){
  if(state.dbBusy) return;
  if(apply && !await dkConfirm('اطلاعات نرم‌افزار قبلی وارد شود؟ اول بکاپ کامل گرفته می‌شود و فقط ردیف تازه اضافه می‌شود.')) return;
  state.dbBusy = apply ? 'legacy' : 'legacyCheck'; state.legacyReport = null; render();
  try{ state.legacyReport = await api('legacy_import', {method:'POST', body:{ mode: apply ? 'apply' : 'check' }}); }
  catch(e){ state.legacyReport = { error:e.message }; }
  state.dbBusy = null; await loadDbStatus();
}
function legacyImportHtml(){
  const L = DB_STATUS.legacy; if(!L || (!L.file && !L.imported && !state.legacyReport)) return '';
  const busy = state.dbBusy, r = state.legacyReport;
  const list = (o, t) => Object.entries(o||{}).map(([k, v])=>`<li>${fmtNum(v)} ${LEGACY_LABELS[k]||k} ${t}</li>`).join('');
  const src = r && r.source;
  const out = !r ? '' : r.error ? `<div style="color:var(--red);font-size:12.5px;line-height:2">${r.error}</div>`
    : `<div style="font-size:12.5px;line-height:2;margin-top:6px">
      <div style="color:${r.applied?'var(--green)':'var(--ink)'};font-weight:600">${r.applied ? `وارد شد${r.backup ? ' — بکاپ قبل از ورود: '+r.backup : ''}` : 'نتیجهٔ بررسی (چیزی ثبت نشد):'}</div>
      <ul style="margin:4px 18px 8px">${list(r.created, 'تازه')}${list(r.matched, 'از قبل در DENTIK بود (دوباره ساخته نشد؛ فقط جاهای خالی‌اش پر شد)')}</ul>
      ${src ? `<div class="fin-dim cur-keep">جمع بدهکار سندها: ${fmtNum(src.debit_rial)} ریال (${fmtNum(src.debit_toman)} تومان) · جمع فروش: ${fmtNum(src.sales_rial)} ریال · جمع خرید: ${fmtNum(src.purchases_rial)} ریال</div>` : ''}
      ${(r.warnings||[]).length ? `<div style="color:var(--amber, #b7791f);margin-top:6px">${r.warnings.map(w=>`<div>• ${w}</div>`).join('')}</div>` : ''}
      ${(r.possible_duplicates||[]).length ? `<div style="color:var(--red);margin-top:6px">${r.possible_duplicates.map(w=>`<div>• ${w}</div>`).join('')}</div>` : ''}</div>`;
  return `<div class="settings-h" style="margin-bottom:6px">ورود اطلاعات نرم‌افزار قبلی</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:10px">${L.imported ? `وارد شده است (${fmtNum(L.imported)} سند حسابداری).` : `فایل ${L.file || ''} آماده است. اول «بررسی» را بزنید: همه‌چیز آزمایشی اجرا و نتیجه نشان داده می‌شود ولی چیزی ذخیره نمی‌شود.`}</div>
    ${L.imported || !L.file ? '' : `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <button class="btn secondary" ${busy?'disabled':''} onclick="legacyImportRun(false)">${busy==='legacyCheck' ? 'در حال بررسی…' : 'بررسی'}</button>
      <button class="btn" ${busy || !r || r.error || r.applied ? 'disabled style="opacity:.45;cursor:default"' : ''} onclick="legacyImportRun(true)">${busy==='legacy' ? 'در حال ورود…' : 'بکاپ و ورود اطلاعات'}</button></div>`}
    ${out}<div style="height:22px"></div>`;
}
/* ورود فرصت‌ها از دیدار (api/didar.php): همان روش «بررسی» و بعد «بکاپ و ورود» */
const DIDAR_LABELS = { persons:'شخص تازه (لید، یا مشتری اگر در دیدار خرید موفق داشته)', persons_by_mobile:'شخص که با موبایل در DENTIK پیدا شد (نام و مشخصاتش همان ماند)',
  opportunities_open:'فرصت باز', opportunities_won:'فرصت موفق', opportunities_lost:'فرصت ازدست‌رفته', actions:'اقدام (تماس، پیام، هپی‌کال، …)', actions_open:'اقدام انجام‌نشدهٔ پیش رو',
  notes:'یادداشت', person_notes_from_activities:'اقدامِ بدون معامله که یادداشت شخص شد', happy_calls:'هپی‌کال بعدی (۶ ماه بعد از خرید)', lost_reasons:'دلیل ازدست‌رفتن تازه', channels:'شیوهٔ آشنایی تازه' };
async function didarImportRun(apply){
  if(state.dbBusy) return;
  if(apply && !await dkConfirm('فرصت‌های دیدار وارد شوند؟ اول بکاپ کامل گرفته می‌شود و فقط ردیف تازه اضافه می‌شود.')) return;
  state.dbBusy = apply ? 'didar' : 'didarCheck'; state.didarReport = null; render();
  try{ state.didarReport = await api('didar_import', {method:'POST', body:{ mode: apply ? 'apply' : 'check' }}); }
  catch(e){ state.didarReport = { error:e.message }; }
  state.dbBusy = null; await loadDbStatus();
}
function didarImportHtml(){
  const L = DB_STATUS.didar; if(!L || (!L.file && !L.imported && !state.didarReport)) return '';
  const busy = state.dbBusy, r = state.didarReport;
  const list = o => Object.entries(o||{}).map(([k, v])=>`<li>${fmtNum(v)} ${DIDAR_LABELS[k]||k}</li>`).join('');
  const out = !r ? '' : r.error ? `<div style="color:var(--red);font-size:12.5px;line-height:2">${r.error}</div>`
    : `<div style="font-size:12.5px;line-height:2;margin-top:6px">
      <div style="color:${r.applied?'var(--green)':'var(--ink)'};font-weight:600">${r.applied ? `وارد شد${r.backup ? ' — بکاپ قبل از ورود: '+r.backup : ''}` : 'نتیجهٔ بررسی (چیزی ثبت نشد):'}</div>
      <ul style="margin:4px 18px 8px">${list(r.matched)}${list(r.created)}</ul>
      ${(r.warnings||[]).length ? `<div style="color:var(--amber, #b7791f);margin-top:6px">${r.warnings.slice(0, 30).map(w=>`<div>• ${w}</div>`).join('')}${r.warnings.length>30 ? `<div>… و ${fmtNum(r.warnings.length-30)} مورد دیگر</div>` : ''}</div>` : ''}</div>`;
  const c = L.counts || {};
  return `<div class="settings-h" style="margin-bottom:6px">ورود فرصت‌ها از دیدار</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:10px">${L.imported ? `وارد شده است (${fmtNum(L.imported)} فرصت).` : `فایل‌های دیدار آماده است (${fmtNum(c.persons||0)} شخص، ${fmtNum(c.deals||0)} معامله، ${fmtNum(c.activities||0)} فعالیت، ${fmtNum(c.notes||0)} یادداشت). اول «بررسی» را بزنید: همه‌چیز آزمایشی اجرا و نتیجه نشان داده می‌شود ولی چیزی ذخیره نمی‌شود.`}</div>
    ${L.imported || !L.file ? '' : `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <button class="btn secondary" ${busy?'disabled':''} onclick="didarImportRun(false)">${busy==='didarCheck' ? 'در حال بررسی…' : 'بررسی'}</button>
      <button class="btn" ${busy || !r || r.error || r.applied ? 'disabled style="opacity:.45;cursor:default"' : ''} onclick="didarImportRun(true)">${busy==='didar' ? 'در حال ورود…' : 'بکاپ و ورود فرصت‌ها'}</button></div>`}
    ${out}<div style="height:22px"></div>`;
}
/* ورود فاکتورها و دریافت‌های دیدار (۱۳۹۸ تا شروع دفاتر حسابداری؛ api/didar.php): «بررسی» و بعد «بکاپ و ورود»، گزارش سال به سال */
const DS_KEYS = [['sales_imported','فاکتور وارد شد'],['sales_amount','مبلغ فاکتورها (تومان)'],['sales_already','فاکتوری که DENTIK داشت'],['sales_in_books','فاکتور دورهٔ دفاتر (از نرم‌افزار حسابداری آمده)'],
  ['receipts_imported','دریافت وارد شد'],['receipts_amount','مبلغ دریافت‌ها (تومان)'],['receipts_already','دریافتی که DENTIK داشت'],['receipts_in_books','دریافت دورهٔ دفاتر'],['receipts_zero','دریافت بی‌مبلغ']];
async function didarSalesRun(apply){
  if(state.dbBusy) return;
  if(apply && !await dkConfirm('فاکتورها و دریافت‌های دیدار وارد شوند؟ اول بکاپ کامل گرفته می‌شود و فقط ردیف تازه اضافه می‌شود.')) return;
  state.dbBusy = apply ? 'dsales' : 'dsalesCheck'; state.dsReport = null; render();
  try{ state.dsReport = await api('didar_sales_import', {method:'POST', body:{ mode: apply ? 'apply' : 'check' }}); }
  catch(e){ state.dsReport = { error:e.message }; }
  state.dbBusy = null; await loadDbStatus();
}
/* تطبیق سند به سند فایل دیدار با DENTIK (فقط می‌خواند) */
const DV_KEYS = [['file_sales','فاکتور در فایل'],['sales_ok','فاکتور درست'],['sales_already','از قبل در DENTIK'],['sales_bad','مغایرت'],['sales_missing','جاافتاده'],['file_sales_amount','مبلغ فایل'],['db_sales_amount','مبلغ DENTIK'],
  ['file_receipts','دریافت در فایل'],['receipts_ok','دریافت درست'],['receipts_already','از قبل'],['receipts_bad','مغایرت'],['receipts_missing','جاافتاده'],['file_receipts_amount','مبلغ فایل'],['db_receipts_amount','مبلغ DENTIK']];
async function didarSalesVerify(){
  if(state.dbBusy) return; state.dbBusy = 'dverify'; state.dvReport = null; render();
  try{ state.dvReport = await api('didar_sales_verify'); }catch(e){ state.dvReport = { error:e.message }; }
  state.dbBusy = null; render();
}
function didarVerifyHtml(){
  const r = state.dvReport; if(!r) return '';
  if(r.error) return `<div style="color:var(--red);font-size:12.5px">${mkEsc(r.error)}</div>`;
  const ys = Object.keys(r.years||{}), tot = k => ys.reduce((s, y)=>s + (r.years[y][k]||0), 0);
  const bad = tot('sales_bad') + tot('sales_missing') + tot('receipts_bad') + tot('receipts_missing');
  const cell = (y, k) => { const v = y ? r.years[y][k] : tot(k); return `<td class="pm-c num" style="${/bad|missing/.test(k) && v ? 'color:var(--red);font-weight:700' : ''}">${v ? fmtNum(v) : '—'}</td>`; };
  const list = (t, L) => L && L.length ? `<div style="margin-top:6px"><b>${t}:</b>${L.map(x=>`<div class="num">• ${mkEsc(x)}</div>`).join('')}</div>` : '';
  return `<div style="font-size:12.5px;line-height:2;margin-top:8px">
    <div style="font-weight:700;color:${bad ? 'var(--red)' : 'var(--green)'}">${bad ? `${fmtNum(bad)} سند مغایرت یا جاافتاده دارد — فهرست پایین` : 'همهٔ اسناد فایل دیدار، سند به سند با DENTIK یکی است (تاریخ، شخص، تعداد ردیف و مبلغ).'}</div>
    <div class="pm-wrap"><table class="pm-table" style="margin:6px 0"><thead><tr><th class="pm-name">سال</th>${DV_KEYS.map(([, l])=>`<th>${l}</th>`).join('')}</tr></thead>
      <tbody>${ys.map(y=>`<tr><td class="pm-name num">${faDigits(y)}</td>${DV_KEYS.map(([k])=>cell(y, k)).join('')}</tr>`).join('')}<tr style="font-weight:800"><td class="pm-name">جمع</td>${DV_KEYS.map(([k])=>cell(null, k)).join('')}</tr></tbody></table></div>
    ${list('فاکتورهای با مغایرت', r.sales_bad)}${list('فاکتورهای جاافتاده', r.sales_missing)}${list('دریافت‌های با مغایرت', r.receipts_bad)}${list('دریافت‌های جاافتاده', r.receipts_missing)}
    <div class="fin-dim">«از قبل در DENTIK» = همان سند (همان شخص و مبلغ، با فاصلهٔ کمتر از ۱۵ روز) که از نرم‌افزار حسابداری آمده بود و دوباره وارد نشد. مبلغ‌ها به تومان‌اند (فایل دیدار به ریال است و ÷۱۰ شده).</div></div>`;
}
/* تکمیل اطلاعات مشتریان از دیدار: فقط خانه‌های خالی پر می‌شود؛ فاکتورها و دریافت‌های دیدار با «شماره مشتری» روی همان شخص می‌روند */
const DC_LABELS = { birth:'تاریخ تولد', national_id:'کد ملی', address:'آدرس', city:'شهر', phone:'موبایل', channel:'نحوهٔ آشنایی', company:'شرکت', customer_since:'تاریخ مشتری شدن', owner:'مسئول', note:'یادداشت (تلفن، کد پستی، ایمیل، توضیح)', new_channels:'شیوهٔ آشنایی تازه' };
async function didarCustRun(apply){
  if(state.dbBusy) return;
  if(apply && !await dkConfirm('اطلاعات مشتریان دیدار ثبت شود؟ اول بکاپ کامل گرفته می‌شود؛ فقط خانه‌های خالی پر می‌شود.')) return;
  state.dbBusy = apply ? 'dcust' : 'dcustCheck'; state.dcReport = null; render();
  try{ state.dcReport = await api('didar_customers_import', {method:'POST', body:{ mode: apply ? 'apply' : 'check' }}); }catch(e){ state.dcReport = { error:e.message }; }
  state.dbBusy = null; await loadDbStatus();
}
function didarCustHtml(){
  const L = DB_STATUS.didarCust; if(!L || (!L.file && !state.dcReport)) return '';
  const busy = state.dbBusy, r = state.dcReport, m = L.meta || {};
  const out = !r ? '' : r.error ? `<div style="color:var(--red);font-size:12.5px">${mkEsc(r.error)}</div>` : `<div style="font-size:12.5px;line-height:2;margin-top:6px">
    <div style="color:${r.applied?'var(--green)':'var(--ink)'};font-weight:600">${r.applied ? `ثبت شد${r.backup ? ' — بکاپ قبل از ثبت: '+r.backup : ''}` : 'نتیجهٔ بررسی (چیزی ثبت نشد):'}</div>
    <ul style="margin:4px 18px 8px"><li>${fmtNum(r.by_mobile)} مشتری با موبایل و ${fmtNum(r.by_name)} با نام پیدا شد؛ ${fmtNum(r.created)} مشتری تازه</li>
      ${Object.entries(r.filled||{}).map(([k, v])=>`<li>${fmtNum(v)} ${DC_LABELS[k]||k}${k==='note'||k==='new_channels' ? '' : ' پر شد'}</li>`).join('')}
      <li>${fmtNum(r.sales_relinked)} فاکتور و ${fmtNum(r.receipts_relinked)} دریافتِ دیدار روی مشتریِ درست (با شماره مشتری) رفت</li></ul>
    ${(r.warnings||[]).map(w=>`<div style="color:var(--amber, #b7791f)">• ${mkEsc(w)}</div>`).join('')}</div>`;
  return `<div class="settings-h" style="margin-bottom:6px">تکمیل اطلاعات مشتریان از دیدار</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:10px">فایل ${fmtNum(m.customers||0)} مشتری دیدار آماده است. هر مشتری با موبایل (وگرنه نام) پیدا و فقط خانه‌های خالی‌اش پر می‌شود؛ هیچ اطلاعات موجودی عوض یا پاک نمی‌شود. اول «بررسی» را بزنید.</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <button class="btn secondary" ${busy?'disabled':''} onclick="didarCustRun(false)">${busy==='dcustCheck' ? 'در حال بررسی…' : 'بررسی'}</button>
      <button class="btn" ${busy || !r || r.error || r.applied ? 'disabled style="opacity:.45;cursor:default"' : ''} onclick="didarCustRun(true)">${busy==='dcust' ? 'در حال ثبت…' : 'بکاپ و ثبت اطلاعات مشتریان'}</button></div>
    ${out}<div style="height:22px"></div>`;
}
function didarSalesHtml(){
  const L = DB_STATUS.didarSales; if(!L || (!L.file && !L.imported && !state.dsReport)) return '';
  const busy = state.dbBusy, r = state.dsReport, c = (L.meta||{}).counts || {};
  const years = r && r.years ? Object.keys(r.years) : [];
  const table = years.length ? `<div class="pm-wrap"><table class="pm-table" style="margin:6px 0"><thead><tr><th class="pm-name">سال</th>${DS_KEYS.map(([, l])=>`<th>${l}</th>`).join('')}</tr></thead>
    <tbody>${years.map(y=>`<tr><td class="pm-name num">${faDigits(y)}</td>${DS_KEYS.map(([k])=>`<td class="pm-c num">${r.years[y][k] ? fmtNum(r.years[y][k]) : '—'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '';
  const owners = r && r.owners_unmatched ? Object.entries(r.owners_unmatched) : [];
  const out = !r ? '' : r.error ? `<div style="color:var(--red);font-size:12.5px;line-height:2">${r.error}</div>`
    : `<div style="font-size:12.5px;line-height:2;margin-top:6px">
      <div style="color:${r.applied?'var(--green)':'var(--ink)'};font-weight:600">${r.applied ? `وارد شد${r.backup ? ' — بکاپ قبل از ورود: '+r.backup : ''}` : 'نتیجهٔ بررسی (چیزی ثبت نشد):'}</div>
      ${table}
      <ul style="margin:4px 18px 8px"><li>شروع دفاتر حسابداری: ${faDigits(String(r.cut).replace(/(\d{4})(\d\d)(\d\d)/, '$1/$2/$3'))} — اسناد دیدار تا همین روز وارد می‌شوند؛ بعد از آن از نرم‌افزار حسابداری آمده‌اند</li>
        <li>${fmtNum(r.persons_matched)} سند با شخص موجود (با نام) — ${fmtNum(r.persons_created)} شخص تازه ساخته شد</li>
        <li>${fmtNum(r.products_matched_lines)} ردیف با کالا/خدمت DENTIK — ${fmtNum(r.products_text_lines)} ردیف با نام همان کالا در دیدار (کالایی که دیگر در فهرست نیست)</li>
        ${owners.length ? `<li>کارشناس‌هایی که کاربر DENTIK نیستند (نامشان در توضیحات فاکتور آمد): ${owners.map(([n, k])=>`${mkEsc(n)} (${fmtNum(k)})`).join('، ')}</li>` : ''}</ul>
      ${(r.not_in_dentik||[]).length ? `<div style="color:var(--amber, #b7791f)"><b>فاکتورهای دیدار در دورهٔ دفاتر که در DENTIK (نرم‌افزار حسابداری) پیدا نشد — وارد نشدند، بررسی کنید:</b>${r.not_in_dentik.map(w=>`<div>• ${mkEsc(w)}</div>`).join('')}</div>` : ''}
      ${(r.warnings||[]).length ? `<div style="color:var(--amber, #b7791f);margin-top:6px">${r.warnings.map(w=>`<div>• ${mkEsc(w)}</div>`).join('')}</div>` : ''}</div>`;
  return `<div class="settings-h" style="margin-bottom:6px">ورود فاکتورها و دریافت‌های دیدار</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:10px">${L.imported ? `وارد شده است (${fmtNum(L.imported)} فاکتور).` : `فایل‌ها آماده است (${fmtNum(c.sales||0)} فاکتور، ${fmtNum(c.receipts||0)} دریافت). سابقهٔ پیش از دفاتر حسابداری به‌صورت «سند قبلی» وارد می‌شود: در فهرست‌ها، پروندهٔ مشتری و گزارش‌های فروش دیده می‌شود ولی سند حسابداری نمی‌سازد، موجودی انبار را تغییر نمی‌دهد و به حساب‌های بانک و صندوق نمی‌خورد. اول «بررسی» را بزنید.`}</div>
    ${L.imported && L.file ? `<div style="margin-bottom:10px"><button class="btn secondary" ${busy?'disabled':''} onclick="didarSalesVerify()">${busy==='dverify' ? 'در حال تطبیق…' : 'تطبیق سند به سند با فایل دیدار'}</button>${didarVerifyHtml()}</div>` : ''}
    ${L.imported || !L.file ? '' : `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px">
      <button class="btn secondary" ${busy?'disabled':''} onclick="didarSalesRun(false)">${busy==='dsalesCheck' ? 'در حال بررسی…' : 'بررسی'}</button>
      <button class="btn" ${busy || !r || r.error || r.applied ? 'disabled style="opacity:.45;cursor:default"' : ''} onclick="didarSalesRun(true)">${busy==='dsales' ? 'در حال ورود…' : 'بکاپ و ورود فاکتورها و دریافت‌ها'}</button></div>`}
    ${out}<div style="height:22px"></div>`;
}
function settingsDatabaseHtml(){
  if(!DB_STATUS){ loadDbStatus(); return `<div class="card card-pad" style="color:var(--ink-faint)">در حال خواندن وضعیت دیتابیس…</div>`; }
  if(DB_STATUS.error) return `<div class="card card-pad" style="color:var(--red)">${DB_STATUS.error}</div>`;
  const pending = DB_STATUS.pending||0, busy = state.dbBusy, res = state.dbResult;
  const rows = (DB_STATUS.migrations||[]).map(m=>`<tr>
      <td class="num" style="padding:8px 10px">${faDigits(m.version)}</td><td style="padding:8px 10px">${m.name}</td>
      <td style="padding:8px 10px">${m.applied ? `<span class="status green"><span class="dot"></span>اعمال‌شده</span> <span class="num" style="color:var(--ink-faint);font-size:11.5px">${faDigits(m.appliedAt||'')}</span>` : `<span class="status amber"><span class="dot"></span>در انتظار</span>`}
        ${m.changed ? `<span class="status red" title="این فایل بعد از اجرا تغییر کرده است"><span class="dot"></span>فایل تغییر کرده</span>` : ''}</td></tr>`).join('');
  const backups = (DB_STATUS.backups||[]).map(b=>`<tr><td class="num" style="padding:8px 10px;direction:ltr;text-align:right">${b.file}</td><td class="num" style="padding:8px 10px">${faDigits(b.at)}</td><td class="num" style="padding:8px 10px">${dbSizeLabel(b.bytes)}</td><td style="padding:8px 10px;white-space:nowrap"><a class="db-link" href="${dbDownloadUrl(b.file)}" download onclick="dbMarkDownloaded('${b.file}')">دانلود</a> · <a class="db-link" onclick="dbVerify('${b.file}')">بررسی سلامت</a>${OFFSITE && OFFSITE.cfg && OFFSITE.cfg.host ? ` · <a class="db-link" onclick="dbOffsiteSend('${b.file}')">ارسال به بیرون</a>` : ''}</td></tr>
    ${state.dbVerify && state.dbVerify.file===b.file ? `<tr><td colspan="4" style="padding:0 10px 10px">${dbVerifyHtml(state.dbVerify)}</td></tr>` : ''}`).join('');
  return `<div class="card card-pad" style="max-width:820px">
    <div class="settings-h" style="margin-bottom:6px">به‌روزرسانی دیتابیس</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:14px">هر به‌روزرسانی اول یک بکاپ کامل می‌گیرد و فقط تغییرهای «اضافه‌کردنی» (جدول، ستون یا ردیف تازه) را اجرا می‌کند. دستورهای حذف یا تغییر داده پیش از اجرا رد می‌شوند و بعد از اجرا تعداد ردیف همهٔ جدول‌ها با قبل مقایسه می‌شود.</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px">
      <button class="btn" ${pending&&!busy?'':'disabled style="opacity:.45;cursor:default"'} onclick="dbRunMigrate()">${busy==='migrate' ? 'در حال به‌روزرسانی…' : pending ? `بکاپ و اعمال ${fmtNum(pending)} تغییر` : 'تغییری در انتظار نیست'}</button>
      <button class="btn secondary" ${busy?'disabled style="opacity:.45;cursor:default"':''} onclick="dbRunBackup()">${busy==='backup' ? 'در حال بکاپ…' : 'بکاپ همین حالا'}</button>
    </div>
    ${res ? `<div style="font-size:12.5px;line-height:2;margin-bottom:14px;color:${res.ok?'var(--green)':'var(--red)'}">${res.text}</div>` : ''}
    <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:22px"><thead><tr style="color:var(--ink-soft);text-align:right"><th style="padding:8px 10px">شماره</th><th style="padding:8px 10px">تغییر</th><th style="padding:8px 10px">وضعیت</th></tr></thead><tbody>${rows || '<tr><td colspan="3" style="padding:10px;color:var(--ink-faint)">فایل تغییری پیدا نشد</td></tr>'}</tbody></table>
    ${sarabiHtml()}${legacyImportHtml()}${didarImportHtml()}${didarSalesHtml()}${didarCustHtml()}
    <div class="settings-h" style="margin-bottom:6px">بکاپ‌ها</div>
    <div style="font-size:12.5px;color:var(--ink-soft);line-height:2;margin-bottom:8px">بکاپ‌ها بیرون از public_html (پوشهٔ backups در هاست) نگه داشته می‌شوند و از اینترنت در دسترس نیستند. ${fmtNum(10)} بکاپ آخر نگه داشته می‌شود.</div>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr style="color:var(--ink-soft);text-align:right"><th style="padding:8px 10px">فایل</th><th style="padding:8px 10px">زمان</th><th style="padding:8px 10px">حجم</th><th style="padding:8px 10px"></th></tr></thead><tbody>${backups || '<tr><td colspan="3" style="padding:10px;color:var(--ink-faint)">هنوز بکاپی گرفته نشده</td></tr>'}</tbody></table>
    ${dbOffsiteHtml()}
  </div>`;
}
/* ---- گزارش فعالیت کاربران (Audit Log) ---- */
let AUDIT_LOG = [];
/* تبدیل تاریخ شمسی به میلادی (برای فیلتر سمت سرور که تاریخ میلادی ذخیره دارد) */
function j2g(jy,jm,jd){
  jy += 1595;
  let days = -355668 + 365*jy + Math.floor(jy/33)*8 + Math.floor(((jy%33)+3)/4) + jd + (jm<7 ? (jm-1)*31 : (jm-7)*30+186);
  let gy = 400*Math.floor(days/146097); days %= 146097;
  if(days > 36524){ gy += 100*Math.floor(--days/36524); days %= 36524; if(days >= 365) days++; }
  gy += 4*Math.floor(days/1461); days %= 1461;
  if(days > 365){ gy += Math.floor((days-1)/365); days = (days-1)%365; }
  let gd = days+1;
  const sal = [31, ((gy%4===0 && gy%100!==0) || gy%400===0) ? 29 : 28, 31,30,31,30,31,31,30,31,30,31];
  let gm = 0; while(gm<12 && gd>sal[gm]){ gd -= sal[gm]; gm++; }
  return [gy, gm+1, gd];
}
function persianYmdToIso(d){
  if(!d) return '';
  const [gy,gm,gd] = j2g(parseFa(d.year), MONTHS.indexOf(d.month)+1, parseFa(d.day)||1);
  return `${gy}-${String(gm).padStart(2,'0')}-${String(gd).padStart(2,'0')}`;
}
/* زمان ثبت‌شدهٔ سرور (میلادی) ← «۱۴۰۵/۰۷/۱۳» + «۱۴:۲۲» */
function isoToFaDateTime(str){
  const m = String(str||'').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2}))?/);
  if(!m) return { date:faDigits(str||''), time:'' };
  let date = '';
  try{ date = new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arabext', {year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(+m[1], +m[2]-1, +m[3], 12)); }
  catch(e){ date = faDigits(`${m[1]}/${m[2]}/${m[3]}`); }
  return { date: faDigits(date.replace(/[\u200e\u200f]/g,'')), time: m[4]? faDigits(`${m[4]}:${m[5]}`) : '' };
}
function auditRangeFor(mode){
  const today = getCurrentPersianYMD(), to = persianYmdToIso(today);
  if(mode==='today') return {from:to, to};
  if(mode==='month') return {from:persianYmdToIso({year:today.year, month:today.month, day:'۱'}), to};
  if(mode==='year') return {from:persianYmdToIso({year:today.year, month:MONTHS[0], day:'۱'}), to};
  return {from:'', to:''};
}
async function loadAuditLog(){
  const mode = state.auditFilterMode || 'today';
  const range = mode==='custom' ? {from:state.auditCustomFrom||'', to:state.auditCustomTo||''} : auditRangeFor(mode);
  const params = new URLSearchParams({action:'audit_log_list'});
  if(range.from) params.set('from', range.from);
  if(range.to) params.set('to', range.to);
  if(state.auditFilterUser && state.auditFilterUser!=='all') params.set('userId', state.auditFilterUser);
  try{
    const res = await fetch(API_BASE + '?' + params.toString(), {credentials:'include'});
    const data = await res.json();
    AUDIT_LOG = Array.isArray(data) ? data : [];
  }catch(e){ AUDIT_LOG = []; showToast('خطا در دریافت تاریخچه'); }
  render();
}
function setAuditFilterMode(m){ state.auditFilterMode = m; state.auditPage = 1; loadAuditLog(); }
function setAuditFilterUser(v){ state.auditFilterUser = v; state.auditPage = 1; loadAuditLog(); }
const AUDIT_ENTITY_NAV = {
  meeting_actions:'meetingActionsAdmin', customers:'customers', sales:'sales', users:'users', roles:'roles',
  business_units:'businessUnits', mkt_channels:'mktChannelsAdmin', ad_types:'adTypesSettings', activities:'activities',
  campaigns:'campaigns', meetings:'meetings', mkt_ads:'ads', ads:'ads', products:'products',
  okr_objectives:'okr', okr_key_results:'okr', activity_logs:'activities', meeting_action_logs:'meetingActionsAdmin',
};
function auditRowNavPage(action){
  for(const suffix of ['_save','_delete','_toggle_active','_reorder','_upload']){
    if(action.endsWith(suffix)) return AUDIT_ENTITY_NAV[action.slice(0, -suffix.length)] || null;
  }
  return null;
}
function openAuditRowTarget(logId){
  const l = AUDIT_LOG.find(x=>x.id===logId);
  if(!l) return;
  const page = auditRowNavPage(l.action);
  if(!page) return;
  nav(page);
  if(page==='activities' && l.entity_label){
    const procTitle = l.entity_label.split(' — ')[0];
    setTimeout(()=>{
      const proc = ACTIVITIES.find(a=>!a.parentId && a.title===procTitle);
      if(proc){ state.actExpandedId = proc.id; render(); }
    }, 600);
  }
}
function setAuditCustomRange(from, to){
  state.auditCustomFrom = from ? persianYmdToIso(from) : '';
  state.auditCustomTo = to ? persianYmdToIso(to) : '';
  state.auditPage = 1;
  loadAuditLog();
}
function settingsActivityAuditHtml(){
  const mode = state.auditFilterMode || 'today';
  if(!state.auditLogInited){ state.auditLogInited = true; loadAuditLog(); }
  const modes = [['today','امروز'],['month','ماه جاری'],['year','سال جاری'],['custom','بازهٔ خاص']];
  const when = l => isoToFaDateTime(l.created_at);
  const cols = [
    { id:'user', label:'کاربر', strong:true, filter:true, sort:l=>l.user_name||'', text:l=>l.user_name||'', cell:l=>l.user_name||'—' },
    { id:'action', label:'رویداد', align:'right', filter:true, sort:l=>l.label||l.action, text:l=>l.label||l.action, cell:l=>l.label||l.action },
    { id:'entity', label:'مورد', align:'right', keepDigits:true, text:l=>l.entity_label||'', cell:l=>l.entity_label||'—' },
    { id:'changes', label:'تغییرات', align:'right', keepDigits:true, text:l=>histAuditChanges(l).replace(/<[^>]*>/g, ' '), cell:l=>histAuditChanges(l) || '<span class="fin-dim">—</span>' },
    { id:'when', label:'زمان', sort:l=>l.created_at||'', text:l=>`${when(l).date} ${when(l).time||''}`, cell:l=>{ const t = when(l); return `<span class="num">${t.date}</span>${t.time ? ` <span class="fin-dim num">${t.time}</span>` : ''}`; } },
  ];
  return { tools:`
      <div class="inv-mode fin-budmode">${modes.map(([k,l])=>`<button type="button" class="${mode===k?'on':''}" onclick="setAuditFilterMode('${k}')">${l}</button>`).join('')}</div>
      ${pgSelectHtml('auditUser', [['all','همهٔ کاربران'], ...APP_USERS.map(u=>[String(u.id), u.fullName])], state.auditFilterUser||'all', "setAuditFilterUser('%V%')")}
      ${mode==='custom' ? dateFilterDropdownHtml('audit', Object.assign({ onPick:(from,to)=>setAuditCustomRange(from,to) }, state.auditRangeMode ? {} : { label:'انتخاب بازه' })) : ''}
      ${dtToolsHtml('audit', cols)}`, body:
    dentikTable('audit', { cols, list:AUDIT_LOG, emptyText:'فعالیتی برای این فیلتر یافت نشد', rowClick:l=>auditRowNavPage(l.action) ? `openAuditRowTarget(${l.id})` : '' }) };
}
async function doLogin(){
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  state.loginError = '';
  try{ afterLogin(await api('login', {method:'POST', body:{username, password}})); }
  catch(e){ state.loginError = e.message || 'ورود ناموفق بود'; render(); }
}
async function afterLogin(user){
  state.authUser = user; state.loginOtp = null;
  state.page = landingPage();
  /* بعد از ورود صفحه همان لحظه می‌آید و فهرست‌ها پشت صحنه می‌رسند */
  render();
  await Promise.all([loadChannelDataFromServer(), loadAds(), loadCustomers(), loadMktChannels(), loadChannelStats(), loadMktAds(), loadMeetings(), loadMeetingActions(), loadMeetingActionLogs(), loadUsersAndRoles(), loadBusinessUnits(), loadWarehouses()]);
  render();
  if(state.page==='myMeetingActions') maybeLoadDashboardData().then(render);
  loadTableSettings().then(render);
  setTimeout(dbDailyBackupCheck, 4000); setTimeout(birthdayAutoRun, 6000); setTimeout(siteBadgeLoop, 5000);
}
/* ورود با پیامک (0048): شماره ← کد ۵ رقمی (۲ دقیقه) ← ورود. فعلاً هر دو روش برای همه؛ با «فقط پیامک» ورود با رمز فقط برای مدیر سیستم می‌ماند */
let LOGIN_OPTS = null;
function loginOptions(){ if(LOGIN_OPTS===null){ LOGIN_OPTS = {}; api('login_options').then(o=>{ LOGIN_OPTS = o||{}; if(LOGIN_OPTS.smsOnly && LOGIN_OPTS.sms) state.loginMode = state.loginMode || 'sms'; render(); }).catch(()=>{}); } return LOGIN_OPTS; }
function setLoginMode(m){ state.loginMode = m; state.loginError = ''; state.loginOtp = null; render(); }
async function otpSend(){
  const mobile = (document.getElementById('login-mobile')||{}).value || (state.loginOtp||{}).mobile || '';
  state.loginError = '';
  try{ await api('otp_send', {method:'POST', body:{ mobile }}); state.loginOtp = { mobile, until: Date.now() + 60000 }; render(); setTimeout(()=>{ const c = document.getElementById('login-code'); if(c) c.focus(); }, 30); loginOtpTick(); }
  catch(e){ state.loginError = e.message || 'کد فرستاده نشد'; render(); }
}
function loginOtpTick(){ clearTimeout(window.__otpT); if(!state.loginOtp || state.authUser) return; const el = document.getElementById('otp-resend'); if(el) el.outerHTML = otpResendHtml(); if(Date.now() < state.loginOtp.until) window.__otpT = setTimeout(loginOtpTick, 1000); }
function otpResendHtml(){ const s = Math.max(0, Math.ceil(((state.loginOtp||{}).until - Date.now())/1000)); return s ? `<span id="otp-resend" class="login-dim">ارسال دوباره تا ${fmtNum(s)} ثانیهٔ دیگر</span>` : `<a id="otp-resend" class="login-link" onclick="otpSend()">ارسال دوبارهٔ کد</a>`; }
async function otpLogin(){
  const code = (document.getElementById('login-code')||{}).value || '';
  state.loginError = '';
  try{ afterLogin(await api('otp_login', {method:'POST', body:{ mobile: state.loginOtp.mobile, code }})); }
  catch(e){ state.loginError = e.message || 'ورود ناموفق بود'; render(); }
}
async function doLogout(){
  try{ await api('logout', {method:'POST'}); }catch(e){}
  state.authUser = null; if(typeof custCacheClear==='function') custCacheClear();
  render();
}
function pageLogin(){
  const O = loginOptions(), sms = !!O.sms, mode = sms && (state.loginMode==='sms' || (O.smsOnly && state.loginMode!=='pass')) ? 'sms' : 'pass', otp = state.loginOtp;
  const tabs = sms ? `<div class="seg2 login-seg"><button type="button" class="${mode==='pass'?'on':''}" onclick="setLoginMode('pass')">${O.smsOnly ? 'رمز (مدیر سیستم)' : 'با رمز'}</button><button type="button" class="${mode==='sms'?'on':''}" onclick="setLoginMode('sms')">با پیامک</button></div>` : '';
  const pass = `<div class="field" style="text-align:right"><label>شماره موبایل</label><input id="login-username" type="tel" inputmode="tel" autocomplete="username" placeholder="مثلاً ۰۹۱۲۱۲۳۴۵۶۷" style="text-align:left;direction:ltr" onkeydown="if(event.key==='Enter')doLogin()"/></div>
      <div class="field" style="text-align:right"><label>رمز عبور</label><input id="login-password" type="password" style="text-align:right" onkeydown="if(event.key==='Enter')doLogin()"/></div>
      <button class="btn" style="width:100%;margin-top:6px" onclick="doLogin()">ورود</button>`;
  const lineFa = O.line ? faDigits(O.line) : '';
  const smsHtml = !otp ? `<div class="field" style="text-align:right"><label>شماره موبایل</label><input id="login-mobile" type="tel" inputmode="tel" autocomplete="username" placeholder="مثلاً ۰۹۱۲۱۲۳۴۵۶۷" style="text-align:left;direction:ltr" onkeydown="if(event.key==='Enter')otpSend()"/></div>
      <button class="btn" style="width:100%;margin-top:6px" onclick="otpSend()">دریافت کد</button>`
    : `<div class="login-dim" style="margin-bottom:10px">کد به <b class="num" dir="ltr">${faDigits(otp.mobile)}</b> فرستاده شد. <a class="login-link" onclick="setLoginMode('sms')">تغییر شماره</a></div>
      <div class="field" style="text-align:right"><label>کد پیامک‌شده</label><input id="login-code" type="tel" inputmode="numeric" autocomplete="one-time-code" maxlength="5" placeholder="•••••" style="text-align:center;direction:ltr;letter-spacing:6px;font-size:18px" onkeydown="if(event.key==='Enter')otpLogin()" oninput="if(toLatinDigits(this.value).replace(/\\D/g,'').length===5)otpLogin()"/></div>
      <button class="btn" style="width:100%;margin-top:6px" onclick="otpLogin()">ورود</button>
      <div style="margin-top:10px;text-align:center">${otpResendHtml()}</div>
      ${lineFa ? `<div class="login-note">پیامک نرسید؟ عدد <b>۱۲</b> را به شمارهٔ <b class="num" dir="ltr">${lineFa}</b> پیامک کنید و دوباره کد بگیرید.</div>` : ''}`;
  return `
  <div class="login-page" style="width:100%;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#FBFBFB">
    <div class="login-card">
      <img src="dentik.png" alt="dentik" style="height:69px;margin:0 auto 20px;display:block"/>
      ${tabs}
      ${state.loginError? `<div style="background:var(--red-bg);color:var(--red);padding:10px;border-radius:4px;font-size:12.5px;margin-bottom:14px;text-align:center">${state.loginError}</div>` : ''}
      ${mode==='sms' ? smsHtml : pass}
    </div>
  </div>`;
}

function fmtNum(n){ return Math.round(n||0).toLocaleString('fa-IR'); }
function rate(a,b){ return b>0 ? Math.round((a/b)*10000)/100 : 0; }
function fmtPct(n){ return (n||0).toLocaleString('fa-IR',{maximumFractionDigits:2})+'٪'; }
function faDigits(str){ str = String(str); return /[0-9]/.test(str) ? str.replace(/[0-9]/g, d=>'۰۱۲۳۴۵۶۷۸۹'[d]) : str; }
const PARSEFA_MAP = {'۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'};
function parseFa(str){
  /* مسیر سریع: عدد صحیح یا رشتهٔ فقط‌رقمِ انگلیسی (بیشتر فراخوانی‌ها)؛ بقیه مثل قبل */
  if(typeof str==='number' && Number.isInteger(str) && str>=0) return str;
  if(typeof str==='string' && str.length < 10 && /^[0-9]+$/.test(str)) return parseInt(str, 10);
  if(typeof str==='string' && str.length < 14 && PARSEFA_CACHE){ const c = PARSEFA_CACHE.get(str); if(c!==undefined) return c; const v = parseFaSlow(str); if(PARSEFA_CACHE.size < 20000) PARSEFA_CACHE.set(str, v); return v; }
  return parseFaSlow(str); }
var PARSEFA_CACHE = new Map();
function parseFaSlow(str){ const latin = String(str||'').replace(/[۰-۹]/g, d=>PARSEFA_MAP[d]).replace(/[^\d]/g,''); return latin ? parseInt(latin, 10) : 0; }
function chanMonth(channel, year, month){
  const base = (CHANNEL_DATA[channel][year] && CHANNEL_DATA[channel][year][month]) || {visitors:0,leads:0,salesCount:0,salesAmount:0};
  return { visitors:base.visitors||0, leads:base.leads||0, salesCount:base.salesCount||0, salesAmount:base.salesAmount||0, adSpend: adsSumFor(channel, year, month) };
}
function adsSumFor(channel, year, month){
  return ADS.filter(a=> a.channel===channel && a.year===year && a.month===month).reduce((s,a)=> s+(a.cost||0), 0);
}
function monthAgg(year, month){
  const t = {leads:0, customers:0, amount:0, adSpend:0, visitors:0};
  CHANNELS.forEach(ch=>{
    const d = chanMonth(ch, year, month);
    t.leads += d.leads; t.customers += d.salesCount; t.amount += d.salesAmount; t.adSpend += (d.adSpend||0); t.visitors += (d.visitors||0);
  });
  return t;
}
function yearTotals(year){
  const t = {leads:0, customers:0, amount:0, adSpend:0, visitors:0};
  MONTHS.forEach(m=>{ const a=monthAgg(year,m); t.leads+=a.leads; t.customers+=a.customers; t.amount+=a.amount; t.adSpend+=a.adSpend; t.visitors+=a.visitors; });
  return t;
}
function channelYearTotals(channel, year){
  const t = {visitors:0, adSpend:0, leads:0, salesCount:0, salesAmount:0};
  MONTHS.forEach(m=>{ const d=chanMonth(channel,year,m); t.visitors+=d.visitors; t.adSpend+=d.adSpend; t.leads+=d.leads; t.salesCount+=d.salesCount; t.salesAmount+=d.salesAmount; });
  return t;
}


/* نام کاربری = شمارهٔ موبایل: تبدیل خودکار از پروندهٔ کارمندی (بقیه دستی در فرم کاربر) */
async function usersMobileFill(){
  if(!await dkConfirm('نام کاربری کاربرانی که هنوز موبایل نیست، با شمارهٔ موبایل پروندهٔ کارمندی‌شان عوض شود؟ از این به بعد با همان شماره وارد می‌شوند (رمزها عوض نمی‌شود).')) return;
  try{ const r = await api('users_mobile_fill', {method:'POST', body:{}}); await loadUsersAndRoles();
    alert(`${fmtNum(r.done.length)} کاربر تبدیل شد${r.done.length ? ':\n' + r.done.join('\n') : ''}${r.left.length ? `\n\nموبایل پیدا نشد (در فرم هر کاربر دستی بزنید):\n${r.left.join('\n')}` : ''}`); render(); }
  catch(e){ alert(e.message || 'خطا'); }
}
