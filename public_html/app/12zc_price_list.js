/* ======================= محصول › لیست قیمت =======================
   سه تب: خرید کالا / فروش کالا / خدمات. هر تب جدول قابل‌ویرایش گروهی (قیمت تومانی و دلاری)، نرخ دلار و «اعمال نرخ روی کل لیست»،
   ثبت یک‌جا، پرینت و اکسل. قیمت فروش و خدمات همان قیمت فرم محصول است؛ قیمت خرید ستون جدا (buy_price) دارد. */
const PL_KINDS = [['buy','خرید کالا'],['sell','فروش کالا'],['service','خدمات']];
const plKind = () => PL_KINDS.some(k=>k[0]===state.plKind) ? state.plKind : 'sell';
const plDraft = () => state.plDraft = state.plDraft || { buy:{}, sell:{}, service:{}, rate:'' };
function plRows(kind){
  return PRODUCTS.filter(p=>p.active!==false && (kind==='service' ? p.isStock===false : p.isStock!==false))
    .sort((a, b)=>(a.category||'').localeCompare(b.category||'', 'fa') || (a.name||'').localeCompare(b.name||'', 'fa'));
}
const plCur = (p, kind) => { const d = plDraft()[kind][p.id] || {}; const base = kind==='buy' ? { price:p.buyPrice||0, usd:p.buyPriceUsd } : { price:p.price||0, usd:p.priceUsd };
  return { price: d.price!==undefined ? d.price : base.price, usd: d.usd!==undefined ? d.usd : base.usd }; };
