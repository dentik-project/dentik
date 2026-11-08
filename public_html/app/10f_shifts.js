/* ======================= شیفت‌ها، سمت‌ها و ورود و خروج کشویی (0026، 0028) =======================
   شیفت یک کارمند در یک روز: تغییر همان روز برای همان نفر ← تقویم واحدش ← «همهٔ واحدها» ← تعطیل رسمی (بسته = تعطیل؛ باز = فقط شیفت‌هایی
   که «در تعطیلات کار می‌کند» دارند) ← الگوی هفتگی نفر (یک هفته در میان هم) ← شیفت ثابت سمت ← ساعت کاری کلی (تنظیمات). */
/* ساعت شیفت در هر روز هفته (0031): week[wd] = {s, e} یا null (تعطیل)؛ بی week همان شروع و پایان همهٔ روزها */
const hrShiftDayHours = (sh, wd) => !sh || sh.off ? null : sh.week ? sh.week[wd] : { s:sh.start, e:sh.end };
/* ساعت شیفت در یک تاریخ: روزی که «یک هفته در میان» خورده فقط در هفتهٔ کاری (و هر دو هفته بعدش) کار است */
function hrShiftHoursOn(sh, key){
  const h = hrShiftDayHours(sh, hrKeyWd(key)); if(!h || !h.a) return h;
  if(!sh.altAnchor) return h;
  const w = Math.floor((hrKeyAbs(key) - sh.altAnchor) / 7);   /* altAnchor = شمارهٔ روزِ شنبهٔ هفتهٔ کاری */
  return ((w % 2) + 2) % 2 === 0 ? h : null;
}
/* شمارهٔ روزِ شنبهٔ هفته‌ای که key در آن است */
const hrWeekSatAbs = key => hrKeyAbs(key) - hrKeyWd(key);
/* خلاصهٔ ساعت‌ها: روزهای پشت‌سرهم با ساعت یکسان یک گروه («شنبه تا چهارشنبه ۰۹:۰۰–۱۸:۰۰، پنجشنبه ۰۹:۰۰–۱۴:۰۰») */
function hrShiftWeekText(sh){
  if(!sh.week) return `${faDigits(sh.start)}–${faDigits(sh.end)}`;
  const g = []; sh.week.forEach((h, i)=>{ const t = h ? `${faDigits(h.s)}–${faDigits(h.e)}${h.a ? ' (یک هفته در میان)' : ''}` : ''; const last = g[g.length-1]; if(last && last.t===t && last.to===i-1) last.to = i; else g.push({ t, from:i, to:i }); });
  return g.filter(x=>x.t).map(x=>`${HR_WD_FULL[x.from]}${x.to>x.from ? ` تا ${HR_WD_FULL[x.to]}` : ''} ${x.t}`).join('، ') || 'همهٔ روزها تعطیل';
}
const hrShiftLabel = x => x.off ? (/تعطیل/.test(x.title) ? x.title : `${x.title} (تعطیل)`) : `${x.title} · ${hrShiftWeekText(x)}`;
const hrShiftById = id => (HR.shifts||[]).find(x=>x.id===+id) || null;
const hrKeyYMD = k => [Math.floor(k/10000), Math.floor(k/100)%100, k%100];
const hrKeyAbs = k => { const [y, m, d] = hrKeyYMD(k), [gy, gm, gd] = j2g(y, m, d); return Math.round(Date.UTC(gy, gm-1, gd) / 864e5); };
const hrKeyWd = k => (hrKeyAbs(k) + 5) % 7;   /* ۰ = شنبه (۱۹۷۰/۱/۱ پنجشنبه بود) */
const hrKeyLabel = k => { const [y, m, d] = hrKeyYMD(k); return faDigits(fmtDateShort(String(d), MONTHS[m-1], String(y))); };
/* الگوی هفتگی یک نفر در یک روز (یک هفته در میان: هفتهٔ «شروع» و هر دو هفته بعد از آن = شیفت اول، هفته‌های بین = شیفت دوم) */
function hrWeekShiftId(empId, key){
  const r = ((HR.empWeek||{})[empId] || {})[hrKeyWd(key)]; if(!r) return 0;
  if(!r.altId || !r.anchor) return r.shiftId;
  const w = Math.round((hrKeyAbs(key) - hrKeyAbs(r.anchor)) / 7);
  return ((w % 2) + 2) % 2 === 0 ? r.shiftId : r.altId;
}
function hrShiftFor(empId, key){
  const e = hrEmp(empId), p = e ? hrPos(e.positionId) : null, unit = p ? p.unitId||0 : 0;
  const pack = (sh, src) => { const h = hrShiftHoursOn(sh, key);
    return { id:sh.id, start: h ? h.s : '', end: h ? h.e : '', grace:sh.grace, off: sh.off || !h, title:sh.title, color:sh.color, src }; };
  const day = (HR.empDays||{})[`${empId}:${key}`]; if(day && hrShiftById(day)) return pack(hrShiftById(day), 'day');
  const cal = (unit && HR.shiftDays[`${unit}:${key}`]) || HR.shiftDays[`0:${key}`]; if(cal && hrShiftById(cal)) return pack(hrShiftById(cal), 'unit');
  const wid = hrWeekShiftId(empId, key);
  /* -1 در الگوی هفتگی = آن هفته تعطیل (مثلاً جمعه‌ها یک هفته در میان) */
  if(wid===-1) return { id:0, start:'', end:'', grace:0, off:true, title:'تعطیل (الگوی هفتگی)', src:'week' };
  const base = (wid>0 && hrShiftById(wid)) || (p && p.shiftId && hrShiftById(p.shiftId)) || null;
  const hol = (HR.holidays||{})[key];
  if(hol && !(hol.open && base && base.onHoliday && !base.off)) return { id:0, start:'', end:'', grace:0, off:true, title:hol.title, holiday:true, src:'holiday' };
  /* تعطیل رسمیِ «شرکت باز»: شیفتی که ساعت جدای تعطیلات دارد با همان ساعت */
  if(hol && base && base.holHours) return { id:base.id, start:base.holHours.s, end:base.holHours.e, grace:base.grace, off:false, title:base.title, color:base.color, src:'holiday' };
  if(base) return pack(base, wid ? 'week' : 'pos');
  /* ساعت کاری فقط از شیفت: شیفت پیش‌فرض تنظیمات منابع انسانی؛ اگر هنوز انتخاب نشده، ساعت قدیمی تنظیمات (یا ۸ تا ۱۷) */
  const def = hrShiftById(HR.settings.defaultShiftId); if(def) return pack(def, 'general');
  return { id:0, start:HR.settings.workStart||'08:00', end:HR.settings.workEnd||'17:00', grace:0, off:false, title:'', src:'general' };
}
async function hrAddMyIp(){
  try{ const r = await api('hr_my_ip'); const el = document.getElementById('hrs-ips'); if(el && r.ip){ const list = el.value.split(/[\s,،]+/).filter(Boolean); if(!list.includes(r.ip)) list.push(r.ip); el.value = list.join('\n'); showToast(`آی‌پی ${r.ip} اضافه شد — «ثبت» را بزنید`); } }
  catch(e){ alert(e.message||'خطا'); }
}

