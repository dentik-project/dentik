/* ======================= سریال کالا (0026) =======================
   کالای «سریال‌دار»: هنگام ورود به انبار (خرید، موجودی اول دوره، حوالهٔ ورود) هر عدد یک سریال می‌گیرد — سریال خود کالا یا ساخت خودکار؛
   هنگام فروش (یا حوالهٔ خروج، برگشت از خرید) از سریال‌های موجود انتخاب می‌شود. هر ورود و خروج با سندش در گردش سریال می‌ماند. */
let SER = { loaded:false, loading:false, list:[], byKey:{}, moves:[] };
async function loadSerials(){
  try{
    const d = await api('serials_list');
    const moves = (d.moves||[]).map(m=>({ serialId:+m.serial_id, dir:m.dir, ref:m.ref, key:+m.date_key||0, partyId:+m.party_id||0 }));
    const by = {}; moves.forEach(m=>{ (by[m.serialId] = by[m.serialId] || []).push(m); });
    SER.list = (d.serials||[]).map(s=>({ id:+s.id, productId:+s.product_id, serial:s.serial, status:s.status, whId:+s.warehouse_id||0, note:s.note||'', location:s.location||'', moves: by[+s.id] || [] }));
    SER.byKey = {}; SER.list.forEach(s=>{ SER.byKey[`${s.productId}|${s.serial}`] = s; });
    SER.moves = moves;
  }catch(e){ SER.list = []; }
  SER.loaded = true; SER.loading = false;
}
function serialsEnsure(){ if(!SER.loaded && !SER.loading){ SER.loading = true; loadSerials().then(render); } return SER; }
const isSerialProduct = pid => { const p = PRODUCTS.find(x=>String(x.id)===String(pid)); return !!(p && p.isSerial); };
const serEsc = x => String(x||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
const serialSplit = v => [...new Set(String(v||'').split(/[\n,،;]+/).map(s=>toLatinDigits(s.trim())).filter(Boolean))];
/* سریال‌های یک سند برای یک کالا (برای باز کردن دوبارهٔ سند) */
function serialsOfRef(ref, pid){ return SER.list.filter(s=>s.productId===+pid && s.moves.some(m=>m.ref===ref)).map(s=>s.serial); }
/* سریال‌های موجود یک کالا (به‌اضافهٔ آن‌هایی که همین سند خارجشان کرده) */
function serialsInStock(pid, ref){ return SER.list.filter(s=>s.productId===+pid && (s.status==='in' || (ref && s.moves.some(m=>m.ref===ref)))).map(s=>s.serial); }
/* برچسب و باز کردن سند یک گردش */
function serialRefInfo(ref){
  const [t, id] = String(ref).split(':');
  if(t==='s' || t==='sr'){ const s = saleById(id); return { label: `${t==='sr' ? 'برگشت از فروش' : 'فروش'} ${s ? faDigits(saleNo(s)) : ''}`, open:`openSaleDetailModal(${+id})` }; }
  if(t==='p' || t==='pr'){ const p = invPurchase(+id); return { label: `${t==='pr' ? 'برگشت از خرید' : 'خرید'} ${p ? faDigits(p.docNo) : ''}`, open:`openInvPurchase(${+id})` }; }
  if(t==='m'){ const [y, n] = id.split('-'); const d = invDocs().find(x=>x.key===`${parseFa(y)}-${parseFa(n)}`); return { label: `${d ? INV_KINDS[d.kind] : 'حواله'} ${faDigits(n)}`, open: d ? `openInvMove('${d.key}')` : '' }; }
  if(t==='si') return { label:'', open:'' };
  return { label:ref, open:'' };
}
const serKeyDate = k => k ? faDigits(`${Math.floor(k/10000)}/${Math.floor(k/100)%100}/${k%100}`) : '';
const serParty = id => { const c = id ? custById(+id) : null; return c ? personLabel(c) : ''; };

/* کادر سریال زیر ردیف (خرید، حواله، برگشت از خرید): mode = in (ورود: تایپ یا ساخت خودکار) | out (خروج: از موجودها) */
function serialBoxHtml(pfx, i, r, mode, colspan, ro, ref){
  serialsEnsure();
  const list = Array.isArray(r.serials) ? r.serials : serialSplit(r.serials), need = Math.round(Math.abs(+r.qty||0));
  const okCount = list.length===need;
  const stock = mode==='out' ? serialsInStock(r.productId, ref).filter(s=>!list.includes(s)) : [];
  return `<tr class="ser-row"><td></td><td colspan="${colspan}"><div class="ser-box">
    <div class="ser-h"><b>سریال‌ها</b><span class="num ${okCount?'ser-ok':'ser-bad'}" id="${pfx}-${i}-sercount">${fmtNum(list.length)} از ${fmtNum(need)}</span>
      ${ro ? '' : mode==='in' ? `<button type="button" class="btn secondary small" onclick="serialAutoFill('${pfx}', ${i}, '${r.productId}')">ساخت خودکار سریال‌های خالی</button>`
        : `<span class="de-hint" style="margin:0">موجود: ${stock.length ? stock.slice(0, 12).map(s=>`<a class="ser-pick" onclick="serialPick('${pfx}', ${i}, '${serEsc(s)}')">${serEsc(s)}</a>`).join(' ') + (stock.length>12 ? ' …' : '') : 'سریالی در انبار نیست'}</span>`}</div>
    <textarea id="${pfx}-${i}-serials" class="ser-ta num" data-no-value-restore ${ro?'disabled':''} placeholder="هر سریال در یک خط (یا با ویرگول)؛ با بارکدخوان هم می‌شود" oninput="serialCount('${pfx}', ${i})">${serEsc(list.join('\n'))}</textarea>
  </div></td></tr>`;
}
/* سریال در خود ردیف (ستون سریال، جای «بهای واحد» در سند انبار و «شرح» در فاکتور خرید): چند سریال با ویرگول؛
   خروج: از سریال‌های موجود همان کالا انتخاب می‌شود (فهرست زیر خانه)، ورود: تایپ، بارکدخوان یا «خودکار» */
function serialCellHtml(pfx, i, r, mode, ro, ref){
  serialsEnsure();
  const list = Array.isArray(r.serials) ? r.serials : serialSplit(r.serials), need = Math.round(Math.abs(+r.qty||0));
  const stock = mode==='out' ? serialsInStock(r.productId, ref).filter(x=>!list.includes(x)) : [];
  const dl = mode==='out' && !ro ? `<datalist id="${pfx}-${i}-serdl">${stock.slice(0, 300).map(x=>`<option value="${serEsc(x)}"></option>`).join('')}</datalist>` : '';
  return `<div class="ser-cell"><input id="${pfx}-${i}-serials" class="inv-in num ser-in" data-no-value-restore ${ro?'disabled':''} ${dl ? `list="${pfx}-${i}-serdl"` : ''} autocomplete="off"
      value="${serEsc(list.join('، '))}" placeholder="${mode==='out' ? (stock.length ? 'انتخاب سریال' : 'سریالی موجود نیست') : 'سریال (چندتا با ویرگول)'}" oninput="serialCount('${pfx}', ${i})"/>${dl}
    <span class="num ser-n ${list.length===need?'ser-ok':'ser-bad'}" id="${pfx}-${i}-sercount" title="سریال وارد‌شده از تعداد">${fmtNum(list.length)}/${fmtNum(need)}</span>
    ${!ro && mode==='in' ? `<button type="button" class="ser-auto" title="ساخت خودکار سریال‌های خالی" onclick="serialAutoFill('${pfx}', ${i}, '${r.productId}')">+</button>` : ''}</div>`;
}
function serialCount(pfx, i){
  const ta = document.getElementById(`${pfx}-${i}-serials`), q = document.getElementById(`${pfx}-${i}-qty`), c = document.getElementById(`${pfx}-${i}-sercount`);
  if(!ta || !c) return; const n = serialSplit(ta.value).length, need = Math.round(Math.abs(parseDec(q ? q.value : '0')||0));
  const inl = c.classList.contains('ser-n');
  c.textContent = inl ? `${fmtNum(n)}/${fmtNum(need)}` : `${fmtNum(n)} از ${fmtNum(need)}`; c.className = `num ${inl ? 'ser-n ' : ''}${n===need ? 'ser-ok' : 'ser-bad'}`;
}
function serialPick(pfx, i, s){ const ta = document.getElementById(`${pfx}-${i}-serials`); if(!ta) return; const l = serialSplit(ta.value); if(!l.includes(s)) l.push(s); ta.value = l.join('\n'); serialCount(pfx, i); }
/* سریال خودکار: کد کالا - سال‌ماه - شمارهٔ پشت‌سرهم (یکتا در کل سریال‌های همان کالا و همین فرم) */
function serialAutoFill(pfx, i, pid){
  const ta = document.getElementById(`${pfx}-${i}-serials`), q = document.getElementById(`${pfx}-${i}-qty`); if(!ta) return;
  const need = Math.round(Math.abs(parseDec(q ? q.value : '0')||0)), cur = serialSplit(ta.value);
  if(cur.length >= need){ serialCount(pfx, i); return; }
  const p = PRODUCTS.find(x=>String(x.id)===String(pid)) || {}, t = getCurrentPersianYMD();
  const base = `${toLatinDigits(p.code||'SN')}-${String(parseFa(t.year)).slice(2)}${String(MONTHS.indexOf(t.month)+1).padStart(2,'0')}`;
  const used = new Set(SER.list.filter(s=>s.productId===+pid).map(s=>s.serial));
  document.querySelectorAll('.ser-ta').forEach(x=>serialSplit(x.value).forEach(s=>used.add(s)));
  let n = 1;
  while(cur.length < need){ const s = `${base}-${String(n).padStart(3,'0')}`; if(!used.has(s)){ cur.push(s); used.add(s); } n++; }
  ta.value = cur.join(ta.tagName==='INPUT' ? '، ' : '\n'); serialCount(pfx, i);
}

/* ---- محصول › سریال‌ها: جست‌وجو و گردش کامل هر سریال ---- */
function pageSerialsTab(){
  serialsEnsure();
  const prod = s => (PRODUCTS.find(p=>+p.id===s.productId)||{}).name || '';
  const first = s => s.moves.find(m=>m.dir==='in'), lastOut = s => [...s.moves].reverse().find(m=>m.dir==='out');
  const cols = [
    { id:'serial', label:'سریال', strong:true, keepDigits:true, asText:true, filter:true, sort:s=>s.serial, text:s=>s.serial, cell:s=>`<span class="num">${serEsc(s.serial)}</span>` },
    { id:'product', label:'کالا', align:'right', keepDigits:true, filter:true, sort:prod, text:prod, cell:s=>serEsc(prod(s)) },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['in','در انبار'],['out','فروخته / خارج']], match:(s,v)=>s.status===v, text:s=>s.status==='in'?'در انبار':'خارج', cell:s=>s.status==='in' ? stPill('در انبار','g') : stPill('فروخته / خارج','n') },
    { id:'note', label:'توضیحات', align:'right', keepDigits:true, filter:true, defaultHidden:false, text:s=>s.note||'', cell:s=>serEsc(s.note)||'—' },
    { id:'loc', label:'محل استقرار', align:'right', keepDigits:true, filter:true, text:s=>s.location||'', cell:s=>serEsc(s.location)||'—' },
    { id:'wh', label:'انبار', filter:true, text:s=>s.status==='in' ? whName(s.whId) : '', cell:s=>s.status==='in' ? (whName(s.whId)||'—') : '—' },
    { id:'in', label:'ورود', sort:s=>(first(s)||{}).key||0, text:s=>{ const m = first(s); return m ? serialRefInfo(m.ref).label : ''; }, cell:s=>{ const m = first(s); return m ? `${serialRefInfo(m.ref).label} <span class="fin-dim num">${serKeyDate(m.key)}</span>` : '<span class="fin-dim">قبل از سیستم</span>'; } },
    { id:'party', label:'تأمین‌کننده', filter:true, text:s=>serParty((first(s)||{}).partyId), cell:s=>serParty((first(s)||{}).partyId)||'—' },
    { id:'out', label:'خروج / فروش', sort:s=>(lastOut(s)||{}).key||0, text:s=>{ const m = lastOut(s); return m ? serialRefInfo(m.ref).label : ''; }, cell:s=>{ const m = lastOut(s); return m ? `${serialRefInfo(m.ref).label} <span class="fin-dim num">${serKeyDate(m.key)}</span>` : '—'; } },
    { id:'cust', label:'مشتری', filter:true, text:s=>serParty((lastOut(s)||{}).partyId), cell:s=>serParty((lastOut(s)||{}).partyId)||'—' },
  ];
  const canImp = perm('serial.import');
  const impTools = canImp ? `<button type="button" class="icon-only-btn" title="دانلود اکسل کالاهای موجود (برای واردکردن سریال)" onclick="serialExportStock()">${ICO.download}</button>
    <input type="file" id="ser-imp" accept=".xlsx,.xls" style="display:none" onchange="serialImportFile(this)"/><button type="button" class="icon-only-btn" title="ورود سریال‌ها از اکسل" onclick="document.getElementById('ser-imp').click()">${ICO.upload}</button>` : '';
  return pageShell({ title:'سریال‌ها', tableKey:'serials', tools:dtSearchBoxHtml('serials', cols) + impTools, body:`
    ${dentikTable('serials', { select:true, cols, list:SER.list.slice().sort((a, b)=>b.id-a.id), emptyText: SER.loaded ? 'هنوز سریالی ثبت نشده — در فرم کالا «سریال‌دار» را بزنید؛ بعد هنگام خرید هر عدد سریال می‌گیرد' : 'در حال دریافت…', rowClick:s=>`openSerial(${s.id})` })}
    <div class="tf-note">با جست‌وجوی سریال، گردش کاملش (ورود، فروش، برگشت) را ببینید. سریالی که پیش از این سیستم در انبار بوده هنگام فروش ساخته می‌شود.</div>` });
}
function openSerial(id){ state.serialView = id; render(); }
async function saveSerial(){
  const s = SER.list.find(x=>x.id===state.serialView); if(!s) return;
  try{ await api('serial_save', { method:'POST', body:{ id:s.id, location:(document.getElementById('ser-loc')||{}).value||'', note:(document.getElementById('ser-note')||{}).value||'' } });
    await loadSerials(); showToast('ذخیره شد'); return true; }catch(e){ alert(e.message||'خطا در ذخیره'); }
}
function closeSerial(){ state.serialView = null; render(); }
function serialViewHtml(){
  const s = state.serialView ? SER.list.find(x=>x.id===state.serialView) : null; if(!s) return '';
  const p = PRODUCTS.find(x=>+x.id===s.productId) || {};
  const rows = s.moves.map(m=>{ const r = serialRefInfo(m.ref);
    return `<tr><td class="num">${serKeyDate(m.key)}</td><td>${m.dir==='in' ? stPill('ورود','g') : stPill('خروج','n')}</td><td>${r.open ? `<a class="cust-link" onclick="stdFormClose('closeSerial').then(()=>${r.open})">${r.label}</a>` : r.label}</td><td>${serParty(m.partyId)||'—'}</td></tr>`; }).join('');
  return stdFormHtml({ entity:'سریال', isEdit:true, name:s.serial, width:560, readOnly:!perm('serial.edit'), onSave:perm('serial.edit') ? 'saveSerial()' : null, noPrint:true, onClose:'closeSerial', body:`
    <div class="tf-static" style="margin-bottom:10px"><b>${serEsc(p.name||'')}</b> · ${s.status==='in' ? `در انبار ${whName(s.whId)||''}` : 'فروخته / خارج شده'}</div>
    ${perm('serial.edit') ? `<div class="field"><label>محل استقرار</label><input id="ser-loc" value="${serEsc(s.location)}" placeholder="مثلاً: مطب دکتر … — اتاق ۲"/></div><div class="field"><label>توضیحات</label><input id="ser-note" value="${serEsc(s.note)}"/></div>` : `${s.location ? `<div class="tf-static" style="margin-bottom:10px">محل استقرار: ${serEsc(s.location)}</div>` : ''}${s.note ? `<div class="tf-static" style="margin-bottom:10px">${serEsc(s.note)}</div>` : ''}`}
    <table class="fin-jr"><thead><tr><th>تاریخ</th><th>گردش</th><th>سند</th><th>طرف حساب</th></tr></thead><tbody>${rows || '<tr><td colspan="4" class="fin-dim">گردشی نیست</td></tr>'}</tbody></table>` });
}

