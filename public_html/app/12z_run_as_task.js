/* ======================= فعالیت و تسک یکی است =======================
   فرایند تک‌مرحله‌ای: «اجرا» همان تسک کارتابل مسئول را می‌سازد و همان فرم تسک را باز می‌کند (پروتکل، فیلدها و چک‌لیست فعالیت فقط اگر داشت
   در همان فرم می‌آیند)؛ در موعد هم سرور همین تسک را می‌سازد. اگر فعالیت یک فرم خود نرم‌افزار دارد (مثلاً «جلسه»)، تسکش به‌جای فرم تسک
   همان فرم را باز می‌کند و با ثبت آن فرم، تسک انجام‌شده می‌شود. فرایند چندمرحله‌ای مثل قبل با فرم اجرا کار می‌کند. */
const taskAppForm = a => { const act = a && a.sourceActivityId ? ACTIVITIES.find(x=>x.id===a.sourceActivityId) : null; return act && act.appForm ? APP_STEP_FORMS.find(f=>f.key===act.appForm) || null : null; };
function openAppFormForTask(a, f){
  state.mtFromTask = a.id;
  if(f.key==='meeting'){
    state.mtPrefill = { title:a.title || '', dept:a.department || '' };
    openMeetingModal();
  } else window.eval(f.open);
}
/* باز کردن یک تسک: فرم خودِ نرم‌افزار اگر فعالیتش دارد، وگرنه فرم تسک */
function editMeetingAction(id){
  const a = MEETING_ACTIONS.find(x=>String(x.id)===String(id)), f = a && a.status!=='done' ? taskAppForm(a) : null;
  if(f){ openAppFormForTask(a, f); return; }
  state.mtFromTask = null;
  tkfOpenInit(); state.meetingActionModal = id; delete state['ma2-dateCalPick']; resetScheduleField('ma2-sched'); render();
}
function openActionDetail(id){ editMeetingAction(id); }
async function startActivityRun(processId, campaignId, forceNew){
  const act = ACTIVITIES.find(x=>x.id===processId);
  if(act && !campaignId && !act.parentId && !isMultiStageProcess(act) && sortedSteps(act.id).length===0 && !PROCESS_RUN_PAGES_HAS(processId)){
    try{
      const r = await api('activity_task_now', {method:'POST', body:{ activityId:processId }});
      await loadMeetingActions(); render();
      editMeetingAction(r.id);
    }catch(e){ alert(e.message || 'تسک ساخته نشد'); }
    return;
  }
  const inProgress = forceNew ? null : ACTIVITY_LOGS.filter(l=>l.activityId===processId && l.result).map(l=>{
    let d = {}; try{ d = runNormalizeSteps(JSON.parse(l.result||'{}')); }catch(e){}
    return { log:l, data:d };
  }).find(x=>x.data && (x.data.status==='in_progress' || x.data.status==='revisit') && (x.data.campaignId||null)===(campaignId||null));
  if(inProgress){ openActivityRunLog(inProgress.log.id); return; }
  openUnifiedRunDraft(processId, campaignId);
}
/* فرایندهایی که صفحهٔ اجرای اختصاصی دارند (فرم خدمات، نظرسنجی، کمپین، …) همچنان با فرم اجرای خودشان کار می‌کنند */
function PROCESS_RUN_PAGES_HAS(id){ try{ return Object.values(PROCESS_RUN_PAGES).some(c=>{ try{ const p = c.getProc && c.getProc(); return !!p && +p.id===+id; }catch(e){ return false; } }); }catch(e){ return false; } }
