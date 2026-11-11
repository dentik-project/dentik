/* ماژول مستقل «بازخورد» (بازاریابی › بازخورد، 0124): دلیل انتخاب محصول و دلیل انتخاب ما.
   از فاکتور فروش/خدمات خودکار می‌آید (یا دستی ثبت می‌شود) و اینجا جدا بررسی می‌شود. */
const CFB = { rows:[], loaded:false, form:null };
async function loadCfb(){ try{ CFB.rows = await api('cfb_list') || []; CFB.loaded = true; }catch(e){ CFB.rows = []; CFB.loaded = true; } }
function cfbEsc(x){ return String(x==null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;'); }
function cfbTabHtml(){
  if(!CFB.loaded){ CFB.loaded = true; loadCfb().then(render); }
  const srcL = { sale:'فاکتور فروش', manual:'دستی' };
  const cols = [
    { id:'date', label:'تاریخ', width:100, sort:r=>(r.year||'')+r.month+r.day, text:r=>`${r.year||''} ${r.month||''} ${r.day||''}`, cell:r=>r.day ? `${faDigits(r.day)} ${r.month} ${faDigits(r.year)}` : '—' },
    { id:'cust', label:'مشتری', align:'right', filter:true, text:r=>r.customer_name||'', cell:r=>cfbEsc(r.customer_name||'—') },
    { id:'src', label:'منبع', width:110, filter:true, text:r=>srcL[r.source]||r.source, cell:r=>srcL[r.source]||cfbEsc(r.source) },
    { id:'pr', label:'دلیل انتخاب محصول', align:'right', filter:true, ellipsis:true, text:r=>r.product_reason||'', cell:r=>cfbEsc(r.product_reason||'—') },
    { id:'wu', label:'دلیل انتخاب ما', align:'right', filter:true, ellipsis:true, text:r=>r.why_us_reason||'', cell:r=>cfbEsc(r.why_us_reason||'—') },
    { id:'note', label:'توضیح', align:'right', ellipsis:true, text:r=>r.note||'', cell:r=>cfbEsc(r.note||'') },
  ];
  return pageShell({ title:'بازخورد', tools:`${dtSearchBoxHtml('cfb', cols)}${perm('cfeedback.create') ? `<button class="btn" onclick="openCfb('new')">+ ثبت بازخورد</button>` : ''}`, body:`
    ${dentikTable('cfb', { cols, list:CFB.rows, emptyText:'هنوز بازخوردی ثبت نشده', rowClick:r=>`openCfb(${r.id})` })}
    <div class="tf-note">بازخورد فاکتورهای فروش و خدمات به‌طور خودکار اینجا می‌آید؛ بازخورد دستی هم می‌شود ثبت کرد.</div>` }) + cfbFormHtml();
}
function openCfb(id){ CFB.form = id; render(); }
function closeCfb(){ CFB.form = null; render(); }
CC_ON_PICK.cfb = id => { CFB.pickCust = +id||0; };
function cfbFormHtml(){
  if(CFB.form===null) return '';
  const isEdit = CFB.form!=='new', r = isEdit ? CFB.rows.find(x=>+x.id===+CFB.form) : null;
  if(isEdit && !r){ CFB.form = null; return ''; }
  const t = getCurrentPersianYMD(), y = r&&r.year||t.year, m = r&&r.month||t.month, d = r&&r.day||t.day;
  const can = perm(isEdit ? 'cfeedback.edit' : 'cfeedback.create');
  CFB.pickCust = r ? +r.customer_id||0 : (CFB.pickCust||0);
  return stdFormHtml({ recordId:r?r.id:null, entity:'بازخورد', isEdit, name:r&&r.customer_name||'', formKey:'cfeedback', width:620,
    onSave: can ? 'saveCfb()' : null, onClose:'closeCfb', onDelete: isEdit && perm('cfeedback.delete') ? `deleteCfb(${r.id})` : null, body:`
    <div class="sf-row"><div class="field"><label>مشتری</label>${customerComboHtml('cfb', CFB.pickCust||'')}</div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('cfb', y, m, d)}</div></div>
    <div class="field"><label>دلیل انتخاب محصول</label><textarea id="cfb-pr" rows="3" placeholder="چرا این محصول را انتخاب کردین؟" class="inv-in inv-ta">${cfbEsc(r&&r.product_reason)}</textarea></div>
    <div class="field"><label>دلیل انتخاب ما</label><textarea id="cfb-wu" rows="3" placeholder="چی شد که به ما اعتماد کردین؟" class="inv-in inv-ta">${cfbEsc(r&&r.why_us_reason)}</textarea></div>
    <div class="field"><label>توضیح</label><input id="cfb-note" value="${cfbEsc(r&&r.note)}"/></div>` });
}
async function saveCfb(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const cc = document.getElementById('cc-cfb-id'); const cust = cc ? +cc.value||0 : (CFB.pickCust||0);
  const body = { id: CFB.form==='new' ? 0 : CFB.form, customerId:cust, year:v('cal-date-year-cfb'), month:v('cal-date-month-cfb'), day:v('cal-date-day-cfb'),
    productReason:v('cfb-pr'), whyUsReason:v('cfb-wu'), note:v('cfb-note') };
  if(!body.productReason.trim() && !body.whyUsReason.trim() && !body.note.trim()){ alert('حداقل یکی از فیلدها را پر کنید.'); return; }
  try{ await api('cfb_save', {method:'POST', body}); CFB.form = null; CFB.pickCust = 0; await loadCfb(); showToast('ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function deleteCfb(id){
  if(!await dkConfirm('این بازخورد حذف شود؟')) return;
  try{ await api('cfb_delete', {method:'POST', body:{id}}); CFB.form = null; await loadCfb(); render(); }catch(e){ alert(e.message||'خطا در حذف'); }
}
(function(){
  const T = DOMAINS.mkt && DOMAINS.mkt.tabs; if(!T) return;
  const i = T.findIndex(t=>t[0]==='brand');
  T.splice(i>=0 ? i : T.length, 0, ['feedback','بازخورد', ()=>perm('cfeedback.view'), 'marketingLab', ()=>cfbTabHtml()]);
})();
