/* ======================= فرایندهای منابع انسانی (از بخش آزمایشی) + بانک رزومه =======================
   - «افزودن فرایندهای منابع انسانی» در صفحهٔ فرایندها: پنج فرایند BPM_SEED (جذب، ارزیابی داوطلب، آنبوردینگ، جلسهٔ ماهانه، پایان همکاری)
     با مراحل، پروتکل، چک‌لیست، فرم و مهلت هر مرحله یک بار ساخته می‌شوند (هرکدام که با همان عنوان هست ساخته نمی‌شود).
   - «ارزیابی داوطلب» یک مرحلهٔ آخر «نتیجهٔ نهایی» دارد؛ اگر «استخدام نشد — ثبت در بانک رزومه» انتخاب و مرحله انجام شود،
     داوطلب (نام، موبایل، موقعیت، منبع، امتیاز مصاحبه و فایل رزومه از فرم همان اجرا) در بانک رزومه ثبت می‌شود (هر اجرا یک بار).
   - منابع انسانی › «بانک رزومه»: فهرست، ویرایش و «ارزیابی برای موقعیت» (اجرای تازهٔ ارزیابی داوطلب با همین اطلاعات). */
const HR_CAND_TITLE = 'ارزیابی داوطلب';
const HR_NOT_HIRED = 'استخدام نشد — ثبت در بانک رزومه';
const HR_FINAL_STEP = { id:'final', title:'نتیجهٔ نهایی', who:'کارشناس منابع انسانی', days:1,
  protocol:`## ثبت نتیجه
- **استخدام شد**: پرونده در «کارمند» ساخته شود و فرایند «آنبوردینگ و دورهٔ آزمایشی» شروع شود.
- **استخدام نشد ولی مناسب است**: «${HR_NOT_HIRED}» را بزنید؛ با «انجام شد» در بانک رزومه ثبت می‌شود تا برای همین یا موقعیت دیگر دوباره استفاده شود.
- **نامناسب**: فقط دلیل را بنویسید.

> در هر حالت به داوطلب پاسخ بدهید (پیامک یا تماس کوتاه) — تجربهٔ داوطلب، برند کارفرمایی ماست.`,
  checklist:['نتیجه به داوطلب اطلاع داده شد'],
  fields:[
    { id:'result', label:'نتیجه', type:'select', options:['استخدام شد', HR_NOT_HIRED, 'استخدام نشد — نامناسب'], required:true },
    { id:'fit', label:'موقعیت‌های مناسب برای آینده', type:'text' },
    { id:'why', label:'دلیل / یادداشت', type:'long' } ] };
/* «درخواست و جذب نیرو» و «ارزیابی داوطلب» یک فرایند شده‌اند: «جذب و استخدام نیرو» —
   درخواست ← تأیید ← آگهی ← انتشار ← بررسی رزومه ← تماس اولیه ← مصاحبه‌ها ← تأیید ← پیشنهاد ← نتیجهٔ نهایی ← بستن موقعیت (0047 نسخه‌های ساخته‌شده را یکی می‌کند) */
