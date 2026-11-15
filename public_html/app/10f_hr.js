/* ======================= منابع انسانی (migration 0014) =======================
   پروندهٔ من (سلف‌سرویس)، کارکنان، چارت سازمانی، حضور و غیاب، مرخصی، مساعده، حقوق، پاداش، تنظیمات.
   - چارت سازمانی: هر سمت یک سمت بالادست (مدیر)، واحد و نقش دارد؛ نقش کاربرِ هر کارمند از سمتش می‌آید (api/hr.php).
     درخواست مرخصی و مساعده به دارندهٔ سمت بالادست می‌رسد (کارتابل در «پروندهٔ من») و هر مدیر زیرمجموعهٔ خودش را می‌بیند.
   - مرخصی استحقاقی: ماهی «leavePerMonth» روز (پیش‌فرض ۲٫۵) از ابتدای سال یا ماه استخدام؛ به سال بعد منتقل نمی‌شود.
   - حقوق ماهانه: حقوق (خالص) + پورسانت (درصد فروش خالص کارشناس) + پاداش − قسط مساعده؛ «تأیید ماه» سند حقوق را در دفتر کل می‌گذارد.
   - پاداش: امتیاز ۰ تا ۱۰۰ از شاخص‌های وزن‌دار؛ مبلغ دوره به نسبت امتیاز تقسیم می‌شود. */
const HR = { loaded:false, loading:false, ready:false, me:0, all:false, pay:false, manage:false, approveAll:false, settings:{}, positions:[], employees:[], attendance:[], leaves:[], advances:[], payroll:[], bonusPeriods:[], bonus:[] };
const HR_CONTRACTS = [['full','تمام‌وقت'],['part','پاره‌وقت'],['project','پروژه‌ای / پیمانکار'],['intern','کارآموزی']];
const HR_WORK = [['onsite','حضوری'],['remote','دورکار'],['hybrid','ترکیبی']];
/* وضعیت همکاری (0021) */
const HR_EMP_STATUS = [['active','در حال همکاری','g'],['probation','دورهٔ آزمایشی','a'],['leave','مرخصی','b'],['terminated','قطع همکاری','n']];
const hrStatusPill = st => { const x = HR_EMP_STATUS.find(s=>s[0]===st) || HR_EMP_STATUS[0]; return stPill(x[1], x[2]); };
const HR_ATT_KINDS = [['present','حاضر'],['remote','دورکاری'],['mission','مأموریت'],['leave','مرخصی'],['absent','غایب']];
const HR_LEAVE_KINDS = [['annual','استحقاقی'],['hourly','ساعتی'],['sick','استعلاجی'],['unpaid','بدون حقوق']];
const HR_STATUS = { pending:['در انتظار','a'], approved:['تأیید شده','g'], rejected:['رد شده','r'] };
const HR_METRICS = [['tasks','تسک‌های انجام‌شده'],['okr','پیشرفت اهداف'],['sales','فروش'],['satisfaction','رضایت مشتری'],['manager','امتیاز مدیر']];
const hrLbl = (L, k) => (L.find(x=>x[0]===k)||[,'—'])[1];
const hrPill = s => stPill((HR_STATUS[s]||HR_STATUS.pending)[0], (HR_STATUS[s]||HR_STATUS.pending)[1]);
const hrQ = v => String(v===null||v===undefined ? '' : v).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
const hrEmp = id => HR.employees.find(e=>e.id===+id);
const hrPos = id => HR.positions.find(p=>p.id===+id);
const hrName = id => (hrEmp(id)||{}).name || '—';
const hrMe = () => hrEmp(HR.me);
const hrJson = (s, d) => { try{ const v = JSON.parse(s||''); return v && typeof v==='object' ? v : d; }catch(e){ return d; } };
const hrMonthIdx = (y, m) => parseFa(y)*12 + MONTHS.indexOf(m);
const hrTime = t => t ? faDigits(t) : '—';
const hrMin = t => { const m = String(t||'').match(/^(\d{1,2}):(\d{2})/); return m ? +m[1]*60 + +m[2] : null; };
const hrDur = m => m===null || m<0 ? '—' : faDigits(`${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}`);
/* ساعت یک روز کاری (برای تبدیل مرخصی ساعتی به روز): از شیفت پیش‌فرض، وگرنه ۸ ساعت */
const hrDayHours = () => { const sh = (HR.shifts||[]).find(x=>x.id===+HR.settings.defaultShiftId), h = sh && hrShiftDayHours(sh, 0) || (sh && sh.week ? sh.week.find(Boolean) : null);
  const a = h ? hrMin(h.s) : null, b = h ? hrMin(h.e) : null; return a!==null && b!==null && b>a ? (b-a)/60 : 8; };

async function loadHrData(){
  try{
    const d = await api('hr_data');
    HR.ready = !!d.ready; HR.me = +d.me||0; HR.all = !!d.all; HR.pay = !!d.pay; HR.manage = !!d.manage; HR.approveAll = !!d.approveAll;
    HR.settings = d.settings || {};
    HR.positions = (d.positions||[]).map(p=>({ id:+p.id, title:p.title||'', parentId:+p.parent_id||0, unitId:+p.unit_id||0, roleId:p.role_id||'', sort:+p.sort_order||0, shiftId:+p.shift_id||0, jobDesc:p.job_desc||'', skillIds:hrIdList(p.skill_ids), protocolIds:hrIdList(p.protocol_ids), strategyIds:hrIdList(p.strategy_ids), learnPath:hrIdList(p.learn_path) }));
    HR.shifts = (d.shifts||[]).map(x=>({ id:+x.id, title:x.title||'', start:x.start_time||'', end:x.end_time||'', grace:+x.grace_min||0, off:+x.is_off===1, color:x.color||'', onHoliday:+x.on_holiday===1, week:(()=>{ try{ const w = JSON.parse(x.week_hours||'null'); return Array.isArray(w) && w.length>=7 ? w.slice(0, 7) : null; }catch(e){ return null; } })(),
      ...(()=>{ try{ const w = JSON.parse(x.week_hours||'null'); return Array.isArray(w) && w.length>=9 ? { holHours:w[7] || null, altAnchor:+w[8] || 0 } : { holHours:null, altAnchor:0 }; }catch(e){ return { holHours:null, altAnchor:0 }; } })() }));
    HR.shiftDays = {}; (d.shiftDays||[]).forEach(x=>{ HR.shiftDays[`${+x.unit_id}:${+x.date_key}`] = +x.shift_id; });
    HR.empWeek = {}; (d.empWeek||[]).forEach(x=>{ (HR.empWeek[+x.employee_id] = HR.empWeek[+x.employee_id] || {})[+x.wd] = { shiftId:+x.shift_id, altId:+x.alt_shift_id||0, anchor:+x.anchor_key||0 }; });
    HR.empDays = {}; (d.empDays||[]).forEach(x=>{ HR.empDays[`${+x.employee_id}:${+x.date_key}`] = +x.shift_id; });
    HR.holidays = {}; (d.holidays||[]).forEach(x=>{ HR.holidays[+x.date_key] = { title:x.title||'تعطیل رسمی', open:+x.is_open===1 }; });
    HR.myIp = d.myIp || '';
    HR.employees = digitsIn(d.employees||[]).map(e=>({ id:+e.id, personId:+e.person_id||0, userId: e.user_id ? String(e.user_id) : '', name:e.full_name||'', positionId:+e.position_id||0,
      nationalId:e.national_id||'', phone:e.phone||'', hireYear:e.hire_year||'', hireMonth:e.hire_month||'', hireDay:e.hire_day||'', contractType:e.contract_type||'full',
      endYear:e.contract_end_year||'', endMonth:e.contract_end_month||'', endDay:e.contract_end_day||'', salary:+e.salary||0, commissionPct:+e.commission_pct||0,
      bankAccount:e.bank_account||'', insuranceNo:e.insurance_no||'', active:+e.active!==0, note:e.note||'', limited:!!e.limited,
      empCode:e.emp_code||'', email:e.email||'', birthYear:e.birth_year||'', birthMonth:e.birth_month||'', birthDay:e.birth_day||'', address:e.address||'', emergency:e.emergency_contact||'',
      workMode:e.work_mode||'onsite', status: e.status || (+e.active!==0 ? 'active' : 'terminated'), leftYear:e.left_year||'', leftMonth:e.left_month||'', leftDay:e.left_day||'', leftReason:e.left_reason||'' }));
    HR.attendance = digitsIn(d.attendance||[]).map(a=>({ id:+a.id, employeeId:+a.employee_id, year:a.year, month:a.month, day:a.day, key:+a.date_key||0, timeIn:a.time_in||'', timeOut:a.time_out||'', kind:a.kind||'present', note:a.note||'', ipIn:a.ip_in||'', ipOut:a.ip_out||'' }));
    HR.leaves = digitsIn(d.leaves||[]).map(l=>({ id:+l.id, employeeId:+l.employee_id, kind:l.kind||'annual', fromYear:l.from_year, fromMonth:l.from_month, fromDay:l.from_day, fromKey:+l.from_key||0,
      toYear:l.to_year, toMonth:l.to_month, toDay:l.to_day, toKey:+l.to_key||0, days:+l.days||0, hours:+l.hours||0, fromTime:l.from_time||'', toTime:l.to_time||'', status:l.status||'pending', note:l.note||'' }));
    HR.advances = digitsIn(d.advances||[]).map(a=>({ id:+a.id, employeeId:+a.employee_id, amount:+a.amount||0, installments:+a.installments||1, year:a.year, month:a.month, status:a.status||'pending', note:a.note||'' }));
    HR.payroll = digitsIn(d.payroll||[]).map(p=>({ year:p.year, month:p.month, employeeId:+p.employee_id, salary:+p.salary||0, commission:+p.commission||0, bonus:+p.bonus||0, advance:+p.advance||0, net:+p.net||0, approved:+p.approved===1, note:p.note||'' }));
    HR.bonusPeriods = digitsIn(d.bonusPeriods||[]).map(b=>({ id:+b.id, title:b.title||'', year:b.year, fromMonth:b.from_month||'', toMonth:b.to_month||'', pool:+b.pool||0, weights:hrJson(b.weights, {}), approved:+b.approved===1 }));
    HR.bonus = (d.bonus||[]).map(b=>({ periodId:+b.period_id, employeeId:+b.employee_id, metrics:hrJson(b.metrics, {}), managerScore: b.manager_score===null ? '' : +b.manager_score, score:+b.score||0, amount:+b.amount||0 }));
  }catch(e){ HR.ready = false; }
  HR.loaded = true;
}
function hrEnsure(){ if(!HR.loaded && !HR.loading && state.authUser){ HR.loading = true; loadHrData().then(()=>{ HR.loading = false; render(); }); } }
async function hrReload(){ await loadHrData(); RPT_MEMO = null; if(FIN.loaded) await loadFinData(); render(); }
/* منو: با دسترسی منابع انسانی، یا برای هر کسی که پروندهٔ کارمندی دارد (پروندهٔ من) */
function hrMenuVisible(){ if(canHrAny()) return true; if(!HR.loaded){ hrEnsure(); return false; } return HR.ready && !!HR.me; }
function hrReady(fn){ hrEnsure(); if(!HR.loaded) return pageShell({ body:'<div class="tf-note tf-keep">در حال دریافت اطلاعات…</div>' });
  if(!HR.ready) return pageShell({ body:'<div class="tf-note tf-keep">بخش منابع انسانی هنوز راه‌اندازی نشده — در «تنظیمات › دیتابیس» به‌روزرسانی 0014 را اجرا کنید.</div>' });
  return fn(); }
/* دادهٔ کمکی: کاربرها و نقش‌ها، واحدها؛ برای حقوق و پاداش: فروش، تسک‌ها، اهداف و نظرسنجی‌ها */
function hrPre(){
  hrEnsure();
  if(!state.hrAuxLoaded && state.authUser){ state.hrAuxLoaded = true; Promise.all([APP_USERS.length ? null : loadUsersAndRoles(), BUSINESS_UNITS.length ? null : loadBusinessUnits()]).then(render); }
  if(perm('payroll.view') && !state.hrPayLoaded){ state.hrPayLoaded = true;
    Promise.all([loadSales(), loadCustomers(), loadMeetingActions(), loadOkrKrs(), loadActivities()]).then(async()=>{ ACTIVITY_LOGS = await loadActivityLogs(); render(); }); }
}

/* ---- چارت: زیرمجموعه و مدیر ---- */
function hrSubPositions(posId){ const out = []; const walk = id => HR.positions.filter(p=>p.parentId===id).forEach(p=>{ if(!out.includes(p.id)){ out.push(p.id); walk(p.id); } }); if(posId) walk(posId); return out; }
function hrMySubordinates(){ const me = hrMe(); if(!me || !me.positionId) return []; const P = hrSubPositions(me.positionId); return HR.employees.filter(e=>P.includes(e.positionId)).map(e=>e.id); }
function hrManagersOf(empId){ const e = hrEmp(empId), p = e && hrPos(e.positionId); if(!p || !p.parentId) return []; return HR.employees.filter(x=>x.positionId===p.parentId && x.active); }
function hrCanDecide(empId){ if(HR.approveAll || HR.manage) return +empId!==HR.me || HR.approveAll; return hrMySubordinates().includes(+empId); }
function hrCanManageEmp(empId){ return HR.manage || HR.approveAll || hrMySubordinates().includes(+empId); }
const hrPosHolders = posId => HR.employees.filter(e=>e.positionId===posId && e.active);
const hrUnitName = id => (BUSINESS_UNITS.find(u=>+u.id===+id)||{}).name || '';
const hrRoleName = id => (ROLES.find(r=>r.id===id)||{}).name || '';
const hrEmpUnit = e => { const p = hrPos(e.positionId); return p ? hrUnitName(p.unitId) : ''; };

/* ---- مرخصی: استحقاق تا پایان سال (نه تا امروز)، استعلاجی جدا، و کسر تأخیر و تعجیل از مرخصی ----
   • استحقاق = ماهی leavePerMonth روز برای همهٔ ماه‌های باقی‌ماندهٔ سال (از ابتدای سال یا ماه استخدام تا اسفند)؛ به سال بعد منتقل نمی‌شود.
   • استعلاجی (قانون کار): سالی sickPerYear روز (پیش‌فرض ۳)، جدا از استحقاقی و بی‌ارتباط با آن.
   • تأخیر ورود و تعجیل خروج (دقیقه) از ابتدای سال تا امروز جمع و به‌عنوان «کسر کار بابت تأخیرات» از مانده استحقاقی کم می‌شود. */
