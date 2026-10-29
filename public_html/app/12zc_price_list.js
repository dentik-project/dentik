/* ======================= محصول › لیست قیمت =======================
   سه تب: خرید کالا / فروش کالا / خدمات. هر تب جدول قابل‌ویرایش گروهی (قیمت تومانی و دلاری)، نرخ دلار و «اعمال نرخ روی کل لیست»،
   ثبت یک‌جا، پرینت و اکسل. قیمت فروش و خدمات همان قیمت فرم محصول است؛ قیمت خرید ستون جدا (buy_price) دارد. */
const PL_KINDS = [['buy','خرید کالا'],['sell','فروش کالا'],['service','خدمات']];
const plKind = () => PL_KINDS.some(k=>k[0]===state.plKind) ? state.plKind : 'sell';
const plDraft = () => state.plDraft = state.plDraft || { buy:{}, sell:{}, service:{}, rate:'' };
function plRows(kind){
  return PRODUCTS.filter(p=>(kind==='service' ? p.isStock===false : p.isStock!==false))
    .sort((a, b)=>(a.category||'').localeCompare(b.category||'', 'fa') || (a.name||'').localeCompare(b.name||'', 'fa'));
}
const plCur = (p, kind) => { const d = plDraft()[kind][p.id] || {}; const base = kind==='buy' ? { price:p.buyPrice||0, usd:p.buyPriceUsd } : { price:p.price||0, usd:p.priceUsd };
  return { price: d.price!==undefined ? d.price : base.price, usd: d.usd!==undefined ? d.usd : base.usd }; };
