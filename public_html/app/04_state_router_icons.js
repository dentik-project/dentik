/* ======================= APP STATE ======================= */
function getCurrentPersianYM(){
  try{
    const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric', month:'long'});
    const parts = fmt.formatToParts(new Date());
    let year = (parts.find(p=>p.type==='year')||{}).value || YEARS[YEARS.length-1];
    let monthRaw = (parts.find(p=>p.type==='month')||{}).value || MONTHS[0];
    let month = MONTHS.find(m=> monthRaw.indexOf(m)!==-1) || MONTHS[0];
    if(!YEARS.includes(year)) year = YEARS[YEARS.length-1];
    return {year, month};
  }catch(e){
    return {year: YEARS[YEARS.length-1], month: MONTHS[0]};
  }
}
/* تاریخ امروز: ساختن Intl.DateTimeFormat گران است و در هر رندر ده‌ها بار صدا زده می‌شد؛ نتیجه تا ۳۰ ثانیه نگه داشته می‌شود (و یک شیء تازه برمی‌گردد تا تغییرِ دست‌ِ بیرون روی آن اثر نگذارد) */
let CUR_YMD_CACHE = null, CUR_YMD_AT = 0, CUR_YMD_FMT = null;
function getCurrentPersianYMD(){
  const now = Date.now();
  if(!CUR_YMD_CACHE || now - CUR_YMD_AT > 30000){ CUR_YMD_CACHE = getCurrentPersianYMDRaw(); CUR_YMD_AT = now; }
  return { ...CUR_YMD_CACHE };
}
function getCurrentPersianYMDRaw(){
  try{
    const fmt = CUR_YMD_FMT || (CUR_YMD_FMT = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric', month:'long', day:'numeric'}));
    const parts = fmt.formatToParts(new Date());
    let year = (parts.find(p=>p.type==='year')||{}).value || YEARS[YEARS.length-1];
    let monthRaw = (parts.find(p=>p.type==='month')||{}).value || MONTHS[0];
    let day = (parts.find(p=>p.type==='day')||{}).value || '1';
    let month = MONTHS.find(m=> monthRaw.indexOf(m)!==-1) || MONTHS[0];
    if(!YEARS.includes(year)) year = YEARS[YEARS.length-1];
    return {year, month, day: faDigits(day)};
  }catch(e){
    return {year: YEARS[YEARS.length-1], month: MONTHS[0], day:'۱'};
  }
}
const CUR_YM = getCurrentPersianYM();
let PROCESS_RUN_DETAIL = null;
let state = { page:'myMeetingActions', role:'ceo', currentUser:'p1', objId:null, krModal:null, deptFilter:'all', toast:null,
  deYear:'۱۴۰۵', reportType:'monthly', reportYearFrom:'۱۴۰۲', reportYearTo:'۱۴۰۵', reportYear: CUR_YM.year,
  shownReport:{type:'monthly', year:'۱۴۰۵'},
  chCompareMonth: CUR_YM.month,
  reportTab: 'comprehensive',
  activityModal:null, activityReportsTab:'department', activityReportsDept:DEPARTMENTS[0], activityReportsUser:'u1',
  calYear:CUR_YM.year, calMonth:CUR_YM.month, calScope:'mine', logModal:null, adModal:null,
  customerModal:null, purchaseModal:null, customerReportsTab:'comprehensive', customerReportYear:CUR_YM.year,
  mktEntryYear:CUR_YM.year, dataentryTab:'channels', channelMgmtOpen:false, mktAdModal:null,
  meetingModal:null, meetingDetailId:null, meetingActionModal:null, actionDetailId:null, meetingExpandedId:null,
  meetingsFilterDept:'all', meetingsFilterYear:CUR_YM.year, meetingsFilterMonth:CUR_YM.month,
  cartableAdminDept:'all', cartableAdminYear:CUR_YM.year, cartableAdminMonth:CUR_YM.month, cartableAdminStatus:'all', cartableAdminSchedStatus:'all',
  navOpen:{ marketing:false, customersgrp:false, meetingsgrp:true, activitiesgrp:false, reports:false, settings:false, dev:false }, userModal:false, roleModal:false, permsEditorRoleId:null, futureActionsOpen:false,
  actionOriginType:null, actionOriginId:null,
  actSortCol:null, actSortDir:'asc', actFilters:{department:'', title:'', type:'', schedule:'', owner:'', kpi:'', active:''}, actDeptTab:'all',
  actCalYear:CUR_YM.year, actCalMonth:CUR_YM.month, protocolEditActivityId:null, feedbackModal:false, activityParentId:null, actExpandedId:null, productModal:null, saleLineItems:null,
  actMainTab:'activities', protocolBankModal:null, protocolBankDraft:null, protoDraft:null,
  personsSearch:'', personsMenuOpenId:null, personHistoryId:null,
  productsSearch:'', productsMenuOpenId:null, salesSearch:'', salesMenuOpenId:null, saleDetailOpenId:null,
  saleModalOpen:false, saleModalCustomerId:null, saleModalEditId:null, quickAddProductOpen:false, quickAddProductForLine:null, salesYearFilter:null, personsYearFilter:null, adsYearFilter:null, adsMonthFilter:null, adTypeManagerOpen:false, productModalForSaleLine:null,
  personsDateFrom:null, personsDateTo:null, salesDateFrom:null, salesDateTo:null, resolveFeedbackId:null,
  salesRangeMode:null, salesRangePickStart:null, salesDateMenuOpen:false,
  calPageDate:null, calPageView:null, calViewMenuOpen:false, tasksScope:null,
  marketingHubTab:null, salesHubTab:null, settingsHubTab:null,
  myTasksFilterMenuOpen:false, myTasksFilter:null, feedbackAdminTab:null,
  okrKrTasksModal:null, okrOpenObjIds:[],
  saleModalOwnerOverride:null, saleModalCustomerOverride:null, saleModalProductReasonOverride:null, saleModalWhyUsOverride:null,
  customerModalFromSale:false, categoryManagerOpen:false,
  processDetailId:null, processModal:null, processRunModal:null, stepChecklistEditorId:null, runStepProtocolId:null,
  activityRunModal:null, activityRunLogId:null, activityRunStatus:null, activityRunStartDate:null,
  actRunProtocolIdx:null, actRunChecklistIdx:null, actRunFormIdx:null, actRunDueDateIdx:null,
  fieldBuilderId:null, fieldBuilderDraft:null, brandFieldsDraft:null, feedbackViewId:null, buAddModal:false, mktChAddModal:false, adTypeAddModal:false, globalSearchOpen:false, globalSearchQuery:'', meetingTasksOpenId:null, actHistoryId:null, taskProtocolOpen:false, activityRunCampaignId:null,
  okrExpandedObjId:null, okrExpandedKrId:null, okrObjModal:null, okrKrModal:null,
  authUser:null, loginError:'', mobileMenuOpen:false, mobileUserMenuOpen:false, changePasswordModal:false, changePasswordError:'',
  sidebarUserMenuOpen:false, profileModal:false,
  segmentModal:null, sourcingModal:null, brandSegTab:null, segOpenGroupIds:[], segmentGroupModal:null,
  priceUpdateModal:null, priceUpdateDraft:null };
function dentikToast(m){ const el=document.createElement('div'); el.className='dk-toast'; el.textContent=String(m); document.body.appendChild(el); setTimeout(()=>el.classList.add('out'),2600); setTimeout(()=>el.remove(),3000); }
window.alert = function(m){ dentikToast(m); };
/* ظاهر شیشه‌ای (پیش‌فرض) یا ساده — dentik-glass.css؛ مقدار اولیه را index.php پیش از رندر می‌گذارد */
function toggleLook(){ const d=document.documentElement; const next = d.getAttribute('data-look')==='glass' ? 'classic' : 'glass'; if(next==='glass') d.setAttribute('data-look','glass'); else d.removeAttribute('data-look'); try{ localStorage.setItem('dentik.look', next); }catch(e){} }
function toggleTheme(){ const d=document.documentElement; const next = d.getAttribute('data-theme')==='dark' ? 'light' : 'dark'; d.setAttribute('data-theme', next); try{ localStorage.setItem('dentik.theme', next); }catch(e){} }
try{ if(localStorage.getItem('dentik.theme')==='dark') document.documentElement.setAttribute('data-theme','dark'); }catch(e){}
let __toastTimer = null;
/* پیام هشدار هماهنگ با ظاهر برنامه به‌جای alert مرورگر (بدون قفل کردن صفحه)؛ پیام‌های پشت‌سرهم زیر هم می‌آیند. confirm همان پنجرهٔ مرورگر می‌ماند. */
function dkAlert(msg){
  try{
    let box = document.getElementById('dk-alerts');
    if(!box){ box = document.createElement('div'); box.id = 'dk-alerts'; document.body.appendChild(box); }
    const el = document.createElement('div'); el.className = 'dk-alert'; el.setAttribute('role', 'alert');
    const t = document.createElement('div'); t.className = 'dk-alert-t'; t.textContent = String(msg===undefined ? '' : msg);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn small'; b.textContent = 'باشه';
    const close = ()=>{ el.remove(); document.removeEventListener('keydown', onKey, true); };
    const onKey = e=>{ if((e.key==='Escape' || e.key==='Enter') && box.lastElementChild===el){ e.preventDefault(); e.stopPropagation(); close(); } };
    b.onclick = close; document.addEventListener('keydown', onKey, true);
    el.append(t, b); box.appendChild(el); setTimeout(()=>b.focus(), 30);
  }catch(e){ try{ window.__nativeAlert(msg); }catch(e2){} }
}
/* پرسش تأیید با ظاهر برنامه به‌جای confirm مرورگر: await dkConfirm('متن') ← true / false (Enter = تأیید، Esc = انصراف) */
/* پرسش یک‌خطی (به‌جای prompt مرورگر): متن + یک ورودی؛ خروجی رشته یا null */
function dkPrompt(msg, ph){
  return new Promise(res=>{
    const bg = document.createElement('div'); bg.className = 'dk-confirm-bg'; bg.setAttribute('role', 'dialog');
    const box = document.createElement('div'); box.className = 'dk-confirm';
    const t = document.createElement('div'); t.className = 'dk-confirm-t'; t.textContent = String(msg||'');
    const inp = document.createElement('input'); inp.type = 'text'; inp.placeholder = ph || ''; inp.style.cssText = 'width:100%;margin:8px 0 4px;height:38px;border:0;border-radius:10px;background:var(--field-bg,#F4F4F1);padding:0 12px;font:inherit;box-sizing:border-box';
    const row = document.createElement('div'); row.className = 'dk-confirm-b';
    const yes = document.createElement('button'); yes.type = 'button'; yes.className = 'btn'; yes.textContent = 'ثبت';
    const no = document.createElement('button'); no.type = 'button'; no.className = 'btn secondary'; no.textContent = 'انصراف';
    const done = v => { bg.remove(); res(v); };
    yes.onclick = ()=>done(inp.value.trim()); no.onclick = ()=>done(null); inp.onkeydown = e=>{ if(e.key==='Enter') done(inp.value.trim()); if(e.key==='Escape') done(null); };
    row.append(yes, no); box.append(t, inp, row); bg.append(box); document.body.appendChild(bg); setTimeout(()=>inp.focus(), 30);
  });
}
function dkConfirm(msg, o){
  o = o || {};
  return new Promise(res=>{
    const bg = document.createElement('div'); bg.className = 'dk-confirm-bg'; bg.setAttribute('role', 'dialog');
    const box = document.createElement('div'); box.className = 'dk-confirm';
    const t = document.createElement('div'); t.className = 'dk-confirm-t'; t.textContent = String(msg===undefined ? '' : msg);
    const row = document.createElement('div'); row.className = 'dk-confirm-b';
    const yes = document.createElement('button'); yes.type = 'button'; yes.className = 'btn'; yes.textContent = o.yes || 'تأیید';
    const no = document.createElement('button'); no.type = 'button'; no.className = 'btn secondary'; no.textContent = o.no || 'انصراف';
    const done = v=>{ document.removeEventListener('keydown', onKey, true); bg.remove(); res(v); };
    const onKey = e=>{ if(e.key==='Escape'){ e.preventDefault(); e.stopPropagation(); done(false); } else if(e.key==='Enter'){ e.preventDefault(); e.stopPropagation(); done(true); } };
    yes.onclick = ()=>done(true); no.onclick = ()=>done(false); bg.onclick = e=>{ if(e.target===bg) done(false); };
    document.addEventListener('keydown', onKey, true);
    row.append(yes, no); box.append(t, row); bg.appendChild(box); document.body.appendChild(bg); setTimeout(()=>yes.focus(), 30);
  });
}
window.__nativeAlert = window.alert.bind(window);
window.alert = dkAlert;
function showToast(msg){
  let el = document.getElementById('dk-simple-toast');
  if(!el){ el = document.createElement('div'); el.id = 'dk-simple-toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.style.display = 'block';
  if(__toastTimer) clearTimeout(__toastTimer);
  __toastTimer = setTimeout(()=>{ el.style.display = 'none'; }, 2200);
}


const HOME_PAGE = 'myMeetingActions';
/* ===== تاریخچهٔ مرورگر: هر صفحه/تب یک آدرس دارد (#/صفحه/تب) تا دکمهٔ Back و Forward مرورگر کار کند ===== */
const HUB_TAB_KEY = { finance:'finTab', perf:'perfTab', product:'invTab', goods:'goodsTab', mkt:'mkTab', sale:'salesHubTab', reports:'repTab', settingsHub:'settingsHubTab', feedbackAdmin:'feedbackAdminTab' };
let ROUTE_INITED = false, ROUTE_APPLYING = false;
function routeHash(){ const k = HUB_TAB_KEY[state.page]; return '#/' + state.page + (k && state[k] ? '/' + state[k] : ''); }
function parseRouteHash(h){
  const m = String(h||'').match(/^#\/([A-Za-z]+)(?:\/([A-Za-z_\-]+))?/);
  return m ? { page:m[1], tab:m[2]||'' } : null;
}
function routeAllowed(page){ const r = LEGACY_PAGES[page]; const n = NAV_MAIN.find(x=>x[0]===(r ? r[0] : page)); return !!(n && n[3]()); }
/* بعد از هر رندر: اگر صفحه/تب عوض شده، یک ورودی در تاریخچه ساخته می‌شود */
function syncRouteToUrl(){
  if(!state.authUser) return;
  const h = routeHash();
  if(location.hash === h) return;
  try{ if(ROUTE_INITED && !ROUTE_APPLYING) history.pushState(null, '', h); else history.replaceState(null, '', h); }catch(e){}
  ROUTE_INITED = true;
}
async function applyRouteFromUrl(){
  const r = parseRouteHash(location.hash);
  if(!r || !routeAllowed(r.page)) return false;
  /* فرم‌های باز با Back بسته می‌شوند (بدون ثبت، مثل دکمهٔ بستن) */
  const open = [...document.querySelectorAll('.sf[data-sf]')].map(el=>el.dataset.sf).reverse();
  for(const k of open){ try{ if((await stdFormDismiss(k))===false) return false; }catch(e){} }
  const k = HUB_TAB_KEY[r.page];
  if(k) state[k] = r.tab || null;
  ROUTE_APPLYING = true;
  try{ if(state.page===r.page) render(); else nav(r.page); }
  finally{ ROUTE_APPLYING = false; }
  return true;
}
window.addEventListener('popstate', ()=>{ if(state.authUser) applyRouteFromUrl(); });
function goHome(){ nav(HOME_PAGE); }
/* fromMenu: با زدن منو صفحه همیشه روی اولین تب (و اولین زیرتب) باز می‌شود */
function nav(page, fromMenu){
  if(page==='users' || page==='mktSettings') page = 'settingsHub';
  if(fromMenu) navResetTabs(page);
  state.page = page; state.objId=null; state.mobileMenuOpen = false; state.mobileUserMenuOpen = false; state.meetingDetailId = null;
  normalizeLegacyPage();
  page = state.page;
  navLoad(page);
  (DOMAIN_LOADS[page]||[]).forEach(navLoad);
  if(page==='settingsHub' && canFin()) finEnsure();
  render();
}
function navResetTabs(page){
  const d = typeof DOMAINS!=='undefined' && DOMAINS[page];
  if(d) state[d.key] = d.defaultTab && domainTabs(page).some(t=>t[0]===d.defaultTab) ? d.defaultTab : null;
  /* ورود به تنظیمات از منو همیشه از صفحهٔ اول (صفحهٔ دسترسی‌های نقش هم بسته می‌شود) */
  if(page==='settingsHub'){ state.settingsHubTab = null; state.settingsSubTab = null; state.permsEditorRoleId = null; state.permsEditorUserId = null; }
  ['docsTab','brandSegTab','repMktTab','actMainTab','tasksViewTab','siteTab','smsTab','hrShView','commTab','crmTab'].forEach(k=>{ state[k] = null; });
  if(page==='reports' && typeof RPT_GROUPS!=='undefined') Object.values(RPT_GROUPS).forEach(g=>{ state[g.key] = null; });
  state.rptDrill = null;
}
/* بارگذاری دادهٔ هر صفحه (برای حوزه‌ها: صفحه‌های قدیمیِ تب‌هایش — DOMAIN_LOADS) */
function navLoad(page){
  if(page==='users'||page==='settingsHub'){ loadUsersAndRoles().then(render); }
  if(page==='mktSettings'||page==='settingsHub'){ Promise.all([loadMktChannels(), loadChannelStats(), loadProducts(), loadProductCategories(), loadBusinessUnits(), loadAdTypes()]).then(render); }
  if(page==='feedbackAdmin'){ loadFeedbackList().then(render); }
  if(page==='activities'){
    Promise.all([loadActivities(), loadUsersAndRoles(), loadMeetingActions(), loadCustomers(), loadProducts()]).then(async()=>{ ACTIVITY_LOGS = await loadActivityLogs(); render(); });
  }
  if(page==='marketingLab'){ loadMkData().then(render); }
  if(page==='finance'){ Promise.all([loadFinData(), loadInvData(), loadCustomers(), loadSales(), loadProducts(), loadBusinessUnits()]).then(render); }
  if(page==='purchasing'){ Promise.all([loadInvData(), canFin() ? loadFinData() : null, loadCustomers(), loadSales(), loadProducts(), loadBusinessUnits()]).then(render); }
  if(page==='persons'||page==='products'||page==='sales'||page==='ads'||page==='customers'||page==='customerReports'||page==='marketingHub'||page==='marketingLab'||page==='salesHub'||page==='services'){
    Promise.all([loadCustomers(), loadUsersAndRoles(), loadMktChannels(), loadChannelStats(), loadMktAds(), loadProducts(), loadProductCategories(), loadSales(), loadAdTypes(), loadSegments(), loadBranding(), loadSourcingDecisions(), loadPriceSettings(), loadActivities(), loadMeetingActions()]).then(async()=>{ ACTIVITY_LOGS = await loadActivityLogs(); render(); });
  }
  if(page==='brandingSegmentation'){
    Promise.all([loadSegmentGroups(), loadSegments(), loadBranding()]).then(render);
  }
  if(page==='myMeetingActions'){ maybeLoadDashboardData(true).then(render); }
  if(page==='meetings'||page==='processes'||page==='okr'||page==='myMeetingActions'||page==='meetingActionsAdmin'){
    Promise.all([loadMeetings(), loadMeetingActions(), loadMeetingActionLogs(), loadUsersAndRoles(), loadProcesses(), loadProcessRuns(), loadOkrObjectives(), loadOkrKrs(), loadCustomers(), loadProducts()]).then(render);
  }
}
function toggleMobileMenu(){ state.mobileMenuOpen = !state.mobileMenuOpen; render(); }
function mobileTopbarHtml(){
  const name = state.authUser ? state.authUser.fullName : '';
  return `<div class="mobile-topbar">
    <div class="mt-zone right"><button class="mobile-menu-btn" onclick="toggleMobileMenu()">${ICO.menu}</button></div>
    <div class="mt-zone center"><a href="#/${HOME_PAGE}" onclick="event.preventDefault();goHome()" style="display:block"><img src="dentik.png" alt="dentik"/></a></div>
    <div class="mt-zone left">
      <button class="mobile-menu-btn" title="جست‌وجو" onclick="openGlobalSearch()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button>
      ${notifBellHtml('mobile-menu-btn')}
      <button class="mobile-menu-btn" title="ثبت تیکت پشتیبانی" onclick="openFeedbackModal()">${ICO.support}</button>
      <button class="mobile-user-btn" onclick="toggleMobileUserMenu()">${initials(name||'?')}</button>
      ${state.mobileUserMenuOpen ? `<div class="mobile-user-dropdown">
        <div class="mud-name">${name}</div>
        <button onclick="openProfileModal()">تغییر پروفایل</button>
        <button onclick="openChangePasswordModal()">تغییر رمز</button>
        <button onclick="openFeedbackModal()">ثبت تیکت پشتیبانی</button>
        <button onclick="doLogout()">خروج</button>
      </div>` : ''}
    </div>
  </div>`;
}
function toggleMobileUserMenu(){ state.mobileUserMenuOpen = !state.mobileUserMenuOpen; render(); }
function mobileMenuHtml(){
  const fullName = state.authUser ? state.authUser.fullName : '';
  const linkHtml = x => menuLinkHtml(x, 'nav-item');
  const mainItems = menuVisibleItems();
  return `<div class="mobile-menu-backdrop ${state.mobileMenuOpen?'open':''}" onclick="toggleMobileMenu()"></div>
  <div class="mobile-menu ${state.mobileMenuOpen?'open':''}">
    <div class="mm-head">
      <div class="avatar lg">${initials(fullName||'?')}</div>
      <div class="mm-head-name">${fullName}</div>
      <button class="icon-only-btn mm-close" title="بستن منو" onclick="toggleMobileMenu()">${ICO.plus}</button>
    </div>
    <div class="mm-scroll">
      <div class="mm-items">${mainItems.filter(x=>!NAV_BOTTOM.includes(x.page)).map(linkHtml).join('')}${mainItems.some(x=>NAV_BOTTOM.includes(x.page)) ? `<div class="nav-bottom">${mainItems.filter(x=>NAV_BOTTOM.includes(x.page)).map(linkHtml).join('')}</div>` : ''}</div>
    </div>
    <div class="mm-foot">
      <button class="icon-only-btn" title="حالت تیره / روشن" onclick="toggleTheme()">${ICO.moon}</button>
      <button class="icon-only-btn" title="ظاهر شیشه‌ای / ساده" onclick="toggleLook()">${ICO.glass}</button>
      <button class="icon-only-btn" title="پروفایل و رمز عبور" onclick="openProfileModal()">${ICO.user}</button>
      <button class="icon-only-btn" title="ثبت تیکت پشتیبانی" onclick="openFeedbackModal()">${ICO.support}</button>
      <button class="icon-only-btn mm-logout" title="خروج" onclick="doLogout()">${ICO.arrow}</button>
    </div>
  </div>`;
}
function closeModal(){ state.krModal = null; render(); }

const DRAG_GRIP_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
/* ======================= ICONS ======================= */
const ICO = {
  circleOutline:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="8.5"/></svg>',
  clock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>',
  doc:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5z"/><path d="M14 3v5h5"/><path d="M8 13h8M8 17h5"/></svg>',
  checkmark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
  form:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  user:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>',
  wrench:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.2L3 17.8V21h3.2l6.3-6.3a4 4 0 0 0 5.2-5.4l-2.6 2.6-2.4-.6-.6-2.4z"/></svg>',
  tag:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8z"/><circle cx="7.5" cy="7.5" r="1.5"/></svg>',
  support:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="14" width="4" height="6" rx="1.5"/><rect x="17.5" y="14" width="4" height="6" rx="1.5"/><path d="M20 20c0 1.5-2 2-5 2"/></svg>',
  cart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.3a2 2 0 0 0 2-1.5L21.5 8H6"/></svg>',
  briefcase:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/></svg>',
  glass:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="13" height="13" rx="3"/><path d="M8 21h10a3 3 0 0 0 3-3V8"/></svg>',
  moon:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
  inbox:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13l3-8h12l3 8"/><path d="M3 13v6h18v-6h-5l-1 2h-6l-1-2z"/></svg>',
  plus:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  dash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/></svg>',
  target:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
  people:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="9" cy="8" r="3.2"/><path d="M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6"/><circle cx="18" cy="9" r="2.6"/><path d="M15.7 14.5c2.7.4 4.8 2.2 4.8 5.5"/></svg>',
  report:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20V10M12 20V4M20 20v-7"/></svg>',
  arrow:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M11 6l-6 6 6 6"/></svg>',
  funnel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 4h18l-6.5 8v6l-5 2v-8L3 4z"/></svg>',
  edit:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4 12.5-12.5z"/></svg>',
  down:'<svg class="arrow-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M12 4v14M6 13l6 6 6-6"/></svg>',
  download:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M4 19h16"/></svg>',
  upload:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 21V9M7 14l5-5 5 5"/><path d="M4 5h16"/></svg>',
  excel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>',
  pdf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M8 13h1.5a1.5 1.5 0 0 1 0 3H8v-3zM8 16v2M13 13v5M13 13h2M13 15.5h1.8M18 13v5M18 13h1.7"/></svg>',
  settings:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  dots:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  chevron:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;transition:transform .15s"><path d="M9 18l6-6-6-6"/></svg>',
  menu:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  pdf:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5z"/><path d="M14 3v5h5"/><path d="M8.5 13.5h1.2c.55 0 1 .45 1 1s-.45 1-1 1H8.5v2M12.3 13.5v3.5h.8c.7 0 1.2-.6 1.2-1.75s-.5-1.75-1.2-1.75h-.8zM17 13.5h-1.5v3.5M15.5 15.2H17"/></svg>',
  activity:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  calendar:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/><path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/></svg>',
  trash:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
  sliders:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/></svg>',
  refer:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l-6 6 6 6"/><path d="M3 11h11a6 6 0 0 1 6 6v2"/></svg>',
  play:'<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M7 5.5v13l11-6.5-11-6.5z"/></svg>',
  info:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 11v5" stroke-linecap="round"/><circle cx="12" cy="7.7" r="1.1" fill="currentColor" stroke="none"/></svg>',
  help:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.2 9.3a2.8 2.8 0 1 1 3.9 2.6c-.9.4-1.4 1-1.4 1.9v.4"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/></svg>',
  helpMark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 8.6a4.5 4.5 0 1 1 6.3 4.1c-1.3.6-2.1 1.6-2.1 2.9v.6"/><circle cx="11.7" cy="19.3" r="1.2" fill="currentColor" stroke="none"/></svg>',
  eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 12S5 5 12 5s10.5 7 10.5 7-3.5 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  eyeOff:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18"/><path d="M10.6 5.2A10.9 10.9 0 0 1 12 5c7 0 10.5 7 10.5 7a15.6 15.6 0 0 1-3.4 4.3M6.6 6.7C3.5 8.6 1.5 12 1.5 12s3.5 7 10.5 7c1.4 0 2.7-.3 3.8-.7"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/></svg>',
  protocol:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5.5c2.6-1.2 5.6-1.2 9 .8 3.4-2 6.4-2 9-.8V19c-2.6-1.2-5.6-1.2-9 .8-3.4-2-6.4-2-9-.8z"/><path d="M12 6.3v13.5"/></svg>',
  checklist:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9z"/><path d="M8.5 11.5l1.6 1.6 3-3"/><path d="M8.5 16.5h7"/></svg>',
  /* مینیمال: اشتراک‌گذاری (مثل iOS)، PDF، اکسل، ورد */
  share:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/></svg>',
  pdfMin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8.5 16.5v-4h1.2a1.2 1.2 0 0 1 0 2.4H8.5M13 12.5v4h.8a2 2 0 0 0 0-4zM17 12.5h-1.8v4M15.2 14.5h1.4"/></svg>',
  excelMin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M4 9h16M4 14.5h16M10 9v11"/></svg>',
  wordMin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M8 12l1.3 5 1.7-4 1.7 4L14 12"/></svg>',
  print:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>',
  close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  wallet:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v2"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/></svg>',
  truck:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h11v10H3zM14 9h4l3 3v4h-7"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
  box:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/></svg>',
  gripDots:'<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
};