function hrEarly(a){ if(a.kind!=='present' || !a.timeOut) return 0; const sh = hrShiftFor(a.employeeId, a.key); if(sh.off) return 0; const e = hrMin(sh.end), o = hrMin(a.timeOut); return e!==null && o!==null && o < e - (sh.grace||0) ? e - o : 0; }
const hrLateEarly = a => hrLate(a) + hrEarly(a);
function hrLeaveBalance(e){
  const t = getCurrentPersianYMD(), y = parseFa(t.year), per = +(String(HR.settings.leavePerMonth||'2.5').replace(/[^\d.]/g,''))||0, sickPer = hrSickPerYear();
  const cm = MONTHS.indexOf(t.month) + 1;
  let start = 1;
  if(e.hireYear && parseFa(e.hireYear) > y) start = 13;
  else if(e.hireYear && parseFa(e.hireYear)===y) start = Math.max(1, MONTHS.indexOf(e.hireMonth)+1);
  const earned = Math.max(0, 12 - start + 1) * per, earnedToDate = Math.max(0, cm - start + 1) * per;
  const mine = HR.leaves.filter(l=>l.employeeId===e.id && l.status==='approved' && parseFa(l.fromYear)===y);
  const used = mine.filter(l=>['annual','hourly'].includes(l.kind)).reduce((s, l)=>s + (l.kind==='hourly' ? hrLeaveMin(l)/60/hrDayHours() : l.days), 0);
  const sickUsed = mine.filter(l=>l.kind==='sick').reduce((s, l)=>s + (+l.days||0), 0);
  const att = HR.attendance.filter(a=>a.employeeId===e.id && parseFa(a.year)===y);
  const lateMin = att.reduce((s, a)=>s + hrLate(a), 0), earlyMin = att.reduce((s, a)=>s + hrEarly(a), 0), lateDays = (lateMin + earlyMin) / 60 / hrDayHours();
  return { earned, earnedToDate, used, lateMin, earlyMin, lateDays, left:earned - used - lateDays, sickEarned:sickPer, sickUsed, sickLeft:sickPer - sickUsed };
}
const hrSickPerYear = () => { const v = String(HR.settings.sickPerYear||'').replace(/[^\d.]/g,''); return v==='' ? 3 : (+v||0); };
const hrDays = v => (Math.round(v*10)/10).toLocaleString('fa-IR');
/* مرخصی همه‌جا به شکل «روز و ساعت و دقیقه» نشان داده می‌شود (طول هر روز = ساعت کاری شیفت پیش‌فرض)؛ ساعتی‌ها دقیقه به دقیقه از مانده کم می‌شوند */
function hrDurMin(min){
  const neg = min < -0.5, t = Math.round(Math.abs(min)), dm = Math.round(hrDayHours() * 60) || 480;
  const d = Math.floor(t / dm), h = Math.floor((t % dm) / 60), m = t % 60, parts = [];
  if(d) parts.push(`${fmtNum(d)} روز`); if(h) parts.push(`${fmtNum(h)} ساعت`); if(m) parts.push(`${fmtNum(m)} دقیقه`);
  return (neg && parts.length ? 'منفی ' : '') + (parts.join(' و ') || '۰');
}
const hrDurDays = d => hrDurMin(d * hrDayHours() * 60);
const hrDurHours = h => hrDurMin(h * 60);
/* دقیقهٔ یک مرخصی ساعتی: از ساعت شروع و پایان (دقیق)، وگرنه از عدد ساعت */
function hrLeaveMin(l){ const a = hrLvMin(l.fromTime), b = hrLvMin(l.toTime); return a!==null && b!==null && b>a ? b - a : Math.round((+l.hours||0) * 60); }
/* تعداد روزهای بین دو تاریخ (شامل هر دو) */
function hrDayIndex(y, m, d){ const mi = MONTHS.indexOf(m); let n = 0; for(let i=0; i<mi; i++) n += i<6 ? 31 : 30; return parseFa(y)*365 + n + parseFa(d); }

/* ---- فروش خالص کارشناس (پس از تخفیف، بدون مالیات، منهای برگشت) در بازهٔ ماه‌ها ---- */
function hrNetSales(userId, y, fromM, toM){
  if(!userId) return 0;
  const a = hrMonthIdx(y, fromM), b = hrMonthIdx(y, toM||fromM);
  return SALES.filter(s=>s.docType!=='proforma' && String(s.ownerId)===String(userId)).filter(s=>{ const k = hrMonthIdx(s.year, s.month); return k>=a && k<=b; })
    .reduce((t, s)=>{ const m = saleSums(saleItemsFor(s.id), saleCfgOf(s)); return t + m.gross - m.disc; }, 0);
}
/* قسط مساعده‌های تأییدشده در یک ماه (آخرین قسط باقی‌مانده را می‌گیرد) */
function hrAdvanceDue(empId, y, m){
  const k = hrMonthIdx(y, m);
  return HR.advances.filter(a=>a.employeeId===+empId && a.status==='approved').reduce((t, a)=>{
    const i = k - hrMonthIdx(a.year, a.month), n = Math.max(1, a.installments), q = Math.floor(a.amount / n);
    return t + (i<0 || i>=n ? 0 : i===n-1 ? a.amount - q*(n-1) : q); }, 0);
}
const hrBonusDue = (empId, y, m) => HR.bonusPeriods.filter(p=>p.approved && parseFa(p.year)===parseFa(y) && p.toMonth===m)
  .reduce((t, p)=>t + HR.bonus.filter(b=>b.periodId===p.id && b.employeeId===+empId).reduce((s, b)=>s + b.amount, 0), 0);

/* ======================= تب‌ها ======================= */
function setHrTab(t){ state.hrTab = t; render(); }
function setHrMeTab(t){ state.hrMeTab = t; render(); }
const hrSubTabs = (tabs, cur, setter) => { if(HUB_CTX && tabs.length > 1) HUB_CTX.subTabs = stdTabsHtml(tabs, cur, setter); };

/* ---- پروندهٔ من ---- */
function hrMeHtml(){
  const me = hrMe(), inbox = hrInbox();
  const tabs = [...(me ? [['requests','درخواست‌ها'],['attendance','حضور'],['bonus','پاداش']] : []), ...(inbox.length || hrMySubordinates().length || HR.approveAll ? [['inbox','کارتابل تأیید']] : [])];
  if(!tabs.length) return pageShell({ body:'<div class="tf-note tf-keep">پروندهٔ کارمندی شما هنوز ثبت نشده است؛ مدیر منابع انسانی باید در «کارمندان» کاربر شما را به پرونده‌تان وصل کند.</div>' });
  let tab = state.hrMeTab; if(!tabs.some(t=>t[0]===tab)) tab = tabs[0][0];
  hrSubTabs(tabs, tab, 'setHrMeTab');
  const t = getCurrentPersianYMD(), today = me ? HR.attendance.find(a=>a.employeeId===me.id && a.key===finKey(t.year, t.month, t.day)) : null;
  const bal = me ? hrLeaveBalance(me) : null, slip = me ? HR.payroll.filter(p=>p.employeeId===me.id && p.approved).sort((a,b)=>hrMonthIdx(b.year,b.month)-hrMonthIdx(a.year,a.month))[0] : null;
  const kpis = me ? `<div class="db-kpis hr-kpis">${dbKpi('مانده مرخصی (تا پایان سال)', hrDurDays(bal.left), `از ${hrDurDays(bal.earned)} استحقاق سال${bal.lateDays ? ` · کسر تأخیرات ${hrDurDays(bal.lateDays)}` : ''}`)}${dbKpi('مانده استعلاجی', hrDurDays(bal.sickLeft), `از ${hrDurDays(bal.sickEarned)} در سال`)}${dbKpi('ورود امروز', hrTime(today && today.timeIn), today && today.timeOut ? `خروج ${hrTime(today.timeOut)}` : '')}${dbKpi('آخرین فیش', slip ? fmtMoney(slip.net) : '—', slip ? `${slip.month} ${slip.year}` : '')}${dbKpi('کارتابل', fmtNum(inbox.length), 'درخواست در انتظار تأیید شما')}</div>` : '';
  const punch = me ? (!today ? `<button class="btn" onclick="hrPunch()">ثبت ورود</button>` : !today.timeOut ? `<button class="btn" onclick="hrPunch()">ثبت خروج</button>` : '') : '';
  const tools = me && tab!=='inbox' ? `<div class="dt-right">${punch}<button class="btn secondary" onclick="hrOpen('leave','new')">درخواست مرخصی</button><button class="btn secondary" onclick="hrOpen('advance','new')">درخواست مساعده</button></div>` : '';
  let body = '';
  if(tab==='requests') body = hrRequestsTable('hrMyReq', hrRequestsOf([me.id]), false);
  else if(tab==='inbox') body = hrRequestsTable('hrInbox', inbox, true);
  else if(tab==='attendance') body = hrAttendanceTable('hrMyAtt', HR.attendance.filter(a=>a.employeeId===me.id), false);
  else if(tab==='payslips') body = hrPayslipsTable(me);
  else body = hrMyBonusTable(me);
  return pageShell({ title:'پروندهٔ من', tools, body:kpis + body });
}
async function hrPunch(){
  try{ const r = await api('hr_punch', {method:'POST', body:{}}); await loadHrData(); showToast(`ساعت ${faDigits(r.time)} ثبت شد`); render(); }
  catch(e){ alert(e.message||'خطا'); }
}
/* درخواست‌های مرخصی و مساعده در یک فهرست */
function hrRequestsOf(empIds){
  return HR.leaves.filter(l=>empIds.includes(l.employeeId)).map(l=>({ type:'leave', r:l, key:l.fromKey, emp:l.employeeId }))
    .concat(HR.advances.filter(a=>empIds.includes(a.employeeId)).map(a=>({ type:'advance', r:a, key:hrMonthIdx(a.year, a.month)*100, emp:a.employeeId })));
}
function hrInbox(){
  const ids = HR.approveAll || HR.manage ? HR.employees.map(e=>e.id) : hrMySubordinates();
  return hrRequestsOf(ids).filter(x=>x.r.status==='pending' && hrCanDecide(x.emp));
}
function hrReqDesc(x){
  const r = x.r;
  if(x.type==='advance') return `${fmtMoney(r.amount)} تومان در ${fmtNum(r.installments)} قسط از ${r.month} ${r.year}`;
  const d = fmtDateShort(r.fromDay, r.fromMonth, r.fromYear), d2 = r.toKey!==r.fromKey ? ` تا ${fmtDateShort(r.toDay, r.toMonth, r.toYear)}` : '';
  return `${d}${d2} — ${r.kind==='hourly' ? `${r.fromTime && r.toTime ? `${faDigits(r.fromTime)} تا ${faDigits(r.toTime)} — ` : ''}${hrDurMin(hrLeaveMin(r))}` : `${hrDays(r.days)} روز`}`;
}
const hrDecideBtns = x => `<span class="hr-acts"><button type="button" class="btn small" onclick="event.stopPropagation();hrDecide('${x.type}',${x.r.id},'approved')">تأیید</button><button type="button" class="btn secondary small" onclick="event.stopPropagation();hrDecide('${x.type}',${x.r.id},'rejected')">رد</button></span>`;
function hrRequestsTable(key, list, decide){
  const cols = [
    { id:'emp', label:'کارمند', strong:true, filter:true, sort:x=>hrName(x.emp), text:x=>hrName(x.emp), cell:x=>hrName(x.emp) },
    { id:'type', label:'درخواست', filter:true, sort:x=>x.type, text:x=>x.type==='advance' ? 'مساعده' : 'مرخصی '+hrLbl(HR_LEAVE_KINDS, x.r.kind), cell:x=>x.type==='advance' ? 'مساعده' : 'مرخصی '+hrLbl(HR_LEAVE_KINDS, x.r.kind) },
    { id:'desc', label:'شرح', align:'right', sort:x=>x.key, text:hrReqDesc, cell:hrReqDesc },
    { id:'note', label:'توضیح', align:'right', ellipsis:true, text:x=>x.r.note, cell:x=>x.r.note||'—' },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['pending','در انتظار'],['approved','تأیید شده'],['rejected','رد شده']], match:(x,v)=>x.r.status===v, sort:x=>x.r.status, text:x=>(HR_STATUS[x.r.status]||[''])[0],
      cell:x=> decide && x.r.status==='pending' ? hrDecideBtns(x) : hrPill(x.r.status) },
  ];
  if(key==='hrMyReq') cols.shift();
  return dentikTable(key, { cols, list:list.slice().sort((a,b)=>b.key-a.key), emptyText: decide ? 'درخواستی در انتظار تأیید شما نیست' : 'درخواستی ثبت نشده', rowClick:x=>`hrOpen('${x.type}',${x.r.id})` });
}
async function hrDecide(type, id, status){
  try{ await api('hr_request_decide', {method:'POST', body:{ type, id, status }}); await hrReload(); showToast(status==='approved' ? 'تأیید شد' : 'رد شد'); }
  catch(e){ alert(e.message||'خطا'); }
}
function hrPayslipsTable(me){
  const list = HR.payroll.filter(p=>p.employeeId===me.id && p.approved);
  const money = (id, label, f) => ({ id, label, sort:f, text:f, cell:r=>fmtMoney(f(r)), total:L=>fmtMoney(L.reduce((s,r)=>s+f(r), 0)) });
  return dentikTable('hrSlips', { cols:[
    { id:'month', label:'ماه', strong:true, sort:p=>hrMonthIdx(p.year, p.month), text:p=>`${p.month} ${p.year}`, cell:p=>`${p.month} ${p.year}` },
    money('salary', 'حقوق', p=>p.salary), money('commission', 'پورسانت', p=>p.commission), money('bonus', 'پاداش', p=>p.bonus), money('advance', 'کسر مساعده', p=>p.advance), money('net', 'خالص دریافتی', p=>p.net),
  ], list:list.sort((a,b)=>hrMonthIdx(b.year,b.month)-hrMonthIdx(a.year,a.month)), totals:true, emptyText:'فیش حقوقی تأییدشده‌ای ندارید' });
}
function hrMyBonusTable(me){
  const list = HR.bonus.filter(b=>b.employeeId===me.id).map(b=>({ b, p:HR.bonusPeriods.find(p=>p.id===b.periodId) })).filter(x=>x.p && x.p.approved);
  return dentikTable('hrMyBonus', { cols:[
    { id:'title', label:'دوره', strong:true, sort:x=>x.p.title, text:x=>x.p.title, cell:x=>x.p.title },
    { id:'range', label:'بازه', sort:x=>hrMonthIdx(x.p.year, x.p.fromMonth), text:x=>`${x.p.fromMonth} تا ${x.p.toMonth} ${x.p.year}`, cell:x=>`${x.p.fromMonth} تا ${x.p.toMonth} ${x.p.year}` },
    { id:'score', label:'امتیاز', sort:x=>x.b.score, text:x=>x.b.score, cell:x=>hrDays(x.b.score) },
    { id:'amount', label:'پاداش', sort:x=>x.b.amount, text:x=>x.b.amount, cell:x=>fmtMoney(x.b.amount), total:L=>fmtMoney(L.reduce((s,x)=>s+x.b.amount, 0)) },
  ], list, totals:true, emptyText:'پاداشی ثبت نشده' });
}

