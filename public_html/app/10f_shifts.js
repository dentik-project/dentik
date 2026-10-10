/* ======================= شیفت‌ها، سمت‌ها و ورود و خروج کشویی (0026) =======================
   شیفت یک کارمند در یک روز: تقویم واحدِ سمتش در آن روز ← تقویم «همهٔ واحدها» ← شیفت ثابت سمت ← ساعت کاری کلی (تنظیمات). */
const hrShiftLabel = x => x.off ? `${x.title} (تعطیل)` : `${x.title} · ${faDigits(x.start)}–${faDigits(x.end)}`;
const hrShiftById = id => (HR.shifts||[]).find(x=>x.id===+id) || null;
function hrShiftFor(empId, key){
  const e = hrEmp(empId), p = e ? hrPos(e.positionId) : null, unit = p ? p.unitId||0 : 0;
  const id = (unit && HR.shiftDays[`${unit}:${key}`]) || HR.shiftDays[`0:${key}`] || (p && p.shiftId) || 0;
  const sh = id ? hrShiftById(id) : null;
  return sh ? { start:sh.start, end:sh.end, grace:sh.grace, off:sh.off, title:sh.title } : { start:HR.settings.workStart||'08:00', end:HR.settings.workEnd||'17:00', grace:0, off:false, title:'' };
}
async function hrAddMyIp(){
  try{ const r = await api('hr_my_ip'); const el = document.getElementById('hrs-ips'); if(el && r.ip){ const list = el.value.split(/[\s,،]+/).filter(Boolean); if(!list.includes(r.ip)) list.push(r.ip); el.value = list.join('\n'); showToast(`آی‌پی ${r.ip} اضافه شد — «ذخیره» را بزنید`); } }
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
    { id:'shift', label:'شیفت ثابت', filter:true, text:p=>(hrShiftById(p.shiftId)||{}).title||'', cell:p=>p.shiftId && hrShiftById(p.shiftId) ? hrShiftLabel(hrShiftById(p.shiftId)) : '<span class="fin-dim">ساعت کاری کلی</span>' },
    { id:'n', label:'کارمند', sort:p=>hrPosHolders(p.id).length, text:p=>hrPosHolders(p.id).map(h=>h.name).join('، '), cell:p=>{ const h = hrPosHolders(p.id); return h.length ? h.map(x=>x.name).join('، ') : '<span class="fin-dim">خالی</span>'; } },
  ];
  return pageShell({ title:'سمت‌ها', tableKey:'hrPositions', tools:`${dtSearchBoxHtml('hrPositions', cols)}${ed ? `<button class="btn" onclick="hrOpen('pos','new',0)">+ سمت</button>` : ''}`, body:`
    ${dentikTable('hrPositions', { cols, list:HR.positions, emptyText:'سمتی تعریف نشده', rowClick: ed ? p=>`hrOpen('pos',${p.id})` : null })}
    <div class="tf-note">همان سمت‌های «چارت سازمانی»؛ سمت هر کارمند در فرم کارمند انتخاب می‌شود و نقش دسترسی کاربرش از سمت می‌آید. شیفت ثابت سمت وقتی به کار می‌رود که تقویم شیفت برای آن روز چیزی نگذاشته باشد.</div>` });
}

