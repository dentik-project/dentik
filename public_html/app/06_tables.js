/* ======================= PAGE: ACTIVITIES (تعریف/گزارش/تقویم) ======================= */
function activityOwnerLabel(a){
  const u = userById(a.ownerRoleId);
  return u ? u.fullName : ((roleById(a.ownerRoleId)||{}).name||'');
}
function activityScheduleLabel(a){
  if(!a.scheduleType) return '—';
  const timeSuffix = a.timeFrom ? ` (${faDigits(a.timeFrom)}${a.timeTo? '–'+faDigits(a.timeTo) : ''})` : '';
  if(a.scheduleType==='until') return 'تا ' + fmtDate(a.schDay,a.schMonth,a.schYear) + timeSuffix;
  if(a.scheduleType==='from') return 'از ' + fmtDate(a.schDay,a.schMonth,a.schYear) + timeSuffix;
  if(a.scheduleType==='on') return 'در ' + fmtDate(a.schDay,a.schMonth,a.schYear) + timeSuffix;
  if(a.scheduleType==='daily') return 'روزانه' + timeSuffix;
  if(a.scheduleType==='weekly') return 'هر ' + a.weekday + timeSuffix;
  if(a.scheduleType==='monthly') return 'روز ' + faDigits(a.monthDay) + ' هر ماه' + timeSuffix;
  if(a.scheduleType==='yearly') return faDigits(a.monthDay) + ' ' + a.schMonth + ' هرسال' + timeSuffix;
  if(a.scheduleType==='processStart') return a.processStartCondition || 'شروع فرایند';
  return '—';
}
function toggleActRowExpand(id){ state.actExpandedId = state.actExpandedId===id ? null : id; render(); }
function changeActFilter(col, value){ state.actFilters[col] = value; render(); }

/* ======================= SHARED DATA-TABLE UTILITY (pagination + sort) ======================= */
/* ======================================================================
   جدول واحد دنتیک — dentikTable(key, opts)
   ظاهر همه‌جا از tables.css می‌آید. هر ستون: {id, label, align:'right'|'center', width, sort:row=>مقدار,
   filter:true, text:row=>متن (برای فیلتر)، cell:row=>html, ellipsis, strong, total:list=>html}
   opts: {cols, list, rowClick:row=>'js', rowActions:row=>'<td>..', emptyText, totals:true}
   کاربر می‌تواند ستون‌ها را روشن/خاموش و با کشیدن جابه‌جا کند (ذخیره در مرورگر هر کاربر).
   ====================================================================== */
const DT_COLS = {};
const DT_FILTERED_LISTS = {};
/* نسخهٔ ترتیب پیش‌فرض ستون‌ها: با تغییر ترتیب پیش‌فرض یک جدول، نسخه‌اش بالا می‌رود تا ترتیب ذخیره‌شدهٔ قبلی کاربران کنار گذاشته شود */
const DT_PREFS_VER = { activities:2, sales:3, persons:2, products:3, productCategories:2, invPurchases:2, returns:2 };
const dtPrefsVer = key => DT_PREFS_VER[key] || DT_PREFS_VER[String(key).split('_')[0]] || 0;
const dtPrefsKey = key => 'dentik.cols.'+key+(dtPrefsVer(key)? '.v'+dtPrefsVer(key) : '');
/* ستون‌هایی که در اولین نمایش هر جدول پنهان‌اند (از منوی ستون‌ها قابل نمایش؛ کلید با پیشوند: persons_* همهٔ جدول‌های شخص) */
const DT_DEFAULT_HIDDEN = {
  sales:['productReason','whyUsReason','survey','type','names'], products:['type','whs'], invPurchases:['ref','unit','names'], returns:['items'], persons:['nationalId','occupation','birth','note','acq','type'],
  mkAds:['imp','clicks','ctr','cpc','cpm'], mkLeads:['phone','kind'], finTxns:['unit'],
};
const dtDefaultHidden = key => DT_DEFAULT_HIDDEN[key] || DT_DEFAULT_HIDDEN[String(key).split('_')[0]] || [];
function dtPrefs(key, cols){
  let p = null; try{ p = JSON.parse(localStorage.getItem(dtPrefsKey(key))||'null'); }catch(e){}
  const fresh = !p;
  p = p || {};
  const ids = cols.map(c=>c.id);
  const order = (p.order||[]).filter(id=>ids.includes(id));
  ids.forEach(id=>{ if(!order.includes(id)) order.push(id); });
  /* ستون‌های defaultHidden تا وقتی کاربر خودش روشنشان نکند پنهان‌اند */
  const known = new Set(p.order||[]);
  /* ستون تازه‌ای که defaultHidden است برای کاربری که قبلاً ستون‌ها را چیده هم پنهان می‌آید */
  const hidden = fresh ? cols.filter(c=>c.defaultHidden || dtDefaultHidden(key).includes(c.id)).map(c=>c.id) : (p.hidden||[]).filter(id=>ids.includes(id)).concat(cols.filter(c=>c.defaultHidden && !known.has(c.id)).map(c=>c.id));
  return { order, hidden };
}
function dtSavePrefs(key, p){ try{ localStorage.setItem(dtPrefsKey(key), JSON.stringify(p)); }catch(e){} }
function dtToggleMenu(key){ state.dtMoreMenu = null; state.dtFilterMenu = null; state.dtColMenu = state.dtColMenu===key ? null : key; render(); }
function dtToggleMore(key){ state.dtColMenu = null; state.dtFilterMenu = null; state.dtMoreMenu = state.dtMoreMenu===key ? null : key; render(); }
/* خروجی Excel همان ردیف‌ها و ستون‌هایی که کاربر الان می‌بیند (بعد از جست‌وجو، فیلتر و مرتب‌سازی) */
function dtExportExcel(key){
  state.dtMoreMenu = null;
  const cols = DT_COLS[key]||[], prefs = dtPrefs(key, cols);
  const vis = prefs.order.filter(id=>!prefs.hidden.includes(id)).map(id=>cols.find(c=>c.id===id)).filter(c=>c && (c.label||c.menuLabel));
  const plain = (c, r)=>{ try{ return String(c.text ? c.text(r) : (c.cell ? c.cell(r) : '')).replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim(); }catch(e){ return ''; } };
  /* عددها به‌صورت عدد واقعی (قابل جمع در Excel)؛ مقدار با صفر اول مثل تلفن متن می‌ماند */
  const cellVal = t=>{ const n = toLatinDigits(t).replace(/[٬,]/g,'').trim(); return /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(n) ? +n : t; };
  /* مقدار خام ستون مبلغ (عدد لاتین از text) به واحد نمایش؛ مقدار قالب‌بندی‌شده (fmtMoney) از قبل همان واحد است */
  const raw = (c, r)=>{ try{ const v = c.text ? c.text(r) : null; return typeof v==='number' || /^-?\d+(\.\d+)?$/.test(String(v)); }catch(e){ return false; } };
  const val = (c, r)=>{ const v = cellVal(plain(c, r)); return typeof v==='number' && dtIsMoney(c) && raw(c, r) ? Math.round(curConv(v)*100)/100 : v; };
  const rows = (DT_FILTERED_LISTS[key]||[]).map(r=>vis.map(c=>c.asText ? plain(c, r) : val(c, r)));
  const title = (TABLE_REGISTRY.find(t=>t[0]===key)||[])[1] || (document.querySelector('.pg-title')||{}).textContent || 'جدول';
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([vis.map(c=>curText(String(c.label||c.menuLabel).replace(/<[^>]*>/g,''))), ...rows]), 'Sheet1');
  wb.Workbook = { Views:[{ RTL:true }] };
  XLSX.writeFile(wb, `dentik-${title.trim().replace(/[\\/:*?"<>|]+/g,' ')}.xlsx`);
  setTimeout(render, 0);   /* بعد از شروع دانلود؛ رندر هم‌زمان نام فایل را در بعضی مرورگرها خراب می‌کند */
}
/* شمارنده و صفحه‌بندی نوار جدول: تعداد ردیف در صفحه · «۱–۲۰ از ۳۴۰» · قبلی/بعدی */
function dtPagerBarHtml(key, info){
  const { total, page, totalPages, pageSize } = info;
  const from = total ? (page-1)*pageSize + 1 : 0, to = Math.min(total, page*pageSize);
  const chev = d => `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="${d<0?'9 6 15 12 9 18':'15 6 9 12 15 18'}"/></svg>`;
  return `<span class="dt-pagectl"><select class="dt-pp" title="تعداد ردیف در هر صفحه" onchange="tableSetPageSize('${key}', this.value)">${[10,20,50,100].map(n=>`<option value="${n}" ${pageSize===n?'selected':''}>${faDigits(n)} ردیف</option>`).join('')}</select>
    <button type="button" class="dt-colbtn" title="صفحهٔ قبل" ${page<=1?'disabled':`onclick="tableSetPage('${key}',${page-1})"`}>${chev(-1)}</button>
    <button type="button" class="dt-colbtn" title="صفحهٔ بعد" ${page>=totalPages?'disabled':`onclick="tableSetPage('${key}',${page+1})"`}>${chev(1)}</button></span>
    <span class="dt-range num">${fmtNum(from)}–${fmtNum(to)} از ${fmtNum(total)}</span>`;
}
/* عنوان جدول + تعداد ردیف‌ها (+ «+» صفحه): عنوان خود جدول، وگرنه عنوان صفحه (اولین جدول صفحه) */
/* عنوان جدول همیشه جمع و با نیم‌فاصله (جدولی که نام تبش مفرد است: «حواله» ← «حواله‌ها») */
const DT_PLURAL = { 'حواله':'حواله‌ها', 'سند انبار':'سندهای انبار', 'کاردکس کالا':'کاردکس کالا', 'انبار':'انبارها', 'پیش‌فاکتور':'پیش‌فاکتورها', 'فاکتور خدمات':'فاکتورهای خدمات', 'گارانتی':'گارانتی‌ها', 'اقدام':'اقدام‌ها',
  'یادداشت':'یادداشت‌ها', 'هپی کال':'هپی‌کال‌ها', 'سند حسابداری':'اسناد حسابداری', 'مرخصی':'مرخصی‌ها', 'مساعده':'مساعده‌ها', 'برگشت از فروش':'برگشت‌های از فروش',
  'برگشت از خرید':'برگشت‌های از خرید', 'فرم خدمات':'فرم‌های خدمات', 'سمت':'سمت‌ها', 'کالا':'کالاها', 'تسک':'تسک‌ها', 'جلسه':'جلسات', 'هدف':'اهداف', 'فرصت':'فرصت‌ها',
  'دریافت':'دریافت‌ها', 'پرداخت':'پرداخت‌ها', 'انتقال':'انتقال‌ها', 'چک':'چک‌ها', 'حساب':'حساب‌ها', 'کمپین':'کمپین‌ها', 'کانال':'کانال‌ها', 'سریال':'سریال‌ها', 'دسته':'دسته‌بندی‌ها' };
const dtPluralTitle = t => DT_PLURAL[String(t||'').trim()] || t;
function dtTitleHtml(title, count){
  /* راست: عنوان، تعداد ردیف، فیلتر، جست‌وجو */
  return `<div class="dt-bar-l"><span class="dt-tc"><span class="dt-title">${title!==undefined && title!==null ? dtPluralTitle(title) : '<!--DT_PAGE_TITLE-->'}</span>${count!==null && count!==undefined ? `<span class="dt-count num" title="تعداد ردیف‌ها">${fmtNum(count)}</span>` : ''}</span><!--DT_ADD--></div>`;
}
/* عنوان پیش‌فرض هر جدول: نام خودش (نه نام منو)؛ جدولی که اینجا نیست عنوان صفحه را می‌گیرد */
const DT_TITLES = { sales:'فاکتورهای فروش', invPurchases:'فاکتورهای خرید', finTxns_receipt:'دریافت‌ها', finTxns_payment:'پرداخت‌ها', finTxns_transfer:'انتقال‌ها',
  mkLeads:'فرصت‌ها', persons_lead:'لیدها', persons_customer:'مشتریان', persons_supplier:'تأمین‌کنندگان', employees:'کارمندان', products:'محصولات', finCheques:'چک‌ها',
  invStock:'موجودی کالا', invMoves:'گردش کالا', finAccounts:'حساب‌ها', finPersons:'مانده اشخاص', productCategories:'دسته‌بندی محصولات', tasks:'تسک‌ها', meetings:'جلسات', audit:'گزارش فعالیت‌ها', tablesSettings:'جدول‌ها' };