const HR_RECRUIT_TITLE = 'جذب و استخدام نیرو', HR_RECRUIT_OLD = 'درخواست و جذب نیرو';
function hrSeedProcesses(){
  if(typeof BPM_SEED==='undefined') return [];
  const P = BPM_SEED.filter(x=>x.kind==='process');
  const req = P.find(x=>x.title===HR_RECRUIT_OLD), cand = P.find(x=>x.title===HR_CAND_TITLE);
  const candSteps = cand ? cand.body.steps.map(s=>s.id==='ok2' ? Object.assign({}, s, { title:'تأیید استخدام' }) : s).map(s=>s.id==='call' ? Object.assign({}, s, { fields:s.fields.concat([{ id:'pos', label:'موقعیت شغلی', type:'text' }, { id:'cv', label:'فایل رزومه', type:'file' }]) }) : s) : [];
  const merged = req ? Object.assign({}, req, { title:HR_RECRUIT_TITLE, body:Object.assign({}, req.body, {
    desc: [req.body.desc, cand && cand.body.desc].filter(Boolean).join(' '),
    steps:[...req.body.steps.filter(s=>s.id!=='close'), ...candSteps.filter(s=>s.id!=='final'), HR_FINAL_STEP, ...req.body.steps.filter(s=>s.id==='close')] }) }) : null;
  return P.filter(x=>x!==req && x!==cand).concat(merged ? [merged] : []).sort((x, y)=>P.indexOf(x===merged ? req : x) - P.indexOf(y===merged ? req : y));
}
const hrSeedHas = t => ACTIVITIES.some(a=>!a.parentId && (a.title===t || (t===HR_RECRUIT_TITLE && a.title===HR_RECRUIT_OLD)));
const hrSeedMissing = () => hrSeedProcesses().filter(p=>!hrSeedHas(p.title));
function hrSeedBtnHtml(){
  if(!(perm('process.create') || (state.authUser && state.authUser.roleId==='admin'))) return '';
  const n = hrSeedMissing().length; if(!n) return '';
  /* بار اول خودکار وارد می‌شوند (یک بار برای همیشه؛ اگر بعداً حذف شدند دوباره ساخته نمی‌شوند و دکمه برای افزودن دستی می‌ماند) */
  const S = appSettings();
  if(S.loaded && !(S.seeds||{}).hr && ACTIVITIES.length && !HR_SEED_AUTO){ HR_SEED_AUTO = true; setTimeout(()=>hrSeedImport(true), 0); }
  return `<button type="button" class="btn secondary" onclick="hrSeedImport()" title="فرایندهای منابع انسانی بخش آزمایشی با مراحل، پروتکل، چک‌لیست و فرم">افزودن فرایندهای منابع انسانی (${fmtNum(n)})</button>`;
}
/* نوع فیلدهای بخش آزمایشی ← فیلدهای فرم اجرا */
function hrSeedField(stepId, f){
  const base = { id:`hr_${stepId}_${f.id}`, label:f.label, required:!!f.required, options:[], size:'full', optionsSource:'', selectAll:false, multi:false };
  if(f.type==='long') return Object.assign(base, { type:'long_text' });
  if(f.type==='select') return Object.assign(base, { type:'select', options:f.options||[] });
  if(f.type==='date') return Object.assign(base, { type:'date' });
  if(f.type==='number') return Object.assign(base, { type:'number' });
  if(f.type==='file') return Object.assign(base, { type:'file' });
  if(f.type==='rating') return Object.assign(base, { type:'select', options:['۱','۲','۳','۴','۵'], size:'half' });
  if(f.type==='person') return Object.assign(base, { type:'select', optionsSource:'users', size:'half' });
  return Object.assign(base, { type:'short_text' });
}
let HR_SEED_AUTO = false;
async function hrSeedImport(auto){
  const L = hrSeedMissing(); if(!L.length) return;
  if(!auto && !await dkConfirm(`${fmtNum(L.length)} فرایند منابع انسانی ساخته شود؟\n${L.map(p=>'• ' + p.title).join('\n')}`)) return;
  const dept = DEPARTMENTS.includes('منابع انسانی') ? 'منابع انسانی' : (DEPARTMENTS.find(d=>d.includes('انسانی')) || '');
  const md = t => typeof bpmMd==='function' ? bpmMd(t||'') : String(t||'');
  const empty = { scheduleType:'', schYear:'', schMonth:'', schDay:'', weekday:'', monthDay:'', processStartCondition:'', timeFrom:'', timeTo:'', kpi:'', active:true, ownerRoleId:'' };
  try{
    for(const p of L){
      const r = await saveActivityApi(Object.assign({}, empty, { parentId:null, type:'process', runMode:'staged', execMode:'parallel', advanceMode:'manual', runPlace:'page',
        department:dept, title:p.title, purpose:p.body.desc||'', protocol:'', protocolId:'', checklist:'', formFields:'', stepOrder:0 }));
      const pid = r && r.id ? +r.id : 0; if(!pid) throw new Error('فرایند ساخته نشد');
      let order = 1;
      for(const s of p.body.steps){
        const proto = (s.who ? `<p><b>مسئول پیشنهادی:</b> ${String(s.who).replace(/</g,'&lt;')}</p>` : '') + md(s.protocol);
        await saveActivityApi(Object.assign({}, empty, { parentId:pid, type:'activity', runMode:'staged', execMode:'parallel', department:dept, title:s.title, purpose:'',
          protocol:proto, protocolId:'', checklist:JSON.stringify((s.checklist||[]).map(t=>({ text:t }))), formFields:JSON.stringify((s.fields||[]).map(f=>hrSeedField(s.id, f))),
          stepOrder:order++, dueDays: s.days ? String(s.days) : '' }));
      }
    }
    const seeds = Object.assign({}, APP_SET.seeds||{}, { hr:1 });
    try{ await api('app_settings_save', {method:'POST', body:{ key:'seeds', value:seeds }}); APP_SET.seeds = seeds; }catch(e){}
    await loadActivities(); showToast(`${fmtNum(L.length)} فرایند منابع انسانی به فرایندهای چندمرحله‌ای اضافه شد`); render();
  }catch(e){ alert((e && e.message) || 'ساخت فرایندها کامل نشد'); await loadActivities(); render(); }
}

