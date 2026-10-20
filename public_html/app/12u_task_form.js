/* ======================= فرم تسک: مینیمال، شبیه نرم‌افزارهای To-Do =======================
   یک فرم برای ثبت و ویرایش (و جزئیات):
   • ردیف اول: عنوان (برای کسی که ویرایش دارد همان‌جا قابل‌ویرایش؛ بدون برچسب) + آیکون زمان انجام (تقویم) + آیکون مسئول (فهرست قابل‌جست‌وجو)
   • «شرح» = دستورالعمل: بازشونده، پیش‌فرض بسته؛ خالی بودن یعنی فقط راهنما در خود فیلد
   • ارجاع جدا ندارد: عوض‌کردن مسئول همان ارجاع است و در تاریخچه (یادداشت‌ها) ثبت می‌شود
   • بعد از ایجاد: بخش یادداشت مثل گفتگوی آنلاین (فیلد با آیکون ارسال داخلش) و فهرست یادداشت‌ها با تاریخ ریز
   • ایجادکننده و زمان ایجاد (و آخرین ارجاع) متن خیلی ریز پایین فرم */
const TKF_ICO = {
  user:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/></svg>',
  send:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  x:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};
const tkfEsc = t => String(t===undefined||t===null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const tkfCurModal = () => String(state.meetingActionModal);
/* مسئولِ انتخاب‌شده در این فرم (تا ذخیره فقط در state می‌ماند) */
function tkfOwnerId(a){ return state.tkfOwnerFor===tkfCurModal() && state.tkfOwner!==undefined && state.tkfOwner!==null ? String(state.tkfOwner) : (a ? String(a.ownerId) : (state.authUser ? String(state.authUser.id) : '')); }
const tkfCanEdit = a => !a || perm('task.edit') || (state.authUser && (String(a.ownerId)===String(state.authUser.id) || String(a.createdBy)===String(state.authUser.id)));
function tkfOpenInit(){ state.tkfOwnerFor = null; state.tkfOwner = null; state.tkfPop = null; state.tkfOwnerQ = ''; state.tkfDescOpen = false; }
function openMeetingActionModal(){ tkfOpenInit(); state.meetingActionModal = 'new'; delete state['ma2-dateCalPick']; resetScheduleField('ma2-sched'); render(); }
function editMeetingAction(id){ tkfOpenInit(); state.meetingActionModal = id; delete state['ma2-dateCalPick']; resetScheduleField('ma2-sched'); render(); }
/* جزئیات و ویرایش یک فرم‌اند */
function openActionDetail(id){ editMeetingAction(id); }
function closeActionDetail(){ closeMeetingActionModal(); }
function actionDetailModalHtml(){ return ''; }
function closeMeetingActionModal(){ state.meetingActionModal = null; state.actionOriginType = null; state.actionOriginId = null; state.tkfPop = null; resetScheduleField('ma2-sched'); render(); }

/* یادداشت‌ها و تاریخچهٔ تسک (meeting_action_logs) */
async function loadMeetingActionLogs(){
  try{
    const rows = await api('meeting_action_logs_list');
    MEETING_ACTION_LOGS = rows.map(l=>({ id:+l.id, actionId:l.action_id, year:l.year, month:l.month, day:l.day, note:l.note, userId:l.user_id ? String(l.user_id) : '', createdAt:l.created_at||'' }));
  }catch(e){ MEETING_ACTION_LOGS = MEETING_ACTION_LOGS || []; }
}
const tkfNotes = a => MEETING_ACTION_LOGS.filter(l=>+l.actionId===+a.id).slice().sort((x, y)=>y.id-x.id);
const tkfNoteDate = l => l.createdAt ? (()=>{ const f = isoToFaDateTime(l.createdAt); return `${f.date}${f.time ? ' ' + f.time : ''}`; })() : fmtDateShort(l.day, l.month, l.year);
/* ارجاعِ آخر از متن تاریخچه: «ارجاع از A به B (توسط C)» */
function tkfLastRefer(a){
  const l = tkfNotes(a).find(x=>/^ارجاع از .+ به .+/.test(x.note||'')); if(!l) return '';
  const m = String(l.note).match(/^ارجاع از (.+?) به (.+?)(?: \(توسط (.+?)\))?(?: — |$)/);
  return m ? `ارجاع به ${m[2]}${m[3] ? ' توسط ' + m[3] : ''} · ${tkfNoteDate(l)}` : '';
}

function tkfPop(k){ state.tkfPop = state.tkfPop===k ? null : k; if(k==='owner') state.tkfOwnerQ = ''; render(); if(k==='owner') setTimeout(()=>{ const i = document.getElementById('tkf-oq'); if(i) i.focus(); }, 0); }
function tkfOwnerPick(id){ state.tkfOwnerFor = tkfCurModal(); state.tkfOwner = String(id); state.tkfPop = null; render(); }
function tkfOwnerSearch(q){ state.tkfOwnerQ = q; const box = document.getElementById('tkf-olist'); if(box) box.innerHTML = tkfOwnerListHtml(); }
function tkfOwnerListHtml(){
  const q = srchNorm(state.tkfOwnerQ||''), cur = tkfOwnerId(state.meetingActionModal==='new' ? null : MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal));
  const L = APP_USERS.filter(u=>u.active && (!q || srchNorm(u.fullName).includes(q))).sort((a, b)=>a.fullName.localeCompare(b.fullName, 'fa'));
  return L.map(u=>`<button type="button" class="tkf-o ${String(u.id)===cur ? 'on' : ''}" onclick="tkfOwnerPick('${u.id}')">${tkfEsc(u.fullName)}</button>`).join('') || '<div class="fin-dim" style="padding:8px 10px;font-size:12px">کاربری پیدا نشد</div>';
}
async function tkfSendNote(id){
  const el = document.getElementById('tkf-note'); const text = el ? el.value.trim() : ''; if(!text) return;
  try{ await api('task_note_add', {method:'POST', body:{ id, text }}); el.value = ''; await loadMeetingActionLogs(); render(); }
  catch(e){ alert(e.message||'یادداشت ثبت نشد'); }
}
function tkfNoteKey(ev, id){ if(ev.key==='Enter' && !ev.shiftKey){ ev.preventDefault(); tkfSendNote(id); } }
function tkfTitleKey(ev){ if(ev.key==='Enter'){ ev.preventDefault(); saveMeetingActionModal(); } }

