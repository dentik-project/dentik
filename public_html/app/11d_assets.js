/* ======================= اموال (دارایی‌های ثابت مشهود) — منوی انبار =======================
   ثبت هر دارایی با سریال، محل و تحویل‌گیرنده (migration 0041). حسابداری طبق IAS 16 و IAS 36:
   - شناخت اولیه به بهای تمام‌شده: بدهکار «اموال، ماشین‌آلات و تجهیزات» (۱۲۵۰) در برابر بانک/صندوق، حساب پرداختنی فروشنده یا سرمایه (اموال اول دوره).
   - استهلاک ماهانه از ماه آمادهٔ استفاده شدن (قرارداد نیمهٔ ماه: تحصیل بعد از روز ۱۵ ← از ماه بعد)، به روش خط مستقیم
     یا نزولی دوبرابر (با تغییر به خط مستقیم وقتی بیشتر شود) تا ارزش باقی‌مانده: بدهکار هزینهٔ استهلاک (۶۹۵۰)، بستانکار استهلاک انباشته (۱۲۵۹).
   - کاهش ارزش (IAS 36): بدهکار زیان کاهش ارزش (۶۹۷۰)، بستانکار کاهش ارزش انباشته (۱۲۵۸)؛ استهلاک بعدی روی مبلغ دفتری تازه در عمر باقی‌مانده.
   - تجدید ارزیابی (IAS 16.39-40): افزایش اول زیان کاهش ارزشِ قبلی را برمی‌گرداند (۴۹۶۰) و بقیه به مازاد تجدید ارزیابی (۳۳۱۰)؛ کاهش اول از مازاد و بقیه زیان.
   - واگذاری (IAS 16.67-71): برداشتن بها، استهلاک و کاهش ارزش انباشته؛ مبلغ دریافتی به بانک و تفاوت سود (۴۹۵۰) یا زیان (۶۹۶۰) واگذاری.
   ارزش دفتری این صفحه همان مانده‌های دفتر کل است (هر دو از assetSchedule ساخته می‌شوند). */
