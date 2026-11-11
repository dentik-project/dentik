/* ======================= فرم استاندارد =======================
   تنها سازندهٔ فرم‌های ثبت/ویرایش نرم‌افزار — هر فرم جدید فقط با همین تابع ساخته شود تا هر تغییری در ظاهر، همه‌جا اعمال شود.
   o = { entity:'فروش', isEdit, name:'نام رکورد (حالت ویرایش)', formKey:'sale' (برای آیکون پروتکل/چک‌لیست),
         body:'…فیلدها…', onSave:'saveX()', onClose:'closeX' (نام تابع), onDelete:'deleteX(1)' (اختیاری، فقط ویرایش),
         tools:'آیکون‌های اضافهٔ سربرگ', width:480, after:'مودال‌های تو در تو', saveLabel, readOnly, z,
         onPrint / onPdf: جایگزین پنجرهٔ پرینت عمومی برای فرم‌هایی که قالب پرینت اختصاصی دارند (مثل فاکتور فروش) } */
/* چک‌لیست هر فرم (form_links) — داخل خود فرم نمایش داده می‌شود */
function formChecklists(key){ const l = key && FORM_LINKS[key]; const c = l && l.checklist ? checklistById(l.checklist) : null; return c ? [c] : []; }
function stdFormTitle(o){ return o.isEdit ? `${o.entity}${o.name? ` — ${String(o.name).replace(/</g,'&lt;')}` : ''}` : `ثبت ${o.entity}`; }
/* ذخیره فقط با دکمهٔ «ثبت»؛ «بستن» (دکمه، کلیک بیرون، Esc، Back) ذخیره نمی‌کند و اگر تغییری هست اول تأیید می‌گیرد (stdFormDismiss).
   فقط فرم‌هایی که دکمهٔ «اقدام» دارند (saveLabel، مثل «محاسبه» یا «ثبت فروش») دکمه را نگه می‌دارند.
   فرم‌هایی که بعد از ذخیره باز می‌مانند (stayOpen) باید در صورت موفقیت true برگردانند. */
const SF_REG = {}, SF_SNAP = {}, SF_STRUCT = {};
/* هر بار که کد «تغییر نکرده» (false) می‌نویسد (بعد از ذخیره یا باز شدن) نمای اولیهٔ فیلدها هم دوباره گرفته می‌شود */
const SF_DIRTY = new Proxy({}, { set(t, k, v){ t[k] = v; if(!v){ delete SF_SNAP[k]; SF_STRUCT[k] = false; } return true; } });
let SF_OPEN = [];
function stdFormAutoSave(o){ return !!(o.isEdit && o.onSave && !o.readOnly && !o.saveLabel && !o.noAutoSave); }
/* سربرگ استاندارد:
   ردیف ۱: عنوان (می‌شکند، حذف نمی‌شود) + وضعیت مینیمال دقیقاً کنار عنوان · (ذخیره فقط در ثبت جدید) · بستن
   ردیف ۲ (همه از راست): پروتکل · چک‌لیست · (links دیگر) · PDF · پرینت · ویرایش · حذف · ابزارهای اضافه
   o.status = { value, onchange }  ·  o.onEdit = 'code'  ·  o.noPrint = true برای پنجره‌های کمکی */
/* فرم درون‌فرمی (مثلاً دریافت داخل فرم فروش): همان فرم و همان فیلدها، بدون پنجرهٔ جدا */
let SF_INLINE = false;
function sfStatusToggle(key){ state.sfStatusOpen = state.sfStatusOpen===key ? null : key; render(); }
function sfToggleShare(key){ state.sfShare = state.sfShare===key ? null : key; state.sfMore = null; render(); }
/* منوی «⋯ عملیات» سربرگ فرم: [{ico, label, js, ord, danger}] به ترتیب ord؛ حذف (danger) آخر، قرمز و با خط جدا */
/* ترتیب و آیکون استاندارد منوی «⋯ عملیات»: ۱) ثبتِ چیزِ تازه (برچسب «+ …»)، ۲) ویرایش و کپی و ارجاع، ۳) نمایش و گزارش (اسناد، سوابق، دفتر، تاریخچه)،
   ۴) طراحی فرم، و در آخر و جدا «حذف» قرمز. هر قلم آیکون خودش را دارد. */
const SF_RET_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
function sfActMeta(x){
  const l = String(x.label||'').replace(/^\+\s*/, ''), add = /^\+/.test(String(x.label||''));
  let g = x.danger ? 9 : add ? 1 : /^(ویرایش فرم)/.test(l) ? 4 : /^(ویرایش|کپی|ارجاع|باز کردن سند|سند حسابداری دستی)/.test(l) ? 2 : 3, ico = x.ico;
  const I = typeof ICO!=='undefined' ? ICO : {};
  if(/^برگشت از فروش/.test(l)) ico = SF_RET_ICO;
  else if(/^تسک/.test(l)) ico = I.check; else if(/^تیکت/.test(l)) ico = I.support; else if(/^پیامک/.test(l)) ico = I.inbox;
  else if(/^فرصت/.test(l)) ico = I.target; else if(/^(دریافت|پرداخت)$/.test(l)) ico = I.wallet; else if(/^(فاکتور|پیش‌فاکتور)/.test(l)) ico = I.doc; else if(/^فرم خدمات/.test(l)) ico = I.form;
  else if(/^ارجاع/.test(l)) ico = I.refer; else if(/^ویرایش فرم/.test(l)) ico = I.settings; else if(/^(ویرایش)$/.test(l)) ico = I.edit; else if(/^کپی/.test(l)) ico = I.checklist || I.doc;
  else if(/^اسناد/.test(l)) ico = I.doc; else if(/^(دفتر حساب)/.test(l)) ico = I.report; else if(/^سوابق/.test(l)) ico = I.clock; else if(/^تاریخچه/.test(l)) ico = I.clock; else if(x.danger) ico = I.trash;
  return { g, ico: ico || (add ? I.plus : I.doc) };
}
function sfMoreHtml(key, acts, z){
  const seen = new Set(); acts = (acts||[]).filter(Boolean).filter(x=>{ const k = String(x.label).replace(/\s*\(.*$/, ''); if(seen.has(k)) return false; seen.add(k); return true; });
  acts.forEach(x=>{ const m = sfActMeta(x); x._g = m.g; x._ico = m.ico; });
  acts.sort((x, y)=>(x._g - y._g) || ((x.ord||30) - (y.ord||30))); if(!acts.length) return '';
  const qa = t => String(t||'').replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  return `<button type="button" id="sf-more-${key}" class="sf-ico ${state.sfMore===key?'on':''}" title="بیشتر" onclick="event.stopPropagation();sfToggleMore('${key}')">${SF_MORE_ICO}</button>
      ${state.sfMore===key ? `<div class="row-menu-panel pg-select-menu dt-moremenu sf-acts" data-align-form="left" data-down="1" data-btn-id="sf-more-${key}" style="visibility:hidden;z-index:${Math.max(2000, (z||0)+10)}" onclick="event.stopPropagation()">
        <div class="dt-more-h">اقدام</div>${acts.map((x, i)=>`${i && x._g!==acts[i-1]._g ? '<div class="sf-act-sep"></div>' : ''}<button type="button" class="pg-select-item ${x.danger ? 'sf-act-del' : ''}" ${x.js ? `onclick="state.sfMore=null;${qa(x.js)};setTimeout(sfMoreGone)"` : 'disabled'}>${x._ico||''}<span>${x.label}</span></button>`).join('')}</div>` : ''}`;
}
function sfMoreGone(){ if(!state.sfMore) document.querySelectorAll('.sf-acts').forEach(e=>e.remove()); }
function sfToggleMore(key){ state.sfMore = state.sfMore===key ? null : key; state.sfShare = null; render(); }
const SF_MORE_ICO = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>';
/* دکمه‌های سربرگ (ابزار و سندهای مرتبط) ← ردیف‌های منوی عملیات؛ پنجره‌های بازشوی آن‌ها به دکمهٔ ⋯ وصل می‌شوند */
function sfHarvest(html, acts, panels, keep, ord, key){
  if(!html || !String(html).trim()) return;
  const t = document.createElement('template'); t.innerHTML = String(html);
  [...t.content.children].forEach(el=>{
    if(el.classList.contains('row-menu-panel')){ el.setAttribute('data-btn-id', 'sf-more-' + key); panels.push(el.outerHTML); return; }
    if(el.tagName==='BUTTON'){ const n = el.querySelector('.dl-n'), cnt = n ? n.textContent : ''; if(n) n.remove();
      const js = el.getAttribute('onclick')||'', links = /docLinksToggle/.test(js);
      acts.push({ ico:el.innerHTML, label:(el.getAttribute('title') || el.textContent || '').trim().replace(/\s*[(:—].*$/, '') + (cnt ? ` (${cnt})` : ''), js: js.replace(/^event\.stopPropagation\(\);?/, ''), ord: links ? 50 : ord }); return; }
    if(el.tagName==='SPAN' && el.classList.contains('sf-ico')){ acts.push({ ico:el.innerHTML, label:el.getAttribute('title')||'', js:'', ord:1 }); return; }
    keep.push(el.outerHTML);
  });
}
/* تاریخچهٔ تغییرات هر فرم: زیر فرم، یک خط خلاصه («ثبت: نفر تاریخ ← آخرین ویرایش: نفر تاریخ») با آیکون کوچک؛ با کلیک تاریخچهٔ کامل باز می‌شود.
   خلاصه از همان لاگ تغییرات (record_history) یک‌بار برای هر رکورد گرفته می‌شود؛ کسی که دسترسی تاریخچه ندارد این خط را نمی‌بیند. */
const HIST_ICO = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5"/><path d="M3.5 3.8v4.7h4.7M12 7.5V12l3 2"/></svg>';
function sfHistBarHtml(formKey, recordId){
  if(typeof FORM_ENTITY==='undefined' || !FORM_ENTITY[formKey]) return '';
  const entity = FORM_ENTITY[formKey], k = entity + ':' + recordId, rows = HIST_SUM[k];
  if(rows===undefined){
    HIST_SUM[k] = null;
    api(`record_history&entity=${encodeURIComponent(entity)}&id=${encodeURIComponent(recordId)}`).then(r=>{ HIST_SUM[k] = r || []; renderSoon(); }).catch(()=>{ HIST_SUM[k] = false; });
    return '';
  }
  if(rows===null || rows===false) return '';
  /* زیر فرم فقط نام ثبت‌کننده، مینیمال؛ تاریخچهٔ کامل با کلیک روی آن یا از منوی «⋯ عملیات» */
  if(!rows.length) return '';
  return `<div class="sf-histbar"><span class="tkf-meta">${formEsc(rows[rows.length-1].full_name||'—')} <span class="num">${histDate(rows[rows.length-1].created_at)}</span></span></div>`;
}
function sfToggleProto(key){ state.sfProtoKey = state.sfProtoKey===key ? null : key; render(); }
function stdFormHtml(o){
  const key = o.onClose;
  const auto = stdFormAutoSave(o);
  const title = stdFormTitle(o);
  const canPrint = !o.noPrint && (o.isEdit || o.readOnly);
  SF_REG[key] = { onSave:o.onSave, onSaveStay:o.onSaveStay, onClose:o.onClose, auto, stayOpen:!!o.stayOpen, title:title.replace(/<[^>]*>/g,''), printKey: 'form:'+(o.formKey||key) };
  const close = `stdFormClose('${key}')`;
  /* فرم فروش برای پیش‌فاکتور هم باز می‌شود؛ پروتکل «ثبت فاکتور فروش» فقط برای فاکتور است، پیش‌فاکتور فعلاً پروتکل ندارد */
  const hasProto = o.formKey && !(o.formKey==='sale' && state.saleDocType==='proforma') && formProtocols(o.formKey).length;
  const canDesign = o.formKey && typeof formCanDesign==='function' && formCanDesign() && formByKey(o.formKey);
  /* پروتکل فرم بار اول که هر کاربر آن را باز می‌کند خودش زیر عنوان باز می‌شود؛ بعد از آن با آیکون پروتکلِ جلوی نام فرم */
  if(hasProto && !o.readOnly){ const gk = 'dentik.guide.'+o.formKey+'.'+bizUid(); try{ if(!localStorage.getItem(gk)){ localStorage.setItem(gk, '1'); state.sfProtoKey = key; } }catch(e){} }
  const protoOpen = hasProto && state.sfProtoKey===key;
  /* پروتکلِ تازه یا به‌روزشده: نقطهٔ سبز جلوی آیکون پروتکل تا کاربر «مشاهده شد» را بزند */
  const protoUnread = hasProto && typeof protoFormUnread==='function' ? protoFormUnread(o.formKey) : [];
  const protoBtn = hasProto ? `<button type="button" class="sf-pico ${protoOpen ? 'on' : ''}" title="${protoUnread.length ? 'راهنما: پروتکل آپدیت شده — بخوانید و «مشاهده شد» را بزنید' : 'پروتکل'}" data-tip-fast="1" onclick="event.stopPropagation();sfToggleProto('${key}')">${ICO.protocol}${protoUnread.length ? '<span class="proto-new proto-new-ico"></span>' : ''}</button>` : '';
  const protoBox = protoOpen ? `<div class="sf-protobox"><div class="tk-proto">${(hasProto ? formProtocols(o.formKey) : []).map((p, i, L)=>`${L.length>1 ? `<div class="sf-pt">${formEsc(p.title)}</div>` : ''}${(()=>{ const un = protoUnread.includes(p.id); return `<div class="${un ? 'proto-upd' : ''}">${un ? `<div class="proto-upd-h"><span>پروتکل آپدیت شده</span><button type="button" class="proto-seen" onclick="event.stopPropagation();protoSeen('${p.id}')">مشاهده شد</button></div>` : ''}${p.body ? protocolHtml(un ? protoHighlight(p.body, p.prevBody) : p.body) : '<span class="fin-dim">متنی ثبت نشده</span>'}</div>`; })()}`).join('<hr class="sf-phr">')}</div>${typeof formCanDesign==='function' && formCanDesign() ? `<button type="button" class="sf-pedit" title="ویرایش پروتکل" onclick="openProtocolFor({type:'form', key:'${o.formKey}'})">${ICO.edit}</button>` : ''}</div>` : '';
  const width = o.width ? `width:${o.width}px;` : '';
  /* سربرگ هر فرم فقط سه آیکون دارد: بستن، خروجی (پرینت / PDF) و «⋯ عملیات»؛ همهٔ کارهای ممکن روی سند (ویرایش، کپی، برگشت،
     سندهای مرتبط، طراحی فرم، …) با آیکون و نام در همان منو و به ترتیب استاندارد؛ «حذف» همیشه آخر و قرمز */
  const acts = [], panels = [], keepHead = [];
  if(o.onEdit) acts.push({ ico:ICO.edit, label:'ویرایش', js:o.onEdit, ord:10 });
  (o.actions||[]).forEach(x=>x && acts.push(Object.assign({ ord:30 }, x)));
  sfHarvest(o.tools, acts, panels, keepHead, 30, key);
  sfHarvest(o.links, acts, panels, keepHead, 50, key);
  const histOk = o.isEdit && o.formKey && o.recordId!==undefined && o.recordId!==null && o.recordId!=='' && typeof FORM_ENTITY!=='undefined' && FORM_ENTITY[o.formKey] && HIST_SUM[FORM_ENTITY[o.formKey] + ':' + o.recordId]!==false;
  if(histOk) acts.push({ ico:HIST_ICO, label:'تاریخچه', js:`openRecordHistory('${FORM_ENTITY[o.formKey]}','${String(o.recordId).replace(/'/g, '')}')`, ord:70 });
  if(!o.noRecActs && typeof recActs==='function') recActs(title.replace(/<[^>]*>/g,'').trim(), o.formKey||'', o.isEdit ? o.recordId : 0).forEach(x=>x && !acts.some(y=>y && y.label===x.label) && acts.push(x));
  if(canDesign) acts.push({ ico:ICO.settings, label:'ویرایش فرم', js:`openFormDesigner('${o.formKey}')`, ord:80 });
  if(o.isEdit && o.onDelete) acts.push({ ico:ICO.trash, label:'حذف', js:o.onDelete, danger:true, ord:99 });
  const more = sfMoreHtml(key, acts, o.z);
  const shareHtml = [
    /* پرینت و PDF در منوی خروجی */
    canPrint? `<button type="button" id="sf-share-${key}" class="sf-ico ${state.sfShare===key?'on':''}" title="اشتراک: پرینت، PDF" onclick="event.stopPropagation();sfToggleShare('${key}')">${ICO.share}</button>
      ${state.sfShare===key ? `<div class="row-menu-panel pg-select-menu dt-moremenu" data-align-form="left" data-down="1" data-btn-id="sf-share-${key}" style="visibility:hidden;z-index:${Math.max(2000, (o.z||0)+10)}" onclick="event.stopPropagation()">
        <button type="button" class="pg-select-item" onclick="state.sfShare=null;${(o.onPrint || `openPrintDialog('form','${key}','print')`).replace(/"/g,'&quot;')}">${ICO.print}<span>پرینت</span></button>
        <button type="button" class="pg-select-item" onclick="state.sfShare=null;${(o.onPdf || `openPrintDialog('form','${key}','pdf')`).replace(/"/g,'&quot;')}">${ICO.pdfMin}<span>PDF</span></button></div>` : ''}` : '',
  ].join('').trim();
  const row2 = [keepHead.join(''), more, panels.join('')].join('').trim();
  /* فیلدهای اضافهٔ فرم‌های نرم‌افزار (از تب فرم‌ها) خودکار پایین فرم می‌آیند؛ مقدارها در حالت ویرایش با بستن فرم ذخیره می‌شوند */
  const xfFields = o.formKey ? (APP_FORM_EXTRA[o.formKey]||[]) : [];
  let extraHtml = '';
  if(xfFields.length){
    if(o.isEdit && o.recordId!==undefined && o.recordId!==null && o.recordId!==''){
      const ref = xfRef(o.formKey, String(o.recordId));
      SF_REG[key].xfRef = ref;
      extraHtml = `<div class="sf-extra">${xfFields.map(f=>fieldHtml('xf', ref, f, XF_BUF[ref].values[f.id], false)).join('')}</div>`;
    } else extraHtml = `<div class="de-hint sf-extra">فیلدهای اضافهٔ این فرم پس از ثبت، در حالت ویرایش قابل تکمیل‌اند.</div>`;
  }
  /* چک‌لیست فرم: تیک‌ها کنار مقدار فیلدهای اضافهٔ همان رکورد ذخیره می‌شوند (form_values، کلید __chk) */
  const chk = o.formKey ? formChecklists(o.formKey)[0] : null;
  if(chk && chk.items.length){
    const hasRec = o.isEdit && o.recordId!==undefined && o.recordId!==null && o.recordId!=='';
    let ref = null, done = [];
    if(hasRec){ ref = SF_REG[key].xfRef!==undefined ? SF_REG[key].xfRef : xfRef(o.formKey, String(o.recordId)); SF_REG[key].xfRef = ref; done = (XF_BUF[ref] && XF_BUF[ref].values.__chk) || []; }
    const esc = t => String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;');
    extraHtml += `<div class="sf-chk"><div class="sf-chk-h">${ICO.checklist}<span>چک‌لیست</span><span class="fin-dim num" id="sf-chk-n-${key}">${fmtNum(done.length)} از ${fmtNum(chk.items.length)}</span></div>
      ${chk.items.map((it, i)=>`<label class="sf-chk-i"><input type="checkbox" ${done.includes(i) ? 'checked' : ''} ${hasRec && !o.readOnly ? `onchange="sfChkToggle(${ref},${i},this.checked,'${key}',${chk.items.length})"` : 'disabled'}/><span>${esc(it.text)}</span></label>`).join('')}
      ${hasRec ? '' : '<div class="de-hint">پس از ثبت، موارد چک‌لیست قابل تیک‌زدن‌اند.</div>'}</div>`;
  }
  /* وضعیت سه‌حالته در سربرگ: سه دکمهٔ کنار هم (بدون منوی بازشو) */
  /* وضعیت: یک دکمهٔ مینیمال که با کلیک سه گزینه (انجام‌نشده / در حال انجام / انجام‌شده) را باز می‌کند */
  const status = o.status ? (()=>{ const ex = o.status.extra || null, cur = ex && ex[o.status.value] ? o.status.value : status3(o.status.value), bid = 'sf-st-' + key, lab = Object.assign({}, ACTION_STATUS_LABEL, ex || {});
    return `<button type="button" id="${bid}" class="sf-stbtn tk-s-${status3(cur)}" title="وضعیت" onclick="event.stopPropagation();sfStatusToggle('${key}')">${lab[cur]}<svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg></button>${state.sfStatusOpen===key ? `<div class="row-menu-panel pg-select-menu dt-moremenu" data-align-start="1" data-btn-id="${bid}" style="visibility:hidden;z-index:${Math.max(2000, (o.z||0)+10)}" onclick="event.stopPropagation()">${Object.entries(lab).map(([k, l])=>`<button type="button" class="pg-select-item ${cur===k ? 'on' : ''}" onclick="state.sfStatusOpen=null;${String(o.status.onchange).replace(/this\.value/g, `'${k}'`).replace(/"/g, '&quot;')}">${l}</button>`).join('')}</div>` : ''}`; })() : '';
  if(SF_INLINE) return `<div class="sf sf-inline" data-sf="${key}">
      <div class="sf-ihead"><span class="sf-title">${title}</span>${status}<button type="button" class="sf-close" title="بستن" onclick="stdFormCancel('${key}')">${ICO.close}</button></div>
      <div class="sf-body">${o.body}${extraHtml}</div>
      ${o.isEdit && o.formKey && o.recordId!==undefined && o.recordId!==null && o.recordId!=='' ? sfHistBarHtml(o.formKey, o.recordId) : ''}
      ${o.readOnly || !o.onSave ? '' : `<div class="sf-ifoot"><button type="button" class="btn secondary small" onclick="stdFormCancel('${key}')">انصراف</button><button type="button" class="btn small sf-save" onclick="${o.onSave}">${o.saveLabel||'ثبت'}</button></div>`}
    </div>`;
  /* دکمهٔ ثبت: فقط آیکون تیکِ مشکی، گوشهٔ سمت چپ بالای فرم (راهنما: ثبت)؛ فرم تیکت پایین فرم دو دکمه دارد: «ثبت و بستن» (مشکی) و «ثبت و ادامه» (سفید) */
  /* سربرگ استاندارد همهٔ فرم‌ها: عنوان وسط، اشتراک و بیشتر راست، بستن (چپ‌ترین) و ثبت چپ */
  const centerHead = true;
  const canSave = !(o.readOnly || !o.onSave), twoBtn = canSave && !!o.onSaveStay;
  const headSave = canSave ? `<button type="button" class="sf-saveico" title="${formEsc(twoBtn ? (o.saveLabel || 'ثبت و بستن') : (o.saveLabel || 'ثبت'))}" aria-label="ثبت" onclick="${auto ? `stdFormSaveNow('${key}')` : o.onSave}">${o.saveIcon==="send" ? '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>' : '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'}</button>${twoBtn ? `<button type="button" class="sf-saveico sf-saveico-w" title="ثبت و ادامه" aria-label="ثبت و ادامه" onclick="${o.onSaveStay}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>` : ''}` : '';
  const footHtml = o.footExtra ? `<div class="sf-foot"><span class="sf-foot-hint"></span>${o.footExtra}</div>` : '';
  return `<div class="modal-bg" ${o.z?`style="z-index:${o.z}"`:''} onclick="if(event.target===this)stdFormDismiss('${key}')">
    <div class="modal tf-clean sf ${centerHead ? 'sf-center' : ''}" data-sf="${key}" style="${width}max-width:94vw" onclick="event.stopPropagation()">
      <div class="sf-head">
        <div class="sf-row1 sf-row1c">
          <div class="sf-titlewrap"><span class="sf-title">${title}</span>${protoBtn}${status}</div>
          <div class="sf-lgrp">${row2}${shareHtml}${headSave}<button type="button" class="sf-close sf-x" title="بستن" onclick="stdFormDismiss('${key}')">${ICO.close}</button></div>
        </div>
      </div>
      ${protoBox}
      <div class="sf-body">${o.body}${extraHtml}</div>
      ${o.isEdit && o.formKey && o.recordId!==undefined && o.recordId!==null && o.recordId!=='' ? sfHistBarHtml(o.formKey, o.recordId) : ''}
      ${footHtml}
    </div>
    ${o.after||''}
  </div>`;
}

