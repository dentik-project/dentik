/* ======================= جزئیات فرایند / مرحله: چهار باکس زیر هم =======================
   مشخصات (فرم خود فعالیت) ← دستورالعمل (پروتکل) ← فرم (فیلدها) ← چک‌لیست.
   هر باکس پایینی دو گزینهٔ کنار هم دارد: جست‌وجو و اتصال به یک مورد موجود بانک، یا عنوان (پیش‌فرض = عنوان فعالیت) و ذخیره به‌عنوان مورد جدید بانک.
   فرایند چندمرحله‌ای: باکس‌های پایینی فهرست مراحل را با مورد متصل هر مرحله نشان می‌دهند (کلیک = جزئیات همان مرحله). */
const PD_KINDS = {
  protocol: { label:'دستورالعمل', bank:'پروتکل', icon:()=>ICO.protocol, list:()=>PROTOCOLS, cur:a=>protocolById(a.protocolId) },
  form: { label:'فرم', bank:'فرم', icon:()=>ICO.form, list:()=>CUSTOM_FORMS, cur:a=> a.formId ? CUSTOM_FORMS.find(f=>f.id===String(a.formId)) : null },
  checklist: { label:'چک‌لیست', bank:'چک‌لیست', icon:()=>ICO.checklist, list:()=>CHECKLISTS, cur:a=>checklistById(a.checklistId) },
};
const pdEsc = x => String(x===undefined||x===null?'':x).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function pdIsStaged(a){ return a && !a.parentId && ((state.activityModal===a.id && state.acStageMode ? state.acStageMode : a.runMode)==='staged' || sortedSteps(a.id).length>0); }
function pdWrap(a, spec){
  if(!a) return spec;
  if(pdIsStaged(a)) return `<div class="pd-stack"><section class="pd-box"><div class="pd-head"><span class="pd-ico">${ICO.edit}</span><span>مشخصات</span></div>${spec}</section>${pdStepsHtml(a)}</div>`;
  const boxes = ['protocol','form','checklist'].map(k=>pdBoxHtml(a, k)).join('');
  return `<div class="pd-stack"><section class="pd-box"><div class="pd-head"><span class="pd-ico">${ICO.edit}</span><span>مشخصات</span></div>${spec}</section>${boxes}</div>`;
}
function pdBoxHtml(a, kind){
  const K = PD_KINDS[kind];
  const head = extra => `<div class="pd-head"><span class="pd-ico">${K.icon()}</span><span>${K.label}</span>${extra||''}</div>`;
  if(isMultiStageProcess(a)){
    const rows = sortedSteps(a.id).map(st=>{ const c = K.cur(st);
      return `<button type="button" class="pd-steprow" onclick="pdOpenStep(${st.id})"><span>${pdEsc(st.title)}</span><i>${c? pdEsc(c.title) : '—'}</i></button>`; }).join('');
    return `<section class="pd-box">${head()}<div class="pd-steps">${rows}</div></section>`;
  }
  const cur = K.cur(a);
  const unlink = cur ? `<span class="pd-linked" title="${K.bank} متصل">${pdEsc(cur.title)}</span><button type="button" class="pd-unlink" title="جدا کردن ${K.bank}" onclick="pdUnlink('${kind}',${a.id})">جدا کردن</button>` : '';
  const pick = `<div class="pd-opts">
      <div class="pd-pick"><input class="pd-search" id="pd-q-${kind}-${a.id}" autocomplete="off" data-no-value-restore placeholder="جست‌وجو در ${K.bank}‌های موجود…"
        onfocus="pdSearch('${kind}',${a.id},this)" oninput="pdSearch('${kind}',${a.id},this)" onkeydown="if(event.key==='Escape')this.blur()"/><div class="pd-list" id="pd-l-${kind}-${a.id}"></div></div>
      <div class="pd-new"><input id="pd-t-${kind}-${a.id}" value="${pdEsc(a.title)}" placeholder="عنوان ${K.bank} جدید"/>
        <button type="button" class="btn small" title="ذخیره به‌عنوان ${K.bank} جدید در بانک و اتصال به همین ${a.parentId? 'مرحله' : 'فرایند'}" onclick="pdCreate('${kind}',${a.id})">ذخیره در بانک</button></div>
    </div>`;
  return `<section class="pd-box">${head(unlink)}${pick}${pdContentHtml(a, kind, cur)}</section>`;
}
function pdContentHtml(a, kind, cur){
  if(kind==='protocol'){
    const body = cur ? cur.body : (a.protocol||'');
    if(!body.replace(/<[^>]+>/g,'').trim()) return cur ? `<div class="pd-empty">متن پروتکل خالی است — <button type="button" class="pd-link" onclick="pdEditProtocol(${a.id})">نوشتن متن</button></div>` : '';
    return `<div class="pd-content pd-proto">${protocolHtml(body)}</div>${cur? `<div class="pd-foot"><button type="button" class="pd-link" onclick="pdEditProtocol(${a.id})">ویرایش متن</button></div>` : ''}`;
  }
  if(kind==='form'){
    const fields = activityFormFields(a);
    const types = Object.entries(FIELD_TYPE_LABEL).map(([k,v])=>`<option value="${k}">${v}</option>`).join('');
    return `${fields.length? `<div class="pd-content pd-fields">${fields.map(f=>`<div class="pd-field"><span>${pdEsc(f.label)}${f.required?'<b>*</b>':''}</span><i>${FIELD_TYPE_LABEL[f.type]||f.type}</i></div>`).join('')}</div>` : ''}
      <div class="pd-add"><input id="pd-fl-${a.id}" placeholder="فیلد جدید…" onkeydown="if(event.key==='Enter'){event.preventDefault();pdAddField(${a.id});}"/>
        <select id="pd-ft-${a.id}">${types}</select>
        <button type="button" class="btn small" onclick="pdAddField(${a.id})">افزودن</button>
        <button type="button" class="pd-link" onclick="pdDesignForm(${a.id})">طراحی فرم</button></div>`;
  }
  const items = checklistItems(a);
  return `${items.length? `<div class="pd-content pd-checks">${items.map(it=>`<div class="pd-check"><span class="pd-dot"></span>${pdEsc(it.text)}</div>`).join('')}</div>` : ''}
    <div class="pd-add"><input id="pd-ck-${a.id}" placeholder="مورد جدید چک‌لیست…" onkeydown="if(event.key==='Enter'){event.preventDefault();pdAddCheck(${a.id});}"/>
      <button type="button" class="btn small" onclick="pdAddCheck(${a.id})">افزودن</button>
      ${cur? `<button type="button" class="pd-link" onclick="pdEditChecklist(${a.id})">ویرایش</button>` : ''}</div>`;
}
function pdAct(id){ return ACTIVITIES.find(x=>x.id===id); }
function pdOpenStep(id){ editActivity(id); }
function pdSearch(kind, id, el){
  const K = PD_KINDS[kind], a = pdAct(id), list = document.getElementById(`pd-l-${kind}-${id}`); if(!a || !list) return;
  const q = el.value.trim(), cur = K.cur(a);
  const items = K.list().filter(x=>(!cur || x.id!==cur.id) && (!q || (x.title||'').includes(q))).slice(0, 60);
  list.innerHTML = items.length ? items.map(x=>`<button type="button" class="pd-item" onmousedown="event.preventDefault()" onclick="pdPick('${kind}',${id},'${x.id}')">${pdEsc(x.title)}</button>`).join('')
    : `<div class="pd-none">${q? 'موردی پیدا نشد' : `${K.bank}ی در بانک نیست`}</div>`;
  list.classList.add('open');
}
document.addEventListener('mousedown', e=>{ document.querySelectorAll('.pd-list.open').forEach(l=>{ if(!l.parentElement.contains(e.target)) l.classList.remove('open'); }); }, true);
async function pdLink(kind, a, bankId){
  if(kind==='form') await setActivityForm(a.id, bankId); else await setTargetLink({type:'activity', id:a.id}, kind, bankId);
}
async function pdPick(kind, id, bankId){
  const a = pdAct(id); if(!a) return;
  try{ await pdLink(kind, a, bankId); showToast(`${PD_KINDS[kind].bank} متصل شد`); render(); }
  catch(e){ alert(e.message||'خطا در اتصال'); }
}
async function pdUnlink(kind, id){
  const a = pdAct(id); if(!a) return;
  if(!confirm(`${PD_KINDS[kind].bank} از «${a.title}» جدا شود؟ (در بانک می‌ماند)`)) return;
  try{ await pdLink(kind, a, ''); showToast('جدا شد'); render(); }catch(e){ alert(e.message||'خطا'); }
}
/* مورد جدید بانک با عنوان واردشده؛ محتوای فعلی (متن پروتکل قدیمی، فیلدها، موارد چک‌لیست) هم در آن کپی می‌شود */
async function pdCreate(kind, id){
  const a = pdAct(id); if(!a) return;
  const title = ((document.getElementById(`pd-t-${kind}-${id}`)||{}).value||'').trim();
  if(!title){ alert('عنوان را وارد کنید.'); return; }
  try{
    let res;
    if(kind==='protocol') res = await saveProtocolApi({ title, body: activityProtocol(a) });
    else if(kind==='form') res = await api('custom_forms_save', {method:'POST', body:{ title, fields: activityFormFields(a) }});
    else res = await api('checklists_save', {method:'POST', body:{ title, items: checklistItems(a).map(it=>({text:it.text})) }});
    if(!res || !res.id) throw new Error('خطا در ذخیره');
    await pdLink(kind, a, String(res.id));
    showToast(`${PD_KINDS[kind].bank} «${title}» در بانک ذخیره و متصل شد`);
    render();
  }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function pdEditProtocol(id){ const a = pdAct(id); if(a) openProtocolBankModal(a.protocolId||null, {type:'activity', id}); }
function pdEditChecklist(id){ const a = pdAct(id); if(a) openChecklistForm(a.checklistId||null, {type:'activity', id}); }
function pdDesignForm(id){ openFieldBuilder(id); }
async function pdAddField(id){
  const a = pdAct(id); if(!a) return;
  const el = document.getElementById('pd-fl-'+id), label = el ? el.value.trim() : '';
  if(!label){ if(el) el.focus(); return; }
  const type = (document.getElementById('pd-ft-'+id)||{}).value || 'short_text';
  const field = mapBuilderField({ label, type });
  const cf = PD_KINDS.form.cur(a);
  try{
    if(cf) await api('custom_forms_save', {method:'POST', body:{ id:cf.id, title:cf.title, fields:[...cf.fields, field] }});
    else{ const res = await api('custom_forms_save', {method:'POST', body:{ title:a.title, fields:[...activityFormFields(a), field] }}); if(res && res.id) await setActivityForm(a.id, String(res.id)); }
    await loadActivities(); render();
    setTimeout(()=>{ const n = document.getElementById('pd-fl-'+id); if(n){ n.value = ''; n.focus(); } }, 30);
  }catch(e){ alert(e.message||'خطا در افزودن فیلد'); }
}
async function pdAddCheck(id){
  const a = pdAct(id); if(!a) return;
  const el = document.getElementById('pd-ck-'+id), text = el ? el.value.trim() : '';
  if(!text){ if(el) el.focus(); return; }
  const c = PD_KINDS.checklist.cur(a);
  const items = [...checklistItems(a).map(it=>({text:it.text})), {text}];
  try{
    if(c) await api('checklists_save', {method:'POST', body:{ id:c.id, title:c.title, items }});
    else{ const res = await api('checklists_save', {method:'POST', body:{ title:a.title, items }}); if(res && res.id) await setTargetLink({type:'activity', id:a.id}, 'checklist', String(res.id)); }
    await loadActivities(); render();
    setTimeout(()=>{ const n = document.getElementById('pd-ck-'+id); if(n){ n.value = ''; n.focus(); } }, 30);
  }catch(e){ alert(e.message||'خطا در افزودن مورد'); }
}

/* ---- فرایند چندمرحله‌ای: مراحل به‌صورت تب در راست، و برای مرحلهٔ انتخاب‌شده مشخصات مرحله + سه باکس در چپ ---- */
function pdStepsHtml(a){
  const steps = sortedSteps(a.id);
  if(!steps.some(st=>st.id===state.pdStepId)) state.pdStepId = steps.length ? steps[0].id : null;
  const cur = steps.find(st=>st.id===state.pdStepId);
  const arrow = d => `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="${d<0?'6 15 12 9 18 15':'6 9 12 15 18 9'}"/></svg>`;
  const tabs = steps.map((st, i)=>`<div class="pd-stab ${st.id===state.pdStepId?'on':''}" onclick="pdSelectStep(${st.id})">
      <span class="pd-snum num">${fmtNum(i+1)}</span><span class="pd-stitle">${pdEsc(st.title)}</span>
      <span class="pd-stools" onclick="event.stopPropagation()">
        <button type="button" title="بالا بردن" ${i===0?'disabled':''} onclick="pdMoveStep(${a.id},${st.id},-1)">${arrow(-1)}</button>
        <button type="button" title="پایین آوردن" ${i===steps.length-1?'disabled':''} onclick="pdMoveStep(${a.id},${st.id},1)">${arrow(1)}</button>
        <button type="button" title="حذف مرحله" onclick="pdDeleteStep(${st.id})">${ICO.trash}</button>
      </span></div>`).join('');
  return `<div class="pd-split">
    <aside class="pd-stabs"><div class="pd-stabs-h">مراحل <span class="num">${fmtNum(steps.length)}</span></div>${tabs || '<div class="pd-empty">هنوز مرحله‌ای ندارد</div>'}
      <div class="pd-addstep"><input id="pd-newstep-${a.id}" placeholder="عنوان مرحلهٔ جدید…" onkeydown="if(event.key==='Enter'){event.preventDefault();pdAddStep(${a.id});}"/><button type="button" class="btn small" onclick="pdAddStep(${a.id})">+ مرحله</button></div></aside>
    <div class="pd-spane">${cur ? pdStepPaneHtml(cur) : '<div class="pd-box pd-empty">برای افزودن، عنوان مرحله را بنویسید و «+ مرحله» را بزنید.</div>'}</div>
  </div>`;
}
function pdStepPaneHtml(st){
  const users = APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${st.ownerRoleId===u.id?'selected':''}>${pdEsc(u.fullName)}</option>`).join('');
  return `<div class="pd-stack"><section class="pd-box"><div class="pd-head"><span class="pd-ico">${ICO.edit}</span><span>مشخصات مرحله</span>
      <button type="button" class="pd-link" style="margin-inline-start:auto" title="زمان انجام و همهٔ تنظیمات مرحله" onclick="pdStepMore(${st.id})">زمان‌بندی و بیشتر</button></div>
    <div class="pd-sfields"><input id="pd-st-title-${st.id}" value="${pdEsc(st.title)}" placeholder="عنوان مرحله" onchange="pdSaveStep(${st.id})"/>
      <select id="pd-st-owner-${st.id}" onchange="pdSaveStep(${st.id})"><option value="">صاحب پرونده</option>${users}</select></div>
    <label class="fin-check pd-spar"><input type="checkbox" id="pd-st-par-${st.id}" ${st.parallelPrev?'checked':''} onchange="pdSaveStep(${st.id})"/> هم‌زمان با مرحلهٔ قبل</label></section>
    ${['protocol','form','checklist'].map(k=>pdBoxHtml(st, k)).join('')}</div>`;
}
function pdSelectStep(id){ state.pdStepId = id; render(); }
async function pdSaveStep(id){
  const st = pdAct(id); if(!st) return;
  const title = ((document.getElementById('pd-st-title-'+id)||{}).value||'').trim() || st.title;
  const ownerRoleId = (document.getElementById('pd-st-owner-'+id)||{}).value || '';
  const parallelPrev = !!(document.getElementById('pd-st-par-'+id)||{}).checked;
  try{ await saveActivityApi(activityToSaveBody(st, { title, ownerRoleId, parallelPrev })); await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در ذخیرهٔ مرحله'); }
}
async function pdAddStep(pid){
  const a = pdAct(pid); if(!a) return;
  const el = document.getElementById('pd-newstep-'+pid), title = el ? el.value.trim() : '';
  if(!title){ if(el) el.focus(); return; }
  try{
    if(a.runMode!=='staged') await saveActivityApi(activityToSaveBody(a, { runMode:'staged' }));
    const res = await saveActivityApi({ parentId:pid, type:'activity', runMode:'staged', execMode:'parallel', department:a.department, title, purpose:'', protocol:'', protocolId:'', checklist:'', formFields:'',
      scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', processStartCondition:'', timeFrom:'', timeTo:'', ownerRoleId:'', kpi:'', active:true, stepOrder: sortedSteps(pid).length+1 });
    await loadActivities();
    if(res && res.id) state.pdStepId = +res.id;
    render();
    setTimeout(()=>{ const n = document.getElementById('pd-newstep-'+pid); if(n){ n.value = ''; } }, 30);
  }catch(e){ alert(e.message||'خطا در افزودن مرحله'); }
}
async function pdMoveStep(pid, id, dir){
  const steps = sortedSteps(pid), i = steps.findIndex(s=>s.id===id), j = i + dir;
  if(i<0 || j<0 || j>=steps.length) return;
  [steps[i], steps[j]] = [steps[j], steps[i]];
  steps.forEach((s, k)=>{ s.stepOrder = k+1; });
  render();
  try{ await Promise.all(steps.map(saveActStepOrder)); await loadActivities(); render(); }catch(e){ alert(e.message||'خطا در جابه‌جایی'); }
}
async function pdDeleteStep(id){
  const st = pdAct(id); if(!st) return;
  if(!confirm(`مرحلهٔ «${st.title}» حذف شود؟`)) return;
  try{ await deleteActivityApi(id); await loadActivities(); const rest = sortedSteps(st.parentId); rest.forEach((s,k)=>{ s.stepOrder = k+1; }); await Promise.all(rest.map(saveActStepOrder)); await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در حذف مرحله'); }
}
/* تنظیمات کامل مرحله (زمان انجام، …) در فرم خود مرحله؛ با بستنش به همین فرایند برمی‌گردد */
async function pdStepMore(id){
  const st = pdAct(id); if(!st) return;
  if(typeof stdFormClose==='function') await stdFormClose('closeActivityModal');
  state.pdBackTo = st.parentId; state.pdStepId = id;
  editActivity(id);
}
(function(){
  const orig = closeActivityModal;
  closeActivityModal = function(){
    const back = state.pdBackTo, cur = state.activityModal;
    orig.apply(this, arguments);
    if(back && cur!==back){ state.pdBackTo = null; editActivity(back); }
  };
})();
(function(){
  const orig = saveActivityModal;
  saveActivityModal = async function(){
    const back = state.pdBackTo, cur = state.activityModal;
    const r = await orig.apply(this, arguments);
    if(back && cur!==back && !state.activityModal){ state.pdBackTo = null; editActivity(back); }
    return r;
  };
})();
