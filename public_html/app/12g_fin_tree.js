/* ======================= گزارش‌های مالی درختی =======================
   سود و زیان، ترازنامه، جریان وجوه نقد، تراز آزمایشی، دفتر کل و هزینه‌ها: فقط ردیف‌های اصلی با مبلغ؛ هر ردیف پیش‌فرض بسته است
   و با کلیک جزئیاتش زیرش باز می‌شود (گروه › حساب کل › معین). در ردیف اول کنار مبلغ، واحد پول در پرانتز. */
const RPT_CUR = 'تومان';
function rptTreeToggle(id){ const o = state.rtOpen = state.rtOpen || {}; o[id] = !o[id]; render(); }
function rptTreeAll(key, on){ const o = state.rtOpen = state.rtOpen || {}; Object.keys(RT_DEPTH[key]||{}).forEach(id=>{ o[id] = on; }); render(); }
/* باز کردن درخت تا یک سطح: ۱ = فقط گروه‌ها، ۲ = تا حساب کل، ۳ = تا معین، ۴ = تا تفصیلی */
function rptTreeLevel(key, n){ const o = state.rtOpen = state.rtOpen || {}; state['rtLevel_'+key] = n; Object.entries(RT_DEPTH[key]||{}).forEach(([id, d])=>{ o[id] = d < n - 1; }); render(); }
const RT_IDS = {}, RT_DEPTH = {};
const rtNum = x => x===null || x===undefined || x==='' ? '' : typeof x==='string' ? x : `<span class="num ${x<0?'fin-a-payment':''}">${x<0?'(':''}${fmtMoney(Math.abs(Math.round(x)))}${x<0?')':''}</span>`;
/* nodes: [{ id, label, vals:[…], cls, children:[…], onclick }] — vals عدد (مبلغ) یا رشته (مثل درصد) */
function rptTreeHtml(key, heads, nodes, o){
  o = o || {}; const open = state.rtOpen || {}, ids = RT_IDS[key] = []; let first = true;
  const dep = RT_DEPTH[key] = {}, walk = (list, depth, path) => list.forEach(nd=>{ if(nd.children && nd.children.length){ dep[`${key}:${path}${nd.id}`] = depth; walk(nd.children, depth + 1, `${path}${nd.id}/`); } }); walk(nodes, 0, '');
  const rows = (list, depth, path) => list.map(nd=>{
    const id = `${key}:${path}${nd.id}`, has = !!(nd.children && nd.children.length), isOpen = !!open[id];
    if(has) ids.push(id);
    const unit = first ? ` <span class="rt-unit">(${RPT_CUR})</span>` : ''; first = false;
    const click = has ? `rptTreeToggle('${id.replace(/'/g, "\\'")}')` : nd.onclick || '';
    return `<tr class="rt-row rt-d${Math.min(depth, 3)} ${nd.cls||''} ${click ? 'rt-click' : ''}" ${click ? `onclick="${click}"` : ''}>
      <td class="fin-bt-name"><span class="rt-in" style="padding-inline-start:${depth*18}px">${has ? `<span class="rt-chev ${isOpen?'open':''}">‹</span>` : '<span class="rt-chev rt-none"></span>'}${nd.label}</span></td>
      ${nd.vals.map((v, i)=>`<td>${rtNum(v)}${i===0 ? unit : ''}</td>`).join('')}</tr>`
      + (has && isOpen ? rows(nd.children, depth + 1, `${path}${nd.id}/`) : ''); }).join('');
  return `<div class="xlsx-wrap fin-bt-wrap"><table class="xlsx fin-bt rt-table"><thead><tr><th class="fin-bt-name">${o.first||'شرح'}</th>${heads.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows(nodes, 0, '') || `<tr><td class="fin-bt-name fin-dim" colspan="${heads.length+1}">${o.empty||'موردی نیست'}</td></tr>`}</tbody></table></div>`;
}
const rptLevelTools = (key, n) => `<div class="inv-mode fin-budmode dt-right rt-levels">${['گروه','کل','معین','تفصیلی'].slice(0, n||4).map((l, i)=>`<button type="button" class="${state['rtLevel_'+key]===i+1?'on':''}" onclick="rptTreeLevel('${key}',${i+1})">${l}</button>`).join('')}</div>`;
/* سطح تفصیلی: اشخاصِ هر حساب معین (سطرهایی که شخص دارند) */
function rptAccPersons(a, b){
  const by = {};
  rptLedger().lines.forEach(l=>{ if(!l.pid || l.entry.key>b) return; const id = l.code+'|'+l.name, m = by[id] || (by[id] = {}), r = m[l.pid] || (m[l.pid] = { pid:l.pid, open:0, debit:0, credit:0 });
    if(l.entry.key<a) r.open += l.debit - l.credit; else { r.debit += l.debit; r.credit += l.credit; } });
  return by;
}
function rptTafsili(accId, by, valsOf, drillAll){
  const m = by[accId]; if(!m) return undefined;
  const L = Object.values(m).map(r=>Object.assign(r, { close:r.open + r.debit - r.credit })).filter(r=>Math.round(r.open) || Math.round(r.debit) || Math.round(r.credit));
  if(!L.length) return undefined;
  L.sort((x, y)=>Math.abs(y.close) - Math.abs(x.close));
  return [{ id:'_all', label:'<span class="fin-dim">ریز گردش همین حساب ›</span>', vals:valsOf(null).map(()=>''), onclick:drillAll },
    ...L.map(r=>({ id:'p'+r.pid, label:rptPersonName(r.pid), vals:valsOf(r), onclick:`rptDrill('person',${r.pid})` }))];
}
const rptTreeTools = key => `<div class="dt-right rt-tools"><button type="button" class="dt-colbtn" title="باز کردن همه" onclick="rptTreeAll('${key}', true)">+</button><button type="button" class="dt-colbtn" title="بستن همه" onclick="rptTreeAll('${key}', false)">−</button></div>`;
/* گروه (کد ۱ رقمی) و حساب کل (۲ رقمی) از درخت حساب‌ها */
const rtCoaName = code => ((FIN.coa||[]).find(c=>c.code===code)||{}).name || (code.length===1 ? rptClassOf(code) : '');
const rtLeafLabel = r => `<span class="fin-dim num">${faDigits(r.code)}</span> ${r.name}`;
/* سطرهای معین (code, name, vals) → گره‌های حساب کل؛ withClass = یک سطح بالاتر هم (گروه) */
function rtHierarchy(leaves, nVals, withClass, leafClick){
  const sum = L => Array.from({ length:nVals }, (_, i)=>L.some(x=>typeof x.vals[i]==='number') ? L.reduce((s, x)=>s + (typeof x.vals[i]==='number' ? x.vals[i] : 0), 0) : '');
  const kolNodes = L => { const by = {}; L.forEach(r=>{ const k = String(r.code).slice(0, 2); (by[k] = by[k] || []).push(r); });
    return Object.keys(by).sort().map(k=>{ const ch = by[k].sort((a, b)=>String(a.code).localeCompare(String(b.code)) || a.name.localeCompare(b.name, 'fa'))
      .map(r=>({ id:r.id || r.code+'|'+r.name, label:rtLeafLabel(r), vals:r.vals, onclick: leafClick ? leafClick(r) : '', children:r.children }));
      return { id:k, label:`<span class="fin-dim num">${faDigits(k)}</span> ${rtCoaName(k) || 'حساب کل '+faDigits(k)}`, vals:sum(by[k]), children:ch }; }); };
  if(!withClass) return kolNodes(leaves);
  const byC = {}; leaves.forEach(r=>{ const c = String(r.code)[0]; (byC[c] = byC[c] || []).push(r); });
  return Object.keys(byC).sort().map(c=>({ id:'c'+c, label:`<span class="fin-dim num">${faDigits(c)}</span> ${rtCoaName(c)}`, vals:sum(byC[c]), children:kolNodes(byC[c]), cls:'rt-main' }));
}

