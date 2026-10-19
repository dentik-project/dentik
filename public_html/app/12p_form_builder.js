/* ======================= فرم‌ساز (0056): ارتباطات › فرم‌ساز =======================
   کاربر فرم دلخواهش را اینجا می‌سازد (فیلدها، ظاهر، رفتار) و کد آن را در هر جای سایت می‌گذارد:
     <div class="dentik-form" data-form="کد"></div>   (به‌علاوهٔ اسکریپت DENTIK یک‌بار در سایت؛ در وردپرس: [dentik_form id="کد"])
   «فرم مشاوره» پیش‌فرض هم در همین فهرست است. پاسخ‌ها در «ارتباطات › سایت › فرم‌ها» می‌آیند و اگر فرم فیلد موبایل داشته باشد
   (و گزینهٔ ساخت فرصت روشن باشد) شخص و فرصت جدید با منشأ «سایت» ساخته می‌شود. رسم فرم در سایت: site.js (Shadow DOM). */
const FB_TYPES = [['text','متن کوتاه'], ['textarea','متن بلند'], ['mobile','موبایل'], ['email','ایمیل'], ['number','عدد'], ['select','لیست کشویی'], ['radio','تک‌گزینه‌ای'], ['checkbox','چندگزینه‌ای'], ['consent','تأیید / موافقت'], ['date','تاریخ']];
const FB_ROLES = [['', 'بدون نقش'], ['name', 'نام مشتری'], ['mobile', 'موبایل مشتری'], ['product', 'کالای مورد نظر']];
let FB = { defs:null, draft:null, busy:false, notReady:false };
const fbEsc = x => String(x===null||x===undefined ? '' : x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const fbHasOpts = t => t==='select' || t==='radio' || t==='checkbox';
const fbDefaults = () => ({ title:'', desc:'', button:'ارسال', success:'ثبت شد؛ سپاسگزاریم.', accent:'#111111', radius:12, theme:'light', createLead:true, redirect:'' });
function fbNewField(type){ return { id:'f' + Math.random().toString(36).slice(2, 8), type, label: (FB_TYPES.find(t=>t[0]===type)||['', 'فیلد'])[1], placeholder:'', help:'', required:false, role:'', options: fbHasOpts(type) ? ['گزینهٔ ۱', 'گزینهٔ ۲'] : [], optionsFrom:'', width:'full' }; }

async function fbLoad(){
  try{ const r = await api('site_form_defs_list'); if(r && r.ready===false){ FB.defs = []; FB.notReady = true; } else { FB.defs = (r||[]).map(d=>({ ...d, id:+d.id, active:+d.active===1, submissions:+d.submissions||0 })); FB.notReady = false; } }
  catch(e){ FB.defs = []; }
  if(!SITE.cfg) { try{ SITE.cfg = await api('site_settings_get'); }catch(e){ SITE.cfg = { error:e.message }; } }
  render();
}
function pageFormBuilder(){
  if(FB.defs===null){ fbLoad(); return pageShell({ title:'فرم‌ساز', body:'<div class="tf-note">در حال دریافت…</div>' }); }
  if(FB.draft) return fbEditorHtml();
  if(FB.notReady) return pageShell({ title:'فرم‌ساز', body:'<div class="tf-note">اول «به‌روزرسانی دیتابیس» را اجرا کنید (مایگریشن ۰۰۵۶).</div>' });
  const ed = perm('siteSettings.edit');
  const cols = [
    { id:'name', label:'فرم', align:'right', strong:true, filter:true, sort:d=>d.name, text:d=>d.name, cell:d=>`${fbEsc(d.name)}${d.settings && d.settings.builtin ? ' <span class="st-pill st-b">پیش‌فرض</span>' : ''}` },
    { id:'fields', label:'فیلدها', text:d=>(d.fields||[]).length, cell:d=>`<span class="num">${fmtNum((d.fields||[]).length)}</span>` },
    { id:'subs', label:'پاسخ‌ها', sort:d=>d.submissions, text:d=>d.submissions, cell:d=>`<span class="num">${fmtNum(d.submissions)}</span>` },
    { id:'code', label:'کد', text:d=>d.code, cell:d=>`<span class="num" dir="ltr">${fbEsc(d.code)}</span>` },
    { id:'active', label:'وضعیت', filter:'select', options:[['all','همه'],['on','فعال'],['off','غیرفعال']], match:(d, v)=>(d.active ? 'on' : 'off')===v, text:d=>d.active ? 'فعال' : 'غیرفعال', cell:d=>d.active ? '<span class="st-pill st-g">فعال</span>' : '<span class="st-pill st-n">غیرفعال</span>' },
    { id:'acts', label:'', noSort:true, text:()=>'', cell:d=>`<span class="fb-acts" onclick="event.stopPropagation()"><button type="button" class="sc-act" onclick="fbEdit(${d.id})">${ed ? 'ویرایش' : 'مشاهده'}</button><button type="button" class="sc-act" onclick="fbShowCode(${d.id})">کد</button>${ed ? `<button type="button" class="sc-act" onclick="fbDup(${d.id})">تکثیر</button>${d.settings && d.settings.builtin ? '' : `<button type="button" class="sc-act" onclick="fbDelete(${d.id})">حذف</button>`}` : ''}</span>` },
  ];
  return pageShell({ title:'فرم‌ساز', tableKey:'siteFormDefs', tools: `${ed ? '<button type="button" class="sc-act sc-act-main" onclick="fbNew()">+ فرم تازه</button>' : ''}${dtSearchBoxHtml('siteFormDefs', cols)}`, body:`
    ${dentikTable('siteFormDefs', { cols, list:FB.defs, emptyText:'فرمی ساخته نشده', rowClick:d=>`fbEdit(${d.id})` })}
    <div class="tf-note">هر فرم یک کد دارد؛ آن را در هر جای سایت بگذارید. پاسخ‌ها در «ارتباطات › سایت › فرم‌ها» می‌آیند و اگر فرم فیلد موبایل داشته باشد، شخص و فرصت تازه (منشأ «سایت») ساخته می‌شود.</div>` });
}
function fbNew(){ FB.draft = { id:0, code:'', name:'فرم جدید', active:true, builtin:false, fields:[fbNewField('text'), fbNewField('mobile')], settings:fbDefaults() };
  FB.draft.fields[0].label = 'نام و نام خانوادگی'; FB.draft.fields[0].role = 'name'; FB.draft.fields[0].required = true; FB.draft.fields[1].label = 'تلفن همراه'; FB.draft.fields[1].role = 'mobile'; FB.draft.fields[1].required = true; render(); }
function fbEdit(id){ const d = FB.defs.find(x=>x.id===id); if(!d) return; FB.draft = JSON.parse(JSON.stringify({ id:d.id, code:d.code, name:d.name, active:d.active, builtin:!!(d.settings||{}).builtin, fields:d.fields||[], settings:{ ...fbDefaults(), ...(d.settings||{}) } })); render(); }
function fbShowCode(id){ fbEdit(id); setTimeout(()=>{ const el = document.getElementById('fb-code'); if(el) el.scrollIntoView({ behavior:'smooth', block:'center' }); }, 60); }
function fbDup(id){ fbEdit(id); const d = FB.draft; d.id = 0; d.code = ''; d.builtin = false; d.name = d.name + ' (کپی)'; d.settings.builtin = false; d.fields.forEach(f=>{ if(f.optionsFrom==='products'){ const p = (SITE.cfg && SITE.cfg.products) || []; f.options = p.slice(); f.optionsFrom = ''; } }); render(); }
function fbBack(){ FB.draft = null; render(); }
async function fbDelete(id){
  const d = FB.defs.find(x=>x.id===id); if(!d || !await dkConfirm(`فرم «${d.name}» حذف شود؟ کدی که در سایت گذاشته‌اید دیگر کار نمی‌کند (پاسخ‌های ثبت‌شده می‌مانند).`)) return;
  try{ await api('site_form_def_delete', {method:'POST', body:{ id }}); showToast('حذف شد'); FB.defs = null; render(); }catch(e){ alert(e.message||'خطا'); }
}
/* ---- ویرایش پیش‌نویس بدون رسم دوبارهٔ همهٔ صفحه (تایپ نباید فوکوس را از دست بدهد) ---- */
function fbSet(k, v){ FB.draft[k] = v; fbPreview(); }
function fbSetS(k, v){ FB.draft.settings[k] = v; fbPreview(); }
function fbSetF(i, k, v){ FB.draft.fields[i][k] = v; fbPreview(); }
function fbSetOpts(i, v){ FB.draft.fields[i].options = v.split('\n').map(x=>x.trim()).filter(Boolean); fbPreview(); }
function fbAdd(type){ FB.draft.fields.push(fbNewField(type)); render(); setTimeout(()=>{ const el = document.querySelector('.fb-field:last-child .fb-label'); if(el){ el.focus(); el.select(); } }, 30); }
function fbDelF(i){ FB.draft.fields.splice(i, 1); render(); }
function fbMove(i, d){ const a = FB.draft.fields, j = i + d; if(j<0 || j>=a.length) return; [a[i], a[j]] = [a[j], a[i]]; render(); }
function fbType(i, t){ const f = FB.draft.fields[i]; f.type = t; if(fbHasOpts(t) && !(f.options||[]).length && f.optionsFrom!=='products') f.options = ['گزینهٔ ۱', 'گزینهٔ ۲']; if(t==='mobile') f.role = f.role || 'mobile'; render(); }
function fbCopy(id){ const el = document.getElementById(id); if(!el) return; el.select(); try{ navigator.clipboard.writeText(el.value).then(()=>showToast('کپی شد')).catch(()=>{ document.execCommand('copy'); showToast('کپی شد'); }); }catch(e){ document.execCommand('copy'); showToast('کپی شد'); } }
async function fbSave(){
  const d = FB.draft; if(!d || FB.busy) return;
  const btn = document.getElementById('fb-save'); FB.busy = true; if(btn){ btn.disabled = true; btn.classList.add('is-busy'); btn.textContent = 'در حال ذخیره…'; }
  try{
    const r = await api('site_form_def_save', {method:'POST', body:{ id:d.id, name:d.name, active:d.active, fields:d.fields, settings:d.settings }});
    showToast('✓ فرم ذخیره شد'); const keep = r.id || d.id; FB.defs = null; FB.draft = null; FB.busy = false; await fbLoad(); fbEdit(keep);
  }catch(e){ FB.busy = false; if(btn){ btn.disabled = false; btn.classList.remove('is-busy'); btn.textContent = 'ذخیره'; } alert(e.message||'خطا در ذخیره'); }
}
/* ---- پیش‌نمایش (شبیه فرمی که در سایت رسم می‌شود) ---- */
function fbPreviewHtml(d){
  const S = d.settings, prods = (SITE.cfg && SITE.cfg.products) || [];
  const fld = f=>{
    const opts = f.optionsFrom==='products' ? prods : (f.options||[]), req = f.required ? '<span class="fbp-r">*</span>' : '', lab = f.label ? `<label class="fbp-l">${fbEsc(f.label)}${req}</label>` : '', ph = fbEsc(f.placeholder||'');
    let c = '';
    if(f.type==='textarea') c = `<textarea placeholder="${ph}" rows="3"></textarea>`;
    else if(f.type==='select') c = `<select><option>${ph || 'انتخاب کنید'}</option>${opts.map(o=>`<option>${fbEsc(o)}</option>`).join('')}</select>`;
    else if(f.type==='radio' || f.type==='checkbox') c = opts.map(o=>`<label class="fbp-o"><input type="${f.type}" disabled/>${fbEsc(o)}</label>`).join('');
    else if(f.type==='consent') return `<div class="fbp-w ${f.width==='half' ? 'h' : ''}"><label class="fbp-o"><input type="checkbox" disabled/>${fbEsc(f.label)}${req}</label></div>`;
    else c = `<input type="${f.type==='date' ? 'date' : 'text'}" placeholder="${ph}" ${f.type==='mobile' || f.type==='email' || f.type==='number' ? 'dir="ltr" style="text-align:right"' : ''}/>`;
    return `<div class="fbp-w ${f.width==='half' ? 'h' : ''}">${lab}${c}${f.help ? `<div class="fbp-h">${fbEsc(f.help)}</div>` : ''}</div>`;
  };
  return `<div class="fbp ${S.theme==='dark' ? 'dark' : ''}" style="--acc:${fbEsc(S.accent)};--rad:${+S.radius||0}px">
    ${S.title ? `<h3>${fbEsc(S.title)}</h3>` : ''}${S.desc ? `<p class="fbp-d">${fbEsc(S.desc)}</p>` : ''}
    <div class="fbp-g">${d.fields.map(fld).join('') || '<div class="fin-dim">فیلدی نیست</div>'}</div>
    <button type="button" class="fbp-b">${fbEsc(S.button||'ارسال')}</button></div>`;
}
function fbPreview(){ const el = document.getElementById('fb-preview'); if(el && FB.draft) el.innerHTML = fbPreviewHtml(FB.draft); }
function fbCodesHtml(d){
  if(!d.id) return '<div class="tf-note">بعد از اولین ذخیره، لینک و کد این فرم ساخته می‌شود.</div>';
  const c = SITE.cfg || {}, base = location.origin + location.pathname.replace(/[^/]*$/, ''), link = `${base}form.php?c=${d.code}`;
  const iframe = `<iframe src="${link}&e=1" id="dkf-${d.code}" style="width:100%;border:0;min-height:380px" loading="lazy" title="${fbEsc(d.name)}"></iframe>\n<\x73cript>window.addEventListener('message',function(e){var d=e.data;if(d&&d.dentikForm==='height'&&d.code==='${d.code}'){var f=document.getElementById('dkf-${d.code}');if(f)f.style.height=d.h+'px';}});<\/script>`;
  const adv = `<div class="dentik-form" data-form="${d.code}"></div>` + (c.key ? `\n<\x73cript src="${base}site.php?action=js" data-key="${c.key}" defer><\/script>` : '');
  const box = (id, label, val, rows, hint) => `<div class="field"><label>${label}</label><textarea readonly id="${id}" class="st-code" rows="${rows}" onclick="this.select()">${fbEsc(val)}</textarea>${hint ? `<div class="de-hint">${hint}</div>` : ''}<button type="button" class="sc-act" onclick="fbCopy('${id}')">کپی</button></div>`;
  return `<div id="fb-code"><div class="tf-note" style="margin:0 0 10px">فرم روی خود دنتیک ساخته و نمایش داده می‌شود؛ روی سایت مقصد فقط یک لینک یا یک iframe می‌گذارید (بدون اسکریپت و بدون تنظیم دامنه).</div>
    ${box('fb-c0', 'لینک فرم (برای شبکه‌های اجتماعی، پیامک، QR و ...)', link, 1, `<a class="cust-link" href="${link}" target="_blank" rel="noopener">باز کردن صفحهٔ فرم ↗</a>`)}
    ${box('fb-c1', 'کد جاسازی در صفحه (iframe با ارتفاع خودکار)', iframe, 4, 'در وردپرس: بلوک «HTML سفارشی» یا هر ویرایشگر؛ در المنتور: ویجت HTML.')}
    ${box('fb-c2', 'کد کوتاه وردپرس (افزونهٔ DENTIK Connect نسخهٔ ۱٫۴ به بالا)', `[dentik_form id="${d.code}"]`, 1, '')}
    <details style="margin-top:6px"><summary class="fin-dim" style="cursor:pointer;font-size:12px">روش پیشرفته: رسم مستقیم داخل صفحه با اسکریپت (نیاز به «دامنه‌های سایت» و کلید)</summary>${box('fb-c3', 'کد اسکریپتی', adv, c.key ? 3 : 1, c.key ? '' : 'کلید سایت را از «تنظیمات › ارتباطات › سایت» بگیرید.')}</details></div>`;
}
function fbFieldHtml(f, i, n){
  const opt = fbHasOpts(f.type), prod = f.optionsFrom==='products';
  return `<div class="fb-field">
    <div class="fb-fh"><select class="fb-type" onchange="fbType(${i}, this.value)">${FB_TYPES.map(([v, l])=>`<option value="${v}" ${f.type===v ? 'selected' : ''}>${l}</option>`).join('')}</select>
      <input class="fb-label" value="${fbEsc(f.label)}" placeholder="عنوان فیلد" oninput="fbSetF(${i}, 'label', this.value)"/>
      <label class="fb-req"><input type="checkbox" ${f.required ? 'checked' : ''} onchange="fbSetF(${i}, 'required', this.checked)"/> الزامی</label>
      <span class="fb-mv"><button type="button" title="بالا" ${i===0 ? 'disabled' : ''} onclick="fbMove(${i}, -1)">▲</button><button type="button" title="پایین" ${i===n-1 ? 'disabled' : ''} onclick="fbMove(${i}, 1)">▼</button><button type="button" class="x" title="حذف" onclick="fbDelF(${i})">✕</button></span></div>
    <div class="fb-fb">
      ${f.type==='consent' ? '' : `<input value="${fbEsc(f.placeholder)}" placeholder="متن راهنمای داخل فیلد (اختیاری)" oninput="fbSetF(${i}, 'placeholder', this.value)"/>`}
      <input value="${fbEsc(f.help)}" placeholder="توضیح زیر فیلد (اختیاری)" oninput="fbSetF(${i}, 'help', this.value)"/>
      <select onchange="fbSetF(${i}, 'width', this.value)"><option value="full" ${f.width!=='half' ? 'selected' : ''}>تمام‌عرض</option><option value="half" ${f.width==='half' ? 'selected' : ''}>نیم‌عرض</option></select>
      <select title="این فیلد برای ساخت شخص و فرصت چه نقشی دارد" onchange="fbSetF(${i}, 'role', this.value)">${FB_ROLES.map(([v, l])=>`<option value="${v}" ${f.role===v ? 'selected' : ''}>${l}</option>`).join('')}</select>
    </div>
    ${opt ? (prod ? `<div class="de-hint">گزینه‌ها از «کالای مورد نظر شما» در «تنظیمات › ارتباطات › سایت» گرفته می‌شود.</div>` : `<textarea class="fb-opts" rows="3" placeholder="هر گزینه در یک خط" oninput="fbSetOpts(${i}, this.value)">${fbEsc((f.options||[]).join('\n'))}</textarea>`) : ''}
  </div>`;
}
function fbEditorHtml(){
  const d = FB.draft, S = d.settings, ed = perm('siteSettings.edit'), dis = ed ? '' : 'disabled';
  const sf = (label, k, ph) => `<div class="field"><label>${label}</label><input ${dis} value="${fbEsc(S[k])}" placeholder="${ph||''}" oninput="fbSetS('${k}', this.value)"/></div>`;
  return pageShell({ title:'فرم‌ساز', body:`<div class="fb-wrap tf-clean">
    <div class="fb-top"><button type="button" class="sc-act" onclick="fbBack()">← فرم‌ها</button>
      <input class="fb-name" ${dis} value="${fbEsc(d.name)}" placeholder="نام فرم" oninput="fbSet('name', this.value)"/>
      <label class="fb-req"><input type="checkbox" ${d.active ? 'checked' : ''} ${dis} onchange="FB.draft.active=this.checked"/> فعال</label>
      ${ed ? `<button type="button" id="fb-save" class="sc-act sc-act-main" onclick="fbSave()">ذخیره</button>` : ''}</div>
    ${d.builtin ? '<div class="tf-note">این «فرم مشاوره» پیش‌فرض است؛ گزینه‌های «کالای مورد نظر» از تنظیمات سایت می‌آید. برای فرم کاملاً دلخواه، از «تکثیر» استفاده کنید.</div>' : ''}
    <div class="fb-cols">
      <div class="fb-left">
        <div class="settings-h" style="margin:0 0 8px">فیلدها</div>
        ${d.fields.map((f, i)=>fbFieldHtml(f, i, d.fields.length)).join('')}
        ${ed ? `<div class="fb-add"><span class="fin-dim">افزودن:</span>${FB_TYPES.map(([v, l])=>`<button type="button" class="sc-act" onclick="fbAdd('${v}')">+ ${l}</button>`).join('')}</div>` : ''}
      </div>
      <div class="fb-right">
        <div class="settings-h" style="margin:0 0 8px">پیش‌نمایش</div>
        <div class="fb-prevbox ${S.theme==='dark' ? 'dark' : ''}"><div id="fb-preview">${fbPreviewHtml(d)}</div></div>
        <div class="settings-h" style="margin:16px 0 8px">ظاهر و رفتار</div>
        ${sf('عنوان بالای فرم', 'title', 'مثلاً مشاورهٔ رایگان')}${sf('توضیح زیر عنوان', 'desc', '')}
        <div class="co-grid">${sf('متن دکمه', 'button', 'ارسال')}${sf('پیام بعد از ارسال', 'success', '')}</div>
        <div class="co-grid">
          <div class="field"><label>رنگ دکمه و تأکید</label><input type="color" ${dis} value="${fbEsc(S.accent)}" style="height:40px;padding:4px" oninput="fbSetS('accent', this.value)"/></div>
          <div class="field"><label>گردی گوشه‌ها: <b id="fb-rv" class="num">${fmtNum(S.radius)}</b></label><input type="range" min="0" max="28" ${dis} value="${+S.radius||0}" oninput="document.getElementById('fb-rv').textContent=faDigits(this.value);fbSetS('radius', +this.value)"/></div>
          <div class="field"><label>پوسته</label><select ${dis} onchange="fbSetS('theme', this.value);render()"><option value="light" ${S.theme==='light' ? 'selected' : ''}>روشن</option><option value="dark" ${S.theme==='dark' ? 'selected' : ''}>تیره</option><option value="auto" ${S.theme==='auto' ? 'selected' : ''}>خودکار (مثل دستگاه)</option></select></div>
        </div>
        <label class="ts-row"><input type="checkbox" ${S.createLead ? 'checked' : ''} ${dis} onchange="fbSetS('createLead', this.checked)"/> هر ارسال، شخص و فرصت تازه بسازد (فیلد «موبایل مشتری» لازم است)</label>
        ${sf('بعد از ارسال به این آدرس برود (اختیاری)', 'redirect', 'https://…')}
        <div class="settings-h" style="margin:16px 0 8px">کد نصب</div>
        ${fbCodesHtml(d)}
      </div></div></div>` });
}
function fbWatch(){ return null; }
/* ثبت در منو: ارتباطات › فرم‌ساز */
if(typeof DOMAINS!=='undefined' && DOMAINS.comm){
  DOMAINS.comm.tabs.push(['builder', 'فرم‌ساز', ()=>perm('siteSettings.view') || perm('siteForm.view'), 'site', ()=>{ if(HUB_CTX) HUB_CTX.subTabs = ''; return pageFormBuilder(); }]);
}
