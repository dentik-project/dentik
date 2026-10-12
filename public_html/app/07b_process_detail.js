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
function pdWrap(a, spec){
  if(!a) return spec;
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