/* ---- سود و زیان ---- */
function rptPlHtml(){
  if(state.rptDrill && state.rptDrill.rep==='pu') return rptPurchDrillHtml();
  if(state.rptDrill && state.rptDrill.rep==='acc') return rptAccountsReviewHtml();
  if(state.rptDrill && state.rptDrill.rep==='person') return rptPersonLedgerHtml(+state.rptDrill.id, 'سود و زیان');
  const P = rptPeriod(), unit = finScopeUnit(), modes = [['period','کل دوره'],['month','ماهانه']], monthly = rptMode('rptPlMode', modes)==='month';
  const y = Math.floor(P.a/10000) || parseFa(getCurrentPersianYMD().year);
  const spans = monthly ? MONTHS.map((m, i)=>({ label:m, a:y*10000 + (i+1)*100, b:y*10000 + (i+1)*100 + 99 })).concat([{ label:`جمع ${faDigits(y)}`, a:y*10000, b:y*10000 + 9999 }])
    : [{ label:'مبلغ', a:P.a, b:P.b }];
  const C = spans.map(sp=>rptPlCompute(sp.a, sp.b, unit)), pctCol = !monthly, revP = C[0].rev;
  const V = f => { const v = C.map(f); return pctCol ? v.concat([revP && Math.round(v[0]) ? rptPct(v[0], revP) : '—']) : v; };
  const leaves = (re, sign) => { const keys = {}, ok = typeof re==='string' ? (r=>rptPlSecOf(r)===re) : (r=>re.test(r.code)); C.forEach(c=>Object.values(c.F).forEach(r=>{ if(ok(r)) keys[r.code+'|'+r.name] = r; }));
    return Object.values(keys).map(r=>({ code:r.code, name:r.name, vals:V(c=>sign*((c.F[r.code+'|'+r.name]||{}).v||0)) })); };
  const nv = spans.length + (pctCol ? 1 : 0);
  const other = leaves('other', 1);
  /* هر معین قابل کلیک است و ریز گردش همان حساب در بازه (اسناد فروش، خرید، …) باز می‌شود؛ بهای تمام‌شدهٔ کالای فروش‌رفته همیشه نشان داده می‌شود */
  const leafGo = r=>{ const nm = String(r.name||'').replace(/\\/g, '').replace(/'/g, "\\'").replace(/"/g, '&quot;');
    if(/^5110/.test(String(r.code))) return `rptPuGo('stock','بهای تمام‌شدهٔ کالای فروش‌رفته — فاکتورهای خرید کالا','${nm}')`;
    if(/^خرید خدمات/.test(String(r.name||''))) return `rptPuGo('svc','${nm} — فاکتورهای خرید','${nm}')`;
    return `state.rptDrill={rep:'acc',id:'${(r.code+'|'+r.name).replace(/\\/g, '').replace(/'/g, "\\'").replace(/"/g, '&quot;')}'${monthly ? `,a:${y*10000},b:${y*10000+9999}` : ''}};render()`; };
  const adj = leaves('stockadj', -1);
  const cogsLeaves = leaves('cogs', -1).map(r=>Object.assign(r, { vals:r.vals.map(v=>typeof v==='number' ? -v : v) }));
  if(!cogsLeaves.some(r=>String(r.code)==='5110')) cogsLeaves.push({ code:RPT_ACC.cogs[0], name:RPT_ACC.cogs[1], vals:Array.from({ length:nv }, (_, i)=>0) });
  const nodes = [
    { id:'rev', label:'درآمد عملیاتی', vals:V(c=>c.rev), children:rtHierarchy(leaves('rev', 1), nv, false, leafGo), cls:'rt-main' },
    { id:'cogs', label:'بهای تمام‌شدهٔ کالای فروش‌رفته', vals:V(c=>-c.cogs), children:rtHierarchy(cogsLeaves, nv, false, leafGo).map(k=>k.id==='61' ? Object.assign(k, { label:'<span class="fin-dim num">۶۱</span> بهای تمام‌شدهٔ خدمات فروش‌رفته' }) : k), cls:'rt-main' },
    { id:'gross', label:'سود (زیان) ناخالص', vals:V(c=>c.gross), cls:'rt-net' },
    { id:'opex', label:'هزینه‌های عملیاتی', vals:V(c=>-c.opex), children:rtHierarchy(leaves('opex', -1).map(r=>Object.assign(r, { vals:r.vals.map(v=>typeof v==='number' ? -v : v) })), nv, false, leafGo), cls:'rt-main' },
    { id:'pbt', label:'سود (زیان) عملیاتی قبل از مالیات', vals:V(c=>c.pbt), cls:'rt-net', children:[
      { id:'op', label:'سود (زیان) عملیاتی', vals:V(c=>c.op) },
      ...(other.length ? [{ id:'oth', label:'درآمدها و هزینه‌های غیرعملیاتی', vals:V(c=>c.other), children:rtHierarchy(other, nv) }] : []) ] },
    { id:'tax', label:`مالیات بر عملکرد برآوردی (${faDigits(rptTaxRate())}٪)`, vals:V(c=>-c.tax), cls:'rt-main' },
    { id:'net', label:'سود (زیان) خالص', vals:V(c=>c.net), cls:'rt-net rt-final' },
    ...(adj.length ? [{ id:'adj', label:'اقلام انبار خارج از سود و زیان (کسری و اضافات انبار، مصرف داخلی، نمونه و هدیه، خرید کالا)', vals:V(c=>-c.stockadj), cls:'rt-main fin-dim', children:rtHierarchy(adj.map(r=>Object.assign(r, { vals:r.vals.map(v=>typeof v==='number' ? -v : v) })), nv, false, leafGo) }] : []),
  ];
  const c0 = monthly ? C[C.length-1] : C[0];
  return rptShell('سود و زیان', `${rptKpis([dbKpi('فروش خالص', fmtToman(c0.rev), ''), dbKpi('سود ناخالص', fmtToman(c0.gross), `حاشیه ${rptPct(c0.gross, c0.rev)}`), dbKpi('سود عملیاتی', fmtToman(c0.op), rptPct(c0.op, c0.rev)), dbKpi('سود خالص', fmtToman(c0.net), rptPct(c0.net, c0.rev))])}
    ${rptTreeHtml('pl', spans.map(s=>s.label).concat(pctCol ? ['درصد از فروش'] : []), nodes, { first: monthly ? faDigits(y) : 'شرح' })}
    ${rptNote('روی هر ردیف بزنید تا ریز آن (حساب کل › معین) باز شود. اعداد داخل پرانتز منفی‌اند (هزینه یا زیان). از دفتر کل: فروش پس از تخفیف و بدون مالیات، منهای برگشت از فروش؛ مالیات بر عملکرد برآوردی است.')}`,
    `${finUnitPicker()}${rptModeHtml('rptPlMode', modes)}${rptTreeTools('pl')}`);
}

