/* ======================= فروش › نظرسنجی‌ها =======================
   هر نظرسنجی یک اجرای فرایند یک‌مرحله‌ای «نظرسنجی مشتری» است (system_key = surveys، migration 0008) که کارشناس
   پس از تماس با مشتری پر می‌کند. فرم و پروتکل آن از صفحهٔ فرایندها قابل ویرایش است؛ این صفحه امتیازها را با شناسهٔ
   ثابت فیلدها می‌خواند (svScore، svNps، …) و اگر فیلدی بازسازی شده باشد، با برچسبش.
   NPS = درصد مشتریان ۹ و ۱۰ منهای درصد مشتریان ۰ تا ۶. */
PROCESS_RUN_PAGES.surveys = { getProc: ()=>processBySystemKey('surveys') || processByTitleMatch('نظرسنجی'), notFoundMsg:'فرایند «نظرسنجی مشتری» پیدا نشد — به‌روزرسانی دیتابیس (0008) را اجرا کنید.', itemLabel:'نظرسنجی' };
const surveyProc = () => PROCESS_RUN_PAGES.surveys.getProc();
/* فاکتورهای فروش به‌عنوان گزینهٔ فیلد «فاکتور فروش» در فرم‌ساز */
const saleInvoiceTitle = s => `فروش ${faDigits(saleNo(s))} — ${s.customerName||''}`;
ENTITY_REGISTRY.push({ key:'saleInvoices', label:'فاکتورهای فروش', list:()=>SALES.map(s=>({ id:s.id, title:saleInvoiceTitle(s) })), nameField:'title' });

const SV_FIELDS = { customer:['svCustomer', /مشتری/], sale:['svSale', /فاکتور|فروش/], score:['svScore', /رضایت/], nps:['svNps', /معرفی|NPS/i], good:['svGood', /خوب بود/], better:['svBetter', /بهتر/], follow:['svFollow', /پیگیری/] };
function svValue(data, key){
  const [fid, re] = SV_FIELDS[key];
  for(const st of (Array.isArray(data.steps) ? data.steps : [])){
    const vals = st.fieldValues || {};
    if(vals[fid]!==undefined) return vals[fid];
    const f = (st.fields||[]).find(x=>re.test(x.label||''));
    if(f && vals[f.id]!==undefined) return vals[f.id];
  }
  return '';
}
const svNum = v => v===''||v===null||v===undefined ? null : parseFa(String(v));
/* همهٔ نظرسنجی‌ها با امتیاز، مشتری، فاکتور و کارشناس فروش */
function surveyRows(){
  const proc = surveyProc(); if(!proc) return [];
  return ACTIVITY_LOGS.filter(l=>l.activityId===proc.id && l.result).map(l=>{ let d = null; try{ d = JSON.parse(l.result); }catch(e){} if(!d || Array.isArray(d) || !d.status) return null;
    const saleTitle = String(svValue(d, 'sale')||''), sale = saleTitle ? SALES.find(s=>saleInvoiceTitle(s)===saleTitle) || null : null;
    const custName = String(svValue(d, 'customer')||'') || (sale ? sale.customerName : '');
    const cust = CUSTOMERS.find(c=>c.name===custName) || (sale ? CUSTOMERS.find(c=>c.id===sale.customerId) : null);
    const ownerId = sale && sale.ownerId ? sale.ownerId : (cust && cust.ownerId) || '';
    const expert = (sale && sale.ownerName) || ((APP_USERS.find(u=>String(u.id)===String(ownerId))||{}).fullName) || '';
    const [y, m, dd] = (l.date||'').split('-');
    return { log:l, data:d, score:svNum(svValue(d, 'score')), nps:svNum(svValue(d, 'nps')), follow: svValue(d, 'follow')===true, customer:custName, sale, expert,
      good:String(svValue(d, 'good')||''), better:String(svValue(d, 'better')||''), y, m, d:dd||'۱' };
  }).filter(Boolean);
}
function surveyStats(rows){
  const sc = rows.filter(r=>r.score!==null), np = rows.filter(r=>r.nps!==null);
  const prom = np.filter(r=>r.nps>=9).length, det = np.filter(r=>r.nps<=6).length;
  return { n:rows.length, avg: sc.length ? sc.reduce((s,r)=>s+r.score, 0)/sc.length : null, nps: np.length ? Math.round((prom - det)/np.length*100) : null, follow: rows.filter(r=>r.follow).length };
}
const svAvgFmt = v => v===null ? '—' : (Math.round(v*10)/10).toLocaleString('fa-IR');
const svNpsFmt = v => v===null ? '—' : `${v<0?'−':''}${fmtNum(Math.abs(v))}`;
function pageSurveysTab(){
  const dk = 'run_surveys';
  if(!state[dk+'RangeMode']){ const t = getCurrentPersianYMD(); state[dk+'RangeMode'] = 'year'; state[dk+'DateFrom'] = {year:t.year, month:MONTHS[0], day:'۱'}; state[dk+'DateTo'] = {year:t.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))}; }
  const rf = state[dk+'DateFrom'], rt = state[dk+'DateTo'];
  const rows = surveyRows().filter(r=>!r.y || !rf || dateInRange(r.y, r.m, r.d, rf, rt)), s = surveyStats(rows);
  const tiles = [
    dbKpi('نظرسنجی', fmtNum(s.n), 'در این دوره'),
    dbKpi('میانگین رضایت', s.avg===null ? '—' : `${svAvgFmt(s.avg)} از ۵`, 'رضایت کلی'),
    dbKpi('NPS', svNpsFmt(s.nps), 'درصد ۹ و ۱۰ منهای درصد ۰ تا ۶'),
    dbKpi('نیاز به پیگیری', fmtNum(s.follow), 'نظرسنجی‌هایی که پیگیری لازم دارند'),
  ];
  return processRunListPageHtml({
    title:'نظرسنجی‌ها', tableKey:'surveys', proc:surveyProc(), canManage:hasPerm('surveys'), itemLabel:PROCESS_RUN_PAGES.surveys.itemLabel,
    emptyProcMsg:PROCESS_RUN_PAGES.surveys.notFoundMsg, emptyListMsg:'هنوز نظرسنجی‌ای ثبت نشده',
    headHtml:`<div class="db-kpis mk-kpis" style="margin-bottom:14px">${tiles.join('')}</div>`,
  });
}
/* از فرم فروش: نظرسنجی تازه با مشتری و فاکتور همین فروش */
function startSurveyForSale(saleId){
  const s = SALES.find(x=>x.id===saleId), proc = surveyProc();
  if(!s || !proc){ alert(PROCESS_RUN_PAGES.surveys.notFoundMsg); return; }
  closeSaleModal();
  openUnifiedRunDraft(proc.id, null);
  ACTIVITY_RUN_STEPS.forEach(st=>{ const fields = activityFormFields(ACTIVITIES.find(a=>a.id===st.id)||{}) || [];
    fields.forEach(f=>{ if(f.id==='svCustomer' || (f.optionsSource==='customers' && !st.fieldValues[f.id])) st.fieldValues[f.id] = s.customerName||'';
      if(f.id==='svSale' || f.optionsSource==='saleInvoices') st.fieldValues[f.id] = saleInvoiceTitle(s); }); });
  render();
}
/* آخرین نظرسنجیِ هر فاکتور فروش (برای ستون «نظرسنجی» جدول فروش‌ها) */
function surveyBySale(){ const m = {}; surveyRows().forEach(r=>{ if(r.sale && (!m[r.sale.id] || m[r.sale.id].log.id < r.log.id)) m[r.sale.id] = r; }); return m; }

