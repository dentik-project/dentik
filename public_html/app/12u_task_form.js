/* ======================= فرم تسک: مینیمال، شبیه نرم‌افزارهای To-Do =======================
   ظاهر مثل بقیهٔ فرم‌های ثبت: سربرگ و پایین با خط جدا، بدنهٔ سفید، فیلدهای طوسی ملایم، فاصلهٔ استاندارد
   • ردیف اول: عنوان (راست) و آیکون‌های اشتراک‌گذاری (پرینت/PDF)، تاریخچه، حذف و بستن (چپ)
   • مسئول، زمان (در تاریخ/تا تاریخ/در بازه) و تکرار (روزانه/ماهانه/سالیانه)؛ دو ردیف آخر از تقویم پیش‌فرض دنتیک (00c_schedule_parts.js)
   • تسک جدید: بدون یادداشت؛ مسئول و زمان خالی؛ مسئولِ انتخاب‌نشده با ذخیره = خود ثبت‌کننده
   • پروتکل: فیلدِ بسته با راهنما؛ با کلیک همان فیلد باز می‌شود (بدون برچسب جدا)
   • یادداشت: فیلد با آیکون ارسال، و زیرش فهرست یادداشت‌ها (نویسنده و تاریخ جلوی متن)
   • دکمهٔ ذخیره ندارد: «بستن» (و Esc و کلیک بیرون) ذخیره هم می‌کند
   • متن ریز پایین فرم فقط زنجیرهٔ «نفر تاریخ ← نفر تاریخ»؛ با کلیک روی آن تاریخچهٔ کامل باز می‌شود */