/* ---- ترازنامه ---- */
function rptBalanceSheetHtml(){
  const P = rptPeriod(), acc = rptAccounts(0, P.b);
  const ctrl = { [RPT_ACC.ar[0]]:RPT_ACC.ar[1], [RPT_ACC.ap[0]]:RPT_ACC.ap[1] };
  const bal = (cls, sign) => { const out = [];
    acc.filter(r=>String(r.code)[0]===cls && r.close).forEach(r=>{ const v = sign*r.close;
      if(ctrl[r.code]){ const g = out.find(x=>x.code===r.code); if(g) g.vals[0] += v; else out.push({ name:ctrl[r.code], code:r.code, vals:[v] }); }
      else out.push({ name:r.name, code:r.code, vals:[v] }); });
    return out.filter(r=>Math.round(r.vals[0])!==0); };
  const A = bal('1', 1), L = bal('2', -1), E = bal('3', -1);
  const profit = -rptSum(acc.filter(r=>rptIsTemp(r.code)), r=>r.close);
  const tA = rptSum(A, r=>r.vals[0]), tL = rptSum(L, r=>r.vals[0]), tE = rptSum(E, r=>r.vals[0]) + profit, ok = Math.abs(tA - tL - tE) < 1;
  const nodes = [
    { id:'a', label:'دارایی‌ها', vals:[tA], children:rtHierarchy(A, 1), cls:'rt-main' },
    { id:'l', label:'بدهی‌ها', vals:[tL], children:rtHierarchy(L, 1), cls:'rt-main' },
    { id:'e', label:'حقوق صاحبان سهام', vals:[tE], cls:'rt-main', children:[...rtHierarchy(E, 1), { id:'pr', label:'سود (زیان) انباشته', vals:[profit] }] },
    { id:'le', label:'جمع بدهی‌ها و حقوق صاحبان سهام', vals:[tL + tE], cls:'rt-net rt-final' },
  ];
  return rptShell('ترازنامه', `${rptKpis([dbKpi('جمع دارایی‌ها', fmtToman(tA), ''), dbKpi('جمع بدهی‌ها', fmtToman(tL), ''), dbKpi('حقوق صاحبان سهام', fmtToman(tE), ok ? 'تراز است' : 'اختلاف: ' + fmtToman(tA - tL - tE))])}
    ${rptTreeHtml('bs', [`پایان ${rptDate(P.b)}`], nodes)}
    ${rptNote('وضعیت حساب‌ها در پایان بازه. روی هر ردیف بزنید تا حساب‌های کل و معین آن باز شود. سود (زیان) انباشته = جمع درآمدها منهای هزینه‌ها تا پایان بازه.')}`, rptTreeTools('bs'));
}