/* ---- داوطلبِ یک اجرای «ارزیابی داوطلب» ---- */
const hrCandProcess = () => ACTIVITIES.find(a=>!a.parentId && a.active!==false && (a.title===HR_RECRUIT_TITLE || a.title===HR_RECRUIT_OLD)) || ACTIVITIES.find(a=>!a.parentId && a.active!==false && a.title===HR_CAND_TITLE) || null;
function hrRunValue(labelRe){
  for(const s of ACTIVITY_RUN_STEPS){ const def = runStepDef(s);
    for(const f of (def.fields||[])) if(labelRe.test(f.label||'')){ const v = (s.fieldValues||{})[f.id]; if(v!==undefined && v!=='' && v!==null && !(Array.isArray(v) && !v.length)) return v; } }
  return '';
}
function hrRunCandidate(){
  const ratings = [];
  ACTIVITY_RUN_STEPS.forEach(s=>{ (runStepDef(s).fields||[]).forEach(f=>{ if(f.type==='select' && (f.options||[]).join()==='۱,۲,۳,۴,۵'){ const v = parseFa((s.fieldValues||{})[f.id]); if(v) ratings.push(v); } }); });
  const file = hrRunValue(/فایل رزومه|رزومه/);
  const result = hrRunValue(/^نتیجه$/), fit = hrRunValue(/موقعیت‌های مناسب/), why = hrRunValue(/دلیل/);
  return { fullName:String(hrRunValue(/نام داوطلب/)||''), phone:String(hrRunValue(/موبایل|تلفن/)||''), positionTitle:String(hrRunValue(/موقعیت شغلی|^سمت$/) || ''),
    source:String(hrRunValue(/^منبع$/)||''), score: ratings.length ? (ratings.reduce((a, b)=>a+b, 0)/ratings.length).toFixed(1) : '',
    filePath: file && file.path ? file.path : '', fileName: file && file.name ? file.name : '', result,
    note:[fit ? `مناسب برای: ${fit}` : '', why, state.activityRunTitle ? `اجرا: ${state.activityRunTitle}` : ''].filter(Boolean).join('\n') };
}
const hrIsCandRun = () => { const p = hrCandProcess(); return !!p && state.activityRunModal===p.id; };
async function hrSaveCandidate(manual){
  const c = hrRunCandidate();
  if(!c.fullName){ if(manual) alert('نام داوطلب در مرحلهٔ «تماس اولیه» پر نشده.'); return; }
  if(!state.activityRunLogId){ try{ await persistActivityRun(); }catch(e){ return; } }
  try{ const r = await api('hr_resume_save', {method:'POST', body:Object.assign({ runId:state.activityRunLogId, status:'bank' }, c)});
    HRR.loaded = false; showToast(r && r.existed ? 'این داوطلب قبلاً در بانک رزومه ثبت شده' : 'در بانک رزومه ثبت شد'); }
  catch(e){ if(manual) alert(e.message || 'ثبت نشد'); }
}
/* دکمه در فرم اجرا (کنار «انجام شد») و ثبت خودکار بعد از انجام مرحلهٔ آخر با نتیجهٔ «استخدام نشد — بانک رزومه» */
function hrRunOutsHtml(idx){
  if(!hrIsCandRun() || state.activityRunIsDraft) return '';
  return `<button type="button" class="btn secondary" onclick="hrSaveCandidate(true)" title="نام، موبایل، موقعیت، امتیاز و فایل رزومه از همین فرم">ثبت در بانک رزومه</button>`;
}
async function hrAfterStepDone(idx){
  if(!hrIsCandRun()) return;
  const s = ACTIVITY_RUN_STEPS[idx]; if(!s || !computeStepDone(s)) return;
  const f = (runStepDef(s).fields||[]).find(x=>x.label==='نتیجه'); if(!f) return;
  if((s.fieldValues||{})[f.id]===HR_NOT_HIRED) await hrSaveCandidate(false);
}

