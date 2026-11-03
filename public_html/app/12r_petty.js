/* ======================= مالی › تنخواه =======================
   حساب تنخواه یک حساب معمولی (نوع «تنخواه») است که در «حساب‌ها» تعریف می‌شود: تنخواه‌دار، حساب معین و سقف.
   این تب فقط فهرست دریافت و پرداخت همان حساب‌هاست. تنخواه‌دار فقط تنخواه خودش را می‌بیند و دریافت/پرداخت را با سرفصل مربوط ثبت می‌کند.
   سند حسابداری همان لحظه صادر می‌شود، ولی «تأییدنشده» است تا مدیر یکی‌یکی تأیید کند؛ نام تأییدکننده و زمان در سند و همین جدول می‌ماند.
   شارژ تنخواه = انتقال (یا پرداخت) خزانه‌دار از بانک/صندوق به حساب تنخواه؛ گزارش یا دکمهٔ جدایی ندارد. */
const pettyAll = () => FIN.accounts.filter(a=>a.kind==='petty');
const pettyMine = a => !!a.personId && (FIN.myPersons||[]).includes(a.personId);
const pettyFunds = () => pettyAll().filter(a=>perm('petty.all') || pettyMine(a));
const pettyUsable = () => pettyFunds().filter(a=>a.active);

