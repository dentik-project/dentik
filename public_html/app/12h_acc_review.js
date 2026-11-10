/* ======================= گزارش‌های مالی › مرور حساب‌ها (گروه · کل · معین · تفصیلی) =======================
   چهار تب، هر کدام یک جدول تخت فقط از همان سطح. با زدن روی یک ردیف، آن سطح «انتخاب» می‌شود و سطح‌های دیگر فقط ردیف‌های مرتبط با آن را نشان می‌دهند
   (کل ← فقط معین‌ها و تفصیلی‌های زیرش؛ تفصیلی ← فقط معین، کل و گروه‌هایی که او در آن‌ها گردش دارد). انتخاب‌ها بالای جدول چیپ‌اند و با × برداشته می‌شوند. */
const RV_LEVELS = [['group','گروه'], ['kol','کل'], ['moin','معین'], ['taf','تفصیلی']];
function rvSel(){ return state.rvSel = state.rvSel || {}; }
/* هر سطح می‌تواند چند انتخاب داشته باشد (تیک)؛ جدول هر سطح فقط با انتخاب‌های «سطح‌های دیگر» فیلتر می‌شود و ردیف‌های انتخاب‌شده‌اش خودش می‌ماند */
function rvTog(level, id){ const a = rvSel()[level] = rvSel()[level] || [], i = a.indexOf(String(id)); if(i>=0) a.splice(i, 1); else a.push(String(id)); render(); }
function rvClear(level, id){ const a = rvSel()[level] || [], i = a.indexOf(String(id)); if(i>=0) a.splice(i, 1); render(); }
function rvClearAll(){ state.rvSel = {}; render(); }
function rvGo(level){ state.rvLevel = level; render(); }
function rvRows(level, P){
  const s = rvSel(), by = new Map(), kolName = k => rtCoaName(k) || ('حساب کل ' + faDigits(k)), grpName = g => rtCoaName(g) || rptClassOf(g);
  const has = (lv, v) => { const a = s[lv]; return !a || !a.length || lv===level || a.includes(String(v)); };
  rptLedger().lines.forEach(l=>{
    if(l.entry.key>P.b) return;
    const code = String(l.code), g = code[0], k = code.slice(0, 2), m = code + '|' + l.name, pid = l.pid || 0;
    if(!has('group', g) || !has('kol', k) || !has('moin', m) || !has('taf', pid)) return;
    let id, c, n;
    if(level==='group'){ id = g; c = g; n = grpName(g); }
    else if(level==='kol'){ id = k; c = k; n = kolName(k); }
    else if(level==='moin'){ id = m; c = code; n = l.name; }
    else { if(!pid) return; id = String(pid); c = ''; n = rptPersonName(pid); }
    const r = by.get(id) || { id, code:c, name:n, open:0, debit:0, credit:0 };
    if(rptIsOpen(l, P.a)) r.open += l.debit - l.credit; else { r.debit += l.debit; r.credit += l.credit; }
    by.set(id, r);
  });
  return [...by.values()].map(r=>Object.assign(r, { close:r.open + r.debit - r.credit })).filter(r=>Math.round(r.open) || Math.round(r.debit) || Math.round(r.credit))
    .sort((a, b)=>String(a.code).localeCompare(String(b.code)) || a.name.localeCompare(b.name, 'fa'));
}
function rptAccLevelsHtml(){
  const d = state.rptDrill;
  if(d && (d.rep==='acc' || d.rep==='person')) return rptAccountsReviewHtml();
  const P = rptPeriod(), level = RV_LEVELS.some(x=>x[0]===state.rvLevel) ? state.rvLevel : 'kol', s = rvSel();
  const list = rvRows(level, P), q = id => String(id).replace(/'/g, "\\'"), on = r => (s[level]||[]).includes(String(r.id));
  /* تیک ردیف‌های خود جدول همان «انتخاب» است (یک ستون تیک، نه دو تا): مجموعهٔ تیک‌ها = انتخاب‌های این سطح */
  { const ss = dtSelSet('rptRv_'+level); ss.clear(); (s[level]||[]).forEach(v=>ss.add(String(v))); }
  const cols = [
    ...(level==='taf' ? [] : [{ id:'code', label:'کد', sort:r=>r.code, text:r=>r.code, cell:r=>`<span class="num">${faDigits(r.code)}</span>` }]),
    { id:'name', label:RV_LEVELS.find(x=>x[0]===level)[1], align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.name, text:r=>r.name,
      cell:r=>`${r.name}${level==='moin' ? ` <a class="rv-lnk" onclick="event.stopPropagation();rptDrill('acc','${q(r.id)}')">ریز گردش</a>` : level==='taf' ? ` <a class="rv-lnk" onclick="event.stopPropagation();rptDrill('person','${q(r.id)}')">ریز گردش</a>` : ''}` },
    rptMoneyCol('open', 'مانده اول دوره', r=>r.open), rptMoneyCol('debit', 'گردش بدهکار', r=>r.debit), rptMoneyCol('credit', 'گردش بستانکار', r=>r.credit),
    rptMoneyCol('cd', 'مانده بدهکار', r=>Math.max(0, r.close)), rptMoneyCol('cc', 'مانده بستانکار', r=>Math.max(0, -r.close)),
  ];
  const label = { group:g=>`${faDigits(g)} ${rtCoaName(g) || rptClassOf(g)}`, kol:k=>`${faDigits(k)} ${rtCoaName(k) || 'کل'}`, moin:m=>{ const [c, ...n] = String(m).split('|'); return `${faDigits(c)} ${n.join('|')}`; }, taf:p=>rptPersonName(p) };
  const chips = RV_LEVELS.flatMap(([k, l])=>(s[k]||[]).map(v=>`<span class="rv-chip">${l}: <b>${label[k](v)}</b><button type="button" onclick="rvClear('${k}','${q(v)}')" title="برداشتن">×</button></span>`)).join('');
  /* چهار دکمهٔ سطح: نوار شیشه‌ای تمام‌عرض بالای جدول (همان استایل فیلترهای حالت در گزارش‌ها) */
  const bar = `<div class="rpt-seg"><div class="inv-mode">${RV_LEVELS.map(([k, l])=>`<button type="button" class="${k===level ? 'on' : ''}" onclick="rvGo('${k}')">${l}${(s[k]||[]).length ? ` <i class="rv-n">${fmtNum(s[k].length)}</i>` : ''}</button>`).join('')}</div></div>`;
  return rptShell('دفتر کل', `<span data-nokpi hidden></span>${chips ? `<div class="rv-bar">${chips}<button type="button" class="rv-clr" onclick="rvClearAll()">همه را بردار</button></div>` : ''}${bar}
    ${dentikTable('rptRv_'+level, { cols, list, totals:true, emptyText:'در این بازه و با این انتخاب‌ها حسابی گردش ندارد', select:true, rowKey:r=>r.id, onSelect:ss=>{ rvSel()[level] = [...ss]; render(); }, rowClick:r=>`rvTog('${level}','${q(r.id)}')` })}
    ${rptNote('ردیف‌ها را تیک بزنید (از هر سطح چندتا هم می‌شود)؛ سطح‌های دیگر خودکار فقط ردیف‌های مرتبط با انتخاب‌ها را نشان می‌دهند. هر تب فقط ردیف‌های همان سطح را دارد. مانده‌ها از ابتدا تا پایان بازه و گردش‌ها مربوط به همین بازه‌اند.')}`);
}
/* گزارش تنخواه در گزارش‌های مالی */
Object.assign(RPT_ITEM, {
  accReview:['accReview', 'مرور حساب', ()=>true, rptAccLevelsHtml],
  pettyRep:['pettyRep', 'گزارش تنخواه', ()=>perm('petty.view'), ()=>pettyReportHtml()],
});