const ASSET_ACC = {
  ppe:['1250','اموال، ماشین‌آلات و تجهیزات'], accImp:['1258','کاهش ارزش انباشتهٔ اموال'], accDep:['1259','استهلاک انباشتهٔ اموال'],
  surplus:['3310','مازاد تجدید ارزیابی اموال'], gain:['4950','سود واگذاری اموال'], impRev:['4960','برگشت زیان کاهش ارزش اموال'],
  dep:['6950','هزینهٔ استهلاک اموال'], loss:['6960','زیان واگذاری اموال'], impLoss:['6970','زیان کاهش ارزش اموال'],
};
Object.values(ASSET_ACC).forEach(a=>{ const k = 'asset_' + a[0]; if(!RPT_ACC[k]) RPT_ACC[k] = a; });
const ASSET_METHOD = { manual:'دستی (حسابدار آخر سال ثبت می‌کند)', sl:'خط مستقیم', ddb:'نزولی دوبرابر' };
const ASSET_FUNDING = { opening:'اموال موجود (اول دوره / موجودی اولیه)', cash:'خرید جدید — پرداخت از بانک / صندوق', ap:'خرید جدید — نسیه از تأمین‌کننده' };
const ASSETS = { loaded:false, loading:false, ready:true, list:[], events:[] };
const assetEsc = x => String(x===undefined||x===null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function assetMap(rows, evs){
  ASSETS.list = digitsIn(rows||[]).map(a=>({ id:+a.id, code:a.code||'', name:a.name||'', category:a.category||'', serial:a.serial||'', location:a.location||'',
    custodianUserId: a.custodian_user_id ? String(a.custodian_user_id) : '', unitId:+a.unit_id||0,
    acqYear:a.acq_year, acqMonth:a.acq_month, acqDay:a.acq_day, acqKey:+a.acq_key||0, cost:+a.cost||0, residual:+a.residual||0, lifeMonths:+a.life_months||1,
    method:a.method==='ddb' ? 'ddb' : 'sl', funding:a.funding||'cash', accountId:+a.account_id||0, supplierId:+a.supplier_id||0, openingAccDep:+a.opening_acc_dep||0,
    status:a.status||'active', dispYear:a.disp_year||'', dispMonth:a.disp_month||'', dispDay:a.disp_day||'', dispKey:+a.disp_key||0,
    dispAmount:+a.disp_amount||0, dispAccountId:+a.disp_account_id||0, dispNote:a.disp_note||'', note:a.note||'' }));
  ASSETS.events = digitsIn(evs||[]).map(e=>({ id:+e.id, assetId:+e.asset_id, kind:e.kind, year:e.year, month:e.month, day:e.day, key:+e.date_key||0, amount:+e.amount||0, note:e.note||'' }));
  ASSETS.loaded = true;
  if(typeof RPT_MEMO!=='undefined') RPT_MEMO = null;
}
async function loadAssets(){
  try{ const r = await api('assets_list'); ASSETS.ready = r.ready!==false; assetMap(r.assets, r.events); }
  catch(e){ ASSETS.ready = false; ASSETS.loaded = true; }
}
function assetsEnsure(){ if(!ASSETS.loaded && !ASSETS.loading){ ASSETS.loading = true; loadAssets().then(()=>{ ASSETS.loading = false; render(); }); } }

/* ---- جدول استهلاک ---- */
const assetMonthEnd = (y, m) => y*10000 + m*100 + (m<=6 ? 31 : m<=11 ? 30 : 29);
const assetYM = key => [Math.floor(key/10000), Math.floor(key/100)%100, key%100];
function assetTodayKey(){ const t = getCurrentPersianYMD(); return finKey(t.year, t.month, t.day); }
/* ماه‌به‌ماه تا پایان عمر یا واگذاری (و تا ماه uptoKey اگر داده شود). هر ردیف: key پایان ماه، dep، رویدادهای همان ماه، مانده‌ها */
function assetSchedule(a, uptoKey){
  const evs = ASSETS.events.filter(e=>e.assetId===a.id).sort((x, y)=>x.key-y.key || x.id-y.id);
  let [y, m, d] = assetYM(a.acqKey); if(d>15){ m++; if(m>12){ m = 1; y++; } }
  /* واگذاری: تا روز ۱۵ همان ماه استهلاک ندارد، بعد از آن ماه کامل */
  let endKey = Infinity;
  if(a.dispKey){ const [dy, dm, dd] = assetYM(a.dispKey); endKey = dd>15 ? assetMonthEnd(dy, dm) : (dm===1 ? assetMonthEnd(dy-1, 12) : assetMonthEnd(dy, dm-1)); }
  const S = { gross:a.cost, accDep:a.openingAccDep, accImp:0, surplus:0, impLossTotal:0 };
  const nbv = () => S.gross - S.accDep - S.accImp;
  const rows = []; let remaining = a.method==='manual' ? 0 : Math.max(1, a.lifeMonths), ei = 0;
  const applyEvent = (e, row) => {
    const x = { e, ppe:0, accImp:0, surplus:0, impLoss:0, impRev:0 };
    if(e.kind==='dep'){ const amt = Math.min(e.amount, Math.max(0, nbv())); x.manDep = amt; S.accDep += amt; }
    else if(e.kind==='impair'){ const amt = Math.min(e.amount, Math.max(0, nbv())); x.accImp = amt; x.impLoss = amt; S.accImp += amt; S.impLossTotal += amt; }
    else if(e.amount>0){ const rev = Math.min(e.amount, S.impLossTotal); x.impRev = rev; x.accImp = -rev; S.accImp -= rev; S.impLossTotal -= rev;
      x.ppe = e.amount - rev; x.surplus = e.amount - rev; S.gross += x.ppe; S.surplus += x.surplus; }
    else { const dn = Math.min(-e.amount, Math.max(0, nbv())), fromSur = Math.min(dn, S.surplus); x.surplus = -fromSur; x.ppe = -fromSur; S.gross -= fromSur; S.surplus -= fromSur;
      const rest = dn - fromSur; x.accImp = rest; x.impLoss = rest; S.accImp += rest; S.impLossTotal += rest; }
    row.events.push(x);
  };
  const uptoME = uptoKey ? assetMonthEnd(...assetYM(uptoKey).slice(0, 2)) : Infinity, evOk = e => (!a.dispKey || e.key < a.dispKey) && (!uptoKey || e.key <= uptoKey);
  while(remaining > 0){
    const mk = assetMonthEnd(y, m);
    if(mk > endKey || mk > uptoME) break;
    const row = { key:mk, y, m, dep:0, events:[] };
    while(ei < evs.length && evs[ei].key <= mk && evOk(evs[ei])){ applyEvent(evs[ei], row); ei++; }
    const base = Math.max(0, nbv() - a.residual), sl = base / remaining;
    let dep = a.method==='ddb' ? Math.max(nbv() * 2 / Math.max(1, a.lifeMonths), sl) : sl;
    dep = remaining===1 ? Math.round(base) : Math.round(Math.min(dep, base));
    row.dep = dep; S.accDep += dep; remaining--;
    Object.assign(row, { accDep:S.accDep, accImp:S.accImp, gross:S.gross, nbv:nbv() });
    rows.push(row);
    m++; if(m>12){ m = 1; y++; }
  }
  /* رویدادهای بعد از پایان عمر (تا واگذاری) */
  while(ei < evs.length && evOk(evs[ei])){
    const [ey, em] = assetYM(evs[ei].key), row = { key:assetMonthEnd(ey, em), y:ey, m:em, dep:0, events:[] }; applyEvent(evs[ei], row); ei++;
    Object.assign(row, { accDep:S.accDep, accImp:S.accImp, gross:S.gross, nbv:nbv() }); rows.push(row);
  }
  return { rows, S, nbv:nbv() };
}
/* وضعیت دارایی تا امروز (برای جدول): بها، استهلاک انباشته، کاهش ارزش، ارزش دفتری */
function assetNow(a){
  const t = assetTodayKey(), r = assetSchedule(a, t);
  const disposed = a.dispKey && a.dispKey <= t;
  return { gross:r.S.gross, accDep:r.S.accDep, accImp:r.S.accImp, nbv: disposed ? 0 : r.nbv, carryAtDisp:r.nbv, disposed, depThisYear: r.rows.filter(x=>x.y===assetYM(t)[0]).reduce((s, x)=>s + x.dep + x.events.reduce((q, v)=>q + (v.manDep||0), 0), 0) };
}

/* ---- سندهای دفتر کل (فراخوانی از rptLedger) ---- */
function assetLedgerEntries(E, ln){
  if(!ASSETS.loaded || !ASSETS.list.length) return;
  const upto = (()=>{ const [y, m] = assetYM(assetTodayKey()); return assetMonthEnd(y, m); })();
  const depByMonth = {};
  ASSETS.list.forEach(a=>{
    const nm = ` — ${a.name}`, u = { unitId:a.unitId||0 };
    /* تحصیل */
    const L = [ ln(ASSET_ACC.ppe, ASSET_ACC.ppe[1] + nm, a.cost, 0, u) ];
    if(a.funding==='cash'){ const acc = (FIN.accounts||[]).find(x=>x.id===a.accountId); L.push(ln(RPT_ACC.cash, `${RPT_ACC.cash[1]} — ${acc ? acc.name : ''}`, 0, a.cost, { accId:a.accountId, unitId:acc ? acc.unitId : 0 })); }
    else if(a.funding==='ap'){ const c = custById(a.supplierId); L.push(ln(RPT_ACC.ap, `${RPT_ACC.ap[1]} — ${c ? c.name : ''}`, 0, a.cost, { pid:a.supplierId })); }
    else { if(a.openingAccDep) L.push(ln(ASSET_ACC.accDep, ASSET_ACC.accDep[1] + nm, 0, a.openingAccDep, u)); L.push(ln(RPT_ACC.equity, null, 0, a.cost - a.openingAccDep)); }
    E.push({ key:a.acqKey, doc:`${a.funding==='opening' ? 'اموال اول دوره' : 'تحصیل اموال'} ${faDigits(a.code||'')}`, desc:a.name, kind:'asset', ref:a, lines:L });
    const sch = assetSchedule(a, upto);
    sch.rows.forEach(r=>{
      if(r.dep){ const g = depByMonth[r.key] = depByMonth[r.key] || { n:0, L:[] }; g.n++; g.L.push(ln(ASSET_ACC.dep, null, r.dep, 0, u), ln(ASSET_ACC.accDep, ASSET_ACC.accDep[1] + nm, 0, r.dep, u)); }
      r.events.forEach(x=>{ const e = x.e, L2 = [];
        if(x.manDep) L2.push(ln(ASSET_ACC.dep, null, x.manDep, 0, u), ln(ASSET_ACC.accDep, ASSET_ACC.accDep[1] + nm, 0, x.manDep, u));
        if(x.ppe) L2.push(ln(ASSET_ACC.ppe, ASSET_ACC.ppe[1] + nm, Math.max(x.ppe, 0), Math.max(-x.ppe, 0), u));
        if(x.accImp) L2.push(ln(ASSET_ACC.accImp, ASSET_ACC.accImp[1] + nm, Math.max(-x.accImp, 0), Math.max(x.accImp, 0), u));
        if(x.surplus) L2.push(ln(ASSET_ACC.surplus, null, Math.max(-x.surplus, 0), Math.max(x.surplus, 0)));
        if(x.impLoss) L2.push(ln(ASSET_ACC.impLoss, null, x.impLoss, 0, u));
        if(x.impRev) L2.push(ln(ASSET_ACC.impRev, null, 0, x.impRev, u));
        if(L2.length) E.push({ key:e.key, doc:`${e.kind==='dep' ? 'استهلاک (دستی)' : e.kind==='impair' ? 'کاهش ارزش' : 'تجدید ارزیابی'} اموال ${faDigits(a.code||'')}`, desc:`${a.name}${e.note ? ' — ' + e.note : ''}`, kind:'asset', ref:a, lines:L2 }); });
    });
    /* واگذاری */
    if(a.dispKey && a.dispKey <= assetTodayKey()){
      const s = sch.S, carry = s.gross - s.accDep - s.accImp, gl = a.dispAmount - carry, L3 = [];
      if(s.accDep) L3.push(ln(ASSET_ACC.accDep, ASSET_ACC.accDep[1] + nm, s.accDep, 0, u));
      if(s.accImp) L3.push(ln(ASSET_ACC.accImp, ASSET_ACC.accImp[1] + nm, s.accImp, 0, u));
      if(a.dispAmount){ const acc = (FIN.accounts||[]).find(x=>x.id===a.dispAccountId); L3.push(ln(RPT_ACC.cash, `${RPT_ACC.cash[1]} — ${acc ? acc.name : ''}`, a.dispAmount, 0, { accId:a.dispAccountId, unitId:acc ? acc.unitId : 0 })); }
      L3.push(ln(ASSET_ACC.ppe, ASSET_ACC.ppe[1] + nm, 0, s.gross, u));
      if(gl>0) L3.push(ln(ASSET_ACC.gain, null, 0, gl, u)); else if(gl<0) L3.push(ln(ASSET_ACC.loss, null, -gl, 0, u));
      E.push({ key:a.dispKey, doc:`واگذاری اموال ${faDigits(a.code||'')}`, desc:`${a.name}${a.dispNote ? ' — ' + a.dispNote : ''}`, kind:'asset', ref:a, lines:L3 });
    }
  });
  Object.keys(depByMonth).forEach(k=>{ const g = depByMonth[k], [y, m] = assetYM(+k);
    E.push({ key:+k, doc:`استهلاک ${MONTHS[m-1]} ${faDigits(y)}`, desc:`${fmtNum(g.n)} قلم اموال`, kind:'depreciation', lines:g.L }); });
}

/* ---- صفحهٔ اموال ---- */
const assetCan = () => perm('asset.edit');
const assetUserName = id => (APP_USERS.find(u=>String(u.id)===String(id))||{}).fullName || '';
function pageAssetsTab(){
  assetsEnsure();
  if(canFin()) finEnsure();
  const N = new Map(ASSETS.list.map(a=>[a.id, assetNow(a)]));
  const cols = [
    { id:'code', label:'کد', keepDigits:true, filter:true, sort:a=>a.code, text:a=>a.code, cell:a=>`<span class="num">${assetEsc(a.code)}</span>` },
    { id:'name', label:'نام دارایی', strong:true, align:'right', filter:true, sort:a=>a.name, text:a=>a.name, cell:a=>assetEsc(a.name) },
    { id:'category', label:'گروه', defaultHidden:true, filter:true, text:a=>a.category, cell:a=>assetEsc(a.category)||'—' },
    { id:'serial', label:'سریال', defaultHidden:true, keepDigits:true, filter:true, text:a=>a.serial, cell:a=>a.serial ? `<span class="num">${assetEsc(a.serial)}</span>` : '—' },
    { id:'location', label:'محل', filter:true, text:a=>a.location, cell:a=>assetEsc(a.location)||'—' },
    { id:'custodian', label:'تحویل‌گیرنده', filter:true, text:a=>assetUserName(a.custodianUserId), cell:a=>assetEsc(assetUserName(a.custodianUserId))||'—' },
    { id:'acq', label:'تاریخ تحصیل', range:'date', sort:a=>a.acqKey, text:a=>fmtDateShort(a.acqDay, a.acqMonth, a.acqYear), cell:a=>`<span class="num">${fmtDateShort(a.acqDay, a.acqMonth, a.acqYear)}</span>` },
    { id:'method', label:'روش استهلاک', defaultHidden:true, text:a=>ASSET_METHOD[a.method], cell:a=>ASSET_METHOD[a.method] },
    { id:'life', label:'عمر مفید (ماه)', defaultHidden:true, sort:a=>a.lifeMonths, text:a=>String(a.lifeMonths), cell:a=>`<span class="num">${fmtNum(a.lifeMonths)}</span>` },
    { id:'cost', label:'بهای تمام‌شده', range:'num', sort:a=>N.get(a.id).gross, total:L=>`<b class="num">${fmtMoney(L.reduce((t, a)=>t + N.get(a.id).gross, 0))}</b>`, text:a=>String(N.get(a.id).gross), cell:a=>`<span class="num">${fmtMoney(N.get(a.id).gross)}</span>` },
    { id:'accdep', label:'استهلاک انباشته', range:'num', sort:a=>N.get(a.id).accDep, total:L=>`<b class="num">${fmtMoney(L.reduce((t, a)=>t + N.get(a.id).accDep, 0))}</b>`, text:a=>String(N.get(a.id).accDep), cell:a=>`<span class="num">${fmtMoney(N.get(a.id).accDep)}</span>` },
    { id:'imp', label:'کاهش ارزش انباشته', range:'num', defaultHidden:true, sort:a=>N.get(a.id).accImp, total:L=>`<b class="num">${fmtMoney(L.reduce((t, a)=>t + N.get(a.id).accImp, 0))}</b>`, text:a=>String(N.get(a.id).accImp), cell:a=>`<span class="num">${fmtMoney(N.get(a.id).accImp)}</span>` },
    { id:'nbv', label:'ارزش دفتری', range:'num', sort:a=>N.get(a.id).nbv, total:L=>`<b class="num">${fmtMoney(L.reduce((t, a)=>t + N.get(a.id).nbv, 0))}</b>`, text:a=>String(N.get(a.id).nbv), cell:a=>`<b class="num">${fmtMoney(N.get(a.id).nbv)}</b>` },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['active','در اختیار'],['disposed','واگذارشده']], match:(a,v)=>(N.get(a.id).disposed ? 'disposed' : 'active')===v,
      text:a=>N.get(a.id).disposed ? 'واگذارشده' : 'در اختیار', cell:a=>N.get(a.id).disposed ? stPill('واگذارشده','n') : stPill('در اختیار','g') },
  ];
  const ready = ASSETS.ready;
  return pageShell({ title:'اموال', tableKey:'assets', tools:`${dtToolsHtml('assets', cols)}${perm('asset.create') && ready ? `<button class="btn" onclick="openAsset('new')">+ دارایی</button>` : ''}`, body:`
    ${!ready ? `<div class="tf-note tf-keep">جدول اموال هنوز ساخته نشده — migration 0041 را اجرا کنید.</div>` : ''}
    ${dentikTable('assets', { select:true, cols, list:ASSETS.list.slice().sort((a, b)=>b.acqKey-a.acqKey || b.id-a.id), emptyText: ASSETS.loaded ? 'هنوز دارایی‌ای ثبت نشده — با «+» اولین دارایی (مثلاً لپ‌تاپ، میز، دستگاه) را ثبت کنید.' : 'در حال دریافت…', rowClick:a=>`openAsset(${a.id})` })}
    <div class="tf-note">ارزش دفتری = بها − استهلاک انباشته − کاهش ارزش انباشته، تا امروز. استهلاک ماهانه، کاهش ارزش، تجدید ارزیابی و واگذاری خودکار در دفتر کل (حساب‌های ۱۲۵۰، ۱۲۵۸، ۱۲۵۹، ۶۹۵۰) ثبت می‌شود و همین عددها را تغییر می‌دهد.
      اگر دارایی را با این فرم «پرداخت از بانک» یا «نسیه» ثبت کردید، همان خرید را دوباره به‌صورت پرداخت هزینه ثبت نکنید.</div>` });
}

