/* ======================= PAGE: DASHBOARD ======================= */

/* ======================= PAGE: OBJECTIVES LIST ======================= */


/* ======================= PAGE: OBJECTIVE DETAIL ======================= */

/* ======================= PAGE: MY WORK ======================= */
function calPageGoToday(){ state.calPageDate = getCurrentPersianYMD(); render(); }
function calPageNavDate(dir){
  const d = state.calPageDate;
  if(state.calPageView==='day') state.calPageDate = addDaysToPersianDate(d, dir);
  else if(state.calPageView==='week') state.calPageDate = addDaysToPersianDate(d, dir*7);
  else{
    let idx = MONTHS.indexOf(d.month) + dir, yIdx = YEARS.indexOf(d.year);
    if(idx<0){ idx=11; yIdx--; } if(idx>11){ idx=0; yIdx++; }
    yIdx = Math.max(0, Math.min(YEARS.length-1, yIdx));
    state.calPageDate = {year:YEARS[yIdx], month:MONTHS[idx], day:'۱'};
  }
  render();
}
function setCalPageView(v){ state.calPageView = v; state.calViewMenuOpen = false; render(); }
function calMonthDayClick(d){
  state.calPageDate = {year:state.calPageDate.year, month:state.calPageDate.month, day:fmtNum(d)};
  state.calPageView = 'day';
  render();
}
function calPageTitleLabel(){
  const d = state.calPageDate;
  if(state.calPageView==='day') return fmtDateShort(d.day, d.month, d.year);
  if(state.calPageView==='week'){
    const wIdx = persianDateWeekdayIndex(d.year, d.month, d.day);
    const weekStart = addDaysToPersianDate(d, -wIdx);
    const weekEnd = addDaysToPersianDate(weekStart, 6);
    return `${fmtDateShort(weekStart.day,weekStart.month,weekStart.year)} تا ${fmtDateShort(weekEnd.day,weekEnd.month,weekEnd.year)}`;
  }
  return `${d.month} ${d.year}`;
}
function actionChipHtml(a, compact){
  const label = a.title || a.description || 'تسک';
  return `<div onclick="event.stopPropagation();openActionDetail(${a.id})" style="background:#F0F0EE;border-radius:4px;padding:${compact?'2px 5px':'6px 9px'};font-size:${compact?'10.5px':'12px'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer" title="${label.replace(/"/g,'&quot;')}">${label}</div>`;
}
function calendarMonthViewHtml(){
  const year = state.calPageDate.year, month = state.calPageDate.month;
  const len = calendarMonthLength(month);
  const day1Weekday = persianDateWeekdayIndex(year, month, '۱');
  const today = getCurrentPersianYMD();
  let cells = '';
  for(let i=0;i<day1Weekday;i++) cells += `<div style="background:#FAFAFA;border:1px solid var(--border);min-height:96px"></div>`;
  for(let d=1; d<=len; d++){
    const dayActions = actionsForDate(year, month, fmtNum(d));
    const isToday = today.year===year && today.month===month && parseFa(today.day)===d;
    const shown = dayActions.slice(0,3);
    const extra = dayActions.length - shown.length;
    cells += `<div style="border:1px solid var(--border);min-height:96px;padding:5px;background:#fff;cursor:pointer" onclick="calMonthDayClick(${d})">
      <div style="font-size:11.5px;font-weight:700;width:20px;height:20px;display:flex;align-items:center;justify-content:center;${isToday?'background:#000;color:#fff;border-radius:50%':''}">${faDigits(d)}</div>
      <div style="margin-top:4px;display:flex;flex-direction:column;gap:2px">
        ${shown.map(a=>actionChipHtml(a,true)).join('')}
        ${extra>0? `<div style="font-size:10px;color:var(--ink-faint);padding:0 4px">+${faDigits(extra)} مورد دیگر</div>` : ''}
      </div>
    </div>`;
  }
  return `<div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr)">
      ${WEEKDAY_LABELS_FA.map(w=>`<div style="text-align:center;font-size:10px;color:var(--ink-faint);font-weight:700;padding:6px 0">${w}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr)">${cells}</div>
  </div>`;
}
function splitActionsByTime(dayActions){
  const allDay = [], timed = {};
  dayActions.forEach(a=>{
    if(a.schTime){
      const hour = parseInt(String(a.schTime).split(':')[0], 10);
      if(!timed[hour]) timed[hour] = [];
      timed[hour].push(a);
    } else {
      allDay.push(a);
    }
  });
  return {allDay, timed};
}
function calendarWeekViewHtml(){
  const focus = state.calPageDate;
  const wIdx = persianDateWeekdayIndex(focus.year, focus.month, focus.day);
  const weekStart = addDaysToPersianDate(focus, -wIdx);
  const today = getCurrentPersianYMD();
  const days = [];
  for(let i=0;i<7;i++) days.push(addDaysToPersianDate(weekStart, i));
  const daySplits = days.map(d=>splitActionsByTime(actionsForDate(d.year,d.month,d.day)));

  let headerCells = `<div style="width:48px;flex:none"></div>`;
  days.forEach((d,i)=>{
    const isToday = today.year===d.year && today.month===d.month && today.day===d.day;
    headerCells += `<div style="flex:1;min-width:88px;text-align:center;padding:8px 2px;border-right:1px solid var(--border)">
      <div style="font-size:10px;color:var(--ink-faint);font-weight:700">${WEEKDAY_LABELS_FA[i]}</div>
      <div style="margin-top:2px;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;${isToday?'background:#000;color:#fff;border-radius:50%':''}">${faDigits(parseFa(d.day))}</div>
    </div>`;
  });

  let allDayCells = `<div style="width:48px;flex:none;font-size:9px;color:var(--ink-faint);padding:6px 4px">بدون ساعت</div>`;
  daySplits.forEach(sp=>{
    allDayCells += `<div style="flex:1;min-width:88px;border-right:1px solid var(--border);padding:4px;display:flex;flex-direction:column;gap:2px">
      ${sp.allDay.map(a=>actionChipHtml(a,true)).join('')}
    </div>`;
  });

  let hourRows = '';
  for(let h=1; h<=23; h++){
    let rowCells = `<div style="width:48px;flex:none;font-size:10px;color:var(--ink-faint);padding:3px 6px">${faDigits(h)}:۰۰</div>`;
    daySplits.forEach(sp=>{
      const items = sp.timed[h] || [];
      rowCells += `<div style="flex:1;min-width:88px;border-right:1px solid var(--border);border-bottom:1px solid var(--border);min-height:34px;padding:2px;display:flex;flex-direction:column;gap:2px">
        ${items.map(a=>`<div onclick="openActionDetail(${a.id})" style="background:#F0F0EE;border-radius:3px;padding:2px 5px;font-size:10px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.title||a.description}</div>`).join('')}
      </div>`;
    });
    hourRows += `<div style="display:flex">${rowCells}</div>`;
  }

  return `<div style="overflow-x:auto">
    <div style="border:1px solid var(--border);border-radius:8px;overflow:hidden;min-width:680px">
      <div style="display:flex;background:#FAFAFA;border-bottom:1px solid var(--border)">${headerCells}</div>
      <div style="display:flex;border-bottom:2px solid var(--border)">${allDayCells}</div>
      <div style="max-height:480px;overflow-y:auto">${hourRows}</div>
    </div>
  </div>`;
}
function calendarDayViewHtml(){
  const d = state.calPageDate;
  const dayActions = actionsForDate(d.year, d.month, d.day);
  const {allDay, timed} = splitActionsByTime(dayActions);
  let hourRows = '';
  for(let h=1; h<=23; h++){
    const items = timed[h] || [];
    hourRows += `<div style="display:flex;border-bottom:1px solid var(--border);min-height:42px">
      <div style="width:52px;flex:none;font-size:10.5px;color:var(--ink-faint);padding:4px 8px">${faDigits(h)}:۰۰</div>
      <div style="flex:1;padding:3px 6px;display:flex;flex-direction:column;gap:3px">
        ${items.map(a=>`<div onclick="openActionDetail(${a.id})" style="background:#F0F0EE;border-radius:4px;padding:4px 8px;font-size:11.5px;cursor:pointer;display:flex;justify-content:space-between;gap:6px">
          <span>${a.title||a.description}</span>
        </div>`).join('')}
      </div>
    </div>`;
  }
  return `<div>
    <div style="border:1px solid var(--border);border-radius:8px 8px 0 0;background:#FAFAFA;padding:10px 12px">
      <div style="font-size:10.5px;color:var(--ink-faint);font-weight:700;margin-bottom:6px">کارهای بدون ساعت مشخص</div>
      <div style="display:flex;flex-direction:column;gap:5px">
        ${allDay.map(a=>`<div onclick="openActionDetail(${a.id})" style="background:#fff;border:1px solid var(--border);border-radius:5px;padding:7px 10px;font-size:12px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px">
          <span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.title||a.description}</span>${actionStatusBadge(a.status)}
        </div>`).join('') || `<div style="color:var(--ink-faint);font-size:11.5px">کاری بدون ساعت نیست</div>`}
      </div>
    </div>
    <div style="border:1px solid var(--border);border-top:none;border-radius:0 0 8px 8px;max-height:520px;overflow-y:auto">
      ${hourRows}
    </div>
  </div>`;
}
function calendarAgendaViewHtml(){
  const year = state.calPageDate.year, month = state.calPageDate.month;
  const len = calendarMonthLength(month);
  let groups = '';
  for(let d=1; d<=len; d++){
    const dayActions = actionsForDate(year, month, fmtNum(d));
    if(!dayActions.length) continue;
    groups += `<div style="margin-bottom:16px">
      <div style="font-size:12.5px;font-weight:800;color:var(--ink-faint);margin-bottom:6px">${fmtDateShort(fmtNum(d),month,year)}</div>
      <div style="display:flex;flex-direction:column;gap:5px">
        ${dayActions.map(a=>`<div onclick="openActionDetail(${a.id})" style="background:#fff;border:1px solid var(--border);border-radius:6px;padding:8px 12px;font-size:12.5px;cursor:pointer;display:flex;justify-content:space-between;align-items:center;gap:8px">
          <span>${a.title||a.description}</span>${actionStatusBadge(a.status)}
        </div>`).join('')}
      </div>
    </div>`;
  }
  return `<div>${groups || `<div style="color:var(--ink-faint);font-size:12.5px">کاری برای این ماه ثبت نشده</div>`}</div>`;
}

/* ======================= PAGE: PEOPLE ======================= */
/* فهرست مرکزی دسترسی‌ها (جدول app_permissions، migration 0004): جدول دسترسی‌های صفحهٔ نقش‌ها از همین ساخته می‌شود.
   ساختار تازه (scheme=2، migration 0043): بخش‌ها و فعالیت‌هایشان. */
let PERM_REGISTRY = null;
async function loadPermRegistry(){
  try{ const rows = await api('permissions_registry'); PERM_REGISTRY = Array.isArray(rows) && rows.length ? rows : null; }catch(e){ PERM_REGISTRY = null; }
}
/* ======================= صفحهٔ دسترسی‌های نقش (migration 0043) =======================
   هر منو یک گروه، هر بخش یک ردیف (هر بخش فقط یک بار — گارانتی، انبار، سرفصل، …) و ستون‌ها فعالیت‌ها:
   مشاهده (موارد خودش) · تیم (خودش و زیرمجموعه) · همه · ثبت · ویرایش · حذف · چاپ · PDF · اکسل · آپلود گروهی · سایر.
   ستون‌های هر گروه فقط آن‌هایی‌اند که در آن گروه به کار رفته‌اند؛ گروهِ تک‌بخشی (داشبورد، گزارش، …) هر امکانش یک ستون است.
   هر جای نرم‌افزار که آن بخش دیده یا ثبت شود همین تیک‌ها تعیین می‌کند؛ تب و منو از روی «مشاهده» ساخته می‌شوند. */
const PERM_STD = [['view','مشاهده'],['team','تیم'],['all','همه'],['create','ثبت'],['edit','ویرایش'],['delete','حذف'],['print','پرینت'],['pdf','PDF'],['excel','اکسل'],['import','آپلود گروهی']];
const PERM_STD_KEYS = PERM_STD.map(x=>x[0]);
function permCatalog(){
  const R = (PERM_REGISTRY||[]).filter(r=>+r.scheme===2);
  if(PERM_CATALOG && PERM_CATALOG.src===PERM_REGISTRY) return PERM_CATALOG.groups;
  const ents = R.filter(r=>!r.parent_key).sort((a, b)=>(+a.grp_order - +b.grp_order) || (+a.sort_order - +b.sort_order));
  const acts = {}; R.filter(r=>r.parent_key).sort((a, b)=>+a.sort_order - +b.sort_order).forEach(r=>{ (acts[r.parent_key] = acts[r.parent_key] || []).push(r); });
  const groups = [];
  ents.forEach(e=>{
    let g = groups.find(x=>x.group===e.grp); if(!g){ g = { group:e.grp, items:[] }; groups.push(g); }
    let A = acts[e.perm_key] || [];
    if(e.perm_key==='report') A = A.filter(a=>/^report\.(excel|pdf)$/.test(a.perm_key));   /* دسترسی هر گزارش جدا (rep*) است؛ کلید کلی هر بخش دیگر دستی داده نمی‌شود */
    g.items.push({ key:e.perm_key, label:e.label, note:String(e.note || '').replace(/(^|[\s،؛])کارها(\s›)/g, '$1عملیات$2'),
      std:Object.fromEntries(A.filter(a=>PERM_STD_KEYS.includes(a.perm_key.slice(e.perm_key.length + 1))).map(a=>[a.perm_key.slice(e.perm_key.length + 1), a])),
      special:A.filter(a=>!PERM_STD_KEYS.includes(a.perm_key.slice(e.perm_key.length + 1))), all:A.map(a=>a.perm_key) });
  });
  PERM_CATALOG = { src:PERM_REGISTRY, groups:permLayout(groups) };
  return PERM_CATALOG.groups;
}
let PERM_CATALOG = null;
const PM_ICO = { search:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>', copy:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>', back:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>' };
/* ترتیب و گروه‌بندی ردیف‌ها دقیقاً مثل منو و تب‌ها: گروه = منو، ردیف‌ها = ترتیب تب‌ها (بخش جدید که اینجا نیست آخر گروه خودش می‌آید) */
const PERM_LAYOUT = [
  ['داشبورد', ['dash']],
  ['عملیات', ['task', 'objective', 'meeting', 'process', 'protocol', 'form', 'checklist', 'run']],
  ['بازاریابی', ['campaign', 'ad', 'channel', 'brand', 'mktSettings']],
  ['ارتباط', ['siteChat', 'siteForm', 'siteSettings', 'smsMessage', 'smsSettings']],
  ['فرصت', ['opportunity', 'crmAction', 'survey', 'note']],
  ['خرید', ['purchaseInvoice', 'purchaseReturn', 'purchasePlan']],
  ['فروش', ['proforma', 'saleInvoice', 'saleReturn', 'invoiceTemplate']],
  ['خدمات', ['serviceForm', 'serviceInvoice', 'warranty']],
  ['مالی', ['receipt', 'payment', 'transfer', 'cheque', 'petty', 'finAccount', 'finCategory', 'budget', 'finScope']],
  ['حسابداری', ['journal', 'coa', 'approval', 'finSettings']],
  ['حقوق', ['payroll']],
  ['منابع انسانی', ['attendance', 'shift', 'leave', 'advance', 'bonus', 'employee', 'position', 'resume', 'termination', 'hrSettings']],
  ['آموزش', ['training', 'trainingCourse', 'trainingReview', 'trainingReport']],
  ['شخص', ['lead', 'customer', 'supplier', 'personEmployee']],
  ['انبار', ['stockIn', 'stockOut', 'stockOpening', 'stockCount', 'stockTransfer', 'warehouse', 'stock', 'asset']],
  ['محصول', ['product', 'productCategory', 'priceBuy', 'priceSell', 'priceService', 'serial']],
  ['تیکت', ['ticket']],
  ['گزارش', ['report', 'repPerf', 'repPerson', 'repCrm', 'repMkt', 'repSite', 'repSales', 'repServices', 'repPurchase', 'repStock', 'repProduct', 'repTreasury', 'repStatements', 'repHr']],
  ['تنظیمات', ['company', 'business', 'businessUnit', 'calendarSettings', 'user', 'role', 'audit', 'system']],
];
const PERM_RELABEL = { resume:'جذب و بانک رزومه (تب «جذب» و «رزومه‌ها»)', protocol:'پروتکل', repPerf:'گزارش‌های عملیات', personEmployee:'کارمند (تب «شخص»)', employee:'پروندهٔ کارمند (منابع انسانی)', termination:'پایان همکاری', business:'کسب‌وکارها', training:'آموزش من (یادگیرنده)', trainingCourse:'مدیریت مسیر و ماژول‌های آموزشی', trainingReview:'مربی: تأیید تمرین، سنجش و بازخورد (همهٔ افراد)', trainingReport:'گزارش آموزش', report:'خروجی گزارش‌ها (اکسل و PDF)' };
function permLayout(groups){
  const all = groups.flatMap(g=>g.items.map(r=>Object.assign(r, PERM_RELABEL[r.key] ? { label:PERM_RELABEL[r.key] } : {})));
  const by = new Map(all.map(r=>[r.key, r])), used = new Set(), out = [];
  PERM_LAYOUT.forEach(([name, keys])=>{ const items = keys.map(k=>by.get(k)).filter(Boolean); items.forEach(r=>used.add(r.key)); if(items.length) out.push({ group:name, items }); });
  groups.forEach(g=>{ const rest = g.items.filter(r=>!used.has(r.key)); if(!rest.length) return;
    const t = out.find(x=>x.group===g.group); if(t) t.items.push(...rest); else out.push({ group:g.group, items:rest }); });
  return out;
}
function openPermsEditor(roleId, userId){ state.permsEditorRoleId = roleId; state.permsEditorUserId = userId || null; render(); loadPermRegistry().then(render); }
/* دسترسی‌های یک کاربر = دسترسی‌های نقش او؛ برای دادن همان دسترسی به دیگران یا همان نقش را به آن‌ها بدهید یا از این نقش یک نقش تازه بسازید */
async function copyRolePerms(roleId){
  const ro = roleById(roleId); if(!ro) return;
  const name = (prompt('نام نقش تازه (با همین دسترسی‌ها):', `${ro.name} — کپی`)||'').trim(); if(!name) return;
  try{
    const r = await api('roles_save', {method:'POST', body:{ name }});
    const perms = {}; Object.keys(ro.permissions||{}).forEach(k=>{ if(k!=='@grp') perms[k] = !!ro.permissions[k]; });
    if(r.id && Object.keys(perms).length) await api('permissions_save', {method:'POST', body:{ roleId:r.id, perms }});
    await loadUsersAndRoles(); setTimeout(()=>permsRefresh(true), 300);
    showToast('نقش تازه با همین دسترسی‌ها ساخته شد'); if(r.id) openPermsEditor(r.id); else render();
  }catch(e){ alert(e.message || 'خطا در کپی دسترسی‌ها'); }
}
/* نوار تب گروه‌ها بالای صفحه (چسبیده): زدن روی هر گروه مستقیم می‌رود به همان گروه، بدون اسکرول طولانی */
function permGroupNavHtml(groups, q){
  if(q) return '';
  return `<div class="pm-gnav">${groups.map((g, i)=>`<button type="button" onclick="permGoGroup(${i})">${String(g.group).replace(/</g,'&lt;')}</button>`).join('')}</div>`;
}
function permGoGroup(i){
  const el = document.getElementById('pm-g-' + i); if(!el) return;
  const nav = document.querySelector('.pm-bar'), off = (nav ? nav.offsetHeight : 0) + 12;
  window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - off, behavior:'smooth' });
  document.querySelectorAll('.pm-gnav button').forEach((b, k)=>b.classList.toggle('on', k===i));
}
function permSearchToggle(){ state.permSearchOpen = !state.permSearchOpen; if(!state.permSearchOpen) state.permQ = ''; render(); if(state.permSearchOpen) setTimeout(()=>{ const e = document.getElementById('pm-q'); if(e) e.focus(); }, 0); }
/* انتخاب از منوی بالای صفحه: «r:نقش» یا «u:کاربر» */
function permsPick(v){
  const [t, id] = String(v).split(/:(.*)/);
  const emb = !!state.permsEmbedded;
  if(t==='u'){ const u = APP_USERS.find(x=>String(x.id)===String(id)); if(u && u.roleId){ if(emb){ state.permsTabRoleId = u.roleId; state.permsEditorUserId = u.id; render(); } else openPermsEditor(u.roleId, u.id); } }
  else if(t==='r'){ if(emb){ state.permsTabRoleId = id; state.permsEditorUserId = null; render(); } else openPermsEditor(id); }
}
function permsSwitchTo(uid){ const u = APP_USERS.find(x=>String(x.id)===String(uid)); if(u && u.roleId) openPermsEditor(u.roleId, u.id); }
function closePermsEditor(){ state.permsEditorRoleId = null; state.permsEditorUserId = null; render(); }
function permKeyChecked(role, key){ if(role.id === 'admin') return true; const v = role.permissions[key]; return v===true || v===1; }
/* ثبت چند تیک با هم. روشن کردن «تیم»، «همه» یا هر فعالیت دیگری، «مشاهده»ی همان بخش را هم روشن می‌کند (بی مشاهده تب دیده نمی‌شود)؛
   خاموش کردن «مشاهده» فقط همان را خاموش می‌کند (مثلاً «ثبت مشتری» از داخل فاکتور بدون دیدن فهرست مشتری‌ها ممکن است). */
function permWrite(roleId, pairs){
  const role = roleById(roleId); if(!role) return;
  if(!PERM_REGISTRY){ showToast('فهرست دسترسی‌ها هنوز بارگذاری نشده؛ چند لحظه بعد دوباره امتحان کنید'); loadPermRegistry().then(render); return; }
  const mine = state.authUser && state.authUser.roleId==='admin' ? null : new Set(state.authUser ? state.authUser.permissions||[] : []);
  const may = key => !mine || mine.has(key);
  const writes = {}; let skipped = 0;
  const set = (key, v) => { if(v && !may(key)){ skipped++; return; } writes[key] = !!v; role.permissions[key] = !!v; };
  pairs.forEach(([key, v])=>{
    set(key, v);
    const dot = key.indexOf('.'), ent = key.slice(0, dot), act = key.slice(dot + 1);
    if(v && dot>0 && act!=='view' && ['team','all'].includes(act) && !permKeyChecked(role, ent + '.view') && (PERM_REGISTRY||[]).some(r=>r.perm_key===ent + '.view')) set(ent + '.view', true);
  });
  if(skipped) showToast(`${fmtNum(skipped)} دسترسی را خودتان ندارید و داده نشد`);
  render();
  /* همه با هم در یک درخواست و یک تراکنش؛ اگر سرور نپذیرفت، دلیلش نشان داده و وضعیت واقعی دوباره خوانده می‌شود */
  api('permissions_save', {method:'POST', body:{ roleId, perms:writes }})
    .then(()=>showToast('دسترسی ثبت شد'))
    .catch(e=>{ alert(e.message || 'خطا در ثبت دسترسی'); loadUsersAndRoles().then(render); });
}
function permRowByKey(key){ for(const g of permCatalog()) for(const r of g.items) if(r.key===key) return r; return null; }
function togglePermKey(roleId, key, checked){ permWrite(roleId, [[key, checked]]); }
function toggleRowAllPerms(roleId, key, checked){ const r = permRowByKey(key); if(r) permWrite(roleId, r.all.map(k=>[k, checked])); }
function toggleGroupPerms(roleId, groupIdx, checked){
  const g = permCatalog()[groupIdx]; if(!g) return;
  permWrite(roleId, g.items.flatMap(r=>r.all.map(k=>[k, checked])));
}
function permEditorLock(role){
  if(!perm('role.permissions')) return 'برای تغییر دسترسی‌ها، امکان «تنظیم دسترسی نقش‌ها» لازم است.';
  if(state.authUser.roleId==='admin') return '';
  if(role.id==='admin') return 'دسترسی‌های نقش «مدیر سیستم» را فقط خود مدیر سیستم تغییر می‌دهد.';
  if(role.id===state.authUser.roleId) return 'دسترسی‌های نقش خودتان را نمی‌توانید تغییر دهید.';
  return '';
}
function pagePermsEditor(roleId, embedded){
  state.permsEmbedded = !!embedded;
  const role = roleById(roleId);
  if(!role) return `<div class="page-title-top">نقش یافت نشد</div>`;
  if(!PERM_REGISTRY){ loadPermRegistry().then(render); return '<div class="tf-note tf-keep">در حال دریافت فهرست دسترسی‌ها…</div>'; }
  const groups = permCatalog();
  if(!groups.length) return '<div class="tf-note tf-keep">فهرست دسترسی‌های تازه در دیتابیس نیست — migration 0043 را اجرا کنید.</div>';
  const lock = permEditorLock(role), dis = lock ? 'disabled' : '';
  /* کسی که مدیر سیستم نیست فقط دسترسی‌هایی را می‌دهد که خودش دارد */
  const mayGive = key => !state.authUser || state.authUser.roleId==='admin' || hasPerm(key);
  const esc = x => String(x||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
  const box = (key, checked, onchange, title) => `<input type="checkbox" class="pm-cb" ${checked?'checked':''} ${dis || (!checked && !mayGive(key) ? 'disabled title="این دسترسی را خودتان ندارید"' : '')} onchange="${onchange}" title="${esc(title)}"/>`;
  const q = (state.permQ || '').trim();
  const sections = groups.map((g, groupIdx)=>{
    let items = q ? g.items.filter(r=>r.label.includes(q) || r.note.includes(q) || g.group.includes(q)) : g.items;
    /* گروه گزارش: بالایش تب هر بخش؛ زدن روی تب فقط ردیف‌های همان بخش را نشان می‌دهد */
    let repTabs = '';
    if(g.group==='گزارش' && !q){
      const secs = g.items.filter(r=>/^rep[A-Z]/.test(r.key)), cur = state.permRepTab && secs.some(r=>r.key===state.permRepTab) ? state.permRepTab : '';
      repTabs = `<div class="pm-reptabs"><button type="button" class="${cur==='' ? 'on' : ''}" onclick="state.permRepTab='';render()">همه</button>${secs.map(r=>`<button type="button" class="${cur===r.key ? 'on' : ''}" onclick="state.permRepTab='${r.key}';render()">${esc(r.label.replace(/^گزارش‌های\s+/, ''))}</button>`).join('')}</div>`;
      if(cur) items = g.items.filter(r=>r.key===cur || r.key==='report');
    }
    if(!items.length) return '';
    /* ستون‌ها: فقط فعالیت‌های استانداردی که در این گروه هست؛ گروه تک‌بخشی امکان‌های خاصش را هم ستون‌به‌ستون نشان می‌دهد */
    const stdCols = PERM_STD.filter(([k])=>items.some(r=>r.std[k]));
    const single = g.items.length===1;
    const spCols = single ? items[0].special : [];
    const spLabel = l => String(l||'').replace(/^(ویجت|گزارش)\s+/, '').replace('فروشندگان', 'کارشناسان فروش');
    const hasOther = !single && items.some(r=>r.special.length);
    const cell = (row, a) => `<td class="pm-c">${a ? box(a.perm_key, permKeyChecked(role, a.perm_key), `togglePermKey('${roleId}','${a.perm_key}',this.checked)`, `${row.label} — ${a.label}`) : '<span class="pm-na"></span>'}</td>`;
    const rows = items.map(row=>{
      const allOn = row.all.length>0 && row.all.every(k=>permKeyChecked(role, k));
      const std = stdCols.map(([k])=>cell(row, row.std[k])).join('') + spCols.map(a=>cell(row, a)).join('');
      const sp = row.special.map(a=>`<label class="pm-chip">${box(a.perm_key, permKeyChecked(role, a.perm_key), `togglePermKey('${roleId}','${a.perm_key}',this.checked)`, a.label)}<span>${esc(a.label)}</span></label>`).join('');
      return `<tr><td class="pm-name"><label>${box(row.key, allOn, `toggleRowAllPerms('${roleId}','${row.key}',this.checked)`, 'همهٔ فعالیت‌های این بخش')}<span>${esc(row.label)}</span></label>${row.note ? `<div class="pm-note">${esc(row.note)}</div>` : ''}</td>${std}${hasOther ? `<td class="pm-other">${sp ? `<div class="pm-chips">${sp}</div>` : '<span class="pm-na"></span>'}</td>` : ''}</tr>`;
    }).join('');
    const groupAll = items.every(r=>r.all.every(k=>permKeyChecked(role, k)));
    return `<div class="card pm-card" id="pm-g-${groupIdx}">
      <div class="pm-gh"><label>${box('@grp', groupAll, `toggleGroupPerms('${roleId}',${groupIdx},this.checked)`, 'همهٔ دسترسی‌های این گروه')}<span>${esc(g.group)}</span></label></div>
      ${repTabs}
      <div class="pm-wrap"><table class="pm-table pm-v3"><thead><tr><th class="pm-name">بخش</th>${stdCols.map(([, l])=>`<th class="pm-ch">${l}</th>`).join('')}${spCols.map(a=>`<th class="pm-ch">${esc(spLabel(a.label))}</th>`).join('')}${hasOther ? '<th class="pm-oh">سایر</th>' : ''}</tr></thead>
        <tbody>${rows}</tbody></table></div></div>`;
  }).join('');
  const pu = state.permsEditorUserId ? APP_USERS.find(u=>String(u.id)===String(state.permsEditorUserId)) : null;
  const same = APP_USERS.filter(u=>u.roleId===role.id && u.active!==false);
  const swUsers = APP_USERS.filter(u=>u.active!==false).sort((a, b)=>String(a.fullName).localeCompare(String(b.fullName), 'fa'));
  const sel = pu ? 'u:' + pu.id : 'r:' + role.id;
  const picker = `<select class="pm-usw" title="نقش یا کاربر" onchange="permsPick(this.value)"><optgroup label="نقش‌ها">${(ROLES||[]).filter(r=>r.id!=='admin' || (state.authUser && state.authUser.roleId==='admin')).map(r=>`<option value="r:${r.id}" ${sel==='r:'+r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>
    <optgroup label="کاربران">${swUsers.map(u=>`<option value="u:${u.id}" ${sel==='u:'+u.id ? 'selected' : ''}>${esc(u.fullName)}${u.roleId ? ' — ' + esc((roleById(u.roleId)||{}).name || '') : ''}</option>`).join('')}</optgroup></select>`;
  const ib = (ico, title, on) => `<button type="button" class="pm-ib" title="${title}" onclick="${on}">${ico}</button>`;
  const bar = `<div class="pm-bar">
    <div class="pm-bar-r">${state.permsEmbedded ? '' : ib(PM_ICO.back, 'بازگشت به نقش‌ها', 'closePermsEditor()')}${picker}</div>
    ${q ? '' : permGroupNavHtml(groups, q)}
    <div class="pm-bar-l">
      <span class="pm-sw ${state.permSearchOpen || q ? 'open' : ''}"><button type="button" class="pm-ib" title="جست‌وجوی بخش" onclick="permSearchToggle()">${PM_ICO.search}</button><input id="pm-q" placeholder="جست‌وجوی بخش…" value="${esc(q)}" oninput="state.permQ=this.value;clearTimeout(window.__pmq);window.__pmq=setTimeout(()=>{render();const e=document.getElementById('pm-q');if(e){e.focus();e.setSelectionRange(e.value.length,e.value.length);}},250)"/></span>
      ${perm('role.preview') ? ib(ICO.eye, 'پیش‌نمایش با نمای این نقش', `openRolePreview('${role.id}')`) : ''}
      ${perm('role.create') ? ib(PM_ICO.copy, 'کپی این دسترسی‌ها به نقش تازه', `copyRolePerms('${role.id}')`) : ''}
    </div></div>`;
  return `
  ${bar}
  ${lock ? `<div class="tf-note tf-keep">${lock}</div>` : ''}
  ${sections}
  <div class="de-hint" style="margin:12px 0 4px">${pu ? `دسترسی‌های کاربر «${esc(pu.fullName)}» همان دسترسی‌های نقش «${esc(role.name)}» است. ` : ''}کاربرانی که همین دسترسی‌ها را دارند (نقش «${esc(role.name)}»): ${same.length ? same.map(u=>esc(u.fullName)).join('، ') : '—'}.</div>
  <div class="de-hint" style="margin-bottom:8px">هر بخش فقط یک بار آمده و هر جای نرم‌افزار که آن بخش باشد همین تیک‌ها حساب می‌شود. «مشاهده» = موارد خود کاربر؛ «تیم» = خودش و زیرمجموعه‌اش در چارت سازمانی؛ «همه» = همهٔ موارد. تب و منو با «مشاهده» دیده می‌شوند.</div>
  `;
}
function setBrandSegTab(t){ state.brandSegTab = t; render(); }
function pageBrandingSegmentation(){
  const tab = state.brandSegTab || 'segments';
  const tabs = stdTabsHtml([['segments','مشتریان'], ['branding','شرکت'], ['cx','تجربه مشتری']], tab, 'setBrandSegTab');
  return tab==='segments' ? pageSegments(tabs) : tab==='cx' ? pageCxCanvas(tabs) : pageBranding(tabs);
}
function pageBranding(tabs){
  const updated = BRANDING.updatedYear ? fmtDateShort(BRANDING.updatedDay, BRANDING.updatedMonth, BRANDING.updatedYear) : null;
  const txt = f => BRANDING.extra[f.id]||'';
  const cols = [
    { id:'drag', label:'', width:26, clip:false, cell:()=>`<span style="cursor:grab;color:#b5b5b0;display:inline-flex" title="بکشید و رها کنید">${DRAG_GRIP_SVG}</span>` },
    { id:'label', label:'عنوان', width:220, align:'right', strong:true, filter:true, text:f=>f.label, cell:f=>f.label },
    { id:'text', label:'شرح', align:'right', filter:true, text:txt, exportCell:f=>txt(f).replace(/\n/g,'<br>'), cell:f=>txt(f).replace(/</g,'&lt;')||'—' },
  ];
  return pageShell({ title:'برندینگ', tabs, tools:`
      ${dtSearchBoxHtml('branding', cols)}
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('branding','برندبوک')">${ICO.pdf}</button>
      <button class="icon-only-btn" title="دانلود Word" onclick="exportTableWord('branding','برندبوک')">${ICO.doc}</button>
      <button class="btn-add" title="ثبت برندبوک" onclick="openBrandItemForm()">${ICO.plus}</button>`,
    body: dentikTable('branding', { cols, list:BRANDING_FIELDS, paging:false, emptyText:'هنوز بندی تعریف نشده', rowClick:f=>`openBrandItemForm(${f.id})`,
      rowAttrs:f=>`draggable="true" ondragstart="brandDragId=${f.id}" ondragover="event.preventDefault()" ondrop="brandDrop(event,${f.id})"` })
      + (updated? `<div class="dt-updated">به‌روزرسانی ${updated}</div>` : '') + brandItemFormHtml() });
}
/* ---- فرم استاندارد «بند برندینگ»: عنوان + متن ---- */
let brandDragId = null;
async function brandDrop(e, targetId){
  e.preventDefault();
  const a = BRANDING_FIELDS, from = a.findIndex(f=>f.id===brandDragId), to = a.findIndex(f=>f.id===targetId);
  brandDragId = null;
  if(from<0 || to<0 || from===to) return;
  a.splice(to, 0, a.splice(from, 1)[0]); render();
  try{ await api('branding_fields_save', {method:'POST', body:{fields:a}}); await loadBranding(); render(); }
  catch(err){ alert(err.message||'خطا در ثبت'); }
}
function openBrandItemForm(id){ state.brandItemForm = { id: id||null }; render(); }
function closeBrandItemForm(){ state.brandItemForm = null; render(); }
function brandItemFormHtml(){
  const st = state.brandItemForm; if(!st) return '';
  const f = st.id ? BRANDING_FIELDS.find(x=>x.id===st.id) : null;
  if(st.id && !f){ state.brandItemForm = null; return ''; }
  return stdFormHtml({ recordId: f? f.id : null, entity:'برندبوک', isEdit:!!f, name: f? f.label : '', width:640, formKey:'brandItem', stayOpen:true,
    onSave:'saveBrandItemForm()', onClose:'closeBrandItemForm', onDelete: f? `deleteBrandItem(${f.id})` : null, body:`
      <div class="field"><label>عنوان</label><input id="bi-label" value="${f? String(f.label).replace(/"/g,'&quot;') : ''}" placeholder="مثلاً: پرسونای مخاطب"/></div>
      <div class="field"><label>شرح</label><textarea id="bi-text" style="height:260px">${f? (BRANDING.extra[f.id]||'').replace(/</g,'&lt;') : ''}</textarea></div>` });
}
async function saveBrandItemForm(){
  const st = state.brandItemForm; if(!st) return;
  const label = document.getElementById('bi-label').value.trim();
  const text = document.getElementById('bi-text').value;
  if(!label){ alert('عنوان را وارد کنید.'); return; }
  try{
    const cur = st.id ? BRANDING_FIELDS.find(x=>x.id===st.id) : null;
    if(!cur || cur.label!==label){
      const fields = cur ? BRANDING_FIELDS.map(x=>x.id===cur.id? {...x, label} : x) : [...BRANDING_FIELDS, {id:null, label}];
      await api('branding_fields_save', {method:'POST', body:{fields}});
      await loadBranding();
    }
    const saved = cur ? BRANDING_FIELDS.find(x=>x.id===cur.id) : BRANDING_FIELDS.slice().reverse().find(x=>x.label===label);
    if(saved) await saveBrandingCell(saved.id, text);
    state.brandItemForm = saved ? { id:saved.id } : null;
    render();
    return true;
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteBrandItem(id){
  const f = BRANDING_FIELDS.find(x=>x.id===id); if(!f) return;
  if(!await dkConfirm(`«${f.label}» از برندبوک حذف شود؟`)) return;
  try{ await api('branding_fields_save', {method:'POST', body:{fields:BRANDING_FIELDS.filter(x=>x.id!==id)}}); state.brandItemForm = null; await loadBranding(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
async function saveBrandingCell(fieldId, value){
  fieldId = String(fieldId);
  if((BRANDING.extra[fieldId]||'') === value) return;
  const today = getCurrentPersianYMD();
  BRANDING.extra[fieldId] = value;
  BRANDING.updatedYear = today.year; BRANDING.updatedMonth = today.month; BRANDING.updatedDay = today.day;
  try{ await saveBrandingApi({ extra: JSON.stringify(BRANDING.extra), updatedYear:today.year, updatedMonth:today.month, updatedDay:today.day }); dentikToast('ثبت شد'); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
function closeBrandFieldsModal(){ state.brandFieldsDraft = null; render(); }
function brandFieldsHarvest(){
  const d = state.brandFieldsDraft; if(!d) return;
  d.forEach((f,i)=>{ const el = document.getElementById('bf-label-'+i); if(el) f.label = el.value; });
}
DND_HANDLERS.bf = (g, from, to)=>{ brandFieldsHarvest(); arrMove(state.brandFieldsDraft, from, to); sfForgetInputs('closeBrandFieldsModal'); render(); };

function pageSegments(tabs){
  const groupOrder = id => SEGMENT_GROUPS.findIndex(g=>String(g.id)===String(id));
  const gName = gid => (SEGMENT_GROUPS.find(g=>String(g.id)===String(gid))||{}).name || '—';
  const list = CUSTOMER_SEGMENTS.slice().sort((a,b)=> groupOrder(a.groupId)-groupOrder(b.groupId) || a.sortOrder-b.sortOrder);
  const cols = [
    { id:'group', label:'گروه', width:140, strong:true, dedupe:true, sort:x=>groupOrder(x.groupId), filter:true, text:x=>gName(x.groupId), cell:x=>`<a href="javascript:void(0)" class="inv-add" title="افزودن بخش به این گروه" onclick="event.stopPropagation();openSegmentModal(${x.groupId})">${gName(x.groupId)} <span class="fin-dim">+</span></a>` },
    { id:'name', label:'بخش', width:170, sort:x=>x.name, filter:true, text:x=>x.name, cell:x=>x.name },
    { id:'needs', label:'دغدغه‌ها و نیازها', align:'right', filter:true, text:x=>x.needs||'', cell:x=>x.needs||'—' },
    { id:'value', label:'ارزش پیشنهادی', align:'right', filter:true, text:x=>x.valueProposition||'', cell:x=>x.valueProposition||'—' },
  ];
  return pageShell({ title:'برندینگ', tabs, tools:`
      ${dtSearchBoxHtml('segments', cols)}
      <button class="pg-ctl" onclick="openSegGroupsModal()">گروه‌ها</button>
      <button class="btn" onclick="openSegmentGroupModal()">+ گروه</button>`, body:`
  ${dentikTable('segments', { cols, list, emptyText:'هنوز بخشی تعریف نشده', rowClick:x=>`editSegment(${x.id})`,
    rowAttrs:x=>`draggable="true" ondragstart="segDragRow=${x.id}" ondragover="event.preventDefault()" ondrop="segDropRow(event,${x.id})"` })}
  ${segGroupsModalHtml()}
  ${segmentGroupModalHtml()}
  ${segmentModalHtml()}
  ` });
}

let segDragRow = null;
async function segDropRow(e, targetId){
  e.preventDefault();
  const drag = CUSTOMER_SEGMENTS.find(x=>x.id===segDragRow), target = CUSTOMER_SEGMENTS.find(x=>x.id===targetId);
  segDragRow = null;
  if(!drag || !target || drag.id===target.id || drag.groupId!==target.groupId) return;
  const sib = CUSTOMER_SEGMENTS.filter(x=>x.groupId===drag.groupId).sort((a,b)=>a.sortOrder-b.sortOrder);
  sib.splice(sib.findIndex(x=>x.id===drag.id),1);
  sib.splice(sib.findIndex(x=>x.id===target.id),0,drag);
  sib.forEach((x,i)=>{ x.sortOrder = i; });
  render();
  try{ await api('segments_reorder', {method:'POST', body:{order: sib.map(x=>({id:x.id, sortOrder:x.sortOrder}))}}); }
  catch(err){ showToast('خطا در ثبت ترتیب'); }
}
function openSegGroupsModal(){ state.segGroupsModal = true; render(); }
function closeSegGroupsModal(){ state.segGroupsModal = false; render(); }
function segGroupsModalHtml(){
  if(!state.segGroupsModal) return '';
  return stdFormHtml({ entity:'گروه‌ها', isEdit:true, name:'', width:400, readOnly:true, onClose:'closeSegGroupsModal', tools:`<button type="button" class="icon-only-btn" title="ثبت گروه" onclick="openSegmentGroupModal()">${ICO.plus}</button>`, body:`
    <div style="margin-top:10px"><div class="sf-list">${SEGMENT_GROUPS.map(g=>`<div class="sf-list-row" onclick="editSegmentGroup(${g.id})">${g.name}</div>`).join('') || '<div style="color:var(--ink-faint);font-size:13px">گروهی نیست</div>'}</div></div>` });
}
function openSegmentGroupModal(){ state.segmentGroupModal = 'new'; render(); }
function editSegmentGroup(id){ state.segmentGroupModal = id; render(); }
function closeSegmentGroupModal(){ state.segmentGroupModal = null; render(); }
function segmentGroupModalHtml(){
  if(!state.segmentGroupModal) return '';
  const isEdit = state.segmentGroupModal!=='new';
  const g = isEdit ? SEGMENT_GROUPS.find(x=>x.id===state.segmentGroupModal) : null;
  if(isEdit && !g){ state.segmentGroupModal = null; return ''; }
  return stdFormHtml({ recordId: g? g.id : null, entity:'گروه', isEdit:isEdit, name:g? g.name : '', formKey:'segmentGroup', onSave:`saveSegmentGroupModal()`, onClose:'closeSegmentGroupModal', onDelete:g? `deleteSegmentGroup(${g.id})` : null, body:`
      <div class="field"><label>نام گروه</label><input id="seggrp-name" value="${g?g.name:''}" placeholder="مثلاً: بر اساس جغرافیا"/></div>` });
}
async function saveSegmentGroupModal(){
  const name = document.getElementById('seggrp-name').value.trim();
  if(!name){ alert('نام گروه را وارد کنید.'); return; }
  const isEdit = state.segmentGroupModal!=='new';
  const body = {name};
  if(isEdit) body.id = state.segmentGroupModal;
  try{
    await saveSegmentGroupApi(body);
    showToast(isEdit?'گروه به‌روزرسانی شد':'گروه اضافه شد');
    state.segmentGroupModal = null;
    await loadSegmentGroups();
    render();
  }catch(e){ alert(e.message||'خطا در ثبت گروه'); }
}
async function deleteSegmentGroup(id){
  if(!await dkConfirm('این گروه و همهٔ بخش‌های زیرمجموعه‌اش حذف شوند؟')) return;
  try{ await deleteSegmentGroupApi(id); await Promise.all([loadSegmentGroups(), loadSegments()]); render(); }
  catch(e){ showToast('خطا در حذف'); }
}
function openSegmentModal(groupId){ state.segmentModal = {mode:'new', groupId}; render(); }
function editSegment(id){ const s=CUSTOMER_SEGMENTS.find(x=>x.id===id); state.segmentModal = {mode:'edit', id, groupId:s?parseInt(s.groupId,10):null}; render(); }
function closeSegmentModal(){ state.segmentModal = null; render(); }
function segmentModalHtml(){
  if(!state.segmentModal) return '';
  const {mode, id} = state.segmentModal;
  const s = mode==='edit' ? CUSTOMER_SEGMENTS.find(x=>x.id===id) : null;
  if(mode==='edit' && !s){ state.segmentModal = null; return ''; }
  return stdFormHtml({ recordId: s? s.id : null, entity:'بخش مشتریان', isEdit:mode==='edit', name:s? s.name : '', formKey:'segment', onSave:`saveSegmentModal()`, onClose:'closeSegmentModal', onDelete:s? `deleteSegment(${s.id})` : null, body:`
      <div class="field"><label>گروه</label><select id="seg-group">${SEGMENT_GROUPS.map(g=>`<option value="${g.id}" ${String(g.id)===String(state.segmentModal.groupId)?'selected':''}>${g.name}</option>`).join('')}</select></div>
      <div class="field"><label>نام بخش</label><input id="seg-name" value="${s?s.name:''}" placeholder="مثلاً: مشتریان شمال کشور"/></div>
      <div class="field"><label>دغدغه‌ها و نیازها</label><textarea id="seg-needs" style="min-height:70px">${s?s.needs:''}</textarea></div>
      <div class="field"><label>ارزش پیشنهادی</label><textarea id="seg-value" style="min-height:70px">${s?s.valueProposition:''}</textarea></div>` });
}
async function saveSegmentModal(){
  const name = document.getElementById('seg-name').value.trim();
  if(!name){ alert('نام بخش را وارد کنید.'); return; }
  const {mode, id} = state.segmentModal;
  const groupId = parseInt(document.getElementById('seg-group').value, 10) || state.segmentModal.groupId;
  const body = { name, groupId, needs: document.getElementById('seg-needs').value, valueProposition: document.getElementById('seg-value').value };
  if(mode==='edit') body.id = id;
  try{
    await saveSegmentApi(body);
    showToast(mode==='edit'?'بخش به‌روزرسانی شد':'بخش اضافه شد');
    state.segmentModal = null;
    await loadSegments();
    render();
  }catch(e){ alert(e.message||'خطا در ثبت بخش'); }
}
async function deleteSegment(id){
  if(!await dkConfirm('این بخش حذف شود؟')) return;
  try{ await deleteSegmentApi(id); await loadSegments(); render(); }
  catch(e){ showToast('خطا در حذف'); }
}
/* محصول › کالا و محصول › خدمات: دو جدول جدا از همان فهرست (خدمات = محصول بدون موجودی) */
function pageProducts(){
  const svc = state.productsKind==='services', key = svc ? 'productsSvc' : 'products';
  const cols = [
    { id:'code', label:'کد', sort:p=>+p.code||0, filter:true, text:p=>p.code||'', cell:p=>p.code ? `<span class="num">${faDigits(p.code)}</span>` : '—' },
    { id:'unit', label:'واحد', sort:p=>p.unit||'', filter:true, text:p=>p.unit||'', cell:p=>p.unit || '—' },
    { id:'category', label:'دسته', sort:p=>p.category, filter:true, text:p=>p.category||'', cell:p=>p.category||'—' },
    { id:'whs', label:'انبار', text:p=>p.isStock===false ? '' : p.warehouseIds.length ? p.warehouseIds.map(whName).join('، ') : 'همه', cell:p=>p.isStock===false ? '—' : p.warehouseIds.length ? p.warehouseIds.map(whName).join('، ') : 'همه' },
    { id:'name', label:'عنوان', strong:true, sort:p=>p.name, filter:true, text:p=>p.name||'', cell:p=>p.name },
    { id:'active', label:'وضعیت', width:80, filter:'select', options:[['all','همه'], ['on','فعال'], ['off','غیرفعال']], match:(p, v)=>(p.active!==false)===(v==='on'), sort:p=>p.active===false ? 0 : 1, text:p=>p.active===false ? 'غیرفعال' : 'فعال', cell:p=>p.active===false ? stPill('غیرفعال', 'n') : stPill('فعال', 'g') },
    { id:'priceUsd', label:'قیمت ($)', sort:p=>p.priceUsd||0, cell:p=>`<span class="num">${p.priceUsd!==null? fmtNum(p.priceUsd) : '—'}</span>` },
    { id:'price', label:'قیمت (تومان)', sort:p=>p.price, filter:true, text:p=>String(p.price), cell:p=>`<span class="num">${fmtMoney(p.price)}</span>` },
  ].filter(c=>!(svc && c.id==='whs'));
  const list = PRODUCTS.filter(p=>(p.isStock===false)===svc);
  return pageShell({ title: svc ? 'خدمات' : 'کالا', tools:`
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadProductsSheet('${key}')">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('${key}','${svc ? 'گزارش خدمات' : 'گزارش کالاها'}')">${ICO.pdf}</button>
      <button class="icon-only-btn" title="به‌روزرسانی لیست قیمت" style="font-weight:800" onclick="openPriceUpdateModal()">$</button>
      ${perm('product.edit') ? `<button class="icon-only-btn" title="یکدست کردن نام کالاها" style="font-weight:800" onclick="openProductNames()">Aa</button>` : ''}
      ${dtSearchBoxHtml(key, cols)}
      <button class="btn" onclick="state.productNewKind='${svc ? 'service' : 'stock'}';openProductModal()">+افزودن</button>
    `, body:`
  ${dentikTable(key, {
    bulkDelete:{ action:'products_delete', body:p=>({id:p.id}), can:()=>perm('product.delete'), after:()=>loadProducts() },
    cols, list, select:true, emptyText: svc ? 'هنوز خدمتی تعریف نشده' : 'هنوز کالایی تعریف نشده',
    rowClick: p=>`editProduct(${p.id})`,
  })}
  ${priceUpdateModalHtml()}${productNamesHtml()}
  ` });
}
function openPriceUpdateModal(){ state.priceUpdateModal = 'rate'; state.priceUpdateDraft = null; render(); }
function closePriceUpdateModal(){ state.priceUpdateModal = null; state.priceUpdateDraft = null; render(); }
function priceUpdateModalHtml(){
  if(!state.priceUpdateModal) return '';
  const lastUpdate = PRICE_SETTINGS.updatedYear ? fmtDateShort(PRICE_SETTINGS.updatedDay, PRICE_SETTINGS.updatedMonth, PRICE_SETTINGS.updatedYear) : 'هنوز به‌روزرسانی نشده';
  if(state.priceUpdateModal==='rate'){
    return stdFormHtml({ entity:'به‌روزرسانی لیست قیمت', isEdit:true, name:'', onSave:`calcBulkPrices()`, saveLabel:'محاسبه', onClose:'closePriceUpdateModal', body:`
        <div style="font-size:12px;color:var(--ink-faint);margin-bottom:14px;display:flex;flex-direction:column;gap:3px">
          <div>آخرین به‌روزرسانی: ${lastUpdate}</div>
          <div>آخرین نرخ ارز: ${PRICE_SETTINGS.lastRate? fmtMoney(PRICE_SETTINGS.lastRate)+' تومان' : '—'}</div>
        </div>
        <div class="field"><label>نرخ دلار جدید (تومان)</label><input id="price-rate-input" type="text" inputmode="numeric" oninput="this.value=fmtNum(parseFa(this.value))"/></div>` });
  }
  const draft = state.priceUpdateDraft;
  return stdFormHtml({ entity:'بازبینی لیست قیمت جدید', isEdit:true, name:'', width:560, onSave:`saveBulkPrices()`, saveLabel:'ثبت لیست قیمت', onClose:'closePriceUpdateModal', body:`
      <div style="font-size:12px;color:var(--ink-faint);margin-bottom:12px">نرخ دلار: ${fmtMoney(draft.rate)} تومان — می‌تونی قیمت هرکدوم رو قبل از ذخیره ویرایش کنی</div>
      <div class="xlsx-wrap" style="max-height:360px;overflow-y:auto">
        <table class="xlsx">
          <thead><tr><th style="text-align:right">محصول</th><th>قیمت ($)</th><th>قیمت جدید (تومان)</th></tr></thead>
          <tbody>
            ${draft.items.map((it,idx)=>`<tr>
              <td style="text-align:right;padding-right:8px">${it.name}</td>
              <td class="num">${fmtNum(it.priceUsd)}</td>
              <td><input id="price-draft-${idx}" type="text" inputmode="numeric" value="${moneyIn(it.newPrice)}" oninput="this.value=fmtNum(parseFa(this.value))" style="width:100%"/></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>` });
}
function calcBulkPrices(){
  const rate = moneyOut(document.getElementById('price-rate-input').value||'0');
  if(!rate){ alert('نرخ دلار را وارد کنید.'); return; }
  const priced = PRODUCTS.filter(p=>p.priceUsd!==null && p.priceUsd>0);
  if(!priced.length){ alert('هیچ محصولی قیمت دلاری ثبت‌شده ندارد.'); return; }
  state.priceUpdateDraft = {
    rate,
    items: priced.map(p=>({ id:p.id, name:p.name, priceUsd:p.priceUsd, newPrice: Math.round(p.priceUsd*rate) })),
  };
  state.priceUpdateModal = 'review';
  render();
}
async function saveBulkPrices(){
  const draft = state.priceUpdateDraft;
  const prices = draft.items.map((it,idx)=>({ id:it.id, price: moneyOut(document.getElementById(`price-draft-${idx}`).value||'0') }));
  const today = getCurrentPersianYMD();
  try{
    await api('bulk_price_update', {method:'POST', body:{ rate:draft.rate, prices, year:today.year, month:today.month, day:today.day }});
    showToast('لیست قیمت به‌روزرسانی شد');
    state.priceUpdateModal = null;
    state.priceUpdateDraft = null;
    await Promise.all([loadProducts(), loadPriceSettings()]);
    render();
  }catch(e){ alert(e.message||'خطا در ثبت لیست قیمت'); }
}
async function deleteBusinessUnit(id){
  if(!await dkConfirm('این واحد حذف شود؟')) return;
  try{ await deleteBusinessUnitApi(id); state.simpleForm = null; await loadBusinessUnits(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
async function genericReorderDrop(list, dragId, targetId, reorderAction, reloadFn){
  if(dragId===null || dragId===targetId) return;
  const from = list.findIndex(x=>x.id===dragId), to = list.findIndex(x=>x.id===targetId);
  if(from<0 || to<0) return;
  const [m] = list.splice(from,1); list.splice(to,0,m);
  list.forEach((x,i)=>{ x.sortOrder = i+1; });
  render();
  try{ await api(reorderAction, {method:'POST', body:{order: list.map(x=>({id:x.id, sortOrder:x.sortOrder}))}}); await reloadFn(); render(); }
  catch(err){ showToast('خطا در جابه‌جایی'); }
}
let buDragId = null;
async function buDrop(e, targetId){ e.preventDefault(); const id=buDragId; buDragId=null; await genericReorderDrop(BUSINESS_UNITS, id, targetId, 'business_units_reorder', loadBusinessUnits); }
let chDragId = null;
async function chDrop(e, targetId){ e.preventDefault(); const id=chDragId; chDragId=null; await genericReorderDrop(MKT_CHANNELS, id, targetId, 'mkt_channels_reorder', loadMktChannels); }
let atDragId = null;
async function atDrop(e, targetId){ e.preventDefault(); const id=atDragId; atDragId=null; await genericReorderDrop(AD_TYPES_LIST, id, targetId, 'ad_types_reorder', loadAdTypes); }
function openProductModal(forSaleLine){ state.catKind = state.productNewKind==='service' ? 'service' : 'stock'; state.productModal = 'new'; state.productModalForSaleLine = (forSaleLine!==undefined && forSaleLine!==null) ? forSaleLine : null; render(); }
function editProduct(id){ const p = PRODUCTS.find(x=>x.id===id); state.catKind = p && p.isStock===false ? 'service' : 'stock'; state.productModal = id; render(); }
function closeProductModal(){ state.productNewKind = null; state.productModal = null; state.productModalForSaleLine = null; state.productModalForFieldTarget = null; render(); }
function productModalHtml(){
  if(!state.productModal) return '';
  const isEdit = state.productModal!=='new';
  const p = isEdit ? PRODUCTS.find(x=>x.id===state.productModal) : null;
  const currentCat = p ? p.category : '';
  if(isEdit && !p){ state.productModal = null; return ''; }
  return stdFormHtml({ recordId: p? p.id : null, entity:(p ? p.isStock===false : state.productNewKind==='service') ? 'خدمات' : 'کالا', isEdit:isEdit, name:p? p.name : '', formKey:'product', onSave:`saveProductModal()`, onClose:'closeProductModal', onDelete:p? `deleteProduct(${p.id})` : null, tools:`${isEdit?'':`<input type="file" id="pr-upload-input" accept=".xlsx,.xls" style="display:none" onchange="handleProductsUpload(this)"/><button type="button" class="icon-only-btn" title="دانلود تمپلیت خام اکسل" onclick="downloadProductsTemplate()">${ICO.download}</button><button type="button" class="icon-only-btn" title="آپلود از اکسل" onclick="document.getElementById('pr-upload-input').click()">${ICO.upload}</button>`}`, after:`${categoryManagerModalHtml()}`, body:`
      <div class="sf-row">
        <div class="field"><label>کد</label><div class="tf-static num" id="pr-code-show">${p && p.code ? faDigits(p.code) : '—'}</div></div>
        <div class="field"><label>نوع</label><select id="pr-type" onchange="prKindChanged(this.value);['pr-wh-field','pr-plan-field','pr-serial-field'].forEach(id=>{ const el = document.getElementById(id); if(el) el.style.display = this.value==='service' ? 'none' : ''; })">
          <option value="stock" ${p ? (p.isStock!==false ? 'selected' : '') : (state.productNewKind!=='service' ? 'selected' : '')}>کالا</option><option value="service" ${p ? (p.isStock===false ? 'selected' : '') : (state.productNewKind==='service' ? 'selected' : '')}>خدمات</option></select></div>
      </div>
      <div class="field"><label>دسته‌بندی</label>
        <select id="pr-category-select" onchange="onProductCategorySelectChange(this.value)">
          <option value="">— انتخاب دسته‌بندی —</option>
          <option value="__manage__">+ مدیریت دسته‌بندی‌ها</option>
          ${catsOfKind(p ? (p.isStock===false ? 'service' : 'stock') : (state.productNewKind==='service' ? 'service' : 'stock')).map(c=>`<option value="${c.name}" ${currentCat===c.name?'selected':''}>${c.name}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>عنوان</label><input id="pr-name" value="${p?p.name:''}"/></div>
      <div class="field"><label>واحد</label><div style="display:flex;gap:8px"><select id="pr-unit" style="flex:1">${prUnits().map(u=>`<option ${((p && p.unit) || 'عدد')===u ? 'selected' : ''}>${u}</option>`).join('')}</select><button type="button" class="btn secondary small" onclick="prAddUnit()">+ واحد</button></div></div>
      <div class="sf-row">
        <div class="field"><label>قیمت (دلار)</label><input id="pr-price-usd" type="text" inputmode="numeric" value="${p&&p.priceUsd?fmtNum(p.priceUsd):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
        <div class="field"><label>قیمت (تومان)</label><input id="pr-price" type="text" inputmode="numeric" value="${p&&p.price?moneyIn(p.price):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      </div>
      <div class="sf-row pr-flags">
      <div class="field pr-whf" id="pr-wh-field" style="${(p ? p.isStock===false : state.productNewKind==='service') ? 'display:none' : ''}"><label>انبار</label><div class="pr-whs">${WAREHOUSES.filter(w=>w.active || (p && p.warehouseIds.includes(w.id))).map(w=>`<label class="fin-check"><input type="checkbox" name="pr-wh" value="${w.id}" ${!p || !p.warehouseIds.length || p.warehouseIds.includes(w.id) ? 'checked' : ''}/> ${w.name}</label>`).join('') || '<div class="tf-static">انبار اصلی</div>'}</div></div>
      <div class="field pr-flagf" id="pr-serial-field" style="${p && p.isStock===false ? 'display:none' : ''}"><label>سریال‌دار</label><label class="ts-row" title="هر عدد هنگام ورود به انبار یک سریال می‌گیرد و هنگام فروش انتخاب می‌شود"><input type="checkbox" id="pr-serial" ${p && p.isSerial ? 'checked' : ''}/> دارد</label></div>
      <div class="field pr-flagf"><label>وضعیت</label><label class="ts-row" title="کالای غیرفعال در فهرست کالاهای فرم‌های دیگر (فروش، خرید، حواله…) نمی‌آید"><input type="checkbox" id="pr-active" ${!p || p.active!==false ? 'checked' : ''}/> فعال</label></div>
      </div>
      <div id="pr-plan-field" class="pr-plan" style="${p && p.isStock===false ? 'display:none' : ''}">
        <div class="sf-row">
          <div class="field"><label>حداقل موجودی</label><input id="pr-min" class="num" inputmode="decimal" value="${p && p.minStock!==null ? faDigits(p.minStock) : ''}" placeholder="—" oninput="faDigitsInput(this)"/></div>
          <div class="field"><label>زمان تأمین (روز)</label><input id="pr-lead" class="num" inputmode="numeric" value="${p && p.leadDays!==null ? faDigits(p.leadDays) : ''}" placeholder="از سفارش تا رسیدن" oninput="faDigitsInput(this)"/></div>
          <div class="field"><label>حداقل سفارش / بسته</label><input id="pr-moq" class="num" inputmode="decimal" value="${p && p.minOrder!==null ? faDigits(p.minOrder) : ''}" placeholder="—" oninput="faDigitsInput(this)"/></div>
        </div>
      </div>` });
}
/* با عوض شدن نوع (کالا/خدمات) فهرست دسته‌ها فقط دسته‌های همان نوع می‌شود */
function prKindChanged(k){
  setTimeout(()=>{ if(state.productModal==='new') prShowNextCode(); }, 0);
  const sel = document.getElementById('pr-category-select'); if(!sel) return;
  const cur = sel.value;
  sel.innerHTML = `<option value="">— انتخاب دسته‌بندی —</option><option value="__manage__">+ مدیریت دسته‌بندی‌ها</option>` + catsOfKind(k==='service' ? 'service' : 'stock').map(c=>`<option value="${c.name}">${c.name}</option>`).join('');
  sel.value = catsOfKind(k==='service' ? 'service' : 'stock').some(c=>c.name===cur) ? cur : '';
}
function onProductCategorySelectChange(value){
  if(value==='__manage__'){ openCategoryManager(); return; }
  if(state.productModal==='new') prShowNextCode();
}
function openCategoryManager(){ state.categoryManagerOpen = true; render(); }
function closeCategoryManager(){
  state.categoryManagerOpen = false;
  render();
  const sel = document.getElementById('pr-category-select');
  if(sel && state.productModal){ const p = PRODUCTS.find(x=>x.id===state.productModal); sel.value = p? p.category : ''; }
}
async function deleteProductCategory(id){
  const cat = PRODUCT_CATEGORIES.find(x=>x.id===id); if(!cat) return;
  const affected = PRODUCTS.filter(p=>p.category===cat.name);
  if(!await dkConfirm(`دستهٔ «${cat.name}»${affected.length? ` (استفاده‌شده در ${affected.length} محصول)`:''} حذف شود؟`)) return;
  try{
    await deleteProductCategoryApi(id);
    state.simpleForm = null;
    await Promise.all([loadProductCategories(), loadProducts()]);
    render();
  }catch(e){ alert(e.message||'خطا'); }
}
async function saveProductModal(){
  const catSelect = document.getElementById('pr-category-select').value;
  const category = catSelect;
  const name = document.getElementById('pr-name').value.trim();
  if(!category || !name){ alert('دسته‌بندی و عنوان را وارد کنید.'); return; }
  const isEdit = state.productModal!=='new';
  const isStock = (document.getElementById('pr-type')||{}).value!=='service';
  const warehouseIds = [...document.querySelectorAll('input[name="pr-wh"]:checked')].map(x=>+x.value);
  const body = { unit:(document.getElementById('pr-unit')||{}).value || '', category, name, price: moneyOut(document.getElementById('pr-price').value||'0'), priceUsd: document.getElementById('pr-price-usd').value? parseFa(document.getElementById('pr-price-usd').value) : '', isStock, warehouseIds, isSerial: isStock && !!(document.getElementById('pr-serial')||{}).checked, active: (document.getElementById('pr-active')||{checked:true}).checked };
  /* برنامهٔ خرید (0015) */
  const pv = id => toLatinDigits((document.getElementById(id)||{}).value||'').trim();
  if(isStock && document.getElementById('pr-min')) Object.assign(body, { minStock:pv('pr-min'), leadDays:pv('pr-lead'), minOrder:pv('pr-moq') });
  if(isEdit) body.id = state.productModal;   /* کد محصول تازه را سرور می‌سازد: کالا = کد دسته + ۴ رقم، خدمات = ۹ + ۴ رقم */
  try{
    const res = await saveProductApi(body);
    showToast(isEdit?'محصول به‌روزرسانی شد':'محصول اضافه شد');
    const forLine = state.productModalForSaleLine;
    const forField = state.productModalForFieldTarget;
    state.productModal = null;
    state.productModalForSaleLine = null;
    state.productModalForFieldTarget = null;
    await loadProducts();
    if(forLine!==null && !isEdit && res && res.id){
      syncSaleItemsFromDom();
      const newP = PRODUCTS.find(x=>x.id===res.id);
      const oldLine = state.saleLineItems[forLine] || emptySaleLine();
      state.saleLineItems[forLine] = { ...oldLine, productId:String(res.id), productName:newP?newP.name:'', price:newP?newP.price:0, qty:oldLine.qty||1 };
    }
    if(forField && !isEdit && res && res.id){
      const newP = PRODUCTS.find(x=>x.id===res.id);
      if(newP) setFieldVal(forField.scope, forField.ref, forField.fid, newP.name, false);
    }
    render();
  }catch(e){ alert(e.message||'خطا در ثبت محصول'); }
}
async function deleteProduct(id){
  if(!await dkConfirm('این محصول حذف شود؟')) return;
  try{ await deleteProductApi(id); await loadProducts(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ======================= FEEDBACK (گزارش بهبود نرم‌افزار) ======================= */
let FEEDBACK_LIST = [];
async function loadFeedbackList(){
  if(!perm('ticket.view')) return;
  try{ FEEDBACK_LIST = (await api('feedback_list')).map(f=>({ id:f.id, title:f.title||'', userId: f.user_id? String(f.user_id) : '', assigneeId: f.assignee_user_id? String(f.assignee_user_id) : '', priority:f.priority||'medium', text:f.text, status:f.status, year:f.year||'', month:f.month||'', day:f.day||'', resolutionNote:f.resolution_note||'', resolvedYear:f.resolved_year||'', resolvedMonth:f.resolved_month||'', resolvedDay:f.resolved_day||'', files:fbParseFiles(f.files), nMsgFiles:+f.n_msg_files||0, fullName:f.full_name||'—' })); }
  catch(e){ showToast('خطا در دریافت تیکت‌ها'); }
  if(typeof TICKETS!=='undefined'){ TICKETS.n = FEEDBACK_LIST.filter(f=>f.status==='review' || f.status==='user_replied').length; TICKETS.at = Date.now(); }
}
let MY_FEEDBACK = [];
async function loadMyFeedback(){
  try{ MY_FEEDBACK = (await api('feedback_list_mine')).map(f=>({ id:f.id, title:f.title||'', nMsgs:+f.n_msgs||0, lastStaff:+f.last_staff===1, priority:f.priority||'medium', text:f.text, status:f.status, year:f.year||'', month:f.month||'', day:f.day||'', files:fbParseFiles(f.files) })); }
  catch(e){ showToast('خطا در دریافت تیکت‌های من'); }
}
let FEEDBACK_CHANGELOG = [];
async function loadFeedbackChangelog(){
  try{
    FEEDBACK_CHANGELOG = (await api('feedback_changelog')).map(f=>({ id:f.id, resolutionNote:f.resolution_note||'', resolvedYear:f.resolved_year||'', resolvedMonth:f.resolved_month||'', resolvedDay:f.resolved_day||'' }));
    FEEDBACK_CHANGELOG.sort((a,b)=>compareYMD(b.resolvedYear,b.resolvedMonth,b.resolvedDay, a.resolvedYear,a.resolvedMonth,a.resolvedDay));
  }catch(e){ showToast('خطا در دریافت گزارش بهبود نرم‌افزار'); }
}
const FEEDBACK_STATUS_LABEL = { review:'در حال بررسی', in_progress:'در حال انجام', waiting_user:'منتظر پاسخ کاربر', user_replied:'پاسخ کاربر', done:'انجام شده', cancelled:'رد شده' };
function feedbackStatusBadge(status){
  const cls = status==='done' ? 'green' : (status==='in_progress' || status==='waiting_user' ? 'amber' : (status==='user_replied' ? 'blue' : (status==='cancelled' ? '' : 'gray')));
  return `<span class="status ${cls}"><span class="dot" style="width:7px;height:7px;border-radius:50%;display:inline-block"></span>${FEEDBACK_STATUS_LABEL[status]||status}</span>`;
}
function openFeedbackModal(){
  state.fbOpen = { mine:true }; state.fbTab = 'new'; state.feedbackModal = true; state.mobileUserMenuOpen = false;
  Promise.all([loadMyFeedback(), loadFeedbackChangelog()]).then(render);
  render();
}
function fbToggleSec(k){ state.fbOpen = Object.assign({}, state.fbOpen||{}, { [k]: !(state.fbOpen||{})[k] }); render(); }
function closeFeedbackModal(){ state.feedbackModal = false; render(); }
function fbTab(t){ state.fbTab = t; render(); }
function feedbackModalHtml(){
  if(!state.feedbackModal) return '';
  const tab = state.fbTab || 'new';
  const mine = MY_FEEDBACK.slice().sort((a,b)=>compareYMD(b.year,b.month,b.day, a.year,a.month,a.day));
  const need = mine.filter(f=>f.status==='waiting_user').length;
  const tabs = `<div class="fbm-tabs"><button type="button" class="${tab==='new'?'on':''}" onclick="fbTab('new')">تیکت جدید</button><button type="button" class="${tab==='mine'?'on':''}" onclick="fbTab('mine')">تیکت‌های من <span class="num">${fmtNum(mine.length)}</span>${need ? `<i class="fbm-dot" title="منتظر پاسخ شما"></i>` : ''}</button><button type="button" class="${tab==='log'?'on':''}" onclick="fbTab('log')">گزارش بهبود نرم‌افزار <span class="num">${fmtNum(FEEDBACK_CHANGELOG.length)}</span></button></div>`;
  const newHtml = `<div class="tf-note">هر مشکل، پیشنهاد یا درخواستی دربارهٔ نرم‌افزار دارید اینجا بنویسید؛ پشتیبانی همین‌جا پاسخ می‌دهد و وضعیت تیکت را می‌بینید.</div>
      <div class="sf-row"><div class="field"><label>عنوان</label><input id="fb-title" placeholder="فقط عنوان تیکت را بنویسید"/></div><div class="field"><label>اولویت</label>${fbPrioritySelect('fb-priority', 'medium')}</div></div>
      <div class="field"><label>توضیحات</label><textarea id="fb-text" style="min-height:150px" placeholder="مشکل را کامل و با جزئیات شرح دهید: در کدام صفحه، چه کاری کردید و چه اتفاقی افتاد"></textarea></div>
      <div class="field"><label>پیوست (عکس، سند، …)</label>${fbAttachHtml('new')}</div>`;
  const mineHtml = mine.length ? `<div class="fbm-tbl"><div class="fbm-r fbm-h"><span>تاریخ</span><span>عنوان</span><span>اولویت</span><span>وضعیت</span><span>پاسخ‌ها</span></div>${mine.map(f=>`<div class="fbm-r fbm-row" onclick="openFbThread(${f.id})" title="باز کردن گفتگو و پاسخ">
        <span class="num">${f.year? fmtDateShort(f.day,f.month,f.year) : '—'}</span>
        <span class="fbm-t">${(f.title || f.text || '').replace(/</g,'&lt;')}${f.status==='waiting_user' ? ' <span class="fbt-need">منتظر پاسخ شما</span>' : ''}</span>
        <span>${fbPriorityPill(f.priority)}</span><span>${feedbackStatusBadge(f.status)}</span><span class="num">${f.nMsgs ? fmtNum(f.nMsgs) : '—'}</span></div>`).join('')}</div>` : `<div class="fin-dim" style="padding:18px 4px">هنوز تیکتی ثبت نکرده‌اید.</div>`;
  const logHtml = FEEDBACK_CHANGELOG.length ? `<div class="fbm-list">${FEEDBACK_CHANGELOG.map(f=>`<div class="fbt-row" style="cursor:default"><span class="fbm-d num">${f.resolvedYear? fmtDateShort(f.resolvedDay,f.resolvedMonth,f.resolvedYear) : '—'}</span><span class="fbm-t" style="white-space:normal">${f.resolutionNote}</span></div>`).join('')}</div>` : `<div class="fin-dim" style="padding:18px 4px">هنوز بهبودی ثبت نشده.</div>`;
  return stdFormHtml({ noRecActs:true, entity:'تیکت پشتیبانی', isEdit:false, name:'', width:760, formKey:'feedback', onSave: tab==='new' ? 'submitFeedback(true)' : null, onSaveStay: tab==='new' ? 'submitFeedback(false)' : null, saveLabel:'ثبت و بستن', onClose:'closeFeedbackModal', body:`${tabs}<div class="fbm-body">${tab==='new' ? newHtml : tab==='mine' ? mineHtml : logHtml}</div>` }) + fbThreadModalHtml();
}
async function submitFeedback(closeAfter){
  const text = document.getElementById('fb-text').value.trim();
  const titleEl = document.getElementById('fb-title'); const title = titleEl ? titleEl.value.trim() : '';
  if(!title && !text){ alert('عنوان یا شرح را وارد کنید.'); return; }
  const today = getCurrentPersianYMD();
  try{
    await api('feedback_save', {method:'POST', body:{title, text, priority:(document.getElementById('fb-priority')||{}).value || 'medium', files:(FBT.pending.new||[]), year:today.year, month:today.month, day:today.day}});
    FBT.pending.new = []; if(titleEl) titleEl.value = '';
    showToast('تیکت پشتیبانی ثبت شد');
    document.getElementById('fb-text').value = '';
    await loadMyFeedback();
    SF_DIRTY['closeFeedbackModal'] = false;
    if(closeAfter) state.feedbackModal = false;
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تیکت'); }
}
async function setFeedbackStatus(id, status, extra){
  try{
    const body = Object.assign({id, status}, extra||{});
    await api('feedback_set_status', {method:'POST', body});
    const f=FEEDBACK_LIST.find(x=>x.id===id);
    if(f){ f.status=status; if(extra){ f.resolutionNote=extra.resolutionNote; f.resolvedYear=extra.resolvedYear; f.resolvedMonth=extra.resolvedMonth; f.resolvedDay=extra.resolvedDay; } }
    render();
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
function openResolveFeedbackModal(id){ state.resolveFeedbackId = id; render(); }
function closeResolveFeedbackModal(){ state.resolveFeedbackId = null; render(); }
function resolveFeedbackModalHtml(){
  if(!state.resolveFeedbackId) return '';
  const f = FEEDBACK_LIST.find(x=>x.id===state.resolveFeedbackId);
  if(!f) return '';
  return stdFormHtml({ entity:'انجام تیکت', isEdit:false, name:'', onSave:`submitResolveFeedback()`, onClose:'closeResolveFeedbackModal', body:`<div class="tf-note">${f.text}</div>
      <div class="field"><label>یادداشت رفع — دقیقاً چه بهبودی انجام شد (اختیاری، برای همهٔ کاربران نمایش داده می‌شود)</label><textarea id="fb-resolution-note" style="min-height:90px"></textarea></div>` });
}
async function submitResolveFeedback(){
  const note = document.getElementById('fb-resolution-note').value.trim();
  const id = state.resolveFeedbackId;
  const today = getCurrentPersianYMD();
  await setFeedbackStatus(id, 'done', {resolutionNote:note, resolvedYear:today.year, resolvedMonth:today.month, resolvedDay:today.day});
  state.resolveFeedbackId = null;
  render();
}
function setFeedbackAdminTab(t){ state.feedbackAdminTab = t; render(); }
const FEEDBACK_PRIORITY = { high:'زیاد', medium:'متوسط', low:'کم' }, FB_PRI_TONE = { high:'r', medium:'a', low:'n' }, FB_PRI_RANK = { high:3, medium:2, low:1 };
const fbPriorityPill = p => stPill(FEEDBACK_PRIORITY[p] || FEEDBACK_PRIORITY.medium, FB_PRI_TONE[p] || 'a');
const fbPrioritySelect = (id, cur) => `<select id="${id}">${Object.entries(FEEDBACK_PRIORITY).map(([k, l])=>`<option value="${k}" ${(cur||'medium')===k?'selected':''}>${l}</option>`).join('')}</select>`;
const FEEDBACK_STATUS = { review:'در حال بررسی', in_progress:'در حال انجام', waiting_user:'منتظر پاسخ کاربر', user_replied:'پاسخ کاربر', done:'انجام شده', cancelled:'رد شده' };
function defaultAdminUserId(){ const u = APP_USERS.find(x=>x.roleId==='admin' && x.active) || APP_USERS.find(x=>x.roleId==='admin'); return u? String(u.id) : ''; }
/* تغییر وضعیت از روی ردیف: «انجام شده» فرم گزارش نتیجه را باز می‌کند */
function changeFeedbackStatus(id, status){
  if(status==='done'){ openResolveFeedbackModal(id); render(); return; }
  setFeedbackStatus(id, status);
}
function toggleFeedbackDone(id){
  const f = FEEDBACK_LIST.find(x=>x.id===id); if(!f) return;
  if(f.status==='done') setFeedbackStatus(id, 'in_progress'); else openResolveFeedbackModal(id);
}
function pageFeedbackAdmin(){
  /* تب اول «جاری»: همهٔ تیکت‌ها جز انجام‌شده و ردشده؛ بعدش هر وضعیت */
  const isCur = f=>f.status!=='done' && f.status!=='cancelled';
  const tabs = [['current', `جاری <span style="color:var(--ink-faint);font-weight:600">(${fmtNum(FEEDBACK_LIST.filter(isCur).length)})</span>`], ...Object.entries(FEEDBACK_STATUS).map(([status,title])=>[status, `${title} <span style="color:var(--ink-faint);font-weight:600">(${fmtNum(FEEDBACK_LIST.filter(f=>f.status===status).length)})</span>`])];
  const activeTab = state.feedbackAdminTab || 'current';
  if(!state.fbAdminRangeMode){
    state.fbAdminRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.fbAdminDateFrom = {year:today.year, month:MONTHS[0], day:'۱'};
    state.fbAdminDateTo = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const from = state.fbAdminDateFrom, to = state.fbAdminDateTo;
  const items = FEEDBACK_LIST.filter(f=>activeTab==='current' ? isCur(f) : f.status===activeTab)
    .filter(f=> !f.year || ((!from || compareYMD(f.year,f.month,f.day, from.year,from.month,from.day)>=0) && (!to || compareYMD(f.year,f.month,f.day, to.year,to.month,to.day)<=0)))
    .sort((a,b)=>(FB_PRI_RANK[b.priority||'medium'] - FB_PRI_RANK[a.priority||'medium']) || compareYMD(b.year,b.month,b.day, a.year,a.month,a.day));   /* اولویت زیاد اول، بعد تازه‌ترها */
  const dateOf = f => f.year? fmtDateShort(f.day,f.month,f.year) : '—';
  const nameOf = uid => (userById(uid)||{}).fullName || '—';
  const titleOf = f => f.title || (f.text||'').split('\n')[0].slice(0,60);
  const cols = [
    { id:'title', label:'عنوان', align:'right', strong:true, sort:titleOf, filter:true, text:titleOf, clip:false,
      cell:f=>`<span style="display:inline-flex;align-items:center;gap:10px;max-width:320px"><span class="desk-check ${f.status==='done'?'done':''}" title="${f.status==='done'?'بازگشایی':'انجام شد'}" onclick="event.stopPropagation();toggleFeedbackDone(${f.id})">${f.status==='done'?ICO.checkmark:''}</span><span class="dt-clip" data-tip="${titleOf(f).replace(/"/g,'&quot;')}">${titleOf(f)}</span>${fbHasFiles(f) ? `<span class="fbt-clip" title="دارای پیوست">${FBT_CLIP}</span>` : ''}</span></span>` },
    { id:'status', label:'وضعیت', width:140, sort:f=>f.status, cell:f=>`<select class="fb-status st-${f.status}" onclick="event.stopPropagation()" onchange="changeFeedbackStatus(${f.id}, this.value)">${Object.entries(FEEDBACK_STATUS).map(([k,l])=>`<option value="${k}" ${f.status===k?'selected':''}>${l}</option>`).join('')}</select>` },
    { id:'text', label:'شرح', align:'right', filter:true, text:f=>f.text||'', cell:f=>(f.text||'—').replace(/</g,'&lt;') },
    { id:'pri', label:'اولویت', width:90, filter:'select', options:[['all','همه'], ...Object.entries(FEEDBACK_PRIORITY)], match:(f, v)=>(f.priority||'medium')===v, sort:f=>FB_PRI_RANK[f.priority||'medium'], text:f=>FEEDBACK_PRIORITY[f.priority||'medium'], cell:f=>fbPriorityPill(f.priority) },
    { id:'date', label:'تاریخ', width:100, sort:f=>`${f.year}-${String(MONTHS.indexOf(f.month)+1).padStart(2,'0')}-${String(parseFa(f.day)).padStart(2,'0')}`, cell:dateOf },
    { id:'user', label:'ثبت‌کننده', width:130, sort:f=>f.fullName||'', filter:true, text:f=>f.fullName||'', cell:f=>f.fullName||'—' },
    { id:'assignee', label:'مسئول', width:130, sort:f=>nameOf(f.assigneeId||defaultAdminUserId()), cell:f=>nameOf(f.assigneeId||defaultAdminUserId()) },
    ...(activeTab==='done' ? [ { id:'note', label:'نتیجه', align:'right', text:f=>f.resolutionNote||'', cell:f=>(f.resolutionNote||'—').replace(/</g,'&lt;') } ] : []),
  ];
  const key = 'feedback-'+activeTab;
  return pageShell({ title:'تیکت', tabs: stdTabsHtml(tabs, activeTab, 'setFeedbackAdminTab'),
    tools:`${dateFilterDropdownHtml('fbAdmin')}${dtSearchBoxHtml(key, cols)}<button class="btn" onclick="openFeedbackAdminForm()">+ تیکت</button>`, body:`
  ${dentikTable(key, { cols, list:items, emptyText:'موردی نیست', rowClick:f=>`openFeedbackAdminForm(${f.id})` })}
  ${resolveFeedbackModalHtml()}
  ${feedbackAdminFormHtml()}
  ` });
}
/* فرم استاندارد تیکت (ثبت توسط مدیر / ویرایش): عنوان، شرح، مسئول، وضعیت، نتیجه */
function openFeedbackAdminForm(id){ state.feedbackAdminForm = { id: id||null }; render(); }
function closeFeedbackAdminForm(){ state.feedbackAdminForm = null; render(); }
function feedbackAdminFormHtml(){
  const st = state.feedbackAdminForm; if(!st) return '';
  const f = st.id ? FEEDBACK_LIST.find(x=>x.id===st.id) : null;
  if(st.id && !f){ state.feedbackAdminForm = null; return ''; }
  const q = v => String(v||'').replace(/"/g,'&quot;');
  const assignee = f ? (f.assigneeId || defaultAdminUserId()) : defaultAdminUserId();
  return stdFormHtml({ noRecActs:true, noAutoSave:true, recordId: f? f.id : null, entity:'تیکت', isEdit:!!f, name: f? (f.title || (f.text||'').slice(0,40)) : '', width:520, formKey:'feedback', saveLabel: f ? null : 'ثبت و بستن',
    onSave:'saveFeedbackAdminForm()', onSaveStay: f ? null : 'saveFeedbackAdminForm(true)', onClose:'closeFeedbackAdminForm', onDelete: f? `deleteFeedback(${f.id})` : null, body:`
      ${f? `<div class="tf-note" style="margin-top:0">ثبت‌کننده: ${f.fullName||'—'} — ${f.year? fmtDateShort(f.day,f.month,f.year) : '—'}</div>` : ''}
      <div class="field"><label>عنوان</label><input id="fba-title" value="${q(f && f.title)}" placeholder="مثلاً: خطا در ثبت فروش"/></div>
      ${f ? `<input type="hidden" id="fba-text" value="${q(f.text)}"/>` : `<div class="field"><label>توضیحات</label><textarea id="fba-text" style="height:110px"></textarea></div>`}
      <div class="sf-row">
        <div class="field"><label>اولویت</label>${fbPrioritySelect('fba-priority', f && f.priority)}</div>
        <div class="field"><label>مسئول</label><select id="fba-assignee">${APP_USERS.filter(u=>u.active || String(u.id)===assignee).map(u=>`<option value="${u.id}" ${String(u.id)===assignee?'selected':''}>${u.fullName}</option>`).join('')}</select></div>
        ${f? `<div class="field"><label>وضعیت</label><select id="fba-status" data-no-value-restore>${Object.entries(FEEDBACK_STATUS).map(([k,l])=>`<option value="${k}" ${f.status===k?'selected':''}>${l}</option>`).join('')}</select></div>` : ''}
      </div>
      ${f && f.status==='done'? `<div class="field"><label>نتیجه (یادداشت رفع)</label><textarea id="fba-note" style="height:80px">${(f.resolutionNote||'').replace(/</g,'&lt;')}</textarea></div>` : ''}
      ${f ? fbThreadHtml(f, true) : ''}` });
}
async function saveFeedbackAdminForm(stay){
  const st = state.feedbackAdminForm; if(!st) return;
  const f = st.id ? FEEDBACK_LIST.find(x=>x.id===st.id) : null;
  const title = document.getElementById('fba-title').value.trim();
  const text = document.getElementById('fba-text').value.trim();
  if(!title && !text){ alert('عنوان یا شرح را وارد کنید.'); return; }
  const assigneeId = document.getElementById('fba-assignee').value;
  const today = getCurrentPersianYMD();
  try{
    await api('feedback_save', {method:'POST', body: Object.assign(f? {id:f.id} : {year:today.year, month:today.month, day:today.day}, { title, text, assigneeId, priority:(document.getElementById('fba-priority')||{}).value })});
    const stEl = document.getElementById('fba-status'), noteEl = document.getElementById('fba-note');
    if(f && stEl && (stEl.value!==f.status || (noteEl && noteEl.value.trim()!==(f.resolutionNote||'')))){
      const extra = stEl.value==='done' ? { resolutionNote: noteEl? noteEl.value.trim() : (f.resolutionNote||''), resolvedYear: f.resolvedYear||today.year, resolvedMonth: f.resolvedMonth||today.month, resolvedDay: f.resolvedDay||today.day } : null;
      await api('feedback_set_status', {method:'POST', body:Object.assign({id:f.id, status:stEl.value}, extra||{})});
    }
    if(stay && !f){ ['fba-title','fba-text'].forEach(i=>{ const e = document.getElementById(i); if(e) e.value = ''; }); SF_DIRTY['closeFeedbackAdminForm'] = false; } else state.feedbackAdminForm = null;
    await loadFeedbackList(); render();
    showToast(f? 'تیکت ثبت شد' : 'تیکت ثبت شد');
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteFeedback(id){
  if(!await dkConfirm('این تیکت حذف شود؟')) return;
  try{ await api('feedback_delete', {method:'POST', body:{id}}); state.feedbackAdminForm = null; await loadFeedbackList(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function openUserModal(){ state.userModal = 'new'; render(); }
function editUser(id){ state.userModal = id; render(); }
function closeUserModal(){ state.userModal = null; render(); }
async function saveUserModal(){
  const isEdit = state.userModal!=='new';
  const fullName = document.getElementById('nu-name').value.trim();
  const username = document.getElementById('nu-username').value.trim();
  const password = document.getElementById('nu-password').value.trim();
  const roleId = document.getElementById('nu-role').value;
  const department = document.getElementById('nu-dept').value;
  if(!fullName || !username || (!isEdit && !password)){ alert('لطفاً فیلدهای الزامی را پر کنید.'); return; }
  try{
    const body = { fullName, username, roleId, department, level: (isEdit && APP_USERS.find(x=>x.id===state.userModal))? APP_USERS.find(x=>x.id===state.userModal).level : 'staff' };
    if(isEdit) body.id = state.userModal;
    if(password) body.password = password;
    await api('users_save', {method:'POST', body}); setTimeout(()=>permsRefresh(true), 300);
    const activeEl = document.getElementById('nu-active');
    const cur = isEdit ? APP_USERS.find(x=>x.id===state.userModal) : null;
    if(activeEl && cur && !activeEl.disabled && (activeEl.value==='1')!==!!cur.active) await api('users_toggle_active', {method:'POST', body:{id:cur.id}});
    showToast(isEdit? 'اطلاعات کاربر به‌روزرسانی شد' : 'کاربر جدید اضافه شد');
    state.userModal = null;
    await loadUsersAndRoles();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت کاربر'); }
}
async function toggleUserActive(id){
  try{ await api('users_toggle_active', {method:'POST', body:{id}}); await loadUsersAndRoles(); render(); }
  catch(e){ showToast('خطا در تغییر وضعیت کاربر'); }
}
async function deleteUser(id){
  const u = APP_USERS.find(x=>x.id===id);
  if(!u) return;
  if(!await dkConfirm('کاربر «'+u.fullName+'» حذف شود؟')) return;
  try{ await api('users_delete', {method:'POST', body:{id}}); if(state.userModal===id) state.userModal = null; await loadUsersAndRoles(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف کاربر'); }
}
function openRoleModal(){ state.roleModal = 'new'; render(); }
function editRole(id){ state.roleModal = id; render(); }
function closeRoleModal(){ state.roleModal = null; render(); }
async function saveRoleModal(){
  const isEdit = state.roleModal!=='new';
  const name = document.getElementById('nr-name').value.trim();
  if(!name){ alert('نام نقش را وارد کنید.'); return; }
  try{
    const body = { name }; if(isEdit) body.id = state.roleModal;
    await api('roles_save', {method:'POST', body}); setTimeout(()=>permsRefresh(true), 300);
    showToast(isEdit? 'نام نقش به‌روزرسانی شد' : 'نقش جدید اضافه شد');
    state.roleModal = null;
    await loadUsersAndRoles();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت نقش'); }
}
async function deleteRole(id){
  const ro = roleById(id);
  if(!ro) return;
  if(!await dkConfirm('نقش «'+ro.name+'» حذف شود؟')) return;
  try{ await api('roles_delete', {method:'POST', body:{id}}); if(state.roleModal===id) state.roleModal = null; await loadUsersAndRoles(); render(); }
  catch(e){ alert(e.message || 'این نقش به یک یا چند کاربر اختصاص دارد؛ ابتدا نقش آن کاربران را تغییر دهید.'); }
}
/* پیش‌نمایش دسترسی = نرم‌افزار دقیقاً با نمای یک کاربر (تب جدید): سرور همهٔ خواندن‌ها را با کاربر و نقش همان شخص
   انجام می‌دهد (داشبورد، تسک‌ها و دسترسی‌های خود او، نه کسی که پیش‌نمایش را باز کرده) و هیچ ذخیره‌ای پذیرفته نمی‌شود. */
function openUserPreview(userId){
  const url = new URL(location.href);
  url.search = ''; url.searchParams.set('previewUser', userId);
  window.open(url.toString(), '_blank');
}
/* پیش‌نمایش نقش: با یکی از کاربران همان نقش (اگر چند نفرند، انتخاب از فهرست) */
function openRolePreview(roleId){
  const us = APP_USERS.filter(u=>u.roleId===roleId && u.active!==false);
  if(!us.length){ alert('هیچ کاربر فعالی این نقش را ندارد؛ پیش‌نمایش با نمای یک کاربر باز می‌شود.'); return; }
  if(us.length===1) return openUserPreview(us[0].id);
  state.rolePreviewPick = roleId; render();
}
function rolePreviewPickHtml(){
  const roleId = state.rolePreviewPick; if(!roleId) return '';
  const ro = roleById(roleId), us = APP_USERS.filter(u=>u.roleId===roleId && u.active!==false);
  return stdFormHtml({ entity:'پیش‌نمایش دسترسی', isEdit:true, name:ro ? ro.name : '', width:420, z:1300, noPrint:true, readOnly:true, onClose:'closeRolePreviewPick', body:`
    <div class="de-hint">نرم‌افزار در تب جدید دقیقاً با نمای کاربری که انتخاب کنید باز می‌شود (فقط‌خواندنی).</div>
    <div class="sa-list">${us.map(u=>`<div><span>${mkEsc(u.fullName)}</span><button type="button" class="btn small secondary pm-pv" onclick="closeRolePreviewPick();openUserPreview(${u.id})">${ICO.eye}<span>پیش‌نمایش</span></button></div>`).join('')}</div>` });
}
function closeRolePreviewPick(){ state.rolePreviewPick = null; render(); }
function applyRolePreviewFromUrl(){
  if(!PREVIEW_UID || !state.authUser) return;
  const ro = roleById(state.authUser.roleId);
  state.rolePreviewName = `${state.authUser.fullName}${ro ? ' — نقش «' + ro.name + '»' : ''}`;
}
function rolePreviewBannerHtml(){
  return `<div style="flex:none;background:#171614;color:#fff;padding:9px 16px;font-size:12.5px;font-weight:700;display:flex;align-items:center;gap:10px">
    <span style="width:16px;height:16px;flex:none">${ICO.eye}</span><span>پیش‌نمایش دسترسی (فقط‌خواندنی) — ${state.rolePreviewName}</span><span style="flex:1"></span>
    <button class="btn small" style="background:#fff;color:#171614" onclick="window.close()">بستن</button>
  </div>`;
}
async function togglePermission(roleId, pageId, checked){
  const ro = roleById(roleId);
  if(ro) ro.permissions[pageId] = checked;
  try{ await api('permission_toggle', {method:'POST', body:{roleId, pageId, allowed:checked}}); }
  catch(e){ showToast('خطا در ثبت دسترسی'); }
}
function userModalHtml(){
  if(!state.userModal) return '';
  const isEdit = state.userModal!=='new';
  const u = isEdit ? APP_USERS.find(x=>x.id===state.userModal) : null;
  const q = v => String(v||'').replace(/"/g,'&quot;');
  return stdFormHtml({ recordId: u? u.id : null, entity:'کاربر', isEdit, name: u? u.fullName : '', formKey:'user',
    onSave:'saveUserModal()', onClose:'closeUserModal', onDelete: u? `deleteUser('${u.id}')` : null, body:`
      <div class="field"><label>نام کامل</label><input id="nu-name" placeholder="مثلاً: نگار احمدی" value="${u? q(u.fullName):''}"/></div>
      ${(()=>{ const emp = u && typeof userEmp==='function' ? userEmp(u) : null, mob = u ? userMobileOf(u) : '';
        return `<div class="field"><label>شماره موبایل <span class="fin-dim">(نام کاربری برای ورود)</span></label><input id="nu-username" type="tel" inputmode="tel" style="direction:ltr;text-align:left" placeholder="09121234567" value="${q(mob || (u ? u.username : ''))}"/>
          ${emp ? `<div class="de-hint" style="margin-top:4px">این کاربر کارمند «${q(emp.fullName||emp.name||'')}» است${emp.phone || mob ? ' و شمارهٔ پیش‌فرض از پروندهٔ کارمندی آمده؛ می‌توانید عوضش کنید' : ''}. تلفن پروندهٔ کارمندی جدا در منابع انسانی › کارمندان نگهداری می‌شود.</div>` : ''}</div>`; })()}
      <div class="field"><label>رمز عبور</label><input id="nu-password" type="password" placeholder="${isEdit? 'برای تغییر رمز پر کنید — در غیر این صورت خالی بگذارید' : 'رمز عبور'}"/></div>
      <div class="sf-row">
        <div class="field"><label>نقش</label><select id="nu-role">${ROLES.map(ro=>`<option value="${ro.id}" ${u && ro.id===u.roleId?'selected':''}>${ro.name}</option>`).join('')}</select></div>
        <div class="field"><label>واحد</label><select id="nu-dept">${DEPARTMENTS.map(d=>`<option ${u&&u.department===d?'selected':''}>${d}</option>`).join('')}</select></div>
      </div>
      ${u? `<div class="field"><label>وضعیت</label><select id="nu-active" ${perm('user.status')?'':'disabled'}><option value="1" ${u.active?'selected':''}>فعال</option><option value="0" ${u.active?'':'selected'}>غیرفعال</option></select></div>` : ''}` });
}
function roleModalHtml(){
  if(!state.roleModal) return '';
  const isEdit = state.roleModal!=='new';
  const ro = isEdit ? roleById(state.roleModal) : null;
  return stdFormHtml({ recordId: ro? ro.id : null, entity:'نقش', isEdit, name: ro? ro.name : '', width:420, formKey:'role',
    onSave:'saveRoleModal()', onClose:'closeRoleModal', onDelete: ro? `deleteRole('${ro.id}')` : null, body:`
      <div class="field"><label>نام نقش</label><input id="nr-name" placeholder="مثلاً: کارشناس پشتیبانی" value="${ro? String(ro.name).replace(/"/g,'&quot;'):''}"/></div>
      ${isEdit? `<div class="field"><label>دسترسی‌ها</label><div class="tf-static" style="display:flex;align-items:center;justify-content:space-between;gap:8px"><span>${fmtNum(Object.values(ro.permissions||{}).filter(Boolean).length)} مورد فعال</span><a href="#" onclick="event.preventDefault();closeRoleModal();openPermsEditor('${ro.id}')">تنظیم دسترسی‌ها</a></div></div>` : `<div class="de-hint" style="margin:0">پس از ساخت، دسترسی‌ها را از همین فرم یا جدول نقش‌ها تنظیم کنید.</div>`}` });
}
function toggleSidebarUserMenu(){ state.sidebarUserMenuOpen = !state.sidebarUserMenuOpen; render(); }
function openProfileModal(){ state.profileModal = true; state.sidebarUserMenuOpen = false; state.mobileUserMenuOpen = false; render(); }
function closeProfileModal(){ state.profileModal = false; render(); }
function profileModalHtml(){
  if(!state.profileModal) return '';
  const fullName = state.authUser ? state.authUser.fullName : '';
  return stdFormHtml({ entity:'پروفایل', isEdit:true, name:'', width:420, onSave:`saveProfileModal()`, saveLabel:'ثبت', onClose:'closeProfileModal', body:`
      <div class="field"><label>نام کامل</label><input id="profile-fullname" value="${fullName}"/></div>
      <div class="doc-sec-title" style="margin-top:18px">تغییر رمز عبور <span style="font-weight:500;color:var(--ink-faint)">(اختیاری)</span></div>
      <div class="field"><label>رمز فعلی</label><input id="cp-current" type="password"/></div>
      <div class="field"><label>رمز جدید</label><input id="cp-new" type="password"/></div>
      <div class="field"><label>تکرار رمز جدید</label><input id="cp-confirm" type="password"/></div>` });
}
async function saveProfileModal(){
  const fullName = document.getElementById('profile-fullname').value.trim();
  const current = document.getElementById('cp-current').value;
  const next = document.getElementById('cp-new').value;
  const confirm2 = document.getElementById('cp-confirm').value;
  if(!fullName){ alert('نام را وارد کنید.'); return; }
  const wantsPw = !!(current || next || confirm2);
  if(wantsPw){
    if(!current || !next){ alert('برای تغییر رمز، رمز فعلی و جدید را وارد کنید.'); return; }
    if(next !== confirm2){ alert('تکرار رمز جدید مطابقت ندارد.'); return; }
  }
  try{
    if(fullName !== (state.authUser.fullName||'')){
      await api('update_my_profile', {method:'POST', body:{fullName}});
      state.authUser.fullName = fullName;
      const me = APP_USERS.find(u=>u.id===String(state.authUser.id));
      if(me) me.fullName = fullName;
    }
    if(wantsPw) await api('change_password', {method:'POST', body:{currentPassword: current, newPassword: next}});
    showToast(wantsPw ? 'پروفایل و رمز عبور به‌روزرسانی شد' : 'پروفایل به‌روزرسانی شد');
    state.profileModal = false;
    render();
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
function openChangePasswordModal(){ state.changePasswordModal = true; state.mobileUserMenuOpen = false; state.changePasswordError = ''; render(); }
function closeChangePasswordModal(){ state.changePasswordModal = false; render(); }
async function saveChangePassword(){
  const current = document.getElementById('cp-current').value;
  const next = document.getElementById('cp-new').value;
  const confirm2 = document.getElementById('cp-confirm').value;
  if(!current || !next){ state.changePasswordError = 'همهٔ فیلدها را پر کنید.'; render(); return; }
  if(next !== confirm2){ state.changePasswordError = 'تکرار رمز جدید مطابقت ندارد.'; render(); return; }
  try{
    await api('change_password', {method:'POST', body:{currentPassword: current, newPassword: next}});
    state.changePasswordModal = false;
    showToast('رمز عبور با موفقیت تغییر کرد');
  }catch(e){
    state.changePasswordError = e.message || 'خطا در تغییر رمز';
    render();
  }
}
function changePasswordModalHtml(){
  if(!state.changePasswordModal) return '';
  return stdFormHtml({ entity:'تغییر رمز عبور', isEdit:true, name:'', onSave:`saveChangePassword()`, saveLabel:'تغییر رمز', onClose:'closeChangePasswordModal', body:`<div class="tf-note">رمز فعلی و رمز جدید را وارد کنید</div>
      ${state.changePasswordError? `<div style="background:var(--red-bg);color:var(--red);padding:10px;border-radius:4px;font-size:12.5px;margin-bottom:14px">${state.changePasswordError}</div>` : ''}
      <div class="field"><label>رمز فعلی</label><input id="cp-current" type="password"/></div>
      <div class="field"><label>رمز جدید</label><input id="cp-new" type="password"/></div>
      <div class="field"><label>تکرار رمز جدید</label><input id="cp-confirm" type="password"/></div>` });
}



/* واحد کالا: فهرست از سرور؛ «+ واحد» واحد تازه می‌افزاید و همان لحظه انتخاب می‌شود */
let PRODUCT_UNITS = null;
function prUnits(){ if(PRODUCT_UNITS===null){ PRODUCT_UNITS = ['عدد', 'جفت', 'دستگاه', 'بسته', 'کارتن']; api('product_units_list').then(r=>{ if(Array.isArray(r) && r.length){ PRODUCT_UNITS = r; render(); } }).catch(()=>{}); } return PRODUCT_UNITS; }
async function prAddUnit(){
  const n = await dkPrompt('نام واحد تازه (مثلاً جفت، دستگاه، متر):'); if(!n) return;
  try{ await api('product_units_add', { method:'POST', body:{ name:n } }); if(!PRODUCT_UNITS.includes(n)) PRODUCT_UNITS.push(n); const s = document.getElementById('pr-unit'); if(s){ s.innerHTML = PRODUCT_UNITS.map(u=>`<option ${u===n?'selected':''}>${u}</option>`).join(''); } }
  catch(e){ alert(e.message || 'خطا'); }
}
