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
      <div class="mn-row coa-row coa-l1" ${ed ? `onclick="openCoa(${g.id})"` : ''}>${coaTogBtn(g.code)}<span class="coa-code num">${faDigits(g.code)}</span><span class="coa-name">${g.name}</span><span class="coa-flag">${btn('افزودن کل', `openCoa('new','${g.code}')`)}</span></div>
      ${coaIsOpen(g.code) ? ks.map(k=>{ const L = leaves.filter(l=>l.code.length>2 && l.code.startsWith(k.code)); L.forEach(l=>placed.add(l.code+'|'+l.name));
        return `<div class="mn-row coa-row coa-l2" ${ed ? `onclick="openCoa(${k.id})"` : ''}>${coaTogBtn(k.code)}<span class="coa-code num">${faDigits(k.code)}</span><span class="coa-name">${k.name}</span><span class="coa-flag">${fmtNum(L.length)} معین ${btn('افزودن معین', `openCoaLeaf('${k.code}')`)}</span></div>
        ${coaIsOpen(k.code) ? L.map(leafRow).join('') : ''}`; }).join('') : (ks.forEach(k=>leaves.filter(l=>l.code.length>2 && l.code.startsWith(k.code)).forEach(l=>placed.add(l.code+'|'+l.name))), '')}
    </div>`; }).join('');
  const orphan = leaves.filter(l=>!placed.has(l.code+'|'+l.name));
  const tools = `<button type="button" class="dt-colbtn" title="باز کردن همه" onclick="coaToggleAll(true)">+</button><button type="button" class="dt-colbtn" title="بستن همه" onclick="coaToggleAll(false)">−</button>
    <button type="button" class="dt-colbtn" title="دانلود اکسل" onclick="coaExcelDownload()">${ICO.excel}</button>
    ${ed ? `<input type="file" id="coa-upload" accept=".xlsx,.xls" style="display:none" onchange="coaExcelUpload(this)"/><button type="button" class="dt-colbtn" title="بارگذاری از اکسل (افزودن یا تغییر نام؛ چیزی حذف نمی‌شود)" onclick="document.getElementById('coa-upload').click()">${ICO.upload}</button><button class="btn" onclick="openCoa('new','')">+ گروه</button>` : ''}`;
  return pageShell({ title:'درخت حساب‌ها', tools:`<div class="dt-right coa-tools">${tools}</div>`, body:`${finNotes()}
    ${coa.length ? '' : '<div class="tf-note tf-keep" style="margin-bottom:12px">درخت حساب‌ها هنوز ساخته نشده — در «تنظیمات › دیتابیس» به‌روزرسانی 0011 را اجرا کنید.</div>'}
    <div class="dt-wrap" id="dt-src-coaTree"><div class="dt-card"><div class="dt-bar">${dtTitleHtml('درخت حساب‌ها', leaves.length)}<div class="dt-bar-r"><!--DT_PAGE_TOOLS--></div></div>
      <div class="coa-tree coa-in-card">${body}
      ${orphan.length ? `<div class="coa-group"><div class="mn-row coa-row coa-l1"><span class="coa-code"></span><span class="coa-name">بدون حساب کل</span></div>${orphan.map(leafRow).join('')}</div>` : ''}</div></div></div>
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
const fjEmptyLine = () => ({ code:'', personId:'', debit:0, credit:0, note:'' });
function openFinJournal(id){
  const j = id==='new' ? null : (FIN.journals||[]).find(x=>x.id===+id); if(id!=='new' && !j) return;
  sfForgetInputs('closeFinJournal');
  state.fjForm = j ? j.id : 'new';
  state.fjLines = j ? j.lines.map(l=>({ code:l.code, personId:l.personId||'', debit:l.debit, credit:l.credit, note:l.note })) : [fjEmptyLine(), fjEmptyLine()];
  render();
}
function closeFinJournal(){ state.fjForm = null; state.fjLines = null; state.fjCopyDesc = ''; render(); }
function fjRead(){
  (state.fjLines||[]).forEach((l, i)=>{ const g = f => document.getElementById(`fj-${i}-${f}`); if(!g('code')) return;
    l.code = fjCodeOf(g('code').value); l.personId = fjPersonOf(g('person').value); l.debit = parseFa(g('debit').value); l.credit = parseFa(g('credit').value); l.note = g('note').value; });
}
/* حساب و شخص با تایپ جست‌وجو می‌شوند (datalist): «کد — نام» و نام شخص */
const fjAccLabel = a => `${faDigits(a.code)} — ${a.name}`;
function fjCodeOf(v){ v = String(v||'').trim(); if(!v) return ''; const leaves = coaLeaves(), d = toLatinDigits(v).replace(/\D/g, '');
  const hit = leaves.find(a=>fjAccLabel(a)===v) || (d ? leaves.find(a=>a.code===d.slice(0, 4)) : null) || leaves.find(a=>a.name===v);
  return hit ? hit.code : ''; }
