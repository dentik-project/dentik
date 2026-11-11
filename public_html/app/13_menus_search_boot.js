/* ======================= منوها (تنظیمات › منوها) =======================
   منوی اصلی و تب‌های هر بخش قابل تنظیم است (برای همهٔ کاربران): ترتیب، نام، پنهان‌کردن، و افزودن فرم‌های ثبت به منو.
   ذخیره در table_settings با کلید menu:main → { items:[{id:'p:page'|'f:form', label, hidden}], tabs:{ setter:[{id, label, hidden}] } }.
   دسترسی‌ها همچنان معتبرند: موردی که کاربر دسترسی‌اش را ندارد در منوی او نمی‌آید. */
const MENU_KEY = 'menu:main';
/* با هر تغییر ترتیب پیش‌فرض منو بالا می‌رود: ترتیب ذخیره‌شدهٔ قدیمی کنار گذاشته می‌شود (نام‌ها و پنهان‌بودن می‌مانند) */
const MENU_ORDER_VER = 10;
/* فرم‌هایی که می‌شود به منو اضافه کرد (باز کردن فرم ثبتِ رکورد جدید) */
const MENU_FORMS = {
  sale:     { label:'ثبت فروش', ok:()=>perm('saleInvoice.create'), load:()=>Promise.all([loadCustomers(), loadProducts(), loadSales(), loadUsersAndRoles()]), open:()=>openSaleModal() },
  customer: { label:'ثبت مشتری', ok:()=>perm('customer.create'), load:()=>loadMktChannels(), open:()=>openCustomerModal() },
  product:  { label:'ثبت محصول', ok:()=>perm('product.create'), load:()=>Promise.all([loadProducts(), loadProductCategories()]), open:()=>openProductModal() },
  task:     { label:'ثبت تسک', ok:()=>perm('task.create'), load:()=>loadUsersAndRoles(), open:()=>openMeetingActionModal() },
  meeting:  { label:'ثبت جلسه', ok:()=>perm('meeting.create'), load:()=>loadUsersAndRoles(), open:()=>openMeetingModal() },
  ad:       { label:'ثبت تبلیغ', ok:()=>perm('ad.create'), load:()=>Promise.all([loadMktChannels(), loadAdTypes(), loadMktAds()]), open:()=>openMktAdModal() },
  purchase: { label:'ثبت خرید', ok:()=>perm('purchaseInvoice.create'), load:()=>Promise.all([loadInvData(), loadCustomers(), loadProducts(), canFin() ? loadFinData() : null]), open:()=>openInvPurchase('new') },
  finPayment: { label:'ثبت پرداخت', ok:()=>perm('payment.create'), load:()=>Promise.all([loadFinData(), loadCustomers(), loadSales()]), open:()=>openFinTxn('new','payment') },
  finReceipt: { label:'ثبت دریافت', ok:()=>perm('receipt.create'), load:()=>Promise.all([loadFinData(), loadCustomers(), loadSales()]), open:()=>openFinTxn('new','receipt') },
  feedback: { label:'ثبت پیشنهاد بهبود', ok:()=>true, load:()=>Promise.resolve(), open:()=>openFeedbackModal() },
};
/* تب‌های هر بخش (برای تنظیم ترتیب/نام/پنهان‌بودن) */
/* تب‌های هر بخش (برای تنظیم ترتیب/نام/پنهان‌بودن): حوزه‌ها از DOMAINS، به‌علاوهٔ تنظیمات */
const MENU_HUB_TABS = [
  ...Object.entries(DOMAINS).map(([page, d])=>({ page, setter:d.setter, tabs:d.tabs.map(t=>[t[0], t[1]]) })),
  { page:'settingsHub', setter:'setSettingsHubTab', tabs:[['general','عمومی'],['access','کاربران و دسترسی'],['crm','بازاریابی و فرصت'],['comm','ارتباط'],['acct','حسابداری'],['hr','منابع انسانی'],['goods','انبار'],['system','سیستم']] },
];
/* ترتیب منوی اصلی (بعد از لود همهٔ بخش‌ها): داشبورد / عملیات / بازاریابی / ارتباط / فرصت / خرید / فروش / خدمات / مالی / حسابداری / منابع انسانی / شخص / انبار / محصول؛ پایین: تیکت، گزارش، تنظیمات */
{ const ORD = ['myMeetingActions','perf','mkt','comm','crm','product','sale','svc','finance','acct','hr','learn','person','goods','prod','feedbackAdmin','reports','settingsHub'], ix = id => { const i = ORD.indexOf(id); return i<0 ? 99 : i; };
  NAV_MAIN.sort((a, b)=>ix(a[0]) - ix(b[0])); }
