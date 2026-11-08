/* ======================= جزئیات فرایند / مرحله: چهار باکس زیر هم =======================
   مشخصات (فرم خود فعالیت) ← پروتکل ← فرم (فیلدها) ← چک‌لیست.
   هر باکس پایینی دو گزینهٔ کنار هم دارد: جست‌وجو و اتصال به یک مورد موجود بانک، یا عنوان (پیش‌فرض = عنوان فعالیت) و ذخیره به‌عنوان مورد جدید بانک.
   فرایند چندمرحله‌ای: باکس‌های پایینی فهرست مراحل را با مورد متصل هر مرحله نشان می‌دهند (کلیک = جزئیات همان مرحله). */
const PD_KINDS = {
  protocol: { label:'پروتکل', bank:'بانک پروتکل', icon:()=>ICO.protocol, list:()=>PROTOCOLS, cur:a=>protocolById(a.protocolId) },
  form: { label:'فرم', bank:'فرم', icon:()=>ICO.form, list:()=>CUSTOM_FORMS, cur:a=> a.formId ? CUSTOM_FORMS.find(f=>f.id===String(a.formId)) : null },
  checklist: { label:'چک‌لیست', bank:'چک‌لیست', icon:()=>ICO.checklist, list:()=>CHECKLISTS, cur:a=>checklistById(a.checklistId) },
};
const pdEsc = x => String(x===undefined||x===null?'':x).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
function pdIsStaged(a){ return a && !a.parentId && ((state.activityModal===a.id && state.acStageMode ? state.acStageMode : a.runMode)==='staged' || sortedSteps(a.id).length>0); }
function pdWrap(a, spec){
  if(!a) return spec;
  const specBox = pdSection('spec-'+a.id, ICO.edit, 'مشخصات', '', spec, true);
  if(pdIsStaged(a)) return `<div class="pd-stack">${specBox}${pdStepsHtml(a)}</div>`;
  return `<div class="pd-stack">${specBox}${['protocol','form','checklist'].map(k=>pdBoxHtml(a, k)).join('')}</div>`;
}
/* باکس جمع‌شونده؛ باز/بسته بودنِ هر باکس بین رندرها می‌ماند */
const PD_OPEN = {};
function pdSection(key, ico, title, tools, body, defOpen, sub){
  const open = PD_OPEN[key]!==undefined ? PD_OPEN[key] : !!defOpen;
  return `<details class="pd-box pd-coll" ${open?'open':''} ontoggle="PD_OPEN['${key}']=this.open">
    <summary class="pd-head"><span class="pd-chev"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg></span><span class="pd-ico">${ico}</span><span>${title}</span>${sub ? `<i class="pd-sub">${sub}</i>` : ''}<span class="pd-htools" onclick="event.stopPropagation();event.preventDefault()">${tools||''}</span></summary>
    <div class="pd-cbody">${body}</div></details>`;
}
/* هر باکس: بالا دو فیلد — راست «بانک» (جست‌وجو و انتخاب مورد موجود؛ ✕ ظریف برای جدا کردن)، چپ عنوان مورد جدید
   (خودکار «پروتکل/فرم/چک‌لیست + عنوان فعالیت»؛ با انتخاب از بانک غیرفعال). اگر از بانک چیزی انتخاب نشده باشد،
   با اولین محتوایی که اینجا نوشته شود (متن، فیلد، مورد) مورد جدید با همین عنوان در بانک ساخته و وصل می‌شود؛ دکمهٔ ذخیره ندارد. */
const PD_PREFIX = { protocol:'پروتکل', form:'فرم', checklist:'چک‌لیست' };
function pdNewTitle(a, kind){ const p = a.parentId ? pdAct(a.parentId) : null; return `${PD_PREFIX[kind]} ${p ? p.title + ' — ' : ''}${a.title}`.trim(); }
/* باکس پروتکل / فرم / چک‌لیست: دو دکمهٔ مینیمال «انتخاب» (از بانک) و «افزودن» (نوشتن همین‌جا)؛ مورد تازه با عنوان خودکار در بانک ذخیره می‌شود */
const PD_MODE = {};
function pdMode(kind, id, m){ const k = kind+'-'+id; PD_MODE[k] = PD_MODE[k]===m ? null : m; PD_OPEN['box-'+k] = true; render();
  if(PD_MODE[k]==='add') setTimeout(()=>{ const el = document.getElementById(kind==='protocol' ? 'pd-pe-'+id : kind==='form' ? 'pd-fl-'+id : 'pd-ck-'+id); if(el) el.focus(); }, 40); }