/* ---- جریان وجوه نقد ---- */
function rptCashStmtHtml(){
  const P = rptPeriod(), cash = RPT_ACC.cash[0];
  const group = code => { code = String(code); if([RPT_ACC.ar[0], RPT_ACC.ap[0], RPT_ACC.vatIn[0], RPT_ACC.vatOut[0]].includes(code) || /^[4-9]/.test(code)) return 'op'; return /^[23]/.test(code) ? 'fin' : 'inv'; };
  const label = l => l.code===RPT_ACC.ar[0] ? 'دریافت از مشتریان و اشخاص' : l.code===RPT_ACC.ap[0] ? 'پرداخت به تأمین‌کنندگان و اشخاص' : l.name;
  let open = 0; const by = {};
  rptLedger().entries.forEach(e=>{
    if(!e.lines.some(l=>l.code===cash)) return;
    const net = rptSum(e.lines.filter(l=>l.code===cash), l=>l.debit - l.credit);
    if(e.kind==='opening' || e.key<P.a){ open += net; return; }
    if(e.key>P.b || !net) return;
    const other = e.lines.filter(l=>l.code!==cash), w = rptSum(other, l=>Math.abs(l.debit - l.credit)) || 1;
    other.forEach(l=>{ const v = net * Math.abs(l.debit - l.credit) / w, g = group(l.code), k = g+'|'+label(l);
      const r = by[k] || (by[k] = { g, code:l.code, name:label(l), inn:0, out:0 }); if(v>0) r.inn += v; else r.out -= v; });
  });
  const G = [['op','فعالیت‌های عملیاتی'],['inv','فعالیت‌های سرمایه‌گذاری'],['fin','فعالیت‌های تأمین مالی']];
  let netAll = 0;
  const nodes = G.map(([g, title])=>{ const L = Object.values(by).filter(r=>r.g===g); const i = rptSum(L, r=>r.inn), o = rptSum(L, r=>r.out); netAll += i - o;
    return L.length ? { id:g, label:title, vals:[i - o, i, -o], cls:'rt-main', children:L.sort((a, b)=>(b.inn+b.out)-(a.inn+a.out)).map(r=>({ id:r.code+'|'+r.name, label:rtLeafLabel(r), vals:[r.inn - r.out, r.inn, -r.out] })) } : null; }).filter(Boolean);
  nodes.push({ id:'net', label:'خالص تغییر وجه نقد', vals:[netAll, '', ''], cls:'rt-net' },
    { id:'open', label:'موجودی نقد و بانک ابتدای بازه', vals:[open, '', ''] },
    { id:'close', label:'موجودی نقد و بانک پایان بازه', vals:[open + netAll, '', ''], cls:'rt-net rt-final' });
  return rptShell('جریان وجوه نقد', `${rptKpis([dbKpi('خالص تغییر وجه نقد', fmtToman(netAll), ''), dbKpi('موجودی پایان بازه', fmtToman(open + netAll), '')])}
    ${rptTreeHtml('cf', ['خالص', 'ورود وجه', 'خروج وجه'], nodes, { first:`${rptDate(P.a)} تا ${rptDate(rptEndKey(P))}` })}
    ${rptNote('روش مستقیم: هر دریافت و پرداخت انجام‌شده بر اساس طرف مقابلش طبقه‌بندی می‌شود. روی هر فعالیت بزنید تا ریزش باز شود.')}`, rptTreeTools('cf'));
}