/* ---- سریال کالاهای موجود با اکسل: خروجی = برای هر واحدِ موجودِ بی‌سریال یک ردیف (کالا، کد، انبار) با ستون خالی «سریال» ---- */
const SER_XL_HEAD = ['شناسه کالا', 'کد کالا', 'نام کالا', 'شناسه انبار', 'انبار', 'سریال', 'وضعیت'];
/* خروجی: هر کالا با سریال‌های ثبت‌شده‌اش (یک ردیف برای هر سریال) + برای هر واحد موجودِ بی‌سریال یک ردیف با سریال خالی؛
   وارد کردن همین فایل سریال‌های تکراری را رد می‌کند، پس فایل پرشده را می‌شود دوباره وارد کرد. */
async function serialExportStock(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  invEnsure(); serialsEnsure();
  if(!INV.loaded){ await loadInvData(); }
  if(!SER.loaded){ await loadSerials(); }
  const whs = WAREHOUSES.length ? WAREHOUSES : [{ id:whMain(), name:'انبار اصلی' }], rows = [];
  const prodById = new Map(PRODUCTS.map(p=>[+p.id, p])), whById = new Map(whs.map(w=>[+w.id, w])), serBy = new Map();
  SER.list.forEach(s=>{ (serBy.get(s.productId) || serBy.set(s.productId, []).get(s.productId)).push(s); });
  const seen = new Set();
  const stockProds = invStockProducts();
  stockProds.forEach(p=>{ seen.add(+p.id);
    const mine = serBy.get(+p.id) || [];
    mine.forEach(s=>{ const w = whById.get(s.whId); rows.push([p.id, toLatinDigits(p.code||''), p.name, s.whId||'', w ? w.name : '', String(s.serial), s.status==='in' ? 'در انبار' : 'فروخته / خارج']); });
    whs.forEach(w=>{
      const q = Math.floor(invWhQty(p.id, w.id) || 0); if(q <= 0) return;
      const have = mine.filter(s=>s.status==='in' && (!s.whId || +s.whId===+w.id)).length;
      for(let n = have; n < q; n++) rows.push([p.id, toLatinDigits(p.code||''), p.name, w.id, w.name, '', 'بی‌سریال']);
    });
  });
  /* کالایی که سریال دارد ولی در فهرست کالاهای انباری نیامده */
  serBy.forEach((mine, pid)=>{ if(seen.has(pid)) return; const p = prodById.get(pid) || {};
    mine.forEach(s=>{ const w = whById.get(s.whId); rows.push([pid, toLatinDigits(p.code||''), p.name||'', s.whId||'', w ? w.name : '', String(s.serial), s.status==='in' ? 'در انبار' : 'فروخته / خارج']); }); });
  if(!rows.length){ showToast('کالایی با سریال یا موجودی نیست'); return; }
  const ws = XLSX.utils.aoa_to_sheet([SER_XL_HEAD, ...rows]);
  rows.forEach((r, i)=>{ const c = ws['F' + (i + 2)]; if(c && r[5]!==''){ c.t = 's'; c.v = String(r[5]); } });   /* سریال همیشه متن (صفر اول و عدد بلند حفظ شود) */
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'سریال');
  wb.Workbook = { Views:[{ RTL:true }] }; XLSX.writeFile(wb, 'dentik-serials.xlsx');
  showToast(`${fmtNum(rows.length)} ردیف؛ ردیف‌های بی‌سریال را پر کنید و همین‌جا وارد کنید`);
}
async function serialImportFile(input){
  const f = input.files && input.files[0]; if(!f) return;
  const rd = new FileReader();
  rd.onload = async e=>{
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'}), aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], {header:1, defval:''});
      const h = (aoa[0]||[]).map(x=>String(x).trim()), ci = n => h.indexOf(n);
      if(ci('سریال')<0 || (ci('شناسه کالا')<0 && ci('نام کالا')<0)){ alert('ستون‌های «شناسه کالا» (یا «نام کالا») و «سریال» در فایل نیست؛ اول «دانلود اکسل کالاهای موجود» را بگیرید.'); return; }
      const byName = {}; PRODUCTS.forEach(p=>{ byName[srchNorm(p.name)] = p.id; });
      const rows = aoa.slice(1).map(r=>{ const pid = +r[ci('شناسه کالا')] || byName[srchNorm(r[ci('نام کالا')])] || 0;
        return serialSplit(r[ci('سریال')]).map(serial=>({ productId:pid, whId: ci('شناسه انبار')>=0 ? +r[ci('شناسه انبار')]||0 : 0, serial })); }).flat().filter(r=>r.productId && r.serial);
      if(!rows.length){ alert('هیچ ردیفی سریال ندارد.'); return; }
      if(!await dkConfirm(`${fmtNum(rows.length)} سریال برای کالاهای موجود ثبت شود؟`)) return;
      const r = await api('serials_import', {method:'POST', body:{ rows }});
      await Promise.all([loadSerials(), loadProducts ? loadProducts() : null]);
      alert(`${fmtNum(r.added)} سریال ثبت شد${r.skipped && r.skipped.length ? `؛ ${fmtNum(r.skipped.length)} رد شد:\n${r.skipped.slice(0, 20).join('\n')}` : ''}`); render();
    }catch(x){ alert(x.message || 'خطا در خواندن فایل'); }
    finally{ input.value = ''; }
  };
  rd.readAsArrayBuffer(f);
}