/* ======================= پرینت و PDF استاندارد (فرم‌ها و جدول‌ها) =======================
   یک پنجرهٔ مشترک: همهٔ فیلدهای فرم (یا ستون‌های جدول) با کلید روشن/خاموش؛ انتخاب‌ها برای خودِ فرم/جدول
   (نه برای هر کاربر) در دیتابیس ذخیره می‌شود. فیلدهای فرم خودکار از روی خودِ فرمِ باز خوانده می‌شوند. */
function printCfgKey(k){ return 'print:'+k; }
function printHidden(k){ const c = TABLE_SETTINGS[printCfgKey(k)]; return (c && Array.isArray(c.hidden)) ? c.hidden : []; }
/* بخش‌های «data-print» (جدول اقلام، سوابق، …) همان‌طور که روی صفحه‌اند چاپ می‌شوند؛ ولی مقدار فیلدهای تایپ‌شده در innerHTML نمی‌آید
   (input/select خالی چاپ می‌شد و ستون‌ها «نصفه» بودند)، پس مقدار زندهٔ هر فیلد به متن تبدیل و دکمه‌ها و ستون حذف برداشته می‌شوند. */
function printSnapshotHtml(el){
  const live = [...el.querySelectorAll('input, select, textarea')], clone = el.cloneNode(true), copies = [...clone.querySelectorAll('input, select, textarea')];
  const esc = x => String(x==null ? '' : x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\n/g,'<br>');
  copies.forEach((c, i)=>{
    const l = live[i]; let t = '';
    if(l){
      if(l.type==='hidden' || l.type==='file') t = null;
      else if(l.type==='checkbox' || l.type==='radio') t = l.checked ? '☑' : '☐';
      else if(l.tagName==='SELECT'){ const o = l.options[l.selectedIndex]; t = o && o.value!=='' && !String(o.value).startsWith('__') ? o.text : ''; }
      else t = l.value;
    }
    if(t===null){ c.remove(); return; }
    const sp = document.createElement('span'); sp.className = 'pf-val'; sp.innerHTML = esc(t) || '—'; c.replaceWith(sp);
  });
  clone.querySelectorAll('button, .ip-actions, .row-menu-panel, [data-no-print], .sf-foot, [id$="-sercount"], script, style').forEach(n=>n.remove());
  /* ستونی که همهٔ خانه‌هایش خالی است (مثل ستون دکمهٔ حذف ردیف) برداشته می‌شود */
  clone.querySelectorAll('table').forEach(t=>{
    const rows = [...t.rows]; if(!rows.length) return;
    const n = Math.max(...rows.map(r=>r.cells.length));
    for(let c = n - 1; c >= 0; c--){ if(rows.every(r=>!r.cells[c] || (!r.cells[c].textContent.trim() && !r.cells[c].querySelector('img, svg')))) rows.forEach(r=>{ if(r.cells[c]) r.cells[c].remove(); }); }
  });
  return clone.innerHTML;
}
function formPrintFields(sfKey){
  const root = document.querySelector(`.sf[data-sf="${sfKey}"] .sf-body`);
  if(!root) return [];
  const out = [], seen = {};
  const txt = el => (el.textContent||'').replace(/\s+/g,' ').trim();
  const valueOf = box => {
    const opts = [...box.querySelectorAll('label')].filter(l=>l.querySelector('input[type=checkbox],input[type=radio]'));
    if(opts.length) return opts.filter(l=>l.querySelector('input').checked).map(txt).join('، ') || '—';
    const parts = [];
    box.querySelectorAll('input:not([type=hidden]):not([type=file]):not([type=checkbox]), select, textarea, [contenteditable="true"], .tf-static, .pg-ctl').forEach(el=>{
      if(el.closest('.row-menu-panel')) return;
      if(el.tagName==='SELECT'){ const o = el.options[el.selectedIndex]; if(o && o.value!=='' && !o.value.startsWith('__')) parts.push(o.text); }
      else if(el.tagName==='INPUT' || el.tagName==='TEXTAREA'){ if(el.value) parts.push(el.value); }
      else if(el.isContentEditable){ if(txt(el)) parts.push(el.innerHTML); }
      else { const t = txt(el); if(t) parts.push(t); }
    });
    box.querySelectorAll('input[type=checkbox]').forEach(el=>{ if(!el.closest('label')) parts.push(el.checked? 'بله' : 'خیر'); });
    return parts.join(' — ') || '—';
  };
  root.querySelectorAll('.field, [data-print]').forEach(field=>{
    if(field.parentElement.closest('[data-print]')) return;
    if(field.hasAttribute('data-print')){ out.push({ label:field.getAttribute('data-print'), value:printSnapshotHtml(field), html:true }); return; }
    const labels = [...field.querySelectorAll('label')].filter(l=>!l.querySelector('input') && l.closest('.field')===field);
    if(!labels.length) return;
    const groups = labels.length>1 ? labels.map(l=>({ label:txt(l), box:l.parentElement })) : [{ label:txt(labels[0]), box:field }];
    groups.forEach(g=>{ if(!g.label) return; out.push({ label:g.label, value:valueOf(g.box) }); });
  });
  return out.map(f=>{ const n = (seen[f.label] = (seen[f.label]||0)+1); return {...f, key: n>1? `${f.label}#${n}` : f.label, shown: n>1? `${f.label} (${fmtNum(n)})` : f.label}; });
}
function tablePrintCols(key){ return (DT_COLS[key]||[]).filter(c=>c.label || c.menuLabel).map(c=>({ key:c.id, shown:c.label||c.menuLabel, col:c })); }
function openPrintDialog(kind, key, mode, opt){
  const src = kind==='form' ? SF_REG[key] : null;
  state.printDlg = { kind, key, mode, selOnly: !!(opt && opt.selOnly), pkey: kind==='form' ? src.printKey : 'table:'+key,
    title: kind==='form' ? src.title : ((TABLE_REGISTRY.find(t=>t[0]===key)||[])[1] || document.querySelector('.page-title')?.textContent || 'جدول'),
    fields: kind==='form' ? formPrintFields(key) : tablePrintCols(key) };
  render();
}
function closePrintDialog(){ state.printDlg = null; render(); }
/* سربرگ پرینت (نام نرم‌افزار + تاریخ و ساعت): پیش‌فرض روشن؛ فقط برای فاکتور فروش و پیش‌فاکتور پیش‌فرض خاموش. پایین برگه همیشه خالی و تمیز است (حاشیهٔ مرورگر صفر) */
function printHeaderOn(pkey){ const c = TABLE_SETTINGS[printCfgKey(pkey)]; if(c && typeof c.hdr==='boolean') return c.hdr; return !/^form:(sale|proforma)/.test(String(pkey||'')); }
async function togglePrintHeader(pkey){
  const k = printCfgKey(pkey), c = TABLE_SETTINGS[k] || {}, hidden = Array.isArray(c.hidden) ? c.hidden : [], hdr = !printHeaderOn(pkey);
  TABLE_SETTINGS[k] = { hidden, hdr }; render();
  try{ await api('print_settings_save', {method:'POST', body:{key:k, config:{hidden, hdr}}}); }catch(e){ showToast('خطا در ثبت تنظیمات پرینت'); }
}
async function togglePrintField(fkey){
  const d = state.printDlg; if(!d) return;
  const k = printCfgKey(d.pkey);
  const hidden = printHidden(d.pkey).slice();
  const i = hidden.indexOf(fkey); if(i>=0) hidden.splice(i,1); else hidden.push(fkey);
  const hc = (TABLE_SETTINGS[k] || {}).hdr; TABLE_SETTINGS[k] = typeof hc==='boolean' ? { hidden, hdr:hc } : { hidden };
  render();
  try{ await api('print_settings_save', {method:'POST', body:{key:k, config:TABLE_SETTINGS[k]}}); }catch(e){ showToast('خطا در ثبت تنظیمات پرینت'); }
}
function printDialogHtml(){
  const d = state.printDlg; if(!d) return '';
  const hidden = printHidden(d.pkey);
  const rows = d.fields.map(f=>`<div class="pr-row" onclick="togglePrintField('${String(f.key).replace(/'/g,"\\'")}')"><span>${f.shown}</span><button type="button" class="dt-switch ${hidden.includes(f.key)?'':'on'}"></button></div>`).join('')
    || '<div style="color:var(--ink-faint);font-size:13px">فیلدی برای پرینت پیدا نشد</div>';
  const hdrRow = `<div class="pr-row" onclick="togglePrintHeader('${String(d.pkey).replace(/'/g,"\\'")}')"><span>سربرگ: نام نرم‌افزار، تاریخ و ساعت</span><button type="button" class="dt-switch ${printHeaderOn(d.pkey) ? 'on' : ''}"></button></div>`;
  return stdFormHtml({ entity: d.mode==='pdf' ? 'دانلود PDF' : 'پرینت', isEdit:true, name:d.title, width:420, z:1500, noPrint:true,
    onSave:'runPrint()', saveLabel: d.mode==='pdf' ? 'دانلود' : 'پرینت', onClose:'closePrintDialog',
    tools: d.mode==='pdf' ? `<button type="button" class="sf-ico" title="پرینت" onclick="state.printDlg.mode='print';runPrint()">${ICO.print}</button>` : `<button type="button" class="sf-ico" title="دانلود PDF" onclick="state.printDlg.mode='pdf';runPrint()">${ICO.pdf}</button>`,
    body:`<div class="tf-note" style="margin-top:0">فیلدهایی که روشن باشند پرینت می‌شوند — انتخاب‌ها برای همین ${d.kind==='form'?'فرم':'جدول'} ذخیره می‌شود.</div><div class="pr-list">${hdrRow}${rows}</div>` });
}
function printDocHtml(d){
  const hidden = printHidden(d.pkey);
  const today = getCurrentPersianYMD();
  let body;
  if(d.kind==='form'){
    const fields = formPrintFields(d.key).filter(f=>!hidden.includes(f.key));
    body = `<table class="pf-form">${fields.map(f=>f.html && /<table/i.test(f.value) ? `<tr><td colspan="2" class="pf-wide"><div class="pf-sec">${f.shown}</div>${f.value}</td></tr>` : `<tr><th>${f.shown}</th><td>${f.html||/<[a-z]/i.test(f.value)? f.value : String(f.value).replace(/</g,'&lt;').replace(/\n/g,'<br>')}</td></tr>`).join('')}</table>`;
  } else {
    const cols = tablePrintCols(d.key).filter(c=>!hidden.includes(c.key));
    /* ردیف‌های تیک‌خورده: فقط همان‌ها پرینت / PDF می‌شوند */
    const list = d.selOnly && typeof dtSelRows==='function' && dtSelRows(d.key).length ? dtSelRows(d.key) : (DT_FILTERED_LISTS[d.key]||[]);
    const cellOf = (c,r) => { if(c.col.exportCell) return c.col.exportCell(r); const t = stripTagsForExport(c.col.cell(r)); return (t && t.trim()) ? t : (c.col.text ? String(c.col.text(r)).replace(/</g,'&lt;') : ''); };
    /* ستون عددی (پول، تعداد، تاریخ): چپ‌چین و چپ‌به‌راست، تا علامت منفی و ارقام زیر هم و سمت چپ بنشینند */
    const isNum = t => /^[\s\-−+]*[\d۰-۹٠-٩][\d۰-۹٠-٩٬,٫.\s\/:٪%]*$/.test(String(t).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim());
    const cells = list.map(r=>cols.map(c=>cellOf(c, r)));
    const numCol = cols.map((c, i)=>{ const v = cells.map(row=>String(row[i]).replace(/<[^>]*>/g, '').trim()).filter(x=>x && x!=='—'); return v.length>0 && v.every(isNum); });
    body = `<table class="pf-table"><thead><tr>${cols.map((c, i)=>`<th ${numCol[i] ? 'class="pf-n"' : ''}>${c.shown}</th>`).join('')}</tr></thead><tbody>${list.map((r, ri)=>`<tr>${cols.map((c, i)=>`<td ${numCol[i] ? 'class="pf-n"' : ''}>${dtDigits(c.col, cells[ri][i])}</td>`).join('')}</tr>`).join('')}</tbody></table>
      <div class="pf-count">${fmtNum(list.length)} ردیف</div>`;
  }
  /* رسید و حوالهٔ انبار (دستی و خودکار): جای امضا و تأیید پایین برگه */
  const sign = d.kind==='form' && ['closeInvMove', 'closeInvAutoDoc'].includes(d.key) ? `<table class="pf-sign"><tr>${['تحویل‌دهنده', 'تحویل‌گیرنده', 'انباردار', 'تأیید مدیر / مسئول'].map(t=>`<td><div>${t}</div><span>نام و امضا:</span></td>`).join('')}</tr></table>` : '';
  return `<div class="pf"><div class="pf-head"><div class="pf-title">${d.title}</div>${printHeaderOn(d.pkey) && d.mode==='pdf' ? `<div class="pf-meta">DENTIK · ${fmtDateShort(today.day, today.month, today.year)}</div>` : ''}</div>${body}${sign}</div>`;   /* مشخصات نرم‌افزار فقط وقتی سربرگ روشن است (در پرینت، سربرگ خودش جداست) */
}
const PRINT_CSS = `.pf-sign{width:100%;border-collapse:separate;border-spacing:10px 0;margin-top:46px;page-break-inside:avoid}.pf-sign td{width:25%;height:92px;border:1px solid #bdbdb8;border-radius:6px;vertical-align:top;text-align:center;padding:8px 6px;font-size:11px}.pf-sign td div{font-weight:700;margin-bottom:6px}.pf-sign td span{color:#8a8a85;font-size:10px;display:block;text-align:right;margin-top:10px}
.pf{font-family:'Vazirmatn',Tahoma,sans-serif;direction:rtl;color:#1d1c1a;font-size:12px}
.pf-head{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:1.5px solid #1d1c1a;padding-bottom:8px;margin-bottom:14px}
.pf-title{font-size:16px;font-weight:800}.pf-meta{font-size:10.5px;color:#8a8a85}
.pf-form{width:100%;border-collapse:collapse}.pf-form th{width:30%;text-align:right;vertical-align:top;font-weight:600;color:#6b6b66;font-size:11px;padding:9px 0;border-bottom:1px solid #ecece8}
.pf-form td{text-align:right;vertical-align:top;padding:9px 16px 9px 0;border-bottom:1px solid #ecece8;line-height:1.9}
.pf-table{width:100%;border-collapse:collapse;font-size:11px}.pf-table th{text-align:right;font-weight:700;color:#6b6b66;border-bottom:1.5px solid #1d1c1a;padding:6px}
.pf-table td{text-align:right;padding:6px;border-bottom:1px solid #ecece8}
.pf-form td table{width:100%;min-width:0!important;border-collapse:collapse;font-size:11px;table-layout:auto}.pf-form td table th{text-align:right;font-weight:700;color:#6b6b66;border-bottom:1.5px solid #1d1c1a;padding:5px 6px;width:auto;background:none}.pf-form td table td{padding:5px 6px;border-bottom:1px solid #ecece8;white-space:normal;word-break:break-word}.pf-form .ip-wrap{overflow:visible!important}.pf-val{white-space:normal;word-break:break-word}.pf-form td.pf-wide{padding:10px 0}.pf-sec{font-weight:700;color:#6b6b66;font-size:11px;margin-bottom:6px}.pf-form td table td:first-child,.pf-form td table th:first-child{white-space:nowrap}.pf-table th.pf-n,.pf-table td.pf-n{text-align:left;direction:ltr;white-space:nowrap}.pf-count{margin-top:8px;font-size:10.5px;color:#8a8a85}`;
function runPrint(){
  const d = state.printDlg; if(!d) return;
  const html = `<style>${PRINT_CSS}</style>${printDocHtml(d)}`;
  const wide = d.kind==='table' && tablePrintCols(d.key).filter(c=>!printHidden(d.pkey).includes(c.key)).length > 7;
  closePrintDialog();
  if(d.mode==='pdf') renderPdfFromHtml(html, `dentik-${d.title}.pdf`, wide? 'landscape' : 'portrait');
  else printHtmlInPage(html, { header:printHeaderOn(d.pkey) });
}
/* بافر مقدارهای فیلدهای اضافه: scope «xf» در fieldHtml/fieldCtx */
const XF_BUF = [];
function xfRef(formKey, rid){
  let i = XF_BUF.findIndex(b=>b && b.formKey===formKey && b.rid===rid);
  if(i<0){
    const saved = FORM_VALUES[formKey] ? (FORM_VALUES[formKey][rid]||{}) : {};
    XF_BUF.push({ formKey, rid, values: JSON.parse(JSON.stringify(saved)), checks:[], dirty:false, loaded: !!FORM_VALUES[formKey] });
    i = XF_BUF.length-1;
    if(!FORM_VALUES[formKey]) loadFormValues(formKey).then(()=>{ const b = XF_BUF[i]; if(b && !b.dirty){ b.values = JSON.parse(JSON.stringify(FORM_VALUES[formKey][rid]||{})); b.loaded = true; render(); } });
  }
  return i;
}
async function loadFormValues(formKey){
  try{ const rows = await api('form_values_list&formKey='+encodeURIComponent(formKey)); FORM_VALUES[formKey] = {}; (rows||[]).forEach(r=>{ try{ FORM_VALUES[formKey][r.record_id] = JSON.parse(r.data||'{}'); }catch(e){} }); }
  catch(e){ FORM_VALUES[formKey] = FORM_VALUES[formKey] || {}; }
}
async function commitXf(ref){
  const b = XF_BUF[ref]; if(!b) return;
  XF_BUF[ref] = null;
  if(!b.dirty) return;
  try{ await api('form_values_save', {method:'POST', body:{ formKey:b.formKey, recordId:b.rid, data:b.values }}); (FORM_VALUES[b.formKey] = FORM_VALUES[b.formKey]||{})[b.rid] = b.values; }
  catch(e){ showToast('خطا در ثبت فیلدهای اضافه'); }
}
function sfChkToggle(ref, i, on, key, n){
  const b = XF_BUF[ref]; if(!b) return;
  const d = (b.values.__chk || []).filter(x=>x!==i); if(on) d.push(i); b.values.__chk = d.sort((x,y)=>x-y); b.dirty = true;
  const el = document.getElementById('sf-chk-n-'+key); if(el) el.textContent = `${fmtNum(d.length)} از ${fmtNum(n)}`;
}
/* «انصراف»: بستن بدون ثبت تغییرات */
function stdFormCancel(key){ const r = SF_REG[key]; if(!r) return; SF_DIRTY[key] = false; window[r.onClose](); }
/* بستن: اگر فرم تغییر کرده اول ذخیره می‌شود. در همان مدت فرم «در حال ذخیره» نشان داده می‌شود و کلیک دوباره نادیده گرفته می‌شود؛
   اگر ذخیره انجام نشد (خطا یا فیلد ناقص) می‌پرسد که بدون ثبت بسته شود یا نه — فرم هیچ‌وقت بی‌جواب نمی‌ماند. */
