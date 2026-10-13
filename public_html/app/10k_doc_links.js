/* ======================= سندهای مرتبط، کپی سند، قفل مدیر مالی، دفتر طرف حساب =======================
   هر فرم سند (فروش، خرید، دریافت/پرداخت، سند حسابداری، سند انبار) در سربرگش سه ابزار دارد:
   • سندهای مرتبط: فهرست کشویی همهٔ سندهای وصل به همین سند (دریافت‌ها، سند انبار، برگشتی‌ها، دفتر طرف حساب، …)؛ با کلیک همان سند باز می‌شود
   • کپی: فرم تازه با همان طرف حساب و ردیف‌ها (تاریخ امروز)
   • قفل: سند تأییدشدهٔ مدیر مالی دیگر تغییر یا حذف نمی‌شود (دسترسی «تأیید و قفل اسناد»؛ قفل در سرور هم بررسی می‌شود) */
const DOC_CLOSE = { sale:'closeSaleModal', purchase:'closeInvPurchase', txn:'closeFinTxn', journal:'closeFinJournal', stock:'closeInvMove', auto:'closeInvAutoDoc' };
const docDate = o => o && o.year ? fmtDateShort(o.day, o.month, o.year) : '';
function docPartyName(pid){ return pid ? ((CUSTOMERS.find(c=>c.id===+pid)||{}).name || '') : ''; }
/* سندهای انبار دستیِ وصل به یک فاکتور (ref_doc = s:id یا p:id) */
function docStockOf(ref){ if(!INV.loaded) return []; const seen = {}; return INV.adjust.filter(a=>a.refDoc===ref).filter(a=>{ const k = invDocKey(a); if(seen[k]) return false; return seen[k] = true; }); }
function docRelated(type, o){
  /* سند خودکار انبار: سندهای مرتبط همان فاکتور + خود فاکتور */
  if(type==='auto') return o.src==='s' ? docRelated('sale', saleById(o.id)).filter(r=>!/خودکار/.test(r.label)).concat([{ grp:'فاکتور', label:'فاکتور فروش', date:'', amount:null, open:`openSaleModal(null, ${o.id})` }])
    : docRelated('purchase', invPurchase(o.id)).filter(r=>!/خودکار/.test(r.label)).concat([{ grp:'فاکتور', label:'فاکتور خرید', date:'', amount:null, open:`openInvPurchase(${o.id})` }]);
  const R = [], add = (grp, label, date, amount, open, note) => R.push({ grp, label, date, amount, open, note:note||'' });
  const txnRow = t => add('دریافت و پرداخت', `${finKindLabel(t.kind)} ${faDigits(t.docNo)}${t.method==='cheque' ? ' — چک' + (t.chequeNo ? ' ' + faDigits(t.chequeNo) : '') : ''}`, docDate(t), t.amount, `openFinTxn(${t.id})`, chqStatusLabel(t));
  const stockRows = ref => docStockOf(ref).forEach(a=>add('انبار', `سند انبار ${INV_KINDS[a.kind]||''}${a.docNo ? ' ' + faDigits(a.docNo) : ''}`, docDate(a), null, `openInvMove('${invDocKey(a)}')`));
  if(type==='sale'){
    if(FIN.loaded) FIN.txns.filter(t=>t.saleId===o.id).forEach(txnRow);
    if(saleItemsFor(o.id).some(i=>{ const p = invProduct(i.productId); return p && p.isStock!==false; }) && o.stockMove!==false)
      add('انبار', `سند انبار ${o.docType==='return' ? 'ورود' : 'خروج'} (خودکار)`, docDate(o), null, `openInvAutoDoc('s',${o.id})`);
    stockRows('s:' + o.id);
    if(o.refId){ const r = saleById(o.refId); if(r) add('فاکتور', `فاکتور اصلی ${faDigits(saleNo(r))}`, docDate(r), saleTotal(r.id), `openSaleModal(null, ${r.id})`); }
    SALES.filter(s=>s.docType==='return' && s.refId===o.id).forEach(s=>add('فاکتور', `برگشت از فروش ${faDigits(saleNo(s))}`, docDate(s), saleTotal(s.id), `openSaleModal(null, ${s.id})`));
    if(o.customerId) add('طرف حساب', `دفتر حساب ${docPartyName(o.customerId)}`, '', null, `openPartyLedger(${o.customerId})`);
  } else if(type==='purchase'){
    if(FIN.loaded) FIN.txns.filter(t=>t.purchaseId===o.id).forEach(txnRow);
    if(invItemsOf(o.id).some(i=>i.kind==='stock')) add('انبار', `سند انبار ${o.docType==='return' ? 'خروج' : 'ورود'} (خودکار)`, docDate(o), null, `openInvAutoDoc('p',${o.id})`);
    stockRows('p:' + o.id);
    if(o.refId){ const r = invPurchase(o.refId); if(r) add('فاکتور', `خرید اصلی ${faDigits(r.docNo)}`, docDate(r), invPurchaseTotal(r.id), `openInvPurchase(${r.id})`); }
    (INV.purchases||[]).filter(p=>p.docType==='return' && p.refId===o.id).forEach(p=>add('فاکتور', `برگشت از خرید ${faDigits(p.docNo)}`, docDate(p), invPurchaseTotal(p.id), `openInvPurchase(${p.id})`));
    if(o.supplierId) add('طرف حساب', `دفتر حساب ${docPartyName(o.supplierId)}`, '', null, `openPartyLedger(${o.supplierId})`);
  } else if(type==='txn'){
    if(o.saleId){ const s = saleById(o.saleId); if(s) add('فاکتور', `فاکتور فروش ${faDigits(saleNo(s))}`, docDate(s), saleTotal(s.id), `openSaleModal(null, ${s.id})`); }
    if(o.purchaseId){ const p = invPurchase(o.purchaseId); if(p) add('فاکتور', `فاکتور خرید ${faDigits(p.docNo)}`, docDate(p), invPurchaseTotal(p.id), `openInvPurchase(${p.id})`); }
    if(o.method==='cheque' && o.chequeNo) FIN.txns.filter(t=>t.id!==o.id && t.method==='cheque' && t.chequeNo===o.chequeNo).forEach(txnRow);
    if(o.personId) add('طرف حساب', `دفتر حساب ${docPartyName(o.personId)}`, '', null, `openPartyLedger(${o.personId})`);
    if(o.accountId) add('حساب', `گردش ${(finAcc(o.accountId)||{}).name||'حساب'}`, '', null, `nav('reports');state.repTab='fin';rptDrill('cash',${o.accountId})`);
  } else if(type==='journal'){
    [...new Set((o.lines||[]).map(l=>+l.personId).filter(Boolean))].forEach(pid=>add('طرف حساب', `دفتر حساب ${docPartyName(pid)}`, '', null, `openPartyLedger(${pid})`));
  } else if(type==='stock'){
    const [t, id] = String(o.refDoc||'').split(':');
    if(t==='s'){ const s = saleById(id); if(s) add('فاکتور', `${s.docType==='return' ? 'برگشت از فروش' : 'فاکتور فروش'} ${faDigits(saleNo(s))}`, docDate(s), saleTotal(s.id), `openSaleModal(null, ${s.id})`); }
    if(t==='p'){ const p = invPurchase(id); if(p) add('فاکتور', `${p.docType==='return' ? 'برگشت از خرید' : 'فاکتور خرید'} ${faDigits(p.docNo)}`, docDate(p), invPurchaseTotal(p.id), `openInvPurchase(${p.id})`); }
    [...new Set((o.rows||[]).map(r=>r.productId))].slice(0, 8).forEach(pid=>{ const p = invProduct(pid); if(p) add('کاردکس', `کاردکس ${p.name}`, '', null, `openInvCardex(${p.id})`); });
  }
  return R;
}
/* دکمهٔ سربرگ «سندهای مرتبط» + فهرست کشویی (مثل منوی اشتراک‌گذاری) */
function docLinksHtml(type, o){
  if(!o) return '';
  const key = DOC_CLOSE[type], list = docRelated(type, o), open = state.docLinks===key;
  const groups = {}; list.forEach(r=>{ (groups[r.grp] = groups[r.grp] || []).push(r); });
  return `<button type="button" id="dl-btn-${key}" class="sf-ico dl-btn ${open?'on':''}" title="سندهای مرتبط" onclick="event.stopPropagation();docLinksToggle('${key}')">${ICO.doc}${list.length ? `<span class="dl-n num">${faDigits(list.length)}</span>` : ''}</button>
    ${open ? `<div class="row-menu-panel dl-pop" data-align-start="1" data-btn-id="dl-btn-${key}" style="visibility:hidden;z-index:2100" onclick="event.stopPropagation()">
      <div class="dl-h">سندهای مرتبط</div>
      ${list.length ? Object.entries(groups).map(([g, L])=>`<div class="dl-g">${g}</div>${L.map(r=>`<button type="button" class="dl-row" onclick="docLinkGo('${key}', &quot;${r.open.replace(/"/g,'&amp;quot;')}&quot;)">
        <span class="dl-l">${r.label}${r.note ? ` <span class="dl-note">${r.note}</span>` : ''}</span>
        <span class="dl-d num">${r.date}</span><span class="dl-a num">${r.amount!==null && r.amount!==undefined ? fmtNum(Math.abs(r.amount)) : ''}</span></button>`).join('')}`).join('')
        : '<div class="dl-empty">سند مرتبطی نیست</div>'}</div>` : ''}`;
}
function docLinksToggle(key){ state.docLinks = state.docLinks===key ? null : key; render(); }
document.addEventListener('click', ()=>{ if(state.docLinks){ state.docLinks = null; render(); } });
async function docLinkGo(key, js){
  state.docLinks = null;
  const ok = await stdFormClose(key);
  if(ok===false) return;
  try{ (new Function(js))(); }catch(e){ console.error(e); }
}
/* یادداشت فقط‌خواندنی بالای فرم */
function docRoNote(o){
  if(o && o.lockedAt) return `این سند توسط مدیر مالی تأیید و قفل شده${o.lockedBy ? ` (${(APP_USERS.find(u=>String(u.id)===String(o.lockedBy))||{}).fullName||''})` : ''}؛ فقط قابل مشاهده و پرینت است.`;
  if(o && o.legacy) return 'این سند از نرم‌افزار قبلی منتقل شده و جزو دفاتر همان دوره است؛ فقط قابل مشاهده و پرینت است.';
  return '';
}
const docCanLock = () => hasPerm('finance__lock') || (state.authUser && state.authUser.roleId==='admin');
/* ابزارهای سربرگ: کپی و قفل */
function docToolsHtml(type, o){
  if(!o) return '';
  const copy = DOC_COPY[type] ? `<button type="button" class="sf-ico" title="کپی این سند (سند تازه با همین اقلام)" onclick="docCopy('${type}', ${o.id})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button>` : '';
  const lk = docCanLock() && !o.legacy && DOC_LOCK_TYPE[type] ? `<button type="button" class="sf-ico ${o.lockedAt ? 'on' : ''}" title="${o.lockedAt ? 'باز کردن قفل سند' : 'تأیید و قفل سند (مدیر مالی)'}" onclick="docLock('${type}', [${o.id}], ${o.lockedAt ? 'false' : 'true'})">${o.lockedAt ? DOC_ICO.lock : DOC_ICO.unlock}</button>` : '';
  return copy + lk;
}
const DOC_ICO = {
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>',
};
const DOC_LOCK_TYPE = { sale:'sale', purchase:'purchase', txn:'txn', journal:'journal', stock:'stock' };
async function docLock(type, ids, lock){
  if(!ids.length) return;
  if(!confirm(lock ? `${fmtNum(ids.length)} سند تأیید و قفل شود؟ بعد از قفل، تغییر و حذف ممکن نیست.` : `قفل ${fmtNum(ids.length)} سند باز شود؟`)) return;
  try{
    await api('doc_lock', {method:'POST', body:{ type:DOC_LOCK_TYPE[type], ids, lock }});
    await Promise.all([type==='sale' ? loadSales() : null, ['purchase','stock'].includes(type) && INV.loaded ? loadInvData() : null, ['txn','journal'].includes(type) && FIN.loaded ? loadFinData() : null]);
    RPT_MEMO = null; showToast(lock ? 'سند قفل شد' : 'قفل سند باز شد'); render();
  }catch(e){ alert(e.message || 'خطا'); }
}
/* کپی سند: فرم تازه با همان طرف حساب و ردیف‌ها؛ تاریخ امروز */
const DOC_COPY = {
  sale: id=>{ const s = saleById(id); if(!s) return; closeSaleModal(); openSaleModal(s.customerId, null, false, { docType: s.docType==='return' ? 'invoice' : s.docType, service: saleIsService(s) });
    saleFormFromSale(s); state.saleModalOwnerOverride = s.ownerId || ''; state.saleModalNoteOverride = s.note || ''; SALE_SYNCED = true; render(); },
  purchase: id=>{ const p = invPurchase(id); if(!p) return; closeInvPurchase(); openInvPurchase('new', { src:p }); },
  txn: id=>{ const t = FIN.txns.find(x=>x.id===+id); if(!t) return; closeFinTxn();
    openFinTxn('new', t.kind, { personId:t.personId, amount:t.amount, accountId:t.accountId, catId:t.catId, unitId:t.unitId, note:t.note, status:'done' }); },
  journal: id=>{ const j = (FIN.journals||[]).find(x=>x.id===+id); if(!j) return; closeFinJournal(); openFinJournal('new');
    state.fjLines = j.lines.map(l=>({ code:l.code, personId:l.personId||'', debit:l.debit, credit:l.credit, note:l.note })); state.fjCopyDesc = j.description || ''; render(); },
};
async function docCopy(type, id){
  const key = DOC_CLOSE[type]; const ok = await stdFormClose(key); if(ok===false) return;
  DOC_COPY[type](id); showToast('کپی سند باز شد؛ بعد از بررسی «ثبت» را بزنید');
}

