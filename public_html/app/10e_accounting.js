/* ======================= حسابداری › درخت حساب‌ها (کدینگ سه‌سطحی) =======================
   گروه (۱ رقم، مثل ۶ هزینه‌ها) › حساب کل (۲ رقم، مثل ۶۱ هزینه‌های عملیاتی) › حساب معین (۴ رقم، مثل ۶۱۲۰ اجاره).
   گروه و کل در جدول fin_coa (migration 0011)؛ معین‌ها همان سرفصل‌ها (fin_categories) و حساب‌های سیستمی دفتر کل (RPT_ACC)‌اند
   و با دو رقم اول کدشان زیر حساب کل می‌نشینند. مدیر مالی (دسترسی «تنظیمات مالی») گروه، کل و معین اضافه، ویرایش و حذف می‌کند. */
const coaCan = () => perm('coa.edit');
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
function coaSetQ(v){ state.coaQ = v; render(); const el = document.getElementById('coa-q'); if(el){ el.focus(); try{ el.setSelectionRange(v.length, v.length); }catch(e){} } }
function finCoaHtml(){
  const coa = FIN.coa || [], leaves = coaLeaves(), ed = coaCan();
  const groups = coa.filter(x=>x.level===1), kols = coa.filter(x=>x.level===2);
  const btn = (label, oc) => ed ? `<button type="button" class="btn secondary small" onclick="event.stopPropagation();${oc}">${label}</button>` : '';
  const leafRow = l => `<div class="mn-row coa-row coa-l3 ${l.cat && !l.cat.active ? 'off' : ''}" ${ed ? (l.cat ? `onclick="openFinCat(${l.cat.id})"` : `onclick="openCoaSys('${l.code}')"`) : ''}>
      <span class="coa-code num">${faDigits(l.code)}</span><span class="coa-name" title="${String(l.name).replace(/"/g,'&quot;')}">${catShort(l.name)}</span>
      <span class="coa-flag">${(l.cat ? finCatIsDetail(l.cat) : finCodeIsDetail(l.code)) ? stPill('تفصیل‌پذیر', 'b') : ''}${l.cat && l.cat.ctrl ? stPill('کنترلی', 'a') : ''}${l.cat && !l.cat.active ? stPill('غیرفعال', 'n') : ''}</span></div>`;
  const placed = new Set();
  /* جست‌وجو در درخت: کد یا نام حساب؛ با جست‌وجو شاخه‌های هم‌خوان باز می‌شوند */
  const qt = srchTokens(state.coaQ || ''), hit = x => srchMatch([x.code, x.name], qt);
  const open = c => qt.length ? true : coaIsOpen(c);
  kols.forEach(k=>leaves.filter(l=>l.code.length>2 && l.code.startsWith(k.code)).forEach(l=>placed.add(l.code+'|'+l.name)));
  const orphanHit = l => !qt.length || hit(l);
  const body = groups.map(g=>{
    let ks = kols.filter(k=>k.code[0]===g.code);
    if(qt.length && !hit(g)) ks = ks.filter(k=>hit(k) || leaves.some(l=>l.code.length>2 && l.code.startsWith(k.code) && hit(l)));
    if(qt.length && !hit(g) && !ks.length) return '';
    return `<div class="coa-group">
      <div class="mn-row coa-row coa-l1" ${ed ? `onclick="openCoa(${g.id})"` : ''}>${coaTogBtn(g.code)}<span class="coa-code num">${faDigits(g.code)}</span><span class="coa-name">${g.name}</span><span class="coa-flag">${btn('افزودن کل', `openCoa('new','${g.code}')`)}</span></div>
      ${open(g.code) ? ks.map(k=>{ const L0 = leaves.filter(l=>l.code.length>2 && l.code.startsWith(k.code)), L = qt.length && !hit(g) && !hit(k) ? L0.filter(hit) : L0; L0.forEach(l=>placed.add(l.code+'|'+l.name));
        return `<div class="mn-row coa-row coa-l2" ${ed ? `onclick="openCoa(${k.id})"` : ''}>${coaTogBtn(k.code)}<span class="coa-code num">${faDigits(k.code)}</span><span class="coa-name">${k.name}</span><span class="coa-flag">${fmtNum(L.length)} معین ${btn('افزودن معین', `openCoaLeaf('${k.code}')`)}</span></div>
        ${open(k.code) ? L.map(leafRow).join('') : ''}`; }).join('') : (ks.forEach(k=>leaves.filter(l=>l.code.length>2 && l.code.startsWith(k.code)).forEach(l=>placed.add(l.code+'|'+l.name))), '')}
    </div>`; }).join('');
  const orphan = leaves.filter(l=>!placed.has(l.code+'|'+l.name) && orphanHit(l));
  const tools = `<label class="pg-search ${state.coaQ ? 'has-val' : ''}" title="جست‌وجو"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="coa-q" type="text" placeholder="جستجو" value="${String(state.coaQ || '').replace(/"/g, '&quot;')}" oninput="coaSetQ(this.value)"/></label><button type="button" class="dt-colbtn" title="باز کردن همه" onclick="coaToggleAll(true)">+</button><button type="button" class="dt-colbtn" title="بستن همه" onclick="coaToggleAll(false)">−</button>
    <button type="button" class="dt-colbtn" title="دانلود اکسل" onclick="coaExcelDownload()">${ICO.excel}</button>
    ${ed ? `<input type="file" id="coa-upload" accept=".xlsx,.xls" style="display:none" onchange="coaExcelUpload(this)"/><button type="button" class="dt-colbtn" title="بارگذاری از اکسل (افزودن یا تغییر نام؛ چیزی حذف نمی‌شود)" onclick="document.getElementById('coa-upload').click()">${ICO.upload}</button><button class="btn" onclick="openCoa('new','')">+ گروه</button>` : ''}`;
  return pageShell({ title:'درخت حساب‌ها', tools:`<div class="dt-right coa-tools">${tools}</div>`, body:`${finNotes()}
    ${coa.length ? '' : '<div class="tf-note tf-keep" style="margin-bottom:12px">درخت حساب‌ها هنوز ساخته نشده — در «تنظیمات › دیتابیس» به‌روزرسانی 0011 را اجرا کنید.</div>'}
    <div class="dt-wrap" id="dt-src-coaTree"><div class="dt-card"><div class="dt-bar">${dtTitleHtml('درخت حساب‌ها', leaves.length)}<div class="dt-bar-r"><!--DT_PAGE_TOOLS--></div></div>
      <div class="coa-tree coa-in-card">${body}
      ${orphan.length ? `<div class="coa-group"><div class="mn-row coa-row coa-l1"><span class="coa-code"></span><span class="coa-name">بدون حساب کل</span></div>${orphan.map(leafRow).join('')}</div>` : ''}</div></div></div>
    <div class="tf-note">کدینگ سه‌سطحی: گروه (یک رقم) › حساب کل (دو رقم) › حساب معین (چهار رقم، همان سرفصل‌ها). هر معین با دو رقم اول کدش زیر حساب کل می‌آید. برچسب «تفصیل‌پذیر» یعنی در دریافت، پرداخت و سند دستی انتخاب طرف حساب روی آن اجباری است. همهٔ حساب‌ها قابل ویرایش‌اند؛ روی هر ردیف بزنید.</div>` });
}
/* معینِ ثابت (دریافتنی، پرداختنی، موجودی، …): نام و تفصیل‌پذیری */
function openCoaSys(code){ sfForgetInputs('closeCoaSys'); state.coaSys = String(code); render(); }
function closeCoaSys(){ state.coaSys = null; render(); }
function coaSysFormHtml(){
  if(!state.coaSys) return '';
  const code = state.coaSys, a = Object.values(RPT_ACC).find(x=>x[0]===code); if(!a){ state.coaSys = null; return ''; }
  return stdFormHtml({ entity:'حساب معین', isEdit:true, name:`${faDigits(code)} — ${a[1]}`, width:520, noPrint:true, noAutoSave:true, onSave:'saveCoaSys()', onClose:'closeCoaSys', body:`
    <div class="field"><label>نام حساب</label><input id="cs-name" value="${String(a[1]).replace(/"/g,'&quot;')}"/></div>
    <div class="field"><label>تفصیل</label><label class="fin-check"><input type="checkbox" id="cs-detail" ${finCodeIsDetail(code) ? 'checked' : ''}/> تفصیل‌پذیر — در دریافت، پرداخت و سند دستی انتخاب طرف حساب (تفصیلی) اجباری است</label></div>
    <div class="de-hint">کد حساب (${faDigits(code)}) ثابت است چون گزارش‌ها و سندهای خودکار با آن کار می‌کنند؛ نام و تفصیل‌پذیری آزاد است.</div>` });
}
async function saveCoaSys(){
  const code = state.coaSys, name = (document.getElementById('cs-name')||{}).value || '';
  try{ await api('fin_coa_ov_save', { method:'POST', body:{ code, name:name.trim(), detail:(document.getElementById('cs-detail')||{}).checked } }); await loadFinData(); RPT_MEMO = null; state.coaSys = null; render(); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message || 'خطا در ثبت'); return false; }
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
  try{ await api('fin_coa_save', {method:'POST', body}); await loadFinData(); SF_DIRTY.closeCoa = false; closeCoa(); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteCoa(id){
  if(!await dkConfirm('این حساب حذف شود؟')) return;
  try{ await api('fin_coa_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closeCoa = false; closeCoa(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* جای هر کد در درخت (برای فرم سرفصل): «۶۱ هزینه‌های عملیاتی › ۶ هزینه‌ها» */
function coaPathOf(code){
  code = String(code||''); const coa = FIN.coa || [];
  const k = coa.find(c=>c.level===2 && code.startsWith(c.code)), g = coa.find(c=>c.level===1 && code.startsWith(c.code));
  return [g, k].filter(Boolean).map(c=>`${faDigits(c.code)} ${c.name}`).join(' › ');
}

/* ---- درخت: باز و بسته شدن ردیف‌های گروه و کل (state.coaOpen = کدهای باز؛ پیش‌فرض همه بسته) ---- */
function coaIsOpen(code){ return (state.coaOpen||[]).includes(code); }
function coaToggle(code){ const o = state.coaOpen || []; state.coaOpen = o.includes(code) ? o.filter(x=>x!==code) : o.concat([code]); render(); }
function coaToggleAll(open){ state.coaOpen = open ? (FIN.coa||[]).map(c=>c.code) : []; render(); }
const coaTogBtn = code => `<button type="button" class="coa-tog" title="${coaIsOpen(code) ? 'بستن' : 'باز کردن'}" onclick="event.stopPropagation();coaToggle('${code}')">${coaIsOpen(code) ? '−' : '+'}</button>`;

/* ---- اکسل درخت حساب‌ها: ستون‌های کد، نام، سطح؛ بارگذاری = افزودن یا تغییر نام (هیچ حسابی حذف نمی‌شود) ---- */
const COA_XLSX_HEAD = ['کد','نام','سطح'];
const coaLevelLabel = code => code.length===1 ? 'گروه' : code.length===2 ? 'کل' : 'معین';
function coaExcelDownload(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const rows = (FIN.coa||[]).map(c=>[c.code, c.name, coaLevelLabel(c.code)]).concat(coaLeaves().map(l=>[l.code, l.name, 'معین'])).sort((a,b)=>String(a[0]).localeCompare(String(b[0])));
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([COA_XLSX_HEAD, ...rows]), 'درخت حساب');
  XLSX.writeFile(wb, 'dentik-درخت-حساب.xlsx');
}
async function coaExcelUpload(input){
  const file = input.files && input.files[0]; input.value = ''; if(!file) return;
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد'); return; }
  const wb = XLSX.read(await file.arrayBuffer(), { type:'array' }), rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header:1 }).slice(1);
  const items = rows.map(r=>({ code: toLatinDigits(String(r[0]||'')).replace(/\D/g, ''), name: String(r[1]||'').trim() })).filter(x=>x.code && x.name).sort((a,b)=>a.code.length-b.code.length);
  if(!items.length){ alert('ردیفی با کد و نام پیدا نشد. ستون‌ها: کد، نام، سطح'); return; }
  let added = 0, renamed = 0; const errs = [];
  for(const x of items){
    try{
      if(x.code.length<=2){ const c = (FIN.coa||[]).find(k=>k.code===x.code);
        if(!c){ await api('fin_coa_save', {method:'POST', body:{ code:x.code, name:x.name }}); added++; }
        else if(c.name!==x.name){ await api('fin_coa_save', {method:'POST', body:{ id:c.id, code:c.code, name:x.name }}); renamed++; }
      } else if(x.code.length===4){ const c = FIN.cats.find(k=>String(finCatCode(k))===x.code), sys = Object.values(RPT_ACC).some(a=>a[0]===x.code);
        if(!c && !sys){ await api('fin_category_save', {method:'POST', body:{ name:x.name, type:coaTypeOf(x.code), code:x.code }}); added++; }
        else if(c && c.name!==x.name){ await api('fin_category_save', {method:'POST', body:{ id:c.id, name:x.name, type:c.type, code:c.code, parentId:c.parentId||'', ctrl:c.ctrl, active:c.active }}); renamed++; }
      } else errs.push(`${x.code}: کد باید ۱، ۲ یا ۴ رقم باشد`);
    }catch(e){ errs.push(`${x.code}: ${e.message||'خطا'}`); }
    if(x.code.length<=2) await loadFinData();
  }
  await loadFinData(); render();
  showToast(`${fmtNum(added)} حساب افزوده و ${fmtNum(renamed)} نام اصلاح شد`);
  if(errs.length) alert('این ردیف‌ها ثبت نشدند:\n' + errs.slice(0, 15).join('\n'));
}

/* ======================= سند حسابداری دستی ======================= */
/* حساب‌های «اسناد دریافتنی / پرداختنی» تفصیل‌پذیر نیستند (شخص روی ردیفشان گذاشته نمی‌شود) */
function fjNoDetail(code){
  const c = String(code||''); if(!c) return false;
  return (FIN.coa||[]).some(a=>a.code && c.startsWith(String(a.code)) && /اسناد\s*(دریافتنی|پرداختنی)/.test(a.name||''));
}
/* معینِ تفصیل‌پذیر (فرم سرفصل ← «تفصیل‌پذیر»؛ پیش‌فرض: دریافتنی، پرداختنی، حقوق پرداختنی، مساعده، شرکا): انتخاب تفصیلی روی ردیفش اجباری است */
function fjDetailable(code){
  const c = String(code||''); if(!c || fjNoDetail(c)) return false;
  const leaf = coaLeaves().find(x=>x.code===c);
  return leaf && leaf.cat ? finCatIsDetail(leaf.cat) : finCodeIsDetail(c);
}
/* سندهای دستیِ قبلی که روی این حساب‌ها تفصیل دارند: برای اصلاح فهرست می‌شوند */
function fjDetailViolations(){
  const out = [];
  (FIN.journals||[]).forEach(j=>{ if((j.lines||[]).some(l=>l.personId && fjNoDetail(l.code))) out.push(j); });
  return out;
}
function fjDetailNote(){
  const v = fjDetailViolations(); if(!v.length) return '';
  return `<div class="tf-note tf-keep" style="margin-bottom:10px;color:#B45309">${fmtNum(v.length)} سند دستی روی حساب‌های «اسناد دریافتنی / پرداختنی» تفصیل (شخص) دارد؛ این حساب‌ها تفصیل‌پذیر نیستند و باید اصلاح شوند: ${v.slice(0, 30).map(j=>`<a class="cust-link" onclick="openFinJournal(${j.id})">سند ${faDigits(j.docNo||j.id)}</a>`).join('، ')}${v.length>30 ? ' …' : ''}</div>`;
}
const fjEmptyLine = () => ({ code:'', personId:'', debit:0, credit:0, note:'' });
function openFinJournal(id, opt){
  state.fjOpenY = (id==='new' && opt && opt.opening) ? +opt.opening : 0;
  const j = id==='new' ? null : (FIN.journals||[]).find(x=>x.id===+id); if(id!=='new' && !j) return;
  sfForgetInputs('closeFinJournal');
  state.fjForm = j ? j.id : 'new';
  state.fjLines = j ? j.lines.map(l=>({ code:l.code, personId:l.personId||'', debit:l.debit, credit:l.credit, note:l.note })) : [fjEmptyLine(), fjEmptyLine()];
  render();
}
function closeFinJournal(){ state.fjForm = null; state.fjLines = null; state.fjCopyDesc = ''; render(); }
function fjRead(){
  (state.fjLines||[]).forEach((l, i)=>{ const g = f => document.getElementById(`fj-${i}-${f}`); if(!g('code')) return;
    l.code = fjCodeOf(g('code').value); l.personId = fjPersonOf(g('person').value); l.debit = moneyOut(g('debit').value); l.credit = moneyOut(g('credit').value); l.note = g('note').value; });
}
/* حساب و شخص با تایپ جست‌وجو می‌شوند (datalist): «کد — نام» و نام شخص */
const fjAccLabel = a => `${faDigits(a.code)} — ${a.name}`;
function fjCodeOf(v){ v = String(v||'').trim(); if(!v) return ''; const leaves = coaLeaves(), d = toLatinDigits(v).replace(/\D/g, '');
  const hit = leaves.find(a=>fjAccLabel(a)===v) || (d ? leaves.find(a=>a.code===d.slice(0, 4)) : null) || leaves.find(a=>a.name===v);
  return hit ? hit.code : ''; }
function fjPersonOf(v){ v = String(v||'').trim(); if(!v) return ''; const c = CUSTOMERS.find(x=>x.name===v); return c ? c.id : ''; }
/* با انتخاب حساب، فیلد شخص همان لحظه فعال یا غیرفعال می‌شود و تفصیلیِ ردیفِ تفصیل‌ناپذیر پاک می‌شود */
function fjCodePicked(){ fjRead(); state.fjLines.forEach(l=>{ if(l.code && !fjDetailable(l.code)) l.personId = ''; }); render(); }
/* مانده شخصِ انتخاب‌شده زیر فیلدش (بعد از انتخاب هم می‌ماند) */
function fjBalHtml(pid){ if(!pid) return ''; const b = Math.round(finPersonBalance(+pid)); return b ? `مانده ${fmtMoney(Math.abs(b))} ${b>0 ? 'بدهکار' : 'بستانکار'}` : 'مانده صفر'; }
function fjPersonPicked(inp){ const i = (inp.id.match(/fj-(\d+)-person/)||[])[1], el = document.getElementById(`fj-${i}-bal`); if(el) el.textContent = fjBalHtml(fjPersonOf(inp.value)); }
function fjAdd(){ fjRead(); state.fjLines.push(fjEmptyLine()); render(); }
function fjDel(i){ fjRead(); state.fjLines.splice(i, 1); if(state.fjLines.length<2) state.fjLines.push(fjEmptyLine()); render(); }
function fjRecalc(){
  fjRead(); const d = state.fjLines.reduce((s,l)=>s+(+l.debit||0), 0), c = state.fjLines.reduce((s,l)=>s+(+l.credit||0), 0);
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = fmtMoney(v); };
  set('fj-sum-d', d); set('fj-sum-c', c); const df = document.getElementById('fj-diff'); if(df) df.innerHTML = d===c ? '<span class="fin-a-receipt">متوازن</span>' : `<span class="fin-a-payment">اختلاف ${fmtMoney(Math.abs(d-c))}</span>`;
}
function finJournalFormHtml(){
  if(!state.fjForm) return '';
  const isEdit = state.fjForm!=='new', j = isEdit ? (FIN.journals||[]).find(x=>x.id===state.fjForm) : null;
  if(isEdit && !j){ state.fjForm = null; return ''; }
  const t = getCurrentPersianYMD(), d = j ? { year:j.year, month:j.month, day:j.day } : (state.fjOpenY ? { year:faDigits(state.fjOpenY), month:MONTHS[0], day:'۱' } : t);
  const accs = coaLeaves(), money = (i, f, v) => `<input id="fj-${i}-${f}" class="inv-in num" data-no-value-restore inputmode="numeric" value="${v ? moneyIn(v) : ''}" placeholder="—" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';fjRecalc()"/>`;
  const lines = state.fjLines || [];
  const sumD = lines.reduce((s,l)=>s+(+l.debit||0), 0), sumC = lines.reduce((s,l)=>s+(+l.credit||0), 0);
  const row = (l, i) => `<tr>
    <td class="num ip-n">${faDigits(i+1)}</td>
    <td><input id="fj-${i}-code" class="inv-in" data-no-value-restore data-lp="fjacc" autocomplete="off" onfocus="lpOpen(this)" oninput="lpOpen(this)" onclick="lpOpen(this)" placeholder="کد یا نام حساب معین" value="${(()=>{ const a = accs.find(x=>x.code===String(l.code)); return a ? fjAccLabel(a).replace(/"/g,'&quot;') : ''; })()}"/></td>
    <td><input id="fj-${i}-person" class="inv-in" data-no-value-restore data-lp="fjperson" autocomplete="off" ${!l.code ? 'disabled title="اول حساب را انتخاب کنید"' : !fjDetailable(l.code) ? 'disabled title="این حساب تفصیل‌پذیر نیست"' : ''} onfocus="lpOpen(this)" oninput="lpOpen(this)" onclick="lpOpen(this)" placeholder="${!l.code ? 'اول حساب' : fjDetailable(l.code) ? 'انتخاب تفصیلی (اجباری)' : 'تفصیل‌پذیر نیست'}" value="${(()=>{ const c = custByIdS(l.personId); return c ? c.name.replace(/"/g,'&quot;') : ''; })()}"/><div id="fj-${i}-bal" class="fin-dim" style="font-size:11px;margin:2px 4px 0">${fjBalHtml(l.personId)}</div></td>
    <td><input id="fj-${i}-note" class="inv-in" data-no-value-restore value="${String(l.note||'').replace(/"/g,'&quot;')}" placeholder="—"/></td>
    <td>${money(i, 'debit', l.debit)}</td><td>${money(i, 'credit', l.credit)}</td>
    <td><button type="button" class="ip-del" title="حذف ردیف" onclick="fjDel(${i})">×</button></td></tr>`;
  const fro = !!(j && j.lockedAt);
  return stdFormHtml({ entity: j ? `سند دستی ${faDigits(j.docNo)}` : 'سند دستی', isEdit, name:'', width:960, stayOpen:true, noPrint:true, formKey:'journal', recordId: j ? j.id : null, readOnly:fro,
    onSave: fro ? null : 'saveFinJournal()', onClose:'closeFinJournal', onDelete: j && !fro ? `deleteFinJournal(${j.id})` : null, links: j ? docLinksHtml('journal', j) : '', tools: j ? docToolsHtml('journal', j) : '', body:`
    ${fro ? `<div class="tf-note tf-keep">${docRoNote(j)}</div>` : ''}
    <div class="ip-head ip-3"><div class="field"><label>شرح سند</label><input id="fj-desc" value="${String(j ? j.description : (state.fjOpenY ? `سند افتتاحیه سال ${faDigits(state.fjOpenY)}` : state.fjCopyDesc||'')).replace(/"/g,'&quot;')}" placeholder="مثلاً: استهلاک ماهانه، سند اصلاحی"/></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('finj', d.year, d.month, d.day)}</div><div></div></div>
    ${docMetaFieldsHtml('fj', j, fro ? 'disabled' : '')}
    <div class="field"><div class="ip-wrap"><table class="ip-table ip-fj"><thead><tr><th>#</th><th>حساب</th><th>شخص (تفصیلی)</th><th>شرح ردیف</th><th>بدهکار</th><th>بستانکار</th><th></th></tr></thead>
      <tbody>${lines.map(row).join('')}</tbody>
      <tfoot><tr><td></td><td colspan="3"><button type="button" class="inv-add" onclick="fjAdd()">+ افزودن ردیف</button> <span id="fj-diff" style="margin-right:12px">${sumD===sumC ? '<span class="fin-a-receipt">متوازن</span>' : `<span class="fin-a-payment">اختلاف ${fmtMoney(Math.abs(sumD-sumC))}</span>`}</span></td>
        <td class="num ip-total" id="fj-sum-d">${fmtMoney(sumD)}</td><td class="num ip-total" id="fj-sum-c">${fmtMoney(sumC)}</td><td></td></tr></tfoot></table></div></div>
    <div class="tf-note">هر ردیف فقط بدهکار یا بستانکار است و جمع دو ستون باید برابر باشد. برای حساب‌های دریافتنی و پرداختنی، شخص را انتخاب کنید تا در حساب آن شخص بیاید.</div>` });
}
async function saveFinJournal(){
  fjRead();
  const v = id => (document.getElementById(id)||{}).value || '';
  const day = v('cal-date-day-finj'); if(!day){ alert('تاریخ سند را انتخاب کنید.'); return; }
  const leaves = coaLeaves();
  const bad = state.fjLines.findIndex(l=>!l.code && (l.debit || l.credit));
  if(bad>=0){ alert(`ردیف ${faDigits(bad+1)}: حساب معین را از فهرست انتخاب کنید.`); return; }
  const jOld = state.fjForm && state.fjForm!=='new' ? (FIN.journals||[]).find(x=>x.id===state.fjForm) : null;   /* سند منتقل‌شده از نرم‌افزار قبلی: تفصیلی‌های خالی قدیمی مانع ثبت اصلاح نمی‌شوند */
  if(!(jOld && (jOld.legacy || jOld.kind==='opening'))){ const md = state.fjLines.findIndex(l=>(l.debit || l.credit) && fjDetailable(l.code) && !l.personId); if(md>=0){ alert(`ردیف ${faDigits(md+1)}: حساب «${(coaLeaves().find(a=>a.code===state.fjLines[md].code)||{}).name || state.fjLines[md].code}» تفصیل‌پذیر است؛ تفصیلی (شخص) را انتخاب کنید.`); return; } }
    { const bd = (jOld && (jOld.legacy || jOld.kind==='opening')) ? -1 : state.fjLines.findIndex(l=>l.personId && l.code && !fjDetailable(l.code)); if(bd>=0){ alert(`ردیف ${faDigits(bd+1)}: حساب «${(coaLeaves().find(a=>a.code===state.fjLines[bd].code)||{}).name || state.fjLines[bd].code}» تفصیل‌پذیر نیست؛ شخص را از این ردیف بردارید (یا در فرم سرفصل، «تفصیل‌پذیر» را روشن کنید).`); return; } }
  const lines = state.fjLines.filter(l=>l.code && (l.debit || l.credit)).map(l=>({ code:l.code, name:(leaves.find(a=>a.code===l.code)||{}).name || l.code, personId:l.personId||null, debit:+l.debit||0, credit:+l.credit||0, note:l.note }));
  if(lines.some(l=>l.debit && l.credit)){ alert('هر ردیف فقط بدهکار یا بستانکار است.'); return; }
  if(lines.length<2){ alert('سند حداقل دو ردیف با مبلغ دارد.'); return; }
  const d = lines.reduce((s,l)=>s+l.debit, 0), c = lines.reduce((s,l)=>s+l.credit, 0);
  if(d!==c){ alert(`جمع بدهکار (${fmtMoney(d)}) و بستانکار (${fmtMoney(c)}) برابر نیست.`); return; }
  const body = { year:v('cal-date-year-finj'), month:v('cal-date-month-finj'), day, description:v('fj-desc'), ownerId:v('fj-owner'), lines };
  if(state.fjForm!=='new') body.id = state.fjForm; else if(state.fjOpenY){ const ex = openJournalOf(state.fjOpenY); if(ex){ alert(`برای ${faDigits(state.fjOpenY)} از قبل سند افتتاحیه (سند ${faDigits(ex.docNo)}) هست؛ همان را ویرایش کنید.`); return; } body.kind = 'opening'; }
  try{ const r = await api('fin_journal_save', {method:'POST', body}); await loadFinData(); RPT_MEMO = null; state.fjForm = r.id; sfForgetInputs('closeFinJournal'); showToast('سند ثبت شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteFinJournal(id){
  if(!await dkConfirm('این سند حذف شود؟')) return;
  try{ await api('fin_journal_delete', {method:'POST', body:{id}}); await loadFinData(); RPT_MEMO = null; SF_DIRTY.closeFinJournal = false; closeFinJournal(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ======================= تطبیق اسناد (تأیید اسناد با صورت‌حساب بانک) ======================= */
/* دریافت، پرداخت و انتقال‌های انجام‌شده‌ای که مدیر مالی هنوز (با صورت‌حساب بانک) تأیید نکرده؛ تأیید = همان «تطبیق بانکی» قبلی */
function setFinApvSub(t){ state.finApvSub = t; render(); }
/* تأیید اسناد: تأیید (تطبیق بانکی دریافت و پرداخت) و قفل همهٔ اسناد در یک صفحه و یک جدول (finLockDocsHtml در 10k_doc_links.js) */
function finApproveHtml(){ return finLockDocsHtml(''); }
async function finApprove(ids, approved){
  try{ await api('fin_txn_approve', {method:'POST', body:{ ids, approved }}); await loadFinData(); showToast(approved ? 'تأیید شد' : 'تأیید لغو شد'); render(); }
  catch(e){ alert(e.message||'خطا'); }
}

/* فهرست پیشنهادی اشخاص سند حسابداری: فقط ۵۰ مورد هم‌خوان با تایپ (قبلاً همهٔ ده‌ها هزار شخص در فرم ساخته می‌شد) */
function fjPersonList(q){
  const dl = document.getElementById('fj-person-list'); if(!dl) return;
  const toks = srchTokens(q), out = [];
  for(const c of CUSTOMERS){ if(c.mergedInto) continue; if(!toks.length || srchMatchRow(c, ['name','phone'], toks)){ out.push(c); if(out.length >= 50) break; } }
  dl.innerHTML = out.map(c=>`<option value="${String(c.name).replace(/"/g,'&quot;')}"></option>`).join('');
}
