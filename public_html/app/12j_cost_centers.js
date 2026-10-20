/* ======================= مرکز هزینه (درخت دو سطحی: گروه › مرکز) =======================
   معین‌های هزینه کم می‌مانند (ماهیت هزینه)؛ «برای چه یا کجا» جدا روی سند پرداخت ثبت می‌شود. گروه (مثلاً «بازاریابی») جمع مراکز زیرش را در گزارش می‌دهد و
   هر مرکز جدا دیده می‌شود؛ مراکز بازاریابی همان کدهای استاندارد بازاریابی (۶۲۱۰ تا ۶۲۹۹) را دارند. */
const ccAll = () => FIN.costCenters || [];
const ccById = id => ccAll().find(c=>c.id===+id);
const ccName = id => { const c = ccById(id); if(!c) return ''; const p = c.parentId ? ccById(c.parentId) : null; return p ? `${p.name} › ${c.name}` : c.name; };
const ccGroups = () => ccAll().filter(c=>!c.parentId);
/* انتخاب مرکز هزینه در فرم‌ها: گروه‌ها با مرکزهایشان (optgroup)؛ گروهِ بی‌مرکز خودش انتخاب می‌شود */
function ccSelectHtml(id, cur, dis){
  const act = c=>c.active || +cur===c.id;
  const opt = c=>`<option value="${c.id}" ${+cur===c.id ? 'selected' : ''}>${c.name}</option>`;
  const body = ccGroups().filter(act).map(g=>{ const kids = ccAll().filter(k=>k.parentId===g.id && act(k)); return kids.length ? `<optgroup label="${g.name}">${kids.map(opt).join('')}</optgroup>` : opt(g); }).join('');
  return `<select id="${id}" ${dis||''}><option value="">بدون مرکز هزینه</option>${body}</select>`;
}
/* ---- گزارش: گردش مرکز هزینه (پرداخت‌های انجام‌شده، به تفکیک گروه و مرکز، با ریز اسناد) ---- */
function rptCostCentersHtml(){
  const P = rptPeriod();
  const list = FIN.txns.filter(t=>t.kind==='payment' && finDone(t) && t.catId && t.key>=P.a && t.key<=P.b);
  const sum = L => L.reduce((s, t)=>s + t.amount, 0);
  const doc = t => ({ id:'t'+t.id, label:`<span class="fin-dim num">${fmtDateShort(t.day, t.month, t.year)}</span> ${finSubject(t)}${t.note ? ` <span class="fin-dim">— ${String(t.note).replace(/</g, '&lt;')}</span>` : ''}`, vals:[t.amount, ''], onclick:`openFinTxn(${t.id})` });
  const node = (id, label, L, children) => ({ id, label, vals:[sum(L), fmtNum(L.length)], children });
  const nodes = [];
  ccGroups().forEach(g=>{
    const kids = ccAll().filter(k=>k.parentId===g.id), own = list.filter(t=>t.costCenterId===g.id);
    const kidNodes = kids.map(k=>{ const L = list.filter(t=>t.costCenterId===k.id); return L.length ? node('c'+k.id, `<span class="fin-dim num">${faDigits(k.code||'')}</span> ${k.name}`, L, L.slice().sort((a, b)=>b.key-a.key).slice(0, 300).map(doc)) : null; }).filter(Boolean);
    const all = list.filter(t=>t.costCenterId===g.id || kids.some(k=>k.id===t.costCenterId));
    if(!all.length) return;
    const ownNode = own.length ? [node('o'+g.id, 'مستقیم روی گروه', own, own.slice().sort((a, b)=>b.key-a.key).slice(0, 300).map(doc))] : [];
    nodes.push(Object.assign(node('g'+g.id, g.name, all, [...kidNodes, ...ownNode]), { cls:'rt-main' }));
  });
  const noneL = list.filter(t=>!t.costCenterId);
  if(noneL.length) nodes.push(node('none', 'بدون مرکز هزینه', noneL, noneL.slice().sort((a, b)=>b.key-a.key).slice(0, 300).map(doc)));
  nodes.push({ id:'tot', label:'جمع', vals:[sum(list), fmtNum(list.length)], cls:'rt-net rt-final' });
  return rptShell('گردش مرکز هزینه', `<span data-nokpi hidden></span>${rptTreeHtml('cc', ['مبلغ', 'تعداد سند'], nodes, { first:'مرکز هزینه' })}
    ${rptNote('پرداخت‌های انجام‌شدهٔ دارای سرفصل هزینه در این بازه. هر گروه جمع مراکز زیرش را نشان می‌دهد؛ روی هر ردیف بزنید تا مراکز و ریز اسناد باز شود. مرکز هزینه هنگام ثبت پرداخت انتخاب می‌شود.')}`);
}
Object.assign(RPT_ITEM, { costCenters:['costCenters', 'گردش مرکز هزینه', ()=>true, rptCostCentersHtml] });