const SF_CLOSING = {};
function sfBusy(key, on){ const el = document.querySelector(`.sf[data-sf="${key}"]`); if(el) el.classList.toggle('sf-busy', !!on); }
/* «بستن» (دکمه، Esc، Back): بدون ثبت؛ اگر تغییری هست اول تأیید می‌گیرد. ذخیره فقط با دکمهٔ ذخیره */
async function stdFormDismiss(key){
  const r = SF_REG[key]; if(!r || SF_CLOSING[key]) return false;
  const b = r.xfRef!==undefined ? XF_BUF[r.xfRef] : null;
  /* فقط وقتی بپرس که چیزی واقعاً نسبت به حالت اول فرم فرق کرده باشد (نه با یک کلیک یا باز و بسته کردن یک فهرست) */
  const sfEl = document.querySelector(`.sf[data-sf="${key}"]`);
  const changed = !(SF_BASE[key]!==undefined && sfEl && sfBaseSig(sfEl)===SF_BASE[key]);
  if((SF_DIRTY[key] && changed) || (b && b.dirty)){
    SF_CLOSING[key] = true;
    const ok = await dkConfirm('این فرم دارای اطلاعات / تغییرات جدید می‌باشد. آیا از بستن فرم بدون ذخیره اطمینان دارید؟', { yes:'بله', no:'خیر' });
    SF_CLOSING[key] = false; if(!ok) return false;
  }
  if(b){ XF_BUF[r.xfRef] = null; }
  SF_DIRTY[key] = false; window[r.onClose]();
  return true;
}
/* دکمهٔ «ثبت» سربرگ همیشه ذخیره می‌کند (حتی اگر تغییرِ فرم شناسایی نشده باشد) */
async function stdFormSaveNow(key){ SF_DIRTY[key] = true; return stdFormClose(key); }
async function stdFormClose(key){
  const r = SF_REG[key]; if(!r || SF_CLOSING[key]) return;
  const closeFn = window[r.onClose];
  const isOpen = () => !!document.querySelector(`.sf[data-sf="${key}"]`);
  SF_CLOSING[key] = true; sfBusy(key, true);
  try{
    if(r.xfRef!==undefined) await commitXf(r.xfRef);
    if(!r.auto || !SF_DIRTY[key]){ closeFn(); return; }
    let ok, err = '';
    try{ ok = await (new Function(`return (${r.onSave})`))(); }catch(e){ err = e.message || 'خطا در ثبت'; }
    if(!isOpen()){ SF_DIRTY[key] = false; return; }
    if(!err && r.stayOpen && ok===true){ SF_DIRTY[key] = false; closeFn(); return; }
    /* ذخیره فرم را نبست (خطا یا فیلد ناقص): تغییرها ثبت نشده‌اند */
    if(await dkConfirm(`${err ? err + '\n' : ''}تغییرات این فرم ثبت نشد. بدون ثبت بسته شود؟`)){ SF_DIRTY[key] = false; closeFn(); }
  } finally { SF_CLOSING[key] = false; sfBusy(key, false); }
}
/* تغییر در فرم = «کثیف»: هشدار «بدون ثبت بسته شود؟» فقط وقتی می‌آید که مقدار یک فیلد واقعاً با حالت اول فرق کرده باشد
   (نمای فیلدها هنگام اولین لمس گرفته می‌شود) یا ردیف/کلید ساختاری (افزودن و حذف ردیف، کلیدهای روشن/خاموش) عوض شده باشد. کلیک ساده کثیف نمی‌کند. */
const sfSer = sf => [...sf.querySelectorAll('.sf-body input, .sf-body textarea, .sf-body select')].filter(el=>el.type!=='file' && el.type!=='button' && el.type!=='submit' && !el.closest('[data-no-dirty]'))
  .map(el=>(el.type==='checkbox' || el.type==='radio') ? (el.checked ? '1' : '0') : el.value).join('\u0001');
/* امضای حالت فرم برای مقایسه با لحظهٔ باز شدن: مقدار فیلدها + کلیدهای روشن/خاموش + گزینهٔ انتخاب‌شدهٔ نوارها + تعداد ردیف‌ها */
const SF_BASE = {};
const sfBaseSig = sf => sfSer(sf) + '\u0002' + [...sf.querySelectorAll('.inv-tog')].map(b=>b.getAttribute('aria-checked')).join('') + '|' + [...sf.querySelectorAll('.seg2 button.on, .pp-chip.on')].map(b=>b.textContent.trim()).join(',') + '|' + sf.querySelectorAll('.sf-body tbody tr').length + '|' + [...sf.querySelectorAll('.fin-file, .srec-file, [data-sig]')].map(e=>e.textContent.trim() + (e.getAttribute('href')||'')).join(',');
const SF_STRUCT_SEL = '.inv-add, .ip-table button, .seg2 button, .inv-tog, .ip-adj *, .ts-row, .dash-switch, .pp-chip, [data-dirty]';
function stdFormMarkDirty(e){
  const sf = e.target && e.target.closest && e.target.closest('.sf-body') && e.target.closest('.sf');
  if(!sf) return;
  const key = sf.dataset.sf;
  if(e.type==='pointerdown' || e.type==='keydown' || e.type==='focusin'){ if(SF_SNAP[key]===undefined) SF_SNAP[key] = sfSer(sf); return; }
  if(SF_SNAP[key]===undefined) SF_SNAP[key] = sfSer(sf);
  if(e.type==='click'){ if(e.target.closest(SF_STRUCT_SEL)) SF_STRUCT[key] = true; else return; }
  if(SF_STRUCT[key] || sfSer(sf)!==SF_SNAP[key]) SF_DIRTY[key] = true;
}
['pointerdown','keydown','focusin','input','change','click'].forEach(t=>document.addEventListener(t, stdFormMarkDirty, true));
/* دکمهٔ ثبت سربرگ: با اولین تغییر کاربر در فرم (تایپ، انتخاب، تاریخ، کلید روشن/خاموش، افزودن/حذف ردیف، …) فعال می‌شود و تا بستن فرم فعال می‌ماند */
const SF_TOUCH = {};
function sfSyncSave(){
  const open = new Set();
  document.querySelectorAll('.sf[data-sf], .modal.tkf[data-sf]').forEach(el=>{
    const k = el.dataset.sf; open.add(k);
    const on = true; /* دکمهٔ ثبت همیشه فعال است */
    el.querySelectorAll('.sf-head .sf-saveico').forEach(x=>{ if(x.disabled === on) x.disabled = !on; });
  });
  Object.keys(SF_TOUCH).forEach(k=>{ if(!open.has(k)) delete SF_TOUCH[k]; });
}
['input','change','click'].forEach(t=>document.addEventListener(t, e=>{
  const tg = e.target; if(!tg || !tg.closest) return;
  if(tg.closest('.sf-head, .sf-histbar, .sf-protobox, .sf-foot, .tkf-hdesc')) return;
  let form = tg.closest('.sf[data-sf], .modal.tkf[data-sf]');
  if(!form){
    const pn = tg.closest('.row-menu-panel'); if(!pn) return;
    const bid = pn.getAttribute('data-btn-id') || '';
    if(/^(sf-more|sf-share|tkf-share|tkf-more)/.test(bid)) return;
    const all = document.querySelectorAll('.sf[data-sf], .modal.tkf[data-sf]'); form = all[all.length-1];
  }
  if(!form) return;
  if(e.type==='click' && !tg.closest('button, [onclick], label, select, input, textarea, .pg-select-item, td[onclick]')) return;
  if(e.type==='click' && tg.closest('.sf-close, .tkf-pic, .tkf-send')) return;
  SF_TOUCH[form.dataset.sf] = 1; setTimeout(sfSyncSave, 0);
}, true));
/* ثبت دوباره روی سیستم‌های کند: وقتی کاربر «ثبت» را زد، تا ~۳ ثانیه کلیک‌های بعدیِ همان فرم نادیده گرفته می‌شود (قبلاً چند بار ثبت می‌شد) */
const SF_LAST_SAVE = {};
document.addEventListener('click', e=>{
  const b = e.target && e.target.closest ? e.target.closest('.sf-saveico, .sf-save, .sf-foot .btn:not(.secondary)') : null; if(!b || b.disabled) return;
  const sf = b.closest('.sf[data-sf], .modal.tkf[data-sf]'); if(!sf) return; const k = sf.dataset.sf, now = Date.now();
  if(SF_LAST_SAVE[k] && now - SF_LAST_SAVE[k] < 3000){ e.stopImmediatePropagation(); e.preventDefault(); showToast('در حال ذخیره… لطفاً صبر کنید'); return; }
  SF_LAST_SAVE[k] = now; sf.classList.add('sf-busy'); setTimeout(()=>{ const el = document.querySelector(`.sf[data-sf="${k}"]`); if(el) el.classList.remove('sf-busy'); }, 3000);
}, true);
function stdFormAfterRender(){
  setTimeout(sfSyncSave, 0);
  const open = [...document.querySelectorAll('.sf[data-sf]')].map(el=>el.dataset.sf);
  const liveRefs = open.map(k=>SF_REG[k] && SF_REG[k].xfRef);
  XF_BUF.forEach((b,i)=>{ if(b && !liveRefs.includes(i)) commitXf(i); });
  open.forEach(k=>{ if(!SF_OPEN.includes(k)){ SF_DIRTY[k] = false; delete SF_SNAP[k]; delete SF_BASE[k];
    setTimeout(()=>{ const el = document.querySelector(`.sf[data-sf="${k}"]`); if(el && SF_BASE[k]===undefined) SF_BASE[k] = sfBaseSig(el); }, 600); } });
  Object.keys(SF_BASE).forEach(k=>{ if(!open.includes(k)) delete SF_BASE[k]; });
  SF_OPEN = open;
}
/* Enter در فیلدهای تک‌خطیِ فرمی که «ثبت و ادامه» دارد = ثبت و ادامه */
document.addEventListener('keydown', e=>{
  if(e.key!=='Enter' || e.defaultPrevented || e.isComposing) return;
  const t = e.target, sf = t && t.tagName==='INPUT' && t.type!=='checkbox' && t.type!=='radio' && t.closest && t.closest('.sf[data-sf]');
  const r = sf && SF_REG[sf.dataset.sf]; if(!r || !r.onSaveStay) return;
  e.preventDefault(); (new Function(r.onSaveStay))();
});
document.addEventListener('keydown', e=>{
  if(e.key!=='Escape' || e.defaultPrevented) return;
  const all = document.querySelectorAll('.sf[data-sf]'); if(!all.length) return;
  if(document.querySelector('.row-menu-panel')) return;
  e.preventDefault(); stdFormDismiss(all[all.length-1].dataset.sf);
});
function closeFormChecklist(){ state.formChecklistKey = null; render(); }
function formChecklistModalHtml(){
  const key = state.formChecklistKey; if(!key) return '';
  const c = formChecklists(key)[0], f = formByKey(key);
  if(!c){ state.formChecklistKey = null; return ''; }
  return stdFormHtml({ entity:'چک‌لیست', isEdit:true, name: f? f.label : c.title, width:480, z:1200, readOnly:true, onClose:'closeFormChecklist', body:`
    <div class="tf-note" style="margin-top:0">${c.title}</div>
    <div class="sf-list">${c.items.map(it=>`<div class="sf-list-row" style="cursor:default;font-weight:500">☐ ${it.text}</div>`).join('') || '<div style="color:var(--ink-faint);font-size:13px">موردی ندارد</div>'}</div>` });
}
function formGuideModalHtml(){
  if(!state.formGuideKey) return '';
  const list = formProtocols(state.formGuideKey);
  const f = formByKey(state.formGuideKey);
  return stdFormHtml({ entity:'پروتکل', isEdit:true, name:f? f.label : '', width:640, z:1200, readOnly:true, onClose:'closeFormGuide',
    tools: typeof formCanDesign==='function' && formCanDesign() ? `<button type="button" class="sf-ico" title="ویرایش پروتکل" onclick="closeFormGuide();openProtocolFor({type:'form', key:'${state.formGuideKey}'})">${ICO.edit}</button>` : '', body:`
      
      <div style="max-height:58vh;overflow-y:auto">${list.map((p,i)=>`<div style="${i>0?'border-top:1px solid var(--border);padding-top:14px;':''}margin-bottom:14px">
        ${list.length>1? `<div style="font-weight:800;font-size:13.5px;margin-bottom:8px">${p.title}</div>` : ''}
        ${(()=>{ const un = typeof protoFormUnread==='function' && protoFormUnread(state.formGuideKey).includes(p.id); return `<div class="${un ? 'proto-upd' : ''}">${un ? `<div class="proto-upd-h"><span>پروتکل آپدیت شده</span><button type="button" class="proto-seen" onclick="protoSeen('${p.id}')">مشاهده شد</button></div>` : ''}<div class="tk-proto">${p.body? protocolHtml(un ? protoHighlight(p.body, p.prevBody) : p.body) : '<span style="color:var(--ink-faint)">متنی ثبت نشده</span>'}</div></div>`; })()}
      </div>`).join('') || '<div style="color:var(--ink-faint);font-size:13px">پروتکلی به این فرم وصل نیست</div>'}</div>` });
}
async function saveProtocolApi(body){ return api('protocols_save', {method:'POST', body}); }
async function deleteProtocolApi(id){ return api('protocols_delete', {method:'POST', body:{id}}); }
/* اگر پروتکل از قبل به یک رکورد بانک لینک باشد، همان رکورد را با عنوان و متن جدید به‌روزرسانی می‌کند (تغییر نام هم مجاز است)؛
   اگر لینک نباشد و متنی نوشته شده باشد، رکورد جدیدی با همین عنوان در بانک ساخته و لینک می‌شود. */
