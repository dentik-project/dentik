/* ======================= فرم اجرای فرایند (همان طراحی بخش آزمایشی) =======================
   راست: فهرست مراحل با شماره / ✓ و مسئول؛ چپ: مرحلهٔ انتخاب‌شده — عنوان، مسئول و مهلت، پروتکل (جمع‌شده)،
   «فرم ‹نام›» (بی فرم = یادداشت)، چک‌لیست (فقط اگر دارد) و دکمهٔ «انجام شد و مرحلهٔ بعد».
   دادهٔ اجرا همان ACTIVITY_RUN_STEPS است (ذخیره، ارجاع به تسک و همگام‌سازی مثل قبل). */
function runHasContent(idx){ const s = ACTIVITY_RUN_STEPS[idx]; if(!s) return false; const d = runStepDef(s);
  return d.fields.length > 0 || defChecklist(d).length > 0 || !!String(d.protocol||'').replace(/<[^>]*>/g,'').trim(); }
function runRailIdx(){
  const n = ACTIVITY_RUN_STEPS.length; if(n <= 1) return [0];
  const L = []; if(runHasContent(0)) L.push(0); for(let i = 1; i < n; i++) L.push(i); return L;
}
function runSel(){
  const key = `${state.activityRunModal}:${state.activityRunLogId||'draft'}`, L = runRailIdx();
  if(state.runSelKey!==key){ state.runSelKey = key; const first = L.find(i=>i>0 && !computeStepDone(ACTIVITY_RUN_STEPS[i])); state.runSel = first!==undefined ? first : L[0]; }
  if(!L.includes(state.runSel)) state.runSel = L[0];
  return state.runSel;
}
function runPick(i){ state.runSel = i; render(); }
function unifiedRunFormHtml(a){
  const isDraft = !!state.activityRunIsDraft;
  const d = state.activityRunStartDate, dateLabel = d ? fmtDateShort(d.day, d.month, d.year) : '';
  const steps = ACTIVITY_RUN_STEPS, multi = steps.length > 1, L = runRailIdx(), sel = runSel();
  const real = steps.slice(1), nDone = real.filter(computeStepDone).length, pct = real.length ? Math.round(100 * nDone / real.length) : 0;
  const who = s => { const u = s && s.assignedUserId ? APP_USERS.find(x=>String(x.id)===String(s.assignedUserId)) : null; return u ? u.fullName : ''; };
  const rail = L.map(i=>{ const s = steps[i], done = i>0 && computeStepDone(s);
    return `<button type="button" class="bp-rstep ${i===sel?'sel':''} ${done?'done':''}" onclick="runPick(${i})"><span class="bp-dot">${i===0 ? 'i' : done ? '✓' : fmtNum(L.filter(x=>x>0).indexOf(i)+1)}</span>
      <span class="bp-rt">${i===0 ? 'اطلاعات اولیه' : runEsc(s.title)}${i>0 && who(s) ? `<i class="bp-rwho">${runEsc(who(s))}</i>` : ''}</span></button>`; }).join('');
  const runName = state.activityRunTitle || dateLabel;
  const head = `<div class="bp-runh"><input id="tk-run-title" class="bp-title" value="${runEsc(state.activityRunTitle||'')}" placeholder="${runEsc(a.title)}" onblur="setActivityRunTitle(this.value)"/>
    ${multi ? `<span class="bp-prog big" title="${fmtNum(nDone)} از ${fmtNum(real.length)} مرحله"><i style="width:${pct}%"></i></span><span class="num fin-dim" style="font-size:12px">${fmtNum(nDone)}/${fmtNum(real.length)}</span>` : ''}</div>`;
  const panel = runPanelHtml(sel, a, multi);
  return stdFormHtml({ entity:a.title, isEdit:!isDraft, name:runName, width: multi ? 1040 : 660, stayOpen:true,
    status: isDraft ? null : { value:state.activityRunStatus, onchange:'setActivityRunStatus(this.value)', extra: (typeof servicesProcess==='function' && servicesProcess() && servicesProcess().id===a.id) ? RUN_STATUS_EXTRA : null },
    onSave: isDraft ? 'startDraftActivityRun()' : 'saveActivityRunForm()', saveLabel: isDraft ? 'شروع' : null, onClose:'closeActivityRunModal',
    onDelete: (!isDraft && state.activityRunLogId && canDeleteRun()) ? `deleteProcessRun(${state.activityRunLogId})` : null,
    after: actRunStepProtocolModalHtml(), body:`<div class="bp-run tk-body-clean">${head}
      ${multi ? `<div class="bp-split"><nav class="bp-rail">${rail}</nav><section class="bp-panel">${panel}</section></div>` : `<section class="bp-panel">${panel}</section>`}
      ${typeof svcActionsHtml==='function' ? svcActionsHtml() : ''}</div>` });
}
const runEsc = x => String(x===undefined||x===null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function runToggleProto(stepId, el){
  state.runProtoOpen = state.runProtoOpen===stepId ? null : stepId;
  const d = ACTIVITY_RUN_STEPS.find(x=>x.id===stepId); const def = d ? runStepDef(d) : null;
  if(state.runProtoOpen && def && def.protocol && typeof protoMarkRead==='function') protoMarkRead('act:' + stepId, def.protocol);
  render();
}
function runPanelHtml(idx, a, multi){
  const s = ACTIVITY_RUN_STEPS[idx]; if(!s) return '<div class="fin-dim">این فرایند مرحله ندارد.</div>';
  const isDraft = !!state.activityRunIsDraft, def = runStepDef(s), items = defChecklist(def), task = idx===0 ? null : referredTask(s);
  const svcK = typeof svcStepKind==='function' ? svcStepKind(s) : '';
  const fieldsHtml = svcK ? svcStepDocsHtml(svcK) : task
    ? (def.fields.length ? formGridHtml('task', task.id, def.fields, taskFormData(task).fieldValues, true) : '')
    : def.fields.length ? formGridHtml('run', idx, def.fields, s.fieldValues||{}, false)
    : `<textarea class="run-note" onblur="setActivityRunStepNote(${idx},this.value)" placeholder="یادداشت…" ${runReadOnly() ? 'disabled' : ''}>${runEsc(s.note||'')}</textarea>`;
  const checks = task ? taskFormData(task).checklistDone : (s.checklistDone||[]), nDone = items.filter((x, i)=>checks[i]).length;
  const checklistHtml = task ? checklistBlockHtml('task', task.id, items, checks, true) : checklistBlockHtml('run', idx, items, checks, false);
  const done = idx>0 && computeStepDone(s);
  const dueLabel = s.dueDay ? fmtDateShort(s.dueDay, s.dueMonth, s.dueYear) : '';
  const canRefer = perm('run.refer') && state.activityRunStatus==='in_progress' && !isDraft;
  const tools = idx===0 ? '' : `<div class="bp-stools">
      ${dateFilterDropdownHtml(`rundue_${idx}`, { single:true, compact:true, title:'مهلت انجام', label:dueLabel, labelHasValue:!!s.dueDay, onPick:(from)=>{ setRunStepDueDate(idx, from); } })}
      ${runStepAssigneeHtml(idx, s)}
      ${task ? `<button type="button" class="icon-only-btn bp-refer on" title="ارجاع‌شده — ${ACTION_STATUS_LABEL[task.status]||''} (مشاهدهٔ تسک)" onclick="referRunStep(${idx})">${ICO.refer}</button>`
        : canRefer && !s.manualDone ? `<button type="button" class="icon-only-btn bp-refer" title="ارجاع این مرحله به‌صورت تسک" onclick="referRunStep(${idx})">${ICO.refer}</button>` : ''}</div>`;
  const formTitle = svcK ? (svcK==='invoice' ? 'فاکتور خدمات' : 'دریافت') : def.fields.length ? `فرم ${idx===0 ? runShortLabel(state.activityRunModal) : s.title}` : 'یادداشت';
  const hasProto = !!String(def.protocol||'').replace(/<[^>]*>/g,'').trim(), protoOpen = hasProto && state.runProtoOpen===s.id;
  const protoBtn = hasProto ? `<button type="button" class="sf-pico ${protoOpen ? 'on' : ''}" title="پروتکل" onclick="runToggleProto(${s.id}, this)">${ICO.protocol}</button>` : '';
  const proto = protoOpen ? `<div class="sf-protobox" style="margin:0 0 10px"><div class="tk-proto">${protocolHtml(def.protocol)}</div></div>` : '';
  const next = ACTIVITY_RUN_STEPS.findIndex((x, i)=>i>idx && !computeStepDone(x));
  const outs = idx===0 || isDraft || runReadOnly() ? (idx===0 && multi && !isDraft && runRailIdx().length>1 ? `<div class="bp-outs"><button type="button" class="btn secondary" onclick="runPick(${runRailIdx()[1]})">مرحلهٔ اول ›</button></div>` : '')
    : `<div class="bp-outs">${done ? `<button type="button" class="btn secondary" onclick="toggleUnifiedRunStep(${idx})">برگرداندن به انجام‌نشده</button>${next>0 ? `<button type="button" class="btn" onclick="runPick(${next})">مرحلهٔ بعد ›</button>` : ''}`
      : `<button type="button" class="btn" onclick="runDoneNext(${idx})">${next>0 ? 'انجام شد و مرحلهٔ بعد' : 'انجام شد'}</button>`}${typeof hrRunOutsHtml==='function' ? hrRunOutsHtml(idx, a) : ''}</div>`;
  return `<div class="bp-sh"><div><div class="bp-st">${idx===0 ? runEsc(multi ? 'اطلاعات اولیه' : a.title) : runEsc(s.title)}${protoBtn}${done ? ` ${stPill('انجام شد','g')}` : ''}</div></div>${tools}</div>
    ${s.blocked && s.rejected ? `<div class="tf-note tf-keep">دلیل رد: ${runEsc(s.rejected)} — مسئول دیگری انتخاب و دوباره ارجاع دهید.</div>` : ''}
    ${s.returnedNote && !s.manualDone ? `<div class="tf-note tf-keep">برگشت از گام بعد: ${runEsc(s.returnedNote)}</div>` : ''}
    ${proto}
    <div class="bp-block"><div class="bp-bh">${formTitle}</div>${fieldsHtml}</div>
    ${items.length ? `<div class="bp-block"><div class="bp-bh">چک‌لیست <span class="num">${fmtNum(nDone)}/${fmtNum(items.length)}</span></div>${checklistHtml}</div>` : ''}
    ${outs}`;
}
async function runDoneNext(idx){
  await toggleUnifiedRunStep(idx);
  const next = ACTIVITY_RUN_STEPS.findIndex((x, i)=>i>idx && !computeStepDone(x));
  if(next>0) state.runSel = next;
  if(typeof hrAfterStepDone==='function') await hrAfterStepDone(idx);
  render();
}
