/* ======================= منوی اصلی: حوزه‌ها و تب‌هایشان (فاز ۲الف) =======================
   هر گزینهٔ منو یک «حوزه» است و تب‌هایش همان صفحه‌های قبلی‌اند که اینجا مستقیم صدا زده می‌شوند (بدون hub تو در تو).
   هر تب: [id, label, دسترسی, صفحهٔ قدیمی (برای pageIs و بارگذاری داده), رندر, حالت تب‌های داخلی]
     حالت تب‌های داخلی: 'hide' = تب‌های خود صفحه نمایش داده نمی‌شوند، 'sub' = در ردیف دوم زیر تب‌های حوزه.
   کلید state هر حوزه (key) در صورت امکان همان کلید قبلی است تا فراخوانی‌هایی مثل setFinTab('cheques') همچنان کار کنند. */
const DOMAINS = {
  /* کارها: کار روزانه (تسک، تقویم) تا برنامه‌ریزی (جلسه، هدف، فرایند) — «مدیریت» قبلی اینجا آمده */
  perf: { title:'کارها', key:'perfTab', setter:'setPerfTab', tabs:[
    ['tasks','تسک', ()=>hasPerm('meetingActionsAdmin'), 'meetingActionsAdmin', ()=>{ state.tasksViewTab = 'list'; return pageMeetingActionsAdmin(); }, 'hide'],
    ['calendar','تقویم', ()=>hasPerm('meetingActionsAdmin'), 'meetingActionsAdmin', ()=>{ state.tasksViewTab = 'calendar'; return pageMeetingActionsAdmin(); }, 'hide'],
    ['okr','هدف', ()=>hasPerm('okr'), 'okr', ()=>pageOkr()],
    ['meetings','جلسه', ()=>hasPerm('meetings'), 'meetings', ()=>pageMeetings()],
    /* فرایند و اسناد آن (پروتکل، فرم، چک‌لیست) در زیرتب‌ها؛ تب «اجرا» فعلاً از منو برداشته شده (pageRunsTab) */
    ['processes','فرایند', ()=>hasPerm('activities'), 'activities', ()=>pageDocsTab(true) + activitiesModalsHtml()],
  ]},
  person: { title:'شخص', key:'personTab', setter:'setPersonTab', pre:()=>{ if(hasPerm('finance')){ finEnsure(); invEnsure(); } if(hasPerm('marketingLab') && !MK.loaded) loadMkData().then(render); if(hasPerm('hr') && typeof hrEnsure==='function') hrEnsure(); }, tabs:[
    ['lead','لید', ()=>hasPerm('persons'), 'persons', ()=>pagePersons('lead')],
    ['customer','مشتری', ()=>hasPerm('persons'), 'persons', ()=>pagePersons('customer')],
    ['supplier','تأمین‌کننده', ()=>hasPerm('persons'), 'persons', ()=>pagePersons('supplier')],
    /* کارمند: همان جدول کارکنان منابع انسانی (برای کسی که منابع انسانی را می‌بیند) */
    ['employee','کارمند', ()=>hasPerm('persons'), 'persons', ()=>hasPerm('hr') ? hrReady(hrEmployeesHtml) : pagePersons('employee')],
  ]},
  /* تأمین: فاکتورهای خرید + کالا و انبار (حواله، انبار، کالا، دسته‌بندی، موجودی، گردش، برنامهٔ خرید) */
  /* محصول: کالا و انبار (بعد از شخص)؛ تأمین فقط خرید و برنامهٔ تأمین */
  /* کالا (کالا و انبار در یک منو): اول کار روزانهٔ انبار، بعد اطلاعات پایه */
  goods: { title:'کالا', key:'goodsTab', setter:'setGoodsTab', pre:()=>{ invEnsure(); if(hasPerm('finance')) finEnsure(); }, tabs:[
    ['docs','حواله', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invDocsHtml)],
    ['stock','موجودی', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invStockHtml)],
    ['adjust','گردش', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invMovesHtml)],
    ['serials','سریال', ()=>hasPerm('products') || hasPerm('purchasing') || hasPerm('sales'), 'products', ()=>pageSerialsTab()],
    ['products','کالا', ()=>hasPerm('products'), 'products', ()=>pageProducts()],
    ['categories','دسته', ()=>hasPerm('products'), 'products', ()=>pageProductCategoriesTab()],
    ['warehouses','انبار', ()=>hasPerm('purchasing') && invCan('adjust'), 'purchasing', ()=>invReady(settingsWarehousesHtml)],
  ]},
  /* خرید: خرید ← برگشت از خرید ← برنامهٔ خرید (در 10h)؛ تأمین‌کننده‌ها در «شخص» */
  product: { title:'خرید', key:'invTab', setter:'setInvTab', pre:()=>{ invEnsure(); if(hasPerm('finance')) finEnsure(); if(!SALES.length && hasPerm('sales')) loadSales().then(render); }, tabs:[
    ['purchases','خرید', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invPurchasesHtml)],
    ['returns','برگشت از خرید', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(()=>pageReturnsTab('purchase'))],
  ]},
  /* معامله: همهٔ اسناد تجاری — پیش‌فاکتور، فاکتور فروش، فاکتور خرید، خدمات و برگشت‌ها */
  sale: { title:'فروش', key:'salesHubTab', setter:'setSalesHubTab', pre:()=>{ if(hasPerm('finance')) finEnsure(); if(hasPerm('purchasing')) invEnsure(); if(hasPerm('marketingLab') && !MK.loaded) loadMkData().then(render); }, tabs:[
    ['sales','فروش', ()=>hasPerm('sales'), 'sales', ()=>pageSales('invoice')],
    ['services','خدمات', ()=>hasPerm('services'), 'services', ()=>pageServicesTab()],
    ['warranties','گارانتی', ()=>hasPerm('sales'), 'sales', ()=>pageWarrantiesTab()],
    ['proforma','پیش‌فاکتور', ()=>hasPerm('sales'), 'sales', ()=>pageSales('proforma')],
    ['returns','برگشت از فروش', ()=>hasPerm('sales'), 'sales', ()=>pageReturnsTab('sale')],
  ]},
  /* CRM: فرصت ← اقدام ← یادداشت ← نظرسنجی (بعد از فروش) */
  crm: { title:'CRM', key:'crmTab', setter:'setCrmTab', pre:()=>{ if(!MK.loaded) loadMkData().then(render); }, tabs:[
    ['leads','فرصت', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkLeadsHtml() + mkFormsHtml()],
    ['actions','اقدام', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>crmActionsHtml() + mkFormsHtml()],
    ['notes','یادداشت', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>crmNotesHtml() + mkFormsHtml()],
    ['surveys','نظرسنجی', ()=>hasPerm('surveys'), 'surveys', ()=>pageSurveysTab()],
  ]},
  /* بازاریابی: کمپین، تبلیغات، کانال، برندینگ؛ داشبورد «یک‌نگاه» در گزارش › مارکتینگ */
  mkt: { title:'بازاریابی', key:'mkTab', setter:'setMkTab', pre:()=>{ if(!MK.loaded) loadMkData().then(render); }, tabs:[
    ['campaigns','کمپین', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkCampaignsHtml() + mkFormsHtml()],
    ['ads','تبلیغات', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkAdsHtml() + mkFormsHtml()],
    ['channels','کانال', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkChannelsHtml() + mkFormsHtml()],
    ['brand','برندینگ', ()=>hasPerm('brandingSegmentation'), 'brandingSegmentation', ()=>pageBrandingSegmentation(), 'sub'],
  ]},
  finance: { title:'مالی', key:'finTab', setter:'setFinTab', pre:()=>{ finEnsure(); if(FIN.loaded && !SALES.length && !state.finSalesLoaded){ state.finSalesLoaded = true; Promise.all([loadSales(), loadCustomers()]).then(render); } },
    titleSuffix:()=> !FIN.allUnits && finMyUnitId() ? ` — ${finUnitName(finMyUnitId())}` : '', tabs:[
    ['receipts','دریافت', ()=>hasPerm('finance'), 'finance', ()=>finReady(()=>finTxnsHtml('receipt'))],
    ['payments','پرداخت', ()=>hasPerm('finance'), 'finance', ()=>finReady(()=>finTxnsHtml('payment'))],
    ['transfers','انتقال', ()=>hasPerm('finance'), 'finance', ()=>finReady(()=>finTxnsHtml('transfer'))],
    ['cheques','چک', ()=>hasPerm('finance'), 'finance', ()=>finReady(finChequesHtml)],
    ['accounts','حساب', ()=>hasPerm('finance'), 'finance', ()=>finReady(finAccountsHtml)],
  ]},
  /* حسابداری: درخت حساب‌ها (کدینگ سه‌سطحی)، اسناد حسابداری، بودجه و تنظیمات مالی */
  acct: { title:'حسابداری', key:'acctTab', setter:'setAcctTab', pre:()=>{ finEnsure(); invEnsure(); if(hasPerm('hr__payroll')) hrEnsure(); }, tabs:[
    ['journal','سند حسابداری', ()=>hasPerm('finance') && FIN.allUnits, 'finance', ()=>finReady(()=>{ RPT_MEMO = null; return rptJournalHtml(true); })],
    ['payroll','حقوق', ()=>hasPerm('hr__payroll'), 'hr', ()=>{ hrPre(); return hrReady(hrPayrollHtml); }],
    ['coa','درخت حساب', ()=>hasPerm('finance'), 'finance', ()=>finReady(finCoaHtml)],
    ['approve','تطبیق اسناد', ()=>hasPerm('finance') && finCan('settings'), 'finance', ()=>finReady(finApproveHtml)],
    ['budget','بودجه', ()=>hasPerm('finance'), 'finance', ()=>finReady(finBudgetHtml)],
    ['settings','تنظیمات', ()=>hasPerm('finance') && finCan('settings'), 'finance', ()=>finReady(finSettingsOtherHtml)],
  ]},
  /* تب‌های گزارش در 10d_reports_more.js (RPT_TABS) ساخته می‌شوند */
  reports: { title:'گزارش', key:'repTab', setter:'setRepTab', tabs:[] },
};
/* صفحه‌هایی که داده‌شان برای هر حوزه بارگذاری می‌شود (همان شاخه‌های قبلی nav) */
const DOMAIN_LOADS = {
  perf:['meetingActionsAdmin','activities'], crm:['marketingLab','salesHub'], person:['salesHub'], goods:['purchasing','products'], product:['purchasing','products'], 
  mkt:['marketingLab','brandingSegmentation','salesHub'], sale:['salesHub','marketingLab'], finance:['finance'], acct:['finance','purchasing'], reports:['purchasing','marketingLab','customerReports','finance','meetingActionsAdmin','activities','okr'],
};
/* آدرس‌ها و فراخوانی‌های قدیمی ← حوزه و تب تازه */
const LEGACY_PAGES = {
  meetingActionsAdmin:['perf','tasks'], calendar:['perf','calendar'], processes:['perf','processes'], okr:['perf','okr'], meetings:['perf','meetings'], activities:['perf','processes'], mgmt:['perf',null],
  site:['comm','site'], sms:['comm','sms'],
  products:['goods','products'], purchasing:['product',null],
  marketingLab:['mkt',null], marketingHub:['reports','mkt'], purchase:['product','purchases'], ads:['mkt','ads'], customers:['mkt','channels'], brandingSegmentation:['mkt','brand'],
  salesHub:['sale',null], persons:['person','customer'], sales:['sale','sales'], services:['sale','services'], surveys:['crm','surveys'],
  customerReports:['reports','sales'],
};
/* تب‌هایی که در حوزهٔ تازه جای دیگری دارند (همان کلید state با مقدار قدیمی) */
const LEGACY_TABS = {
  mkt:{ notes:['crm','notes'], leads:['crm','leads'], surveys:['crm','surveys'], attribution:['reports','mkt'], overview:['reports','mkt'], reports:['reports','mkt'] },
  perf:{ runs:['perf','processes'], docs:['perf','processes'] },
  product:{ suppliers:['person','supplier'], profit:['reports','product'], products:['goods','products'], categories:['goods','categories'], stock:['goods','stock'], adjust:['goods','adjust'], warehouses:['goods','warehouses'], docs:['goods','docs'] },
  reports:{ costs:['reports','statements'], product:['reports','stock'], sale:['reports','sales'], finance:['reports','statements'], customers:['reports','sales'], books:['reports','statements'], arap:['reports','statements'] },
  finance:{ reports:['reports','finance'], settings:['acct','settings'], txns:['finance','receipts'], categories:['acct','coa'], budget:['acct','budget'] },
  hr:{ payroll:['acct','payroll'] },
  sale:{ purchases:['product','purchases'], leads:['crm','leads'], products:['goods','products'], persons:['person','customer'], surveys:['crm','surveys'] },
  settingsHub:{ finance:['acct','settings'], warehouses:['goods','warehouses'] },
};
/* قیف فروش قبلاً تب «بازاریابی» قدیمی بود: همان دو شرط (دیدن بازاریابی قدیمی + دیدن قیف) */
function funnelReportAllowed(){ return hasAnyPerm(['ads','campaigns','customers','customerReports']) && hasAnyPerm(['ads','customers','sales']); }
function pageIs(p){ return state.page===p || state.leaf===p; }
function domainTabs(id){ const keep = state.permTab; state.permTab = null; try{ return DOMAINS[id].tabs.filter(t=>t[2]() && tabPermOk(id, t[0])); } finally { state.permTab = keep; } }
function domainVisible(id){ return domainTabs(id).length > 0; }
/* صفحه یا تب قدیمی را به جای تازه‌اش می‌برد؛ true یعنی state.page عوض شد */
function normalizeLegacyPage(){
  const p = state.page;
  if(p==='meetingActionsAdmin' && state.tasksViewTab==='calendar'){ state.page = 'perf'; state.perfTab = 'calendar'; return true; }
  if(p==='activities' && ['protocols','forms','checklists'].includes(state.actMainTab)){ state.page = 'perf'; state.perfTab = 'processes'; state.docsTab = state.actMainTab; return true; }
  if(p==='mgmt' && state.mgmtTab){ state.perfTab = state.mgmtTab; state.mgmtTab = null; }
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
  /* تب پیش‌فرض = اولین تبی که در نوار دیده می‌شود (با ترتیب و پنهان‌بودنِ تنظیمات منو) */
  const shown = tabs.length ? menuApplyTabs(tabs.map(t=>[t[0], t[1]]), d.setter) : [];
  if(!shown.find(t=>t[0]===tab)) tab = shown[0] ? shown[0][0] : (tabs[0] ? tabs[0][0] : null);
  const cur = tabs.find(t=>t[0]===tab);
  state.leaf = cur ? cur[3] : null;
  state.permTab = cur && id!=='reports' ? { base:cur[3], key:tabKey(id, cur[0]) } : null;
  /* حوزهٔ تک‌تب (مثل «خرید») نوار تب ندارد */
  const tabsHtml = tabs.length > 1 ? stdTabsHtml(tabs.map(t=>[t[0], t[1]]), tab, d.setter) : '';
  const title = d.title + (d.titleSuffix ? d.titleSuffix() : '');
  return hubRender(title, tabsHtml, ()=> cur ? cur[4]() : pageShell({ body:'<div class="tf-note">دسترسی به هیچ بخشی از این قسمت ندارید.</div>' }), cur ? cur[5] : null);
}
function setPerfTab(t){ state.perfTab = t; render(); }
function setAcctTab(t){ state.acctTab = t; render(); }
function setMgmtTab(t){ state.page = 'perf'; state.perfTab = t; render(); }
function setCrmTab(t){ state.crmTab = t; render(); }
function setPersonTab(t){ state.personTab = t; render(); }
function setRepTab(t){ state.repTab = t; render(); }
function setDocsTab(t){ state.docsTab = t; render(); }
function activitiesModalsHtml(){ return `${protocolBankModalHtml()}${checklistFormHtml()}${formEntityHtml()}${usageListHtml()}`; }
function mkFormsHtml(){ return mkLeadFormHtml() + mkInteractionFormHtml() + mkCampaignFormHtml() + mkAdFormHtml() + mkChannelFormHtml() + mkAttrFormHtml() + mkLostReasonsFormHtml(); }
function invReady(fn){ return !INV.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات…</div>` }) : fn(); }
function finReady(fn){ return !FIN.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات مالی…</div>` }) : fn(); }