async function resolveProtocolSave(protocolId, title, text){
  text = text||'';
  if(protocolId){
    const existing = protocolById(protocolId);
    if(!existing || text!==existing.body || title!==existing.title) await saveProtocolApi({ id:protocolId, title, body:text });
    return { protocolId, protocol:'' };
  }
  if(text.trim()){
    const res = await saveProtocolApi({ title, body:text });
    return { protocolId:String(res.id), protocol:'' };
  }
  return { protocolId:'', protocol:'' };
}
async function loadActivityLogs(filters){
  try{
    const q = new URLSearchParams(filters||{}).toString();
    const rows = await api('activity_logs_list' + (q? '&'+q : ''));
    return rows.map(l=>({_v: l._v===undefined ? 1 : +l._v, id:l.id, activityId:l.activity_id, date:l.log_date, userId:String(l.user_id), note:l.note||'', result:l.result||''}));
  }catch(e){ showToast('خطا در دریافت گزارش‌ها'); return []; }
}
async function logActivityApi(body){ return api('activity_logs_save', {method:'POST', body}); }
async function deleteActivityLogApi(id, title){ return api('activity_logs_delete', {method:'POST', body:{id, title:title||''}}); }
function activityLogDisplayTitle(log){
  const a = ACTIVITIES.find(x=>x.id===log.activityId);
  let data = {}; try{ data = runNormalizeSteps(JSON.parse(log.result||'{}')); }catch(e){}
  const own = Array.isArray(data) ? '' : (data.title||'');
  return own ? `${(a||{}).title||''} — ${own}` : ((a||{}).title||'');
}
async function loadAds(){
  try{
    const rows = await api('ads_list');
    ADS = rows.map(a=>({ id:a.id, year:a.year, month:a.month, day:a.day, channel:a.channel, cost:+a.cost||0, type:a.type||'', output:+a.output||0, note:a.note||'' }));
  }catch(e){ showToast('خطا در دریافت تبلیغات'); }
}
async function saveAdApi(body){ return api('ads_save', {method:'POST', body}); }
async function deleteAdApi(id){ return api('ads_delete', {method:'POST', body:{id}}); }
async function loadMktChannels(){
  try{
    const rows = await api('mkt_channels_list');
    MKT_CHANNELS = rows.map(c=>({ id:c.id, name:c.name, isAcquisition: c.is_acquisition===undefined? true : !!Number(c.is_acquisition), sortOrder:+c.sort_order||0 }));
  }catch(e){ showToast('خطا در دریافت کانال‌های بازاریابی'); }
}
async function saveMktChannelApi(body){ return api('mkt_channels_save', {method:'POST', body}); }
async function deleteMktChannelApi(id){ return api('mkt_channels_delete', {method:'POST', body:{id}}); }
async function loadChannelStats(){
  try{
    const rows = await api('channel_stats_list');
    CHANNEL_STATS = rows.map(s=>({ id:s.id, channelId:String(s.channel_id), year:s.year, month:s.month, visitors:+s.visitors||0, leads:+s.leads||0 }));
  }catch(e){ showToast('خطا در دریافت آمار کانال‌ها'); }
}
async function saveChannelStatApi(body){ return api('channel_stats_save', {method:'POST', body}); }
async function loadCustomers(){
  try{
    /* خریدهای هر مشتری = فاکتورهای فروش او (purchasesFromSales)؛ جدول قدیمی customer_purchases فقط رونوشت پشتیبان است و خوانده نمی‌شود */
    const [list] = await Promise.all([custSync(), SALES_LOADED ? null : loadSales()]);
    /* شخصی که در شخص دیگری ادغام شده (تکراری؛ 0021) در فهرست‌ها نمی‌آید — سندهایش به همان شخص منتقل شده‌اند */
    CUSTOMERS = list;
    PURCHASES = purchasesFromSales();
  }catch(e){ showToast('خطا در دریافت مشتریان'); }
}
/* همگام‌سازی تدریجی اشخاص (0049): فهرست ~۲۸ هزار نفری (۱۰ مگابایت) یک بار می‌آید و در IndexedDB همین مرورگر می‌ماند؛
   دفعه‌های بعد فقط ردیف‌های تغییرکرده از آخرین بار گرفته می‌شوند. تعداد و جمع شناسه‌ها با سرور مقایسه می‌شود تا حذف‌شده‌ها جا نمانند. */
const CUST_IDB = 'dentik-cache';
function custIdb(){
  return new Promise((res, rej)=>{ if(!window.indexedDB) return rej(new Error('no idb'));
    const r = indexedDB.open(CUST_IDB, 1); r.onupgradeneeded = ()=>r.result.createObjectStore('kv'); r.onsuccess = ()=>res(r.result); r.onerror = ()=>rej(r.error); });
}
async function custCacheGet(){
  try{ const db = await custIdb(); return await new Promise(res=>{ const q = db.transaction('kv').objectStore('kv').get('customers'); q.onsuccess = ()=>{ res(q.result || null); db.close(); }; q.onerror = ()=>{ res(null); db.close(); }; }); }
  catch(e){ return null; }
}
/* نوشتن نسخهٔ محلی (کلون ساختاریِ ده‌ها هزار شخص) روی رشتهٔ اصلی انجام می‌شود؛ به زمان بیکاریِ مرورگر سپرده می‌شود تا صفحه را قفل نکند */
function custCachePut(v){ const run = ()=>custCachePutNow(v); if(window.requestIdleCallback) requestIdleCallback(run, { timeout:8000 }); else setTimeout(run, 1500); }
async function custCachePutNow(v){
  try{ const db = await custIdb(); const tx = db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, 'customers'); tx.oncomplete = ()=>db.close(); tx.onerror = ()=>db.close(); }catch(e){}
}
/* هنگام خروج نسخهٔ محلی پاک می‌شود (رایانهٔ مشترک) */
function custCacheClear(){ try{ if(window.indexedDB) indexedDB.deleteDatabase(CUST_IDB); }catch(e){} }
async function custSync(){
  const uid = state.authUser && state.authUser.id;
  const c = await custCacheGet(), ok = c && c.uid===uid && Array.isArray(c.list);
  const d = await api('customers_list&sync=1' + (ok ? '&since=' + encodeURIComponent(c.cursor) + '&sig=' + c.sig : ''));
  if(Array.isArray(d)) return d.filter(r=>!r.merged_into).map(mapCustomerRow);   /* 0049 هنوز اجرا نشده */
  let list;
  if(d.full || !ok) list = d.rows.map(mapCustomerRow);
  else{
    const byId = new Map(c.list.map(x=>[x.id, x]));
    d.rows.forEach(r=>{ if(r.merged_into) byId.delete(+r.id); else byId.set(+r.id, mapCustomerRow(r)); });
    list = [...byId.values()].sort((a, b)=>b.id - a.id);
    let sum = 0; list.forEach(x=>{ sum += x.id; });
    if(list.length!==d.count || String(sum)!==String(d.idsum)){
      const f = await api('customers_list&sync=1');
      if(Array.isArray(f)) return f.map(mapCustomerRow);
      list = f.rows.map(mapCustomerRow); d.cursor = f.cursor; d.sig = f.sig;
    }
  }
  if(d.full || !ok || d.rows.length || c.cursor!==d.cursor) custCachePut({ uid, sig:d.sig, cursor:d.cursor, list });
  return list;
}
function mapCustomerRow(c){ return {
  _v: c._v===undefined ? 1 : +c._v, id:+c.id, name:c.name, phone:c.phone||'', city:c.city||'', address:c.address||'',
  birthYear:c.birth_year||'', birthMonth:c.birth_month||'', birthDay:c.birth_day||'',
  channelId: c.channel_id? String(c.channel_id) : '',
  acqYear:c.acq_year||'', acqMonth:c.acq_month||'', acqDay:c.acq_day||'',
  ownerId: c.owner_user_id? String(c.owner_user_id) : '',
  occupation:c.occupation||'', nationalId:c.national_id||'', note:c.note||'',
  personType: c.person_type||'', personRoles: c.person_roles||'', referrerId: c.referrer_id? +c.referrer_id : null, company:c.company||'',
}; }
/* بعد از ثبت یا ویرایش یک شخص فقط همان شخص از سرور خوانده و در فهرست جایگزین می‌شود (فهرست کامل اشخاص ~۱ مگابایت است) */
async function refreshCustomer(id){
  id = +id; if(!id) return;
  try{
    const rows = await api('customers_get&id=' + id), r = rows && rows[0];
    const i = CUSTOMERS.findIndex(x=>x.id===id);
    if(!r || r.merged_into){ if(i>=0) CUSTOMERS.splice(i, 1); }
    else if(i>=0) CUSTOMERS[i] = mapCustomerRow(r); else CUSTOMERS.unshift(mapCustomerRow(r));
    CUSTOMERS = CUSTOMERS.slice();
    if(typeof loaderFresh==='function') loaderFresh('loadCustomers');
  }catch(e){ await loadCustomers(); }
}
async function saveCustomerApi(body){ return api('customers_save', {method:'POST', body}); }
async function deleteCustomerApi(id){ return api('customers_delete', {method:'POST', body:{id}}); }
let PRODUCTS = [];
async function loadProducts(){
  try{ PRODUCTS = (await api('products_list')).map(p=>({ id:p.id, category:p.category, code:p.code||'', name:p.name, price:+p.price||0, priceUsd: p.price_usd!==null&&p.price_usd!==undefined? +p.price_usd : null, unit:p.unit||'', buyPrice:+p.buy_price||0, buyPriceUsd: p.buy_price_usd!==null&&p.buy_price_usd!==undefined? +p.buy_price_usd : null, isStock: p.is_stock===undefined || p.is_stock===null ? true : +p.is_stock===1, isSerial: +p.is_serial===1, active: p.active===undefined || p.active===null ? true : +p.active===1,
    warehouseIds: String(p.warehouse_ids||'').split(',').map(Number).filter(Boolean),
    minStock: p.min_stock===null || p.min_stock===undefined ? null : +p.min_stock, leadDays: p.lead_days===null || p.lead_days===undefined ? null : +p.lead_days,
    minOrder: p.min_order===null || p.min_order===undefined ? null : +p.min_order, supplierId: p.supplier_id ? +p.supplier_id : 0 })); }
  catch(e){ showToast('خطا در دریافت محصولات'); }
}
let PRICE_SETTINGS = {};
async function loadPriceSettings(){
  try{ const r = await api('price_settings_get'); PRICE_SETTINGS = { lastRate: r.last_rate!==null&&r.last_rate!==undefined? +r.last_rate : null, updatedYear:r.updated_year||'', updatedMonth:r.updated_month||'', updatedDay:r.updated_day||'' }; }
  catch(e){ showToast('خطا در دریافت تنظیمات قیمت'); }
}
let PRODUCT_CATEGORIES = [];
/* دسته‌های هر نوع محصول: کالا (stock) و خدمات (service) جدا؛ «both» در هر دو دیده می‌شود */
const catsOfKind = k => PRODUCT_CATEGORIES.filter(c=>c.kind==='both' || c.kind===k);
async function loadProductCategories(){
  try{ PRODUCT_CATEGORIES = (await api('product_categories_list')).map(c=>({ id:c.id, name:c.name, code:c.code||'', kind:c.kind||'both' })); }
  catch(e){ showToast('خطا در دریافت دسته‌بندی‌ها'); }
}
async function saveProductCategoryApi(body){ return api('product_categories_save', {method:'POST', body}); }
async function deleteProductCategoryApi(id){ return api('product_categories_delete', {method:'POST', body:{id}}); }
async function saveProductApi(body){ return api('products_save', {method:'POST', body}); }
async function deleteProductApi(id){ return api('products_delete', {method:'POST', body:{id}}); }
let SALES = [];
let SALE_ITEMS = [];
/* پیش‌فاکتورها و همهٔ ردیف‌ها (با ردیف پیش‌فاکتورها) — فقط برای فرم و فهرست فروش؛ محاسبه‌ها SALES و SALE_ITEMS را می‌خوانند */
let PROFORMAS = [], SALE_ITEMS_ALL = [];
const SALE_DOC_LABEL = { invoice:'فاکتور', proforma:'پیش‌فاکتور', return:'برگشت از فروش' };
/* نمایهٔ فاکتورها و ردیف‌هایشان: پیدا کردن فاکتور و ردیف‌های یک فاکتور قبلاً هر بار کل فهرست را می‌گشت (با هزاران فاکتور،
   میلیون‌ها مقایسه در هر رندر). نمایه با تغییر فهرست‌ها (آرایهٔ تازه یا طول تازه) یا هر ذخیره (LOADER_EPOCH) دوباره ساخته می‌شود. */
