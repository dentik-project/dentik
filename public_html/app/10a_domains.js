/* ======================= منوی اصلی: حوزه‌ها و تب‌هایشان (فاز ۲الف) =======================
   هر گزینهٔ منو یک «حوزه» است و تب‌هایش همان صفحه‌های قبلی‌اند که اینجا مستقیم صدا زده می‌شوند (بدون hub تو در تو).
   هر تب: [id, label, دسترسی, صفحهٔ قدیمی (برای pageIs و بارگذاری داده), رندر, حالت تب‌های داخلی]
     حالت تب‌های داخلی: 'hide' = تب‌های خود صفحه نمایش داده نمی‌شوند، 'sub' = در ردیف دوم زیر تب‌های حوزه.
   کلید state هر حوزه (key) در صورت امکان همان کلید قبلی است تا فراخوانی‌هایی مثل setFinTab('cheques') همچنان کار کنند. */
const DOMAINS = {
  perf: { title:'عملکرد', key:'perfTab', setter:'setPerfTab', tabs:[
    ['tasks','تسک‌ها', ()=>hasPerm('meetingActionsAdmin'), 'meetingActionsAdmin', ()=>{ state.tasksViewTab = 'list'; return pageMeetingActionsAdmin(); }, 'hide'],
    ['calendar','تقویم', ()=>hasPerm('meetingActionsAdmin'), 'meetingActionsAdmin', ()=>{ state.tasksViewTab = 'calendar'; return pageMeetingActionsAdmin(); }, 'hide'],
    ['okr','اهداف', ()=>hasPerm('okr'), 'okr', ()=>pageOkr()],
    ['meetings','جلسات', ()=>hasPerm('meetings'), 'meetings', ()=>pageMeetings()],
    ['processes','فرایندها', ()=>hasPerm('activities'), 'activities', ()=>pageActivitiesTab() + activitiesModalsHtml()],
    ['runs','اجراها', ()=>hasPerm('activities'), 'activities', ()=>pageRunsTab()],
    ['docs','اسناد', ()=>hasPerm('activities'), 'activities', ()=>pageDocsTab() + activitiesModalsHtml()],
  ]},
  product: { title:'محصول', key:'invTab', setter:'setInvTab', pre:()=>{ invEnsure(); if(hasPerm('finance')) finEnsure(); }, tabs:[
    ['products','محصولات', ()=>hasPerm('products'), 'products', ()=>pageProducts()],
    ['purchases','خریدها', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invPurchasesHtml)],
    ['adjust','گردش‌ها', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invMovesHtml)],
    ['stock','موجودی‌ها', ()=>hasPerm('purchasing'), 'purchasing', ()=>invReady(invStockHtml)],
  ]},
  mkt: { title:'بازاریابی', key:'mkTab', setter:'setMkTab', pre:()=>{ if(!MK.loaded) loadMkData().then(render); }, tabs:[
    ['overview','یک‌نگاه', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkOverviewHtml() + mkFormsHtml()],
    ['campaigns','کمپین‌ها', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkCampaignsHtml() + mkFormsHtml()],
    ['ads','تبلیغات', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkAdsHtml() + mkFormsHtml()],
    ['channels','کانال‌ها', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>mkChannelsHtml() + mkFormsHtml()],
    ['brand','برندبوک', ()=>hasPerm('brandingSegmentation'), 'brandingSegmentation', ()=>pageBrandingSegmentation(), 'sub'],
  ]},
  sale: { title:'فروش', key:'salesHubTab', setter:'setSalesHubTab', tabs:[
    ['persons','اشخاص', ()=>hasPerm('persons'), 'persons', ()=>pagePersons()],
    ['leads','فرصت‌ها', ()=>hasPerm('marketingLab'), 'marketingLab', ()=>{ if(!MK.loaded) loadMkData().then(render); return mkLeadsHtml() + mkFormsHtml(); }],
    ['sales','فروش‌ها', ()=>hasPerm('sales'), 'sales', ()=>pageSales()],
    ['services','خدمات', ()=>hasPerm('services'), 'services', ()=>pageServicesTab()],
    ['surveys','نظرسنجی‌ها', ()=>hasPerm('surveys'), 'surveys', ()=>pageSurveysTab()],
  ]},
  finance: { title:'مالی', key:'finTab', setter:'setFinTab', pre:()=>{ finEnsure(); if(FIN.loaded && !SALES.length && !state.finSalesLoaded){ state.finSalesLoaded = true; Promise.all([loadSales(), loadCustomers()]).then(render); } },
    titleSuffix:()=> !FIN.allUnits && finMyUnitId() ? ` — ${finUnitName(finMyUnitId())}` : '', tabs:[
    ['txns','تراکنش‌ها', ()=>hasPerm('finance'), 'finance', ()=>finReady(finTxnsHtml)],
    ['cheques','چک‌ها', ()=>hasPerm('finance'), 'finance', ()=>finReady(finChequesHtml)],
    ['accounts','حساب‌ها', ()=>hasPerm('finance'), 'finance', ()=>finReady(finAccountsHtml)],
    ['categories','سرفصل‌ها', ()=>hasPerm('finance') && finCan('settings'), 'finance', ()=>finReady(finCategoriesHtml)],
    ['budget','بودجه', ()=>hasPerm('finance'), 'finance', ()=>finReady(finBudgetHtml)],
  ]},
  reports: { title:'گزارش‌ها', key:'repTab', setter:'setRepTab', tabs:[
    ['product','محصول', ()=>rptGroupVisible('product'), 'purchasing', ()=>{ invEnsure(); if(hasPerm('finance')) finEnsure(); return pageRptGroup('product'); }],
    ['mkt','بازاریابی', ()=>hasPerm('marketingLab') || funnelReportAllowed(), 'marketingLab', ()=>pageMktReportsTab()],
    ['sale','فروش', ()=>rptGroupVisible('sale'), 'customerReports', ()=>{ invEnsure(); if(hasPerm('finance')) finEnsure(); return pageRptGroup('sale'); }],
    ['finance','مالی', ()=>hasPerm('finance') && FIN.allUnits, 'finance', ()=>{ finEnsure(); invEnsure(); return finReady(()=>pageRptGroup('finance')); }],
  ]},
};
/* صفحه‌هایی که داده‌شان برای هر حوزه بارگذاری می‌شود (همان شاخه‌های قبلی nav) */
const DOMAIN_LOADS = {
  perf:['meetingActionsAdmin','activities'], product:['purchasing','products'], mkt:['marketingLab','brandingSegmentation'],
  sale:['salesHub','marketingLab'], finance:['finance'], reports:['purchasing','marketingLab','customerReports','finance'],
};
/* آدرس‌ها و فراخوانی‌های قدیمی ← حوزه و تب تازه */
const LEGACY_PAGES = {
  meetingActionsAdmin:['perf','tasks'], calendar:['perf','calendar'], processes:['perf','processes'], okr:['perf','okr'], meetings:['perf','meetings'], activities:['perf','processes'],
  products:['product','products'], purchasing:['product',null],
  marketingLab:['mkt',null], marketingHub:['mkt','overview'], ads:['mkt','ads'], customers:['mkt','channels'], brandingSegmentation:['mkt','brand'],
  salesHub:['sale',null], persons:['sale','persons'], sales:['sale','sales'], services:['sale','services'], surveys:['sale','surveys'],
  customerReports:['reports','sale'],
};
/* تب‌هایی که در حوزهٔ تازه جای دیگری دارند (همان کلید state با مقدار قدیمی) */
const LEGACY_TABS = {
  mkt:{ leads:['sale','leads'], notes:['sale','leads'], attribution:['mkt','overview'], reports:['reports','mkt'] },
  product:{ profit:['reports','product'] },
  reports:{},
  finance:{ reports:['reports','finance'], settings:['settingsHub','finance'] },
  sale:{ products:['product','products'] },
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
  if(p==='activities' && ['protocols','forms','checklists'].includes(state.actMainTab)){ state.page = 'perf'; state.perfTab = 'docs'; state.docsTab = state.actMainTab; return true; }
  const r = LEGACY_PAGES[p];
  if(r){ state.page = r[0]; if(r[1]) state[DOMAINS[r[0]].key] = r[1]; }
  const d = DOMAINS[state.page], moved = d && LEGACY_TABS[state.page] && LEGACY_TABS[state.page][state[d.key]];
  if(moved){
    state.page = moved[0];
    if(DOMAINS[moved[0]]) state[DOMAINS[moved[0]].key] = moved[1]; else if(moved[0]==='settingsHub') state.settingsHubTab = moved[1];
  }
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
  const tabsHtml = stdTabsHtml(tabs.map(t=>[t[0], t[1]]), tab, d.setter);
  const title = d.title + (d.titleSuffix ? d.titleSuffix() : '');
  return hubRender(title, tabsHtml, ()=> cur ? cur[4]() : pageShell({ body:'<div class="tf-note">دسترسی به هیچ بخشی از این قسمت ندارید.</div>' }), cur ? cur[5] : null);
}
function setPerfTab(t){ state.perfTab = t; render(); }
function setRepTab(t){ state.repTab = t; render(); }
function setDocsTab(t){ state.docsTab = t; render(); }
function setRepMktTab(t){ state.repMktTab = t; render(); }
function activitiesModalsHtml(){ return `${protocolBankModalHtml()}${checklistFormHtml()}${formEntityHtml()}${usageListHtml()}`; }
function mkFormsHtml(){ return mkLeadFormHtml() + mkInteractionFormHtml() + mkCampaignFormHtml() + mkAdFormHtml() + mkChannelFormHtml() + mkAttrFormHtml() + mkLostReasonsFormHtml(); }
function invReady(fn){ return !INV.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات…</div>` }) : fn(); }
function finReady(fn){ return !FIN.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات مالی…</div>` }) : fn(); }