/* ---- سند انبار خودکارِ فاکتور: نمای فقط‌خواندنی (اقلام انباری، انبار، مقدار) ---- */
function openInvAutoDoc(src, id){ invEnsure(); state.invAutoDoc = { src, id:+id }; render(); }
function closeInvAutoDoc(){ state.invAutoDoc = null; render(); }
function invAutoDocHtml(){
  const a = state.invAutoDoc; if(!a) return '';
  const s = a.src==='s' ? saleById(a.id) : null, p = a.src==='p' ? invPurchase(a.id) : null, o = s || p;
  if(!o){ state.invAutoDoc = null; return ''; }
  const isOut = s ? s.docType!=='return' : p.docType==='return';
  const rows = s ? saleItemsFor(s.id).filter(i=>{ const pr = invProduct(i.productId); return pr && pr.isStock!==false; }).map(i=>({ pid:+i.productId, name:(invProduct(i.productId)||{}).name || i.productName, qty:Math.abs(+i.qty||0) }))
    : invItemsOf(p.id).filter(i=>i.kind==='stock').map(i=>({ pid:i.productId, name:(invProduct(i.productId)||{}).name || '', qty:Math.abs(i.qty) }));
  const wh = whName(s ? s.warehouseId : p.whId);
  const ref = s ? `${s.docType==='return' ? 'برگشت از فروش' : 'فاکتور فروش'} ${faDigits(saleNo(s))}` : `${p.docType==='return' ? 'برگشت از خرید' : 'فاکتور خرید'} ${faDigits(p.docNo)}`;
  const party = s ? (s.customerName || docPartyName(s.customerId)) : invSupplierName(p);
  return stdFormHtml({ entity:`سند انبار ${isOut ? 'خروج' : 'ورود'}`, isEdit:true, name:ref, width:720, readOnly:true, z:1250, onClose:'closeInvAutoDoc', formKey:'invAutoDoc',
    links: docLinksHtml('auto', Object.assign({ id:o.id }, { src:a.src })), body:`
    <div class="ip-head ip-3"><div class="field"><label>تاریخ</label><div class="tf-static num">${docDate(o)}</div></div>
      <div class="field"><label>انبار</label><div class="tf-static">${wh||'—'}</div></div>
      <div class="field"><label>سند مرجع</label><div class="tf-static"><a class="cust-link" onclick="docLinkGo('closeInvAutoDoc', &quot;${s ? `openSaleModal(null, ${s.id})` : `openInvPurchase(${p.id})`}&quot;)">${ref}</a> — ${party}</div></div></div>
    <div class="field" data-print="اقلام"><div class="ip-wrap"><table class="ip-table"><thead><tr><th>#</th><th>کالا</th><th>${isOut ? 'خروج' : 'ورود'}</th></tr></thead>
      <tbody>${rows.map((r, i)=>`<tr class="fin-ledger-row" onclick="docLinkGo('closeInvAutoDoc', &quot;openInvCardex(${r.pid})&quot;)"><td class="num">${faDigits(i+1)}</td><td>${r.name||'—'}</td><td class="num">${invQtyFmt(r.qty)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="tf-note">این سند انبار خودکار از روی فاکتور ساخته شده است؛ برای تغییر، خود فاکتور را ویرایش کنید.</div>` });
}
/* ---- دفتر طرف حساب: همهٔ سطرهای حسابداریِ یک شخص با ماندهٔ جاری؛ کلیک = سند منبع ---- */
function openPartyLedger(pid){ finEnsure(); invEnsure(); state.partyLedger = +pid; render(); }
function closePartyLedger(){ state.partyLedger = null; render(); }
function rptEntryOpen(e){
  if(!e || !e.ref) return '';
  if(e.kind==='sale') return `openSaleModal(null, ${e.ref.id})`;
  if(e.kind==='purchase') return `openInvPurchase(${e.ref.id})`;
  if(['receipt','payment','transfer'].includes(e.kind)) return `openFinTxn(${e.ref.id})`;
  if(e.kind==='manual') return `openFinJournal(${e.ref.id})`;
  return '';
}
function partyLedgerRows(pid, a, b){
  let run = 0; const rows = [];
  rptLedger().lines.filter(l=>+l.pid===+pid && l.entry.key<=(b||99999999)).forEach(l=>{ run += l.debit - l.credit; if(a && l.entry.key<a) return; rows.push({ l, bal:run }); });
  return rows;
}
function partyLedgerHtml(){
  const pid = state.partyLedger; if(!pid) return '';
  if(!FIN.loaded || !INV.loaded) return '';
  const rows = partyLedgerRows(pid).slice().reverse(), last = rows.length ? rows[0].bal : 0;
  const d = rows.reduce((s, r)=>s + r.l.debit, 0), c = rows.reduce((s, r)=>s + r.l.credit, 0);
  return stdFormHtml({ entity:'دفتر حساب', isEdit:true, name:docPartyName(pid), width:860, readOnly:true, z:1350, onClose:'closePartyLedger', body:`
    <div class="fin-accbal">مانده: ${last ? `<b class="num ${last>0?'fin-a-payment':'fin-a-receipt'}">${fmtNum(Math.abs(last))}</b> تومان ${last>0 ? 'بدهکار' : 'بستانکار'}` : '<b>تسویه</b>'}
      <span class="fin-dim" style="margin-inline-start:12px">جمع بدهکار <b class="num">${fmtNum(d)}</b> — جمع بستانکار <b class="num">${fmtNum(c)}</b></span></div>
    <div class="field" data-print="دفتر حساب">${rows.length ? `<div class="fin-ledger" style="max-height:480px"><table class="fin-jr"><thead><tr><th>تاریخ</th><th>سند</th><th>شرح</th><th>بدهکار</th><th>بستانکار</th><th>مانده</th></tr></thead><tbody>
      ${rows.map(r=>{ const o = rptEntryOpen(r.l.entry); return `<tr class="${o ? 'fin-ledger-row' : ''}" ${o ? `onclick="docLinkGo('closePartyLedger', &quot;${o}&quot;)"` : ''}><td class="num">${rptDate(r.l.entry.key)}</td><td>${r.l.entry.doc}</td><td>${r.l.name}</td>
        <td class="num">${r.l.debit ? fmtNum(r.l.debit) : ''}</td><td class="num">${r.l.credit ? fmtNum(r.l.credit) : ''}</td><td class="num">${fmtNum(Math.abs(r.bal))} ${r.bal>0 ? 'بد' : r.bal<0 ? 'بس' : ''}</td></tr>`; }).join('')}
      </tbody></table></div>` : '<div class="de-hint">این شخص گردش حسابداری ندارد.</div>'}</div>` });
}

/* ---- وضعیت چک: پاس شده، پاس نشده، انتقالی (خرج شده)، عودت، برگشتی ---- */
const CHQ_STATUS = [['done','پاس شده'],['pending','پاس نشده'],['spent','انتقالی'],['returned','عودت'],['bounced','برگشتی']];
const chqStatusOf = t => ['spent','returned','bounced'].includes(t.rawStatus) ? t.rawStatus : t.status==='done' ? 'done' : 'pending';
function chqStatusLabel(t){ if(!t || t.method!=='cheque') return ''; return mkLabel(CHQ_STATUS, chqStatusOf(t)); }
function chqStatusPill(t){ const s = chqStatusOf(t); return stPill(mkLabel(CHQ_STATUS, s), s==='done' ? 'g' : s==='bounced' ? 'r' : s==='returned' ? 'a' : s==='spent' ? 'b' : ''); }
