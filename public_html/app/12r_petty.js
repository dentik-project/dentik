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
  const accName = t => (finAcc(acc(t))||{}).name || '—';
  const who = t => { const a = finAcc(acc(t)); return a && a.personId ? ((custById(a.personId)||{}).name||'') : ''; };
  const typ = t => t.kind==='transfer' ? 'شارژ' : t.kind==='receipt' ? 'دریافت' : 'پرداخت';
  const canEdit = t => t.kind!=='transfer' && (perm('petty.edit') || perm('petty.delete')) && ((t.approval||'approved')!=='approved' || perm(t.kind+'.approve'));
  const apprBy = t => (t.approval||'approved')==='approved' && t.approvedBy ? `${docUserName(t.approvedBy)||''}${t.approvedAt ? ' — '+isoToFaDateTime(t.approvedAt).date : ''}` : '';
  const cols = [
    { id:'no', label:'شماره', width:64, sort:t=>t.docNo, cell:t=>faDigits(t.docNo) },
    { id:'date', label:'تاریخ', width:96, range:'date', sort:t=>t.key, cell:t=>fmtDateShort(t.day, t.month, t.year) },
    { id:'acc', label:'تنخواه', align:'right', keepDigits:true, filter:true, text:accName, cell:accName },
    { id:'who', label:'تنخواه‌دار', defaultHidden:true, align:'right', keepDigits:true, filter:true, text:who, cell:t=>who(t)||'—' },
    { id:'type', label:'نوع', filter:'select', options:[['all','همه'],['دریافت','دریافت'],['پرداخت','پرداخت'],['شارژ','شارژ']], match:(t,v)=>typ(t)===v, text:typ, cell:t=>stPill(typ(t), t.kind==='payment' ? 'r' : t.kind==='receipt' ? 'g' : 'b') },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:finSubject, cell:t=>`${t.kind==='transfer' ? `شارژ از «${(finAcc(t.accountId)||{}).name||'—'}»` : finSubject(t)}${t.note ? `<span class="fin-sub">${String(t.note).replace(/</g,'&lt;')}</span>` : ''}` },
    { id:'ref', label:'شمارهٔ رسید', defaultHidden:true, text:t=>t.refNo, cell:t=>t.refNo ? faDigits(t.refNo) : '—' },
    { id:'amount', label:'مبلغ (تومان)', range:'num', sort:t=>t.amount, cell:t=>`<span class="num fin-amt fin-a-${t.kind==='payment' ? 'payment' : 'receipt'}">${t.kind==='payment' ? '−' : '+'}${fmtNum(t.amount)}</span>`,
      total:L=>fmtNum(L.reduce((s,t)=>s+(t.kind==='payment' ? -t.amount : t.amount), 0)) },
    docApprovalCol('txn'),
    { id:'by', label:'تأییدکننده', filter:true, text:apprBy, cell:t=>t.kind==='transfer' ? '—' : (apprBy(t) || '<span class="fin-dim">—</span>') },
    { id:'createdBy', label:'ثبت‌کننده', defaultHidden:true, filter:true, text:t=>docUserName(t.createdBy), cell:t=>docUserName(t.createdBy)||'—' },
  ];
  const chips = funds.map(a=>`<div class="pt-c"><div class="pt-l">${a.name}${a.personId ? ' — '+((custById(a.personId)||{}).name||'') : ''}</div><div class="pt-v num">${fmtNum(finAccBalance(a.id))}</div>${a.limit ? `<div class="pt-h">سقف ${fmtNum(a.limit)}</div>` : ''}</div>`).join('');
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
  const cats = finCatTree(types, true).filter(x=>pettyCatOk(accSel, x.c) || (t && t.catId===x.c.id)).map(x=>`<option value="${x.c.id}" ${t && t.catId===x.c.id ? 'selected' : ''}>${x.depth ? '— ' : ''}${x.c.name}</option>`).join('');
  return stdFormHtml({ entity:kind==='payment' ? 'پرداخت تنخواه' : 'دریافت تنخواه', isEdit, name:t ? finSubject(t) : '', width:520, onSave:'savePettyTxn()', onClose:'closePettyTxn', onDelete:isEdit && perm('petty.delete') ? `deletePettyTxn(${t.id})` : null, readOnly:isEdit && !perm('petty.edit'), body:`
    <div class="sf-row">
      <div class="field"><label>مبلغ (تومان)</label><input id="pt-amount" class="num fin-amount-in" inputmode="numeric" placeholder="۰" value="${t ? fmtNum(t.amount) : ''}" oninput="finAmountInput(this)"/><div class="de-hint" id="ft-words">${t ? faNumWords(t.amount)+' تومان' : ''}</div></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('pettytx', d.year, d.month, d.day)}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>تنخواه</label>${mkSelectHtml('pt-acc', funds.map(a=>[a.id, a.name]), curAcc, 'انتخاب تنخواه', 'onchange="pettyFilterCats()"')}</div>
      <div class="field"><label>بابت (سرفصل)</label><select id="pt-cat"><option value="">انتخاب سرفصل</option>${cats}</select></div>
    </div>
    <div class="sf-row">
      <div class="field"><label>شمارهٔ رسید / فاکتور</label>${latinNumInputHtml('pt-ref', t ? t.refNo : '', 'text')}</div>
      <div class="field"><label>شرح</label><input id="pt-note" value="${t ? String(t.note).replace(/"/g,'&quot;') : ''}"/></div>
    </div>
    <div class="de-hint">سند همین الان صادر می‌شود و تا تأیید مدیر «تأییدنشده» می‌ماند.</div>` });
}
async function savePettyTxn(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const amount = parseFa(v('pt-amount'));
  if(!(amount>0)){ alert('مبلغ را وارد کنید.'); return; }
  if(!v('cal-date-day-pettytx')){ alert('تاریخ را انتخاب کنید.'); return; }
  if(!v('pt-acc')){ alert('تنخواه را انتخاب کنید.'); return; }
  if(!v('pt-cat')){ alert('سرفصل را انتخاب کنید.'); return; }
  const body = { kind:state.pettyKind, accountId:v('pt-acc'), amount, year:v('cal-date-year-pettytx'), month:v('cal-date-month-pettytx'), day:v('cal-date-day-pettytx'), categoryId:v('pt-cat'), refNo:readLatinNum('pt-ref'), note:v('pt-note') };
  if(state.pettyTxn!=='new') body.id = state.pettyTxn;
  try{ await api('petty_txn_save', {method:'POST', body}); await loadFinData(); closePettyTxn(); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deletePettyTxn(id){
  if(!await dkConfirm('این سند حذف شود؟')) return;
  try{ await api('petty_txn_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closePettyTxn = false; closePettyTxn(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* انتخاب گروه‌ها و معین‌های مجاز هر تنخواه: گروه › حساب کل › معین (سرفصل‌های هزینه و درآمد)؛ انتخاب بالاتر، زیرمجموعه‌ها را هم شامل می‌شود */
function pettyCatPickerHtml(sel, dis){
  const cats = (FIN.cats||[]).filter(c=>c.active && ['expense','income','balance'].includes(c.type) && finCatCode(c));
  const codes = new Map();
  cats.forEach(c=>{ const k = String(finCatCode(c)); codes.set(k, { code:k, name:c.name }); codes.set(k.slice(0, 2), codes.get(k.slice(0, 2)) || { code:k.slice(0, 2), name:'' }); codes.set(k[0], codes.get(k[0]) || { code:k[0], name:'' }); });
  const nm = x => x.name || rtCoaName(x.code) || ('حساب '+faDigits(x.code));
  const rows = [...codes.values()].filter(x=>/^[4-9]|^1/.test(x.code) || true).sort((a, b)=>a.code.localeCompare(b.code));
  return `<div class="pt-pick">${rows.map(x=>`<label class="pt-pk d${Math.min(x.code.length, 4)>=4 ? 3 : x.code.length}"><input type="checkbox" class="fa-cc" value="${x.code}" ${(sel||[]).includes(x.code) ? 'checked' : ''} ${dis||''}/><span class="num fin-dim">${faDigits(x.code)}</span> ${nm(x)}</label>`).join('')}</div>`;
}
const pettyCatOk = (acc, c) => { if(!acc || !acc.catCodes || !acc.catCodes.length) return true; const code = String(finCatCode(c)), par = c.parentId ? String(finCatCode(finCat(c.parentId))) : ''; return acc.catCodes.some(p=>code.startsWith(p) || (par && par.startsWith(p))); };
function pettyFilterCats(){
  const sel = document.getElementById('pt-cat'), acc = finAcc((document.getElementById('pt-acc')||{}).value); if(!sel) return;
  [...sel.options].forEach(o=>{ if(!o.value) return; const c = finCat(+o.value), ok = pettyCatOk(acc, c); o.hidden = !ok; o.disabled = !ok; if(!ok && o.selected) sel.value = ''; });
}
