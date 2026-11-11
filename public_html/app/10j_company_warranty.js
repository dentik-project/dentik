/* ======================= اطلاعات شرکت، پرینت فاکتور و گارانتی (0026) =======================
   - تنظیمات › اطلاعات شرکت: فروشندهٔ «حقیقی» (فاکتور نوع اول، بدون ارزش افزوده — پیش‌فرض) و «حقوقی» (فاکتور نوع دوم، مشمول ارزش افزوده).
   - پرینت فاکتور: پیش از پرینت، فروشنده و خریدار از همین اطلاعات و پروندهٔ مشتری پر می‌شوند و قابل ویرایش‌اند (برای پرینت دوباره ذخیره می‌شوند).
   - گارانتی: انواع گارانتی (مدت و شرایط)؛ هر ردیف فروش می‌تواند یک گارانتی بگیرد که از تاریخ فاکتور شروع می‌شود و کارتش با فاکتور پرینت می‌شود. */
let APP_SET = { loaded:false, loading:false };
function appSettings(){
  if(!APP_SET.loaded && !APP_SET.loading){ APP_SET.loading = true; api('app_settings_get').then(d=>{ APP_SET = Object.assign({ loaded:true, loading:false }, d||{}); render(); }).catch(()=>{ APP_SET = { loaded:true, loading:false }; }); }
  return APP_SET;
}
const coEsc = x => String(x===null||x===undefined ? '' : x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const CO_FIELDS = {
  personal: [['name','نام فروشنده'],['nationalId','کد ملی'],['economicCode','کد اقتصادی'],['phone','تلفن'],['postal','کد پستی'],['address','نشانی']],
  legal: [['name','نام شرکت'],['nationalId','شناسهٔ ملی'],['economicCode','کد اقتصادی'],['regNo','شمارهٔ ثبت'],['phone','تلفن'],['postal','کد پستی'],['address','نشانی']],
};
const BUYER_FIELDS = [['name','نام خریدار'],['nationalId','کد ملی / شناسهٔ ملی'],['economicCode','کد اقتصادی'],['phone','تلفن'],['postal','کد پستی'],['address','نشانی']];
const canCompany = () => perm('company.edit');

/* ---- تنظیمات › اطلاعات شرکت ---- */
function settingsCompanyHtml(){
  const S = appSettings(); if(!S.loaded) return '<div class="card card-pad" style="color:var(--ink-faint)">در حال خواندن…</div>';
  if(S.ready===false) return '<div class="card card-pad">اول به‌روزرسانی دیتابیس (۰۰۲۶) را از تنظیمات › دیتابیس اجرا کنید.</div>';
  const c = S.company || {}, ro = !canCompany();
  const block = (kind, title, hint) => `<div class="settings-h" style="margin-bottom:4px">${title}</div><div class="de-hint" style="margin-bottom:10px">${hint}</div>
    <div class="co-grid">${CO_FIELDS[kind].map(([k, l])=>`<div class="field ${k==='address'?'co-wide':''}"><label>${l}</label><input id="co-${kind}-${k}" value="${coEsc((c[kind]||{})[k])}" ${ro?'disabled':''}/></div>`).join('')}</div>`;
  return `<div class="card card-pad" style="max-width:820px">
    ${block('personal', 'فروشندهٔ حقیقی — فاکتور نوع اول (پیش‌فرض)', 'فاکتور بدون ارزش افزوده با این مشخصات پرینت می‌شود.')}
    <div style="height:18px"></div>
    ${block('legal', 'شرکت (حقوقی) — فاکتور نوع دوم', 'فاکتوری که مالیات بر ارزش افزوده دارد با مشخصات حقوقی شرکت پرینت می‌شود.')}
    <div style="height:18px"></div>
    <div class="field"><label>متن پایین فاکتور</label><textarea id="co-footer" ${ro?'disabled':''} placeholder="مثلاً: کالای فروخته‌شده تا ۷ روز با فاکتور قابل تعویض است.">${coEsc(c.footer)}</textarea></div>
    ${ro ? '' : `<div style="display:flex;gap:8px;margin-top:10px"><button class="btn" onclick="saveCompanySettings()">ثبت</button></div>`}
  </div>`;
}
async function saveCompanySettings(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const val = { footer: v('co-footer') };
  ['personal','legal'].forEach(kind=>{ val[kind] = {}; CO_FIELDS[kind].forEach(([k])=>{ val[kind][k] = v(`co-${kind}-${k}`).trim(); }); });
  try{ await api('app_settings_save', {method:'POST', body:{ key:'company', value:val }}); APP_SET.company = val; showToast('اطلاعات شرکت ثبت شد'); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}

/* ---- گارانتی‌ها ---- */
let WARRANTIES = [], WARRANTIES_LOADED = false;
async function loadWarranties(){ try{ WARRANTIES = (await api('warranties_list')||[]).map(w=>({ id:+w.id, title:w.title||'', months:+w.months||0, terms:w.terms||'', categories:String(w.categories||'').split(',').filter(Boolean), active:+w.active===1 })); }catch(e){ WARRANTIES = []; } WARRANTIES_LOADED = true; }
function warrantiesEnsure(){ if(!WARRANTIES_LOADED && !WARRANTIES.loading){ WARRANTIES.loading = true; loadWarranties().then(render); } return WARRANTIES; }
const warrantyById = id => WARRANTIES.find(w=>w.id===+id) || null;
/* گارانتی پیش‌فرض یک کالا: اولین گارانتی فعالی که دستهٔ کالا را دارد */
function warrantyForProduct(pid){
  const p = PRODUCTS.find(x=>String(x.id)===String(pid)); if(!p) return null;
  return WARRANTIES.find(w=>w.active && w.categories.includes(p.category||'')) || null;
}
/* تاریخ شمسی + n ماه */
function jAddMonths(y, m, d, n){
  const mi = MONTHS.indexOf(m); if(mi<0) return null;
  const t = parseFa(y)*12 + mi + n, ny = Math.floor(t/12), nm = t%12;
  const len = nm<6 ? 31 : nm<11 ? 30 : 29;
  return { year:faDigits(String(ny)), month:MONTHS[nm], day:faDigits(String(Math.min(Math.max(1, parseFa(d)||1), len))) };
}
/* گارانتی‌های صادرشده: هر ردیف فروش که گارانتی دارد */
function issuedWarranties(){
  const t = getCurrentPersianYMD(), today = finKey(t.year, t.month, t.day);
  return SALE_ITEMS.filter(i=>i.warrantyId).map(i=>{
    const s = saleById(i.saleId), w = warrantyById(i.warrantyId); if(!s || s.docType!=='invoice') return null;
    const end = jAddMonths(s.year, s.month, s.day, w ? w.months : 0), endKey = end ? finKey(end.year, end.month, end.day) : 0;
    return { id:i.id, item:i, sale:s, w, start:{ year:s.year, month:s.month, day:s.day }, startKey:finKey(s.year, s.month, s.day), end, endKey, active: endKey>=today,
      left: end ? Math.round((mkDayNum(end.year, end.month, end.day) - mkDayNum(t.year, t.month, t.day))) : 0 };
  }).filter(Boolean);
}
function pageWarrantiesTab(){
  warrantiesEnsure();
  const list = issuedWarranties().sort((a, b)=>b.startKey-a.startKey || b.id-a.id);
  const cols = [
    { id:'no', label:'فاکتور', sort:r=>+saleNo(r.sale), text:r=>saleNo(r.sale), cell:r=>`<span class="num">${faDigits(saleNo(r.sale))}</span>` },
    { id:'customer', label:'مشتری', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.sale.customerName, text:r=>r.sale.customerName||'', cell:r=>customerLinkHtml(r.sale.customerId, r.sale.customerName) },
    { id:'product', label:'کالا', align:'right', keepDigits:true, filter:true, text:r=>r.item.productName, cell:r=>coEsc(r.item.productName) },
    { id:'serial', label:'سریال', keepDigits:true, filter:true, text:r=>r.item.serial, cell:r=>r.item.serial ? `<span class="num">${coEsc(r.item.serial)}</span>` : '—' },
    { id:'warranty', label:'گارانتی', filter:'select', options:[['all','همه'], ...WARRANTIES.map(w=>[String(w.id), w.title])], match:(r,v)=>String(r.item.warrantyId)===v, text:r=>r.w ? r.w.title : '', cell:r=>r.w ? coEsc(r.w.title) : '—' },
    { id:'start', label:'شروع', sort:r=>r.startKey, text:r=>fmtDateShort(r.start.day, r.start.month, r.start.year), cell:r=>`<span class="num">${fmtDateShort(r.start.day, r.start.month, r.start.year)}</span>` },
    { id:'end', label:'پایان', sort:r=>r.endKey, text:r=>r.end ? fmtDateShort(r.end.day, r.end.month, r.end.year) : '', cell:r=>r.end ? `<span class="num">${fmtDateShort(r.end.day, r.end.month, r.end.year)}</span>` : '—' },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['active','فعال'],['soon','کمتر از ۳۰ روز مانده'],['expired','منقضی']],
      match:(r,v)=> v==='active' ? r.active : v==='expired' ? !r.active : r.active && r.left<=30, sort:r=>r.left, text:r=>r.active ? 'فعال' : 'منقضی',
      cell:r=>r.active ? stPill(`فعال · ${fmtNum(r.left)} روز`, r.left<=30 ? 'a' : 'g') : stPill('منقضی','r') },
  ];
  const canDef = perm('warranty.edit') || (state.authUser && state.authUser.roleId==='admin');
  return pageShell({ title:'گارانتی', tableKey:'warranties', tools:`${dtSearchBoxHtml('warranties', cols)}${canDef ? `<button class="btn" onclick="openWarrantyTypes()">+ تعریف گارانتی</button>` : ''}`, body:`
    ${dentikTable('warranties', { cols, list, emptyText: WARRANTIES.length ? 'هنوز گارانتی‌ای روی فاکتوری ثبت نشده' : 'اول از «+» نوع گارانتی‌ها را تعریف کنید؛ بعد در فرم فروش برای هر ردیف گارانتی انتخاب می‌شود', rowClick:r=>`openSaleDetailModal(${r.sale.id})` })}
    <div class="tf-note">گارانتی هر کالا در فرم فروش (ستون «گارانتی») انتخاب می‌شود و از تاریخ فاکتور شروع می‌شود؛ کارت گارانتی با شرایطش همراه فاکتور پرینت می‌شود.</div>` });
}
/* فرم انواع گارانتی: فهرست چپ، ویرایش راست */
function openWarrantyTypes(){ warrantiesEnsure(); state.warForm = { id: WARRANTIES[0] ? WARRANTIES[0].id : 'new' }; render(); }
function closeWarrantyTypes(){ state.warForm = null; render(); }
function warrantyPick(id){ state.warForm = { id }; sfForgetInputs('closeWarrantyTypes'); render(); }
function warrantyTypesHtml(){
  const f = state.warForm; if(!f) return '';
  const w = f.id==='new' ? null : warrantyById(f.id);
  const cats = [...new Set(PRODUCTS.map(p=>p.category).filter(Boolean))].sort((a, b)=>a.localeCompare(b, 'fa'));
  const sel = w ? w.categories : [];
  return stdFormHtml({ entity:'گارانتی', isEdit:!!w, name: w ? w.title : '', width:760, noPrint:true, stayOpen:true, onSave:'saveWarrantyType()', onClose:'closeWarrantyTypes',
    onDelete: w ? `deleteWarrantyType(${w.id})` : null, body:`<div class="war-wrap">
      <div class="war-list">${WARRANTIES.map(x=>`<button type="button" class="${w && w.id===x.id ? 'on' : ''} ${x.active?'':'off'}" onclick="warrantyPick(${x.id})"><b>${coEsc(x.title)}</b><span class="num">${fmtNum(x.months)} ماه</span></button>`).join('')}
        <button type="button" class="war-new ${!w?'on':''}" onclick="warrantyPick('new')">+ گارانتی تازه</button></div>
      <div class="war-edit">
        <div class="sf-row"><div class="field"><label>عنوان</label><input id="war-title" value="${coEsc(w ? w.title : '')}" placeholder="مثلاً: گارانتی ۱۲ ماههٔ موتور و باتری"/></div>
          <div class="field" style="max-width:120px"><label>مدت (ماه)</label><input id="war-months" inputmode="numeric" value="${w ? fmtNum(w.months) : '۱۲'}"/></div></div>
        <div class="field"><label>شرایط گارانتی (روی کارت گارانتی پرینت می‌شود)</label><textarea id="war-terms" style="min-height:170px" placeholder="هر بند در یک خط…">${coEsc(w ? w.terms : '')}</textarea></div>
        <div class="field"><label>پیشنهاد خودکار برای دسته‌های</label><div class="mk-checks">${cats.map(c=>`<label><input type="checkbox" name="war-cat" value="${coEsc(c)}" ${sel.includes(c)?'checked':''}/> ${coEsc(c)}</label>`).join('') || '<span class="fin-dim">دسته‌ای نیست</span>'}</div></div>
        <label class="ts-row"><input type="checkbox" id="war-active" ${!w || w.active ? 'checked' : ''}/> فعال (در فرم فروش قابل انتخاب)</label>
      </div></div>` });
}
async function saveWarrantyType(){
  const f = state.warForm; if(!f) return true;
  const v = id => (document.getElementById(id)||{}).value || '';
  const body = { id: f.id==='new' ? 0 : f.id, title:v('war-title').trim(), months:parseFa(v('war-months')), terms:v('war-terms'),
    categories:[...document.querySelectorAll('input[name="war-cat"]:checked')].map(i=>i.value), active: !!(document.getElementById('war-active')||{}).checked };
  if(!body.title){ alert('عنوان گارانتی را بنویسید.'); return; }
  try{ const r = await api('warranties_save', {method:'POST', body}); await loadWarranties(); state.warForm = { id: r && r.id ? +r.id : f.id }; sfForgetInputs('closeWarrantyTypes'); showToast('گارانتی ثبت شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteWarrantyType(id){
  if(!await dkConfirm('این گارانتی حذف شود؟ (اگر روی فاکتوری ثبت شده باشد فقط غیرفعال می‌شود)')) return;
  try{ const r = await api('warranties_delete', {method:'POST', body:{id}}); await loadWarranties(); state.warForm = { id: WARRANTIES[0] ? WARRANTIES[0].id : 'new' }; showToast(r && r.deactivated ? 'غیرفعال شد' : 'حذف شد'); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* انتخاب گارانتی در ردیف فروش */
function saleWarrantySelectHtml(idx, it){
  warrantiesEnsure();
  const opts = WARRANTIES.filter(w=>w.active || String(w.id)===String(it.warrantyId||''));
  return `<select id="sale-item-${idx}-war" class="inv-in ip-war" data-no-value-restore title="گارانتی" onchange="saleWarrantyPicked(this)"><option value="">—</option>${opts.map(w=>`<option value="${w.id}" ${String(w.id)===String(it.warrantyId||'')?'selected':''}>${coEsc(w.title)}</option>`).join('')}</select>`;
}

/* ---- پرینت فاکتور: پنجرهٔ پیش از پرینت (نوع، فروشنده، خریدار) ---- */
function openSalePrint(id, mode){
  const s = saleById(id); if(!s) return;
  appSettings(); warrantiesEnsure();
  state.salePrint = { id:s.id, mode: mode==='pdf' ? 'pdf' : 'print' };
  sfForgetInputs('closeSalePrint'); render();
}
function closeSalePrint(){ state.salePrint = null; state.salePrintMeta = null; state.invPrintDraft = null; state.invPrintDirty = false; render(); }
function salePrintMeta(s){
  let m = null; try{ m = s.printMeta ? JSON.parse(s.printMeta) : null; }catch(e){}
  const taxed = saleCfgOf(s).taxOn, kind = m && m.kind ? m.kind : (taxed ? 'legal' : 'personal');
  const co = (appSettings().company || {})[kind] || {};
  const c = custById(s.customerId) || {};
  const addr = String(c.address||'').trim(), city = String(c.city||'').trim();
  /* مقدارهای ذخیره‌شدهٔ پرینت قبلی فقط وقتی پر باشند جای اطلاعات شرکت/پروندهٔ مشتری را می‌گیرند (خانهٔ خالیِ پرینت قبلی، اطلاعات تازه را پاک نمی‌کند) */
  const filled = o => Object.fromEntries(Object.entries(o||{}).filter(([, v])=>String(v||'').trim()));
  const buyer = Object.assign({ name: c.company ? `${c.company}${c.name ? ' — '+c.name : ''}` : (s.customerName||c.name||''), nationalId:c.nationalId||'', economicCode:'', phone:c.phone||'', postal:'',
    address: city && addr && !addr.includes(city) ? `${city}، ${addr}` : (addr || city) }, filled(m && m.buyer));
  const seller = Object.assign({}, co, filled(m && m.kind===kind && m.seller));
  return { kind, seller, buyer, warranty: m && m.warranty===false ? false : true };
}
/* ---- تنظیمات پرینت فاکتور (یک جا، داخل همین پنجرهٔ پرینت) ----
   برای همهٔ فاکتورها در app_settings «invoicePrint»: چه چیزهایی پرینت شود، لوگو، تصویر امضا و مهر، اندازهٔ کاغذ.
   کارشناس فروش فقط «نوع فاکتور» و «پرینت» را می‌بیند؛ این بخش فقط برای کسی است که دسترسی قالب پرینت را دارد و بسته باز می‌شود. */
const INV_PRINT_SHOW = [['logo','لوگو'],['seller','مشخصات فروشنده'],['buyer','مشخصات خریدار'],['serial','سریال و گارانتی زیر هر ردیف'],['disc','ستون تخفیف'],['tax','ستون مالیات'],
  ['words','مبلغ به حروف'],['note','توضیحات فاکتور'],['owner','نام کارشناس فروش'],['sign','امضا و مهر'],['footer','متن پایین فاکتور'],['warranty','متن گارانتی (و کارت گارانتی در فرم گارانتی)']];
const INV_PRINT_DEF = { show:{ logo:1, seller:1, buyer:1, serial:1, disc:1, tax:1, words:1, note:1, owner:0, sign:1, footer:1, warranty:1 }, logo:'', sign:'', stamp:'', paper:'A4' };
function invPrintCfg(){ const c = appSettings().invoicePrint || {}; return Object.assign({}, INV_PRINT_DEF, c, { show:Object.assign({}, INV_PRINT_DEF.show, c.show||{}) }); }
const canPrintCfg = () => canEditInvoiceTpl() || canCompany();
/* پیش‌نویس تنظیمات تا «ثبت تنظیمات پرینت» */
const invPrintDraft = () => state.invPrintDraft || (state.invPrintDraft = JSON.parse(JSON.stringify(invPrintCfg())));
function invPrintToggle(k){ const d = invPrintDraft(); d.show[k] = d.show[k] ? 0 : 1; state.invPrintDirty = true; state.salePrintMeta = { id:state.salePrint.id, m:salePrintHarvest() }; render(); }
function invPrintPaper(v){ invPrintDraft().paper = v; state.invPrintDirty = true; state.salePrintMeta = { id:state.salePrint.id, m:salePrintHarvest() }; render(); }
/* تصویر (لوگو، امضا، مهر): کوچک و فشرده در مرورگر، بعد ذخیره به شکل data URL */
function invPrintImage(kind, input){
  const f = input.files && input.files[0]; if(!f) return;
  const rd = new FileReader();
  rd.onload = () => { const img = new Image(); img.onload = () => {
      const max = kind==='logo' ? 640 : 260, sc = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
      c.width = Math.round(img.width*sc); c.height = Math.round(img.height*sc); const cx = c.getContext('2d'); if(kind==='logo'){ cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); } cx.drawImage(img, 0, 0, c.width, c.height);
      invPrintDraft()[kind] = c.toDataURL('image/png'); state.invPrintDirty = true; state.salePrintMeta = { id:state.salePrint.id, m:salePrintHarvest() }; render(); };
    img.src = rd.result; };
  rd.readAsDataURL(f);
}
function invPrintImageClear(kind){ invPrintDraft()[kind] = ''; state.invPrintDirty = true; state.salePrintMeta = { id:state.salePrint.id, m:salePrintHarvest() }; render(); }
async function invPrintCfgSave(){
  try{ const v = invPrintDraft(); await api('app_settings_save', {method:'POST', body:{ key:'invoicePrint', value:v }}); APP_SET.invoicePrint = JSON.parse(JSON.stringify(v)); state.invPrintDirty = false; showToast('تنظیمات پرینت ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
function invPrintSettingsHtml(){
  const d = invPrintDraft();
  const img = (kind, label) => `<div class="pp-img"><span class="pp-img-l">${label}</span>${d[kind] ? `<img src="${d[kind]}" alt=""/>` : `<span class="pp-img-none">${kind==='logo' ? 'لوگوی پیش‌فرض' : 'ندارد'}</span>`}
    <label class="btn secondary small">انتخاب تصویر<input type="file" accept="image/*" style="display:none" onchange="invPrintImage('${kind}', this)"/></label>${d[kind] ? `<button type="button" class="btn secondary small" onclick="invPrintImageClear('${kind}')">حذف</button>` : ''}</div>`;
  return `<details class="pp-sec" ${state.ppCfgOpen ? 'open' : ''} ontoggle="state.ppCfgOpen=this.open"><summary>${ICO.settings||''}<span>تنظیمات پرینت</span><span class="pp-sum-h">برای همهٔ فاکتورها</span></summary>
    <div class="pp-h">چه چیزهایی پرینت شود</div>
    <div class="pp-chips">${INV_PRINT_SHOW.map(([k, l])=>`<button type="button" class="pp-chip ${d.show[k] ? 'on' : ''}" onclick="invPrintToggle('${k}')">${l}</button>`).join('')}</div>
    <div class="pp-h">لوگو، امضا و مهر</div>
    ${img('logo', 'لوگو')}${img('sign', 'امضا')}${img('stamp', 'مهر')}
    <div class="pp-h">کاغذ</div>
    <div class="inv-mode tl-mode">${[['A4','A4'],['A5','A5']].map(([v, l])=>`<button type="button" class="${d.paper===v?'on':''}" onclick="invPrintPaper('${v}')">${l}</button>`).join('')}</div>
    <label class="fin-check" style="display:flex;gap:8px;margin-top:8px"><input type="checkbox" ${printHeaderOn('form:sale') ? 'checked' : ''} onchange="togglePrintHeader('form:sale')"/> سربرگ پرینت (نام نرم‌افزار، تاریخ و ساعت)</label>
    <div class="pp-actions">${canEditInvoiceTpl() ? `<a href="#" onclick="event.preventDefault();closeSalePrint();openInvoiceTpl()">ویرایش قالب پرینت</a>` : ''}
      <span class="fin-dim">مشخصات فروشنده از «تنظیمات › عمومی › اطلاعات شرکت»</span>
      <button type="button" class="btn small" ${state.invPrintDirty ? '' : 'disabled'} onclick="invPrintCfgSave()">ثبت تنظیمات پرینت</button></div>
  </details>`;
}
function salePrintFormHtml(){
  const P = state.salePrint; if(!P) return '';
  const s = saleById(P.id); if(!s){ state.salePrint = null; return ''; }
  const S = appSettings(); if(!S.loaded) return '';
  const m = state.salePrintMeta && state.salePrintMeta.id===s.id ? state.salePrintMeta.m : salePrintMeta(s);
  const hasWar = SALE_ITEMS_ALL.some(i=>i.saleId===s.id && i.warrantyId);
  const fields = (pre, list, vals) => `<div class="co-grid">${list.map(([k, l])=>`<div class="field ${k==='address'?'co-wide':''}"><label>${l}</label><input id="${pre}-${k}" value="${coEsc(vals[k])}"/></div>`).join('')}</div>`;
  const noSeller = !Object.values(m.seller).some(Boolean);
  return stdFormHtml({ entity:'پرینت فاکتور', isEdit:true, name:`${SALE_DOC_LABEL[s.docType]||'فاکتور'} ${faDigits(saleNo(s))}`, width:640, z:1350, noPrint:true,
    onSave:'doSalePrint()', saveLabel: P.mode==='pdf' ? 'دانلود PDF' : 'پرینت', onClose:'closeSalePrint', body:`
    <div class="pp-types">
      <button type="button" class="pp-type ${m.kind==='personal'?'on':''}" onclick="salePrintKind('personal')"><b>نوع اول</b><span>فروشندهٔ حقیقی · بدون ارزش افزوده</span></button>
      <button type="button" class="pp-type ${m.kind==='legal'?'on':''}" onclick="salePrintKind('legal')"><b>نوع دوم</b><span>شرکت (حقوقی) · مشمول ارزش افزوده</span></button></div>
    ${m.kind==='legal' && !saleCfgOf(s).taxOn ? '<div class="de-hint" style="color:var(--amber)">این فاکتور مالیات ندارد؛ برای فاکتور نوع دوم مالیات را در فرم فروش روشن کنید.</div>' : ''}
    ${noSeller ? `<div class="de-hint">اطلاعات ${m.kind==='legal'?'حقوقی':'حقیقی'} شرکت هنوز ثبت نشده (تنظیمات › عمومی › اطلاعات شرکت).</div>` : ''}
    ${hasWar && invPrintCfg().show.warranty ? `<label class="ts-row"><input type="checkbox" id="sp-war" ${m.warranty?'checked':''}/> گارانتی هم پرینت شود (متن گارانتی؛ کارت گارانتی فقط در فرم گارانتی)</label>` : ''}
    <details class="pp-sec" ${state.ppPartyOpen ? 'open' : ''} ontoggle="state.ppPartyOpen=this.open"><summary>${ICO.user||''}<span>مشخصات فروشنده و خریدار</span><span class="pp-sum-h">فقط برای همین فاکتور</span></summary>
      <div class="pp-h">فروشنده</div>${fields('sp-s', CO_FIELDS[m.kind], m.seller)}
      <div class="pp-h">خریدار</div>${fields('sp-b', BUYER_FIELDS, m.buyer)}
      <div class="de-hint">تغییر اینجا فقط برای همین فاکتور است و برای پرینت بعدی همین فاکتور می‌ماند.</div></details>
    ${canPrintCfg() ? invPrintSettingsHtml() : ''}` });
}
function salePrintHarvest(){
  const P = state.salePrint, s = saleById(P.id), cur = state.salePrintMeta && state.salePrintMeta.id===s.id ? state.salePrintMeta.m : salePrintMeta(s);
  const v = id => (document.getElementById(id)||{}).value;
  const m = { kind:cur.kind, seller:{}, buyer:{}, warranty: document.getElementById('sp-war') ? document.getElementById('sp-war').checked : cur.warranty };
  CO_FIELDS[cur.kind].forEach(([k])=>{ const x = v('sp-s-'+k); m.seller[k] = x===undefined ? (cur.seller[k]||'') : x.trim(); });
  BUYER_FIELDS.forEach(([k])=>{ const x = v('sp-b-'+k); m.buyer[k] = x===undefined ? (cur.buyer[k]||'') : x.trim(); });
  return m;
}
function salePrintKind(kind){
  const P = state.salePrint, s = saleById(P.id), m = salePrintHarvest();
  const co = (appSettings().company || {})[kind] || {};
  m.kind = kind; m.seller = Object.assign({}, co);
  state.salePrintMeta = { id:s.id, m }; render();
}
async function doSalePrint(){
  const P = state.salePrint; if(!P) return true;
  const s = saleById(P.id), m = salePrintHarvest();
  s.printMeta = JSON.stringify(m);
  api('sale_print_meta_save', {method:'POST', body:{ id:s.id, meta:m }}).catch(()=>{});
  const html = saleInvoiceHtml(s.id, m);
  state.salePrint = null; state.salePrintMeta = null; state.invPrintDraft = null; state.invPrintDirty = false; render();
  if(P.mode==='pdf') renderPdfFromHtml(html, `dentik-فاکتور-${s.customerName||s.id}.pdf`, 'portrait'); else printHtmlInPage(html, { header:printHeaderOn('form:sale') });
  return true;
}

/* ---- قالب مینیمال فاکتور (نسخهٔ ۲؛ در «ویرایش قالب پرینت» قابل تغییر) ---- */
const INVOICE_TPL2_KEY = 'tpl:saleInvoice2';
const INVOICE_TPL2_DEFAULT = `<table style="width:100%;border-collapse:collapse"><tr>
<td style="width:33%;vertical-align:middle">{{لوگو}}</td>
<td style="width:34%;text-align:center;vertical-align:middle"><div style="font-size:17px;font-weight:800">{{عنوان}}</div></td>
<td style="width:33%;text-align:left;vertical-align:middle;font-size:12px;line-height:1.9">شماره: <b>{{شماره}}</b><br>تاریخ: <b>{{تاریخ}}</b>{{کارشناس فروش}}</td>
</tr></table>
<div style="height:14px"></div>
{{فروشنده}}
{{خریدار}}
{{جدول اقلام}}
{{جمع‌ها}}
<div style="width:44%;margin-right:auto;margin-top:8px;margin-bottom:18px;text-align:left;font-size:10.5px;color:#888;line-height:1.8">مبلغ به حروف: <b style="font-weight:600">{{مبلغ به حروف}} تومان</b></div>
<div style="font-size:12px;margin-top:6px;color:#555">{{توضیحات}}</div>
<table style="width:100%;margin-top:46px;border-collapse:collapse;font-size:12px;color:#555"><tr>
<td style="text-align:center;vertical-align:bottom">{{مهر و امضا}}مهر و امضای فروشنده</td><td style="text-align:center;vertical-align:bottom">امضای خریدار</td>
</tr></table>
<div style="margin-top:22px;font-size:11px;color:#777;text-align:center">{{پانویس}}</div>
{{گارانتی}}`;
const INVOICE_TPL2_PLACEHOLDERS = [['عنوان','عنوان فاکتور (بر اساس نوع)'],['شماره','شمارهٔ فاکتور'],['تاریخ','تاریخ'],['فروشنده','کادر فروشنده'],['خریدار','کادر خریدار'],
  ['جدول اقلام','جدول کالاها'],['جمع‌ها','جمع، تخفیف، مالیات و مبلغ نهایی'],['مبلغ نهایی','مبلغ نهایی'],['مبلغ به حروف','مبلغ به حروف'],['توضیحات','توضیحات فاکتور'],
  ['کارشناس','کارشناس فروش'],['کارشناس فروش','سطر «کارشناس فروش: …» (اگر در تنظیمات پرینت روشن باشد)'],['پانویس','متن پایین فاکتور (تنظیمات شرکت)'],['مهر و امضا','تصویر مهر و امضا (تنظیمات پرینت)'],['گارانتی','کارت‌های گارانتی (صفحهٔ جدا)'],['لوگو','لوگو']];
function invoiceTemplate2(){ const c = TABLE_SETTINGS[INVOICE_TPL2_KEY]; return c && c.html ? c.html : INVOICE_TPL2_DEFAULT; }
function invPartyBox(title, list, vals){
  /* فقط خانه‌هایی که مقدار دارند پرینت می‌شوند؛ کادری که هیچ مقداری ندارد اصلاً نمی‌آید */
  const rows = list.map(([k, l])=>{ const v = String(vals[k]||'').trim(); if(!v) return ''; return `<div style="${k==='address'?'grid-column:1/-1;':''}"><span style="color:#777">${l}:</span> <b style="font-weight:600">${coEsc(k==='name' ? v : faDigits(v))}</b></div>`; }).join('');
  if(!rows) return '';
  return `<div style="border:1px solid #ddd;border-radius:8px;padding:8px 12px;margin-bottom:10px;font-size:12px">
    <div style="font-weight:800;font-size:12.5px;margin-bottom:4px">${title}</div>
    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px 16px;line-height:1.9">${rows}</div></div>`;
}
/* m: جزئیات پرینت (salePrintMeta)؛ بی آن، همان پیش‌فرض‌ها */
function saleInvoiceHtml(id, m){
  const s = saleById(id); if(!s) return '';
  m = m || salePrintMeta(s);
  const pc = state.invPrintDraft || invPrintCfg(), sh = pc.show;
  const items = saleItemsFor(id).length ? saleItemsFor(id) : SALE_ITEMS_ALL.filter(i=>i.saleId===+id);
  const cfg0 = saleCfgOf(s), sum = saleSums(items, cfg0), legal = m.kind==='legal', cfg = Object.assign({}, cfg0, { discOn: cfg0.discOn && !!sh.disc, taxOn: cfg0.taxOn && !!sh.tax });
  const th = 'style="padding:7px 8px;border-bottom:1.5px solid #222;text-align:right;font-weight:700;font-size:11.5px"', td = 'style="padding:7px 8px;border-bottom:1px solid #e5e5e5;font-size:12px;vertical-align:top"';
  const tn = 'style="padding:7px 8px;border-bottom:1px solid #e5e5e5;font-size:12px;text-align:left;white-space:nowrap;vertical-align:top"';
  const table = `<table style="width:100%;border-collapse:collapse;margin:6px 0 4px"><thead><tr><th ${th}>ردیف</th><th ${th}>شرح کالا / خدمات</th><th ${th}>مبلغ واحد</th><th ${th}>تعداد</th>${cfg.discOn?`<th ${th}>تخفیف</th>`:''}${cfg.taxOn?`<th ${th}>مالیات و عوارض</th>`:''}<th ${th}>مبلغ کل (تومان)</th></tr></thead>
    <tbody>${items.map((i, n)=>{ const k = saleLineCalc(i, cfg), w = warrantyById(i.warrantyId);
      const sub = sh.serial ? [i.serial ? `سریال: ${coEsc(i.serial)}` : '', i.warrantyCover ? 'مشمول گارانتی' : ''].filter(Boolean).join(' · ') : (i.warrantyCover ? 'مشمول گارانتی' : '');   /* نوع گارانتی روی فاکتور نمی‌آید */
      return `<tr><td ${td}>${faDigits(n+1)}</td><td ${td}><div style="font-weight:600">${coEsc(i.productName)}</div>${sub ? `<div style="color:#777;font-size:11px">${sub}</div>` : ''}</td>
        <td ${tn}>${fmtMoney(i.price)}</td><td ${tn}>${fmtNum(Math.abs(i.qty))}</td>${cfg.discOn?`<td ${tn}>${fmtMoney(Math.abs(k.disc))}</td>`:''}${cfg.taxOn?`<td ${tn}>${fmtMoney(Math.abs(k.tax))}</td>`:''}<td ${tn}>${fmtMoney(Math.abs(k.base - k.disc + k.tax))}</td></tr>`; }).join('')}</tbody></table>`;
  const tr = (l, v, b) => `<tr><td style="padding:4px 8px;color:${b?'#111':'#666'};font-size:12px">${l}</td><td style="padding:4px 8px;text-align:left;font-size:${b?'13.5':'12'}px;${b?'font-weight:800':''}">${fmtMoney(Math.abs(v))}</td></tr>`;
  const totals = `<table style="width:44%;margin-right:auto;border-collapse:collapse;margin-top:4px">${tr('جمع', sum.gross)}${cfg0.discOn ? tr('تخفیف', sum.disc) : ''}${cfg0.taxOn ? tr('مالیات بر ارزش افزوده', sum.tax) : ''}
    <tr><td colspan="2" style="border-top:1.5px solid #222;padding:0"></td></tr>${tr('مبلغ قابل پرداخت (تومان)', sum.payable, true)}</table>`;
  const wars = m.warranty && sh.warranty && typeof saleKindOf==='function' && saleKindOf(s)==='warranty' ? items.filter(i=>warrantyById(i.warrantyId)) : [];   /* کارت گارانتی فقط در فرم گارانتی؛ فاکتور فقط متن گارانتی */
  const cards = wars.map(i=>{ const w = warrantyById(i.warrantyId), end = jAddMonths(s.year, s.month, s.day, w.months);
    return `<div style="border:1px solid #ccc;border-radius:10px;padding:12px 14px;margin-bottom:12px;page-break-inside:avoid">
      <div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:14px">کارت گارانتی — ${coEsc(w.title)}</b><span style="font-size:11.5px;color:#666">فاکتور ${faDigits(saleNo(s))}</span></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;font-size:12px;line-height:1.9;margin:6px 0">
        ${[['کالا', coEsc(i.productName)], ['سریال', coEsc(i.serial||'')], ['خریدار', coEsc(m.buyer.name||'')], ['تلفن', faDigits(m.buyer.phone||'')], ['شروع', fmtDateShort(s.day, s.month, s.year)],
          ['پایان', end ? `${fmtDateShort(end.day, end.month, end.year)}</b> (${fmtNum(w.months)} ماه)<b>` : '']].filter(x=>String(x[1]).trim()).map(([l, v])=>`<div><span style="color:#777">${l}:</span> <b>${v}</b></div>`).join('')}</div>
      ${w.terms ? `<div style="font-size:11.5px;line-height:2;color:#333;white-space:pre-line;border-top:1px solid #eee;padding-top:6px">${coEsc(w.terms).replace(/\r?\n/g,'<br>')}</div>` : ''}</div>`; }).join('');
  const co = appSettings().company || {};
  const signImgs = sh.sign && (pc.sign || pc.stamp) ? `<div style="height:78px;display:flex;justify-content:center;align-items:center;gap:12px">${pc.stamp ? `<img src="${pc.stamp}" alt="" style="max-height:76px;max-width:110px"/>` : ''}${pc.sign ? `<img src="${pc.sign}" alt="" style="max-height:60px;max-width:130px"/>` : ''}</div>` : '';
  const vals = { 'عنوان': s.docType==='proforma' ? 'پیش‌فاکتور' : s.docType==='return' ? 'برگشت از فروش' : legal ? 'صورتحساب فروش کالا و خدمات' : 'فاکتور فروش',
    'شماره':faDigits(saleNo(s)), 'تاریخ':fmtDateShort(s.day, s.month, s.year), 'فروشنده': sh.seller ? invPartyBox('فروشنده', CO_FIELDS[m.kind], m.seller) : '', 'خریدار': sh.buyer ? invPartyBox('خریدار', BUYER_FIELDS, m.buyer) : '',
    'جدول اقلام':table, 'جمع‌ها':totals, 'مبلغ نهایی':fmtMoney(Math.abs(sum.payable)), 'مبلغ به حروف':faNumWords(Math.round(Math.abs(sum.payable) * curIn())), 'توضیحات': (sh.note && s.note ? coEsc(s.note) : '') + (m.warranty!==false && typeof saleWarrantyField==='function' && saleWarrantyField(items, s) ? `<div style="white-space:pre-line;margin-top:8px;font-size:11.5px;line-height:1.9;border:1px solid #d9d9d9;border-radius:8px;padding:8px 12px"><b>گارانتی:</b> ${coEsc(saleWarrantyField(items, s)).replace(/\r?\n/g,'<br>')}</div>` : ''),
    'کارشناس': sh.owner ? coEsc(s.ownerName||'') : '', 'پانویس': sh.footer ? coEsc(co.footer||'') : '', 'لوگو': sh.logo ? `<img src="${pc.logo || 'dentik.png'}" alt="" style="max-height:${pc.logo ? 110 : 72}px;max-width:280px;background:#fff"/>` : '',
    'مهر و امضا': signImgs, 'کارشناس فروش': sh.owner && s.ownerName ? `<br>کارشناس فروش: <b>${coEsc(s.ownerName)}</b>` : '',
    'گارانتی': cards ? `<div style="page-break-before:always"></div>${cards}` : '', 'مشتری':coEsc(m.buyer.name), 'تلفن':faDigits(m.buyer.phone||''), 'آدرس':coEsc(m.buyer.address||'') };
  let tpl = invoiceTemplate2();
  /* قالب‌های ذخیره‌شدهٔ قبلی جای «مهر و امضا» ندارند: تصویرها بالای «مهر و امضای فروشنده» می‌نشینند */
  if(!tpl.includes('{{مهر و امضا}}') && signImgs) tpl = tpl.replace('مهر و امضای فروشنده', '{{مهر و امضا}}مهر و امضای فروشنده');
  let out = tpl.replace(/\{\{\s*([^}]+?)\s*\}\}/g, (x, k)=> vals[k]!==undefined ? vals[k] : x);
  /* مبلغ به حروف زیر «مبلغ قابل پرداخت»، چپ‌چین، ریزتر و با فاصله (قالب‌های ذخیره‌شدهٔ قدیمی هم) */
  out = out.replace(/<div[^>]*>(\s*مبلغ به حروف:)/, '<div style="width:44%;margin-right:auto;margin-top:8px;margin-bottom:18px;text-align:left;font-size:10.5px;color:#888;line-height:1.8">$1');
  if(!sh.words) out = out.replace(/<div[^>]*>\s*مبلغ به حروف:[\s\S]*?<\/div>/, '');
  if(!Math.abs(sum.payable)) out = out.replace(/<div[^>]*>\s*مبلغ به حروف:[\s\S]*?<\/div>/, '');
  /* خانه‌ای که مقدارش خالی مانده (توضیحات، پانویس، …) در پرینت نمی‌آید؛ فاصله‌گذارها و شکست صفحه دست نمی‌خورند */
  out = out.replace(/<div(?![^>]*(?:height|page-break))[^>]*>\s*<\/div>/g, '').replace(/<br>\s*[^<>{}\n]{1,30}:\s*<b>\s*<\/b>/g, '');
  if(!sh.sign) out = out.replace(/<table[^>]*>\s*<tr>\s*<td[^>]*>\s*مهر و امضای فروشنده[\s\S]*?<\/table>/, '');
  return `<style>@page{ size:${pc.paper==='A5' ? 'A5' : 'A4'} portrait; margin:0; }</style>` + curText(out);
}
