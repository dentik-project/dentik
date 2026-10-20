/* ======================= مالی › تنخواه (تنخواه‌گردان ثابت / Imprest) =======================
   هر تنخواه یک حساب از نوع «تنخواه» است با تنخواه‌دار (شخص)، حساب معین دفتر کل و سقف ثابت.
   • شارژ اولیه و افزایش: «انتقال» از بانک/صندوق به تنخواه (بدهکار تنخواه / بستانکار بانک)
   • هزینه: تنخواه‌دار با رسید ثبت می‌کند؛ تا تسویه فقط «تسویه‌نشده» است و سند حسابداری ندارد
   • تسویه و شارژ مجدد: هزینه‌های انتخاب‌شده سند می‌خورند (بدهکار سرفصل هزینه / بستانکار تنخواه) و همان مبلغ از بانک/صندوق
     به تنخواه برمی‌گردد تا موجودی به سقف برسد. بودجه و گزارش‌های هزینه از همین سندها می‌آیند.
   گزارش: به تفکیک تنخواه‌دار (شخص) و سرفصل هزینه، برای بازهٔ تاریخ. */
const pettyAll = () => FIN.accounts.filter(a=>a.kind==='petty');
const pettyFunds = () => pettyAll().filter(a=>perm('petty.manage') || perm('petty.settle') || (a.personId && (FIN.myPersons||[]).includes(a.personId)));
const pettyCanUse = a => !!a && (perm('petty.manage') || perm('petty.settle') || (a.personId && (FIN.myPersons||[]).includes(a.personId)));
const pettyPending = id => FIN.txns.filter(t=>t.accountId===+id && t.kind==='payment' && t.status==='pending');
const pettyPendingSum = id => pettyPending(id).reduce((s,t)=>s+t.amount, 0);
const pettyCoaName = a => { const k = (FIN.coa||[]).find(c=>c.code===a.coaCode); return a.coaCode ? `${faDigits(a.coaCode)}${k ? ' — '+k.name : ''}` : '—'; };
const pettyName = id => (custById(+id)||{}).name || '—';
function setPettySub(s){ state.pettySub = s; state.pettyFund = null; render(); }
function openPettyFund(id){ state.pettyFund = +id; render(); }
function closePettyFund(){ state.pettyFund = null; render(); }

