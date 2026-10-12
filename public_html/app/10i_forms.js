/* ======================= فرم یکپارچه (فاز ۱) =======================
   هر فرم — فرم‌های خود نرم‌افزار (فروش، تسک، خرید، …) و فرم‌های ساخته‌شده — سه جزء دارد: فیلدها، راهنما (پروتکل) و چک‌لیست.
   - راهنما با دکمهٔ «راهنما» در سربرگ همان فرم باز می‌شود (بار اول خودکار)؛ چک‌لیست داخل خود فرم است.
   - مدیر سیستم (دسترسی «پروتکل») با آیکون ⚙ سربرگ هر فرم، همان‌جا راهنما، چک‌لیست و فیلدها را عوض می‌کند.
   - «بانک فرم‌ها» همهٔ فرم‌ها را یک‌جا دارد: برای آموزش (نمای فقط‌خواندنی و پرینتی) و برای اصلاح، با نسخه و تاریخ بازبینی. */
function formCanDesign(){ return hasPerm('activities__protocol'); }
const formFieldCount = f => f.kind==='custom' ? ((CUSTOM_FORMS.find(x=>x.id===f.formId)||{fields:[]}).fields||[]).length : (APP_FORM_FIXED[f.key]||[]).length + (APP_FORM_EXTRA[f.key]||[]).length;
const formFieldLabels = f => f.kind==='custom' ? ((CUSTOM_FORMS.find(x=>x.id===f.formId)||{fields:[]}).fields||[]).map(x=>x.label).filter(Boolean)
  : (APP_FORM_FIXED[f.key]||[]).concat((APP_FORM_EXTRA[f.key]||[]).map(x=>x.label).filter(Boolean));
const formUsedIn = f => f.kind==='custom' ? ACTIVITIES.filter(a=>a.formId===String(f.formId)) : [];
const formReviewLabel = key => { const l = FORM_LINKS[key]; if(!l || !l.reviewedAt) return ''; const u = (APP_USERS.find(x=>x.id===l.reviewedBy)||{}).fullName; return `${faDigits(l.reviewedAt)}${u ? ' — '+u : ''}`; };
const formEsc = t => String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
const formPlain = html => String(html||'').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

