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
  if(!await dkConfirm('این جلسه و همهٔ تسک‌ها آن حذف شود؟')) return;
  try{ await deleteMeetingApi(id); await Promise.all([loadMeetings(), loadMeetingActions()]); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function editMeeting(id){ state.meetingModal = id; render(); }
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
function meetingActionModalHtml(){
  if(!state.meetingActionModal) return '';
  const isEdit = state.meetingActionModal!=='new';
  const a = isEdit ? MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal) : null;
  const meeting = (state.actionOriginType==='meeting' && state.actionOriginId) ? MEETINGS.find(m=>m.id===state.actionOriginId) : null;

  let originType = 'none', originId = null;
  if(a){ originType = a.originType || 'none'; originId = a.meetingId || a.processId || a.krId || null; }
  else if(state.actionOriginType){ originType = state.actionOriginType; originId = state.actionOriginId; }
  else if(meeting){ originType = 'meeting'; originId = meeting.id; }

  return stdFormHtml({ recordId: a? a.id : null, entity:'تسک', isEdit, name: a? (a.title||a.description) : '', formKey:'task', tools: a ? taskReferBtn(a) : '',
    onSave:'saveMeetingActionModal()', onClose:'closeMeetingActionModal', onDelete: a? `deleteMeetingAction(${a.id})` : null, body:`
      <input type="hidden" id="ma2-origintype" value="${originType}"/>
      <input type="hidden" id="ma2-origintarget" value="${originId||''}"/>
      <div class="field"><label>عنوان تسک</label><input id="ma2-title" value="${a?a.title||'':''}" placeholder="مثلاً: طراحی بنر کمپین"/></div>
      <div class="field"><label>شرح تسک</label><textarea id="ma2-desc" placeholder="نحوهٔ انجام، نتیجهٔ نهایی قابل‌قبول، فرمت، اندازه، سایز، ساختار خروجی و ...">${a?a.description:''}</textarea></div>
      ${a && canReferTask(a) ? `<input type="hidden" id="ma2-owner" value="${a.ownerId}"/><div class="field"><label>مسئول</label><div class="tf-static">${(userById(a.ownerId)||{}).fullName||'—'} <span class="fin-dim" style="font-size:11.5px">(تغییر مسئول: آیکون ارجاع بالای فرم)</span></div></div>` : `<div class="field"><label>مسئول</label><select id="ma2-owner">${APP_USERS.map(u=>`<option value="${u.id}" ${(a? a.ownerId===u.id : String(state.authUser.id)===String(u.id))?'selected':''}>${u.fullName}</option>`).join('')}</select></div>`}
      <div class="field"><label>زمان انجام</label>${scheduleFieldHtml('ma2-sched', a, { types:TASK_SCHEDULE_TYPES })}</div>
      <div class="field"><label>ایجادکننده</label><div class="tf-static">${a ? (taskCreatorLabel(a) || '—') : ((state.authUser||{}).fullName || '')}</div></div>` });
}
/* ایجادکنندهٔ تسک و زمان ثبت: «نام · ۱۴۰۵/۰۷/۱۸» (تسک‌های قدیمی که ایجادکننده ندارند فقط تاریخ) */
function taskCreatorLabel(a){
  const u = a.createdBy ? userById(a.createdBy) : null, at = a.createdAt ? isoToFaDateTime(a.createdAt).date : '';
  return [u ? u.fullName : (typeof tkfAutoBy==='function' ? tkfAutoBy(a) : ''), at].filter(Boolean).join(' · ');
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
/* حذف تسک: تسکی که از فرایند/جلسه/هدف ساخته شده فقط با دسترسی «حذف»؛ تسکی که کاربر خودش ساخته همیشه؛ تسکِ دیگران فقط با دسترسی «حذف» */
function canDeleteTask(id){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(!a) return false;
  if(isTaskDelegated(a)) return perm('task.delete');
  if(a.createdBy && state.authUser && a.createdBy===String(state.authUser.id)) return true;
  return perm('task.delete');
}
async function deleteMeetingAction(id){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(a && isTaskDelegated(a) && !perm('task.delete')){ alert('برای حذف تسکی که از فرایند یا جلسه ساخته شده، دسترسی «حذف» تسک لازم است.'); return; }
  if(!await dkConfirm('این تسک حذف شود؟')) return;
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
function taskSourceStep(a){ return a.originType==='activity_process' && a.sourceActivityId ? (ACTIVITIES.find(x=>x.id===a.sourceActivityId)||null) : null; }
function taskDefinition(a){
  const step = taskSourceStep(a);
  /* راهنما و چک‌لیست از فرم کار (فرم یکپارچه)؛ اگر فرم ندارد از خود فعالیت */
  if(step){ const fk = step.formId ? 'cf:'+step.formId : '', fp = fk ? formProtocols(fk)[0] : null, fc = fk ? formChecklists(fk)[0] : null;
    return { protocol: fp ? fp.body : activityProtocol(step), checklist: fc ? fc.items : checklistItems(step), fields:activityFormFields(step), formKey: fp ? fk : '' }; }
  let cl = []; try{ const v = JSON.parse(a.checklist||'[]'); if(Array.isArray(v)) cl = v; }catch(e){}
  return { protocol:a.description||'', checklist:cl, fields:[] };
}
/* تیک سه‌حالته‌ی تسک: دایرهٔ خالی (انجام‌نشده) ← نیم‌پر (در حال انجام) ← تیک (انجام‌شده)؛ هر کلیک یک حالت جلو می‌رود */
const TASK_ST = [['pending','انجام‌نشده'],['in_progress','در حال انجام'],['done','انجام‌شده']];
const taskSt = a => a.status==='done' ? 'done' : a.status==='in_progress' ? 'in_progress' : 'pending';
function taskTickHtml(a){
  const st = taskSt(a), i = TASK_ST.findIndex(x=>x[0]===st), next = TASK_ST[(i+1) % 3];
  return `<button type="button" class="tk-tick tk-${st}" title="${TASK_ST[i][1]} — کلیک: ${next[1]}" onclick="event.stopPropagation();setTaskStatus(${a.id}, '${next[0]}')">${st==='done' ? ICO.checkmark : ''}</button>`;
}
/* انتخاب وضعیت در همان ردیف (بدون منوی بازشو) */
/* دکمهٔ وضعیت در جدول: با هر کلیک یک حالت جلو می‌رود (انجام‌نشده ← در حال انجام ← انجام‌شده ← انجام‌نشده) */
function taskStatusBtnHtml(a){
  /* کلیک: فهرست وضعیت‌ها باز می‌شود و کاربر خودش انتخاب می‌کند (نه رفتن خودکار به وضعیت بعدی) */
  const st = taskSt(a), i = TASK_ST.findIndex(x=>x[0]===st), open = state.tkStOpen===a.id;
  return `<button type="button" id="tkst-${a.id}" class="tk-stbtn tk-b-${st}" title="تغییر وضعیت" onclick="event.stopPropagation();state.tkStOpen=state.tkStOpen===${a.id}?null:${a.id};render()">${TASK_ST[i][1]}</button>
    ${open ? `<div class="row-menu-panel pg-select-menu" data-align-start="1" data-btn-id="tkst-${a.id}" style="visibility:hidden" onclick="event.stopPropagation()">${TASK_ST.map(([k, l])=>`<button type="button" class="pg-select-item ${k===st ? 'on' : ''}" onclick="state.tkStOpen=null;${k===st ? 'render()' : `setTaskStatus(${a.id}, '${k}')`}"><span class="tk-stbtn tk-b-${k}">${l}</span></button>`).join('')}</div>` : ''}`;
}
function taskStatusSegHtml(a){
  const st = taskSt(a);
  return `<div class="tk-seg" onclick="event.stopPropagation()">${TASK_ST.map(([k, l])=>`<button type="button" class="tk-s-${k} ${st===k?'on':''}" ${st===k ? '' : `onclick="setTaskStatus(${a.id}, '${k}')"`}>${l}</button>`).join('')}</div>`;
}
async function setTaskStatus(id, status){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(!a) return;
  if(status==='done'){
    const def = taskDefinition(a);
    const missing = validateFields(def.fields, taskFormData(a).fieldValues);
    if(missing){ alert(`فیلد «${missing}» اجباری است و باید پر شود.`); return; }
    const fd = taskFormData(a), left = def.checklist.filter((_, i)=>!fd.checklistDone[i]).length;
    if(left && !await dkConfirm(`${fmtNum(left)} مورد از چک‌لیست تیک نخورده است. کار تمام شود؟`)) return;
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
  const links = def.protocol? `<button type="button" class="sf-pico" title="پروتکل" onclick="${def.formKey ? `state.sfProtoKey=state.sfProtoKey==='closeActionDetail'?null:'closeActionDetail';render()` : 'openTaskProtocol()'}">${ICO.protocol}</button>` : '';
  return stdFormHtml({ entity:'تسک', isEdit:true, name:a.title||a.description, width:600, links, stayOpen:true, tools:taskReferBtn(a),
    status:{ value:a.status, onchange:`setTaskStatus(${a.id}, this.value)` }, onEdit:`closeActionDetail();editMeetingAction(${a.id})`, onClose:'closeActionDetail',
    onSave:`saveActionDetailForm(${a.id})`, onDelete:`deleteMeetingAction(${a.id})`, footExtra:taskRejectBtnHtml(a),
    after:`${state.taskProtocolOpen? stdFormHtml({ entity:'پروتکل', isEdit:true, name:a.title, width:520, z:1200, readOnly:true, onClose:'closeTaskProtocol', body:`<div class="tk-proto">${protocolHtml(def.protocol)}</div>` }) : ''}`, body:`<div class="tk-body-clean" style="padding:0">
      <div class="tf-note" style="margin-top:0">${a.ownerId==='0' && a.queuePositionId ? `در صف «${taskQueueName(a)}»` : owner?owner.fullName:'—'} · ${scheduleLabel(a)}${taskCreatorLabel(a) ? ` · ایجاد: ${taskCreatorLabel(a)}` : ''}</div>
      ${taskWorkBarHtml(a)}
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
  showToast('ثبت شد');
  return true;
}
function dashTaskRowHtml(a, doneMode){
  if(a._queue) return `<div class="desk-row" onclick="openActionDetail(${a.id})">
    <div style="flex:1;min-width:0"><div class="desk-title">${a.title||a.description}</div></div>
    <div class="desk-meta">صف ${taskQueueName(a)} · ${scheduleLabel(a)}</div>${isActionOverdue(a) ? `<span class="desk-late">تأخیر</span>` : ''}
    <button type="button" class="btn small" onclick="event.stopPropagation();taskClaim(${a.id})">برمی‌دارم</button></div>`;
  const overdue = !doneMode && isActionOverdue(a);
  const ownerNm = a._follow ? ((userById(a.ownerId)||{}).fullName||'') : '';
  const hasDesc = a.title && a.description && a.description!==a.title;
  return `<div class="desk-row" onclick="openActionDetail(${a.id})">
    ${taskTickHtml(a)}
    <div style="flex:1;min-width:0;display:flex;align-items:baseline;gap:6px;overflow:hidden">
      <div class="desk-title ${doneMode?'done':''}" style="white-space:nowrap;flex:none">${a._follow?'پیگیری: ':''}${a.title||a.description}</div>
      ${hasDesc ? `<div class="desk-sub">${a.description}</div>` : ''}
    </div>
    ${a._follow && ownerNm ? `<div class="desk-meta">(${ownerNm})</div>` : ''}
    <div class="desk-meta">${scheduleLabel(a)}</div>
    ${overdue ? `<span class="desk-late">تأخیر</span>` : ''}
  </div>`;
}
function setMyTasksFilter(f){ state.myTasksFilter = f; state.myTasksFilterMenuOpen = false; render(); }

/* ======================= داشبورد ======================= */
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
/* ======================= داشبورد =======================
   چیدمان ثابت و حرفه‌ای (شبکهٔ ۱۲ ستونی): فیلتر دوره ← کارت‌های شاخص ← روند و سهم فروش ← محصولات و کارشناسان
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
/* مبلغ‌های نمودار (تومانِ حافظه) به واحد نمایش (ریال) تبدیل و بعد میلیون/میلیارد می‌شوند */
function dbUnit(max){ const m = curConv(max), w = curWord(); return m>=1e9 ? { div:1e9, word:'میلیارد '+w } : m>=1e6 ? { div:1e6, word:'میلیون '+w } : { div:1, word:w }; }
function dbNum(v, u){ const x = curConv(v)/u.div; return x.toLocaleString('fa-IR', { maximumFractionDigits: x<10 ? 1 : 0 }); }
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
  const body = rows.length ? `<table class="db-table"><thead><tr><th>کارشناس</th><th>فاکتور</th><th>فروش <span class="db-muted">(${u.word})</span></th><th>میانگین فاکتور</th><th style="width:26%">سهم</th></tr></thead><tbody>
    ${rows.map(r=>`<tr><td class="db-strong">${r.name}</td><td>${fmtNum(r.n)}</td><td>${dbNum(r.value, u)}</td><td>${dbNum(r.value/r.n, u)}</td>
      <td><div class="db-share" data-hint="${fmtNum(Math.round(r.value/total*100))}٪ از فروش ${P.label}"><span style="width:${total? r.value/total*100 : 0}%"></span></div></td></tr>`).join('')}
  </tbody></table>` : dbEmpty();
  return dbCard(`عملکرد کارشناسان — ${P.label}`, body);
}
function dbRecentSalesHtml(){
  const rows = SALES.slice().sort((a,b)=>compareYMD(b.year,b.month,b.day,a.year,a.month,a.day)).slice(0,6);
  return dbCard('آخرین فروش‌ها', rows.length ? `<div class="db-list">${rows.map(x=>`<div class="db-li" onclick="openSaleModal(null, ${x.id})">
      <div class="db-li-main"><span class="db-li-t">${x.customerName||'—'}</span><span class="db-li-s">${fmtDateShort(x.day,x.month,x.year)}${x.ownerName? ' · '+x.ownerName : ''}</span></div>
      <span class="db-li-v">${fmtToman(saleTotal(x.id))}</span></div>`).join('')}</div>` : dbEmpty('فروشی ثبت نشده'),
    { tools:`<button class="db-link" onclick="nav('salesHub')">همه</button>` });
}
/* فرایندهایی که فقط در صفحهٔ خودشان اجرا می‌شوند (بدون تسک): تعداد اجراهایی که مرحلهٔ جاری‌شان با من است */
function dbMyPageRunsHtml(){
  if(!state.dbRunsLoaded){ state.dbRunsLoaded = true; loadActivityLogs().then(r=>{ ACTIVITY_LOGS = r; render(); }); }
  const rows = myPageRuns();
  return dbCard('در صفحه‌های فرایند', rows.length ? `<div class="db-list">${rows.map(r=>`<div class="db-li" onclick="openMyPageRuns(${r.proc.id})">
      <div class="db-li-main"><span class="db-li-t">${r.proc.title}</span><span class="db-li-s">در مرحلهٔ شما</span></div>
      <span class="db-li-v">${fmtNum(r.n)} اجرا</span></div>`).join('')}</div>` : dbEmpty('اجرایی در مرحلهٔ شما نیست'));
}
/* میان‌بر: دکمهٔ «+ فرم» برای فرم‌های پرکاربرد؛ هر کدام فقط با دسترسی ثبت همان فرم */
function dbShortcutDefs(){
  const svc = typeof servicesProcess==='function' ? servicesProcess() : null;
  const hrMeOk = typeof HR!=='undefined' && HR.loaded && HR.ready && typeof hrMe==='function' && !!hrMe();
  /* به ترتیب کار: فروش (مشتری ← فرصت ← فاکتور ← دریافت) · خدمات · تأمین (خرید ← انبار ← پرداخت) · کار من */
  return [
    ['مشتری', perm('customer.create'), "openCustomerModal(false,'customer')", 1],
    ['فرصت', perm('opportunity.create'), 'openMkLead()', 1],
    ['فاکتور فروش', perm('saleInvoice.create'), 'openSaleModal()', 1],
    ['دریافت', perm('receipt.create'), "finEnsure();openFinTxn('new','receipt')", 1],
    ['فرم خدمات', !!svc && perm('serviceForm.create'), svc ? `openUnifiedRunDraft(${svc.id})` : '', 2],
    ['فاکتور خدمات', perm('serviceInvoice.create'), 'openSaleModal(null,null,false,{service:true})', 2],
    ['خرید', perm('purchaseInvoice.create'), "invEnsure();openInvPurchase('new')", 3],
    ['سند انبار', stockKindsCreate().length>0, "invEnsure();openInvMove('new')", 3],
    ['پرداخت', perm('payment.create'), "finEnsure();openFinTxn('new','payment')", 3],
    ['تسک', true, 'openMeetingActionModal()', 4],
    ['مرخصی', hrMeOk, "hrOpen('leave','new')", 4],
  ].filter(x=>x[1] && x[2]);
}
function dbShortcutsHtml(){
  const L = dbShortcutDefs();
  return `<div class="db-card db-short"><div class="db-short-list">${L.map(([l, , oc, g], i)=>`${i && L[i-1][3]!==g ? '<span class="db-sc-sep"></span>' : ''}<button type="button" class="db-sc" onclick="${oc}">+ ${l}</button>`).join('')}</div></div>`;
}
/* کارتابل: همهٔ اجراهای در جریان فرایندها که مرحلهٔ جاری‌شان با من است، به ترتیب قدیمی‌ترین */
function myKartableRuns(){
  const me = state.authUser ? String(state.authUser.id) : '';
  const procs = new Map(ACTIVITIES.filter(a=>!a.parentId).map(a=>[a.id, a]));
  return ACTIVITY_LOGS.filter(l=>l.result && procs.has(l.activityId) && inScope(l)).map(l=>{
    let d = null; try{ d = runNormalizeSteps(JSON.parse(l.result)); }catch(e){} if(!d || Array.isArray(d) || status3(d.status)==='done') return null;
    const proc = procs.get(l.activityId), it = { log:l, data:d };
    if(runCurOwnerId(proc, it)!==me) return null;
    return { log:l, proc, title:d.title || proc.title, step:runCurTitle(proc, it) };
  }).filter(Boolean).sort((a,b)=>a.log.id-b.log.id);
}
function dbKartableHtml(){
  if(!state.dbRunsLoaded){ state.dbRunsLoaded = true; loadActivityLogs().then(r=>{ ACTIVITY_LOGS = r; render(); }); }
  const rows = myKartableRuns();
  const dt = v => String(v||'').split('-').reverse().map(x=>/^\d+$/.test(x) ? fmtNum(+x) : x).join(' ');
  /* کارهای تکرارشوندهٔ من که امروز نوبتشان است و ساعتشان رسیده (یا ساعت ندارند) هم در کارتابل می‌آیند */
  const nowMin = new Date().getHours()*60 + new Date().getMinutes(), me = state.authUser ? String(state.authUser.id) : '';
  const rec = MEETING_ACTIONS.filter(a=>a.ownerId===me && a.status!=='done' && ['daily','weekly','monthly','yearly'].includes(a.scheduleType) && isActionDueToday(a)
    && (!a.schTime || (hrLvMin ? hrLvMin(a.schTime) : 0) <= nowMin)).sort((a, b)=>String(a.schTime||'').localeCompare(String(b.schTime||'')));
  const recHtml = rec.map(a=>`<div class="db-li" onclick="openActionDetail(${a.id})"><div class="db-li-main"><span class="db-li-t">${a.title||a.description||'کار تکراری'}</span><span class="db-li-s">کار تکراری${a.schTime ? ' · ساعت ' + faDigits(a.schTime) : ''}</span></div><span class="db-li-v db-muted">امروز</span></div>`).join('');
  const total = rows.length + rec.length;
  if(rec.length && !rows.length) return dbCard(`کارتابل <span class="db-muted num">${fmtNum(total)}</span>`, `<div class="db-list db-scroll">${recHtml}</div>`);
  return dbCard(`کارتابل${total ? ` <span class="db-muted num">${fmtNum(total)}</span>` : ''}`, rows.length ? `<div class="db-list db-scroll">${recHtml}${rows.map(r=>`<div class="db-li" onclick="openActivityRunLog(${r.log.id})">
      <div class="db-li-main"><span class="db-li-t">${r.title}</span><span class="db-li-s">${r.proc.title}${r.step && r.step!==r.title ? ' · ' + r.step : ''}</span></div>
      <span class="db-li-v db-muted">${dt(r.log.date)}</span></div>`).join('')}</div>` : dbEmpty('فرایندی در کارتابل شما نیست'));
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
  const inP = c=> P.cur.some(m=>custNewIn(c, m.year, m.month));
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
/* ---- شاخص‌های هر بخش داشبورد ---- */
const dbKpiRow = tiles => tiles.length ? `<div class="db-kpis" style="grid-template-columns:repeat(${tiles.length},minmax(0,1fr))">${tiles.join('')}</div>` : '';
function dbKpiMgmtHtml(){
  const P = dashPeriodMonths(), myId = state.authUser ? String(state.authUser.id) : '';
  const inMs = a => a.schYear && P.cur.some(m=>m.year===a.schYear && m.month===a.schMonth);
  const T = MEETING_ACTIONS.filter(a=>taskVisibleOrigin(a)), open = T.filter(a=>a.status!=='done'), late = open.filter(isActionOverdue);
  const per = T.filter(inMs), done = per.filter(a=>a.status==='done').length;
  const okr = OKR_KRS.length ? Math.round(OKR_KRS.reduce((s,k)=>s+computeKrProgress(k.baseline, k.target, k.current), 0)/OKR_KRS.length) : null;
  if(!dashAllowed('kpiMgmt')){
    const mine = T.filter(a=>a.ownerId===myId), mineOpen = mine.filter(a=>a.status!=='done'), minePer = mine.filter(inMs), mineDone = minePer.filter(a=>a.status==='done').length;
    return dbKpiRow([dbKpi('تسک‌های باز من', fmtNum(mineOpen.length), `${fmtNum(mineOpen.filter(isActionOverdue).length)} با تأخیر`),
      dbKpi(`انجام‌شدهٔ من — ${P.label}`, minePer.length ? `${fmtNum(Math.round(mineDone/minePer.length*100))}٪` : '—', `${fmtNum(mineDone)} از ${fmtNum(minePer.length)} تسک موعددار`)]);
  }
  return dbKpiRow([dbKpi('تسک‌های باز من', fmtNum(open.filter(a=>a.ownerId===myId).length), `${fmtNum(open.filter(a=>a.ownerId===myId && isActionOverdue(a)).length)} با تأخیر`),
    dbKpi('تسک‌های باز سازمان', fmtNum(open.length), `${fmtNum(late.length)} با تأخیر`), dbKpi(`انجام‌شده — ${P.label}`, per.length ? `${fmtNum(Math.round(done/per.length*100))}٪` : '—', `${fmtNum(done)} از ${fmtNum(per.length)} تسک موعددار`),
    ...(perm('objective.view') ? [dbKpi('پیشرفت اهداف', okr===null ? '—' : `${fmtNum(okr)}٪`, `${fmtNum(OKR_KRS.length)} نتیجهٔ کلیدی`)] : [])]);
}
function dbKpiMktHtml(){
  const P = dashPeriodMonths(), inMonths = (ms, y, m)=> ms.some(x=>x.year===y && x.month===m);
  const cur = salesInMonths(P.cur), rev = cur.reduce((s,x)=>s+saleTotal(x.id),0);
  const newCust = CUSTOMERS.filter(c=>P.cur.some(m=>custNewIn(c, m.year, m.month))).length, prevCust = CUSTOMERS.filter(c=>P.prev.some(m=>custNewIn(c, m.year, m.month))).length;
  const adCost = P.cur.reduce((t, x)=>t + mkAdsSum(()=>true, x.year, x.month), 0), prevAd = P.prev.reduce((t, x)=>t + mkAdsSum(()=>true, x.year, x.month), 0);
  return dbKpiRow([dbKpi('مشتری جدید', fmtNum(newCust), dbDelta(newCust, prevCust, P.prevLabel), `کل مشتریان: ${fmtNum(CUSTOMERS.length)}`),
    ...(perm('ad.view') || canMk() ? [dbKpi('هزینهٔ تبلیغات', fmtToman(adCost), dbDelta(adCost, prevAd, P.prevLabel)),
      dbKpi('هزینهٔ جذب هر مشتری', newCust && adCost ? fmtToman(adCost/newCust) : '—', 'هزینهٔ تبلیغات ÷ مشتری جدید'),
      dbKpi('بازده تبلیغات (ROAS)', adCost ? `${(Math.round(rev/adCost*10)/10).toLocaleString('fa-IR')} برابر` : '—', 'فروش ÷ هزینهٔ تبلیغات')] : [])]);
}
function dbKpiSalesHtml(){
  const P = dashPeriodMonths(), cur = salesInMonths(P.cur), prev = salesInMonths(P.prev);
  const rev = cur.reduce((s,x)=>s+saleTotal(x.id),0), prevRev = prev.reduce((s,x)=>s+saleTotal(x.id),0);
  const avg = cur.length ? rev/cur.length : 0, prevAvg = prev.length ? prevRev/prev.length : 0;
  const due = canFin() && FIN.loaded ? cur.reduce((s,x)=>s+Math.max(0, saleTotal(x.id) - finSalePaid(x.id)), 0) : null;
  return dbKpiRow([dbKpi(`فروش ${P.label}`, fmtToman(rev), dbDelta(rev, prevRev, P.prevLabel)), dbKpi('تعداد فاکتور', fmtNum(cur.length), dbDelta(cur.length, prev.length, P.prevLabel)),
    dbKpi('میانگین مبلغ فاکتور', fmtToman(avg), dbDelta(avg, prevAvg, P.prevLabel)), ...(due===null ? [] : [dbKpi('دریافت‌نشده', fmtToman(due), 'مانده فاکتورهای همین دوره')])]);
}
function dbKpiHrHtml(){
  if(typeof HR==='undefined') return '';
  hrEnsure(); if(!HR.loaded || !HR.ready) return dbEmpty(HR.loaded ? 'منابع انسانی راه‌اندازی نشده' : 'در حال دریافت…');
  const t = getCurrentPersianYMD(), tk = finKey(t.year, t.month, t.day), act = HR.employees.filter(e=>e.active && !e.limited);
  const today = HR.attendance.filter(a=>a.key===tk && ['present','remote','mission'].includes(a.kind));
  const me = hrMe(), bal = me ? hrLeaveBalance(me) : null, inbox = hrInbox().length;
  return dbKpiRow([...((HR.all || canHrAny()) && dashAllowed('kpiHr') ? [dbKpi('کارمندان فعال', fmtNum(act.length), ''), dbKpi('حاضر امروز', fmtNum(today.length), `${fmtNum(today.filter(a=>hrLate(a)>0).length)} با تأخیر`)] : []),
    dbKpi('کارتابل تأیید', fmtNum(inbox), 'درخواست مرخصی و مساعده'), ...(bal ? [dbKpi('مانده مرخصی من', hrDurDays(bal.left), '')] : [])]);
}
/* بخش‌های داشبورد به ترتیب: مدیریت و تسک‌ها › مارکتینگ › فروش › منابع انسانی › مالی؛ span = عرض در شبکهٔ ۱۲ ستونی */
const DB_SECTIONS = [['mgmt','مدیریت و تسک‌ها'],['mkt','بازاریابی'],['sales','فروش'],['inv','انبار و خرید'],['hr','منابع انسانی'],['fin','مالی']];
/* هر ویجت سازمانی داشبورد دسترسی جدای خودش را دارد («dash.شناسه» در گروه «داشبورد» صفحهٔ دسترسی‌ها)؛ بی آن، هر کس فقط
   داشبورد خودش را می‌بیند: تسک‌های من، فرایندهای من، و از شاخص‌های مدیریت و منابع انسانی فقط بخش‌های شخصی. */
const DASH_PERSONAL = ['shortcuts','myTasks','kartable'];
function dashAllowed(id){ return DASH_PERSONAL.includes(id) || hasPerm('dash.' + id); }
function dashboardWidgetDefs(){
  const hrOk = typeof HR!=='undefined' && (canHrAny() || (HR.loaded && HR.ready && !!HR.me));
  return dashboardWidgetDefsAll().map(w=>DASH_PERSONAL.includes(w.id) || w.id==='kpiMgmt' || w.id==='kpiHr' ? w : Object.assign(w, { ok: w.ok && dashAllowed(w.id) }));
}
/* ویجت‌هایی که پنل‌های داشبوردِ قدیمیِ گزارش‌ها را می‌گیرند (RPT_DASH در 10d_reports_more.js) */
function dbRptPanels(key, need){
  if(need==='inv' || key==='stock' || key==='purchase'){ if(typeof invEnsure==='function') invEnsure(); if(typeof INV==='undefined' || !INV.loaded) return '<div class="fin-dim" style="padding:14px">در حال دریافت…</div>'; }
  if(need==='fin'){ if(typeof finEnsure==='function') finEnsure(); if(typeof FIN==='undefined' || !FIN.loaded) return '<div class="fin-dim" style="padding:14px">در حال دریافت…</div>'; }
  let r = null; RPT_DASH_RAW = true;
  try{ r = RPT_DASH[key] ? RPT_DASH[key]() : null; }catch(e){ r = null; } finally{ RPT_DASH_RAW = false; }
  if(!r || !r.panels) return '';
  return `<div class="rd-wrap">${r.tiles && r.tiles.length ? rptKpis(r.tiles) : ''}<div class="rd-grid">${r.panels.join('')}</div></div>`;   /* .db-cell یک ردیف flex است: بدون یک پوشش، کارت‌ها و پنل‌ها کنار هم می‌افتادند */
}
function dashboardWidgetDefsAll(){
  const hrOk = typeof HR!=='undefined' && (canHrAny() || (HR.loaded && HR.ready && !!HR.me));
  return [
    { id:'shortcuts', sec:'mgmt', label:'میان‌بر', span:12, ok:true, html:dbShortcutsHtml },
    { id:'ceo', sec:'mgmt', label:'نمای مدیرعامل', span:12, ok:true, html:()=>dbCeoHtml() },
    { id:'kpiMgmt', sec:'mgmt', label:'شاخص‌های مدیریت', span:12, ok:true, html:dbKpiMgmtHtml },
    { id:'myTasks', sec:'mgmt', label:'تسک‌های من', span:4, ok:true, html:myTasksBoxHtml },
    { id:'kartable', sec:'mgmt', label:'کارتابل', span:6, ok:true, html:dbKartableHtml },
    { id:'okr', sec:'mgmt', label:'پیشرفت اهداف', span:4, ok:perm('objective.view'), html:dbOkrHtml },
    { id:'meetList', sec:'mgmt', label:'جلسات اخیر', span:4, ok:perm('meeting.view'), html:dbRecentMeetingsHtml },
    { id:'kpiMkt', sec:'mkt', label:'شاخص‌های مارکتینگ', span:12, ok:(canPersons() || canSales() || canMk()), html:dbKpiMktHtml },
    { id:'funnel', sec:'mkt', label:'قیف فروش', span:7, ok:(canMk() || canSales()), html:dbFunnelHtml },
    { id:'channels', sec:'mkt', label:'مشتریان بر اساس شیوهٔ آشنایی', span:5, ok:(canPersons() || canSales()), html:dbChannelsHtml },
    { id:'kpiSales', sec:'sales', label:'شاخص‌های فروش', span:12, ok:canSales(), html:dbKpiSalesHtml },
    { id:'trend', sec:'sales', label:'روند فروش ماهانه', span:8, ok:canSales(), html:dbTrendHtml },
    { id:'productShare', sec:'sales', label:'سهم محصولات از فروش', span:4, ok:canSales(), html:dbProductShareHtml },
    { id:'topProducts', sec:'sales', label:'مقایسهٔ محصولات پرفروش', span:4, ok:canSales(), html:dbTopProductsHtml },
    { id:'sellers', sec:'sales', label:'عملکرد کارشناسان', span:4, ok:canSales(), html:dbSellersHtml },
    { id:'saleList', sec:'sales', label:'آخرین فروش‌ها', span:4, ok:canSales(), html:dbRecentSalesHtml },
    { id:'kpiHr', sec:'hr', label:'شاخص‌های منابع انسانی', span:12, ok:hrOk, html:dbKpiHrHtml },
    { id:'finCash', sec:'fin', label:'موجودی نقد و بانک', span:4, ok:canFin(), html:dbFinCashHtml },
    { id:'finBudget', sec:'fin', label:'مصرف بودجه', span:4, ok:canFin(), html:dbFinBudgetHtml },
    { id:'finUpcoming', sec:'fin', label:'دریافت و پرداخت‌های پیش رو', span:4, ok:canFin(), html:dbFinUpcomingHtml },
    /* داشبوردهای قدیمیِ تب‌های گزارش (حذف شدند) اینجا آمده‌اند */
    { id:'rdStock', sec:'inv', label:'خلاصهٔ موجودی کالا', span:12, ok:canInv(), html:()=>dbRptPanels('stock', 'inv') },
    { id:'rdPurchase', sec:'inv', label:'خلاصهٔ خرید', span:12, ok:canInv(), html:()=>dbRptPanels('purchase', 'inv') },
    { id:'rdStatements', sec:'fin', label:'خلاصهٔ صورت‌های مالی', span:12, ok:canFin() && typeof finRpt==='function' && finRpt(), html:()=>dbRptPanels('statements', 'fin') },
    { id:'rdPerf', sec:'mgmt', label:'عملکرد تسک‌ها و اهداف', span:12, ok:perm('task.view') || perm('objective.view'), html:()=>dbRptPanels('perf', '') },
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
  catch(e){ showToast('خطا در ثبت چیدمان داشبورد'); }
}
/* موبایل: «امروز من» بالای داشبورد — ورود/خروج، کارهای امروز و درخواست‌های سریع (روی دسکتاپ پنهان) */
function mobileHomeHtml(){
  if(typeof HR!=='undefined') hrEnsure();
  const hr = typeof HR!=='undefined' && HR.loaded && HR.ready ? HR : null, me = hr ? hrMe() : null;
  const t = getCurrentPersianYMD(), today = me ? HR.attendance.find(a=>a.employeeId===me.id && a.key===finKey(t.year, t.month, t.day)) : null;
  /* ورود و خروج با کشوی بالای صفحه (punch-mob) است */
  const punch = '';
  const act = (label, ico, oc) => `<button type="button" onclick="${oc}">${ico||''}<span>${label}</span></button>`;
  return `<div class="mh">${punch}${myTasksBoxHtml()}
    <div class="mh-acts">${act('تسک تازه', ICO.plus, 'openMeetingActionModal()')}${me ? act('مرخصی', ICO.calendar||'', "hrOpen('leave','new')") + act('مساعده', ICO.wallet||'', "hrOpen('advance','new')") : ''}</div></div>`;
}
function dashboardHtml(){
  const hidden = new Set(state.dashboardHidden||[]);
  const ws = dashboardWidgetDefs().filter(w=>w.ok && !hidden.has(w.id));
  if(!ws.length) return `<div class="dt-empty-box">${ICO.inbox}<span>همهٔ ویجت‌ها خاموش‌اند — از آیکون کنار «داشبورد» روشنشان کنید</span></div>`;
  /* هر بخش: عنوان + شبکهٔ ویجت‌هایش */
  return mobileHomeHtml() + DB_SECTIONS.map(([id, title])=>{ const W = ws.filter(w=>w.sec===id); if(!W.length) return '';
    /* ویجت‌ها دوتا دوتا در هر ردیف؛ اگر تعدادشان فرد باشد آخری تمام‌عرض می‌شود */
    const half = W.filter(w=>w.span<12), last = half.length % 2 ? half[half.length-1] : null;
    const span = w => w.span>=12 || w===last ? 12 : 6;
    return `<section class="db-sec"><div class="db-sec-h">${title}</div><div class="db-grid">${W.map(w=>`<div class="db-cell db-w-${w.id}" style="grid-column:span ${span(w)}">${dashMemo(w)}</div>`).join('')}</div></section>`; }).join('');
}
/* ویجت‌های سنگین (آمار فروش/مالی/قیف و …) فقط وقتی دوباره محاسبه می‌شوند که داده یا دوره عوض شده باشد؛ رندرهای پشت‌سرهم (رسیدن هر فهرست، باز و بسته‌شدن یک فرم) نتیجهٔ قبلی را برمی‌دارند.
   روی سیستم‌های ضعیف همین محاسبه‌ها هر بار چند ثانیه صفحه را قفل می‌کردند. */
const DASH_HEAVY = new Set(['rdStock', 'rdPurchase', 'rdStatements', 'rdPerf', 'ceo', 'kpiMkt', 'funnel', 'channels', 'kpiSales', 'trend', 'productShare', 'topProducts', 'sellers', 'saleList', 'finCash', 'finBudget', 'finUpcoming', 'okr', 'meetList']);
const DASH_MEMO = {};
function dashSig(){
  const n = x=>x && x.length || 0, t = getCurrentPersianYMD();
  return [DATA_VER, dashPeriod(), t.year, t.month, t.day, state.authUser ? state.authUser.id : '', state.rolePreviewName||'', n(SALES), n(CUSTOMERS), n(MEETING_ACTIONS), n(ACTIVITY_LOGS), n(typeof FIN!=='undefined' && FIN.txns), n(typeof FIN!=='undefined' && FIN.journals),
    typeof FIN!=='undefined' && FIN.loaded ? 1 : 0, typeof INV!=='undefined' && INV.loaded ? 1 : 0, typeof HR!=='undefined' && HR.loaded ? 1 : 0].join('|');
}
function dashMemo(w){
  if(!DASH_HEAVY.has(w.id)) return w.html();
  const sig = dashSig(), m = DASH_MEMO[w.id];
  if(m && m.sig===sig) return m.html;
  /* داده‌ها هنوز می‌رسند: نتیجهٔ قبلی (یا جای‌نگهدار) نشان داده می‌شود و با پایان بارگذاری یک‌بار محاسبهٔ نهایی انجام می‌شود */
  if(LOADERS_PENDING>0){ DASH_DEFERRED = true; return m ? m.html : '<div class="dt-empty-box"><span>در حال بارگذاری…</span></div>'; }
  const html = w.html(); DASH_MEMO[w.id] = { sig, html }; return html;
}
let DASHBOARD_LOADED_AT = 0;
function maybeLoadDashboardData(force){
  if(!force && Date.now() - DASHBOARD_LOADED_AT < 60000) return Promise.resolve();
  DASHBOARD_LOADED_AT = Date.now();
  return loadDashboardData();
}
function loadDashboardData(){
  return Promise.all([loadSales(), loadProducts(), loadCustomers(), loadMktAds(), loadActivities(), loadOkrObjectives(), loadOkrKrs(), loadMktChannels(), loadMeetings(), loadMeetingActions(), canFin() ? loadFinData() : null, canFin() || canInv() ? loadInvData() : null])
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
  /* صف مشترک سمت‌های من: هر کس زودتر «برمی‌دارم» بزند، کار به نام او می‌شود */
  const qp = taskMyQueuePositions(), queue = MEETING_ACTIONS.filter(a=>a.ownerId==='0' && a.queuePositionId && qp.includes(a.queuePositionId) && a.status!=='done').map(a=>Object.assign({}, a, {_queue:true}));
  const groups = { today: mine.filter(isActionDueToday), all: mine, ...(queue.length ? { queue } : {}) };
  const labels = {today:'امروز', all:'همه', ...(queue.length ? { queue:'صف' } : {})};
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
  /* کشوی ورود و خروج: دسکتاپ جلوی تب‌های دوره، موبایل بالای صفحه */
  const punch = hrPunchSliderHtml();
  return (punch ? `<div class="punch-mob">${punch}</div>` : '') + pageShell({ title:`<span style="display:inline-flex;align-items:center;gap:8px">داشبورد ${dashOptionsMenuHtml()}</span>`,
    tabs: stdTabsHtml(DB_PERIODS, dashPeriod(), 'setDashPeriod'), headExtra: punch ? `<div class="punch-desk">${punch}</div>` : '', body: backupReminderHtml() + dashboardHtml() });
}

/* ---- تسک‌ها (کارتابل مدیر) ---- */

/* ======================= PAGE: PROCESSES (فرایندها) ======================= */
function stepChecklistItems(s){ try{ return JSON.parse(s.checklist||'[]'); }catch(e){ return []; } }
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
  catch(e){ showToast('خطا در ثبت چک‌لیست'); }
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
function saveStepOrder(a){
  return saveMeetingActionApi({
    id:a.id, originType:'process', meetingId:null, processId:a.processId, krId:null,
    department:a.department, title:a.title, description:a.description, protocol:a.protocol, checklist:a.checklist, kpi:a.kpi,
    ownerId:a.ownerId, observerId:a.observerId, stepOrder:a.stepOrder,
    scheduleType:a.scheduleType, schYear:a.schYear, schMonth:a.schMonth, schDay:a.schDay, weekday:a.weekday, monthDay:a.monthDay, status:a.status,
  });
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
  if(!await dkConfirm('این فرایند حذف شود؟')) return;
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
  catch(e){ showToast('خطا در ثبت'); }
}
async function deleteMeetingActionInline(id){
  const a = MEETING_ACTIONS.find(x=>x.id===id);
  if(a && isTaskDelegated(a)){ showToast('این تسک از جای دیگری ارجاع داده شده و قابل حذف نیست.'); return; }
  if(!await dkConfirm('این تسک حذف شود؟')) return;
  try{ await deleteMeetingActionApi(id); MEETING_ACTIONS = MEETING_ACTIONS.filter(a=>a.id!==id); render(); }
  catch(e){ showToast('خطا در حذف'); }
}

/* اهداف: جدول استاندارد؛ هر هدف با دکمهٔ +/− نتایج کلیدی (KR) خودش را زیرش باز می‌کند */
function pageOkr(){
  const openIds = state.okrOpenObjIds || [];
  const krsOf = o => OKR_KRS.filter(k=>k.objectiveId===o.id);
  const objP = o => (o.baseline!==null && o.target!==null) ? computeKrProgress(o.baseline, o.target, o.current!==null ? o.current : o.baseline) : (krsOf(o).length ? Math.round(krsOf(o).reduce((t,k)=>t+(k.progress||0), 0)/krsOf(o).length) : null);
  const isKr = r => r.objectiveId!==undefined;
  const bar = p => p===null ? '<span class="fin-dim">—</span>' : `<span class="okr-bar"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></span><span class="num">${fmtNum(p)}٪</span>`;
  const cols = [
    { id:'title', label:'عنوان', align:'right', strong:true, sort:r=>r.title, filter:true, text:r=>r.title||'',
      cell:(r, ch)=> ch ? `<span class="okr-kr">• ${r.title}</span>` : `<button type="button" class="coa-tog" title="${openIds.includes(r.id) ? 'بستن' : 'نمایش نتایج کلیدی'}" onclick="event.stopPropagation();toggleOkrObj(${r.id})">${openIds.includes(r.id) ? '−' : '+'}</button> ${r.title}` },
    { id:'progress', label:'پیشرفت', sort:r=>isKr(r) ? r.progress||0 : objP(r)||0, text:r=>isKr(r) ? r.progress||0 : objP(r)||0, cell:r=>bar(isKr(r) ? (r.progress||0) : objP(r)) },
    { id:'values', label:'پایه / فعلی / هدف', text:r=>'', cell:r=> isKr(r) || (r.baseline!==null && r.target!==null) ? `<span class="num">${fmtOkrNum(r.baseline, '')} / ${fmtOkrNum(r.current!==null && r.current!==undefined ? r.current : r.baseline, '')} / ${fmtOkrNum(r.target, r.unit)}</span>` : '—' },
    { id:'owner', label:'مسئول', width:120, filter:true, text:r=>isKr(r) ? ((userById(r.ownerId)||{}).fullName||'') : '', cell:r=>isKr(r) ? ((userById(r.ownerId)||{}).fullName||'—') : '' },
    { id:'tasks', label:'تسک', text:r=>'', cell:r=>{ if(!isKr(r)) return ''; const all = MEETING_ACTIONS.filter(a=>a.krId===r.id), done = all.filter(a=>a.status==='done').length;
      return `<button type="button" class="okr-tasks" onclick="event.stopPropagation();toggleOkrKrTasksModal(${r.id})" title="تسک‌ها"><span class="num">${fmtNum(done)}/${fmtNum(all.length)}</span></button>`; } },
    { id:'status', label:'وضعیت', width:160, filter:true, text:r=>isKr(r) ? '' : status3(r.status), cell:r=>isKr(r) ? '' : statusBadge3(r.status) },
    { id:'dept', label:'واحد', filter:true, sort:r=>r.department||'', text:r=>r.department||'', cell:r=>isKr(r) ? '' : (r.department||'—') },
  ];
  return pageShell({ title:'اهداف', tableKey:'okr', tools:`${dtToolsHtml('okr', cols)}<button class="btn" onclick="openObjectiveModal()">+ افزودن</button>`, body:`
  ${dentikTable('okr', { cols, list:OKR_OBJECTIVES, paging:false, emptyText:'هنوز هدفی تعریف نشده', rowClick:o=>`editObjective(${o.id})`,
    children:o=>openIds.includes(o.id) ? krsOf(o).map(k=>({ row:k, attrs:`onclick="editKrProgress(${k.id})"`, cls:'dt-click' })) : [],
    rowActions:(r, ch)=> ch ? '<td class="dt-actions"></td>' : `<td class="dt-actions" onclick="event.stopPropagation()"><button type="button" class="btn secondary small" onclick="openKrModal(${r.id})">+ KR</button></td>`, actionsWidth:70 })}
  ${okrKrTasksModalHtml()}
  ` });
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
  if(!await dkConfirm('این هدف حذف شود؟ (KRهای آن هم حذف می‌شوند)')) return;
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
  if(!await dkConfirm('این KR حذف شود؟')) return;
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
function setTasksViewTab(v){ state.tasksViewTab = v; render(); }
function calChevronSvg(dir){ return `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="${dir<0?'15 6 9 12 15 18':'9 6 15 12 9 18'}"/></svg>`; }
function calendarWorkToolsHtml(){
  if(!state.calPageDate) state.calPageDate = getCurrentPersianYMD();
  if(!state.calPageView) state.calPageView = 'week';
  const viewLabels = {day:'روز', week:'هفته', month:'ماه', agenda:'برنامه کاری'};
  return `
    ${dateFilterDropdownHtml('calJump', { single:true, label:calPageTitleLabel(), onPick:(from)=>{ if(from) state.calPageDate = {year:from.year, month:from.month, day:from.day}; } })}
    <span class="dt-right cal-navgrp"><button class="cal-nav-btn" onclick="calPageNavDate(-1)" title="قبلی">${calChevronSvg(1)}</button><button class="pg-ctl" onclick="calPageGoToday()" title="برو به امروز">امروز</button><button class="cal-nav-btn" onclick="calPageNavDate(1)" title="بعدی">${calChevronSvg(-1)}</button></span>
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
function doneTasksOpen(){ try{ return localStorage.getItem('dentik.doneTasksOpen')==='1'; }catch(e){ return false; } }
function toggleDoneTasksOpen(){ try{ localStorage.setItem('dentik.doneTasksOpen', doneTasksOpen()? '0' : '1'); }catch(e){} render(); }
function setTasksSearchQ(v){ state.tasksSearchQ = v; render(); }
/* منشأ هر تسک: جلسه، هدف، تکراری (از تقویم کار)، آزاد */
const TASK_ORIGINS = [['meeting','جلسه','n'],['objective','هدف','g'],['process','فرایند','a'],['free','آزاد','n']];
/* تکرار منشأ نیست: تسکِ تکرارشونده منشأ خودش (آزاد، جلسه، فرایند …) را دارد و فقط در جدول آیکون تکرار جلوی نامش می‌آید */
const taskIsRepeating = a => ['daily','weekly','monthly','yearly'].includes(a.scheduleType);
function taskOriginOf(a){
  if(a.originType==='meeting' || a.meetingId){ const m = MEETINGS.find(x=>+x.id===+a.meetingId); return { k:'meeting', l:'جلسه', t:'n', ref: m ? m.title : '' }; }
  if(a.originType==='objective' || a.krId){ const k = OKR_KRS.find(x=>+x.id===+a.krId); return { k:'objective', l:'هدف', t:'g', ref: k ? k.title : '' }; }
  if(a.originType==='process' || a.originType==='activity_process' || a.processId || a.sourceActivityId){
    const pr = a.processId && typeof PROCESSES!=='undefined' ? PROCESSES.find(x=>+x.id===+a.processId) : null, ac = !pr && a.sourceActivityId && typeof ACTIVITIES!=='undefined' ? ACTIVITIES.find(x=>+x.id===+a.sourceActivityId) : null;
    return { k:'process', l:'فرایند', t:'a', ref: pr ? pr.title : (ac ? ac.title : '') };
  }
  return { k:'free', l:'آزاد', t:'n', ref:'' };
}
function adminTaskRowHtml(a, doneMode){
  const overdue = !doneMode && isActionOverdue(a);
  const ownerNm = (userById(a.ownerId)||{}).fullName || '—';
  return `<div class="desk-row" onclick="openActionDetail(${a.id})">
    <div class="desk-row-line1">
      ${taskTickHtml(a)}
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
    /* تقویم هم مثل جدول‌ها ردیف اول استاندارد دارد: راست عنوان و فیلتر، چپ نمای روز/هفته/ماه و جابه‌جایی بازه */
    return pageShell({ title:'تسک‌ها', tabs:viewTabs, viewTabs, tableKey:'calendar', tools:`${calendarWorkToolsHtml()}<button class="btn" onclick="openMeetingActionModal()">+ تسک جدید</button>`,
      body: `<div class="dt-wrap cal-wrap"><div class="dt-card"><div class="dt-bar">${dtTitleHtml('تقویم', null)}<div class="dt-bar-r"><!--DT_PAGE_TOOLS--></div></div>${calendarWorkBodyHtml()}</div></div>` });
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
  /* جدول تمیز تسک‌ها (مثل پیش‌نمایش): تیک · تسک · منشأ · مرجع · مسئول · موعد · وضعیت؛ انجام‌شده‌ها خط‌خورده و ته جدول */
  const origin = taskOriginOf;
  const ownerNm = a => a.ownerId==='0' && a.queuePositionId ? `صف ${taskQueueName(a)}` : (userById(a.ownerId)||{}).fullName || '';
  const cols = [
    { id:'tick', label:'', width:44, clip:false, cell:a=>taskTickHtml(a) },
    { id:'title', label:'تسک', strong:true, sort:a=>a.title||a.description||'', text:a=>a.title||a.description||'', cell:a=>`<span class="tk-tcell"><span class="${a.status==='done'?'tk-done-t':''}">${a.title||a.description||''}</span>${taskIsRepeating(a) ? `<span class="tk-rep" title="تکرار شونده">${typeof SCH_ICO_REPEAT!=='undefined' ? SCH_ICO_REPEAT : ''}</span>` : ''}</span>` },
    { id:'origin', label:'منشأ', filter:'select', options:[['all','همهٔ منشأها'], ...TASK_ORIGINS.map(o=>[o[0], o[1]])], match:(a,v)=>origin(a).k===v, text:a=>origin(a).l, cell:a=>stPill(origin(a).l, origin(a).t) },
    { id:'ref', label:'مرجع', width:150, text:a=>origin(a).ref, cell:a=>origin(a).ref ? `<span class="fin-dim tk-ref" title="${String(origin(a).ref).replace(/"/g, '&quot;')}">${origin(a).ref}</span>` : '<span class="fin-dim">—</span>' },
    { id:'owner', label:'مسئول', filter:true, sort:ownerNm, text:ownerNm, cell:a=>ownerNm(a)||'—' },
    { id:'refer', label:'ارجاع', width:90, defaultHidden:true, filter:'select', options:[['all','همه'], ['yes','ارجاع‌شده']], match:(a, v)=>v==='yes' ? refHas(a.id) : !refHas(a.id), text:a=>refHas(a.id) ? 'ارجاع‌شده' : '', cell:a=>refHas(a.id) ? stPill('ارجاع‌شده', 'b') : '<span class="fin-dim">—</span>' },
    { id:'due', label:'موعد', width:190, text:a=>scheduleLabel(a), cell:a=>`<span class="num">${scheduleLabel(a)}</span>` },
    { id:'status', label:'وضعیت',
      sort:a=>a.status==='done' ? 2 : a.status==='in_progress' ? 1 : 0, text:a=>ACTION_STATUS_LABEL[a.status]||'',
      cell:a=>`<div class="tk-stcell"><span class="tk-st-slot">${a.ownerId==='0' && a.queuePositionId ? stPill('در صف','n') : taskStatusBtnHtml(a)}</span><span class="tk-late-slot">${a.status!=='done' && isActionOverdue(a) ? stPill('تأخیر','r') : ''}</span></div>` },
  ];
  /* باز‌ها در جدول اصلی؛ انجام‌شده‌ها در بخش بازشوی «انجام‌شده» زیر آن (آخرین انجام‌شده بالا) */
  const rows = list.filter(a=>a.status!=='done'), done = list.filter(a=>a.status==='done').sort((x, y)=>y.id - x.id), dOpen = doneTasksOpen();
  return pageShell({ title:'تسک‌ها', tabs:viewTabs, viewTabs, tableKey:'tasks',
    tools:`${dateFilterDropdownHtml('tasks', {time:true})}
      ${taskScopeSelectHtml('tasksScope')}${dtFilterSelectsHtml('tasks', cols)}
      <label class="pg-search ${state.tasksSearchQ?'has-val':''}" title="جست‌وجو"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input type="text" placeholder="جستجو" value="${(state.tasksSearchQ||'').replace(/"/g,'&quot;')}" oninput="setTasksSearchQ(this.value)"/></label>
      <button class="btn" onclick="openMeetingActionModal()">+ تسک جدید</button>`, body:`
    ${dentikTable('tasks', { cols, list:rows, cls:'tk-tbl', emptyText:'تسک بازی برای این فیلتر نیست', rowClick:a=>`openActionDetail(${a.id})` })}
    <button type="button" class="tk-done-h ${dOpen?'open':''}" onclick="toggleDoneTasksOpen()"><span class="tk-done-arr">${dOpen?'▾':'◂'}</span>انجام‌شده <span class="num fin-dim">${fmtNum(done.length)}</span></button>
    ${dOpen ? (done.length ? dentikTable('tasksDone', { cols, list:done, rowClick:a=>`openActionDetail(${a.id})` }) : '<div class="tf-note">تسک انجام‌شده‌ای در این بازه نیست</div>') : ''}
  ` });
}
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
  set('fm-'+channel, fmtMoney(t.salesAmount));
}
async function saveSheetData(){
  try{ await saveFunnelData(); showToast('اطلاعات ثبت شد'); }
  catch(e){ showToast('خطا در ثبت‌سازی: ' + (e.message||'')); }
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

