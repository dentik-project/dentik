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
/* حقوق: فعلاً تبی در «مالی»، قبل از «بودجه»؛ با سه نمای حقوق ماهانه / اطلاعات پرداخت / فیش حقوقی من */
function setPayrollTab(t){ state.payrollTab = t; render(); }
function hrSlipOk(){ if(typeof hrMe!=='function') return false; if(!HR.loaded){ if(typeof hrEnsure==='function') hrEnsure(); return false; } return !!hrMe(); }
function payrollTabHtml(){
  const views = [['month', 'حقوق ماهانه', perm('payroll.view')], ['staff', 'اطلاعات پرداخت', perm('payroll.view')], ['slip', 'فیش حقوقی من', hrSlipOk()]].filter(v=>v[2]);
  if(!views.length) return pageShell({ title:'حقوق', body:'<div class="tf-note">دسترسی ندارید.</div>' });
  const cur = views.some(v=>v[0]===state.payrollTab) ? state.payrollTab : views[0][0];
  if(views.length>1 && HUB_CTX) HUB_CTX.subTabs = stdTabsHtml(views.map(v=>[v[0], v[1]]), cur, 'setPayrollTab');   /* نماهای حقوق: زیرتب‌های همین تب */
  const body = cur==='month' ? hrReady(hrPayrollHtml) : cur==='staff' ? hrReady(hrPayStaffHtml) : hrReady(hrSlipHtml);
  return body;
}
(function(){ const T = DOMAINS.finance && DOMAINS.finance.tabs; if(!T) return; const i = T.findIndex(t=>t[0]==='budget');
  T.splice(i>=0 ? i : T.length, 0, ['payroll', 'حقوق', ()=>perm('payroll.view') || hrSlipOk(), 'hr', ()=>{ if(typeof hrPre==='function') hrPre(); return payrollTabHtml(); }]); })();
