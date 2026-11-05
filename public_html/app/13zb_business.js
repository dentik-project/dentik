/* ======================= چند کسب‌وکار =======================
   هر کسب‌وکار یک دیتابیس جداست؛ «دنرو» همان دیتابیس قبلی است. بالا: انتخابگر کسب‌وکار کنار سال مالی (نوار کناری)؛ با عوض کردنش همهٔ نرم‌افزار
   (کاربر، نقش، دسترسی و داده‌ها) روی کسب‌وکار تازه بارگذاری می‌شود. تعریف کسب‌وکار تازه: تنظیمات › عمومی › کسب‌وکارها (فقط مدیر سیستم). */
const BIZ = { list:null, busy:false, form:null, users:null, roles:null };
const bizOf = () => (state.authUser && state.authUser.business) || { id:1, name:'' };
const bizList = () => (state.authUser && state.authUser.businesses) || [];
function bizSelectHtml(){
  const L = bizList(), cur = bizOf(); if(!state.authUser || !L.length || !perm('business.view')) return '';
  return `<select class="sb-sel sb-biz" title="کسب‌وکار" onchange="switchBusiness(this.value)">${L.map(b=>`<option value="${b.id}" ${+b.id===+cur.id ? 'selected' : ''}>${formEsc(b.name)}</option>`).join('')}</select>`;
}
async function switchBusiness(id){
  if(+id===+bizOf().id) return;
  try{ await api('biz_switch', {method:'POST', body:{ id:+id }}); }catch(e){ alert(e.message||'تغییر کسب‌وکار ممکن نشد'); render(); return; }
  /* همه‌چیز از اول بارگذاری می‌شود تا هیچ دادهٔ کسب‌وکار قبلی در صفحه نماند */
  try{ sessionStorage.clear(); }catch(e){}
  location.hash = ''; location.reload();
}
/* ---------- تنظیمات › کسب‌وکارها ---------- */
async function bizLoad(){ if(BIZ.busy) return; BIZ.busy = true; try{ BIZ.list = await api('biz_manage_list'); }catch(e){ BIZ.list = { error:e.message||'خطا', businesses:[] }; } BIZ.busy = false; render(); }
function settingsBusinessesHtml(){
  if(!BIZ.list){ bizLoad(); return '<div class="card card-pad" style="color:var(--ink-faint)">در حال دریافت…</div>'; }
  if(BIZ.list.error) return `<div class="card card-pad" style="color:var(--red)">${formEsc(BIZ.list.error)}</div>`;
  const cur = bizOf().id;
  const cols = [
    { id:'name', label:'کسب‌وکار', align:'right', strong:true, keepDigits:true, filter:true, sort:b=>b.name, text:b=>b.name, cell:b=>`${formEsc(b.name)}${+b.id===+cur ? ' <span class="st-pill st-b">فعلی</span>' : ''}${b.isDefault ? ' <span class="st-pill st-n">اصلی</span>' : ''}` },
    { id:'db', label:'دیتابیس', text:b=>b.dbName, cell:b=>`<span class="num" dir="ltr">${formEsc(b.dbName||'')}</span>` },
    { id:'users', label:'کاربران', sort:b=>b.users||0, text:b=>b.users==null ? '' : b.users, cell:b=>b.users==null ? '—' : fmtNum(b.users) },
    { id:'mig', label:'به‌روزرسانی', text:b=>b.pending==null ? '' : b.pending, cell:b=>!b.reachable ? stPill('در دسترس نیست','r') : b.pending ? `${stPill(fmtNum(b.pending)+' در انتظار','a')} <button class="btn secondary small" onclick="event.stopPropagation();bizMigrate(${b.id})">اعمال</button>` : stPill('به‌روز','g') },
    { id:'st', label:'وضعیت', filter:'select', options:[['all','همه'],['on','فعال'],['off','غیرفعال']], match:(b, v)=>b.active===(v==='on'), text:b=>b.active ? 'فعال' : 'غیرفعال', cell:b=>b.active ? stPill('فعال','g') : stPill('غیرفعال','n') },
    { id:'act', label:'', cell:b=>+b.id===+cur || !b.active ? '' : `<button class="btn secondary small" title="کاربران کسب‌وکار فعلی را به «${formEsc(b.name)}» هم راه بده" onclick="event.stopPropagation();bizOpenUsers(${b.id})">افزودن کاربران</button>` },
  ];
  return `<div style="display:flex;justify-content:flex-start;margin-bottom:10px"><button class="btn" onclick="bizOpenForm(0)">+ کسب‌وکار</button></div>
    ${dentikTable('businesses', { cols, list:BIZ.list.businesses, select:false, emptyText:'کسب‌وکاری نیست', rowClick:b=>`bizOpenForm(${b.id})` })}
    <div class="tf-note">هر کسب‌وکار یک دیتابیس جدا دارد؛ کاربران، نقش‌ها، فاکتورها، اشخاص، حساب‌ها و بقیهٔ داده‌ها کاملاً از هم جدایند. «دنرو» همان دیتابیس قبلی است. هر کسی با نام کاربری و رمز خودش وارد می‌شود و هر کسب‌وکاری که در آن حساب دارد در انتخابگر «کسب‌وکار» (پایین منو، بالای سال مالی) می‌آید. بعد از هر نسخهٔ تازهٔ نرم‌افزار، ستون «به‌روزرسانی» را برای هر کسب‌وکار بررسی کنید.</div>
    ${bizFormHtml()}${bizUsersHtml()}`;
}
function bizOpenForm(id){ BIZ.form = { id:id||0 }; render(); }
function closeBizForm(){ BIZ.form = null; render(); }
function bizFormHtml(){
  const F = BIZ.form; if(!F || !BIZ.list) return '';
  const b = F.id ? BIZ.list.businesses.find(x=>+x.id===+F.id) : null, M = BIZ.list;
  if(b) return stdFormHtml({ recordId:b.id, entity:'کسب‌وکار', isEdit:true, name:b.name, width:460, onSave:'bizSave()', onClose:'closeBizForm', body:`
    <div class="field"><label>نام کسب‌وکار</label><input id="biz-f-name" value="${formEsc(b.name)}"/></div>
    ${b.isDefault ? '<div class="de-hint">کسب‌وکار اصلی (دیتابیس قبلی) غیرفعال نمی‌شود.</div>' : `<label class="ts-row"><input type="checkbox" id="biz-f-active" ${b.active ? 'checked' : ''}/><span>کسب‌وکار فعال است <span class="fin-dim">(غیرفعال: از فهرست انتخاب کسب‌وکار کنار می‌رود و کسی وارد آن نمی‌شود؛ داده‌ها پاک نمی‌شود)</span></span></label>`}` });
  return stdFormHtml({ recordId:null, entity:'کسب‌وکار', isEdit:false, name:'', width:520, saveLabel:'ساختن کسب‌وکار', onSave:'bizSave()', onClose:'closeBizForm', body:`
    <div class="field"><label>نام کسب‌وکار</label><input id="biz-f-name" placeholder="مثلاً: فروشگاه دوم"/></div>
    <div class="de-hint" style="margin:-4px 0 14px">اول در پنل هاست (cPanel › MySQL Databases) یک دیتابیس خالی بسازید و کاربر دیتابیس را با «همهٔ دسترسی‌ها» به آن وصل کنید؛ بعد همین‌جا نامش را بنویسید. ساختار نرم‌افزار و کاربر مدیر (خود شما، با همین رمز) خودکار ساخته می‌شود.</div>
    <div class="field"><label>نام دیتابیس</label><input id="biz-f-db" dir="ltr" style="text-align:left" placeholder="${formEsc(M.masterDb||'')}_shop2"/></div>
    <div class="sf-row"><div class="field"><label>کاربر دیتابیس <span class="fin-dim">(خالی = ${formEsc(M.masterUser||'همان کاربر دنرو')})</span></label><input id="biz-f-user" dir="ltr" style="text-align:left"/></div>
      <div class="field"><label>رمز دیتابیس <span class="fin-dim">(با کاربر دیگر)</span></label><input id="biz-f-pass" type="password" dir="ltr" style="text-align:left" autocomplete="new-password"/></div></div>
    <div class="field"><label>میزبان <span class="fin-dim">(خالی = ${formEsc(M.masterHost||'localhost')})</span></label><input id="biz-f-host" dir="ltr" style="text-align:left"/></div>
    <label class="ts-row"><input type="checkbox" id="biz-f-create"/><span>اگر دیتابیس وجود ندارد خودکار ساخته شود <span class="fin-dim">(فقط وقتی کاربر دیتابیس اجازهٔ ساختن دارد؛ در بیشتر هاست‌ها ندارد)</span></span></label>` });
}
async function bizSave(){
  const F = BIZ.form, v = id => (document.getElementById(id)||{}).value || '';
  const body = F.id ? { id:F.id, name:v('biz-f-name'), active: (document.getElementById('biz-f-active')||{checked:true}).checked }
    : { name:v('biz-f-name'), dbName:v('biz-f-db').trim(), dbUser:v('biz-f-user').trim(), dbPass:v('biz-f-pass'), host:v('biz-f-host').trim(), createDb:!!(document.getElementById('biz-f-create')||{}).checked };
  if(!body.name.trim()){ alert('نام کسب‌وکار را بنویسید'); return false; }
  if(!F.id){ if(BIZ.busy) return false; BIZ.busy = true; showToast('در حال ساخت دیتابیس کسب‌وکار… چند ثانیه صبر کنید'); }
  try{ const r = await api('biz_save', {method:'POST', body});
    BIZ.busy = false; BIZ.form = null; BIZ.list = null;
    /* فهرست کسب‌وکارهای همین نشست (انتخابگر کنار سال مالی) تازه می‌شود */
    try{ const me = await api('biz_list'); state.authUser.business = me.business; state.authUser.businesses = me.businesses; }catch(e){}
    showToast(F.id ? 'ذخیره شد' : (r.adopted ? 'کسب‌وکار ثبت شد (دیتابیسش از قبل ساختار داشت)' : `کسب‌وکار ساخته شد (${fmtNum(r.migrations||0)} به‌روزرسانی اعمال شد)`)); render(); return true; }
  catch(e){ BIZ.busy = false; alert(e.message||'ثبت نشد'); return false; }
}
async function bizMigrate(id){
  if(!await dkConfirm('به‌روزرسانی‌های در انتظار این کسب‌وکار اعمال شود؟ (قبلش بکاپ گرفته می‌شود)')) return;
  showToast('در حال به‌روزرسانی…');
  try{ const r = await api('biz_migrate', {method:'POST', body:{ id }}); showToast(r.message || 'انجام شد'); }catch(e){ alert(e.message||'انجام نشد'); }
  BIZ.list = null; render();
}
/* افزودن کاربران کسب‌وکار فعلی به کسب‌وکار دیگر (همان نام کاربری و رمز؛ نقش را در کسب‌وکار مقصد انتخاب می‌کنی) */
async function bizOpenUsers(id){
  BIZ.users = { id, picked:new Set(), role:'' }; BIZ.roles = null; render();
  try{ BIZ.roles = (await api('biz_roles&id=' + id)).roles; }catch(e){ BIZ.roles = []; alert(e.message||'نقش‌ها دریافت نشد'); }
  render();
}
function closeBizUsers(){ BIZ.users = null; render(); }
function bizUsersHtml(){
  const U = BIZ.users; if(!U || !BIZ.list) return '';
  const b = BIZ.list.businesses.find(x=>+x.id===+U.id) || { name:'' };
  return stdFormHtml({ recordId:null, entity:'افزودن کاربران', isEdit:false, name:'', width:480, saveLabel:'افزودن', onSave:'bizAddUsers()', onClose:'closeBizUsers', body:`
    <div class="de-hint" style="margin:0 0 12px">کاربران انتخابی با همان نام کاربری و رمزشان در «${formEsc(b.name)}» ساخته می‌شوند؛ بعد از آن هر کدام با یک بار ورود، هر دو کسب‌وکار را در انتخابگر می‌بینند.</div>
    <div class="field"><label>نقش در ${formEsc(b.name)}</label><select id="biz-u-role" onchange="BIZ.users.role=this.value"><option value="">— انتخاب کنید —</option>${(BIZ.roles||[]).map(r=>`<option value="${formEsc(r.id)}" ${U.role===r.id?'selected':''}>${formEsc(r.name)}</option>`).join('')}</select></div>
    <div class="field"><label>کاربران</label><div class="sms-chips">${APP_USERS.filter(u=>u.active).map(u=>`<label class="sms-chip ${U.picked.has(String(u.id))?'on':''}"><input type="checkbox" style="display:none" ${U.picked.has(String(u.id))?'checked':''} onchange="BIZ.users.picked[this.checked?'add':'delete']('${u.id}');this.parentNode.classList.toggle('on',this.checked)"/>${formEsc(u.fullName)}</label>`).join('')}</div></div>` });
}
async function bizAddUsers(){
  const U = BIZ.users; if(!U.role){ alert('نقش را انتخاب کنید'); return false; } if(!U.picked.size){ alert('کاربری انتخاب نشده'); return false; }
  try{ const r = await api('biz_add_users', {method:'POST', body:{ id:U.id, roleId:U.role, userIds:[...U.picked].map(Number) }});
    BIZ.users = null; BIZ.list = null; showToast(`${fmtNum(r.added)} کاربر اضافه شد${(r.skipped||[]).length ? ` — از قبل بودند: ${r.skipped.join('، ')}` : ''}`); render(); return true; }
  catch(e){ alert(e.message||'انجام نشد'); return false; }
}