function meetingActionModalHtml(){
  if(!state.meetingActionModal) return '';
  const isEdit = state.meetingActionModal!=='new';
  const a = isEdit ? MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal) : null;
  if(isEdit && !a){ state.meetingActionModal = null; return ''; }
  const meeting = (state.actionOriginType==='meeting' && state.actionOriginId) ? MEETINGS.find(m=>m.id===state.actionOriginId) : null;
  let originType = 'none', originId = null;
  if(a){ originType = a.originType || 'none'; originId = a.meetingId || a.processId || a.krId || null; }
  else if(state.actionOriginType){ originType = state.actionOriginType; originId = state.actionOriginId; }
  else if(meeting){ originType = 'meeting'; originId = meeting.id; }
  const canEdit = tkfCanEdit(a), ro = !canEdit;
  const def = a ? taskDefinition(a) : null, step = a ? taskSourceStep(a) : null, fd = a ? taskFormData(a) : null;
  const ownerId = tkfOwnerId(a), owner = userById(ownerId);
  const canOwner = !a || canReferTask(a) || (!a.ownerId || a.ownerId==='0') ;
  const ownerName = owner ? owner.fullName : (a && a.ownerId==='0' && a.queuePositionId ? `صف ${taskQueueName(a)}` : '');
  const desc = a ? (a.description||'') : '';
  const descOpen = !!state.tkfDescOpen;
  const guide = 'دستورالعمل: نحوهٔ انجام، نتیجهٔ نهایی قابل‌قبول، فرمت، اندازه، ساختار خروجی و …';
  const meta = a ? [`ایجاد: ${taskCreatorLabel(a) || '—'}`, tkfLastRefer(a)].filter(Boolean).join('  ←  ') : '';
  const checks = a && def && def.checklist.length ? `<div class="tkf-sec"><div class="tkf-sh">چک‌لیست <span class="num">${fmtNum(def.checklist.filter((_, i)=>fd.checklistDone[i]).length)}/${fmtNum(def.checklist.length)}</span></div>${checklistBlockHtml('task', a.id, def.checklist, fd.checklistDone, a.status==='done' || !taskCap('report'))}</div>` : '';
  const fields = a && def && def.fields.length ? `<div class="tkf-sec tk-formfull">${formGridHtml('task', a.id, def.fields, fd.fieldValues, a.status==='done' || !taskCap('report'))}</div>` : '';
  const notes = a ? `<div class="tkf-sec tkf-notes">
      <div class="sc-comp"><div class="sc-field"><textarea id="tkf-note" rows="1" placeholder="یادداشت…" onkeydown="tkfNoteKey(event, ${a.id})" oninput="this.style.height='auto';this.style.height=Math.min(this.scrollHeight,110)+'px'"></textarea>
        <button type="button" class="sc-send" title="ارسال" aria-label="ارسال" onclick="tkfSendNote(${a.id})">${TKF_ICO.send}</button></div></div>
      <div class="tkf-nl">${tkfNotes(a).map(l=>{ const sys = /^ارجاع از /.test(l.note||''), who = l.userId ? ((userById(l.userId)||{}).fullName||'') : '';
        return `<div class="tkf-n ${sys ? 'sys' : ''}"><div class="tkf-nt">${tkfEsc(l.note).replace(/\n/g, '<br>')}</div><div class="tkf-nm">${who ? tkfEsc(who) + ' · ' : ''}${tkfNoteDate(l)}</div></div>`; }).join('') || ''}</div>
    </div>` : '';
  const protoBox = step && def.protocol
    ? `<div class="tk-proto tkf-proto">${protocolHtml(def.protocol)}</div>`
    : `<textarea id="ma2-desc" class="tkf-desc-t" rows="4" ${ro ? 'readonly' : ''} placeholder="${guide}">${tkfEsc(desc)}</textarea>`;
  return `<div class="modal-bg" onclick="if(event.target===this)closeMeetingActionModal()">
    <div class="modal tkf" data-sf="closeMeetingActionModal" onclick="event.stopPropagation()">
      <input type="hidden" id="ma2-origintype" value="${originType}"/><input type="hidden" id="ma2-origintarget" value="${originId||''}"/>
      <div class="tkf-top">
        ${a ? taskTickHtml(a) : ''}
        <input id="ma2-title" class="tkf-title" ${ro ? 'readonly' : ''} placeholder="عنوان تسک" autocomplete="off" value="${tkfEsc(a ? (a.title||'') : '')}" onkeydown="${isEdit ? '' : 'tkfTitleKey(event)'}"/>
        <div class="tkf-ctl tkf-date">${ro ? `<span class="tkf-lbl">${a && a.scheduleType ? scheduleLabel(a) : ''}</span>` : scheduleFieldHtml('ma2-sched', a, { types:TASK_SCHEDULE_TYPES })}</div>
        <div class="tkf-ctl tkf-own">
          <button type="button" class="tkf-ic" ${canOwner && !ro ? `onclick="event.stopPropagation();tkfPop('owner')"` : 'disabled'} title="مسئول">${TKF_ICO.user}<span>${tkfEsc(ownerName||'مسئول')}</span></button>
          ${state.tkfPop==='owner' ? `<div class="tkf-pop" onclick="event.stopPropagation()"><input id="tkf-oq" class="tkf-oq" placeholder="جست‌وجوی کاربر…" autocomplete="off" value="${tkfEsc(state.tkfOwnerQ)}" oninput="tkfOwnerSearch(this.value)"/><div id="tkf-olist" class="tkf-ol">${tkfOwnerListHtml()}</div></div>` : ''}
        </div>
        <button type="button" class="tkf-x" title="بستن" onclick="closeMeetingActionModal()">${TKF_ICO.x}</button>
      </div>
      <details class="tkf-desc" ${descOpen ? 'open' : ''} ontoggle="state.tkfDescOpen=this.open"><summary>شرح</summary>${protoBox}</details>
      ${a && a.ownerId==='0' && a.queuePositionId ? taskWorkBarHtml(a) : (a && a.rejectReason ? taskWorkBarHtml(a) : '')}
      ${checks}${fields}${notes}
      <div class="tkf-foot">
        ${a && canDeleteTask(a.id) ? `<button type="button" class="tkf-del" title="حذف" onclick="deleteMeetingAction(${a.id})">${ICO.trash}</button>` : '<span></span>'}
        ${ro ? '' : `<button type="button" class="btn" onclick="saveMeetingActionModal()">${isEdit ? 'ذخیره' : 'افزودن'}</button>`}
      </div>
      ${meta ? `<div class="tkf-meta">${tkfEsc(meta)}</div>` : ''}
    </div></div>`;
}

