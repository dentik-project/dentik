/* ======================= فرایندها: چهار موجودیت مرتبط =======================
   فعالیت → پروتکل / چک‌لیست / فرم (فیلدهای خودش) ؛ فرم نرم‌افزار (فروش، تسک، …) → پروتکل / چک‌لیست
   پروتکل و چک‌لیست بین چند فعالیت و فرم مشترک‌اند و هر کدام فقط یک فرم ثبت/ویرایش دارند که از همه‌جا همان باز می‌شود.
   «هدف» = جایی که پروتکل/چک‌لیست به آن وصل می‌شود: {type:'activity', id} یا {type:'form', key} */
const LINK_KIND = { protocol:{ label:'پروتکل', icon:()=>ICO.protocol }, checklist:{ label:'چک‌لیست', icon:()=>ICO.checklist } };
function normTarget(t){
  if(t && t.type==='form' && String(t.key).startsWith('act:')) return { type:'activity', id:+String(t.key).slice(4) };
  return t;
}
function targetName(t){
  t = normTarget(t);
  if(t.type==='activity'){ const a = ACTIVITIES.find(x=>x.id===t.id); return a? a.title : ''; }
  const f = formByKey(t.key); return f? f.label : '';
}
function targetLinkId(t, kind){
  t = normTarget(t);
  if(t.type==='activity'){ const a = ACTIVITIES.find(x=>x.id===t.id); return a? (kind==='protocol'? a.protocolId : a.checklistId) || '' : ''; }
  const l = FORM_LINKS[t.key]; return l? l[kind]||'' : '';
}
async function setTargetLink(t, kind, id){
  t = normTarget(t);
  if(t.type==='activity'){
    const a = ACTIVITIES.find(x=>x.id===t.id); if(!a) return;
    await saveActivityApi(activityToSaveBody(a, kind==='protocol' ? { protocolId:id||'', protocol: id? '' : a.protocol } : { checklistId:id||'' }));
  } else {
    await api('form_links_set', {method:'POST', body:{ formKey:t.key, kind, id:id||'' }});
  }
  await loadActivities();
}
function checklistById(id){ return id? CHECKLISTS.find(c=>c.id===String(id)) : null; }
function linkedFormsOf(kind, id){
  if(!id || kind==='checklist') return [];
  return allForms().filter(f=>targetLinkId({type:'form', key:f.key}, kind)===String(id));
}
function linkedActivitiesOf(kind, id){
  if(!id) return [];
  return ACTIVITIES.filter(a=>(kind==='protocol'? a.protocolId : a.checklistId)===String(id));
}
function protocolUseCount(protocolId){ return linkedActivitiesOf('protocol', protocolId).length; }
/* آیکون استاندارد هر ارتباط: پررنگ = دارد، کم‌رنگ با + = ندارد (کلیک = ساخت/انتخاب) */
function linkIconHtml(kind, has, onclick, title){
  return `<button class="icon-only-btn link-ico ${has?'on':'off'}" title="${title||LINK_KIND[kind].label}${has?'':' (ندارد)'}" onclick="event.stopPropagation();${onclick}">${LINK_KIND[kind].icon()}</button>`;
}
function usageChipHtml(n, noun, onclick){
  return n ? `<button class="usage-chip" onclick="event.stopPropagation();${onclick}">${fmtNum(n)} ${noun}</button>` : '<span style="color:var(--ink-faint)">—</span>';
}
/* ---- باز کردن فرم پروتکل/چک‌لیست از روی یک فعالیت یا فرم ---- */
function openProtocolFor(t){ t = normTarget(t); openProtocolBankModal(targetLinkId(t,'protocol') || null, t); }
function openChecklistFor(t){ t = normTarget(t); openChecklistForm(targetLinkId(t,'checklist') || null, t); }
/* ===== عنوان هوشمند (پروتکل / فرم / چک‌لیست) =====
   یک فیلد عنوان + شرح: هنگام تایپ، موارد هم‌نام بانک زیرش باز می‌شود؛ انتخاب = اتصال به همان مورد و آوردن متن/محتوایش.
   اگر فرم به موردی وصل است، عنوانش یک دکمهٔ مینیمال است؛ با کلیک دوباره قابل جست‌وجو، تغییر نام یا ساخت مورد جدید است.
   بدون انتخاب، ذخیره یعنی: مورد جدید ← ساخت در بانک (و اتصال به فعالیت/فرم)، مورد موجود ← تغییر عنوان همان. */
const SMART_KINDS = {
  protocol: { label:'پروتکل', list:()=>PROTOCOLS, cur:()=> state.protocolBankModal && state.protocolBankModal!=='new' ? String(state.protocolBankModal) : '',
    ctx:()=>state.protocolBankCtx, unlink:()=>unlinkCtx('protocol') },
  checklist: { label:'چک‌لیست', list:()=>CHECKLISTS, cur:()=> state.checklistForm && state.checklistForm.id ? String(state.checklistForm.id) : '',
    ctx:()=>state.checklistForm && state.checklistForm.ctx, unlink:()=>unlinkCtx('checklist') },
  form: { label:'فرم', list:()=>CUSTOM_FORMS, cur:()=> state.fieldBuilderDraft && state.fieldBuilderDraft.formId ? String(state.fieldBuilderDraft.formId) : '',
    ctx:()=>state.fieldBuilderDraft && state.fieldBuilderDraft.ctx ? {type:'activity', id:state.fieldBuilderDraft.ctx.activityId} : null, unlink:()=>unlinkFormFromActivity() },
};
/* وقتی یک فرم باز به رکورد دیگری می‌رود، مقدارهای خانه‌های رکورد قبلی نباید بعد از رندر برگردانده شوند */
function sfForgetInputs(key){ document.querySelectorAll(`.sf[data-sf="${key}"] [id]`).forEach(el=>el.removeAttribute('id')); }
function smartTitleHtml(kind, domId, value){
  const K = SMART_KINDS[kind], cur = K.cur(), ctx = K.ctx();
  const q = x => String(x===undefined||x===null?'':x).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  if(cur && state.smartTitleEdit!==kind){
    return `<div class="st-chiprow"><input type="hidden" id="${domId}" value="${q(value)}"/>
      <button type="button" class="st-chip" title="برای جست‌وجو، تغییر عنوان یا ${K.label} دیگر کلیک کنید" onclick="smartTitleEdit('${kind}','${domId}')"><span>${q(value)}</span>${ICO.edit}</button>
      ${ctx? `<span class="st-ctx">متصل به «${q(targetName(ctx))}»</span><button type="button" class="sf-ctx-unlink" onclick="smartUnlink('${kind}')">جدا کردن</button>` : ''}</div>`;
  }
  return `<div class="st-wrap"><input id="${domId}" class="st-input" value="${q(value)}" autocomplete="off" data-no-value-restore
      placeholder="عنوان ${K.label} — برای انتخاب از ${K.label}‌های موجود تایپ کنید" oninput="smartTitleInput('${kind}', this)" onfocus="smartTitleInput('${kind}', this, true)" onkeydown="smartTitleKey(event, '${kind}', this)"/>
    <div class="st-list" id="${domId}-list" style="display:none"></div></div>`;
}
function smartTitleEdit(kind, domId){ state.smartTitleEdit = kind; render(); setTimeout(()=>{ const el = document.getElementById(domId); if(el){ el.focus(); el.select(); } }, 0); }
/* با فوکوس، همهٔ موارد بانک؛ با تایپ، فقط موارد هم‌نام */
function smartTitleInput(kind, el, showAll){
  const K = SMART_KINDS[kind], cur = K.cur(), qv = showAll ? '' : el.value.trim(), list = document.getElementById(el.id+'-list');
  if(!list) return;
  const curItem = cur ? K.list().find(x=>String(x.id)===cur) : null;
  const items = K.list().filter(x=>String(x.id)!==cur && (!qv || (x.title||'').includes(qv)));
  const esc = x => String(x||'').replace(/</g,'&lt;');
  const rows = (items.length? [`<div class="st-head">${qv? `${fmtNum(items.length)} ${K.label} پیدا شد` : `همهٔ ${K.label}‌ها (${fmtNum(items.length)})`}</div>`] : []).concat(items.map(x=>`<button type="button" class="st-item" onmousedown="event.preventDefault()" onclick="smartPick('${kind}','${x.id}')"><span>${esc(x.title)}</span><i>اتصال به این ${K.label}</i></button>`));
  if(cur && qv && curItem && qv!==curItem.title) rows.push(`<button type="button" class="st-item st-new" onmousedown="event.preventDefault()" onclick="smartFresh('${kind}','${el.id}')"><span>+ ${K.label} جدید با عنوان «${esc(qv)}»</span><i>${K.label} فعلی دست نمی‌خورد</i></button>`);
  list.innerHTML = rows.join('');
  list.style.display = rows.length ? 'block' : 'none';
}
function smartTitleKey(e, kind, el){
  const list = document.getElementById(el.id+'-list');
  if(e.key==='Escape' && list){ list.style.display = 'none'; }
  if(e.key==='Enter' && list && list.style.display==='block'){ const b = list.querySelector('.st-item'); if(b){ e.preventDefault(); b.click(); } }
}
async function smartPick(kind, id){
  const K = SMART_KINDS[kind], ctx = K.ctx();
  state.smartTitleEdit = null;
  try{
    if(kind==='protocol'){ if(ctx) await setTargetLink(ctx, 'protocol', id); openProtocolBankModal(id, state.protocolBankCtx); }
    else if(kind==='checklist'){ const c = state.checklistForm && state.checklistForm.ctx; if(c) await setTargetLink(c, 'checklist', id); openChecklistForm(id, c); }
    else { const d = state.fieldBuilderDraft; if(d && d.ctx) await setActivityForm(d.ctx.activityId, id); openCustomFormBuilder(id, d && d.ctx); }
    if(ctx) showToast(`${K.label} متصل شد`);
  }catch(e){ alert(e.message||'خطا در اتصال'); }
}
/* مورد جدید با عنوان تایپ‌شده؛ محتوای فعلی (متن/موارد/فیلدها) نگه داشته می‌شود و با «ثبت» ساخته و وصل می‌شود */
function smartFresh(kind, domId){
  const t = (document.getElementById(domId)||{}).value || '';
  state.smartTitleEdit = null;
  if(kind==='protocol'){
    const bodyEl = document.getElementById('pb-body');
    state.protocolBankModal = 'new'; state.protocolBankDraft = { title:t, body: bodyEl? bodyEl.innerHTML : (state.protocolBankDraft||{}).body||'' };
  } else if(kind==='checklist'){ harvestChecklistDraft(); state.checklistForm.id = null; state.checklistForm.draft.title = t; }
  else { harvestFieldBuilderDraft(); state.fieldBuilderDraft.formId = null; state.fieldBuilderDraft.formTitle = t; }
  render();
}
function smartUnlink(kind){ state.smartTitleEdit = null; SMART_KINDS[kind].unlink(); }
document.addEventListener('mousedown', e=>{
  document.querySelectorAll('.st-list').forEach(l=>{ if(l.style.display==='block' && !(l.parentElement && l.parentElement.contains(e.target))) l.style.display = 'none'; });
}, true);
async function unlinkCtx(kind){
  const ctx = kind==='protocol' ? state.protocolBankCtx : (state.checklistForm && state.checklistForm.ctx);
  if(!ctx || !confirm(`${LINK_KIND[kind].label} از «${targetName(ctx)}» جدا شود؟`)) return;
  try{
    await setTargetLink(ctx, kind, '');
    if(kind==='protocol') closeProtocolBankModal(); else closeChecklistForm();
    showToast('جدا شد');
  }catch(e){ alert(e.message||'خطا'); }
}
/* ---- فهرست «استفاده در»: کلیک روی تعداد فعالیت/فرم در جدول‌های پروتکل و چک‌لیست ---- */
function openUsageList(kind, id, what){ state.usageList = { kind, id:String(id), what }; render(); }
function closeUsageList(){ state.usageList = null; render(); }
function usageListHtml(){
  const u = state.usageList; if(!u) return '';
  const ent = u.kind==='protocol' ? protocolById(u.id) : u.kind==='form' ? CUSTOM_FORMS.find(f=>f.id===u.id) : checklistById(u.id);
  if(!ent){ state.usageList = null; return ''; }
  const rows = u.what==='activities'
    ? (u.kind==='form' ? formActivities(u.id) : linkedActivitiesOf(u.kind, u.id)).map(a=>`<div class="sf-list-row" onclick="closeUsageList();editActivity(${a.id})">${a.title}${a.parentId? ` <span style="color:var(--ink-faint);font-weight:500">— مرحلهٔ ${(ACTIVITIES.find(x=>x.id===a.parentId)||{}).title||''}</span>` : ''}</div>`)
    : linkedFormsOf(u.kind, u.id).map(f=>`<div class="sf-list-row" onclick="closeUsageList();openFormEntity('${f.key}')">${f.label}</div>`);
  return stdFormHtml({ entity: u.what==='activities' ? 'فعالیت‌ها' : 'فرم‌ها', isEdit:true, name:ent.title, width:420, z:1250, readOnly:true, onClose:'closeUsageList',
    body:`<div class="sf-list">${rows.join('') || '<div style="color:var(--ink-faint);font-size:13px">موردی نیست</div>'}</div>` });
}