/* ---- ویرایش فرم (از سربرگ هر فرم یا از بانک) ---- */
function openFormDesigner(key){ state.formDesignKey = key; render(); }
function closeFormDesigner(){ state.formDesignKey = null; render(); }
function formDesignerHtml(){
  const key = state.formDesignKey; if(!key) return '';
  const f = formByKey(key); if(!f){ state.formDesignKey = null; return ''; }
  const p = formProtocols(key)[0], c = formChecklists(key)[0], L = FORM_LINKS[key] || {}, used = formUsedIn(f);
  const t = JSON.stringify({ type:'form', key }).replace(/"/g, '&quot;');
  const row = (title, value, btn, oc) => `<div class="fd-row"><div class="fd-main"><div class="fd-t">${title}</div><div class="fd-v">${value}</div></div><button type="button" class="btn secondary small" onclick="${oc}">${btn}</button></div>`;
  const excerpt = p ? formEsc(formPlain(p.body).slice(0, 160)) + (formPlain(p.body).length > 160 ? '…' : '') : '';
  return stdFormHtml({ entity:'ویرایش فرم', isEdit:true, name:f.label, width:600, z:1050, readOnly:true, noPrint:true, onClose:'closeFormDesigner',
    tools:`<button type="button" class="sf-ico" title="نمای آموزشی" onclick="openFormDoc('${key}')">${ICO.eye||ICO.doc}</button>`, body:`
    ${row('راهنما (پروتکل انجام کار)', `${p ? `<b>${formEsc(p.title)}</b><div class="fd-ex">${excerpt || '<span class="fin-dim">متنی ندارد</span>'}</div>` : '<span class="fin-dim">ندارد</span>'}${formBankPickHtml(key, 'protocol', p)}`, p ? 'ویرایش' : 'نوشتن', `openProtocolFor(${t})`)}
    ${row('چک‌لیست', `${c ? `${fmtNum(c.items.length)} مورد${c.items.length ? `<div class="fd-ex">${c.items.slice(0, 4).map(i=>'☐ '+formEsc(i.text)).join('<br>')}${c.items.length>4 ? '<br>…' : ''}</div>` : ''}` : '<span class="fin-dim">ندارد</span>'}${formBankPickHtml(key, 'checklist', c)}`, c ? 'ویرایش' : 'ساختن', `openChecklistFor(${t})`)}
    ${row('فیلدها', f.kind==='app' ? `${fmtNum((APP_FORM_FIXED[key]||[]).length)} فیلد ثابت نرم‌افزار + ${fmtNum((APP_FORM_EXTRA[key]||[]).length)} فیلد اضافه` : `${fmtNum(formFieldCount(f))} فیلد`,
      f.kind==='app' ? 'فیلد اضافه' : 'ویرایش فیلدها', f.kind==='app' ? `closeFormDesigner();openAppFormBuilder('${key}')` : `closeFormDesigner();openCustomFormBuilder('${f.formId}')`)}
    ${row('بازبینی', `نسخهٔ ${fmtNum(L.version||1)}${formReviewLabel(key) ? ` — آخرین بازبینی ${formReviewLabel(key)}` : ' — هنوز بازبینی نشده'}`, 'ثبت بازبینی', `formReview('${key}')`)}
    ${used.length ? `<div class="tf-note">در فرایندها: ${used.map(a=>formEsc(a.title)).join('، ')}</div>` : ''}
    <div class="tf-note">تغییر راهنما، چک‌لیست یا فیلدها همه‌جا که این فرم باز می‌شود اعمال می‌شود. بعد از اصلاح، «ثبت بازبینی» نسخه را یکی بالا می‌برد.</div>` });
}
/* انتخاب از بانک: همان پروتکل / چک‌لیستی که قبلاً نوشته شده (مثلاً «برگزاری جلسه» برای همهٔ جلسه‌ها)؛ یک مورد بانک به چند فرم وصل می‌شود
   و اصلاحش همه‌جا اعمال می‌شود. */
function formBankPickHtml(key, kind, cur){
  const list = (kind==='protocol' ? PROTOCOLS : CHECKLISTS).slice().sort((a, b)=>(a.title||'').localeCompare(b.title||'', 'fa'));
  if(!list.length) return '';
  const used = x => allForms().filter(f=>(kind==='protocol' ? formProtocols(f.key) : formChecklists(f.key)).some(y=>String(y.id)===String(x.id))).length;
  return `<select class="fd-pick" onchange="formBankPick('${key}','${kind}', this.value)">
    <option value="">${kind==='protocol' ? 'انتخاب از بانک پروتکل‌ها…' : 'انتخاب از بانک چک‌لیست‌ها…'}</option>
    ${list.map(x=>`<option value="${x.id}" ${cur && String(cur.id)===String(x.id) ? 'selected' : ''}>${formEsc(x.title||'—')}${used(x) ? ` (${fmtNum(used(x))} فرم)` : ''}</option>`).join('')}
    ${cur ? `<option value="__none">— جدا کردن از این فرم</option>` : ''}</select>`;
}
async function formBankPick(key, kind, v){
  if(!v) return;
  try{ await setTargetLink({ type:'form', key }, kind, v==='__none' ? '' : v); showToast(v==='__none' ? 'جدا شد' : 'به این فرم وصل شد'); render(); }
  catch(e){ alert(e.message||'خطا'); }
}
async function formReview(key){
  try{ await api('form_review', {method:'POST', body:{ formKey:key }}); await loadActivities(); showToast('بازبینی ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا'); }
}

/* ---- نمای آموزشی فرم (فقط‌خواندنی، قابل پرینت) ---- */
function openFormDoc(key){ state.formDocKey = key; render(); }
function closeFormDoc(){ state.formDocKey = null; render(); }
function formDocHtml(){
  const key = state.formDocKey; if(!key) return '';
  const f = formByKey(key); if(!f){ state.formDocKey = null; return ''; }
  const p = formProtocols(key)[0], c = formChecklists(key)[0], L = FORM_LINKS[key] || {}, fl = formFieldLabels(f);
  return stdFormHtml({ entity:'راهنمای کار', isEdit:true, name:f.label, width:720, z:1060, readOnly:true, onClose:'closeFormDoc',
    tools: formCanDesign() ? `<button type="button" class="sf-ico" title="ویرایش فرم" onclick="openFormDesigner('${key}')">${ICO.settings}</button>` : '', body:`
    <div class="fdoc-meta">${formEsc(f.section||'')} · نسخهٔ ${fmtNum(L.version||1)}${formReviewLabel(key) ? ` · بازبینی ${formReviewLabel(key)}` : ''}</div>
    <div class="fdoc-h">چطور انجام بدهم</div>
    <div class="tk-proto fdoc-body">${p && p.body ? protocolHtml(p.body) : '<span class="fin-dim">راهنمایی نوشته نشده</span>'}</div>
    ${c && c.items.length ? `<div class="fdoc-h">چک‌لیست</div><div class="fdoc-list">${c.items.map(i=>`<div>☐ ${formEsc(i.text)}</div>`).join('')}</div>` : ''}
    ${fl.length ? `<div class="fdoc-h">فیلدهای فرم</div><div class="fdoc-list">${fl.map(x=>`<div>▫ ${formEsc(x)}</div>`).join('')}</div>` : ''}` });
}

/* ---- مدیریت › فرایند › بانک فرم‌ها ---- */
function pageFormsBank(){
  const ed = formCanDesign();
  const cols = [
    { id:'label', label:'فرم', align:'right', strong:true, filter:true, sort:f=>f.label, text:f=>f.label, cell:f=>formEsc(f.label) },
    { id:'section', label:'بخش', filter:true, sort:f=>f.section, text:f=>f.section||'', cell:f=>formEsc(f.section||'—') },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'],['app','نرم‌افزار'],['custom','ساخته‌شده']], match:(f,v)=>f.kind===v, sort:f=>f.kind, text:f=>f.kind==='app' ? 'نرم‌افزار' : 'ساخته‌شده', cell:f=>stPill(f.kind==='app' ? 'نرم‌افزار' : 'ساخته‌شده', f.kind==='app' ? 'n' : 'b') },
    { id:'guide', label:'راهنما', filter:'select', options:[['all','همه'],['yes','دارد'],['no','ندارد']], match:(f,v)=>!!formProtocols(f.key).length===(v==='yes'), sort:f=>formProtocols(f.key).length, text:f=>formProtocols(f.key).length ? 'دارد' : 'ندارد', cell:f=>formProtocols(f.key).length ? stPill('دارد','g') : '<span class="fin-dim">—</span>' },
    { id:'chk', label:'چک‌لیست', sort:f=>(formChecklists(f.key)[0]||{items:[]}).items.length, text:f=>(formChecklists(f.key)[0]||{items:[]}).items.length, cell:f=>{ const c = formChecklists(f.key)[0]; return c ? `${fmtNum(c.items.length)} مورد` : '<span class="fin-dim">—</span>'; } },
    { id:'fields', label:'فیلدها', sort:formFieldCount, text:formFieldCount, cell:f=>fmtNum(formFieldCount(f)) },
    { id:'used', label:'فرایندها', sort:f=>formUsedIn(f).length, text:f=>formUsedIn(f).map(a=>a.title).join('، '), cell:f=>{ const u = formUsedIn(f); return u.length ? formEsc(u.map(a=>a.title).join('، ')) : '<span class="fin-dim">—</span>'; } },
    { id:'version', label:'نسخه', sort:f=>(FORM_LINKS[f.key]||{}).version||1, text:f=>(FORM_LINKS[f.key]||{}).version||1, cell:f=>fmtNum((FORM_LINKS[f.key]||{}).version||1) },
    { id:'review', label:'آخرین بازبینی', sort:f=>(FORM_LINKS[f.key]||{}).reviewedAt||'', text:f=>formReviewLabel(f.key), cell:f=>formReviewLabel(f.key) || '<span class="fin-dim">—</span>' },
  ];
  return pageShell({ title:'بانک فرم‌ها', tableKey:'formsBank', tools:`${dtSearchBoxHtml('formsBank', cols)}${ed ? `<button class="btn" onclick="openCustomFormBuilder(null)">+ فرم</button>` : ''}`, body:`
    ${dentikTable('formsBank', { cols, list:allForms(), emptyText:'فرمی نیست', rowClick:f=>`openFormDoc('${f.key}')` })}
    <div class="tf-note">همهٔ فرم‌های نرم‌افزار و فرم‌های ساخته‌شده با راهنما و چک‌لیستشان. روی هر فرم بزنید تا نمای آموزشی (قابل پرینت) باز شود${ed ? '؛ از آیکون ⚙ همان‌جا یا در سربرگ خود فرم، راهنما، چک‌لیست و فیلدها را اصلاح کنید' : ''}.</div>` });
}

/* مودال‌های مشترک فرم‌ها در همهٔ صفحه‌ها (اگر صفحه خودش نکشیده باشد) */
function formsGlobalModalsHtml(content){
  const has = k => content.indexOf(`data-sf="${k}"`) >= 0;
  return `${state.formDesignKey ? formDesignerHtml() : ''}${state.formDocKey ? formDocHtml() : ''}${state.recHist ? recordHistoryHtml() : ''}${!has('closeFieldBuilder') ? fieldBuilderModalHtml() : ''}${!has('closeProtocolBankModal') ? protocolBankModalHtml() : ''}${!has('closeChecklistForm') ? checklistFormHtml() : ''}`;
}

/* ======================= کارهای من: صف، ارجاع، رد (فاز ۲) ======================= */
function taskMyQueuePositions(){
  if(typeof HR==='undefined') return [];
  if(!HR.loaded){ hrEnsure(); return []; }
  const me = state.authUser ? String(state.authUser.id) : '';
  return HR.employees.filter(e=>e.userId===me && e.active && e.positionId).map(e=>e.positionId);
}
function taskQueueName(a){ const p = typeof HR!=='undefined' && HR.positions ? HR.positions.find(x=>x.id===a.queuePositionId) : null; return p ? p.title : 'سمت'; }
const taskIsMine = a => state.authUser && a.ownerId===String(state.authUser.id);
function taskCanAssign(a){ return taskIsMine(a) || hasPerm('meetingActionsAdmin__viewall') || hasPerm('hr__manage') || (state.authUser && a.createdBy===String(state.authUser.id)); }
/* نوار کار در جزئیات تسک: برداشتن از صف، ارجاع به همکار (یا برگرداندن به صف)، رد با دلیل */
function taskWorkBarHtml(a){
  if(a.rejectReason) return `<div class="tk-rej">${/^برگشت/.test(a.rejectReason) ? stPill('برگشت داده شد','a') : stPill('رد شد','r')} <span>${formEsc(a.rejectReason)}</span></div>`;
  if(a.status==='done') return '';
  const inQueue = a.ownerId==='0' && a.queuePositionId, parts = [];
  if(inQueue && taskMyQueuePositions().includes(a.queuePositionId)) parts.push(`<button type="button" class="btn small" onclick="taskClaim(${a.id})">برمی‌دارم</button>`);
  if(taskCanAssign(a)){
    const holders = typeof HR!=='undefined' && a.queuePositionId ? HR.employees.filter(e=>e.positionId===a.queuePositionId && e.userId && e.active).map(e=>e.userId) : [];
    const users = APP_USERS.filter(u=>u.active && u.id!==a.ownerId).sort((x, y)=>(holders.includes(y.id) ? 1 : 0) - (holders.includes(x.id) ? 1 : 0));
    parts.push(`<select class="pg-ctl" onchange="if(this.value!=='')taskAssign(${a.id}, this.value)"><option value="">ارجاع به…</option>${a.queuePositionId && !inQueue ? `<option value="0">برگرداندن به صف ${taskQueueName(a)}</option>` : ''}${users.map(u=>`<option value="${u.id}">${formEsc(u.fullName)}${holders.includes(u.id) ? ' ✓' : ''}</option>`).join('')}</select>`);
  }
  if((taskIsMine(a) || hasPerm('meetingActionsAdmin__viewall')) && a.caseType==='run' && taskRunStage(a) > 1) parts.push(`<button type="button" class="btn secondary small" onclick="taskReturn(${a.id})">برگرداندن به گام قبل</button>`);
  return parts.length ? `<div class="tk-workbar">${parts.join('')}</div>` : '';
}
/* «رد کردن» کار: دکمهٔ طوسی پایین فرم تسک، کنار ذخیره */
function taskRejectBtnHtml(a){
  if(a.rejectReason || a.status==='done' || !(taskIsMine(a) || hasPerm('meetingActionsAdmin__viewall'))) return '';
  return `<button type="button" class="btn gray" onclick="taskReject(${a.id})">رد کردن</button>`;
}
async function taskClaim(id){
  try{ await api('task_claim', {method:'POST', body:{id}}); await loadMeetingActions(); showToast('کار به نام شما شد'); render(); }
  catch(e){ alert(e.message||'خطا'); await loadMeetingActions(); render(); }
}
async function taskAssign(id, userId){
  try{ await api('task_assign', {method:'POST', body:{ id, userId }}); await loadMeetingActions(); showToast(+userId ? 'ارجاع شد' : 'به صف برگشت'); render(); }
  catch(e){ alert(e.message||'خطا'); render(); }
}
async function taskReject(id){
  const reason = (prompt('دلیل رد این کار را بنویسید:')||'').trim();
  if(!reason) return;
  try{ await api('task_reject', {method:'POST', body:{ id, reason }}); await loadMeetingActions(); showToast('کار رد شد'); render(); }
  catch(e){ alert(e.message||'خطا'); }
}

/* ======================= مدیریت › فرایند › کارهای دوره‌ای (فاز ۲) =======================
   کار تک‌مرحله‌ای با زمان‌بندی (مثل ارسال لیست بیمه): فرم (با راهنما و چک‌لیستش) + مسئول (سمت یا شخص) + زمان‌بندی.
   در هر موعد سرور یک تسک می‌سازد؛ سمتِ چندنفره = صف مشترک («برمی‌دارم»). */
const RT_TYPES = [['daily','روزانه'],['weekly','هفتگی'],['monthly','ماهانه'],['yearly','سالانه'],['once','یک‌بار']];
const rtIsRoutine = a => !a.parentId && a.type==='process' && RT_TYPES.some(t=>t[0]===a.scheduleType) && !ACTIVITIES.some(c=>c.parentId===a.id);
const rtOwnerUser = a => APP_USERS.find(u=>u.id===String(a.ownerRoleId)) || null;
function rtScheduleLabel(a){
  if(a.scheduleType==='daily') return 'هر روز';
  if(a.scheduleType==='weekly') return `هر ${a.weekday||'—'}`;
  if(a.scheduleType==='monthly') return `روز ${faDigits(a.monthDay||1)} هر ماه`;
  if(a.scheduleType==='yearly') return `${faDigits(a.monthDay||a.schDay||1)} ${a.schMonth||''} هر سال`;
  if(a.scheduleType==='once') return a.schDay ? fmtDateShort(a.schDay, a.schMonth, a.schYear) : '—';
  return '—';
}
function rtOwnerLabel(a){
  if(a.positionId && typeof HR!=='undefined' && HR.positions){ const p = HR.positions.find(x=>x.id===a.positionId); if(p){ const h = HR.employees.filter(e=>e.positionId===p.id && e.active && e.userId); return `${p.title}${h.length>1 ? ` (صف ${fmtNum(h.length)} نفر)` : h.length ? ` — ${h[0].name}` : ' (خالی)'}`; } }
  const u = rtOwnerUser(a); return u ? u.fullName : '';
}
const rtLastTask = a => MEETING_ACTIONS.filter(t=>t.originType==='activity_process' && t.sourceActivityId===a.id).sort((x, y)=>finKey(y.schYear, y.schMonth, y.schDay) - finKey(x.schYear, x.schMonth, x.schDay))[0] || null;
function pageRoutinesTab(){
  hrEnsure();
  const list = ACTIVITIES.filter(rtIsRoutine), ed = hasPerm('activities__edit') || hasPerm('activities__add');
  const formOf = a => a.formId ? formByKey('cf:'+a.formId) : null;
  const cols = [
    { id:'title', label:'کار', align:'right', strong:true, filter:true, sort:a=>a.title, text:a=>a.title, cell:a=>formEsc(a.title) },
    { id:'dept', label:'واحد', filter:true, sort:a=>a.department, text:a=>a.department||'', cell:a=>formEsc(a.department||'—') },
    { id:'when', label:'زمان‌بندی', sort:a=>a.scheduleType, text:rtScheduleLabel, cell:a=>`${rtScheduleLabel(a)}${a.timeFrom ? ` <span class="fin-dim num">${faDigits(a.timeFrom)}</span>` : ''}` },
    { id:'owner', label:'مسئول', filter:true, sort:rtOwnerLabel, text:rtOwnerLabel, cell:a=>formEsc(rtOwnerLabel(a)) || '<span class="fin-a-payment">تعیین نشده</span>' },
    { id:'form', label:'فرم', sort:a=>(formOf(a)||{}).label||'', text:a=>(formOf(a)||{}).label||'', cell:a=>{ const f = formOf(a); return f ? `${formEsc(f.label)}${formProtocols(f.key).length ? ' '+stPill('راهنما','g') : ''}` : '<span class="fin-dim">—</span>'; } },
    { id:'last', label:'آخرین موعد', sort:a=>{ const t = rtLastTask(a); return t ? finKey(t.schYear, t.schMonth, t.schDay) : 0; }, text:a=>{ const t = rtLastTask(a); return t ? fmtDateShort(t.schDay, t.schMonth, t.schYear) : ''; },
      cell:a=>{ const t = rtLastTask(a); if(!t) return '<span class="fin-dim">—</span>'; const st = t.rejectReason ? stPill('رد شد','r') : t.status==='done' ? stPill('انجام شد','g') : isActionOverdue(t) ? stPill('با تأخیر','r') : t.ownerId==='0' ? stPill('در صف','a') : stPill('باز','a');
        return `<span class="num">${fmtDateShort(t.schDay, t.schMonth, t.schYear)}</span> ${st}`; } },
    { id:'active', label:'وضعیت', filter:'select', options:[['all','همه'],['on','فعال'],['off','غیرفعال']], match:(a,v)=>v==='on' ? a.active : !a.active, sort:a=>a.active?0:1, text:a=>a.active ? 'فعال' : 'غیرفعال', cell:a=>a.active ? stPill('فعال','g') : stPill('غیرفعال','n') },
  ];
  return pageShell({ title:'کارهای دوره‌ای', tableKey:'routines', tools:`${dtSearchBoxHtml('routines', cols)}${ed ? `<button class="btn" onclick="openRoutine('new')">+ کار دوره‌ای</button>` : ''}`, body:`
    ${dentikTable('routines', { cols, list, emptyText:'کار دوره‌ای تعریف نشده', rowClick: ed ? a=>`openRoutine(${a.id})` : a=>{ const t = rtLastTask(a); return t ? `openActionDetail(${t.id})` : ''; } })}
    ${routineFormHtml()}
    <div class="tf-note">در هر موعد، کار با فرم، راهنما و چک‌لیستش در «کارهای من» مسئول می‌آید. اگر مسئول یک سمت باشد و چند نفر آن سمت را داشته باشند، کار در صف مشترکشان می‌رود و هر کس زودتر «برمی‌دارم» بزند انجامش می‌دهد. کار انجام‌نشده بعد از موعد «با تأخیر» می‌شود.</div>` });
}
function openRoutine(id){ sfForgetInputs('closeRoutine'); state.routineForm = id==='new' ? 'new' : +id; render(); }
function closeRoutine(){ state.routineForm = null; render(); }
function rtSync(){
  const v = id => (document.getElementById(id)||{}).value;
  const t = v('rt-type'), by = v('rt-by');
  const show = (id, on) => { const el = document.getElementById(id); if(el) el.style.display = on ? '' : 'none'; };
  show('rt-f-weekday', t==='weekly'); show('rt-f-mday', t==='monthly' || t==='yearly'); show('rt-f-month', t==='yearly'); show('rt-f-once', t==='once');
  show('rt-f-pos', by==='pos'); show('rt-f-user', by==='user');
}
function routineFormHtml(){
  if(!state.routineForm) return '';
  const isEdit = state.routineForm!=='new', a = isEdit ? ACTIVITIES.find(x=>x.id===state.routineForm) : null;
  if(isEdit && !a){ state.routineForm = null; return ''; }
  const t = getCurrentPersianYMD(), type = a ? a.scheduleType : 'monthly', by = a && a.positionId ? 'pos' : a && rtOwnerUser(a) ? 'user' : (HR.positions||[]).length ? 'pos' : 'user';
  const sel = (id, opts, cur, extra) => `<select id="${id}" ${extra||''}>${opts.map(([k,l])=>`<option value="${formEsc(k)}" ${String(k)===String(cur) ? 'selected' : ''}>${formEsc(l)}</option>`).join('')}</select>`;
  const hide = on => on ? '' : 'style="display:none"';
  const forms = [['', '— بدون فرم —']].concat(CUSTOM_FORMS.map(f=>[f.id, f.title + (formProtocols('cf:'+f.id).length ? ' ✓ راهنما' : '')]));
  return stdFormHtml({ entity:'کار دوره‌ای', isEdit, name: a ? a.title : '', width:600, noPrint:true, onSave:'saveRoutine()', onClose:'closeRoutine', onDelete: a && hasPerm('activities__delete') ? `deleteRoutine(${a.id})` : null, body:`
    <div class="sf-row"><div class="field"><label>عنوان کار</label><input id="rt-title" value="${formEsc(a && a.title)}" placeholder="مثلاً ارسال لیست بیمه"/></div>
      <div class="field"><label>واحد</label>${sel('rt-dept', DEPARTMENTS.map(d=>[d,d]), a ? a.department : DEPARTMENTS[0])}</div></div>
    <div class="sf-row"><div class="field"><label>زمان‌بندی</label>${sel('rt-type', RT_TYPES, type, 'onchange="rtSync()"')}</div>
      <div class="field" id="rt-f-weekday" ${hide(type==='weekly')}><label>روز هفته</label>${sel('rt-weekday', WEEKDAYS_FA.map(w=>[w,w]), a && a.weekday ? a.weekday : WEEKDAYS_FA[0])}</div>
      <div class="field" id="rt-f-month" ${hide(type==='yearly')}><label>ماه</label>${sel('rt-month', MONTHS.map(m=>[m,m]), a && a.schMonth ? a.schMonth : MONTHS[0])}</div>
      <div class="field" id="rt-f-mday" ${hide(type==='monthly' || type==='yearly')}><label>روز ماه</label><input id="rt-mday" class="num" value="${faDigits(a && (a.monthDay||a.schDay) || 1)}" oninput="faDigitsInput(this)"/></div>
      <div class="field" id="rt-f-once" ${hide(type==='once')}><label>تاریخ</label>${calendarPopupHtml('rtonce', a && a.schYear ? a.schYear : t.year, a && a.schMonth ? a.schMonth : t.month, a && a.schDay ? a.schDay : t.day)}</div>
      <div class="field"><label>ساعت (اختیاری)</label><input id="rt-time" class="num" value="${formEsc(a && faDigits(a.timeFrom||''))}" placeholder="۱۰:۰۰" oninput="faDigitsInput(this)"/></div></div>
    <div class="sf-row"><div class="field"><label>مسئول</label>${sel('rt-by', [['pos','سمت در چارت سازمانی'],['user','شخص']], by, 'onchange="rtSync()"')}</div>
      <div class="field" id="rt-f-pos" ${hide(by==='pos')}><label>سمت</label>${sel('rt-pos', [['', '—']].concat((HR.positions||[]).map(p=>[p.id, p.title])), a ? a.positionId||'' : '')}</div>
      <div class="field" id="rt-f-user" ${hide(by==='user')}><label>شخص</label>${sel('rt-user', [['', '—']].concat(APP_USERS.filter(u=>u.active).map(u=>[u.id, u.fullName])), a && rtOwnerUser(a) ? rtOwnerUser(a).id : '')}</div></div>
    <div class="sf-row"><div class="field"><label>فرم کار (با راهنما و چک‌لیستش)</label>${sel('rt-form', forms, a ? a.formId||'' : '')}</div>
      <div class="field"><label>وضعیت</label>${sel('rt-active', [['1','فعال'],['0','غیرفعال']], a && !a.active ? '0' : '1')}</div></div>
    <div class="tf-note">فرم تازه را از «بانک فرم‌ها» بسازید؛ راهنما و چک‌لیست هم روی همان فرم نوشته می‌شوند. موعدهای قبل از امروز ساخته نمی‌شوند.</div>` });
}
async function saveRoutine(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const title = v('rt-title').trim(); if(!title){ alert('عنوان کار را وارد کنید.'); return; }
  const type = v('rt-type'), by = v('rt-by');
  if(by==='pos' && !v('rt-pos')){ alert('سمت مسئول را انتخاب کنید.'); return; }
  if(by==='user' && !v('rt-user')){ alert('شخص مسئول را انتخاب کنید.'); return; }
  const isEdit = state.routineForm!=='new', a = isEdit ? ACTIVITIES.find(x=>x.id===state.routineForm) : null;
  const once = { year:v('cal-date-year-rtonce'), month:v('cal-date-month-rtonce'), day:v('cal-date-day-rtonce') };
  const mday = String(parseFa(v('rt-mday'))||1);
  const base = a || { parentId:null, type:'process', runMode:'unified', execMode:'parallel', purpose:'', protocol:'', kpi:'', checklist:'', formFields:'', processStartCondition:'', stepOrder:null, timeTo:'' };
  const body = activityToSaveBody(Object.assign({}, base, { id: a ? a.id : undefined }), {
    parentId:null, type:'process', title, department:v('rt-dept'), scheduleType:type,
    weekday: type==='weekly' ? v('rt-weekday') : '', monthDay: type==='monthly' || type==='yearly' ? mday : '',
    schYear: type==='once' ? once.year : '', schMonth: type==='once' ? once.month : type==='yearly' ? v('rt-month') : '', schDay: type==='once' ? once.day : '',
    timeFrom: toLatinDigits(v('rt-time')).trim(), ownerRoleId: by==='user' ? v('rt-user') : '', positionId: by==='pos' ? v('rt-pos') : '', formId:v('rt-form'), active: v('rt-active')!=='0' });
  if(!a) delete body.id;
  if(type==='once' && !once.day){ alert('تاریخ را انتخاب کنید.'); return; }
  try{ await saveActivityApi(body); SF_DIRTY.closeRoutine = false; state.routineForm = null; await Promise.all([loadActivities(), loadMeetingActions()]); showToast('ذخیره شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteRoutine(id){
  if(!confirm('این کار دوره‌ای حذف شود؟ تسک‌هایی که قبلاً ساخته شده‌اند می‌مانند.')) return;
  try{ await deleteActivityApi(id); SF_DIRTY.closeRoutine = false; state.routineForm = null; await loadActivities(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* گام مرحلهٔ یک کار فرایندی (از اجرای ذخیره‌شده) */
function taskRunStage(a){
  const log = ACTIVITY_LOGS.find(l=>l.id===a.caseId); if(!log) return 0;
  let d = {}; try{ d = JSON.parse(log.result||'{}'); }catch(e){}
  const s = (d.steps||[]).find(x=>x.id===a.sourceActivityId); return s && s.stage ? +s.stage : 0;
}
async function taskReturn(id){
  const reason = (prompt('دلیل برگرداندن به گام قبل را بنویسید:')||'').trim();
  if(!reason) return;
  try{ await api('task_return', {method:'POST', body:{ id, reason }}); await loadMeetingActions(); ACTIVITY_LOGS = await loadActivityLogs(); showToast('به گام قبل برگشت'); render(); }
  catch(e){ alert(e.message||'خطا'); }
}

/* ======================= گزارش › مدیریت › گلوگاه فرایندها (فاز ۳) =======================
   برای هر مرحلهٔ هر فرایند، از کارهای ارجاع‌شدهٔ اجراها (case_type = run): تعداد، باز، با تأخیر، رد یا برگشت، و میانگین زمان انجام
   (از ساخت کار تا انجام). کندترین مرحله‌ها بالای جدول‌اند. */
function rptBottleneckHtml(){
  const P = rptPeriod(), by = {};
  const days = (a, b) => { const x = new Date(String(a).replace(' ','T')), y = new Date(String(b).replace(' ','T')); return isNaN(x) || isNaN(y) ? null : Math.max(0, (y - x) / 864e5); };
  MEETING_ACTIONS.filter(t=>t.caseType==='run' && t.sourceActivityId).forEach(t=>{
    const k = finKey(t.schYear, t.schMonth, t.schDay); if(k<P.a || k>P.b) return;
    const st = ACTIVITIES.find(a=>a.id===t.sourceActivityId), proc = st && st.parentId ? ACTIVITIES.find(a=>a.id===st.parentId) : null;
    const r = by[t.sourceActivityId] || (by[t.sourceActivityId] = { proc: proc ? proc.title : '—', step: st ? st.title : '—', n:0, open:0, late:0, back:0, dur:[] });
    r.n++;
    if(t.rejectReason) r.back++;
    else if(t.status==='done'){ const d = days(t.createdAt, t.doneAt); if(d!==null) r.dur.push(d); }
    else { r.open++; if(isActionOverdue(t)) r.late++; }
  });
  const list = Object.values(by).map(r=>Object.assign(r, { avg: r.dur.length ? r.dur.reduce((s, x)=>s + x, 0) / r.dur.length : null }));
  const dfmt = v => v===null ? '—' : `${(Math.round(v*10)/10).toLocaleString('fa-IR')} روز`;
  const cols = [
    { id:'proc', label:'فرایند', filter:true, sort:r=>r.proc, text:r=>r.proc, cell:r=>formEsc(r.proc) },
    { id:'step', label:'مرحله', align:'right', strong:true, filter:true, sort:r=>r.step, text:r=>r.step, cell:r=>formEsc(r.step) },
    { id:'n', label:'کار', sort:r=>r.n, text:r=>r.n, cell:r=>fmtNum(r.n), total:L=>fmtNum(L.reduce((s,r)=>s+r.n, 0)) },
    { id:'open', label:'باز', sort:r=>r.open, text:r=>r.open, cell:r=>r.open ? fmtNum(r.open) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.open, 0)) },
    { id:'late', label:'با تأخیر', sort:r=>r.late, text:r=>r.late, cell:r=>r.late ? `<span class="fin-a-payment">${fmtNum(r.late)}</span>` : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.late, 0)) },
    { id:'back', label:'رد یا برگشت', sort:r=>r.back, text:r=>r.back, cell:r=>r.back ? fmtNum(r.back) : '—', total:L=>fmtNum(L.reduce((s,r)=>s+r.back, 0)) },
    { id:'avg', label:'میانگین زمان انجام', sort:r=>r.avg===null ? -1 : r.avg, text:r=>r.avg===null ? '' : Math.round(r.avg*10)/10, cell:r=>dfmt(r.avg) },
  ];
  const st = getTableState('rptBottleneck'); if(!st.sortCol){ st.sortCol = 'avg'; st.sortDir = 'desc'; }
  return rptShell('گلوگاه فرایندها', `${dentikTable('rptBottleneck', { cols, list, totals:true, emptyText:'در این بازه کار ارجاع‌شده‌ای از فرایندها نیست' })}
    ${rptNote('از کارهایی که فرایندها به مسئولان مراحل ارجاع داده‌اند. میانگین زمان انجام = از ساخته‌شدن کار تا «انجام شد». مرحله‌ای که میانگین بالا، کار باز زیاد یا تأخیر دارد گلوگاه فرایند است.')}`);
}

/* ======================= تاریخچهٔ تغییرات هر رکورد (0019) =======================
   از لاگ ممیزی: هر ثبت/ویرایش/حذف با کاربر و زمان؛ برای ویرایش‌ها فقط فیلدهایی که نسبت به ذخیرهٔ قبلی عوض شده‌اند. */
const FORM_ENTITY = { sale:'sales', customer:'customers', task:'meeting_actions', meeting:'meetings', product:'products', invPurchase:'inv_purchase', invMove:'inv_move',
  finTxn:'fin_txn', journal:'fin_journal', hrEmployee:'hr_employee', hrAttendance:'hr_attendance', hrLeave:'hr_leave', hrAdvance:'hr_advance',
  objective:'okr_objectives', kr:'okr_krs', mkLead:'mk_leads', ad:'mkt_ads', user:'users', role:'roles', protocol:'protocols' };
const HIST_LABELS = { title:'عنوان', name:'نام', fullName:'نام', amount:'مبلغ', status:'وضعیت', ownerId:'مسئول', observerId:'ناظر', customerId:'مشتری', supplierId:'تأمین‌کننده',
  personId:'شخص', note:'توضیح', description:'شرح', items:'اقلام', lines:'ردیف‌ها', price:'قیمت', category:'دسته', phone:'تلفن', city:'شهر', address:'آدرس', kind:'نوع',
  year:'سال', month:'ماه', day:'روز', accountId:'حساب', catId:'سرفصل', method:'روش', unitId:'واحد', salary:'حقوق', positionId:'سمت', days:'روز', hours:'ساعت',
  fromYear:'از سال', fromMonth:'از ماه', fromDay:'از روز', toYear:'تا سال', toMonth:'تا ماه', toDay:'تا روز', discount:'تخفیف', tax:'مالیات', warehouseId:'انبار', body:'متن' };
async function openRecordHistory(entity, id){
  state.recHist = { entity, id, rows:null }; render();
  try{ state.recHist.rows = await api(`record_history&entity=${encodeURIComponent(entity)}&id=${encodeURIComponent(id)}`); }catch(e){ state.recHist.rows = []; }
  render();
}
/* زمان لاگ (میلادی سرور) به شمسی */
function histDate(x){ const d = new Date(String(x||'').replace(' ','T')); if(isNaN(d)) return faDigits(String(x||'')); try{ return d.toLocaleDateString('fa-IR-u-ca-persian') + ' ' + d.toLocaleTimeString('fa-IR', {hour:'2-digit', minute:'2-digit'}); }catch(e){ return faDigits(String(x)); } }
function closeRecordHistory(){ state.recHist = null; render(); }
function histValue(k, v){
  if(v===null || v===undefined || v==='') return '—';
  if(['ownerId','observerId'].includes(k)){ const u = APP_USERS.find(x=>String(x.id)===String(v)); if(u) return u.fullName; }
  if(['customerId','supplierId','personId'].includes(k)){ const c = CUSTOMERS.find(x=>String(x.id)===String(v)); if(c) return c.name; }
  if(typeof v==='object') return Array.isArray(v) ? `${fmtNum(v.length)} ردیف` : '…';
  const t = formPlain(String(v)); return formEsc(t.length > 80 ? t.slice(0, 80)+'…' : faDigits(t));
}
function recordHistoryHtml(){
  const h = state.recHist; if(!h) return '';
  const rows = h.rows;
  let body;
  if(rows===null) body = '<div class="tf-note tf-keep">در حال دریافت…</div>';
  else if(!rows.length) body = '<div class="tf-note tf-keep">تغییری برای این رکورد ثبت نشده است (تاریخچه از زمان نصب این نسخه ثبت می‌شود).</div>';
  else {
    const snaps = rows.map(r=>{ try{ return JSON.parse(r.snapshot||'{}') || {}; }catch(e){ return {}; } });
    body = `<div class="hist-list">${rows.map((r, i)=>{
      const cur = snaps[i], prev = snaps[i+1];
      const keys = prev ? Object.keys(cur).filter(k=>!['id','date'].includes(k) && JSON.stringify(cur[k])!==JSON.stringify(prev[k])) : [];
      const ch = keys.slice(0, 12).map(k=>`<div class="hist-ch"><span class="hist-k">${HIST_LABELS[k]||k}</span> <span class="fin-dim">${histValue(k, prev[k])}</span> ← <b>${histValue(k, cur[k])}</b></div>`).join('');
      return `<div class="hist-row"><div class="hist-h"><b>${formEsc(r.label||r.action)}</b><span class="fin-dim">${formEsc(r.full_name||'—')} · <span class="num">${histDate(r.created_at)}</span></span></div>${ch}${keys.length>12 ? `<div class="fin-dim">و ${fmtNum(keys.length-12)} تغییر دیگر</div>` : ''}</div>`; }).join('')}</div>`;
  }
  return stdFormHtml({ entity:'تاریخچهٔ تغییرات', isEdit:true, name:'', width:560, z:1300, readOnly:true, noPrint:true, onClose:'closeRecordHistory', body });
}
