/* ======================= CRM › اقدام و یادداشت؛ منوی «ارتباطات» (سایت، پیامک) =======================
   اقدام: همهٔ اقدام‌های فرصت‌ها (تماس، پیام، پیگیری، هپی کال، …) — انجام‌نشده‌ها همیشه، انجام‌شده‌ها با سررسید در بازهٔ انتخابی.
   یادداشت: یادداشت‌های فرصت‌ها و اشخاص در بازهٔ تاریخ ثبت. باز کردن هر ردیف همان فرم اقدام یا فرصت/شخص است. */
let CRMX = { ints:null, intsKey:'', intsBusy:false, notes:null, notesKey:'', notesBusy:false };
function crmPeriod(){
  if(!state.crmRangeMode){ const t = getCurrentPersianYMD(); state.crmRangeMode = 'year'; state.crmDateFrom = { year:t.year, month:MONTHS[0], day:'۱' }; state.crmDateTo = { year:t.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11])) }; }
  const f = state.crmDateFrom, t = state.crmDateTo;
  return { a: f ? finKey(f.year, f.month, f.day) : 0, b: t ? finKey(t.year, t.month, t.day) : 99999999, f, t };
}
const crmIso = d => { if(!d) return ''; const [gy, gm, gd] = j2g(parseFa(d.year), MONTHS.indexOf(d.month)+1, parseFa(d.day)); return `${gy}-${String(gm).padStart(2,'0')}-${String(gd).padStart(2,'0')}`; };
/* فرم اقدام و ثبت‌ها از همین داده‌ها هم پیدا و تازه می‌شوند */
{ const _byId = mkIntById; mkIntById = id => _byId(id) || (CRMX.ints||[]).find(i=>i.id===+id) || null; }
{ const _reload = mkReload; mkReload = async (...a) => { CRMX.intsKey = ''; CRMX.notesKey = ''; return _reload(...a); }; }
const crmUser = (id, legacy) => (id && userById(id) ? userById(id).fullName : '') || legacy || '—';
const crmLeadLink = (id, name) => id ? `<a href="#" onclick="event.preventDefault();event.stopPropagation();openMkLead(${id})">${mkEsc(name||'فرصت')}</a>` : '—';

/* ---- اقدام ---- */
function crmActionsHtml(mode){
  const happy = mode==='happy';
  const P = crmPeriod(), key = `${P.a}-${P.b}`;
  if(CRMX.intsKey!==key && !CRMX.intsBusy){ CRMX.intsBusy = true;
    api(`mk_interactions_list&a=${P.a}&b=${P.b}`).then(r=>{ CRMX.ints = digitsIn(r||[]).map(x=>Object.assign(mkIntRow(x), { leadName:x.lead_name||'', customerId:+x.customer_id||0 })); CRMX.intsKey = key; })
      .catch(e=>{ CRMX.ints = []; CRMX.intsKey = key; showToast(e.message||'خطا'); }).finally(()=>{ CRMX.intsBusy = false; render(); }); }
  const view = viewPref('crmIntView') || 'open';
  const st = x => x.done ? 'done' : intOverdue(x) ? 'late' : 'open';
  const all = CRMX.ints || [];
  /* «هپی کال» تب جدای خودش را دارد؛ «اقدام» بقیهٔ اقدام‌ها */
  const list = all.filter(inScope).filter(x=>(x.kind==='هپی کال')===happy).filter(x=> view==='all' ? true : view==='open' ? !x.done : view==='late' ? st(x)==='late' : x.done);
  /* ترتیب پیش‌فرض: اقدام‌های بازِ آینده بر اساس «نزدیک‌ترین تاریخ» اول، بقیه (عقب‌افتاده، انجام‌شده، بدون تاریخ) پشت سرشان از جدیدترین */
  const todayK = (()=>{ const t = getCurrentPersianYMD(); return (mkDayNum(t.year, t.month, t.day)||0) * 10000; })();
  const dueK = x => mkIntDueKey(x) || 0;
  list.sort((x, y)=>{ const fx = !x.done && dueK(x) >= todayK, fy = !y.done && dueK(y) >= todayK;
    if(fx!==fy) return fx ? -1 : 1;
    if(fx) return dueK(x) - dueK(y);
    return dueK(y) - dueK(x); });
  const cols = [
    { id:'due', label:'سررسید', sort:x=>mkIntDueKey(x), text:x=>intDueLabel(x), cell:x=>x.dueYear ? `<span class="num">${intDueLabel(x)}</span>` : '<span class="fin-dim">بدون تاریخ</span>' },
    { id:'kind', label:'نوع', filter:true, sort:x=>x.kind, text:x=>x.kind, cell:x=>`${MK_INT_ICON && MK_INT_ICON[x.kind] ? `<span class="crm-ico">${MK_INT_ICON[x.kind]}</span>` : ''}${x.kind}` },
    { id:'lead', label:'فرصت', align:'right', strong:true, keepDigits:true, filter:true, sort:x=>x.leadName, text:x=>x.leadName, cell:x=>crmLeadLink(x.oppId, x.leadName) },
    { id:'text', label:'شرح', align:'right', ellipsis:true, text:x=>x.text, cell:x=>mkEsc(x.text)||'—' },
    { id:'user', label:'مسئول', filter:true, text:x=>crmUser(x.userId, x.legacyUser), cell:x=>crmUser(x.userId, x.legacyUser) },
    { id:'st', label:'وضعیت', sort:st, text:x=>({ done:'انجام‌شده', late:'عقب‌افتاده', open:'باز' })[st(x)], cell:x=>({ done:stPill('انجام‌شده','g'), late:stPill('عقب‌افتاده','r'), open:stPill('باز','b') })[st(x)] },
  ];
  const toggle = viewToggleHtml(view, `setViewPref('crmIntView','%V%');render()`, [['open','باز'],['late','عقب‌افتاده'],['done','انجام‌شده'],['all','همه']]);
  const tk = happy ? 'crmHappy' : 'crmActions';
  return pageShell({ title: happy ? 'هپی کال' : 'اقدام', tableKey:tk, tools:`${dateFilterDropdownHtml('crm')}${toggle}${dtSearchBoxHtml(tk, cols)}`, body:`
    ${dentikTable(tk, { cols: happy ? cols.filter(c=>c.id!=='kind') : cols, list, emptyText: CRMX.intsBusy && !CRMX.ints ? 'در حال دریافت…' : happy ? 'هپی کالی نیست' : 'اقدامی نیست', rowClick:x=>`openMkInteraction(${x.id})`, bulkActions:bulkDelActions('crmAction', tk) })}
    <div class="tf-note">${happy ? 'هپی کال‌های مشتریان بعد از خرید؛ بازها همیشه دیده می‌شوند و انجام‌شده‌ها بر اساس تاریخ سررسید در بازهٔ انتخابی. هپی کال تازه از داخل فرم فرصت (اقدام از نوع «هپی کال») ثبت می‌شود.' : 'اقدام‌های باز همیشه دیده می‌شوند؛ انجام‌شده‌ها بر اساس تاریخ سررسید در بازهٔ انتخابی. اقدام تازه از داخل فرم هر فرصت ثبت می‌شود.'}</div>` });
}

