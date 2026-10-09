/* ======================= فرم یکپارچه (فاز ۱) =======================
   هر فرم — فرم‌های خود نرم‌افزار (فروش، تسک، خرید، …) و فرم‌های ساخته‌شده — سه جزء دارد: فیلدها، راهنما (پروتکل) و چک‌لیست.
   - راهنما با دکمهٔ «راهنما» در سربرگ همان فرم باز می‌شود (بار اول خودکار)؛ چک‌لیست داخل خود فرم است.
   - مدیر سیستم (دسترسی «پروتکل») با آیکون ⚙ سربرگ هر فرم، همان‌جا راهنما، چک‌لیست و فیلدها را عوض می‌کند.
   - «بانک فرم‌ها» همهٔ فرم‌ها را یک‌جا دارد: برای آموزش (نمای فقط‌خواندنی و چاپی) و برای اصلاح، با نسخه و تاریخ بازبینی. */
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
    ${row('راهنما (پروتکل انجام کار)', p ? `<b>${formEsc(p.title)}</b><div class="fd-ex">${excerpt || '<span class="fin-dim">متنی ندارد</span>'}</div>` : '<span class="fin-dim">ندارد</span>', p ? 'ویرایش' : 'نوشتن', `openProtocolFor(${t})`)}
    ${row('چک‌لیست', c ? `${fmtNum(c.items.length)} مورد${c.items.length ? `<div class="fd-ex">${c.items.slice(0, 4).map(i=>'☐ '+formEsc(i.text)).join('<br>')}${c.items.length>4 ? '<br>…' : ''}</div>` : ''}` : '<span class="fin-dim">ندارد</span>', c ? 'ویرایش' : 'ساختن', `openChecklistFor(${t})`)}
    ${row('فیلدها', f.kind==='app' ? `${fmtNum((APP_FORM_FIXED[key]||[]).length)} فیلد ثابت نرم‌افزار + ${fmtNum((APP_FORM_EXTRA[key]||[]).length)} فیلد اضافه` : `${fmtNum(formFieldCount(f))} فیلد`,
      f.kind==='app' ? 'فیلد اضافه' : 'ویرایش فیلدها', f.kind==='app' ? `closeFormDesigner();openAppFormBuilder('${key}')` : `closeFormDesigner();openCustomFormBuilder('${f.formId}')`)}
    ${row('بازبینی', `نسخهٔ ${fmtNum(L.version||1)}${formReviewLabel(key) ? ` — آخرین بازبینی ${formReviewLabel(key)}` : ' — هنوز بازبینی نشده'}`, 'ثبت بازبینی', `formReview('${key}')`)}
    ${used.length ? `<div class="tf-note">در فرایندها: ${used.map(a=>formEsc(a.title)).join('، ')}</div>` : ''}
    <div class="tf-note">تغییر راهنما، چک‌لیست یا فیلدها همه‌جا که این فرم باز می‌شود اعمال می‌شود. بعد از اصلاح، «ثبت بازبینی» نسخه را یکی بالا می‌برد.</div>` });
}
async function formReview(key){
  try{ await api('form_review', {method:'POST', body:{ formKey:key }}); await loadActivities(); showToast('بازبینی ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا'); }
}

/* ---- نمای آموزشی فرم (فقط‌خواندنی، قابل چاپ) ---- */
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
    <div class="tf-note">همهٔ فرم‌های نرم‌افزار و فرم‌های ساخته‌شده با راهنما و چک‌لیستشان. روی هر فرم بزنید تا نمای آموزشی (قابل چاپ) باز شود${ed ? '؛ از آیکون ⚙ همان‌جا یا در سربرگ خود فرم، راهنما، چک‌لیست و فیلدها را اصلاح کنید' : ''}.</div>` });
}

/* مودال‌های مشترک فرم‌ها در همهٔ صفحه‌ها (اگر صفحه خودش نکشیده باشد) */
function formsGlobalModalsHtml(content){
  const has = k => content.indexOf(`data-sf="${k}"`) >= 0;
  return `${state.formDesignKey ? formDesignerHtml() : ''}${state.formDocKey ? formDocHtml() : ''}${!has('closeFieldBuilder') ? fieldBuilderModalHtml() : ''}${!has('closeProtocolBankModal') ? protocolBankModalHtml() : ''}${!has('closeChecklistForm') ? checklistFormHtml() : ''}`;
}