/* ---- کارکنان ---- */
function hrEmployeesHtml(){
  const pay = HR.pay;
  const userOf = e => APP_USERS.find(u=>u.id===e.userId);
  const d = (y, m, dd) => y ? fmtDateShort(dd, m, y) : '';
  const cols = [
    { id:'code', label:'کد پرسنلی', width:90, sort:e=>+e.empCode||0, text:e=>e.empCode, cell:e=>e.empCode ? `<span class="num">${faDigits(e.empCode)}</span>` : '—' },
    { id:'name', label:'نام و نام‌خانوادگی', strong:true, align:'right', sort:e=>e.name, text:e=>e.name, cell:e=>e.name },
    { id:'position', label:'عنوان شغلی', filter:true, sort:e=>(hrPos(e.positionId)||{}).title||'', text:e=>(hrPos(e.positionId)||{}).title||'', cell:e=>(hrPos(e.positionId)||{}).title||'—' },
    { id:'unit', label:'واحد', filter:true, sort:hrEmpUnit, text:hrEmpUnit, cell:e=>hrEmpUnit(e)||'—' },
    { id:'manager', label:'مدیر مستقیم', defaultHidden:true, sort:e=>hrManagersOf(e.id).map(m=>m.name).join('، '), text:e=>hrManagersOf(e.id).map(m=>m.name).join('، '), cell:e=>hrManagersOf(e.id).map(m=>m.name).join('، ')||'—' },
    { id:'contract', label:'نوع همکاری', filter:true, sort:e=>e.contractType, text:e=>hrLbl(HR_CONTRACTS, e.contractType), cell:e=>hrLbl(HR_CONTRACTS, e.contractType) },
    { id:'work', label:'محل کار', filter:true, sort:e=>e.workMode, text:e=>hrLbl(HR_WORK, e.workMode), cell:e=>hrLbl(HR_WORK, e.workMode) },
    { id:'status', label:'وضعیت', filter:'select', options:[['current','در حال همکاری (همه)'],['all','همه'], ...HR_EMP_STATUS.map(x=>[x[0], x[1]])],
      match:(e,v)=> v==='current' ? e.status!=='terminated' : e.status===v, sort:e=>HR_EMP_STATUS.findIndex(x=>x[0]===e.status), text:e=>hrLbl(HR_EMP_STATUS, e.status), cell:e=>hrStatusPill(e.status) },
    { id:'hire', label:'تاریخ شروع', sort:e=>e.hireYear ? finKey(e.hireYear, e.hireMonth, e.hireDay) : 0, text:e=>d(e.hireYear, e.hireMonth, e.hireDay), cell:e=>d(e.hireYear, e.hireMonth, e.hireDay)||'—' },
    { id:'left', label:'پایان همکاری', defaultHidden:true, sort:e=>e.leftYear ? finKey(e.leftYear, e.leftMonth, e.leftDay) : 0, text:e=>d(e.leftYear, e.leftMonth, e.leftDay), cell:e=>d(e.leftYear, e.leftMonth, e.leftDay)||'—' },
    { id:'user', label:'کاربر نرم‌افزار', sort:e=>e.userId, text:e=>(userOf(e)||{}).username||'', cell:e=>userOf(e) ? `<span class="num">${userOf(e).username}</span> <span class="fin-dim">${hrRoleName(userOf(e).roleId)||''}</span>` : '—' },
    { id:'phone', label:'موبایل', defaultHidden:true, sort:e=>e.phone, text:e=>e.phone, cell:e=>e.phone ? faDigits(e.phone) : '—' },
    { id:'leave', label:'مانده مرخصی تا پایان سال', defaultHidden:true, sort:e=>hrLeaveBalance(e).left, text:e=>hrDurDays(hrLeaveBalance(e).left), cell:e=>hrDurDays(hrLeaveBalance(e).left) },
    { id:'sickLeft', label:'مانده استعلاجی', defaultHidden:true, sort:e=>hrLeaveBalance(e).sickLeft, text:e=>hrDurDays(hrLeaveBalance(e).sickLeft), cell:e=>hrDurDays(hrLeaveBalance(e).sickLeft) },
    { id:'lateDed', label:'کسر کار بابت تأخیرات', defaultHidden:true, sort:e=>hrLeaveBalance(e).lateDays, text:e=>hrLeaveBalance(e).lateDays ? hrDurDays(hrLeaveBalance(e).lateDays) : '', cell:e=>hrLeaveBalance(e).lateDays ? hrDurDays(hrLeaveBalance(e).lateDays) : '—' },
  ];
  const st = getTableState('hrEmployees'); if(st.filters.status===undefined) st.filters.status = 'current';
  const list = HR.employees.filter(e=>!e.limited);
  return pageShell({ title:'کارمندان', tableKey:'hrEmployees', tools:`${dtSearchBoxHtml('hrEmployees', cols)}${HR.manage ? `<button class="btn" onclick="hrOpen('emp','new')">+ کارمند</button>` : ''}`,
    body: dentikTable('hrEmployees', { cols, list, totals:pay, emptyText:'کارمندی با این فیلتر نیست', rowClick: HR.manage ? e=>`hrOpen('emp',${e.id})` : null }) });
}

/* ---- چارت سازمانی: درخت سمت‌ها ---- */
function hrChartHtml(){
  const ed = HR.manage;
  /* چارت درختی: هر سمت یک کادر (عنوان، دارندگان، واحد، نقش) و زیرمجموعه‌ها زیرش با خطوط اتصال */
  /* سمتی که کارمند ندارد در چارت نمی‌آید (فقط در فهرست سمت‌هاست)؛ زیرمجموعه‌هایش به نزدیک‌ترین سمت بالاتر که دارنده دارد وصل می‌شوند */
  const kidsOf = (p, seen) => HR.positions.filter(x=>x.parentId===p.id).sort((a, b)=>a.sort-b.sort || a.id-b.id).flatMap(k=>{
    if(seen.has(k.id)) return []; seen.add(k.id);
    return hrPosHolders(k.id).length ? [k] : kidsOf(k, seen);
  });
  const node = (p, seen) => {
    const holders = hrPosHolders(p.id), kids = kidsOf(p, seen);
    return `<li><div class="oc-box" ${ed ? `onclick="hrOpen('pos',${p.id})"` : ''}>
        <div class="oc-t">${p.title}</div>
        <div class="oc-n">${holders.map(h=>h.name).join('<br>')}</div>
        <div class="oc-m">${[hrUnitName(p.unitId), p.roleId ? hrRoleName(p.roleId) : ''].filter(Boolean).join(' · ')}</div>
        ${ed ? `<button type="button" class="oc-add" title="افزودن زیرمجموعه" onclick="event.stopPropagation();hrOpen('pos','new',${p.id})">+</button>` : ''}
      </div>${kids.length ? `<ul>${kids.map(k=>node(k, seen)).join('')}</ul>` : ''}</li>`;
  };
  const seen = new Set();
  const topRaw = HR.positions.filter(p=>!p.parentId || !hrPos(p.parentId)).sort((a, b)=>a.sort-b.sort || a.id-b.id);
  const roots = topRaw.flatMap(r=>{ if(seen.has(r.id)) return []; seen.add(r.id); return hrPosHolders(r.id).length ? [r] : kidsOf(r, seen); });
  return pageShell({ title:'چارت سازمانی', tools: ed ? `<button class="btn" onclick="hrOpen('pos','new',0)">+ سمت</button>` : '', body:`
    ${roots.length ? `<div class="card oc-wrap"><ul class="oc">${roots.map(r=>node(r, seen)).join('')}</ul></div>` : '<div class="tf-note tf-keep">هنوز سمتی تعریف نشده — با «+ سمت» از بالاترین سمت (مثلاً مدیرعامل) شروع کنید.</div>'}
    <div class="tf-note">هر سمت زیر سمت مدیرش می‌آید. کارمندِ هر سمت نقش (دسترسی‌های) همان سمت را می‌گیرد و درخواست‌هایش برای دارندهٔ سمت بالادست می‌رود؛ هر مدیر کارمندان زیرمجموعهٔ خود را می‌بیند.</div>` });
}

/* ---- حضور و غیاب ---- */
function hrYM(prefix){ const t = getCurrentPersianYMD(); return { year: state[prefix+'Year'] || t.year, month: state[prefix+'Month'] || t.month }; }
/* انتخاب ماه و سال در یک دکمه (مثل بازهٔ زمانی بقیهٔ جدول‌ها): «مهر ۱۴۰۵ ▾» → سال‌ها و دوازده ماه */
const hrYMTools = prefix => ymPickHtml(prefix);
function ymPickHtml(prefix){
  const ym = hrYM(prefix), open = state.ymOpen===prefix, id = 'ym-'+prefix;
  const chev = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="m6 9 6 6 6-6"/></svg>';
  return `<div class="dt-right ym-pick"><button type="button" id="${id}" class="pg-ctl ym-btn ${open?'on':''}" onclick="event.stopPropagation();state.ymOpen=state.ymOpen==='${prefix}'?null:'${prefix}';render()">${ICO.calendar||''}<span>${ym.month} ${faDigits(ym.year)}</span>${chev}</button>
    ${open ? `<div class="row-menu-panel ym-pop" data-btn-id="${id}" style="visibility:hidden" onclick="event.stopPropagation()">
      <div class="ym-years">${YEARS.slice(-5).map(y=>`<button type="button" class="${String(y)===String(ym.year)?'on':''}" onclick="state.${prefix}Year='${y}';render()">${faDigits(y)}</button>`).join('')}</div>
      <div class="ym-months">${MONTHS.map(m=>`<button type="button" class="${m===ym.month?'on':''}" onclick="state.${prefix}Year='${ym.year}';state.${prefix}Month='${m}';state.ymOpen=null;render()">${m}</button>`).join('')}</div>
      <button type="button" class="ym-today" onclick="state.${prefix}Year=null;state.${prefix}Month=null;state.ymOpen=null;render()">این ماه</button></div>` : ''}</div>`;
}
DT_RIGHT_SELECTS.push('hrAttYear', 'hrAttMonth', 'hrPayYear', 'hrPayMonth', 'hrRepYear');
/* تأخیر: ورود بعد از شروع شیفت همان روز (بعد از دقیقه‌های ارفاق) — شیفت از تقویم واحد، شیفت سمت، یا ساعت کاری کلی */
function hrLate(a){ if(a.kind!=='present' || !a.timeIn) return 0; const sh = hrShiftFor(a.employeeId, a.key); if(sh.off) return 0; const s = hrMin(sh.start), i = hrMin(a.timeIn); return s!==null && i!==null && i > s + (sh.grace||0) ? i - s : 0; }
function hrAttendanceTable(key, list, withEmp){
  const cols = [
    { id:'date', label:'تاریخ', sort:a=>a.key, text:a=>fmtDateShort(a.day, a.month, a.year), cell:a=>fmtDateShort(a.day, a.month, a.year) },
    ...(withEmp ? [{ id:'emp', label:'کارمند', strong:true, filter:true, sort:a=>hrName(a.employeeId), text:a=>hrName(a.employeeId), cell:a=>hrName(a.employeeId) }] : []),
    { id:'kind', label:'وضعیت', filter:true, sort:a=>a.kind, text:a=>hrLbl(HR_ATT_KINDS, a.kind), cell:a=>stPill(hrLbl(HR_ATT_KINDS, a.kind), a.kind==='absent' ? 'r' : a.kind==='present' ? 'g' : 'b') },
    { id:'in', label:'ورود', sort:a=>a.timeIn, text:a=>a.timeIn, cell:a=>hrTime(a.timeIn) },
    { id:'out', label:'خروج', sort:a=>a.timeOut, text:a=>a.timeOut, cell:a=>hrTime(a.timeOut) },
    { id:'dur', label:'کارکرد', sort:a=>(hrMin(a.timeOut)||0)-(hrMin(a.timeIn)||0), text:a=>'', cell:a=>a.timeIn && a.timeOut ? hrDur(hrMin(a.timeOut)-hrMin(a.timeIn)) : '—',
      total:L=>hrDur(L.reduce((s,a)=>s + (a.timeIn && a.timeOut ? Math.max(0, hrMin(a.timeOut)-hrMin(a.timeIn)) : 0), 0)) },
    { id:'late', label:'تأخیر', sort:hrLate, text:hrLate, cell:a=>hrLate(a) ? `<span class="fin-a-payment">${hrDur(hrLate(a))}</span>` : '—', total:L=>hrDur(L.reduce((s,a)=>s+hrLate(a), 0)) },
    { id:'note', label:'توضیح', align:'right', ellipsis:true, text:a=>a.note, cell:a=>a.note||'—' },
  ];
  return dentikTable(key, { cols, list:list.slice().sort((a,b)=>b.key-a.key || hrName(a.employeeId).localeCompare(hrName(b.employeeId), 'fa')), totals:true, emptyText:'حضوری ثبت نشده',
    rowClick:a=>hrCanManageEmp(a.employeeId) ? `hrOpen('att',${a.id})` : null });
}
function hrAttendanceHtml(){
  const ym = hrYM('hrAtt'), list = HR.attendance.filter(a=>parseFa(a.year)===parseFa(ym.year) && a.month===ym.month);
  const canAdd = HR.manage || HR.approveAll || hrMySubordinates().length;
  return pageShell({ title:'حضور و غیاب', tools:`${hrYMTools('hrAtt')}${canAdd ? `<button class="btn" onclick="hrOpen('att','new')">+ حضور</button>` : ''}`, body: hrAttendanceTable('hrAtt', list, true) });
}

/* ---- مرخصی و مساعده (همهٔ کارکنانی که کاربر می‌بیند) ---- */
function hrLeavesHtml(){
  const ids = HR.employees.filter(e=>!e.limited).map(e=>e.id);
  const list = hrRequestsOf(ids).filter(x=>x.type==='leave');
  const bal = HR.employees.filter(e=>!e.limited && e.active);
  return pageShell({ title:'مرخصی', tools:`<button class="btn" onclick="hrOpen('leave','new')">+ مرخصی</button>`, body: hrRequestsTable('hrLeaves', list, true) +
    `<div class="tf-note">استحقاق مرخصی ماهی ${hrDays(+(HR.settings.leavePerMonth||2.5))} روز است و مانده تا پایان سال حساب می‌شود (به سال بعد منتقل نمی‌شود). مرخصی استعلاجی سالی ${hrDays(hrSickPerYear())} روز و جدا از استحقاقی است؛ تأخیر ورود و تعجیل خروج از استحقاقی کسر می‌شود. مانده هر نفر در «کارمندان» آمده است (${fmtNum(bal.length)} نفر فعال).</div>` });
}
function hrAdvancesHtml(){
  const ids = HR.employees.filter(e=>!e.limited).map(e=>e.id);
  const list = hrRequestsOf(ids).filter(x=>x.type==='advance');
  return pageShell({ title:'مساعده', tools:`<button class="btn" onclick="hrOpen('advance','new')">+ مساعده</button>`, body: hrRequestsTable('hrAdvances', list, true) +
    `<div class="tf-note">مساعدهٔ تأییدشده را از «مالی › پرداخت» با سرفصل «مساعدهٔ کارکنان» و نام کارمند پرداخت کنید؛ اقساط از ماه شروع خودکار از حقوق کسر می‌شود.</div>` });
}

