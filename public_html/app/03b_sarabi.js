/* ======================= تطبیق اسناد ۱۴۰۵ با فایل‌های مدیر مالی =======================
   تنظیمات › دیتابیس: چهار فایل اکسل مدیر مالی (اسناد ورودی، بارگذاری فروش، بارگذاری خرید، کالا و خدمات اول دوره) همین‌جا در مرورگر
   خوانده می‌شوند (روی سرور ذخیره نمی‌شوند). سرور اسناد و فاکتورها را سند به سند با DENTIK تطبیق می‌دهد (api/sarabi.php)؛
   موجودی اول دورهٔ ۱۴۰۵ با موتور موجودی خود نرم‌افزار (invCompute) با موجودی پایان ۱۴۰۴ مقایسه می‌شود.
   «اعمال» فقط اصلاح‌های تیک‌خورده را، بعد از بکاپ کامل و در یک تراکنش، ثبت می‌کند. */
const SB = { files:null, check:null, stock:null, pick:{}, costOn:true, qtyOn:true, newOn:true, result:null, busy:'' };
/* تصمیم‌های مدیر مالی (فایل «تغییرات مالی»): تاریخ اسناد مطابق DENTIK؛ تاریخ فاکتورهای فروش ۷۱۶، ۷۲۵، ۷۴۰ و ۷۴۱ مطابق فایل؛
   ۶۷۲ و ۶۷۳ مثل فایل دو فاکتور جدا؛ موجودی اول دوره (تعداد و بها) مطابق فایل؛ بقیه مطابق DENTIK */