/* ---- فرم دارایی ---- */
function openAsset(id){
  if(id==='new'){ const t = getCurrentPersianYMD(); state.assetForm = { id:null, name:'', code:'', category:'', serial:'', location:'', custodianUserId:'', unitId:0,
    acqYear:t.year, acqMonth:t.month, acqDay:t.day, cost:0, residual:0, lifeMonths:60, method:'manual', funding:'opening', accountId:0, supplierId:0, openingAccDep:0,
    disposed:false, dispAmount:0, dispAccountId:0, dispNote:'', note:'' }; }
  else { const a = ASSETS.list.find(x=>x.id===+id); if(!a) return; state.assetForm = Object.assign({}, a, { disposed:!!a.dispKey }); }
  state.assetTab = 'info'; state.assetEv = null; render();
}
function closeAsset(){ state.assetForm = null; state.assetEv = null; render(); }
function assetVal(id){ return (document.getElementById(id)||{}).value || ''; }
function assetRead(){
  const F = state.assetForm; if(!F) return;
  const g = (id, k, num) => { const el = document.getElementById(id); if(el) F[k] = num===2 ? moneyOut(el.value) : num ? parseFa(el.value) : el.value; };   /* 2 = مبلغ (واحد ورود) */
  g('as-name','name'); g('as-code','code'); g('as-cat','category'); g('as-serial','serial'); g('as-loc','location'); g('as-cust','custodianUserId'); g('as-note','note');
  g('as-cost','cost',2); g('as-res','residual',2); g('as-life','lifeMonths',1); g('as-method','method'); g('as-fund','funding'); g('as-acc','accountId',1); g('as-opdep','openingAccDep',2);
  g('as-dispamt','dispAmount',2); g('as-dispacc','dispAccountId',1); g('as-dispnote','dispNote');
  const sup = document.getElementById('as-sup'); if(sup){ const n = srchNorm(sup.value), c = CUSTOMERS.find(x=>!x.mergedInto && srchNorm(x.name)===n); F.supplierId = c ? c.id : 0; F.supplierText = sup.value; }
  const y = document.getElementById('cal-date-year-asacq'); if(y){ F.acqYear = y.value; F.acqMonth = assetVal('cal-date-month-asacq'); F.acqDay = assetVal('cal-date-day-asacq'); }
  const dy = document.getElementById('cal-date-year-asdisp'); if(dy){ F.dispYear = dy.value; F.dispMonth = assetVal('cal-date-month-asdisp'); F.dispDay = assetVal('cal-date-day-asdisp'); }
}
function assetSetFunding(v){ assetRead(); state.assetForm.funding = v; render(); }
function assetSetTab(t){ assetRead(); state.assetTab = t; render(); }
function assetToggleDisp(on){ assetRead(); const F = state.assetForm; F.disposed = on; if(on && !F.dispYear){ const t = getCurrentPersianYMD(); Object.assign(F, { dispYear:t.year, dispMonth:t.month, dispDay:t.day }); } render(); }
function assetFormHtml(){
  const F = state.assetForm; if(!F) return '';
  const isEdit = !!F.id, can = isEdit ? perm('asset.edit') : perm('asset.create'), money = (id, v, ph) => `<input id="${id}" class="num" inputmode="numeric" value="${v ? moneyIn(v) : ''}" placeholder="${ph||'۰'}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" ${can ? '' : 'disabled'}/>`;
  const txt = (id, v, ph) => `<input id="${id}" value="${assetEsc(v)}" placeholder="${ph||''}" ${can ? '' : 'disabled'}/>`;
  const accOpts = sel => `<option value="">— انتخاب حساب —</option>` + (FIN.accounts||[]).filter(a=>a.active!==false || a.id===sel).map(a=>`<option value="${a.id}" ${a.id===sel ? 'selected' : ''}>${assetEsc(a.name)}</option>`).join('');
  const sups = CUSTOMERS.filter(c=>!c.mergedInto && (personHasRole(c, 'supplier') || c.id===F.supplierId));
  const supName = F.supplierText!==undefined ? F.supplierText : ((custById(F.supplierId)||{}).name || '');
  const cats = [...new Set(ASSETS.list.map(a=>a.category).filter(Boolean).concat(['رایانه و تجهیزات اداری','اثاثه و منصوبات','ماشین‌آلات و ابزار کارگاه','وسایط نقلیه','ساختمان و تأسیسات']))];
  const tabs = [['info','مشخصات و ارزش']].concat(isEdit ? [['events','استهلاک'], ['disposal','واگذاری']].concat(F.method!=='manual' ? [['schedule','جدول استهلاک خودکار']] : []) : []);
  const t = state.assetTab || 'info', show = k => t===k ? '' : 'style="display:none"';
  let body = '';
  body += `<div ${show('info')}><div class="ip-head ip-3">
      <div class="field"><label>دارایی *</label>${txt('as-name', F.name, 'مثلاً لپ‌تاپ ایسوس، یخچال ویترینی')}</div>
      <div class="field"><label>کد اموال</label>${txt('as-code', F.code, 'خودکار (FA-0001)')}</div>
      <div class="field"><label>گروه</label><input id="as-cat" list="as-cat-list" value="${assetEsc(F.category)}" placeholder="انتخاب یا تایپ" ${can ? '' : 'disabled'}/><datalist id="as-cat-list">${cats.map(c=>`<option value="${assetEsc(c)}"></option>`).join('')}</datalist></div>
      <div class="field"><label>سریال / پلاک</label>${txt('as-serial', F.serial, 'شمارهٔ سریال سازنده یا برچسب اموال')}</div>
      <div class="field"><label>محل استقرار</label>${txt('as-loc', F.location, 'مثلاً فروشگاه، کارگاه، دفتر')}</div>
      <div class="field"><label>تحویل‌گیرنده</label><select id="as-cust" ${can ? '' : 'disabled'}><option value="">—</option>${APP_USERS.filter(u=>u.active!==false || String(u.id)===String(F.custodianUserId)).map(u=>`<option value="${u.id}" ${String(u.id)===String(F.custodianUserId) ? 'selected' : ''}>${assetEsc(u.fullName)}</option>`).join('')}</select></div>
    </div><div class="field"><label>توضیح</label><textarea id="as-note" rows="2" ${can ? '' : 'disabled'}>${assetEsc(F.note)}</textarea></div></div>`;
  body += `<div ${show('info')} style="margin-top:10px"><div class="ip-head ip-3">
      <div class="field"><label>تاریخ تحصیل *</label>${calendarPopupHtml('asacq', F.acqYear, F.acqMonth, F.acqDay)}</div>
      <div class="field"><label>ارزش / بهای دارایی (تومان) *</label>${money('as-cost', F.cost)}</div>
      ${F.method!=='manual' ? `<div class="field"><label>ارزش باقی‌مانده (اسقاط)</label>${money('as-res', F.residual)}</div>` : ''}
      ${F.method!=='manual' ? `<div class="field"><label>عمر مفید (ماه) *</label><input id="as-life" class="num" inputmode="numeric" value="${F.lifeMonths ? faDigits(F.lifeMonths) : ''}" placeholder="مثلاً ۶۰" oninput="this.value=faDigits(parseFa(this.value)||'')" ${can ? '' : 'disabled'}/></div>` : ''}
      <div class="field"><label>استهلاک</label><select id="as-method" onchange="assetRead();state.assetForm.method=this.value;render()" ${can ? '' : 'disabled'}>${Object.entries(ASSET_METHOD).map(([k, l])=>`<option value="${k}" ${F.method===k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label>نحوه ثبت</label><select id="as-fund" onchange="assetSetFunding(this.value)" ${can ? '' : 'disabled'}>${Object.entries(ASSET_FUNDING).map(([k, l])=>`<option value="${k}" ${F.funding===k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      ${F.funding==='cash' ? `<div class="field"><label>پرداخت از حساب *</label><select id="as-acc" ${can ? '' : 'disabled'}>${accOpts(F.accountId)}</select></div>` : ''}
      ${F.funding==='ap' ? `<div class="field"><label>تأمین‌کننده *</label><input id="as-sup" list="as-sup-list" value="${assetEsc(supName)}" placeholder="نام تأمین‌کننده" ${can ? '' : 'disabled'}/><datalist id="as-sup-list">${sups.map(c=>`<option value="${assetEsc(c.name)}"></option>`).join('')}</datalist></div>` : ''}
      ${F.funding==='opening' ? `<div class="field"><label>استهلاک انباشته تا امروز (موجودی اولیه)</label>${money('as-opdep', F.openingAccDep)}</div>` : ''}
    </div>
    <div class="tf-note">${F.funding==='opening' ? 'موجودی اولیه (اول دوره): ارزش دارایی و استهلاک انباشتهٔ تا امروز را وارد کنید؛ مقابل حقوق صاحبان سرمایه ثبت می‌شود.' : 'برای خرید جدید، بها مقابل بانک یا حساب تأمین‌کننده ثبت می‌شود؛ همان خرید را دوباره پرداخت هزینه نزنید.'}
      استهلاک را حسابدار آخر سال از تب «استهلاک» دستی ثبت می‌کند (یا در «استهلاک» گزینهٔ خودکار را انتخاب کنید).</div></div>`;
  if(isEdit){
    const a = ASSETS.list.find(x=>x.id===F.id) || F, sch = assetSchedule(a), today = assetTodayKey();
    body += `<div ${show('schedule')}>${assetScheduleTableHtml(sch, today)}</div>`;
    body += `<div ${show('events')}>${assetEventsHtml(a, can)}</div>`;
    body += `<div ${show('disposal')}>
      <label class="tf-check" style="margin-bottom:10px"><input type="checkbox" ${F.disposed ? 'checked' : ''} onchange="assetToggleDisp(this.checked)" ${can ? '' : 'disabled'}/> این دارایی فروخته، اسقاط یا از رده خارج شده است</label>
      ${F.disposed ? `<div class="ip-head ip-3"><div class="field"><label>تاریخ واگذاری</label>${calendarPopupHtml('asdisp', F.dispYear, F.dispMonth, F.dispDay)}</div>
        <div class="field"><label>مبلغ دریافتی (صفر = اسقاط)</label>${money('as-dispamt', F.dispAmount)}</div>
        <div class="field"><label>واریز به حساب</label><select id="as-dispacc" ${can ? '' : 'disabled'}>${accOpts(F.dispAccountId)}</select></div></div>
        <div class="field"><label>شرح</label>${txt('as-dispnote', F.dispNote, 'مثلاً فروش به …، سرقت، خرابی')}</div>
        ${(()=>{ const s = assetSchedule(Object.assign({}, a, { dispKey:finKey(F.dispYear, F.dispMonth, F.dispDay) })).S, c = s.gross - s.accDep - s.accImp, gl = (F.dispAmount||0) - c; return `<div class="tf-note">ارزش دفتری در تاریخ واگذاری حدود <b class="num">${fmtMoney(c)}</b> ریال — ${gl>=0 ? `سود واگذاری <b class="num">${fmtMoney(gl)}</b>` : `زیان واگذاری <b class="num">${fmtMoney(-gl)}</b>`}. بعد از ذخیره، استهلاک متوقف و دارایی از دفاتر برداشته می‌شود.</div>`; })()}` : ''}</div>`;
  }
  const now = isEdit ? assetNow(ASSETS.list.find(x=>x.id===F.id) || F) : null;
  const summary = now ? `<div class="as-sum"><span>بها <b class="num">${fmtMoney(now.gross)}</b></span><span>استهلاک انباشته <b class="num">${fmtNum(now.accDep)}</b></span>${now.accImp ? `<span>کاهش ارزش <b class="num">${fmtNum(now.accImp)}</b></span>` : ''}<span>ارزش دفتری امروز <b class="num">${fmtNum(now.nbv)}</b></span>${now.disposed ? stPill('واگذارشده','n') : ''}</div>` : '';
  return stdFormHtml({ entity:'دارایی', isEdit, name:F.name || '', width:860, stayOpen:true, noPrint:true, formKey:'asset', recordId:F.id, readOnly:!can,
    onSave: can ? 'saveAsset()' : null, onClose:'closeAsset', onDelete: isEdit && can ? `deleteAsset(${F.id})` : null, body:`${summary}
      ${stdTabsHtml(tabs, t, 'assetSetTab')}<div style="margin-top:12px">${body}</div>` });
}
function assetScheduleTableHtml(sch, today){
  if(!sch.rows.length) return '<div class="fin-dim">ردیفی نیست.</div>';
  const evTxt = r => r.events.map(x=>x.e.kind==='impair' ? `کاهش ارزش ${fmtMoney(x.e.amount)}` : `تجدید ارزیابی ${x.e.amount>0 ? '+' : '−'}${fmtMoney(Math.abs(x.e.amount))}`).join('، ');
  /* سال‌به‌سال جمع و ماه‌ها زیرش */
  const years = {}; sch.rows.forEach(r=>{ (years[r.y] = years[r.y] || []).push(r); });
  const ty = assetYM(today)[0];
  return `<div class="ip-wrap" style="max-height:420px;overflow:auto"><table class="fin-jr"><thead><tr><th>دوره</th><th>استهلاک</th><th>استهلاک انباشته</th><th>کاهش ارزش انباشته</th><th>ارزش دفتری پایان دوره</th><th>رویداد</th></tr></thead><tbody>
    ${Object.keys(years).map(y=>{ const R = years[y], last = R[R.length-1], sum = R.reduce((s, r)=>s + r.dep, 0);
      return `<tr class="as-yr ${+y===ty ? 'cur' : ''}"><td><b>سال ${faDigits(y)}</b></td><td class="num"><b>${fmtMoney(sum)}</b></td><td class="num">${fmtMoney(last.accDep)}</td><td class="num">${fmtMoney(last.accImp)}</td><td class="num"><b>${fmtMoney(last.nbv)}</b></td><td></td></tr>`
        + R.map(r=>`<tr class="${r.key>today ? 'fin-dim' : ''}"><td>${MONTHS[r.m-1]}</td><td class="num">${fmtMoney(r.dep)}</td><td class="num">${fmtMoney(r.accDep)}</td><td class="num">${fmtMoney(r.accImp)}</td><td class="num">${fmtMoney(r.nbv)}</td><td>${evTxt(r)}</td></tr>`).join(''); }).join('')}
    </tbody></table></div><div class="tf-note">ماه‌های کم‌رنگ هنوز نرسیده‌اند (پیش‌بینی). سند استهلاک هر ماه در پایان همان ماه در دفتر کل می‌آید.</div>`;
}
function assetEventsHtml(a, can){
  const evs = ASSETS.events.filter(e=>e.assetId===a.id).sort((x, y)=>x.key-y.key);
  const E = state.assetEv;
  return `<table class="fin-jr"><thead><tr><th>تاریخ</th><th>نوع</th><th>مبلغ</th><th>شرح</th><th></th></tr></thead><tbody>
    ${evs.map(e=>`<tr><td class="num">${fmtDateShort(e.day, e.month, e.year)}</td><td>${e.kind==='dep' ? stPill('استهلاک','n') : e.kind==='impair' ? stPill('کاهش ارزش','r') : stPill('تجدید ارزیابی','b')}</td><td class="num">${e.amount<0 ? '−' : ''}${fmtMoney(Math.abs(e.amount))}</td><td>${assetEsc(e.note)}</td>
      <td>${can ? `<button type="button" class="ip-del" title="حذف" onclick="deleteAssetEvent(${e.id})">×</button>` : ''}</td></tr>`).join('') || '<tr><td colspan="5" class="fin-dim">رویدادی ثبت نشده</td></tr>'}</tbody></table>
    ${can ? (E ? `<div class="ip-head ip-3" style="margin-top:12px">
        <div class="field"><label>نوع</label><select id="asev-kind"><option value="dep" ${E.kind==='dep' ? 'selected' : ''}>استهلاک (ثبت دستی حسابدار)</option><option value="impair" ${E.kind==='impair' ? 'selected' : ''}>کاهش ارزش</option><option value="reval" ${E.kind==='reval' ? 'selected' : ''}>تجدید ارزیابی (+ افزایش / − کاهش)</option></select></div>
        <div class="field"><label>تاریخ</label>${calendarPopupHtml('asev', E.year, E.month, E.day)}</div>
        <div class="field"><label>مبلغ (تومان)</label><input id="asev-amt" class="num" inputmode="numeric" placeholder="برای کاهش در تجدید ارزیابی: با − شروع کنید"/></div></div>
        <div class="field"><label>شرح / مستند</label><input id="asev-note" placeholder="مثلاً گزارش کارشناس رسمی، خرابی جزئی"/></div>
        <div class="bp-outs"><button type="button" class="btn" onclick="saveAssetEvent()">ثبت رویداد</button><button type="button" class="btn secondary" onclick="state.assetEv=null;render()">انصراف</button></div>`
      : `<button type="button" class="inv-add" style="margin-top:10px" onclick="assetNewEvent()">+ ثبت استهلاک (یا کاهش ارزش / تجدید ارزیابی)</button>`) : ''}
    <div class="tf-note">کاهش ارزش وقتی است که مبلغ بازیافتنی (بیشترِ ارزش فروش منهای مخارج و ارزش استفاده) کمتر از ارزش دفتری شود. بعد از هر رویداد، استهلاک ماه‌های بعد روی ارزش دفتری تازه در عمر باقی‌مانده محاسبه می‌شود.</div>`;
}
function assetNewEvent(){ assetRead(); const t = getCurrentPersianYMD(); state.assetEv = { kind:'dep', year:t.year, month:t.month, day:t.day }; render(); }
async function saveAssetEvent(){
  const F = state.assetForm; if(!F || !F.id) return;
  const raw = assetVal('asev-amt'), neg = /^\s*[-−]/.test(raw), amount = moneyOut(raw) * (neg ? -1 : 1);
  const body = { assetId:F.id, kind:assetVal('asev-kind'), year:assetVal('cal-date-year-asev'), month:assetVal('cal-date-month-asev'), day:assetVal('cal-date-day-asev'), amount, note:assetVal('asev-note') };
  try{ await api('asset_event_save', {method:'POST', body}); state.assetEv = null; await assetReload(); showToast('رویداد ثبت شد'); render(); }
  catch(e){ alert(e.message || 'ثبت نشد'); }
}
async function deleteAssetEvent(id){
  if(!await dkConfirm('این رویداد حذف شود؟')) return;
  try{ await api('asset_event_delete', {method:'POST', body:{id}}); await assetReload(); render(); }catch(e){ alert(e.message || 'حذف نشد'); }
}
async function assetReload(){ await loadAssets(); if(FIN.loaded && canFin()) await loadFinData(); RPT_MEMO = null; }
async function saveAsset(){
  assetRead();
  const F = state.assetForm; if(!F) return;
  if(!String(F.name||'').trim()){ alert('نام دارایی را بنویسید.'); state.assetTab = 'info'; render(); return; }
  if(!F.cost){ alert('بهای تمام‌شده را وارد کنید.'); state.assetTab = 'value'; render(); return; }
  if(F.funding==='ap' && !F.supplierId){ alert('تأمین‌کننده را از فهرست انتخاب کنید.'); state.assetTab = 'value'; render(); return; }
  const body = { id:F.id||0, name:F.name, code:F.code, category:F.category, serial:F.serial, location:F.location, custodianUserId:F.custodianUserId, unitId:F.unitId, note:F.note,
    acqYear:F.acqYear, acqMonth:F.acqMonth, acqDay:F.acqDay, cost:F.cost, residual:F.residual, lifeMonths:F.lifeMonths, method:F.method, funding:F.funding,
    accountId:F.accountId, supplierId:F.supplierId, openingAccDep:F.openingAccDep,
    disposed:F.disposed ? 1 : 0, dispYear:F.dispYear, dispMonth:F.dispMonth, dispDay:F.dispDay, dispAmount:F.dispAmount, dispAccountId:F.dispAccountId, dispNote:F.dispNote };
  try{
    const r = await api('asset_save', {method:'POST', body});
    await assetReload();
    const a = ASSETS.list.find(x=>x.id===+r.id);
    if(a) state.assetForm = Object.assign({}, a, { disposed:!!a.dispKey });
    sfForgetInputs('closeAsset'); showToast('دارایی ثبت شد'); render(); return true;
  }catch(e){ alert(e.message || 'خطا در ثبت'); }
}
async function deleteAsset(id){
  if(!await dkConfirm('این دارایی و همهٔ سندهای حسابداری‌اش حذف شود؟ (اگر فروخته یا اسقاط شده، به‌جای حذف «واگذاری» را ثبت کنید)')) return;
  try{ await api('asset_delete', {method:'POST', body:{id}}); state.assetForm = null; await assetReload(); render(); }catch(e){ alert(e.message || 'حذف نشد'); }
}