/* نام‌هایی که قبلاً در تنظیمات منو ثبت شده و دیگر نباید نشان داده شوند (نام تازه جایشان را می‌گیرد) */
const MENU_LABEL_FIX = { 'CRM':'فرصت', 'crm':'فرصت', 'Crm':'فرصت', 'ارتباط مشتری':'فرصت', 'ارتباطات':'ارتباط', 'کارها':'عملیات', 'کار ها':'عملیات' };
const menuFixLabel = l => (l && MENU_LABEL_FIX[String(l).trim()]) || l;
function menuCfg(){ const c = TABLE_SETTINGS[MENU_KEY]; return c && typeof c==='object' ? c : {}; }
/* فهرست کامل منو به ترتیب تنظیم‌شده؛ صفحه‌های تازه‌ای که در تنظیمات نیستند ته فهرست می‌آیند */
function menuAllItems(cfg){
  cfg = cfg || menuCfg();
  const pages = NAV_MAIN.map(([id,label,icon,check])=>({ key:'p:'+id, page:id, label, base:label, icon, ok:check, hidden:false }));
  const out = [];
  /* منوی ذخیره‌شده از پیش از حوزه‌ها (فاز ۲الف): ترتیب پیش‌فرض تازه، با حفظ نام و پنهان‌بودنِ صفحه‌های مانده و فرم‌های منو */
  if(!(cfg.items||[]).some(it=>Object.keys(DOMAINS).includes(String(it.id).slice(2))) || (cfg.orderVer||0) < MENU_ORDER_VER){
    const saved = id => (cfg.items||[]).find(it=>it.id===id);
    pages.forEach(p=>{ const it = saved(p.key); out.push(it ? { ...p, label: menuFixLabel(it.label)||p.label, hidden:!!it.hidden } : p); });
    (cfg.items||[]).forEach(it=>{ if(String(it.id).startsWith('f:')){ const k = it.id.slice(2), f = MENU_FORMS[k]; if(f && !out.some(x=>x.key===it.id)) out.push({ key:it.id, form:k, label: menuFixLabel(it.label)||f.label, base:f.label, icon:ICO.form, ok:f.ok, hidden:!!it.hidden }); } });
    return out;
  }
  (cfg.items||[]).forEach(it=>{
    if(String(it.id).startsWith('p:')){ const p = pages.find(x=>x.key===it.id); if(p && !out.some(x=>x.key===p.key)) out.push({ ...p, label: menuFixLabel(it.label)||p.label, hidden:!!it.hidden }); }
    else if(String(it.id).startsWith('f:')){ const k = it.id.slice(2), f = MENU_FORMS[k]; if(f && !out.some(x=>x.key===it.id)) out.push({ key:it.id, form:k, label: menuFixLabel(it.label)||f.label, base:f.label, icon:ICO.form, ok:f.ok, hidden:!!it.hidden }); }
  });
  pages.forEach(p=>{ if(!out.some(x=>x.key===p.key)) out.push(p); });
  return out;
}
/* این‌ها در منو با یک خط جدا، پایین می‌آیند */
const NAV_BOTTOM = ['feedbackAdmin','reports','settingsHub'];
function menuVisibleItems(){ return menuAllItems().filter(x=>!x.hidden && x.ok()); }
function menuLinkHtml(x, cls){
  const inner = `${x.icon||''}<span>${x.label}</span>${x.page==='feedbackAdmin' && typeof ticketBadgeHtml==='function' ? ticketBadgeHtml() : ''}${x.page==='comm' && typeof SITE!=='undefined' && SITE.unread ? `<span class="nav-badge">${SITE.unread>99 ? '۹۹+' : fmtNum(SITE.unread)}</span>` : ''}`;
  if(x.form) return `<a class="${cls}" title="${formEsc(x.label)}" href="#" onclick="event.preventDefault();openMenuForm('${x.form}')">${inner}</a>`;
  return `<a class="${cls} ${state.page===x.page?'active':''}" title="${formEsc(x.label)}" href="#/${x.page}" onclick="event.preventDefault();nav('${x.page}', true)">${inner}</a>`;
}
async function openMenuForm(k){
  const f = MENU_FORMS[k]; if(!f) return;
  state.mobileMenuOpen = false;
  try{ await f.load(); }catch(e){}
  f.open();
}
/* تب‌های یک بخش با تنظیمات منو: ترتیب، نام و پنهان‌بودن (فقط روی تب‌هایی که کاربر دسترسی‌شان را دارد) */
function menuApplyTabs(tabs, setter){
  const cfg = menuCfg(), conf = (cfg.tabs||{})[setter];
  if(!Array.isArray(conf) || !conf.length) return tabs;
  /* ترتیبی که پیش از آخرین تغییر ترتیب نرم‌افزار ثبت شده کنار گذاشته می‌شود (فقط نام و پنهان‌بودن می‌ماند) */
  /* نام‌ها هم کنار گذاشته می‌شوند: نام‌های ذخیره‌شدهٔ قدیمی (مثل «برنامه تأمین») جای نام تازهٔ تب را نمی‌گیرند */
  if((cfg.orderVer||0) < MENU_ORDER_VER){ const out = tabs.filter(t=>{ const c = conf.find(x=>x.id===t[0]); return !c || !c.hidden; }); return out.length ? out : tabs; }
  /* تنظیمِ ذخیره‌شدهٔ قدیمی (تبی دارد که دیگر وجود ندارد) کنار گذاشته می‌شود تا ترتیب تازهٔ نرم‌افزار دیده شود */
  const d = typeof DOMAINS!=='undefined' && Object.values(DOMAINS).find(x=>x.setter===setter);
  if(d && (conf.some(c=>!d.tabs.some(t=>t[0]===c.id)) || d.tabs.some(t=>!conf.some(c=>c.id===t[0])))) return tabs;   /* تب تازه‌ای اضافه شده: ترتیب پیش‌فرض */
  const out = [];
  conf.forEach(c=>{ const t = tabs.find(x=>x[0]===c.id); if(t && !c.hidden) out.push([t[0], menuFixLabel(c.label) || t[1]]); });
  tabs.forEach(t=>{ if(!conf.some(c=>c.id===t[0])) out.push(t); });
  return out.length ? out : tabs;
}

