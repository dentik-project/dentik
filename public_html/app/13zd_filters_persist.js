/* ======================= ماندن فیلترها ======================= 
   فیلترهای ستونی و مرتب‌سازی جدول‌ها و بازه‌های تاریخ هر صفحه برای هر کاربر (و هر کسب‌وکار) روی همان حالتی که آخرین بار بوده می‌مانند، حتی بعد از بستن و
   باز کردن نرم‌افزار. جست‌وجوی متنی و شمارهٔ صفحه ذخیره نمی‌شود. بازهٔ «سال» همیشه سال مالی جاری است و «ماه» ماه جاری. فقط در همین مرورگر. */
const FP = { done:false, last:'', timer:0 };
const fpKey = () => 'dentik.filters.' + bizUid();
const FP_SKIP_PREFIX = /^(cf_|.*Form$|.*Pick|.*Dlg)/;
function fpCollect(){
  const out = { t:{}, d:{} };
  Object.entries(state.tableStates || {}).forEach(([k, st])=>{
    const f = {}; Object.entries(st.filters || {}).forEach(([c, v])=>{ if(v && v!=='all' && !/^r:[a-z]+::$/.test(v)) f[c] = v; });
    if(Object.keys(f).length || st.sortCol) out.t[k] = { f, s:st.sortCol || null, d:st.sortDir || 'asc' };
  });
  Object.keys(state).filter(k=>/RangeMode$/.test(k)).forEach(k=>{
    const p = k.slice(0, -9); if(FP_SKIP_PREFIX.test(p) || (typeof CAL_OPTS!=='undefined' && CAL_OPTS[p] && CAL_OPTS[p].single)) return;
    const m = state[k]; if(m==='month') out.d[p] = { m }; else if(m==='custom' && state[p+'DateFrom'] && state[p+'DateTo']) out.d[p] = { m, a:state[p+'DateFrom'], b:state[p+'DateTo'] };
  });
  return out;
}
function fpRestore(){
  let o = null; try{ o = JSON.parse(localStorage.getItem(fpKey()) || 'null'); }catch(e){}
  FP.done = true;
  /* فیلترهای ذخیره‌شدهٔ همین کاربر روی سرور (روی هر مرورگر و دستگاه) — اگر بود از همان استفاده می‌شود */
  api('ui_filters_get').then(r=>{ if(r && r.v && r.v!==FP.last){ try{ localStorage.setItem(fpKey(), r.v); }catch(e){} let x = null; try{ x = JSON.parse(r.v); }catch(e){} if(x){ fpApply(x); render(); } } }).catch(()=>{});
  if(o) fpApply(o);
}
function fpApply(o){
  state.tableStates = state.tableStates || {};
  Object.entries(o.t || {}).forEach(([k, x])=>{ const st = getTableState(k); st.filters = Object.assign({}, x.f || {}); if(x.s){ st.sortCol = x.s; st.sortDir = x.d || 'asc'; } });
  const today = getCurrentPersianYMD();
  Object.entries(o.d || {}).forEach(([p, x])=>{
    if(x.m==='month'){ state[p+'RangeMode'] = 'month'; state[p+'DateFrom'] = {year:today.year, month:today.month, day:'۱'}; state[p+'DateTo'] = {year:today.year, month:today.month, day:fmtNum(calendarMonthLength(today.month))}; }
    else if(x.m==='custom' && x.a && x.b){ state[p+'RangeMode'] = 'custom'; state[p+'DateFrom'] = x.a; state[p+'DateTo'] = x.b; }
  });
  FP.last = JSON.stringify(fpCollect());
}
function fpSave(){
  FP.timer = 0; if(!state.authUser) return;
  const s = JSON.stringify(fpCollect()); if(s===FP.last) return; FP.last = s;
  try{ localStorage.setItem(fpKey(), s); }catch(e){}
  api('ui_filters_save', {method:'POST', body:{ v:s }}).catch(()=>{});
}
(function(){
  const base = render;
  render = function(){
    if(!FP.done && state.authUser && !PREVIEW_UID) fpRestore();
    const r = base.apply(this, arguments);
    if(FP.done && !FP.timer) FP.timer = setTimeout(fpSave, 500);
    return r;
  };
})();