/* ---- بانک رزومه ---- */
const HRR = { loaded:false, loading:false, ready:true, list:[] };
const HRR_STATUS = { bank:['در بانک','b'], contacted:['در حال ارزیابی','y'], hired:['استخدام شد','g'], potential:['پتانسیل همکاری','p'], archived:['بایگانی','n'] };
async function loadResumes(){
  try{ const r = await api('hr_resumes_list'); HRR.ready = r.ready!==false;
    HRR.list = digitsIn(r.rows||[]).map(x=>({ id:+x.id, fullName:x.full_name||'', phone:x.phone||'', email:x.email||'', positionTitle:x.position_title||'', positionId:+x.position_id||0,
      source:x.source||'', runId:+x.run_id||0, score:x.score||'', status:HRR_STATUS[x.status] ? x.status : 'bank', note:x.note||'', filePath:x.file_path||'', fileName:x.file_name||'', createdAt:x.created_at||'' })); }
  catch(e){ HRR.ready = false; }
  HRR.loaded = true;
}
function resumesEnsure(){ if(!HRR.loaded && !HRR.loading){ HRR.loading = true; loadResumes().then(()=>{ HRR.loading = false; render(); }); } }
const hrrCan = () => perm('resume.edit') || perm('resume.create');
const hrrNum = x => String(x||'').replace(/[0-9]/g, d=>'۰۱۲۳۴۵۶۷۸۹'[d]).replace('.', '٫');
const hrrEsc = x => String(x===undefined||x===null?'':x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function hrrDate(x){ try{ const d = String(x||'').slice(0, 10); if(!d) return ''; const p = isoToPersianYMD(d); return p ? fmtDateShort(p.day, p.month, p.year) : ''; }catch(e){ return ''; } }
function hrResumesHtml(){
  resumesEnsure();
  const cols = [
    { id:'name', label:'نام', strong:true, align:'right', filter:true, sort:r=>r.fullName, text:r=>r.fullName, cell:r=>hrrEsc(r.fullName) },
    { id:'phone', label:'موبایل', keepDigits:true, filter:true, text:r=>r.phone, cell:r=>r.phone ? `<span class="num" dir="ltr">${faDigits(r.phone)}</span>` : '—' },
    { id:'pos', label:'موقعیت', filter:true, sort:r=>r.positionTitle, text:r=>r.positionTitle, cell:r=>hrrEsc(r.positionTitle)||'—' },
    { id:'source', label:'منبع', filter:true, text:r=>r.source, cell:r=>hrrEsc(r.source)||'—' },
    { id:'score', label:'امتیاز مصاحبه', sort:r=>+r.score||0, text:r=>r.score, cell:r=>r.score ? `<span class="num">${hrrNum(r.score)}</span> <span class="fin-dim">از ۵</span>` : '—' },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'], ...Object.entries(HRR_STATUS).map(([k, v])=>[k, v[0]])], match:(r, v)=>r.status===v, text:r=>HRR_STATUS[r.status][0], cell:r=>stPill(...HRR_STATUS[r.status]) },
    { id:'file', label:'رزومه', cell:r=>r.filePath ? `<a class="hrr-file" title="دانلود رزومه" href="${hrrEsc(r.filePath)}" target="_blank" onclick="event.stopPropagation()">${ICO.download||'فایل'}</a>` : '—' },
    { id:'date', label:'تاریخ ثبت', sort:r=>r.createdAt, text:r=>hrrDate(r.createdAt), cell:r=>`<span class="num">${hrrDate(r.createdAt)}</span>` },
    { id:'note', label:'یادداشت', defaultHidden:true, ellipsis:true, text:r=>r.note, cell:r=>hrrEsc(r.note)||'—' },
  ];
  const can = hrrCan();
  return pageShell({ title:'بانک رزومه‌ها', tableKey:'hrResumes', tools:`${dtToolsHtml('hrResumes', cols)}${can && HRR.ready ? `<button class="btn" onclick="openResume('new')">+ رزومه</button>` : ''}`, body:`
    ${!HRR.ready ? '<div class="tf-note tf-keep">جدول بانک رزومه هنوز ساخته نشده — migration 0041 را اجرا کنید.</div>' : ''}
    ${dentikTable('hrResumes', { cols, list:HRR.list, emptyText: HRR.loaded ? 'هنوز رزومه‌ای نیست — در فرایند «ارزیابی داوطلب»، مرحلهٔ «نتیجهٔ نهایی» با «استخدام نشد — ثبت در بانک رزومه» داوطلب این‌جا می‌آید.' : 'در حال دریافت…', rowClick:r=>`openResume(${r.id})` })}
    <div class="tf-note">برای موقعیت تازه، از همین فهرست داوطلب را باز کنید و «ارزیابی برای موقعیت» را بزنید؛ اجرای تازهٔ «ارزیابی داوطلب» با نام، موبایل و رزومه‌اش شروع می‌شود.</div>` });
}
function openResume(id){
  if(id==='new') state.hrResume = { id:0, fullName:'', phone:'', email:'', positionTitle:'', source:'', score:'', status:'bank', note:'', filePath:'', fileName:'' };
  else { const r = HRR.list.find(x=>x.id===+id); if(!r) return; state.hrResume = Object.assign({}, r); }
  render();
}
function closeResume(){ state.hrResume = null; render(); }
function hrResumeFormHtml(){
  const R = state.hrResume; if(!R) return '';
  const can = hrrCan(), dis = can ? '' : 'disabled';
  const inp = (id, v, ph, x) => `<input id="${id}" value="${hrrEsc(v)}" placeholder="${ph||''}" ${x||''} ${dis}/>`;
  const run = R.runId ? ACTIVITY_LOGS.find(l=>+l.id===R.runId) : null;
  return stdFormHtml({ entity:'رزومه', isEdit:!!R.id, name:R.fullName, width:640, z:1300, noPrint:true, onSave: can ? 'saveResume()' : null, onClose:'closeResume',
    onDelete: R.id && can ? `deleteResume(${R.id})` : null, body:`
    <div class="hrr-grid">
      <div class="field"><label>نام *</label>${inp('hrr-fname', nameSplit(R.fullName)[0])}</div>
      <div class="field"><label>نام‌خانوادگی</label>${inp('hrr-lname', nameSplit(R.fullName)[1])}</div>
      <div class="field"><label>موبایل</label>${inp('hrr-phone', R.phone, '۰۹…', 'dir="ltr" class="num"')}</div>
      <div class="field"><label>موقعیت شغلی</label>${inp('hrr-pos', R.positionTitle, 'مثلاً فروشنده، تکنسین')}</div>
      <div class="field"><label>ایمیل</label>${inp('hrr-email', R.email, '', 'dir="ltr"')}</div>
      <div class="field"><label>منبع</label>${inp('hrr-source', R.source, 'آگهی، معرفی، …')}</div>
      <div class="field"><label>وضعیت</label><select id="hrr-status" ${dis}>${Object.entries(HRR_STATUS).map(([k, v])=>`<option value="${k}" ${R.status===k ? 'selected' : ''}>${v[0]}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label>یادداشت</label><textarea id="hrr-note" rows="3" ${dis}>${hrrEsc(R.note)}</textarea></div>
    <div class="field"><label>فایل رزومه</label><div style="display:flex;gap:10px;align-items:center">
      ${R.filePath ? `<a class="cust-link" href="${hrrEsc(R.filePath)}" target="_blank">${hrrEsc(R.fileName || 'دانلود')}</a>` : '<span class="fin-dim">—</span>'}
      ${can ? `<input type="file" id="hrr-file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" style="display:none" onchange="resumeUpload(this)"/><button type="button" class="btn secondary small" onclick="document.getElementById('hrr-file').click()">${R.filePath ? 'تعویض فایل' : 'بارگذاری'}</button>` : ''}</div></div>
    ${R.score ? `<div class="tf-static">امتیاز میانگین مصاحبه: <b class="num">${hrrNum(R.score)}</b> از ۵</div>` : ''}
    ${run ? `<div class="tf-static" style="margin-top:6px">از اجرای «${hrrEsc((()=>{ try{ return runNormalizeSteps(JSON.parse(run.result||'{}')).title || ''; }catch(e){ return ''; } })() || HR_CAND_TITLE)}» — <a class="cust-link" onclick="stdFormClose('closeResume').then(()=>openActivityRunLog(${run.id}))">مشاهدهٔ ارزیابی</a></div>` : ''}
    ${R.id && hrCandProcess() ? `<div class="bp-outs" style="margin-top:12px"><button type="button" class="btn" onclick="resumeEvaluate(${R.id})">ارزیابی برای موقعیت</button></div>` : ''}` });
}
/* نام کامل ← [نام، نام‌خانوادگی] (اولین واژه نام است) */
function nameSplit(full){ const t = String(full||'').trim(), i = t.indexOf(' '); return i<0 ? [t, ''] : [t.slice(0, i), t.slice(i + 1).trim()]; }
function resumeRead(){
  const R = state.hrResume; if(!R) return;
  const v = id => (document.getElementById(id)||{}).value;
  [['hrr-phone','phone'],['hrr-pos','positionTitle'],['hrr-email','email'],['hrr-source','source'],['hrr-status','status'],['hrr-note','note']].forEach(([id, k])=>{ const x = v(id); if(x!==undefined) R[k] = x; });
  if(v('hrr-fname')!==undefined) R.fullName = (String(v('hrr-fname')||'').trim() + ' ' + String(v('hrr-lname')||'').trim()).trim();
}
async function resumeUpload(inp){
  const f = inp.files && inp.files[0]; if(!f) return;
  resumeRead();
  try{ const fd = new FormData(); fd.append('file', f);
    const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd }), r = await res.json();
    if(!res.ok || !r.ok) throw new Error(r.error || 'بارگذاری نشد');
    state.hrResume.filePath = r.path; state.hrResume.fileName = r.name; render(); }
  catch(e){ alert(e.message || 'بارگذاری نشد'); }
}
async function saveResume(){
  resumeRead();
  const R = state.hrResume; if(!R) return;
  if(!String(R.fullName||'').trim()){ alert('نام را بنویسید.'); return; }
  try{ const r = await api('hr_resume_save', {method:'POST', body:Object.assign({}, R, { runId:R.runId||0 })}); await loadResumes();
    state.hrResume = Object.assign({}, HRR.list.find(x=>x.id===+r.id) || R); SF_DIRTY.closeResume = false; showToast('ثبت شد'); render(); return true; }
  catch(e){ alert(e.message || 'ثبت نشد'); }
}
async function deleteResume(id){
  if(!await dkConfirm('این رزومه حذف شود؟')) return;
  try{ await api('hr_resume_delete', {method:'POST', body:{id}}); state.hrResume = null; await loadResumes(); render(); }catch(e){ alert(e.message || 'حذف نشد'); }
}
/* اجرای تازهٔ «ارزیابی داوطلب» با اطلاعات همین رزومه */
async function resumeEvaluate(id){
  const r = HRR.list.find(x=>x.id===+id), p = hrCandProcess(); if(!r || !p) return;
  const ok = await stdFormClose('closeResume'); if(ok===false) return;
  openUnifiedRunDraft(p.id);
  const set = (re, val) => { if(!val) return; for(const s of ACTIVITY_RUN_STEPS){ const f = (runStepDef(s).fields||[]).find(x=>re.test(x.label||'')); if(f){ s.fieldValues = s.fieldValues || {}; s.fieldValues[f.id] = val; return; } } };
  set(/نام داوطلب/, r.fullName); set(/موبایل/, r.phone); set(/^منبع$/, 'بانک رزومه'); set(/موقعیت شغلی/, r.positionTitle);
  if(r.filePath) set(/فایل رزومه/, { path:r.filePath, name:r.fileName });
  state.activityRunTitle = `ارزیابی ${r.fullName}`;
  if(r.status==='bank') api('hr_resume_save', {method:'POST', body:Object.assign({}, r, { status:'contacted' })}).then(()=>{ HRR.loaded = false; }).catch(()=>{});
  render();
}

/* ثبت در منوی منابع انسانی: بعد از «شیفت» (عنوان تب «بانک رزومه»، عنوان جدول «بانک رزومه‌ها») */
(function(){
  const T = DOMAINS.hr && DOMAINS.hr.tabs; if(!T) return;
  const i = T.findIndex(t=>t[0]==='shifts');
  T.splice(i>=0 ? i+1 : T.length, 0, ['resumes','بانک رزومه', ()=>perm('resume.view'), 'hr', ()=>hrResumesHtml()]);
})();

/* منابع انسانی › جذب: اجراهای فرایند «جذب و استخدام نیرو»؛ «+ استخدام» اجرای تازه را شروع می‌کند (مرحله‌به‌مرحله) */
function hrRecruitProc(){
  /* «جذب و استخدام نیرو» (یا نام قدیمی)؛ با نرمال‌سازی حروف و فاصله، و فرایندهای زیرمجموعه هم دیده می‌شوند */
  const nz = t => String(t||'').replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[\s\u200c]+/g,' ').trim();
  const all = ACTIVITIES.filter(a=>nz(a.title).includes('جذب')), score = a => { const t = nz(a.title); return (t===nz(HR_RECRUIT_TITLE) ? 10 : t===nz(HR_RECRUIT_OLD) ? 8 : t.includes('استخدام') ? 5 : 1) + (a.parentId ? 0 : 1); };
  return all.sort((x, y)=>score(y) - score(x))[0] || null;
}
PROCESS_RUN_PAGES.hrRecruit = { getProc: ()=>hrRecruitProc(), notFoundMsg:'فرایند «جذب و استخدام نیرو» پیدا نشد — از تب «فرایندها» بسازیدش.', itemLabel:'استخدام' };
function hrRecruitHtml(){
  return processRunListPageHtml({ title:'جذب', tableKey:'hrRecruit', proc:hrRecruitProc(), canManage:perm('process.view') || perm('resume.view'), itemLabel:'استخدام',
    emptyProcMsg:'فرایند «جذب و استخدام نیرو» تعریف نشده — از تب «فرایندها» (یا دکمهٔ افزودن فرایندهای منابع انسانی در بانک رزومه) بسازید.', emptyListMsg:'هنوز جذبی ثبت نشده' });
}
(function(){
  const T = DOMAINS.hr && DOMAINS.hr.tabs; if(!T) return;
  const i = T.findIndex(t=>t[0]==='resumes');
  T.splice(i>=0 ? i : T.length, 0, ['recruit','جذب', ()=>perm('resume.view') || perm('process.view'), 'hr', ()=>hrRecruitHtml()]);
})();
