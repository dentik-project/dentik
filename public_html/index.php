<!DOCTYPE html>
<html lang="fa" dir="rtl">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>DENTIK - tick your target</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@100..900&display=swap" rel="stylesheet">
<script src="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.13.0/mammoth.browser.min.js"></script>
<link rel="stylesheet" href="dentik.css?v=20261008c">
</head>
<body>
<div id="app"></div>

<script>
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
const PEOPLE = [
  {id:'p1', name:'شاهین رادمنش', role:'مدیرعامل', dept:'مدیریت'},
  {id:'p2', name:'نگار احمدی', role:'مدیر فروش', dept:'فروش'},
  {id:'p3', name:'آرمین توکلی', role:'کارشناس فروش', dept:'فروش'},
  {id:'p4', name:'سارا کریمی', role:'مدیر بازاریابی', dept:'بازاریابی'},
  {id:'p5', name:'پویا ایزدی', role:'کارشناس بازاریابی', dept:'بازاریابی'},
  {id:'p6', name:'الهام صادقی', role:'مدیر محصول', dept:'محصول'},
  {id:'p7', name:'کاوه رستمی', role:'مدیر منابع انسانی', dept:'منابع انسانی'},
];
const byId = id => PEOPLE.find(p=>p.id===id);
const initials = name => name.trim().split(' ').slice(0,2).map(w=>w[0]).join('');

/* ======================= USERS & ROLES (access control) ======================= */
const APP_PAGES = [
  {id:'calendar', label:'تقویم'},
  {id:'persons', label:'اشخاص'},
  {id:'products', label:'محصولات'},
  {id:'sales', label:'فروش'},
  {id:'ads', label:'تبلیغات'},
  {id:'marketingLab', label:'بازاریابی (آزمایشی)'},
  {id:'customers', label:'کانال‌های بازاریابی'},
  {id:'customerReports', label:'گزارش بازاریابی و فروش'},
  {id:'meetings', label:'صورتجلسات'},
  {id:'myMeetingActions', label:'کارتابل من'},
  {id:'processes', label:'فرایندها'},
  {id:'okr', label:'اهداف'},
  {id:'meetingActionsAdmin', label:'تسک‌ها'},
  {id:'activities', label:'فرایندها'},
  {id:'users', label:'کاربران'},
  {id:'mktSettings', label:'کسب‌وکار'},
  {id:'feedbackAdmin', label:'نرم‌افزار'},
];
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
const ACTIVITY_TYPE_LABEL = { process:'فرایند', project:'پروژه' };
const FREQ_LABEL = { daily:'روزانه', weekly:'هفتگی', monthly:'ماهانه', once:'یک‌بار' };
const ACT_SCHEDULE_LABEL = { on:'در تاریخ', until:'تا تاریخ', from:'از تاریخ', daily:'روزانه', weekly:'هفتگی', monthly:'ماهیانه', yearly:'سالیانه', processStart:'شروع فرایند' };
const ACTIVITY_KIND_LABEL = { process:'فرایند', activity:'فعالیت' };
function calendarMonthLength(monthName){
  const idx = MONTHS.indexOf(monthName);
  if(idx<0) return 31;
  if(idx<6) return 31;
  if(idx<11) return 30;
  return 29;
}
function calYearsRange(ctx){
  if(ctx==='cubirth'){
    const cur = parseFa(CUR_YM.year);
    const out = [];
    for(let y=1320; y<=cur; y++) out.push(faDigits(y));
    return out;
  }
  return YEARS;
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
function calendarJump(ctx){
  const cs = calState(ctx);
  cs.month = document.getElementById('cal-month-select-'+ctx).value;
  cs.year = document.getElementById('cal-year-select-'+ctx).value;
  const dayVal = document.getElementById('cal-date-day-'+ctx).value;
  document.getElementById('cal-grid-'+ctx).innerHTML = renderCalendarGrid(ctx, cs.year, cs.month, dayVal);
}
function calendarNav(ctx, dir){
  const cs = calState(ctx);
  const years = calYearsRange(ctx);
  let idx = MONTHS.indexOf(cs.month);
  let yIdx = years.indexOf(cs.year);
  idx += dir;
  if(idx<0){ idx=11; yIdx--; }
  if(idx>11){ idx=0; yIdx++; }
  yIdx = Math.max(0, Math.min(years.length-1, yIdx));
  cs.month = MONTHS[idx]; cs.year = years[yIdx];
  document.getElementById('cal-month-select-'+ctx).value = cs.month;
  document.getElementById('cal-year-select-'+ctx).value = cs.year;
  const dayVal = document.getElementById('cal-date-day-'+ctx).value;
  document.getElementById('cal-grid-'+ctx).innerHTML = renderCalendarGrid(ctx, cs.year, cs.month, dayVal);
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
}
function toggleCalPopup(ctx){
  const el = document.getElementById('cal-popup-'+ctx);
  if(el) el.style.display = el.style.display==='none' ? 'block' : 'none';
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
        <select class="cal-nav-select" onchange="${monthOnchange}">${MONTHS.map(m=>`<option value="${m}" ${m===month?'selected':''}>${m}</option>`).join('')}</select>
        ${monthOnly ? '' : `<select class="cal-nav-select" onchange="${yearOnchange}">${yearsList.map(y=>`<option value="${y}" ${y===year?'selected':''}>${y}</option>`).join('')}</select>`}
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
function setRangeMode(prefix, mode){
  state[prefix+'RangeMode'] = mode;
  state[prefix+'RangePickStart'] = null;
  const today = getCurrentPersianYMD();
  if(mode==='year'){
    state[prefix+'DateFrom'] = {year:today.year, month:MONTHS[0], day:'۱'};
    state[prefix+'DateTo'] = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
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
const SCHED_TYPE_ORDER = ['on','until','range','daily','weekly','monthly','yearly'];
function scState(ctx){
  if(!state['sc_'+ctx]) state['sc_'+ctx] = {};
  return state['sc_'+ctx];
}
function scInit(ctx, current){
  if(state['sc_'+ctx+'Init']) return;
  state['sc_'+ctx+'Init'] = true;
  const today = getCurrentPersianYMD();
  const d = scState(ctx);
  d.type = (current && current.scheduleType) || 'on';
  d.year = (current && current.schYear) || today.year;
  d.month = (current && current.schMonth) || today.month;
  d.day = (current && current.schDay) || today.day;
  d.weekday = (current && current.weekday && WEEKDAYS_FA.includes(current.weekday)) ? current.weekday : WEEKDAYS_FA[0];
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
  d.type = type;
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
  const d = scState(ctx);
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
function scSetWeekday(ctx, w){ scState(ctx).weekday=w; render(); }
function scSetMonthDay(ctx, day){ scState(ctx).monthDay = fmtNum(day); render(); }
function scSetYearMonth(ctx, m){ scState(ctx).yearMonth = m; render(); }
function scSetYearDay(ctx, val){ scState(ctx).yearDay = fmtNum(parseFa(val||'0')); render(); }
function scSetTime(ctx, part, val){
  const d = scState(ctx);
  let [h,m] = (d.time||'').split(':');
  if(part==='h'){ h=val; if(h && !m) m='00'; if(!h) m=''; } else { m=val; if(!h) h='09'; }
  d.time = h ? `${h}:${m||'00'}` : '';
  render();
}
function scApply(ctx){ state['sc_'+ctx+'Open'] = false; render(); }
function scDraftLabel(ctx){
  const d = scState(ctx);
  const ts = d.time ? ` — ساعت ${faDigits(d.time)}` : '';
  if(d.type==='on') return `در ${fmtDateShort(d.day,d.month,d.year)}${ts}`;
  if(d.type==='until') return `تا ${fmtDateShort(d.day,d.month,d.year)}${ts}`;
  if(d.type==='from') return `از ${fmtDateShort(d.day,d.month,d.year)}${ts}`;
  if(d.type==='range') return `از ${fmtDateShort(d.day,d.month,d.year)} تا ${fmtDateShort(d.endDay,d.endMonth,d.endYear)}${ts}`;
  if(d.type==='daily') return `هر روز${ts}`;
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
function scPanelHtml(ctx){
  const d = scState(ctx);
  let sub = '';
  if(d.type==='on' || d.type==='until' || d.type==='from' || d.type==='range') sub = scMiniGridHtml(ctx);
  else if(d.type==='weekly') sub = `<div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${WEEKDAYS_FA.map(w=>`<button type="button" onclick="scSetWeekday('${ctx}','${w}')" title="${w}" style="padding:5px 1px;font-size:9px;font-weight:700;border:none;border-radius:6px;background:${d.weekday===w?'#000':'transparent'};color:${d.weekday===w?'#fff':'var(--ink-soft)'};cursor:pointer;font-family:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${w}</button>`).join('')}</div>`;
  else if(d.type==='monthly') sub = scMonthDayGridHtml(ctx);
  else if(d.type==='yearly') sub = scYearlyGridHtml(ctx);
  else if(d.type==='daily') sub = `<div class="de-hint" style="margin:0">این تسک هر روز تکرار می‌شود.</div>`;
  const [h,m] = (d.time||'').split(':');
  const timeRow = `<div style="border-top:1px solid var(--border);margin-top:10px;padding-top:10px;display:flex;align-items:center;gap:6px;direction:ltr;justify-content:center">
    <select style="font-family:inherit;font-size:12.5px;padding:6px 8px;border:1px solid var(--border-strong);border-radius:8px;background:#fff" onchange="scSetTime('${ctx}','h',this.value)"><option value="">--</option>${Array.from({length:24},(_,i)=>String(i).padStart(2,'0')).map(x=>`<option value="${x}" ${h===x?'selected':''}>${faDigits(x)}</option>`).join('')}</select>
    <span style="font-weight:700">:</span>
    <select style="font-family:inherit;font-size:12.5px;padding:6px 8px;border:1px solid var(--border-strong);border-radius:8px;background:#fff" ${h?'':'disabled'} onchange="scSetTime('${ctx}','m',this.value)">${Array.from({length:12},(_,i)=>String(i*5).padStart(2,'0')).map(x=>`<option value="${x}" ${m===x?'selected':''}>${faDigits(x)}</option>`).join('')}</select>
  </div>`;
  const typeBtn = k => `<button type="button" class="chip-filter ${d.type===k?'active':''}" style="flex:1;padding:6px 4px;font-size:10.5px" onclick="scSetType('${ctx}','${k}')">${SCHEDULE_TYPE_LABEL[k]}</button>`;
  return `<div class="row-menu-panel dt-datepop" data-btn-id="scbtn-${ctx}" style="visibility:hidden;width:280px;max-height:calc(100vh - 24px);overflow-y:auto" onclick="event.stopPropagation()">
    <div style="display:flex;gap:5px;margin-bottom:5px">${['on','until','range'].filter(scTypeAllowed(ctx)).map(typeBtn).join('')}</div>
    <div style="display:flex;gap:5px;margin-bottom:10px">${['daily','weekly','monthly','yearly'].filter(scTypeAllowed(ctx)).map(typeBtn).join('')}</div>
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
  else if(d.type==='monthly'){ out.monthDay=d.monthDay; }
  else if(d.type==='yearly'){ out.schMonth=d.yearMonth; out.schDay=d.yearDay; }
  if(d.type) out.schTime = d.time;
  return out;
}
function resetScheduleField(ctx){ delete state['sc_'+ctx]; delete state['sc_'+ctx+'Init']; delete state['sc_'+ctx+'Open']; }
function toggleSingleDateMenu(prefix){
  state[prefix+'DateMenuOpen'] = !state[prefix+'DateMenuOpen'];
  if(state[prefix+'DateMenuOpen']){
    const cs = calState(prefix+'-single');
    const anchor = state[prefix+'Date'] || getCurrentPersianYMD();
    cs.year = anchor.year; cs.month = anchor.month;
  }
  render();
}
function singleDateCalNav(prefix, dir){
  const cs = calState(prefix+'-single');
  let idx = MONTHS.indexOf(cs.month) + dir, yIdx = YEARS.indexOf(cs.year);
  if(idx<0){ idx=11; yIdx--; } if(idx>11){ idx=0; yIdx++; }
  yIdx = Math.max(0, Math.min(YEARS.length-1, yIdx));
  cs.month = MONTHS[idx]; cs.year = YEARS[yIdx];
  render();
}
function pickSingleDate(prefix, d){
  const cs = calState(prefix+'-single');
  state[prefix+'Date'] = {year:cs.year, month:cs.month, day:fmtNum(d)};
  state[prefix+'DateMenuOpen'] = false;
  render();
}
function singleDateCalendarHtml(prefix){
  const cs = calState(prefix+'-single');
  const year = cs.year, month = cs.month;
  const len = calendarMonthLength(month);
  const day1Weekday = persianDateWeekdayIndex(year, month, '۱');
  const selected = state[prefix+'Date'];
  const today = getCurrentPersianYMD();
  let cells = '';
  for(let i=0;i<day1Weekday;i++) cells += `<div></div>`;
  for(let d=1; d<=len; d++){
    const isSelected = selected && selected.year===year && selected.month===month && parseFa(selected.day)===d;
    const isToday = today.year===year && today.month===month && parseFa(today.day)===d;
    let style = `width:100%;aspect-ratio:1;border:none;background:${isSelected?'#000':'transparent'};color:${isSelected?'#fff':'#000'};border-radius:50%;font-size:13px;cursor:pointer;font-family:inherit;box-sizing:border-box`;
    if(isToday && !isSelected) style += `;box-shadow:inset 0 0 0 1.3px rgba(0,0,0,.3)`;
    cells += `<button type="button" onclick="pickSingleDate('${prefix}',${d})" style="${style}">${faDigits(d)}</button>`;
  }
  return `<div onclick="event.stopPropagation()">
    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
      <button type="button" onclick="singleDateCalNav('${prefix}',-1)" style="border:none;background:none;cursor:pointer;font-size:16px;color:#000">&lt;</button>
      <div style="font-weight:700;font-size:14px">${month}، ${year}</div>
      <button type="button" onclick="singleDateCalNav('${prefix}',1)" style="border:none;background:none;cursor:pointer;font-size:16px;color:#000">&gt;</button>
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px">
      ${WEEKDAY_LABELS_FA.map(w=>`<div style="text-align:center;font-size:9px;color:var(--ink-faint);font-weight:700;white-space:nowrap;overflow:hidden">${w}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${cells}</div>
  </div>`;
}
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
  let label = 'سال جاری';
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
  return `<div style="position:relative;display:inline-flex;align-items:center;gap:2px">
    <button type="button" id="${btnId}" class="${compact?'icon-only-btn':'pg-ctl'}" title="${compact?(opts.title||''):''}" style="${compact?`width:${hasValue?'auto':'24px'};height:24px;border-radius:${hasValue?'12px':'50%'};padding:${hasValue?'0 8px':'0'};gap:5px;font-size:11px`:''}" onclick="event.stopPropagation();toggleDateMenu('${prefix}')">
      <span style="display:inline-flex;width:${compact?14:15}px;height:${compact?14:15}px;flex:none">${ICO.calendar||''}</span>
      ${(!compact || hasValue)? `<span>${label}</span>` : ''}
    </button>
    ${hasValue? `<button type="button" title="پاک‌کردن تاریخ" onclick="event.stopPropagation();clearDateFilterDropdown('${prefix}')" style="width:18px;height:18px;border-radius:50%;border:none;background:transparent;color:var(--ink-faint);cursor:pointer;font-size:13px;line-height:1;display:flex;align-items:center;justify-content:center;flex:none;padding:0">×</button>` : ''}
    ${state[prefix+'DateMenuOpen'] ? `
    <div class="row-menu-panel dt-datepop" data-btn-id="${btnId}" style="visibility:hidden" onclick="event.stopPropagation()">
      ${opts.single ? '' : `<div class="cal-quick">
        <button type="button" class="cal-quick-btn ${mode==='year'?'active':''}" onclick="setRangeMode('${prefix}','year')">سال جاری</button>
        <button type="button" class="cal-quick-btn ${mode==='month'?'active':''}" onclick="setRangeMode('${prefix}','month')">ماه جاری</button>
      </div>`}
      ${rangeCalendarHtml(prefix)}
      ${opts.time ? calTimeRowHtml(prefix) : ''}
    </div>` : ''}
  </div>`;
}
function dateRangeFilterHtml(prefix, fromState, toState){
  const today = getCurrentPersianYMD();
  const fromY = fromState? fromState.year : today.year, fromM = fromState? fromState.month : today.month, fromD = fromState? fromState.day : '';
  const toY = toState? toState.year : today.year, toM = toState? toState.month : today.month, toD = toState? toState.day : '';
  return `<div style="display:flex;align-items:center;gap:6px">
    <span style="font-size:11.5px;color:var(--ink-faint)">از</span>
    ${calendarPopupHtml(prefix+'-from', fromY, fromM, fromD)}
    <span style="font-size:11.5px;color:var(--ink-faint)">تا</span>
    ${calendarPopupHtml(prefix+'-to', toY, toM, toD)}
    <button class="icon-only-btn" title="اعمال بازهٔ تاریخ" style="width:32px;height:32px" onclick="applyDateRangeFilter('${prefix}')">${ICO.checkmark}</button>
    ${(fromState||toState) ? `<button class="icon-only-btn" title="پاک‌کردن فیلتر تاریخ" style="width:32px;height:32px" onclick="clearDateRangeFilter('${prefix}')">×</button>` : ''}
  </div>`;
}
function applyDateRangeFilter(prefix){
  const fromDay = document.getElementById('cal-date-day-'+prefix+'-from').value;
  const fromMonth = document.getElementById('cal-date-month-'+prefix+'-from').value;
  const fromYear = document.getElementById('cal-date-year-'+prefix+'-from').value;
  const toDay = document.getElementById('cal-date-day-'+prefix+'-to').value;
  const toMonth = document.getElementById('cal-date-month-'+prefix+'-to').value;
  const toYear = document.getElementById('cal-date-year-'+prefix+'-to').value;
  state[prefix+'DateFrom'] = fromDay ? {year:fromYear,month:fromMonth,day:fromDay} : null;
  state[prefix+'DateTo'] = toDay ? {year:toYear,month:toMonth,day:toDay} : null;
  render();
}
function clearDateRangeFilter(prefix){
  state[prefix+'DateFrom'] = null;
  state[prefix+'DateTo'] = null;
  render();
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
  return `<div>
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
function calendarWidgetHtml(ctx, selYear, selMonth, selDay){
  const cs = calState(ctx);
  cs.year = selYear; cs.month = selMonth;
  const years = calYearsRange(ctx);
  return `
    <input type="hidden" id="cal-date-day-${ctx}" value="${fmtNum(parseFa(selDay||'0'))}"/>
    <input type="hidden" id="cal-date-month-${ctx}" value="${selMonth}"/>
    <input type="hidden" id="cal-date-year-${ctx}" value="${selYear}"/>
    <div style="border:1px solid rgba(0,0,0,.14);border-radius:6px;padding:8px;max-width:220px">
      <div style="display:flex;align-items:center;gap:4px;margin-bottom:6px">
        <button type="button" class="icon-only-btn" style="width:22px;height:22px;flex:none;font-size:11px" onclick="calendarNav('${ctx}',-1)">&lt;</button>
        <select id="cal-year-select-${ctx}" onchange="calendarJump('${ctx}')" style="flex:1;font-family:inherit;font-size:11px;padding:3px;min-width:0">${years.map(y=>`<option ${selYear===y?'selected':''}>${y}</option>`).join('')}</select>
        <select id="cal-month-select-${ctx}" onchange="calendarJump('${ctx}')" style="flex:1;font-family:inherit;font-size:11px;padding:3px;min-width:0">${MONTHS.map(m=>`<option ${selMonth===m?'selected':''}>${m}</option>`).join('')}</select>
        <button type="button" class="icon-only-btn" style="width:22px;height:22px;flex:none;font-size:11px" onclick="calendarNav('${ctx}',1)">&gt;</button>
      </div>
      <div id="cal-grid-${ctx}">${renderCalendarGrid(ctx, selYear, selMonth, selDay)}</div>
    </div>`;
}
function timePickerHtml(idPrefix, value){
  const parts = (value||'').split(':');
  const h = parts[0]||'', m = parts[1]||'';
  const hours = []; for(let i=0;i<24;i++) hours.push(String(i).padStart(2,'0'));
  const mins = ['00','15','30','45'];
  return `<div style="display:flex;gap:4px;align-items:center;flex:1">
    <select id="${idPrefix}-m" onchange="updateTimeDisplay('${idPrefix}')" style="flex:1;font-family:inherit;font-size:12.5px;padding:6px;text-align:left;direction:ltr">
      <option value="">—</option>
      ${mins.map(mm=>`<option value="${mm}" ${m===mm?'selected':''}>${faDigits(mm)}</option>`).join('')}
    </select>
    <span>:</span>
    <select id="${idPrefix}-h" onchange="updateTimeDisplay('${idPrefix}')" style="flex:1;font-family:inherit;font-size:12.5px;padding:6px;text-align:left;direction:ltr">
      <option value="">—</option>
      ${hours.map(hh=>`<option value="${hh}" ${h===hh?'selected':''}>${faDigits(hh)}</option>`).join('')}
    </select>
  </div>`;
}
function updateTimeDisplay(idPrefix){
  const t = readTimePicker(idPrefix);
  const disp = document.getElementById('time-display-'+idPrefix);
  if(disp) disp.textContent = t ? faDigits(t) : '—:—';
}
function toggleTimePopup(idPrefix){
  const el = document.getElementById('time-popup-'+idPrefix);
  if(el) el.style.display = el.style.display==='none' ? 'flex' : 'none';
}
/* فیلد ساعت با ردیف ساعت تقویم مرجع؛ مقدار در ورودی‌های مخفی {id}-h و {id}-m خوانده می‌شود (readTimePicker) */
function timePopupHtml(idPrefix, value){
  TIME_FIELD_IDS.add(idPrefix);
  const prefix = 'tp_'+idPrefix.replace(/[^A-Za-z0-9_]/g,'_');
  if(state['tp_'+idPrefix+'Init']!==true){ state[prefix+'Time'] = value || ''; state['tp_'+idPrefix+'Init'] = true; }
  const t = state[prefix+'Time'] || '';
  const [h,m] = t.split(':');
  CAL_OPTS[prefix] = { onPick:()=>{} };
  return `<div style="position:relative;display:inline-block">
    <input type="hidden" id="${idPrefix}-h" value="${h||''}"/><input type="hidden" id="${idPrefix}-m" value="${m||''}"/>
    <button type="button" class="pg-ctl" style="border:1px solid var(--border) !important" onclick="event.stopPropagation();toggleTimeMenu('${prefix}')">${ICO.clock||''}<span>${t? faDigits(t) : '—:—'}</span></button>
    ${state[prefix+'DateMenuOpen'] ? `<div style="position:absolute;top:calc(100% + 6px);right:0;z-index:100;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:4px 12px 12px;width:200px" onclick="event.stopPropagation()">${calTimeRowHtml(prefix)}</div>` : ''}
  </div>`;
}
function toggleTimeMenu(prefix){ state[prefix+'DateMenuOpen'] = !state[prefix+'DateMenuOpen']; render(); }
function readTimePicker(idPrefix){
  const h = document.getElementById(idPrefix+'-h').value;
  const m = document.getElementById(idPrefix+'-m').value;
  return (h && m) ? `${h}:${m}` : '';
}
const LEVEL_LABEL = { staff:'کارمند', manager:'مدیر اجرایی', ceo:'مدیرعامل' };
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
let PURCHASES = [];
let MKT_ADS = [];
function mktChannelName(id){ const c = MKT_CHANNELS.find(x=>x.id===Number(id)); return c? c.name : '—'; }
function channelStatFor(channelId, year, month){
  return CHANNEL_STATS.find(s=> s.channelId===String(channelId) && s.year===year && s.month===month) || {visitors:0, leads:0};
}

/* ======================= MEETINGS (صورتجلسات) ======================= */
const SCHEDULE_TYPE_LABEL = { on:'در تاریخ', until:'تا تاریخ', range:'در بازه', daily:'روزانه', weekly:'هفتگی', monthly:'ماهانه', yearly:'سالیانه' };
const SCHEDULE_TYPE_LABEL_LEGACY = { from:'از تاریخ' };
/* زمان‌بندی مجاز تسک‌ها (هفتگی ندارد) */
const TASK_SCHEDULE_TYPES = ['on','until','range','daily','monthly','yearly'];
const ACTION_STATUS_LABEL = { pending:'انجام‌نشده', in_progress:'در حال انجام', done:'انجام‌شده' };
const ACTION_STATUS_COLOR = { pending:'gray', in_progress:'amber', done:'green' };
/* وضعیت استاندارد همه‌جا فقط سه حالت است: انجام‌نشده / در حال انجام / انجام‌شده (تسک، اجرای فرایند، هدف، تأمین، …)
   مقدارهای قدیمی (cancelled, on_track, achieved, stopped, …) هنگام نمایش به همین سه نگاشت می‌شوند. */
function status3(s){ return (s==='done' || s==='achieved') ? 'done' : (s==='in_progress' || s==='on_track') ? 'in_progress' : 'pending'; }
function statusBadge3(s){ return actionStatusBadge(status3(s)); }
function statusSelectHtml(current, onchange, attrs){
  const cur = status3(current);
  return `<select class="pg-ctl sf-status" ${attrs||''} onchange="${onchange}">${Object.entries(ACTION_STATUS_LABEL).map(([k,l])=>`<option value="${k}" ${cur===k?'selected':''}>${l}</option>`).join('')}</select>`;
}
const WEEKDAYS_FA = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
let MEETINGS = [];
let MEETING_ACTIONS = [];
function fmtDate(day, month, year){ return `${faDigits(day)}-${month}-${year}`; }
function fmtDateShort(day, month, year){
  const idx = MONTHS.indexOf(month);
  const monthNum = idx>=0 ? idx+1 : month;
  return `${year}/${faDigits(monthNum)}/${faDigits(day)}`;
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
function persianDateWeekdayIndex(year, month, day){
  try{
    const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric', month:'long', day:'numeric'});
    const targetY = parseFa(year), targetM = MONTHS.indexOf(month), targetD = parseFa(day);
    const today = new Date();
    for(let offset=-800; offset<=800; offset++){
      const d = new Date(today);
      d.setDate(d.getDate()+offset);
      const parts = fmt.formatToParts(d);
      const y = parseFa((parts.find(p=>p.type==='year')||{}).value||'');
      const monthRaw = (parts.find(p=>p.type==='month')||{}).value||'';
      const m = MONTHS.findIndex(mo=>monthRaw.indexOf(mo)!==-1);
      const dd = parseFa((parts.find(p=>p.type==='day')||{}).value||'');
      if(y===targetY && m===targetM && dd===targetD){
        const jsDay = d.getDay(); // 0=Sun...6=Sat
        return (jsDay+1)%7; // Sat->0, Sun->1, Mon->2 ... Fri->6
      }
    }
  }catch(e){}
  return 0;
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
    case 'daily': return true;
    case 'weekly': return a.weekday === WEEKDAYS_FA[persianDateWeekdayIndex(year,month,day)];
    case 'monthly': return a.monthDay? parseFa(a.monthDay)===parseFa(day) : false;
    case 'yearly': return a.schMonth===month && parseFa(a.schDay)===parseFa(day);
    default: return false;
  }
}
/* دامنهٔ تسک‌ها: «mine» = تسک‌های من، «all» = تسک‌های همه، یا شناسهٔ یک کاربر = تسک‌های همان کاربر (لیست و تقویم مشترک) */
function canSeeAllTasks(){ return can('meetingActionsAdmin','viewall'); }
function currentTaskScope(){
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
  return a.ownerId===String(scope);
}
function taskScopeSelectHtml(id){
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
  if(a.scheduleType==='daily') return true;
  if(a.scheduleType==='yearly') return a.schMonth===today.month && parseFa(a.schDay)===parseFa(today.day);
  return false;
}
function actionMatchesPeriod(a, year, month){
  if(a.scheduleType==='range'){
    const e = taskRangeEnd(a);
    if(!e) return a.schYear===year && a.schMonth===month;
    return compareYMD(year,month,'۱', a.schYear,a.schMonth,'۱') >= 0 && compareYMD(year,month,'۱', e.year,e.month,'۱') <= 0;
  }
  if(['on','until','from'].includes(a.scheduleType)) return a.schYear===year && a.schMonth===month;
  return true;
}
function actionStatusBadge(s){
  const color = ACTION_STATUS_COLOR[s] || 'gray';
  const isOrange = s==='in_progress';
  return `<span class="status ${color}" style="${isOrange?'color:var(--orange) !important':''}"><span class="dot" style="${isOrange?'background:var(--orange) !important':''}"></span>${ACTION_STATUS_LABEL[s]||s}</span>`;
}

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
function companyProgress(){
  const ps = OBJECTIVES.map(objProgress);
  return Math.round(ps.reduce((a,b)=>a+b,0)/ps.length);
}
const STATUS_LABEL = {green:'در مسیر', amber:'در معرض ریسک', red:'خارج از مسیر', blue:'تکمیل‌شده', gray:'شروع‌نشده'};
function statusPill(s, extra){
  return `<span class="status ${s}"><span class="dot"></span>${STATUS_LABEL[s]}${extra?': '+extra:''}</span>`;
}
function progressBar(p, status){
  const color = {green:'var(--green)',amber:'var(--amber)',red:'var(--red)',blue:'var(--blue)',gray:'var(--gray-dot)'}[status];
  return `<div class="prog-wrap"><div class="prog-bar"><div class="prog-fill" style="width:${p}%;background:${color}"></div></div><span class="num" style="font-weight:700;font-size:12.5px;min-width:30px">${p}٪</span></div>`;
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
function progressStatusFor(p){ return p>=100?'green':(p>=40?'amber':'red'); }
function ownerChip(pid){
  const p = byId(pid);
  return `<span class="owner"><span class="avatar">${initials(p.name)}</span>${p.name}</span>`;
}
function sparkline(hist, target, higherBetter, w=180,h=44){
  const max = Math.max(...hist, target), min = Math.min(...hist, target);
  const range = (max-min)||1;
  const pts = hist.map((v,i)=> [ (i/(hist.length-1))*w, h - ((v-min)/range)*h ]);
  const path = pts.map((p,i)=> (i===0?'M':'L')+p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ');
  const ty = h - ((target-min)/range)*h;
  return `<svg class="sparkline" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <line x1="0" y1="${ty.toFixed(1)}" x2="${w}" y2="${ty.toFixed(1)}" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="3,3"/>
    <path d="${path}" fill="none" stroke="var(--ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${pts[pts.length-1][0]}" cy="${pts[pts.length-1][1]}" r="3.2" fill="var(--ink)"/>
  </svg>`;
}
function healthRing(p, size=128){
  const r = (size-14)/2, c = 2*Math.PI*r;
  const color = p>=70?'var(--green)':p>=45?'var(--amber)':'var(--red)';
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="var(--gray-bg)" stroke-width="8"/>
    <circle cx="${size/2}" cy="${size/2}" r="${r}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p/100)}" transform="rotate(-90 ${size/2} ${size/2})"/>
  </svg>`;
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
/* ======================= API (backend at api.php) ======================= */
const API_BASE = 'api.php';
/* ارقام: تاریخ، تلفن و کد ملی همیشه با ارقام انگلیسی ذخیره می‌شوند و در نرم‌افزار فارسی نمایش داده می‌شوند.
   ارسال: کلیدهای تاریخ/تلفن/کد ملیِ سطح اول بدنه → انگلیسی.  دریافت: ستون‌های تاریخ → فارسی (کلید داخلی تقویم)، تلفن و کد ملی → انگلیسی. */
function toLatinDigits(s){ return String(s===null||s===undefined?'':s).replace(/[۰-۹]/g, d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }
function faDigitsInput(el){
  const a = el.selectionStart, b = el.selectionEnd, v = faDigits(String(el.value).replace(/[٠-٩]/g, d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if(v!==el.value){ el.value = v; try{ el.setSelectionRange(a, b); }catch(e){} }
}
const DIGIT_OUT_KEY = /^(year|day|date|phone|nationalId|monthDay|yearTo|dayTo|[a-z]+(Year|Day)(To)?)$/;
const DIGIT_IN_FA_KEY = /(^|_)(year|day)(_to)?$|^log_date$|^month_day$/;
const DIGIT_IN_EN_KEY = /^(phone|national_id)$/;
function normTopLevel(v, conv){
  if(Array.isArray(v)) return v.map(x=> (x && typeof x==='object' && !Array.isArray(x)) ? normTopLevel(x, conv) : x);
  if(!v || typeof v!=='object') return v;
  const o = {};
  for(const k in v){ const x = v[k]; o[k] = typeof x==='string' ? conv(k, x) : x; }
  return o;
}
const digitsOut = body => normTopLevel(body, (k,x)=> DIGIT_OUT_KEY.test(k) ? toLatinDigits(x) : x);
const digitsIn = data => normTopLevel(data, (k,x)=> DIGIT_IN_FA_KEY.test(k) ? faDigits(toLatinDigits(x)) : DIGIT_IN_EN_KEY.test(k) ? toLatinDigits(x) : x);
async function api(action, opts={}) {
  const { method='GET' } = opts;
  const body = opts.body!==undefined ? digitsOut(opts.body) : undefined;
  const fetchOpts = { method, credentials:'include', headers:{} };
  if (body !== undefined) { fetchOpts.headers['Content-Type']='application/json'; fetchOpts.body = JSON.stringify(body); }
  let res;
  try { res = await fetch(API_BASE + '?action=' + action, fetchOpts); }
  catch(e){ throw new Error('اتصال به سرور برقرار نشد'); }
  let data = null;
  try { data = await res.json(); } catch(e) {}
  if (res.status === 401 && action !== 'login' && action !== 'me') {
    handleSessionExpired();
    throw new Error('نشست شما پایان یافته است');
  }
  if (!res.ok) throw new Error((data && data.error) || ('خطای سرور ('+res.status+')'));
  return digitsIn(data);
}
function handleSessionExpired(){
  if(!state.authUser) return;
  state.authUser = null;
  state.loginError = 'نشست شما پایان یافته — لطفاً دوباره وارد شوید';
  render();
}
const YEAR_INT = {'۱۴۰۲':1402,'۱۴۰۳':1403,'۱۴۰۴':1404,'۱۴۰۵':1405};
const YEAR_FA = {1402:'۱۴۰۲',1403:'۱۴۰۳',1404:'۱۴۰۴',1405:'۱۴۰۵'};
async function loadChannelDataFromServer(){
  try{
    const rows = await api('channel_data_get');
    CHANNELS.forEach(ch=> YEARS.forEach(y=> CHANNEL_DATA[ch][y] = emptyChannelYear()));
    rows.forEach(r=>{
      const ch = r.channel, yFa = YEAR_FA[r.year], m = MONTHS[r.month-1];
      if(!ch || !yFa || !m || !CHANNEL_DATA[ch]) return;
      CHANNEL_DATA[ch][yFa][m] = { visitors:+r.visitors||0, adSpend:+r.ad_spend||0, leads:+r.leads||0, salesCount:+r.sales_count||0, salesAmount:+r.sales_amount||0 };
    });
  }catch(e){ showToast('خطا در دریافت اطلاعات از سرور'); }
}
async function saveFunnelData(){
  const rows = [];
  CHANNELS.forEach(ch=> YEARS.forEach(y=> MONTHS.forEach((m,i)=>{
    const d = CHANNEL_DATA[ch][y][m];
    if(d.visitors||d.leads||d.salesCount||d.salesAmount||d.adSpend){
      rows.push({channel:ch, year:YEAR_INT[y], month:i+1, ad_spend:d.adSpend, visitors:d.visitors, leads:d.leads, sales_count:d.salesCount, sales_amount:d.salesAmount});
    }
  })));
  await api('channel_data_save', {method:'POST', body: rows});
}
async function loadUsersAndRoles(){
  try{
    const [users, roles] = await Promise.all([api('users_list'), api('roles_list')]);
    APP_USERS = users.map(u=>({id:String(u.id), fullName:u.full_name, username:u.username, roleId:u.role_id, active: !!Number(u.active), password:'••••••••', department:u.department||'', level:u.level||'staff'}));
    ROLES = roles.map(r=>({id:r.id, name:r.name, permissions:r.permissions||{}}));
  }catch(e){ showToast('خطا در دریافت کاربران/نقش‌ها'); }
}
let PROTOCOLS = [];
let CHECKLISTS = [];
let CUSTOM_FORMS = [];
let APP_FORM_EXTRA = {};
const FORM_VALUES = {};
let FORM_LINKS = {};
async function loadActivities(){
  try{
    const [rows, protoRows, chkRows, linkRows, cfRows, xfRows] = await Promise.all([api('activities_list'), api('protocols_list'), api('checklists_list').catch(()=>[]), api('form_links_list').catch(()=>[]), api('custom_forms_list').catch(()=>[]), api('app_form_fields_list').catch(()=>[])]);
    APP_FORM_EXTRA = {}; (xfRows||[]).forEach(r=>{ try{ const v = JSON.parse(r.fields||'[]'); if(Array.isArray(v)) APP_FORM_EXTRA[r.form_key] = v; }catch(e){} });
    CUSTOM_FORMS = (cfRows||[]).map(f=>{ let fields=[]; try{ const v = JSON.parse(f.fields||'[]'); if(Array.isArray(v)) fields = v; }catch(e){} return { id:String(f.id), title:f.title||'', fields }; });
    ACTIVITIES = rows.map(a=>({
      id:a.id, parentId:a.parent_id||null, type:a.type||'activity', runMode:a.run_mode||'staged', execMode:a.exec_mode||'parallel', department:a.department, title:a.title, purpose:a.purpose||'',
      scheduleType:a.schedule_type||'', schYear:a.sch_year||'', schMonth:a.sch_month||'', schDay:a.sch_day||'',
      weekday:a.weekday||'', monthDay:a.month_day||'', timeFrom:a.time_from||'', timeTo:a.time_to||'',
      processStartCondition:a.process_start_condition||'',
      ownerRoleId:a.owner_role_id||'', protocol:a.protocol||'', protocolId: a.protocol_id? String(a.protocol_id) : '', kpi:a.kpi||'', active: !!Number(a.active),
      stepOrder: a.step_order!==null && a.step_order!==undefined? +a.step_order : null, checklist:a.checklist||'', formFields:a.form_fields||'',
      checklistId: a.checklist_id? String(a.checklist_id) : '', systemKey: a.system_key||'', formId: a.form_id? String(a.form_id) : '',
    }));
    PROTOCOLS = protoRows.map(p=>({ id:String(p.id), title:p.title||'', body:p.body||'' }));
    CHECKLISTS = (chkRows||[]).map(c=>{ let items=[]; try{ const v = JSON.parse(c.items||'[]'); if(Array.isArray(v)) items = v; }catch(e){} return { id:String(c.id), title:c.title||'', items }; });
    FORM_LINKS = {}; (linkRows||[]).forEach(l=>{ FORM_LINKS[l.form_key] = { protocol: l.protocol_id? String(l.protocol_id) : '', checklist: l.checklist_id? String(l.checklist_id) : '' }; });
  }catch(e){ showToast('خطا در دریافت فعالیت‌ها'); }
}
async function saveActivityApi(body){ return api('activities_save', {method:'POST', body}); }
async function deleteActivityApi(id){ return api('activities_delete', {method:'POST', body:{id}}); }
function protocolById(id){ return id? PROTOCOLS.find(p=>p.id===String(id)) : null; }
function activityProtocol(a){
  if(!a) return '';
  if(a.protocolId){ const p = protocolById(a.protocolId); if(p) return p.body; }
  return a.protocol||'';
}
/* ---- فرم‌های نرم‌افزار: هر پروتکل بانک می‌تواند به یک فرم وصل شود و در همان فرم به‌صورت «راهنمای انجام» (؟) بیاید ---- */
const APP_FORMS = [
  { key:'task', label:'ثبت تسک', section:'تسک‌ها' },
  { key:'meeting', label:'ثبت جلسه', section:'جلسات' },
  { key:'objective', label:'ثبت هدف', section:'اهداف' },
  { key:'kr', label:'ثبت KR', section:'اهداف' },
  { key:'brandItem', label:'ثبت برندبوک', section:'برندینگ' },
  { key:'segment', label:'ثبت بخش مشتریان', section:'برندینگ' },
  { key:'segmentGroup', label:'ثبت گروه بخش‌ها', section:'برندینگ' },
  { key:'ad', label:'ثبت تبلیغ', section:'بازاریابی' },
  { key:'mkLead', label:'ثبت فرصت', section:'بازاریابی' },
  { key:'customer', label:'ثبت مشتری', section:'فروش' },
  { key:'sale', label:'ثبت فروش', section:'فروش' },
  { key:'product', label:'ثبت محصول', section:'فروش' },
  { key:'category', label:'ثبت دسته‌بندی محصول', section:'فروش' },
  { key:'protocol', label:'ثبت پروتکل', section:'فرایندها' },
  { key:'feedback', label:'ثبت پیشنهاد بهبود', section:'نرم‌افزار' },
  { key:'role', label:'ثبت نقش', section:'تنظیمات' },
  { key:'user', label:'ثبت کاربر', section:'تنظیمات' },
  { key:'unit', label:'ثبت واحد', section:'تنظیمات' },
  { key:'channel', label:'ثبت کانال', section:'تنظیمات' },
  { key:'adType', label:'ثبت روش تبلیغ', section:'تنظیمات' },
];
/* فرم‌های ساخته‌شده در خود فرایندها (فرم اجرای هر فرایند/فعالیتی که فیلد دارد) */
function allForms(){
  return [...APP_FORMS.map(f=>({...f, kind:'app'})),
    ...CUSTOM_FORMS.map(f=>({ key:'cf:'+f.id, label:f.title, section:'فرایندها', kind:'custom', formId:f.id }))];
}
function formActivities(formId){ return ACTIVITIES.filter(a=>a.formId===String(formId)); }
/* فیلدهای ثابت فرم‌های خود نرم‌افزار (فقط نمایش؛ فیلد اضافه از تب فرم‌ها قابل افزودن است) */
const APP_FORM_FIXED = {
  task:['عنوان تسک','شرح تسک','مسئول','زمان انجام'], meeting:['عنوان جلسه','تاریخ جلسه','واحد','حاضرین','خلاصهٔ جلسه'],
  objective:['واحد','هدف','اعداد هدف','تاریخ','وضعیت هدف'], kr:['عنوان KR','مسئول','اعداد KR','بازهٔ زمانی'],
  brandItem:['عنوان','شرح'], segment:['گروه','نام بخش','دغدغه‌ها و نیازها','ارزش پیشنهادی'], segmentGroup:['نام گروه'],
  sourcing:['محصول','بخش هدف','تصمیم این دوره','میزان تغییر','دلیل','تاریخ تصمیم'],
  ad:['تاریخ تبلیغ','عنوان تبلیغ','کانال بازاریابی','کمپین','روش تبلیغ','ورودی','نوع ورودی','خروجی','نوع خروجی','هزینه','توضیحات'],
  mkLead:['شخص','محصول مورد علاقه','مسئول پیگیری','سوابق (یادداشت‌ها و تعامل‌ها)'],
  customer:['نام و نام‌خانوادگی','شماره تماس','شهر','آدرس','کد ملی','شغل','تاریخ آشنایی','تاریخ تولد','شیوه آشنایی','خصوصیات فردی'],
  sale:['تاریخ فروش','مشتری','کارشناس','محصولات','دلیل انتخاب محصول','دلیل انتخاب ما'], product:['کد محصول','دسته‌بندی','عنوان محصول','قیمت ($)','قیمت (IRR)'],
  category:['عنوان'], protocol:['عنوان پروتکل','متن پروتکل'], feedback:['عنوان','شرح'], role:['نام نقش'], user:['نام کامل','نام کاربری','رمز عبور','نقش','واحد','وضعیت'],
  unit:['عنوان'], channel:['عنوان','کانال جذب'], adType:['عنوان'],
};
function formByKey(key){ return allForms().find(f=>f.key===key) || null; }
function formProtocols(key){ if(!key) return []; const p = protocolById(targetLinkId(normTarget({type:'form', key}), 'protocol')); return p? [p] : []; }
function openFormGuide(key){ state.formGuideKey = key; render(); }
function closeFormGuide(){ state.formGuideKey = null; render(); }
function formGuideBtnHtml(key){
  if(!formProtocols(key).length) return '';
  return `<button type="button" class="icon-only-btn" title="راهنمای انجام" style="width:26px;height:26px;border-radius:50%;flex:none" onclick="event.stopPropagation();openFormGuide('${key}')">${ICO.protocol}</button>`;
}
/* ======================= فرم استاندارد =======================
   تنها سازندهٔ فرم‌های ثبت/ویرایش نرم‌افزار — هر فرم جدید فقط با همین تابع ساخته شود تا هر تغییری در ظاهر، همه‌جا اعمال شود.
   o = { entity:'فروش', isEdit, name:'نام رکورد (حالت ویرایش)', formKey:'sale' (برای آیکون پروتکل/چک‌لیست),
         body:'…فیلدها…', onSave:'saveX()', onClose:'closeX' (نام تابع), onDelete:'deleteX(1)' (اختیاری، فقط ویرایش),
         tools:'آیکون‌های اضافهٔ سربرگ', width:480, after:'مودال‌های تو در تو', saveLabel, readOnly, z,
         onPrint / onPdf: جایگزین پنجرهٔ چاپ عمومی برای فرم‌هایی که قالب چاپ اختصاصی دارند (مثل فاکتور فروش) } */
const ENTITY_ICON = { protocol:()=>ICO.protocol, checklist:()=>ICO.checklist, form:()=>ICO.form, activity:()=>ICO.activity };
/* فرم چک‌لیست ندارد؛ چک‌لیست فقط به فعالیت وصل می‌شود */
function formChecklists(key){ return []; }
function stdFormTitle(o){ return o.isEdit ? `${o.entity}${o.name? ` — ${String(o.name).replace(/</g,'&lt;')}` : ''}` : `ثبت ${o.entity}`; }
/* ویرایش = ذخیرهٔ خودکار: در حالت ویرایش دکمهٔ ذخیره نیست؛ اگر چیزی تغییر کرده باشد، هنگام بستن (✕، کلیک بیرون، Esc) ذخیره می‌شود.
   فقط فرم‌هایی که دکمهٔ «اقدام» دارند (saveLabel، مثل «محاسبه» یا «ثبت فروش») دکمه را نگه می‌دارند.
   فرم‌هایی که بعد از ذخیره باز می‌مانند (stayOpen) باید در صورت موفقیت true برگردانند. */
const SF_REG = {}, SF_DIRTY = {};
let SF_OPEN = [];
function stdFormAutoSave(o){ return !!(o.isEdit && o.onSave && !o.readOnly && !o.saveLabel); }
/* سربرگ استاندارد:
   ردیف ۱: عنوان (می‌شکند، حذف نمی‌شود) + وضعیت مینیمال دقیقاً کنار عنوان · (ذخیره فقط در ثبت جدید) · بستن
   ردیف ۲ (همه از راست): پروتکل · چک‌لیست · (links دیگر) · PDF · چاپ · ویرایش · حذف · ابزارهای اضافه
   o.status = { value, onchange }  ·  o.onEdit = 'code'  ·  o.noPrint = true برای پنجره‌های کمکی */
function stdFormHtml(o){
  const key = o.onClose;
  const auto = stdFormAutoSave(o);
  const title = stdFormTitle(o);
  const canPrint = !o.noPrint && (o.isEdit || o.readOnly);
  SF_REG[key] = { onSave:o.onSave, onClose:o.onClose, auto, stayOpen:!!o.stayOpen, title:title.replace(/<[^>]*>/g,''), printKey: 'form:'+(o.formKey||key) };
  const close = `stdFormClose('${key}')`;
  const hasProto = o.formKey && formProtocols(o.formKey).length;
  const hasChk = o.formKey && formChecklists(o.formKey).length;
  const width = o.width ? `width:${o.width}px;` : '';
  const row2 = [
    hasProto? `<button type="button" class="sf-ico" title="پروتکل" onclick="openFormGuide('${o.formKey}')">${ICO.protocol}</button>` : '',
    hasChk? `<button type="button" class="sf-ico" title="چک‌لیست" onclick="openFormChecklist('${o.formKey}')">${ICO.checklist}</button>` : '',
    o.links||'',
    canPrint? `<button type="button" class="sf-ico" title="دانلود PDF" onclick="${o.onPdf || `openPrintDialog('form','${key}','pdf')`}">${ICO.pdf}</button>` : '',
    canPrint? `<button type="button" class="sf-ico" title="چاپ" onclick="${o.onPrint || `openPrintDialog('form','${key}','print')`}">${ICO.print}</button>` : '',
    o.onEdit? `<button type="button" class="sf-ico" title="ویرایش" onclick="${o.onEdit}">${ICO.edit}</button>` : '',
    o.isEdit && o.onDelete? `<button type="button" class="sf-ico sf-del" title="حذف" onclick="${o.onDelete}">${ICO.trash}</button>` : '',
    o.tools||'',
  ].join('').trim();
  const showSave = !o.readOnly && o.onSave && !auto;
  /* فیلدهای اضافهٔ فرم‌های نرم‌افزار (از تب فرم‌ها) خودکار پایین فرم می‌آیند؛ مقدارها در حالت ویرایش با بستن فرم ذخیره می‌شوند */
  const xfFields = o.formKey ? (APP_FORM_EXTRA[o.formKey]||[]) : [];
  let extraHtml = '';
  if(xfFields.length){
    if(o.isEdit && o.recordId!==undefined && o.recordId!==null && o.recordId!==''){
      const ref = xfRef(o.formKey, String(o.recordId));
      SF_REG[key].xfRef = ref;
      extraHtml = `<div class="sf-extra">${xfFields.map(f=>fieldHtml('xf', ref, f, XF_BUF[ref].values[f.id], false)).join('')}</div>`;
    } else extraHtml = `<div class="de-hint sf-extra">فیلدهای اضافهٔ این فرم پس از ثبت، در حالت ویرایش قابل تکمیل‌اند.</div>`;
  }
  const status = o.status ? `<select class="sf-status-pill st-${status3(o.status.value)}" onchange="${o.status.onchange}">${Object.entries(ACTION_STATUS_LABEL).map(([k,l])=>`<option value="${k}" ${status3(o.status.value)===k?'selected':''}>${l}</option>`).join('')}</select>` : '';
  return `<div class="modal-bg" ${o.z?`style="z-index:${o.z}"`:''} onclick="if(event.target===this)${close}">
    <div class="modal tf-clean sf" data-sf="${key}" style="${width}max-width:94vw" onclick="event.stopPropagation()">
      <div class="sf-head">
        <div class="sf-row1">
          <div class="sf-titlewrap"><span class="sf-title">${title}</span>${status}</div>
          ${showSave? `<button type="button" class="btn sf-save" onclick="${o.onSave}">${o.saveLabel||'ثبت'}</button>` : ''}
          <button type="button" class="sf-close" title="${auto?'بستن (تغییرات خودکار ذخیره می‌شود)':'بستن'}" onclick="${close}">${ICO.close}</button>
        </div>
        ${row2 ? `<div class="sf-row2">${row2}</div>` : ''}
      </div>
      <div class="sf-body">${o.body}${extraHtml}</div>
    </div>
    ${o.after||''}
  </div>`;
}

/* ======================= چاپ و PDF استاندارد (فرم‌ها و جدول‌ها) =======================
   یک پنجرهٔ مشترک: همهٔ فیلدهای فرم (یا ستون‌های جدول) با کلید روشن/خاموش؛ انتخاب‌ها برای خودِ فرم/جدول
   (نه برای هر کاربر) در دیتابیس ذخیره می‌شود. فیلدهای فرم خودکار از روی خودِ فرمِ باز خوانده می‌شوند. */
function printCfgKey(k){ return 'print:'+k; }
function printHidden(k){ const c = TABLE_SETTINGS[printCfgKey(k)]; return (c && Array.isArray(c.hidden)) ? c.hidden : []; }
function formPrintFields(sfKey){
  const root = document.querySelector(`.sf[data-sf="${sfKey}"] .sf-body`);
  if(!root) return [];
  const out = [], seen = {};
  const txt = el => (el.textContent||'').replace(/\s+/g,' ').trim();
  const valueOf = box => {
    const opts = [...box.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox],input[type=radio]'));
    if(opts.length) return opts.filter(l=>l.querySelector('input').checked).map(txt).join('، ') || '—';
    const parts = [];
    box.querySelectorAll('input:not([type=hidden]):not([type=file]):not([type=checkbox]), select, textarea, [contenteditable="true"], .tf-static, .pg-ctl').forEach(el=>{
      if(el.closest('.row-menu-panel')) return;
      if(el.tagName==='SELECT'){ const o = el.options[el.selectedIndex]; if(o && o.value!=='' && !o.value.startsWith('__')) parts.push(o.text); }
      else if(el.tagName==='INPUT' || el.tagName==='TEXTAREA'){ if(el.value) parts.push(el.value); }
      else if(el.isContentEditable){ if(txt(el)) parts.push(el.innerHTML); }
      else { const t = txt(el); if(t) parts.push(t); }
    });
    box.querySelectorAll('input[type=checkbox]').forEach(el=>{ if(!el.closest('label')) parts.push(el.checked? 'بله' : 'خیر'); });
    return parts.join(' — ') || '—';
  };
  root.querySelectorAll('.field, [data-print]').forEach(field=>{
    if(field.parentElement.closest('[data-print]')) return;
    if(field.hasAttribute('data-print')){ out.push({ label:field.getAttribute('data-print'), value:field.innerHTML, html:true }); return; }
    const labels = [...field.querySelectorAll('label')].filter(l=>!l.querySelector('input') && l.closest('.field')===field);
    if(!labels.length) return;
    const groups = labels.length>1 ? labels.map(l=>({ label:txt(l), box:l.parentElement })) : [{ label:txt(labels[0]), box:field }];
    groups.forEach(g=>{ if(!g.label) return; out.push({ label:g.label, value:valueOf(g.box) }); });
  });
  return out.map(f=>{ const n = (seen[f.label] = (seen[f.label]||0)+1); return {...f, key: n>1? `${f.label}#${n}` : f.label, shown: n>1? `${f.label} (${fmtNum(n)})` : f.label}; });
}
function tablePrintCols(key){ return (DT_COLS[key]||[]).filter(c=>c.label || c.menuLabel).map(c=>({ key:c.id, shown:c.label||c.menuLabel, col:c })); }
function openPrintDialog(kind, key, mode){
  const src = kind==='form' ? SF_REG[key] : null;
  state.printDlg = { kind, key, mode, pkey: kind==='form' ? src.printKey : 'table:'+key,
    title: kind==='form' ? src.title : ((TABLE_REGISTRY.find(t=>t[0]===key)||[])[1] || document.querySelector('.page-title')?.textContent || 'جدول'),
    fields: kind==='form' ? formPrintFields(key) : tablePrintCols(key) };
  render();
}
function closePrintDialog(){ state.printDlg = null; render(); }
async function togglePrintField(fkey){
  const d = state.printDlg; if(!d) return;
  const k = printCfgKey(d.pkey);
  const hidden = printHidden(d.pkey).slice();
  const i = hidden.indexOf(fkey); if(i>=0) hidden.splice(i,1); else hidden.push(fkey);
  TABLE_SETTINGS[k] = { hidden };
  render();
  try{ await api('print_settings_save', {method:'POST', body:{key:k, config:{hidden}}}); }catch(e){ showToast('خطا در ذخیرهٔ تنظیمات چاپ'); }
}
function printDialogHtml(){
  const d = state.printDlg; if(!d) return '';
  const hidden = printHidden(d.pkey);
  const rows = d.fields.map(f=>`<div class="pr-row" onclick="togglePrintField('${String(f.key).replace(/'/g,"\\'")}')"><span>${f.shown}</span><button type="button" class="dt-switch ${hidden.includes(f.key)?'':'on'}"></button></div>`).join('')
    || '<div style="color:var(--ink-faint);font-size:13px">فیلدی برای چاپ پیدا نشد</div>';
  return stdFormHtml({ entity: d.mode==='pdf' ? 'دانلود PDF' : 'چاپ', isEdit:true, name:d.title, width:420, z:1500, noPrint:true,
    onSave:'runPrint()', saveLabel: d.mode==='pdf' ? 'دانلود' : 'چاپ', onClose:'closePrintDialog',
    tools: d.mode==='pdf' ? `<button type="button" class="sf-ico" title="چاپ" onclick="state.printDlg.mode='print';runPrint()">${ICO.print}</button>` : `<button type="button" class="sf-ico" title="دانلود PDF" onclick="state.printDlg.mode='pdf';runPrint()">${ICO.pdf}</button>`,
    body:`<div class="tf-note" style="margin-top:0">فیلدهایی که روشن باشند چاپ می‌شوند — انتخاب‌ها برای همین ${d.kind==='form'?'فرم':'جدول'} ذخیره می‌شود.</div><div class="pr-list">${rows}</div>` });
}
function printDocHtml(d){
  const hidden = printHidden(d.pkey);
  const today = getCurrentPersianYMD();
  let body;
  if(d.kind==='form'){
    const fields = formPrintFields(d.key).filter(f=>!hidden.includes(f.key));
    body = `<table class="pf-form">${fields.map(f=>`<tr><th>${f.shown}</th><td>${f.html||/<[a-z]/i.test(f.value)? f.value : String(f.value).replace(/</g,'&lt;').replace(/\n/g,'<br>')}</td></tr>`).join('')}</table>`;
  } else {
    const cols = tablePrintCols(d.key).filter(c=>!hidden.includes(c.key));
    const list = DT_FILTERED_LISTS[d.key]||[];
    const cellOf = (c,r) => { if(c.col.exportCell) return c.col.exportCell(r); const t = stripTagsForExport(c.col.cell(r)); return (t && t.trim()) ? t : (c.col.text ? String(c.col.text(r)).replace(/</g,'&lt;') : ''); };
    body = `<table class="pf-table"><thead><tr>${cols.map(c=>`<th>${c.shown}</th>`).join('')}</tr></thead><tbody>${list.map(r=>`<tr>${cols.map(c=>`<td>${dtDigits(c.col, cellOf(c,r))}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="pf-count">${fmtNum(list.length)} ردیف</div>`;
  }
  return `<div class="pf"><div class="pf-head"><div class="pf-title">${d.title}</div><div class="pf-meta">DENTIK · ${fmtDateShort(today.day, today.month, today.year)}</div></div>${body}</div>`;
}
const PRINT_CSS = `.pf{font-family:'Vazirmatn',Tahoma,sans-serif;direction:rtl;color:#1d1c1a;font-size:12px}
.pf-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1.5px solid #1d1c1a;padding-bottom:8px;margin-bottom:14px}
.pf-title{font-size:16px;font-weight:800}.pf-meta{font-size:10.5px;color:#8a8a85}
.pf-form{width:100%;border-collapse:collapse}.pf-form th{width:30%;text-align:right;vertical-align:top;font-weight:600;color:#6b6b66;font-size:11px;padding:9px 0;border-bottom:1px solid #ecece8}
.pf-form td{text-align:right;vertical-align:top;padding:9px 16px 9px 0;border-bottom:1px solid #ecece8;line-height:1.9}
.pf-table{width:100%;border-collapse:collapse;font-size:11px}.pf-table th{text-align:right;font-weight:700;color:#6b6b66;border-bottom:1.5px solid #1d1c1a;padding:6px}
.pf-table td{text-align:right;padding:6px;border-bottom:1px solid #ecece8}.pf-count{margin-top:8px;font-size:10.5px;color:#8a8a85}`;
function runPrint(){
  const d = state.printDlg; if(!d) return;
  const html = `<style>${PRINT_CSS}</style>${printDocHtml(d)}`;
  const wide = d.kind==='table' && tablePrintCols(d.key).filter(c=>!printHidden(d.pkey).includes(c.key)).length > 7;
  closePrintDialog();
  if(d.mode==='pdf') renderPdfFromHtml(html, `dentik-${d.title}.pdf`, wide? 'landscape' : 'portrait');
  else printHtmlInPage(html);
}
/* بافر مقدارهای فیلدهای اضافه: scope «xf» در fieldHtml/fieldCtx */
const XF_BUF = [];
function xfRef(formKey, rid){
  let i = XF_BUF.findIndex(b=>b && b.formKey===formKey && b.rid===rid);
  if(i<0){
    const saved = FORM_VALUES[formKey] ? (FORM_VALUES[formKey][rid]||{}) : {};
    XF_BUF.push({ formKey, rid, values: JSON.parse(JSON.stringify(saved)), checks:[], dirty:false, loaded: !!FORM_VALUES[formKey] });
    i = XF_BUF.length-1;
    if(!FORM_VALUES[formKey]) loadFormValues(formKey).then(()=>{ const b = XF_BUF[i]; if(b && !b.dirty){ b.values = JSON.parse(JSON.stringify(FORM_VALUES[formKey][rid]||{})); b.loaded = true; render(); } });
  }
  return i;
}
async function loadFormValues(formKey){
  try{ const rows = await api('form_values_list&formKey='+encodeURIComponent(formKey)); FORM_VALUES[formKey] = {}; (rows||[]).forEach(r=>{ try{ FORM_VALUES[formKey][r.record_id] = JSON.parse(r.data||'{}'); }catch(e){} }); }
  catch(e){ FORM_VALUES[formKey] = FORM_VALUES[formKey] || {}; }
}
async function commitXf(ref){
  const b = XF_BUF[ref]; if(!b) return;
  XF_BUF[ref] = null;
  if(!b.dirty) return;
  try{ await api('form_values_save', {method:'POST', body:{ formKey:b.formKey, recordId:b.rid, data:b.values }}); (FORM_VALUES[b.formKey] = FORM_VALUES[b.formKey]||{})[b.rid] = b.values; }
  catch(e){ showToast('خطا در ذخیرهٔ فیلدهای اضافه'); }
}
async function stdFormClose(key){
  const r = SF_REG[key]; if(!r) return;
  const closeFn = window[r.onClose];
  if(r.xfRef!==undefined) await commitXf(r.xfRef);
  if(!r.auto || !SF_DIRTY[key]){ closeFn(); return; }
  let ok;
  try{ ok = await (new Function(`return (${r.onSave})`))(); }catch(e){ alert(e.message||'خطا در ذخیره'); return; }
  SF_DIRTY[key] = false;
  if(document.querySelector(`.sf[data-sf="${key}"]`) && (r.stayOpen ? ok===true : false)) closeFn();
}
/* تغییر در فرم = «کثیف»؛ باز شدن دوبارهٔ همان فرم آن را پاک می‌کند */
function stdFormMarkDirty(e){
  const sf = e.target && e.target.closest && e.target.closest('.sf-body') && e.target.closest('.sf');
  if(!sf) return;
  if(e.type==='click' && !e.target.closest('button,[onclick],input,select,label')) return;
  SF_DIRTY[sf.dataset.sf] = true;
}
['input','change','click'].forEach(t=>document.addEventListener(t, stdFormMarkDirty, true));
function stdFormAfterRender(){
  const open = [...document.querySelectorAll('.sf[data-sf]')].map(el=>el.dataset.sf);
  const liveRefs = open.map(k=>SF_REG[k] && SF_REG[k].xfRef);
  XF_BUF.forEach((b,i)=>{ if(b && !liveRefs.includes(i)) commitXf(i); });
  open.forEach(k=>{ if(!SF_OPEN.includes(k)) SF_DIRTY[k] = false; });
  SF_OPEN = open;
}
document.addEventListener('keydown', e=>{
  if(e.key!=='Escape' || e.defaultPrevented) return;
  const all = document.querySelectorAll('.sf[data-sf]'); if(!all.length) return;
  if(document.querySelector('.row-menu-panel')) return;
  e.preventDefault(); stdFormClose(all[all.length-1].dataset.sf);
});
function openFormChecklist(key){ state.formChecklistKey = key; render(); }
function closeFormChecklist(){ state.formChecklistKey = null; render(); }
function formChecklistModalHtml(){
  const key = state.formChecklistKey; if(!key) return '';
  const c = formChecklists(key)[0], f = formByKey(key);
  if(!c){ state.formChecklistKey = null; return ''; }
  return stdFormHtml({ entity:'چک‌لیست', isEdit:true, name: f? f.label : c.title, width:480, z:1200, readOnly:true, onClose:'closeFormChecklist', body:`
    <div class="tf-note" style="margin-top:0">${c.title}</div>
    <div class="sf-list">${c.items.map(it=>`<div class="sf-list-row" style="cursor:default;font-weight:500">☐ ${it.text}</div>`).join('') || '<div style="color:var(--ink-faint);font-size:13px">موردی ندارد</div>'}</div>` });
}
function formGuideModalHtml(){
  if(!state.formGuideKey) return '';
  const list = formProtocols(state.formGuideKey);
  const f = formByKey(state.formGuideKey);
  return stdFormHtml({ entity:'پروتکل', isEdit:true, name:f? f.label : '', width:560, z:1200, readOnly:true, onClose:'closeFormGuide', body:`
      
      <div style="max-height:58vh;overflow-y:auto">${list.map((p,i)=>`<div style="${i>0?'border-top:1px solid var(--border);padding-top:14px;':''}margin-bottom:14px">
        ${list.length>1? `<div style="font-weight:800;font-size:13.5px;margin-bottom:8px">${p.title}</div>` : ''}
        <div class="tk-proto">${p.body? protocolHtml(p.body) : '<span style="color:var(--ink-faint)">متنی ثبت نشده</span>'}</div>
      </div>`).join('') || '<div style="color:var(--ink-faint);font-size:13px">پروتکلی به این فرم وصل نیست</div>'}</div>` });
}
async function saveProtocolApi(body){ return api('protocols_save', {method:'POST', body}); }
async function deleteProtocolApi(id){ return api('protocols_delete', {method:'POST', body:{id}}); }
/* اگر پروتکل از قبل به یک رکورد بانک لینک باشد، همان رکورد را با عنوان و متن جدید به‌روزرسانی می‌کند (تغییر نام هم مجاز است)؛
   اگر لینک نباشد و متنی نوشته شده باشد، رکورد جدیدی با همین عنوان در بانک ساخته و لینک می‌شود. */
async function resolveProtocolSave(protocolId, title, text){
  text = text||'';
  if(protocolId){
    const existing = protocolById(protocolId);
    if(!existing || text!==existing.body || title!==existing.title) await saveProtocolApi({ id:protocolId, title, body:text });
    return { protocolId, protocol:'' };
  }
  if(text.trim()){
    const res = await saveProtocolApi({ title, body:text });
    return { protocolId:String(res.id), protocol:'' };
  }
  return { protocolId:'', protocol:'' };
}
async function loadActivityLogs(filters){
  try{
    const q = new URLSearchParams(filters||{}).toString();
    const rows = await api('activity_logs_list' + (q? '&'+q : ''));
    return rows.map(l=>({id:l.id, activityId:l.activity_id, date:l.log_date, userId:String(l.user_id), note:l.note||'', result:l.result||''}));
  }catch(e){ showToast('خطا در دریافت گزارش‌ها'); return []; }
}
async function logActivityApi(body){ return api('activity_logs_save', {method:'POST', body}); }
async function deleteActivityLogApi(id, title){ return api('activity_logs_delete', {method:'POST', body:{id, title:title||''}}); }
function activityLogDisplayTitle(log){
  const a = ACTIVITIES.find(x=>x.id===log.activityId);
  let data = {}; try{ data = JSON.parse(log.result||'{}'); }catch(e){}
  const own = Array.isArray(data) ? '' : (data.title||'');
  return own ? `${(a||{}).title||''} — ${own}` : ((a||{}).title||'');
}
async function loadAds(){
  try{
    const rows = await api('ads_list');
    ADS = rows.map(a=>({ id:a.id, year:a.year, month:a.month, day:a.day, channel:a.channel, cost:+a.cost||0, type:a.type||'', output:+a.output||0, note:a.note||'' }));
  }catch(e){ showToast('خطا در دریافت تبلیغات'); }
}
async function saveAdApi(body){ return api('ads_save', {method:'POST', body}); }
async function deleteAdApi(id){ return api('ads_delete', {method:'POST', body:{id}}); }
async function loadMktChannels(){
  try{
    const rows = await api('mkt_channels_list');
    MKT_CHANNELS = rows.map(c=>({ id:c.id, name:c.name, isAcquisition: c.is_acquisition===undefined? true : !!Number(c.is_acquisition), sortOrder:+c.sort_order||0 }));
  }catch(e){ showToast('خطا در دریافت کانال‌های بازاریابی'); }
}
async function saveMktChannelApi(body){ return api('mkt_channels_save', {method:'POST', body}); }
async function deleteMktChannelApi(id){ return api('mkt_channels_delete', {method:'POST', body:{id}}); }
async function loadChannelStats(){
  try{
    const rows = await api('channel_stats_list');
    CHANNEL_STATS = rows.map(s=>({ id:s.id, channelId:String(s.channel_id), year:s.year, month:s.month, visitors:+s.visitors||0, leads:+s.leads||0 }));
  }catch(e){ showToast('خطا در دریافت آمار کانال‌ها'); }
}
async function saveChannelStatApi(body){ return api('channel_stats_save', {method:'POST', body}); }
async function loadCustomers(){
  try{
    const [custRows, purRows] = await Promise.all([api('customers_list'), api('purchases_list')]);
    CUSTOMERS = custRows.map(c=>({
      id:c.id, name:c.name, phone:c.phone||'', city:c.city||'', address:c.address||'',
      birthYear:c.birth_year||'', birthMonth:c.birth_month||'', birthDay:c.birth_day||'',
      channelId: c.channel_id? String(c.channel_id) : '',
      acqYear:c.acq_year||'', acqMonth:c.acq_month||'', acqDay:c.acq_day||'',
      ownerId: c.owner_user_id? String(c.owner_user_id) : '',
      occupation:c.occupation||'', nationalId:c.national_id||'', note:c.note||'',
      personType: c.person_type||'', referrerId: c.referrer_id? +c.referrer_id : null,
    }));
    PURCHASES = purRows.map(p=>({ id:p.id, customerId:p.customer_id, amount:+p.amount||0, product:p.product||'', year:p.year, month:p.month, day:p.day }));
  }catch(e){ showToast('خطا در دریافت مشتریان'); }
}
async function saveCustomerApi(body){ return api('customers_save', {method:'POST', body}); }
async function deleteCustomerApi(id){ return api('customers_delete', {method:'POST', body:{id}}); }
let PRODUCTS = [];
async function loadProducts(){
  try{ PRODUCTS = (await api('products_list')).map(p=>({ id:p.id, category:p.category, code:p.code||'', name:p.name, price:+p.price||0, priceUsd: p.price_usd!==null&&p.price_usd!==undefined? +p.price_usd : null, isStock: p.is_stock===undefined || p.is_stock===null ? true : +p.is_stock===1 })); }
  catch(e){ showToast('خطا در دریافت محصولات'); }
}
let PRICE_SETTINGS = {};
async function loadPriceSettings(){
  try{ const r = await api('price_settings_get'); PRICE_SETTINGS = { lastRate: r.last_rate!==null&&r.last_rate!==undefined? +r.last_rate : null, updatedYear:r.updated_year||'', updatedMonth:r.updated_month||'', updatedDay:r.updated_day||'' }; }
  catch(e){ showToast('خطا در دریافت تنظیمات قیمت'); }
}
let PRODUCT_CATEGORIES = [];
async function loadProductCategories(){
  try{ PRODUCT_CATEGORIES = (await api('product_categories_list')).map(c=>({ id:c.id, name:c.name })); }
  catch(e){ showToast('خطا در دریافت دسته‌بندی‌ها'); }
}
async function saveProductCategoryApi(body){ return api('product_categories_save', {method:'POST', body}); }
async function deleteProductCategoryApi(id){ return api('product_categories_delete', {method:'POST', body:{id}}); }
async function saveProductApi(body){ return api('products_save', {method:'POST', body}); }
async function deleteProductApi(id){ return api('products_delete', {method:'POST', body:{id}}); }
let SALES = [];
let SALE_ITEMS = [];
async function loadSales(){
  try{
    const [salesRows, itemRows] = await Promise.all([api('sales_list'), api('sale_items_list')]);
    SALES = salesRows.map(s=>({ id:s.id, customerId:s.customer_id, customerName:s.customer_name||'', ownerId: s.owner_user_id? String(s.owner_user_id) : '', ownerName:s.owner_name||'', year:s.year, month:s.month, day:s.day, productReason:s.product_reason||'', whyUsReason:s.why_us_reason||'', discountMode:s.discount_mode||'', taxMode:s.tax_mode||'', note:s.note||'', invoiceNo: +s.invoice_no||0 }));
    SALE_ITEMS = itemRows.map(i=>({ id:i.id, saleId:i.sale_id, productId:i.product_id, productName:i.product_name, serial:i.serial||'', price:+i.price||0, qty:+i.qty||1, discount:+i.discount||0, tax:+i.tax||0 }));
  }catch(e){ showToast('خطا در دریافت فروش‌ها'); }
}
async function saveSaleApi(body){ return api('sales_save', {method:'POST', body}); }
async function deleteSaleApi(id){ return api('sales_delete', {method:'POST', body:{id}}); }
async function deleteSale(id){
  if(!confirm('این فروش حذف شود؟')) return;
  try{ await deleteSaleApi(id); await loadSales(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function pageSales(){
  const key = 'sales';
  if(!state.salesRangeMode){
    state.salesRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.salesDateFrom = {year:today.year, month:MONTHS[0], day:'۱'};
    state.salesDateTo = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const list = SALES.filter(s=>{
    if(state.salesDateFrom && compareYMD(s.year,s.month,s.day, state.salesDateFrom.year,state.salesDateFrom.month,state.salesDateFrom.day) < 0) return false;
    if(state.salesDateTo && compareYMD(s.year,s.month,s.day, state.salesDateTo.year,state.salesDateTo.month,state.salesDateTo.day) > 0) return false;
    return true;
  });
  const prodStr = s => saleItemsFor(s.id).map(i=>i.productName).join('، ');
  const cols = [
    { id:'no', label:'شماره', width:70, sort:s=>+saleNo(s), filter:true, text:s=>String(saleNo(s)), cell:s=>`<span class="num">${faDigits(saleNo(s))}</span>` },
    { id:'date', label:'تاریخ', width:110, sort:s=>`${s.year}${s.month}${s.day}`, filter:true, text:s=>fmtDateShort(s.day,s.month,s.year), cell:s=>fmtDateShort(s.day,s.month,s.year) },
    { id:'customer', label:'مشتری', width:150, sort:s=>s.customerName, filter:true, strong:true, text:s=>s.customerName||'', cell:s=>customerLinkHtml(s.customerId, s.customerName) },
    { id:'products', label:'محصول', width:190, filter:true, text:prodStr, cell:s=>prodStr(s)||'—' },
    { id:'total', label:'مبلغ', width:110, sort:s=>saleTotal(s.id), filter:true, text:s=>String(saleTotal(s.id)), cell:s=>`<span class="num">${fmtNum(saleTotal(s.id))}</span>`, total:l=>`<span class="num">${fmtNum(l.reduce((t,a)=>t+saleTotal(a.id),0))}</span>` },
    { id:'owner', label:'کارشناس', width:120, sort:s=>s.ownerName, filter:true, text:s=>s.ownerName||'', cell:s=>s.ownerName||'—' },
    { id:'productReason', label:'دلیل انتخاب محصول', align:'right', filter:true, ellipsis:true, text:s=>s.productReason||'', cell:s=>s.productReason||'—' },
    { id:'whyUsReason', label:'دلیل انتخاب ما', align:'right', filter:true, ellipsis:true, text:s=>s.whyUsReason||'', cell:s=>s.whyUsReason||'—' },
  ];
  return pageShell({ title:'فروش‌ها', tools:`
      ${dateFilterDropdownHtml('sales')}
      ${canEditInvoiceTpl()? `<button class="icon-only-btn" title="ویرایش قالب چاپ فاکتور" onclick="openInvoiceTpl()">${ICO.doc}</button>` : ''}
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadSalesSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('sales','گزارش فروش')">${ICO.pdf}</button>
      ${dtSearchBoxHtml('sales', cols)}
      <button class="btn" onclick="openSaleModal()">+ افزودن</button>
    `, body:`
  ${dentikTable(key, {
    cols, list, totals:true, emptyText:'هنوز فروشی ثبت نشده',
    rowClick: s=>`openSaleDetailModal(${s.id})`,
  })}
  ` });
}
function changeSalesYearFilter(sel){ state.salesYearFilter = sel.value; render(); }
const PRODUCTS_HEADER = ['دسته‌بندی','کد','عنوان','قیمت'];
function downloadProductsSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const list = DT_FILTERED_LISTS['products'] || PRODUCTS;
  const rows = list.map(p=>[p.category||'', p.code||'', p.name, p.price]);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([PRODUCTS_HEADER, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'محصولات');
  XLSX.writeFile(wb, `dentik-محصولات.xlsx`);
}
function downloadProductsTemplate(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([PRODUCTS_HEADER]);
  XLSX.utils.book_append_sheet(wb, ws, 'محصولات');
  XLSX.writeFile(wb, `dentik-قالب-محصولات.xlsx`);
}
function dtVisibleCols(key){
  const cols = DT_COLS[key]||[];
  const prefs = dtPrefs(key, cols);
  return prefs.order.filter(id=>!prefs.hidden.includes(id)).map(id=>cols.find(c=>c.id===id)).filter(Boolean);
}
function stripTagsForExport(html){
  const d = document.createElement('div');
  d.innerHTML = String(html==null?'':html);
  return (d.textContent||d.innerText||'').replace(/\s+/g,' ').trim();
}
/* جدول HTML کامل از رکوردهای فیلترشده/مرتب‌شدهٔ فعلی (همان چیزی که کاربر می‌بیند)، نه کل دیتای خام و نه فقط صفحهٔ جاری */
function dtBuildFullTableHtml(key){
  if(!DT_COLS[key]){
    // no dentikTable() registration for this page (e.g. a hand-built grid) — clone what's on screen instead
    const src = document.getElementById('dt-src-'+key);
    if(!src) return '';
    const clone = src.cloneNode(true);
    clone.querySelectorAll('.dt-actions, .dt-colbtn').forEach(el=>el.remove());
    clone.querySelectorAll('input, textarea').forEach(el=>{ const span=document.createElement('span'); span.textContent = el.value; el.replaceWith(span); });
    clone.querySelectorAll('select').forEach(el=>{ const span=document.createElement('span'); span.textContent = el.options[el.selectedIndex] ? el.options[el.selectedIndex].text : ''; el.replaceWith(span); });
    return clone.innerHTML;
  }
  const vis = dtVisibleCols(key);
  const list = DT_FILTERED_LISTS[key]||[];
  const align = c => c.align==='right' ? 'dt-right' : '';
  const head = vis.map(c=>`<th class="${align(c)}">${c.label||''}</th>`).join('');
  const rows = list.map(r=>`<tr>${vis.map(c=>`<td class="${align(c)}">${c.exportCell ? c.exportCell(r) : c.cell(r)}</td>`).join('')}</tr>`).join('')
    || `<tr><td colspan="${vis.length}" class="dt-empty">موردی برای این فیلتر نیست</td></tr>`;
  return `<table class="dt"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}
function exportTableExcel(key, title, sheetName){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const vis = dtVisibleCols(key);
  const list = DT_FILTERED_LISTS[key]||[];
  const header = vis.map(c=>c.label||'');
  const rows = list.map(r=> vis.map(c=> c.text ? String(c.text(r)) : stripTagsForExport(c.cell(r))));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, sheetName||title);
  XLSX.writeFile(wb, `dentik-${title}.xlsx`);
}
function exportTableWord(key, title){
  const html = `<html><head><meta charset="utf-8"><style>body{font-family:'Vazirmatn',Tahoma,sans-serif;direction:rtl}h2{font-size:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px;text-align:right;font-size:13px}</style></head><body><h2>${title}</h2>${dtBuildFullTableHtml(key)}</body></html>`;
  const blob = new Blob(['\ufeff', html], { type:'application/msword' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `dentik-${title}.doc`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
/* یک نسخهٔ off-screen از جدول در بعضی مرورگرها اصلاً رسم/عکس‌برداری نمی‌شود (باعث PDF سفید می‌شد).
   برای اطمینان کامل، محتوا را چند لحظه واقعاً روی صفحه (وسط، پشت یک پردهٔ نیمه‌شفاف) نشان می‌دهیم،
   صبر می‌کنیم فونت و چیدمان کامل آماده شود، بعد عکس می‌گیریم و می‌بندیم. */
/* PDF استاندارد: محتوا روی یک برگهٔ A4 واقعی (پیش‌فرض عمودی) با فونت خود نرم‌افزار رسم و ذخیره می‌شود.
   foreignObjectRendering خاموش است چون در آن حالت فونت وب اعمال نمی‌شد و گاهی صفحهٔ سفید می‌داد. */
async function renderPdfFromHtml(innerHtml, filename, orientation){
  if(typeof html2pdf==='undefined'){ dentikToast('کتابخانهٔ PDF بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const land = orientation==='landscape';
  const stage = document.createElement('div');
  stage.className = 'pdf-stage';
  stage.innerHTML = `<div class="pdf-export pdf-sheet ${land?'land':''}" dir="rtl">${innerHtml}</div>`;
  document.body.appendChild(stage);
  const sheet = stage.firstElementChild;
  pdfWrapWords(sheet);
  const prevY = window.scrollY; window.scrollTo(0, 0);
  try{
    if(document.fonts && document.fonts.ready){ try{ await document.fonts.ready; }catch(e){} }
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    await html2pdf().set({ margin:[12,12,14,12], filename, image:{ type:'jpeg', quality:0.97 },
      html2canvas:{ scale:2, useCORS:true, backgroundColor:'#ffffff', scrollX:0, scrollY:0 },
      jsPDF:{ unit:'mm', format:'a4', orientation: land? 'landscape' : 'portrait' },
      pagebreak:{ mode:['css','legacy'], avoid:['tr'] } }).from(sheet).save();
  }catch(e){ dentikToast('خطا در ساخت PDF'); }
  finally{ stage.remove(); window.scrollTo(0, prevY); }
}
/* html2canvas در متن راست‌به‌چپ فاصلهٔ بین کلمه‌ها را جا می‌اندازد؛ پیش از رسم، هر کلمهٔ فارسی در یک جعبهٔ inline-block
   جدا قرار می‌گیرد (چیدمان را خود مرورگر انجام می‌دهد) و کلمه‌های لاتین پشت‌سرهم با هم یک تکهٔ چپ‌به‌راست می‌مانند. */
function pdfWrapWords(root){
  const fa = /[؀-ۿ]/;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while(walker.nextNode()){ const n = walker.currentNode; if(n.parentElement && n.parentElement.closest('style')) continue; if(/\S\s+\S/.test(n.nodeValue)) nodes.push(n); }
  nodes.forEach(n=>{
    const chunks = [];
    n.nodeValue.trim().split(/\s+/).forEach(word=>{
      const last = chunks[chunks.length-1];
      if(!fa.test(word) && last && !last.fa) last.text += ' '+word;
      else chunks.push({ text:word, fa: fa.test(word) });
    });
    const frag = document.createDocumentFragment();
    chunks.forEach((c,i)=>{
      if(i) frag.appendChild(document.createTextNode(' '));
      const sp = document.createElement('span');
      sp.style.display = 'inline-block';
      if(!c.fa){ sp.style.direction = 'ltr'; sp.style.unicodeBidi = 'isolate'; }
      sp.textContent = c.text;
      frag.appendChild(sp);
    });
    n.parentNode.replaceChild(frag, n);
  });
}
/* چاپ استاندارد: همان برگه داخل خود صفحه چاپ می‌شود (فونت و حاشیه‌ها همان نرم‌افزار؛ بقیهٔ صفحه در چاپ پنهان است) */
function printHtmlInPage(html){
  let root = document.getElementById('print-root');
  if(!root){ root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
  root.innerHTML = `<div class="pdf-export pdf-sheet" dir="rtl">${html}</div>`;
  document.body.classList.add('printing');
  const done = ()=>{ document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  const go = ()=>{ window.print(); setTimeout(done, 1000); };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(()=>requestAnimationFrame(()=>requestAnimationFrame(go)));
}
function exportTablePdf(key, title){
  const html = `<div class="pdf-title">${title}</div><div class="dt-wrap"><div class="dt-card">${dtBuildFullTableHtml(key)}</div></div>`;
  renderPdfFromHtml(html, `dentik-${title}.pdf`, 'landscape');
}
function handleProductsUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1});
      const header = (rows[0]||[]).map(h=>String(h).trim());
      if(!PRODUCTS_HEADER.every((h,i)=>header[i]===h) || rows.length<2){ alert('فرمت فایل با قالب محصولات مطابقت ندارد.'); input.value=''; return; }
      let saved=0, skipped=0, seq=0;
      for(const r of rows.slice(1)){
        if(r.every(cell=>String(cell||'').trim()==='')) continue;
        try{
          /* کد محصول اگر در فایل خالی باشد، مثل فرم محصول خودکار ساخته می‌شود (برای هر ردیف یکتا) */
          const category = String(r[0]||'').trim(), code = toLatinDigits(String(r[1]||'').trim()) || generateProductCode(category, seq++);
          await saveProductApi({ category, code, name:String(r[2]||'').trim(), price: parseFa(r[3]) || 0 });
          saved++;
        }catch(err){ skipped++; }
      }
      input.value='';
      await Promise.all([loadProducts(), loadProductCategories()]);
      showToast(fmtNum(saved) + ' محصول ثبت شد' + (skipped? (' ('+fmtNum(skipped)+' ردیف رد شد)') : ''));
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}
function downloadSalesSheet(){
  exportTableExcel('sales','فروش');
}
async function savePurchaseApi(body){ return api('purchases_save', {method:'POST', body}); }
async function deletePurchaseApi(id){ return api('purchases_delete', {method:'POST', body:{id}}); }
async function loadMktAds(){
  try{
    const rows = await api('mkt_ads_list');
    MKT_ADS = rows.map(a=>({
      id:a.id, year:a.year, month:a.month, day:a.day,
      yearTo:a.year_to||'', monthTo:a.month_to||'', dayTo:a.day_to||'',
      title:a.title||'', channelId:String(a.channel_id), campaignId: a.campaign_id? String(a.campaign_id) : '',
      type:a.type||'', input: a.input!==null && a.input!==undefined ? +a.input : null, inputType:a.input_type||'',
      cost:+a.cost||0, output:+a.output||0, outputType:a.output_type||'', note:a.note||''
    }));
  }catch(e){ showToast('خطا در دریافت تبلیغات'); }
}
let AD_TYPES_LIST = [];
async function loadAdTypes(){
  try{ AD_TYPES_LIST = (await api('ad_types_list')).map(t=>({ id:t.id, name:t.name, sortOrder:+t.sort_order||0 })); }
  catch(e){ showToast('خطا در دریافت روش‌های تبلیغات'); }
}
async function saveAdTypeApi(body){ return api('ad_types_save', {method:'POST', body}); }
async function deleteAdTypeApi(id){ return api('ad_types_delete', {method:'POST', body:{id}}); }
async function saveMktAdApi(body){ return api('mkt_ads_save', {method:'POST', body}); }
async function deleteMktAdApi(id){ return api('mkt_ads_delete', {method:'POST', body:{id}}); }
async function loadMeetings(){
  try{
    const rows = await api('meetings_list');
    MEETINGS = rows.map(m=>({ id:m.id, year:m.year, month:m.month, day:m.day, department:m.department, title:m.title||'', attendees:(m.attendees||'').split(',').filter(Boolean), summary:m.summary||'' }));
  }catch(e){ showToast('خطا در دریافت جلسات'); }
}
async function saveMeetingApi(body){ return api('meetings_save', {method:'POST', body}); }
async function deleteMeetingApi(id){ return api('meetings_delete', {method:'POST', body:{id}}); }
async function loadMeetingActions(){
  try{
    const rows = await api('meeting_actions_list');
    MEETING_ACTIONS = rows.map(a=>({
      id:a.id, meetingId:a.meeting_id||null, processId:a.process_id||null, krId:a.kr_id||null, sourceActivityId:a.source_activity_id||null, originType:a.origin_type||null,
      department:a.department||'', title:a.title||'', description:a.description, protocol:a.protocol||'', checklist:a.checklist||'', kpi:a.kpi||'',
      ownerId:String(a.owner_user_id), observerId: a.observer_user_id? String(a.observer_user_id) : '',
      stepOrder: a.step_order!==null? +a.step_order : null,
      scheduleType:a.schedule_type, schYear:a.sch_year||'', schMonth:a.sch_month||'', schDay:a.sch_day||'',
      weekday:a.weekday||'', monthDay:a.month_day||'', schTime:a.sch_time||'', status:a.status, formData:a.form_data||'', doneAt:a.done_at||'', createdBy: a.created_by_user_id? String(a.created_by_user_id) : '',
    }));
  }catch(e){ showToast('خطا در دریافت تسک‌ها'); }
}
async function saveMeetingActionApi(body){ return api('meeting_actions_save', {method:'POST', body}); }
let MEETING_ACTION_LOGS = [];
let PROCESSES = [];
let OKR_OBJECTIVES = [];
let OKR_KRS = [];
async function loadProcesses(){
  try{ PROCESSES = (await api('processes_list')).map(p=>({id:p.id, department:p.department, title:p.title, description:p.description||''})); }
  catch(e){ showToast('خطا در دریافت فرایندها'); }
}
async function saveProcessApi(body){ return api('processes_save', {method:'POST', body}); }
async function deleteProcessApi(id){ return api('processes_delete', {method:'POST', body:{id}}); }
let PROCESS_RUNS = [];
async function loadProcessRuns(){
  try{
    PROCESS_RUNS = (await api('process_runs_list')).map(r=>({
      id:r.id, processId:+r.process_id, status:r.status, startedByName:r.started_by_name||'—',
      startYear:r.start_year, startMonth:r.start_month, startDay:r.start_day,
      finishedYear:r.finished_year, finishedMonth:r.finished_month, finishedDay:r.finished_day,
      stepsTotal:+r.steps_total||0, stepsDone:+r.steps_done||0,
    }));
  }catch(e){ showToast('خطا در دریافت سوابق اجرا'); }
}
function mapProcessRunDetail(r){
  return {
    id:r.id, processId:+r.process_id, processTitle:r.process_title, status:r.status, startedByName:r.started_by_name||'—',
    startYear:r.start_year, startMonth:r.start_month, startDay:r.start_day,
    finishedYear:r.finished_year, finishedMonth:r.finished_month, finishedDay:r.finished_day,
    steps:(r.steps||[]).map(s=>({ id:s.id, stepId:s.step_id||null, title:s.title, done:!!Number(s.done), note:s.note||'', doneByName:s.done_by_name||'', protocol:s.step_protocol||'', checklist:s.step_checklist||'' })),
  };
}
async function startProcessRun(processId){
  const today = getCurrentPersianYMD();
  try{
    const run = await api('process_run_start', {method:'POST', body:{processId, year:today.year, month:today.month, day:today.day}});
    PROCESS_RUN_DETAIL = mapProcessRunDetail(run);
    state.processRunModal = run.id;
    await loadProcessRuns();
    render();
  }catch(e){ showToast(e.message||'خطا در شروع اجرا'); }
}
async function openProcessRun(runId){
  try{
    const run = await api('process_run_get&id='+runId);
    PROCESS_RUN_DETAIL = mapProcessRunDetail(run);
    state.processRunModal = runId;
    render();
  }catch(e){ showToast(e.message||'خطا در دریافت اجرا'); }
}
function closeProcessRunModal(){ state.processRunModal = null; PROCESS_RUN_DETAIL = null; render(); }
async function toggleRunStep(stepRowId, done){
  if(PROCESS_RUN_DETAIL){
    const s = PROCESS_RUN_DETAIL.steps.find(x=>x.id===stepRowId);
    if(s) s.done = done;
    render();
  }
  try{ await api('process_run_step_update', {method:'POST', body:{id:stepRowId, done}}); }
  catch(e){ showToast('خطا در ثبت وضعیت مرحله'); }
}
async function saveRunStepNote(stepRowId, note){
  try{ await api('process_run_step_update', {method:'POST', body:{id:stepRowId, note}}); }
  catch(e){ showToast('خطا در ثبت یادداشت'); }
}
async function finishProcessRun(runId){
  const today = getCurrentPersianYMD();
  try{
    const run = await api('process_run_finish', {method:'POST', body:{id:runId, year:today.year, month:today.month, day:today.day}});
    PROCESS_RUN_DETAIL = mapProcessRunDetail(run);
    await loadProcessRuns();
    render();
    showToast('اجرای فرایند تکمیل شد');
  }catch(e){ showToast(e.message||'خطا در اتمام اجرا'); }
}
async function deleteProcessRun(runId){
  if(!confirm('این سابقهٔ اجرا حذف شود؟')) return;
  try{
    await api('process_run_delete', {method:'POST', body:{id:runId}});
    if(state.processRunModal===runId) closeProcessRunModal();
    await loadProcessRuns();
    render();
  }catch(e){ showToast('خطا در حذف'); }
}
async function loadOkrObjectives(){
  try{ OKR_OBJECTIVES = (await api('okr_objectives_list')).map(o=>({
    id:o.id, department:o.department, title:o.title, unit:o.unit||'',
    baseline: o.baseline!==null? +o.baseline : null, target: o.target!==null? +o.target : null, current: o.current_value!==null? +o.current_value : null,
    dueYear:o.due_year||'', dueMonth:o.due_month||'', dueDay:o.due_day||'', status:o.status||'',
  })); }
  catch(e){ showToast('خطا در دریافت اهداف'); }
}
async function saveOkrObjectiveApi(body){ return api('okr_objectives_save', {method:'POST', body}); }
async function deleteOkrObjectiveApi(id){ return api('okr_objectives_delete', {method:'POST', body:{id}}); }
function computeKrProgress(baseline, target, current){
  if(baseline===null || target===null || current===null || target===baseline) return 0;
  const p = ((current-baseline)/(target-baseline))*100;
  return Math.max(0, Math.min(100, Math.round(p)));
}
let SEGMENT_GROUPS = [];
async function loadSegmentGroups(){
  try{ SEGMENT_GROUPS = (await api('segment_groups_list')).map(g=>({id:g.id, name:g.name})); }
  catch(e){ showToast('خطا در دریافت گروه‌های بخش‌بندی'); }
}
async function saveSegmentGroupApi(body){ return api('segment_groups_save', {method:'POST', body}); }
async function deleteSegmentGroupApi(id){ return api('segment_groups_delete', {method:'POST', body:{id}}); }

let CUSTOMER_SEGMENTS = [];
async function loadSegments(){
  try{ CUSTOMER_SEGMENTS = (await api('segments_list')).map(s=>({
    id:s.id, groupId:s.group_id?String(s.group_id):'', name:s.name, needs:s.needs||'', valueProposition:s.value_proposition||'',
    sortOrder: s.sort_order!==undefined? +s.sort_order : 0,
  })); }
  catch(e){ showToast('خطا در دریافت بخش‌ها'); }
}
async function saveSegmentApi(body){ return api('segments_save', {method:'POST', body}); }
async function deleteSegmentApi(id){ return api('segments_delete', {method:'POST', body:{id}}); }

let BRANDING = {};
let BRANDING_FIELDS = [];
async function loadBranding(){
  try{
    const b = await api('branding_get');
    BRANDING = { extra: b.extra_obj || {}, updatedYear:b.updated_year||'', updatedMonth:b.updated_month||'', updatedDay:b.updated_day||'' };
    BRANDING_FIELDS = (b.fields||[]).map(f=>({id:f.id, label:f.label}));
  }
  catch(e){ showToast('خطا در دریافت سند برندینگ'); }
}
async function saveBrandingApi(body){ return api('branding_save', {method:'POST', body}); }

let SOURCING_DECISIONS = [];
async function loadSourcingDecisions(){
  try{ SOURCING_DECISIONS = (await api('sourcing_list')).map(d=>({
    id:d.id, productId:d.product_id?String(d.product_id):'', segmentId:d.segment_id?String(d.segment_id):'',
    decision:d.decision, decisionAmount:d.decision_amount||'', reason:d.reason||'',
    year:d.year||'', month:d.month||'', day:d.day||'', status:d.status||'pending', actionId:d.action_id?String(d.action_id):'',
  })); }
  catch(e){ showToast('خطا در دریافت تصمیمات تأمین'); }
}
async function saveSourcingApi(body){ return api('sourcing_save', {method:'POST', body}); }
async function deleteSourcingApi(id){ return api('sourcing_delete', {method:'POST', body:{id}}); }

async function loadOkrKrs(){
  try{ OKR_KRS = (await api('okr_krs_list')).map(k=>({
    id:k.id, objectiveId:k.objective_id, title:k.title, unit:k.unit||'',
    baseline:+k.baseline||0, target:+k.target||0, current:+k.current_value||0,
    ownerId: k.owner_user_id? String(k.owner_user_id) : '',
    fromYear:k.from_year||'', fromMonth:k.from_month||'', fromDay:k.from_day||'',
    toYear:k.to_year||'', toMonth:k.to_month||'', toDay:k.to_day||'',
  })); OKR_KRS.forEach(k=>{ k.progress = computeKrProgress(k.baseline, k.target, k.current); }); }
  catch(e){ showToast('خطا در دریافت KRها'); }
}
async function saveOkrKrApi(body){ return api('okr_krs_save', {method:'POST', body}); }
async function deleteOkrKrApi(id){ return api('okr_krs_delete', {method:'POST', body:{id}}); }
async function loadMeetingActionLogs(){
  try{
    const rows = await api('meeting_action_logs_list');
    MEETING_ACTION_LOGS = rows.map(l=>({ id:l.id, actionId:l.action_id, year:l.year, month:l.month, day:l.day, note:l.note }));
  }catch(e){ showToast('خطا در دریافت سوابق'); }
}
async function saveActionLogApi(body){ return api('meeting_action_logs_save', {method:'POST', body}); }
async function deleteMeetingActionApi(id){ return api('meeting_actions_delete', {method:'POST', body:{id}}); }
async function checkSession(){
  try{
    state.authUser = await api('me');
    if(state.authUser){
      const perms = state.authUser.permissions || [];
      state.page = perms.includes('myMeetingActions') ? 'myMeetingActions' : (perms.includes('customers') ? 'customers' : (perms[0] || 'myMeetingActions'));
      const savedLayout = state.authUser.dashboardLayout;
      state.dashboardRows = dashboardRowsFromSaved(savedLayout);
      state.dashboardHidden = (savedLayout && Array.isArray(savedLayout.hidden)) ? savedLayout.hidden.slice() : [];
    }
  }catch(e){ state.authUser = null; }
}
function hasPerm(pageId){
  if(!state.authUser) return false;
  if(state.authUser.roleId === 'admin') return true;
  return !!(state.authUser.permissions && state.authUser.permissions.includes(pageId));
}
function hasAnyPerm(ids){ return ids.some(id=>hasPerm(id)); }
/* ---- دسترسی‌های جزئی (افزودن/ویرایش/حذف/...) — کلیدها همان PAGE_CAPS هستند: «page__cap» ---- */
function can(pid, k){ return hasPerm(`${pid}__${k}`); }
/* تسک‌ها در چند صفحه تغییر وضعیت/گزارش می‌گیرند؛ دسترسیِ همان صفحه‌ای که کاربر در آن است ملاک است */
function taskCap(k){
  if(state.page==='meetings') return can('meetings', k);
  if(state.page==='meetingActionsAdmin') return can('meetingActionsAdmin', k);
  return can('myMeetingActions', k);
}
function adsCap(k){ return can('ads', k) || can('customers', {add:'addad', edit:'editad', delete:'deletead'}[k]); }
/* هر تابعِ عملیاتی که با onclick صدا زده می‌شود ← شرط دسترسی‌اش (آرگومان‌های خود تابع را می‌گیرد) */
const CAP_GUARDS = {
  // مشتریان / اشخاص
  openCustomerModal: ()=> can('persons','add') || can('sales','add'),
  openCustomerModalForField: ()=> can('persons','add') || can('sales','add'),
  editCustomer: ()=> can('persons','edit'),
  deleteCustomer: ()=> can('persons','delete'),
  handleCustomersUpload: ()=> can('persons','add'),
  // محصولات
  openProductModal: ()=> can('products','add') || can('sales','add'),
  openProductModalForField: ()=> can('products','add'),
  editProduct: ()=> can('products','edit'),
  deleteProduct: ()=> can('products','delete'),
  handleProductsUpload: ()=> can('products','add'),
  openPriceUpdateModal: ()=> can('products','edit'),
  deleteProductCategory: ()=> can('products','edit'),
  // فروش
  openSaleModal: (customerId, editId, viewOnly)=> viewOnly ? true : editId ? can('sales','edit') : (can('sales','add') || can('persons','purchase')),
  editSale: ()=> can('sales','edit'),
  deleteSale: ()=> can('sales','delete'),
  // تبلیغات
  openMktAdModal: ()=> adsCap('add'),
  editMktAd: ()=> adsCap('edit'),
  deleteMktAd: ()=> adsCap('delete'),
  handleMktAdsUpload: ()=> can('customers','adupload') || can('ads','add'),
  downloadMktAdsSheet: ()=> can('customers','addownload') || hasPerm('ads'),
  // کانال‌ها
  openChannelMgmt: ()=> can('customers','channelmgmt'),
  deleteMktChannel: ()=> can('customers','channelmgmt') || hasPerm('mktChannelsAdmin'),
  toggleChannelAcquisition: ()=> can('customers','channelmgmt') || hasPerm('mktChannelsAdmin'),
  saveChannelStatApi: ()=> can('customers','channelstats'),
  handleChannelsUpload: ()=> can('customers','chupload'),
  downloadChannelsSheet: ()=> can('customers','chdownload'),
  // گزارش بازاریابی و فروش
  downloadCustomerReportExcel: ()=> can('customerReports','download'),
  downloadReportPDF: ()=> state.page==='customerReports' ? can('customerReports','pdf') : state.page==='funnel' ? can('funnel','pdf') : true,
  // جلسات
  openMeetingModal: ()=> can('meetings','add'),
  editMeeting: ()=> can('meetings','edit'),
  deleteMeeting: ()=> can('meetings','delete'),
  openMeetingActionModalFor: ()=> can('meetings','addaction'),
  quickAddActionForMeeting: ()=> can('meetings','addaction'),
  // تسک‌ها
  openMeetingActionModal: ()=> state.page==='meetingActionsAdmin' ? can('meetingActionsAdmin','add') : state.page==='meetings' ? can('meetings','addaction') : (can('myMeetingActions','add') || can('meetingActionsAdmin','add')),
  openActionModalWithOrigin: ()=> state.page==='okr' ? can('okr','addaction') : can('meetingActionsAdmin','add'),
  editMeetingAction: ()=> state.page==='meetings' ? can('meetings','addaction') : can('meetingActionsAdmin','edit'),
  deleteMeetingAction: id=> canDeleteTask(id),
  deleteMeetingActionInline: id=> canDeleteTask(id),
  setTaskStatus: ()=> taskCap('status'),
  quickSetActionStatus: ()=> taskCap('status'),
  toggleActionDoneQuick: ()=> taskCap('status'),
  saveTaskNote: ()=> taskCap('report'),
  // اهداف
  openObjectiveModal: ()=> can('okr','addobj'),
  editObjective: ()=> can('okr','editobj'),
  deleteObjective: ()=> can('okr','deleteobj'),
  openKrModal: ()=> can('okr','addkr'),
  editKrProgress: ()=> can('okr','editkr'),
  deleteKr: ()=> can('okr','deletekr'),
  // فرایندها
  openActivityModal: (parentId)=> parentId ? can('activities','addstep') : can('activities','add'),
  editActivity: ()=> can('activities','edit'),
  deleteActivity: ()=> can('activities','delete'),
  actStepPointerDown: ()=> can('activities','edit'),
  openChecklistEditor: ()=> can('activities','edit'),
  openFieldBuilder: ()=> can('activities','edit'),
  openProtocolEditor: ()=> can('activities','protocol'),
  saveProtocolEditor: ()=> can('activities','protocol'),
  editProtoTitle: ()=> can('activities','protocol'),
  openProtocolBankModal: ()=> can('activities','protocol'),
  deleteProtocolBankRow: ()=> can('activities','protocol'),
  openFormLinkModal: ()=> can('activities','protocol'),
  setProtocolForm: ()=> can('activities','protocol'),
  openProtocolImport: ()=> can('activities','protocol'),
  referRunStep: ()=> can('activities','refer'),
  openLogModal: ()=> can('activityCalendar','log'),
  openProcessModal: ()=> can('processes','add'),
  editProcess: ()=> can('processes','edit'),
  deleteProcess: ()=> can('processes','delete'),
  // کاربران و نقش‌ها
  openUserModal: ()=> can('users','adduser'),
  editUser: ()=> can('users','edituser'),
  deleteUser: ()=> can('users','deleteuser'),
  toggleUserActive: ()=> can('users','userstatus'),
  openRoleModal: ()=> can('users','addrole'),
  editRole: ()=> can('users','editrole'),
  deleteRole: ()=> can('users','deleterole'),
  openPermsEditor: ()=> can('users','permissions'),
  togglePermission: ()=> can('users','permissions'),
  toggleRowAllPerms: ()=> can('users','permissions'),
  toggleGroupPerms: ()=> can('users','permissions'),
  // توسعه نرم‌افزار
  setFeedbackStatus: ()=> can('feedbackAdmin','status'),
  openResolveFeedbackModal: ()=> can('feedbackAdmin','status'),
  // صفحه‌های قدیمی
  triggerUpload: ()=> can('dataentry','upload'),
  handleUploadFile: ()=> can('dataentry','upload'),
  downloadSheet: ()=> can('dataentry','download'),
  onChanInput: ()=> can('dataentry','edit'),
  downloadReportExcel: ()=> state.page==='funnel' ? can('funnel','download') : true,
};
function capDeniedToast(){ showToast('دسترسی این کار را ندارید'); }
/* بعد از تعریف همهٔ توابع، هر تابعِ بالا با بررسی دسترسی پیچیده می‌شود (هم onclickها و هم فراخوانی‌های داخلی) */
function installCapGuards(){
  Object.keys(CAP_GUARDS).forEach(name=>{
    const orig = window[name];
    if(typeof orig!=='function' || orig.__capGuarded) return;
    const guarded = function(...args){
      if(!CAP_GUARDS[name](...args)){ capDeniedToast(); return; }
      return orig.apply(this, args);
    };
    guarded.__capGuarded = true;
    window[name] = guarded;
  });
}
/* دکمه‌ها/کنترل‌هایی که عملیاتِ بدون دسترسی را صدا می‌زنند پنهان یا غیرفعال می‌شوند (بعد از هر رندر) */
function applyCapVisibility(root){
  const names = Object.keys(CAP_GUARDS);
  const re = new RegExp('(?:^|[^A-Za-z0-9_$.])(' + names.join('|') + ')\\(([^()]*)\\)', 'g');
  const argsCache = {};
  const deniedCall = (name, argText)=>{
    let args = [];
    if(argText.trim()){
      if(!(argText in argsCache)){ try{ argsCache[argText] = Function('event', `return [${argText}];`)(undefined); }catch(e){ argsCache[argText] = null; } }
      if(argsCache[argText]) args = argsCache[argText];
    }
    try{ return !CAP_GUARDS[name](...args); }catch(e){ return false; }
  };
  (root||document).querySelectorAll('[onclick],[onchange],[onblur],[onpointerdown]').forEach(el=>{
    const code = [el.getAttribute('onclick'), el.getAttribute('onchange'), el.getAttribute('onblur'), el.getAttribute('onpointerdown')].filter(Boolean).join(';');
    let denied = false, m;
    re.lastIndex = 0;
    while(!denied && (m = re.exec(code))) denied = deniedCall(m[1], m[2]);
    if(!denied) return;
    const tag = el.tagName;
    if(tag==='BUTTON' || tag==='A' || el.classList.contains('pg-select-item')) el.style.display = 'none';
    else if(tag==='INPUT' || tag==='SELECT' || tag==='TEXTAREA') el.disabled = true;
    else if(el.classList.contains('desk-check') || el.getAttribute('onpointerdown')){ el.style.opacity = '.35'; el.style.cursor = 'default'; }
  });
}

/* ساختار واحد بالای صفحه‌های دارای جدول: خط ۱ عنوان (راست)؛ خط ۲ تب‌ها (راست) و ابزارها/فیلترها/افزودن (چپ) */
function plusify(html){
  return String(html).replace(/<button class="btn(?: small)?" ([^>]*?)>\+\s*([^<]*)<\/button>/g, (m, attrs, label)=>`<button class="btn-add" title="${label.trim()}" ${attrs}>${ICO.plus}</button>`);
}
let HUB_CTX = null;
function pageShell(o){
  const h = HUB_CTX;
  const title = h ? h.title : o.title;
  let tabs = (h ? h.tabs : '') + (o.tabs||'');
  if(h) h.used = true;
  /* تنظیمات › جدول‌ها: «دکمهٔ افزودن» و «انتخاب حالت نمایش» برای جدول(های) همین صفحه قابل خاموش‌کردن‌اند */
  const keys = [...String(o.body||'').matchAll(/id="dt-src-([\w-]+)"/g)].map(m=>m[1]).concat(o.tableKey ? [o.tableKey] : []);
  let tools = plusify(o.tools||'');
  if(keys.some(k=>tableCfg(k,'add',true)===false)) tools = tools.replace(/<button class="btn-add"[^>]*>[\s\S]*?<\/button>/g, '');
  if(keys.some(k=>tableCfg(k,'views',true)===false)){
    tools = tools.replace(/<div class="inv-mode mk-view dt-views">[\s\S]*?<\/div>/g, '');
    if(o.viewTabs) tabs = tabs.replace(o.viewTabs, '');
  }
  return `<div class="pg-title">${title}</div>
  ${(tabs || tools) ? `<div class="pg-bar"><div class="pg-tabs">${tabs}</div><div class="pg-tools">${tools}</div></div>` : ''}
  ${o.body||''}`;
}
/* تب استاندارد: تنها سازندهٔ ردیف تب‌های صفحه — tabs = [[id, label], ...] */
function stdTabsHtml(tabs, active, setter){
  tabs = menuApplyTabs(tabs, setter);
  if(tabs.length && !tabs.some(t=>t[0]===active) && typeof window[setter]==='function') setTimeout(()=>window[setter](tabs[0][0]), 0);
  return tabs.map(([id,label])=>`<button class="chip-filter ${active===id?'active':''}" onclick="${setter}('${id}')">${label}</button>`).join('');
}
function hubRender(title, tabsHtml, subFn){
  HUB_CTX = { title, tabs:tabsHtml, used:false };
  let html;
  try{ html = subFn(); }
  finally{ var used = HUB_CTX.used; HUB_CTX = null; }
  return used ? html : pageShell({ title, tabs:tabsHtml, tools:'', body:stripPageTitle(html) });
}
function stripPageTitle(html){ return html.replace(/<div class="page-title-top">[\s\S]*?<\/div>/, ''); }
/* ======================= کمپین‌ها ======================= */
function campaignProcess(){ return PROCESS_RUN_PAGES.campaigns.getProc(); }
function occursToday(a, today){
  const t = a.scheduleType;
  if(t==='daily') return true;
  if(t==='weekly') return a.weekday === getTodayWeekdayFa();
  if(t==='monthly') return a.monthDay ? parseFa(a.monthDay)===parseFa(today.day) : false;
  if(t==='yearly') return !!a.monthDay && a.schMonth===today.month && parseFa(a.monthDay)===parseFa(today.day);
  if(t==='on') return !!a.schDay && a.schYear===today.year && a.schMonth===today.month && parseFa(a.schDay)===parseFa(today.day);
  return false;
}
async function materializeScheduledTasks(){
  try{
    await Promise.all([loadActivities(), loadUsersAndRoles(), loadMeetingActions()]);
    const today = getCurrentPersianYMD();
    let created = 0;
    for(const a of ACTIVITIES){
      if(a.parentId || a.type!=='process' || !a.active) continue;
      if(sortedSteps(a.id).length) continue;
      if(!occursToday(a, today)) continue;
      const users = APP_USERS.filter(u=>u.active && u.roleId===a.ownerRoleId);
      if(users.length!==1) continue;
      const exists = MEETING_ACTIONS.some(t=>t.originType==='activity_process' && t.sourceActivityId===a.id
        && t.schYear===today.year && t.schMonth===today.month && parseFa(t.schDay)===parseFa(today.day));
      if(exists) continue;
      await saveMeetingActionApi({
        originType:'activity_process', sourceActivityId:a.id, meetingId:null, processId:null, krId:null,
        department:a.department, title:a.title, description:a.title, protocol:a.protocol||'',
        kpi:a.kpi||'', ownerId:users[0].id, observerId:null, stepOrder:null,
        scheduleType:'on', schYear:today.year, schMonth:today.month, schDay:today.day,
        weekday:'', monthDay:'', schTime:'', status:'pending',
      });
      created++;
      await loadMeetingActions();
    }
    return created;
  }catch(e){ return 0; }
}
function setMarketingHubTab(t){ state.marketingHubTab = t; render(); }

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
function fmtTomanShort1(n){
  n = n||0;
  if(n>=1e9) return (n/1e9).toLocaleString('fa-IR',{minimumFractionDigits:1,maximumFractionDigits:1})+'م';
  if(n>=1e6) return (n/1e6).toLocaleString('fa-IR',{minimumFractionDigits:1,maximumFractionDigits:1})+'م';
  return fmtNum(n);
}
function funnelStageValues(from, to){
  const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
  let visitors=0, leads=0;
  YEARS.forEach(year=>{ MONTHS.forEach(m=>{
    if(!monthOverlapsRange(year, m, from, to)) return;
    acqChannels.forEach(ch=>{ const s = channelStatFor(ch.id, year, m); visitors += s.visitors; leads += s.leads; });
  }); });
  const periodCustomers = CUSTOMERS.filter(c=> c.acqYear && c.channelId && dateInRange(c.acqYear, c.acqMonth, c.acqDay||'۱', from, to));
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

function pageMarketingHub(){
  const tabs = [];
  if(hasAnyPerm(['ads','customers','sales'])) tabs.push(['salesFunnel','قیف فروش']);
  if(hasPerm('ads')) tabs.push(['ads','تبلیغات']);
  if(hasPerm('campaigns')) tabs.push(['campaigns','کمپین‌ها']);
  if(hasPerm('customers')) tabs.push(['channels','کانال‌ها']);
  if(hasPerm('customerReports')) tabs.push(['reports','گزارش‌ها']);
  let tab = state.marketingHubTab;
  if(!tab || !tabs.find(t=>t[0]===tab)) tab = tabs[0] ? tabs[0][0] : 'ads';
  const tabsHtml = stdTabsHtml(tabs, tab, 'setMarketingHubTab');
  return hubRender('بازاریابی', tabsHtml, ()=> tab==='salesFunnel' ? pageSalesFunnel() : (tab==='campaigns' ? pageCampaignsTab() : (tab==='channels' ? pageCustomers() : (tab==='reports' ? pageCustomerReports() : pageAds()))));
}
function setSalesHubTab(t){ state.salesHubTab = t; render(); }
function pageSalesHub(){
  const tabs = [];
  if(hasPerm('sales')) tabs.push(['sales','فروش‌ها']);
  if(hasPerm('persons')) tabs.push(['persons','اشخاص']);
  if(hasPerm('products')) tabs.push(['products','محصولات']);
  let tab = state.salesHubTab;
  if(!tab || !tabs.find(t=>t[0]===tab)) tab = tabs[0] ? tabs[0][0] : 'sales';
  const tabsHtml = stdTabsHtml(tabs, tab, 'setSalesHubTab');
  return hubRender('فروش', tabsHtml, ()=> tab==='persons' ? pagePersons() : (tab==='products' ? pageProducts() : pageSales()));
}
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
  if(col.type==='money'){ const n = parseFa(val); return n ? fmtNum(n) : String(val); }
  return String(val);
}
function processRunBadge(data){ return statusBadge3(data && data.status); }
function processRunListPageHtml(opts){
  const { title, tableKey, proc, canManage, itemLabel, emptyProcMsg, emptyListMsg } = opts;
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
    items = ACTIVITY_LOGS.filter(l=>l.activityId===proc.id && l.result).map(l=>{ let d={}; try{ d=JSON.parse(l.result); }catch(e){} return {log:l, data:d}; })
      .filter(x=>x.data && !Array.isArray(x.data) && x.data.status)
      .filter(x=>{ const [y,m,d] = (x.log.date||'').split('-'); return !y || dateInRange(y, m, d||'۱', rf, rt); })
      .sort((a,b)=>b.log.id-a.log.id);
  }
  const fieldCols = proc ? processRunFieldColumns(proc.id) : [];
  const nameOf = it => runLogTitle(it.log);
  const cols = [
    { id:'name', label:'عنوان', align:'right', strong:true, sort:nameOf, filter:true, text:nameOf, cell:it=>nameOf(it) },
    ...fieldCols.map(col=>({ id:`f:${col.stepId}:${col.fid}`, label:col.label, keepDigits:/عنوان|نام/.test(col.label||'') || col.src==='customers', text:it=>processRunFieldCell(it.data, col),
      cell:it=> col.src==='customers' ? customerNamesLinkHtml(processRunFieldCell(it.data, col)) : processRunFieldCell(it.data, col) })),
    { id:'status', label:'وضعیت', cell:it=>processRunBadge(it.data) },
  ];
  const view = state['runView_'+tableKey]==='board' ? 'board' : 'list';
  return pageShell({ title, tools: dateFilterDropdownHtml(dk) + viewToggleHtml(view, `setRunView('${tableKey}','%V%')`) + (view==='list'? dtSearchBoxHtml(tableKey, cols) : '') + (canManage && proc ? `<button class="btn" onclick="startProcessRunNew('${tableKey}')">+ ${itemLabel} جدید</button>` : ''), body:`
  ${proc ? '' : `<div class="dt-empty-box" style="margin-bottom:14px">${ICO.inbox}<span>${emptyProcMsg}</span></div>`}
  ${view==='board' ? runBoardHtml(proc, items, nameOf) : dentikTable(tableKey, { cols, list:items, emptyText:emptyListMsg,
    rowClick: it=>`openActivityRunLog(${it.log.id})` })}
  ${activityRunModalHtml()}` });
}
function setRunView(tableKey, v){ state['runView_'+tableKey] = v; render(); }
/* انتخاب حالت نمایش جدول‌های مرحله‌دار: لیست / کانبان (از تنظیمات › جدول‌ها قابل پنهان‌کردن: «انتخاب حالت نمایش») */
function viewToggleHtml(cur, expr, opts){
  opts = opts || [['list','لیست'],['board','کانبان']];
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
function runBoardHtml(proc, items, nameOf){
  if(!proc) return '';
  const steps = sortedSteps(proc.id);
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
    return `<div class="mk-card run-card" onclick="openActivityRunLog(${it.log.id})" ${hint? `data-hint="${esc(hint).replace(/\n/g,'&#10;')}"` : ''}>
      <div class="mk-card-t">${nameOf(it)}</div>
      ${sub.length? `<div class="run-sub">${sub.map(x=>`<span>${esc(x)}</span>`).join('<i>·</i>')}</div>` : ''}</div>`;
  };
  return `<div class="mk-board" style="grid-template-columns:repeat(${cols.length},minmax(150px,1fr))">${cols.map(c=>`<div class="mk-col">
    <div class="mk-col-h"><span>${c.label}</span><span class="num mk-col-n">${fmtNum((by[c.id]||[]).length)}</span></div>
    ${(by[c.id]||[]).map(card).join('') || '<div class="mk-col-empty">—</div>'}
  </div>`).join('')}</div>`;
}
const PROCESS_RUN_PAGES = {
  services: { getProc: ()=>processBySystemKey('services') || processByTitleMatch('خدمات پس از فروش','خدمات'), notFoundMsg:'فرایند «خدمات» پیدا نشد.', itemLabel:'درخواست خدمات' },
  campaigns: { getProc: ()=>processBySystemKey('campaigns') || processByTitleMatch('برگزاری کمپین بازاریابی','کمپین'), notFoundMsg:'فرایند «برگزاری کمپین بازاریابی» پیدا نشد — از صفحهٔ فرایندها بسازیدش.', itemLabel:'کمپین' },
};
/* عنوان پیش‌فرض هر فرم = نام کوتاه فرم + شمارهٔ بعدی (مثلاً «خدمات ۲۴»، «کمپین ۱۳») */
function nextSeqTitle(label, titles){
  const re = new RegExp('^'+label.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s+([0-9۰-۹]+)$');
  let max = titles.length;
  titles.forEach(t=>{ const m = String(t||'').trim().match(re); if(m) max = Math.max(max, parseFa(m[1])); });
  return `${label} ${faDigits(max+1)}`;
}
function runShortLabel(processId){
  const svc = PROCESS_RUN_PAGES.services.getProc(), cmp = PROCESS_RUN_PAGES.campaigns.getProc();
  if(svc && svc.id===processId) return 'خدمات';
  if(cmp && cmp.id===processId) return 'کمپین';
  return (ACTIVITIES.find(a=>a.id===processId)||{}).title || 'فرم';
}
function processRunLogs(processId){ return ACTIVITY_LOGS.filter(l=>l.activityId===processId && l.result).sort((a,b)=>a.id-b.id); }
function runDataOf(l){ let d={}; try{ d = JSON.parse(l.result||'{}'); }catch(e){} return Array.isArray(d)? {status:'done', steps:d} : (d||{}); }
function nextRunTitle(processId){ return nextSeqTitle(runShortLabel(processId), processRunLogs(processId).map(l=>runDataOf(l).title||'')); }
/* عنوان نمایشی یک اجرا: عنوان ثبت‌شده، وگرنه «نام کوتاه + شمارهٔ ردیف» */
function runLogTitle(l){
  const t = (runDataOf(l).title||'').trim(); if(t) return t;
  const idx = processRunLogs(l.activityId).findIndex(x=>x.id===l.id);
  return `${runShortLabel(l.activityId)} ${faDigits(idx+1)}`;
}
function pageCampaignsTab(){
  const cfg = PROCESS_RUN_PAGES.campaigns;
  return processRunListPageHtml({
    title:'کمپین‌ها', tableKey:'campaigns', proc:cfg.getProc(), canManage:hasPerm('campaigns'), itemLabel:cfg.itemLabel,
    emptyProcMsg:cfg.notFoundMsg, emptyListMsg:'هنوز کمپینی ثبت نشده',
  });
}
function openUnifiedRunDraft(processId, campaignId){
  const steps = newUnifiedRunSteps(processId);
  if(!steps.length){ alert('این فرایند مرحله‌ای ندارد.'); return; }
  ACTIVITY_RUN_STEPS = steps;
  state.activityRunModal = processId;
  state.activityRunLogId = null;
  state.activityRunStatus = 'in_progress';
  state.activityRunCampaignId = campaignId||null;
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
    ACTIVITY_LOGS = await loadActivityLogs();
    render();
  }catch(e){ showToast('خطا در شروع اجرا'); }
}
async function renameProcessRun(logId){
  const log = ACTIVITY_LOGS.find(l=>l.id===logId);
  if(!log) return;
  let data = {}; try{ data = JSON.parse(log.result||'{}'); }catch(e){}
  const title = prompt('عنوان جدید:', data.title||'');
  if(title===null) return;
  data.title = title.trim();
  try{
    await logActivityApi({ id: log.id, activityId: log.activityId, date: log.date, note: log.note, result: JSON.stringify(data) });
    ACTIVITY_LOGS = await loadActivityLogs();
    render();
  }catch(e){ showToast('خطا در ذخیرهٔ عنوان'); }
}
async function deleteProcessRun(logId){
  if(!confirm('این مورد کلاً حذف شود؟')) return;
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
function pageServicesTab(){
  return processRunListPageHtml({
    title:'خدمات', tableKey:'services', proc:servicesProcess(), canManage:hasPerm('services'), itemLabel:PROCESS_RUN_PAGES.services.itemLabel,
    emptyProcMsg:'فرایند «خدمات» تعریف نشده — از صفحهٔ فرایندها آن را بسازید.', emptyListMsg:'هنوز خدماتی ثبت نشده',
  });
}
function setSettingsHubTab(t){ state.settingsHubTab = t; render(); }
function pageSettingsHub(){
  if(state.permsEditorRoleId) return pageShell({ title:'تنظیمات', body: pagePermsEditor(state.permsEditorRoleId) });
  const tabs = [
    ['audit','عملکردها', hasPerm('activityAudit'), settingsActivityAuditHtml],
    ['roles','نقش‌ها', hasPerm('roles'), ()=>settingsUsersRolesHtml(false, true)],
    ['users','کاربرها', hasPerm('users'), ()=>settingsUsersRolesHtml(true, false)],
    ['units','واحدها', hasPerm('businessUnits'), ()=>settingsBusinessHtml(true, false, false)],
    ['channels','کانال‌ها', hasPerm('mktChannelsAdmin'), ()=>settingsBusinessHtml(false, true, false)],
    ['adTypes','روش‌های تبلیغات', hasPerm('adTypesSettings'), ()=>settingsBusinessHtml(false, false, true)],
    ['tables','جدول‌ها', hasPerm('tablesSettings'), settingsTablesHtml],
    ['menus','منوها', hasPerm('menuSettings'), settingsMenusHtml],
    ['calendar','تقویم‌ها', hasPerm('settingsCalendar'), settingsCalendarHtml],
    ['database','دیتابیس', !!state.authUser && state.authUser.roleId==='admin', settingsDatabaseHtml],
  ].filter(t=>t[2]);
  let tab = state.settingsHubTab;
  if(!tabs.find(t=>t[0]===tab)) tab = tabs[0] ? tabs[0][0] : '';
  const cur = tabs.find(t=>t[0]===tab);
  const tabsHtml = stdTabsHtml(tabs, tab, 'setSettingsHubTab');
  return pageShell({ title:'تنظیمات', tabs:tabsHtml, body: cur ? cur[3]() : '' });
}
function settingsUsersRolesHtml(showUsers, showRoles){
  if(state.permsEditorRoleId) return pagePermsEditor(state.permsEditorRoleId);
  const userCols = [
    { id:'name', label:'نام کامل', align:'right', strong:true, sort:u=>u.fullName, filter:true, text:u=>u.fullName, cell:u=>u.fullName },
    { id:'username', label:'نام کاربری', align:'right', sort:u=>u.username, filter:true, text:u=>u.username, cell:u=>`<span class="num">${u.username}</span>` },
    { id:'role', label:'نقش', align:'right', sort:u=>(roleById(u.roleId)||{}).name||'', cell:u=>(roleById(u.roleId)||{}).name||'—' },
    { id:'dept', label:'واحد', align:'right', sort:u=>u.department||'', cell:u=>u.department||'—' },
    { id:'status', label:'وضعیت', align:'right', sort:u=>u.active?0:1, cell:u=>`<span class="status ${u.active?'green':'gray'}"><span class="dot"></span>${u.active?'فعال':'غیرفعال'}</span>` },
  ];
  const roleCols = [
    { id:'name', label:'نقش', align:'right', strong:true, sort:ro=>ro.name, filter:true, text:ro=>ro.name, cell:ro=>ro.name },
    { id:'users', label:'کاربران', width:110, sort:ro=>APP_USERS.filter(u=>u.roleId===ro.id).length, cell:ro=>{ const n = APP_USERS.filter(u=>u.roleId===ro.id).length; return n? `${fmtNum(n)} کاربر` : '—'; } },
  ];
  const usersBlock = showUsers ? `<div>
    <div class="toolbar-row"><div class="settings-h">کاربرها</div><span style="flex:1"></span>${dtSearchBoxHtml('users', userCols)}<button class="btn-add" title="ثبت کاربر" onclick="openUserModal()">${ICO.plus}</button></div>
    ${dentikTable('users', { cols:userCols, list:APP_USERS, emptyText:'کاربری نیست', rowClick:u=>`editUser('${u.id}')` })}
  </div>` : '';
  const rolesBlock = showRoles ? `<div>
    <div class="toolbar-row"><div class="settings-h">نقش‌ها</div><span style="flex:1"></span>${dtSearchBoxHtml('roles', roleCols)}<button class="btn-add" title="ثبت نقش" onclick="openRoleModal()">${ICO.plus}</button></div>
    ${dentikTable('roles', { cols:roleCols, list:ROLES, emptyText:'نقشی نیست', actionsWidth:84, rowClick:ro=>`editRole('${ro.id}')`,
      rowActions:ro=>`<td class="dt-actions" style="white-space:nowrap" onclick="event.stopPropagation()">
          <button class="icon-only-btn" title="مشاهدهٔ نرم‌افزار با نمای این نقش (تب جدید)" style="width:30px;height:30px" onclick="openRolePreview('${ro.id}')">${ICO.eye}</button>
          <button class="icon-only-btn" title="تنظیم دسترسی‌ها" style="width:30px;height:30px" onclick="openPermsEditor('${ro.id}')">${ICO.settings}</button></td>` })}
  </div>` : '';
  return usersBlock + rolesBlock;
}
function settingsDragHandleCol(){
  return { id:'drag', label:'', width:26, align:'right', cell:()=>`<span style="cursor:grab;color:#b5b5b0;display:inline-flex" title="بکشید و رها کنید">${DRAG_GRIP_SVG}</span>` };
}
function settingsBusinessHtml(showUnits, showChannels, showAdTypes){
  const nameCol = label => ({ id:'name', label, align:'right', strong:true, sort:x=>x.name, filter:true, text:x=>x.name, cell:x=>x.name });
  const dragAttrs = (varName, dropFn) => x=>`draggable="true" ondragstart="${varName}=${x.id}" ondragover="event.preventDefault()" ondrop="${dropFn}(event,${x.id})"`;
  const block = (title, key, kind, cols, list, dragVar, dropFn, emptyText, hint) => `<div>
    <div class="toolbar-row"><div class="settings-h">${title}</div><span style="flex:1"></span>${dtSearchBoxHtml(key, cols)}<button class="btn-add" title="ثبت ${SIMPLE_ENTITIES[kind].entity}" onclick="openSimpleForm('${kind}')">${ICO.plus}</button></div>
    ${dentikTable(key, { cols:[settingsDragHandleCol(), ...cols], list, emptyText, rowAttrs:dragAttrs(dragVar, dropFn), rowClick:x=>`openSimpleForm('${kind}',${x.id})` })}
    ${hint? `<div class="de-hint">${hint}</div>` : ''}
  </div>`;
  const out = [];
  if(showUnits) out.push(block('واحدها','businessUnits','unit',[nameCol('نام واحد')],BUSINESS_UNITS,'buDragId','buDrop','هنوز واحدی تعریف نشده','ترتیب واحدها در همهٔ صفحات اپ (فرم‌ها، فیلترها) بر همین اساس چیده می‌شود.'));
  if(showChannels) out.push(block('کانال‌ها','mktChannels','channel',[nameCol('نام'), { id:'acq', label:'کانال جذب', width:110, sort:c=>c.isAcquisition?0:1, cell:c=>c.isAcquisition? 'بله' : '—' }],MKT_CHANNELS,'chDragId','chDrop','هنوز موردی تعریف نشده','کانال جذب یعنی لیدهای این کانال در گزارش جامع محاسبه شود — و در فرم مشتری، به‌عنوان «شیوه آشنایی» انتخاب می‌شود.'));
  if(showAdTypes) out.push(block('روش‌های تبلیغات','adTypes','adType',[nameCol('روش تبلیغ')],AD_TYPES_LIST,'atDragId','atDrop','هنوز روشی تعریف نشده',''));
  return out.join('');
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
    save: async (id, d)=>{ await saveProductCategoryApi(id? {id, name:d.name} : {name:d.name}); await Promise.all([loadProductCategories(), loadProducts()]); } },
  adType: { entity:'روش تبلیغ', plural:'روش‌های تبلیغات', list:()=>AD_TYPES_LIST, placeholder:'مثلاً: استوری اینستاگرام', del:'deleteAdType',
    save: async (id, d)=>{ await saveAdTypeApi(id? {id, name:d.name} : {name:d.name}); await Promise.all([loadAdTypes(), loadMktAds()]); } },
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
  try{ await def.save(f.id, d); state.simpleForm = null; render(); dentikToast(f.id? 'ذخیره شد' : `${def.entity} اضافه شد`); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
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
function renameProductCategory(id){ openSimpleForm('category', id); }
/* نام‌های قدیمی — همه به همان فرم استاندارد می‌روند */
function openAdTypeAddModal(){ openSimpleForm('adType'); }
function openBusinessUnitAddModal(){ openSimpleForm('unit'); }
function openMktChannelAddModal(){ openSimpleForm('channel'); }
function renameBusinessUnit(id){ openSimpleForm('unit', id); }
function renameMktChannel(id){ openSimpleForm('channel', id); }
function renameAdType(id){ openSimpleForm('adType', id); }
function settingsCalendarHtml(){
  return `<div class="card card-pad" style="max-width:640px">
    <div class="settings-h" style="margin-bottom:6px">تقویم‌ها</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:16px">این تقویم‌ها تنها نسخهٔ مرجع‌اند. هر جا در نرم‌افزار تقویم لازم باشد از همین‌ها استفاده می‌شود و هر تغییری در آن‌ها، در همهٔ جاها اعمال می‌شود. ردیف ساعت در پایین آن‌ها دلخواه است.</div>
    <div style="display:flex;gap:24px;flex-wrap:wrap;align-items:flex-start">
      <div><div class="tk-side-label">بازه‌ای، با ساعت</div>${dateFilterDropdownHtml('calRef', {time:true})}</div>
      <div><div class="tk-side-label">تک‌روزه</div>${dateFilterDropdownHtml('calRefSingle', {single:true, time:true})}</div>
      <div><div class="tk-side-label">تکرارپذیر</div>${scheduleFieldHtml('calRefSched', null)}</div>
    </div>
  </div>`;
}
/* ---- تنظیمات › دیتابیس: بکاپ و به‌روزرسانی (فقط مدیر؛ موتور: database/lib.php) ----
   به‌روزرسانی همیشه اول بکاپ می‌گیرد و فقط تغییرهای «اضافه‌کردنی» را اجرا می‌کند؛ هیچ داده‌ای حذف نمی‌شود. */
let DB_STATUS = null;
async function loadDbStatus(){
  try{ DB_STATUS = await api('db_status'); }catch(e){ DB_STATUS = { error:e.message }; }
  render();
}
function dbSizeLabel(b){ return b>=1048576 ? faDigits((b/1048576).toFixed(1))+' مگابایت' : fmtNum(b/1024)+' کیلوبایت'; }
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
    const r = await api('db_migrate', {method:'POST', body:{}});
    const changes = Object.entries(r.changes||{}).map(([t,c])=>`${t}: ${fmtNum(c.before)} ← ${fmtNum(c.after)}`).join('، ');
    state.dbResult = { ok:!(r.lost||[]).length, text:[r.message, r.backup? 'بکاپ: '+r.backup : '', (r.applied||[]).length? 'اعمال شد: '+r.applied.join('، ') : '', changes? 'تغییر تعداد ردیف‌ها: '+changes : ''].filter(Boolean).join(' — ') };
  }catch(e){ state.dbResult = { ok:false, text:e.message }; }
  state.dbBusy = null; await loadDbStatus();
}
function settingsDatabaseHtml(){
  if(!DB_STATUS){ loadDbStatus(); return `<div class="card card-pad" style="color:var(--ink-faint)">در حال خواندن وضعیت دیتابیس…</div>`; }
  if(DB_STATUS.error) return `<div class="card card-pad" style="color:var(--red)">${DB_STATUS.error}</div>`;
  const pending = DB_STATUS.pending||0, busy = state.dbBusy, res = state.dbResult;
  const rows = (DB_STATUS.migrations||[]).map(m=>`<tr>
      <td class="num" style="padding:8px 10px">${faDigits(m.version)}</td><td style="padding:8px 10px">${m.name}</td>
      <td style="padding:8px 10px">${m.applied ? `<span class="status green"><span class="dot"></span>اعمال‌شده</span> <span class="num" style="color:var(--ink-faint);font-size:11.5px">${faDigits(m.appliedAt||'')}</span>` : `<span class="status amber"><span class="dot"></span>در انتظار</span>`}
        ${m.changed ? `<span class="status red" title="این فایل بعد از اجرا تغییر کرده است"><span class="dot"></span>فایل تغییر کرده</span>` : ''}</td></tr>`).join('');
  const backups = (DB_STATUS.backups||[]).map(b=>`<tr><td class="num" style="padding:8px 10px;direction:ltr;text-align:right">${b.file}</td><td class="num" style="padding:8px 10px">${faDigits(b.at)}</td><td class="num" style="padding:8px 10px">${dbSizeLabel(b.bytes)}</td></tr>`).join('');
  return `<div class="card card-pad" style="max-width:820px">
    <div class="settings-h" style="margin-bottom:6px">به‌روزرسانی دیتابیس</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:14px">هر به‌روزرسانی اول یک بکاپ کامل می‌گیرد و فقط تغییرهای «اضافه‌کردنی» (جدول، ستون یا ردیف تازه) را اجرا می‌کند. دستورهای حذف یا تغییر داده پیش از اجرا رد می‌شوند و بعد از اجرا تعداد ردیف همهٔ جدول‌ها با قبل مقایسه می‌شود.</div>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px">
      <button class="btn" ${pending&&!busy?'':'disabled style="opacity:.45;cursor:default"'} onclick="dbRunMigrate()">${busy==='migrate' ? 'در حال به‌روزرسانی…' : pending ? `بکاپ و اعمال ${fmtNum(pending)} تغییر` : 'تغییری در انتظار نیست'}</button>
      <button class="btn secondary" ${busy?'disabled style="opacity:.45;cursor:default"':''} onclick="dbRunBackup()">${busy==='backup' ? 'در حال بکاپ…' : 'بکاپ همین حالا'}</button>
    </div>
    ${res ? `<div style="font-size:12.5px;line-height:2;margin-bottom:14px;color:${res.ok?'var(--green)':'var(--red)'}">${res.text}</div>` : ''}
    <table style="width:100%;border-collapse:collapse;font-size:12.5px;margin-bottom:22px"><thead><tr style="color:var(--ink-soft);text-align:right"><th style="padding:8px 10px">شماره</th><th style="padding:8px 10px">تغییر</th><th style="padding:8px 10px">وضعیت</th></tr></thead><tbody>${rows || '<tr><td colspan="3" style="padding:10px;color:var(--ink-faint)">فایل تغییری پیدا نشد</td></tr>'}</tbody></table>
    <div class="settings-h" style="margin-bottom:6px">بکاپ‌ها</div>
    <div style="font-size:12.5px;color:var(--ink-soft);line-height:2;margin-bottom:8px">بکاپ‌ها بیرون از public_html (پوشهٔ backups در هاست) نگه داشته می‌شوند و از اینترنت در دسترس نیستند. ${fmtNum(10)} بکاپ آخر نگه داشته می‌شود.</div>
    <table style="width:100%;border-collapse:collapse;font-size:12.5px"><thead><tr style="color:var(--ink-soft);text-align:right"><th style="padding:8px 10px">فایل</th><th style="padding:8px 10px">زمان</th><th style="padding:8px 10px">حجم</th></tr></thead><tbody>${backups || '<tr><td colspan="3" style="padding:10px;color:var(--ink-faint)">هنوز بکاپی گرفته نشده</td></tr>'}</tbody></table>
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
  }catch(e){ AUDIT_LOG = []; showToast('خطا در دریافت عملکردها'); }
  render();
}
function setAuditFilterMode(m){ state.auditFilterMode = m; state.auditPage = 1; loadAuditLog(); }
function setAuditFilterUser(v){ state.auditFilterUser = v; state.auditPage = 1; loadAuditLog(); }
function setAuditPage(p){ state.auditPage = p; render(); }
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
  const pageSize = 50;
  const totalPages = Math.max(1, Math.ceil(AUDIT_LOG.length / pageSize));
  const page = Math.min(Math.max(1, state.auditPage||1), totalPages);
  const pageItems = AUDIT_LOG.slice((page-1)*pageSize, page*pageSize);
  const rows = pageItems.map(l=>{
    const clickable = !!auditRowNavPage(l.action);
    return `<div class="desk-row" style="cursor:${clickable?'pointer':'default'}" ${clickable?`onclick="openAuditRowTarget(${l.id})"`:''}>
      <div class="desk-title" style="flex:none;font-weight:700">${l.user_name||'—'}</div>
      <div class="desk-meta">${l.label||l.action}${l.entity_label?` — ${l.entity_label}`:''}</div>
      <div style="flex:1"></div>
      ${(()=>{ const t = isoToFaDateTime(l.created_at); return `<div class="desk-meta audit-when"><span class="num">${t.date}</span>${t.time? `<span class="audit-time num">${t.time}</span>` : ''}</div>`; })()}
    </div>`;
  }).join('');
  const pager = totalPages>1 ? `<div class="dt-foot" style="justify-content:center !important;margin-top:14px">${pagerHtml(page, totalPages, p=>`setAuditPage(${p})`)}<span class="pg-of">صفحهٔ ${fmtNum(page)} از ${fmtNum(totalPages)}</span></div>` : '';
  return `<div class="card card-pad">
    <div class="settings-h" style="margin-bottom:14px">عملکردها</div>
    <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-bottom:16px">
      ${modes.map(([k,l])=>`<button class="chip-filter ${mode===k?'active':''}" onclick="setAuditFilterMode('${k}')">${l}</button>`).join('')}
      ${pgSelectHtml('auditUser', [['all','همهٔ کاربران'], ...APP_USERS.map(u=>[String(u.id), u.fullName])], state.auditFilterUser||'all', "setAuditFilterUser('%V%')")}
      ${mode==='custom' ? dateFilterDropdownHtml('audit', Object.assign({ onPick:(from,to)=>setAuditCustomRange(from,to) },
          state.auditRangeMode ? {} : { label:'انتخاب بازه' })) : ''}
    </div>
    ${AUDIT_LOG.length ? `<div class="desk-list">${rows}</div>${pager}` : `<div class="dt-empty-box">${ICO.inbox}<span>فعالیتی برای این فیلتر یافت نشد</span></div>`}
  </div>`;
}
async function doLogin(){
  const username = document.getElementById('login-username').value.trim();
  const password = document.getElementById('login-password').value;
  state.loginError = '';
  try{
    const user = await api('login', {method:'POST', body:{username, password}});
    state.authUser = user;
    state.page = user.permissions.includes('myMeetingActions') ? 'myMeetingActions' : (user.permissions.includes('customers') ? 'customers' : (user.permissions[0] || 'myMeetingActions'));
    await Promise.all([loadChannelDataFromServer(), loadAds(), loadCustomers(), loadMktChannels(), loadChannelStats(), loadMktAds(), loadMeetings(), loadMeetingActions(), loadMeetingActionLogs(), loadUsersAndRoles(), loadBusinessUnits()]);
    render();
    if(state.page==='myMeetingActions') maybeLoadDashboardData().then(render);
    materializeScheduledTasks().then(n=>{ if(n) render(); });
    loadTableSettings().then(render);
  }catch(e){ state.loginError = e.message || 'ورود ناموفق بود'; render(); }
}
async function doLogout(){
  try{ await api('logout', {method:'POST'}); }catch(e){}
  state.authUser = null;
  render();
}
function pageLogin(){
  return `
  <div style="width:100%;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#FBFBFA">
    <div class="login-card">
      <img src="dentik.png" alt="dentik" style="height:69px;margin:0 auto 20px;display:block"/>
      ${state.loginError? `<div style="background:var(--red-bg);color:var(--red);padding:10px;border-radius:4px;font-size:12.5px;margin-bottom:14px;text-align:center">${state.loginError}</div>` : ''}
      <div class="field" style="text-align:right"><label>نام کاربری</label><input id="login-username" style="text-align:right" onkeydown="if(event.key==='Enter')doLogin()"/></div>
      <div class="field" style="text-align:right"><label>رمز عبور</label><input id="login-password" type="password" style="text-align:right" onkeydown="if(event.key==='Enter')doLogin()"/></div>
      <button class="btn" style="width:100%;margin-top:6px" onclick="doLogin()">ورود</button>
    </div>
  </div>`;
}

function fmtNum(n){ return Math.round(n||0).toLocaleString('fa-IR'); }
function fmtToman(n){
  n = n||0;
  if(n>=1e9) return (n/1e9).toLocaleString('fa-IR',{maximumFractionDigits:2})+' میلیارد تومان';
  if(n>=1e6) return (n/1e6).toLocaleString('fa-IR',{maximumFractionDigits:1})+' میلیون تومان';
  return fmtNum(n)+' تومان';
}
function rate(a,b){ return b>0 ? Math.round((a/b)*10000)/100 : 0; }
function fmtPct(n){ return (n||0).toLocaleString('fa-IR',{maximumFractionDigits:2})+'٪'; }
function faDigits(str){ const map={'0':'۰','1':'۱','2':'۲','3':'۳','4':'۴','5':'۵','6':'۶','7':'۷','8':'۸','9':'۹'}; return String(str).replace(/[0-9]/g, d=>map[d]); }
function parseFa(str){ const map={'۰':'0','۱':'1','۲':'2','۳':'3','۴':'4','۵':'5','۶':'6','۷':'7','۸':'8','۹':'9'}; const latin = String(str||'').replace(/[۰-۹]/g, d=>map[d]).replace(/[^\d]/g,''); return latin ? parseInt(latin,10) : 0; }
function chanMonth(channel, year, month){
  const base = (CHANNEL_DATA[channel][year] && CHANNEL_DATA[channel][year][month]) || {visitors:0,leads:0,salesCount:0,salesAmount:0};
  return { visitors:base.visitors||0, leads:base.leads||0, salesCount:base.salesCount||0, salesAmount:base.salesAmount||0, adSpend: adsSumFor(channel, year, month) };
}
function adsSumFor(channel, year, month){
  return ADS.filter(a=> a.channel===channel && a.year===year && a.month===month).reduce((s,a)=> s+(a.cost||0), 0);
}
function adsMonthTotals(year, month){
  const rows = ADS.filter(a=> a.year===year && a.month===month);
  return { cost: rows.reduce((s,a)=>s+(a.cost||0),0), output: rows.reduce((s,a)=>s+(a.output||0),0) };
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
function channelRangeTotals(channel, years){
  const t = {visitors:0, adSpend:0, leads:0, salesCount:0, salesAmount:0};
  years.forEach(y=>{ const ct=channelYearTotals(channel,y); t.visitors+=ct.visitors; t.adSpend+=ct.adSpend; t.leads+=ct.leads; t.salesCount+=ct.salesCount; t.salesAmount+=ct.salesAmount; });
  return t;
}
function yearsInRange(from, to){
  let i1 = YEARS.indexOf(from), i2 = YEARS.indexOf(to);
  if(i1<0) i1=0; if(i2<0) i2=YEARS.length-1;
  if(i1>i2){ const tmp=i1; i1=i2; i2=tmp; }
  return YEARS.slice(i1, i2+1);
}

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
function getCurrentPersianYMD(){
  try{
    const fmt = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric', month:'long', day:'numeric'});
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
function toggleTheme(){ const d=document.documentElement; const next = d.getAttribute('data-theme')==='dark' ? 'light' : 'dark'; d.setAttribute('data-theme', next); try{ localStorage.setItem('dentik.theme', next); }catch(e){} }
try{ if(localStorage.getItem('dentik.theme')==='dark') document.documentElement.setAttribute('data-theme','dark'); }catch(e){}
let __toastTimer = null;
function showToast(msg){
  let el = document.getElementById('dk-simple-toast');
  if(!el){ el = document.createElement('div'); el.id = 'dk-simple-toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.style.display = 'block';
  if(__toastTimer) clearTimeout(__toastTimer);
  __toastTimer = setTimeout(()=>{ el.style.display = 'none'; }, 2200);
}


const ROLE_USER = { ceo:'p1', manager:'p2', employee:'p3' };
function setRole(r){ state.role = r; state.currentUser = ROLE_USER[r]; render(); }
const HOME_PAGE = 'myMeetingActions';
/* ===== تاریخچهٔ مرورگر: هر صفحه/تب یک آدرس دارد (#/صفحه/تب) تا دکمهٔ Back و Forward مرورگر کار کند ===== */
const HUB_TAB_KEY = { finance:'finTab', purchasing:'invTab', marketingLab:'mkTab', marketingHub:'marketingHubTab', salesHub:'salesHubTab', settingsHub:'settingsHubTab', activities:'actMainTab', feedbackAdmin:'feedbackAdminTab', brandingSegmentation:'brandSegTab' };
let ROUTE_INITED = false, ROUTE_APPLYING = false;
function routeHash(){ const k = HUB_TAB_KEY[state.page]; return '#/' + state.page + (k && state[k] ? '/' + state[k] : ''); }
function parseRouteHash(h){
  const m = String(h||'').match(/^#\/([A-Za-z]+)(?:\/([A-Za-z_\-]+))?/);
  return m ? { page:m[1], tab:m[2]||'' } : null;
}
function routeAllowed(page){ const n = NAV_MAIN.find(x=>x[0]===page); return !!(n && n[3]()); }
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
  /* فرم‌های باز با Back بسته می‌شوند (با ذخیرهٔ خودکار همان‌طور که با ✕) */
  const open = [...document.querySelectorAll('.sf[data-sf]')].map(el=>el.dataset.sf).reverse();
  for(const k of open){ try{ await stdFormClose(k); }catch(e){} }
  const k = HUB_TAB_KEY[r.page];
  if(k) state[k] = r.tab || null;
  ROUTE_APPLYING = true;
  try{ if(state.page===r.page) render(); else nav(r.page); }
  finally{ ROUTE_APPLYING = false; }
  return true;
}
window.addEventListener('popstate', ()=>{ if(state.authUser) applyRouteFromUrl(); });
function goHome(){ nav(HOME_PAGE); }
function nav(page){
  if(page==='users' || page==='mktSettings') page = 'settingsHub';
  state.page = page; state.objId=null; state.mobileMenuOpen = false; state.mobileUserMenuOpen = false; state.meetingDetailId = null;
  if(page==='users'||page==='settingsHub'){ loadUsersAndRoles().then(render); }
  if(page==='mktSettings'||page==='settingsHub'){ Promise.all([loadMktChannels(), loadChannelStats(), loadProducts(), loadProductCategories(), loadBusinessUnits(), loadAdTypes()]).then(render); }
  if(page==='feedbackAdmin'){ loadFeedbackList().then(render); }
  if(page==='activities'){
    Promise.all([loadActivities(), loadUsersAndRoles(), loadMeetingActions(), loadCustomers(), loadProducts()]).then(async()=>{ ACTIVITY_LOGS = await loadActivityLogs(); render(); });
  }
  if(page==='marketingLab'){ loadMkData().then(render); }
  if(page==='finance'){ Promise.all([loadFinData(), loadInvData(), loadCustomers(), loadSales(), loadProducts(), loadBusinessUnits()]).then(render); }
  if(page==='purchasing'){ Promise.all([loadInvData(), hasPerm('finance') ? loadFinData() : null, loadCustomers(), loadSales(), loadProducts(), loadBusinessUnits()]).then(render); }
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
  render();
}
function toggleMobileMenu(){ state.mobileMenuOpen = !state.mobileMenuOpen; render(); }
function mobileTopbarHtml(){
  const name = state.authUser ? state.authUser.fullName : '';
  return `<div class="mobile-topbar">
    <div class="mt-zone right"><button class="mobile-menu-btn" onclick="toggleMobileMenu()">${ICO.menu}</button></div>
    <div class="mt-zone center"><a href="#/${HOME_PAGE}" onclick="event.preventDefault();goHome()" style="display:block"><img src="dentik.png" alt="dentik"/></a></div>
    <div class="mt-zone left">
      <button class="mobile-user-btn" onclick="toggleMobileUserMenu()">${initials(name||'?')}</button>
      ${state.mobileUserMenuOpen ? `<div class="mobile-user-dropdown">
        <div class="mud-name">${name}</div>
        <button onclick="openProfileModal()">تغییر پروفایل</button>
        <button onclick="openChangePasswordModal()">تغییر رمز</button>
        <button onclick="openFeedbackModal()">پیشنهاد بهبود سامانه</button>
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
      <button class="icon-only-btn mm-close" onclick="toggleMobileMenu()">${ICO.plus}</button>
    </div>
    <div class="mm-scroll">
      <div class="mm-items">${mainItems.map(linkHtml).join('')}</div>
    </div>
    <div class="mm-foot">
      <button class="icon-only-btn" title="حالت تیره / روشن" onclick="toggleTheme()">${ICO.moon}</button>
      <button class="icon-only-btn" title="پروفایل و رمز عبور" onclick="openProfileModal()">${ICO.user}</button>
      <button class="icon-only-btn" title="پشتیبانی و پیشنهادات" onclick="openFeedbackModal()">${ICO.support}</button>
      <button class="icon-only-btn mm-logout" title="خروج" onclick="doLogout()">${ICO.arrow}</button>
    </div>
  </div>`;
}
function toggleNavSection(key){
  const wasOpen = state.navOpen[key];
  Object.keys(state.navOpen).forEach(k=>{ state.navOpen[k] = false; });
  state.navOpen[key] = !wasOpen;
  render();
}
function openObj(id){ state.objId = id; render(); }
function openCheckin(krId){ state.krModal = krId; render(); }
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
  support:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="2.5" y="14" width="4" height="6" rx="1.5"/><rect x="17.5" y="14" width="4" height="6" rx="1.5"/><path d="M20 20c0 1.5-2 2-5 2"/></svg>',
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
  print:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V3h12v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M6 14h12v7H6z"/></svg>',
  close:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  wallet:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7a2 2 0 0 1 2-2h11a1 1 0 0 1 1 1v2"/><rect x="3" y="7" width="18" height="13" rx="2"/><path d="M16 13.5h2"/></svg>',
  box:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="M3 7.5 12 12l9-4.5M12 12v9"/></svg>',
  gripDots:'<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>',
};

/* ======================= PAGE: DASHBOARD ======================= */

/* ======================= PAGE: OBJECTIVES LIST ======================= */

function emptyState(t,d,btn){
  return `<div class="card empty-state"><div class="t">${t}</div><div class="d">${d}</div><button class="btn">${btn}</button></div>`;
}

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
function toggleCalViewMenu(){ state.calViewMenuOpen = !state.calViewMenuOpen; render(); }
function setCalPageView(v){ state.calPageView = v; state.calViewMenuOpen = false; render(); }
function calMiniNav(dir){
  let idx = MONTHS.indexOf(state.calPageDate.month) + dir, yIdx = YEARS.indexOf(state.calPageDate.year);
  if(idx<0){ idx=11; yIdx--; } if(idx>11){ idx=0; yIdx++; }
  yIdx = Math.max(0, Math.min(YEARS.length-1, yIdx));
  state.calPageDate = {year:YEARS[yIdx], month:MONTHS[idx], day: state.calPageDate.day};
  render();
}
function calMiniHeaderPick(part, value){
  if(part==='month') state.calPageDate.month = value; else state.calPageDate.year = value;
  render();
}
function calMiniPickDay(d){
  state.calPageDate = {year:state.calPageDate.year, month:state.calPageDate.month, day:fmtNum(d)};
  state.calDatePickerOpen = false;
  render();
}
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
function toggleCalDatePicker(){ state.calDatePickerOpen = !state.calDatePickerOpen; render(); }
function calDateDropdownHtml(){
  return `<div style="position:relative;display:inline-block">
    <button type="button" style="height:34px;width:34px;border:1px solid rgba(0,0,0,.16);background:#fff;color:#000;border-radius:var(--radius);cursor:pointer;display:flex;align-items:center;justify-content:center" onclick="event.stopPropagation();toggleCalDatePicker()">
      <span style="display:inline-flex;width:16px;height:16px">${ICO.calendar||''}</span>
    </button>
    ${state.calDatePickerOpen ? `<div style="position:absolute;top:calc(100% + 6px);right:0;z-index:100;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:12px;width:260px" onclick="event.stopPropagation()">${calendarMiniHtml()}</div>` : ''}
  </div>`;
}
function calendarMiniHtml(){
  const year = state.calPageDate.year, month = state.calPageDate.month;
  const len = calendarMonthLength(month);
  const day1Weekday = persianDateWeekdayIndex(year, month, '۱');
  const today = getCurrentPersianYMD();
  let cells = '';
  for(let i=0;i<day1Weekday;i++) cells += `<div></div>`;
  for(let d=1; d<=len; d++){
    const isToday = today.year===year && today.month===month && parseFa(today.day)===d;
    const isFocused = state.calPageDate.year===year && state.calPageDate.month===month && parseFa(state.calPageDate.day)===d;
    let style = `width:100%;aspect-ratio:1;border:none;background:${isFocused?'#000':'transparent'};color:${isFocused?'#fff':'#000'};border-radius:50%;font-size:12px;cursor:pointer;font-family:inherit;box-sizing:border-box`;
    if(isToday && !isFocused) style += `;box-shadow:inset 0 0 0 1.5px #000`;
    cells += `<button type="button" onclick="calMiniPickDay(${d})" style="${style}">${faDigits(d)}</button>`;
  }
  return `<div>
    ${calNavHeaderHtml('mini', year, month, YEARS, `calMiniNav(-1)`, `calMiniNav(1)`, `calMiniHeaderPick('month',this.value)`, `calMiniHeaderPick('year',this.value)`)}
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px;margin-bottom:4px">
      ${WEEKDAY_LABELS_FA.map(w=>`<div style="text-align:center;font-size:8.5px;color:var(--ink-faint);font-weight:700;white-space:nowrap;overflow:hidden">${w}</div>`).join('')}
    </div>
    <div style="display:grid;grid-template-columns:repeat(7,1fr);gap:2px">${cells}</div>
  </div>`;
}
function calendarMonthViewHtml(){
  const year = state.calPageDate.year, month = state.calPageDate.month;
  const len = calendarMonthLength(month);
  const day1Weekday = persianDateWeekdayIndex(year, month, '۱');
  const today = getCurrentPersianYMD();
  let cells = '';
  for(let i=0;i<day1Weekday;i++) cells += `<div style="background:#FAFAF8;border:1px solid var(--border);min-height:96px"></div>`;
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
      <div style="display:flex;background:#FAFAF8;border-bottom:1px solid var(--border)">${headerCells}</div>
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
    <div style="border:1px solid var(--border);border-radius:8px 8px 0 0;background:#FAFAF8;padding:10px 12px">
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
function calendarViewMenuHtml(){
  const labels = {day:'روز', week:'هفته', month:'ماه', agenda:'برنامه کاری'};
  return `<div style="position:relative;display:inline-block">
    <button type="button" style="height:34px;padding:0 12px;border:1px solid rgba(0,0,0,.16);background:#fff;color:#000;border-radius:var(--radius);font-family:inherit;font-size:12.5px;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:6px" onclick="event.stopPropagation();toggleCalViewMenu()">
      ${labels[state.calPageView]} <span style="font-size:10px">▾</span>
    </button>
    ${state.calViewMenuOpen ? `<div style="position:absolute;top:calc(100% + 4px);right:0;z-index:100;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:8px;box-shadow:0 8px 20px rgba(0,0,0,.14);min-width:130px;overflow:hidden" onclick="event.stopPropagation()">
      ${['day','week','month','agenda'].map(v=>`<button type="button" onclick="setCalPageView('${v}')" style="display:block;width:100%;text-align:right;padding:10px 14px;border:none;background:#F5F5F3;color:#000;font-family:inherit;font-size:12.5px;font-weight:${state.calPageView===v?'800':'600'};cursor:pointer">${labels[v]}</button>`).join('')}
    </div>` : ''}
  </div>`;
}
function pageCalendarWork(){
  if(!state.calPageDate) state.calPageDate = getCurrentPersianYMD();
  if(!state.calPageView) state.calPageView = 'month';
  const view = state.calPageView;
  let mainContent = '';
  if(view==='day') mainContent = calendarDayViewHtml();
  else if(view==='week') mainContent = calendarWeekViewHtml();
  else if(view==='agenda') mainContent = calendarAgendaViewHtml();
  else mainContent = calendarMonthViewHtml();
  return `
  <div class="page-title-top">تقویم</div>
  <div class="toolbar-row" style="margin-bottom:14px;align-items:center">
    <div style="flex:1;display:flex;justify-content:flex-start">${calendarViewMenuHtml()}</div>
    <div style="flex:none;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center">
      ${calDateDropdownHtml()}
      <button class="icon-only-btn" style="width:34px;height:34px" onclick="calPageNavDate(-1)">&lt;</button>
      <button type="button" class="chip-filter" style="padding:7px 12px;font-size:12px" onclick="calPageGoToday()">امروز</button>
      <button class="icon-only-btn" style="width:34px;height:34px" onclick="calPageNavDate(1)">&gt;</button>
      <div style="font-weight:800;font-size:15px;white-space:nowrap">${calPageTitleLabel()}</div>
    </div>
    <div style="flex:1;display:flex;justify-content:flex-end">
      ${taskScopeSelectHtml('calScope')}
    </div>
  </div>
  ${mainContent}
  `;
}

/* ======================= PAGE: PEOPLE ======================= */
const PAGE_CAPS = {
  myMeetingActions: [ {k:'add', l:'افزودن تسک برای خودم'}, {k:'status', l:'تغییر وضعیت'}, {k:'report', l:'ثبت گزارش کار'} ],
  meetings: [ {k:'add', l:'ثبت صورت‌جلسه'}, {k:'edit', l:'ویرایش صورت‌جلسه'}, {k:'delete', l:'حذف صورت‌جلسه'}, {k:'addaction', l:'افزودن تسک'}, {k:'deleteaction', l:'حذف تسک'}, {k:'status', l:'تغییر وضعیت تسک'}, {k:'report', l:'ثبت گزارش کار'} ],
  meetingActionsAdmin: [ {k:'viewall', l:'مشاهدهٔ تسک‌های همه'}, {k:'add', l:'افزودن تسک'}, {k:'edit', l:'ویرایش تسک'}, {k:'delete', l:'حذف تسک دیگران'}, {k:'status', l:'تغییر وضعیت'}, {k:'report', l:'ثبت گزارش کار'} ],
  processes: [ {k:'add', l:'افزودن فرایند'}, {k:'edit', l:'ویرایش فرایند'}, {k:'delete', l:'حذف فرایند'}, {k:'addstep', l:'افزودن مرحله'}, {k:'reorder', l:'جابه‌جایی مراحل'} ],
  okr: [ {k:'addobj', l:'افزودن هدف'}, {k:'editobj', l:'ویرایش هدف'}, {k:'deleteobj', l:'حذف هدف'}, {k:'addkr', l:'افزودن KR'}, {k:'editkr', l:'ویرایش KR'}, {k:'deletekr', l:'حذف KR'}, {k:'addaction', l:'افزودن تسک'} ],
  persons: [ {k:'add', l:'افزودن شخص'}, {k:'edit', l:'ویرایش شخص'}, {k:'delete', l:'حذف شخص'}, {k:'purchase', l:'ثبت فروش'} ],
  products: [ {k:'add', l:'افزودن محصول'}, {k:'edit', l:'ویرایش محصول'}, {k:'delete', l:'حذف محصول'} ],
  sales: [ {k:'add', l:'ثبت فروش'}, {k:'edit', l:'ویرایش فروش'}, {k:'delete', l:'حذف فروش'}, {k:'invoicetpl', l:'ویرایش قالب چاپ فاکتور'} ],
  services: [],
  campaigns: [],
  purchasing: [ {k:'record', l:'ثبت و ویرایش فاکتور خرید'}, {k:'adjust', l:'موجودی اول دوره و اصلاح موجودی'}, {k:'cost', l:'مشاهدهٔ بهای تمام‌شده، ارزش موجودی و سود کالاها'} ],
  finance: [ {k:'record', l:'ثبت دریافت و پرداخت'}, {k:'edit', l:'ویرایش و حذف اسناد دیگران'}, {k:'allunits', l:'همهٔ واحدها (بدون آن فقط واحد خود کاربر)'},
    {k:'budget', l:'تنظیم بودجه'}, {k:'overbudget', l:'پرداخت بیش از بودجه در سرفصل‌های کنترلی'}, {k:'settings', l:'حساب‌ها، سرفصل‌ها و تنظیمات مالی'} ],
  marketingLab: [ {k:'leads', l:'ثبت و ویرایش فرصت، یادداشت و تعامل'}, {k:'manage', l:'ویرایش کمپین، تبلیغ، کانال و منبع مشتری'} ],
  settingsCalendar: [],
  activityAudit: [],
  roles: [],
  businessUnits: [],
  mktChannelsAdmin: [],
  adTypesSettings: [],
  tablesSettings: [],
  menuSettings: [],
  brandingSegmentation: [],
  ads: [ {k:'add', l:'ثبت تبلیغ'}, {k:'edit', l:'ویرایش تبلیغ'}, {k:'delete', l:'حذف تبلیغ'} ],
  customers: [
    {k:'channelmgmt', l:'مدیریت کانال‌های بازاریابی'}, {k:'channelstats', l:'ثبت آمار کانال'}, {k:'chupload', l:'آپلود اکسل کانال‌ها'}, {k:'chdownload', l:'دانلود اکسل کانال‌ها'},
    {k:'addad', l:'ثبت تبلیغ'}, {k:'editad', l:'ویرایش تبلیغ'}, {k:'deletead', l:'حذف تبلیغ'}, {k:'adupload', l:'آپلود اکسل تبلیغات'}, {k:'addownload', l:'دانلود اکسل تبلیغات'},
  ],
  customerReports: [ {k:'download', l:'دانلود اکسل'}, {k:'pdf', l:'دانلود PDF'} ],
  activities: [ {k:'add', l:'افزودن فعالیت/فرایند'}, {k:'edit', l:'ویرایش'}, {k:'delete', l:'حذف'}, {k:'addstep', l:'افزودن مرحله'}, {k:'protocol', l:'ویرایش پروتکل'}, {k:'refer', l:'ارجاع مرحلهٔ اجرا به‌صورت تسک'} ],
  activityForms: [],
  activityReports: [],
  activityCalendar: [ {k:'log', l:'ثبت انجام'} ],
  users: [ {k:'adduser', l:'افزودن کاربر'}, {k:'edituser', l:'ویرایش کاربر'}, {k:'deleteuser', l:'حذف کاربر'}, {k:'userstatus', l:'فعال/غیرفعال کردن کاربر'}, {k:'addrole', l:'افزودن نقش'}, {k:'editrole', l:'ویرایش نقش'}, {k:'deleterole', l:'حذف نقش'}, {k:'permissions', l:'تنظیم دسترسی‌ها'} ],
  mktSettings: [ {k:'add', l:'افزودن شیوهٔ آشنایی'}, {k:'edit', l:'ویرایش'}, {k:'delete', l:'حذف'} ],
  feedbackAdmin: [ {k:'status', l:'تغییر وضعیت گزارش'} ],
  dataentry: [ {k:'edit', l:'ویرایش داده'}, {k:'upload', l:'آپلود اکسل'}, {k:'download', l:'دانلود اکسل'} ],
  funnel: [ {k:'download', l:'دانلود اکسل'}, {k:'pdf', l:'دانلود PDF'} ],
  dashboard: [],
  objectives: [ {k:'add', l:'افزودن هدف'}, {k:'edit', l:'ویرایش هدف'}, {k:'delete', l:'حذف هدف'} ],
  mywork: [ {k:'checkin', l:'ثبت چک‌این'} ],
  reports: [],
};
function pagesInMenuOrder(){
  return [
    {group:'داشبورد', items:[['myMeetingActions','داشبورد']]},
    {group:'جلسات', items:[['meetings','جلسات']]},
    {group:'فرایندها', items:[['activities','فرایندها'],['activityForms','فرم‌ها']]},
    {group:'اهداف', items:[['okr','اهداف']]},
    {group:'تسک‌ها', items:[['meetingActionsAdmin','تسک‌ها']]},
    {group:'برندینگ', items:[['brandingSegmentation','برندینگ']]},
    {group:'بازاریابی', items:[['ads','تبلیغات'],['campaigns','کمپین‌ها'],['customers','کانال‌ها'],['customerReports','گزارش‌ها'],['marketingLab','بازاریابی (آزمایشی)']]},
    {group:'فروش', items:[['persons','مشتریان'],['products','محصولات'],['sales','فروش‌ها']]},
    {group:'خدمات', items:[['services','خدمات']]},
    {group:'مالی', items:[['finance','مالی']]},
    {group:'خرید و انبار', items:[['purchasing','خرید و انبار']]},
    {group:'نرم‌افزار', items:[['feedbackAdmin','نرم‌افزار']]},
    {group:'تنظیمات', items:[['activityAudit','عملکردها'],['roles','نقش‌ها'],['users','کاربرها'],['businessUnits','واحدها'],['mktChannelsAdmin','کانال‌ها'],['adTypesSettings','روش‌های تبلیغات'],['tablesSettings','جدول‌ها'],['menuSettings','منوها'],['settingsCalendar','تقویم‌ها']]},
  ];
}
function openPermsEditor(roleId){ state.permsEditorRoleId = roleId; render(); }
function closePermsEditor(){ state.permsEditorRoleId = null; render(); }
function permKeyChecked(role, key){
  const stored = role.permissions[key];
  if(stored !== undefined) return !!stored;
  return role.id === 'admin';
}
function toggleGroupPerms(roleId, groupIdx, checked){
  const role = roleById(roleId);
  if(!role) return;
  const groups = pagesInMenuOrder();
  const group = groups[groupIdx];
  if(!group) return;
  const keys = [];
  group.items.forEach(([pid])=>{
    const extras = PAGE_CAPS[pid] || [];
    keys.push(pid);
    extras.forEach(cap=>keys.push(`${pid}__${cap.k}`));
  });
  keys.forEach(k=>{ role.permissions[k] = checked; });
  render();
  Promise.all(keys.map(k=>api('permission_toggle', {method:'POST', body:{roleId, pageId:k, allowed:checked}}))).catch(()=>showToast('خطا در ذخیرهٔ دسترسی'));
}
function toggleRowAllPerms(roleId, pid, checked){
  const role = roleById(roleId);
  if(!role) return;
  const extras = PAGE_CAPS[pid] || [];
  const keys = [pid, ...extras.map(cap=>`${pid}__${cap.k}`)];
  keys.forEach(k=>{ role.permissions[k] = checked; });
  render();
  Promise.all(keys.map(k=>api('permission_toggle', {method:'POST', body:{roleId, pageId:k, allowed:checked}}))).catch(()=>showToast('خطا در ذخیرهٔ دسترسی'));
}
function pagePermsEditor(roleId){
  const role = roleById(roleId);
  if(!role) return `<div class="page-title-top">نقش یافت نشد</div>`;
  const groups = pagesInMenuOrder();
  const sections = groups.map((g,groupIdx)=>{
    const rows = g.items.map(([pid,label])=>{
      const extras = PAGE_CAPS[pid] || [];
      const caps = [{k:null, l:'مشاهده'}, ...extras];
      const rowKeys = caps.map(cap=> cap.k===null ? pid : `${pid}__${cap.k}`);
      const rowAllChecked = rowKeys.every(k=>permKeyChecked(role, k));
      const chips = caps.map(cap=>{
        const key = cap.k===null ? pid : `${pid}__${cap.k}`;
        const checked = permKeyChecked(role, key);
        return `<label style="display:inline-flex;align-items:center;gap:5px;margin-left:16px;font-size:12px;font-weight:600;white-space:nowrap">
          <input type="checkbox" ${checked?'checked':''} onchange="togglePermission('${roleId}','${key}',this.checked)" style="width:16px;height:16px;cursor:pointer"/>
          ${cap.l}
        </label>`;
      }).join('');
      return `<tr>
        <td style="text-align:right;padding-right:10px;font-weight:700;white-space:nowrap">
          <label style="display:inline-flex;align-items:center;gap:6px;cursor:pointer" title="فعال/غیرفعال کردن همهٔ دسترسی‌های این ردیف">
            <input type="checkbox" ${rowAllChecked?'checked':''} onchange="toggleRowAllPerms('${roleId}','${pid}',this.checked)" style="width:18px;height:18px;cursor:pointer;accent-color:var(--blue)"/>
            ${label}
          </label>
        </td>
        <td style="text-align:right;padding:10px">${chips}</td>
      </tr>`;
    }).join('');
    const groupKeys = [];
    g.items.forEach(([pid])=>{
      const extras = PAGE_CAPS[pid] || [];
      groupKeys.push(pid);
      extras.forEach(cap=>groupKeys.push(`${pid}__${cap.k}`));
    });
    const groupAllChecked = groupKeys.length>0 && groupKeys.every(k=>permKeyChecked(role, k));
    return `
    <div class="card" style="overflow:hidden;margin-top:16px">
      <div style="padding:14px 18px;font-size:16px;font-weight:800;display:flex;align-items:center;gap:8px">
        <label style="display:inline-flex;align-items:center;gap:8px;cursor:pointer" title="فعال/غیرفعال کردن همهٔ دسترسی‌های این گروه">
          <input type="checkbox" ${groupAllChecked?'checked':''} onchange="toggleGroupPerms('${roleId}',${groupIdx},this.checked)" style="width:19px;height:19px;cursor:pointer;accent-color:var(--blue)"/>
          ${g.group}
        </label>
      </div>
      <div class="xlsx-wrap"><table class="xlsx" style="table-layout:fixed;width:100%">
        <colgroup><col style="width:220px"/><col/></colgroup>
        <tbody>${rows}</tbody>
      </table></div>
    </div>`;
  }).join('');
  return `
  <a class="back-link" href="#" onclick="event.preventDefault();closePermsEditor()">‹ بازگشت به نقش‌ها</a>
  <div class="page-title-top">دسترسی‌های نقش «${role.name}»</div>
  <div class="de-hint" style="margin-bottom:0">اگر «مشاهده» یک صفحه غیرفعال باشد، آن صفحه اصلاً در منوی این نقش نمایش داده نمی‌شود. برای «مدیر سیستم»، هر امکان جدیدی که به اپ اضافه شود به‌صورت پیش‌فرض فعال است.</div>
  ${sections}
  `;
}
function setBrandSegTab(t){ state.brandSegTab = t; render(); }
function pageBrandingSegmentation(){
  const tab = state.brandSegTab || 'segments';
  const tabs = stdTabsHtml([['segments','بخش‌بندی مشتریان'], ['branding','برندبوک']], tab, 'setBrandSegTab');
  return tab==='segments' ? pageSegments(tabs) : pageBranding(tabs);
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
  catch(err){ alert(err.message||'خطا در ذخیره'); }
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
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteBrandItem(id){
  const f = BRANDING_FIELDS.find(x=>x.id===id); if(!f) return;
  if(!confirm(`«${f.label}» از برندبوک حذف شود؟`)) return;
  try{ await api('branding_fields_save', {method:'POST', body:{fields:BRANDING_FIELDS.filter(x=>x.id!==id)}}); state.brandItemForm = null; await loadBranding(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
async function saveBrandingCell(fieldId, value){
  fieldId = String(fieldId);
  if((BRANDING.extra[fieldId]||'') === value) return;
  const today = getCurrentPersianYMD();
  BRANDING.extra[fieldId] = value;
  BRANDING.updatedYear = today.year; BRANDING.updatedMonth = today.month; BRANDING.updatedDay = today.day;
  try{ await saveBrandingApi({ extra: JSON.stringify(BRANDING.extra), updatedYear:today.year, updatedMonth:today.month, updatedDay:today.day }); dentikToast('ذخیره شد'); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function openBrandFieldsModal(){ state.brandFieldsDraft = BRANDING_FIELDS.map(f=>({...f})); render(); }
function closeBrandFieldsModal(){ state.brandFieldsDraft = null; render(); }
function brandFieldsHarvest(){
  const d = state.brandFieldsDraft; if(!d) return;
  d.forEach((f,i)=>{ const el = document.getElementById('bf-label-'+i); if(el) f.label = el.value; });
}
function brandFieldsAdd(){ brandFieldsHarvest(); state.brandFieldsDraft.push({ id:null, label:'' }); render(); }
function brandFieldsRemove(i){ brandFieldsHarvest(); state.brandFieldsDraft.splice(i,1); render(); }
DND_HANDLERS.bf = (g, from, to)=>{ brandFieldsHarvest(); arrMove(state.brandFieldsDraft, from, to); sfForgetInputs('closeBrandFieldsModal'); render(); };
async function saveBrandFields(){
  brandFieldsHarvest();
  const fields = state.brandFieldsDraft.filter(f=>f.label.trim());
  try{
    await api('branding_fields_save', {method:'POST', body:{fields}});
    await loadBranding();
    dentikToast('عنوان‌ها ذخیره شد');
    state.brandFieldsDraft = null; render();
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function brandFieldsModalHtml(){
  const d = state.brandFieldsDraft;
  if(!d) return '';
  const arrow = (up) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="${up?'6 15 12 9 18 15':'6 9 12 15 18 9'}"/></svg>`;
  const rows = d.map((f,i)=>`<div style="display:flex;align-items:center;gap:8px;padding:6px 4px;border-bottom:1px solid var(--border)" ${dndRow('bf', i)}>
    ${dndGrip('bf', i)}
    <input id="bf-label-${i}" value="${f.label.replace(/"/g,'&quot;')}" placeholder="مثلاً: پرسونای مخاطب" style="flex:1;min-width:0;border:1px solid var(--border-strong);border-radius:var(--radius);padding:7px 9px;font-size:12.5px;font-family:inherit;background:var(--bg);color:var(--ink)"/>
    <button class="icon-only-btn" style="width:28px;height:28px;flex:none" onclick="brandFieldsRemove(${i})">${ICO.trash}</button>
  </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:8px 4px">هنوز عنوانی نیست</div>`;
  return stdFormHtml({ entity:'عنوان‌های سند برندینگ', isEdit:true, name:'', width:520, onSave:`saveBrandFields()`, onClose:'closeBrandFieldsModal', body:`<div class="tf-note">هر عنوانی که اضافه یا حذف کنید، خودکار در جدول برندینگ ظاهر می‌شود.</div>
      <div style="max-height:50vh;overflow-y:auto;margin-top:10px">${rows}</div>
      <button class="btn small secondary" style="width:100%;margin:10px 0 4px" onclick="brandFieldsAdd()">+ افزودن عنوان</button>` });
}

function openSourcingModal(){ state.sourcingModal = 'new'; render(); }
function editSourcingDecision(id){ state.sourcingModal = id; render(); }
function closeSourcingModal(){ state.sourcingModal = null; render(); }
function sourcingModalHtml(){
  if(!state.sourcingModal) return '';
  const isEdit = state.sourcingModal!=='new';
  const d = isEdit ? SOURCING_DECISIONS.find(x=>x.id===state.sourcingModal) : null;
  const today = getCurrentPersianYMD();
  if(isEdit && !d){ state.sourcingModal = null; return ''; }
  return stdFormHtml({ recordId: d? d.id : null, entity:'تصمیم تأمین', isEdit:isEdit, name:d? ((PRODUCTS.find(p=>String(p.id)===d.productId)||{}).name||'') : '', formKey:'sourcing', onSave:`saveSourcingModal()`, onClose:'closeSourcingModal', onDelete:d? `deleteSourcingDecision(${d.id})` : null, body:`
      <div class="field"><label>محصول</label><select id="src-product">
        <option value="">— انتخاب محصول —</option>
        ${PRODUCTS.map(p=>`<option value="${p.id}" ${d&&d.productId===String(p.id)?'selected':''}>${p.name}</option>`).join('')}
      </select></div>
      <div class="field"><label>بخش هدف (اختیاری)</label><select id="src-segment">
        <option value="">—</option>
        ${CUSTOMER_SEGMENTS.map(s=>`<option value="${s.id}" ${d&&d.segmentId===String(s.id)?'selected':''}>${s.name}</option>`).join('')}
      </select></div>
      <div class="field">
        <div style="display:flex;gap:8px">
          <div style="flex:1"><label>تصمیم این دوره</label><select id="src-decision">
            ${Object.entries(SOURCING_DECISION_LABEL).map(([k,l])=>`<option value="${k}" ${d&&d.decision===k?'selected':''}>${l}</option>`).join('')}
          </select></div>
          <div style="flex:1"><label>میزان تغییر (اختیاری)</label><input id="src-amount" value="${d?d.decisionAmount:''}" placeholder="مثلاً ۳۰٪"/></div>
        </div>
      </div>
      <div class="field"><label>دلیل</label><textarea id="src-reason" style="min-height:70px">${d?d.reason:''}</textarea></div>
      <div class="field"><label>تاریخ تصمیم</label>${calendarPopupHtml('src-date', d&&d.year?d.year:today.year, d&&d.month?d.month:today.month, d&&d.day?d.day:today.day)}</div>` });
}
async function saveSourcingModal(){
  const day = document.getElementById('cal-date-day-src-date').value.trim();
  if(!day){ alert('تاریخ را انتخاب کنید.'); return; }
  const isEdit = state.sourcingModal!=='new';
  const body = {
    productId: document.getElementById('src-product').value,
    segmentId: document.getElementById('src-segment').value,
    decision: document.getElementById('src-decision').value,
    decisionAmount: document.getElementById('src-amount').value,
    reason: document.getElementById('src-reason').value,
    year: document.getElementById('cal-date-year-src-date').value,
    month: document.getElementById('cal-date-month-src-date').value,
    day: fmtNum(parseFa(day)),
    status: isEdit ? SOURCING_DECISIONS.find(x=>x.id===state.sourcingModal).status : 'pending',
  };
  if(isEdit) body.id = state.sourcingModal;
  try{
    await saveSourcingApi(body);
    showToast(isEdit?'تصمیم به‌روزرسانی شد':'تصمیم ثبت شد');
    state.sourcingModal = null;
    await loadSourcingDecisions();
    render();
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function toggleSourcingStatus(id, checked){
  try{ await api('sourcing_set_status', {method:'POST', body:{id, status: checked?'done':'pending'}}); const d=SOURCING_DECISIONS.find(x=>x.id===id); if(d) d.status = checked?'done':'pending'; render(); }
  catch(e){ showToast('خطا در ذخیره'); }
}
async function deleteSourcingDecision(id){
  if(!confirm('این تصمیم حذف شود؟')) return;
  try{ await deleteSourcingApi(id); await loadSourcingDecisions(); render(); }
  catch(e){ showToast('خطا در حذف'); }
}
let segGroupDragId = null;
function segGroupPointerDown(e, id){
  e.preventDefault(); e.stopPropagation();
  segGroupDragId = id;
  document.addEventListener('pointermove', segGroupPointerMove);
  document.addEventListener('pointerup', segGroupPointerUp);
}
function segGroupPointerMove(e){
  if(segGroupDragId===null) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if(!el) return;
  const row = el.closest('[data-group-id]');
  if(!row) return;
  const targetId = parseInt(row.getAttribute('data-group-id'), 10);
  if(targetId===segGroupDragId) return;
  const fromIdx = SEGMENT_GROUPS.findIndex(g=>g.id===segGroupDragId);
  const toIdx = SEGMENT_GROUPS.findIndex(g=>g.id===targetId);
  if(fromIdx<0||toIdx<0) return;
  const [moved] = SEGMENT_GROUPS.splice(fromIdx,1);
  SEGMENT_GROUPS.splice(toIdx,0,moved);
  render();
}
async function segGroupPointerUp(){
  document.removeEventListener('pointermove', segGroupPointerMove);
  document.removeEventListener('pointerup', segGroupPointerUp);
  if(segGroupDragId===null) return;
  segGroupDragId = null;
  try{ await api('segment_groups_reorder', {method:'POST', body:{order: SEGMENT_GROUPS.map((g,i)=>({id:g.id, sortOrder:i}))}}); }
  catch(e){ showToast('خطا در ذخیرهٔ ترتیب گروه‌ها'); }
}
let segDragId = null;
function segPointerDown(e, id){
  e.preventDefault(); e.stopPropagation();
  segDragId = id;
  document.addEventListener('pointermove', segPointerMove);
  document.addEventListener('pointerup', segPointerUp);
}
function segPointerMove(e){
  if(segDragId===null) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if(!el) return;
  const row = el.closest('[data-segment-id]');
  if(!row) return;
  const targetId = parseInt(row.getAttribute('data-segment-id'), 10);
  if(targetId===segDragId) return;
  const dragged = CUSTOMER_SEGMENTS.find(s=>s.id===segDragId);
  const target = CUSTOMER_SEGMENTS.find(s=>s.id===targetId);
  if(!dragged || !target || dragged.groupId!==target.groupId) return;
  const siblings = CUSTOMER_SEGMENTS.filter(s=>s.groupId===dragged.groupId).sort((a,b)=>a.sortOrder-b.sortOrder);
  const fromIdx = siblings.findIndex(s=>s.id===segDragId);
  const toIdx = siblings.findIndex(s=>s.id===targetId);
  if(fromIdx<0||toIdx<0) return;
  const [moved] = siblings.splice(fromIdx,1);
  siblings.splice(toIdx,0,moved);
  siblings.forEach((s,idx)=>{ s.sortOrder = idx; });
  render();
}
async function segPointerUp(){
  document.removeEventListener('pointermove', segPointerMove);
  document.removeEventListener('pointerup', segPointerUp);
  if(segDragId===null) return;
  const dragged = CUSTOMER_SEGMENTS.find(s=>s.id===segDragId);
  segDragId = null;
  if(!dragged) return;
  const siblings = CUSTOMER_SEGMENTS.filter(s=>s.groupId===dragged.groupId);
  try{ await api('segments_reorder', {method:'POST', body:{order: siblings.map(s=>({id:s.id, sortOrder:s.sortOrder}))}}); }
  catch(e){ showToast('خطا در ذخیرهٔ ترتیب بخش‌ها'); }
}
const DRAG_HANDLE_SVG = `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>`;
function pageSegments(tabs){
  const groupOrder = id => SEGMENT_GROUPS.findIndex(g=>String(g.id)===String(id));
  const gName = gid => (SEGMENT_GROUPS.find(g=>String(g.id)===String(gid))||{}).name || '—';
  const list = CUSTOMER_SEGMENTS.slice().sort((a,b)=> groupOrder(a.groupId)-groupOrder(b.groupId) || a.sortOrder-b.sortOrder);
  const cols = [
    { id:'group', label:'گروه', width:140, strong:true, dedupe:true, sort:x=>groupOrder(x.groupId), filter:true, text:x=>gName(x.groupId), cell:x=>gName(x.groupId) },
    { id:'name', label:'بخش', width:170, sort:x=>x.name, filter:true, text:x=>x.name, cell:x=>x.name },
    { id:'needs', label:'دغدغه‌ها و نیازها', align:'right', filter:true, text:x=>x.needs||'', cell:x=>x.needs||'—' },
    { id:'value', label:'ارزش پیشنهادی', align:'right', filter:true, text:x=>x.valueProposition||'', cell:x=>x.valueProposition||'—' },
  ];
  return pageShell({ title:'برندینگ', tabs, tools:`
      ${dtSearchBoxHtml('segments', cols)}
      <button class="pg-ctl" onclick="openSegGroupsModal()">گروه‌ها</button>
      <button class="btn" onclick="openSegmentModal(${SEGMENT_GROUPS.length? SEGMENT_GROUPS[0].id : 'null'})">+ بخش جدید</button>`, body:`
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
  catch(err){ showToast('خطا در ذخیرهٔ ترتیب'); }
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
  if(!confirm('این گروه و همهٔ بخش‌های زیرمجموعه‌اش حذف شوند؟')) return;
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
  if(!confirm('این بخش حذف شود؟')) return;
  try{ await deleteSegmentApi(id); await loadSegments(); render(); }
  catch(e){ showToast('خطا در حذف'); }
}
function pageProducts(){
  const key = 'products';
  const cols = [
    { id:'category', label:'دسته‌بندی', sort:p=>p.category, filter:true, text:p=>p.category||'', cell:p=>p.category||'—' },
    { id:'code', label:'کد محصول', sort:p=>p.code, filter:true, text:p=>p.code||'', cell:p=>p.code||'—' },
    { id:'name', label:'عنوان محصول', strong:true, sort:p=>p.name, filter:true, text:p=>p.name||'', cell:p=>p.name },
    { id:'priceUsd', label:'قیمت ($)', sort:p=>p.priceUsd||0, cell:p=>`<span class="num">${p.priceUsd!==null? fmtNum(p.priceUsd) : '—'}</span>` },
    { id:'price', label:'قیمت (IRR)', sort:p=>p.price, filter:true, text:p=>String(p.price), cell:p=>`<span class="num">${fmtNum(p.price)}</span>` },
  ];
  return pageShell({ title:'محصولات', tools:`
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadProductsSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('products','گزارش محصولات')">${ICO.pdf}</button>
      <button class="icon-only-btn" title="به‌روزرسانی لیست قیمت" style="font-weight:800" onclick="openPriceUpdateModal()">$</button>
      ${dtSearchBoxHtml('products', cols)}
      <button class="btn" onclick="openProductModal()">+افزودن</button>
    `, body:`
  ${dentikTable(key, {
    cols, list:PRODUCTS, emptyText:'هنوز محصولی تعریف نشده',
    rowClick: p=>`editProduct(${p.id})`,
  })}
  ${priceUpdateModalHtml()}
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
          <div>آخرین نرخ ارز: ${PRICE_SETTINGS.lastRate? fmtNum(PRICE_SETTINGS.lastRate)+' تومان' : '—'}</div>
        </div>
        <div class="field"><label>نرخ دلار جدید (تومان)</label><input id="price-rate-input" type="text" inputmode="numeric" oninput="this.value=fmtNum(parseFa(this.value))"/></div>` });
  }
  const draft = state.priceUpdateDraft;
  return stdFormHtml({ entity:'بازبینی لیست قیمت جدید', isEdit:true, name:'', width:560, onSave:`saveBulkPrices()`, saveLabel:'ذخیرهٔ لیست قیمت', onClose:'closePriceUpdateModal', body:`
      <div style="font-size:12px;color:var(--ink-faint);margin-bottom:12px">نرخ دلار: ${fmtNum(draft.rate)} تومان — می‌تونی قیمت هرکدوم رو قبل از ذخیره ویرایش کنی</div>
      <div class="xlsx-wrap" style="max-height:360px;overflow-y:auto">
        <table class="xlsx">
          <thead><tr><th style="text-align:right">محصول</th><th>قیمت ($)</th><th>قیمت جدید (IRR)</th></tr></thead>
          <tbody>
            ${draft.items.map((it,idx)=>`<tr>
              <td style="text-align:right;padding-right:8px">${it.name}</td>
              <td class="num">${fmtNum(it.priceUsd)}</td>
              <td><input id="price-draft-${idx}" type="text" inputmode="numeric" value="${fmtNum(it.newPrice)}" oninput="this.value=fmtNum(parseFa(this.value))" style="width:100%"/></td>
            </tr>`).join('')}
          </tbody>
        </table>
      </div>` });
}
function calcBulkPrices(){
  const rate = parseFa(document.getElementById('price-rate-input').value||'0');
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
  const prices = draft.items.map((it,idx)=>({ id:it.id, price: parseFa(document.getElementById(`price-draft-${idx}`).value||'0') }));
  const today = getCurrentPersianYMD();
  try{
    await api('bulk_price_update', {method:'POST', body:{ rate:draft.rate, prices, year:today.year, month:today.month, day:today.day }});
    showToast('لیست قیمت به‌روزرسانی شد');
    state.priceUpdateModal = null;
    state.priceUpdateDraft = null;
    await Promise.all([loadProducts(), loadPriceSettings()]);
    render();
  }catch(e){ alert(e.message||'خطا در ذخیرهٔ لیست قیمت'); }
}
function changeProductsSearch(v){ state.productsSearch = v; render(); }
async function deleteBusinessUnit(id){
  if(!confirm('این واحد حذف شود؟')) return;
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
async function moveBusinessUnitUp(id){
  const idx = BUSINESS_UNITS.findIndex(u=>u.id===id);
  if(idx<=0) return;
  BUSINESS_UNITS.forEach((u,i)=>{ u.sortOrder = i+1; });
  const tmp = BUSINESS_UNITS[idx].sortOrder; BUSINESS_UNITS[idx].sortOrder = BUSINESS_UNITS[idx-1].sortOrder; BUSINESS_UNITS[idx-1].sortOrder = tmp;
  try{ await api('business_units_reorder', {method:'POST', body:{order: BUSINESS_UNITS.map(u=>({id:u.id, sortOrder:u.sortOrder}))}}); await loadBusinessUnits(); render(); }
  catch(e){ showToast('خطا در جابه‌جایی'); }
}
async function moveBusinessUnitDown(id){
  const idx = BUSINESS_UNITS.findIndex(u=>u.id===id);
  if(idx<0 || idx>=BUSINESS_UNITS.length-1) return;
  BUSINESS_UNITS.forEach((u,i)=>{ u.sortOrder = i+1; });
  const tmp = BUSINESS_UNITS[idx].sortOrder; BUSINESS_UNITS[idx].sortOrder = BUSINESS_UNITS[idx+1].sortOrder; BUSINESS_UNITS[idx+1].sortOrder = tmp;
  try{ await api('business_units_reorder', {method:'POST', body:{order: BUSINESS_UNITS.map(u=>({id:u.id, sortOrder:u.sortOrder}))}}); await loadBusinessUnits(); render(); }
  catch(e){ showToast('خطا در جابه‌جایی'); }
}
function openProductModal(forSaleLine){ state.productModal = 'new'; state.productModalForSaleLine = (forSaleLine!==undefined && forSaleLine!==null) ? forSaleLine : null; render(); }
function editProduct(id){ state.productModal = id; render(); }
function closeProductModal(){ state.productModal = null; state.productModalForSaleLine = null; state.productModalForFieldTarget = null; render(); }
function productModalHtml(){
  if(!state.productModal) return '';
  const isEdit = state.productModal!=='new';
  const p = isEdit ? PRODUCTS.find(x=>x.id===state.productModal) : null;
  const currentCat = p ? p.category : '';
  if(isEdit && !p){ state.productModal = null; return ''; }
  return stdFormHtml({ recordId: p? p.id : null, entity:'محصول', isEdit:isEdit, name:p? p.name : '', formKey:'product', onSave:`saveProductModal()`, onClose:'closeProductModal', onDelete:p? `deleteProduct(${p.id})` : null, tools:`${isEdit?'':`<input type="file" id="pr-upload-input" accept=".xlsx,.xls" style="display:none" onchange="handleProductsUpload(this)"/><button type="button" class="icon-only-btn" title="دانلود تمپلیت خام اکسل" onclick="downloadProductsTemplate()">${ICO.download}</button><button type="button" class="icon-only-btn" title="آپلود از اکسل" onclick="document.getElementById('pr-upload-input').click()">${ICO.upload}</button>`}`, after:`${categoryManagerModalHtml()}`, body:`
      <div class="field"><label>کد محصول</label><input value="${isEdit? (p?p.code||'':'') : 'به‌صورت خودکار ساخته می‌شود'}" disabled style="background:#F5F5F3;color:var(--ink-faint)"/></div>
      <div class="field"><label>دسته‌بندی</label>
        <select id="pr-category-select" onchange="onProductCategorySelectChange(this.value)">
          <option value="">— انتخاب دسته‌بندی —</option>
          <option value="__manage__">+ مدیریت دسته‌بندی‌ها</option>
          ${PRODUCT_CATEGORIES.map(c=>`<option value="${c.name}" ${currentCat===c.name?'selected':''}>${c.name}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>عنوان محصول</label><input id="pr-name" value="${p?p.name:''}"/></div>
      <div class="field">
        <div style="display:flex;gap:8px">
          <div style="flex:1"><label>قیمت ($)</label><input id="pr-price-usd" type="text" inputmode="numeric" value="${p&&p.priceUsd?fmtNum(p.priceUsd):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
          <div style="flex:1"><label>قیمت (IRR)</label><input id="pr-price" type="text" inputmode="numeric" value="${p&&p.price?fmtNum(p.price):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
        </div>
      </div>
      <div class="field"><label>انبار</label><label class="fin-check"><input type="checkbox" id="pr-stock" ${!p || p.isStock!==false ? 'checked' : ''}/> کالای انباری (موجودی دارد؛ خدمات را خاموش کنید)</label></div>` });
}
function onProductCategorySelectChange(value){
  if(value==='__manage__'){ openCategoryManager(); }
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
  if(!confirm(`دستهٔ «${cat.name}»${affected.length? ` (استفاده‌شده در ${affected.length} محصول)`:''} حذف شود؟`)) return;
  try{
    await deleteProductCategoryApi(id);
    state.simpleForm = null;
    await Promise.all([loadProductCategories(), loadProducts()]);
    render();
  }catch(e){ alert(e.message||'خطا'); }
}
function generateProductCode(categoryName, offset){
  const catIndex = PRODUCT_CATEGORIES.findIndex(c=>c.name===categoryName) + 1;
  const maxId = PRODUCTS.reduce((max,p)=> Math.max(max, p.id||0), 0);
  const counter = 1000 + maxId + 1 + (offset||0);
  return String(catIndex||1) + String(counter);
}
async function saveProductModal(){
  const catSelect = document.getElementById('pr-category-select').value;
  const category = catSelect;
  const name = document.getElementById('pr-name').value.trim();
  if(!category || !name){ alert('دسته‌بندی و عنوان را وارد کنید.'); return; }
  const isEdit = state.productModal!=='new';
  const body = { category, name, price: parseFa(document.getElementById('pr-price').value||'0'), priceUsd: document.getElementById('pr-price-usd').value? parseFa(document.getElementById('pr-price-usd').value) : '', isStock: !!(document.getElementById('pr-stock')||{}).checked };
  if(isEdit) body.id = state.productModal;
  else body.code = generateProductCode(category);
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
  if(!confirm('این محصول حذف شود؟')) return;
  try{ await deleteProductApi(id); await loadProducts(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ======================= FEEDBACK (گزارش بهبود نرم‌افزار) ======================= */
let FEEDBACK_LIST = [];
async function loadFeedbackList(){
  try{ FEEDBACK_LIST = (await api('feedback_list')).map(f=>({ id:f.id, title:f.title||'', userId: f.user_id? String(f.user_id) : '', assigneeId: f.assignee_user_id? String(f.assignee_user_id) : '', text:f.text, status:f.status, year:f.year||'', month:f.month||'', day:f.day||'', resolutionNote:f.resolution_note||'', resolvedYear:f.resolved_year||'', resolvedMonth:f.resolved_month||'', resolvedDay:f.resolved_day||'', fullName:f.full_name||'—' })); }
  catch(e){ showToast('خطا در دریافت بازخوردها'); }
}
let MY_FEEDBACK = [];
async function loadMyFeedback(){
  try{ MY_FEEDBACK = (await api('feedback_list_mine')).map(f=>({ id:f.id, text:f.text, status:f.status, year:f.year||'', month:f.month||'', day:f.day||'' })); }
  catch(e){ showToast('خطا در دریافت گزارش‌های من'); }
}
let FEEDBACK_CHANGELOG = [];
async function loadFeedbackChangelog(){
  try{
    FEEDBACK_CHANGELOG = (await api('feedback_changelog')).map(f=>({ id:f.id, resolutionNote:f.resolution_note||'', resolvedYear:f.resolved_year||'', resolvedMonth:f.resolved_month||'', resolvedDay:f.resolved_day||'' }));
    FEEDBACK_CHANGELOG.sort((a,b)=>compareYMD(b.resolvedYear,b.resolvedMonth,b.resolvedDay, a.resolvedYear,a.resolvedMonth,a.resolvedDay));
  }catch(e){ showToast('خطا در دریافت گزارش بهبود نرم‌افزار'); }
}
const FEEDBACK_STATUS_LABEL = { review:'در حال بررسی', in_progress:'در حال انجام', done:'انجام شده', cancelled:'رد شده' };
function feedbackStatusBadge(status){
  const cls = status==='done' ? 'green' : (status==='in_progress' ? 'amber' : (status==='cancelled' ? '' : 'gray'));
  return `<span class="status ${cls}"><span class="dot" style="width:7px;height:7px;border-radius:50%;display:inline-block"></span>${FEEDBACK_STATUS_LABEL[status]||status}</span>`;
}
function openFeedbackModal(){
  state.feedbackModal = true; state.mobileUserMenuOpen = false;
  Promise.all([loadMyFeedback(), loadFeedbackChangelog()]).then(render);
  render();
}
function closeFeedbackModal(){ state.feedbackModal = false; render(); }
function feedbackModalHtml(){
  if(!state.feedbackModal) return '';
  const mine = MY_FEEDBACK.slice().sort((a,b)=>compareYMD(b.year,b.month,b.day, a.year,a.month,a.day));
  return stdFormHtml({ entity:'پیشنهاد بهبود', isEdit:false, name:'', width:480, formKey:'feedback', onSave:`submitFeedback(false)`, saveLabel:'ثبت', onClose:'closeFeedbackModal', body:`<div class="tf-note">هر مشکل، پیشنهاد یا نکته‌ای که دیدی اینجا بنویس</div>
      <div class="field"><label>عنوان</label><input id="fb-title" placeholder="مثلاً: خطا در ثبت فروش"/></div>
      <div class="field"><label>شرح</label><textarea id="fb-text" style="min-height:90px" placeholder="مثلاً: توی صفحهٔ فلان، دکمهٔ فلان کار نمی‌کنه..."></textarea></div>

      <div style="margin-top:20px;padding-top:14px;border-top:1px solid var(--border)">
        <div style="font-size:13px;font-weight:800;margin-bottom:8px">گزارش بهبود نرم‌افزار</div>
        <div style="max-height:180px;overflow-y:auto">
          ${FEEDBACK_CHANGELOG.map(f=>`<div style="display:flex;align-items:flex-start;gap:10px;padding:6px 0;border-bottom:1px solid var(--border);font-size:12px">
            <span style="color:var(--ink-faint);white-space:nowrap;flex:none">${f.resolvedYear? fmtDateShort(f.resolvedDay,f.resolvedMonth,f.resolvedYear) : '—'}</span>
            <span style="flex:1">${f.resolutionNote}</span>
          </div>`).join('') || `<div style="color:var(--ink-faint);font-size:12.5px">هنوز بهبودی ثبت نشده</div>`}
        </div>
      </div>

      <div style="margin-top:16px;padding-top:14px;border-top:1px solid var(--border)">
        <div style="font-size:13px;font-weight:800;margin-bottom:8px">پیشنهادهای من</div>
        <div style="max-height:180px;overflow-y:auto">
          ${mine.map(f=>`<div style="display:flex;align-items:center;gap:10px;padding:6px 0;border-bottom:1px solid var(--border);font-size:12px">
            <span style="color:var(--ink-faint);white-space:nowrap;flex:none">${f.year? fmtDateShort(f.day,f.month,f.year) : '—'}</span>
            <span style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${f.text.replace(/"/g,'&quot;')}">${f.text}</span>
            <span style="flex:none">${feedbackStatusBadge(f.status)}</span>
          </div>`).join('') || `<div style="color:var(--ink-faint);font-size:12.5px">هنوز پیشنهادی ثبت نکردی</div>`}
        </div>
      </div>
      ` });
}
async function submitFeedback(closeAfter){
  const text = document.getElementById('fb-text').value.trim();
  const titleEl = document.getElementById('fb-title'); const title = titleEl ? titleEl.value.trim() : '';
  if(!title && !text){ alert('عنوان یا شرح را وارد کنید.'); return; }
  const today = getCurrentPersianYMD();
  try{
    await api('feedback_save', {method:'POST', body:{title, text, year:today.year, month:today.month, day:today.day}});
    if(titleEl) titleEl.value = '';
    showToast('گزارش شما ثبت شد — ممنون از بازخوردت');
    document.getElementById('fb-text').value = '';
    await loadMyFeedback();
    if(closeAfter) state.feedbackModal = false;
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت گزارش'); }
}
async function setFeedbackStatus(id, status, extra){
  try{
    const body = Object.assign({id, status}, extra||{});
    await api('feedback_set_status', {method:'POST', body});
    const f=FEEDBACK_LIST.find(x=>x.id===id);
    if(f){ f.status=status; if(extra){ f.resolutionNote=extra.resolutionNote; f.resolvedYear=extra.resolvedYear; f.resolvedMonth=extra.resolvedMonth; f.resolvedDay=extra.resolvedDay; } }
    render();
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function openResolveFeedbackModal(id){ state.resolveFeedbackId = id; render(); }
function closeResolveFeedbackModal(){ state.resolveFeedbackId = null; render(); }
function resolveFeedbackModalHtml(){
  if(!state.resolveFeedbackId) return '';
  const f = FEEDBACK_LIST.find(x=>x.id===state.resolveFeedbackId);
  if(!f) return '';
  return stdFormHtml({ entity:'انجام پیشنهاد', isEdit:false, name:'', onSave:`submitResolveFeedback()`, onClose:'closeResolveFeedbackModal', body:`<div class="tf-note">${f.text}</div>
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
function cancelFeedback(id){
  if(!confirm('این پیشنهاد رد شود؟')) return;
  setFeedbackStatus(id, 'cancelled');
}
function setFeedbackAdminTab(t){ state.feedbackAdminTab = t; render(); }
const FEEDBACK_STATUS = { review:'در حال بررسی', in_progress:'در حال انجام', done:'انجام شده', cancelled:'رد شده' };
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
  const tabs = Object.entries(FEEDBACK_STATUS).map(([status,title])=>[status, `${title} <span style="color:var(--ink-faint);font-weight:600">(${fmtNum(FEEDBACK_LIST.filter(f=>f.status===status).length)})</span>`]);
  const activeTab = state.feedbackAdminTab || 'review';
  if(!state.fbAdminRangeMode){
    state.fbAdminRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.fbAdminDateFrom = {year:today.year, month:MONTHS[0], day:'۱'};
    state.fbAdminDateTo = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const from = state.fbAdminDateFrom, to = state.fbAdminDateTo;
  const items = FEEDBACK_LIST.filter(f=>f.status===activeTab)
    .filter(f=> !f.year || ((!from || compareYMD(f.year,f.month,f.day, from.year,from.month,from.day)>=0) && (!to || compareYMD(f.year,f.month,f.day, to.year,to.month,to.day)<=0)))
    .sort((a,b)=>compareYMD(b.year,b.month,b.day, a.year,a.month,a.day));
  const dateOf = f => f.year? fmtDateShort(f.day,f.month,f.year) : '—';
  const nameOf = uid => (userById(uid)||{}).fullName || '—';
  const titleOf = f => f.title || (f.text||'').split('\n')[0].slice(0,60);
  const cols = [
    { id:'title', label:'عنوان', align:'right', strong:true, sort:titleOf, filter:true, text:titleOf, clip:false,
      cell:f=>`<span style="display:inline-flex;align-items:center;gap:10px;max-width:320px"><span class="desk-check ${f.status==='done'?'done':''}" title="${f.status==='done'?'بازگشایی':'انجام شد'}" onclick="event.stopPropagation();toggleFeedbackDone(${f.id})">${f.status==='done'?ICO.checkmark:''}</span><span class="dt-clip" data-tip="${titleOf(f).replace(/"/g,'&quot;')}">${titleOf(f)}</span></span>` },
    { id:'text', label:'شرح', align:'right', filter:true, text:f=>f.text||'', cell:f=>(f.text||'—').replace(/</g,'&lt;') },
    { id:'date', label:'تاریخ', width:100, sort:f=>`${f.year}-${String(MONTHS.indexOf(f.month)+1).padStart(2,'0')}-${String(parseFa(f.day)).padStart(2,'0')}`, cell:dateOf },
    { id:'user', label:'ثبت‌کننده', width:130, sort:f=>f.fullName||'', filter:true, text:f=>f.fullName||'', cell:f=>f.fullName||'—' },
    { id:'assignee', label:'مسئول', width:130, sort:f=>nameOf(f.assigneeId||defaultAdminUserId()), cell:f=>nameOf(f.assigneeId||defaultAdminUserId()) },
    { id:'status', label:'وضعیت', width:140, sort:f=>f.status, cell:f=>`<select class="fb-status st-${f.status}" onclick="event.stopPropagation()" onchange="changeFeedbackStatus(${f.id}, this.value)">${Object.entries(FEEDBACK_STATUS).map(([k,l])=>`<option value="${k}" ${f.status===k?'selected':''}>${l}</option>`).join('')}</select>` },
    ...(activeTab==='done' ? [ { id:'note', label:'نتیجه', align:'right', text:f=>f.resolutionNote||'', cell:f=>(f.resolutionNote||'—').replace(/</g,'&lt;') } ] : []),
  ];
  const key = 'feedback-'+activeTab;
  return pageShell({ title:'نرم‌افزار', tabs: stdTabsHtml(tabs, activeTab, 'setFeedbackAdminTab'),
    tools:`${dateFilterDropdownHtml('fbAdmin')}${dtSearchBoxHtml(key, cols)}<button class="btn" onclick="openFeedbackAdminForm()">+ ثبت</button>`, body:`
  ${dentikTable(key, { cols, list:items, emptyText:'موردی نیست', rowClick:f=>`openFeedbackAdminForm(${f.id})` })}
  ${resolveFeedbackModalHtml()}
  ${feedbackAdminFormHtml()}
  ` });
}
/* فرم استاندارد پیشنهاد (ثبت توسط مدیر / ویرایش): عنوان، شرح، مسئول، وضعیت، نتیجه */
function openFeedbackAdminForm(id){ state.feedbackAdminForm = { id: id||null }; render(); }
function closeFeedbackAdminForm(){ state.feedbackAdminForm = null; render(); }
function openFeedbackView(id){ openFeedbackAdminForm(id); }
function feedbackAdminFormHtml(){
  const st = state.feedbackAdminForm; if(!st) return '';
  const f = st.id ? FEEDBACK_LIST.find(x=>x.id===st.id) : null;
  if(st.id && !f){ state.feedbackAdminForm = null; return ''; }
  const q = v => String(v||'').replace(/"/g,'&quot;');
  const assignee = f ? (f.assigneeId || defaultAdminUserId()) : defaultAdminUserId();
  return stdFormHtml({ recordId: f? f.id : null, entity:'پیشنهاد', isEdit:!!f, name: f? (f.title || (f.text||'').slice(0,40)) : '', width:520, formKey:'feedback',
    onSave:'saveFeedbackAdminForm()', onClose:'closeFeedbackAdminForm', onDelete: f? `deleteFeedback(${f.id})` : null, body:`
      ${f? `<div class="tf-note" style="margin-top:0">ثبت‌کننده: ${f.fullName||'—'} — ${f.year? fmtDateShort(f.day,f.month,f.year) : '—'}</div>` : ''}
      <div class="field"><label>عنوان</label><input id="fba-title" value="${q(f && f.title)}" placeholder="مثلاً: خطا در ثبت فروش"/></div>
      <div class="field"><label>شرح</label><textarea id="fba-text" style="height:110px">${f? (f.text||'').replace(/</g,'&lt;') : ''}</textarea></div>
      <div class="sf-row">
        <div class="field"><label>مسئول</label><select id="fba-assignee">${APP_USERS.filter(u=>u.active || String(u.id)===assignee).map(u=>`<option value="${u.id}" ${String(u.id)===assignee?'selected':''}>${u.fullName}</option>`).join('')}</select></div>
        ${f? `<div class="field"><label>وضعیت</label><select id="fba-status">${Object.entries(FEEDBACK_STATUS).map(([k,l])=>`<option value="${k}" ${f.status===k?'selected':''}>${l}</option>`).join('')}</select></div>` : ''}
      </div>
      ${f && f.status==='done'? `<div class="field"><label>نتیجه (یادداشت رفع)</label><textarea id="fba-note" style="height:80px">${(f.resolutionNote||'').replace(/</g,'&lt;')}</textarea></div>` : ''}` });
}
async function saveFeedbackAdminForm(){
  const st = state.feedbackAdminForm; if(!st) return;
  const f = st.id ? FEEDBACK_LIST.find(x=>x.id===st.id) : null;
  const title = document.getElementById('fba-title').value.trim();
  const text = document.getElementById('fba-text').value.trim();
  if(!title && !text){ alert('عنوان یا شرح را وارد کنید.'); return; }
  const assigneeId = document.getElementById('fba-assignee').value;
  const today = getCurrentPersianYMD();
  try{
    await api('feedback_save', {method:'POST', body: Object.assign(f? {id:f.id} : {year:today.year, month:today.month, day:today.day}, { title, text, assigneeId })});
    const stEl = document.getElementById('fba-status'), noteEl = document.getElementById('fba-note');
    if(f && stEl && (stEl.value!==f.status || (noteEl && noteEl.value.trim()!==(f.resolutionNote||'')))){
      const extra = stEl.value==='done' ? { resolutionNote: noteEl? noteEl.value.trim() : (f.resolutionNote||''), resolvedYear: f.resolvedYear||today.year, resolvedMonth: f.resolvedMonth||today.month, resolvedDay: f.resolvedDay||today.day } : null;
      await api('feedback_set_status', {method:'POST', body:Object.assign({id:f.id, status:stEl.value}, extra||{})});
    }
    state.feedbackAdminForm = null;
    await loadFeedbackList(); render();
    showToast(f? 'پیشنهاد ذخیره شد' : 'پیشنهاد ثبت شد');
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteFeedback(id){
  if(!confirm('این پیشنهاد حذف شود؟')) return;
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
    await api('users_save', {method:'POST', body});
    const activeEl = document.getElementById('nu-active');
    const cur = isEdit ? APP_USERS.find(x=>x.id===state.userModal) : null;
    if(activeEl && cur && !activeEl.disabled && (activeEl.value==='1')!==!!cur.active) await api('users_toggle_active', {method:'POST', body:{id:cur.id}});
    showToast(isEdit? 'اطلاعات کاربر به‌روزرسانی شد' : 'کاربر جدید اضافه شد');
    state.userModal = null;
    await loadUsersAndRoles();
    render();
  }catch(e){ alert(e.message || 'خطا در ذخیره کاربر'); }
}
async function changeUserRole(id, roleId){
  const u = APP_USERS.find(x=>x.id===id); if(!u) return;
  try{ await api('users_save', {method:'POST', body:{id, fullName:u.fullName, username:u.username, roleId}}); u.roleId = roleId; render(); }
  catch(e){ showToast('خطا در تغییر نقش'); }
}
async function toggleUserActive(id){
  try{ await api('users_toggle_active', {method:'POST', body:{id}}); await loadUsersAndRoles(); render(); }
  catch(e){ showToast('خطا در تغییر وضعیت کاربر'); }
}
async function resetUserPassword(id){
  const u = APP_USERS.find(x=>x.id===id);
  if(!u) return;
  const np = prompt('رمز عبور جدید برای «'+u.fullName+'» را وارد کنید:');
  if(!np || !np.trim()) return;
  try{
    await api('users_save', {method:'POST', body:{id, fullName:u.fullName, username:u.username, roleId:u.roleId, password:np}});
    showToast('رمز عبور تغییر کرد');
  }catch(e){ alert(e.message || 'خطا در تغییر رمز'); }
}
async function deleteUser(id){
  const u = APP_USERS.find(x=>x.id===id);
  if(!u) return;
  if(!confirm('کاربر «'+u.fullName+'» حذف شود؟')) return;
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
    await api('roles_save', {method:'POST', body});
    showToast(isEdit? 'نام نقش به‌روزرسانی شد' : 'نقش جدید اضافه شد');
    state.roleModal = null;
    await loadUsersAndRoles();
    render();
  }catch(e){ alert(e.message || 'خطا در ذخیره نقش'); }
}
async function deleteRole(id){
  const ro = roleById(id);
  if(!ro) return;
  if(!confirm('نقش «'+ro.name+'» حذف شود؟')) return;
  try{ await api('roles_delete', {method:'POST', body:{id}}); if(state.roleModal===id) state.roleModal = null; await loadUsersAndRoles(); render(); }
  catch(e){ alert(e.message || 'این نقش به یک یا چند کاربر اختصاص دارد؛ ابتدا نقش آن کاربران را تغییر دهید.'); }
}
function openRolePreview(roleId){
  const url = new URL(location.href);
  url.searchParams.set('previewRole', roleId);
  window.open(url.toString(), '_blank');
}
function applyRolePreviewFromUrl(){
  const roleId = new URLSearchParams(location.search).get('previewRole');
  if(!roleId) return;
  const ro = roleById(roleId);
  if(!ro) return;
  const allowed = Object.keys(ro.permissions||{}).filter(k=>ro.permissions[k]);
  state.authUser = { ...state.authUser, roleId: ro.id, permissions: allowed };
  state.rolePreviewName = ro.name;
}
function rolePreviewBannerHtml(){
  return `<div style="flex:none;background:#171614;color:#fff;padding:9px 16px;font-size:12.5px;font-weight:700;display:flex;align-items:center;gap:10px">
    <span style="width:16px;height:16px;flex:none">${ICO.eye}</span><span>پیش‌نمایش دسترسی — نقش «${state.rolePreviewName}»</span><span style="flex:1"></span>
    <button class="btn small" style="background:#fff;color:#171614" onclick="window.close()">بستن</button>
  </div>`;
}
async function togglePermission(roleId, pageId, checked){
  const ro = roleById(roleId);
  if(ro) ro.permissions[pageId] = checked;
  try{ await api('permission_toggle', {method:'POST', body:{roleId, pageId, allowed:checked}}); }
  catch(e){ showToast('خطا در ذخیره دسترسی'); }
}
function userModalHtml(){
  if(!state.userModal) return '';
  const isEdit = state.userModal!=='new';
  const u = isEdit ? APP_USERS.find(x=>x.id===state.userModal) : null;
  const q = v => String(v||'').replace(/"/g,'&quot;');
  return stdFormHtml({ recordId: u? u.id : null, entity:'کاربر', isEdit, name: u? u.fullName : '', formKey:'user',
    onSave:'saveUserModal()', onClose:'closeUserModal', onDelete: u? `deleteUser('${u.id}')` : null, body:`
      <div class="field"><label>نام کامل</label><input id="nu-name" placeholder="مثلاً: نگار احمدی" value="${u? q(u.fullName):''}"/></div>
      <div class="field"><label>نام کاربری</label><input id="nu-username" placeholder="مثلاً: n.ahmadi" value="${u? q(u.username):''}"/></div>
      <div class="field"><label>رمز عبور</label><input id="nu-password" type="password" placeholder="${isEdit? 'برای تغییر رمز پر کنید — در غیر این صورت خالی بگذارید' : 'رمز عبور'}"/></div>
      <div class="sf-row">
        <div class="field"><label>نقش</label><select id="nu-role">${ROLES.map(ro=>`<option value="${ro.id}" ${u && ro.id===u.roleId?'selected':''}>${ro.name}</option>`).join('')}</select></div>
        <div class="field"><label>واحد</label><select id="nu-dept">${DEPARTMENTS.map(d=>`<option ${u&&u.department===d?'selected':''}>${d}</option>`).join('')}</select></div>
      </div>
      ${u? `<div class="field"><label>وضعیت</label><select id="nu-active" ${can('users','userstatus')?'':'disabled'}><option value="1" ${u.active?'selected':''}>فعال</option><option value="0" ${u.active?'':'selected'}>غیرفعال</option></select></div>` : ''}` });
}
function roleModalHtml(){
  if(!state.roleModal) return '';
  const isEdit = state.roleModal!=='new';
  const ro = isEdit ? roleById(state.roleModal) : null;
  return stdFormHtml({ recordId: ro? ro.id : null, entity:'نقش', isEdit, name: ro? ro.name : '', width:420, formKey:'role',
    onSave:'saveRoleModal()', onClose:'closeRoleModal', onDelete: ro? `deleteRole('${ro.id}')` : null, body:`
      <div class="field"><label>نام نقش</label><input id="nr-name" placeholder="مثلاً: کارشناس پشتیبانی" value="${ro? String(ro.name).replace(/"/g,'&quot;'):''}"/></div>
      ${isEdit? `<button type="button" class="btn secondary" style="width:100%;height:40px;border-radius:12px;background:#F5F5F3;border:none" onclick="closeRoleModal();openPermsEditor('${ro.id}')">${ICO.settings} تنظیم دسترسی‌ها</button>` : `<div class="de-hint" style="margin:0">پس از ساخت، دسترسی‌ها را از همین فرم یا جدول نقش‌ها تنظیم کنید.</div>`}` });
}
function toggleSidebarUserMenu(){ state.sidebarUserMenuOpen = !state.sidebarUserMenuOpen; render(); }
function openProfileModal(){ state.profileModal = true; state.sidebarUserMenuOpen = false; state.mobileUserMenuOpen = false; render(); }
function closeProfileModal(){ state.profileModal = false; render(); }
function profileModalHtml(){
  if(!state.profileModal) return '';
  const fullName = state.authUser ? state.authUser.fullName : '';
  return stdFormHtml({ entity:'پروفایل', isEdit:true, name:'', width:420, onSave:`saveProfileModal()`, saveLabel:'ذخیره', onClose:'closeProfileModal', body:`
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
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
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


/* ======================= PAGE: ACTIVITIES (تعریف/گزارش/تقویم) ======================= */
function activityOwnerLabel(a){
  const u = userById(a.ownerRoleId);
  return u ? u.fullName : ((roleById(a.ownerRoleId)||{}).name||'');
}
function activityScheduleLabel(a){
  if(!a.scheduleType) return '—';
  const timeSuffix = a.timeFrom ? ` (${faDigits(a.timeFrom)}${a.timeTo? '–'+faDigits(a.timeTo) : ''})` : '';
  if(a.scheduleType==='until') return 'تا ' + fmtDate(a.schDay,a.schMonth,a.schYear) + timeSuffix;
  if(a.scheduleType==='from') return 'از ' + fmtDate(a.schDay,a.schMonth,a.schYear) + timeSuffix;
  if(a.scheduleType==='on') return 'در ' + fmtDate(a.schDay,a.schMonth,a.schYear) + timeSuffix;
  if(a.scheduleType==='daily') return 'روزانه' + timeSuffix;
  if(a.scheduleType==='weekly') return 'هر ' + a.weekday + timeSuffix;
  if(a.scheduleType==='monthly') return 'روز ' + faDigits(a.monthDay) + ' هر ماه' + timeSuffix;
  if(a.scheduleType==='yearly') return faDigits(a.monthDay) + ' ' + a.schMonth + ' هرسال' + timeSuffix;
  if(a.scheduleType==='processStart') return a.processStartCondition || 'شروع فرایند';
  return '—';
}
function toggleActRowExpand(id){ state.actExpandedId = state.actExpandedId===id ? null : id; render(); }
function setActSort(col){
  if(state.actSortCol===col) state.actSortDir = state.actSortDir==='asc'?'desc':'asc';
  else { state.actSortCol = col; state.actSortDir = 'asc'; }
  render();
}
function changeActFilter(col, value){ state.actFilters[col] = value; render(); }
function sortArrow(col){ return state.actSortCol===col ? (state.actSortDir==='asc'?' ▲':' ▼') : ''; }

/* ======================= SHARED DATA-TABLE UTILITY (pagination + sort) ======================= */
/* ======================================================================
   جدول واحد دنتیک — dentikTable(key, opts)
   ظاهر همه‌جا از tables.css می‌آید. هر ستون: {id, label, align:'right'|'center', width, sort:row=>مقدار,
   filter:true, text:row=>متن (برای فیلتر)، cell:row=>html, ellipsis, strong, total:list=>html}
   opts: {cols, list, rowClick:row=>'js', rowActions:row=>'<td>..', emptyText, totals:true}
   کاربر می‌تواند ستون‌ها را روشن/خاموش و با کشیدن جابه‌جا کند (ذخیره در مرورگر هر کاربر).
   ====================================================================== */
const DT_COLS = {};
const DT_FILTERED_LISTS = {};
/* نسخهٔ ترتیب پیش‌فرض ستون‌ها: با تغییر ترتیب پیش‌فرض یک جدول، نسخه‌اش بالا می‌رود تا ترتیب ذخیره‌شدهٔ قبلی کاربران کنار گذاشته شود */
const DT_PREFS_VER = { activities:2 };
const dtPrefsKey = key => 'dentik.cols.'+key+(DT_PREFS_VER[key]? '.v'+DT_PREFS_VER[key] : '');
function dtPrefs(key, cols){
  let p = null; try{ p = JSON.parse(localStorage.getItem(dtPrefsKey(key))||'null'); }catch(e){}
  const fresh = !p;
  p = p || {};
  const ids = cols.map(c=>c.id);
  const order = (p.order||[]).filter(id=>ids.includes(id));
  ids.forEach(id=>{ if(!order.includes(id)) order.push(id); });
  /* ستون‌های defaultHidden تا وقتی کاربر خودش روشنشان نکند پنهان‌اند */
  const hidden = fresh ? cols.filter(c=>c.defaultHidden).map(c=>c.id) : (p.hidden||[]).filter(id=>ids.includes(id));
  return { order, hidden };
}
function dtSavePrefs(key, p){ try{ localStorage.setItem(dtPrefsKey(key), JSON.stringify(p)); }catch(e){} }
function dtToggleMenu(key){ state.dtColMenu = state.dtColMenu===key ? null : key; render(); }
function dtToggleCol(key, id){
  const p = dtPrefs(key, DT_COLS[key]);
  if(p.hidden.includes(id)) p.hidden = p.hidden.filter(x=>x!==id);
  else if(DT_COLS[key].length - p.hidden.length > 1) p.hidden.push(id);
  dtSavePrefs(key, p); render();
}
function dtResetCols(key){ dtSavePrefs(key, {order:[], hidden:[]}); render(); }
let dtDragId = null;
function dtDragStart(e, id){ dtDragId = id; e.dataTransfer.effectAllowed = 'move'; try{ e.dataTransfer.setData('text/plain', id); }catch(err){} e.currentTarget.classList.add('dt-dragging'); }
function dtDragOver(e){ e.preventDefault(); e.currentTarget.classList.add('dt-over'); }
function dtDragLeave(e){ e.currentTarget.classList.remove('dt-over'); }
function dtDrop(e, key, targetId){
  e.preventDefault();
  if(!dtDragId || dtDragId===targetId){ render(); return; }
  const p = dtPrefs(key, DT_COLS[key]);
  p.order = p.order.filter(x=>x!==dtDragId);
  p.order.splice(p.order.indexOf(targetId), 0, dtDragId);
  dtDragId = null; dtSavePrefs(key, p); render();
}
function dtSetSearch(key, val){
  const st = getTableState(key); st.search = val; st.page = 1; render();
  const el = document.getElementById('dts-'+key);
  if(el){ el.focus(); try{ el.setSelectionRange(val.length, val.length); }catch(e){} }
}
function pgSelectHtml(id, options, current, exprTemplate){
  const found = options.find(o=>o[0]!==null && String(o[0])===String(current));
  const label = found ? found[1] : (options[0]?options[0][1]:'');
  const btnId = 'pgsel-'+id;
  const open = state.pgSelectOpen===id;
  const itemsHtml = options.map(([v,l])=>{
    if(v===null) return `<div class="pg-select-sep">${l}</div>`;
    const expr = exprTemplate.split('%V%').join(String(v).replace(/'/g,"\\'"));
    return `<button type="button" class="pg-select-item ${String(v)===String(current)?'active':''}" onclick="closePgSelect();${expr}">${l}</button>`;
  }).join('');
  return `<div style="position:relative;display:inline-block">
    <button type="button" id="${btnId}" class="pg-ctl" onclick="event.stopPropagation();togglePgSelect('${id}')">
      <span>${label}</span>
      <svg viewBox="0 0 10 6" width="9" height="6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M1 1l4 4 4-4"/></svg>
    </button>
    ${open ? `<div class="row-menu-panel pg-select-menu" data-btn-id="${btnId}" style="visibility:hidden" onclick="event.stopPropagation()">${itemsHtml}</div>` : ''}
  </div>`;
}
function togglePgSelect(id){
  state.pgSelectOpen = state.pgSelectOpen===id ? null : id;
  if(state.pgSelectOpen && PG_SELECT_REFRESH[id]) PG_SELECT_REFRESH[id]().then(()=>{ if(state.pgSelectOpen===id) render(); });
  render();
}
/* منوهایی که هنگام باز شدن داده‌شان تازه می‌شود (مثلاً لیست کاربران در فیلتر تسک‌ها) */
const PG_SELECT_REFRESH = { tasksScope: ()=>loadUsersAndRoles(), calScope: ()=>loadUsersAndRoles() };
function closePgSelect(){ state.pgSelectOpen = null; }
function dtFilterSelectsHtml(key, cols){
  if(!tableCfg(key, 'filter', true)) return '';
  const st = getTableState(key);
  return cols.filter(c=>c.filter==='select').map(c=>{
    const cur = st.filters[c.id]||'all';
    return pgSelectHtml('dtf_'+key+'_'+c.id, c.options, cur, `dtSetFilter('${key}','${c.id}','%V%')`);
  }).join('');
}
function dtSearchBoxHtml(key, cols){
  if(!tableCfg(key, 'search', true)) return '';
  const st = getTableState(key);
  if(!cols.length) return '';
  return `<label class="pg-search ${st.search?'has-val':''}"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="dts-${key}" type="text" placeholder="جستجو" value="${(st.search||'').replace(/"/g,'&quot;')}" oninput="dtSetSearch('${key}',this.value)"/></label>`;
}
function dtToolsHtml(key, cols){
  const st = getTableState(key);
  return dtFilterSelectsHtml(key, cols) + dtSearchBoxHtml(key, cols);
}
function dtSetFilter(key, col, val){
  const st = getTableState(key); st.filters[col] = val; st.page = 1; render();
  const el = document.getElementById(`dtf-${key}-${col}`);
  if(el){ el.focus(); try{ el.setSelectionRange(val.length, val.length); }catch(e){} }
}
function dentikTable(key, o){
  DT_COLS[key] = o.cols;
  DT_SEEN[key] = true;
  const st = getTableState(key);
  const prefs = dtPrefs(key, o.cols);
  const vis = prefs.order.filter(id=>!prefs.hidden.includes(id)).map(id=>o.cols.find(c=>c.id===id));
  const canSort = tableCfg(key, 'sort', true), canFilter = tableCfg(key, 'filter', true), clipOn = tableCfg(key, 'clip', true);
  const qs = tableCfg(key, 'search', true) ? toLatinDigits((st.search||'').trim().toLowerCase()) : '';
  /* جست‌وجو در همهٔ ستون‌ها: متن ستون (text) یا متن قابل‌مشاهدهٔ سلول؛ ارقام فارسی و انگلیسی یکسان */
  const searchText = (c, r) => { try{ return toLatinDigits(String(c.text ? c.text(r) : (c.cell ? c.cell(r) : '')).replace(/<[^>]*>/g,' ').replace(/&[a-z]+;/g,' ')).toLowerCase(); }catch(e){ return ''; } };
  let list = o.list.filter(r=>{
    if(qs && !o.cols.some(c=>searchText(c, r).includes(qs))) return false;
    return o.cols.every(c=>{
      if(c.filter!=='select' || !canFilter) return true;
      const raw = st.filters[c.id]||'';
      return !raw || raw==='all' || (c.match ? c.match(r, raw) : true);
    });
  });
  const getters = {}; if(canSort) o.cols.forEach(c=>{ if(c.sort) getters[c.id] = c.sort; });
  list = sortList(key, list, getters);
  DT_FILTERED_LISTS[key] = list;
  const paging = tableCfg(key, 'paging', o.paging!==false);
  let pageItems = list, pageInfo = null;
  if(paging){ const pg = paginateList(key, list); pageItems = pg.pageItems; const { pageItems:_x, ...info } = pg; pageInfo = info; }
  const align = c => c.align==='right' ? 'dt-right' : '';
  const gripSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
  const colsIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/></svg>';
  const btnId = `dt-colbtn-${key}`;
  const showMenu = tableCfg(key, 'columns', o.menu!==false);
  const menuOpen = showMenu && state.dtColMenu===key;
  const menu = menuOpen ? `<div class="row-menu-panel dt-colmenu" data-btn-id="${btnId}" style="visibility:hidden" onclick="event.stopPropagation()">
      <div class="dt-colmenu-title"><span>ستون‌ها</span><button type="button" style="border:none;background:none;font-family:inherit;font-size:11px;color:var(--ink-faint);cursor:pointer" onclick="dtResetCols('${key}')">بازنشانی</button></div>
      ${prefs.order.map(id=>{ const c = o.cols.find(x=>x.id===id); const on = !prefs.hidden.includes(id);
        return `<div class="dt-colitem ${on?'':'dt-off'}" draggable="true" ondragstart="dtDragStart(event,'${id}')" ondragover="dtDragOver(event)" ondragleave="dtDragLeave(event)" ondrop="dtDrop(event,'${key}','${id}')" ondragend="dtDragId=null;render()">
          <span class="dt-grip">${gripSvg}</span><span>${c.label||c.menuLabel||''}</span>
          <button type="button" class="dt-switch ${on?'on':''}" onclick="dtToggleCol('${key}','${id}')"></button>
        </div>`; }).join('')}
    </div>` : '';
  const head = vis.map(c=>{
    const active = st.sortCol===c.id;
    const arrow = active ? (st.sortDir==='asc'?'▲':'▼') : '⇅';
    return (c.sort && canSort)
      ? `<th class="dt-sortable ${align(c)} ${active?'dt-sorted':''}" onclick="tableSetSort('${key}','${c.id}')"><span class="dt-sort">${arrow}</span>${c.label}</th>`
      : `<th class="${align(c)}">${c.label||''}</th>`;
  }).join('');
  /* ستون با dedupe:true مقدار تکراری ردیف قبلی را دوباره نمی‌نویسد (مثل گروه در بخش‌بندی مشتریان) */
  const tdOf = (c, r, isChild, prev) => (c.dedupe && prev && c.text && String(c.text(prev))===String(c.text(r)))
    ? `<td class="${align(c)} dt-dup"></td>`
    : `<td class="${align(c)} ${c.strong?'dt-strong':''}">${dtDigits(c, clipOn? dtClip(c, r, c.cell(r, isChild)) : c.cell(r, isChild))}</td>`;
  const spacerTd = o.compact ? '<td class="dt-spacer"></td>' : '';
  const spacerTh = o.compact ? '<th class="dt-spacer"></th>' : '';
  const ncols = vis.length + 1 + (o.compact?1:0);
  const rows = pageItems.map((r, ri)=>{
    let out = `<tr class="${o.rowClick?'dt-click':''} ${o.parentRows?'dt-parent':''} ${ri%2? 'dt-alt' : ''}" ${o.rowClick?`onclick="${o.rowClick(r)}"`:''} ${o.rowAttrs?o.rowAttrs(r):''}>
      ${vis.map(c=>tdOf(c, r, false, ri>0? pageItems[ri-1] : null)).join('')}${spacerTd}
      ${o.rowActions ? o.rowActions(r, false) : '<td class="dt-actions"></td>'}
    </tr>`;
    if(o.children){
      (o.children(r)||[]).forEach(ch=>{
        out += `<tr class="dt-child ${ch.cls||''}" ${ch.attrs||''} style="${ch.style||''}">
          ${vis.map(c=>tdOf(c, ch.row, true)).join('')}${spacerTd}
          ${o.rowActions ? o.rowActions(ch.row, true) : '<td class="dt-actions"></td>'}
        </tr>`;
      });
    }
    if(o.expandHtml){
      const ex = o.expandHtml(r);
      if(ex) out += `<tr class="dt-expand"><td colspan="${ncols}">${ex}</td></tr>`;
    }
    return out;
  }).join('');
  const foot = o.totals && list.length && vis.some(c=>c.total) ? `<tfoot><tr>${vis.map(c=>`<td class="${align(c)}">${c.total? c.total(list) : ''}</td>`).join('')}${spacerTd}<td></td></tr></tfoot>` : '';
  const aw = o.actionsWidth ? `${o.actionsWidth}px` : 'var(--dt-row-actions-width)';
  const spacerCol = o.compact ? `<col class="dt-spacer" style="width:100%">` : '';
  const clipW = tableCfg(key, 'clipWidth', 0);
  return `<div class="dt-wrap" id="dt-src-${key}" ${clipW? `style="--dt-clip-w:${clipW}px"` : ''}><div class="dt-card">
    <div class="dt-scroll ${o.nested?'dt-scroll-free':''}"><table class="dt ${o.compact?'dt-compact':''} ${o.cls||''} ${o.nested?'dt-nested':''} ${!o.nested?'dt-zebra':''}">
      <colgroup>${vis.map(c=>`<col ${c.width?`style="width:${c.width}px"`:''}>`).join('')}${spacerCol}<col style="width:${aw}"></colgroup>
      <thead>
        <tr>${head}${spacerTh}<th class="dt-actions"><span class="dt-headbtns">${o.noPrint? '' : `<button type="button" class="dt-colbtn" title="چاپ / PDF" onclick="event.stopPropagation();openPrintDialog('table','${key}','print')">${ICO.print}</button>`}${showMenu?`<button type="button" id="${btnId}" class="dt-colbtn" title="ستون‌ها" onclick="event.stopPropagation();dtToggleMenu('${key}')">${colsIcon}</button>`:''}</span></th></tr>
      </thead>
      <tbody>${rows || `<tr><td class="dt-empty" colspan="${ncols}"><div class="dt-empty-box">${ICO.inbox}<span>${o.emptyText||'موردی یافت نشد'}</span></div></td></tr>`}</tbody>
      ${foot}
    </table></div>
    ${paging ? tableFooterHtml(key, pageInfo) : ''}
  </div></div>${menu}`;
}
/* متن بلندِ هر سلول سه‌نقطه می‌خورد و با نگه‌داشتن موس کاملش دیده می‌شود (پیش‌فرضِ همهٔ جدول‌ها؛ ستون با clip:false مستثناست) */
function dtClip(c, r, html){
  if(c.clip===false || html===null || html===undefined) return html;
  const str = String(html);
  const plain = !/[<>]/.test(str);
  if(!plain && !c.ellipsis) return str;
  const full = c.text ? String(c.text(r)||'') : str.replace(/<[^>]*>/g,'');
  return `<span class="dt-clip" data-tip="${full.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}">${str}</span>`;
}
/* تولتیپ سراسری: فقط وقتی متن واقعاً بریده شده باشد */
(function(){
  let tipEl = null;
  const hide = ()=>{ if(tipEl){ tipEl.remove(); tipEl = null; } };
  document.addEventListener('mouseover', e=>{
    /* data-tip: فقط وقتی متن بریده شده؛ data-hint: همیشه (مثل راهنمای نمودارها) */
    const el = e.target.closest && e.target.closest('[data-tip],[data-hint]');
    if(!el){ hide(); return; }
    const isHint = el.hasAttribute('data-hint');
    const text = isHint ? el.getAttribute('data-hint') : el.dataset.tip;
    if(!text || (!isHint && el.scrollWidth <= el.clientWidth + 1)) { hide(); return; }
    hide();
    tipEl = document.createElement('div');
    tipEl.className = 'dt-tip';
    tipEl.textContent = text;
    document.body.appendChild(tipEl);
    const b = el.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
    let left = Math.min(Math.max(8, b.right - t.width), window.innerWidth - t.width - 8);
    let top = b.bottom + 6; if(top + t.height > window.innerHeight - 8) top = b.top - t.height - 6;
    tipEl.style.left = left+'px'; tipEl.style.top = top+'px';
  });
  document.addEventListener('scroll', hide, true);
})();
/* ======================= تنظیمات جدول‌ها =======================
   مدیر برای هر جدول امکانات را روشن/خاموش می‌کند (برای همهٔ کاربران، در دیتابیس)؛ مقدار تنظیم‌نشده = پیش‌فرض کد.
   ترتیب/نمایش ستون‌ها همچنان برای هر کاربر جداست. هر جدول جدید با dentikTable خودکار اینجا هم قابل تنظیم است. */
let TABLE_SETTINGS = {};
const DT_SEEN = {};
const TABLE_REGISTRY = [
  ['activities','فعالیت‌ها','فرایندها'], ['protocolsBank','پروتکل‌ها','فرایندها'], ['appForms','فرم‌ها','فرایندها'], ['checklists','چک‌لیست‌ها','فرایندها'],
  ['tasks','تسک‌ها','تسک‌ها'], ['meetings','جلسات','جلسات'], ['meetingTasks','تسک‌های جلسه','جلسات'], ['branding','برندبوک','برندینگ'], ['segments','بخش‌بندی مشتریان','برندینگ'],
  ['ads','تبلیغات','بازاریابی'], ['campaigns','کمپین‌ها','بازاریابی'],
  ['mkLeads','فرصت‌ها (آزمایشی)','بازاریابی'], ['mkNotes','یادداشت‌ها (آزمایشی)','بازاریابی'], ['mkCampaigns','کمپین‌ها (آزمایشی)','بازاریابی'], ['mkAds','تبلیغات (آزمایشی)','بازاریابی'], ['mkChannels','کانال‌ها (آزمایشی)','بازاریابی'], ['mkAttribution','منبع مشتریان (آزمایشی)','بازاریابی'], ['sales','فروش‌ها','فروش'], ['persons','مشتریان','فروش'], ['finTxns','دریافت و پرداخت','مالی'], ['finCheques','چک‌ها','مالی'], ['invPurchases','خریدها','خرید و انبار'], ['invStock','موجودی کالا','خرید و انبار'], ['invAdjust','اصلاحیه‌های انبار','خرید و انبار'], ['invProfit','سود کالاها','خرید و انبار'], ['finAccounts','حساب‌ها','مالی'], ['finPersons','مانده اشخاص','مالی'], ['products','محصولات','فروش'],
  ['services','خدمات','خدمات'], ['feedback-review','پیشنهادها — در حال بررسی','نرم‌افزار'], ['feedback-in_progress','پیشنهادها — در حال انجام','نرم‌افزار'], ['feedback-done','پیشنهادها — انجام‌شده','نرم‌افزار'], ['feedback-cancelled','پیشنهادها — ردشده','نرم‌افزار'],
  ['roles','نقش‌ها','تنظیمات'], ['users','کاربرها','تنظیمات'], ['businessUnits','واحدها','تنظیمات'], ['mktChannels','کانال‌ها','تنظیمات'], ['adTypes','روش‌های تبلیغات','تنظیمات'],
];
/* [کلید، عنوان کامل در فرم، عنوان کوتاه ستون در فهرست جدول‌ها] */
const TABLE_FEATURES = [ ['add','دکمهٔ افزودن','افزودن'], ['views','انتخاب حالت نمایش (لیست / کانبان / تقویم)','حالت نمایش'], ['search','جست‌وجو','جست‌وجو'],
  ['sort','مرتب‌سازی با کلیک روی سرستون','مرتب‌سازی'], ['filter','فیلترهای ستونی','فیلتر'], ['columns','تنظیم ستون‌ها (نمایش/ترتیب)','ستون‌ها'],
  ['paging','صفحه‌بندی','صفحه‌بندی'], ['clip','سه‌نقطه برای متن بلند','سه‌نقطه'] ];
function tableCfg(key, name, dflt){ const c = TABLE_SETTINGS[key]; return (c && c[name]!==undefined && c[name]!==null && c[name]!=='') ? c[name] : dflt; }
async function loadTableSettings(){
  try{ const rows = await api('table_settings_list'); TABLE_SETTINGS = {}; (rows||[]).forEach(r=>{ try{ TABLE_SETTINGS[r.table_key] = JSON.parse(r.config||'{}')||{}; }catch(e){} }); }
  catch(e){}
}
function tablesRegistryList(){
  const known = TABLE_REGISTRY.map(([key,label,section])=>({key,label,section}));
  Object.keys(DT_SEEN).filter(k=>!known.some(t=>t.key===k)).forEach(k=>known.push({key:k, label:k, section:'سایر'}));
  return known;
}
function settingsTablesHtml(){
  const on = (t, f)=> tableCfg(t.key, f, true)!==false;
  const mark = v => v? '<span style="color:var(--ink)">✓</span>' : '<span style="color:var(--ink-faint)">—</span>';
  const cols = [
    { id:'label', label:'جدول', align:'right', strong:true, sort:t=>t.label, filter:true, text:t=>t.label, cell:t=>t.label },
    { id:'section', label:'بخش', width:110, sort:t=>t.section, filter:true, text:t=>t.section, cell:t=>t.section },
    ...TABLE_FEATURES.map(([f,l,short])=>({ id:f, label:short, width:90, cell:t=>mark(on(t,f)) })),
    { id:'pageSize', label:'ردیف در صفحه', width:110, cell:t=>`<span class="num">${fmtNum(tableCfg(t.key,'pageSize',20))}</span>` },
  ];
  return `<div class="toolbar-row"><div class="settings-h">جدول‌ها</div><span style="flex:1"></span>${dtSearchBoxHtml('tablesSettings', cols)}</div>
    <div class="de-hint" style="margin:0 0 12px">امکانات هر جدول برای همهٔ کاربران از اینجا تنظیم می‌شود. هر تغییری در طراحی جدول استاندارد، خودکار در همهٔ جدول‌ها اعمال می‌شود.</div>
    ${dentikTable('tablesSettings', { cols, list:tablesRegistryList(), emptyText:'جدولی نیست', rowClick:t=>`openTableSettingsForm('${t.key}')` })}
    ${tableSettingsFormHtml()}`;
}
function openTableSettingsForm(key){ state.tableSettingsKey = key; render(); }
function closeTableSettingsForm(){ state.tableSettingsKey = null; render(); }
function tableSettingsFormHtml(){
  const key = state.tableSettingsKey; if(!key) return '';
  const t = tablesRegistryList().find(x=>x.key===key) || {key, label:key};
  const pageSize = +tableCfg(key,'pageSize',20), clipW = +tableCfg(key,'clipWidth',0);
  return stdFormHtml({ entity:'جدول', isEdit:true, name:t.label, width:460, onSave:'saveTableSettingsForm()', onClose:'closeTableSettingsForm', body:`
    <div class="field"><label>امکانات</label>
      ${TABLE_FEATURES.map(([f,l])=>`<label class="ts-row"><input type="checkbox" id="ts-${f}" ${tableCfg(key,f,true)!==false?'checked':''}/> ${l}</label>`).join('')}
    </div>
    <div class="sf-row">
      <div class="field"><label>ردیف در هر صفحه (پیش‌فرض)</label><select id="ts-pageSize">${[10,20,50,100].map(n=>`<option value="${n}" ${pageSize===n?'selected':''}>${faDigits(n)}</option>`).join('')}</select></div>
      <div class="field"><label>عرض متن قبل از سه‌نقطه</label><select id="ts-clipWidth">${[[0,'پیش‌فرض (۲۶۰)'],[160,'۱۶۰'],[200,'۲۰۰'],[320,'۳۲۰'],[420,'۴۲۰']].map(([v,l])=>`<option value="${v}" ${clipW===v?'selected':''}>${l}</option>`).join('')}</select></div>
    </div>` });
}
async function saveTableSettingsForm(){
  const key = state.tableSettingsKey; if(!key) return;
  const config = {};
  TABLE_FEATURES.forEach(([f])=>{ if(!document.getElementById('ts-'+f).checked) config[f] = false; });
  const ps = +document.getElementById('ts-pageSize').value; if(ps!==20) config.pageSize = ps;
  const cw = +document.getElementById('ts-clipWidth').value; if(cw) config.clipWidth = cw;
  try{
    await api('table_settings_save', {method:'POST', body:{key, config}});
    TABLE_SETTINGS[key] = config;
    Object.values(state.tableStates||{}).forEach(st=>{ st.userPageSize = false; });
    showToast('تنظیمات جدول ذخیره شد');
    closeTableSettingsForm();
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
/* اعداد همهٔ جدول‌ها فارسی نمایش داده می‌شوند؛ جز ستون‌های عنوان/نام (مثل عنوان محصول) که همان‌طور که ثبت شده می‌مانند.
   ستونی که باید دست‌نخورده بماند: keepDigits:true (یا شناسهٔ title/name/label/product/products/username). */
const DT_KEEP_DIGIT_COLS = /^(title|name|label|product|products|username)$/;
function dtDigits(c, html){
  if(html===null || html===undefined) return html;
  if(c.keepDigits || (c.keepDigits!==false && DT_KEEP_DIGIT_COLS.test(c.id))) return html;
  return String(html).replace(/(^|>)([^<]+)/g, (m, a, t)=> a + t.replace(/&#?\w+;|[0-9]/g, x=> x.length>1 ? x : faDigits(x)));
}
function getTableState(key){
  if(!state.tableStates) state.tableStates = {};
  if(!state.tableStates[key]) state.tableStates[key] = { page:1, pageSize:20, sortCol:null, sortDir:'asc', filters:{} };
  return state.tableStates[key];
}
function tableSetFilter(key, col, value){
  const st = getTableState(key);
  st.filters[col] = value;
  st.page = 1;
  render();
}
function filterThHtml(key, col, placeholder){
  const st = getTableState(key);
  const v = st.filters[col] || '';
  return `<th style="padding:4px;background:#fff"><input type="text" placeholder="${placeholder||''}" value="${v}" oninput="tableSetFilter('${key}','${col}', this.value)" style="width:100%;font-family:inherit;font-size:11px;padding:4px;border:1px solid rgba(0,0,0,.14);border-radius:3px;background:#fff"/></th>`;
}
function tableSetSort(key, col){
  const st = getTableState(key);
  if(st.sortCol===col) st.sortDir = st.sortDir==='asc'?'desc':'asc';
  else { st.sortCol = col; st.sortDir = 'asc'; }
  st.page = 1;
  render();
}
function tableSetPage(key, page){ getTableState(key).page = page; render(); }
function tableSetPageSize(key, size){ const st=getTableState(key); st.pageSize=+size; st.userPageSize=true; st.page=1; render(); }
function paginateList(key, list){
  const st = getTableState(key);
  if(!st.userPageSize) st.pageSize = +tableCfg(key, 'pageSize', 20) || 20;
  const totalPages = Math.max(1, Math.ceil(list.length / st.pageSize));
  st.page = Math.min(Math.max(1, st.page), totalPages);
  const start = (st.page-1)*st.pageSize;
  return { pageItems: list.slice(start, start+st.pageSize), totalPages, page: st.page, pageSize: st.pageSize, total: list.length };
}
/* صفحه‌بندی استاندارد: اولین · قبلی · حداکثر ۵ شمارهٔ اطراف صفحهٔ جاری · بعدی · آخرین (go = p => 'js') */
function pagerHtml(page, totalPages, go){
  if(totalPages<=1) return '';
  const WIN = 3;
  let from = Math.max(1, page - Math.floor(WIN/2)), to = Math.min(totalPages, from + WIN - 1);
  from = Math.max(1, to - WIN + 1);
  const chev = (pts, two) => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${two? `<polyline points="${pts[0]}"/><polyline points="${pts[1]}"/>` : `<polyline points="${pts}"/>`}</svg>`;
  const nav = (p, title, icon, off) => `<button type="button" class="pg-btn pg-nav" title="${title}" ${off?'disabled':`onclick="${go(p)}"`}>${icon}</button>`;
  let nums = '';
  for(let p=from; p<=to; p++) nums += `<button type="button" class="pg-btn ${p===page?'active':''}" ${p===page?'aria-current="page"':`onclick="${go(p)}"`}>${faDigits(p)}</button>`;
  return `<div class="dt-pages">
    ${nav(1, 'اولین صفحه', chev(['6 6 12 12 6 18','12 6 18 12 12 18'], true), page<=1)}
    ${nav(page-1, 'صفحهٔ قبلی', chev('9 6 15 12 9 18'), page<=1)}
    ${from>1? '<span class="pg-gap">…</span>' : ''}${nums}${to<totalPages? '<span class="pg-gap">…</span>' : ''}
    ${nav(page+1, 'صفحهٔ بعدی', chev('15 6 9 12 15 18'), page>=totalPages)}
    ${nav(totalPages, 'آخرین صفحه', chev(['18 6 12 12 18 18','12 6 6 12 12 18'], true), page>=totalPages)}
  </div>`;
}
function tableFooterHtml(key, pageInfo){
  const { total, page, totalPages, pageSize } = pageInfo;
  const pageBtns = pagerHtml(page, totalPages, p=>`tableSetPage('${key}',${p})`);
  return `<div class="dt-foot">
    <span>${fmtNum(total)} ردیف — تعداد در صفحه</span>
    <select onchange="tableSetPageSize('${key}', this.value)">
      ${[10,20,50,100].map(n=>`<option value="${n}" ${pageSize===n?'selected':''}>${faDigits(n)}</option>`).join('')}
    </select>
    ${totalPages>1 ? `<span class="dt-foot-sep"></span>${pageBtns}<span class="pg-of">صفحهٔ ${fmtNum(page)} از ${fmtNum(totalPages)}</span>` : ''}
  </div>`;
}
function sortableTh(key, label, colKey, alignRight){
  const st = getTableState(key);
  const active = st.sortCol===colKey;
  const arrow = active ? (st.sortDir==='asc' ? '▲' : '▼') : '⇅';
  return `<th style="${alignRight?'text-align:right;':''}cursor:pointer;white-space:nowrap" onclick="tableSetSort('${key}','${colKey}')"><span style="${active?'color:#000':'color:var(--ink-faint)'};font-size:10px">${arrow}</span> ${label}</th>`;
}
function sortList(key, list, getters){
  const st = getTableState(key);
  if(!st.sortCol || !getters[st.sortCol]) return list;
  const dir = st.sortDir==='asc'?1:-1;
  const getter = getters[st.sortCol];
  return list.slice().sort((a,b)=>{
    const va=getter(a)||'', vb=getter(b)||'';
    if(va<vb) return -1*dir; if(va>vb) return 1*dir; return 0;
  });
}
function rowMenuHtml(rowId, menuStateKey, items){
  const isOpen = state[menuStateKey]===rowId;
  const btnId = `row-menu-btn-${menuStateKey}-${rowId}`;
  return `<td style="text-align:center;position:relative">
    <button id="${btnId}" class="icon-only-btn" style="width:32px;height:32px" onclick="event.stopPropagation();toggleRowMenu('${menuStateKey}',${rowId})">⋮</button>
    ${isOpen ? `<div class="row-menu-panel" data-btn-id="${btnId}" style="visibility:hidden;position:fixed;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.18);z-index:500;min-width:110px;text-align:right;overflow:hidden">
      ${items.map((it,i)=>`<button onclick="event.stopPropagation();${it.onclick}" style="display:block;width:100%;padding:9px 14px;background:none;border:none;text-align:right;cursor:pointer;font-family:inherit;font-size:12.5px;color:${it.danger?'#c0392b':'#000'};${i>0?'border-top:1px solid var(--border)':''}">${it.label}</button>`).join('')}
    </div>` : ''}
  </td>`;
}
function closeAllDropdownsGlobal(){
  let changed = false;
  ['mkKindOpen','adsMenuOpenId','meetingsMenuOpenId','personsMenuOpenId','productsMenuOpenId','salesMenuOpenId','tasksMenuOpenId','runAssigneeOpenIdx','fieldPickerOpen','fieldMultiOpen'].forEach(k=>{
    if(state[k]!==null && state[k]!==undefined){ state[k]=null; changed=true; }
  });
  if(state.protoDraft){ Object.values(state.protoDraft).forEach(d=>{ if(d.pickerOpen || d.editing){ d.pickerOpen=false; d.editing=false; if(d.autoSave){ d.title=d.origTitle; d.protocolId=d.origProtocolId; } changed=true; } }); }
  Object.keys(state).forEach(k=>{
    if(k.endsWith('DateMenuOpen') && state[k]){ state[k]=false; changed=true; }
  });
  if(state.dtColMenu){ state.dtColMenu=null; changed=true; }
  if(state.pgSelectOpen){ state.pgSelectOpen=null; changed=true; }
  if(state.calViewMenuOpen){ state.calViewMenuOpen=false; changed=true; }
  if(state.calDatePickerOpen){ state.calDatePickerOpen=false; changed=true; }
  if(state.myTasksFilterMenuOpen){ state.myTasksFilterMenuOpen=false; changed=true; }
  if(state.dashOptionsOpen){ state.dashOptionsOpen=false; changed=true; }
  if(state.mobileUserMenuOpen){ state.mobileUserMenuOpen=false; changed=true; }
  if(state.sidebarUserMenuOpen){ state.sidebarUserMenuOpen=false; changed=true; }
  document.querySelectorAll('[id^="sale-item-"][id$="-combo"]').forEach(el=>{ if(el.style.display==='block') el.style.display='none'; });
  document.querySelectorAll('[id^="cc-"][id$="-combo"]').forEach(el=>{ if(el.style.display==='block') el.style.display='none'; });
  if(changed) render();
}
document.addEventListener('click', closeAllDropdownsGlobal);
/* فرم فروش: Enter = خانهٔ بعدی؛ در جست‌وجوی محصول/مشتری، Enter اولین مورد پیدا‌شده را انتخاب می‌کند */
document.addEventListener('keydown', e=>{
  if(e.key!=='Enter' || e.shiftKey || e.isComposing) return;
  const t = e.target, form = t && t.closest && t.closest('.sf[data-sf="closeSaleModal"]');
  if(!form || t.tagName!=='INPUT') return;
  e.preventDefault();
  const m = t.id.match(/^sale-item-(\d+)-search$/);
  if(m){ const first = document.querySelector(`#sale-item-${m[1]}-combo-list button`); const combo = document.getElementById(`sale-item-${m[1]}-combo`);
    if(first && combo && combo.style.display==='block'){ first.click(); return; } }
  if(t.id==='cc-sale-search'){ const first = document.querySelector('#cc-sale-combo-list button'); const combo = document.getElementById('cc-sale-combo');
    if(first && combo && combo.style.display==='block'){ first.click(); } }
  const all = [...form.querySelectorAll('.sf-body input:not([type=hidden]):not([disabled]), .sf-body select:not([disabled]), .sf-body textarea, .sf-body .pg-ctl')].filter(el=>el.offsetParent!==null);
  const i = all.indexOf(t); if(i>=0 && all[i+1]) all[i+1].focus();
}, true);
/* داخل فرم‌ها کلیک به document نمی‌رسد (.modal انتشار را متوقف می‌کند)؛ پس منوهای باز را در فاز capture می‌بندیم */
document.addEventListener('mousedown', e=>{
  document.querySelectorAll('[id$="-combo"]').forEach(el=>{ if(el.style.display==='block' && !(el.parentElement && el.parentElement.contains(e.target))) el.style.display = 'none'; });
}, true);
document.addEventListener('click', e=>{
  const t = e.target;
  if(!t || !t.closest || !t.closest('.modal')) return;
  if(t.closest('.row-menu-panel, [id$="-combo"], [onclick*="oggle"], [onfocus*="open"], [onfocus*="show"]')) return;
  setTimeout(closeAllDropdownsGlobal, 0);
}, true);
function positionRowMenuPanels(){
  document.querySelectorAll('body > .row-menu-panel').forEach(p=>p.remove());
  document.querySelectorAll('.row-menu-panel').forEach(panel=>{
    const btnId = panel.getAttribute('data-btn-id');
    const btn = btnId ? document.getElementById(btnId) : null;
    if(!btn) return;
    document.body.appendChild(panel);
  });
  repositionRowMenuPanels();
}
function repositionRowMenuPanels(){
  document.querySelectorAll('body > .row-menu-panel').forEach(panel=>{
    const btnId = panel.getAttribute('data-btn-id');
    const btn = btnId ? document.getElementById(btnId) : null;
    if(!btn) return;
    const rect = btn.getBoundingClientRect();
    let top = rect.bottom + 4;
    const panelHeight = panel.offsetHeight || 100;
    if(top + panelHeight > window.innerHeight) top = rect.top - panelHeight - 4;
    if(top < 4) top = 4;
    const panelWidth = panel.offsetWidth || 110;
    let left = panel.getAttribute('data-align-end') ? rect.right - panelWidth : rect.left;
    if(left + panelWidth > window.innerWidth) left = window.innerWidth - panelWidth - 4;
    if(left < 4) left = 4;
    panel.style.top = top + 'px';
    panel.style.left = left + 'px';
    panel.style.right = 'auto';
    panel.style.visibility = 'visible';
  });
}
document.addEventListener('scroll', ()=>{ if(document.querySelector('body > .row-menu-panel')) repositionRowMenuPanels(); }, true);
function toggleRowMenu(key, id){ state[key] = state[key]===id ? null : id; render(); }
function openProtocolEditor(id){
  state.protocolEditActivityId = id;
  const a = ACTIVITIES.find(x=>x.id===id);
  const items = a ? docSections(a).items : [];
  state.protoDraft = {};
  items.forEach(s=>{
    const initTitle = protoNameFor(s);
    state.protoDraft[s.id] = { protocolId: s.protocolId||'', title: initTitle, pickerOpen:false, origTitle: initTitle, origProtocolId: s.protocolId||'' };
  });
  render();
}
function closeProtocolEditor(){ state.protocolEditActivityId = null; state.protoDraft = null; render(); }
function openProtoPicker(secId){
  const d = state.protoDraft[secId];
  if(!d || d.pickerOpen) return;
  d.pickerOpen = true;
  render();
}
function editProtoTitle(secId){
  const d = state.protoDraft[secId]; if(!d) return;
  d.editing = true; d.pickerOpen = true;
  render();
  const el = document.getElementById('proto-title-'+secId);
  if(el){ el.focus(); el.select(); }
}
function doneProtoTitle(secId, cancel){
  const d = state.protoDraft[secId]; if(!d) return;
  d.editing = false; d.pickerOpen = false;
  if(cancel){ d.title = d.origTitle; d.protocolId = d.origProtocolId; }
  if(!cancel && d.autoSave) commitAutoProto(secId); else render();
}
function setProtoTitle(secId, v){
  const d = state.protoDraft[secId]; if(!d) return;
  d.title = v; d.protocolId = '';
  render();
}
function protoMatches(secId){
  const d = state.protoDraft[secId]; if(!d) return [];
  const q = (d.title||'').trim();
  return PROTOCOLS.filter(p=>!q || p.title.includes(q));
}
function pickProtoBank(secId, protoId){
  const d = state.protoDraft[secId]; const p = protocolById(protoId);
  if(!d || !p) return;
  d.protocolId = protoId; d.title = p.title; d.pickerOpen = false; d.editing = false;
  if(d.autoSave){ commitAutoProto(secId); return; }
  render();
  const ed = document.querySelector(`.proto-ed[data-sec-id="${secId}"]`);
  if(ed) ed.innerHTML = p.body;
}
/* هر فرایند: اگر مرحله دارد هر مرحله یک بخش است، وگرنه خود فعالیت تنها بخش است (بدون عنوان «مرحله») */
function docSections(a){
  if(!a.parentId && a.type==='process'){
    const st = sortedSteps(a.id);
    if(st.length) return { titled:true, items:[a, ...st] };
  }
  return { titled:false, items:[a] };
}
function isMultiStageProcess(a){ return !a.parentId && a.runMode==='staged' && sortedSteps(a.id).length>0; }
function openProcessAggregateView(id, kind){
  state.processAggView = {id, kind};
  if(kind==='protocol'){
    state.protoDraft = {};
    sortedSteps(id).forEach(s=>{ const t = protoNameFor(s); state.protoDraft[s.id] = { protocolId:s.protocolId||'', title:t, pickerOpen:false, origTitle:t, origProtocolId:s.protocolId||'', autoSave:true }; });
  }
  render();
}
function closeProcessAggregateView(){ state.processAggView = null; if(!state.protocolEditActivityId) state.protoDraft = null; render(); }
/* نمای کلی چندمرحله‌ای دکمهٔ ذخیره ندارد: انتخاب/نام‌گذاری پروتکل هر مرحله همان لحظه ذخیره می‌شود */
async function commitAutoProto(secId){
  const d = state.protoDraft && state.protoDraft[secId];
  const s = ACTIVITIES.find(x=>x.id===secId);
  if(!d || !s || !d.autoSave) return;
  const title = (d.title||'').trim();
  if(!title || (d.protocolId===d.origProtocolId && title===d.origTitle)){ d.title = d.origTitle; d.protocolId = d.origProtocolId; render(); return; }
  try{
    const resolved = d.protocolId ? { protocolId:d.protocolId, protocol:'' } : await resolveProtocolSave('', title, activityProtocol(s));
    await saveActivityApi(activityToSaveBody(s, resolved));
    await loadActivities();
    d.origTitle = d.title = title; d.origProtocolId = d.protocolId = resolved.protocolId;
    showToast('پروتکل مرحله به‌روزرسانی شد');
  }catch(e){ alert(e.message||'خطا در ذخیرهٔ پروتکل'); d.title = d.origTitle; d.protocolId = d.origProtocolId; }
  render();
}
function protoNameFor(s){ const linked = s.protocolId ? protocolById(s.protocolId) : null; return linked ? linked.title : s.title; }
/* نمای مراحل یک فرایند چندمرحله‌ای: هر مرحله با پروتکل/چک‌لیست/فرم خودش — کلیک = همان فرم استاندارد آن موجودیت */
function processAggregateViewModalHtml(){
  const v = state.processAggView;
  if(!v) return '';
  const a = ACTIVITIES.find(x=>x.id===v.id);
  if(!a) return '';
  const steps = sortedSteps(a.id);
  const titleMap = { protocol:'پروتکل مراحل', checklist:'چک‌لیست مراحل', fields:'فرم مراحل' };
  const row = st=>{
    let val, onclick, has;
    if(v.kind==='protocol'){ const p = protocolById(st.protocolId); has = !!(p || st.protocol); val = p? p.title : (st.protocol? 'پروتکل قدیمی (بدون عنوان)' : ''); onclick = p || !st.protocol ? `closeProcessAggregateView();openProtocolFor({type:'activity', id:${st.id}})` : `closeProcessAggregateView();openProtocolEditor(${st.id})`; }
    else if(v.kind==='checklist'){ const c = checklistById(st.checklistId); const n = checklistItems(st).length; has = !!n; val = c? `${c.title} (${fmtNum(n)} مورد)` : (n? `${fmtNum(n)} مورد` : ''); onclick = `closeProcessAggregateView();openChecklistFor({type:'activity', id:${st.id}})`; }
    else { const n = activityFormFields(st).length; has = !!n; val = n? `${fmtNum(n)} فیلد` : ''; onclick = `closeProcessAggregateView();openFieldBuilder(${st.id})`; }
    return `<div class="sf-link-row" onclick="${onclick}">
      <span class="sf-link-ico" style="${has?'':'opacity:.35'}">${v.kind==='fields'? ICO.form : LINK_KIND[v.kind].icon()}</span>
      <span class="sf-link-lbl">${st.title}</span>
      <span class="sf-link-val">${val || '<span style="color:var(--ink-faint)">— ندارد</span>'}</span>
    </div>`;
  };
  return stdFormHtml({ entity:titleMap[v.kind], isEdit:true, name:a.title, width:560, readOnly:true, onClose:'closeProcessAggregateView', body:`
    ${steps.map(row).join('') || '<div style="color:var(--ink-faint)">این فرایند مرحله‌ای ندارد</div>'}` });
}
function secTitle(s){ return (!s.parentId && s.type==='process') ? '' : s.title; }
function docHead(isSelf, title, idx){
  if(isSelf) return '';
  return `${idx===1?'<div class="doc-big">مراحل فرایند</div>':''}<div class="doc-sec-title">${title}</div>`;
}
document.addEventListener('focusin', e=>{ if(e.target && e.target.classList && e.target.classList.contains('proto-ed')) window._lastProtoEd = e.target; });
/* متن چسبانده‌شده در ویرایشگر: فقط ساختار (بولد، فهرست، عنوان، جدول، لینک) می‌ماند؛ فونت/رنگ/اندازهٔ مبدأ حذف می‌شود تا فونت خود نرم‌افزار اعمال شود */
function sanitizePastedHtml(html){
  const KEEP = {P:1,DIV:1,BR:1,B:1,STRONG:1,I:1,EM:1,U:1,UL:1,OL:1,LI:1,H1:1,H2:1,H3:1,H4:1,TABLE:1,THEAD:1,TBODY:1,TR:1,TD:1,TH:1,A:1,HR:1,BLOCKQUOTE:1};
  const DROP = {SCRIPT:1,STYLE:1,META:1,LINK:1,TITLE:1,XML:1,HEAD:1,IMG:1,svg:1,SVG:1};
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const clean = node=>{
    Array.from(node.childNodes).forEach(ch=>{
      if(ch.nodeType===8){ ch.remove(); return; }
      if(ch.nodeType!==1) return;
      const tag = ch.tagName.toUpperCase();
      if(DROP[tag] || tag.indexOf(':')>=0 && !ch.textContent.trim()){ ch.remove(); return; }
      clean(ch);
      if(!KEEP[tag]){ while(ch.firstChild) ch.parentNode.insertBefore(ch.firstChild, ch); ch.remove(); return; }
      Array.from(ch.attributes).forEach(at=>{ if(!(tag==='A' && at.name==='href') && !((tag==='TD'||tag==='TH') && (at.name==='colspan'||at.name==='rowspan'))) ch.removeAttribute(at.name); });
    });
  };
  clean(doc.body);
  return doc.body.innerHTML;
}
document.addEventListener('paste', e=>{
  const ed = e.target && e.target.closest ? e.target.closest('.proto-ed') : null;
  if(!ed || !e.clipboardData) return;
  const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
  e.preventDefault();
  if(html) document.execCommand('insertHTML', false, sanitizePastedHtml(html));
  else document.execCommand('insertText', false, text||'');
});
/* انتخابِ متن داخل ویرایشگر نگه داشته می‌شود تا با کلیک روی منوی اندازه (که فوکوس را می‌گیرد) از دست نرود */
let RT_RANGE = null;
document.addEventListener('selectionchange', ()=>{
  const sel = document.getSelection(); if(!sel || !sel.rangeCount) return;
  const r = sel.getRangeAt(0), host = r.commonAncestorContainer.nodeType===1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
  const ed = host && host.closest && host.closest('.proto-ed');
  if(ed){ RT_RANGE = r.cloneRange(); window._lastProtoEd = ed; }
});
function richTextExec(cmd, value){
  const ed = window._lastProtoEd;
  if(!ed || !document.body.contains(ed)) return;
  if(document.activeElement!==ed) ed.focus();
  if(RT_RANGE && ed.contains(RT_RANGE.commonAncestorContainer)){ const sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(RT_RANGE); }
  document.execCommand('styleWithCSS', false, false);
  document.execCommand(cmd, false, value||null);
}
function protocolDocHtml(a){
  const {titled, items} = docSections(a);
  const secs = Array.from(document.querySelectorAll('.proto-ed'));
  return `<h2>${a.title}</h2>` + items.map((s,idx)=>{
    const el = secs.find(e=>parseInt(e.getAttribute('data-sec-id'),10)===s.id);
    const head = !titled || !s.parentId ? '' : `${idx===1?'<h2>مراحل فرایند</h2>':''}<h3>${s.title}</h3>`;
    return `${head}<div>${el? el.innerHTML : activityProtocol(s)}</div>`;
  }).join('');
}
async function saveProtocolEditor(){
  const a = ACTIVITIES.find(x=>x.id===state.protocolEditActivityId);
  if(!a) return;
  const secs = Array.from(document.querySelectorAll('.proto-ed'));
  try{
    for(const el of secs){
      const secId = parseInt(el.getAttribute('data-sec-id'),10);
      const s = ACTIVITIES.find(x=>x.id===secId);
      if(!s) continue;
      const d = state.protoDraft ? state.protoDraft[secId] : null;
      const text = el.innerHTML;
      const title = (d? d.title : s.title) || s.title;
      const draftProtocolId = d? d.protocolId : (s.protocolId||'');
      const unchanged = d && text===activityProtocol(s) && draftProtocolId===d.origProtocolId && title===d.origTitle;
      if(unchanged) continue;
      const resolved = await resolveProtocolSave(draftProtocolId, title, text);
      await saveActivityApi(activityToSaveBody(s, resolved));
      s.protocolId = resolved.protocolId; s.protocol = resolved.protocol;
    }
    await loadActivities();
    showToast('پروتکل ذخیره شد');
    state.protocolEditActivityId = null;
    render();
  }catch(e){ alert(e.message || 'خطا در ذخیره پروتکل'); }
}
function printProtocol(){
  const a = ACTIVITIES.find(x=>x.id===state.protocolEditActivityId);
  if(!a) return;
  let area = document.getElementById('print-protocol-area');
  if(!area){ area = document.createElement('div'); area.id = 'print-protocol-area'; document.body.appendChild(area); }
  area.innerHTML = protocolDocHtml(a);
  document.body.classList.add('printing-protocol');
  window.print();
  setTimeout(()=>{ document.body.classList.remove('printing-protocol'); }, 500);
}
function downloadProtocolPdf(){
  const a = ACTIVITIES.find(x=>x.id===state.protocolEditActivityId);
  if(!a) return;
  const style = `<style>li{display:list-item;list-style:disc;margin-right:22px;line-height:2.1}p{margin:0 0 8px;line-height:2.1}h2{font-size:20px;margin:18px 0 8px}h3{font-size:16px;margin:14px 0 6px}*{line-height:2.1}</style>`;
  renderPdfFromHtml(style + protocolDocHtml(a), `پروتکل-${a.title}.pdf`, 'portrait');
}
function richTextToolbarHtml(){
  const tb = 'width:34px;height:34px';
  const sep = '<span style="width:1px;height:22px;background:rgba(0,0,0,.14)"></span>';
  return `<div class="rt-toolbar" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;border:1px solid var(--border);border-radius:8px;padding:8px;background:#FBFBFA;margin-bottom:14px">
      <select onchange="richTextExec('fontSize', this.value);this.value='3'" title="اندازهٔ متن انتخاب‌شده" style="font-family:inherit;font-size:12px;padding:5px 6px;border:1px solid rgba(0,0,0,.16);border-radius:4px">
        <option value="2">کوچک</option><option value="3" selected>معمولی</option><option value="5">بزرگ</option><option value="7">خیلی بزرگ</option>
      </select>
      <button type="button" class="icon-only-btn" style="${tb};font-weight:900" onmousedown="event.preventDefault()" onclick="richTextExec('bold')">B</button>
      <button type="button" class="icon-only-btn" style="${tb};font-style:italic" onmousedown="event.preventDefault()" onclick="richTextExec('italic')">I</button>
      <button type="button" class="icon-only-btn" style="${tb};text-decoration:underline" onmousedown="event.preventDefault()" onclick="richTextExec('underline')">U</button>
      ${sep}
      <button type="button" class="icon-only-btn" style="${tb}" title="لیست نقطه‌ای" onmousedown="event.preventDefault()" onclick="richTextExec('insertUnorderedList')">•≡</button>
      <button type="button" class="icon-only-btn" style="${tb}" title="لیست شماره‌دار" onmousedown="event.preventDefault()" onclick="richTextExec('insertOrderedList')">1≡</button>
      ${sep}
      <button type="button" class="icon-only-btn" style="${tb}" title="راست‌چین" onmousedown="event.preventDefault()" onclick="richTextExec('justifyRight')">↦</button>
      <button type="button" class="icon-only-btn" style="${tb}" title="وسط‌چین" onmousedown="event.preventDefault()" onclick="richTextExec('justifyCenter')">↔</button>
      <button type="button" class="icon-only-btn" style="${tb}" title="حذف قالب‌بندی" onmousedown="event.preventDefault()" onclick="richTextExec('removeFormat')">Tx</button>
    </div>`;
}
function protoTitleFieldHtml(secId, title){
  const d = state.protoDraft ? state.protoDraft[secId] : null;
  if(!d) return '';
  const q = x=>(x===undefined||x===null?'':String(x)).replace(/"/g,'&quot;');
  const domId = `proto-title-${secId}`;
  if(!d.editing){
    return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
    <div style="font-weight:800;font-size:15px;white-space:nowrap">${title}</div>
    <button type="button" class="proto-chip" title="تغییر یا جست‌وجوی پروتکل" onclick="event.stopPropagation();editProtoTitle(${secId})">${ICO.protocol}<span>${d.title||'بدون پروتکل'}</span></button>
  </div>`;
  }
  return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
    <div style="font-weight:800;font-size:15px;white-space:nowrap">${title}</div>
    <div style="position:relative">
      <input type="text" id="${domId}" data-no-value-restore value="${q(d.title)}" autocomplete="off" placeholder="جست‌وجو یا نام پروتکل…"
        class="proto-chip-input"
        onclick="event.stopPropagation()" onfocus="openProtoPicker(${secId})" oninput="setProtoTitle(${secId}, this.value)"
        onkeydown="if(event.key==='Enter'){event.preventDefault();doneProtoTitle(${secId})}else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();doneProtoTitle(${secId},${d.autoSave?'true':'false'})}"/>
      ${d.pickerOpen? `<div class="row-menu-panel" data-btn-id="${domId}" style="visibility:hidden;position:fixed;z-index:500;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);max-height:220px;overflow-y:auto;min-width:200px;padding:4px" onclick="event.stopPropagation()">
        ${protoMatches(secId).map(p=>`<div style="padding:7px 10px;font-size:12.5px;cursor:pointer;border-radius:6px" onclick="pickProtoBank(${secId},'${p.id}')">${p.title}</div>`).join('') || `<div style="padding:7px 10px;font-size:12px;color:var(--ink-faint)">موردی یافت نشد</div>`}
      </div>` : ''}
    </div>
  </div>`;
}
function protocolEditorModalHtml(){
  if(!state.protocolEditActivityId) return '';
  const a = ACTIVITIES.find(x=>x.id===state.protocolEditActivityId);
  if(!a) return '';
  const {items} = docSections(a);
  const s = items[0];
  return `<div class="modal-bg" onclick="if(event.target===this)confirmCloseIfDirty(closeProtocolEditor)">
  <div class="modal" style="width:760px;max-width:94vw">
    ${protoTitleFieldHtml(s.id, s.title)}
    <div style="max-height:60vh;overflow-y:auto;padding-left:2px">
        ${richTextToolbarHtml()}
        <div class="proto-ed" id="proto-body-${s.id}" data-sec-id="${s.id}" contenteditable="true" dir="rtl" style="min-height:300px;font-family:inherit;font-size:13.5px;line-height:1.9;border:1px solid var(--border);border-radius:8px;padding:12px 14px;margin-bottom:12px">${activityProtocol(s)}</div>
    </div>
    <div class="modal-actions">
      <button class="btn" onclick="saveProtocolEditor()">ذخیره</button>
      <button class="btn secondary" onclick="printProtocol()">چاپ</button>
      <button class="btn secondary" onclick="downloadProtocolPdf()">دانلود PDF</button>
      <button class="btn secondary" onclick="confirmCloseIfDirty(closeProtocolEditor)">انصراف</button>
    </div>
  </div>
  </div>
  `;
}
let actStepDragId = null;
function actStepPointerDown(e, id){
  e.preventDefault();
  actStepDragId = id;
  document.addEventListener('pointermove', actStepPointerMove);
  document.addEventListener('pointerup', actStepPointerUp);
}
function actStepPointerMove(e){
  if(actStepDragId===null) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if(!el) return;
  const row = el.closest('[data-act-step-id]');
  if(!row) return;
  const targetId = parseInt(row.getAttribute('data-act-step-id'), 10);
  if(targetId===actStepDragId) return;
  const dragged = ACTIVITIES.find(a=>a.id===actStepDragId);
  const target = ACTIVITIES.find(a=>a.id===targetId);
  if(!dragged || !target || dragged.parentId!==target.parentId) return;
  const siblings = sortedSteps(dragged.parentId);
  const fromIdx = siblings.findIndex(s=>s.id===actStepDragId);
  const toIdx = siblings.findIndex(s=>s.id===targetId);
  if(fromIdx<0||toIdx<0) return;
  const [moved] = siblings.splice(fromIdx,1);
  siblings.splice(toIdx,0,moved);
  siblings.forEach((s,idx)=>{ s.stepOrder = idx+1; });
  render();
}
async function actStepPointerUp(){
  document.removeEventListener('pointermove', actStepPointerMove);
  document.removeEventListener('pointerup', actStepPointerUp);
  if(actStepDragId===null) return;
  const dragged = ACTIVITIES.find(a=>a.id===actStepDragId);
  actStepDragId = null;
  render();
  if(!dragged) return;
  const siblings = sortedSteps(dragged.parentId);
  try{ await Promise.all(siblings.map(saveActStepOrder)); }
  catch(e){ showToast('خطا در ذخیرهٔ ترتیب'); }
}

/* ---- اجرای فرایند (فرم اجرا + سوابق) ---- */
function runReadOnly(){
  return false;
}
function computeStepDone(s){
  if(s.delegatedTaskId){ const t = MEETING_ACTIONS.find(x=>x.id===s.delegatedTaskId); return t? t.status==='done' : false; }
  return !!s.manualDone;
}
function computeRunDoneCount(steps){ return steps.filter(computeStepDone).length; }
function activityToRunStep(s){
  const hasFixedDate = ['on','until','from'].includes(s.scheduleType) && s.schYear && s.schMonth && s.schDay;
  return {
    id:s.id, title:s.title, ownerRoleId:s.ownerRoleId||'', protocol:activityProtocol(s),
    checklist:s.checklist||'', checklistDone:[], fields:activityFormFields(s),
    fieldValues:{}, note:'', manualDone:false,
    dueYear: hasFixedDate?s.schYear:'', dueMonth: hasFixedDate?s.schMonth:'', dueDay: hasFixedDate?s.schDay:'',
    dueToYear:'', dueToMonth:'', dueToDay:'', assignedUserId:'', delegatedTaskId:null,
  };
}
/* برای فرایندهای «فرم یکجا»: خود فرایند به‌عنوان مرحلهٔ اول (با فیلدهای خودش)، بعد فقط مراحل واقعیِ فرزند (بدون افتادن در بازگشتِ خودِ فرایند وقتی مرحله‌ای ندارد) */
function newUnifiedRunSteps(processId){
  const a = ACTIVITIES.find(x=>x.id===processId);
  if(!a) return [];
  const steps = sortedSteps(processId).map(activityToRunStep);
  steps.forEach(s=>{ if(!s.assignedUserId) s.assignedUserId = s.ownerRoleId || a.ownerRoleId || ''; });
  return [activityToRunStep(a), ...steps];
}
/* تا وقتی اجرا در جریان است پروتکل/چک‌لیست/فرم زنده از تعریف فعالیت خوانده می‌شود؛ بعد از پایان، نسخهٔ ثبت‌شده */
function runStepDef(s){
  const live = state.activityRunStatus==='in_progress' ? ACTIVITIES.find(x=>x.id===s.id) : null;
  if(live) return { protocol:activityProtocol(live), checklist:live.checklist||'', fields:activityFormFields(live) };
  return { protocol:s.protocol||'', checklist:s.checklist||'', fields:s.fields||[] };
}
function defChecklist(def){ try{ const v = JSON.parse(def.checklist||'[]'); return Array.isArray(v)? v : []; }catch(e){ return []; } }
async function startActivityRun(processId, campaignId, forceNew){
  const inProgress = forceNew ? null : ACTIVITY_LOGS.filter(l=>l.activityId===processId && l.result).map(l=>{
    let d = {}; try{ d = JSON.parse(l.result||'{}'); }catch(e){}
    return { log:l, data:d };
  }).find(x=>x.data && x.data.status==='in_progress' && (x.data.campaignId||null)===(campaignId||null));
  if(inProgress){ openActivityRunLog(inProgress.log.id); return; }
  openUnifiedRunDraft(processId, campaignId);
}
function setActivityRunTitle(v){ state.activityRunTitle = v; }
function harvestActivityRunTitle(){
  const el = document.getElementById('tk-run-title');
  if(el) state.activityRunTitle = el.value;
}
function openActivityRunLog(logId){
  const log = ACTIVITY_LOGS.find(l=>l.id===logId);
  if(!log) return;
  let data = {};
  try{ data = JSON.parse(log.result||'{}'); }catch(e){ data = {}; }
  if(Array.isArray(data)) data = { status:'done', steps:data };
  if(!Array.isArray(data.steps)) data.steps = [];
  data.steps.forEach(s=>{
    if(s.manualDone===undefined) s.manualDone = !!s.done;
    if(s.dueYear===undefined) s.dueYear = '';
    if(s.dueMonth===undefined) s.dueMonth = '';
    if(s.dueDay===undefined) s.dueDay = '';
    if(s.assignedUserId===undefined) s.assignedUserId = '';
    if(s.delegatedTaskId===undefined) s.delegatedTaskId = null;
    if(!s.fieldValues) s.fieldValues = {};
    if(!Array.isArray(s.checklistDone)) s.checklistDone = [];
  });
  ACTIVITY_RUN_STEPS = data.steps;
  state.activityRunModal = log.activityId;
  state.activityRunLogId = logId;
  state.activityRunStatus = data.status || 'done';
  state.activityRunCampaignId = data.campaignId||null;
  state.activityRunTitle = data.title||'';
  state.activityRunIsDraft = false;
  const [ly,lm,ld] = (log.date||'').split('-');
  state.activityRunStartDate = { year:ly||'', month:lm||'', day:ld||'' };
  render();
}
function closeActivityRunModal(){
  state.activityRunModal=null; state.activityRunCampaignId=null; state.activityRunLogId=null; state.activityRunStatus=null; state.activityRunStartDate=null; state.activityRunTitle=null; state.activityRunIsDraft=null;
  state.actRunProtocolIdx=null; state.actRunChecklistIdx=null; state.actRunFormIdx=null; state.actRunDueDateIdx=null;
  ACTIVITY_RUN_STEPS=[]; render();
}
async function persistActivityRun(statusOverride){
  harvestActivityRunTitle();
  const status = statusOverride || state.activityRunStatus || 'in_progress';
  const d = state.activityRunStartDate || getCurrentPersianYMD();
  const doneCount = computeRunDoneCount(ACTIVITY_RUN_STEPS);
  try{
    await logActivityApi({
      id: state.activityRunLogId, activityId: state.activityRunModal,
      date: `${d.year}-${d.month}-${d.day}`,
      note: `اجرای فرایند — ${fmtNum(doneCount)} از ${fmtNum(ACTIVITY_RUN_STEPS.length)} مرحله انجام شد`,
      result: JSON.stringify({ status, campaignId: state.activityRunCampaignId||null, title: state.activityRunTitle||'', steps: ACTIVITY_RUN_STEPS }),
    });
    ACTIVITY_LOGS = await loadActivityLogs();
  }catch(e){ showToast('خطا در ذخیرهٔ اجرا'); }
}
function toggleUnifiedRunStep(idx){
  const s = ACTIVITY_RUN_STEPS[idx];
  if(!s) return;
  s.manualDone = !s.manualDone;
  if(s.manualDone){
    const today = getCurrentPersianYMD();
    s.dueYear = today.year; s.dueMonth = today.month; s.dueDay = today.day;
  }
  if(!state.activityRunIsDraft) persistActivityRun();
  render();
}
function setActivityRunStepNote(idx, value){
  if(runReadOnly()) return;
  ACTIVITY_RUN_STEPS[idx].note = value;
  persistActivityRun();
}
function toggleRunAssigneeMenu(idx){ state.runAssigneeOpenIdx = state.runAssigneeOpenIdx===idx ? null : idx; render(); }
function setRunStepAssigneeUser(idx, userId){
  const s = ACTIVITY_RUN_STEPS[idx]; if(!s) return;
  s.assignedUserId = String(userId);
  state.runAssigneeOpenIdx = null;
  if(!state.activityRunIsDraft) persistActivityRun();
  render();
}
/* ارجاع فقط همین مرحله به‌صورت یک تسک برای مسئولش؛ از آن به بعد انجام‌شدن مرحله از وضعیت همان تسک خوانده می‌شود */
async function referRunStep(idx){
  const s = ACTIVITY_RUN_STEPS[idx]; if(!s) return;
  if(s.delegatedTaskId){ openActionDetail(s.delegatedTaskId); return; }
  const u = s.assignedUserId ? APP_USERS.find(x=>String(x.id)===String(s.assignedUserId)) : null;
  if(!u){ alert('ابتدا مسئول این مرحله را انتخاب کنید.'); return; }
  if(!confirm(`مرحلهٔ «${s.title}» به‌صورت تسک به ${u.fullName} ارجاع شود؟`)) return;
  if(state.activityRunIsDraft){
    await startDraftActivityRun();
    if(state.activityRunIsDraft) return;
  }
  const proc = ACTIVITIES.find(x=>x.id===state.activityRunModal);
  const runTitle = state.activityRunTitle || (proc? proc.title : '');
  const def = runStepDef(s);
  const due = s.dueDay ? {year:s.dueYear, month:s.dueMonth, day:s.dueDay} : getCurrentPersianYMD();
  try{
    const res = await saveMeetingActionApi({
      originType:'activity_process', sourceActivityId:s.id, meetingId:null, processId:null, krId:null,
      department: proc? proc.department : null, title: runTitle? `${s.title} — ${runTitle}` : s.title, description:'', protocol:def.protocol||'',
      kpi:'', ownerId:u.id, observerId: state.authUser? state.authUser.id : null, stepOrder:null,
      scheduleType:'on', schYear:due.year, schMonth:due.month, schDay:due.day, weekday:'', monthDay:'', schTime:'', status:'pending',
    });
    s.delegatedTaskId = Number(res.id);
    s.manualDone = false;
    await persistActivityRun();
    await loadMeetingActions();
    showToast(`به ${u.fullName} ارجاع شد`);
    render();
  }catch(e){ showToast(e.message||'خطا در ارجاع'); }
}
function referredTask(s){ return s && s.delegatedTaskId ? MEETING_ACTIONS.find(x=>String(x.id)===String(s.delegatedTaskId)) || null : null; }
function runStepAssigneeHtml(idx, s){
  const u = s.assignedUserId ? APP_USERS.find(x=>String(x.id)===String(s.assignedUserId)) : null;
  const btnId = `run-assignee-btn-${idx}`;
  const open = state.runAssigneeOpenIdx===idx && !s.delegatedTaskId;
  return `<div style="position:relative;display:inline-flex;align-items:center">
    <button type="button" id="${btnId}" class="icon-only-btn" title="مسئول" style="width:${u?'auto':'24px'};height:24px;border-radius:${u?'12px':'50%'};padding:${u?'0 8px':'0'};gap:5px;font-size:11px" onclick="event.stopPropagation();${s.delegatedTaskId?'':`toggleRunAssigneeMenu(${idx})`}">${ICO.user}${u?`<span>${u.fullName}</span>`:''}</button>
    ${open? `<div class="row-menu-panel" data-btn-id="${btnId}" style="visibility:hidden;position:fixed;z-index:500;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:6px;min-width:170px;max-height:220px;overflow-y:auto" onclick="event.stopPropagation()">
      ${APP_USERS.filter(x=>x.active).map(x=>`<div style="padding:7px 10px;font-size:12.5px;border-radius:6px;cursor:pointer" onclick="setRunStepAssigneeUser(${idx},${x.id})">${x.fullName}</div>`).join('') || `<div style="padding:7px 10px;font-size:12px;color:var(--ink-faint)">کاربری یافت نشد</div>`}
    </div>` : ''}
  </div>`;
}

/* ---- فیلدهای فرم: مشترک بین فرم اجرا و صفحهٔ تسک ---- */
function taskFormData(t){
  if(!t._fd){
    try{ t._fd = JSON.parse(t.formData||'{}') || {}; }catch(e){ t._fd = {}; }
    if(!t._fd.fieldValues) t._fd.fieldValues = {};
    if(!Array.isArray(t._fd.checklistDone)) t._fd.checklistDone = [];
    if(!t._fd.note) t._fd.note = '';
    if(!t._fd.noteUpdatedAt) t._fd.noteUpdatedAt = '';
  }
  return t._fd;
}
async function persistTaskForm(t){
  const json = JSON.stringify(taskFormData(t));
  try{ await api('meeting_action_form_save', {method:'POST', body:{id:t.id, formData:json}}); t.formData = json; }
  catch(e){ showToast('خطا در ذخیرهٔ فرم'); }
}
async function saveTaskNote(id, value){
  const t = MEETING_ACTIONS.find(x=>x.id===id);
  if(!t) return;
  const fd = taskFormData(t);
  if(fd.note===value) return;
  fd.note = value;
  const today = getCurrentPersianYMD();
  fd.noteUpdatedAt = fmtDateShort(today.day, today.month, today.year);
  await persistTaskForm(t);
  render();
}
function fieldCtx(scope, ref){
  if(scope==='xf'){ const b = XF_BUF[ref]; return b ? { values:b.values, checks:b.checks, readOnly:false, save:()=>{ b.dirty = true; return Promise.resolve(); } } : null; }
  if(scope==='task'){
    const t = MEETING_ACTIONS.find(x=>x.id===ref);
    if(!t) return null;
    const d = taskFormData(t);
    return { values:d.fieldValues, checks:d.checklistDone, readOnly:t.status==='done' || !taskCap('report'), save:()=>persistTaskForm(t) };
  }
  const s = ACTIVITY_RUN_STEPS[ref];
  if(!s) return null;
  if(!s.fieldValues) s.fieldValues = {};
  if(!Array.isArray(s.checklistDone)) s.checklistDone = [];
  return { values:s.fieldValues, checks:s.checklistDone, readOnly:runReadOnly(), save:()=> state.activityRunIsDraft ? Promise.resolve() : persistActivityRun() };
}
function setFieldVal(scope, ref, fid, v, rerender){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  c.values[fid] = v; c.save(); if(rerender) render();
}
function fieldPickerHtml(ref_, v, list, label, addFn, pickFn){
  const open = state.fieldPickerOpen===ref_;
  const domId = 'fp-input-'+ref_.replace(/[^A-Za-z0-9]/g,'_');
  const query = state.fieldPickerQuery||'';
  const items = list.filter(x=>!query || x.name.includes(query));
  const q = x=>(x===undefined||x===null?'':String(x)).replace(/"/g,'&quot;');
  return `<div style="position:relative">
    <input id="${domId}" data-no-value-restore type="text" value="${open?q(query):q(v)}" placeholder="جست‌وجو یا انتخاب ${label}…" autocomplete="off"
      onclick="event.stopPropagation()" onfocus="openFieldPicker(${ref_})" oninput="setFieldPickerQuery(this.value)"/>
    ${open? `<div class="row-menu-panel" data-btn-id="${domId}" data-align-end="1" style="visibility:hidden;position:fixed;z-index:500;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);max-height:240px;overflow-y:auto;min-width:220px;padding:4px" onclick="event.stopPropagation()">
      ${addFn? `<div style="display:flex;align-items:center;gap:8px;padding:7px 8px;cursor:pointer;border-radius:6px" onclick="${addFn}(${ref_})">
        <span style="width:20px;height:20px;border-radius:50%;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;flex:none">+</span>
        <span style="font-size:12.5px;font-weight:700">افزودن ${label}</span>
      </div>` : ''}
      ${items.map(x=>`<div style="padding:7px 10px;font-size:12.5px;cursor:pointer;border-radius:6px" onclick="${pickFn}(${ref_},'${q(x.name)}')">${x.name}</div>`).join('') || (query? `<div style="padding:7px 10px;font-size:12px;color:var(--ink-faint)">موردی یافت نشد</div>` : '')}
    </div>` : ''}
  </div>`;
}
function openFieldPicker(scope, ref, fid){
  const key = `'${scope}',${ref},'${fid}'`;
  if(state.fieldPickerOpen===key) return;
  state.fieldPickerOpen = key;
  state.fieldPickerQuery = '';
  render();
}
function setFieldPickerQuery(v){ state.fieldPickerQuery = v; render(); }
function pickEntityFieldValue(scope, ref, fid, name){ setFieldVal(scope, ref, fid, name, false); state.fieldPickerOpen = null; render(); }
function openCustomerModalForField(scope, ref, fid){
  state.customerModalForField = {scope, ref, fid};
  state.fieldPickerOpen = null;
  openCustomerModal(false);
}
function openProductModalForField(scope, ref, fid){
  state.productModalForFieldTarget = {scope, ref, fid};
  state.fieldPickerOpen = null;
  openProductModal(null);
}
const ENTITY_QUICK_ADD = { customers:'openCustomerModalForField', products:'openProductModalForField' };
function entityFieldPickerHtml(ref_, v, entityKey){
  const e = ENTITY_REGISTRY.find(x=>x.key===entityKey);
  const list = e ? e.list().map(x=>({name: String(x[e.nameField]||'')})).filter(x=>x.name) : [];
  return fieldPickerHtml(ref_, v, list, e?e.label:'', ENTITY_QUICK_ADD[entityKey]||null, 'pickEntityFieldValue');
}
function toggleFieldChk(scope, ref, fid, i){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  if(!Array.isArray(c.values[fid])) c.values[fid] = [];
  c.values[fid][i] = !c.values[fid][i];
  c.save(); render();
}
function toggleFieldChkAll(scope, ref, fid, count){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  const cur = Array.isArray(c.values[fid]) ? c.values[fid] : [];
  const allOn = count>0 && cur.filter(Boolean).length===count;
  c.values[fid] = Array.from({length:count}, ()=>!allOn);
  c.save(); render();
}
function toggleBuiltinChk(scope, ref, i){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  c.checks[i] = !c.checks[i]; c.save(); render();
}
async function uploadField(scope, ref, fid, inputEl){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  const file = inputEl.files[0];
  if(!file) return;
  const fd = new FormData();
  fd.append('file', file);
  try{
    const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd });
    const data = await res.json();
    if(!res.ok) throw new Error(data.error || 'خطا در آپلود');
    c.values[fid] = { path:data.path, name:data.name };
    await c.save();
    render();
    showToast('فایل آپلود شد');
  }catch(e){ showToast(e.message||'خطا در آپلود فایل'); }
}
function removeFieldFile(scope, ref, fid){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  delete c.values[fid]; c.save(); render();
}
function validateFields(fields, values){
  for(const f of (fields||[])){
    if(!f.required) continue;
    const v = values[f.id];
    if(f.type==='boolean'){ if(v!==true && v!==false) return f.label; }
    else if(f.type==='file'){ if(!v || !v.path) return f.label; }
    else if(f.type==='checklist'){ continue; }
    else if(v===undefined || v===null || String(v).trim()===''){ return f.label; }
  }
  return null;
}
function checkDotHtml(on, size){
  return `<span style="width:${size}px;height:${size}px;border-radius:50%;border:1.5px solid ${on?'#171614':'rgba(0,0,0,.25)'};background:${on?'#171614':'transparent'};display:inline-flex;align-items:center;justify-content:center;flex:none">${on?ICO.checkmark:''}</span>`;
}
function checklistBlockHtml(scope, ref, items, checks, readOnly){
  return items.map((it,i)=>`<div class="tk-chk">
    <button type="button" ${readOnly?'disabled':''} onclick="toggleBuiltinChk('${scope}',${ref},${i})" style="border:none;background:none;padding:0;cursor:${readOnly?'default':'pointer'}">${checkDotHtml(!!checks[i],22)}</button>
    <div style="flex:1;${checks[i]?'color:var(--ink-faint);text-decoration:line-through':''}">${it.text}</div>
  </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px">موردی ثبت نشده</div>`;
}
/* «انتخاب از لیست» با «امکان انتخاب همه»: چندانتخابی، با ردیف «همه» که همهٔ گزینه‌ها را یکجا انتخاب/لغو می‌کند */
function multiSelectFieldHtml(scope, ref, f, v, readOnly){
  const opts = fieldOptionsOf(f);
  const vals = Array.isArray(v) ? v.filter(x=>typeof x==='string') : (v ? [String(v)] : []);
  const allOn = opts.length>0 && opts.every(o=>vals.includes(o));
  const label = !vals.length ? '' : allOn ? `همه (${fmtNum(opts.length)})` : vals.length<=3 ? vals.join('، ') : `${fmtNum(vals.length)} مورد انتخاب‌شده`;
  if(readOnly) return `<div style="font-size:13.5px">${label||'—'}</div>`;
  const key = `${scope}|${ref}|${f.id}`;
  const btnId = 'fm-btn-'+key.replace(/[^A-Za-z0-9]/g,'_');
  const open = state.fieldMultiOpen===key;
  const q = (state.fieldMultiQuery||'').trim();
  const ref_ = `'${scope}',${ref},'${f.id}'`;
  const rows = opts.map((o,i)=>({o,i})).filter(x=>!q || x.o.includes(q));
  return `<div style="position:relative">
    <button type="button" id="${btnId}" class="fm-trigger" onclick="event.stopPropagation();toggleFieldMultiMenu('${key}')">
      <span style="${label?'':'color:#ADADA7;font-size:11.5px'}">${label||'انتخاب کنید…'}</span>
      <svg viewBox="0 0 10 6" width="10" height="6" fill="none" stroke="#888" stroke-width="1.6" stroke-linecap="round"><path d="M1 1l4 4 4-4"/></svg>
    </button>
    ${open? `<div class="row-menu-panel fm-panel" data-btn-id="${btnId}" data-align-end="1" style="visibility:hidden" onclick="event.stopPropagation()">
      ${opts.length>8? `<input type="text" id="${btnId}-q" data-no-value-restore class="fm-search" placeholder="جست‌وجو…" value="${q.replace(/"/g,'&quot;')}" oninput="setFieldMultiQuery(this.value)"/>` : ''}
      ${opts.length && f.selectAll? `<div class="fm-row fm-all" onclick="toggleFieldMultiAll(${ref_})">${checkDotHtml(allOn,18)}<span>همه</span></div>` : ''}
      ${rows.map(x=>`<div class="fm-row" onclick="toggleFieldMultiValue(${ref_},${x.i})">${checkDotHtml(vals.includes(x.o),18)}<span>${x.o}</span></div>`).join('') || `<div style="padding:7px 10px;font-size:12px;color:var(--ink-faint)">موردی یافت نشد</div>`}
    </div>` : ''}
  </div>`;
}
function toggleFieldMultiMenu(key){
  state.fieldMultiOpen = state.fieldMultiOpen===key ? null : key;
  state.fieldMultiQuery = '';
  render();
  const el = document.getElementById('fm-btn-'+key.replace(/[^A-Za-z0-9]/g,'_')+'-q'); if(el) el.focus();
}
function setFieldMultiQuery(v){
  state.fieldMultiQuery = v; render();
  const el = document.getElementById('fm-btn-'+String(state.fieldMultiOpen||'').replace(/[^A-Za-z0-9]/g,'_')+'-q');
  if(el){ el.focus(); el.setSelectionRange(v.length, v.length); }
}
function fieldMultiDef(scope, ref, fid){
  let fields = [];
  if(scope==='task'){ const t = MEETING_ACTIONS.find(x=>x.id===ref); if(t) fields = taskDefinition(t).fields; }
  else { const s = ACTIVITY_RUN_STEPS[ref]; if(s) fields = runStepDef(s).fields; }
  return fields.find(f=>f.id===fid) || null;
}
function toggleFieldMultiValue(scope, ref, fid, i){
  const c = fieldCtx(scope, ref), f = fieldMultiDef(scope, ref, fid);
  if(!c || c.readOnly || !f) return;
  const o = fieldOptionsOf(f)[i]; if(o===undefined) return;
  const cur = Array.isArray(c.values[fid]) ? c.values[fid].filter(x=>typeof x==='string') : (c.values[fid] ? [String(c.values[fid])] : []);
  c.values[fid] = cur.includes(o) ? cur.filter(x=>x!==o) : [...cur, o];
  c.save(); render();
}
function toggleFieldMultiAll(scope, ref, fid){
  const c = fieldCtx(scope, ref), f = fieldMultiDef(scope, ref, fid);
  if(!c || c.readOnly || !f) return;
  const opts = fieldOptionsOf(f);
  const cur = Array.isArray(c.values[fid]) ? c.values[fid] : [];
  c.values[fid] = opts.length && opts.every(o=>cur.includes(o)) ? [] : opts.slice();
  c.save(); render();
}
function moneyInput(el){ const n = parseFa(el.value); el.value = n ? n.toLocaleString('fa-IR') : ''; }
function fieldHtml(scope, ref, f, v, readOnly){
  const label = `${f.label}${f.required? ' <span style="color:var(--red)">*</span>' : ''}`;
  const q = (x)=>(x===undefined||x===null?'':String(x)).replace(/"/g,'&quot;');
  const cls = 'full';
  const ref_ = `'${scope}',${ref},'${f.id}'`;
  let inner;
  if(f.type==='long_text') inner = `<textarea ${readOnly?'disabled':''} onblur="setFieldVal(${ref_},this.value)" style="min-height:84px">${v||''}</textarea>`;
  else if(f.type==='number') inner = `<input type="text" inputmode="decimal" value="${q(faDigits(toLatinDigits(v)))}" ${readOnly?'disabled':''} oninput="faDigitsInput(this)" onblur="setFieldVal(${ref_},toLatinDigits(this.value).replace(/٫/g,'.'))"/>`;
  else if(f.type==='date') inner = readOnly
      ? `<div style="font-size:13.5px">${v||'—'}</div>`
      : dateFilterDropdownHtml(`fd_${scope}_${ref}_${f.id}`, { single:true, label:v||'انتخاب تاریخ', onPick:(from)=>{ setFieldVal(scope, ref, f.id, from?fmtDateShort(from.day,from.month,from.year):'', false); } });
  else if(f.type==='date_range') inner = readOnly
      ? `<div style="font-size:13.5px">${v||'—'}</div>`
      : dateFilterDropdownHtml(`fd_${scope}_${ref}_${f.id}`, { label:v||'انتخاب بازه', onPick:(from,to)=>{ if(from && to){ const a=fmtDateShort(from.day,from.month,from.year), b=fmtDateShort(to.day,to.month,to.year); setFieldVal(scope, ref, f.id, a===b?a:`${a} - ${b}`, false); } else { setFieldVal(scope, ref, f.id, '', false); } } });
  else if(f.type==='money') inner = `<input type="text" inputmode="numeric" value="${v?parseFa(v).toLocaleString('fa-IR'):''}" ${readOnly?'disabled':''} oninput="moneyInput(this)" onblur="setFieldVal(${ref_},String(parseFa(this.value)||''))"/>`;
  else if(f.type==='select' && (f.selectAll || f.multi)) inner = multiSelectFieldHtml(scope, ref, f, v, readOnly);
  else if(f.type==='select' && f.optionsSource) inner = readOnly
      ? `<div style="font-size:13.5px">${v||'—'}</div>`
      : entityFieldPickerHtml(ref_, v, f.optionsSource);
  else if(f.type==='select') inner = `<select ${readOnly?'disabled':''} onchange="setFieldVal(${ref_},this.value)" style="font-family:inherit">
      <option value="">— انتخاب کنید —</option>
      ${(f.options||[]).map(o=>`<option value="${q(o)}" ${v===o?'selected':''}>${o}</option>`).join('')}</select>`;
  else if(f.type==='boolean') inner = `<div style="display:flex;gap:6px">
      <button type="button" class="chip-filter ${v===true?'active':''}" ${readOnly?'disabled':''} onclick="setFieldVal(${ref_},true,true)">بله</button>
      <button type="button" class="chip-filter ${v===false?'active':''}" ${readOnly?'disabled':''} onclick="setFieldVal(${ref_},false,true)">خیر</button></div>`;
  else if(f.type==='checklist'){
    const checked = Array.isArray(v) ? v : [];
    const opts = fieldOptionsOf(f);
    const selectAllRow = f.selectAll ? `<div class="tk-chk" style="padding:6px 2px;font-size:13px">
        <button type="button" ${readOnly?'disabled':''} onclick="toggleFieldChkAll(${ref_},${opts.length})" style="border:none;background:none;padding:0;cursor:${readOnly?'default':'pointer'}">${checkDotHtml(opts.length>0 && checked.filter(Boolean).length===opts.length,20)}</button>
        <div style="font-weight:700">انتخاب همه</div></div>` : '';
    inner = selectAllRow + (opts.map((o,i)=>`<div class="tk-chk" style="padding:6px 2px;font-size:13px">
        <button type="button" ${readOnly?'disabled':''} onclick="toggleFieldChk(${ref_},${i})" style="border:none;background:none;padding:0;cursor:${readOnly?'default':'pointer'}">${checkDotHtml(!!checked[i],20)}</button>
        <div style="${checked[i]?'color:var(--ink-faint);text-decoration:line-through':''}">${o}</div></div>`).join('') || `<div style="color:var(--ink-faint);font-size:12.5px">موردی تعریف نشده</div>`);
  }
  else if(f.type==='file') inner = v&&v.path
      ? `<div style="display:flex;align-items:center;gap:8px;font-size:12.5px"><a href="${v.path}" target="_blank">${v.name}</a>${readOnly?'':`<button type="button" class="icon-only-btn" style="width:24px;height:24px" onclick="removeFieldFile(${ref_})">${ICO.trash}</button>`}</div>`
      : `<input type="file" ${readOnly?'disabled':''} onchange="uploadField(${ref_},this)"/>`;
  else inner = `<input type="text" value="${q(v)}" ${readOnly?'disabled':''} onblur="setFieldVal(${ref_},this.value)"/>`;
  return `<div class="field ${cls}"><label>${label}</label>${inner}</div>`;
}
function formGridHtml(scope, ref, fields, values, readOnly){
  return `<div class="tk-grid">${fields.map(f=>fieldHtml(scope, ref, f, values[f.id], readOnly)).join('')}</div>`;
}

async function finishActivityRun(){
  ACTIVITY_RUN_STEPS.forEach(s=>{
    const def = runStepDef(s);
    if(s.delegatedTaskId){
      const t = MEETING_ACTIONS.find(x=>x.id===s.delegatedTaskId);
      if(t){ const d = taskFormData(t); s.fieldValues = JSON.parse(JSON.stringify(d.fieldValues)); s.checklistDone = d.checklistDone.slice(); }
    }
    s.protocol = def.protocol; s.checklist = def.checklist; s.fields = def.fields;
  });
  for(const s of ACTIVITY_RUN_STEPS){
    const missing = validateFields(s.fields, s.fieldValues);
    if(missing){ alert(`مرحلهٔ «${s.title}» — فیلد «${missing}» اجباری است.`); return; }
  }
  state.activityRunStatus = 'done';
  await persistActivityRun('done');
  showToast('وضعیت: انجام‌شده');
  render();
  return true;
}
async function setActivityRunStatus(v){
  if(v==='done'){ const ok = await finishActivityRun(); if(!ok) render(); return; }
  state.activityRunStatus = v;
  await persistActivityRun(v);
  showToast('وضعیت: '+ACTION_STATUS_LABEL[v]);
  render();
}
async function cancelActivityRun(){
  if(!confirm('این اجرا کلاً لغو شود؟')) return;
  const doneCount = computeRunDoneCount(ACTIVITY_RUN_STEPS);
  if(doneCount===0 && state.activityRunLogId){
    const log = ACTIVITY_LOGS.find(l=>l.id===state.activityRunLogId);
    try{ await deleteActivityLogApi(state.activityRunLogId, log?activityLogDisplayTitle(log):(state.activityRunTitle||'')); ACTIVITY_LOGS = await loadActivityLogs(); }
    catch(e){ showToast('خطا در حذف سابقهٔ اجرا'); }
    showToast('اجرا لغو شد');
    closeActivityRunModal();
    return;
  }
  state.activityRunStatus = 'cancelled';
  await persistActivityRun('cancelled');
  showToast('اجرا لغو شد');
  closeActivityRunModal();
}
async function reopenActivityRun(){
  state.activityRunStatus = 'in_progress';
  await persistActivityRun('in_progress');
  render();
}
function setRunStepDueDate(idx, from){
  const s = ACTIVITY_RUN_STEPS[idx];
  if(!s) return;
  s.dueYear = from?from.year:''; s.dueMonth = from?from.month:''; s.dueDay = from?from.day:'';
  if(!state.activityRunIsDraft) persistActivityRun();
  render();
}
function openActRunStepProtocol(idx){ state.actRunProtocolIdx = idx; render(); }
function closeActRunStepProtocol(){ state.actRunProtocolIdx = null; render(); }
function protocolHtml(p){ p = p||''; return /<[a-z][\s\S]*>/i.test(p) ? p : p.replace(/\n/g,'<br>'); }
function actRunStepProtocolModalHtml(){
  if(state.actRunProtocolIdx===null || state.actRunProtocolIdx===undefined) return '';
  const s = ACTIVITY_RUN_STEPS[state.actRunProtocolIdx];
  if(!s) return '';
  const def = runStepDef(s);
  const act = ACTIVITIES.find(x=>x.id===(s.id||state.activityRunModal));
  const linked = act && act.formId ? formProtocols('cf:'+act.formId).filter(p=>p.id!==act.protocolId) : [];
  const parts = [...(def.protocol? [{title:'', body:def.protocol}] : []), ...linked];
  return stdFormHtml({ entity:'پروتکل', isEdit:true, name:'', width:560, readOnly:true, onClose:'closeActRunStepProtocol', body:`<div class="tf-note">${s.title}</div>
      <div class="tk-proto" style="max-height:55vh;overflow-y:auto">${parts.map((p,i)=>`${i>0?'<hr style="border:none;border-top:1px solid var(--border);margin:14px 0">':''}${parts.length>1 && p.title? `<div style="font-weight:800;margin-bottom:6px">${p.title}</div>` : ''}${protocolHtml(p.body)}`).join('') || '<span style="color:var(--ink-faint)">بدون پروتکل</span>'}</div>` });
}
function unifiedRunStepBlockHtml(idx, s, opts){
  opts = opts || {};
  const def = runStepDef(s);
  const items = defChecklist(def);
  const task = opts.isHeader ? null : referredTask(s);
  const fieldsHtml = task
    ? (def.fields.length ? formGridHtml('task', task.id, def.fields, taskFormData(task).fieldValues, true) : '')
    : def.fields.length
    ? formGridHtml('run', idx, def.fields, s.fieldValues||{}, false)
    : (opts.showNoteFallback ? `<div class="field full"><label>یادداشت</label><textarea onblur="setActivityRunStepNote(${idx},this.value)" style="min-height:70px">${s.note||''}</textarea></div>` : '');
  const checklistHtml = task ? checklistBlockHtml('task', task.id, items, taskFormData(task).checklistDone, true) : checklistBlockHtml('run', idx, items, s.checklistDone||[], false);
  if(opts.isHeader){
    return `<div style="padding:0 0 16px">
      ${items.length? `<div style="margin-bottom:12px">${checklistHtml}</div>` : ''}
      ${fieldsHtml}
    </div>`;
  }
  const stepDone = computeStepDone(s);
  const tickHtml = task
    ? `<span class="desk-check ${stepDone?'done':''}" title="وضعیت از تسک ارجاع‌شده خوانده می‌شود" style="cursor:default">${stepDone?ICO.checkmark:''}</span>`
    : `<span class="desk-check ${s.manualDone?'done':''}" title="${s.manualDone?'برگرداندن':'انجام شد'}" style="cursor:pointer" onclick="toggleUnifiedRunStep(${idx})">${s.manualDone?ICO.checkmark:''}</span>`;
  const dueLabel = s.dueDay ? fmtDateShort(s.dueDay, s.dueMonth, s.dueYear) : '';
  const canRefer = hasPerm('activities__refer') && state.activityRunStatus==='in_progress';
  const referHtml = task
    ? `<button type="button" class="icon-only-btn" title="ارجاع‌شده — ${ACTION_STATUS_LABEL[task.status]||''} (مشاهدهٔ تسک)" style="width:24px;height:24px;border-radius:50%;flex:none;background:#111;color:#fff;border-color:#111" onclick="referRunStep(${idx})">${ICO.refer}</button>`
    : (canRefer && !s.manualDone ? `<button type="button" class="icon-only-btn" title="ارجاع این مرحله به‌صورت تسک" style="width:24px;height:24px;border-radius:50%;flex:none" onclick="referRunStep(${idx})">${ICO.refer}</button>` : '');
  const iconsHtml = `<div style="display:flex;align-items:center;gap:6px">
    ${def.protocol? `<button type="button" class="icon-only-btn" title="راهنمای انجام" style="width:24px;height:24px;border-radius:50%;flex:none" onclick="openActRunStepProtocol(${idx})">${ICO.protocol}</button>` : ''}
    ${dateFilterDropdownHtml(`rundue_${idx}`, { single:true, compact:true, title:'زمان انجام', label:dueLabel, labelHasValue:!!s.dueDay, onPick:(from)=>{ setRunStepDueDate(idx, from); } })}
    ${runStepAssigneeHtml(idx, s)}
    ${referHtml}
  </div>`;
  return `<div style="padding:16px 0;border-top:1px solid var(--border)">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap">
      <div style="display:flex;align-items:center;gap:8px">
        ${tickHtml}
        <span style="font-weight:800;font-size:13.5px">${s.title}</span>
      </div>
      ${iconsHtml}
    </div>
    ${items.length? `<div style="margin-bottom:12px">${checklistHtml}</div>` : ''}
    ${fieldsHtml}
  </div>`;
}
function unifiedRunFormHtml(a){
  const isDraft = !!state.activityRunIsDraft;
  const d = state.activityRunStartDate;
  const dateLabel = d? fmtDateShort(d.day,d.month,d.year) : '';
  const header = ACTIVITY_RUN_STEPS[0];
  const headerDef = header ? runStepDef(header) : null;
  const processHasAnyFields = ACTIVITY_RUN_STEPS.some(s=>runStepDef(s).fields.length>0);
  const stepsHtml = ACTIVITY_RUN_STEPS.map((s,idx)=> unifiedRunStepBlockHtml(idx, s, { isHeader: idx===0, showNoteFallback: !processHasAnyFields })).join('');
  const hasProto = (headerDef && headerDef.protocol) || (a.formId && formProtocols('cf:'+a.formId).length);
  const links = hasProto? `<button type="button" class="sf-ico" title="پروتکل" onclick="openActRunStepProtocol(0)">${ICO.protocol}</button>` : '';
  const runName = state.activityRunTitle || dateLabel;
  return stdFormHtml({ entity:a.title, isEdit:!isDraft, name:runName, width:600, links, stayOpen:true,
    status: isDraft ? null : { value:state.activityRunStatus, onchange:'setActivityRunStatus(this.value)' },
    onSave: isDraft? 'startDraftActivityRun()' : 'saveActivityRunForm()', onClose:'closeActivityRunModal',
    onDelete: (!isDraft && state.activityRunLogId)? `deleteProcessRun(${state.activityRunLogId})` : null,
    after: actRunStepProtocolModalHtml(), body:`<div class="tk-body-clean" style="padding:0">
      <div class="field"><label>عنوان</label><input id="tk-run-title" value="${(state.activityRunTitle||'').replace(/"/g,'&quot;')}" placeholder="${a.title}" onblur="setActivityRunTitle(this.value)"/></div>
      ${stepsHtml}</div>` });
}
async function saveActivityRunForm(){
  try{ await persistActivityRun(); showToast('ذخیره شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function activityRunModalHtml(){
  if(!state.activityRunModal) return '';
  const a = ACTIVITIES.find(x=>x.id===state.activityRunModal);
  if(!a) return '';
  return unifiedRunFormHtml(a);
}
/* ======================= فرایندها: چهار موجودیت مرتبط =======================
   فعالیت → پروتکل / چک‌لیست / فرم (فیلدهای خودش) ؛ فرم نرم‌افزار (فروش، تسک، …) → پروتکل / چک‌لیست
   پروتکل و چک‌لیست بین چند فعالیت و فرم مشترک‌اند و هر کدام فقط یک فرم ثبت/ویرایش دارند که از همه‌جا همان باز می‌شود.
   «هدف» = جایی که پروتکل/چک‌لیست به آن وصل می‌شود: {type:'activity', id} یا {type:'form', key} */
const LINK_KIND = { protocol:{ label:'پروتکل', icon:()=>ICO.protocol }, checklist:{ label:'چک‌لیست', icon:()=>ICO.checklist } };
function normTarget(t){
  if(t && t.type==='form' && String(t.key).startsWith('act:')) return { type:'activity', id:+String(t.key).slice(4) };
  return t;
}
function targetName(t){
  t = normTarget(t);
  if(t.type==='activity'){ const a = ACTIVITIES.find(x=>x.id===t.id); return a? a.title : ''; }
  const f = formByKey(t.key); return f? f.label : '';
}
function targetLinkId(t, kind){
  t = normTarget(t);
  if(t.type==='activity'){ const a = ACTIVITIES.find(x=>x.id===t.id); return a? (kind==='protocol'? a.protocolId : a.checklistId) || '' : ''; }
  const l = FORM_LINKS[t.key]; return l? l[kind]||'' : '';
}
async function setTargetLink(t, kind, id){
  t = normTarget(t);
  if(t.type==='activity'){
    const a = ACTIVITIES.find(x=>x.id===t.id); if(!a) return;
    await saveActivityApi(activityToSaveBody(a, kind==='protocol' ? { protocolId:id||'', protocol: id? '' : a.protocol } : { checklistId:id||'' }));
  } else {
    await api('form_links_set', {method:'POST', body:{ formKey:t.key, kind, id:id||'' }});
  }
  await loadActivities();
}
function checklistById(id){ return id? CHECKLISTS.find(c=>c.id===String(id)) : null; }
function linkedFormsOf(kind, id){
  if(!id || kind==='checklist') return [];
  return allForms().filter(f=>targetLinkId({type:'form', key:f.key}, kind)===String(id));
}
function linkedActivitiesOf(kind, id){
  if(!id) return [];
  return ACTIVITIES.filter(a=>(kind==='protocol'? a.protocolId : a.checklistId)===String(id));
}
function protocolUseCount(protocolId){ return linkedActivitiesOf('protocol', protocolId).length; }
/* آیکون استاندارد هر ارتباط: پررنگ = دارد، کم‌رنگ با + = ندارد (کلیک = ساخت/انتخاب) */
function linkIconHtml(kind, has, onclick, title){
  return `<button class="icon-only-btn link-ico ${has?'on':'off'}" title="${title||LINK_KIND[kind].label}${has?'':' (ندارد)'}" onclick="event.stopPropagation();${onclick}">${LINK_KIND[kind].icon()}</button>`;
}
function usageChipHtml(n, noun, onclick){
  return n ? `<button class="usage-chip" onclick="event.stopPropagation();${onclick}">${fmtNum(n)} ${noun}</button>` : '<span style="color:var(--ink-faint)">—</span>';
}
/* ---- باز کردن فرم پروتکل/چک‌لیست از روی یک فعالیت یا فرم ---- */
function openProtocolFor(t){ t = normTarget(t); openProtocolBankModal(targetLinkId(t,'protocol') || null, t); }
function openChecklistFor(t){ t = normTarget(t); openChecklistForm(targetLinkId(t,'checklist') || null, t); }
/* ===== عنوان هوشمند (پروتکل / فرم / چک‌لیست) =====
   یک فیلد عنوان + شرح: هنگام تایپ، موارد هم‌نام بانک زیرش باز می‌شود؛ انتخاب = اتصال به همان مورد و آوردن متن/محتوایش.
   اگر فرم به موردی وصل است، عنوانش یک دکمهٔ مینیمال است؛ با کلیک دوباره قابل جست‌وجو، تغییر نام یا ساخت مورد جدید است.
   بدون انتخاب، ذخیره یعنی: مورد جدید ← ساخت در بانک (و اتصال به فعالیت/فرم)، مورد موجود ← تغییر عنوان همان. */
const SMART_KINDS = {
  protocol: { label:'پروتکل', list:()=>PROTOCOLS, cur:()=> state.protocolBankModal && state.protocolBankModal!=='new' ? String(state.protocolBankModal) : '',
    ctx:()=>state.protocolBankCtx, unlink:()=>unlinkCtx('protocol') },
  checklist: { label:'چک‌لیست', list:()=>CHECKLISTS, cur:()=> state.checklistForm && state.checklistForm.id ? String(state.checklistForm.id) : '',
    ctx:()=>state.checklistForm && state.checklistForm.ctx, unlink:()=>unlinkCtx('checklist') },
  form: { label:'فرم', list:()=>CUSTOM_FORMS, cur:()=> state.fieldBuilderDraft && state.fieldBuilderDraft.formId ? String(state.fieldBuilderDraft.formId) : '',
    ctx:()=>state.fieldBuilderDraft && state.fieldBuilderDraft.ctx ? {type:'activity', id:state.fieldBuilderDraft.ctx.activityId} : null, unlink:()=>unlinkFormFromActivity() },
};
/* وقتی یک فرم باز به رکورد دیگری می‌رود، مقدارهای خانه‌های رکورد قبلی نباید بعد از رندر برگردانده شوند */
function sfForgetInputs(key){ document.querySelectorAll(`.sf[data-sf="${key}"] [id]`).forEach(el=>el.removeAttribute('id')); }
function smartTitleHtml(kind, domId, value){
  const K = SMART_KINDS[kind], cur = K.cur(), ctx = K.ctx();
  const q = x => String(x===undefined||x===null?'':x).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  if(cur && state.smartTitleEdit!==kind){
    return `<div class="st-chiprow"><input type="hidden" id="${domId}" value="${q(value)}"/>
      <button type="button" class="st-chip" title="برای جست‌وجو، تغییر عنوان یا ${K.label} دیگر کلیک کنید" onclick="smartTitleEdit('${kind}','${domId}')"><span>${q(value)}</span>${ICO.edit}</button>
      ${ctx? `<span class="st-ctx">متصل به «${q(targetName(ctx))}»</span><button type="button" class="sf-ctx-unlink" onclick="smartUnlink('${kind}')">جدا کردن</button>` : ''}</div>`;
  }
  return `<div class="st-wrap"><input id="${domId}" class="st-input" value="${q(value)}" autocomplete="off" data-no-value-restore
      placeholder="عنوان ${K.label} — برای انتخاب از ${K.label}‌های موجود تایپ کنید" oninput="smartTitleInput('${kind}', this)" onfocus="smartTitleInput('${kind}', this, true)" onkeydown="smartTitleKey(event, '${kind}', this)"/>
    <div class="st-list" id="${domId}-list" style="display:none"></div></div>`;
}
function smartTitleEdit(kind, domId){ state.smartTitleEdit = kind; render(); setTimeout(()=>{ const el = document.getElementById(domId); if(el){ el.focus(); el.select(); } }, 0); }
/* با فوکوس، همهٔ موارد بانک؛ با تایپ، فقط موارد هم‌نام */
function smartTitleInput(kind, el, showAll){
  const K = SMART_KINDS[kind], cur = K.cur(), qv = showAll ? '' : el.value.trim(), list = document.getElementById(el.id+'-list');
  if(!list) return;
  const curItem = cur ? K.list().find(x=>String(x.id)===cur) : null;
  const items = K.list().filter(x=>String(x.id)!==cur && (!qv || (x.title||'').includes(qv)));
  const esc = x => String(x||'').replace(/</g,'&lt;');
  const rows = (items.length? [`<div class="st-head">${qv? `${fmtNum(items.length)} ${K.label} پیدا شد` : `همهٔ ${K.label}‌ها (${fmtNum(items.length)})`}</div>`] : []).concat(items.map(x=>`<button type="button" class="st-item" onmousedown="event.preventDefault()" onclick="smartPick('${kind}','${x.id}')"><span>${esc(x.title)}</span><i>اتصال به این ${K.label}</i></button>`));
  if(cur && qv && curItem && qv!==curItem.title) rows.push(`<button type="button" class="st-item st-new" onmousedown="event.preventDefault()" onclick="smartFresh('${kind}','${el.id}')"><span>+ ${K.label} جدید با عنوان «${esc(qv)}»</span><i>${K.label} فعلی دست نمی‌خورد</i></button>`);
  list.innerHTML = rows.join('');
  list.style.display = rows.length ? 'block' : 'none';
}
function smartTitleKey(e, kind, el){
  const list = document.getElementById(el.id+'-list');
  if(e.key==='Escape' && list){ list.style.display = 'none'; }
  if(e.key==='Enter' && list && list.style.display==='block'){ const b = list.querySelector('.st-item'); if(b){ e.preventDefault(); b.click(); } }
}
async function smartPick(kind, id){
  const K = SMART_KINDS[kind], ctx = K.ctx();
  state.smartTitleEdit = null;
  try{
    if(kind==='protocol'){ if(ctx) await setTargetLink(ctx, 'protocol', id); openProtocolBankModal(id, state.protocolBankCtx); }
    else if(kind==='checklist'){ const c = state.checklistForm && state.checklistForm.ctx; if(c) await setTargetLink(c, 'checklist', id); openChecklistForm(id, c); }
    else { const d = state.fieldBuilderDraft; if(d && d.ctx) await setActivityForm(d.ctx.activityId, id); openCustomFormBuilder(id, d && d.ctx); }
    if(ctx) showToast(`${K.label} متصل شد`);
  }catch(e){ alert(e.message||'خطا در اتصال'); }
}
/* مورد جدید با عنوان تایپ‌شده؛ محتوای فعلی (متن/موارد/فیلدها) نگه داشته می‌شود و با «ثبت» ساخته و وصل می‌شود */
function smartFresh(kind, domId){
  const t = (document.getElementById(domId)||{}).value || '';
  state.smartTitleEdit = null;
  if(kind==='protocol'){
    const bodyEl = document.getElementById('pb-body');
    state.protocolBankModal = 'new'; state.protocolBankDraft = { title:t, body: bodyEl? bodyEl.innerHTML : (state.protocolBankDraft||{}).body||'' };
  } else if(kind==='checklist'){ harvestChecklistDraft(); state.checklistForm.id = null; state.checklistForm.draft.title = t; }
  else { harvestFieldBuilderDraft(); state.fieldBuilderDraft.formId = null; state.fieldBuilderDraft.formTitle = t; }
  render();
}
function smartUnlink(kind){ state.smartTitleEdit = null; SMART_KINDS[kind].unlink(); }
document.addEventListener('mousedown', e=>{
  document.querySelectorAll('.st-list').forEach(l=>{ if(l.style.display==='block' && !(l.parentElement && l.parentElement.contains(e.target))) l.style.display = 'none'; });
}, true);
async function unlinkCtx(kind){
  const ctx = kind==='protocol' ? state.protocolBankCtx : (state.checklistForm && state.checklistForm.ctx);
  if(!ctx || !confirm(`${LINK_KIND[kind].label} از «${targetName(ctx)}» جدا شود؟`)) return;
  try{
    await setTargetLink(ctx, kind, '');
    if(kind==='protocol') closeProtocolBankModal(); else closeChecklistForm();
    showToast('جدا شد');
  }catch(e){ alert(e.message||'خطا'); }
}
/* ---- فهرست «استفاده در»: کلیک روی تعداد فعالیت/فرم در جدول‌های پروتکل و چک‌لیست ---- */
function openUsageList(kind, id, what){ state.usageList = { kind, id:String(id), what }; render(); }
function closeUsageList(){ state.usageList = null; render(); }
function usageListHtml(){
  const u = state.usageList; if(!u) return '';
  const ent = u.kind==='protocol' ? protocolById(u.id) : u.kind==='form' ? CUSTOM_FORMS.find(f=>f.id===u.id) : checklistById(u.id);
  if(!ent){ state.usageList = null; return ''; }
  const rows = u.what==='activities'
    ? (u.kind==='form' ? formActivities(u.id) : linkedActivitiesOf(u.kind, u.id)).map(a=>`<div class="sf-list-row" onclick="closeUsageList();editActivity(${a.id})">${a.title}${a.parentId? ` <span style="color:var(--ink-faint);font-weight:500">— مرحلهٔ ${(ACTIVITIES.find(x=>x.id===a.parentId)||{}).title||''}</span>` : ''}</div>`)
    : linkedFormsOf(u.kind, u.id).map(f=>`<div class="sf-list-row" onclick="closeUsageList();openFormEntity('${f.key}')">${f.label}</div>`);
  return stdFormHtml({ entity: u.what==='activities' ? 'فعالیت‌ها' : 'فرم‌ها', isEdit:true, name:ent.title, width:420, z:1250, readOnly:true, onClose:'closeUsageList',
    body:`<div class="sf-list">${rows.join('') || '<div style="color:var(--ink-faint);font-size:13px">موردی نیست</div>'}</div>` });
}

/* ---- هاب فرایندها: چهار تب ---- */
function pageActivities(){
  const tabs = [['activities','فعالیت‌ها'], ['protocols','پروتکل‌ها'], ...(hasPerm('activityForms')? [['forms','فرم‌ها']] : []), ['checklists','چک‌لیست‌ها']];
  let tab = state.actMainTab || 'activities';
  if(!tabs.find(t=>t[0]===tab)) tab = 'activities';
  const sub = { protocols:pageProtocolsBank, forms:pageFormsTab, checklists:pageChecklistsTab }[tab] || pageActivitiesTab;
  return hubRender('فرایندها', stdTabsHtml(tabs, tab, 'setActMainTab'), ()=> sub() + `${protocolBankModalHtml()}${checklistFormHtml()}${formEntityHtml()}${usageListHtml()}`);
}
function setActMainTab(t){ state.actMainTab = t; render(); }
function pageProtocolsBank(){
  const cols = [
    { id:'title', label:'عنوان پروتکل', align:'right', strong:true, sort:p=>p.title, filter:true, text:p=>p.title, cell:p=>p.title },
    { id:'acts', label:'فعالیت‌ها', width:120, sort:p=>linkedActivitiesOf('protocol',p.id).length, cell:p=>usageChipHtml(linkedActivitiesOf('protocol',p.id).length, 'فعالیت', `openUsageList('protocol','${p.id}','activities')`) },
    { id:'forms', label:'فرم‌ها', width:120, sort:p=>linkedFormsOf('protocol',p.id).length, cell:p=>usageChipHtml(linkedFormsOf('protocol',p.id).length, 'فرم', `openUsageList('protocol','${p.id}','forms')`) },
  ];
  return pageShell({ title:'فرایندها', tools: dtSearchBoxHtml('protocolsBank', cols), body:`
    ${dentikTable('protocolsBank', { cols, list:PROTOCOLS, emptyText:'پروتکلی ثبت نشده', rowClick: p=>`openProtocolBankModal('${p.id}')` })}` });
}
function pageChecklistsTab(){
  const cols = [
    { id:'title', label:'عنوان چک‌لیست', align:'right', strong:true, sort:c=>c.title, filter:true, text:c=>c.title, cell:c=>c.title },
    { id:'items', label:'موارد', width:90, sort:c=>c.items.length, cell:c=>`<span class="num">${fmtNum(c.items.length)}</span>` },
    { id:'acts', label:'فعالیت‌ها', width:120, sort:c=>linkedActivitiesOf('checklist',c.id).length, cell:c=>usageChipHtml(linkedActivitiesOf('checklist',c.id).length, 'فعالیت', `openUsageList('checklist','${c.id}','activities')`) },
  ];
  return pageShell({ title:'فرایندها', tools: dtSearchBoxHtml('checklists', cols), body:`
    ${dentikTable('checklists', { cols, list:CHECKLISTS, emptyText:'چک‌لیستی ثبت نشده', rowClick: c=>`openChecklistForm('${c.id}')` })}` });
}
function pageFormsTab(){
  const kindLabel = f=> ({ app:'نرم‌افزار', custom:'فرایند' })[f.kind] || '';
  const kindColor = f=> ({ app:'gray', process:'blue', custom:'green' })[f.kind] || 'gray';
  const fieldCount = f=> f.kind==='custom' ? (CUSTOM_FORMS.find(x=>x.id===f.formId)||{fields:[]}).fields.length
    : (APP_FORM_FIXED[f.key]||[]).length + (APP_FORM_EXTRA[f.key]||[]).length;
  const cols = [
    { id:'label', label:'فرم', align:'right', strong:true, sort:f=>f.label, filter:true, text:f=>f.label, cell:f=>f.label },
    { id:'kind', label:'نوع', width:100, sort:kindLabel, cell:f=>`<span class="status ${kindColor(f)}"><span class="dot"></span>${kindLabel(f)}</span>` },
    { id:'section', label:'بخش', width:130, sort:f=>f.section, filter:true, text:f=>f.section, cell:f=>f.section||'—' },
    { id:'fields', label:'فیلدها', width:80, sort:fieldCount, cell:f=>`<span class="num">${fmtNum(fieldCount(f))}</span>` },
    { id:'acts', label:'فعالیت‌ها', width:110, sort:f=>f.formId? formActivities(f.formId).length : 0, cell:f=> f.formId ? usageChipHtml(formActivities(f.formId).length, 'فعالیت', `openUsageList('form','${f.formId}','activities')`) : '—' },
    { id:'protocol', label:'پروتکل', width:80, cell:f=>linkIconHtml('protocol', !!formProtocols(f.key).length, `openProtocolFor({type:'form', key:'${f.key}'})`) },
  ];
  return pageShell({ title:'فرایندها', tools: dtSearchBoxHtml('appForms', cols), body:`
    ${dentikTable('appForms', { cols, list:allForms(), emptyText:'فرمی یافت نشد', rowClick: f=>`openFormEntity('${f.key}')` })}
    ${fieldBuilderModalHtml()}
    ${processAggregateViewModalHtml()}` });
}
/* فرم ساخته‌شده: عنوان + فیلدها (همان سازندهٔ فیلد فعالیت‌ها) + اتصال اختیاری به پروتکل */
/* فرم = عنوان + فیلدها. از روی یک فعالیت هم باز می‌شود (ctx.activityId): ذخیرهٔ فرم جدید آن را به فعالیت وصل می‌کند؛
   فرم موجود را هم می‌شود انتخاب کرد، و هر فرم به چند فعالیت و به پروتکل قابل اتصال است. */
const mapBuilderField = x=>({ id:x.id||('f'+Math.random().toString(36).slice(2,9)), label:x.label||'', type:x.type||'short_text', required:!!x.required, options:x.options||[], size:x.size==='half'?'half':'full', optionsSource:x.optionsSource||'', selectAll:!!x.selectAll, multi:!!x.multi });
function openCustomFormBuilder(id, ctx, prefill){
  const f = id ? CUSTOM_FORMS.find(x=>x.id===String(id)) : null;
  state.smartTitleEdit = null;
  sfForgetInputs('closeFieldBuilder');
  state.fieldBuilderId = 'cf';
  state.fieldBuilderDraft = { titled:false, custom:true, formId: f? f.id : null, ctx: ctx||null, formTitle: f? f.title : ((prefill && prefill.title)||''),
    sections:[{ id:'cf', title:'', isSelf:true, fields: (f? f.fields : ((prefill && prefill.fields)||[])).map(mapBuilderField) }] };
  render();
}
function openAppFormBuilder(key){
  state.fieldBuilderId = 'app';
  state.fieldBuilderDraft = { titled:false, appKey:key, sections:[{ id:'app', title:'', isSelf:true, fields:(APP_FORM_EXTRA[key]||[]).map(mapBuilderField) }] };
  render();
}
async function setActivityForm(activityId, formId){
  const a = ACTIVITIES.find(x=>x.id===activityId); if(!a) return;
  await saveActivityApi(activityToSaveBody(a, { formId: formId||'' }));
  await loadActivities();
}
async function unlinkFormFromActivity(){
  const d = state.fieldBuilderDraft; if(!d || !d.ctx) return;
  const a = ACTIVITIES.find(x=>x.id===d.ctx.activityId);
  if(!confirm(`فرم از «${a? a.title : ''}» جدا شود؟`)) return;
  try{ await setActivityForm(d.ctx.activityId, ''); closeFieldBuilder(); showToast('جدا شد'); }catch(e){ alert(e.message||'خطا'); }
}
async function deleteCustomForm(id){
  const f = CUSTOM_FORMS.find(x=>x.id===String(id)); if(!f) return;
  if(!confirm(`فرم «${f.title}» حذف شود؟`)) return;
  try{ await api('custom_forms_delete', {method:'POST', body:{id}}); closeFieldBuilder(); await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* فرم «فرم»: فرم فعالیت → سازندهٔ فیلدها ؛ فرم نرم‌افزار → پروتکل و چک‌لیست متصل */
function openFormEntity(key){
  if(String(key).startsWith('act:')) return openFormFieldsFromTab(+String(key).slice(4));
  if(String(key).startsWith('cf:')) return openCustomFormBuilder(String(key).slice(3));
  if(formByKey(key)) return openAppFormBuilder(key);
  state.formEntityKey = key; render();
}
function closeFormEntity(){ state.formEntityKey = null; render(); }
function formEntityHtml(){
  const key = state.formEntityKey; if(!key) return '';
  const f = formByKey(key); if(!f){ state.formEntityKey = null; return ''; }
  const row = kind=>{
    const x = kind==='protocol' ? formProtocols(key)[0] : formChecklists(key)[0];
    return `<div class="sf-link-row" onclick="openFormLinkFromEntity('${kind}')">
      <span class="sf-link-ico">${LINK_KIND[kind].icon()}</span>
      <span class="sf-link-lbl">${LINK_KIND[kind].label}</span>
      <span class="sf-link-val">${x? x.title : `<span style="color:var(--ink-faint)">— ندارد (کلیک برای ثبت یا انتخاب)</span>`}</span>
    </div>`;
  };
  return stdFormHtml({ entity:'فرم', isEdit:true, name:f.label, width:460, readOnly:true, onClose:'closeFormEntity', body:`
    <div class="tf-note" style="margin-top:0">بخش: ${f.section||'—'} — پروتکل متصل در سربرگ همین فرم در نرم‌افزار نمایش داده می‌شود. فیلدهای فرم‌های نرم‌افزار ثابت‌اند.</div>
    ${row('protocol')}` });
}
function openFormLinkFromEntity(kind){
  const t = {type:'form', key:state.formEntityKey};
  state.formEntityKey = null;
  if(kind==='protocol') openProtocolFor(t); else openChecklistFor(t);
}
function openFormFieldsFromTab(activityId){
  const a = ACTIVITIES.find(x=>x.id===activityId); if(!a) return;
  if(isMultiStageProcess(a)) openProcessAggregateView(a.id, 'fields'); else openFieldBuilder(a.id);
}
function openFormLinkModal(key){ openFormEntity(key); }

/* ---- فرم پروتکل (تنها فرم ثبت/ویرایش پروتکل) ---- */
function openProtocolBankModal(id, ctx){
  state.protocolBankModal = id ? String(id) : 'new';
  state.protocolBankCtx = ctx || null;
  const p = id ? protocolById(id) : null;
  state.protocolBankDraft = { title: p? p.title : (ctx? targetName(ctx) : ''), body: p? p.body : '' };
  sfForgetInputs('closeProtocolBankModal');
  state.smartTitleEdit = null;
  render();
}
function closeProtocolBankModal(){ state.protocolBankModal = null; state.protocolBankDraft = null; state.protocolBankCtx = null; render(); }
async function saveProtocolBankModal(){
  const title = document.getElementById('pb-title').value.trim();
  if(!title){ alert('عنوان پروتکل را وارد کنید.'); return; }
  const bodyEl = document.getElementById('pb-body');
  const body = bodyEl? bodyEl.innerHTML : '';
  const isEdit = state.protocolBankModal!=='new';
  const ctx = state.protocolBankCtx;
  try{
    const req = { title, body }; if(isEdit) req.id = state.protocolBankModal;
    const res = await saveProtocolApi(req);
    if(!isEdit && ctx && res && res.id) await setTargetLink(ctx, 'protocol', String(res.id));
    else await loadActivities();
    showToast(isEdit? 'پروتکل ذخیره شد' : 'پروتکل ثبت شد');
    if(res && res.id) openProtocolBankModal(String(res.id), ctx); else closeProtocolBankModal();
    return true;
  }catch(e){ alert(e.message||'خطا در ذخیره پروتکل'); }
}
async function deleteProtocolBankRow(id){
  const p = protocolById(id);
  if(!p) return;
  const nA = linkedActivitiesOf('protocol', id).length, nF = linkedFormsOf('protocol', id).filter(f=>f.kind==='app').length;
  if(nA || nF){ alert(`این پروتکل روی ${nA? fmtNum(nA)+' فعالیت' : ''}${nA&&nF?' و ':''}${nF? fmtNum(nF)+' فرم' : ''} استفاده شده است — ابتدا آن‌ها را جدا کنید.`); return; }
  if(!confirm(`پروتکل «${p.title}» حذف شود؟`)) return;
  try{ await deleteProtocolApi(id); if(state.protocolBankModal===String(id)) closeProtocolBankModal(); await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در حذف پروتکل'); }
}
function protocolBankModalHtml(){
  if(!state.protocolBankModal || !state.protocolBankDraft) return '';
  const isEdit = state.protocolBankModal!=='new';
  const d = state.protocolBankDraft;
  const ctx = state.protocolBankCtx;
  const nA = isEdit ? linkedActivitiesOf('protocol', state.protocolBankModal).length : 0;
  const nF = isEdit ? linkedFormsOf('protocol', state.protocolBankModal).length : 0;
  const tools = isEdit ? '' : `<input type="file" id="pb-docx-input" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style="display:none" onchange="handleProtocolDocx(this)"/>
        <button type="button" class="icon-only-btn" title="آپلود فایل Word — ساخت گروهی پروتکل‌ها" onclick="openProtocolImport()">${ICO.upload}</button>`;
  return stdFormHtml({ recordId: isEdit? state.protocolBankModal : null, entity:'پروتکل', isEdit, name: isEdit? (protocolById(state.protocolBankModal)||{}).title : '', width:640, tools, z:1100, stayOpen:true, formKey:'protocol',
    onSave:'saveProtocolBankModal()', onClose:'closeProtocolBankModal', onDelete: isEdit? `deleteProtocolBankRow('${state.protocolBankModal}')` : null, body:`
      ${nA+nF>1? `<div class="tf-note">این پروتکل در ${[nA? fmtNum(nA)+' فعالیت' : '', nF? fmtNum(nF)+' فرم' : ''].filter(Boolean).join(' و ')} استفاده شده — تغییر اینجا همه‌جا اعمال می‌شود.</div>` : ''}
      <div class="field"><label>عنوان پروتکل</label>${smartTitleHtml('protocol', 'pb-title', d.title||'')}</div>
      <div class="field"><label>متن پروتکل</label>
        ${richTextToolbarHtml()}
        <div id="pb-body" class="proto-ed" contenteditable="true" dir="rtl" style="min-height:220px;max-height:46vh">${d.body||''}</div>
      </div>` }) + protocolImportModalHtml();
}

/* ---- فرم چک‌لیست (تنها فرم ثبت/ویرایش چک‌لیست) ---- */
function openChecklistForm(id, ctx){
  const c = id ? checklistById(id) : null;
  state.checklistForm = { id: c? c.id : null, ctx: ctx||null, draft:{ title: c? c.title : (ctx? targetName(ctx) : ''), items: c? c.items.map(it=>({text:it.text||''})) : [] } };
  sfForgetInputs('closeChecklistForm');
  state.smartTitleEdit = null;
  render();
}
function closeChecklistForm(){ state.checklistForm = null; render(); }
function harvestChecklistDraft(){
  const f = state.checklistForm; if(!f) return;
  const t = document.getElementById('ck-title'); if(t) f.draft.title = t.value;
  f.draft.items.forEach((it,i)=>{ const el = document.getElementById('ck-item-'+i); if(el) it.text = el.value; });
}
function ckAddItem(){
  harvestChecklistDraft();
  const el = document.getElementById('ck-new'); const v = el? el.value.trim() : '';
  if(!v) return;
  state.checklistForm.draft.items.push({text:v}); render();
  setTimeout(()=>{ const n = document.getElementById('ck-new'); if(n){ n.value=''; n.focus(); } }, 30);
}
function ckRemoveItem(i){ harvestChecklistDraft(); state.checklistForm.draft.items.splice(i,1); render(); }
DND_HANDLERS.ck = (g, from, to)=>{ harvestChecklistDraft(); arrMove(state.checklistForm.draft.items, from, to); sfForgetInputs('closeChecklistForm'); render(); };
async function saveChecklistForm(){
  harvestChecklistDraft();
  const f = state.checklistForm; if(!f) return;
  const title = (f.draft.title||'').trim();
  if(!title){ alert('عنوان چک‌لیست را وارد کنید.'); return; }
  const pending = document.getElementById('ck-new'); if(pending && pending.value.trim()){ f.draft.items.push({text:pending.value.trim()}); pending.value = ''; }
  const items = f.draft.items.filter(it=>(it.text||'').trim()).map(it=>({text:it.text.trim()}));
  try{
    const res = await api('checklists_save', {method:'POST', body: Object.assign(f.id? {id:f.id} : {}, { title, items })});
    if(!f.id && f.ctx && res && res.id) await setTargetLink(f.ctx, 'checklist', String(res.id));
    else await loadActivities();
    showToast(f.id? 'چک‌لیست ذخیره شد' : 'چک‌لیست ثبت شد');
    if(res && res.id) openChecklistForm(String(res.id), f.ctx); else closeChecklistForm();
    return true;
  }catch(e){ alert(e.message||'خطا در ذخیرهٔ چک‌لیست'); }
}
async function deleteChecklist(id){
  const c = checklistById(id); if(!c) return;
  const nA = linkedActivitiesOf('checklist', id).length, nF = linkedFormsOf('checklist', id).filter(f=>f.kind==='app').length;
  if(nA || nF){ alert('این چک‌لیست روی فعالیت یا فرمی استفاده شده است — ابتدا آن‌ها را جدا کنید.'); return; }
  if(!confirm(`چک‌لیست «${c.title}» حذف شود؟`)) return;
  try{ await api('checklists_delete', {method:'POST', body:{id}}); state.checklistForm = null; await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function checklistFormHtml(){
  const f = state.checklistForm; if(!f) return '';
  const isEdit = !!f.id;
  const c = isEdit ? checklistById(f.id) : null;
  if(isEdit && !c){ state.checklistForm = null; return ''; }
  const items = f.draft.items;
  const arrow = up => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="${up?'6 15 12 9 18 15':'6 9 12 15 18 9'}"/></svg>`;
  const nA = isEdit ? linkedActivitiesOf('checklist', f.id).length : 0, nF = isEdit ? linkedFormsOf('checklist', f.id).length : 0;
  return stdFormHtml({ entity:'چک‌لیست', isEdit, name: c? c.title : '', width:520, z:1100, stayOpen:true,
    onSave:'saveChecklistForm()', onClose:'closeChecklistForm', onDelete: isEdit? `deleteChecklist('${f.id}')` : null, body:`
      ${nA+nF>1? `<div class="tf-note">این چک‌لیست در ${[nA? fmtNum(nA)+' فعالیت' : '', nF? fmtNum(nF)+' فرم' : ''].filter(Boolean).join(' و ')} استفاده شده — تغییر اینجا همه‌جا اعمال می‌شود.</div>` : ''}
      <div class="field"><label>عنوان چک‌لیست</label>${smartTitleHtml('checklist', 'ck-title', f.draft.title||'')}</div>
      <div class="field"><label>موارد</label>
        <div class="ck-items">${items.map((it,i)=>`<div class="ck-item" ${dndRow('ck', i)}>
          ${dndGrip('ck', i)}
          <input id="ck-item-${i}" value="${(it.text||'').replace(/"/g,'&quot;')}"/>
          <button type="button" class="icon-only-btn" title="حذف مورد" onclick="ckRemoveItem(${i})">${ICO.trash}</button>
        </div>`).join('') || '<div style="color:var(--ink-faint);font-size:12.5px;padding:2px 0 8px">هنوز موردی اضافه نشده</div>'}</div>
        <div class="ck-add"><input id="ck-new" placeholder="مورد جدید…" onkeydown="if(event.key==='Enter'){event.preventDefault();ckAddItem();}"/><button type="button" class="btn secondary" onclick="ckAddItem()">افزودن</button></div>
      </div>` });
}
/* ---- ورود گروهی پروتکل از Word: هر «عنوان ۱» (Heading 1) = عنوان یک پروتکل، متن زیرش = متن همان پروتکل ---- */
function openProtocolImport(){ const el = document.getElementById('pb-docx-input'); if(el) el.click(); }
async function handleProtocolDocx(input){
  const file = input.files && input.files[0];
  input.value = '';
  if(!file) return;
  if(!/\.docx$/i.test(file.name)){ alert('فقط فایل Word با پسوند .docx پذیرفته می‌شود.'); return; }
  if(typeof mammoth==='undefined'){ alert('کتابخانهٔ خواندن فایل Word بارگذاری نشد — اتصال اینترنت را بررسی کنید.'); return; }
  try{
    const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, {
      styleMap: ["p[style-name='عنوان 1'] => h1:fresh", "p[style-name='عنوان ۱'] => h1:fresh", "p[style-name='Title'] => h1:fresh"],
    });
    const items = splitProtocolsFromHtml(res.value);
    if(!items.length){ alert('هیچ خطی با سبک «عنوان ۱» (Heading 1) در فایل پیدا نشد — راهنمای فرم (آیکون پروتکل) را ببینید.'); if(formProtocols('protocol').length) openFormGuide('protocol'); return; }
    const existing = new Set(PROTOCOLS.map(p=>p.title.trim()));
    state.protocolImport = { fileName:file.name, items: items.map(x=>({ ...x, dup: existing.has(x.title), on:true })) };
    render();
  }catch(e){ alert('خطا در خواندن فایل Word — مطمئن شوید فایل .docx سالم است.'); }
}
function splitProtocolsFromHtml(html){
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const out = []; let cur = null;
  Array.from(doc.body.firstChild.childNodes).forEach(n=>{
    if(n.nodeType===1 && n.tagName==='H1'){
      const title = n.textContent.replace(/\s+/g,' ').trim();
      cur = title ? { title, parts:[] } : null;
      if(cur) out.push(cur);
      return;
    }
    if(!cur) return;
    if(n.nodeType===1) cur.parts.push(n.outerHTML);
    else if(n.nodeType===3 && n.textContent.trim()) cur.parts.push(`<p>${n.textContent}</p>`);
  });
  return out.map(x=>({ title:x.title.slice(0,250), body:x.parts.join('').replace(/^(<p><\/p>)+|(<p><\/p>)+$/g,'') }));
}
function toggleProtocolImportItem(i){ const it = state.protocolImport && state.protocolImport.items[i]; if(it){ it.on = !it.on; render(); } }
function toggleProtocolImportAll(){ const im = state.protocolImport; if(!im) return; const all = im.items.every(x=>x.on); im.items.forEach(x=>x.on = !all); render(); }
function closeProtocolImport(){ state.protocolImport = null; render(); }
async function saveProtocolImport(){
  const im = state.protocolImport; if(!im || im.saving) return;
  const list = im.items.filter(x=>x.on);
  if(!list.length){ alert('هیچ پروتکلی انتخاب نشده.'); return; }
  im.saving = true; im.done = 0; render();
  try{
    for(const it of list){ await saveProtocolApi({ title:it.title, body:it.body }); im.done++; render(); }
    showToast(`${fmtNum(list.length)} پروتکل جدید ذخیره شد`);
    state.protocolImport = null; state.protocolBankModal = null; state.protocolBankDraft = null;
    await loadActivities();
    render();
  }catch(e){ im.saving = false; alert((e.message||'خطا در ذخیره') + ` — ${fmtNum(im.done)} پروتکل ذخیره شد.`); await loadActivities(); render(); }
}
function protocolImportModalHtml(){
  const im = state.protocolImport;
  if(!im) return '';
  const n = im.items.filter(x=>x.on).length;
  const allOn = im.items.every(x=>x.on);
  return stdFormHtml({ entity:'پروتکل‌های پیدا‌شده در فایل', isEdit:true, name:'', width:600, z:1100, onSave:`saveProtocolImport()`, saveLabel:im.saving? `در حال ذخیره… ${fmtNum(im.done||0)}/${fmtNum(n)}` : `ذخیرهٔ ${fmtNum(n)} پروتکل`, onClose:'closeProtocolImport', readOnly:(im.saving||!n), body:`
      <div class="tf-note">${fmtNum(im.items.length)} پروتکل در «${im.fileName}» پیدا شد. هرکدام به‌صورت یک پروتکل جدید ذخیره می‌شود.</div>
      <div class="fm-row fm-all" onclick="toggleProtocolImportAll()">${checkDotHtml(allOn,18)}<span>همه</span></div>
      <div style="max-height:46vh;overflow-y:auto">
        ${im.items.map((it,i)=>{ const txt = it.body.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
          return `<div class="pi-item" onclick="toggleProtocolImportItem(${i})">
            ${checkDotHtml(it.on,18)}
            <div style="flex:1;min-width:0">
              <div style="font-weight:800;font-size:13px;display:flex;align-items:center;gap:6px">${it.title}${it.dup? `<span class="pi-dup">هم‌نام با پروتکل موجود</span>` : ''}</div>
              <div class="pi-snip">${txt ? txt.slice(0,140) : '<span style="color:var(--red)">بدون متن</span>'}</div>
            </div>
          </div>`; }).join('')}
      </div>` });
}
function pageActivitiesTab(){
  const f = state.actFilters;
  const deptTab = state.actDeptTab || 'all';
  const list = ACTIVITIES.filter(a=>!a.parentId).filter(a=>{
    if(deptTab!=='all' && a.department!==deptTab) return false;
    if(f.owner && a.ownerRoleId!==f.owner) return false;
    return true;
  });
  const q = x => String(x||'').replace(/"/g,'&quot;');
  const gripSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>';
  const ib = 'width:28px;height:24px';
  const cols = [
    { id:'title', label:'فعالیت', align:'right', menuLabel:'فعالیت',
      sort:a=>a.title, filter:true, text:a=>a.title,
      cell:(a,isChild)=> isChild
        ? `<span style="display:inline-flex;align-items:center;gap:10px"><span onpointerdown="actStepPointerDown(event, ${a.id})" onclick="event.stopPropagation()" style="touch-action:none;cursor:grab;color:#C9C9C4;display:inline-flex" title="جابه‌جایی">${gripSvg}</span><span style="color:var(--ink-faint)">•</span><span style="font-weight:600">${a.title}</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:12px"><span ${sortedSteps(a.id).length || a.runMode==='staged' ? `onclick="event.stopPropagation();toggleActRowExpand(${a.id})" title="${state.actExpandedId===a.id?'بستن مراحل':'نمایش مراحل'}"` : ''} style="font-size:15px;color:var(--ink-faint);width:14px;text-align:center;cursor:pointer">${sortedSteps(a.id).length || a.runMode==='staged' ? (state.actExpandedId===a.id?'−':'+') : ''}</span><span style="font-weight:800;font-size:13px">${a.title}</span></span>` },
    { id:'owner', label:'مسئول', width:130, sort:a=>activityOwnerLabel(a), cell:a=>activityOwnerLabel(a)||'—' },
    { id:'schedule', label:'زمان اجرا', width:150, sort:a=>activityScheduleLabel(a), cell:a=>activityScheduleLabel(a) },
    { id:'protocol', label:'پروتکل', width:64, cell:a=> isMultiStageProcess(a)
        ? linkIconHtml('protocol', sortedSteps(a.id).some(st=>st.protocolId), `openProcessAggregateView(${a.id},'protocol')`, 'پروتکل مراحل')
        : linkIconHtml('protocol', !!(a.protocolId || a.protocol), a.protocolId || !a.protocol ? `openProtocolFor({type:'activity', id:${a.id}})` : `openProtocolEditor(${a.id})`) },
    { id:'form', label:'فرم', width:60, cell:a=>`<button class="icon-only-btn link-ico ${hasFormFields(a)?'on':'off'}" title="فرم فعالیت" onclick="event.stopPropagation();${isMultiStageProcess(a)?`openProcessAggregateView(${a.id},'fields')`:`openFieldBuilder(${a.id})`}">${ICO.form}</button>` },
    { id:'checklist', label:'چک‌لیست', width:70, cell:a=> isMultiStageProcess(a)
        ? linkIconHtml('checklist', sortedSteps(a.id).some(st=>checklistItems(st).length), `openProcessAggregateView(${a.id},'checklist')`, 'چک‌لیست مراحل')
        : linkIconHtml('checklist', !!checklistItems(a).length, `openChecklistFor({type:'activity', id:${a.id}})`) },
    { id:'history', label:'سوابق', width:64, cell:(a,isChild)=> isChild ? '' : (()=>{ const n = ACTIVITY_LOGS.filter(l=>l.activityId===a.id && l.result).length; return `<button class="icon-only-btn" style="width:auto;min-width:28px;height:24px;padding:0 6px;gap:4px;${n?'':'color:var(--ink-faint)'}" title="سوابق اجرا" onclick="event.stopPropagation();openActHistory(${a.id})">${ICO.clock}${n?`<span class="num" style="font-size:10.5px">${fmtNum(n)}</span>`:''}</button>`; })() },
    { id:'kpi', defaultHidden:true, label:'KPI', width:80, cell:a=>a.kpi||'—' },
    { id:'purpose', defaultHidden:true, label:'خروجی', width:110, ellipsis:true, text:a=>a.purpose||'', cell:a=>a.purpose||'—' },
  ];
  const runHistoryHtml = (processId) => {
    const logs = ACTIVITY_LOGS.filter(l=>l.activityId===processId && l.result).sort((x,y)=>y.id-x.id);
    if(!logs.length) return '';
    return `<div style="font-size:11px;font-weight:800;color:var(--ink-faint);margin-bottom:6px">سوابق اجرا</div>
      ${logs.map(l=>{
        let data={}; try{ data=JSON.parse(l.result||'{}'); }catch(e){}
        if(Array.isArray(data)) data = {status:'done', steps:data};
        const steps = Array.isArray(data.steps)? data.steps : [];
        const done = computeRunDoneCount(steps);
        const statusBadge = statusBadge3(data.status);
        const [ly,lm,ld] = (l.date||'').split('-');
        return `<div class="rowlink" style="display:flex;align-items:center;gap:10px;padding:6px 4px;font-size:12px;cursor:pointer" onclick="state.actHistoryId=null;openActivityRunLog(${l.id})">
          <div class="num" style="white-space:nowrap;color:var(--ink-soft)">${ld?fmtDate(ld,lm,ly):l.date}</div>
          <div style="flex:1;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${runLogTitle(l)}</div>
          <div>${statusBadge}</div>
          <div class="num" style="color:var(--ink-faint)">${fmtNum(done)} / ${fmtNum(steps.length)}</div>
        </div>`;
      }).join('')}`;
  };
  const expandHtml = a => {
    if(state.actExpandedId!==a.id) return '';
    const noSteps = !sortedSteps(a.id).length;
    return (noSteps && a.runMode==='staged') ? `<div class="dt-expand-pad"><button class="btn small" style="background:#000" onclick="event.stopPropagation();openActivityModal(${a.id})">+ افزودن مرحله</button></div>` : '';
  };
  return pageShell({ title:'فرایندها', tools:`
    ${pgSelectHtml('actDept', [['all','همهٔ واحدها'], ...DEPARTMENTS.map(d=>[d,d])], deptTab, "changeActDeptTab('%V%')")}
    ${pgSelectHtml('actOwner', [['','همه مسئول‌ها'], ...ROLES.map(r=>[r.id,r.name])], f.owner||'', "changeActFilter('owner','%V%')")}
    ${dtSearchBoxHtml('activities', cols)}
    <button class="btn" onclick="openActivityModal()">+ افزودن</button>`, body:`
  ${dentikTable('activities', {
    cols, list, paging:false, parentRows:true, actionsWidth:64, emptyText:'فرایندی یافت نشد', expandHtml,
    rowClick: a=>`editActivity(${a.id})`,
    children: a=> state.actExpandedId===a.id ? sortedSteps(a.id).map(st=>({ row:st, cls:'dt-click', attrs:`data-act-step-id="${st.id}" onclick="editActivity(${st.id})"`,
        style: actStepDragId===st.id ? 'transform:scale(1.015) translateY(-2px);box-shadow:0 8px 18px rgba(0,0,0,.16);position:relative;z-index:10;transition:transform .12s,box-shadow .12s' : 'transition:transform .12s,box-shadow .12s' })) : [],
    rowActions: (a,isChild)=> isChild
      ? `<td class="dt-actions" style="white-space:nowrap" onclick="event.stopPropagation()">${(ACTIVITIES.find(x=>x.id===a.parentId)||{}).runMode==='staged'? `<button class="icon-only-btn" style="width:22px;height:20px;background:#000;color:#fff;border-color:#000" title="افزودن فعالیت" onclick="openActivityModal(${a.parentId}, ${a.id})">${ICO.plus||'+'}</button>` : ''}</td>`
      : `<td class="dt-actions" style="white-space:nowrap"><button class="icon-only-btn" title="اجرای فرایند" style="width:26px;height:22px;border-radius:50%;background:#111;color:#fff" onclick="event.stopPropagation();startActivityRun(${a.id}, null, true)">${ICO.play}</button></td>`,
  })}
  ${checklistEditorModalHtml()}
  ${activityRunModalHtml()}
  ${fieldBuilderModalHtml()}
  ${actHistoryModalHtml(runHistoryHtml)}
  ${processAggregateViewModalHtml()}
  ` });
}
function openActHistory(id){ state.actHistoryId = id; render(); }
function closeActHistory(){ state.actHistoryId = null; render(); }
function actHistoryModalHtml(runHistoryHtml){
  if(!state.actHistoryId) return '';
  const a = ACTIVITIES.find(x=>x.id===state.actHistoryId);
  if(!a) return '';
  return stdFormHtml({ entity:'سوابق اجرا', isEdit:true, name:a.title, width:440, readOnly:true, onClose:'closeActHistory', body:`
    <div style="max-height:56vh;overflow-y:auto;margin-top:8px">${runHistoryHtml(a.id) || '<div style="color:var(--ink-faint);font-size:13px;padding:14px 0">هنوز اجرایی ثبت نشده</div>'}</div>` });
}
function changeActDeptTab(d){ state.actDeptTab = d; render(); }
function sortedSteps(parentId){
  return ACTIVITIES.filter(a=>a.parentId===parentId).sort((a,b)=>{
    const ao=a.stepOrder, bo=b.stepOrder;
    if(ao==null && bo==null) return a.id-b.id;
    if(ao==null) return 1;
    if(bo==null) return -1;
    return ao-bo;
  });
}
async function moveActStepUp(stepId){
  const s = ACTIVITIES.find(x=>x.id===stepId); if(!s) return;
  const siblings = sortedSteps(s.parentId);
  siblings.forEach((sib,idx)=>{ sib.stepOrder = idx+1; });
  const idx = siblings.findIndex(x=>x.id===stepId);
  if(idx>0){ const tmp=siblings[idx].stepOrder; siblings[idx].stepOrder=siblings[idx-1].stepOrder; siblings[idx-1].stepOrder=tmp; }
  try{ await Promise.all(siblings.map(saveActStepOrder)); await loadActivities(); render(); }
  catch(e){ showToast('خطا در جابه‌جایی'); }
}
async function moveActStepDown(stepId){
  const s = ACTIVITIES.find(x=>x.id===stepId); if(!s) return;
  const siblings = sortedSteps(s.parentId);
  siblings.forEach((sib,idx)=>{ sib.stepOrder = idx+1; });
  const idx = siblings.findIndex(x=>x.id===stepId);
  if(idx>=0 && idx<siblings.length-1){ const tmp=siblings[idx].stepOrder; siblings[idx].stepOrder=siblings[idx+1].stepOrder; siblings[idx+1].stepOrder=tmp; }
  try{ await Promise.all(siblings.map(saveActStepOrder)); await loadActivities(); render(); }
  catch(e){ showToast('خطا در جابه‌جایی'); }
}
function activityToSaveBody(a, overrides){
  return Object.assign({
    id:a.id, parentId:a.parentId, type:a.type, runMode:a.runMode||'staged', execMode:a.execMode||'parallel', department:a.department, title:a.title, purpose:a.purpose, protocol:a.protocol, protocolId:a.protocolId||'',
    scheduleType:a.scheduleType, schYear:a.schYear, schMonth:a.schMonth, schDay:a.schDay, weekday:a.weekday, monthDay:a.monthDay,
    timeFrom:a.timeFrom, timeTo:a.timeTo, processStartCondition:a.processStartCondition, stepOrder:a.stepOrder,
    ownerRoleId:a.ownerRoleId, kpi:a.kpi, active:a.active, checklist:a.checklist, formFields:a.formFields, checklistId:a.checklistId||'', formId:a.formId||'',
  }, overrides||{});
}
function saveActStepOrder(a){ return saveActivityApi(activityToSaveBody(a)); }
function checklistItems(a){
  const c = a && a.checklistId ? checklistById(a.checklistId) : null;
  if(c) return c.items;
  try{ const v = JSON.parse(a.checklist||'[]'); return Array.isArray(v)? v : []; }catch(e){ return []; }
}
function hasChecklist(a){ return docSections(a).items.some(s=>checklistItems(s).length>0); }
function hasFormFields(a){ return docSections(a).items.some(s=>activityFormFields(s).length>0); }
function openChecklistEditor(activityId){ state.checklistEditorId = activityId; render(); }
function closeChecklistEditor(){ state.checklistEditorId = null; render(); }
function checklistEditorModalHtml(){
  if(!state.checklistEditorId) return '';
  const a = ACTIVITIES.find(x=>x.id===state.checklistEditorId);
  if(!a) return '';
  const {titled, items:secs} = docSections(a);
  return stdFormHtml({ entity:'چک‌لیست', isEdit:true, name:'', width:580, readOnly:true, onClose:'closeChecklistEditor', body:`<div class="tf-note">${a.title}</div>
      <div style="max-height:58vh;overflow-y:auto">
      ${secs.map((s,sIdx)=>{
        const items = checklistItems(s);
        return `${titled?docHead(!s.parentId, s.title, sIdx):''}
        <div style="display:flex;flex-direction:column;margin-bottom:10px">
          ${items.map((it,idx)=>`<div class="tk-chk" style="padding:7px 2px">
            <button class="icon-only-btn" style="width:24px;height:26px" ${idx===0?'disabled':''} onclick="moveChecklistItem(${s.id},${idx},-1)"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 15 12 9 18 15"/></svg></button>
            <button class="icon-only-btn" style="width:24px;height:26px" ${idx===items.length-1?'disabled':''} onclick="moveChecklistItem(${s.id},${idx},1)"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></button>
            <input value="${(it.text||'').replace(/"/g,'&quot;')}" style="flex:1;font-size:13px;border:1px solid transparent;border-radius:6px;padding:5px 8px;font-family:inherit;background:transparent" onfocus="this.style.borderColor='var(--border-strong)'" onblur="this.style.borderColor='transparent';editChecklistItem(${s.id},${idx},this.value)"/>
            <button class="icon-only-btn" style="width:26px;height:26px" onclick="removeChecklistItem(${s.id},${idx})">${ICO.trash}</button>
          </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:6px 0">هنوز موردی اضافه نشده</div>`}
        </div>
        <div style="display:flex;gap:8px;margin-bottom:14px">
          <input id="checklist-new-${s.id}" placeholder="مورد جدید..." style="flex:1" onkeydown="if(event.key==='Enter'){event.preventDefault();addChecklistItem(${s.id});}"/>
          <button class="btn small" onclick="addChecklistItem(${s.id})">افزودن</button>
        </div>`;
      }).join('')}
      </div>` });
}
async function persistChecklist(a, items){
  a.checklist = JSON.stringify(items.map(it=>({text:it.text})));
  try{ await saveActivityApi(activityToSaveBody(a)); render(); }
  catch(e){ showToast('خطا در ذخیرهٔ چک‌لیست'); }
}
function addChecklistItem(sid){
  const input = document.getElementById('checklist-new-'+sid);
  const text = input.value.trim();
  if(!text) return;
  const a = ACTIVITIES.find(x=>x.id===sid);
  const items = checklistItems(a);
  items.push({text});
  persistChecklist(a, items);
}
function editChecklistItem(sid, idx, v){
  const a = ACTIVITIES.find(x=>x.id===sid); const items = checklistItems(a);
  v = v.trim();
  if(!v || !items[idx] || items[idx].text===v) return;
  items[idx].text = v; persistChecklist(a, items);
}
function moveChecklistItem(sid, idx, dir){
  const a = ACTIVITIES.find(x=>x.id===sid); const items = checklistItems(a); const k = idx+dir;
  if(k<0 || k>=items.length) return;
  const t = items[idx]; items[idx] = items[k]; items[k] = t; persistChecklist(a, items);
}
function removeChecklistItem(sid, idx){
  const a = ACTIVITIES.find(x=>x.id===sid);
  const items = checklistItems(a);
  items.splice(idx,1);
  persistChecklist(a, items);
}
const FIELD_TYPE_LABEL = {
  short_text:'متن کوتاه', long_text:'متن بلند', number:'عدد', money:'مبلغ', date:'تاریخ تک‌روزه', date_range:'تاریخ بازه‌ای',
  select:'انتخاب از لیست', boolean:'بله / خیر', checklist:'چک‌لیست', file:'فایل',
};
/* موجودیت‌های نرم‌افزار — منبع گزینه‌های فیلدهای select/checklist در فرم‌ساز.
   برای معرفی یک موجودیت جدید، فقط یک آبجکت به همین آرایه اضافه کن: {key, label, list:()=>آرایه, nameField}.
   list باید تابع باشد (نه رفرنس مستقیم به آرایه) چون بعضی آرایه‌ها بعد از لود از سرور دوباره assign می‌شوند. */
const ENTITY_REGISTRY = [
  { key:'customers', label:'مشتریان', list:()=>CUSTOMERS, nameField:'name' },
  { key:'products', label:'محصولات', list:()=>PRODUCTS, nameField:'name' },
  { key:'users', label:'کاربران', list:()=>APP_USERS, nameField:'fullName' },
  { key:'mktChannels', label:'کانال‌های بازاریابی', list:()=>MKT_CHANNELS, nameField:'name' },
  { key:'businessUnits', label:'واحدهای کسب‌وکار', list:()=>BUSINESS_UNITS, nameField:'name' },
  { key:'adTypes', label:'روش‌های تبلیغات', list:()=>AD_TYPES_LIST, nameField:'name' },
  { key:'objectives', label:'اهداف', list:()=>OKR_OBJECTIVES, nameField:'title' },
  { key:'keyResults', label:'نتایج کلیدی', list:()=>OKR_KRS, nameField:'title' },
  { key:'tasks', label:'تسک‌ها', list:()=>MEETING_ACTIONS, nameField:'title' },
  { key:'meetings', label:'جلسات', list:()=>MEETINGS, nameField:'title' },
  { key:'processes', label:'فرایندها', list:()=>ACTIVITIES.filter(a=>!a.parentId), nameField:'title' },
  { key:'ads', label:'تبلیغات', list:()=>MKT_ADS, nameField:'title' },
  { key:'sales', label:'فروش‌ها', list:()=>SALES, nameField:'customerName' },
  { key:'protocols', label:'پروتکل‌ها', list:()=>PROTOCOLS, nameField:'title' },
  { key:'campaigns', label:'کمپین‌ها', list:()=>campaignRunsList(), nameField:'name' },
];
function fieldOptionsOf(f){
  if(f.optionsSource){
    const e = ENTITY_REGISTRY.find(x=>x.key===f.optionsSource);
    if(e) return e.list().map(x=>String(x[e.nameField]||'')).filter(Boolean);
  }
  return f.options||[];
}
/* فیلدهای یک فعالیت = فیلدهای فرمِ متصل به آن (activities.form_id)؛ فیلدهای داخلی قدیمی فقط تا اجرای migration */
function activityFormFields(a){
  const cf = a && a.formId ? CUSTOM_FORMS.find(f=>f.id===String(a.formId)) : null;
  const mapT = f=> f.type==='customer' ? {...f, type:'select', optionsSource:'customers'} : f.type==='product' ? {...f, type:'select', optionsSource:'products'} : f;
  if(cf) return cf.fields.map(mapT);
  try{
    const v = JSON.parse(a.formFields||'[]');
    if(!Array.isArray(v)) return [];
    return v.map(f=>{
      if(f.type==='customer') return {...f, type:'select', optionsSource:'customers'};
      if(f.type==='product') return {...f, type:'select', optionsSource:'products'};
      return f;
    });
  }catch(e){ return []; }
}
function openFieldBuilder(activityId){
  const a = ACTIVITIES.find(x=>x.id===activityId);
  if(!a) return;
  if(!isMultiStageProcess(a)){
    const legacy = a.formId ? null : activityFormFields(a);
    return openCustomFormBuilder(a.formId || null, { activityId:a.id }, legacy && legacy.length ? { title:a.title, fields:legacy } : { title:a.title });
  }
  const {titled, items} = docSections(a);
  state.fieldBuilderId = activityId;
  state.fieldBuilderDraft = { titled, sections: items.map(s=>({
    id:s.id, title:s.title, isSelf:!s.parentId,
    fields: activityFormFields(s).map(f=>({
      id:f.id||('f'+Math.random().toString(36).slice(2,9)), label:f.label||'', type:f.type||'short_text',
      required:!!f.required, options:f.options||[], size:f.size==='half'?'half':'full',
      optionsSource:f.optionsSource||'', selectAll:!!f.selectAll, multi:!!f.multi,
    })),
  })) };
  render();
}
function closeFieldBuilder(){ state.fieldBuilderId=null; state.fieldBuilderDraft=null; render(); }
function harvestFieldBuilderDraft(){
  const d = state.fieldBuilderDraft;
  if(!d) return;
  const t = document.getElementById('cf-title'); if(t) d.formTitle = t.value;
  d.sections.forEach((sec,si)=>sec.fields.forEach((f,i)=>{
    const k = si+'-'+f.id;
    const labelEl = document.getElementById('ff-label-'+k);
    if(labelEl) f.label = labelEl.value;
    const reqEl = document.getElementById('ff-required-'+k);
    if(reqEl) f.required = reqEl.checked;
    if(f.type==='select' || f.type==='checklist'){
      const srcEl = document.getElementById('ff-src-'+k);
      if(srcEl) f.optionsSource = srcEl.value;
      if(!f.optionsSource){
        f.options = (f.options||[]).map((o,j)=>{ const el = document.getElementById(`ff-opt-${k}-${j}`); return el ? el.value : o; });
      }
    }
    if(f.type==='checklist' || f.type==='select'){
      const allEl = document.getElementById('ff-selall-'+k);
      if(allEl) f.selectAll = allEl.checked;
      const mEl = document.getElementById('ff-multi-'+k);
      if(mEl) f.multi = mEl.checked;
    }
  }));
}
function addFieldBuilderField(si){
  harvestFieldBuilderDraft();
  state.fieldBuilderDraft.sections[si].fields.push({ id:'f'+Math.random().toString(36).slice(2,9), label:'', type:'short_text', required:false, options:[], size:'full', optionsSource:'', selectAll:false });
  render();
}
function removeFieldBuilderField(si,i){
  harvestFieldBuilderDraft();
  state.fieldBuilderDraft.sections[si].fields.splice(i,1);
  render();
}
let fieldDragKey = null;
function fieldPointerDown(e, si, i){
  e.preventDefault();
  harvestFieldBuilderDraft();
  const f = state.fieldBuilderDraft.sections[si].fields[i];
  fieldDragKey = si+':'+f.id;
  document.body.style.userSelect = 'none';
  document.body.style.cursor = 'grabbing';
  document.addEventListener('pointermove', fieldPointerMove);
  document.addEventListener('pointerup', fieldPointerUp);
}
function fieldPointerMove(e){
  if(fieldDragKey===null) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if(!el) return;
  const row = el.closest('[data-field-key]');
  if(!row) return;
  const targetKey = row.getAttribute('data-field-key');
  if(targetKey===fieldDragKey) return;
  const [dragSi, dragId] = fieldDragKey.split(':');
  const [targetSi, targetId] = targetKey.split(':');
  if(dragSi!==targetSi) return;
  const arr = state.fieldBuilderDraft.sections[+dragSi].fields;
  const fromIdx = arr.findIndex(f=>f.id===dragId);
  const toIdx = arr.findIndex(f=>f.id===targetId);
  if(fromIdx<0||toIdx<0) return;
  const [moved] = arr.splice(fromIdx,1);
  arr.splice(toIdx,0,moved);
  render();
}
function fieldPointerUp(){
  document.removeEventListener('pointermove', fieldPointerMove);
  document.removeEventListener('pointerup', fieldPointerUp);
  document.body.style.userSelect = '';
  document.body.style.cursor = '';
  fieldDragKey = null;
  render();
}
function addFieldOption(si,i){ harvestFieldBuilderDraft(); const f = state.fieldBuilderDraft.sections[si].fields[i]; f.options = f.options||[]; f.options.push(''); render(); }
function removeFieldOption(si,i,j){ harvestFieldBuilderDraft(); state.fieldBuilderDraft.sections[si].fields[i].options.splice(j,1); render(); }
DND_HANDLERS.fo = (g, from, to)=>{ const [, si, i] = g.split(':').map(Number); harvestFieldBuilderDraft(); arrMove(state.fieldBuilderDraft.sections[si].fields[i].options, from, to); sfForgetInputs('closeFieldBuilder'); render(); };
function changeFieldBuilderType(si,i,type){
  harvestFieldBuilderDraft();
  state.fieldBuilderDraft.sections[si].fields[i].type = type;
  render();
}
function changeFieldOptionsSource(si,i,source){
  harvestFieldBuilderDraft();
  state.fieldBuilderDraft.sections[si].fields[i].optionsSource = source;
  render();
}
async function saveFieldBuilder(){
  harvestFieldBuilderDraft();
  const d = state.fieldBuilderDraft;
  if(d.appKey){
    const fields = d.sections[0].fields.filter(f=>f.label.trim()).map(f=>({...f, options:(f.options||[]).map(x=>x.trim()).filter(Boolean)}));
    try{ await api('app_form_fields_save', {method:'POST', body:{ formKey:d.appKey, fields }}); await loadActivities(); showToast('فیلدهای فرم ذخیره شد'); closeFieldBuilder(); }
    catch(e){ alert(e.message||'خطا در ذخیره'); }
    return;
  }
  if(d.custom){
    const title = (d.formTitle||'').trim();
    if(!title){ alert('عنوان فرم را وارد کنید.'); return; }
    const fields = d.sections[0].fields.filter(f=>f.label.trim()).map(f=>({...f, options:(f.options||[]).map(x=>x.trim()).filter(Boolean)}));
    try{
      const res = await api('custom_forms_save', {method:'POST', body: Object.assign(d.formId? {id:d.formId} : {}, { title, fields })});
      if(!d.formId && d.ctx && res && res.id) await setActivityForm(d.ctx.activityId, String(res.id));
      else await loadActivities();
      showToast(d.formId? 'فرم ذخیره شد' : 'فرم ثبت شد');
      if(res && res.id) openCustomFormBuilder(res.id, d.ctx); else closeFieldBuilder();
      return true;
    }catch(e){ alert(e.message||'خطا در ذخیرهٔ فرم'); return; }
  }
  try{
    for(const sec of d.sections){
      const a = ACTIVITIES.find(x=>x.id===sec.id);
      if(!a) continue;
      const fields = sec.fields.filter(f=>f.label.trim()).map(f=>({...f, options:(f.options||[]).map(x=>x.trim()).filter(Boolean)}));
      a.formFields = JSON.stringify(fields);
      await saveActivityApi(activityToSaveBody(a));
    }
    showToast('فرم ذخیره شد');
    closeFieldBuilder();
  }catch(e){ showToast('خطا در ذخیرهٔ فرم'); }
}
function fieldBuilderModalHtml(){
  if(!state.fieldBuilderId || !state.fieldBuilderDraft) return '';
  const d = state.fieldBuilderDraft;
  const a = (d.custom || d.appKey) ? { title:d.formTitle||'' } : ACTIVITIES.find(x=>x.id===state.fieldBuilderId);
  if(!a) return '';
  const optionsNeeded = (t) => t==='select' || t==='checklist';
  const inp = 'border:1px solid var(--border-strong);border-radius:var(--radius);padding:7px 9px;font-size:12.5px;font-family:inherit;background:var(--bg);color:var(--ink)';
  const arrow = (dirUp) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="${dirUp?'6 15 12 9 18 15':'6 9 12 15 18 9'}"/></svg>`;
  const fieldGripSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>';
  const head = `<div style="display:flex;align-items:center;gap:8px;padding:0 4px 6px;font-size:11px;font-weight:800;color:var(--ink-faint)">
    <div style="width:28px"></div>
    <div style="flex:2">برچسب</div>
    <div style="width:112px">نوع</div>
    <div style="width:50px;text-align:center">اجباری</div>
    <div style="width:28px"></div>
  </div>`;
  const secHtml = d.sections.map((sec,si)=>{
    const rows = sec.fields.map((f,i)=>{
      const k = si+'-'+f.id;
      const dragKey = si+':'+f.id;
      const dragging = fieldDragKey===dragKey;
      const liftStyle = dragging
        ? 'transform:scale(1.02) translateY(-2px);box-shadow:0 10px 26px rgba(0,0,0,.18);background:#fff;border-radius:10px;position:relative;z-index:20;transition:transform .12s ease,box-shadow .12s ease'
        : 'transition:transform .12s ease,box-shadow .12s ease';
      return `<div data-field-key="${dragKey}" style="${liftStyle}">
      <div style="display:flex;align-items:center;gap:8px;padding:6px 4px;border-bottom:1px solid var(--border)">
        <div onpointerdown="fieldPointerDown(event,${si},${i})" title="جابه‌جایی" style="width:28px;align-self:stretch;display:flex;align-items:center;justify-content:center;flex:none;touch-action:none;cursor:${dragging?'grabbing':'grab'};color:#C9C9C4">${fieldGripSvg}</div>
        <input id="ff-label-${k}" value="${(f.label||'').replace(/"/g,'&quot;')}" placeholder="مثلاً: تعداد موجودی بررسی‌شده" style="flex:2;min-width:0;${inp}"/>
        <select onchange="changeFieldBuilderType(${si},${i}, this.value)" style="width:112px;${inp}">
          ${Object.entries(FIELD_TYPE_LABEL).map(([kk,l])=>`<option value="${kk}" ${f.type===kk?'selected':''}>${l}</option>`).join('')}
        </select>
        <div style="width:50px;text-align:center"><input type="checkbox" id="ff-required-${k}" ${f.required?'checked':''} style="width:auto"/></div>
        <button class="icon-only-btn" style="width:28px;height:28px;flex:none" onclick="removeFieldBuilderField(${si},${i})">${ICO.trash}</button>
      </div>${optionsNeeded(f.type)? `<div style="padding:8px 4px 10px 4px;margin-right:38px;border-bottom:1px solid var(--border);background:#FBFBFA">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <span style="font-size:11px;color:var(--ink-faint);font-weight:700;flex:none">منبع گزینه‌ها</span>
          <select id="ff-src-${k}" onchange="changeFieldOptionsSource(${si},${i},this.value)" style="flex:1;min-width:0;${inp}">
            <option value="">گزینه‌های دلخواه</option>
            ${ENTITY_REGISTRY.map(e=>`<option value="${e.key}" ${f.optionsSource===e.key?'selected':''}>${e.label}</option>`).join('')}
          </select>
          <label style="display:flex;align-items:center;gap:5px;font-size:11.5px;color:var(--ink-soft);flex:none;white-space:nowrap" title="${f.type==='select'?'گزینهٔ «همه» بالای لیست می‌آید که با یک کلیک همهٔ گزینه‌ها را انتخاب می‌کند':'گزینهٔ «انتخاب همه» بالای چک‌لیست می‌آید'}"><input type="checkbox" id="ff-selall-${k}" ${f.selectAll?'checked':''} style="width:auto"/>امکان انتخاب همه</label>
          ${f.type==='select'? `<label style="display:flex;align-items:center;gap:5px;font-size:11.5px;color:var(--ink-soft);flex:none;white-space:nowrap" title="بیش از یک گزینه قابل انتخاب است"><input type="checkbox" id="ff-multi-${k}" ${f.multi?'checked':''} style="width:auto"/>چند انتخابی</label>` : ''}
        </div>
        ${f.optionsSource? `<div style="font-size:11.5px;color:var(--ink-faint)">گزینه‌ها به‌صورت خودکار از «${(ENTITY_REGISTRY.find(e=>e.key===f.optionsSource)||{}).label||''}» گرفته می‌شود.</div>` : `<div>
          ${(f.options||[]).map((o,j)=>`<div style="display:flex;align-items:center;gap:6px;padding:3px 0" ${dndRow(`fo:${si}:${i}`, j)}>
            ${dndGrip(`fo:${si}:${i}`, j)}
            <input id="ff-opt-${k}-${j}" value="${(o||'').replace(/"/g,'&quot;')}" placeholder="گزینه" style="flex:1;min-width:0;${inp}"/>
            <button class="icon-only-btn" style="width:24px;height:26px" onclick="removeFieldOption(${si},${i},${j})">${ICO.trash}</button>
          </div>`).join('')}
          <button type="button" class="btn small secondary" style="margin-top:4px" onclick="addFieldOption(${si},${i})">+ گزینه</button>
        </div>`}
      </div>` : ''}</div>`;
    }).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:8px 4px">هنوز فیلدی اضافه نشده</div>`;
    return `${d.titled?docHead(sec.isSelf, sec.title, si):''}
      ${sec.fields.length?head:''}${rows}
      <button class="btn small secondary" style="width:100%;margin:8px 0 16px" onclick="addFieldBuilderField(${si})">+ افزودن فیلد</button>`;
  }).join('');
  if(d.appKey){
    const af = formByKey(d.appKey) || { label:d.appKey };
    const fixed = (APP_FORM_FIXED[d.appKey]||[]).map(l=>`<div class="sf-list-row" style="cursor:default;font-weight:500;color:var(--ink-soft)">${l} <span style="color:var(--ink-faint);font-size:11px">— ثابت</span></div>`).join('');
    return stdFormHtml({ entity:'فرم', isEdit:true, name:af.label, width:880, noPrint:true, onSave:`saveFieldBuilder()`, onClose:'closeFieldBuilder',
      links: linkIconHtml('protocol', !!formProtocols(d.appKey).length, `closeFieldBuilder();openProtocolFor({type:'form', key:'${d.appKey}'})`),
      body:`<div class="field"><label>فیلدهای ثابت فرم (غیرقابل ویرایش)</label><div class="sf-list">${fixed || '<div style="color:var(--ink-faint);font-size:12.5px">—</div>'}</div></div>
        <div class="field"><label>فیلدهای اضافه</label><div class="de-hint" style="margin:0 0 6px">این فیلدها پایین همین فرم در نرم‌افزار نمایش داده می‌شوند (پس از ثبت هر رکورد، در حالت ویرایش).</div></div>${secHtml}` });
  }
  if(d.custom){
    const nAct = d.formId ? formActivities(d.formId).length : 0;
    return stdFormHtml({ entity:'فرم', isEdit:!!d.formId, name:d.formTitle, width:880, stayOpen:true, noPrint:true,
      onSave:`saveFieldBuilder()`, onClose:'closeFieldBuilder', onDelete: d.formId? `deleteCustomForm('${d.formId}')` : null,
      links: d.formId? linkIconHtml('protocol', !!formProtocols('cf:'+d.formId).length, `closeFieldBuilder();openProtocolFor({type:'form', key:'cf:${d.formId}'})`) : '',
      body:`${nAct>1? `<div class="tf-note">این فرم در ${fmtNum(nAct)} فعالیت استفاده شده — تغییر اینجا همه‌جا اعمال می‌شود.</div>` : ''}
        <div class="field"><label>عنوان فرم</label>${smartTitleHtml('form', 'cf-title', d.formTitle||'')}</div>
        <div class="field"><label>فیلدها</label></div>${secHtml}` });
  }
  return stdFormHtml({ entity:'فرم فعالیت', isEdit:true, name:a.title, width:880, onSave:`saveFieldBuilder()`, onClose:'closeFieldBuilder', body:`
      <div style="max-height:60vh;overflow-y:auto">${secHtml}</div>` });
}
function openActivityModal(parentId, afterStepId){
  state.activityModal = 'new'; state.activityParentId = parentId || null; state.activityInsertAfterId = afterStepId || null;
  state.acTimingMode = 'process';
  state.acStageMode = 'unified';
  render();
}
function editActivity(id){
  state.activityModal = id; state.activityParentId = null;
  const a = ACTIVITIES.find(x=>x.id===id);
  state.acTimingMode = (a && a.scheduleType) ? 'date' : 'process';
  state.acStageMode = (a && a.runMode==='staged') ? 'staged' : 'unified';
  render();
}
function closeActivityModal(){
  state.activityModal = null; state.activityParentId = null; state.activityInsertAfterId = null; state.acTimingMode = null; state.acStageMode = null;
  resetScheduleField('ac-sched');
  render();
}
function setAcTimingMode(mode){ state.acTimingMode = mode; render(); }
function setAcStageMode(mode){ state.acStageMode = mode; render(); }
/* آیکون‌های پروتکل/چک‌لیست/فرم در سربرگ فرم فعالیت (فقط ویرایش) — همان فرم‌های استاندارد را باز می‌کنند */
function activityLinkToolsHtml(a){
  if(!a) return '';
  const multi = isMultiStageProcess(a);
  const go = fn => `closeActivityModal();${fn}`;
  return linkIconHtml('protocol', multi? sortedSteps(a.id).some(st=>st.protocolId) : !!(a.protocolId||a.protocol), go(multi? `openProcessAggregateView(${a.id},'protocol')` : `openProtocolFor({type:'activity', id:${a.id}})`))
    + linkIconHtml('checklist', multi? sortedSteps(a.id).some(st=>checklistItems(st).length) : !!checklistItems(a).length, go(multi? `openProcessAggregateView(${a.id},'checklist')` : `openChecklistFor({type:'activity', id:${a.id}})`))
    + `<button class="icon-only-btn link-ico ${hasFormFields(a)?'on':'off'}" title="فرم فعالیت" onclick="${go(multi? `openProcessAggregateView(${a.id},'fields')` : `openFieldBuilder(${a.id})`)}">${ICO.form}</button>`;
}
function processAddEditModalHtml(a, isEdit){
  const mode = state.acTimingMode || ((a && a.scheduleType) ? 'date' : 'process');
  return stdFormHtml({ entity:'فعالیت', isEdit:isEdit, name:a? a.title : '', width:480, links:activityLinkToolsHtml(a), onSave:`saveActivityModal()`, onClose:'closeActivityModal', onDelete:a? `deleteActivity(${a.id})` : null, body:`
      <div class="field"><label>عنوان</label><input id="ac-title" value="${a?a.title:''}" placeholder="مثلاً: خدمات"/></div>
      <div class="field"><label>واحد</label><select id="ac-dept">${DEPARTMENTS.map(d=>`<option ${a&&a.department===d?'selected':''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label>مسئول</label><select id="ac-owner-role">${APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${a&&a.ownerRoleId===u.id?'selected':''}>${u.fullName} (${(roleById(u.roleId)||{}).name||''})</option>`).join('')}</select></div>
      <div class="field">
        <label>زمان انجام</label>
        <div style="display:flex;gap:8px;margin-bottom:${mode==='date'?'10px':'0'}">
          <button type="button" class="chip-filter ${mode==='process'?'active':''}" onclick="setAcTimingMode('process')">بعد از فراخوانی</button>
          <button type="button" class="chip-filter ${mode==='date'?'active':''}" onclick="setAcTimingMode('date')">در تاریخ مشخص</button>
        </div>
        ${mode==='date'? scheduleFieldHtml('ac-sched', a) : ''}
      </div>
      <div class="field"><label>نوع</label><select id="ac-run-mode" onchange="setAcStageMode(this.value)">
        <option value="unified" ${(!a||a.runMode!=='staged')?'selected':''}>تک‌مرحله‌ای</option>
        <option value="staged" ${a&&a.runMode==='staged'?'selected':''}>چند‌مرحله‌ای</option>
      </select></div>` });
}
function activityModalHtml(){
  if(!state.activityModal) return '';
  const isEdit = state.activityModal!=='new';
  const a = isEdit ? ACTIVITIES.find(x=>x.id===state.activityModal) : null;
  if(isEdit && !a){ state.activityModal = null; return ''; }
  const isStep = isEdit ? !!a.parentId : !!state.activityParentId;
  if(!isStep) return processAddEditModalHtml(a, isEdit);
  const mode = state.acTimingMode || ((a && a.scheduleType) ? 'date' : 'process');
  return stdFormHtml({ entity:'مرحله', isEdit:isEdit, name:a? a.title : '', width:480, links:activityLinkToolsHtml(a), onSave:`saveActivityModal()`, onClose:'closeActivityModal', onDelete:a? `deleteActivity(${a.id})` : null, body:`
      <div class="field"><label>عنوان</label><input id="ac-title" value="${a?a.title:''}" placeholder="مثلاً: انتشار پست هفتگی اینستاگرام"/></div>
      <div class="field"><label>مسئول</label><select id="ac-owner-role">${APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${a&&a.ownerRoleId===u.id?'selected':''}>${u.fullName} (${(roleById(u.roleId)||{}).name||''})</option>`).join('')}</select></div>
      <div class="field">
        <label>زمان انجام</label>
        <div style="display:flex;gap:8px;margin-bottom:${mode==='date'?'10px':'0'}">
          <button type="button" class="chip-filter ${mode==='process'?'active':''}" onclick="setAcTimingMode('process')">بعد از فراخوانی</button>
          <button type="button" class="chip-filter ${mode==='date'?'active':''}" onclick="setAcTimingMode('date')">در تاریخ مشخص</button>
        </div>
        ${mode==='date'? scheduleFieldHtml('ac-sched', a) : ''}
      </div>` });
}
async function saveActivityModal(){
  const title = document.getElementById('ac-title').value.trim();
  if(!title){ alert('عنوان را وارد کنید.'); return; }
  const isEdit = state.activityModal!=='new';
  const existing = isEdit ? ACTIVITIES.find(x=>x.id===state.activityModal) : null;
  const parentId = isEdit ? (existing? existing.parentId : null) : state.activityParentId;
  const isStep = !!parentId;
  let body;
  if(isStep){
    const timingMode = state.acTimingMode || 'process';
    const sched = timingMode==='date' ? readScheduleField('ac-sched') : { scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', schTime:'' };
    body = {
      parentId, type:'activity', runMode: existing?existing.runMode:'staged',
      department: (ACTIVITIES.find(x=>x.id===parentId)||{}).department,
      title, purpose: existing?existing.purpose:'',
      protocol: existing ? existing.protocol : '', protocolId: existing ? existing.protocolId : '',
      checklist: existing ? existing.checklist : '',
      formFields: existing ? existing.formFields : '',
      scheduleType: sched.scheduleType, schYear: sched.schYear, schMonth: sched.schMonth, schDay: sched.schDay,
      weekday: sched.weekday, monthDay: sched.monthDay, processStartCondition:'',
      timeFrom: sched.schTime||'', timeTo:'',
      ownerRoleId: document.getElementById('ac-owner-role').value,
      kpi: existing?existing.kpi:'',
      active: true,
      stepOrder: existing? existing.stepOrder : (ACTIVITIES.filter(x=>x.parentId===Number(parentId)).length+1),
    };
  } else {
    const timingMode = state.acTimingMode || 'process';
    const sched = timingMode==='date' ? readScheduleField('ac-sched') : { scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', schTime:'' };
    const newRunMode = document.getElementById('ac-run-mode').value;
    const newExecMode = 'parallel';
    const convertingToMulti = newRunMode==='staged' && (!existing || existing.runMode!=='staged');
    const hasOwnContent = existing && ((existing.protocol&&existing.protocol.trim()) || existing.protocolId || activityFormFields(existing).length || checklistItems(existing).length);
    const hasExistingSteps = existing && sortedSteps(existing.id).length>0;
    var migrateStepBody = null;
    if(convertingToMulti && hasOwnContent && !hasExistingSteps){
      migrateStepBody = {
        parentId: existing.id, type:'activity', runMode:'staged', execMode:'parallel',
        department: document.getElementById('ac-dept').value,
        title: existing.title, purpose:'',
        protocol: existing.protocol||'', protocolId: existing.protocolId||'', checklist: existing.checklist||'', formFields: existing.formFields||'',
        scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', processStartCondition:'',
        timeFrom:'', timeTo:'',
        ownerRoleId: existing.ownerRoleId||'', kpi:'', active:true, stepOrder:1,
      };
    }
    body = {
      parentId: null, type:'process',
      runMode: newRunMode, execMode: newExecMode,
      department: document.getElementById('ac-dept').value,
      title, purpose: existing?existing.purpose:'',
      protocol: migrateStepBody ? '' : (existing ? existing.protocol : ''),
      protocolId: migrateStepBody ? '' : (existing ? existing.protocolId : ''),
      checklist: migrateStepBody ? '' : (existing ? existing.checklist : ''),
      formFields: migrateStepBody ? '' : (existing ? existing.formFields : ''),
      scheduleType: sched.scheduleType, schYear: sched.schYear, schMonth: sched.schMonth, schDay: sched.schDay,
      weekday: sched.weekday, monthDay: sched.monthDay, processStartCondition:'',
      timeFrom: sched.schTime||'', timeTo:'',
      ownerRoleId: document.getElementById('ac-owner-role').value,
      kpi: existing?existing.kpi:'',
      active: true,
      stepOrder: null,
    };
  }
  if(isEdit) body.id = state.activityModal;
  try{
    if(migrateStepBody) await saveActivityApi(migrateStepBody);
    const res = await saveActivityApi(body);
    showToast(isEdit? 'به‌روزرسانی شد' : 'اضافه شد');
    const insertAfterId = state.activityInsertAfterId;
    state.activityModal = null;
    state.activityParentId = null;
    state.acTimingMode = null;
    resetScheduleField('ac-sched');
    state.activityInsertAfterId = null;
    await loadActivities();
    /* فرایندی که تازه چندمرحله‌ای شده: ردیفش باز می‌شود تا «+ افزودن مرحله» دیده شود */
    if(body.type==='process' && body.runMode==='staged'){ const pid = isEdit ? body.id : (res && res.id); if(pid) state.actExpandedId = +pid; }
    if(!isEdit && parentId && insertAfterId && res && res.id){
      const siblings = sortedSteps(Number(parentId));
      const newStep = siblings.find(s=>s.id===res.id);
      const afterIdx = siblings.findIndex(s=>s.id===insertAfterId);
      if(newStep && afterIdx>=0){
        const reordered = siblings.filter(s=>s.id!==res.id);
        reordered.splice(afterIdx+1, 0, newStep);
        reordered.forEach((s,i)=>{ s.stepOrder = i+1; });
        await Promise.all(reordered.map(saveActStepOrder));
        await loadActivities();
      }
    }
    render();
  }catch(e){ alert(e.message || 'خطا در ذخیره'); }
}
function processHasActiveRun(id){
  return ACTIVITY_LOGS.some(l=>{
    if(l.activityId!==id) return false;
    let d = {}; try{ d = JSON.parse(l.result||'{}'); }catch(e){}
    return d.status==='in_progress';
  });
}
async function deleteActivity(id){
  const a = ACTIVITIES.find(x=>x.id===id);
  if(!a) return;
  if(processHasActiveRun(id)){ alert('این فرایند در حال اجراست و قابل حذف نیست — ابتدا اجرای آن را لغو کنید.'); return; }
  if(!confirm('«'+a.title+'» حذف شود؟')) return;
  try{ await deleteActivityApi(id); await loadActivities(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف فعالیت'); }
}

function setActivityReportsTab(t){ state.activityReportsTab = t; render(); }
function changeActivityReportsDept(sel){ state.activityReportsDept = sel.value; render(); }
function changeActivityReportsUser(sel){ state.activityReportsUser = sel.value; render(); }

function setCalScope(s){ state.calScope = s; render(); }
function changeCalYear(sel){ state.calYear = sel.value; render(); }
function changeCalMonth(sel){ state.calMonth = sel.value; render(); }
function openLogModal(activityId){ state.logModal = activityId; render(); }
function closeLogModal(){ state.logModal = null; render(); }
function logModalHtml(){
  if(!state.logModal) return '';
  const a = ACTIVITIES.find(x=>x.id===state.logModal);
  if(!a) return '';
  return stdFormHtml({ entity:'انجام', isEdit:false, name:'', onSave:`saveLogModal()`, onClose:'closeLogModal', body:`<div class="tf-note">${a.title}</div>
      <div class="field"><label>روز (${state.calMonth} ${state.calYear})</label><input id="lg-day" type="number" min="1" max="31" placeholder="مثلاً ۱۲"/></div>
      <div class="field"><label>یادداشت</label><textarea id="lg-note" placeholder="خلاصهٔ کاری که انجام شد"></textarea></div>
      <div class="field"><label>نتیجه (اختیاری)</label><textarea id="lg-result"></textarea></div>` });
}
async function saveLogModal(){
  const day = document.getElementById('lg-day').value.trim();
  if(!day){ alert('روز را وارد کنید.'); return; }
  const date = `${state.calYear}-${state.calMonth}-${faDigits(day)}`;
  const body = {
    activityId: state.logModal, date,
    note: document.getElementById('lg-note').value,
    result: document.getElementById('lg-result').value,
  };
  try{
    await logActivityApi(body);
    state.logModal = null;
    showToast('ثبت شد');
    ACTIVITY_LOGS = await loadActivityLogs();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت'); }
}


/* ======================= PAGE: REPORTS ======================= */

/* ======================= PAGE: MARKETING & SALES FUNNEL ======================= */
function renderFunnelDiagram(d, contextLabel){
  const convRate = rate(d.customers, d.leads);
  const avgBasket = d.customers>0 ? d.amount/d.customers : 0;
  return `
  <div class="funnel-scroll">
    <div class="funnel-canvas" style="height:500px;width:600px">
      <svg width="600" height="500" style="position:absolute;inset:0;z-index:1">
        <defs>
          <marker id="arrowhead2" markerWidth="9" markerHeight="9" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="var(--ink-faint)"/>
          </marker>
        </defs>
        <line x1="300" y1="110" x2="300" y2="190" stroke="var(--border-strong)" stroke-width="2" marker-end="url(#arrowhead2)"/>
        <line x1="300" y1="300" x2="300" y2="380" stroke="var(--border-strong)" stroke-width="2" marker-end="url(#arrowhead2)"/>
      </svg>
      <div class="funnel-box" style="left:130px;top:0;width:340px;z-index:2">
        <div class="fb-eyebrow">سطح ۱ · ورودی</div>
        <div class="fb-name">تعداد سرنخ (لید)</div>
        <div class="fb-io" style="justify-content:center">
          <div class="cell"><div class="n num" style="font-size:26px">${fmtNum(d.leads)}</div><div class="l">${contextLabel}</div></div>
        </div>
      </div>
      <div class="funnel-badge" style="left:400px;top:135px;z-index:3">${ICO.down}نرخ تبدیل: ${convRate}٪</div>

      <div class="funnel-box" style="left:130px;top:190px;width:340px;z-index:2">
        <div class="fb-eyebrow">سطح ۲ · مشتری</div>
        <div class="fb-name">تعداد مشتری (فروش)</div>
        <div class="fb-io" style="justify-content:center">
          <div class="cell"><div class="n num" style="font-size:26px">${fmtNum(d.customers)}</div><div class="l">${contextLabel}</div></div>
        </div>
      </div>
      <div class="funnel-badge" style="left:400px;top:325px;z-index:3">${ICO.down}میانگین سبد: ${d.customers>0? fmtNum(avgBasket) : '—'}</div>

      <div class="funnel-box dark" style="left:130px;top:380px;width:340px;z-index:2">
        <div class="fb-eyebrow">سطح ۳ · فروش نهایی</div>
        <div class="fb-name">مبلغ فروش</div>
        <div class="fb-io" style="justify-content:center">
          <div class="cell"><div class="n num" style="font-size:22px">${fmtNum(d.amount)}</div><div class="l">${contextLabel}</div></div>
        </div>
      </div>
    </div>
  </div>`;
}
function renderMonthlyRows(year){
  return MONTHS.map(m=>{
    const d = monthAgg(year, m);
    const r = rate(d.customers, d.leads);
    const avg = d.customers>0 ? d.amount/d.customers : 0;
    const cpl = d.leads>0 ? (d.adSpend||0)/d.leads : 0;
    const cac = d.customers>0 ? (d.adSpend||0)/d.customers : 0;
    const adRatio = d.amount>0 ? Math.round(((d.adSpend||0)/d.amount)*1000)/10 : 0;
    return `<tr>
      <td style="font-weight:700">${m}</td>
      <td class="num">${fmtNum(d.leads)}</td>
      <td class="num">${fmtPct(r)}</td>
      <td class="num">${fmtNum(d.customers)}</td>
      <td class="num">${d.customers>0?fmtNum(avg):'—'}</td>
      <td class="num">${fmtNum(d.amount)}</td>
      <td class="num">${fmtNum(d.adSpend||0)}</td>
      <td class="num">${d.leads>0?fmtNum(cpl):'—'}</td>
      <td class="num">${d.customers>0?fmtNum(cac):'—'}</td>
      <td class="num">${d.amount>0?fmtPct(adRatio):'—'}</td>
    </tr>`;
  }).join('');
}
function renderMonthlyFooterRow(year){
  const t = yearTotals(year);
  return `<tr>
    <td style="font-weight:800">جمع / میانگین</td>
    <td class="num" style="font-weight:800">${fmtNum(t.leads)}</td>
    <td class="num" style="font-weight:800">${fmtPct(avgMonthlyRate(year))}</td>
    <td class="num" style="font-weight:800">${fmtNum(t.customers)}</td>
    <td class="num" style="font-weight:800">${t.customers>0?fmtNum(t.amount/t.customers):'—'}</td>
    <td class="num" style="font-weight:800">${fmtNum(t.amount)}</td>
    <td class="num" style="font-weight:800">${fmtNum(t.adSpend)}</td>
    <td class="num" style="font-weight:800">${t.leads>0?fmtNum(t.adSpend/t.leads):'—'}</td>
    <td class="num" style="font-weight:800">${t.customers>0?fmtNum(t.adSpend/t.customers):'—'}</td>
    <td class="num" style="font-weight:800">${t.amount>0?fmtPct(Math.round((t.adSpend/t.amount)*1000)/10):'—'}</td>
  </tr>`;
}
function renderTrendChart(year){
  const vals = MONTHS.map(m=> monthAgg(year,m).amount);
  const max = Math.max(...vals, 1);
  return `<div style="display:flex;align-items:flex-end;gap:8px;height:160px;padding:10px 4px 0;">
    ${MONTHS.map((m,i)=>`<div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex:1">
      <div style="width:100%;max-width:34px;height:${Math.max(4, vals[i]/max*120)}px;background:#000;border-radius:3px 3px 0 0" title="${fmtNum(vals[i])}"></div>
      <div style="font-size:10.5px;color:#000;font-weight:700">${m.slice(0,3)}</div>
    </div>`).join('')}
  </div>`;
}
function setReportType(t){ state.reportType = t; generateReport(); }
function changeReportYearFrom(sel){ state.reportYearFrom = sel.value; generateReport(); }
function changeReportYearTo(sel){ state.reportYearTo = sel.value; generateReport(); }
function changeReportYear(sel){ state.reportYear = sel.value; generateReport(); }
function generateReport(){
  state.shownReport = state.reportType==='yearly'
    ? {type:'yearly', from:state.reportYearFrom, to:state.reportYearTo}
    : {type:'monthly', year:state.reportYear};
  render();
}
function renderYearCompareRows(years){
  return years.map(y=>{
    const t = yearTotals(y);
    const r = rate(t.customers, t.leads);
    const avg = t.customers>0 ? t.amount/t.customers : 0;
    const cpl = t.leads>0 ? t.adSpend/t.leads : 0;
    const cac = t.customers>0 ? t.adSpend/t.customers : 0;
    const adRatio = t.amount>0 ? Math.round((t.adSpend/t.amount)*1000)/10 : 0;
    return `<tr>
      <td style="font-weight:800">${y}</td>
      <td class="num">${fmtNum(t.leads)}</td>
      <td class="num">${fmtPct(r)}</td>
      <td class="num">${fmtNum(t.customers)}</td>
      <td class="num">${t.customers>0?fmtNum(avg):'—'}</td>
      <td class="num">${fmtNum(t.amount)}</td>
      <td class="num">${fmtNum(t.adSpend)}</td>
      <td class="num">${t.leads>0?fmtNum(cpl):'—'}</td>
      <td class="num">${t.customers>0?fmtNum(cac):'—'}</td>
      <td class="num">${t.amount>0?fmtPct(adRatio):'—'}</td>
    </tr>`;
  }).join('');
}
function renderYearCompareFooterRow(years){
  const agg = {leads:0,customers:0,amount:0,adSpend:0};
  years.forEach(y=>{ const t=yearTotals(y); agg.leads+=t.leads; agg.customers+=t.customers; agg.amount+=t.amount; agg.adSpend+=t.adSpend; });
  const r = rate(agg.customers, agg.leads);
  const avg = agg.customers>0 ? agg.amount/agg.customers : 0;
  const cpl = agg.leads>0 ? agg.adSpend/agg.leads : 0;
  const cac = agg.customers>0 ? agg.adSpend/agg.customers : 0;
  const adRatio = agg.amount>0 ? Math.round((agg.adSpend/agg.amount)*1000)/10 : 0;
  return `<tr>
    <td style="font-weight:800">جمع / میانگین</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.leads)}</td>
    <td class="num" style="font-weight:800">${fmtPct(r)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.customers)}</td>
    <td class="num" style="font-weight:800">${agg.customers>0?fmtNum(avg):'—'}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.amount)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.adSpend)}</td>
    <td class="num" style="font-weight:800">${agg.leads>0?fmtNum(cpl):'—'}</td>
    <td class="num" style="font-weight:800">${agg.customers>0?fmtNum(cac):'—'}</td>
    <td class="num" style="font-weight:800">${agg.amount>0?fmtPct(adRatio):'—'}</td>
  </tr>`;
}
function renderYearCompareChart(years, valuesFn, formatFn, title){
  const vals = years.map(valuesFn);
  const max = Math.max(...vals, 1);
  return `<div>
    <div class="section-label" style="margin-bottom:10px">${title}</div>
    <div style="display:flex;align-items:flex-end;gap:16px;height:150px;padding:6px 4px 0;">
      ${years.map((y,i)=>`<div style="display:flex;flex-direction:column;align-items:center;gap:7px;flex:1">
        <div class="num" style="font-size:11px;font-weight:800">${formatFn(vals[i])}</div>
        <div style="width:100%;max-width:46px;height:${Math.max(4, vals[i]/max*104)}px;background:#000;border-radius:3px 3px 0 0"></div>
        <div style="font-size:12px;color:#000;font-weight:700">${y}</div>
      </div>`).join('')}
    </div>
  </div>`;
}
function rangeTotals(years){
  const t = {leads:0, customers:0, amount:0, adSpend:0, visitors:0};
  years.forEach(y=>{ const yt=yearTotals(y); t.leads+=yt.leads; t.customers+=yt.customers; t.amount+=yt.amount; t.adSpend+=yt.adSpend; t.visitors+=yt.visitors; });
  return t;
}
function channelFillAttrs(idx){
  if(idx===0) return 'fill="#FBFBFA" stroke="#000" stroke-width="1"';
  if(idx===1) return 'fill="#fff" stroke="#000" stroke-width="1"';
  return 'fill="url(#hatch3)" stroke="#000" stroke-width="1"';
}
function channelSwatchHtml(idx){
  if(idx===0) return `<span style="width:12px;height:12px;background:#FBFBFA;border:1px solid #000;border-radius:2px;display:inline-block"></span>`;
  if(idx===1) return `<span style="width:12px;height:12px;background:#fff;border:1px solid #000;border-radius:2px;display:inline-block"></span>`;
  return `<span style="width:12px;height:12px;background:repeating-linear-gradient(45deg,#000,#000 2px,#fff 2px,#fff 4px);border:1px solid #000;border-radius:2px;display:inline-block"></span>`;
}
function renderChannelFunnel(chTotals){
  const stages = ['visitors','leads','salesCount'];
  const stageLabels = { visitors:'بازدیدکننده', leads:'لید', salesCount:'فروش' };
  const totals = stages.map(s=> CHANNELS.reduce((sum,ch)=> sum + chTotals[ch][s], 0));
  const maxTotal = Math.max(totals[0], 1);
  const W = 600, marginX = 60, maxW = W - marginX*2;
  const segH = 108, topY = 34;
  const widths = totals.map(t=> Math.max(maxW*0.16, (t/maxTotal)*maxW));
  const centerX = W/2;
  const lefts = widths.map(w=> centerX - w/2);
  const rights = widths.map(w=> centerX + w/2);
  const ys = stages.map((_,i)=> topY + i*segH);

  // one blended split across all stages -> straight vertical dividers instead of per-stage diagonals
  const channelSum = CHANNELS.map(ch=> stages.reduce((s,st)=> s+chTotals[ch][st], 0));
  const grandSum = channelSum.reduce((a,b)=>a+b,0) || 1;
  let cum = 0;
  const dividerX = [lefts[0]];
  channelSum.forEach(v=>{ cum += v/grandSum; dividerX.push(lefts[0] + cum*widths[0]); });
  const xAt = (stageIdx, k)=> Math.min(rights[stageIdx], Math.max(lefts[stageIdx], dividerX[k]));

  let shapes = `<defs><pattern id="hatch3" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#fff"/><line x1="0" y1="0" x2="0" y2="6" stroke="#000" stroke-width="2"/></pattern></defs>`;
  for(let i=0;i<stages.length-1;i++){
    CHANNELS.forEach((ch, ci)=>{
      const topL = xAt(i,ci), topR = xAt(i,ci+1);
      const botL = xAt(i+1,ci), botR = xAt(i+1,ci+1);
      const poly = `${topL},${ys[i]} ${topR},${ys[i]} ${botR},${ys[i+1]} ${botL},${ys[i+1]}`;
      shapes += `<polygon points="${poly}" ${channelFillAttrs(ci)}/>`;
    });
  }
  let outlinePts = [];
  for(let i=0;i<stages.length;i++) outlinePts.push(`${lefts[i]},${ys[i]}`);
  for(let i=stages.length-1;i>=0;i--) outlinePts.push(`${rights[i]},${ys[i]}`);
  shapes += `<polygon points="${outlinePts.join(' ')}" fill="none" stroke="#000" stroke-width="1.6"/>`;

  let labels = '';
  for(let i=0;i<stages.length;i++){
    labels += `<text x="${centerX}" y="${ys[i]-10}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#000">${stageLabels[stages[i]]} · ${fmtNum(totals[i])}</text>`;
  }
  for(let i=0;i<stages.length-1;i++){
    const convPct = totals[i]>0 ? Math.round((totals[i+1]/totals[i])*1000)/10 : 0;
    const midY = (ys[i]+ys[i+1])/2;
    const labelX = Math.max(rights[i], rights[i+1]) + 14;
    labels += `<text x="${labelX}" y="${midY+4}" text-anchor="start" font-size="11.5" font-weight="700" fill="#000">${fmtPct(convPct)}</text>`;
  }
  const totalH = ys[stages.length-1] + 30;
  const legend = CHANNELS.map((ch,ci)=> `<span style="display:flex;align-items:center;gap:6px">${channelSwatchHtml(ci)}${CHANNEL_LABEL[ch]}</span>`).join('');

  return `<div style="display:flex;gap:18px;margin-bottom:14px;font-size:12px;font-weight:700;flex-wrap:wrap">${legend}</div>
    <div style="overflow-x:auto">
      <svg width="${W}" height="${totalH}" viewBox="0 0 ${W} ${totalH}" style="display:block;margin:0 auto">
        ${shapes}
        ${labels}
      </svg>
    </div>`;
}
function renderChannelCompareRows(chTotals, overallAmount){
  return CHANNELS.map(ch=>{
    const t = chTotals[ch];
    const convRate = rate(t.leads, t.visitors);
    const cpl = t.leads>0 ? t.adSpend/t.leads : 0;
    const share = overallAmount>0 ? Math.round((t.salesAmount/overallAmount)*1000)/10 : 0;
    return `<tr>
      <td style="font-weight:800">${CHANNEL_LABEL[ch]}</td>
      <td class="num">${fmtNum(t.visitors)}</td>
      <td class="num">${fmtNum(t.leads)}</td>
      <td class="num">${fmtPct(convRate)}</td>
      <td class="num">${fmtNum(t.salesCount)}</td>
      <td class="num">${fmtNum(t.salesAmount)}</td>
      <td class="num">${fmtNum(t.adSpend)}</td>
      <td class="num">${t.leads>0?fmtNum(cpl):'—'}</td>
      <td class="num">${overallAmount>0?fmtPct(share):'—'}</td>
    </tr>`;
  }).join('');
}
function renderChannelMonthlyBreakdown(channel, year){
  const rows = MONTHS.map(m=>{
    const d = chanMonth(channel, year, m);
    const convRate = rate(d.leads, d.visitors);
    const cpl = d.leads>0 ? d.adSpend/d.leads : 0;
    return `<tr>
      <td style="font-weight:700">${m}</td>
      <td class="num">${fmtNum(d.visitors)}</td>
      <td class="num">${fmtNum(d.leads)}</td>
      <td class="num">${fmtPct(convRate)}</td>
      <td class="num">${fmtNum(d.salesCount)}</td>
      <td class="num">${fmtNum(d.salesAmount)}</td>
      <td class="num">${fmtNum(d.adSpend)}</td>
      <td class="num">${d.leads>0?fmtNum(cpl):'—'}</td>
    </tr>`;
  }).join('');
  const t = channelYearTotals(channel, year);
  const tConvRate = rate(t.leads, t.visitors);
  const tCpl = t.leads>0 ? t.adSpend/t.leads : 0;
  return `
  <div class="card card-pad" style="margin-top:16px">
    <div style="font-size:17px;font-weight:800;margin-bottom:14px">${CHANNEL_LABEL[channel]}</div>
    <div class="xlsx-wrap">
      <table class="xlsx">
        <thead><tr><th>ماه</th><th>بازدیدکننده</th><th>لید</th><th>نرخ تبدیل</th><th>مشتری</th><th>مبلغ فروش</th><th>هزینه تبلیغ</th><th>هزینه هر لید</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td style="font-weight:800">جمع سال</td>
          <td class="num" style="font-weight:800">${fmtNum(t.visitors)}</td>
          <td class="num" style="font-weight:800">${fmtNum(t.leads)}</td>
          <td class="num" style="font-weight:800">${fmtPct(tConvRate)}</td>
          <td class="num" style="font-weight:800">${fmtNum(t.salesCount)}</td>
          <td class="num" style="font-weight:800">${fmtNum(t.salesAmount)}</td>
          <td class="num" style="font-weight:800">${fmtNum(t.adSpend)}</td>
          <td class="num" style="font-weight:800">${t.leads>0?fmtNum(tCpl):'—'}</td>
        </tr></tfoot>
      </table>
    </div>
  </div>`;
}
function changeChCompareMonth(sel){ state.chCompareMonth = sel.value; render(); }
function setReportTab(tab){ state.reportTab = tab; render(); }
function renderAdsReportTable(year){
  const rows = MONTHS.map(m=>{
    const ads = adsMonthTotals(year, m);
    const revenue = monthAgg(year, m).amount;
    const roi = ads.cost>0 ? Math.round(((revenue-ads.cost)/ads.cost)*1000)/10 : null;
    return `<tr>
      <td style="font-weight:700">${m}</td>
      <td class="num">${fmtNum(ads.cost)}</td>
      <td class="num">${fmtNum(ads.output)}</td>
      <td class="num">${fmtNum(revenue)}</td>
      <td class="num">${roi===null? '—' : fmtPct(roi)}</td>
    </tr>`;
  }).join('');
  const totalCost = MONTHS.reduce((s,m)=> s+adsMonthTotals(year,m).cost, 0);
  const totalOutput = MONTHS.reduce((s,m)=> s+adsMonthTotals(year,m).output, 0);
  const totalRevenue = yearTotals(year).amount;
  const totalRoi = totalCost>0 ? Math.round(((totalRevenue-totalCost)/totalCost)*1000)/10 : null;
  return `
  <div class="card card-pad">
    <div style="font-size:19px;font-weight:800;margin-bottom:14px">گزارش تبلیغات</div>
    <div class="xlsx-wrap">
      <table class="xlsx">
        <thead><tr><th>ماه</th><th>هزینه تبلیغات</th><th>تعداد خروجی</th><th>مبلغ فروش</th><th>ROI</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td style="font-weight:800">جمع سال</td>
          <td class="num" style="font-weight:800">${fmtNum(totalCost)}</td>
          <td class="num" style="font-weight:800">${fmtNum(totalOutput)}</td>
          <td class="num" style="font-weight:800">${fmtNum(totalRevenue)}</td>
          <td class="num" style="font-weight:800">${totalRoi===null?'—':fmtPct(totalRoi)}</td>
        </tr></tfoot>
      </table>
    </div>
  </div>`;
}
function downloadReportExcel(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const year = state.reportYear;

  if(state.reportTab==='comprehensive'){
    const header = ['ماه','سرنخ','نرخ تبدیل','مشتری','میانگین سبد','مبلغ فروش','هزینه تبلیغات','هزینه جذب سرنخ','هزینه هر مشتری','نسبت تبلیغات به فروش'];
    const monthlyRows = MONTHS.map(m=>{
      const d = monthAgg(year, m);
      const r = rate(d.customers, d.leads);
      const avg = d.customers>0 ? Math.round(d.amount/d.customers) : 0;
      const cpl = d.leads>0 ? Math.round((d.adSpend||0)/d.leads) : 0;
      const cac = d.customers>0 ? Math.round((d.adSpend||0)/d.customers) : 0;
      const adRatio = d.amount>0 ? Math.round(((d.adSpend||0)/d.amount)*1000)/10 : 0;
      return [m, d.leads, r, d.customers, avg, d.amount, d.adSpend||0, cpl, cac, adRatio];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...monthlyRows]), 'گزارش ماهیانه');

    const yearsWithData = YEARS.filter(y=>{ const t=yearTotals(y); return t.leads>0 || t.customers>0 || t.amount>0; });
    const yearlyHeader = header.slice(); yearlyHeader[0] = 'سال';
    const yearlyRows = yearsWithData.map(y=>{
      const t = yearTotals(y);
      const r = rate(t.customers, t.leads);
      const avg = t.customers>0 ? Math.round(t.amount/t.customers) : 0;
      const cpl = t.leads>0 ? Math.round(t.adSpend/t.leads) : 0;
      const cac = t.customers>0 ? Math.round(t.adSpend/t.customers) : 0;
      const adRatio = t.amount>0 ? Math.round((t.adSpend/t.amount)*1000)/10 : 0;
      return [y, t.leads, r, t.customers, avg, t.amount, t.adSpend, cpl, cac, adRatio];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([yearlyHeader, ...yearlyRows]), 'گزارش سالیانه');
    XLSX.writeFile(wb, `dentik-گزارش-جامع-${year}.xlsx`);
  }

  else if(state.reportTab==='comparative'){
    const ccMonth = state.chCompareMonth;
    const overallAmount = monthAgg(year, ccMonth).amount;
    const header = ['کانال','بازدیدکننده','لید','نرخ تبدیل','مشتری','مبلغ فروش','هزینه تبلیغ','هزینه هر لید','سهم از فروش'];
    const rows = CHANNELS.map(ch=>{
      const t = chanMonth(ch, year, ccMonth);
      const r = rate(t.leads, t.visitors);
      const cpl = t.leads>0 ? Math.round(t.adSpend/t.leads) : 0;
      const share = overallAmount>0 ? Math.round((t.salesAmount/overallAmount)*1000)/10 : 0;
      return [CHANNEL_LABEL[ch], t.visitors, t.leads, r, t.salesCount, t.salesAmount, t.adSpend, cpl, share];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'مقایسه کانال‌ها');
    XLSX.writeFile(wb, `dentik-گزارش-مقایسه‌ای-${ccMonth}-${year}.xlsx`);
  }

  else if(state.reportTab==='breakdown'){
    const header = ['ماه','بازدیدکننده','لید','نرخ تبدیل','مشتری','مبلغ فروش','هزینه تبلیغ','هزینه هر لید'];
    CHANNELS.forEach(ch=>{
      const rows = MONTHS.map(m=>{
        const d = chanMonth(ch, year, m);
        const r = rate(d.leads, d.visitors);
        const cpl = d.leads>0 ? Math.round(d.adSpend/d.leads) : 0;
        return [m, d.visitors, d.leads, r, d.salesCount, d.salesAmount, d.adSpend, cpl];
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), CHANNEL_LABEL[ch]);
    });
    XLSX.writeFile(wb, `dentik-گزارش-تفکیکی-${year}.xlsx`);
  }
}
function downloadCustomerReportExcel(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const year = state.customerReportYear;
  const wb = XLSX.utils.book_new();

  if(state.customerReportsTab==='comprehensive'){
    const header = ['ماه','تعداد لید','نرخ تبدیل','تعداد مشتری','میانگین سبد فروش','مبلغ فروش'];
    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const rows = MONTHS.map(m=>{
      const leadCount = acqChannels.reduce((sum,ch)=> sum + channelStatFor(ch.id, year, m).leads, 0);
      const won = CUSTOMERS.filter(c=>c.acqYear===year && c.acqMonth===m && c.channelId && customerPurchases(c.id).length>0);
      const convRate = rate(won.length, leadCount);
      const purchasesThisMonth = PURCHASES.filter(p=>p.year===year && p.month===m);
      const revenue = purchasesThisMonth.reduce((s,p)=>s+p.amount,0);
      const avg = purchasesThisMonth.length? Math.round(revenue/purchasesThisMonth.length) : 0;
      return [m, leadCount, convRate, won.length, avg, revenue];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'گزارش جامع');
    XLSX.writeFile(wb, `dentik-گزارش-جامع-${year}.xlsx`);
  }

  else if(state.customerReportsTab==='channels'){
    const header = ['ماه','کانال','بازدیدکننده','لید','مشتری','مبلغ فروش','نرخ تبدیل','ROI'];
    const chTotals = {};
    MKT_CHANNELS.forEach(ch=> chTotals[ch.id] = {visitors:0, leads:0, customers:0, revenue:0, adCost:0});
    const rows = [];
    MONTHS.forEach(m=>{
      MKT_CHANNELS.forEach(ch=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqMonth===m && c.acqYear===year);
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m).reduce((s2,a)=>s2+a.cost,0);
        const roi = adCost>0 ? Math.round(((revenue-adCost)/adCost)*1000)/10 : '';
        chTotals[ch.id].visitors += s.visitors; chTotals[ch.id].leads += s.leads;
        chTotals[ch.id].customers += won.length; chTotals[ch.id].revenue += revenue; chTotals[ch.id].adCost += adCost;
        rows.push([m, ch.name, s.visitors, s.leads, won.length, revenue, rate(won.length,s.visitors), roi]);
      });
    });
    MKT_CHANNELS.forEach(ch=>{
      const t = chTotals[ch.id];
      const roi = t.adCost>0 ? Math.round(((t.revenue-t.adCost)/t.adCost)*1000)/10 : '';
      rows.push(['جمع کل', ch.name, t.visitors, t.leads, t.customers, t.revenue, rate(t.customers,t.visitors), roi]);
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'کانال‌های بازاریابی');

    const perHeader = ['ماه','بازدیدکننده','لید','مشتری','نرخ تبدیل','مبلغ فروش','ROI'];
    MKT_CHANNELS.forEach(ch=>{
      let ty={visitors:0,leads:0,customers:0,revenue:0,adCost:0};
      const perRows = MONTHS.map(m=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqMonth===m && c.acqYear===year);
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m).reduce((s2,a)=>s2+a.cost,0);
        const roi = adCost>0 ? Math.round(((revenue-adCost)/adCost)*1000)/10 : '';
        ty.visitors+=s.visitors; ty.leads+=s.leads; ty.customers+=won.length; ty.revenue+=revenue; ty.adCost+=adCost;
        return [m, s.visitors, s.leads, won.length, rate(won.length,s.visitors), revenue, roi];
      });
      const tRoi = ty.adCost>0 ? Math.round(((ty.revenue-ty.adCost)/ty.adCost)*1000)/10 : '';
      perRows.push(['جمع کل', ty.visitors, ty.leads, ty.customers, rate(ty.customers,ty.visitors), ty.revenue, tRoi]);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([perHeader, ...perRows]), ch.name.slice(0,31));
    });
    XLSX.writeFile(wb, `dentik-کانال‌های‌بازاریابی-${year}.xlsx`);
  }

  else if(state.customerReportsTab==='ads'){
    const header = ['ماه','هزینه تبلیغات','تعداد خروجی','هزینه هر سرنخ','ROI'];
    const rows = MONTHS.map(m=>{
      const t = mktAdsMonthTotals(null, year, m);
      const cpl = t.output>0? Math.round(t.cost/t.output) : 0;
      const revenue = PURCHASES.filter(p=>p.year===year&&p.month===m).reduce((s,p)=>s+p.amount,0);
      const roi = t.cost>0? Math.round(((revenue-t.cost)/t.cost)*1000)/10 : '';
      return [m, t.cost, t.output, cpl, roi];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'گزارش تبلیغات');

    const chHeader = ['کانال','هزینه تبلیغات','بازدیدکننده','خروجی','هزینه هر سرنخ','هزینه هر مشتری'];
    const chRows = MKT_CHANNELS.map(ch=>{
      const adsForCh = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year);
      const cost = adsForCh.reduce((s,a)=>s+a.cost,0);
      const output = adsForCh.reduce((s,a)=>s+a.output,0);
      const visitors = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).visitors,0);
      const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqYear===year);
      const won = custs.filter(c=>customerPurchases(c.id).length>0);
      const cpl = output>0? Math.round(cost/output) : '';
      const cpc = won.length>0? Math.round(cost/won.length) : '';
      return [ch.name, cost, visitors, output, cpl, cpc];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([chHeader, ...chRows]), 'به تفکیک کانال');
    XLSX.writeFile(wb, `dentik-گزارش-تبلیغات-${year}.xlsx`);
  }
}
function downloadReportPDF(){ window.print(); }
function renderChannelCompareFooterRow(chTotals, overallAmount){
  const agg = {visitors:0, leads:0, salesCount:0, salesAmount:0, adSpend:0};
  CHANNELS.forEach(ch=>{
    const t = chTotals[ch];
    agg.visitors+=t.visitors; agg.leads+=t.leads; agg.salesCount+=t.salesCount; agg.salesAmount+=t.salesAmount; agg.adSpend+=t.adSpend;
  });
  const convRate = rate(agg.leads, agg.visitors);
  const cpl = agg.leads>0 ? agg.adSpend/agg.leads : 0;
  const share = overallAmount>0 ? Math.round((agg.salesAmount/overallAmount)*1000)/10 : 0;
  return `<tr>
    <td style="font-weight:800">جمع</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.visitors)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.leads)}</td>
    <td class="num" style="font-weight:800">${fmtPct(convRate)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.salesCount)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.salesAmount)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.adSpend)}</td>
    <td class="num" style="font-weight:800">${agg.leads>0?fmtNum(cpl):'—'}</td>
    <td class="num" style="font-weight:800">${overallAmount>0?fmtPct(share):'—'}</td>
  </tr>`;
}

/* ======================= PAGE: DATA ENTRY (monthly sheet) ======================= */
function avgMonthlyRate(year){
  const rates = MONTHS.map(m=>monthAgg(year,m)).filter(d=>d.leads>0).map(d=>rate(d.customers,d.leads));
  if(rates.length===0) return 0;
  return Math.round((rates.reduce((a,b)=>a+b,0)/rates.length)*10)/10;
}
function renderChannelRows(channel, year){
  const y = CHANNEL_DATA[channel][year];
  return MONTHS.map(m=>{
    const d = y[m];
    const adSpend = adsSumFor(channel, year, m);
    return `<tr>
      <td class="month-cell">${m}</td>
      <td class="readonly num" id="ca-${channel}-${m}">${adSpend? fmtNum(adSpend):'—'}</td>
      <td><input type="text" inputmode="numeric" value="${d.visitors? fmtNum(d.visitors):''}" placeholder="۰" oninput="onChanInput('${channel}','${m}','visitors',this)"/></td>
      <td><input type="text" inputmode="numeric" value="${d.leads? fmtNum(d.leads):''}" placeholder="۰" oninput="onChanInput('${channel}','${m}','leads',this)"/></td>
      <td><input type="text" inputmode="numeric" value="${d.salesCount? fmtNum(d.salesCount):''}" placeholder="۰" oninput="onChanInput('${channel}','${m}','salesCount',this)"/></td>
      <td><input type="text" inputmode="numeric" value="${d.salesAmount? fmtNum(d.salesAmount):''}" placeholder="۰" oninput="onChanInput('${channel}','${m}','salesAmount',this)"/></td>
    </tr>`;
  }).join('');
}
function renderChannelFooterRow(channel, year){
  const t = channelYearTotals(channel, year);
  return `<tr>
    <td style="font-weight:800">جمع سال</td>
    <td class="num" style="font-weight:800" id="fa-${channel}">${fmtNum(t.adSpend)}</td>
    <td class="num" style="font-weight:800" id="fv-${channel}">${fmtNum(t.visitors)}</td>
    <td class="num" style="font-weight:800" id="fl-${channel}">${fmtNum(t.leads)}</td>
    <td class="num" style="font-weight:800" id="fs-${channel}">${fmtNum(t.salesCount)}</td>
    <td class="num" style="font-weight:800" id="fm-${channel}">${fmtNum(t.salesAmount)}</td>
  </tr>`;
}
function openAdModal(){ state.adModal = 'new'; render(); }
function editAd(id){ state.adModal = id; render(); }
function closeAdModal(){ state.adModal = null; render(); }
function adModalHtml(){
  if(!state.adModal) return '';
  const isEdit = state.adModal!=='new';
  const a = isEdit ? ADS.find(x=>x.id===state.adModal) : null;
  if(isEdit && !a){ state.adModal = null; return ''; }
  return stdFormHtml({ entity:'تبلیغ', isEdit:isEdit, name:a? (a.channel||'') : '', onSave:`saveAdModal()`, onClose:'closeAdModal', onDelete:a? `deleteAd(${a.id})` : null, body:`
      ${isEdit?'':`<div style="margin:10px 0 4px"><input type="file" id="ma-upload-input" accept=".xlsx,.xls" style="display:none" onchange="handleMktAdsUpload(this)"/><button type="button" class="btn secondary small" style="display:inline-flex;align-items:center;gap:6px" onclick="document.getElementById('ma-upload-input').click()"><span style="display:inline-flex;width:15px;height:15px;flex:none">${ICO.upload}</span> آپلود از اکسل</button></div>`}
      <div class="field"><label>تاریخ</label>
        ${calendarPopupHtml('ad-date', (a&&a.year)?a.year:state.deYear, (a&&a.month)?a.month:getCurrentPersianYMD().month, a?a.day:'')}
      </div>
      <div class="field"><label>کانال ارتباطی</label><select id="ad-channel">${CHANNELS.map(ch=>`<option value="${ch}" ${a&&a.channel===ch?'selected':''}>${CHANNEL_LABEL[ch]}</option>`).join('')}</select></div>
      <div class="field"><label>هزینه تبلیغات</label><input id="ad-cost" type="text" inputmode="numeric" value="${a&&a.cost? fmtNum(a.cost):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      <div class="field"><label>روش تبلیغ</label><select id="ad-type">${AD_TYPES.map(t=>`<option ${a&&a.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>تعداد خروجی</label><input id="ad-output" type="text" inputmode="numeric" value="${a&&a.output? fmtNum(a.output):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      <div class="field"><label>گزارش کار</label><textarea id="ad-note">${a?a.note:''}</textarea></div>` });
}
async function saveAdModal(){
  const day = document.getElementById('cal-date-day-ad-date').value.trim();
  if(!day){ alert('روز را وارد کنید.'); return; }
  const body = {
    year: document.getElementById('cal-date-year-ad-date').value,
    month: document.getElementById('cal-date-month-ad-date').value,
    day: parseFa(day),
    channel: document.getElementById('ad-channel').value,
    cost: parseFa(document.getElementById('ad-cost').value),
    type: document.getElementById('ad-type').value,
    output: parseFa(document.getElementById('ad-output').value),
    note: document.getElementById('ad-note').value,
  };
  const isEdit = state.adModal!=='new';
  if(isEdit) body.id = state.adModal;
  try{
    await saveAdApi(body);
    showToast(isEdit? 'تبلیغ به‌روزرسانی شد' : 'تبلیغ ثبت شد');
    state.adModal = null;
    await loadAds();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تبلیغ'); }
}
async function deleteAd(id){
  if(!confirm('این تبلیغ حذف شود؟')) return;
  try{ await deleteAdApi(id); await loadAds(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}

/* ======================= PAGE: MARKETING ENTRY (ثبت اطلاعات) — 3 tabs ======================= */
let _purchasesIndex = null, _purchasesIndexSrc = null;
function purchasesIndex(){
  if(_purchasesIndexSrc !== PURCHASES){
    _purchasesIndex = new Map();
    for(const p of PURCHASES){
      let arr = _purchasesIndex.get(p.customerId);
      if(!arr){ arr = []; _purchasesIndex.set(p.customerId, arr); }
      arr.push(p);
    }
    _purchasesIndexSrc = PURCHASES;
  }
  return _purchasesIndex;
}
function customerPurchases(customerId){ return purchasesIndex().get(customerId) || []; }
function customerPurchaseTotal(customerId){ return customerPurchases(customerId).reduce((s,p)=>s+p.amount,0); }
function mktAdsMonthTotals(channelId, year, month){
  const rows = MKT_ADS.filter(a=> (!channelId || a.channelId===String(channelId)) && a.year===year && (month===null || a.month===month));
  return { cost: rows.reduce((s,a)=>s+a.cost,0), output: rows.reduce((s,a)=>s+a.output,0) };
}
function setDataentryTab(t){ state.dataentryTab = t; render(); }
function changeMktEntryYear(v){ state.mktEntryYear = v; render(); }

function pageCustomers(){
  const year = state.mktEntryYear;
  return pageChannelsTab(year);
}

/* ---- Tab: کانال‌های بازاریابی ---- */
function channelsSystemFlowHtml(year){
  if(!MKT_CHANNELS.length) return '';
  const rows = MKT_CHANNELS.map(ch=>{
    const visitors = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).visitors,0);
    const leads = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).leads,0);
    return { name:ch.name, visitors, leads, convRate: rate(leads, visitors) };
  });
  const sysRows = rows.map(r=>`<div class="ch-sys-row">
      <div class="ch-sys-io">
        <span class="ch-sys-io-l">ورود</span>
        <span class="ch-sys-io-n">${fmtNum(r.visitors)}</span>
      </div>
      <div class="ch-sys-arrow">${ICO.chevronLeft||'←'}</div>
      <div class="ch-sys-box">${r.name}</div>
      <div class="ch-sys-arrow">${ICO.chevronLeft||'←'}</div>
      <div class="ch-sys-io">
        <span class="ch-sys-io-l">خروج</span>
        <span class="ch-sys-io-n">${fmtNum(r.leads)}</span>
      </div>
      <div class="ch-sys-rate">${fmtPct(r.convRate)}<span class="ch-sys-rate-l">نرخ تبدیل</span></div>
    </div>`).join('');
  return `<div class="card card-pad" style="margin-bottom:16px">
    <div style="font-size:15px;font-weight:800;margin-bottom:16px">نمای کلی کانال‌ها — ${year}</div>
    <div style="display:flex;flex-direction:column;gap:10px">${sysRows}</div>
  </div>`;
}
function pageChannelsTab(year){
  const blocks = MKT_CHANNELS.map(ch=>{
    const rows = MONTHS.map(m=>{
      const s = channelStatFor(ch.id, year, m);
      return `<tr>
        <td style="font-weight:700">${m}</td>
        <td><input class="dt-cell-num" type="text" inputmode="numeric" value="${s.visitors?fmtNum(s.visitors):''}" placeholder="۰" oninput="onChannelStatInput(${ch.id},'${m}','visitors',this)"/></td>
        <td><input class="dt-cell-num" type="text" inputmode="numeric" value="${s.leads?fmtNum(s.leads):''}" placeholder="۰" oninput="onChannelStatInput(${ch.id},'${m}','leads',this)"/></td>
        <td class="num" id="cst-rr-${ch.id}-${m}">${fmtPct(rate(s.leads, s.visitors))}</td>
      </tr>`;
    }).join('');
    const totalV = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).visitors,0);
    const totalL = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).leads,0);
    return `
    <div style="margin-top:16px">
      <div style="font-size:14px;font-weight:800;margin-bottom:8px">${ch.name}</div>
      <div class="dt-wrap"><div class="dt-card"><table class="dt">
        <thead><tr><th>ماه</th><th>تعداد بازدیدکننده (ورودی)</th><th>تعداد لید (خروجی)</th><th>نرخ تبدیل</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td>جمع سال</td><td class="num" id="cst-v-${ch.id}">${fmtNum(totalV)}</td><td class="num" id="cst-l-${ch.id}">${fmtNum(totalL)}</td><td class="num" id="cst-r-${ch.id}">${fmtPct(rate(totalL, totalV))}</td></tr></tfoot>
      </table></div></div>
    </div>`;
  }).join('');
  return pageShell({ title:'کانال‌های بازاریابی', tools:`
      ${pgSelectHtml('chYear', YEARS.map(y=>[y,y]), year, "changeMktEntryYear('%V%')")}
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadChannelsSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('channels','کانال‌های بازاریابی')">${ICO.pdf}</button>
      <button class="btn" onclick="openChannelMgmt()">+ مدیریت کانال‌ها</button>`, body:`
  <div id="dt-src-channels">
  ${blocks || `<div class="card card-pad" style="color:var(--ink-faint);margin-top:16px">هنوز کانال بازاریابی‌ای تعریف نشده — از دکمهٔ «+» بالا کانال اضافه کنید.</div>`}
  </div>
  ` });
}
let mktStatSaveTimers = {};
function onChannelStatInput(channelId, month, field, el){
  const n = parseFa(el.value);
  el.value = n? fmtNum(n) : '';
  const pos = el.value.length; if(el.setSelectionRange) el.setSelectionRange(pos,pos);
  let s = CHANNEL_STATS.find(x=>x.channelId===String(channelId) && x.year===state.mktEntryYear && x.month===month);
  if(!s){ s = {channelId:String(channelId), year:state.mktEntryYear, month, visitors:0, leads:0}; CHANNEL_STATS.push(s); }
  s[field] = n;
  const totalV = MONTHS.reduce((sum,m)=>sum+channelStatFor(channelId,state.mktEntryYear,m).visitors,0);
  const totalL = MONTHS.reduce((sum,m)=>sum+channelStatFor(channelId,state.mktEntryYear,m).leads,0);
  const elV = document.getElementById('cst-v-'+channelId); if(elV) elV.textContent = fmtNum(totalV);
  const elL = document.getElementById('cst-l-'+channelId); if(elL) elL.textContent = fmtNum(totalL);
  const elR = document.getElementById('cst-r-'+channelId); if(elR) elR.textContent = fmtPct(rate(totalL, totalV));
  const elRR = document.getElementById('cst-rr-'+channelId+'-'+month); if(elRR) elRR.textContent = fmtPct(rate(s.leads, s.visitors));
  const timerKey = channelId+'-'+month+'-'+field;
  if(mktStatSaveTimers[timerKey]) clearTimeout(mktStatSaveTimers[timerKey]);
  mktStatSaveTimers[timerKey] = setTimeout(async()=>{
    try{ await saveChannelStatApi({channelId, year:state.mktEntryYear, month, visitors:s.visitors, leads:s.leads}); showToast('ذخیره شد'); }
    catch(e){ showToast('خطا در ذخیره‌سازی'); }
  }, 900);
}
function openChannelMgmt(){ state.channelMgmtOpen = true; render(); }
function closeChannelMgmt(){ state.channelMgmtOpen = false; render(); }
function channelMgmtModalHtml(){ return state.channelMgmtOpen ? listManagerHtml('channel', 'closeChannelMgmt') : ''; }
async function addMktChannel(){
  const name = document.getElementById('new-channel-name').value.trim();
  if(!name) return;
  try{ await saveMktChannelApi({name, isAcquisition:true}); await loadMktChannels(); render(); }
  catch(e){ alert(e.message||'خطا'); }
}
async function toggleChannelAcquisition(id, checked){
  const c = MKT_CHANNELS.find(x=>x.id===id); if(!c) return;
  try{ await saveMktChannelApi({id, name:c.name, isAcquisition:checked}); c.isAcquisition = checked; render(); }
  catch(e){ showToast('خطا در ذخیره'); }
}
async function deleteMktChannel(id){
  if(!confirm('این کانال حذف شود؟ (آمار ثبت‌شدهٔ آن هم حذف می‌شود)')) return;
  try{ await deleteMktChannelApi(id); state.simpleForm = null; await Promise.all([loadMktChannels(), loadChannelStats()]); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- Tab: مشتریان ---- */
/* اشخاص: یک جدول، سه تب بر اساس نوع — لید (بدون خرید)، مشتری (با خرید)، تأمین‌کننده (دستی) */
const PERSON_TYPES = [['lead','لیدها'],['customer','مشتریان'],['supplier','تأمین‌کنندگان']];
function personTypeOf(c){ return c.personType==='supplier' ? 'supplier' : (personHasSale(c.id) ? 'customer' : 'lead'); }
function setPersonsType(t){ state.personsType = t; render(); }
function pagePersons(){
  const key = 'persons';
  const ptype = PERSON_TYPES.some(t=>t[0]===state.personsType) ? state.personsType : 'customer';
  const list = CUSTOMERS.filter(c=>personTypeOf(c)===ptype).filter(c=>{
    if(state.personsDateFrom && compareYMD(c.acqYear,c.acqMonth,c.acqDay, state.personsDateFrom.year,state.personsDateFrom.month,state.personsDateFrom.day) < 0) return false;
    if(state.personsDateTo && compareYMD(c.acqYear,c.acqMonth,c.acqDay, state.personsDateTo.year,state.personsDateTo.month,state.personsDateTo.day) > 0) return false;
    return true;
  });
  const cols = [
    { id:'name', label:'نام و نام‌خانوادگی', strong:true, sort:c=>c.name, filter:true, text:c=>c.name||'', cell:c=>c.name },
    { id:'phone', label:'شماره تماس', sort:c=>c.phone, filter:true, text:c=>c.phone||'', cell:c=>c.phone?faDigits(c.phone):'—' },
    { id:'city', label:'شهر', sort:c=>c.city, filter:true, text:c=>c.city||'', cell:c=>c.city||'—' },
    { id:'nationalId', label:'کد ملی', sort:c=>c.nationalId, filter:true, text:c=>c.nationalId||'', cell:c=>c.nationalId?faDigits(c.nationalId):'—' },
    { id:'occupation', label:'شغل', sort:c=>c.occupation, filter:true, text:c=>c.occupation||'', cell:c=>c.occupation||'—' },
    { id:'birth', label:'تاریخ تولد', sort:c=>`${c.birthYear}${c.birthMonth}${c.birthDay}`, cell:c=>c.birthYear? fmtDateShort(c.birthDay,c.birthMonth,c.birthYear) : '—' },
    { id:'channel', label:'شیوه آشنایی', sort:c=>mktChannelName(c.channelId), filter:true, text:c=>mktChannelName(c.channelId), cell:c=>mktChannelName(c.channelId) },
    { id:'acq', label:'تاریخ آشنایی', sort:c=>`${c.acqYear}${c.acqMonth}${c.acqDay}`, cell:c=>c.acqYear? fmtDateShort(c.acqDay,c.acqMonth,c.acqYear) : '—' },
    { id:'note', label:'خصوصیات فردی', align:'right', filter:true, ellipsis:true, text:c=>c.note||'', cell:c=>c.note||'—' },
  ];
  const typeTabs = `<div class="sub-tabs">${PERSON_TYPES.map(([k,l])=>`<button class="chip-filter ${ptype===k?'active':''}" onclick="setPersonsType('${k}')">${l} <span class="sub-n">${fmtNum(CUSTOMERS.filter(c=>personTypeOf(c)===k).length)}</span></button>`).join('')}</div>`;
  return pageShell({ title:'اشخاص', tools:`
      ${dateFilterDropdownHtml('persons')}
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadCustomersSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('persons','گزارش اشخاص')">${ICO.pdf}</button>
      ${dtSearchBoxHtml('persons', cols)}
      <button class="btn" onclick="openCustomerModal(false, '${ptype==='supplier'?'supplier':''}')">+ افزودن</button>
    `, body:`${typeTabs}
  ${dentikTable(key, {
    cols, list, emptyText:'در این دسته کسی ثبت نشده',
    rowClick: c=>`editCustomer(${c.id})`,
    rowActions: c=>`<td class="dt-actions" onclick="event.stopPropagation()"><button class="icon-only-btn" style="width:28px;height:24px" title="سوابق" onclick="openPersonHistory(${c.id})">${ICO.clock}</button></td>`,
  })}
  ` });
}
function togglePersonMenu(id){ state.personsMenuOpenId = state.personsMenuOpenId===id ? null : id; render(); }
function changePersonsSearch(v){ state.personsSearch = v; render(); }
function changePersonsYearFilter(sel){ state.personsYearFilter = sel.value; render(); }
function openPersonHistory(id){ state.personsMenuOpenId = null; state.personHistoryId = id; render(); }
function closePersonHistory(){ state.personHistoryId = null; render(); }
/* شمارهٔ فاکتور: پشت‌سرهم از ستون invoice_no؛ تا اجرای migration، شناسهٔ فروش */
function saleNo(s){ return s ? (s.invoiceNo || s.id) : ''; }
function saleItemsFor(saleId){ return SALE_ITEMS.filter(i=>i.saleId===saleId); }
/* ===== محاسبهٔ فاکتور فروش =====
   cfg = { discOn, discPct, taxOn, taxPct } — تخفیف/مالیات خاموش = صفر؛ حالت «٪» = درصد، وگرنه مبلغ ردیف.
   هر ردیف: مبلغ = تعداد × مبلغ واحد؛ تخفیف از مبلغ کم می‌شود؛ مالیات روی مبلغِ پس از تخفیف؛ مبلغ کل ردیف = مبلغ − تخفیف + مالیات.
   جمع: مجموع = Σ مبلغ ردیف‌ها، قابل پرداخت = مجموع − Σ تخفیف + Σ مالیات (= Σ مبلغ کل ردیف‌ها). */
function saleCfgOf(sale){
  const dm = sale && sale.discountMode, tm = sale && sale.taxMode;
  return { discOn: dm==='amount'||dm==='percent', discPct: dm==='percent', taxOn: tm==='amount'||tm==='percent', taxPct: tm==='percent' };
}
function saleLineCalc(it, cfg){
  const base = Math.max(0, Math.round((+it.price||0) * (+it.qty||0)));
  const dv = Math.max(0, +it.discount||0), tv = Math.max(0, +it.tax||0);
  const disc = !cfg.discOn ? 0 : Math.min(base, Math.round(cfg.discPct ? base*Math.min(dv,100)/100 : dv));
  const after = base - disc;
  const tax = !cfg.taxOn ? 0 : Math.round(cfg.taxPct ? after*tv/100 : tv);
  return { base, disc, tax, total: after + tax };
}
function saleSums(items, cfg){
  const r = { gross:0, disc:0, tax:0, payable:0 };
  items.forEach(it=>{ const c = saleLineCalc(it, cfg); r.gross += c.base; r.disc += c.disc; r.tax += c.tax; r.payable += c.total; });
  return r;
}
function saleTotal(saleId){ return saleSums(saleItemsFor(saleId), saleCfgOf(SALES.find(s=>s.id===saleId))).payable; }
function toggleSaleDetail(id){ state.saleDetailOpenId = state.saleDetailOpenId===id ? null : id; render(); }
/* تراکنش‌های یک مشتری: فروش‌ها، اجرای فرایندها (خدمات، کمپین، …) و تسک‌هایی که مشتری در فیلدهایشان انتخاب شده */
function valueHasName(v, name){
  if(v===null || v===undefined || !name) return false;
  if(Array.isArray(v)) return v.some(x=>valueHasName(x, name));
  if(typeof v==='object') return Object.values(v).some(x=>valueHasName(x, name));
  return String(v).trim()===name;
}
/* تاریخ ثبت سرور (میلادی) ← {year, month, day} شمسی برای مرتب‌سازی کنار بقیهٔ سوابق */
function isoToPersianYMD(str){
  const m = String(str||'').match(/^(\d{4})-(\d{2})-(\d{2})/); if(!m) return null;
  try{
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric', month:'long', day:'numeric'}).formatToParts(new Date(+m[1], +m[2]-1, +m[3], 12));
    const raw = (parts.find(p=>p.type==='month')||{}).value||'';
    return { year: faDigits(toLatinDigits((parts.find(p=>p.type==='year')||{}).value||'')), month: MONTHS.find(x=>raw.indexOf(x)!==-1)||'', day: faDigits(toLatinDigits((parts.find(p=>p.type==='day')||{}).value||'')) };
  }catch(e){ return null; }
}
function customerTransactions(c){
  const name = (c.name||'').trim(), out = [];
  /* فرصت‌ها و سوابقشان (یادداشت‌ها و تعامل‌ها) */
  if(hasPerm('marketingLab') && MK.loaded){
    MK.leads.filter(o=>o.customerId===c.id).forEach(o=>{
      const prods = oppProducts(o).join('، ');
      out.push({ y:o.year, m:o.month, d:o.day, kind:'فرصت', title: prods || 'فرصت', meta: mkStageBadge(o.stage), open:`openMkLead(${o.id})` });
      MK.interactions.filter(x=>x.oppId===o.id).forEach(x=>{ const pd = isoToPersianYMD(x.createdAt) || {};
        out.push({ y:pd.year, m:pd.month, d:pd.day, kind:'تعامل', title:`${x.kind}${x.text? ' — '+x.text : ''}`, meta: x.done ? '<span class="ph-done">✓ انجام شد</span>' : (x.dueYear ? `<span class="${intOverdue(x)?'opp-late':''}">⏰ ${intDueLabel(x)}</span>` : ''), open:`openMkInteraction(${x.id})` }); });
      MK.notes.filter(n=>n.entityType==='opportunity' && n.entityId===o.id).forEach(n=>{ const pd = isoToPersianYMD(n.createdAt) || {};
        out.push({ y:pd.year, m:pd.month, d:pd.day, kind:'یادداشت', title:n.text, meta:'', open:`openMkLead(${o.id})` }); });
    });
  }
  /* دریافت‌ها و پرداخت‌ها */
  if(hasPerm('finance') && FIN.loaded) FIN.txns.filter(t=>t.personId===c.id).forEach(t=>out.push({ y:t.year, m:t.month, d:t.day, kind:finKindLabel(t.kind), title:`${finSubject(t)}${t.note? ' — '+t.note : ''}`,
    meta:`${t.status!=='done'? statusBadge3(t.status)+' ' : ''}${finAmountHtml(t)}`, open:`openFinTxn(${t.id})` }));
  if((hasPerm('finance') || hasPerm('purchasing')) && INV.loaded) INV.purchases.filter(p=>p.supplierId===c.id).forEach(p=>out.push({ y:p.year, m:p.month, d:p.day, kind:'خرید',
    title: invItemsOf(p.id).map(i=> i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : ((finCat(i.catId)||{}).name||'هزینه')).join('، ') || 'فاکتور خرید',
    meta:`<span class="num" style="font-weight:700">${fmtNum(invPurchaseTotal(p.id))}</span>`, open:`openInvPurchase(${p.id})` }));
  SALES.filter(s=>s.customerId===c.id).forEach(s=>out.push({ y:s.year, m:s.month, d:s.day, kind:'فروش', title: saleItemsFor(s.id).map(i=>i.productName).filter(Boolean).join('، ') || 'فروش', meta:`<span class="num" style="font-weight:700">${fmtNum(saleTotal(s.id))}</span>`, open:`openSaleDetailModal(${s.id})` }));
  const runTaskIds = new Set();
  ACTIVITY_LOGS.filter(l=>l.result).forEach(l=>{
    const data = runDataOf(l);
    const steps = Array.isArray(data.steps)? data.steps : [];
    if(!steps.some(st=>valueHasName(st.fieldValues, name))) return;
    steps.forEach(st=>{ if(st.delegatedTaskId) runTaskIds.add(String(st.delegatedTaskId)); });
    const [y,m,d] = (l.date||'').split('-');
    out.push({ y, m, d, kind:runShortLabel(l.activityId), title:runLogTitle(l), meta:statusBadge3(data.status), open:`openActivityRunLog(${l.id})` });
  });
  const taskExtra = FORM_VALUES.task || {};
  MEETING_ACTIONS.forEach(a=>{
    let fd = null; try{ fd = a.formData ? JSON.parse(a.formData) : null; }catch(e){}
    if(!(runTaskIds.has(String(a.id)) || valueHasName(fd, name) || valueHasName(taskExtra[a.id], name))) return;
    out.push({ y:a.schYear, m:a.schMonth, d:a.schDay, kind:'تسک', title:a.title||a.description||'تسک', meta:statusBadge3(a.status), open:`openActionDetail(${a.id})` });
  });
  return out.sort((a,b)=> (b.y?1:0)-(a.y?1:0) || (a.y && b.y ? compareYMD(b.y,b.m,b.d, a.y,a.m,a.d) : 0));
}
function personHistoryModalHtml(){
  if(!state.personHistoryId) return '';
  const c = CUSTOMERS.find(x=>x.id===state.personHistoryId);
  if(!c){ state.personHistoryId = null; return ''; }
  if(!FORM_VALUES.task) loadFormValues('task').then(()=>{ if(state.personHistoryId) render(); });
  if(hasPerm('marketingLab') && !MK.loaded && !MK.loading){ MK.loading = true; loadMkData().then(()=>{ MK.loading = false; if(state.personHistoryId) render(); }); }
  if(hasPerm('finance')) finEnsure();
  if(hasPerm('purchasing')) invEnsure();
  const list = customerTransactions(c);
  const bal = hasPerm('finance') && FIN.loaded && FIN.ready ? finPersonBalance(c.id) : null;
  return stdFormHtml({ entity:'سوابق', isEdit:true, name:c.name, width:520, readOnly:true, onClose:'closePersonHistory', body:`
      ${bal!==null && (bal || SALES.some(s=>+s.customerId===c.id)) ? `<div class="ph-bal" data-print="مانده حساب">مانده حساب: ${bal ? `<b class="num ${bal>0?'fin-a-payment':'fin-a-receipt'}">${fmtNum(Math.abs(bal))}</b> تومان ${bal>0?'بدهکار':'بستانکار'}` : '<b>تسویه</b>'}</div>` : ''}
      <div class="ph-list" data-print="سوابق">
        ${list.map(t=>`<div class="ph-row" onclick="state.personHistoryId=null;${t.open}">
          <span class="ph-date num">${t.y? fmtDateShort(t.d,t.m,t.y) : '—'}</span>
          <span class="ph-kind">${t.kind}</span>
          <span class="ph-title">${t.title}</span>
          <span class="ph-meta">${t.meta}</span>
        </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:10px 0">هنوز تراکنشی برای این مشتری ثبت نشده</div>`}
      </div>` });
}
/* نام مشتری در جدول‌ها: کلیک = پروفایل خود مشتری (نه فرم ردیف) */
function customerLinkHtml(id, name){
  const c = CUSTOMERS.find(x=>String(x.id)===String(id)) || (name ? CUSTOMERS.find(x=>(x.name||'').trim()===String(name).trim()) : null);
  if(!c) return name || '—';
  return `<a class="cust-link" onclick="event.stopPropagation();openCustomerProfile(${c.id})">${c.name}</a>`;
}
function customerNamesLinkHtml(text){
  if(!text || text==='—') return text||'—';
  return String(text).split('، ').map(n=>customerLinkHtml(null, n)).join('، ');
}
function openCustomerProfile(id){ state.personHistoryId = null; editCustomer(id); }
function openCustomerModal(fromSale, ptype){ state.customerModalType = ptype||''; state.customerModal = 'new'; state.customerModalFromSale = !!fromSale; render(); }
function editCustomer(id){ state.customerModal = id; state.customerModalFromSale = false; render(); }
function closeCustomerModal(){ state.customerModal = null; state.customerModalFromSale = false; state.customerModalForField = null; render(); }
function customerModalHtml(){
  if(!state.customerModal) return '';
  const isEdit = state.customerModal!=='new';
  const c = isEdit ? CUSTOMERS.find(x=>x.id===state.customerModal) : null;
  const today = getCurrentPersianYMD();
  const nameParts = c ? (c.name||'').trim().split(' ') : [];
  const firstName = c ? (nameParts.shift()||'') : '';
  const lastName = c ? nameParts.join(' ') : '';
  const acqYear = c&&c.acqYear? c.acqYear : today.year, acqMonth = c&&c.acqMonth? c.acqMonth : today.month, acqDay = c&&c.acqDay? c.acqDay : today.day;
  const birthYear = c&&c.birthYear? c.birthYear : today.year, birthMonth = c&&c.birthMonth? c.birthMonth : today.month, birthDay = c&&c.birthDay? c.birthDay : '';
  const defaultOwnerId = c ? c.ownerId : (state.authUser? String(state.authUser.id) : '');
  if(isEdit && !c){ state.customerModal = null; return ''; }
  const ptLabel = t => t==='supplier' ? 'تأمین‌کننده' : t==='lead' ? 'لید' : 'مشتری';
  return stdFormHtml({ recordId: c? c.id : null, entity: ptLabel(c ? personTypeOf(c) : (state.customerModalType==='supplier' ? 'supplier' : (state.page==='salesHub' && state.personsType==='lead' ? 'lead' : 'customer'))), isEdit:isEdit, name:c? c.name : '', formKey:'customer', width:480,
    links: c? `<button type="button" class="sf-ico" title="سوابق (تراکنش‌ها)" onclick="stdFormClose('closeCustomerModal').then(()=>openPersonHistory(${c.id}))">${ICO.clock}</button>` : '', onSave:`saveCustomerModal()`, onClose:'closeCustomerModal', onDelete:c? `deleteCustomer(${c.id})` : null, tools:`${isEdit?'':`<input type="file" id="cu-upload-input" accept=".xlsx,.xls" style="display:none" onchange="handleCustomersUpload(this)"/><button type="button" class="icon-only-btn" title="دانلود تمپلیت خام اکسل" onclick="downloadCustomersTemplate()">${ICO.download}</button><button type="button" class="icon-only-btn" title="آپلود از اکسل" onclick="document.getElementById('cu-upload-input').click()">${ICO.upload}</button>`}`, body:`

      <div class="field"><label>نام و نام‌خانوادگی</label>
        <div style="display:flex;gap:8px">
          <input id="cu-first-name" placeholder="نام" style="flex:1" value="${firstName}"/>
          <input id="cu-last-name" placeholder="نام‌خانوادگی" style="flex:1" value="${lastName}"/>
        </div>
      </div>
      <div class="field"><label>شماره تماس</label>${latinNumInputHtml('cu-phone', c? c.phone : '', 'tel', 'مثلاً: 09121234567')}</div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>شهر</label><input id="cu-city" value="${c?c.city||'':''}"/></div>
          <div style="flex:1"><label>آدرس</label><input id="cu-address" value="${c?c.address||'':''}"/></div>
        </div>
      </div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>کد ملی</label>${latinNumInputHtml('cu-national-id', c? c.nationalId : '', 'numeric', '')}</div>
          <div style="flex:1"><label>شغل</label><input id="cu-occupation" value="${c?c.occupation||'':''}"/></div>
        </div>
      </div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>تاریخ آشنایی</label>${calendarPopupHtml('cuacq', acqYear, acqMonth, acqDay)}</div>
          <div style="flex:1"><label>تاریخ تولد</label>${calendarPopupHtml('cubirth', birthYear, birthMonth, birthDay)}</div>
        </div>
      </div>

      <div class="field"><label>شیوه آشنایی</label><select id="cu-channel" onchange="document.getElementById('cu-ref-row').style.display=isReferralChannel(this.value)?'':'none'">
        <option value="" ${(!c||!c.channelId)?'selected':''}>—</option>
        ${MKT_CHANNELS.map(ch=>`<option value="${ch.id}" ${c&&c.channelId===String(ch.id)?'selected':''}>${ch.name}</option>`).join('')}
      </select></div>
      <div class="field" id="cu-ref-row" style="${c && isReferralChannel(c.channelId)? '' : 'display:none'}"><label>معرف</label>${customerComboHtml('ref', c && c.referrerId ? c.referrerId : '')}</div>
      <div class="field"><label>نوع</label><select id="cu-ptype"><option value="">لید / مشتری (خودکار، بر اساس خرید)</option><option value="supplier" ${(c? c.personType : state.customerModalType)==='supplier'?'selected':''}>تأمین‌کننده</option></select></div>
      ${c && CUSTOMERS.some(x=>x.referrerId===c.id) ? `<div class="field"><label>معرفی کرده</label><div class="tf-static">${CUSTOMERS.filter(x=>x.referrerId===c.id).map(x=>customerLinkHtml(x.id, x.name)).join('، ')}</div></div>` : ''}

      <div class="field"><label>خصوصیات فردی</label><textarea id="cu-note">${c?c.note:''}</textarea></div>` });
}
/* شماره تلفن / کد ملی: با هر کیبوردی تایپ شود، در فرم با ارقام فارسی نمایش داده و با ارقام انگلیسی ذخیره می‌شود */
function latinNumInputHtml(id, value, mode, placeholder){
  return `<input id="${id}" class="latin-num" value="${faDigits(toLatinDigits(value||'')).replace(/"/g,'&quot;')}" inputmode="${mode||'numeric'}" placeholder="${placeholder||''}" oninput="faDigitsInput(this)"/>`;
}
function readLatinNum(id){
  const el = document.getElementById(id); if(!el) return '';
  return toLatinDigits(el.value).replace(/\s+/g,'').trim();
}
async function saveCustomerModal(){
  const firstName = document.getElementById('cu-first-name').value.trim();
  const lastName = document.getElementById('cu-last-name').value.trim();
  const name = (firstName+' '+lastName).trim();
  const acqDay = document.getElementById('cal-date-day-cuacq').value.trim();
  if(!name || !acqDay){ alert('نام و روز آشنایی را وارد کنید.'); return; }
  const birthDay = document.getElementById('cal-date-day-cubirth').value.trim();
  const body = {
    name,
    phone: readLatinNum('cu-phone'),
    city: document.getElementById('cu-city').value,
    address: document.getElementById('cu-address').value,
    birthYear: birthDay ? document.getElementById('cal-date-year-cubirth').value : '',
    birthMonth: birthDay ? document.getElementById('cal-date-month-cubirth').value : '',
    birthDay: birthDay,
    acqYear: document.getElementById('cal-date-year-cuacq').value,
    acqMonth: document.getElementById('cal-date-month-cuacq').value,
    acqDay: parseFa(acqDay),
    channelId: document.getElementById('cu-channel').value,
    occupation: document.getElementById('cu-occupation').value,
    nationalId: readLatinNum('cu-national-id'),
    personType: (document.getElementById('cu-ptype')||{}).value || '',
    referrerId: isReferralChannel(document.getElementById('cu-channel').value) ? ((document.getElementById('cc-ref-id')||{}).value || '') : '',
    note: document.getElementById('cu-note').value,
  };
  const isEdit = state.customerModal!=='new';
  if(isEdit) body.id = state.customerModal;
  const otherCustomers = CUSTOMERS.filter(x=>!isEdit || x.id!==state.customerModal);
  const dupName = otherCustomers.find(x=>x.name.trim()===name);
  if(dupName){ alert(`مشتری‌ای با نام «${name}» قبلاً ثبت شده است.`); return; }
  const phone = body.phone.trim();
  if(phone){
    const dupPhone = otherCustomers.find(x=>(x.phone||'').trim()===phone);
    if(dupPhone){ alert(`شمارهٔ تماس «${phone}» قبلاً برای «${dupPhone.name}» ثبت شده است.`); return; }
  }
  const nationalId = body.nationalId.trim();
  if(nationalId){
    const dupNid = otherCustomers.find(x=>(x.nationalId||'').trim()===nationalId);
    if(dupNid){ alert(`کد ملی «${nationalId}» قبلاً برای «${dupNid.name}» ثبت شده است.`); return; }
  }
  try{
    const res = await saveCustomerApi(body);
    showToast(isEdit? 'شخص به‌روزرسانی شد' : 'شخص جدید اضافه شد');
    const fromSale = state.customerModalFromSale;
    const forField = state.customerModalForField;
    const newId = isEdit ? state.customerModal : (res && res.id);
    state.customerModal = null;
    state.customerModalFromSale = false;
    state.customerModalForField = null;
    await loadCustomers();
    if(forField && !isEdit && newId){
      const newC = CUSTOMERS.find(x=>x.id===newId);
      if(newC) setFieldVal(forField.scope, forField.ref, forField.fid, newC.name, false);
    }
    if(fromSale && newId){
      render();
      setTimeout(()=>{ selectCustomerForCombo('sale', newId); }, 0);
    } else {
      render();
    }
  }catch(e){ alert(e.message || 'خطا در ذخیره مشتری'); }
}
async function deleteCustomer(id){
  const c = CUSTOMERS.find(x=>x.id===id);
  if(!c) return;
  if(!confirm('«'+c.name+'» حذف شود؟')) return;
  try{ await deleteCustomerApi(id); await loadCustomers(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}
function emptySaleLine(){ return { productId:'', productName:'', serial:'', price:0, qty:1, discount:0, tax:0 }; }
const saleLineEmpty = l => !l || (!l.productId && !(+l.price) && !String(l.serial||'').trim());
/* همیشه دقیقاً یک ردیف خالی ته فاکتور هست: با پر شدن آخرین ردیف، ردیف خالی تازه خودکار اضافه می‌شود */
function padSaleLines(items){ const a = items.slice(); if(!a.length || !saleLineEmpty(a[a.length-1])) a.push(emptySaleLine()); return a; }
function saleMaybeAddRow(idx){ const rows = saleRowEls(); if(rows.length && +rows[rows.length-1].getAttribute('data-idx')===idx && !saleLineEmpty(readSaleLine(idx))){ syncSaleItemsFromDom(); render(); } }
function openSaleModal(customerId, editId, viewOnly){
  state.saleModalOpen = true;
  if(FIN_VAT===null) loadFinVat();
  if(!INV.loaded) loadStockLevels().then(()=>{ if(state.saleModalOpen) render(); });
  state.saleModalCustomerId = customerId || null;
  state.saleModalEditId = editId || null;
  state.saleModalViewOnly = !!(viewOnly && editId);
  state.saleModalOwnerOverride = null;
  state.saleModalCustomerOverride = null;
  state.saleModalProductReasonOverride = null;
  state.saleModalWhyUsOverride = null;
  state.saleModalNoteOverride = null;
  if(editId){
    const sale = SALES.find(s=>s.id===editId);
    const items = saleItemsFor(editId);
    state.saleModalCustomerId = sale ? sale.customerId : null;
    const cfg0 = saleCfgOf(sale);
    /* فرم همیشه مبلغ ردیف را نگه می‌دارد؛ فاکتورهای قدیمیِ درصدی به مبلغ تبدیل می‌شوند (نتیجه همان است) */
    state.saleLineItems = padSaleLines(items.map(i=>{ const c = saleLineCalc(i, cfg0);
      return {productId:i.productId?String(i.productId):'', productName:i.productName||'', serial:i.serial||'', price:i.price, qty:i.qty, discount:cfg0.discOn? c.disc : 0, tax:cfg0.taxOn? c.tax : 0}; }));
    state.saleCfg = { discOn:cfg0.discOn, discPct:false, taxOn:cfg0.taxOn, taxPct:false };
  } else {
    state.saleCfg = { discOn:false, discPct:false, taxOn:false, taxPct:false };
    state.saleLineItems = padSaleLines([]);
  }
  render();
  if(!editId && !customerId) setTimeout(()=>{ const el = document.getElementById('cc-sale-search'); if(el) el.focus(); }, 30);
}
function closeSaleModal(){
  state.saleModalOpen = false; state.saleModalCustomerId = null; state.saleModalEditId = null; state.saleLineItems = null; state.saleCfg = null;
  state.saleModalViewOnly = false;
  state.saleModalOwnerOverride = null; state.saleModalCustomerOverride = null; state.saleModalProductReasonOverride = null; state.saleModalWhyUsOverride = null; state.saleModalNoteOverride = null;
  render();
}
function editSale(id){ toggleRowMenu('salesMenuOpenId', id); openSaleModal(null, id); }
function openSaleDetailModal(id){ state.salesMenuOpenId = null; openSaleModal(null, id); }
/* ===== قالب چاپ فاکتور (قابل ویرایش) =====
   قالب HTML با جای‌نگهدارها؛ در table_settings با کلید tpl:saleInvoice ذخیره می‌شود. */
const INVOICE_TPL_KEY = 'tpl:saleInvoice';
const INVOICE_PLACEHOLDERS = [['شماره','شمارهٔ فاکتور'],['تاریخ','تاریخ'],['مشتری','نام مشتری'],['تلفن','تلفن مشتری'],['آدرس','نشانی مشتری'],['کارشناس','کارشناس'],
  ['جدول اقلام','جدول محصولات'],['جمع‌ها','جدول مجموع/تخفیف/مالیات/مبلغ نهایی'],['مبلغ نهایی','مبلغ نهایی'],['مبلغ به حروف','مبلغ به حروف'],['توضیحات','توضیحات فاکتور'],
  ['دلیل انتخاب محصول','دلیل انتخاب محصول'],['دلیل انتخاب ما','دلیل انتخاب ما'],['لوگو','لوگو']];
const INVOICE_TPL_DEFAULT = `<table style="width:100%;border-collapse:collapse"><tr>
<td style="vertical-align:middle">{{لوگو}}</td>
<td style="text-align:left;vertical-align:middle"><h2 style="margin:0 0 6px">فاکتور فروش</h2><div>شماره: <b>{{شماره}}</b></div><div>تاریخ: {{تاریخ}}</div></td>
</tr></table>
<p><b>فروشنده:</b> دنتیک — نشانی و تلفن فروشگاه را اینجا بنویسید</p>
<p><b>خریدار:</b> {{مشتری}} — تلفن: {{تلفن}} — نشانی: {{آدرس}}</p>
<p><b>کارشناس فروش:</b> {{کارشناس}}</p>
{{جدول اقلام}}
{{جمع‌ها}}
<p><b>مبلغ به حروف:</b> {{مبلغ به حروف}} تومان</p>
<p><b>توضیحات:</b> {{توضیحات}}</p>
<table style="width:100%;margin-top:40px;border-collapse:collapse"><tr>
<td style="text-align:center">امضای فروشنده</td><td style="text-align:center">امضای خریدار</td>
</tr></table>`;
function canEditInvoiceTpl(){ return hasPerm('sales__invoicetpl') || (state.authUser && state.authUser.roleId==='admin'); }
function invoiceTemplate(){ const c = TABLE_SETTINGS[INVOICE_TPL_KEY]; return c && c.html ? c.html : INVOICE_TPL_DEFAULT; }
function saleInvoiceHtml(id){
  const s = SALES.find(x=>x.id===id); if(!s) return '';
  const items = saleItemsFor(id), cfg = saleCfgOf(s), sum = saleSums(items, cfg);
  const c = CUSTOMERS.find(x=>x.id===s.customerId) || {};
  const esc = v => String(v===null||v===undefined?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const th = 'style="padding:6px 8px;border:1px solid #999;background:#f3f3f3"', td = 'style="padding:6px 8px;border:1px solid #999"';
  const table = `<table style="width:100%;border-collapse:collapse;margin:10px 0"><thead><tr><th ${th}>#</th><th ${th}>محصول</th><th ${th}>شرح</th><th ${th}>تعداد</th><th ${th}>مبلغ واحد (تومان)</th>${cfg.discOn?`<th ${th}>تخفیف</th>`:''}${cfg.taxOn?`<th ${th}>مالیات</th>`:''}<th ${th}>مبلغ کل (تومان)</th></tr></thead>
    <tbody>${items.map((i,n)=>{ const k = saleLineCalc(i, cfg); return `<tr><td ${td}>${faDigits(n+1)}</td><td ${td}>${esc(i.productName)}</td><td ${td}>${esc(i.serial)||'—'}</td><td ${td}>${fmtNum(i.qty)}</td><td ${td}>${fmtNum(i.price)}</td>${cfg.discOn?`<td ${td}>${fmtNum(k.disc)}</td>`:''}${cfg.taxOn?`<td ${td}>${fmtNum(k.tax)}</td>`:''}<td ${td}>${fmtNum(k.total)}</td></tr>`; }).join('')}</tbody></table>`;
  const tv = 'style="padding:6px 8px;border:1px solid #999;text-align:left"';
  const totals = `<table style="width:42%;margin-right:auto;border-collapse:collapse">
    <tr><td ${td}>مجموع</td><td ${tv}>${fmtNum(sum.gross)}</td></tr>
    ${cfg.discOn? `<tr><td ${td}>تخفیف</td><td ${tv}>${fmtNum(sum.disc)}</td></tr>` : ''}
    ${cfg.taxOn? `<tr><td ${td}>مالیات</td><td ${tv}>${fmtNum(sum.tax)}</td></tr>` : ''}
    <tr><td ${td}><b>مبلغ نهایی (تومان)</b></td><td ${tv}><b>${fmtNum(sum.payable)}</b></td></tr></table>`;
  const vals = { 'شماره':faDigits(saleNo(s)), 'تاریخ':fmtDateShort(s.day,s.month,s.year), 'مشتری':esc(s.customerName||c.name||'—'), 'تلفن':c.phone? faDigits(c.phone) : '—',
    'آدرس':esc(c.address||'—'), 'کارشناس':esc(s.ownerName||'—'), 'جدول اقلام':table, 'جمع‌ها':totals, 'مبلغ نهایی':fmtNum(sum.payable),
    'مبلغ به حروف':faNumWords(sum.payable), 'توضیحات':esc(s.note||'—'), 'دلیل انتخاب محصول':esc(s.productReason||'—'), 'دلیل انتخاب ما':esc(s.whyUsReason||'—'),
    'لوگو':'<img src="dentik.png" alt="" style="height:44px"/>' };
  return invoiceTemplate().replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, k)=> vals[k]!==undefined ? vals[k] : m);
}
function printSale(id){ const html = saleInvoiceHtml(id); if(html) printHtmlInPage(html); }
/* از داخل فرم: اگر تغییری ذخیره نشده، اول ذخیره و بعد چاپ/PDF */
async function saleFormPrint(mode){
  if(SF_DIRTY['closeSaleModal']){ const ok = await saveSaleModal(); if(ok!==true) return; SF_DIRTY['closeSaleModal'] = false; }
  const id = state.saleModalEditId; if(!id) return;
  if(mode==='pdf') downloadSalePdf(id); else printSale(id);
}
function openInvoiceTpl(){ state.invoiceTplOpen = true; render(); }
function closeInvoiceTpl(){ state.invoiceTplOpen = false; render(); }
function invoiceTplInsert(k){
  const ed = document.getElementById('inv-tpl-ed'); if(!ed) return;
  ed.focus(); document.execCommand('insertText', false, `{{${k}}}`);
}
function invoiceTplFormHtml(){
  if(!state.invoiceTplOpen) return '';
  return stdFormHtml({ entity:'قالب چاپ فاکتور', isEdit:true, name:'', width:760, z:1250, noPrint:true, saveLabel:'ذخیره', onSave:'saveInvoiceTpl()', onClose:'closeInvoiceTpl',
    tools:`<button type="button" class="sf-ico" title="برگرداندن قالب پیش‌فرض" onclick="resetInvoiceTpl()">${ICO.refresh||'↺'}</button>`, body:`
    <div class="tf-note">متن، جدول‌ها و چیدمان را آزادانه ویرایش کنید؛ هر جای‌نگهدار مثل <b>{{شماره}}</b> هنگام چاپ با اطلاعات همان فاکتور پر می‌شود.</div>
    <div class="field"><label>درج اطلاعات فاکتور</label><div class="inv-tpl-chips">${INVOICE_PLACEHOLDERS.map(([k,l])=>`<button type="button" class="chip-filter" title="${l}" onmousedown="event.preventDefault()" onclick="invoiceTplInsert('${k}')">${k}</button>`).join('')}</div></div>
    <div class="field"><label>قالب</label>${richTextToolbarHtml()}<div id="inv-tpl-ed" class="proto-ed inv-tpl-ed" contenteditable="true" dir="rtl">${invoiceTemplate()}</div></div>` });
}
async function saveInvoiceTpl(){
  const ed = document.getElementById('inv-tpl-ed'); if(!ed) return;
  const html = ed.innerHTML;
  try{ await api('invoice_template_save', {method:'POST', body:{ html }}); TABLE_SETTINGS[INVOICE_TPL_KEY] = { html }; showToast('قالب فاکتور ذخیره شد'); closeInvoiceTpl(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیرهٔ قالب'); }
}
function resetInvoiceTpl(){
  if(!confirm('قالب به حالت پیش‌فرض برگردد؟ (تا «ذخیره» نزنید ذخیره نمی‌شود)')) return;
  const ed = document.getElementById('inv-tpl-ed'); if(ed) ed.innerHTML = INVOICE_TPL_DEFAULT;
}
function downloadSalePdf(id){
  const s = SALES.find(x=>x.id===id); if(!s) return;
  const html = saleInvoiceHtml(id); if(!html) return;
  renderPdfFromHtml(html, `dentik-فاکتور-${s.customerName||id}.pdf`, 'portrait');
}
/* عدد اعشاری (برای درصد) با ارقام فارسی/انگلیسی و ممیز «٫» یا «.» */
function parseDec(str){
  const t = String(str||'').replace(/[۰-۹]/g, d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٫,،\/]/g,'.').replace(/[^\d.]/g,'');
  const n = parseFloat(t); return isFinite(n) ? n : 0;
}
function fmtDec(n){ n = +n||0; return n ? faDigits(String(Math.round(n*100)/100)).replace('.', '٫') : ''; }
function saleRowEls(){ return Array.from(document.querySelectorAll('#sale-items-wrap > tr[data-idx]')); }
function readSaleLine(idx){
  const g = id => document.getElementById(`sale-item-${idx}-${id}`);
  const cfg = state.saleCfg || {};
  return {
    productId: g('productid') ? g('productid').value : '',
    productName: g('search') ? g('search').value : '',
    serial: g('serial') ? g('serial').value : '',
    price: parseFa((g('price')||{}).value||'0'),
    qty: parseFa((g('qty')||{}).value||'1')||1,
    discount: g('disc') ? parseFa(g('disc').value) : 0,
    tax: g('tax') ? parseFa(g('tax').value) : 0,
  };
}
function syncSaleItemsFromDom(){
  const prev = state.saleLineItems || [];
  const items = saleRowEls().map(row=>{
    const idx = +row.getAttribute('data-idx'), it = readSaleLine(idx), old = prev[idx] || {};
    /* ستون خاموش در DOM نیست؛ مقدار قبلی‌اش نگه داشته می‌شود */
    if(!document.getElementById(`sale-item-${idx}-disc`)) it.discount = old.discount||0;
    if(!document.getElementById(`sale-item-${idx}-tax`)) it.tax = old.tax||0;
    return it;
  });
  state.saleLineItems = padSaleLines(items);
  const ownerEl = document.getElementById('sale-owner');
  if(ownerEl) state.saleModalOwnerOverride = ownerEl.value;
  const custEl = document.getElementById('cc-sale-id');
  if(custEl) state.saleModalCustomerOverride = custEl.value;
  const prEl = document.getElementById('sale-product-reason');
  if(prEl) state.saleModalProductReasonOverride = prEl.value;
  const wuEl = document.getElementById('sale-why-us');
  if(wuEl) state.saleModalWhyUsOverride = wuEl.value;
  const noteEl = document.getElementById('sale-note');
  if(noteEl) state.saleModalNoteOverride = noteEl.value;
  SALE_SYNCED = true;
}
function addSaleLine(){ syncSaleItemsFromDom(); state.saleLineItems.push(emptySaleLine()); render(); }
function removeSaleLine(idx){
  syncSaleItemsFromDom();
  state.saleLineItems.splice(idx,1);
  state.saleLineItems = padSaleLines(state.saleLineItems);
  render();
}
/* کلیدهای تخفیف/مالیات (روشن/خاموش) */
function toggleSaleAdj(kind){
  syncSaleItemsFromDom();
  const cfg = state.saleCfg; cfg[kind+'On'] = !cfg[kind+'On'];
  /* مالیات اختیاری است؛ با روشن کردنش نرخ پیش‌فرض (تنظیمات مالی) روی ردیف‌های بدون مالیات پیشنهاد می‌شود */
  if(kind==='tax' && cfg.taxOn && FIN_VAT>0 && (state.saleLineItems||[]).every(it=>!(+it.tax))){
    state.saleLineItems = state.saleLineItems.map(it=>{ const c = saleLineCalc({ ...it, tax:0 }, { ...cfg, taxOn:false }); return c.base ? { ...it, tax: Math.round((c.base - c.disc)*FIN_VAT/100) } : it; });
  }
  render();
}
function updateSaleTotal(){
  const cfg = state.saleCfg || {};
  const lines = saleRowEls().map(row=>{
    const idx = +row.getAttribute('data-idx'), it = readSaleLine(idx);
    const out = document.getElementById(`sale-item-${idx}-total`);
    const c = saleLineCalc(it, cfg);
    if(out) out.textContent = c.base ? fmtNum(c.total) : '';
    ['disc','tax'].forEach(kind=>{
      const pe = document.getElementById(`sale-item-${idx}-${kind}-pct`);
      if(pe && document.activeElement!==pe){ const v = saleRowPctValue(kind, it, cfg); pe.value = v ? v+'٪' : ''; }
    });
    return it;
  });
  const sum = saleSums(lines, cfg);
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = fmtNum(v); };
  set('sale-sum-gross', sum.gross); set('sale-sum-payable', sum.payable);
  const w = document.getElementById('sale-sum-words'); if(w) w.textContent = sum.payable ? `${faNumWords(sum.payable)} تومان` : '';
  ['disc','tax'].forEach(kind=>{
    if(!cfg[kind+'On']) return;
    const v = saleGlobalAdjValues(kind, lines, cfg);
    const p = document.getElementById(`sale-all-${kind}-pct`), m = document.getElementById(`sale-all-${kind}-amt`);
    if(p && document.activeElement!==p) p.value = v.pct ? v.pct+'٪' : '';
    if(m && document.activeElement!==m) m.value = v.amt;
  });
}
/* تخفیف/مالیات کلی: فیلد دوتکه — راست درصد، چپ مبلغ؛ هر کدام وارد شود دیگری خودش حساب می‌شود.
   ردیف‌ها همیشه مبلغ نگه می‌دارند: درصد × مبلغ هر ردیف، یا مبلغ کل به نسبت مبلغ ردیف‌ها پخش می‌شود.
   پایهٔ مالیات = مبلغ پس از تخفیف. */
/* درصد هر ردیف از روی مبلغش (پایهٔ مالیات = مبلغ پس از تخفیف) */
function saleRowPctValue(kind, it, cfg){
  const c = saleLineCalc(it, cfg), base = kind==='disc' ? c.base : c.base - c.disc, amt = kind==='disc' ? c.disc : c.tax;
  return amt && base ? fmtDec(Math.round(amt/base*10000)/100) : '';
}
function saleRowPct(idx, kind, el){
  saleFmtPctInput(el);
  const cfg = state.saleCfg || {}, it = readSaleLine(idx), c = saleLineCalc(it, cfg);
  const base = kind==='disc' ? c.base : c.base - c.disc, p = Math.min(parseDec(el.value), kind==='disc'? 100 : 1000);
  const ae = document.getElementById(`sale-item-${idx}-${kind}`); if(ae){ const v = Math.round(base*p/100); ae.value = v ? fmtNum(v) : ''; }
  updateSaleTotal();
}
/* عدد به حروف فارسی (برای «مبلغ به حروف») */
function faNumWords(n){
  n = Math.floor(Math.abs(+n||0));
  if(!n) return 'صفر';
  const ones = ['','یک','دو','سه','چهار','پنج','شش','هفت','هشت','نه'], teens = ['ده','یازده','دوازده','سیزده','چهارده','پانزده','شانزده','هفده','هجده','نوزده'];
  const tens = ['','','بیست','سی','چهل','پنجاه','شصت','هفتاد','هشتاد','نود'], hundreds = ['','صد','دویست','سیصد','چهارصد','پانصد','ششصد','هفتصد','هشتصد','نهصد'];
  const scales = ['','هزار','میلیون','میلیارد','تریلیون','کوادریلیون'];
  const three = x => { const out = [], h = Math.floor(x/100), r = x%100; if(h) out.push(hundreds[h]);
    if(r>=20){ out.push(tens[Math.floor(r/10)] + (r%10? ' و '+ones[r%10] : '')); } else if(r>=10) out.push(teens[r-10]); else if(r) out.push(ones[r]);
    return out.join(' و '); };
  const parts = []; let i = 0;
  while(n>0){ const g = n%1000; if(g) parts.unshift(g===1 && i===1 ? 'هزار' : (three(g) + (scales[i]? ' '+scales[i] : ''))); n = Math.floor(n/1000); i++; }
  return parts.join(' و ');
}
function saleAdjBase(kind, lines, cfg){ return lines.map(it=>{ const c = saleLineCalc(it, cfg); return kind==='disc' ? c.base : c.base - c.disc; }); }
function saleGlobalAdjValues(kind, lines, cfg){
  const s = saleSums(lines, cfg), amt = s[kind];
  const base = saleAdjBase(kind, lines, cfg).reduce((a,b)=>a+b, 0);
  return { amt: amt ? fmtNum(amt) : '', pct: amt && base ? fmtDec(Math.round(amt/base*10000)/100) : '' };
}
function saleSetRowAdj(kind, amounts){
  saleRowEls().forEach((r,n)=>{ const inp = document.getElementById(`sale-item-${+r.getAttribute('data-idx')}-${kind}`); if(inp) inp.value = amounts[n] ? fmtNum(amounts[n]) : ''; });
}
/* فیلد درصد: هر عددی تایپ شود با «٪» نمایش داده می‌شود (مثلاً ۵٪)؛ مکان‌نما قبل از ٪ می‌ماند */
function saleFmtPctInput(el){
  const raw = faDigits(toLatinDigits(el.value).replace(/[^0-9.٫]/g,'').replace('.', '٫'));
  el.value = raw ? raw + '٪' : '';
  if(document.activeElement===el){ const p = raw.length; try{ el.setSelectionRange(p, p); }catch(e){} }
}
function applySaleGlobalPct(kind, el){
  saleFmtPctInput(el);
  const cfg = state.saleCfg || {}, p = Math.min(parseDec(el.value), kind==='disc'? 100 : 1000);
  const lines = saleRowEls().map(r=>readSaleLine(+r.getAttribute('data-idx')));
  saleSetRowAdj(kind, saleAdjBase(kind, lines, cfg).map(b=>b>0 ? Math.round(b*p/100) : 0));
  updateSaleTotal();
}
function applySaleGlobalAmt(kind, el){
  const v = parseFa(el.value); el.value = v ? fmtNum(v) : '';
  const cfg = state.saleCfg || {};
  const lines = saleRowEls().map(r=>readSaleLine(+r.getAttribute('data-idx')));
  const bases = saleAdjBase(kind, lines, cfg), total = bases.reduce((a,b)=>a+b, 0);
  let shares = bases.map(()=>0);
  if(total>0 && v>0){
    shares = bases.map(b=>Math.floor(v * b / total));
    let rest = v - shares.reduce((a,b)=>a+b, 0);
    const order = bases.map((b,i)=>i).filter(i=>bases[i]>0).sort((a,b)=>bases[b]-bases[a]);
    for(let j=0; rest>0 && order.length; j=(j+1)%order.length){ shares[order[j]]++; rest--; }
  }
  saleSetRowAdj(kind, shares);
  updateSaleTotal();
}
function productComboListHtml(idx, query){
  const q = (query||'').toLowerCase();
  const filtered = PRODUCTS.filter(p=> !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  return filtered.map(p=>{ const q = p.isStock!==false ? invAvailable(p.id) : null;
    return `<button type="button" onclick="selectProductForLine(${idx}, ${p.id})" style="display:flex;justify-content:space-between;gap:8px;width:100%;text-align:right;padding:8px 12px;background:none;border:none;cursor:pointer;font-family:inherit;font-size:12px"><span>${p.name}</span>${q===null ? '' : `<span class="${q>0?'fin-dim':'fin-a-payment'}" style="font-size:11px">موجودی ${invQtyFmt(q)}</span>`}</button>`; }).join('') || `<div style="padding:8px 12px;color:var(--ink-faint);font-size:12px">یافت نشد</div>`;
}
function showProductCombo(idx){
  document.querySelectorAll('[id^="sale-item-"][id$="-combo"]').forEach(el=>{ if(el.id!==`sale-item-${idx}-combo`) el.style.display='none'; });
  const panel = document.getElementById(`sale-item-${idx}-combo`);
  if(panel){ panel.style.display='block'; const list=document.getElementById(`sale-item-${idx}-combo-list`); if(list) list.innerHTML = productComboListHtml(idx, ''); }
}
function filterProductCombo(idx, query){
  const panel = document.getElementById(`sale-item-${idx}-combo`);
  if(panel) panel.style.display='block';
  const list = document.getElementById(`sale-item-${idx}-combo-list`);
  if(list) list.innerHTML = productComboListHtml(idx, query);
}
function selectProductForLine(idx, productId){
  syncSaleItemsFromDom();
  const p = PRODUCTS.find(x=>String(x.id)===String(productId));
  const old = state.saleLineItems[idx] || emptySaleLine();
  state.saleLineItems[idx] = { ...old, productId:String(productId), productName: p? p.name : '', price: p? p.price : 0, qty: old.qty||1 };
  state.saleLineItems = padSaleLines(state.saleLineItems);
  render();
  setTimeout(()=>{ const n = document.getElementById(`sale-item-${idx}-serial`); if(n) n.focus(); }, 0);
}
function onSaleProductChange(idx, productId){ selectProductForLine(idx, productId); }
/* ردیف محصول: # · محصول · شرح · تعداد · مبلغ واحد · [تخفیف] · [مالیات] · مبلغ کل · حذف */
function productComboRowHtml(idx, it){
  const cfg = state.saleCfg || {};
  const selectedProduct = PRODUCTS.find(p=>String(p.id)===String(it.productId));
  const displayVal = selectedProduct ? selectedProduct.name : (it.productName || '');
  const c = saleLineCalc(it, cfg);
  /* تخفیف/مالیات ردیف: راست درصد (یک‌سوم)، چپ مبلغ (دوسوم)؛ هر کدام وارد شود دیگری حساب می‌شود */
  const adjInput = (kind, v) => { const pv = saleRowPctValue(kind, it, cfg); return `<td><div class="inv-split">
      <input id="sale-item-${idx}-${kind}-pct" class="inv-in inv-adj-in num" data-no-value-restore type="text" inputmode="decimal" placeholder="٪" value="${pv? pv+'٪' : ''}" oninput="saleRowPct(${idx},'${kind}',this)"/>
      <input id="sale-item-${idx}-${kind}" class="inv-in inv-adj-in num" data-no-value-restore type="text" inputmode="numeric" placeholder="۰" value="${v? fmtNum(v) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';updateSaleTotal()"/>
    </div></td>`; };

  return `<tr data-idx="${idx}" onclick="event.stopPropagation()">
      <td class="inv-num">${faDigits(idx+1)}</td>
      <td style="position:relative">
        <input type="hidden" id="sale-item-${idx}-productid" value="${it.productId||''}"/>
        <input type="text" id="sale-item-${idx}-search" class="inv-in" data-no-value-restore placeholder="انتخاب محصول" title="${String(displayVal).replace(/"/g,'&quot;')}" value="${String(displayVal).replace(/"/g,'&quot;')}"
          onfocus="showProductCombo(${idx})" oninput="filterProductCombo(${idx}, this.value)" autocomplete="off"/>
        <div id="sale-item-${idx}-combo" class="inv-combo" style="display:none">
          <button type="button" onclick="openProductModal(${idx})" class="inv-combo-add">+ افزودن محصول</button>
          <div id="sale-item-${idx}-combo-list">${productComboListHtml(idx, '')}</div>
        </div>
      </td>
      <td><input id="sale-item-${idx}-serial" class="inv-in" data-no-value-restore type="text" placeholder="—" value="${it.serial?String(it.serial).replace(/"/g,'&quot;'):''}" onchange="saleMaybeAddRow(${idx})"/></td>
      <td><input id="sale-item-${idx}-qty" class="inv-in num" data-no-value-restore type="text" inputmode="numeric" placeholder="۱" value="${fmtNum(it.qty||1)}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';updateSaleTotal()"/></td>
      <td class="inv-price-cell"><input id="sale-item-${idx}-price" class="inv-in num" data-no-value-restore type="text" inputmode="numeric" placeholder="۰" value="${it.price?fmtNum(it.price):''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';updateSaleTotal()" onchange="saleMaybeAddRow(${idx})"/></td>
      ${cfg.discOn ? adjInput('disc', it.discount, cfg.discPct) : ''}
      ${cfg.taxOn ? adjInput('tax', it.tax, cfg.taxPct) : ''}
      <td><div class="inv-out num" id="sale-item-${idx}-total">${c.base? fmtNum(c.total) : ''}</div></td>
      <td class="inv-act"><button type="button" class="icon-only-btn inv-del" title="حذف ردیف" onclick="removeSaleLine(${idx})">${ICO.trash}</button></td>
    </tr>`;
}
function saleSwitchHtml(kind, on){
  return `<button type="button" class="inv-switch ${on?'on':''}" role="switch" aria-checked="${on}" title="${on?'خاموش کردن':'روشن کردن'}" onclick="toggleSaleAdj('${kind}')"><span></span></button>`;
}
/* جدول فاکتور: سربرگ (تاریخ/مشتری/کارشناس)، ردیف‌ها و جمع‌ها در یک جدول‌اند تا همه دقیقاً هم‌ستون باشند:
   تاریخ = # + محصول · مشتری = شرح + تعداد · کارشناس = مبلغ واحد … مبلغ کل؛ جمع‌ها زیر «مبلغ کل» و برچسب‌هایشان در یک ستون. */
function saleInvoiceTableHtml(items, head){
  const cfg = state.saleCfg || {};
  const sum = saleSums(items, cfg);
  const nAdj = (cfg.discOn?1:0) + (cfg.taxOn?1:0);
  const nBefore = 4 + nAdj; /* ستون‌های قبل از ستون برچسب (۲ ستونِ برچسب، سپس مبلغ کل) */
  const lbl = (text, kind) => `<td colspan="2" class="inv-foot-lbl"><div class="inv-lbl"><span class="inv-lbl-t"><span>${text}</span>${kind? saleSwitchHtml(kind, cfg[kind+'On']) : ''}</span></div></td>`;
  const adjRow = kind => {
    const on = cfg[kind+'On'], v = on ? saleGlobalAdjValues(kind, items, cfg) : {pct:'', amt:''};
    return `<tr class="${on?'':'off'}">${lbl(kind==='disc'?'تخفیف':'مالیات', kind)}<td><div class="inv-split">
      <input id="sale-all-${kind}-pct" class="inv-in inv-all num" data-no-value-restore type="text" inputmode="decimal" ${on?'':'disabled'} placeholder="درصد ٪" title="درصد — روی همهٔ ردیف‌ها" value="${v.pct? v.pct+'٪' : ''}" oninput="applySaleGlobalPct('${kind}', this)"/>
      <input id="sale-all-${kind}-amt" class="inv-in inv-all num" data-no-value-restore type="text" inputmode="numeric" ${on?'':'disabled'} placeholder="مبلغ" title="مبلغ کل — به نسبت مبلغ ردیف‌ها پخش می‌شود" value="${v.amt}" oninput="applySaleGlobalAmt('${kind}', this)"/>
    </div></td><td></td></tr>`;
  };
  return `<div class="inv-wrap">
    ${head? `<div class="inv-frame inv-headgrid">
      <div class="field">${head.date}</div><div class="field">${head.customer}</div><div class="field">${head.owner}</div>
    </div>` : ''}
    <table class="inv-table">
    <colgroup><col style="width:34px"><col class="inv-c-prod"><col class="inv-c-desc" style="width:${nAdj? 100 : 150}px"><col style="width:56px"><col style="width:100px">${cfg.discOn?'<col style="width:132px">':''}${cfg.taxOn?'<col style="width:132px">':''}<col style="width:150px"><col style="width:84px"></colgroup>
    <tbody class="inv-thead"><tr><th>#</th><th>محصول</th><th>شرح</th><th>تعداد</th><th>مبلغ واحد <span class="inv-cur">(تومان)</span></th>${cfg.discOn? '<th>تخفیف <span class="inv-cur">(٪ · تومان)</span></th>' : ''}${cfg.taxOn? '<th>مالیات <span class="inv-cur">(٪ · تومان)</span></th>' : ''}<th>مبلغ کل <span class="inv-cur">(تومان)</span></th><th></th></tr></tbody>
    <tbody id="sale-items-wrap">${items.map((it,idx)=>productComboRowHtml(idx, it)).join('')}</tbody>
    <tbody class="inv-addrow"><tr><td></td><td colspan="${nBefore+2}"><button type="button" class="inv-add" onclick="addSaleLine()">+ افزودن ردیف</button></td></tr></tbody>
    <tfoot>
      <tr><td rowspan="4"></td><td colspan="${nBefore-2}" rowspan="4" class="inv-note-cell"><textarea id="sale-note" class="inv-note" placeholder="توضیحات…">${String(head && head.note || '').replace(/</g,'&lt;')}</textarea></td>${lbl('مجموع')}<td><div class="inv-out inv-sum num" id="sale-sum-gross">${fmtNum(sum.gross)}</div></td><td></td></tr>
      ${adjRow('disc')}
      ${adjRow('tax')}
      <tr class="inv-pay">${lbl('مبلغ نهایی')}<td><div class="inv-out inv-sum num" id="sale-sum-payable">${fmtNum(sum.payable)}</div></td><td></td></tr>
      <tr class="inv-words-row"><td></td><td colspan="${nBefore-2}"></td><td colspan="3"><div class="inv-words" id="sale-sum-words">${sum.payable? `${faNumWords(sum.payable)} تومان` : ''}</div></td><td></td></tr>
    </tfoot>
  </table>
  ${head && head.reasons ? `<div class="inv-frame inv-reasons">${head.reasons}</div>` : ''}
  </div>`;
}
/* ===== انتخابگر استاندارد مشتری؛ جست‌وجوپذیر، فقط نام — هر جا فیلد مشتری لازم باشد از همین استفاده شود ===== */
/* بعد از انتخاب از فهرست اشخاص: CC_ON_PICK[prefix](id) */
const CC_ON_PICK = {};
function customerComboListHtml(prefix, query){
  const q = (query||'').toLowerCase();
  const filtered = CUSTOMERS.filter(c=> !q || (c.name||'').toLowerCase().includes(q));
  return filtered.map(c=>`<button type="button" onclick="selectCustomerForCombo('${prefix}',${c.id})" style="display:block;width:100%;text-align:right;padding:8px 12px;background:none;border:none;cursor:pointer;font-family:inherit;font-size:12px">${c.name}</button>`).join('') || `<div style="padding:8px 12px;color:var(--ink-faint);font-size:12px">یافت نشد</div>`;
}
function showCustomerCombo(prefix){
  document.querySelectorAll('[id^="cc-"][id$="-combo"]').forEach(el=>{ if(el.id!==`cc-${prefix}-combo`) el.style.display='none'; });
  const panel = document.getElementById(`cc-${prefix}-combo`);
  if(panel){ panel.style.display='block'; const list=document.getElementById(`cc-${prefix}-combo-list`); if(list) list.innerHTML = customerComboListHtml(prefix, ''); }
}
function filterCustomerCombo(prefix, query){
  const panel = document.getElementById(`cc-${prefix}-combo`);
  if(panel) panel.style.display='block';
  const list = document.getElementById(`cc-${prefix}-combo-list`);
  if(list) list.innerHTML = customerComboListHtml(prefix, query);
}
function selectCustomerForCombo(prefix, customerId){
  const c = CUSTOMERS.find(x=>String(x.id)===String(customerId));
  const idEl = document.getElementById(`cc-${prefix}-id`);
  const searchEl = document.getElementById(`cc-${prefix}-search`);
  const panel = document.getElementById(`cc-${prefix}-combo`);
  if(idEl) idEl.value = customerId;
  if(searchEl){ searchEl.value = c ? c.name : ''; searchEl.style.paddingLeft = c ? '40px' : '14px'; }
  const prof = document.getElementById(`cc-${prefix}-profile`); if(prof) prof.style.display = c ? 'flex' : 'none';
  if(panel) panel.style.display = 'none';
  if(CC_ON_PICK[prefix]) CC_ON_PICK[prefix](customerId);
}
function customerComboHtml(prefix, selectedCustomerId){
  const c = selectedCustomerId ? CUSTOMERS.find(x=>String(x.id)===String(selectedCustomerId)) : null;
  const fieldStyle = "font-family:inherit;font-size:13.5px;padding:12px 14px;border:none;border-radius:12px;background:#F5F5F3;box-sizing:border-box";
  return `<div style="position:relative" onclick="event.stopPropagation()">
    <input type="hidden" id="cc-${prefix}-id" value="${selectedCustomerId||''}"/>
    <input type="text" id="cc-${prefix}-search" data-no-value-restore placeholder="جست‌وجو یا انتخاب مشتری…" value="${c? String(c.name).replace(/"/g,'&quot;') : ''}"
      oninput="filterCustomerCombo('${prefix}', this.value)"
      autocomplete="off" style="width:100%;${fieldStyle};padding-left:${c?'40px':'14px'}"/>
    <button type="button" class="cc-profile" id="cc-${prefix}-profile" title="پروفایل مشتری" style="display:${c?'flex':'none'}" onclick="event.stopPropagation();openCustomerProfile(+document.getElementById('cc-${prefix}-id').value)">${ICO.people}</button>
    <div id="cc-${prefix}-combo" style="display:none;position:absolute;top:100%;right:0;left:0;margin-top:2px;background:#fff;border:1px solid rgba(0,0,0,.16);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.14);z-index:50;max-height:220px;overflow-y:auto">
      <button type="button" onclick="openCustomerModal(${prefix==='sale'?'true':'false'})" style="display:block;width:100%;text-align:right;padding:8px 12px;background:#FBFBFA;border:none;border-bottom:1px solid var(--border);cursor:pointer;font-family:inherit;font-size:12px;font-weight:700">+ افزودن مشتری</button>
      <div id="cc-${prefix}-combo-list">${customerComboListHtml(prefix, '')}</div>
    </div>
  </div>`;
}
function saleModalHtml(){
  if(!state.saleModalOpen) return '';
  const editSaleObj = state.saleModalEditId ? SALES.find(s=>s.id===state.saleModalEditId) : null;
  const preselected = state.saleModalCustomerId ? CUSTOMERS.find(c=>c.id===state.saleModalCustomerId) : null;
  const today = getCurrentPersianYMD();
  const saleDate = editSaleObj ? {year:editSaleObj.year, month:editSaleObj.month, day:editSaleObj.day} : today;
  if(!state.saleCfg) state.saleCfg = saleCfgOf(editSaleObj);
  const items = state.saleLineItems || padSaleLines([]);
  const cfg = state.saleCfg, sum = saleSums(items, cfg);
  const defaultOwnerId = state.saleModalOwnerOverride!==null && state.saleModalOwnerOverride!==undefined
    ? state.saleModalOwnerOverride
    : (editSaleObj ? (editSaleObj.ownerId||'') : (state.authUser? String(state.authUser.id) : ''));
  if(state.saleModalEditId && !editSaleObj){ state.saleModalOpen = false; return ''; }
  return stdFormHtml({ recordId: editSaleObj? editSaleObj.id : null, entity: editSaleObj? `فروش ${faDigits(saleNo(editSaleObj))}` : 'فروش', isEdit:!!editSaleObj, name:editSaleObj? (editSaleObj.customerName||'') : '', formKey:'sale', width:1060, stayOpen:true,
    onPrint: editSaleObj? `saleFormPrint('print')` : null, onPdf: editSaleObj? `saleFormPrint('pdf')` : null,
    tools: canEditInvoiceTpl()? `<button type="button" class="sf-ico" title="ویرایش قالب چاپ فاکتور" onclick="openInvoiceTpl()">${ICO.edit}</button>` : '', onSave:`saveSaleModal()`, onClose:'closeSaleModal', onDelete:editSaleObj? `deleteSale(${editSaleObj.id})` : null, body:`

      ${saleInvoiceTableHtml(items, {
        date: `<label>تاریخ</label>${calendarPopupHtml('sale', saleDate.year, saleDate.month, saleDate.day)}`,
        customer: `<label>مشتری</label>${preselected ? `<div class="tf-static" style="font-weight:700"><a class="cust-link" title="پروفایل مشتری" onclick="event.stopPropagation();openCustomerProfile(${preselected.id})">${preselected.name}</a>${preselected.phone?' — '+faDigits(preselected.phone):''}</div>` : customerComboHtml('sale', state.saleModalCustomerOverride||'')}`,
        owner: `<label>کارشناس</label><select id="sale-owner"><option value="">—</option>${APP_USERS.map(u=>`<option value="${u.id}" ${defaultOwnerId===u.id?'selected':''}>${u.fullName}</option>`).join('')}</select>`,
        note: state.saleModalNoteOverride!==null && state.saleModalNoteOverride!==undefined ? state.saleModalNoteOverride : (editSaleObj ? editSaleObj.note||'' : ''),
        reasons: `<div class="field"><label>دلیل انتخاب محصول</label><textarea id="sale-product-reason" class="inv-in inv-ta">${state.saleModalProductReasonOverride!==null&&state.saleModalProductReasonOverride!==undefined ? state.saleModalProductReasonOverride : (editSaleObj?editSaleObj.productReason||'':'')}</textarea></div>
          <div class="field"><label>دلیل انتخاب ما</label><textarea id="sale-why-us" class="inv-in inv-ta">${state.saleModalWhyUsOverride!==null&&state.saleModalWhyUsOverride!==undefined ? state.saleModalWhyUsOverride : (editSaleObj?editSaleObj.whyUsReason||'':'')}</textarea></div>`,
      })}
      ${editSaleObj ? finSalePayHtml(editSaleObj) : ''}
      <div data-print="محصولات" style="display:none">${items.filter(it=>it.productId||it.productName).map((it,n)=>{ const p = PRODUCTS.find(x=>String(x.id)===String(it.productId)); const c = saleLineCalc(it, cfg); return `${faDigits(n+1)}. ${(p&&p.name)||it.productName||'—'}${it.serial? ' — '+it.serial : ''} — ${fmtNum(it.qty||1)} × ${fmtNum(it.price||0)}${c.disc? ' — تخفیف '+fmtNum(c.disc) : ''}${c.tax? ' — مالیات '+fmtNum(c.tax) : ''} = ${fmtNum(c.total)}`; }).join('<br>')}<br>مجموع: ${fmtNum(sum.gross)}${cfg.discOn? '<br>تخفیف: '+fmtNum(sum.disc) : ''}${cfg.taxOn? '<br>مالیات: '+fmtNum(sum.tax) : ''}<br><b>مبلغ نهایی: ${fmtNum(sum.payable)}</b>${(state.saleModalNoteOverride||(editSaleObj&&editSaleObj.note))? '<br>توضیحات: '+String(state.saleModalNoteOverride||editSaleObj.note).replace(/</g,'&lt;') : ''}</div>

      </div>` });
}
async function saveSaleModal(){
  const day = document.getElementById('cal-date-day-sale').value;
  if(!day){ alert('تاریخ فروش را انتخاب کنید.'); return; }
  const customerId = state.saleModalCustomerId || document.getElementById('cc-sale-id').value;
  if(!customerId){ alert('مشتری را انتخاب کنید.'); return; }
  const cfg = state.saleCfg || {};
  const items = [];
  for(const row of saleRowEls()){
    const it = readSaleLine(+row.getAttribute('data-idx'));
    const product = PRODUCTS.find(p=>String(p.id)===String(it.productId));
    if(!(it.price>0)){ if(it.productId || it.serial.trim()){ alert(`ردیف ${faDigits(+row.getAttribute('data-idx')+1)}: مبلغ واحد را وارد کنید.`); return; } continue; }
    if(cfg.discPct && it.discount>100){ alert('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد.'); return; }
    items.push({ productId: it.productId||null, productName: product? product.name : (it.productName.trim()||'محصول'), serial:it.serial.trim(), price:it.price, qty:it.qty,
      discount: cfg.discOn? it.discount : 0, tax: cfg.taxOn? it.tax : 0 });
  }
  if(!items.length){ alert('حداقل یک ردیف با مبلغ واحد معتبر وارد کنید.'); return; }
  /* فروش بیش از موجودی فقط هشدار می‌دهد */
  const short = [], need = {};
  items.forEach(it=>{ const pr = invProduct(it.productId); if(pr && pr.isStock!==false) need[pr.id] = (need[pr.id]||0) + (+it.qty||0); });
  Object.entries(need).forEach(([pid, q])=>{
    let have = invAvailable(pid); if(have===null) return;
    if(state.saleModalEditId) have += saleItemsFor(state.saleModalEditId).filter(i=>+i.productId===+pid).reduce((s,i)=>s+(+i.qty||0), 0);
    if(q>have) short.push(`${invProduct(pid).name}: موجودی ${invQtyFmt(have)}، فروش ${invQtyFmt(q)}`);
  });
  if(short.length && !confirm(`موجودی کافی نیست:\n${short.join('\n')}\n\nفروش ثبت شود؟`)) return;
  try{
    const body = {
      customerId,
      ownerId: document.getElementById('sale-owner').value,
      year: document.getElementById('cal-date-year-sale').value,
      month: document.getElementById('cal-date-month-sale').value,
      day,
      productReason: document.getElementById('sale-product-reason').value,
      whyUsReason: document.getElementById('sale-why-us').value,
      note: (document.getElementById('sale-note')||{}).value || '',
      discountMode: cfg.discOn ? (cfg.discPct? 'percent' : 'amount') : '',
      taxMode: cfg.taxOn ? (cfg.taxPct? 'percent' : 'amount') : '',
      items,
    };
    if(state.saleModalEditId) body.id = state.saleModalEditId;
    const res = await saveSaleApi(body);
    const isEdit = !!state.saleModalEditId;
    showToast(isEdit? 'فروش به‌روزرسانی شد' : 'فروش ثبت شد');
    await Promise.all([loadCustomers(), loadSales(), INV.loaded ? null : loadStockLevels()]);
    INV_MEMO = null;
    state.saleModalEditId = isEdit ? state.saleModalEditId : res.id;
    render();
    return true;
  }catch(e){ alert(e.message || 'خطا در ثبت فروش'); }
}

/* ---- Tab: تبلیغات ---- */
function pageAds(){
  const key = 'ads';
  if(!state.adsRangeMode){
    state.adsRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.adsDateFrom = {year:today.year, month:MONTHS[0], day:'۱'};
    state.adsDateTo = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const list = MKT_ADS.filter(a=>{
    if(state.adsDateFrom && compareYMD(a.year,a.month,a.day, state.adsDateFrom.year,state.adsDateFrom.month,state.adsDateFrom.day) < 0) return false;
    if(state.adsDateTo && compareYMD(a.year,a.month,a.day, state.adsDateTo.year,state.adsDateTo.month,state.adsDateTo.day) > 0) return false;
    return true;
  });
  const dateStr = a => a.dayTo ? `${fmtDateShort(a.day,a.month,a.year)} تا ${fmtDateShort(a.dayTo,a.monthTo,a.yearTo)}` : fmtDateShort(a.day,a.month,a.year);
  const cols = [
    { id:'date', label:'تاریخ', width:150, sort:a=>`${a.year}${a.month}${a.day}`, filter:true, text:dateStr, cell:dateStr },
    { id:'title', label:'عنوان', strong:true, sort:a=>a.title, filter:true, text:a=>a.title||'', cell:a=>a.title||'—' },
    { id:'channel', label:'کانال بازاریابی', sort:a=>mktChannelName(a.channelId), filter:true, text:a=>mktChannelName(a.channelId), cell:a=>mktChannelName(a.channelId) },
    { id:'type', label:'روش تبلیغ', sort:a=>a.type, filter:true, text:a=>a.type||'', cell:a=>a.type||'—' },
    { id:'input', label:'ورودی', sort:a=>a.input||0, cell:a=>`<span class="num">${a.input? (fmtNum(a.input)+(a.inputType? ' '+a.inputType : '')) : '—'}</span>` },
    { id:'output', label:'خروجی', sort:a=>a.output||0, cell:a=>`<span class="num">${a.output? (fmtNum(a.output)+(a.outputType? ' '+a.outputType : '')) : '—'}</span>` },
    { id:'rate', label:'نرخ تبدیل', cell:a=>`<span class="num">${(a.input && a.output)? fmtPct(rate(a.output, a.input)) : '—'}</span>` },
    { id:'cost', label:'هزینه کل', sort:a=>a.cost, cell:a=>`<span class="num">${fmtNum(a.cost)}</span>` },
    { id:'costPer', label:'هزینه هر خروجی', cell:a=>`<span class="num">${a.output? (fmtNum(Math.round(a.cost/a.output))+' / '+(a.outputType||'خروجی')) : '—'}</span>` },
  ];
  return pageShell({ title:'تبلیغات', tools:`
      ${dateFilterDropdownHtml('ads')}
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadMktAdsSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('ads','گزارش تبلیغات')">${ICO.pdf}</button>
      ${dtSearchBoxHtml('ads', cols)}
      <button class="btn" onclick="openMktAdModal()">+ افزودن</button>
    `, body:`
  ${dentikTable(key, {
    cols, list, emptyText:'هنوز تبلیغی ثبت نشده',
    rowClick: a=>`editMktAd(${a.id})`,
  })}
  ` });
}
function changeAdsMonthFilter(sel){ state.adsMonthFilter = sel.value; render(); }
function changeAdsYearFilter(sel){ state.adsYearFilter = sel.value; render(); }
function campaignName(id){
  if(!id) return '';
  const proc = campaignProcess();
  const log = ACTIVITY_LOGS.find(l=>String(l.id)===String(id) && (!proc || l.activityId===proc.id));
  if(!log) return '';
  let data = {}; try{ data = JSON.parse(log.result||'{}'); }catch(e){}
  return runLogTitle(log);
}
/* لیست همهٔ اجراهای فرایند کمپین — خودِ کمپین‌ها، بعد از ادغام؛ هر آیتم {log, data, id, name} */
function campaignRunsList(){
  const proc = campaignProcess();
  if(!proc) return [];
  return ACTIVITY_LOGS.filter(l=>l.activityId===proc.id && l.result).map(l=>{
    let data={}; try{ data=JSON.parse(l.result); }catch(e){ data=null; }
    return data && !Array.isArray(data) && data.status ? { log:l, data, id:l.id, name: data.title || campaignName(l.id) } : null;
  }).filter(Boolean);
}
function resetAdFormDateState(){
  state.adFormRangeMode = null; state.adFormRangePickStart = null; state.adFormDateMenuOpen = false;
  state.adFormDateFrom = null; state.adFormDateTo = null;
}
function openMktAdModal(){
  state.mktAdModal = 'new';
  resetAdFormDateState();
  render();
}
function editMktAd(id){
  state.mktAdModal = id;
  resetAdFormDateState();
  const a = MKT_ADS.find(x=>x.id===id);
  if(a){
    if(a.year) state.adFormDateFrom = {year:a.year, month:a.month, day:a.day};
    if(a.yearTo) state.adFormDateTo = {year:a.yearTo, month:a.monthTo, day:a.dayTo};
    if(state.adFormDateFrom || state.adFormDateTo) state.adFormRangeMode = 'custom';
  }
  render();
}
function closeMktAdModal(){ state.mktAdModal = null; render(); }
function mktAdModalHtml(){
  if(!state.mktAdModal) return '';
  const isEdit = state.mktAdModal!=='new';
  const a = isEdit ? MKT_ADS.find(x=>x.id===state.mktAdModal) : null;
  const today = getCurrentPersianYMD();
  const fromY = a&&a.year? a.year : today.year, fromM = a&&a.month? a.month : today.month, fromD = a&&a.day? a.day : today.day;
  const toY = a&&a.yearTo? a.yearTo : '', toM = a&&a.monthTo? a.monthTo : '', toD = a&&a.dayTo? a.dayTo : '';
  if(isEdit && !a){ state.mktAdModal = null; return ''; }
  return stdFormHtml({ recordId: a? a.id : null, entity:'تبلیغ', isEdit:isEdit, name:a? (a.title||'') : '', formKey:'ad', onSave:`saveMktAdModal()`, onClose:'closeMktAdModal', onDelete:a? `deleteMktAd(${a.id})` : null, tools:`${isEdit?'':`<input type="file" id="ma-upload-input2" accept=".xlsx,.xls" style="display:none" onchange="handleMktAdsUpload(this)"/><button type="button" class="icon-only-btn" title="دانلود تمپلیت خام اکسل" onclick="downloadMktAdsTemplate()">${ICO.download}</button><button type="button" class="icon-only-btn" title="آپلود از اکسل" onclick="document.getElementById('ma-upload-input2').click()">${ICO.upload}</button>`}`, after:`${adTypeManagerModalHtml()}`, body:`
      <div class="field"><label>تاریخ تبلیغ</label>${dateFilterDropdownHtml('adForm')}</div>
      <div class="field"><label>عنوان تبلیغ</label><input id="ma-title" value="${a?a.title:nextSeqTitle('تبلیغات', MKT_ADS.map(x=>x.title))}" placeholder="مثلاً: کمپین نوروزی"/></div>
      <div class="field"><label>کانال بازاریابی</label><select id="ma-channel">
        <option value="">— انتخاب کانال بازاریابی —</option>
        ${MKT_CHANNELS.map(ch=>`<option value="${ch.id}" ${a&&a.channelId===String(ch.id)?'selected':''}>${ch.name}</option>`).join('')}
      </select></div>
      <div class="field"><label>روش تبلیغ</label><select id="ma-type" onchange="onAdTypeSelectChange(this.value)">
        <option value="">— انتخاب روش تبلیغ —</option>
        <option value="__manage__">+ مدیریت روش‌های تبلیغات</option>
        ${AD_TYPES_LIST.map(t=>`<option value="${t.name}" ${a&&a.type===t.name?'selected':''}>${t.name}</option>`).join('')}
      </select></div>
      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>ورودی</label><input id="ma-input" type="text" inputmode="numeric" value="${a&&a.input?fmtNum(a.input):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
          <div style="flex:1"><label>نوع ورودی</label><input id="ma-input-type" value="${a?a.inputType||'':''}" placeholder="مثلاً: نمایش، بازدید"/></div>
        </div>
      </div>
      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>خروجی</label><input id="ma-output" type="text" inputmode="numeric" value="${a&&a.output?fmtNum(a.output):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
          <div style="flex:1"><label>نوع خروجی</label><input id="ma-output-type" value="${a?a.outputType||'':''}" placeholder="مثلاً: فالوور، کلیک، مراجعه"/></div>
        </div>
      </div>
      <div class="field"><label>هزینه</label><input id="ma-cost" type="text" inputmode="numeric" value="${a&&a.cost?fmtNum(a.cost):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      <div class="field"><label>توضیحات</label><textarea id="ma-note">${a?a.note:''}</textarea></div>` });
}
function onAdTypeSelectChange(value){
  if(value==='__manage__'){ openAdTypeManager(); }
}
function openAdTypeManager(){ state.adTypeManagerOpen = true; render(); }
function closeAdTypeManager(){
  state.adTypeManagerOpen = false;
  render();
  const sel = document.getElementById('ma-type');
  if(sel && state.mktAdModal){ const a = MKT_ADS.find(x=>x.id===state.mktAdModal); sel.value = a? a.type : ''; }
}
async function deleteAdType(id){
  const t = AD_TYPES_LIST.find(x=>x.id===id); if(!t) return;
  if(!confirm(`روش تبلیغ «${t.name}» حذف شود؟`)) return;
  try{
    await deleteAdTypeApi(id);
    state.simpleForm = null;
    await Promise.all([loadAdTypes(), loadMktAds()]);
    render();
  }catch(e){ alert(e.message||'خطا'); }
}
async function saveMktAdModal(){
  const from = state.adFormDateFrom, to = state.adFormDateTo;
  if(!from){ alert('تاریخ تبلیغ را انتخاب کنید.'); return; }
  const typeVal = document.getElementById('ma-type').value;
  const body = {
    year: from.year,
    month: from.month,
    day: parseFa(from.day),
    yearTo: to ? to.year : '',
    monthTo: to ? to.month : '',
    dayTo: to ? parseFa(to.day) : '',
    title: document.getElementById('ma-title').value,
    channelId: document.getElementById('ma-channel').value,
    campaignId: '',
    type: typeVal==='__manage__' ? '' : typeVal,
    input: document.getElementById('ma-input').value ? parseFa(document.getElementById('ma-input').value) : '',
    inputType: document.getElementById('ma-input-type').value,
    cost: parseFa(document.getElementById('ma-cost').value),
    output: parseFa(document.getElementById('ma-output').value),
    outputType: document.getElementById('ma-output-type').value,
    note: document.getElementById('ma-note').value,
  };
  const isEdit = state.mktAdModal!=='new';
  if(isEdit) body.id = state.mktAdModal;
  try{
    await saveMktAdApi(body);
    showToast(isEdit? 'تبلیغ به‌روزرسانی شد' : 'تبلیغ ثبت شد');
    state.mktAdModal = null;
    await loadMktAds();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تبلیغ'); }
}
async function deleteMktAd(id){
  if(!confirm('این تبلیغ حذف شود؟')) return;
  try{ await deleteMktAdApi(id); await loadMktAds(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}

/* ---- Excel: کانال‌های بازاریابی ---- */
const CHANNEL_STATS_HEADER = ['ماه','تعداد بازدیدکننده','تعداد لید'];
function downloadChannelsSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  if(!MKT_CHANNELS.length){ showToast('هنوز کانال بازاریابی‌ای تعریف نشده'); return; }
  const year = state.mktEntryYear;
  const wb = XLSX.utils.book_new();
  MKT_CHANNELS.forEach(ch=>{
    const rows = MONTHS.map(m=>{ const s=channelStatFor(ch.id,year,m); return [m, s.visitors, s.leads]; });
    const ws = XLSX.utils.aoa_to_sheet([CHANNEL_STATS_HEADER, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, ch.name.slice(0,31));
  });
  XLSX.writeFile(wb, `dentik-کانال‌های‌بازاریابی-${year}.xlsx`);
}
function handleChannelsUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const year = state.mktEntryYear;
      const toSave = [];
      MKT_CHANNELS.forEach(ch=>{
        const sheetName = wb.SheetNames.find(n=> n===ch.name.slice(0,31));
        if(!sheetName) return;
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(ws, {header:1});
        const header = (rows[0]||[]).map(h=>String(h).trim());
        if(!CHANNEL_STATS_HEADER.every((h,i)=>header[i]===h) || rows.length<2) return;
        rows.slice(1).forEach(r=>{
          const monthName = String(r[0]||'').trim();
          if(MONTHS.includes(monthName)) toSave.push({channelId:ch.id, year, month:monthName, visitors:Number(r[1])||0, leads:Number(r[2])||0});
        });
      });
      if(!toSave.length){ alert('فرمت فایل با قالب کانال‌های بازاریابی مطابقت ندارد (نام شیت باید دقیقاً اسم کانال باشد).'); input.value=''; return; }
      for(const row of toSave){ await saveChannelStatApi(row); }
      input.value='';
      await loadChannelStats();
      showToast('اطلاعات از اکسل به‌روزرسانی شد');
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ---- Excel: مشتریان ---- */
const CUSTOMERS_HEADER = ['نام و نام‌خانوادگی','شماره تماس','شهر','آدرس','سال تولد','ماه تولد','روز تولد','سال آشنایی','ماه آشنایی','روز آشنایی','شیوه آشنایی','شغل','کد ملی','خصوصیات فردی'];
function downloadCustomersSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const list = DT_FILTERED_LISTS['persons'] || CUSTOMERS;
  const rows = list.map(c=>[c.name, c.phone||'', c.city||'', c.address||'', c.birthYear||'', c.birthMonth||'', c.birthDay||'', c.acqYear, c.acqMonth, c.acqDay, mktChannelName(c.channelId), c.occupation||'', c.nationalId||'', c.note||'']);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([CUSTOMERS_HEADER, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'اشخاص');
  XLSX.writeFile(wb, `dentik-اشخاص.xlsx`);
}
function downloadCustomersTemplate(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([CUSTOMERS_HEADER]);
  XLSX.utils.book_append_sheet(wb, ws, 'اشخاص');
  XLSX.writeFile(wb, `dentik-قالب-اشخاص.xlsx`);
}
function handleCustomersUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1});
      const header = (rows[0]||[]).map(h=>String(h).trim());
      if(!CUSTOMERS_HEADER.every((h,i)=>header[i]===h) || rows.length<2){ alert('فرمت فایل با قالب اشخاص مطابقت ندارد.'); input.value=''; return; }
      let saved=0, skipped=0;
      for(const r of rows.slice(1)){
        if(r.every(cell=>String(cell||'').trim()==='')) continue;
        const name = String(r[0]||'').trim();
        const acqYear = String(r[7]||'').trim(), acqMonth = String(r[8]||'').trim(), acqDay = String(r[9]||'').trim();
        const channelName = String(r[10]||'').trim();
        const channel = MKT_CHANNELS.find(c=>c.name===channelName);
        try{
          await saveCustomerApi({
            name, phone:String(r[1]||''), city:String(r[2]||''), address:String(r[3]||''),
            birthYear:String(r[4]||''), birthMonth:String(r[5]||''), birthDay:String(r[6]||''),
            acqYear, acqMonth, acqDay,
            channelId: channel? channel.id : '',
            occupation: String(r[11]||''), nationalId: String(r[12]||''),
            note: String(r[13]||''),
          });
          saved++;
        }catch(err){ skipped++; }
      }
      input.value='';
      await loadCustomers();
      showToast(fmtNum(saved) + ' شخص ثبت شد' + (skipped? (' ('+fmtNum(skipped)+' ردیف رد شد)') : ''));
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ---- Excel: تبلیغات ---- */
const MKT_ADS_HEADER = ['سال','ماه','روز','سال پایان','ماه پایان','روز پایان','عنوان','کانال بازاریابی','کمپین','نوع تبلیغات','ورودی','نوع ورودی','خروجی','نوع خروجی','هزینه','توضیحات'];
function downloadMktAdsSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const list = DT_FILTERED_LISTS['ads'] || MKT_ADS;
  const rows = list.map(a=>[a.year, a.month, a.day, a.yearTo||'', a.monthTo||'', a.dayTo||'', a.title||'', mktChannelName(a.channelId), campaignName(a.campaignId)||'', a.type||'', a.input||'', a.inputType||'', a.output, a.outputType||'', a.cost, a.note||'']);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([MKT_ADS_HEADER, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'تبلیغات');
  XLSX.writeFile(wb, `dentik-تبلیغات.xlsx`);
}
function downloadMktAdsTemplate(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([MKT_ADS_HEADER]);
  XLSX.utils.book_append_sheet(wb, ws, 'تبلیغات');
  XLSX.writeFile(wb, `dentik-قالب-تبلیغات.xlsx`);
}
function handleMktAdsUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1});
      const header = (rows[0]||[]).map(h=>String(h).trim());
      if(!MKT_ADS_HEADER.every((h,i)=>header[i]===h) || rows.length<2){ alert('فرمت فایل با قالب تبلیغات مطابقت ندارد.'); input.value=''; return; }
      let saved=0, skipped=0;
      const titles = MKT_ADS.map(x=>x.title); /* عنوان خالی = «تبلیغات N» مثل فرم تبلیغ */
      for(const r of rows.slice(1)){
        if(r.every(cell=>String(cell||'').trim()==='')) continue;
        const yr = String(r[0]||'').trim(), month=String(r[1]||'').trim(), day=String(r[2]||'').trim();
        const channelName = String(r[7]||'').trim();
        const channel = MKT_CHANNELS.find(c=>c.name===channelName);
        const campaignNm = String(r[8]||'').trim();
        const campaign = campaignNm ? campaignRunsList().find(x=>x.name===campaignNm) : null;
        try{
          await saveMktAdApi({
            year:yr, month, day,
            yearTo:String(r[3]||''), monthTo:String(r[4]||''), dayTo:String(r[5]||''),
            title: (()=>{ const t = String(r[6]||'').trim() || nextSeqTitle('تبلیغات', titles); titles.push(t); return t; })(), channelId: channel? channel.id : '', campaignId: campaign?campaign.id:'',
            type:String(r[9]||''), input:parseFa(r[10])||'', inputType:String(r[11]||''),
            output:parseFa(r[12])||0, outputType:String(r[13]||''), cost:parseFa(r[14])||0, note:String(r[15]||''),
          });
          saved++;
        }catch(err){ skipped++; }
      }
      input.value='';
      await loadMktAds();
      showToast(fmtNum(saved) + ' تبلیغ ثبت شد' + (skipped? (' ('+fmtNum(skipped)+' ردیف رد شد)') : ''));
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ======================= PAGE: MARKETING REPORTS (گزارش بازاریابی و فروش) ======================= */
function pageCustomerReports(){
  const year = state.customerReportYear;
  const tabs = `
  <div class="pg-tabs rep-tabs">
    <button class="chip-filter ${state.customerReportsTab==='comprehensive'?'active':''}" onclick="setCustomerReportsTab('comprehensive')">گزارش جامع</button>
    <button class="chip-filter ${state.customerReportsTab==='channels'?'active':''}" onclick="setCustomerReportsTab('channels')">کانال‌های بازاریابی</button>
    <button class="chip-filter ${state.customerReportsTab==='ads'?'active':''}" onclick="setCustomerReportsTab('ads')">تبلیغات</button>
  </div>`;
  const dateControls = `
    <select class="pg-ctl" onchange="changeCustomerReportYear(this)">${YEARS.map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select>
    <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadCustomerReportExcel()">${ICO.download}</button>
    <button class="icon-only-btn" title="دانلود PDF" onclick="downloadReportPDF()">${ICO.pdf}</button>
  `;

  let body = '';
  if(state.customerReportsTab==='comprehensive'){
    let totalLeads=0, totalWon=0, totalRevenue=0, totalPurchases=0, totalAdCost=0;
    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const rows = MONTHS.map(m=>{
      const leadCount = acqChannels.reduce((sum,ch)=> sum + channelStatFor(ch.id, year, m).leads, 0);
      const won = CUSTOMERS.filter(c=>c.acqYear===year && c.acqMonth===m && c.channelId && customerPurchases(c.id).length>0);
      const convRate = rate(won.length, leadCount);
      const purchasesThisMonth = PURCHASES.filter(p=>p.year===year && p.month===m);
      const revenue = purchasesThisMonth.reduce((s,p)=>s+p.amount,0);
      const avg = purchasesThisMonth.length? Math.round(revenue/purchasesThisMonth.length) : 0;
      const adCost = MKT_ADS.filter(a=>a.year===year && a.month===m).reduce((s,a)=>s+a.cost,0);
      const cpl = leadCount>0? Math.round(adCost/leadCount) : 0;
      const cpc = won.length>0? Math.round(adCost/won.length) : 0;
      totalLeads+=leadCount; totalWon+=won.length; totalRevenue+=revenue; totalPurchases+=purchasesThisMonth.length; totalAdCost+=adCost;
      return `<tr>
        <td style="font-weight:700">${m}</td>
        <td class="num">${fmtNum(leadCount)}</td>
        <td class="num">${fmtPct(convRate)}</td>
        <td class="num">${fmtNum(won.length)}</td>
        <td class="num">${purchasesThisMonth.length? fmtNum(avg):'—'}</td>
        <td class="num">${fmtNum(revenue)}</td>
        <td class="num">${fmtNum(adCost)}</td>
        <td class="num">${leadCount>0?fmtNum(cpl):'—'}</td>
        <td class="num">${won.length>0?fmtNum(cpc):'—'}</td>
      </tr>`;
    }).join('');
    const totalRow = `<tr style="font-weight:800">
      <td>جمع کل</td>
      <td class="num">${fmtNum(totalLeads)}</td>
      <td class="num">${fmtPct(rate(totalWon,totalLeads))}</td>
      <td class="num">${fmtNum(totalWon)}</td>
      <td class="num">${totalPurchases? fmtNum(Math.round(totalRevenue/totalPurchases)):'—'}</td>
      <td class="num">${fmtNum(totalRevenue)}</td>
      <td class="num">${fmtNum(totalAdCost)}</td>
      <td class="num">${totalLeads>0?fmtNum(Math.round(totalAdCost/totalLeads)):'—'}</td>
      <td class="num">${totalWon>0?fmtNum(Math.round(totalAdCost/totalWon)):'—'}</td>
    </tr>`;
    const nowStamp = getCurrentPersianYMD();
    body = `
    <div class="card card-pad">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">گزارش جامع — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>تعداد لید</th><th>نرخ تبدیل</th><th>تعداد مشتری</th><th>میانگین سبد فروش</th><th>مبلغ فروش</th><th>هزینه تبلیغات</th><th>هزینه جذب لید</th><th>هزینه جذب مشتری</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot>${totalRow}</tfoot>
        </table>
      </div>
      <div style="font-size:11.5px;color:var(--ink-faint);margin-top:10px">(تاریخ به‌روزرسانی: ${fmtDate(nowStamp.day,nowStamp.month,nowStamp.year)})</div>
    </div>`;
  }

  else if(state.customerReportsTab==='channels'){
    const chYearTotals = {};
    MKT_CHANNELS.forEach(ch=> chYearTotals[ch.id] = {visitors:0, leads:0, customers:0, revenue:0, adCost:0});

    const bodyRows = MONTHS.map(m=>{
      return MKT_CHANNELS.map((ch,idx)=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqMonth===m && c.acqYear===year);
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m).reduce((s2,a)=>s2+a.cost,0);
        const convRate = rate(won.length, s.visitors);
        const roi = revenue>0 ? Math.round((adCost/revenue)*1000)/10 : null;
        chYearTotals[ch.id].visitors += s.visitors; chYearTotals[ch.id].leads += s.leads;
        chYearTotals[ch.id].customers += won.length; chYearTotals[ch.id].revenue += revenue; chYearTotals[ch.id].adCost += adCost;
        const bTop = idx===0 ? 'border-top:1px solid #ddd;' : '';
        const bBottom = idx===MKT_CHANNELS.length-1 ? 'border-bottom:1px solid #ddd;' : '';
        const bs = bTop+bBottom;
        return `<tr>
          ${idx===0 ? `<td style="font-weight:700;${bs}" rowspan="${MKT_CHANNELS.length}">${m}</td>` : ''}
          <td style="font-weight:700;${bs}">${ch.name}</td>
          <td class="num" style="${bs}">${fmtNum(s.visitors)}</td>
          <td class="num" style="${bs}">${fmtNum(s.leads)}</td>
          <td class="num" style="${bs}">${fmtNum(won.length)}</td>
          <td class="num" style="${bs}">${fmtNum(revenue)}</td>
          <td class="num" style="${bs}">${fmtPct(convRate)}</td>
          <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
        </tr>`;
      }).join('');
    }).join('');

    const totalRows = MKT_CHANNELS.map((ch,idx)=>{
      const t = chYearTotals[ch.id];
      const convRate = rate(t.customers, t.visitors);
      const roi = t.revenue>0 ? Math.round((t.adCost/t.revenue)*1000)/10 : null;
      return `<tr style="font-weight:800">
        ${idx===0 ? `<td rowspan="${MKT_CHANNELS.length}">جمع کل</td>` : ''}
        <td>${ch.name}</td>
        <td class="num">${fmtNum(t.visitors)}</td>
        <td class="num">${fmtNum(t.leads)}</td>
        <td class="num">${fmtNum(t.customers)}</td>
        <td class="num">${fmtNum(t.revenue)}</td>
        <td class="num">${fmtPct(convRate)}</td>
        <td class="num">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    const perChannelTables = MKT_CHANNELS.map(ch=>{
      let ty={visitors:0,leads:0,customers:0,revenue:0,adCost:0};
      const rows = MONTHS.map(m=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqMonth===m && c.acqYear===year);
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m).reduce((s2,a)=>s2+a.cost,0);
        const convRate = rate(won.length, s.visitors);
        const roi = revenue>0 ? Math.round((adCost/revenue)*1000)/10 : null;
        ty.visitors+=s.visitors; ty.leads+=s.leads; ty.customers+=won.length; ty.revenue+=revenue; ty.adCost+=adCost;
        return `<tr>
          <td style="font-weight:700">${m}</td>
          <td class="num">${fmtNum(s.visitors)}</td>
          <td class="num">${fmtNum(s.leads)}</td>
          <td class="num">${fmtNum(won.length)}</td>
          <td class="num">${fmtPct(convRate)}</td>
          <td class="num">${fmtNum(revenue)}</td>
          <td class="num">${roi===null?'—':fmtPct(roi)}</td>
        </tr>`;
      }).join('');
      const tConvRate = rate(ty.customers, ty.visitors);
      const tRoi = ty.revenue>0 ? Math.round((ty.adCost/ty.revenue)*1000)/10 : null;
      return `
      <div class="card card-pad" style="margin-top:16px">
        <div style="font-size:19px;font-weight:800;margin-bottom:14px">کانال بازاریابی ${ch.name}</div>
        <div class="xlsx-wrap">
          <table class="xlsx white-table clean-table compact">
            <thead><tr><th>ماه</th><th>بازدیدکننده</th><th>لید</th><th>مشتری</th><th>نرخ تبدیل</th><th>مبلغ فروش</th><th>ROI</th></tr></thead>
            <tbody>${rows}</tbody>
            <tfoot><tr style="font-weight:800">
              <td>جمع کل</td>
              <td class="num">${fmtNum(ty.visitors)}</td>
              <td class="num">${fmtNum(ty.leads)}</td>
              <td class="num">${fmtNum(ty.customers)}</td>
              <td class="num">${fmtPct(tConvRate)}</td>
              <td class="num">${fmtNum(ty.revenue)}</td>
              <td class="num">${tRoi===null?'—':fmtPct(tRoi)}</td>
            </tr></tfoot>
          </table>
        </div>
      </div>`;
    }).join('');

    body = `
    ${channelsSystemFlowHtml(year)}
    <div class="card card-pad">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">کانال‌های بازاریابی — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>کانال</th><th>بازدیدکننده</th><th>لید</th><th>مشتری</th><th>مبلغ فروش</th><th>نرخ تبدیل</th><th>ROI</th></tr></thead>
          <tbody>${MKT_CHANNELS.length ? bodyRows : `<tr><td colspan="8" style="color:var(--ink-faint)">کانالی تعریف نشده</td></tr>`}</tbody>
          ${MKT_CHANNELS.length ? `<tfoot>${totalRows}</tfoot>` : ''}
        </table>
      </div>
    </div>
    ${perChannelTables}
    `;
  }

  else if(state.customerReportsTab==='ads'){
    const rows = MONTHS.map(m=>{
      const adsThisMonth = MKT_ADS.filter(a=>a.year===year && a.month===m);
      const cost = adsThisMonth.reduce((s,a)=>s+a.cost,0);
      const channelIdsWithAds = [...new Set(adsThisMonth.map(a=>a.channelId))];
      const leadCount = channelIdsWithAds.reduce((sum,chId)=> sum + channelStatFor(chId, year, m).leads, 0);
      const cpl = leadCount>0? Math.round(cost/leadCount) : 0;
      const custIdsFromAdChannels = CUSTOMERS.filter(c=> channelIdsWithAds.includes(c.channelId)).map(c=>c.id);
      const salesThisMonth = SALES.filter(s=> s.year===year && s.month===m && custIdsFromAdChannels.includes(s.customerId));
      const revenue = salesThisMonth.reduce((sum,s)=>sum+saleTotal(s.id),0);
      const roi = revenue>0? Math.round((cost/revenue)*1000)/10 : null;
      return `<tr>
        <td style="font-weight:700">${m}</td>
        <td class="num">${fmtNum(cost)}</td>
        <td class="num">${fmtNum(leadCount)}</td>
        <td class="num">${leadCount>0?fmtNum(cpl):'—'}</td>
        <td class="num">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const chYearTotals = {};
    acqChannels.forEach(ch=> chYearTotals[ch.id] = {cost:0, leads:0, revenue:0});
    const channelBodyRows = MONTHS.map(m=>{
      return acqChannels.map((ch,idx)=>{
        const adsForChMonth = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m);
        const cost = adsForChMonth.reduce((s,a)=>s+a.cost,0);
        const leadCount = channelStatFor(ch.id, year, m).leads;
        const cpl = leadCount>0? Math.round(cost/leadCount) : 0;
        const custIdsForCh = CUSTOMERS.filter(c=>c.channelId===String(ch.id)).map(c=>c.id);
        const salesThisMonth = SALES.filter(s=> s.year===year && s.month===m && custIdsForCh.includes(s.customerId));
        const revenue = salesThisMonth.reduce((sum,s)=>sum+saleTotal(s.id),0);
        const roi = revenue>0? Math.round((cost/revenue)*1000)/10 : null;
        chYearTotals[ch.id].cost += cost; chYearTotals[ch.id].leads += leadCount; chYearTotals[ch.id].revenue += revenue;
        const bTop = idx===0 ? 'border-top:1px solid rgba(0,0,0,.05);' : '';
        const bBottom = idx===acqChannels.length-1 ? 'border-bottom:1px solid rgba(0,0,0,.05);' : '';
        const bs = bTop+bBottom;
        return `<tr>
          ${idx===0 ? `<td style="font-weight:700;${bs}" rowspan="${acqChannels.length}">${m}</td>` : ''}
          <td style="font-weight:700;${bs}">${ch.name}</td>
          <td class="num" style="${bs}">${fmtNum(cost)}</td>
          <td class="num" style="${bs}">${fmtNum(leadCount)}</td>
          <td class="num" style="${bs}">${leadCount>0?fmtNum(cpl):'—'}</td>
          <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
        </tr>`;
      }).join('');
    }).join('');
    const channelTotalRows = acqChannels.map((ch,idx)=>{
      const t = chYearTotals[ch.id];
      const cpl = t.leads>0? Math.round(t.cost/t.leads) : 0;
      const roi = t.revenue>0? Math.round((t.cost/t.revenue)*1000)/10 : null;
      const bTop = idx===0 ? 'border-top:1px solid rgba(0,0,0,.05);' : '';
      const bBottom = idx===acqChannels.length-1 ? 'border-bottom:1px solid rgba(0,0,0,.05);' : '';
      const bs = bTop+bBottom;
      return `<tr>
        ${idx===0 ? `<td style="${bs}" rowspan="${acqChannels.length}">جمع کل سال</td>` : ''}
        <td style="${bs}">${ch.name}</td>
        <td class="num" style="${bs}">${fmtNum(t.cost)}</td>
        <td class="num" style="${bs}">${fmtNum(t.leads)}</td>
        <td class="num" style="${bs}">${t.leads>0?fmtNum(cpl):'—'}</td>
        <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    body = `
    <div class="card card-pad">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">گزارش تبلیغات — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>هزینه تبلیغات</th><th>تعداد لید</th><th>هزینه هر لید</th><th>ROI</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
    <div class="card card-pad" style="margin-top:16px">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">تبلیغات به تفکیک کانال — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>کانال</th><th>هزینه تبلیغات</th><th>تعداد لید</th><th>هزینه هر لید</th><th>ROI</th></tr></thead>
          <tbody>${channelBodyRows || `<tr><td colspan="6" style="color:var(--ink-faint)">کانال جذبی تعریف نشده</td></tr>`}</tbody>
          <tfoot>${channelTotalRows}</tfoot>
        </table>
      </div>
    </div>
    `;
  }

  return pageShell({ title:'گزارش بازاریابی و فروش', tools:dateControls, body:`<div class="rep-box">${tabs}${body}</div>` });
}
function setCustomerReportsTab(t){ state.customerReportsTab = t; render(); }
function changeCustomerReportYear(sel){ state.customerReportYear = sel.value; render(); }

/* ======================= PAGE: MEETINGS (صورتجلسات) ======================= */
function pageMeetings(){
  const dept = state.meetingsFilterDept;
  if(!state.meetingsRangeMode){
    state.meetingsRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.meetingsDateFrom = {year:today.year, month:MONTHS[0], day:'۱'};
    state.meetingsDateTo = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const list = MEETINGS.filter(m=>{
    if(dept!=='all' && m.department!==dept) return false;
    if(state.meetingsDateFrom && compareYMD(m.year,m.month,m.day, state.meetingsDateFrom.year,state.meetingsDateFrom.month,state.meetingsDateFrom.day) < 0) return false;
    if(state.meetingsDateTo && compareYMD(m.year,m.month,m.day, state.meetingsDateTo.year,state.meetingsDateTo.month,state.meetingsDateTo.day) > 0) return false;
    return true;
  }).sort((a,b)=> compareYMD(b.year,b.month,b.day, a.year,a.month,a.day));
  const toggleExpand = id => `toggleMeetingRowExpand(${id})`;
  const attendeeNames = m => m.attendees.map(uid=>{ const u=userById(uid); return u?u.fullName:null; }).filter(Boolean).join('، ');
  const actionsOf = m => MEETING_ACTIONS.filter(a=>a.meetingId===m.id);
  const cols = [
    { id:'date', label:'تاریخ', strong:true, cell:m=>fmtDateShort(m.day,m.month,m.year) },
    { id:'title', label:'عنوان', strong:true, filter:true, text:m=>m.title||'', cell:m=>m.title||'—' },
    { id:'attendees', label:'حاضرین در جلسه', align:'right', filter:true, text:attendeeNames, cell:m=>attendeeNames(m)||'—' },
    { id:'count', label:'تعداد تسک', cell:m=>`<span class="num">${fmtNum(actionsOf(m).length)}</span>` },
    { id:'tasks', label:'تسک‌ها', cell:m=>`<span onclick="event.stopPropagation()"><button class="icon-only-btn" title="تسک‌ها" style="width:28px;height:24px" onclick="toggleMeetingTasks(${m.id})">${state.meetingTasksOpenId===m.id?'−':(ICO.plus||'+')}</button></span>` },
  ];
  const expandHtml = m => {
    const showRow = state.meetingExpandedId===m.id, showTasks = state.meetingTasksOpenId===m.id;
    if(!showRow && !showTasks) return '';
    const actions = actionsOf(m);
    const tcols = [
      { id:'t', label:'شرح تسک', align:'right', cell:a=>a.title||a.description },
      { id:'o', label:'مسئول', cell:a=>{ const o=userById(a.ownerId); return o?o.fullName:'—'; } },
      { id:'s', label:'زمان‌بندی', cell:a=>scheduleLabel(a) },
      { id:'st', label:'وضعیت', cell:a=>actionStatusBadge(a.status) },
    ];
    return `${showRow ? `<div class="dt-expand-pad">${m.summary || '<span style="color:var(--ink-faint)">بدون خلاصه</span>'}</div>` : ''}
      ${showTasks ? `${dentikTable('meetingTasks', { nested:true, cols:tcols, list:actions, paging:false, menu:false, emptyText:'تسکی ثبت نشده', rowClick:a=>`event.stopPropagation();openActionDetail(${a.id})` })}
        <div style="padding:8px 14px 10px"><button class="btn-add" title="تسک جدید" style="width:30px;height:30px;border-radius:8px" onclick="event.stopPropagation();openMeetingActionModalFor(${m.id})">${ICO.plus}</button></div>` : ''}`;
  };
  return pageShell({ title:'صورتجلسات', tools:`
      ${dateFilterDropdownHtml('meetings')}
      ${pgSelectHtml('meetDept', [['all','همهٔ واحدها'], ...DEPARTMENTS.map(d=>[d,d])], dept, "changeMeetingsFilterDept('%V%')")}
      ${dtSearchBoxHtml('meetings', cols)}
      <button class="btn" onclick="openMeetingModal()">+ افزودن</button>`, body:`
  ${dentikTable('meetings', {
    cols, list, paging:false, emptyText:'جلسه‌ای برای این فیلتر یافت نشد', expandHtml,
    rowClick: m=>`editMeeting(${m.id})`,
  })}
  ` });
}
function toggleMeetingTasks(id){ state.meetingTasksOpenId = state.meetingTasksOpenId===id ? null : id; render(); }
function toggleMeetingRowExpand(id){ state.meetingExpandedId = state.meetingExpandedId===id ? null : id; render(); }
function openMeetingActionModalFor(meetingId){
  state.actionOriginType = 'meeting'; state.actionOriginId = meetingId;
  state.meetingActionModal = 'new';
  render();
}
function changeMeetingsFilterDept(v){ state.meetingsFilterDept = v; render(); }
function changeMeetingsFilterYear(sel){ state.meetingsFilterYear = sel.value; render(); }
function changeMeetingsFilterMonth(sel){ state.meetingsFilterMonth = sel.value; render(); }
function openMeetingModal(){ state.meetingModal = 'new'; render(); }
function closeMeetingModal(){ state.meetingModal = null; render(); }
function meetingModalHtml(){
  if(!state.meetingModal) return '';
  const isEdit = state.meetingModal!=='new';
  const m = isEdit ? MEETINGS.find(x=>x.id===state.meetingModal) : null;
  const selectedAttendees = m ? m.attendees : [];
  const today = getCurrentPersianYMD();
  const mYear = m&&m.year? m.year : today.year, mMonth = m&&m.month? m.month : today.month, mDay = m&&m.day? m.day : today.day;
  if(isEdit && !m){ state.meetingModal = null; return ''; }
  return stdFormHtml({ recordId: m? m.id : null, entity:'جلسه', isEdit:isEdit, name:m? (m.title||'') : '', formKey:'meeting', width:460, onSave:`saveMeetingModal()`, onClose:'closeMeetingModal', onDelete:m? `deleteMeeting(${m.id})` : null, body:`
      <div class="field"><label>عنوان جلسه</label><input id="mt-title" value="${m?m.title:''}" placeholder="مثلاً: جلسهٔ هفتگی بازاریابی"/></div>
      <div class="field"><label>تاریخ جلسه</label>${calendarPopupHtml('mt-date', mYear, mMonth, mDay)}</div>
      <div class="field"><label>واحد</label><select id="mt-dept">${DEPARTMENTS.map(d=>`<option ${m&&m.department===d?'selected':''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label>حاضرین</label>
        <div class="sf-checks">${APP_USERS.map(u=>`<label><input type="checkbox" class="mt-attendee-cb" value="${u.id}" ${selectedAttendees.includes(u.id)?'checked':''}/> ${u.fullName}</label>`).join('')}</div>
      </div>
      <div class="field"><label>خلاصهٔ جلسه</label><textarea id="mt-summary" style="height:90px">${m?m.summary:''}</textarea></div>` });
}
async function saveMeetingModal(){
  const day = document.getElementById('cal-date-day-mt-date').value.trim();
  if(!day){ alert('روز جلسه را وارد کنید.'); return; }
  const attendees = Array.from(document.querySelectorAll('.mt-attendee-cb:checked')).map(cb=>cb.value);
  const body = {
    year: document.getElementById('cal-date-year-mt-date').value,
    month: document.getElementById('cal-date-month-mt-date').value,
    day: fmtNum(parseFa(day)),
    department: document.getElementById('mt-dept').value,
    title: document.getElementById('mt-title').value,
    attendees: attendees.join(','),
    summary: document.getElementById('mt-summary').value,
  };
  const isEdit = state.meetingModal!=='new';
  if(isEdit) body.id = state.meetingModal;
  try{
    const res = await saveMeetingApi(body);
    showToast(isEdit? 'جلسه به‌روزرسانی شد' : 'جلسه ثبت شد');
    state.meetingModal = null;
    await loadMeetings();
    if(!isEdit && res && res.id) state.meetingExpandedId = res.id;
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت جلسه'); }
}
async function deleteMeeting(id){
  if(!confirm('این جلسه و همهٔ تسک‌ها آن حذف شود؟')) return;
  try{ await deleteMeetingApi(id); await Promise.all([loadMeetings(), loadMeetingActions()]); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function openMeetingDetail(id){ state.meetingDetailId = id; render(); }
function closeMeetingDetail(){ state.meetingDetailId = null; render(); }
function editMeeting(id){ state.meetingModal = id; render(); }
function pageMeetingDetail(id, editable){
  const m = MEETINGS.find(x=>x.id===id);
  if(!m) return `<div class="page-title-top">صورتجلسه یافت نشد</div>`;
  const actions = MEETING_ACTIONS.filter(a=>a.meetingId===id);
  const attendeeNames = m.attendees.map(uid=>{ const u=userById(uid); return u?u.fullName:null; }).filter(Boolean).join('، ');
  const rows = actions.map(a=>{
    const owner = userById(a.ownerId);
    return `<tr>
      <td style="text-align:right;padding-right:10px">${a.title||a.description}</td>
      <td>${owner?owner.fullName:'—'}</td>
      <td>${scheduleLabel(a)}</td>
      <td>${actionStatusBadge(a.status)}</td>
      <td><button class="chip-filter" style="padding:5px 10px;font-size:11px" onclick="openActionDetail(${a.id})">مشاهده</button></td>
      ${editable ? `<td style="text-align:center"><button class="icon-only-btn" style="width:32px;height:32px" onclick="editMeetingAction(${a.id})">${ICO.edit}</button></td>` : ''}
      ${editable ? `<td style="text-align:center"><button class="icon-only-btn" style="width:32px;height:32px" onclick="deleteMeetingAction(${a.id})">${ICO.trash}</button></td>` : ''}
    </tr>`;
  }).join('');
  return `
  <a class="back-link" href="#" onclick="event.preventDefault();closeMeetingDetail()">‹ بازگشت به فهرست</a>
  <div class="toolbar-row" style="margin-bottom:14px">
    <div class="page-title-top" style="margin:0">${m.title || 'صورتجلسه'}</div>
  </div>
  <div class="card card-pad">
    <div style="display:flex;gap:24px;flex-wrap:wrap;margin-bottom:14px;font-size:13px;color:var(--ink-soft)">
      <div><b>تاریخ:</b> ${fmtDate(m.day,m.month,m.year)}</div>
      <div><b>واحد:</b> ${m.department}</div>
      <div><b>حاضرین:</b> ${attendeeNames||'—'}</div>
    </div>
    ${m.summary? `<div style="font-size:13.5px;line-height:1.9">${m.summary}</div>` : ''}
  </div>
  <div class="toolbar-row" style="margin-top:20px">
    <div style="font-size:19px;font-weight:800">تسک‌ها</div>
    ${editable? `<button class="btn" onclick="openMeetingActionModal()">+ تسک جدید</button>` : ''}
  </div>
  <div class="card" style="overflow:hidden">
    <div class="xlsx-wrap">
      <table class="xlsx">
        <thead><tr><th style="text-align:right">شرح تسک</th><th>مسئول</th><th>زمان‌بندی</th><th>وضعیت</th><th></th>${editable?'<th></th><th></th>':''}</tr></thead>
        <tbody>${rows || `<tr><td colspan="${editable?7:5}" style="color:var(--ink-faint)">تسکی ثبت نشده</td></tr>`}</tbody>
      </table>
    </div>
  </div>
  `;
}
function openMeetingActionModal(){ state.meetingActionModal = 'new'; delete state['cf_ma2_dateTime']; delete state['ma2-dateCalPick']; resetScheduleField('ma2-sched'); render(); }
function openActionModalWithOrigin(type, id){ state.actionOriginType = type; state.actionOriginId = id; state.meetingActionModal = 'new'; render(); }
function quickAddActionForMeeting(meetingId){
  state.page = 'meetingActionsAdmin';
  state.actionOriginType = 'meeting'; state.actionOriginId = meetingId;
  state.meetingActionModal = 'new';
  render();
}
function editMeetingAction(id){
  state.meetingActionModal = id;
  delete state['ma2-dateCalPick'];
  resetScheduleField('ma2-sched');
  render();
}
function closeMeetingActionModal(){ state.meetingActionModal = null; state.actionOriginType = null; state.actionOriginId = null; resetScheduleField('ma2-sched'); render(); }
const ORIGIN_TYPE_LABEL = { none:'مستقل', meeting:'صورت‌جلسه', objective:'هدف (KR)' };
function originTargetOptionsHtml(type, selectedId){
  if(type==='meeting') return MEETINGS.map(m=>`<option value="${m.id}" ${String(selectedId)===String(m.id)?'selected':''}>${m.title||m.department} — ${fmtDate(m.day,m.month,m.year)}</option>`).join('') || '<option value="">—</option>';
  if(type==='process') return PROCESSES.map(p=>`<option value="${p.id}" ${String(selectedId)===String(p.id)?'selected':''}>${p.title}</option>`).join('') || '<option value="">—</option>';
  if(type==='objective') return OKR_KRS.map(kr=>{ const obj=OKR_OBJECTIVES.find(o=>o.id===kr.objectiveId); return `<option value="${kr.id}" ${String(selectedId)===String(kr.id)?'selected':''}>${obj?obj.title:''} ← ${kr.title}</option>`; }).join('') || '<option value="">—</option>';
  return '';
}
function toggleOriginPicker(type){
  document.getElementById('ma-origin-target-wrap').style.display = type==='none' ? 'none' : '';
  document.getElementById('ma2-origintarget').innerHTML = originTargetOptionsHtml(type, null);
}
function meetingActionModalHtml(){
  if(!state.meetingActionModal) return '';
  const isEdit = state.meetingActionModal!=='new';
  const a = isEdit ? MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal) : null;
  const meeting = (state.actionOriginType==='meeting' && state.actionOriginId) ? MEETINGS.find(m=>m.id===state.actionOriginId) : null;

  let originType = 'none', originId = null;
  if(a){ originType = a.originType || 'none'; originId = a.meetingId || a.processId || a.krId || null; }
  else if(state.actionOriginType){ originType = state.actionOriginType; originId = state.actionOriginId; }
  else if(meeting){ originType = 'meeting'; originId = meeting.id; }

  return stdFormHtml({ recordId: a? a.id : null, entity:'تسک', isEdit, name: a? (a.title||a.description) : '', formKey:'task',
    onSave:'saveMeetingActionModal()', onClose:'closeMeetingActionModal', onDelete: a? `deleteMeetingAction(${a.id})` : null, body:`
      <input type="hidden" id="ma2-origintype" value="${originType}"/>
      <input type="hidden" id="ma2-origintarget" value="${originId||''}"/>
      <div class="field"><label>عنوان تسک</label><input id="ma2-title" value="${a?a.title||'':''}" placeholder="مثلاً: طراحی بنر کمپین"/></div>
      <div class="field"><label>شرح تسک</label><textarea id="ma2-desc" placeholder="نحوهٔ انجام، نتیجهٔ نهایی قابل‌قبول، فرمت، اندازه، سایز، ساختار خروجی و ...">${a?a.description:''}</textarea></div>
      <div class="field"><label>مسئول</label><select id="ma2-owner">${APP_USERS.map(u=>`<option value="${u.id}" ${(a? a.ownerId===u.id : String(state.authUser.id)===String(u.id))?'selected':''}>${u.fullName}</option>`).join('')}</select></div>
      <div class="field"><label>زمان انجام</label>${scheduleFieldHtml('ma2-sched', a, { types:TASK_SCHEDULE_TYPES })}</div>` });
}
async function saveMeetingActionModal(){
  const title = document.getElementById('ma2-title').value.trim();
  if(!title){ alert('عنوان تسک را وارد کنید.'); return; }
  const isEdit = state.meetingActionModal!=='new';
  const existing = isEdit ? MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal) : null;
  const originType = document.getElementById('ma2-origintype').value;
  const originTarget = originType==='none' ? null : document.getElementById('ma2-origintarget').value;
  const ownerId = document.getElementById('ma2-owner').value;
  const ownerUser = APP_USERS.find(u=>String(u.id)===String(ownerId));
  const ownerChanged = !existing || String(existing.ownerId)!==String(ownerId);
  const department = ownerChanged ? ((ownerUser && ownerUser.department) || (existing && existing.department) || DEPARTMENTS[0]) : (existing.department || DEPARTMENTS[0]);
  const sched = readScheduleField('ma2-sched');
  const body = Object.assign({
    originType: originType==='none' ? (existing? existing.originType : null) : originType,
    meetingId: originType==='meeting' ? originTarget : (existing? existing.meetingId : null),
    processId: originType==='process' ? originTarget : (existing? existing.processId : null),
    krId: originType==='objective' ? originTarget : (existing? existing.krId : null),
    sourceActivityId: existing ? existing.sourceActivityId : null,
    department,
    title,
    description: document.getElementById('ma2-desc').value,
    protocol: existing ? (existing.protocol||'') : '',
    checklist: existing ? existing.checklist : '',
    kpi: existing ? (existing.kpi||'') : '',
    ownerId,
    observerId: existing ? (existing.observerId||'') : '',
    stepOrder: originType==='process' ? (existing? existing.stepOrder : (MEETING_ACTIONS.filter(x=>x.processId===Number(originTarget)).length+1)) : null,
    status: existing ? existing.status : 'pending',
  }, sched);
  if(isEdit) body.id = state.meetingActionModal;
  try{
    await saveMeetingActionApi(body);
    showToast(isEdit? 'تسک به‌روزرسانی شد' : 'تسک اضافه شد');
    state.meetingActionModal = null;
    state.actionOriginType = null; state.actionOriginId = null;
    resetScheduleField('ma2-sched');
    await loadMeetingActions();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تسک'); }
}
function isTaskDelegated(a){ return !!a.originType; }
/* حذف تسک: تسکِ ارجاعی (فرایند/جلسه/هدف) هرگز؛ تسکی که کاربر خودش ساخته همیشه؛ تسکِ دیگران فقط با دسترسی «حذف تسک دیگران» */
function canDeleteTask(id){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(!a || isTaskDelegated(a)) return false;
  if(a.createdBy && state.authUser && a.createdBy===String(state.authUser.id)) return true;
  return can('meetingActionsAdmin','delete');
}
async function deleteMeetingAction(id){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(a && isTaskDelegated(a)){ alert('این تسک از جای دیگری ارجاع داده شده و قابل حذف نیست.'); return; }
  if(!confirm('این تسک حذف شود؟')) return;
  try{ await deleteMeetingActionApi(id); if(state.meetingActionModal===id) closeMeetingActionModal(); await loadMeetingActions(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
async function quickSetActionStatus(id, status){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(!a) return;
  try{
    await saveMeetingActionApi({
      id, originType:a.originType, meetingId:a.meetingId, processId:a.processId, krId:a.krId, sourceActivityId:a.sourceActivityId,
      department:a.department, title:a.title, description:a.description, protocol:a.protocol, checklist:a.checklist, kpi:a.kpi,
      ownerId:a.ownerId, observerId:a.observerId, stepOrder:a.stepOrder, scheduleType:a.scheduleType,
      schYear:a.schYear, schMonth:a.schMonth, schDay:a.schDay, weekday:a.weekday, monthDay:a.monthDay, status,
    });
    a.status = status;
    a.doneAt = status==='done' ? (a.doneAt || new Date().toISOString()) : '';
    render();
  }catch(e){ showToast('خطا در تغییر وضعیت'); }
}
function openActionDetail(id){ state.actionDetailId = id; render(); }
function closeActionDetail(){ state.actionDetailId = null; state.taskProtocolOpen = false; render(); }
function actionOriginLabel(a){
  if(a.originType==='meeting' && a.meetingId){ const m=MEETINGS.find(x=>x.id===a.meetingId); return m? `صورت‌جلسهٔ «${m.title||m.department}» — ${fmtDate(m.day,m.month,m.year)}` : 'صورت‌جلسه (حذف‌شده)'; }
  if(a.originType==='process' && a.processId){ const p=PROCESSES.find(x=>x.id===a.processId); return p? `فرایند «${p.title}»` : 'فرایند (حذف‌شده)'; }
  if(a.originType==='activity_process' && a.sourceActivityId){ const step=ACTIVITIES.find(x=>x.id===a.sourceActivityId); const proc=step?(step.parentId?ACTIVITIES.find(x=>x.id===step.parentId):step):null; return proc? `فرایند «${proc.title}»` : 'فرایند (حذف‌شده)'; }
  if(a.originType==='objective' && a.krId){ const kr=OKR_KRS.find(x=>x.id===a.krId); const obj=kr?OKR_OBJECTIVES.find(o=>o.id===kr.objectiveId):null; return kr? `هدف «${obj?obj.title:''}» ← ${kr.title}` : 'هدف (حذف‌شده)'; }
  return 'ثبت مستقیم';
}
function taskSourceStep(a){ return a.originType==='activity_process' && a.sourceActivityId ? (ACTIVITIES.find(x=>x.id===a.sourceActivityId)||null) : null; }
function taskDefinition(a){
  const step = taskSourceStep(a);
  if(step) return { protocol:activityProtocol(step), checklist:checklistItems(step), fields:activityFormFields(step) };
  let cl = []; try{ const v = JSON.parse(a.checklist||'[]'); if(Array.isArray(v)) cl = v; }catch(e){}
  return { protocol:a.description||'', checklist:cl, fields:[] };
}
async function setTaskStatus(id, status){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(!a) return;
  if(status==='done'){
    const def = taskDefinition(a);
    const missing = validateFields(def.fields, taskFormData(a).fieldValues);
    if(missing){ alert(`فیلد «${missing}» اجباری است و باید پر شود.`); return; }
  }
  await quickSetActionStatus(id, status);
}
function openTaskProtocol(){ state.taskProtocolOpen = true; render(); }
function closeTaskProtocol(){ state.taskProtocolOpen = false; render(); }
function actionDetailModalHtml(){
  if(!state.actionDetailId) return '';
  const a = MEETING_ACTIONS.find(x=>x.id===state.actionDetailId);
  if(!a) return '';
  const owner = userById(a.ownerId);
  const def = taskDefinition(a);
  const fd = taskFormData(a);
  const readOnly = a.status==='done' || !taskCap('report');
  const doneChecks = def.checklist.filter((_,i)=>fd.checklistDone[i]).length;
  const links = def.protocol? `<button type="button" class="sf-ico" title="پروتکل" onclick="openTaskProtocol()">${ICO.protocol}</button>` : '';
  return stdFormHtml({ entity:'تسک', isEdit:true, name:a.title||a.description, width:600, links, stayOpen:true,
    status:{ value:a.status, onchange:`setTaskStatus(${a.id}, this.value)` }, onEdit:`closeActionDetail();editMeetingAction(${a.id})`, onClose:'closeActionDetail',
    onSave:`saveActionDetailForm(${a.id})`, onDelete:`deleteMeetingAction(${a.id})`,
    after:`${state.taskProtocolOpen? stdFormHtml({ entity:'پروتکل', isEdit:true, name:a.title, width:520, z:1200, readOnly:true, onClose:'closeTaskProtocol', body:`<div class="tk-proto">${protocolHtml(def.protocol)}</div>` }) : ''}`, body:`<div class="tk-body-clean" style="padding:0">
      <div class="tf-note" style="margin-top:0">${owner?owner.fullName:'—'} · ${scheduleLabel(a)}</div>
      ${def.checklist.length? `<div class="field"><label>چک‌لیست <span class="num" style="font-weight:600">(${fmtNum(doneChecks)}/${fmtNum(def.checklist.length)})</span></label><div class="tf-static" style="padding:4px 14px">${checklistBlockHtml('task', a.id, def.checklist, fd.checklistDone, readOnly)}</div></div>` : ''}
      ${def.fields.length ? `<div class="tk-formfull">${formGridHtml('task', a.id, def.fields, fd.fieldValues, readOnly)}</div>` : `
      <div class="field">
        <label>یادداشت${fd.noteUpdatedAt? ` <span class="tf-note-updated">— بروزرسانی ${fd.noteUpdatedAt}</span>` : ''}</label>
        <textarea id="ad-report" placeholder="نتیجهٔ انجام، چالش‌ها، اقدامات و ..." ${readOnly?'disabled':''} onblur="saveTaskNote(${a.id}, this.value)">${fd.note||''}</textarea>
      </div>`}
    </div>` });
}
async function saveActionDetailForm(id){
  const el = document.getElementById('ad-report');
  if(el && !el.disabled) await saveTaskNote(id, el.value);
  showToast('ذخیره شد');
  return true;
}
function toggleFutureActions(){ state.futureActionsOpen = !state.futureActionsOpen; render(); }
function dashTaskRowHtml(a, doneMode){
  const overdue = !doneMode && isActionOverdue(a);
  const ownerNm = a._follow ? ((userById(a.ownerId)||{}).fullName||'') : '';
  const hasDesc = a.title && a.description && a.description!==a.title;
  return `<div class="desk-row" onclick="openActionDetail(${a.id})">
    <span class="desk-check ${doneMode?'done':''}" title="${doneMode?'بازگشایی':'انجام شد'}" onclick="event.stopPropagation();setTaskStatus(${a.id}, '${doneMode?'in_progress':'done'}')">${doneMode?ICO.checkmark:''}</span>
    <div style="flex:1;min-width:0;display:flex;align-items:baseline;gap:6px;overflow:hidden">
      <div class="desk-title ${doneMode?'done':''}" style="white-space:nowrap;flex:none">${a._follow?'پیگیری: ':''}${a.title||a.description}</div>
      ${hasDesc ? `<div class="desk-sub">${a.description}</div>` : ''}
    </div>
    ${a._follow && ownerNm ? `<div class="desk-meta">(${ownerNm})</div>` : ''}
    <div class="desk-meta">${scheduleLabel(a)}</div>
    ${overdue ? `<span class="desk-late">تأخیر</span>` : ''}
  </div>`;
}
function toggleMyTasksFilterMenu(){ state.myTasksFilterMenuOpen = !state.myTasksFilterMenuOpen; render(); }
function setMyTasksFilter(f){ state.myTasksFilter = f; state.myTasksFilterMenuOpen = false; render(); }

/* ======================= داشبورد ======================= */
function fmtShort(n, bare){
  n = n||0;
  const dec1 = v => v.toLocaleString('fa-IR',{minimumFractionDigits:1,maximumFractionDigits:1});
  if(n>=1e9) return dec1(n/1e9)+(bare?'':'ب');
  if(n>=1e6) return dec1(n/1e6)+(bare?'':'م');
  if(n>=1e3) return fmtNum(Math.round(n/1e3))+(bare?'':'ک');
  return fmtNum(n);
}
function shiftMonth(y, m, d){
  let mi = MONTHS.indexOf(m), yi = YEARS.indexOf(y);
  mi += d;
  while(mi<0){ mi += 12; yi--; }
  while(mi>11){ mi -= 12; yi++; }
  return { year: YEARS[Math.max(0, Math.min(YEARS.length-1, yi))], month: MONTHS[mi] };
}
function salesOfMonth(y, m){ return SALES.filter(x=>x.year===y && x.month===m); }
function salesRevenueOfMonth(y, m){ return salesOfMonth(y,m).reduce((t,x)=>t+saleTotal(x.id),0); }
function pctChange(cur, prev){ if(!prev) return null; return Math.round(((cur-prev)/prev)*100); }
function dashKpiHtml(label, value, sub){ return `<div class="kpi"><div class="kpi-l">${label}</div><div class="kpi-v">${value}</div><div class="kpi-s">${sub||'&nbsp;'}</div></div>`; }
function dashDelta(p){ return p===null ? '' : `<span style="color:${p>=0?'var(--green)':'var(--red)'}">${p>=0?'▲':'▼'} ${fmtNum(Math.abs(p))}٪</span> نسبت به ماه قبل`; }
/* ======================= داشبورد =======================
   چیدمان ثابت و حرفه‌ای (شبکهٔ ۱۲ ستونی): فیلتر دوره ← کارت‌های شاخص ← روند و سهم فروش ← محصولات و فروشندگان
   ← کارهای روزانه (تسک‌ها، آخرین فروش‌ها، جلسات) ← قیف، کانال‌های جذب و اهداف. هر کاربر می‌تواند ویجت‌ها را روشن/خاموش کند.
   رنگ: یک رنگ تأکیدی برای سری اصلی، طوسی برای مقایسه، و ترتیب ثابت رنگ‌های دسته‌ای فقط در نمودارهای دایره‌ای. */
const DB_SERIES = ['#2a78d6','#eb6834','#1baf7a','#eda100','#e87ba4'];
const DB_OTHER = '#C9C8C3', DB_PRIMARY = '#2a78d6', DB_COMPARE = '#D6D5D0';
const DB_PERIODS = [['month','این ماه'], ['quarter','سه ماه اخیر'], ['year','امسال']];
function setDashPeriod(p){ state.dashPeriod = p; try{ localStorage.setItem('dentik.dashPeriod', p); }catch(e){} render(); }
function dashPeriod(){ if(!state.dashPeriod){ try{ state.dashPeriod = localStorage.getItem('dentik.dashPeriod'); }catch(e){} } return DB_PERIODS.some(x=>x[0]===state.dashPeriod) ? state.dashPeriod : 'month'; }
/* ماه‌های دورهٔ جاری و دورهٔ قبل از آن (برای مقایسه) */
function dashPeriodMonths(){
  const t = getCurrentPersianYMD(), p = dashPeriod();
  const span = p==='month' ? 1 : p==='quarter' ? 3 : MONTHS.indexOf(t.month)+1;
  const cur = [], prev = [];
  for(let i=span-1;i>=0;i--) cur.push(shiftMonth(t.year, t.month, -i));
  if(p==='year') for(let i=0;i<span;i++) prev.push({ year:String(+parseFa(t.year)-1).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]), month:MONTHS[i] });
  else for(let i=span*2-1;i>=span;i--) prev.push(shiftMonth(t.year, t.month, -i));
  return { cur, prev, label: DB_PERIODS.find(x=>x[0]===p)[1], prevLabel: p==='month' ? 'ماه قبل' : p==='quarter' ? 'سه ماه قبل' : 'مدت مشابه سال قبل' };
}
function salesInMonths(ms){ const keys = new Set(ms.map(m=>m.year+'|'+m.month)); return SALES.filter(s=>keys.has(s.year+'|'+s.month)); }
function dbDelta(cur, prev, label){
  const p = pctChange(cur, prev);
  if(p===null) return `<span class="db-delta">— ${label}</span>`;
  return `<span class="db-delta ${p>=0?'up':'down'}">${p>=0?'▲':'▼'} ${fmtNum(Math.abs(p))}٪</span><span class="db-delta-l">نسبت به ${label}</span>`;
}
/* واحد خوانای مبلغ برای محور و مرکز نمودار: میلیارد/میلیون/تومان */
function dbUnit(max){ return max>=1e9 ? { div:1e9, word:'میلیارد تومان' } : max>=1e6 ? { div:1e6, word:'میلیون تومان' } : { div:1, word:'تومان' }; }
function dbNum(v, u){ return (v/u.div).toLocaleString('fa-IR', { maximumFractionDigits: v/u.div<10 ? 1 : 0 }); }
function dbKpi(label, value, sub, hint){ return `<div class="db-kpi" ${hint?`data-hint="${hint}"`:''}><div class="db-kpi-l">${label}</div><div class="db-kpi-v">${value}</div><div class="db-kpi-s">${sub||'&nbsp;'}</div></div>`; }
function dbCard(title, body, opts){ opts = opts||{}; return `<div class="db-card">${title? `<div class="db-card-h"><span>${title}</span>${opts.tools||''}</div>` : ''}${body}</div>`; }
function dbEmpty(msg){ return `<div class="db-empty">${ICO.inbox}<span>${msg||'داده‌ای برای این دوره نیست'}</span></div>`; }
/* نوار با سر گرد فقط در بالا (ته روی خط پایه) */
function dbBarPath(x, y, w, h, r){ r = Math.min(r, w/2, h); if(h<=0) return ''; return `M${x},${y+h} L${x},${y+r} Q${x},${y} ${x+r},${y} L${x+w-r},${y} Q${x+w},${y} ${x+w},${y+r} L${x+w},${y+h} Z`; }
/* نمودار دایره‌ای (دونات) با فاصلهٔ ۲ پیکسلی بین قطعه‌ها + راهنما با درصد */
function dbDonut(items, total, centerLabel){
  if(!total) return dbEmpty();
  const R = 54, r = 34, cx = 64, cy = 64;
  let a0 = -Math.PI/2;
  const arcs = items.map((it,i)=>{
    const frac = it.value/total, a1 = a0 + frac*2*Math.PI;
    const large = frac>0.5 ? 1 : 0;
    const p = (ang, rad)=>`${(cx+rad*Math.cos(ang)).toFixed(2)},${(cy+rad*Math.sin(ang)).toFixed(2)}`;
    const d = frac>=0.9999 ? `M${cx},${cy-R} A${R},${R} 0 1,1 ${cx-0.01},${cy-R} L${cx-0.01},${cy-r} A${r},${r} 0 1,0 ${cx},${cy-r} Z`
      : `M${p(a0,R)} A${R},${R} 0 ${large},1 ${p(a1,R)} L${p(a1,r)} A${r},${r} 0 ${large},0 ${p(a0,r)} Z`;
    a0 = a1;
    return `<path d="${d}" fill="${it.color}" stroke="#fff" stroke-width="2" data-hint="${it.name}: ${fmtNum(Math.round(frac*100))}٪ — ${it.valueLabel}"/>`;
  }).join('');
  return `<div class="db-donut">
    <svg viewBox="0 0 128 128" class="db-donut-svg">${arcs}<text x="64" y="61" text-anchor="middle" class="db-donut-c">${centerLabel.top}</text><text x="64" y="77" text-anchor="middle" class="db-donut-s">${centerLabel.bottom}</text></svg>
    <div class="db-legend">${items.map(it=>`<div class="db-legend-row" data-hint="${it.valueLabel}"><span class="db-sw" style="background:${it.color}"></span><span class="db-legend-n">${it.name}</span><span class="db-legend-v">${fmtNum(Math.round(it.value/total*100))}٪</span></div>`).join('')}</div>
  </div>`;
}
/* ۵ مورد اول با رنگ‌های ثابت دسته‌ای، بقیه «سایر» (طوسی) */
function dbTopWithOther(rows, n){
  const top = rows.slice(0, n).map((x,i)=>({...x, color:DB_SERIES[i]}));
  const rest = rows.slice(n);
  if(rest.length) top.push({ name:'سایر', value:rest.reduce((s,x)=>s+x.value,0), valueLabel:fmtToman(rest.reduce((s,x)=>s+x.value,0)), color:DB_OTHER });
  return top;
}
function dbProdKey(name){ return String(name||'').replace(/[\s\u200c\-_]+/g,'').toLowerCase(); }
function productSalesIn(sales){
  const ids = new Set(sales.map(s=>s.id)), by = {};
  SALE_ITEMS.filter(i=>ids.has(i.saleId)).forEach(i=>{
    const p = PRODUCTS.find(x=>String(x.id)===String(i.productId));
    const name = (p && p.name) || i.productName || 'نامشخص';
    /* گروه‌بندی با نام نرمال‌شده (نه شناسه): ردیف‌های فروشِ محصولی که حذف و دوباره ساخته شده یا نامش با فاصلهٔ متفاوت ثبت شده، یک محصول حساب می‌شوند */
    const k = dbProdKey(name);
    const sale = SALES.find(x=>x.id===i.saleId), c = saleLineCalc(i, saleCfgOf(sale));
    if(!by[k]) by[k] = { name, value:0, qty:0 };
    if(p) by[k].name = p.name;
    by[k].value += c.base - c.disc; by[k].qty += i.qty;
  });
  return Object.values(by).sort((a,b)=>b.value-a.value);
}

/* ---- ویجت‌ها ---- */
function dbKpisHtml(){
  const P = dashPeriodMonths();
  const cur = salesInMonths(P.cur), prev = salesInMonths(P.prev);
  const rev = cur.reduce((s,x)=>s+saleTotal(x.id),0), prevRev = prev.reduce((s,x)=>s+saleTotal(x.id),0);
  const avg = cur.length ? rev/cur.length : 0, prevAvg = prev.length ? prevRev/prev.length : 0;
  const inMonths = (ms, y, m)=> ms.some(x=>x.year===y && x.month===m);
  const newCust = CUSTOMERS.filter(c=>inMonths(P.cur, c.acqYear, c.acqMonth)).length, prevCust = CUSTOMERS.filter(c=>inMonths(P.prev, c.acqYear, c.acqMonth)).length;
  const adCost = MKT_ADS.filter(a=>inMonths(P.cur, a.year, a.month)).reduce((s,a)=>s+(a.cost||0),0);
  const roas = adCost ? rev/adCost : null;
  const tiles = [];
  if(hasPerm('sales')){
    tiles.push(dbKpi(`فروش ${P.label}`, fmtToman(rev), dbDelta(rev, prevRev, P.prevLabel)));
    tiles.push(dbKpi('تعداد فاکتور', fmtNum(cur.length), dbDelta(cur.length, prev.length, P.prevLabel), `کل فاکتورهای ثبت‌شده: ${fmtNum(SALES.length)}`));
    tiles.push(dbKpi('میانگین مبلغ فاکتور', fmtToman(avg), dbDelta(avg, prevAvg, P.prevLabel)));
  }
  if(hasAnyPerm(['persons','sales'])) tiles.push(dbKpi('مشتری جدید', fmtNum(newCust), dbDelta(newCust, prevCust, P.prevLabel), `کل مشتریان: ${fmtNum(CUSTOMERS.length)}`));
  if(hasPerm('ads')) tiles.push(dbKpi('هزینهٔ تبلیغات', fmtToman(adCost), roas===null ? '<span class="db-delta">بدون هزینهٔ ثبت‌شده</span>' : `<span class="db-delta-l">بازده: هر ۱ تومان تبلیغ ← ${fmtNum(Math.round(roas))} تومان فروش</span>`));
  return tiles.length ? `<div class="db-kpis" style="grid-template-columns:repeat(${tiles.length},minmax(0,1fr))">${tiles.join('')}</div>` : '';
}
function dbTrendHtml(){
  const t = getCurrentPersianYMD();
  const prevY = String(+parseFa(t.year)-1).replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
  const cur = MONTHS.map(m=>salesRevenueOfMonth(t.year, m)), prev = MONTHS.map(m=>salesRevenueOfMonth(prevY, m));
  const curIdx = MONTHS.indexOf(t.month);
  const max = Math.max(...cur, ...prev, 1);
  const W = 640, H = 214, L = 44, B = 180, T = 18, gw = (W-L-8)/12, bw = Math.min(14, gw/2-3);
  const nice = v=>{ const e = Math.pow(10, Math.floor(Math.log10(v))); return Math.ceil(v/e)*e; };
  const top = nice(max);
  const y = v=> B - (v/top)*(B-T);
  const u = dbUnit(top);
  const grid = [0, .25, .5, .75, 1].map(f=>`<line x1="${L}" x2="${W-4}" y1="${y(top*f)}" y2="${y(top*f)}" class="db-grid"/><text x="${L-6}" y="${y(top*f)+3}" text-anchor="end" class="db-axis">${dbNum(top*f, u)}</text>`).join('')
    + `<text x="2" y="${T-6}" text-anchor="start" class="db-axis">${u.word}</text>`;
  const bars = MONTHS.map((m,i)=>{
    const x0 = L + i*gw + gw/2;
    const pv = prev[i], cv = cur[i];
    const future = i>curIdx;
    return `<g>
      <rect x="${L+i*gw}" y="${T}" width="${gw}" height="${B-T}" fill="transparent" data-hint="${m} — ${t.year}: ${fmtToman(cv)} · ${prevY}: ${fmtToman(pv)}"/>
      <path d="${dbBarPath(x0-bw-1, y(pv), bw, B-y(pv), 4)}" fill="${DB_COMPARE}" pointer-events="none"/>
      ${future? '' : `<path d="${dbBarPath(x0+1, y(cv), bw, B-y(cv), 4)}" fill="${DB_PRIMARY}" pointer-events="none"/>`}
      <text x="${x0}" y="${B+16}" text-anchor="middle" class="db-axis ${i===curIdx?'db-axis-cur':''}">${m}</text>
    </g>`;
  }).join('');
  const ytd = cur.slice(0, curIdx+1).reduce((s,v)=>s+v,0), ytdPrev = prev.slice(0, curIdx+1).reduce((s,v)=>s+v,0);
  const legend = `<div class="db-legend-inline"><span><i class="db-sw" style="background:${DB_PRIMARY}"></i>${t.year}</span><span><i class="db-sw" style="background:${DB_COMPARE}"></i>${prevY}</span></div>`;
  return dbCard('روند فروش ماهانه', `<div class="db-trend-head"><div><div class="db-big">${fmtToman(ytd)}</div><div class="db-sub">فروش از ابتدای ${t.year} — ${dbDelta(ytd, ytdPrev, 'مدت مشابه سال قبل')}</div></div>${legend}</div>
    <svg viewBox="0 0 ${W} ${H}" class="db-svg">${grid}<line x1="${L}" x2="${W-4}" y1="${B}" y2="${B}" class="db-base"/>${bars}</svg>`);
}
function dbProductShareHtml(){
  const P = dashPeriodMonths();
  const rows = productSalesIn(salesInMonths(P.cur)).map(r=>({...r, valueLabel:fmtToman(r.value)}));
  const total = rows.reduce((s,r)=>s+r.value,0);
  const u = dbUnit(total);
  return dbCard(`سهم محصولات از فروش — ${P.label}`, dbDonut(dbTopWithOther(rows, 5), total, { top: dbNum(total, u), bottom:u.word }));
}
function dbTopProductsHtml(){
  const P = dashPeriodMonths();
  const cur = productSalesIn(salesInMonths(P.cur)), prev = productSalesIn(salesInMonths(P.prev));
  const top = cur.slice(0, 6);
  const max = Math.max(...top.map(r=>r.value), ...top.map(r=>(prev.find(x=>dbProdKey(x.name)===dbProdKey(r.name))||{value:0}).value), 1);
  const body = top.length ? `<div class="db-legend-inline" style="margin-bottom:10px"><span><i class="db-sw" style="background:${DB_PRIMARY}"></i>${P.label}</span><span><i class="db-sw" style="background:${DB_COMPARE}"></i>${P.prevLabel}</span></div>`
    + top.map(r=>{ const pv = (prev.find(x=>dbProdKey(x.name)===dbProdKey(r.name))||{value:0}).value;
      return `<div class="db-hbar" data-hint="${r.name}: ${fmtToman(r.value)} (${fmtNum(r.qty)} عدد) — ${P.prevLabel}: ${fmtToman(pv)}">
        <div class="db-hbar-top"><span class="db-hbar-n">${r.name}</span><span class="db-hbar-v">${fmtToman(r.value)} <span class="db-muted">· ${fmtNum(r.qty)} عدد</span></span></div>
        <div class="db-hbar-track"><span style="width:${Math.max(2, r.value/max*100)}%;background:${DB_PRIMARY}"></span></div>
        <div class="db-hbar-track thin"><span style="width:${pv? Math.max(2, pv/max*100) : 0}%;background:${DB_COMPARE}"></span></div>
      </div>`; }).join('') : dbEmpty();
  return dbCard('مقایسهٔ محصولات پرفروش', body);
}
function dbSellersHtml(){
  const P = dashPeriodMonths();
  const cur = salesInMonths(P.cur);
  const by = {};
  cur.forEach(s=>{ const k = s.ownerId || s.ownerName || '—'; (by[k] = by[k] || { name: (userById(s.ownerId)||{}).fullName || s.ownerName || 'نامشخص', n:0, value:0 }); by[k].n++; by[k].value += saleTotal(s.id); });
  const rows = Object.values(by).sort((a,b)=>b.value-a.value);
  const total = rows.reduce((s,r)=>s+r.value,0);
  const u = dbUnit(Math.max(...rows.map(r=>r.value), 0));
  const body = rows.length ? `<table class="db-table"><thead><tr><th>فروشنده</th><th>فاکتور</th><th>فروش <span class="db-muted">(${u.word})</span></th><th>میانگین فاکتور</th><th style="width:26%">سهم</th></tr></thead><tbody>
    ${rows.map(r=>`<tr><td class="db-strong">${r.name}</td><td>${fmtNum(r.n)}</td><td>${dbNum(r.value, u)}</td><td>${dbNum(r.value/r.n, u)}</td>
      <td><div class="db-share" data-hint="${fmtNum(Math.round(r.value/total*100))}٪ از فروش ${P.label}"><span style="width:${total? r.value/total*100 : 0}%"></span></div></td></tr>`).join('')}
  </tbody></table>` : dbEmpty();
  return dbCard(`عملکرد فروشندگان — ${P.label}`, body);
}
function dbRecentSalesHtml(){
  const rows = SALES.slice().sort((a,b)=>compareYMD(b.year,b.month,b.day,a.year,a.month,a.day)).slice(0,6);
  return dbCard('آخرین فروش‌ها', rows.length ? `<div class="db-list">${rows.map(x=>`<div class="db-li" onclick="openSaleModal(null, ${x.id})">
      <div class="db-li-main"><span class="db-li-t">${x.customerName||'—'}</span><span class="db-li-s">${fmtDateShort(x.day,x.month,x.year)}${x.ownerName? ' · '+x.ownerName : ''}</span></div>
      <span class="db-li-v">${fmtToman(saleTotal(x.id))}</span></div>`).join('')}</div>` : dbEmpty('فروشی ثبت نشده'),
    { tools:`<button class="db-link" onclick="nav('salesHub')">همه</button>` });
}
function dbRecentMeetingsHtml(){
  const rows = MEETINGS.slice().sort((a,b)=>compareYMD(b.year,b.month,b.day,a.year,a.month,a.day)).slice(0,6);
  return dbCard('جلسات اخیر', rows.length ? `<div class="db-list">${rows.map(m=>{ const n = MEETING_ACTIONS.filter(a=>a.meetingId===m.id).length;
      return `<div class="db-li" onclick="editMeeting(${m.id})">
      <div class="db-li-main"><span class="db-li-t">${m.title||m.department}</span><span class="db-li-s">${fmtDateShort(m.day,m.month,m.year)} · ${m.department||''}</span></div>
      <span class="db-li-v db-muted">${fmtNum(n)} تسک</span></div>`; }).join('')}</div>` : dbEmpty('جلسه‌ای ثبت نشده'),
    { tools:`<button class="db-link" onclick="nav('meetings')">همه</button>` });
}
function dbFunnelHtml(){
  const t = getCurrentPersianYMD(), P = dashPeriodMonths();
  const a = P.cur[0], b = P.cur[P.cur.length-1];
  return funnelCardHtml({year:a.year, month:a.month, day:'۱'}, {year:b.year, month:b.month, day:fmtNum(calendarMonthLength(b.month))});
}
function dbChannelsHtml(){
  const P = dashPeriodMonths();
  const inP = c=> P.cur.some(m=>m.year===c.acqYear && m.month===c.acqMonth);
  const rows = MKT_CHANNELS.map(ch=>{ const n = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && inP(c)).length; return { name:ch.name, value:n, valueLabel:`${fmtNum(n)} مشتری` }; }).filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
  const total = rows.reduce((s,r)=>s+r.value,0);
  const items = dbTopWithOther(rows, 5); items.forEach(i=>{ if(i.name==='سایر') i.valueLabel = `${fmtNum(i.value)} مشتری`; });
  return dbCard(`مشتریان جدید بر اساس شیوهٔ آشنایی — ${P.label}`, dbDonut(items, total, { top: fmtNum(total), bottom:'مشتری' }));
}
function dbOkrHtml(){
  const objs = OKR_OBJECTIVES.slice(0, 6);
  return dbCard('پیشرفت اهداف', objs.length ? objs.map(o=>{
      const has = o.baseline!==null && o.target!==null;
      const p = has ? computeKrProgress(o.baseline, o.target, o.current!==null? o.current : o.baseline) : null;
      return `<div class="db-hbar" onclick="nav('okr')" style="cursor:pointer" data-hint="${o.title}">
        <div class="db-hbar-top"><span class="db-hbar-n">${o.title}</span><span class="db-hbar-v">${p===null? statusBadge3(o.status) : fmtNum(p)+'٪'}</span></div>
        ${p===null? '' : `<div class="db-hbar-track"><span style="width:${Math.max(2,p)}%;background:${DB_PRIMARY}"></span></div>`}
      </div>`; }).join('') : dbEmpty('هدفی تعریف نشده'),
    { tools:`<button class="db-link" onclick="nav('okr')">همه</button>` });
}
/* فهرست ویجت‌ها: span = عرض در شبکهٔ ۱۲ ستونی */
function dashboardWidgetDefs(){
  return [
    { id:'kpis', label:'شاخص‌های کلیدی', span:12, ok:hasAnyPerm(['sales','persons','ads']), html:dbKpisHtml },
    { id:'trend', label:'روند فروش ماهانه', span:8, ok:hasPerm('sales'), html:dbTrendHtml },
    { id:'productShare', label:'سهم محصولات از فروش', span:4, ok:hasPerm('sales'), html:dbProductShareHtml },
    { id:'topProducts', label:'مقایسهٔ محصولات پرفروش', span:6, ok:hasPerm('sales'), html:dbTopProductsHtml },
    { id:'sellers', label:'عملکرد فروشندگان', span:6, ok:hasPerm('sales'), html:dbSellersHtml },
    { id:'myTasks', label:'تسک‌های من', span:4, ok:true, html:myTasksBoxHtml },
    { id:'saleList', label:'آخرین فروش‌ها', span:4, ok:hasPerm('sales'), html:dbRecentSalesHtml },
    { id:'meetList', label:'جلسات اخیر', span:4, ok:hasPerm('meetings'), html:dbRecentMeetingsHtml },
    { id:'funnel', label:'قیف فروش', span:6, ok:hasAnyPerm(['ads','customers','sales']), html:dbFunnelHtml },
    { id:'channels', label:'مشتریان بر اساس شیوهٔ آشنایی', span:3, ok:hasAnyPerm(['persons','customerReports','sales']), html:dbChannelsHtml },
    { id:'okr', label:'پیشرفت اهداف', span:3, ok:hasPerm('okr'), html:dbOkrHtml },
    { id:'finCash', label:'موجودی نقد و بانک', span:4, ok:hasPerm('finance'), html:dbFinCashHtml },
    { id:'finBudget', label:'مصرف بودجه', span:4, ok:hasPerm('finance'), html:dbFinBudgetHtml },
    { id:'finUpcoming', label:'دریافت و پرداخت‌های پیش رو', span:4, ok:hasPerm('finance'), html:dbFinUpcomingHtml },
  ];
}
function dashboardRowsFromSaved(saved){ return null; }
function toggleDashOptions(){ state.dashOptionsOpen = !state.dashOptionsOpen; render(); }
function toggleDashboardWidgetVisible(id){
  const hidden = state.dashboardHidden || (state.dashboardHidden=[]);
  const i = hidden.indexOf(id);
  if(i>=0) hidden.splice(i,1); else hidden.push(id);
  render(); saveDashboardLayout();
}
function resetDashboardLayout(){ state.dashboardHidden = []; render(); saveDashboardLayout(); }
function dashOptionsMenuHtml(){
  const defs = dashboardWidgetDefs().filter(w=>w.ok);
  const hidden = new Set(state.dashboardHidden||[]);
  return `<div style="position:relative;display:inline-flex">
    <button type="button" id="dash-options-btn" class="icon-only-btn" title="ویجت‌های داشبورد" style="width:30px;height:30px;border-radius:9px" onclick="event.stopPropagation();toggleDashOptions()">${ICO.sliders}</button>
    ${state.dashOptionsOpen ? `<div class="row-menu-panel dash-options-menu" data-btn-id="dash-options-btn" data-align-end="1" style="visibility:hidden" onclick="event.stopPropagation()">
      <div class="dash-options-h">ویجت‌ها</div>
      ${defs.map(w=>{ const on = !hidden.has(w.id); return `<label class="dash-opt-row"><span>${w.label}</span>
        <span class="dash-switch ${on?'on':''}"><input type="checkbox" ${on?'checked':''} onchange="toggleDashboardWidgetVisible('${w.id}')"/><i></i></span></label>`; }).join('')}
      <button type="button" class="dash-opt-reset" onclick="resetDashboardLayout()">نمایش همهٔ ویجت‌ها</button>
    </div>` : ''}
  </div>`;
}
async function saveDashboardLayout(){
  try{ await api('dashboard_layout_save', {method:'POST', body:{rows: [], hidden: state.dashboardHidden||[]}}); }
  catch(e){ showToast('خطا در ذخیرهٔ چیدمان داشبورد'); }
}
function dashboardHtml(){
  const hidden = new Set(state.dashboardHidden||[]);
  const ws = dashboardWidgetDefs().filter(w=>w.ok && !hidden.has(w.id));
  if(!ws.length) return `<div class="dt-empty-box">${ICO.inbox}<span>همهٔ ویجت‌ها خاموش‌اند — از آیکون کنار «داشبورد» روشنشان کنید</span></div>`;
  return `<div class="db-grid">${ws.map(w=>`<div class="db-cell" style="grid-column:span ${w.span}">${w.html()}</div>`).join('')}</div>`;
}
let DASHBOARD_LOADED_AT = 0;
function maybeLoadDashboardData(force){
  if(!force && Date.now() - DASHBOARD_LOADED_AT < 60000) return Promise.resolve();
  DASHBOARD_LOADED_AT = Date.now();
  return loadDashboardData();
}
function loadDashboardData(){
  return Promise.all([loadSales(), loadProducts(), loadCustomers(), loadMktAds(), loadActivities(), loadOkrObjectives(), loadOkrKrs(), loadMktChannels(), loadMeetings(), loadMeetingActions(), hasPerm('finance') ? loadFinData() : null, hasPerm('finance') || hasPerm('purchasing') ? loadInvData() : null])
    .then(async()=>{ ACTIVITY_LOGS = await loadActivityLogs(); });
}

function taskVisibleOrigin(a){ return !a.originType || a.originType==='none' || a.originType==='meeting' || a.originType==='objective' || a.originType==='activity_process'; }
function myTasksBoxHtml(){
  const myId = state.authUser? String(state.authUser.id) : '';
  const okOrigin = taskVisibleOrigin;
  const mine = MEETING_ACTIONS.filter(a=>a.ownerId===myId && a.status!=='done' && okOrigin(a));
  const follow = MEETING_ACTIONS.filter(a=>a.observerId===myId && a.ownerId!==myId && a.status!=='done' && okOrigin(a)).map(a=>Object.assign({}, a, {_follow:true}));
  mine.push(...follow);
  const sameDay = (iso)=>{ if(!iso) return false; const d = new Date(String(iso).replace(' ','T')); return !isNaN(d) && d.toDateString()===new Date().toDateString(); };
  const doneToday = MEETING_ACTIONS.filter(a=>a.ownerId===myId && a.status==='done' && sameDay(a.doneAt) && okOrigin(a));
  const groups = { today: mine.filter(isActionDueToday), all: mine };
  const labels = {today:'امروز', all:'همه'};
  const filter = groups[state.myTasksFilter] ? state.myTasksFilter : 'today';
  const items = groups[filter];
  const doneRows = filter==='today' ? doneToday : [];
  const tabs = Object.keys(labels).map(k=>`<button class="chip-filter ${filter===k?'active':''}" onclick="setMyTasksFilter('${k}')">${labels[k]} <span style="color:var(--ink-faint);font-weight:500" class="num">${fmtNum(groups[k].length)}</span></button>`).join('');
  const rowsHtml = items.map(a=>dashTaskRowHtml(a,false)).join('') + doneRows.map(a=>dashTaskRowHtml(a,true)).join('');
  const tasksBox = `<div class="rep-box dash-tasks-card"><div class="rep-tabs" style="display:flex;align-items:center;justify-content:space-between;gap:10px">
      <div class="pg-tabs" style="border-bottom:none;padding:0">${tabs}</div>
      <button class="btn-add" title="تسک جدید برای من" style="width:26px;height:26px;border-radius:8px;flex:none" onclick="openMeetingActionModal()">${ICO.plus}</button>
    </div>${(items.length || doneRows.length)
    ? `<div class="desk-list" style="border:none;border-radius:0">${rowsHtml}</div>`
    : `<div class="dt-empty-box">${ICO.inbox}<span>کاری در این بازه نیست</span></div>`}</div>`;
  return tasksBox;
}
function pageMyMeetingActions(){
  return pageShell({ title:`<span style="display:inline-flex;align-items:center;gap:8px">داشبورد ${dashOptionsMenuHtml()}</span>`,
    tabs: stdTabsHtml(DB_PERIODS, dashPeriod(), 'setDashPeriod'), body: dashboardHtml() });
}

/* ---- تسک‌ها (کارتابل مدیر) ---- */
function changeCartableAdminDept(dept){ state.cartableAdminDept = dept; render(); }

/* ======================= PAGE: PROCESSES (فرایندها) ======================= */
function toggleProcessDetail(id){ state.processDetailId = state.processDetailId===id ? null : id; render(); }
function stepChecklistItems(s){ try{ return JSON.parse(s.checklist||'[]'); }catch(e){ return []; } }
function hasStepChecklist(s){ return stepChecklistItems(s).length>0; }
function openStepChecklistEditor(stepId){ state.stepChecklistEditorId = stepId; render(); }
function closeStepChecklistEditor(){ state.stepChecklistEditorId = null; render(); }
function stepChecklistEditorModalHtml(){
  if(!state.stepChecklistEditorId) return '';
  const s = MEETING_ACTIONS.find(x=>x.id===state.stepChecklistEditorId);
  if(!s) return '';
  const items = stepChecklistItems(s);
  return stdFormHtml({ entity:'چک‌لیست', isEdit:true, name:'', readOnly:true, onClose:'closeStepChecklistEditor', body:`<div class="tf-note">${s.title}</div>
      <div style="display:flex;flex-direction:column;gap:2px;margin:12px 0">
        ${items.map((it,idx)=>`<div style="display:flex;align-items:center;gap:10px;padding:7px 4px;border-bottom:1px solid var(--border)">
          <button onclick="toggleStepChecklistItem(${idx})" style="width:20px;height:20px;border-radius:50%;border:1.5px solid ${it.done?'#171614':'rgba(0,0,0,.22)'};background:${it.done?'#171614':'transparent'};display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none">${it.done?ICO.checkmark:''}</button>
          <div style="flex:1;font-size:13px;${it.done?'color:var(--ink-faint);text-decoration:line-through':''}">${it.text}</div>
          <button class="icon-only-btn" style="width:26px;height:26px" onclick="removeStepChecklistItem(${idx})">${ICO.trash}</button>
        </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:8px 0">هنوز موردی اضافه نشده</div>`}
      </div>
      <div style="display:flex;gap:8px">
        <input id="step-checklist-new-item" placeholder="مورد جدید..." style="flex:1" onkeydown="if(event.key==='Enter'){event.preventDefault();addStepChecklistItem();}"/>
        <button class="btn small" onclick="addStepChecklistItem()">افزودن</button>
      </div>` });
}
async function persistStepChecklist(s, items){
  s.checklist = JSON.stringify(items);
  try{ await saveStepOrder(s); render(); }
  catch(e){ showToast('خطا در ذخیرهٔ چک‌لیست'); }
}
function addStepChecklistItem(){
  const input = document.getElementById('step-checklist-new-item');
  const text = input.value.trim();
  if(!text) return;
  const s = MEETING_ACTIONS.find(x=>x.id===state.stepChecklistEditorId);
  const items = stepChecklistItems(s);
  items.push({text, done:false});
  persistStepChecklist(s, items);
}
function toggleStepChecklistItem(idx){
  const s = MEETING_ACTIONS.find(x=>x.id===state.stepChecklistEditorId);
  const items = stepChecklistItems(s);
  items[idx].done = !items[idx].done;
  persistStepChecklist(s, items);
}
function removeStepChecklistItem(idx){
  const s = MEETING_ACTIONS.find(x=>x.id===state.stepChecklistEditorId);
  const items = stepChecklistItems(s);
  items.splice(idx,1);
  persistStepChecklist(s, items);
}
async function moveStepUp(stepId){
  const s = MEETING_ACTIONS.find(x=>x.id===stepId); if(!s) return;
  const siblings = MEETING_ACTIONS.filter(a=>a.processId===s.processId).sort((a,b)=>(a.stepOrder||0)-(b.stepOrder||0));
  const idx = siblings.findIndex(x=>x.id===stepId);
  if(idx<=0) return;
  const prev = siblings[idx-1];
  const tmp = s.stepOrder; s.stepOrder = prev.stepOrder; prev.stepOrder = tmp;
  try{ await Promise.all([saveStepOrder(s), saveStepOrder(prev)]); await loadMeetingActions(); render(); }
  catch(e){ showToast('خطا در جابه‌جایی'); }
}
async function moveStepDown(stepId){
  const s = MEETING_ACTIONS.find(x=>x.id===stepId); if(!s) return;
  const siblings = MEETING_ACTIONS.filter(a=>a.processId===s.processId).sort((a,b)=>(a.stepOrder||0)-(b.stepOrder||0));
  const idx = siblings.findIndex(x=>x.id===stepId);
  if(idx<0 || idx>=siblings.length-1) return;
  const next = siblings[idx+1];
  const tmp = s.stepOrder; s.stepOrder = next.stepOrder; next.stepOrder = tmp;
  try{ await Promise.all([saveStepOrder(s), saveStepOrder(next)]); await loadMeetingActions(); render(); }
  catch(e){ showToast('خطا در جابه‌جایی'); }
}
function saveStepOrder(a){
  return saveMeetingActionApi({
    id:a.id, originType:'process', meetingId:null, processId:a.processId, krId:null,
    department:a.department, title:a.title, description:a.description, protocol:a.protocol, checklist:a.checklist, kpi:a.kpi,
    ownerId:a.ownerId, observerId:a.observerId, stepOrder:a.stepOrder,
    scheduleType:a.scheduleType, schYear:a.schYear, schMonth:a.schMonth, schDay:a.schDay, weekday:a.weekday, monthDay:a.monthDay, status:a.status,
  });
}
function pageProcesses(){
  const rows = PROCESSES.map(p=>{
    const isOpen = state.processDetailId === p.id;
    const steps = MEETING_ACTIONS.filter(a=>a.processId===p.id).sort((a,b)=>(a.stepOrder||0)-(b.stepOrder||0));
    let stepsHtml = '';
    if(isOpen){
      const stepRows = steps.map((s,idx)=>{
        const owner = userById(s.ownerId), observer = s.observerId? userById(s.observerId):null;
        return `<tr>
          <td class="num">${fmtNum(idx+1)}</td>
          <td style="text-align:right;padding-right:10px">${s.title||s.description}</td>
          <td>${owner?owner.fullName:'—'}</td>
          <td>${observer?observer.fullName:'—'}</td>
          <td>${scheduleLabel(s)}</td>
          <td>${s.kpi||'—'}</td>
          <td style="text-align:center">${hasStepChecklist(s)
            ? `<button class="icon-only-btn" style="width:26px;height:26px" title="چک‌لیست" onclick="event.stopPropagation();openStepChecklistEditor(${s.id})">${ICO.checklist}</button>`
            : `<button class="icon-only-btn" style="width:26px;height:26px;color:var(--ink-faint)" title="افزودن چک‌لیست" onclick="event.stopPropagation();openStepChecklistEditor(${s.id})">${ICO.plus||'+'}</button>`}</td>
          <td style="text-align:center"><button class="icon-only-btn" style="width:28px;height:28px" ${idx===0?'disabled':''} onclick="event.stopPropagation();moveStepUp(${s.id})">↑</button></td>
          <td style="text-align:center"><button class="icon-only-btn" style="width:28px;height:28px" ${idx===steps.length-1?'disabled':''} onclick="event.stopPropagation();moveStepDown(${s.id})">↓</button></td>
          <td style="text-align:center"><button class="icon-only-btn" style="width:28px;height:28px" onclick="event.stopPropagation();editMeetingAction(${s.id})">${ICO.edit}</button></td>
          <td style="text-align:center"><button class="icon-only-btn" style="width:28px;height:28px" onclick="event.stopPropagation();deleteMeetingAction(${s.id})">${ICO.trash}</button></td>
        </tr>`;
      }).join('');
      const runs = PROCESS_RUNS.filter(r=>r.processId===p.id).sort((a,b)=>b.id-a.id);
      const runRows = runs.map(r=>`<tr class="rowlink" onclick="event.stopPropagation();openProcessRun(${r.id})">
          <td style="text-align:right;padding-right:10px">${fmtDate(r.startDay,r.startMonth,r.startYear)}</td>
          <td>${r.startedByName}</td>
          <td>${r.status==='done'?`<span class="status green"><span class="dot"></span>پایان‌یافته</span>`:`<span class="status amber"><span class="dot"></span>در حال انجام</span>`}</td>
          <td class="num">${fmtNum(r.stepsDone)} / ${fmtNum(r.stepsTotal)}</td>
          <td style="text-align:center" onclick="event.stopPropagation()"><button class="icon-only-btn" style="width:28px;height:28px" onclick="deleteProcessRun(${r.id})">${ICO.trash}</button></td>
        </tr>`).join('');
      stepsHtml = `<tr><td colspan="6" style="padding:0;background:#FBFBFA">
        <div style="padding:14px 18px">
          <div class="toolbar-row" style="margin-bottom:10px">
            <div style="font-size:15px;font-weight:800">مراحل فرایند</div>
            <button class="btn small" onclick="event.stopPropagation();openActionModalWithOrigin('process', ${p.id})">+ افزودن مرحله</button>
          </div>
          <div class="xlsx-wrap"><table class="xlsx">
            <thead><tr><th>#</th><th style="text-align:right">عنوان مرحله</th><th>مسئول</th><th>ناظر</th><th>زمان‌بندی</th><th>KPI</th><th></th><th></th><th></th><th></th><th></th></tr></thead>
            <tbody>${stepRows || `<tr><td colspan="11" style="color:var(--ink-faint)">هنوز مرحله‌ای تعریف نشده</td></tr>`}</tbody>
          </table></div>
          <div class="toolbar-row" style="margin:18px 0 10px">
            <div style="font-size:15px;font-weight:800">سوابق اجرا</div>
          </div>
          <div class="xlsx-wrap"><table class="xlsx">
            <thead><tr><th style="text-align:right">تاریخ شروع</th><th>اجراکننده</th><th>وضعیت</th><th>پیشرفت</th><th></th></tr></thead>
            <tbody>${runRows || `<tr><td colspan="5" style="color:var(--ink-faint)">هنوز اجرایی ثبت نشده</td></tr>`}</tbody>
          </table></div>
        </div>
      </td></tr>`;
    }
    return `<tr class="rowlink" onclick="toggleProcessDetail(${p.id})">
      <td style="text-align:right;padding-right:10px;font-weight:700">${p.title}</td>
      <td>${p.department}</td>
      <td class="num">${fmtNum(steps.length)}</td>
      <td style="text-align:center" onclick="event.stopPropagation()"><button class="icon-only-btn" style="width:32px;height:32px" onclick="editProcess(${p.id})">${ICO.edit}</button></td>
      <td style="text-align:center" onclick="event.stopPropagation()"><button class="icon-only-btn" style="width:32px;height:32px" onclick="deleteProcess(${p.id})">${ICO.trash}</button></td>
      <td style="text-align:center" onclick="event.stopPropagation()">
        <button class="icon-only-btn" title="اجرای فرایند" ${steps.length?'':'disabled'} style="width:32px;height:32px;border-radius:50%;background:#111;color:#fff" onclick="startProcessRun(${p.id})">${ICO.play}</button>
      </td>
    </tr>${stepsHtml}`;
  }).join('');
  return `
  <div class="page-title-top">فرایندها</div>
  <div class="toolbar-row">
    <div style="font-size:19px;font-weight:800">فهرست فرایندها</div>
    <button class="btn" onclick="openProcessModal()">+ فرایند جدید</button>
  </div>
  <div class="card" style="overflow:hidden">
    <div class="xlsx-wrap">
      <table class="xlsx">
        <thead><tr><th style="text-align:right">عنوان فرایند</th><th>واحد</th><th>تعداد مراحل</th><th></th><th></th><th></th></tr></thead>
        <tbody>${rows || `<tr><td colspan="6" style="color:var(--ink-faint)">هنوز فرایندی تعریف نشده</td></tr>`}</tbody>
      </table>
    </div>
  </div>
  `;
}
function openProcessModal(){ state.processModal='new'; render(); }
function editProcess(id){ state.processModal=id; render(); }
function closeProcessModal(){ state.processModal=null; render(); }
function processModalHtml(){
  if(!state.processModal) return '';
  const isEdit = state.processModal!=='new';
  const p = isEdit? PROCESSES.find(x=>x.id===state.processModal) : null;
  if(isEdit && !p){ state.processModal = null; return ''; }
  return stdFormHtml({ entity:'فرایند', isEdit:isEdit, name:p? p.title : '', onSave:`saveProcessModal()`, onClose:'closeProcessModal', onDelete:p? `deleteProcess(${p.id})` : null, body:`
      <div class="field"><label>واحد</label><select id="pr-dept">${DEPARTMENTS.map(d=>`<option ${p&&p.department===d?'selected':''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label>عنوان فرایند</label><input id="pr-title" value="${p?p.title:''}"/></div>
      <div class="field"><label>توضیحات (اختیاری)</label><textarea id="pr-desc">${p?p.description:''}</textarea></div>` });
}
async function saveProcessModal(){
  const title = document.getElementById('pr-title').value.trim();
  if(!title){ alert('عنوان فرایند را وارد کنید.'); return; }
  const body = { department: document.getElementById('pr-dept').value, title, description: document.getElementById('pr-desc').value };
  const isEdit = state.processModal!=='new';
  if(isEdit) body.id = state.processModal;
  try{
    await saveProcessApi(body);
    showToast(isEdit?'فرایند به‌روزرسانی شد':'فرایند اضافه شد');
    state.processModal = null;
    await loadProcesses();
    render();
  }catch(e){ alert(e.message||'خطا در ثبت فرایند'); }
}
async function deleteProcess(id){
  if(!confirm('این فرایند حذف شود؟')) return;
  try{ await deleteProcessApi(id); if(state.processDetailId===id) state.processDetailId=null; await loadProcesses(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

function openRunStepProtocol(stepRowId){ state.runStepProtocolId = stepRowId; render(); }
function closeRunStepProtocol(){ state.runStepProtocolId = null; render(); }
function runStepProtocolModalHtml(){
  if(!state.runStepProtocolId || !PROCESS_RUN_DETAIL) return '';
  const s = PROCESS_RUN_DETAIL.steps.find(x=>x.id===state.runStepProtocolId);
  if(!s) return '';
  return stdFormHtml({ entity:'پروتکل', isEdit:true, name:s.title, width:480, readOnly:true, onClose:'closeRunStepProtocol', body:`
      <div style="font-size:13px;line-height:1.9;color:var(--ink-soft);white-space:pre-wrap;max-height:50vh;overflow-y:auto">${s.protocol || '<span style="color:var(--ink-faint)">بدون پروتکل</span>'}</div>` });
}
function processRunModalHtml(){
  if(!state.processRunModal || !PROCESS_RUN_DETAIL) return '';
  const r = PROCESS_RUN_DETAIL;
  const readOnly = r.status==='done';
  const doneCount = r.steps.filter(s=>s.done).length;
  const stepsHtml = r.steps.map(s=>{
    const stepHasChecklist = s.checklist && JSON.parse(s.checklist||'[]').length>0;
    return `
    <div style="display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid var(--border)">
      <button type="button" ${readOnly?'disabled':''} onclick="toggleRunStep(${s.id}, ${!s.done})" style="width:22px;height:22px;border-radius:50%;border:1.5px solid ${s.done?'#171614':'rgba(0,0,0,.22)'};background:${s.done?'#171614':'transparent'};display:flex;align-items:center;justify-content:center;cursor:${readOnly?'default':'pointer'};flex:none">${s.done?ICO.checkmark:''}</button>
      <div style="flex:1;min-width:0;font-size:13.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;${s.done?'color:var(--ink-faint);text-decoration:line-through':''}">${s.title}</div>
      ${s.protocol? `<button type="button" class="icon-only-btn" style="width:28px;height:28px;flex:none" title="پروتکل" onclick="openRunStepProtocol(${s.id})">${ICO.protocol}</button>` : ''}
      ${stepHasChecklist && s.stepId? `<button type="button" class="icon-only-btn" style="width:28px;height:28px;flex:none" title="چک‌لیست" onclick="openStepChecklistEditor(${s.stepId})">${ICO.checklist}</button>` : ''}
      <input type="text" placeholder="یادداشت" value="${(s.note||'').replace(/"/g,'&quot;')}" ${readOnly?'disabled':''} onblur="saveRunStepNote(${s.id}, this.value)" style="flex:none;width:170px;border:1px solid var(--border-strong);border-radius:var(--radius);padding:7px 9px;font-size:12.5px;font-family:inherit;background:var(--bg);color:var(--ink)"/>
    </div>`;
  }).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:8px 0">این فرایند مرحله‌ای ندارد</div>`;
  return stdFormHtml({ entity:'اجرا', isEdit:true, name:r.processTitle||'', width:640, onSave:`finishProcessRun(${r.id})`, saveLabel:'پایان اجرا', onClose:'closeProcessRunModal', readOnly:readOnly, body:`
      <div style="display:flex;flex-direction:column;gap:4px;font-size:12.5px;color:var(--ink-soft);margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border)">
        <div><b>شروع:</b> ${fmtDate(r.startDay,r.startMonth,r.startYear)} — ${r.startedByName}</div>
        ${readOnly? `<div><b>پایان:</b> ${fmtDate(r.finishedDay,r.finishedMonth,r.finishedYear)}</div>` : ''}
        <div><b>پیشرفت:</b> ${fmtNum(doneCount)} از ${fmtNum(r.steps.length)} مرحله</div>
      </div>
      <div style="max-height:50vh;overflow-y:auto">${stepsHtml}</div>` });
}

/* ======================= PAGE: OKR (اهداف) ======================= */
function toggleOkrObj(id){
  if(!state.okrOpenObjIds) state.okrOpenObjIds = [];
  const idx = state.okrOpenObjIds.indexOf(id);
  if(idx>=0) state.okrOpenObjIds.splice(idx,1); else state.okrOpenObjIds.push(id);
  render();
}
function toggleOkrKr(id){ state.okrExpandedKrId = state.okrExpandedKrId===id?null:id; render(); }
function actionToSaveBody(a){
  return { id:a.id, meetingId:a.meetingId, processId:a.processId, krId:a.krId, originType:a.originType, department:a.department, title:a.title, description:a.description, protocol:a.protocol, kpi:a.kpi, ownerId:a.ownerId, observerId:a.observerId, stepOrder:a.stepOrder, scheduleType:a.scheduleType, schYear:a.schYear, schMonth:a.schMonth, schDay:a.schDay, weekday:a.weekday, monthDay:a.monthDay, schTime:a.schTime, status:a.status };
}
function toggleOkrKrTasksModal(krId){ state.okrKrTasksModal = krId; render(); }
function closeOkrKrTasksModal(){ state.okrKrTasksModal = null; render(); }
function okrKrTasksModalHtml(){
  if(!state.okrKrTasksModal) return '';
  const kr = OKR_KRS.find(k=>k.id===state.okrKrTasksModal);
  if(!kr) return '';
  const obj = OKR_OBJECTIVES.find(o=>o.id===kr.objectiveId);
  const actions = MEETING_ACTIONS.filter(a=>a.krId===kr.id);
  return stdFormHtml({ entity:'تسک‌های KR', isEdit:true, name:'', width:480, onSave:`openActionModalWithOrigin('objective', ${kr.id})`, saveLabel:'ثبت تسک', onClose:'closeOkrKrTasksModal', body:`<div class="tf-note">${obj?obj.title+' ← ':''}${kr.title}</div>
      <div style="display:flex;flex-direction:column;gap:2px;margin:12px 0">
        ${actions.map(a=>`<div style="display:flex;align-items:center;gap:10px;padding:9px 4px;border-bottom:1px solid var(--border)">
          <button onclick="toggleActionDoneQuick(${a.id})" style="width:22px;height:22px;border-radius:50%;border:1.5px solid ${a.status==='done'?'#171614':'rgba(0,0,0,.22)'};background:${a.status==='done'?'#171614':'transparent'};display:flex;align-items:center;justify-content:center;cursor:pointer;flex:none">${a.status==='done'?ICO.checkmark:''}</button>
          <div style="flex:1;font-size:13px;cursor:pointer;${a.status==='done'?'color:var(--ink-faint);text-decoration:line-through':''}" onclick="closeOkrKrTasksModal();editMeetingAction(${a.id})">${a.title||a.description}</div>
        </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:10px 0">تسکی ثبت نشده</div>`}
      </div>` });
}
async function toggleActionDoneQuick(id){
  const a = MEETING_ACTIONS.find(x=>x.id===id); if(!a) return;
  const newStatus = a.status==='done' ? 'pending' : 'done';
  try{ await api('meeting_actions_save', {method:'POST', body:Object.assign({}, actionToSaveBody(a), {id, status:newStatus})}); a.status=newStatus; render(); }
  catch(e){ showToast('خطا در ذخیره'); }
}
async function deleteMeetingActionInline(id){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(a && isTaskDelegated(a)){ showToast('این تسک از جای دیگری ارجاع داده شده و قابل حذف نیست.'); return; }
  if(!confirm('این تسک حذف شود؟')) return;
  try{ await deleteMeetingActionApi(id); MEETING_ACTIONS = MEETING_ACTIONS.filter(a=>a.id!==id); render(); }
  catch(e){ showToast('خطا در حذف'); }
}
function toggleOkrAll(open){
  if(open) state.okrOpenObjIds = OKR_OBJECTIVES.map(o=>o.id);
  else state.okrOpenObjIds = [];
  render();
}
function pageOkr(){
  const openIds = state.okrOpenObjIds || [];
  const allOpen = OKR_OBJECTIVES.length>0 && OKR_OBJECTIVES.every(o=>openIds.includes(o.id));
  const rows = OKR_OBJECTIVES.map((o,idx)=>{
    const isOpen = openIds.includes(o.id);
    const krs = OKR_KRS.filter(k=>k.objectiveId===o.id);
    const hasObjNumbers = o.baseline!==null && o.target!==null;
    const objProgress = hasObjNumbers ? computeKrProgress(o.baseline, o.target, o.current!==null?o.current:o.baseline) : null;

    let krRows = '';
    if(isOpen){
      krRows = krs.map(kr=>{
        const owner = userById(kr.ownerId);
        const taskCount = MEETING_ACTIONS.filter(a=>a.krId===kr.id).length;
        const doneCount = MEETING_ACTIONS.filter(a=>a.krId===kr.id && a.status==='done').length;
        return `<div class="okr-click" style="display:flex;align-items:flex-start;gap:12px;padding:7px 16px 7px 8px;border-top:1px solid var(--border);background:#fff;cursor:pointer" onclick="editKrProgress(${kr.id})">
          <div style="width:40px;flex:none;display:flex;align-items:center;justify-content:space-between;height:20px">
            <span style="width:14px"></span>
            <span style="color:var(--ink-faint);font-size:15px">•</span>
          </div>
          <div style="width:260px;flex:none;font-size:12.5px;font-weight:600;text-align:right;padding-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${kr.title}</div>
          <div style="flex:none">${progressChartHtml(kr.baseline, kr.target, kr.current, kr.unit, kr.progress, 'kr')}</div>
          <div style="flex:1"></div>
          <div style="flex:none;display:flex;align-items:center;gap:0;padding-top:2px">
            <span style="font-size:11.5px;font-weight:600;white-space:nowrap">${owner? owner.fullName : ''}</span>
            <button onclick="event.stopPropagation();toggleOkrKrTasksModal(${kr.id})" style="display:flex;align-items:center;gap:4px;border:none;background:#F5F5F3;border-radius:20px;padding:4px 10px;margin-right:8px;cursor:pointer;font-family:inherit" title="تسک‌ها">
              <span style="display:inline-flex;width:13px;height:13px">${ICO.checkmark}</span><span class="num" style="font-size:11px;font-weight:700">${fmtNum(doneCount)}/${fmtNum(taskCount)}</span>
            </button>
          </div>
        </div>`;
      }).join('');
      krRows += `<div style="display:flex;align-items:center;gap:12px;padding:8px 16px 8px 8px;border-top:1px solid var(--border);background:#fff">
        <div style="width:40px;flex:none"></div>
        <div style="width:260px;flex:none;text-align:right"><button class="btn small" onclick="openKrModal(${o.id})">+KR</button></div>
      </div>`;
    }

    return `
    <div class="card" style="overflow:hidden;margin-bottom:8px;box-shadow:none;border-radius:12px" data-okr-obj-id="${o.id}">
      <div class="okr-click" style="display:flex;align-items:flex-start;gap:12px;padding:10px 16px;cursor:pointer" onclick="editObjective(${o.id})">
        <div style="width:40px;flex:none;display:flex;align-items:center;justify-content:space-between;height:22px">
          <span onpointerdown="okrPointerDown(event, ${o.id})" onclick="event.stopPropagation()" style="touch-action:none;cursor:grab;color:#C9C9C4;display:flex;align-items:center;justify-content:center" title="جابه‌جایی">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>
          </span>
          <span onclick="event.stopPropagation();toggleOkrObj(${o.id})" title="${isOpen?'بستن':'نمایش KRها'}" style="font-size:17px;color:var(--ink-faint);display:inline-block;line-height:1;font-weight:400;width:16px;text-align:center;cursor:pointer">${isOpen?'−':'+'}</span>
        </div>
        <div style="width:260px;flex:none;text-align:right;padding-top:2px;overflow:hidden;text-overflow:ellipsis">
          <div style="font-weight:700;font-size:14px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${o.title}</div>
        </div>
        <div style="flex:none">${hasObjNumbers? progressChartHtml(o.baseline, o.target, o.current, o.unit, objProgress, 'obj') : `<div style="width:220px"></div>`}</div>
        <div style="flex:1"></div>
        <div style="width:110px;flex:none;text-align:center;padding-top:2px">${statusBadge3(o.status)}</div>
        <div style="width:75px;flex:none;font-size:12px;color:var(--ink-faint);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-top:2px">${o.department}</div>
      </div>
      ${krRows}
    </div>`;
  }).join('');
  return pageShell({ title:'اهداف', tools:`
      <button class="pg-ctl" onclick="toggleOkrAll(${!allOpen})">${allOpen?'بستن همه':'بازکردن همه'}</button>
      <button class="btn" onclick="openObjectiveModal()">+ افزودن</button>`, body:`
  ${rows || `<div class="card card-pad" style="color:var(--ink-faint)">هنوز هدفی تعریف نشده</div>`}
  ${okrKrTasksModalHtml()}
  ` });
}
let okrDragObjId = null;
function okrPointerDown(e, id){
  e.preventDefault();
  okrDragObjId = id;
  document.addEventListener('pointermove', okrPointerMove);
  document.addEventListener('pointerup', okrPointerUp);
}
function okrPointerMove(e){
  if(okrDragObjId===null) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if(!el) return;
  const card = el.closest('[data-okr-obj-id]');
  if(!card) return;
  const targetId = parseInt(card.getAttribute('data-okr-obj-id'), 10);
  if(targetId===okrDragObjId) return;
  const fromIdx = OKR_OBJECTIVES.findIndex(o=>o.id===okrDragObjId);
  const toIdx = OKR_OBJECTIVES.findIndex(o=>o.id===targetId);
  if(fromIdx<0||toIdx<0) return;
  const [moved] = OKR_OBJECTIVES.splice(fromIdx,1);
  OKR_OBJECTIVES.splice(toIdx,0,moved);
  render();
}
async function okrPointerUp(){
  document.removeEventListener('pointermove', okrPointerMove);
  document.removeEventListener('pointerup', okrPointerUp);
  if(okrDragObjId===null) return;
  okrDragObjId = null;
  try{ await api('okr_objectives_reorder', {method:'POST', body:{order: OKR_OBJECTIVES.map((o,i)=>({id:o.id, sortOrder:i}))}}); }
  catch(e){ showToast('خطا در ذخیرهٔ ترتیب'); }
}
function openObjectiveModal(){ state.okrObjModal='new'; state.objFormDate=null; state.objFormDateMenuOpen=false; render(); }
function editObjective(id){
  state.okrObjModal=id;
  const o = OKR_OBJECTIVES.find(x=>x.id===id);
  state.objFormDate = (o && o.dueYear) ? {year:o.dueYear, month:o.dueMonth, day:o.dueDay} : null;
  state.objFormDateMenuOpen = false;
  render();
}
function closeObjectiveModal(){ state.okrObjModal=null; render(); }
function objectiveModalHtml(){
  if(!state.okrObjModal) return '';
  const isEdit = state.okrObjModal!=='new';
  const o = isEdit? OKR_OBJECTIVES.find(x=>x.id===state.okrObjModal) : null;
  if(isEdit && !o){ state.okrObjModal = null; return ''; }
  return stdFormHtml({ recordId: o? o.id : null, entity:'هدف', isEdit:isEdit, name:o? o.title : '', formKey:'objective', onSave:`saveObjectiveModal()`, onClose:'closeObjectiveModal', onDelete:o? `deleteObjective(${o.id})` : null, body:`
      <div class="field"><label>واحد</label><select id="obj-dept">${DEPARTMENTS.map(d=>`<option ${o&&o.department===d?'selected':''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label>هدف</label><input id="obj-title" value="${o?o.title:''}" placeholder="مثلاً: افزایش فروش و رشد درآمد"/></div>
      <div class="field"><label>اعداد هدف (اختیاری)</label>
        <div style="display:flex;gap:8px;margin-bottom:8px">
          <div style="flex:1"><div style="font-size:11px;color:var(--ink-faint);margin-bottom:3px">نقطهٔ شروع</div><input id="obj-baseline" type="number" value="${o&&o.baseline!==null?o.baseline:''}"/></div>
          <div style="flex:1"><div style="font-size:11px;color:var(--ink-faint);margin-bottom:3px">نقطهٔ تارگت</div><input id="obj-target" type="number" value="${o&&o.target!==null?o.target:''}"/></div>
        </div>
        <div style="display:flex;gap:8px">
          <div style="flex:1"><div style="font-size:11px;color:var(--ink-faint);margin-bottom:3px">نقطهٔ فعلی</div><input id="obj-current" type="number" value="${o&&o.current!==null?o.current:''}"/></div>
          <div style="flex:1"><div style="font-size:11px;color:var(--ink-faint);margin-bottom:3px">واحد اندازه‌گیری</div><input id="obj-unit" type="text" placeholder="مثلاً میلیارد" value="${o&&o.unit?o.unit:''}"/></div>
        </div>
      </div>
      <div style="display:flex;gap:8px">
        <div style="flex:1" class="field"><label>تاریخ</label>${singleDateDropdownHtml('objForm')}</div>
        <div style="flex:1" class="field"><label>وضعیت هدف</label><select id="obj-status">
          ${Object.entries(ACTION_STATUS_LABEL).map(([k,l])=>`<option value="${k}" ${status3(o&&o.status)===k?'selected':''}>${l}</option>`).join('')}
        </select></div>
      </div>` });
}
async function saveObjectiveModal(){
  const title = document.getElementById('obj-title').value.trim();
  if(!title){ alert('عنوان هدف را وارد کنید.'); return; }
  const unit = document.getElementById('obj-unit').value.trim();
  const baseline = document.getElementById('obj-baseline').value;
  const target = document.getElementById('obj-target').value;
  const current = document.getElementById('obj-current').value;
  const dueDate = state.objFormDate;
  const status = document.getElementById('obj-status').value;
  const body = { department: document.getElementById('obj-dept').value, title, unit, baseline, target, current, dueYear: dueDate?dueDate.year:'', dueMonth: dueDate?dueDate.month:'', dueDay: dueDate?dueDate.day:'', status };
  const isEdit = state.okrObjModal!=='new';
  if(isEdit) body.id = state.okrObjModal;
  try{
    await saveOkrObjectiveApi(body);
    showToast(isEdit?'هدف به‌روزرسانی شد':'هدف اضافه شد');
    state.okrObjModal = null;
    await loadOkrObjectives();
    render();
  }catch(e){ alert(e.message||'خطا در ثبت هدف'); }
}
async function deleteObjective(id){
  if(!confirm('این هدف حذف شود؟ (KRهای آن هم حذف می‌شوند)')) return;
  try{ await deleteOkrObjectiveApi(id); if(state.okrExpandedObjId===id) state.okrExpandedObjId=null; await Promise.all([loadOkrObjectives(), loadOkrKrs()]); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function resetKrFormDateState(){
  state.krFormRangeMode = null; state.krFormRangePickStart = null; state.krFormDateMenuOpen = false;
  state.krFormDateFrom = null; state.krFormDateTo = null;
}
function openKrModal(objectiveId){ state.okrKrModal = {mode:'new', objectiveId}; resetKrFormDateState(); render(); }
function editKrProgress(krId){
  const kr=OKR_KRS.find(k=>k.id===krId);
  state.okrKrModal = {mode:'edit', id:krId, objectiveId:kr.objectiveId};
  resetKrFormDateState();
  if(kr.fromYear){ state.krFormDateFrom = {year:kr.fromYear, month:kr.fromMonth, day:kr.fromDay}; state.krFormRangeMode = 'custom'; }
  if(kr.toYear){ state.krFormDateTo = {year:kr.toYear, month:kr.toMonth, day:kr.toDay}; state.krFormRangeMode = 'custom'; }
  render();
}
function closeKrModal(){ state.okrKrModal=null; render(); }
function krModalHtml(){
  if(!state.okrKrModal) return '';
  const {mode, id} = state.okrKrModal;
  const kr = mode==='edit'? OKR_KRS.find(k=>k.id===id) : null;
  if(mode==='edit' && !kr){ state.okrKrModal = null; return ''; }
  return stdFormHtml({ recordId: kr? kr.id : null, entity:'KR', isEdit:mode==='edit', name:kr? kr.title : '', formKey:'kr', onSave:`saveKrModal()`, onClose:'closeKrModal', onDelete:kr? `deleteKr(${kr.id})` : null, body:`
      <div class="field"><label>عنوان نتیجهٔ کلیدی KR</label><input id="kr-title" value="${kr?kr.title:''}" placeholder="مثلاً: افزایش فروش از ۲ میلیارد به ۳ میلیارد"/></div>
      <div class="field"><label>مسئول</label><select id="kr-owner">
        <option value="">— انتخاب مسئول —</option>
        ${APP_USERS.map(u=>`<option value="${u.id}" ${kr&&kr.ownerId===u.id?'selected':''}>${u.fullName}</option>`).join('')}
      </select></div>
      <div class="field"><label>اعداد نتیجهٔ کلیدی KR</label>
        <div style="display:flex;gap:8px;margin-bottom:8px">
          <div style="flex:1"><div style="font-size:11px;color:var(--ink-faint);margin-bottom:3px">نقطهٔ شروع</div><input id="kr-baseline" type="number" value="${kr?kr.baseline:''}"/></div>
          <div style="flex:1"><div style="font-size:11px;color:var(--ink-faint);margin-bottom:3px">نقطهٔ تارگت</div><input id="kr-target" type="number" value="${kr?kr.target:''}"/></div>
        </div>
        <div style="display:flex;gap:8px">
          <div style="flex:1"><div style="font-size:11px;color:var(--ink-faint);margin-bottom:3px">نقطهٔ فعلی</div><input id="kr-current" type="number" value="${kr?kr.current:''}"/></div>
          <div style="flex:1"><div style="font-size:11px;color:var(--ink-faint);margin-bottom:3px">واحد اندازه‌گیری</div><input id="kr-unit" type="text" placeholder="مثلاً درصد" value="${kr&&kr.unit?kr.unit:''}"/></div>
        </div>
      </div>
      <div class="field"><label>بازهٔ زمانی</label>${dateFilterDropdownHtml('krForm')}</div>` });
}
async function saveKrModal(){
  const title = document.getElementById('kr-title').value.trim();
  if(!title){ alert('عنوان را وارد کنید.'); return; }
  const unit = document.getElementById('kr-unit').value.trim();
  const baseline = document.getElementById('kr-baseline').value;
  const target = document.getElementById('kr-target').value;
  const current = document.getElementById('kr-current').value;
  if(baseline===''||target===''||current===''){ alert('نقطهٔ شروع، تارگت و مقدار فعلی را وارد کنید.'); return; }
  const ownerId = document.getElementById('kr-owner').value;
  const from = state.krFormDateFrom, to = state.krFormDateTo;
  const {mode, id, objectiveId} = state.okrKrModal;
  const dateFields = { fromYear:from?from.year:'', fromMonth:from?from.month:'', fromDay:from?from.day:'', toYear:to?to.year:'', toMonth:to?to.month:'', toDay:to?to.day:'' };
  const body = mode==='edit'? Object.assign({id, title, unit, baseline, target, current, ownerId}, dateFields) : Object.assign({objectiveId, title, unit, baseline, target, current, ownerId}, dateFields);
  try{
    await saveOkrKrApi(body);
    showToast(mode==='edit'?'KR به‌روزرسانی شد':'KR اضافه شد');
    state.okrKrModal = null;
    await loadOkrKrs();
    render();
  }catch(e){ alert(e.message||'خطا در ثبت KR'); }
}
async function deleteKr(id){
  if(!confirm('این KR حذف شود؟')) return;
  try{ await deleteOkrKrApi(id); await loadOkrKrs(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}


function actionMatchesDateRange(a, from, to){
  if(a.scheduleType==='range'){
    const e = taskRangeEnd(a);
    if(!e) return true;
    if(from && compareYMD(e.year,e.month,e.day, from.year,from.month,from.day) < 0) return false;
    if(to && compareYMD(a.schYear,a.schMonth,a.schDay, to.year,to.month,to.day) > 0) return false;
    return true;
  }
  if(!['on','until','from'].includes(a.scheduleType)) return true;
  if(!a.schYear) return true;
  if(from && compareYMD(a.schYear,a.schMonth,a.schDay, from.year,from.month,from.day) < 0) return false;
  if(to && compareYMD(a.schYear,a.schMonth,a.schDay, to.year,to.month,to.day) > 0) return false;
  return true;
}
function filterSelectThHtml(key, filterKey, options){
  const st = getTableState(key);
  const currentVal = st.filters[filterKey] || 'all';
  return `<th style="padding:4px;background:#fff"><select onchange="tableSetFilter('${key}','${filterKey}', this.value)" style="width:100%;font-family:inherit;font-size:10.5px;padding:3px;border:1px solid rgba(0,0,0,.14);border-radius:3px;background:#fff">
    ${options.map(([val,label])=>`<option value="${val}" ${currentVal===val?'selected':''}>${label}</option>`).join('')}
  </select></th>`;
}
function setTasksViewTab(v){ state.tasksViewTab = v; render(); }
function calChevronSvg(dir){ return `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="${dir<0?'15 6 9 12 15 18':'9 6 15 12 9 18'}"/></svg>`; }
function calendarWorkToolsHtml(){
  if(!state.calPageDate) state.calPageDate = getCurrentPersianYMD();
  if(!state.calPageView) state.calPageView = 'week';
  const viewLabels = {day:'روز', week:'هفته', month:'ماه', agenda:'برنامه کاری'};
  return `
    ${dateFilterDropdownHtml('calJump', { single:true, label:calPageTitleLabel(), onPick:(from)=>{ if(from) state.calPageDate = {year:from.year, month:from.month, day:from.day}; } })}
    <button class="cal-nav-btn" onclick="calPageNavDate(-1)" title="قبلی">${calChevronSvg(1)}</button>
    <button class="pg-ctl" onclick="calPageGoToday()">امروز</button>
    <button class="cal-nav-btn" onclick="calPageNavDate(1)" title="بعدی">${calChevronSvg(-1)}</button>
    ${pgSelectHtml('calView', Object.entries(viewLabels).map(([k,l])=>[k,l]), state.calPageView, "setCalPageView('%V%')")}
    ${taskScopeSelectHtml('calScope')}
  `;
}
function calendarWorkBodyHtml(){
  const view = state.calPageView || 'month';
  let mainContent = '';
  if(view==='day') mainContent = calendarDayViewHtml();
  else if(view==='week') mainContent = calendarWeekViewHtml();
  else if(view==='agenda') mainContent = calendarAgendaViewHtml();
  else mainContent = calendarMonthViewHtml();
  return mainContent;
}
/* بخش «انجام‌شده» تسک‌ها باز/بسته می‌شود و آخرین حالتش (برای همین مرورگر) می‌ماند */
function doneTasksOpen(){ try{ return localStorage.getItem('dentik.doneTasksOpen')!=='0'; }catch(e){ return true; } }
function toggleDoneTasksOpen(){ try{ localStorage.setItem('dentik.doneTasksOpen', doneTasksOpen()? '0' : '1'); }catch(e){} render(); }
function setTasksSearchQ(v){ state.tasksSearchQ = v; render(); }
function adminTaskRowHtml(a, doneMode){
  const overdue = !doneMode && isActionOverdue(a);
  const ownerNm = (userById(a.ownerId)||{}).fullName || '—';
  return `<div class="desk-row" onclick="openActionDetail(${a.id})">
    <div class="desk-row-line1">
      <span class="desk-check ${doneMode?'done':''}" title="${doneMode?'بازگشایی':'انجام شد'}" onclick="event.stopPropagation();setTaskStatus(${a.id}, '${doneMode?'in_progress':'done'}')">${doneMode?ICO.checkmark:''}</span>
      <div class="desk-title ${doneMode?'done':''}">${a.title||a.description}</div>
      <div class="desk-meta desk-owner">${ownerNm}</div>
      <div class="desk-spacer"></div>
    </div>
    <div class="desk-row-line2">
      <div class="desk-meta desk-when">${scheduleLabel(a)}</div>
      ${overdue ? `<span class="desk-late">دارای تأخیر</span>` : ''}
      ${doneMode ? '' : `<span class="desk-status">${actionStatusBadge(a.status)}</span>`}
    </div>
  </div>`;
}
function pageMeetingActionsAdmin(){
  const view = state.tasksViewTab || 'list';
  const viewTabs = `<button class="chip-filter ${view==='list'?'active':''}" onclick="setTasksViewTab('list')">لیست</button><button class="chip-filter ${view==='calendar'?'active':''}" onclick="setTasksViewTab('calendar')">تقویم</button>`;
  if(view==='calendar'){
    return pageShell({ title:'تسک‌ها', tabs:viewTabs, viewTabs, tableKey:'tasks', tools:`${calendarWorkToolsHtml()}<button class="btn" onclick="openMeetingActionModal()">+ تسک جدید</button>`, body: calendarWorkBodyHtml() });
  }
  if(!state.tasksRangeMode){
    state.tasksRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.tasksDateFrom = {year:today.year, month:MONTHS[0], day:'۱'};
    state.tasksDateTo = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const scope = currentTaskScope();
  const q = (state.tasksSearchQ||'').trim().toLowerCase();
  const list = MEETING_ACTIONS.filter(a=>{
    if(a.originType==='process') return false;
    if(!taskInScope(a, scope)) return false;
    if(!actionMatchesDateRange(a, state.tasksDateFrom, state.tasksDateTo)) return false;
    if(q){
      const ownerNm = (userById(a.ownerId)||{}).fullName || '';
      if(!(a.title||a.description||'').toLowerCase().includes(q) && !ownerNm.toLowerCase().includes(q)) return false;
    }
    return true;
  });
  const open = list.filter(a=>a.status!=='done');
  const done = list.filter(a=>a.status==='done');
  const emptyBox = `<div class="dt-empty-box">${ICO.inbox}<span>تسکی برای این فیلتر یافت نشد</span></div>`;
  return pageShell({ title:'تسک‌ها', tabs:viewTabs, viewTabs, tableKey:'tasks',
    tools:`${dateFilterDropdownHtml('tasks', {time:true})}
      ${taskScopeSelectHtml('tasksScope')}
      <label class="pg-search ${state.tasksSearchQ?'has-val':''}"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="text" placeholder="جستجو" value="${(state.tasksSearchQ||'').replace(/"/g,'&quot;')}" oninput="setTasksSearchQ(this.value)"/></label>
      <button class="btn" onclick="openMeetingActionModal()">+ تسک جدید</button>`, body:`
    ${open.length? `<div class="desk-list tasks-dense">${open.map(a=>adminTaskRowHtml(a,false)).join('')}</div>` : emptyBox}
    ${done.length ? `<div class="desk-sep desk-sep-toggle" onclick="toggleDoneTasksOpen()"><span class="desk-sep-chev">${doneTasksOpen()?'−':'+'}</span>انجام‌شده (${fmtNum(done.length)})</div>${doneTasksOpen()? `<div class="desk-list tasks-dense">${done.map(a=>adminTaskRowHtml(a,true)).join('')}</div>` : ''}` : ''}
  ` });
}
function changeDeYear(sel){ state.deYear = sel.value; render(); }
let autoSaveTimer = null;
function scheduleAutoSave(){
  if(autoSaveTimer) clearTimeout(autoSaveTimer);
  autoSaveTimer = setTimeout(()=>{ saveSheetData(); }, 900);
}
function onChanInput(channel, month, field, el){
  const n = parseFa(el.value);
  CHANNEL_DATA[channel][state.deYear][month][field] = n;
  el.value = n ? fmtNum(n) : '';
  const pos = el.value.length; if(el.setSelectionRange) el.setSelectionRange(pos,pos);
  refreshChannelFooter(channel);
  scheduleAutoSave();
}
function refreshChannelFooter(channel){
  const year = state.deYear;
  const t = channelYearTotals(channel, year);
  const set = (id,val)=>{ const el=document.getElementById(id); if(el) el.textContent = val; };
  set('fa-'+channel, fmtNum(t.adSpend));
  set('fv-'+channel, fmtNum(t.visitors));
  set('fl-'+channel, fmtNum(t.leads));
  set('fs-'+channel, fmtNum(t.salesCount));
  set('fm-'+channel, fmtNum(t.salesAmount));
}
async function saveSheetData(){
  try{ await saveFunnelData(); showToast('اطلاعات ذخیره شد'); }
  catch(e){ showToast('خطا در ذخیره‌سازی: ' + (e.message||'')); }
}

const CHANNEL_SHEET_HEADER = ['ماه','تعداد بازدیدکننده','تعداد لید','تعداد مشتری','مبلغ فروش'];
function downloadSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const year = state.deYear;
  const wb = XLSX.utils.book_new();
  CHANNELS.forEach(ch=>{
    const y = CHANNEL_DATA[ch][year];
    const rows = MONTHS.map(m=>{
      const d = y[m];
      return [m, d.visitors, d.leads, d.salesCount, d.salesAmount];
    });
    const ws = XLSX.utils.aoa_to_sheet([CHANNEL_SHEET_HEADER, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, CHANNEL_LABEL[ch]);
  });
  XLSX.writeFile(wb, `dentik-channels-${year}.xlsx`);
}
function triggerUpload(){ const el = document.getElementById('de-upload-input'); if(el) el.click(); }
function handleUploadFile(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      let matchedTotal = 0;
      CHANNELS.forEach(ch=>{
        const sheetName = wb.SheetNames.find(n=> n===CHANNEL_LABEL[ch]);
        if(!sheetName) return;
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(ws, {header:1});
        const header = (rows[0]||[]).map(h=>String(h).trim());
        const validHeader = CHANNEL_SHEET_HEADER.every((h,i)=> header[i]===h);
        if(!validHeader || rows.length<2) return;
        rows.slice(1).forEach(r=>{
          const monthName = String(r[0]||'').trim();
          if(MONTHS.includes(monthName)){
            CHANNEL_DATA[ch][state.deYear][monthName] = {
              visitors: Number(r[1])||0, leads: Number(r[2])||0,
              salesCount: Number(r[3])||0, salesAmount: Number(r[4])||0,
            };
            matchedTotal++;
          }
        });
      });
      if(matchedTotal===0){ alert('فرمت فایل اکسل با قالب جدول کانال‌های Dentik مطابقت ندارد.'); input.value=''; return; }
      input.value='';
      render();
      saveSheetData();
    }catch(err){
      alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.');
      input.value='';
    }
  };
  reader.readAsArrayBuffer(file);
}


/* ======================= CHECK-IN MODAL ======================= */
function checkinModal(){
  if(!state.krModal) return '';
  let k, o;
  OBJECTIVES.forEach(ob=>ob.krs.forEach(kk=>{ if(kk.id===state.krModal){ k=kk; o=ob; } }));
  return stdFormHtml({ entity:'به‌روزرسانی KR', isEdit:false, name:'', onSave:`saveCheckin('${k.id}')`, onClose:'closeModal', body:`<div class="tf-note">${k.name}</div>
      <div class="field"><label>مقدار فعلی (${k.unit})</label><input type="number" value="${k.current}" id="ci-val"/></div>
      <div class="field"><label>وضعیت</label>
        <select id="ci-status">
          <option value="green" ${k.status==='green'?'selected':''}>🟢 در مسیر</option>
          <option value="amber" ${k.status==='amber'?'selected':''}>🟡 در معرض ریسک</option>
          <option value="red" ${k.status==='red'?'selected':''}>🔴 خارج از مسیر</option>
          <option value="blue">🔵 تکمیل‌شده</option>
        </select>
      </div>
      <div class="field"><label>توضیح کوتاه</label><textarea placeholder="مثلاً: تعداد سرنخ کافی نبود...">${k.blocker||''}</textarea></div>` });
}
function saveCheckin(krId){
  const val = parseFloat(document.getElementById('ci-val').value);
  const status = document.getElementById('ci-status').value;
  OBJECTIVES.forEach(o=>o.krs.forEach(k=>{ if(k.id===krId){ k.current = val; k.status = status; k.history.push(val); } }));
  state.krModal = null;
  render();
}

/* ======================= NAV / SHELL ======================= */
const NAV_CUSTOMERS = [['persons','اشخاص',ICO.people], ['products','محصولات',ICO.funnel], ['sales','فروش',ICO.report], ['ads','تبلیغات',ICO.funnel], ['customers','کانال‌های بازاریابی',ICO.edit], ['customerReports','گزارش بازاریابی و فروش',ICO.funnel]];
const NAV_MEETINGS = [['meetings','صورتجلسات',ICO.activity], ['activities','فرایندها',ICO.activity], ['okr','اهداف',ICO.target], ['meetingActionsAdmin','تسک‌ها',ICO.report]];

function navLinks(items){
  return items.map(([p,label,icon])=>`<a class="nav-item ${state.page===p?'active':''}" href="#/${p}" onclick="event.preventDefault();nav('${p}')">${icon}${label}</a>`).join('');
}
function navGroup(key, label, items){
  if(!items.length) return '';
  return `
  <div class="nav-group-head ${state.navOpen[key]?'open':''}" onclick="toggleNavSection('${key}')">
    <span>${label}</span><span class="chev">›</span>
  </div>
  ${state.navOpen[key] ? `<div class="nav-group-items">${navLinks(items)}</div>` : ''}
  `;
}
const NAV_MAIN = [
  ['myMeetingActions','داشبورد',ICO.dash, ()=>hasPerm('myMeetingActions')],
  ['meetingActionsAdmin','تسک‌ها',ICO.checkmark, ()=>hasPerm('meetingActionsAdmin')],
  ['activities','فرایندها',ICO.activity, ()=>hasPerm('activities')],
  ['meetings','جلسات',ICO.doc, ()=>hasPerm('meetings')],
  ['okr','اهداف',ICO.target, ()=>hasPerm('okr')],
  ['brandingSegmentation','برندینگ',ICO.people, ()=>hasPerm('brandingSegmentation')],
  ['marketingHub','بازاریابی',ICO.funnel, ()=>hasAnyPerm(['ads','campaigns','customers','customerReports'])],
  ['marketingLab','بازاریابی (آزمایشی)',ICO.funnel, ()=>hasPerm('marketingLab')],
  ['salesHub','فروش',ICO.report, ()=>hasAnyPerm(['persons','products','sales'])],
  ['services','خدمات',ICO.support, ()=>hasPerm('services')],
  ['finance','مالی',ICO.wallet, ()=>hasPerm('finance')],
  ['purchasing','خرید و انبار',ICO.box, ()=>hasPerm('purchasing')],
  ['feedbackAdmin','نرم‌افزار',ICO.dots, ()=>hasPerm('feedbackAdmin')],
  ['settingsHub','تنظیمات',ICO.settings, ()=>hasAnyPerm(['users','roles','businessUnits','mktChannelsAdmin','adTypesSettings','settingsCalendar','activityAudit','tablesSettings','menuSettings'])],
];

/* ======================= مالی: دریافت و پرداخت، حساب‌ها، بودجه =======================
   کاربر فقط «دریافت / پرداخت / انتقال» ثبت می‌کند؛ سند دوطرفهٔ هر تراکنشِ انجام‌شده از finJournal ساخته می‌شود.
   - وضعیت سه‌حالتهٔ استاندارد: انجام‌نشده = برنامه‌ریزی‌شده، در حال انجام = در جریان (مثلاً چک وصول‌نشده)، انجام‌شده = واقعی.
     موجودی حساب‌ها و «واقعی» بودجه فقط از انجام‌شده‌ها؛ بقیه «تعهدشده» حساب می‌شوند.
   - واحدها: کاربری که «همهٔ واحدها» ندارد فقط حساب‌ها، اسناد و بودجهٔ واحد خودش (واحد پروفایل کاربر) را می‌بیند؛ api.php هم همین را اعمال می‌کند.
   - بودجه: سال × ماه × سرفصل × واحد. هزینه برای هر واحد، درآمد در سطح کل شرکت (unitId = 0).
     کنترل: بودجهٔ انباشته از ابتدای سال تا پایان ماهِ پرداخت − (انجام‌شده + تعهدشده). سرفصل «کنترلی» اجازهٔ عبور نمی‌دهد.
   - فاکتور فروش = طلب از مشتری (بدهکار ۱۱۳۰ / بستانکار فروش ۴۱۱۰ + مالیات ۲۳۱۰)؛ دریافتِ متصل به فاکتور آن را تسویه می‌کند. */
let FIN = { loaded:false, loading:false, ready:true, myUnit:0, allUnits:false, accounts:[], cats:[], txns:[], budgets:[], settings:{} };
let FIN_VAT = null;
const FIN_KINDS = [['receipt','دریافت'],['payment','پرداخت'],['transfer','انتقال']];
const FIN_METHODS = [['transfer','انتقال / کارت به کارت'],['card','کارتخوان'],['cash','نقد'],['cheque','چک']];
const FIN_ACC_KINDS = [['bank','بانک'],['cash','صندوق'],['petty','تنخواه']];
const FIN_CAT_TYPES = [['expense','هزینه'],['income','درآمد'],['balance','ترازنامه‌ای (آورده، وام، پیش‌پرداخت)']];
const finCan = k => can('finance', k);
function finMapCats(rows){ return (rows||[]).map(c=>({ id:+c.id, parentId: c.parent_id? +c.parent_id : 0, name:c.name||'', type:c.type||'expense', code:c.code||'', ctrl:+c.ctrl===1, sys:c.sys||'', active:+c.active!==0, sortOrder:+c.sort_order||0 })); }
async function loadFinData(){
  try{
    const d = await api('fin_data');
    FIN.ready = d.ready!==false; FIN.myUnit = +d.myUnit||0; FIN.allUnits = !!d.allUnits;
    FIN.accounts = (d.accounts||[]).map(a=>({ id:+a.id, name:a.name||'', kind:a.kind||'bank', unitId: a.unit_id? +a.unit_id : 0, accountNo:a.account_no||'', opening:+a.opening_balance||0, active:+a.active!==0, sortOrder:+a.sort_order||0 }));
    FIN.cats = finMapCats(d.categories);
    FIN.txns = digitsIn(d.transactions||[]).map(t=>({ id:+t.id, docNo:+t.doc_no||0, kind:t.kind, year:t.year, month:t.month, day:t.day, key:+t.date_key||0, amount:+t.amount||0,
      accountId: t.account_id? +t.account_id : 0, toAccountId: t.to_account_id? +t.to_account_id : 0, personId: t.person_id? +t.person_id : 0, catId: t.category_id? +t.category_id : 0,
      unitId: t.unit_id? +t.unit_id : 0, saleId: t.sale_id? +t.sale_id : 0, purchaseId: t.purchase_id? +t.purchase_id : 0, method:t.method||'transfer', refNo:t.ref_no||'', chequeNo:t.cheque_no||'',
      dueYear:t.due_year||'', dueMonth:t.due_month||'', dueDay:t.due_day||'', status:status3(t.status), note:t.note||'', filePath:t.file_path||'', fileName:t.file_name||'',
      reconciled:+t.reconciled===1, createdBy: t.created_by? String(t.created_by) : '', createdAt:t.created_at||'' }));
    FIN.budgets = digitsIn(d.budgets||[]).map(b=>({ year:b.year, month:+b.month, catId:+b.category_id, unitId:+b.unit_id||0, amount:+b.amount||0 }));
    FIN.settings = d.settings || {};
    if(FIN.settings.vatRate!==undefined) FIN_VAT = +FIN.settings.vatRate||0;
  }catch(e){ FIN.ready = false; }
  FIN.loaded = true;
}
function finEnsure(){
  if(!FIN.loaded && !FIN.loading){ FIN.loading = true; loadFinData().then(()=>{ FIN.loading = false; render(); }); }
  invEnsure();
}
async function loadFinVat(){ if(FIN_VAT!==null) return; try{ const r = await api('fin_vat_get'); FIN_VAT = r && r.vatRate!==null ? +r.vatRate : 0; }catch(e){ FIN_VAT = 0; } }

/* ---- پایه ---- */
const finKey = (y, m, d) => parseFa(y)*10000 + (MONTHS.indexOf(m)+1)*100 + parseFa(d);
const finMonthOf = t => Math.floor((t.key%10000)/100);
const finAcc = id => FIN.accounts.find(a=>a.id===+id);
const finCat = id => FIN.cats.find(c=>c.id===+id);
const finUnitName = id => (BUSINESS_UNITS.find(u=>+u.id===+id)||{}).name || '';
const finDone = t => t.status==='done';
const finKindLabel = k => mkLabel(FIN_KINDS, k);
function finMyUnitId(){
  if(FIN.myUnit) return FIN.myUnit;
  const u = state.authUser && BUSINESS_UNITS.find(b=>b.name===state.authUser.department);
  return u ? +u.id : 0;
}
/* واحدِ انتخاب‌شده در صفحه: 0 = همهٔ واحدها (فقط برای کسی که دسترسی همهٔ واحدها دارد) */
function finScopeUnit(){ return FIN.allUnits ? (+state.finUnit||0) : finMyUnitId(); }
function finAccountsInScope(){ const u = finScopeUnit(); return FIN.accounts.filter(a=>!u || a.unitId===u); }
function finTxnsInScope(){
  const u = finScopeUnit(); if(!u) return FIN.txns;
  return FIN.txns.filter(t=>t.unitId===u || (t.kind==='transfer' && [t.accountId, t.toAccountId].some(id=>(finAcc(id)||{}).unitId===u)));
}
function finAccLabel(a){ return a ? `${a.name}${FIN.allUnits && a.unitId ? ` (${finUnitName(a.unitId)})` : ''}` : '—'; }
function finAccBalance(id, uptoKey){
  const a = finAcc(id); let b = a ? a.opening : 0;
  FIN.txns.forEach(t=>{
    if(!finDone(t) || (uptoKey && t.key>uptoKey)) return;
    if(t.kind==='receipt' && t.accountId===id) b += t.amount;
    else if(t.kind==='payment' && t.accountId===id) b -= t.amount;
    else if(t.kind==='transfer'){ if(t.accountId===id) b -= t.amount; if(t.toAccountId===id) b += t.amount; }
  });
  return b;
}
/* فاکتور: مبلغ دریافت‌شده (انجام‌شده) و در جریان */
function finSalePaid(saleId, exceptId){ return FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+saleId && finDone(t) && t.id!==exceptId).reduce((s,t)=>s+t.amount, 0); }
function finSaleOpen(saleId, exceptId){ return FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+saleId && !finDone(t) && t.id!==exceptId).reduce((s,t)=>s+t.amount, 0); }
/* مانده‌حساب شخص: + = بدهکار (طلب ما)، − = بستانکار */
function finPersonBalance(pid){
  let b = SALES.filter(s=>+s.customerId===+pid).reduce((s,x)=>s+saleTotal(x.id), 0);
  b -= INV.purchases.filter(p=>p.supplierId===+pid).reduce((s,p)=>s+invPurchaseTotal(p.id), 0);
  FIN.txns.forEach(t=>{
    if(!finDone(t) || t.personId!==+pid) return;
    if(t.kind==='receipt' && !t.catId) b -= t.amount;
    if(t.kind==='payment' && !t.catId) b += t.amount;
  });
  return b;
}
/* درآمد فروش یک فاکتور = مبلغ پس از تخفیف، بدون مالیات (مالیات بدهی است، نه درآمد) */
function finSaleRevenue(s){ const m = saleSums(saleItemsFor(s.id), saleCfgOf(s)); return m.gross - m.disc; }
function finCatCode(c){ return c ? (c.code || (c.type==='income' ? '4900' : c.type==='expense' ? '6900' : c.type==='purchase' ? '1150' : '1990')) : ''; }
/* سند حسابداری دوطرفهٔ یک تراکنش */
function finJournal(t){
  const acc = id => ({ code:'1110', name:`موجودی نقد و بانک — ${(finAcc(id)||{}).name||'؟'}` });
  const pname = (CUSTOMERS.find(c=>c.id===t.personId)||{}).name || '';
  const cat = () => { const c = finCat(t.catId); return { code:finCatCode(c), name: c ? c.name : '؟' }; };
  const L = [], dr = x => L.push({ ...x, debit:t.amount, credit:0 }), cr = x => L.push({ ...x, debit:0, credit:t.amount });
  if(t.kind==='transfer'){ dr(acc(t.toAccountId)); cr(acc(t.accountId)); }
  else if(t.kind==='receipt'){ dr(acc(t.accountId)); cr(t.catId ? cat() : { code:'1130', name:`حساب‌های دریافتنی — ${pname}` }); }
  else { dr(t.catId ? cat() : { code:'2110', name:`حساب‌های پرداختنی — ${pname}` }); cr(acc(t.accountId)); }
  return L;
}
/* سرفصل‌ها به ترتیب درختی: [{c, depth}] */
function finCatTree(types, onlyActive){
  const list = FIN.cats.filter(c=>types.includes(c.type) && (!onlyActive || c.active)).sort((a,b)=>a.sortOrder-b.sortOrder || a.id-b.id);
  const out = [];
  list.filter(c=>!c.parentId || !list.some(p=>p.id===c.parentId)).forEach(c=>{ out.push({ c, depth:0 }); list.filter(k=>k.parentId===c.id).forEach(k=>out.push({ c:k, depth:1 })); });
  return out;
}
function finSubject(t){
  if(t.kind==='transfer') return 'انتقال بین حساب‌ها';
  const c = finCat(t.catId);
  if(c) return c.name;
  if(t.saleId){ const s = SALES.find(x=>+x.id===t.saleId); return s ? `تسویهٔ فاکتور ${faDigits(saleNo(s))}` : 'تسویهٔ فاکتور'; }
  if(t.purchaseId){ const p = invPurchase(t.purchaseId); return p ? `تسویهٔ خرید ${faDigits(p.docNo)}` : 'تسویهٔ فاکتور خرید'; }
  return t.kind==='receipt' ? 'دریافت از طرف حساب' : 'پرداخت به طرف حساب';
}
function finKindBadge(k){ return `<span class="fin-kind fin-k-${k}">${finKindLabel(k)}</span>`; }
function finAmountHtml(t){
  const sign = t.kind==='receipt' ? '+' : t.kind==='payment' ? '−' : '';
  return `<span class="num fin-amt fin-a-${t.kind}">${sign}${fmtNum(t.amount)}</span>`;
}
function finPeriod(){
  if(!state.finRangeMode){
    const t = getCurrentPersianYMD();
    state.finRangeMode = 'year';
    state.finDateFrom = {year:t.year, month:MONTHS[0], day:'۱'};
    state.finDateTo = {year:t.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const f = state.finDateFrom, t = state.finDateTo;
  return { a: f ? finKey(f.year, f.month, f.day) : 0, b: t ? finKey(t.year, t.month, t.day) : 1e9 };
}
function finLockKey(){ const s = FIN.settings; return s.lockYear ? finKey(faDigits(s.lockYear), s.lockMonth, faDigits(s.lockDay||'0')) : 0; }

/* ---- بودجه ---- */
function finBudgetSum(catId, unitId, year, m1, m2){
  return FIN.budgets.filter(b=>b.catId===catId && b.year===year && b.month>=m1 && b.month<=m2 && (unitId===null ? true : b.unitId===unitId)).reduce((s,b)=>s+b.amount, 0);
}
function finBudgetCell(catId, unitId, year, m){ const b = FIN.budgets.find(x=>x.catId===catId && x.unitId===unitId && x.year===year && x.month===m); return b ? b.amount : 0; }
/* واقعیِ یک سرفصل در یک ماه: { done, open } — unitId null = همهٔ واحدها */
function finActual(c, unitId, year, m1, m2){
  const r = { done:0, open:0 };
  if(c.sys==='sales'){
    if(unitId) return r;
    SALES.forEach(s=>{ if(s.year!==year) return; const m = MONTHS.indexOf(s.month)+1; if(m>=m1 && m<=m2) r.done += finSaleRevenue(s); });
  }
  if(c.type==='expense' || c.type==='purchase'){
    INV.purchases.forEach(p=>{
      if(p.year!==year || (unitId && p.unitId!==unitId)) return;
      const m = Math.floor((p.key%10000)/100); if(m<m1 || m>m2) return;
      invItemsOf(p.id).forEach(i=>{ if(c.type==='purchase' ? i.kind==='stock' : (i.kind==='expense' && i.catId===c.id)) r.done += invLineNet(i); });
    });
    if(c.type==='purchase') return r;
  }
  const kind = c.type==='income' ? 'receipt' : 'payment';
  FIN.txns.forEach(t=>{
    if(t.kind!==kind || t.catId!==c.id || t.year!==year || (unitId && t.unitId!==unitId)) return;
    const m = finMonthOf(t); if(m<m1 || m>m2) return;
    if(finDone(t)) r.done += t.amount; else r.open += t.amount;
  });
  return r;
}
/* وضعیت بودجه برای فرم پرداخت (انباشته تا پایان ماهِ پرداخت) */
function finBudgetStatus(catId, unitId, year, m, exceptId, exceptPurchaseId){
  const c = finCat(catId);
  if(!c || !['expense','purchase'].includes(c.type) || !unitId || !FIN.budgets.some(b=>b.catId===catId && b.unitId===unitId && b.year===year)) return null;
  const budget = finBudgetSum(catId, unitId, year, 1, m);
  let done = 0, open = 0;
  FIN.txns.forEach(t=>{ if(t.kind!=='payment' || t.catId!==catId || t.unitId!==unitId || t.year!==year || finMonthOf(t)>m || t.id===exceptId) return; if(finDone(t)) done += t.amount; else open += t.amount; });
  INV.purchases.forEach(p=>{ if(p.id===exceptPurchaseId || p.unitId!==unitId || p.year!==year || Math.floor((p.key%10000)/100)>m) return;
    invItemsOf(p.id).forEach(i=>{ if(c.type==='purchase' ? i.kind==='stock' : (i.kind==='expense' && i.catId===catId)) done += invLineNet(i); }); });
  return { cat:c, budget, done, open, left: budget - done - open };
}
function finPctClass(p){ return p>1 ? 'over' : p>=.9 ? 'warn' : 'ok'; }

/* ======================= صفحه ======================= */
function setFinTab(t){ state.finTab = t; render(); }
function finTabsList(){
  return [['txns','دریافت و پرداخت'],['cheques','چک‌ها'],['accounts','حساب‌ها'],['budget','بودجه'],['reports','گزارش‌ها'],['settings','تنظیمات']]
    .filter(([k])=> k==='settings' ? finCan('settings') : k==='reports' ? FIN.allUnits : true);
}
function pageFinance(){
  finEnsure();
  if(FIN.loaded && !SALES.length && !state.finSalesLoaded){ state.finSalesLoaded = true; Promise.all([loadSales(), loadCustomers()]).then(render); }
  const tabs = finTabsList();
  let tab = state.finTab; if(!tabs.find(t=>t[0]===tab)) tab = 'txns';
  const sub = { txns:finTxnsHtml, cheques:finChequesHtml, accounts:finAccountsHtml, budget:finBudgetHtml, reports:finReportsHtml, settings:finSettingsHtml }[tab];
  const u = !FIN.allUnits && finMyUnitId() ? ` — ${finUnitName(finMyUnitId())}` : '';
  return hubRender('مالی'+u, stdTabsHtml(tabs, tab, 'setFinTab'), ()=> !FIN.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات مالی…</div>` }) : sub());
}
function finNotes(){
  if(!FIN.ready) return `<div class="tf-note" style="margin-bottom:14px">جدول‌های مالی هنوز در دیتابیس ساخته نشده‌اند — فایل <b>add_finance.sql</b> را اجرا کنید.</div>`;
  if(!FIN.allUnits && !finMyUnitId()) return `<div class="tf-note" style="margin-bottom:14px">واحد شما در پروفایل کاربری مشخص نیست؛ مدیر سیستم باید در «کاربرها» واحد شما را تعیین کند تا حساب‌ها و بودجهٔ واحدتان را ببینید.</div>`;
  return '';
}
function finUnitPicker(allLabel){
  if(!FIN.allUnits) return '';
  return pgSelectHtml('finUnit', [['', allLabel||'همهٔ واحدها'], ...BUSINESS_UNITS.map(u=>[String(u.id), u.name])], state.finUnit||'', "state.finUnit='%V%';render()");
}

/* ---- دریافت و پرداخت ---- */
function finTxnsHtml(){
  const P = finPeriod();
  const scope = finTxnsInScope();
  const list = scope.filter(t=>t.key>=P.a && t.key<=P.b);
  const cash = finAccountsInScope().reduce((s,a)=>s+finAccBalance(a.id), 0);
  const sumOf = (kind, done) => list.filter(t=>t.kind===kind && finDone(t)===done).reduce((s,t)=>s+t.amount, 0);
  const openIn = sumOf('receipt', false), openOut = sumOf('payment', false);
  const tiles = [
    dbKpi('موجودی نقد و بانک', fmtToman(cash), `${fmtNum(finAccountsInScope().length)} حساب`, 'موجودی امروزِ حساب‌ها (فقط اسناد انجام‌شده)'),
    dbKpi('دریافت', fmtToman(sumOf('receipt', true)), openIn ? `در جریان: ${fmtToman(openIn)}` : '', 'دریافت‌های انجام‌شدهٔ دوره'),
    dbKpi('پرداخت', fmtToman(sumOf('payment', true)), openOut ? `در جریان: ${fmtToman(openOut)}` : '', 'پرداخت‌های انجام‌شدهٔ دوره'),
    dbKpi('خالص', fmtToman(sumOf('receipt', true) - sumOf('payment', true)), '', 'دریافت − پرداخت (انجام‌شده)'),
  ];
  const party = t => t.personId ? ((CUSTOMERS.find(c=>c.id===t.personId)||{}).name||'') : '';
  const accTxt = t => t.kind==='transfer' ? `${(finAcc(t.accountId)||{}).name||'—'} ← ${(finAcc(t.toAccountId)||{}).name||'—'}` : ((finAcc(t.accountId)||{}).name||'—');
  const cols = [
    { id:'no', label:'شماره', width:64, sort:t=>t.docNo, cell:t=>faDigits(t.docNo) },
    { id:'date', label:'تاریخ', width:96, sort:t=>t.key*100000+t.id, cell:t=>fmtDateShort(t.day, t.month, t.year) },
    { id:'kind', label:'نوع', width:80, filter:'select', options:[['all','همهٔ انواع'], ...FIN_KINDS], match:(t,v)=>t.kind===v, cell:t=>finKindBadge(t.kind) },
    { id:'party', label:'طرف حساب', align:'right', keepDigits:true, sort:party, filter:true, text:party, cell:t=>t.personId ? customerLinkHtml(t.personId) : '—' },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:finSubject, cell:t=>`${finSubject(t)}${t.note? `<span class="fin-sub">${String(t.note).replace(/</g,'&lt;')}</span>` : ''}` },
    ...(FIN.allUnits ? [{ id:'unit', label:'واحد', filter:true, text:t=>finUnitName(t.unitId), cell:t=>finUnitName(t.unitId)||'—' }] : []),
    { id:'account', label:'حساب', keepDigits:true, filter:true, text:accTxt, cell:accTxt },
    { id:'method', label:'روش', filter:true, text:t=>mkLabel(FIN_METHODS, t.method), cell:t=>`${mkLabel(FIN_METHODS, t.method)}${t.method==='cheque' && t.dueYear ? `<span class="fin-sub">سررسید ${fmtDateShort(t.dueDay, t.dueMonth, t.dueYear)}</span>` : ''}` },
    { id:'amount', label:'مبلغ (تومان)', sort:t=>t.amount, cell:finAmountHtml,
      total:L=>{ const n = L.reduce((s,t)=>s + (t.kind==='receipt' ? t.amount : t.kind==='payment' ? -t.amount : 0), 0); return `<span class="num fin-amt ${n<0?'fin-a-payment':'fin-a-receipt'}">${n<0?'−':''}${fmtNum(Math.abs(n))}</span>`; } },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همهٔ وضعیت‌ها'], ...Object.entries(ACTION_STATUS_LABEL)], match:(t,v)=>t.status===v, cell:t=>statusBadge3(t.status) },
  ];
  return pageShell({ title:'دریافت و پرداخت', tableKey:'finTxns', tools:`${finUnitPicker()}${dateFilterDropdownHtml('fin')}${dtToolsHtml('finTxns', cols)}${finCan('record')? `<button class="btn" onclick="openFinTxn('new','payment')">+ ثبت دریافت یا پرداخت</button>` : ''}`,
    body:`${finNotes()}<div class="db-kpis mk-kpis" style="margin-bottom:14px">${tiles.join('')}</div>
    ${dentikTable('finTxns', { cols, list, totals:true, emptyText:'در این دوره دریافت یا پرداختی ثبت نشده', rowClick:t=>`openFinTxn(${t.id})` })}` });
}

/* ---- فرم دریافت / پرداخت / انتقال ---- */
function openFinTxn(id, kind, pre){
  const t = id==='new' ? null : FIN.txns.find(x=>x.id===+id);
  if(id!=='new' && !t){ if(!FIN.loaded){ finEnsure(); } return; }
  sfForgetInputs('closeFinTxn');
  pre = pre || {};
  state.finTxnForm = t ? t.id : 'new';
  state.finTxnKind = t ? t.kind : (kind||'payment');
  state.finTxnStatus = t ? t.status : (pre.status||'done');
  state.finTxnPerson = t ? t.personId : (pre.personId||0);
  state.finTxnSale = t ? t.saleId : (pre.saleId||0);
  state.finTxnPurchase = t ? t.purchaseId : (pre.purchaseId||0);
  state.finTxnFile = t && t.filePath ? { path:t.filePath, name:t.fileName } : null;
  state.finTxnPre = pre;
  if(!FIN.loaded){ finEnsure(); }
  render();
  if(!t) setTimeout(()=>{ const el = document.getElementById('ft-amount'); if(el && !el.value) el.focus(); }, 30);
}
function closeFinTxn(){ state.finTxnForm = null; state.finTxnPre = null; state.finTxnFile = null; render(); }
function finTxnHarvest(){ const el = document.getElementById('cc-fin-id'); if(el) state.finTxnPerson = +el.value||0; const s = document.getElementById('ft-sale'); if(s) state.finTxnSale = +s.value||0; const p = document.getElementById('ft-pur'); if(p) state.finTxnPurchase = +p.value||0; }
function setFinTxnKind(k){ finTxnHarvest(); state.finTxnKind = k; if(k!=='receipt') state.finTxnSale = 0; if(k!=='payment') state.finTxnPurchase = 0; SF_DIRTY.closeFinTxn = true; render(); }
function finTxnRefresh(){ finTxnHarvest(); render(); }
CC_ON_PICK.fin = id => { state.finTxnPerson = +id||0; state.finTxnSale = 0; state.finTxnPurchase = 0; render(); };
function finTxnPickPurchase(el){
  state.finTxnPurchase = +el.value||0;
  const p = invPurchase(state.finTxnPurchase), amt = document.getElementById('ft-amount');
  if(p && amt){ const own = FIN.txns.find(x=>x.id===+state.finTxnForm); const pd = invPaid(p.id); const left = invPurchaseTotal(p.id) - pd.paid - pd.open + (own && own.purchaseId===p.id ? own.amount : 0); if(left>0) amt.value = fmtNum(left); }
  render();
}
function finTxnPickSale(el){
  state.finTxnSale = +el.value||0;
  const s = SALES.find(x=>+x.id===state.finTxnSale);
  const amt = document.getElementById('ft-amount');
  if(s && amt){ const left = saleTotal(s.id) - finSalePaid(s.id, +state.finTxnForm||0) - finSaleOpen(s.id, +state.finTxnForm||0); if(left>0) amt.value = fmtNum(left); }
  render();
}
function finAmountInput(el){
  const v = parseFa(el.value); el.value = v ? fmtNum(v) : '';
  const w = document.getElementById('ft-words'); if(w) w.textContent = v ? faNumWords(v)+' تومان' : '';
}
async function finTxnUpload(el){
  const file = el.files[0]; if(!file) return;
  const fd = new FormData(); fd.append('file', file);
  try{
    const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd });
    const data = await res.json();
    if(!res.ok) throw new Error(data.error || 'خطا در آپلود');
    finTxnHarvest(); state.finTxnFile = { path:data.path, name:data.name }; SF_DIRTY.closeFinTxn = true; render();
  }catch(e){ showToast(e.message||'خطا در آپلود فایل'); }
}
function finTxnRemoveFile(){ finTxnHarvest(); state.finTxnFile = null; SF_DIRTY.closeFinTxn = true; render(); }
function finTxnCanEdit(t){
  if(!t) return finCan('record');
  if(finLockKey() && t.key<=finLockKey()) return false;
  return finCan('edit') || (finCan('record') && state.authUser && t.createdBy===String(state.authUser.id));
}
function finBudgetBarHtml(st, amount){
  if(!st) return '';
  const used = st.done + st.open + (amount||0), p = st.budget ? used/st.budget : (used ? 2 : 0);
  const after = st.left - (amount||0);
  const block = after<0 && st.cat.ctrl && !finCan('overbudget');
  return `<div class="fin-bud ${after<0?'is-over':''}">
    <div class="fin-bud-h"><span>بودجهٔ «${st.cat.name}»${FIN.allUnits? ` — ${finUnitName(+((document.getElementById('ft-unit')||{}).value)||finScopeUnit())}` : ''} تا پایان این ماه</span><b class="num">${fmtNum(Math.max(0, st.left))} <small>مانده از ${fmtNum(st.budget)}</small></b></div>
    <div class="fin-bar"><i class="${finPctClass(p)}" style="width:${Math.min(100, Math.round(p*100))}%"></i></div>
    <div class="fin-bud-f">${st.open? `تعهدشده: ${fmtNum(st.open)} — ` : ''}${amount? (after<0 ? `<b>${fmtNum(-after)} تومان بیش از بودجه</b>${block? ' — این سرفصل کنترلی است و پرداخت بیش از بودجه مجاز نیست' : ''}` : `بعد از این پرداخت: ${fmtNum(after)} تومان`) : ''}</div>
  </div>`;
}
function finTxnFormHtml(){
  if(!state.finTxnForm) return '';
  const isEdit = state.finTxnForm!=='new';
  const t = isEdit ? FIN.txns.find(x=>x.id===state.finTxnForm) : null;
  if(isEdit && !t){ state.finTxnForm = null; return ''; }
  const pre = state.finTxnPre || {};
  const ro = !finTxnCanEdit(t);
  const dis = ro ? 'disabled' : '';
  const kind = state.finTxnKind;
  const today = getCurrentPersianYMD();
  const d = t ? { year:t.year, month:t.month, day:t.day } : today;
  const v = id => (document.getElementById(id)||{}).value;
  /* مقدارهای جاری فرم (برای نوار بودجه و فهرست فاکتورها) */
  const curAmount = v('ft-amount')!==undefined ? parseFa(v('ft-amount')) : (t ? t.amount : (pre.amount||0));
  const curAccount = v('ft-account')!==undefined ? +v('ft-account') : (t ? t.accountId : (pre.accountId || (finAccountsInScope().filter(a=>a.active)[0]||{}).id || 0));
  const curCat = v('ft-cat')!==undefined ? +v('ft-cat') : (t ? t.catId : (pre.catId||0));
  const defUnit = t ? t.unitId : (pre.unitId || (FIN.allUnits ? (+state.finUnit || (finAcc(curAccount)||{}).unitId || finMyUnitId()) : finMyUnitId()));
  const curUnit = FIN.allUnits ? (v('ft-unit')!==undefined ? +v('ft-unit') : defUnit) : finMyUnitId();
  const curYear = v('cal-date-year-fintx') || d.year, curMonth = v('cal-date-month-fintx') || d.month;
  const accounts = FIN.accounts.filter(a=>a.active || (t && [t.accountId, t.toAccountId].includes(a.id)));
  const accOpts = list => list.map(a=>[a.id, finAccLabel(a)]);
  const catTypes = kind==='payment' ? ['expense','balance'] : ['income','balance'];
  const catOpts = finCatTree(catTypes, true).filter(x=>x.c.sys!=='sales').map(x=>`<option value="${x.c.id}" ${curCat===x.c.id?'selected':''}>${x.depth? '— ' : ''}${x.c.name}</option>`).join('');
  const person = state.finTxnPerson;
  const sales = person ? SALES.filter(s=>+s.customerId===+person).map(s=>({ s, left: saleTotal(s.id) - finSalePaid(s.id, t? t.id : 0) - finSaleOpen(s.id, t? t.id : 0) })).filter(x=>x.left>0 || +x.s.id===state.finTxnSale) : [];
  const purchases = kind==='payment' && person ? INV.purchases.filter(p=>p.supplierId===+person).map(p=>{ const pd = invPaid(p.id); const own = t && t.purchaseId===p.id ? t.amount : 0;
    return { p, left: invPurchaseTotal(p.id) - pd.paid - pd.open + own }; }).filter(x=>x.left>0 || x.p.id===state.finTxnPurchase) : [];
  const budget = kind==='payment' && curCat ? finBudgetStatus(curCat, curUnit, curYear, MONTHS.indexOf(curMonth)+1, t? t.id : 0, 0) : null;
  const method = v('ft-method')!==undefined ? v('ft-method') : (t ? t.method : 'transfer');
  const pname = person ? ((CUSTOMERS.find(c=>c.id===+person)||{}).name||'') : '';
  const locked = t && finLockKey() && t.key<=finLockKey();
  const body = `
    ${!isEdit || !ro ? `<div class="fin-kindbar"><div class="inv-mode fin-kindsel">${FIN_KINDS.map(([k,l])=>`<button type="button" class="${kind===k?'on':''}" ${dis} onclick="setFinTxnKind('${k}')">${l}</button>`).join('')}</div></div>` : ''}
    ${locked? `<div class="tf-note">این سند در دورهٔ قفل‌شده است و قابل تغییر نیست.</div>` : ''}
    <div class="sf-row">
      <div class="field"><label>مبلغ (تومان)</label><input id="ft-amount" class="num fin-amount-in" inputmode="numeric" placeholder="۰" ${dis} value="${curAmount? fmtNum(curAmount) : ''}" oninput="finAmountInput(this)" onchange="finTxnRefresh()"/>
        <div class="de-hint" id="ft-words">${curAmount? faNumWords(curAmount)+' تومان' : ''}</div></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('fintx', d.year, d.month, d.day)}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>${kind==='receipt' ? 'واریز به حساب' : kind==='payment' ? 'پرداخت از حساب' : 'از حساب'}</label>${mkSelectHtml('ft-account', accOpts(accounts), curAccount, 'انتخاب حساب', `${dis} onchange="finTxnRefresh()"`)}</div>
      ${kind==='transfer' ? `<div class="field"><label>به حساب</label>${mkSelectHtml('ft-to', accOpts(accounts.filter(a=>a.id!==curAccount)), t ? t.toAccountId : '', 'انتخاب حساب', dis)}</div>`
        : (FIN.allUnits ? `<div class="field"><label>واحد</label>${mkSelectHtml('ft-unit', BUSINESS_UNITS.map(u=>[u.id, u.name]), curUnit, 'انتخاب واحد', `${dis} onchange="finTxnRefresh()"`)}</div>`
          : `<div class="field"><label>واحد</label><div class="tf-static">${finUnitName(finMyUnitId())||'—'}</div></div>`)}
    </div>
    ${kind!=='transfer' ? `
    <div class="sf-row">
      <div class="field"><label>${kind==='receipt' ? 'دریافت از' : 'پرداخت به'} (طرف حساب)</label>${ro ? `<div class="tf-static">${person? customerLinkHtml(person) : '—'}</div>` : customerComboHtml('fin', person||'')}</div>
      ${kind==='receipt' && sales.length ? `<div class="field"><label>بابت فاکتور</label><select id="ft-sale" ${dis} onchange="finTxnPickSale(this)"><option value="">بدون فاکتور</option>${sales.map(x=>`<option value="${x.s.id}" ${+x.s.id===state.finTxnSale?'selected':''}>فاکتور ${faDigits(saleNo(x.s))} — ${fmtDateShort(x.s.day, x.s.month, x.s.year)} — مانده ${fmtNum(Math.max(0, x.left))}</option>`).join('')}</select></div>` : ''}
      ${kind==='payment' && purchases.length ? `<div class="field"><label>بابت فاکتور خرید</label><select id="ft-pur" ${dis} onchange="finTxnPickPurchase(this)"><option value="">بدون فاکتور</option>${purchases.map(x=>`<option value="${x.p.id}" ${x.p.id===state.finTxnPurchase?'selected':''}>خرید ${faDigits(x.p.docNo)} — ${fmtDateShort(x.p.day, x.p.month, x.p.year)} — مانده ${fmtNum(Math.max(0, x.left))}</option>`).join('')}</select></div>` : ''}
      ${!(kind==='receipt' && state.finTxnSale) && !(kind==='payment' && state.finTxnPurchase) ? `<div class="field"><label>بابت (سرفصل)</label><select id="ft-cat" ${dis} onchange="finTxnRefresh()"><option value="">${person ? (kind==='receipt' ? 'دریافت از طرف حساب (تسویه / پیش‌دریافت)' : 'پرداخت به طرف حساب (تسویه / پیش‌پرداخت)') : 'انتخاب سرفصل'}</option>${catOpts}</select></div>` : ''}
    </div>
    ${finBudgetBarHtml(budget, curAmount)}` : ''}
    <div class="sf-row">
      <div class="field"><label>روش</label><select id="ft-method" ${dis} onchange="finTxnRefresh()">${FIN_METHODS.map(([k,l])=>`<option value="${k}" ${method===k?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>شمارهٔ پیگیری</label>${latinNumInputHtml('ft-ref', t ? t.refNo : '', 'text')}</div>
    </div>
    ${method==='cheque' ? `<div class="sf-row">
      <div class="field"><label>شمارهٔ چک</label>${latinNumInputHtml('ft-cheque', t ? t.chequeNo : '')}</div>
      <div class="field"><label>سررسید</label>${calendarPopupHtml('finduetx', t && t.dueYear || d.year, t && t.dueMonth || d.month, t ? t.dueDay : '')}</div>
    </div>` : ''}
    <div class="field"><label>شرح</label><textarea id="ft-note" ${dis} rows="2">${t ? String(t.note).replace(/</g,'&lt;') : (pre.note||'')}</textarea></div>
    <div class="sf-row">
      <div class="field"><label>پیوست (رسید / فیش)</label>${state.finTxnFile ? `<div class="tf-static fin-file"><a href="${state.finTxnFile.path}" target="_blank" rel="noopener">${state.finTxnFile.name||'فایل'}</a>${ro? '' : `<button type="button" title="حذف پیوست" onclick="finTxnRemoveFile()">×</button>`}</div>` : (ro ? '<div class="tf-static">—</div>' : `<input type="file" onchange="finTxnUpload(this)"/>`)}</div>
      <div class="field"><label>تطبیق بانکی</label><label class="fin-check"><input type="checkbox" id="ft-rec" ${dis} ${t && t.reconciled ? 'checked' : ''}/> با صورت‌حساب بانک تطبیق داده شد</label></div>
    </div>
    ${t && finDone(t) ? `<div class="field" data-print="سند حسابداری"><label>سند حسابداری</label><table class="fin-jr"><thead><tr><th>کد</th><th>حساب</th><th>بدهکار</th><th>بستانکار</th></tr></thead><tbody>
      ${finJournal(t).map(l=>`<tr><td class="num">${faDigits(l.code)}</td><td>${l.name}</td><td class="num">${l.debit? fmtNum(l.debit) : ''}</td><td class="num">${l.credit? fmtNum(l.credit) : ''}</td></tr>`).join('')}</tbody></table></div>`
      : (t ? `<div class="de-hint">سند حسابداری پس از «انجام‌شده» صادر می‌شود.</div>` : '')}`;
  return stdFormHtml({ entity: isEdit ? `${finKindLabel(t.kind)} ${faDigits(t.docNo)}` : finKindLabel(kind), isEdit, name: isEdit ? (pname || finSubject(t)) : '', width:620, readOnly:ro,
    status:{ value:state.finTxnStatus, onchange:`finTxnHarvest();state.finTxnStatus=this.value;SF_DIRTY.closeFinTxn=true;render()` },
    onSave: ro ? null : 'saveFinTxn()', onClose:'closeFinTxn', onDelete: isEdit && !ro ? `deleteFinTxn(${t.id})` : null, body });
}
async function saveFinTxn(){
  finTxnHarvest();
  const v = id => (document.getElementById(id)||{}).value || '';
  const kind = state.finTxnKind, isEdit = state.finTxnForm!=='new';
  const amount = parseFa(v('ft-amount'));
  if(!(amount>0)){ alert('مبلغ را وارد کنید.'); return; }
  const day = v('cal-date-day-fintx'); if(!day){ alert('تاریخ را انتخاب کنید.'); return; }
  if(!v('ft-account')){ alert('حساب را انتخاب کنید.'); return; }
  if(kind==='transfer' && !v('ft-to')){ alert('حساب مقصد را انتخاب کنید.'); return; }
  const catId = kind==='transfer' || (kind==='receipt' && state.finTxnSale) || (kind==='payment' && state.finTxnPurchase) ? '' : v('ft-cat');
  const personId = kind==='transfer' ? '' : (state.finTxnPerson||'');
  if(kind!=='transfer' && !catId && !personId){ alert('«بابت» یا «طرف حساب» را مشخص کنید.'); return; }
  const unitId = kind==='transfer' ? '' : (FIN.allUnits ? v('ft-unit') : finMyUnitId());
  if(kind!=='transfer' && !unitId){ alert('واحد را انتخاب کنید.'); return; }
  const year = v('cal-date-year-fintx'), month = v('cal-date-month-fintx');
  if(kind==='payment' && catId){
    const st = finBudgetStatus(+catId, +unitId, year, MONTHS.indexOf(month)+1, isEdit ? state.finTxnForm : 0, 0);
    if(st && st.left - amount < 0 && st.cat.ctrl && !finCan('overbudget')){ alert(`این پرداخت از بودجهٔ «${st.cat.name}» بیشتر است و این سرفصل کنترلی است.\nمانده بودجه: ${fmtNum(Math.max(0, st.left))} تومان`); return; }
  }
  const body = { kind, amount, year, month, day, accountId:v('ft-account'), toAccountId: kind==='transfer' ? v('ft-to') : '', unitId, categoryId:catId, personId,
    saleId: kind==='receipt' ? (state.finTxnSale||'') : '', purchaseId: kind==='payment' ? (state.finTxnPurchase||'') : '', method:v('ft-method'), refNo:readLatinNum('ft-ref'), chequeNo:readLatinNum('ft-cheque'),
    dueYear: v('ft-method')==='cheque' ? v('cal-date-year-finduetx') : '', dueMonth: v('ft-method')==='cheque' ? v('cal-date-month-finduetx') : '', dueDay: v('ft-method')==='cheque' ? v('cal-date-day-finduetx') : '',
    status: state.finTxnStatus||'done', note:v('ft-note'), filePath: state.finTxnFile ? state.finTxnFile.path : '', fileName: state.finTxnFile ? state.finTxnFile.name : '',
    reconciled: !!(document.getElementById('ft-rec')||{}).checked };
  if(isEdit) body.id = state.finTxnForm;
  try{
    await api('fin_txn_save', {method:'POST', body});
    await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]);
    showToast(isEdit ? 'ذخیره شد' : `${finKindLabel(kind)} ثبت شد`);
    closeFinTxn();
    return true;
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteFinTxn(id){
  if(!confirm('این سند حذف شود؟')) return;
  try{ await api('fin_txn_delete', {method:'POST', body:{id}}); await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]); SF_DIRTY.closeFinTxn = false; closeFinTxn(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- حساب‌ها ---- */
function finAccountsHtml(){
  const list = finAccountsInScope();
  const cols = [
    { id:'name', label:'حساب', align:'right', strong:true, keepDigits:true, sort:a=>a.name, filter:true, text:a=>a.name, cell:a=>`${a.name}${a.active? '' : ' <span class="fin-sub">غیرفعال</span>'}` },
    { id:'kind', label:'نوع', filter:true, text:a=>mkLabel(FIN_ACC_KINDS, a.kind), cell:a=>mkLabel(FIN_ACC_KINDS, a.kind) },
    ...(FIN.allUnits ? [{ id:'unit', label:'واحد', filter:true, text:a=>finUnitName(a.unitId)||'مرکزی', cell:a=>finUnitName(a.unitId)||'مرکزی' }] : []),
    { id:'no', label:'شمارهٔ حساب / کارت', cell:a=>a.accountNo ? `<span class="num">${faDigits(a.accountNo)}</span>` : '—' },
    { id:'opening', label:'مانده اول دوره', sort:a=>a.opening, cell:a=>fmtNum(a.opening) },
    { id:'balance', label:'موجودی (تومان)', sort:a=>finAccBalance(a.id), cell:a=>{ const b = finAccBalance(a.id); return `<span class="num fin-amt ${b<0?'fin-a-payment':''}">${b<0?'−':''}${fmtNum(Math.abs(b))}</span>`; },
      total:L=>fmtNum(L.reduce((s,a)=>s+finAccBalance(a.id), 0)) },
  ];
  return pageShell({ title:'حساب‌ها', tableKey:'finAccounts', tools:`${finUnitPicker()}${dtToolsHtml('finAccounts', cols)}${finCan('settings')? `<button class="btn" onclick="openFinAccount('new')">+ حساب جدید</button>` : ''}`,
    body:`${finNotes()}${dentikTable('finAccounts', { cols, list, totals:true, emptyText:'هنوز حسابی تعریف نشده', rowClick:a=>`openFinAccount(${a.id})` })}` });
}
function openFinAccount(id){ sfForgetInputs('closeFinAccount'); state.finAccForm = id==='new' ? 'new' : +id; render(); }
function closeFinAccount(){ state.finAccForm = null; render(); }
function finAccountFormHtml(){
  if(!state.finAccForm) return '';
  const isEdit = state.finAccForm!=='new';
  const a = isEdit ? finAcc(state.finAccForm) : null;
  if(isEdit && !a){ state.finAccForm = null; return ''; }
  const ro = !finCan('settings'), dis = ro ? 'disabled' : '';
  let ledger = '';
  if(a){
    let run = a.opening;
    const rows = FIN.txns.filter(t=>finDone(t) && (t.accountId===a.id || t.toAccountId===a.id)).slice().sort((x,y)=>x.key-y.key || x.id-y.id).map(t=>{
      const inn = (t.kind==='receipt' || (t.kind==='transfer' && t.toAccountId===a.id)) ? t.amount : 0, out = inn ? 0 : t.amount;
      run += inn - out;
      return { t, inn, out, run };
    }).reverse();
    ledger = `<div class="field" data-print="گردش حساب"><label>گردش حساب</label>${rows.length ? `<div class="fin-ledger"><table class="fin-jr"><thead><tr><th>تاریخ</th><th>شماره</th><th>شرح</th><th>واریز</th><th>برداشت</th><th>مانده</th></tr></thead><tbody>
      ${rows.map(r=>`<tr class="fin-ledger-row" onclick="openFinTxn(${r.t.id})"><td class="num">${fmtDateShort(r.t.day, r.t.month, r.t.year)}</td><td class="num">${faDigits(r.t.docNo)}</td><td>${finSubject(r.t)}${r.t.personId? ' — '+((CUSTOMERS.find(c=>c.id===r.t.personId)||{}).name||'') : ''}</td><td class="num">${r.inn? fmtNum(r.inn) : ''}</td><td class="num">${r.out? fmtNum(r.out) : ''}</td><td class="num">${fmtNum(r.run)}</td></tr>`).join('')}
      <tr><td></td><td></td><td>مانده اول دوره</td><td></td><td></td><td class="num">${fmtNum(a.opening)}</td></tr></tbody></table></div>` : '<div class="de-hint">هنوز گردشی ندارد.</div>'}</div>`;
  }
  return stdFormHtml({ entity:'حساب', isEdit, name: a ? a.name : '', width:620, readOnly:ro, onSave: ro ? null : 'saveFinAccount()', onClose:'closeFinAccount', onDelete: isEdit && !ro ? `deleteFinAccount(${a.id})` : null, body:`
    <div class="sf-row">
      <div class="field"><label>نام حساب</label><input id="fa-name" ${dis} value="${a ? a.name.replace(/"/g,'&quot;') : ''}" placeholder="مثلاً بانک ملت — بازاریابی"/></div>
      <div class="field"><label>نوع</label><select id="fa-kind" ${dis}>${FIN_ACC_KINDS.map(([k,l])=>`<option value="${k}" ${(a ? a.kind : 'bank')===k?'selected':''}>${l}</option>`).join('')}</select></div>
    </div>
    <div class="sf-row">
      <div class="field"><label>واحد صاحب حساب</label>${mkSelectHtml('fa-unit', BUSINESS_UNITS.map(u=>[u.id, u.name]), a ? a.unitId : (+state.finUnit||''), 'مرکزی (کل شرکت)', dis)}</div>
      <div class="field"><label>شمارهٔ حساب / کارت / شبا</label>${latinNumInputHtml('fa-no', a ? a.accountNo : '', 'text')}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>مانده اول دوره (تومان)</label><input id="fa-open" class="num" inputmode="numeric" ${dis} value="${a && a.opening ? fmtNum(a.opening) : ''}" placeholder="۰" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
      ${isEdit ? `<div class="field"><label>وضعیت</label><label class="fin-check"><input type="checkbox" id="fa-active" ${dis} ${a.active?'checked':''}/> فعال (در فرم‌ها قابل انتخاب)</label></div>` : '<div class="field"></div>'}
    </div>
    ${a ? `<div class="fin-accbal">موجودی فعلی: <b class="num">${fmtNum(finAccBalance(a.id))}</b> تومان</div>` : ''}
    ${ledger}` });
}
async function saveFinAccount(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const name = v('fa-name').trim(); if(!name){ alert('نام حساب را وارد کنید.'); return; }
  const body = { name, kind:v('fa-kind'), unitId:v('fa-unit'), accountNo:readLatinNum('fa-no'), opening:parseFa(v('fa-open')) };
  if(state.finAccForm!=='new'){ body.id = state.finAccForm; body.active = !!(document.getElementById('fa-active')||{}).checked; }
  try{ await api('fin_account_save', {method:'POST', body}); await loadFinData(); closeFinAccount(); showToast('ذخیره شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteFinAccount(id){
  if(!confirm('این حساب حذف شود؟')) return;
  try{ await api('fin_account_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closeFinAccount = false; closeFinAccount(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- بودجه ---- */
function setFinBudMode(m){ state.finBudMode = m; render(); }
function finBudgetHtml(){
  const year = state.finBudYear || getCurrentPersianYMD().year;
  const mode = state.finBudMode || 'control';
  const unit = finScopeUnit();
  const showIncome = !unit;
  const canEditExp = finCan('budget') && !!unit, canEditInc = finCan('budget') && FIN.allUnits && !unit;
  const nowM = (()=>{ const t = getCurrentPersianYMD(); return t.year===year ? MONTHS.indexOf(t.month)+1 : (parseFa(year) < parseFa(t.year) ? 12 : 0); })();
  const uFilter = unit || null;
  const mUnit = dbUnit(Math.max(1, ...FIN.budgets.map(b=>b.amount)));
  const rowsOf = type => finCatTree([type], false).filter(x=>x.c.active || FIN.budgets.some(b=>b.catId===x.c.id && b.year===year));
  const budOf = (c, m) => unit ? finBudgetCell(c.id, unit, year, m) : (c.type==='income' ? finBudgetCell(c.id, 0, year, m) : finBudgetSum(c.id, null, year, m, m));
  const head = `<thead><tr><th class="fin-bt-name">سرفصل</th>${MONTHS.map(m=>`<th>${m}</th>`).join('')}<th>جمع سال</th></tr></thead>`;
  const cellIn = (c, m, val, editable) => editable
    ? `<input class="fin-bcell num" inputmode="numeric" placeholder="—" value="${val? fmtNum(val) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="finBudSet(${c.id},${m},this.value,${c.type==='income'?0:unit})"/>`
    : `<span class="num">${val? fmtNum(val) : '—'}</span>`;
  const ctlCell = (bud, act) => {
    const p = bud ? (act.done+act.open)/bud : (act.done+act.open ? 2 : 0);
    const hint = `بودجه: ${fmtNum(bud)} — انجام‌شده: ${fmtNum(act.done)}${act.open? ' — تعهدشده: '+fmtNum(act.open) : ''}${bud? ' — '+Math.round(p*100)+'٪' : ''}`;
    if(!bud && !act.done && !act.open) return '<span class="fin-dim">—</span>';
    return `<div class="fin-cc" data-hint="${faDigits(hint)}"><span class="num">${dbNum(act.done, mUnit)}</span><span class="fin-mini"><i class="${finPctClass(p)}" style="width:${Math.min(100, Math.round(p*100))}%"></i></span></div>`;
  };
  const section = (type, title, editable) => {
    const rows = rowsOf(type);
    if(!rows.length) return '';
    const tot = Array(13).fill(0), tAct = Array(13).fill(0).map(()=>({done:0, open:0}));
    const body = rows.map(({c, depth})=>{
      let sum = 0; const yAct = { done:0, open:0 };
      const cells = MONTHS.map((mn, i)=>{
        const m = i+1, bud = budOf(c, m); sum += bud; tot[m] += bud;
        if(mode==='plan') return `<td>${cellIn(c, m, bud, editable)}</td>`;
        const act = finActual(c, uFilter, year, m, m); yAct.done += act.done; yAct.open += act.open; tAct[m].done += act.done; tAct[m].open += act.open;
        return `<td>${ctlCell(bud, act)}</td>`;
      }).join('');
      tot[0] += sum; tAct[0].done += yAct.done; tAct[0].open += yAct.open;
      const last = mode==='plan'
        ? (editable ? `<input class="fin-bcell fin-bsum num" inputmode="numeric" title="مبلغ سالانه — به‌طور مساوی بین ۱۲ ماه پخش می‌شود" value="${sum? fmtNum(sum) : ''}" placeholder="سالانه" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="finBudSpread(${c.id},this.value,${c.type==='income'?0:unit})"/>` : `<b class="num">${sum? fmtNum(sum) : '—'}</b>`)
        : ctlCell(sum, yAct);
      return `<tr><td class="fin-bt-name ${depth?'fin-child':''}">${c.name}${c.ctrl? ' <span class="fin-ctrl" data-hint="سرفصل کنترلی: پرداخت بیش از بودجه مجاز نیست">●</span>' : ''}</td>${cells}<td class="fin-bt-sum">${last}</td></tr>`;
    }).join('');
    const foot = `<tr class="fin-bt-tot"><td class="fin-bt-name">جمع ${title}</td>${MONTHS.map((mn,i)=>`<td>${mode==='plan' ? `<span class="num">${tot[i+1]? fmtNum(tot[i+1]) : '—'}</span>` : ctlCell(tot[i+1], tAct[i+1])}</td>`).join('')}<td class="fin-bt-sum">${mode==='plan' ? `<b class="num">${fmtNum(tot[0])}</b>` : ctlCell(tot[0], tAct[0])}</td></tr>`;
    return `<tr class="fin-bt-group"><td colspan="14">${title}</td></tr>${body}${foot}`;
  };
  /* شاخص‌های سال تا امروز */
  const expRows = rowsOf('expense').concat(rowsOf('purchase'));
  const ytd = nowM || 12;
  const eBud = expRows.reduce((s,{c})=>s + MONTHS.slice(0, 12).reduce((a,_,i)=>a+budOf(c, i+1), 0), 0);
  const eBudYtd = expRows.reduce((s,{c})=>s + MONTHS.slice(0, ytd).reduce((a,_,i)=>a+budOf(c, i+1), 0), 0);
  const eAct = expRows.reduce((s,{c})=>{ const a = finActual(c, uFilter, year, 1, 12); return { done:s.done+a.done, open:s.open+a.open }; }, {done:0, open:0});
  const tiles = [
    dbKpi('بودجهٔ هزینه و خرید سال', fmtToman(eBud), `تا پایان ${MONTHS[ytd-1]}: ${fmtToman(eBudYtd)}`),
    dbKpi('هزینه و خرید انجام‌شده', fmtToman(eAct.done), eBudYtd ? `${Math.round(eAct.done/eBudYtd*100).toLocaleString('fa-IR')}٪ بودجهٔ تا امروز` : ''),
    dbKpi('تعهدشده', fmtToman(eAct.open), 'پرداخت‌های انجام‌نشده یا در جریان'),
    dbKpi('مانده بودجهٔ سال', fmtToman(eBud - eAct.done - eAct.open), ''),
  ];
  if(showIncome){
    const incRows = rowsOf('income');
    const iBud = incRows.reduce((s,{c})=>s + MONTHS.reduce((a,_,i)=>a+budOf(c, i+1), 0), 0);
    const iAct = incRows.reduce((s,{c})=>s + finActual(c, null, year, 1, 12).done, 0);
    tiles.push(dbKpi('درآمد', fmtToman(iAct), iBud ? `از بودجهٔ ${fmtToman(iBud)} (${Math.round(iAct/iBud*100).toLocaleString('fa-IR')}٪)` : 'بودجهٔ درآمد تعیین نشده'));
  }
  const tools = `${finUnitPicker('همهٔ واحدها')}${pgSelectHtml('finBudYear', YEARS.slice(-4).concat([faDigits(parseFa(YEARS[YEARS.length-1])+1)]).map(y=>[y,y]), year, "state.finBudYear='%V%';render()")}
    <div class="inv-mode fin-budmode"><button type="button" class="${mode==='control'?'on':''}" onclick="setFinBudMode('control')">کنترل بودجه</button><button type="button" class="${mode==='plan'?'on':''}" onclick="setFinBudMode('plan')">بودجه‌ریزی</button></div>
    ${mode==='plan' && (canEditExp || canEditInc) ? `<button class="btn secondary small" onclick="finBudCopyPrev()">کپی از سال قبل</button>` : ''}`;
  const hint = mode==='plan'
    ? (unit ? `بودجهٔ هزینهٔ واحد «${finUnitName(unit)}» به تومان. هر خانه یا «جمع سال» را وارد کنید؛ جمع سال به‌طور مساوی بین ماه‌ها پخش می‌شود. با تغییر هر خانه ذخیره می‌شود.`
      : `بودجهٔ درآمد کل شرکت قابل ویرایش است. بودجهٔ هزینه جمع واحدهاست؛ برای ویرایش، واحد را انتخاب کنید.`)
    : `هر خانه: هزینهٔ انجام‌شده (${mUnit.word}) و نوار مصرف بودجه (با تعهدشده‌ها). برای جزئیات، نشانگر را روی خانه نگه دارید. درآمد فروش = مبلغ فاکتورها پس از تخفیف و بدون مالیات.`;
  return pageShell({ title:'بودجه', tools, body:`${finNotes()}
    ${mode==='control' ? `<div class="db-kpis" style="grid-template-columns:repeat(${tiles.length},minmax(0,1fr));margin-bottom:14px">${tiles.join('')}</div>` : ''}
    <div class="tf-note" style="margin-bottom:10px">${hint}</div>
    <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt ${mode==='plan'?'is-plan':''}">${head}<tbody>
      ${section('expense', 'هزینه‌ها', canEditExp)}
      ${section('purchase', 'خرید کالا', canEditExp)}
      ${showIncome ? section('income', 'درآمدها', canEditInc) : ''}
    </tbody></table></div>` });
}
function finBudLocalSet(year, unitId, catId, m, amount){
  FIN.budgets = FIN.budgets.filter(b=>!(b.year===year && b.unitId===unitId && b.catId===catId && b.month===m));
  if(amount) FIN.budgets.push({ year, month:m, catId, unitId, amount });
}
async function finBudSave(year, unitId, cells){
  cells.forEach(c=>finBudLocalSet(year, unitId, c.catId, c.month, c.amount));
  render();
  try{ await api('fin_budget_save', {method:'POST', body:{ year, unitId, cells }}); showToast('ذخیره شد'); }
  catch(e){ showToast(e.message||'خطا در ذخیرهٔ بودجه'); await loadFinData(); render(); }
}
function finBudSet(catId, m, val, unitId){ const year = state.finBudYear || getCurrentPersianYMD().year; finBudSave(year, +unitId||0, [{ catId, month:m, amount:parseFa(val) }]); }
function finBudSpread(catId, val, unitId){
  const year = state.finBudYear || getCurrentPersianYMD().year, total = parseFa(val), base = Math.floor(total/12);
  finBudSave(year, +unitId||0, MONTHS.map((_,i)=>({ catId, month:i+1, amount: i===11 ? total - base*11 : base })));
}
function finBudCopyPrev(){
  const year = state.finBudYear || getCurrentPersianYMD().year, prev = faDigits(parseFa(year)-1), unit = finScopeUnit();
  const units = unit ? [unit] : [0];
  const cells = {};
  FIN.budgets.filter(b=>b.year===prev && units.includes(b.unitId)).forEach(b=>{ (cells[b.unitId] = cells[b.unitId]||[]).push({ catId:b.catId, month:b.month, amount:b.amount }); });
  const n = Object.values(cells).reduce((s,a)=>s+a.length, 0);
  if(!n){ alert(`برای سال ${prev} بودجه‌ای ثبت نشده.`); return; }
  if(!confirm(`بودجهٔ سال ${prev} روی سال ${year} کپی شود؟ خانه‌های هم‌نام جایگزین می‌شوند.`)) return;
  Object.entries(cells).forEach(([u, list])=>finBudSave(year, +u, list));
}

/* ---- گزارش‌ها (فقط با دسترسی همهٔ واحدها) ---- */
function setFinRep(t){ state.finRep = t; render(); }
function finReportsHtml(){
  const rep = state.finRep || 'pl';
  const chips = `<div class="fin-repchips">${[['pl','سود و زیان'],['persons','مانده اشخاص']].map(([k,l])=>`<button class="chip-filter ${rep===k?'active':''}" onclick="setFinRep('${k}')">${l}</button>`).join('')}</div>`;
  return rep==='persons' ? finPersonsReportHtml(chips) : finPlReportHtml(chips);
}
function finPlReportHtml(chips){
  const year = state.finRepYear || getCurrentPersianYMD().year;
  const unit = finScopeUnit() || null;
  const line = (c, m) => finActual(c, unit, year, m, m).done;
  const block = (type, title) => {
    const rows = finCatTree([type], false).map(({c, depth})=>({ c, depth, v: MONTHS.map((_,i)=>line(c, i+1)) })).filter(r=>r.v.some(Boolean));
    const tot = MONTHS.map((_,i)=>rows.reduce((s,r)=>s+r.v[i], 0));
    return { tot, html: `<tr class="fin-bt-group"><td colspan="14">${title}</td></tr>${rows.map(r=>`<tr><td class="fin-bt-name ${r.depth?'fin-child':''}">${r.c.name}</td>${r.v.map(x=>`<td class="num">${x? fmtNum(x) : '—'}</td>`).join('')}<td class="num fin-bt-sum"><b>${fmtNum(r.v.reduce((a,b)=>a+b, 0))}</b></td></tr>`).join('') || `<tr><td class="fin-bt-name fin-dim">—</td>${'<td></td>'.repeat(13)}</tr>`}
      <tr class="fin-bt-tot"><td class="fin-bt-name">جمع ${title}</td>${tot.map(x=>`<td class="num">${fmtNum(x)}</td>`).join('')}<td class="num fin-bt-sum">${fmtNum(tot.reduce((a,b)=>a+b, 0))}</td></tr>` };
  };
  const inc = block('income', 'درآمدها'), exp = block('expense', 'هزینه‌ها');
  const n = x => `<span class="num ${x<0?'fin-a-payment':''}">${x<0?'−':''}${fmtNum(Math.abs(x))}</span>`;
  /* بهای تمام‌شده (فقط کل شرکت؛ فروش واحد ندارد) و کسری انبار — میانگین موزون */
  const yk = parseFa(year)*10000, mk = i => [yk + (i+1)*100, yk + (i+1)*100 + 99];
  const cogs = MONTHS.map((_,i)=> unit ? 0 : invSalesCogs(...mk(i)));
  const shrink = MONTHS.map((_,i)=> unit ? 0 : invShrink(...mk(i)));
  const gross = MONTHS.map((_,i)=>inc.tot[i] - cogs[i]);
  const sumY = a => a.reduce((x,y)=>x+y, 0);
  const lineRow = (label, arr, cls) => `<tr class="${cls||''}"><td class="fin-bt-name">${label}</td>${arr.map(x=>`<td>${n(x)}</td>`).join('')}<td class="fin-bt-sum">${n(sumY(arr))}</td></tr>`;
  const cogsHtml = sumY(cogs) ? lineRow('بهای تمام‌شدهٔ کالای فروش‌رفته', cogs.map(x=>-x)) + lineRow('سود ناخالص', gross, 'fin-bt-tot') : '';
  const shrinkHtml = sumY(shrink) ? lineRow('کسری و ضایعات انبار', shrink.map(x=>-x)) : '';
  const net = MONTHS.map((_,i)=>gross[i] - exp.tot[i] - shrink[i]), netY = sumY(net);
  return pageShell({ title:'گزارش‌ها', tools:`${finUnitPicker()}${pgSelectHtml('finRepYear', YEARS.slice(-4).map(y=>[y,y]), year, "state.finRepYear='%V%';render()")}`, body:`${chips}
    <div class="tf-note" style="margin-bottom:10px">بر مبنای اسناد انجام‌شده، به تومان. درآمد فروش = فاکتورهای فروش پس از تخفیف و بدون مالیات (تعهدی). بهای تمام‌شده به روش میانگین موزون. خرید کالا تا فروش نرود هزینه نیست (موجودی است). سرفصل‌های ترازنامه‌ای (آورده، وام، پیش‌پرداخت) در سود و زیان نمی‌آیند.${unit? ' فروش فاکتورها فقط در «همهٔ واحدها» دیده می‌شود.' : ''}</div>
    <div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt"><thead><tr><th class="fin-bt-name">${year}</th>${MONTHS.map(m=>`<th>${m}</th>`).join('')}<th>جمع سال</th></tr></thead><tbody>
      ${inc.html}${cogsHtml}${exp.html}${shrinkHtml}
      <tr class="fin-bt-net"><td class="fin-bt-name">سود (زیان) خالص</td>${net.map(x=>`<td>${n(x)}</td>`).join('')}<td class="fin-bt-sum">${n(netY)}</td></tr>
    </tbody></table></div>` });
}
function finPersonsReportHtml(chips){
  const ids = new Set([...SALES.map(s=>+s.customerId), ...FIN.txns.filter(t=>t.personId).map(t=>t.personId), ...INV.purchases.map(p=>p.supplierId).filter(Boolean)]);
  const list = [...ids].map(id=>{
    const c = CUSTOMERS.find(x=>x.id===id); if(!c) return null;
    const inv = SALES.filter(s=>+s.customerId===id).reduce((s,x)=>s+saleTotal(x.id), 0);
    const rec = FIN.txns.filter(t=>finDone(t) && t.personId===id && t.kind==='receipt' && !t.catId).reduce((s,t)=>s+t.amount, 0);
    const pay = FIN.txns.filter(t=>finDone(t) && t.personId===id && t.kind==='payment' && !t.catId).reduce((s,t)=>s+t.amount, 0);
    const pur = INV.purchases.filter(p=>p.supplierId===id).reduce((s,p)=>s+invPurchaseTotal(p.id), 0);
    return { c, inv, pur, rec, pay, bal: inv - pur - rec + pay };
  }).filter(r=>r && (r.inv || r.pur || r.rec || r.pay));
  const balCell = r => r.bal ? `<span class="num ${r.bal<0?'fin-a-receipt':'fin-a-payment'}">${fmtNum(Math.abs(r.bal))}</span> <span class="fin-sub" style="display:inline">${r.bal>0?'بدهکار':'بستانکار'}</span>` : '<span class="fin-dim">تسویه</span>';
  const cols = [
    { id:'name', label:'شخص', align:'right', strong:true, keepDigits:true, sort:r=>r.c.name, filter:true, text:r=>r.c.name, cell:r=>customerLinkHtml(r.c.id, r.c.name) },
    { id:'inv', label:'فاکتورهای فروش', sort:r=>r.inv, cell:r=>r.inv? fmtNum(r.inv) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.inv, 0)) },
    { id:'pur', label:'فاکتورهای خرید', sort:r=>r.pur, cell:r=>r.pur? fmtNum(r.pur) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.pur, 0)) },
    { id:'rec', label:'دریافتی', sort:r=>r.rec, cell:r=>r.rec? fmtNum(r.rec) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.rec, 0)) },
    { id:'pay', label:'پرداختی', sort:r=>r.pay, cell:r=>r.pay? fmtNum(r.pay) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.pay, 0)) },
    { id:'bal', label:'مانده (تومان)', sort:r=>r.bal, filter:'select', options:[['all','همه'],['debt','بدهکاران'],['credit','بستانکاران'],['zero','تسویه‌شده']], match:(r,v)=> v==='debt' ? r.bal>0 : v==='credit' ? r.bal<0 : r.bal===0, cell:balCell },
  ];
  return pageShell({ title:'گزارش‌ها', tableKey:'finPersons', tools:dtToolsHtml('finPersons', cols), body:`${chips}
    <div class="tf-note" style="margin-bottom:10px">مانده = فاکتورهای فروش − فاکتورهای خرید − دریافت‌های تسویه‌ای + پرداخت‌های تسویه‌ای (فقط اسناد انجام‌شده). دریافت یا پرداختی که «سرفصل» دارد درآمد یا هزینه است و در مانده نمی‌آید.</div>
    ${dentikTable('finPersons', { cols, list, totals:true, emptyText:'هنوز گردشی با اشخاص ثبت نشده', rowClick:r=>`openPersonHistory(${r.c.id})` })}` });
}

/* ---- تنظیمات ---- */
DND_HANDLERS.fcat = (g, from, to)=>{
  const type = g.split(':')[1];
  const ids = finCatTree([type], false).filter(x=>!x.depth).map(x=>x.c.id);
  arrMove(ids, from, to);
  const order = [];
  [...FIN_CAT_TYPES.map(x=>x[0]), 'purchase'].forEach(t=>{ (t===type ? ids : finCatTree([t], false).filter(x=>!x.depth).map(x=>x.c.id)).forEach(id=>{ order.push(id); FIN.cats.filter(k=>k.parentId===id).sort((a,b)=>a.sortOrder-b.sortOrder).forEach(k=>order.push(k.id)); }); });
  order.forEach((id,i)=>{ const c = finCat(id); if(c) c.sortOrder = i+1; });
  render();
  api('fin_category_reorder', {method:'POST', body:{order}}).catch(()=>showToast('خطا در ذخیرهٔ ترتیب'));
};
function finSettingsHtml(){
  const s = FIN.settings;
  const group = ([type, title]) => {
    const tops = finCatTree([type], false);
    let topIdx = -1;
    return `<div class="fin-cat-group"><div class="fin-cat-gh">${title}</div>${tops.map(({c, depth})=>{ if(!depth) topIdx++;
      return `<div class="mn-row fin-cat-row ${c.active?'':'off'} ${depth?'fin-child':''}" ${depth? '' : dndRow('fcat:'+type, topIdx)} onclick="openFinCat(${c.id})">
        ${depth? '<span class="fin-indent"></span>' : dndGrip('fcat:'+type, topIdx)}
        <span class="fin-cat-name">${c.name}${c.active? '' : ' <span class="fin-sub" style="display:inline">غیرفعال</span>'}</span>
        <span class="fin-cat-code num">${faDigits(finCatCode(c))}</span>
        <span class="fin-cat-flag">${c.ctrl? 'کنترلی' : ''}${c.sys==='sales'? 'فاکتورهای فروش' : ''}</span>
      </div>`; }).join('') || '<div class="de-hint">سرفصلی تعریف نشده</div>'}</div>`;
  };
  const lock = s.lockYear ? { year:faDigits(s.lockYear), month:s.lockMonth, day:faDigits(s.lockDay||'') } : null;
  const t = getCurrentPersianYMD();
  return pageShell({ title:'تنظیمات', body:`${finNotes()}
    <div class="fin-set-grid">
      <div class="card card-pad">
        <div class="settings-h" style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">سرفصل‌ها <button class="btn secondary small" onclick="openFinCat('new')">+ سرفصل جدید</button></div>
        <div class="tf-note" style="margin:0 0 10px">ترتیب با کشیدن. «کنترلی» یعنی پرداخت بیش از بودجه در آن سرفصل مجاز نیست (مگر با دسترسی «پرداخت بیش از بودجه»)؛ بقیه فقط هشدار می‌دهند.</div>
        ${FIN_CAT_TYPES.map(x=>group([x[0], mkLabel(FIN_CAT_TYPES, x[0])])).join('')}${FIN.cats.some(c=>c.type==='purchase') ? group(['purchase', 'خرید کالا (بودجهٔ خرید هر واحد)']) : ''}
      </div>
      <div>
        <div class="card card-pad" style="margin-bottom:14px">
          <div class="settings-h" style="margin-bottom:6px">مالیات بر ارزش افزوده</div>
          <div class="tf-note" style="margin:0 0 10px">در فاکتور فروش، مالیات اختیاری است؛ با روشن کردنش همین نرخ روی ردیف‌ها پیشنهاد می‌شود و قابل تغییر است.</div>
          <div class="field" style="max-width:180px"><label>نرخ پیش‌فرض (٪)</label><input id="fs-vat" class="num" inputmode="decimal" value="${s.vatRate!==undefined && s.vatRate!=='' ? faDigits(s.vatRate) : ''}" placeholder="مثلاً ۱۰" onchange="finSaveSettings({vatRate: toLatinDigits(this.value).replace(/[^0-9.]/g,'')})"/></div>
        </div>
        <div class="card card-pad">
          <div class="settings-h" style="margin-bottom:6px">قفل دوره</div>
          <div class="tf-note" style="margin:0 0 10px">اسناد تا این تاریخ (مثلاً پس از بستن ماه یا اظهارنامه) قابل ثبت، ویرایش یا حذف نیستند.</div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${calendarPopupHtml('finlock', lock ? lock.year : t.year, lock ? lock.month : t.month, lock ? lock.day : '')}
            <button class="btn small" onclick="finSaveLock()">ثبت قفل</button>${lock? `<button class="btn secondary small" onclick="finSaveSettings({lockYear:'',lockMonth:'',lockDay:''})">برداشتن قفل</button>` : ''}</div>
          <div class="de-hint" style="margin-top:8px">${lock ? `قفل فعلی: تا ${fmtDateShort(lock.day, lock.month, lock.year)}` : 'قفلی تنظیم نشده'}</div>
        </div>
      </div>
    </div>` });
}
async function finSaveSettings(values){
  try{ await api('fin_settings_save', {method:'POST', body:{ values }}); Object.assign(FIN.settings, values); if(values.vatRate!==undefined) FIN_VAT = +values.vatRate||0; showToast('ذخیره شد'); render(); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function finSaveLock(){
  const d = id => (document.getElementById(id)||{}).value || '';
  if(!d('cal-date-day-finlock')){ alert('تاریخ را انتخاب کنید.'); return; }
  finSaveSettings({ lockYear:toLatinDigits(d('cal-date-year-finlock')), lockMonth:d('cal-date-month-finlock'), lockDay:toLatinDigits(d('cal-date-day-finlock')) });
}
function openFinCat(id){ sfForgetInputs('closeFinCat'); state.finCatForm = id==='new' ? 'new' : +id; render(); }
function closeFinCat(){ state.finCatForm = null; render(); }
function finCatFormHtml(){
  if(!state.finCatForm) return '';
  const isEdit = state.finCatForm!=='new';
  const c = isEdit ? finCat(state.finCatForm) : null;
  if(isEdit && !c){ state.finCatForm = null; return ''; }
  const type = (document.getElementById('fc-type')||{}).value || (c ? c.type : 'expense');
  const parents = FIN.cats.filter(p=>p.type===type && !p.parentId && (!c || p.id!==c.id));
  return stdFormHtml({ entity:'سرفصل', isEdit, name: c ? c.name : '', width:460, noPrint:true, onSave:'saveFinCat()', onClose:'closeFinCat', onDelete: isEdit && !c.sys ? `deleteFinCat(${c.id})` : null, body:`
    <div class="field"><label>نام</label><input id="fc-name" value="${c ? c.name.replace(/"/g,'&quot;') : ''}"/></div>
    <div class="sf-row">
      <div class="field"><label>نوع</label>${type==='purchase' ? `<input type="hidden" id="fc-type" value="purchase"/><div class="tf-static">خرید کالا</div>` : `<select id="fc-type" ${c && c.sys ? 'disabled' : ''} onchange="render()">${FIN_CAT_TYPES.map(([k,l])=>`<option value="${k}" ${type===k?'selected':''}>${l}</option>`).join('')}</select>`}</div>
      <div class="field"><label>کد حساب</label>${latinNumInputHtml('fc-code', c ? c.code : '', 'numeric', type==='income' ? '۴۹۰۰' : type==='expense' ? '۶۹۰۰' : '۱۹۹۰')}</div>
    </div>
    ${type==='purchase' ? '' : `<div class="field"><label>زیرمجموعهٔ</label>${mkSelectHtml('fc-parent', parents.map(p=>[p.id, p.name]), c ? c.parentId : '', '— سرفصل اصلی —')}</div>`}
    ${type==='expense' || type==='purchase' ? `<div class="field"><label>کنترل بودجه</label><label class="fin-check"><input type="checkbox" id="fc-ctrl" ${c && c.ctrl ? 'checked' : ''}/> کنترلی — پرداخت بیش از بودجه مجاز نباشد</label></div>` : ''}
    ${isEdit ? `<div class="field"><label>وضعیت</label><label class="fin-check"><input type="checkbox" id="fc-active" ${c.active?'checked':''}/> فعال (در فرم‌ها قابل انتخاب)</label></div>` : ''}` });
}
async function saveFinCat(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const name = v('fc-name').trim(); if(!name){ alert('نام سرفصل را وارد کنید.'); return; }
  const body = { name, type:v('fc-type'), code:readLatinNum('fc-code'), parentId:v('fc-parent'), ctrl: !!(document.getElementById('fc-ctrl')||{}).checked };
  if(state.finCatForm!=='new'){ body.id = state.finCatForm; body.active = !!(document.getElementById('fc-active')||{}).checked; }
  try{ await api('fin_category_save', {method:'POST', body}); await loadFinData(); closeFinCat(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteFinCat(id){
  if(!confirm('این سرفصل حذف شود؟')) return;
  try{ await api('fin_category_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closeFinCat = false; closeFinCat(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* ---- چک‌ها: دریافتی و پرداختی، به ترتیب سررسید ---- */
function finTodayNum(){ const t = getCurrentPersianYMD(); return mkDayNum(t.year, t.month, t.day); }
/* روزهای مانده تا سررسید (چک) یا تاریخ سند (سایر اسناد انجام‌نشده)؛ منفی = گذشته */
function finDueDays(t){
  const d = t.method==='cheque' && t.dueYear ? mkDayNum(t.dueYear, t.dueMonth, t.dueDay) : mkDayNum(t.year, t.month, t.day);
  return d===null ? null : d - finTodayNum();
}
function finDueBadge(t){
  if(finDone(t)) return '<span class="fin-dim">—</span>';
  const n = finDueDays(t); if(n===null) return '—';
  const cls = n<0 ? 'red' : n<=7 ? 'amber' : 'gray';
  return `<span class="status ${cls}"><span class="dot"></span>${n<0 ? `${fmtNum(-n)} روز گذشته` : n===0 ? 'امروز' : `${fmtNum(n)} روز مانده`}</span>`;
}
/* بدنهٔ کامل ذخیرهٔ یک سند موجود (برای تغییر سریع وضعیت) */
function finTxnBody(t){
  return { id:t.id, kind:t.kind, amount:t.amount, year:t.year, month:t.month, day:t.day, accountId:t.accountId, toAccountId:t.toAccountId||'', unitId:t.unitId||'', categoryId:t.catId||'',
    personId:t.personId||'', saleId:t.saleId||'', purchaseId:t.purchaseId||'', method:t.method, refNo:t.refNo, chequeNo:t.chequeNo, dueYear:t.dueYear, dueMonth:t.dueMonth, dueDay:t.dueDay,
    status:t.status, note:t.note, filePath:t.filePath, fileName:t.fileName, reconciled:t.reconciled };
}
async function finSetStatus(id, status){
  const t = FIN.txns.find(x=>x.id===id); if(!t) return;
  try{ await api('fin_txn_save', {method:'POST', body:{ ...finTxnBody(t), status }}); await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]); render(); showToast('ذخیره شد'); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function finChequesHtml(){
  const all = finTxnsInScope().filter(t=>t.method==='cheque' && t.kind!=='transfer');
  const show = state.finChqShow || 'open';
  const list = all.filter(t=>show==='all' || !finDone(t)).sort((a,b)=>(finDueDays(a)??1e9)-(finDueDays(b)??1e9) || b.id-a.id);
  const open = all.filter(t=>!finDone(t));
  const sum = (k, f) => open.filter(t=>t.kind===k && (!f || f(t))).reduce((s,t)=>s+t.amount, 0);
  const soon = t => { const n = finDueDays(t); return n!==null && n<=7; };
  const tiles = [
    dbKpi('چک‌های دریافتنی در جریان', fmtToman(sum('receipt')), `${fmtNum(open.filter(t=>t.kind==='receipt').length)} چک`),
    dbKpi('چک‌های پرداختنی در جریان', fmtToman(sum('payment')), `${fmtNum(open.filter(t=>t.kind==='payment').length)} چک`),
    dbKpi('سررسید تا ۷ روز آینده', fmtToman(sum('receipt', soon) + sum('payment', soon)), `دریافتنی ${fmtToman(sum('receipt', soon))} — پرداختنی ${fmtToman(sum('payment', soon))}`),
    dbKpi('سررسید گذشته', fmtNum(open.filter(t=>(finDueDays(t)??0)<0).length) + ' چک', 'وصول یا پاس‌نشده'),
  ];
  const party = t => t.personId ? ((CUSTOMERS.find(c=>c.id===t.personId)||{}).name||'') : '';
  const cols = [
    { id:'due', label:'سررسید', width:96, sort:t=>finDueDays(t)??1e9, cell:t=>t.dueYear ? fmtDateShort(t.dueDay, t.dueMonth, t.dueYear) : '—' },
    { id:'left', label:'مانده تا سررسید', sort:t=>finDone(t) ? 1e9 : (finDueDays(t)??1e9), cell:finDueBadge },
    { id:'kind', label:'نوع', filter:'select', options:[['all','دریافتی و پرداختی'],['receipt','دریافتی'],['payment','پرداختی']], match:(t,v)=>t.kind===v, cell:t=>`<span class="fin-kind fin-k-${t.kind}">${t.kind==='receipt' ? 'دریافتی' : 'پرداختی'}</span>` },
    { id:'no', label:'شمارهٔ چک', cell:t=>t.chequeNo ? `<span class="num">${faDigits(t.chequeNo)}</span>` : '—' },
    { id:'party', label:'طرف حساب', align:'right', keepDigits:true, filter:true, text:party, cell:t=>t.personId ? customerLinkHtml(t.personId) : '—' },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:finSubject, cell:finSubject },
    { id:'account', label:'حساب', keepDigits:true, filter:true, text:t=>(finAcc(t.accountId)||{}).name||'', cell:t=>(finAcc(t.accountId)||{}).name||'—' },
    { id:'amount', label:'مبلغ (تومان)', sort:t=>t.amount, cell:finAmountHtml },
    { id:'status', label:'وضعیت', cell:t=>statusBadge3(t.status) },
  ];
  const canAct = t => !finDone(t) && finTxnCanEdit(t);
  return pageShell({ title:'چک‌ها', tableKey:'finCheques', tools:`${finUnitPicker()}
      <div class="inv-mode fin-budmode"><button type="button" class="${show==='open'?'on':''}" onclick="state.finChqShow='open';render()">در جریان</button><button type="button" class="${show==='all'?'on':''}" onclick="state.finChqShow='all';render()">همه</button></div>
      ${dtToolsHtml('finCheques', cols)}${finCan('record')? `<button class="btn" onclick="finNewCheque()">+ ثبت چک</button>` : ''}`,
    body:`${finNotes()}<div class="db-kpis mk-kpis" style="margin-bottom:14px">${tiles.join('')}</div>
    <div class="tf-note" style="margin-bottom:10px">چک همان دریافت یا پرداختی است که روشش «چک» است. تا وصول یا پاس نشده «در حال انجام» است و روی موجودی حساب اثر ندارد؛ با «وصول شد / پاس شد» انجام‌شده می‌شود. چک برگشتی را «انجام‌نشده» کنید و در شرح بنویسید.</div>
    ${dentikTable('finCheques', { cols, list, emptyText: show==='open' ? 'چک در جریانی نیست' : 'چکی ثبت نشده', rowClick:t=>`openFinTxn(${t.id})`,
      rowActions:t=>`<td class="dt-actions" style="white-space:nowrap" onclick="event.stopPropagation()">${canAct(t) ? `<button type="button" class="btn secondary small" onclick="finSetStatus(${t.id},'done')">${t.kind==='receipt' ? 'وصول شد' : 'پاس شد'}</button>` : ''}</td>`, actionsWidth:96 })}` });
}
function finNewCheque(){
  openFinTxn('new', 'receipt', { status:'in_progress' });
  setTimeout(()=>{ const m = document.getElementById('ft-method'); if(m){ m.value = 'cheque'; finTxnRefresh(); } }, 0);
}

/* ---- ویجت‌های داشبورد ---- */
function dbFinCashHtml(){
  finEnsure();
  const accs = finAccountsInScope().filter(a=>a.active);
  const total = accs.reduce((s,a)=>s+finAccBalance(a.id), 0);
  return dbCard('موجودی نقد و بانک', !FIN.loaded ? dbEmpty('در حال دریافت…') : accs.length ? `<div class="db-list">${accs.map(a=>{ const b = finAccBalance(a.id);
      return `<div class="db-li" onclick="nav('finance');setFinTab('accounts');openFinAccount(${a.id})"><div class="db-li-main"><span class="db-li-t">${a.name}</span><span class="db-li-s">${mkLabel(FIN_ACC_KINDS, a.kind)}${FIN.allUnits && a.unitId ? ' · '+finUnitName(a.unitId) : ''}</span></div>
        <span class="db-li-v ${b<0?'fin-a-payment':''}">${b<0?'−':''}${fmtToman(Math.abs(b))}</span></div>`; }).join('')}
      <div class="db-li fin-db-total"><div class="db-li-main"><span class="db-li-t">جمع</span></div><span class="db-li-v">${fmtToman(total)}</span></div></div>` : dbEmpty('حسابی تعریف نشده'),
    { tools:`<button class="db-link" onclick="nav('finance');setFinTab('accounts')">همه</button>` });
}
function dbFinBudgetHtml(){
  finEnsure();
  const t = getCurrentPersianYMD(), m = MONTHS.indexOf(t.month)+1, unit = finScopeUnit() || null;
  const rows = finCatTree(['expense','purchase'], false).map(({c})=>{
    const bud = unit ? finBudgetSum(c.id, unit, t.year, 1, m) : finBudgetSum(c.id, null, t.year, 1, m);
    const a = finActual(c, unit, t.year, 1, m);
    return { c, bud, used: a.done + a.open, done:a.done };
  }).filter(r=>r.bud).sort((x,y)=>y.used/y.bud - x.used/x.bud).slice(0, 6);
  return dbCard(`مصرف بودجه تا پایان ${t.month}`, !FIN.loaded ? dbEmpty('در حال دریافت…') : rows.length ? rows.map(r=>{ const p = r.used/r.bud;
      return `<div class="db-hbar" onclick="nav('finance');setFinTab('budget')" style="cursor:pointer" data-hint="${faDigits(`بودجه ${fmtNum(r.bud)} — انجام‌شده ${fmtNum(r.done)} — با تعهدشده ${fmtNum(r.used)}`)}">
        <div class="db-hbar-top"><span class="db-hbar-n">${r.c.name}</span><span class="db-hbar-v">${Math.round(p*100).toLocaleString('fa-IR')}٪</span></div>
        <div class="fin-bar"><i class="${finPctClass(p)}" style="width:${Math.min(100, Math.max(2, Math.round(p*100)))}%"></i></div></div>`; }).join('') : dbEmpty('برای امسال بودجه‌ای تعیین نشده'),
    { tools:`<button class="db-link" onclick="nav('finance');setFinTab('budget')">همه</button>` });
}
function dbFinUpcomingHtml(){
  finEnsure();
  const rows = finTxnsInScope().filter(t=>!finDone(t) && t.kind!=='transfer').sort((a,b)=>(finDueDays(a)??1e9)-(finDueDays(b)??1e9)).slice(0, 6);
  return dbCard('دریافت و پرداخت‌های پیش رو', !FIN.loaded ? dbEmpty('در حال دریافت…') : rows.length ? `<div class="db-list">${rows.map(t=>{ const n = finDueDays(t);
      const who = t.personId ? ((CUSTOMERS.find(c=>c.id===t.personId)||{}).name||'') : finSubject(t);
      return `<div class="db-li" onclick="openFinTxn(${t.id})"><div class="db-li-main"><span class="db-li-t">${who}</span>
        <span class="db-li-s">${t.method==='cheque' ? 'چک ' : ''}${t.kind==='receipt' ? 'دریافتی' : 'پرداختی'} · <span class="${n!==null && n<0 ? 'fin-a-payment' : ''}">${n===null ? '' : n<0 ? `${fmtNum(-n)} روز گذشته` : n===0 ? 'امروز' : `${fmtNum(n)} روز دیگر`}</span></span></div>
        ${finAmountHtml(t)}</div>`; }).join('')}</div>` : dbEmpty('سند انجام‌نشده یا چک در جریانی نیست'),
    { tools:`<button class="db-link" onclick="nav('finance');setFinTab('cheques')">چک‌ها</button>` });
}
/* ---- فاکتور فروش: دریافت‌ها و مانده (برای کسی که دسترسی مالی دارد) ---- */
function finSalePayHtml(sale){
  if(!sale || !hasPerm('finance')) return '';
  finEnsure();
  if(!FIN.loaded || !FIN.ready) return '';
  const total = saleTotal(sale.id), paid = finSalePaid(sale.id), open = finSaleOpen(sale.id), left = total - paid - open;
  const recs = FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+sale.id);
  return `<div class="fin-salepay" data-print="دریافت‌ها">
    <span>دریافت‌شده: <b class="num">${fmtNum(paid)}</b></span>${open? `<span>در جریان: <b class="num">${fmtNum(open)}</b></span>` : ''}
    <span class="${left>0?'fin-a-payment':'fin-a-receipt'}">${left>0 ? `مانده: <b class="num">${fmtNum(left)}</b>` : 'تسویه شده'}</span>
    ${recs.map(t=>`<a class="cust-link" onclick="openFinTxn(${t.id})">${finKindLabel(t.kind)} ${faDigits(t.docNo)}</a>`).join('')}
    ${left>0 && finCan('record') ? `<button type="button" class="btn secondary small" onclick="openFinTxn('new','receipt',{personId:${+sale.customerId}, saleId:${+sale.id}, amount:${left}})">ثبت دریافت</button>` : ''}
  </div>`;
}

/* ======================= خرید و انبار =======================
   یک انبار. موجودی هر کالا = موجودی اول دوره + اصلاحیه‌ها + ردیف‌های کالاییِ فاکتور خرید − ردیف‌های فاکتور فروش (فقط کالای انباری).
   بهای تمام‌شده: میانگین موزون؛ رویدادها به ترتیب تاریخ (در یک روز: ورودها قبل از خروج‌ها) پیمایش می‌شوند (invCompute).
   - فاکتور خرید: ردیف «کالا» به انبار می‌رود و بودجهٔ «خرید کالا»ی واحد را مصرف می‌کند؛ ردیف «هزینه» بودجهٔ سرفصل خودش را.
     مالیات خرید اعتبار مالیاتی است (نه بهای کالا و نه هزینه). سند: بدهکار موجودی/هزینه/اعتبار مالیاتی، بستانکار حساب‌های پرداختنی تأمین‌کننده.
   - فروش بیش از موجودی فقط هشدار می‌دهد. */
let INV = { loaded:false, loading:false, ready:true, allUnits:false, myUnit:0, purchases:[], items:[], adjust:[], paid:{} };
let INV_MEMO = null, STOCK_LEVELS = null;
const invCan = k => can('purchasing', k);
async function loadInvData(){
  try{
    const d = await api('inv_data');
    INV.ready = d.ready!==false;
    INV.purchases = digitsIn(d.purchases||[]).map(p=>({ id:+p.id, docNo:+p.doc_no||0, supplierId: p.supplier_id? +p.supplier_id : 0, unitId: p.unit_id? +p.unit_id : 0,
      year:p.year, month:p.month, day:p.day, key:+p.date_key||0, refNo:p.ref_no||'', note:p.note||'', filePath:p.file_path||'', fileName:p.file_name||'', createdBy: p.created_by? String(p.created_by) : '' }));
    INV.items = (d.items||[]).map(i=>({ id:+i.id, purchaseId:+i.purchase_id, kind:i.kind==='expense' ? 'expense' : 'stock', productId: i.product_id? +i.product_id : 0, catId: i.category_id? +i.category_id : 0,
      description:i.description||'', qty:+i.qty||0, unitCost:+i.unit_cost||0, discount:+i.discount||0, tax:+i.tax||0 }));
    INV.adjust = digitsIn(d.adjust||[]).map(a=>({ id:+a.id, kind:a.kind==='opening' ? 'opening' : 'adjust', productId:+a.product_id, year:a.year, month:a.month, day:a.day, key:+a.date_key||0,
      qty:+a.qty||0, unitCost:+a.unit_cost||0, note:a.note||'' }));
    INV.paid = {}; (d.paid||[]).forEach(r=>{ INV.paid[+r.purchase_id] = { paid:+r.paid||0, open:+r.open||0 }; });
    INV.allUnits = !!d.allUnits; INV.myUnit = +d.myUnit||0;
    if(Array.isArray(d.categories) && !FIN.loaded){ FIN.cats = finMapCats(d.categories); }
    if(d.vatRate!==undefined && d.vatRate!==null) FIN_VAT = +d.vatRate||0;
  }catch(e){ INV.ready = false; }
  INV.loaded = true; INV_MEMO = null;
}
function invEnsure(){ if(!INV.loaded && !INV.loading){ INV.loading = true; loadInvData().then(()=>{ INV.loading = false; render(); }); } }
async function loadStockLevels(){ try{ const r = await api('stock_levels'); STOCK_LEVELS = r && r.levels ? r.levels : null; }catch(e){ STOCK_LEVELS = null; } }
const invPurchase = id => INV.purchases.find(p=>p.id===+id);
const invItemsOf = pid => INV.items.filter(i=>i.purchaseId===+pid);
const invLineNet = i => Math.round(i.qty*i.unitCost) - i.discount;
const invLineTotal = i => invLineNet(i) + i.tax;
function invTotals(items){ const r = { gross:0, disc:0, tax:0, total:0, stock:0, expense:0 }; items.forEach(i=>{ const g = Math.round(i.qty*i.unitCost); r.gross += g; r.disc += i.discount; r.tax += i.tax; r.total += g - i.discount + i.tax; r[i.kind] += g - i.discount; }); return r; }
function invPurchaseTotal(pid){ return invTotals(invItemsOf(pid)).total; }
function invPaid(pid){ return INV.paid[+pid] || { paid:0, open:0 }; }
function invSupplierName(p){ return p && p.supplierId ? ((CUSTOMERS.find(c=>c.id===p.supplierId)||{}).name||'') : ''; }
function invAllUnits(){ return INV.allUnits || FIN.allUnits; }
function invMyUnit(){ return INV.myUnit || finMyUnitId(); }
function invPurchasesInScope(){ if(invAllUnits()) return INV.purchases; const u = invMyUnit(); return INV.purchases.filter(p=>p.unitId===u); }
const invProduct = id => PRODUCTS.find(p=>+p.id===+id);
const invStockProducts = () => PRODUCTS.filter(p=>p.isStock!==false);
function invQtyFmt(q){ return (Math.round(q*100)/100).toLocaleString('fa-IR'); }

/* موجودی، میانگین و بهای تمام‌شده — یک بار در هر رندر */
function invCompute(){
  if(INV_MEMO) return INV_MEMO;
  const ev = [];
  INV.adjust.forEach(a=>ev.push({ pid:a.productId, key:a.key, ord: a.qty>0 ? 0 : 2, qty:a.qty, cost:a.unitCost, type:a.kind, ref:a }));
  INV.items.filter(i=>i.kind==='stock').forEach(i=>{ const p = invPurchase(i.purchaseId); if(!p) return; ev.push({ pid:i.productId, key:p.key, ord:1, qty:i.qty, cost: i.qty ? invLineNet(i)/i.qty : 0, type:'purchase', ref:p, item:i }); });
  SALE_ITEMS.forEach(si=>{ const pr = invProduct(si.productId); if(!pr || pr.isStock===false) return; const s = SALES.find(x=>+x.id===+si.saleId); if(!s) return;
    ev.push({ pid:+si.productId, key:finKey(s.year, s.month, s.day), ord:3, qty:-(+si.qty||0), type:'sale', ref:s, item:si }); });
  ev.sort((a,b)=>a.key-b.key || a.ord-b.ord || (a.ref.id||0)-(b.ref.id||0));
  const st = {}, cogs = {};
  ev.forEach(e=>{
    const s = st[e.pid] || (st[e.pid] = { qty:0, avg:0, rows:[], lastIn:null });
    if(e.qty>0){
      const cost = (e.type==='adjust' && !e.cost) ? s.avg : e.cost, base = Math.max(s.qty, 0);
      s.avg = (base*s.avg + e.qty*cost) / (base + e.qty);
      e.unitCost = cost; s.lastIn = e;
    } else {
      e.unitCost = s.avg;
      if(e.type==='sale') cogs[e.item.id] = Math.round(-e.qty*s.avg);
    }
    s.qty += e.qty; e.balance = s.qty; e.avg = s.avg; s.rows.push(e);
  });
  INV_MEMO = { st, cogs, ev };
  return INV_MEMO;
}
function invStockOf(pid){ return (invCompute().st[+pid] || { qty:0, avg:0, rows:[] }); }
/* موجودی برای هشدار فروش: از داده‌های انبار اگر بارگذاری شده، وگرنه از stock_levels */
function invAvailable(pid){
  if(INV.loaded && INV.ready) return invStockOf(pid).qty;
  if(STOCK_LEVELS && STOCK_LEVELS[pid]!==undefined) return +STOCK_LEVELS[pid];
  return null;
}
/* بهای تمام‌شده و درآمد خالص فروش‌ها در یک بازهٔ date_key */
function invSalesCogs(a, b){
  const { cogs } = invCompute(); let total = 0;
  SALE_ITEMS.forEach(si=>{ if(cogs[si.id]===undefined) return; const s = SALES.find(x=>+x.id===+si.saleId); if(!s) return; const k = finKey(s.year, s.month, s.day); if(k>=a && k<=b) total += cogs[si.id]; });
  return total;
}
/* کسری/ضایعات (اصلاح کاهشی) منهای اضافهٔ شمارش، به بهای میانگین */
function invShrink(a, b){ return invCompute().ev.filter(e=>e.type==='adjust' && e.key>=a && e.key<=b).reduce((s,e)=>s - Math.round(e.qty*e.unitCost), 0); }
/* سند حسابداری فاکتور خرید */
function invJournal(p){
  const items = invItemsOf(p.id), t = invTotals(items), L = [];
  if(t.stock) L.push({ code:'1150', name:'موجودی کالا', debit:t.stock, credit:0 });
  const byCat = {}; items.filter(i=>i.kind==='expense').forEach(i=>{ byCat[i.catId] = (byCat[i.catId]||0) + invLineNet(i); });
  Object.entries(byCat).forEach(([cid, v])=>{ const c = finCat(cid); L.push({ code:finCatCode(c), name:c ? c.name : 'هزینه', debit:v, credit:0 }); });
  if(t.tax) L.push({ code:'1160', name:'اعتبار مالیات بر ارزش افزودهٔ خرید', debit:t.tax, credit:0 });
  L.push({ code:'2110', name:`حساب‌های پرداختنی — ${invSupplierName(p)}`, debit:0, credit:t.total });
  return L;
}

/* ======================= صفحه ======================= */
function setInvTab(t){ state.invTab = t; render(); }
function invTabsList(){ return [['purchases','خریدها'],['stock','موجودی کالا'],['adjust','اصلاحیه‌ها'],['profit','سود کالاها']].filter(([k])=> k==='profit' ? invCan('cost') : true); }
function pagePurchasing(){
  invEnsure();
  if(hasPerm('finance')) finEnsure();
  const tabs = invTabsList();
  let tab = state.invTab; if(!tabs.find(t=>t[0]===tab)) tab = 'purchases';
  const sub = { purchases:invPurchasesHtml, stock:invStockHtml, adjust:invAdjustListHtml, profit:invProfitHtml }[tab];
  return hubRender('خرید و انبار', stdTabsHtml(tabs, tab, 'setInvTab'), ()=> !INV.loaded ? pageShell({ body:`<div class="tf-note">در حال دریافت اطلاعات…</div>` }) : sub());
}
function invNotes(){ return INV.ready ? '' : `<div class="tf-note" style="margin-bottom:14px">جدول‌های خرید و انبار هنوز ساخته نشده‌اند — فایل‌های <b>add_finance.sql</b> و <b>add_purchases_inventory.sql</b> را اجرا کنید.</div>`; }
function invPeriod(){
  if(!state.invRangeMode){ const t = getCurrentPersianYMD(); state.invRangeMode = 'year'; state.invDateFrom = {year:t.year, month:MONTHS[0], day:'۱'}; state.invDateTo = {year:t.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))}; }
  const f = state.invDateFrom, t = state.invDateTo;
  return { a: f ? finKey(f.year, f.month, f.day) : 0, b: t ? finKey(t.year, t.month, t.day) : 1e9 };
}

/* ---- خریدها ---- */
function invPurchasesHtml(){
  const P = invPeriod();
  const list = invPurchasesInScope().filter(p=>p.key>=P.a && p.key<=P.b);
  const sumK = k => list.reduce((s,p)=>s+invTotals(invItemsOf(p.id))[k], 0);
  const due = invPurchasesInScope().reduce((s,p)=>s + Math.max(0, invPurchaseTotal(p.id) - invPaid(p.id).paid), 0);
  const tiles = [
    dbKpi('خرید دوره', fmtToman(sumK('total')), `${fmtNum(list.length)} فاکتور`),
    dbKpi('خرید کالا', fmtToman(sumK('stock')), 'بدون مالیات'),
    dbKpi('خرید هزینه‌ای', fmtToman(sumK('expense')), 'بدون مالیات'),
    dbKpi('بدهی به تأمین‌کنندگان', fmtToman(due), 'مانده پرداخت‌نشدهٔ همهٔ فاکتورها'),
  ];
  const sup = p => invSupplierName(p);
  const itemsTxt = p => invItemsOf(p.id).map(i=> i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : ((finCat(i.catId)||{}).name||'هزینه')).join('، ');
  const left = p => invPurchaseTotal(p.id) - invPaid(p.id).paid;
  const cols = [
    { id:'no', label:'شماره', width:64, sort:p=>p.docNo, cell:p=>faDigits(p.docNo) },
    { id:'date', label:'تاریخ', width:96, sort:p=>p.key*100000+p.id, cell:p=>fmtDateShort(p.day, p.month, p.year) },
    { id:'supplier', label:'تأمین‌کننده', align:'right', keepDigits:true, sort:sup, filter:true, text:sup, cell:p=>p.supplierId ? customerLinkHtml(p.supplierId) : '—' },
    { id:'items', label:'اقلام', align:'right', keepDigits:true, filter:true, text:itemsTxt, cell:itemsTxt },
    { id:'ref', label:'شمارهٔ فاکتور فروشنده', cell:p=>p.refNo ? `<span class="num">${faDigits(p.refNo)}</span>` : '—' },
    ...(invAllUnits() ? [{ id:'unit', label:'واحد', filter:true, text:p=>finUnitName(p.unitId), cell:p=>finUnitName(p.unitId)||'—' }] : []),
    { id:'total', label:'مبلغ کل (تومان)', sort:p=>invPurchaseTotal(p.id), cell:p=>`<b class="num">${fmtNum(invPurchaseTotal(p.id))}</b>`, total:L=>fmtNum(L.reduce((s,p)=>s+invPurchaseTotal(p.id), 0)) },
    { id:'left', label:'مانده پرداخت', sort:left, filter:'select', options:[['all','همه'],['due','پرداخت‌نشده'],['paid','تسویه‌شده']], match:(p,v)=> v==='due' ? left(p)>0 : left(p)<=0,
      cell:p=>{ const l = left(p); return l>0 ? `<span class="num fin-a-payment">${fmtNum(l)}</span>` : '<span class="fin-a-receipt">تسویه</span>'; }, total:L=>fmtNum(L.reduce((s,p)=>s+Math.max(0, left(p)), 0)) },
  ];
  return pageShell({ title:'خریدها', tableKey:'invPurchases', tools:`${dateFilterDropdownHtml('inv')}${dtToolsHtml('invPurchases', cols)}${invCan('record')? `<button class="btn" onclick="openInvPurchase('new')">+ فاکتور خرید</button>` : ''}`,
    body:`${invNotes()}<div class="db-kpis mk-kpis" style="margin-bottom:14px">${tiles.join('')}</div>
    ${dentikTable('invPurchases', { cols, list, totals:true, emptyText:'در این دوره خریدی ثبت نشده', rowClick:p=>`openInvPurchase(${p.id})` })}` });
}

/* ---- فرم فاکتور خرید ---- */
const invEmptyRow = () => ({ kind:'stock', productId:'', catId:'', description:'', qty:1, unitCost:0, discount:0, tax:0 });
function openInvPurchase(id){
  const p = id==='new' ? null : invPurchase(id);
  if(id!=='new' && !p) return;
  sfForgetInputs('closeInvPurchase');
  state.invPurForm = p ? p.id : 'new';
  state.invSupplier = p ? p.supplierId : 0;
  state.invRows = p ? invItemsOf(p.id).map(i=>({ kind:i.kind, productId:i.productId||'', catId:i.catId||'', description:i.description, qty:i.qty, unitCost:i.unitCost, discount:i.discount, tax:i.tax })) : [invEmptyRow()];
  state.invFile = p && p.filePath ? { path:p.filePath, name:p.fileName } : null;
  if(!FIN_VAT && FIN_VAT!==0) loadFinVat();
  render();
}
function closeInvPurchase(){ state.invPurForm = null; state.invRows = null; state.invFile = null; render(); }
CC_ON_PICK.inv = id => { invHarvest(); state.invSupplier = +id||0; render(); };
/* invHarvest = خواندن فرم پیش از تغییر state در یک کنترل‌کننده؛ رندرِ بعدی دوباره از DOM نمی‌خواند */
let INV_SYNCED = false;
function invHarvest(){ invReadDom(); INV_SYNCED = true; }
function invReadDom(){
  const sup = document.getElementById('cc-inv-id'); if(sup) state.invSupplier = +sup.value||0;
  if(!state.invRows) return;
  state.invRows = state.invRows.map((r,i)=>{
    const g = f => document.getElementById(`ip-${i}-${f}`);
    if(!g('qty')) return r;
    return { kind: g('kind') ? g('kind').value : r.kind, productId: g('product') ? g('product').value : r.productId, catId: g('cat') ? g('cat').value : r.catId,
      description: g('desc').value, qty: parseDec(g('qty').value)||0, unitCost: parseFa(g('cost').value), discount: parseFa(g('disc').value), tax: parseFa(g('tax').value) };
  });
}
function invRowAdd(){ invHarvest(); state.invRows.push(invEmptyRow()); SF_DIRTY.closeInvPurchase = true; render(); }
function invRowDel(i){ invHarvest(); state.invRows.splice(i, 1); if(!state.invRows.length) state.invRows.push(invEmptyRow()); SF_DIRTY.closeInvPurchase = true; render(); }
function invRowRefresh(){ invHarvest(); render(); }
function invPickProduct(i, el){ invHarvest(); const r = state.invRows[i]; if(r && el.value && !r.unitCost){ const st = invStockOf(el.value); if(st.avg) r.unitCost = Math.round(st.avg); } render(); }
function invMoneyInput(el){ const v = parseFa(el.value); el.value = v ? fmtNum(v) : ''; invRecalc(); }
function invRecalc(){
  invReadDom();
  const t = invTotals(state.invRows.map(r=>({ ...r, kind:r.kind })));
  state.invRows.forEach((r,i)=>{ const el = document.getElementById(`ip-${i}-total`); if(el){ const n = Math.round(r.qty*r.unitCost) - r.discount + r.tax; el.textContent = n ? fmtNum(n) : ''; } });
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = fmtNum(v); };
  set('ip-sum-gross', t.gross); set('ip-sum-disc', t.disc); set('ip-sum-tax', t.tax); set('ip-sum-total', t.total);
}
function invApplyVat(){
  invHarvest();
  const rate = FIN_VAT || 0; if(!rate){ alert('نرخ مالیات در مالی › تنظیمات تعیین نشده.'); return; }
  state.invRows = state.invRows.map(r=>({ ...r, tax: Math.round((Math.round(r.qty*r.unitCost) - r.discount)*rate/100) }));
  SF_DIRTY.closeInvPurchase = true; render();
}
async function invUpload(el){
  const file = el.files[0]; if(!file) return;
  const fd = new FormData(); fd.append('file', file);
  try{
    const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd });
    const data = await res.json(); if(!res.ok) throw new Error(data.error || 'خطا در آپلود');
    invHarvest(); state.invFile = { path:data.path, name:data.name }; SF_DIRTY.closeInvPurchase = true; render();
  }catch(e){ showToast(e.message||'خطا در آپلود فایل'); }
}
function invCanEdit(p){
  if(!invCan('record')) return false;
  return !(p && finLockKey() && p.key<=finLockKey());
}
function invPurchaseFormHtml(){
  if(!state.invPurForm) return '';
  const isEdit = state.invPurForm!=='new';
  const p = isEdit ? invPurchase(state.invPurForm) : null;
  if(isEdit && !p){ state.invPurForm = null; return ''; }
  const ro = !invCanEdit(p), dis = ro ? 'disabled' : '';
  const rows = state.invRows || [invEmptyRow()];
  const today = getCurrentPersianYMD(), d = p ? { year:p.year, month:p.month, day:p.day } : today;
  const v = id => (document.getElementById(id)||{}).value;
  const curUnit = invAllUnits() ? (v('ip-unit')!==undefined ? +v('ip-unit') : (p ? p.unitId : (+state.finUnit || invMyUnit()))) : invMyUnit();
  const curYear = v('cal-date-year-invp') || d.year, curMonth = v('cal-date-month-invp') || d.month;
  const products = invStockProducts();
  const expCats = finCatTree(['expense'], true);
  const t = invTotals(rows);
  const money = (i, f, val) => `<input id="ip-${i}-${f}" class="inv-in num" data-no-value-restore inputmode="numeric" ${dis} value="${val? fmtNum(val) : ''}" placeholder="—" oninput="invMoneyInput(this)"/>`;
  const rowHtml = (r, i) => `<tr>
    <td class="num ip-n">${faDigits(i+1)}</td>
    <td><select id="ip-${i}-kind" class="inv-in" data-no-value-restore ${dis} onchange="invRowRefresh()"><option value="stock" ${r.kind==='stock'?'selected':''}>کالا</option><option value="expense" ${r.kind==='expense'?'selected':''}>هزینه</option></select></td>
    <td>${r.kind==='stock'
      ? `<select id="ip-${i}-product" class="inv-in" data-no-value-restore ${dis} onchange="invPickProduct(${i}, this)"><option value="">انتخاب کالا</option>${products.map(x=>`<option value="${x.id}" ${String(r.productId)===String(x.id)?'selected':''}>${x.name}</option>`).join('')}</select>`
      : `<select id="ip-${i}-cat" class="inv-in" data-no-value-restore ${dis} onchange="invRowRefresh()"><option value="">انتخاب سرفصل</option>${expCats.map(x=>`<option value="${x.c.id}" ${String(r.catId)===String(x.c.id)?'selected':''}>${x.depth?'— ':''}${x.c.name}</option>`).join('')}</select>`}</td>
    <td><input id="ip-${i}-desc" class="inv-in" data-no-value-restore ${dis} value="${String(r.description||'').replace(/"/g,'&quot;')}" placeholder="—"/></td>
    <td><input id="ip-${i}-qty" class="inv-in num ip-qty" data-no-value-restore inputmode="decimal" ${dis} value="${r.qty? faDigits(r.qty) : ''}" oninput="faDigitsInput(this);invRecalc()"/></td>
    <td>${money(i, 'cost', r.unitCost)}</td>
    <td>${money(i, 'disc', r.discount)}</td>
    <td>${money(i, 'tax', r.tax)}</td>
    <td class="num ip-total" id="ip-${i}-total">${fmtNum(Math.round(r.qty*r.unitCost) - r.discount + r.tax) || ''}</td>
    <td>${ro ? '' : `<button type="button" class="ip-del" title="حذف ردیف" onclick="invRowDel(${i})">×</button>`}</td>
  </tr>`;
  /* نوار بودجه: «خرید کالا» و هر سرفصل هزینه (فقط برای کسی که دسترسی مالی دارد) */
  let bars = '';
  if(FIN.loaded && curUnit){
    const m = MONTHS.indexOf(curMonth)+1, stockCat = FIN.cats.find(c=>c.sys==='stock');
    const parts = [];
    if(stockCat && t.stock) parts.push([stockCat.id, t.stock]);
    const byCat = {}; rows.filter(r=>r.kind==='expense' && r.catId).forEach(r=>{ byCat[r.catId] = (byCat[r.catId]||0) + Math.round(r.qty*r.unitCost) - r.discount; });
    Object.entries(byCat).forEach(([c, a])=>parts.push([+c, a]));
    bars = parts.map(([c, a])=>finBudgetBarHtml(finBudgetStatus(c, curUnit, curYear, m, 0, p ? p.id : 0), a)).join('');
  }
  const pay = p ? (()=>{ const total = invPurchaseTotal(p.id), pd = invPaid(p.id), left = total - pd.paid - pd.open;
    const txns = FIN.loaded ? FIN.txns.filter(x=>x.purchaseId===p.id) : [];
    return `<div class="fin-salepay" data-print="پرداخت‌ها"><span>پرداخت‌شده: <b class="num">${fmtNum(pd.paid)}</b></span>${pd.open? `<span>در جریان: <b class="num">${fmtNum(pd.open)}</b></span>` : ''}
      <span class="${left>0?'fin-a-payment':'fin-a-receipt'}">${left>0 ? `مانده: <b class="num">${fmtNum(left)}</b>` : 'تسویه شده'}</span>
      ${txns.map(x=>`<a class="cust-link" onclick="openFinTxn(${x.id})">پرداخت ${faDigits(x.docNo)}</a>`).join('')}
      ${left>0 && hasPerm('finance') && finCan('record') ? `<button type="button" class="btn secondary small" onclick="openFinTxn('new','payment',{personId:${p.supplierId}, purchaseId:${p.id}, amount:${left}, unitId:${p.unitId||0}})">ثبت پرداخت</button>` : ''}</div>`; })() : '';
  return stdFormHtml({ entity: p ? `خرید ${faDigits(p.docNo)}` : 'فاکتور خرید', isEdit, name: p ? invSupplierName(p) : '', width:1000, readOnly:ro, stayOpen:true,
    onSave: ro ? null : 'saveInvPurchase()', onClose:'closeInvPurchase', onDelete: isEdit && !ro ? `deleteInvPurchase(${p.id})` : null, body:`
    <div class="ip-head">
      <div class="field"><label>تأمین‌کننده</label>${ro ? `<div class="tf-static">${p && p.supplierId ? customerLinkHtml(p.supplierId) : '—'}</div>` : customerComboHtml('inv', state.invSupplier||'')}</div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('invp', d.year, d.month, d.day)}</div>
      <div class="field"><label>واحد</label>${invAllUnits() ? mkSelectHtml('ip-unit', BUSINESS_UNITS.map(u=>[u.id, u.name]), curUnit, 'انتخاب واحد', `${dis} onchange="invRowRefresh()"`) : `<div class="tf-static">${finUnitName(invMyUnit())||'—'}</div>`}</div>
      <div class="field"><label>شمارهٔ فاکتور فروشنده</label>${latinNumInputHtml('ip-ref', p ? p.refNo : '', 'text')}</div>
    </div>
    <div class="field" data-print="اقلام"><div class="ip-wrap"><table class="ip-table">
      <thead><tr><th>#</th><th>نوع</th><th>کالا / سرفصل</th><th>شرح</th><th>تعداد</th><th>مبلغ واحد</th><th>تخفیف</th><th>مالیات</th><th>جمع</th><th></th></tr></thead>
      <tbody>${rows.map(rowHtml).join('')}</tbody></table></div>
      <div class="ip-foot">
        ${ro ? '<span></span>' : `<div class="ip-actions"><button type="button" class="btn secondary small" onclick="invRowAdd()">+ ردیف</button><button type="button" class="btn secondary small" onclick="invApplyVat()" title="مالیات بر ارزش افزوده با نرخ تنظیمات روی همهٔ ردیف‌ها">مالیات ${FIN_VAT? faDigits(FIN_VAT)+'٪' : ''}</button></div>`}
        <table class="ip-sums"><tr><td>مجموع</td><td class="num" id="ip-sum-gross">${fmtNum(t.gross)}</td></tr><tr><td>تخفیف</td><td class="num" id="ip-sum-disc">${fmtNum(t.disc)}</td></tr>
          <tr><td>مالیات</td><td class="num" id="ip-sum-tax">${fmtNum(t.tax)}</td></tr><tr class="ip-grand"><td>مبلغ کل (تومان)</td><td class="num" id="ip-sum-total">${fmtNum(t.total)}</td></tr></table>
      </div></div>
    ${bars}
    <div class="sf-row">
      <div class="field"><label>توضیحات</label><textarea id="ip-note" ${dis} rows="2">${p ? String(p.note).replace(/</g,'&lt;') : ''}</textarea></div>
      <div class="field"><label>پیوست (فاکتور فروشنده)</label>${state.invFile ? `<div class="tf-static fin-file"><a href="${state.invFile.path}" target="_blank" rel="noopener">${state.invFile.name||'فایل'}</a>${ro? '' : `<button type="button" title="حذف پیوست" onclick="invHarvest();state.invFile=null;SF_DIRTY.closeInvPurchase=true;render()">×</button>`}</div>` : (ro ? '<div class="tf-static">—</div>' : `<input type="file" onchange="invUpload(this)"/>`)}</div>
    </div>
    ${pay}
    ${p && hasPerm('finance') ? `<div class="field" data-print="سند حسابداری"><label>سند حسابداری</label><table class="fin-jr"><thead><tr><th>کد</th><th>حساب</th><th>بدهکار</th><th>بستانکار</th></tr></thead><tbody>
      ${invJournal(p).map(l=>`<tr><td class="num">${faDigits(l.code)}</td><td>${l.name}</td><td class="num">${l.debit? fmtNum(l.debit) : ''}</td><td class="num">${l.credit? fmtNum(l.credit) : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}` });
}
async function saveInvPurchase(){
  invHarvest();
  const v = id => (document.getElementById(id)||{}).value || '';
  if(!state.invSupplier){ alert('تأمین‌کننده را انتخاب کنید.'); return; }
  const day = v('cal-date-day-invp'); if(!day){ alert('تاریخ را انتخاب کنید.'); return; }
  const unitId = invAllUnits() ? v('ip-unit') : invMyUnit();
  if(!unitId){ alert('واحد را انتخاب کنید.'); return; }
  const items = [];
  for(const [i, r] of state.invRows.entries()){
    const empty = !r.productId && !r.catId && !r.unitCost && !r.description;
    if(empty) continue;
    if(r.kind==='stock' && !r.productId){ alert(`ردیف ${faDigits(i+1)}: کالا را انتخاب کنید.`); return; }
    if(r.kind==='expense' && !r.catId){ alert(`ردیف ${faDigits(i+1)}: سرفصل هزینه را انتخاب کنید.`); return; }
    if(!(r.qty>0)){ alert(`ردیف ${faDigits(i+1)}: تعداد را وارد کنید.`); return; }
    items.push({ kind:r.kind, productId:r.productId, categoryId:r.catId, description:r.description, qty:r.qty, unitCost:r.unitCost, discount:r.discount, tax:r.tax });
  }
  if(!items.length){ alert('حداقل یک ردیف وارد کنید.'); return; }
  const isEdit = state.invPurForm!=='new';
  const body = { supplierId:state.invSupplier, unitId, year:v('cal-date-year-invp'), month:v('cal-date-month-invp'), day, refNo:readLatinNum('ip-ref'), note:v('ip-note'),
    filePath: state.invFile ? state.invFile.path : '', fileName: state.invFile ? state.invFile.name : '', items };
  if(isEdit) body.id = state.invPurForm;
  try{
    const res = await api('inv_purchase_save', {method:'POST', body});
    await loadInvData();
    showToast(isEdit ? 'ذخیره شد' : 'فاکتور خرید ثبت شد');
    if(!isEdit){ state.invPurForm = res.id; sfForgetInputs('closeInvPurchase'); }
    render();
    return true;
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteInvPurchase(id){
  if(!confirm('این فاکتور خرید حذف شود؟ پرداخت‌های آن به‌صورت پیش‌پرداخت به تأمین‌کننده باقی می‌مانند.')) return;
  try{ await api('inv_purchase_delete', {method:'POST', body:{id}}); await Promise.all([loadInvData(), FIN.loaded ? loadFinData() : null]); SF_DIRTY.closeInvPurchase = false; closeInvPurchase(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- موجودی کالا و کاردکس ---- */
function invStockHtml(){
  const showCost = invCan('cost');
  const list = invStockProducts().map(p=>({ p, s:invStockOf(p.id) }));
  const value = r => Math.round(Math.max(0, r.s.qty)*r.s.avg);
  const cols = [
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, sort:r=>r.p.name, filter:true, text:r=>r.p.name, cell:r=>r.p.name },
    { id:'cat', label:'دسته', filter:true, text:r=>r.p.category||'', cell:r=>r.p.category||'—' },
    { id:'code', label:'کد', cell:r=>r.p.code ? `<span class="num">${faDigits(r.p.code)}</span>` : '—' },
    { id:'qty', label:'موجودی', sort:r=>r.s.qty, filter:'select', options:[['all','همه'],['in','موجود'],['out','ناموجود'],['neg','منفی']], match:(r,v)=> v==='in' ? r.s.qty>0 : v==='out' ? r.s.qty<=0 : r.s.qty<0,
      cell:r=>`<b class="num ${r.s.qty<0?'fin-a-payment':r.s.qty===0?'fin-dim':''}">${invQtyFmt(r.s.qty)}</b>` },
    ...(showCost ? [
      { id:'avg', label:'میانگین بهای واحد', sort:r=>r.s.avg, cell:r=>r.s.avg ? fmtNum(Math.round(r.s.avg)) : '—' },
      { id:'value', label:'ارزش موجودی (تومان)', sort:value, cell:r=>value(r) ? fmtNum(value(r)) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+value(r), 0)) },
    ] : []),
    { id:'last', label:'آخرین ورود', sort:r=>r.s.lastIn ? r.s.lastIn.key : 0, cell:r=>{ const e = r.s.lastIn; if(!e) return '—'; const d = e.ref; return fmtDateShort(d.day, d.month, d.year); } },
  ];
  const neg = list.filter(r=>r.s.qty<0).length;
  return pageShell({ title:'موجودی کالا', tableKey:'invStock', tools:`${dtToolsHtml('invStock', cols)}${invCan('adjust')? `<button class="btn" onclick="openInvAdjust('new')">+ موجودی اول دوره / اصلاح</button>` : ''}`,
    body:`${invNotes()}${neg ? `<div class="tf-note" style="margin-bottom:10px">${fmtNum(neg)} کالا موجودی منفی دارد — یعنی بیش از خرید ثبت‌شده فروخته شده. موجودی اول دوره یا فاکتور خرید آن را ثبت کنید.</div>` : ''}
    ${dentikTable('invStock', { cols, list, totals:showCost, emptyText:'کالای انباری تعریف نشده', rowClick:r=>`openInvCardex(${r.p.id})` })}` });
}
function openInvCardex(pid){ state.invCardex = +pid; render(); }
function closeInvCardex(){ state.invCardex = null; render(); }
function invCardexFormHtml(){
  if(!state.invCardex) return '';
  const p = invProduct(state.invCardex); if(!p){ state.invCardex = null; return ''; }
  const s = invStockOf(p.id), showCost = invCan('cost');
  const label = e => e.type==='purchase' ? `خرید ${faDigits(e.ref.docNo)} — ${invSupplierName(e.ref)}` : e.type==='sale' ? `فروش ${faDigits(saleNo(e.ref))} — ${e.ref.customerName||''}` : e.type==='opening' ? 'موجودی اول دوره' : `اصلاح موجودی${e.ref.note? ' — '+e.ref.note : ''}`;
  const open = e => e.type==='purchase' ? `openInvPurchase(${e.ref.id})` : e.type==='sale' ? `openSaleModal(null, ${e.ref.id})` : `openInvAdjust(${e.ref.id})`;
  const rows = s.rows.slice().reverse();
  return stdFormHtml({ entity:'کاردکس', isEdit:true, name:p.name, width:760, readOnly:true, onClose:'closeInvCardex', body:`
    <div class="fin-accbal">موجودی: <b class="num">${invQtyFmt(s.qty)}</b>${showCost && s.avg ? ` — میانگین بهای واحد: <b class="num">${fmtNum(Math.round(s.avg))}</b> تومان` : ''}</div>
    <div class="field" data-print="کاردکس">${rows.length ? `<div class="fin-ledger" style="max-height:420px"><table class="fin-jr"><thead><tr><th>تاریخ</th><th>شرح</th><th>ورود</th><th>خروج</th><th>مانده</th>${showCost ? '<th>بهای واحد</th>' : ''}</tr></thead><tbody>
      ${rows.map(e=>`<tr class="fin-ledger-row" onclick="${open(e)}"><td class="num">${fmtDateShort(e.ref.day, e.ref.month, e.ref.year)}</td><td>${label(e)}</td><td class="num">${e.qty>0 ? invQtyFmt(e.qty) : ''}</td><td class="num">${e.qty<0 ? invQtyFmt(-e.qty) : ''}</td><td class="num">${invQtyFmt(e.balance)}</td>${showCost ? `<td class="num">${e.unitCost ? fmtNum(Math.round(e.unitCost)) : '—'}</td>` : ''}</tr>`).join('')}
      </tbody></table></div>` : '<div class="de-hint">هنوز گردشی ندارد.</div>'}</div>` });
}

/* ---- موجودی اول دوره و اصلاحیه‌ها ---- */
function invAdjustListHtml(){
  const showCost = invCan('cost');
  const list = INV.adjust.slice().sort((a,b)=>b.key-a.key || b.id-a.id);
  const pname = a => (invProduct(a.productId)||{}).name || '';
  const cols = [
    { id:'date', label:'تاریخ', width:96, sort:a=>a.key, cell:a=>fmtDateShort(a.day, a.month, a.year) },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'],['opening','موجودی اول دوره'],['adjust','اصلاح موجودی']], match:(a,v)=>a.kind===v, cell:a=>a.kind==='opening' ? 'موجودی اول دوره' : 'اصلاح موجودی' },
    { id:'product', label:'کالا', align:'right', keepDigits:true, filter:true, text:pname, cell:pname },
    { id:'qty', label:'تعداد', sort:a=>a.qty, cell:a=>`<b class="num ${a.qty<0?'fin-a-payment':'fin-a-receipt'}">${a.qty>0?'+':'−'}${invQtyFmt(Math.abs(a.qty))}</b>` },
    ...(showCost ? [{ id:'cost', label:'بهای واحد', cell:a=>a.unitCost ? fmtNum(a.unitCost) : 'میانگین' }] : []),
    { id:'note', label:'شرح', align:'right', ellipsis:true, filter:true, text:a=>a.note, cell:a=>String(a.note||'—').replace(/</g,'&lt;') },
  ];
  return pageShell({ title:'اصلاحیه‌ها', tableKey:'invAdjust', tools:`${dtToolsHtml('invAdjust', cols)}${invCan('adjust')? `<button class="btn" onclick="openInvAdjust('new')">+ موجودی اول دوره / اصلاح</button>` : ''}`,
    body:`${invNotes()}<div class="tf-note" style="margin-bottom:10px">موجودی اول دوره را یک بار برای هر کالا با بهای واحد ثبت کنید. کسری، ضایعات یا اختلاف شمارش را با «اصلاح موجودی» ثبت کنید؛ کاهش به بهای میانگین در سود و زیان «کسری و ضایعات انبار» می‌شود.</div>
    ${dentikTable('invAdjust', { cols, list, emptyText:'هنوز موجودی اول دوره یا اصلاحیه‌ای ثبت نشده', rowClick:a=>`openInvAdjust(${a.id})` })}` });
}
function openInvAdjust(id){ sfForgetInputs('closeInvAdjust'); state.invAdjForm = id==='new' ? 'new' : +id; render(); }
function closeInvAdjust(){ state.invAdjForm = null; render(); }
function invAdjustFormHtml(){
  if(!state.invAdjForm) return '';
  const isEdit = state.invAdjForm!=='new';
  const a = isEdit ? INV.adjust.find(x=>x.id===state.invAdjForm) : null;
  if(isEdit && !a){ state.invAdjForm = null; return ''; }
  const ro = !invCan('adjust') || (a && finLockKey() && a.key<=finLockKey()), dis = ro ? 'disabled' : '';
  const kind = (document.getElementById('ia-kind')||{}).value || (a ? a.kind : 'opening');
  const dir = (document.getElementById('ia-dir')||{}).value || (a && a.qty<0 ? 'out' : 'in');
  const today = getCurrentPersianYMD(), d = a ? { year:a.year, month:a.month, day:a.day } : today;
  const pid = (document.getElementById('ia-product')||{}).value || (a ? a.productId : '');
  const st = pid ? invStockOf(pid) : null;
  return stdFormHtml({ entity: a ? (a.kind==='opening' ? 'موجودی اول دوره' : 'اصلاح موجودی') : 'موجودی اول دوره / اصلاح', isEdit, name: a ? (invProduct(a.productId)||{}).name : '', width:520, readOnly:ro, noPrint:true,
    onSave: ro ? null : 'saveInvAdjust()', onClose:'closeInvAdjust', onDelete: isEdit && !ro ? `deleteInvAdjust(${a.id})` : null, body:`
    <div class="sf-row">
      <div class="field"><label>نوع</label><select id="ia-kind" ${dis} onchange="render()"><option value="opening" ${kind==='opening'?'selected':''}>موجودی اول دوره</option><option value="adjust" ${kind==='adjust'?'selected':''}>اصلاح موجودی (شمارش، کسری، ضایعات)</option></select></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('inva', d.year, d.month, d.day)}</div>
    </div>
    <div class="field"><label>کالا</label><select id="ia-product" ${dis} onchange="render()"><option value="">انتخاب کالا</option>${invStockProducts().map(x=>`<option value="${x.id}" ${String(pid)===String(x.id)?'selected':''}>${x.name}</option>`).join('')}</select>
      ${st ? `<div class="de-hint">موجودی فعلی: ${invQtyFmt(st.qty)}${invCan('cost') && st.avg ? ` — میانگین بهای واحد: ${fmtNum(Math.round(st.avg))}` : ''}</div>` : ''}</div>
    <div class="sf-row">
      ${kind==='adjust' ? `<div class="field"><label>جهت</label><select id="ia-dir" ${dis} onchange="render()"><option value="in" ${dir==='in'?'selected':''}>افزایش</option><option value="out" ${dir==='out'?'selected':''}>کاهش (کسری / ضایعات)</option></select></div>` : ''}
      <div class="field"><label>تعداد</label><input id="ia-qty" class="num" inputmode="decimal" ${dis} value="${a ? faDigits(Math.abs(a.qty)) : ''}" oninput="faDigitsInput(this)"/></div>
      ${kind==='opening' || dir==='in' ? `<div class="field"><label>بهای واحد (تومان)</label><input id="ia-cost" class="num" inputmode="numeric" ${dis} value="${a && a.unitCost ? fmtNum(a.unitCost) : ''}" placeholder="${kind==='opening' ? 'بهای خرید' : 'خالی = میانگین فعلی'}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>` : ''}
    </div>
    <div class="field"><label>شرح</label><input id="ia-note" ${dis} value="${a ? String(a.note).replace(/"/g,'&quot;') : ''}" placeholder="مثلاً شمارش پایان سال"/></div>` });
}
async function saveInvAdjust(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const kind = v('ia-kind'), qty = parseDec(v('ia-qty'));
  if(!v('ia-product')){ alert('کالا را انتخاب کنید.'); return; }
  if(!(qty>0)){ alert('تعداد را وارد کنید.'); return; }
  if(!v('cal-date-day-inva')){ alert('تاریخ را انتخاب کنید.'); return; }
  if(kind==='opening' && !parseFa(v('ia-cost'))){ alert('بهای واحد موجودی اول دوره را وارد کنید.'); return; }
  const out = kind==='adjust' && v('ia-dir')==='out';
  const body = { kind, productId:v('ia-product'), year:v('cal-date-year-inva'), month:v('cal-date-month-inva'), day:v('cal-date-day-inva'), qty: out ? -qty : qty, unitCost: out ? 0 : parseFa(v('ia-cost')), note:v('ia-note') };
  if(state.invAdjForm!=='new') body.id = state.invAdjForm;
  try{ await api('inv_adjust_save', {method:'POST', body}); await loadInvData(); closeInvAdjust(); showToast('ذخیره شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteInvAdjust(id){
  if(!confirm('این سند حذف شود؟')) return;
  try{ await api('inv_adjust_delete', {method:'POST', body:{id}}); await loadInvData(); SF_DIRTY.closeInvAdjust = false; closeInvAdjust(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- سود کالاها: فروش خالص − بهای تمام‌شده (میانگین موزون) ---- */
function invProfitHtml(){
  const P = invPeriod(), { cogs } = invCompute();
  const by = {};
  SALE_ITEMS.forEach(si=>{
    const s = SALES.find(x=>+x.id===+si.saleId); if(!s) return;
    const k = finKey(s.year, s.month, s.day); if(k<P.a || k>P.b) return;
    const c = saleLineCalc(si, saleCfgOf(s));
    const key = si.productId ? 'p'+si.productId : 'n'+si.productName;
    const r = by[key] || (by[key] = { name: (invProduct(si.productId)||{}).name || si.productName || '—', qty:0, rev:0, cost:0, stock: !!(invProduct(si.productId) && invProduct(si.productId).isStock!==false) });
    r.qty += +si.qty||0; r.rev += c.base - c.disc; r.cost += cogs[si.id]||0;
  });
  const list = Object.values(by);
  const gp = r => r.rev - r.cost, mg = r => r.rev ? gp(r)/r.rev : 0;
  const tot = list.reduce((s,r)=>({ rev:s.rev+r.rev, cost:s.cost+r.cost }), { rev:0, cost:0 });
  const tiles = [
    dbKpi('فروش خالص', fmtToman(tot.rev), 'پس از تخفیف، بدون مالیات'),
    dbKpi('بهای تمام‌شده', fmtToman(tot.cost), 'میانگین موزون'),
    dbKpi('سود ناخالص', fmtToman(tot.rev - tot.cost), tot.rev ? `حاشیهٔ سود ${Math.round((tot.rev-tot.cost)/tot.rev*100).toLocaleString('fa-IR')}٪` : ''),
  ];
  const cols = [
    { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, sort:r=>r.name, filter:true, text:r=>r.name, cell:r=>r.name },
    { id:'qty', label:'تعداد فروش', sort:r=>r.qty, cell:r=>invQtyFmt(r.qty) },
    { id:'rev', label:'فروش خالص', sort:r=>r.rev, cell:r=>fmtNum(r.rev), total:L=>fmtNum(L.reduce((s,r)=>s+r.rev, 0)) },
    { id:'cost', label:'بهای تمام‌شده', sort:r=>r.cost, cell:r=>r.stock ? fmtNum(r.cost) : '<span class="fin-dim">خدمت</span>', total:L=>fmtNum(L.reduce((s,r)=>s+r.cost, 0)) },
    { id:'gp', label:'سود ناخالص', sort:gp, cell:r=>`<b class="num ${gp(r)<0?'fin-a-payment':''}">${gp(r)<0?'−':''}${fmtNum(Math.abs(gp(r)))}</b>`, total:L=>fmtNum(L.reduce((s,r)=>s+gp(r), 0)) },
    { id:'margin', label:'حاشیهٔ سود', sort:mg, cell:r=>r.rev ? `${Math.round(mg(r)*100).toLocaleString('fa-IR')}٪` : '—' },
  ];
  return pageShell({ title:'سود کالاها', tableKey:'invProfit', tools:`${dateFilterDropdownHtml('inv')}${dtToolsHtml('invProfit', cols)}`, body:`${invNotes()}
    <div class="db-kpis" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:14px">${tiles.join('')}</div>
    <div class="tf-note" style="margin-bottom:10px">بهای تمام‌شدهٔ هر فروش = میانگین موزون بهای کالا در تاریخ فروش. اگر کالا موجودی اول دوره یا خرید ثبت‌شده نداشته باشد، بهایش صفر حساب می‌شود.</div>
    ${dentikTable('invProfit', { cols, list, totals:true, emptyText:'در این دوره فروشی ثبت نشده' })}` });
}

/* ======================= بازاریابی (آزمایشی) =======================
   نسخهٔ جدید بازاریابی کنار نسخهٔ فعلی، روی همان داده‌های واقعی؛ اطلاعات اضافه فقط در جدول‌های جانبی mk_*.
   مدل: کانال ← کمپین ← تبلیغ ← لید ← مشتری (اولین خرید) ← فروش.  فرمول‌ها فقط در mkMetrics تعریف می‌شوند.
   - هزینه/نمایش/کلیکِ تبلیغ بازه‌ای به نسبت روزها بین دوره‌ها تقسیم می‌شود.
   - لید = لیدهای ثبت‌شده + تعداد دستی (channel_stats.leads برای کانال، manual_leads برای کمپین).
   - مشتری جدید = کسی که اولین فاکتورش در دوره است؛ فروش منتسب = فاکتورهای مشتریانی که منبعشان همان کانال/کمپین است.
   - منبع مشتری: انتساب دستی ← لیدِ تبدیل‌شده ← «شیوهٔ آشنایی» (first-touch).  ROAS = فروش منتسب ÷ هزینه. */
let MK = { ready:true, loaded:false, leads:[], interactions:[], notes:[], channelMeta:{}, adMeta:{}, campaignMeta:{}, attribution:{}, settings:{} };
const MK_STAGES = [['new','جدید'],['contacted','تماس گرفته شد'],['qualified','واجد شرایط'],['proposal','مراجعه / پیشنهاد'],['won','موفق'],['lost','ازدست‌رفته']];
const MK_QUALIFIED = new Set(['qualified','proposal','won']);
const MK_CHANNEL_GROUPS = [['paid_social','شبکه اجتماعی پولی'],['organic_social','شبکه اجتماعی ارگانیک'],['display','تبلیغات نمایشی / بنری'],['search','جست‌وجو'],['website','سایت'],['referral','ارجاع / معرفی'],['offline','حضوری / شوروم'],['event','نمایشگاه و رویداد'],['other','سایر']];
const MK_OBJECTIVES = [['awareness','آگاهی از برند'],['leads','جذب لید'],['sales','فروش'],['loyalty','وفاداری / خرید مجدد']];
const MK_DEFAULT_LOST = ['قیمت بالا','خرید از رقیب','عدم پاسخ‌گویی','نیاز نداشت','موجود نبودن کالا','سایر'];
const mkLabel = (list, k) => (list.find(x=>x[0]===k)||[])[1] || '';
const mkCanManage = () => hasPerm('marketingLab__manage') || (state.authUser && state.authUser.roleId==='admin');
const mkCanLeads = () => mkCanManage() || hasPerm('marketingLab__leads');
async function loadMkData(){
  try{
    const d = await api('mk_data');
    /* پاسخ تو در تو است؛ ستون‌های تاریخ/تلفن هر ردیف را مثل بقیهٔ API نرمال می‌کنیم */
    ['leads','campaign_meta','interactions'].forEach(k=>{ d[k] = digitsIn(d[k]||[]); });
    const byKey = (rows, k) => { const o = {}; (rows||[]).forEach(r=>{ o[String(r[k])] = r; }); return o; };
    MK.ready = d.ready!==false;
    MK.leads = (d.leads||[]).map(l=>({ id:+l.id, name:l.name||'', phone:l.phone||'', year:l.year||'', month:l.month||'', day:l.day||'',
      channelId: l.channel_id? String(l.channel_id) : '', campaignId: l.campaign_id? String(l.campaign_id) : '', adId: l.ad_id? String(l.ad_id) : '',
      productId: l.product_id? String(l.product_id) : '', ownerId: l.owner_user_id? String(l.owner_user_id) : '', stage:l.stage||'new',
      lostReason:l.lost_reason||'', customerId: l.customer_id? +l.customer_id : null, note:l.note||'',
      productIds: String(l.product_ids || l.product_id || '').split(',').filter(Boolean), kind: l.opp_kind==='repeat' ? 'repeat' : 'new' }));
    MK.interactions = (d.interactions||[]).map(x=>({ id:+x.id, oppId:+x.lead_id, kind:x.kind||'تماس', text:x.text||'', dueYear:x.due_year||'', dueMonth:x.due_month||'', dueDay:x.due_day||'',
      dueTime:x.due_time||'', done:+x.done===1, userId:x.user_id? String(x.user_id) : '', createdAt:x.created_at||'' }));
    MK.notes = (d.notes||[]).map(n=>({ id:+n.id, entityType:n.entity_type||'', entityId:+n.entity_id, text:n.text||'', userId:n.user_id? String(n.user_id) : '', createdAt:n.created_at||'' }));
    MK.channelMeta = byKey(d.channel_meta, 'channel_id');
    MK.adMeta = byKey(d.ad_meta, 'ad_id');
    MK.campaignMeta = byKey(d.campaign_meta, 'run_id');
    MK.attribution = byKey(d.attribution, 'customer_id');
    MK.settings = {}; (d.settings||[]).forEach(r=>{ try{ MK.settings[r.k] = JSON.parse(r.v); }catch(e){} });
    MK.loaded = true;
  }catch(e){ MK.loaded = true; MK.ready = false; showToast(e.message||'خطا در دریافت داده‌های بازاریابی آزمایشی'); }
}
function mkLostReasons(){ const v = MK.settings.lostReasons; return Array.isArray(v) && v.length ? v : MK_DEFAULT_LOST; }

/* ---- تاریخ: هر تاریخ شمسی ← شمارهٔ روز (برای همپوشانی بازه‌ها) ---- */
function mkDayNum(y, m, d){
  if(!y || !m) return null;
  const mi = MONTHS.indexOf(m); if(mi<0) return null;
  const [gy,gm,gd] = j2g(parseFa(y), mi+1, Math.max(1, parseFa(d)||1));
  return Math.round(Date.UTC(gy, gm-1, gd)/86400000);
}
function mkMonthSpan(y, m){ const s = mkDayNum(y, m, '۱'); return s===null ? null : [s, s + calendarMonthLength(m) - 1]; }
function mkFrac(s, e, a, b){ if(s===null || e===null) return 0; if(e<s) e = s; const o = Math.min(e,b) - Math.max(s,a) + 1; return o>0 ? o/(e-s+1) : 0; }
function mkAdSpan(ad){ const s = mkDayNum(ad.year, ad.month, ad.day); const e = ad.dayTo ? mkDayNum(ad.yearTo||ad.year, ad.monthTo||ad.month, ad.dayTo) : s; return [s, e===null? s : e]; }
/* دورهٔ انتخابی صفحه (پیش‌فرض: سال جاری) و دورهٔ قبلِ هم‌طول */
function mkPeriod(){
  if(!state.mkRangeMode){
    const t = getCurrentPersianYMD();
    state.mkRangeMode = 'year';
    state.mkDateFrom = {year:t.year, month:MONTHS[0], day:'۱'};
    state.mkDateTo = {year:t.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const f = state.mkDateFrom, t = state.mkDateTo;
  const a = f ? mkDayNum(f.year, f.month, f.day) : -1e9, b = t ? mkDayNum(t.year, t.month, t.day) : 1e9;
  const len = b - a + 1;
  return { a, b, pa: a - len, pb: a - 1, label: periodLabelOf(f, t) || 'کل دوره' };
}
const MK_ALL = [-1e9, 1e9];

/* ---- منبع مشتری و تبلیغ ---- */
function mkAdCampaign(ad){ const m = MK.adMeta[String(ad.id)]; return m && m.campaign_id ? String(m.campaign_id) : (ad.campaignId||''); }
function mkAdNums(ad){
  const m = MK.adMeta[String(ad.id)];
  if(m) return { impressions:+m.impressions||0, clicks:+m.clicks||0 };
  return { impressions: /نمایش|بازدید|ویو|view/i.test(ad.inputType||'') ? (+ad.input||0) : 0, clicks: /کلیک|click/i.test(ad.outputType||'') ? (+ad.output||0) : 0 };
}
function mkSourceMap(){
  const out = {};
  const leadByCust = {};
  MK.leads.filter(l=>l.customerId).sort((x,y)=>x.id-y.id).forEach(l=>{ if(!leadByCust[l.customerId]) leadByCust[l.customerId] = l; });
  CUSTOMERS.forEach(c=>{
    const man = MK.attribution[String(c.id)];
    if(man && (man.channel_id || man.campaign_id)) out[c.id] = { channelId: man.channel_id? String(man.channel_id) : '', campaignId: man.campaign_id? String(man.campaign_id) : '', how:'manual' };
    else if(leadByCust[c.id] && (leadByCust[c.id].campaignId || !c.channelId)) out[c.id] = { channelId: oppChannel(leadByCust[c.id]) || c.channelId || '', campaignId: leadByCust[c.id].campaignId, how:'lead' };
    else out[c.id] = { channelId: c.channelId||'', campaignId:'', how: c.channelId ? 'customer' : 'none' };
  });
  return out;
}
const MK_HOW = { manual:'دستی', lead:'از لید', customer:'شیوهٔ آشنایی', none:'نامشخص' };

/* ---- موتور شاخص‌ها: f = { channelId, campaignId } (هر دو اختیاری) ---- */
function mkMetrics(a, b, f, ctx){
  f = f || {};
  ctx = ctx || mkCtx();
  const inR = d => d!==null && d>=a && d<=b;
  const m = { cost:0, impressions:0, clicks:0, visitors:0, leadsRec:0, leadsManual:0, qualified:0, newCustomers:0, revenue:0, invoices:0, buyers:0, repeatBuyers:0 };
  MKT_ADS.forEach(ad=>{
    if(f.channelId && String(ad.channelId)!==String(f.channelId)) return;
    if(f.campaignId && mkAdCampaign(ad)!==String(f.campaignId)) return;
    const [s,e] = mkAdSpan(ad), fr = mkFrac(s, e, a, b); if(!fr) return;
    const n = mkAdNums(ad);
    m.cost += (+ad.cost||0)*fr; m.impressions += n.impressions*fr; m.clicks += n.clicks*fr;
  });
  if(!f.campaignId){
    CHANNEL_STATS.forEach(st=>{
      if(f.channelId && st.channelId!==String(f.channelId)) return;
      const sp = mkMonthSpan(st.year, st.month); if(!sp) return;
      const fr = mkFrac(sp[0], sp[1], a, b); if(!fr) return;
      m.visitors += st.visitors*fr; m.leadsManual += st.leads*fr;
    });
  } else {
    const cm = MK.campaignMeta[String(f.campaignId)];
    if(cm && +cm.manual_leads){
      const s = mkDayNum(cm.start_year, cm.start_month, cm.start_day), e = mkDayNum(cm.end_year, cm.end_month, cm.end_day);
      m.leadsManual += (s===null ? 1 : mkFrac(s, e===null? s : e, a, b)) * (+cm.manual_leads);
    }
  }
  MK.leads.forEach(l=>{
    if(l.kind==='repeat') return;
    if(f.channelId && oppChannel(l)!==String(f.channelId)) return;
    if(f.campaignId && l.campaignId!==String(f.campaignId)) return;
    if(!inR(mkDayNum(l.year, l.month, l.day))) return;
    m.leadsRec++; if(MK_QUALIFIED.has(l.stage)) m.qualified++;
  });
  const match = cid => { const s = ctx.src[cid]; if(!s) return !f.channelId && !f.campaignId;
    return (!f.channelId || s.channelId===String(f.channelId)) && (!f.campaignId || s.campaignId===String(f.campaignId)); };
  const buyersInR = new Set();
  SALES.forEach(s=>{
    const d = ctx.saleDay[s.id]; if(!inR(d) || !match(s.customerId)) return;
    m.revenue += saleTotal(s.id); m.invoices++; buyersInR.add(s.customerId);
  });
  buyersInR.forEach(cid=>{ m.buyers++; const fd = ctx.firstDay[cid]; if(inR(fd)) m.newCustomers++; if(ctx.saleCount[cid]>1 && (fd<a || ctx.saleCountIn(cid, a, b)>1)) m.repeatBuyers++; });
  m.leads = m.leadsRec + m.leadsManual;
  m.cpl = m.leads>0 ? m.cost/m.leads : null;
  m.cac = m.newCustomers>0 ? m.cost/m.newCustomers : null;
  m.roas = m.cost>0 ? m.revenue/m.cost : null;
  m.conv = m.leads>0 ? rate(m.newCustomers, m.leads) : null;
  m.ctr = m.impressions>0 ? rate(m.clicks, m.impressions) : null;
  m.cpc = m.clicks>0 ? m.cost/m.clicks : null;
  m.cpm = m.impressions>0 ? m.cost/m.impressions*1000 : null;
  m.aov = m.invoices>0 ? m.revenue/m.invoices : null;
  return m;
}
/* داده‌های پایه که در هر رندر یک بار ساخته می‌شوند */
function mkCtx(){
  const saleDay = {}, firstDay = {}, saleCount = {}, byCust = {};
  SALES.forEach(s=>{
    const d = mkDayNum(s.year, s.month, s.day); saleDay[s.id] = d;
    saleCount[s.customerId] = (saleCount[s.customerId]||0) + 1;
    (byCust[s.customerId] = byCust[s.customerId] || []).push(d);
    if(d!==null && (firstDay[s.customerId]===undefined || d<firstDay[s.customerId])) firstDay[s.customerId] = d;
  });
  return { src: mkSourceMap(), saleDay, firstDay, saleCount, saleCountIn:(cid,a,b)=>(byCust[cid]||[]).filter(d=>d!==null && d>=a && d<=b).length };
}
const mkMoney = v => v===null||v===undefined ? '—' : fmtToman(Math.round(v));
const mkInt = v => fmtNum(Math.round(v||0));
const mkRoas = v => v===null ? '—' : `${(Math.round(v*10)/10).toLocaleString('fa-IR')}×`;
const mkPct = v => v===null ? '—' : fmtPct(v);
/* تغییر نسبت به دورهٔ قبل؛ برای هزینه‌ها (CPL، CAC) کاهش سبز است */
function mkDelta(cur, prev, label, lowerBetter){
  const h = dbDelta(cur, prev, label);
  return lowerBetter ? h.replace('db-delta up', 'db-delta __d').replace('db-delta down', 'db-delta up').replace('db-delta __d', 'db-delta down') : h;
}

/* ======================= صفحه و تب‌ها ======================= */
function setMkTab(t){ state.mkTab = t; render(); }
function pageMarketingLab(){
  if(!MK.loaded){ loadMkData().then(render); }
  const tabs = [['overview','نمای کلی'],['leads','فرصت‌ها'],['notes','یادداشت‌ها'],['campaigns','کمپین‌ها'],['ads','تبلیغات'],['channels','کانال‌ها'],['attribution','منبع مشتریان'],['reports','گزارش‌ها']];
  let tab = state.mkTab; if(!tabs.find(t=>t[0]===tab)) tab = 'overview';
  const sub = { overview:mkOverviewHtml, leads:mkLeadsHtml, notes:mkNotesHtml, campaigns:mkCampaignsHtml, ads:mkAdsHtml, channels:mkChannelsHtml, attribution:mkAttributionHtml, reports:mkReportsHtml }[tab];
  return hubRender('بازاریابی (آزمایشی)', stdTabsHtml(tabs, tab, 'setMkTab'), ()=> sub() + mkLeadFormHtml() + mkInteractionFormHtml() + mkCampaignFormHtml() + mkAdFormHtml() + mkChannelFormHtml() + mkAttrFormHtml() + mkLostReasonsFormHtml());
}
function mkNotReadyHtml(){
  return MK.loaded && !MK.ready ? `<div class="tf-note" style="margin-bottom:14px">جدول‌های بازاریابی آزمایشی هنوز در دیتابیس ساخته نشده‌اند — فایل <b>add_marketing_lab.sql</b> را اجرا کنید. تا آن موقع گزارش‌ها از داده‌های فعلی نمایش داده می‌شوند ولی ثبت لید و اطلاعات جانبی ذخیره نمی‌شود.</div>` : '';
}
const mkPeriodTool = () => dateFilterDropdownHtml('mk');

/* ---- نمای کلی ---- */
function mkOverviewHtml(){
  const P = mkPeriod(), ctx = mkCtx();
  const m = mkMetrics(P.a, P.b, null, ctx), pv = mkMetrics(P.pa, P.pb, null, ctx);
  const prev = 'دورهٔ قبل';
  const tiles = [
    dbKpi('هزینهٔ تبلیغات', mkMoney(m.cost), dbDelta(m.cost, pv.cost, prev), 'هزینهٔ تبلیغ‌های بازه‌ای به نسبت روزها تقسیم شده'),
    dbKpi('لید', mkInt(m.leads), dbDelta(m.leads, pv.leads, prev), `ثبت‌شده: ${mkInt(m.leadsRec)} — دستی: ${mkInt(m.leadsManual)}`),
    dbKpi('هزینهٔ هر لید (CPL)', mkMoney(m.cpl), mkDelta(m.cpl||0, pv.cpl||0, prev, true), 'هزینه ÷ لید'),
    dbKpi('نرخ تبدیل لید', mkPct(m.conv), dbDelta(m.conv||0, pv.conv||0, prev), 'مشتری جدید ÷ لید'),
    dbKpi('مشتری جدید', mkInt(m.newCustomers), dbDelta(m.newCustomers, pv.newCustomers, prev), 'اولین فاکتورشان در این دوره است'),
    dbKpi('هزینهٔ جذب مشتری (CAC)', mkMoney(m.cac), mkDelta(m.cac||0, pv.cac||0, prev, true), 'هزینه ÷ مشتری جدید'),
    dbKpi('فروش', mkMoney(m.revenue), dbDelta(m.revenue, pv.revenue, prev), `${mkInt(m.invoices)} فاکتور — میانگین ${mkMoney(m.aov)}`),
    dbKpi('بازده تبلیغات (ROAS)', mkRoas(m.roas), m.roas===null ? '<span class="db-delta">بدون هزینهٔ ثبت‌شده</span>' : `<span class="db-delta-l">هر ۱ تومان ← ${fmtNum(Math.round(m.roas))} تومان فروش</span>`, 'فروش ÷ هزینهٔ تبلیغات'),
  ];
  const stages = [];
  if(m.visitors>0) stages.push({ label:'بازدیدکننده', value:Math.round(m.visitors) });
  stages.push({ label:'لید', value:Math.round(m.leads) });
  if(m.leadsRec>0) stages.push({ label:'واجد شرایط', value:m.qualified });
  stages.push({ label:'مشتری جدید', value:m.newCustomers });
  const funnel = stages.every(s=>!s.value) ? dbEmpty('برای این دوره بازدید، لید یا فروشی ثبت نشده') : funnelSvg(stages)
    + `<div class="mk-funnel-note">${m.leadsRec>0? '«واجد شرایط» فقط از لیدهای ثبت‌شده شمرده می‌شود — ' : ''}خرید مجدد: <b class="num">${mkInt(m.repeatBuyers)}</b> مشتری (${mkPct(m.buyers? rate(m.repeatBuyers, m.buyers) : null)} از خریداران)</div>`;
  const chRows = MKT_CHANNELS.map(ch=>({ ch, m: mkMetrics(P.a, P.b, {channelId:ch.id}, ctx) })).filter(r=>r.m.leads||r.m.revenue||r.m.cost||r.m.visitors).sort((x,y)=>y.m.revenue-x.m.revenue);
  const chTable = chRows.length ? `<table class="db-table"><thead><tr><th>کانال</th><th>لید</th><th>مشتری جدید</th><th>فروش</th><th>هزینه</th><th>ROAS</th></tr></thead><tbody>
    ${chRows.map(r=>`<tr class="db-li-row" onclick="setMkTab('channels')"><td class="db-strong">${r.ch.name}</td><td class="num">${mkInt(r.m.leads)}</td><td class="num">${mkInt(r.m.newCustomers)}</td><td class="num">${mkMoney(r.m.revenue)}</td><td class="num">${mkMoney(r.m.cost)}</td><td class="num">${mkRoas(r.m.roas)}</td></tr>`).join('')}
  </tbody></table>` : dbEmpty();
  const cpRows = campaignRunsList().map(c=>({ c, m: mkMetrics(MK_ALL[0], MK_ALL[1], {campaignId:c.id}, ctx) })).filter(r=>r.m.cost||r.m.leads||r.m.revenue).sort((x,y)=>y.m.revenue-x.m.revenue).slice(0,6);
  const cpTable = cpRows.length ? `<table class="db-table"><thead><tr><th>کمپین</th><th>هزینه</th><th>لید</th><th>فروش</th><th>ROAS</th></tr></thead><tbody>
    ${cpRows.map(r=>`<tr class="db-li-row" onclick="openMkCampaign(${r.c.id})"><td class="db-strong">${r.c.name}</td><td class="num">${mkMoney(r.m.cost)}</td><td class="num">${mkInt(r.m.leads)}</td><td class="num">${mkMoney(r.m.revenue)}</td><td class="num">${mkRoas(r.m.roas)}</td></tr>`).join('')}
  </tbody></table>` : dbEmpty('هنوز تبلیغ یا لیدی به کمپینی وصل نشده');
  return pageShell({ title:'بازاریابی (آزمایشی)', tools: mkPeriodTool(), body:`${mkNotReadyHtml()}
    <div class="db-kpis mk-kpis">${tiles.join('')}</div>
    <div class="db-grid" style="margin-top:14px">
      <div class="db-cell" style="grid-column:span 5">${dbCard(`قیف — ${P.label}`, funnel)}</div>
      <div class="db-cell" style="grid-column:span 7">${dbCard('کانال‌ها', chTable)}</div>
      <div class="db-cell" style="grid-column:span 12">${dbCard('کمپین‌ها (کل دوره)', cpTable)}</div>
      <div class="db-cell" style="grid-column:span 12">${dbCard('مقایسه با گزارش‌های نسخهٔ فعلی', mkCompareHtml(P, m))}</div>
    </div>` });
}
/* همان دوره با منطق گزارش‌های فعلی، برای اطمینان از درستی اعداد جدید */
function mkCompareHtml(P, m){
  const months = [];
  YEARS.forEach(y=>MONTHS.forEach(mo=>{ const sp = mkMonthSpan(y, mo); if(sp && sp[1]>=P.a && sp[0]<=P.b) months.push({y, mo}); }));
  const inMonths = (y, mo) => months.some(x=>x.y===y && x.mo===mo);
  const oldRevenue = PURCHASES.filter(p=>inMonths(p.year, p.month)).reduce((s,p)=>s+p.amount, 0);
  const oldCost = MKT_ADS.filter(a=>inMonths(a.year, a.month)).reduce((s,a)=>s+(+a.cost||0), 0);
  const acq = MKT_CHANNELS.filter(ch=>ch.isAcquisition).map(ch=>String(ch.id));
  const oldLeads = CHANNEL_STATS.filter(s=>acq.includes(s.channelId) && inMonths(s.year, s.month)).reduce((t,s)=>t+s.leads, 0);
  const oldCust = CUSTOMERS.filter(c=>c.acqYear && c.channelId && inMonths(c.acqYear, c.acqMonth)).length;
  const oldWon = CUSTOMERS.filter(c=>c.acqYear && c.channelId && inMonths(c.acqYear, c.acqMonth) && customerPurchases(c.id).length>0).length;
  const oldRoi = oldRevenue>0 ? Math.round(oldCost/oldRevenue*1000)/10 : null;
  const row = (label, oldV, newV, why) => `<tr><td class="db-strong">${label}</td><td class="num">${oldV}</td><td class="num">${newV}</td><td class="mk-why">${why}</td></tr>`;
  return `<table class="db-table mk-compare"><thead><tr><th>شاخص</th><th>نسخهٔ فعلی</th><th>نسخهٔ جدید</th><th>دلیل تفاوت</th></tr></thead><tbody>
    ${row('فروش', fmtToman(oldRevenue), mkMoney(m.revenue), 'نسخهٔ فعلی از جدول قدیمی customer_purchases می‌خواند؛ نسخهٔ جدید از خود فاکتورها (با تخفیف و مالیات).')}
    ${row('هزینهٔ تبلیغات', fmtToman(oldCost), mkMoney(m.cost), 'نسخهٔ فعلی کل هزینهٔ تبلیغ بازه‌ای را در ماهِ شروع حساب می‌کند؛ نسخهٔ جدید به نسبت روزها تقسیم می‌کند. ماه‌های ناقص دوره هم کامل حساب می‌شدند.')}
    ${row('لید', fmtNum(oldLeads), mkInt(m.leads), 'نسخهٔ فعلی فقط کانال‌های تیک‌خوردهٔ «جذب» را می‌شمرد؛ نسخهٔ جدید همهٔ کانال‌ها + لیدهای ثبت‌شده.')}
    ${row('مشتری', fmtNum(oldCust), mkInt(m.newCustomers), 'قیف فعلی همهٔ اشخاص ثبت‌شده با تاریخ آشنایی در دوره را «مشتری» می‌شمرد (حتی بدون خرید)؛ نسخهٔ جدید فقط کسانی که اولین خریدشان در دوره است.')}
    ${row('نرخ تبدیل', fmtPct(rate(oldWon, oldLeads)), mkPct(m.conv), 'در گزارش‌های فعلی دو تعریف متفاوت بود (مشتری ÷ لید و مشتری ÷ بازدیدکننده)؛ نسخهٔ جدید فقط مشتری جدید ÷ لید.')}
    ${row('ROI / ROAS', oldRoi===null ? '—' : fmtPct(oldRoi), mkRoas(m.roas), 'ستون «ROI» فعلی در واقع هزینه ÷ فروش است (هرچه کمتر بهتر)؛ نسخهٔ جدید ROAS = فروش ÷ هزینه (هرچه بیشتر بهتر). ROI واقعی بدون بهای تمام‌شدهٔ محصول قابل محاسبه نیست.')}
  </tbody></table>`;
}

/* ---- لیدها ---- */
/* ===== فرصت‌ها =====
   شخص (جدول اشخاص/مشتریان) + فرصت (= «این شخص الان دنبال خرید این محصول است»).
   شخص بدون خرید = لید، با خرید = مشتری (خودکار). هر فرصت: محصولات مورد علاقه، مسئول، مرحله، و سوابق (یادداشت‌ها + تعامل‌ها).
   تعامل (تماس/مراجعه/جلسه/واتس‌آپ/پیگیری) تسک نمی‌شود؛ اگر زمان‌دار و انجام‌نشده باشد، روی کارت کانبان دیده می‌شود. */
const MK_INT_KINDS = ['تماس','مراجعه','جلسه','واتس‌آپ','پیگیری'];
const MK_INT_ICON = {
  'تماس':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>',
  'مراجعه':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>',
  'جلسه':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c2.8.4 5 2.6 5 5.8"/></svg>',
  'واتس‌آپ':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1.4-4A8 8 0 1 1 8 18.6z"/><path d="M9 9.5c.5 2 2.5 4 4.5 4.5l1-1.2 2 .8"/></svg>',
  'پیگیری':'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v4h-4"/><path d="M12 8v4l2.5 2"/></svg>',
};
function toggleMkKindMenu(){ mkHarvestOpp(); state.mkKindOpen = !state.mkKindOpen; render(); }
function pickMkKind(k){ mkHarvestOpp(); state.mkIntKind = k; state.mkKindOpen = false; render(); }
const oppPerson = o => o && o.customerId ? CUSTOMERS.find(c=>c.id===o.customerId) : null;
const oppName = o => { const p = oppPerson(o); return p ? p.name : (o.name||'—'); };
const oppChannel = o => { const p = oppPerson(o); return p ? (p.channelId||'') : (o.channelId||''); };
const oppProducts = o => (o.productIds||[]).map(id=>(PRODUCTS.find(p=>String(p.id)===String(id))||{}).name).filter(Boolean);
const oppIsOpen = o => o.stage!=='won' && o.stage!=='lost';
function personHasSale(cid){ return SALES.some(s=>s.customerId===cid); }
/* تعامل زمان‌دارِ بعدی (انجام‌نشده) یک فرصت */
function oppNextInteraction(o){
  return MK.interactions.filter(x=>x.oppId===o.id && !x.done && x.dueYear)
    .sort((a,b)=>(mkDayNum(a.dueYear,a.dueMonth,a.dueDay)-mkDayNum(b.dueYear,b.dueMonth,b.dueDay)) || String(a.dueTime).localeCompare(String(b.dueTime)))[0] || null;
}
function intDueLabel(x){ return x.dueYear ? `${fmtDateShort(x.dueDay,x.dueMonth,x.dueYear)}${x.dueTime? ' ساعت '+faDigits(x.dueTime) : ''}` : ''; }
function intOverdue(x){ const t = getCurrentPersianYMD(); return !x.done && x.dueYear && mkDayNum(x.dueYear,x.dueMonth,x.dueDay) < mkDayNum(t.year,t.month,t.day); }
function isReferralChannel(id){
  if(!id) return false;
  const meta = MK.channelMeta[String(id)];
  if(meta && meta.grp==='referral') return true;
  const ch = MKT_CHANNELS.find(c=>String(c.id)===String(id));
  return !!(ch && /ارجاع|معرف|معرفی/.test(ch.name));
}

function setMkLeadView(v){ state.mkLeadView = v; render(); }
function setMkOppStatus(v){ state.mkOppStatus = v; render(); }
function mkStageBadge(st){
  const cls = st==='won' ? 'green' : st==='lost' ? 'red' : st==='new' ? 'gray' : 'amber';
  return `<span class="status ${cls}"><span class="dot"></span>${mkLabel(MK_STAGES, st)}</span>`;
}
function mkLeadsHtml(){
  const P = mkPeriod();
  const inPeriod = l => { const d = mkDayNum(l.year, l.month, l.day); return d===null || (d>=P.a && d<=P.b); };
  const view = state.mkLeadView==='board' ? 'board' : 'list';
  const status = state.mkOppStatus || 'open';
  const chName = id => id ? mktChannelName(id) : '—';
  let list = MK.leads.filter(inPeriod);
  if(view==='list' && status!=='all') list = list.filter(o=> status==='open' ? oppIsOpen(o) : o.stage===status);
  const cols = [
    { id:'name', label:'شخص', align:'right', strong:true, keepDigits:true, sort:oppName, filter:true, text:oppName, cell:o=> o.customerId ? customerLinkHtml(o.customerId, oppName(o)) : oppName(o) },
    { id:'phone', label:'تلفن', text:o=>(oppPerson(o)||{}).phone||'', cell:o=>{ const ph = (oppPerson(o)||{}).phone; return ph? faDigits(ph) : '—'; } },
    { id:'date', label:'تاریخ', sort:o=>mkDayNum(o.year,o.month,o.day)||0, cell:o=>o.year? fmtDateShort(o.day,o.month,o.year) : '—' },
    { id:'channel', label:'شیوهٔ آشنایی', filter:true, text:o=>chName(oppChannel(o)), cell:o=>chName(oppChannel(o)) },
    { id:'products', label:'محصول مورد علاقه', keepDigits:true, filter:true, text:o=>oppProducts(o).join('، '), cell:o=>oppProducts(o).join('، ')||'—' },
    { id:'owner', label:'مسئول', filter:true, text:o=>(userById(o.ownerId)||{}).fullName||'', cell:o=>(userById(o.ownerId)||{}).fullName||'—' },
    { id:'kind', label:'نوع', text:o=>o.kind==='repeat'?'خرید مجدد':'جدید', cell:o=>o.kind==='repeat'? 'خرید مجدد' : 'جدید' },
    { id:'next', label:'تعامل بعدی', cell:o=>{ const x = oppNextInteraction(o); return x ? `<span class="${intOverdue(x)?'opp-late':''}">${x.kind} · ${intDueLabel(x)}</span>` : '—'; } },
    { id:'stage', label:'مرحله', sort:o=>MK_STAGES.findIndex(s=>s[0]===o.stage), filter:true, text:o=>mkLabel(MK_STAGES, o.stage), cell:o=>mkStageBadge(o.stage) },
  ];
  const statusTabs = view==='list' ? viewToggleHtml(status, `setMkOppStatus('%V%')`, [['open','باز'],['won','موفق'],['lost','ازدست‌رفته'],['all','همه']]).replace('dt-views','') : '';
  const body = view==='board' ? mkLeadBoardHtml(list.filter(oppIsOpen)) : dentikTable('mkLeads', { cols, list, emptyText:'فرصتی در این دوره نیست', rowClick: o=>`openMkLead(${o.id})` });
  return pageShell({ title:'فرصت‌ها', tools:`${mkPeriodTool()}${viewToggleHtml(view, `setMkLeadView('%V%')`)}${statusTabs}${view==='list'? dtSearchBoxHtml('mkLeads', cols) : ''}
      ${mkCanManage()? `<button class="icon-only-btn" title="دلایل ازدست‌رفتن" onclick="openMkLostReasons()">${ICO.settings}</button>` : ''}
      ${mkCanLeads()? `<button class="btn" onclick="openMkLead()">+ فرصت جدید</button>` : ''}`,
    body:`${mkNotReadyHtml()}${body}` });
}
/* کانبان: فقط فرصت‌های باز و مرحله‌های در جریان؛ «موفق/ازدست‌رفته» ناحیهٔ رها کردن هنگام کشیدن */
const MK_OPEN_STAGES = MK_STAGES.filter(s=>s[0]!=='won' && s[0]!=='lost');
function mkLeadBoardHtml(list){
  const can = mkCanLeads();
  const endZones = can ? `<div class="kb-endzones">
      <div class="kb-zone won" ondragover="mkColOver(event)" ondragleave="this.classList.remove('dnd-over')" ondrop="mkColDrop(event,'won')">✓ موفق</div>
      <div class="kb-zone lost" ondragover="mkColOver(event)" ondragleave="this.classList.remove('dnd-over')" ondrop="mkColDrop(event,'lost')">✕ ازدست‌رفته</div>
    </div>` : '';
  return endZones + `<div class="mk-board" style="grid-template-columns:repeat(${MK_OPEN_STAGES.length},minmax(150px,1fr))">${MK_OPEN_STAGES.map(([st, label])=>{
    const items = list.filter(l=>l.stage===st);
    return `<div class="mk-col" ${can? `ondragover="mkColOver(event)" ondragleave="this.classList.remove('dnd-over')" ondrop="mkColDrop(event,'${st}')"` : ''}><div class="mk-col-h"><span>${label}</span><span class="num mk-col-n">${fmtNum(items.length)}</span></div>
      ${items.map(o=>{ const nx = oppNextInteraction(o), prods = oppProducts(o);
        return `<div class="mk-card" ${can? `draggable="true" ondragstart="mkCardDrag(event,${o.id})" ondragend="dndEnd()"` : ''} onclick="openMkLead(${o.id})">
          <div class="mk-card-t">${oppName(o)}</div>
          ${prods.length? `<div class="mk-card-s">${prods.join('، ')}</div>` : ''}
          ${nx? `<div class="opp-next ${intOverdue(nx)?'late':''}" onclick="event.stopPropagation();openMkInteraction(${nx.id})">⏰ ${nx.kind} · ${intDueLabel(nx)}</div>` : ''}
        </div>`; }).join('') || '<div class="mk-col-empty">—</div>'}
    </div>`; }).join('')}</div>`;
}
function mkLeadBody(l){ return { id:l.id, name:oppName(l), year:l.year, month:l.month, day:l.day, campaignId:l.campaignId, adId:l.adId, ownerId:l.ownerId, stage:l.stage, lostReason:l.lostReason, customerId:l.customerId, productIds:l.productIds||[], oppKind:l.kind||'new' }; }
/* کشیدن کارت: ستون دیگر = تغییر مرحله؛ «موفق» = فرم فروش همان شخص؛ «ازدست‌رفته» = پرسیدن دلیل */
let MK_DRAG_LEAD = null;
function mkCardDrag(e, id){ MK_DRAG_LEAD = id; document.body.classList.add('kb-dragging'); e.dataTransfer.effectAllowed = 'move'; try{ e.dataTransfer.setData('text/plain', String(id)); }catch(_){} const c = e.currentTarget; setTimeout(()=>c.classList.add('dnd-drag'), 0); }
function mkColOver(e){ if(MK_DRAG_LEAD===null) return; e.preventDefault(); e.currentTarget.classList.add('dnd-over'); }
async function mkColDrop(e, stage){
  e.preventDefault(); e.currentTarget.classList.remove('dnd-over'); document.body.classList.remove('kb-dragging');
  const id = MK_DRAG_LEAD; MK_DRAG_LEAD = null; if(id===null) return;
  const l = MK.leads.find(x=>x.id===id); if(!l || l.stage===stage) return;
  let lostReason = l.lostReason;
  if(stage==='lost'){
    const reasons = mkLostReasons();
    const pick = prompt(`دلیل ازدست‌رفتن «${oppName(l)}»:\n${reasons.map((r,i)=>`${faDigits(i+1)}. ${r}`).join('\n')}\n\nشماره یا متن دلیل را بنویسید:`, '');
    if(pick===null) return;
    const n = parseFa(pick); lostReason = (n && reasons[n-1]) || pick.trim();
  }
  const prev = l.stage; l.stage = stage; render();
  try{
    await api('mk_leads_save', {method:'POST', body:{ ...mkLeadBody(l), stage, lostReason }}); await loadMkData(); render();
    if(stage==='won' && l.customerId){ await Promise.all([loadProducts(), loadSales()]); openSaleModal(l.customerId); showToast('فرصت موفق شد — فاکتور را ثبت کنید'); }
  }catch(err){ l.stage = prev; render(); alert(err.message||'خطا در ذخیره'); }
}

/* ---- فرم فرصت ---- */
function openMkLead(id){ state.mkLeadForm = id ? String(id) : 'new'; state.mkComposer = state.mkComposer || 'note'; state.mkOppProducts = null; sfForgetInputs('closeMkLead'); render(); }
function closeMkLead(){ state.mkLeadForm = null; state.mkOppProducts = null; render(); }
function mkSelectHtml(id, options, cur, empty, attrs){
  return `<select id="${id}" ${attrs||''}><option value="">${empty||'—'}</option>${options.map(([v,l])=>`<option value="${v}" ${String(cur||'')===String(v)?'selected':''}>${l}</option>`).join('')}</select>`;
}
/* انتخاب چندتایی محصول با جست‌وجو (چیپ‌ها) */
function prodChipsHtml(ids){
  const chips = ids.map(id=>{ const p = PRODUCTS.find(x=>String(x.id)===String(id)); return p ? `<span class="pc-chip">${p.name}<button type="button" onclick="prodChipRemove('${id}')">×</button></span>` : ''; }).join('');
  return `<div class="pc-box" onclick="document.getElementById('pc-input').focus()">${chips}
    <input id="pc-input" class="pc-input" data-no-value-restore autocomplete="off" placeholder="${ids.length? '' : 'نام محصول را تایپ کنید…'}" oninput="prodChipsSearch(this)" onfocus="prodChipsSearch(this)" onkeydown="if(event.key==='Enter'){event.preventDefault();const b=document.querySelector('#pc-list .st-item');if(b)b.click();}"/>
    <div class="st-list" id="pc-list" style="display:none"></div></div>`;
}
function prodChipsSearch(el){
  const q = el.value.trim().toLowerCase(), sel = state.mkOppProducts||[];
  const items = PRODUCTS.filter(p=>!sel.includes(String(p.id)) && (!q || p.name.toLowerCase().includes(q) || (p.category||'').toLowerCase().includes(q)));
  const list = document.getElementById('pc-list');
  list.innerHTML = items.map(p=>`<button type="button" class="st-item" onmousedown="event.preventDefault()" onclick="prodChipAdd('${p.id}')"><span>${p.name}</span><i>${p.category||''}</i></button>`).join('') || '<div class="st-head">محصولی پیدا نشد</div>';
  list.style.display = 'block';
}
function mkHarvestOpp(){ /* مقدارهای فرم قبل از رندرِ داخلی */
  const keep = {}; ['mko-first','mko-last','mko-owner','mko-text','mko-kind','mko-channel','cc-opp-id','cc-oppref-id'].forEach(id=>{ const el = document.getElementById(id); if(el) keep[id] = el.value; });
  state.mkOppKeep = keep;
}
function prodChipAdd(id){ mkHarvestOpp(); state.mkOppProducts = [...(state.mkOppProducts||[]), String(id)]; render(); setTimeout(()=>{ const el = document.getElementById('pc-input'); if(el){ el.focus(); } }, 0); }
function prodChipRemove(id){ mkHarvestOpp(); state.mkOppProducts = (state.mkOppProducts||[]).filter(x=>x!==String(id)); SF_DIRTY['closeMkLead'] = true; render(); }
function setMkComposer(v){ mkHarvestOpp(); state.mkComposer = v; render(); }
function mkOppRefToggle(sel){ const r = document.getElementById('mko-ref-row'); if(r) r.style.display = isReferralChannel(sel.value) ? '' : 'none'; }
function mkLeadFormHtml(){
  if(!state.mkLeadForm) return '';
  const isEdit = state.mkLeadForm!=='new';
  const o = isEdit ? MK.leads.find(x=>String(x.id)===state.mkLeadForm) : null;
  if(isEdit && !o){ state.mkLeadForm = null; return ''; }
  if(!state.mkOppProducts) state.mkOppProducts = o ? (o.productIds||[]).map(String) : [];
  const keep = state.mkOppKeep || {}; state.mkOppKeep = null;
  const ro = !mkCanLeads();
  const person = o ? oppPerson(o) : null;
  const ownerDefault = keep['mko-owner']!==undefined ? keep['mko-owner'] : (o ? o.ownerId : (state.authUser? String(state.authUser.id) : ''));
  const q = x => String(x||'').replace(/"/g,'&quot;');
  const personBlock = isEdit
    ? `<div class="opp-line">
        ${person? `<a class="cust-link opp-person" title="پروفایل و ویرایش شخص" onclick="event.stopPropagation();openCustomerProfile(${person.id})">${person.name}</a>` : `<b class="opp-person">${oppName(o)}</b>`}
        ${[person && person.phone ? `<span class="num">${faDigits(person.phone)}</span>` : '', oppChannel(o) ? `<span>${mktChannelName(oppChannel(o))}</span>` : '', o.kind==='repeat' ? '<span>خرید مجدد</span>' : ''].filter(Boolean).map(x=>`<i>·</i>${x}`).join('')}
        <span class="opp-stage">${mkStageBadge(o.stage)}</span>
      </div>`
    : `<div class="field"><label>شخص موجود</label>${customerComboHtml('opp', keep['cc-opp-id']||'')}<div class="de-hint" style="margin-top:4px">اگر شخص جدید است، خالی بگذارید و مشخصاتش را پایین وارد کنید.</div></div>
      <div id="mko-newperson">
        <div class="sf-row"><div class="field"><label>نام</label><input id="mko-first" value="${q(keep['mko-first'])}"/></div><div class="field"><label>نام خانوادگی</label><input id="mko-last" value="${q(keep['mko-last'])}"/></div></div>
        <div class="sf-row"><div class="field"><label>تلفن</label>${latinNumInputHtml('mko-phone', '', 'tel', 'مثلاً: 09121234567')}</div>
          <div class="field"><label>شیوهٔ آشنایی</label>${mkSelectHtml('mko-channel', MKT_CHANNELS.map(c=>[c.id, c.name]), keep['mko-channel']||'', null, 'onchange="mkOppRefToggle(this)"')}</div></div>
        <div class="field" id="mko-ref-row" style="${isReferralChannel(keep['mko-channel'])? '' : 'display:none'}"><label>معرف</label>${customerComboHtml('oppref', keep['cc-oppref-id']||'')}</div>
      </div>`;
  const timeline = isEdit ? mkOppTimelineHtml(o, keep, ro) : '';
  return stdFormHtml({ recordId: o? o.id : null, entity:'فرصت', isEdit, name: o? oppName(o) : '', formKey:'mkLead', width:600, readOnly:ro, stayOpen:true,
    onSave: ro? null : 'saveMkLead()', onClose:'closeMkLead', onDelete: isEdit && !ro ? `deleteMkLead(${o.id})` : null, body:`
    ${personBlock}
    <div class="field"><label>محصول مورد علاقه</label>${prodChipsHtml(state.mkOppProducts)}</div>
    <div class="field"><label>مسئول پیگیری</label>${mkSelectHtml('mko-owner', APP_USERS.map(u=>[u.id, u.fullName]), ownerDefault)}</div>
    ${timeline}` });
}
/* سوابق فرصت: کادر ثبت (یادداشت | تعامل) + فهرست به ترتیب زمان */
function mkOppTimelineHtml(o, keep, ro){
  const mode = state.mkComposer==='int' ? 'int' : 'note';
  const ts = x => x.createdAt || '';
  const events = [
    ...MK.notes.filter(n=>n.entityType==='opportunity' && n.entityId===o.id).map(n=>({ t:ts(n), kind:'note', n })),
    ...MK.interactions.filter(x=>x.oppId===o.id).map(x=>({ t:ts(x), kind:'int', x })),
  ].sort((a,b)=> String(b.t).localeCompare(String(a.t)) || ((b.n||b.x).id - (a.n||a.x).id));
  const when = t => { if(!t) return ''; const f = isoToFaDateTime(t); return `${f.date}${f.time? ' '+f.time : ''}`; };
  const who = id => (userById(String(id))||{}).fullName || '';
  const rows = events.map(e=> e.kind==='note'
    ? `<div class="tl-row"><span class="tl-ico">✎</span><div class="tl-body"><div class="tl-text">${String(e.n.text).replace(/</g,'&lt;')}</div><div class="tl-meta">یادداشت · ${who(e.n.userId)} · <span class="num">${when(e.t)}</span></div></div>
        ${ro? '' : `<button type="button" class="tl-del" title="حذف" onclick="deleteMkNote(${e.n.id})">×</button>`}</div>`
    : `<div class="tl-row tl-int ${e.x.done?'done':''}" onclick="openMkInteraction(${e.x.id})">
        <span class="tl-check ${e.x.done?'on':''}" title="${e.x.done?'انجام شده':'انجام شد'}" onclick="event.stopPropagation();toggleMkInteractionDone(${e.x.id})">${e.x.done? ICO.checkmark : ''}</span>
        <div class="tl-body"><div class="tl-text"><span class="tl-kind-ico">${MK_INT_ICON[e.x.kind]||''}</span><b>${e.x.kind}</b>${e.x.text? ' — '+String(e.x.text).replace(/</g,'&lt;') : ''}</div>
          <div class="tl-meta">${e.x.dueYear? `<span class="${intOverdue(e.x)?'opp-late':''}">⏰ ${intDueLabel(e.x)}</span> · ` : ''}${who(e.x.userId)} · <span class="num">${when(e.t)}</span></div></div></div>`).join('');
  const created = `<div class="tl-row tl-start"><span class="tl-ico">●</span><div class="tl-body"><div class="tl-text">فرصت ثبت شد${oppChannel(o)? ' — '+mktChannelName(oppChannel(o)) : ''}</div><div class="tl-meta num">${o.year? fmtDateShort(o.day,o.month,o.year) : ''}</div></div></div>`;
  return `<div class="field" data-print="سوابق"><label>سوابق</label>
    ${ro? '' : `<div class="tl-composer">
      <div class="tl-bar">
        <div class="inv-mode tl-mode"><button type="button" class="${mode==='note'?'on':''}" onclick="setMkComposer('note')">یادداشت</button><button type="button" class="${mode==='int'?'on':''}" onclick="setMkComposer('int')">تعامل</button></div>
        ${mode==='int'? (()=>{ const k = state.mkIntKind || 'تماس'; return `<input type="hidden" id="mko-kind" value="${k}"/>
          <div class="tl-kind"><button type="button" class="tl-kind-btn" onclick="toggleMkKindMenu()">${MK_INT_ICON[k]}<span>${k}</span><b>▾</b></button>
            ${state.mkKindOpen? `<div class="tl-kind-menu">${MK_INT_KINDS.map(x=>`<button type="button" class="${x===k?'on':''}" onclick="pickMkKind('${x}')">${MK_INT_ICON[x]}<span>${x}</span></button>`).join('')}</div>` : ''}</div>
          <div class="tl-due">${calendarPopupHtml('mkodue', getCurrentPersianYMD().year, getCurrentPersianYMD().month, '', true)}</div>`; })() : ''}
      </div>
      <div class="tl-send"><textarea id="mko-text" placeholder="${mode==='note'? 'یادداشت…' : 'شرح تعامل (اختیاری)…'}">${String(keep['mko-text']||'').replace(/</g,'&lt;')}</textarea>
        <button type="button" class="btn small" onclick="mkTimelineAdd(${o.id})">ثبت</button></div>
    </div>`}
    <div class="tl-list">${rows}${created}</div></div>`;
}
async function mkTimelineAdd(oppId){
  const text = (document.getElementById('mko-text')||{}).value || '';
  const mode = state.mkComposer==='int' ? 'int' : 'note';
  try{
    if(mode==='note'){
      if(!text.trim()){ alert('متن یادداشت را بنویسید.'); return; }
      await api('notes_save', {method:'POST', body:{ entityType:'opportunity', entityId:oppId, text:text.trim() }});
    } else {
      const day = (document.getElementById('cal-date-day-mkodue')||{}).value || '';
      await api('mk_interactions_save', {method:'POST', body:{ oppId, kind:(document.getElementById('mko-kind')||{}).value||'تماس', text:text.trim(),
        dueYear: day? document.getElementById('cal-date-year-mkodue').value : '', dueMonth: day? document.getElementById('cal-date-month-mkodue').value : '', dueDay: day,
        dueTime: day? readCalendarPopupTime('mkodue') : '', done: !day }});
      delete state['mkodueCalPick']; delete state['cf_mkodueTime'];
    }
    mkHarvestOpp(); if(state.mkOppKeep) state.mkOppKeep['mko-text'] = '';
    const t = document.getElementById('mko-text'); if(t) t.value = '';
    await loadMkData(); render();
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteMkNote(id){
  if(!confirm('این یادداشت حذف شود؟')) return;
  try{ mkHarvestOpp(); await api('notes_delete', {method:'POST', body:{id}}); await loadMkData(); render(); }catch(e){ alert(e.message||'خطا در حذف'); }
}
async function toggleMkInteractionDone(id){
  const x = MK.interactions.find(i=>i.id===id); if(!x) return;
  try{ mkHarvestOpp(); await api('mk_interactions_save', {method:'POST', body:{ ...mkIntBody(x), done:!x.done }}); await loadMkData(); render(); }catch(e){ alert(e.message||'خطا'); }
}
function mkIntBody(x){ return { id:x.id, oppId:x.oppId, kind:x.kind, text:x.text, dueYear:x.dueYear, dueMonth:x.dueMonth, dueDay:x.dueDay, dueTime:x.dueTime, done:!!x.done }; }
async function saveMkLead(){
  const isEdit = state.mkLeadForm!=='new';
  const o = isEdit ? MK.leads.find(x=>String(x.id)===state.mkLeadForm) : null;
  const v = id => (document.getElementById(id)||{}).value || '';
  const productIds = (state.mkOppProducts||[]).slice();
  try{
    if(isEdit){
      await api('mk_leads_save', {method:'POST', body:{ ...mkLeadBody(o), productIds, ownerId:v('mko-owner') }});
      await loadMkData(); showToast('فرصت ذخیره شد'); closeMkLead(); return true;
    }
    let cid = +v('cc-opp-id') || null;
    if(!cid){
      const first = v('mko-first').trim(), last = v('mko-last').trim();
      if(!first && !last){ alert('شخص موجود را انتخاب کنید یا نام شخص جدید را بنویسید.'); return; }
      const name = (first+' '+last).trim(), phone = readLatinNum('mko-phone');
      const dup = CUSTOMERS.find(c=>(phone && toLatinDigits(c.phone)===phone) || (c.name||'').trim()===name);
      if(dup && confirm(`«${dup.name}» از قبل ثبت شده — فرصت برای همین شخص ثبت شود؟`)) cid = dup.id;
      else if(dup){ return; }
      else {
        const t = getCurrentPersianYMD(), channelId = v('mko-channel');
        const res = await saveCustomerApi({ name, phone, city:'', address:'', birthYear:'', birthMonth:'', birthDay:'', acqYear:t.year, acqMonth:t.month, acqDay:parseFa(t.day),
          channelId, occupation:'', nationalId:'', note:'', referrerId: isReferralChannel(channelId) ? v('cc-oppref-id') : '' });
        cid = res && res.id; await loadCustomers();
      }
    }
    const person = CUSTOMERS.find(c=>c.id===cid) || {};
    const t = getCurrentPersianYMD();
    const res = await api('mk_leads_save', {method:'POST', body:{ name:person.name||'', customerId:cid, productIds, ownerId:v('mko-owner'), stage:'new',
      oppKind: personHasSale(cid) ? 'repeat' : 'new', year:t.year, month:t.month, day:t.day }});
    await loadMkData(); showToast('فرصت ثبت شد');
    if(res && res.id){ state.mkLeadForm = String(res.id); state.mkOppProducts = null; sfForgetInputs('closeMkLead'); render(); }
    return true;
  }catch(e){ alert(e.message||'خطا در ثبت فرصت'); }
}
async function deleteMkLead(id){
  if(!confirm('این فرصت و سوابقش حذف شود؟')) return;
  try{ await api('mk_leads_delete', {method:'POST', body:{id}}); await loadMkData(); closeMkLead(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* ---- فرم یک تعامل (از کارت کانبان یا سوابق) ---- */
function openMkInteraction(id){ state.mkIntForm = id; const x = MK.interactions.find(i=>i.id===id); delete state['mkintdueCalPick']; delete state['mkintdueCalCleared']; state['cf_mkintdueTime'] = x ? (x.dueTime||'') : ''; render(); }
function closeMkInteraction(){ state.mkIntForm = null; render(); }
function mkInteractionFormHtml(){
  if(!state.mkIntForm) return '';
  const x = MK.interactions.find(i=>i.id===state.mkIntForm);
  if(!x){ state.mkIntForm = null; return ''; }
  const o = MK.leads.find(l=>l.id===x.oppId);
  const ro = !mkCanLeads();
  const t = getCurrentPersianYMD();
  return stdFormHtml({ entity:'تعامل', isEdit:true, name: `${x.kind}${o? ' — '+oppName(o) : ''}`, width:440, z:1300, readOnly:ro, noPrint:true,
    onSave: ro? null : 'saveMkInteraction()', onClose:'closeMkInteraction', onDelete: ro? null : `deleteMkInteraction(${x.id})`,
    links: o? `<button type="button" class="sf-ico" title="باز کردن فرصت" onclick="stdFormClose('closeMkInteraction').then(()=>openMkLead(${o.id}))">${ICO.form}</button>` : '', body:`
    <div class="sf-row"><div class="field"><label>نوع</label>${mkSelectHtml('mki-kind', MK_INT_KINDS.map(k=>[k,k]), x.kind).replace('<option value="">—</option>','')}</div>
      <div class="field"><label>زمان</label>${calendarPopupHtml('mkintdue', x.dueYear||t.year, x.dueMonth||t.month, x.dueDay||'', true)}</div></div>
    <div class="field"><label>شرح</label><textarea id="mki-text">${String(x.text||'').replace(/</g,'&lt;')}</textarea></div>
    <label class="ts-row"><input type="checkbox" id="mki-done" ${x.done?'checked':''}/> انجام شده</label>` });
}
async function saveMkInteraction(){
  const x = MK.interactions.find(i=>i.id===state.mkIntForm); if(!x) return true;
  const v = id => (document.getElementById(id)||{}).value || '';
  const day = v('cal-date-day-mkintdue');
  try{
    await api('mk_interactions_save', {method:'POST', body:{ ...mkIntBody(x), kind:v('mki-kind'), text:v('mki-text'),
      dueYear: day? v('cal-date-year-mkintdue') : '', dueMonth: day? v('cal-date-month-mkintdue') : '', dueDay: day, dueTime: day? readCalendarPopupTime('mkintdue') : '',
      done: !!(document.getElementById('mki-done')||{}).checked }});
    await loadMkData(); closeMkInteraction(); return true;
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteMkInteraction(id){
  if(!confirm('این تعامل حذف شود؟')) return;
  try{ await api('mk_interactions_delete', {method:'POST', body:{id}}); await loadMkData(); closeMkInteraction(); }catch(e){ alert(e.message||'خطا در حذف'); }
}
/* ---- بانک یادداشت‌ها ---- */
function mkNotesHtml(){
  const target = n => { if(n.entityType==='opportunity'){ const o = MK.leads.find(l=>l.id===n.entityId); return o ? `فرصت — ${oppName(o)}` : 'فرصت (حذف‌شده)'; }
    if(n.entityType==='person'){ const c = CUSTOMERS.find(x=>x.id===n.entityId); return c ? c.name : 'شخص'; } return n.entityType; };
  const cols = [
    { id:'text', label:'یادداشت', align:'right', ellipsis:true, filter:true, text:n=>n.text, cell:n=>String(n.text).replace(/</g,'&lt;') },
    { id:'target', label:'مربوط به', keepDigits:true, filter:true, text:target, cell:target },
    { id:'user', label:'نویسنده', filter:true, text:n=>(userById(String(n.userId))||{}).fullName||'', cell:n=>(userById(String(n.userId))||{}).fullName||'—' },
    { id:'date', label:'تاریخ', sort:n=>n.createdAt||'', cell:n=>{ const f = isoToFaDateTime(n.createdAt); return `${f.date}${f.time? ' · '+f.time : ''}`; } },
  ];
  const list = MK.notes.slice().sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)) || b.id-a.id);
  return pageShell({ title:'یادداشت‌ها', tools: dtSearchBoxHtml('mkNotes', cols), body:`${mkNotReadyHtml()}
    ${dentikTable('mkNotes', { cols, list, emptyText:'یادداشتی ثبت نشده', rowClick:n=> n.entityType==='opportunity' ? `openMkLead(${n.entityId})` : (n.entityType==='person' ? `openCustomerProfile(${n.entityId})` : '') })}` });
}
function openMkLostReasons(){ state.mkLostForm = true; render(); }
function closeMkLostReasons(){ state.mkLostForm = false; render(); }
function mkLostReasonsFormHtml(){
  if(!state.mkLostForm) return '';
  return stdFormHtml({ entity:'دلایل ازدست‌رفتن لید', isEdit:true, name:'', width:420, noPrint:true, saveLabel:'ذخیره', onSave:'saveMkLostReasons()', onClose:'closeMkLostReasons', body:`
    <div class="field"><label>هر دلیل در یک خط</label><textarea id="mk-lost-list" style="min-height:180px">${mkLostReasons().join('\n')}</textarea></div>` });
}
async function saveMkLostReasons(){
  const list = (document.getElementById('mk-lost-list').value||'').split('\n').map(s=>s.trim()).filter(Boolean);
  try{ await api('mk_settings_save', {method:'POST', body:{ key:'lostReasons', value:list }}); await loadMkData(); closeMkLostReasons(); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}

/* ---- کمپین‌ها (نتایج کلِ عمر کمپین) ---- */
function mkCampaignsHtml(){
  const ctx = mkCtx();
  const rows = campaignRunsList().map(c=>{ const meta = MK.campaignMeta[String(c.id)] || {}; return { ...c, meta, m: mkMetrics(MK_ALL[0], MK_ALL[1], {campaignId:c.id}, ctx) }; })
    .sort((x,y)=>y.log.id-x.log.id);
  const period = r => r.meta.start_year ? `${fmtDateShort(r.meta.start_day, r.meta.start_month, r.meta.start_year)}${r.meta.end_year? ' تا '+fmtDateShort(r.meta.end_day, r.meta.end_month, r.meta.end_year) : ''}` : '—';
  const cols = [
    { id:'name', label:'کمپین', align:'right', strong:true, keepDigits:true, sort:r=>r.name, filter:true, text:r=>r.name, cell:r=>r.name },
    { id:'status', label:'وضعیت', cell:r=>statusBadge3(r.data.status) },
    { id:'objective', label:'هدف', filter:true, text:r=>mkLabel(MK_OBJECTIVES, r.meta.objective), cell:r=>mkLabel(MK_OBJECTIVES, r.meta.objective)||'—' },
    { id:'period', label:'بازه', cell:period },
    { id:'budget', label:'بودجه', sort:r=>+r.meta.budget||0, cell:r=>+r.meta.budget? fmtNum(r.meta.budget) : '—' },
    { id:'cost', label:'هزینه', sort:r=>r.m.cost, cell:r=>fmtNum(Math.round(r.m.cost)) },
    { id:'used', label:'مصرف بودجه', sort:r=>+r.meta.budget? r.m.cost/r.meta.budget : 0, cell:r=>+r.meta.budget? mkPct(rate(r.m.cost, +r.meta.budget)) : '—' },
    { id:'leads', label:'لید', sort:r=>r.m.leads, cell:r=>mkInt(r.m.leads) },
    { id:'cust', label:'مشتری جدید', sort:r=>r.m.newCustomers, cell:r=>mkInt(r.m.newCustomers) },
    { id:'revenue', label:'فروش', sort:r=>r.m.revenue, cell:r=>fmtNum(Math.round(r.m.revenue)) },
    { id:'cpl', label:'CPL', sort:r=>r.m.cpl||0, cell:r=>r.m.cpl===null? '—' : fmtNum(Math.round(r.m.cpl)) },
    { id:'cac', label:'CAC', sort:r=>r.m.cac||0, cell:r=>r.m.cac===null? '—' : fmtNum(Math.round(r.m.cac)) },
    { id:'roas', label:'ROAS', sort:r=>r.m.roas||0, cell:r=>mkRoas(r.m.roas) },
  ];
  return pageShell({ title:'کمپین‌ها', tools:`${dtSearchBoxHtml('mkCampaigns', cols)}${hasPerm('campaigns')? `<button class="btn" onclick="startProcessRunNew('campaigns')">+ کمپین جدید</button>` : ''}`,
    body:`${mkNotReadyHtml()}<div class="tf-note" style="margin-bottom:12px">هر کمپین همان اجرای فرایند «برگزاری کمپین» است؛ اینجا هدف، بودجه و نتایجش اضافه شده. مبلغ‌ها به تومان؛ نتایج از ابتدای کمپین تا امروز.</div>
    ${dentikTable('mkCampaigns', { cols, list:rows, emptyText:'کمپینی ثبت نشده', rowClick:r=>`openMkCampaign(${r.id})` })}` });
}
function openMkCampaign(id){ state.mkCampaignForm = String(id); render(); }
function closeMkCampaign(){ state.mkCampaignForm = null; render(); }
function mkCampaignFormHtml(){
  if(!state.mkCampaignForm) return '';
  const c = campaignRunsList().find(x=>String(x.id)===state.mkCampaignForm);
  if(!c){ state.mkCampaignForm = null; return ''; }
  const meta = MK.campaignMeta[String(c.id)] || {};
  const m = mkMetrics(MK_ALL[0], MK_ALL[1], {campaignId:c.id});
  const ro = !mkCanManage();
  const chIds = String(meta.channel_ids||'').split(',').filter(Boolean), prIds = String(meta.product_ids||'').split(',').filter(Boolean);
  const checks = (name, list, sel) => `<div class="mk-checks">${list.map(([v,l])=>`<label><input type="checkbox" name="${name}" value="${v}" ${sel.includes(String(v))?'checked':''} ${ro?'disabled':''}/> ${l}</label>`).join('') || '<span style="color:var(--ink-faint)">—</span>'}</div>`;
  const money = (id, v) => `<input id="${id}" type="text" inputmode="numeric" value="${+v? fmtNum(v) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/>`;
  const today = getCurrentPersianYMD();
  const tgtL = +meta.target_leads, tgtR = +meta.target_revenue;
  return stdFormHtml({ entity:'کمپین', isEdit:true, name:c.name, width:620, readOnly:ro, onSave: ro? null : 'saveMkCampaign()', onClose:'closeMkCampaign',
    links:`<button type="button" class="sf-ico" title="فرم اجرای فرایند کمپین" onclick="stdFormClose('closeMkCampaign').then(()=>openActivityRunLog(${c.id}))">${ICO.activity}</button>`, body:`
    <div class="mk-results" data-print="نتایج">
      <div><span>هزینه</span><b class="num">${fmtNum(Math.round(m.cost))}</b>${+meta.budget? `<i>${mkPct(rate(m.cost, +meta.budget))} از بودجه</i>` : ''}</div>
      <div><span>لید</span><b class="num">${mkInt(m.leads)}</b>${tgtL? `<i>هدف: ${fmtNum(tgtL)}</i>` : ''}</div>
      <div><span>مشتری جدید</span><b class="num">${mkInt(m.newCustomers)}</b><i>${statusBadge3(c.data.status)}</i></div>
      <div><span>فروش</span><b class="num">${fmtNum(Math.round(m.revenue))}</b>${tgtR? `<i>${mkPct(rate(m.revenue, tgtR))} از هدف</i>` : ''}</div>
      <div><span>CPL</span><b class="num">${m.cpl===null?'—':fmtNum(Math.round(m.cpl))}</b></div>
      <div><span>ROAS</span><b class="num">${mkRoas(m.roas)}</b></div>
    </div>
    <div class="sf-row"><div class="field"><label>هدف کمپین</label>${mkSelectHtml('mkc-objective', MK_OBJECTIVES, meta.objective, null, ro?'disabled':'')}</div>
      <div class="field"><label>مسئول</label>${mkSelectHtml('mkc-owner', APP_USERS.map(u=>[u.id, u.fullName]), meta.owner_user_id, null, ro?'disabled':'')}</div></div>
    <div class="sf-row"><div class="field"><label>شروع</label>${calendarPopupHtml('mkcstart', meta.start_year||today.year, meta.start_month||today.month, meta.start_day||'')}</div>
      <div class="field"><label>پایان</label>${calendarPopupHtml('mkcend', meta.end_year||today.year, meta.end_month||today.month, meta.end_day||'')}</div></div>
    <div class="sf-row"><div class="field"><label>بودجه (تومان)</label>${money('mkc-budget', meta.budget)}</div>
      <div class="field"><label>بخش مشتری هدف</label>${mkSelectHtml('mkc-segment', CUSTOMER_SEGMENTS.map(s=>[s.id, s.name]), meta.segment_id, null, ro?'disabled':'')}</div></div>
    <div class="sf-row"><div class="field"><label>هدف تعداد لید</label><input id="mkc-tleads" inputmode="numeric" value="${tgtL? fmtNum(tgtL) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
      <div class="field"><label>هدف فروش (تومان)</label>${money('mkc-trevenue', tgtR)}</div></div>
    <div class="field"><label>لیدهای ثبت‌نشده (تعداد دستی)</label><input id="mkc-mleads" inputmode="numeric" value="${+meta.manual_leads? fmtNum(meta.manual_leads) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
    <div class="field"><label>کانال‌ها</label>${checks('mkc-ch', MKT_CHANNELS.map(x=>[x.id, x.name]), chIds)}</div>
    <div class="field"><label>محصولات</label>${checks('mkc-pr', PRODUCTS.map(x=>[x.id, x.name]), prIds)}</div>` });
}
async function saveMkCampaign(){
  const id = state.mkCampaignForm; if(!id) return true;
  const v = x => (document.getElementById(x)||{}).value || '';
  const checked = name => [...document.querySelectorAll(`input[name="${name}"]:checked`)].map(x=>x.value);
  const sd = v('cal-date-day-mkcstart'), ed = v('cal-date-day-mkcend');
  const body = { runId:id, objective:v('mkc-objective'), ownerId:v('mkc-owner'),
    startYear: sd? v('cal-date-year-mkcstart') : '', startMonth: sd? v('cal-date-month-mkcstart') : '', startDay: sd,
    endYear: ed? v('cal-date-year-mkcend') : '', endMonth: ed? v('cal-date-month-mkcend') : '', endDay: ed,
    budget:parseFa(v('mkc-budget')), segmentId:v('mkc-segment'), targetLeads:parseFa(v('mkc-tleads')), targetRevenue:parseFa(v('mkc-trevenue')),
    manualLeads:parseFa(v('mkc-mleads')), channelIds:checked('mkc-ch'), productIds:checked('mkc-pr') };
  try{ await api('mk_campaign_meta_save', {method:'POST', body}); await loadMkData(); closeMkCampaign(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیرهٔ کمپین'); }
}

/* ---- تبلیغات ---- */
function mkAdsHtml(){
  const P = mkPeriod();
  const ctx = mkCtx();
  const list = MKT_ADS.filter(ad=>{ const [s,e] = mkAdSpan(ad); return s===null || mkFrac(s, e, P.a, P.b)>0; }).map(ad=>{
    const n = mkAdNums(ad), leads = MK.leads.filter(l=>l.adId===String(ad.id)).length, cost = +ad.cost||0;
    return { ad, n, leads, cost, campaignId: mkAdCampaign(ad) };
  });
  const dateStr = r => r.ad.dayTo ? `${fmtDateShort(r.ad.day,r.ad.month,r.ad.year)} تا ${fmtDateShort(r.ad.dayTo,r.ad.monthTo||r.ad.month,r.ad.yearTo||r.ad.year)}` : fmtDateShort(r.ad.day,r.ad.month,r.ad.year);
  const cols = [
    { id:'date', label:'تاریخ', sort:r=>mkAdSpan(r.ad)[0]||0, cell:dateStr },
    { id:'title', label:'عنوان', align:'right', strong:true, keepDigits:true, sort:r=>r.ad.title, filter:true, text:r=>r.ad.title||'', cell:r=>r.ad.title||'—' },
    { id:'channel', label:'کانال', filter:true, text:r=>mktChannelName(r.ad.channelId), cell:r=>mktChannelName(r.ad.channelId) },
    { id:'campaign', label:'کمپین', keepDigits:true, filter:true, text:r=>campaignName(r.campaignId), cell:r=>campaignName(r.campaignId)||'—' },
    { id:'type', label:'روش', filter:true, text:r=>r.ad.type||'', cell:r=>r.ad.type||'—' },
    { id:'cost', label:'هزینه', sort:r=>r.cost, cell:r=>fmtNum(r.cost), total:l=>fmtNum(l.reduce((s,r)=>s+r.cost,0)) },
    { id:'imp', label:'نمایش', sort:r=>r.n.impressions, cell:r=>r.n.impressions? fmtNum(r.n.impressions) : '—' },
    { id:'clicks', label:'کلیک', sort:r=>r.n.clicks, cell:r=>r.n.clicks? fmtNum(r.n.clicks) : '—' },
    { id:'ctr', label:'CTR', cell:r=>r.n.impressions? fmtPct(rate(r.n.clicks, r.n.impressions)) : '—' },
    { id:'cpc', label:'CPC', cell:r=>r.n.clicks? fmtNum(Math.round(r.cost/r.n.clicks)) : '—' },
    { id:'cpm', label:'CPM', cell:r=>r.n.impressions? fmtNum(Math.round(r.cost/r.n.impressions*1000)) : '—' },
    { id:'leads', label:'لید', sort:r=>r.leads, cell:r=>fmtNum(r.leads) },
    { id:'cpl', label:'CPL', cell:r=>r.leads? fmtNum(Math.round(r.cost/r.leads)) : '—' },
  ];
  return pageShell({ title:'تبلیغات', tools:`${mkPeriodTool()}${dtSearchBoxHtml('mkAds', cols)}${mkCanManage()? `<button class="btn" onclick="openMkAd()">+ تبلیغ جدید</button>` : ''}`,
    body:`${mkNotReadyHtml()}<div class="tf-note" style="margin-bottom:12px">همان تبلیغ‌های بخش فعلی؛ کمپین و معیارهای ثابت (نمایش، کلیک) اینجا اضافه می‌شوند. ستون «لید» از لیدهای ثبت‌شده با همین تبلیغ شمرده می‌شود.</div>
    ${dentikTable('mkAds', { cols, list, totals:true, emptyText:'تبلیغی در این دوره ثبت نشده', rowClick:r=>`openMkAd(${r.ad.id})` })}` });
}
function openMkAd(id){
  state.mkAdForm = id ? String(id) : 'new';
  state.mkAdFormRangeMode = null; state.mkAdFormRangePickStart = null; state.mkAdFormDateMenuOpen = false;
  const ad = id ? MKT_ADS.find(x=>x.id===id) : null;
  state.mkAdFormDateFrom = ad && ad.year ? {year:ad.year, month:ad.month, day:ad.day} : null;
  state.mkAdFormDateTo = ad && ad.year ? (ad.dayTo ? {year:ad.yearTo||ad.year, month:ad.monthTo||ad.month, day:ad.dayTo} : {year:ad.year, month:ad.month, day:ad.day}) : null;
  if(state.mkAdFormDateFrom) state.mkAdFormRangeMode = 'custom';
  render();
}
function closeMkAd(){ state.mkAdForm = null; render(); }
function mkAdFormHtml(){
  if(!state.mkAdForm) return '';
  const isEdit = state.mkAdForm!=='new';
  const ad = isEdit ? MKT_ADS.find(x=>String(x.id)===state.mkAdForm) : null;
  if(isEdit && !ad){ state.mkAdForm = null; return ''; }
  const n = ad ? mkAdNums(ad) : {impressions:0, clicks:0};
  const ro = !mkCanManage();
  const num = (id, v) => `<input id="${id}" type="text" inputmode="numeric" value="${v? fmtNum(v) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" ${ro?'disabled':''}/>`;
  return stdFormHtml({ recordId: ad? ad.id : null, entity:'تبلیغ', isEdit, name: ad? ad.title : '', width:560, readOnly:ro, onSave: ro? null : 'saveMkAd()', onClose:'closeMkAd', body:`
    <div class="field"><label>تاریخ (تک‌روز یا بازه)</label>${dateFilterDropdownHtml('mkAdForm', { label: state.mkAdFormDateFrom? null : 'انتخاب تاریخ', labelHasValue:false })}</div>
    <div class="field"><label>عنوان</label><input id="mka-title" value="${(ad? ad.title||'' : nextSeqTitle('تبلیغات', MKT_ADS.map(x=>x.title))).replace(/"/g,'&quot;')}" ${ro?'disabled':''}/></div>
    <div class="sf-row"><div class="field"><label>کانال</label>${mkSelectHtml('mka-channel', MKT_CHANNELS.map(c=>[c.id, c.name]), ad? ad.channelId : '', null, ro?'disabled':'')}</div>
      <div class="field"><label>کمپین</label>${mkSelectHtml('mka-campaign', campaignRunsList().map(c=>[c.id, c.name]), ad? mkAdCampaign(ad) : '', 'بدون کمپین', ro?'disabled':'')}</div></div>
    <div class="sf-row"><div class="field"><label>روش تبلیغ</label>${mkSelectHtml('mka-type', AD_TYPES_LIST.map(t=>[t.name, t.name]), ad? ad.type : '', null, ro?'disabled':'')}</div>
      <div class="field"><label>هزینه (تومان)</label>${num('mka-cost', ad? ad.cost : 0)}</div></div>
    <div class="sf-row"><div class="field"><label>نمایش (Impressions)</label>${num('mka-imp', n.impressions)}</div>
      <div class="field"><label>کلیک / بازدید</label>${num('mka-clicks', n.clicks)}</div></div>
    <div class="field"><label>توضیحات</label><textarea id="mka-note" ${ro?'disabled':''}>${ad? String(ad.note||'').replace(/</g,'&lt;') : ''}</textarea></div>` });
}
async function saveMkAd(){
  const isEdit = state.mkAdForm!=='new';
  const ad = isEdit ? MKT_ADS.find(x=>String(x.id)===state.mkAdForm) : null;
  const v = x => (document.getElementById(x)||{}).value || '';
  let from = state.mkAdFormDateFrom, to = state.mkAdFormDateTo;
  if(!from){ alert('تاریخ تبلیغ را انتخاب کنید.'); return; }
  if(!v('mka-channel')){ alert('کانال را انتخاب کنید.'); return; }
  const single = !to || (to.year===from.year && to.month===from.month && parseFa(to.day)===parseFa(from.day));
  const imp = parseFa(v('mka-imp')), clicks = parseFa(v('mka-clicks'));
  /* فیلدهای قدیمی ورودی/خروجی دست نمی‌خورند؛ برای تبلیغ جدید با نمایش/کلیک پر می‌شوند تا نسخهٔ فعلی هم نشانشان دهد */
  const body = { year:from.year, month:from.month, day:parseFa(from.day), yearTo: single? '' : to.year, monthTo: single? '' : to.month, dayTo: single? '' : parseFa(to.day),
    title:v('mka-title'), channelId:v('mka-channel'), campaignId: ad ? (ad.campaignId||'') : '', type:v('mka-type'), cost:parseFa(v('mka-cost')), note:v('mka-note'),
    input: ad ? (ad.input===null||ad.input===undefined ? '' : ad.input) : (imp||''), inputType: ad ? ad.inputType : (imp? 'نمایش' : ''),
    output: ad ? ad.output : clicks, outputType: ad ? ad.outputType : (clicks? 'کلیک' : '') };
  if(isEdit) body.id = ad.id;
  try{
    const res = await saveMktAdApi(body);
    const adId = isEdit ? ad.id : (res && res.id);
    if(adId && MK.ready) await api('mk_ad_meta_save', {method:'POST', body:{ adId, campaignId:v('mka-campaign'), impressions:imp, clicks }});
    await Promise.all([loadMktAds(), loadMkData()]);
    showToast(isEdit? 'تبلیغ ذخیره شد' : 'تبلیغ ثبت شد'); closeMkAd(); return true;
  }catch(e){ alert(e.message||'خطا در ذخیرهٔ تبلیغ'); }
}

/* ---- کانال‌ها ---- */
function mkChannelsHtml(){
  const P = mkPeriod(), ctx = mkCtx();
  const list = MKT_CHANNELS.map(ch=>{ const meta = MK.channelMeta[String(ch.id)] || {}; return { ch, meta, m: mkMetrics(P.a, P.b, {channelId:ch.id}, ctx) }; });
  const cols = [
    { id:'name', label:'کانال', align:'right', strong:true, keepDigits:true, sort:r=>r.ch.name, filter:true, text:r=>r.ch.name, cell:r=>r.ch.name },
    { id:'grp', label:'گروه', filter:true, text:r=>mkLabel(MK_CHANNEL_GROUPS, r.meta.grp), cell:r=>mkLabel(MK_CHANNEL_GROUPS, r.meta.grp)||'<span style="color:var(--ink-faint)">تعیین نشده</span>' },
    { id:'paid', label:'نوع', filter:true, text:r=>+r.meta.is_paid? 'پولی' : 'ارگانیک', cell:r=>r.meta.grp===undefined && r.meta.is_paid===undefined ? '—' : (+r.meta.is_paid? 'پولی' : 'ارگانیک') },
    { id:'visitors', label:'بازدیدکننده', sort:r=>r.m.visitors, cell:r=>mkInt(r.m.visitors) },
    { id:'leads', label:'لید', sort:r=>r.m.leads, cell:r=>`${mkInt(r.m.leads)}${r.m.leadsManual? `<span class="mk-sub"> (دستی ${mkInt(r.m.leadsManual)})</span>` : ''}` },
    { id:'cust', label:'مشتری جدید', sort:r=>r.m.newCustomers, cell:r=>mkInt(r.m.newCustomers) },
    { id:'revenue', label:'فروش منتسب', sort:r=>r.m.revenue, cell:r=>fmtNum(Math.round(r.m.revenue)), total:l=>fmtNum(Math.round(l.reduce((s,r)=>s+r.m.revenue,0))) },
    { id:'cost', label:'هزینه', sort:r=>r.m.cost, cell:r=>fmtNum(Math.round(r.m.cost)), total:l=>fmtNum(Math.round(l.reduce((s,r)=>s+r.m.cost,0))) },
    { id:'cpl', label:'CPL', cell:r=>r.m.cpl===null? '—' : fmtNum(Math.round(r.m.cpl)) },
    { id:'cac', label:'CAC', cell:r=>r.m.cac===null? '—' : fmtNum(Math.round(r.m.cac)) },
    { id:'roas', label:'ROAS', sort:r=>r.m.roas||0, cell:r=>mkRoas(r.m.roas) },
  ];
  return pageShell({ title:'کانال‌ها', tools:`${mkPeriodTool()}${dtSearchBoxHtml('mkChannels', cols)}`,
    body:`${mkNotReadyHtml()}<div class="tf-note" style="margin-bottom:12px">روی هر کانال بزنید تا گروه و نوعش را تعیین کنید و بازدیدکننده و لیدهای ثبت‌نشدهٔ هر ماه را وارد کنید. افزودن یا تغییر نام کانال از تنظیمات › کانال‌ها.</div>
    ${dentikTable('mkChannels', { cols, list, totals:true, emptyText:'کانالی تعریف نشده', rowClick:r=>`openMkChannel(${r.ch.id})` })}` });
}
function openMkChannel(id){ state.mkChannelForm = id; state.mkChannelYear = state.mkChannelYear || getCurrentPersianYMD().year; render(); }
function closeMkChannel(){ state.mkChannelForm = null; render(); }
function setMkChannelYear(y){ state.mkChannelYear = y; render(); }
function mkChannelFormHtml(){
  if(!state.mkChannelForm) return '';
  const ch = MKT_CHANNELS.find(x=>x.id===state.mkChannelForm);
  if(!ch){ state.mkChannelForm = null; return ''; }
  const meta = MK.channelMeta[String(ch.id)] || {};
  const ro = !mkCanManage();
  const y = state.mkChannelYear;
  const cell = (m, field) => { const s = channelStatFor(ch.id, y, m); return `<input class="dt-cell-num" type="text" inputmode="numeric" placeholder="۰" value="${s[field]? fmtNum(s[field]) : ''}" ${ro?'disabled':''}
      oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="saveMkChannelStat(${ch.id},'${m}','${field}',this.value)"/>`; };
  return stdFormHtml({ entity:'کانال', isEdit:true, name:ch.name, width:560, readOnly:ro, onSave: ro? null : 'saveMkChannel()', onClose:'closeMkChannel', body:`
    <div class="sf-row"><div class="field"><label>گروه کانال</label>${mkSelectHtml('mkch-grp', MK_CHANNEL_GROUPS, meta.grp, null, ro?'disabled':'')}</div>
      <div class="field"><label>نوع</label><select id="mkch-paid" ${ro?'disabled':''}><option value="0" ${+meta.is_paid?'':'selected'}>ارگانیک</option><option value="1" ${+meta.is_paid?'selected':''}>پولی</option></select></div></div>
    <div class="field" data-print="آمار ماهانه"><label style="display:flex;align-items:center;justify-content:space-between">آمار ماهانه ${pgSelectHtml('mkChYear', YEARS.map(x=>[x,x]), y, "setMkChannelYear('%V%')")}</label>
      <div class="xlsx-wrap"><table class="xlsx mk-stat"><thead><tr><th>ماه</th><th>بازدیدکننده</th><th>لید ثبت‌نشده (دستی)</th><th>لید ثبت‌شده</th></tr></thead><tbody>
      ${MONTHS.map(m=>{ const sp = mkMonthSpan(y, m); const rec = sp ? MK.leads.filter(l=>l.kind!=='repeat' && oppChannel(l)===String(ch.id) && (d=>d!==null && d>=sp[0] && d<=sp[1])(mkDayNum(l.year,l.month,l.day))).length : 0;
        return `<tr><td style="font-weight:700">${m}</td><td>${cell(m,'visitors')}</td><td>${cell(m,'leads')}</td><td class="num">${fmtNum(rec)}</td></tr>`; }).join('')}
      </tbody></table></div>
      <div class="de-hint">آمار ماهانه همان آمار تب «کانال‌ها»ی نسخهٔ فعلی است و با تغییر هر خانه ذخیره می‌شود.</div></div>` });
}
async function saveMkChannelStat(channelId, month, field, val){
  const y = state.mkChannelYear, s = channelStatFor(channelId, y, month);
  const body = { channelId, year:y, month, visitors:s.visitors||0, leads:s.leads||0 }; body[field] = parseFa(val);
  try{ await saveChannelStatApi(body); await loadChannelStats(); showToast('ذخیره شد'); }
  catch(e){ showToast(e.message||'خطا در ذخیره'); }
}
async function saveMkChannel(){
  const id = state.mkChannelForm; if(!id) return true;
  try{ await api('mk_channel_meta_save', {method:'POST', body:{ channelId:id, grp:(document.getElementById('mkch-grp')||{}).value||'', isPaid:(document.getElementById('mkch-paid')||{}).value==='1' }}); await loadMkData(); closeMkChannel(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}

/* ---- منبع مشتریان (انتساب) ---- */
function mkAttributionHtml(){
  const ctx = mkCtx();
  const list = CUSTOMERS.map(c=>({ c, src: ctx.src[c.id] || {how:'none'}, first: ctx.firstDay[c.id], total: SALES.filter(s=>s.customerId===c.id).reduce((t,s)=>t+saleTotal(s.id),0) }));
  const firstSale = r => { const ss = SALES.filter(s=>s.customerId===r.c.id && ctx.saleDay[s.id]===r.first)[0]; return ss ? fmtDateShort(ss.day, ss.month, ss.year) : '—'; };
  const cols = [
    { id:'name', label:'مشتری', align:'right', strong:true, keepDigits:true, sort:r=>r.c.name, filter:true, text:r=>r.c.name, cell:r=>customerLinkHtml(r.c.id, r.c.name) },
    { id:'first', label:'اولین خرید', sort:r=>r.first||0, cell:firstSale },
    { id:'channel', label:'کانال منبع', filter:true, text:r=>r.src.channelId? mktChannelName(r.src.channelId) : '', cell:r=>r.src.channelId? mktChannelName(r.src.channelId) : '—' },
    { id:'campaign', label:'کمپین منبع', keepDigits:true, filter:true, text:r=>campaignName(r.src.campaignId), cell:r=>campaignName(r.src.campaignId)||'—' },
    { id:'how', label:'تعیین‌شده از', filter:true, text:r=>MK_HOW[r.src.how], cell:r=>`<span class="${r.src.how==='manual'?'db-strong':''}">${MK_HOW[r.src.how]}</span>` },
    { id:'total', label:'مجموع خرید', sort:r=>r.total, cell:r=>r.total? fmtNum(r.total) : '—' },
  ];
  return pageShell({ title:'منبع مشتریان', tools:dtSearchBoxHtml('mkAttribution', cols),
    body:`${mkNotReadyHtml()}<div class="tf-note" style="margin-bottom:12px">فروش هر مشتری به منبع او نسبت داده می‌شود: اگر دستی تعیین شده باشد همان، وگرنه کانال و کمپینِ لیدی که به مشتری تبدیل شد، وگرنه «شیوهٔ آشنایی» مشتری. روی هر ردیف بزنید تا منبع را دستی تعیین کنید.</div>
    ${dentikTable('mkAttribution', { cols, list, emptyText:'مشتری‌ای ثبت نشده', rowClick:r=>`openMkAttr(${r.c.id})` })}` });
}
function openMkAttr(id){ state.mkAttrForm = id; render(); }
function closeMkAttr(){ state.mkAttrForm = null; render(); }
function mkAttrFormHtml(){
  if(!state.mkAttrForm) return '';
  const c = CUSTOMERS.find(x=>x.id===state.mkAttrForm);
  if(!c){ state.mkAttrForm = null; return ''; }
  const man = MK.attribution[String(c.id)] || {};
  const auto = mkSourceMap()[c.id] || {};
  const ro = !mkCanManage();
  return stdFormHtml({ entity:'منبع مشتری', isEdit:true, name:c.name, width:460, readOnly:ro, onSave: ro? null : 'saveMkAttr()', onClose:'closeMkAttr', body:`
    <div class="tf-note">${auto.how==='manual' ? 'منبع این مشتری دستی تعیین شده است. برای برگشت به حالت خودکار هر دو فیلد را خالی کنید.' : `منبع خودکار: <b>${auto.channelId? mktChannelName(auto.channelId) : 'نامشخص'}</b>${auto.campaignId? ' / '+campaignName(auto.campaignId) : ''} (${MK_HOW[auto.how||'none']})`}</div>
    <div class="field"><label>کانال منبع</label>${mkSelectHtml('mkat-channel', MKT_CHANNELS.map(x=>[x.id, x.name]), man.channel_id, 'خودکار', ro?'disabled':'')}</div>
    <div class="field"><label>کمپین منبع</label>${mkSelectHtml('mkat-campaign', campaignRunsList().map(x=>[x.id, x.name]), man.campaign_id, 'خودکار', ro?'disabled':'')}</div>` });
}
async function saveMkAttr(){
  const id = state.mkAttrForm; if(!id) return true;
  try{ await api('mk_attribution_save', {method:'POST', body:{ customerId:id, channelId:(document.getElementById('mkat-channel')||{}).value||'', campaignId:(document.getElementById('mkat-campaign')||{}).value||'' }}); await loadMkData(); closeMkAttr(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}

/* ---- گزارش‌ها: روند ماهانه + گروه‌های کانال ---- */
function mkReportsHtml(){
  const y = state.mkReportYear || getCurrentPersianYMD().year;
  const ctx = mkCtx();
  const months = MONTHS.map(mo=>{ const sp = mkMonthSpan(y, mo); return { mo, m: sp ? mkMetrics(sp[0], sp[1], null, ctx) : mkMetrics(1, 0, null, ctx) }; });
  const ys = mkMonthSpan(y, MONTHS[0]), ye = mkMonthSpan(y, MONTHS[11]);
  const tot = ys && ye ? mkMetrics(ys[0], ye[1], null, ctx) : null;
  const tr = (label, m, bold) => `<tr${bold?' style="font-weight:800"':''}><td style="font-weight:700">${label}</td><td class="num">${fmtNum(Math.round(m.cost))}</td><td class="num">${mkInt(m.leads)}</td><td class="num">${m.cpl===null?'—':fmtNum(Math.round(m.cpl))}</td>
    <td class="num">${mkInt(m.newCustomers)}</td><td class="num">${mkPct(m.conv)}</td><td class="num">${m.cac===null?'—':fmtNum(Math.round(m.cac))}</td><td class="num">${fmtNum(Math.round(m.revenue))}</td><td class="num">${mkRoas(m.roas)}</td></tr>`;
  const head = `<thead><tr><th>__</th><th>هزینه</th><th>لید</th><th>CPL</th><th>مشتری جدید</th><th>نرخ تبدیل</th><th>CAC</th><th>فروش</th><th>ROAS</th></tr></thead>`;
  const groups = MK_CHANNEL_GROUPS.concat([['', 'تعیین‌نشده']]).map(([g, label])=>{
    const chs = MKT_CHANNELS.filter(ch=>((MK.channelMeta[String(ch.id)]||{}).grp||'')===g);
    if(!chs.length || !tot) return '';
    const ms = chs.map(ch=>mkMetrics(ys[0], ye[1], {channelId:ch.id}, ctx));
    const sum = k => ms.reduce((s,x)=>s+(x[k]||0), 0);
    const m = { cost:sum('cost'), leads:sum('leads'), newCustomers:sum('newCustomers'), revenue:sum('revenue') };
    m.cpl = m.leads? m.cost/m.leads : null; m.cac = m.newCustomers? m.cost/m.newCustomers : null; m.roas = m.cost? m.revenue/m.cost : null; m.conv = m.leads? rate(m.newCustomers, m.leads) : null;
    return tr(`${label} <span class="mk-sub">(${chs.map(c=>c.name).join('، ')})</span>`, m);
  }).join('');
  return pageShell({ title:'گزارش‌ها', tools: pgSelectHtml('mkRepYear', YEARS.map(x=>[x,x]), y, "state.mkReportYear='%V%';render()"), body:`${mkNotReadyHtml()}
    <div class="card card-pad"><div class="settings-h" style="margin-bottom:12px">روند ماهانه — ${y}</div>
      <div class="xlsx-wrap"><table class="xlsx white-table clean-table compact">${head.replace('__','ماه')}<tbody>${months.map(x=>tr(x.mo, x.m)).join('')}</tbody>${tot? `<tfoot>${tr('جمع سال', tot, true)}</tfoot>` : ''}</table></div>
      <div class="de-hint">مبلغ‌ها به تومان. «فروش» = همهٔ فاکتورهای ماه؛ «مشتری جدید» = اولین خرید در همان ماه.</div></div>
    <div class="card card-pad" style="margin-top:16px"><div class="settings-h" style="margin-bottom:12px">بر اساس گروه کانال — ${y}</div>
      <div class="xlsx-wrap"><table class="xlsx white-table clean-table compact">${head.replace('__','گروه کانال')}<tbody>${groups || '<tr><td colspan="9" style="color:var(--ink-faint)">کانالی تعریف نشده</td></tr>'}</tbody></table></div>
      <div class="de-hint">فروش منتسب بر اساس منبع مشتری. گروه هر کانال را از تب «کانال‌ها» تعیین کنید.</div></div>` });
}

/* ======================= منوها (تنظیمات › منوها) =======================
   منوی اصلی و تب‌های هر بخش قابل تنظیم است (برای همهٔ کاربران): ترتیب، نام، پنهان‌کردن، و افزودن فرم‌های ثبت به منو.
   ذخیره در table_settings با کلید menu:main → { items:[{id:'p:page'|'f:form', label, hidden}], tabs:{ setter:[{id, label, hidden}] } }.
   دسترسی‌ها همچنان معتبرند: موردی که کاربر دسترسی‌اش را ندارد در منوی او نمی‌آید. */
const MENU_KEY = 'menu:main';
/* فرم‌هایی که می‌شود به منو اضافه کرد (باز کردن فرم ثبتِ رکورد جدید) */
const MENU_FORMS = {
  sale:     { label:'ثبت فروش', ok:()=>hasPerm('sales'), load:()=>Promise.all([loadCustomers(), loadProducts(), loadSales(), loadUsersAndRoles()]), open:()=>openSaleModal() },
  customer: { label:'ثبت مشتری', ok:()=>hasPerm('persons'), load:()=>loadMktChannels(), open:()=>openCustomerModal() },
  product:  { label:'ثبت محصول', ok:()=>hasPerm('products'), load:()=>Promise.all([loadProducts(), loadProductCategories()]), open:()=>openProductModal() },
  task:     { label:'ثبت تسک', ok:()=>hasAnyPerm(['meetingActionsAdmin','myMeetingActions']), load:()=>loadUsersAndRoles(), open:()=>openMeetingActionModal() },
  meeting:  { label:'ثبت جلسه', ok:()=>hasPerm('meetings'), load:()=>loadUsersAndRoles(), open:()=>openMeetingModal() },
  ad:       { label:'ثبت تبلیغ', ok:()=>hasPerm('ads'), load:()=>Promise.all([loadMktChannels(), loadAdTypes(), loadMktAds()]), open:()=>openMktAdModal() },
  purchase: { label:'ثبت فاکتور خرید', ok:()=>invCan('record'), load:()=>Promise.all([loadInvData(), loadCustomers(), loadProducts(), hasPerm('finance') ? loadFinData() : null]), open:()=>openInvPurchase('new') },
  finPayment: { label:'ثبت پرداخت', ok:()=>finCan('record'), load:()=>Promise.all([loadFinData(), loadCustomers(), loadSales()]), open:()=>openFinTxn('new','payment') },
  finReceipt: { label:'ثبت دریافت', ok:()=>finCan('record'), load:()=>Promise.all([loadFinData(), loadCustomers(), loadSales()]), open:()=>openFinTxn('new','receipt') },
  feedback: { label:'ثبت پیشنهاد بهبود', ok:()=>true, load:()=>Promise.resolve(), open:()=>openFeedbackModal() },
};
/* تب‌های هر بخش (برای تنظیم ترتیب/نام/پنهان‌بودن) */
const MENU_HUB_TABS = [
  { page:'activities', setter:'setActMainTab', tabs:[['activities','فعالیت‌ها'],['protocols','پروتکل‌ها'],['forms','فرم‌ها'],['checklists','چک‌لیست‌ها']] },
  { page:'brandingSegmentation', setter:'setBrandSegTab', tabs:[['segments','بخش‌بندی مشتریان'],['branding','برندبوک']] },
  { page:'marketingHub', setter:'setMarketingHubTab', tabs:[['salesFunnel','قیف فروش'],['ads','تبلیغات'],['campaigns','کمپین‌ها'],['channels','کانال‌ها'],['reports','گزارش‌ها']] },
  { page:'marketingLab', setter:'setMkTab', tabs:[['overview','نمای کلی'],['leads','فرصت‌ها'],['notes','یادداشت‌ها'],['campaigns','کمپین‌ها'],['ads','تبلیغات'],['channels','کانال‌ها'],['attribution','منبع مشتریان'],['reports','گزارش‌ها']] },
  { page:'purchasing', setter:'setInvTab', tabs:[['purchases','خریدها'],['stock','موجودی کالا'],['adjust','اصلاحیه‌ها'],['profit','سود کالاها']] },
  { page:'finance', setter:'setFinTab', tabs:[['txns','دریافت و پرداخت'],['cheques','چک‌ها'],['accounts','حساب‌ها'],['budget','بودجه'],['reports','گزارش‌ها'],['settings','تنظیمات']] },
  { page:'salesHub', setter:'setSalesHubTab', tabs:[['sales','فروش‌ها'],['persons','اشخاص'],['products','محصولات']] },
  { page:'settingsHub', setter:'setSettingsHubTab', tabs:[['audit','عملکردها'],['roles','نقش‌ها'],['users','کاربرها'],['units','واحدها'],['channels','کانال‌ها'],['adTypes','روش‌های تبلیغات'],['tables','جدول‌ها'],['menus','منوها'],['calendar','تقویم‌ها'],['database','دیتابیس']] },
];
function menuCfg(){ const c = TABLE_SETTINGS[MENU_KEY]; return c && typeof c==='object' ? c : {}; }
/* فهرست کامل منو به ترتیب تنظیم‌شده؛ صفحه‌های تازه‌ای که در تنظیمات نیستند ته فهرست می‌آیند */
function menuAllItems(cfg){
  cfg = cfg || menuCfg();
  const pages = NAV_MAIN.map(([id,label,icon,check])=>({ key:'p:'+id, page:id, label, base:label, icon, ok:check, hidden:false }));
  const out = [];
  (cfg.items||[]).forEach(it=>{
    if(String(it.id).startsWith('p:')){ const p = pages.find(x=>x.key===it.id); if(p && !out.some(x=>x.key===p.key)) out.push({ ...p, label: it.label||p.label, hidden:!!it.hidden }); }
    else if(String(it.id).startsWith('f:')){ const k = it.id.slice(2), f = MENU_FORMS[k]; if(f && !out.some(x=>x.key===it.id)) out.push({ key:it.id, form:k, label: it.label||f.label, base:f.label, icon:ICO.form, ok:f.ok, hidden:!!it.hidden }); }
  });
  pages.forEach(p=>{ if(!out.some(x=>x.key===p.key)) out.push(p); });
  return out;
}
function menuVisibleItems(){ return menuAllItems().filter(x=>!x.hidden && x.ok()); }
function menuLinkHtml(x, cls){
  const inner = `${x.icon||''}<span>${x.label}</span>`;
  if(x.form) return `<a class="${cls}" href="#" onclick="event.preventDefault();openMenuForm('${x.form}')">${inner}</a>`;
  return `<a class="${cls} ${state.page===x.page?'active':''}" href="#/${x.page}" onclick="event.preventDefault();nav('${x.page}')">${inner}</a>`;
}
async function openMenuForm(k){
  const f = MENU_FORMS[k]; if(!f) return;
  state.mobileMenuOpen = false;
  try{ await f.load(); }catch(e){}
  f.open();
}
/* تب‌های یک بخش با تنظیمات منو: ترتیب، نام و پنهان‌بودن (فقط روی تب‌هایی که کاربر دسترسی‌شان را دارد) */
function menuApplyTabs(tabs, setter){
  const conf = (menuCfg().tabs||{})[setter];
  if(!Array.isArray(conf) || !conf.length) return tabs;
  const out = [];
  conf.forEach(c=>{ const t = tabs.find(x=>x[0]===c.id); if(t && !c.hidden) out.push([t[0], c.label || t[1]]); });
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
      const conf = (cfg.tabs||{})[h.setter] || [];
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
function menuReset(){ if(!confirm('منو و تب‌ها به حالت پیش‌فرض برگردند؟ (تا «ذخیره» نزنید ذخیره نمی‌شود)')) return; const saved = TABLE_SETTINGS[MENU_KEY]; TABLE_SETTINGS[MENU_KEY] = {}; state.menuDraft = null; menuDraftInit(); TABLE_SETTINGS[MENU_KEY] = saved; state.menuDraft.dirty = true; render(); }
async function menuSave(){
  menuHarvest();
  const d = state.menuDraft;
  const config = {
    items: d.items.map(x=>({ id:x.id, ...(x.label? {label:x.label} : {}), ...(x.hidden? {hidden:true} : {}) })),
    tabs: Object.fromEntries(Object.entries(d.tabs).map(([s, list])=>[s, list.map(t=>({ id:t.id, ...(t.label? {label:t.label} : {}), ...(t.hidden? {hidden:true} : {}) }))])),
  };
  try{ await api('menu_settings_save', {method:'POST', body:{ config }}); TABLE_SETTINGS[MENU_KEY] = config; d.dirty = false; showToast('منو ذخیره شد'); render(); }
  catch(e){ alert(e.message||'خطا در ذخیرهٔ منو'); }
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
      <input id="mn-lbl-${i}" class="mn-input" value="${q(it.label||it.base)}" placeholder="${q(it.base)}" oninput="state.menuDraft.dirty=true"/>
      ${hub? `<button type="button" class="btn secondary small mn-tabs-btn ${tabsOpen?'on':''}" onclick="menuToggleTabs('${hub.setter}')">تب‌ها (${fmtNum(d.tabs[hub.setter].length)})</button>` : '<span class="mn-tabs-btn"></span>'}
      <button type="button" class="icon-only-btn" title="${it.hidden?'نمایش در منو':'پنهان در منو'}" onclick="menuToggle(${i})">${eye(!it.hidden)}</button>
      ${it.isForm? `<button type="button" class="icon-only-btn" title="حذف از منو" onclick="menuRemove(${i})">${ICO.trash}</button>` : '<span style="width:30px"></span>'}
    </div>
    ${tabsOpen? `<div class="mn-tabs">${d.tabs[hub.setter].map((t,j,arr)=>`<div class="mn-row mn-sub ${t.hidden?'off':''}" ${dndRow('mnt:'+hub.setter, j)}>
        ${dndGrip('mnt:'+hub.setter, j)}
        <span class="mn-kind">تب</span>
        <input id="mn-tab-${hub.setter}-${j}" class="mn-input" value="${q(t.label||t.base)}" placeholder="${q(t.base)}" oninput="state.menuDraft.dirty=true"/>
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
      <button type="button" class="btn small" ${d.dirty?'':'disabled'} onclick="menuSave()">ذخیره</button>
    </div>
  </div>`;
}

/* ======================= جست‌وجوی سراسری ======================= */
function openGlobalSearch(){ state.globalSearchOpen = true; state.globalSearchQuery = ''; render(); setTimeout(()=>{ const el=document.getElementById('gs-input'); if(el) el.focus(); }, 60); }
function closeGlobalSearch(){ state.globalSearchOpen = false; render(); }
function setGlobalSearchQuery(v){ state.globalSearchQuery = v; render(); }
function goToGlobalResult(page, tabKey, tabVal){
  closeGlobalSearch();
  if(tabKey) state[tabKey] = tabVal;
  nav(page);
}
function globalSearchResults(){
  const q = (state.globalSearchQuery||'').trim().toLowerCase();
  if(q.length<2) return [];
  const out = [];
  if(hasAnyPerm(['persons','sales'])) CUSTOMERS.filter(c=>c.name.toLowerCase().includes(q) || String(c.phone||'').includes(q)).slice(0,5)
    .forEach(c=>out.push({type:'مشتری', label:c.name, sub:c.phone?faDigits(c.phone):'', onclick:`goToGlobalResult('salesHub','salesHubTab','persons')`}));
  if(hasPerm('meetingActionsAdmin')) MEETING_ACTIONS.filter(a=>(a.title||a.description||'').toLowerCase().includes(q)).slice(0,5)
    .forEach(a=>out.push({type:'تسک', label:a.title||a.description, sub:a.department||'', onclick:`goToGlobalResult('meetingActionsAdmin','tasksViewTab','list')`}));
  if(hasPerm('activities')) ACTIVITIES.filter(a=>!a.parentId && a.title.toLowerCase().includes(q)).slice(0,5)
    .forEach(a=>out.push({type:'فرایند', label:a.title, sub:a.department||'', onclick:`goToGlobalResult('activities')`}));
  if(hasPerm('campaigns')) campaignRunsList().filter(c=>c.name.toLowerCase().includes(q)).slice(0,5)
    .forEach(c=>out.push({type:'کمپین', label:c.name, sub:'', onclick:`goToGlobalResult('marketingHub','marketingHubTab','campaigns')`}));
  if(hasPerm('meetings')) MEETINGS.filter(m=>(m.title||'').toLowerCase().includes(q)).slice(0,5)
    .forEach(m=>out.push({type:'جلسه', label:m.title||m.department, sub:fmtDateShort(m.day,m.month,m.year), onclick:`goToGlobalResult('meetings')`}));
  return out.slice(0,18);
}
function globalSearchModalHtml(){
  if(!state.globalSearchOpen) return '';
  const results = globalSearchResults();
  const q = state.globalSearchQuery||'';
  return `<div class="modal-bg" onclick="if(event.target===this)closeGlobalSearch()">
    <div class="modal" style="width:460px;max-width:94vw;padding-top:18px">
      <label class="pg-search has-val" style="width:100%;height:42px;margin-bottom:14px">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input id="gs-input" type="text" placeholder="جست‌وجو در مشتریان، تسک‌ها، فرایندها، کمپین‌ها، جلسات…" value="${q.replace(/"/g,'&quot;')}" oninput="setGlobalSearchQuery(this.value)"/>
      </label>
      <div style="max-height:50vh;overflow-y:auto">
        ${q.trim().length<2 ? `<div style="color:var(--ink-faint);font-size:12.5px;padding:10px 2px">حداقل ۲ حرف بنویسید</div>`
          : results.length ? results.map(r=>`<button type="button" onclick="${r.onclick}" style="display:flex;align-items:center;gap:10px;width:100%;text-align:right;padding:10px 8px;border:none;background:none;border-bottom:1px solid var(--border);cursor:pointer;font-family:inherit">
              <span style="flex:none;font-size:10.5px;font-weight:700;color:var(--ink-faint);background:#F5F5F3;border-radius:6px;padding:3px 8px">${r.type}</span>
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
    <button type="button" onclick="openGlobalSearch()" style="display:flex;align-items:center;gap:9px;width:100%;border:1px solid var(--border);background:#fff;border-radius:10px;padding:9px 11px;margin-bottom:14px;font-family:inherit;font-size:12px;color:var(--ink-faint);cursor:pointer">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <span>جست‌وجو…</span>
    </button>
    ${mainItems.map(x=>menuLinkHtml(x, 'nav-item')).join('')}

    <div class="sidebar-foot" style="display:flex;align-items:center;gap:8px">
      <div style="position:relative;flex:1;min-width:0">
        <button onclick="event.stopPropagation();toggleSidebarUserMenu()" style="display:flex;align-items:center;gap:8px;width:100%;border:none;background:none;cursor:pointer;padding:6px;border-radius:8px;font-family:inherit">
          <div class="avatar">${initials(fullName||'?')}</div>
          <div style="font-size:12.5px;font-weight:700;text-align:right;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${fullName}</div>
        </button>
        ${state.sidebarUserMenuOpen ? `<div style="position:absolute;bottom:calc(100% + 6px);right:0;z-index:200;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.16);min-width:170px;overflow:hidden" onclick="event.stopPropagation()">
          <button onclick="doLogout()" style="display:block;width:100%;text-align:right;padding:11px 14px;border:none;background:none;font-family:inherit;font-size:12.5px;font-weight:600;cursor:pointer;color:#c0392b">خروج</button>
        </div>` : ''}
      </div>
      <button class="icon-only-btn" style="width:30px;height:30px;flex:none" title="حالت تیره / روشن" onclick="toggleTheme()">${ICO.moon}</button>
      <button class="icon-only-btn" style="width:30px;height:30px;flex:none" title="پروفایل و رمز عبور" onclick="openProfileModal()">${ICO.user}</button>
      <button class="icon-only-btn" style="width:30px;height:30px;flex:none" title="پشتیبانی و پیشنهادات" onclick="openFeedbackModal()">${ICO.support}</button>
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
    if(s.focused){ el.focus(); if(s.selStart!==null && el.setSelectionRange){ try{ el.setSelectionRange(s.selStart, s.selEnd); }catch(e){} } }
  });
  if(snap.__scrollTop!==undefined){
    const scrollEl = document.querySelector('.modal-bg .tk-scroll, .modal-bg .sf-body');
    if(scrollEl) scrollEl.scrollTop = snap.__scrollTop;
  }
}
let SALE_SYNCED = false;
function render(){
  if(!state.authUser){
    document.getElementById('app').innerHTML = pageLogin();
    return;
  }
  /* ردیف‌های فاکتور از state ساخته می‌شوند؛ هر رندری که خودِ فرم فروش آغاز نکرده، اول مقدارهای تایپ‌شده را به state می‌برد */
  if(state.saleModalOpen && !SALE_SYNCED && document.getElementById('sale-items-wrap')) syncSaleItemsFromDom();
  INV_MEMO = null;
  /* ردیف‌های فاکتور خرید از state ساخته می‌شوند؛ قبل از هر رندر مقدارهای تایپ‌شده به state می‌روند */
  if(state.invPurForm && !INV_SYNCED && document.getElementById('ip-0-qty')) invReadDom();
  INV_SYNCED = false;
  SALE_SYNCED = false;
  let content;
  if(state.page==='marketingHub') content = pageMarketingHub();
  else if(state.page==='marketingLab') content = pageMarketingLab();
  else if(state.page==='finance') content = pageFinance();
  else if(state.page==='purchasing') content = pagePurchasing();
  else if(state.page==='salesHub') content = pageSalesHub();
  else if(state.page==='services') content = pageServicesTab();
  else if(state.page==='settingsHub') content = pageSettingsHub();
  else if(state.page==='feedbackAdmin') content = pageFeedbackAdmin();
  else if(state.page==='activities') content = pageActivities();
  else if(state.page==='calendar'){ state.page='meetingActionsAdmin'; state.tasksViewTab='calendar'; content = pageMeetingActionsAdmin(); }
  else if(state.page==='brandingSegmentation') content = pageBrandingSegmentation();
  else if(state.page==='persons') content = pagePersons();
  else if(state.page==='products') content = pageProducts();
  else if(state.page==='sales') content = pageSales();
  else if(state.page==='ads') content = pageAds();
  else if(state.page==='customers') content = pageCustomers();
  else if(state.page==='customerReports') content = pageCustomerReports();
  else if(state.page==='meetings') content = pageMeetings();
  else if(state.page==='processes') content = pageProcesses();
  else if(state.page==='okr') content = pageOkr();
  else if(state.page==='myMeetingActions') content = pageMyMeetingActions();
  else if(state.page==='meetingActionsAdmin') content = pageMeetingActionsAdmin();
  else { state.page = 'myMeetingActions'; content = pageMyMeetingActions(); }

  const __modalSnap = snapshotModalFormValues();
  document.getElementById('app').style.flexDirection = state.rolePreviewName ? 'column' : 'row';
  document.getElementById('app').innerHTML = `${state.rolePreviewName? rolePreviewBannerHtml() : ''}<div style="display:flex;flex:1;min-height:0;width:100%">${sidebar()}<div class="main" style="${(state.page==='customers') ? 'background:#FBFBFA;' : ''}">${mobileTopbarHtml()}${mobileMenuHtml()}${content}</div></div>${checkinModal()}${content.indexOf('data-sf="closeMkLead"')<0 && state.mkLeadForm ? mkLeadFormHtml() : ''}${content.indexOf('data-sf="closeMkInteraction"')<0 && state.mkIntForm ? mkInteractionFormHtml() : ''}${invPurchaseFormHtml()}${invCardexFormHtml()}${invAdjustFormHtml()}${finTxnFormHtml()}${finAccountFormHtml()}${finCatFormHtml()}${userModalHtml()}${roleModalHtml()}${changePasswordModalHtml()}${profileModalHtml()}${activityModalHtml()}${logModalHtml()}${adModalHtml()}${saleModalHtml()}${invoiceTplFormHtml()}${customerModalHtml()}${channelMgmtModalHtml()}${mktAdModalHtml()}${meetingModalHtml()}${meetingActionModalHtml()}${actionDetailModalHtml()}${processModalHtml()}${processRunModalHtml()}${runStepProtocolModalHtml()}${stepChecklistEditorModalHtml()}${objectiveModalHtml()}${krModalHtml()}${feedbackModalHtml()}${protocolEditorModalHtml()}${productModalHtml()}${personHistoryModalHtml()}${content.indexOf('data-sf="closeActivityRunModal"')<0 ? activityRunModalHtml() : ''}${globalSearchModalHtml()}${simpleFormHtml()}${formGuideModalHtml()}${formChecklistModalHtml()}${printDialogHtml()}`;
  restoreModalFormValues(__modalSnap);
  syncRouteToUrl();
  stdFormAfterRender();
  applyCapVisibility(document.getElementById('app'));
  calFieldCleanup();
  try{ ['marketingHubTab','salesHubTab','settingsHubTab','feedbackAdminTab','customerReportsTab','myTasksFilter','brandSegTab'].forEach(k=>{ if(state[k]) localStorage.setItem('dentik.tab.'+k, state[k]); }); }catch(e){}
  positionRowMenuPanels();
}
installCapGuards();
(async function init(){
  ['marketingHubTab','salesHubTab','settingsHubTab','feedbackAdminTab','customerReportsTab','myTasksFilter','brandSegTab'].forEach(k=>{ try{ const v = localStorage.getItem('dentik.tab.'+k); if(v) state[k] = v; }catch(e){} });
  document.addEventListener('keydown', e=>{
    if(e.metaKey || e.ctrlKey || e.altKey) return;
    const t = e.target;
    if(t && (t.tagName==='INPUT' || t.tagName==='TEXTAREA' || t.tagName==='SELECT' || t.isContentEditable)) return;
    if(document.querySelector('.modal-bg')) return;
    if(e.key==='/'){ const el = document.querySelector('.pg-search input'); if(el){ e.preventDefault(); el.focus(); } }
    else if(e.key==='n' || e.key==='N' || e.key==='ن'){ const b = document.querySelector('.pg-tools .btn-add'); if(b){ e.preventDefault(); b.click(); } }
  });
  await checkSession();
  if(state.authUser){ await Promise.all([loadChannelDataFromServer(), loadAds(), loadCustomers(), loadMktChannels(), loadChannelStats(), loadMktAds(), loadMeetings(), loadMeetingActions(), loadMeetingActionLogs(), loadUsersAndRoles(), loadBusinessUnits(), loadActivities()]); }
  if(state.authUser) applyRolePreviewFromUrl();
  if(state.authUser){ const r = parseRouteHash(location.hash); if(r && routeAllowed(r.page)){ const k = HUB_TAB_KEY[r.page]; if(k && r.tab) state[k] = r.tab; if(r.page!==state.page) nav(r.page); } }
  render();
  if(state.authUser){ if(state.page==='myMeetingActions') maybeLoadDashboardData().then(render); materializeScheduledTasks().then(n=>{ if(n) render(); }); loadTableSettings().then(render); }
})();
</script>
</body>
</html>
