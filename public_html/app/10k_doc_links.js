/* ======================= سندهای مرتبط، کپی سند، قفل مدیر مالی، دفتر طرف حساب =======================
   هر فرم سند (فروش، خرید، دریافت/پرداخت، سند حسابداری، سند انبار) در سربرگش سه ابزار دارد:
   • سندهای مرتبط: فهرست کشویی همهٔ سندهای وصل به همین سند (دریافت‌ها، سند انبار، برگشتی‌ها، دفتر طرف حساب، …)؛ با کلیک همان سند باز می‌شود
   • کپی: فرم تازه با همان طرف حساب و ردیف‌ها (تاریخ امروز)
   • قفل: سند تأییدشدهٔ مدیر مالی دیگر تغییر یا حذف نمی‌شود (دسترسی «تأیید و قفل اسناد»؛ قفل در سرور هم بررسی می‌شود) */
const DOC_CLOSE = { acct:'closeAcctDocView', sale:'closeSaleModal', purchase:'closeInvPurchase', txn:'closeFinTxn', journal:'closeFinJournal', stock:'closeInvMove', auto:'closeInvAutoDoc' };
const docDate = o => o && o.year ? fmtDateShort(o.day, o.month, o.year) : '';
function docPartyName(pid){ return pid ? personLabel(custById(+pid)) : ''; }
/* سندهای انبار دستیِ وصل به یک فاکتور (ref_doc = s:id یا p:id) */
function docStockOf(ref){ if(!INV.loaded) return []; const seen = {}; return INV.adjust.filter(a=>a.refDoc===ref).filter(a=>{ const k = invDocKey(a); if(seen[k]) return false; return seen[k] = true; }); }
function docRelated(type, o){
  /* سند خودکار انبار: سندهای مرتبط همان فاکتور + خود فاکتور */
  if(type==='auto') return o.src!=='p' ? docRelated('sale', saleById(o.id)).filter(r=>!/خودکار/.test(r.label)).concat([{ grp:'فاکتور', label:'فاکتور فروش', date:'', amount:null, open:`openSaleModal(null, ${o.id})` }])
    : docRelated('purchase', invPurchase(o.id)).filter(r=>!/خودکار/.test(r.label)).concat([{ grp:'فاکتور', label:'فاکتور خرید', date:'', amount:null, open:`openInvPurchase(${o.id})` }]);
  const R = [], add = (grp, label, date, amount, open, note) => R.push({ grp, label, date, amount, open, note:note||'' });
  /* سند حسابداری (خودکار) همین سند: داخل «اسناد» می‌آید، نه جدا */
  if(['sale','purchase','txn'].includes(type)) docAcctEntries(type, o).forEach(e=>add('سند حسابداری', `${e.title}${e.num ? ' ' + e.num : ''}`, rptDate(e.key), e.lines.reduce((s, l)=>s + l.debit, 0), `acctDocOpen(${e.no})`));
  /* خود سند حسابداری (روکش یا سند دستی): سند اصلی و اسناد مرتبطِ آن */
  if(type==='acct'){
    const st = acctSourceType(o), lg = o.kind==='manual' && o.ref && o.ref.legacy ? rptLegacySrc(o) : null;
    const open = rptEntryOpen(o); if(open) add('سند اصلی', `${o.title.replace(/^سند /, '')}${o.num ? ' ' + o.num : ''}`, rptDate(o.key), null, open);
    const src = lg ? (lg.kind==='sale' ? saleById(lg.id) : lg.kind==='purchase' ? invPurchase(lg.id) : (FIN.txns||[]).find(t=>t.id===lg.id)) : (st && st!=='stock' && st!=='journal' ? o.ref : null), srcType = lg ? (lg.kind==='txn' ? 'txn' : lg.kind) : st;
    if(src && srcType && srcType!=='journal') docRelated(srcType, src).filter(r=>r.grp!=='سند حسابداری').forEach(r=>R.push(r));
    if(o.kind==='manual' && o.ref && o.ref.legacy && ['receipt','payment','transfer'].includes(o.type)){ ((rptLegacyIdx().txnAll.get(String(o.ref.legacyRef || o.ref.docNo))) || []).forEach(t=>add('دریافت و پرداخت', `${finKindLabel(t.kind)} ${faDigits(t.docNo)}${t.personId ? ' — ' + docPartyName(t.personId) : ''}${t.method==='cheque' ? ' — چک' + (t.chequeNo ? ' ' + faDigits(t.chequeNo) : '') : ''}`, docDate(t), t.amount, `openFinTxn(${t.id})`)); }
    if(o.kind==='manual') [...new Set((o.lines||[]).map(l=>+l.pid).filter(Boolean))].slice(0, 6).forEach(pid=>add('طرف حساب', `دفتر حساب ${docPartyName(pid)}`, '', null, `openPartyLedger(${pid})`));
    return R;
  }
  const txnRow = t => add('دریافت و پرداخت', `${finKindLabel(t.kind)} ${faDigits(t.docNo)}${t.method==='cheque' ? ' — چک' + (t.chequeNo ? ' ' + faDigits(t.chequeNo) : '') : ''}`, docDate(t), t.amount, `openFinTxn(${t.id})`, chqStatusLabel(t));
  /* کاردکس کالاهای یک سند: با انتخاب هر کالا، همهٔ گردشش باز می‌شود */
  const cardexRows = ids => { if(!perm('stock.view')) return; [...new Set(ids.map(Number).filter(Boolean))].forEach(pid=>{ const pr = invProduct(pid); if(pr && pr.isStock!==false) add('کاردکس کالا', pr.name, '', null, `openInvCardex(${pid})`); }); };
  const stockRows = ref => docStockOf(ref).forEach(a=>add('انبار', `سند انبار ${INV_KINDS[a.kind]||''}${a.docNo ? ' ' + faDigits(a.docNo) : ''}`, docDate(a), null, `openInvMove('${invDocKey(a)}')`));
  if(type==='sale'){
    if(FIN.loaded) FIN.txns.filter(t=>t.saleId===o.id).forEach(txnRow);
    { const stk = saleItemsFor(o.id).filter(i=>{ const p = invProduct(i.productId); return p && p.isStock!==false; });
      if(o.stockMove!==false){
        if(stk.some(i=>!(i.warrantyCover && o.docType==='invoice'))) add('انبار', `سند انبار ${o.docType==='return' ? 'ورود' : 'خروج'} (خودکار)`, docDate(o), null, `openInvAutoDoc('s',${o.id})`);
        if(o.docType==='invoice' && stk.some(i=>i.warrantyCover)) add('انبار', 'سند انبار خروج گارانتی (خودکار)', docDate(o), null, `openInvAutoDoc('w',${o.id})`); } }
    stockRows('s:' + o.id);
    if(o.refId){ const r = saleById(o.refId); if(r) add('فاکتور', `فاکتور اصلی ${faDigits(saleNo(r))}`, docDate(r), saleTotal(r.id), `openSaleModal(null, ${r.id})`); }
    SALES.filter(s=>s.docType==='return' && s.refId===o.id).forEach(s=>add('فاکتور', `برگشت از فروش ${faDigits(saleNo(s))}`, docDate(s), saleTotal(s.id), `openSaleModal(null, ${s.id})`));
    if(o.customerId) add('طرف حساب', `دفتر حساب ${docPartyName(o.customerId)}`, '', null, `openPartyLedger(${o.customerId})`);
    cardexRows(saleItemsFor(o.id).map(i=>(invProductForItem(i)||{}).id));
  } else if(type==='purchase'){
    if(FIN.loaded) FIN.txns.filter(t=>t.purchaseId===o.id).forEach(txnRow);
    if(invItemsOf(o.id).some(i=>i.kind==='stock')) add('انبار', `سند انبار ${o.docType==='return' ? 'خروج' : 'ورود'} (خودکار)`, docDate(o), null, `openInvAutoDoc('p',${o.id})`);
    stockRows('p:' + o.id);
    if(o.refId){ const r = invPurchase(o.refId); if(r) add('فاکتور', `خرید اصلی ${faDigits(r.docNo)}`, docDate(r), invPurchaseTotal(r.id), `openInvPurchase(${r.id})`); }
    (INV.purchases||[]).filter(p=>p.docType==='return' && p.refId===o.id).forEach(p=>add('فاکتور', `برگشت از خرید ${faDigits(p.docNo)}`, docDate(p), invPurchaseTotal(p.id), `openInvPurchase(${p.id})`));
    if(o.supplierId) add('طرف حساب', `دفتر حساب ${docPartyName(o.supplierId)}`, '', null, `openPartyLedger(${o.supplierId})`);
    cardexRows(invItemsOf(o.id).filter(i=>i.kind==='stock').map(i=>i.productId));
  } else if(type==='txn'){
    if(o.saleId){ const s = saleById(o.saleId); if(s) add('فاکتور', `فاکتور فروش ${faDigits(saleNo(s))}`, docDate(s), saleTotal(s.id), `openSaleModal(null, ${s.id})`); }
    if(o.purchaseId){ const p = invPurchase(o.purchaseId); if(p) add('فاکتور', `فاکتور خرید ${faDigits(p.docNo)}`, docDate(p), invPurchaseTotal(p.id), `openInvPurchase(${p.id})`); }
    if(o.method==='cheque' && o.chequeNo) FIN.txns.filter(t=>t.id!==o.id && t.method==='cheque' && t.chequeNo===o.chequeNo).forEach(txnRow);
    if(o.personId) add('طرف حساب', `دفتر حساب ${docPartyName(o.personId)}`, '', null, `openPartyLedger(${o.personId})`);
    if(o.accountId) add('حساب', `گردش ${(finAcc(o.accountId)||{}).name||'حساب'}`, '', null, `nav('reports');state.repTab='fin';rptDrill('cash',${o.accountId})`);
  } else if(type==='journal'){
    [...new Set((o.lines||[]).map(l=>+l.personId).filter(Boolean))].forEach(pid=>add('طرف حساب', `دفتر حساب ${docPartyName(pid)}`, '', null, `openPartyLedger(${pid})`));
  } else if(type==='stock'){
    cardexRows((o.rows || [o]).map(r=>r.productId));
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
  return `<button type="button" id="dl-btn-${key}" class="sf-ico dl-btn ${open?'on':''}" title="اسناد" onclick="event.stopPropagation();docLinksToggle('${key}')">${ICO.doc}${list.length ? `<span class="dl-n num">${faDigits(list.length)}</span>` : ''}</button>
    ${open ? `<div class="row-menu-panel dl-pop" data-align-start="1" data-btn-id="dl-btn-${key}" style="visibility:hidden;z-index:2100" onclick="event.stopPropagation()">
      <div class="dl-h">اسناد</div>
      ${list.length ? Object.entries(groups).map(([g, L])=>`<div class="dl-g">${g}</div>${L.map(r=>`<button type="button" class="dl-row" onclick="docLinkGo('${key}', &quot;${r.open.replace(/"/g,'&amp;quot;')}&quot;)">
        <span class="dl-l">${r.label}${r.note ? ` <span class="dl-note">${r.note}</span>` : ''}</span>
        <span class="dl-d num">${r.date}</span><span class="dl-a num">${r.amount!==null && r.amount!==undefined ? fmtMoney(Math.abs(r.amount)) : ''}</span></button>`).join('')}`).join('')
        : '<div class="dl-empty">سند مرتبطی نیست</div>'}</div>` : ''}`;
}
function docLinksToggle(key){ state.docLinks = state.docLinks===key ? null : key; render(); }
document.addEventListener('click', ()=>{ if(state.docLinks){ state.docLinks = null; render(); } });
async function docLinkGo(key, js){
  /* سند مرتبط روی همین فرم باز می‌شود (فرم فعلی بسته نمی‌شود)؛ با بستنش دوباره همین فرم دیده می‌شود */
  state.docLinks = null; state.sfMore = null;
  try{ (new Function(js))(); }catch(e){ console.error(e); }
}
/* یادداشت فقط‌خواندنی بالای فرم */
function docRoNote(o){
  if(o && o.lockedAt) return `این سند توسط مدیر مالی تأیید و قفل شده${o.lockedBy ? ` (${(APP_USERS.find(u=>String(u.id)===String(o.lockedBy))||{}).fullName||''})` : ''}؛ فقط قابل مشاهده و پرینت است.`;
  return '';
}
/* کارشناس (انتخابی) + ثبت‌کننده و زمان ثبت (خودکار، از سیستم) در فرم هر سند. withOwner=false: فقط ثبت‌کننده و زمان (فرم فروش کارشناس خودش را دارد) */
function docWhenHtml(o){ if(!o || !o.createdAt) return ''; const f = isoToFaDateTime(o.createdAt); return f.date + (f.time ? ` — ساعت ${f.time}` : ''); }
function docMetaFieldsHtml(prefix, o, dis, withOwner){
  /* ثبت‌کننده و زمان ثبت خودکار از سیستم می‌آیند و در ستون‌ها و تاریخچهٔ سند ثبت می‌شوند؛ در فرم فیلد ندارند. «کارشناس» فقط جایی که معنی دارد (فاکتور فروش و خرید). */
  if(withOwner===false || ['ft','fj','im'].includes(prefix)) return '';
  const me = state.authUser ? String(state.authUser.id) : '', cur = o ? (o.ownerId || '') : me;
  return `<div class="sf-row"><div class="field"><label>کارشناس</label><select id="${prefix}-owner" ${dis||''}><option value="">—</option>${APP_USERS.map(u=>`<option value="${u.id}" ${String(cur)===String(u.id)?'selected':''}>${u.fullName}</option>`).join('')}</select></div></div>`;
}
const docCanLock = () => perm('approval.lock') || (state.authUser && state.authUser.roleId==='admin');
/* ابزارهای سربرگ: کپی و قفل */
function docToolsHtml(type, o){
  if(!o) return '';
  const copy = DOC_COPY[type] ? `<button type="button" class="sf-ico" title="کپی" onclick="docCopy('${type}', ${o.id})"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg></button>` : '';
  /* قفل و باز کردن قفل فقط در «تأیید اسناد › قفل اسناد» است؛ در فرم فقط نشانِ قفل */
  const lk = o.lockedAt ? `<span class="sf-ico on" title="تأیید و قفل‌شده — باز کردن قفل در «تأیید اسناد»" style="cursor:default">${DOC_ICO.lock}</span>` : '';
  const lkOld = false && docCanLock() && !o.legacy && DOC_LOCK_TYPE[type] ? `<button type="button" class="sf-ico ${o.lockedAt ? 'on' : ''}" title="${o.lockedAt ? 'باز کردن قفل سند' : 'تأیید و قفل سند (مدیر مالی)'}" onclick="docLock('${type}', [${o.id}], ${o.lockedAt ? 'false' : 'true'})">${o.lockedAt ? DOC_ICO.lock : DOC_ICO.unlock}</button>` : '';
  return copy + lk;
}
const DOC_ICO = {
  lock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  unlock:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.5-2"/></svg>',
};
const DOC_LOCK_TYPE = { sale:'sale', purchase:'purchase', txn:'txn', journal:'journal', stock:'stock' };
async function docLock(type, ids, lock){
  if(!ids.length) return;
  if(!await dkConfirm(lock ? `${fmtNum(ids.length)} سند تأیید و قفل شود؟ بعد از قفل، تغییر و حذف ممکن نیست.` : `قفل ${fmtNum(ids.length)} سند باز شود؟`)) return;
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
  const s = a.src==='s' || a.src==='w' ? saleById(a.id) : null, p = a.src==='p' ? invPurchase(a.id) : null, o = s || p, warOnly = a.src==='w';
  if(!o){ state.invAutoDoc = null; return ''; }
  const isOut = s ? s.docType!=='return' : p.docType==='return';
  const rows = s ? saleItemsFor(s.id).filter(i=>{ const pr = invProduct(i.productId); return pr && pr.isStock!==false && (s.docType!=='invoice' || !!i.warrantyCover===warOnly); }).map(i=>({ pid:+i.productId, name:(invProduct(i.productId)||{}).name || i.productName, qty:Math.abs(+i.qty||0) }))
    : invItemsOf(p.id).filter(i=>i.kind==='stock').map(i=>({ pid:i.productId, name:(invProduct(i.productId)||{}).name || '', qty:Math.abs(i.qty) }));
  const wh = whName(s ? s.warehouseId : p.whId);
  const ref = s ? `${s.docType==='return' ? 'برگشت از فروش' : 'فاکتور فروش'} ${faDigits(saleNo(s))}` : `${p.docType==='return' ? 'برگشت از خرید' : 'فاکتور خرید'} ${faDigits(p.docNo)}`;
  const party = s ? (s.customerName || docPartyName(s.customerId)) : invSupplierName(p);
  return stdFormHtml({ entity:`سند انبار ${warOnly ? 'خروج گارانتی' : isOut ? 'خروج' : 'ورود'}`, isEdit:true, name:ref, width:720, readOnly:true, z:1250, onClose:'closeInvAutoDoc', formKey:'invAutoDoc',
    links: docLinksHtml('auto', Object.assign({ id:o.id }, { src:a.src })), body:`
    <div class="ip-head ip-3"><div class="field"><label>تاریخ</label><div class="tf-static num">${docDate(o)}</div></div>
      <div class="field"><label>انبار</label><div class="tf-static">${wh||'—'}</div></div>
      <div class="field"><label>سند مرجع</label><div class="tf-static"><a class="cust-link" onclick="docLinkGo('closeInvAutoDoc', &quot;${s ? `openSaleModal(null, ${s.id})` : `openInvPurchase(${p.id})`}&quot;)">${ref}</a></div></div></div>
    <div class="field" data-print="اقلام"><div class="ip-wrap"><table class="ip-table iv-auto"><thead><tr><th>#</th><th>کالا</th><th>${isOut ? 'خروج' : 'ورود'}</th></tr></thead>
      <tbody>${rows.map((r, i)=>`<tr class="fin-ledger-row" onclick="docLinkGo('closeInvAutoDoc', &quot;openInvCardex(${r.pid})&quot;)"><td class="num">${faDigits(i+1)}</td><td>${r.name||'—'}</td><td class="num">${invQtyFmt(r.qty)}</td></tr>`).join('')}</tbody></table></div></div>
    <div class="tf-note">این سند انبار خودکار از روی فاکتور ساخته شده است؛ برای تغییر، خود فاکتور را ویرایش کنید.</div>` });
}
/* ---- دفتر طرف حساب: همهٔ سطرهای حسابداریِ یک شخص با ماندهٔ جاری؛ کلیک = سند منبع ---- */
function openPartyLedger(pid){ finEnsure(); invEnsure(); state.partyLedger = +pid; render(); }
function closePartyLedger(){ state.partyLedger = null; render(); }
/* اسناد قدیمی (انتقالی از نرم‌افزار قبلی) سند دستی‌اند؛ از روی شرح/شماره به فاکتور یا دریافت/پرداخت اصلی وصل می‌شوند */
let RPT_LEG = null;
function rptLegacyIdx(){
  const sig = SALES.length + '|' + ((INV.purchases||[]).length) + '|' + ((FIN.txns||[]).length);
  if(RPT_LEG && RPT_LEG.sig===sig) return RPT_LEG;
  const sale = new Map(), pur = new Map(), txn = new Map(), stk = new Map(), txnAll = new Map();
  SALES.forEach(s=>{ if(s.legacyRef) sale.set(s.legacyRef.replace(/^D/, ''), s); });
  (INV.purchases||[]).forEach(p=>{ if(p.legacy && p.legacyRef && !pur.has(p.legacyRef + '|' + (p.docType==='return' ? 'r' : ''))) pur.set(p.legacyRef + '|' + (p.docType==='return' ? 'r' : ''), p); });
  (FIN.txns||[]).forEach(t=>{ if(t.legacy && t.legacyRef){ { const k = String(t.legacyRef); const a = txnAll.get(k); if(a) a.push(t); else txnAll.set(k, [t]); } if(!txn.has(String(t.legacyRef))) txn.set(String(t.legacyRef), t); if(t.personId && !txn.has(t.legacyRef + '|' + t.personId)) txn.set(t.legacyRef + '|' + t.personId, t); } });
  /* پیوند دوم برای فاکتورهای قدیمی که شمارهٔ فاکتور در شرح سندشان نیست: همان شخص + همان مبلغ (+ همان تاریخ یا حداکثر ۴۵ روز فاصله) */
  const saleSig = new Map(), purSig = new Map(), saleAmt = new Map(), purAmt = new Map();
  const addTo = (m, k, v) => { const a = m.get(k); if(a) a.push(v); else m.set(k, [v]); };
  SALES.forEach(s=>{ if(!s.legacy || s.docType==='proforma') return; const amt = Math.round(Math.abs(saleTotal(s.id))), c = +s.customerId; if(!c || !amt) return;
    const k = finKey(s.year, s.month, s.day); addTo(saleSig, c + '|' + k + '|' + amt, s); addTo(saleAmt, c + '|' + amt, { d:s, k }); });
  (INV.purchases||[]).forEach(p=>{ if(!p.legacy) return; const amt = Math.round(Math.abs(invPurchaseTotal(p.id))), c = +p.supplierId; if(!c || !amt) return;
    addTo(purSig, c + '|' + p.key + '|' + amt, p); addTo(purAmt, c + '|' + amt, { d:p, k:p.key }); });
  return (RPT_LEG = { sig, sale, pur, txn, txnAll, saleSig, purSig, saleAmt, purAmt });
}
function rptLegacySrc(e, pid){
  const r = e.ref || {}; if(e.kind!=='manual' || !r.legacy) return null;
  const I = rptLegacyIdx(), d = toLatinDigits(r.description||'');
  /* سند چندطرفه (چند شخص در یک سند پرداخت/دریافت): تراکنش قدیمی جمع کل سند را بدون شخص دارد؛ ردیف شخص باید خود سند حسابداری را باز کند، نه جمع کل */
  if(['receipt','payment','transfer'].includes(e.type)){ const ref = String(r.legacyRef || r.docNo), all = I.txnAll.get(ref) || [], mine = pid ? all.filter(x=>+x.personId===+pid) : all;
    if(mine.length>1 || (!pid && all.filter(x=>x.personId).length>1)) return null;   /* یک سند قدیمی با چند ردیف دریافت/پرداخت (مثلاً چند چک یا چند حساب) برای یک شخص: ردیف دفتر جمع همهٔ آن‌هاست؛ سند حسابداری کل را باز می‌کند و دریافت‌ها در «اسناد» می‌آیند */
    const t = (pid && I.txn.get(ref + '|' + pid)) || I.txn.get(ref); if(t && (t.personId || e.type==='transfer' || !pid)) return { kind:'txn', id:t.id }; }
  let m = d.match(/فاکتور (فروش|خرید)\s*#?\s*(?:شماره)?\s*([A-Za-z]?[\d-]+)/) || d.match(/فاکتور شماره\s*([\d-]+)/);
  if(m){ const no = m.length===3 ? m[2] : m[1], buy = m.length===3 ? m[1]==='خرید' : e.type==='purchase' || e.type==='purReturn';
    if(buy){ const p = I.pur.get(no + '|' + (e.type==='purReturn' ? 'r' : '')) || I.pur.get(no + '|'); if(p) return { kind:'purchase', id:p.id }; }
    else { const s = I.sale.get(no); if(s && ['sale','saleReturn'].includes(e.type)) return { kind:'sale', id:s.id }; } }
  /* پیوند با شخص + مبلغ + تاریخ (وقتی شمارهٔ فاکتور در شرح سند نیامده) */
  if(['sale','saleReturn','purchase','purReturn'].includes(e.type)){
    const buy = e.type==='purchase' || e.type==='purReturn', code = buy ? '2110' : '1130', sigM = buy ? I.purSig : I.saleSig, amtM = buy ? I.purAmt : I.saleAmt, kind = buy ? 'purchase' : 'sale';
    const ls = (e.lines||[]).filter(l=>l.pid && String(l.code)===code && (!pid || +l.pid===+pid));
    for(const l of ls){ const amt = Math.round(Math.abs(l.debit - l.credit)); if(!amt) continue;
      const hit = sigM.get(l.pid + '|' + e.key + '|' + amt); if(hit && hit.length===1) return { kind, id:hit[0].id };
      const near = (amtM.get(l.pid + '|' + amt) || []).filter(x=>{ const a = typeof rnKeyDay==='function' ? rnKeyDay(x.k) : null, b = typeof rnKeyDay==='function' ? rnKeyDay(e.key) : null; return a!==null && b!==null && Math.abs(a - b) <= 45; });
      if(near.length===1) return { kind, id:near[0].d.id }; } }
  return null;
}
function rptEntryOpen(e, pid){
  if(!e || !e.ref) return '';
  const L = rptLegacySrc(e, pid);
  if(L) return L.kind==='sale' ? `openSaleModal(null, ${L.id})` : L.kind==='purchase' ? `openInvPurchase(${L.id})` : `openFinTxn(${L.id})`;
  if(e.kind==='sale') return `openSaleModal(null, ${e.ref.id})`;
  if(e.kind==='purchase') return `openInvPurchase(${e.ref.id})`;
  if(['receipt','payment','transfer'].includes(e.kind)) return `openFinTxn(${e.ref.id})`;
  if(['opening','adjust','count','in','out'].includes(e.kind) ) return `openInvMove('${invDocKey(e.ref)}')`;
  if(e.kind==='manual') return `openFinJournal(${e.ref.id})`;
  return '';
}
/* ریز سند: هر قلم سند مرتبط خودش — موجودی کالا/بهای تمام‌شده → سند انبار، صندوق/بانک → دریافت/پرداخت همان فاکتور */
function rptLineOpen(e, l){
  const src = e.kind==='sale' ? 's' : e.kind==='purchase' ? 'p' : '';
  const L = !src && rptLegacySrc(e), sid = src ? e.ref.id : L && L.kind!=='txn' ? L.id : 0, ss = src || (L && (L.kind==='sale' ? 's' : 'p'));
  if(sid && (RPT_ACC.stock.includes(l.code) || RPT_ACC.cogs.includes(l.code))) return `openInvAutoDoc('${ss}', ${sid})`;
  return '';
}
function partyLedgerHtml(){
  const pid = state.partyLedger; if(!pid) return '';
  if(!FIN.loaded || !INV.loaded) return '';
  const D = personDocRows(pid), rows = D.rows.slice().reverse(), last = D.close;
  const d = D.rows.reduce((s, r)=>s + r.debit, 0) + Math.max(0, D.open), c = D.rows.reduce((s, r)=>s + r.credit, 0) + Math.max(0, -D.open);
  const balTd = v => `<td class="num">${fmtMoney(Math.abs(v))} ${v>0 ? 'بد' : v<0 ? 'بس' : ''}</td>`;
  return stdFormHtml({ entity:'گردش حساب', isEdit:true, name:docPartyName(pid), width:860, readOnly:true, z:1350, onClose:'closePartyLedger', body:`
    <div class="fin-accbal">مانده: ${last ? `<b class="num ${last>0?'fin-a-payment':'fin-a-receipt'}">${fmtMoney(Math.abs(last))}</b> تومان ${last>0 ? 'بدهکار' : 'بستانکار'}` : '<b>تسویه</b>'}
      <span class="fin-dim" style="margin-inline-start:12px">جمع بدهکار <b class="num">${fmtMoney(d)}</b> — جمع بستانکار <b class="num">${fmtMoney(c)}</b></span></div>
    <div class="field" data-print="گردش حساب">${rows.length || D.open ? `<div class="fin-ledger" style="max-height:480px"><table class="fin-jr"><thead><tr><th>تاریخ</th><th>نوع سند</th><th>شماره</th><th>شرح</th><th>بدهکار</th><th>بستانکار</th><th>مانده</th></tr></thead><tbody>
      ${rows.map(r=>{ const o = rptEntryOpen(r.e, pid); return `<tr class="${o ? 'fin-ledger-row' : ''}" ${o ? `onclick="docLinkGo('closePartyLedger', &quot;${o}&quot;)"` : ''}><td class="num">${rptDate(r.e.key)}</td><td>${PL_TYPE[r.e.type]||'سند'}</td><td class="num">${r.e.num||'—'}</td><td>${r.e.desc||''}</td>
        <td class="num">${r.debit ? fmtMoney(r.debit) : ''}</td><td class="num">${r.credit ? fmtMoney(r.credit) : ''}</td>${balTd(r.bal)}</tr>`; }).join('')}
      <tr><td>—</td><td><b>مانده اول دوره</b></td><td></td><td>${D.openDoc ? 'سند افتتاحیه' : ''}</td><td class="num">${D.open>0 ? fmtMoney(D.open) : ''}</td><td class="num">${D.open<0 ? fmtMoney(-D.open) : ''}</td>${balTd(D.open)}</tr>
      </tbody></table></div>` : '<div class="de-hint">این شخص گردشی ندارد.</div>'}</div>` });
}

const CHQ_STATUS = [['done','پاس شده'],['pending','پاس نشده'],['spent','انتقالی'],['returned','عودت'],['bounced','برگشتی']];
const chqStatusOf = t => ['spent','returned','bounced'].includes(t.rawStatus) ? t.rawStatus : t.status==='done' ? 'done' : 'pending';
function chqStatusLabel(t){ if(!t || t.method!=='cheque') return ''; return mkLabel(CHQ_STATUS, chqStatusOf(t)); }
function chqStatusPill(t){ const s = chqStatusOf(t); return stPill(mkLabel(CHQ_STATUS, s), s==='done' ? 'g' : s==='bounced' ? 'r' : s==='returned' ? 'a' : s==='spent' ? 'b' : ''); }

/* ======================= تأیید اسناد › قفل اسناد =======================
   همهٔ اسناد (فروش، خرید، دریافت و پرداخت، سند حسابداری، سند انبار) در یک جدول؛ با تیک ردیف‌ها، «قفل» یا «باز کردن قفل» گروهی */
const DOC_TYPE_LABEL = { sale:'فاکتور فروش', purchase:'فاکتور خرید', txn:'دریافت و پرداخت', journal:'سند حسابداری', stock:'سند انبار' };
function finLockRows(){
  const P = finPeriod(), R = [], inP = k => k>=P.a && k<=P.b;
  SALES.filter(s=>!s.legacy && (s.docType==='invoice' || s.docType==='return')).forEach(s=>{ const k = finKey(s.year, s.month, s.day); if(!inP(k)) return;
    R.push({ id:'sale:'+s.id, type:'sale', ids:[s.id], k, no:saleNo(s), label: s.docType==='return' ? 'برگشت از فروش' : (saleIsService(s) ? 'فاکتور خدمات' : 'فاکتور فروش'), party:s.customerName||'', amount:saleTotal(s.id), lockedAt:s.lockedAt, acct:s.acctOk?'yes':'no', open:`openSaleModal(null, ${s.id})` }); });
  if(INV.loaded) (INV.purchases||[]).filter(p=>!p.legacy && inP(p.key)).forEach(p=>R.push({ id:'purchase:'+p.id, type:'purchase', ids:[p.id], k:p.key, no:p.docNo, label: p.docType==='return' ? 'برگشت از خرید' : 'فاکتور خرید', party:invSupplierName(p), amount:invPurchaseTotal(p.id), lockedAt:p.lockedAt, acct:p.acctOk?'yes':'no', open:`openInvPurchase(${p.id})` }));
  (FIN.txns||[]).filter(t=>!t.legacy && inP(t.key)).forEach(t=>R.push({ id:'txn:'+t.id, type:'txn', ids:[t.id], k:t.key, no:t.docNo, label:finKindLabel(t.kind), party: t.personId ? docPartyName(t.personId) : finSubject(t), amount:t.amount, lockedAt:t.lockedAt, acct: t.reconciled ? 'yes' : 'no', open:`openFinTxn(${t.id})` }));
  (FIN.journals||[]).filter(j=>!j.legacy && inP(j.key)).forEach(j=>R.push({ id:'journal:'+j.id, type:'journal', ids:[j.id], k:j.key, no:j.docNo, label:'سند حسابداری', party:j.description||'', amount:j.lines.reduce((t, l)=>t + (+l.debit||0), 0), lockedAt:j.lockedAt, acct:j.acctOk?'yes':'no', open:`openFinJournal(${j.id})` }));
  if(INV.loaded) invDocs().filter(d=>d.docNo).forEach(d=>{ const k = finKey(d.year, d.month, d.day); if(!inP(k) || d.rows.every(r=>r.legacy)) return;
    R.push({ id:'stock:'+d.key, type:'stock', ids:d.rows.map(r=>r.id), k, no:d.docNo, label:`سند انبار ${INV_KINDS[d.kind]||''}`, party:d.rows.map(r=>(invProduct(r.productId)||{}).name||'').filter(Boolean).slice(0, 3).join('، '), amount:null, lockedAt: d.rows.some(r=>r.lockedAt) ? d.rows.find(r=>r.lockedAt).lockedAt : '', acct: d.rows.every(r=>r.acctOk)?'yes':'no', open:`openInvMove('${d.key}')` }); });
  return R.sort((a, b)=>b.k - a.k);
}
function finLockDocsHtml(tabs){
  invEnsure();
  const show = state.finLockShow || 'open';
  const P0 = finPeriod(), sigL = [objSig(SALES), objSig(INV.purchases), objSig(INV.adjust), objSig(FIN.txns), objSig(FIN.journals), objSig(CUSTOMERS), INV.loaded, P0.a, P0.b, LOADER_EPOCH].join('|');
  if(!FIN_LOCK_MEMO || FIN_LOCK_MEMO.sig!==sigL) FIN_LOCK_MEMO = { sig:sigL, rows:finLockRows() };
  const cacheSig = dtSig('finLockDocs', sigL + '|' + (state.finLockShow || 'open'));
  const all = FIN_LOCK_MEMO.rows, list = all.filter(r=>show==='all' || (show==='open' ? !r.lockedAt : !!r.lockedAt));
  const can = docCanLock(), canRec = perm('approval.reconcile');
  const cols = [
    { id:'date', label:'تاریخ', width:96, range:'date', sort:r=>r.k, text:r=>rptDate(r.k), cell:r=>`<span class="num">${rptDate(r.k)}</span>` },
    { id:'type', label:'نوع سند', filter:'select', options:[['all','همه'], ...Object.entries(DOC_TYPE_LABEL)], match:(r, v)=>r.type===v, sort:r=>r.label, text:r=>r.label, cell:r=>r.label },
    { id:'no', label:'شماره', sort:r=>+r.no||0, text:r=>r.no, cell:r=>`<span class="num">${faDigits(r.no)}</span>` },
    { id:'party', label:'طرف حساب / شرح', align:'right', keepDigits:true, filter:true, text:r=>r.party, cell:r=>r.party||'—' },
    { id:'amount', label:'مبلغ (تومان)', range:'num', sort:r=>r.amount||0, text:r=>r.amount||'', cell:r=>r.amount===null ? '—' : `<span class="num">${fmtMoney(r.amount)}</span>`, total:L=>`<span class="num">${fmtMoney(L.reduce((t, r)=>t + (r.amount||0), 0))}</span>` },
    { id:'acct', label:'تأیید حسابداری', filter:'select', options:[['all','همه'],['yes','تأییدشده'],['no','تأییدنشده']], match:(r, v)=>r.acct===v, sort:r=>r.acct, text:r=>r.acct==='yes' ? 'تأییدشده' : 'تأییدنشده', cell:r=>canRec ? `<button type="button" class="apv-pill" style="all:unset;cursor:pointer" title="${r.acct==='yes' ? 'کلیک: لغو تأیید' : 'کلیک: تأیید حسابداری'}" onclick="event.stopPropagation();finRecBulk([FIN_LOCK_ROWS['${r.id}']], ${r.acct!=='yes'})">${r.acct==='yes' ? stPill('تأییدشده', 'g') : stPill('تأییدنشده', 'a')}</button>` : (r.acct==='yes' ? stPill('تأییدشده', 'g') : stPill('تأییدنشده', 'a')) },
    { id:'lock', label:'قفل', sort:r=>r.lockedAt ? 1 : 0, text:r=>r.lockedAt ? 'قفل' : 'باز', cell:r=>can ? `<button type="button" style="all:unset;cursor:pointer" title="${r.lockedAt ? 'کلیک: باز کردن قفل' : 'کلیک: قفل'}" onclick="event.stopPropagation();finLockBulk([FIN_LOCK_ROWS['${r.id}']], ${!r.lockedAt})">${r.lockedAt ? stPill('قفل', 'g') : stPill('باز', '')}</button>` : (r.lockedAt ? stPill('قفل', 'g') : stPill('باز', '')) },
  ];
  FIN_LOCK_ROWS = {}; all.forEach(r=>{ FIN_LOCK_ROWS[r.id] = r; });
  return pageShell({ title:'تأیید اسناد', tableKey:'finLockDocs', tabs, tools:`${dateFilterDropdownHtml('fin')}
      <div class="inv-mode fin-budmode"><button type="button" class="${show==='open'?'on':''}" onclick="state.finLockShow='open';render()">قفل‌نشده</button><button type="button" class="${show==='locked'?'on':''}" onclick="state.finLockShow='locked';render()">قفل‌شده</button><button type="button" class="${show==='all'?'on':''}" onclick="state.finLockShow='all';render()">همه</button></div>
      ${dtToolsHtml('finLockDocs', cols)}`,
    body:`${dentikTable('finLockDocs', { bulkDelete:{ action:r=>({ sale:'sales_delete', purchase:'inv_purchase_delete', txn:'fin_txn_delete', journal:'fin_journal_delete' })[r.type] || '', body:r=>({id:r.ids[0]}), after:()=>Promise.all([loadSales(), loadInvData(), loadFinData()]) }, cols, list, cacheSig, totals:true, paging:true, emptyText:'سندی نیست', rowClick:r=>r.open,
      bulkActions: [...(canRec ? [['تأیید حسابداری', rows=>finRecBulk(rows, true)], ['لغو تأیید حسابداری', rows=>finRecBulk(rows, false)]] : []), ...(can ? [['قفل', rows=>finLockBulk(rows, true)], ['باز کردن قفل', rows=>finLockBulk(rows, false)]] : [])] })}
    <div class="tf-note">سند قفل‌شده (تأییدشدهٔ مدیر مالی) قابل ویرایش یا حذف نیست؛ قفل و باز کردن قفل فقط همین‌جا و با دسترسی «تأیید و قفل اسناد». چند سند را تیک بزنید و از نوار بالای جدول «قفل» یا «باز کردن قفل» را بزنید. «تأیید حسابداری» برای همهٔ اسناد جداست و به تأیید فاکتور یا دریافت‌وپرداخت ربطی ندارد؛ برای تأیید یا قفل هر سند روی وضعیتش در جدول کلیک کنید.</div>`,
  });
}
let FIN_LOCK_ROWS = {}, FIN_LOCK_MEMO = null;
/* تأیید (تطبیق بانکی) دریافت، پرداخت و انتقال‌های انجام‌شده؛ کنار «قفل» در همان صفحه */
async function finRecBulk(rows, approved){
  rows = rows.filter(Boolean).filter(r=>approved ? r.acct==='no' : r.acct==='yes');
  if(!rows.length){ showToast(approved ? 'سند تأییدنشده‌ای انتخاب نشده' : 'سند تأییدشده‌ای انتخاب نشده'); return; }
  const n = rows.length;
  if(n>1 || !approved){ if(!await dkConfirm(approved ? `آیا از تأیید حسابداریِ ${fmtNum(n)} سند اطمینان دارید؟` : `تأیید حسابداری ${n>1 ? fmtNum(n)+' سند' : 'این سند'} لغو شود؟`)) return; }
  const by = {}; rows.forEach(r=>{ (by[r.type] = by[r.type] || []).push(...r.ids); });
  try{
    for(const [type, ids] of Object.entries(by)) await api('doc_acct_approve', {method:'POST', body:{ type, ids, approved }});
    const at = approved ? 'ok' : '', set = (arr, ids) => { const S = new Set(ids); (arr||[]).forEach(o=>{ if(S.has(o.id)) o.acctOk = at; }); };
    if(by.sale){ set(SALES, by.sale); set(PROFORMAS, by.sale); }
    if(by.purchase) set(INV.purchases, by.purchase);
    if(by.stock) set(INV.adjust, by.stock);
    if(by.journal) set(FIN.journals, by.journal);
    if(by.txn){ const S = new Set(by.txn); (FIN.txns||[]).forEach(t=>{ if(S.has(t.id)) t.reconciled = approved; }); }
    FIN_LOCK_MEMO = null; dtSelSet('finLockDocs').clear(); showToast(approved ? 'تأیید شد' : 'تأیید لغو شد'); render();
  }catch(e){ alert(e.message||'خطا'); }
}
async function finLockBulk(rows, lock){
  rows = rows.filter(Boolean).filter(r=>lock ? !r.lockedAt : !!r.lockedAt);
  if(!rows.length){ showToast(lock ? 'سند قفل‌نشده‌ای انتخاب نشده' : 'سند قفل‌شده‌ای انتخاب نشده'); return; }
  if(!await dkConfirm(lock ? `${fmtNum(rows.length)} سند تأیید و قفل شود؟ بعد از قفل، تغییر و حذف ممکن نیست.` : `قفل ${fmtNum(rows.length)} سند باز شود؟`)) return;
  const by = {}; rows.forEach(r=>{ (by[r.type] = by[r.type] || []).push(...r.ids); });
  try{
    for(const [type, ids] of Object.entries(by)) await api('doc_lock', {method:'POST', body:{ type, ids, lock }});
    /* به‌جای خواندن دوبارهٔ همهٔ فاکتورها و اسناد، فقط وضعیت قفلِ همین ردیف‌ها در حافظه عوض می‌شود (بارگذاری کامل چند ثانیه طول می‌کشید) */
    const at = lock ? new Date(Date.now() - new Date().getTimezoneOffset()*60000).toISOString().slice(0, 19).replace('T', ' ') : '', me = state.authUser ? String(state.authUser.id) : '';
    const setLock = (arr, ids) => { const S = new Set(ids); (arr||[]).forEach(o=>{ if(S.has(o.id)){ o.lockedAt = at; o.lockedBy = lock ? me : ''; } }); };
    if(by.sale){ setLock(SALES, by.sale); setLock(PROFORMAS, by.sale); }
    if(by.purchase) setLock(INV.purchases, by.purchase);
    if(by.stock) setLock(INV.adjust, by.stock);
    if(by.txn) setLock(FIN.txns, by.txn);
    if(by.journal) setLock(FIN.journals, by.journal);
    if(typeof RPT_MEMO!=='undefined') RPT_MEMO = null; dtSelSet('finLockDocs').clear();
    showToast(lock ? 'قفل شد' : 'قفل باز شد'); render();
  }catch(e){ alert(e.message || 'خطا'); }
}