/* ---- سمت‌ها: جدول (همان سمت‌های چارت سازمانی) ---- */
function hrPositionsHtml(){
  const ed = HR.manage, unitName = id => (BUSINESS_UNITS.find(u=>+u.id===+id)||{}).name || '';
  const roleName = id => (ROLES.find(r=>r.id===id)||{}).name || '';
  const cols = [
    { id:'title', label:'سمت', align:'right', strong:true, filter:true, sort:p=>p.title, text:p=>p.title, cell:p=>p.title },
    { id:'parent', label:'سمت بالادست', filter:true, text:p=>(hrPos(p.parentId)||{}).title||'', cell:p=>(hrPos(p.parentId)||{}).title||'—' },
    { id:'unit', label:'واحد', filter:true, text:p=>unitName(p.unitId), cell:p=>unitName(p.unitId)||'—' },
    { id:'role', label:'نقش دسترسی', filter:true, text:p=>roleName(p.roleId), cell:p=>roleName(p.roleId)||'—' },
    { id:'shift', label:'شیفت ثابت', filter:true, text:p=>(hrShiftById(p.shiftId)||{}).title||'', cell:p=>p.shiftId && hrShiftById(p.shiftId) ? hrShiftLabel(hrShiftById(p.shiftId)) : '<span class="fin-dim">شیفت پیش‌فرض</span>' },
    { id:'path', label:'مسیر آموزش', sort:p=>(p.learnPath||[]).length, text:p=>(p.learnPath||[]).length, cell:p=>(p.learnPath||[]).length ? `${fmtNum(p.learnPath.length)} موضوع` : '<span class="fin-dim">—</span>' },
    { id:'n', label:'کارمند', sort:p=>hrPosHolders(p.id).length, text:p=>hrPosHolders(p.id).map(h=>h.name).join('، '), cell:p=>{ const h = hrPosHolders(p.id); return h.length ? h.map(x=>x.name).join('، ') : '<span class="fin-dim">خالی</span>'; } },
  ];
  return pageShell({ title:'سمت‌ها', tableKey:'hrPositions', tools:`${dtSearchBoxHtml('hrPositions', cols)}${ed ? `<button class="btn" onclick="hrOpen('pos','new',0)">+ سمت</button>` : ''}`, body:`
    ${dentikTable('hrPositions', { cols, list:HR.positions, emptyText:'سمتی تعریف نشده', rowClick: ed ? p=>`hrOpen('pos',${p.id})` : null })}
    <div class="tf-note">همان سمت‌های «چارت سازمانی»؛ سمت هر کارمند در فرم کارمند انتخاب می‌شود و نقش دسترسی کاربرش از سمت می‌آید. شیفت ثابت سمت وقتی به کار می‌رود که تقویم شیفت برای آن روز چیزی نگذاشته باشد.</div>` });
}

