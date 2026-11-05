/* ======================= حقوق (ماژول مستقل) =======================
   جدا از منابع انسانی: حقوق ماهانه، اطلاعات پرداخت کارکنان (حقوق پایه، پورسانت، شماره حساب، بیمه) و فیش حقوقی خودِ کاربر.
   فرم و جدول «کارمند» در منابع انسانی دیگر حقوق ندارند. منطق ماه (hrPayrollHtml) در 10f_hr.js مانده است. */
function hrPayStaffHtml(){
  const list = (HR.employees||[]).filter(e=>e.active);
  const inp = (e, f, v, num) => `<input id="hps-${e.id}-${f}" class="num" inputmode="${num ? 'numeric' : 'text'}" style="width:100%;min-width:90px" value="${formEsc(v)}" ${num==='money' ? `oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"` : `oninput="faDigitsInput(this)"`} onclick="event.stopPropagation()"/>`;
  const cols = [
    { id:'name', label:'کارمند', align:'right', strong:true, filter:true, sort:e=>e.name, text:e=>e.name, cell:e=>formEsc(e.name) },
    { id:'pos', label:'سمت', align:'right', text:e=>((HR.positions||[]).find(p=>p.id===e.positionId)||{}).title||'', cell:e=>formEsc(((HR.positions||[]).find(p=>p.id===e.positionId)||{}).title||'—') },
    { id:'salary', label:'حقوق ماهانه (خالص، تومان)', sort:e=>e.salary, text:e=>e.salary, cell:e=>inp(e, 'salary', e.salary ? moneyIn(e.salary) : '', 'money') },
    { id:'pct', label:'پورسانت فروش ٪', text:e=>e.commissionPct, cell:e=>inp(e, 'pct', e.commissionPct ? faDigits(e.commissionPct) : '', 'num') },
    { id:'bank', label:'شماره حساب / شبا', text:e=>e.bankAccount||'', cell:e=>inp(e, 'bank', e.bankAccount ? faDigits(e.bankAccount) : '', 'num') },
    { id:'ins', label:'شمارهٔ بیمه', text:e=>e.insuranceNo||'', cell:e=>inp(e, 'ins', e.insuranceNo ? faDigits(e.insuranceNo) : '', 'num') },
    { id:'go', label:'', cell:e=>`<button type="button" class="btn secondary small" onclick="event.stopPropagation();hrPayInfoSave(${e.id})">ثبت</button>` },
  ];
  return pageShell({ title:'حقوق', body:dentikTable('hrPayStaff', { cols, list, paging:false, emptyText:'کارمندی ثبت نشده' }) });
}
async function hrPayInfoSave(id){
  const g = f => (document.getElementById(`hps-${id}-${f}`)||{}).value || '';
  try{ await api('hr_pay_info_save', { method:'POST', body:{ id, salary:moneyOut(g('salary')), commissionPct:toLatinDigits(g('pct')), bankAccount:g('bank'), insuranceNo:g('ins') } }); await hrReload(); showToast('ثبت شد'); }
  catch(e){ alert(e.message || 'خطا'); }
}
function hrSlipHtml(){
  const me = hrMe(); if(!me) return pageShell({ title:'حقوق', body:'<div class="tf-note tf-keep">پروندهٔ کارمندی شما هنوز ثبت نشده است.</div>' });
  return pageShell({ title:'حقوق', body:hrPayslipsTable(me) });
}
function setPayrollTab(t){ state.payrollTab = t; render(); }
DOMAINS.payroll = { title:'حقوق', key:'payrollTab', setter:'setPayrollTab', pre:()=>{ if(typeof hrPre==='function') hrPre(); }, tabs:[
  ['month', 'حقوق ماهانه', ()=>perm('payroll.view'), 'hr', ()=>hrReady(hrPayrollHtml)],
  ['staff', 'اطلاعات پرداخت', ()=>perm('payroll.view'), 'hr', ()=>hrReady(hrPayStaffHtml)],
  ['slip', 'فیش حقوقی من', ()=>{ if(typeof hrMe!=='function') return false; if(!HR.loaded){ if(typeof hrEnsure==='function') hrEnsure(); return false; } return !!hrMe(); }, 'hr', ()=>hrReady(hrSlipHtml)],
]};
HUB_TAB_KEY.payroll = 'payrollTab';
NAV_MAIN.splice(NAV_MAIN.findIndex(n=>n[0]==='acct') + 1, 0, ['payroll', 'حقوق', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="18" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5v.01M17.5 14.5v.01"/></svg>', ()=>domainVisible('payroll')]);