function fjPersonOf(v){ v = String(v||'').trim(); if(!v) return ''; const c = CUSTOMERS.find(x=>x.name===v); return c ? c.id : ''; }
function fjAdd(){ fjRead(); state.fjLines.push(fjEmptyLine()); render(); }
function fjDel(i){ fjRead(); state.fjLines.splice(i, 1); if(state.fjLines.length<2) state.fjLines.push(fjEmptyLine()); render(); }
function fjRecalc(){
  fjRead(); const d = state.fjLines.reduce((s,l)=>s+(+l.debit||0), 0), c = state.fjLines.reduce((s,l)=>s+(+l.credit||0), 0);
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = fmtNum(v); };
  set('fj-sum-d', d); set('fj-sum-c', c); const df = document.getElementById('fj-diff'); if(df) df.innerHTML = d===c ? '<span class="fin-a-receipt">متوازن</span>' : `<span class="fin-a-payment">اختلاف ${fmtNum(Math.abs(d-c))}</span>`;
}
function finJournalFormHtml(){
  if(!state.fjForm) return '';
  const isEdit = state.fjForm!=='new', j = isEdit ? (FIN.journals||[]).find(x=>x.id===state.fjForm) : null;
  if(isEdit && !j){ state.fjForm = null; return ''; }
  const t = getCurrentPersianYMD(), d = j ? { year:j.year, month:j.month, day:j.day } : t;
  const accs = coaLeaves(), money = (i, f, v) => `<input id="fj-${i}-${f}" class="inv-in num" data-no-value-restore inputmode="numeric" value="${v ? fmtNum(v) : ''}" placeholder="—" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';fjRecalc()"/>`;
  const lines = state.fjLines || [];
  const sumD = lines.reduce((s,l)=>s+(+l.debit||0), 0), sumC = lines.reduce((s,l)=>s+(+l.credit||0), 0);
  const row = (l, i) => `<tr>
    <td class="num ip-n">${faDigits(i+1)}</td>
    <td><input id="fj-${i}-code" class="inv-in" data-no-value-restore list="fj-acc-list" autocomplete="off" placeholder="کد یا نام حساب معین" value="${(()=>{ const a = accs.find(x=>x.code===String(l.code)); return a ? fjAccLabel(a).replace(/"/g,'&quot;') : ''; })()}"/></td>
    <td><input id="fj-${i}-person" class="inv-in" data-no-value-restore list="fj-person-list" autocomplete="off" oninput="fjPersonList(this.value)" onfocus="fjPersonList(this.value)" placeholder="—" value="${(()=>{ const c = CUSTOMERS.find(x=>String(x.id)===String(l.personId)); return c ? c.name.replace(/"/g,'&quot;') : ''; })()}"/></td>
    <td><input id="fj-${i}-note" class="inv-in" data-no-value-restore value="${String(l.note||'').replace(/"/g,'&quot;')}" placeholder="—"/></td>
    <td>${money(i, 'debit', l.debit)}</td><td>${money(i, 'credit', l.credit)}</td>
    <td><button type="button" class="ip-del" title="حذف ردیف" onclick="fjDel(${i})">×</button></td></tr>`;
  const fro = !!(j && (j.legacy || j.lockedAt));
  return stdFormHtml({ entity: j ? `سند دستی ${faDigits(j.docNo)}` : 'سند دستی', isEdit, name:'', width:960, stayOpen:true, noPrint:true, formKey:'journal', recordId: j ? j.id : null, readOnly:fro,
    onSave: fro ? null : 'saveFinJournal()', onClose:'closeFinJournal', onDelete: j && !fro ? `deleteFinJournal(${j.id})` : null, links: j ? docLinksHtml('journal', j) : '', tools: j ? docToolsHtml('journal', j) : '', body:`
    ${fro ? `<div class="tf-note tf-keep">${docRoNote(j)}</div>` : ''}
    <div class="ip-head ip-3"><div class="field"><label>شرح سند</label><input id="fj-desc" value="${String(j ? j.description : state.fjCopyDesc||'').replace(/"/g,'&quot;')}" placeholder="مثلاً: استهلاک ماهانه، سند اصلاحی"/></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('finj', d.year, d.month, d.day)}</div><div></div></div>
    <datalist id="fj-acc-list">${accs.map(a=>`<option value="${fjAccLabel(a).replace(/"/g,'&quot;')}"></option>`).join('')}</datalist>
    <datalist id="fj-person-list"></datalist>
    <div class="field"><div class="ip-wrap"><table class="ip-table ip-fj"><thead><tr><th>#</th><th>حساب</th><th>شخص (تفصیلی)</th><th>شرح ردیف</th><th>بدهکار</th><th>بستانکار</th><th></th></tr></thead>
      <tbody>${lines.map(row).join('')}</tbody>
      <tfoot><tr><td></td><td colspan="3"><button type="button" class="inv-add" onclick="fjAdd()">+ افزودن ردیف</button> <span id="fj-diff" style="margin-right:12px">${sumD===sumC ? '<span class="fin-a-receipt">متوازن</span>' : `<span class="fin-a-payment">اختلاف ${fmtNum(Math.abs(sumD-sumC))}</span>`}</span></td>
        <td class="num ip-total" id="fj-sum-d">${fmtNum(sumD)}</td><td class="num ip-total" id="fj-sum-c">${fmtNum(sumC)}</td><td></td></tr></tfoot></table></div></div>
    <div class="tf-note">هر ردیف فقط بدهکار یا بستانکار است و جمع دو ستون باید برابر باشد. برای حساب‌های دریافتنی و پرداختنی، شخص را انتخاب کنید تا در حساب آن شخص بیاید.</div>` });
}
async function saveFinJournal(){
  fjRead();
  const v = id => (document.getElementById(id)||{}).value || '';
  const day = v('cal-date-day-finj'); if(!day){ alert('تاریخ سند را انتخاب کنید.'); return; }
  const leaves = coaLeaves();
  const bad = state.fjLines.findIndex(l=>!l.code && (l.debit || l.credit));
  if(bad>=0){ alert(`ردیف ${faDigits(bad+1)}: حساب معین را از فهرست انتخاب کنید.`); return; }
  const lines = state.fjLines.filter(l=>l.code && (l.debit || l.credit)).map(l=>({ code:l.code, name:(leaves.find(a=>a.code===l.code)||{}).name || l.code, personId:l.personId||null, debit:+l.debit||0, credit:+l.credit||0, note:l.note }));
  if(lines.some(l=>l.debit && l.credit)){ alert('هر ردیف فقط بدهکار یا بستانکار است.'); return; }
  if(lines.length<2){ alert('سند حداقل دو ردیف با مبلغ دارد.'); return; }
  const d = lines.reduce((s,l)=>s+l.debit, 0), c = lines.reduce((s,l)=>s+l.credit, 0);
  if(d!==c){ alert(`جمع بدهکار (${fmtNum(d)}) و بستانکار (${fmtNum(c)}) برابر نیست.`); return; }
  const body = { year:v('cal-date-year-finj'), month:v('cal-date-month-finj'), day, description:v('fj-desc'), lines };
  if(state.fjForm!=='new') body.id = state.fjForm;
  try{ const r = await api('fin_journal_save', {method:'POST', body}); await loadFinData(); RPT_MEMO = null; state.fjForm = r.id; sfForgetInputs('closeFinJournal'); showToast('سند ذخیره شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteFinJournal(id){
  if(!await dkConfirm('این سند حذف شود؟')) return;
  try{ await api('fin_journal_delete', {method:'POST', body:{id}}); await loadFinData(); RPT_MEMO = null; SF_DIRTY.closeFinJournal = false; closeFinJournal(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ======================= تطبیق اسناد (تأیید اسناد با صورت‌حساب بانک) ======================= */
/* دریافت، پرداخت و انتقال‌های انجام‌شده‌ای که مدیر مالی هنوز (با صورت‌حساب بانک) تأیید نکرده؛ تأیید = همان «تطبیق بانکی» قبلی */
function setFinApvSub(t){ state.finApvSub = t; render(); }
function finApproveHtml(){
  /* تأیید اسناد: تطبیق بانکی (تأیید دریافت و پرداخت با صورت‌حساب بانک) و قفل اسناد (مدیر مالی) */
  const subs = [perm('approval.reconcile') ? ['bank','تطبیق بانکی'] : null, perm('approval.lock') ? ['lock','قفل اسناد'] : null].filter(Boolean);
  const sub = subs.some(x=>x[0]===state.finApvSub) ? state.finApvSub : subs[0][0];
  const tabs = subs.length > 1 ? stdTabsHtml(subs, sub, 'setFinApvSub') : '';
  if(sub==='lock') return finLockDocsHtml(tabs);
  const show = state.finApvShow || 'open';
  const list = finTxnsInScope().filter(t=>finDone(t) && (show==='all' || !t.reconciled)).sort((a,b)=>a.key-b.key || a.id-b.id);
  const party = t => t.personId ? ((CUSTOMERS.find(c=>c.id===t.personId)||{}).name||'') : '';
  const cols = [
    { id:'date', label:'تاریخ', width:96, sort:t=>t.key, text:t=>fmtDateShort(t.day, t.month, t.year), cell:t=>fmtDateShort(t.day, t.month, t.year) },
    { id:'no', label:'شماره', width:64, sort:t=>t.docNo, text:t=>t.docNo, cell:t=>`<span class="num">${faDigits(t.docNo)}</span>` },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'], ...FIN_KINDS], match:(t,v)=>t.kind===v, sort:t=>t.kind, text:t=>finKindLabel(t.kind), cell:t=>finKindBadge(t.kind) },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:finSubject, cell:finSubject },
    { id:'party', label:'طرف حساب', align:'right', keepDigits:true, filter:true, text:party, cell:t=>party(t)||'—' },
    { id:'account', label:'حساب', keepDigits:true, filter:true, text:t=>(finAcc(t.accountId)||{}).name||'', cell:t=>(finAcc(t.accountId)||{}).name||'—' },
    { id:'amount', label:'مبلغ (تومان)', sort:t=>t.amount, text:t=>t.amount, cell:finAmountHtml },
    { id:'state', label:'وضعیت', text:t=>t.reconciled ? 'تأییدشده' : 'تأییدنشده', cell:t=>t.reconciled ? stPill('تأییدشده','g') : stPill('تأییدنشده','a') },
  ];
  const ids = list.filter(t=>!t.reconciled).map(t=>t.id);
  return pageShell({ title:'تطبیق بانکی', tableKey:'finApprove', tabs, tools:`${finUnitPicker()}
      <div class="inv-mode fin-budmode"><button type="button" class="${show==='open'?'on':''}" onclick="state.finApvShow='open';render()">تأییدنشده</button><button type="button" class="${show==='all'?'on':''}" onclick="state.finApvShow='all';render()">همه</button></div>
      ${dtToolsHtml('finApprove', cols)}${ids.length ? `<button class="btn" onclick="finApprove([${ids.join(',')}], true)">تأیید همه (${fmtNum(ids.length)})</button>` : ''}`,
    body:`${dentikTable('finApprove', { cols, list, emptyText: show==='open' ? 'سند تأییدنشده‌ای نیست' : 'سندی نیست', rowClick:t=>`openFinTxn(${t.id})`,
      rowActions:t=>`<td class="dt-actions" style="white-space:nowrap" onclick="event.stopPropagation()"><button type="button" class="btn secondary small" onclick="finApprove([${t.id}], ${!t.reconciled})">${t.reconciled ? 'لغو تأیید' : 'تأیید'}</button></td>`, actionsWidth:90 })}
    <div class="tf-note">اسناد انجام‌شده را با صورت‌حساب بانک یا مدارک مقایسه و تأیید کنید. ویرایش و ثبت سند در «تراکنش» است؛ تأیید فقط اینجا و فقط با دسترسی «تنظیمات مالی».</div>` });
}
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