/* ---- گزارش‌ها › فروش › نظرسنجی به تفکیک کارشناس ---- */
function rptSurveysByExpertHtml(){
  const P = rptPeriod(), by = {};
  surveyRows().filter(r=>{ if(!r.y) return true; const k = finKey(r.y, r.m, r.d); return k>=P.a && k<=P.b; }).forEach(r=>{ const k = r.expert || 'نامشخص'; (by[k] = by[k] || []).push(r); });
  const list = Object.entries(by).map(([name, rows])=>Object.assign({ name }, surveyStats(rows)));
  const cols = [
    { id:'name', label:'کارشناس', align:'right', strong:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>r.name },
    { id:'n', label:'تعداد نظرسنجی', sort:r=>r.n, text:r=>r.n, cell:r=>fmtNum(r.n), total:L=>fmtNum(L.reduce((s,r)=>s+r.n, 0)) },
    { id:'avg', label:'میانگین رضایت (از ۵)', sort:r=>r.avg||0, text:r=>r.avg===null ? '' : Math.round(r.avg*10)/10, cell:r=>svAvgFmt(r.avg) },
    { id:'nps', label:'NPS', sort:r=>r.nps===null ? -999 : r.nps, text:r=>r.nps===null ? '' : r.nps, cell:r=>svNpsFmt(r.nps) },
    { id:'follow', label:'نیاز به پیگیری', sort:r=>r.follow, text:r=>r.follow, cell:r=>fmtNum(r.follow), total:L=>fmtNum(L.reduce((s,r)=>s+r.follow, 0)) },
  ];
  return rptShell('نظرسنجی به تفکیک کارشناس', `${rptNote('کارشناس = کارشناس فاکتور فروشِ نظرسنجی؛ اگر فاکتوری انتخاب نشده، کارشناس مسئول مشتری. NPS = درصد ۹ و ۱۰ منهای درصد ۰ تا ۶.')}${dentikTable('rptSurveysByExpert', { cols, list, totals:true, emptyText:'در این بازه نظرسنجی‌ای نیست' })}`);
}
RPT_GROUPS.sale.items.splice(3, 0, ['surveys','نظرسنجی به تفکیک کارشناس', ()=>hasPerm('surveys'), rptSurveysByExpertHtml]);