const TKF_ICO = {
  user:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="3.6"/><path d="M5 20c0-3.6 3.1-6 7-6s7 2.4 7 6"/></svg>',
  send:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg>',
  x:'<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  hist:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.8v4.7h4.7M12 7.5V12l3 2"/></svg>',
  print:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9V3.5h10V9M7 17H4.5v-6.5h15V17H17"/><rect x="7" y="14" width="10" height="6.5" rx="1"/></svg>',
  share:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/></svg>',
  cal:'<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>',
};
const tkfEsc = t => String(t===undefined||t===null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const tkfCurModal = () => String(state.meetingActionModal);
/* مسئولِ انتخاب‌شده در این فرم (تا ذخیره فقط در state می‌ماند) */
function tkfOwnerId(a){ return state.tkfOwnerFor===tkfCurModal() && state.tkfOwner!==undefined && state.tkfOwner!==null && state.tkfOwner!=='' ? String(state.tkfOwner) : (a ? String(a.ownerId) : ''); }
const tkfCanEdit = a => !a || perm('task.edit') || (state.authUser && (String(a.ownerId)===String(state.authUser.id) || String(a.createdBy)===String(state.authUser.id)));
function tkfOpenInit(){ state.tkfProto = false; state.tkfOwnerFor = null; state.tkfOwner = null; state.tkfPop = null; state.tkfOwnerQ = ''; state.tkfHist = false; state.tkfSchedSnap = null; }
function openMeetingActionModal(){ tkfOpenInit(); state.meetingActionModal = 'new'; delete state['ma2-dateCalPick']; resetScheduleField('ma2-sched'); render(); }
function editMeetingAction(id){ tkfOpenInit(); state.meetingActionModal = id; delete state['ma2-dateCalPick']; resetScheduleField('ma2-sched'); render(); }
/* جزئیات و ویرایش یک فرم‌اند */
function openActionDetail(id){ editMeetingAction(id); }
function closeActionDetail(){ closeMeetingActionModal(); }
function actionDetailModalHtml(){ return ''; }
function closeMeetingActionModal(){ state.meetingActionModal = null; state.tkfHist = false; state.actionOriginType = null; state.actionOriginId = null; state.tkfPop = null; resetScheduleField('ma2-sched'); render(); }

/* یادداشت‌ها و تاریخچهٔ تسک (meeting_action_logs) */
async function loadMeetingActionLogs(){
  try{
    const rows = await api('meeting_action_logs_list');
    MEETING_ACTION_LOGS = rows.map(l=>({ id:+l.id, actionId:l.action_id, year:l.year, month:l.month, day:l.day, note:l.note, userId:l.user_id ? String(l.user_id) : '', createdAt:l.created_at||'', deletedAt:l.deleted_at||'', deletedBy:l.deleted_by ? String(l.deleted_by) : '' }));
  }catch(e){ MEETING_ACTION_LOGS = MEETING_ACTION_LOGS || []; }
}
const tkfNotes = a => MEETING_ACTION_LOGS.filter(l=>+l.actionId===+a.id).slice().sort((x, y)=>y.id-x.id);
const tkfLiveNotes = a => tkfNotes(a).filter(l=>!tkfIsSys(l) && !l.deletedAt);
const tkfNoteDate = (l, withTime) => l.createdAt ? (()=>{ const f = isoToFaDateTime(l.createdAt); return `${f.date}${withTime && f.time ? ' ' + f.time : ''}`; })() : fmtDateShort(l.day, l.month, l.year);
const tkfIsSys = l => /^ارجاع از /.test(l.note||'');
const tkfCreator = a => { const cu = a.createdBy ? userById(a.createdBy) : null; return cu ? cu.fullName : tkfAutoBy(a); };
const tkfRefers = a => tkfNotes(a).filter(tkfIsSys).reverse();
const tkfReferParse = l => { const m = String(l.note).match(/^ارجاع از (.+?) به (.+?)(?: \(توسط (.+?)\))?(?: — (.*))?$/); return m ? { from:m[1], to:m[2], by:m[3]||'', note:m[4]||'' } : null; };
/* زنجیرهٔ ریز: «سازنده تاریخ ← نفر بعدی تاریخ ← …» */
/* تسکی که فرایند ساخته «فرایند»، تسک تقویم کار «خودکار» */
const tkfAutoBy = a => a.originType==='process' || a.originType==='activity_process' || a.processId ? 'فرایند' : a.sourceActivityId ? 'خودکار' : '';
function tkfChain(a){
  const cu = a.createdBy ? userById(a.createdBy) : null, out = [];
  const first = cu ? cu.fullName : tkfAutoBy(a);
  if(first || a.createdAt) out.push(`${first} ${a.createdAt ? isoToFaDateTime(a.createdAt).date : ''}`.trim());
  tkfRefers(a).forEach(l=>{ const r = tkfReferParse(l); if(r) out.push(`${r.to} ${tkfNoteDate(l)}`); });
  return out.join('  ←  ');
}
function tkfHistoryRows(a){
  const rows = [], cu = a.createdBy ? userById(a.createdBy) : null, who = id => ((id && userById(id)) || {}).fullName || '';
  rows.push({ d:a.createdAt ? (()=>{ const f = isoToFaDateTime(a.createdAt); return f.date + (f.time ? ' ' + f.time : ''); })() : '', t:`ایجاد توسط ${cu ? cu.fullName : (tkfAutoBy(a) || '—')}` });
  tkfNotes(a).slice().reverse().forEach(l=>{
    if(tkfIsSys(l)){ const r = tkfReferParse(l); rows.push({ d:tkfNoteDate(l, true), t: r ? `ارجاع از ${r.from} به ${r.to}${r.by ? ' (توسط ' + r.by + ')' : ''}${r.note ? ' — ' + r.note : ''}` : l.note }); }
    else rows.push({ d:tkfNoteDate(l, true), t:`یادداشت${who(l.userId) ? ' (' + who(l.userId) + ')' : ''}: ${l.note}`, del:l.deletedAt ? `پاک شد${who(l.deletedBy) ? ' توسط ' + who(l.deletedBy) : ''}` : '' });
  });
  return rows;
}
const tkfHistHtml = a => `<div class="tkf-hist">${tkfHistoryRows(a).map(r=>`<div class="${r.del ? 'del' : ''}"><span class="tkf-nm">${tkfEsc(r.d)}</span><span>${tkfEsc(r.t)}${r.del ? ` <em>(${tkfEsc(r.del)})</em>` : ''}</span></div>`).join('')}</div>`;
function tkfToggleHist(){ state.tkfHist = !state.tkfHist; render(); }
function tkfToggleShare(){ state.sfShare = state.sfShare==='tkf' ? null : 'tkf'; render(); }
function tkfPrint(id, mode){
  state.sfShare = null;
  const a = MEETING_ACTIONS.find(x=>x.id===id); if(!a){ render(); return; }
  const owner = userById(a.ownerId), def = taskDefinition(a);
  const notes = tkfLiveNotes(a).map(l=>`<li>${tkfEsc(l.note).replace(/\n/g, '<br>')} <small>(${tkfEsc(((l.userId && userById(l.userId))||{}).fullName||'')} ${tkfNoteDate(l, true)})</small></li>`).join('');
  const hist = tkfHistoryRows(a).map(r=>`<li>${tkfEsc(r.d)} — ${tkfEsc(r.t)}</li>`).join('');
  const html = (`<div dir="rtl" style="font-family:inherit"><h2 style="margin:0 0 8px">${tkfEsc(a.title)}</h2>
    <p>مسئول: ${tkfEsc(owner ? owner.fullName : '—')} · وضعیت: ${(TASK_ST.find(x=>x[0]===taskSt(a))||[])[1]||''}${a.scheduleType ? ' · زمان: ' + tkfEsc(scheduleLabel(a)) : ''}</p>
    ${def.protocol ? `<h4>پروتکل</h4><div>${protocolHtml(def.protocol)}</div>` : ''}
    ${notes ? `<h4>یادداشت‌ها</h4><ul>${notes}</ul>` : ''}<h4>تاریخچه</h4><ul>${hist}</ul></div>`);
  render();
  if(mode==='pdf') renderPdfFromHtml(html, `dentik-task-${a.id}.pdf`, 'portrait'); else printHtmlInPage(html);
}
async function tkfNoteDel(id){
  if(!await dkConfirm('این یادداشت پاک شود؟ (در تاریخچهٔ تسک می‌ماند)')) return;
  try{ await api('task_note_delete', {method:'POST', body:{ id }}); const l = MEETING_ACTION_LOGS.find(x=>x.id===id); if(l) l.deletedAt = tkfNowIso(); tkfPatchNotes(state.meetingActionModal); }
  catch(e){ alert(e.message||'پاک نشد'); }
}
function tkfShowProto(){ state.tkfProto = !state.tkfProto; render(); }
function tkfOwnerClear(){ state.tkfOwnerFor = tkfCurModal(); state.tkfOwner = ''; state.tkfPop = null; render(); }
/* کلیک بیرون از فیلدِ بازشده (مسئول، زمان/تکرار، منوی اشتراک‌گذاری) آن را می‌بندد. کلیک روی دکمهٔ فیلد دیگرِ همین فرم هم همان لحظه کار می‌کند؛
   کلیک روی جای خالی یا پس‌زمینه فقط فیلد را می‌بندد، نه خود فرم را */
document.addEventListener('click', e=>{
  if(!state.meetingActionModal || !e.target || !e.target.closest) return;
  const dateOpen = state['sc_ma2-schedOpen'], shareOpen = state.sfShare==='tkf';
  if(!state.tkfPop && !dateOpen && !shareOpen) return;
  const t = e.target, inPop = !!t.closest('.tkf-pop'), inDate = !!t.closest('.dt-datepop'), inShare = !!t.closest('.dt-moremenu, #tkf-share');
  let closed = false;
  if(state.tkfPop && !inPop && !t.closest('.tkf-own')){ state.tkfPop = null; closed = true; }
  if(dateOpen && !inDate && !t.closest('.sch-part')){ scCancelOpen('ma2-sched'); closed = true; }
  if(shareOpen && !inShare){ state.sfShare = null; closed = true; }
  if(!closed) return;
  if(!t.closest('.tkf-body button, .tkf-head button, .tkf-foot')){ e.stopPropagation(); e.preventDefault(); }
  render();
}, true);
function tkfGrow(el){ el.style.height = 'auto'; el.style.height = Math.max(el.scrollHeight, el.id==='ma2-desc' ? 68 : 42) + 'px'; }
/* بعد از هر رندر: عنوان به اندازهٔ متن فعلی، و فیلد پروتکل به اندازهٔ محتوایش (بدون اسکرول) */
function tkfAfterRender(){
  const t = document.getElementById('ma2-title'); if(t && t.parentNode && t.parentNode.dataset) t.parentNode.dataset.v = t.value || 'عنوان تسک';
  const d = document.getElementById('ma2-desc'); if(d) tkfGrow(d);
}

function tkfPop(k){ state.tkfPop = state.tkfPop===k ? null : k; if(k==='owner') state.tkfOwnerQ = ''; render(); if(k==='owner') setTimeout(()=>{ const i = document.getElementById('tkf-oq'); if(i) i.focus(); }, 0); }
function tkfOwnerPick(id){ state.tkfOwnerFor = tkfCurModal(); state.tkfOwner = String(id); state.tkfPop = null; render(); }
function tkfOwnerSearch(q){ state.tkfOwnerQ = q; const box = document.getElementById('tkf-olist'); if(box) box.innerHTML = tkfOwnerListHtml(); }
function tkfOwnerListHtml(){
  const q = srchNorm(state.tkfOwnerQ||''), cur = tkfOwnerId(state.meetingActionModal==='new' ? null : MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal));
  const L = APP_USERS.filter(u=>u.active && (!q || srchNorm(u.fullName).includes(q))).sort((a, b)=>a.fullName.localeCompare(b.fullName, 'fa'));
  return L.map(u=>`<button type="button" class="tkf-o ${String(u.id)===cur ? 'on' : ''}" onclick="tkfOwnerPick('${u.id}')">${tkfEsc(u.fullName)}</button>`).join('') || '<div class="fin-dim" style="padding:8px 10px;font-size:12px">کاربری پیدا نشد</div>';
}
/* یادداشت‌ها: لیست داخل همان کادرِ نوشتن است. ارسال خوش‌واکنش است: متن همان لحظه از کادر خالی و به لیست اضافه می‌شود (کمرنگ تا ثبت سرور)،
   تا پایان ارسال دکمه قفل است؛ هیچ رندر کاملی انجام نمی‌شود و دوباره‌زدن هم یادداشت دوباره نمی‌سازد. */
