/* ======================= تازه‌شدن خودکار جدول‌ها بعد از هر ذخیره/حذف =======================
   بعضی صفحه‌ها بعد از ویرایش یا حذف فهرستشان را دوباره نمی‌خواندند و تا رفرش کامل کهنه می‌ماندند. حالا بعد از هر نوشتنِ موفق
   (بعد از یک لحظهٔ کوتاه، برای جمع کردن چند ثبت پشت‌سرهم) فهرستِ مربوط به همان نوع داده خودش دوباره خوانده و صفحه رندر می‌شود. */
const AFTER_WRITE = [
  [/^(activities|protocols|custom_forms|checklists|form_links)_/, async()=>{ await loadActivities(); }],
  [/^activity_logs_/, async()=>{ ACTIVITY_LOGS = await loadActivityLogs(); }],
  [/^product_categories_/, async()=>{ await Promise.all([loadProductCategories(), loadProducts()]); }],
  [/^products_/, async()=>{ await loadProducts(); }],
  [/^okr_objectives_/, async()=>{ await loadOkrObjectives(); }],
  [/^okr_krs_/, async()=>{ await loadOkrKrs(); }],
  [/^(meeting_actions_|activity_task_now|task_referral)/, async()=>{ if(typeof REFS!=='undefined') REFS.loaded = false; await loadMeetingActions(); }],
  [/^meetings_/, async()=>{ await loadMeetings(); }],
  [/^business_units_/, async()=>{ await loadBusinessUnits(); }],
  [/^hr_resume_/, async()=>{ if(typeof HRR!=='undefined') HRR.loaded = false; await loadResumes(); }],
  [/^(supplier_profile|purchase_plan)_/, async()=>{ await loadInvData(); }],
  [/^(fin_coa|fin_category)_/, async()=>{ await loadFinData(); }],
  [/^(notes|mk_interactions)_/, async()=>{ if(typeof CRMX!=='undefined'){ CRMX.intsKey = ''; CRMX.notesKey = ''; } }],
];
const AW_TIMERS = {};
function afterWriteRefresh(action){
  const hit = AFTER_WRITE.find(([re])=>re.test(action)); if(!hit) return;
  clearTimeout(AW_TIMERS[hit[0]]);
  AW_TIMERS[hit[0]] = setTimeout(async ()=>{ try{ await hit[1](); }catch(e){} render(); }, 250);
}