/* ---- عملکرد › اسناد: پروتکل‌ها، فرم‌ها، چک‌لیست‌ها ---- */
/* مدیریت › فرایند: زیرتب‌های فرایند، پروتکل، فرم، چک‌لیست */
function pageDocsTab(){
  /* فاز ۱ فرم یکپارچه: پروتکل و چک‌لیست داخل هر فرم‌اند؛ همه در «بانک فرم‌ها» */
  const tabs = [['list','فرایند'], ['routines','کارهای دوره‌ای'], ['bank','بانک فرم‌ها'], ['recent','تازه‌ترین پروتکل‌ها']];
  let tab = ['protocols','forms','checklists'].includes(state.docsTab) ? 'bank' : state.docsTab; if(!tabs.find(t=>t[0]===tab)) tab = 'list';
  if(HUB_CTX) HUB_CTX.subTabs = stdTabsHtml(tabs, tab, 'setDocsTab');
  return ({ list:pageActivitiesTab, routines:pageRoutinesTab, bank:pageFormsBank, recent:pageRecentProtocols })[tab]();
}
/* تازه‌ترین پروتکل‌ها: نوشته یا به‌روزشده، جدیدترین اول (برای اعلام مطالعه به کارکنان) */
function pageRecentProtocols(){
  const formOf = p => { const f = allForms().find(f=>formProtocols(f.key).some(x=>String(x.id)===p.id)); return f ? f.label : ''; };
  const last = p => p.updatedAt || p.createdAt || '';
  const isNew = p => p.createdAt && (!p.updatedAt || p.updatedAt.slice(0, 10)===p.createdAt.slice(0, 10));
  const when = t => { if(!t) return '—'; const f = isoToFaDateTime(t); return `<span class="num">${f.date}${f.time ? ' '+f.time : ''}</span>`; };
  const list = PROTOCOLS.filter(last).sort((a, b)=>last(b).localeCompare(last(a)));
  const cols = [
    { id:'date', label:'تاریخ', sort:last, text:p=>last(p), cell:p=>when(last(p)) },
    { id:'title', label:'پروتکل', align:'right', strong:true, filter:true, sort:p=>p.title, text:p=>p.title, cell:p=>p.title },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'],['new','جدید'],['upd','به‌روزرسانی']], match:(p,v)=>(isNew(p)?'new':'upd')===v, text:p=>isNew(p)?'جدید':'به‌روزرسانی', cell:p=>isNew(p) ? stPill('جدید','g') : stPill('به‌روزرسانی','b') },
    { id:'form', label:'فرم', filter:true, text:formOf, cell:p=>formOf(p)||'—' },
    { id:'by', label:'توسط', filter:true, text:p=>(userById(p.updatedBy)||{}).fullName||'', cell:p=>(userById(p.updatedBy)||{}).fullName||'—' },
  ];
  return pageShell({ title:'تازه‌ترین پروتکل‌ها', tableKey:'recentProtocols', tools:dtSearchBoxHtml('recentProtocols', cols), body:`
    ${dentikTable('recentProtocols', { cols, list, emptyText:'هنوز تاریخی برای پروتکل‌ها ثبت نشده', rowClick:p=>`openProtocolBankModal('${p.id}')` })}
    <div class="tf-note">هر پروتکلی که نوشته یا ویرایش شود اینجا بالای فهرست می‌آید؛ پروتکل‌های قدیمی‌تر فقط اگر در تاریخچهٔ ثبت‌ها باشند تاریخ دارند.</div>` });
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
