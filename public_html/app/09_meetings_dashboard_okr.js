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