function pettyHtml(){
  const funds = pettyFunds();
  const sub = state.pettySub==='report' ? 'report' : 'funds';
  const tabs = '';
  const toggle = viewToggleHtml(sub, `setPettySub('%V%')`, [['funds','تنخواه‌ها'], ['report','گزارش به تفکیک شخص']]);
  const modals = `${pettyFundFormHtml()}${pettyExpFormHtml()}${pettySettleFormHtml()}`;
  if(sub==='report') return pettyReportHtml(toggle, funds) + modals;
  const sel = state.pettyFund && funds.find(f=>f.id===state.pettyFund);
  if(sel) return pettyFundHtml(toggle, sel) + modals;
  const cols = [
    { id:'name', label:'تنخواه', align:'right', strong:true, keepDigits:true, sort:a=>a.name, filter:true, text:a=>a.name, cell:a=>`${a.name}${a.active ? '' : ' <span class="fin-sub">غیرفعال</span>'}` },
    { id:'who', label:'تنخواه‌دار', align:'right', keepDigits:true, filter:true, sort:a=>pettyName(a.personId), text:a=>pettyName(a.personId), cell:a=>a.personId ? customerLinkHtml(a.personId) : '—' },
    { id:'coa', label:'حساب معین', align:'right', keepDigits:true, text:pettyCoaName, cell:pettyCoaName },
    { id:'limit', label:'سقف (تومان)', sort:a=>a.limit, cell:a=>a.limit ? `<span class="num">${fmtNum(a.limit)}</span>` : '—' },
    { id:'bal', label:'موجودی دفتری', sort:a=>finAccBalance(a.id), cell:a=>`<span class="num fin-amt">${fmtNum(finAccBalance(a.id))}</span>`, total:L=>fmtNum(L.reduce((s,a)=>s+finAccBalance(a.id), 0)) },
    { id:'pend', label:'هزینهٔ تسویه‌نشده', sort:a=>pettyPendingSum(a.id), cell:a=>{ const n = pettyPendingSum(a.id); return n ? `<span class="num fin-amt fin-a-payment">${fmtNum(n)}</span>` : '<span class="fin-dim">—</span>'; }, total:L=>fmtNum(L.reduce((s,a)=>s+pettyPendingSum(a.id), 0)) },
    { id:'cash', label:'وجه نزد تنخواه‌دار', sort:a=>finAccBalance(a.id)-pettyPendingSum(a.id), cell:a=>`<span class="num">${fmtNum(finAccBalance(a.id)-pettyPendingSum(a.id))}</span>`, total:L=>fmtNum(L.reduce((s,a)=>s+finAccBalance(a.id)-pettyPendingSum(a.id), 0)) },
  ];
  return pageShell({ title:'تنخواه', tableKey:'pettyFunds', tools:`${toggle}${dtToolsHtml('pettyFunds', cols)}${perm('petty.manage') ? `<button class="btn" onclick="openPettyFundForm('new')">+ تنخواه جدید</button>` : ''}`,
    body:`${finNotes()}${dentikTable('pettyFunds', { cols, list:funds, totals:true, select:false, emptyText: perm('petty.manage') ? 'هنوز تنخواهی تعریف نشده' : 'تنخواهی به شما سپرده نشده است', rowClick:a=>`openPettyFund(${a.id})` })}
    <div class="tf-note">تنخواه ثابت (Imprest): هزینه‌ها با رسید ثبت می‌شوند و فقط پس از «تسویه» سند حسابداری می‌خورند (بدهکار سرفصل هزینه / بستانکار حساب معین تنخواه)؛ هم‌زمان همان مبلغ از بانک یا صندوق به تنخواه برمی‌گردد تا موجودی به سقف برسد.</div>` }) + modals;
}

