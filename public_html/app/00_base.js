/* ===== درگ‌اند‌دراپ استاندارد برای جابه‌جایی آیتم‌های فهرست (به‌جای دکمه‌های بالا/پایین) =====
   ردیف: dndRow(group, i)  ·  دستگیره: dndGrip(group, i)  ·  کنترل‌کننده: DND_HANDLERS[نام قبل از «:» در group](group, from, to)
   فقط دستگیره کشیدنی است تا تایپ و انتخاب متن داخل ردیف مختل نشود. */
const DND_HANDLERS = {};
let DND_CUR = null;
const DND_GRIP_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
function dndRow(group, i){ return `data-dnd-g="${group}" data-dnd-i="${i}" ondragover="dndOver(event)" ondragleave="dndLeave(event)" ondrop="dndDrop(event)"`; }
function dndGrip(group, i){ return `<span class="dnd-grip" draggable="true" title="برای جابه‌جایی بکشید" ondragstart="dndStart(event,'${group}',${i})" ondragend="dndEnd()">${DND_GRIP_SVG}</span>`; }
function dndStart(e, group, i){
  DND_CUR = { g:group, i };
  e.dataTransfer.effectAllowed = 'move';
  try{ e.dataTransfer.setData('text/plain', String(i)); }catch(_){}
  const row = e.currentTarget.closest('[data-dnd-g]');
  if(row){ try{ e.dataTransfer.setDragImage(row, 20, 16); }catch(_){} setTimeout(()=>row.classList.add('dnd-drag'), 0); }
}
function dndOver(e){ const el = e.currentTarget; if(!DND_CUR || el.dataset.dndG!==DND_CUR.g) return; e.preventDefault(); el.classList.add('dnd-over'); }
function dndLeave(e){ e.currentTarget.classList.remove('dnd-over'); }
function dndDrop(e){
  const el = e.currentTarget; el.classList.remove('dnd-over');
  if(!DND_CUR || el.dataset.dndG!==DND_CUR.g) return;
  e.preventDefault();
  const g = DND_CUR.g, from = DND_CUR.i, to = +el.dataset.dndI; DND_CUR = null;
  const h = DND_HANDLERS[g.split(':')[0]];
  if(h && from!==to) h(g, from, to);
}
function dndEnd(){ DND_CUR = null; document.body.classList.remove('kb-dragging'); document.querySelectorAll('.dnd-drag, .dnd-over').forEach(x=>x.classList.remove('dnd-drag','dnd-over')); }
/* درگ‌اند‌دراپ روی گوشی: لمس طولانی (۲۰۰ میلی‌ثانیه) روی هر چیز کشیدنی، بعد کشیدن؛ همان رویدادهای drag شبیه‌سازی می‌شوند */
(function(){
  let src = null, ghost = null, over = null, timer = null, sx = 0, sy = 0, started = false, dt = null, dx = 0, dy = 0;
  const fire = (el, type)=>{ if(!el) return; let ev; try{ ev = new DragEvent(type, {bubbles:true, cancelable:true, dataTransfer:dt}); }catch(_){ ev = new Event(type, {bubbles:true, cancelable:true}); try{ Object.defineProperty(ev, 'dataTransfer', {value:dt}); }catch(__){} } el.dispatchEvent(ev); };
  document.addEventListener('touchstart', e=>{
    const t = e.target.closest && e.target.closest('[draggable="true"]'); if(!t || e.touches.length>1) return;
    const p = e.touches[0]; sx = p.clientX; sy = p.clientY; src = t; started = false;
    clearTimeout(timer);
    timer = setTimeout(()=>{
      if(!src) return;
      started = true;
      try{ dt = new DataTransfer(); }catch(_){ dt = { setData(){}, getData(){ return ''; }, setDragImage(){}, effectAllowed:'move', dropEffect:'move' }; }
      src.setAttribute('draggable', 'false');
      fire(src, 'dragstart');
      const box = src.closest('[data-dnd-g]') || src, r = box.getBoundingClientRect();
      dx = sx - r.left; dy = sy - r.top;
      ghost = box.cloneNode(true); ghost.classList.add('dnd-ghost');
      Object.assign(ghost.style, { position:'fixed', left:r.left+'px', top:r.top+'px', width:r.width+'px', pointerEvents:'none', zIndex:99999 });
      document.body.appendChild(ghost);
      if(navigator.vibrate) navigator.vibrate(12);
    }, 200);
  }, {passive:true});
  document.addEventListener('touchmove', e=>{
    if(!src) return;
    const p = e.touches[0];
    if(!started){ if(Math.hypot(p.clientX-sx, p.clientY-sy) > 8){ clearTimeout(timer); src = null; } return; }
    e.preventDefault();
    ghost.style.left = (p.clientX-dx)+'px'; ghost.style.top = (p.clientY-dy)+'px';
    const el = document.elementFromPoint(p.clientX, p.clientY), target = el && el.closest('[ondragover]');
    if(target!==over){ if(over) fire(over, 'dragleave'); over = target; }
    if(over) fire(over, 'dragover');
  }, {passive:false});
  const end = ()=>{
    clearTimeout(timer);
    if(started){ if(over) fire(over, 'drop'); src.setAttribute('draggable', 'true'); fire(src, 'dragend'); }
    if(ghost) ghost.remove();
    src = null; ghost = null; over = null; started = false;
  };
  document.addEventListener('touchend', end); document.addEventListener('touchcancel', end);
})();
function arrMove(a, from, to){ const [x] = a.splice(from, 1); a.splice(to, 0, x); }
/* ======================= MOCK DATA ======================= */
const initials = name => name.trim().split(' ').slice(0,2).map(w=>w[0]).join('');

/* ======================= USERS & ROLES (access control) ======================= */
let ROLES = [
  {id:'admin', name:'مدیر سیستم', permissions:{calendar:true, persons:true, products:true, sales:true, ads:true, customers:true, customerReports:true, activities:true, meetings:true, processes:true, okr:true, myMeetingActions:true, meetingActionsAdmin:true, users:true, mktSettings:true, feedbackAdmin:true}},
  {id:'sales', name:'کارشناس فروش', permissions:{calendar:true, persons:true, products:true, sales:true, ads:true, dataentry:true, funnel:true, customers:true, customerReports:false, activities:true, activityReports:false, activityCalendar:true, meetings:true, processes:true, okr:true, myMeetingActions:true, meetingActionsAdmin:false, users:false, mktSettings:false, feedbackAdmin:false, dashboard:false, objectives:false, mywork:true, reports:false}},
  {id:'marketing', name:'کارشناس بازاریابی', permissions:{calendar:true, persons:true, products:true, sales:true, ads:true, dataentry:true, funnel:true, customers:false, customerReports:false, activities:true, activityReports:false, activityCalendar:true, meetings:true, processes:true, okr:true, myMeetingActions:true, meetingActionsAdmin:false, users:false, mktSettings:false, feedbackAdmin:false, dashboard:false, objectives:false, mywork:true, reports:false}},
  {id:'viewer', name:'مشاهده‌گر', permissions:{calendar:true, persons:false, products:false, sales:false, ads:false, dataentry:false, funnel:true, customers:false, customerReports:false, activities:false, activityReports:false, activityCalendar:false, meetings:true, processes:false, okr:false, myMeetingActions:true, meetingActionsAdmin:false, users:false, mktSettings:false, feedbackAdmin:false, dashboard:false, objectives:false, mywork:false, reports:false}},
];
let APP_USERS = [
  {id:'u1', fullName:'مدیر', username:'admin', password:'••••••••', roleId:'admin', active:true, department:'مدیریت', level:'ceo'},
  {id:'u2', fullName:'نگار احمدی', username:'n.ahmadi', password:'••••••••', roleId:'sales', active:true, department:'فروش', level:'manager'},
  {id:'u3', fullName:'سارا کریمی', username:'s.karimi', password:'••••••••', roleId:'marketing', active:true, department:'بازاریابی', level:'staff'},
  {id:'u4', fullName:'آرمین توکلی', username:'a.tavakoli', password:'••••••••', roleId:'sales', active:false, department:'فروش', level:'staff'},
];
const roleById = id => ROLES.find(r=>r.id===id);
const userById = id => APP_USERS.find(u=>u.id===id);
let uidCounter = 5, ridCounter = 5;

