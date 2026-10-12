/* ======================= ارجاع تسک به نفر دیگر =======================
   مسئول هر تسک (یا کسی که ویرایش تسک‌ها را دارد) تسک باز را با یک توضیح به همکار دیگری می‌سپارد؛ مسئول عوض می‌شود و
   «ارجاع از … به …» در سوابق همان تسک می‌ماند. دکمه: آیکون ارجاع در سربرگ فرم تسک (همان جای پرینت و حذف). */
const canReferTask = a => !!a && !!state.authUser && a.status!=='done' && (String(a.ownerId)===String(state.authUser.id) || hasPerm('meetingActionsAdmin__edit') || state.authUser.roleId==='admin');
const taskReferBtn = a => canReferTask(a) ? `<button type="button" class="sf-ico" title="ارجاع به نفر دیگر" onclick="openTaskRefer(${a.id})">${ICO.refer}</button>` : '';
function openTaskRefer(id){ sfForgetInputs('closeTaskRefer'); state.taskRefer = { id:+id }; render(); }
function closeTaskRefer(){ state.taskRefer = null; render(); }
function taskReferFormHtml(){
  const R = state.taskRefer; if(!R) return '';
  const a = MEETING_ACTIONS.find(x=>+x.id===R.id); if(!a){ state.taskRefer = null; return ''; }
  const users = APP_USERS.filter(u=>u.active && String(u.id)!==String(a.ownerId)).sort((x, y)=>x.fullName.localeCompare(y.fullName, 'fa'));
  const owner = (userById(a.ownerId)||{}).fullName || '—';
  return stdFormHtml({ entity:'ارجاع تسک', isEdit:true, name:a.title||a.description||'', width:460, z:1300, noPrint:true, saveLabel:'ارجاع',
    onSave:'saveTaskRefer()', onClose:'closeTaskRefer', body:`
    <div class="field"><label>مسئول فعلی</label><div class="tf-static">${owner}</div></div>
    <div class="field"><label>ارجاع به</label>${mkSelectHtml('tr-to', users.map(u=>[u.id, u.fullName]), '', 'انتخاب همکار')}</div>
    <div class="field"><label>توضیح ارجاع</label><textarea id="tr-note" rows="3" placeholder="مثلاً: لطفاً پیگیری تماس با مشتری را انجام دهید"></textarea></div>
    <div class="de-hint">مسئول تسک عوض می‌شود و ارجاع با همین توضیح در سوابق تسک ثبت می‌شود.</div>` });
}
async function saveTaskRefer(){
  const R = state.taskRefer; if(!R) return true;
  const to = (document.getElementById('tr-to')||{}).value || '', note = ((document.getElementById('tr-note')||{}).value || '').trim();
  if(!to){ alert('همکاری را که تسک به او ارجاع می‌شود انتخاب کنید.'); return false; }
  try{
    await api('meeting_action_refer', {method:'POST', body:{ id:R.id, toUserId:+to, note }});
    const a = MEETING_ACTIONS.find(x=>+x.id===R.id); if(a) a.ownerId = String(to);
    state.taskRefer = null;
    await Promise.all([loadMeetingActions(), loadMeetingActionLogs()]);
    showToast(`تسک به ${(userById(to)||{}).fullName||'همکار'} ارجاع شد`); render();
    return true;
  }catch(e){ alert(e.message||'ارجاع انجام نشد'); return false; }
}