let TKF_SENDING = false;
const tkfNoteRowHtml = (l, me) => { const who = l.userId ? ((userById(l.userId)||{}).fullName||'') : '';
  return `<div class="tkf-n ${l.pending ? 'pending' : ''}"><div class="tkf-nb"><span class="tkf-nt">${tkfEsc(l.note).replace(/\n/g, '<br>')}</span> <span class="tkf-nm">${who ? tkfEsc(who) + ' · ' : ''}${l.pending ? 'در حال ارسال…' : tkfNoteDate(l)}</span></div>${!l.pending && (l.userId===me || perm('task.edit')) ? `<button type="button" class="tkf-nd" title="پاک کردن یادداشت" onclick="tkfNoteDel(${l.id})">${TKF_ICO.x}</button>` : ''}</div>`; };
function tkfNoteListHtml(a){ const me = state.authUser ? String(state.authUser.id) : ''; return tkfLiveNotes(a).map(l=>tkfNoteRowHtml(l, me)).join(''); }
function tkfPatchNotes(id){
  const a = MEETING_ACTIONS.find(x=>x.id===id), box = document.getElementById('tkf-nl'); if(!a || !box) return;
  const h = tkfNoteListHtml(a); box.innerHTML = h; box.style.display = h ? '' : 'none';
}
const tkfNowIso = () => { const d = new Date(), z = n=>String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth()+1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}`; };
async function tkfSendNote(id){
  if(id==='new' || TKF_SENDING) return;
  const el = document.getElementById('tkf-note'), text = el ? el.value.trim() : ''; if(!text) return;
  TKF_SENDING = true;
  const btn = document.getElementById('tkf-send'); if(btn) btn.disabled = true;
  el.value = ''; el.style.height = '';
  const tmp = { id:-Date.now(), actionId:id, year:'', month:'', day:'', note:text, userId:state.authUser ? String(state.authUser.id) : '', createdAt:tkfNowIso(), deletedAt:'', deletedBy:'', pending:true };
  MEETING_ACTION_LOGS.push(tmp); tkfPatchNotes(id);
  try{
    const r = await api('task_note_add', {method:'POST', body:{ id, text }});
    tmp.id = +r.id || tmp.id; tmp.pending = false;
  }catch(e){
    MEETING_ACTION_LOGS.splice(MEETING_ACTION_LOGS.indexOf(tmp), 1);
    const e2 = document.getElementById('tkf-note'); if(e2) e2.value = text;
    alert(e.message||'یادداشت ثبت نشد');
  }finally{
    TKF_SENDING = false; const b2 = document.getElementById('tkf-send'); if(b2) b2.disabled = false;
    tkfPatchNotes(id);
  }
}
function tkfNoteKey(ev, id){ if(ev.key==='Enter' && !ev.shiftKey){ ev.preventDefault(); if(id!=='new') tkfSendNote(id); } }
function tkfTitleKey(ev){ if(ev.key==='Enter'){ ev.preventDefault(); tkfClose(); } }

function meetingActionModalHtml(){
  if(!state.meetingActionModal) return '';
  const isEdit = state.meetingActionModal!=='new', mid = isEdit ? state.meetingActionModal : "'new'";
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
  const canOwner = !a || canReferTask(a) || (!a.ownerId || a.ownerId==='0');
  const ownerName = owner ? owner.fullName : (a && a.ownerId==='0' && a.queuePositionId ? `صف ${taskQueueName(a)}` : '');
  const desc = a ? (a.description||'') : '';
  const lockedWork = a && (a.status==='done' || !taskCap('report'));
  const schedOpts = { readOnly:ro, compact:false };
  const dateHtml = scheduleWhenHtml('ma2-sched', a, schedOpts), repeatHtml = scheduleRepeatHtml('ma2-sched', a, schedOpts);
  if(!state.tkfSchedSnap) state.tkfSchedSnap = JSON.stringify(readScheduleField('ma2-sched'));
  /* پروتکل: هنگام ثبت یک فیلد ساده است؛ هنگام اجرا (تسک ثبت‌شده) فقط آیکونِ کنار نام تسک است — بدون پروتکل غیرفعال، با پروتکل با کلیک نمایش می‌دهد */
  const protoText = a && def ? String(def.protocol||'') : '', hasProto = !!protoText.replace(/<[^>]*>/g, '').trim();
  const protoBox = a ? '' : `<textarea id="ma2-desc" class="tkf-fld tkf-desc-t" rows="2" placeholder="پروتکل، شرح، نحوه انجام و …" onfocus="tkfGrow(this)" oninput="tkfGrow(this)"></textarea>`;
  const protoBtn = a ? `<button type="button" class="tkf-pic ${state.tkfProto ? 'on' : ''}" ${hasProto ? 'onclick="tkfShowProto()" title="پروتکل"' : 'disabled title="این تسک پروتکل ندارد"'}>${ICO.protocol}</button>` : '';
  /* در اجرا پروتکل زیر همان عنوان باز می‌شود (نه فرم جدا) تا کاربر هم‌زمان ببیند و کار را انجام دهد */
  const protoView = a && state.tkfProto && hasProto ? `<div class="tk-proto tkf-protoview">${protocolHtml(protoText)}</div>` : '';
  /* برای تسک فرایندی: زیر پروتکل، فیلدها و بعد چک‌لیست (همان سبک مینیمال) */
  const fields = a && def && def.fields.length ? `<div class="tk-formfull tkf-blk">${formGridHtml('task', a.id, def.fields, fd.fieldValues, lockedWork)}</div>` : '';
  const checks = a && def && def.checklist.length ? `<div class="tkf-blk tkf-chk"><div class="tkf-sh">چک‌لیست <span class="num">${fmtNum(def.checklist.filter((_, i)=>fd.checklistDone[i]).length)}/${fmtNum(def.checklist.length)}</span></div>${checklistBlockHtml('task', a.id, def.checklist, fd.checklistDone, lockedWork)}</div>` : '';
  const noteRows = a ? tkfNoteListHtml(a) : '';
  const notes = !a ? '' : `<div class="tkf-nbox">
      <div class="tkf-nin"><textarea id="tkf-note" rows="3" placeholder="یادداشت، نتیجه، اقدامات، چالش‌ها و …" onkeydown="tkfNoteKey(event, ${mid})" oninput="this.style.height='auto';this.style.height=Math.max(66, Math.min(this.scrollHeight,140))+'px'"></textarea>
        <button type="button" id="tkf-send" class="tkf-send" title="ارسال" aria-label="ارسال" onclick="tkfSendNote(${a.id})">${TKF_ICO.send}</button></div>
      <div class="tkf-nl" id="tkf-nl" ${noteRows ? '' : 'style="display:none"'}>${noteRows}</div>
    </div>`;

  const shareBtn = a ? `<button type="button" id="tkf-share" class="sf-ico ${state.sfShare==='tkf' ? 'on' : ''}" title="اشتراک‌گذاری: پرینت، PDF" onclick="event.stopPropagation();tkfToggleShare()">${TKF_ICO.share}</button>${state.sfShare==='tkf' ? `<div data-align-form="left" data-down="1" class="row-menu-panel pg-select-menu dt-moremenu" data-align-start="1" data-btn-id="tkf-share" style="visibility:hidden" onclick="event.stopPropagation()"><button type="button" class="pg-select-item" onclick="tkfPrint(${a.id},'print')">${ICO.print}<span>پرینت</span></button><button type="button" class="pg-select-item" onclick="tkfPrint(${a.id},'pdf')">${ICO.pdfMin}<span>PDF</span></button></div>` : ''}` : '';
  const ib = (cls, title, onclick, svg) => `<button type="button" class="sf-ico ${cls}" title="${title}" aria-label="${title}" onclick="${onclick}">${svg}</button>`;
  const ownerDefault = a ? String(a.ownerId) : '';
  return `<div class="modal-bg" onclick="if(event.target===this)tkfClose()">
    <div class="modal tf-clean tkf tkf-new sf-center ${a ? 'tkf-edit' : ''}" data-sf="closeMeetingActionModal" onclick="event.stopPropagation()">
      <input type="hidden" id="ma2-origintype" value="${originType}"/><input type="hidden" id="ma2-origintarget" value="${originId||''}"/>
      <div class="sf-head"><div class="sf-row1 sf-row1c">
        <div class="sf-titlewrap tkf-tw">
          ${a ? `          <span class="tkf-cap">${a ? 'تسک' : 'ثبت تسک'}</span>
          ${a ? taskTickHtml(a) : ''}
          <span class="tkf-tsz" data-v="${tkfEsc((a && a.title) || 'عنوان تسک')}"><input id="ma2-title" class="tkf-title" ${ro ? 'readonly' : ''} placeholder="عنوان تسک" autocomplete="off" value="${tkfEsc(a ? (a.title||'') : '')}" oninput="this.parentNode.dataset.v=this.value||'عنوان تسک'" onkeydown="${isEdit ? '' : 'tkfTitleKey(event)'}"/></span>${protoBtn}
` : '<span class="sf-title">ثبت تسک</span>'}
        </div>
        <div class="sf-lgrp">
          ${a ? sfMoreHtml('tkf', [canReferTask(a) ? { ico:ICO.refer, label:'ارجاع به نفر دیگر', js:`openTaskRefer(${a.id})`, ord:20 } : null,
            { ico:HIST_ICO, label:'تاریخچه', js:'tkfToggleHist()', ord:70 },
            ...(typeof recActs==='function' ? recActs('تسک: ' + (a.title||''), 'task', a.id).slice(1) : []),
            canDeleteTask(a.id) ? { ico:ICO.trash, label:'حذف تسک', js:`deleteMeetingAction(${a.id})`, danger:true, ord:99 } : null], 1200) : ''}
          ${a ? shareBtn : ''}
          ${!ro ? `<button type="button" class="sf-saveico" disabled title="ثبت" aria-label="ثبت" onclick="tkfClose()"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>` : ''}
          ${ib('', 'بستن (بدون ذخیره)', 'closeMeetingActionModal()', TKF_ICO.x)}
        </div>
      </div>${a && protoView ? `<div class="tkf-hdesc">${protoView}</div>` : ''}</div>
      <div class="sf-body tkf-body tkf-std">
        ${a ? '' : `<div class="field"><label>عنوان</label><input id="ma2-title" class="tkf-title" placeholder="عنوان تسک" autocomplete="off" onkeydown="${isEdit ? '' : 'tkfTitleKey(event)'}"/></div>
        <div class="field"><label>پروتکل / شرح</label>${protoBox}</div>`}
        <div class="tkf-row3">
        <div class="tkf-line tkf-own">
          <label class="tkf-lbl">مسئول</label>
          <button type="button" id="tkf-owner-btn" class="tkf-bar tkf-bar-f" ${canOwner && !ro ? `onclick="event.stopPropagation();tkfPop('owner')"` : 'disabled'}>${TKF_ICO.user}${ownerName ? `<span class="tkf-val">${tkfEsc(ownerName)}</span>` : '<span class="tkf-hint">انتخاب مسئول</span>'}</button>
          ${canOwner && !ro && ownerId && String(ownerId)!==ownerDefault ? `<button type="button" class="tkf-clr" title="برگرداندن به مسئول قبلی" onclick="tkfOwnerClear()">${TKF_ICO.x}</button>` : ''}
          ${state.tkfPop==='owner' ? `<div class="row-menu-panel tkf-pop" data-down="1" data-btn-id="tkf-owner-btn" style="visibility:hidden" onclick="event.stopPropagation()"><input id="tkf-oq" class="tkf-oq" placeholder="جست‌وجوی کاربر…" autocomplete="off" value="${tkfEsc(state.tkfOwnerQ)}" oninput="tkfOwnerSearch(this.value)"/><div id="tkf-olist" class="tkf-ol">${tkfOwnerListHtml()}</div></div>` : ''}
        </div>
        <div class="tkf-line tkf-date"><label class="tkf-lbl">زمان</label>${dateHtml}</div>
        <div class="tkf-line tkf-date tkf-rep"><label class="tkf-lbl">تکرار</label>${repeatHtml}</div>
        </div>
        ${a && ((a.ownerId==='0' && a.queuePositionId) || a.rejectReason) ? taskWorkBarHtml(a) : ''}
        ${fields}${checks}${notes}
      </div>
      ${a && tkfCreator(a) ? `<div class="sf-histbar"><span class="tkf-meta">${tkfEsc(tkfCreator(a))}${a.createdAt ? ` <span class="num">${(()=>{ const f = isoToFaDateTime(a.createdAt); return tkfEsc(f.date + (f.time ? " " + f.time : "")); })()}</span>` : ""}</span></div>${state.tkfHist ? `<div class="tkf-histwrap">${tkfHistHtml(a)}</div>` : ''}` : ''}
    </div></div>`;
}

let TKF_BUSY = false;
/* «بستن» = ذخیره + بستن (فرم دکمهٔ ذخیره ندارد). فرم جدیدِ بدون عنوان فقط بسته می‌شود */
async function tkfClose(){
  if(TKF_BUSY || !state.meetingActionModal) return;
  const isEdit = state.meetingActionModal!=='new';
  const a = isEdit ? MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal) : null;
  const tEl = document.getElementById('ma2-title'), title = tEl ? tEl.value.trim() : '';
  if(!tEl || (a && !tkfCanEdit(a)) || (!a && !title)){ closeMeetingActionModal(); return; }
  if(!title){ alert('عنوان تسک را وارد کنید.'); tEl.focus(); return; }
  TKF_BUSY = true;
  try{ await saveMeetingActionModal(); } finally{ TKF_BUSY = false; }
}

async function saveMeetingActionModal(){
  const title = (document.getElementById('ma2-title')||{}).value.trim();
  if(!title){ alert('عنوان تسک را وارد کنید.'); return; }
  const isEdit = state.meetingActionModal!=='new';
  const existing = isEdit ? MEETING_ACTIONS.find(x=>x.id===state.meetingActionModal) : null;
  const originType = document.getElementById('ma2-origintype').value;
  const originTarget = originType==='none' ? null : document.getElementById('ma2-origintarget').value;
  const wantOwner = tkfOwnerId(existing);
  const ownerId = existing ? String(existing.ownerId) : (wantOwner || (state.authUser ? String(state.authUser.id) : ''));             /* تغییر مسئول در ویرایش با ارجاع (و ثبت در تاریخچه) */
  const ownerUser = APP_USERS.find(u=>String(u.id)===String(ownerId));
  const ownerChanged = !existing || String(existing.ownerId)!==String(ownerId);
  const department = ownerChanged ? ((ownerUser && ownerUser.department) || (existing && existing.department) || DEPARTMENTS[0]) : (existing.department || DEPARTMENTS[0]);
  const sched = readScheduleField('ma2-sched');
  const descEl = document.getElementById('ma2-desc');   /* فقط هنگام ثبت؛ در اجرا پروتکل قابل ویرایش نیست */
  const descVal = descEl ? descEl.value.trim() : null;
  const noteEl = document.getElementById('tkf-note'), noteText = noteEl ? noteEl.value.trim() : '';
  const wantRefer = !!existing && String(wantOwner)!==String(existing.ownerId) && +wantOwner;
  const changed = !existing || title!==(existing.title||'') || (descVal!==null && descVal!==(existing.description||'')) || JSON.stringify(sched)!==state.tkfSchedSnap;
  const body = Object.assign({
    originType: originType==='none' ? (existing? existing.originType : null) : originType,
    meetingId: originType==='meeting' ? originTarget : (existing? existing.meetingId : null),
    processId: originType==='process' ? originTarget : (existing? existing.processId : null),
    krId: originType==='objective' ? originTarget : (existing? existing.krId : null),
    sourceActivityId: existing ? existing.sourceActivityId : null,
    department, title,
    description: descVal!==null ? descVal : (existing ? existing.description : ''),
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
    let id = body.id;
    if(changed){ const res = await saveMeetingActionApi(body); if(!isEdit) id = res && res.id; }
    /* ارجاع و یادداشت همزمان؛ بعد فرم همان لحظه بسته می‌شود و فهرست‌ها پشت صحنه تازه می‌شوند (قبلاً بسته‌شدن منتظر دو بارگذاری پشت‌سرهم بود) */
    await Promise.all([
      wantRefer ? api('meeting_action_refer', {method:'POST', body:{ id, toUserId:+wantOwner, note:'' }}).catch(e=>{ alert(e.message||'تغییر مسئول انجام نشد'); }) : null,
      noteText && id ? api('task_note_add', {method:'POST', body:{ id, text:noteText }}).catch(e=>{ alert(e.message||'یادداشت ثبت نشد'); }) : null,
    ]);
    const dirty = changed || wantRefer || noteText;
    if(dirty) showToast(isEdit ? 'ثبت شد' : 'تسک اضافه شد');
    resetScheduleField('ma2-sched');
    state.meetingActionModal = null; state.actionOriginType = null; state.actionOriginId = null; state.tkfPop = null; state.tkfHist = false;
    render();
    if(dirty) Promise.all([loadMeetingActions(), loadMeetingActionLogs()]).then(render);
  }catch(e){ alert(e.message || 'خطا در ثبت تسک'); }
}
document.addEventListener('keydown', e=>{
  if(e.key!=='Escape' || e.defaultPrevented || !state.meetingActionModal || !document.querySelector('.modal.tkf')) return;
  if(document.querySelector('.row-menu-panel')) return;
  e.preventDefault(); if(state.tkfPop){ state.tkfPop = null; render(); } else tkfClose();
});