function pettyHtml(){
  const funds = pettyFunds(), ids = new Set(funds.map(f=>f.id)), P = finPeriod();
  const rows = FIN.txns.filter(t=>(ids.has(t.accountId) && (t.kind==='receipt' || t.kind==='payment')) || (t.kind==='transfer' && ids.has(t.toAccountId))).filter(t=>t.key>=P.a && t.key<=P.b);
  const acc = t => t.kind==='transfer' ? t.toAccountId : t.accountId;
  /* ماندهٔ هر تنخواه بعد از هر سند (به ترتیب تاریخ؛ از ماندهٔ افتتاحیهٔ حساب) */
  const runBal = new Map(), run = {};
  FIN.txns.filter(t=>finDone(t) && (ids.has(t.accountId) || ids.has(t.toAccountId))).sort((a,b)=>a.key-b.key || a.id-b.id).forEach(t=>{
    [t.accountId, t.toAccountId].forEach(fid=>{ if(!fid || !ids.has(fid)) return; if(run[fid]===undefined) run[fid] = (finAcc(fid)||{}).opening||0;
      run[fid] += (t.kind==='receipt' || (t.kind==='transfer' && t.toAccountId===fid)) ? t.amount : -t.amount; if(fid===acc(t)) runBal.set(t.id, run[fid]); }); });
  const accName = t => (finAcc(acc(t))||{}).name || '—';
  const who = t => { const a = finAcc(acc(t)); return a && a.personId ? personLabel(custById(a.personId)) : ''; };
  const typ = t => t.kind==='transfer' ? 'شارژ' : t.kind==='receipt' ? 'دریافت' : 'پرداخت';
  const canEdit = t => t.kind!=='transfer' && (perm('petty.edit') || perm('petty.delete'));
  const apprBy = t => (t.approval||'approved')==='approved' && t.approvedBy ? `${docUserName(t.approvedBy)||''}${t.approvedAt ? ' — '+isoToFaDateTime(t.approvedAt).date : ''}` : '';
  const cols = [
    { id:'no', label:'شماره', width:64, sort:t=>t.docNo, cell:t=>faDigits(t.docNo) },
    { id:'date', label:'تاریخ', width:96, range:'date', sort:t=>t.key, cell:t=>fmtDateShort(t.day, t.month, t.year) },
    { id:'acc', label:'تنخواه', align:'right', keepDigits:true, filter:true, text:accName, cell:accName },
    { id:'who', label:'تنخواه‌دار', defaultHidden:true, align:'right', keepDigits:true, filter:true, text:who, cell:t=>who(t)||'—' },
    { id:'type', label:'نوع', filter:'select', options:[['all','همه'],['دریافت','دریافت'],['پرداخت','پرداخت'],['شارژ','شارژ']], match:(t,v)=>typ(t)===v, text:typ, cell:t=>stPill(typ(t), t.kind==='payment' ? 'r' : t.kind==='receipt' ? 'g' : 'b') },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:finSubject, cell:t=>`${t.kind==='transfer' ? `شارژ از «${(finAcc(t.accountId)||{}).name||'—'}»` : finSubject(t)}${t.note ? `<span class="fin-sub">${String(t.note).replace(/</g,'&lt;')}</span>` : ''}` },
    { id:'ref', label:'شمارهٔ رسید', defaultHidden:true, text:t=>t.refNo, cell:t=>t.refNo ? faDigits(t.refNo) : '—' },
    { id:'amount', label:'مبلغ (تومان)', range:'num', sort:t=>t.amount, cell:t=>`<span class="num fin-amt fin-a-${t.kind==='payment' ? 'payment' : 'receipt'}">${t.kind==='payment' ? '−' : '+'}${fmtMoney(t.amount)}</span>`,
      total:L=>fmtMoney(L.reduce((s,t)=>s+(t.kind==='payment' ? -t.amount : t.amount), 0)) },
    { id:'bal', label:'مانده', sort:t=>runBal.get(t.id)||0, text:t=>String(runBal.get(t.id)??''), cell:t=>runBal.has(t.id) ? `<span class="num">${fmtMoney(runBal.get(t.id))}</span>` : '<span class="fin-dim" title="سند انجام‌نشده روی مانده اثر ندارد">—</span>' },
    docApprovalCol('txn'),
    { id:'by', label:'تأییدکننده', filter:true, text:apprBy, cell:t=>t.kind==='transfer' ? '—' : (apprBy(t) || '<span class="fin-dim">—</span>') },
    { id:'createdBy', label:'ثبت‌کننده', defaultHidden:true, filter:true, text:t=>docUserName(t.createdBy), cell:t=>docUserName(t.createdBy)||'—' },
  ];
  const chips = funds.map(a=>`<div class="pt-c"><div class="pt-l">${a.name}${a.personId ? ' — '+personLabel(custById(a.personId)) : ''}</div><div class="pt-v num" title="موجودی فعلی">${fmtMoney(finAccBalance(a.id))}</div><div class="pt-h">موجودی اول دوره: <span class="num">${fmtMoney(finAccBalance(a.id, P.a - 1))}</span></div>${a.limit ? `<div class="pt-h">سقف ${fmtMoney(a.limit)}</div>` : ''}</div>`).join('');
  const canAdd = perm('petty.create') && pettyUsable().length;
  return pageShell({ title:'تنخواه', tableKey:'pettyTxns', tools:`${dateFilterDropdownHtml('fin')}${dtToolsHtml('pettyTxns', cols)}
      ${canAdd ? `<button class="btn secondary" onclick="openPettyTxn('new','receipt')">+ دریافت</button><button class="btn" onclick="openPettyTxn('new','payment')">+ پرداخت</button>` : ''}`,
    body:`${finNotes()}${funds.length ? `<div class="pt-cards">${chips}</div>` : ''}
    ${dentikTable('pettyTxns', { cols, list:rows, totals:true, select:false, emptyText: funds.length ? 'در این بازه گردشی نیست' : 'تنخواهی برای شما تعریف نشده است', rowClick:t=>canEdit(t) ? `openPettyTxn(${t.id})` : `openFinTxn(${t.id})` })}
    <div class="tf-note">حساب‌های تنخواه از «مالی › حساب» (نوع تنخواه) تعریف می‌شوند. هر دریافت یا پرداخت همان لحظه سند حسابداری می‌خورد و تا تأیید مدیر «تأییدنشده» است.</div>` }) + pettyTxnFormHtml();
}

