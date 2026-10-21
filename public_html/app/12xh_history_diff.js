/* ======================= تاریخچهٔ تغییرات: چه چیزی به چه چیزی تغییر کرد =======================
   هر ذخیره، همان درخواستِ فرستاده‌شده را در لاگ نگه می‌دارد؛ تفاوتِ هر ذخیره با ذخیرهٔ قبلیِ همان رکورد این‌جا خوانا می‌شود:
   فیلدهای ساده «قبل ← بعد»، و برای فهرست‌ها (اقلام فاکتور، ردیف‌های سند) هر ردیف افزوده / حذف / تغییرکرده جدا. */
const HIST_ITEM_LABELS = { productName:'کالا', name:'نام', title:'عنوان', qty:'تعداد', price:'مبلغ واحد', discount:'تخفیف', tax:'مالیات', serial:'سریال', warrantyId:'گارانتی', unitCost:'بهای واحد', amount:'مبلغ', debit:'بدهکار', credit:'بستانکار', note:'شرح', accountId:'حساب', text:'متن' };
const HIST_SKIP = new Set(['id', 'date', 'items', 'lines', 'rows', 'productId', 'fields', 'permissions']);
const histName = r => (r && (r.productName || r.name || r.title || r.text)) || 'ردیف';
function histScalar(k, v){
  if(v===null || v===undefined || v==='') return '—';
  if(typeof v==='boolean') return v ? 'بله' : 'خیر';
  if(['price', 'discount', 'tax', 'amount', 'debit', 'credit', 'unitCost'].includes(k) && !isNaN(+v)) return faDigits((+v).toLocaleString('en-US'));
  return histValue(k, v);
}
function histItemDiff(label, cur, prev){
  const out = [], key = r => String(r.productId || r.id || '') + '|' + histName(r);
  const pm = new Map(prev.map((r, i)=>[key(r) + '#' + prev.slice(0, i).filter(x=>key(x)===key(r)).length, r]));
  const seen = new Set();
  cur.forEach((r, i)=>{
    const kk = key(r) + '#' + cur.slice(0, i).filter(x=>key(x)===key(r)).length, p = pm.get(kk); seen.add(kk);
    if(!p){ out.push(`<span class="hist-add">+ ${formEsc(label)}: <b>${formEsc(histName(r))}</b>${r.qty ? ` × ${faDigits(r.qty)}` : ''}${r.price ? ` — ${histScalar('price', r.price)}` : ''}</span>`); return; }
    const d = Object.keys(HIST_ITEM_LABELS).filter(f=>f!=='productName' && f!=='name' && f!=='title' && JSON.stringify(r[f])!==JSON.stringify(p[f]) && (r[f]!==undefined || p[f]!==undefined));
    if(d.length) out.push(`<span class="fin-dim">${formEsc(label)} «${formEsc(histName(r))}»:</span> ` + d.map(f=>`${HIST_ITEM_LABELS[f]} <span class="fin-dim">${histScalar(f, p[f])}</span> ← <b>${histScalar(f, r[f])}</b>`).join('، '));
  });
  pm.forEach((p, kk)=>{ if(!seen.has(kk)) out.push(`<span class="hist-del">− ${formEsc(label)} حذف شد: <b>${formEsc(histName(p))}</b>${p.qty ? ` × ${faDigits(p.qty)}` : ''}</span>`); });
  return out;
}
/* خروجی: آرایهٔ سطرهای HTML (بدون سطر = تغییر قابل‌نمایشی نیست) */
function histDiffLines(cur, prev){
  cur = cur || {}; if(!prev) return [];
  const out = [];
  Object.keys(cur).filter(k=>!HIST_SKIP.has(k) && JSON.stringify(cur[k])!==JSON.stringify(prev[k])).forEach(k=>{
    if(typeof cur[k]==='object' && cur[k]!==null && !Array.isArray(cur[k])) return;
    out.push(`<span class="hist-k">${formEsc(HIST_LABELS[k]||k)}</span> <span class="fin-dim">${histScalar(k, prev[k])}</span> ← <b>${histScalar(k, cur[k])}</b>`);
  });
  [['items', 'ردیف'], ['lines', 'ردیف'], ['rows', 'ردیف']].forEach(([k, lb])=>{
    if(Array.isArray(cur[k]) && Array.isArray(prev[k]) && JSON.stringify(cur[k])!==JSON.stringify(prev[k]) && typeof (cur[k][0]||prev[k][0]||{})==='object') out.push(...histItemDiff(lb, cur[k], prev[k]));
  });
  return out;
}
/* ستون «تغییرات» در تنظیمات › تاریخچه */
function histAuditChanges(l){
  if(!l.snapshot || !l.prev_snapshot) return '';
  let c, p; try{ c = JSON.parse(l.snapshot); p = JSON.parse(l.prev_snapshot); }catch(e){ return ''; }
  const L = histDiffLines(c, p); return L.slice(0, 8).map(x=>`<div class="hist-ch">${x}</div>`).join('') + (L.length>8 ? `<div class="fin-dim">و ${fmtNum(L.length - 8)} تغییر دیگر</div>` : '');
}
