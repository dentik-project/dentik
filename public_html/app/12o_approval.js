/* ======================= تأیید / عدم تأیید اسناد (0054) =======================
   فاکتور فروش و خدمات، فاکتور خرید، دریافت و پرداخت: ستون «تأیید» در خود جدول. کسی که اجازهٔ «تأیید» آن سند را دارد (مثلاً مدیر فروش)
   با یک کلیک تأیید یا لغو می‌کند؛ بقیه فقط وضعیت را می‌بینند. سند تازه تأییدنشده است مگر ثبت‌کننده خودش اجازهٔ تأیید داشته باشد،
   و ویرایش سند تأییدشده توسط کسی که اجازه ندارد آن را دوباره تأییدنشده می‌کند. فعلاً فقط نشانه است؛ جمع‌ها و گزارش‌ها را عوض نمی‌کند. */
const DOC_APPR = {
  sale:     { find: id=>SALES.concat(PROFORMAS).find(x=>+x.id===+id), entity: r=>saleEntity(r) },
  purchase: { find: id=>(INV.purchases||[]).find(x=>+x.id===+id), entity: r=>purchaseEntity(r) },
  txn:      { find: id=>(FIN.txns||[]).find(x=>+x.id===+id), entity: r=>((finAcc(r.accountId)||{}).kind==='petty') ? 'petty' : r.kind==='receipt' ? 'receipt' : 'payment' },
};
const docCanApprove = (type, r) => !!r && perm(DOC_APPR[type].entity(r) + '.approve');
function docApprovalCol(type){
  const D = DOC_APPR[type];
  return { id:'approval', label:'تأیید', width:96, filter:'select', options:[['all','همه'],['approved','تأییدشده'],['pending','تأییدنشده']],
    match:(r, v)=>(r.approval||'approved')===v, sort:r=>r.approval||'approved', text:r=>(r.approval||'approved')==='approved' ? 'تأییدشده' : 'تأییدنشده',
    cell:r=>{
      if(type==='sale' && r.docType==='proforma') return '<span class="fin-dim">—</span>';
      if(type==='txn' && r.kind==='transfer') return '<span class="fin-dim">—</span>';
      const ok = (r.approval||'approved')==='approved';
      if(docCanApprove(type, r)) return `<button type="button" class="appr-btn ${ok ? 'on' : ''}" title="${ok ? 'لغو تأیید' : 'تأیید'}" onclick="event.stopPropagation();docApprove('${type}',${r.id},${ok ? 0 : 1})"><i></i>${ok ? 'تأییدشده' : 'تأییدنشده'}</button>`;
      return ok ? stPill('تأییدشده', 'g') : stPill('تأییدنشده', 'n');
    } };
}
async function docApprove(type, id, approve){
  const r = DOC_APPR[type].find(id); if(!r) return;
  const prev = r.approval; r.approval = approve ? 'approved' : 'pending'; render();
  const pb = r.approvedBy, pa = r.approvedAt;
  try{ await api('doc_approve', {method:'POST', body:{ type, id, approve:!!approve }}); r.approvedBy = approve && state.authUser ? String(state.authUser.id) : ''; r.approvedAt = approve ? new Date().toISOString().slice(0, 19).replace('T', ' ') : ''; render();
    /* هر فاکتور فقط یک رکورد است؛ بعد از تأیید دادهٔ همهٔ فهرست‌ها (فروش، خدمات، تأیید اسناد، پروفایل) از سرور تازه می‌شود تا هیچ جا وضعیت کهنه نماند */
    try{ if(type==='sale') await loadSales(); else if(type==='purchase' && typeof loadInvData==='function') await loadInvData(); else if(type==='txn') await loadFinData(); render(); }catch(e2){} }
  catch(e){ r.approval = prev; r.approvedBy = pb; r.approvedAt = pa; render(); alert(e.message || 'تأیید انجام نشد'); }
}