function pdHasContent(a, kind){ return kind==='protocol' ? !!String(activityProtocol(a)||'').replace(/<[^>]*>/g,'').trim() : kind==='form' ? activityFormFields(a).length>0 : checklistItems(a).length>0; }
function pdBoxHtml(a, kind){
  const K = PD_KINDS[kind], key = kind+'-'+a.id;
  if(isMultiStageProcess(a)){
    const rows = sortedSteps(a.id).map(st=>{ const c = K.cur(st);
      return `<button type="button" class="pd-steprow" onclick="pdSelectStep(${st.id})"><span>${pdEsc(st.title)}</span><i>${c? pdEsc(c.title) : '—'}</i></button>`; }).join('');
    return pdSection('box-'+key, K.icon(), K.label, '', `<div class="pd-steps">${rows}</div>`, false);
  }
  const cur = K.cur(a), mode = PD_MODE[key], has = !!cur || pdHasContent(a, kind);
  const tools = `<button type="button" class="pd-mini ${mode==='pick'?'on':''}" onclick="pdMode('${kind}',${a.id},'pick')">انتخاب</button><button type="button" class="pd-mini ${mode==='add'?'on':''}" onclick="pdMode('${kind}',${a.id},'add')">افزودن</button>`;
  const opts = K.list().slice().sort((x,y)=>(x.title||'').localeCompare(y.title||'', 'fa')).map(x=>`<option value="${x.id}" ${cur && cur.id===x.id ? 'selected' : ''}>${pdEsc(x.title)}</option>`).join('');
  const pick = mode==='pick' ? `<div class="pd-opts"><div class="pd-bank ${cur?'on':''}"><select id="pd-b-${kind}-${a.id}" data-no-value-restore onchange="pdPick('${kind}',${a.id},this.value)"><option value="">از بانک ${K.bank}‌ها انتخاب کنید…</option>${opts}</select>
      ${cur ? `<button type="button" class="pd-x" title="جدا کردن" onclick="pdUnlink('${kind}',${a.id})">${ICO.close}</button>` : ''}</div></div>` : '';
  const body = pick + (has || mode==='add' ? pdContentHtml(a, kind, cur) : (mode==='pick' ? '' : `<div class="pd-empty-h">${K.label} ندارد — «انتخاب» از بانک یا «افزودن» همین‌جا</div>`));
  return pdSection('box-'+key, K.icon(), K.label, tools, body, has || !!mode, cur ? pdEsc(cur.title) : '');
}
function pdContentHtml(a, kind, cur){
  if(kind==='protocol'){
    const body = cur ? cur.body : (a.protocol||'');
    return `${pdEdToolbar('pd-pe-'+a.id)}<div class="pd-proto-ed" id="pd-pe-${a.id}" contenteditable="true" dir="rtl" data-ph="متن پروتکل…" onblur="pdSaveProtocolText(${a.id})">${body||''}</div>`;
  }
  if(kind==='form'){
    /* هر فیلد همین‌جا کامل ویرایش می‌شود (مثل بخش آزمایشی): عنوان، نوع، گزینه‌ها یا منبع گزینه‌ها، چندانتخابی، اجباری؛ جابه‌جایی با کشیدن */
    const fields = activityFormFields(a);
    const types = t => Object.entries(FIELD_TYPE_LABEL).map(([k,v])=>`<option value="${k}" ${t===k?'selected':''}>${v}</option>`).join('');
    const rows = fields.map((f,i)=>{
      const opt = f.type==='select' || f.type==='checklist';
      return `<div class="pd-frow" ${dndRow('pdf:'+a.id, i)}>
        <div class="pd-fline">${dndGrip('pdf:'+a.id, i)}
          <input class="pd-in" value="${pdEsc(f.label)}" placeholder="عنوان فیلد" onchange="pdFieldSet(${a.id},${i},'label',this.value)"/>
          <select class="pd-in pd-ftype" onchange="pdFieldSet(${a.id},${i},'type',this.value)">${types(f.type)}</select>
          <label class="pd-req" title="پر کردن این فیلد اجباری است"><input type="checkbox" ${f.required?'checked':''} onchange="pdFieldSet(${a.id},${i},'required',this.checked)"/>اجباری</label>
          <button type="button" class="pd-x" title="حذف فیلد" onclick="pdRemoveField(${a.id},${i})">${ICO.close}</button></div>
        ${opt ? `<div class="pd-fopts">
          <select class="pd-in pd-fsrc" onchange="pdFieldSet(${a.id},${i},'optionsSource',this.value)"><option value="">گزینه‌های دلخواه</option>${ENTITY_REGISTRY.map(e=>`<option value="${e.key}" ${f.optionsSource===e.key?'selected':''}>${e.label}</option>`).join('')}</select>
          ${f.optionsSource ? `<span class="fin-dim">گزینه‌ها از «${(ENTITY_REGISTRY.find(e=>e.key===f.optionsSource)||{}).label||''}»</span>`
            : `<input class="pd-in" value="${pdEsc((f.options||[]).join('، '))}" placeholder="گزینه‌ها با ، جدا شوند" onchange="pdFieldSet(${a.id},${i},'options',this.value)"/>`}
          ${f.type==='select' ? `<label class="pd-req"><input type="checkbox" ${f.multi?'checked':''} onchange="pdFieldSet(${a.id},${i},'multi',this.checked)"/>چندانتخابی</label>` : ''}
          <label class="pd-req"><input type="checkbox" ${f.selectAll?'checked':''} onchange="pdFieldSet(${a.id},${i},'selectAll',this.checked)"/>انتخاب همه</label></div>` : ''}
      </div>`; }).join('');
    return `${rows}
      <div class="pd-add pd-addin"><input id="pd-fl-${a.id}" placeholder="فیلد جدید…" onkeydown="if(event.key==='Enter'){event.preventDefault();pdAddField(${a.id});}"/>
        <select id="pd-ft-${a.id}" title="نوع فیلد">${types('short_text')}</select>
        <button type="button" class="pd-inplus" title="افزودن فیلد" onclick="pdAddField(${a.id})">${ICO.plus}</button></div>`;
  }
  const items = checklistItems(a);
  return `${items.map((it,i)=>`<div class="pd-frow pd-crow" ${dndRow('pdc:'+a.id, i)}><div class="pd-fline">${dndGrip('pdc:'+a.id, i)}<span class="pd-dot"></span>
      <input class="pd-in" value="${pdEsc(it.text)}" onchange="pdCheckSet(${a.id},${i},this.value)"/>
      <button type="button" class="pd-x" title="حذف مورد" onclick="pdRemoveCheck(${a.id},${i})">${ICO.close}</button></div></div>`).join('')}
    <div class="pd-add pd-addin"><input id="pd-ck-${a.id}" placeholder="مورد جدید…" onkeydown="if(event.key==='Enter'){event.preventDefault();pdAddCheck(${a.id});}"/>
      <button type="button" class="pd-inplus" title="افزودن مورد" onclick="pdAddCheck(${a.id})">${ICO.plus}</button></div>`;
}
async function pdFieldSet(id, i, k, v){
  const a = pdAct(id); if(!a) return;
  const f = activityFormFields(a).map(x=>Object.assign({}, x)); if(!f[i]) return;
  if(k==='options') f[i].options = String(v).split(/[،,]/).map(x=>x.trim()).filter(Boolean);
  else if(k==='label'){ v = String(v).trim(); if(!v) return render(); f[i].label = v; }
  else f[i][k] = v;
  if(k==='type' && !(v==='select' || v==='checklist')){ f[i].optionsSource = ''; }
  try{ await pdSaveFields(a, f); }catch(e){ alert(e.message||'خطا در ثبت فیلد'); }
}
async function pdCheckSet(id, i, v){
  const a = pdAct(id); if(!a) return; v = String(v).trim();
  const it = checklistItems(a).map(x=>({text:x.text})); if(!it[i]) return;
  if(!v) return pdRemoveCheck(id, i);
  it[i].text = v; try{ await pdSaveChecks(a, it); }catch(e){ alert(e.message||'خطا'); }
}
/* جابه‌جایی فیلد و مورد چک‌لیست با کشیدن */
DND_HANDLERS.pdf = async (g, from, to)=>{ const a = pdAct(+g.split(':')[1]); if(!a) return; const f = activityFormFields(a).slice(); const [x] = f.splice(from, 1); f.splice(to, 0, x); try{ await pdSaveFields(a, f); }catch(e){ alert(e.message||'خطا'); } };
DND_HANDLERS.pdc = async (g, from, to)=>{ const a = pdAct(+g.split(':')[1]); if(!a) return; const it = checklistItems(a).map(x=>({text:x.text})); const [x] = it.splice(from, 1); it.splice(to, 0, x); try{ await pdSaveChecks(a, it); }catch(e){ alert(e.message||'خطا'); } };
/* ادیتور متن مینیمال: پررنگ، کج، تیتر، فهرست نقطه‌ای و شماره‌دار، پاک کردن قالب */
function pdEdToolbar(id){
  const b = (cmd, label, title, arg) => `<button type="button" class="pd-tb" title="${title}" onmousedown="event.preventDefault();pdEdCmd('${id}','${cmd}'${arg ? `,'${arg}'` : ''})">${label}</button>`;
  return `<div class="pd-toolbar">${b('bold','<b>B</b>','پررنگ')}${b('italic','<i>I</i>','کج')}${b('formatBlock','T','تیتر','H3')}${b('insertUnorderedList','•','فهرست نقطه‌ای')}${b('insertOrderedList','۱.','فهرست شماره‌دار')}${b('formatBlock','¶','متن ساده','P')}${b('removeFormat','✕','پاک کردن قالب')}</div>`;
}
function pdEdCmd(id, cmd, arg){ const el = document.getElementById(id); if(!el) return; if(document.activeElement!==el) el.focus(); rtListPrep(cmd); document.execCommand(cmd, false, arg ? `<${arg}>` : null); }
function pdAct(id){ return ACTIVITIES.find(x=>x.id===id); }
function pdOpenStep(id){ editActivity(id); }
async function pdLink(kind, a, bankId){
  if(kind==='form') await setActivityForm(a.id, bankId); else await setTargetLink({type:'activity', id:a.id}, kind, bankId);
}
async function pdPick(kind, id, bankId){
  const a = pdAct(id); if(!a) return;
  if(!bankId) return pdUnlink(kind, id);
  try{ await pdLink(kind, a, bankId); showToast(`${PD_KINDS[kind].bank} متصل شد`); render(); }
  catch(e){ alert(e.message||'خطا در اتصال'); }
}
async function pdUnlink(kind, id){
  const a = pdAct(id); if(!a) return;
  try{ await pdLink(kind, a, ''); showToast('جدا شد'); render(); }catch(e){ alert(e.message||'خطا'); }
}
async function pdSaveProtocolText(id){
  const a = pdAct(id), el = document.getElementById('pd-pe-'+id); if(!a || !el) return;
  const body = el.innerHTML.trim(), cur = PD_KINDS.protocol.cur(a);
  if(cur){ if(body===(cur.body||'').trim()) return; }
  else if(!el.textContent.trim() || body===(a.protocol||'').trim()) return;
  try{
    if(cur) await saveProtocolApi({ id:cur.id, title:cur.title, body });
    else{ const res = await saveProtocolApi({ title:pdNewTitle(a, 'protocol'), body }); if(res && res.id) await pdLink('protocol', a, String(res.id)); }
    await loadActivities(); showToast(cur ? 'پروتکل ثبت شد' : 'پروتکل در بانک پروتکل‌ها ثبت شد'); render();
  }catch(e){ alert(e.message||'خطا در ثبت پروتکل'); }
}
async function pdSaveFields(a, fields){
  const cf = PD_KINDS.form.cur(a);
  if(cf) await api('custom_forms_save', {method:'POST', body:{ id:cf.id, title:cf.title, fields }});
  else{ const res = await api('custom_forms_save', {method:'POST', body:{ title:pdNewTitle(a, 'form'), fields }}); if(res && res.id) await setActivityForm(a.id, String(res.id)); }
  await loadActivities(); render();
}
async function pdSaveChecks(a, items){
  const c = PD_KINDS.checklist.cur(a);
  if(c) await api('checklists_save', {method:'POST', body:{ id:c.id, title:c.title, items }});
  else{ const res = await api('checklists_save', {method:'POST', body:{ title:pdNewTitle(a, 'checklist'), items }}); if(res && res.id) await setTargetLink({type:'activity', id:a.id}, 'checklist', String(res.id)); }
  await loadActivities(); render();
}
async function pdRemoveField(id, i){ const a = pdAct(id); if(!a) return; const f = activityFormFields(a).slice(); f.splice(i,1); try{ await pdSaveFields(a, f); }catch(e){ alert(e.message||'خطا'); } }
async function pdRemoveCheck(id, i){ const a = pdAct(id); if(!a) return; const it = checklistItems(a).map(x=>({text:x.text})); it.splice(i,1); try{ await pdSaveChecks(a, it); }catch(e){ alert(e.message||'خطا'); } }
function pdDesignForm(id){ openFieldBuilder(id); }
async function pdAddField(id){
  const a = pdAct(id); if(!a) return;
  const el = document.getElementById('pd-fl-'+id), label = el ? el.value.trim() : '';
  if(!label){ if(el) el.focus(); return; }
  const type = (document.getElementById('pd-ft-'+id)||{}).value || 'short_text';
  try{ await pdSaveFields(a, [...activityFormFields(a), mapBuilderField({ label, type })]); setTimeout(()=>{ const n = document.getElementById('pd-fl-'+id); if(n){ n.value = ''; n.focus(); } }, 30); }
  catch(e){ alert(e.message||'خطا در افزودن فیلد'); }
}
async function pdAddCheck(id){
  const a = pdAct(id); if(!a) return;
  const el = document.getElementById('pd-ck-'+id), text = el ? el.value.trim() : '';
  if(!text){ if(el) el.focus(); return; }
  try{ await pdSaveChecks(a, [...checklistItems(a).map(it=>({text:it.text})), {text}]); setTimeout(()=>{ const n = document.getElementById('pd-ck-'+id); if(n){ n.value = ''; n.focus(); } }, 30); }
  catch(e){ alert(e.message||'خطا در افزودن مورد'); }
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
      <div class="pd-addstep pd-addin"><input id="pd-newstep-${a.id}" placeholder="مرحلهٔ جدید…" onkeydown="if(event.key==='Enter'){event.preventDefault();pdAddStep(${a.id});}"/><button type="button" class="pd-inplus" title="افزودن مرحله" onclick="pdAddStep(${a.id})">${ICO.plus}</button></div></aside>
    <div class="pd-spane">${cur ? pdStepPaneHtml(cur) : '<div class="pd-box pd-empty">برای افزودن، عنوان مرحله را بنویسید و + را بزنید.</div>'}</div>
  </div>`;
}
function pdStepPaneHtml(st){
  const users = APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${st.ownerRoleId===u.id?'selected':''}>${pdEsc(u.fullName)}</option>`).join('');
  const spec = `<div class="pd-sfields pd-sf3"><div class="field"><label>عنوان مرحله</label><input id="pd-st-title-${st.id}" value="${pdEsc(st.title)}" placeholder="عنوان مرحله" onchange="pdSaveStep(${st.id})"/></div>
      <div class="field"><label>مسئول</label><select id="pd-st-owner-${st.id}" onchange="pdSaveStep(${st.id})"><option value="">صاحب پرونده</option>${users}</select></div>
      <div class="field"><label>مهلت <span class="fin-dim">(روز بعد از شروع)</span></label><input id="pd-st-due-${st.id}" class="num" inputmode="numeric" value="${st.dueDays!=='' && st.dueDays!==undefined ? faDigits(st.dueDays) : ''}" placeholder="—" onchange="pdSaveStep(${st.id})"/></div></div>
    <label class="fin-check pd-spar"><input type="checkbox" id="pd-st-par-${st.id}" ${st.parallelPrev?'checked':''} onchange="pdSaveStep(${st.id})"/> هم‌زمان با مرحلهٔ قبل</label>`;
  return `<div class="pd-stack">${pdSection('step-'+st.id, ICO.edit, 'مشخصات مرحله', '', spec, true)}
    ${['protocol','form','checklist'].map(k=>pdBoxHtml(st, k)).join('')}</div>`;
}
function pdSelectStep(id){ state.pdStepId = id; render(); }
async function pdSaveStep(id){
  const st = pdAct(id); if(!st) return;
  const title = ((document.getElementById('pd-st-title-'+id)||{}).value||'').trim() || st.title;
  const ownerRoleId = (document.getElementById('pd-st-owner-'+id)||{}).value || '';
  const parallelPrev = !!(document.getElementById('pd-st-par-'+id)||{}).checked;
  const dueEl = document.getElementById('pd-st-due-'+id), dueDays = dueEl ? toLatinDigits(dueEl.value.trim()) : st.dueDays;
  try{ await saveActivityApi(activityToSaveBody(st, { title, ownerRoleId, parallelPrev, dueDays })); await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در ثبت مرحله'); }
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
  if(!await dkConfirm(`مرحلهٔ «${st.title}» حذف شود؟`)) return;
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

/* ---- تب‌های پروتکل / فرم / چک‌لیست: فهرست بانک با فرایندهایی که از هر مورد استفاده می‌کنند (افزودن فقط از داخل فرایند) ---- */
function pdBankDelete(kind, id){ return kind==='protocol' ? deleteProtocolBankRow(id) : kind==='form' ? deleteCustomForm(id) : deleteChecklist(id); }
function pdBankTab(kind){
  const K = PD_KINDS[kind], idKey = kind==='protocol' ? 'protocolId' : kind==='form' ? 'formId' : 'checklistId';
  const usedBy = x => ACTIVITIES.filter(a=>String(a[idKey]||'')===String(x.id));
  const procName = a => a.parentId ? `${(pdAct(a.parentId)||{}).title||''} › ${a.title}` : a.title;
  const size = x => kind==='protocol' ? String(x.body||'').replace(/<[^>]*>/g,'').trim().length : kind==='form' ? (Array.isArray(x.fields) ? x.fields.length : (()=>{ try{ return JSON.parse(x.fields||'[]').length; }catch(e){ return 0; } })()) : (Array.isArray(x.items) ? x.items.length : 0);
  const cols = [
    { id:'title', label:K.label, align:'right', strong:true, filter:true, sort:x=>x.title, text:x=>x.title, cell:x=>pdEsc(x.title) },
    { id:'used', label:'فرایندها', align:'right', keepDigits:true, filter:true, sort:x=>usedBy(x).length, text:x=>usedBy(x).map(procName).join('، '), cell:x=>{ const u = usedBy(x); return u.length ? pdEsc(u.map(procName).join('، ')) : '<span class="fin-dim">استفاده نشده</span>'; } },
    { id:'size', label: kind==='protocol' ? 'طول متن' : kind==='form' ? 'فیلد' : 'مورد', sort:size, text:size, cell:x=>fmtNum(size(x)) },
    ...(typeof pdBankExtraCols==='function' ? pdBankExtraCols(kind) : []),
  ];
  const open = x => kind==='protocol' ? `openProtocolBankModal('${x.id}')` : kind==='form' ? `openCustomFormBuilder('${x.id}')` : `openChecklistForm('${x.id}')`;
  const tk = 'pdBank_' + kind;
  return pageShell({ title:K.label, tableKey:tk, tools:dtToolsHtml(tk, cols), body:`
    ${dentikTable(tk, { cols, list:K.list(), emptyText:`هنوز ${K.label}ی ساخته نشده`, rowClick:x=>open(x), actionsWidth:44,
      rowActions: perm('process.delete') ? (x=>`<td class="dt-actions" onclick="event.stopPropagation()"><button type="button" class="tk-del" title="حذف" onclick="pdBankDelete('${kind}','${x.id}')">${ICO.trash}</button></td>`) : undefined })}
    <div class="tf-note">${K.label} فقط از داخل خود فرایند (باکس «${K.label}» در فرم فرایند، دکمهٔ «افزودن» یا «انتخاب») ساخته یا وصل می‌شود؛ اینجا فقط فهرست است؛ برای ویرایش یا حذف، همان فرایند را باز کنید.</div>` });
}