/* ---- تنظیمات › مرکز هزینه ---- */
function openCostCenter(id){ sfForgetInputs('closeCostCenter'); state.ccForm = id==='new' ? 'new' : +id; render(); }
function closeCostCenter(){ state.ccForm = null; render(); }
function settingsCostCentersHtml(){
  const rows = []; ccGroups().forEach(g=>{ rows.push(g); ccAll().filter(k=>k.parentId===g.id).forEach(k=>rows.push(k)); });
  const cols = [
    { id:'name', label:'مرکز هزینه', align:'right', strong:true, keepDigits:true, sort:c=>c.name, text:c=>c.name, cell:c=>`${c.parentId ? '<span class="fin-dim">— </span>' : ''}${c.name}${c.active ? '' : ' <span class="fin-sub">غیرفعال</span>'}` },
    { id:'code', label:'کد', text:c=>c.code, cell:c=>c.code ? `<span class="num">${faDigits(c.code)}</span>` : '—' },
    { id:'kind', label:'نوع', text:c=>c.parentId ? 'مرکز' : 'گروه', cell:c=>c.parentId ? stPill('مرکز', 'n') : stPill('گروه', 'b') },
    { id:'n', label:'سند', sort:c=>FIN.txns.filter(t=>t.costCenterId===c.id).length, cell:c=>fmtNum(FIN.txns.filter(t=>t.costCenterId===c.id).length) },
  ];
  return pageShell({ title:'مرکز هزینه', tableKey:'costCenters', tools:`${dtToolsHtml('costCenters', cols)}${perm('finCategory.create') ? `<button class="btn" onclick="openCostCenter('new')">+ مرکز هزینه</button>` : ''}`,
    body:`${dentikTable('costCenters', { cols, list:rows, select:false, paging:false, emptyText:'هنوز مرکز هزینه‌ای تعریف نشده', rowClick:c=>`openCostCenter(${c.id})` })}
    <div class="tf-note">مرکز هزینه فقط یک برچسب روی پرداخت است و حساب‌های دفتر کل را عوض نمی‌کند. ساختار دو سطحی: گروه (مثلاً «بازاریابی») و مرکزهای زیرش؛ در گزارش «گردش مرکز هزینه» هم جمع گروه دیده می‌شود هم تک‌تک مراکز.</div>` }) + costCenterFormHtml();
}
function costCenterFormHtml(){
  if(!state.ccForm) return '';
  const isEdit = state.ccForm!=='new', c = isEdit ? ccById(state.ccForm) : null;
  if(isEdit && !c){ state.ccForm = null; return ''; }
  const hasKids = c && ccAll().some(k=>k.parentId===c.id);
  return stdFormHtml({ entity:'مرکز هزینه', isEdit, name:c ? c.name : '', width:480, onSave:'saveCostCenter()', onClose:'closeCostCenter', onDelete:isEdit && perm('finCategory.delete') ? `deleteCostCenter(${c.id})` : null, body:`
    <div class="sf-row"><div class="field"><label>نام</label><input id="cc-name" value="${c ? c.name.replace(/"/g, '&quot;') : ''}"/></div>
      <div class="field"><label>کد (اختیاری)</label><input id="cc-code" class="num" dir="ltr" value="${c ? (c.code||'') : ''}"/></div></div>
    <div class="field"><label>زیر گروه</label>${mkSelectHtml('cc-parent', ccGroups().filter(g=>!c || g.id!==c.id).map(g=>[g.id, g.name]), c ? c.parentId : '', 'بدون گروه (خودش گروه است)', hasKids ? 'disabled' : '')}${hasKids ? '<div class="de-hint">این گروه مرکز دارد؛ زیر گروه دیگر نمی‌رود.</div>' : ''}</div>
    ${isEdit ? `<div class="field"><label class="fin-check"><input type="checkbox" id="cc-active" ${c.active ? 'checked' : ''}/> فعال (در فرم پرداخت قابل انتخاب)</label></div>` : ''}` });
}
async function saveCostCenter(){
  const v = id => (document.getElementById(id)||{}).value || '';
  if(!v('cc-name').trim()){ alert('نام را وارد کنید.'); return; }
  const body = { name:v('cc-name').trim(), code:v('cc-code').trim(), parentId:v('cc-parent') };
  if(state.ccForm!=='new'){ body.id = state.ccForm; body.active = !!(document.getElementById('cc-active')||{}).checked; }
  try{ await api('cost_center_save', {method:'POST', body}); await loadFinData(); closeCostCenter(); showToast('ذخیره شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function deleteCostCenter(id){
  if(!await dkConfirm('این مرکز هزینه حذف شود؟')) return;
  try{ await api('cost_center_delete', {method:'POST', body:{id}}); await loadFinData(); SF_DIRTY.closeCostCenter = false; closeCostCenter(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
