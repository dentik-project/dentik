/* ======================= حسابداری › درخت حساب‌ها (کدینگ سه‌سطحی) =======================
   گروه (۱ رقم، مثل ۶ هزینه‌ها) › حساب کل (۲ رقم، مثل ۶۱ هزینه‌های عملیاتی) › حساب معین (۴ رقم، مثل ۶۱۲۰ اجاره).
   گروه و کل در جدول fin_coa (migration 0011)؛ معین‌ها همان سرفصل‌ها (fin_categories) و حساب‌های سیستمی دفتر کل (RPT_ACC)‌اند
   و با دو رقم اول کدشان زیر حساب کل می‌نشینند. مدیر مالی (دسترسی «تنظیمات مالی») گروه، کل و معین اضافه، ویرایش و حذف می‌کند. */
const coaCan = () => finCan('settings');
const COA_TYPE_BY_GROUP = { 1:'balance', 2:'balance', 3:'balance', 4:'income' };
const coaTypeOf = code => COA_TYPE_BY_GROUP[String(code)[0]] || 'expense';
/* معین‌ها: سرفصل‌ها + حساب‌های سیستمی که سرفصل هم‌کد ندارند */
function coaLeaves(){
  const cats = FIN.cats.map(c=>({ code:String(finCatCode(c)), name:c.name, cat:c }));
  const sys = Object.values(RPT_ACC).filter(([code])=>!cats.some(x=>x.code===code)).map(([code, name])=>({ code, name, sys:true }));
  return cats.concat(sys).sort((a,b)=>a.code.localeCompare(b.code) || a.name.localeCompare(b.name, 'fa'));
}
/* کد پیشنهادی برای معین تازه زیر یک حساب کل: ده‌تا بعد از بزرگ‌ترین کد موجود */
function coaNextCode(kol){
  const used = coaLeaves().map(x=>x.code).filter(c=>c.length===4 && c.startsWith(kol)).map(Number);
  if(!used.length) return kol + '10';
  const m = Math.max(...used), n = m + 10 <= +(kol + '99') ? m + 10 : m + 1;
  return n <= +(kol + '99') ? String(n) : '';
}
function finCoaHtml(){
  const coa = FIN.coa || [], leaves = coaLeaves(), ed = coaCan();
  const groups = coa.filter(x=>x.level===1), kols = coa.filter(x=>x.level===2);
  const btn = (label, oc) => ed ? `<button type="button" class="btn secondary small" onclick="event.stopPropagation();${oc}">${label}</button>` : '';
  const leafRow = l => `<div class="mn-row coa-row coa-l3 ${l.cat && !l.cat.active ? 'off' : ''}" ${l.cat && ed ? `onclick="openFinCat(${l.cat.id})"` : ''}>
      <span class="coa-code num">${faDigits(l.code)}</span><span class="coa-name">${l.name}</span>
      <span class="coa-flag">${l.sys ? stPill('سیستمی', 'n') : l.cat && l.cat.sys ? stPill('سیستمی', 'n') : ''}${l.cat && l.cat.ctrl ? stPill('کنترلی', 'a') : ''}${l.cat && !l.cat.active ? stPill('غیرفعال', 'n') : ''}</span></div>`;
  const placed = new Set();
  const body = groups.map(g=>{
    const ks = kols.filter(k=>k.code[0]===g.code);
    return `<div class="coa-group">
      <div class="mn-row coa-row coa-l1" ${ed ? `onclick="openCoa(${g.id})"` : ''}><span class="coa-code num">${faDigits(g.code)}</span><span class="coa-name">${g.name}</span><span class="coa-flag">${btn('+ حساب کل', `openCoa('new','${g.code}')`)}</span></div>
      ${ks.map(k=>{ const L = leaves.filter(l=>l.code.length>2 && l.code.startsWith(k.code)); L.forEach(l=>placed.add(l.code+'|'+l.name));
        return `<div class="mn-row coa-row coa-l2" ${ed ? `onclick="openCoa(${k.id})"` : ''}><span class="coa-code num">${faDigits(k.code)}</span><span class="coa-name">${k.name}</span><span class="coa-flag">${btn('+ معین', `openCoaLeaf('${k.code}')`)}</span></div>
        ${L.map(leafRow).join('')}`; }).join('')}
    </div>`; }).join('');
  const orphan = leaves.filter(l=>!placed.has(l.code+'|'+l.name));
  return pageShell({ title:'درخت حساب‌ها', tools: ed ? `<button class="btn" onclick="openCoa('new','')">+ گروه</button>` : '', body:`${finNotes()}
    ${coa.length ? '' : '<div class="tf-note" style="margin-bottom:12px">درخت حساب‌ها هنوز ساخته نشده — در «تنظیمات › دیتابیس» به‌روزرسانی 0011 را اجرا کنید.</div>'}
    <div class="card card-pad coa-tree">${body}
      ${orphan.length ? `<div class="coa-group"><div class="mn-row coa-row coa-l1"><span class="coa-code"></span><span class="coa-name">بدون حساب کل</span></div>${orphan.map(leafRow).join('')}</div>` : ''}</div>
    <div class="tf-note">کدینگ سه‌سطحی: گروه (یک رقم) › حساب کل (دو رقم) › حساب معین (چهار رقم، همان سرفصل‌ها). هر معین با دو رقم اول کدش زیر حساب کل می‌آید. حساب‌های «سیستمی» را نرم‌افزار خودش سند می‌زند. روی هر ردیف بزنید تا ویرایش شود.</div>` });
}
function openCoa(id, parentCode){ sfForgetInputs('closeCoa'); state.coaForm = id==='new' ? { parent:parentCode||'' } : +id; render(); }
function closeCoa(){ state.coaForm = null; render(); }
/* معین تازه زیر یک حساب کل: همان فرم سرفصل با نوع و کد پیشنهادی */
function openCoaLeaf(kol){ state.finCatPrefill = { code:coaNextCode(kol), type:coaTypeOf(kol) }; openFinCat('new'); }
function coaFormHtml(){
  if(!state.coaForm) return '';
  const isEdit = typeof state.coaForm==='number', x = isEdit ? (FIN.coa||[]).find(c=>c.id===state.coaForm) : null;
  if(isEdit && !x){ state.coaForm = null; return ''; }
  const parent = isEdit ? (x.level===2 ? x.code[0] : '') : state.coaForm.parent, isKol = isEdit ? x.level===2 : !!parent;
  const pg = parent ? (FIN.coa||[]).find(c=>c.code===parent) : null;
  return stdFormHtml({ entity: isKol ? 'حساب کل' : 'گروه حساب', isEdit, name: x ? x.name : '', width:420, noPrint:true, onSave:'saveCoa()', onClose:'closeCoa', onDelete: isEdit ? `deleteCoa(${x.id})` : null, body:`
    ${pg ? `<div class="field"><label>گروه</label><div class="tf-static">${faDigits(pg.code)} — ${pg.name}</div></div>` : ''}
    <div class="sf-row">
      <div class="field"><label>کد</label>${isEdit ? `<div class="tf-static num">${faDigits(x.code)}</div>` : `<div style="display:flex;align-items:center;gap:6px">${parent ? `<span class="num">${faDigits(parent)}</span>` : ''}<input id="coa-code" inputmode="numeric" maxlength="1" placeholder="${isKol ? '۱ تا ۹' : '۱ تا ۹'}" oninput="faDigitsInput(this)"/></div>`}</div>
      <div class="field"><label>نام</label><input id="coa-name" value="${x ? x.name.replace(/"/g,'&quot;') : ''}"/></div>
    </div>
    <div class="tf-note">${isKol ? 'کد حساب کل = رقم گروه + یک رقم (مثلاً ۶۲). معین‌های این حساب کدهای چهاررقمی با همین دو رقم‌اند.' : 'کد گروه یک رقم است؛ استاندارد: ۱ دارایی، ۲ بدهی، ۳ سرمایه، ۴ درآمد، ۵ بهای تمام‌شده، ۶ هزینه.'} کد پس از ساخت تغییر نمی‌کند.</div>` });
}
async function saveCoa(){
  const f = state.coaForm, isEdit = typeof f==='number', name = ((document.getElementById('coa-name')||{}).value||'').trim();
  if(!name){ alert('نام را وارد کنید.'); return; }
  const body = { name };
  if(isEdit){ const x = FIN.coa.find(c=>c.id===f); body.id = f; body.code = x.code; }
  else { const d = toLatinDigits((document.getElementById('coa-code')||{}).value||'').replace(/\D/g, ''); if(d.length!==1){ alert('یک رقم برای کد وارد کنید.'); return; } body.code = (f.parent||'') + d; }
  try{ await api('fin_coa_save', {method:'POST', body}); await loadFinData(); SF_DIRTY.closeCoa = false; closeCoa(); showToast('ذخیره شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteCoa(id){
  if(!confirm('این حساب حذف شود؟')) return;
  try{ await api('fin_coa_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closeCoa = false; closeCoa(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* جای هر کد در درخت (برای فرم سرفصل): «۶۱ هزینه‌های عملیاتی › ۶ هزینه‌ها» */
function coaPathOf(code){
  code = String(code||''); const coa = FIN.coa || [];
  const k = coa.find(c=>c.level===2 && code.startsWith(c.code)), g = coa.find(c=>c.level===1 && code.startsWith(c.code));
  return [g, k].filter(Boolean).map(c=>`${faDigits(c.code)} ${c.name}`).join(' › ');
}
