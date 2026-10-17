/* ======================= نمای مدیرعامل (0049) =======================
   یک کارت بالای داشبورد (دسترسی dash.ceo): فروش دوره در برابر دورهٔ قبل، دریافتی، موجودی نقد و بانک، مطالبات و بدهی‌ها،
   انحراف بودجهٔ هزینه از ابتدای سال، فرصت‌های باز و تسک‌های معوق. خلاصهٔ هفتگی همین عددها با پیامک برای شماره‌های
   «پیامک › تنظیمات › خلاصهٔ هفتگی مدیر» می‌رود: روز و ساعت تعیین‌شده، اولین بار که کسی با این دسترسی برنامه را باز کند (سرور هفته‌ای یک بار می‌فرستد). */
const CEO = { memo:null, key:'', ran:false };
function ceoPeople(){
  /* مطالبات و بدهی‌ها از دفتر طرف حساب‌ها (همان گزارش «بدهکاران و بستانکاران»)؛ با هر ذخیره دوباره حساب می‌شود */
  const key = LOADER_EPOCH + '|' + SALES.length + '|' + ((FIN.txns||[]).length);
  if(CEO.memo && CEO.key===key) return CEO.memo;
  let rec = 0, pay = 0;
  try{ rptPersons(0, 99999999).forEach(r=>{ const c = Math.round(r.close); if(c>0) rec += c; else pay -= c; }); }catch(e){}
  CEO.key = key; CEO.memo = { rec, pay };
  return CEO.memo;
}
function ceoBudget(){
  const t = getCurrentPersianYMD(), m = MONTHS.indexOf(t.month) + 1;
  let bud = 0, used = 0;
  /* فقط سرفصل‌های هزینه؛ زیرسرفصلی که والدش بودجه دارد جدا شمرده نمی‌شود (عملکرد والد شامل اوست) */
  const bOf = c => finBudgetSum(c.id, null, t.year, 1, m);
  finCatTree(['expense'], false).forEach(({c, depth})=>{ const b = bOf(c); if(!b) return;
    if(depth && c.parentId){ const p = finCat(c.parentId); if(p && bOf(p)) return; }
    const a = depth ? finActual(c, null, t.year, 1, m) : finActualRoll(c, null, t.year, 1, m); bud += b; used += a.done + a.open; });
  return { bud, used };
}
/* عددهای «۷ روز اخیر» برای پیامک هفتگی */
function ceoWeekStats(){
  const today = finTodayNum(), dn = s => mkDayNum(s.year, s.month, s.day);
  const inRange = (s, a, b) => { const d = dn(s); return d!==null && d>today - b && d<=today - a; };
  const inv = SALES.filter(s=>s.docType!=='return');
  const cur = inv.filter(s=>inRange(s, 0, 7)), prev = inv.filter(s=>inRange(s, 7, 14));
  const sum = L => L.reduce((t, s)=>t + saleTotal(s.id), 0);
  const fin = typeof FIN!=='undefined' && FIN.loaded;
  const P = fin ? ceoPeople() : { rec:0, pay:0 };
  return { sales:sum(cur), salesPrev:sum(prev), invoices:cur.length,
    receipts: fin ? FIN.txns.filter(t=>t.kind==='receipt' && finDone(t) && (()=>{ const d = mkDayNum(t.year, t.month, t.day); return d!==null && d>today - 7 && d<=today; })()).reduce((s, t)=>s + t.amount, 0) : 0,
    cash: fin ? FIN.accounts.filter(a=>a.active).reduce((s, a)=>s + finAccBalance(a.id), 0) : 0, receivable:P.rec, payable:P.pay,
    newCust: (()=>{ const first = new Map(); inv.forEach(s=>{ const d = dn(s); if(d===null) return; if(!first.has(s.customerId) || first.get(s.customerId) > d) first.set(s.customerId, d); }); return [...first.values()].filter(d=>d>today - 7).length; })(),
    openOpps: typeof MK!=='undefined' && MK.loaded ? MK.leads.filter(o=>o.status==='open').length : 0,
    lateTasks: MEETING_ACTIONS.filter(a=>a.status!=='done' && isActionOverdue(a)).length };
}
function ceoWeeklyMaybeRun(){
  if(CEO.ran || PREVIEW_UID) return;
  const S = appSettings(); if(!S.loaded) return;
  const c = S.ceoWeekly; if(!c || !c.enabled) { CEO.ran = true; return; }
  if(!SALES_LOADED || (canFin() && !FIN.loaded) || (canMk() && !MK.loaded)) return;
  CEO.ran = true;
  api('ceo_weekly_run', {method:'POST', body:{ stats:ceoWeekStats() }}).catch(()=>{});
}
function dbCeoHtml(){
  if(canFin()) finEnsure();
  if(canMk() && !MK.loaded && !MK.loading){ MK.loading = true; loadMkData().then(()=>{ MK.loading = false; render(); }); }
  setTimeout(ceoWeeklyMaybeRun, 0);
  const P = dashPeriodMonths();
  const cur = salesInMonths(P.cur).filter(s=>s.docType!=='return'), prev = salesInMonths(P.prev).filter(s=>s.docType!=='return');
  const rev = cur.reduce((t, s)=>t + saleTotal(s.id), 0), prevRev = prev.reduce((t, s)=>t + saleTotal(s.id), 0);
  const nc = CUSTOMERS.filter(c=>P.cur.some(m=>custNewIn(c, m.year, m.month))).length, ncPrev = CUSTOMERS.filter(c=>P.prev.some(m=>custNewIn(c, m.year, m.month))).length;
  const tiles = [dbKpi(`فروش — ${P.label}`, fmtToman(rev), dbDelta(rev, prevRev, P.prevLabel)), dbKpi(`مشتری جدید — ${P.label}`, fmtNum(nc), dbDelta(nc, ncPrev, P.prevLabel))];
  const fin = canFin() && FIN.loaded && FIN.ready;
  if(fin){
    const inMs = t => P.cur.some(m=>m.year===t.year && m.month===t.month);
    const rcp = FIN.txns.filter(t=>t.kind==='receipt' && finDone(t) && inMs(t)).reduce((s, t)=>s + t.amount, 0);
    const cash = finAccountsInScope().filter(a=>a.active).reduce((s, a)=>s + finAccBalance(a.id), 0);
    const pp = ceoPeople(), B = ceoBudget();
    tiles.push(dbKpi(`دریافتی — ${P.label}`, fmtToman(rcp), rev ? `${fmtNum(Math.round(rcp / rev * 100))}٪ فروش همین دوره` : ''),
      dbKpi('موجودی نقد و بانک', fmtToman(cash), ''),
      dbKpi('مطالبات از اشخاص', fmtToman(pp.rec), `بدهی به اشخاص: ${fmtToman(pp.pay)}`),
      dbKpi('بودجهٔ هزینه تا امروز', B.bud ? `${fmtNum(Math.round(B.used / B.bud * 100))}٪` : '—', B.bud ? `${fmtToman(B.used)} از ${fmtToman(B.bud)}${B.used > B.bud ? ' — بیش از بودجه' : ''}` : 'بودجه‌ای تعیین نشده'));
  } else if(canFin()) tiles.push(dbKpi('مالی', '…', 'در حال دریافت'));
  if(canMk() && MK.loaded){ const open = MK.leads.filter(o=>o.status==='open'); tiles.push(dbKpi('فرصت‌های باز', fmtNum(open.length), open.length ? `${fmtNum(open.filter(o=>o.kind==='repeat').length)} خرید مجدد · ${fmtNum(open.filter(o=>o.kind!=='repeat').length)} مشتری تازه` : '')); }
  const T = MEETING_ACTIONS.filter(a=>taskVisibleOrigin(a) && a.status!=='done'), late = T.filter(isActionOverdue);
  tiles.push(dbKpi('تسک‌های معوق سازمان', fmtNum(late.length), `از ${fmtNum(T.length)} تسک باز`));
  return dbCard('نمای مدیرعامل', `<div class="ceo-grid">${tiles.join('')}</div>`, { tools:`<button class="db-link" onclick="nav('reports')">گزارش‌ها</button>` });
}
/* تنظیم پیامک هفتگی (پیامک › تنظیمات) */
const CEO_WEEKDAYS = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
function ceoWeeklySettingsHtml(ro){
  const S = appSettings(), c = S.ceoWeekly || {};
  return `<div class="st-sec"><div class="st-h">خلاصهٔ هفتگی برای مدیر</div>
    <div class="st-d">هر هفته یک پیامک کوتاه با فروش و دریافتی ۷ روز اخیر، موجودی نقد، مطالبات، مشتری و فرصت‌ها و تسک‌های معوق. در روز و ساعت انتخاب‌شده، اولین بار که کاربری با دسترسی «ویجت نمای مدیرعامل» برنامه را باز کند فرستاده می‌شود.</div>
    <div class="st-grid">
      <div class="field"><label>شماره‌های موبایل (با ویرگول جدا)</label><input id="ceo-mobs" class="num" ${ro?'disabled':''} value="${coEsc(c.mobiles||'')}" placeholder="0912…، 0935…" style="direction:ltr;text-align:left"/></div>
      <div class="field"><label>روز و ساعت</label><div class="st-inline"><select id="ceo-wd" ${ro?'disabled':''}>${CEO_WEEKDAYS.map((d, i)=>`<option value="${i}" ${(+c.weekday||0)===i?'selected':''}>${d}</option>`).join('')}</select>
        <select id="ceo-hour" ${ro?'disabled':''}>${Array.from({length:15}, (_, i)=>i + 7).map(h=>`<option value="${h}" ${(+c.hour||9)===h?'selected':''}>ساعت ${fmtNum(h)}</option>`).join('')}</select></div></div>
    </div>
    <label class="st-check" style="display:flex;align-items:center;gap:8px;margin-top:8px;font-size:12.5px"><input type="checkbox" id="ceo-on" ${c.enabled?'checked':''} ${ro?'disabled':''}/> فعال</label>
    ${ro ? '' : `<div class="st-actions"><button class="btn" onclick="saveCeoWeekly()">ذخیره</button><button class="btn secondary" onclick="ceoWeeklyTest()">ارسال آزمایشی همین حالا</button></div>`}
  </div>`;
}
async function saveCeoWeekly(){
  const v = id => (document.getElementById(id)||{}).value || '';
  try{ await api('app_settings_save', {method:'POST', body:{ key:'ceoWeekly', value:{ enabled:!!(document.getElementById('ceo-on')||{}).checked, mobiles:toLatinDigits(v('ceo-mobs')).trim(), weekday:+v('ceo-wd')||0, hour:+v('ceo-hour')||9 } }});
    APP_SET.loaded = false; appSettings(); showToast('خلاصهٔ هفتگی ذخیره شد'); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function ceoWeeklyTest(){
  try{
    await Promise.all([SALES_LOADED ? null : loadSales(), canFin() && !FIN.loaded ? loadFinData() : null, canMk() && !MK.loaded ? loadMkData() : null]);
    const r = await api('ceo_weekly_run', {method:'POST', body:{ force:true, stats:ceoWeekStats() }});
    if(r.error) return smsOut(r.error, false);
    smsOut(r.sent ? `ارسال شد به ${fmtNum(r.sent)} شماره:\n${r.text}` : (r.error || 'ارسال نشد'), !!r.sent);
  }catch(e){ smsOut(e.message, false); }
}