/* ======================= ACTIVITIES (تعریف/گزارش/تقویم فعالیت‌ها) ======================= */
let DEPARTMENTS = ['فروش','بازاریابی','محصول','مالی','منابع انسانی','مدیریت'];
let BUSINESS_UNITS = [];
async function loadBusinessUnits(){
  try{
    const rows = await api('business_units_list');
    BUSINESS_UNITS = rows.map(u=>({ id:u.id, name:u.name, sortOrder:+u.sort_order||0 })).sort((a,b)=>a.sortOrder-b.sortOrder);
    if(BUSINESS_UNITS.length) DEPARTMENTS = BUSINESS_UNITS.map(u=>u.name);
  }catch(e){ showToast('خطا در دریافت واحدهای کسب‌وکار'); }
}
async function saveBusinessUnitApi(body){ return api('business_units_save', {method:'POST', body}); }
async function deleteBusinessUnitApi(id){ return api('business_units_delete', {method:'POST', body:{id}}); }
function calendarMonthLength(monthName){
  const idx = MONTHS.indexOf(monthName);
  if(idx<0) return 31;
  if(idx<6) return 31;
  if(idx<11) return 30;
  return 29;
}
function renderCalendarGrid(ctx, year, month, selectedDay){
  const len = calendarMonthLength(month);
  const selNum = parseFa(selectedDay||'0');
  let cells = '';
  for(let d=1; d<=len; d++){
    const isSel = selNum===d;
    cells += `<button type="button" onclick="pickCalendarDay('${ctx}',${d})" style="width:100%;height:20px;padding:0;border-radius:3px;border:1px solid ${isSel?'#000':'rgba(0,0,0,.14)'};background:${isSel?'#000':'#fff'};color:${isSel?'#fff':'#000'};font-size:10px;cursor:pointer;font-family:inherit">${faDigits(d)}</button>`;
  }
  return `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${cells}</div>`;
}
function calState(ctx){
  if(!state.calStates) state.calStates = {};
  if(!state.calStates[ctx]) state.calStates[ctx] = { year:CUR_YM.year, month:CUR_YM.month };
  return state.calStates[ctx];
}
function pickCalendarDay(ctx, d){
  const cs = calState(ctx);
  document.getElementById('cal-date-day-'+ctx).value = fmtNum(d);
  document.getElementById('cal-date-month-'+ctx).value = cs.month;
  document.getElementById('cal-date-year-'+ctx).value = cs.year;
  document.getElementById('cal-grid-'+ctx).innerHTML = renderCalendarGrid(ctx, cs.year, cs.month, fmtNum(d));
  const disp = document.getElementById('cal-display-'+ctx);
  if(disp) disp.textContent = fmtDate(fmtNum(d), cs.month, cs.year);
  const popup = document.getElementById('cal-popup-'+ctx);
  if(popup) popup.style.display = 'none';
  /* انتخاب تاریخ فرم را «تغییرکرده» می‌کند (قبلاً بی‌صدا بود و «ثبت» بدون ذخیره می‌بست) */
  try{ document.getElementById('cal-date-day-'+ctx).dispatchEvent(new Event('change', { bubbles:true })); }catch(e){}
}
function toggleCalHeaderEdit(key){
  if(!state.calHeaderEdit) state.calHeaderEdit = {};
  state.calHeaderEdit[key] = !state.calHeaderEdit[key];
  render();
}
function isCalHeaderEdit(key){ return !!(state.calHeaderEdit && state.calHeaderEdit[key]); }
function calNavHeaderHtml(key, year, month, yearsList, prevOnclick, nextOnclick, monthOnchange, yearOnchange){
  const monthOnly = !yearsList;
  const prevIcon = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>`;
  const nextIcon = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 6 9 12 15 18"/></svg>`;
  if(isCalHeaderEdit(key)){
    return `<div class="cal-nav">
      <div class="cal-nav-select-row">
        <select class="cal-nav-select" data-native onchange="${monthOnchange}">${MONTHS.map(m=>`<option value="${m}" ${m===month?'selected':''}>${m}</option>`).join('')}</select>
        ${monthOnly ? '' : `<select class="cal-nav-select" data-native onchange="${yearOnchange}">${yearsList.map(y=>`<option value="${y}" ${y===year?'selected':''}>${y}</option>`).join('')}</select>`}
      </div>
      <button type="button" class="cal-nav-btn" title="تأیید" onclick="toggleCalHeaderEdit('${key}')">${ICO.checkmark}</button>
    </div>`;
  }
  return `<div class="cal-nav">
    <button type="button" class="cal-nav-btn" onclick="${prevOnclick}">${prevIcon}</button>
    <button type="button" class="cal-nav-label" onclick="event.stopPropagation();toggleCalHeaderEdit('${key}')">${monthOnly ? month : `${month} ${year}`}</button>
    <button type="button" class="cal-nav-btn" onclick="${nextOnclick}">${nextIcon}</button>
  </div>`;
}
const WEEKDAY_LABELS_FA = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
/* سال مالی (کنار جست‌وجوی منو): پیش‌فرض همهٔ بازه‌های «سال» و انتخاب‌گرهای سال؛ برای هر کاربر در همین مرورگر */
function fiscalYear(){
  if(!state.fiscalYear){ try{ state.fiscalYear = localStorage.getItem('dentik.fiscalYear') || ''; }catch(e){} }
  return YEARS.includes(state.fiscalYear) ? state.fiscalYear : getCurrentPersianYMD().year;
}
/* سال‌های مالی قابل انتخاب: از «اولین سال مالی» (تنظیمات › حسابداری) تا سال جاری؛ بی تنظیم، از قدیمی‌ترین سند (حداکثر ۶ سال پیش) */
function fiscalYears(){
  const cur = parseFa(getCurrentPersianYMD().year), set = typeof appSettings==='function' ? (appSettings().fiscal||{}) : {};
  let first = +set.first || 0;
  if(!first){ const ys = [...(typeof SALES!=='undefined' ? SALES : []).map(s=>parseFa(s.year)), ...((typeof FIN!=='undefined' && FIN.txns) ? FIN.txns.map(t=>parseFa(t.year)) : [])].filter(y=>y>1300);
    first = Math.min(cur - 5, ...(ys.length ? [Math.min(...ys)] : [cur - 5])); }
  return YEARS.filter(y=>parseFa(y)>=first && parseFa(y)<=cur);
}
const FY_YEAR_KEYS = ['finBudYear','finRepYear','mkReportYear','customerReportYear','rptWcYear','rptItYear','rptTrendYear','rptNrYear','rptBudYear','rptVatYear','hrRepYear','hrAttYear','hrPayYear','mkChannelYear'];
function setFiscalYear(y){
  state.fiscalYear = y; try{ localStorage.setItem('dentik.fiscalYear', y); }catch(e){}
  FY_YEAR_KEYS.forEach(k=>{ state[k] = y; });
  /* بازه‌های «سال» (گزارش‌ها، فروش، مارکتینگ، …) به سال تازه می‌روند */
  Object.keys(state).filter(k=>/RangeMode$/.test(k) && state[k]==='year').forEach(k=>{ const p = k.slice(0, -9);
    state[p+'DateFrom'] = {year:y, month:MONTHS[0], day:'۱'}; state[p+'DateTo'] = {year:y, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))}; });
  if(typeof RPT_MEMO!=='undefined') RPT_MEMO = null;
  state.fyMenuOpen = false; render();
}
function setRangeMode(prefix, mode){
  state[prefix+'RangeMode'] = mode;
  state[prefix+'RangePickStart'] = null;
  const today = getCurrentPersianYMD();
  if(mode==='year'){ const fy = fiscalYear();
    state[prefix+'DateFrom'] = {year:fy, month:MONTHS[0], day:'۱'};
    state[prefix+'DateTo'] = {year:fy, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  } else if(mode==='month'){
    state[prefix+'DateFrom'] = {year:today.year, month:today.month, day:'۱'};
    state[prefix+'DateTo'] = {year:today.year, month:today.month, day:fmtNum(calendarMonthLength(today.month))};
  }
  state[prefix+'DateMenuOpen'] = false;
  calFireHook(prefix);
  render();
}
function toggleDateMenu(prefix){
  state[prefix+'DateMenuOpen'] = !state[prefix+'DateMenuOpen'];
  if(state[prefix+'DateMenuOpen']){
    const cs = calState(prefix+'-range');
    let anchor;
    if(state[prefix+'RangePickStart']) anchor = state[prefix+'RangePickStart'];
    else if(state[prefix+'RangeMode']==='custom' && state[prefix+'DateFrom']) anchor = state[prefix+'DateFrom'];
    else anchor = getCurrentPersianYMD();
    cs.year = anchor.year; cs.month = anchor.month;
  }
  render();
}
function clearDateFilterDropdown(prefix){
  state[prefix+'DateFrom'] = null;
  state[prefix+'DateTo'] = null;
  state[prefix+'RangeMode'] = 'year';
  state[prefix+'Time'] = '';
  state[prefix+'DateMenuOpen'] = false;
  calFireHook(prefix);
  render();
}
function rangeCalNav(prefix, dir){
  const cs = calState(prefix+'-range');
  let idx = MONTHS.indexOf(cs.month);
  let yIdx = YEARS.indexOf(cs.year);
  idx += dir;
  if(idx<0){ idx=11; yIdx--; }
  if(idx>11){ idx=0; yIdx++; }
  yIdx = Math.max(0, Math.min(YEARS.length-1, yIdx));
  cs.month = MONTHS[idx]; cs.year = YEARS[yIdx];
  render();
}
function rangeCalHeaderPick(prefix, part, value){
  const cs = calState(prefix+'-range');
  if(part==='month') cs.month = value; else cs.year = value;
  render();
}
const CAL_OPTS = {};
function calFireHook(prefix){
  const o = CAL_OPTS[prefix];
  if(o && o.onPick) o.onPick(state[prefix+'DateFrom'], state[prefix+'DateTo'], state[prefix+'Time']||'');
}
function setCalTime(prefix, part, val){
  let [h,m] = (state[prefix+'Time']||'').split(':');
  if(part==='h'){ h = val; if(h && !m) m = '00'; if(!h) m = ''; } else { m = val; if(!h) h = '09'; }
  state[prefix+'Time'] = h ? `${h}:${m||'00'}` : '';
  calFireHook(prefix);
  render();
}
function calTimeRowHtml(prefix){
  const [h,m] = (state[prefix+'Time']||'').split(':');
  const sel = 'font-family:inherit;font-size:12.5px;padding:6px 8px;border:1px solid var(--border-strong);border-radius:8px;background:#fff;color:#000';
  const hours = Array.from({length:24},(_,i)=>String(i).padStart(2,'0'));
  const mins = Array.from({length:12},(_,i)=>String(i*5).padStart(2,'0'));
  return `<div style="border-top:1px solid var(--border);margin-top:10px;padding-top:10px;display:flex;align-items:center;gap:6px;direction:ltr;justify-content:center">
    <select style="${sel}" onchange="setCalTime('${prefix}','h',this.value)"><option value="">--</option>${hours.map(x=>`<option value="${x}" ${h===x?'selected':''}>${faDigits(x)}</option>`).join('')}</select>
    <span style="font-weight:700">:</span>
    <select style="${sel}" ${h?'':'disabled'} onchange="setCalTime('${prefix}','m',this.value)">${mins.map(x=>`<option value="${x}" ${m===x?'selected':''}>${faDigits(x)}</option>`).join('')}</select>
    ${h? `<button type="button" onclick="setCalTime('${prefix}','h','')" style="border:none;background:none;cursor:pointer;color:var(--ink-faint);font-size:16px">×</button>` : ''}
  </div>`;
}
function pickRangeDay(prefix, d){
  const cs = calState(prefix+'-range');
  const picked = {year:cs.year, month:cs.month, day:fmtNum(d)};
  if(CAL_OPTS[prefix] && CAL_OPTS[prefix].single){
    state[prefix+'DateFrom'] = picked; state[prefix+'DateTo'] = picked;
    state[prefix+'RangePickStart'] = null; state[prefix+'RangeMode'] = 'custom'; state[prefix+'DateMenuOpen'] = false;
    calFireHook(prefix); render(); return;
  }
  if(!state[prefix+'RangePickStart']){
    state[prefix+'RangePickStart'] = picked;
    state[prefix+'DateFrom'] = null;
    state[prefix+'DateTo'] = null;
  } else {
    let a = state[prefix+'RangePickStart'], b = picked;
    if(compareYMD(a.year,a.month,a.day, b.year,b.month,b.day) > 0){ const tmp=a; a=b; b=tmp; }
    state[prefix+'DateFrom'] = a;
    state[prefix+'DateTo'] = b;
    state[prefix+'RangePickStart'] = null;
    state[prefix+'RangeMode'] = 'custom';
    state[prefix+'DateMenuOpen'] = false;
    calFireHook(prefix);
  }
  render();
}
function rangeCalendarHtml(prefix){
  const cs = calState(prefix+'-range');
  const year = cs.year, month = cs.month;
  const len = calendarMonthLength(month);
  const day1Weekday = persianDateWeekdayIndex(year, month, '۱');
  const start = state[prefix+'RangePickStart'];
  const from = state[prefix+'DateFrom'], to = state[prefix+'DateTo'];
  let cells = '';
  for(let i=0;i<day1Weekday;i++) cells += `<div></div>`;
  for(let d=1; d<=len; d++){
    const dStr = fmtNum(d);
    let isFull=false, isRangeStart=false, isRangeEnd=false, isInRange=false;
    if(start && start.year===year && start.month===month && parseFa(start.day)===d) isFull=true;
    if(!start && from && to){
      const isFromDay = from.year===year && from.month===month && parseFa(from.day)===d;
      const isToDay = to.year===year && to.month===month && parseFa(to.day)===d;
      const sameDay = from.year===to.year && from.month===to.month && from.day===to.day;
      if(sameDay && isFromDay) isFull=true;
      else if(isFromDay) isRangeStart=true;
      else if(isToDay) isRangeEnd=true;
      else{
        const afterFrom = compareYMD(year,month,dStr, from.year,from.month,from.day) >= 0;
        const beforeTo = compareYMD(year,month,dStr, to.year,to.month,to.day) <= 0;
        if(afterFrom && beforeTo) isInRange = true;
      }
    }
    let bg='transparent', color='#000', radius='0';
    if(isFull){ bg='#000'; color='#fff'; radius='50%'; }
    else if(isRangeStart){ bg='#000'; color='#fff'; radius='0 50% 50% 0'; }
    else if(isRangeEnd){ bg='#000'; color='#fff'; radius='50% 0 0 50%'; }
    else if(isInRange){ bg='#EDEDEA'; color='#000'; radius='0'; }
    const today = getCurrentPersianYMD();
    const isToday = today.year===year && today.month===month && parseFa(today.day)===d;
    const todayOutline = (isToday && !isFull && !isRangeStart && !isRangeEnd) ? 'box-shadow:inset 0 0 0 1.3px rgba(0,0,0,.3);' : '';
    cells += `<button type="button" onclick="pickRangeDay('${prefix}',${d})" style="width:100%;aspect-ratio:1;border:none;background:${bg};color:${color};border-radius:${radius==='0'&&isToday?'50%':radius};font-size:13px;cursor:pointer;font-family:inherit;${todayOutline}box-sizing:border-box">${faDigits(d)}</button>`;
  }
  return `<div onclick="event.stopPropagation()">
    ${calNavHeaderHtml('range-'+prefix, year, month, YEARS, `rangeCalNav('${prefix}',-1)`, `rangeCalNav('${prefix}',1)`, `rangeCalHeaderPick('${prefix}','month',this.value)`, `rangeCalHeaderPick('${prefix}','year',this.value)`)}
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px">
      ${WEEKDAY_LABELS_FA.map(w=>`<div style="text-align:center;font-size:9px;color:var(--ink-faint);font-weight:700;white-space:nowrap;overflow:hidden">${w}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${cells}</div>
  </div>`;
}
/* ===== تقویم زمان‌بندی یکپارچه: نوع زمان‌بندی + تاریخ در یک فیلد — تقویم پیش‌فرض قابل‌فراخوانی هر جا لازم باشد ===== */
function scState(ctx){
  if(!state['sc_'+ctx]) state['sc_'+ctx] = {};
  return state['sc_'+ctx];
}
function scInit(ctx, current){
  if(state['sc_'+ctx+'Init']) return;
  state['sc_'+ctx+'Init'] = true;
  const today = getCurrentPersianYMD();
  const d = scState(ctx);
  d.type = (current && current.scheduleType) || (state['sc_'+ctx+'Empty'] ? '' : 'on');
  d.year = (current && current.schYear) || today.year;
  d.month = (current && current.schMonth) || today.month;
  d.day = (current && current.schDay) || today.day;
  d.weekday = (current && current.weekday && WEEKDAYS_FA.includes(current.weekday)) ? current.weekday : WEEKDAYS_FA[0];
  d.dayset = (current && current.scheduleType==='daily' && current.weekday) ? String(current.weekday).split(',').filter(x=>WEEKDAYS_FA.includes(x)) : WEEKDAYS_FA.slice();
  if(!d.dayset.length) d.dayset = WEEKDAYS_FA.slice();
  d.monthDay = (current && current.monthDay) || fmtNum(parseFa(today.day));
  d.time = (current && current.schTime) || '';
  d.endYear = today.year; d.endMonth = today.month; d.endDay = today.day;
  if(current && current.scheduleType==='range' && current.weekday){
    const [y,m,dd] = String(current.weekday).split('|');
    if(y && m && dd){ d.endYear=y; d.endMonth=m; d.endDay=dd; }
  }
  d.yearMonth = (current && current.scheduleType==='yearly' && current.schMonth) ? current.schMonth : today.month;
  d.yearDay = (current && current.scheduleType==='yearly' && current.schDay) ? current.schDay : today.day;
  d.rangePickStart = null;
  d.navYear = d.year; d.navMonth = d.month;
}
function scOpen(ctx){ return !!state['sc_'+ctx+'Open']; }
function scToggle(ctx){
  state['sc_'+ctx+'Open'] = !state['sc_'+ctx+'Open'];
  if(state['sc_'+ctx+'Open']){
    const d = scState(ctx);
    d.navYear = d.year; d.navMonth = d.month;
    d.rangePickStart = null;
  }
  render();
}
function scSetType(ctx, type){
  const d = scState(ctx);
  d.type = type; d.touched = true;
  d.rangePickStart = null;
  d.navYear = d.year; d.navMonth = d.month;
  render();
}
function scNav(ctx, dir){
  const d = scState(ctx);
  let idx = MONTHS.indexOf(d.navMonth) + dir, yIdx = YEARS.indexOf(d.navYear);
  if(idx<0){ idx=11; yIdx--; } if(idx>11){ idx=0; yIdx++; }
  yIdx = Math.max(0, Math.min(YEARS.length-1, yIdx));
  d.navMonth = MONTHS[idx]; d.navYear = YEARS[yIdx];
  render();
}
function scHeaderPick(ctx, part, value){
  const d = scState(ctx);
  if(part==='month') d.navMonth = value; else d.navYear = value;
  render();
}
function scYearlyNav(ctx, dir){
  const d = scState(ctx);
  let idx = MONTHS.indexOf(d.yearMonth) + dir;
  if(idx<0) idx=11; if(idx>11) idx=0;
  d.yearMonth = MONTHS[idx];
  render();
}
function scYearlyHeaderPick(ctx, value){
  scState(ctx).yearMonth = value;
  render();
}
function scPickDay(ctx, day){
  const d = scState(ctx); d.touched = true;
  const picked = {year:d.navYear, month:d.navMonth, day:fmtNum(day)};
  if(d.type==='range'){
    if(!d.rangePickStart){ d.rangePickStart = picked; render(); return; }
    let sa = d.rangePickStart, sb = picked;
    if(compareYMD(sa.year,sa.month,sa.day, sb.year,sb.month,sb.day) > 0){ const t=sa; sa=sb; sb=t; }
    d.year=sa.year; d.month=sa.month; d.day=sa.day;
    d.endYear=sb.year; d.endMonth=sb.month; d.endDay=sb.day;
    d.rangePickStart = null;
    render(); return;
  }
  d.year=picked.year; d.month=picked.month; d.day=picked.day;
  render();
}
function scToggleDay(ctx, w){ const d = scState(ctx); const a = d.dayset||WEEKDAYS_FA.slice(); const i=a.indexOf(w); if(i>=0){ if(a.length>1) a.splice(i,1); } else a.push(w); d.dayset=a; d.touched=true; render(); }
function dailyDaysOk(a, wdName){ const s=a&&a.weekday?String(a.weekday).split(',').filter(x=>WEEKDAYS_FA.includes(x)):[]; return !s.length || s.includes(wdName); }
function scSetWeekday(ctx, w){ const d = scState(ctx); d.weekday=w; d.touched = true; render(); }
function scSetMonthDay(ctx, day){ const d = scState(ctx); d.monthDay = fmtNum(day); d.touched = true; render(); }
function scSetYearDay(ctx, val){ const d = scState(ctx); d.yearDay = fmtNum(parseFa(val||'0')); d.touched = true; render(); }
function scSetTime(ctx, part, val){
  const d = scState(ctx);
  let [h,m] = (d.time||'').split(':');
  if(part==='h'){ h=val; if(h && !m) m='00'; if(!h) m=''; } else { m=val; if(!h) h='09'; }
  d.time = h ? `${h}:${m||'00'}` : '';
  d.touched = true;
  render();
}
function scApply(ctx){ const d = scState(ctx); d.snap = null; state['sc_'+ctx+'Open'] = false; render(); }
/* برچسب فشردهٔ زمان‌بندی برای فیلدهای کوچک (بدون «در»/«ساعت») */
function scCompactLabel(ctx){
  const d = scState(ctx), ts = d.time ? ` ${faDigits(d.time)}` : '', f = fmtDateShort;
  if(d.type==='on') return `${f(d.day,d.month,d.year)}${ts}`;
  if(d.type==='until') return `تا ${f(d.day,d.month,d.year)}${ts}`;
  if(d.type==='from') return `از ${f(d.day,d.month,d.year)}${ts}`;
  if(d.type==='range') return `${f(d.day,d.month,d.year)} تا ${f(d.endDay,d.endMonth,d.endYear)}${ts}`;
  return scDraftLabel(ctx);
}
function scDraftLabel(ctx){
  const d = scState(ctx);
  const ts = d.time ? ` — ساعت ${faDigits(d.time)}` : '';
  if(d.type==='on') return `در ${fmtDateShort(d.day,d.month,d.year)}${ts}`;
  if(d.type==='until') return `تا ${fmtDateShort(d.day,d.month,d.year)}${ts}`;
  if(d.type==='from') return `از ${fmtDateShort(d.day,d.month,d.year)}${ts}`;
  if(d.type==='range') return `از ${fmtDateShort(d.day,d.month,d.year)} تا ${fmtDateShort(d.endDay,d.endMonth,d.endYear)}${ts}`;
  if(d.type==='daily') return (d.dayset&&d.dayset.length<7)?`هر روز (${WEEKDAYS_FA.filter(x=>d.dayset.includes(x)).join('، ')})${ts}`:`هر روز${ts}`;
  if(d.type==='weekly') return `هر ${d.weekday}${ts}`;
  if(d.type==='monthly') return `روز ${faDigits(d.monthDay)} هر ماه${ts}`;
  if(d.type==='yearly') return `${d.yearMonth} ${faDigits(d.yearDay)} هر سال${ts}`;
  return 'انتخاب زمان‌بندی';
}
function scMiniGridHtml(ctx){
  const d = scState(ctx);
  const year = d.navYear, month = d.navMonth;
  const len = calendarMonthLength(month);
  const day1Weekday = persianDateWeekdayIndex(year, month, '۱');
  const today = getCurrentPersianYMD();
  const isRange = d.type==='range';
  let cells = '';
  for(let i=0;i<day1Weekday;i++) cells += `<div></div>`;
  for(let dd=1; dd<=len; dd++){
    const dStr = fmtNum(dd);
    let bg='transparent', color='#000', radius='50%';
    if(isRange){
      const start = d.rangePickStart;
      if(start && start.year===year && start.month===month && parseFa(start.day)===dd){ bg='#000'; color='#fff'; }
      else if(!start){
        const isFromDay = d.year===year && d.month===month && parseFa(d.day)===dd;
        const isToDay = d.endYear===year && d.endMonth===month && parseFa(d.endDay)===dd;
        const sameDay = d.year===d.endYear && d.month===d.endMonth && d.day===d.endDay;
        if(sameDay && isFromDay){ bg='#000'; color='#fff'; }
        else if(isFromDay){ bg='#000'; color='#fff'; radius='0 50% 50% 0'; }
        else if(isToDay){ bg='#000'; color='#fff'; radius='50% 0 0 50%'; }
        else{
          const afterFrom = compareYMD(year,month,dStr, d.year,d.month,d.day) >= 0;
          const beforeTo = compareYMD(year,month,dStr, d.endYear,d.endMonth,d.endDay) <= 0;
          if(afterFrom && beforeTo){ bg='#EDEDEA'; color='#000'; radius='0'; }
        }
      }
    } else {
      const isSel = d.year===year && d.month===month && parseFa(d.day)===dd;
      if(isSel){ bg='#000'; color='#fff'; }
    }
    const isToday = today.year===year && today.month===month && parseFa(today.day)===dd;
    let style = `width:100%;aspect-ratio:1;border:none;background:${bg};color:${color};border-radius:${radius};font-size:12.5px;cursor:pointer;font-family:inherit;box-sizing:border-box`;
    if(isToday && bg==='transparent') style += `;box-shadow:inset 0 0 0 1.3px rgba(0,0,0,.3)`;
    cells += `<button type="button" onclick="scPickDay('${ctx}',${dd})" style="${style}">${faDigits(dd)}</button>`;
  }
  return `<div>
    ${calNavHeaderHtml('sched-'+ctx, year, month, YEARS, `scNav('${ctx}',-1)`, `scNav('${ctx}',1)`, `scHeaderPick('${ctx}','month',this.value)`, `scHeaderPick('${ctx}','year',this.value)`)}
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px">
      ${WEEKDAY_LABELS_FA.map(w=>`<div style="text-align:center;font-size:9px;color:var(--ink-faint);font-weight:700">${w}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${cells}</div>
  </div>`;
}
function scMonthDayGridHtml(ctx){
  const d = scState(ctx);
  const today = getCurrentPersianYMD();
  const month = today.month, year = today.year;
  const len = calendarMonthLength(month);
  const day1Weekday = persianDateWeekdayIndex(year, month, '۱');
  let cells = '';
  for(let i=0;i<day1Weekday;i++) cells += `<div></div>`;
  for(let dd=1; dd<=len; dd++){
    const isSel = parseFa(d.monthDay)===dd;
    const style = `width:100%;aspect-ratio:1;border:none;background:${isSel?'#000':'transparent'};color:${isSel?'#fff':'#000'};border-radius:50%;font-size:12.5px;cursor:pointer;font-family:inherit;box-sizing:border-box`;
    cells += `<button type="button" onclick="scSetMonthDay('${ctx}',${dd})" style="${style}">${faDigits(dd)}</button>`;
  }
  return `<div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px">
      ${WEEKDAY_LABELS_FA.map(w=>`<div style="text-align:center;font-size:9px;color:var(--ink-faint);font-weight:700">${w}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${cells}</div>
  </div>`;
}
function scYearlyGridHtml(ctx){
  const d = scState(ctx);
  const month = d.yearMonth;
  const len = calendarMonthLength(month);
  const refYear = getCurrentPersianYMD().year;
  const day1Weekday = persianDateWeekdayIndex(refYear, month, '۱');
  let cells = '';
  for(let i=0;i<day1Weekday;i++) cells += `<div></div>`;
  for(let dd=1; dd<=len; dd++){
    const isSel = parseFa(d.yearDay)===dd;
    const style = `width:100%;aspect-ratio:1;border:none;background:${isSel?'#000':'transparent'};color:${isSel?'#fff':'#000'};border-radius:50%;font-size:12.5px;cursor:pointer;font-family:inherit;box-sizing:border-box`;
    cells += `<button type="button" onclick="scSetYearDay('${ctx}',${dd})" style="${style}">${faDigits(dd)}</button>`;
  }
  return `<div>
    ${calNavHeaderHtml('scy-'+ctx, '', month, null, `scYearlyNav('${ctx}',-1)`, `scYearlyNav('${ctx}',1)`, `scYearlyHeaderPick('${ctx}',this.value)`, '')}
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px">
      ${WEEKDAY_LABELS_FA.map(w=>`<div style="text-align:center;font-size:9px;color:var(--ink-faint);font-weight:700">${w}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${cells}</div>
  </div>`;
}
/* انتخاب ساعت مثل آیفون: دو چرخ (ساعت و دقیقه) که بالا و پایین می‌روند و عددِ وسط انتخاب است؛ بدون select بومی و بدون شبکهٔ شلوغ */
const SC_IT = 38;
function scTimeRowHtml(ctx){
  const d = scState(ctx), [h, m] = (d.time||'').split(':'), pad = n=>String(n).padStart(2, '0');
  const col = (part, n, cur) => `<div class="sc-col" data-ctx="${ctx}" data-part="${part}" data-i="${cur}" onscroll="scWheelScroll(this)">${Array.from({length:n}, (_, i)=>`<div class="sc-it ${i===cur ? 'on' : ''}" onclick="scWheelPick(this)">${faDigits(pad(i))}</div>`).join('')}</div>`;
  const ch = Math.max(0, Math.min(23, parseInt(h||'9', 10))), cm = Math.max(0, Math.min(59, parseInt(m||'0', 10)));
  return `<div class="sc-time"><div class="sc-time-row"><button type="button" class="sc-time-v" onclick="scToggleTime('${ctx}')"><span>ساعت</span><b>${d.time ? faDigits(d.time) : '— : —'}</b></button>${d.time ? `<button type="button" class="sc-time-x" title="حذف ساعت" onclick="scClearTime('${ctx}')">×</button>` : ''}</div>
    ${d.timeOpen ? `<div class="sc-wheel">${col('h', 24, ch)}<span class="sc-colon">:</span>${col('m', 60, cm)}</div>` : ''}</div>`;
}
function scToggleTime(ctx){ const d = scState(ctx); d.timeOpen = !d.timeOpen; if(d.timeOpen && !d.time){ d.time = '09:00'; d.touched = true; } render(); }
function scClearTime(ctx){ const d = scState(ctx); d.time = ''; d.touched = true; d.timeOpen = false; render(); }
/* چرخ‌ها بعد از هر رندر روی مقدار فعلی می‌نشینند */
function scWheelInit(){ document.querySelectorAll('.sc-col').forEach(c=>{ c.scrollTop = (+c.dataset.i||0) * SC_IT; }); }
let SC_WHEEL_T = 0;
function scWheelScroll(col){
  clearTimeout(col.__t);
  col.__t = setTimeout(()=>{
    const max = col.children.length - 1, i = Math.max(0, Math.min(max, Math.round(col.scrollTop / SC_IT)));
    if(col.scrollTop !== i * SC_IT) col.scrollTo({ top:i * SC_IT, behavior:'smooth' });
    col.dataset.i = i; [...col.children].forEach((e, k)=>e.classList.toggle('on', k===i));
    const ctx = col.dataset.ctx, d = scState(ctx), [h, m] = (d.time||'09:00').split(':'), pad = n=>String(n).padStart(2, '0');
    d.time = col.dataset.part==='h' ? `${pad(i)}:${m||'00'}` : `${h||'09'}:${pad(i)}`; d.touched = true;
    const b = col.closest('.sc-time').querySelector('.sc-time-v b'); if(b) b.textContent = faDigits(d.time);
  }, 90);
}
function scWheelPick(it){ const col = it.parentNode, i = [...col.children].indexOf(it); col.scrollTo({ top:i * SC_IT, behavior:'smooth' }); }
function scPanelHtml(ctx){
  const d = scState(ctx);
  let sub = '';
  if(d.type==='on' || d.type==='until' || d.type==='from' || d.type==='range') sub = scMiniGridHtml(ctx);
  else if(d.type==='weekly') sub = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${WEEKDAYS_FA.map(w=>`<button type="button" onclick="scSetWeekday('${ctx}','${w}')" title="${w}" style="padding:5px 1px;font-size:9px;font-weight:700;border:none;border-radius:6px;background:${d.weekday===w?'#000':'transparent'};color:${d.weekday===w?'#fff':'var(--ink-soft)'};cursor:pointer;font-family:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${w}</button>`).join('')}</div>`;
  else if(d.type==='monthly') sub = scMonthDayGridHtml(ctx);
  else if(d.type==='yearly') sub = scYearlyGridHtml(ctx);
  else if(d.type==='daily') sub = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${WEEKDAYS_FA.map(w=>{const on=(d.dayset||WEEKDAYS_FA).includes(w);return `<button type="button" onclick="scToggleDay('${ctx}','${w}')" title="${w}" style="padding:5px 1px;font-size:9px;font-weight:700;border:none;border-radius:6px;background:${on?'#000':'transparent'};color:${on?'#fff':'var(--ink-soft)'};cursor:pointer;font-family:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${w}</button>`}).join('')}</div><div class="de-hint" style="margin:4px 0 0">روزهای انتخاب‌نشده تسک ساخته نمی‌شود.</div>`;
  const timeRow = scTimeRowHtml(ctx);
  const typeBtn = k => `<button type="button" class="chip-filter ${d.type===k?'active':''}" style="flex:1;padding:6px 4px;font-size:10.5px" onclick="scSetType('${ctx}','${k}')">${SCHEDULE_TYPE_LABEL[k]}</button>`;
  return `<div class="row-menu-panel dt-datepop" data-down="1" data-btn-id="scbtn-${ctx}" style="visibility:hidden;width:280px;max-height:calc(100vh - 24px);overflow-y:auto" onclick="event.stopPropagation()">
    ${(()=>{ const r1 = ['on','until','range'].filter(scTypeAllowed(ctx)), r2 = ['daily','weekly','monthly','yearly'].filter(scTypeAllowed(ctx));
      return (r1.length ? `<div style="display:flex;gap:5px;margin-bottom:${r2.length ? 5 : 10}px">${r1.map(typeBtn).join('')}</div>` : '') + (r2.length ? `<div style="display:flex;gap:5px;margin-bottom:10px">${r2.map(typeBtn).join('')}</div>` : ''); })()}
    <div>${sub}</div>
    ${timeRow}
    <div style="margin-top:12px"><button type="button" class="btn" style="width:100%;height:36px" onclick="scApply('${ctx}')">تأیید</button></div>
  </div>`;
}
function clearScheduleField(ctx){
  const d = scState(ctx);
  d.type = '';
  state['sc_'+ctx+'Open'] = false;
  render();
}
/* opts.types: نوع‌های مجاز این فیلد (پیش‌فرض همه)؛ نوعِ فعلیِ یک رکورد قدیمی همیشه نمایش داده می‌شود تا ویرایشش ممکن بماند */
function scTypeAllowed(ctx){ const t = state['sc_'+ctx+'Types']; return k=> !t || t.includes(k); }
function scheduleFieldHtml(ctx, current, opts){
  scInit(ctx, current);
  const types = opts && opts.types;
  state['sc_'+ctx+'Types'] = types ? (current && current.scheduleType && !types.includes(current.scheduleType) ? [...types, current.scheduleType] : types) : null;
  const btnId = 'scbtn-'+ctx;
  const hasValue = !!scState(ctx).type;
  return `<div style="position:relative;display:flex;align-items:center;gap:4px;width:100%">
    <button type="button" id="${btnId}" class="pg-ctl" style="flex:1;min-width:0;box-sizing:border-box;height:44px;justify-content:space-between;flex-direction:row-reverse" onclick="event.stopPropagation();scToggle('${ctx}')">
      <span style="display:inline-flex;width:16px;height:16px;flex:none">${ICO.calendar||''}</span>
      <span>${scDraftLabel(ctx)}</span>
    </button>
    ${hasValue? `<button type="button" title="پاک‌کردن زمان‌بندی" onclick="event.stopPropagation();clearScheduleField('${ctx}')" style="width:20px;height:20px;border-radius:50%;border:none;background:transparent;color:var(--ink-faint);cursor:pointer;font-size:14px;line-height:1;display:flex;align-items:center;justify-content:center;flex:none;padding:0">×</button>` : ''}
    ${scOpen(ctx) ? scPanelHtml(ctx) : ''}
  </div>`;
}
function readScheduleField(ctx){
  const d = scState(ctx);
  const out = { scheduleType:d.type, schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', schTime:'' };
  if(d.type==='on' || d.type==='until' || d.type==='from'){ out.schYear=d.year; out.schMonth=d.month; out.schDay=d.day; }
  else if(d.type==='range'){ out.schYear=d.year; out.schMonth=d.month; out.schDay=d.day; out.weekday=encodeRangeEnd({year:d.endYear,month:d.endMonth,day:d.endDay}); }
  else if(d.type==='weekly'){ out.weekday=d.weekday; }
  else if(d.type==='daily'){ const ds=(d.dayset||[]); out.weekday = (ds.length && ds.length<7) ? WEEKDAYS_FA.filter(x=>ds.includes(x)).join(',') : ''; }
  else if(d.type==='monthly'){ out.monthDay=d.monthDay; }
  else if(d.type==='yearly'){ out.schMonth=d.yearMonth; out.schDay=d.yearDay; }
  if(d.type) out.schTime = d.time;
  return out;
}
function resetScheduleField(ctx){ delete state['sc_'+ctx]; delete state['sc_'+ctx+'Init']; delete state['sc_'+ctx+'Open']; delete state['sc_'+ctx+'Part']; }
function singleDateDropdownHtml(prefix){
  const d = state[prefix+'Date'];
  state[prefix+'DateFrom'] = d || null; state[prefix+'DateTo'] = d || null; state[prefix+'RangeMode'] = 'custom';
  return dateFilterDropdownHtml(prefix, { single:true, label: d ? fmtDateShort(d.day,d.month,d.year) : 'انتخاب تاریخ', onPick:(from)=>{ state[prefix+'Date'] = from ? {year:from.year, month:from.month, day:from.day} : null; } });
}
function dateFilterDropdownHtml(prefix, opts){
  opts = opts || {};
  CAL_OPTS[prefix] = opts;
  const mode = state[prefix+'RangeMode'] || 'year';
  const from = state[prefix+'DateFrom'], to = state[prefix+'DateTo'];
  const t = state[prefix+'Time'];
  let label = fiscalYear()===getCurrentPersianYMD().year ? 'سال جاری' : `سال ${fiscalYear()}`;
  if(opts.single) label = 'انتخاب تاریخ';
  else if(mode==='month') label = 'ماه جاری';
  if(mode==='custom' && from && to){
    label = (opts.single || (from.year===to.year && from.month===to.month && from.day===to.day))
      ? fmtDateShort(from.day,from.month,from.year)
      : `${fmtDateShort(from.day,from.month,from.year)} - ${fmtDateShort(to.day,to.month,to.year)}`;
  }
  let hasValue = mode==='custom' && from && to;
  if(opts.label){ label = opts.label; hasValue = !!opts.labelHasValue; }
  if(opts.time && t) label += ` — ${faDigits(t)}`;
  const btnId = 'datebtn-'+prefix;
  const compact = !!opts.compact;
  return `<div class="dt-datefilter" style="position:relative;display:inline-flex;align-items:center;gap:2px">
    <button type="button" id="${btnId}" class="${compact?'icon-only-btn':'pg-ctl'}" title="${compact?(opts.title||''):''}" style="${compact?`width:${hasValue?'auto':'24px'};height:24px;border-radius:${hasValue?'12px':'50%'};padding:${hasValue?'0 8px':'0'};gap:5px;font-size:11px`:''}" onclick="event.stopPropagation();toggleDateMenu('${prefix}')">
      <span style="display:inline-flex;width:${compact?14:15}px;height:${compact?14:15}px;flex:none">${ICO.calendar||''}</span>
      ${(!compact || hasValue)? `<span>${label}</span>` : ''}
    </button>
    ${hasValue? `<button type="button" title="پاک‌کردن تاریخ" onclick="event.stopPropagation();clearDateFilterDropdown('${prefix}')" style="width:18px;height:18px;border-radius:50%;border:none;background:transparent;color:var(--ink-faint);cursor:pointer;font-size:13px;line-height:1;display:flex;align-items:center;justify-content:center;flex:none;padding:0">×</button>` : ''}
    ${state[prefix+'DateMenuOpen'] ? `
    <div class="row-menu-panel dt-datepop" data-align-start="1" data-btn-id="${btnId}" style="visibility:hidden" onclick="event.stopPropagation()">
      ${opts.single ? '' : `<div class="cal-quick">
        <button type="button" class="cal-quick-btn ${mode==='year'?'active':''}" onclick="setRangeMode('${prefix}','year')">${fiscalYear()===getCurrentPersianYMD().year ? 'سال جاری' : `سال ${fiscalYear()}`}</button>
        <button type="button" class="cal-quick-btn ${mode==='month'?'active':''}" onclick="setRangeMode('${prefix}','month')">ماه جاری</button>
      </div>`}
      ${rangeCalendarHtml(prefix)}
      ${opts.time ? calTimeRowHtml(prefix) : ''}
    </div>` : ''}
  </div>`;
}
/* فیلد تاریخ با تقویم مرجع دنتیک؛ مقدار انتخاب‌شده در ورودی‌های مخفی cal-date-{day|month|year}-{ctx} خوانده می‌شود */
const CAL_FIELD_CTX = new Set();
const TIME_FIELD_IDS = new Set();
function calFieldCleanup(){
  CAL_FIELD_CTX.forEach(ctx=>{ if(!document.getElementById('cal-date-day-'+ctx)){ delete state[ctx+'CalPick']; delete state[ctx+'CalCleared']; } });
  TIME_FIELD_IDS.forEach(id=>{ if(!document.getElementById(id+'-h')){ delete state['tp_'+id+'Time']; delete state['tp_'+id+'Init']; } });
}
function calendarPopupHtml(ctx, selYear, selMonth, selDay, withTime){
  CAL_FIELD_CTX.add(ctx);
  const pick = state[ctx+'CalPick'];
  const cleared = state[ctx+'CalCleared'];
  const sel = cleared ? null : (pick || (selDay ? {year:selYear, month:selMonth, day:selDay} : null));
  const prefix = 'cf_'+ctx.replace(/[^A-Za-z0-9_]/g,'_');
  state[prefix+'DateFrom'] = sel; state[prefix+'DateTo'] = sel; state[prefix+'RangeMode'] = 'custom';
  const label = sel ? fmtDateShort(sel.day, sel.month, sel.year) : 'انتخاب نشده';
  return `<div class="cal-wrap">
    <input type="hidden" id="cal-date-day-${ctx}" value="${sel? fmtNum(parseFa(sel.day||'0')) : ''}"/>
    <input type="hidden" id="cal-date-month-${ctx}" value="${sel? sel.month : ''}"/>
    <input type="hidden" id="cal-date-year-${ctx}" value="${sel? sel.year : ''}"/>
    ${dateFilterDropdownHtml(prefix, { single:true, time:!!withTime, label, onPick:(from)=>{ if(from){ state[ctx+'CalPick'] = {year:from.year, month:from.month, day:from.day}; state[ctx+'CalCleared']=false; } else { state[ctx+'CalPick']=null; state[ctx+'CalCleared']=true; } } })}
  </div>`;
}
function readCalendarPopupTime(ctx){
  const prefix = 'cf_'+ctx.replace(/[^A-Za-z0-9_]/g,'_');
  return state[prefix+'Time'] || '';
}
/* فیلد ساعت با ردیف ساعت تقویم مرجع؛ مقدار در ورودی‌های مخفی {id}-h و {id}-m خوانده می‌شود (readTimePicker) */
let ACTIVITIES = [];
let ACTIVITY_LOGS = [];
let ACTIVITY_RUN_STEPS = [];

/* ======================= ADS (تبلیغات) ======================= */
const AD_TYPES = ['پست تبلیغاتی', 'استوری', 'گوگل ادز', 'بنر', 'بیلبورد', 'کانتر حضوری', 'سایر'];
let ADS = [];

/* ======================= CUSTOMERS (مشتریان) ======================= */
let MKT_CHANNELS = [];
let CHANNEL_STATS = [];
let CUSTOMERS = [];
/* جست‌وجوی شخص با شناسه: شاخص یک‌بار ساخته می‌شود (CUSTOMERS.find برای هر ردیف جدول روی ده‌ها هزار شخص، سیستم‌های ضعیف را قفل می‌کرد) */
let CUST_IDX = null;
function custIdx(){
  const X = CUST_IDX;
  if(X && X.l===CUSTOMERS && X.n===CUSTOMERS.length && X.e===(typeof LOADER_EPOCH==='undefined' ? 0 : LOADER_EPOCH)) return X;
  const m = new Map(), ms = new Map(); CUSTOMERS.forEach(c=>{ if(!m.has(c.id)) m.set(c.id, c); const k = String(c.id); if(!ms.has(k)) ms.set(k, c); });
  return CUST_IDX = { l:CUSTOMERS, n:CUSTOMERS.length, e:(typeof LOADER_EPOCH==='undefined' ? 0 : LOADER_EPOCH), m, ms };
}
const custByIdS = id => custIdx().ms.get(String(id));
let PURCHASES = [];
let MKT_ADS = [];
let MKT_CH_MAP = null, MKT_CH_SIG = '';
function mktChannelName(id){
  const sg = objSig(MKT_CHANNELS) + '|' + (typeof LOADER_EPOCH!=='undefined' ? LOADER_EPOCH : 0);
  if(MKT_CH_SIG!==sg){ MKT_CH_MAP = new Map(); MKT_CHANNELS.forEach(c=>{ if(!MKT_CH_MAP.has(c.id)) MKT_CH_MAP.set(c.id, c); }); MKT_CH_SIG = sg; }
  const c = MKT_CH_MAP.get(Number(id)); return c? c.name : '—';
}
function channelStatFor(channelId, year, month){
  return CHANNEL_STATS.find(s=> s.channelId===String(channelId) && s.year===year && s.month===month) || {visitors:0, leads:0};
}

/* ======================= MEETINGS (صورتجلسات) ======================= */
const SCHEDULE_TYPE_LABEL = { on:'در تاریخ', until:'تا تاریخ', range:'در بازه', daily:'روزانه', weekly:'هفتگی', monthly:'ماهانه', yearly:'سالیانه' };
/* زمان‌بندی مجاز تسک‌ها (هفتگی ندارد) */
const TASK_SCHEDULE_TYPES = ['on','until','range','daily','monthly','yearly'];
const ACTION_STATUS_LABEL = { pending:'انجام‌نشده', in_progress:'در حال انجام', done:'انجام‌شده' };
const RUN_STATUS_EXTRA = { revisit:'مراجعه مجدد' };   /* وضعیت چهارم فقط برای فرم خدمات: همان «در حال انجام» است با برچسب جدا */
const ACTION_STATUS_COLOR = { pending:'gray', in_progress:'amber', done:'green' };
/* وضعیت استاندارد همه‌جا فقط سه حالت است: انجام‌نشده / در حال انجام / انجام‌شده (تسک، اجرای فرایند، هدف، تأمین، …)
   مقدارهای قدیمی (cancelled, on_track, achieved, stopped, …) هنگام نمایش به همین سه نگاشت می‌شوند. */
/* شناسهٔ کاربر برای کلیدهای localStorage: در کسب‌وکارهای غیر از اصلی شناسهٔ کسب‌وکار هم می‌آید تا شناسهٔ یکسان دو کاربر در دو کسب‌وکار قاطی نشود */
function bizUid(){ const u = state.authUser; if(!u) return ''; const b = u.business && +u.business.id; return b>1 ? b + '_' + u.id : u.id; }
function status3(s){ return (s==='done' || s==='achieved') ? 'done' : (s==='in_progress' || s==='on_track' || s==='revisit') ? 'in_progress' : 'pending'; }
function statusBadge3(s){ return actionStatusBadge(status3(s)); }
const WEEKDAYS_FA = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
let MEETINGS = [];
let MEETING_ACTIONS = [];
function fmtDate(day, month, year){ return `${faDigits(day)}-${month}-${year}`; }
/* تاریخ کوتاه همه‌جا با روز و ماه دورقمی: ۱۴۰۵/۰۷/۰۱ */
function fmtDateShort(day, month, year){
  const idx = MONTHS.indexOf(month);
  const monthNum = idx>=0 ? idx+1 : month;
  const two = v => { const n = parseInt(toLatinDigits(v), 10); return isNaN(n) ? String(v===undefined||v===null?'':v) : String(n).padStart(2, '0'); };
  return `${faDigits(year)}/${faDigits(two(monthNum))}/${faDigits(two(day))}`;
}
/* ===== جست‌وجوی استاندارد همه‌جا: ترتیب کلمه‌ها و اول/آخر کلمه مهم نیست =====
   «امینی مریم» و «امی مریم» هر دو «مریم امینی» را پیدا می‌کنند؛ ی/ي، ک/ك، ارقام فارسی/انگلیسی، نیم‌فاصله و خط تیره یکی‌اند. */
function srchNorm(s){
  return toLatinDigits(String(s===undefined||s===null?'':s)).toLowerCase().replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[ةۀ]/g,'ه').replace(/[أإآ]/g,'ا')
    .replace(/[\u064B-\u0652\u0640]/g,'').replace(/[\u200c\u200f\u200e\-_،,.\/()]+/g,' ').replace(/\s+/g,' ').trim();
}
/* شناسهٔ کوتاه آرایه/شیء برای ساختن «امضای داده»: با آرایهٔ تازه یا طول تازه عوض می‌شود (کش جدول‌ها و نمایه‌ها با آن کهنه می‌شوند) */
const OBJ_IDS = new WeakMap(); let OBJ_SEQ = 0;
function objSig(a){ if(!a || typeof a!=='object') return String(a); let i = OBJ_IDS.get(a); if(!i) OBJ_IDS.set(a, i = ++OBJ_SEQ); return i + (a.length===undefined ? '' : ':' + a.length); }
function srchTokens(q){ const n = srchNorm(q); return n ? n.split(' ') : []; }
/* hay: متن (یا آرایهٔ متن‌ها)؛ q: عبارت یا آرایهٔ توکن‌های آماده — همهٔ کلمه‌های جست‌وجو باید جایی در متن باشند */
function srchMatch(hay, q){
  const toks = Array.isArray(q) ? q : srchTokens(q); if(!toks.length) return true;
  const h = Array.isArray(hay) ? hay.map(srchNorm).join(' ') : srchNorm(hay);
  const hs = h.replace(/ /g, '');
  return toks.every(t=>h.includes(t) || hs.includes(t));
}
/* نسخهٔ سریع برای فهرست‌های بزرگ (اشخاص، کالاها): متن نرمال‌شدهٔ هر ردیف یک بار ساخته و نگه داشته می‌شود، نه در هر حرفِ تایپ‌شده برای همهٔ ردیف‌ها */
const SRCH_CACHE = new WeakMap();
function srchMatchRow(row, fields, toks){
  if(!toks.length) return true;
  let e = SRCH_CACHE.get(row), ok = !!e;
  if(ok) for(let i = 0; i < fields.length; i++){ if(e.v[i] !== row[fields[i]]){ ok = false; break; } }
  if(!ok){ const v = fields.map(f=>row[f]), h = srchNorm(v.map(x=>x===undefined||x===null ? '' : x).join(' ')); e = { v, h, hs:h.replace(/ /g, '') }; SRCH_CACHE.set(row, e); }
  for(let i = 0; i < toks.length; i++){ if(!e.h.includes(toks[i]) && !e.hs.includes(toks[i])) return false; }
  return true;
}
function scheduleLabel(a){
  const timeSuffix = a.schTime ? ` — ساعت ${faDigits(a.schTime)}` : '';
  if(a.scheduleType==='range'){ const e = taskRangeEnd(a); return e ? `از ${fmtDate(a.schDay,a.schMonth,a.schYear)} تا ${fmtDate(e.day,e.month,e.year)}${timeSuffix}` : `از ${fmtDate(a.schDay,a.schMonth,a.schYear)}${timeSuffix}`; }
  if(a.scheduleType==='on') return `در ${fmtDate(a.schDay,a.schMonth,a.schYear)}${timeSuffix}`;
  if(a.scheduleType==='until') return `تا ${fmtDate(a.schDay,a.schMonth,a.schYear)}${timeSuffix}`;
  if(a.scheduleType==='from') return `از ${fmtDate(a.schDay,a.schMonth,a.schYear)}${timeSuffix}`;
  if(a.scheduleType==='weekly') return `هر ${a.weekday}${timeSuffix}`;
  if(a.scheduleType==='monthly') return `روز ${faDigits(a.monthDay)} هر ماه${timeSuffix}`;
  if(a.scheduleType==='daily') return `هر روز${timeSuffix}`;
  if(a.scheduleType==='yearly') return `${a.schMonth} ${faDigits(a.schDay)} هر سال${timeSuffix}`;
  return '—';
}
/* تسک بازه‌ای: scheduleType='range'؛ شروع در schYear/schMonth/schDay و پایان به‌صورت «سال|ماه|روز» در weekday */
function taskRangeEnd(a){
  if(a.scheduleType!=='range') return null;
  const [y,m,d] = String(a.weekday||'').split('|');
  return y && m && d ? {year:y, month:m, day:d} : null;
}
function encodeRangeEnd(e){ return `${e.year}|${e.month}|${e.day}`; }
function isActionInRangeOn(a, y, m, d){
  const e = taskRangeEnd(a);
  if(!e || !a.schYear) return false;
  return compareYMD(y,m,d, a.schYear,a.schMonth,a.schDay) >= 0 && compareYMD(y,m,d, e.year,e.month,e.day) <= 0;
}
function isActionOverdue(a){
  if(a.status==='done') return false;
  if(a.scheduleType==='range'){
    const e = taskRangeEnd(a), t = getCurrentPersianYMD();
    return !!e && compareYMD(t.year,t.month,t.day, e.year,e.month,e.day) > 0;
  }
  if((a.scheduleType!=='until' && a.scheduleType!=='on') || !a.schYear) return false;
  const today = getCurrentPersianYMD();
  const yi = YEARS.indexOf(a.schYear), tyi = YEARS.indexOf(today.year);
  if(yi<0||tyi<0) return false;
  if(tyi>yi) return true;
  if(tyi<yi) return false;
  const mi = MONTHS.indexOf(a.schMonth), tmi = MONTHS.indexOf(today.month);
  if(tmi>mi) return true;
  if(tmi<mi) return false;
  return parseFa(today.day) > parseFa(a.schDay);
}
function compareYMD(y1,m1,d1,y2,m2,d2){
  const yi1=YEARS.indexOf(y1), yi2=YEARS.indexOf(y2);
  if(yi1!==yi2) return yi1-yi2;
  const mi1=MONTHS.indexOf(m1), mi2=MONTHS.indexOf(m2);
  if(mi1!==mi2) return mi1-mi2;
  return parseFa(d1)-parseFa(d2);
}
function getTodayWeekdayFa(){
  try{ return new Intl.DateTimeFormat('fa-IR-u-ca-persian', {weekday:'long'}).format(new Date()); }
  catch(e){ return ''; }
}
const WEEKDAY_MEMO = new Map();
function persianDateWeekdayIndex(year, month, day){
  const key = year + '|' + month + '|' + day, hit = WEEKDAY_MEMO.get(key); if(hit!==undefined) return hit;
  let r = 0;
  try{
    /* مستقیم از تبدیل شمسی به میلادی (قبلاً ۱٬۶۰۰ بار Intl.formatToParts برای پیدا کردن روز) */
    const [gy, gm, gd] = j2g(parseFa(year), MONTHS.indexOf(month) + 1, parseFa(day));
    r = (new Date(gy, gm - 1, gd, 12).getDay() + 1) % 7;   // شنبه=۰ … جمعه=۶
  }catch(e){}
  WEEKDAY_MEMO.set(key, r); return r;
}
function addDaysToPersianDate(d, n){
  let yIdx = YEARS.indexOf(d.year), mIdx = MONTHS.indexOf(d.month), day = parseFa(d.day);
  if(yIdx<0) yIdx=0; if(mIdx<0) mIdx=0;
  day += n;
  while(day < 1){
    mIdx--;
    if(mIdx<0){ mIdx=11; yIdx = Math.max(0, yIdx-1); }
    day += calendarMonthLength(MONTHS[mIdx]);
  }
  while(day > calendarMonthLength(MONTHS[mIdx])){
    day -= calendarMonthLength(MONTHS[mIdx]);
    mIdx++;
    if(mIdx>11){ mIdx=0; yIdx = Math.min(YEARS.length-1, yIdx+1); }
  }
  return {year:YEARS[yIdx], month:MONTHS[mIdx], day:fmtNum(day)};
}
function isActionScheduledOnDate(a, year, month, day){
  if(a.status==='done') return false;
  const isRecurring = ['daily','weekly','monthly','yearly'].includes(a.scheduleType);
  if(a.originType==='process' && !isRecurring) return false;
  switch(a.scheduleType){
    case 'range': return isActionInRangeOn(a, year, month, day);
    case 'on': return a.schYear===year && a.schMonth===month && a.schDay===day;
    case 'until': return a.schYear===year && a.schMonth===month && parseFa(a.schDay)===parseFa(day);
    case 'from': return a.schYear===year && a.schMonth===month && parseFa(a.schDay)===parseFa(day);
    case 'daily': return dailyDaysOk(a, WEEKDAYS_FA[persianDateWeekdayIndex(year,month,day)]);
    case 'weekly': return a.weekday === WEEKDAYS_FA[persianDateWeekdayIndex(year,month,day)];
    case 'monthly': return a.monthDay? parseFa(a.monthDay)===parseFa(day) : false;
    case 'yearly': return a.schMonth===month && parseFa(a.schDay)===parseFa(day);
    default: return false;
  }
}
/* دامنهٔ تسک‌ها: «mine» = تسک‌های من، «all» = تسک‌های همه، یا شناسهٔ یک کاربر = تسک‌های همان کاربر (لیست و تقویم مشترک) */
function canSeeAllTasks(){ return perm('task.all'); }
/* «مشاهدهٔ تسک‌های زیرمجموعه»: کاربرهای سمت‌های زیر سمت من (از سرور، طبق چارت منابع انسانی) */
let TASK_SUBS = null;
function canSeeSubTasks(){ return !canSeeAllTasks() && perm('task.team'); }
function taskSubUsers(){
  if(TASK_SUBS===null){ TASK_SUBS = []; api('task_sub_users').then(r=>{ TASK_SUBS = Array.isArray(r) ? r.map(u=>({ id:String(u.id), name:u.name||'' })) : []; if(TASK_SUBS.length){ loadMeetingActions ? loadMeetingActions().then(render) : render(); } }).catch(()=>{}); }
  return TASK_SUBS;
}
function currentTaskScope(){
  if(canSeeSubTasks()){ const v = state.tasksScope || 'mine'; return v==='mine' || v==='subs' || taskSubUsers().some(u=>u.id===String(v)) ? v : 'mine'; }
  if(!canSeeAllTasks()) return 'mine';
  const v = state.tasksScope || 'all';
  if(v!=='mine' && v!=='all' && !APP_USERS.some(u=>String(u.id)===String(v))) return 'all';
  return v;
}
function setTasksScope(v){ state.tasksScope = v; render(); }
function taskInScope(a, scope){
  const myId = state.authUser ? String(state.authUser.id) : '';
  if(scope==='all') return true;
  if(scope==='mine') return a.ownerId===myId;
  if(scope==='subs') return a.ownerId===myId || taskSubUsers().some(u=>u.id===a.ownerId);
  return a.ownerId===String(scope);
}
function taskScopeSelectHtml(id){
  if(canSeeSubTasks()){ const subs = taskSubUsers(); if(!subs.length) return '';
    return pgSelectHtml(id, [['mine','تسک‌های من'], ['subs','من و زیرمجموعه'], [null,'زیرمجموعه'], ...subs.map(u=>[u.id, u.name])], currentTaskScope(), "setTasksScope('%V%')"); }
  if(!canSeeAllTasks()) return '';
  const users = APP_USERS.filter(u=>u.active).sort((a,b)=>a.fullName.localeCompare(b.fullName,'fa'));
  const opts = [['mine','تسک‌های من'],['all','تسک‌های همه'], ...(users.length? [[null,'کاربران'], ...users.map(u=>[String(u.id), u.fullName])] : [])];
  return pgSelectHtml(id, opts, currentTaskScope(), "setTasksScope('%V%')");
}
function calendarVisibleActions(){
  const scope = currentTaskScope();
  return MEETING_ACTIONS.filter(a=>taskInScope(a, scope));
}
function actionsForDate(year, month, day){
  return calendarVisibleActions().filter(a=>isActionScheduledOnDate(a,year,month,day));
}
function isActionDueToday(a){
  if(a.status==='done') return false;
  const today = getCurrentPersianYMD();
  if(a.scheduleType==='range') return isActionOverdue(a) || isActionInRangeOn(a, today.year, today.month, today.day);
  if(a.scheduleType==='on') return isActionOverdue(a) || (a.schYear===today.year && a.schMonth===today.month && a.schDay===today.day);
  if(a.scheduleType==='until') return isActionOverdue(a) || (a.schYear===today.year && a.schMonth===today.month && a.schDay===today.day);
  if(a.scheduleType==='from') return a.schYear? compareYMD(a.schYear,a.schMonth,a.schDay, today.year,today.month,today.day) <= 0 : false;
  if(a.scheduleType==='weekly') return a.weekday === getTodayWeekdayFa();
  if(a.scheduleType==='monthly') return a.monthDay? parseFa(a.monthDay)===parseFa(today.day) : false;
  if(a.scheduleType==='daily') return dailyDaysOk(a, getTodayWeekdayFa());
  if(a.scheduleType==='yearly') return a.schMonth===today.month && parseFa(a.schDay)===parseFa(today.day);
  return false;
}
/* برچسب وضعیت سه‌حالته (تسک، اجرای فرایند، سند مالی): کپسول رنگی مثل پیش‌نمایش */
function actionStatusBadge(s){ return `<span class="st-pill st-${s==='done'?'g':s==='in_progress'?'a':'n'}">${ACTION_STATUS_LABEL[s]||ACTION_STATUS_LABEL.pending}</span>`; }

function pct(baseline, target, current, higherBetter){
  if(target===baseline) return current>=target?100:0;
  let p = higherBetter ? (current-baseline)/(target-baseline) : (baseline-current)/(baseline-target);
  return Math.max(0, Math.min(100, Math.round(p*100)));
}

const OBJECTIVES = [
  {
    id:'o1', name:'ساخت موتور فروش قابل پیش‌بینی و مقیاس‌پذیر', dept:'فروش', owner:'p2',
    period:'فصل تابستان ۱۴۰۵', start:'۱ تیر', end:'۳۱ شهریور', status:'green',
    krs:[
      {id:'kr1', name:'افزایش درآمد ماهانه از ۳ به ۵ میلیارد تومان', unit:'میلیارد تومان', higherBetter:true,
        baseline:3, target:5, current:4.1, deadline:'۳۱ شهریور', owner:'p2', status:'amber',
        history:[3.1,3.4,3.8,4.1],
        kpis:[
          {name:'تعداد سرنخ واجد شرایط', status:'red'},
          {name:'نرخ تبدیل', status:'amber'},
          {name:'میانگین ارزش سفارش', status:'green'},
        ],
        actions:[
          {id:'a1', name:'استخدام ۲ کارشناس فروش', owner:'p2', due:'۱۰ شهریور', status:'amber'},
          {id:'a2', name:'تماس با ۱۰۰ سرنخ واجد شرایط', owner:'p3', due:'۱۵ شهریور', status:'green'},
          {id:'a3', name:'طراحی اسکریپت فروش جدید', owner:'p3', due:'۵ شهریور', status:'red'},
        ],
        blocker:'تعداد سرنخ‌های واجد شرایط کافی نیست.',
        checkins:[
          {date:'۲۲ مرداد', value:4.1, status:'amber', comment:'رشد کندتر از برنامه، نیاز به سرنخ بیشتر.'},
          {date:'۱۵ مرداد', value:3.8, status:'amber', comment:'روند مثبت اما فاصله از هدف زیاد است.'},
        ]},
      {id:'kr2', name:'افزایش تعداد فروش‌های موفق از ۴۰ به ۷۰', unit:'فروش', higherBetter:true,
        baseline:40, target:70, current:58, deadline:'۳۱ شهریور', owner:'p3', status:'green',
        history:[42,48,53,58],
        kpis:[{name:'تعداد جلسات فروش', status:'green'},{name:'نرخ بستن قرارداد', status:'green'}],
        actions:[{id:'a4', name:'برگزاری دمو محصول برای ۲۰ مشتری', owner:'p3', due:'۲۵ شهریور', status:'green'}],
        checkins:[{date:'۲۰ مرداد', value:58, status:'green', comment:'طبق برنامه پیش می‌رویم.'}]},
    ]
  },
  {
    id:'o2', name:'رشد پایدار سرنخ‌های ورودی بازاریابی', dept:'بازاریابی', owner:'p4',
    period:'فصل تابستان ۱۴۰۵', start:'۱ تیر', end:'۳۱ شهریور', status:'amber',
    krs:[
      {id:'kr3', name:'افزایش سرنخ ماهانه از ۲۰۰ به ۴۰۰', unit:'سرنخ', higherBetter:true,
        baseline:200, target:400, current:280, deadline:'۳۱ شهریور', owner:'p4', status:'amber',
        history:[210,235,260,280],
        kpis:[{name:'ترافیک وب‌سایت', status:'green'},{name:'نرخ تبدیل صفحه فرود', status:'red'}],
        actions:[
          {id:'a5', name:'راه‌اندازی کمپین تبلیغاتی تابستانه', owner:'p5', due:'۱۲ شهریور', status:'green'},
          {id:'a6', name:'بازطراحی صفحه فرود اصلی', owner:'p5', due:'۸ شهریور', status:'red'},
        ],
        blocker:'نرخ تبدیل صفحه فرود پایین است.',
        checkins:[{date:'۲۱ مرداد', value:280, status:'amber', comment:'ترافیک خوب اما تبدیل ضعیف.'}]},
    ]
  },
  {
    id:'o3', name:'ارتقای کیفیت و پایداری محصول', dept:'محصول', owner:'p6',
    period:'فصل تابستان ۱۴۰۵', start:'۱ تیر', end:'۳۱ شهریور', status:'red',
    krs:[
      {id:'kr4', name:'کاهش نرخ خطای بحرانی از ۸٪ به ۱٪', unit:'درصد', higherBetter:false,
        baseline:8, target:1, current:6.2, deadline:'۳۱ شهریور', owner:'p6', status:'red',
        history:[8,7.4,6.8,6.2],
        kpis:[{name:'تعداد باگ گزارش‌شده', status:'red'},{name:'زمان رفع میانگین', status:'amber'}],
        actions:[{id:'a7', name:'استخدام مهندس QA', owner:'p6', due:'گذشته از موعد', status:'red'}],
        blocker:'کمبود نیروی مهندسی کیفیت.',
        checkins:[{date:'۱۹ مرداد', value:6.2, status:'red', comment:'روند کند و نیازمند تصمیم مدیریتی.'}]},
    ]
  },
  {
    id:'o4', name:'ساخت تیم قوی و آماده مقیاس‌پذیری', dept:'منابع انسانی', owner:'p7',
    period:'فصل تابستان ۱۴۰۵', start:'۱ تیر', end:'۳۱ شهریور', status:'green',
    krs:[
      {id:'kr5', name:'تکمیل ۹۰٪ استخدام‌های برنامه‌ریزی‌شده', unit:'درصد', higherBetter:true,
        baseline:0, target:90, current:75, deadline:'۳۱ شهریور', owner:'p7', status:'green',
        history:[20,42,60,75],
        kpis:[{name:'زمان میانگین استخدام', status:'green'}],
        actions:[{id:'a8', name:'برگزاری ۱۵ مصاحبه فنی', owner:'p7', due:'۲۸ شهریور', status:'green'}],
        checkins:[{date:'۲۰ مرداد', value:75, status:'green', comment:'پیشرفت طبق برنامه.'}]},
    ]
  },
];

// compute objective progress from its KRs
function objProgress(o){
  const ps = o.krs.map(k=>pct(k.baseline,k.target,k.current,k.higherBetter));
  return Math.round(ps.reduce((a,b)=>a+b,0)/ps.length);
}
function fmtOkrNum(n, unit){
  if(n===null || n===undefined) return '';
  return fmtNum(n) + (unit? ' '+unit : '');
}
function progressChartHtml(baseline, target, current, unit, progress, kind){
  const width = 220;
  const labelW = 54;
  const barWidth = width - labelW*2;
  const barHeight = 22;
  const labelFont = 10.5;
  const valueFont = 12;
  const showCurrent = current!==baseline;
  const gradient = kind==='obj' ? 'linear-gradient(90deg,#D9B25C,#C69A3E)' : 'linear-gradient(90deg,#F0E2C0,#E6D2A0)';
  const textColor = kind==='obj' ? '#3a2a0d' : '#5c4c28';
  return `<div style="width:${width}px;flex:none;display:flex;align-items:center">
    <span style="width:${labelW}px;flex:none;font-size:${labelFont}px;color:var(--ink-faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:left;padding-left:4px;box-sizing:border-box">${fmtOkrNum(baseline,unit)}</span>
    <div style="width:${barWidth}px;flex:none;position:relative;height:${barHeight}px;border-radius:7px;background:var(--gray-bg);overflow:hidden">
      ${showCurrent && progress<100 ? `<div style="position:absolute;top:0;left:${(100-progress)/2}%;transform:translateX(-50%);height:100%;display:flex;align-items:center;z-index:1"><span style="font-size:${valueFont-1}px;font-weight:700;color:var(--ink-soft);white-space:nowrap">${fmtOkrNum(current,unit)}</span></div>` : ''}
      <div style="position:absolute;top:0;right:0;height:100%;width:${Math.max(progress,1)}%;background:${gradient};border-radius:7px;display:flex;align-items:center;justify-content:center;overflow:hidden">
        <span style="font-size:${valueFont}px;font-weight:800;color:${textColor};white-space:nowrap">${faDigits(progress)}٪</span>
      </div>
    </div>
    <span style="width:${labelW}px;flex:none;font-size:${labelFont}px;color:var(--ink-faint);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-align:right;padding-right:4px;box-sizing:border-box">${fmtOkrNum(target,unit)}</span>
  </div>`;
}

/* ======================= MARKETING & SALES MONTHLY DATA ======================= */
const YEARS = (function(){
  let curYear = 1405;
  try{
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric'}).formatToParts(new Date());
    const y = parseFa((parts.find(p=>p.type==='year')||{}).value || '');
    if(y>1300) curYear = y;
  }catch(e){}
  const out = [];
  for(let y=1300; y<=curYear; y++) out.push(faDigits(y));
  return out;
})();
const MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
const CHANNELS = ['instagram','website','other'];
const CHANNEL_LABEL = { instagram:'اینستاگرام', website:'سایت', other:'سایر' };
function emptyChannelYear(){ const y={}; MONTHS.forEach(m=> y[m] = {visitors:0, adSpend:0, leads:0, salesCount:0, salesAmount:0}); return y; }
let CHANNEL_DATA = {
  instagram: { '۱۴۰۲': emptyChannelYear(), '۱۴۰۳': emptyChannelYear(), '۱۴۰۴': emptyChannelYear(), '۱۴۰۵': emptyChannelYear() },
  website:   { '۱۴۰۲': emptyChannelYear(), '۱۴۰۳': emptyChannelYear(), '۱۴۰۴': emptyChannelYear(), '۱۴۰۵': emptyChannelYear() },
  other:     { '۱۴۰۲': emptyChannelYear(), '۱۴۰۳': emptyChannelYear(), '۱۴۰۴': emptyChannelYear(), '۱۴۰۵': emptyChannelYear() },
};
(function seedChannelDemo(){
  // demo seed derived proportionally from prior combined mock figures, split across instagram/website ("سایر" starts empty)
  const combined = {
    '۱۴۰۴': { 'فروردین':{leads:410,customers:52,amount:5100000000,adSpend:320000000},'اردیبهشت':{leads:460,customers:58,amount:5900000000,adSpend:350000000},'خرداد':{leads:530,customers:66,amount:6800000000,adSpend:390000000},'تیر':{leads:610,customers:70,amount:7300000000,adSpend:420000000},'مرداد':{leads:640,customers:75,amount:7600000000,adSpend:440000000},'شهریور':{leads:600,customers:68,amount:7000000000,adSpend:410000000},'مهر':{leads:520,customers:60,amount:6200000000,adSpend:370000000},'آبان':{leads:480,customers:55,amount:5700000000,adSpend:340000000},'آذر':{leads:510,customers:58,amount:6000000000,adSpend:360000000},'دی':{leads:470,customers:52,amount:5500000000,adSpend:330000000},'بهمن':{leads:500,customers:57,amount:5900000000,adSpend:350000000},'اسفند':{leads:560,customers:64,amount:6700000000,adSpend:400000000} },
    '۱۴۰۵': { 'فروردین':{leads:580,customers:66,amount:7000000000,adSpend:410000000},'اردیبهشت':{leads:620,customers:70,amount:7600000000,adSpend:440000000},'خرداد':{leads:700,customers:80,amount:8500000000,adSpend:490000000},'تیر':{leads:760,customers:88,amount:9300000000,adSpend:530000000},'مرداد':{leads:820,customers:97,amount:10200000000,adSpend:570000000},'شهریور':{leads:0,customers:0,amount:0,adSpend:0},'مهر':{leads:0,customers:0,amount:0,adSpend:0},'آبان':{leads:0,customers:0,amount:0,adSpend:0},'آذر':{leads:0,customers:0,amount:0,adSpend:0},'دی':{leads:0,customers:0,amount:0,adSpend:0},'بهمن':{leads:0,customers:0,amount:0,adSpend:0},'اسفند':{leads:0,customers:0,amount:0,adSpend:0} },
  };
  const ratio = { instagram:0.58, website:0.42 };
  const convAssume = { instagram:0.032, website:0.046 };
  ['۱۴۰۴','۱۴۰۵'].forEach(year=>{
    MONTHS.forEach(m=>{
      const base = combined[year][m];
      ['instagram','website'].forEach(ch=>{
        const leads = Math.round(base.leads*ratio[ch]);
        const salesCount = Math.round(base.customers*ratio[ch]);
        const salesAmount = Math.round(base.amount*ratio[ch]);
        const adSpend = Math.round((base.adSpend||0)*ratio[ch]);
        const visitors = leads>0 ? Math.round(leads/convAssume[ch]) : 0;
        CHANNEL_DATA[ch][year][m] = {visitors, adSpend, leads, salesCount, salesAmount};
      });
    });
  });
})();