/* ---- هاب فرایندها: چهار تب ---- */
function pageActivities(){
  const tabs = [['activities','فعالیت‌ها'], ['protocols','پروتکل‌ها'], ...(hasPerm('activityForms')? [['forms','فرم‌ها']] : []), ['checklists','چک‌لیست‌ها']];
  let tab = state.actMainTab || 'activities';
  if(!tabs.find(t=>t[0]===tab)) tab = 'activities';
  const sub = { protocols:pageProtocolsBank, forms:pageFormsTab, checklists:pageChecklistsTab }[tab] || pageActivitiesTab;
  return hubRender('فرایندها', stdTabsHtml(tabs, tab, 'setActMainTab'), ()=> sub() + `${protocolBankModalHtml()}${checklistFormHtml()}${formEntityHtml()}${usageListHtml()}`);
}
function setActMainTab(t){ state.actMainTab = t; render(); }
function pageProtocolsBank(){
  const cols = [
    { id:'title', label:'عنوان پروتکل', align:'right', strong:true, sort:p=>p.title, filter:true, text:p=>p.title, cell:p=>p.title },
    { id:'acts', label:'فعالیت‌ها', width:120, sort:p=>linkedActivitiesOf('protocol',p.id).length, cell:p=>usageChipHtml(linkedActivitiesOf('protocol',p.id).length, 'فعالیت', `openUsageList('protocol','${p.id}','activities')`) },
    { id:'forms', label:'فرم‌ها', width:120, sort:p=>linkedFormsOf('protocol',p.id).length, cell:p=>usageChipHtml(linkedFormsOf('protocol',p.id).length, 'فرم', `openUsageList('protocol','${p.id}','forms')`) },
  ];
  return pageShell({ title:'فرایندها', tools: dtSearchBoxHtml('protocolsBank', cols), body:`
    ${dentikTable('protocolsBank', { cols, list:PROTOCOLS, emptyText:'پروتکلی ثبت نشده', rowClick: p=>`openProtocolBankModal('${p.id}')` })}` });
}
function pageChecklistsTab(){
  const cols = [
    { id:'title', label:'عنوان چک‌لیست', align:'right', strong:true, sort:c=>c.title, filter:true, text:c=>c.title, cell:c=>c.title },
    { id:'items', label:'موارد', width:90, sort:c=>c.items.length, cell:c=>`<span class="num">${fmtNum(c.items.length)}</span>` },
    { id:'acts', label:'فعالیت‌ها', width:120, sort:c=>linkedActivitiesOf('checklist',c.id).length, cell:c=>usageChipHtml(linkedActivitiesOf('checklist',c.id).length, 'فعالیت', `openUsageList('checklist','${c.id}','activities')`) },
  ];
  return pageShell({ title:'فرایندها', tools: dtSearchBoxHtml('checklists', cols), body:`
    ${dentikTable('checklists', { cols, list:CHECKLISTS, emptyText:'چک‌لیستی ثبت نشده', rowClick: c=>`openChecklistForm('${c.id}')` })}` });
}
function pageFormsTab(){
  const kindLabel = f=> ({ app:'نرم‌افزار', custom:'فرایند' })[f.kind] || '';
  const kindColor = f=> ({ app:'gray', process:'blue', custom:'green' })[f.kind] || 'gray';
  const fieldCount = f=> f.kind==='custom' ? (CUSTOM_FORMS.find(x=>x.id===f.formId)||{fields:[]}).fields.length
    : (APP_FORM_FIXED[f.key]||[]).length + (APP_FORM_EXTRA[f.key]||[]).length;
  const cols = [
    { id:'label', label:'فرم', align:'right', strong:true, sort:f=>f.label, filter:true, text:f=>f.label, cell:f=>f.label },
    { id:'kind', label:'نوع', width:100, sort:kindLabel, cell:f=>`<span class="status ${kindColor(f)}"><span class="dot"></span>${kindLabel(f)}</span>` },
    { id:'section', label:'بخش', width:130, sort:f=>f.section, filter:true, text:f=>f.section, cell:f=>f.section||'—' },
    { id:'fields', label:'فیلدها', width:80, sort:fieldCount, cell:f=>`<span class="num">${fmtNum(fieldCount(f))}</span>` },
    { id:'acts', label:'فعالیت‌ها', width:110, sort:f=>f.formId? formActivities(f.formId).length : 0, cell:f=> f.formId ? usageChipHtml(formActivities(f.formId).length, 'فعالیت', `openUsageList('form','${f.formId}','activities')`) : '—' },
    { id:'protocol', label:'پروتکل', width:80, cell:f=>linkIconHtml('protocol', !!formProtocols(f.key).length, `openProtocolFor({type:'form', key:'${f.key}'})`) },
  ];
  return pageShell({ title:'فرایندها', tools: dtSearchBoxHtml('appForms', cols), body:`
    ${dentikTable('appForms', { cols, list:allForms(), emptyText:'فرمی یافت نشد', rowClick: f=>`openFormEntity('${f.key}')` })}
    ${fieldBuilderModalHtml()}
    ${processAggregateViewModalHtml()}` });
}
/* فرم ساخته‌شده: عنوان + فیلدها (همان سازندهٔ فیلد فعالیت‌ها) + اتصال اختیاری به پروتکل */
/* فرم = عنوان + فیلدها. از روی یک فعالیت هم باز می‌شود (ctx.activityId): ذخیرهٔ فرم جدید آن را به فعالیت وصل می‌کند؛
   فرم موجود را هم می‌شود انتخاب کرد، و هر فرم به چند فعالیت و به پروتکل قابل اتصال است. */
