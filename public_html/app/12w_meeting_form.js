/* ======================= فرم جلسه (نسخهٔ جدید) =======================
   حاضرین: کادر کوچک با نام‌های انتخاب‌شده کنار هم؛ کلیک = لیست قابل جست‌وجو (پنل سطح‌بدنه) و تیک هر نام آن را اضافه/کم می‌کند.
   تسک‌ها: بعد از خلاصهٔ جلسه همان‌جا تعریف می‌شوند (عنوان + مسئول)؛ با ذخیرهٔ جلسه ساخته و به همین جلسه وصل می‌شوند. */
function mtInit(m){ state.mtAtt = m ? (m.attendees||[]).map(String) : []; state.mtTasks = []; state.mtPop = false; state.mtQ = ''; }
function openMeetingModal(){ mtInit(null); state.meetingModal = 'new'; render(); }
function editMeeting(id){ mtInit(MEETINGS.find(x=>x.id===id)); state.meetingModal = id; render(); }
function closeMeetingModal(){ state.mtPrefill = null; state.mtFromTask = null; state.meetingModal = null; state.mtPop = false; state.mtAtt = null; state.mtTasks = []; render(); }
const mtEsc = s => String(s==null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function mtPopToggle(){ state.mtPop = !state.mtPop; state.mtQ = ''; render(); if(state.mtPop) setTimeout(()=>{ const i = document.getElementById('mt-q'); if(i) i.focus(); }, 0); }
function mtToggleUser(id){ id = String(id); const a = state.mtAtt || (state.mtAtt = []), i = a.indexOf(id); if(i>=0) a.splice(i, 1); else a.push(id); mtRefreshAtt(); }
function mtSearch(q){ state.mtQ = q; const box = document.getElementById('mt-list'); if(box) box.innerHTML = mtListHtml(); }
function mtListHtml(){
  const q = srchNorm(state.mtQ||''), on = new Set(state.mtAtt||[]);
  const L = APP_USERS.filter(u=>u.active && (!q || srchNorm(u.fullName).includes(q))).sort((a, b)=>(on.has(String(b.id)) - on.has(String(a.id))) || a.fullName.localeCompare(b.fullName, 'fa'));
  return L.map(u=>`<label class="mt-o ${on.has(String(u.id)) ? 'on' : ''}"><input type="checkbox" ${on.has(String(u.id)) ? 'checked' : ''} onchange="mtToggleUser('${u.id}')"/><span>${mtEsc(u.fullName)}</span></label>`).join('') || '<div class="fin-dim" style="padding:8px 10px;font-size:12px">کاربری پیدا نشد</div>';
}
function mtChipsHtml(){
  return (state.mtAtt||[]).map(id=>{ const u = userById(+id) || userById(id); return u ? `<span class="mt-chip">${mtEsc(u.fullName)}<i class="mt-x" title="حذف" onclick="event.stopPropagation();mtToggleUser('${id}')">×</i></span>` : ''; }).join('');
}
/* فقط خود فیلد حاضرین و لیست باز را تازه می‌کند (تایپ‌شده‌های بقیهٔ فرم دست نمی‌خورد) */
function mtRefreshAtt(){
  const chips = document.getElementById('mt-chips'); if(chips) chips.innerHTML = mtChipsHtml() || '<span class="mt-hint">کسی انتخاب نشده</span>';
  const list = document.getElementById('mt-list'); if(list) list.innerHTML = mtListHtml();
}
function mtTaskAdd(){ mtHarvestTasks(); (state.mtTasks = state.mtTasks || []).push({ title:'', ownerId:state.authUser ? String(state.authUser.id) : '' }); render(); setTimeout(()=>{ const e = [...document.querySelectorAll('.mt-ttl')].pop(); if(e) e.focus(); }, 0); }
function mtTaskDel(i){ mtHarvestTasks(); state.mtTasks.splice(i, 1); render(); }
function mtHarvestTasks(){ (state.mtTasks||[]).forEach((t, i)=>{ const a = document.getElementById('mt-t-'+i), o = document.getElementById('mt-o-'+i); if(a) t.title = a.value; if(o) t.ownerId = o.value; }); }
function meetingModalHtml(){
  if(!state.meetingModal) return '';
  const isEdit = state.meetingModal!=='new';
  const m = isEdit ? MEETINGS.find(x=>x.id===state.meetingModal) : null;
  if(isEdit && !m){ state.meetingModal = null; return ''; }
  if(!state.mtAtt) mtInit(m);
  const today = getCurrentPersianYMD();
  const mYear = m&&m.year? m.year : today.year, mMonth = m&&m.month? m.month : today.month, mDay = m&&m.day? m.day : today.day;
  const users = APP_USERS.filter(u=>u.active).sort((a, b)=>a.fullName.localeCompare(b.fullName, 'fa'));
  const done = m ? MEETING_ACTIONS.filter(a=>a.meetingId===m.id) : [];
  const nt = state.mtTasks || [];
  return stdFormHtml({ recordId: m? m.id : null, entity:'جلسه', isEdit:isEdit, name:m? (m.title||'') : '', formKey:'meeting', width:560, onSave:`saveMeetingModal()`, onClose:'closeMeetingModal', onDelete:m? `deleteMeeting(${m.id})` : null, body:`
      <div class="field"><label>عنوان جلسه</label><input id="mt-title" value="${m?mtEsc(m.title):mtEsc((state.mtPrefill||{}).title)}" placeholder="مثلاً: جلسهٔ هفتگی بازاریابی"/></div>
      <div class="sf-row"><div class="field"><label>تاریخ جلسه</label>${calendarPopupHtml('mt-date', mYear, mMonth, mDay)}</div>
      <div class="field"><label>واحد</label><select id="mt-dept">${DEPARTMENTS.map(d=>`<option ${(m ? m.department : (state.mtPrefill||{}).dept)===d?'selected':''}>${d}</option>`).join('')}</select></div></div>
      <div class="field"><label>حاضرین</label>
        <button type="button" id="mt-att-btn" class="mt-att" onclick="event.stopPropagation();mtPopToggle()"><span id="mt-chips" class="mt-chips">${mtChipsHtml() || '<span class="mt-hint">کسی انتخاب نشده</span>'}</span><span class="mt-caret">▾</span></button>
        ${state.mtPop ? `<div class="row-menu-panel mt-pop" data-down="1" data-btn-id="mt-att-btn" style="visibility:hidden" onclick="event.stopPropagation()"><input id="mt-q" class="tkf-oq" placeholder="جست‌وجوی نام…" autocomplete="off" value="${mtEsc(state.mtQ)}" oninput="mtSearch(this.value)"/><div id="mt-list" class="tkf-ol">${mtListHtml()}</div></div>` : ''}
      </div>
      <div class="field"><label>خلاصهٔ جلسه</label><textarea id="mt-summary" style="height:90px">${m?mtEsc(m.summary):''}</textarea></div>
      <div class="field"><label>تسک‌های جلسه</label>
        <div class="mt-tasks">
          ${done.map(a=>`<div class="mt-trow done" onclick="openActionDetail(${a.id})"><span class="mt-tt">${mtEsc(a.title||a.description)}</span><span class="mt-to">${mtEsc((userById(a.ownerId)||{}).fullName||'—')}</span>${actionStatusBadge(a.status)}</div>`).join('')}
          ${nt.map((t, i)=>`<div class="mt-trow"><input id="mt-t-${i}" class="mt-ttl" value="${mtEsc(t.title)}" placeholder="عنوان تسک" onkeydown="if(event.key==='Enter'){event.preventDefault();mtTaskAdd()}"/>
            <select id="mt-o-${i}" class="mt-tos">${users.map(u=>`<option value="${u.id}" ${String(u.id)===String(t.ownerId) ? 'selected' : ''}>${mtEsc(u.fullName)}</option>`).join('')}</select>
            <i class="mt-tx" title="حذف" onclick="mtTaskDel(${i})">×</i></div>`).join('')}
          <span class="mt-tadd" role="button" onclick="mtTaskAdd()">+ تسک تازه</span>
        </div>
      </div>` });
}
async function saveMeetingModal(){
  const day = document.getElementById('cal-date-day-mt-date').value.trim();
  if(!day){ alert('روز جلسه را وارد کنید.'); return; }
  mtHarvestTasks();
  const body = {
    year: document.getElementById('cal-date-year-mt-date').value,
    month: document.getElementById('cal-date-month-mt-date').value,
    day: fmtNum(parseFa(day)),
    department: document.getElementById('mt-dept').value,
    title: document.getElementById('mt-title').value,
    attendees: (state.mtAtt||[]).join(','),
    summary: document.getElementById('mt-summary').value,
  };
  const isEdit = state.meetingModal!=='new';
  if(isEdit) body.id = state.meetingModal;
  const tasks = (state.mtTasks||[]).filter(t=>String(t.title||'').trim());
  try{
    const res = await saveMeetingApi(body);
    const mid = isEdit ? state.meetingModal : (res && res.id);
    for(const t of tasks){
      const ou = APP_USERS.find(u=>String(u.id)===String(t.ownerId));
      await saveMeetingActionApi({ originType:'meeting', meetingId:mid, processId:null, krId:null, sourceActivityId:null, department:(ou && ou.department) || body.department, title:t.title.trim(), description:'', protocol:'', checklist:'', kpi:'', ownerId:String(t.ownerId), observerId:'', stepOrder:null, status:'pending', scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', schTime:'' });
    }
    showToast(isEdit? 'جلسه به‌روزرسانی شد' : 'جلسه ثبت شد');
    const fromTask = state.mtFromTask; state.mtFromTask = null; state.mtPrefill = null;
    state.meetingModal = null; state.mtAtt = null; state.mtTasks = []; state.mtPop = false;
    /* جلسه‌ای که از روی تسکِ یک فرایند ثبت شد، همان تسک را انجام‌شده می‌کند */
    if(fromTask && !isEdit){ try{ await setTaskStatus(fromTask, 'done'); }catch(e){} }
    await Promise.all([loadMeetings(), tasks.length ? loadMeetingActions() : null]);
    if(!isEdit && res && res.id) state.meetingExpandedId = res.id;
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت جلسه'); }
}
/* کلیک بیرون از لیست حاضرین فقط همان لیست را می‌بندد، نه خود فرم را */
document.addEventListener('click', e=>{
  if(!state.mtPop || !state.meetingModal || !e.target || !e.target.closest) return;
  if(e.target.closest('.mt-pop, #mt-att-btn')) return;
  state.mtPop = false;
  if(!e.target.closest('.modal button, .sf-foot')){ e.stopPropagation(); e.preventDefault(); }
  render();
}, true);
