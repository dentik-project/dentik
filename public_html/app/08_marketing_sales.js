/* ======================= PAGE: REPORTS ======================= */

/* ======================= PAGE: MARKETING & SALES FUNNEL ======================= */
function downloadReportExcel(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const year = state.reportYear;

  if(state.reportTab==='comprehensive'){
    const header = ['ماه','سرنخ','نرخ تبدیل','مشتری','میانگین سبد','مبلغ فروش','هزینه تبلیغات','هزینه جذب سرنخ','هزینه هر مشتری','نسبت تبلیغات به فروش'];
    const monthlyRows = MONTHS.map(m=>{
      const d = monthAgg(year, m);
      const r = rate(d.customers, d.leads);
      const avg = d.customers>0 ? Math.round(d.amount/d.customers) : 0;
      const cpl = d.leads>0 ? Math.round((d.adSpend||0)/d.leads) : 0;
      const cac = d.customers>0 ? Math.round((d.adSpend||0)/d.customers) : 0;
      const adRatio = d.amount>0 ? Math.round(((d.adSpend||0)/d.amount)*1000)/10 : 0;
      return [m, d.leads, r, d.customers, avg, d.amount, d.adSpend||0, cpl, cac, adRatio];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...monthlyRows]), 'گزارش ماهیانه');

    const yearsWithData = YEARS.filter(y=>{ const t=yearTotals(y); return t.leads>0 || t.customers>0 || t.amount>0; });
    const yearlyHeader = header.slice(); yearlyHeader[0] = 'سال';
    const yearlyRows = yearsWithData.map(y=>{
      const t = yearTotals(y);
      const r = rate(t.customers, t.leads);
      const avg = t.customers>0 ? Math.round(t.amount/t.customers) : 0;
      const cpl = t.leads>0 ? Math.round(t.adSpend/t.leads) : 0;
      const cac = t.customers>0 ? Math.round(t.adSpend/t.customers) : 0;
      const adRatio = t.amount>0 ? Math.round((t.adSpend/t.amount)*1000)/10 : 0;
      return [y, t.leads, r, t.customers, avg, t.amount, t.adSpend, cpl, cac, adRatio];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([yearlyHeader, ...yearlyRows]), 'گزارش سالیانه');
    XLSX.writeFile(wb, `dentik-گزارش-جامع-${year}.xlsx`);
  }

  else if(state.reportTab==='comparative'){
    const ccMonth = state.chCompareMonth;
    const overallAmount = monthAgg(year, ccMonth).amount;
    const header = ['کانال','بازدیدکننده','لید','نرخ تبدیل','مشتری','مبلغ فروش','هزینه تبلیغ','هزینه هر لید','سهم از فروش'];
    const rows = CHANNELS.map(ch=>{
      const t = chanMonth(ch, year, ccMonth);
      const r = rate(t.leads, t.visitors);
      const cpl = t.leads>0 ? Math.round(t.adSpend/t.leads) : 0;
      const share = overallAmount>0 ? Math.round((t.salesAmount/overallAmount)*1000)/10 : 0;
      return [CHANNEL_LABEL[ch], t.visitors, t.leads, r, t.salesCount, t.salesAmount, t.adSpend, cpl, share];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'مقایسه کانال‌ها');
    XLSX.writeFile(wb, `dentik-گزارش-مقایسه‌ای-${ccMonth}-${year}.xlsx`);
  }

  else if(state.reportTab==='breakdown'){
    const header = ['ماه','بازدیدکننده','لید','نرخ تبدیل','مشتری','مبلغ فروش','هزینه تبلیغ','هزینه هر لید'];
    CHANNELS.forEach(ch=>{
      const rows = MONTHS.map(m=>{
        const d = chanMonth(ch, year, m);
        const r = rate(d.leads, d.visitors);
        const cpl = d.leads>0 ? Math.round(d.adSpend/d.leads) : 0;
        return [m, d.visitors, d.leads, r, d.salesCount, d.salesAmount, d.adSpend, cpl];
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), CHANNEL_LABEL[ch]);
    });
    XLSX.writeFile(wb, `dentik-گزارش-تفکیکی-${year}.xlsx`);
  }
}
function downloadCustomerReportExcel(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const year = state.customerReportYear;
  const wb = XLSX.utils.book_new();

  if(state.customerReportsTab==='comprehensive'){
    const header = ['ماه','تعداد لید','نرخ تبدیل','تعداد مشتری','میانگین سبد فروش','مبلغ فروش'];
    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const rows = MONTHS.map(m=>{
      const leadCount = acqChannels.reduce((sum,ch)=> sum + channelStatFor(ch.id, year, m).leads, 0);
      const won = CUSTOMERS.filter(c=>c.channelId && custNewIn(c, year, m));
      const convRate = rate(won.length, leadCount);
      const purchasesThisMonth = PURCHASES.filter(p=>p.year===year && p.month===m);
      const revenue = purchasesThisMonth.reduce((s,p)=>s+p.amount,0);
      const avg = purchasesThisMonth.length? Math.round(revenue/purchasesThisMonth.length) : 0;
      return [m, leadCount, convRate, won.length, avg, revenue];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'گزارش جامع');
    XLSX.writeFile(wb, `dentik-گزارش-جامع-${year}.xlsx`);
  }

  else if(state.customerReportsTab==='channels'){
    const header = ['ماه','کانال','بازدیدکننده','لید','مشتری','مبلغ فروش','نرخ تبدیل','ROI'];
    const chTotals = {};
    MKT_CHANNELS.forEach(ch=> chTotals[ch.id] = {visitors:0, leads:0, customers:0, revenue:0, adCost:0});
    const rows = [];
    MONTHS.forEach(m=>{
      MKT_CHANNELS.forEach(ch=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && custNewIn(c, year, m));
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = mkAdsSum(a=>a.channelId===String(ch.id), year, m);
        const roi = adCost>0 ? Math.round(((revenue-adCost)/adCost)*1000)/10 : '';
        chTotals[ch.id].visitors += s.visitors; chTotals[ch.id].leads += s.leads;
        chTotals[ch.id].customers += won.length; chTotals[ch.id].revenue += revenue; chTotals[ch.id].adCost += adCost;
        rows.push([m, ch.name, s.visitors, s.leads, won.length, revenue, rate(won.length,s.visitors), roi]);
      });
    });
    MKT_CHANNELS.forEach(ch=>{
      const t = chTotals[ch.id];
      const roi = t.adCost>0 ? Math.round(((t.revenue-t.adCost)/t.adCost)*1000)/10 : '';
      rows.push(['جمع کل', ch.name, t.visitors, t.leads, t.customers, t.revenue, rate(t.customers,t.visitors), roi]);
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'کانال‌های بازاریابی');

    const perHeader = ['ماه','بازدیدکننده','لید','مشتری','نرخ تبدیل','مبلغ فروش','ROI'];
    MKT_CHANNELS.forEach(ch=>{
      let ty={visitors:0,leads:0,customers:0,revenue:0,adCost:0};
      const perRows = MONTHS.map(m=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && custNewIn(c, year, m));
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = mkAdsSum(a=>a.channelId===String(ch.id), year, m);
        const roi = adCost>0 ? Math.round(((revenue-adCost)/adCost)*1000)/10 : '';
        ty.visitors+=s.visitors; ty.leads+=s.leads; ty.customers+=won.length; ty.revenue+=revenue; ty.adCost+=adCost;
        return [m, s.visitors, s.leads, won.length, rate(won.length,s.visitors), revenue, roi];
      });
      const tRoi = ty.adCost>0 ? Math.round(((ty.revenue-ty.adCost)/ty.adCost)*1000)/10 : '';
      perRows.push(['جمع کل', ty.visitors, ty.leads, ty.customers, rate(ty.customers,ty.visitors), ty.revenue, tRoi]);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([perHeader, ...perRows]), ch.name.slice(0,31));
    });
    XLSX.writeFile(wb, `dentik-کانال‌های‌بازاریابی-${year}.xlsx`);
  }

  else if(state.customerReportsTab==='ads'){
    const header = ['ماه','هزینه تبلیغات','تعداد خروجی','هزینه هر سرنخ','ROI'];
    const rows = MONTHS.map(m=>{
      const t = mktAdsMonthTotals(null, year, m);
      const cpl = t.output>0? Math.round(t.cost/t.output) : 0;
      const revenue = PURCHASES.filter(p=>p.year===year&&p.month===m).reduce((s,p)=>s+p.amount,0);
      const roi = t.cost>0? Math.round(((revenue-t.cost)/t.cost)*1000)/10 : '';
      return [m, t.cost, t.output, cpl, roi];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'گزارش تبلیغات');

    const chHeader = ['کانال','هزینه تبلیغات','بازدیدکننده','خروجی','هزینه هر سرنخ','هزینه هر مشتری'];
    const chRows = MKT_CHANNELS.map(ch=>{
      const cost = mkAdsSum(a=>a.channelId===String(ch.id), year);
      const output = mkAdsSum(a=>a.channelId===String(ch.id), year, null, 'output');
      const visitors = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).visitors,0);
      const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && custNewIn(c, year));
      const won = custs.filter(c=>customerPurchases(c.id).length>0);
      const cpl = output>0? Math.round(cost/output) : '';
      const cpc = won.length>0? Math.round(cost/won.length) : '';
      return [ch.name, cost, visitors, output, cpl, cpc];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([chHeader, ...chRows]), 'به تفکیک کانال');
    XLSX.writeFile(wb, `dentik-گزارش-تبلیغات-${year}.xlsx`);
  }
}
function downloadReportPDF(){ window.print(); }