const mapBuilderField = x=>({ id:x.id||('f'+Math.random().toString(36).slice(2,9)), label:x.label||'', type:x.type||'short_text', required:!!x.required, options:x.options||[], size:x.size==='half'?'half':'full', optionsSource:x.optionsSource||'', selectAll:!!x.selectAll, multi:!!x.multi });
function openCustomFormBuilder(id, ctx, prefill){
  const f = id ? CUSTOM_FORMS.find(x=>x.id===String(id)) : null;
  state.smartTitleEdit = null;
  sfForgetInputs('closeFieldBuilder');
  state.fieldBuilderId = 'cf';
  state.fieldBuilderDraft = { titled:false, custom:true, formId: f? f.id : null, ctx: ctx||null, formTitle: f? f.title : ((prefill && prefill.title)||''),
    sections:[{ id:'cf', title:'', isSelf:true, fields: (f? f.fields : ((prefill && prefill.fields)||[])).map(mapBuilderField) }] };
  render();
}
function openAppFormBuilder(key){
  state.fieldBuilderId = 'app';
  state.fieldBuilderDraft = { titled:false, appKey:key, sections:[{ id:'app', title:'', isSelf:true, fields:(APP_FORM_EXTRA[key]||[]).map(mapBuilderField) }] };
  render();
}
async function setActivityForm(activityId, formId){
  const a = ACTIVITIES.find(x=>x.id===activityId); if(!a) return;
  await saveActivityApi(activityToSaveBody(a, { formId: formId||'' }));
  await loadActivities();
}
async function unlinkFormFromActivity(){
  const d = state.fieldBuilderDraft; if(!d || !d.ctx) return;
  const a = ACTIVITIES.find(x=>x.id===d.ctx.activityId);
  if(!confirm(`فرم از «${a? a.title : ''}» جدا شود؟`)) return;
  try{ await setActivityForm(d.ctx.activityId, ''); closeFieldBuilder(); showToast('جدا شد'); }catch(e){ alert(e.message||'خطا'); }
}
async function deleteCustomForm(id){
  const f = CUSTOM_FORMS.find(x=>x.id===String(id)); if(!f) return;
  if(!confirm(`فرم «${f.title}» حذف شود؟`)) return;
  try{ await api('custom_forms_delete', {method:'POST', body:{id}}); closeFieldBuilder(); await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* فرم «فرم»: فرم فعالیت → سازندهٔ فیلدها ؛ فرم نرم‌افزار → پروتکل و چک‌لیست متصل */
function openFormEntity(key){
  if(String(key).startsWith('act:')) return openFormFieldsFromTab(+String(key).slice(4));
  if(String(key).startsWith('cf:')) return openCustomFormBuilder(String(key).slice(3));
  if(formByKey(key)) return openAppFormBuilder(key);
  state.formEntityKey = key; render();
}
function closeFormEntity(){ state.formEntityKey = null; render(); }
function formEntityHtml(){
  const key = state.formEntityKey; if(!key) return '';
  const f = formByKey(key); if(!f){ state.formEntityKey = null; return ''; }
  const row = kind=>{
    const x = kind==='protocol' ? formProtocols(key)[0] : formChecklists(key)[0];
    return `<div class="sf-link-row" onclick="openFormLinkFromEntity('${kind}')">
      <span class="sf-link-ico">${LINK_KIND[kind].icon()}</span>
      <span class="sf-link-lbl">${LINK_KIND[kind].label}</span>
      <span class="sf-link-val">${x? x.title : `<span style="color:var(--ink-faint)">— ندارد (کلیک برای ثبت یا انتخاب)</span>`}</span>
    </div>`;
  };
  return stdFormHtml({ entity:'فرم', isEdit:true, name:f.label, width:460, readOnly:true, onClose:'closeFormEntity', body:`
    <div class="tf-note" style="margin-top:0">بخش: ${f.section||'—'} — پروتکل متصل در سربرگ همین فرم در نرم‌افزار نمایش داده می‌شود. فیلدهای فرم‌های نرم‌افزار ثابت‌اند.</div>
    ${row('protocol')}` });
}
function openFormLinkFromEntity(kind){
  const t = {type:'form', key:state.formEntityKey};
  state.formEntityKey = null;
  if(kind==='protocol') openProtocolFor(t); else openChecklistFor(t);
}
function openFormFieldsFromTab(activityId){
  const a = ACTIVITIES.find(x=>x.id===activityId); if(!a) return;
  if(isMultiStageProcess(a)) openProcessAggregateView(a.id, 'fields'); else openFieldBuilder(a.id);
}
function openFormLinkModal(key){ openFormEntity(key); }

/* ---- فرم پروتکل (تنها فرم ثبت/ویرایش پروتکل) ---- */
function openProtocolBankModal(id, ctx){
  state.protocolBankModal = id ? String(id) : 'new';
  state.protocolBankCtx = ctx || null;
  const p = id ? protocolById(id) : null;
  state.protocolBankDraft = { title: p? p.title : (ctx? targetName(ctx) : ''), body: p? p.body : '' };
  sfForgetInputs('closeProtocolBankModal');
  state.smartTitleEdit = null;
  render();
}
function closeProtocolBankModal(){ state.protocolBankModal = null; state.protocolBankDraft = null; state.protocolBankCtx = null; render(); }
async function saveProtocolBankModal(){
  const title = document.getElementById('pb-title').value.trim();
  if(!title){ alert('عنوان پروتکل را وارد کنید.'); return; }
  const bodyEl = document.getElementById('pb-body');
  const body = bodyEl? bodyEl.innerHTML : '';
  const isEdit = state.protocolBankModal!=='new';
  const ctx = state.protocolBankCtx;
  try{
    const req = { title, body }; if(isEdit) req.id = state.protocolBankModal;
    const res = await saveProtocolApi(req);
    if(!isEdit && ctx && res && res.id) await setTargetLink(ctx, 'protocol', String(res.id));
    else await loadActivities();
    showToast(isEdit? 'پروتکل ذخیره شد' : 'پروتکل ثبت شد');
    if(res && res.id) openProtocolBankModal(String(res.id), ctx); else closeProtocolBankModal();
    return true;
  }catch(e){ alert(e.message||'خطا در ذخیره پروتکل'); }
}
async function deleteProtocolBankRow(id){
  const p = protocolById(id);
  if(!p) return;
  const nA = linkedActivitiesOf('protocol', id).length, nF = linkedFormsOf('protocol', id).filter(f=>f.kind==='app').length;
  if(nA || nF){ alert(`این پروتکل روی ${nA? fmtNum(nA)+' فعالیت' : ''}${nA&&nF?' و ':''}${nF? fmtNum(nF)+' فرم' : ''} استفاده شده است — ابتدا آن‌ها را جدا کنید.`); return; }
  if(!confirm(`پروتکل «${p.title}» حذف شود؟`)) return;
  try{ await deleteProtocolApi(id); if(state.protocolBankModal===String(id)) closeProtocolBankModal(); await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در حذف پروتکل'); }
}
function protocolBankModalHtml(){
  if(!state.protocolBankModal || !state.protocolBankDraft) return '';
  const isEdit = state.protocolBankModal!=='new';
  const d = state.protocolBankDraft;
  const ctx = state.protocolBankCtx;
  const nA = isEdit ? linkedActivitiesOf('protocol', state.protocolBankModal).length : 0;
  const nF = isEdit ? linkedFormsOf('protocol', state.protocolBankModal).length : 0;
  const tools = isEdit ? '' : `<input type="file" id="pb-docx-input" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" style="display:none" onchange="handleProtocolDocx(this)"/>
        <button type="button" class="icon-only-btn" title="آپلود فایل Word — ساخت گروهی پروتکل‌ها" onclick="openProtocolImport()">${ICO.upload}</button>`;
  return stdFormHtml({ recordId: isEdit? state.protocolBankModal : null, entity:'پروتکل', isEdit, name: isEdit? (protocolById(state.protocolBankModal)||{}).title : '', width:640, tools, z:1100, stayOpen:true, formKey:'protocol',
    onSave:'saveProtocolBankModal()', onClose:'closeProtocolBankModal', onDelete: isEdit? `deleteProtocolBankRow('${state.protocolBankModal}')` : null, body:`
      ${nA+nF>1? `<div class="tf-note">این پروتکل در ${[nA? fmtNum(nA)+' فعالیت' : '', nF? fmtNum(nF)+' فرم' : ''].filter(Boolean).join(' و ')} استفاده شده — تغییر اینجا همه‌جا اعمال می‌شود.</div>` : ''}
      <div class="field"><label>عنوان پروتکل</label>${smartTitleHtml('protocol', 'pb-title', d.title||'')}</div>
      <div class="field"><label>متن پروتکل</label>
        ${richTextToolbarHtml()}
        <div id="pb-body" class="proto-ed" contenteditable="true" dir="rtl" style="min-height:220px;max-height:46vh">${d.body||''}</div>
      </div>` }) + protocolImportModalHtml();
}

/* ---- فرم چک‌لیست (تنها فرم ثبت/ویرایش چک‌لیست) ---- */
function openChecklistForm(id, ctx){
  const c = id ? checklistById(id) : null;
  state.checklistForm = { id: c? c.id : null, ctx: ctx||null, draft:{ title: c? c.title : (ctx? targetName(ctx) : ''), items: c? c.items.map(it=>({text:it.text||''})) : [] } };
  sfForgetInputs('closeChecklistForm');
  state.smartTitleEdit = null;
  render();
}
function closeChecklistForm(){ state.checklistForm = null; render(); }
function harvestChecklistDraft(){
  const f = state.checklistForm; if(!f) return;
  const t = document.getElementById('ck-title'); if(t) f.draft.title = t.value;
  f.draft.items.forEach((it,i)=>{ const el = document.getElementById('ck-item-'+i); if(el) it.text = el.value; });
}
function ckAddItem(){
  harvestChecklistDraft();
  const el = document.getElementById('ck-new'); const v = el? el.value.trim() : '';
  if(!v) return;
  state.checklistForm.draft.items.push({text:v}); render();
  setTimeout(()=>{ const n = document.getElementById('ck-new'); if(n){ n.value=''; n.focus(); } }, 30);
}
function ckRemoveItem(i){ harvestChecklistDraft(); state.checklistForm.draft.items.splice(i,1); render(); }
DND_HANDLERS.ck = (g, from, to)=>{ harvestChecklistDraft(); arrMove(state.checklistForm.draft.items, from, to); sfForgetInputs('closeChecklistForm'); render(); };
async function saveChecklistForm(){
  harvestChecklistDraft();
  const f = state.checklistForm; if(!f) return;
  const title = (f.draft.title||'').trim();
  if(!title){ alert('عنوان چک‌لیست را وارد کنید.'); return; }
  const pending = document.getElementById('ck-new'); if(pending && pending.value.trim()){ f.draft.items.push({text:pending.value.trim()}); pending.value = ''; }
  const items = f.draft.items.filter(it=>(it.text||'').trim()).map(it=>({text:it.text.trim()}));
  try{
    const res = await api('checklists_save', {method:'POST', body: Object.assign(f.id? {id:f.id} : {}, { title, items })});
    if(!f.id && f.ctx && res && res.id) await setTargetLink(f.ctx, 'checklist', String(res.id));
    else await loadActivities();
    showToast(f.id? 'چک‌لیست ذخیره شد' : 'چک‌لیست ثبت شد');
    if(res && res.id) openChecklistForm(String(res.id), f.ctx); else closeChecklistForm();
    return true;
  }catch(e){ alert(e.message||'خطا در ذخیرهٔ چک‌لیست'); }
}
async function deleteChecklist(id){
  const c = checklistById(id); if(!c) return;
  const nA = linkedActivitiesOf('checklist', id).length, nF = linkedFormsOf('checklist', id).filter(f=>f.kind==='app').length;
  if(nA || nF){ alert('این چک‌لیست روی فعالیت یا فرمی استفاده شده است — ابتدا آن‌ها را جدا کنید.'); return; }
  if(!confirm(`چک‌لیست «${c.title}» حذف شود؟`)) return;
  try{ await api('checklists_delete', {method:'POST', body:{id}}); state.checklistForm = null; await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function checklistFormHtml(){
  const f = state.checklistForm; if(!f) return '';
  const isEdit = !!f.id;
  const c = isEdit ? checklistById(f.id) : null;
  if(isEdit && !c){ state.checklistForm = null; return ''; }
  const items = f.draft.items;
  const arrow = up => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="${up?'6 15 12 9 18 15':'6 9 12 15 18 9'}"/></svg>`;
  const nA = isEdit ? linkedActivitiesOf('checklist', f.id).length : 0, nF = isEdit ? linkedFormsOf('checklist', f.id).length : 0;
  return stdFormHtml({ entity:'چک‌لیست', isEdit, name: c? c.title : '', width:520, z:1100, stayOpen:true,
    onSave:'saveChecklistForm()', onClose:'closeChecklistForm', onDelete: isEdit? `deleteChecklist('${f.id}')` : null, body:`
      ${nA+nF>1? `<div class="tf-note">این چک‌لیست در ${[nA? fmtNum(nA)+' فعالیت' : '', nF? fmtNum(nF)+' فرم' : ''].filter(Boolean).join(' و ')} استفاده شده — تغییر اینجا همه‌جا اعمال می‌شود.</div>` : ''}
      <div class="field"><label>عنوان چک‌لیست</label>${smartTitleHtml('checklist', 'ck-title', f.draft.title||'')}</div>
      <div class="field"><label>موارد</label>
        <div class="ck-items">${items.map((it,i)=>`<div class="ck-item" ${dndRow('ck', i)}>
          ${dndGrip('ck', i)}
          <input id="ck-item-${i}" value="${(it.text||'').replace(/"/g,'&quot;')}"/>
          <button type="button" class="icon-only-btn" title="حذف مورد" onclick="ckRemoveItem(${i})">${ICO.trash}</button>
        </div>`).join('') || '<div style="color:var(--ink-faint);font-size:12.5px;padding:2px 0 8px">هنوز موردی اضافه نشده</div>'}</div>
        <div class="ck-add"><input id="ck-new" placeholder="مورد جدید…" onkeydown="if(event.key==='Enter'){event.preventDefault();ckAddItem();}"/><button type="button" class="btn secondary" onclick="ckAddItem()">افزودن</button></div>
      </div>` });
}
/* ---- ورود گروهی پروتکل از Word: هر «عنوان ۱» (Heading 1) = عنوان یک پروتکل، متن زیرش = متن همان پروتکل ---- */
function openProtocolImport(){ const el = document.getElementById('pb-docx-input'); if(el) el.click(); }
async function handleProtocolDocx(input){
  const file = input.files && input.files[0];
  input.value = '';
  if(!file) return;
  if(!/\.docx$/i.test(file.name)){ alert('فقط فایل Word با پسوند .docx پذیرفته می‌شود.'); return; }
  if(typeof mammoth==='undefined'){ alert('کتابخانهٔ خواندن فایل Word بارگذاری نشد — اتصال اینترنت را بررسی کنید.'); return; }
  try{
    const res = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }, {
      styleMap: ["p[style-name='عنوان 1'] => h1:fresh", "p[style-name='عنوان ۱'] => h1:fresh", "p[style-name='Title'] => h1:fresh"],
    });
    const items = splitProtocolsFromHtml(res.value);
    if(!items.length){ alert('هیچ خطی با سبک «عنوان ۱» (Heading 1) در فایل پیدا نشد — راهنمای فرم (آیکون پروتکل) را ببینید.'); if(formProtocols('protocol').length) openFormGuide('protocol'); return; }
    const existing = new Set(PROTOCOLS.map(p=>p.title.trim()));
    state.protocolImport = { fileName:file.name, items: items.map(x=>({ ...x, dup: existing.has(x.title), on:true })) };
    render();
  }catch(e){ alert('خطا در خواندن فایل Word — مطمئن شوید فایل .docx سالم است.'); }
}
function splitProtocolsFromHtml(html){
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
  const out = []; let cur = null;
  Array.from(doc.body.firstChild.childNodes).forEach(n=>{
    if(n.nodeType===1 && n.tagName==='H1'){
      const title = n.textContent.replace(/\s+/g,' ').trim();
      cur = title ? { title, parts:[] } : null;
      if(cur) out.push(cur);
      return;
    }
    if(!cur) return;
    if(n.nodeType===1) cur.parts.push(n.outerHTML);
    else if(n.nodeType===3 && n.textContent.trim()) cur.parts.push(`<p>${n.textContent}</p>`);
  });
  return out.map(x=>({ title:x.title.slice(0,250), body:x.parts.join('').replace(/^(<p><\/p>)+|(<p><\/p>)+$/g,'') }));
}
function toggleProtocolImportItem(i){ const it = state.protocolImport && state.protocolImport.items[i]; if(it){ it.on = !it.on; render(); } }
function toggleProtocolImportAll(){ const im = state.protocolImport; if(!im) return; const all = im.items.every(x=>x.on); im.items.forEach(x=>x.on = !all); render(); }
function closeProtocolImport(){ state.protocolImport = null; render(); }
async function saveProtocolImport(){
  const im = state.protocolImport; if(!im || im.saving) return;
  const list = im.items.filter(x=>x.on);
  if(!list.length){ alert('هیچ پروتکلی انتخاب نشده.'); return; }
  im.saving = true; im.done = 0; render();
  try{
    for(const it of list){ await saveProtocolApi({ title:it.title, body:it.body }); im.done++; render(); }
    showToast(`${fmtNum(list.length)} پروتکل جدید ذخیره شد`);
    state.protocolImport = null; state.protocolBankModal = null; state.protocolBankDraft = null;
    await loadActivities();
    render();
  }catch(e){ im.saving = false; alert((e.message||'خطا در ذخیره') + ` — ${fmtNum(im.done)} پروتکل ذخیره شد.`); await loadActivities(); render(); }
}
function protocolImportModalHtml(){
  const im = state.protocolImport;
  if(!im) return '';
  const n = im.items.filter(x=>x.on).length;
  const allOn = im.items.every(x=>x.on);
  return stdFormHtml({ entity:'پروتکل‌های پیدا‌شده در فایل', isEdit:true, name:'', width:600, z:1100, onSave:`saveProtocolImport()`, saveLabel:im.saving? `در حال ذخیره… ${fmtNum(im.done||0)}/${fmtNum(n)}` : `ذخیرهٔ ${fmtNum(n)} پروتکل`, onClose:'closeProtocolImport', readOnly:(im.saving||!n), body:`
      <div class="tf-note">${fmtNum(im.items.length)} پروتکل در «${im.fileName}» پیدا شد. هرکدام به‌صورت یک پروتکل جدید ذخیره می‌شود.</div>
      <div class="fm-row fm-all" onclick="toggleProtocolImportAll()">${checkDotHtml(allOn,18)}<span>همه</span></div>
      <div style="max-height:46vh;overflow-y:auto">
        ${im.items.map((it,i)=>{ const txt = it.body.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim();
          return `<div class="pi-item" onclick="toggleProtocolImportItem(${i})">
            ${checkDotHtml(it.on,18)}
            <div style="flex:1;min-width:0">
              <div style="font-weight:800;font-size:13px;display:flex;align-items:center;gap:6px">${it.title}${it.dup? `<span class="pi-dup">هم‌نام با پروتکل موجود</span>` : ''}</div>
              <div class="pi-snip">${txt ? txt.slice(0,140) : '<span style="color:var(--red)">بدون متن</span>'}</div>
            </div>
          </div>`; }).join('')}
      </div>` });
}
function pageActivitiesTab(){
  const f = state.actFilters;
  const deptTab = state.actDeptTab || 'all';
  const list = ACTIVITIES.filter(a=>!a.parentId).filter(a=>{
    if(deptTab!=='all' && a.department!==deptTab) return false;
    if(f.owner && a.ownerRoleId!==f.owner) return false;
    return true;
  });
  const q = x => String(x||'').replace(/"/g,'&quot;');
  const gripSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>';
  const ib = 'width:28px;height:24px';
  const cols = [
    { id:'title', label:'فعالیت', align:'right', menuLabel:'فعالیت',
      sort:a=>a.title, filter:true, text:a=>a.title,
      cell:(a,isChild)=> isChild
        ? `<span style="display:inline-flex;align-items:center;gap:10px"><span onpointerdown="actStepPointerDown(event, ${a.id})" onclick="event.stopPropagation()" style="touch-action:none;cursor:grab;color:#C9C9C4;display:inline-flex" title="جابه‌جایی">${gripSvg}</span><span style="color:var(--ink-faint)">•</span><span style="font-weight:600">${a.title}</span></span>`
        : `<span style="display:inline-flex;align-items:center;gap:12px"><span ${sortedSteps(a.id).length || a.runMode==='staged' ? `onclick="event.stopPropagation();toggleActRowExpand(${a.id})" title="${state.actExpandedId===a.id?'بستن مراحل':'نمایش مراحل'}"` : ''} style="font-size:15px;color:var(--ink-faint);width:14px;text-align:center;cursor:pointer">${sortedSteps(a.id).length || a.runMode==='staged' ? (state.actExpandedId===a.id?'−':'+') : ''}</span><span style="font-weight:800;font-size:13px">${a.title}</span></span>` },
    { id:'owner', label:'مسئول', width:130, sort:a=>activityOwnerLabel(a), cell:a=>activityOwnerLabel(a)||'—' },
    { id:'schedule', label:'زمان اجرا', width:150, sort:a=>activityScheduleLabel(a), cell:a=>activityScheduleLabel(a) },
    { id:'protocol', label:'پروتکل', width:64, cell:a=> isMultiStageProcess(a)
        ? linkIconHtml('protocol', sortedSteps(a.id).some(st=>st.protocolId), `openProcessAggregateView(${a.id},'protocol')`, 'پروتکل مراحل')
        : linkIconHtml('protocol', !!(a.protocolId || a.protocol), a.protocolId || !a.protocol ? `openProtocolFor({type:'activity', id:${a.id}})` : `openProtocolEditor(${a.id})`) },
    { id:'form', label:'فرم', width:60, cell:a=>`<button class="icon-only-btn link-ico ${hasFormFields(a)?'on':'off'}" title="فرم فعالیت" onclick="event.stopPropagation();${isMultiStageProcess(a)?`openProcessAggregateView(${a.id},'fields')`:`openFieldBuilder(${a.id})`}">${ICO.form}</button>` },
    { id:'checklist', label:'چک‌لیست', width:70, cell:a=> isMultiStageProcess(a)
        ? linkIconHtml('checklist', sortedSteps(a.id).some(st=>checklistItems(st).length), `openProcessAggregateView(${a.id},'checklist')`, 'چک‌لیست مراحل')
        : linkIconHtml('checklist', !!checklistItems(a).length, `openChecklistFor({type:'activity', id:${a.id}})`) },
    { id:'history', label:'سوابق', width:64, cell:(a,isChild)=> isChild ? '' : (()=>{ const n = ACTIVITY_LOGS.filter(l=>l.activityId===a.id && l.result).length; return `<button class="icon-only-btn" style="width:auto;min-width:28px;height:24px;padding:0 6px;gap:4px;${n?'':'color:var(--ink-faint)'}" title="سوابق اجرا" onclick="event.stopPropagation();openActHistory(${a.id})">${ICO.clock}${n?`<span class="num" style="font-size:10.5px">${fmtNum(n)}</span>`:''}</button>`; })() },
    { id:'kpi', defaultHidden:true, label:'KPI', width:80, cell:a=>a.kpi||'—' },
    { id:'purpose', defaultHidden:true, label:'خروجی', width:110, ellipsis:true, text:a=>a.purpose||'', cell:a=>a.purpose||'—' },
  ];
  const runHistoryHtml = (processId) => {
    const logs = ACTIVITY_LOGS.filter(l=>l.activityId===processId && l.result).sort((x,y)=>y.id-x.id);
    if(!logs.length) return '';
    return `<div style="font-size:11px;font-weight:800;color:var(--ink-faint);margin-bottom:6px">سوابق اجرا</div>
      ${logs.map(l=>{
        let data={}; try{ data=JSON.parse(l.result||'{}'); }catch(e){}
        if(Array.isArray(data)) data = {status:'done', steps:data};
        const steps = Array.isArray(data.steps)? data.steps : [];
        const done = computeRunDoneCount(steps);
        const statusBadge = statusBadge3(data.status);
        const [ly,lm,ld] = (l.date||'').split('-');
        return `<div class="rowlink" style="display:flex;align-items:center;gap:10px;padding:6px 4px;font-size:12px;cursor:pointer" onclick="state.actHistoryId=null;openActivityRunLog(${l.id})">
          <div class="num" style="white-space:nowrap;color:var(--ink-soft)">${ld?fmtDate(ld,lm,ly):l.date}</div>
          <div style="flex:1;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${runLogTitle(l)}</div>
          <div>${statusBadge}</div>
          <div class="num" style="color:var(--ink-faint)">${fmtNum(done)} / ${fmtNum(steps.length)}</div>
        </div>`;
      }).join('')}`;
  };
  const expandHtml = a => {
    if(state.actExpandedId!==a.id) return '';
    const noSteps = !sortedSteps(a.id).length;
    return (noSteps && a.runMode==='staged') ? `<div class="dt-expand-pad"><button class="btn small" style="background:#000" onclick="event.stopPropagation();openActivityModal(${a.id})">+ افزودن مرحله</button></div>` : '';
  };
  return pageShell({ title:'فرایندها', tools:`
    ${pgSelectHtml('actDept', [['all','همهٔ واحدها'], ...DEPARTMENTS.map(d=>[d,d])], deptTab, "changeActDeptTab('%V%')")}
    ${pgSelectHtml('actOwner', [['','همه مسئول‌ها'], ...ROLES.map(r=>[r.id,r.name])], f.owner||'', "changeActFilter('owner','%V%')")}
    ${dtSearchBoxHtml('activities', cols)}
    <button class="btn" onclick="openActivityModal()">+ افزودن</button>`, body:`
  ${dentikTable('activities', {
    cols, list, paging:false, parentRows:true, actionsWidth:64, emptyText:'فرایندی یافت نشد', expandHtml,
    rowClick: a=>`editActivity(${a.id})`,
    children: a=> state.actExpandedId===a.id ? sortedSteps(a.id).map(st=>({ row:st, cls:'dt-click', attrs:`data-act-step-id="${st.id}" onclick="editActivity(${st.id})"`,
        style: actStepDragId===st.id ? 'transform:scale(1.015) translateY(-2px);box-shadow:0 8px 18px rgba(0,0,0,.16);position:relative;z-index:10;transition:transform .12s,box-shadow .12s' : 'transition:transform .12s,box-shadow .12s' })) : [],
    rowActions: (a,isChild)=> isChild
      ? `<td class="dt-actions" style="white-space:nowrap" onclick="event.stopPropagation()">${(ACTIVITIES.find(x=>x.id===a.parentId)||{}).runMode==='staged'? `<button class="icon-only-btn" style="width:22px;height:20px;background:#000;color:#fff;border-color:#000" title="افزودن فعالیت" onclick="openActivityModal(${a.parentId}, ${a.id})">${ICO.plus||'+'}</button>` : ''}</td>`
      : `<td class="dt-actions" style="white-space:nowrap"><button class="icon-only-btn" title="اجرای فرایند" style="width:26px;height:22px;border-radius:50%;background:#111;color:#fff" onclick="event.stopPropagation();startActivityRun(${a.id}, null, true)">${ICO.play}</button></td>`,
  })}
  ${checklistEditorModalHtml()}
  ${activityRunModalHtml()}
  ${fieldBuilderModalHtml()}
  ${actHistoryModalHtml(runHistoryHtml)}
  ${processAggregateViewModalHtml()}
  ` });
}
function openActHistory(id){ state.actHistoryId = id; render(); }
function closeActHistory(){ state.actHistoryId = null; render(); }
function actHistoryModalHtml(runHistoryHtml){
  if(!state.actHistoryId) return '';
  const a = ACTIVITIES.find(x=>x.id===state.actHistoryId);
  if(!a) return '';
  return stdFormHtml({ entity:'سوابق اجرا', isEdit:true, name:a.title, width:440, readOnly:true, onClose:'closeActHistory', body:`
    <div style="max-height:56vh;overflow-y:auto;margin-top:8px">${runHistoryHtml(a.id) || '<div style="color:var(--ink-faint);font-size:13px;padding:14px 0">هنوز اجرایی ثبت نشده</div>'}</div>` });
}
function changeActDeptTab(d){ state.actDeptTab = d; render(); }
function sortedSteps(parentId){
  return ACTIVITIES.filter(a=>a.parentId===parentId).sort((a,b)=>{
    const ao=a.stepOrder, bo=b.stepOrder;
    if(ao==null && bo==null) return a.id-b.id;
    if(ao==null) return 1;
    if(bo==null) return -1;
    return ao-bo;
  });
}
async function moveActStepUp(stepId){
  const s = ACTIVITIES.find(x=>x.id===stepId); if(!s) return;
  const siblings = sortedSteps(s.parentId);
  siblings.forEach((sib,idx)=>{ sib.stepOrder = idx+1; });
  const idx = siblings.findIndex(x=>x.id===stepId);
  if(idx>0){ const tmp=siblings[idx].stepOrder; siblings[idx].stepOrder=siblings[idx-1].stepOrder; siblings[idx-1].stepOrder=tmp; }
  try{ await Promise.all(siblings.map(saveActStepOrder)); await loadActivities(); render(); }
  catch(e){ showToast('خطا در جابه‌جایی'); }
}
async function moveActStepDown(stepId){
  const s = ACTIVITIES.find(x=>x.id===stepId); if(!s) return;
  const siblings = sortedSteps(s.parentId);
  siblings.forEach((sib,idx)=>{ sib.stepOrder = idx+1; });
  const idx = siblings.findIndex(x=>x.id===stepId);
  if(idx>=0 && idx<siblings.length-1){ const tmp=siblings[idx].stepOrder; siblings[idx].stepOrder=siblings[idx+1].stepOrder; siblings[idx+1].stepOrder=tmp; }
  try{ await Promise.all(siblings.map(saveActStepOrder)); await loadActivities(); render(); }
  catch(e){ showToast('خطا در جابه‌جایی'); }
}
function activityToSaveBody(a, overrides){
  return Object.assign({
    id:a.id, parentId:a.parentId, type:a.type, runMode:a.runMode||'staged', execMode:a.execMode||'parallel', department:a.department, title:a.title, purpose:a.purpose, protocol:a.protocol, protocolId:a.protocolId||'',
    scheduleType:a.scheduleType, schYear:a.schYear, schMonth:a.schMonth, schDay:a.schDay, weekday:a.weekday, monthDay:a.monthDay,
    timeFrom:a.timeFrom, timeTo:a.timeTo, processStartCondition:a.processStartCondition, stepOrder:a.stepOrder,
    ownerRoleId:a.ownerRoleId, kpi:a.kpi, active:a.active, checklist:a.checklist, formFields:a.formFields, checklistId:a.checklistId||'', formId:a.formId||'',
  }, overrides||{});
}
function saveActStepOrder(a){ return saveActivityApi(activityToSaveBody(a)); }
function checklistItems(a){
  const c = a && a.checklistId ? checklistById(a.checklistId) : null;
  if(c) return c.items;
  try{ const v = JSON.parse(a.checklist||'[]'); return Array.isArray(v)? v : []; }catch(e){ return []; }
}
function hasChecklist(a){ return docSections(a).items.some(s=>checklistItems(s).length>0); }
function hasFormFields(a){ return docSections(a).items.some(s=>activityFormFields(s).length>0); }
function openChecklistEditor(activityId){ state.checklistEditorId = activityId; render(); }
function closeChecklistEditor(){ state.checklistEditorId = null; render(); }
function checklistEditorModalHtml(){
  if(!state.checklistEditorId) return '';
  const a = ACTIVITIES.find(x=>x.id===state.checklistEditorId);
  if(!a) return '';
  const {titled, items:secs} = docSections(a);
  return stdFormHtml({ entity:'چک‌لیست', isEdit:true, name:'', width:580, readOnly:true, onClose:'closeChecklistEditor', body:`<div class="tf-note">${a.title}</div>
      <div style="max-height:58vh;overflow-y:auto">
      ${secs.map((s,sIdx)=>{
        const items = checklistItems(s);
        return `${titled?docHead(!s.parentId, s.title, sIdx):''}
        <div style="display:flex;flex-direction:column;margin-bottom:10px">
          ${items.map((it,idx)=>`<div class="tk-chk" style="padding:7px 2px">
            <button class="icon-only-btn" style="width:24px;height:26px" ${idx===0?'disabled':''} onclick="moveChecklistItem(${s.id},${idx},-1)"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 15 12 9 18 15"/></svg></button>
            <button class="icon-only-btn" style="width:24px;height:26px" ${idx===items.length-1?'disabled':''} onclick="moveChecklistItem(${s.id},${idx},1)"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></button>
            <input value="${(it.text||'').replace(/"/g,'&quot;')}" style="flex:1;font-size:13px;border:1px solid transparent;border-radius:6px;padding:5px 8px;font-family:inherit;background:transparent" onfocus="this.style.borderColor='var(--border-strong)'" onblur="this.style.borderColor='transparent';editChecklistItem(${s.id},${idx},this.value)"/>
            <button class="icon-only-btn" style="width:26px;height:26px" onclick="removeChecklistItem(${s.id},${idx})">${ICO.trash}</button>
          </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:6px 0">هنوز موردی اضافه نشده</div>`}
        </div>
        <div style="display:flex;gap:8px;margin-bottom:14px">
          <input id="checklist-new-${s.id}" placeholder="مورد جدید..." style="flex:1" onkeydown="if(event.key==='Enter'){event.preventDefault();addChecklistItem(${s.id});}"/>
          <button class="btn small" onclick="addChecklistItem(${s.id})">افزودن</button>
        </div>`;
      }).join('')}
      </div>` });
}
async function persistChecklist(a, items){
  a.checklist = JSON.stringify(items.map(it=>({text:it.text})));
  try{ await saveActivityApi(activityToSaveBody(a)); render(); }
  catch(e){ showToast('خطا در ذخیرهٔ چک‌لیست'); }
}
function addChecklistItem(sid){
  const input = document.getElementById('checklist-new-'+sid);
  const text = input.value.trim();
  if(!text) return;
  const a = ACTIVITIES.find(x=>x.id===sid);
  const items = checklistItems(a);
  items.push({text});
  persistChecklist(a, items);
}
function editChecklistItem(sid, idx, v){
  const a = ACTIVITIES.find(x=>x.id===sid); const items = checklistItems(a);
  v = v.trim();
  if(!v || !items[idx] || items[idx].text===v) return;
  items[idx].text = v; persistChecklist(a, items);
}
function moveChecklistItem(sid, idx, dir){
  const a = ACTIVITIES.find(x=>x.id===sid); const items = checklistItems(a); const k = idx+dir;
  if(k<0 || k>=items.length) return;
  const t = items[idx]; items[idx] = items[k]; items[k] = t; persistChecklist(a, items);
}
function removeChecklistItem(sid, idx){
  const a = ACTIVITIES.find(x=>x.id===sid);
  const items = checklistItems(a);
  items.splice(idx,1);
  persistChecklist(a, items);
}
const FIELD_TYPE_LABEL = {
  short_text:'متن کوتاه', long_text:'متن بلند', number:'عدد', money:'مبلغ', date:'تاریخ تک‌روزه', date_range:'تاریخ بازه‌ای',
  select:'انتخاب از لیست', boolean:'بله / خیر', checklist:'چک‌لیست', file:'فایل',
};
/* موجودیت‌های نرم‌افزار — منبع گزینه‌های فیلدهای select/checklist در فرم‌ساز.
   برای معرفی یک موجودیت جدید، فقط یک آبجکت به همین آرایه اضافه کن: {key, label, list:()=>آرایه, nameField}.
   list باید تابع باشد (نه رفرنس مستقیم به آرایه) چون بعضی آرایه‌ها بعد از لود از سرور دوباره assign می‌شوند. */
const ENTITY_REGISTRY = [
  { key:'customers', label:'مشتریان', list:()=>CUSTOMERS, nameField:'name' },
  { key:'products', label:'محصولات', list:()=>PRODUCTS, nameField:'name' },
  { key:'users', label:'کاربران', list:()=>APP_USERS, nameField:'fullName' },
  { key:'mktChannels', label:'کانال‌های بازاریابی', list:()=>MKT_CHANNELS, nameField:'name' },
  { key:'businessUnits', label:'واحدهای کسب‌وکار', list:()=>BUSINESS_UNITS, nameField:'name' },
  { key:'adTypes', label:'روش‌های تبلیغات', list:()=>AD_TYPES_LIST, nameField:'name' },
  { key:'objectives', label:'اهداف', list:()=>OKR_OBJECTIVES, nameField:'title' },
  { key:'keyResults', label:'نتایج کلیدی', list:()=>OKR_KRS, nameField:'title' },
  { key:'tasks', label:'تسک‌ها', list:()=>MEETING_ACTIONS, nameField:'title' },
  { key:'meetings', label:'جلسات', list:()=>MEETINGS, nameField:'title' },
  { key:'processes', label:'فرایندها', list:()=>ACTIVITIES.filter(a=>!a.parentId), nameField:'title' },
  { key:'ads', label:'تبلیغات', list:()=>MKT_ADS, nameField:'title' },
  { key:'sales', label:'فروش‌ها', list:()=>SALES, nameField:'customerName' },
  { key:'protocols', label:'پروتکل‌ها', list:()=>PROTOCOLS, nameField:'title' },
  { key:'campaigns', label:'کمپین‌ها', list:()=>campaignRunsList(), nameField:'name' },
];
function fieldOptionsOf(f){
  if(f.optionsSource){
    const e = ENTITY_REGISTRY.find(x=>x.key===f.optionsSource);
    if(e) return e.list().map(x=>String(x[e.nameField]||'')).filter(Boolean);
  }
  return f.options||[];
}
/* فیلدهای یک فعالیت = فیلدهای فرمِ متصل به آن (activities.form_id)؛ فیلدهای داخلی قدیمی فقط تا اجرای migration */
function activityFormFields(a){
  const cf = a && a.formId ? CUSTOM_FORMS.find(f=>f.id===String(a.formId)) : null;
  const mapT = f=> f.type==='customer' ? {...f, type:'select', optionsSource:'customers'} : f.type==='product' ? {...f, type:'select', optionsSource:'products'} : f;
  if(cf) return cf.fields.map(mapT);
  try{
    const v = JSON.parse(a.formFields||'[]');
    if(!Array.isArray(v)) return [];
    return v.map(f=>{
      if(f.type==='customer') return {...f, type:'select', optionsSource:'customers'};
      if(f.type==='product') return {...f, type:'select', optionsSource:'products'};
      return f;
    });
  }catch(e){ return []; }
}
function openFieldBuilder(activityId){
  const a = ACTIVITIES.find(x=>x.id===activityId);
  if(!a) return;
  if(!isMultiStageProcess(a)){
    const legacy = a.formId ? null : activityFormFields(a);
    return openCustomFormBuilder(a.formId || null, { activityId:a.id }, legacy && legacy.length ? { title:a.title, fields:legacy } : { title:a.title });
  }
  const {titled, items} = docSections(a);
  state.fieldBuilderId = activityId;
  state.fieldBuilderDraft = { titled, sections: items.map(s=>({
    id:s.id, title:s.title, isSelf:!s.parentId,
    fields: activityFormFields(s).map(f=>({
      id:f.id||('f'+Math.random().toString(36).slice(2,9)), label:f.label||'', type:f.type||'short_text',
      required:!!f.required, options:f.options||[], size:f.size==='half'?'half':'full',
      optionsSource:f.optionsSource||'', selectAll:!!f.selectAll, multi:!!f.multi,
    })),
  })) };
  render();
}
function closeFieldBuilder(){ state.fieldBuilderId=null; state.fieldBuilderDraft=null; render(); }
function harvestFieldBuilderDraft(){
  const d = state.fieldBuilderDraft;
  if(!d) return;
  const t = document.getElementById('cf-title'); if(t) d.formTitle = t.value;
  d.sections.forEach((sec,si)=>sec.fields.forEach((f,i)=>{
    const k = si+'-'+f.id;
    const labelEl = document.getElementById('ff-label-'+k);
    if(labelEl) f.label = labelEl.value;
    const reqEl = document.getElementById('ff-required-'+k);
    if(reqEl) f.required = reqEl.checked;
    if(f.type==='select' || f.type==='checklist'){
      const srcEl = document.getElementById('ff-src-'+k);
      if(srcEl) f.optionsSource = srcEl.value;
      if(!f.optionsSource){
        f.options = (f.options||[]).map((o,j)=>{ const el = document.getElementById(`ff-opt-${k}-${j}`); return el ? el.value : o; });
      }
    }
    if(f.type==='checklist' || f.type==='select'){
      const allEl = document.getElementById('ff-selall-'+k);
      if(allEl) f.selectAll = allEl.checked;
      const mEl = document.getElementById('ff-multi-'+k);
      if(mEl) f.multi = mEl.checked;
    }
  }));
}
function addFieldBuilderField(si){
  harvestFieldBuilderDraft();
  state.fieldBuilderDraft.sections[si].fields.push({ id:'f'+Math.random().toString(36).slice(2,9), label:'', type:'short_text', required:false, options:[], size:'full', optionsSource:'', selectAll:false });
  render();
}
function removeFieldBuilderField(si,i){
  harvestFieldBuilderDraft();
  state.fieldBuilderDraft.sections[si].fields.splice(i,1);
  render();
}
let fieldDragKey = null;
function fieldPointerDown(e, si, i){
  e.preventDefault();
  harvestFieldBuilderDraft();
  const f = state.fieldBuilderDraft.sections[si].fields[i];
  fieldDragKey = si+':'+f.id;
  document.body.style.userSelect = 'none';
  document.body.style.cursor = 'grabbing';
  document.addEventListener('pointermove', fieldPointerMove);
  document.addEventListener('pointerup', fieldPointerUp);
}
function fieldPointerMove(e){
  if(fieldDragKey===null) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if(!el) return;
  const row = el.closest('[data-field-key]');
  if(!row) return;
  const targetKey = row.getAttribute('data-field-key');
  if(targetKey===fieldDragKey) return;
  const [dragSi, dragId] = fieldDragKey.split(':');
  const [targetSi, targetId] = targetKey.split(':');
  if(dragSi!==targetSi) return;
  const arr = state.fieldBuilderDraft.sections[+dragSi].fields;
  const fromIdx = arr.findIndex(f=>f.id===dragId);
  const toIdx = arr.findIndex(f=>f.id===targetId);
  if(fromIdx<0||toIdx<0) return;
  const [moved] = arr.splice(fromIdx,1);
  arr.splice(toIdx,0,moved);
  render();
}
function fieldPointerUp(){
  document.removeEventListener('pointermove', fieldPointerMove);
  document.removeEventListener('pointerup', fieldPointerUp);
  document.body.style.userSelect = '';
  document.body.style.cursor = '';
  fieldDragKey = null;
  render();
}
function addFieldOption(si,i){ harvestFieldBuilderDraft(); const f = state.fieldBuilderDraft.sections[si].fields[i]; f.options = f.options||[]; f.options.push(''); render(); }
function removeFieldOption(si,i,j){ harvestFieldBuilderDraft(); state.fieldBuilderDraft.sections[si].fields[i].options.splice(j,1); render(); }
DND_HANDLERS.fo = (g, from, to)=>{ const [, si, i] = g.split(':').map(Number); harvestFieldBuilderDraft(); arrMove(state.fieldBuilderDraft.sections[si].fields[i].options, from, to); sfForgetInputs('closeFieldBuilder'); render(); };
function changeFieldBuilderType(si,i,type){
  harvestFieldBuilderDraft();
  state.fieldBuilderDraft.sections[si].fields[i].type = type;
  render();
}
function changeFieldOptionsSource(si,i,source){
  harvestFieldBuilderDraft();
  state.fieldBuilderDraft.sections[si].fields[i].optionsSource = source;
  render();
}
async function saveFieldBuilder(){
  harvestFieldBuilderDraft();
  const d = state.fieldBuilderDraft;
  if(d.appKey){
    const fields = d.sections[0].fields.filter(f=>f.label.trim()).map(f=>({...f, options:(f.options||[]).map(x=>x.trim()).filter(Boolean)}));
    try{ await api('app_form_fields_save', {method:'POST', body:{ formKey:d.appKey, fields }}); await loadActivities(); showToast('فیلدهای فرم ذخیره شد'); closeFieldBuilder(); }
    catch(e){ alert(e.message||'خطا در ذخیره'); }
    return;
  }
  if(d.custom){
    const title = (d.formTitle||'').trim();
    if(!title){ alert('عنوان فرم را وارد کنید.'); return; }
    const fields = d.sections[0].fields.filter(f=>f.label.trim()).map(f=>({...f, options:(f.options||[]).map(x=>x.trim()).filter(Boolean)}));
    try{
      const res = await api('custom_forms_save', {method:'POST', body: Object.assign(d.formId? {id:d.formId} : {}, { title, fields })});
      if(!d.formId && d.ctx && res && res.id) await setActivityForm(d.ctx.activityId, String(res.id));
      else await loadActivities();
      showToast(d.formId? 'فرم ذخیره شد' : 'فرم ثبت شد');
      if(res && res.id) openCustomFormBuilder(res.id, d.ctx); else closeFieldBuilder();
      return true;
    }catch(e){ alert(e.message||'خطا در ذخیرهٔ فرم'); return; }
  }
  try{
    for(const sec of d.sections){
      const a = ACTIVITIES.find(x=>x.id===sec.id);
      if(!a) continue;
      const fields = sec.fields.filter(f=>f.label.trim()).map(f=>({...f, options:(f.options||[]).map(x=>x.trim()).filter(Boolean)}));
      a.formFields = JSON.stringify(fields);
      await saveActivityApi(activityToSaveBody(a));
    }
    showToast('فرم ذخیره شد');
    closeFieldBuilder();
  }catch(e){ showToast('خطا در ذخیرهٔ فرم'); }
}
function fieldBuilderModalHtml(){
  if(!state.fieldBuilderId || !state.fieldBuilderDraft) return '';
  const d = state.fieldBuilderDraft;
  const a = (d.custom || d.appKey) ? { title:d.formTitle||'' } : ACTIVITIES.find(x=>x.id===state.fieldBuilderId);
  if(!a) return '';
  const optionsNeeded = (t) => t==='select' || t==='checklist';
  const inp = 'border:1px solid var(--border-strong);border-radius:var(--radius);padding:7px 9px;font-size:12.5px;font-family:inherit;background:var(--bg);color:var(--ink)';
  const arrow = (dirUp) => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="${dirUp?'6 15 12 9 18 15':'6 9 12 15 18 9'}"/></svg>`;
  const fieldGripSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg>';
  const head = `<div style="display:flex;align-items:center;gap:8px;padding:0 4px 6px;font-size:11px;font-weight:800;color:var(--ink-faint)">
    <div style="width:28px"></div>
    <div style="flex:2">برچسب</div>
    <div style="width:112px">نوع</div>
    <div style="width:50px;text-align:center">اجباری</div>
    <div style="width:28px"></div>
  </div>`;
  const secHtml = d.sections.map((sec,si)=>{
    const rows = sec.fields.map((f,i)=>{
      const k = si+'-'+f.id;
      const dragKey = si+':'+f.id;
      const dragging = fieldDragKey===dragKey;
      const liftStyle = dragging
        ? 'transform:scale(1.02) translateY(-2px);box-shadow:0 10px 26px rgba(0,0,0,.18);background:#fff;border-radius:10px;position:relative;z-index:20;transition:transform .12s ease,box-shadow .12s ease'
        : 'transition:transform .12s ease,box-shadow .12s ease';
      return `<div data-field-key="${dragKey}" style="${liftStyle}">
      <div style="display:flex;align-items:center;gap:8px;padding:6px 4px;border-bottom:1px solid var(--border)">
        <div onpointerdown="fieldPointerDown(event,${si},${i})" title="جابه‌جایی" style="width:28px;align-self:stretch;display:flex;align-items:center;justify-content:center;flex:none;touch-action:none;cursor:${dragging?'grabbing':'grab'};color:#C9C9C4">${fieldGripSvg}</div>
        <input id="ff-label-${k}" value="${(f.label||'').replace(/"/g,'&quot;')}" placeholder="مثلاً: تعداد موجودی بررسی‌شده" style="flex:2;min-width:0;${inp}"/>
        <select onchange="changeFieldBuilderType(${si},${i}, this.value)" style="width:112px;${inp}">
          ${Object.entries(FIELD_TYPE_LABEL).map(([kk,l])=>`<option value="${kk}" ${f.type===kk?'selected':''}>${l}</option>`).join('')}
        </select>
        <div style="width:50px;text-align:center"><input type="checkbox" id="ff-required-${k}" ${f.required?'checked':''} style="width:auto"/></div>
        <button class="icon-only-btn" style="width:28px;height:28px;flex:none" onclick="removeFieldBuilderField(${si},${i})">${ICO.trash}</button>
      </div>${optionsNeeded(f.type)? `<div style="padding:8px 4px 10px 4px;margin-right:38px;border-bottom:1px solid var(--border);background:#FBFBFA">
        <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px">
          <span style="font-size:11px;color:var(--ink-faint);font-weight:700;flex:none">منبع گزینه‌ها</span>
          <select id="ff-src-${k}" onchange="changeFieldOptionsSource(${si},${i},this.value)" style="flex:1;min-width:0;${inp}">
            <option value="">گزینه‌های دلخواه</option>
            ${ENTITY_REGISTRY.map(e=>`<option value="${e.key}" ${f.optionsSource===e.key?'selected':''}>${e.label}</option>`).join('')}
          </select>
          <label style="display:flex;align-items:center;gap:5px;font-size:11.5px;color:var(--ink-soft);flex:none;white-space:nowrap" title="${f.type==='select'?'گزینهٔ «همه» بالای لیست می‌آید که با یک کلیک همهٔ گزینه‌ها را انتخاب می‌کند':'گزینهٔ «انتخاب همه» بالای چک‌لیست می‌آید'}"><input type="checkbox" id="ff-selall-${k}" ${f.selectAll?'checked':''} style="width:auto"/>امکان انتخاب همه</label>
          ${f.type==='select'? `<label style="display:flex;align-items:center;gap:5px;font-size:11.5px;color:var(--ink-soft);flex:none;white-space:nowrap" title="بیش از یک گزینه قابل انتخاب است"><input type="checkbox" id="ff-multi-${k}" ${f.multi?'checked':''} style="width:auto"/>چند انتخابی</label>` : ''}
        </div>
        ${f.optionsSource? `<div style="font-size:11.5px;color:var(--ink-faint)">گزینه‌ها به‌صورت خودکار از «${(ENTITY_REGISTRY.find(e=>e.key===f.optionsSource)||{}).label||''}» گرفته می‌شود.</div>` : `<div>
          ${(f.options||[]).map((o,j)=>`<div style="display:flex;align-items:center;gap:6px;padding:3px 0" ${dndRow(`fo:${si}:${i}`, j)}>
            ${dndGrip(`fo:${si}:${i}`, j)}
            <input id="ff-opt-${k}-${j}" value="${(o||'').replace(/"/g,'&quot;')}" placeholder="گزینه" style="flex:1;min-width:0;${inp}"/>
            <button class="icon-only-btn" style="width:24px;height:26px" onclick="removeFieldOption(${si},${i},${j})">${ICO.trash}</button>
          </div>`).join('')}
          <button type="button" class="btn small secondary" style="margin-top:4px" onclick="addFieldOption(${si},${i})">+ گزینه</button>
        </div>`}
      </div>` : ''}</div>`;
    }).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:8px 4px">هنوز فیلدی اضافه نشده</div>`;
    return `${d.titled?docHead(sec.isSelf, sec.title, si):''}
      ${sec.fields.length?head:''}${rows}
      <button class="btn small secondary" style="width:100%;margin:8px 0 16px" onclick="addFieldBuilderField(${si})">+ افزودن فیلد</button>`;
  }).join('');
  if(d.appKey){
    const af = formByKey(d.appKey) || { label:d.appKey };
    const fixed = (APP_FORM_FIXED[d.appKey]||[]).map(l=>`<div class="sf-list-row" style="cursor:default;font-weight:500;color:var(--ink-soft)">${l} <span style="color:var(--ink-faint);font-size:11px">— ثابت</span></div>`).join('');
    return stdFormHtml({ entity:'فرم', isEdit:true, name:af.label, width:880, noPrint:true, onSave:`saveFieldBuilder()`, onClose:'closeFieldBuilder',
      links: linkIconHtml('protocol', !!formProtocols(d.appKey).length, `closeFieldBuilder();openProtocolFor({type:'form', key:'${d.appKey}'})`),
      body:`<div class="field"><label>فیلدهای ثابت فرم (غیرقابل ویرایش)</label><div class="sf-list">${fixed || '<div style="color:var(--ink-faint);font-size:12.5px">—</div>'}</div></div>
        <div class="field"><label>فیلدهای اضافه</label><div class="de-hint" style="margin:0 0 6px">این فیلدها پایین همین فرم در نرم‌افزار نمایش داده می‌شوند (پس از ثبت هر رکورد، در حالت ویرایش).</div></div>${secHtml}` });
  }
  if(d.custom){
    const nAct = d.formId ? formActivities(d.formId).length : 0;
    return stdFormHtml({ entity:'فرم', isEdit:!!d.formId, name:d.formTitle, width:880, stayOpen:true, noPrint:true,
      onSave:`saveFieldBuilder()`, onClose:'closeFieldBuilder', onDelete: d.formId? `deleteCustomForm('${d.formId}')` : null,
      links: d.formId? linkIconHtml('protocol', !!formProtocols('cf:'+d.formId).length, `closeFieldBuilder();openProtocolFor({type:'form', key:'cf:${d.formId}'})`) : '',
      body:`${nAct>1? `<div class="tf-note">این فرم در ${fmtNum(nAct)} فعالیت استفاده شده — تغییر اینجا همه‌جا اعمال می‌شود.</div>` : ''}
        <div class="field"><label>عنوان فرم</label>${smartTitleHtml('form', 'cf-title', d.formTitle||'')}</div>
        <div class="field"><label>فیلدها</label></div>${secHtml}` });
  }
  return stdFormHtml({ entity:'فرم فعالیت', isEdit:true, name:a.title, width:880, onSave:`saveFieldBuilder()`, onClose:'closeFieldBuilder', body:`
      <div style="max-height:60vh;overflow-y:auto">${secHtml}</div>` });
}
function openActivityModal(parentId, afterStepId){
  state.activityModal = 'new'; state.activityParentId = parentId || null; state.activityInsertAfterId = afterStepId || null;
  state.acTimingMode = 'process';
  state.acStageMode = 'unified';
  render();
}
function editActivity(id){
  state.activityModal = id; state.activityParentId = null;
  const a = ACTIVITIES.find(x=>x.id===id);
  state.acTimingMode = (a && a.scheduleType) ? 'date' : 'process';
  state.acStageMode = (a && a.runMode==='staged') ? 'staged' : 'unified';
  render();
}
function closeActivityModal(){
  state.activityModal = null; state.activityParentId = null; state.activityInsertAfterId = null; state.acTimingMode = null; state.acStageMode = null;
  resetScheduleField('ac-sched');
  render();
}
function setAcTimingMode(mode){ state.acTimingMode = mode; render(); }
function setAcStageMode(mode){ state.acStageMode = mode; render(); }
/* آیکون‌های پروتکل/چک‌لیست/فرم در سربرگ فرم فعالیت (فقط ویرایش) — همان فرم‌های استاندارد را باز می‌کنند */
function activityLinkToolsHtml(a){
  if(!a) return '';
  const multi = isMultiStageProcess(a);
  const go = fn => `closeActivityModal();${fn}`;
  return linkIconHtml('protocol', multi? sortedSteps(a.id).some(st=>st.protocolId) : !!(a.protocolId||a.protocol), go(multi? `openProcessAggregateView(${a.id},'protocol')` : `openProtocolFor({type:'activity', id:${a.id}})`))
    + linkIconHtml('checklist', multi? sortedSteps(a.id).some(st=>checklistItems(st).length) : !!checklistItems(a).length, go(multi? `openProcessAggregateView(${a.id},'checklist')` : `openChecklistFor({type:'activity', id:${a.id}})`))
    + `<button class="icon-only-btn link-ico ${hasFormFields(a)?'on':'off'}" title="فرم فعالیت" onclick="${go(multi? `openProcessAggregateView(${a.id},'fields')` : `openFieldBuilder(${a.id})`)}">${ICO.form}</button>`;
}
function processAddEditModalHtml(a, isEdit){
  const mode = state.acTimingMode || ((a && a.scheduleType) ? 'date' : 'process');
  return stdFormHtml({ entity:'فعالیت', isEdit:isEdit, name:a? a.title : '', width:480, links:activityLinkToolsHtml(a), onSave:`saveActivityModal()`, onClose:'closeActivityModal', onDelete:a? `deleteActivity(${a.id})` : null, body:`
      <div class="field"><label>عنوان</label><input id="ac-title" value="${a?a.title:''}" placeholder="مثلاً: خدمات"/></div>
      <div class="field"><label>واحد</label><select id="ac-dept">${DEPARTMENTS.map(d=>`<option ${a&&a.department===d?'selected':''}>${d}</option>`).join('')}</select></div>
      <div class="field"><label>مسئول</label><select id="ac-owner-role">${APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${a&&a.ownerRoleId===u.id?'selected':''}>${u.fullName} (${(roleById(u.roleId)||{}).name||''})</option>`).join('')}</select></div>
      <div class="field">
        <label>زمان انجام</label>
        <div style="display:flex;gap:8px;margin-bottom:${mode==='date'?'10px':'0'}">
          <button type="button" class="chip-filter ${mode==='process'?'active':''}" onclick="setAcTimingMode('process')">بعد از فراخوانی</button>
          <button type="button" class="chip-filter ${mode==='date'?'active':''}" onclick="setAcTimingMode('date')">در تاریخ مشخص</button>
        </div>
        ${mode==='date'? scheduleFieldHtml('ac-sched', a) : ''}
      </div>
      <div class="field"><label>نوع</label><select id="ac-run-mode" onchange="setAcStageMode(this.value)">
        <option value="unified" ${(!a||a.runMode!=='staged')?'selected':''}>تک‌مرحله‌ای</option>
        <option value="staged" ${a&&a.runMode==='staged'?'selected':''}>چند‌مرحله‌ای</option>
      </select></div>` });
}
function activityModalHtml(){
  if(!state.activityModal) return '';
  const isEdit = state.activityModal!=='new';
  const a = isEdit ? ACTIVITIES.find(x=>x.id===state.activityModal) : null;
  if(isEdit && !a){ state.activityModal = null; return ''; }
  const isStep = isEdit ? !!a.parentId : !!state.activityParentId;
  if(!isStep) return processAddEditModalHtml(a, isEdit);
  const mode = state.acTimingMode || ((a && a.scheduleType) ? 'date' : 'process');
  return stdFormHtml({ entity:'مرحله', isEdit:isEdit, name:a? a.title : '', width:480, links:activityLinkToolsHtml(a), onSave:`saveActivityModal()`, onClose:'closeActivityModal', onDelete:a? `deleteActivity(${a.id})` : null, body:`
      <div class="field"><label>عنوان</label><input id="ac-title" value="${a?a.title:''}" placeholder="مثلاً: انتشار پست هفتگی اینستاگرام"/></div>
      <div class="field"><label>مسئول</label><select id="ac-owner-role">${APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${a&&a.ownerRoleId===u.id?'selected':''}>${u.fullName} (${(roleById(u.roleId)||{}).name||''})</option>`).join('')}</select></div>
      <div class="field">
        <label>زمان انجام</label>
        <div style="display:flex;gap:8px;margin-bottom:${mode==='date'?'10px':'0'}">
          <button type="button" class="chip-filter ${mode==='process'?'active':''}" onclick="setAcTimingMode('process')">بعد از فراخوانی</button>
          <button type="button" class="chip-filter ${mode==='date'?'active':''}" onclick="setAcTimingMode('date')">در تاریخ مشخص</button>
        </div>
        ${mode==='date'? scheduleFieldHtml('ac-sched', a) : ''}
      </div>` });
}
async function saveActivityModal(){
  const title = document.getElementById('ac-title').value.trim();
  if(!title){ alert('عنوان را وارد کنید.'); return; }
  const isEdit = state.activityModal!=='new';
  const existing = isEdit ? ACTIVITIES.find(x=>x.id===state.activityModal) : null;
  const parentId = isEdit ? (existing? existing.parentId : null) : state.activityParentId;
  const isStep = !!parentId;
  let body;
  if(isStep){
    const timingMode = state.acTimingMode || 'process';
    const sched = timingMode==='date' ? readScheduleField('ac-sched') : { scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', schTime:'' };
    body = {
      parentId, type:'activity', runMode: existing?existing.runMode:'staged',
      department: (ACTIVITIES.find(x=>x.id===parentId)||{}).department,
      title, purpose: existing?existing.purpose:'',
      protocol: existing ? existing.protocol : '', protocolId: existing ? existing.protocolId : '',
      checklist: existing ? existing.checklist : '',
      formFields: existing ? existing.formFields : '',
      scheduleType: sched.scheduleType, schYear: sched.schYear, schMonth: sched.schMonth, schDay: sched.schDay,
      weekday: sched.weekday, monthDay: sched.monthDay, processStartCondition:'',
      timeFrom: sched.schTime||'', timeTo:'',
      ownerRoleId: document.getElementById('ac-owner-role').value,
      kpi: existing?existing.kpi:'',
      active: true,
      stepOrder: existing? existing.stepOrder : (ACTIVITIES.filter(x=>x.parentId===Number(parentId)).length+1),
    };
  } else {
    const timingMode = state.acTimingMode || 'process';
    const sched = timingMode==='date' ? readScheduleField('ac-sched') : { scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', schTime:'' };
    const newRunMode = document.getElementById('ac-run-mode').value;
    const newExecMode = 'parallel';
    const convertingToMulti = newRunMode==='staged' && (!existing || existing.runMode!=='staged');
    const hasOwnContent = existing && ((existing.protocol&&existing.protocol.trim()) || existing.protocolId || activityFormFields(existing).length || checklistItems(existing).length);
    const hasExistingSteps = existing && sortedSteps(existing.id).length>0;
    var migrateStepBody = null;
    if(convertingToMulti && hasOwnContent && !hasExistingSteps){
      migrateStepBody = {
        parentId: existing.id, type:'activity', runMode:'staged', execMode:'parallel',
        department: document.getElementById('ac-dept').value,
        title: existing.title, purpose:'',
        protocol: existing.protocol||'', protocolId: existing.protocolId||'', checklist: existing.checklist||'', formFields: existing.formFields||'',
        scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', processStartCondition:'',
        timeFrom:'', timeTo:'',
        ownerRoleId: existing.ownerRoleId||'', kpi:'', active:true, stepOrder:1,
      };
    }
    body = {
      parentId: null, type:'process',
      runMode: newRunMode, execMode: newExecMode,
      department: document.getElementById('ac-dept').value,
      title, purpose: existing?existing.purpose:'',
      protocol: migrateStepBody ? '' : (existing ? existing.protocol : ''),
      protocolId: migrateStepBody ? '' : (existing ? existing.protocolId : ''),
      checklist: migrateStepBody ? '' : (existing ? existing.checklist : ''),
      formFields: migrateStepBody ? '' : (existing ? existing.formFields : ''),
      scheduleType: sched.scheduleType, schYear: sched.schYear, schMonth: sched.schMonth, schDay: sched.schDay,
      weekday: sched.weekday, monthDay: sched.monthDay, processStartCondition:'',
      timeFrom: sched.schTime||'', timeTo:'',
      ownerRoleId: document.getElementById('ac-owner-role').value,
      kpi: existing?existing.kpi:'',
      active: true,
      stepOrder: null,
    };
  }
  if(isEdit) body.id = state.activityModal;
  try{
    if(migrateStepBody) await saveActivityApi(migrateStepBody);
    const res = await saveActivityApi(body);
    showToast(isEdit? 'به‌روزرسانی شد' : 'اضافه شد');
    const insertAfterId = state.activityInsertAfterId;
    state.activityModal = null;
    state.activityParentId = null;
    state.acTimingMode = null;
    resetScheduleField('ac-sched');
    state.activityInsertAfterId = null;
    await loadActivities();
    /* فرایندی که تازه چندمرحله‌ای شده: ردیفش باز می‌شود تا «+ افزودن مرحله» دیده شود */
    if(body.type==='process' && body.runMode==='staged'){ const pid = isEdit ? body.id : (res && res.id); if(pid) state.actExpandedId = +pid; }
    if(!isEdit && parentId && insertAfterId && res && res.id){
      const siblings = sortedSteps(Number(parentId));
      const newStep = siblings.find(s=>s.id===res.id);
      const afterIdx = siblings.findIndex(s=>s.id===insertAfterId);
      if(newStep && afterIdx>=0){
        const reordered = siblings.filter(s=>s.id!==res.id);
        reordered.splice(afterIdx+1, 0, newStep);
        reordered.forEach((s,i)=>{ s.stepOrder = i+1; });
        await Promise.all(reordered.map(saveActStepOrder));
        await loadActivities();
      }
    }
    render();
  }catch(e){ alert(e.message || 'خطا در ذخیره'); }
}
function processHasActiveRun(id){
  return ACTIVITY_LOGS.some(l=>{
    if(l.activityId!==id) return false;
    let d = {}; try{ d = JSON.parse(l.result||'{}'); }catch(e){}
    return d.status==='in_progress';
  });
}
async function deleteActivity(id){
  const a = ACTIVITIES.find(x=>x.id===id);
  if(!a) return;
  if(processHasActiveRun(id)){ alert('این فرایند در حال اجراست و قابل حذف نیست — ابتدا اجرای آن را لغو کنید.'); return; }
  if(!confirm('«'+a.title+'» حذف شود؟')) return;
  try{ await deleteActivityApi(id); await loadActivities(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف فعالیت'); }
}

function setActivityReportsTab(t){ state.activityReportsTab = t; render(); }
function changeActivityReportsDept(sel){ state.activityReportsDept = sel.value; render(); }
function changeActivityReportsUser(sel){ state.activityReportsUser = sel.value; render(); }

function setCalScope(s){ state.calScope = s; render(); }
function changeCalYear(sel){ state.calYear = sel.value; render(); }
function changeCalMonth(sel){ state.calMonth = sel.value; render(); }
function openLogModal(activityId){ state.logModal = activityId; render(); }
function closeLogModal(){ state.logModal = null; render(); }
function logModalHtml(){
  if(!state.logModal) return '';
  const a = ACTIVITIES.find(x=>x.id===state.logModal);
  if(!a) return '';
  return stdFormHtml({ entity:'انجام', isEdit:false, name:'', onSave:`saveLogModal()`, onClose:'closeLogModal', body:`<div class="tf-note">${a.title}</div>
      <div class="field"><label>روز (${state.calMonth} ${state.calYear})</label><input id="lg-day" type="number" min="1" max="31" placeholder="مثلاً ۱۲"/></div>
      <div class="field"><label>یادداشت</label><textarea id="lg-note" placeholder="خلاصهٔ کاری که انجام شد"></textarea></div>
      <div class="field"><label>نتیجه (اختیاری)</label><textarea id="lg-result"></textarea></div>` });
}
async function saveLogModal(){
  const day = document.getElementById('lg-day').value.trim();
  if(!day){ alert('روز را وارد کنید.'); return; }
  const date = `${state.calYear}-${state.calMonth}-${faDigits(day)}`;
  const body = {
    activityId: state.logModal, date,
    note: document.getElementById('lg-note').value,
    result: document.getElementById('lg-result').value,
  };
  try{
    await logActivityApi(body);
    state.logModal = null;
    showToast('ثبت شد');
    ACTIVITY_LOGS = await loadActivityLogs();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت'); }
}


