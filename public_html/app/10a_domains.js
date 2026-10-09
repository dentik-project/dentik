/* ======================= منوی اصلی: حوزه‌ها و تب‌هایشان (فاز ۲الف) =======================
   هر گزینهٔ منو یک «حوزه» است و تب‌هایش همان صفحه‌های قبلی‌اند که اینجا مستقیم صدا زده می‌شوند (بدون hub تو در تو).
   هر تب: [id, label, دسترسی, صفحهٔ قدیمی (برای pageIs و بارگذاری داده), رندر, حالت تب‌های داخلی]
     حالت تب‌های داخلی: 'hide' = تب‌های خود صفحه نمایش داده نمی‌شوند، 'sub' = در ردیف دوم زیر تب‌های حوزه.
   کلید state هر حوزه (key) در صورت امکان همان کلید قبلی است تا فراخوانی‌هایی مثل setFinTab('cheques') همچنان کار کنند. */
const DOMAINS = {
  perf: { title:'تسک', key:'perfTab', setter:'setPerfTab', tabs:[
    ['tasks','تسک', ()=>hasPerm('meetingActionsAdmin'), 'meetingActionsAdmin', ()=>{ state.tasksViewTab = 'list'; return pageMeetingActionsAdmin(); }, 'hide'],
    ['calendar','تقویم', ()=>hasPerm('meetingActionsAdmin'), 'meetingActionsAdmin', ()=>{ state.tasksViewTab = 'calendar'; return pageMeetingActionsAdmin(); }, 'hide'],
  ]},
  mgmt: { title:'مدیریت', key:'mgmtTab', setter:'setMgmtTab', tabs:[
    ['meetings','جلسه', ()=>hasPerm('meetings'), 'meetings', ()=>pageMeetings()],
    ['okr','هدف', ()=>hasPerm('okr'), 'okr', ()=>pageOkr()],
    /* فرایند و اسناد آن (پروتکل، فرم، چک‌لیست) در زیرتب‌ها؛ تب «اجرا» فعلاً از منو برداشته شده (pageRunsTab) */
    ['processes','فرایند', ()=>hasPerm('activities'), 'activities', ()=>pageDocsTab(true) + activitiesModalsHtml()],
  ]},
  person: { title:'شخص', key:'personTab', setter:'setPersonTab', pre:()=>{ if(hasPerm('finance')){ finEnsure(); invEnsure(); } }, tabs:[
    ['all','همه', ()=>hasPerm('persons'), 'persons', ()=>pagePersons('all')],
    ['lead','لید', ()=>hasPerm('persons'), 'persons', ()=>pagePersons('lead')],
    ['customer','مشتری', ()=>hasPerm('persons'), 'persons', ()=>pagePersons('customer')],
    ['supplier','تأمین‌کننده', ()=>hasPerm('persons'), 'persons', ()=>pagePersons('supplier')],
    ['employee','کارمند', ()=>hasPerm('persons'), 'persons', ()=>pageEmployeesTab()],
  ]},
  product: { title:'محصول', key:'invTab', setter:'setInvTab', pre:()=>{ invEnsure(); if(hasPerm('finance')) finEnsure(); }, tabs:[
    ['docs','حواله', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invDocsHtml)],
    ['warehouses','انبار', ()=>hasPerm('purchasing') && invCan('adjust'), 'purchasing', ()=>invReady(settingsWarehousesHtml)],
    ['products','کالا', ()=>hasPerm('products'), 'products', ()=>pageProducts()],
    ['categories','دسته‌بندی', ()=>hasPerm('products'), 'products', ()=>pageProductCategoriesTab()],
    ['stock','موجودی', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invStockHtml)],
    ['adjust','گردش', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invMovesHtml)],
  ]},
  /* خرید و فروش: همهٔ اسناد تجاری — پیش‌فاکتور، فاکتور فروش، فاکتور خرید، خدمات و برگشت‌ها */
  sale: { title:'خرید و فروش', key:'salesHubTab', setter:'setSalesHubTab', pre:()=>{ if(hasPerm('finance')) finEnsure(); if(hasPerm('purchasing')) invEnsure(); }, tabs:[
    ['proforma','پیش‌فاکتور', ()=>hasPerm('sales'), 'sales', ()=>pageSales('proforma')],
    ['sales','فروش', ()=>hasPerm('sales'), 'sales', ()=>pageSales('invoice')],
    ['purchases','خرید', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invPurchasesHtml)],
    ['services','خدمات', ()=>hasPerm('services'), 'services', ()=>pageServicesTab()],
    ['returns','بازگشت', ()=>hasPerm('sales') || hasPerm('purchasing'), 'sales', ()=>pageReturnsTab()],
  ]},
  /* مارکتینگ: فرصت‌ها اول، نظرسنجی آخر؛ داشبورد «یک‌نگاه» در گزارش › مارکتینگ */
  mkt: { title:'مارکتینگ', key:'mkTab', setter:'setMkTab', pre:()=>{ if(!MK.loaded) loadMkData().then(render); }, tabs:[
    ['leads','فرصت', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkLeadsHtml() + mkFormsHtml()],
    ['campaigns','کمپین', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkCampaignsHtml() + mkFormsHtml()],
    ['ads','تبلیغات', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkAdsHtml() + mkFormsHtml()],
    ['channels','کانال', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkChannelsHtml() + mkFormsHtml()],
    ['brand','برندینگ', ()=>hasPerm('brandingSegmentation'), 'brandingSegmentation', ()=>pageBrandingSegmentation(), 'sub'],
    ['surveys','نظرسنجی', ()=>hasPerm('surveys'), 'surveys', ()=>pageSurveysTab()],
  ]},
  finance: { title:'تراکنش', key:'finTab', setter:'setFinTab', pre:()=>{ finEnsure(); if(FIN.loaded && !SALES.length && !state.finSalesLoaded){ state.finSalesLoaded = true; Promise.all([loadSales(), loadCustomers()]).then(render); } },
    titleSuffix:()=> !FIN.allUnits && finMyUnitId() ? ` — ${finUnitName(finMyUnitId())}` : '', tabs:[
    ['receipts','دریافت', ()=>hasPerm('finance'), 'finance', ()=>finReady(()=>finTxnsHtml('receipt'))],
    ['payments','پرداخت', ()=>hasPerm('finance'), 'finance', ()=>finReady(()=>finTxnsHtml('payment'))],
    ['transfers','انتقال', ()=>hasPerm('finance'), 'finance', ()=>finReady(()=>finTxnsHtml('transfer'))],
    ['cheques','چک', ()=>hasPerm('finance'), 'finance', ()=>finReady(finChequesHtml)],
    ['accounts','حساب', ()=>hasPerm('finance'), 'finance', ()=>finReady(finAccountsHtml)],
  ]},
  /* حسابداری: درخت حساب‌ها (کدینگ سه‌سطحی)، اسناد حسابداری، بودجه و تنظیمات مالی */
  acct: { title:'حسابداری', key:'acctTab', setter:'setAcctTab', pre:()=>{ finEnsure(); invEnsure(); }, tabs:[
    ['coa','درخت حساب', ()=>hasPerm('finance'), 'finance', ()=>finReady(finCoaHtml)],
    ['journal','سند حسابداری', ()=>hasPerm('finance') && FIN.allUnits, 'finance', ()=>finReady(()=>{ RPT_MEMO = null; return rptJournalHtml(true); })],
    ['approve','تأیید اسناد', ()=>hasPerm('finance') && finCan('settings'), 'finance', ()=>finReady(finApproveHtml)],
    ['budget','بودجه', ()=>hasPerm('finance'), 'finance', ()=>finReady(finBudgetHtml)],
    ['settings','تنظیمات', ()=>hasPerm('finance') && finCan('settings'), 'finance', ()=>finReady(finSettingsOtherHtml)],
  ]},
  reports: { title:'گزارش', key:'repTab', setter:'setRepTab', tabs:[
    ['product','محصول', ()=>rptGroupVisible('product'), 'purchasing', ()=>{ invEnsure(); if(hasPerm('finance')) finEnsure(); return pageRptGroup('product'); }],
    ['mkt','مارکتینگ', ()=>hasPerm('marketingLab') || funnelReportAllowed(), 'marketingLab', ()=>pageMktReportsTab()],
    ['sale','فروش', ()=>rptGroupVisible('sale'), 'customerReports', ()=>{ invEnsure(); if(hasPerm('finance')) finEnsure(); return pageRptGroup('sale'); }],
    ['finance','مالی', ()=>hasPerm('finance') && FIN.allUnits, 'finance', ()=>{ finEnsure(); invEnsure(); return finReady(()=>pageRptGroup('finance')); }],
    ['perf','عملکرد و مدیریت', ()=>rptGroupVisible('perf'), 'meetingActionsAdmin', ()=>pageRptGroup('perf')],
  ]},
};
/* صفحه‌هایی که داده‌شان برای هر حوزه بارگذاری می‌شود (همان شاخه‌های قبلی nav) */
const DOMAIN_LOADS = {
  perf:['meetingActionsAdmin'], mgmt:['meetingActionsAdmin','activities'], person:['salesHub'], product:['purchasing','products'], 
  mkt:['marketingLab','brandingSegmentation','salesHub'], sale:['salesHub','marketingLab'], finance:['finance'], acct:['finance','purchasing'], reports:['purchasing','marketingLab','customerReports','finance','meetingActionsAdmin','activities','okr'],
};
/* آدرس‌ها و فراخوانی‌های قدیمی ← حوزه و تب تازه */
const LEGACY_PAGES = {
  meetingActionsAdmin:['perf','tasks'], calendar:['perf','calendar'], processes:['mgmt','processes'], okr:['mgmt','okr'], meetings:['mgmt','meetings'], activities:['mgmt','processes'],
  products:['product','products'], purchasing:['product',null],
  marketingLab:['mkt',null], marketingHub:['reports','mkt'], crm:['mkt','leads'], purchase:['sale','purchases'], ads:['mkt','ads'], customers:['mkt','channels'], brandingSegmentation:['mkt','brand'],
  salesHub:['sale',null], persons:['person','customer'], sales:['sale','sales'], services:['sale','services'], surveys:['mkt','surveys'],
  customerReports:['reports','customers'],
};
/* تب‌هایی که در حوزهٔ تازه جای دیگری دارند (همان کلید state با مقدار قدیمی) */
const LEGACY_TABS = {
  mkt:{ notes:['mkt','leads'], attribution:['reports','mkt'], overview:['reports','mkt'], reports:['reports','mkt'] },
  perf:{ okr:['mgmt','okr'], meetings:['mgmt','meetings'], processes:['mgmt','processes'], runs:['mgmt','processes'], docs:['mgmt','processes'] },
  mgmt:{ runs:['mgmt','processes'], docs:['mgmt','processes'] },
  product:{ profit:['reports','product'], purchases:['sale','purchases'] },
  reports:{ product:['reports','stock'], sale:['reports','sales'], finance:['reports','statements'] },
  finance:{ reports:['reports','finance'], settings:['acct','settings'], txns:['finance','receipts'], categories:['acct','coa'], budget:['acct','budget'] },
  sale:{ products:['product','products'], persons:['person','customer'], leads:['mkt','leads'], surveys:['mkt','surveys'] },
  settingsHub:{ finance:['acct','settings'], warehouses:['product','warehouses'] },
};
/* قیف فروش قبلاً تب «بازاریابی» قدیمی بود: همان دو شرط (دیدن بازاریابی قدیمی + دیدن قیف) */
function funnelReportAllowed(){ return hasAnyPerm(['ads','campaigns','customers','customerReports']) && hasAnyPerm(['ads','customers','sales']); }
function pageIs(p){ return state.page===p || state.leaf===p; }
function domainTabs(id){ return DOMAINS[id].tabs.filter(t=>t[2]()); }
function domainVisible(id){ return domainTabs(id).length > 0; }
/* صفحه یا تب قدیمی را به جای تازه‌اش می‌برد؛ true یعنی state.page عوض شد */
function normalizeLegacyPage(){
  const p = state.page;
  if(p==='meetingActionsAdmin' && state.tasksViewTab==='calendar'){ state.page = 'perf'; state.perfTab = 'calendar'; return true; }
  if(p==='activities' && ['protocols','forms','checklists'].includes(state.actMainTab)){ state.page = 'mgmt'; state.mgmtTab = 'processes'; state.docsTab = state.actMainTab; return true; }
  const r = LEGACY_PAGES[p];
  if(r){ state.page = r[0]; if(r[1]) state[DOMAINS[r[0]].key] = r[1]; }
  const d = DOMAINS[state.page], moved = d && LEGACY_TABS[state.page] && LEGACY_TABS[state.page][state[d.key]];
  if(moved){
    state.page = moved[0];
    if(DOMAINS[moved[0]]) state[DOMAINS[moved[0]].key] = moved[1]; else if(moved[0]==='settingsHub') state.settingsHubTab = moved[1];
  }
  /* تنظیمات هر ماژول به خود ماژول رفته (مالی ← حسابداری، انبارها ← محصول) */
  const sm = state.page==='settingsHub' && LEGACY_TABS.settingsHub[state.settingsHubTab];
  if(sm){ state.page = sm[0]; state[DOMAINS[sm[0]].key] = sm[1]; state.settingsHubTab = null; }
  return state.page!==p;
}
function pageDomain(id){
  const d = DOMAINS[id];
  if(d.pre) d.pre();
  const tabs = domainTabs(id);
  let tab = state[d.key];
  if(!tabs.find(t=>t[0]===tab)) tab = tabs[0] ? tabs[0][0] : null;
  const cur = tabs.find(t=>t[0]===tab);
  state.leaf = cur ? cur[3] : null;
  /* حوزهٔ تک‌تب (مثل «خرید») نوار تب ندارد */
  const tabsHtml = tabs.length > 1 ? stdTabsHtml(tabs.map(t=>[t[0], t[1]]), tab, d.setter) : '';
  const title = d.title + (d.titleSuffix ? d.titleSuffix() : '');
  return hubRender(title, tabsHtml, ()=> cur ? cur[4]() : pageShell({ body:'<div class="tf-note">دسترسی به هیچ بخشی از این قسمت ندارید.</div>' }), cur ? cur[5] : null);
}
function setPerfTab(t){ state.perfTab = t; render(); }
function setAcctTab(t){ state.acctTab = t; render(); }
function setMgmtTab(t){ state.mgmtTab = t; render(); }
function setPersonTab(t){ state.personTab = t; render(); }
function setRepTab(t){ state.repTab = t; render(); }
function setDocsTab(t){ state.docsTab = t; render(); }
function setRepMktTab(t){ state.repMktTab = t; render(); }
function activitiesModalsHtml(){ return `${protocolBankModalHtml()}${checklistFormHtml()}${formEntityHtml()}${usageListHtml()}`; }
function mkFormsHtml(){ return mkLeadFormHtml() + mkInteractionFormHtml() + mkCampaignFormHtml() + mkAdFormHtml() + mkChannelFormHtml() + mkAttrFormHtml() + mkLostReasonsFormHtml(); }
function invReady(fn){ return !INV.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات…</div>` }) : fn(); }
function finReady(fn){ return !FIN.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات مالی…</div>` }) : fn(); }