const SB_DECIDED = id => /^date:/.test(id) ? false : /^sdate:/.test(id) ? ['716','725','740','741'].includes(id.slice(6)) : true;
const sbKey = d => { const m = String(d||'').replace(/[۰-۹]/g, c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/); return m ? +m[1]*10000 + +m[2]*100 + +m[3] : 0; };
const sbNorm = s => String(s||'').replace(/[يك]/g, c=>c==='ي'?'ی':'ک').replace(/[\s‌\-_]+/g, '').toLowerCase();
const sbBare = s => sbNorm(String(s||'').replace(/^\s*[BS]\s*-\s*/i, ''));
function sbReadFile(f){
  return new Promise((ok, no)=>{ const r = new FileReader(); r.onload = e=>{ try{
    const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header:1, defval:null});
    const H = (rows[0]||[]).map(h=>String(h||'').trim());
    ok(rows.slice(1).filter(r=>r.some(v=>v!==null && v!=='')).map(r=>Object.fromEntries(H.map((h, i)=>[h, r[i]])))); }catch(x){ no(x); } };
    r.onerror = ()=>no(new Error('فایل خوانده نشد')); r.readAsArrayBuffer(f); });
}
async function sbPickFiles(input){
  if(typeof XLSX==='undefined'){ alert('کتابخانهٔ اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const out = { vouchers:[], sales:[], purchases:[], opening:[], names:[] };
  try{
    for(const f of input.files){
      const rows = await sbReadFile(f); if(!rows.length) continue;
      const h = rows[0];
      if('article_content' in h){
        const by = {};
        rows.forEach(r=>{ const no = +r.number; (by[no] = by[no] || { no, date:sbKey(r.date), lines:[] }).lines.push({ code:String(r.given_code||''), detail:String(r.fin4_code||''), name:r.article_content||'', debit:Math.round(+r.debtor||0), credit:Math.round(+r.creditor||0) }); });
        out.vouchers = Object.values(by); out.names.push(f.name);
      } else if('product_name' in h && 'fee' in h){
        const by = {};
        rows.forEach(r=>{ const no = +r.number; (by[no] = by[no] || { no, date:sbKey(r.date), party:String(r.customer_name||'').trim(), lines:[] }).lines.push({ name:String(r.product_name||'').trim(), qty:+r.count||0, fee:Math.round(+r.fee||0), discount:Math.round(+r.discount||0), tax:Math.round(+r.tax||0) }); });
        (String(h.type)==='purchase' ? out.purchases = Object.values(by) : out.sales = Object.values(by)); out.names.push(f.name);
      } else if('warehouseId' in h || ('cost' in h && 'count' in h)){
        out.opening = rows.filter(r=>r.type==='product' && r.name).map(r=>({ name:String(r.name).trim(), code:r.code, qty:+r.count||0, cost:Math.round((+r.cost||0)/10) }));
        out.names.push(f.name);
      }
    }
  }catch(e){ alert('خطا در خواندن فایل‌ها: ' + (e.message||e)); return; }
  SB.files = out; SB.check = null; SB.stock = null; SB.result = null; SB.pick = {};
  await sbRunCheck();
}
async function sbRunCheck(){
  const F = SB.files; if(!F) return;
  SB.busy = 'check'; render();
  try{
    SB.check = await api('sarabi_check', {method:'POST', body:{ vouchers:F.vouchers, sales:F.sales, purchases:F.purchases }});
    (SB.check.fixes||[]).forEach(f=>{ if(!(f.id in SB.pick)) SB.pick[f.id] = SB_DECIDED(f.id); });
  }catch(e){ SB.check = { error:e.message }; }
  try{ if(F.opening.length) SB.stock = await sbStockPlan(F.opening); }catch(e){ SB.stock = { error:e.message }; }
  SB.busy = ''; render();
}
/* موجودی پایان ۱۴۰۴ هر کالا (و هر انبار) با همان موتوری که گزارش‌های موجودی نرم‌افزار حساب می‌کنند */
async function sbStockPlan(opening){
  await Promise.all([loadProducts(), loadSales(), loadInvData(), typeof loadWarehouses==='function' ? loadWarehouses() : null]);
  INV_MEMO = null; const m = invCompute();
  const stockP = PRODUCTS.filter(p=>p.isStock!==false);
  const byN = {}, byB = {};
  stockP.forEach(p=>{ (byN[sbNorm(p.name)] = byN[sbNorm(p.name)] || []).push(p); (byB[sbBare(p.name)] = byB[sbBare(p.name)] || []).push(p); });
  const target = {}, unmatched = [], ambiguous = [], newRows = [];
  opening.forEach(o=>{
    let c = byN[sbNorm(o.name)] || byB[sbBare(o.name)] || [];
    if(c.length>1){ ambiguous.push(o.name); c = [c[0]]; }
    if(!c.length){ if(o.qty){ unmatched.push(`${o.name} (${fmtNum(o.qty)})`); newRows.push({ name:o.name, qty:o.qty, cost:o.cost }); } return; }
    const t = target[c[0].id] || (target[c[0].id] = { qty:0, cost:o.cost, names:[] });
    t.qty += o.qty; if(o.cost) t.cost = o.cost; t.names.push(o.name);
  });
  const defWh = typeof whMain==='function' ? whMain() : ((WAREHOUSES[0]||{}).id || null);
  const rows = [];
  stockP.forEach(p=>{
    const s = m.st[p.id]; let q = 0, unit = 0; const wh = {};
    /* موجودی اول ۱۴۰۵ = پایان ۱۴۰۴ به‌علاوهٔ ردیف‌های «موجودی اول دوره» همان روز اول (بعد از اعمال همین ابزار) */
    if(s) s.rows.forEach(e=>{ if(e.key < 14050101 || (e.key===14050101 && e.type==='opening')){ q = e.balance; unit = e.unit; wh[e.wh] = e.whBalance; } });
    const t = target[p.id] || { qty:0, cost:unit, names:[] };
    let now = 0; if(s && s.rows.length) now = s.rows[s.rows.length-1].balance;
    const qDiff = Math.abs(q - t.qty) > 1e-9, cDiff = (t.qty > 0 || q > 0) && t.cost > 0 && Math.abs(unit - t.cost) > 1;
    if(!qDiff && !cDiff) return;
    const close = Object.entries(wh).filter(([, v])=>Math.abs(v) > 1e-9).map(([w, v])=>({ wh: w==='null' || w==='undefined' ? null : +w || null, qty:v }));
    const bigWh = close.slice().sort((a, b)=>b.qty - a.qty)[0];
    rows.push({ productId:p.id, name:p.name, fromQty:q, fromCost:Math.round(unit), toQty:t.qty, toCost:Math.round(t.cost||0), inFile:!!target[p.id], nowQty:now, afterQty:now - q + t.qty, qDiff, cDiff,
      close, closeCost:Math.round(unit), openQty:t.qty, openCost:Math.round(t.cost||0), wh:(bigWh && bigWh.wh) || defWh });
  });
  const val = (L, qk, ck) => L.reduce((a, r)=>a + r[qk]*r[ck], 0);
  return { rows, unmatched, newRows, ambiguous, matched:Object.keys(target).length, fileItems:opening.length,
    negAfter:rows.filter(r=>r.qDiff && r.afterQty < 0 && r.nowQty >= 0),
    qtyDiff:rows.filter(r=>Math.abs(r.fromQty - r.toQty) > 1e-9).length, costOnly:rows.filter(r=>Math.abs(r.fromQty - r.toQty) <= 1e-9).length,
    fileValue:opening.reduce((a, o)=>a + o.qty*o.cost, 0) };
}
/* ردیف‌های موجودی بر اساس دو گزینه: «تعداد اول دوره» (پیش‌فرض خاموش) و «بهای واحد اول دوره» (پیش‌فرض روشن).
   فقط بها: همان تعداد پایان ۱۴۰۴ بسته و با بهای فایل دوباره باز می‌شود (تعداد و موجودی فعلی عوض نمی‌شود). */
function sbStockRows(){
  const S = SB.stock; if(!S || S.error) return [];
  return S.rows.map(r=>{
    if(SB.qtyOn && r.qDiff) return { ...r, openQty:r.toQty, openCost: SB.costOn && r.toCost ? r.toCost : r.fromCost };
    if(SB.costOn && r.cDiff && r.fromQty > 0 && r.toCost > 0) return { ...r, openQty:r.fromQty, openCost:r.toCost };
    if(SB.qtyOn && r.cDiff && SB.costOn && r.toQty > 0) return { ...r, openQty:r.toQty, openCost:r.toCost };
    return null;
  }).filter(Boolean);
}
async function sbApply(){
  const C = SB.check; if(!C || C.error) return;
  const fixes = (C.fixes||[]).filter(f=>SB.pick[f.id]).map(f=>f.id);
  const stock = SB.stock && !SB.stock.error ? sbStockRows() : [];
  const defWh = typeof whMain==='function' ? whMain() : null;
  const newProducts = SB.newOn && SB.stock && !SB.stock.error ? (SB.stock.newRows||[]).map(r=>({ ...r, wh:defWh })) : [];
  if(!fixes.length && !stock.length && !newProducts.length){ alert('اصلاحی انتخاب نشده است'); return; }
  if(!await dkConfirm(`اول بکاپ کامل گرفته می‌شود، بعد ${fmtNum(fixes.length)} اصلاح سند${stock.length ? ` و موجودی اول دورهٔ ${fmtNum(stock.length)} کالا` : ''} ثبت می‌شود. ادامه؟`)) return;
  SB.busy = 'apply'; render();
  try{
    const F = SB.files;
    SB.result = await api('sarabi_apply', {method:'POST', body:{ vouchers:F.vouchers, sales:F.sales, purchases:F.purchases, fixes, stock, newProducts, applyStock: stock.length > 0 || newProducts.length > 0 }});
    INV_MEMO = null; if(typeof RPT_MEMO!=='undefined') RPT_MEMO = null;
    await Promise.all([loadInvData(), typeof loadFinData==='function' ? loadFinData() : null]);
    await sbRunCheck();
  }catch(e){ SB.result = { error:e.message }; }
  SB.busy = ''; render();
}
function sbList(title, L, color){
  if(!L || !L.length) return '';
  return `<details class="sb-det" ${L.length <= 6 ? 'open' : ''}><summary style="${color ? `color:${color};` : ''}font-weight:700">${title} (${fmtNum(L.length)})</summary>${L.map(x=>`<div class="num">• ${faDigits(mkEsc(x))}</div>`).join('')}</details>`;
}
function sarabiHtml(){
  const C = SB.check, S = SB.stock, busy = SB.busy;
  const head = `<div class="settings-h" style="margin-bottom:6px">تطبیق اسناد ۱۴۰۵ با فایل‌های مدیر مالی</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:10px">چهار فایل اکسل (اسناد ورودی، بارگذاری فروش، بارگذاری خرید، کالا و خدمات اول دوره) را با هم انتخاب کنید. هر سند با سند همان شماره در DENTIK، ردیف به ردیف، و هر فاکتور با فاکتور همان شماره تطبیق داده می‌شود. چیزی ذخیره نمی‌شود تا «اعمال اصلاحات» را بزنید.</div>
    <label class="btn secondary" style="display:inline-flex;cursor:pointer;margin-bottom:10px">${busy==='check' ? 'در حال تطبیق…' : SB.files ? 'انتخاب دوبارهٔ فایل‌ها' : 'انتخاب فایل‌های اکسل'}<input type="file" id="sb-files" multiple accept=".xlsx,.xls" style="display:none" onchange="sbPickFiles(this)"/></label>
    ${SB.files ? `<span class="fin-dim" style="margin-inline-start:8px;font-size:12px">${SB.files.names.map(mkEsc).join('، ')}</span>` : ''}`;
  if(!C) return head + '<div style="height:22px"></div>';
  if(C.error) return head + `<div style="color:var(--red);font-size:12.5px">${mkEsc(C.error)}</div><div style="height:22px"></div>`;
  const V = C.vouchers, Sa = C.sales, Pu = C.purchases;
  const rng = V.range && V.range[1] ? `${faDigits(String(V.range[0]).replace(/(\d{4})(\d\d)(\d\d)/, '$1/$2/$3'))} تا ${faDigits(String(V.range[1]).replace(/(\d{4})(\d\d)(\d\d)/, '$1/$2/$3'))}` : '';
  const fixes = C.fixes || [];
  const st = !S ? '' : S.error ? `<div style="color:var(--red)">${mkEsc(S.error)}</div>` : `
    <div style="margin-top:10px;font-weight:800">موجودی اول دورهٔ ۱۴۰۵</div>
    <div>${fmtNum(S.fileItems)} کالای فایل، ${fmtNum(S.matched)} با کالای DENTIK پیدا شد. ${S.rows.length ? `${fmtNum(S.qtyDiff)} کالا تعدادش با موجودی پایان ۱۴۰۴ در DENTIK فرق دارد و ${fmtMoney(S.costOnly)} کالا فقط بهای واحدش.` : 'همه با DENTIK یکی است.'}
      ارزش موجودی فایل: <span class="num">${fmtMoney(S.fileValue)}</span> تومان.</div>
    ${sbList('کالاهای فایل که در DENTIK پیدا نشد', S.unmatched, 'var(--red)')}${S.newRows && S.newRows.length ? `<label class="fin-check" style="margin:2px 0"><input type="checkbox" ${SB.newOn?'checked':''} onchange="SB.newOn=this.checked;render()"/> این ${fmtNum(S.newRows.length)} کالا به‌عنوان کالای انباری تازه ساخته و موجودی اول دوره‌اش ثبت شود</label>` : ''}${sbList('نام‌های دوپهلو (با اولی جفت شد)', S.ambiguous, 'var(--amber, #b7791f)')}
    ${S.rows.length ? `<details class="sb-det"><summary style="font-weight:700">جزئیات کالاها (${fmtNum(S.rows.length)})</summary><div class="pm-wrap"><table class="pm-table" style="margin:6px 0"><thead><tr><th class="pm-name">کالا</th><th>DENTIK پایان ۱۴۰۴</th><th>بهای واحد</th><th>فایل اول ۱۴۰۵</th><th>بهای واحد</th><th>موجودی فعلی</th><th>با تعداد فایل</th></tr></thead><tbody>
      ${S.rows.map(r=>`<tr><td class="pm-name">${mkEsc(r.name)}${r.inFile ? '' : ' <span class="fin-dim">(در فایل نیست ← صفر)</span>'}</td><td class="pm-c num" style="${Math.abs(r.fromQty-r.toQty)>1e-9?'color:var(--red);font-weight:700':''}">${fmtNum(r.fromQty)}</td><td class="pm-c num">${fmtMoney(r.fromCost)}</td><td class="pm-c num">${fmtNum(r.toQty)}</td><td class="pm-c num">${fmtMoney(r.toCost)}</td><td class="pm-c num">${fmtNum(r.nowQty)}</td><td class="pm-c num" style="${r.afterQty<0?'color:var(--red);font-weight:700':''}">${fmtNum(r.afterQty)}</td></tr>`).join('')}</tbody></table></div></details>` : ''}
    ${C.stock_done ? `<div style="color:var(--green)">${fmtNum(C.stock_done)} ردیف موجودی اول دورهٔ ۱۴۰۵ قبلاً با همین ابزار ثبت شده؛ اعداد بالا اختلاف باقی‌مانده است.</div>` : ''}${S.rows.length ? (`<label class="fin-check" style="margin:6px 0 2px"><input type="checkbox" ${SB.costOn?'checked':''} onchange="SB.costOn=this.checked;render()"/> بهای واحد اول دورهٔ ۱۴۰۵ از فایل مدیر مالی (${fmtNum(S.rows.filter(r=>r.cDiff && r.fromQty>0).length)} کالا؛ تعداد و موجودی فعلی عوض نمی‌شود)</label>
      <label class="fin-check" style="margin:2px 0 6px"><input type="checkbox" ${SB.qtyOn?'checked':''} onchange="SB.qtyOn=this.checked;render()"/> تعداد اول دورهٔ ۱۴۰۵ هم از فایل مدیر مالی (${fmtNum(S.qtyDiff)} کالا؛ موجودی فعلی همین کالاها به همان اندازه تغییر می‌کند)</label>
      ${S.negAfter.length ? `<div style="color:var(--red)">با تعداد فایل، موجودی فعلی ${fmtNum(S.negAfter.length)} کالا منفی می‌شود (در خود فایل‌های مدیر مالی هم «اول دوره + خرید − فروش» این کالاها منفی است): ${S.negAfter.map(r=>`${mkEsc(r.name)} (${fmtNum(r.afterQty)})`).join('، ')}</div>` : ''}
      <div class="fin-dim">ثبت به‌صورت ردیف «بستن موجودی» در ۱۴۰۴/۱۲/۲۹ و «موجودی اول دوره» در ۱۴۰۵/۰۱/۰۱ است؛ خرید و فروش‌ها دست نمی‌خورند و با حذف همین ردیف‌ها برمی‌گردد.</div>`) : ''}`;
  const res = !SB.result ? '' : SB.result.error ? `<div style="color:var(--red)">${mkEsc(SB.result.error)}</div>`
    : `<div style="color:var(--green);font-weight:700">ثبت شد — ${fmtNum(SB.result.date)} تاریخ، ${fmtNum(SB.result.x1000)} مبلغ، ${fmtNum(SB.result.stock_rows)} ردیف موجودی${SB.result.split ? `، ${fmtNum(SB.result.split)} فاکتور جداشده` : ''}${SB.result.new_products ? `، ${fmtNum(SB.result.new_products)} کالای تازه` : ''}${SB.result.backup ? ` — بکاپ قبل از اصلاح: ${mkEsc(SB.result.backup)}` : ''}</div>`;
  return head + `<div style="font-size:12.5px;line-height:2">
    ${res}
    <div style="font-weight:800">اسناد (${rng})</div>
    <div>${fmtNum(V.file)} سند در فایل: <b style="color:var(--green)">${fmtNum(V.same)} سند ردیف به ردیف با DENTIK یکی است</b>${V.zero_lines_only ? ` (${fmtNum(V.zero_lines_only)} سند فقط ردیف صفر اضافه در DENTIK دارد که اثری ندارد)` : ''}.</div>
    ${sbList('تاریخ متفاوت', V.date, 'var(--amber, #b7791f)')}${sbList('مبلغ متفاوت', V.amount, 'var(--red)')}${sbList('در DENTIK نیست', V.missing, 'var(--red)')}${sbList('در DENTIK هست ولی در فایل نیست', V.not_in_file)}
    <div style="font-weight:800;margin-top:8px">فاکتورهای فروش</div>
    <div>${fmtNum(Sa.file)} فاکتور در فایل: <b style="color:var(--green)">${fmtNum(Sa.same)} یکی</b>.</div>${sbList('مغایرت', Sa.diff, 'var(--red)')}${sbList('در DENTIK نیست', Sa.missing, 'var(--red)')}${sbList('در DENTIK هست ولی در فایل نیست', Sa.not_in_file)}
    <div style="font-weight:800;margin-top:8px">فاکتورهای خرید</div>
    <div>${fmtNum(Pu.file)} فاکتور در فایل: <b style="color:var(--green)">${fmtNum(Pu.same)} یکی</b>.</div>${sbList('مغایرت', Pu.diff, 'var(--red)')}${sbList('در DENTIK نیست', Pu.missing, 'var(--red)')}${sbList('در DENTIK هست ولی در فایل نیست', Pu.not_in_file)}
    ${st}
    ${fixes.length ? `<div style="font-weight:800;margin-top:10px">اصلاح‌های پیشنهادی</div>${fixes.map(f=>`<label class="fin-check" style="margin:2px 0"><input type="checkbox" ${SB.pick[f.id]?'checked':''} onchange="SB.pick['${f.id}']=this.checked"/> ${mkEsc(f.label)}</label>`).join('')}` : ''}
    <div class="fin-dim" style="margin-top:6px">فقط اختلاف‌هایی که درستی‌شان از خود اسناد معلوم است پیشنهاد می‌شوند؛ بقیه (مثلاً جایی که فایل فروش با سند خود مدیر مالی نمی‌خواند) فقط گزارش می‌شوند.</div>
    <div class="fin-dim">تیک‌های پیش‌فرض همان تصمیم‌های فایل «تغییرات مالی» است.</div>
    <button class="btn" style="margin-top:10px" ${busy || (!fixes.length && !sbStockRows().length) ? 'disabled style="opacity:.45;cursor:default;margin-top:10px"' : ''} onclick="sbApply()">${busy==='apply' ? 'در حال ثبت…' : 'بکاپ و اعمال اصلاحات'}</button>
    </div><div style="height:22px"></div>`;
}