/* ---- حقوق ماهانه ---- */
function hrPayRowsAuto(ym){
  return HR.employees.filter(e=>e.active && !e.limited).map(e=>{
    const sales = hrNetSales(e.userId, ym.year, ym.month), commission = Math.round(sales * e.commissionPct / 100);
    return { employeeId:e.id, salary:e.salary, commission, bonus:hrBonusDue(e.id, ym.year, ym.month), advance:hrAdvanceDue(e.id, ym.year, ym.month), note:'', sales };
  });
}
function hrPayRows(ym){
  const saved = HR.payroll.filter(p=>parseFa(p.year)===parseFa(ym.year) && p.month===ym.month);
  const auto = hrPayRowsAuto(ym);
  if(!saved.length) return { rows:auto, saved:false, approved:false };
  const rows = saved.map(p=>Object.assign({}, p, { sales:(auto.find(a=>a.employeeId===p.employeeId)||{}).sales||0 }));
  if(!saved.every(p=>p.approved)) auto.filter(a=>!rows.some(r=>r.employeeId===a.employeeId)).forEach(a=>rows.push(a));
  return { rows, saved:true, approved:saved.every(p=>p.approved) };
}
function hrPayrollHtml(){
  const ym = hrYM('hrPay'), P = hrPayRows(ym), ro = P.approved || !HR.pay;
  const net = r => (+r.salary||0) + (+r.commission||0) + (+r.bonus||0) - (+r.advance||0);
  const inp = (r, f) => ro ? fmtMoney(r[f]) : `<input id="hrp-${r.employeeId}-${f}" class="inv-in num" data-no-value-restore inputmode="numeric" value="${r[f] ? moneyIn(r[f]) : ''}" placeholder="۰" onclick="event.stopPropagation()" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';hrPayRecalc(${r.employeeId})"/>`;
  const money = (id, label, f) => ({ id, label, money:true, sort:r=>r[f], text:r=>r[f], cell:r=>inp(r, f), total:L=>`<span id="hrp-sum-${f}">${fmtMoney(L.reduce((s,r)=>s+(+r[f]||0), 0))}</span>` });
  const cols = [
    { id:'emp', label:'کارمند', strong:true, filter:true, sort:r=>hrName(r.employeeId), text:r=>hrName(r.employeeId), cell:r=>hrName(r.employeeId) },
    { id:'unit', label:'واحد', filter:true, sort:r=>hrEmpUnit(hrEmp(r.employeeId)||{}), text:r=>hrEmpUnit(hrEmp(r.employeeId)||{}), cell:r=>hrEmpUnit(hrEmp(r.employeeId)||{})||'—' },
    { id:'sales', label:'فروش خالص ماه', sort:r=>r.sales, text:r=>r.sales, money:true, cell:r=>r.sales ? fmtMoney(r.sales) : '—' },
    money('salary', 'حقوق', 'salary'), money('commission', 'پورسانت', 'commission'), money('bonus', 'پاداش', 'bonus'), money('advance', 'کسر مساعده', 'advance'),
    { id:'net', label:'خالص پرداختی', sort:net, text:net, cell:r=>`<b id="hrp-${r.employeeId}-net" class="num">${fmtMoney(net(r))}</b>`, total:L=>`<b id="hrp-sum-net">${fmtMoney(L.reduce((s,r)=>s+net(r), 0))}</b>` },
  ];
  state.hrPayIds = P.rows.map(r=>r.employeeId);
  const btns = !HR.pay ? '' : P.approved ? `<div class="dt-right">${stPill('تأیید و در حسابداری ثبت شده','g')}<button class="btn secondary" onclick="hrPayApprove(false)">لغو تأیید</button></div>`
    : `<div class="dt-right">${P.saved ? stPill('پیش‌نویس','a') : ''}<button class="btn secondary" onclick="hrPayRecompute()">محاسبهٔ دوباره</button><button class="btn secondary" onclick="hrPaySave(false)">ثبت</button><button class="btn" onclick="hrPayApprove(true)">تأیید ماه</button></div>`;
  return pageShell({ title:'حقوق', tools:`${hrYMTools('hrPay')}${btns}`, body: dentikTable('hrPayroll', { cols, list:P.rows, totals:true, paging:false, emptyText:'کارمند فعالی ثبت نشده' }) +
    `<div class="tf-note">پورسانت = فروش خالص کارشناس در ماه (پس از تخفیف، بدون مالیات، منهای برگشت) × درصد پورسانت پرونده. پاداشِ دوره‌های تأییدشده در ماه پایان دوره و قسط مساعده‌های تأییدشده خودکار می‌آیند و قابل اصلاح‌اند. با «تأیید ماه» سند حقوق (هزینهٔ حقوق، پورسانت و پاداش در برابر حقوق پرداختنی هر نفر) در دفتر کل ثبت می‌شود؛ پرداخت را از «مالی › پرداخت» به نام کارمند و بدون سرفصل ثبت کنید تا حقوق پرداختنی‌اش تسویه شود.</div>` });
}
function hrPayRead(id){ const g = f => document.getElementById(`hrp-${id}-${f}`); return g('salary') ? { employeeId:id, salary:moneyOut(g('salary').value), commission:moneyOut(g('commission').value), bonus:moneyOut(g('bonus').value), advance:moneyOut(g('advance').value) } : null; }
function hrPayRecalc(id){
  const r = hrPayRead(id); if(!r) return;
  const el = document.getElementById(`hrp-${id}-net`); if(el) el.textContent = fmtMoney(r.salary + r.commission + r.bonus - r.advance);
  const rows = (state.hrPayIds||[]).map(hrPayRead).filter(Boolean);
  ['salary','commission','bonus','advance'].forEach(f=>{ const s = document.getElementById(`hrp-sum-${f}`); if(s) s.textContent = fmtMoney(rows.reduce((t,x)=>t+x[f], 0)); });
  const sn = document.getElementById('hrp-sum-net'); if(sn) sn.textContent = fmtMoney(rows.reduce((t,x)=>t+x.salary+x.commission+x.bonus-x.advance, 0));
}
async function hrPaySave(approved, rows){
  const ym = hrYM('hrPay');
  rows = rows || (state.hrPayIds||[]).map(hrPayRead).filter(Boolean);
  if(!rows.length){ const P = hrPayRows(ym); rows = P.rows; }
  try{ await api('hr_payroll_save', {method:'POST', body:{ year:ym.year, month:ym.month, approved, rows }}); await hrReload(); showToast(approved ? 'حقوق ماه تأیید و در حسابداری ثبت شد' : 'ثبت شد'); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function hrPayApprove(on){
  const ym = hrYM('hrPay');
  if(on && !await dkConfirm(`حقوق ${ym.month} ${ym.year} تأیید و سندش در حسابداری ثبت شود؟`)) return;
  if(!on){ if(!await dkConfirm('تأیید این ماه لغو و سند حقوقش از دفتر کل برداشته شود؟')) return; hrPaySave(false, HR.payroll.filter(p=>parseFa(p.year)===parseFa(ym.year) && p.month===ym.month)); return; }
  hrPaySave(true);
}
async function hrPayRecompute(){
  if(!await dkConfirm('مبلغ‌های این ماه از روی پرونده‌ها، فروش، پاداش و مساعده دوباره محاسبه شود؟ (اصلاح‌های دستی این ماه کنار گذاشته می‌شود)')) return;
  hrPaySave(false, hrPayRowsAuto(hrYM('hrPay')));
}

/* ---- پاداش ---- */
function hrDefaultWeights(){ const w = hrJson(HR.settings.bonusWeights, null) || { tasks:25, okr:20, sales:25, satisfaction:10, manager:20 }; return Object.assign({ tasks:0, okr:0, sales:0, satisfaction:0, manager:0 }, w); }
/* شاخص‌های خودکار یک کارمند در بازهٔ دوره (۰ تا ۱۰۰؛ null = دادهٔ کافی نیست) */
function hrMetricsOf(e, y, fromM, toM){
  const a = hrMonthIdx(y, fromM), b = hrMonthIdx(y, toM), inR = (yy, mm) => { const k = hrMonthIdx(yy, mm); return k>=a && k<=b; };
  const uid = e.userId;
  const due = uid ? MEETING_ACTIONS.filter(t=>t.ownerId===uid).map(t=>{ const r = taskRangeEnd(t); return r ? { t, y:r.year, m:r.month } : t.schYear ? { t, y:t.schYear, m:t.schMonth } : null; }).filter(x=>x && inR(x.y, x.m)) : [];
  const tasks = due.length ? Math.round(due.filter(x=>x.t.status==='done').length / due.length * 100) : null;
  const krs = uid ? OKR_KRS.filter(k=>k.ownerId===uid) : [];
  const okr = krs.length ? Math.round(krs.reduce((s,k)=>s + computeKrProgress(k.baseline, k.target, k.current), 0) / krs.length) : null;
  let sv = [];
  try{ sv = typeof surveyRows==='function' && uid ? surveyRows().filter(r=>r.score!==null && ((r.sale && String(r.sale.ownerId)===uid) || r.expert===(APP_USERS.find(u=>u.id===uid)||{}).fullName) && r.y && inR(r.y, r.m)) : []; }catch(err){ sv = []; }
  const satisfaction = sv.length ? Math.round(sv.reduce((s,r)=>s+r.score, 0) / sv.length / 5 * 100) : null;
  return { tasks, okr, salesAmount: uid ? hrNetSales(uid, y, fromM, toM) : 0, satisfaction };
}
/* امتیاز: میانگین وزن‌دار شاخص‌های دارای داده (وزن شاخص بی‌داده میان بقیه پخش می‌شود) */
function hrScore(m, w){
  let s = 0, tw = 0;
  HR_METRICS.forEach(([k])=>{ const v = m[k]; if(v===null || v===undefined || v==='') return; s += (+w[k]||0) * +v; tw += (+w[k]||0); });
  return tw ? Math.round(s / tw * 10) / 10 : 0;
}
function hrBonusHtml(){
  const cols = [
    { id:'title', label:'دوره', strong:true, filter:true, sort:p=>p.title, text:p=>p.title, cell:p=>p.title },
    { id:'range', label:'بازه', sort:p=>hrMonthIdx(p.year, p.fromMonth), text:p=>`${p.fromMonth} تا ${p.toMonth} ${p.year}`, cell:p=>`${p.fromMonth} تا ${p.toMonth} ${p.year}` },
    { id:'n', label:'نفرات', sort:p=>HR.bonus.filter(b=>b.periodId===p.id).length, text:p=>HR.bonus.filter(b=>b.periodId===p.id).length, cell:p=>fmtNum(HR.bonus.filter(b=>b.periodId===p.id).length) },
    { id:'pool', label:'مبلغ دوره', sort:p=>p.pool, text:p=>p.pool, money:true, cell:p=>fmtMoney(p.pool), total:L=>fmtMoney(L.reduce((s,p)=>s+p.pool, 0)) },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['on','تأیید شده'],['off','پیش‌نویس']], match:(p,v)=>v==='on' ? p.approved : !p.approved, sort:p=>p.approved?1:0, text:p=>p.approved ? 'تأیید شده' : 'پیش‌نویس', cell:p=>p.approved ? stPill('تأیید شده','g') : stPill('پیش‌نویس','a') },
  ];
  return pageShell({ title:'پاداش', tools:`<button class="btn" onclick="hrOpen('bonus','new')">+ دوره</button>`, body: dentikTable('hrBonus', { cols, list:HR.bonusPeriods, totals:true, emptyText:'دوره‌ای ثبت نشده', rowClick:p=>`hrOpen('bonus',${p.id})` }) +
    `<div class="tf-note">امتیاز هر نفر (۰ تا ۱۰۰) میانگین وزن‌دار شاخص‌هاست: درصد تسک‌های انجام‌شدهٔ دوره، پیشرفت نتایج کلیدی، فروش (نسبت به بیشترین فروش)، رضایت مشتریان نظرسنجی‌ها و امتیاز مدیر. وزن شاخصی که برای کسی داده ندارد میان بقیه پخش می‌شود. مبلغ دوره به نسبت امتیازها تقسیم می‌شود و پس از تأیید در حقوقِ ماه پایان دوره می‌آید.</div>` });
}