let SALE_IDX = null;
function saleIdx(){
  const X = SALE_IDX;
  if(X && X.s===SALES && X.p===PROFORMAS && X.i===SALE_ITEMS_ALL && X.ns===SALES.length && X.np===PROFORMAS.length && X.ni===SALE_ITEMS_ALL.length && X.e===LOADER_EPOCH) return X;
  const byId = new Map(), items = new Map();
  PROFORMAS.forEach(s=>byId.set(+s.id, s)); SALES.forEach(s=>byId.set(+s.id, s));
  SALE_ITEMS_ALL.forEach(i=>{ const k = +i.saleId; let L = items.get(k); if(!L) items.set(k, L = []); L.push(i); });
  return SALE_IDX = { s:SALES, p:PROFORMAS, i:SALE_ITEMS_ALL, ns:SALES.length, np:PROFORMAS.length, ni:SALE_ITEMS_ALL.length, e:LOADER_EPOCH, byId, items, totals:new Map() };
}
const saleById = id => saleIdx().byId.get(+id) || null;
let SALES_LOADED = false;
/* هر فاکتور فروش یک «خرید» مشتری: مبلغ پس از تخفیف و مالیات (saleTotal)، نام کالاها */
function purchasesFromSales(){
  return SALES.map(s=>({ ref:saleRefOf(s), id:s.id, saleId:s.id, customerId:s.customerId, amount:saleTotal(s.id), product:saleItemsFor(s.id).map(i=>i.productName).join('، '), year:s.year, month:s.month, day:s.day }));
}
async function loadSales(){
  try{
    const [salesRows, itemRows] = await Promise.all([api('sales_list'), api('sale_items_list')]);
    const all = salesRows.map(s=>({ _v: s._v===undefined ? 1 : +s._v, docType: ['proforma','return'].includes(s.doc_type) ? s.doc_type : 'invoice', refId: s.ref_id ? +s.ref_id : 0, approval:s.approval||'approved', refUnit: s.ref_unit||'', warranty:+s.warranty===1, warrantyPerson: s.warranty_person ? +s.warranty_person : 0, id:+s.id, customerId:+s.customer_id, customerName:s.customer_name||'', ownerId: s.owner_user_id? String(s.owner_user_id) : '', ownerName:s.owner_name||'', year:s.year, month:s.month, day:s.day, productReason:s.product_reason||'', whyUsReason:s.why_us_reason||'', discountMode:s.discount_mode||'', taxMode:s.tax_mode||'', note:s.note||'', invoiceNo: +s.invoice_no||0, warehouseId: s.warehouse_id ? +s.warehouse_id : 0,
      legacy: +s.legacy===1, isService: s.is_service===null||s.is_service===undefined ? null : +s.is_service===1, lockedAt: s.locked_at||'', acctOk: s.acct_ok_at||'', lockedBy: s.locked_by ? String(s.locked_by) : '', createdBy: s.created_by ? String(s.created_by) : '', createdAt: s.created_at || '', legacyRef: s.legacy_ref||'', legacyPaid: s.legacy_paid===null||s.legacy_paid===undefined ? null : +s.legacy_paid, printMeta: s.print_meta||'', stockMove: s.stock_move===undefined||s.stock_move===null ? true : +s.stock_move===1 }));
    /* پیش‌فاکتورها جدا نگه داشته می‌شوند تا هیچ محاسبه‌ای (انبار، حساب‌ها، گزارش‌ها) آن‌ها را نبیند؛ برگشت‌ها تعداد منفی دارند و در SALES می‌مانند */
    SALES = all.filter(s=>s.docType!=='proforma'); PROFORMAS = all.filter(s=>s.docType==='proforma');
    const pf = new Set(PROFORMAS.map(s=>s.id));
    SALE_ITEMS_ALL = itemRows.map(i=>({ id:+i.id, whId: i.warehouse_id ? +i.warehouse_id : 0, saleId:+i.sale_id, productId:i.product_id, productName:i.product_name, serial:i.serial||'', price:+i.price||0, qty:+i.qty||1, discount:+i.discount||0, tax:+i.tax||0, warrantyId: i.warranty_id ? +i.warranty_id : 0, warrantyCover: +i.warranty_cover===1 }));
    SALE_ITEMS = SALE_ITEMS_ALL.filter(i=>!pf.has(i.saleId));
    SALES_LOADED = true;
    PURCHASES = purchasesFromSales();
  }catch(e){ showToast('خطا در دریافت فروش‌ها'); }
}
async function saveSaleApi(body){ return api('sales_save', {method:'POST', body}); }
async function deleteSaleApi(id){ return api('sales_delete', {method:'POST', body:{id}}); }
async function deleteSale(id){
  if(!await dkConfirm('این فروش حذف شود؟')) return;
  try{ await deleteSaleApi(id); await loadSales(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* نوع فاکتور: فروش کالا، خدمات (همهٔ ردیف‌ها خدمت) یا گارانتی (هزینهٔ گارانتی شرکت؛ بدهی طرف حساب نیست) */
const SALE_KIND_LABEL = { goods:'کالا', service:'خدمات', warranty:'گارانتی' };
/* «مرجع» فاکتور = واحدی که فاکتور از آنجا آمده (جای «نوع فروش» قبلی): واحد فروش، واحد خدمات، واحد آموزش. فاکتور قدیمی بدون مقدار ذخیره‌شده از همان قاعدهٔ قبلی (کالا/خدمات) حساب می‌شود */
/* فیلتر «مرجع» گزارش‌های فروش، خدمات، بازاریابی، قیف فروش و تحلیل مشتری: فقط در همان رندرِ گزارش روشن است (RPT_REF) تا صفحه‌های دیگر (پروفایل مشتری، داشبورد) تغییر نکنند */
let RPT_REF = '';
const rptRefOk = s => !RPT_REF || saleRefOf(s)===RPT_REF;
const RPT_REF_GROUPS = ['sales','services','mkt','crm','person'];
const SALE_REF_LABEL = { sales:'واحد فروش', service:'واحد خدمات', training:'واحد آموزش' };
const saleRefOf = s => (s && SALE_REF_LABEL[s.refUnit]) ? s.refUnit : (typeof saleIsService==='function' && (s && (s.warranty || saleIsService(s))) ? 'service' : 'sales');
const saleKindOf = s => s.warranty ? 'warranty' : (typeof saleIsService==='function' && saleIsService(s) ? 'service' : 'goods');
function salePayState(s){ if(s.warranty) return 'warranty'; const t = saleTotal(s.id), p = finSalePaid(s.id); return p >= t ? 'paid' : p > 0 ? 'part' : 'due'; }
/* فهرست فاکتورهای فروش یا پیش‌فاکتورها (تب‌های «فاکتور»)؛ برگشت‌ها در تب «بازگشت» */
/* ستون‌های مبلغی فاکتور: مبلغ قبل از تخفیف و مالیات، تخفیف، مالیات، خالص (برای جدول فروش؛ یک بار برای هر فاکتور حساب می‌شود) */
let SALE_SUM_MEMO = { sig:null, by:{} };
function saleSumsOf(s){
  const sig = SALES.length + ':' + SALE_ITEMS.length + ':' + PROFORMAS.length + ':' + (typeof LOADER_EPOCH!=='undefined' ? LOADER_EPOCH : 0);
  if(SALE_SUM_MEMO.sig!==sig) SALE_SUM_MEMO = { sig, by:{} };
  return SALE_SUM_MEMO.by[s.id] || (SALE_SUM_MEMO.by[s.id] = saleSums(saleItemsFor(s.id), saleCfgOf(s)));
}
function saleMoneyCols(){
  const m = (id, label, f, hid) => ({ id, label, width:100, range:'num', defaultHidden:!!hid, sort:f, text:s=>String(f(s)), cell:s=>{ const v = f(s); return v ? `<span class="num">${fmtMoney(v)}</span>` : '<span class="fin-dim">—</span>'; },
    total:l=>`<span class="num">${fmtMoney(l.reduce((t, s)=>t + (s.docType==='proforma' ? 0 : f(s)), 0))}</span>` });
  return [ m('gross', 'مبلغ قبل از تخفیف', s=>Math.round(saleSumsOf(s).gross||0)), m('disc', 'تخفیف', s=>Math.round(saleSumsOf(s).disc||0)), m('tax', 'مالیات', s=>Math.round(saleSumsOf(s).tax||0)),
    m('net', 'خالص (پس از تخفیف)', s=>Math.round((saleSumsOf(s).gross||0) - (saleSumsOf(s).disc||0)), true) ];
}
const docUserName = id => id ? ((APP_USERS.find(u=>String(u.id)===String(id))||{}).fullName || '') : '';
function pageSales(docType){
  docType = ['proforma','service'].includes(docType) ? docType : 'invoice';
  const key = docType==='proforma' ? 'sales_proforma' : docType==='service' ? 'sales_service' : 'sales';
  if(!state.salesRangeMode){
    state.salesRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.salesDateFrom = {year:fiscalYear(), month:MONTHS[0], day:'۱'};
    state.salesDateTo = {year:fiscalYear(), month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  /* پیش‌فاکتورها هم در همین فهرست‌اند با وضعیت «پیش‌فاکتور» (در جمع مبلغ حساب نمی‌شوند) */
  /* برگشت‌های از فروش هم در فهرست‌اند (مبلغشان منفی است و از جمع کم می‌شود) */
  /* تب «فاکتور فروش» همهٔ فاکتورها را دارد (کالا، خدمات، گارانتی) و ستون و فیلتر «نوع فاکتور» آن‌ها را جدا می‌کند؛ تب «فاکتور خدمات» فقط خدمات */
  /* فقط اسناد در دامنهٔ مشاهدهٔ کاربر (خودش، تیم یا همه) */
  const list = (docType==='proforma' ? PROFORMAS : docType==='service' ? SALES.filter(s=>saleIsService(s)) : SALES.filter(s=>s.docType==='invoice' || s.docType==='return')).filter(s=>inScope(s) && seeAny(saleEntity(s))).filter(s=>{
    if(state.salesDateFrom && compareYMD(s.year,s.month,s.day, state.salesDateFrom.year,state.salesDateFrom.month,state.salesDateFrom.day) < 0) return false;
    if(state.salesDateTo && compareYMD(s.year,s.month,s.day, state.salesDateTo.year,state.salesDateTo.month,state.salesDateTo.day) > 0) return false;
    return true;
  });
  const cacheSig = dtSig(key, [docType, objSig(SALES), objSig(PROFORMAS), objSig(SALE_ITEMS_ALL), objSig(PRODUCTS), objSig(CUSTOMERS), objSig(APP_USERS), objSig(ACTIVITY_LOGS), objSig(FIN.txns), objSig(FIN.journals), objSig(INV.purchases), objSig(INV.items),
    canFin() && FIN.loaded, state.authUser && state.authUser.id, JSON.stringify(state.salesDateFrom || null), JSON.stringify(state.salesDateTo || null)].join('|'));
  const prodStr = s => saleItemsFor(s.id).map(i=>i.productName).join('، ');
  const svBySale = seeAny('survey') ? surveyBySale() : {};
  const cols = [
    { id:'no', label:'شماره', width:70, sort:s=>+saleNo(s), filter:true, text:s=>String(saleNo(s)), cell:s=>`<span class="num">${s.docType==='proforma' ? '—' : faDigits(saleNo(s))}</span>${s.lockedAt ? `<span class="dt-lock" title="تأیید و قفل‌شده">${DOC_ICO.lock}</span>` : ''}` },
    { id:'date', label:'تاریخ', width:110, range:'date', sort:s=>finKey(s.year,s.month,s.day), text:s=>fmtDateShort(s.day,s.month,s.year), cell:s=>fmtDateShort(s.day,s.month,s.year) },
    { id:'kind', label:'مرجع', width:100, filter:'select', options:[['all','همه'],['sales','واحد فروش'],['service','واحد خدمات'],['training','واحد آموزش']], match:(s,v)=>saleRefOf(s)===v, sort:s=>saleRefOf(s), text:s=>SALE_REF_LABEL[saleRefOf(s)], cell:s=>SALE_REF_LABEL[saleRefOf(s)] },
    { id:'customer', label:'مشتری', width:150, sort:s=>s.customerName, filter:true, strong:true, text:s=>s.customerName||'', cell:s=>customerLinkHtml(s.customerId, s.customerName) },
    { id:'owner', label:'کارشناس', width:120, sort:s=>s.ownerName, filter:true, text:s=>s.ownerName||'', cell:s=>s.ownerName||'—' },
    { id:'wh', label:'انبار', filter:true, text:s=>saleKindOf(s)==='goods' ? whName(s.warehouseId) : '', cell:s=>saleKindOf(s)==='goods' ? whName(s.warehouseId) : '—' },
    { id:'products', label:'اقلام', sort:s=>saleItemsFor(s.id).length, text:s=>saleItemsFor(s.id).length, cell:s=>`<span class="num">${fmtNum(saleItemsFor(s.id).length)}</span>` },
    { id:'names', label:'محصولات', align:'right', filter:true, text:prodStr, cell:s=>prodStr(s)||'—' },
    ...saleMoneyCols(),
    { id:'total', label:'مبلغ (تومان)', width:110, range:'num', sort:s=>saleTotal(s.id), text:s=>String(saleTotal(s.id)), cell:s=>s.warranty ? `<span class="num fin-dim" title="هزینهٔ گارانتی (بدهی مشتری نیست)">${fmtMoney(saleWarrantyCost(s).total)}</span>` : `<span class="num">${fmtMoney(saleTotal(s.id))}</span>`, total:l=>`<span class="num">${fmtMoney(l.reduce((t,a)=>t+(a.docType==='proforma' ? 0 : saleTotal(a.id)),0))}</span>` },
    /* وضعیت دریافت (فقط برای کسی که مالی را می‌بیند) */
    ...(canFin() && FIN.loaded ? [{ id:'pay', label:'وضعیت', width:120, filter:'select', options:[['all','همه'],['proforma','پیش‌فاکتور'],['return','برگشت از فروش'],['debtor','بدهکار'],['credit','بستانکار'],['settled','تسویه'],['warranty','گارانتی']],
      match:(s,v)=> v==='proforma' || v==='return' ? s.docType===v : s.docType==='invoice' && saleFinState(s)===v, sort:s=>s.docType==='proforma' ? -1 : finSalePaid(s.id)/Math.max(1, saleTotal(s.id)),
      text:s=>s.docType==='proforma' ? 'پیش‌فاکتور' : s.docType==='return' ? 'برگشت از فروش' : ({settled:'تسویه',credit:'بستانکار',debtor:'بدهکار',warranty:'گارانتی'})[saleFinState(s)],
      cell:s=>{ if(s.docType==='proforma') return stPill('پیش‌فاکتور','b'); if(s.docType==='return') return stPill('برگشت از فروش','r'); if(s.docType!=='invoice') return '<span class="fin-dim">—</span>'; const st = saleFinState(s); if(st==='warranty') return stPill('هزینهٔ گارانتی','b'); return st==='settled' ? stPill('تسویه','g') : st==='credit' ? stPill('بستانکار','b') : stPill('بدهکار','r'); } }]
      : [{ id:'doc', label:'وضعیت', width:110, filter:'select', options:[['all','همه'],['invoice','فاکتور'],['proforma','پیش‌فاکتور'],['return','برگشت از فروش']], match:(s,v)=>s.docType===v, sort:s=>s.docType, text:s=>s.docType==='proforma' ? 'پیش‌فاکتور' : s.docType==='return' ? 'برگشت از فروش' : 'فاکتور', cell:s=>s.docType==='proforma' ? stPill('پیش‌فاکتور','b') : s.docType==='return' ? stPill('برگشت از فروش','r') : stPill('فاکتور','n') }]),
    docApprovalCol('sale'),
    { id:'note', label:'شرح', align:'right', defaultHidden:true, ellipsis:true, text:s=>s.note||'', cell:s=>s.note||'—' },
    { id:'createdBy', label:'ثبت‌کننده', defaultHidden:true, filter:true, text:s=>docUserName(s.createdBy), cell:s=>docUserName(s.createdBy)||'—' },
    { id:'productReason', label:'دلیل انتخاب محصول', align:'right', filter:true, ellipsis:true, text:s=>s.productReason||'', cell:s=>s.productReason||'—' },
    { id:'whyUsReason', label:'دلیل انتخاب ما', align:'right', filter:true, ellipsis:true, text:s=>s.whyUsReason||'', cell:s=>s.whyUsReason||'—' },
    ...(seeAny('survey') && surveyProc() ? [{ id:'survey', label:'نظرسنجی', width:110, filter:'select', options:[['all','همه'],['done','انجام‌شده'],['none','نظرسنجی‌نشده']], match:(s,v)=> v==='done' ? !!svBySale[s.id] : !svBySale[s.id],
      sort:s=>svBySale[s.id] ? (svBySale[s.id].score||0) : -1, text:s=>svBySale[s.id] ? (svBySale[s.id].score===null ? 'انجام‌شده' : svBySale[s.id].score) : 'نظرسنجی‌نشده',
      cell:s=>{ const r = svBySale[s.id]; return r ? `<a class="cust-link" onclick="event.stopPropagation();openActivityRunLog(${r.log.id})">${r.score===null ? 'انجام‌شده' : faDigits(r.score)+' از ۵'}</a>` : '<span class="fin-dim">نظرسنجی‌نشده</span>'; } }] : []),
  ];
  return pageShell({ title: docType==='proforma' ? 'پیش‌فاکتور' : docType==='service' ? 'فاکتور خدمات' : 'فاکتور فروش', tools:`
      ${dateFilterDropdownHtml('sales')}

      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadSalesSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('sales','گزارش فروش')">${ICO.pdf}</button>
      ${dtSearchBoxHtml('sales', cols)}
      <button class="btn" onclick="${docType==='proforma' ? `openSaleModal(null,null,false,{docType:'proforma'})` : docType==='service' ? `openSaleModal(null,null,false,{service:true})` : 'openSaleModal()'}">+ افزودن</button>
    `, body:`
  ${dentikTable(key, {
    bulkDelete:{ action:'sales_delete', body:s=>({id:s.id}), can:()=>perm((docType==='proforma' ? 'proforma' : docType==='service' ? 'serviceInvoice' : 'saleInvoice')+'.delete'), after:()=>loadSales() },
    cols, list, cacheSig, totals:true, emptyText: docType==='proforma' ? 'پیش‌فاکتوری ثبت نشده' : docType==='service' ? 'هنوز فاکتور خدماتی ثبت نشده' : 'هنوز فروشی ثبت نشده',
    rowClick: s=>`openSaleDetailModal(${s.id})`, lockType: docType==='proforma' ? null : 'sale',
  })}
  ` });
}
const PRODUCTS_HEADER = ['دسته‌بندی','کد','عنوان','قیمت'];
function downloadProductsSheet(key){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const list = DT_FILTERED_LISTS[key||'products'] || PRODUCTS;
  const rows = list.map(p=>[p.category||'', p.code||'', p.name, p.price]);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([PRODUCTS_HEADER, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'محصولات');
  XLSX.writeFile(wb, `dentik-محصولات.xlsx`);
}
function downloadProductsTemplate(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([PRODUCTS_HEADER]);
  XLSX.utils.book_append_sheet(wb, ws, 'محصولات');
  XLSX.writeFile(wb, `dentik-قالب-محصولات.xlsx`);
}
function dtVisibleCols(key){
  const cols = DT_COLS[key]||[];
  const prefs = dtPrefs(key, cols);
  return prefs.order.filter(id=>!prefs.hidden.includes(id)).map(id=>cols.find(c=>c.id===id)).filter(Boolean);
}
function stripTagsForExport(html){
  const d = document.createElement('div');
  d.innerHTML = String(html==null?'':html);
  return (d.textContent||d.innerText||'').replace(/\s+/g,' ').trim();
}
/* جدول HTML کامل از رکوردهای فیلترشده/مرتب‌شدهٔ فعلی (همان چیزی که کاربر می‌بیند)، نه کل دیتای خام و نه فقط صفحهٔ جاری */
function dtBuildFullTableHtml(key){
  if(!DT_COLS[key]){
    // no dentikTable() registration for this page (e.g. a hand-built grid) — clone what's on screen instead
    const src = document.getElementById('dt-src-'+key);
    if(!src) return '';
    const clone = src.cloneNode(true);
    clone.querySelectorAll('.dt-actions, .dt-colbtn').forEach(el=>el.remove());
    clone.querySelectorAll('input, textarea').forEach(el=>{ const span=document.createElement('span'); span.textContent = el.value; el.replaceWith(span); });
    clone.querySelectorAll('select').forEach(el=>{ const span=document.createElement('span'); span.textContent = el.options[el.selectedIndex] ? el.options[el.selectedIndex].text : ''; el.replaceWith(span); });
    return clone.innerHTML;
  }
  const vis = dtVisibleCols(key);
  const list = DT_FILTERED_LISTS[key]||[];
  const align = c => c.align==='right' ? 'dt-right' : '';
  /* ستون عددی: چپ‌چین و چپ‌به‌راست (علامت منفی سمت چپ) */
  const isNum = t => /^[\s\-−+]*[\d۰-۹٠-٩][\d۰-۹٠-٩٬,٫.\s\/:٪%]*$/.test(String(t).replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim());
  const cells = list.map(r=>vis.map(c=>c.exportCell ? c.exportCell(r) : c.cell(r)));
  const numCol = vis.map((c, i)=>{ const v = cells.map(row=>String(row[i]).replace(/<[^>]*>/g, '').trim()).filter(x=>x && x!=='—'); return v.length>0 && v.every(isNum); });
  const cls = (c, i) => `${align(c)} ${numCol[i] ? 'pf-n' : ''}`.trim();
  const head = vis.map((c, i)=>`<th class="${cls(c, i)}">${c.label||''}</th>`).join('');
  const rows = list.map((r, ri)=>`<tr>${vis.map((c, i)=>`<td class="${cls(c, i)}">${cells[ri][i]}</td>`).join('')}</tr>`).join('')
    || `<tr><td colspan="${vis.length}" class="dt-empty">موردی برای این فیلتر نیست</td></tr>`;
  return `<table class="dt"><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>`;
}
function exportTableExcel(key, title, sheetName){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const vis = dtVisibleCols(key);
  const list = DT_FILTERED_LISTS[key]||[];
  const header = vis.map(c=>c.label||'');
  const rows = list.map(r=> vis.map(c=> c.text ? String(c.text(r)) : stripTagsForExport(c.cell(r))));
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, sheetName||title);
  XLSX.writeFile(wb, `dentik-${title}.xlsx`);
}
function exportTableWord(key, title){
  const html = `<html><head><meta charset="utf-8"><style>body{font-family:'Vazirmatn',Tahoma,sans-serif;direction:rtl}h2{font-size:20px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccc;padding:8px;text-align:right;font-size:13px}</style></head><body><h2>${title}</h2>${dtBuildFullTableHtml(key)}</body></html>`;
  const blob = new Blob(['\ufeff', html], { type:'application/msword' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `dentik-${title}.doc`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href), 4000);
}
/* یک نسخهٔ off-screen از جدول در بعضی مرورگرها اصلاً رسم/عکس‌برداری نمی‌شود (باعث PDF سفید می‌شد).
   برای اطمینان کامل، محتوا را چند لحظه واقعاً روی صفحه (وسط، پشت یک پردهٔ نیمه‌شفاف) نشان می‌دهیم،
   صبر می‌کنیم فونت و چیدمان کامل آماده شود، بعد عکس می‌گیریم و می‌بندیم. */
/* PDF استاندارد: محتوا روی یک برگهٔ A4 واقعی (پیش‌فرض عمودی) با فونت خود نرم‌افزار رسم و ذخیره می‌شود.
   foreignObjectRendering خاموش است چون در آن حالت فونت وب اعمال نمی‌شد و گاهی صفحهٔ سفید می‌داد. */
async function renderPdfFromHtml(innerHtml, filename, orientation){
  if(typeof html2pdf==='undefined'){ dentikToast('کتابخانهٔ PDF بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const land = orientation==='landscape';
  const stage = document.createElement('div');
  stage.className = 'pdf-stage';
  stage.innerHTML = `<div class="pdf-export pdf-sheet ${land?'land':''}" dir="rtl">${curText(innerHtml)}</div>`;
  document.body.appendChild(stage);
  const sheet = stage.firstElementChild;
  pdfWrapWords(sheet);
  const prevY = window.scrollY; window.scrollTo(0, 0);
  try{
    if(document.fonts && document.fonts.ready){ try{ await document.fonts.ready; }catch(e){} }
    await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    await html2pdf().set({ margin:[12,12,14,12], filename, image:{ type:'jpeg', quality:0.97 },
      html2canvas:{ scale:2, useCORS:true, backgroundColor:'#ffffff', scrollX:0, scrollY:0 },
      jsPDF:{ unit:'mm', format:'a4', orientation: land? 'landscape' : 'portrait' },
      pagebreak:{ mode:['css','legacy'], avoid:['tr'] } }).from(sheet).save();
  }catch(e){ dentikToast('خطا در ساخت PDF'); }
  finally{ stage.remove(); window.scrollTo(0, prevY); }
}
/* html2canvas در متن راست‌به‌چپ فاصلهٔ بین کلمه‌ها را جا می‌اندازد؛ پیش از رسم، هر کلمهٔ فارسی در یک جعبهٔ inline-block
   جدا قرار می‌گیرد (چیدمان را خود مرورگر انجام می‌دهد) و کلمه‌های لاتین پشت‌سرهم با هم یک تکهٔ چپ‌به‌راست می‌مانند. */
function pdfWrapWords(root){
  const fa = /[؀-ۿ]/;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while(walker.nextNode()){ const n = walker.currentNode; if(n.parentElement && n.parentElement.closest('style')) continue;
    /* دونقطهٔ برچسب‌ها («نشانی: …») در رسم تصویری سمت چپ کلمه می‌افتاد؛ نشانهٔ راست‌به‌چپ بعدش آن را سر جایش نگه می‌دارد */
    if(/[:؛،]/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace(/([:؛،])(?=\s|$)/g, '$1\u200F');
    if(/\S\s+\S/.test(n.nodeValue)) nodes.push(n); }
  nodes.forEach(n=>{
    const chunks = [];
    n.nodeValue.trim().split(/\s+/).forEach(word=>{
      const last = chunks[chunks.length-1];
      /* نشانه‌های بی‌حرف (، : ؛ - /) به کلمهٔ قبلی می‌چسبند، نه یک تکهٔ چپ‌به‌راست جدا (دونقطه و ویرگول جابه‌جا می‌شدند) */
      if(!/[A-Za-z0-9۰-۹٠-٩؀-ۿ]/.test(word) && last){ last.text += ' ' + word; return; }
      if(!fa.test(word) && last && !last.fa) last.text += ' '+word;
      else chunks.push({ text:word, fa: fa.test(word) });
    });
    const frag = document.createDocumentFragment();
    chunks.forEach((c,i)=>{
      if(i) frag.appendChild(document.createTextNode(' '));
      const sp = document.createElement('span');
      sp.style.display = 'inline-block';
      if(!c.fa){ sp.style.direction = 'ltr'; sp.style.unicodeBidi = 'isolate'; } else { sp.style.direction = 'rtl'; sp.style.unicodeBidi = 'isolate'; }
      sp.textContent = c.text;
      frag.appendChild(sp);
    });
    n.parentNode.replaceChild(frag, n);
  });
}
/* پرینت استاندارد: همان برگه داخل خود صفحه پرینت می‌شود (فونت و حاشیه‌ها همان نرم‌افزار؛ بقیهٔ صفحه در پرینت پنهان است) */
function printHtmlInPage(html, opt){
  let root = document.getElementById('print-root');
  if(!root){ root = document.createElement('div'); root.id = 'print-root'; document.body.appendChild(root); }
  const hdr = !(opt && opt.header===false) ? (()=>{ const n = new Date(), f = isoToFaDateTime(new Date(n.getTime() - n.getTimezoneOffset()*60000).toISOString().slice(0, 19).replace('T', ' ')); return `<div class="pr-hdr"><b>DENTIK</b><span>${faDigits(f.date)} ${faDigits(f.time||'')}</span></div>`; })() : '';
  root.innerHTML = `<div class="pdf-export pdf-sheet" dir="rtl">${hdr}${curText(html)}</div>`;
  document.body.classList.add('printing');
  const done = ()=>{ document.body.classList.remove('printing'); root.innerHTML = ''; window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  const go = ()=>{ window.print(); setTimeout(done, 1000); };
  (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(()=>requestAnimationFrame(()=>requestAnimationFrame(go)));
}
function exportTablePdf(key, title){
  const html = `<div class="pdf-title">${title}</div><div class="dt-wrap"><div class="dt-card">${dtBuildFullTableHtml(key)}</div></div>`;
  renderPdfFromHtml(html, `dentik-${title}.pdf`, 'landscape');
}
function handleProductsUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1});
      const header = (rows[0]||[]).map(h=>String(h).trim());
      if(!PRODUCTS_HEADER.every((h,i)=>header[i]===h) || rows.length<2){ alert('فرمت فایل با قالب محصولات مطابقت ندارد.'); input.value=''; return; }
      let saved=0, skipped=0, seq=0;
      for(const r of rows.slice(1)){
        if(r.every(cell=>String(cell||'').trim()==='')) continue;
        try{
          /* کد محصول اگر در فایل خالی باشد، مثل فرم محصول خودکار ساخته می‌شود (برای هر ردیف یکتا) */
          const category = String(r[0]||'').trim(), code = toLatinDigits(String(r[1]||'').trim());   /* کد خالی = کد استاندارد خودکار سرور */
          await saveProductApi({ category, code, name:String(r[2]||'').trim(), price: parseFa(r[3]) || 0 });
          saved++;
        }catch(err){ skipped++; }
      }
      input.value='';
      await Promise.all([loadProducts(), loadProductCategories()]);
      showToast(fmtNum(saved) + ' محصول ثبت شد' + (skipped? (' ('+fmtNum(skipped)+' ردیف رد شد)') : ''));
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}
function downloadSalesSheet(){
  exportTableExcel('sales','فروش');
}
async function loadMktAds(){
  try{
    const rows = await api('mkt_ads_list');
    MKT_ADS = rows.map(a=>({
      id:a.id, year:a.year, month:a.month, day:a.day,
      yearTo:a.year_to||'', monthTo:a.month_to||'', dayTo:a.day_to||'',
      title:a.title||'', channelId:String(a.channel_id), campaignId: a.campaign_id? String(a.campaign_id) : '',
      type:a.type||'', input: a.input!==null && a.input!==undefined ? +a.input : null, inputType:a.input_type||'',
      cost:+a.cost||0, output:+a.output||0, outputType:a.output_type||'', note:a.note||''
    }));
  }catch(e){ showToast('خطا در دریافت تبلیغات'); }
}
let AD_TYPES_LIST = [];
/* دسته‌های استاندارد هزینهٔ بازاریابی (0033): هر روش تبلیغ زیر یکی از این‌هاست؛ همان کدِ سرفصل هزینه در حسابداری (62xx) */
const MK_COST_CATS = [['6210','تبلیغات دیجیتال پولی'],['6220','اینفلوئنسر و بلاگر'],['6230','سئو و رپورتاژ'],['6240','تولید محتوا'],['6250','تبلیغات محیطی و پرینتی'],
  ['6260','رویداد، نمایشگاه و حمایت مالی'],['6270','پیامک، ایمیل و بازاریابی مستقیم'],['6280','وب‌سایت و ابزارهای بازاریابی'],['6290','پروموشن، هدیه و وفاداری'],['6295','تحقیقات بازار و برندینگ'],['6299','سایر']];
const mkCostCatName = code => (MK_COST_CATS.find(c=>c[0]===String(code))||[])[1] || '';
const mkAdTypeCat = typeName => { const t = AD_TYPES_LIST.find(x=>x.name===typeName); return t ? t.category : ''; };
/* انتخاب روش تبلیغ گروه‌بندی‌شده با دسته‌ها (optgroup) */
function mkAdTypeOptionsHtml(cur){
  const opt = t => `<option value="${String(t.name).replace(/"/g,'&quot;')}" ${cur===t.name?'selected':''}>${t.name}</option>`;
  const groups = MK_COST_CATS.map(([c, l])=>{ const L = AD_TYPES_LIST.filter(t=>t.category===c); return L.length ? `<optgroup label="${l}">${L.map(opt).join('')}</optgroup>` : ''; }).join('');
  const rest = AD_TYPES_LIST.filter(t=>!MK_COST_CATS.some(c=>c[0]===t.category));
  return groups + (rest.length ? `<optgroup label="بدون دسته">${rest.map(opt).join('')}</optgroup>` : '');
}
async function loadAdTypes(){
  try{ AD_TYPES_LIST = (await api('ad_types_list')).map(t=>({ id:t.id, name:t.name, sortOrder:+t.sort_order||0, category:t.category||'' })); }
  catch(e){ showToast('خطا در دریافت روش‌های تبلیغات'); }
}
async function saveAdTypeApi(body){ return api('ad_types_save', {method:'POST', body}); }
async function deleteAdTypeApi(id){ return api('ad_types_delete', {method:'POST', body:{id}}); }
async function saveMktAdApi(body){ return api('mkt_ads_save', {method:'POST', body}); }
async function deleteMktAdApi(id){ return api('mkt_ads_delete', {method:'POST', body:{id}}); }
async function loadMeetings(){
  try{
    const rows = await api('meetings_list');
    MEETINGS = rows.map(m=>({ id:m.id, year:m.year, month:m.month, day:m.day, department:m.department, title:m.title||'', attendees:(m.attendees||'').split(',').filter(Boolean), summary:m.summary||'' }));
  }catch(e){ showToast('خطا در دریافت جلسات'); }
}
async function saveMeetingApi(body){ return api('meetings_save', {method:'POST', body}); }
async function deleteMeetingApi(id){ return api('meetings_delete', {method:'POST', body:{id}}); }
async function loadMeetingActions(){
  try{
    const rows = await api('meeting_actions_list');
    MEETING_ACTIONS = rows.map(a=>({
      id:a.id, meetingId:a.meeting_id||null, processId:a.process_id||null, krId:a.kr_id||null, sourceActivityId:a.source_activity_id||null, originType:a.origin_type||null,
      department:a.department||'', title:a.title||'', description:a.description, protocol:a.protocol||'', checklist:a.checklist||'', kpi:a.kpi||'',
      ownerId: +a.queued===1 ? '0' : String(a.owner_user_id), observerId: a.observer_user_id? String(a.observer_user_id) : '',
      stepOrder: a.step_order!==null? +a.step_order : null,
      scheduleType:a.schedule_type, schYear:a.sch_year||'', schMonth:a.sch_month||'', schDay:a.sch_day||'',
      weekday:a.weekday||'', monthDay:a.month_day||'', schTime:a.sch_time||'', status:a.status, queued: +a.queued===1, queuePositionId: a.queue_position_id ? +a.queue_position_id : 0, rejectReason:a.reject_reason||'', caseType:a.case_type||'', caseId: a.case_id ? +a.case_id : 0, createdAt:a.created_at||'', formData:a.form_data||'', doneAt:a.done_at||'', createdBy: a.created_by_user_id? String(a.created_by_user_id) : '',
    }));
    MEETING_ACTIONS.forEach(a=>{ if(a.status==='done' && !recurDoneCurrent(a)){ a.status = 'pending'; a.lastDoneAt = a.doneAt; a.doneAt = ''; } });
  }catch(e){ showToast('خطا در دریافت تسک‌ها'); }
}
/* تسک تکرارشونده (روزانه، هفتگی، ماهانه، سالانه): «انجام‌شد» فقط برای همان نوبت است؛ نوبت بعد دوباره «انجام‌نشده» می‌شود و در تسک‌ها و کارتابل می‌آید
   (قبلاً یک بار انجام‌شد دیگر هیچ‌وقت برنمی‌گشت). این‌جا فقط نمایش عوض می‌شود؛ سابقهٔ done_at در دیتابیس می‌ماند. */
function recurDoneCurrent(a){
  if(!['daily','weekly','monthly','yearly'].includes(a.scheduleType)) return true;
  const d = typeof isoToPersianYMD==='function' ? isoToPersianYMD(a.doneAt) : null; if(!d || !d.year) return false;
  const t = getCurrentPersianYMD(), dk = finKey(d.year, d.month, d.day), tk = finKey(t.year, t.month, t.day);
  if(a.scheduleType==='daily') return dk===tk || !dailyDaysOk(a, getTodayWeekdayFa());
  if(a.scheduleType==='weekly'){
    const back = (persianDateWeekdayIndex(t.year, t.month, t.day) - WEEKDAYS_FA.indexOf(a.weekday) + 7) % 7;
    return (hrDayIndex(t.year, t.month, t.day) - hrDayIndex(d.year, d.month, d.day)) <= back;
  }
  if(a.scheduleType==='monthly'){
    const md = parseFa(a.monthDay) || 1; let y = t.year, m = t.month;
    if(parseFa(t.day) < md){ const p = shiftMonth(t.year, t.month, -1); y = p.year; m = p.month; }
    return dk >= finKey(y, m, faDigits(String(md)));
  }
  /* yearly */
  let y = t.year; if(finKey(t.year, a.schMonth, a.schDay) > tk) y = faDigits(String(parseFa(t.year) - 1));
  return dk >= finKey(y, a.schMonth, a.schDay);
}
async function saveMeetingActionApi(body){ return api('meeting_actions_save', {method:'POST', body}); }
let MEETING_ACTION_LOGS = [];
let PROCESSES = [];
let OKR_OBJECTIVES = [];
let OKR_KRS = [];
async function loadProcesses(){
  if(!perm('process.view')) return;
  try{ PROCESSES = (await api('processes_list')).map(p=>({id:p.id, department:p.department, title:p.title, description:p.description||''})); }
  catch(e){ showToast('خطا در دریافت فرایندها'); }
}
async function saveProcessApi(body){ return api('processes_save', {method:'POST', body}); }
async function deleteProcessApi(id){ return api('processes_delete', {method:'POST', body:{id}}); }
let PROCESS_RUNS = [];
async function loadProcessRuns(){
  if(!perm('run.view')) return;
  try{
    PROCESS_RUNS = (await api('process_runs_list')).map(r=>({
      id:r.id, processId:+r.process_id, status:r.status, startedByName:r.started_by_name||'—',
      startYear:r.start_year, startMonth:r.start_month, startDay:r.start_day,
      finishedYear:r.finished_year, finishedMonth:r.finished_month, finishedDay:r.finished_day,
      stepsTotal:+r.steps_total||0, stepsDone:+r.steps_done||0,
    }));
  }catch(e){ showToast('خطا در دریافت سوابق اجرا'); }
}
function mapProcessRunDetail(r){
  return {
    id:r.id, processId:+r.process_id, processTitle:r.process_title, status:r.status, startedByName:r.started_by_name||'—',
    startYear:r.start_year, startMonth:r.start_month, startDay:r.start_day,
    finishedYear:r.finished_year, finishedMonth:r.finished_month, finishedDay:r.finished_day,
    steps:(r.steps||[]).map(s=>({ id:s.id, stepId:s.step_id||null, title:s.title, done:!!Number(s.done), note:s.note||'', doneByName:s.done_by_name||'', protocol:s.step_protocol||'', checklist:s.step_checklist||'' })),
  };
}
function closeProcessRunModal(){ state.processRunModal = null; PROCESS_RUN_DETAIL = null; render(); }
async function toggleRunStep(stepRowId, done){
  if(PROCESS_RUN_DETAIL){
    const s = PROCESS_RUN_DETAIL.steps.find(x=>x.id===stepRowId);
    if(s) s.done = done;
    render();
  }
  try{ await api('process_run_step_update', {method:'POST', body:{id:stepRowId, done}}); }
  catch(e){ showToast('خطا در ثبت وضعیت مرحله'); }
}
async function saveRunStepNote(stepRowId, note){
  try{ await api('process_run_step_update', {method:'POST', body:{id:stepRowId, note}}); }
  catch(e){ showToast('خطا در ثبت یادداشت'); }
}
async function finishProcessRun(runId){
  const today = getCurrentPersianYMD();
  try{
    const run = await api('process_run_finish', {method:'POST', body:{id:runId, year:today.year, month:today.month, day:today.day}});
    PROCESS_RUN_DETAIL = mapProcessRunDetail(run);
    await loadProcessRuns();
    render();
    showToast('اجرای فرایند تکمیل شد');
  }catch(e){ showToast(e.message||'خطا در اتمام اجرا'); }
}
async function deleteProcessRun(runId){
  if(!await dkConfirm('این سابقهٔ اجرا حذف شود؟')) return;
  try{
    await api('process_run_delete', {method:'POST', body:{id:runId}});
    if(state.processRunModal===runId) closeProcessRunModal();
    await loadProcessRuns();
    render();
  }catch(e){ showToast('خطا در حذف'); }
}
async function loadOkrObjectives(){
  try{ OKR_OBJECTIVES = (await api('okr_objectives_list')).map(o=>({
    id:o.id, department:o.department, title:o.title, unit:o.unit||'',
    baseline: o.baseline!==null? +o.baseline : null, target: o.target!==null? +o.target : null, current: o.current_value!==null? +o.current_value : null,
    dueYear:o.due_year||'', dueMonth:o.due_month||'', dueDay:o.due_day||'', status:o.status||'',
  })); }
  catch(e){ showToast('خطا در دریافت اهداف'); }
}
async function saveOkrObjectiveApi(body){ return api('okr_objectives_save', {method:'POST', body}); }
async function deleteOkrObjectiveApi(id){ return api('okr_objectives_delete', {method:'POST', body:{id}}); }
function computeKrProgress(baseline, target, current){
  if(baseline===null || target===null || current===null || target===baseline) return 0;
  const p = ((current-baseline)/(target-baseline))*100;
  return Math.max(0, Math.min(100, Math.round(p)));
}
let SEGMENT_GROUPS = [];
async function loadSegmentGroups(){
  try{ SEGMENT_GROUPS = (await api('segment_groups_list')).map(g=>({id:g.id, name:g.name})); }
  catch(e){ showToast('خطا در دریافت گروه‌های بخش‌بندی'); }
}
async function saveSegmentGroupApi(body){ return api('segment_groups_save', {method:'POST', body}); }
async function deleteSegmentGroupApi(id){ return api('segment_groups_delete', {method:'POST', body:{id}}); }

let CUSTOMER_SEGMENTS = [];
async function loadSegments(){
  try{ CUSTOMER_SEGMENTS = (await api('segments_list')).map(s=>({
    id:s.id, groupId:s.group_id?String(s.group_id):'', name:s.name, needs:s.needs||'', valueProposition:s.value_proposition||'',
    sortOrder: s.sort_order!==undefined? +s.sort_order : 0,
  })); }
  catch(e){ showToast('خطا در دریافت بخش‌ها'); }
}
async function saveSegmentApi(body){ return api('segments_save', {method:'POST', body}); }
async function deleteSegmentApi(id){ return api('segments_delete', {method:'POST', body:{id}}); }

let BRANDING = {};
let BRANDING_FIELDS = [];
async function loadBranding(){
  try{
    const b = await api('branding_get');
    BRANDING = { extra: b.extra_obj || {}, updatedYear:b.updated_year||'', updatedMonth:b.updated_month||'', updatedDay:b.updated_day||'' };
    BRANDING_FIELDS = (b.fields||[]).map(f=>({id:f.id, label:f.label}));
  }
  catch(e){ showToast('خطا در دریافت سند برندینگ'); }
}
async function saveBrandingApi(body){ return api('branding_save', {method:'POST', body}); }

let SOURCING_DECISIONS = [];
async function loadSourcingDecisions(){
  if(!perm('purchasePlan.view')) return;
  try{ SOURCING_DECISIONS = (await api('sourcing_list')).map(d=>({
    id:d.id, productId:d.product_id?String(d.product_id):'', segmentId:d.segment_id?String(d.segment_id):'',
    decision:d.decision, decisionAmount:d.decision_amount||'', reason:d.reason||'',
    year:d.year||'', month:d.month||'', day:d.day||'', status:d.status||'pending', actionId:d.action_id?String(d.action_id):'',
  })); }
  catch(e){ showToast('خطا در دریافت تصمیمات تأمین'); }
}

async function loadOkrKrs(){
  try{ OKR_KRS = (await api('okr_krs_list')).map(k=>({
    id:k.id, objectiveId:k.objective_id, title:k.title, unit:k.unit||'',
    baseline:+k.baseline||0, target:+k.target||0, current:+k.current_value||0,
    ownerId: k.owner_user_id? String(k.owner_user_id) : '',
    fromYear:k.from_year||'', fromMonth:k.from_month||'', fromDay:k.from_day||'',
    toYear:k.to_year||'', toMonth:k.to_month||'', toDay:k.to_day||'',
  })); OKR_KRS.forEach(k=>{ k.progress = computeKrProgress(k.baseline, k.target, k.current); }); }
  catch(e){ showToast('خطا در دریافت KRها'); }
}
async function saveOkrKrApi(body){ return api('okr_krs_save', {method:'POST', body}); }
async function deleteOkrKrApi(id){ return api('okr_krs_delete', {method:'POST', body:{id}}); }
async function loadMeetingActionLogs(){
  try{
    const rows = await api('meeting_action_logs_list');
    MEETING_ACTION_LOGS = rows.map(l=>({ id:l.id, actionId:l.action_id, year:l.year, month:l.month, day:l.day, note:l.note }));
  }catch(e){ showToast('خطا در دریافت سوابق'); }
}
async function deleteMeetingActionApi(id){ return api('meeting_actions_delete', {method:'POST', body:{id}}); }
async function checkSession(){
  try{
    state.authUser = await api('me');
    if(state.authUser){
      const perms = state.authUser.permissions || [];
      state.page = landingPage();
      const savedLayout = state.authUser.dashboardLayout;
      state.dashboardRows = dashboardRowsFromSaved(savedLayout);
      state.dashboardHidden = (savedLayout && Array.isArray(savedLayout.hidden)) ? savedLayout.hidden.slice() : [];
    }
  }catch(e){ state.authUser = null; }
}
function hasPerm(pageId){
  if(!state.authUser) return false;
  if(state.authUser.roleId === 'admin') return true;
  const P = state.authUser.permissions; return !!(P && P.includes(pageId));
}
/* صفحهٔ شروع: داشبورد (با دسترسی داشبورد)، وگرنه اولین گزینهٔ منو که کاربر می‌بیند */
function landingPage(){
  if(perm('dash.view')) return 'myMeetingActions';
  try{ const n = (typeof NAV_MAIN!=='undefined' ? NAV_MAIN : []).find(x=>x[0]!=='myMeetingActions' && x[3] && x[3]()); if(n) return n[0]; }catch(e){}
  return 'myMeetingActions';
}
function hasAnyPerm(ids){ return ids.some(id=>hasPerm(id)); }
/* ======================= دسترسی‌ها (migration 0043): کلید «<بخش>.<فعالیت>» =======================
   هر بخش فقط یک بار تعریف شده (فهرست کامل: tools/permissions/catalog.py) و هر جا آن بخش دیده یا ثبت شود همان کلید بررسی می‌شود.
   perm('warranty.edit') · permAny(['saleInvoice.create','proforma.create']) · seeAny('saleInvoice') = مشاهده (خودش، تیم یا همه) */
function perm(key){ return hasPerm(key); }
function permAny(keys){ return keys.some(k=>hasPerm(k)); }
const seeAny = e => hasPerm(e + '.view');
/* بخشِ هر سند و هر شخص (همان قاعدهٔ سرور) */
const saleEntity = s => !s ? 'saleInvoice' : s.docType==='proforma' ? 'proforma' : s.docType==='return' ? 'saleReturn' : s.isService ? 'serviceInvoice' : 'saleInvoice';
const personEntity = c => { const t = c && typeof c==='object' ? c.personType : c; return t==='lead' || t==='supplier' ? t : 'customer'; };
const purchaseEntity = p => p && p.docType==='return' ? 'purchaseReturn' : 'purchaseInvoice';
const stockEntity = kind => ({ opening:'stockOpening', in:'stockIn', out:'stockOut', transfer:'stockTransfer' })[kind] || 'stockCount';
/* ردیف در دامنهٔ مشاهدهٔ کاربر است؟ (سرور روی هر ردیفِ بخش‌های دامنه‌دار «_v» می‌گذارد؛ ردیف بدون پرچم = همه) */
const inScope = r => !r || r._v===undefined || +r._v===1;
/* ویرایش/حذف یک ردیف: دسترسی همان فعالیت و ردیف در دامنهٔ کاربر */
const permRow = (entity, act, r) => perm(`${entity}.${act}`) && inScope(r);
function can(pid, k){ return hasPerm(`${pid}.${k}`); }
/* دسترسی به دادهٔ هر حوزه (همان فهرست سرور در fin_data / inv_data / mk_data) — برای بارگذاری داده و بخش‌های وابسته */
const FIN_VIEW = ['petty.view','receipt.view','payment.view','transfer.view','cheque.view','finAccount.view','finCategory.view','budget.view','journal.view','coa.view','approval.view','payroll.view','finSettings.view','asset.view','report.treasury','report.statements','report.sales','report.purchase','report.stock','report.product','report.hr'];
const INV_VIEW = ['purchaseInvoice.view','purchaseReturn.view','stock.view','stockIn.view','stockOut.view','stockOpening.view','stockCount.view','stockTransfer.view','asset.view','receipt.view','payment.view','report.stock','report.product','report.purchase','report.statements'];
const MK_VIEW = ['opportunity.view','crmAction.view','note.view','campaign.view','ad.view','channel.view','report.crm','report.person','report.mkt'];
const SALE_VIEW = ['proforma.view','saleInvoice.view','saleReturn.view','serviceInvoice.view'];
const PERSON_VIEW = ['lead.view','customer.view','supplier.view'];
const HR_VIEW = ['attendance.view','shift.view','leave.view','advance.view','bonus.view','employee.view','position.view','resume.view','hrSettings.view'];
const STOCK_DOC = ['stockIn','stockOut','stockOpening','stockCount','stockTransfer'];
const canFin = () => permAny(FIN_VIEW), canInv = () => permAny(INV_VIEW), canMk = () => permAny(MK_VIEW);
const canSales = () => permAny(SALE_VIEW), canPersons = () => permAny(PERSON_VIEW), canHrAny = () => permAny(HR_VIEW);
/* ثبت سند انبار از هر نوعی که دسترسی‌اش هست */
const stockKindsCreate = () => ['in','out','opening','count','transfer'].filter(k=>perm(stockEntity(k) + '.create'));
function taskCap(k){ return perm('task.' + k); }
/* هر تابعِ عملیاتی که با onclick صدا زده می‌شود ← شرط دسترسی‌اش (آرگومان‌های خود تابع را می‌گیرد) */
const CAP_GUARDS = {
  // اشخاص: لید، مشتری، تأمین‌کننده هر کدام جدا
  openCustomerModal: (fromSale, ptype)=> ptype ? perm(personEntity(ptype) + '.create') : permAny(['lead.create','customer.create','supplier.create']),
  openCustomerModalForField: ()=> perm('customer.create'),
  editCustomer: id=> { const c = custById(+id); return permRow(personEntity(c), 'edit', c) || seeAny(personEntity(c)); },
  deleteCustomer: id=> { const c = custById(+id); return permRow(personEntity(c), 'delete', c); },
  handleCustomersUpload: ()=> permAny(['lead.import','customer.import','supplier.import']),
  // کالا
  openProductModal: ()=> perm('product.create'),
  openProductModalForField: ()=> perm('product.create'),
  editProduct: ()=> perm('product.edit') || perm('product.view'),
  deleteProduct: ()=> perm('product.delete'),
  handleProductsUpload: ()=> perm('product.import'),
  openPriceUpdateModal: ()=> perm('product.price'),
  deleteProductCategory: ()=> perm('productCategory.delete'),
  // اسناد فروش: پیش‌فاکتور، فاکتور، برگشت، فاکتور خدمات
  openSaleModal: (customerId, editId, viewOnly, opts)=> {
    if(editId){ const s = saleById(editId); return viewOnly ? seeAny(saleEntity(s)) : (permRow(saleEntity(s), 'edit', s) || seeAny(saleEntity(s))); }
    const o = opts || {}; return perm(saleEntity({ docType:o.docType, isService:o.service }) + '.create');
  },
  editSale: id=> { const s = saleById(id); return permRow(saleEntity(s), 'edit', s); },
  deleteSale: id=> { const s = saleById(id); return permRow(saleEntity(s), 'delete', s); },
  // تبلیغات و کانال‌ها
  openMktAdModal: ()=> perm('ad.create'),
  editMktAd: ()=> perm('ad.edit') || perm('ad.view'),
  deleteMktAd: ()=> perm('ad.delete'),
  handleMktAdsUpload: ()=> perm('ad.import'),
  downloadMktAdsSheet: ()=> perm('ad.excel'),
  openChannelMgmt: ()=> perm('channel.edit') || perm('channel.create'),
  deleteMktChannel: ()=> perm('channel.delete'),
  toggleChannelAcquisition: ()=> perm('channel.edit'),
  saveChannelStatApi: ()=> perm('channel.stats'),
  handleChannelsUpload: ()=> perm('channel.import'),
  downloadChannelsSheet: ()=> perm('channel.excel'),
  // گزارش‌ها
  downloadCustomerReportExcel: ()=> perm('report.excel'),
  downloadReportPDF: ()=> perm('report.pdf'),
  downloadReportExcel: ()=> perm('report.excel'),
  // جلسه
  openMeetingModal: ()=> perm('meeting.create'),
  editMeeting: ()=> perm('meeting.edit') || perm('meeting.view'),
  deleteMeeting: ()=> perm('meeting.delete'),
  // تسک
  openMeetingActionModalFor: ()=> perm('task.create'),
  quickAddActionForMeeting: ()=> perm('task.create'),
  openMeetingActionModal: ()=> perm('task.create'),
  openActionModalWithOrigin: ()=> perm('task.create'),
  editMeetingAction: ()=> perm('task.edit') || perm('task.view'),
  deleteMeetingAction: id=> canDeleteTask(id),
  deleteMeetingActionInline: id=> canDeleteTask(id),
  setTaskStatus: ()=> taskCap('status'),
  quickSetActionStatus: ()=> taskCap('status'),
  toggleActionDoneQuick: ()=> taskCap('status'),
  saveTaskNote: ()=> taskCap('report'),
  // هدف و نتیجهٔ کلیدی
  openObjectiveModal: ()=> perm('objective.create'),
  editObjective: ()=> perm('objective.edit'),
  deleteObjective: ()=> perm('objective.delete'),
  openKrModal: ()=> perm('objective.create'),
  editKrProgress: ()=> perm('objective.edit'),
  deleteKr: ()=> perm('objective.delete'),
  // فرایند، پروتکل، فرم، چک‌لیست، اجرا
  openActivityModal: ()=> perm('process.create'),
  editActivity: ()=> perm('process.edit') || perm('process.view'),
  deleteActivity: ()=> perm('process.delete'),
  actStepPointerDown: ()=> perm('process.edit'),
  openChecklistEditor: ()=> perm('checklist.edit') || perm('process.edit'),
  openFieldBuilder: ()=> perm('form.edit') || perm('process.edit'),
  openProtocolEditor: ()=> perm('protocol.edit') || perm('protocol.create'),
  saveProtocolEditor: ()=> perm('protocol.edit') || perm('protocol.create'),
  editProtoTitle: ()=> perm('protocol.edit'),
  openProtocolBankModal: ()=> perm('protocol.view'),
  deleteProtocolBankRow: ()=> perm('protocol.delete'),
  openFormLinkModal: ()=> perm('form.edit') || perm('protocol.edit'),
  setProtocolForm: ()=> perm('protocol.edit'),
  openProtocolImport: ()=> perm('protocol.create'),
  referRunStep: ()=> perm('run.refer'),
  // کاربر و نقش
  openUserModal: ()=> perm('user.create'),
  editUser: ()=> perm('user.edit') || perm('user.view'),
  deleteUser: ()=> perm('user.delete'),
  toggleUserActive: ()=> perm('user.status'),
  openRoleModal: ()=> perm('role.create'),
  editRole: ()=> perm('role.edit'),
  deleteRole: ()=> perm('role.delete'),
  openPermsEditor: ()=> perm('role.permissions') || perm('role.view'),
  togglePermission: ()=> perm('role.permissions'),
  toggleRowAllPerms: ()=> perm('role.permissions'),
  toggleGroupPerms: ()=> perm('role.permissions'),
  togglePermKey: ()=> perm('role.permissions'),
  // تیکت
  setFeedbackStatus: ()=> perm('ticket.status'),
  openResolveFeedbackModal: ()=> perm('ticket.status'),
};
function capDeniedToast(){ showToast('دسترسی این کار را ندارید'); }
/* بعد از تعریف همهٔ توابع، هر تابعِ بالا با بررسی دسترسی پیچیده می‌شود (هم onclickها و هم فراخوانی‌های داخلی) */
function installCapGuards(){
  Object.keys(CAP_GUARDS).forEach(name=>{
    const orig = window[name];
    if(typeof orig!=='function' || orig.__capGuarded) return;
    const guarded = function(...args){
      if(!CAP_GUARDS[name](...args)){ capDeniedToast(); return; }
      return orig.apply(this, args);
    };
    guarded.__capGuarded = true;
    window[name] = guarded;
  });
}
/* دکمه‌ها/کنترل‌هایی که عملیاتِ بدون دسترسی را صدا می‌زنند پنهان یا غیرفعال می‌شوند (بعد از هر رندر) */
function applyCapVisibility(root){
  const names = Object.keys(CAP_GUARDS);
  const re = new RegExp('(?:^|[^A-Za-z0-9_$.])(' + names.join('|') + ')\\(([^()]*)\\)', 'g');
  const argsCache = {};
  const deniedCall = (name, argText)=>{
    let args = [];
    if(argText.trim()){
      if(!(argText in argsCache)){ try{ argsCache[argText] = Function('event', `return [${argText}];`)(undefined); }catch(e){ argsCache[argText] = null; } }
      if(argsCache[argText]) args = argsCache[argText];
    }
    try{ return !CAP_GUARDS[name](...args); }catch(e){ return false; }
  };
  (root||document).querySelectorAll('[onclick],[onchange],[onblur],[onpointerdown]').forEach(el=>{
    const code = [el.getAttribute('onclick'), el.getAttribute('onchange'), el.getAttribute('onblur'), el.getAttribute('onpointerdown')].filter(Boolean).join(';');
    let denied = false, m;
    re.lastIndex = 0;
    while(!denied && (m = re.exec(code))) denied = deniedCall(m[1], m[2]);
    if(!denied) return;
    const tag = el.tagName;
    if(tag==='BUTTON' || tag==='A' || el.classList.contains('pg-select-item')) el.style.display = 'none';
    else if(tag==='INPUT' || tag==='SELECT' || tag==='TEXTAREA') el.disabled = true;
    else if(el.classList.contains('desk-check') || el.getAttribute('onpointerdown')){ el.style.opacity = '.35'; el.style.cursor = 'default'; }
  });
}

/* ساختار واحد بالای صفحه‌های دارای جدول: خط ۱ عنوان (راست)؛ خط ۲ تب‌ها (راست) و ابزارها/فیلترها/افزودن (چپ) */
function plusify(html){
  return String(html).replace(/<button class="btn(?: small)?" ([^>]*?)>\+\s*([^<]*)<\/button>/g, (m, attrs, label)=>`<button class="btn-add" title="${label.trim()}" ${attrs}>${ICO.plus}</button>`);
}
let HUB_CTX = null;
/* وضعیت مالی فاکتور: بدهکار (مشتری باید بپردازد) / بستانکار (بیش‌پرداخت) / تسویه */
function saleFinState(s){ const st = salePayState(s); if(st==='warranty') return 'warranty'; if(st==='paid'){ try{ if(finSalePaid(s.id) > saleTotal(s.id) + 1) return 'credit'; }catch(e){} return 'settled'; } return 'debtor'; }
function pageShell(o){
  /* نوار حالتِ گزارش ادغام‌شده: اگر خود گزارش نگرفته باشد، همین‌جا دقیقاً بالای اولین جدول (یا بالای محتوا) می‌نشیند */
  if(typeof RPT_MODE_BAR!=='undefined' && RPT_MODE_BAR && !RPT_MODE_USED && typeof o.body==='string'){ const bar = rptModeSegHtmlOf(RPT_MODE_BAR), m = /<div class="(?:dt-wrap|xlsx-wrap)[ "]/.exec(o.body); RPT_MODE_USED = true; if(bar) o = Object.assign({}, o, { body: m ? o.body.slice(0, m.index) + bar + o.body.slice(m.index) : bar + o.body }); }
  const h = HUB_CTX;
  const title = h ? h.title : o.title;
  /* تب‌های خودِ صفحه داخل یک حوزه: append = کنار تب‌های حوزه، hide = پنهان، sub = ردیف دوم */
  const inner = h && h.inner ? h.inner : 'append';
  let tabs = (h ? h.tabs : '') + (inner==='append' ? (o.tabs||'') : '');
  const subTabs = h ? (h.subTabs || (inner==='sub' ? (o.tabs||'') : '')) : '';
  if(h) h.used = true;
  /* تنظیمات › جدول‌ها: «دکمهٔ افزودن» و «انتخاب حالت نمایش» برای جدول(های) همین صفحه قابل خاموش‌کردن‌اند */
  const keys = [...String(o.body||'').matchAll(/id="dt-src-([\w-]+)"/g)].map(m=>m[1]).concat(o.tableKey ? [o.tableKey] : []);
  let tools = plusify(o.tools||'');
  if(typeof RPT_REF_ON!=='undefined' && RPT_REF_ON && !/rptRef/.test(tools)) tools += pgSelectHtml('rptRef', [['', 'همه'], ...Object.entries(SALE_REF_LABEL)], state.rptRef||'', "state.rptRef='%V%';render()");
  /* جدولِ تکِ هر صفحه (گزارش‌ها، حسابداری، انبار، …) همیشه جست‌وجو دارد، حتی اگر خود صفحه کادرش را نگذاشته باشد */
  { const uk = [...new Set(keys)]; if(uk.length===1 && DT_COLS[uk[0]] && !/pg-search/.test(tools)) tools += dtSearchBoxHtml(uk[0], DT_COLS[uk[0]]); }
  if(keys.some(k=>tableCfg(k,'add',true)===false)) tools = tools.replace(/<button class="btn-add"[^>]*>[\s\S]*?<\/button>/g, '');
  if(keys.some(k=>tableCfg(k,'views',true)===false)){
    tools = tools.replace(/<div class="inv-mode mk-view dt-views">[\s\S]*?<\/div>/g, '');
    if(o.viewTabs) tabs = tabs.replace(o.viewTabs, '');
  }
  /* خط ۱: عنوان (راست) و دکمهٔ «+» (منتهی‌الیه چپ) — خط ۲: تب‌ها — بقیهٔ ابزارها (تاریخ، فیلتر، جست‌وجو، حالت نمایش) در نوار اولین جدول صفحه؛
     صفحه‌ای که جدول ندارد همان نوار ابزار جدا را بالای محتوا می‌گیرد */
  const ADD_RE = /<button class="btn-add"[^>]*>[\s\S]*?<\/button>/g;
  const addList = tools.match(ADD_RE)||[];
  tools = tools.replace(ADD_RE, '').trim();
  /* ردیف دوم: راست = تب‌ها؛ چپ = تقویم (بازهٔ تاریخ) و دکمهٔ ثبتِ تبِ انتخاب‌شده («+ دریافت»، «+ حواله»، …) */
  let dates = '';
  if(tools.includes('dt-datefilter')){
    const T = document.createElement('template'); T.innerHTML = tools;
    [...T.content.children].filter(n=>n.classList.contains('dt-datefilter') || n.querySelector('.dt-datefilter')).forEach(n=>{ dates += n.outerHTML; n.remove(); });
    tools = T.innerHTML.trim();
  }
  const tabLabel = (()=>{ const m = String(tabs).match(/class="chip-filter active"[^>]*>([^<]+)</); return m ? m[1].replace(/\s*\(.*$/, '').trim() : ''; })();
  const adds = addList.map(b=>{
    const t = (b.match(/title="([^"]*)"/)||[])[1] || '';
    /* نام دکمه: موضوع خود دکمه (مثلاً «تسک» در تب تقویم)، وگرنه نام تب */
    const own = t.replace(/^\+\s*/, '').replace(/^(افزودن|ثبت|ایجاد)\s*/, '').replace(/\s*(جدید|تازه)$/, '').trim();
    const label = own && own!=='افزودن' && own!=='ردیف' ? own : (tabLabel || 'افزودن');
    return b.replace(/^<button class="btn-add"/, '<button class="btn pg-addbtn"').replace(/title="[^"]*"/, `title="ثبت ${label}"`).replace(/>[\s\S]*<\/button>$/, `>${ICO.plus}<span>${label}</span></button>`);
  }).join('');
  let body = o.body||'';
  /* جدول خالی: همان دکمهٔ ثبت صفحه وسط جای خالی هم می‌آید («+ افزودن …») */
  if(addList.length && body.includes('class="dt-empty-box"')){
    const first = adds.match(/<button class="btn pg-addbtn"[\s\S]*?<\/button>/);
    if(first) body = body.replace(/(<div class="dt-empty-box">[\s\S]*?<\/span>)(<\/div>)/, (m, a, b)=>a + first[0].replace('class="btn pg-addbtn"', 'class="btn small dt-empty-add"') + b);
  }
  const slot = '<!--DT_PAGE_TOOLS-->', inTable = body.includes(slot);
  let inPivot = false;
  if(inTable) body = dtPlaceTools(body, tools, (body.match(/id="dt-src-([\w-]+)"/)||[])[1]);
  /* صفحه‌ای که فقط جدول چندستونی (xlsx) دارد: همان نوار ابزار در ردیف اول همان جدول */
  else if(body.includes('class="xlsx-wrap')){ const b2 = pvPlaceBar(body); if(b2!==body){ body = dtPlaceTools(b2, tools, 'pivot'); inPivot = true; } }
  /* توضیحات صفحه (tf-note) مثل پیش‌نمایش: ریز و کم‌رنگ، زیر اولین جدول */
  if(/class="(tf-note|de-hint)/.test(body)) body = dtNotesUnder(body);
  /* «+» و عنوان صفحه به ردیف اول اولین جدول می‌روند (کنار عنوان جدول)؛ صفحه‌ای که جدول ندارد همان + بالای صفحه را نگه می‌دارد */
  /* ریز گزارش/سند: آیکون بازگشت جلوی عنوان */
  const backIco = h && h.crumbBack ? `<button type="button" class="pg-backico" title="بازگشت" onclick="state.rptDrill=null;render()"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg></button>` : '';
  const backInTable = !!backIco && (inTable || inPivot) && body.indexOf('<!--DT_PAGE_TITLE-->')>=0;
  if(inTable || inPivot) body = body.replace('<!--DT_PAGE_TITLE-->', ()=>(backInTable ? backIco : '') + dtPluralTitle(h ? (o.tableTitle || o.title || '') : (o.tableTitle || '')));
  body = body.replace(/<!--DT_PAGE_TITLE-->|<!--DT_ADD-->/g, '');
  /* صفحهٔ بی‌جدول با زیرتب (مثل داشبوردها): ابزارها (تاریخ، …) در سمت چپ همان ردیف زیرتب‌ها */
  const subTools = subTabs && tools && !inTable && !inPivot ? tools : '';
  const tabTools = dates || adds ? `<div class="pg-tabtools">${dates}${adds}</div>` : '';
  /* موبایل: فیلتر تاریخ و دکمهٔ «+» بالای صفحه، چپِ عنوان، می‌روند (زیر تب‌ها جا نمی‌شدند و به خط بعد می‌افتادند) */
  const mob = window.innerWidth <= 700;
  /* گزارش‌ها: مسیر کوچک کنار عنوان («گزارش / فروش / به تفکیک کالا»)، آیکون بازگشت برای ریز گزارش، و تقویم بازه در ردیف عنوان (چپ) */
  const crumbOn = !!(h && h.crumb);
  let titleHtml = (backInTable ? '' : backIco) + title;   /* دسکتاپ: دکمهٔ بازگشت بعد از تب‌ها (سمت چپ تب‌ها)؛ مسیر صفحه کنار عنوان نمی‌آید */
  if(crumbOn && mob){
    const parts = h.crumb.concat(h.crumbLast ? [h.crumbLast] : []);
    titleHtml = `${backIco}${title}<span class="pg-crumb"><span class="pg-sep"> / </span>${parts.map(x=>formEsc(x)).join(' / ')}</span>`;
  }
  /* صفحه (دسکتاپ): عنوان وسط؛ زیرش در یک ردیف: دکمه‌های ثبت (+ …) راست، تب‌ها وسط، انتخاب تاریخ چپ */
  const headTools = mob ? (crumbOn ? `<div class="pg-headtools">${dates}${adds}</div>` : tabTools) : '';
  const bar3 = !mob && (tabs || dates || adds);
  const barTools = '';
  const one1 = false;   /* همهٔ صفحه‌ها: عنوان راست؛ زیرش تب‌ها راست و «+»، تاریخ و فیلترها چپِ همان ردیف */   /* گزارش‌ها: عنوان، تب‌های اصلی در ردیف دوم راست، زیرتب‌ها زیر آن */   /* همهٔ صفحه‌ها (دسکتاپ): عنوان، تب‌ها، و تاریخ + «+ ثبت» در یک ردیف */
  return `<div class="pg-head ${mob ? '' : 'pg-head3'} ${one1 ? 'pg-1r' : ''}">${one1 ? `<div class="pg-title">${titleHtml}</div><div class="pg-tabsbar pg-tabsbar3 pg-tabsbar-1r"><div class="pg-tabs">${tabs}</div>${backInTable ? '' : backIco}</div><div class="pg-addz">${dates}${adds}${o.headExtra||''}</div>` : `<div class="pg-title">${titleHtml}</div>`}${bar3 ? '' : (o.headExtra||'')}${headTools}</div>
  ${one1 ? '' : bar3 ? `<div class="pg-tabsbar pg-tabsbar3 ${tabs ? '' : 'pg-tabsbar-notabs'}"><div class="pg-tabs">${tabs}</div><div class="pg-addz">${dates}${adds}${o.headExtra||''}</div></div>` : (tabs ? `<div class="pg-tabsbar"><div class="pg-tabs">${tabs}</div></div>` : '')}
  ${subTabs ? `<div class="pg-subtabs"><div class="pg-tabs">${subTabs}</div>${subTools ? `<div class="pg-subtools">${subTools}</div>` : ''}</div>` : ''}
  ${tools && !inTable && !inPivot && !subTools ? `<div class="pg-bar"><div class="pg-tools">${tools}</div></div>` : ''}
  ${body}`;
}
/* ابزارهای صفحه در نوار جدول، مثل پیش‌نمایش:
   راست: بازهٔ تاریخ، حالت نمایش (لیست/کانبان) و انتخاب‌گرهایی که «کدام داده» را عوض می‌کنند (فرایند، سال)
   چپ: جست‌وجو · فیلتر (همهٔ فیلترهای صفحه و ستون‌ها در یک پنل، با شمارهٔ فیلترهای فعال و برچسب زیر نوار) · ستون‌ها · ⋯ (پرینت و خروجی + بقیهٔ دکمه‌های صفحه) · صفحه‌بندی */
const DT_RIGHT_SELECTS = ['runsProc','rptSeller','calView','finBudYear','finRepYear','mkChYear','mkRepYear','cuRepYear'];
/* عنوان فیلترهای صفحه در پنل فیلتر (فیلترهای ستونی عنوان ستون را می‌گیرند) */
const DT_FILTER_LABELS = { tasksScope:'تسک‌های', calScope:'تسک‌های', finUnit:'واحد', invWh:'انبار', rptWh:'انبار', rptRef:'مرجع', rptStkWh:'انبار', actDept:'واحد', actOwner:'مسئول', meetDept:'واحد', auditUser:'کاربر' };
function dtPlaceTools(body, tools, key){
  const fkey = key || 'page';   /* جدول بی‌کلید (مثل تقویم): پنل فیلتر با کلید «page» باز و بسته می‌شود */
  /* فیلترهای ستونی جدول اگر صفحه خودش در ابزارها نگذاشته */
  const t = document.createElement('template'); t.innerHTML = tools;
  /* فیلترهای ستونی همیشه از دادهٔ همین رندر ساخته می‌شوند (نسخهٔ صفحه، اگر داده، کنار گذاشته می‌شود) */
  if(key && DT_COLS[key]){ [...t.content.children].forEach(n=>{ if(n.querySelector && n.querySelector(`button.pg-ctl[id^="pgsel-dtf_${key}_"]`)) n.remove(); });
    const f = document.createElement('template'); f.innerHTML = dtFilterSelectsHtml(key, DT_COLS[key]); t.content.append(...f.content.childNodes); }
  const right = [], filters = [], search = [], more = [], hidden = []; let pageExcel = '';
  const isActiveLabel = s => !!s && !/همه/.test(s);
  let active = [];
  [...t.content.childNodes].forEach(n=>{
    if(n.nodeType===3){ if(n.textContent.trim()) right.push(n.textContent); return; }
    if(n.nodeType!==1) return;
    const sel = n.querySelector && n.querySelector('button.pg-ctl[id^="pgsel-"]');
    const html = n.outerHTML;
    if(n.matches('label.pg-search') || n.querySelector('.pg-search')) search.push(html);
    else if(n.matches('.dt-views, .dt-right') || n.querySelector('.dt-datepop, .cal-quick') || /dateFilter|setRangeMode/.test(html) || (sel && DT_RIGHT_SELECTS.includes(sel.id.slice(6)))) right.push(html);
    else if(sel){
      const id = sel.id.slice(6), cm = id.match(/^dtf_(.+)_([^_]+)$/), col = cm && DT_COLS[cm[1]] ? DT_COLS[cm[1]].find(c=>c.id===cm[2]) : null;
      const title = col ? (col.label||'') : (DT_FILTER_LABELS[id]||'');
      filters.push(Object.assign(new String((title ? `<div class="dt-fp-l">${title}</div>` : '') + html), { rank: !col ? 0 : (typeof dtRangeKind==='function' && dtRangeKind(cm[1], col) ? 2 : 1) }));
      const l = sel.textContent.trim(); if(isActiveLabel(l)) active.push(title ? `${title}: ${l}` : l);
    }
    else if(n.matches('.inv-mode')){ filters.push(Object.assign(new String(html), { rank:0 })); const a = n.querySelector('button.on'); if(a && isActiveLabel(a.textContent)) active.push(a.textContent.trim()); }   /* دکمه‌های گروهیِ فیلتر (مثل باز / موفق / ازدست‌رفته) */
    else if(n.matches('.chip-filter, .sub-tabs, .chips') || n.querySelector('.chip-filter')){ filters.push(Object.assign(new String(html), { rank:0 })); const a = n.querySelector('.chip-filter.active') || (n.matches('.chip-filter.active') ? n : null); if(a && isActiveLabel(a.textContent)) active.push(a.textContent.trim()); }
    else if(n.matches('input[type="file"]') || n.style.display==='none') hidden.push(html);
    else if(n.matches('button, a')){
      const oc = n.getAttribute('onclick')||'';
      if(/^exportTablePdf\(/.test(oc)) return;   /* همان «خروجی PDF» منوی ⋯ */
      /* اکسل خود صفحه جای «اکسل» منوی اشتراک‌گذاری را می‌گیرد (دو بار نمی‌آید) */
      if(/اکسل/.test(n.getAttribute('title')||'') && /^دانلود/.test(n.getAttribute('title')||'')){ pageExcel = oc; return; }
      const label = n.getAttribute('title') || n.textContent.trim();
      const ico = n.querySelector('svg') ? n.querySelector('svg').outerHTML : '';
      more.push(`<button type="button" class="pg-select-item" onclick="state.dtMoreMenu=null;${oc.replace(/"/g,'&quot;')}">${ico}<span>${label}</span></button>`);
    }
    else right.push(html);
  });
  /* ترتیب فیلترها: اول دکمه‌ها و کشوهای خود صفحه (نوع فاکتور، وضعیت، …)، بعد فیلترهای انتخابیِ ستون‌ها، آخر بازه‌های تاریخ و مبلغ */
  filters.sort((a, b)=>(a.rank||0) - (b.rank||0));
  /* فیلترهای فعال در ردیف دوم نمی‌آیند (همه در یک ردیف): عددشان روی دکمهٔ فیلتر و فهرستشان در راهنمای همان دکمه */
  const fTitle = active.length ? 'فیلتر: ' + active.join('، ').replace(/"/g, '&quot;') : 'فیلتر';
  const fOpen = state.dtFilterMenu===fkey, fid = `dt-filt-${fkey}`;
  const fIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';
  const fBtn = filters.length ? `<button type="button" id="${fid}" class="dt-colbtn dt-filtbtn ${fOpen||active.length?'on':''}" title="${fTitle}" onclick="event.stopPropagation();dtToggleFilter('${fkey}')">${fIcon}${active.length ? `<b class="dt-badge">${fmtNum(active.length)}</b>` : ''}</button>
    ${fOpen ? `<div class="row-menu-panel dt-filterpanel" data-btn-id="${fid}" data-align-table="left" style="visibility:hidden" onclick="event.stopPropagation()"><div class="dt-colmenu-title"><span>فیلترها</span>${key && DT_COLS[key] && Object.keys(getTableState(key).filters||{}).some(k=>getTableState(key).filters[k] && getTableState(key).filters[k]!=='all') ? `<button type="button" class="dt-fp-clear" onclick="dtClearFilters('${key}')">پاک کردن فیلترها</button>` : ''}</div>${filters.map(f=>`<div class="dt-fp-row">${f}</div>`).join('')}</div>` : ''}` : '';
  if(pageExcel){ const gen = key ? `onclick="dtExportExcel('${key}')"` : null;
    if(gen && body.includes(gen)) body = body.replace(gen, ()=>`onclick="state.dtMoreMenu=null;${pageExcel.replace(/"/g,'&quot;')}"`);
    else more.push(`<button type="button" class="pg-select-item" onclick="state.dtMoreMenu=null;${pageExcel.replace(/"/g,'&quot;')}">${ICO.excelMin}<span>اکسل</span></button>`); }
  return body.replace('<!--DT_PAGE_TOOLS-->', ()=>right.join('') + hidden.join(''))
    .replace('<!--DT_TOOLS_SEP-->', ()=>right.length ? '<span class="dt-bar-sep"></span>' : '')
    .replace('<!--DT_SEARCH-->', ()=>search.join(''))
    .replace('<!--DT_FILTER-->', ()=>fBtn)
    .replace('<!--DT_MORE_ITEMS-->', ()=>more.length ? `<div class="pg-select-sep"></div>${more.join('')}` : '')
    .replace('<!--DT_CHIPS-->', '')
    .replace('<!--DT_HAS_MORE-->', ()=>more.length ? '1' : '');
}
/* توضیحات بالای اولین جدول (tf-note / de-hint) به زیر همان جدول می‌روند؛ جدول = جدول استاندارد، جدول چندستونی یا کارتی که جدول دارد */
function dtNotesUnder(body){
  const t = document.createElement('template'); t.innerHTML = body;
  const isTbl = k => k.matches('.dt-wrap, .pv-card, .xlsx-wrap') || !!k.querySelector('.dt-wrap, .xlsx-wrap, table.dt');
  const kids = [...t.content.children], tbl = kids.find(isTbl);
  if(!tbl) return body;
  let after = tbl;
  kids.slice(0, kids.indexOf(tbl)).filter(k=>k.matches('.tf-note, .de-hint') && !k.matches('.tf-keep')).forEach(n=>{ n.removeAttribute('style'); n.classList.add('tf-note', 'tf-note-under'); after.after(n); after = n; });
  return t.innerHTML;
}
/* نوار جدول برای اولین جدول چندستونی صفحه: همان جای‌نگهدارهای dentikTable، با پرینت و خروجی Excel همان جدول در منوی ⋯ */
function pvPlaceBar(body){
  const t = document.createElement('template'); t.innerHTML = body;
  const x = t.content.querySelector('.xlsx-wrap'); if(!x || x.closest('.dt-card, .pv-card, .modal')) return body;
  const open = state.dtMoreMenu==='pivot';
  const card = document.createElement('div'); card.className = 'pv-card';
  card.innerHTML = `<div class="dt-bar">${dtTitleHtml(undefined, null)}<div class="dt-bar-r"><!--DT_PAGE_TOOLS--><!--DT_TOOLS_SEP--><!--DT_SEARCH--><!--DT_FILTER-->
      <button type="button" id="dt-more-pivot" class="dt-colbtn" title="اشتراک‌گذاری: پرینت، اکسل" onclick="event.stopPropagation();state.dtMoreMenu=state.dtMoreMenu==='pivot'?null:'pivot';render()">${ICO.share}</button>
      ${open ? `<div class="row-menu-panel pg-select-menu dt-moremenu" data-align-table="left" data-btn-id="dt-more-pivot" style="visibility:hidden" onclick="event.stopPropagation()">
        <button type="button" class="pg-select-item" title="پرینت جدول" onclick="state.dtMoreMenu=null;pvPrint()">${ICO.print}<span>پرینت</span></button>
        <button type="button" class="pg-select-item" title="دانلود اکسل" onclick="state.dtMoreMenu=null;pvExcel()">${ICO.excelMin}<span>اکسل</span></button><!--DT_MORE_ITEMS--></div>` : ''}</div></div>`;
  x.before(card); card.appendChild(x);
  return t.innerHTML;
}
function pvTable(){ return document.querySelector('.pv-card table.xlsx'); }
function pvPrint(){ const tb = pvTable(); if(tb) printHtmlInPage(`<h3>${(document.querySelector('.pg-title')||{}).textContent||''}</h3>${tb.outerHTML}`); render(); }
function pvExcel(){
  const tb = pvTable(); render(); if(!tb) return;
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.table_to_book(tb, { raw:false }); XLSX.writeFile(wb, `dentik-${((document.querySelector('.pg-title')||{}).textContent||'report').trim()}.xlsx`);
}
function dtToggleFilter(key){ state.dtColMenu = null; state.dtMoreMenu = null; state.dtFilterMenu = state.dtFilterMenu===key ? null : key; render(); }
/* تب استاندارد: تنها سازندهٔ ردیف تب‌های صفحه — tabs = [[id, label], ...] */
function stdTabsHtml(tabs, active, setter){
  tabs = menuApplyTabs(tabs, setter);
  if(tabs.length && !tabs.some(t=>t[0]===active) && typeof window[setter]==='function') setTimeout(()=>window[setter](tabs[0][0]), 0);
  return tabs.map(([id,label])=>`<button class="chip-filter ${active===id?'active':''}" onclick="${setter}('${id}')">${label}</button>`).join('');
}
function hubRender(title, tabsHtml, subFn, inner){
  HUB_CTX = { title, tabs:tabsHtml, used:false, inner:inner||'append', subTabs:'' };
  let html;
  try{ html = subFn(); }
  finally{ var used = HUB_CTX.used; HUB_CTX = null; }
  return used ? html : pageShell({ title, tabs:tabsHtml, tools:'', body:stripPageTitle(html) });
}
function stripPageTitle(html){ return html.replace(/<div class="page-title-top">[\s\S]*?<\/div>/, ''); }
