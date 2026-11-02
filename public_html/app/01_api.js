let LOADER_EPOCH = 0;
/* شمارندهٔ نسخهٔ داده‌ها: با پایان هر بارگذاری و هر ذخیره بالا می‌رود (کش ویجت‌های داشبورد به آن وابسته است) */
let DATA_VER = 0;
/* خلاصهٔ تاریخچهٔ هر رکورد (زیر فرم‌ها)؛ با هر ذخیره خالی می‌شود */
var HIST_SUM = {};
/* فهرست‌های سنگین فقط با ذخیره‌هایی کهنه می‌شوند که واقعاً عوضشان می‌کنند (نه با هر ذخیره‌ای در هر جای نرم‌افزار) */
const LOADER_HEAVY = {
  loadCustomers: /customer|person|hr_employee|merge|import|legacy|sarabi|didar|supplier|lead|site_|survey/,
  loadMkData: /^mk_|customer|campaign|lead|opportun|import|legacy|didar|merge|site_|survey/,
};
const LOADER_EPOCHS = {};
function loaderBump(action){ LOADER_EPOCH++; DATA_VER++; HIST_SUM = {}; for(const n in LOADER_HEAVY) if(LOADER_HEAVY[n].test(action)) LOADER_EPOCHS[n] = (LOADER_EPOCHS[n]||0) + 1; }
const loaderEpochOf = n => LOADER_HEAVY[n] ? (LOADER_EPOCHS[n]||0) : LOADER_EPOCH;
const CACHE_KEEP_ACTIONS = new Set(['db_daily_backup','birthday_run','dashboard_layout_save','table_settings_save','ui_filters_save','ui_filters_get','site_badge','sale_print_meta_save','activity_audit_log','update_my_profile','change_password','app_error_log','protocol_reads_mark','feedback_new_count']);
/* ======================= API (backend at api.php) ======================= */
const API_BASE = 'api.php';
/* ارقام: تاریخ، تلفن و کد ملی همیشه با ارقام انگلیسی ذخیره می‌شوند و در نرم‌افزار فارسی نمایش داده می‌شوند.
   ارسال: کلیدهای تاریخ/تلفن/کد ملیِ سطح اول بدنه → انگلیسی.  دریافت: ستون‌های تاریخ → فارسی (کلید داخلی تقویم)، تلفن و کد ملی → انگلیسی. */