/* ---- صفحهٔ یک تنخواه: هزینه‌ها و شارژها ---- */
function pettyFundHtml(toggle, a){
  const bal = finAccBalance(a.id), pend = pettyPendingSum(a.id);
  const rows = FIN.txns.filter(t=>(t.accountId===a.id && t.kind==='payment') || (t.kind==='transfer' && t.toAccountId===a.id)).slice().sort((x,y)=>y.key-x.key || y.id-x.id);
  const isFund = t => t.kind==='transfer';
  const subj = t => isFund(t) ? `شارژ از «${(finAcc(t.accountId)||{}).name||'—'}»` : finSubject(t);
  const canEdit = t => !isFund(t) && t.status==='pending' && perm('petty.create');
  const cols = [
    { id:'date', label:'تاریخ', width:96, range:'date', sort:t=>t.key, cell:t=>fmtDateShort(t.day, t.month, t.year) },
    { id:'no', label:'شماره', width:64, sort:t=>t.docNo, cell:t=>faDigits(t.docNo) },
    { id:'subject', label:'بابت', align:'right', keepDigits:true, filter:true, text:subj, cell:t=>`${subj(t)}${t.note ? `<span class="fin-sub">${String(t.note).replace(/</g,'&lt;')}</span>` : ''}` },
    { id:'ref', label:'شمارهٔ رسید', defaultHidden:false, text:t=>t.refNo, cell:t=>t.refNo ? faDigits(t.refNo) : '—' },
    { id:'amount', label:'مبلغ (تومان)', range:'num', sort:t=>t.amount, cell:t=>`<span class="num fin-amt fin-a-${isFund(t)?'receipt':'payment'}">${isFund(t)?'+':'−'}${fmtNum(t.amount)}</span>`,
      total:L=>fmtNum(L.reduce((s,t)=>s+(isFund(t)?t.amount:-t.amount), 0)) },
    { id:'st', label:'وضعیت', filter:'select', options:[['all','همه'],['open','تسویه‌نشده'],['done','تسویه‌شده']], match:(t,v)=>v==='open' ? t.status==='pending' : t.status==='done', text:t=>isFund(t) ? 'شارژ' : t.status==='pending' ? 'تسویه‌نشده' : 'تسویه‌شده',
      cell:t=>isFund(t) ? stPill('شارژ','b') : t.status==='pending' ? stPill('تسویه‌نشده','a') : stPill('تسویه‌شده','g') },
  ];
  const acts = [];
  if(perm('petty.settle')) acts.push(['تسویه و شارژ مجدد', rows=>pettySettleOpen(a.id, rows)]);
  if(perm('petty.create')) acts.push(['حذف هزینه', rows=>pettyDeleteRows(rows)]);
  const canAdd = perm('petty.create') && a.active && pettyCanUse(a);
  const tools = `${toggle}${dtToolsHtml('pettyExp', cols)}${canAdd ? `<button class="btn" onclick="openPettyExp('new')">+ هزینه</button>` : ''}`;
  const bar = `<div class="pt-bar"><button type="button" class="sc-act" onclick="closePettyFund()">← همهٔ تنخواه‌ها</button>
    ${perm('transfer.create') && perm('petty.settle') ? `<button type="button" class="sc-act" onclick="openFinTxn('new','transfer',{toAccountId:${a.id}})">شارژ / افزایش تنخواه</button>` : ''}
    ${perm('petty.manage') ? `<button type="button" class="sc-act" onclick="openPettyFundForm(${a.id})">ویرایش تنخواه</button>` : ''}</div>`;
  const card = (l, v, h) => `<div class="pt-c"><div class="pt-l">${l}</div><div class="pt-v num">${v}</div>${h ? `<div class="pt-h">${h}</div>` : ''}</div>`;
  const over = a.limit && bal > a.limit;
  return pageShell({ title:`تنخواه — ${a.name}`, tableKey:'pettyExp', tools, body:`${finNotes()}${bar}
    <div class="pt-cards">
      ${card('تنخواه‌دار', a.personId ? customerLinkHtml(a.personId) : '—', pettyCoaName(a))}
      ${card('سقف تنخواه', a.limit ? fmtNum(a.limit) : '—', 'تومان')}
      ${card('موجودی دفتری', fmtNum(bal), over ? 'بیشتر از سقف' : 'تومان')}
      ${card('هزینهٔ تسویه‌نشده', fmtNum(pend), `${fmtNum(pettyPending(a.id).length)} رسید`)}
      ${card('وجه نزد تنخواه‌دار', fmtNum(bal-pend), a.limit ? `${fmtNum(Math.max(0, a.limit-(bal-pend)))} تا سقف` : 'تومان')}
    </div>
    ${dentikTable('pettyExp', { cols, list:rows, totals:true, bulkActions:acts, emptyText:'هنوز گردشی ندارد', rowClick:t=>canEdit(t) ? `openPettyExp(${t.id})` : `openFinTxn(${t.id})` })}
    <div class="tf-note">برای تسویه، هزینه‌های «تسویه‌نشده» را تیک بزنید و «تسویه و شارژ مجدد» را بزنید. تا پیش از تسویه این هزینه‌ها سند حسابداری ندارند.</div>` });
}