function plSet(kind, id, f, el){
  const v = parseFa(el.value||'0'); el.value = v ? fmtNum(v) : ''; const d = plDraft()[kind][id] = plDraft()[kind][id] || {};
  if(f==='usd') d.usd = el.value==='' ? null : (+toLatinDigits(String(el.value).replace(/[,٬]/g,'')) || null); else d.price = moneyOut(v) || 0;
  state.plDirty = true; plBarUpdate();
}
function plBarHtml(kind){ const n = plPending(kind); return n ? `<span class="pl-bar-t"><b>${fmtNum(n)}</b> ردیف تغییر کرده — هنوز ذخیره نشده است</span><span class="pl-bar-b"><button class="btn" onclick="plSave()">ذخیره</button><button class="btn secondary" onclick="plDiscard()">انصراف</button></span>` : ''; }
function plBarUpdate(){ const el = document.getElementById('pl-bar'); if(!el) return; const h = plBarHtml(plKind()); el.innerHTML = h; el.style.display = h ? 'flex' : 'none'; }
/* نرخ دلار در حافظه تومانی است؛ فیلدش به واحد ورود (ریال) */
function plRate(){ const el = document.getElementById('pl-rate'); return el && el.value ? moneyOut(el.value) : parseFa(plDraft().rate || PRICE_SETTINGS.lastRate || '0'); }
function plApplyRate(){
  const kind = plKind(), rate = plRate(); if(!rate){ alert('نرخ دلار را وارد کنید.'); return; }
  plDraft().rate = String(rate); let n = 0;
  plRows(kind).forEach(p=>{ const c = plCur(p, kind); if(c.usd>0){ (plDraft()[kind][p.id] = plDraft()[kind][p.id] || {}).price = Math.round(c.usd*rate); n++; } });
  state.plDirty = true; showToast(n ? `قیمت تومانی ${fmtNum(n)} ردیف بر اساس نرخ ${fmtMoney(rate)} محاسبه شد؛ برای ذخیره، دکمهٔ «ذخیره» را بزنید` : 'هیچ ردیفی قیمت دلاری ندارد'); render();
}
const plPending = kind => Object.keys(plDraft()[kind]||{}).length;
function plDiscard(){ const k = plKind(); plDraft()[k] = {}; plDraft().rate = ''; state.plDirty = false; showToast('تغییرات ذخیره‌نشده کنار گذاشته شد'); render(); }
async function plRestore(){
  const kind = plKind();
  if(plPending(kind) && !await dkConfirm('تغییرات ذخیره‌نشدهٔ فعلی از بین می‌رود. ادامه؟')) return;
  if(!await dkConfirm('قیمت‌ها به آخرین لیست قیمتِ ذخیره‌شده (قبل از آخرین «ذخیره») برمی‌گردند. ادامه؟')) return;
  try{ const r = await api('price_list_restore', {method:'POST', body:{ kind }}); plDraft()[kind] = {}; plDraft().rate = ''; state.plDirty = false;
    await Promise.all([loadProducts(), loadPriceSettings ? loadPriceSettings() : 0]); showToast(`قیمت ${fmtNum(r.n||0)} ردیف بازگردانده شد`); render(); }
  catch(e){ alert(e.message||'بازگردانی ممکن نشد'); }
}
async function plSave(){
  const kind = plKind(), D = plDraft()[kind], ids = Object.keys(D); const rate = plRate();
  if(!ids.length && !rate){ showToast('تغییری برای ثبت نیست'); return; }
  const rows = ids.map(id=>{ const p = PRODUCTS.find(x=>String(x.id)===String(id)); const c = plCur(p, kind); return { id:p.id, price:c.price||0, priceUsd:c.usd }; });
  const t = getCurrentPersianYMD();
  try{ await api('price_list_save', {method:'POST', body:{ kind, rows, rate: rate || '', year:t.year, month:t.month, day:t.day }});
    plDraft()[kind] = {}; state.plDirty = false; await Promise.all([loadProducts(), loadPriceSettings ? loadPriceSettings() : 0]); showToast('لیست قیمت ذخیره شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت لیست قیمت'); }
}
/* گرد کردن: قیمت تومانیِ ردیف‌های فیلترشده به نزدیک‌ترین عدد «…۹۰۰» پایین‌تر (۳۱۳٬۰۰۰٬۰۰۰ ← ۳۱۲٬۹۰۰٬۰۰۰) */
const plRound = n => n >= 1000000 ? Math.floor((n + 100000)/1000000)*1000000 - 100000 : n >= 1000 ? Math.floor((n + 100)/1000)*1000 - 100 : n;
function plRoundAll(){
  const kind = plKind(); let n = 0;
  (DT_FILTERED_LISTS['pl_'+kind] || plRows(kind)).forEach(p=>{ const c = plCur(p, kind); if(c.price>0){ const r = plRound(c.price); if(r!==c.price){ (plDraft()[kind][p.id] = plDraft()[kind][p.id] || {}).price = r; n++; } } });
  state.plDirty = n>0 || state.plDirty; showToast(n ? `قیمت ${fmtNum(n)} ردیف گرد شد؛ برای ذخیره، دکمهٔ «ذخیره» را بزنید` : 'قیمتی برای گرد کردن نیست'); render();
}
function plRateViewHtml(){
  if(!state.plRateView) return '';
  const kind = plKind(), rate = +PRICE_SETTINGS.lastRate || 0, last = PRICE_SETTINGS.updatedYear ? fmtDateShort(PRICE_SETTINGS.updatedDay, PRICE_SETTINGS.updatedMonth, PRICE_SETTINGS.updatedYear) : '';
  const rows = plRows(kind).filter(p=>p.active!==false).map(p=>({ p, c:plCur(p, kind) })).filter(x=>x.c.usd>0);
  return stdFormHtml({ recordId:null, entity:'لیست ارزی', isEdit:true, readOnly:true, noPrint:true, name:`لیست قیمت ارزی — نرخ ${fmtMoney(rate)} تومان${last ? ` (${last})` : ''}`, width:720, onClose:'closePlRateView', body:`
    <table class="tbl" style="width:100%"><thead><tr><th style="text-align:right">عنوان</th><th>قیمت (دلار)</th><th>معادل با آخرین نرخ</th><th>قیمت ثبت‌شده (تومان)</th></tr></thead><tbody>${rows.map(x=>`<tr><td style="text-align:right">${mkEsc(x.p.name)}</td><td class="num">${fmtNum(x.c.usd)}</td><td class="num">${fmtMoney(Math.round(x.c.usd*rate))}</td><td class="num">${x.c.price ? fmtMoney(x.c.price) : '—'}</td></tr>`).join('') || '<tr><td colspan="4" class="fin-dim">محصولی با قیمت دلاری نیست</td></tr>'}</tbody></table>` });
}
function closePlRateView(){ state.plRateView = false; render(); }
function plTableData(kind){ return (DT_FILTERED_LISTS['pl_'+kind] || plRows(kind)).map(p=>{ const c = plCur(p, kind); return [p.category||'', p.code||'', p.name, c.usd||'', c.price||'']; }); }
function plPrint(){
  const kind = plKind(), label = PL_KINDS.find(k=>k[0]===kind)[1], t = getCurrentPersianYMD(), rate = plRate();
  const rows = plTableData(kind).map(r=>`<tr><td>${mkEsc(r[0])}</td><td>${faDigits(r[1])}</td><td style="text-align:right">${mkEsc(r[2])}</td><td>${r[3] ? faDigits(fmtNum(r[3])) : '—'}</td><td>${r[4] ? fmtMoney(r[4]) : '—'}</td></tr>`).join('');
  printHtmlInPage(`<h3>لیست قیمت ${label} — ${fmtDateShort(t.day, t.month, t.year)}${rate ? ` — نرخ دلار ${fmtMoney(rate)} تومان` : ''}</h3><table border="1" cellspacing="0" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:12px;text-align:center"><thead><tr><th>دسته</th><th>کد</th><th>عنوان</th><th>قیمت (دلار)</th><th>قیمت (تومان)</th></tr></thead><tbody>${rows}</tbody></table>`);
}
function plExcel(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد'); return; }
  const kind = plKind(), label = PL_KINDS.find(k=>k[0]===kind)[1];
  const ws = XLSX.utils.aoa_to_sheet([['دسته','کد','عنوان','قیمت (دلار)', curText('قیمت (تومان)')], ...plTableData(kind).map(r=>[r[0], r[1], r[2], r[3], r[4] ? Math.round(curConv(r[4])) : ''])]), wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'لیست قیمت'); XLSX.writeFile(wb, `dentik-لیست-قیمت-${label}.xlsx`);
}
const PL_PERM = { buy:'priceBuy', sell:'priceSell', service:'priceService' };
const plCanSee = k => perm(PL_PERM[k]+'.view') || perm(PL_PERM[k]+'.edit');
const plCanEdit = k => perm(PL_PERM[k]+'.edit');
function pagePriceListTab(){
  const kinds = PL_KINDS.filter(k=>plCanSee(k[0])); if(!kinds.length) return pageShell({ title:'لیست قیمت', body:'<div class="tf-note">به لیست قیمت دسترسی ندارید.</div>' });
  if(!plCanSee(state.plKind)) state.plKind = kinds[0][0];
  const kind = plKind(), rows = plRows(kind), canEdit = plCanEdit(kind), D = plDraft();
  const seg = kinds.length > 1 ? `<div class="inv-mode dt-right">${kinds.map(([k, l])=>`<button type="button" class="${kind===k?'on':''}" onclick="state.plKind='${k}';render()">${l}</button>`).join('')}</div>` : '';
  const rateVal = D.rate || (PRICE_SETTINGS.lastRate ? String(PRICE_SETTINGS.lastRate) : '');
  const last = PRICE_SETTINGS.updatedYear ? fmtDateShort(PRICE_SETTINGS.updatedDay, PRICE_SETTINGS.updatedMonth, PRICE_SETTINGS.updatedYear) : '';
  const chg = (p, f) => (D[kind][p.id]||{})[f]!==undefined ? ' pl-chg' : '';
  const inp = (f, p, v) => canEdit ? `<input class="num pl-in${chg(p, f)}" placeholder="—" dir="ltr" inputmode="decimal" value="${v ? (f==='price' ? moneyIn(v) : fmtNum(v)) : ''}" onclick="event.stopPropagation()" oninput="plSet('${kind}',${p.id},'${f}',this)"/>` : `<span class="num">${v ? (f==='price' ? fmtMoney(v) : fmtNum(v)) : '—'}</span>`;
  const cols = [
    { id:'code', label:'کد', width:90, sort:p=>+p.code||0, filter:true, text:p=>p.code||'', cell:p=>p.code ? `<span class="num">${faDigits(p.code)}</span>` : '—' },
    { id:'name', label:'عنوان', align:'right', strong:true, keepDigits:true, filter:true, sort:p=>p.name, text:p=>p.name, cell:p=>`<a class="cust-link" onclick="event.stopPropagation();editProduct(${p.id})">${mkEsc(p.name)}</a>` },
    { id:'active', label:'وضعیت', width:90, filter:'select', options:[['all','همه'], ['on','فعال'], ['off','غیرفعال']], match:(p, v)=>(p.active!==false)===(v==='on'), sort:p=>p.active===false ? 0 : 1, text:p=>p.active===false ? 'غیرفعال' : 'فعال', cell:p=>p.active===false ? stPill('غیرفعال','n') : stPill('فعال','g') },
    { id:'cat', label:'دسته', filter:true, sort:p=>p.category||'', text:p=>p.category||'', cell:p=>mkEsc(p.category||'—') },
    { id:'usd', label:'قیمت (دلار)', width:150, range:'num', sort:p=>plCur(p, kind).usd||0, text:p=>String(plCur(p, kind).usd||''), cell:p=>inp('usd', p, plCur(p, kind).usd) },
    { id:'price', label:'قیمت (تومان)', width:150, range:'num', sort:p=>plCur(p, kind).price||0, text:p=>String(plCur(p, kind).price||''), money:true, cell:p=>inp('price', p, plCur(p, kind).price) },
  ];
  const st0 = getTableState('pl_'+kind); if(!st0.plInit){ st0.plInit = true; if(!st0.filters.active) st0.filters.active = 'on'; }
  const cacheSig = dtSig('pl_'+kind, [kind, rows.length, objSig(PRODUCTS), JSON.stringify(D[kind]), D.rate].join('|'));
  return pageShell({ title:'لیست قیمت', tableKey:'pl_'+kind, tools:`${seg}${dtSearchBoxHtml('pl_'+kind, cols)}
      <button class="icon-only-btn" title="پرینت لیست (با فیلترهای فعلی)" onclick="plPrint()">${ICO.print}</button><button class="icon-only-btn" title="اکسل" onclick="plExcel()">${ICO.excel}</button>
      ${canEdit ? `<button class="btn" onclick="plSave()">ذخیره</button>` : ''}`, body:`
    <div id="pl-bar" class="pl-bar" style="display:${plPending(kind) ? 'flex' : 'none'}">${plBarHtml(kind)}</div>
    <div class="card card-pad" style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:12px">
      <label style="font-weight:700">نرخ دلار (تومان)</label>
      <input id="pl-rate" class="num pl-in" dir="ltr" inputmode="numeric" value="${rateVal ? moneyIn(+rateVal) : ''}" oninput="this.value=fmtNum(parseFa(this.value));plDraft().rate=String(moneyOut(this.value)||'')"/>
      ${canEdit ? `<button class="btn secondary" onclick="plApplyRate()">اعمال نرخ روی کل لیست</button>` : ''}
      ${canEdit ? `<button class="icon-only-btn" title="بازگردانی قیمت‌ها به آخرین لیست ذخیره‌شده" onclick="plRestore()">${ICO.undo || '↶'}</button>` : ''}
      ${canEdit ? `<button class="btn secondary" title="قیمت تومانی ردیف‌های فیلترشده را به عدد …۹۰۰ پایین‌تر گرد می‌کند" onclick="plRoundAll()">گرد کردن قیمت‌ها</button>` : ''}
      ${last ? `<a class="cust-link fin-dim" onclick="state.plRateView=true;render()">آخرین نرخ ثبت‌شده در ${last}</a>` : ''}
    </div>
    ${dentikTable('pl_'+kind, { cols, list:rows, cacheSig, paging:true, select:false, emptyText:'محصولی نیست' })}${plRateViewHtml()}
    <div class="tf-note">«اعمال نرخ روی کل لیست» قیمت تومانی هر ردیفی را که قیمت دلاری دارد برابر دلار × نرخ می‌کند؛ بعد می‌توانید هر عدد را دستی عوض کنید و با «ثبت لیست قیمت» یک‌جا ذخیره کنید. فیلترها، جست‌وجو و ستون‌ها مثل جدول محصولات کار می‌کنند و پرینت و اکسل همان ردیف‌های فیلترشده را می‌گیرند.</div>` });
}
