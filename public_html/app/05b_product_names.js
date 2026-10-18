/* ======================= یکدست کردن نام کالاها =======================
   استاندارد نام: «نوع کالا + برند + مدل» با یک فاصله بین کلمه‌ها.
   - پیشوند پارت‌نامبر (B- / S- / Z- …) برداشته و خط تیرهٔ بین برند و مدل فاصله می‌شود: B-COSWHEEL-F1 ← COSWHEEL F1
   - حروف لاتین بزرگ (واحدهای ml / mm / cm / kg همان کوچک)؛ بین فارسی و لاتین یا عدد یک فاصله: اسپیکرXIAOMI ← اسپیکر XIAOMI، زنجیر28 ← زنجیر 28
   - نام چسبیده به عدد جدا: TREK20 ← TREK 20؛ ي/ك عربی ← ی/ک؛ چند غلط تایپی رایج.
   پیش از ذخیره فهرست «قبلی ← پیشنهادی» نشان داده می‌شود، هر ردیف قابل ویرایش یا کنار گذاشتن است؛ فاکتورهای ثبت‌شده همان نام قبلی خودشان را نگه می‌دارند. */
const PN_TYPOS = { 'بوخور':'بخور', 'WHATCH':'WATCH', 'CANNONDELL':'CANNONDALE', 'NOn':'NON' };
const PN_UNITS = ['ml', 'mm', 'cm', 'kg'];
function productNameStandard(name){
  let s = String(name||'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[‌‏‎]/g, ' ').replace(/\s+/g, ' ').trim();
  Object.entries(PN_TYPOS).forEach(([a, b])=>{ s = s.split(a).join(b); });
  s = s.replace(/^[A-Za-z]-(?=[A-Za-z]{2})/, '');                                  /* پیشوند پارت‌نامبر */
  s = s.replace(/([A-Za-z]{3,})-(?=[A-Za-z0-9])/, '$1 ');                         /* برند-مدل ← برند مدل (اولین) */
  s = s.replace(/\s+-\s*|\s*-\s+/g, ' ');                                        /* « -PVY» ← « PVY» */
  if(/[؀-ۿ]/.test(s)) s = s.replace(/([A-Za-z0-9])-(?=[A-Za-z0-9])/g, '$1 ');   /* در نام فارسی: XIAOMI-20K ← XIAOMI 20K */
  s = s.replace(/([؀-ۿ])(?=[A-Za-z0-9])/g, '$1 ').replace(/([A-Za-z0-9])(?=[؀-ۿ])/g, '$1 ');   /* مرز فارسی / لاتین و عدد */
  s = s.replace(/\b([A-Za-z]{4,})(\d{2,})\b/g, '$1 $2');                           /* TREK20 ← TREK 20 */
  s = s.replace(/[A-Za-z][A-Za-z0-9.+\-\/]*/g, w=>{ const m = w.match(/^(\d*)([a-z]+)$/); return PN_UNITS.includes(w.toLowerCase()) ? w.toLowerCase() : w.toUpperCase(); });
  s = s.replace(/(\d)(ML|MM|CM|KG)\b/g, (m, d, u)=>d + u.toLowerCase());
  return s.replace(/\s+/g, ' ').trim();
}
function openProductNames(){
  const rows = PRODUCTS.map(p=>({ id:p.id, old:p.name, neu:productNameStandard(p.name) })).filter(r=>r.neu!==r.old);
  state.pnForm = { rows, skip:{} };
  render();
}
function closeProductNames(){ state.pnForm = null; render(); }
function productNamesHtml(){
  const f = state.pnForm; if(!f) return '';
  const all = PRODUCTS.map(p=>({ id:p.id, n:(f.rows.find(r=>r.id===p.id)||{}).neu || p.name }));
  const dup = {}; all.forEach(x=>{ const k = x.n.toLowerCase(); dup[k] = (dup[k]||0) + 1; });
  const esc = x => String(x||'').replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
  return stdFormHtml({ entity:'یکدست کردن نام کالاها', isEdit:true, name:'', width:820, noPrint:true, onSave: f.rows.length ? 'saveProductNames()' : null, saveLabel:'ذخیرهٔ نام‌های انتخاب‌شده', onClose:'closeProductNames', body:`
    <div class="tf-note tf-keep" style="margin-bottom:10px">استاندارد: «نوع کالا + برند + مدل»؛ برند و مدل لاتین با حروف بزرگ، بدون پیشوند پارت‌نامبر، با یک فاصله بین فارسی و لاتین و عدد. ${fmtNum(f.rows.length)} نام از ${fmtNum(PRODUCTS.length)} تغییر می‌کند؛ هر نام پیشنهادی را می‌توانید ویرایش کنید یا تیکش را بردارید. فاکتورهای ثبت‌شده نام قبلی خودشان را نگه می‌دارند.</div>
    ${f.rows.length ? `<div class="pn-list">${f.rows.map((r, i)=>{ const d = dup[r.neu.toLowerCase()]>1;
      return `<label class="pn-row ${d?'dup':''}"><input type="checkbox" ${f.skip[r.id] ? '' : 'checked'} onchange="state.pnForm.skip[${r.id}] = !this.checked"/>
        <span class="pn-old" dir="auto">${esc(r.old)}</span><span class="pn-arrow">←</span>
        <input class="pn-new" id="pn-${r.id}" dir="auto" value="${esc(r.neu)}" data-no-value-restore/>${d ? '<span class="pn-dup">نام تکراری</span>' : ''}</label>`; }).join('')}</div>`
      : '<div class="tf-note">همهٔ نام‌ها با استاندارد یکسان‌اند.</div>'}` });
}
async function saveProductNames(){
  const f = state.pnForm; if(!f) return true;
  const items = f.rows.filter(r=>!f.skip[r.id]).map(r=>({ id:r.id, name:((document.getElementById('pn-'+r.id)||{}).value||r.neu).trim() })).filter(x=>x.name);
  if(!items.length){ alert('نامی انتخاب نشده است.'); return; }
  if(!await dkConfirm(`${fmtNum(items.length)} نام کالا عوض شود؟`)) return;
  try{ const r = await api('products_rename', {method:'POST', body:{ items }}); await loadProducts(); showToast(`${fmtNum(r.n||items.length)} نام کالا یکدست شد`); state.pnForm = null; render(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