function dtRegTitle(key){
  if(DT_TITLES[key]) return DT_TITLES[key];
  const r = typeof TABLE_REGISTRY!=='undefined' ? TABLE_REGISTRY.find(x=>x[0]===key) : null;
  return r ? String(r[1]).replace(/\s*\(آزمایشی\)\s*/,'').trim() : undefined;
}
function dtClearFilters(key){ const st = getTableState(key); st.filters = {}; state.dtFilterMenu = null; render(); }
function dtToggleCol(key, id){
  const p = dtPrefs(key, DT_COLS[key]);
  if(p.hidden.includes(id)) p.hidden = p.hidden.filter(x=>x!==id);
  else if(DT_COLS[key].length - p.hidden.length > 1) p.hidden.push(id);
  dtSavePrefs(key, p); render();
}
function dtResetCols(key){ dtSavePrefs(key, {order:[], hidden:[]}); render(); }
let dtDragId = null;
function dtDragStart(e, id){ dtDragId = id; e.dataTransfer.effectAllowed = 'move'; try{ e.dataTransfer.setData('text/plain', id); }catch(err){} e.currentTarget.classList.add('dt-dragging'); }
function dtDragOver(e){ e.preventDefault(); e.currentTarget.classList.add('dt-over'); }
function dtDragLeave(e){ e.currentTarget.classList.remove('dt-over'); }
function dtDrop(e, key, targetId){
  e.preventDefault();
  if(!dtDragId || dtDragId===targetId){ render(); return; }
  const p = dtPrefs(key, DT_COLS[key]);
  p.order = p.order.filter(x=>x!==dtDragId);
  p.order.splice(p.order.indexOf(targetId), 0, dtDragId);
  dtDragId = null; dtSavePrefs(key, p); render();
}
/* جدول بزرگ (چند هزار ردیف): رندر مجدد بعد از مکث کوتاه تایپ انجام می‌شود، نه با هر حرف (تایپ سریع صفحه را قفل می‌کرد) */
let DT_TYPE_T = 0;
function dtAfterType(key, elId, val, st){
  clearTimeout(DT_TYPE_T);
  const go = ()=>{ DT_TYPE_T = 0; render(); const el = document.getElementById(elId); if(el){ el.focus(); try{ el.setSelectionRange(val.length, val.length); }catch(e){} } };
  if(((DT_LISTS[key]||[]).length) > 1500) DT_TYPE_T = setTimeout(go, 220); else go();
}
function dtSetSearch(key, val){
  const st = getTableState(key); st.search = val; st.page = 1;
  dtAfterType(key, 'dts-'+key, val, st);
}
function pgSelectHtml(id, options, current, exprTemplate){
  const found = options.find(o=>o[0]!==null && String(o[0])===String(current));
  const label = found ? found[1] : (options[0]?options[0][1]:'');
  const btnId = 'pgsel-'+id;
  const open = state.pgSelectOpen===id;
  const itemsHtml = options.map(([v,l])=>{
    if(v===null) return `<div class="pg-select-sep">${l}</div>`;
    const expr = exprTemplate.split('%V%').join(String(v).replace(/'/g,"\\'"));
    return `<button type="button" class="pg-select-item ${String(v)===String(current)?'active':''}" onclick="closePgSelect();${expr}">${l}</button>`;
  }).join('');
  return `<div style="position:relative;display:inline-block">
    <button type="button" id="${btnId}" class="pg-ctl" onclick="event.stopPropagation();togglePgSelect('${id}')">
      <span>${label}</span>
      <svg viewBox="0 0 10 6" width="9" height="6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M1 1l4 4 4-4"/></svg>
    </button>
    ${open ? `<div class="row-menu-panel pg-select-menu" data-btn-id="${btnId}" style="visibility:hidden" onclick="event.stopPropagation()">${pgMenuSearchHtml(id, options.length)}${itemsHtml}</div>` : ''}
  </div>`;
}
/* جست‌وجوی بالای منوهای انتخاب (فیلترها و انتخابگرهای نوار جدول): متن تایپ‌شده بین رندرها می‌ماند */
const PG_Q = {};
function pgMenuSearchHtml(id, n){
  if(n < 6) return '';
  const v = PG_Q[id] || '';
  if(v) setTimeout(()=>{ const el = document.getElementById('pgq-'+id); if(el) pgMenuFilter(el, id); }, 0);
  return `<input type="text" class="pg-menu-q" id="pgq-${id}" placeholder="جست‌وجو…" autocomplete="off" value="${v.replace(/"/g,'&quot;')}" oninput="pgMenuFilter(this,'${id}')" onclick="event.stopPropagation()"/>`;
}
function pgMenuFilter(el, id){
  const q = el.value.trim().toLowerCase(); PG_Q[id] = el.value;
  el.parentElement.querySelectorAll('.pg-select-item:not(.pg-multi-clear)').forEach(b=>{ b.style.display = !q || srchMatch(b.textContent, q) ? '' : 'none'; });
}
function togglePgSelect(id){
  if(state.pgSelectOpen!==id) delete PG_Q[id];
  setTimeout(()=>{ const el = document.getElementById('pgq-'+id); if(el && !(matchMedia('(hover:none)').matches)) el.focus({ preventScroll:true }); }, 30);
  state.pgSelectOpen = state.pgSelectOpen===id ? null : id;
  if(state.pgSelectOpen && PG_SELECT_REFRESH[id]) PG_SELECT_REFRESH[id]().then(()=>{ if(state.pgSelectOpen===id) render(); });
  render();
}
/* منوهایی که هنگام باز شدن داده‌شان تازه می‌شود (مثلاً لیست کاربران در فیلتر تسک‌ها) */
const PG_SELECT_REFRESH = { tasksScope: ()=>loadUsersAndRoles(), calScope: ()=>loadUsersAndRoles() };
function closePgSelect(){ state.pgSelectOpen = null; }
function dtFilterSelectsHtml(key, cols){
  if(!tableCfg(key, 'filter', true)) return '';
  const st = getTableState(key);
  return cols.map(c=>{
    const rk = dtRangeKind(key, c); if(rk) return dtRangeHtml(key, c, rk, st.filters[c.id]);
    const cur = dtFilterVals(st.filters[c.id]);
    if(c.filter==='select'){
      /* فقط گزینه‌هایی که در دادهٔ همین جدول ردیفی دارند (و گزینهٔ انتخاب‌شده)؛ فیلتر با کمتر از دو گزینه نمی‌آید */
      const rows = DT_LISTS[key] || [];
      const opts = c.options.filter(o=>o[0]!=='all' && o[0]!==null).filter(o=>c.allOpts || !c.match || !rows.length || cur.includes(String(o[0])) || dtMemo(key, 'sel|'+c.id+'|'+o[0], ()=>rows.some(r=>{ try{ return c.match(r, o[0]); }catch(e){ return false; } })));
      return opts.length >= 2 || cur.length || c.allOpts ? pgMultiHtml('dtf_'+key+'_'+c.id, opts, cur, key, c.id) : '';
    }
    if(c.filter===true){ const vals = dtTextFilterValues(key, c); if(!vals) return '';
      return pgMultiHtml('dtf_'+key+'_'+c.id, vals.map((v,i)=>[String(i), v]), cur, key, c.id); }
    return '';
  }).join('');
}
/* مقدارهای متمایز یک ستون متنی (۲ تا ۳۰ مقدار) برای فیلتر انتخابی */
const DT_LISTS = {};
/* امضای داده‌ی جدول (dtSig را صفحه‌ای که cacheSig می‌دهد در ابتدای خودش صدا می‌زند): محاسبه‌های سنگین فیلترها (مقدارهای متمایز هر ستون،
   وجود ردیف برای هر گزینه) با همان امضا نگه داشته می‌شوند، نه اینکه با هر رندر و هر حرف جست‌وجو روی ده‌ها هزار ردیف تکرار شوند */
const DT_SIG = {}, DT_MEMO = {};
function dtSig(key, sig){ DT_SIG[key] = sig; return sig; }
function dtMemo(key, tag, fn){
  const sg = DT_SIG[key]; if(!sg) return fn();
  const full = sg + '|' + LOADER_EPOCH + '|' + (DT_LISTS[key]||[]).length;
  let m = DT_MEMO[key]; if(!m || m.sig!==full) m = DT_MEMO[key] = { sig:full, v:new Map() };
  if(m.v.has(tag)) return m.v.get(tag);
  const r = fn(); m.v.set(tag, r); return r;
}
const dtCellText = (c, r) => { try{ return String(c.text ? c.text(r) : '').trim(); }catch(e){ return ''; } };
function dtTextFilterValues(key, c){ return dtMemo(key, 'tv|'+c.id, ()=>dtTextFilterValues0(key, c)); }
function dtTextFilterValues0(key, c){
  const list = DT_LISTS[key]; if(!list || !c.text) return null;
  const all = list.map(r=>dtCellText(c, r)).filter(x=>x && x!=='—');
  const vals = [...new Set(all)].sort((a,b)=>a.localeCompare(b, 'fa'));
  if(vals.length < 2 || vals.length > 30) return null;
  /* فیلتر انتخابی فقط برای ستون‌های دسته‌ای: نه عدد/تاریخ/مبلغ، نه متن بلند، نه ستونی که تقریباً هر ردیفش یکتاست (عنوان، نام) */
  if(/^(عنوان|نام|شرح|سریال|کد|شماره|توضیح|حاضرین|متن|آدرس|موبایل|تلفن|ایمیل)/.test(String(c.label||c.menuLabel||'').replace(/<[^>]*>/g,'').trim())) return null;
  if(vals.every(v=>/^[\d۰-۹٠-٩\s\/\-:.,٫٬()%+]+$/.test(v))) return null;
  if(vals.reduce((n,v)=>n+v.length, 0) / vals.length > 40) return null;
  if(all.length > 4 && vals.length > all.length * 0.8) return null;
  return vals;
}
/* ===== فیلتر بازه برای ستون‌های مبلغ و تاریخ: مساوی، کوچک‌تر از، بزرگ‌تر از، بین =====
   ستون با range:'num'|'date' (یا خودکار: ستونِ مرتب‌شدنی با عنوان مبلغ/جمع/مانده/… یا تاریخ). مقدار فیلتر: «r:op:a:b» */
const DT_RANGE_OPS = [['eq','مساوی'],['lt','کوچک‌تر از'],['gt','بزرگ‌تر از'],['bt','بین']];
const DT_RANGE_KIND = {};
function dtRangeKind(key, c){
  if(c.range!==undefined) return c.range || null;
  if(!c.sort || c.filter) return null;
  const ck = key + '|' + c.id; if(DT_RANGE_KIND[ck]!==undefined) return DT_RANGE_KIND[ck];
  const l = String(c.label||c.menuLabel||'').replace(/<[^>]*>/g,'');
  let k = null;
  if(/تاریخ|سررسید/.test(l)){ const v = (DT_LISTS[key]||[]).slice(0, 30).map(r=>{ try{ return +c.sort(r); }catch(e){ return NaN; } }).filter(x=>!isNaN(x) && x);
    k = v.length && v.every(x=>x>=13000101 && x<=15991231) ? 'date' : null; if(!v.length) return null; }
  else if(/مبلغ|جمع|مانده|بدهکار|بستانکار|تخفیف|مالیات|خالص|قیمت|بها|ارزش|سود|پرداخت|دریافت/.test(l)) k = 'num';
  return DT_RANGE_KIND[ck] = k;
}
const dtRangeParse = raw => { const m = String(raw||'').match(/^r:(eq|lt|gt|bt):([^:]*):?(.*)$/); return m ? { op:m[1], a:m[2], b:m[3] } : null; };
function dtRangeNum(kind, v){
  v = toLatinDigits(String(v===undefined||v===null ? '' : v)).trim(); if(!v) return null;
  if(kind==='date'){ const p = v.split(/[\/\-.]/).map(Number); if(p.length!==3 || p.some(isNaN)) return null; if(p[0]<100) p[0] += 1400; return p[0]*10000 + p[1]*100 + p[2]; }
  const n = +v.replace(/[٬,\s]/g,''); return isNaN(n) ? null : n;
}
/* ستون مبلغ: مقدارها در حافظه تومان‌اند؛ عددی که کاربر در فیلتر یا خروجی می‌بیند به واحد نمایش (ریال) است */
const DT_MONEY_RX = /مبلغ|استهلاک|تومان|ریال|قیمت|مانده|بدهکار|بستانکار|بهای|ارزش|هزینه|درآمد|سود|بودجه|حقوق|تخفیف|مالیات|جمع خرید|جمع فروش|فروش \(|موجودی \(تومان|گردش (بدهکار|بستانکار)/;
const dtIsMoney = c => { if(!c || c.notMoney) return false; if(c.money) return true; const l = String(c.label||c.menuLabel||'').replace(/<[^>]*>/g,''); return DT_MONEY_RX.test(l) && !/سررسید|مرخصی|روز|تعداد|درصد|٪|نرخ رشد/.test(l); };
function dtRangeTest(kind, f, c){
  let a = dtRangeNum(kind, f.a), b = dtRangeNum(kind, f.b); if(a===null) return null;
  if(kind==='num' && dtIsMoney(c) && curIn()!==1){ a = a / curIn(); if(b!==null) b = b / curIn(); }
  return x => f.op==='eq' ? x===a : f.op==='lt' ? x<a : f.op==='gt' ? x>a : b===null ? x>=a : x>=Math.min(a, b) && x<=Math.max(a, b);
}
function dtRangeLabel(f, kind){
  if(!f || !String(f.a).trim()) return 'همه';
  const op = (DT_RANGE_OPS.find(o=>o[0]===f.op)||[])[1]||'', v = x => kind==='num' && x!=='' && !isNaN(+x) ? fmtNum(+x) : faDigits(x);
  return f.op==='bt' ? `بین ${v(f.a)} و ${f.b ? v(f.b) : '…'}` : `${op} ${v(f.a)}`;
}
function dtRangeHtml(key, c, kind, raw){
  const id = `dtf_${key}_${c.id}`, btnId = 'pgsel-'+id, open = state.pgSelectOpen===id, f = dtRangeParse(raw) || { op:'gt', a:'', b:'' };
  const ph = kind==='date' ? '۱۴۰۵/۰۱/۰۱' : 'مبلغ';
  const inp = (n, v) => `<input type="text" id="dtr-${key}-${c.id}-${n}" class="dt-range-in ${kind==='num'?'num':''}" inputmode="${kind==='num'?'numeric':'text'}" placeholder="${ph}" value="${String(kind==='num' && v && !isNaN(+v) ? fmtNum(+v) : faDigits(v||'')).replace(/"/g,'&quot;')}" onkeydown="if(event.key==='Enter'){event.preventDefault();dtRangeApply('${key}','${c.id}')}" ${kind==='num' ? `oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''"` : ''}/>`;
  return `<div style="position:relative;display:inline-block">
    <button type="button" id="${btnId}" class="pg-ctl" onclick="event.stopPropagation();togglePgSelect('${id}')"><span>${dtRangeLabel(dtRangeParse(raw), kind)}</span>
      <svg viewBox="0 0 10 6" width="9" height="6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M1 1l4 4 4-4"/></svg></button>
    ${open ? `<div class="row-menu-panel pg-select-menu dt-range-menu" data-btn-id="${btnId}" style="visibility:hidden" onclick="event.stopPropagation()">
      <div class="dt-range-ops">${DT_RANGE_OPS.map(([k, l])=>`<button type="button" class="dt-range-op ${f.op===k?'on':''}" onclick="dtRangeOp('${key}','${c.id}','${k}')">${l}</button>`).join('')}</div>
      <div class="dt-range-row">${inp('a', f.a)}${f.op==='bt' ? `<span class="fin-dim">تا</span>${inp('b', f.b)}` : ''}</div>
      <div class="dt-range-row"><button type="button" class="btn small" onclick="dtRangeApply('${key}','${c.id}')">اعمال</button>${raw && raw!=='all' ? `<button type="button" class="btn small secondary" onclick="dtSetFilter('${key}','${c.id}','all')">پاک کردن</button>` : ''}</div></div>` : ''}
  </div>`;
}
const DT_RANGE_OP = {};
function dtRangeVals(key, col){ const g = n => (document.getElementById(`dtr-${key}-${col}-${n}`)||{}).value || ''; return [g('a').replace(/[٬,]/g,''), g('b').replace(/[٬,]/g,'')]; }
function dtRangeOp(key, col, op){
  const st = getTableState(key), f = dtRangeParse(st.filters[col]) || { a:'', b:'' }, [a, b] = dtRangeVals(key, col);
  DT_RANGE_OP[key+'|'+col] = op;
  st.filters[col] = `r:${op}:${toLatinDigits(a || f.a)}:${toLatinDigits(b || f.b)}`;
  if(!String(a || f.a).trim()) st.filters[col] = `r:${op}::`;
  render();
}
function dtRangeApply(key, col){
  const st = getTableState(key), f = dtRangeParse(st.filters[col]) || { op:'gt' }, [a, b] = dtRangeVals(key, col);
  st.filters[col] = a.trim() ? `r:${f.op}:${toLatinDigits(a)}:${toLatinDigits(b)}` : 'all'; st.page = 1; state.pgSelectOpen = null; render();
}

/* ===== انتخاب ردیف‌ها: تیک کنار هر ردیف، «همه» در سرستون، نوار مینیمال کارهای گروهی با جمع ردیف‌های انتخاب‌شده ===== */
const DT_SEL = {}, DT_SELKEY = {}, DT_BULK = {};
const dtSelSet = key => DT_SEL[key] || (DT_SEL[key] = new Set());
function dtSelRows(key){ const sel = dtSelSet(key), f = DT_SELKEY[key]; if(!f || !sel.size) return []; return (DT_FILTERED_LISTS[key]||[]).filter(r=>sel.has(String(f(r)))); }
/* ردیف «انتخاب‌شده‌ها» پایین جدول، بالای ردیف جمع کل: زیر ستون تیک‌ها «#تعداد» و زیر هر ستون عددی جمع همان ستونِ ردیف‌های انتخاب‌شده */
const DT_VIS = {};
let DT_RK_N = 0;   /* شناسهٔ موقتِ ردیف‌هایی که id/key ندارند (ریز گزارش‌ها) تا انتخاب ردیف کار کند */
function dtBulkInner(key){
  const rows = dtSelRows(key), V = DT_VIS[key]; if(!rows.length || !V) return '';
  const cell = c => { if(!c.total) return ''; let v = ''; try{ v = c.total(rows); }catch(e){} return v || ''; };
  return `<td class="dt-sel num" title="ردیف‌های انتخاب‌شده">#${fmtNum(rows.length)}</td>${V.rn ? '<td class="dt-rn"></td>' : ''}${V.cols.map(c=>`<td class="${V.align(c)}">${cell(c)}</td>`).join('')}${V.spacer}<td class="dt-selend"><button type="button" class="dt-selbtn" id="dt-selmore-${key}" title="بیشتر — اقدام برای ردیف‌های انتخاب‌شده" onclick="event.stopPropagation();state.dtMoreFrom='row';dtToggleMore('${key}:bulk')">${SF_MORE_ICO}</button><button type="button" class="dt-selbtn" title="لغو انتخاب" onclick="dtSelAll('${key}', false)"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></td>`;
}
/* همهٔ ردیف‌های فهرست فعلی انتخاب‌اند؟ (نه با شمارش؛ شناسهٔ تکراری یا ردیف بی‌شناسه شمارش را به‌هم می‌ریخت و «لغو انتخاب» کار نمی‌کرد) */
function dtAllSelected(key){ const f = DT_SELKEY[key], L = DT_FILTERED_LISTS[key] || [], s = dtSelSet(key); return !!f && L.length>0 && s.size>0 && L.every(r=>s.has(String(f(r)))); }
function dtSelToggle(key){ dtSelAll(key, !dtAllSelected(key)); }
function dtBulkRefresh(key){
  const el = document.getElementById('dt-bulk-'+key); if(el){ const h = dtBulkInner(key); el.innerHTML = h; el.style.display = h ? '' : 'none'; }
  const all = document.getElementById('dt-selall-'+key), n = dtSelSet(key).size, full = dtAllSelected(key);
  if(all){ all.checked = full; all.indeterminate = n>0 && !full; }
}
const DT_SELHOOK = {};   /* o.onSelect(Set) — جدولی که انتخاب ردیف‌هایش وضعیتِ صفحه است (مثل دفتر کل) */
function dtSelOne(key, el){ const s = dtSelSet(key), id = el.dataset.id; if(el.checked) s.add(id); else s.delete(id); const tr = el.closest('tr'); if(tr) tr.classList.toggle('dt-selrow', el.checked); dtBulkRefresh(key); if(DT_SELHOOK[key]) DT_SELHOOK[key](s); }
function dtSelAll(key, on){
  const s = dtSelSet(key), f = DT_SELKEY[key]; s.clear();
  if(on && f) (DT_FILTERED_LISTS[key]||[]).forEach(r=>s.add(String(f(r))));
  document.querySelectorAll(`#dt-src-${key} td.dt-sel input`).forEach(i=>{ i.checked = s.has(i.dataset.id); const tr = i.closest('tr'); if(tr) tr.classList.toggle('dt-selrow', i.checked); });
  dtBulkRefresh(key); if(DT_SELHOOK[key]) DT_SELHOOK[key](s);
}
function dtExportSelected(key){ const save = DT_FILTERED_LISTS[key]; DT_FILTERED_LISTS[key] = dtSelRows(key); try{ dtExportExcel(key); } finally { DT_FILTERED_LISTS[key] = save; } }
/* حذف گروهی ردیف‌های انتخاب‌شده: o.bulkDelete = { action (رشته یا تابعِ ردیف)، body(ردیف)، after()، can() }؛ سرور برای هر ردیف دسترسی و قفل را جدا می‌سنجد */
async function dtBulkDelete(key){
  const d = (DT_BULK[key] || {}).del; if(!d) return;
  const rows = dtSelRows(key); if(!rows.length) return;
  if(!await dkConfirm(`${fmtNum(rows.length)} مورد انتخاب‌شده حذف شود؟ این کار قابل بازگشت نیست.`)) return;
  let ok = 0; const bad = [];
  for(const r of rows){
    const act = typeof d.action==='function' ? d.action(r) : d.action;
    if(!act){ bad.push('این نوع سند از اینجا حذف نمی‌شود'); continue; }
    try{ await api(act, {method:'POST', body:d.body(r)}); ok++; }catch(e){ bad.push(e.message || 'خطا'); }
  }
  dtSelSet(key).clear();
  try{ if(d.after) await d.after(); }catch(e){}
  if(typeof RPT_MEMO!=='undefined') RPT_MEMO = null;
  if(ok) showToast(`${fmtNum(ok)} مورد حذف شد`);
  if(bad.length) alert(`${fmtNum(bad.length)} مورد حذف نشد:\n` + [...new Set(bad)].slice(0, 5).join('\n'));
  render();
}
function dtBulkRun(key, i){ const o = DT_BULK[key] || {}, a = (o.actions||[])[i]; if(a) a[1](dtSelRows(key)); }
function dtBulkLock(key, lock){ const o = DT_BULK[key] || {}; const ids = dtSelRows(key).map(o.lockId || (r=>r.id)).filter(Boolean); if(typeof docLock==='function') docLock(o.lockType, ids, lock).then(()=>{ dtSelSet(key).clear(); render(); }); }

function dtSearchBoxHtml(key, cols){
  if(!tableCfg(key, 'search', true)) return '';
  const st = getTableState(key);
  if(!cols.length) return '';
  return `<label class="pg-search ${st.search?'has-val':''}" title="جست‌وجو"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" style="flex:none"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="dts-${key}" type="text" placeholder="جستجو" value="${(st.search||'').replace(/"/g,'&quot;')}" oninput="dtSetSearch('${key}',this.value)"/></label>`;
}
function dtToolsHtml(key, cols){
  const st = getTableState(key);
  return dtFilterSelectsHtml(key, cols) + dtSearchBoxHtml(key, cols);
}
/* فیلتر ستونی چندگزینه‌ای: مقدار ذخیره‌شده = گزینه‌ها با «|» (یک گزینه یا «all» مثل قبل) */
const dtFilterVals = raw => !raw || raw==='all' ? [] : String(raw).split('|').filter(Boolean);
function dtFilterTick(key, col, val){
  const st = getTableState(key), cur = dtFilterVals(st.filters[col]), i = cur.indexOf(String(val));
  if(i>=0) cur.splice(i, 1); else cur.push(String(val));
  st.filters[col] = cur.length ? cur.join('|') : 'all'; st.page = 1; render();
}
/* انتخابگر چندتایی (همان ظاهر pgSelect): کنار هر گزینه تیک؛ منو با هر تیک باز می‌ماند */
function pgMultiHtml(id, options, cur, key, col){
  const btnId = 'pgsel-'+id, open = state.pgSelectOpen===id, names = options.filter(o=>cur.includes(String(o[0]))).map(o=>o[1]);
  const label = !names.length ? 'همه' : names.length===1 ? names[0] : `${fmtNum(names.length)} گزینه`;
  const q = v => String(v).replace(/'/g, "\\'");
  const items = options.map(([v, l])=>`<label class="pg-select-item pg-multi ${cur.includes(String(v)) ? 'active' : ''}"><input type="checkbox" ${cur.includes(String(v)) ? 'checked' : ''} onchange="dtFilterTick('${key}','${col}','${q(v)}')"/><span>${l}</span></label>`).join('');
  return `<div style="position:relative;display:inline-block">
    <button type="button" id="${btnId}" class="pg-ctl" title="${names.join('، ').replace(/"/g,'&quot;')}" onclick="event.stopPropagation();togglePgSelect('${id}')"><span>${label}</span>
      <svg viewBox="0 0 10 6" width="9" height="6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="M1 1l4 4 4-4"/></svg></button>
    ${open ? `<div class="row-menu-panel pg-select-menu pg-multi-menu" data-btn-id="${btnId}" style="visibility:hidden" onclick="event.stopPropagation()">
      ${pgMenuSearchHtml(id, 99)}${cur.length ? `<button type="button" class="pg-select-item pg-multi-clear" onclick="dtSetFilter('${key}','${col}','all')">همه (پاک کردن انتخاب‌ها)</button>` : ''}${items}</div>` : ''}
  </div>`;
}
function dtSetFilter(key, col, val){
  const st = getTableState(key); st.filters[col] = val; st.page = 1;
  dtAfterType(key, `dtf-${key}-${col}`, val, st);
}
/* جست‌وجو و فیلترهای ستونیِ یک جدول روی یک فهرست (برای خود جدول و برای نمای کانبانِ همان داده) */
function dtFilterList(key, cols, src, hay){
  const st = getTableState(key), canFilter = tableCfg(key, 'filter', true);
  const qs = tableCfg(key, 'search', true) ? srchTokens(st.search||'') : [];
  /* جست‌وجو در همهٔ ستون‌ها: متن ستون (text) یا متن قابل‌مشاهدهٔ سلول؛ ارقام فارسی و انگلیسی یکسان */
  const searchText = (c, r) => { try{ return toLatinDigits(String(c.text ? c.text(r) : (c.cell ? c.cell(r) : '')).replace(/<[^>]*>/g,' ').replace(/&[a-z]+;/g,' ')).toLowerCase(); }catch(e){ return ''; } };
  /* فیلترهای فعال یک بار برای کل جدول آماده می‌شوند (قبلاً فهرست مقدارهای ستون برای هر ردیف دوباره ساخته می‌شد و جدول‌های بزرگ کند بودند) */
  const active = canFilter ? cols.map(c=>{ const sel = dtFilterVals(st.filters[c.id]); if(!sel.length) return null;
    { const rk = dtRangeKind(key, c), f = rk && dtRangeParse(st.filters[c.id]); if(rk){ const t = f && dtRangeTest(rk, f, c); return t ? { c, test:r=>{ let v; try{ v = +c.sort(r); }catch(e){ return false; } return !isNaN(v) && t(v); } } : null; } }
    if(c.filter==='select') return c.match ? { c, test:r=>sel.some(v=>c.match(r, v)) } : null;
    if(c.filter===true){ const vals = dtTextFilterValues(key, c); if(!vals) return null; const want = new Set(sel.map(v=>vals[+v]).filter(x=>x!==undefined)); return { c, test:r=>want.has(dtCellText(c, r)) }; }
    return null; }).filter(Boolean) : [];
  /* متن جست‌وجوی هر ردیف (فقط وقتی صفحه cacheSig داده): یک بار ساخته و نگه داشته می‌شود؛ تایپ بعدی فقط رشته‌ها را مقایسه می‌کند */
  const hayOf = r => {
    let h = hay && typeof r==='object' ? hay.get(r) : undefined;
    if(h===undefined){ const n = srchNorm(cols.map(c=>searchText(c, r)).join(' ')); h = { n, s:n.replace(/ /g, '') }; if(hay && typeof r==='object') hay.set(r, h); }
    return h;
  };
  return src.filter(r=>{
    if(qs.length){ if(hay){ const h = hayOf(r); if(!qs.every(t=>h.n.includes(t) || h.s.includes(t))) return false; } else if(!srchMatch(cols.map(c=>searchText(c, r)), qs)) return false; }   /* کلمه‌ها به هر ترتیب و در هر ستون */
    /* چند گزینه در یک فیلتر = هر کدام (یا)؛ چند فیلتر با هم = همه (و) */
    return active.every(f=>f.test(r));
  });
}
/* نوار ابزار جدول برای نمای کانبان: همان جست‌وجو، پنل فیلتر و برچسب‌های فیلتر فعال؛ برمی‌گرداند { bar, list } */
function dtBoardBar(key, cols, src, unit){
  DT_COLS[key] = cols; DT_LISTS[key] = src;
  const list = dtFilterList(key, cols, src);
  const bar = `<div class="dt-wrap dt-boardbar" id="dt-src-${key}"><div class="dt-card"><div class="dt-bar">${dtTitleHtml(undefined, list.length)}<div class="dt-bar-r">
      <!--DT_PAGE_TOOLS--><!--DT_TOOLS_SEP--><!--DT_SEARCH--><!--DT_FILTER--></div></div></div></div>`;
  return { bar, list };
}
const DT_RESULT = {}, DT_HAY = {};
/* همهٔ جدول‌ها مرتب‌سازی و فیلتر دارند: ستونی که خودش sort/filter نداده از متن سلولش مرتب می‌شود (عدد به‌صورت عددی)
   و فیلتر انتخابی می‌گیرد (اگر ۲ تا ۳۰ مقدار متمایز دارد). nosort / nofilter برای ستون‌هایی که نباید داشته باشند */
function dtAutoCol(c, noFilter){
  if(!c || c._auto) return c; c._auto = true;
  const txt = r => { try{ return String(c.text ? c.text(r) : (c.cell ? c.cell(r) : '')).replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim(); }catch(e){ return ''; } };
  const hadSort = !!c.sort;   /* ستونی که خودش مرتب‌سازی داشت فیلتر بازه‌ای (عدد/تاریخ) خودکار می‌گیرد؛ فیلتر انتخابی فقط برای بقیه */
  if(!c.sort && !c.nosort && (c.text || c.cell)){
    c.sort = r => { const v = txt(r), l = toLatinDigits(v).replace(/[٬,\s]/g, '').replace('−', '-'); return /^-?\d+(\.\d+)?$/.test(l) ? +l : v; };
    c.sort._auto = true;
  }
  if(c.filter===undefined && !hadSort && !c.nofilter && !noFilter && !c.range && c.text) c.filter = true;
  return c;
}
function dentikTable(key, o){
  { const big = (o.list||[]).length > 3000 && !o.cacheSig; o.cols.forEach(c=>dtAutoCol(c, big)); }   /* فهرست خیلی بزرگ بدون حافظهٔ امضا: فیلتر خودکار نه (کندی) */
  DT_COLS[key] = o.cols;
  DT_LISTS[key] = o.list;
  DT_SEEN[key] = true;
  const st = getTableState(key);
  const prefs = dtPrefs(key, o.cols);
  const vis = prefs.order.filter(id=>!prefs.hidden.includes(id)).map(id=>o.cols.find(c=>c.id===id));
  const canSort = tableCfg(key, 'sort', true), clipOn = tableCfg(key, 'clip', true);
  /* o.cacheSig (رشته): امضای همهٔ داده‌هایی که فهرست و ستون‌ها از آن‌ها ساخته می‌شوند. با همان امضا، نتیجهٔ جست‌وجو/فیلتر/مرتب‌سازی دوباره حساب
     نمی‌شود (باز کردن فرم، رفتن به صفحهٔ بعد، …) و متن جست‌وجوی ردیف‌ها نگه داشته می‌شود. بدون cacheSig رفتار همان قبل است. */
  let list;
  const colSig = o.cacheSig ? o.cacheSig + '|' + LOADER_EPOCH + '|' + o.cols.map(c=>c.id).join(',') + '|' + o.list.length : null;
  if(colSig){
    const full = colSig + '|' + (st.search||'') + '|' + JSON.stringify(st.filters||{}) + '|' + (canSort ? st.sortCol + ':' + st.sortDir : '');
    const c0 = DT_RESULT[key];
    if(c0 && c0.full===full) { list = c0.list; }
    else {
      let hay = DT_HAY[key]; if(!hay || hay.sig!==colSig) hay = DT_HAY[key] = { sig:colSig, m:new WeakMap() };
      list = dtFilterList(key, o.cols, o.list, hay.m);
      const g0 = {}; if(canSort) o.cols.forEach(c=>{ if(c.sort) g0[c.id] = c.sort; });
      list = sortList(key, list, g0);
      DT_RESULT[key] = { full, list };
    }
  } else {
    list = dtFilterList(key, o.cols, o.list);
    const getters = {}; if(canSort) o.cols.forEach(c=>{ if(c.sort) getters[c.id] = c.sort; });
    list = sortList(key, list, getters);
  }
  DT_FILTERED_LISTS[key] = list;
  const paging = tableCfg(key, 'paging', o.paging!==false);
  let pageItems = list, pageInfo = null;
  if(paging){ const pg = paginateList(key, list); pageItems = pg.pageItems; const { pageItems:_x, ...info } = pg; pageInfo = info; }
  const align = c => c.align==='right' ? 'dt-right' : '';
  const gripSvg = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><circle cx="9" cy="6" r="1.6"/><circle cx="15" cy="6" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="18" r="1.6"/><circle cx="15" cy="18" r="1.6"/></svg>';
  const colsIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16M15 4v16"/></svg>';
  const btnId = `dt-colbtn-${key}`;
  const showMenu = tableCfg(key, 'columns', o.menu!==false);
  const menuOpen = showMenu && state.dtColMenu===key;
  const showMore = tableCfg(key, 'export', !o.noPrint), moreId = `dt-more-${key}`;
  /* منوی «⋯ عملیات» جدول: با ردیف‌های تیک‌خورده، اول کارهای گروهی همان ردیف‌ها، بعد خروجی (فقط همان ردیف‌ها)، و «حذف» آخر و قرمز */
  const selN = (DT_SELKEY[key] || o.select || o.bulkActions || o.bulkDelete) ? dtSelSet(key).size : 0;
  const bk = DT_BULK[key] || { actions:o.bulkActions, del:o.bulkDelete };
  const canDel = selN && bk.del && (!bk.del.can || bk.del.can());
  /* اشتراک (پرینت، PDF، اکسل — با تیک، فقط همان ردیف‌ها) و «⋯» جدا: کارهای گروهی ردیف‌های تیک‌خورده و «حذف» آخر و قرمز */
  const bulkKey = key + ':bulk', bulkId = `dt-bulkmore-${key}`, hasBulk = (bk.actions||[]).length || !!bk.del;
  const moreMenu = (showMore && state.dtMoreMenu===key ? `<div class="row-menu-panel pg-select-menu dt-moremenu" data-align-table="left" data-btn-id="${moreId}" style="visibility:hidden" onclick="event.stopPropagation()">
      <button type="button" class="pg-select-item" title="پرینت" onclick="state.dtMoreMenu=null;openPrintDialog('table','${key}','print'${selN ? ',{selOnly:true}' : ''})">${ICO.print}<span>پرینت${selN ? ' انتخاب‌شده‌ها' : ''}</span></button>
      <button type="button" class="pg-select-item" title="دانلود PDF" onclick="state.dtMoreMenu=null;openPrintDialog('table','${key}','pdf'${selN ? ',{selOnly:true}' : ''})">${ICO.pdfMin}<span>PDF${selN ? ' انتخاب‌شده‌ها' : ''}</span></button>
      <button type="button" class="pg-select-item" title="دانلود اکسل" onclick="${selN ? `dtExportSelected('${key}')` : `dtExportExcel('${key}')`}">${ICO.excelMin}<span>اکسل${selN ? ' انتخاب‌شده‌ها' : ''}</span></button>
      <!--DT_MORE_ITEMS-->
    </div>` : '') + (hasBulk && state.dtMoreMenu===bulkKey ? `<div class="row-menu-panel pg-select-menu dt-moremenu" data-align-table="left" data-btn-id="${selN && state.dtMoreFrom==='row' ? `dt-selmore-${key}` : bulkId}" style="visibility:hidden" onclick="event.stopPropagation()">
      <div class="dt-more-h">${selN ? 'اقدام برای ' + fmtNum(selN) + ' ردیف انتخاب‌شده' : 'اول ردیف‌ها را تیک بزنید'}</div>${!selN ? '' : (bk.actions||[]).map(([label], i)=>`<button type="button" class="pg-select-item" onclick="state.dtMoreMenu=null;dtBulkRun('${key}',${i})">${ICO.check||ICO.edit}<span>${label}</span></button>`).join('')}
      ${canDel ? `<div class="sf-act-sep"></div><button type="button" class="pg-select-item sf-act-del" onclick="state.dtMoreMenu=null;dtBulkDelete('${key}')">${ICO.trash}<span>حذف ${fmtNum(selN)} ردیف</span></button>` : ''}
    </div>` : '');
  const menu = menuOpen ? `<div class="row-menu-panel dt-colmenu" data-align-table="left" data-btn-id="${btnId}" style="visibility:hidden" onclick="event.stopPropagation()">
      <div class="dt-colmenu-title"><span>ستون‌ها</span><button type="button" style="border:none;background:none;font-family:inherit;font-size:11px;color:var(--ink-faint);cursor:pointer" onclick="dtResetCols('${key}')">بازنشانی</button></div>
      ${prefs.order.map(id=>{ const c = o.cols.find(x=>x.id===id); const on = !prefs.hidden.includes(id);
        return `<div class="dt-colitem ${on?'':'dt-off'}" draggable="true" ondragstart="dtDragStart(event,'${id}')" ondragover="dtDragOver(event)" ondragleave="dtDragLeave(event)" ondrop="dtDrop(event,'${key}','${id}')" ondragend="dtDragId=null;render()">
          <span class="dt-grip">${gripSvg}</span><span>${c.label||c.menuLabel||''}</span>
          <button type="button" class="dt-switch ${on?'on':''}" onclick="dtToggleCol('${key}','${id}')"></button>
        </div>`; }).join('')}
    </div>` : '';
  const head = vis.map(c=>{
    const active = st.sortCol===c.id;
    const arrow = active ? (st.sortDir==='asc'?'▲':'▼') : '⇅';
    return (c.sort && canSort)
      ? `<th class="dt-sortable ${align(c)} ${active?'dt-sorted':''}" onclick="tableSetSort('${key}','${c.id}')">${c.label}<span class="dt-sort">${arrow}</span></th>`
      : `<th class="${align(c)}">${c.label||''}</th>`;
  }).join('');
  /* ستون با dedupe:true مقدار تکراری ردیف قبلی را دوباره نمی‌نویسد (مثل گروه در بخش‌بندی مشتریان) */
  const tdOf = (c, r, isChild, prev) => (c.dedupe && prev && c.text && String(c.text(prev))===String(c.text(r)))
    ? `<td class="${align(c)} dt-dup"></td>`
    : `<td class="${align(c)} ${c.strong?'dt-strong':''}" data-l="${dtLabelText(c)}">${dtDigits(c, clipOn? dtClip(c, r, c.cell(r, isChild)) : c.cell(r, isChild))}</td>`;
  const spacerTd = o.compact ? '<td class="dt-spacer"></td>' : '';
  const spacerTh = o.compact ? '<th class="dt-spacer"></th>' : '';
  /* انتخاب ردیف فقط جایی که به کار می‌آید: جدولی که کار گروهی (bulkActions) یا ستون جمع دارد (جمع ردیف‌های انتخاب‌شده)، یا o.select:true؛
     فهرست‌های ساده (فرایندها، کاربران، تنظیمات، …) تیک ندارند. ردیف‌ها باید شناسه داشته باشند (id یا key، یا o.rowKey) */
  const selUseful = o.select===true || (o.bulkActions && o.bulkActions.length) || (o.cols||[]).some(c=>c.total);
  const selF = o.select===false || o.nested || !selUseful ? null : (o.rowKey || (r=>r && (r.id!==undefined && r.id!==null ? r.id : r.key!==undefined && r.key!==null ? r.key : (r._rk!==undefined ? r._rk : (r._rk = 'rk' + (++DT_RK_N))))));
  const selOn = !!selF && list.length>0 && list.slice(0, 50).every(r=>{ const v = selF(r); return v!==undefined && v!==null && v!==''; });
  DT_SELHOOK[key] = o.onSelect || null;
  DT_SELKEY[key] = selOn ? selF : null; DT_BULK[key] = { actions:o.bulkActions, lockType:o.lockType, lockId:o.lockId, del:o.bulkDelete };
  const sel = dtSelSet(key);
  if(selOn && sel.size){ const ids = new Set(list.map(r=>String(selF(r)))); [...sel].forEach(id=>{ if(!ids.has(id)) sel.delete(id); }); } else if(!selOn) sel.clear();
  const selTh = selOn ? `<th class="dt-sel"><input type="checkbox" id="dt-selall-${key}" title="انتخاب همه (${fmtNum(list.length)}) / لغو انتخاب" ${sel.size && list.every(r=>sel.has(String(selF(r)))) ? 'checked' : ''} onclick="event.stopPropagation();dtSelToggle('${key}')"/></th>` : '';
  const selTd = r => selOn ? `<td class="dt-sel" onclick="event.stopPropagation()"><input type="checkbox" data-id="${String(selF(r)).replace(/"/g,'&quot;')}" ${sel.has(String(selF(r))) ? 'checked' : ''} onchange="dtSelOne('${key}', this)"/></td>` : '';
  /* ستون شمارهٔ ردیف: همیشه ستون دوم (بعد از تیک) در همهٔ جدول‌ها؛ جدول‌های داخل فرم (nested) و rownum:false ندارند */
  const rnOn = !o.nested && o.rownum!==false;
  const rnTh = rnOn ? '<th class="dt-rn">#</th>' : '';
  const ncols = vis.length + 1 + (o.compact?1:0) + (selOn?1:0) + (rnOn?1:0);
  /* o.groups = [{label, test}]: یک جدول، چند بخش پشت سر هم با سرتیتر مینیمال (مثل تک‌مرحله‌ای / چندمرحله‌ای) */
  if(o.groups){ const gs = o.groups.map(g=>pageItems.filter(g.test)); pageItems = [].concat(...gs); o._gStart = {}; let at = 0; gs.forEach((l,gi)=>{ if(l.length) o._gStart[at] = `${o.groups[gi].label}<span class="num">${fmtNum(l.length)}</span>`; at += l.length; }); }
  const rows = pageItems.map((r, ri)=>{
    let out = (o._gStart && o._gStart[ri]) ? `<tr class="dt-group"><td colspan="${ncols}">${o._gStart[ri]}</td></tr>` : '';
    out += `<tr class="${o.rowClick?'dt-click':''} ${o.parentRows?'dt-parent':''} ${ri%2? 'dt-alt' : ''} ${selOn && sel.has(String(selF(r))) ? 'dt-selrow' : ''}" ${o.rowClick?`onclick="${o.rowClick(r)}"`:''} ${o.rowAttrs?o.rowAttrs(r):''}>
      ${selTd(r)}${rnOn ? `<td class="dt-rn num">${fmtNum(((pageInfo ? (pageInfo.page-1)*pageInfo.pageSize : 0) + ri + 1))}</td>` : ''}${vis.map(c=>tdOf(c, r, false, ri>0? pageItems[ri-1] : null)).join('')}${spacerTd}
      ${o.rowActions ? o.rowActions(r, false) : '<td class="dt-actions"></td>'}
    </tr>`;
    if(o.children){
      (o.children(r)||[]).forEach(ch=>{
        out += `<tr class="dt-child ${ch.cls||''}" ${ch.attrs||''} style="${ch.style||''}">
          ${selOn ? '<td class="dt-sel"></td>' : ''}${rnOn ? '<td class="dt-rn"></td>' : ''}${vis.map(c=>tdOf(c, ch.row, true)).join('')}${spacerTd}
          ${o.rowActions ? o.rowActions(ch.row, true) : '<td class="dt-actions"></td>'}
        </tr>`;
      });
    }
    if(o.expandHtml){
      const ex = o.expandHtml(r);
      if(ex) out += `<tr class="dt-expand"><td colspan="${ncols}">${ex}</td></tr>`;
    }
    return out;
  }).join('');
  if(selOn) DT_VIS[key] = { cols:vis, align, spacer:spacerTd, rn:rnOn };
  const selRow = selOn ? (()=>{ const h = dtBulkInner(key); return `<tr class="dt-selsum" id="dt-bulk-${key}" ${h ? '' : 'style="display:none"'}>${h}</tr>`; })() : '';
  const foot0 = o.totals!==false && list.length && vis.some(c=>c.total) ? `<tfoot>${selRow}<tr>${selOn ? '<td class="dt-sel"></td>' : ''}${rnOn ? '<td class="dt-rn"></td>' : ''}${vis.map(c=>`<td class="${align(c)}" data-l="${c.total ? 'جمع '+dtLabelText(c) : ''}">${c.total? c.total(list) : ''}</td>`).join('')}${spacerTd}<td></td></tr></tfoot>` : '';
  const foot = foot0 || (selRow ? `<tfoot>${selRow}</tfoot>` : '');
  const aw = o.actionsWidth ? `${o.actionsWidth}px` : 'var(--dt-row-actions-width)';
  const spacerCol = o.compact ? `<col class="dt-spacer" style="width:100%">` : '';
  const clipW = tableCfg(key, 'clipWidth', 0);
  /* نوار استاندارد بالای هر جدول: سمت راست ابزارهای صفحه (pageShell در <!--DT_PAGE_TOOLS--> می‌گذارد)، سمت چپ ستون‌ها، پرینت و خروجی، صفحه‌بندی */
  const moreIcon = ICO.share;
  /* ردیف اول: راست = عنوان جدول، تعداد و «+» (pageShell در <!--DT_PAGE_TITLE--> و <!--DT_ADD--> می‌گذارد)؛
     چپ = ابزارهای صفحه (بازهٔ زمانی، حالت نمایش، …) | جست‌وجو، فیلتر، ستون‌ها، ⋯ — همه در یک ردیف. صفحه‌بندی پایین جدول. */
  /* چپ: ابزارهای دیگر صفحه، تنظیم ستون‌ها و آخر از همه اشتراک‌گذاری (پرینت، PDF، اکسل، ورد) */
  const bar = `<div class="dt-bar">${dtTitleHtml(o.title!==undefined ? o.title : dtRegTitle(key), paging ? pageInfo.total : list.length)}<div class="dt-bar-r">
      <!--DT_PAGE_TOOLS--><!--DT_TOOLS_SEP--><!--DT_SEARCH--><!--DT_FILTER-->
      ${hasBulk && selN?`<button type="button" id="${bulkId}" class="dt-colbtn ${state.dtMoreMenu===bulkKey?'on':''}" title="بیشتر — اقدام برای ردیف‌های انتخاب‌شده" onclick="event.stopPropagation();state.dtMoreFrom='top';dtToggleMore('${bulkKey}')">${SF_MORE_ICO}</button>`:''}
      ${showMore?`<button type="button" id="${moreId}" class="dt-colbtn ${state.dtMoreMenu===key?'on':''}" title="اشتراک‌گذاری: پرینت، PDF، اکسل" onclick="event.stopPropagation();dtToggleMore('${key}')">${moreIcon}</button>`:''}
      ${showMenu?`<button type="button" id="${btnId}" class="dt-colbtn ${menuOpen?'on':''}" title="تنظیم ستون‌ها" onclick="event.stopPropagation();dtToggleMenu('${key}')">${colsIcon}</button>`:''}
    </div></div>`;
  const pager = paging && pageInfo.total > Math.min(pageInfo.pageSize, 10) ? `<div class="dt-foot dt-pagefoot">${dtPagerBarHtml(key, pageInfo)}</div>` : '';
  return `<div class="dt-wrap" id="dt-src-${key}" ${clipW? `style="--dt-clip-w:${clipW}px"` : ''}><div class="dt-card">${bar}<!--DT_CHIPS-->
    <div class="dt-scroll ${o.nested?'dt-scroll-free':''}"><table class="dt ${o.compact?'dt-compact':''} ${o.cls||''} ${o.nested?'dt-nested':''} ${!o.nested?'dt-zebra':''}">
      <colgroup>${selOn ? '<col style="width:34px">' : ''}${rnOn ? '<col style="width:44px">' : ''}${vis.map(c=>`<col ${c.width?`style="width:${c.width}px"`:''}>`).join('')}${spacerCol}<col style="width:${aw}"></colgroup>
      <thead>
        <tr>${selTh}${rnTh}${head}${spacerTh}<th class="dt-actions"></th></tr>
      </thead>
      <tbody>${rows || `<tr><td class="dt-empty" colspan="${ncols}"><div class="dt-empty-box">${ICO.inbox}<span>${o.emptyText||'موردی یافت نشد'}</span></div></td></tr>`}</tbody>
      ${foot}
    </table></div>${pager}
  </div></div>${menu}${moreMenu}`;
}
/* عنوان ستون برای کارت‌های موبایل (data-l) */
const dtLabelText = c => String(c.label||c.menuLabel||'').replace(/<[^>]*>/g,'').replace(/"/g,'&quot;').trim();
/* متن بلندِ هر سلول سه‌نقطه می‌خورد و با نگه‌داشتن موس کاملش دیده می‌شود (پیش‌فرضِ همهٔ جدول‌ها؛ ستون با clip:false مستثناست) */
function dtClip(c, r, html){
  if(c.clip===false || html===null || html===undefined) return html;
  const str = String(html);
  const plain = !/[<>]/.test(str);
  if(!plain && !c.ellipsis) return str;
  const full = c.text ? String(c.text(r)||'') : str.replace(/<[^>]*>/g,'');
  return `<span class="dt-clip" data-tip="${full.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}">${str}</span>`;
}
/* تولتیپ سراسری: فقط وقتی متن واقعاً بریده شده باشد */
(function(){
  let tipEl = null;
  const hide = ()=>{ if(tipEl){ tipEl.remove(); tipEl = null; } };
  document.addEventListener('mouseover', e=>{
    /* data-tip: فقط وقتی متن بریده شده؛ data-hint: همیشه (مثل راهنمای نمودارها) */
    const el = e.target.closest && e.target.closest('[data-tip],[data-hint]');
    if(!el){ hide(); return; }
    /* روی عنصری که خودش راهنما (title) دارد، مثل تیک تسک، فقط همان یک راهنما نشان داده شود */
    const own = e.target.closest('[title],[data-ftip]'); if(own && el.contains(own)){ hide(); return; }
    const isHint = el.hasAttribute('data-hint');
    const text = isHint ? el.getAttribute('data-hint') : el.dataset.tip;
    if(!text || (!isHint && el.scrollWidth <= el.clientWidth + 1)) { hide(); return; }
    hide();
    tipEl = document.createElement('div');
    tipEl.className = 'dt-tip';
    tipEl.textContent = text;
    document.body.appendChild(tipEl);
    const b = el.getBoundingClientRect(), t = tipEl.getBoundingClientRect();
    let left = Math.min(Math.max(8, b.right - t.width), window.innerWidth - t.width - 8);
    let top = b.bottom + 6; if(top + t.height > window.innerHeight - 8) top = b.top - t.height - 6;
    tipEl.style.left = left+'px'; tipEl.style.top = top+'px';
  });
  document.addEventListener('scroll', hide, true);
})();
/* ======================= تنظیمات جدول‌ها =======================
   مدیر برای هر جدول امکانات را روشن/خاموش می‌کند (برای همهٔ کاربران، در دیتابیس)؛ مقدار تنظیم‌نشده = پیش‌فرض کد.
   ترتیب/نمایش ستون‌ها همچنان برای هر کاربر جداست. هر جدول جدید با dentikTable خودکار اینجا هم قابل تنظیم است. */
let TABLE_SETTINGS = {};
const DT_SEEN = {};
const TABLE_REGISTRY = [
  ['activities','فعالیت‌ها','فرایندها'], ['protocolsBank','پروتکل‌ها','فرایندها'], ['appForms','فرم‌ها','فرایندها'], ['checklists','چک‌لیست‌ها','فرایندها'],
  ['tasks','تسک‌ها','تسک‌ها'], ['meetings','جلسات','جلسات'], ['meetingTasks','تسک‌های جلسه','جلسات'], ['branding','برندبوک','برندینگ'], ['segments','بخش‌بندی مشتریان','برندینگ'],
  ['ads','تبلیغات','بازاریابی'], ['campaigns','کمپین‌ها','بازاریابی'],
  ['mkLeads','فرصت‌ها (آزمایشی)','بازاریابی'], ['mkNotes','یادداشت‌ها (آزمایشی)','بازاریابی'], ['mkCampaigns','کمپین‌ها (آزمایشی)','بازاریابی'], ['mkAds','تبلیغات (آزمایشی)','بازاریابی'], ['mkChannels','کانال‌ها (آزمایشی)','بازاریابی'], ['mkAttribution','منبع مشتریان (آزمایشی)','بازاریابی'], ['sales','فروش‌ها','فروش'], ['persons_lead','لیدها','شخص'], ['persons_customer','مشتریان','شخص'], ['persons_supplier','تأمین‌کنندگان','شخص'], ['employees','کارمندان','شخص'], ['productCategories','دسته‌بندی محصولات','محصول'], ['finTxns_receipt','دریافت','مالی'], ['finTxns_payment','پرداخت','مالی'], ['finTxns_transfer','انتقال','مالی'], ['finCheques','چک‌ها','مالی'], ['invPurchases','خریدها','خرید و انبار'], ['invStock','موجودی کالا','خرید و انبار'], ['invMoves','گردش‌ها','خرید و انبار'], ['invProfit','سود کالاها','خرید و انبار'], ['finAccounts','حساب‌ها','مالی'], ['finPersons','مانده اشخاص','مالی'], ['products','محصولات','فروش'],
  ['services','خدمات','خدمات'], ['feedback-review','تیکت — در حال بررسی','تیکت'], ['feedback-in_progress','تیکت — در حال انجام','تیکت'], ['feedback-done','تیکت — انجام‌شده','تیکت'], ['feedback-cancelled','تیکت — ردشده','تیکت'],
  ['roles','نقش‌ها','تنظیمات'], ['users','کاربرها','تنظیمات'], ['businessUnits','واحدها','تنظیمات'], ['mktChannels','کانال‌ها','تنظیمات'], ['adTypes','روش‌های تبلیغات','تنظیمات'],
];
/* [کلید، عنوان کامل در فرم، عنوان کوتاه ستون در فهرست جدول‌ها] */
const TABLE_FEATURES = [ ['add','دکمهٔ افزودن','افزودن'], ['views','انتخاب حالت نمایش (لیست / کانبان / تقویم)','حالت نمایش'], ['search','جست‌وجو','جست‌وجو'],
  ['sort','مرتب‌سازی با کلیک روی سرستون','مرتب‌سازی'], ['filter','فیلترهای ستونی','فیلتر'], ['columns','تنظیم ستون‌ها (نمایش/ترتیب)','ستون‌ها'], ['export','پرینت و خروجی (PDF / Excel)','خروجی'],
  ['paging','صفحه‌بندی','صفحه‌بندی'], ['clip','سه‌نقطه برای متن بلند','سه‌نقطه'] ];
function tableCfg(key, name, dflt){ const c = TABLE_SETTINGS[key]; return (c && c[name]!==undefined && c[name]!==null && c[name]!=='') ? c[name] : dflt; }
async function loadTableSettings(){
  try{ const rows = await api('table_settings_list'); TABLE_SETTINGS = {}; (rows||[]).forEach(r=>{ try{ TABLE_SETTINGS[r.table_key] = JSON.parse(r.config||'{}')||{}; }catch(e){} }); }
  catch(e){}
}
function tablesRegistryList(){
  const known = TABLE_REGISTRY.map(([key,label,section])=>({key,label,section}));
  Object.keys(DT_SEEN).filter(k=>!known.some(t=>t.key===k)).forEach(k=>known.push({key:k, label:k, section:'سایر'}));
  return known;
}
function settingsTablesHtml(){
  const on = (t, f)=> tableCfg(t.key, f, true)!==false;
  const mark = v => v? '<span style="color:var(--ink)">✓</span>' : '<span style="color:var(--ink-faint)">—</span>';
  const cols = [
    { id:'label', label:'جدول', align:'right', strong:true, sort:t=>t.label, filter:true, text:t=>t.label, cell:t=>t.label },
    { id:'section', label:'بخش', width:110, sort:t=>t.section, filter:true, text:t=>t.section, cell:t=>t.section },
    ...TABLE_FEATURES.map(([f,l,short])=>({ id:f, label:short, width:90, cell:t=>mark(on(t,f)) })),
    { id:'pageSize', label:'ردیف در صفحه', width:110, cell:t=>`<span class="num">${fmtNum(tableCfg(t.key,'pageSize',20))}</span>` },
  ];
  return { tools:dtToolsHtml('tablesSettings', cols), body:`${dentikTable('tablesSettings', { cols, list:tablesRegistryList(), emptyText:'جدولی نیست', rowClick:t=>`openTableSettingsForm('${t.key}')` })}
    ${tableSettingsFormHtml()}` };
}
function openTableSettingsForm(key){ state.tableSettingsKey = key; render(); }
function closeTableSettingsForm(){ state.tableSettingsKey = null; render(); }
function tableSettingsFormHtml(){
  const key = state.tableSettingsKey; if(!key) return '';
  const t = tablesRegistryList().find(x=>x.key===key) || {key, label:key};
  const pageSize = +tableCfg(key,'pageSize',20), clipW = +tableCfg(key,'clipWidth',0);
  return stdFormHtml({ entity:'جدول', isEdit:true, name:t.label, width:460, onSave:'saveTableSettingsForm()', onClose:'closeTableSettingsForm', body:`
    <div class="field"><label>امکانات</label>
      ${TABLE_FEATURES.map(([f,l])=>`<label class="ts-row"><input type="checkbox" id="ts-${f}" ${tableCfg(key,f,true)!==false?'checked':''}/> ${l}</label>`).join('')}
    </div>
    <div class="sf-row">
      <div class="field"><label>ردیف در هر صفحه (پیش‌فرض)</label><select id="ts-pageSize">${[10,20,50,100].map(n=>`<option value="${n}" ${pageSize===n?'selected':''}>${faDigits(n)}</option>`).join('')}</select></div>
      <div class="field"><label>عرض متن قبل از سه‌نقطه</label><select id="ts-clipWidth">${[[0,'پیش‌فرض (۲۶۰)'],[160,'۱۶۰'],[200,'۲۰۰'],[320,'۳۲۰'],[420,'۴۲۰']].map(([v,l])=>`<option value="${v}" ${clipW===v?'selected':''}>${l}</option>`).join('')}</select></div>
    </div>` });
}
async function saveTableSettingsForm(){
  const key = state.tableSettingsKey; if(!key) return;
  const config = {};
  TABLE_FEATURES.forEach(([f])=>{ if(!document.getElementById('ts-'+f).checked) config[f] = false; });
  const ps = +document.getElementById('ts-pageSize').value; if(ps!==20) config.pageSize = ps;
  const cw = +document.getElementById('ts-clipWidth').value; if(cw) config.clipWidth = cw;
  try{
    await api('table_settings_save', {method:'POST', body:{key, config}});
    TABLE_SETTINGS[key] = config;
    Object.values(state.tableStates||{}).forEach(st=>{ st.userPageSize = false; });
    showToast('تنظیمات جدول ثبت شد');
    closeTableSettingsForm();
  }catch(e){ alert(e.message||'خطا در ثبت'); }
}
/* اعداد همهٔ جدول‌ها فارسی نمایش داده می‌شوند؛ جز ستون‌های عنوان/نام (مثل عنوان محصول) که همان‌طور که ثبت شده می‌مانند.
   ستونی که باید دست‌نخورده بماند: keepDigits:true (یا شناسهٔ title/name/label/product/products/username). */
const DT_KEEP_DIGIT_COLS = /^(title|name|label|product|products|username)$/;
function dtDigits(c, html){
  if(html===null || html===undefined) return html;
  if(c.keepDigits || (c.keepDigits!==false && DT_KEEP_DIGIT_COLS.test(c.id))) return html;
  return String(html).replace(/(^|>)([^<]+)/g, (m, a, t)=> a + t.replace(/&#?\w+;|[0-9]/g, x=> x.length>1 ? x : faDigits(x)));
}
/* فیلتر پیش‌فرض جدول‌ها (با «پاک کردن فیلترها» برداشته می‌شود) */
const DT_DEFAULT_FILTERS = { finAccounts:{ status:'active' } };
function getTableState(key){
  if(!state.tableStates) state.tableStates = {};
  if(!state.tableStates[key]) state.tableStates[key] = { page:1, pageSize:/^feedback-/.test(key) ? 100 : 20, sortCol:null, sortDir:'asc', filters:Object.assign({}, DT_DEFAULT_FILTERS[key]||{}) };
  return state.tableStates[key];
}
function tableSetSort(key, col){
  const st = getTableState(key);
  if(st.sortCol===col) st.sortDir = st.sortDir==='asc'?'desc':'asc';
  else { st.sortCol = col; st.sortDir = 'asc'; }
  st.page = 1;
  render();
}
function tableSetPage(key, page){ getTableState(key).page = page; render(); }
function tableSetPageSize(key, size){ const st=getTableState(key); st.pageSize=+size; st.userPageSize=true; st.page=1; render(); }
function paginateList(key, list){
  const st = getTableState(key);
  if(!st.userPageSize) st.pageSize = +tableCfg(key, 'pageSize', 20) || 20;
  const totalPages = Math.max(1, Math.ceil(list.length / st.pageSize));
  st.page = Math.min(Math.max(1, st.page), totalPages);
  const start = (st.page-1)*st.pageSize;
  return { pageItems: list.slice(start, start+st.pageSize), totalPages, page: st.page, pageSize: st.pageSize, total: list.length };
}
/* صفحه‌بندی استاندارد: اولین · قبلی · حداکثر ۵ شمارهٔ اطراف صفحهٔ جاری · بعدی · آخرین (go = p => 'js') */
function pagerHtml(page, totalPages, go){
  if(totalPages<=1) return '';
  const WIN = 3;
  let from = Math.max(1, page - Math.floor(WIN/2)), to = Math.min(totalPages, from + WIN - 1);
  from = Math.max(1, to - WIN + 1);
  const chev = (pts, two) => `<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${two? `<polyline points="${pts[0]}"/><polyline points="${pts[1]}"/>` : `<polyline points="${pts}"/>`}</svg>`;
  const nav = (p, title, icon, off) => `<button type="button" class="pg-btn pg-nav" title="${title}" ${off?'disabled':`onclick="${go(p)}"`}>${icon}</button>`;
  let nums = '';
  for(let p=from; p<=to; p++) nums += `<button type="button" class="pg-btn ${p===page?'active':''}" ${p===page?'aria-current="page"':`onclick="${go(p)}"`}>${faDigits(p)}</button>`;
  return `<div class="dt-pages">
    ${nav(1, 'اولین صفحه', chev(['6 6 12 12 6 18','12 6 18 12 12 18'], true), page<=1)}
    ${nav(page-1, 'صفحهٔ قبلی', chev('9 6 15 12 9 18'), page<=1)}
    ${from>1? '<span class="pg-gap">…</span>' : ''}${nums}${to<totalPages? '<span class="pg-gap">…</span>' : ''}
    ${nav(page+1, 'صفحهٔ بعدی', chev('15 6 9 12 15 18'), page>=totalPages)}
    ${nav(totalPages, 'آخرین صفحه', chev(['18 6 12 12 18 18','12 6 6 12 12 18'], true), page>=totalPages)}
  </div>`;
}
/* جدولی که کاربر مرتبش نکرده و از قدیمی‌ترین تاریخ شروع می‌شود، «آخرین» اول می‌آید (اولین چیزی که می‌بینید آخرین سند ثبت‌شده است).
   فقط وقتی ستون «تاریخ» دارد و فهرست صعودی آمده؛ جدول‌های دفتر/کاردکس (مانده‌ی جاری) و فهرست‌های مرتب‌شدهٔ دلخواه دست نمی‌خورند. */
const DT_NO_AUTOSORT = /ledger|cardex|kardex|statement|journalLines|calendar|shift|attendance|pivot|budget/i;
/* کلید مرتب‌سازی تاریخ: ارقام فارسی/لاتین، با / یا - ، و روز/ماه یک‌رقمی هم درست مقایسه می‌شود (۱۴۰۵/۸/۲ بعد از ۱۴۰۵/۸/۱۰ نمی‌افتد) */
const dtDateKey = v => { const p = toLatinDigits(String(v==null ? '' : v)).replace(/<[^>]*>/g, ' ').split(/\D+/).filter(Boolean); if(p.length===1 && /^\d{8,12}$/.test(p[0])) return p[0].padEnd(12, '0'); return p.length >= 3 ? p[0].padStart(4, '0') + p[1].padStart(2, '0') + p[2].padStart(2, '0') + (p[3]||'').padStart(2, '0') + (p[4]||'').padStart(2, '0') : ''; };
function dtAutoDesc(key, list, getters){
  const g0 = getters.date || getters.at; if(!g0 || list.length < 2 || DT_NO_AUTOSORT.test(key)) return list;
  if(['bal', 'run', 'balance', 'running'].some(k=>getters[k] && !getters[k]._auto)) return list;
  const g = r => dtDateKey(g0(r));
  const a = g(list[0]), b = g(list[list.length - 1]);
  if(!a || !b || !(a < b)) return list;
  return list.slice().sort((x, y)=>{ const va = g(x), vb = g(y); return va < vb ? 1 : va > vb ? -1 : 0; });
}
function sortList(key, list, getters){
  const st = getTableState(key);
  if(!st.sortCol || !getters[st.sortCol]) return dtAutoDesc(key, list, getters);
  const dir = st.sortDir==='asc'?1:-1;
  const getter = getters[st.sortCol];
  return list.slice().sort((a,b)=>{
    const va=getter(a)||'', vb=getter(b)||'';
    if(va<vb) return -1*dir; if(va>vb) return 1*dir; return 0;
  });
}
function closeAllDropdownsGlobal(){
  let changed = false;
  ['mkKindOpen','adsMenuOpenId','meetingsMenuOpenId','personsMenuOpenId','productsMenuOpenId','salesMenuOpenId','tasksMenuOpenId','runAssigneeOpenIdx','fieldPickerOpen','fieldMultiOpen','tkStOpen'].forEach(k=>{
    if(state[k]!==null && state[k]!==undefined){ state[k]=null; changed=true; }
  });
  if(state.protoDraft){ Object.values(state.protoDraft).forEach(d=>{ if(d.pickerOpen || d.editing){ d.pickerOpen=false; d.editing=false; if(d.autoSave){ d.title=d.origTitle; d.protocolId=d.origProtocolId; } changed=true; } }); }
  Object.keys(state).forEach(k=>{
    if(k.endsWith('DateMenuOpen') && state[k]){ state[k]=false; changed=true; }
  });
  if(state.dtColMenu){ state.dtColMenu=null; changed=true; }
  if(state.dtMoreMenu){ state.dtMoreMenu=null; changed=true; }
  if(state.sfShare){ state.sfShare=null; changed=true; }
  if(state.sfMore){ state.sfMore=null; changed=true; }
  if(state.docLinks){ state.docLinks=null; changed=true; }
  if(state.sfStatusOpen){ state.sfStatusOpen=null; changed=true; }
  if(state.dtFilterMenu){ state.dtFilterMenu=null; changed=true; }
  if(state.pgSelectOpen){ state.pgSelectOpen=null; changed=true; }
  if(state.calViewMenuOpen){ state.calViewMenuOpen=false; changed=true; }
  if(state.calDatePickerOpen){ state.calDatePickerOpen=false; changed=true; }
  if(state.myTasksFilterMenuOpen){ state.myTasksFilterMenuOpen=false; changed=true; }
  if(state.dashOptionsOpen){ state.dashOptionsOpen=false; changed=true; }
  if(state.ymOpen){ state.ymOpen=null; changed=true; }
  if(state.mobileUserMenuOpen){ state.mobileUserMenuOpen=false; changed=true; }
  if(state.sidebarUserMenuOpen){ state.sidebarUserMenuOpen=false; changed=true; }
  document.querySelectorAll('[id^="sale-item-"][id$="-combo"]').forEach(el=>{ if(el.style.display==='block') el.style.display='none'; });
  document.querySelectorAll('[id^="cc-"][id$="-combo"]').forEach(el=>{ if(el.style.display==='block') el.style.display='none'; });
  if(changed) render();
}
document.addEventListener('click', closeAllDropdownsGlobal);
/* فرم فروش: Enter = خانهٔ بعدی؛ در جست‌وجوی محصول/مشتری، Enter اولین مورد پیدا‌شده را انتخاب می‌کند */
document.addEventListener('keydown', e=>{
  if(e.key!=='Enter' || e.shiftKey || e.isComposing) return;
  const t = e.target, form = t && t.closest && t.closest('.sf[data-sf="closeSaleModal"]');
  if(!form || t.tagName!=='INPUT') return;
  e.preventDefault();
  const m = t.id.match(/^sale-item-(\d+)-search$/);
  if(m){ const first = document.querySelector(`#sale-item-${m[1]}-combo-list button`); const combo = document.getElementById(`sale-item-${m[1]}-combo`);
    if(first && combo && combo.style.display==='block'){ first.click(); return; } }
  if(t.id==='cc-sale-search'){ const first = document.querySelector('#cc-sale-combo-list button'); const combo = document.getElementById('cc-sale-combo');
    if(first && combo && combo.style.display==='block'){ first.click(); } }
  const all = [...form.querySelectorAll('.sf-body input:not([type=hidden]):not([disabled]), .sf-body select:not([disabled]), .sf-body textarea, .sf-body .pg-ctl')].filter(el=>el.offsetParent!==null);
  const i = all.indexOf(t); if(i>=0 && all[i+1]) all[i+1].focus();
}, true);
/* داخل فرم‌ها کلیک به document نمی‌رسد (.modal انتشار را متوقف می‌کند)؛ پس منوهای باز را در فاز capture می‌بندیم */
document.addEventListener('mousedown', e=>{
  document.querySelectorAll('[id$="-combo"]').forEach(el=>{ if(el.style.display==='block' && !(el.parentElement && el.parentElement.contains(e.target))) el.style.display = 'none'; });
}, true);
/* پنل فیلتر جدول: کلیک روی هر جای خالی خود پنل (کنار منوی گزینه‌ها) منوی باز را می‌بندد؛ نیازی به کلیک دوباره روی همان ردیف نیست */
document.addEventListener('click', e=>{
  const t = e.target;
  if(!state.pgSelectOpen || !t || !t.closest || !t.closest('.dt-filterpanel')) return;
  if(t.closest('.pg-inline-menu') || t.closest('[onclick*="togglePgSelect"]')) return;
  state.pgSelectOpen = null; render();
}, true);
document.addEventListener('click', e=>{
  const t = e.target;
  if(!t || !t.closest || !t.closest('.modal')) return;
  if(t.closest('.row-menu-panel, [id$="-combo"], [onclick*="oggle"], [onfocus*="open"], [onfocus*="show"]')) return;
  setTimeout(closeAllDropdownsGlobal, 0);
}, true);
/* برچسبِ فیلد چندخطی وقتی متن دارد پنهان می‌شود (کلاس fi-filled) */
function fiMark(t){ const f = t.parentElement; if(f && f.classList.contains('field') && f.firstElementChild && f.firstElementChild.tagName==='LABEL') f.classList.toggle('fi-filled', !!t.value); }
document.addEventListener('input', e=>{ if(e.target && e.target.tagName==='TEXTAREA') fiMark(e.target); }, true);
/* زیرتب‌ها هم‌راستای راست تب‌های بالا (کنار عنوان صفحه) */
function pgAlignSubtabs(){
  const t = document.querySelector('.pg-head3.pg-1r .pg-tabsbar-1r'), sub = document.querySelector('.pg-subtabs');
  if(!sub) return;
  if(!t){ sub.style.paddingRight = ''; return; }
  const off = Math.max(0, Math.round(sub.getBoundingClientRect().right - t.getBoundingClientRect().right));
  sub.style.paddingRight = off + 'px';
}
function fiMarkAll(){ document.querySelectorAll('.tf-clean .field > label + textarea').forEach(fiMark); }
function positionRowMenuPanels(){
  fiMarkAll(); pgAlignSubtabs(); if(typeof ipFitAll==='function') ipFitAll();
  document.querySelectorAll('body > .row-menu-panel').forEach(p=>p.remove());
  document.querySelectorAll('.row-menu-panel').forEach(panel=>{
    const btnId = panel.getAttribute('data-btn-id');
    const btn = btnId ? document.getElementById(btnId) : null;
    if(!btn) return;
    /* گزینه‌های یک فیلتر داخل پنل فیلتر، زیر همان فیلد باز می‌شوند (نه روی فیلترهای دیگر) */
    if(btn.closest('.dt-filterpanel')){ panel.classList.add('pg-inline-menu'); panel.style.visibility = 'visible'; return; }
    document.body.appendChild(panel);
  });
  repositionRowMenuPanels();
}
function repositionRowMenuPanels(){
  document.querySelectorAll('body > .row-menu-panel').forEach(panel=>{
    const btnId = panel.getAttribute('data-btn-id');
    const btn = btnId ? document.getElementById(btnId) : null;
    if(!btn) return;
    const rect = btn.getBoundingClientRect();
    /* فرم تسک: پنجرهٔ مسئول و زمان/تکرار وسط همان فرم باز می‌شوند (نه زیر دکمه که بیرون صفحه می‌رفت) */
    const tkfModal = (panel.classList.contains('tkf-pop') || panel.classList.contains('dt-datepop')) ? btn.closest('.modal.tkf') : null;
    if(tkfModal){
      const mr = tkfModal.getBoundingClientRect(), pw = panel.offsetWidth || 280;
      panel.style.maxHeight = Math.max(200, window.innerHeight - 16) + 'px'; panel.style.overflowY = 'auto';   /* بلندی کامل (فقط اگر از صفحه بلندتر شد اسکرول) */
      const ph = panel.offsetHeight || 200;
      /* افقی روی همان فیلد (لبهٔ راست دکمه)، عمودی وسط فرم */
      let lf = panel.getAttribute('data-align-start') ? rect.left : rect.right - pw; lf = Math.min(Math.max(mr.left + 8, lf), mr.right - pw - 8); lf = Math.max(4, lf);
      panel.style.left = lf + 'px'; panel.style.top = Math.max(8, Math.min(mr.top + (mr.height - ph)/2, window.innerHeight - ph - 8)) + 'px';
      panel.style.right = 'auto'; panel.style.visibility = 'visible'; return;
    }
    /* منوهای نوار جدول (فیلتر، ستون‌ها، اشتراک‌گذاری) و گزینه‌های داخل پنل فیلتر همیشه رو به پایین باز می‌شوند */
    const tableAlign = panel.getAttribute('data-align-table'), down = !!tableAlign || !!btn.closest('.dt-filterpanel') || !!panel.getAttribute('data-down');   /* data-down: همیشه زیر فیلد باز می‌شود (نه گاهی بالا و گاهی پایین) */
    let top = rect.bottom + 4;
    if(down){ panel.style.maxHeight = Math.max(160, window.innerHeight - 16) + 'px'; panel.style.overflowY = 'auto'; const ph0 = panel.offsetHeight || 100; if(top + ph0 > window.innerHeight - 8) top = Math.max(8, window.innerHeight - ph0 - 8); }   /* تا جای ممکن کامل باز شود؛ اگر زیر دکمه جا نبود بالاتر می‌آید و فقط در صورت بلندتر بودن از صفحه اسکرول می‌خورد */
    if(down && btn.closest('.dt-filterpanel')){ panel.style.minWidth = '0'; panel.style.width = Math.max(rect.width, 150) + 'px'; panel.style.boxSizing = 'border-box'; }
    const panelHeight = panel.offsetHeight || 100;
    if(!down && top + panelHeight > window.innerHeight) top = rect.top - panelHeight - 4;
    if(top < 4) top = 4;
    const panelWidth = panel.offsetWidth || 110;
    /* راست‌به‌چپ: لبهٔ راست منو با لبهٔ راست دکمه (data-align-start = لبهٔ چپ)؛ data-align-table: لبهٔ راست/چپ خود جدول */
    const card = tableAlign ? (btn.closest('.dt-card, .pv-card') || btn.closest('.dt-wrap')) : null, cr = card ? card.getBoundingClientRect() : rect;
    const alignForm = panel.getAttribute('data-align-form') ? btn.closest('.modal') : null;   /* منوی سربرگ فرم: لبهٔ چپ منو = لبهٔ چپ خود فرم */
    let left = alignForm ? alignForm.getBoundingClientRect().left + 10 : tableAlign==='right' ? cr.right - panelWidth : tableAlign==='left' ? cr.left : panel.getAttribute('data-align-start') ? rect.left : rect.right - panelWidth;
    if(left + panelWidth > window.innerWidth) left = window.innerWidth - panelWidth - 4;
    if(left < 4) left = 4;
    panel.style.top = top + 'px';
    panel.style.left = left + 'px';
    panel.style.right = 'auto';
    panel.style.visibility = 'visible';
  });
}
document.addEventListener('scroll', ()=>{ if(document.querySelector('body > .row-menu-panel')) repositionRowMenuPanels(); }, true);
function toggleRowMenu(key, id){ state[key] = state[key]===id ? null : id; render(); }
function openProtocolEditor(id){
  state.protocolEditActivityId = id;
  const a = ACTIVITIES.find(x=>x.id===id);
  const items = a ? docSections(a).items : [];
  state.protoDraft = {};
  items.forEach(s=>{
    const initTitle = protoNameFor(s);
    state.protoDraft[s.id] = { protocolId: s.protocolId||'', title: initTitle, pickerOpen:false, origTitle: initTitle, origProtocolId: s.protocolId||'' };
  });
  render();
}
function closeProtocolEditor(){ state.protocolEditActivityId = null; state.protoDraft = null; render(); }
function openProtoPicker(secId){
  const d = state.protoDraft[secId];
  if(!d || d.pickerOpen) return;
  d.pickerOpen = true;
  render();
}
function editProtoTitle(secId){
  const d = state.protoDraft[secId]; if(!d) return;
  d.editing = true; d.pickerOpen = true;
  render();
  const el = document.getElementById('proto-title-'+secId);
  if(el){ el.focus(); el.select(); }
}
function doneProtoTitle(secId, cancel){
  const d = state.protoDraft[secId]; if(!d) return;
  d.editing = false; d.pickerOpen = false;
  if(cancel){ d.title = d.origTitle; d.protocolId = d.origProtocolId; }
  if(!cancel && d.autoSave) commitAutoProto(secId); else render();
}
function setProtoTitle(secId, v){
  const d = state.protoDraft[secId]; if(!d) return;
  d.title = v; d.protocolId = '';
  render();
}
function protoMatches(secId){
  const d = state.protoDraft[secId]; if(!d) return [];
  const q = (d.title||'').trim();
  return PROTOCOLS.filter(p=>!q || p.title.includes(q));
}
function pickProtoBank(secId, protoId){
  const d = state.protoDraft[secId]; const p = protocolById(protoId);
  if(!d || !p) return;
  d.protocolId = protoId; d.title = p.title; d.pickerOpen = false; d.editing = false;
  if(d.autoSave){ commitAutoProto(secId); return; }
  render();
  const ed = document.querySelector(`.proto-ed[data-sec-id="${secId}"]`);
  if(ed) ed.innerHTML = p.body;
}
/* هر فرایند: اگر مرحله دارد هر مرحله یک بخش است، وگرنه خود فعالیت تنها بخش است (بدون عنوان «مرحله») */
function docSections(a){
  if(!a.parentId && a.type==='process'){
    const st = sortedSteps(a.id);
    if(st.length) return { titled:true, items:[a, ...st] };
  }
  return { titled:false, items:[a] };
}
function isMultiStageProcess(a){ return !a.parentId && a.runMode==='staged' && sortedSteps(a.id).length>0; }
function openProcessAggregateView(id, kind){
  state.processAggView = {id, kind};
  if(kind==='protocol'){
    state.protoDraft = {};
    sortedSteps(id).forEach(s=>{ const t = protoNameFor(s); state.protoDraft[s.id] = { protocolId:s.protocolId||'', title:t, pickerOpen:false, origTitle:t, origProtocolId:s.protocolId||'', autoSave:true }; });
  }
  render();
}
function closeProcessAggregateView(){ state.processAggView = null; if(!state.protocolEditActivityId) state.protoDraft = null; render(); }
/* نمای کلی چندمرحله‌ای دکمهٔ ذخیره ندارد: انتخاب/نام‌گذاری پروتکل هر مرحله همان لحظه ذخیره می‌شود */
async function commitAutoProto(secId){
  const d = state.protoDraft && state.protoDraft[secId];
  const s = ACTIVITIES.find(x=>x.id===secId);
  if(!d || !s || !d.autoSave) return;
  const title = (d.title||'').trim();
  if(!title || (d.protocolId===d.origProtocolId && title===d.origTitle)){ d.title = d.origTitle; d.protocolId = d.origProtocolId; render(); return; }
  try{
    const resolved = d.protocolId ? { protocolId:d.protocolId, protocol:'' } : await resolveProtocolSave('', title, activityProtocol(s));
    await saveActivityApi(activityToSaveBody(s, resolved));
    await loadActivities();
    d.origTitle = d.title = title; d.origProtocolId = d.protocolId = resolved.protocolId;
    showToast('پروتکل مرحله به‌روزرسانی شد');
  }catch(e){ alert(e.message||'خطا در ثبت پروتکل'); d.title = d.origTitle; d.protocolId = d.origProtocolId; }
  render();
}
function protoNameFor(s){ const linked = s.protocolId ? protocolById(s.protocolId) : null; return linked ? linked.title : s.title; }
/* نمای مراحل یک فرایند چندمرحله‌ای: هر مرحله با پروتکل/چک‌لیست/فرم خودش — کلیک = همان فرم استاندارد آن موجودیت */
function processAggregateViewModalHtml(){
  const v = state.processAggView;
  if(!v) return '';
  const a = ACTIVITIES.find(x=>x.id===v.id);
  if(!a) return '';
  const steps = sortedSteps(a.id);
  const titleMap = { protocol:'پروتکل مراحل', checklist:'چک‌لیست مراحل', fields:'فرم مراحل' };
  const row = st=>{
    let val, onclick, has;
    if(v.kind==='protocol'){ const p = protocolById(st.protocolId); has = !!(p || st.protocol); val = p? p.title : (st.protocol? 'پروتکل قدیمی (بدون عنوان)' : ''); onclick = `closeProcessAggregateView();openProtocolFor({type:'activity', id:${st.id}})`; }
    else if(v.kind==='checklist'){ const c = checklistById(st.checklistId); const n = checklistItems(st).length; has = !!n; val = c? `${c.title} (${fmtNum(n)} مورد)` : (n? `${fmtNum(n)} مورد` : ''); onclick = `closeProcessAggregateView();openChecklistFor({type:'activity', id:${st.id}})`; }
    else { const n = activityFormFields(st).length; has = !!n; val = n? `${fmtNum(n)} فیلد` : ''; onclick = `closeProcessAggregateView();openFieldBuilder(${st.id})`; }
    return `<div class="sf-link-row" onclick="${onclick}">
      <span class="sf-link-ico" style="${has?'':'opacity:.35'}">${v.kind==='fields'? ICO.form : LINK_KIND[v.kind].icon()}</span>
      <span class="sf-link-lbl">${st.title}</span>
      <span class="sf-link-val">${val || '<span style="color:var(--ink-faint)">— ندارد</span>'}</span>
    </div>`;
  };
  return stdFormHtml({ entity:titleMap[v.kind], isEdit:true, name:a.title, width:560, readOnly:true, onClose:'closeProcessAggregateView', body:`
    ${steps.map(row).join('') || '<div style="color:var(--ink-faint)">این فرایند مرحله‌ای ندارد</div>'}` });
}
function docHead(isSelf, title, idx){
  if(isSelf) return '';
  return `${idx===1?'<div class="doc-big">مراحل فرایند</div>':''}<div class="doc-sec-title">${title}</div>`;
}
document.addEventListener('focusin', e=>{ if(e.target && e.target.classList && e.target.classList.contains('proto-ed')) window._lastProtoEd = e.target; });
/* متن چسبانده‌شده در ویرایشگر: فقط ساختار (بولد، فهرست، عنوان، جدول، لینک) می‌ماند؛ فونت/رنگ/اندازهٔ مبدأ حذف می‌شود تا فونت خود نرم‌افزار اعمال شود */
function sanitizePastedHtml(html){
  const KEEP = {P:1,DIV:1,BR:1,B:1,STRONG:1,I:1,EM:1,U:1,UL:1,OL:1,LI:1,H1:1,H2:1,H3:1,H4:1,TABLE:1,THEAD:1,TBODY:1,TR:1,TD:1,TH:1,A:1,HR:1,BLOCKQUOTE:1};
  const DROP = {SCRIPT:1,STYLE:1,META:1,LINK:1,TITLE:1,XML:1,HEAD:1,IMG:1,svg:1,SVG:1};
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const clean = node=>{
    Array.from(node.childNodes).forEach(ch=>{
      if(ch.nodeType===8){ ch.remove(); return; }
      if(ch.nodeType!==1) return;
      let tag = ch.tagName.toUpperCase();
      /* Google Docs کل متن را در <b style="font-weight:normal"> می‌پیچد: پررنگ نیست؛ بازشده می‌شود */
      if((tag==='B' || tag==='STRONG') && /font-weight:\s*(normal|[1-4]00)\b/i.test(ch.getAttribute('style')||'')){ clean(ch); while(ch.firstChild) ch.parentNode.insertBefore(ch.firstChild, ch); ch.remove(); return; }
      /* پررنگ و کجِ ثبت‌شده با استایل (Word و Docs) به B و I تبدیل می‌شود؛ فونت و اندازهٔ منبع کنار گذاشته می‌شود */
      if(tag==='SPAN'){ const sty = ch.getAttribute('style')||'';
        const bold = /font-weight:\s*(bold|[6-9]00)\b/i.test(sty), ital = /font-style:\s*italic/i.test(sty);
        if(bold || ital){ let w = null; const mk = t=>{ const n = doc.createElement(t); if(w) w.appendChild(n); else w = n; return n; };
          let inner = null; if(bold) inner = mk('b'); if(ital) inner = mk('i');
          while(ch.firstChild) inner.appendChild(ch.firstChild); ch.parentNode.replaceChild(w, ch); clean(w); return; } }
      if(DROP[tag] || tag.indexOf(':')>=0 && !ch.textContent.trim()){ ch.remove(); return; }
      clean(ch);
      if(!KEEP[tag]){ while(ch.firstChild) ch.parentNode.insertBefore(ch.firstChild, ch); ch.remove(); return; }
      Array.from(ch.attributes).forEach(at=>{ if(!(tag==='A' && at.name==='href') && !((tag==='TD'||tag==='TH') && (at.name==='colspan'||at.name==='rowspan'))) ch.removeAttribute(at.name); });
    });
  };
  clean(doc.body);
  return doc.body.innerHTML;
}
document.addEventListener('paste', e=>{
  const ed = e.target && e.target.closest ? e.target.closest('.proto-ed, .pd-proto-ed') : null;
  if(!ed || !e.clipboardData) return;
  const html = e.clipboardData.getData('text/html'), text = e.clipboardData.getData('text/plain');
  e.preventDefault();
  if(html) document.execCommand('insertHTML', false, sanitizePastedHtml(html));
  else document.execCommand('insertText', false, text||'');
});
/* انتخابِ متن داخل ویرایشگر نگه داشته می‌شود تا با کلیک روی منوی اندازه (که فوکوس را می‌گیرد) از دست نرود */
let RT_RANGE = null;
document.addEventListener('selectionchange', ()=>{
  const sel = document.getSelection(); if(!sel || !sel.rangeCount) return;
  const r = sel.getRangeAt(0), host = r.commonAncestorContainer.nodeType===1 ? r.commonAncestorContainer : r.commonAncestorContainer.parentElement;
  const ed = host && host.closest && host.closest('.proto-ed');
  if(ed){ RT_RANGE = r.cloneRange(); window._lastProtoEd = ed; }
});
/* فهرست داخل تیتر ساخته نمی‌شود (بعد از تیتر، موردهای بعدی فهرست اضافه نمی‌شدند): اول بلوک جاری «متن ساده» می‌شود */
function rtListPrep(cmd){
  if(cmd!=='insertUnorderedList' && cmd!=='insertOrderedList') return;
  try{ document.execCommand('defaultParagraphSeparator', false, 'p'); }catch(e){}
  const sel = document.getSelection(); if(!sel || !sel.anchorNode) return;
  const el = sel.anchorNode.nodeType===1 ? sel.anchorNode : sel.anchorNode.parentElement;
  if(el && el.closest && el.closest('h1,h2,h3,h4,h5,h6')) document.execCommand('formatBlock', false, '<P>');
}
function richTextExec(cmd, value){
  const ed = window._lastProtoEd;
  if(!ed || !document.body.contains(ed)) return;
  if(document.activeElement!==ed) ed.focus();
  if(RT_RANGE && ed.contains(RT_RANGE.commonAncestorContainer)){ const sel = document.getSelection(); sel.removeAllRanges(); sel.addRange(RT_RANGE); }
  document.execCommand('styleWithCSS', false, false);
  rtListPrep(cmd);
  document.execCommand(cmd, false, value||null);
}
function protocolDocHtml(a){
  const {titled, items} = docSections(a);
  const secs = Array.from(document.querySelectorAll('.proto-ed'));
  return `<h2>${a.title}</h2>` + items.map((s,idx)=>{
    const el = secs.find(e=>parseInt(e.getAttribute('data-sec-id'),10)===s.id);
    const head = !titled || !s.parentId ? '' : `${idx===1?'<h2>مراحل فرایند</h2>':''}<h3>${s.title}</h3>`;
    return `${head}<div>${el? el.innerHTML : activityProtocol(s)}</div>`;
  }).join('');
}
async function saveProtocolEditor(){
  const a = ACTIVITIES.find(x=>x.id===state.protocolEditActivityId);
  if(!a) return;
  const secs = Array.from(document.querySelectorAll('.proto-ed'));
  try{
    for(const el of secs){
      const secId = parseInt(el.getAttribute('data-sec-id'),10);
      const s = ACTIVITIES.find(x=>x.id===secId);
      if(!s) continue;
      const d = state.protoDraft ? state.protoDraft[secId] : null;
      const text = el.innerHTML;
      const title = (d? d.title : s.title) || s.title;
      const draftProtocolId = d? d.protocolId : (s.protocolId||'');
      const unchanged = d && text===activityProtocol(s) && draftProtocolId===d.origProtocolId && title===d.origTitle;
      if(unchanged) continue;
      const resolved = await resolveProtocolSave(draftProtocolId, title, text);
      await saveActivityApi(activityToSaveBody(s, resolved));
      s.protocolId = resolved.protocolId; s.protocol = resolved.protocol;
    }
    await loadActivities();
    showToast('پروتکل ثبت شد');
    state.protocolEditActivityId = null;
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت پروتکل'); }
}
function printProtocol(){
  const a = ACTIVITIES.find(x=>x.id===state.protocolEditActivityId);
  if(!a) return;
  let area = document.getElementById('print-protocol-area');
  if(!area){ area = document.createElement('div'); area.id = 'print-protocol-area'; document.body.appendChild(area); }
  area.innerHTML = protocolDocHtml(a);
  document.body.classList.add('printing-protocol');
  window.print();
  setTimeout(()=>{ document.body.classList.remove('printing-protocol'); }, 500);
}
function downloadProtocolPdf(){
  const a = ACTIVITIES.find(x=>x.id===state.protocolEditActivityId);
  if(!a) return;
  const style = `<style>li{display:list-item;list-style:disc;margin-right:22px;line-height:2.1}p{margin:0 0 8px;line-height:2.1}h2{font-size:20px;margin:18px 0 8px}h3{font-size:16px;margin:14px 0 6px}*{line-height:2.1}</style>`;
  renderPdfFromHtml(style + protocolDocHtml(a), `پروتکل-${a.title}.pdf`, 'portrait');
}
function richTextToolbarHtml(){
  const tb = 'width:34px;height:34px';
  const sep = '<span style="width:1px;height:22px;background:rgba(0,0,0,.14)"></span>';
  return `<div class="rt-toolbar" style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;border:1px solid var(--border);border-radius:8px;padding:8px;background:#FBFBFB;margin-bottom:14px">
      <select onchange="richTextExec('fontSize', this.value);this.value='3'" title="اندازهٔ متن انتخاب‌شده" style="font-family:inherit;font-size:12px;padding:5px 6px;border:1px solid rgba(0,0,0,.16);border-radius:4px">
        <option value="2">کوچک</option><option value="3" selected>معمولی</option><option value="5">بزرگ</option><option value="7">خیلی بزرگ</option>
      </select>
      <button type="button" class="icon-only-btn" style="${tb};font-weight:900" onmousedown="event.preventDefault()" onclick="richTextExec('bold')">B</button>
      <button type="button" class="icon-only-btn" style="${tb};font-style:italic" onmousedown="event.preventDefault()" onclick="richTextExec('italic')">I</button>
      <button type="button" class="icon-only-btn" style="${tb};text-decoration:underline" onmousedown="event.preventDefault()" onclick="richTextExec('underline')">U</button>
      ${sep}
      <button type="button" class="icon-only-btn" style="${tb}" title="لیست نقطه‌ای" onmousedown="event.preventDefault()" onclick="richTextExec('insertUnorderedList')">•≡</button>
      <button type="button" class="icon-only-btn" style="${tb}" title="لیست شماره‌دار" onmousedown="event.preventDefault()" onclick="richTextExec('insertOrderedList')">1≡</button>
      ${sep}
      <button type="button" class="icon-only-btn" style="${tb}" title="راست‌چین" onmousedown="event.preventDefault()" onclick="richTextExec('justifyRight')">↦</button>
      <button type="button" class="icon-only-btn" style="${tb}" title="وسط‌چین" onmousedown="event.preventDefault()" onclick="richTextExec('justifyCenter')">↔</button>
      <button type="button" class="icon-only-btn" style="${tb}" title="حذف قالب‌بندی" onmousedown="event.preventDefault()" onclick="richTextExec('removeFormat')">Tx</button>
    </div>`;
}
function protoTitleFieldHtml(secId, title){
  const d = state.protoDraft ? state.protoDraft[secId] : null;
  if(!d) return '';
  const q = x=>(x===undefined||x===null?'':String(x)).replace(/"/g,'&quot;');
  const domId = `proto-title-${secId}`;
  if(!d.editing){
    return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
    <div style="font-weight:800;font-size:15px;white-space:nowrap">${title}</div>
    <button type="button" class="proto-chip" title="تغییر یا جست‌وجوی پروتکل" onclick="event.stopPropagation();editProtoTitle(${secId})">${ICO.protocol}<span>${d.title||'بدون پروتکل'}</span></button>
  </div>`;
  }
  return `<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
    <div style="font-weight:800;font-size:15px;white-space:nowrap">${title}</div>
    <div style="position:relative">
      <input type="text" id="${domId}" data-no-value-restore value="${q(d.title)}" autocomplete="off" placeholder="جست‌وجو یا نام پروتکل…"
        class="proto-chip-input"
        onclick="event.stopPropagation()" onfocus="openProtoPicker(${secId})" oninput="setProtoTitle(${secId}, this.value)"
        onkeydown="if(event.key==='Enter'){event.preventDefault();doneProtoTitle(${secId})}else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();doneProtoTitle(${secId},${d.autoSave?'true':'false'})}"/>
      ${d.pickerOpen? `<div class="row-menu-panel" data-btn-id="${domId}" style="visibility:hidden;position:fixed;z-index:500;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);max-height:220px;overflow-y:auto;min-width:200px;padding:4px" onclick="event.stopPropagation()">
        ${protoMatches(secId).map(p=>`<div style="padding:7px 10px;font-size:12.5px;cursor:pointer;border-radius:6px" onclick="pickProtoBank(${secId},'${p.id}')">${p.title}</div>`).join('') || `<div style="padding:7px 10px;font-size:12px;color:var(--ink-faint)">موردی یافت نشد</div>`}
      </div>` : ''}
    </div>
  </div>`;
}
let actStepDragId = null;
function actStepPointerDown(e, id){
  e.preventDefault();
  actStepDragId = id;
  document.addEventListener('pointermove', actStepPointerMove);
  document.addEventListener('pointerup', actStepPointerUp);
}
function actStepPointerMove(e){
  if(actStepDragId===null) return;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if(!el) return;
  const row = el.closest('[data-act-step-id]');
  if(!row) return;
  const targetId = parseInt(row.getAttribute('data-act-step-id'), 10);
  if(targetId===actStepDragId) return;
  const dragged = ACTIVITIES.find(a=>a.id===actStepDragId);
  const target = ACTIVITIES.find(a=>a.id===targetId);
  if(!dragged || !target || dragged.parentId!==target.parentId) return;
  const siblings = sortedSteps(dragged.parentId);
  const fromIdx = siblings.findIndex(s=>s.id===actStepDragId);
  const toIdx = siblings.findIndex(s=>s.id===targetId);
  if(fromIdx<0||toIdx<0) return;
  const [moved] = siblings.splice(fromIdx,1);
  siblings.splice(toIdx,0,moved);
  siblings.forEach((s,idx)=>{ s.stepOrder = idx+1; });
  render();
}
async function actStepPointerUp(){
  document.removeEventListener('pointermove', actStepPointerMove);
  document.removeEventListener('pointerup', actStepPointerUp);
  if(actStepDragId===null) return;
  const dragged = ACTIVITIES.find(a=>a.id===actStepDragId);
  actStepDragId = null;
  render();
  if(!dragged) return;
  const siblings = sortedSteps(dragged.parentId);
  try{ await Promise.all(siblings.map(saveActStepOrder)); }
  catch(e){ showToast('خطا در ثبت ترتیب'); }
}

/* ---- اجرای فرایند (فرم اجرا + سوابق) ---- */
function runReadOnly(){
  return false;
}
function computeStepDone(s){
  /* تیک خود فرم اجرا مقدم است (تسکِ همان مرحله هم با آن بسته می‌شود) */
  if(s.manualDone) return true;
  if(s.delegatedTaskId){ const t = MEETING_ACTIONS.find(x=>x.id===s.delegatedTaskId); return t? t.status==='done' && !t.rejectReason : false; }
  return stepAdvanceMode(s)==='auto' && stepContentComplete(s);
}
/* «رفتن به مرحلهٔ بعد» از تنظیم فرایندِ این مرحله (activities.advance_mode): manual = تیک کاربر، auto = تکمیل فرم و چک‌لیست */
function stepAdvanceMode(s){
  const step = ACTIVITIES.find(x=>x.id===s.id), proc = step && step.parentId ? ACTIVITIES.find(x=>x.id===step.parentId) : null;
  return proc && proc.advanceMode==='auto' ? 'auto' : 'manual';
}
/* همهٔ فیلدهای مرحله مقدار دارند و همهٔ موارد چک‌لیستش تیک خورده؛ مرحلهٔ بدون فیلد و چک‌لیست خودکار تمام نمی‌شود */
function stepContentComplete(s){
  const live = ACTIVITIES.find(x=>x.id===s.id);
  const fields = (s.fields && s.fields.length ? s.fields : (live ? activityFormFields(live) : [])).filter(f=>f.type!=='checklist');
  const items = defChecklist({ checklist: s.checklist || (live ? live.checklist||'' : '') });
  if(!fields.length && !items.length) return false;
  const v = s.fieldValues || {}, checks = Array.isArray(s.checklistDone) ? s.checklistDone : [];
  const filled = f => { const x = v[f.id]; if(f.type==='boolean') return x===true || x===false; if(f.type==='file') return !!(x && x.path);
    if(Array.isArray(x)) return x.filter(Boolean).length>0; return x!==undefined && x!==null && String(x).trim()!==''; };
  return fields.every(filled) && items.every((_, i)=>!!checks[i]);
}
/* «مرحلهٔ بعد» از روی کانبان اجراها (فرایندهای دستی): اولین مرحلهٔ انجام‌نشده تیک می‌خورد */
async function advanceRunLog(logId){
  const log = ACTIVITY_LOGS.find(l=>l.id===logId); if(!log) return;
  const data = runDataOf(log), steps = Array.isArray(data.steps) ? data.steps : [];
  const order = sortedSteps(log.activityId);
  const cur = order.map(st=>steps.find(x=>x.id===st.id)).find(rs=>rs && !computeStepDone(rs));
  if(!cur){ showToast('همهٔ مراحل این اجرا انجام شده'); return; }
  const today = getCurrentPersianYMD();
  cur.manualDone = true; cur.dueYear = today.year; cur.dueMonth = today.month; cur.dueDay = today.day;
  await runStepTaskSync(cur);
  try{
    await logActivityApi({ id:log.id, activityId:log.activityId, date:log.date,
      note:`اجرای فرایند — ${fmtNum(computeRunDoneCount(steps))} از ${fmtNum(steps.length)} مرحله انجام شد`, result:JSON.stringify(Object.assign({}, data, { steps })) });
    ACTIVITY_LOGS = await loadActivityLogs();
    showToast(`«${cur.title}» انجام شد`);
  }catch(e){ showToast('خطا در ثبت اجرا'); }
  render();
}
function computeRunDoneCount(steps){ return steps.filter(computeStepDone).length; }
/* تاریخ شمسی n روز بعد از امروز */
function persianAddDays(n){ const t = new Date(Date.now() + (+n||0)*864e5); return isoToPersianYMD(`${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`); }
function activityToRunStep(s){
  const hasFixedDate = ['on','until','from'].includes(s.scheduleType) && s.schYear && s.schMonth && s.schDay;
  return {
    id:s.id, title:s.title, ownerRoleId:s.ownerRoleId||'', protocol:activityProtocol(s),
    checklist:s.checklist||'', checklistDone:[], fields:activityFormFields(s),
    fieldValues:{}, note:'', manualDone:false,
    ...(()=>{ /* تاریخ ثابت مرحله، وگرنه مهلت (چند روز بعد از امروز = شروع اجرا) */
      if(hasFixedDate) return { dueYear:s.schYear, dueMonth:s.schMonth, dueDay:s.schDay };
      const d = s.dueDays!=='' && s.dueDays!==undefined && s.dueDays!==null ? persianAddDays(+s.dueDays) : null;
      return d ? { dueYear:d.year, dueMonth:d.month, dueDay:d.day } : { dueYear:'', dueMonth:'', dueDay:'' }; })(),
    dueToYear:'', dueToMonth:'', dueToDay:'', assignedUserId:'', delegatedTaskId:null,
  };
}
/* برای فرایندهای «فرم یکجا»: خود فرایند به‌عنوان مرحلهٔ اول (با فیلدهای خودش)، بعد فقط مراحل واقعیِ فرزند (بدون افتادن در بازگشتِ خودِ فرایند وقتی مرحله‌ای ندارد) */
function newUnifiedRunSteps(processId){
  const a = ACTIVITIES.find(x=>x.id===processId);
  if(!a) return [];
  const steps = sortedSteps(processId).map(activityToRunStep);
  steps.forEach(s=>{ if(!s.assignedUserId) s.assignedUserId = s.ownerRoleId || a.ownerRoleId || ''; });
  return [activityToRunStep(a), ...steps];
}
/* تا وقتی اجرا در جریان است پروتکل/چک‌لیست/فرم زنده از تعریف فعالیت خوانده می‌شود؛ بعد از پایان، نسخهٔ ثبت‌شده */
function runStepDef(s){
  const live = state.activityRunStatus==='in_progress' ? ACTIVITIES.find(x=>x.id===s.id) : null;
  const d = live ? { protocol:activityProtocol(live), checklist:live.checklist||'', fields:activityFormFields(live) } : { protocol:s.protocol||'', checklist:s.checklist||'', fields:s.fields||[] };
  /* فرم خدمات: در مرحلهٔ «صدور فاکتور» و «تسویه مالی» فیلد جدا نیست؛ خودِ سند (فاکتور / دریافت) از همان‌جا ساخته یا انتخاب می‌شود (svcStepKind) */
  if(typeof svcStepKind==='function' && svcStepKind(s)) d.fields = (d.fields||[]).filter(f=>!/^sv(in|py)_/.test(String(f.id)));
  return d;
}
function defChecklist(def){ try{ const v = JSON.parse(def.checklist||'[]'); return Array.isArray(v)? v : []; }catch(e){ return []; } }
async function startActivityRun(processId, campaignId, forceNew){
  const inProgress = forceNew ? null : ACTIVITY_LOGS.filter(l=>l.activityId===processId && l.result).map(l=>{
    let d = {}; try{ d = runNormalizeSteps(JSON.parse(l.result||'{}')); }catch(e){}
    return { log:l, data:d };
  }).find(x=>x.data && (x.data.status==='in_progress' || x.data.status==='revisit') && (x.data.campaignId||null)===(campaignId||null));
  if(inProgress){ openActivityRunLog(inProgress.log.id); return; }
  openUnifiedRunDraft(processId, campaignId);
}
function setActivityRunTitle(v){ state.activityRunTitle = v; }
function harvestActivityRunTitle(){
  const el = document.getElementById('tk-run-title');
  if(el) state.activityRunTitle = el.value;
}
/* حذف اجرای فرایند (کمپین، خدمات، …): دسترسی «حذف اجرای فرایند» یا «حذف» فرایندها */
/* بخشِ هر اجرای فرایند (همان قاعدهٔ سرور): فرم خدمات، نظرسنجی، کمپین یا اجرای فرایند */
function runEntityOf(activityId){
  const id = +activityId, is = f => { try{ const p = f(); return !!p && +p.id===id; }catch(e){ return false; } };
  if(is(()=>servicesProcess())) return 'serviceForm';
  if(is(()=>PROCESS_RUN_PAGES.surveys && PROCESS_RUN_PAGES.surveys.getProc())) return 'survey';
  if(is(()=>PROCESS_RUN_PAGES.campaigns.getProc())) return 'campaign';
  return 'run';
}
function canDeleteRun(){ const log = ACTIVITY_LOGS.find(l=>l.id===state.activityRunLogId); return permRow(runEntityOf(state.activityRunModal), 'delete', log); }
function openActivityRunLog(logId){
  const log = ACTIVITY_LOGS.find(l=>l.id===logId);
  if(!log) return;
  let data = {};
  try{ data = runNormalizeSteps(JSON.parse(log.result||'{}')); }catch(e){ data = {}; }
  if(Array.isArray(data)) data = { status:'done', steps:data };
  if(!Array.isArray(data.steps)) data.steps = [];
  data.steps.forEach(s=>{
    if(s.manualDone===undefined) s.manualDone = !!s.done;
    if(s.dueYear===undefined) s.dueYear = '';
    if(s.dueMonth===undefined) s.dueMonth = '';
    if(s.dueDay===undefined) s.dueDay = '';
    if(s.assignedUserId===undefined) s.assignedUserId = '';
    if(s.delegatedTaskId===undefined) s.delegatedTaskId = null;
    if(!s.fieldValues) s.fieldValues = {};
    if(!Array.isArray(s.checklistDone)) s.checklistDone = [];
  });
  ACTIVITY_RUN_STEPS = data.steps;
  state.activityRunModal = log.activityId;
  state.activityRunLogId = logId;
  state.activityRunStatus = data.status || 'done';
  state.activityRunCampaignId = data.campaignId||null;
  state.activityRunSaleIds = Array.isArray(data.saleIds) ? data.saleIds : [];
  state.activityRunTitle = data.title||'';
  state.activityRunIsDraft = false;
  const [ly,lm,ld] = (log.date||'').split('-');
  state.activityRunStartDate = { year:ly||'', month:lm||'', day:ld||'' };
  render();
}
function closeActivityRunModal(){
  state.activityRunModal=null; state.activityRunCampaignId=null; state.activityRunLogId=null; state.activityRunStatus=null; state.activityRunStartDate=null; state.activityRunTitle=null; state.activityRunIsDraft=null;
  state.actRunProtocolIdx=null; state.actRunChecklistIdx=null; state.actRunFormIdx=null; state.actRunDueDateIdx=null;
  ACTIVITY_RUN_STEPS=[]; render();
}
async function persistActivityRun(statusOverride){
  harvestActivityRunTitle();
  const status = statusOverride || state.activityRunStatus || 'in_progress';
  const d = state.activityRunStartDate || getCurrentPersianYMD();
  const doneCount = computeRunDoneCount(ACTIVITY_RUN_STEPS);
  try{
    const body = {
      id: state.activityRunLogId, activityId: state.activityRunModal,
      date: `${d.year}-${d.month}-${d.day}`,
      note: `اجرای فرایند — ${fmtNum(doneCount)} از ${fmtNum(ACTIVITY_RUN_STEPS.length)} مرحله انجام شد`,
      result: JSON.stringify({ status, campaignId: state.activityRunCampaignId||null, title: state.activityRunTitle||'', steps: ACTIVITY_RUN_STEPS, ...(state.activityRunSaleIds && state.activityRunSaleIds.length ? { saleIds:state.activityRunSaleIds } : {}) }),
    };
    const r = await logActivityApi(body);
    /* فقط همین اجرا در فهرست به‌روز می‌شود (قبلاً بعد از هر ذخیره کل سوابق فرایندها دوباره گرفته می‌شد و فرم کند می‌شد) */
    const id = r && r.id ? +r.id : state.activityRunLogId, row = { id, activityId:state.activityRunModal, date:body.date, userId: state.authUser ? String(state.authUser.id) : '', note:body.note, result:body.result };
    const i = ACTIVITY_LOGS.findIndex(l=>+l.id===+id);
    if(i>=0) ACTIVITY_LOGS[i] = Object.assign({}, ACTIVITY_LOGS[i], row); else ACTIVITY_LOGS = [row, ...ACTIVITY_LOGS];
    if(!state.activityRunLogId && id) state.activityRunLogId = id;
    return true;
  }catch(e){ showToast('ثبت نشد: ' + (e.message||'خطا در ثبت اجرا')); throw e; }
}
/* تسکی که برای این مرحله ساخته شده (ارجاع یا خودکار) هم‌زمان با تیک مرحله بسته / باز می‌شود تا در تسک‌ها نماند */
async function runStepTaskSync(s){
  const t = s.delegatedTaskId ? MEETING_ACTIONS.find(x=>x.id===+s.delegatedTaskId) : null;
  if(!t) return;
  if(s.manualDone && t.status!=='done') await quickSetActionStatus(t.id, 'done');
  else if(!s.manualDone && t.status==='done') await quickSetActionStatus(t.id, 'in_progress');
}
/* ذخیره‌های پشت‌سرهم اجرا به ترتیب انجام می‌شوند (تیکِ سریع چند مرحله یکدیگر را پاک نمی‌کنند) */
let RUN_SAVE_CHAIN = Promise.resolve();
function queueRunSave(){ RUN_SAVE_CHAIN = RUN_SAVE_CHAIN.then(()=>persistActivityRun()).catch(()=>{}); return RUN_SAVE_CHAIN; }
const persistRunQuiet = () => persistActivityRun().catch(()=>{});
async function toggleUnifiedRunStep(idx){
  const s = ACTIVITY_RUN_STEPS[idx];
  if(!s) return;
  s.manualDone = !s.manualDone;
  if(s.manualDone){
    const today = getCurrentPersianYMD();
    s.dueYear = today.year; s.dueMonth = today.month; s.dueDay = today.day;
  }
  render();
  if(!state.activityRunIsDraft){ await runStepTaskSync(s); await queueRunSave(); render(); }
}
function setActivityRunStepNote(idx, value){
  if(runReadOnly()) return;
  ACTIVITY_RUN_STEPS[idx].note = value;
  persistRunQuiet();
}
function toggleRunAssigneeMenu(idx){ state.runAssigneeOpenIdx = state.runAssigneeOpenIdx===idx ? null : idx; render(); }
function setRunStepAssigneeUser(idx, userId){
  const s = ACTIVITY_RUN_STEPS[idx]; if(!s) return;
  s.assignedUserId = String(userId);
  state.runAssigneeOpenIdx = null;
  if(!state.activityRunIsDraft) persistRunQuiet();
  render();
}
/* ارجاع فقط همین مرحله به‌صورت یک تسک برای مسئولش؛ از آن به بعد انجام‌شدن مرحله از وضعیت همان تسک خوانده می‌شود */
async function referRunStep(idx){
  const s = ACTIVITY_RUN_STEPS[idx]; if(!s) return;
  if(s.delegatedTaskId && !s.blocked){ openActionDetail(s.delegatedTaskId); return; }
  if(s.blocked){ s.delegatedTaskId = null; }
  const u = s.assignedUserId ? APP_USERS.find(x=>String(x.id)===String(s.assignedUserId)) : null;
  if(!u){ alert('ابتدا مسئول این مرحله را انتخاب کنید.'); return; }
  if(!await dkConfirm(`مرحلهٔ «${s.title}» به‌صورت تسک به ${u.fullName} ارجاع شود؟`)) return;
  if(state.activityRunIsDraft){
    await startDraftActivityRun();
    if(state.activityRunIsDraft) return;
  }
  const proc = ACTIVITIES.find(x=>x.id===state.activityRunModal);
  const runTitle = state.activityRunTitle || (proc? proc.title : '');
  const def = runStepDef(s);
  const due = s.dueDay ? {year:s.dueYear, month:s.dueMonth, day:s.dueDay} : getCurrentPersianYMD();
  try{
    const res = await saveMeetingActionApi({
      originType:'activity_process', sourceActivityId:s.id, meetingId:null, processId:null, krId:null,
      department: proc? proc.department : null, title: runTitle? `${s.title} — ${runTitle}` : s.title, description:'', protocol:def.protocol||'',
      kpi:'', ownerId:u.id, observerId: state.authUser? state.authUser.id : null, stepOrder:null,
      scheduleType:'on', schYear:due.year, schMonth:due.month, schDay:due.day, weekday:'', monthDay:'', schTime:'', status:'pending',
    });
    s.delegatedTaskId = Number(res.id);
    s.manualDone = false; s.blocked = false; s.rejected = '';
    await persistActivityRun();
    await loadMeetingActions();
    showToast(`به ${u.fullName} ارجاع شد`);
    render();
  }catch(e){ showToast(e.message||'خطا در ارجاع'); }
}
function referredTask(s){ return s && s.delegatedTaskId ? MEETING_ACTIONS.find(x=>String(x.id)===String(s.delegatedTaskId)) || null : null; }
function runStepAssigneeHtml(idx, s){
  const u = s.assignedUserId ? APP_USERS.find(x=>String(x.id)===String(s.assignedUserId)) : null;
  const btnId = `run-assignee-btn-${idx}`;
  const open = state.runAssigneeOpenIdx===idx && !s.delegatedTaskId;
  return `<div style="position:relative;display:inline-flex;align-items:center">
    <button type="button" id="${btnId}" class="icon-only-btn" title="مسئول" style="width:${u?'auto':'24px'};height:24px;border-radius:${u?'12px':'50%'};padding:${u?'0 8px':'0'};gap:5px;font-size:11px" onclick="event.stopPropagation();${s.delegatedTaskId?'':`toggleRunAssigneeMenu(${idx})`}">${ICO.user}${u?`<span>${u.fullName}</span>`:''}</button>
    ${open? `<div class="row-menu-panel" data-btn-id="${btnId}" style="visibility:hidden;position:fixed;z-index:500;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);padding:6px;min-width:170px;max-height:220px;overflow-y:auto" onclick="event.stopPropagation()">
      ${APP_USERS.filter(x=>x.active).map(x=>`<div style="padding:7px 10px;font-size:12.5px;border-radius:6px;cursor:pointer" onclick="setRunStepAssigneeUser(${idx},${x.id})">${x.fullName}</div>`).join('') || `<div style="padding:7px 10px;font-size:12px;color:var(--ink-faint)">کاربری یافت نشد</div>`}
    </div>` : ''}
  </div>`;
}

/* ---- فیلدهای فرم: مشترک بین فرم اجرا و صفحهٔ تسک ---- */
function taskFormData(t){
  if(!t._fd){
    try{ t._fd = JSON.parse(t.formData||'{}') || {}; }catch(e){ t._fd = {}; }
    if(!t._fd.fieldValues) t._fd.fieldValues = {};
    if(!Array.isArray(t._fd.checklistDone)) t._fd.checklistDone = [];
    if(!t._fd.note) t._fd.note = '';
    if(!t._fd.noteUpdatedAt) t._fd.noteUpdatedAt = '';
  }
  return t._fd;
}
async function persistTaskForm(t){
  const json = JSON.stringify(taskFormData(t));
  try{ await api('meeting_action_form_save', {method:'POST', body:{id:t.id, formData:json}}); t.formData = json; }
  catch(e){ showToast('خطا در ثبت فرم'); }
}
async function saveTaskNote(id, value){
  const t = MEETING_ACTIONS.find(x=>x.id===id);
  if(!t) return;
  const fd = taskFormData(t);
  if(fd.note===value) return;
  fd.note = value;
  const today = getCurrentPersianYMD();
  fd.noteUpdatedAt = fmtDateShort(today.day, today.month, today.year);
  await persistTaskForm(t);
  render();
}
function fieldCtx(scope, ref){
  if(scope==='xf'){ const b = XF_BUF[ref]; return b ? { values:b.values, checks:b.checks, readOnly:false, save:()=>{ b.dirty = true; return Promise.resolve(); } } : null; }
  if(scope==='task'){
    const t = MEETING_ACTIONS.find(x=>x.id===ref);
    if(!t) return null;
    const d = taskFormData(t);
    return { values:d.fieldValues, checks:d.checklistDone, readOnly:t.status==='done' || !taskCap('report'), save:()=>persistTaskForm(t) };
  }
  const s = ACTIVITY_RUN_STEPS[ref];
  if(!s) return null;
  if(!s.fieldValues) s.fieldValues = {};
  if(!Array.isArray(s.checklistDone)) s.checklistDone = [];
  return { values:s.fieldValues, checks:s.checklistDone, readOnly:runReadOnly(), save:()=> state.activityRunIsDraft ? Promise.resolve() : persistRunQuiet() };
}
function setFieldVal(scope, ref, fid, v, rerender){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  c.values[fid] = v; c.save(); if(rerender) render();
}
function fieldPickerHtml(ref_, v, list, label, addFn, pickFn, profiled){
  const open = state.fieldPickerOpen===ref_;
  const domId = 'fp-input-'+ref_.replace(/[^A-Za-z0-9]/g,'_');
  const query = state.fieldPickerQuery||'';
  const items = list.filter(x=>!query || srchMatch(x.name, query)).slice(0, 60);
  const q = x=>(x===undefined||x===null?'':String(x)).replace(/"/g,'&quot;');
  /* اشخاص (مشتری، کارمند، تأمین‌کننده): بعد از انتخاب، شمارهٔ تماس ریز و کلیک‌پذیر جلوی فیلد است و پروفایل را باز می‌کند */
  const pr = profiled && v && !open && typeof CUSTOMERS!=='undefined' ? CUSTOMERS.find(x=>!x.mergedInto && (x.name===v || (typeof personLabel==='function' && personLabel(x)===v))) : null;
  const chip = pr ? `<a class="fp-chip num" title="باز کردن پروفایل" onclick="event.stopPropagation();openCustomerProfile(${pr.id})">${pr.phone ? faDigits(pr.phone) : 'پروفایل'}</a>` : '';
  return `<div style="position:relative">${chip}
    <input id="${domId}" data-no-value-restore type="text" value="${open?q(query):q(v)}" placeholder="جست‌وجو یا انتخاب ${label}…" autocomplete="off"
      onclick="event.stopPropagation()" onfocus="openFieldPicker(${ref_})" oninput="setFieldPickerQuery(this.value)"/>
    ${open? `<div class="row-menu-panel" data-btn-id="${domId}" data-align-end="1" style="visibility:hidden;position:fixed;z-index:500;background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.14);max-height:240px;overflow-y:auto;min-width:220px;padding:4px" onclick="event.stopPropagation()">
      ${addFn? `<div style="display:flex;align-items:center;gap:8px;padding:7px 8px;cursor:pointer;border-radius:6px" onclick="${addFn}(${ref_})">
        <span style="width:20px;height:20px;border-radius:50%;background:#111;color:#fff;display:flex;align-items:center;justify-content:center;font-size:13px;flex:none">+</span>
        <span style="font-size:12.5px;font-weight:700">افزودن ${label}</span>
      </div>` : ''}
      ${items.map(x=>`<div style="padding:7px 10px;font-size:12.5px;cursor:pointer;border-radius:6px" onclick="${pickFn}(${ref_},'${q(x.name)}')">${x.name}${x.sub ? ` <span class="cc-ph-r num">${x.sub}</span>` : ''}</div>`).join('') || (query? `<div style="padding:7px 10px;font-size:12px;color:var(--ink-faint)">موردی یافت نشد</div>` : '')}
    </div>` : ''}
  </div>`;
}
function openFieldPicker(scope, ref, fid){
  const key = `'${scope}',${ref},'${fid}'`;
  if(state.fieldPickerOpen===key) return;
  state.fieldPickerOpen = key;
  state.fieldPickerQuery = '';
  render();
}
let FP_TIMER = 0;
function setFieldPickerQuery(v){ state.fieldPickerQuery = v; clearTimeout(FP_TIMER); FP_TIMER = setTimeout(render, 150); }
function pickEntityFieldValue(scope, ref, fid, name){ setFieldVal(scope, ref, fid, name, false); state.fieldPickerOpen = null; render(); }
function openCustomerModalForField(scope, ref, fid){
  state.customerModalForField = {scope, ref, fid};
  state.fieldPickerOpen = null;
  openCustomerModal(false);
}
function openTechPersonForField(scope, ref, fid){   /* افزودن کارشناس فنیِ تازه = ثبت یک شخص (پیش‌فرض تأمین‌کننده) و انتخابش */
  state.customerModalForField = {scope, ref, fid};
  state.fieldPickerOpen = null;
  openCustomerModal(false, 'supplier');
}
function openProductModalForField(scope, ref, fid){
  state.productModalForFieldTarget = {scope, ref, fid};
  state.fieldPickerOpen = null;
  openProductModal(null);
}
const ENTITY_QUICK_ADD = { customers:'openCustomerModalForField', products:'openProductModalForField', techPersons:'openTechPersonForField' };
function entityFieldPickerHtml(ref_, v, entityKey){
  const e = ENTITY_REGISTRY.find(x=>x.key===entityKey);
  /* فهرست‌های بزرگ (ده‌ها هزار شخص): فقط ۶۰ ردیف هم‌خوان با تایپ ساخته می‌شود، نه همهٔ ردیف‌ها در هر حرف */
  const toks = srchTokens(state.fieldPickerQuery||''), list = [];
  if(e) for(const x of e.list()){ if(x.mergedInto) continue; const nm = String(x[e.nameField]||''); if(!nm) continue; if(toks.length && !srchMatchRow(x, [e.nameField], toks)) continue; list.push({ name:nm, sub: x.phone ? faDigits(x.phone) : '' }); if(list.length >= 60) break; }
  return fieldPickerHtml(ref_, v, list, e?e.label:'', ENTITY_QUICK_ADD[entityKey]||null, 'pickEntityFieldValue', entityKey==='customers' || entityKey==='techPersons');
}
function toggleFieldChk(scope, ref, fid, i){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  if(!Array.isArray(c.values[fid])) c.values[fid] = [];
  c.values[fid][i] = !c.values[fid][i];
  c.save(); render();
}
function toggleFieldChkAll(scope, ref, fid, count){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  const cur = Array.isArray(c.values[fid]) ? c.values[fid] : [];
  const allOn = count>0 && cur.filter(Boolean).length===count;
  c.values[fid] = Array.from({length:count}, ()=>!allOn);
  c.save(); render();
}
function toggleBuiltinChk(scope, ref, i){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  c.checks[i] = !c.checks[i]; c.save(); render();
}
async function uploadField(scope, ref, fid, inputEl){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  const file = inputEl.files[0];
  if(!file) return;
  const fd = new FormData();
  fd.append('file', file);
  try{
    const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd });
    const data = await res.json();
    if(!res.ok) throw new Error(data.error || 'خطا در آپلود');
    c.values[fid] = { path:data.path, name:data.name };
    await c.save();
    render();
    showToast('فایل آپلود شد');
  }catch(e){ showToast(e.message||'خطا در آپلود فایل'); }
}
function removeFieldFile(scope, ref, fid){
  const c = fieldCtx(scope, ref); if(!c || c.readOnly) return;
  delete c.values[fid]; c.save(); render();
}
function validateFields(fields, values){
  for(const f of (fields||[])){
    if(!f.required) continue;
    const v = values[f.id];
    if(f.type==='boolean'){ if(v!==true && v!==false) return f.label; }
    else if(f.type==='file'){ if(!v || !v.path) return f.label; }
    else if(f.type==='checklist'){ continue; }
    else if(v===undefined || v===null || String(v).trim()===''){ return f.label; }
  }
  return null;
}
function checkDotHtml(on, size){
  return `<span style="width:${size}px;height:${size}px;border-radius:50%;border:1.5px solid ${on?'#171614':'rgba(0,0,0,.25)'};background:${on?'#171614':'transparent'};display:inline-flex;align-items:center;justify-content:center;flex:none">${on?ICO.checkmark:''}</span>`;
}
function checklistBlockHtml(scope, ref, items, checks, readOnly){
  return items.map((it,i)=>`<div class="tk-chk">
    <button type="button" ${readOnly?'disabled':''} onclick="toggleBuiltinChk('${scope}',${ref},${i})" style="border:none;background:none;padding:0;cursor:${readOnly?'default':'pointer'}">${checkDotHtml(!!checks[i],22)}</button>
    <div style="flex:1;${checks[i]?'color:var(--ink-faint);text-decoration:line-through':''}">${it.text}</div>
  </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px">موردی ثبت نشده</div>`;
}
/* «انتخاب از لیست» با «امکان انتخاب همه»: چندانتخابی، با ردیف «همه» که همهٔ گزینه‌ها را یکجا انتخاب/لغو می‌کند */
function multiSelectFieldHtml(scope, ref, f, v, readOnly){
  const opts = fieldOptionsOf(f);
  const vals = Array.isArray(v) ? v.filter(x=>typeof x==='string') : (v ? [String(v)] : []);
  const allOn = opts.length>0 && opts.every(o=>vals.includes(o));
  const label = !vals.length ? '' : allOn ? `همه (${fmtNum(opts.length)})` : vals.length<=3 ? vals.join('، ') : `${fmtNum(vals.length)} مورد انتخاب‌شده`;
  if(readOnly) return `<div style="font-size:13.5px">${label||'—'}</div>`;
  const key = `${scope}|${ref}|${f.id}`;
  const btnId = 'fm-btn-'+key.replace(/[^A-Za-z0-9]/g,'_');
  const open = state.fieldMultiOpen===key;
  const q = (state.fieldMultiQuery||'').trim();
  const ref_ = `'${scope}',${ref},'${f.id}'`;
  const rows = opts.map((o,i)=>({o,i})).filter(x=>!q || x.o.includes(q));
  return `<div style="position:relative">
    <button type="button" id="${btnId}" class="fm-trigger" onclick="event.stopPropagation();toggleFieldMultiMenu('${key}')">
      <span style="${label?'':'color:#ADADA7;font-size:11.5px'}">${label||'انتخاب کنید…'}</span>
      <svg viewBox="0 0 10 6" width="10" height="6" fill="none" stroke="#888" stroke-width="1.6" stroke-linecap="round"><path d="M1 1l4 4 4-4"/></svg>
    </button>
    ${open? `<div class="row-menu-panel fm-panel" data-btn-id="${btnId}" data-align-end="1" style="visibility:hidden" onclick="event.stopPropagation()">
      ${opts.length>8? `<input type="text" id="${btnId}-q" data-no-value-restore class="fm-search" placeholder="جست‌وجو…" value="${q.replace(/"/g,'&quot;')}" oninput="setFieldMultiQuery(this.value)"/>` : ''}
      ${opts.length && f.selectAll? `<div class="fm-row fm-all" onclick="toggleFieldMultiAll(${ref_})">${checkDotHtml(allOn,18)}<span>همه</span></div>` : ''}
      ${rows.map(x=>`<div class="fm-row" onclick="toggleFieldMultiValue(${ref_},${x.i})">${checkDotHtml(vals.includes(x.o),18)}<span>${x.o}</span></div>`).join('') || `<div style="padding:7px 10px;font-size:12px;color:var(--ink-faint)">موردی یافت نشد</div>`}
    </div>` : ''}
  </div>`;
}
function toggleFieldMultiMenu(key){
  state.fieldMultiOpen = state.fieldMultiOpen===key ? null : key;
  state.fieldMultiQuery = '';
  render();
  const el = document.getElementById('fm-btn-'+key.replace(/[^A-Za-z0-9]/g,'_')+'-q'); if(el) el.focus();
}
function setFieldMultiQuery(v){
  state.fieldMultiQuery = v; render();
  const el = document.getElementById('fm-btn-'+String(state.fieldMultiOpen||'').replace(/[^A-Za-z0-9]/g,'_')+'-q');
  if(el){ el.focus(); el.setSelectionRange(v.length, v.length); }
}
function fieldMultiDef(scope, ref, fid){
  let fields = [];
  if(scope==='task'){ const t = MEETING_ACTIONS.find(x=>x.id===ref); if(t) fields = taskDefinition(t).fields; }
  else { const s = ACTIVITY_RUN_STEPS[ref]; if(s) fields = runStepDef(s).fields; }
  return fields.find(f=>f.id===fid) || null;
}
function toggleFieldMultiValue(scope, ref, fid, i){
  const c = fieldCtx(scope, ref), f = fieldMultiDef(scope, ref, fid);
  if(!c || c.readOnly || !f) return;
  const o = fieldOptionsOf(f)[i]; if(o===undefined) return;
  const cur = Array.isArray(c.values[fid]) ? c.values[fid].filter(x=>typeof x==='string') : (c.values[fid] ? [String(c.values[fid])] : []);
  c.values[fid] = cur.includes(o) ? cur.filter(x=>x!==o) : [...cur, o];
  c.save(); render();
}
function toggleFieldMultiAll(scope, ref, fid){
  const c = fieldCtx(scope, ref), f = fieldMultiDef(scope, ref, fid);
  if(!c || c.readOnly || !f) return;
  const opts = fieldOptionsOf(f);
  const cur = Array.isArray(c.values[fid]) ? c.values[fid] : [];
  c.values[fid] = opts.length && opts.every(o=>cur.includes(o)) ? [] : opts.slice();
  c.save(); render();
}
function moneyInput(el){ const n = parseFa(el.value); el.value = n ? n.toLocaleString('fa-IR') : ''; }
/* «تعمیرکار / کارشناس فنی» فقط از بین اشخاص ثبت‌شده (کارمند یا تأمین‌کننده) انتخاب می‌شود؛ تایپ آزاد ندارد (حتی اگر تعریف قدیمی فرایند هنوز متن ساده باشد) */
const TECH_FIELD_RE = /^\s*(تعمیر\s?کار|کارشناس فنی)\s*$/;
function fieldHtml(scope, ref, f, v, readOnly){
  if(f && (f.type==='short_text' || !f.type) && TECH_FIELD_RE.test(f.label||'')) f = Object.assign({}, f, { type:'select', optionsSource:'techPersons' });
  const label = `${f.label}${f.required? ' <span style="color:var(--red)">*</span>' : ''}`;
  const q = (x)=>(x===undefined||x===null?'':String(x)).replace(/"/g,'&quot;');
  const cls = 'full';
  const ref_ = `'${scope}',${ref},'${f.id}'`;
  let inner;
  if(f.type==='long_text') inner = `<textarea ${readOnly?'disabled':''} onblur="setFieldVal(${ref_},this.value)" style="min-height:84px">${v||''}</textarea>`;
  else if(f.type==='number') inner = `<input type="text" inputmode="decimal" value="${q(faDigits(toLatinDigits(v)))}" ${readOnly?'disabled':''} oninput="faDigitsInput(this)" onblur="setFieldVal(${ref_},toLatinDigits(this.value).replace(/٫/g,'.'))"/>`;
  else if(f.type==='date') inner = readOnly
      ? `<div style="font-size:13.5px">${v||'—'}</div>`
      : dateFilterDropdownHtml(`fd_${scope}_${ref}_${f.id}`, { single:true, label:v||'انتخاب تاریخ', onPick:(from)=>{ setFieldVal(scope, ref, f.id, from?fmtDateShort(from.day,from.month,from.year):'', false); } });
  else if(f.type==='date_range') inner = readOnly
      ? `<div style="font-size:13.5px">${v||'—'}</div>`
      : dateFilterDropdownHtml(`fd_${scope}_${ref}_${f.id}`, { label:v||'انتخاب بازه', onPick:(from,to)=>{ if(from && to){ const a=fmtDateShort(from.day,from.month,from.year), b=fmtDateShort(to.day,to.month,to.year); setFieldVal(scope, ref, f.id, a===b?a:`${a} - ${b}`, false); } else { setFieldVal(scope, ref, f.id, '', false); } } });
  else if(f.type==='money') inner = `<input type="text" inputmode="numeric" value="${v?moneyIn(parseFa(v)):''}" ${readOnly?'disabled':''} oninput="moneyInput(this)" onblur="setFieldVal(${ref_},String(moneyOut(this.value)||''))"/>`;   /* فیلد مبلغ فرایند: ذخیره تومان، ورود و نمایش به واحد نمایش */
  else if(f.type==='select' && (f.selectAll || f.multi)) inner = multiSelectFieldHtml(scope, ref, f, v, readOnly);
  else if(f.type==='select' && f.optionsSource) inner = readOnly
      ? `<div style="font-size:13.5px">${v||'—'}</div>`
      : entityFieldPickerHtml(ref_, v, f.optionsSource);
  else if(f.type==='select') inner = `<select ${readOnly?'disabled':''} onchange="setFieldVal(${ref_},this.value)" style="font-family:inherit">
      <option value="">— انتخاب کنید —</option>
      ${(f.options||[]).map(o=>`<option value="${q(o)}" ${v===o?'selected':''}>${o}</option>`).join('')}</select>`;
  else if(f.type==='boolean') inner = `<div style="display:flex;gap:6px">
      <button type="button" class="chip-filter ${v===true?'active':''}" ${readOnly?'disabled':''} onclick="setFieldVal(${ref_},true,true)">بله</button>
      <button type="button" class="chip-filter ${v===false?'active':''}" ${readOnly?'disabled':''} onclick="setFieldVal(${ref_},false,true)">خیر</button></div>`;
  else if(f.type==='checklist'){
    const checked = Array.isArray(v) ? v : [];
    const opts = fieldOptionsOf(f);
    const selectAllRow = f.selectAll ? `<div class="tk-chk" style="padding:6px 2px;font-size:13px">
        <button type="button" ${readOnly?'disabled':''} onclick="toggleFieldChkAll(${ref_},${opts.length})" style="border:none;background:none;padding:0;cursor:${readOnly?'default':'pointer'}">${checkDotHtml(opts.length>0 && checked.filter(Boolean).length===opts.length,20)}</button>
        <div style="font-weight:700">انتخاب همه</div></div>` : '';
    inner = selectAllRow + (opts.map((o,i)=>`<div class="tk-chk" style="padding:6px 2px;font-size:13px">
        <button type="button" ${readOnly?'disabled':''} onclick="toggleFieldChk(${ref_},${i})" style="border:none;background:none;padding:0;cursor:${readOnly?'default':'pointer'}">${checkDotHtml(!!checked[i],20)}</button>
        <div style="${checked[i]?'color:var(--ink-faint);text-decoration:line-through':''}">${o}</div></div>`).join('') || `<div style="color:var(--ink-faint);font-size:12.5px">موردی تعریف نشده</div>`);
  }
  else if(f.type==='file') inner = v&&v.path
      ? `<div style="display:flex;align-items:center;gap:8px;font-size:12.5px"><a href="${v.path}" target="_blank">${v.name}</a>${readOnly?'':`<button type="button" class="icon-only-btn" style="width:24px;height:24px" onclick="removeFieldFile(${ref_})">${ICO.trash}</button>`}</div>`
      : `<input type="file" ${readOnly?'disabled':''} onchange="uploadField(${ref_},this)"/>`;
  else inner = `<input type="text" value="${q(v)}" ${readOnly?'disabled':''} onblur="setFieldVal(${ref_},this.value)"/>`;
  return `<div class="field ${cls}"><label>${label}</label>${inner}</div>`;
}
function formGridHtml(scope, ref, fields, values, readOnly){
  return `<div class="tk-grid">${fields.map(f=>fieldHtml(scope, ref, f, values[f.id], readOnly)).join('')}</div>`;
}

async function finishActivityRun(){
  ACTIVITY_RUN_STEPS.forEach(s=>{
    const def = runStepDef(s);
    if(s.delegatedTaskId){
      const t = MEETING_ACTIONS.find(x=>x.id===s.delegatedTaskId);
      if(t){ const d = taskFormData(t); s.fieldValues = JSON.parse(JSON.stringify(d.fieldValues)); s.checklistDone = d.checklistDone.slice(); }
    }
    s.protocol = def.protocol; s.checklist = def.checklist; s.fields = def.fields;
  });
  for(const s of ACTIVITY_RUN_STEPS){
    const missing = validateFields(s.fields, s.fieldValues);
    if(missing){ alert(`مرحلهٔ «${s.title}» — فیلد «${missing}» اجباری است.`); return; }
  }
  state.activityRunStatus = 'done';
  await persistActivityRun('done');
  showToast('وضعیت: انجام‌شده');
  render();
  return true;
}
async function setActivityRunStatus(v){
  if(v==='done'){ const ok = await finishActivityRun(); if(!ok) render(); return; }
  state.activityRunStatus = v;
  await persistActivityRun(v);
  showToast('وضعیت: '+(ACTION_STATUS_LABEL[v]||RUN_STATUS_EXTRA[v]||v));
  render();
}
function setRunStepDueDate(idx, from){
  const s = ACTIVITY_RUN_STEPS[idx];
  if(!s) return;
  s.dueYear = from?from.year:''; s.dueMonth = from?from.month:''; s.dueDay = from?from.day:'';
  if(!state.activityRunIsDraft) persistRunQuiet();
  render();
}
function openActRunStepProtocol(idx){ state.actRunProtocolIdx = idx; render(); }
function closeActRunStepProtocol(){ state.actRunProtocolIdx = null; render(); }
function protocolHtml(p){ p = p||''; return /<[a-z][\s\S]*>/i.test(p) ? p : p.replace(/\n/g,'<br>'); }
function actRunStepProtocolModalHtml(){
  if(state.actRunProtocolIdx===null || state.actRunProtocolIdx===undefined) return '';
  const s = ACTIVITY_RUN_STEPS[state.actRunProtocolIdx];
  if(!s) return '';
  const def = runStepDef(s);
  const act = ACTIVITIES.find(x=>x.id===(s.id||state.activityRunModal));
  const linked = act && act.formId ? formProtocols('cf:'+act.formId).filter(p=>p.id!==act.protocolId) : [];
  const parts = [...(def.protocol? [{title:'', body:def.protocol}] : []), ...linked];
  return stdFormHtml({ entity:'پروتکل', isEdit:true, name:'', width:560, readOnly:true, onClose:'closeActRunStepProtocol', body:`<div class="tf-note">${s.title}</div>
      <div class="tk-proto" style="max-height:55vh;overflow-y:auto">${parts.map((p,i)=>`${i>0?'<hr style="border:none;border-top:1px solid var(--border);margin:14px 0">':''}${parts.length>1 && p.title? `<div style="font-weight:800;margin-bottom:6px">${p.title}</div>` : ''}${protocolHtml(p.body)}`).join('') || '<span style="color:var(--ink-faint)">بدون پروتکل</span>'}</div>` });
}
function unifiedRunStepBlockHtml(idx, s, opts){
  opts = opts || {};
  const def = runStepDef(s);
  const items = defChecklist(def);
  const task = opts.isHeader ? null : referredTask(s);
  const appF = !opts.isHeader && s && ACTIVITIES.find(x=>x.id===s.id), appForm = appF && appF.appForm ? APP_STEP_FORMS.find(f=>f.key===appF.appForm) : null;
  const fieldsHtml = appForm
    ? `<div class="run-appform"><button type="button" class="btn" onclick="${appForm.open}">${ICO.plus}<span>${appForm.title}</span></button></div>`
    : task
    ? (def.fields.length ? formGridHtml('task', task.id, def.fields, taskFormData(task).fieldValues, true) : '')
    : def.fields.length
    ? formGridHtml('run', idx, def.fields, s.fieldValues||{}, false)
    : (opts.showNoteFallback ? `<textarea class="run-note" onblur="setActivityRunStepNote(${idx},this.value)" placeholder="یادداشت این اجرا…">${s.note||''}</textarea>` : '');
  const checklistHtml = task ? checklistBlockHtml('task', task.id, items, taskFormData(task).checklistDone, true) : checklistBlockHtml('run', idx, items, s.checklistDone||[], false);
  /* مثل فرم آزمایشی: پروتکل جمع‌شده، بعد فرم با نام «فرم + نام فرایند/مرحله» (بی فرم = یادداشت)، چک‌لیست فقط اگر دارد */
  const checks = task ? taskFormData(task).checklistDone : (s.checklistDone||[]), nDone = items.filter((x, i)=>checks[i]).length;
  const formTitle = def.fields.length ? `فرم ${opts.isHeader ? runShortLabel(state.activityRunModal) : s.title}` : 'یادداشت';
  const blocks = `${runProtoBlock(s.id, def.protocol)}
    ${fieldsHtml ? `<div class="bp-block"><div class="bp-bh">${formTitle}</div>${fieldsHtml}</div>` : ''}
    ${items.length ? `<div class="bp-block"><div class="bp-bh">چک‌لیست <span class="num">${fmtNum(nDone)}/${fmtNum(items.length)}</span></div>${checklistHtml}</div>` : ''}`;
  if(opts.isHeader){
    return `<div style="padding:0 0 6px">${blocks}</div>`;
  }
  const stepDone = computeStepDone(s);
  const tickHtml = task
    ? `<span class="desk-check ${stepDone?'done':''}" title="وضعیت از تسک ارجاع‌شده خوانده می‌شود" style="cursor:default">${stepDone?ICO.checkmark:''}</span>`
    : `<span class="desk-check ${s.manualDone?'done':''}" title="${s.manualDone?'برگرداندن':'انجام شد'}" style="cursor:pointer" onclick="toggleUnifiedRunStep(${idx})">${s.manualDone?ICO.checkmark:''}</span>`;
  const dueLabel = s.dueDay ? fmtDateShort(s.dueDay, s.dueMonth, s.dueYear) : '';
  const canRefer = perm('run.refer') && state.activityRunStatus==='in_progress';
  const referHtml = task
    ? `<button type="button" class="icon-only-btn" title="ارجاع‌شده — ${ACTION_STATUS_LABEL[task.status]||''} (مشاهدهٔ تسک)" style="width:24px;height:24px;border-radius:50%;flex:none;background:#111;color:#fff;border-color:#111" onclick="referRunStep(${idx})">${ICO.refer}</button>`
    : (canRefer && !s.manualDone ? `<button type="button" class="icon-only-btn" title="ارجاع این مرحله به‌صورت تسک" style="width:24px;height:24px;border-radius:50%;flex:none" onclick="referRunStep(${idx})">${ICO.refer}</button>` : '');
  const iconsHtml = `<div style="display:flex;align-items:center;gap:6px">
    ${def.protocol? `<button type="button" class="icon-only-btn" title="پروتکل" style="width:24px;height:24px;border-radius:50%;flex:none" onclick="openActRunStepProtocol(${idx})">${ICO.protocol}</button>` : ''}
    ${dateFilterDropdownHtml(`rundue_${idx}`, { single:true, compact:true, title:'زمان انجام', label:dueLabel, labelHasValue:!!s.dueDay, onPick:(from)=>{ setRunStepDueDate(idx, from); } })}
    ${runStepAssigneeHtml(idx, s)}
    ${referHtml}
  </div>`;
  return `<div style="padding:16px 0;border-top:1px solid var(--border)">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px;flex-wrap:wrap">
      <div style="display:flex;align-items:center;gap:8px">
        ${tickHtml}
        ${s.stage ? `<span class="fin-dim num" style="font-size:11px">گام ${fmtNum(s.stage)}</span>` : ''}
        <span style="font-weight:800;font-size:13.5px">${s.title}</span>
        ${s.blocked ? stPill('رد شد','r') : ''}${task && task.ownerId==='0' ? stPill('در صف','a') : ''}
      </div>
      ${iconsHtml}
    </div>
    ${s.blocked && s.rejected ? `<div class="tf-note tf-keep" style="margin:0 0 10px">دلیل رد: ${String(s.rejected).replace(/</g,'&lt;')} — مسئول دیگری انتخاب و دوباره ارجاع دهید.</div>` : ''}
    ${s.returnedNote && !s.manualDone ? `<div class="tf-note tf-keep" style="margin:0 0 10px">برگشت از گام بعد: ${String(s.returnedNote).replace(/</g,'&lt;')}</div>` : ''}
    ${blocks}
  </div>`;
}
function unifiedRunFormHtml(a){
  const isDraft = !!state.activityRunIsDraft;
  const d = state.activityRunStartDate;
  const dateLabel = d? fmtDateShort(d.day,d.month,d.year) : '';
  const header = ACTIVITY_RUN_STEPS[0];
  const headerDef = header ? runStepDef(header) : null;
  const processHasAnyFields = ACTIVITY_RUN_STEPS.some(s=>runStepDef(s).fields.length>0);
  const stepsHtml = ACTIVITY_RUN_STEPS.map((s,idx)=> unifiedRunStepBlockHtml(idx, s, { isHeader: idx===0, showNoteFallback: !processHasAnyFields })).join('');
  const hasProto = (headerDef && headerDef.protocol) || (a.formId && formProtocols('cf:'+a.formId).length);
  const links = hasProto? `<button type="button" class="sf-ico" title="پروتکل" onclick="openActRunStepProtocol(0)">${ICO.protocol}</button>` : '';
  const runName = state.activityRunTitle || dateLabel;
  return stdFormHtml({ entity:a.title, isEdit:!isDraft, name:runName, width:600, links, stayOpen:true,
    status: isDraft ? null : { value:state.activityRunStatus, onchange:'setActivityRunStatus(this.value)' },
    onSave: isDraft? 'startDraftActivityRun()' : 'saveActivityRunForm()', onClose:'closeActivityRunModal',
    onDelete: (!isDraft && state.activityRunLogId && canDeleteRun())? `deleteProcessRun(${state.activityRunLogId})` : null,
    after: actRunStepProtocolModalHtml(), body:`<div class="tk-body-clean" style="padding:0">
      <div class="field"><label>عنوان</label><input id="tk-run-title" value="${(state.activityRunTitle||'').replace(/"/g,'&quot;')}" placeholder="${a.title}" onblur="setActivityRunTitle(this.value)"/></div>
      ${stepsHtml}${typeof svcActionsHtml==='function' ? svcActionsHtml() : ''}</div>` });
}
async function saveActivityRunForm(){
  try{ await persistActivityRun(); showToast('ثبت شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
function activityRunModalHtml(){
  if(!state.activityRunModal) return '';
  const a = ACTIVITIES.find(x=>x.id===state.activityRunModal);
  if(!a) return '';
  return unifiedRunFormHtml(a);
}

/* راست‌کلیک روی ردیف جدول: فرم همان ردیف باز می‌شود و منوی «عملیات» (⋯) سربرگش هم باز است */
document.addEventListener('contextmenu', ev=>{
  const tr = ev.target.closest && ev.target.closest('tr.dt-click[onclick]');
  if(!tr || ev.target.closest('input,textarea,.modal')) return;
  ev.preventDefault();
  const before = new Set([...document.querySelectorAll('[id^="sf-more-"]')].map(b=>b.id));
  tr.click();
  let n = 0;
  const tryOpen = ()=>{
    const btns = [...document.querySelectorAll('[id^="sf-more-"]')].filter(b=>!before.has(b.id));
    const b = btns[btns.length - 1];
    if(b){ if(!state.sfMore) sfToggleMore(b.id.slice(8)); return; }
    if(++n < 20) setTimeout(tryOpen, 100);
  };
  setTimeout(tryOpen, 30);
});