/* ======================= PAGE: DATA ENTRY (monthly sheet) ======================= */
function closeAdModal(){ state.adModal = null; render(); }
function adModalHtml(){
  if(!state.adModal) return '';
  const isEdit = state.adModal!=='new';
  const a = isEdit ? ADS.find(x=>x.id===state.adModal) : null;
  if(isEdit && !a){ state.adModal = null; return ''; }
  return stdFormHtml({ entity:'تبلیغ', isEdit:isEdit, name:a? (a.channel||'') : '', onSave:`saveAdModal()`, onClose:'closeAdModal', onDelete:a? `deleteAd(${a.id})` : null, body:`
      ${isEdit?'':`<div style="margin:10px 0 4px"><input type="file" id="ma-upload-input" accept=".xlsx,.xls" style="display:none" onchange="handleMktAdsUpload(this)"/><button type="button" class="btn secondary small" style="display:inline-flex;align-items:center;gap:6px" onclick="document.getElementById('ma-upload-input').click()"><span style="display:inline-flex;width:15px;height:15px;flex:none">${ICO.upload}</span> آپلود از اکسل</button></div>`}
      <div class="field"><label>تاریخ</label>
        ${calendarPopupHtml('ad-date', (a&&a.year)?a.year:state.deYear, (a&&a.month)?a.month:getCurrentPersianYMD().month, a?a.day:'')}
      </div>
      <div class="field"><label>کانال ارتباطی</label><select id="ad-channel">${CHANNELS.map(ch=>`<option value="${ch}" ${a&&a.channel===ch?'selected':''}>${CHANNEL_LABEL[ch]}</option>`).join('')}</select></div>
      <div class="field"><label>هزینه تبلیغات</label><input id="ad-cost" type="text" inputmode="numeric" value="${a&&a.cost? moneyIn(a.cost):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      <div class="field"><label>روش تبلیغ</label><select id="ad-type">${AD_TYPES.map(t=>`<option ${a&&a.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>تعداد خروجی</label><input id="ad-output" type="text" inputmode="numeric" value="${a&&a.output? fmtNum(a.output):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      ${isEdit?'':adPayAccField('ad-payacc')}
      <div class="field"><label>گزارش کار</label><textarea id="ad-note">${a?a.note:''}</textarea></div>` });
}
async function saveAdModal(){
  const day = document.getElementById('cal-date-day-ad-date').value.trim();
  if(!day){ alert('روز را وارد کنید.'); return; }
  const body = {
    year: document.getElementById('cal-date-year-ad-date').value,
    month: document.getElementById('cal-date-month-ad-date').value,
    day: parseFa(day),
    channel: document.getElementById('ad-channel').value,
    cost: moneyOut(document.getElementById('ad-cost').value),
    type: document.getElementById('ad-type').value,
    output: parseFa(document.getElementById('ad-output').value),
    note: document.getElementById('ad-note').value,
    payAccountId: (document.getElementById('ad-payacc')||{}).value || '',
  };
  const isEdit = state.adModal!=='new';
  if(isEdit) body.id = state.adModal;
  try{
    await saveAdApi(body);
    showToast(isEdit? 'تبلیغ به‌روزرسانی شد' : 'تبلیغ ثبت شد');
    state.adModal = null;
    await loadAds();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تبلیغ'); }
}
async function deleteAd(id){
  if(!await dkConfirm('این تبلیغ حذف شود؟')) return;
  try{ await deleteAdApi(id); await loadAds(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}

/* ======================= PAGE: MARKETING ENTRY (ثبت اطلاعات) — 3 tabs ======================= */
let _purchasesIndex = null, _purchasesIndexSrc = null;
let _purchasesIndexRef = '';
function purchasesIndex(){
  if(_purchasesIndexSrc !== PURCHASES || _purchasesIndexRef !== RPT_REF){
    _purchasesIndex = new Map(); _purchasesIndexRef = RPT_REF;
    for(const p of PURCHASES){
      if(RPT_REF && p.ref!==RPT_REF) continue;   /* فیلتر مرجع گزارش */
      let arr = _purchasesIndex.get(p.customerId);
      if(!arr){ arr = []; _purchasesIndex.set(p.customerId, arr); }
      arr.push(p);
    }
    _purchasesIndexSrc = PURCHASES;
  }
  return _purchasesIndex;
}
function customerPurchases(customerId){ return purchasesIndex().get(customerId) || []; }
function customerPurchaseTotal(customerId){ return customerPurchases(customerId).reduce((s,p)=>s+p.amount,0); }
function mktAdsMonthTotals(channelId, year, month){
  const f = a => !channelId || a.channelId===String(channelId);
  return { cost: mkAdsSum(f, year, month||null), output: mkAdsSum(f, year, month||null, 'output') };
}


function openChannelMgmt(){ state.channelMgmtOpen = true; render(); }
function closeChannelMgmt(){ state.channelMgmtOpen = false; render(); }
function channelMgmtModalHtml(){ return state.channelMgmtOpen ? listManagerHtml('channel', 'closeChannelMgmt') : ''; }
async function toggleChannelAcquisition(id, checked){
  const c = MKT_CHANNELS.find(x=>x.id===id); if(!c) return;
  try{ await saveMktChannelApi({id, name:c.name, isAcquisition:checked}); c.isAcquisition = checked; render(); }
  catch(e){ showToast('خطا در ثبت'); }
}
async function deleteMktChannel(id){
  if(!await dkConfirm('این کانال حذف شود؟ (آمار ثبت‌شدهٔ آن هم حذف می‌شود)')) return;
  try{ await deleteMktChannelApi(id); state.simpleForm = null; await Promise.all([loadMktChannels(), loadChannelStats()]); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- Tab: مشتریان ---- */
/* اشخاص: یک جدول، سه تب بر اساس نوع — لید (بدون خرید)، مشتری (با خرید)، تأمین‌کننده (دستی) */
const PERSON_TYPES = [['lead','لید'],['customer','مشتری'],['supplier','تأمین‌کننده'],['employee','کارمند']];
/* نوع شخص دستی است (فیلد «نوع» در فرم شخص)؛ برای کسی که هنوز نوعش ثبت نشده: با فاکتور فروش «مشتری»، وگرنه «لید» */
function personTypeOf(c){ return ['lead','customer','supplier','employee'].includes(c.personType) ? c.personType : (personHasSale(c.id) ? 'customer' : 'lead'); }
/* یک شخص می‌تواند هم‌زمان چند نوع باشد (مشتری + تأمین‌کننده + کارمند …): personType نوع اصلی و personRoles همهٔ نوع‌هاست */
const personHasRole = (c, t) => personTypeOf(c)===t || (!!c.personRoles && c.personRoles.indexOf(t) >= 0);
const personRolesList = c => { const r = [personTypeOf(c)]; String(c.personRoles||'').split(',').forEach(x=>{ if(x && PERSON_TYPES.some(p=>p[0]===x) && !r.includes(x)) r.push(x); }); return r; };
const cuPrimary = (roles, cur) => roles.includes(cur) ? cur : (['customer','supplier','employee','lead'].find(r=>roles.includes(r)) || 'customer');
function cuRoleToggle(k){
  let roles = (state.customerModalRoles || []).slice(); const on = roles.includes(k);
  if(on){ if(roles.length<2) return; roles = roles.filter(x=>x!==k); }
  else { roles.push(k); if(k==='lead') roles = roles.filter(x=>x!=='customer'); if(k==='customer') roles = roles.filter(x=>x!=='lead'); }
  state.customerModalRoles = roles; state.customerModalType = cuPrimary(roles, state.customerModalType); render();
}
function setPersonsType(t){ state.personsType = t; render(); }
/* اشخاص: هر نوع ستون‌های خودش — لید: پیگیری و فرصت (مانده حساب ندارد)؛ مشتری: خریدها و مانده؛ تأمین‌کننده: خرید از او و مانده */
/* تاریخ ثبت مشتری (برای آمار «مشتری جدید») = اولین فاکتور فروشی که دست‌کم یک کالا (نه فقط خدمات) دارد.
   مشتری بدون چنین فاکتوری (فقط خدمات، یا هنوز فاکتوری ثبت نشده) «مشتری قدیمی» است: پیش از ۱۴۰۴ و در آمار مشتری جدید نمی‌آید.
   با ثبت فاکتورهای قدیمی همین تاریخ خودش درست می‌شود. */
let CUST_FIRST = null;
function custFirstBuy(){
  const sig = `${SALES.length}|${SALE_ITEMS_ALL.length}|${PRODUCTS.length}|${RPT_REF}`;
  if(CUST_FIRST && CUST_FIRST.sig===sig) return CUST_FIRST.map;
  const isGoods = {}; PRODUCTS.forEach(p=>{ isGoods[+p.id] = p.isStock!==false; });
  const goodsSale = new Set(); SALE_ITEMS_ALL.forEach(i=>{ if(isGoods[+i.productId]!==false) goodsSale.add(i.saleId); });
  const map = {}; SALES.forEach(s=>{ if(s.docType!=='invoice' || !goodsSale.has(s.id) || !s.customerId || !rptRefOk(s)) return; const k = finKey(s.year, s.month, s.day); if(!map[+s.customerId] || k < map[+s.customerId]) map[+s.customerId] = k; });
  CUST_FIRST = { sig, map }; return map;
}
const custFirstKey = cid => custFirstBuy()[+cid] || 0;
function custNewYMD(c){ const k = custFirstKey(c.id); return k ? { year:faDigits(String(Math.floor(k/10000))), month:MONTHS[Math.floor(k%10000/100)-1], day:faDigits(String(k%100)) } : null; }
const custNewIn = (c, y, m) => { const k = custFirstKey(c.id); return !!k && Math.floor(k/10000)===parseFa(y) && (m===undefined || MONTHS[Math.floor(k%10000/100)-1]===m); };
function personStats(){
  const sig = `${SALES.length}|${SALE_ITEMS.length}|${(INV.purchases||[]).length}|${(MK.leads||[]).length}`;
  if(PERSON_STATS && PERSON_STATS.sig===sig) return PERSON_STATS;
  const sale = {}, buy = {}, opp = {};
  SALES.filter(x=>x.docType==='invoice').forEach(x=>{ const r = sale[+x.customerId] || (sale[+x.customerId] = { n:0, sum:0, last:0 }), k = finKey(x.year, x.month, x.day); r.n++; r.sum += saleTotal(x.id); if(k>r.last) r.last = k; });
  (INV.purchases||[]).filter(p=>p.docType!=='return').forEach(p=>{ const r = buy[p.supplierId] || (buy[p.supplierId] = { n:0, sum:0, last:0 }); r.n++; r.sum += invPurchaseTotal(p.id); if(p.key>r.last) r.last = p.key; });
  (MK.leads||[]).forEach(o=>{ if(o.customerId && (!opp[o.customerId] || o.id > opp[o.customerId].id)) opp[o.customerId] = o; });
  PERSON_STATS = { sig, sale, buy, opp };
  return PERSON_STATS;
}
let PERSON_STATS = null;
const personDateKey = k => k ? faDigits(`${Math.floor(k/10000)}/${Math.floor(k/100)%100}/${k%100}`) : '';
function pagePersons(type){
  const ptype = PERSON_TYPES.some(t=>t[0]===type) ? type : 'customer';
  state.personsType = ptype;
  const key = 'persons_'+ptype;
  const leadShow = state.personsLeadShow || 'active';
  /* امضای داده‌های این جدول (۲۸ هزار شخص): تا چیزی از این‌ها عوض نشده، جست‌وجو/مرتب‌سازی دوباره حساب نمی‌شود */
  const cacheSig = dtSig(key, [objSig(CUSTOMERS), objSig(SALES), objSig(SALE_ITEMS), objSig(PRODUCTS), objSig(INV.purchases), objSig(INV.items), objSig(FIN.txns), objSig(FIN.journals), objSig(FIN.payroll),
    objSig(MK.leads), objSig(MK.nextByOpp), objSig(MKT_CHANNELS), objSig(APP_USERS), MK.loaded, canFin() && FIN.loaded, state.authUser && state.authUser.id, ptype, leadShow,
    JSON.stringify(state.personsDateFrom || null), JSON.stringify(state.personsDateTo || null)].join('|'));
  const list0 = CUSTOMERS.filter(c=>personHasRole(c, ptype) && inScope(c)).filter(c=>{
    if(ptype!=='lead') return true;   /* بازهٔ تاریخ آشنایی فقط برای لیدها */
    if(state.personsDateFrom && compareYMD(c.acqYear,c.acqMonth,c.acqDay, state.personsDateFrom.year,state.personsDateFrom.month,state.personsDateFrom.day) < 0) return false;
    if(state.personsDateTo && compareYMD(c.acqYear,c.acqMonth,c.acqDay, state.personsDateTo.year,state.personsDateTo.month,state.personsDateTo.day) > 0) return false;
    return true;
  });
  const list = list0;
  if(ptype==='lead' && !MK.loaded && !MK.loading){ MK.loading = true; loadMkData().then(()=>{ MK.loading = false; render(); }).catch(()=>{ MK.loading = false; }); }
  const S = personStats(), fin = canFin() && FIN.loaded;
  /* لیدی که همهٔ فرصت‌هایش از دست رفته (دلیل شکست ثبت شده) و فرصت بازی ندارد از فهرست «لید» بیرون می‌رود؛ با فیلتر «از دست رفته / همه» دیده می‌شود */
  const lostLead = c => { const L = (mkLeadsOf(c.id)).filter(o=>o.kind!=='repeat'); return L.length>0 && !L.some(o=>o.status!=='lost'); };
  const shown = ptype==='lead' && MK.loaded && leadShow!=='all' ? list.filter(c=>leadShow==='lost' ? lostLead(c) : !lostLead(c)) : list;
  const C = {
    company: { id:'company', label:'شرکت', strong:true, align:'right', sort:c=>c.company||c.name, text:c=>c.company||'', cell:c=>c.company||'—' },
    name: { id:'name', label: ptype==='supplier' ? 'نام و نام‌خانوادگی (رابط)' : 'نام و نام‌خانوادگی', strong:ptype!=='supplier', align:'right', sort:c=>c.name, text:c=>c.name||'', cell:c=>c.name },
    phone: { id:'phone', label:'موبایل', sort:c=>c.phone, text:c=>c.phone||'', cell:c=>c.phone?faDigits(c.phone):'—' },
    city: { id:'city', label:'شهر', sort:c=>c.city, filter:true, text:c=>c.city||'', cell:c=>c.city||'—' },
    channel: { id:'channel', label:'شیوهٔ آشنایی', sort:c=>mktChannelName(c.channelId), filter:true, text:c=>mktChannelName(c.channelId), cell:c=>mktChannelName(c.channelId) },
    first: { id:'first', label:'تاریخ ثبت (اولین خرید)', sort:c=>custFirstKey(c.id), text:c=>custFirstKey(c.id) ? personDateKey(custFirstKey(c.id)) : 'قدیمی', cell:c=>custFirstKey(c.id) ? `<span class="num">${personDateKey(custFirstKey(c.id))}</span>` : stPill('قدیمی', 'n') },
    acq: { id:'acq', label:'تاریخ آشنایی', sort:c=>c.acqYear ? finKey(c.acqYear, c.acqMonth, c.acqDay) : 0, text:c=>c.acqYear ? fmtDateShort(c.acqDay,c.acqMonth,c.acqYear) : '', cell:c=>c.acqYear? fmtDateShort(c.acqDay,c.acqMonth,c.acqYear) : '—' },
    owner: { id:'owner', label:'مسئول پیگیری', filter:true, sort:c=>(userById(c.ownerId)||{}).fullName||'', text:c=>(userById(c.ownerId)||{}).fullName||'', cell:c=>(userById(c.ownerId)||{}).fullName||'—' },
    stage: { id:'stage', label:'مرحلهٔ فرصت', filter:true, sort:c=>{ const o = S.opp[c.id]; return o ? MK_STAGES.findIndex(s=>s[0]===o.stage) : -1; }, text:c=>{ const o = S.opp[c.id]; return o ? mkStageText(o) : ''; }, cell:c=>{ const o = S.opp[c.id]; return o ? `<span onclick="event.stopPropagation();openMkLead(${o.id})">${mkStageBadge(o)}</span>` : '<span class="fin-dim">—</span>'; } },
    next: { id:'next', label:'اقدام بعدی', text:c=>{ const o = S.opp[c.id], x = o && oppNextInteraction(o); return x ? `${x.kind} ${intDueLabel(x)}` : ''; }, cell:c=>{ const o = S.opp[c.id], x = o && oppNextInteraction(o); return x ? `<span class="${intOverdue(x)?'opp-late':''}">${x.kind} · ${intDueLabel(x)}</span>` : '—'; } },
    sn: { id:'sn', label:'تعداد خرید', sort:c=>(S.sale[c.id]||{}).n||0, text:c=>(S.sale[c.id]||{}).n||0, cell:c=>fmtNum((S.sale[c.id]||{}).n||0) },
    ssum: { id:'ssum', label:'جمع خرید (تومان)', sort:c=>(S.sale[c.id]||{}).sum||0, text:c=>(S.sale[c.id]||{}).sum||0, cell:c=>(S.sale[c.id]||{}).sum ? fmtMoney(S.sale[c.id].sum) : '—', total:L=>fmtMoney(L.reduce((t,c)=>t+((S.sale[c.id]||{}).sum||0), 0)) },
    slast: { id:'slast', label:'آخرین خرید', sort:c=>(S.sale[c.id]||{}).last||0, text:c=>personDateKey((S.sale[c.id]||{}).last), cell:c=>`<span class="num">${personDateKey((S.sale[c.id]||{}).last)||'—'}</span>` },
    bn: { id:'bn', label:'تعداد خرید از او', sort:c=>(S.buy[c.id]||{}).n||0, text:c=>(S.buy[c.id]||{}).n||0, cell:c=>fmtNum((S.buy[c.id]||{}).n||0) },
    bsum: { id:'bsum', label:'جمع خرید از او (تومان)', sort:c=>(S.buy[c.id]||{}).sum||0, text:c=>(S.buy[c.id]||{}).sum||0, cell:c=>(S.buy[c.id]||{}).sum ? fmtMoney(S.buy[c.id].sum) : '—', total:L=>fmtMoney(L.reduce((t,c)=>t+((S.buy[c.id]||{}).sum||0), 0)) },
    blast: { id:'blast', label:'آخرین خرید', sort:c=>(S.buy[c.id]||{}).last||0, text:c=>personDateKey((S.buy[c.id]||{}).last), cell:c=>`<span class="num">${personDateKey((S.buy[c.id]||{}).last)||'—'}</span>` },
    /* مانده‌حساب (فقط برای کسی که مالی را می‌بیند): + بدهکار به ما، − بستانکار */
    balance: { id:'balance', label:'مانده حساب (تومان)', sort:c=>finPersonBalance(c.id), text:c=>finPersonBalance(c.id),
      cell:c=>{ const b = finPersonBalance(c.id); return b ? `<span class="num ${b>0?'fin-a-payment':''}">${fmtMoney(Math.abs(b))} ${b>0?'بدهکار':'بستانکار'}</span>` : '<span class="fin-dim">—</span>'; } },
    nationalId: { id:'nationalId', label:'کد ملی', defaultHidden:true, sort:c=>c.nationalId, text:c=>c.nationalId||'', cell:c=>c.nationalId?faDigits(c.nationalId):'—' },
    occupation: { id:'occupation', label:'شغل', defaultHidden:true, sort:c=>c.occupation, filter:true, text:c=>c.occupation||'', cell:c=>c.occupation||'—' },
    birth: { id:'birth', label:'تاریخ تولد', defaultHidden:true, sort:c=>c.birthYear ? finKey(c.birthYear, c.birthMonth, c.birthDay||'1') : 0, cell:c=>c.birthYear? fmtDateShort(c.birthDay,c.birthMonth,c.birthYear) : '—' },
    address: { id:'address', label:'آدرس', defaultHidden:true, align:'right', ellipsis:true, text:c=>c.address||'', cell:c=>c.address||'—' },
    note: { id:'note', label:'توضیحات', defaultHidden:true, align:'right', ellipsis:true, text:c=>c.note||'', cell:c=>c.note||'—' },
  };
  const pick = ids => ids.map(i=>C[i]).filter(c=>c && (c.id!=='balance' || fin));
  const cols = pick({
    lead: ['name','phone','channel','acq','owner','stage','next','city','occupation','note'],
    customer: ['name','phone','city','sn','ssum','slast','balance','first','channel','acq','nationalId','birth','occupation','address','note'],
    supplier: ['company','name','phone','city','bn','bsum','blast','balance','nationalId','address','note'],
    employee: ['name','phone','balance','nationalId','address','note'],
  }[ptype]);
  return pageShell({ title:'شخص', tools:`
      ${ptype==='lead' ? dateFilterDropdownHtml('persons') : ''}
      ${ptype==='lead' ? pgSelectHtml('leadShow', [['active','لیدهای فعال'],['lost','از دست رفته'],['all','همه']], leadShow, "state.personsLeadShow='%V%';render()") : ''}
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadCustomersSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود اکسل اشخاص ناقص (برای تکمیل توسط تیم فروش)" onclick="downloadIncompletePersons()">${ICO.download}</button>
      ${dtSearchBoxHtml(key, cols)}
      <button class="btn" onclick="openCustomerModal(false, '${ptype}')">+ افزودن</button>
    `, body:`
  ${dentikTable(key, {
    bulkDelete:{ action:'customers_delete', body:c=>({id:c.id}), can:()=>ptype!=='lead' && perm(personEntity(ptype)+'.delete'), after:()=>loadCustomers() },
    cols, list:shown, cacheSig, totals: ptype==='customer' || ptype==='supplier', emptyText:'در این دسته کسی ثبت نشده', bulkActions: ptype==='lead' ? bulkDelActions('lead', key) : [],
    rowClick: c=>`editCustomer(${c.id})`,
    rowActions: c=>`<td class="dt-actions" onclick="event.stopPropagation()"><button class="icon-only-btn" style="width:28px;height:24px" title="سوابق" onclick="openPersonHistory(${c.id})">${ICO.clock}</button></td>`,
  })}
  ` });
}
const PH_SMS = {};
function openPersonHistory(id){ state.personsMenuOpenId = null; state.personHistoryId = id; state.phKind = ''; delete PH_SMS[id]; render(); }
function closePersonHistory(){ state.personHistoryId = null; render(); }
/* شمارهٔ فاکتور: پشت‌سرهم از ستون invoice_no؛ تا اجرای migration، شناسهٔ فروش */
function saleNo(s){ return s ? (s.invoiceNo || (s.legacyRef && s.legacyRef[0]==='D' ? s.legacyRef.slice(1) : s.id)) : ''; }
/* فاکتور خدمات = فاکتوری که همهٔ ردیف‌هایش خدمت (محصول بدون موجودی) است؛ در منوی «خدمات» و گزارش‌های خدمات جدا از فروش کالا */
let SALE_SVC = null;
function saleIsService(s){
  if(!s || s.docType!=='invoice') return false;
  if(s.isService===true || s.isService===false) return s.isService;   /* 0039: نوعی که فرم ثبت کرده */
  const sig = `${SALES.length}|${SALE_ITEMS_ALL.length}|${PRODUCTS.length}`;
  if(!SALE_SVC || SALE_SVC.sig!==sig){
    const svc = {}; PRODUCTS.forEach(p=>{ svc[+p.id] = p.isStock===false; });
    const by = {}; SALE_ITEMS_ALL.forEach(i=>{ const v = !!(i.productId && svc[+i.productId]); by[i.saleId] = by[i.saleId]===undefined ? v : by[i.saleId] && v; });
    SALE_SVC = { sig, by };
  }
  return !!SALE_SVC.by[s.id];
}
/* فرصت‌های هر شخص: یک بار شاخص می‌شود (جدول اشخاص برای هر ردیف همهٔ فرصت‌ها را پیمایش می‌کرد: ۲۸ هزار شخص × ۲۳ هزار فرصت) */
let MK_BY_CUST = null;
const MK_NONE = [];
function mkLeadsOf(cid){
  const L = MK.leads || MK_NONE, X = MK_BY_CUST;
  if(!X || X.l!==L || X.n!==L.length || X.e!==LOADER_EPOCH){
    const m = new Map(); L.forEach(o=>{ let a = m.get(o.customerId); if(!a) m.set(o.customerId, a = []); a.push(o); });
    MK_BY_CUST = { l:L, n:L.length, e:LOADER_EPOCH, m };
  }
  return MK_BY_CUST.m.get(cid) || MK_NONE;
}
function saleItemsFor(saleId){ const L = saleIdx().items.get(+saleId); return L ? L.slice() : []; }
/* ===== محاسبهٔ فاکتور فروش =====
   cfg = { discOn, discPct, taxOn, taxPct } — تخفیف/مالیات خاموش = صفر؛ حالت «٪» = درصد، وگرنه مبلغ ردیف.
   هر ردیف: مبلغ = تعداد × مبلغ واحد؛ تخفیف از مبلغ کم می‌شود؛ مالیات روی مبلغِ پس از تخفیف؛ مبلغ کل ردیف = مبلغ − تخفیف + مالیات.
   جمع: مجموع = Σ مبلغ ردیف‌ها، قابل پرداخت = مجموع − Σ تخفیف + Σ مالیات (= Σ مبلغ کل ردیف‌ها). */
function saleCfgOf(sale){
  const dm = sale && sale.discountMode, tm = sale && sale.taxMode;
  return { discOn: dm==='amount'||dm==='percent', discPct: dm==='percent', taxOn: tm==='amount'||tm==='percent', taxPct: tm==='percent' };
}
/* برگشت از فروش تعداد منفی دارد: محاسبه روی مقدار مثبت و نتیجه با علامت منفی (تخفیف و مالیات به‌صورت مقدار مثبت ذخیره می‌شوند) */
function saleLineCalc(it, cfg){
  const sg = (+it.qty||0) < 0 ? -1 : 1;
  /* ردیف «مشمول گارانتی» (فاکتور خدمات): مبلغ، تخفیف، مالیات و جمعش صفر است — نه فروش حساب می‌شود نه بدهی مشتری؛ هزینه‌اش جدا یک سند پرداخت است (cover = مبلغ ردیف) */
  if(it.warrantyCover){ const b0 = Math.max(0, Math.round((+it.price||0) * Math.abs(+it.qty||0))), d0 = Math.min(b0, Math.abs(+it.discount||0)); return { base:0, disc:0, tax:0, total:0, cover:b0 - d0 }; }
  const base = Math.max(0, Math.round((+it.price||0) * Math.abs(+it.qty||0)));
  const dv = Math.abs(+it.discount||0), tv = Math.abs(+it.tax||0);
  const disc = !cfg.discOn ? 0 : Math.min(base, Math.round(cfg.discPct ? base*Math.min(dv,100)/100 : dv));
  const after = base - disc;
  const tax = !cfg.taxOn ? 0 : Math.round(cfg.taxPct ? after*tv/100 : tv);
  return { base:sg*base, disc:sg*disc, tax:sg*tax, total:sg*(after + tax) };
}
function saleSums(items, cfg){
  const r = { gross:0, disc:0, tax:0, payable:0 };
  items.forEach(it=>{ const c = saleLineCalc(it, cfg); r.gross += c.base; r.disc += c.disc; r.tax += c.tax; r.payable += c.total; });
  return r;
}
/* فاکتور گارانتی بدهی مشتری و درآمد فروش نیست: «مبلغ» حسابداری‌اش صفر است؛ هزینهٔ گارانتی جدا حساب می‌شود (saleWarrantyCost) */
function saleTotal(saleId){ const X = saleIdx(), k = +saleId; let v = X.totals.get(k); if(v===undefined){ const sl = saleById(saleId); v = sl && sl.warranty ? 0 : saleSums(saleItemsFor(saleId), saleCfgOf(sl)).payable; X.totals.set(k, v); } return v; }
/* هزینهٔ گارانتی یک فاکتور: قطعات انباری به بهای میانگین انبار + خدمات (و ردیف‌های بی‌انبار) به مبلغ خود ردیف پس از تخفیف */
function saleWarrantyCost(s){
  const { cogs } = invCompute(), items = saleItemsFor(s.id), cfg = saleCfgOf(s); let parts = 0, svc = 0;
  items.forEach(i=>{ const pr = i.productId ? invProduct(i.productId) : null;
    if(pr && pr.isStock!==false) parts += cogs[i.id]||0; else svc += Math.max(0, saleLineCalc(i, cfg).base - saleLineCalc(i, cfg).disc); });
  return { parts:Math.round(parts), svc:Math.round(svc), total:Math.round(parts + svc) };
}
/* تراکنش‌های یک مشتری: فروش‌ها، اجرای فرایندها (خدمات، کمپین، …) و تسک‌هایی که مشتری در فیلدهایشان انتخاب شده */
function valueHasName(v, name){
  if(v===null || v===undefined || !name) return false;
  if(Array.isArray(v)) return v.some(x=>valueHasName(x, name));
  if(typeof v==='object') return Object.values(v).some(x=>valueHasName(x, name));
  return String(v).trim()===name;
}
/* تاریخ ثبت سرور (میلادی) ← {year, month, day} شمسی برای مرتب‌سازی کنار بقیهٔ سوابق */
function isoToPersianYMD(str){
  const m = String(str||'').match(/^(\d{4})-(\d{2})-(\d{2})/); if(!m) return null;
  try{
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric', month:'long', day:'numeric'}).formatToParts(new Date(+m[1], +m[2]-1, +m[3], 12));
    const raw = (parts.find(p=>p.type==='month')||{}).value||'';
    return { year: faDigits(toLatinDigits((parts.find(p=>p.type==='year')||{}).value||'')), month: MONTHS.find(x=>raw.indexOf(x)!==-1)||'', day: faDigits(toLatinDigits((parts.find(p=>p.type==='day')||{}).value||'')) };
  }catch(e){ return null; }
}
function customerTransactions(c){
  const name = (c.name||'').trim(), out = [];
  /* فرصت‌ها و سوابقشان (یادداشت‌ها و تعامل‌ها) */
  if(canMk() && MK.loaded){
    /* سوابق فرصت‌های شخص یک بار از سرور گرفته می‌شود (mk_history) */
    if(!MK.custHist[c.id] && !MK.custHist['p'+c.id]){ MK.custHist['p'+c.id] = 1; loadMkHistory({ customer:c.id }).then(()=>render()).catch(()=>{}); }
    mkLeadsOf(c.id).forEach(o=>{
      const prods = oppProducts(o).join('، '), h = MK.hist[o.id] || { interactions:[], notes:[] };
      out.push({ y:o.year, m:o.month, d:o.day, kind:'فرصت', title: prods || o.interest || 'فرصت', meta: mkStageBadge(o), open:`openMkLead(${o.id})` });
      h.interactions.forEach(x=>{ const pd = isoToPersianYMD(x.createdAt) || {};
        out.push({ y:pd.year, m:pd.month, d:pd.day, kind:'اقدام', title:`${x.kind}${x.text? ' — '+x.text : ''}`, meta: x.done ? '<span class="ph-done">✓ انجام شد</span>' : (x.dueYear ? `<span class="${intOverdue(x)?'opp-late':''}">⏰ ${intDueLabel(x)}</span>` : ''), open:`openMkInteraction(${x.id})` }); });
      h.notes.forEach(n=>{ const pd = isoToPersianYMD(n.createdAt) || {};
        out.push({ y:pd.year, m:pd.month, d:pd.day, kind:'یادداشت', title:n.text, meta:'', open:`openMkLead(${o.id})` }); });
    });
    (Array.isArray(MK.custHist[c.id]) ? MK.custHist[c.id] : []).forEach(n=>{ const pd = isoToPersianYMD(n.createdAt) || {};
      out.push({ y:pd.year, m:pd.month, d:pd.day, kind:'یادداشت', title:n.text, meta:n.legacyUser||((userById(n.userId)||{}).fullName||''), open:'' }); });
  }
  /* دریافت‌ها و پرداخت‌ها */
  if(canFin() && FIN.loaded) FIN.txns.filter(t=>t.personId===c.id).forEach(t=>out.push({ y:t.year, m:t.month, d:t.day, kind:finKindLabel(t.kind), title:`${finSubject(t)}${t.note? ' — '+t.note : ''}`,
    meta:`${t.status!=='done'? statusBadge3(t.status)+' ' : ''}${finAmountHtml(t)}`, open:`openFinTxn(${t.id})` }));
  if((canFin() || canInv()) && INV.loaded) INV.purchases.filter(p=>p.supplierId===c.id).forEach(p=>out.push({ y:p.year, m:p.month, d:p.day, kind:'خرید',
    title: invItemsOf(p.id).map(i=> i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : ((finCat(i.catId)||{}).name||'هزینه')).join('، ') || 'خرید',
    meta:`<span class="num" style="font-weight:700">${fmtMoney(invPurchaseTotal(p.id))}</span>`, open:`openInvPurchase(${p.id})` }));
  SALES.filter(s=>s.customerId===c.id).forEach(s=>out.push({ y:s.year, m:s.month, d:s.day, kind:'فروش', title: saleItemsFor(s.id).map(i=>i.productName).filter(Boolean).join('، ') || 'فروش', meta:`<span class="num" style="font-weight:700">${fmtMoney(saleTotal(s.id))}</span>`, open:`openSaleDetailModal(${s.id})` }));
  /* پیامک‌های فرستاده‌شده به این شخص (تولد، گروهی، تکی) */
  if(perm('smsMessage.view')){
    const L = PH_SMS[c.id];
    if(L===undefined){ PH_SMS[c.id] = null; api('sms_person_log&id=' + c.id).then(r=>{ PH_SMS[c.id] = r || []; if(state.personHistoryId) render(); }).catch(()=>{ PH_SMS[c.id] = []; }); }
    (L || []).forEach(x=>{ const pd = isoToPersianYMD(x.created_at) || {}, kindFa = { birthday:'تولد', group:'گروهی', single:'تکی' }[x.kind] || '';
      out.push({ y:pd.year, m:pd.month, d:pd.day, kind:'پیامک', title:`${kindFa ? kindFa + ' — ' : ''}${String(x.text||'').replace(/</g,'&lt;').slice(0, 120)}`, meta:x.status==='sent' ? '<span class="ph-done">✓ ارسال شد</span>' : `<span class="opp-late">${x.status==='failed' ? 'ناموفق' : (x.status||'')}</span>`, open:'' }); });
  }
  const runTaskIds = new Set();
  ACTIVITY_LOGS.filter(l=>l.result).forEach(l=>{
    const data = runDataOf(l);
    const steps = Array.isArray(data.steps)? data.steps : [];
    if(!steps.some(st=>valueHasName(st.fieldValues, name))) return;
    steps.forEach(st=>{ if(st.delegatedTaskId) runTaskIds.add(String(st.delegatedTaskId)); });
    const [y,m,d] = (l.date||'').split('-');
    out.push({ y, m, d, kind:runShortLabel(l.activityId), title:runLogTitle(l), meta:statusBadge3(data.status), open:`openActivityRunLog(${l.id})` });
  });
  const taskExtra = FORM_VALUES.task || {};
  MEETING_ACTIONS.forEach(a=>{
    let fd = null; try{ fd = a.formData ? JSON.parse(a.formData) : null; }catch(e){}
    if(!(runTaskIds.has(String(a.id)) || valueHasName(fd, name) || valueHasName(taskExtra[a.id], name))) return;
    out.push({ y:a.schYear, m:a.schMonth, d:a.schDay, kind:'تسک', title:a.title||a.description||'تسک', meta:statusBadge3(a.status), open:`openActionDetail(${a.id})` });
  });
  return out.sort((a,b)=> (b.y?1:0)-(a.y?1:0) || (a.y && b.y ? compareYMD(b.y,b.m,b.d, a.y,a.m,a.d) : 0));
}
function personHistoryModalHtml(){
  if(!state.personHistoryId) return '';
  const c = custById(state.personHistoryId);
  if(!c){ state.personHistoryId = null; return ''; }
  if(!FORM_VALUES.task) loadFormValues('task').then(()=>{ if(state.personHistoryId) render(); });
  if(canMk() && !MK.loaded && !MK.loading){ MK.loading = true; loadMkData().then(()=>{ MK.loading = false; if(state.personHistoryId) render(); }); }
  if(canFin()) finEnsure();
  if(canInv()) invEnsure();
  const all = customerTransactions(c);
  const bal = canFin() && FIN.loaded && FIN.ready ? finPersonBalance(c.id) : null;
  /* نمای ۳۶۰ درجه: خلاصهٔ خرید، فرصت‌های باز و مانده حساب بالای سوابق، و فیلتر سوابق بر اساس نوع */
  const inv = SALES.filter(s=>s.customerId===c.id && s.docType!=='return'), buy = inv.reduce((t, s)=>t + saleTotal(s.id), 0);
  const ret = SALES.filter(s=>s.customerId===c.id && s.docType==='return').reduce((t, s)=>t + Math.abs(saleTotal(s.id)), 0);
  const ymdKey = s => +toLatinDigits(String(s.year||0)) * 10000 + (MONTHS.indexOf(s.month) + 1) * 100 + (+toLatinDigits(String(s.day||0)));
  const sorted = inv.slice().sort((a, b)=>ymdKey(a) - ymdKey(b)), last = sorted[sorted.length - 1], first = sorted[0];
  const openOpp = canMk() && MK.loaded ? mkLeadsOf(c.id).filter(o=>o.status==='open').length : null;
  const tile = (l, v, sub) => `<div class="ph-kpi"><span>${l}</span><b>${v}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  const kpis = [
    inv.length ? tile('جمع خرید', `<span class="num">${fmtNum(buy - ret)}</span>`, `${fmtNum(inv.length)} فاکتور${ret ? ` · برگشت ${fmtNum(ret)}` : ''}`) : tile('جمع خرید', '—', 'هنوز خریدی ندارد'),
    last ? tile('آخرین خرید', fmtDateShort(last.day, last.month, last.year), first && first!==last ? 'اولین: ' + fmtDateShort(first.day, first.month, first.year) : '') : '',
    inv.length > 1 ? tile('میانگین فاکتور', `<span class="num">${fmtNum(Math.round((buy - ret) / inv.length))}</span>`, '') : '',
    openOpp!==null ? tile('فرصت باز', fmtNum(openOpp), '') : '',
    bal!==null && (bal || inv.length) ? tile('مانده حساب', bal ? `<span class="num ${bal>0?'fin-a-payment':'fin-a-receipt'}">${fmtMoney(Math.abs(bal))}</span>` : 'تسویه', bal ? (bal>0 ? 'بدهکار' : 'بستانکار') : '') : '',
  ].filter(Boolean).join('');
  const kinds = [...new Set(all.map(t=>t.kind))], kf = kinds.includes(state.phKind) ? state.phKind : '';
  const list = kf ? all.filter(t=>t.kind===kf) : all;
  const chips = kinds.length > 1 ? `<div class="ph-chips">${['', ...kinds].map(k=>`<button type="button" class="chip-filter ${kf===k ? 'active' : ''}" onclick="state.phKind='${k}';render()">${k || 'همه'} <span class="num" style="color:var(--ink-faint)">${fmtNum(k ? all.filter(t=>t.kind===k).length : all.length)}</span></button>`).join('')}</div>` : '';
  return stdFormHtml({ entity:'سوابق', isEdit:true, name:c.name, width:620, readOnly:true, onClose:'closePersonHistory', actions:personActs(c), body:`
      ${kpis ? `<div class="ph-kpis" data-print="خلاصه">${kpis}</div>` : ''}
      ${chips}
      <div class="ph-list" data-print="سوابق">
        ${list.map(t=>`<div class="ph-row" ${t.open ? `onclick="state.personHistoryId=null;${t.open}"` : 'style="cursor:default"'}>
          <span class="ph-date num">${t.y? fmtDateShort(t.d,t.m,t.y) : '—'}</span>
          <span class="ph-kind">${t.kind}</span>
          <span class="ph-title">${t.title}</span>
          <span class="ph-meta">${t.meta}</span>
        </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:10px 0">هنوز تراکنشی برای این مشتری ثبت نشده</div>`}
      </div>` });
}
/* نام مشتری در جدول‌ها: کلیک = پروفایل خود مشتری (نه فرم ردیف) */
function customerLinkHtml(id, name){
  const c = custByIdS(id) || (name ? CUSTOMERS.find(x=>(x.name||'').trim()===String(name).trim()) : null);
  if(!c) return name || '—';
  return `<a class="cust-link" onclick="event.stopPropagation();openCustomerProfile(${c.id})">${personLabel(c)}</a>`;
}
function customerNamesLinkHtml(text){
  if(!text || text==='—') return text||'—';
  return String(text).split('، ').map(n=>customerLinkHtml(null, n)).join('، ');
}
function openCustomerProfile(id){ state.personHistoryId = null; editCustomer(id); }
function openCustomerModal(fromSale, ptype){ state.customerModalRoles = null; state.customerModalType = ptype||''; state.customerModal = 'new'; state.customerModalFromSale = !!fromSale; render(); }
function editCustomer(id){ state.customerModalRoles = null; state.customerModalType = ''; state.customerModal = id; state.customerModalFromSale = false; render(); }
function closeCustomerModal(){ state.customerModalRoles = null; state.customerModal = null; state.customerModalFromSale = false; state.customerModalForField = null; render(); }
function customerModalHtml(){
  if(!state.customerModal) return '';
  const isEdit = state.customerModal!=='new';
  const c = isEdit ? custById(state.customerModal) : null;
  const today = getCurrentPersianYMD();
  const nameParts = c ? (c.name||'').trim().split(' ') : [];
  const firstName = c ? (nameParts.shift()||'') : '';
  const lastName = c ? nameParts.join(' ') : '';
  const acqYear = c&&c.acqYear? c.acqYear : today.year, acqMonth = c&&c.acqMonth? c.acqMonth : today.month, acqDay = c&&c.acqDay? c.acqDay : today.day;
  const birthYear = c&&c.birthYear? c.birthYear : today.year, birthMonth = c&&c.birthMonth? c.birthMonth : today.month, birthDay = c&&c.birthDay? c.birthDay : '';
  const defaultOwnerId = c ? c.ownerId : (state.authUser? String(state.authUser.id) : '');
  if(isEdit && !c){ state.customerModal = null; return ''; }
  const ptLabel = t => t==='supplier' ? 'تأمین‌کننده' : t==='lead' ? 'لید' : 'مشتری';
  const baseType = c ? personTypeOf(c) : (['lead','customer','supplier','employee'].includes(state.customerModalType) ? state.customerModalType : (state.customerModalFromSale ? 'customer' : 'lead'));
  const roles = state.customerModalRoles || (state.customerModalRoles = c ? personRolesList(c) : [baseType]);
  const curType = cuPrimary(roles, c ? (state.customerModalType && roles.includes(state.customerModalType) ? state.customerModalType : baseType) : baseType);
  return stdFormHtml({ recordId: c? c.id : null, entity: ptLabel(curType), isEdit:isEdit, name:c? c.name : '', formKey:'customer', width:480,
    actions: personActs(c), links: c? `<button type="button" class="sf-ico" title="سوابق (تراکنش‌ها)" onclick="stdFormClose('closeCustomerModal').then(()=>openPersonHistory(${c.id}))">${ICO.clock}</button>` : '', onSave:`saveCustomerModal()`, onClose:'closeCustomerModal', onDelete:c? `deleteCustomer(${c.id})` : null, tools:`${isEdit?'':`<input type="file" id="cu-upload-input" accept=".xlsx,.xls" style="display:none" onchange="handleCustomersUpload(this)"/><button type="button" class="icon-only-btn" title="دانلود تمپلیت خام اکسل" onclick="downloadCustomersTemplate()">${ICO.download}</button><button type="button" class="icon-only-btn" title="آپلود از اکسل" onclick="document.getElementById('cu-upload-input').click()">${ICO.upload}</button>`}`, body:`

      <div class="sf-row">
        <div class="field"><label>نام</label><input id="cu-first-name" value="${firstName}"/></div>
        <div class="field"><label>نام‌خانوادگی</label><input id="cu-last-name" value="${lastName}"/></div>
      </div>
      <div class="field"><label>نام شرکت ${curType==='supplier' ? '' : '<span class="fin-dim">(اختیاری)</span>'}</label><input id="cu-company" value="${c && c.company ? String(c.company).replace(/"/g,'&quot;') : ''}"/></div>
      <div class="field"><label>شماره تماس</label>${latinNumInputHtml('cu-phone', c? c.phone : '', 'tel', 'مثلاً: 09121234567')}</div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>شهر</label><input id="cu-city" value="${c?c.city||'':''}"/></div>
          <div style="flex:1"><label>آدرس</label><input id="cu-address" value="${c?c.address||'':''}"/></div>
        </div>
      </div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>کد ملی</label>${latinNumInputHtml('cu-national-id', c? c.nationalId : '', 'numeric', '')}</div>
          <div style="flex:1;${curType==='supplier'?'display:none':''}"><label>شغل</label><input id="cu-occupation" value="${c?c.occupation||'':''}"/></div>
        </div>
      </div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>تاریخ آشنایی</label>${calendarPopupHtml('cuacq', acqYear, acqMonth, acqDay)}</div>
          <div style="flex:1;${curType==='supplier'?'display:none':''}"><label>تاریخ تولد</label>${calendarPopupHtml('cubirth', birthYear, birthMonth, birthDay)}</div>
        </div>
      </div>

      <div class="field" style="${curType==='supplier'?'display:none':''}"><label>شیوه آشنایی</label><select id="cu-channel" onchange="document.getElementById('cu-ref-row').style.display=isReferralChannel(this.value)?'':'none'">
        <option value="" ${(!c||!c.channelId)?'selected':''}>—</option>
        ${MKT_CHANNELS.map(ch=>`<option value="${ch.id}" ${c&&c.channelId===String(ch.id)?'selected':''}>${ch.name}</option>`).join('')}
      </select></div>
      <div class="field" id="cu-ref-row" style="${c && isReferralChannel(c.channelId)? '' : 'display:none'}"><label>معرف</label>${customerComboHtml('ref', c && c.referrerId ? c.referrerId : '')}</div>
      <div class="field"><label>نوع شخص <span class="fin-dim">(می‌توانید چند مورد را هم‌زمان تیک بزنید)</span></label><div class="cu-roles">${PERSON_TYPES.map(([k, l])=>`<label class="fin-check"><input type="checkbox" ${roles.includes(k) ? 'checked' : ''} onchange="cuRoleToggle('${k}')"/> ${l}</label>`).join('')}</div><input type="hidden" id="cu-ptype" value="${curType}"/></div>
      ${c && CUSTOMERS.some(x=>x.referrerId===c.id) ? `<div class="field"><label>معرفی کرده</label><div class="tf-static">${CUSTOMERS.filter(x=>x.referrerId===c.id).map(x=>customerLinkHtml(x.id, x.name)).join('، ')}</div></div>` : ''}

      <div class="field"><label>خصوصیات فردی</label><textarea id="cu-note">${c?c.note:''}</textarea></div>` });
}
/* شماره تلفن / کد ملی: با هر کیبوردی تایپ شود، در فرم با ارقام فارسی نمایش داده و با ارقام انگلیسی ذخیره می‌شود */
function latinNumInputHtml(id, value, mode, placeholder){
  return `<input id="${id}" class="latin-num" value="${faDigits(toLatinDigits(value||'')).replace(/"/g,'&quot;')}" inputmode="${mode||'numeric'}" placeholder="${placeholder||''}" oninput="faDigitsInput(this)"/>`;
}
function readLatinNum(id){
  const el = document.getElementById(id); if(!el) return '';
  return toLatinDigits(el.value).replace(/\s+/g,'').trim();
}
/* تکراری بودن هر شخص (لید، مشتری، تأمین‌کننده، کارمند) فقط با شمارهٔ تماس: فقط ارقام، بی‌پیش‌شمارهٔ ۹۸ و صفر اول؛ نام مشابه تکراری نیست */
function personPhoneKey(v){ let d = toLatinDigits(String(v||'')).replace(/\D/g, ''); if(d.startsWith('0098')) d = d.slice(4); else if(d.startsWith('98') && d.length>10) d = d.slice(2); return d.replace(/^0+/, ''); }
function personDupByPhone(phone, exceptId){
  const k = personPhoneKey(phone); if(k.length<7) return null;
  return CUSTOMERS.find(x=>!x.mergedInto && (exceptId===null || exceptId===undefined || String(x.id)!==String(exceptId)) && personPhoneKey(x.phone)===k) || null;
}
async function saveCustomerModal(){
  const firstName = document.getElementById('cu-first-name').value.trim();
  const lastName = document.getElementById('cu-last-name').value.trim();
  const name = (firstName+' '+lastName).trim();
  const acqDay = document.getElementById('cal-date-day-cuacq').value.trim();
  if(!name || (!acqDay && state.customerModal==='new')){ alert(!name ? 'نام را وارد کنید.' : 'روز آشنایی را وارد کنید.'); return; }   /* ویرایش مشتری قدیمی بدون تاریخ آشنایی هم ثبت می‌شود */
  const birthDay = document.getElementById('cal-date-day-cubirth').value.trim();
  const body = {
    name,
    phone: readLatinNum('cu-phone'),
    city: document.getElementById('cu-city').value,
    address: document.getElementById('cu-address').value,
    birthYear: birthDay ? document.getElementById('cal-date-year-cubirth').value : '',
    birthMonth: birthDay ? document.getElementById('cal-date-month-cubirth').value : '',
    birthDay: birthDay,
    acqYear: document.getElementById('cal-date-year-cuacq').value,
    acqMonth: document.getElementById('cal-date-month-cuacq').value,
    acqDay: parseFa(acqDay),
    channelId: document.getElementById('cu-channel').value,
    occupation: document.getElementById('cu-occupation').value,
    company: (document.getElementById('cu-company')||{}).value||'',
    nationalId: readLatinNum('cu-national-id'),
    personType: (document.getElementById('cu-ptype')||{}).value || '',
    personRoles: (state.customerModalRoles || []).join(','),
    referrerId: isReferralChannel(document.getElementById('cu-channel').value) ? ((document.getElementById('cc-ref-id')||{}).value || '') : '',
    note: document.getElementById('cu-note').value,
  };
  const isEdit = state.customerModal!=='new';
  if(isEdit) body.id = state.customerModal;
  /* تکراری بودن شخص فقط با شمارهٔ تماس سنجیده می‌شود (نام و فامیل مشابه، شخص تکراری نیست) */
  const phone = body.phone.trim(), dupPhone = personDupByPhone(phone, isEdit ? state.customerModal : null);
  /* ویرایش همان شخص: شمارهٔ بدون تغییر یا ردیف هم‌نامِ همین شخص (نمونهٔ تکراریِ خودش) هشدار نمی‌دهد */
  const self = isEdit ? CUSTOMERS.find(x=>String(x.id)===String(state.customerModal)) : null;
  const sameSelf = !!(dupPhone && self && (personPhoneKey(self.phone)===personPhoneKey(phone) || String(dupPhone.name||'').trim()===String(self.name||'').trim()));
  if(dupPhone && !sameSelf){ alert(`شمارهٔ تماس «${phone}» قبلاً برای «${dupPhone.name}» ثبت شده است.`); return; }
  try{
    const res = await saveCustomerApi(body);
    showToast(isEdit? 'شخص به‌روزرسانی شد' : 'شخص جدید اضافه شد');
    const fromSale = state.customerModalFromSale;
    const forField = state.customerModalForField;
    const newId = isEdit ? state.customerModal : (res && res.id);
    state.customerModal = null;
    state.customerModalFromSale = false;
    state.customerModalForField = null;
    await refreshCustomer(newId);
    if(forField && !isEdit && newId){
      const newC = custById(newId);
      if(newC) setFieldVal(forField.scope, forField.ref, forField.fid, newC.name, false);
    }
    if(fromSale && newId){
      render();
      setTimeout(()=>{ selectCustomerForCombo('sale', newId); }, 0);
    } else {
      render();
    }
  }catch(e){ alert(e.message || 'خطا در ثبت مشتری'); }
}
async function deleteCustomer(id){
  const c = custById(id);
  if(!c) return;
  if(!await dkConfirm('«'+c.name+'» حذف شود؟')) return;
  try{ await deleteCustomerApi(id); await loadCustomers(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}
function emptySaleLine(){ return { productId:'', productName:'', serial:'', warrantyId:'', warrantyCover:false, price:0, qty:1, discount:0, tax:0 }; }
const saleLineEmpty = l => !l || (!l.productId && !(+l.price) && !String(l.serial||'').trim());
/* همیشه دقیقاً یک ردیف خالی ته فاکتور هست: با پر شدن آخرین ردیف، ردیف خالی تازه خودکار اضافه می‌شود */
function padSaleLines(items){ const a = items.slice(); if(!a.length || !saleLineEmpty(a[a.length-1])) a.push(emptySaleLine()); return a; }
function saleMaybeAddRow(idx){ const rows = saleRowEls(); if(rows.length && +rows[rows.length-1].getAttribute('data-idx')===idx && !saleLineEmpty(readSaleLine(idx))){ syncSaleItemsFromDom(); render(); } }
/* ردیف‌ها و تخفیف/مالیات فرم از روی یک فروش ثبت‌شده (ویرایش، یا شروع برگشت از روی فاکتور اصلی)؛ تعدادها مثبت نمایش داده می‌شوند */
function saleFormFromSale(sale){
  const items = saleItemsFor(sale.id), cfg0 = saleCfgOf(sale), calc = items.map(i=>saleLineCalc(i, cfg0));
  const T = Math.abs(calc.reduce((a,c)=>a+c.tax, 0)), B = Math.abs(calc.reduce((a,c)=>a+c.base-c.disc, 0));
  state.saleAdj = { disc:cfg0.discOn, tax:cfg0.taxOn, taxPct: cfg0.taxOn ? (B ? Math.round(T/B*10000)/100 : null) : null };
  state.saleLineItems = padSaleLines(items.map((i, n)=>({productId:i.productId?String(i.productId):'', productName:i.productName||'', serial:i.serial||'', warrantyId:i.warrantyId||'', warrantyCover:!!i.warrantyCover, whId:i.whId||0, price:i.price, qty:Math.abs(i.qty), discount:Math.abs(calc[n].disc)})));
}
/* برگشت از فروش: فرم تازه با همان مشتری، کارشناس و ردیف‌های فاکتور اصلی؛ تعداد هر ردیف قابل کم کردن است */
/* پیش‌فاکتور تازه با همان مشتری، اقلام، تخفیف و مالیات فاکتور (تاریخ امروز) */
function saleToProforma(id){ const s = saleById(id); if(!s) return; closeSaleModal(); openSaleModal(s.customerId, null, false, { docType:'proforma', service: saleIsService(s) });
  saleFormFromSale(s); state.saleModalOwnerOverride = s.ownerId || ''; state.saleModalNoteOverride = s.note || ''; SALE_SYNCED = true; render(); showToast('پیش‌فاکتور از روی فاکتور باز شد؛ بعد از بررسی «ثبت» را بزنید'); }
function startSaleReturn(id){
  const s = saleById(id); if(!s) return;
  closeSaleModal();
  openSaleModal(s.customerId, null, false, { docType:'return', refId:s.id });
  saleFormFromSale(s);
  state.saleModalOwnerOverride = s.ownerId || '';
  SALE_SYNCED = true;   /* رندر بعدی ردیف‌ها را از فرم خالیِ قبلی نخواند */
  render();
}
function openSaleModal(customerId, editId, viewOnly, opts){
  state.saleModalOpen = true;
  state.saleReasonsOpen = false; state.saleAct = null; state.finTxnInline = false;
  { const e = editId ? saleById(editId) : null; state.saleStockMove = e ? e.stockMove!==false : false; }   /* حواله: فاکتور تازه پیش‌فرض خاموش */
  if(FIN_VAT===null) loadFinVat();
  if(!INV.loaded) loadStockLevels().then(()=>{ if(state.saleModalOpen) render(); });
  state.saleModalCustomerId = customerId || null;
  state.saleModalEditId = editId || null;
  state.saleModalViewOnly = !!(viewOnly && editId);
  state.saleModalOwnerOverride = null;
  state.saleModalCustomerOverride = null;
  state.saleModalProductReasonOverride = null;
  state.saleModalWhyUsOverride = null;
  state.saleModalNoteOverride = null;
  if(editId){
    const sale = saleById(editId);
    state.saleModalCustomerId = sale ? sale.customerId : null;
    state.saleDocType = sale ? sale.docType : 'invoice'; state.saleRefId = sale ? sale.refId : 0; state.saleService = saleIsService(sale); state.saleWarranty = !!(sale && sale.warranty); state.saleRef = sale ? saleRefOf(sale) : 'sales';
    if(sale) saleFormFromSale(sale);
  } else {
    state.saleDocType = (opts && opts.docType) || 'invoice'; state.saleRefId = (opts && opts.refId) || 0; state.saleService = !!(opts && opts.service); state.saleWarranty = !!(opts && opts.warranty); if(state.saleWarranty) state.saleService = true; state.saleRef = state.saleService ? ((opts && opts.ref) || 'service') : 'sales';   /* پیش‌فرض: از «فروش» واحد فروش، از «خدمات» واحد خدمات */
    state.saleAdj = { disc:false, tax:false, taxPct:null };
    state.saleLineItems = padSaleLines([]);
  }
  render();
  if(!editId && !customerId) setTimeout(()=>{ const el = document.getElementById('cc-sale-search'); if(el) el.focus(); }, 30);
}
function closeSaleModal(){
  state.saleModalOpen = false; state.saleModalCustomerId = null; state.saleModalEditId = null; state.saleLineItems = null; state.saleAdj = null; state.saleDocType = 'invoice'; state.saleRefId = 0; state.saleService = false; state.saleWarranty = false;
  state.saleModalViewOnly = false;
  state.saleModalOwnerOverride = null; state.saleModalCustomerOverride = null; state.saleModalProductReasonOverride = null; state.saleModalWhyUsOverride = null; state.saleModalNoteOverride = null;
  render();
}
function editSale(id){ toggleRowMenu('salesMenuOpenId', id); openSaleModal(null, id); }
function openSaleDetailModal(id){ state.salesMenuOpenId = null; openSaleModal(null, id); }
/* ===== قالب پرینت فاکتور (قابل ویرایش) =====
   قالب HTML با جای‌نگهدارها؛ نسخهٔ ۲ (مینیمال، فروشنده و خریدار از اطلاعات شرکت) در table_settings با کلید tpl:saleInvoice2 ذخیره می‌شود؛
   خود قالب و پر کردنش در app/10j_company_warranty.js است. */
function canEditInvoiceTpl(){ return perm('invoiceTemplate.edit') || (state.authUser && state.authUser.roleId==='admin'); }
function printSale(id){ openSalePrint(id, 'print'); }
/* از داخل فرم: اگر تغییری ثبت نشده، اول ذخیره و بعد پرینت/PDF */
async function saleFormPrint(mode){
  const cur = state.saleModalEditId ? saleById(state.saleModalEditId) : null;
  /* سند نرم‌افزار قبلی ذخیره نمی‌شود (فقط مشاهده)؛ پرینتش بدون ثبت */
  if(SF_DIRTY['closeSaleModal']){ const ok = await saveSaleModal(); if(ok!==true) return; }
  SF_DIRTY['closeSaleModal'] = false;
  const id = state.saleModalEditId; if(!id) return;
  openSalePrint(id, mode==='pdf' ? 'pdf' : 'print');
}
function openInvoiceTpl(){ state.invoiceTplOpen = true; render(); }
function closeInvoiceTpl(){ state.invoiceTplOpen = false; render(); }
function invoiceTplInsert(k){
  const ed = document.getElementById('inv-tpl-ed'); if(!ed) return;
  ed.focus(); document.execCommand('insertText', false, `{{${k}}}`);
}
function invoiceTplFormHtml(){
  if(!state.invoiceTplOpen) return '';
  return stdFormHtml({ entity:'قالب پرینت فاکتور', isEdit:true, name:'', width:760, z:1250, noPrint:true, saveLabel:'ثبت', onSave:'saveInvoiceTpl()', onClose:'closeInvoiceTpl',
    tools:`<button type="button" class="sf-ico" title="برگرداندن قالب پیش‌فرض" onclick="resetInvoiceTpl()">${ICO.refresh||'↺'}</button>`, body:`
    <div class="tf-note">متن، جدول‌ها و چیدمان را آزادانه ویرایش کنید؛ هر جای‌نگهدار مثل <b>{{شماره}}</b> هنگام پرینت با اطلاعات همان فاکتور پر می‌شود.</div>
    <div class="field"><label>درج اطلاعات فاکتور</label><div class="inv-tpl-chips">${INVOICE_TPL2_PLACEHOLDERS.map(([k,l])=>`<button type="button" class="chip-filter" title="${l}" onmousedown="event.preventDefault()" onclick="invoiceTplInsert('${k}')">${k}</button>`).join('')}</div></div>
    <div class="field"><label>قالب</label>${richTextToolbarHtml()}<div id="inv-tpl-ed" class="proto-ed inv-tpl-ed" contenteditable="true" dir="rtl">${invoiceTemplate2()}</div></div>` });
}
async function saveInvoiceTpl(){
  const ed = document.getElementById('inv-tpl-ed'); if(!ed) return;
  const html = ed.innerHTML;
  try{ await api('invoice_template_save', {method:'POST', body:{ html, version:'2' }}); TABLE_SETTINGS[INVOICE_TPL2_KEY] = { html }; showToast('قالب فاکتور ثبت شد'); closeInvoiceTpl(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت قالب'); }
}
async function resetInvoiceTpl(){
  if(!await dkConfirm('قالب به حالت پیش‌فرض برگردد؟ (تا «ثبت» نزنید ذخیره نمی‌شود)')) return;
  const ed = document.getElementById('inv-tpl-ed'); if(ed) ed.innerHTML = INVOICE_TPL2_DEFAULT;
}
function downloadSalePdf(id){ openSalePrint(id, 'pdf'); }
/* عدد اعشاری (برای درصد) با ارقام فارسی/انگلیسی و ممیز «٫» یا «.» */
function parseDec(str){
  const t = String(str||'').replace(/[۰-۹]/g, d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٫,،\/]/g,'.').replace(/[^\d.]/g,'');
  const n = parseFloat(t); return isFinite(n) ? n : 0;
}
function fmtDec(n){ n = +n||0; return n ? faDigits(String(Math.round(n*100)/100)).replace('.', '٫') : ''; }
function saleRowEls(){ return Array.from(document.querySelectorAll('#sale-items-wrap > tr[data-idx]')); }
function readSaleLine(idx){
  const g = id => document.getElementById(`sale-item-${idx}-${id}`);
  return {
    productId: g('productid') ? g('productid').value : '',
    productName: g('search') ? g('search').value : '',
    serial: g('serial') ? g('serial').value : '',
    warrantyId: ((state.saleLineItems||[])[idx]||{}).warrantyId || '',
    warrantyCover: !!((state.saleLineItems||[])[idx]||{}).warrantyCover,
    price: moneyOut((g('price')||{}).value||'0'),
    qty: parseFa((g('qty')||{}).value||'1')||1,
    discount: g('disc') ? moneyOut(g('disc').value) : undefined,
    whId: g('wh') ? +g('wh').value||0 : (((state.saleLineItems||[])[idx]||{}).whId||0),
  };
}
/* تخفیف و مالیات فاکتور فروش: state.saleAdj = {disc, tax, taxPct}. هر ردیف مبلغ تخفیف خودش را دارد (دستی، یا پخش‌شده از درصد/مبلغ کل)؛
   مالیات هر ردیف = درصد × (مبلغ − تخفیف). فاکتور در دیتابیس همان حالت «مبلغ» (amount) را دارد، پس پرینت، گزارش‌ها و سند حسابداری تغییری نمی‌کنند.
   نرخ پیش‌فرض مالیات از تنظیمات مالی. */
const saleGross = it => Math.max(0, Math.round((+it.price||0) * (+it.qty||0)));
const saleTaxPct = () => { const a = state.saleAdj || {}; return a.taxPct===null || a.taxPct===undefined ? (FIN_VAT||0) : +a.taxPct; };
function saleAdjCfg(){ const a = state.saleAdj || {}; return { discOn:!!a.disc, discPct:false, taxOn:!!a.tax, taxPct:false }; }
function saleSpread(items){
  const a = state.saleAdj || {}, pct = a.tax ? saleTaxPct() : 0;
  return items.map(it=>{ const g = saleGross(it), disc = a.disc && g>0 ? Math.min(g, Math.max(0, +it.discount||0)) : 0;
    return { ...it, discount:disc, tax: pct ? Math.round((g - disc)*pct/100) : 0 }; });
}
function saleReadAdj(){
  const adj = state.saleAdj || (state.saleAdj = {});
  const t = document.getElementById('sale-all-tax'); if(t) adj.taxPct = t.value.trim()==='' ? null : parseDec(t.value);
  return adj;
}
function syncSaleItemsFromDom(){
  const prev = state.saleLineItems || [];
  state.saleLineItems = padSaleLines(saleRowEls().map(row=>{ const idx = +row.getAttribute('data-idx'), it = readSaleLine(idx);
    if(it.discount===undefined) it.discount = (prev[idx]||{}).discount || 0; return it; }));
  saleReadAdj();
  const ownerEl = document.getElementById('sale-owner');
  if(ownerEl) state.saleModalOwnerOverride = ownerEl.value;
  const custEl = document.getElementById('cc-sale-id');
  if(custEl) state.saleModalCustomerOverride = custEl.value;
  const prEl = document.getElementById('sale-product-reason');
  if(prEl) state.saleModalProductReasonOverride = prEl.value;
  const wuEl = document.getElementById('sale-why-us');
  if(wuEl) state.saleModalWhyUsOverride = wuEl.value;
  const noteEl = document.getElementById('sale-note');
  if(noteEl) state.saleModalNoteOverride = noteEl.value;
  SALE_SYNCED = true;
}
function addSaleLine(){ syncSaleItemsFromDom(); state.saleLineItems.push(emptySaleLine()); render(); }
function removeSaleLine(idx){
  syncSaleItemsFromDom();
  state.saleLineItems.splice(idx,1);
  state.saleLineItems = padSaleLines(state.saleLineItems);
  SF_DIRTY.closeSaleModal = true;
  render();
}
/* دکمهٔ رادیویی تخفیف / مالیات؛ مالیات با نرخ تنظیمات مالی روشن می‌شود */
/* ستون انبار جدول فقط وقتی «حواله» روشن است */
const saleWhCol = () => state.saleStockMove===true && WAREHOUSES.length > 0;
function toggleSaleStock(){ syncSaleItemsFromDom(); state.saleStockMove = state.saleStockMove===false; SF_DIRTY.closeSaleModal = true; render(); }
/* نوع فاکتور: حقیقی = بدون ارزش افزوده؛ حقوقی = مالیات خودکار روشن و ۱۰٪ */
function saleSetLegal(on){ syncSaleItemsFromDom(); const a = state.saleAdj; a.tax = !!on; if(on) a.taxPct = 10; SF_DIRTY.closeSaleModal = true; render(); }
function toggleSaleAdj(kind){
  syncSaleItemsFromDom();
  const a = state.saleAdj; a[kind] = !a[kind];
  if(kind==='tax' && a.tax && (a.taxPct===null || a.taxPct===undefined)) a.taxPct = FIN_VAT||0;
  SF_DIRTY.closeSaleModal = true;
  render();
}
/* تخفیف کل فاکتور فروش: درصد یا مبلغ روی ردیف‌ها پخش می‌شود */
function saleDiscAll(mode, el){
  const rows = saleRowEls().map(r=>+r.getAttribute('data-idx')), gross = rows.map(i=>saleGross(readSaleLine(i)));
  if(mode==='amt'){ const v = parseFa(el.value); el.value = v ? fmtNum(v) : ''; } else faDigitsInput(el);
  const amounts = mode==='pct' ? docSpreadPct(gross, parseDec(el.value)) : docSpreadAmount(gross, moneyOut(el.value));
  rows.forEach((idx, n)=>{ const inp = document.getElementById(`sale-item-${idx}-disc`); if(inp) inp.value = amounts[n] ? moneyIn(amounts[n]) : ''; });
  updateSaleTotal();
}
function updateSaleTotal(){
  saleReadAdj();
  const idxs = saleRowEls().map(row=>+row.getAttribute('data-idx'));
  const sp = saleSpread(idxs.map(i=>{ const it = readSaleLine(i); if(it.discount===undefined) it.discount = 0; return it; }));
  sp.forEach((it, n)=>{ const g = saleGross(it), out = document.getElementById(`sale-item-${idxs[n]}-total`); if(out) out.textContent = it.warrantyCover && g ? '۰' : g ? fmtMoney(g - it.discount) : '—'; });
  const sum = saleSums(sp, saleAdjCfg());
  docDiscShow('sale-all-disc', sum.disc, sum.gross);
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = fmtNum(v); };
  set('sale-sum-gross', sum.gross); set('sale-sum-tax', sum.tax); set('sale-sum-payable', sum.payable);
  const w = document.getElementById('sale-sum-words'); if(w) w.textContent = moneyWords(sum.payable);
}
/* عدد به حروف فارسی (برای «مبلغ به حروف») */
function faNumWords(n){
  n = Math.floor(Math.abs(+n||0));
  if(!n) return 'صفر';
  const ones = ['','یک','دو','سه','چهار','پنج','شش','هفت','هشت','نه'], teens = ['ده','یازده','دوازده','سیزده','چهارده','پانزده','شانزده','هفده','هجده','نوزده'];
  const tens = ['','','بیست','سی','چهل','پنجاه','شصت','هفتاد','هشتاد','نود'], hundreds = ['','صد','دویست','سیصد','چهارصد','پانصد','ششصد','هفتصد','هشتصد','نهصد'];
  const scales = ['','هزار','میلیون','میلیارد','تریلیون','کوادریلیون'];
  const three = x => { const out = [], h = Math.floor(x/100), r = x%100; if(h) out.push(hundreds[h]);
    if(r>=20){ out.push(tens[Math.floor(r/10)] + (r%10? ' و '+ones[r%10] : '')); } else if(r>=10) out.push(teens[r-10]); else if(r) out.push(ones[r]);
    return out.join(' و '); };
  const parts = []; let i = 0;
  while(n>0){ const g = n%1000; if(g) parts.unshift(g===1 && i===1 ? 'هزار' : (three(g) + (scales[i]? ' '+scales[i] : ''))); n = Math.floor(n/1000); i++; }
  return parts.join(' و ');
}
function productComboListHtml(idx, query){
  /* فاکتور خدمات: اول خدمات، بعد لوازم جانبی و قطعات (همهٔ کالاها) */
  const toks = srchTokens(query);
  let filtered = PRODUCTS.filter(p=>p.active!==false && (!toks.length || srchMatchRow(p, ['name','category','code'], toks)));
  if(state.saleService) filtered = [...filtered.filter(p=>p.isStock===false), ...filtered.filter(p=>p.isStock!==false)];
  return filtered.map(p=>{ const q = p.isStock!==false ? invAvailable(p.id) : null;
    return `<button type="button" onclick="selectProductForLine(${idx}, ${p.id})" style="display:flex;justify-content:space-between;gap:8px;width:100%;text-align:right;padding:8px 12px;background:none;border:none;cursor:pointer;font-family:inherit;font-size:12px"><span>${p.name}</span>${q===null ? '' : `<span class="${q>0?'fin-dim':'fin-a-payment'}" style="font-size:11px">موجودی ${invQtyFmt(q)}</span>`}</button>`; }).join('') || `<div style="padding:8px 12px;color:var(--ink-faint);font-size:12px">یافت نشد</div>`;
}
/* فهرست محصول روی صفحه ثابت (fixed) و زیر فیلد باز می‌شود تا جدول اقلامِ اسکرول‌دار آن را نبُرد */
function productComboPlace(idx){
  const panel = document.getElementById(`sale-item-${idx}-combo`), inp = document.getElementById(`sale-item-${idx}-search`); if(!panel || !inp) return;
  const r = inp.getBoundingClientRect(), w = Math.max(r.width, 280), left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8));
  panel.style.cssText = `display:block;position:fixed;top:${Math.min(r.bottom + 2, innerHeight - 120)}px;left:${left}px;right:auto;width:${w}px;max-height:${Math.max(120, Math.min(260, innerHeight - r.bottom - 14))}px;z-index:6000`;
}
function showProductCombo(idx){
  document.querySelectorAll('[id^="sale-item-"][id$="-combo"]').forEach(el=>{ if(el.id!==`sale-item-${idx}-combo`) el.style.display='none'; });
  const panel = document.getElementById(`sale-item-${idx}-combo`);
  if(panel){ productComboPlace(idx); const list=document.getElementById(`sale-item-${idx}-combo-list`); if(list) list.innerHTML = productComboListHtml(idx, ''); }
}
function filterProductCombo(idx, query){
  const panel = document.getElementById(`sale-item-${idx}-combo`);
  if(panel) productComboPlace(idx);
  const list = document.getElementById(`sale-item-${idx}-combo-list`);
  if(list) list.innerHTML = productComboListHtml(idx, query);
}
/* عرض ستون‌های اقلام فاکتور (فروش، خرید، برگشت، پیش‌فاکتور): هر ستون به اندازهٔ بزرگ‌ترین متنِ داخلش؛ عرض کل جدول محدود نیست و اگر از فرم بزرگ‌تر شد اسکرول افقی می‌خورد */
function ipFitAll(){ document.querySelectorAll('.ip-table.ip-sale, .ip-table.ip-t2').forEach(ipFitTable) }
/* فیلدهای کوتاه سربرگ فاکتور (شماره، مرجع، نوع فاکتور…): عرض هر کدام = بزرگ‌ترین متن خودش (همهٔ گزینه‌های دراپ‌داون، نه فقط گزینهٔ انتخاب‌شده) */
function ipxFit(box){
  const cv = ipFitTable.cv || (ipFitTable.cv = document.createElement('canvas').getContext('2d'));
  box.querySelectorAll('select, input.latin-num').forEach(el=>{
    const cs = getComputedStyle(el); cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    const texts = el.tagName==='SELECT' ? [...el.options].map(o=>o.text) : [el.value, el.placeholder];
    const w = Math.max(...texts.map(t=>cv.measureText(String(t||'')).width)) + (el.tagName==='SELECT' ? 50 : 34);
    el.style.width = Math.ceil(Math.max(w, 64)) + 'px';
  });
}
function ipFitTable(t){
  if(!t.tHead || !t.tBodies[0]) return;
  const cv = ipFitTable.cv || (ipFitTable.cv = document.createElement('canvas').getContext('2d')), tw = (txt, el)=>{ const cs = getComputedStyle(el); cv.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; return cv.measureText(String(txt||'')).width; };
  const heads = [...t.tHead.rows[0].cells], rows = [...t.tBodies[0].rows];
  heads.forEach((th, ci)=>{
    if(ci===0 || ci===heads.length-1){ return; }   /* ردیف و حذف: عرض ثابت */
    let w = tw(th.textContent.trim(), th) + 22;
    rows.forEach(tr=>{ const td = tr.cells[ci]; if(!td) return; let cw = 0;
      const stack = td.hasAttribute('data-stack'); let mx = 0;
      td.querySelectorAll('input:not([type=hidden]), select').forEach(c=>{
        let v;
        if(c.type==='checkbox') v = 26;
        else if(c.tagName==='SELECT'){ const o = c.options[c.selectedIndex]; v = tw(o ? o.text : '', c) + 36; }
        else v = tw(c.value || c.placeholder || '', c) + 26;
        if(stack) mx = Math.max(mx, v); else cw += v; });
      if(stack) cw = mx;   /* سلولی که کنترل‌هایش زیر هم‌اند: بزرگ‌ترینِ آن‌ها، نه جمع */
      if(!cw) cw = tw(td.textContent.trim(), td) + 14;
      if(cw > w) w = cw; });
    w = Math.ceil(Math.max(w, 52)); th.style.width = th.style.minWidth = w + 'px';
  });
}
document.addEventListener('input', ev=>{ if(ev.target && ev.target.closest && ev.target.closest('.ip-table.ip-sale, .ip-table.ip-t2')) { cancelAnimationFrame(ipFitAll.raf); ipFitAll.raf = requestAnimationFrame(ipFitAll); } }, true);
window.addEventListener('resize', ()=>{ document.querySelectorAll('.inv-combo').forEach(el=>{ el.style.display = 'none'; }); });
/* گارانتی که روی ردیفی روشن می‌شود، توضیح پیش‌فرضش (شرایط گارانتی) یک بار به توضیحات فاکتور اضافه می‌شود */
function saleWarrantyNote(w){ return String(w.terms || `گارانتی ${w.title}${w.months ? ` — ${fmtNum(w.months)} ماه` : ''}`).trim(); }
/* متن گارانتی دیگر داخل «توضیحات» نمی‌رود؛ فیلد جدای «گارانتی» (تب گارانتی) آن را می‌سازد */
function saleNoteAddWarranty(w){}
function saleWarrantyPicked(sel){ syncSaleItemsFromDom(); SF_DIRTY.closeSaleModal = true; render(); }
/* تیک «گارانتی» یک ردیف کالا: گارانتی پیش‌فرض دستهٔ همان کالا (مثلاً «سیستم برقی») روشن می‌شود؛ اگر دسته گارانتی نداشت، اولین گارانتی فعال. کارت گارانتی زیر توضیحات می‌آید و با «ثبت» در فهرست گارانتی‌ها ثبت می‌شود */
function saleWarrantyTick(idx){
  syncSaleItemsFromDom();
  const it = state.saleLineItems[idx]; if(!it) return;
  if(it.warrantyId) it.warrantyId = '';
  else { warrantiesEnsure(); const dw = warrantyForProduct(it.productId);   /* فقط گارانتی پیش‌فرض دستهٔ همین کالا */
    if(!dw) showToast('برای دستهٔ این کالا گارانتی پیش‌فرضی تعریف نشده؛ از «خدمات › گارانتی › انواع گارانتی» دسته را به یک گارانتی بدهید'); else it.warrantyId = String(dw.id); }
  SF_DIRTY.closeSaleModal = true; render();
}
/* «هزینه گارانتی» بودنِ ردیف فاکتور خدمات */
function saleCoverTick(idx){ syncSaleItemsFromDom(); const it = state.saleLineItems[idx]; if(!it) return; it.warrantyCover = !it.warrantyCover; SF_DIRTY.closeSaleModal = true; if(typeof finEnsure==='function') finEnsure(); render(); }
const saleWarCol = () => (state.saleDocType||'invoice')==='invoice' && !state.saleWarranty;   /* ستون «کارت گارانتی»: فاکتور فروش و خدمات */
const saleCovCol = () => (state.saleDocType||'invoice')==='invoice' && (state.saleRef||'sales')==='service' && !state.saleWarranty;
function selectProductForLine(idx, productId){
  syncSaleItemsFromDom();
  const p = PRODUCTS.find(x=>String(x.id)===String(productId));
  const old = state.saleLineItems[idx] || emptySaleLine();
  /* کالای تکراری هنگام انتخاب تجمیع می‌شود: اگر همین کالا (بدون سریال) در ردیف دیگری هست، تعدادِ آن ردیف زیاد می‌شود و این ردیف حذف می‌شود؛ کالای سریال‌دار هر بار ردیف جدا می‌گیرد */
  if(p && !isSerialProduct(productId)){
    const j = state.saleLineItems.findIndex((x, i)=>i!==idx && x && String(x.productId)===String(productId));
    if(j>=0){
      state.saleLineItems[j] = { ...state.saleLineItems[j], qty:(+state.saleLineItems[j].qty||1) + (old.productId ? 0 : 1) };
      state.saleLineItems.splice(idx, 1); state.saleLineItems = padSaleLines(state.saleLineItems);
      render(); showToast(`«${p.name}» از قبل در ردیف ${faDigits(j+1)} بود؛ تعدادش یکی زیاد شد`);
      const jj = j > idx ? j-1 : j; setTimeout(()=>{ const n = document.getElementById(`sale-item-${jj}-qty`); if(n){ n.focus(); n.select(); } }, 0);
      return;
    }
  }
  state.saleLineItems[idx] = { ...old, productId:String(productId), productName: p? p.name : '', price: p? p.price : 0, qty: old.qty||1, warrantyId: old.productId===String(productId) ? old.warrantyId : '', warrantyCover: old.productId===String(productId) ? !!old.warrantyCover : false };
  state.saleLineItems = padSaleLines(state.saleLineItems);
  render();
  setTimeout(()=>{ const n = document.getElementById(`sale-item-${idx}-serial`); if(n) n.focus(); }, 0);
}
/* ردیف محصول: # · محصول · شرح · تعداد · مبلغ واحد · جمع · حذف (همان جدول فرم خرید) */
function productComboRowHtml(idx, it){
  const selectedProduct = PRODUCTS.find(p=>String(p.id)===String(it.productId));
  const displayVal = String(selectedProduct ? selectedProduct.name : (it.productName || '')).replace(/"/g,'&quot;');
  const g = saleGross(it), discOn = !!(state.saleAdj||{}).disc, d = discOn ? Math.min(g, +it.discount||0) : 0;
  const money = `oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';updateSaleTotal()"`;
  return `<tr data-idx="${idx}" onclick="event.stopPropagation()">
      <td class="num ip-n">${faDigits(idx+1)}</td>
      <td style="position:relative">
        <input type="hidden" id="sale-item-${idx}-productid" value="${it.productId||''}"/>
        <input type="text" id="sale-item-${idx}-search" class="inv-in" data-no-value-restore placeholder="انتخاب محصول" title="${displayVal}" value="${displayVal}"
          onfocus="showProductCombo(${idx})" oninput="filterProductCombo(${idx}, this.value)" autocomplete="off"/>
        <div id="sale-item-${idx}-combo" class="inv-combo" style="display:none">
          <button type="button" onclick="openProductModal(${idx})" class="inv-combo-add">+ افزودن محصول</button>
          <div id="sale-item-${idx}-combo-list">${productComboListHtml(idx, '')}</div>
        </div>
      </td>
      <td>${(()=>{ const ser = it.productId && isSerialProduct(it.productId); if(ser) serialsEnsure();
        const ref = state.saleModalEditId ? 's:'+state.saleModalEditId : '', opts = ser ? serialsInStock(it.productId, ref) : [];
        return `<input id="sale-item-${idx}-serial" class="inv-in" data-no-value-restore type="text" autocomplete="off" ${ser ? `data-ser="${serEsc(JSON.stringify(opts))}" onfocus="serPickOpen(this)" oninput="serPickOpen(this)" onclick="serPickOpen(this)" placeholder="سریال (${fmtNum(opts.length)} موجود)" title="کالای سریال‌دار: سریال را از موجودی انتخاب کنید؛ برای چند عدد با ویرگول جدا کنید"` : 'placeholder="—"'} value="${it.serial?String(it.serial).replace(/"/g,'&quot;'):''}" onchange="saleMaybeAddRow(${idx})"/>`; })()}</td>
      ${saleWhCol() ? `<td>${(()=>{ const pr = invProduct(it.productId); return pr && pr.isStock!==false ? whSelectHtml(`sale-item-${idx}-wh`, it.whId || (document.getElementById('sale-wh')||{}).value || whLast(), `class="inv-in" data-no-value-restore`) : ''; })()}</td>` : ''}
      ${saleWarCol() ? `<td class="c-war">${it.productId ? invTogHtml(!!it.warrantyId, `saleWarrantyTick(${idx})`, 'کارت گارانتی (گارانتی پیش‌فرض دستهٔ کالا)') : invTogOffHtml('اول محصول را انتخاب کنید')}</td>` : ''}
      ${saleCovCol() ? `<td class="c-cov">${it.productId ? invTogHtml(!!it.warrantyCover, `saleCoverTick(${idx})`, 'هزینه گارانتی: جمع ردیف برای مشتری صفر می‌شود، خروج انبار از نوع گارانتی است و بهای تمام‌شده روی «هزینه گارانتی» ثبت می‌شود') : invTogOffHtml('اول محصول را انتخاب کنید')}</td>` : ''}
      <td><input id="sale-item-${idx}-price" class="inv-in num" data-no-value-restore type="text" inputmode="numeric" placeholder="—" value="${it.price?moneyIn(it.price):''}" ${money} onchange="saleMaybeAddRow(${idx})"/></td>
      <td><input id="sale-item-${idx}-qty" class="inv-in num ip-qty" data-no-value-restore type="text" inputmode="numeric" placeholder="۱" value="${fmtNum(it.qty||1)}" ${money}/></td>
      ${discOn ? `<td><input id="sale-item-${idx}-disc" class="inv-in num" data-no-value-restore type="text" inputmode="numeric" placeholder="—" value="${it.discount ? moneyIn(it.discount) : ''}" ${money}/></td>` : ''}
      <td class="num ip-total" id="sale-item-${idx}-total">${it.warrantyCover && g ? '<span class="fin-dim">۰</span>' : g? fmtMoney(g - d) : '<span class="fin-dim">—</span>'}</td>
      <td><button type="button" class="ip-del" title="حذف ردیف" onclick="removeSaleLine(${idx})">×</button></td>
    </tr>`;
}
/* دکمهٔ رادیویی مینیمال جلوی برچسب تخفیف/مالیات (فرم فروش و خرید): خاموش = دایرهٔ خالی، روشن = نقطهٔ پر */
/* تخفیف فاکتور (خرید و فروش): هر ردیف مبلغ تخفیف خودش را دارد؛ درصد یا مبلغ کل روی ردیف‌ها پخش می‌شود و جمع ردیف‌ها همان تخفیف کل است */
function docSpreadAmount(gross, total){
  const G = gross.reduce((a,b)=>a+Math.max(0,b), 0), T = Math.min(Math.max(0, total||0), G); let left = T;
  const last = gross.map((g,i)=>g>0 ? i : -1).filter(i=>i>=0).pop();
  return gross.map((g,i)=>{ if(!T || g<=0) return 0; const v = Math.min(g, i===last ? left : Math.floor(T*g/G)); left -= v; return v; });
}
function docSpreadPct(gross, pct){ const p = Math.min(100, Math.max(0, +pct||0)); return gross.map(g=>g>0 ? Math.round(g*p/100) : 0); }
const docPctText = (d, g) => d && g ? faDigits(String(Math.round(d/g*10000)/100)).replace('.', '٫') : '';
function docDiscPctHtml(prefix, d, g, dis, fn){ return `<input id="${prefix}-pct" class="ip-adj-in ip-adj-pct num" data-no-value-restore inputmode="decimal" ${dis||''} value="${docPctText(d, g)}" placeholder="٪" title="درصد تخفیف — روی همهٔ ردیف‌ها" oninput="${fn}('pct', this)"/>٪`; }
function docDiscAmtHtml(prefix, d, dis, fn){ return `<input id="${prefix}" class="ip-adj-in num" data-no-value-restore inputmode="numeric" ${dis||''} value="${d ? moneyIn(d) : ''}" placeholder="مبلغ" title="مبلغ تخفیف کل — به نسبت مبلغ ردیف‌ها پخش می‌شود" oninput="${fn}('amt', this)"/>`; }
/* نمایش جمع تخفیف ردیف‌ها در فیلدهای تخفیف کل (فیلدی که کاربر در آن تایپ می‌کند دست نمی‌خورد) */
function docDiscShow(prefix, d, g){
  const a = document.getElementById(prefix), p = document.getElementById(prefix+'-pct');
  if(a && document.activeElement!==a) a.value = d ? moneyIn(d) : '';
  if(p && document.activeElement!==p) p.value = docPctText(d, g);
}
function invTogHtml(on, onclick, tip){
  return `<button type="button" class="inv-tog ${on?'on':''}" role="switch" aria-checked="${!!on}" title="${tip || (on?'خاموش کردن':'روشن کردن')}" onclick="${onclick}"></button>`;
}
/* رادیویی غیرفعال (تا انتخاب محصول): جای ستون خالی نمی‌ماند */
function invTogOffHtml(tip){ return `<button type="button" class="inv-tog" disabled title="${tip||''}"></button>`; }
function saleSwitchHtml(kind, on){ return invTogHtml(on, `toggleSaleAdj('${kind}')`); }
/* فرم فروش با همان چیدمان فرم خرید: سربرگ (مشتری، تاریخ، کارشناس، انبار)، جدول اقلام، «+ افزودن ردیف» و جمع‌ها با
   تخفیف (مبلغ) و مالیات (درصد) کلی، سپس توضیحات و دلایل خرید */
/* ردیف کارهای فاکتور (زیر توضیحات): دریافت، حواله، گارانتی، بازخورد — هر کدام همین‌جا پایین فرم باز می‌شود.
   دریافت = همان فرم دریافت مالی (با فیلدهای خودش) به‌صورت درون‌فرمی؛ بقیه بخش‌هایی از خود فاکتورند و با «ثبت»ی فاکتور ثبت می‌شوند. */
function saleAct(k){
  const cur = k;   /* تب با کلیک انتخاب می‌شود (دوباره‌زدن بسته‌اش نمی‌کند) */
  if(k==='receipt'){ state.saleAct = cur; const s = state.saleModalEditId ? saleById(state.saleModalEditId) : null;
    if(cur && s){ syncSaleItemsFromDom(); state.finTxnInline = false; state.finTxnForm = null; state.saleRecRows = []; }
    render(); return; }
  if(state.saleAct==='receipt'){ state.finTxnInline = false; state.finTxnForm = null; }
  state.saleAct = cur; syncSaleItemsFromDom(); render();
}
/* پایین فرم فروش: تب‌ها (دریافت، گارانتی، بازخورد، نظرسنجی)؛ تبِ پرشده پررنگ‌تر است. حواله تب نیست: کلید «حواله» بالای فرم.
   برگشت از فروش در منوی «⋯ عملیات» است. */
function saleActionsHtml(sale, dt, items){
  /* انبار پیش‌فرض (همیشه در DOM تا ذخیره آن را بخواند؛ انبار هر ردیف در ستون «انبار» جدول) */
  const whVal = (document.getElementById('sale-wh')||{}).value || (sale ? whOf(sale.warehouseId) : whLast());
  const whHidden = `<input type="hidden" id="sale-wh" value="${whVal||''}"/>`;
  if(dt==='proforma') return `${whHidden}<div class="sa-panel open" data-k="feedback" style="display:none">${saleFeedbackFieldsHtml(sale)}</div>`;
  const lines = (items||[]).map((it, idx)=>({ it, idx })).filter(x=>x.it.productId || x.it.productName);
  const recN = sale && FIN.loaded ? FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+sale.id).length : 0;
  const has = { receipt: recN > 0, feedback: !!(sale && (sale.productReason || sale.whyUsReason)) };
  const tabs = [ dt==='invoice' ? ['receipt', 'دریافت' + (recN ? ` (${fmtNum(recN)})` : ''), !sale ? 'اول فاکتور را ذخیره کنید' : ''] : null,
    ['feedback', 'بازخورد', ''] ].filter(Boolean);
  const a = tabs.some(t=>t[0]===state.saleAct && !t[2]) ? state.saleAct : (tabs.find(t=>!t[2]) || [null])[0];
  const survey = sale && dt==='invoice' && seeAny('survey') && typeof surveyProc==='function' && surveyProc() ? `<button type="button" class="sa-tab" onclick="startSurveyForSale(${sale.id})">نظرسنجی</button>` : '';
  return `${whHidden}<div class="sa-tabs">${tabs.map(([k, l, dis])=>`<button type="button" class="sa-tab ${a===k ? 'on' : ''} ${has[k] ? 'has' : ''}" ${dis ? `disabled title="${dis}"` : ''} onclick="saleAct('${k}')">${l}</button>`).join('')}${survey}</div>
    <div class="sa-panel ${a==='receipt'?'open':''}" data-k="receipt">${a==='receipt' && sale ? saleSplitRecHtml(sale) : ''}</div>
    <div class="sa-panel ${a==='feedback'?'open':''}" data-k="feedback">${saleFeedbackFieldsHtml(sale)}</div>`;
}
/* متن یکپارچهٔ فیلد «گارانتی» (فرم و پرینت): برای هر کالای گارانتی‌دار یک جمله، بعدش شرایط همان نوع گارانتی (هر نوع یک‌بار) */
function saleWarrantyField(its, sale){
  const d = sale ? fmtDateShort(sale.day, sale.month, sale.year) : (()=>{ const t = getCurrentPersianYMD(); return fmtDateShort(t.day, t.month, t.year); })();
  const out = [], terms = [], seen = new Set();
  (its||[]).forEach(it=>{ const w = it.warrantyId ? warrantyById(it.warrantyId) : null; if(!w) return;
    const name = (invProduct(it.productId)||{}).name || it.productName || '', ser = String(it.serial||'').trim();
    out.push(`کالای ${name}${ser ? ` به شماره سریال ${ser}` : ''} از تاریخ ${d} به مدت ${fmtNum(w.months)} ماه دارای گارانتی می‌باشد.`);
    if(w.terms && !seen.has(w.id)){ seen.add(w.id); terms.push(`شرایط گارانتی:\n${w.terms}`); } });
  return out.concat(terms).join('\n');
}
/* بازخورد = دلیل انتخاب محصول و دلیل انتخاب ما (Purchase drivers)؛ همیشه در DOM تا ثبت فاکتور آن‌ها را بخواند */
function saleFeedbackFieldsHtml(sale){
  const v = (ov, f) => String(ov!==null && ov!==undefined ? ov : (sale ? sale[f]||'' : '')).replace(/</g,'&lt;');
  return `<div class="sa-fb"><div class="field"><label>دلیل انتخاب محصول</label><textarea id="sale-product-reason" class="inv-in inv-ta" rows="2" placeholder="چرا این محصول را انتخاب کردین؟">${v(state.saleModalProductReasonOverride, 'productReason')}</textarea></div>
    <div class="field"><label>دلیل انتخاب ما</label><textarea id="sale-why-us" class="inv-in inv-ta" rows="2" placeholder="چی شد که به ما اعتماد کردین؟">${v(state.saleModalWhyUsOverride, 'whyUsReason')}</textarea></div></div>`;
}
/* کارت گارانتی زیر توضیحات: فقط وقتی دست‌کم یک ردیف «گارانتی» تیک خورده؛ متنش (هر کالا یک جمله + شرایط) روی پرینت می‌آید و ردیف‌ها با «ثبت» در فهرست گارانتی‌ها ثبت می‌شوند */
function saleWarrantyCardHtml(items){
  if(!saleWarCol()) return '';
  const lines = (items||[]).filter(it=>(it.productId || it.productName) && it.warrantyId); if(!lines.length) return '';
  const sale = state.saleModalEditId ? saleById(state.saleModalEditId) : null, wtext = saleWarrantyField(lines, sale);
  return `<div class="field sa-warfield"><label>گارانتی</label><div class="tf-static sa-wartxt" id="sale-warranty-text">${wtext ? mkEsc(wtext) : '<span class="fin-dim">نوع گارانتی را انتخاب کنید.</span>'}</div></div>`;
}
/* بهای تمام‌شدهٔ ردیف مشمول گارانتی: کالای انباری = بهای میانگین انبار (همان بهای فروش‌رفته)، غیر انباری (خدمت) = «قیمت خرید» محصول × تعداد */
function saleCoverRowCost(si, cogs){
  const pr = si.productId ? invProduct(si.productId) : null;
  if(pr && pr.isStock!==false) return Math.round((cogs||invCompute().cogs)[si.id] || 0);
  return Math.round((pr ? (+pr.buyPrice||0) : 0) * Math.abs(+si.qty||0));
}
function saleInvoiceTableHtml(items, head){
  const adj = state.saleAdj || {}, sum = saleSums(saleSpread(items), saleAdjCfg());
  /* سربرگ دو ردیف: شماره فاکتور / تاریخ / نوع فروش، بعد مشتری / کارشناس / حواله انبار؛ همه با یک فونت و یک قد */
  /* سربرگ: ردیف اول چهار فیلد هم‌اندازه (شماره، تاریخ، مرجع، نوع فاکتور)؛ ردیف دوم: مشتری به عرض دو ستونِ بالایش، کارشناس هم‌عرض و هم‌راستای ستون بالایش، سند انبار با اندازهٔ خودش جلوی کارشناس */
  const r1 = [head.no, head.date, head.kind, head.legal].filter(Boolean);
  return `<div class="ipx-head ip-inl">
      <div class="ipx-r ipx-r1">${r1.map(c=>`<div class="field">${c}</div>`).join('')}</div>
      <div class="ipx-r ipx-r2">${head.customer ? `<div class="field">${head.customer}</div>` : ''}${head.owner ? `<div class="field">${head.owner}</div>` : ''}${head.voucher ? `<div class="field ipx-vch">${head.voucher}</div>` : ''}${head.warehouse ? `<div class="field">${head.warehouse}</div>` : ''}</div>
    </div>
    <div class="field"><div class="ip-wrap ip-sale-wrap"><table class="ip-table ip-sale ${adj.disc ? 'ip-hasdisc' : ''}">
      <thead><tr><th class="c-no">#</th><th class="c-prod">محصول</th><th class="c-ser">شرح / سریال</th>${saleWhCol() ? '<th class="c-wh">انبار</th>' : ''}${saleWarCol() ? '<th class="c-war">کارت گارانتی</th>' : ''}${saleCovCol() ? '<th class="c-cov">هزینه گارانتی</th>' : ''}<th class="c-price">مبلغ واحد</th><th class="c-qty">تعداد</th>${adj.disc ? '<th class="c-disc">تخفیف</th>' : ''}<th class="c-tot">جمع</th><th class="c-x"></th></tr></thead>
      <tbody id="sale-items-wrap">${items.map((it,idx)=>productComboRowHtml(idx, it)).join('')}</tbody></table></div>
      <div class="ip-foot">
        <button type="button" class="inv-add" onclick="addSaleLine()">+ افزودن ردیف</button>
        <table class="ip-sums"><tr><td>مجموع</td><td class="num" id="sale-sum-gross">${fmtMoney(sum.gross)}</td></tr>
          <tr class="${adj.disc?'':'off'}"><td><span class="ip-adj"><span class="ip-adj-l">تخفیف</span>${saleSwitchHtml('disc', adj.disc)}${adj.disc ? docDiscPctHtml('sale-all-disc', sum.disc, sum.gross, '', 'saleDiscAll') : ''}</span></td><td class="num">${adj.disc
            ? docDiscAmtHtml('sale-all-disc', sum.disc, '', 'saleDiscAll') : '۰'}</td></tr>
          <tr class="${adj.tax?'':'off'}"><td><span class="ip-adj"><span class="ip-adj-l">مالیات</span>${saleSwitchHtml('tax', adj.tax)}${adj.tax
            ? `<input id="sale-all-tax" class="ip-adj-in ip-adj-pct num" data-no-value-restore inputmode="decimal" value="${faDigits(saleTaxPct())}" oninput="faDigitsInput(this);updateSaleTotal()"/>٪` : ''}</span></td><td class="num" id="sale-sum-tax">${fmtMoney(sum.tax)}</td></tr>
          <tr class="ip-grand"><td>مبلغ کل (تومان)</td><td class="num" id="sale-sum-payable">${fmtMoney(sum.payable)}</td></tr>
          <tr class="ip-words"><td colspan="2" id="sale-sum-words">${moneyWords(sum.payable)}</td></tr></table>
      </div></div>
    <div class="field ip-note"><label>توضیحات</label><textarea id="sale-note" rows="2">${String(head.note || '').replace(/</g,'&lt;')}</textarea></div>
    ${saleWarrantyCardHtml(items)}
    ${head.actions||''}`;
}
/* ===== انتخابگر استاندارد مشتری؛ جست‌وجوپذیر، فقط نام — هر جا فیلد مشتری لازم باشد از همین استفاده شود ===== */
/* بعد از انتخاب از فهرست اشخاص: CC_ON_PICK[prefix](id) */
const CC_ON_PICK = {};
/* مانده حساب شخص کنار نامش (هم در فهرست انتخاب، هم بعد از انتخاب): فقط انتخابگرهای سندهای مالی (دریافت، پرداخت، چک) */
const CC_BAL = new Set(['fin']);
function ccBalHtml(pid){
  if(typeof FIN==='undefined' || !FIN.loaded || typeof finPersonBalance!=='function') return '';
  const b = Math.round(finPersonBalance(pid)); if(!b) return '';
  return `<span class="cc-bal ${b>0 ? 'cc-bal-d' : 'cc-bal-c'}">مانده ${fmtMoney(Math.abs(b))} ${b>0 ? 'بدهکار' : 'بستانکار'}</span>`;
}
function customerComboListHtml(prefix, query){
  /* فقط ۶۰ نتیجهٔ اول ساخته می‌شود (قبلاً هر بار همهٔ ده‌ها هزار شخص ساخته می‌شد و فرم فاکتور کند بود) */
  const toks = srchTokens(query), out = [];
  for(const c of CUSTOMERS){ if(c.mergedInto) continue; if(!toks.length || srchMatchRow(c, ['name','company','phone'], toks)){ out.push(c); if(out.length >= 60) break; } }
  const more = toks.length ? '' : `<div style="padding:8px 12px;font-size:11.5px;color:var(--ink-faint)">برای پیدا کردن بقیه، نام یا موبایل را تایپ کنید</div>`;
  const filtered = out;
  return (filtered.length ? '' : `<div style="padding:8px 12px;font-size:12px;color:var(--ink-faint)">پیدا نشد</div>`) + filtered.map(c=>`<button type="button" onclick="selectCustomerForCombo('${prefix}',${c.id})" style="display:block;width:100%;text-align:right;padding:8px 12px;background:none;border:none;cursor:pointer;font-family:inherit;font-size:12px">${c.company ? `${c.company} <span class="fin-dim">(${c.name})</span>` : c.name}${c.phone ? ` <span class="cc-ph-r num">${faDigits(c.phone)}</span>` : ''}${CC_BAL.has(prefix) ? ccBalHtml(c.id) : ''}</button>`).join('') + (filtered.length ? more : '');
}
let CC_TIMER = 0;
/* با هر حرف فهرست ساخته نشود: ۱۲۰ میلی‌ثانیه بعد از آخرین حرف */
function filterCustomerCombo(prefix, query){
  { const ph = document.getElementById(`cc-${prefix}-ph`); if(ph) ph.textContent = ''; }
  clearTimeout(CC_TIMER); const panel0 = document.getElementById(`cc-${prefix}-combo`); if(panel0) panel0.style.display = 'block';
  CC_TIMER = setTimeout(()=>filterCustomerComboNow(prefix, query), 120);
}
function filterCustomerComboNow(prefix, query){
  const panel = document.getElementById(`cc-${prefix}-combo`);
  if(panel) panel.style.display='block';
  const list = document.getElementById(`cc-${prefix}-combo-list`);
  if(list) list.innerHTML = customerComboListHtml(prefix, query);
}
function selectCustomerForCombo(prefix, customerId){
  const c = custByIdS(customerId);
  const idEl = document.getElementById(`cc-${prefix}-id`);
  const searchEl = document.getElementById(`cc-${prefix}-search`);
  const panel = document.getElementById(`cc-${prefix}-combo`);
  if(idEl) idEl.value = customerId;
  if(searchEl){ searchEl.value = c ? personLabel(c) : ''; }
  const prof = document.getElementById(`cc-${prefix}-profile`); if(prof){ prof.style.display = c ? 'block' : 'none'; prof.innerHTML = c ? String(personLabel(c)).replace(/</g, '&lt;') + (CC_BAL.has(prefix) ? ccBalHtml(c.id) : '') : ''; }
  const ph = document.getElementById(`cc-${prefix}-ph`); if(ph) ph.textContent = c && c.phone ? faDigits(c.phone) : '';
  if(panel) panel.style.display = 'none';
  if(CC_ON_PICK[prefix]) CC_ON_PICK[prefix](customerId);
}
function customerComboHtml(prefix, selectedCustomerId){
  const c = selectedCustomerId ? custByIdS(selectedCustomerId) : null;
  const fieldStyle = "font-family:inherit;font-size:13.5px;padding:12px 14px;border:none;border-radius:12px;background:#F7F7F7;box-sizing:border-box";
  return `<div class="cc-wrap" style="position:relative" onclick="event.stopPropagation()">
    <input type="hidden" id="cc-${prefix}-id" value="${selectedCustomerId||''}"/>
    <input type="text" id="cc-${prefix}-search" data-no-value-restore placeholder="جست‌وجو یا انتخاب مشتری…" value="${c? String(personLabel(c)).replace(/"/g,'&quot;') : ''}"
      oninput="filterCustomerCombo('${prefix}', this.value)"
      autocomplete="off" style="width:100%;${fieldStyle};padding-left:14px"/>
    <span class="cc-ph num" id="cc-${prefix}-ph">${c && c.phone ? faDigits(c.phone) : ''}</span>
    <a class="cc-profile" id="cc-${prefix}-profile" title="باز کردن پروفایل" style="display:${c?'block':'none'}" onclick="event.stopPropagation();openCustomerProfile(+document.getElementById('cc-${prefix}-id').value)">${c ? String(personLabel(c)).replace(/</g,'&lt;') + (CC_BAL.has(prefix) ? ccBalHtml(c.id) : '') : ''}</a>
    <div id="cc-${prefix}-combo" style="display:none;position:absolute;top:100%;right:0;left:0;margin-top:2px;background:#fff;border:1px solid rgba(0,0,0,.16);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.14);z-index:50;max-height:220px;overflow-y:auto">
      <button type="button" onclick="openCustomerModal(${prefix==='sale'?'true':'false'})" style="display:block;width:100%;text-align:right;padding:8px 12px;background:#FBFBFB;border:none;border-bottom:1px solid var(--border);cursor:pointer;font-family:inherit;font-size:12px;font-weight:700">+ افزودن مشتری</button>
      <div id="cc-${prefix}-combo-list">${customerComboListHtml(prefix, '')}</div>
    </div>
  </div>`;
}
function saleModalHtml(){
  if(!state.saleModalOpen) return '';
  const editSaleObj = state.saleModalEditId ? saleById(state.saleModalEditId) : null;
  const preselected = state.saleModalCustomerId ? custById(state.saleModalCustomerId) : null;
  const today = getCurrentPersianYMD();
  const saleDate = editSaleObj ? {year:editSaleObj.year, month:editSaleObj.month, day:editSaleObj.day} : today;
  if(!state.saleAdj) state.saleAdj = { disc:false, tax:false, taxPct:null };
  const items = state.saleLineItems || padSaleLines([]);
  const cfg = saleAdjCfg(), spread = saleSpread(items), sum = saleSums(spread, cfg);
  const defaultOwnerId = state.saleModalOwnerOverride!==null && state.saleModalOwnerOverride!==undefined
    ? state.saleModalOwnerOverride
    : (editSaleObj ? (editSaleObj.ownerId||'') : (state.authUser? String(state.authUser.id) : ''));
  if(state.saleModalEditId && !editSaleObj){ state.saleModalOpen = false; return ''; }
  /* نوع سند: فاکتور، پیش‌فاکتور یا برگشت از فروش — فاکتور و پیش‌فاکتور یک فرم‌اند با دو دکمهٔ ذخیره */
  const dt = state.saleDocType || 'invoice', ref = state.saleRefId ? saleById(state.saleRefId) : null;
  const kindL = state.saleWarranty ? 'فاکتور گارانتی' : state.saleService ? 'فاکتور خدمات' : 'فاکتور فروش';
  const entity = editSaleObj ? (dt==='proforma' ? 'پیش‌فاکتور' : dt==='return' ? `برگشت از فروش ${faDigits(saleNo(editSaleObj))}` : `${kindL} ${faDigits(saleNo(editSaleObj))}`) : (dt==='return' ? 'برگشت از فروش' : dt==='proforma' ? 'پیش‌فاکتور' : kindL);
  /* پیش‌فاکتور تب خودش را دارد: فرم فاکتور فقط «ثبت» دارد؛ پیش‌فاکتورِ ذخیره‌شده «تبدیل به فاکتور» */
  const footExtra = editSaleObj && dt==='proforma' ? `<button type="button" class="btn secondary" onclick="saveSaleModal('invoice')">تبدیل به فاکتور</button>` : '';
  return stdFormHtml({ recordId: editSaleObj? editSaleObj.id : null, entity, isEdit:!!editSaleObj, footExtra, saveLabel: editSaleObj ? null : 'ثبت', name:editSaleObj? (editSaleObj.customerName||'') : '', formKey:'sale', width:1060, stayOpen:true, links: editSaleObj && editSaleObj.docType!=='proforma' ? docLinksHtml('sale', editSaleObj) : '',
    actions: editSaleObj && dt==='invoice' ? [ { ico:ICO.doc, label:'+ پیش‌فاکتور', js:`saleToProforma(${editSaleObj.id})`, ord:32 },
      seeAny('saleReturn') || perm('saleReturn.create') ? { ico:ICO.refresh||ICO.plus, label:'+ برگشت از فروش', js:`startSaleReturn(${editSaleObj.id})`, ord:34 } : null ] : [], tools: editSaleObj ? docToolsHtml('sale', editSaleObj) : '',
    onPrint: editSaleObj? `saleFormPrint('print')` : null, onPdf: editSaleObj? `saleFormPrint('pdf')` : null,
    onSave:`saveSaleModal()`, onClose:'closeSaleModal', onDelete:editSaleObj && !editSaleObj.lockedAt ? `deleteSale(${editSaleObj.id})` : null, body:`
      ${editSaleObj && editSaleObj.lockedAt ? `<div class="tf-note tf-keep" style="margin-bottom:10px">${docRoNote(editSaleObj)}</div>` : ''}

      ${ref ? `<div class="tf-note tf-keep" style="margin-bottom:10px">برگشت از <a class="cust-link" onclick="openSaleDetailModal(${ref.id})">فاکتور ${faDigits(saleNo(ref))}</a> — تعداد کالاهای برگشتی را وارد کنید؛ کالاها به انبار برمی‌گردند و مبلغ از حساب مشتری کم می‌شود.</div>` : ''}
      ${saleInvoiceTableHtml(items, {
        no: dt==='proforma' ? '' : `<label>شمارهٔ فاکتور</label>${perm('saleInvoice.number') && !(editSaleObj && editSaleObj.lockedAt) ? latinNumInputHtml('sale-no', editSaleObj ? (editSaleObj.invoiceNo||'') : '', 'text', faDigits(nextSaleNo())) : `<div class="tf-static num">${editSaleObj ? faDigits(saleNo(editSaleObj)) : faDigits(nextSaleNo())}</div>`}`,
        date: `<label>تاریخ</label>${calendarPopupHtml('sale', saleDate.year, saleDate.month, saleDate.day)}`,
        customer: `<label>مشتری</label>${preselected && (state.saleModalViewOnly || (editSaleObj && editSaleObj.lockedAt)) ? `<div class="tf-static" style="font-weight:700"><a class="cust-link" title="پروفایل مشتری" onclick="event.stopPropagation();openCustomerProfile(${preselected.id})">${preselected.name}</a>${preselected.phone?' — '+faDigits(preselected.phone):''}</div>` : customerComboHtml('sale', state.saleModalCustomerOverride || state.saleModalCustomerId || '')}`,
        /* نوع فاکتور: از «فروش» پیش‌فرض فاکتور فروش، از «خدمات» فاکتور خدمات؛ کاربر می‌تواند عوضش کند */
        kind: dt==='invoice' && !(editSaleObj && editSaleObj.lockedAt) ? `<label>مرجع</label><div class="seg2 seg-min sale-kind doc-kind">${Object.entries(SALE_REF_LABEL).map(([k, l])=>`<button type="button" class="${(state.saleRef||'sales')===k ? 'on' : ''}" onclick="setSaleRef('${k}')">${l}</button>`).join('')}</div>` : '',
        legal: !(editSaleObj && editSaleObj.lockedAt) ? `<label>نوع فاکتور</label><div class="seg2 seg-min doc-kind"><button type="button" class="${!(state.saleAdj||{}).tax?'on':''}" title="بدون ارزش افزوده" onclick="saleSetLegal(false)">حقیقی</button><button type="button" class="${(state.saleAdj||{}).tax?'on':''}" title="مالیات ۱۰٪ خودکار روشن می‌شود" onclick="saleSetLegal(true)">حقوقی</button></div>` : '',
        voucher: dt!=='proforma' && !(editSaleObj && editSaleObj.lockedAt) ? `<label>سند انبار</label><div class="sale-vch">${invTogHtml(state.saleStockMove===true, 'toggleSaleStock()', 'فعال/غیرفعال کردن صدور سند انبار خودکار')}</div>` : '',
        owner: `<label>کارشناس</label><select id="sale-owner"><option value="">—</option>${APP_USERS.map(u=>`<option value="${u.id}" ${String(defaultOwnerId)===String(u.id)?'selected':''}>${u.fullName}</option>`).join('')}</select>`,
        note: state.saleModalNoteOverride!==null && state.saleModalNoteOverride!==undefined ? state.saleModalNoteOverride : (editSaleObj ? editSaleObj.note||'' : ''),
        actions: saleActionsHtml(editSaleObj, dt, items),
      })}
      ${docMetaFieldsHtml('sale', editSaleObj, '', false)}
      <div data-print="محصولات" style="display:none">${spread.filter(it=>it.productId||it.productName).map((it,n)=>{ const p = PRODUCTS.find(x=>String(x.id)===String(it.productId)); const c = saleLineCalc(it, cfg); return `${faDigits(n+1)}. ${(p&&p.name)||it.productName||'—'}${it.serial? ' — '+it.serial : ''} — ${fmtNum(it.qty||1)} × ${fmtMoney(it.price||0)}${c.disc? ' — تخفیف '+fmtMoney(c.disc) : ''}${c.tax? ' — مالیات '+fmtMoney(c.tax) : ''} = ${fmtMoney(c.total)}`; }).join('<br>')}<br>مجموع: ${fmtMoney(sum.gross)}${cfg.discOn? '<br>تخفیف: '+fmtMoney(sum.disc) : ''}${cfg.taxOn? '<br>مالیات: '+fmtMoney(sum.tax) : ''}<br><b>مبلغ نهایی: ${fmtMoney(sum.payable)}</b>${(state.saleModalNoteOverride||(editSaleObj&&editSaleObj.note))? '<br>توضیحات: '+String(state.saleModalNoteOverride||editSaleObj.note).replace(/</g,'&lt;') : ''}</div>` });
}
/* مرجع فاکتور: واحد فروش (کالا)، واحد خدمات یا واحد آموزش؛ فروش = فاکتور کالا، خدمات و آموزش = فاکتور خدماتی (بدون مجوز «کالا») */
function setSaleRef(r){ if(!SALE_REF_LABEL[r] || (state.saleRef||'sales')===r) return; state.saleRef = r; state.saleService = r!=='sales'; if(r==='sales') state.saleWarranty = false; if(SF_DIRTY) SF_DIRTY.closeSaleModal = true; render(); }
function setSaleKind(v){ const w = v==='warranty', svc = w || !!v; if(!!state.saleService===svc && !!state.saleWarranty===w) return; state.saleService = svc; state.saleWarranty = w; if(SF_DIRTY) SF_DIRTY.closeSaleModal = true; render(); }
async function saveSaleModal(asType){
  { const cur = state.saleModalEditId ? saleById(state.saleModalEditId) : null;
    if(cur && cur.lockedAt){ showToast('این فاکتور تأیید و قفل شده است؛ تغییرات ذخیره نمی‌شود'); SF_DIRTY.closeSaleModal = false; return true; }
    /* فاکتور نرم‌افزار قبلی: مبلغ و اقلامش همان سند حسابداری قبلی است؛ فروشنده، توضیحات و دلایل ذخیره می‌شود */
    if(false){
      try{ await api('sale_meta_save', {method:'POST', body:{ id:cur.id, ownerId:(document.getElementById('sale-owner')||{}).value||'', note:(document.getElementById('sale-note')||{}).value||'',
        productReason:(document.getElementById('sale-product-reason')||{}).value||'', whyUsReason:(document.getElementById('sale-why-us')||{}).value||'' }}); showToast('ثبت شد (اقلام و مبلغ فاکتور نرم‌افزار قبلی تغییر نمی‌کند)'); }
      catch(e){ alert(e.message||'خطا'); return; }
      SF_DIRTY.closeSaleModal = false; await loadSales(); return true; } }
  const docType = asType || state.saleDocType || 'invoice';
  const day = document.getElementById('cal-date-day-sale').value;
  if(!day){ alert('تاریخ فروش را انتخاب کنید.'); return; }
  const customerId = ((document.getElementById('cc-sale-id')||{}).value) || state.saleModalCustomerId;   /* مشتری هنگام ویرایش قابل تغییر است */
  if(!customerId){ alert('مشتری را انتخاب کنید.'); return; }
  const adj = saleReadAdj();
  const items = [];
  for(const row of saleRowEls()){
    const it = readSaleLine(+row.getAttribute('data-idx'));
    const product = PRODUCTS.find(p=>String(p.id)===String(it.productId));
    if(!(it.price>0)){ if(it.productId || it.serial.trim()){ alert(`ردیف ${faDigits(+row.getAttribute('data-idx')+1)}: مبلغ واحد را وارد کنید.`); return; } continue; }
    if(it.productId && isSerialProduct(it.productId) && docType!=='proforma' && serialSplit(it.serial).length!==Math.round(it.qty)){ alert(`ردیف ${faDigits(+row.getAttribute('data-idx')+1)}: کالای سریال‌دار است؛ برای ${faDigits(Math.round(it.qty))} عدد، همان تعداد سریال وارد کنید.`); return; }
    items.push({ productId: it.productId||null, productName: product? product.name : (it.productName.trim()||'محصول'), serial:it.serial.trim(), warrantyId: it.warrantyId ? +it.warrantyId : null, warrantyCover: saleCovCol() && !!it.warrantyCover, price:it.price, qty:it.qty, discount: it.discount||0, warehouseId: saleWhCol() && it.whId && product && product.isStock!==false ? it.whId : '' });
  }
  /* فاکتور فروش: کالای بدون سریالِ تکراری تجمیع می‌شود (همان کالا، قیمت، تخفیف، گارانتی و انبار)؛ کالای سریال‌دار هر ردیفش جدا می‌ماند */
  { const by = new Map(), merged = []; let n = 0;
    items.forEach(it=>{ if(!it.productId || isSerialProduct(it.productId)){ merged.push(it); return; }
      const k = [it.productId, it.price, it.discount, it.warrantyId||'', it.warrantyCover ? 1 : 0, it.warehouseId||''].join('|'), hit = by.get(k);
      if(hit){ hit.qty += it.qty; hit.serial = [hit.serial, it.serial].filter(Boolean).join('\n'); n++; } else { by.set(k, it); merged.push(it); } });
    if(n){ items.length = 0; items.push(...merged); showToast(`${fmtNum(n)} ردیف تکراری تجمیع شد`); } }
  if(!items.length){ alert('حداقل یک ردیف با مبلغ واحد معتبر وارد کنید.'); return; }
  /* فروش بیش از موجودی فقط هشدار می‌دهد */
  const wh = (document.getElementById('sale-wh')||{}).value || '';
  const short = [], need = {};
  /* فروش بیش از موجودی فقط هشدار می‌دهد؛ پیش‌فاکتور و برگشت اثر کاهشی بر انبار ندارند */
  const stockMove = state.saleStockMove===true;
  /* کمبود موجودی به تفکیک کالا و انبار همان ردیف */
  if(docType==='invoice' && stockMove) items.forEach(it=>{ const pr = invProduct(it.productId); if(pr && pr.isStock!==false){ const k = pr.id + '|' + (it.warehouseId || wh || ''); need[k] = (need[k]||0) + (+it.qty||0); } });
  Object.entries(need).forEach(([k, q])=>{
    const [pid, w] = k.split('|'); let have = invAvailable(pid, w); if(have===null) return;
    const old = state.saleModalEditId ? saleById(state.saleModalEditId) : null;
    if(old && old.docType==='invoice') have += saleItemsFor(state.saleModalEditId).filter(i=>+i.productId===+pid && (!w || whOf(i.whId || old.warehouseId)===whOf(w))).reduce((s,i)=>s+(+i.qty||0), 0);
    if(q>have) short.push(`${invProduct(pid).name}${whMany() && w ? ' ('+whName(w)+')' : ''}: موجودی ${invQtyFmt(have)}، فروش ${invQtyFmt(q)}`);
  });
  /* موجودی منفی: فاکتور صادر نمی‌شود؛ فقط پیش‌فاکتور */
  const negOk = (FIN.loaded && FIN.settings) ? FIN.settings.allowNegStock==='1' : !!INV.allowNeg;
  if(short.length && !negOk){ alert(`موجودی کافی نیست${whMany() && wh ? ' در '+whName(wh) : ''}:\n${short.join('\n')}\n\nبرای کالای بدون موجودی فقط پیش‌فاکتور صادر می‌شود؛ اول خرید یا سند انبار را ثبت کنید یا «پیش‌فاکتور» را بزنید.`); return; }
  try{
    const body = {
      customerId, invoiceNo: document.getElementById('sale-no') ? readLatinNum('sale-no') : '',
      ownerId: document.getElementById('sale-owner').value,
      year: document.getElementById('cal-date-year-sale').value,
      month: document.getElementById('cal-date-month-sale').value,
      day,
      productReason: document.getElementById('sale-product-reason').value,
      whyUsReason: document.getElementById('sale-why-us').value,
      note: (document.getElementById('sale-note')||{}).value || '',
      discountMode: adj.disc ? 'amount' : '',
      taxMode: adj.tax ? 'amount' : '',
      items: saleSpread(items),
      docType, refId: state.saleRefId || null, stockMove, isService: !!state.saleService, refUnit: state.saleRef || (state.saleService ? 'service' : 'sales'), warranty: !!state.saleWarranty,
    };
    if(wh) body.warehouseId = wh;
    if(state.saleModalEditId) body.id = state.saleModalEditId;
    const res = await saveSaleApi(body);
    whRemember(wh);
    if(SER.loaded) loadSerials();
    const isEdit = !!state.saleModalEditId, conv = isEdit && state.saleDocType==='proforma' && docType==='invoice';
    state.saleDocType = docType;
    showToast(conv ? 'پیش‌فاکتور به فاکتور تبدیل شد' : docType==='proforma' ? 'پیش‌فاکتور ثبت شد' : docType==='return' ? 'برگشت از فروش ثبت شد' : isEdit? 'فروش به‌روزرسانی شد' : 'فروش ثبت شد');
    await Promise.all([loadCustomers(), loadSales(), INV.loaded ? null : loadStockLevels()]);
    INV_MEMO = null;
    state.saleModalEditId = isEdit ? state.saleModalEditId : res.id;
    if(!isEdit && typeof svcAfterSale==='function') await svcAfterSale(res.id);
    render();
    return true;
  }catch(e){ alert(e.message || 'خطا در ثبت فروش'); }
}

/* ---- Tab: تبلیغات ---- */
function campaignName(id){
  if(!id) return '';
  const proc = campaignProcess();
  const log = ACTIVITY_LOGS.find(l=>String(l.id)===String(id) && (!proc || l.activityId===proc.id));
  if(!log) return '';
  let data = {}; try{ data = runNormalizeSteps(JSON.parse(log.result||'{}')); }catch(e){}
  return runLogTitle(log);
}
/* لیست همهٔ اجراهای فرایند کمپین — خودِ کمپین‌ها، بعد از ادغام؛ هر آیتم {log, data, id, name} */
function campaignRunsList(){
  const proc = campaignProcess();
  if(!proc) return [];
  return ACTIVITY_LOGS.filter(l=>l.activityId===proc.id && l.result).map(l=>{
    let data={}; try{ data=runNormalizeSteps(JSON.parse(l.result)); }catch(e){ data=null; }
    return data && !Array.isArray(data) && data.status ? { log:l, data, id:l.id, name: data.title || campaignName(l.id) } : null;
  }).filter(Boolean);
}
function resetAdFormDateState(){
  state.adFormRangeMode = null; state.adFormRangePickStart = null; state.adFormDateMenuOpen = false;
  state.adFormDateFrom = null; state.adFormDateTo = null;
}
function openMktAdModal(){
  state.mktAdModal = 'new';
  resetAdFormDateState();
  render();
}
function editMktAd(id){
  state.mktAdModal = id;
  resetAdFormDateState();
  const a = MKT_ADS.find(x=>x.id===id);
  if(a){
    if(a.year) state.adFormDateFrom = {year:a.year, month:a.month, day:a.day};
    if(a.yearTo) state.adFormDateTo = {year:a.yearTo, month:a.monthTo, day:a.dayTo};
    if(state.adFormDateFrom || state.adFormDateTo) state.adFormRangeMode = 'custom';
  }
  render();
}
function closeMktAdModal(){ state.mktAdModal = null; render(); }
function mktAdModalHtml(){
  if(!state.mktAdModal) return '';
  const isEdit = state.mktAdModal!=='new';
  const a = isEdit ? MKT_ADS.find(x=>x.id===state.mktAdModal) : null;
  const today = getCurrentPersianYMD();
  const fromY = a&&a.year? a.year : today.year, fromM = a&&a.month? a.month : today.month, fromD = a&&a.day? a.day : today.day;
  const toY = a&&a.yearTo? a.yearTo : '', toM = a&&a.monthTo? a.monthTo : '', toD = a&&a.dayTo? a.dayTo : '';
  if(isEdit && !a){ state.mktAdModal = null; return ''; }
  return stdFormHtml({ recordId: a? a.id : null, entity:'تبلیغ', isEdit:isEdit, name:a? (a.title||'') : '', formKey:'ad', onSave:`saveMktAdModal()`, onClose:'closeMktAdModal', onDelete:a? `deleteMktAd(${a.id})` : null, tools:`${isEdit?'':`<input type="file" id="ma-upload-input2" accept=".xlsx,.xls" style="display:none" onchange="handleMktAdsUpload(this)"/><button type="button" class="icon-only-btn" title="دانلود تمپلیت خام اکسل" onclick="downloadMktAdsTemplate()">${ICO.download}</button><button type="button" class="icon-only-btn" title="آپلود از اکسل" onclick="document.getElementById('ma-upload-input2').click()">${ICO.upload}</button>`}`, after:`${adTypeManagerModalHtml()}`, body:`
      <div class="field"><label>تاریخ تبلیغ</label>${dateFilterDropdownHtml('adForm')}</div>
      <div class="field"><label>عنوان تبلیغ</label><input id="ma-title" value="${a?a.title:nextSeqTitle('تبلیغات', MKT_ADS.map(x=>x.title))}" placeholder="مثلاً: کمپین نوروزی"/></div>
      <div class="field"><label>کانال بازاریابی</label><select id="ma-channel">
        <option value="">— انتخاب کانال بازاریابی —</option>
        ${MKT_CHANNELS.map(ch=>`<option value="${ch.id}" ${a&&a.channelId===String(ch.id)?'selected':''}>${ch.name}</option>`).join('')}
      </select></div>
      <div class="field"><label>روش تبلیغ</label><select id="ma-type" onchange="onAdTypeSelectChange(this.value)">
        <option value="">— انتخاب روش تبلیغ —</option>
        <option value="__manage__">+ مدیریت روش‌های تبلیغات</option>
        ${mkAdTypeOptionsHtml(a ? a.type : '')}
      </select></div>
      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>ورودی</label><input id="ma-input" type="text" inputmode="numeric" value="${a&&a.input?fmtNum(a.input):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
          <div style="flex:1"><label>نوع ورودی</label><input id="ma-input-type" value="${a?a.inputType||'':''}" placeholder="مثلاً: نمایش، بازدید"/></div>
        </div>
      </div>
      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>خروجی</label><input id="ma-output" type="text" inputmode="numeric" value="${a&&a.output?fmtNum(a.output):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
          <div style="flex:1"><label>نوع خروجی</label><input id="ma-output-type" value="${a?a.outputType||'':''}" placeholder="مثلاً: فالوور، کلیک، مراجعه"/></div>
        </div>
      </div>
      <div class="field"><label>هزینه</label><input id="ma-cost" type="text" inputmode="numeric" value="${a&&a.cost?moneyIn(a.cost):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      <div class="field"><label>توضیحات</label><textarea id="ma-note">${a?a.note:''}</textarea></div>` });
}
function onAdTypeSelectChange(value){
  if(value==='__manage__'){ openAdTypeManager(); }
}
function openAdTypeManager(){ state.adTypeManagerOpen = true; render(); }
function closeAdTypeManager(){
  state.adTypeManagerOpen = false;
  render();
  const sel = document.getElementById('ma-type');
  if(sel && state.mktAdModal){ const a = MKT_ADS.find(x=>x.id===state.mktAdModal); sel.value = a? a.type : ''; }
}
async function deleteAdType(id){
  const t = AD_TYPES_LIST.find(x=>x.id===id); if(!t) return;
  if(!await dkConfirm(`روش تبلیغ «${t.name}» حذف شود؟`)) return;
  try{
    await deleteAdTypeApi(id);
    state.simpleForm = null;
    await Promise.all([loadAdTypes(), loadMktAds()]);
    render();
  }catch(e){ alert(e.message||'خطا'); }
}
async function saveMktAdModal(){
  const from = state.adFormDateFrom, to = state.adFormDateTo;
  if(!from){ alert('تاریخ تبلیغ را انتخاب کنید.'); return; }
  const typeVal = document.getElementById('ma-type').value;
  const body = {
    year: from.year,
    month: from.month,
    day: parseFa(from.day),
    yearTo: to ? to.year : '',
    monthTo: to ? to.month : '',
    dayTo: to ? parseFa(to.day) : '',
    title: document.getElementById('ma-title').value,
    channelId: document.getElementById('ma-channel').value,
    campaignId: '',
    type: typeVal==='__manage__' ? '' : typeVal,
    input: document.getElementById('ma-input').value ? parseFa(document.getElementById('ma-input').value) : '',
    inputType: document.getElementById('ma-input-type').value,
    cost: moneyOut(document.getElementById('ma-cost').value),
    output: parseFa(document.getElementById('ma-output').value),
    outputType: document.getElementById('ma-output-type').value,
    note: document.getElementById('ma-note').value,
  };
  const isEdit = state.mktAdModal!=='new';
  if(isEdit) body.id = state.mktAdModal;
  try{
    await saveMktAdApi(body);
    showToast(isEdit? 'تبلیغ به‌روزرسانی شد' : 'تبلیغ ثبت شد');
    state.mktAdModal = null;
    await loadMktAds();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تبلیغ'); }
}
async function deleteMktAd(id){
  if(!await dkConfirm('این تبلیغ حذف شود؟')) return;
  try{ await deleteMktAdApi(id); await loadMktAds(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}

/* ---- Excel: کانال‌های بازاریابی ---- */
const CHANNEL_STATS_HEADER = ['ماه','تعداد بازدیدکننده','تعداد لید'];
function downloadChannelsSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  if(!MKT_CHANNELS.length){ showToast('هنوز کانال بازاریابی‌ای تعریف نشده'); return; }
  const year = state.mktEntryYear;
  const wb = XLSX.utils.book_new();
  MKT_CHANNELS.forEach(ch=>{
    const rows = MONTHS.map(m=>{ const s=channelStatFor(ch.id,year,m); return [m, s.visitors, s.leads]; });
    const ws = XLSX.utils.aoa_to_sheet([CHANNEL_STATS_HEADER, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, ch.name.slice(0,31));
  });
  XLSX.writeFile(wb, `dentik-کانال‌های‌بازاریابی-${year}.xlsx`);
}
function handleChannelsUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const year = state.mktEntryYear;
      const toSave = [];
      MKT_CHANNELS.forEach(ch=>{
        const sheetName = wb.SheetNames.find(n=> n===ch.name.slice(0,31));
        if(!sheetName) return;
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(ws, {header:1});
        const header = (rows[0]||[]).map(h=>String(h).trim());
        if(!CHANNEL_STATS_HEADER.every((h,i)=>header[i]===h) || rows.length<2) return;
        rows.slice(1).forEach(r=>{
          const monthName = String(r[0]||'').trim();
          if(MONTHS.includes(monthName)) toSave.push({channelId:ch.id, year, month:monthName, visitors:Number(r[1])||0, leads:Number(r[2])||0});
        });
      });
      if(!toSave.length){ alert('فرمت فایل با قالب کانال‌های بازاریابی مطابقت ندارد (نام شیت باید دقیقاً اسم کانال باشد).'); input.value=''; return; }
      for(const row of toSave){ await saveChannelStatApi(row); }
      input.value='';
      await loadChannelStats();
      showToast('اطلاعات از اکسل به‌روزرسانی شد');
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ---- Excel: مشتریان ---- */
const CUSTOMERS_HEADER = ['نام و نام‌خانوادگی','شماره تماس','شهر','آدرس','سال تولد','ماه تولد','روز تولد','سال آشنایی','ماه آشنایی','روز آشنایی','شیوه آشنایی','شغل','کد ملی','خصوصیات فردی'];
function downloadCustomersSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const list = DT_FILTERED_LISTS['persons_'+(state.personsType||'customer')] || CUSTOMERS;
  const rows = list.map(c=>[c.name, c.phone||'', c.city||'', c.address||'', c.birthYear||'', c.birthMonth||'', c.birthDay||'', c.acqYear, c.acqMonth, c.acqDay, mktChannelName(c.channelId), c.occupation||'', c.nationalId||'', c.note||'']);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([CUSTOMERS_HEADER, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'اشخاص');
  XLSX.writeFile(wb, `dentik-اشخاص.xlsx`);
}
/* اکسل اشخاصِ ناقص برای تکمیل توسط تیم فروش: هر ردیف یک شخص، با ستونِ «موارد ناقص»؛ همان ستون‌های فرم شخص تا بعد از تکمیل با «آپلود از اکسل» برگردد.
   ناقص = موبایل معتبر، شهر، شیوهٔ آشنایی، مسئول پیگیری (برای لید و مشتری) یا آدرس و کد ملی (فقط مشتری) خالی باشد. شخصِ ادغام‌شده و کارمند نمی‌آید. */
function personMissing(c){
  const t = personTypeOf(c), m = [];
  if(t==='employee') return m;
  if(!/^09\d{9}$/.test(toLatinDigits(String(c.phone||'')).replace(/\D/g, '').replace(/^98/, '0').replace(/^0098/, '0').replace(/^9(\d{9})$/, '09$1'))) m.push('موبایل');
  if(!String(c.city||'').trim()) m.push('شهر');
  if(t!=='supplier' && !c.channelId) m.push('شیوهٔ آشنایی');
  if(t!=='supplier' && !c.ownerId) m.push('مسئول پیگیری');
  if(t==='customer'){ if(!String(c.address||'').trim()) m.push('آدرس'); if(!String(c.nationalId||'').trim()) m.push('کد ملی'); }
  if(String(c.name||'').trim().split(/\s+/).length < 2 && t!=='supplier') m.push('نام کامل');
  return m;
}
function downloadIncompletePersons(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const type = state.personsType || 'customer', all = state.personsTypeAll;
  const rows = CUSTOMERS.filter(c=>!c.mergedInto && inScope(c) && (all || personHasRole(c, type))).map(c=>[c, personMissing(c)]).filter(([, m])=>m.length)
    .map(([c, m])=>[c.id, m.join('، '), (PERSON_TYPES.find(x=>x[0]===personTypeOf(c))||[])[1]||'', c.name, c.phone||'', c.city||'', c.address||'', mktChannelName(c.channelId), (userById(c.ownerId)||{}).fullName||'', c.occupation||'', c.nationalId||'', c.note||'']);
  if(!rows.length){ showToast('شخصِ ناقصی پیدا نشد'); return; }
  const wb = XLSX.utils.book_new(), ws = XLSX.utils.aoa_to_sheet([['شناسه', 'موارد ناقص', 'نوع', 'نام و نام‌خانوادگی', 'موبایل', 'شهر', 'آدرس', 'شیوهٔ آشنایی', 'مسئول پیگیری', 'شغل', 'کد ملی', 'توضیحات'], ...rows]);
  ws['!cols'] = [8, 24, 10, 24, 14, 12, 34, 16, 16, 14, 14, 30].map(w=>({ wch:w })); ws['!views'] = [{ rightToLeft:true }];
  XLSX.utils.book_append_sheet(wb, ws, 'اشخاص ناقص');
  XLSX.writeFile(wb, `dentik-اشخاص-ناقص-${type}.xlsx`);
  showToast(`${fmtNum(rows.length)} شخص ناقص در فایل است`);
}
function downloadCustomersTemplate(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([CUSTOMERS_HEADER]);
  XLSX.utils.book_append_sheet(wb, ws, 'اشخاص');
  XLSX.writeFile(wb, `dentik-قالب-اشخاص.xlsx`);
}
function handleCustomersUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1});
      const header = (rows[0]||[]).map(h=>String(h).trim());
      if(!CUSTOMERS_HEADER.every((h,i)=>header[i]===h) || rows.length<2){ alert('فرمت فایل با قالب اشخاص مطابقت ندارد.'); input.value=''; return; }
      let saved=0, skipped=0;
      for(const r of rows.slice(1)){
        if(r.every(cell=>String(cell||'').trim()==='')) continue;
        const name = String(r[0]||'').trim();
        const acqYear = String(r[7]||'').trim(), acqMonth = String(r[8]||'').trim(), acqDay = String(r[9]||'').trim();
        const channelName = String(r[10]||'').trim();
        const channel = MKT_CHANNELS.find(c=>c.name===channelName);
        try{
          await saveCustomerApi({
            name, phone:String(r[1]||''), city:String(r[2]||''), address:String(r[3]||''),
            birthYear:String(r[4]||''), birthMonth:String(r[5]||''), birthDay:String(r[6]||''),
            acqYear, acqMonth, acqDay,
            channelId: channel? channel.id : '',
            occupation: String(r[11]||''), nationalId: String(r[12]||''),
            note: String(r[13]||''),
          });
          saved++;
        }catch(err){ skipped++; }
      }
      input.value='';
      await loadCustomers();
      showToast(fmtNum(saved) + ' شخص ثبت شد' + (skipped? (' ('+fmtNum(skipped)+' ردیف رد شد)') : ''));
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ---- Excel: تبلیغات ---- */
const MKT_ADS_HEADER = ['سال','ماه','روز','سال پایان','ماه پایان','روز پایان','عنوان','کانال بازاریابی','کمپین','نوع تبلیغات','ورودی','نوع ورودی','خروجی','نوع خروجی','هزینه','توضیحات'];
function downloadMktAdsSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const list = DT_FILTERED_LISTS['ads'] || MKT_ADS;
  const rows = list.map(a=>[a.year, a.month, a.day, a.yearTo||'', a.monthTo||'', a.dayTo||'', a.title||'', mktChannelName(a.channelId), campaignName(a.campaignId)||'', a.type||'', a.input||'', a.inputType||'', a.output, a.outputType||'', a.cost, a.note||'']);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([MKT_ADS_HEADER, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'تبلیغات');
  XLSX.writeFile(wb, `dentik-تبلیغات.xlsx`);
}
function downloadMktAdsTemplate(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([MKT_ADS_HEADER]);
  XLSX.utils.book_append_sheet(wb, ws, 'تبلیغات');
  XLSX.writeFile(wb, `dentik-قالب-تبلیغات.xlsx`);
}
function handleMktAdsUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1});
      const header = (rows[0]||[]).map(h=>String(h).trim());
      if(!MKT_ADS_HEADER.every((h,i)=>header[i]===h) || rows.length<2){ alert('فرمت فایل با قالب تبلیغات مطابقت ندارد.'); input.value=''; return; }
      let saved=0, skipped=0;
      const titles = MKT_ADS.map(x=>x.title); /* عنوان خالی = «تبلیغات N» مثل فرم تبلیغ */
      for(const r of rows.slice(1)){
        if(r.every(cell=>String(cell||'').trim()==='')) continue;
        const yr = String(r[0]||'').trim(), month=String(r[1]||'').trim(), day=String(r[2]||'').trim();
        const channelName = String(r[7]||'').trim();
        const channel = MKT_CHANNELS.find(c=>c.name===channelName);
        const campaignNm = String(r[8]||'').trim();
        const campaign = campaignNm ? campaignRunsList().find(x=>x.name===campaignNm) : null;
        try{
          await saveMktAdApi({
            year:yr, month, day,
            yearTo:String(r[3]||''), monthTo:String(r[4]||''), dayTo:String(r[5]||''),
            title: (()=>{ const t = String(r[6]||'').trim() || nextSeqTitle('تبلیغات', titles); titles.push(t); return t; })(), channelId: channel? channel.id : '', campaignId: campaign?campaign.id:'',
            type:String(r[9]||''), input:parseFa(r[10])||'', inputType:String(r[11]||''),
            output:parseFa(r[12])||0, outputType:String(r[13]||''), cost:parseFa(r[14])||0, note:String(r[15]||''),
          });
          saved++;
        }catch(err){ skipped++; }
      }
      input.value='';
      await loadMktAds();
      showToast(fmtNum(saved) + ' تبلیغ ثبت شد' + (skipped? (' ('+fmtNum(skipped)+' ردیف رد شد)') : ''));
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ======================= PAGE: MARKETING REPORTS (گزارش بازاریابی و فروش) ======================= */
/* گزارش جامع (فروش) و کانال‌ها (مارکتینگ): جدول ماهانهٔ سال، بدون تب و کارت داخلی */
function pageCustomerReports(kind){
  if(kind) state.customerReportsTab = kind;
  const year = state.customerReportYear;
  const dateControls = pgSelectHtml('cuRepYear', YEARS.slice(-5).reverse().map(y=>[y,y]), year, "state.customerReportYear='%V%';render()");
  let body = '';
  if(state.customerReportsTab==='comprehensive'){
    let totalLeads=0, totalWon=0, totalRevenue=0, totalPurchases=0, totalAdCost=0;
    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const rows = MONTHS.map(m=>{
      const leadCount = acqChannels.reduce((sum,ch)=> sum + channelStatFor(ch.id, year, m).leads, 0);
      const won = CUSTOMERS.filter(c=>c.channelId && custNewIn(c, year, m));
      const convRate = rate(won.length, leadCount);
      const purchasesThisMonth = PURCHASES.filter(p=>p.year===year && p.month===m);
      const revenue = purchasesThisMonth.reduce((s,p)=>s+p.amount,0);
      const avg = purchasesThisMonth.length? Math.round(revenue/purchasesThisMonth.length) : 0;
      const adCost = mkAdsSum(()=>true, year, m);
      const cpl = leadCount>0? Math.round(adCost/leadCount) : 0;
      const cpc = won.length>0? Math.round(adCost/won.length) : 0;
      totalLeads+=leadCount; totalWon+=won.length; totalRevenue+=revenue; totalPurchases+=purchasesThisMonth.length; totalAdCost+=adCost;
      return `<tr>
        <td style="font-weight:700">${m}</td>
        <td class="num">${fmtNum(leadCount)}</td>
        <td class="num">${fmtPct(convRate)}</td>
        <td class="num">${fmtNum(won.length)}</td>
        <td class="num">${purchasesThisMonth.length? fmtNum(avg):'—'}</td>
        <td class="num">${fmtMoney(revenue)}</td>
        <td class="num">${fmtMoney(adCost)}</td>
        <td class="num">${leadCount>0?fmtNum(cpl):'—'}</td>
        <td class="num">${won.length>0?fmtNum(cpc):'—'}</td>
      </tr>`;
    }).join('');
    const totalRow = `<tr style="font-weight:800">
      <td>جمع کل</td>
      <td class="num">${fmtNum(totalLeads)}</td>
      <td class="num">${fmtPct(rate(totalWon,totalLeads))}</td>
      <td class="num">${fmtNum(totalWon)}</td>
      <td class="num">${totalPurchases? fmtMoney(Math.round(totalRevenue/totalPurchases)):'—'}</td>
      <td class="num">${fmtMoney(totalRevenue)}</td>
      <td class="num">${fmtMoney(totalAdCost)}</td>
      <td class="num">${totalLeads>0?fmtMoney(Math.round(totalAdCost/totalLeads)):'—'}</td>
      <td class="num">${totalWon>0?fmtMoney(Math.round(totalAdCost/totalWon)):'—'}</td>
    </tr>`;
    body = `
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>تعداد لید</th><th>نرخ تبدیل</th><th>تعداد مشتری</th><th>میانگین سبد فروش</th><th>مبلغ فروش</th><th>هزینه تبلیغات</th><th>هزینه جذب لید</th><th>هزینه جذب مشتری</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot>${totalRow}</tfoot>
        </table>
      </div>
      <div class="tf-note">لید از آمار کانال‌های جذب؛ مشتری = مشتریانی که در همان ماه آشنا شده و خرید کرده‌اند؛ هزینهٔ جذب = هزینهٔ تبلیغات ÷ لید یا مشتری.</div>`;
  }

  else if(state.customerReportsTab==='channels'){
    const chYearTotals = {};
    MKT_CHANNELS.forEach(ch=> chYearTotals[ch.id] = {visitors:0, leads:0, customers:0, revenue:0, adCost:0});

    const bodyRows = MONTHS.map(m=>{
      return MKT_CHANNELS.map((ch,idx)=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && custNewIn(c, year, m));
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = mkAdsSum(a=>a.channelId===String(ch.id), year, m);
        const convRate = rate(won.length, s.visitors);
        const roi = revenue>0 ? Math.round((adCost/revenue)*1000)/10 : null;
        chYearTotals[ch.id].visitors += s.visitors; chYearTotals[ch.id].leads += s.leads;
        chYearTotals[ch.id].customers += won.length; chYearTotals[ch.id].revenue += revenue; chYearTotals[ch.id].adCost += adCost;
        const bTop = idx===0 ? 'border-top:1px solid #ddd;' : '';
        const bBottom = idx===MKT_CHANNELS.length-1 ? 'border-bottom:1px solid #ddd;' : '';
        const bs = bTop+bBottom;
        return `<tr>
          ${idx===0 ? `<td style="font-weight:700;${bs}" rowspan="${MKT_CHANNELS.length}">${m}</td>` : ''}
          <td style="font-weight:700;${bs}">${ch.name}</td>
          <td class="num" style="${bs}">${fmtNum(s.visitors)}</td>
          <td class="num" style="${bs}">${fmtNum(s.leads)}</td>
          <td class="num" style="${bs}">${fmtNum(won.length)}</td>
          <td class="num" style="${bs}">${fmtMoney(revenue)}</td>
          <td class="num" style="${bs}">${fmtPct(convRate)}</td>
          <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
        </tr>`;
      }).join('');
    }).join('');

    const totalRows = MKT_CHANNELS.map((ch,idx)=>{
      const t = chYearTotals[ch.id];
      const convRate = rate(t.customers, t.visitors);
      const roi = t.revenue>0 ? Math.round((t.adCost/t.revenue)*1000)/10 : null;
      return `<tr style="font-weight:800">
        ${idx===0 ? `<td rowspan="${MKT_CHANNELS.length}">جمع کل</td>` : ''}
        <td>${ch.name}</td>
        <td class="num">${fmtNum(t.visitors)}</td>
        <td class="num">${fmtNum(t.leads)}</td>
        <td class="num">${fmtNum(t.customers)}</td>
        <td class="num">${fmtMoney(t.revenue)}</td>
        <td class="num">${fmtPct(convRate)}</td>
        <td class="num">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    body = `
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>کانال</th><th>بازدیدکننده</th><th>لید</th><th>مشتری</th><th>مبلغ فروش</th><th>نرخ تبدیل</th><th>ROI</th></tr></thead>
          <tbody>${MKT_CHANNELS.length ? bodyRows : `<tr><td colspan="8" style="color:var(--ink-faint)">کانالی تعریف نشده</td></tr>`}</tbody>
          ${MKT_CHANNELS.length ? `<tfoot>${totalRows}</tfoot>` : ''}
        </table>
      </div>
      <div class="tf-note">برای هر ماه و کانال: بازدیدکننده و لید از آمار کانال، مشتری = آشنا‌شده در همان ماه که خرید کرده، ROI = هزینهٔ تبلیغات ÷ فروش.</div>`;
  }

  else if(state.customerReportsTab==='ads'){
    const rows = MONTHS.map(m=>{
      const adsThisMonth = mkAdsInMonth(()=>true, year, m);
      const cost = mkAdsSum(()=>true, year, m);
      const channelIdsWithAds = [...new Set(adsThisMonth.map(a=>a.channelId))];
      const leadCount = channelIdsWithAds.reduce((sum,chId)=> sum + channelStatFor(chId, year, m).leads, 0);
      const cpl = leadCount>0? Math.round(cost/leadCount) : 0;
      const custIdsFromAdChannels = CUSTOMERS.filter(c=> channelIdsWithAds.includes(c.channelId)).map(c=>c.id);
      const salesThisMonth = SALES.filter(s=> s.year===year && s.month===m && custIdsFromAdChannels.includes(s.customerId));
      const revenue = salesThisMonth.reduce((sum,s)=>sum+saleTotal(s.id),0);
      const roi = revenue>0? Math.round((cost/revenue)*1000)/10 : null;
      return `<tr>
        <td style="font-weight:700">${m}</td>
        <td class="num">${fmtMoney(cost)}</td>
        <td class="num">${fmtNum(leadCount)}</td>
        <td class="num">${leadCount>0?fmtNum(cpl):'—'}</td>
        <td class="num">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const chYearTotals = {};
    acqChannels.forEach(ch=> chYearTotals[ch.id] = {cost:0, leads:0, revenue:0});
    const channelBodyRows = MONTHS.map(m=>{
      return acqChannels.map((ch,idx)=>{
        const cost = mkAdsSum(a=>a.channelId===String(ch.id), year, m);
        const leadCount = channelStatFor(ch.id, year, m).leads;
        const cpl = leadCount>0? Math.round(cost/leadCount) : 0;
        const custIdsForCh = CUSTOMERS.filter(c=>c.channelId===String(ch.id)).map(c=>c.id);
        const salesThisMonth = SALES.filter(s=> s.year===year && s.month===m && custIdsForCh.includes(s.customerId));
        const revenue = salesThisMonth.reduce((sum,s)=>sum+saleTotal(s.id),0);
        const roi = revenue>0? Math.round((cost/revenue)*1000)/10 : null;
        chYearTotals[ch.id].cost += cost; chYearTotals[ch.id].leads += leadCount; chYearTotals[ch.id].revenue += revenue;
        const bTop = idx===0 ? 'border-top:1px solid rgba(0,0,0,.05);' : '';
        const bBottom = idx===acqChannels.length-1 ? 'border-bottom:1px solid rgba(0,0,0,.05);' : '';
        const bs = bTop+bBottom;
        return `<tr>
          ${idx===0 ? `<td style="font-weight:700;${bs}" rowspan="${acqChannels.length}">${m}</td>` : ''}
          <td style="font-weight:700;${bs}">${ch.name}</td>
          <td class="num" style="${bs}">${fmtMoney(cost)}</td>
          <td class="num" style="${bs}">${fmtNum(leadCount)}</td>
          <td class="num" style="${bs}">${leadCount>0?fmtNum(cpl):'—'}</td>
          <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
        </tr>`;
      }).join('');
    }).join('');
    const channelTotalRows = acqChannels.map((ch,idx)=>{
      const t = chYearTotals[ch.id];
      const cpl = t.leads>0? Math.round(t.cost/t.leads) : 0;
      const roi = t.revenue>0? Math.round((t.cost/t.revenue)*1000)/10 : null;
      const bTop = idx===0 ? 'border-top:1px solid rgba(0,0,0,.05);' : '';
      const bBottom = idx===acqChannels.length-1 ? 'border-bottom:1px solid rgba(0,0,0,.05);' : '';
      const bs = bTop+bBottom;
      return `<tr>
        ${idx===0 ? `<td style="${bs}" rowspan="${acqChannels.length}">جمع کل سال</td>` : ''}
        <td style="${bs}">${ch.name}</td>
        <td class="num" style="${bs}">${fmtMoney(t.cost)}</td>
        <td class="num" style="${bs}">${fmtNum(t.leads)}</td>
        <td class="num" style="${bs}">${t.leads>0?fmtNum(cpl):'—'}</td>
        <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    body = `
    <div class="card card-pad">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">گزارش تبلیغات — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>هزینه تبلیغات</th><th>تعداد لید</th><th>هزینه هر لید</th><th>ROI</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
    <div class="card card-pad" style="margin-top:16px">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">تبلیغات به تفکیک کانال — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>کانال</th><th>هزینه تبلیغات</th><th>تعداد لید</th><th>هزینه هر لید</th><th>ROI</th></tr></thead>
          <tbody>${channelBodyRows || `<tr><td colspan="6" style="color:var(--ink-faint)">کانال جذبی تعریف نشده</td></tr>`}</tbody>
          <tfoot>${channelTotalRows}</tfoot>
        </table>
      </div>
    </div>
    `;
  }

  return pageShell({ title: state.customerReportsTab==='channels' ? 'کانال‌ها' : 'گزارش جامع', tools:dateControls, body });
}
function setCustomerReportsTab(t){ state.customerReportsTab = t; render(); }
function changeCustomerReportYear(sel){ state.customerReportYear = sel.value; render(); }


/* ---- دریافت چندروشی از همین فاکتور (نقد + کارت + چک + …) ----
   هر ردیف یک سند دریافت جدا با روش و حساب خودش می‌شود؛ جمع‌شان مانده فاکتور را کم می‌کند. دریافت‌های قبلی همین فاکتور بالا فهرست‌اند. */
/* ===== تب «دریافت» فرم فروش: هر ردیف یک دریافت (تاریخ / مبلغ / حساب / روش / پیگیری / پیوست + ذخیره)
   دریافت‌های قبلی همین فاکتور با همان ستون‌ها و پرشده می‌آیند (کلیک = فرم همان دریافت روی فرم فروش)؛ با ذخیرهٔ هر ردیف، ردیف خالی بعدی آماده است ===== */
const saleRecLeft = (sale, used) => Math.max(0, saleTotal(sale.id) - finSalePaid(sale.id) - finSaleOpen(sale.id) - (used||0));
function saleRecNewRow(amount){
  const t = getCurrentPersianYMD();
  return { date:`${toLatinDigits(t.year)}/${String(MONTHS.indexOf(t.month) + 1).padStart(2, '0')}/${String(toLatinDigits(t.day)).padStart(2, '0')}`, method:'', accountId:'', amount:amount ? String(Math.round(amount)) : '', ref:'', cheque:'', due:'', file:null };
}
function saleRecHarvest(){
  (state.saleRecRows||[]).forEach((r, i)=>{ const g = k => document.getElementById(`srec-${i}-${k}`); if(!g('amount')) return;
    r.date = toLatinDigits(g('date').value).trim(); r.method = g('method').value; r.accountId = g('acc').value; r.amount = String(moneyOut(g('amount').value) || '');
    r.ref = g('ref') ? g('ref').value : ''; r.due = g('due') ? g('due').value : ''; r.cheque = r.method==='cheque' ? r.ref : ''; });
}
function saleRecMethod(i){ saleRecHarvest(); render(); }
async function saleRecFile(i, el){
  const file = el.files[0]; if(!file) return; saleRecHarvest();
  const fd = new FormData(); fd.append('file', file);
  try{ const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd }), data = await res.json();
    if(!res.ok) throw new Error(data.error || 'خطا در آپلود'); state.saleRecRows[i].file = { path:data.path, name:data.name }; render();
  }catch(e){ showToast(e.message || 'خطا در آپلود فایل'); }
}
function saleSplitRecHtml(sale){
  if(!FIN.loaded){ finEnsure(); return '<div class="fin-dim" style="padding:8px">در حال دریافت…</div>'; }
  const rows = state.saleRecRows || (state.saleRecRows = []);
  const accs = finAccountsInScope().filter(a=>a.active);
  const prev = FIN.txns.filter(t=>t.kind==='receipt' && t.saleId===+sale.id).sort((a, b)=>a.key - b.key);
  const can = perm('receipt.create'), left0 = saleRecLeft(sale);
  /* ردیف قبلاً ثبت‌شده دقیقاً همان قالب ردیف خالی است (همان ورودی‌ها، فقط پر و فقط‌خواندنی)؛ کلیک = فرم همان دریافت */
  const ro = v => `<input class="inv-in" readonly tabindex="-1" value="${mkEsc(v)}"/>`;
  const ATT = ICO.attach || ICO.doc || '';
  const EDIT_BTN = id => `<button type="button" class="icon-only-btn srec-save" title="ویرایش دریافت" onclick="openFinTxn(${id})">${ICO.edit}</button>`;
  const old = t => `<div class="srec-row srec-old">
      <input class="inv-in num" readonly tabindex="-1" value="${faDigits(fmtDateShort(t.day, t.month, t.year))}"/><input class="inv-in num" readonly tabindex="-1" value="${moneyIn(t.amount)}"/>${ro((finAcc(t.accountId)||{}).name || '')}${ro(mkLabel(FIN_METHODS, t.method))}
      <span class="srec-ref">${ro(t.chequeNo || t.refNo || '')}</span>
      ${t.filePath ? `<a class="srec-file" title="پیوست" href="${mkEsc(t.filePath)}" target="_blank">${ATT}</a>` : `<span class="srec-file off" title="بدون پیوست">${ATT}</span>`}${EDIT_BTN(t.id)}<span class="srec-left"></span></div>`;
  const row = (r, i)=>`<div class="srec-row">
      <input id="srec-${i}-date" class="inv-in num" placeholder="۱۴۰۵/۰۷/۲۰" value="${faDigits(r.date||'')}"/>
      <input id="srec-${i}-amount" class="inv-in num" inputmode="numeric" placeholder="مبلغ" value="${r.amount ? moneyIn(+r.amount) : ''}" oninput="this.value = fmtNum(+toLatinDigits(this.value).replace(/[^\\d]/g,'') || 0) || '';saleRecLeftUpd(${i}, ${left0})"/>
      <select id="srec-${i}-acc" class="inv-in"><option value="">انتخاب حساب</option>${accs.map(a=>`<option value="${a.id}" ${String(a.id)===String(r.accountId)?'selected':''}>${a.name}</option>`).join('')}</select>
      <select id="srec-${i}-method" class="inv-in" onchange="saleRecMethod(${i})"><option value="">انتخاب شیوه</option>${FIN_METHODS.map(([v, l])=>`<option value="${v}" ${r.method===v?'selected':''}>${l}</option>`).join('')}</select>
      <span class="srec-ref"><input id="srec-${i}-ref" class="inv-in" placeholder="${r.method==='cheque' ? 'شمارهٔ چک' : 'شمارهٔ پیگیری'}" value="${mkEsc(r.method==='cheque' ? r.cheque || r.ref : r.ref)}"/>${r.method==='cheque' ? `<input id="srec-${i}-due" class="inv-in num" placeholder="سررسید" value="${mkEsc(r.due)}"/>` : ''}</span>
      <label class="srec-file" title="${r.file ? mkEsc(r.file.name) : 'پیوست'}">${r.file ? '✓' : (ICO.attach || ICO.doc || '📎')}<input type="file" hidden onchange="saleRecFile(${i}, this)"/></label>
      <button type="button" class="icon-only-btn srec-save" title="ثبت دریافت" onclick="saleRecSave(${i})"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button>
      <span class="srec-left" id="srec-${i}-left" title="مانده فاکتور">مانده ${fmtMoney(Math.max(0, left0 - (+r.amount||0)))}</span></div>`;
  const hasRows = prev.length || (can && rows.length);
  return `<div class="srec">${hasRows ? `<div class="srec-row srec-h"><span>تاریخ</span><span>مبلغ</span><span>حساب</span><span>شیوه</span><span>پیگیری</span><span>پیوست</span><span></span><span></span></div>` : ''}
      ${prev.map(old).join('')}${can ? rows.map(row).join('') : ''}
      ${can ? `<div class="srec-add"><button type="button" class="inv-add" onclick="saleRecAdd()">+ افزودن دریافت</button></div>` : ''}</div>`;
}
function saleRecAdd(){
  const s = saleById(state.saleModalEditId); if(!s) return;
  saleRecHarvest();
  const used = (state.saleRecRows||[]).reduce((t, x)=>t + (+x.amount||0), 0);
  (state.saleRecRows = state.saleRecRows || []).push(saleRecNewRow(saleRecLeft(s, used)));
  render();
}
function saleRecLeftUpd(i, left0){ const el = document.getElementById(`srec-${i}-left`), a = document.getElementById(`srec-${i}-amount`); if(el && a) el.textContent = 'مانده ' + fmtMoney(Math.max(0, left0 - (moneyOut(a.value) || 0))); }
async function saleRecSave(i){
  saleRecHarvest();
  const s = saleById(state.saleModalEditId), r = (state.saleRecRows||[])[i]; if(!s || !r) return;
  if(!(+r.amount > 0)){ alert('مبلغ دریافت را وارد کنید.'); return; }
  if(!r.accountId){ alert('حساب را انتخاب کنید.'); return; }
  if(!r.method){ alert('شیوهٔ دریافت را انتخاب کنید.'); return; }
  const d = toLatinDigits(r.date).split('/'); if(d.length!==3 || !(+d[0] > 1300) || !(+d[1] >= 1 && +d[1] <= 12) || !(+d[2] >= 1 && +d[2] <= 31)){ alert('تاریخ را مثل ۱۴۰۵/۰۷/۲۰ وارد کنید.'); return; }
  if(r.method==='cheque' && (!r.cheque.trim() || !/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(toLatinDigits(r.due).trim()))){ alert('برای چک، شمارهٔ چک و سررسید (مثل ۱۴۰۵/۰۸/۱۵) را وارد کنید.'); return; }
  const acc = FIN.accounts.find(a=>String(a.id)===String(r.accountId)) || {}, due = r.method==='cheque' ? toLatinDigits(r.due).trim().split('/') : [];
  try{
    await api('fin_txn_save', {method:'POST', body:{ kind:'receipt', amount:+r.amount, year:faDigits(String(+d[0])), month:MONTHS[+d[1]-1], day:faDigits(String(+d[2])), accountId:String(r.accountId), toAccountId:'', unitId: FIN.allUnits ? (acc.unitId||'') : finMyUnitId(),
      categoryId:'', personId:String(s.customerId), saleId:String(s.id), purchaseId:'', method:r.method, refNo: r.method==='cheque' ? '' : toLatinDigits(r.ref||''), chequeNo: r.method==='cheque' ? toLatinDigits(r.cheque) : '',
      dueYear: due[0] ? faDigits(due[0]) : '', dueMonth: due[1] ? MONTHS[+due[1]-1] : '', dueDay: due[2] ? faDigits(String(+due[2])) : '', status: r.method==='cheque' ? 'pending' : 'done', note:'', filePath: r.file ? r.file.path : '', fileName: r.file ? r.file.name : '', reconciled:false }});
    await Promise.all([loadFinData(), INV.loaded ? loadInvData() : null]);
    state.saleRecRows.splice(i, 1);
    showToast('دریافت ثبت شد'); render();
  }catch(e){ alert(e.message || 'خطا در ثبت دریافت'); }
}

/* انتخاب سریال (به‌جای datalist مرورگر): فهرست راست‌چین روی body؛ با انتخاب، سریال در خانه می‌نشیند (کالای چندتایی: با ویرگول اضافه می‌شود) و فهرست بسته می‌شود */
function serPickClose(){ document.querySelectorAll('.ser-pop').forEach(e=>e.remove()); }
function serPickOpen(inp){
  serPickClose();
  let opts = []; try{ opts = JSON.parse(inp.getAttribute('data-ser')||'[]'); }catch(e){}
  const parts = String(inp.value||'').split(/[,،]/).map(x=>x.trim()), last = toLatinDigits(parts[parts.length - 1]||'').toLowerCase(), used = new Set(parts.slice(0, -1));
  const list = opts.filter(o=>!used.has(o) && (!last || toLatinDigits(o).toLowerCase().includes(last))).slice(0, 80);
  const r = inp.getBoundingClientRect(), pop = document.createElement('div');
  pop.className = 'row-menu-panel pg-select-menu ser-pop';
  pop.style.cssText = `position:fixed;top:${Math.min(r.bottom + 4, innerHeight - 60)}px;right:${innerWidth - r.right}px;min-width:${Math.max(r.width, 180)}px;max-height:${Math.max(120, innerHeight - r.bottom - 16)}px;overflow-y:auto;z-index:5000;visibility:visible`;
  pop.innerHTML = list.length ? list.map(o=>`<button type="button" class="pg-select-item">${serEsc(o)}</button>`).join('') : '<div class="pg-select-item" style="color:var(--ink-faint)">سریال موجودی پیدا نشد</div>';
  pop.querySelectorAll('button').forEach((b, n)=>b.addEventListener('mousedown', ev=>{
    ev.preventDefault(); ev.stopPropagation();
    const idx = +(inp.id.match(/^sale-item-(\d+)-serial$/)||[])[1], qty = Math.round(+toLatinDigits((document.getElementById(`sale-item-${idx}-qty`)||{}).value||'1').replace(/[^\d.]/g,'') || 1);
    const keep = qty > 1 ? parts.slice(0, -1).filter(Boolean) : [];
    inp.value = keep.concat([list[n]]).join(', ');
    serPickClose(); inp.blur();
    if(typeof saleMaybeAddRow==='function' && !isNaN(idx)) saleMaybeAddRow(idx);
  }));
  document.body.appendChild(pop);
}
document.addEventListener('mousedown', e=>{ if(!e.target.closest || (!e.target.closest('.ser-pop') && !(e.target.getAttribute && e.target.getAttribute('data-ser')))) serPickClose(); }, true);
document.addEventListener('scroll', e=>{ if(!(e.target.closest && e.target.closest('.ser-pop'))) serPickClose(); }, true);