async function saveMeetingActionModal(){
  const title = (document.getElementById('ma2-title')||{}).value.trim();
  if(!title){ alert('عنوان تسک را وارد کنید.'); return; }
  const isEdit = state.meetingActionModal!=='new';
  const existing = isEdit ? MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal) : null;
  const originType = document.getElementById('ma2-origintype').value;
  const originTarget = originType==='none' ? null : document.getElementById('ma2-origintarget').value;
  const wantOwner = tkfOwnerId(existing);
  const ownerId = existing ? String(existing.ownerId) : wantOwner;             /* تغییر مسئول در ویرایش با ارجاع (و ثبت در تاریخچه) */
  const ownerUser = APP_USERS.find(u=>String(u.id)===String(ownerId));
  const ownerChanged = !existing || String(existing.ownerId)!==String(ownerId);
  const department = ownerChanged ? ((ownerUser && ownerUser.department) || (existing && existing.department) || DEPARTMENTS[0]) : (existing.department || DEPARTMENTS[0]);
  const sched = readScheduleField('ma2-sched');
  const descEl = document.getElementById('ma2-desc');
  const body = Object.assign({
    originType: originType==='none' ? (existing? existing.originType : null) : originType,
    meetingId: originType==='meeting' ? originTarget : (existing? existing.meetingId : null),
    processId: originType==='process' ? originTarget : (existing? existing.processId : null),
    krId: originType==='objective' ? originTarget : (existing? existing.krId : null),
    sourceActivityId: existing ? existing.sourceActivityId : null,
    department, title,
    description: descEl ? descEl.value : (existing ? existing.description : ''),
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
    const res = await saveMeetingActionApi(body);
    const id = isEdit ? body.id : (res && res.id);
    if(isEdit && String(wantOwner)!==String(existing.ownerId) && +wantOwner){
      try{ await api('meeting_action_refer', {method:'POST', body:{ id, toUserId:+wantOwner, note:'' }}); }catch(e){ alert(e.message||'تغییر مسئول انجام نشد'); }
    }
    showToast(isEdit ? 'ذخیره شد' : 'تسک اضافه شد');
    const keepOpen = !isEdit && id;      /* بعد از ایجاد همین فرم با بخش یادداشت باز می‌ماند */
    resetScheduleField('ma2-sched');
    await Promise.all([loadMeetingActions(), loadMeetingActionLogs()]);
    if(keepOpen){ state.actionOriginType = null; state.actionOriginId = null; editMeetingAction(id); return; }
    state.meetingActionModal = null; state.actionOriginType = null; state.actionOriginId = null; state.tkfPop = null;
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تسک'); }
}
document.addEventListener('keydown', e=>{
  if(e.key!=='Escape' || e.defaultPrevented || !state.meetingActionModal || !document.querySelector('.modal.tkf')) return;
  if(document.querySelector('.row-menu-panel')) return;
  e.preventDefault(); if(state.tkfPop){ state.tkfPop = null; render(); } else closeMeetingActionModal();
});