/* ---- شیفت‌ها: تقویم ماه، الگوی هفتگی هر نفر، تعطیلات رسمی و تقویم واحدها ---- */
function hrJalaliWeekday(y, m, d){ const [gy, gm, gd] = j2g(parseFa(y), MONTHS.indexOf(m)+1, parseFa(d)); return (new Date(gy, gm-1, gd).getDay() + 1) % 7; }   /* ۰ = شنبه */
const HR_WD = ['ش','ی','د','س','چ','پ','ج'];
const HR_WD_FULL = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
const HR_SHIFT_COLORS = ['#2F80ED','#27AE60','#9B51E0','#F2994A','#EB5757','#56CCF2'];
const hrShColor = sh => (sh && /^#[0-9a-f]{6}$/i.test(sh.color||'') ? sh.color : HR_SHIFT_COLORS[Math.max(0, (HR.shifts||[]).indexOf(sh)) % HR_SHIFT_COLORS.length]);
const hrShPeople = () => HR.employees.filter(e=>e.active).sort((a,b)=>a.name.localeCompare(b.name, 'fa'));
const hrShiftOpts = empty => [['', empty]].concat((HR.shifts||[]).map(x=>[x.id, hrShiftLabel(x)]));
/* شیفت: زیرتب‌ها (تقویم، الگوی هفتگی، نوع شیفت، تعطیل رسمی، تقویم واحد)؛ هر زیرتب یک جدول یا تقویم با نوار استاندارد خودش */
const HR_SH_VIEWS = [['cal','تقویم'],['week','الگوی هفتگی'],['types','نوع شیفت'],['hol','تعطیل رسمی'],['unit','تقویم واحد']];
function setHrShView(v){ state.hrShView = v; render(); }
function hrShiftsHtml(){
  let view = state.hrShView; if(!HR_SH_VIEWS.some(v=>v[0]===view)) view = 'cal';
  if(HUB_CTX) HUB_CTX.subTabs = stdTabsHtml(HR_SH_VIEWS, view, 'setHrShView');
  const imp = HR.manage ? `<button type="button" class="dt-colbtn" title="ورود حضور و غیاب و الگوها از اکسل" onclick="hrImpOpen()">${ICO.upload||'⇪'}</button>` : '';
  /* تقویم‌ها جدول استاندارد ندارند: همان نوار (عنوان راست؛ ماه، فیلتر و ابزار چپ) را خودشان می‌سازند */
  const bar = (title, extra) => `<div class="dt-bar">${dtTitleHtml(title, null)}<div class="dt-bar-r">${hrYMTools('hrSh')}${extra||''}${imp ? `<span class="dt-bar-sep"></span>${imp}` : ''}</div></div>`;
  const label = (HR_SH_VIEWS.find(v=>v[0]===view)||[])[1];
  if(view==='week') return pageShell({ title:'الگوی هفتگی', tools: HR.manage ? `<button class="btn secondary" onclick="hrImpOpen()">ورود از اکسل</button>` : '', body:hrShWeekHtml() });
  if(view==='types') return pageShell({ title:'نوع شیفت', tools: HR.manage ? `<button class="btn" onclick="hrShiftOpen('new')">+ نوع شیفت</button>` : '', body:hrShTypesHtml() });
  if(view==='hol') return pageShell({ title:'تعطیل رسمی', tools: HR.manage ? `<button class="btn" onclick="state.hrHolForm=true;render()">+ تعطیل رسمی</button>` : '', body:hrShHolidaysHtml() });
  if(view==='unit') return pageShell({ title:label, body:hrShUnitsHtml(bar('تقویم واحد')) });
  return pageShell({ title:'تقویم شیفت', body:hrShCalHtml(extra=>bar('تقویم شیفت', extra)) });
}
/* نوع شیفت: جدول انواع (ساعت، ارفاق، کار در تعطیلات) و تعداد نفری که در الگوی هفتگی دارندش */
function hrShTypesHtml(){
  const uses = id => Object.keys(HR.empWeek||{}).filter(e=>Object.values(HR.empWeek[e]).some(r=>r.shiftId===id || r.altId===id)).length;
  const cols = [
    { id:'title', label:'عنوان', align:'right', strong:true, sort:x=>x.title, text:x=>x.title, cell:x=>`<span class="sh-dot" style="background:${hrShColor(x)}"></span>${x.title}` },
    { id:'hours', label:'ساعت', text:x=>x.off ? 'تعطیل' : `${x.start}–${x.end}`, cell:x=>x.off ? stPill('تعطیل','n') : `<span class="num">${faDigits(x.start)}–${faDigits(x.end)}</span>` },
    { id:'grace', label:'ارفاق', sort:x=>x.grace, text:x=>x.grace, cell:x=>x.grace ? `${fmtNum(x.grace)} دقیقه` : '—' },
    { id:'hol', label:'تعطیلات رسمی', text:x=>x.holHours ? `${x.holHours.s}–${x.holHours.e}` : x.onHoliday ? 'کار می‌کند' : '', cell:x=>x.holHours ? stPill(`${faDigits(x.holHours.s)}–${faDigits(x.holHours.e)}`,'g') : x.onHoliday ? stPill('کار می‌کند','g') : '—' },
    { id:'n', label:'نفر در الگو', sort:x=>uses(x.id), text:x=>uses(x.id), cell:x=>fmtNum(uses(x.id)) },
  ];
  return `${dentikTable('hrShTypes', { cols, list:HR.shifts||[], paging:false, emptyText:'هنوز نوع شیفتی تعریف نشده', rowClick: HR.manage ? x=>`hrShiftOpen(${x.id})` : null })}
    <div class="tf-note">تأخیر هر ورود از ساعت شروع شیفت همان روز و دقیقه‌های ارفاق حساب می‌شود.</div>`;
}
/* تقویم ماه: هر روز شیفت‌ها با تعداد نفر؛ کلیک روی روز = فهرست نفرات و تغییر همان روز */
function hrShMonthDays(){
  const ym = hrYM('hrSh'), len = calendarMonthLength(ym.month), mi = MONTHS.indexOf(ym.month)+1, y = parseFa(ym.year);
  return Array.from({ length:len }, (_, i)=>{ const key = y*10000 + mi*100 + i+1; return { d:i+1, key, wd:hrKeyWd(key) }; });
}
function hrShDayGroups(key){
  const g = {};
  hrShPeople().forEach(e=>{ const sh = hrShiftFor(e.id, key); const k = sh.src==='general' ? 'none' : sh.holiday ? 'hol' : String(sh.id); (g[k] = g[k] || { sh, list:[] }).list.push({ e, sh }); });
  return g;
}
function hrShCalHtml(bar){
  const days = hrShMonthDays(), t = getCurrentPersianYMD(), today = finKey(t.year, t.month, t.day), filt = state.hrShFilter || '';
  const cell = dd => {
    const g = hrShDayGroups(dd.key), hol = (HR.holidays||{})[dd.key];
    const pills = Object.keys(g).filter(k=>k!=='none' && (!filt || k===filt)).map(k=>{ const x = g[k], off = x.sh.off, c = x.sh.holiday ? '#EB5757' : hrShColor(hrShiftById(x.sh.id));
      return { off, html:`<span class="shc-pill ${off?'off':''}" style="--c:${c}"><i></i><span>${x.sh.title}</span><b class="num">${fmtNum(x.list.length)}</b></span>` }; })
      .sort((a,b)=>a.off - b.off).map(x=>x.html).join('');
    return `<div class="shc-day ${dd.key===today?'today':''} ${hol?'hol':''} ${dd.wd===6?'fri':''}" onclick="hrShDayOpen(${dd.key})">
      <div class="shc-n"><b class="num">${faDigits(dd.d)}</b>${hol ? `<span>${hol.title}${hol.open ? ' · باز' : ''}</span>` : ''}</div>${pills}</div>`;
  };
  const lead = days.length ? days[0].wd : 0;
  const filterSel = `<select class="shc-filter" onchange="state.hrShFilter=this.value;render()">${[['','همهٔ شیفت‌ها']].concat((HR.shifts||[]).map(x=>[String(x.id), x.title])).map(([k,l])=>`<option value="${k}" ${k===filt?'selected':''}>${l}</option>`).join('')}</select>`;
  return `<div class="shc">${bar(filterSel)}<div class="shc-head">${HR_WD_FULL.map(w=>`<div>${w}</div>`).join('')}</div>
    <div class="shc-grid">${'<div class="shc-day empty"></div>'.repeat(lead)}${days.map(cell).join('')}</div></div>
    <div class="tf-note">روی هر روز بزنید تا نفرات هر شیفت را ببینید${HR.manage ? '، شیفت یک نفر را برای همان روز عوض کنید یا روز را تعطیل رسمی بزنید' : ''}.</div>`;
}
function hrShDayOpen(key){ state.hrShDay = key; render(); }
function hrShDayClose(){ state.hrShDay = null; render(); }
function hrShDayModalHtml(){
  const key = state.hrShDay; if(!key || state.page!=='hr') return '';
  const g = hrShDayGroups(key), hol = (HR.holidays||{})[key], ed = HR.manage;
  const order = Object.keys(g).sort((a,b)=>(g[a].sh.off?1:0) - (g[b].sh.off?1:0));
  const sec = k => { const x = g[k], c = k==='none' ? '#9AA0A6' : x.sh.holiday ? '#EB5757' : hrShColor(hrShiftById(x.sh.id));
    const head = k==='none' ? 'شیفت پیش‌فرض' : x.sh.holiday ? x.sh.title : hrShiftLabel(hrShiftById(x.sh.id)||x.sh);
    return `<div class="shd-sec"><div class="shd-h"><i style="background:${c}"></i>${head} <span class="num">(${fmtNum(x.list.length)})</span></div>
      ${x.list.map(({ e, sh })=>`<div class="shd-row"><b>${e.name}</b><span class="fin-dim">${(hrPos(e.positionId)||{}).title||'بدون سمت'}${sh.src==='day' ? ' · تغییر همین روز' : ''}</span>
        ${ed ? hrSel(`shd-${e.id}`, hrShiftOpts('— طبق الگو —'), (HR.empDays||{})[`${e.id}:${key}`] || '', `onchange="hrShDaySet(${e.id},${key},this.value)"`) : ''}</div>`).join('')}</div>`; };
  const holCtl = ed ? `<div class="shd-hol">${hrSel('shd-hol', [['','روز عادی'],['closed','تعطیل رسمی — شرکت بسته'],['open','تعطیل رسمی — شرکت باز']], hol ? (hol.open ? 'open' : 'closed') : '')}
      <input id="shd-hol-title" placeholder="عنوان (مثلاً عید فطر)" value="${hrQ(hol ? hol.title : '')}"/><button class="btn small" onclick="hrShHolSet(${key})">ثبت</button></div>` : (hol ? `<div class="shd-hol">${hol.title}${hol.open ? ' — شرکت باز است' : ''}</div>` : '');
  return stdFormHtml({ entity:'شیفت‌های روز', isEdit:true, name:`${HR_WD_FULL[hrKeyWd(key)]} ${hrKeyLabel(key)}`, width:560, readOnly:true, noPrint:true, onClose:'hrShDayClose', body:`${holCtl}${order.map(sec).join('') || '<div class="fin-dim">کارمند فعالی نیست</div>'}` });
}
async function hrShDaySet(emp, key, shiftId){
  try{ await api('hr_emp_days_save', {method:'POST', body:{ employeeId:emp, keys:[key], shiftId }}); await hrReload(); showToast('ثبت شد'); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function hrShHolSet(key){
  const v = hrV('shd-hol'), [y, m, d] = hrKeyYMD(key);
  try{
    if(!v) await api('hr_holiday_delete', {method:'POST', body:{ key }});
    else await api('hr_holiday_save', {method:'POST', body:{ year:String(y), month:MONTHS[m-1], day:String(d), title:hrV('shd-hol-title').trim(), open: v==='open' }});
    await hrReload(); showToast('ثبت شد');
  } catch(e){ alert(e.message||'خطا در ثبت'); }
}
/* الگوی هفتگی: هر نفر یک ردیف، هر روز هفته یک شیفت (یک هفته در میان = دو شیفت) */
function hrShWeekCell(e, wd){
  const r = ((HR.empWeek||{})[e.id] || {})[wd];
  if(!r) return '<span class="fin-dim">—</span>';
  const a = hrShiftById(r.shiftId), b = r.altId ? hrShiftById(r.altId) : null;
  const pill = sh => sh ? `<span class="shc-pill ${sh.off?'off':''}" style="--c:${hrShColor(sh)}"><i></i><span>${sh.title}</span></span>` : '';
  const offPill = '<span class="shc-pill off"><i></i><span>تعطیل</span></span>';
  if(r.shiftId===-1 && !r.altId) return offPill;
  if(r.shiftId===-1 || r.altId===-1) return `<span class="shw-alt" title="یک هفته در میان">${r.shiftId===-1 ? offPill : pill(a)}<span class="shw-x">⇄</span>${r.altId===-1 ? offPill : pill(b)}</span>`;
  return b ? `<span class="shw-alt" title="یک هفته در میان">${pill(a)}<span class="shw-x">⇄</span>${pill(b)}</span>` : pill(a);
}
function hrShWeekHtml(){
  const cols = [
    { id:'name', label:'کارمند', align:'right', strong:true, filter:true, sort:e=>e.name, text:e=>e.name, cell:e=>e.name },
    { id:'pos', label:'سمت', filter:true, text:e=>(hrPos(e.positionId)||{}).title||'', cell:e=>(hrPos(e.positionId)||{}).title||'—' },
    ...HR_WD_FULL.map((w, wd)=>({ id:'d'+wd, label:w, text:e=>{ const r = ((HR.empWeek||{})[e.id]||{})[wd]; return r ? (hrShiftById(r.shiftId)||{}).title||'' : ''; }, cell:e=>hrShWeekCell(e, wd) })),
  ];
  return `${dentikTable('hrShWeek', { cols, list:hrShPeople(), emptyText:'کارمند فعالی نیست', rowClick: HR.manage ? e=>`hrWeekOpen(${e.id})` : null })}
    <div class="tf-note">روی هر نفر بزنید تا شیفت هر روز هفته‌اش را تعیین کنید. روزی که خالی است از شیفت ثابت سمت (تب «سمت‌ها») یا شیفت پیش‌فرض (تنظیمات منابع انسانی) پیروی می‌کند.</div>`;
}
function hrWeekOpen(id){ state.hrWeekForm = { id }; sfForgetInputs('hrWeekClose'); render(); }
function hrWeekClose(){ state.hrWeekForm = null; render(); }
/* دو تاریخ بعدیِ هر روز هفته برای انتخاب «هفتهٔ شیفت اول» */
function hrKeyNext(k){ let [y, m, d] = hrKeyYMD(k); d++; if(d > calendarMonthLength(MONTHS[m-1])){ d = 1; m++; if(m > 12){ m = 1; y++; } } return y*10000 + m*100 + d; }
function hrNextOfWd(wd){ const t = getCurrentPersianYMD(), out = []; let k = finKey(t.year, t.month, t.day);
  for(let i=0; i<21 && out.length<2; i++, k = hrKeyNext(k)) if(hrKeyWd(k)===wd) out.push(k); return out; }
function hrWeekFormHtml(){
  const f = state.hrWeekForm; if(!f) return '';
  const e = hrEmp(f.id); if(!e) return '';
  const W = (HR.empWeek||{})[e.id] || {};
  const row = wd => { const r = W[wd] || {}, alt = !!r.altId, next = hrNextOfWd(wd), anc = r.anchor || next[0];
    /* «شروع» به نزدیک‌ترین همان روز هفته در آینده برده می‌شود تا انتخاب ساده بماند */
    const ancNow = anc && next.length===2 ? (Math.floor((hrKeyAbs(next[0]) - hrKeyAbs(anc)) / 7) % 2 === 0 ? next[0] : next[1]) : next[0];
    const withOff = empty => [['', empty], ['-1', 'تعطیل']].concat((HR.shifts||[]).map(x=>[x.id, hrShiftLabel(x)]));
    return `<div class="shw-row"><b>${HR_WD_FULL[wd]}</b>${hrSel(`hw-s-${wd}`, withOff('— طبق سمت —'), r.shiftId||'')}
      <label class="ts-row"><input type="checkbox" id="hw-a-${wd}" ${alt?'checked':''} onchange="document.getElementById('hw-x-${wd}').style.display=this.checked?'':'none'"/> یک هفته در میان</label>
      <div class="shw-x" id="hw-x-${wd}" style="${alt?'':'display:none'}">${hrSel(`hw-b-${wd}`, withOff('— انتخاب کنید —'), r.altId||'')}
        <span class="fin-dim">شیفت اول از</span>${hrSel(`hw-k-${wd}`, next.map((k, i)=>[k, `${i ? 'هفتهٔ بعد' : 'این هفته'} (${hrKeyLabel(k)})`]), ancNow)}</div></div>`; };
  return stdFormHtml({ entity:'الگوی هفتگی', isEdit:true, name:e.name, width:640, noPrint:true, onSave:'hrWeekSave()', onClose:'hrWeekClose', body:`
    ${[0,1,2,3,4,5,6].map(row).join('')}
    <div class="de-hint">«یک هفته در میان»: در هفته‌ای که انتخاب می‌کنید شیفت اول، هفتهٔ بعدش شیفت دوم و همین‌طور به نوبت.</div>` });
}
async function hrWeekSave(){
  const f = state.hrWeekForm, days = [];
  for(let wd=0; wd<7; wd++){ const s = +hrV(`hw-s-${wd}`) || 0, alt = (document.getElementById(`hw-a-${wd}`)||{}).checked;
    const b = alt ? +hrV(`hw-b-${wd}`)||0 : 0, k = alt ? +hrV(`hw-k-${wd}`)||0 : 0;
    /* «یک هفته در میان» بدون شیفت هفتهٔ اول/دوم قبلاً بی‌صدا کنار گذاشته می‌شد */
    if(alt && (!s || !b)){ alert(`${HR_WD_FULL[wd]}: برای «یک هفته در میان» شیفت هر دو هفته را انتخاب کنید (یکی می‌تواند «تعطیل» باشد).`); return false; }
    if(alt && !k){ alert(`${HR_WD_FULL[wd]}: هفتهٔ شروع شیفت اول را انتخاب کنید.`); return false; }
    if(!s) continue;
    days.push({ wd, shiftId:s, altShiftId:b, anchorKey:k }); }
  try{ await api('hr_emp_week_save', {method:'POST', body:{ employeeId:f.id, days }}); SF_DIRTY.hrWeekClose = false; state.hrWeekForm = null; await hrReload(); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
/* تعطیلات رسمی */
function hrShHolidaysHtml(){
  const list = Object.keys(HR.holidays||{}).map(k=>Object.assign({ key:+k }, HR.holidays[k])).sort((a,b)=>b.key-a.key);
  const cols = [
    { id:'date', label:'تاریخ', sort:h=>h.key, text:h=>hrKeyLabel(h.key), cell:h=>`${hrKeyLabel(h.key)} <span class="fin-dim">${HR_WD_FULL[hrKeyWd(h.key)]}</span>` },
    { id:'title', label:'عنوان', align:'right', strong:true, filter:true, text:h=>h.title, cell:h=>h.title },
    { id:'open', label:'شرکت', filter:true, text:h=>h.open ? 'باز' : 'بسته', cell:h=>stPill(h.open ? 'باز — فقط شیفت‌های تعطیلات' : 'بسته', h.open ? 'b' : 'r') },
    ...(HR.manage ? [{ id:'x', label:'', cell:h=>`<button class="icon-only-btn" title="حذف" onclick="event.stopPropagation();hrHolDelete(${h.key})">${ICO.trash}</button>` }] : []),
  ];
  return `${dentikTable('hrShHol', { cols, list, emptyText:'تعطیل رسمی‌ای ثبت نشده' })}
    <div class="tf-note">روزی که «شرکت باز» است فقط شیفت‌هایی کار می‌کنند که در فرم شیفت «در تعطیلات رسمی کار می‌کند» دارند (مثل شیفت فروش)؛ بقیه آن روز تعطیل‌اند. جمعه‌ها با الگوی هفتگی تعطیل می‌شوند و لازم نیست اینجا بیایند.</div>`;
}
function hrHolFormHtml(){
  if(!state.hrHolForm) return '';
  return stdFormHtml({ entity:'تعطیل رسمی', isEdit:false, name:'', width:420, noPrint:true, onSave:'hrHolAdd()', onClose:'hrHolClose', body:`
    <div class="field"><label>تاریخ</label>${calendarPopupHtml('hrhol', '', '', '')}</div>
    <div class="field"><label>عنوان</label><input id="hrhol-title" placeholder="مثلاً تاسوعا"/></div>
    <label class="ts-row"><input type="checkbox" id="hrhol-open"/><span>شرکت باز است (فقط شیفت‌هایی که «در تعطیلات کار می‌کند» دارند)</span></label>` });
}
function hrHolClose(){ state.hrHolForm = false; render(); }
async function hrHolAdd(){
  const c = hrCal('hrhol'); if(!c.day) return alert('تاریخ را انتخاب کنید');
  try{ await api('hr_holiday_save', {method:'POST', body:{ year:c.year, month:c.month, day:c.day, title:hrV('hrhol-title').trim(), open:(document.getElementById('hrhol-open')||{}).checked }});
    state.hrholCalPick = null; state.hrHolForm = false; SF_DIRTY.hrHolClose = false; await hrReload(); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function hrHolDelete(key){
  if(!await dkConfirm('این تعطیل رسمی حذف شود؟')) return;
  try{ await api('hr_holiday_delete', {method:'POST', body:{ key }}); await hrReload(); } catch(e){ alert(e.message||'خطا'); }
}
/* تقویم واحدها (0026): شیفت یک واحد در روزهای انتخابی */
function hrShUnitsHtml(bar){
  const ed = HR.manage, days = hrShMonthDays(), ym = hrYM('hrSh'), mi = MONTHS.indexOf(ym.month)+1, y = parseFa(ym.year), len = days.length;
  const units = [{ id:0, name:'همهٔ واحدها' }].concat(BUSINESS_UNITS.map(u=>({ id:+u.id, name:u.name })));
  const sel = state.hrShSel || {};
  const cell = (u, dd) => { const id = HR.shiftDays[`${u.id}:${dd.key}`], sh = id ? hrShiftById(id) : null, on = sel[`${u.id}:${dd.key}`];
    return `<td class="sh-c ${on?'on':''} ${dd.wd===6?'fri':''}" ${ed ? `onclick="hrShToggle(${u.id},${dd.key})"` : ''} title="${sh ? hrShiftLabel(sh) : ''}" style="${sh ? `background:${hrShColor(sh)}26` : ''}">${sh ? (sh.off ? '—' : sh.title.slice(0, 3)) : ''}</td>`; };
  const nSel = Object.keys(sel).length;
  return `${ed && HR.shifts.length ? `<div class="sh-bar">${nSel ? `<b class="num">${fmtNum(nSel)}</b> روز انتخاب شده` : 'روزها را در جدول انتخاب کنید (روی نام واحد = همهٔ روزهای ماه، روی عنوان روز = آن روز در همهٔ واحدها)'}
      ${nSel ? `${hrSel('hr-sh-apply', hrShiftOpts('— برگشت به الگوی هر نفر —'), '')}<button class="btn small" onclick="hrShApply()">اعمال</button><button class="btn secondary small" onclick="state.hrShSel=null;render()">لغو انتخاب</button>` : ''}</div>` : ''}
    <div class="sh-wrap">${bar}<table class="sh-grid"><thead><tr><th class="sh-u"></th>${days.map(dd=>`<th class="${dd.wd===6?'fri':''}" ${ed ? `onclick="hrShCol(${dd.key})"` : ''}><span>${HR_WD[dd.wd]}</span><b class="num">${faDigits(dd.d)}</b></th>`).join('')}</tr></thead>
      <tbody>${units.map(u=>`<tr><th class="sh-u" ${ed ? `onclick="hrShRow(${u.id},${y*10000 + mi*100},${len})"` : ''}>${u.name}</th>${days.map(dd=>cell(u, dd)).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="tf-note">برای وقتی که یک واحد در روزهای خاصی شیفت دیگری دارد (مثلاً همه در یک روز تعطیل). این تقویم بر الگوی هفتگی و تعطیلات مقدم است؛ تغییر یک روز برای یک نفر (از تقویم) بر همه.</div>`;
}
function hrShToggle(u, k){ const s = state.hrShSel = state.hrShSel || {}; const id = `${u}:${k}`; if(s[id]) delete s[id]; else s[id] = 1; render(); }
function hrShRow(u, base, len){ const s = state.hrShSel = state.hrShSel || {}; const keys = Array.from({ length:len }, (_, i)=>`${u}:${base+i+1}`); const all = keys.every(k=>s[k]); keys.forEach(k=>{ if(all) delete s[k]; else s[k] = 1; }); render(); }
function hrShCol(k){ const s = state.hrShSel = state.hrShSel || {}; const keys = [0].concat(BUSINESS_UNITS.map(u=>+u.id)).map(u=>`${u}:${k}`); const all = keys.every(x=>s[x]); keys.forEach(x=>{ if(all) delete s[x]; else s[x] = 1; }); render(); }
async function hrShApply(){
  const sel = state.hrShSel || {}, shiftId = hrV('hr-sh-apply'), by = {};
  Object.keys(sel).forEach(x=>{ const [u, k] = x.split(':'); (by[u] = by[u] || []).push(+k); });
  try{ for(const u of Object.keys(by)) await api('hr_shift_days_save', {method:'POST', body:{ unitId:+u, shiftId, keys:by[u] }});
    state.hrShSel = null; await hrReload(); showToast('شیفت‌ها ثبت شد'); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
/* فرم نوع شیفت (+ پنجره‌های روز، الگوی هفتگی و ورود از اکسل که همین‌جا رندر می‌شوند) */
function hrShiftOpen(id){ state.hrShiftForm = { id }; sfForgetInputs('hrShiftClose'); render(); }
function hrShiftClose(){ state.hrShiftForm = null; render(); }
function hrShiftFormHtml(){
  const f = state.hrShiftForm; if(!f) return hrShDayModalHtml() + hrWeekFormHtml() + hrImpHtml() + hrHolFormHtml();
  const x = f.id==='new' ? null : hrShiftById(f.id);
  return stdFormHtml({ entity:'شیفت', isEdit:!!x, name: x ? x.title : '', width:460, noPrint:true, onSave:'hrShiftSave()', onClose:'hrShiftClose', onDelete: x ? `hrShiftDelete(${x.id})` : null, body:`
    <div class="field"><label>عنوان</label><input id="hrsh-title" value="${hrQ(x && x.title)}" placeholder="مثلاً شیفت فروش، شیفت اداری، تعطیل"/></div>
    <label class="ts-row"><input type="checkbox" id="hrsh-off" ${x && x.off ? 'checked' : ''} onchange="document.getElementById('hrsh-week').style.display=this.checked?'none':''"/> شیفت تعطیل (بدون ساعت کاری)</label>
    <div id="hrsh-week" ${x && x.off ? 'style="display:none"' : ''}>
      <div class="settings-h" style="margin:4px 0 6px">روزها و ساعت کاری</div>
      <table class="hrsh-wk"><thead><tr><th>روز</th><th>کاری</th><th>شروع</th><th>پایان</th><th title="این روز فقط یک هفته در میان کاری است">یک هفته در میان</th></tr></thead><tbody>${HR_WD_FULL.map((dn, i)=>{
        const h = x ? hrShiftDayHours(x, i) : (i===6 ? null : { s:'09:00', e:'18:00' }), on = !!h, dh = h || { s:(x && x.start) || '09:00', e:(x && x.end) || '18:00' };
        return `<tr class="${on ? '' : 'off'}"><td>${dn}</td><td><input type="checkbox" id="hrsh-on-${i}" ${on ? 'checked' : ''} onchange="this.closest('tr').classList.toggle('off', !this.checked)"/></td>
          <td><input id="hrsh-s-${i}" class="num" value="${hrQ(faDigits(dh.s))}" placeholder="۰۹:۰۰" oninput="faDigitsInput(this)"/></td>
          <td><input id="hrsh-e-${i}" class="num" value="${hrQ(faDigits(dh.e))}" placeholder="۱۸:۰۰" oninput="faDigitsInput(this)"/></td>
          <td><input type="checkbox" id="hrsh-a-${i}" ${h && h.a ? 'checked' : ''} onchange="hrShAltToggle()"/></td></tr>`; }).join('')}
        ${(()=>{ const hh = x && x.holHours, on = !!hh || !!(x && x.onHoliday && !hh), dh = hh || { s:(x && x.start) || '09:00', e:(x && x.end) || '14:00' };
          return `<tr class="hrsh-hol ${on ? '' : 'off'}"><td>تعطیلات رسمی</td><td><input type="checkbox" id="hrsh-hol" ${on ? 'checked' : ''} onchange="this.closest('tr').classList.toggle('off', !this.checked)" title="در تعطیلات رسمیِ «شرکت باز» کار می‌کند"/></td>
            <td><input id="hrsh-hs" class="num" value="${hrQ(faDigits(dh.s))}" placeholder="۰۹:۰۰" oninput="faDigitsInput(this)"/></td>
            <td><input id="hrsh-he" class="num" value="${hrQ(faDigits(dh.e))}" placeholder="۱۴:۰۰" oninput="faDigitsInput(this)"/></td><td></td></tr>`; })()}</tbody></table>
      ${(()=>{ const t = getCurrentPersianYMD(), now = hrWeekSatAbs(finKey(t.year, t.month, t.day)), nxt = now + 7;
        const anc = x && x.altAnchor ? x.altAnchor : now, cur = (((Math.floor((anc - now) / 7)) % 2) + 2) % 2 === 0 ? now : nxt;
        return `<div class="field" id="hrsh-alt-wrap" style="${x && x.week && x.week.some(h=>h && h.a) ? '' : 'display:none'}"><label>روزهای «یک هفته در میان» از کدام هفته کاری‌اند؟</label>
          <select id="hrsh-anchor"><option value="${now}" ${cur===now?'selected':''}>همین هفته، بعد هر دو هفته یک بار</option><option value="${nxt}" ${cur===nxt?'selected':''}>هفتهٔ بعد، بعد هر دو هفته یک بار</option></select></div>`; })()}
      <div class="de-hint">مثلاً شیفت اداری: شنبه تا چهارشنبه ۹ تا ۱۸، پنجشنبه ۹ تا ۱۴، جمعه تعطیل. برای یکسان کردن روزهای کاری با شنبه:
        <a href="#" onclick="event.preventDefault();hrShWeekCopy()">همه مثل شنبه</a></div>
    </div>
    <div class="sf-row"><div class="field"><label>ارفاق تأخیر (دقیقه)</label><input id="hrsh-grace" class="num" value="${hrQ(faDigits(x ? x.grace : 0))}" oninput="faDigitsInput(this)"/></div></div>
    <div class="sf-row"><div class="field"><label>رنگ</label><input type="color" id="hrsh-color" value="${hrQ(hrShColor(x))}"/></div>
</div>
    <div class="de-hint">«تعطیلات رسمی»: اگر تیک بخورد، این شیفت در تعطیل رسمیِ «شرکت باز» با همین ساعت‌ها کار می‌کند؛ بی تیک، آن روز تعطیل است.</div>` });
}
function hrShAltToggle(){ const any = [0,1,2,3,4,5,6].some(i=>(document.getElementById('hrsh-a-'+i)||{}).checked), w = document.getElementById('hrsh-alt-wrap'); if(w) w.style.display = any ? '' : 'none'; }
function hrShWeekCopy(){ const s = hrV('hrsh-s-0'), e = hrV('hrsh-e-0'); for(let i=1; i<7; i++){ const on = document.getElementById('hrsh-on-'+i); if(on && on.checked){ document.getElementById('hrsh-s-'+i).value = s; document.getElementById('hrsh-e-'+i).value = e; } } }
async function hrShiftSave(){
  const f = state.hrShiftForm, v = id => toLatinDigits(hrV(id)).trim(), off = !!(document.getElementById('hrsh-off')||{}).checked;
  const week = HR_WD_FULL.map((_, i)=>(document.getElementById('hrsh-on-'+i)||{}).checked ? { s:v('hrsh-s-'+i), e:v('hrsh-e-'+i), ...((document.getElementById('hrsh-a-'+i)||{}).checked ? { a:1 } : {}) } : null);
  const holOn = !!(document.getElementById('hrsh-hol')||{}).checked, altAnchor = week.some(h=>h && h.a) ? +hrV('hrsh-anchor') || 0 : 0;
  const first = week.find(Boolean) || { s:'09:00', e:'18:00' };
  if(!off && !week.some(Boolean)){ alert('دست‌کم یک روز کاری انتخاب کنید (یا «شیفت تعطیل» را بزنید).'); return false; }
  try{ await api('hr_shift_save', {method:'POST', body:{ id: f.id==='new' ? 0 : f.id, title:hrV('hrsh-title').trim(), start:first.s, end:first.e, week, grace:v('hrsh-grace'), off,
      color:hrV('hrsh-color'), onHoliday:holOn, holiday: holOn ? { s:v('hrsh-hs'), e:v('hrsh-he') } : null, altAnchor }});
    SF_DIRTY.hrShiftClose = false; state.hrShiftForm = null; await hrReload(); showToast('ثبت شد'); return true; }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function hrShiftDelete(id){
  if(!await dkConfirm('این شیفت حذف شود؟ روزها و الگوهایی که این شیفت را دارند خالی می‌شوند.')) return;
  try{ await api('hr_shift_delete', {method:'POST', body:{id}}); SF_DIRTY.hrShiftClose = false; state.hrShiftForm = null; await hrReload(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- ورود از اکسل سامانهٔ حضور و غیاب قبلی (هر فایل یک نفر؛ ستون‌ها: تاریخ، روز، نام شیفت، ورود، خروج، …، توضیحات) ----
   از فایل: حضورها (روزهایی که در DENTIK ثبت نشده)، مرخصی روزانه، غیبت (فقط روزهای گذشته)، الگوی هفتگی هر نفر از نام شیفت‌ها
   (روزی که شیفتش هفته به هفته عوض می‌شود = یک هفته در میان) و تعطیلات رسمی (روز غیرجمعه‌ای که بیشتر نفرات «تعطیل» دارند). */
const hrImpNorm = t => String(t||'').replace(/[\s‌‏]+/g, '').replace(/ي/g,'ی').replace(/ك/g,'ک');
function hrImpOpen(){ state.hrImp = { step:'pick' }; render(); }
function hrImpClose(){ state.hrImp = null; render(); }
async function hrImpRead(input){
  const files = [...(input.files||[])]; if(!files.length) return;
  if(typeof XLSX==='undefined') return alert('کتابخانهٔ اکسل بارگذاری نشده؛ صفحه را دوباره باز کنید');
  const t = getCurrentPersianYMD(), today = finKey(t.year, t.month, t.day), people = [];
  for(const f of files){
    try{
      const wb = XLSX.read(await f.arrayBuffer(), { type:'array' });
      wb.SheetNames.forEach(sn=>{
        const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header:1, raw:false, defval:'' });
        const H = (rows[0]||[]).map(h=>String(h).trim()), col = n => H.indexOf(n);
        const ci = { date:col('تاریخ'), shift:col('نام شیفت'), in:col('ورود'), out:col('خروج'), leave:col('مرخصی روزانه'), abs:col('غیبت'), note:col('توضیحات') };
        if(ci.date<0 || ci.shift<0) return;
        const days = [];
        rows.slice(1).forEach(r=>{
          const m = String(r[ci.date]||'').match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/); if(!m) return;
          const key = +m[1]*10000 + +m[2]*100 + +m[3], tm = v => (String(v||'').match(/\d{1,2}:\d{2}/g)||[]);
          const ins = ci.in>=0 ? tm(r[ci.in]) : [], outs = ci.out>=0 ? tm(r[ci.out]) : [], val = i => i>=0 ? String(r[i]||'').trim() : '';
          days.push({ key, y:m[1], m:MONTHS[+m[2]-1], d:String(+m[3]), shift:String(r[ci.shift]||'').trim(), in:ins[0]||'', out:outs.length ? outs[outs.length-1] : '',
            leave: /بله/.test(val(ci.leave)), absent: val(ci.abs) && val(ci.abs)!=='---', note: val(ci.note)!=='---' ? val(ci.note) : '' });
        });
        if(days.length) people.push({ sheet:sn, file:f.name, days, empId:(HR.employees.find(e=>hrImpNorm(e.name)===hrImpNorm(sn))||{}).id||'' });
      });
    } catch(e){ alert(`فایل ${f.name} خوانده نشد: ${e.message||e}`); }
  }
  if(!people.length) return alert('در فایل‌ها برگه‌ای با ستون‌های «تاریخ» و «نام شیفت» پیدا نشد');
  /* تعطیلات رسمی: روزهای غیرجمعه که دست‌کم نیمی از نفرات «تعطیل» دارند ولی همان روز هفته معمولاً سر کارند */
  const isOff = s => /^تعطیل/.test(hrImpNorm(s));
  const usual = p => { const c = {}; p.days.forEach(x=>{ const wd = hrKeyWd(x.key); (c[wd] = c[wd] || [0,0])[isOff(x.shift) ? 1 : 0]++; }); return c; };
  people.forEach(p=>{ p.usual = usual(p); });
  const keys = [...new Set(people.flatMap(p=>p.days.map(x=>x.key)))].sort();
  const holidays = [];
  keys.forEach(k=>{ const wd = hrKeyWd(k); if(wd===6) return;
    const on = people.map(p=>({ p, x:p.days.find(x=>x.key===k) })).filter(o=>o.x);
    const odd = on.filter(o=>isOff(o.x.shift) && (o.p.usual[wd]||[0,0])[0] > (o.p.usual[wd]||[0,0])[1]);
    if(on.length && odd.length >= Math.ceil(on.length/2)) holidays.push({ key:k, title:'تعطیل رسمی', open: on.some(o=>!isOff(o.x.shift)) });
  });
  const hol = new Set(holidays.map(h=>h.key));
  /* الگوی هفتگی: نام شیفت هر روز هفته (بدون تعطیلات رسمی)؛ اگر دو نام هفته به هفته جابه‌جا شوند = یک هفته در میان */
  people.forEach(p=>{
    p.week = [];
    for(let wd=0; wd<7; wd++){
      const L = p.days.filter(x=>hrKeyWd(x.key)===wd && !hol.has(x.key) && x.shift);
      if(!L.length) continue;
      const names = [...new Set(L.map(x=>x.shift))];
      if(names.length===1){ p.week.push({ wd, shift:names[0] }); continue; }
      const alt = L.every((x, i)=>!i || x.shift !== L[i-1].shift) && names.length===2;
      if(alt){ /* شروع: آخرین هفته‌ای که شیفت کاری (نه تعطیل) داشت */
        const work = L.filter(x=>!isOff(x.shift)), a = (work.length ? work : L)[(work.length ? work : L).length-1];
        p.week.push({ wd, shift:a.shift, alt:names.find(n=>n!==a.shift), anchorKey:a.key });
      } else { const c = {}; L.forEach(x=>{ c[x.shift] = (c[x.shift]||0)+1; }); p.week.push({ wd, shift:Object.keys(c).sort((a,b)=>c[b]-c[a])[0] }); }
    }
    /* ردیف‌های حضور: حاضر (ورود/خروج)، مرخصی، غیبت (فقط گذشته)؛ روزهای تعطیل و آینده نه */
    p.att = p.days.filter(x=>x.key <= today).map(x=>{
      if(x.in) return { year:x.y, month:x.m, day:x.d, in:x.in, out:x.key===today ? '' : x.out, kind:'present', note:x.note && x.note!=='تردد ناقص' ? x.note : '' };
      if(x.leave) return { year:x.y, month:x.m, day:x.d, kind:'leave', note:x.note || 'مرخصی روزانه' };
      if(x.absent && x.key < today && !isOff(x.shift)) return { year:x.y, month:x.m, day:x.d, kind:'absent', note:'' };
      return null;
    }).filter(Boolean);
    p.from = p.days[0].key; p.to = p.days[p.days.length-1].key;
  });
  state.hrImp = { step:'review', people, holidays, week:true };
  render();
}
function hrImpHtml(){
  const s = state.hrImp; if(!s) return '';
  if(s.step==='pick') return stdFormHtml({ entity:'ورود حضور و غیاب از اکسل', isEdit:true, name:'', width:560, readOnly:true, noPrint:true, onClose:'hrImpClose', body:`
    <p>فایل‌های اکسل خروجی سامانهٔ حضور و غیاب قبلی را انتخاب کنید (هر فایل یک نفر؛ نام برگه = نام کارمند).</p>
    <input type="file" accept=".xlsx,.xls" multiple onchange="hrImpRead(this)"/>
    <div class="de-hint">چیزی جایگزین نمی‌شود: روزهایی که در DENTIK حضور دارند دست نمی‌خورند. قبل از ثبت، خلاصه را می‌بینید.</div>` });
  const shName = n => { const sh = (HR.shifts||[]).find(x=>hrImpNorm(x.title)===hrImpNorm(n)); return sh ? sh.title : `${n} <span class="fin-dim">(ساخته می‌شود)</span>`; };
  const wk = p => p.week.map(w=>`<div><b>${HR_WD_FULL[w.wd]}</b>: ${shName(w.shift)}${w.alt ? ` / ${shName(w.alt)} — یک هفته در میان (شیفت اول از ${hrKeyLabel(w.anchorKey)})` : ''}</div>`).join('');
  const cnt = (p, k) => fmtNum(p.att.filter(a=>a.kind===k).length);
  return stdFormHtml({ entity:'ورود حضور و غیاب از اکسل', isEdit:true, name:'', width:760, noPrint:true, onSave:'hrImpSave()', saveLabel:'ثبت', onClose:'hrImpClose', body:`
    ${s.people.map((p, i)=>`<div class="hri-p"><div class="hri-h"><b>${p.sheet}</b><span class="fin-dim">${hrKeyLabel(p.from)} تا ${hrKeyLabel(p.to)}</span>
        ${hrSel(`hri-e-${i}`, [['', '— کارمند را انتخاب کنید —']].concat(hrShPeople().map(e=>[e.id, e.name])), p.empId)}</div>
      <div class="fin-dim">حاضر ${cnt(p,'present')} روز · مرخصی ${cnt(p,'leave')} · غیبت ${cnt(p,'absent')}</div>
      <details><summary>الگوی هفتگی از فایل</summary><div class="hri-w">${wk(p) || '—'}</div></details></div>`).join('')}
    <div class="hri-p"><b>تعطیلات رسمی پیداشده</b>${s.holidays.length ? s.holidays.map(h=>`<div>${hrKeyLabel(h.key)} ${HR_WD_FULL[hrKeyWd(h.key)]} — ${h.open ? 'شرکت باز (فقط شیفت‌های تعطیلات)' : 'شرکت بسته'}</div>`).join('') : '<div class="fin-dim">—</div>'}
      <div class="de-hint">عنوانشان را بعداً در «تعطیلات رسمی» بنویسید.</div></div>
    <label class="ts-row"><input type="checkbox" id="hri-week" ${s.week?'checked':''}/> الگوی هفتگی هر نفر هم از فایل ساخته شود (الگوی فعلی همان نفر جایگزین می‌شود)</label>` });
}
async function hrImpSave(){
  const s = state.hrImp, week = (document.getElementById('hri-week')||{}).checked;
  const people = s.people.map((p, i)=>({ employeeId:+hrV(`hri-e-${i}`)||0, att:p.att, ...(week ? { week:p.week } : {}) }));
  const miss = s.people.filter((p, i)=>!people[i].employeeId).map(p=>p.sheet);
  if(miss.length && !await dkConfirm(`برای ${miss.join('، ')} کارمندی انتخاب نشده و وارد نمی‌شود. ادامه؟`)) return;
  const ids = people.map(p=>p.employeeId).filter(Boolean); if(new Set(ids).size !== ids.length) return alert('یک کارمند برای دو فایل انتخاب شده است');
  try{ const r = await api('hr_att_import', {method:'POST', body:{ people:people.filter(p=>p.employeeId), holidays:s.holidays }});
    state.hrImp = null; await hrReload();
    alert(`ثبت شد: ${fmtNum(r.attendance)} روز حضور/مرخصی/غیبت${r.skipped ? ` (${fmtNum(r.skipped)} روز از قبل ثبت شده بود و دست نخورد)` : ''}، الگوی ${fmtNum(r.weeks)} نفر، ${fmtNum(r.holidays)} تعطیل رسمی${r.shiftsMade ? `، ${fmtNum(r.shiftsMade)} نوع شیفت تازه (ساعتش را در «شیفت‌ها» درست کنید)` : ''}`);
    return true;
  } catch(e){ alert(e.message||'خطا در ثبت'); }
}

/* ---- ورود و خروج کشویی (داشبورد هر نفر) ---- */
function hrPunchSliderHtml(){
  if(typeof HR==='undefined') return '';
  if(!HR.loaded){ hrEnsure(); return ''; }
  const me = hrMe(); if(!me) return '';
  const t = getCurrentPersianYMD(), k = finKey(t.year, t.month, t.day), today = HR.attendance.find(a=>a.employeeId===me.id && a.key===k);
  if(today && today.timeOut) return `<div class="punch-done">${ICO.checkmark||'✓'} امروز ورود ${hrTime(today.timeIn)} و خروج ${hrTime(today.timeOut)} ثبت شده</div>`;
  const out = !!today, sh = hrShiftFor(me.id, k);
  /* اطلاعات شیفت داخل خود دکمه: خط اول کار، خط دوم شیفت یا ساعت ورود */
  const sub = out ? `ورود ${hrTime(today.timeIn)}` : (sh.off ? 'امروز طبق شیفت تعطیل است' : `شیفت ${sh.title ? sh.title+' ' : ''}از ${faDigits(sh.start)} تا ${faDigits(sh.end)}`);
  return `<div class="punch ${out?'out':''}">
    <div class="punch-track" onpointerdown="hrPunchDown(event)"><span class="punch-label"><b>${out ? 'بکشید برای ثبت خروج' : 'بکشید برای ثبت ورود'}</b><i>${sub}</i></span>
      <span class="punch-thumb" role="slider" aria-label="${out ? 'ثبت خروج' : 'ثبت ورود'}"></span></div></div>`;
}
/* کشو با رویدادهای pointer (نه input range): با بازرندر صفحه وسط کشیدن، و با اسکرول لمسی، قطع نمی‌شود؛ حرکت و رها کردن روی document گوش داده می‌شود */
let PUNCH_DRAG = null;
function hrPunchSet(tr, f){ tr.style.setProperty('--f', f); tr.style.setProperty('--p', (f * 100) + '%'); }
function hrPunchTrack(){ const t = PUNCH_DRAG && PUNCH_DRAG.tr; if(t && t.isConnected) return t; return PUNCH_DRAG && ([...document.querySelectorAll('.punch-track')].find(x=>x.offsetParent) || null); }
function hrPunchDown(e){
  const tr = e.currentTarget; if(tr.dataset.busy || (e.button!==undefined && e.button>0)) return;
  e.preventDefault();
  const th = tr.querySelector('.punch-thumb'), r = th.getBoundingClientRect();
  PUNCH_DRAG = { tr, grab: e.target.closest('.punch-thumb') ? e.clientX - (r.left + r.width/2) : 0, f: 0 };
  hrPunchMove(e);
}
function hrPunchMove(e){
  if(!PUNCH_DRAG) return;
  const tr = hrPunchTrack(); if(!tr) return;
  const th = tr.querySelector('.punch-thumb'), r = tr.getBoundingClientRect(), w = th.offsetWidth;
  PUNCH_DRAG.tr = tr; PUNCH_DRAG.f = Math.max(0, Math.min(1, (e.clientX - PUNCH_DRAG.grab - r.left - w/2 - 3) / Math.max(1, r.width - w - 6)));
  hrPunchSet(tr, PUNCH_DRAG.f);
}
async function hrPunchUp(){
  const d = PUNCH_DRAG; if(!d) return; PUNCH_DRAG = null;
  const tr = d.tr.isConnected ? d.tr : ([...document.querySelectorAll('.punch-track')].find(x=>x.offsetParent) || d.tr);
  if(d.f < 0.92){ hrPunchSet(tr, 0); return; }
  if(tr.dataset.busy) return; tr.dataset.busy = '1'; hrPunchSet(tr, 1);
  await hrPunch();
  /* اگر ثبت نشد (مثلاً بیرون از اینترنت شرکت)، کشو به اول برمی‌گردد */
  if(tr.isConnected){ delete tr.dataset.busy; hrPunchSet(tr, 0); }
}
document.addEventListener('pointermove', e=>{ if(PUNCH_DRAG){ e.preventDefault(); hrPunchMove(e); } }, { passive:false });
document.addEventListener('pointerup', ()=>hrPunchUp());
document.addEventListener('pointercancel', ()=>hrPunchUp());