/* ---- فرم دریافت / پرداخت تنخواه ---- */
function openPettyTxn(id, kind){ sfForgetInputs('closePettyTxn'); state.pettyTxn = id==='new' ? 'new' : +id; state.pettyKind = id==='new' ? kind : (FIN.txns.find(x=>x.id===+id)||{}).kind; render(); }
function closePettyTxn(){ state.pettyTxn = null; render(); }
function pettyTxnFormHtml(){
  if(!state.pettyTxn) return '';
  const isEdit = state.pettyTxn!=='new', t = isEdit ? FIN.txns.find(x=>x.id===state.pettyTxn) : null;
  if(isEdit && !t){ state.pettyTxn = null; return ''; }
  const kind = state.pettyKind==='receipt' ? 'receipt' : 'payment';
  const v = id => (document.getElementById(id)||{}).value;
  const d = t ? { year:t.year, month:t.month, day:t.day } : getCurrentPersianYMD();
  const funds = pettyUsable(), curAcc = v('pt-acc')!==undefined ? +v('pt-acc') : (t ? t.accountId : (funds[0]||{}).id);
  const types = kind==='payment' ? ['expense','balance'] : ['income','balance'];
  const accSel = finAcc(curAcc); setTimeout(pettyFilterCats, 0);
  const cats = pettyCatOptions(accSel, kind, t ? t.catId : 0);
  return stdFormHtml({ entity:kind==='payment' ? 'پرداخت تنخواه' : 'دریافت تنخواه', isEdit, name:t ? finSubject(t) : '', width:520, onSave:'savePettyTxn()', onClose:'closePettyTxn', onDelete:isEdit && perm('petty.delete') ? `deletePettyTxn(${t.id})` : null, readOnly:isEdit && !perm('petty.edit'), body:`
    <div class="sf-row">
      <div class="field"><label>مبلغ (تومان)</label><input id="pt-amount" class="num fin-amount-in" inputmode="numeric" placeholder="۰" value="${t ? moneyIn(t.amount) : ''}" oninput="finAmountInput(this)"/><div class="de-hint" id="ft-words">${t ? faNumWords(t.amount)+' تومان' : ''}</div></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('pettytx', d.year, d.month, d.day)}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>تنخواه</label>${mkSelectHtml('pt-acc', funds.map(a=>[a.id, a.name]), curAcc, 'انتخاب تنخواه', 'onchange="pettyFilterCats()"')}</div>
      <div class="field"><label>بابت (سرفصل)</label><select id="pt-cat"><option value="">انتخاب سرفصل</option>${cats}</select></div>
    </div>
    ${t && t.costCenterId ? `<div class="de-hint">مرکز هزینهٔ ثبت‌شدهٔ قبلی برای این سند: ${mkEsc((ccAll().find(c=>+c.id===+t.costCenterId)||{}).name||'')} (در سندهای تازه فقط سرفصل معین انتخاب می‌شود)</div>` : ''}
    <div class="sf-row">
      <div class="field"><label>شمارهٔ رسید / فاکتور</label>${latinNumInputHtml('pt-ref', t ? t.refNo : '', 'text')}</div>
      <div class="field"><label>توضیحات</label><input id="pt-note" value="${t ? String(t.note).replace(/"/g,'&quot;') : ''}"/></div>
    </div>
    ${t ? pettyStatusHtml(t) : '<div class="de-hint">سند همین الان صادر می‌شود و تا تأیید مدیر «تأییدنشده» می‌ماند.</div>'}` });
}
async function savePettyTxn(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const amount = moneyOut(v('pt-amount'));
  if(!(amount>0)){ alert('مبلغ را وارد کنید.'); return; }
  if(!v('cal-date-day-pettytx')){ alert('تاریخ را انتخاب کنید.'); return; }
  if(!v('pt-acc')){ alert('تنخواه را انتخاب کنید.'); return; }
  if(!v('pt-cat')){ alert('سرفصل را انتخاب کنید.'); return; }
  const body = { kind:state.pettyKind, accountId:v('pt-acc'), amount, year:v('cal-date-year-pettytx'), month:v('cal-date-month-pettytx'), day:v('cal-date-day-pettytx'), categoryId:v('pt-cat'), costCenterId:state.pettyTxn!=='new' ? (((FIN.txns.find(x=>x.id===state.pettyTxn)||{}).costCenterId)||'') : '', refNo:readLatinNum('pt-ref'), note:v('pt-note') };
  if(state.pettyTxn!=='new') body.id = state.pettyTxn;
  try{ await api('petty_txn_save', {method:'POST', body}); await loadFinData(); closePettyTxn(); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deletePettyTxn(id){
  if(!await dkConfirm('این سند حذف شود؟')) return;
  try{ await api('petty_txn_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closePettyTxn = false; closePettyTxn(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* انتخاب گروه‌ها و معین‌های مجاز هر تنخواه: درخت گروه › حساب کل › معین؛ پیش‌فرض بسته با دکمهٔ «+»؛ تیک سرشاخه کل زیرشاخه‌ها را تیک می‌زند.
   مقدار ذخیره‌شده: بالاترین گره‌هایی که کاملاً تیک خورده‌اند (پیشوند کد؛ زیرمجموعهٔ تازه هم مجاز می‌شود). */
function pettyCatPickerHtml(sel, dis){
  sel = sel || [];
  const cats = (FIN.cats||[]).filter(c=>c.active && ['expense','income','balance'].includes(c.type) && finCatCode(c));
  const names = new Map();
  cats.forEach(c=>{ const k = String(finCatCode(c)); names.set(k, c.name); [k.slice(0, 2), k.slice(0, 1)].forEach(x=>{ if(!names.has(x)) names.set(x, ''); }); });
  const codes = [...names.keys()].sort(), nm = c => names.get(c) || rtCoaName(c) || ('حساب '+faDigits(c));
  const parentOf = c => { let best = ''; codes.forEach(x=>{ if(x!==c && c.startsWith(x) && x.length>best.length) best = x; }); return best; };
  const kids = {}; codes.forEach(c=>{ const p = parentOf(c); (kids[p] = kids[p] || []).push(c); });
  const on = c => sel.some(x=>c.startsWith(x));
  const node = c => { const ch = kids[c] || [];
    return `<div class="pt-n" data-code="${c}"><div class="pt-r">${ch.length ? `<button type="button" class="pt-tg" onclick="pettyPickTog(this)">+</button>` : '<span class="pt-tg pt-no"></span>'}<label><input type="checkbox" class="fa-cc" value="${c}" ${on(c) ? 'checked' : ''} ${dis||''} onchange="pettyPickChk(this)"/> <span class="num fin-dim">${faDigits(c)}</span> ${nm(c)}</label></div>${ch.length ? `<div class="pt-ch" hidden>${ch.map(node).join('')}</div>` : ''}</div>`; };
  return `<div class="pt-pick">${(kids[''] || []).map(node).join('')}</div>`;
}
function pettyPickTog(btn){ const ch = btn.closest('.pt-n').querySelector(':scope>.pt-ch'); if(!ch) return; ch.hidden = !ch.hidden; btn.textContent = ch.hidden ? '+' : '−'; }
function pettyPickChk(inp){
  const n = inp.closest('.pt-n'); n.querySelectorAll('.fa-cc').forEach(i=>{ i.checked = inp.checked; i.indeterminate = false; });
  for(let p = n.parentElement.closest('.pt-n'); p; p = p.parentElement.closest('.pt-n')){
    const own = p.querySelector(':scope>.pt-r .fa-cc'), all = [...p.querySelectorAll(':scope>.pt-ch .fa-cc')];
    own.checked = all.length>0 && all.every(i=>i.checked); own.indeterminate = !own.checked && all.some(i=>i.checked || i.indeterminate);
  }
}
function pettyPickValue(){
  const out = [], walk = n => { const own = n.querySelector(':scope>.pt-r .fa-cc'), sub = [...n.querySelectorAll(':scope>.pt-ch>.pt-n')];
    const full = x => { const o = x.querySelector(':scope>.pt-r .fa-cc'); return o.checked && [...x.querySelectorAll(':scope>.pt-ch>.pt-n')].every(full); };
    if(full(n)) out.push(own.value); else sub.forEach(walk); };
  document.querySelectorAll('.pt-pick>.pt-n').forEach(walk); return out;
}
/* مقایسهٔ کدها فقط با رقم‌های لاتین (کد سرفصل ممکن است فارسی یا با نقطه ذخیره شده باشد) */
/* عنوان سرفصل بدون توضیحِ داخل پرانتز */
const pettyCatName = n => String(n||'').replace(/\s*[\(（][^)）]*[\)）]\s*$/, '').trim() || String(n||'');
const pettyDig = x => toLatinDigits(String(x==null ? '' : x)).replace(/\D/g, '');
const pettyCatOk = (acc, c) => { if(!c || !acc || !acc.catCodes || !acc.catCodes.length) return true; const code = pettyDig(finCatCode(c)), par = c.parentId ? pettyDig(finCatCode(finCat(c.parentId))) : ''; return acc.catCodes.map(pettyDig).filter(Boolean).some(p=>code.startsWith(p) || (code && p.startsWith(code)) || (par && (par.startsWith(p) || p.startsWith(par)))); };
/* فهرست سرفصل‌های مجاز یک تنخواه (گزینه‌ها دوباره ساخته می‌شوند؛ نه غیرفعال) */
function pettyCatOptions(acc, kind, selId){
  const types = kind==='receipt' ? ['income','balance'] : ['expense','balance'];
  return finCatTree(types, true).filter(x=>pettyCatOk(acc, x.c) || +selId===x.c.id).map(x=>`<option value="${x.c.id}" ${+selId===x.c.id ? 'selected' : ''}>${x.depth ? '— ' : ''}${pettyCatName(x.c.name)}</option>`).join('');
}
function pettyFilterCc(){
  const w = document.getElementById('pt-cc-w'); if(!w) return;
  const cur = (document.getElementById('pt-cc')||{}).value, f = (document.getElementById('pt-acc')||{}).value;
  w.innerHTML = `<label>مرکز هزینه</label>${ccSelectHtml('pt-cc', '', '', f)}`;
  const s = document.getElementById('pt-cc'); if(s && cur && [...s.options].some(o=>o.value===cur)) s.value = cur;
}
function pettyFilterCats(){
  pettyFilterCc();
  const sel = document.getElementById('pt-cat'), acc = finAcc(+(document.getElementById('pt-acc')||{}).value); if(!sel) return;
  const keep = +sel.value || 0;
  sel.innerHTML = '<option value="">انتخاب سرفصل</option>' + pettyCatOptions(acc, state.pettyKind, pettyCatOk(acc, finCat(keep)) ? keep : 0);
  if(typeof ssRefresh==='function') try{ ssRefresh(sel); }catch(e){}
}

/* ---- گزارش تنخواه: به تفکیک سرفصل (گروه › حساب کل › معین) و ریز هر سرفصل؛ مدیر همه تنخواه‌ها را می‌بیند و هر کس تنخواه خودش را ---- */
function pettyReportHtml(){
  const funds = pettyFunds(), P = rptPeriod(), one = funds.find(f=>String(f.id)===String(state.pettyRepFund||''));
  const fs = one ? [one] : funds, ids = new Set(fs.map(f=>f.id));
  const rows = FIN.txns.filter(t=>t.key>=P.a && t.key<=P.b && ((ids.has(t.accountId) && (t.kind==='receipt' || t.kind==='payment')) || (t.kind==='transfer' && ids.has(t.toAccountId))));
  const when = t => fmtDateShort(t.day, t.month, t.year);
  const tag = t => (t.approval||'approved')==='approved' ? '' : ' <span class="fin-dim">(تأییدنشده)</span>';
  const leafRow = t => ({ id:'t'+t.id, label:`<span class="fin-dim num">${when(t)}</span> ${t.note ? String(t.note).replace(/</g,'&lt;') : finSubject(t)}${t.refNo ? ` <span class="fin-dim">رسید ${faDigits(t.refNo)}</span>` : ''}${funds.length>1 ? ` <span class="fin-dim">— ${(finAcc(t.kind==='transfer' ? t.toAccountId : t.accountId)||{}).name||''}</span>` : ''}${tag(t)}`,
    vals:[t.kind==='payment' ? '' : t.amount, t.kind==='payment' ? t.amount : '', t.kind==='payment' ? -t.amount : t.amount], onclick:`openFinTxn(${t.id})` });
  const by = new Map();
  rows.filter(t=>t.kind!=='transfer').forEach(t=>{ const c = finCat(t.catId), key = c ? c.id : 0, e = by.get(key) || { code:c ? String(finCatCode(c)) : '0', name:c ? pettyCatName(c.name) : 'بدون سرفصل', pay:0, rec:0, list:[] };
    if(t.kind==='payment') e.pay += t.amount; else e.rec += t.amount; e.list.push(t); by.set(key, e); });
  const leaves = [...by.values()].map(e=>({ id:'c'+e.code+e.name, code:e.code, name:e.name, vals:[e.rec, e.pay, e.rec-e.pay], children:e.list.sort((a,b)=>b.key-a.key || b.id-a.id).map(leafRow) }));
  const nodes = rtHierarchy(leaves, 3, false);
  const chg = rows.filter(t=>t.kind==='transfer'), chgSum = chg.reduce((a,t)=>a+t.amount, 0);
  if(chg.length) nodes.push({ id:'chg', label:'شارژ تنخواه (انتقال از بانک / صندوق)', vals:[chgSum, '', chgSum], children:chg.sort((a,b)=>b.key-a.key).map(t=>Object.assign(leafRow(t), { label:`<span class="fin-dim num">${when(t)}</span> از «${(finAcc(t.accountId)||{}).name||'—'}»${funds.length>1 ? ` <span class="fin-dim">— ${(finAcc(t.toAccountId)||{}).name||''}</span>` : ''}`, vals:['', t.amount, t.amount] })) });
  const pay = rows.filter(t=>t.kind==='payment').reduce((a,t)=>a+t.amount, 0), rec = rows.filter(t=>t.kind==='receipt').reduce((a,t)=>a+t.amount, 0);
  nodes.push({ id:'tot', label:'جمع', vals:[rec + chgSum, pay, rec + chgSum - pay], cls:'rt-net rt-final' });
  const pick = pgSelectHtml('pettyRepFund', [['', funds.length>1 ? 'همهٔ تنخواه‌ها' : 'تنخواه من'], ...funds.map(f=>[String(f.id), `${f.name}${f.personId ? ' — '+personLabel(custById(f.personId)) : ''}`])], one ? String(one.id) : '', "state.pettyRepFund='%V%';render()");
  const chips = fs.map(a=>`<div class="pt-c"><div class="pt-l">${a.name}${a.personId ? ' — '+personLabel(custById(a.personId)) : ''}</div><div class="pt-v num" title="موجودی فعلی">${fmtMoney(finAccBalance(a.id))}</div><div class="pt-h">موجودی اول دوره: <span class="num">${fmtMoney(finAccBalance(a.id, P.a - 1))}</span></div>${a.limit ? `<div class="pt-h">سقف ${fmtMoney(a.limit)}</div>` : ''}</div>`).join('');
  return rptShell('گزارش تنخواه', `${finNotes()}${fs.length ? `<div class="pt-cards">${chips}</div>` : ''}
    ${rptTreeHtml('ptr', ['بدهکار', 'بستانکار', 'مانده'], nodes, { first:'سرفصل' })}
    <div class="tf-note">روی هر سرفصل بزنید تا ریز رسیدهایش باز شود؛ روی هر ریز بزنید تا خود سند باز شود. مدیر همهٔ تنخواه‌ها را می‌بیند و هر تنخواه‌دار فقط تنخواه خودش را. مانده کارت‌ها موجودی دفتری فعلی است.</div>`, pick);
}

/* وضعیت تأیید در فرم: وضعیت، تأییدکننده و زمان؛ کسی که «تنخواه › تأیید» دارد دکمهٔ تأیید / لغو تأیید را هم می‌بیند */
function pettyStatusHtml(t){
  const ok = (t.approval||'approved')==='approved', by = ok && t.approvedBy ? docUserName(t.approvedBy) : '', at = ok && t.approvedAt ? isoToFaDateTime(t.approvedAt) : null;
  return `<div class="field"><label>وضعیت</label><div class="pt-st">${ok ? stPill('تأییدشده', 'g') : stPill('تأییدنشده', 'n')}${by ? ` <span class="fin-dim">توسط ${by}${at ? ' — ' + at.date + ' ' + (at.time||'') : ''}</span>` : ''}
    ${perm('petty.approve') ? `<button type="button" class="sc-act" onclick="pettyApproveForm(${t.id}, ${ok ? 0 : 1})">${ok ? 'لغو تأیید' : 'تأیید'}</button>` : ''}</div></div>`;
}
async function pettyApproveForm(id, approve){ await docApprove('txn', id, approve); }