/* ---- تراز آزمایشی ---- */
function rptTrialHtml(){
  const P = rptPeriod(), d = state.rptDrill;
  if(d && d.rep==='acc') return rptAccountsReviewHtml();
  if(d && d.rep==='person') return rptPersonLedgerHtml(+d.id, 'تراز آزمایشی');
  const all = false;
  let list = rptAccounts(P.a, P.b).filter(r=>all || r.open || r.debit || r.credit); const byP = rptAccPersons(P.a, P.b);
  /* «نمایش حساب‌های بدون گردش»: همهٔ معین‌های درخت حساب (مثلاً سرفصل‌های هزینهٔ بازاریابی ۶۲xx) با مبلغ صفر هم بیایند */
  if(all){ const have = new Set(list.map(r=>String(r.code))); coaLeaves().forEach(x=>{ if(x.code && !have.has(String(x.code))){ have.add(String(x.code)); list.push({ id:x.code+'|'+x.name, code:String(x.code), name:x.name, open:0, debit:0, credit:0, close:0 }); } }); }
  const tv = r => r ? [r.debit, r.credit, Math.max(0, r.close), Math.max(0, -r.close)] : [0, 0, 0, 0];
  const leaves = list.map(r=>({ id:r.id, code:r.code, name:r.name, vals:tv(r), children:rptTafsili(r.id, byP, tv, `rptDrill('acc','${String(r.id).replace(/'/g,"\\'")}')`) }));
  const nodes = rtHierarchy(leaves, 4, true, r=>`rptDrill('acc','${String(r.id).replace(/'/g,"\\'")}')`);
  const t = i => rptSum(leaves, r=>r.vals[i]);
  nodes.push({ id:'tot', label:'جمع', vals:[t(0), t(1), t(2), t(3)], cls:'rt-net rt-final' });
  return rptShell('تراز آزمایشی', `${rptTreeHtml('tb', ['گردش بدهکار', 'گردش بستانکار', 'مانده بدهکار', 'مانده بستانکار'], nodes)}
    ${rptNote('گردش‌ها مربوط به همین بازه است؛ مانده‌ها از ابتدا تا پایان بازه. گروه › حساب کل › معین › تفصیلی (اشخاص)؛ روی هر معین بزنید تا ریز گردشش باز شود و روی هر شخص تا دفتر حسابش.')}`, rptLevelTools('tb') + rptTreeTools('tb'));
}