/* ---- یادداشت ---- */
function crmNotesHtml(){
  const P = crmPeriod(), from = crmIso(P.f), to = crmIso(P.t), key = `${from}-${to}`;
  if(CRMX.notesKey!==key && !CRMX.notesBusy){ CRMX.notesBusy = true;
    api(`mk_notes_list&from=${from}&to=${to}`).then(r=>{ CRMX.notes = (r||[]).map(n=>Object.assign(mkNoteRow(n), { name:n.entity_name||'', customerId:+n.customer_id||0 })); CRMX.notesKey = key; })
      .catch(e=>{ CRMX.notes = []; CRMX.notesKey = key; showToast(e.message||'خطا'); }).finally(()=>{ CRMX.notesBusy = false; render(); }); }
  const when = n => { const f = isoToFaDateTime(n.createdAt); return `${f.date} ${f.time||''}`; };
  const kindL = n => n.entityType==='opportunity' ? 'فرصت' : 'شخص';
  const link = n => n.entityType==='opportunity' ? crmLeadLink(n.entityId, n.name) : (n.entityId ? customerLinkHtml(n.entityId, n.name) : '—');
  const cols = [
    { id:'date', label:'تاریخ', sort:n=>n.createdAt, text:when, cell:n=>`<span class="num">${when(n)}</span>` },
    { id:'kind', label:'مربوط به', filter:'select', options:[['all','همه'],['opportunity','فرصت'],['person','شخص']], match:(n,v)=>n.entityType===v, text:kindL, cell:n=>stPill(kindL(n), n.entityType==='opportunity' ? 'b' : 'n') },
    { id:'name', label:'نام', align:'right', strong:true, keepDigits:true, filter:true, sort:n=>n.name, text:n=>n.name, cell:link },
    { id:'text', label:'متن', align:'right', ellipsis:true, text:n=>n.text, cell:n=>mkEsc(n.text) },
    { id:'user', label:'نویسنده', filter:true, text:n=>crmUser(n.userId, n.legacyUser), cell:n=>crmUser(n.userId, n.legacyUser) },
  ];
  return pageShell({ title:'یادداشت', tableKey:'crmNotes', tools:`${dateFilterDropdownHtml('crm')}${dtSearchBoxHtml('crmNotes', cols)}`, body:`
    ${dentikTable('crmNotes', { cols, list:CRMX.notes||[], emptyText: CRMX.notesBusy && !CRMX.notes ? 'در حال دریافت…' : 'در این بازه یادداشتی ثبت نشده', rowClick:n=>n.entityType==='opportunity' ? `openMkLead(${n.entityId})` : null, bulkActions:bulkDelActions('note','crmNotes') })}
    <div class="tf-note">یادداشت‌های فرصت‌ها و پروندهٔ اشخاص، تازه‌ترین اول. یادداشت تازه از داخل فرم فرصت یا پروندهٔ شخص نوشته می‌شود.</div>` });
}

/* ---- ارتباطات: سایت و پیامک، هر کدام با زیرتب‌های خودش ---- */
function commSub(id){
  const d = DOMAINS[id], tabs = domainTabs(id); if(!tabs.length) return pageShell({ body:'<div class="tf-note">دسترسی ندارید.</div>' });
  if(d.pre) d.pre();
  let t = state[d.key]; if(!tabs.find(x=>x[0]===t)) t = tabs[0][0];
  if(HUB_CTX) HUB_CTX.subTabs = stdTabsHtml(tabs.map(x=>[x[0], x[1]]), t, d.setter);
  return tabs.find(x=>x[0]===t)[4]();
}
function setCommTab(t){ state.commTab = t; render(); }
DOMAINS.comm = { title:'ارتباطات', key:'commTab', setter:'setCommTab', tabs:[
  ['site','سایت', ()=>domainVisible('site'), 'site', ()=>commSub('site')],
  ['sms','پیامک', ()=>domainVisible('sms'), 'sms', ()=>commSub('sms')],
]};
HUB_TAB_KEY.comm = 'commTab'; HUB_TAB_KEY.crm = 'crmTab';
NAV_MAIN.splice(NAV_MAIN.findIndex(n=>n[0]==='mkt') + 1, 0, ['comm','ارتباطات',ICO.globe, ()=>domainVisible('comm')]);