/* ---- تنظیمات ---- */
function hrSettingsHtml(){
  const s = HR.settings, w = hrDefaultWeights();
  return pageShell({ title:'تنظیمات منابع انسانی', body:`
    <div class="card card-pad hr-settings" style="max-width:860px">
      <div class="st-sec"><div class="st-h">مرخصی و شیفت</div>
        <div class="st-d">ساعت کاری فقط از شیفت‌ها می‌آید؛ ورود بعد از شروع شیفت همان روز تأخیر حساب می‌شود.</div>
        <div class="st-grid"><div class="field"><label>مرخصی استحقاقی هر ماه (روز)</label><input id="hrs-leave" class="num" value="${hrQ(faDigits(s.leavePerMonth||'2.5'))}" oninput="faDigitsInput(this)"/></div>
          <div class="field"><label>مرخصی استعلاجی هر سال (روز)</label><input id="hrs-sick" class="num" value="${hrQ(faDigits(s.sickPerYear!==undefined && s.sickPerYear!=='' ? s.sickPerYear : '3'))}" oninput="faDigitsInput(this)"/></div>
          <div class="field"><label>شیفت پیش‌فرض</label>${hrSel('hrs-defshift', [['', '— انتخاب شیفت —']].concat((HR.shifts||[]).filter(x=>!x.off).map(x=>[x.id, hrShiftLabel(x)])), s.defaultShiftId||'')}</div></div>
        <div class="st-d" style="margin:8px 0 0">شیفت پیش‌فرض برای کسی است که الگوی هفتگی و شیفت سمت ندارد.</div></div>
      <div class="st-sec"><div class="st-h">ورود و خروج</div>
        <div class="st-d">آی‌پی اینترنت شرکت؛ هر خط یکی: آی‌پی دقیق (۵.۱۲۰.۳۳.۱۰)، بلوک (۵.۱۲۰.۳۳.۰/۲۴ یا بلوک IPv6 با /۶۴)، با ستاره (۵.۱۲۰.۳۳.*) یا نام دامنهٔ DDNS شرکت. اگر آی‌پی اینترنت شرکت مدام عوض می‌شود، «پذیرش شبکهٔ هم‌بلوک» را روشن کنید یا از DDNS استفاده کنید.</div>
        <div class="field"><label>آی‌پی اینترنت شرکت</label><div class="st-inline"><textarea id="hrs-ips" class="num" style="height:44px;min-height:44px;direction:ltr;text-align:left" placeholder="مثلاً 5.120.33.10">${hrQ(String(s.officeIps||'').split(/[\s,،]+/).filter(Boolean).join('\n'))}</textarea>
          <button type="button" class="btn secondary" style="white-space:nowrap" onclick="hrAddMyIp()">+ آی‌پی همین الان</button></div></div>
        <label class="ts-row" style="margin:12px 0 0 !important"><input type="checkbox" id="hrs-iploose" ${s.ipLoose==='1' ? 'checked' : ''}/><span>پذیرش شبکهٔ هم‌بلوک: با تغییر جزئی آی‌پی اینترنت (آخرین بخش IPv4، یا جابه‌جایی IPv6) ورود و خروج رد نشود</span></label>
        <label class="ts-row" style="margin:12px 0 0 !important"><input type="checkbox" id="hrs-iprestrict" ${s.ipRestrict==='1' ? 'checked' : ''}/><span>کارمندان «حضوری» فقط از همین اینترنت ورود و خروج بزنند (دورکار و ترکیبی از هر جا؛ بیرون از شرکت «دورکاری» ثبت می‌شود)</span></label></div>
      <div class="st-sec"><div class="st-h">وزن شاخص‌های پاداش</div>
        <div class="st-d">پیش‌فرض دوره‌های تازهٔ پاداش؛ جمعشان لازم نیست ۱۰۰ باشد.</div>
        <div class="st-grid st-5">${HR_METRICS.map(([k,l])=>`<div class="field"><label>${l}</label><input id="hrs-w-${k}" class="num" inputmode="numeric" value="${faDigits(w[k]||0)}" oninput="faDigitsInput(this)"/></div>`).join('')}</div></div>
      <div class="st-foot"><button class="btn" onclick="hrSettingsSave()">ثبت</button></div>
    </div>
    ` });
}
async function hrSettingsSave(){
  const v = id => toLatinDigits((document.getElementById(id)||{}).value||'').trim();
  const bonusWeights = {}; HR_METRICS.forEach(([k])=>{ bonusWeights[k] = +v('hrs-w-'+k)||0; });
  const officeIps = v('hrs-ips').split(/[\s,،]+/).filter(Boolean).join(','), ipRestrict = (document.getElementById('hrs-iprestrict')||{}).checked ? '1' : '', ipLoose = (document.getElementById('hrs-iploose')||{}).checked ? '1' : '';
  if(ipRestrict && !officeIps){ alert('برای محدود کردن ورود و خروج، اول آی‌پی اینترنت شرکت را وارد کنید.'); return; }
  try{ await api('hr_settings_save', {method:'POST', body:{ leavePerMonth:v('hrs-leave'), sickPerYear:v('hrs-sick'), defaultShiftId:v('hrs-defshift'), bonusWeights, officeIps, ipRestrict, ipLoose }}); await loadHrData(); showToast('ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}

/* ======================= فرم‌ها ======================= */
function hrOpen(type, id, extra){ sfForgetInputs('hrClose'); state.hrEmpStatus = undefined; state.hrEmpUser = undefined; ['hrf','hrfh','hrfe','hrff','hrft','hrfb','hrfl'].forEach(c=>{ state[c+'CalPick'] = null; state[c+'CalCleared'] = false; }); state.hrForm = { type, id: id==='new' ? 'new' : +id, extra }; state.hrBonusRows = null; state.hrBonusHead = null; render(); }
function hrClose(){ state.hrPosDraft = null; state.hrpPick = null; state.hrEmpStatus = undefined; state.hrEmpUser = undefined; state.hrForm = null; state.hrBonusRows = null; state.hrBonusHead = null; render(); }
const hrSel = (id, opts, cur, extra) => `<select id="${id}" ${extra||''}>${opts.map(([k,l])=>`<option value="${hrQ(k)}" ${String(k)===String(cur) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
const hrV = id => (document.getElementById(id)||{}).value || '';
const hrCal = ctx => ({ year:hrV(`cal-date-year-${ctx}`), month:hrV(`cal-date-month-${ctx}`), day:hrV(`cal-date-day-${ctx}`) });
function hrEmpOptions(ids){ return HR.employees.filter(e=>!e.limited && (!ids || ids.includes(e.id))).map(e=>[e.id, e.name]); }
function hrFormHtml(){
  const f = state.hrForm; if(!f || !HR.loaded) return '';
  const isEdit = f.id!=='new';
  if(f.type==='emp') return hrEmpForm(isEdit ? hrEmp(f.id) : null);
  if(f.type==='pos') return hrPosForm(isEdit ? hrPos(f.id) : null, f.extra);
  if(f.type==='att') return hrAttForm(isEdit ? HR.attendance.find(a=>a.id===f.id) : null);
  if(f.type==='leave') return hrLeaveForm(isEdit ? HR.leaves.find(a=>a.id===f.id) : null);
  if(f.type==='advance') return hrAdvanceForm(isEdit ? HR.advances.find(a=>a.id===f.id) : null);
  if(f.type==='bonus') return hrBonusForm(isEdit ? HR.bonusPeriods.find(a=>a.id===f.id) : null);
  return '';
}
function hrEmpForm(e){
  if(state.hrForm.id!=='new' && !e){ state.hrForm = null; return ''; }
  const used = HR.employees.filter(x=>x.userId && (!e || x.id!==e.id) && x.active).map(x=>x.userId);
  const isAdmin = !!state.authUser && (state.authUser.roleId==='admin' || perm('user.create'));
  const users = [['', '— بدون دسترسی —']].concat(APP_USERS.filter(u=>!used.includes(u.id)).map(u=>[u.id, `${u.fullName} (${u.username})`])).concat(isAdmin ? [['__new', '+ ساختن کاربر تازه برای این کارمند']] : []);
  const pos = [['', '— بدون سمت —']].concat(HR.positions.map(p=>[p.id, p.title + (hrPosHolders(p.id).filter(h=>!e || h.id!==e.id).length ? ' (دارای کارمند)' : '')]));
  const p = e && hrPos(e.positionId);
  const st = state.hrEmpStatus || (e ? e.status : 'active'), nu = state.hrEmpUser!==undefined ? state.hrEmpUser : (e ? e.userId : '');
  const h = t => `<div class="hr-sec">${t}</div>`;
  return stdFormHtml({ formKey:'hrEmployee', recordId: e ? e.id : null, entity:'کارمند', isEdit:!!e, name: e ? e.name : '', width:680, noPrint:true, onSave:'hrSaveEmp()', onClose:'hrClose', body:`
    ${h('مشخصات فردی')}
    <div class="sf-row"><div class="field"><label>نام</label><input id="hre-fname" value="${hrQ(nameSplit(e && e.name)[0])}"/></div><div class="field"><label>نام‌خانوادگی</label><input id="hre-lname" value="${hrQ(nameSplit(e && e.name)[1])}"/></div></div>
    <div class="sf-row">
      <div class="field" style="max-width:140px"><label>کد پرسنلی</label><input id="hre-code" class="num" value="${hrQ(e && faDigits(e.empCode))}" placeholder="${faDigits(nextEmpCode())}" oninput="faDigitsInput(this)"/></div></div>
    <div class="sf-row"><div class="field"><label>کد ملی</label><input id="hre-nid" class="num" value="${hrQ(e && faDigits(e.nationalId))}" oninput="faDigitsInput(this)"/></div>
      <div class="field"><label>تاریخ تولد</label>${calendarPopupHtml('hrfb', e ? e.birthYear : '', e ? e.birthMonth : '', e ? e.birthDay : '')}</div></div>
    <div class="sf-row"><div class="field"><label>موبایل</label><input id="hre-phone" class="num" value="${hrQ(e && faDigits(e.phone))}" oninput="faDigitsInput(this)"/></div>
      <div class="field"><label>ایمیل</label><input id="hre-email" dir="ltr" value="${hrQ(e && e.email)}"/></div></div>
    <div class="sf-row"><div class="field"><label>آدرس</label><input id="hre-addr" value="${hrQ(e && e.address)}"/></div>
      <div class="field"><label>تماس اضطراری</label><input id="hre-emg" value="${hrQ(e && e.emergency)}" placeholder="نام و شماره"/></div></div>
    ${h('شغل و همکاری')}
    <div class="sf-row"><div class="field"><label>عنوان شغلی (سمت در چارت)</label>${hrSel('hre-pos', pos, e ? e.positionId||'' : '')}</div>
      <div class="field"><label>واحد · مدیر مستقیم</label><div class="tf-static">${e ? [hrEmpUnit(e), hrManagersOf(e.id).map(m=>m.name).join('، ')].filter(Boolean).join(' · ') || '—' : '—'}</div></div></div>
    <div class="sf-row"><div class="field"><label>نوع همکاری</label>${hrSel('hre-ct', HR_CONTRACTS, e ? e.contractType : 'full')}</div>
      <div class="field"><label>محل کار</label>${hrSel('hre-work', HR_WORK, e ? e.workMode : 'onsite')}</div>
      <div class="field"><label>وضعیت</label>${hrSel('hre-status', HR_EMP_STATUS.map(x=>[x[0], x[1]]), st, `onchange="state.hrEmpStatus=this.value;render()"`)}</div></div>
    <div class="sf-row"><div class="field"><label>تاریخ شروع همکاری</label>${calendarPopupHtml('hrfh', e ? e.hireYear : '', e ? e.hireMonth : '', e ? e.hireDay : '')}</div>
      <div class="field"><label>پایان قرارداد</label>${calendarPopupHtml('hrfe', e ? e.endYear : '', e ? e.endMonth : '', e ? e.endDay : '')}</div></div>
    ${st==='terminated' ? `<div class="sf-row"><div class="field"><label>تاریخ پایان همکاری</label>${calendarPopupHtml('hrfl', e ? e.leftYear : '', e ? e.leftMonth : '', e ? e.leftDay : '')}</div>
      <div class="field"><label>دلیل پایان همکاری</label><input id="hre-leftr" value="${hrQ(e && e.leftReason)}"/></div></div>` : ''}
    ${h('دسترسی به نرم‌افزار')}
    <div class="sf-row"><div class="field"><label>کاربر نرم‌افزار</label>${hrSel('hre-user', users, nu, `onchange="state.hrEmpUser=this.value;render()"`)}</div>
      <div class="field"><label>نقش (از سمت)</label><div class="tf-static">${p && p.roleId ? hrRoleName(p.roleId)||p.roleId : '—'}</div></div></div>
    ${nu ? `<div class="de-hint" style="margin:-4px 0 8px">نام کاربری ورود همان <b>شمارهٔ موبایل</b> همین کارمند است (فیلد تلفن)؛ با عوض کردن تلفن، نام کاربری هم عوض می‌شود.</div>` : ''}
    ${nu==='__new' ? `<div class="sf-row">
      <div class="field"><label>رمز عبور</label><input id="hre-pw" type="password" dir="ltr" autocomplete="new-password"/></div>
      ${p && p.roleId ? '' : `<div class="field"><label>نقش</label>${hrSel('hre-role', [['','— انتخاب —']].concat(ROLES.map(r=>[r.id, r.name])), '')}</div>`}</div>` : ''}
    <div class="field"><label>توضیح</label><textarea id="hre-note" rows="2">${hrQ(e && e.note)}</textarea></div>` });
}
async function hrSaveEmp(){
  const f = state.hrForm, e = f.id!=='new' ? hrEmp(f.id) : null;
  const name = (hrV('hre-fname').trim() + ' ' + hrV('hre-lname').trim()).trim(); if(!name){ alert('نام کارمند را وارد کنید.'); return; }
  const h = hrCal('hrfh'), c = hrCal('hrfe'), b = hrCal('hrfb'), l = document.getElementById('cal-date-day-hrfl') ? hrCal('hrfl') : { day:'' };
  const userSel = hrV('hre-user');
  const body = { id: e ? e.id : 0, fullName:name, userId: userSel==='__new' ? '' : userSel, positionId:hrV('hre-pos'), nationalId:hrV('hre-nid'), phone:hrV('hre-phone'),
    hireYear:h.day ? h.year : '', hireMonth:h.day ? h.month : '', hireDay:h.day, contractType:hrV('hre-ct'), contractEndYear:c.day ? c.year : '', contractEndMonth:c.day ? c.month : '', contractEndDay:c.day,
    salary: document.getElementById('hre-salary') ? moneyOut(hrV('hre-salary')) : (e ? e.salary : 0), commissionPct: document.getElementById('hre-pct') ? toLatinDigits(hrV('hre-pct')) : (e ? e.commissionPct : 0),
    bankAccount: document.getElementById('hre-bank') ? hrV('hre-bank') : (e ? e.bankAccount : ''), insuranceNo: document.getElementById('hre-ins') ? hrV('hre-ins') : (e ? e.insuranceNo : ''),
    status:hrV('hre-status'), active: hrV('hre-status')!=='terminated', note:hrV('hre-note'),
    empCode:toLatinDigits(hrV('hre-code')), email:hrV('hre-email'), address:hrV('hre-addr'), emergencyContact:hrV('hre-emg'), workMode:hrV('hre-work'),
    birthYear:b.day ? b.year : '', birthMonth:b.day ? b.month : '', birthDay:b.day, leftYear:l.day ? l.year : '', leftMonth:l.day ? l.month : '', leftDay:l.day, leftReason:hrV('hre-leftr') };
  if(userSel==='__new') body.newUser = { password:hrV('hre-pw'), roleId:hrV('hre-role') };
  try{ await api('hr_employee_save', {method:'POST', body}); SF_DIRTY.hrClose = false; state.hrForm = null; state.hrEmpStatus = undefined; state.hrEmpUser = undefined; await hrReload(); loadCustomers().then(render); if(body.userId || body.newUser) loadUsersAndRoles().then(render); showToast(body.newUser ? 'ثبت شد و کاربر ساخته شد' : 'ثبت شد'); return true; }
  catch(err){ alert(err.message||'خطا در ثبت'); }
}
function hrPosForm(p, parentId){
  if(state.hrForm.id!=='new' && !p){ state.hrForm = null; return ''; }
  const bad = p ? [p.id].concat(hrSubPositions(p.id)) : [];
  const parents = [['', '— بالاترین سمت —']].concat(HR.positions.filter(x=>!bad.includes(x.id)).map(x=>[x.id, x.title]));
  const units = [['', '—']].concat(BUSINESS_UNITS.map(u=>[u.id, u.name])), roles = [['', '— بدون تغییر نقش —']].concat(ROLES.map(r=>[r.id, r.name]));
  const holders = p ? hrPosHolders(p.id) : [];
  return stdFormHtml({ entity:'سمت', isEdit:!!p, name: p ? p.title : '', width:640, noPrint:true, onSave:'hrSavePos()', onClose:'hrClose', onDelete: p ? `hrDeletePos(${p.id})` : null, body:`
    <div class="field"><label>عنوان سمت</label><input id="hrp-title" value="${hrQ(p && p.title)}" placeholder="مثلاً مدیر فروش، کارشناس فروش"/></div>
    <div class="sf-row"><div class="field"><label>سمت بالادست (مدیر)</label>${hrSel('hrp-parent', parents, p ? p.parentId||'' : parentId||'')}</div>
      <div class="field"><label>واحد</label>${hrSel('hrp-unit', units, p ? p.unitId||'' : (parentId && hrPos(parentId) ? hrPos(parentId).unitId||'' : ''))}</div></div>
    <div class="sf-row"><div class="field"><label>نقش (دسترسی‌ها)</label>${hrSel('hrp-role', roles, p ? p.roleId : '')}</div>
      <div class="field"><label>شیفت ثابت</label>${hrSel('hrp-shift', [['', '— شیفت پیش‌فرض —']].concat((HR.shifts||[]).map(x=>[x.id, hrShiftLabel(x)])), p ? p.shiftId||'' : '')}</div></div>
    ${p ? `<div class="field"><label>کارمند این سمت</label><div class="tf-static">${holders.length ? holders.map(h=>h.name).join('، ') : '—'}</div></div>` : ''}
    <div class="de-hint" style="margin:-6px 0 4px">نقش کاربرِ کارمندانی که روی این سمت‌اند خودکار همین نقش می‌شود.</div>
    ${hrPosLearnHtml(p, HR.manage ? '' : 'disabled')}` });
}
async function hrSavePos(){
  const f = state.hrForm, title = hrV('hrp-title').trim(); if(!title){ alert('عنوان سمت را وارد کنید.'); return; }
  try{ const r = await api('hr_position_save', {method:'POST', body:Object.assign({ id: f.id==='new' ? 0 : f.id, title, parentId:hrV('hrp-parent'), unitId:hrV('hrp-unit'), roleId:hrV('hrp-role') }, hrPosLearnBody())});
    state.hrPosDraft = null;
    if(document.getElementById('hrp-shift')) await api('hr_position_shift', {method:'POST', body:{ id: f.id==='new' ? (r && r.id) : f.id, shiftId:hrV('hrp-shift') }}).catch(()=>{});
    SF_DIRTY.hrClose = false; state.hrForm = null; await hrReload(); loadUsersAndRoles().then(render); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function hrDeletePos(id){
  if(!await dkConfirm('این سمت حذف شود؟')) return;
  try{ await api('hr_position_delete', {method:'POST', body:{id}}); SF_DIRTY.hrClose = false; hrClose(); await hrReload(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
function hrAttForm(a){
  if(state.hrForm.id!=='new' && !a){ state.hrForm = null; return ''; }
  const t = getCurrentPersianYMD(), d = a || t;
  const ids = HR.manage || HR.approveAll ? null : hrMySubordinates();
  return stdFormHtml({ formKey:'hrAttendance', recordId: a ? a.id : null, entity:'حضور', isEdit:!!a, name: a ? hrName(a.employeeId) : '', width:520, noPrint:true, onSave:'hrSaveAtt()', onClose:'hrClose', onDelete: a ? `hrDeleteAtt(${a.id})` : null, body:`
    <div class="sf-row"><div class="field"><label>کارمند</label>${hrSel('hra-emp', hrEmpOptions(ids), a ? a.employeeId : '')}</div>
      <div class="field"><label>تاریخ</label>${calendarPopupHtml('hrf', d.year, d.month, d.day)}</div></div>
    <div class="sf-row"><div class="field"><label>وضعیت</label>${hrSel('hra-kind', HR_ATT_KINDS, a ? a.kind : 'present')}</div>
      <div class="field"><label>ورود</label><input id="hra-in" class="num" value="${hrQ(a && faDigits(a.timeIn))}" placeholder="۰۸:۰۰" oninput="faDigitsInput(this)"/></div>
      <div class="field"><label>خروج</label><input id="hra-out" class="num" value="${hrQ(a && faDigits(a.timeOut))}" placeholder="۱۷:۰۰" oninput="faDigitsInput(this)"/></div></div>
    <div class="field"><label>توضیح</label><input id="hra-note" value="${hrQ(a && a.note)}"/></div>` });
}
async function hrSaveAtt(){
  const f = state.hrForm, d = hrCal('hrf'); if(!d.day){ alert('تاریخ را انتخاب کنید.'); return; }
  if(!hrV('hra-emp')){ alert('کارمند را انتخاب کنید.'); return; }
  try{ await api('hr_attendance_save', {method:'POST', body:{ id: f.id==='new' ? 0 : f.id, employeeId:hrV('hra-emp'), year:d.year, month:d.month, day:d.day, kind:hrV('hra-kind'), timeIn:toLatinDigits(hrV('hra-in')), timeOut:toLatinDigits(hrV('hra-out')), note:hrV('hra-note') }});
    SF_DIRTY.hrClose = false; state.hrForm = null; await loadHrData(); showToast('ثبت شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function hrDeleteAtt(id){
  if(!await dkConfirm('این ردیف حضور حذف شود؟')) return;
  try{ await api('hr_attendance_delete', {method:'POST', body:{id}}); SF_DIRTY.hrClose = false; hrClose(); await loadHrData(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* درخواست: خودِ کارمند برای خودش؛ مدیر یا منابع انسانی برای زیرمجموعه */
function hrReqEmpOptions(cur){
  const ids = HR.manage || HR.approveAll ? null : [HR.me].concat(hrMySubordinates());
  const o = hrEmpOptions(ids);
  return o.length ? o : [[cur||'', hrName(cur)]];
}
function hrReqReadOnly(r){ if(!r) return false; if(r.status==='pending') return !(r.employeeId===HR.me || hrCanManageEmp(r.employeeId)); return !hrCanManageEmp(r.employeeId) || r.employeeId===HR.me && !HR.approveAll; }
function hrReqDecideHtml(type, r){
  if(!r) return '';
  const can = hrCanDecide(r.employeeId);
  const mgr = hrManagersOf(r.employeeId).map(m=>m.name).join('، ');
  return `<div class="field"><label>وضعیت</label><div class="tf-static">${hrPill(r.status)}${can ? ` <span class="hr-acts">${r.status!=='approved' ? `<button type="button" class="btn small" onclick="hrDecide('${type}',${r.id},'approved');hrClose()">تأیید</button>` : ''}${r.status!=='rejected' ? `<button type="button" class="btn secondary small" onclick="hrDecide('${type}',${r.id},'rejected');hrClose()">رد</button>` : ''}</span>` : ''}${mgr && r.status==='pending' ? ` <span class="fin-dim">— بررسی با ${mgr}</span>` : ''}</div></div>`;
}
function hrLeaveForm(l){
  if(state.hrForm.id!=='new' && !l){ state.hrForm = null; return ''; }
  const t = getCurrentPersianYMD(), ro = hrReqReadOnly(l), emp = l ? l.employeeId : HR.me;
  const e = hrEmp(emp), bal = e && !e.limited ? hrLeaveBalance(e) : null;
  return stdFormHtml({ formKey:'hrLeave', recordId: l ? l.id : null, entity:'مرخصی', isEdit:!!l, name: l ? hrName(l.employeeId) : '', width:560, noPrint:true, readOnly:ro, onSave: ro ? null : 'hrSaveLeave()', onClose:'hrClose', onDelete: l && !ro ? `hrDeleteReq('leave',${l.id})` : null, body:`
    <div class="sf-row"><div class="field"><label>کارمند</label>${hrSel('hrl-emp', hrReqEmpOptions(emp), emp, ro ? 'disabled' : '')}</div>
      <div class="field"><label>نوع مرخصی</label>${hrSel('hrl-kind', HR_LEAVE_KINDS, l ? l.kind : 'annual', ro ? 'disabled' : 'onchange="hrLeaveKind()"')}</div></div>
    ${(()=>{ const kEl = document.getElementById('hrl-kind'), curKind = kEl && state.hrForm && state.hrForm.kindTouched ? kEl.value : (l ? l.kind : 'annual'), hourly = curKind==='hourly', hid = 'style="display:none"';
      const dEl = document.getElementById('hrl-from'), eEl = document.getElementById('hrl-to'), liveH = dEl && eEl ? hrLeaveSpan() : 0;
      /* مرخصی ساعتی: یک تاریخ و بازهٔ ساعت (از … تا …)؛ تعداد ساعت خودکار. روزانه: از تاریخ تا تاریخ */
      return `<div class="sf-row"><div class="field"><label class="hrl-days-l" ${hourly ? hid : ''}>از تاریخ</label><label class="hrl-hours-l" ${hourly ? '' : hid}>تاریخ</label>${calendarPopupHtml('hrff', l ? l.fromYear : t.year, l ? l.fromMonth : t.month, l ? l.fromDay : t.day)}</div>
        <div class="field hrl-days" ${hourly ? hid : ''}><label>تا تاریخ</label>${calendarPopupHtml('hrft', l ? l.toYear : t.year, l ? l.toMonth : t.month, l ? l.toDay : t.day)}</div></div>
      <div class="sf-row hrl-hours" ${hourly ? '' : hid}><div class="field"><label>از ساعت</label><input id="hrl-from" type="time" value="${hrQ(l && l.fromTime)}" oninput="hrLeaveHours()" ${ro ? 'disabled' : ''}/></div>
        <div class="field"><label>تا ساعت</label><input id="hrl-to" type="time" value="${hrQ(l && l.toTime)}" oninput="hrLeaveHours()" ${ro ? 'disabled' : ''}/></div>
        <div class="field"><label>مدت</label><div class="tf-static" id="hrl-dur">${liveH ? hrDurHours(liveH) : l && l.hours ? hrDurMin(hrLeaveMin(l)) : '—'}</div></div></div>
      <div class="sf-row"><div class="field hrl-days" ${hourly ? hid : ''}><label>تعداد روز</label><input id="hrl-days" class="num" value="${l && l.days ? faDigits(l.days) : ''}" placeholder="خودکار از تاریخ‌ها" oninput="faDigitsInput(this)" ${ro ? 'disabled' : ''}/></div>
        <div class="field"><label>${curKind==='sick' ? 'مانده استعلاجی (تا پایان سال)' : 'مانده مرخصی استحقاقی (تا پایان سال)'}</label><div class="tf-static" id="hrl-bal" data-annual="${bal ? hrQ(hrDurDays(bal.left)) : '—'}" data-sick="${bal ? hrQ(hrDurDays(bal.sickLeft)) : '—'}">${bal ? hrDurDays(curKind==='sick' ? bal.sickLeft : bal.left) : '—'}</div></div></div>
      ${bal && bal.lateDays && curKind!=='sick' ? `<div class="de-hint" id="hrl-late-hint">از استحقاق، ${hrDurDays(bal.lateDays)} بابت تأخیر ورود و تعجیل خروج کسر شده است.</div>` : ''}`; })()}
    <div class="field"><label>توضیح</label><input id="hrl-note" value="${hrQ(l && l.note)}" ${ro ? 'disabled' : ''}/></div>
    ${hrReqDecideHtml('leave', l)}` });
}
function hrLeaveKind(){ if(state.hrForm) state.hrForm.kindTouched = true; { const bEl = document.getElementById('hrl-bal'); if(bEl){ const sk = hrV('hrl-kind')==='sick'; bEl.textContent = sk ? bEl.dataset.sick : bEl.dataset.annual; if(bEl.previousElementSibling) bEl.previousElementSibling.textContent = sk ? 'مانده استعلاجی (تا پایان سال)' : 'مانده مرخصی استحقاقی (تا پایان سال)'; const hint = document.getElementById('hrl-late-hint'); if(hint) hint.style.display = sk ? 'none' : ''; } } const h = hrV('hrl-kind')==='hourly'; document.querySelectorAll('.hrl-hours, .hrl-hours-l').forEach(x=>x.style.display = h ? '' : 'none'); document.querySelectorAll('.hrl-days, .hrl-days-l').forEach(x=>x.style.display = h ? 'none' : ''); }
const hrLvMin = t => { const m = String(toLatinDigits(t||'')).match(/^(\d{1,2}):(\d{2})/); return m ? +m[1]*60 + +m[2] : null; };
function hrLeaveSpan(){ const a = hrLvMin(hrV('hrl-from')), b = hrLvMin(hrV('hrl-to')); return a===null || b===null || b<=a ? 0 : Math.round((b - a) / 60 * 100) / 100; }
function hrLeaveHours(){ const h = hrLeaveSpan(), el = document.getElementById('hrl-dur'); if(el) el.textContent = h ? hrDurHours(h) : '—'; }
async function hrSaveLeave(){
  const f = state.hrForm, a = hrCal('hrff'), b = hrCal('hrft'); if(!a.day){ alert('تاریخ شروع را انتخاب کنید.'); return; }
  const kind = hrV('hrl-kind'), to = kind==='hourly' ? a : (b.day ? b : a);
  let days = +toLatinDigits(hrV('hrl-days'))||0;
  if(kind!=='hourly' && !days) days = Math.max(1, hrDayIndex(to.year, to.month, to.day) - hrDayIndex(a.year, a.month, a.day) + 1);
  const hours = kind==='hourly' ? hrLeaveSpan() : 0;
  if(kind==='hourly' && !hours){ alert('ساعت شروع و پایان مرخصی را انتخاب کنید (پایان بعد از شروع).'); return; }
  try{ await api('hr_leave_save', {method:'POST', body:{ id: f.id==='new' ? 0 : f.id, employeeId:hrV('hrl-emp'), kind, fromYear:a.year, fromMonth:a.month, fromDay:a.day, toYear:to.year, toMonth:to.month, toDay:to.day, days, hours, fromTime: kind==='hourly' ? toLatinDigits(hrV('hrl-from')) : '', toTime: kind==='hourly' ? toLatinDigits(hrV('hrl-to')) : '', note:hrV('hrl-note') }});
    SF_DIRTY.hrClose = false; state.hrForm = null; await loadHrData(); showToast(f.id==='new' ? 'درخواست ثبت شد' : 'ثبت شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
function hrAdvanceForm(a){
  if(state.hrForm.id!=='new' && !a){ state.hrForm = null; return ''; }
  const t = getCurrentPersianYMD(), ro = hrReqReadOnly(a), emp = a ? a.employeeId : HR.me;
  const nm = MONTHS[(MONTHS.indexOf(t.month)+1)%12], ny = MONTHS.indexOf(t.month)===11 ? faDigits(parseFa(t.year)+1) : t.year;
  const years = YEARS.slice(-3).concat([faDigits(parseFa(YEARS[YEARS.length-1])+1)]);
  return stdFormHtml({ formKey:'hrAdvance', recordId: a ? a.id : null, entity:'مساعده', isEdit:!!a, name: a ? hrName(a.employeeId) : '', width:520, noPrint:true, readOnly:ro, onSave: ro ? null : 'hrSaveAdvance()', onClose:'hrClose', onDelete: a && !ro ? `hrDeleteReq('advance',${a.id})` : null, body:`
    <div class="sf-row"><div class="field"><label>کارمند</label>${hrSel('hrd-emp', hrReqEmpOptions(emp), emp, ro ? 'disabled' : '')}</div>
      <div class="field"><label>مبلغ (تومان)</label><input id="hrd-amount" class="num" inputmode="numeric" value="${a ? moneyIn(a.amount) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" ${ro ? 'disabled' : ''}/></div></div>
    <div class="sf-row"><div class="field"><label>تعداد قسط</label><input id="hrd-inst" class="num" inputmode="numeric" value="${faDigits(a ? a.installments : 1)}" oninput="faDigitsInput(this)" ${ro ? 'disabled' : ''}/></div>
      <div class="field"><label>شروع کسر از حقوق</label><div style="display:flex;gap:6px">${hrSel('hrd-month', MONTHS.map(m=>[m,m]), a ? a.month : nm, ro ? 'disabled' : '')}${hrSel('hrd-year', years.map(y=>[y,y]), a ? a.year : ny, ro ? 'disabled' : '')}</div></div></div>
    <div class="field"><label>توضیح</label><input id="hrd-note" value="${hrQ(a && a.note)}" ${ro ? 'disabled' : ''}/></div>
    ${hrReqDecideHtml('advance', a)}` });
}
async function hrSaveAdvance(){
  const f = state.hrForm, amount = moneyOut(hrV('hrd-amount')); if(!amount){ alert('مبلغ را وارد کنید.'); return; }
  try{ await api('hr_advance_save', {method:'POST', body:{ id: f.id==='new' ? 0 : f.id, employeeId:hrV('hrd-emp'), amount, installments:parseFa(hrV('hrd-inst'))||1, year:hrV('hrd-year'), month:hrV('hrd-month'), note:hrV('hrd-note') }});
    SF_DIRTY.hrClose = false; state.hrForm = null; await loadHrData(); showToast(f.id==='new' ? 'درخواست ثبت شد' : 'ثبت شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function hrDeleteReq(type, id){
  if(!await dkConfirm('این درخواست حذف شود؟')) return;
  try{ await api('hr_request_delete', {method:'POST', body:{ type, id }}); SF_DIRTY.hrClose = false; hrClose(); await loadHrData(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}
/* فرم دورهٔ پاداش: شاخص‌ها خودکار، امتیاز مدیر دستی، سهم هر نفر از مبلغ دوره به نسبت امتیاز */
function hrBonusCompute(){
  const v = id => toLatinDigits(hrV(id));
  const y = hrV('hrb-year'), fm = hrV('hrb-from'), tm = hrV('hrb-to'), pool = moneyOut(hrV('hrb-pool'));
  const w = {}; HR_METRICS.forEach(([k])=>{ w[k] = +v('hrb-w-'+k)||0; });
  const prev = state.hrBonusRows || [];
  const rows = HR.employees.filter(e=>e.active && !e.limited).map(e=>{
    const m = hrMetricsOf(e, y, fm, tm), el = document.getElementById(`hrb-m-${e.id}`), old = prev.find(r=>r.employeeId===e.id);
    return { employeeId:e.id, m, manager: el ? (el.value.trim()==='' ? '' : Math.max(0, Math.min(100, parseFa(el.value)))) : (old ? old.manager : '') };
  });
  const maxS = Math.max(0, ...rows.map(r=>r.m.salesAmount));
  rows.forEach(r=>{ r.metrics = { tasks:r.m.tasks, okr:r.m.okr, sales: maxS && r.m.salesAmount>0 ? Math.round(r.m.salesAmount / maxS * 100) : null, satisfaction:r.m.satisfaction, manager: r.manager==='' ? null : r.manager };
    r.score = hrScore(r.metrics, w); });
  const tot = rows.reduce((s,r)=>s+r.score, 0);
  rows.forEach(r=>{ r.amount = tot ? Math.round(pool * r.score / tot) : 0; });
  return { y, fm, tm, pool, w, rows };
}
function hrBonusRefresh(){ if(state.hrForm && state.hrForm.type==='bonus'){ state.hrBonusLive = hrBonusCompute(); state.hrBonusRows = state.hrBonusLive.rows; state.hrBonusHead = { title:hrV('hrb-title'), y:state.hrBonusLive.y, fm:state.hrBonusLive.fm, tm:state.hrBonusLive.tm, pool:state.hrBonusLive.pool, w:state.hrBonusLive.w }; render(); } }
function hrBonusForm(p){
  if(state.hrForm.id!=='new' && !p){ state.hrForm = null; return ''; }
  const ro = !HR.pay || (p && p.approved), t = getCurrentPersianYMD();
  const H = state.hrBonusHead || { title: p ? p.title : '', y: p ? p.year : t.year, fm: p ? p.fromMonth : MONTHS[0], tm: p ? p.toMonth : t.month, pool: p ? p.pool : 0, w: p ? Object.assign(hrDefaultWeights(), p.weights) : hrDefaultWeights() };
  if(!state.hrBonusHead) state.hrBonusHead = H;
  let rows;
  if(state.hrBonusRows) rows = state.hrBonusRows;
  else if(p && HR.bonus.some(b=>b.periodId===p.id)) rows = HR.bonus.filter(b=>b.periodId===p.id).map(b=>({ employeeId:b.employeeId, metrics:b.metrics, manager:b.managerScore, score:b.score, amount:b.amount }));
  else {   /* دورهٔ تازه: شاخص‌ها از روی پیش‌فرض‌ها */
    const e0 = HR.employees.filter(e=>e.active && !e.limited), w = H.w;
    const R = e0.map(e=>({ employeeId:e.id, m:hrMetricsOf(e, H.y, H.fm, H.tm), manager:'' })), maxS = Math.max(0, ...R.map(r=>r.m.salesAmount));
    R.forEach(r=>{ r.metrics = { tasks:r.m.tasks, okr:r.m.okr, sales: maxS && r.m.salesAmount>0 ? Math.round(r.m.salesAmount/maxS*100) : null, satisfaction:r.m.satisfaction, manager:null }; r.score = hrScore(r.metrics, w); });
    const tot = R.reduce((s,r)=>s+r.score, 0); R.forEach(r=>{ r.amount = tot ? Math.round(H.pool * r.score / tot) : 0; });
    rows = R; state.hrBonusRows = R;
  }
  const mv = v => v===null || v===undefined || v==='' ? '<span class="fin-dim">—</span>' : faDigits(v);
  const years = YEARS.slice(-4).reverse();
  const dis = ro ? 'disabled' : '';
  const ch = ro ? '' : 'onchange="hrBonusRefresh()"';
  const sorted = rows.slice().sort((a,b)=>b.score-a.score);
  return stdFormHtml({ entity:'دورهٔ پاداش', isEdit:!!p, name: p ? p.title : '', width:980, noPrint:true, stayOpen:true, readOnly:ro, saveLabel: ro ? null : 'ثبت',
    onSave: ro ? null : 'hrSaveBonus(false)', onClose:'hrClose', onDelete: p && !ro ? `hrDeleteBonus(${p.id})` : null,
    footExtra: ro ? '' : `<button type="button" class="btn secondary" onclick="hrBonusRefresh()">محاسبهٔ دوباره</button><button type="button" class="btn secondary" onclick="hrSaveBonus(true)">تأیید نهایی</button>`,
    tools: p && p.approved && HR.pay ? `<button type="button" class="sf-ico" title="لغو تأیید" onclick="hrSaveBonus(false, true)">↺</button>` : '', body:`
    <div class="ip-head ip-3"><div class="field"><label>عنوان دوره</label><input id="hrb-title" value="${hrQ(H.title)}" placeholder="مثلاً پاداش نیمهٔ اول" ${dis}/></div>
      <div class="field"><label>بازه</label><div style="display:flex;gap:6px">${hrSel('hrb-from', MONTHS.map(m=>[m,m]), H.fm, `${dis} ${ch}`)}<span style="align-self:center">تا</span>${hrSel('hrb-to', MONTHS.map(m=>[m,m]), H.tm, `${dis} ${ch}`)}${hrSel('hrb-year', years.map(y=>[y,y]), H.y, `${dis} ${ch}`)}</div></div>
      <div class="field"><label>مبلغ کل پاداش (تومان)</label><input id="hrb-pool" class="num" inputmode="numeric" value="${H.pool ? moneyIn(H.pool) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" ${ch} ${dis}/></div></div>
    <div class="field"><label>وزن شاخص‌ها</label><div class="sf-row">${HR_METRICS.map(([k,l])=>`<div class="field"><label>${l}</label><input id="hrb-w-${k}" class="num" inputmode="numeric" value="${faDigits(H.w[k]||0)}" oninput="faDigitsInput(this)" ${ch} ${dis}/></div>`).join('')}</div></div>
    <div class="field"><div class="ip-wrap"><table class="ip-table"><thead><tr><th>#</th><th>کارمند</th>${HR_METRICS.map(([,l])=>`<th>${l}</th>`).join('')}<th>امتیاز</th><th>پاداش</th></tr></thead>
      <tbody>${sorted.map((r, i)=>`<tr><td class="num ip-n">${faDigits(i+1)}</td><td>${hrName(r.employeeId)}</td>
        ${HR_METRICS.map(([k])=> k==='manager' ? `<td>${ro ? mv(r.manager) : `<input id="hrb-m-${r.employeeId}" class="inv-in num" data-no-value-restore inputmode="numeric" placeholder="۰ تا ۱۰۰" value="${r.manager===''||r.manager===null||r.manager===undefined ? '' : faDigits(r.manager)}" onchange="hrBonusRefresh()"/>`}</td>` : `<td class="num">${mv((r.metrics||{})[k])}</td>`).join('')}
        <td class="num"><b>${hrDays(r.score)}</b></td><td class="num">${fmtMoney(r.amount)}</td></tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td colspan="${HR_METRICS.length+2}"></td><td class="num ip-total">${fmtMoney(rows.reduce((s,r)=>s+r.amount, 0))}</td></tr></tfoot></table></div></div>
    <div class="tf-note">شاخص‌ها از تسک‌ها، اهداف، فروش و نظرسنجی‌های همین بازه خودکار محاسبه می‌شوند؛ امتیاز مدیر را وارد کنید. پس از «تأیید نهایی»، پاداش هر نفر در حقوقِ ماه پایان دوره می‌آید.</div>` });
}
async function hrSaveBonus(approve, unapprove){
  const f = state.hrForm, p = f.id!=='new' ? HR.bonusPeriods.find(x=>x.id===f.id) : null;
  let body;
  if(unapprove){ if(!await dkConfirm('تأیید این دوره لغو شود؟')) return; body = { id:p.id, title:p.title, year:p.year, fromMonth:p.fromMonth, toMonth:p.toMonth, pool:p.pool, weights:p.weights, approved:false, rows:[] }; }
  else {
    const c = hrBonusCompute(), title = hrV('hrb-title').trim(); if(!title){ alert('عنوان دوره را وارد کنید.'); return; }
    if(hrMonthIdx(c.y, c.tm) < hrMonthIdx(c.y, c.fm)){ alert('ماه پایان پیش از ماه شروع است.'); return; }
    if(approve && !await dkConfirm('دوره تأیید شود؟ پس از تأیید، پاداش‌ها در حقوق ماه پایان دوره می‌آیند.')) return;
    body = { id: p ? p.id : 0, title, year:c.y, fromMonth:c.fm, toMonth:c.tm, pool:c.pool, weights:c.w, approved:!!approve,
      rows: c.rows.map(r=>({ employeeId:r.employeeId, metrics:r.metrics, managerScore:r.manager, score:r.score, amount:r.amount })) };
  }
  try{ const r = await api('hr_bonus_save', {method:'POST', body}); SF_DIRTY.hrClose = false; await loadHrData(); state.hrForm = { type:'bonus', id:r.id }; state.hrBonusRows = null; state.hrBonusHead = null; showToast(approve ? 'دوره تأیید شد' : 'ثبت شد'); render(); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function hrDeleteBonus(id){
  if(!await dkConfirm('این دوره حذف شود؟')) return;
  try{ await api('hr_bonus_delete', {method:'POST', body:{id}}); SF_DIRTY.hrClose = false; hrClose(); await loadHrData(); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ======================= گزارش › منابع انسانی =======================
   مثل بقیهٔ تب‌های گزارش: داشبورد + گزارش‌های جدولی، همه روی بازهٔ تاریخ مشترک گزارش‌ها (rptPeriod).
   حقوق: ردیف‌های تأییدشدهٔ ماه‌هایی که اول ماهشان در بازه است؛ حضور با تاریخ روز؛ مرخصی‌های تأییدشده با تاریخ شروع. */
const hrPayKey = p => finKey(p.year, p.month, '۱');
const hrLeaveDays = l => l.kind==='hourly' ? hrLeaveMin(l)/60/hrDayHours() : l.days;
const hrCost = p => p.salary + p.commission + p.bonus;
function hrRptData(){
  const P = rptPeriod(), inP = k => k>=P.a && k<=P.b;
  return { P, pay:HR.payroll.filter(p=>p.approved && inP(hrPayKey(p))), att:HR.attendance.filter(a=>inP(a.key)), lv:HR.leaves.filter(l=>l.status==='approved' && inP(l.fromKey)),
    emps:HR.employees.filter(e=>!e.limited) };
}
function hrRptEmpRows(){
  const D = hrRptData();
  return D.emps.map(e=>{ const P = D.pay.filter(p=>p.employeeId===e.id), A = D.att.filter(a=>a.employeeId===e.id), L = D.lv.filter(l=>l.employeeId===e.id);
    const mins = A.reduce((s,a)=>s + (a.timeIn && a.timeOut ? Math.max(0, hrMin(a.timeOut)-hrMin(a.timeIn)) : 0), 0);
    return { e, unit:hrEmpUnit(e)||'بدون واحد', salary:P.reduce((s,p)=>s+p.salary, 0), commission:P.reduce((s,p)=>s+p.commission, 0), bonus:P.reduce((s,p)=>s+p.bonus, 0),
      advance:P.reduce((s,p)=>s+p.advance, 0), net:P.reduce((s,p)=>s+p.net, 0), months:P.length,
      present:A.filter(a=>a.kind==='present').length, remote:A.filter(a=>a.kind==='remote').length, mission:A.filter(a=>a.kind==='mission').length, absent:A.filter(a=>a.kind==='absent').length,
      late:A.filter(a=>hrLate(a)>0).length, lateMin:A.reduce((s,a)=>s+hrLate(a), 0), workMin:mins,
      annual:L.filter(l=>['annual','hourly'].includes(l.kind)).reduce((s,l)=>s+hrLeaveDays(l), 0), sick:L.filter(l=>l.kind==='sick').reduce((s,l)=>s+l.days, 0), unpaid:L.filter(l=>l.kind==='unpaid').reduce((s,l)=>s+l.days, 0),
      balance:hrLeaveBalance(e).left, sickLeft:hrLeaveBalance(e).sickLeft, lateDays:hrLeaveBalance(e).lateDays, earlyMin:A.reduce((t,a)=>t+hrEarly(a), 0) }; }).map(r=>Object.assign(r, { cost:r.salary + r.commission + r.bonus }));
}
const hrMoneyCol = (id, label, f) => ({ id, label, sort:f, text:r=>Math.round(f(r)||0), cell:r=>f(r) ? fmtMoney(f(r)) : '—', total:L=>fmtMoney(L.reduce((s,r)=>s+(f(r)||0), 0)) });
const hrNumCol = (id, label, f, fmt) => ({ id, label, sort:f, text:f, cell:r=>f(r) ? (fmt||fmtNum)(f(r)) : '—', total:L=>(fmt||fmtNum)(L.reduce((s,r)=>s+(f(r)||0), 0)) });
const hrNameCols = () => [{ id:'name', label:'کارمند', align:'right', strong:true, filter:true, sort:r=>r.e.name, text:r=>r.e.name, cell:r=>r.e.name },
  { id:'unit', label:'واحد', filter:true, sort:r=>r.unit, text:r=>r.unit, cell:r=>r.unit }];
function hrRptDash(){
  const D = hrRptData(), R = hrRptEmpRows(), act = D.emps.filter(e=>e.active);
  const days = R.reduce((s,r)=>s + r.present + r.remote + r.mission, 0), abs = R.reduce((s,r)=>s + r.absent, 0);
  const byU = {}; R.forEach(r=>{ byU[r.unit] = (byU[r.unit]||0) + r.cost; });
  const pend = HR.leaves.filter(l=>l.status==='pending').length + HR.advances.filter(a=>a.status==='pending').length;
  const payOk = perm('payroll.view');
  return rptDash('داشبورد منابع انسانی', [dbKpi('کارمندان فعال', fmtNum(act.length), `${fmtNum(HR.positions.length)} سمت در چارت`), ...(payOk ? [dbKpi('هزینهٔ نیروی انسانی', fmtToman(R.reduce((s,r)=>s+r.cost, 0)), `${fmtNum(new Set(D.pay.map(p=>p.year+p.month)).size)} ماه تأییدشده`)] : []),
      dbKpi('حضور', days + abs ? rptPct(days, days + abs) : '—', `${fmtNum(days)} روز حضور، ${fmtNum(abs)} غیبت`), dbKpi('تأخیر', `${fmtNum(R.reduce((s,r)=>s+r.late, 0))} بار`, `${hrDur(R.reduce((s,r)=>s+r.lateMin, 0))} ساعت`),
      dbKpi('مرخصی', `${hrDays(R.reduce((s,r)=>s+r.annual+r.sick+r.unpaid, 0))} روز`, ''), dbKpi('درخواست در انتظار', fmtNum(pend), 'مرخصی و مساعده')],
    [...(payOk ? [rdList('هزینهٔ نیروی انسانی به تفکیک واحد', rdTop(byU, 8).map(([k, v])=>[k, fmtToman(v), v]), 'حقوق تأییدشده‌ای در این بازه نیست')] : []),
     rdList('بیشترین تأخیر', R.filter(r=>r.lateMin).sort((a,b)=>b.lateMin-a.lateMin).slice(0, 6).map(r=>[r.e.name, `${fmtNum(r.late)} بار — ${hrDur(r.lateMin)}`, r.lateMin]), 'تأخیری ثبت نشده'),
     rdList('بیشترین مرخصی', R.filter(r=>r.annual+r.sick+r.unpaid).sort((a,b)=>(b.annual+b.sick+b.unpaid)-(a.annual+a.sick+a.unpaid)).slice(0, 6).map(r=>[r.e.name, `${hrDays(r.annual+r.sick+r.unpaid)} روز`, r.annual+r.sick+r.unpaid]), 'مرخصی تأییدشده‌ای نیست'),
     ...(payOk ? [rdList('بیشترین پورسانت', R.filter(r=>r.commission).sort((a,b)=>b.commission-a.commission).slice(0, 6).map(r=>[r.e.name, fmtToman(r.commission), r.commission]), 'پورسانتی نیست')] : [])]);
}
function hrRptUnits(){
  const by = {}; hrRptEmpRows().forEach(r=>{ const u = by[r.unit] || (by[r.unit] = { unit:r.unit, n:0, salary:0, commission:0, bonus:0, cost:0 }); if(r.e.active) u.n++; ['salary','commission','bonus','cost'].forEach(k=>{ u[k] += r[k]; }); });
  const tot = Object.values(by).reduce((s,u)=>s+u.cost, 0);
  return rptShell('هزینه به تفکیک واحد', dentikTable('hrRptUnits', { cols:[{ id:'unit', label:'واحد', align:'right', strong:true, sort:r=>r.unit, text:r=>r.unit, cell:r=>r.unit }, hrNumCol('n', 'کارکنان فعال', r=>r.n),
    hrMoneyCol('salary', 'حقوق', r=>r.salary), hrMoneyCol('commission', 'پورسانت', r=>r.commission), hrMoneyCol('bonus', 'پاداش', r=>r.bonus), hrMoneyCol('cost', 'هزینهٔ کل', r=>r.cost),
    { id:'share', label:'سهم', sort:r=>r.cost, text:r=>r.cost, cell:r=>rptPct(r.cost, tot) }], list:Object.values(by), totals:true, emptyText:'کارمندی ثبت نشده' }));
}
function hrRptPayroll(){
  return rptShell('حقوق به تفکیک کارمند', dentikTable('hrRptPay', { cols:[...hrNameCols(), hrNumCol('months', 'ماه', r=>r.months), hrMoneyCol('salary', 'حقوق', r=>r.salary), hrMoneyCol('commission', 'پورسانت', r=>r.commission),
    hrMoneyCol('bonus', 'پاداش', r=>r.bonus), hrMoneyCol('advance', 'کسر مساعده', r=>r.advance), hrMoneyCol('net', 'خالص پرداختی', r=>r.net), hrMoneyCol('cost', 'هزینهٔ کل', r=>r.cost)],
    list:hrRptEmpRows(), totals:true, emptyText:'کارمندی ثبت نشده' }) + rptNote('فقط ماه‌های تأییدشده («تأیید ماه» در منابع انسانی › حقوق). هزینهٔ کل = حقوق + پورسانت + پاداش.'));
}
/* حضور و غیاب (حضور + غیبت و تأخیر در یک جدول): روز کاری از شیفت هر نفر تا امروز؛ «ثبت‌نشده» = روز کاری بی هیچ ثبت حضور، مرخصی یا غیبت */
function hrRptAttendance(){
  const P = rptPeriod(), t = getCurrentPersianYMD(), today = finKey(t.year, t.month, t.day), last = Math.min(P.b, today);
  const keys = []; for(let k = Math.max(P.a, 10000101); k<=last && keys.length<400; k = hrKeyNext(k)) keys.push(k);
  const rows = hrRptEmpRows().map(r=>{ const e = r.e, A = HR.attendance.filter(a=>a.employeeId===e.id && a.key>=P.a && a.key<=last);
    const work = keys.filter(k=>{ const sh = hrShiftFor(e.id, k); return !sh.off && hrKeyWd(k)!==6; }).length, here = r.present + r.remote + r.mission, leave = A.filter(a=>a.kind==='leave').length;
    return Object.assign({}, r, { work, here, leave, missing:Math.max(0, work - here - leave - r.absent) }); });
  const cols = [...hrNameCols(), hrNumCol('work', 'روز کاری', r=>r.work), hrNumCol('present', 'حضور', r=>r.present), hrNumCol('remote', 'دورکاری', r=>r.remote), hrNumCol('mission', 'مأموریت', r=>r.mission),
    hrNumCol('leave', 'مرخصی', r=>r.leave), hrNumCol('absent', 'غیبت', r=>r.absent), hrNumCol('missing', 'ثبت‌نشده', r=>r.missing), rnPctCol('ar', 'نرخ غیبت', r=>r.absent, r=>r.work),
    hrNumCol('late', 'تأخیر (بار)', r=>r.late), rnPctCol('lr', 'نرخ تأخیر', r=>r.late, r=>r.here), hrNumCol('lateMin', 'جمع تأخیر', r=>r.lateMin, hrDur), hrNumCol('workMin', 'جمع کارکرد', r=>r.workMin, hrDur)];
  return rptShell('حضور و غیاب', dentikTable('hrRptAtt', { cols, list:rows, totals:true, emptyText:'کارمندی ثبت نشده' }) + rptNote('روز کاری = روزهای بازه (تا امروز) که طبق شیفت هر نفر تعطیل نیست. تأخیر = ورود بعد از شروع شیفت همان روز در روزهای «حاضر». کارکرد از ساعت ورود تا خروج. نرخ تأخیر نسبت به روزهای حضور (حاضر، دورکاری، مأموریت) است.'));
}
/* مرخصی (مرخصی + مانده مرخصی در یک جدول): ستون‌های بازه (مرخصی‌های تأییدشده با شروع در بازه) و ستون‌های سال (استحقاق و مانده تا پایان سال) */
function hrRptLeaves(){
  const rows = hrRptEmpRows().map(r=>Object.assign({}, r, { b:hrLeaveBalance(r.e) }));
  const cols = [...hrNameCols(), hrNumCol('annual', 'استحقاقی و ساعتی در بازه (روز)', r=>r.annual, hrDays), hrNumCol('sick', 'استعلاجی در بازه', r=>r.sick, hrDays), hrNumCol('unpaid', 'بدون حقوق', r=>r.unpaid, hrDays),
    rnNum('ent', 'استحقاق تا پایان سال', r=>r.b.earned, hrDays), rnNum('used', 'استفاده‌شده در سال', r=>r.b.used, hrDays),
    { id:'lateDed', label:'کسر کار بابت تأخیرات', sort:r=>r.b.lateDays, text:r=>r.b.lateDays ? hrDurDays(r.b.lateDays) : '', cell:r=>r.b.lateDays ? hrDurDays(r.b.lateDays) : '—', total:L=>hrDurDays(rptSum(L, r=>r.b.lateDays)) },
    { id:'balance', label:'مانده استحقاقی', sort:r=>r.b.left, text:r=>hrDurDays(r.b.left), cell:r=>stPill(hrDurDays(r.b.left), r.b.left<0 ? 'r' : r.b.left<=2 ? 'a' : 'g') },
    { id:'sickLeft', label:'مانده استعلاجی', sort:r=>r.b.sickLeft, text:r=>hrDurDays(r.b.sickLeft), cell:r=>stPill(hrDurDays(r.b.sickLeft), r.b.sickLeft<0 ? 'r' : 'g') }];
  return rptShell('مرخصی', dentikTable('hrRptLeave', { cols, list:rows, totals:true, emptyText:'کارمندی ثبت نشده' }) + rptNote(`ستون‌های «در بازه» مرخصی‌های تأییدشده با تاریخ شروع در بازه‌اند. استحقاق = ${hrDays(+(HR.settings.leavePerMonth||2.5))} روز برای هر ماه تا پایان سال؛ مانده = استحقاق منهای استفاده‌شده و منهای کسر کار بابت تأخیر ورود و تعجیل خروج (از ابتدای سال تا امروز). استعلاجی سالی ${hrDays(hrSickPerYear())} روز است، جدا از استحقاقی، و به سال بعد منتقل نمی‌شود.`));
}
function hrRptBonus(){
  const D = hrRptData(), per = HR.bonusPeriods.filter(p=>{ const k = finKey(p.year, p.toMonth||p.fromMonth, '۱'); return k>=D.P.a - 100 && k<=D.P.b; });
  const rows = HR.bonus.filter(b=>per.some(p=>p.id===b.periodId)).map(b=>({ b, p:per.find(p=>p.id===b.periodId) }));
  return rptShell('رتبهٔ پاداش', dentikTable('hrRptBonus', { cols:[{ id:'name', label:'کارمند', align:'right', strong:true, filter:true, sort:r=>hrName(r.b.employeeId), text:r=>hrName(r.b.employeeId), cell:r=>hrName(r.b.employeeId) },
    { id:'period', label:'دوره', filter:true, sort:r=>r.p.title, text:r=>r.p.title, cell:r=>`${r.p.title}${r.p.approved ? '' : ' '+stPill('پیش‌نویس','a')}` },
    ...HR_METRICS.map(([k,l])=>({ id:k, label:l, sort:r=>(r.b.metrics||{})[k]||0, text:r=>(r.b.metrics||{})[k], cell:r=>{ const v = (r.b.metrics||{})[k]; return v===null||v===undefined ? '—' : faDigits(v); } })),
    { id:'score', label:'امتیاز', sort:r=>r.b.score, text:r=>r.b.score, cell:r=>`<b>${hrDays(r.b.score)}</b>` }, hrMoneyCol('amount', 'پاداش', r=>r.b.amount)],
    list:rows.sort((a,b)=>b.b.score-a.b.score), totals:true, emptyText:'دوره‌ای در این بازه نیست' }));
}
/* ثبت به‌عنوان یک تب گزارش (ساختار RPT_GROUPS: زیرتب‌ها، داشبورد بی‌کارت‌زدایی) */
RPT_GROUPS.hr = { key:'repHrTab', items:[
  ['dash','داشبورد', ()=>true, ()=>hrReady(hrRptDash), true],
  ['attendance','حضور و غیاب', ()=>true, ()=>hrReady(hrRptAttendance)],
  ['leaves','مرخصی', ()=>true, ()=>hrReady(hrRptLeaves)],
  ['payroll','حقوق', ()=>true, ()=>hrReady(hrRptPayroll)],
  ['bonus','پاداش', ()=>true, ()=>hrReady(hrRptBonus)],
]};
/* ======================= ثبت در منو ======================= */
DOMAINS.hr = { title:'منابع انسانی', key:'hrTab', setter:'setHrTab', pre:hrPre, tabs:[
  /* پروندهٔ من اول؛ داشبورد در «گزارش › منابع انسانی» و تنظیمات در «تنظیمات › منابع انسانی»؛ کار روزانه (حضور، شیفت، مرخصی، مساعده، پاداش) ← ساختار (کارمند، سمت، چارت) ← پروندهٔ من ← تنظیمات. حقوق در منوی حسابداری است */
  ['me','پروندهٔ من', ()=>true, 'hr', ()=>hrReady(hrMeHtml)],
  ['attendance','حضور و غیاب', ()=>seeAny('attendance') || (perm('attendance.team') && HR.loaded && hrMySubordinates().length>0), 'hr', ()=>hrReady(hrAttendanceHtml)],
  ['leaves','مرخصی', ()=>seeAny('leave'), 'hr', ()=>hrReady(hrLeavesHtml)],
  ['advances','مساعده', ()=>seeAny('advance'), 'hr', ()=>hrReady(hrAdvancesHtml)],
  ['bonus','پاداش', ()=>perm('bonus.view'), 'hr', ()=>hrReady(hrBonusHtml)],
  ['positions','سمت', ()=>perm('position.view'), 'hr', ()=>hrReady(hrPositionsHtml)],
  ['chart','چارت', ()=>perm('position.view'), 'hr', ()=>hrReady(hrChartHtml)],
  ['employees','کارمند', ()=>seeAny('employee'), 'hr', ()=>hrReady(hrEmployeesHtml)],
  ['shifts','شیفت', ()=>perm('shift.view'), 'hr', ()=>hrReady(hrShiftsHtml)],
]};
DOMAINS.reports.tabs.push(['hr','منابع انسانی', ()=>perm('report.hr'), 'hr', ()=>{ hrPre(); return pageRptGroup('hr'); }]);
HUB_TAB_KEY.hr = 'hrTab';
NAV_MAIN.splice(NAV_MAIN.findIndex(n=>n[0]==='acct') + 1, 0, ['hr','منابع انسانی','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><circle cx="9" cy="11" r="2"/><path d="M5.8 16c.5-1.6 1.8-2.4 3.2-2.4s2.7.8 3.2 2.4M14.5 10h4M14.5 13.5h3"/></svg>', ()=>hrMenuVisible()]);
