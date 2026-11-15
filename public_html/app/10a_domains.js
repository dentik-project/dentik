/* ======================= منوی اصلی: حوزه‌ها و تب‌هایشان (فاز ۲الف) =======================
   هر گزینهٔ منو یک «حوزه» است و تب‌هایش همان صفحه‌های قبلی‌اند که اینجا مستقیم صدا زده می‌شوند (بدون hub تو در تو).
   هر تب: [id, label, دسترسی, صفحهٔ قدیمی (برای pageIs و بارگذاری داده), رندر, حالت تب‌های داخلی]
     حالت تب‌های داخلی: 'hide' = تب‌های خود صفحه نمایش داده نمی‌شوند، 'sub' = در ردیف دوم زیر تب‌های حوزه.
   کلید state هر حوزه (key) در صورت امکان همان کلید قبلی است تا فراخوانی‌هایی مثل setFinTab('cheques') همچنان کار کنند. */
const DOMAINS = {
  /* کارها: کار روزانه (تسک، تقویم) تا برنامه‌ریزی (جلسه، هدف، فرایند) — «مدیریت» قبلی اینجا آمده */
  perf: { title:'عملیات', key:'perfTab', setter:'setPerfTab', tabs:[
    ['tasks','تسک', ()=>perm('task.view'), 'meetingActionsAdmin', ()=>{ state.tasksViewTab = 'list'; return pageMeetingActionsAdmin(); }, 'hide'],
    ['calendar','تقویم', ()=>perm('task.view'), 'meetingActionsAdmin', ()=>{ state.tasksViewTab = 'calendar'; return pageMeetingActionsAdmin(); }, 'hide'],
    ['okr','هدف', ()=>perm('objective.view'), 'okr', ()=>pageOkr()],
    ['meetings','جلسه', ()=>perm('meeting.view'), 'meetings', ()=>pageMeetings()],
    /* فرایند و اسناد آن (پروتکل، فرم، چک‌لیست) در زیرتب‌ها؛ تب «اجرا» فعلاً از منو برداشته شده (pageRunsTab) */
    ['processes','فرایند', ()=>perm('process.view'), 'activities', ()=>pageDocsTab(true) + activitiesModalsHtml()],
    /* سیستم فرایند جدید و مینیمال (app/09b_bpm.js)؛ اگر تأیید شد جای «فرایند» را می‌گیرد */
    ['lab','آزمایشی', ()=>perm('process.view') || perm('protocol.view'), 'activities', ()=>pageBpm()],
  ]},
  person: { title:'شخص', key:'personTab', setter:'setPersonTab', pre:()=>{ if(canFin()){ finEnsure(); invEnsure(); } if(canMk() && !MK.loaded) loadMkData().then(render); if(canHrAny() && typeof hrEnsure==='function') hrEnsure(); }, tabs:[
    ['lead','لید', ()=>seeAny('lead'), 'persons', ()=>pagePersons('lead')],
    ['customer','مشتری', ()=>seeAny('customer'), 'persons', ()=>pagePersons('customer')],
    ['supplier','تأمین‌کننده', ()=>seeAny('supplier'), 'persons', ()=>pagePersons('supplier')],
    /* کارمند: همان جدول کارکنان منابع انسانی (برای کسی که منابع انسانی را می‌بیند) */
    /* اشخاص از نوع کارمند: با پروندهٔ کارمندی (منابع انسانی) جدول کارکنان، وگرنه فهرست شخص‌ها با دسترسی «مشتری» */
    /* دسترسی جدا: شخص › کارمند (personEmployee، 0047) */
    ['employee','کارمند', ()=>seeAny('personEmployee'), 'persons', ()=>perm('employee.all') ? hrReady(hrEmployeesHtml) : pagePersons('employee')],
  ]},
  /* تأمین: فاکتورهای خرید + کالا و انبار (حواله، انبار، کالا، دسته‌بندی، موجودی، گردش، برنامهٔ خرید) */
  /* محصول: کالا و انبار (بعد از شخص)؛ تأمین فقط خرید و برنامهٔ تأمین */
  /* کالا (کالا و انبار در یک منو): اول کار روزانهٔ انبار، بعد اطلاعات پایه */
  /* انبار: سند انبار، انبارها و اموال (کاردکس و گردش کالا در «گزارش › انبار») */
  goods: { title:'انبار', key:'goodsTab', setter:'setGoodsTab', pre:()=>{ invEnsure(); if(canFin()) finEnsure(); }, tabs:[
    ['docs','سند انبار', ()=>STOCK_DOC.some(seeAny), 'purchasing', ()=>invReady(invDocsHtml)],
    ['warehouses','انبار', ()=>perm('warehouse.view'), 'purchasing', ()=>invReady(settingsWarehousesHtml)],
    ['assets','اموال', ()=>perm('asset.view'), 'purchasing', ()=>pageAssetsTab()],
  ]},
  /* محصول: اطلاعات پایهٔ کالاها و خدمات (جدول جدا)، دسته‌بندی و سریال */
  prod: { title:'محصول', key:'prodTab', setter:'setProdTab', pre:()=>{ invEnsure(); if(canFin()) finEnsure(); }, tabs:[
    ['products','کالا', ()=>perm('product.view'), 'products', ()=>{ state.productsKind = 'goods'; return pageProducts(); }],
    ['services','خدمات', ()=>perm('product.view'), 'products', ()=>{ state.productsKind = 'services'; return pageProducts(); }],
    ['categories','دسته‌بندی', ()=>seeAny('productCategory'), 'products', ()=>pageProductCategoriesTab()],
    ['pricelist','لیست قیمت', ()=>perm('priceBuy.view') || perm('priceSell.view') || perm('priceService.view') || perm('priceBuy.edit') || perm('priceSell.edit') || perm('priceService.edit'), 'products', ()=>pagePriceListTab()],
    ['serials','سریال', ()=>perm('serial.view'), 'products', ()=>pageSerialsTab()],
  ]},
  /* خرید: خرید ← برگشت از خرید ← برنامهٔ خرید (در 10h)؛ تأمین‌کننده‌ها در «شخص» */
  product: { title:'خرید', key:'invTab', setter:'setInvTab', pre:()=>{ invEnsure(); if(canFin()) finEnsure(); if(!SALES.length && canSales()) loadSales().then(render); }, tabs:[
    ['purchases','فاکتور خرید', ()=>seeAny('purchaseInvoice'), 'purchasing', ()=>invReady(invPurchasesHtml)],
    ['returns','برگشت از خرید', ()=>seeAny('purchaseReturn'), 'purchasing', ()=>invReady(()=>pageReturnsTab('purchase'))],
  ]},
  /* معامله: همهٔ اسناد تجاری — پیش‌فاکتور، فاکتور فروش، فاکتور خرید، خدمات و برگشت‌ها */
  sale: { title:'فروش', defaultTab:'sales', key:'salesHubTab', setter:'setSalesHubTab', pre:()=>{ if(canFin()) finEnsure(); if(canInv()) invEnsure(); if(canMk() && !MK.loaded) loadMkData().then(render); }, tabs:[
    ['proforma','پیش‌فاکتور', ()=>seeAny('proforma'), 'sales', ()=>pageSales('proforma')],
    ['sales','فاکتور فروش', ()=>seeAny('saleInvoice'), 'sales', ()=>pageSales('invoice')],
    ['returns','برگشت از فروش', ()=>seeAny('saleReturn'), 'sales', ()=>pageReturnsTab('sale')],
  ]},
  /* خدمات: فرم خدمات (فرایند خدمات)، فاکتور خدمات (فاکتوری که همهٔ ردیف‌هایش خدمت است؛ در گزارش‌ها جدا از فروش کالا) و گارانتی */
  svc: { title:'خدمات', key:'svcTab', setter:'setSvcTab', pre:()=>{ if(canFin()) finEnsure(); if(canInv()) invEnsure(); }, tabs:[
    ['form','فرم خدمات', ()=>seeAny('serviceForm'), 'services', ()=>pageServicesTab()],
    ['invoices','فاکتور خدمات', ()=>seeAny('serviceInvoice'), 'sales', ()=>pageSales('service')],
    ['warranties','گارانتی', ()=>perm('warranty.view'), 'sales', ()=>pageWarrantiesTab()],
  ]},
  /* CRM: فرصت ← اقدام ← یادداشت ← نظرسنجی (بعد از فروش) */
  crm: { title:'فرصت', key:'crmTab', setter:'setCrmTab', pre:()=>{ if(!MK.loaded) loadMkData().then(render); }, tabs:[
    ['leads','فرصت', ()=>seeAny('opportunity'), 'marketingLab', ()=>mkLeadsHtml() + mkFormsHtml()],
    ['actions','اقدام', ()=>seeAny('crmAction'), 'marketingLab', ()=>crmActionsHtml('rest') + mkFormsHtml()],
    ['notes','یادداشت', ()=>seeAny('note'), 'marketingLab', ()=>crmNotesHtml() + mkFormsHtml()],
    ['surveys','نظرسنجی', ()=>seeAny('survey'), 'surveys', ()=>pageSurveysTab()],
    ['happy','هپی کال', ()=>seeAny('crmAction'), 'marketingLab', ()=>crmActionsHtml('happy') + mkFormsHtml()],
  ]},
  /* بازاریابی: کمپین، تبلیغات، کانال، برندینگ؛ داشبورد «یک‌نگاه» در گزارش › مارکتینگ */
  mkt: { title:'بازاریابی', key:'mkTab', setter:'setMkTab', pre:()=>{ if(!MK.loaded) loadMkData().then(render); }, tabs:[
    ['campaigns','کمپین', ()=>perm('campaign.view'), 'marketingLab', ()=>mkCampaignsHtml() + mkFormsHtml()],
    ['ads','تبلیغات', ()=>perm('ad.view'), 'marketingLab', ()=>mkAdsHtml() + mkFormsHtml()],
    ['channels','کانال', ()=>perm('channel.view'), 'marketingLab', ()=>mkChannelsHtml() + mkFormsHtml()],
    /* برندینگ (برندبوک، تجربه مشتری، بخش‌بندی) به «عملیات › اسناد › استراتژی» رفت (0128) */
  ]},
  finance: { title:'مالی', key:'finTab', setter:'setFinTab', pre:()=>{ finEnsure(); if(FIN.loaded && !SALES.length && !state.finSalesLoaded){ state.finSalesLoaded = true; Promise.all([loadSales(), loadCustomers()]).then(render); } },
    titleSuffix:()=> !FIN.allUnits && finMyUnitId() ? ` — ${finUnitName(finMyUnitId())}` : '', tabs:[
    ['receipts','دریافت', ()=>seeAny('receipt'), 'finance', ()=>finReady(()=>finTxnsHtml('receipt'))],
    ['payments','پرداخت', ()=>seeAny('payment'), 'finance', ()=>finReady(()=>finTxnsHtml('payment'))],
    ['transfers','انتقال', ()=>seeAny('transfer'), 'finance', ()=>finReady(()=>finTxnsHtml('transfer'))],
    ['cheques','چک', ()=>seeAny('cheque'), 'finance', ()=>finReady(finChequesHtml)],
    ['petty','تنخواه', ()=>perm('petty.view'), 'finance', ()=>finReady(pettyHtml)],
    ['accounts','حساب', ()=>perm('finAccount.view') || perm('finCategory.view'), 'finance', ()=>finReady(finAccountsHtml)],
    ['budget','بودجه', ()=>perm('budget.view'), 'finance', ()=>finReady(finBudgetHtml)],
  ]},
  /* حسابداری: درخت حساب‌ها (کدینگ سه‌سطحی)، اسناد حسابداری، بودجه و تنظیمات مالی */
  acct: { title:'حسابداری', key:'acctTab', setter:'setAcctTab', pre:()=>{ finEnsure(); invEnsure(); if(perm('payroll.view')) hrEnsure(); }, tabs:[
    ['journal','سند حسابداری', ()=>seeAny('journal') && FIN.allUnits, 'finance', ()=>finReady(()=>{ RPT_MEMO = null; return rptJournalHtml(true); })],
    ['coa','درخت حساب', ()=>perm('coa.view'), 'finance', ()=>finReady(finCoaHtml)],
    ['approve','تأیید اسناد', ()=>perm('approval.view') && (perm('approval.reconcile') || perm('approval.lock')), 'finance', ()=>finReady(finApproveHtml)],
  ]},
  /* تب‌های گزارش در 10d_reports_more.js (RPT_TABS) ساخته می‌شوند */
  reports: { title:'گزارش', key:'repTab', setter:'setRepTab', tabs:[] },
};
/* صفحه‌هایی که داده‌شان برای هر حوزه بارگذاری می‌شود (همان شاخه‌های قبلی nav) */
const DOMAIN_LOADS = {
  perf:['meetingActionsAdmin','activities'], crm:['marketingLab','salesHub'], person:['salesHub'], goods:['purchasing','products'], prod:['purchasing','products'], product:['purchasing','products'], svc:['salesHub','products'], 
  mkt:['marketingLab','brandingSegmentation','salesHub'], sale:['salesHub','marketingLab'], finance:['finance'], acct:['finance','purchasing'], reports:['purchasing','marketingLab','customerReports','finance','meetingActionsAdmin','activities','okr'],
};
/* آدرس‌ها و فراخوانی‌های قدیمی ← حوزه و تب تازه */
const LEGACY_PAGES = {
  meetingActionsAdmin:['perf','tasks'], calendar:['perf','calendar'], processes:['perf','processes'], okr:['perf','okr'], meetings:['perf','meetings'], activities:['perf','processes'], mgmt:['perf',null],
  site:['comm','site'], sms:['comm','sms'],
  products:['prod','products'], purchasing:['product',null],
  marketingLab:['mkt',null], marketingHub:['reports','mkt'], purchase:['product','purchases'], ads:['mkt','ads'], customers:['mkt','channels'], brandingSegmentation:['perf','docs'],
  salesHub:['sale',null], persons:['person','customer'], sales:['sale','sales'], services:['svc','form'], surveys:['crm','surveys'],
  customerReports:['reports','sales'],
};
/* تب‌هایی که در حوزهٔ تازه جای دیگری دارند (همان کلید state با مقدار قدیمی) */
const LEGACY_TABS = {
  mkt:{ brand:['perf','docs'], notes:['crm','notes'], leads:['crm','leads'], surveys:['crm','surveys'], attribution:['reports','mkt'], overview:['reports','mkt'], reports:['reports','mkt'] },
  perf:{ runs:['perf','processes'] },
  product:{ suppliers:['person','supplier'], profit:['reports','product'], products:['prod','products'], categories:['prod','categories'], stock:['reports','product'], adjust:['goods','adjust'], warehouses:['goods','warehouses'], docs:['goods','docs'] },
  goods:{ products:['prod','products'], categories:['prod','categories'], serials:['prod','serials'] },
  acct:{ budget:['finance','budget'], settings:['settingsHub','finance'] },
  reports:{ costs:['reports','statements'], sale:['reports','sales'], finance:['reports','statements'], customers:['reports','sales'], books:['reports','statements'], arap:['reports','statements'] },
  finance:{ reports:['reports','finance'], settings:['settingsHub','finance'], txns:['finance','receipts'], categories:['acct','coa'] },
  hr:{ payroll:['finance','payroll'] },
  sale:{ purchases:['product','purchases'], leads:['crm','leads'], products:['prod','products'], persons:['person','customer'], surveys:['crm','surveys'], services:['svc','form'], warranties:['svc','warranties'] },
  settingsHub:{ warehouses:['goods','warehouses'] },
};
/* قیف فروش قبلاً تب «بازاریابی» قدیمی بود: همان دو شرط (دیدن بازاریابی قدیمی + دیدن قیف) */
function funnelReportAllowed(){ return permAny(['ad.view','report.mkt']) && (canMk() || canSales()); }
function pageIs(p){ return state.page===p || state.leaf===p; }
/* تب دیده می‌شود که کاربر «مشاهدهٔ» بخشِ آن را داشته باشد (شرط هر تب در همان تعریف)؛ حوزه با دست‌کم یک تب در منو می‌آید */
function domainTabs(id){ return DOMAINS[id].tabs.filter(t=>t[2]()); }
function domainVisible(id){ return domainTabs(id).length > 0; }
/* صفحه یا تب قدیمی را به جای تازه‌اش می‌برد؛ true یعنی state.page عوض شد */
function normalizeLegacyPage(){
  const p = state.page;
  if(p==='meetingActionsAdmin' && state.tasksViewTab==='calendar'){ state.page = 'perf'; state.perfTab = 'calendar'; return true; }
  if(p==='activities' && state.actMainTab==='protocols'){ state.page = 'perf'; state.perfTab = 'docs'; state.opsDocsTab = 'protocol'; return true; }
  if(p==='activities' && ['forms','checklists'].includes(state.actMainTab)){ state.page = 'perf'; state.perfTab = 'processes'; state.docsTab = state.actMainTab; return true; }
  if(p==='brandingSegmentation' || (p==='mkt' && state.mkTab==='brand')){ state.opsDocsTab = 'strategy'; state.stratView = state.brandSegTab==='cx' ? 'cx' : state.brandSegTab==='segments' ? 'segments' : null; }
  if(p==='perf' && state.perfTab==='processes' && state.docsTab==='protocols'){ state.perfTab = 'docs'; state.opsDocsTab = 'protocol'; state.docsTab = null; }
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
  /* حوزهٔ تک‌تب (مثل «خرید») نوار تب ندارد */
  const tabsHtml = tabs.length >= 1 ? stdTabsHtml(tabs.map(t=>[t[0], t[1]]), tab, d.setter) : '';
  const title = d.title + (d.titleSuffix ? d.titleSuffix() : '');
  return hubRender(title, tabsHtml, ()=> cur ? cur[4]() : pageShell({ body:'<div class="tf-note">دسترسی به هیچ بخشی از این قسمت ندارید.</div>' }), cur ? cur[5] : null);
}
function setPerfTab(t){ state.perfTab = t; render(); }
function setAcctTab(t){ state.acctTab = t; render(); }
function setMgmtTab(t){ state.page = 'perf'; state.perfTab = t; render(); }
function setCrmTab(t){ state.crmTab = t; render(); }
function setProdTab(t){ state.prodTab = t; render(); }
function setSvcTab(t){ state.svcTab = t; render(); }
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
  /* فرایند / پروتکل / فرم / چک‌لیست / اجرا؛ پروتکل، فرم و چک‌لیست فقط از داخل خود فرایند ساخته می‌شوند (این تب‌ها فهرست و ویرایش‌اند) */
  /* پروتکل‌ها به «عملیات › اسناد» رفتند (0128) */
  const tabs = [['list','فرایند'], ['forms','فرم'], ['checklists','چک‌لیست'], ['runs','اجرا']];
  let tab = state.docsTab==='bank' ? 'forms' : state.docsTab; if(!tabs.find(t=>t[0]===tab)) tab = 'list';
  if(HUB_CTX) HUB_CTX.subTabs = stdTabsHtml(tabs, tab, 'setDocsTab');
  return ({ list:pageActivitiesTab, protocols:()=>pdBankTab('protocol'), forms:()=>pdBankTab('form'), checklists:()=>pdBankTab('checklist'), runs:pageRunsTab })[tab]();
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
  return processRunListPageHtml({ title:'اجراها', tableKey:'runs', proc, canManage:perm('process.view'), itemLabel:'اجرا', extraTools:picker,
    emptyProcMsg:'هنوز فرایندی تعریف نشده — از تب «فرایندها» بسازید.', emptyListMsg:'این فرایند در این بازه اجرایی ندارد' });
}
/* ---- گزارش‌ها › بازاریابی: گزارش بازاریابی و قیف فروش ---- */
/* ---- محصول › دسته‌بندی ---- */
function pageProductCategoriesTab(){
  /* یک جدول: «نوع محصول» (کالا / خدمات) سرتیتر هر بخش و دسته‌بندی‌های همان نوع زیرش؛ فرم «+ دسته‌بندی» نوع را انتخاب می‌کند */
  const GL = { stock:'کالا', service:'خدمات' }, list = [];
  PRODUCT_CATEGORIES.forEach(c=>{ if(c.kind==='both' || c.kind==='stock') list.push({ c, grp:'stock' }); if(c.kind==='both' || c.kind==='service') list.push({ c, grp:'service' }); });
  const cnt = new Map(); PRODUCTS.forEach(p=>{ const k = (p.isStock===false ? 's' : 'g') + '|' + p.category; cnt.set(k, (cnt.get(k)||0) + 1); });
  const n = r => cnt.get((r.grp==='service' ? 's' : 'g') + '|' + r.c.name) || 0;
  const cols = [
    { id:'grp', label:'نوع محصول', filter:'select', options:[['all','همه'],['stock','کالا'],['service','خدمات']], match:(r, v)=>r.grp===v, sort:r=>r.grp, text:r=>GL[r.grp], cell:r=>stPill(GL[r.grp], r.grp==='stock' ? 'b' : 'g') },
    { id:'code', label:'کد', sort:r=>+r.c.code||0, text:r=>r.c.code||'', cell:r=>r.c.code ? `<span class="num">${faDigits(r.c.code)}</span>` : '—' },
    { id:'name', label:'دسته‌بندی', align:'right', strong:true, sort:r=>r.c.name, filter:true, text:r=>r.c.name, cell:r=>r.c.name },
    { id:'count', label:'تعداد محصول', sort:n, text:n, cell:r=>fmtNum(n(r)) },
  ];
  const canEdit = perm('product.edit') || perm('product.create');
  return pageShell({ title:'دسته‌بندی', tableKey:'productCategories', tools:`${dtSearchBoxHtml('productCategories', cols)}${canEdit ? `<button class="btn" onclick="openSimpleForm('category')">+ دسته‌بندی</button>` : ''}`, body:
    dentikTable('productCategories', { cols, list, select:false, groups:[{ label:'کالا', test:r=>r.grp==='stock' }, { label:'خدمات', test:r=>r.grp==='service' }], emptyText:'هنوز دسته‌بندی‌ای تعریف نشده', rowClick: canEdit ? r=>`openSimpleForm('category',${r.c.id})` : null }) });
}
/* برچسب رنگی کوچک برای وضعیت‌ها و نوع‌ها: g سبز، a کهربایی، r قرمز، b آبی، n خنثی */
function stPill(text, tone){ return `<span class="st-pill st-${tone||'n'}">${text}</span>`; }