/* ---- دفتر کل (مرور حساب‌ها) ---- */
function rptAccountsReviewHtml(){
  const d = state.rptDrill, P = d && d.a ? { a:d.a, b:d.b } : rptPeriod();
  if(d && d.rep==='person') return rptPersonLedgerHtml(+d.id, 'همهٔ حساب‌ها');
  if(d && d.rep==='acc'){
    const acc = rptAccounts(P.a, P.b).find(r=>r.id===d.id) || { name:'', open:0 };
    let run = acc.open;
    const list = rptLedger().lines.filter(l=>(l.code+'|'+l.name)===d.id && l.entry.key>=P.a && l.entry.key<=P.b).map(l=>({ l, bal:(run += l.debit - l.credit) }));
    const cols = [
      { id:'date', label:'تاریخ', sort:r=>r.l.entry.key, text:r=>rptDate(r.l.entry.key), cell:r=>`<span class="num">${rptDate(r.l.entry.key)}</span>` },
      { id:'doc', label:'سند', keepDigits:true, text:r=>r.l.entry.doc, cell:r=>r.l.entry.doc },
      { id:'desc', label:'شرح', align:'right', keepDigits:true, filter:true, text:r=>r.l.entry.desc, cell:r=>r.l.entry.desc||'—' },
      rptMoneyCol('debit', 'بدهکار', r=>r.l.debit), rptMoneyCol('credit', 'بستانکار', r=>r.l.credit),
      { id:'bal', label:'مانده', text:r=>r.bal, cell:r=>rptMoney(r.bal) },
    ];
    return rptShell(`دفتر کل — ${acc.name}`, `${rptNote(`مانده ابتدای بازه: ${rptMoney(acc.open)} — مانده پایان بازه: ${rptMoney(acc.close||0)}`)}
      ${dentikTable('rptAccDetail', { cols, list, totals:true, paging:true, select:false, emptyText:'در این بازه گردشی نیست', rowClick:r=>rptEntryOpen(r.l.entry) })}`, rptBack('همهٔ حساب‌ها'));
  }
  const list = rptAccounts(P.a, P.b).filter(r=>r.open || r.debit || r.credit), byP = rptAccPersons(P.a, P.b);
  const gv = r => r ? [r.open, r.debit, r.credit, r.close] : [0, 0, 0, 0];
  const leaves = list.map(r=>({ id:r.id, code:r.code, name:r.name, vals:gv(r), children:rptTafsili(r.id, byP, gv, `rptDrill('acc','${String(r.id).replace(/'/g,"\\'")}')`) }));
  const nodes = rtHierarchy(leaves, 4, true, r=>`rptDrill('acc','${String(r.id).replace(/'/g,"\\'")}')`);
  return rptShell('دفتر کل', `${rptTreeHtml('gl', ['مانده ابتدای بازه', 'بدهکار', 'بستانکار', 'مانده پایان بازه'], nodes)}
    ${rptNote('سطح‌ها: گروه › حساب کل › معین › تفصیلی (اشخاص). روی هر معین بزنید تا ریز گردش آن با ماندهٔ جاری باز شود و روی هر شخص تا دفتر حسابش. مانده مثبت = بدهکار، داخل پرانتز = بستانکار.')}`, rptLevelTools('gl') + rptTreeTools('gl'));
}