/* ---- عملکرد › اسناد: پروتکل‌ها، فرم‌ها، چک‌لیست‌ها ---- */
function pageDocsTab(){
  const tabs = [['protocols','پروتکل‌ها'], ...(hasPerm('activityForms') ? [['forms','فرم‌ها']] : []), ['checklists','چک‌لیست‌ها']];
  let tab = state.docsTab; if(!tabs.find(t=>t[0]===tab)) tab = 'protocols';
  if(HUB_CTX) HUB_CTX.subTabs = stdTabsHtml(tabs, tab, 'setDocsTab');
  return ({ protocols:pageProtocolsBank, forms:pageFormsTab, checklists:pageChecklistsTab })[tab]();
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
  const tabs = [...(hasPerm('marketingLab') ? [['lab','گزارش بازاریابی']] : []), ...(funnelReportAllowed() ? [['funnel','قیف فروش']] : [])];
  let tab = state.repMktTab; if(!tabs.find(t=>t[0]===tab)) tab = tabs[0] ? tabs[0][0] : 'funnel';
  if(HUB_CTX && tabs.length > 1) HUB_CTX.subTabs = stdTabsHtml(tabs, tab, 'setRepMktTab');
  if(tab==='lab'){ if(!MK.loaded) loadMkData().then(render); return mkReportsHtml() + mkFormsHtml(); }
  return pageSalesFunnel();
}