var NON_LATIN_DIGIT = /[۰-۹٠-٩]/;
function toLatinDigits(s){ s = String(s===null||s===undefined?'':s); if(!NON_LATIN_DIGIT.test(s)) return s; return s.replace(/[۰-۹]/g, d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }
function faDigitsInput(el){
  const a = el.selectionStart, b = el.selectionEnd, v = faDigits(String(el.value).replace(/[٠-٩]/g, d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
  if(v!==el.value){ el.value = v; try{ el.setSelectionRange(a, b); }catch(e){} }
}
const DIGIT_OUT_KEY = /^(year|day|date|phone|nationalId|monthDay|yearTo|dayTo|[a-z]+(Year|Day)(To)?)$/;
const DIGIT_IN_FA_KEY = /(^|_)(year|day)(_to)?$|^log_date$|^month_day$/;
const DIGIT_IN_EN_KEY = /^(phone|national_id)$/;
function normTopLevel(v, conv){
  if(Array.isArray(v)) return v.map(x=> (x && typeof x==='object' && !Array.isArray(x)) ? normTopLevel(x, conv) : x);
  if(!v || typeof v!=='object') return v;
  const o = {};
  for(const k in v){ const x = v[k]; o[k] = typeof x==='string' ? conv(k, x) : x; }
  return o;
}
/* هرچه به سرور می‌رود (در هر عمق) رقم‌هایش انگلیسی ذخیره می‌شود، چه فارسی تایپ شده چه انگلیسی؛ فقط رمز و توکن دست نمی‌خورد */
const DIGIT_OUT_SKIP = /pass|token|secret|apikey|^key$/i;
function digitsOutDeep(v, k){
  if(typeof v==='string') return DIGIT_OUT_SKIP.test(k||'') ? v : toLatinDigits(v);
  if(Array.isArray(v)) return v.map(x=>digitsOutDeep(x, k));
  if(v && typeof v==='object'){ const o = {}; for(const kk in v) o[kk] = digitsOutDeep(v[kk], kk); return o; }
  return v;
}
const digitsOut = body => digitsOutDeep(body, '');
/* تبدیل ارقام داده‌های دریافتی: همان پاسخِ تازه‌پارس‌شده درجا تغییر می‌کند (بدون ساخت نسخهٔ دوم از هر ردیف)، نوع هر کلید یک‌بار تشخیص داده می‌شود و مقدارهای تکراری (سال، روز) کش می‌شوند */
const DIGIT_KEY_KIND = new Map(), DIGIT_FA_CACHE = new Map();
function digitIn(k, x){
  let kind = DIGIT_KEY_KIND.get(k); if(kind===undefined){ kind = DIGIT_IN_FA_KEY.test(k) ? 1 : DIGIT_IN_EN_KEY.test(k) ? 2 : 0; DIGIT_KEY_KIND.set(k, kind); }
  if(!kind) return x;
  if(kind===2) return toLatinDigits(x);
  let r = DIGIT_FA_CACHE.get(x); if(r===undefined){ r = faDigits(toLatinDigits(x)); if(DIGIT_FA_CACHE.size < 5000) DIGIT_FA_CACHE.set(x, r); } return r;
}
function digitsInRow(o){ for(const k in o){ const x = o[k]; if(typeof x==='string') o[k] = digitIn(k, x); } return o; }
const digitsIn = data => {
  if(Array.isArray(data)){ for(let i = 0; i < data.length; i++){ const r = data[i]; if(r && typeof r==='object' && !Array.isArray(r)) digitsInRow(r); } return data; }
  return data && typeof data==='object' ? digitsInRow(data) : data;
};
const PREVIEW_UID = +(new URLSearchParams(location.search).get('previewUser') || 0) || 0;
async function api(action, opts={}) {
  const { method='GET' } = opts;
  /* هر ذخیره/حذف (POST) دادهٔ کش‌شدهٔ فهرست‌ها را کهنه می‌کند تا بارگذاری بعدی تازه بخواند */
  /* ذخیره‌های پس‌زمینه که داده‌ای از فهرست‌ها را عوض نمی‌کنند کش را خالی نمی‌کنند (قبلاً بعد از ورود همه‌چیز دوباره خوانده می‌شد) */
  const keep = method==='GET' || CACHE_KEEP_ACTIONS.has(action);
  if(!keep) loaderBump(action);
  const body = opts.body!==undefined ? digitsOut(opts.body) : undefined;
  const fetchOpts = { method, credentials:'include', headers:{} };
  /* تب پیش‌نمایش: همه‌چیز با کاربرِ پیش‌نمایش خوانده می‌شود و چیزی ذخیره نمی‌شود */
  if(PREVIEW_UID){ if(method!=='GET') throw new Error('در پیش‌نمایش دسترسی چیزی ذخیره نمی‌شود'); fetchOpts.headers['X-Dentik-Preview'] = String(PREVIEW_UID); }
  if (body !== undefined) { fetchOpts.headers['Content-Type']='application/json'; fetchOpts.body = JSON.stringify(body); }
  let res;
  try { res = await fetch(API_BASE + '?action=' + action, fetchOpts); }
  catch(e){ throw new Error('اتصال به سرور برقرار نشد'); }
  if(!keep) loaderBump(action);   /* و بعد از پاسخ: فهرستی که هم‌زمان با ذخیره خوانده شد هم کهنه حساب شود */
  let data = null;
  try { data = await res.json(); } catch(e) {}
  if (res.status === 401 && !['login','otp_login','otp_send','me'].includes(action)) {
    handleSessionExpired();
    throw new Error('نشست شما پایان یافته است');
  }
  if (!res.ok) throw new Error((data && data.error) || ('خطای سرور ('+res.status+')'));
  if(!keep && typeof afterWriteRefresh==='function') afterWriteRefresh(action);   /* فهرست مربوط خودش تازه می‌شود */
  return digitsIn(data);
}
function handleSessionExpired(){
  if(!state.authUser) return;
  state.authUser = null;
  state.loginError = 'نشست شما پایان یافته — لطفاً دوباره وارد شوید';
  render();
}
const YEAR_INT = {'۱۴۰۲':1402,'۱۴۰۳':1403,'۱۴۰۴':1404,'۱۴۰۵':1405};
const YEAR_FA = {1402:'۱۴۰۲',1403:'۱۴۰۳',1404:'۱۴۰۴',1405:'۱۴۰۵'};
async function loadChannelDataFromServer(){
  try{
    const rows = await api('channel_data_get');
    CHANNELS.forEach(ch=> YEARS.forEach(y=> CHANNEL_DATA[ch][y] = emptyChannelYear()));
    rows.forEach(r=>{
      const ch = r.channel, yFa = YEAR_FA[r.year], m = MONTHS[r.month-1];
      if(!ch || !yFa || !m || !CHANNEL_DATA[ch]) return;
      CHANNEL_DATA[ch][yFa][m] = { visitors:+r.visitors||0, adSpend:+r.ad_spend||0, leads:+r.leads||0, salesCount:+r.sales_count||0, salesAmount:+r.sales_amount||0 };
    });
  }catch(e){ showToast('خطا در دریافت اطلاعات از سرور'); }
}
async function saveFunnelData(){
  const rows = [];
  CHANNELS.forEach(ch=> YEARS.forEach(y=> MONTHS.forEach((m,i)=>{
    const d = CHANNEL_DATA[ch][y][m];
    if(d.visitors||d.leads||d.salesCount||d.salesAmount||d.adSpend){
      rows.push({channel:ch, year:YEAR_INT[y], month:i+1, ad_spend:d.adSpend, visitors:d.visitors, leads:d.leads, sales_count:d.salesCount, sales_amount:d.salesAmount});
    }
  })));
  await api('channel_data_save', {method:'POST', body: rows});
}
async function loadUsersAndRoles(){
  try{
    const [users, roles] = await Promise.all([api('users_list'), api('roles_list')]);
    APP_USERS = users.map(u=>({id:String(u.id), fullName:u.full_name, username:u.username, roleId:u.role_id, active: !!Number(u.active), password:'••••••••', department:u.department||'', level:u.level||'staff'}));
    ROLES = roles.map(r=>({id:r.id, name:r.name, permissions:r.permissions||{}}));
  }catch(e){ showToast('خطا در دریافت کاربران/نقش‌ها'); }
}
let PROTOCOLS = [];
let CHECKLISTS = [];
let CUSTOM_FORMS = [];
let APP_FORM_EXTRA = {};
const FORM_VALUES = {};
let FORM_LINKS = {};
async function loadActivities(){
  try{
    const [rows, protoRows, chkRows, linkRows, cfRows, xfRows] = await Promise.all([api('activities_list'), api('protocols_list'), api('checklists_list').catch(()=>[]), api('form_links_list').catch(()=>[]), api('custom_forms_list').catch(()=>[]), api('app_form_fields_list').catch(()=>[])]);
    APP_FORM_EXTRA = {}; (xfRows||[]).forEach(r=>{ try{ const v = JSON.parse(r.fields||'[]'); if(Array.isArray(v)) APP_FORM_EXTRA[r.form_key] = v; }catch(e){} });
    CUSTOM_FORMS = (cfRows||[]).map(f=>{ let fields=[]; try{ const v = JSON.parse(f.fields||'[]'); if(Array.isArray(v)) fields = v; }catch(e){} return { id:String(f.id), title:f.title||'', fields }; });
    ACTIVITIES = rows.map(a=>({
      id:a.id, parentId:a.parent_id||null, type:a.type||'activity', runMode:a.run_mode||'staged', advanceMode:a.advance_mode==='auto' ? 'auto' : 'manual', runPlace:a.run_place==='page' ? 'page' : 'tasks', execMode:a.exec_mode||'parallel', department:a.department, title:a.title, purpose:a.purpose||'',
      scheduleType:a.schedule_type||'', schYear:a.sch_year||'', schMonth:a.sch_month||'', schDay:a.sch_day||'',
      weekday:a.weekday||'', monthDay:a.month_day||'', timeFrom:a.time_from||'', timeTo:a.time_to||'',
      processStartCondition:a.process_start_condition||'',
      ownerRoleId:a.owner_role_id||'', protocol:a.protocol||'', protocolId: a.protocol_id? String(a.protocol_id) : '', kpi:a.kpi||'', active: !!Number(a.active),
      stepOrder: a.step_order!==null && a.step_order!==undefined? +a.step_order : null, checklist:a.checklist||'', formFields:a.form_fields||'',
      checklistId: a.checklist_id? String(a.checklist_id) : '', systemKey: a.system_key||'', formId: a.form_id? String(a.form_id) : '', appForm: a.app_form || '', positionId: a.position_id ? +a.position_id : 0, parallelPrev: +a.parallel_prev===1, dueDays: a.due_days===null||a.due_days===undefined ? '' : +a.due_days,
    }));
    PROTOCOLS = protoRows.map(p=>({ id:String(p.id), title:p.title||'', body:p.body||'', prevBody:p.prev_body||'', createdAt:p.created_at||'', updatedAt:p.updated_at||'', updatedBy:p.updated_by? String(p.updated_by) : '' }));
    CHECKLISTS = (chkRows||[]).map(c=>{ let items=[]; try{ const v = JSON.parse(c.items||'[]'); if(Array.isArray(v)) items = v; }catch(e){} return { id:String(c.id), title:c.title||'', items }; });
    FORM_LINKS = {}; (linkRows||[]).forEach(l=>{ FORM_LINKS[l.form_key] = { protocol: l.protocol_id? String(l.protocol_id) : '', checklist: l.checklist_id? String(l.checklist_id) : '',
      version: +l.version||1, reviewedAt: l.reviewed_at||'', reviewedBy: l.reviewed_by ? String(l.reviewed_by) : '' }; });
  }catch(e){ showToast('خطا در دریافت فعالیت‌ها'); }
}
async function saveActivityApi(body){ return api('activities_save', {method:'POST', body}); }
async function deleteActivityApi(id){ return api('activities_delete', {method:'POST', body:{id}}); }
function protocolById(id){ return id? PROTOCOLS.find(p=>p.id===String(id)) : null; }
function activityProtocol(a){
  if(!a) return '';
  if(a.protocolId){ const p = protocolById(a.protocolId); if(p) return p.body; }
  return a.protocol||'';
}
/* ---- فرم‌های نرم‌افزار: هر پروتکل بانک می‌تواند به یک فرم وصل شود و در همان فرم به‌صورت «پروتکل» (؟) بیاید ---- */
const APP_FORMS = [
  { key:'task', label:'ثبت تسک', section:'تسک‌ها' },
  { key:'meeting', label:'ثبت جلسه', section:'جلسات' },
  { key:'objective', label:'ثبت هدف', section:'اهداف' },
  { key:'kr', label:'ثبت KR', section:'اهداف' },
  { key:'brandItem', label:'ثبت برندبوک', section:'برندینگ' },
  { key:'segment', label:'ثبت بخش مشتریان', section:'برندینگ' },
  { key:'segmentGroup', label:'ثبت گروه بخش‌ها', section:'برندینگ' },
  { key:'ad', label:'ثبت تبلیغ', section:'بازاریابی' },
  { key:'mkLead', label:'ثبت فرصت', section:'بازاریابی' },
  { key:'customer', label:'ثبت مشتری', section:'فروش' },
  { key:'sale', label:'ثبت فروش', section:'فروش' },
  { key:'product', label:'ثبت محصول', section:'فروش' },
  { key:'category', label:'ثبت دسته‌بندی محصول', section:'فروش' },
  { key:'invPurchase', label:'ثبت خرید', section:'خرید و انبار' },
  { key:'invMove', label:'ثبت حواله', section:'خرید و انبار' },
  { key:'finTxn', label:'ثبت دریافت / پرداخت / انتقال', section:'مالی' },
  { key:'journal', label:'سند حسابداری دستی', section:'مالی' },
  { key:'hrEmployee', label:'پروندهٔ کارمند', section:'منابع انسانی' },
  { key:'hrAttendance', label:'ثبت حضور', section:'منابع انسانی' },
  { key:'hrLeave', label:'درخواست مرخصی', section:'منابع انسانی' },
  { key:'hrAdvance', label:'درخواست مساعده', section:'منابع انسانی' },
  { key:'protocol', label:'ثبت پروتکل', section:'فرایندها' },
  { key:'feedback', label:'ثبت تیکت پشتیبانی', section:'تیکت' },
  { key:'role', label:'ثبت نقش', section:'تنظیمات' },
  { key:'user', label:'ثبت کاربر', section:'تنظیمات' },
  { key:'unit', label:'ثبت واحد', section:'تنظیمات' },
  { key:'channel', label:'ثبت کانال', section:'تنظیمات' },
  { key:'adType', label:'ثبت روش تبلیغ', section:'تنظیمات' },
];
/* فرم‌های ساخته‌شده در خود فرایندها (فرم اجرای هر فرایند/فعالیتی که فیلد دارد) */
function allForms(){
  return [...APP_FORMS.map(f=>({...f, kind:'app'})),
    ...CUSTOM_FORMS.map(f=>({ key:'cf:'+f.id, label:f.title, section:'فرایندها', kind:'custom', formId:f.id }))];
}
function formActivities(formId){ return ACTIVITIES.filter(a=>a.formId===String(formId)); }
/* فیلدهای ثابت فرم‌های خود نرم‌افزار (فقط نمایش؛ فیلد اضافه از تب فرم‌ها قابل افزودن است) */
const APP_FORM_FIXED = {
  task:['عنوان تسک','شرح تسک','مسئول','زمان انجام'], meeting:['عنوان جلسه','تاریخ جلسه','واحد','حاضرین','خلاصهٔ جلسه'],
  objective:['واحد','هدف','اعداد هدف','تاریخ','وضعیت هدف'], kr:['عنوان KR','مسئول','اعداد KR','بازهٔ زمانی'],
  brandItem:['عنوان','شرح'], segment:['گروه','نام بخش','دغدغه‌ها و نیازها','ارزش پیشنهادی'], segmentGroup:['نام گروه'],
  sourcing:['محصول','بخش هدف','تصمیم این دوره','میزان تغییر','دلیل','تاریخ تصمیم'],
  ad:['تاریخ تبلیغ','عنوان تبلیغ','کانال بازاریابی','کمپین','روش تبلیغ','ورودی','نوع ورودی','خروجی','نوع خروجی','هزینه','توضیحات'],
  mkLead:['شخص','محصول مورد علاقه','مسئول پیگیری','سوابق (یادداشت‌ها و تعامل‌ها)'],
  customer:['نام و نام‌خانوادگی','شماره تماس','شهر','آدرس','کد ملی','شغل','تاریخ آشنایی','تاریخ تولد','شیوه آشنایی','خصوصیات فردی'],
  sale:['تاریخ فروش','مشتری','کارشناس','محصولات','دلیل انتخاب محصول','دلیل انتخاب ما'], product:['کد محصول','دسته‌بندی','عنوان محصول','قیمت ($)','قیمت (IRR)'],
  category:['عنوان'], protocol:['عنوان پروتکل','متن پروتکل'], feedback:['عنوان','شرح'], role:['نام نقش'], user:['نام کامل','نام کاربری','رمز عبور','نقش','واحد','وضعیت'],
  unit:['عنوان'], channel:['عنوان','کانال جذب'], adType:['عنوان'],
  invPurchase:['تاریخ','تأمین‌کننده','انبار','اقلام','تخفیف','مالیات'], invMove:['نوع حواله','تاریخ','انبار','اقلام','علت'],
  finTxn:['نوع','تاریخ','حساب','مبلغ','طرف حساب','سرفصل','روش پرداخت','وضعیت'], journal:['تاریخ','شرح','ردیف‌ها (حساب، شخص، بدهکار، بستانکار)'],
  hrEmployee:['نام','کاربر','سمت','تاریخ استخدام','قرارداد','حقوق'], hrAttendance:['کارمند','تاریخ','وضعیت','ورود','خروج'],
  hrLeave:['کارمند','نوع مرخصی','از تاریخ','تا تاریخ','مدت'], hrAdvance:['کارمند','مبلغ','تعداد قسط','شروع کسر'],
};
function formByKey(key){ return allForms().find(f=>f.key===key) || null; }
function formProtocols(key){ if(!key) return []; const p = protocolById(targetLinkId(normTarget({type:'form', key}), 'protocol')); return p? [p] : []; }
function openFormGuide(key){ state.formGuideKey = key; render(); }
function closeFormGuide(){ state.formGuideKey = null; render(); }

/* ===== نمایش فارسیِ رقم‌ها همه‌جا (ذخیره در دیتابیس همیشه انگلیسی است) =====
   ۱) هنگام تایپ در فیلدهای متنی، رقم انگلیسی همان لحظه فارسی می‌شود (جز رمز، کلید، نشانی و جست‌وجو و فیلد با data-latin).
   ۲) متن‌های صفحه (به‌جز فیلد، کد و عنصر ltr) که رقم انگلیسی دارند فارسی نشان داده می‌شوند. فقط ظاهر عوض می‌شود. */
const FA_SKIP_INPUT = '[type=range],[type=checkbox],[type=radio],[type=password],[type=email],[type=url],[type=file],[type=date],[type=time],[type=number],[type=color],[type=search],[data-latin],.pg-search input,#login-username,[id*=key],[id*=url],[id*=email],[id*=token],[id*=pass]';
function faLiveDigits(e){
  const el = e.target; if(!el || !el.tagName || !(el.tagName==='INPUT' || el.tagName==='TEXTAREA') || (e.isComposing)) return;
  if(el.matches(FA_SKIP_INPUT)) return;
  const v = el.value; if(!/[0-9]/.test(v)) return;
  const a = el.selectionStart, b = el.selectionEnd, n = v.replace(/[0-9]/g, d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
  if(n!==v){ el.value = n; try{ el.setSelectionRange(a, b); }catch(err){} }
}
document.addEventListener('input', faLiveDigits, true);
const FA_SKIP_TEXT = 'input,textarea,select,script,style,code,pre,[data-latin],[dir="ltr"],.latin,.st-code,svg,a[href^="http"]';
function faTextify(root){
  if(!root) return;
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null); const todo = []; let n;
  while((n = walk.nextNode())){ if(/[0-9]/.test(n.nodeValue)) todo.push(n); }
  for(const t of todo){ const p = t.parentElement; if(!p || p.closest(FA_SKIP_TEXT)) continue; t.nodeValue = t.nodeValue.replace(/[0-9]/g, d=>'۰۱۲۳۴۵۶۷۸۹'[d]); }
}
(function(){
  let queue = new Set(), timer = 0;
  const flush = ()=>{ timer = 0; const L = [...queue]; queue.clear(); L.forEach(n=>{ if(n.isConnected) faTextify(n.nodeType===3 ? n.parentNode : n); }); };
  const obs = new MutationObserver(ms=>{ ms.forEach(m=>{ if(m.type==='characterData'){ if(/[0-9]/.test(m.target.nodeValue)) queue.add(m.target); } else m.addedNodes.forEach(a=>{ if(a.nodeType===1 || a.nodeType===3) queue.add(a); }); });
    if(queue.size && !timer) timer = requestAnimationFrame(flush); });
  const start = ()=>{ obs.observe(document.body, { childList:true, subtree:true, characterData:true }); faTextify(document.body); };
  if(document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