/* ---- هزینه‌ها ---- */
function rptExpensesHtml(){
  const P = rptPeriod(), unit = finScopeUnit(), by = {};
  rptLedger().lines.forEach(l=>{ if(!/^[5-9]/.test(String(l.code)) || l.entry.key<P.a || l.entry.key>P.b || (unit && (l.unitId||0)!==unit)) return;
    const k = l.code+'|'+l.name, r = by[k] || (by[k] = { code:String(l.code), name:l.name, v:0 }); r.v += l.debit - l.credit; });
  const L = Object.values(by).filter(r=>Math.round(r.v)), total = rptSum(L, r=>r.v);
  const leaves = L.map(r=>({ code:r.code, name:r.name, vals:[r.v, rptPct(r.v, total)] }));
  const nodes = rtHierarchy(leaves, 2, true).map(c=>Object.assign(c, { vals:[c.vals[0], rptPct(c.vals[0], total)] }));
  nodes.forEach(c=>(c.children||[]).forEach(k=>{ k.vals = [k.vals[0], rptPct(k.vals[0], total)]; }));
  nodes.push({ id:'tot', label:'جمع هزینه‌ها', vals:[total, rptPct(total, total)], cls:'rt-net rt-final' });
  return rptShell('هزینه‌ها', `${rptKpis([dbKpi('جمع هزینه‌ها', fmtToman(total), `${fmtNum(L.length)} سرفصل`)])}
    ${rptTreeHtml('ex', ['مبلغ', 'سهم'], nodes, { empty:'در این بازه هزینه‌ای نیست' })}
    ${rptNote('هزینه‌ها و بهای تمام‌شده (کد ۵ تا ۹): گروه › حساب کل › معین؛ روی هر ردیف بزنید تا ریزش باز شود.')}`, `${finUnitPicker()}${rptTreeTools('ex')}`);
}
