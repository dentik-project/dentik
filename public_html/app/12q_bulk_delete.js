/* ======================= حذف گروهی (فرصت، لید، اقدام، یادداشت) و حذف گفتگوی سایت =======================
   ردیف‌ها را با تیک انتخاب می‌کنند و در نوار بالای جدول «حذف» می‌زنند؛ هم «حذف» و هم «حذف گروهی» همان بخش لازم است. */
const BULK_DEL = {
  opportunity:{ api:'crm_bulk_delete', what:'فرصت', after:async()=>{ await loadMkData(); } },
  crmAction:  { api:'crm_bulk_delete', what:'اقدام', after:async()=>{ CRMX.intsKey = ''; } },
  note:       { api:'crm_bulk_delete', what:'یادداشت', after:async()=>{ CRMX.notesKey = ''; } },
  lead:       { api:'customers_bulk_delete', what:'لید', after:async()=>{ if(typeof loadCustomers==='function') await loadCustomers(); } },
  siteChat:   { api:'site_chat_delete', what:'گفتگو', after:async()=>{ await siteLoadChats(); } },
};
const bulkDelAllowed = kind => perm(`${kind}.delete`) && perm(`${kind}.bulkDelete`);
/* دکمهٔ «حذف» برای bulkActions جدول؛ اگر دسترسی نباشد چیزی برنمی‌گرداند */
const bulkDelActions = (kind, tableKey) => bulkDelAllowed(kind) ? [['حذف', rows=>bulkDelRun(kind, rows, tableKey)]] : [];
async function bulkDelRun(kind, rows, tableKey){
  const c = BULK_DEL[kind], ids = (rows||[]).map(r=>+r.id).filter(Boolean); if(!c || !ids.length) return;
  if(!await dkConfirm(`${fmtNum(ids.length)} ${c.what} انتخاب‌شده حذف شود؟ این کار برگشت‌پذیر نیست.`)) return;
  try{
    const r = await api(c.api, {method:'POST', body:{ kind, ids }});
    const sk = +(r && r.skipped) || 0;
    showToast(`${fmtNum((r && r.deleted) || 0)} ${c.what} حذف شد${sk ? ` — ${fmtNum(sk)} مورد در دامنهٔ دسترسی شما نبود` : ''}`);
    if(tableKey) dtSelAll(tableKey, false);
    await c.after(); render();
  }catch(e){ alert(e.message||'خطا در حذف'); }
}
async function siteChatDelete(id){
  if(!await dkConfirm('این گفتگو با همهٔ پیام‌هایش حذف شود؟ فرصت یا شخصی که از آن ساخته شده می‌ماند.')) return;
  try{ await api('site_chat_delete', {method:'POST', body:{ id }}); state.siteChat = null; await siteLoadChats(); render(); }catch(e){ alert(e.message||'خطا در حذف'); }
}
