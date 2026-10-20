/* ======================= گزارش‌های مالی › مرور حساب‌ها (گروه · کل · معین · تفصیلی) =======================
   چهار تب، هر کدام یک جدول تخت فقط از همان سطح. با زدن روی یک ردیف، آن سطح «انتخاب» می‌شود و سطح‌های دیگر فقط ردیف‌های مرتبط با آن را نشان می‌دهند
   (کل ← فقط معین‌ها و تفصیلی‌های زیرش؛ تفصیلی ← فقط معین، کل و گروه‌هایی که او در آن‌ها گردش دارد). انتخاب‌ها بالای جدول چیپ‌اند و با × برداشته می‌شوند. */
const RV_LEVELS = [['group','گروه'], ['kol','حساب کل'], ['moin','معین'], ['taf','تفصیلی']];
function rvSel(){ return state.rvSel = state.rvSel || {}; }
function rvPick(level, id){
  const s = rvSel(), i = RV_LEVELS.findIndex(x=>x[0]===level);
  if(s[level]===id) delete s[level]; else s[level] = id;
  RV_LEVELS.slice(i + 1).forEach(x=>{ delete s[x[0]]; });            /* سطح‌های پایین‌تر دوباره انتخاب می‌شوند */
  state.rvLevel = RV_LEVELS[Math.min(i + 1, 3)][0]; render();
}
function rvClear(level){ delete rvSel()[level]; render(); }
function rvClearAll(){ state.rvSel = {}; render(); }
function rvGo(level){ state.rvLevel = level; render(); }
function rvRows(level, P){
  const s = rvSel(), by = new Map(), kolName = k => rtCoaName(k) || ('حساب کل ' + faDigits(k)), grpName = g => rtCoaName(g) || rptClassOf(g);
  rptLedger().lines.forEach(l=>{
    if(l.entry.key>P.b) return;
    const code = String(l.code), g = code[0], k = code.slice(0, 2), m = code + '|' + l.name, pid = l.pid || 0;
    if((s.group && s.group!==g) || (s.kol && s.kol!==k) || (s.moin && s.moin!==m) || (s.taf && +s.taf!==pid)) return;
    let id, c, n;
    if(level==='group'){ id = g; c = g; n = grpName(g); }
    else if(level==='kol'){ id = k; c = k; n = kolName(k); }
    else if(level==='moin'){ id = m; c = code; n = l.name; }
    else { if(!pid) return; id = String(pid); c = ''; n = rptPersonName(pid); }
    const r = by.get(id) || { id, code:c, name:n, open:0, debit:0, credit:0 };
    if(l.entry.key<P.a) r.open += l.debit - l.credit; else { r.debit += l.debit; r.credit += l.credit; }
    by.set(id, r);
  });
  return [...by.values()].map(r=>Object.assign(r, { close:r.open + r.debit - r.credit })).filter(r=>Math.round(r.open) || Math.round(r.debit) || Math.round(r.credit))
    .sort((a, b)=>String(a.code).localeCompare(String(b.code)) || a.name.localeCompare(b.name, 'fa'));
}
function rptAccLevelsHtml(){
  const d = state.rptDrill;
  if(d && (d.rep==='acc' || d.rep==='person')) return rptAccountsReviewHtml();
  const P = rptPeriod(), level = RV_LEVELS.some(x=>x[0]===state.rvLevel) ? state.rvLevel : 'kol', s = rvSel();
  const list = rvRows(level, P), q = id => String(id).replace(/'/g, "\\'");
  const cols = [
    ...(level==='taf' ? [] : [{ id:'code', label:'کد', sort:r=>r.code, text:r=>r.code, cell:r=>`<span class="num">${faDigits(r.code)}</span>` }]),
    { id:'name', label:RV_LEVELS.find(x=>x[0]===level)[1], align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name,
      cell:r=>`${r.name}${level==='moin' ? ` <a class="rv-lnk" onclick="event.stopPropagation();rptDrill('acc','${q(r.id)}')">ریز گردش</a>` : level==='taf' ? ` <a class="rv-lnk" onclick="event.stopPropagation();rptDrill('person','${q(r.id)}')">ریز گردش</a>` : ''}` },
    rptMoneyCol('open', 'مانده اول دوره', r=>r.open), rptMoneyCol('debit', 'گردش بدهکار', r=>r.debit), rptMoneyCol('credit', 'گردش بستانکار', r=>r.credit),
    rptMoneyCol('cd', 'مانده بدهکار', r=>Math.max(0, r.close)), rptMoneyCol('cc', 'مانده بستانکار', r=>Math.max(0, -r.close)),
  ];
  const label = { group:g=>`${faDigits(g)} ${rtCoaName(g) || rptClassOf(g)}`, kol:k=>`${faDigits(k)} ${rtCoaName(k) || 'حساب کل'}`, moin:m=>{ const [c, ...n] = String(m).split('|'); return `${faDigits(c)} ${n.join('|')}`; }, taf:p=>rptPersonName(p) };
  const chips = RV_LEVELS.filter(x=>s[x[0]]).map(([k, l])=>`<span class="rv-chip">${l}: <b>${label[k](s[k])}</b><button type="button" onclick="rvClear('${k}')" title="برداشتن">×</button></span>`).join('');
  const tabs = RV_LEVELS.map(([k, l])=>`<button type="button" class="chip-filter ${k===level ? 'active' : ''}" onclick="rvGo('${k}')">${l}</button>`).join('');
  return rptShell('مرور حساب‌ها', `<div class="rv-bar">${tabs}${chips ? `<span class="rv-sep"></span>${chips}<button type="button" class="rv-clr" onclick="rvClearAll()">همه را بردار</button>` : ''}</div>
    ${dentikTable('rptRv_'+level, { cols, list, totals:true, select:false, emptyText:'در این بازه و با این انتخاب‌ها حسابی گردش ندارد', rowClick:r=>`rvPick('${level}','${q(r.id)}')` })}
    ${rptNote('روی یک ردیف بزنید تا انتخاب شود و تب سطح بعدی فقط زیرمجموعه‌های همان را نشان دهد؛ با انتخاب هر سطح، سطح‌های دیگر هم فقط ردیف‌های مرتبط را می‌آورند. هر تب فقط ردیف‌های همان سطح را نشان می‌دهد. مانده‌ها از ابتدا تا پایان بازه و گردش‌ها مربوط به همین بازه‌اند.')}`);
}
/* گزارش تنخواه در گزارش‌های مالی */
Object.assign(RPT_ITEM, {
  accReview:['accReview', 'مرور حساب‌ها', ()=>true, rptAccLevelsHtml],
  pettyRep:['pettyRep', 'گزارش تنخواه', ()=>perm('petty.view'), ()=>pettyReportHtml()],
});