/* ---- عملکرد › اسناد: پروتکل‌ها، فرم‌ها، چک‌لیست‌ها ---- */
/* مدیریت › فرایند: زیرتب‌های فرایند، پروتکل، فرم، چک‌لیست */
function pageDocsTab(){
  const tabs = [['list','فرایند'], ['protocols','پروتکل'], ...(hasPerm('activityForms') ? [['forms','فرم']] : []), ['checklists','چک‌لیست']];
  let tab = state.docsTab; if(!tabs.find(t=>t[0]===tab)) tab = 'list';
  if(HUB_CTX) HUB_CTX.subTabs = stdTabsHtml(tabs, tab, 'setDocsTab');
  return ({ list:pageActivitiesTab, protocols:pageProtocolsBank, forms:pageFormsTab, checklists:pageChecklistsTab })[tab]();
}
/* ---- عملکرد › اجراها: اجراهای هر فرایند، با انتخاب فرایند (لیست / کانبان) ---- */
function pageRunsTab(){
  const procs = ACTIVITIES.filter(a=>!a.parentId);
  let proc = procs.find(p=>String(p.id)===String(state.runsProcId));
  if(!proc){ const counts = {}; ACTIVITY_LOGS.forEach(l=>{ counts[l.activityId] = (counts[l.activityId]||0) + 1; }); proc = procs.slice().sort((a,b)=>(counts[b.id]||0)-(counts[a.id]||0))[0] || null; }
  const picker = procs.length ? pgSelectHtml('runsProc', procs.map(p=>[String(p.id), p.title]), proc ? String(proc.id) : '', "state.runsProcId='%V%';render()") : '';
  return processRunListPageHtml({ title:'اجراها', tableKey:'runs', proc, canManage:hasPerm('activities'), itemLabel:'اجرا', extraTools:picker,
    emptyProcMsg:'هنوز فرایندی تعریف نشده — از تب «فرایندها» بسازید.', emptyListMsg:'این فرایند در این بازه اجرایی ندارد' });
}
/* ---- گزارش‌ها › بازاریابی: گزارش بازاریابی و قیف فروش ---- */
function pageMktReportsTab(){
  const tabs = [...(hasPerm('marketingLab') ? [['overview','داشبورد'], ['lab','گزارش بازاریابی'], ['roi','هزینهٔ جذب و بازده']] : []), ...(funnelReportAllowed() ? [['funnel','قیف فروش']] : [])];
  let tab = state.repMktTab; if(!tabs.find(t=>t[0]===tab)) tab = tabs[0] ? tabs[0][0] : 'funnel';
  if(HUB_CTX && tabs.length > 1) HUB_CTX.subTabs = stdTabsHtml(tabs, tab, 'setRepMktTab');
  if(['overview','lab','roi'].includes(tab)){ if(!MK.loaded) loadMkData().then(render); return (tab==='overview' ? mkOverviewHtml() : tab==='roi' ? mkRoiReportHtml() : mkReportsHtml()) + mkFormsHtml(); }
  return pageSalesFunnel();
}
/* ---- شخص › کارمند: کاربرهای نرم‌افزار (فقط خواندنی؛ افزودن و ویرایش در تنظیمات › کاربرها) ---- */
function pageEmployeesTab(){
  const roleName = u => (ROLES.find(r=>r.id===u.roleId)||{}).name || '';
  const cols = [
    { id:'name', label:'نام و نام‌خانوادگی', strong:true, sort:u=>u.fullName, filter:true, text:u=>u.fullName||'', cell:u=>u.fullName||'—' },
    { id:'role', label:'نقش', sort:roleName, filter:true, text:roleName, cell:u=>roleName(u)||'—' },
    { id:'unit', label:'واحد', sort:u=>u.department, filter:true, text:u=>u.department||'', cell:u=>u.department||'—' },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['on','فعال'],['off','غیرفعال']], match:(u,v)=> v==='on' ? u.active : !u.active, text:u=>u.active ? 'فعال' : 'غیرفعال', cell:u=>u.active ? stPill('فعال','g') : stPill('غیرفعال','n') },
  ];
  const canEdit = hasPerm('users');
  return pageShell({ title:'کارمند', tableKey:'employees', tools:dtSearchBoxHtml('employees', cols), body:`
    ${dentikTable('employees', { cols, list:APP_USERS, emptyText:'کاربری تعریف نشده', rowClick: canEdit ? u=>`nav('settingsHub');setSettingsHubTab('users')` : null })}
    <div class="de-hint">کارمندان همان کاربرهای نرم‌افزارند${canEdit ? '؛ افزودن و ویرایش از تنظیمات › کاربرها' : ''}.</div>` });
}
/* ---- محصول › دسته‌بندی ---- */
function pageProductCategoriesTab(){
  const n = c => PRODUCTS.filter(p=>p.category===c.name).length;
  const cols = [
    { id:'code', label:'کد', sort:c=>+c.code||0, text:c=>c.code||'', cell:c=>c.code ? `<span class="num">${faDigits(c.code)}</span>` : '—' },
    { id:'name', label:'عنوان', strong:true, sort:c=>c.name, filter:true, text:c=>c.name, cell:c=>c.name },
    { id:'count', label:'تعداد محصول', sort:n, text:n, cell:c=>fmtNum(n(c)) },
  ];
  const canEdit = can('products','edit') || can('products','add');
  return pageShell({ title:'دسته‌بندی', tableKey:'productCategories', tools:`${dtSearchBoxHtml('productCategories', cols)}${canEdit ? `<button class="btn" onclick="openSimpleForm('category')">+ دسته‌بندی</button>` : ''}`, body:
    dentikTable('productCategories', { cols, list:PRODUCT_CATEGORIES, emptyText:'دسته‌بندی‌ای تعریف نشده', rowClick: canEdit ? c=>`openSimpleForm('category',${c.id})` : null }) });
}
/* برچسب رنگی کوچک برای وضعیت‌ها و نوع‌ها: g سبز، a کهربایی، r قرمز، b آبی، n خنثی */
function stPill(text, tone){ return `<span class="st-pill st-${tone||'n'}">${text}</span>`; }