/* ---- فرم تعریف تنخواه ---- */
function openPettyFundForm(id){ sfForgetInputs('closePettyFundForm'); state.pettyFundForm = id==='new' ? 'new' : +id; render(); }
function closePettyFundForm(){ state.pettyFundForm = null; render(); }
function pettyFundFormHtml(){
  if(!state.pettyFundForm) return '';
  const isEdit = state.pettyFundForm!=='new', a = isEdit ? finAcc(state.pettyFundForm) : null;
  if(isEdit && !a){ state.pettyFundForm = null; return ''; }
  const people = CUSTOMERS.filter(c=>!c.mergedInto && (c.personType==='employee' || (a && c.id===a.personId))).map(c=>[c.id, personLabel(c)]);
  const leaves = coaLeaves().filter(x=>/^11/.test(x.code)).map(x=>[x.code, `${faDigits(x.code)} — ${x.name}`]);
  return stdFormHtml({ entity:'تنخواه', isEdit, name:a ? a.name : '', width:560, onSave:'savePettyFund()', onClose:'closePettyFundForm', body:`
    <div class="sf-row">
      <div class="field"><label>عنوان تنخواه</label><input id="pf-name" value="${a ? a.name.replace(/"/g,'&quot;') : ''}" placeholder="مثلاً تنخواه دفتر مرکزی"/></div>
      <div class="field"><label>تنخواه‌دار (شخص)</label>${mkSelectHtml('pf-person', people, a ? a.personId : '', 'انتخاب شخص')}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>حساب معین دفتر کل</label>${mkSelectHtml('pf-coa', leaves, a ? a.coaCode : '', 'مثلاً تنخواه‌گردان (۱۱۱۰)')}
        <div class="de-hint">سند شارژ و تسویه روی همین حساب می‌خورد؛ اگر انتخاب نشود «موجودی نقد و بانک (۱۱۱۰)» استفاده می‌شود.</div></div>
      <div class="field"><label>سقف تنخواه (تومان)</label><input id="pf-limit" class="num" inputmode="numeric" value="${a && a.limit ? fmtNum(a.limit) : ''}" placeholder="۰" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"/></div>
    </div>
    ${isEdit ? `<div class="field"><label class="fin-check"><input type="checkbox" id="pf-active" ${a.active ? 'checked' : ''}/> فعال (هزینهٔ تازه ثبت می‌شود)</label></div>` : ''}` });
}
async function savePettyFund(){
  const v = id => (document.getElementById(id)||{}).value || '';
  if(!v('pf-name').trim()){ alert('عنوان تنخواه را وارد کنید.'); return; }
  if(!v('pf-person')){ alert('تنخواه‌دار را انتخاب کنید.'); return; }
  const body = { name:v('pf-name').trim(), personId:v('pf-person'), coaCode:v('pf-coa'), limit:parseFa(v('pf-limit')) };
  if(state.pettyFundForm!=='new'){ body.id = state.pettyFundForm; body.active = !!(document.getElementById('pf-active')||{}).checked; }
  try{ await api('petty_fund_save', {method:'POST', body}); await loadFinData(); closePettyFundForm(); showToast('ذخیره شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}

/* ---- فرم هزینهٔ تنخواه ---- */
function openPettyExp(id){ sfForgetInputs('closePettyExp'); state.pettyExp = id==='new' ? 'new' : +id; render(); }
function closePettyExp(){ state.pettyExp = null; render(); }
function pettyExpFormHtml(){
  if(!state.pettyExp || !state.pettyFund) return '';
  const isEdit = state.pettyExp!=='new', t = isEdit ? FIN.txns.find(x=>x.id===state.pettyExp) : null;
  if(isEdit && !t){ state.pettyExp = null; return ''; }
  const d = t ? { year:t.year, month:t.month, day:t.day } : getCurrentPersianYMD();
  const cats = finCatTree(['expense','balance'], true).map(x=>`<option value="${x.c.id}" ${t && t.catId===x.c.id ? 'selected' : ''}>${x.depth ? '— ' : ''}${x.c.name}</option>`).join('');
  return stdFormHtml({ entity:'هزینهٔ تنخواه', isEdit, name:t ? finSubject(t) : '', width:520, onSave:'savePettyExp()', onClose:'closePettyExp', onDelete:isEdit ? `deletePettyExp(${t.id})` : null, body:`
    <div class="sf-row">
      <div class="field"><label>مبلغ (تومان)</label><input id="pe-amount" class="num fin-amount-in" inputmode="numeric" placeholder="۰" value="${t ? fmtNum(t.amount) : ''}" oninput="finAmountInput(this)"/><div class="de-hint" id="ft-words">${t ? faNumWords(t.amount)+' تومان' : ''}</div></div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('pettyexp', d.year, d.month, d.day)}</div>
    </div>
    <div class="sf-row">
      <div class="field"><label>بابت (سرفصل هزینه)</label><select id="pe-cat"><option value="">انتخاب سرفصل</option>${cats}</select></div>
      <div class="field"><label>شمارهٔ رسید / فاکتور</label>${latinNumInputHtml('pe-ref', t ? t.refNo : '', 'text')}</div>
    </div>
    <div class="field"><label>شرح</label><textarea id="pe-note" rows="2" placeholder="مثلاً خرید لوازم‌التحریر از …">${t ? String(t.note).replace(/</g,'&lt;') : ''}</textarea></div>
    <div class="de-hint">هزینه تا زمان تسویه سند حسابداری ندارد.</div>` });
}
async function savePettyExp(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const amount = parseFa(v('pe-amount'));
  if(!(amount>0)){ alert('مبلغ را وارد کنید.'); return; }
  if(!v('cal-date-day-pettyexp')){ alert('تاریخ را انتخاب کنید.'); return; }
  if(!v('pe-cat')){ alert('سرفصل هزینه را انتخاب کنید.'); return; }
  const body = { accountId:state.pettyFund, amount, year:v('cal-date-year-pettyexp'), month:v('cal-date-month-pettyexp'), day:v('cal-date-day-pettyexp'), categoryId:v('pe-cat'), refNo:readLatinNum('pe-ref'), note:v('pe-note') };
  if(state.pettyExp!=='new') body.id = state.pettyExp;
  try{ await api('petty_expense_save', {method:'POST', body}); await loadFinData(); closePettyExp(); showToast('هزینه ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deletePettyExp(id){
  if(!await dkConfirm('این هزینه حذف شود؟')) return;
  try{ await api('petty_expense_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closePettyExp = false; closePettyExp(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
async function pettyDeleteRows(rows){
  const L = (rows||[]).filter(t=>t.kind==='payment' && t.status==='pending');
  if(!L.length){ showToast('هزینهٔ تسویه‌نشده‌ای انتخاب نشده است'); return; }
  if(!await dkConfirm(`${fmtNum(L.length)} هزینهٔ تسویه‌نشده حذف شود؟`)) return;
  try{ for(const t of L) await api('petty_expense_delete', {method:'POST', body:{id:t.id}}); await loadFinData(); dtSelAll('pettyExp', false); render(); showToast('حذف شد'); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- تسویه و شارژ مجدد ---- */
function pettySettleOpen(accountId, rows){
  const L = (rows||[]).filter(t=>t.kind==='payment' && t.status==='pending');
  if(!L.length){ showToast('ابتدا هزینه‌های «تسویه‌نشده» را تیک بزنید'); return; }
  sfForgetInputs('closePettySettle'); state.pettySettle = { accountId:+accountId, ids:L.map(t=>t.id) }; render();
}
function closePettySettle(){ state.pettySettle = null; render(); }
function pettySettleFormHtml(){
  const S = state.pettySettle; if(!S) return '';
  const a = finAcc(S.accountId), L = S.ids.map(id=>FIN.txns.find(t=>t.id===id)).filter(t=>t && t.status==='pending');
  if(!a || !L.length){ state.pettySettle = null; return ''; }
  const total = L.reduce((s,t)=>s+t.amount, 0), d = getCurrentPersianYMD();
  const by = {}; L.forEach(t=>{ const c = finCat(t.catId); const k = c ? `${faDigits(finCatCode(c))} — ${c.name}` : 'بدون سرفصل'; by[k] = (by[k]||0) + t.amount; });
  const banks = FIN.accounts.filter(x=>x.active && x.kind!=='petty').map(x=>[x.id, finAccLabel(x)]);
  const pc = pettyCoaName(a);
  return stdFormHtml({ entity:'تسویه تنخواه', isEdit:false, name:a.name, width:560, saveLabel:'تسویه و ثبت سند', onSave:'savePettySettle()', onClose:'closePettySettle', body:`
    <div class="fin-accbal">${fmtNum(L.length)} هزینه — جمع <b class="num">${fmtNum(total)}</b> تومان</div>
    <div class="field"><label>سند حسابداری که صادر می‌شود</label><table class="fin-jr"><thead><tr><th>حساب</th><th>بدهکار</th><th>بستانکار</th></tr></thead><tbody>
      ${Object.entries(by).map(([k,v])=>`<tr><td>${k}</td><td class="num">${fmtNum(v)}</td><td></td></tr>`).join('')}
      <tr><td>${pc} — ${a.name}</td><td></td><td class="num">${fmtNum(total)}</td></tr></tbody></table></div>
    <div class="sf-row">
      <div class="field"><label>تاریخ تسویه</label>${calendarPopupHtml('pettyset', d.year, d.month, d.day)}</div>
      <div class="field"><label>شارژ مجدد از حساب</label>${mkSelectHtml('ps-src', banks, '', 'انتخاب بانک / صندوق')}</div>
    </div>
    <div class="field"><label class="fin-check"><input type="checkbox" id="ps-rep" checked onchange="document.getElementById('ps-src').closest('.field').style.opacity=this.checked?1:.4"/> همان مبلغ از حساب مبدأ به تنخواه شارژ شود (بدهکار تنخواه / بستانکار حساب مبدأ)</label></div>
    <div class="field"><label>توضیح</label><input id="ps-note" placeholder="اختیاری"/></div>` });
}
async function savePettySettle(){
  const S = state.pettySettle; if(!S) return;
  const v = id => (document.getElementById(id)||{}).value || '';
  const rep = !!(document.getElementById('ps-rep')||{}).checked;
  if(!v('cal-date-day-pettyset')){ alert('تاریخ را انتخاب کنید.'); return; }
  if(rep && !v('ps-src')){ alert('حساب بانک یا صندوق مبدأ شارژ را انتخاب کنید.'); return; }
  try{
    await api('petty_settle', {method:'POST', body:{ accountId:S.accountId, ids:S.ids, sourceAccountId:v('ps-src'), replenish:rep, year:v('cal-date-year-pettyset'), month:v('cal-date-month-pettyset'), day:v('cal-date-day-pettyset'), note:v('ps-note') }});
    await loadFinData(); dtSelAll('pettyExp', false); closePettySettle(); showToast('تسویه انجام و سند صادر شد'); return true;
  }catch(e){ alert(e.message||'خطا در تسویه'); }
}

/* ---- گزارش به تفکیک شخص ---- */
function pettyReportHtml(toggle, funds){
  const P = finPeriod();
  const people = [...new Set(funds.map(f=>f.personId).filter(Boolean))];
  const who = state.pettyRepPerson && people.includes(+state.pettyRepPerson) ? +state.pettyRepPerson : 0;
  const fs = funds.filter(f=>!who || f.personId===who);
  const ids = new Set(fs.map(f=>f.id));
  const mine = FIN.txns.filter(t=>ids.has(t.accountId) || (t.kind==='transfer' && ids.has(t.toAccountId)));
  const sumOf = (f, fn) => mine.filter(t=>fn(t, f)).reduce((s,t)=>s+t.amount, 0);
  const rows = fs.map(f=>{
    const open = f.opening + mine.filter(t=>t.status==='done' && t.key<P.a).reduce((s,t)=>s+(t.kind==='transfer' && t.toAccountId===f.id ? t.amount : t.kind==='payment' && t.accountId===f.id ? -t.amount : t.kind==='transfer' && t.accountId===f.id ? -t.amount : 0), 0);
    const inP = t => t.key>=P.a && t.key<=P.b;
    const funding = sumOf(f, t=>t.kind==='transfer' && t.toAccountId===f.id && t.status==='done' && inP(t));
    const settled = sumOf(f, t=>t.kind==='payment' && t.accountId===f.id && t.status==='done' && inP(t));
    const pending = sumOf(f, t=>t.kind==='payment' && t.accountId===f.id && t.status==='pending' && inP(t));
    return { id:f.id, name:f.name, person:f.personId, open, funding, settled, pending, close: open + funding - settled };
  });
  const cols = [
    { id:'who', label:'تنخواه‌دار', align:'right', strong:true, keepDigits:true, filter:true, text:r=>pettyName(r.person), cell:r=>r.person ? customerLinkHtml(r.person) : '—' },
    { id:'name', label:'تنخواه', align:'right', keepDigits:true, text:r=>r.name, cell:r=>r.name },
    { id:'open', label:'مانده اول دوره', sort:r=>r.open, cell:r=>fmtNum(r.open), total:L=>fmtNum(L.reduce((s,r)=>s+r.open, 0)) },
    { id:'funding', label:'شارژ', sort:r=>r.funding, cell:r=>fmtNum(r.funding), total:L=>fmtNum(L.reduce((s,r)=>s+r.funding, 0)) },
    { id:'settled', label:'هزینهٔ تسویه‌شده', sort:r=>r.settled, cell:r=>fmtNum(r.settled), total:L=>fmtNum(L.reduce((s,r)=>s+r.settled, 0)) },
    { id:'pending', label:'هزینهٔ تسویه‌نشده', sort:r=>r.pending, cell:r=>fmtNum(r.pending), total:L=>fmtNum(L.reduce((s,r)=>s+r.pending, 0)) },
    { id:'close', label:'مانده پایان دوره', sort:r=>r.close, cell:r=>`<span class="num fin-amt">${fmtNum(r.close)}</span>`, total:L=>fmtNum(L.reduce((s,r)=>s+r.close, 0)) },
  ];
  /* هزینه به تفکیک سرفصل (تسویه‌شده و تسویه‌نشده) */
  const byCat = new Map();
  mine.filter(t=>t.kind==='payment' && ids.has(t.accountId) && t.key>=P.a && t.key<=P.b).forEach(t=>{
    const c = finCat(t.catId), k = c ? c.id : 0, e = byCat.get(k) || { name: c ? `${faDigits(finCatCode(c))} — ${c.name}` : 'بدون سرفصل', settled:0, pending:0 };
    if(t.status==='done') e.settled += t.amount; else if(t.status==='pending') e.pending += t.amount; byCat.set(k, e);
  });
  const catRows = [...byCat.values()].sort((a,b)=>(b.settled+b.pending)-(a.settled+a.pending));
  const ccols = [
    { id:'name', label:'سرفصل هزینه', align:'right', keepDigits:true, filter:true, text:r=>r.name, cell:r=>r.name },
    { id:'settled', label:'تسویه‌شده', sort:r=>r.settled, cell:r=>fmtNum(r.settled), total:L=>fmtNum(L.reduce((s,r)=>s+r.settled, 0)) },
    { id:'pending', label:'تسویه‌نشده', sort:r=>r.pending, cell:r=>fmtNum(r.pending), total:L=>fmtNum(L.reduce((s,r)=>s+r.pending, 0)) },
    { id:'sum', label:'جمع', sort:r=>r.settled+r.pending, cell:r=>`<span class="num fin-amt">${fmtNum(r.settled+r.pending)}</span>`, total:L=>fmtNum(L.reduce((s,r)=>s+r.settled+r.pending, 0)) },
  ];
  const pick = pgSelectHtml('pettyRepPerson', [['', 'همهٔ تنخواه‌داران'], ...people.map(p=>[String(p), pettyName(p)])], who ? String(who) : '', "state.pettyRepPerson='%V%';render()");
  return pageShell({ title:'گزارش تنخواه', tableKey:'pettyRep', tools:`${toggle}${pick}${dateFilterDropdownHtml('fin')}${dtToolsHtml('pettyRep', cols)}`, body:`${finNotes()}
    ${dentikTable('pettyRep', { cols, list:rows, totals:true, select:false, emptyText:'تنخواهی نیست' })}
    <div style="height:14px"></div>
    ${dentikTable('pettyRepCat', { cols:ccols, list:catRows, totals:true, select:false, rowKey:r=>r.name, emptyText:'در این بازه هزینه‌ای نیست' })}
    <div class="tf-note">مانده پایان دوره = مانده اول دوره + شارژ − هزینهٔ تسویه‌شده (دفتری). هزینهٔ تسویه‌نشده هنوز سند ندارد و در مانده دفتری نیست.</div>` });
}
