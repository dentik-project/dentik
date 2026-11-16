/* ======================= حسابداری › مغایرت =======================
   هر چیزی که احتمالاً اشتباه ثبت شده یا باید سند/پیوند داشته باشد و ندارد، یک‌جا: سند نامتوازن، تاریخ آینده، ورود انبار بدون فاکتور،
   فاکتور بدون دریافت/پرداخت، دریافت‌بیش‌ازحد، شمارهٔ تکراری، موجودی منفی، شخص/تفصیلی خلاف قاعدهٔ حساب، چک سررسیدگذشته و
   تفاوت فاکتورِ منتقل‌شده با سند حسابداری قدیمی‌اش. کلیک روی هر ردیف سند مربوط را باز می‌کند و «اسناد» همان فرم، سندهای مرتبط را نشان می‌دهد. */
const DISC_CATS = {
  unbalanced:['سند نامتوازن', 'r'], future:['تاریخ در آینده', 'r'], stockNoInv:['ورود انبار بدون فاکتور', 'a'], saleNoRcpt:['فاکتور فروش بدون دریافت', 'a'],
  purNoPay:['فاکتور خرید بدون پرداخت', 'a'], overpaid:['دریافت بیش از فاکتور', 'r'], dupNo:['شمارهٔ تکراری', 'r'], dupDoc:['سند دریافت/پرداخت دوباره ثبت‌شده', 'r'], negStock:['موجودی منفی', 'r'],
  detail:['تفصیلی خلاف قاعدهٔ حساب', 'a'], chequeLate:['چک سررسیدگذشته', 'a'], legacyDiff:['فاکتور منتقل‌شده با سند قدیمی نمی‌خواند', 'a'], legacyOrphan:['سند قدیمی بدون فاکتور', 'a'], emptyInv:['فاکتور بدون مبلغ', 'a'],
};
function acctSourceType(e){ const k = e && e.kind; return k==='sale' ? 'sale' : k==='purchase' ? 'purchase' : ['receipt','payment','transfer'].includes(k) ? 'txn' : k==='manual' ? 'journal' : ['opening','adjust','count','in','out'].includes(k) ? 'stock' : ''; }
/* سندهای حسابداریِ خودکارِ یک سند (فاکتور، دریافت/پرداخت، انبار) یا خود سند دستی */
function docAcctEntries(type, o){
  if(!o || !o.id) return [];
  const kinds = type==='sale' ? ['sale'] : type==='purchase' ? ['purchase'] : type==='txn' ? ['receipt','payment','transfer'] : type==='journal' ? ['manual'] : [];
  if(!kinds.length) return [];
  return rptLedger().entries.filter(e=>kinds.includes(e.kind) && e.ref && e.ref.id===o.id && e.lines.length);
}
function discChecks(){
  const out = [], t = getCurrentPersianYMD(), today = finKey(t.year, t.month, t.day), L = rptLedger();
  const add = (cat, title, k, amt, open) => out.push({ cat, title, k:k||0, amt:amt||0, open });
  /* ۱) سند نامتوازن */
  L.entries.forEach(e=>{ if(!e.lines.length) return; const d = e.lines.reduce((s, l)=>s + l.debit, 0), c = e.lines.reduce((s, l)=>s + l.credit, 0);
    if(d!==c) add('unbalanced', `${e.title}${e.num ? ' ' + e.num : ''} — بدهکار ${fmtMoney(d)} / بستانکار ${fmtMoney(c)} (اختلاف ${fmtMoney(Math.abs(d - c))})`, e.key, Math.abs(d - c), `acctDocOpen(${e.no})`); });
  /* ۲) تاریخ آینده */
  const fut = (k, title, amt, open) => { if(k>today) add('future', title, k, amt, open); };
  SALES.forEach(s=>{ if(!s.legacy) fut(finKey(s.year, s.month, s.day), `${s.docType==='return' ? 'برگشت از فروش' : 'فاکتور فروش'} ${faDigits(saleNo(s))} — ${s.customerName||''}`, saleTotal(s.id), `openSaleModal(null, ${s.id})`); });
  (INV.purchases||[]).forEach(p=>{ if(!p.legacy) fut(p.key, `فاکتور خرید ${faDigits(p.docNo)} — ${invSupplierName(p)}`, invPurchaseTotal(p.id), `openInvPurchase(${p.id})`); });
  (FIN.txns||[]).forEach(x=>{ if(!x.legacy) fut(x.key, `${finKindLabel(x.kind)} ${faDigits(x.docNo)} — ${finSubject(x)}`, x.amount, `openFinTxn(${x.id})`); });
  (FIN.journals||[]).forEach(j=>{ if(!j.legacy) fut(j.key, `سند حسابداری ${faDigits(j.docNo)} — ${j.description||''}`, j.lines.reduce((s, l)=>s + (+l.debit||0), 0), `openFinJournal(${j.id})`); });
  /* ۳) ورود انبار بدون فاکتور خرید */
  (INV.adjust||[]).forEach(a=>{ if(a.qty>0 && (a.kind==='in' || a.kind==='adjust') && !a.refDoc && !a.legacy){ const pr = invProduct(a.productId);
    add('stockNoInv', `ورود ${invQtyFmt(a.qty)} «${(pr||{}).name||'؟'}» بدون فاکتور خرید${a.docNo ? ' — سند انبار ' + faDigits(a.docNo) : ''}`, a.key, Math.round(a.qty*(a.unitCost||0)), `openInvMove('${invDocKey(a)}')`); } });
  /* ۴) فاکتور فروش بدون دریافت / دریافت بیش از فاکتور / بدون مبلغ */
  SALES.forEach(s=>{
    if(s.legacy || s.docType!=='invoice' || s.warranty) return;
    const total = saleTotal(s.id), k = finKey(s.year, s.month, s.day), paid = finSalePaid(s.id), open = finSaleOpen(s.id), ttl = `فاکتور فروش ${faDigits(saleNo(s))} — ${s.customerName||''}`, op = `openSaleModal(null, ${s.id})`;
    const covered = saleItemsFor(s.id).some(i=>i.warrantyCover);
    if(!total){ if(!covered) add('emptyInv', ttl + ' — جمع فاکتور صفر است', k, 0, op); return; }
    if(paid + open > total + 1) add('overpaid', `${ttl} — دریافتی ${fmtMoney(paid + open)} از جمع فاکتور ${fmtMoney(total)} بیشتر است`, k, paid + open - total, op);
    else if(paid + open <= 0 && today - k > 30) add('saleNoRcpt', `${ttl} — بیش از ۳۰ روز بدون هیچ دریافتی`, k, total, op);
  });
  (INV.purchases||[]).forEach(p=>{ if(p.legacy || p.docType==='return') return; const tot = invPurchaseTotal(p.id); if(!tot) return;
    const pd = invPaid(p.id); if(pd.paid + pd.open <= 0 && today - p.key > 30) add('purNoPay', `فاکتور خرید ${faDigits(p.docNo)} — ${invSupplierName(p)} — بیش از ۳۰ روز بدون پرداخت`, p.key, tot, `openInvPurchase(${p.id})`); });
  /* ۴.۵) همان دریافت/پرداخت با شمارهٔ دیگر: همان شخص، همان روز، همان نوع و همان مبالغ (مثلاً ۲۵۹۶ و ۲۶۱۶) */
  { const byDoc = new Map(); (FIN.txns||[]).forEach(t=>{ if(!t.personId || !['receipt','payment'].includes(t.kind) || !t.amount) return; const k = t.kind + '|' + t.personId + '|' + t.key + '|' + t.docNo; (byDoc.get(k) || byDoc.set(k, []).get(k)).push(t); });
    const sig = new Map(); byDoc.forEach(rows=>{ const t = rows[0], k = t.kind + '|' + t.personId + '|' + t.key + '|' + rows.map(r=>r.amount).sort((a, b)=>a - b).join(','); (sig.get(k) || sig.set(k, []).get(k)).push(rows); });
    sig.forEach(a=>{ if(a.length<2) return; a.sort((x, y)=>x[0].docNo - y[0].docNo); const nos = a.map(r=>faDigits(r[0].docNo)).join(' و ');
      a.slice(1).forEach(rows=>{ const t = rows[0]; add('dupDoc', `${finKindLabel(t.kind)} ${faDigits(t.docNo)} — ${docPartyName(t.personId)}: با همان تاریخ و مبالغِ سند ${faDigits(a[0][0].docNo)} (اسناد ${nos}) — احتمالاً دوباره ثبت شده`, t.key, rows.reduce((x, r)=>x + r.amount, 0), `openFinTxn(${t.id})`); }); }); }
  /* ۵) شمارهٔ تکراری */
  { const seen = new Map(); SALES.forEach(s=>{ if(s.legacy || s.docType==='proforma' || !s.invoiceNo) return; const k = s.invoiceNo; (seen.get(k) || seen.set(k, []).get(k)).push(s); });
    seen.forEach((a, no)=>{ if(a.length>1) a.forEach(s=>add('dupNo', `شمارهٔ فاکتور فروش ${faDigits(no)} برای ${fmtNum(a.length)} فاکتور تکرار شده — ${s.customerName||''}`, finKey(s.year, s.month, s.day), saleTotal(s.id), `openSaleModal(null, ${s.id})`)); });
    const sp = new Map(); (INV.purchases||[]).forEach(p=>{ if(p.legacy || !p.docNo) return; const k = (p.docType==='return' ? 'r' : 'p') + p.docNo; (sp.get(k) || sp.set(k, []).get(k)).push(p); });
    sp.forEach((a, k)=>{ if(a.length>1) a.forEach(p=>add('dupNo', `شمارهٔ فاکتور خرید ${faDigits(p.docNo)} برای ${fmtNum(a.length)} فاکتور تکرار شده — ${invSupplierName(p)}`, p.key, invPurchaseTotal(p.id), `openInvPurchase(${p.id})`)); }); }
  /* ۶) موجودی منفی */
  try{ const { st } = invCompute(); invStockProducts().forEach(p=>{ const s = st[p.id]; if(s && s.qty < 0) add('negStock', `موجودی «${p.name}» منفی است (${invQtyFmt(s.qty)})`, 0, 0, `openInvCardex(${p.id})`); }); }catch(e){}
  /* ۷) تفصیلی خلاف قاعدهٔ معین */
  (FIN.txns||[]).forEach(x=>{ if(x.legacy || !finDone(x) || x.kind==='transfer') return; const c = x.catId ? finCat(x.catId) : null;
    if(c && finCatIsDetail(c) && !x.personId) add('detail', `${finKindLabel(x.kind)} ${faDigits(x.docNo)} روی «${c.name}» که تفصیل‌پذیر است شخص ندارد`, x.key, x.amount, `openFinTxn(${x.id})`); });
  (FIN.journals||[]).forEach(j=>{ if(j.legacy || j.kind==='opening') return; j.lines.forEach(l=>{
    if(fjDetailable(l.code) && !l.personId && (l.debit || l.credit)) add('detail', `سند ${faDigits(j.docNo)}: «${l.name||l.code}» تفصیل‌پذیر است ولی ردیفش شخص ندارد`, j.key, l.debit||l.credit, `openFinJournal(${j.id})`);
    else if(l.personId && !fjDetailable(l.code)) add('detail', `سند ${faDigits(j.docNo)}: «${l.name||l.code}» تفصیل‌پذیر نیست ولی ردیفش شخص دارد`, j.key, l.debit||l.credit, `openFinJournal(${j.id})`); }); });
  /* ۸) چک سررسیدگذشتهٔ انجام‌نشده */
  (FIN.txns||[]).forEach(x=>{ if(x.method==='cheque' && !finDone(x) && x.dueYear && finKey(x.dueYear, x.dueMonth, x.dueDay) < today) add('chequeLate', `چک ${x.chequeNo ? faDigits(x.chequeNo) : ''} (${finKindLabel(x.kind)} ${faDigits(x.docNo)}) از سررسید گذشته و هنوز انجام نشده`, finKey(x.dueYear, x.dueMonth, x.dueDay), x.amount, `openFinTxn(${x.id})`); });
  /* ۹) فاکتور منتقل‌شده ↔ سند حسابداری قدیمی: مبلغ یکی نیست، یا فاکتورِ سند پیدا نمی‌شود (حذف‌شده) */
  { const I = rptLegacyIdx(); L.entries.forEach(e=>{ if(e.kind!=='manual' || !e.ref || !e.ref.legacy || !['sale','purchase'].includes(e.type)) return;
      const amt = e.lines.reduce((s, l)=>s + l.debit, 0); if(!amt) return;
      const src = rptLegacySrc(e);
      if(src && (src.kind==='sale' || src.kind==='purchase')){ const doc = src.kind==='sale' ? saleById(src.id) : invPurchase(src.id); if(!doc) return;
        const tot = Math.abs(src.kind==='sale' ? saleTotal(doc.id) : invPurchaseTotal(doc.id)), line = e.lines.filter(l=>String(l.code)===(src.kind==='sale' ? '1130' : '2110')).reduce((s, l)=>s + Math.abs(l.debit - l.credit), 0);
        if(line && tot && Math.abs(line - tot) > 1) add('legacyDiff', `${src.kind==='sale' ? 'فاکتور فروش' : 'فاکتور خرید'} ${faDigits(src.kind==='sale' ? saleNo(doc) : doc.docNo)}: مبلغ فاکتور ${fmtMoney(tot)} ولی سند حسابداری قدیمی ${fmtMoney(line)}`, e.key, Math.abs(line - tot), `acctDocOpen(${e.no})`); }
      else if(!src){ const m = toLatinDigits(e.ref.description||'').match(/فاکتور (فروش|خرید)\s*#?\s*(?:شماره)?\s*([A-Za-z]?[\d-]+)/);
        if(m) add('legacyOrphan', `سند ${faDigits(e.num||'')} به «فاکتور ${m[1]} ${faDigits(m[2])}» اشاره می‌کند ولی چنین فاکتوری پیدا نشد (حذف یا شماره اشتباه)`, e.key, amt, `acctDocOpen(${e.no})`); } }); }
  return out;
}
function discGoUnbalanced(){ state.discCat = 'unbalanced'; setAcctTab('discrepancies'); }
function pageDiscrepancies(){
  const list = discChecks(), cnt = {}; list.forEach(r=>{ cnt[r.cat] = (cnt[r.cat]||0) + 1; });
  const cat = state.discCat && DISC_CATS[state.discCat] ? state.discCat : 'all';
  const rows = list.filter(r=>cat==='all' || r.cat===cat).sort((a, b)=>(DISC_CATS[a.cat][1]==='r' ? 0 : 1) - (DISC_CATS[b.cat][1]==='r' ? 0 : 1) || b.k - a.k);
  const cols = [
    { id:'cat', label:'مغایرت', filter:'select', options:[['all','همه'], ...Object.entries(DISC_CATS).map(([k, v])=>[k, `${v[0]} (${fmtNum(cnt[k]||0)})`])], match:(r, v)=>r.cat===v, sort:r=>DISC_CATS[r.cat][0], text:r=>DISC_CATS[r.cat][0], cell:r=>stPill(DISC_CATS[r.cat][0], DISC_CATS[r.cat][1]) },
    { id:'title', label:'شرح', align:'right', keepDigits:true, filter:true, text:r=>r.title, cell:r=>r.title },
    { id:'date', label:'تاریخ', sort:r=>r.k, text:r=>r.k ? rptDate(r.k) : '', cell:r=>r.k ? `<span class="num">${rptDate(r.k)}</span>` : '—' },
    { id:'amt', label:'مبلغ (تومان)', range:'num', sort:r=>r.amt, text:r=>String(r.amt), cell:r=>r.amt ? `<span class="num">${fmtMoney(r.amt)}</span>` : '—', total:L=>`<span class="num">${fmtMoney(L.reduce((s, r)=>s + r.amt, 0))}</span>` },
  ];
  const chips = `<div class="rpt-seg"><div class="inv-mode">${[['all','همه']].concat(Object.entries(DISC_CATS).filter(([k])=>cnt[k]).map(([k, v])=>[k, v[0]])).map(([k, l])=>`<button type="button" class="${cat===k ? 'on' : ''}" onclick="state.discCat='${k}';render()">${l}${k==='all' ? ` <i class="rv-n">${fmtNum(list.length)}</i>` : ` <i class="rv-n">${fmtNum(cnt[k])}</i>`}</button>`).join('')}</div></div>`;
  return pageShell({ title:'مغایرت', tableKey:'discrepancies', tools:dtToolsHtml('discrepancies', cols), body:`${chips}${dentikTable('discrepancies', { cols, list:rows, totals:true, select:false, emptyText:'مغایرتی پیدا نشد', rowClick:r=>r.open })}
    ${rptNote('هر ردیف یک مورد مشکوک است، نه لزوماً خطا. روی ردیف بزنید تا سند باز شود؛ در سربرگ همان سند، دکمهٔ «اسناد» سندهای مرتبط (از جمله سند حسابداری) را نشان می‌دهد. «فاکتور بدون دریافت/پرداخت» یعنی بیش از ۳۰ روز از تاریخ فاکتور گذشته و هیچ دریافت یا پرداختی نخورده.')}` });
}
(function(){ const T = DOMAINS.acct && DOMAINS.acct.tabs; if(T) T.push(['discrepancies', 'مغایرت', ()=>perm('discrepancy.view') && FIN.allUnits, 'finance', ()=>finReady(pageDiscrepancies)]); })();