/* ---- تب تنظیمات › منوها ---- */
function menuDraftInit(){
  if(state.menuDraft) return;
  const cfg = menuCfg();
  state.menuDraft = {
    items: menuAllItems(cfg).map(x=>({ id:x.key, label: x.label!==x.base ? x.label : '', base:x.base, hidden:!!x.hidden, isForm:!!x.form })),
    tabs: Object.fromEntries(MENU_HUB_TABS.map(h=>{
      /* تنظیم تب‌های قدیمی‌تر از ترتیب فعلی نرم‌افزار: پیش‌نویس از ترتیب و نام‌های فعلی ساخته می‌شود تا ثبت دوباره آن را زنده نکند */
      const conf = (cfg.orderVer||0) < MENU_ORDER_VER ? ((cfg.tabs||{})[h.setter] || []).filter(c=>c.hidden).map(c=>({ id:c.id, hidden:true })).concat(h.tabs.map(t=>({ id:t[0] }))).filter((c, i, A)=>A.findIndex(x=>x.id===c.id)===i) : ((cfg.tabs||{})[h.setter] || []);
      const list = conf.map(c=>{ const t = h.tabs.find(x=>x[0]===c.id); return t ? { id:t[0], base:t[1], label:c.label||'', hidden:!!c.hidden } : null; }).filter(Boolean);
      h.tabs.forEach(t=>{ if(!list.some(x=>x.id===t[0])) list.push({ id:t[0], base:t[1], label:'', hidden:false }); });
      return [h.setter, list];
    })),
    open:null, dirty:false,
  };
}
function menuHarvest(){
  const d = state.menuDraft; if(!d) return;
  d.items.forEach((it,i)=>{ const el = document.getElementById('mn-lbl-'+i); if(el) it.label = el.value.trim()===it.base ? '' : el.value.trim(); });
  Object.entries(d.tabs).forEach(([setter, list])=>list.forEach((t,i)=>{ const el = document.getElementById(`mn-tab-${setter}-${i}`); if(el) t.label = el.value.trim()===t.base ? '' : el.value.trim(); }));
}
DND_HANDLERS.mn = (g, from, to)=>{ menuHarvest(); arrMove(state.menuDraft.items, from, to); state.menuDraft.dirty = true; render(); };
DND_HANDLERS.mnt = (g, from, to)=>{ menuHarvest(); arrMove(state.menuDraft.tabs[g.split(':')[1]], from, to); state.menuDraft.dirty = true; render(); };
function menuToggle(i){ menuHarvest(); const it = state.menuDraft.items[i]; it.hidden = !it.hidden; state.menuDraft.dirty = true; render(); }
function menuRemove(i){ menuHarvest(); state.menuDraft.items.splice(i,1); state.menuDraft.dirty = true; render(); }
function menuAddForm(k){
  if(!k) return; menuHarvest();
  const d = state.menuDraft;
  if(!d.items.some(x=>x.id==='f:'+k)) d.items.push({ id:'f:'+k, label:'', base:MENU_FORMS[k].label, hidden:false, isForm:true });
  d.dirty = true; render();
}
function menuToggleTabs(setter){ menuHarvest(); state.menuDraft.open = state.menuDraft.open===setter ? null : setter; render(); }
function menuTabToggle(setter, i){ menuHarvest(); const t = state.menuDraft.tabs[setter][i]; t.hidden = !t.hidden; state.menuDraft.dirty = true; render(); }
async function menuReset(){ if(!await dkConfirm('منو و تب‌ها به حالت پیش‌فرض برگردند؟ (تا «ثبت» نزنید ذخیره نمی‌شود)')) return; const saved = TABLE_SETTINGS[MENU_KEY]; TABLE_SETTINGS[MENU_KEY] = {}; state.menuDraft = null; menuDraftInit(); TABLE_SETTINGS[MENU_KEY] = saved; state.menuDraft.dirty = true; render(); }
/* تایپ نام تازه دکمهٔ ذخیره را همان لحظه فعال می‌کند (قبلاً تا رندر بعدی غیرفعال می‌ماند و ذخیره کار نمی‌کرد) */
function menuDirty(){ state.menuDraft.dirty = true; document.querySelectorAll('.mn-save').forEach(b=>{ b.disabled = false; }); }
async function menuSave(){
  menuHarvest();
  const d = state.menuDraft;
  const config = { orderVer: MENU_ORDER_VER,
    items: d.items.map(x=>({ id:x.id, ...(x.label? {label:x.label} : {}), ...(x.hidden? {hidden:true} : {}) })),
    tabs: Object.fromEntries(Object.entries(d.tabs).map(([s, list])=>[s, list.map(t=>({ id:t.id, ...(t.label? {label:t.label} : {}), ...(t.hidden? {hidden:true} : {}) }))])),
  };
  try{ await api('menu_settings_save', {method:'POST', body:{ config }}); TABLE_SETTINGS[MENU_KEY] = config; d.dirty = false; showToast('منو ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت منو'); }
}
function settingsMenusHtml(){
  menuDraftInit();
  const d = state.menuDraft;
  const arrow = up => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="${up?'6 15 12 9 18 15':'6 9 12 15 18 9'}"/></svg>`;
  const eye = on => on ? '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>'
    : '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l18 18M10.6 5.1A10.7 10.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6C3.8 8.4 2 12 2 12s3.5 7 10 7c1.8 0 3.4-.5 4.8-1.3"/></svg>';
  const q = x => String(x||'').replace(/"/g,'&quot;');
  const rows = d.items.map((it,i)=>{
    const hub = MENU_HUB_TABS.find(h=>'p:'+h.page===it.id);
    const tabsOpen = hub && d.open===hub.setter;
    return `<div class="mn-row ${it.hidden?'off':''}" ${dndRow('mn', i)}>
      ${dndGrip('mn', i)}
      <span class="mn-kind">${it.isForm? 'فرم' : 'صفحه'}</span>
      <input id="mn-lbl-${i}" class="mn-input" value="${q(it.label||it.base)}" placeholder="${q(it.base)}" oninput="menuDirty()"/>
      ${hub? `<button type="button" class="btn secondary small mn-tabs-btn ${tabsOpen?'on':''}" onclick="menuToggleTabs('${hub.setter}')">تب‌ها (${fmtNum(d.tabs[hub.setter].length)})</button>` : '<span class="mn-tabs-btn"></span>'}
      <button type="button" class="icon-only-btn" title="${it.hidden?'نمایش در منو':'پنهان در منو'}" onclick="menuToggle(${i})">${eye(!it.hidden)}</button>
      ${it.isForm? `<button type="button" class="icon-only-btn" title="حذف از منو" onclick="menuRemove(${i})">${ICO.trash}</button>` : '<span style="width:30px"></span>'}
    </div>
    ${tabsOpen? `<div class="mn-tabs">${d.tabs[hub.setter].map((t,j,arr)=>`<div class="mn-row mn-sub ${t.hidden?'off':''}" ${dndRow('mnt:'+hub.setter, j)}>
        ${dndGrip('mnt:'+hub.setter, j)}
        <span class="mn-kind">تب</span>
        <input id="mn-tab-${hub.setter}-${j}" class="mn-input" value="${q(t.label||t.base)}" placeholder="${q(t.base)}" oninput="menuDirty()"/>
        <span class="mn-tabs-btn"></span>
        <button type="button" class="icon-only-btn" title="${t.hidden?'نمایش تب':'پنهان کردن تب'}" onclick="menuTabToggle('${hub.setter}',${j})">${eye(!t.hidden)}</button><span style="width:30px"></span>
      </div>`).join('')}</div>` : ''}`;
  }).join('');
  const addable = Object.entries(MENU_FORMS).filter(([k])=>!d.items.some(x=>x.id==='f:'+k));
  return `<div class="card card-pad">
    <div class="settings-h" style="margin-bottom:6px">منوی اصلی</div>
    <div class="tf-note" style="margin:0 0 14px">ترتیب (با کشیدن)، نام و نمایش منوها و تب‌های هر بخش برای همهٔ کاربران. هر کاربر فقط مواردی را می‌بیند که دسترسی‌شان را دارد.</div>
    <div class="mn-list">${rows}</div>
    <div class="mn-foot">
      ${addable.length? `<select class="mn-add" onchange="menuAddForm(this.value)"><option value="">+ افزودن فرم ثبت به منو…</option>${addable.map(([k,f])=>`<option value="${k}">${f.label}</option>`).join('')}</select>` : ''}
      <span style="flex:1"></span>
      <button type="button" class="btn secondary small" onclick="menuReset()">پیش‌فرض</button>
      <button type="button" class="btn small mn-save" ${d.dirty?'':'disabled'} onclick="menuSave()">ثبت</button>
    </div>
  </div>`;
}

/* ======================= جست‌وجوی سراسری ======================= */
const gsInline = () => window.innerWidth > 820;   /* روی دسکتاپ زیر آیکون منو باز می‌شود، روی موبایل پنجره */
function openGlobalSearch(){ state.globalSearchOpen = true; state.globalSearchQuery = ''; render(); setTimeout(()=>{ const el=document.getElementById('gs-input'); if(el) el.focus(); }, 60); }
function closeGlobalSearch(){ state.globalSearchOpen = false; render(); }
/* تایپ در جست‌وجو فقط فهرست نتایج را تازه می‌کند (فوکوس و مکان‌نما سر جایش می‌ماند) */
function setGlobalSearchQuery(v){
  state.globalSearchQuery = v;
  const box = document.querySelector('.sb-search');
  if(box){ let r = box.querySelector('.sb-results'); if(!v.trim()){ if(r) r.remove(); return; } if(!r){ r = document.createElement('div'); r.className = 'sb-results'; box.appendChild(r); } r.innerHTML = gsResultsHtml(); return; }
  render(); const el = document.getElementById('gs-input'); if(el){ el.focus(); el.setSelectionRange(el.value.length, el.value.length); }
}
function goToGlobalResult(page, tabKey, tabVal){
  closeGlobalSearch();
  if(tabKey) state[tabKey] = tabVal;
  nav(page);
  if(tabKey){ state[tabKey] = tabVal; render(); }
}
function globalSearchResults(){
  const q = (state.globalSearchQuery||'').trim().toLowerCase();
  if(q.length<2) return [];
  const out = [];
  /* صفحه‌ها و تب‌ها (مثلاً «سود و زیان»، «پرداخت») */
  menuVisibleItems().filter(x=>x.page).forEach(x=>{ const d = typeof DOMAINS!=='undefined' && DOMAINS[x.page];
    if(x.label.toLowerCase().includes(q)) out.push({type:'صفحه', label:x.label, sub:'', onclick:`goToGlobalResult('${x.page}')`});
    if(d) domainTabs(x.page).forEach(t=>{ if(String(t[1]).toLowerCase().includes(q)) out.push({type:'صفحه', label:t[1], sub:x.label, onclick:`goToGlobalResult('${x.page}','${d.key}','${t[0]}')`}); }); });
  if(typeof RPT_GROUPS!=='undefined') domainTabs('reports').forEach(t=>{ const G = RPT_GROUPS[t[0]]; if(G) G.items.filter(it=>it[0]!=='dash' && it[2]() && String(it[1]).toLowerCase().includes(q)).forEach(it=>out.push({type:'گزارش', label:it[1], sub:t[1], onclick:`state['${G.key}']='${it[0]}';goToGlobalResult('reports','repTab','${t[0]}')`})); });
  if((canPersons() || canSales())) CUSTOMERS.filter((tk=>c=>!c.mergedInto && srchMatchRow(c, ['name','phone','company'], tk))(srchTokens(q))).slice(0,5)
    .forEach(c=>out.push({type:'شخص', label:c.name, sub:c.phone?faDigits(c.phone):'', onclick:`closeGlobalSearch();openCustomerProfile(${c.id})`}));
  /* فاکتورها: شمارهٔ فاکتور (با ارقام فارسی یا لاتین؛ شمارهٔ دقیق اول و جلوتر از بقیهٔ نتیجه‌ها) یا نام طرف حساب */
  if(canSales() && SALES_LOADED){
    const ql = toLatinDigits(q).trim(), isNum = /^\d{2,}$/.test(ql), docLabel = s => s.docType==='proforma' ? 'پیش‌فاکتور' : s.docType==='return' ? 'برگشت' : s.isService ? 'خدمات' : 'فاکتور';
    const inv = [...PROFORMAS, ...SALES].filter(s=>s._v!==0 && (isNum ? String(s.invoiceNo||s.id).startsWith(ql) : srchMatch(s.customerName||'', q)))
      .sort((a, b)=>(isNum ? (String(b.invoiceNo||b.id)===ql) - (String(a.invoiceNo||a.id)===ql) : 0) || b.id - a.id).slice(0,6)
      .map(s=>({type:docLabel(s), label:`${docLabel(s)} ${faDigits(String(s.invoiceNo||s.id))} — ${s.customerName||''}`, sub:fmtDateShort(s.day, s.month, s.year), onclick:`closeGlobalSearch();openSaleDetailModal(${s.id})`}));
    if(isNum) out.unshift(...inv); else out.push(...inv);
  }
  /* کالا و خدمت: نام یا کد */
  if(perm('product.view')) PRODUCTS.filter((tk=>x=>srchMatchRow(x, ['name','code'], tk))(srchTokens(q))).slice(0,5)
    .forEach(x=>out.push({type:'کالا', label:x.name, sub:x.code ? faDigits(x.code) : (x.category||''), onclick:`closeGlobalSearch();editProduct(${JSON.stringify(x.id)})`}));
  /* سریال کالا */
  if(q.length>=3 && (serialsEnsure(), SER.loaded)) SER.list.filter(s=>s.serial.toLowerCase().includes(toLatinDigits(q))).slice(0,5)
    .forEach(s=>out.push({type:'سریال', label:s.serial, sub:(PRODUCTS.find(p=>+p.id===s.productId)||{}).name||'', onclick:`closeGlobalSearch();openSerial(${s.id})`}));
  if(perm('task.view')) MEETING_ACTIONS.filter(a=>srchMatch(a.title||a.description||'', q)).slice(0,5)
    .forEach(a=>out.push({type:'تسک', label:a.title||a.description, sub:a.department||'', onclick:`goToGlobalResult('meetingActionsAdmin','tasksViewTab','list')`}));
  if(perm('process.view')) ACTIVITIES.filter(a=>!a.parentId && srchMatch(a.title, q)).slice(0,5)
    .forEach(a=>out.push({type:'فرایند', label:a.title, sub:a.department||'', onclick:`goToGlobalResult('activities')`}));
  if(perm('campaign.view')) campaignRunsList().filter(c=>c.name.toLowerCase().includes(q)).slice(0,5)
    .forEach(c=>out.push({type:'کمپین', label:c.name, sub:'', onclick:`goToGlobalResult('marketingHub','marketingHubTab','campaigns')`}));
  if(perm('meeting.view')) MEETINGS.filter(m=>srchMatch(m.title||'', q)).slice(0,5)
    .forEach(m=>out.push({type:'جلسه', label:m.title||m.department, sub:fmtDateShort(m.day,m.month,m.year), onclick:`goToGlobalResult('meetings')`}));
  return out.slice(0,24);
}
function gsResultsHtml(){
  const results = globalSearchResults(), q = state.globalSearchQuery||'';
  return q.trim().length<2 ? `<div class="gs-hint">حداقل ۲ حرف — صفحه، گزارش، شخص، فاکتور (شماره یا نام)، کالا، سریال، تسک، فرایند، کمپین، جلسه</div>`
    : results.length ? results.map(r=>`<button type="button" class="gs-row" onclick="${r.onclick}"><span class="gs-type">${r.type}</span><span class="gs-label">${r.label}</span><span class="gs-sub">${r.sub}</span></button>`).join('')
    : `<div class="gs-hint">چیزی پیدا نشد</div>`;
}
/* جست‌وجوی منو: زیر همان آیکون باز می‌شود (بدون پنجره) */
function sbSearchHtml(){
  const q = state.globalSearchQuery||'';
  return `<div class="sb-search" onclick="event.stopPropagation()">
    <label class="sb-search-in"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <input id="gs-input" type="text" placeholder="جست‌وجو…" autocomplete="off" value="${q.replace(/"/g,'&quot;')}" oninput="setGlobalSearchQuery(this.value)" onkeydown="if(event.key==='Escape')closeGlobalSearch();if(event.key==='Enter'){const b=document.querySelector('.sb-search .gs-row');if(b)b.click();}"/>
      <button type="button" class="sb-x" title="بستن" onclick="closeGlobalSearch()">×</button></label>
    ${q.trim().length ? `<div class="sb-results">${gsResultsHtml()}</div>` : ''}
  </div>`;
}
document.addEventListener('click', e=>{ if(state.globalSearchOpen && gsInline() && !e.target.closest('.sb-search, .sb-ico')) closeGlobalSearch(); });
function globalSearchModalHtml(){
  if(!state.globalSearchOpen || gsInline()) return '';
  const results = globalSearchResults();
  const q = state.globalSearchQuery||'';
  return `<div class="modal-bg" onclick="if(event.target===this)closeGlobalSearch()">
    <div class="modal" style="width:460px;max-width:94vw;padding-top:18px">
      <label class="pg-search has-val" style="width:100%;height:42px;margin-bottom:14px">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input id="gs-input" type="text" placeholder="جست‌وجو در اشخاص، فاکتورها، کالاها، تسک‌ها، فرایندها…" value="${q.replace(/"/g,'&quot;')}" oninput="setGlobalSearchQuery(this.value)"/>
      </label>
      <div style="max-height:50vh;overflow-y:auto">
        ${q.trim().length<2 ? `<div style="color:var(--ink-faint);font-size:12.5px;padding:10px 2px">حداقل ۲ حرف بنویسید</div>`
          : results.length ? results.map(r=>`<button type="button" onclick="${r.onclick}" style="display:flex;align-items:center;gap:10px;width:100%;text-align:right;padding:10px 8px;border:none;background:none;border-bottom:1px solid var(--border);cursor:pointer;font-family:inherit">
              <span style="flex:none;font-size:10.5px;font-weight:700;color:var(--ink-faint);background:#F7F7F7;border-radius:6px;padding:3px 8px">${r.type}</span>
              <span style="flex:1;font-size:13px;font-weight:600;color:#000;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${r.label}</span>
              <span style="flex:none;font-size:11.5px;color:var(--ink-faint)">${r.sub}</span>
            </button>`).join('') : `<div class="dt-empty-box" style="padding:20px 0">${ICO.inbox}<span>چیزی پیدا نشد</span></div>`}
      </div>
    </div>
  </div>`;
}

function sidebar(){
  const fullName = state.authUser ? state.authUser.fullName : '';
  const mainItems = menuVisibleItems();
  return `<div class="sidebar">
    <a href="#/${HOME_PAGE}" onclick="event.preventDefault();goHome()" style="display:block;cursor:pointer"><img src="dentik.png" alt="dentik" class="logo-img"/></a>
    <div class="logo-divider"></div>
    ${state.globalSearchOpen && gsInline() ? sbSearchHtml() : `<div class="sb-tools">
      <button type="button" class="sb-ico" title="جست‌وجو (Ctrl+K)" onclick="openGlobalSearch()"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button>
      ${notifBellHtml('sb-ico')}
      <label class="sb-fy" title="سال مالی — پیش‌فرض گزارش‌ها و بازه‌های تاریخ"><span>سال مالی</span><select onchange="setFiscalYear(this.value)">${fiscalYears().reverse().map(y=>`<option ${y===fiscalYear()?'selected':''}>${y}</option>`).join('')}</select></label>
    </div>`}
    ${mainItems.filter(x=>!NAV_BOTTOM.includes(x.page)).map(x=>menuLinkHtml(x, 'nav-item')).join('')}
    ${mainItems.some(x=>NAV_BOTTOM.includes(x.page)) ? `<div class="nav-bottom">${mainItems.filter(x=>NAV_BOTTOM.includes(x.page)).map(x=>menuLinkHtml(x, 'nav-item')).join('')}</div>` : ''}

    <div class="sidebar-foot" style="display:flex;align-items:center;gap:8px">
      <div style="position:relative;flex:1;min-width:0">
        <button onclick="event.stopPropagation();toggleSidebarUserMenu()" style="display:flex;align-items:center;gap:8px;width:100%;border:none;background:none;cursor:pointer;padding:6px;border-radius:8px;font-family:inherit">
          <div class="avatar">${initials(fullName||'?')}</div>
          <div style="font-size:12.5px;font-weight:700;text-align:right;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${fullName}</div>
        </button>
        ${state.sidebarUserMenuOpen ? `<div style="position:absolute;bottom:calc(100% + 6px);right:0;z-index:200;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.16);min-width:170px;overflow:hidden" onclick="event.stopPropagation()">
          <button onclick="toggleLook();state.sidebarUserMenuOpen=false;render()" style="display:block;width:100%;text-align:right;padding:11px 14px;border:none;background:none;font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer;color:inherit">${document.documentElement.getAttribute('data-look')==='glass' ? 'ظاهر ساده' : 'ظاهر شیشه‌ای'}</button>
          <button onclick="doLogout()" style="display:block;width:100%;text-align:right;padding:11px 14px;border:none;background:none;font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer;color:#c0392b">خروج</button>
        </div>` : ''}
      </div>
      <button class="icon-only-btn" style="width:30px;height:30px;flex:none" title="حالت تیره / روشن" onclick="toggleTheme()">${ICO.moon}</button>
      <button class="icon-only-btn" style="width:30px;height:30px;flex:none" title="پروفایل و رمز عبور" onclick="openProfileModal()">${ICO.user}</button>
      <button class="icon-only-btn" style="width:30px;height:30px;flex:none" title="ثبت تیکت پشتیبانی" onclick="openFeedbackModal()">${ICO.support}</button>
    </div>
  </div>`;
}

function confirmCloseIfDirty(closeFn){ closeFn(); }
function snapshotModalFormValues(){
  const snap = {};
  document.querySelectorAll('.modal-bg input[id], .modal-bg textarea[id], .modal-bg select[id], .modal-bg [contenteditable="true"][id]').forEach(el=>{
    if(el.type==='hidden') return;
    if(el.hasAttribute('data-no-restore')) return;
    const isCE = el.isContentEditable;
    snap[el.id] = { value: isCE? el.innerHTML : el.value, checked: el.checked, focused: document.activeElement===el, isCE,
      noValue: el.hasAttribute('data-no-value-restore'),
      selStart: (el.selectionStart!==undefined? el.selectionStart : null), selEnd: (el.selectionEnd!==undefined? el.selectionEnd : null) };
  });
  const scrollEl = document.querySelector('.modal-bg .tk-scroll, .modal-bg .sf-body');
  if(scrollEl) snap.__scrollTop = scrollEl.scrollTop;
  return snap;
}
function restoreModalFormValues(snap){
  Object.keys(snap).forEach(id=>{
    if(id==='__scrollTop') return;
    const el = document.getElementById(id);
    if(!el || el.type==='hidden') return;
    const s = snap[id];
    if(!s.noValue){
      if(s.isCE) el.innerHTML = s.value;
      else if(el.type==='checkbox' || el.type==='radio') el.checked = s.checked;
      else el.value = s.value;
    }
    /* بازگرداندن فوکوس بعد از رندر نباید onfocus فیلد را اجرا کند (وگرنه فهرست انتخابِ همان فیلد بعد از انتخاب دوباره باز می‌شود) */
    if(s.focused){ const of = el.getAttribute && el.getAttribute('onfocus'); if(of) el.removeAttribute('onfocus'); el.focus(); if(of) el.setAttribute('onfocus', of); if(s.selStart!==null && el.setSelectionRange){ try{ el.setSelectionRange(s.selStart, s.selEnd); }catch(e){} } }
  });
  if(snap.__scrollTop!==undefined){
    const scrollEl = document.querySelector('.modal-bg .tk-scroll, .modal-bg .sf-body');
    if(scrollEl) scrollEl.scrollTop = snap.__scrollTop;
  }
}
/* ترتیب چیدن فرم‌های باز: هر فرمی که دیرتر باز شود روی بقیه می‌نشیند (قبلاً فقط ترتیب ساختن صفحه تعیین می‌کرد و فرمی که بعد از فرم تسک باز می‌شد، زیر آن می‌رفت) */
const MODAL_SEQ = new Map(); let MODAL_N = 0;
function modalStackAfterRender(){
  /* هر فرمی که دیرتر باز شده بالای همهٔ فرم‌های بازِ قبلی می‌نشیند (حتی اگر فرم قبلی z صریح بزرگ‌تر داشته باشد) */
  const live = new Set(), list = [];
  document.querySelectorAll('#app .modal-bg').forEach(bg=>{
    const m = bg.querySelector('.modal[data-sf]'); if(!m) return;
    const k = m.getAttribute('data-sf'); live.add(k);
    if(!MODAL_SEQ.has(k)) MODAL_SEQ.set(k, ++MODAL_N);
    if(bg.dataset.z0===undefined) bg.dataset.z0 = bg.style.zIndex || '';
    list.push({ bg, seq:MODAL_SEQ.get(k), z0:+bg.dataset.z0 || 0 });
  });
  list.sort((a, b)=>a.seq - b.seq);
  let top = 59;
  list.forEach(x=>{ const z = Math.max(x.z0, top + 1, 60 + Math.min(x.seq, 400)); top = z; x.bg.style.zIndex = String(z); });
  for(const k of [...MODAL_SEQ.keys()]) if(!live.has(k)) MODAL_SEQ.delete(k);
  if(!MODAL_SEQ.size) MODAL_N = 0;
}
let SALE_SYNCED = false;
const RENDER_SCROLL = { page:null };
/* صفحه و تب فعلی؛ با عوض شدنشان اسکرول از بالا شروع می‌شود */
function pageScrollKey(){ const d = typeof DOMAINS!=='undefined' && DOMAINS[state.page]; return state.page + '|' + (d ? state[d.key]||'' : '') + '|' + (state.settingsHubTab||''); }
/* render از «.then(render)» (پایان بارگذاری‌ها) یک آرگومان می‌گیرد: آن‌ها با هم یک رندر می‌شوند، نه چند رندر پشت‌سرهم.
   فراخوانی مستقیم render() مثل قبل همان لحظه است. */
let RENDER_SOON = 0;
function renderSoon(){ if(RENDER_SOON) return; RENDER_SOON = setTimeout(()=>{ RENDER_SOON = 0; render(); }, 30); }
/* ۲۰ ثانیهٔ اول بعد از ورود، رسیدن پشت‌سرهم فهرست‌ها ده‌ها رندر کامل پشت‌سرهم می‌ساخت (هرکدام صدها میلی‌ثانیه روی سیستم ضعیف) و صفحه قفل می‌شد.
   در این بازه رندری که کمتر از ۱۵۰ میلی‌ثانیه بعد از رندر قبلی بیاید، به یک رندرِ پایانی ادغام می‌شود؛ رندرِ ناشی از کار خود کاربر (کلیک، تایپ) همیشه همان لحظه است. */
let RENDER_BOOT_UNTIL = 0, RENDER_LAST_END = 0, RENDER_THROTTLE = 0, RENDER_FORCE = false, LAST_INPUT_AT = 0;
['pointerdown', 'keydown', 'input', 'change'].forEach(t=>document.addEventListener(t, ()=>{ LAST_INPUT_AT = performance.now(); }, true));
/* موقعیت اسکرول همهٔ بخش‌های اسکرول‌دار (منوی کناری، بدنهٔ فرم‌ها، جدول‌ها و اسکرول افقی‌شان، بردها، تب‌ها، …) با هر رندر حفظ می‌شود؛
   وگرنه با هر کلیکِ ته منو/فرم/ردیف، صفحه می‌پرید به اولش. کلید هر ناحیه = کلاس + (شناسه یا کلید فرم یا شمارهٔ ترتیب). */
const SCR_ALWAYS = ['.sidebar', '.sidebar *[class*="nav"]', '.modal-bg', '.modal', '.sf-body', '.tkf-body', '.pg-tabs', '.mm-scroll', '.notif-list'];
const SCR_PAGE = ['.dt-scroll', '.dt-card', '.xlsx-wrap', '.mk-board', '.mk-board-wrap', '.bp-board', '.bp-tablewrap', '.ip-wrap', '.sh-wrap', '.pm-wrap', '.oc-wrap', '.funnel-scroll', '.tk-main', '.tk-side', '.tk-scroll', '.sc-msgs', '.sc-list', '.pp-box', '.inv-wrap', '.fin-bt-wrap', '.db-scroll', '.fin-ledger', '.retpick-list', '.ph-list', '.pn-list', '.ss-list', '.ln-pos', '.trn-list'];
function scrKey(el, cnt){ const cls = String(el.className && el.className.baseVal!==undefined ? el.className.baseVal : el.className).trim().split(/\s+/).slice(0, 3).join('.'); const sf = el.closest && el.closest('[data-sf]'); const id = el.id || (sf ? sf.dataset.sf : '') || ''; const k = cls + '#' + id; cnt[k] = (cnt[k]||0) + 1; return k + '#' + cnt[k]; }
function scrSnapshot(keepPage){
  const out = new Map(), cnt = {}, sel = (SCR_ALWAYS.concat(keepPage ? SCR_PAGE : [])).map(x=>x.startsWith('.sidebar') ? x : '#app ' + x).join(', ');
  try{ document.querySelectorAll(sel).forEach(el=>{ if(el.scrollTop!==0 || el.scrollLeft!==0) out.set(scrKey(el, cnt), [el.scrollTop, el.scrollLeft]); else scrKey(el, cnt); }); }catch(e){}
  return out;
}
function scrRestore(snap, keepPage){
  if(!snap.size) return; const cnt = {}, sel = (SCR_ALWAYS.concat(keepPage ? SCR_PAGE : [])).map(x=>x.startsWith('.sidebar') ? x : '#app ' + x).join(', ');
  try{ document.querySelectorAll(sel).forEach(el=>{ const v = snap.get(scrKey(el, cnt)); if(v){ if(el.scrollTop!==v[0]) el.scrollTop = v[0]; if(el.scrollLeft!==v[1]) el.scrollLeft = v[1]; } }); }catch(e){}
}
function render(){
  if(arguments.length){ renderSoon(); return; }
  if(!state.authUser) RENDER_BOOT_UNTIL = 0;
  else if(!RENDER_BOOT_UNTIL) RENDER_BOOT_UNTIL = Date.now() + 20000;
  else if(!RENDER_FORCE && Date.now() < RENDER_BOOT_UNTIL){
    const now = performance.now(), gap = now - RENDER_LAST_END;
    if(gap < 150 && now - LAST_INPUT_AT > 400){
      if(!RENDER_THROTTLE) RENDER_THROTTLE = setTimeout(()=>{ RENDER_THROTTLE = 0; RENDER_FORCE = true; try{ render(); } finally{ RENDER_FORCE = false; } }, 160 - gap);
      return;
    }
  }
  try{ renderCore(); } finally{ RENDER_LAST_END = performance.now(); }
}
function renderCore(){
  if(RENDER_SOON){ clearTimeout(RENDER_SOON); RENDER_SOON = 0; }
  if(RENDER_THROTTLE){ clearTimeout(RENDER_THROTTLE); RENDER_THROTTLE = 0; }
  if(!state.authUser){
    document.getElementById('app').innerHTML = pageLogin();
    return;
  }
  /* ردیف‌های فاکتور از state ساخته می‌شوند؛ هر رندری که خودِ فرم فروش آغاز نکرده، اول مقدارهای تایپ‌شده را به state می‌برد */
  if(state.saleModalOpen && !SALE_SYNCED && document.getElementById('sale-items-wrap')) syncSaleItemsFromDom();
  /* محاسبهٔ موجودی (invCompute) دیگر در هر رندر از نو ساخته نمی‌شود؛ با تغییر داده‌ها خودش تازه می‌شود */
  /* ردیف‌های فاکتور خرید از state ساخته می‌شوند؛ قبل از هر رندر مقدارهای تایپ‌شده به state می‌روند */
  if(state.invPurForm && !INV_SYNCED && document.getElementById('ip-0-qty')) invReadDom();
  INV_SYNCED = false;
  SALE_SYNCED = false;
  let content;
  normalizeLegacyPage();
  state.leaf = null; state.rptSvcMode = null;
  /* صفحه‌های قدیمی (نام‌شان در لینک‌ها و کد) را normalizeLegacyPage به تب حوزه‌شان برده است */
  if(DOMAINS[state.page]) content = pageDomain(state.page);
  else if(state.page==='settingsHub') content = pageSettingsHub();
  else if(state.page==='feedbackAdmin') content = pageFeedbackAdmin();
  else if(state.page==='myMeetingActions') content = pageMyMeetingActions();
  else { state.page = 'myMeetingActions'; content = pageMyMeetingActions(); }

  const __modalSnap = snapshotModalFormValues();
  document.getElementById('app').style.flexDirection = state.rolePreviewName ? 'column' : 'row';
  /* موقعیت اسکرول صفحه (و جدول‌های اسکرول‌دار) در رندرهای همان صفحه حفظ می‌شود؛ وگرنه رسیدن داده یا هر رندر دیگری صفحه را به بالا می‌پراند */
  const keepScroll = RENDER_SCROLL.page===pageScrollKey(), mainEl = document.querySelector('#app .main');
  const __scr = scrSnapshot(keepScroll);
  const sc = keepScroll ? { main: mainEl ? mainEl.scrollTop : 0, win: window.scrollY, cards: [...document.querySelectorAll('#app .dt-card, #app .xlsx-wrap')].map(e=>[e.scrollTop, e.scrollLeft]) } : null;
  document.getElementById('app').innerHTML = `${state.rolePreviewName? rolePreviewBannerHtml() : ''}<div style="display:flex;flex:1;min-height:0;width:100%">${sidebar()}<div class="main" style="${(state.page==='customers') ? 'background:#FBFBFB;' : ''}">${mobileTopbarHtml()}${mobileMenuHtml()}${content}</div></div>${checkinModal()}${content.indexOf('data-sf="closeMkLead"')<0 && state.mkLeadForm ? mkLeadFormHtml() : ''}${content.indexOf('data-sf="closeMkInteraction"')<0 && state.mkIntForm ? mkInteractionFormHtml() : ''}${invPurchaseFormHtml()}${retPickHtml()}${warrantyTypesHtml()}${salePrintFormHtml()}${serialViewHtml()}${typeof assetFormHtml==='function' ? assetFormHtml() : ''}${typeof hrResumeFormHtml==='function' ? hrResumeFormHtml() : ''}${supplierProfileHtml()}${invCardexFormHtml()}${invMoveFormHtml()}${finTxnFormHtml()}${finAccountFormHtml()}${finCatFormHtml()}${typeof budProposeHtml==='function' ? budProposeHtml() : ''}${coaFormHtml()}${coaSysFormHtml()}${finJournalFormHtml()}${acctDocViewHtml()}${invAutoDocHtml()}${partyLedgerHtml()}${typeof siteFormViewHtml==='function' ? siteFormViewHtml() : ''}${personSmsHtml()}${hrFormHtml()}${typeof hrShiftFormHtml==='function' ? hrShiftFormHtml() : ''}${userModalHtml()}${roleModalHtml()}${changePasswordModalHtml()}${profileModalHtml()}${activityModalHtml()}${logModalHtml()}${adModalHtml()}${saleModalHtml()}${invoiceTplFormHtml()}${customerModalHtml()}${channelMgmtModalHtml()}${mktAdModalHtml()}${meetingModalHtml()}${meetingActionModalHtml()}${actionDetailModalHtml()}${taskReferFormHtml()}${rolePreviewPickHtml()}${invOpeningCostHtml()}${processModalHtml()}${processRunModalHtml()}${runStepProtocolModalHtml()}${stepChecklistEditorModalHtml()}${objectiveModalHtml()}${krModalHtml()}${feedbackModalHtml()}${productModalHtml()}${personHistoryModalHtml()}${content.indexOf('data-sf="closeActivityRunModal"')<0 ? activityRunModalHtml() : ''}${globalSearchModalHtml()}${notifPanelHtml()}${simpleFormHtml()}${formGuideModalHtml()}${formsGlobalModalsHtml(content)}${formChecklistModalHtml()}${printDialogHtml()}`;
  if(sc){ const m2 = document.querySelector('#app .main'); if(m2) m2.scrollTop = sc.main; if(window.scrollY!==sc.win) window.scrollTo(0, sc.win);
    document.querySelectorAll('#app .dt-card, #app .xlsx-wrap').forEach((e, i)=>{ const v = sc.cards[i]; if(v){ e.scrollTop = v[0]; e.scrollLeft = v[1]; } }); }
  scrRestore(__scr, keepScroll);
  RENDER_SCROLL.page = pageScrollKey();
  restoreModalFormValues(__modalSnap);
  modalStackAfterRender();
  syncRouteToUrl();
  stdFormAfterRender();
  applyCapVisibility(document.getElementById('app'));
  curApplyDom();
  calFieldCleanup();
  try{ ['myTasksFilter'].forEach(k=>{ if(state[k]) localStorage.setItem('dentik.tab.'+k, state[k]); }); }catch(e){}
  positionRowMenuPanels();
  if(typeof tkfAfterRender==='function') tkfAfterRender();
  if(typeof scWheelInit==='function') scWheelInit();
}
installCapGuards();
/* کش بارگذاری فهرست‌ها: هر منو قبلاً همهٔ فهرست‌های سنگین (اشخاص، فاکتورها، ردیف‌ها، کالاها، …) را دوباره و گاهی چند بار هم‌زمان
   از سرور می‌گرفت و همین نرم‌افزار را کند می‌کرد. حالا: درخواست هم‌زمانِ یکسان یکی می‌شود، فهرستی که در ۹۰ ثانیهٔ اخیر گرفته شده
   دوباره گرفته نمی‌شود، و هر ذخیره/حذف (POST در api) کش را کهنه می‌کند تا بعد از تغییرِ خود کاربر داده تازه باشد. */
const LOADER_TTL = 90000;
/* فهرست‌های چندمگابایتی (اشخاص، فاکتورها، مالی، انبار، بازاریابی): ۵ دقیقه؛ ذخیره‌های خود کاربر آن‌ها را فوری کهنه می‌کنند. قبلاً هر ۹۰ ثانیه با رفتن به صفحهٔ دیگر چند مگابایت دوباره دانلود و پردازش می‌شد */
const LOADER_TTL_LONG = { loadCustomers:300000, loadSales:300000, loadMkData:300000, loadInvData:300000, loadFinData:300000, loadProducts:300000, loadActivityLogs:300000, loadHrData:300000 };
const LOADER_MEMO = {};
/* بارگذاری‌های در جریان؛ تا تمام نشده‌اند ویجت‌های سنگین داشبورد محاسبه نمی‌شوند (هر رسیدن فهرست، همهٔ آن‌ها را از نو می‌ساخت) */
let LOADERS_PENDING = 0, DASH_DEFERRED = false;
/* داده‌ای که همین الان در خود برنامه به‌روز شد (مثلاً یک شخص) تازه حساب می‌شود و فهرست کامل دوباره گرفته نمی‌شود */
function loaderFresh(n){ const memo = LOADER_MEMO[n]; if(!memo) return; Object.values(memo).forEach(m=>{ m.epoch = loaderEpochOf(n); m.at = Date.now(); }); }
(function(){
  const names = ['loadActivities','loadActivityLogs','loadAdTypes','loadAds','loadBranding','loadBusinessUnits','loadChannelDataFromServer','loadChannelStats','loadCustomers',
    'loadFeedbackList','loadFinData','loadHrData','loadInvData','loadMeetingActionLogs','loadMeetingActions','loadMeetings','loadMkData','loadMktAds','loadMktChannels','loadMyFeedback',
    'loadOkrKrs','loadOkrObjectives','loadPriceSettings','loadProcessRuns','loadProcesses','loadProductCategories','loadProducts','loadSales','loadSegmentGroups','loadSegments',
    'loadSerials','loadSourcingDecisions','loadUsersAndRoles','loadWarehouses','loadWarranties'];
  names.forEach(n=>{
    const orig = window[n]; if(typeof orig!=='function') return;
    const memo = {};
    LOADER_MEMO[n] = memo;
    window[n] = function(...args){
      const k = JSON.stringify(args), m = memo[k], now = Date.now();
      if(m && m.p && m.epoch===loaderEpochOf(n) && (m.busy || now - m.at < (LOADER_TTL_LONG[n] || LOADER_TTL))) return m.p;
      const rec = { epoch:loaderEpochOf(n), at:now, busy:true };
      LOADERS_PENDING++;
      const settle = ()=>{ if(--LOADERS_PENDING<=0){ LOADERS_PENDING = 0; if(DASH_DEFERRED){ DASH_DEFERRED = false; renderSoon(); } } };
      rec.p = Promise.resolve().then(()=>orig.apply(this, args)).then(v=>{ rec.busy = false; rec.at = Date.now(); DATA_VER++; settle(); return v; }, e=>{ delete memo[k]; settle(); throw e; });
      memo[k] = rec; return rec.p;
    };
  });
})();
(async function init(){
  ['myTasksFilter'].forEach(k=>{ try{ const v = localStorage.getItem('dentik.tab.'+k); if(v) state[k] = v; }catch(e){} });
  document.addEventListener('keydown', e=>{
    if(e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if(t && (t.tagName==='INPUT' || t.tagName==='TEXTAREA' || t.tagName==='SELECT' || t.isContentEditable)) return;
    if(document.querySelector('.modal-bg')) return;
    if(e.key==='/'){ const el = document.querySelector('.pg-search input'); if(el){ e.preventDefault(); el.focus(); } }
    else if(e.key==='n' || e.key==='N' || e.key==='ن'){ const b = document.querySelector('.pg-head .btn-add'); if(b){ e.preventDefault(); b.click(); } }
  });
  await checkSession();
  /* صفحه همان لحظه نشان داده می‌شود و فهرست‌ها پشت صحنه می‌رسند (قبلاً تا رسیدن همهٔ ۱۳ فهرست، از جمله همهٔ اشخاص و فاکتورها، صفحه خالی بود) */
  const boot = state.authUser ? Promise.all([loadChannelDataFromServer(), loadAds(), loadCustomers(), loadMktChannels(), loadChannelStats(), loadMktAds(), loadMeetings(), loadMeetingActions(), loadMeetingActionLogs(), loadUsersAndRoles(), loadBusinessUnits(), loadActivities(), loadWarehouses()]) : null;
  if(state.authUser && PREVIEW_UID){ await Promise.race([loadUsersAndRoles(), new Promise(r=>setTimeout(r, 1500))]); applyRolePreviewFromUrl(); }
  if(state.authUser){ const r = parseRouteHash(location.hash); if(r && routeAllowed(r.page)){ const k = HUB_TAB_KEY[r.page]; if(k && r.tab) state[k] = r.tab; if(r.page!==state.page) nav(r.page); } }
  render();
  if(boot) boot.then(()=>{ applyRolePreviewFromUrl(); render(); }).catch(()=>render());
  if(state.authUser && !PREVIEW_UID){ setTimeout(dbDailyBackupCheck, 4000); setTimeout(adsSyncCheck, 9000); setTimeout(birthdayAutoRun, 6000); setTimeout(siteBadgeLoop, 5000); if(state.page==='myMeetingActions') maybeLoadDashboardData().then(render); loadTableSettings().then(render); }
})();
/* دسترسی آنلاین: هر دقیقه و با برگشتن به پنجره، نقش و دسترسی‌ها دوباره از سرور خوانده می‌شود؛ اگر عوض شده باشد منو و صفحه بی‌خروج تازه می‌شوند */
let PERMS_LIVE_AT = 0;
async function permsRefresh(force){
  if(!state.authUser || state.rolePreviewName || (!force && Date.now() - PERMS_LIVE_AT < 20000)) return;
  PERMS_LIVE_AT = Date.now();
  try{
    const u = await api('me'); if(!u || !state.authUser) return;
    const sig = x => `${x.roleId}|${x.department||''}|${(x.permissions||[]).slice().sort().join(',')}`;
    if(sig(u)===sig(state.authUser)) return;
    Object.assign(state.authUser, { roleId:u.roleId, department:u.department, permissions:u.permissions||[] });
    if(typeof NAV_MAIN!=='undefined' && state.page && !routeAllowed(state.page)){ state.page = landingPage(); }
    showToast('دسترسی‌های شما به‌روز شد'); render();
  }catch(e){}
}
setInterval(()=>{ if(!document.hidden) permsRefresh(); }, 60000);
window.addEventListener('focus', ()=>permsRefresh());
/* میان‌بر جست‌وجو: Ctrl+K یا ⌘K */
document.addEventListener('keydown', e=>{ if((e.ctrlKey || e.metaKey) && (e.key==='k' || e.key==='K' || e.key==='ن') && state.authUser){ e.preventDefault(); openGlobalSearch(); } });

/* عبور از مرز موبایل (چرخش گوشی، تغییر اندازهٔ پنجره): چیدمان صفحه دوباره ساخته شود */
(function(){ let wasMob = window.innerWidth <= 700, t = null;
  window.addEventListener('resize', ()=>{ clearTimeout(t); t = setTimeout(()=>{ const m = window.innerWidth <= 700; if(m!==wasMob){ wasMob = m; if(state.authUser) render(); } }, 200); }); })();