/* ---- شیفت‌ها: انواع شیفت + تقویم ماهانهٔ واحدها ---- */
function hrJalaliWeekday(y, m, d){ const [gy, gm, gd] = j2g(parseFa(y), MONTHS.indexOf(m)+1, parseFa(d)); return (new Date(gy, gm-1, gd).getDay() + 1) % 7; }   /* ۰ = شنبه */
const HR_WD = ['ش','ی','د','س','چ','پ','ج'];
const HR_SHIFT_COLORS = ['#E8F1FB','#E9F6EC','#FFF4E0','#F3ECFB','#FDECEC','#EEF0F2'];
function hrShiftsHtml(){
  const ed = HR.manage, ym = hrYM('hrSh'), len = calendarMonthLength(ym.month), mi = MONTHS.indexOf(ym.month)+1, y = parseFa(ym.year);
  const units = [{ id:0, name:'همهٔ واحدها' }].concat(BUSINESS_UNITS.map(u=>({ id:+u.id, name:u.name })));
  const sel = state.hrShSel || {};
  const days = Array.from({ length:len }, (_, i)=>({ d:i+1, key:y*10000 + mi*100 + i+1, wd:hrJalaliWeekday(ym.year, ym.month, i+1) }));
  const shiftColor = sh => sh.color || HR_SHIFT_COLORS[(HR.shifts.indexOf(sh)) % HR_SHIFT_COLORS.length];
  const cell = (u, dd) => { const id = HR.shiftDays[`${u.id}:${dd.key}`], sh = id ? hrShiftById(id) : null, on = sel[`${u.id}:${dd.key}`];
    return `<td class="sh-c ${on?'on':''} ${dd.wd===6?'fri':''}" ${ed ? `onclick="hrShToggle(${u.id},${dd.key})"` : ''} title="${sh ? hrShiftLabel(sh) : ''}" style="${sh ? `background:${shiftColor(sh)}` : ''}">${sh ? (sh.off ? '—' : sh.title.slice(0, 3)) : ''}</td>`; };
  const nSel = Object.keys(sel).length;
  const types = (HR.shifts||[]).map(sh=>`<button type="button" class="sh-type" style="background:${shiftColor(sh)}" ${ed ? `onclick="hrShiftOpen(${sh.id})"` : ''}>${hrShiftLabel(sh)}${sh.grace ? ` · ${fmtNum(sh.grace)} دقیقه ارفاق` : ''}</button>`).join('');
  return pageShell({ title:'شیفت‌ها', tools:`${hrYMTools('hrSh')}${ed ? `<button class="btn" onclick="hrShiftOpen('new')">+ نوع شیفت</button>` : ''}`, body:`
    <div class="sh-types">${types || '<span class="fin-dim">هنوز نوع شیفتی تعریف نشده — از «+» بسازید (مثلاً صبح ۸ تا ۱۶، عصر ۱۴ تا ۲۲، تعطیل).</span>'}</div>
    ${ed && HR.shifts.length ? `<div class="sh-bar">${nSel ? `<b class="num">${fmtNum(nSel)}</b> روز انتخاب شده` : 'روزها را در جدول انتخاب کنید (روی نام واحد = همهٔ روزهای ماه، روی عنوان روز = آن روز در همهٔ واحدها)'}
      ${nSel ? `${hrSel('hr-sh-apply', [['', '— برگشت به شیفت سمت —']].concat(HR.shifts.map(x=>[x.id, hrShiftLabel(x)])), '')}<button class="btn small" onclick="hrShApply()">اعمال</button><button class="btn secondary small" onclick="state.hrShSel=null;render()">لغو انتخاب</button>` : ''}</div>` : ''}
    <div class="sh-wrap"><table class="sh-grid"><thead><tr><th class="sh-u"></th>${days.map(dd=>`<th class="${dd.wd===6?'fri':''}" ${ed ? `onclick="hrShCol(${dd.key})"` : ''}><span>${HR_WD[dd.wd]}</span><b class="num">${faDigits(dd.d)}</b></th>`).join('')}</tr></thead>
      <tbody>${units.map(u=>`<tr><th class="sh-u" ${ed ? `onclick="hrShRow(${u.id},${y*10000 + mi*100},${len})"` : ''}>${u.name}</th>${days.map(dd=>cell(u, dd)).join('')}</tr>`).join('')}</tbody></table></div>
    <div class="tf-note">شیفت هر کارمند در هر روز: شیفت واحدش در این تقویم، وگرنه «همهٔ واحدها»، وگرنه شیفت ثابت سمتش (تب «سمت‌ها»)، وگرنه ساعت کاری تنظیمات. تأخیر در حضور و غیاب با همین شیفت حساب می‌شود.</div>` });
}
function hrShToggle(u, k){ const s = state.hrShSel = state.hrShSel || {}; const id = `${u}:${k}`; if(s[id]) delete s[id]; else s[id] = 1; render(); }
function hrShRow(u, base, len){ const s = state.hrShSel = state.hrShSel || {}; const keys = Array.from({ length:len }, (_, i)=>`${u}:${base+i+1}`); const all = keys.every(k=>s[k]); keys.forEach(k=>{ if(all) delete s[k]; else s[k] = 1; }); render(); }
function hrShCol(k){ const s = state.hrShSel = state.hrShSel || {}; const keys = [0].concat(BUSINESS_UNITS.map(u=>+u.id)).map(u=>`${u}:${k}`); const all = keys.every(x=>s[x]); keys.forEach(x=>{ if(all) delete s[x]; else s[x] = 1; }); render(); }
async function hrShApply(){
  const sel = state.hrShSel || {}, shiftId = hrV('hr-sh-apply'), by = {};
  Object.keys(sel).forEach(x=>{ const [u, k] = x.split(':'); (by[u] = by[u] || []).push(+k); });
  try{ for(const u of Object.keys(by)) await api('hr_shift_days_save', {method:'POST', body:{ unitId:+u, shiftId, keys:by[u] }});
    state.hrShSel = null; await hrReload(); showToast('شیفت‌ها ثبت شد'); }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
/* فرم نوع شیفت */
function hrShiftOpen(id){ state.hrShiftForm = { id }; sfForgetInputs('hrShiftClose'); render(); }
function hrShiftClose(){ state.hrShiftForm = null; render(); }
function hrShiftFormHtml(){
  const f = state.hrShiftForm; if(!f) return '';
  const x = f.id==='new' ? null : hrShiftById(f.id);
  return stdFormHtml({ entity:'شیفت', isEdit:!!x, name: x ? x.title : '', width:460, noPrint:true, onSave:'hrShiftSave()', onClose:'hrShiftClose', onDelete: x ? `hrShiftDelete(${x.id})` : null, body:`
    <div class="field"><label>عنوان</label><input id="hrsh-title" value="${hrQ(x && x.title)}" placeholder="مثلاً صبح، عصر، شب، تعطیل"/></div>
    <label class="ts-row"><input type="checkbox" id="hrsh-off" ${x && x.off ? 'checked' : ''}/> روز تعطیل (بدون ساعت کاری)</label>
    <div class="sf-row"><div class="field"><label>شروع</label><input id="hrsh-start" class="num" value="${hrQ(faDigits(x ? x.start : '08:00'))}" placeholder="۰۸:۰۰" oninput="faDigitsInput(this)"/></div>
      <div class="field"><label>پایان</label><input id="hrsh-end" class="num" value="${hrQ(faDigits(x ? x.end : '16:00'))}" placeholder="۱۶:۰۰" oninput="faDigitsInput(this)"/></div>
      <div class="field"><label>ارفاق (دقیقه)</label><input id="hrsh-grace" class="num" value="${hrQ(faDigits(x ? x.grace : 0))}" oninput="faDigitsInput(this)"/></div></div>` });
}
async function hrShiftSave(){
  const f = state.hrShiftForm, v = id => toLatinDigits(hrV(id)).trim();
  try{ await api('hr_shift_save', {method:'POST', body:{ id: f.id==='new' ? 0 : f.id, title:hrV('hrsh-title').trim(), start:v('hrsh-start'), end:v('hrsh-end'), grace:v('hrsh-grace'), off:(document.getElementById('hrsh-off')||{}).checked }});
    SF_DIRTY.hrShiftClose = false; state.hrShiftForm = null; await hrReload(); showToast('ذخیره شد'); return true; }
  catch(e){ alert(e.message||'خطا در ذخیره'); }
}
async function hrShiftDelete(id){
  if(!confirm('این شیفت حذف شود؟ روزهایی که در تقویم این شیفت را دارند خالی می‌شوند.')) return;
  try{ await api('hr_shift_delete', {method:'POST', body:{id}}); SF_DIRTY.hrShiftClose = false; state.hrShiftForm = null; await hrReload(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- ورود و خروج کشویی (داشبورد هر نفر) ---- */
function hrPunchSliderHtml(){
  if(typeof HR==='undefined') return '';
  if(!HR.loaded){ hrEnsure(); return ''; }
  const me = hrMe(); if(!me) return '';
  const t = getCurrentPersianYMD(), k = finKey(t.year, t.month, t.day), today = HR.attendance.find(a=>a.employeeId===me.id && a.key===k);
  if(today && today.timeOut) return `<div class="punch-done">${ICO.checkmark||'✓'} امروز ورود ${hrTime(today.timeIn)} و خروج ${hrTime(today.timeOut)} ثبت شده</div>`;
  const out = !!today, sh = hrShiftFor(me.id, k);
  return `<div class="punch ${out?'out':''}">
    <div class="punch-info">${out ? `ورود ${hrTime(today.timeIn)}` : (sh.off ? 'امروز طبق شیفت تعطیل است' : `شیفت امروز ${sh.title ? sh.title+' ' : ''}${faDigits(sh.start)}–${faDigits(sh.end)}`)}</div>
    <div class="punch-track"><span class="punch-label">${out ? 'بکشید برای ثبت خروج' : 'بکشید برای ثبت ورود'}</span>
      <input type="range" min="0" max="100" value="0" class="punch-range" aria-label="${out ? 'ثبت خروج' : 'ثبت ورود'}" oninput="hrPunchSlide(this)" onchange="hrPunchRelease(this)" ontouchend="hrPunchRelease(this)" onmouseup="hrPunchRelease(this)"/></div></div>`;
}
function hrPunchSlide(el){ el.parentElement.style.setProperty('--p', el.value + '%'); }
async function hrPunchRelease(el){
  if(+el.value < 92){ el.value = 0; hrPunchSlide(el); return; }
  if(el.dataset.busy) return; el.dataset.busy = '1'; el.disabled = true;
  await hrPunch();
  /* اگر ثبت نشد (مثلاً بیرون از اینترنت شرکت)، کشو به اول برمی‌گردد */
  if(document.body.contains(el)){ el.disabled = false; delete el.dataset.busy; el.value = 0; hrPunchSlide(el); }
}