function plSet(kind, id, f, el){
  const v = parseFa(el.value||'0'); el.value = v ? fmtNum(v) : ''; const d = plDraft()[kind][id] = plDraft()[kind][id] || {};
  if(f==='usd') d.usd = el.value==='' ? null : (+toLatinDigits(String(el.value).replace(/[,٬]/g,'')) || null); else d.price = v || 0;
  state.plDirty = true;
}
function plRate(){ return parseFa(((document.getElementById('pl-rate')||{}).value) || plDraft().rate || PRICE_SETTINGS.lastRate || '0'); }
function plApplyRate(){
  const kind = plKind(), rate = plRate(); if(!rate){ alert('نرخ دلار را وارد کنید.'); return; }
  plDraft().rate = String(rate); let n = 0;
  plRows(kind).forEach(p=>{ const c = plCur(p, kind); if(c.usd>0){ (plDraft()[kind][p.id] = plDraft()[kind][p.id] || {}).price = Math.round(c.usd*rate); n++; } });
  state.plDirty = true; showToast(n ? `قیمت تومانی ${fmtNum(n)} ردیف بر اساس نرخ ${fmtNum(rate)} محاسبه شد؛ برای ذخیره «ثبت» را بزنید` : 'هیچ ردیفی قیمت دلاری ندارد'); render();
}
async function plSave(){
  const kind = plKind(), D = plDraft()[kind], ids = Object.keys(D); const rate = plRate();
  if(!ids.length && !rate){ showToast('تغییری برای ثبت نیست'); return; }
  const rows = ids.map(id=>{ const p = PRODUCTS.find(x=>String(x.id)===String(id)); const c = plCur(p, kind); return { id:p.id, price:c.price||0, priceUsd:c.usd }; });
  const t = getCurrentPersianYMD();
  try{ await api('price_list_save', {method:'POST', body:{ kind, rows, rate: rate || '', year:t.year, month:t.month, day:t.day }});
    plDraft()[kind] = {}; state.plDirty = false; await Promise.all([loadProducts(), loadPriceSettings ? loadPriceSettings() : 0]); showToast('لیست قیمت ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت لیست قیمت'); }
}
function plFilter(q){ q = String(q||'').trim(); document.querySelectorAll('#pl-table tbody tr[data-n]').forEach(tr=>{ tr.style.display = !q || tr.dataset.n.includes(q) ? '' : 'none'; }); }
function plTableData(kind){ return plRows(kind).map(p=>{ const c = plCur(p, kind); return [p.category||'', p.code||'', p.name, c.usd||'', c.price||'']; }); }
function plPrint(){
  const kind = plKind(), label = PL_KINDS.find(k=>k[0]===kind)[1], t = getCurrentPersianYMD(), rate = plRate();
  const rows = plTableData(kind).map(r=>`<tr><td>${mkEsc(r[0])}</td><td>${faDigits(r[1])}</td><td style="text-align:right">${mkEsc(r[2])}</td><td>${r[3] ? faDigits(fmtNum(r[3])) : '—'}</td><td>${r[4] ? faDigits(fmtNum(r[4])) : '—'}</td></tr>`).join('');
  printHtmlInPage(`<h3>لیست قیمت ${label} — ${fmtDateShort(t.day, t.month, t.year)}${rate ? ` — نرخ دلار ${faDigits(fmtNum(rate))} تومان` : ''}</h3><table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:12px;text-align:center"><thead><tr><th>دسته</th><th>کد</th><th>عنوان</th><th>قیمت (دلار)</th><th>قیمت (تومان)</th></tr></thead><tbody>${rows}</tbody></table>`);
}
function plExcel(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد'); return; }
  const kind = plKind(), label = PL_KINDS.find(k=>k[0]===kind)[1];
  const ws = XLSX.utils.aoa_to_sheet([['دسته','کد','عنوان','قیمت (دلار)','قیمت (تومان)'], ...plTableData(kind)]), wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'لیست قیمت'); XLSX.writeFile(wb, `dentik-لیست-قیمت-${label}.xlsx`);
}
function pagePriceListTab(){
  const kind = plKind(), rows = plRows(kind), canEdit = perm('product.price'), D = plDraft();
  const seg = `<div class="inv-mode dt-right">${PL_KINDS.map(([k, l])=>`<button type="button" class="${kind===k?'on':''}" onclick="state.plKind='${k}';render()">${l}</button>`).join('')}</div>`;
  const rateVal = D.rate || (PRICE_SETTINGS.lastRate ? String(PRICE_SETTINGS.lastRate) : '');
  const last = PRICE_SETTINGS.updatedYear ? fmtDateShort(PRICE_SETTINGS.updatedDay, PRICE_SETTINGS.updatedMonth, PRICE_SETTINGS.updatedYear) : '';
  const inp = (f, p, v, cls) => canEdit ? `<input class="num ${cls}" style="width:130px;text-align:left" dir="ltr" inputmode="decimal" value="${v ? fmtNum(v) : ''}" oninput="plSet('${kind}',${p.id},'${f}',this)"/>` : `<span class="num">${v ? fmtNum(v) : '—'}</span>`;
  let cat = null;
  const body = rows.map(p=>{ const c = plCur(p, kind), head = (p.category||'بدون دسته') !== cat ? (cat = (p.category||'بدون دسته'), `<tr class="fin-bt-group"><td colspan="5">${mkEsc(cat)}</td></tr>`) : '';
    return head + `<tr data-n="${mkEsc((p.name||'') + ' ' + (p.code||'') + ' ' + (p.category||''))}"><td class="num">${p.code ? faDigits(p.code) : '—'}</td><td style="text-align:right">${mkEsc(p.name)}</td><td>${mkEsc(p.category||'—')}</td><td>${inp('usd', p, c.usd, 'pl-u')}</td><td>${inp('price', p, c.price, 'pl-p')}</td></tr>`; }).join('');
  return pageShell({ title:'لیست قیمت', tableKey:'priceList', tools:`${seg}
      <label class="pg-search" title="جست‌وجو"><input placeholder="جست‌وجو…" oninput="plFilter(this.value)"/></label>
      <button class="icon-only-btn" title="پرینت لیست" onclick="plPrint()">${ICO.print}</button><button class="icon-only-btn" title="اکسل" onclick="plExcel()">${ICO.excel}</button>
      ${canEdit ? `<button class="btn" onclick="plSave()">ثبت لیست قیمت</button>` : ''}`, body:`
    <div class="card card-pad" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px">
      <label style="font-weight:700">نرخ دلار (تومان)</label>
      <input id="pl-rate" class="num" dir="ltr" style="width:140px;text-align:left" inputmode="numeric" value="${rateVal ? fmtNum(+rateVal) : ''}" oninput="this.value=fmtNum(parseFa(this.value));plDraft().rate=String(parseFa(this.value)||'')"/>
      ${canEdit ? `<button class="btn secondary" onclick="plApplyRate()">اعمال نرخ روی کل لیست</button>` : ''}
      <span class="fin-dim">${last ? `آخرین نرخ ثبت‌شده در ${last}` : ''}</span>
    </div>
    <div class="xlsx-wrap"><table id="pl-table" class="xlsx"><thead><tr><th>کد</th><th style="text-align:right">عنوان</th><th>دسته</th><th>قیمت (دلار)</th><th>قیمت (تومان)</th></tr></thead><tbody>${body || '<tr><td colspan="5" class="fin-dim">محصولی نیست</td></tr>'}</tbody></table></div>
    <div class="tf-note">«اعمال نرخ روی کل لیست» قیمت تومانی هر ردیفی را که قیمت دلاری دارد برابر دلار × نرخ می‌کند؛ بعد می‌توانید هر عدد را دستی عوض کنید و با «ثبت لیست قیمت» یک‌جا ذخیره کنید. قیمت‌های فروش و خدمات همان قیمت فرم محصول است.</div>` });
}
