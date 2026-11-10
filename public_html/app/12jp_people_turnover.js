/* ======================= مالی › گردش اشخاص (ادغام «گردش اشخاص» و «مرور اشخاص») =======================
   لیست اشخاص: شخص · بدهکار · بستانکار · مانده (گردش بازه؛ مانده پایان بازه). نوار حالت «اسناد | اقلام» تعیین می‌کند روی شخص بزنید چه چیزی باز شود:
   اسناد = دفتر اسناد شخص (تاریخ، نوع، شماره، شرح، بدهکار، بستانکار، مانده جاری)؛ اقلام = همان دفتر با شکستن فاکتورها به کالا و تعداد.
   هر دو از یک دفتر کل حساب می‌شوند، پس جمع اقلام همیشه با مانده شخص برابر است (تخفیف و مالیات ردیف جدا دارند). مانده اول دوره = ردیف اول دفتر شخص. */
const RPT_PEOPLE_MODES = [['docs', 'اسناد'], ['items', 'اقلام']];
function rptPeopleBalCell(v){ return `${rptMoney(Math.abs(v))} <span class="fin-dim">${v>0 ? 'بد' : v<0 ? 'بس' : ''}</span>`; }
function rptPeopleTurnoverHtml(){
  const d = state.rptDrill, bar = rptModeHtml('rptPeopleMode', RPT_PEOPLE_MODES), mode = rptMode('rptPeopleMode', RPT_PEOPLE_MODES);
  if(d && d.rep==='person'){
    const pid = +d.id, nm = rptPersonName(pid);
    RPT_MODE_BAR = bar.replace(/;render\(\)/g, ';render()'); RPT_MODE_TITLE = `گردش اشخاص — ${nm}`;
    try{ return mode==='items' ? rptPersonItemsLedgerHtml(pid) : rptPersonLedgerHtml(pid, 'همهٔ اشخاص'); }finally{ RPT_MODE_BAR = ''; RPT_MODE_TITLE = ''; }
  }
  const P = rptPeriod(), list = rptPersons(P.a, P.b).filter(r=>Math.round(r.open) || Math.round(r.debit) || Math.round(r.credit) || Math.round(r.close));
  const types = [['all', 'همه'], ['customer', 'مشتری'], ['supplier', 'تأمین‌کننده'], ['employee', 'کارمند'], ['lead', 'لید']], tl = { customer:'مشتری', supplier:'تأمین‌کننده', employee:'کارمند', lead:'لید' };
  const cols = [
    { id:'name', label:'شخص', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'ptype', label:'نوع', width:90, filter:'select', options:types, match:(r, v)=>rptPType(r.id)===v, sort:r=>rptPType(r.id), text:r=>tl[rptPType(r.id)]||'', cell:r=>tl[rptPType(r.id)]||'—' },
    { id:'side', label:'وضعیت', width:90, filter:'select', options:[['all', 'همه'], ['d', 'بدهکار'], ['c', 'بستانکار'], ['z', 'تسویه']], match:(r, v)=>v==='d' ? Math.round(r.close)>0 : v==='c' ? Math.round(r.close)<0 : !Math.round(r.close), sort:r=>r.close>0 ? 0 : r.close<0 ? 1 : 2, text:r=>Math.round(r.close)>0 ? 'بدهکار' : Math.round(r.close)<0 ? 'بستانکار' : 'تسویه', cell:r=>Math.round(r.close)>0 ? stPill('بدهکار', 'r') : Math.round(r.close)<0 ? stPill('بستانکار', 'g') : stPill('تسویه', 'n') },
    rptMoneyCol('d', 'بدهکار', r=>r.debit), rptMoneyCol('c', 'بستانکار', r=>r.credit),
    { id:'bal', label:'مانده', money:true, sort:r=>r.close, text:r=>Math.round(r.close), cell:r=>rptPeopleBalCell(r.close), total:L=>rptPeopleBalCell(rptSum(L, r=>r.close)) },
  ];
  return rptShell('گردش اشخاص', `${dentikTable('rptPeople', { cols, list, totals:true, paging:true, select:true, emptyText:'شخصی گردش یا مانده ندارد', rowClick:r=>`rptDrill('person',${r.id})` })}
    ${rptNote(`بدهکار و بستانکار = گردش همین بازه؛ مانده = پایان بازه (${rptDate(rptEndKey(P))}) و شامل مانده اول دوره (ردیف اول دفتر هر شخص). بدهکار = باید به ما بپردازد؛ بستانکار = ما باید بپردازیم. روی شخص بزنید: «اسناد» دفتر اسناد او و «اقلام» همان دفتر به تفکیک کالا را باز می‌کند.`)}`, bar);
}
/* دفتر اقلام یک شخص: هر سند فروش/خرید به کالاهایش شکسته می‌شود؛ تخفیف، مالیات و گرد کردن ردیف «تعدیل» می‌گیرند تا جمع با دفتر برابر بماند */
function rptPersonItemsLedgerHtml(pid){
  const P = rptPeriod(), D = personDocRows(pid, P.a, rptEndKey(P)), rows = [];
  rows.push({ isOpen:true, no:'', typ:'مانده اول دوره', what:D.openDoc ? 'شامل سند افتتاحیه' : '', qty:'', debit:Math.max(0, D.open), credit:Math.max(0, -D.open), key:P.a });
  D.rows.forEach(r=>{ const e = r.e, T = Math.round(r.debit - r.credit), typ = PL_TYPE[e.type] || 'سند', no = e.num || '', ref = e.ref || {};
    const push = (what, qty, amt, extra) => rows.push(Object.assign({ e, no, typ, what, qty, debit:amt>0 ? amt : 0, credit:amt<0 ? -amt : 0, key:e.key }, extra||{}));
    let items = [], sref = null, pref = null;
    if(e.kind==='sale') sref = ref; else if(e.kind==='purchase') pref = ref;
    else if(e.kind==='manual' && ref.legacy){ const L = rptLegacySrc(e, pid); if(L && L.kind==='sale') sref = saleById(L.id); else if(L && L.kind==='purchase') pref = (INV.purchases||[]).find(x=>x.id===L.id); }   /* فاکتور منتقل‌شده: اقلام از خود فاکتور */
    if(sref && !sref.warranty && sref.id){ const cfg = saleCfgOf(sref), sg = T<0 ? -1 : 1;
      items = saleItemsFor(sref.id).map(i=>[i.productName || (invProduct(i.productId)||{}).name || 'کالا', Math.abs(i.qty||0), sg*Math.round(Math.abs(saleLineCalc ? (saleLineCalc(i, cfg).base||0) : (i.qty*i.price)))]); }
    else if(pref && pref.id){ const sg = T<0 ? -1 : 1;
      items = invItemsOf(pref.id).map(i=>[i.kind==='stock' ? ((invProduct(i.productId)||{}).name || 'کالا') : catShort((finCat(i.catId)||{}).name || 'هزینه'), Math.abs(i.qty||0), sg*Math.round(Math.abs(invGross(i)))]); }
    if(items.length){ items.forEach(([w, q, a])=>push(w, q, a)); const rest = T - items.reduce((t, x)=>t + x[2], 0); if(rest) push('تخفیف، مالیات و تعدیل', '', rest); }
    else push(e.desc || typ, '', T); });
  let run = 0; rows.forEach(r=>{ run += r.debit - r.credit; r.bal = run; });
  const cols = [
    { id:'date', label:'تاریخ', range:'date', sort:r=>r.isOpen ? 0 : r.key, text:r=>r.isOpen ? '' : rptDate(r.key), cell:r=>r.isOpen ? '—' : `<span class="num">${rptDate(r.key)}</span>` },
    { id:'typ', label:'نوع', filter:true, text:r=>r.typ, cell:r=>r.isOpen ? '<b>مانده اول دوره</b>' : r.typ },
    { id:'no', label:'شماره', sort:r=>+toLatinDigits(r.no||'')||0, text:r=>r.no, cell:r=>r.no ? `<span class="num">${r.no}</span>` : '—' },
    { id:'what', label:'کالا / بابت', align:'right', keepDigits:true, filter:true, text:r=>r.what, cell:r=>r.what || '—' },
    { id:'qty', label:'تعداد', width:80, sort:r=>+r.qty||0, text:r=>String(r.qty), cell:r=>r.qty==='' ? '' : `<span class="num">${fmtNum(r.qty)}</span>` },
    rptMoneyCol('debit', 'بدهکار', r=>r.debit), rptMoneyCol('credit', 'بستانکار', r=>r.credit),
    { id:'bal', label:'مانده', text:r=>r.bal, cell:r=>rptPeopleBalCell(r.bal) },
  ];
  return rptShell(`گردش اشخاص — ${rptPersonName(pid)}`, `${dentikTable('rptPersonItemsLedger', { cols, list:rows, totals:true, paging:true, emptyText:'در این بازه گردشی نیست', rowClick:r=>r.isOpen ? `rptOpenRowClick(${pid})` : rptEntryOpen(r.e, pid) })}
    ${rptNote(`مانده پایان بازه: ${rptPeopleBalCell(D.close)}. اقلام فاکتورها با تخفیف و مالیات (ردیف «تعدیل») جمع می‌شوند تا مانده با دفتر برابر باشد.`)}`, rptBack('همهٔ اشخاص'));
}
/* ثبت: «گردش اشخاص» جای «بدهکار و بستانکار» می‌نشیند و «مرور اشخاص» برداشته می‌شود */
(function(){
  if(typeof RPT_ITEM!=='undefined' && RPT_ITEM.debtors){ RPT_ITEM.debtors = RPT_ITEM.debtors.slice(); RPT_ITEM.debtors[1] = 'گردش اشخاص'; RPT_ITEM.debtors[3] = rptPeopleTurnoverHtml; }
  if(typeof RPT_TABS!=='undefined'){ const t = RPT_TABS.find(x=>x[0]==='treasury'); if(t) t[2] = t[2].filter(x=>x!=='personItems'); }
  if(typeof RPT_GROUPS!=='undefined' && RPT_GROUPS.treasury){ const G = RPT_GROUPS.treasury; G.items = G.items.filter(it=>it[0]!=='personItems').map(it=>it[0]==='debtors' ? Object.assign(it.slice(), { 1:'گردش اشخاص', 3:rptPeopleTurnoverHtml }) : it); }
})();
