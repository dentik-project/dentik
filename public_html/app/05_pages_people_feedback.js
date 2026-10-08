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


