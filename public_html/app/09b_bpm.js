/* ======================= فرایند (آزمایشی) — سیستم مینیمال و جدا از فرایندهای قبلی =======================
   الگو: Process Street (فرایند = چک‌لیست مرحله‌ها؛ هر اجرا مرحله به مرحله جلو می‌رود) + Pipefy (کانبان اجراها بر اساس مرحله)
   + دروازهٔ تصمیم ساده‌شدهٔ BPMN (هر مرحله چند «نتیجه» دارد: مرحلهٔ بعد، برگشت به یک مرحله، پایان، توقف).
   هر مرحله فقط چهار چیز دارد: چه کسی، دستورالعمل (پروتکل)، چک‌لیست، فرم. کاربر می‌خواند، انجام می‌دهد، ثبت می‌کند، نتیجه را می‌زند.
   داده: bpm_templates (فرایند یا «اصول») و bpm_runs (اجرا)، هر کدام یک JSON (migration 0038، api/bpm.php). */
const BPM = { loaded:false, loading:false, ready:true, templates:[], runs:[], canEdit:false };
const BPM_TYPES = { text:'متن کوتاه', long:'متن بلند', number:'عدد', date:'تاریخ', select:'انتخاب یکی', multi:'انتخاب چندتایی', rating:'امتیاز ۱ تا ۵', yesno:'بله / خیر', person:'همکار' };
const bpmEsc = s => String(s===undefined||s===null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
async function loadBpm(force){
  if(BPM.loading || (BPM.loaded && !force)) return;
  BPM.loading = true;
  try{
    const r = await api('bpm_list');
    BPM.ready = r.ready !== false;
    BPM.templates = (r.templates||[]).map(t=>({ ...t, id:+t.id, body: Array.isArray(t.body) ? {} : (t.body||{}) }));
    BPM.runs = (r.runs||[]).map(x=>({ ...x, id:+x.id, template_id:+x.template_id, parent_id:x.parent_id?+x.parent_id:null, assignee:x.assignee?+x.assignee:null, body: Array.isArray(x.body) ? {} : (x.body||{}) }));
    BPM.canEdit = !!r.canEdit;
  }catch(e){ showToast(e.message||'خطا در دریافت فرایندها'); }
  BPM.loaded = true; BPM.loading = false; render();
}
const bpmTpl = id => BPM.templates.find(t=>t.id===+id);
const bpmProcs = () => BPM.templates.filter(t=>t.kind!=='note');
const bpmSteps = t => (t && t.body && Array.isArray(t.body.steps)) ? t.body.steps : [];
const bpmUser = id => (APP_USERS.find(u=>+u.id===+id)||{}).fullName || '';
function bpmFmtDate(s){ if(!s) return ''; const d = new Date(String(s).replace(' ', 'T')); if(isNaN(d)) return ''; try{ return d.toLocaleDateString('fa-IR', { month:'short', day:'numeric' }); }catch(e){ return ''; } }

/* ---- متن دستورالعمل: «## » تیتر، «- » بند، «۱. » شماره، «> » نکته، **پررنگ**، جدول با «|» ---- */
function bpmMd(text){
  const inl = s => bpmEsc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  const lines = String(text||'').split('\n'); let out = '', list = null, table = null;
  const close = ()=>{ if(list){ out += `</${list}>`; list = null; } if(table){ out += '</tbody></table></div>'; table = null; } };
  lines.forEach(raw=>{
    const l = raw.trim();
    if(!l){ close(); return; }
    if(/^\|.*\|$/.test(l)){
      const cells = l.slice(1, -1).split('|').map(c=>c.trim());
      if(!table){ close(); out += `<div class="bp-tablewrap"><table class="bp-table"><thead><tr>${cells.map(c=>`<th>${inl(c)}</th>`).join('')}</tr></thead><tbody>`; table = true; }
      else out += `<tr>${cells.map(c=>`<td>${inl(c)}</td>`).join('')}</tr>`;
      return;
    }
    if(table){ out += '</tbody></table></div>'; table = null; }
    let m;
    if((m = l.match(/^##\s+(.*)/))){ close(); out += `<h4>${inl(m[1])}</h4>`; return; }
    if((m = l.match(/^>\s*(.*)/))){ close(); out += `<div class="bp-tip">${inl(m[1])}</div>`; return; }
    if((m = l.match(/^[-•*]\s+(.*)/))){ if(list!=='ul'){ close(); out += '<ul>'; list = 'ul'; } out += `<li>${inl(m[1])}</li>`; return; }
    if((m = l.match(/^[0-9۰-۹]+[.)]\s*(.*)/))){ if(list!=='ol'){ close(); out += '<ol>'; list = 'ol'; } out += `<li>${inl(m[1])}</li>`; return; }
    close(); out += `<p>${inl(l)}</p>`;
  });
  close(); return out;
}

/* ======================= صفحه ======================= */
function pageBpm(){
  if(!BPM.loaded){ loadBpm(); return pageShell({ title:'فرایند (آزمایشی)', body:'<div class="card card-pad" style="color:var(--ink-faint)">در حال بارگذاری…</div>' }); }
  if(!BPM.ready) return pageShell({ title:'فرایند (آزمایشی)', body:'<div class="card card-pad">برای این بخش، به‌روزرسانی دیتابیس (۰۰۳۸) را از تنظیمات › سیستم › دیتابیس اجرا کنید.</div>' });
  const view = state.bpmView || 'runs';
  const seg = `<div class="seg2 bp-seg">${[['runs','اجراها'],['lib','فرایندها'],['notes','اصول']].map(([v,l])=>`<button type="button" class="${view===v?'on':''}" onclick="state.bpmView='${v}';render()">${l}</button>`).join('')}</div>`;
  const add = view==='runs' ? `<button class="btn" onclick="bpmNewRun()">+ اجرا</button>`
    : BPM.canEdit ? (view==='lib' ? `<button class="btn" onclick="bpmEditTpl()">+ فرایند</button>` : `<button class="btn" onclick="bpmEditNote()">+ اصل</button>`) : '';
  const body = view==='lib' ? bpmLibHtml() : view==='notes' ? bpmNotesHtml() : bpmRunsHtml();
  return pageShell({ title:'فرایند (آزمایشی)', tools: add, body:`<div class="bp-top">${seg}<span class="bp-hint">نسخهٔ آزمایشی، جدا از «فرایند» فعلی</span></div>${body}${bpmRunModalHtml()}${bpmNewRunHtml()}${bpmTplEditorHtml()}${bpmNoteEditorHtml()}` });
}

/* ---- اجراها: فهرست یا کانبان بر اساس مرحله ---- */
function bpmRunsHtml(){
  const procs = bpmProcs();
  if(!procs.length) return bpmEmptyHtml();
  const pf = state.bpmProc ? +state.bpmProc : 0;
  const st = state.bpmStatus || 'active';
  let runs = BPM.runs.filter(r=>(!pf || r.template_id===pf) && (st==='all' || r.status===st));
  const chips = `<div class="bp-chips"><button type="button" class="bp-chip ${!pf?'on':''}" onclick="state.bpmProc=0;render()">همه</button>${procs.map(t=>{ const n = BPM.runs.filter(r=>r.template_id===t.id && r.status==='active').length;
    return `<button type="button" class="bp-chip ${pf===t.id?'on':''}" onclick="state.bpmProc=${t.id};render()">${bpmEsc(t.title)}${n?` <span class="num">${fmtNum(n)}</span>`:''}</button>`; }).join('')}
    <span style="flex:1"></span>
    <div class="seg2 bp-seg-s">${[['active','در جریان'],['done','پایان‌یافته'],['stopped','متوقف'],['all','همه']].map(([v,l])=>`<button type="button" class="${st===v?'on':''}" onclick="state.bpmStatus='${v}';render()">${l}</button>`).join('')}</div>
    ${pf ? viewToggleHtml(state.bpmBoard ? 'board' : 'list', `state.bpmBoard=('%V%'==='board');render()`) : ''}</div>`;
  if(pf && state.bpmBoard) return chips + bpmBoardHtml(bpmTpl(pf), runs);
  const stepOf = r => { const s = bpmSteps(bpmTpl(r.template_id)); const i = s.findIndex(x=>x.id===r.step_id); return { i, n:s.length, t: i>=0 ? s[i].title : '' }; };
  const cols = [
    { id:'title', label:'عنوان', align:'right', strong:true, sort:r=>r.title, text:r=>r.title, cell:r=>bpmEsc(r.title) },
    { id:'proc', label:'فرایند', width:170, filter:true, sort:r=>(bpmTpl(r.template_id)||{}).title||'', text:r=>(bpmTpl(r.template_id)||{}).title||'', cell:r=>bpmEsc((bpmTpl(r.template_id)||{}).title||'—') },
    { id:'step', label:'مرحله', width:220, sort:r=>stepOf(r).i, text:r=>stepOf(r).t, cell:r=>{ const s = stepOf(r);
      if(r.status!=='active') return r.status==='done' ? stPill('پایان‌یافته','g') : stPill(bpmEsc((r.body||{}).stopReason||'متوقف'),'r');
      return `<span class="bp-prog"><i style="width:${s.n ? Math.round(100*s.i/s.n) : 0}%"></i></span><span class="num" style="font-size:11px;color:var(--ink-faint)">${fmtNum(s.i+1)}/${fmtNum(s.n)}</span> ${bpmEsc(s.t)}`; } },
    { id:'who', label:'مسئول', width:130, filter:true, text:r=>bpmUser(r.assignee), cell:r=>bpmEsc(bpmUser(r.assignee)||'—') },
    { id:'upd', label:'به‌روز', width:90, sort:r=>r.updated_at||r.created_at, cell:r=>`<span class="num">${bpmFmtDate(r.updated_at||r.created_at)}</span>` },
  ];
  return chips + dentikTable('bpmRuns', { cols, list:runs, title:'اجراها', emptyText:'اجرایی نیست — «+ اجرا» را بزنید', rowClick:r=>`bpmOpenRun(${r.id})` });
}
function bpmBoardHtml(t, runs){
  const steps = bpmSteps(t);
  const col = (title, L, extra) => `<div class="bp-col"><div class="bp-colh">${bpmEsc(title)} <span class="num">${fmtNum(L.length)}</span></div>${L.map(r=>`<button type="button" class="bp-card" onclick="bpmOpenRun(${r.id})"><b>${bpmEsc(r.title)}</b><span>${bpmEsc(bpmUser(r.assignee)||'')}${r.updated_at ? ` · ${bpmFmtDate(r.updated_at)}` : ''}</span></button>`).join('') || '<div class="bp-colempty">—</div>'}${extra||''}</div>`;
  return `<div class="bp-board">${steps.map(s=>col(s.title, runs.filter(r=>r.status==='active' && r.step_id===s.id))).join('')}</div>`;
}
function bpmEmptyHtml(){
  return `<div class="card card-pad bp-empty"><div style="font-weight:800;font-size:15px;margin-bottom:6px">هنوز فرایندی نیست</div>
    <div style="color:var(--ink-soft);margin-bottom:12px">پنج فرایند آماده از منابع انسانی (جذب نیرو، ارزیابی داوطلب، آنبوردینگ، جلسهٔ خصوصی، پایان همکاری) و اصول منابع انسانی، مرتب‌شده از متن خود شما.</div>
    ${BPM.canEdit ? `<button class="btn" onclick="bpmSeed()">افزودن فرایندهای نمونه</button>` : '<div class="fin-dim">برای افزودن، دسترسی «فرایند» لازم است.</div>'}</div>`;
}
async function bpmSeed(){
  const have = new Set(BPM.templates.map(t=>t.title));
  const todo = BPM_SEED.filter(s=>!have.has(s.title));
  if(!todo.length){ showToast('نمونه‌ها قبلاً اضافه شده‌اند'); return; }
  try{ for(const [i, s] of todo.entries()) await api('bpm_template_save', {method:'POST', body:{ ...s, sort:i }}); }
  catch(e){ alert(e.message||'خطا'); }
  await loadBpm(true); showToast(`${fmtNum(todo.length)} مورد اضافه شد`);
}

/* ---- کتابخانهٔ فرایندها ---- */
function bpmLibHtml(){
  const procs = bpmProcs();
  if(!procs.length) return bpmEmptyHtml();
  const by = {}; procs.forEach(t=>{ (by[t.category||'سایر'] = by[t.category||'سایر'] || []).push(t); });
  return Object.entries(by).map(([cat, L])=>`<div class="bp-cat">${bpmEsc(cat)}</div><div class="bp-grid">${L.map(t=>{
    const steps = bpmSteps(t), act = BPM.runs.filter(r=>r.template_id===t.id && r.status==='active').length;
    return `<div class="bp-tcard ${+t.active===0?'off':''}"><div class="bp-tt">${bpmEsc(t.title)}</div><div class="bp-td">${bpmEsc((t.body||{}).desc||'')}</div>
      <ol class="bp-tsteps">${steps.map(s=>`<li>${bpmEsc(s.title)}</li>`).join('')}</ol>
      <div class="bp-tf"><span class="fin-dim">${fmtNum(steps.length)} مرحله${act ? ` · ${fmtNum(act)} اجرای در جریان` : ''}</span><span style="flex:1"></span>
        ${BPM.canEdit ? `<button class="btn secondary small" onclick="bpmEditTpl(${t.id})">ویرایش</button>` : ''}<button class="btn small" onclick="bpmNewRun(${t.id})">شروع اجرا</button></div></div>`; }).join('')}</div>`).join('');
}

/* ---- اصول ---- */
function bpmNotesHtml(){
  const notes = BPM.templates.filter(t=>t.kind==='note');
  if(!notes.length) return bpmEmptyHtml();
  const cur = notes.find(n=>n.id===+state.bpmNote) || notes[0];
  return `<div class="bp-notes"><aside>${notes.map(n=>`<button type="button" class="bp-ntab ${n.id===cur.id?'on':''}" onclick="state.bpmNote=${n.id};render()">${bpmEsc(n.title)}</button>`).join('')}</aside>
    <article class="bp-doc card card-pad"><div class="bp-doch"><h3>${bpmEsc(cur.title)}</h3>${BPM.canEdit ? `<button class="btn secondary small" onclick="bpmEditNote(${cur.id})">ویرایش</button>` : ''}</div>${bpmMd((cur.body||{}).text||'')}</article></div>`;
}

/* ======================= اجرای یک فرایند: مرحله به مرحله ======================= */
function bpmRun(id){ return BPM.runs.find(r=>r.id===+id); }
function bpmOpenRun(id){ const r = bpmRun(id); if(!r) return; state.bpmRun = r.id; state.bpmStep = r.status==='active' ? r.step_id : null; render(); }
function closeBpmRun(){ bpmFlush(); state.bpmRun = null; state.bpmStep = null; render(); }
function bpmStepData(r, sid){ r.body = r.body || {}; r.body.steps = r.body.steps || {}; return r.body.steps[sid] || (r.body.steps[sid] = { values:{}, checks:[] }); }
let BPM_SAVE_T = null, BPM_DIRTY = null;
function bpmTouch(r){ BPM_DIRTY = r; clearTimeout(BPM_SAVE_T); BPM_SAVE_T = setTimeout(bpmFlush, 700); }
async function bpmFlush(){
  clearTimeout(BPM_SAVE_T); const r = BPM_DIRTY; BPM_DIRTY = null; if(!r) return;
  try{ await api('bpm_run_save', {method:'POST', body:{ id:r.id, title:r.title, status:r.status, stepId:r.step_id, parentId:r.parent_id, assignee:r.assignee, body:r.body }}); }
  catch(e){ showToast(e.message||'ذخیره نشد'); }
}
function bpmVal(rid, sid, fid, v){ const r = bpmRun(rid); if(!r) return; bpmStepData(r, sid).values[fid] = v; bpmTouch(r); }
function bpmSetVal(rid, sid, fid, v){ bpmVal(rid, sid, fid, v); render(); }
function bpmToggleMulti(rid, sid, fid, opt){ const r = bpmRun(rid); if(!r) return; const d = bpmStepData(r, sid); const cur = Array.isArray(d.values[fid]) ? d.values[fid] : []; d.values[fid] = cur.includes(opt) ? cur.filter(x=>x!==opt) : [...cur, opt]; bpmTouch(r); render(); }
function bpmCheck(rid, sid, i){ const r = bpmRun(rid); if(!r) return; const d = bpmStepData(r, sid); d.checks = d.checks.includes(i) ? d.checks.filter(x=>x!==i) : [...d.checks, i]; bpmTouch(r); render(); }
function bpmFieldHtml(r, s, f, ro){
  const v = bpmStepData(r, s.id).values[f.id], a = `${r.id},'${s.id}','${f.id}'`, dis = ro ? 'disabled' : '';
  const lbl = `<label>${bpmEsc(f.label)}${f.required ? ' <b class="bp-req">*</b>' : ''}</label>`;
  let ctl;
  if(f.type==='long') ctl = `<textarea ${dis} rows="3" oninput="bpmVal(${a},this.value)">${bpmEsc(v||'')}</textarea>`;
  else if(f.type==='select') ctl = `<select ${dis} onchange="bpmSetVal(${a},this.value)"><option value="">—</option>${(f.options||[]).map(o=>`<option ${v===o?'selected':''}>${bpmEsc(o)}</option>`).join('')}</select>`;
  else if(f.type==='person') ctl = `<select ${dis} onchange="bpmSetVal(${a},this.value)"><option value="">—</option>${APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${String(v)===String(u.id)?'selected':''}>${bpmEsc(u.fullName)}</option>`).join('')}</select>`;
  else if(f.type==='multi') ctl = `<div class="bp-opts">${(f.options||[]).map(o=>{ const on = Array.isArray(v) && v.includes(o); return `<button type="button" ${dis} class="bp-opt ${on?'on':''}" onclick="bpmToggleMulti(${a},'${bpmEsc(o).replace(/'/g,"\\'")}')">${bpmEsc(o)}</button>`; }).join('')}</div>`;
  else if(f.type==='rating') ctl = `<div class="bp-rate">${[1,2,3,4,5].map(n=>`<button type="button" ${dis} class="${+v===n?'on':''}" onclick="bpmSetVal(${a},${n})">${fmtNum(n)}</button>`).join('')}</div>`;
  else if(f.type==='yesno') ctl = `<div class="bp-rate">${[['بله','yes'],['خیر','no']].map(([l, k])=>`<button type="button" ${dis} class="${v===k?'on':''}" onclick="bpmSetVal(${a},'${k}')">${l}</button>`).join('')}</div>`;
  else ctl = `<input ${dis} ${f.type==='number' ? 'inputmode="numeric"' : ''} placeholder="${f.type==='date' ? '۱۴۰۵/۰۱/۰۱' : ''}" value="${bpmEsc(v||'')}" oninput="bpmVal(${a},this.value)"/>`;
  return `<div class="field ${f.type==='long' || f.type==='multi' ? 'bp-wide' : ''}">${lbl}${ctl}</div>`;
}
function bpmRunModalHtml(){
  const r = state.bpmRun ? bpmRun(state.bpmRun) : null; if(!r) return '';
  const t = bpmTpl(r.template_id), steps = bpmSteps(t);
  const cur = steps.findIndex(s=>s.id===r.step_id);
  const viewId = state.bpmStep || (r.status==='active' ? r.step_id : (steps[steps.length-1]||{}).id);
  const s = steps.find(x=>x.id===viewId) || steps[0];
  const doneSet = new Set((r.body.history||[]).map(h=>h.step));
  const rail = steps.map((x, i)=>{ const done = r.status!=='active' ? doneSet.has(x.id) : i < cur || (doneSet.has(x.id) && i !== cur);
    return `<button type="button" class="bp-rstep ${x.id===s.id?'sel':''} ${x.id===r.step_id && r.status==='active'?'cur':''} ${done?'done':''}" onclick="state.bpmStep='${x.id}';render()">
      <span class="bp-dot">${done ? '✓' : fmtNum(i+1)}</span><span class="bp-rt">${bpmEsc(x.title)}</span></button>`; }).join('');
  const isCur = r.status==='active' && s && s.id===r.step_id;
  const d = s ? bpmStepData(r, s.id) : { values:{}, checks:[] };
  const outs = (s && s.outcomes && s.outcomes.length) ? s.outcomes : [{ label: cur===steps.length-1 ? 'ثبت و پایان' : 'ثبت و مرحلهٔ بعد', to: cur===steps.length-1 ? 'end' : 'next' }];
  const hist = (r.body.history||[]).slice().reverse().slice(0, 12).map(h=>`<div class="bp-h"><b>${bpmEsc((steps.find(x=>x.id===h.step)||{}).title||'')}</b> ← ${bpmEsc(h.outcome)} <span class="fin-dim">· ${bpmEsc(bpmUser(h.by))} · ${bpmEsc(h.at||'')}</span></div>`).join('');
  const panel = !s ? '<div class="fin-dim">این فرایند مرحله ندارد.</div>' : `
    <div class="bp-sh"><div><div class="bp-st">${bpmEsc(s.title)}</div><div class="bp-sm">${s.who ? `مسئول: ${bpmEsc(s.who)}` : ''}${s.days ? ` · مهلت ${fmtNum(s.days)} روز` : ''}</div></div>
      ${!isCur && r.status==='active' ? '<span class="bp-badge">مشاهدهٔ مرحله</span>' : ''}</div>
    ${s.protocol ? `<details class="bp-proto" ${isCur || !d.values || !Object.keys(d.values).length ? 'open' : ''}><summary>دستورالعمل</summary><div class="bp-md">${bpmMd(s.protocol)}</div></details>` : ''}
    ${(s.checklist||[]).length ? `<div class="bp-block"><div class="bp-bh">چک‌لیست <span class="num">${fmtNum(d.checks.length)}/${fmtNum(s.checklist.length)}</span></div>${s.checklist.map((c, i)=>`<label class="bp-ck ${d.checks.includes(i)?'on':''}"><input type="checkbox" ${d.checks.includes(i)?'checked':''} ${r.status!=='active'?'disabled':''} onchange="bpmCheck(${r.id},'${s.id}',${i})"/><span>${bpmEsc(c)}</span></label>`).join('')}</div>` : ''}
    ${(s.fields||[]).length ? `<div class="bp-block"><div class="bp-bh">ثبت نتیجه</div><div class="bp-form tf-clean">${s.fields.map(f=>bpmFieldHtml(r, s, f, r.status!=='active')).join('')}</div></div>` : ''}
    ${isCur ? `<div class="bp-outs">${outs.map((o, i)=>`<button type="button" class="btn ${o.tone==='bad' ? 'bp-bad' : o.tone==='warn' ? 'secondary' : ''}" onclick="bpmOutcome(${r.id},${i})">${bpmEsc(o.label)}</button>`).join('')}</div>` : ''}`;
  const pct = steps.length ? Math.round(100 * (r.status==='done' ? steps.length : Math.max(cur, 0)) / steps.length) : 0;
  return stdFormHtml({ entity:(t||{}).title || 'اجرا', isEdit:true, name:r.title, width:1080, readOnly:true, onClose:'closeBpmRun', z:900,
    onDelete: BPM.canEdit ? `bpmDeleteRun(${r.id})` : null,
    status:null, body:`<div class="bp-run">
      <div class="bp-runh"><input class="bp-title" value="${bpmEsc(r.title)}" onchange="bpmRunMeta(${r.id},'title',this.value)"/>
        <select onchange="bpmRunMeta(${r.id},'assignee',this.value)" title="مسئول اجرا"><option value="">مسئول اجرا —</option>${APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${+r.assignee===+u.id?'selected':''}>${bpmEsc(u.fullName)}</option>`).join('')}</select>
        <span class="bp-prog big"><i style="width:${pct}%"></i></span>
        ${r.status==='active' ? stPill('در جریان','b') : r.status==='done' ? stPill('پایان‌یافته','g') : stPill(bpmEsc(r.body.stopReason||'متوقف'),'r')}
        ${r.status!=='active' ? `<button class="btn secondary small" onclick="bpmReopen(${r.id})">بازگشایی</button>` : ''}</div>
      <div class="bp-split"><nav class="bp-rail">${rail}${hist ? `<div class="bp-hist"><div class="bp-bh">سابقه</div>${hist}</div>` : ''}</nav><section class="bp-panel">${panel}</section></div></div>` });
}
async function bpmRunMeta(id, k, v){ const r = bpmRun(id); if(!r) return; if(k==='title'){ if(!v.trim()) return; r.title = v.trim(); } else r.assignee = +v || null; bpmTouch(r); await bpmFlush(); render(); }
async function bpmOutcome(id, i){
  const r = bpmRun(id); if(!r) return;
  const t = bpmTpl(r.template_id), steps = bpmSteps(t), ci = steps.findIndex(s=>s.id===r.step_id), s = steps[ci]; if(!s) return;
  const outs = (s.outcomes && s.outcomes.length) ? s.outcomes : [{ label: ci===steps.length-1 ? 'ثبت و پایان' : 'ثبت و مرحلهٔ بعد', to: ci===steps.length-1 ? 'end' : 'next' }];
  const o = outs[i]; if(!o) return;
  const d = bpmStepData(r, s.id);
  const goingOn = o.to==='next' || o.to==='end';
  if(goingOn){
    const miss = (s.fields||[]).filter(f=>f.required && (d.values[f.id]===undefined || d.values[f.id]==='' || (Array.isArray(d.values[f.id]) && !d.values[f.id].length)));
    if(miss.length){ alert('این خانه‌ها را پر کنید: ' + miss.map(f=>f.label).join('، ')); return; }
    const left = (s.checklist||[]).length - d.checks.length;
    if(left > 0 && !await dkConfirm(`${fmtNum(left)} مورد چک‌لیست تیک نخورده است. ادامه می‌دهید؟`)) return;
  }
  const now = new Date(); let at = ''; try{ at = now.toLocaleDateString('fa-IR') + ' ' + now.toLocaleTimeString('fa-IR', { hour:'2-digit', minute:'2-digit' }); }catch(e){}
  d.outcome = o.label; d.by = state.authUser ? +state.authUser.id : null; d.at = at;
  r.body.history = [...(r.body.history||[]), { step:s.id, outcome:o.label, by:d.by, at }];
  if(o.to==='next'){ const nx = steps[ci+1]; if(nx) r.step_id = nx.id; else r.status = 'done'; }
  else if(o.to==='end') r.status = 'done';
  else if(o.to==='stop'){ r.status = 'stopped'; r.body.stopReason = o.label; }
  else if(steps.some(x=>x.id===o.to)) r.step_id = o.to;
  state.bpmStep = r.status==='active' ? r.step_id : null;
  /* عنوان اجرا از اولین خانهٔ فرم (مثلاً «نام داوطلب») اگر هنوز همان الگوی خام است */
  if(/\{[^}]+\}/.test(r.title)){ const m = r.title.match(/\{([^}]+)\}/); const f = (s.fields||[]).find(x=>x.label===m[1]); if(f && d.values[f.id]) r.title = r.title.replace(m[0], f.type==='person' ? bpmUser(d.values[f.id]) : d.values[f.id]); }
  bpmTouch(r); await bpmFlush(); render();
  showToast(r.status==='done' ? 'اجرا پایان یافت' : r.status==='stopped' ? 'اجرا متوقف شد' : 'ثبت شد');
}
async function bpmReopen(id){ const r = bpmRun(id); if(!r) return; const steps = bpmSteps(bpmTpl(r.template_id)); const last = (r.body.history||[]).slice(-1)[0];
  r.status = 'active'; delete r.body.stopReason; r.step_id = last && steps.some(s=>s.id===last.step) ? last.step : (steps[0]||{}).id; state.bpmStep = r.step_id; bpmTouch(r); await bpmFlush(); render(); }
async function bpmDeleteRun(id){ if(!await dkConfirm('این اجرا حذف شود؟')) return; try{ await api('bpm_run_delete', {method:'POST', body:{id}}); state.bpmRun = null; await loadBpm(true); }catch(e){ alert(e.message||'خطا'); } }

/* ---- اجرای جدید ---- */
function bpmNewRun(tid){
  const procs = bpmProcs().filter(t=>+t.active!==0); if(!procs.length){ state.bpmView = 'lib'; render(); return; }
  const t = bpmTpl(tid) || bpmTpl(state.bpmProc) || procs[0];
  state.bpmNew = { tid:t.id, title:(t.body||{}).runTitle || t.title, assignee: state.authUser ? +state.authUser.id : '', parent:'' }; render();
  setTimeout(()=>{ const el = document.getElementById('bpn-title'); if(el){ el.focus(); el.select(); } }, 40);
}
function closeBpmNew(){ state.bpmNew = null; render(); }
function bpmNewRunHtml(){
  const n = state.bpmNew; if(!n) return '';
  const procs = bpmProcs().filter(t=>+t.active!==0), t = bpmTpl(n.tid);
  const others = BPM.runs.filter(r=>r.status==='active' && r.template_id!==n.tid).slice(0, 200);
  return stdFormHtml({ entity:'اجرای فرایند', isEdit:false, width:520, z:950, onClose:'closeBpmNew', onSave:'bpmCreateRun()', saveLabel:'شروع', body:`
    <div class="field"><label>فرایند</label><select id="bpn-tpl" onchange="state.bpmNew.tid=+this.value;state.bpmNew.title=((bpmTpl(+this.value)||{}).body||{}).runTitle||(bpmTpl(+this.value)||{}).title;render()">${procs.map(x=>`<option value="${x.id}" ${x.id===n.tid?'selected':''}>${bpmEsc(x.title)}</option>`).join('')}</select></div>
    <div class="field"><label>عنوان</label><input id="bpn-title" value="${bpmEsc(n.title)}" placeholder="مثلاً: جذب فروشندهٔ شوروم"/></div>
    <div class="tf-note" style="margin-top:-4px">${t && /\{/.test(n.title) ? 'بخش داخل {…} بعد از ثبت مرحلهٔ اول خودکار با همان خانهٔ فرم پر می‌شود.' : ''}</div>
    <div class="sf-row"><div class="field"><label>مسئول اجرا</label><select id="bpn-asg"><option value="">—</option>${APP_USERS.filter(u=>u.active).map(u=>`<option value="${u.id}" ${+n.assignee===+u.id?'selected':''}>${bpmEsc(u.fullName)}</option>`).join('')}</select></div>
      <div class="field"><label>مرتبط با (اختیاری)</label><select id="bpn-parent"><option value="">—</option>${others.map(r=>`<option value="${r.id}">${bpmEsc(r.title)}</option>`).join('')}</select></div></div>
    ${t ? `<div class="bp-preview"><div class="bp-bh">مرحله‌ها</div><ol>${bpmSteps(t).map(s=>`<li>${bpmEsc(s.title)}${s.who?` <span class="fin-dim">— ${bpmEsc(s.who)}</span>`:''}</li>`).join('')}</ol></div>` : ''}` });
}
async function bpmCreateRun(){
  const n = state.bpmNew; if(!n) return;
  const t = bpmTpl(+(document.getElementById('bpn-tpl')||{}).value || n.tid), steps = bpmSteps(t);
  const title = ((document.getElementById('bpn-title')||{}).value||'').trim(); if(!title){ alert('عنوان را بنویسید'); return; }
  if(!steps.length){ alert('این فرایند مرحله ندارد'); return; }
  try{
    const res = await api('bpm_run_save', {method:'POST', body:{ templateId:t.id, title, status:'active', stepId:steps[0].id, assignee:(document.getElementById('bpn-asg')||{}).value||'', parentId:(document.getElementById('bpn-parent')||{}).value||'', body:{ steps:{}, history:[] } }});
    state.bpmNew = null; await loadBpm(true); if(res && res.id) bpmOpenRun(res.id);
  }catch(e){ alert(e.message||'خطا'); }
}

/* ======================= ویرایش فرایند ======================= */
const bpmNewId = () => 's' + Math.random().toString(36).slice(2, 8);
function bpmEditTpl(id){
  const t = id ? bpmTpl(id) : null;
  const body = t ? JSON.parse(JSON.stringify(t.body||{})) : { desc:'', runTitle:'', steps:[] };
  body.steps = body.steps || [];
  state.bpmEdit = { id: t ? t.id : null, title: t ? t.title : '', category: t ? (t.category||'') : '', inactive: t ? +t.active===0 : false, body, sel: body.steps[0] ? body.steps[0].id : null, quick:'', preview:false };
  render();
}
function closeBpmEdit(){ state.bpmEdit = null; render(); }
function bpmE(){ return state.bpmEdit; }
function bpmES(){ const e = bpmE(); return e && e.body.steps.find(s=>s.id===e.sel); }
function bpmESet(k, v){ const s = bpmES(); if(s) s[k] = v; }
function bpmEAddSteps(){
  const e = bpmE(); const el = document.getElementById('bpe-quick'); const lines = (el ? el.value : '').split('\n').map(x=>x.replace(/^[\s*•\-0-9۰-۹.)]+/, '').trim()).filter(Boolean);
  if(!lines.length){ const s = { id:bpmNewId(), title:'مرحلهٔ جدید', who:'', days:'', protocol:'', checklist:[], fields:[], outcomes:[] }; e.body.steps.push(s); e.sel = s.id; render(); return; }
  lines.forEach(l=>e.body.steps.push({ id:bpmNewId(), title:l, who:'', days:'', protocol:'', checklist:[], fields:[], outcomes:[] }));
  e.sel = e.sel || e.body.steps[0].id; render();
}
function bpmEMove(i, d){ const L = bpmE().body.steps, j = i + d; if(j<0 || j>=L.length) return; [L[i], L[j]] = [L[j], L[i]]; render(); }
async function bpmEDel(i){ const e = bpmE(); if(!await dkConfirm(`مرحلهٔ «${e.body.steps[i].title}» حذف شود؟`)) return; const [x] = e.body.steps.splice(i, 1); if(e.sel===x.id) e.sel = (e.body.steps[0]||{}).id || null; render(); }
function bpmEField(op, i, k, v){
  const s = bpmES(); if(!s) return; s.fields = s.fields || [];
  if(op==='add') s.fields.push({ id:'f'+Math.random().toString(36).slice(2, 7), label:'', type:'text' });
  else if(op==='del') s.fields.splice(i, 1);
  else if(op==='set'){ if(k==='options') s.fields[i].options = v.split(/[،,]/).map(x=>x.trim()).filter(Boolean); else if(k==='required') s.fields[i].required = !!v; else s.fields[i][k] = v; if(k!=='type') return; }
  render();
}
function bpmEOut(op, i, k, v){
  const s = bpmES(); if(!s) return; s.outcomes = s.outcomes || [];
  if(op==='add') s.outcomes.push({ label:'', to:'next' });
  else if(op==='del') s.outcomes.splice(i, 1);
  else if(op==='set'){ s.outcomes[i][k] = v; if(k==='to'){ s.outcomes[i].tone = v==='stop' ? 'bad' : (v==='next'||v==='end') ? '' : 'warn'; } return; }
  render();
}
function bpmTplEditorHtml(){
  const e = bpmE(); if(!e) return '';
  const s = bpmES();
  const steps = e.body.steps.map((x, i)=>`<div class="bp-estep ${x.id===e.sel?'sel':''}" onclick="state.bpmEdit.sel='${x.id}';render()"><span class="bp-dot">${fmtNum(i+1)}</span><span class="bp-rt">${bpmEsc(x.title)}</span>
      <span class="bp-etools" onclick="event.stopPropagation()"><button type="button" title="بالا" onclick="bpmEMove(${i},-1)">▲</button><button type="button" title="پایین" onclick="bpmEMove(${i},1)">▼</button><button type="button" title="حذف" onclick="bpmEDel(${i})">✕</button></span></div>`).join('');
  const goto = [['next','مرحلهٔ بعد'],['end','پایان (موفق)'],['stop','توقف (رد / انصراف)'], ...e.body.steps.map(x=>[x.id, 'برگشت/رفتن به: ' + x.title])];
  const pane = !s ? '<div class="fin-dim" style="padding:20px">یک مرحله را انتخاب کنید یا بسازید.</div>' : `
    <div class="sf-row"><div class="field" style="flex:2"><label>عنوان مرحله</label><input value="${bpmEsc(s.title)}" oninput="bpmESet('title',this.value)" onchange="render()"/></div>
      <div class="field"><label>چه کسی</label><input value="${bpmEsc(s.who||'')}" placeholder="مثلاً: مدیر واحد" oninput="bpmESet('who',this.value)"/></div>
      <div class="field" style="max-width:110px"><label>مهلت (روز)</label><input inputmode="numeric" value="${bpmEsc(s.days||'')}" oninput="bpmESet('days',this.value)"/></div></div>
    <div class="field"><label style="display:flex;align-items:center">دستورالعمل<span style="flex:1"></span><button type="button" class="pd-link" onclick="state.bpmEdit.preview=!state.bpmEdit.preview;render()">${e.preview ? 'ویرایش' : 'پیش‌نمایش'}</button></label>
      ${e.preview ? `<div class="bp-md bp-prev">${bpmMd(s.protocol||'')}</div>` : `<textarea rows="9" placeholder="## تیتر&#10;- بند&#10;۱. مرحله&#10;> نکته&#10;| ستون | ستون |" oninput="bpmESet('protocol',this.value)">${bpmEsc(s.protocol||'')}</textarea>`}</div>
    <div class="field"><label>چک‌لیست (هر خط یک مورد)</label><textarea rows="3" oninput="bpmESet('checklist',this.value.split('\\n').map(x=>x.trim()).filter(Boolean))">${bpmEsc((s.checklist||[]).join('\n'))}</textarea></div>
    <div class="field"><label>فرم ثبت نتیجه</label>
      ${(s.fields||[]).map((f, i)=>`<div class="bp-frow"><input value="${bpmEsc(f.label)}" placeholder="عنوان خانه" oninput="bpmEField('set',${i},'label',this.value)"/>
        <select onchange="bpmEField('set',${i},'type',this.value)">${Object.entries(BPM_TYPES).map(([k, l])=>`<option value="${k}" ${f.type===k?'selected':''}>${l}</option>`).join('')}</select>
        ${f.type==='select'||f.type==='multi' ? `<input value="${bpmEsc((f.options||[]).join('، '))}" placeholder="گزینه‌ها با ، جدا" oninput="bpmEField('set',${i},'options',this.value)"/>` : '<span></span>'}
        <label class="fin-check" style="margin:0;white-space:nowrap"><input type="checkbox" ${f.required?'checked':''} onchange="bpmEField('set',${i},'required',this.checked)"/> اجباری</label>
        <button type="button" class="pd-x" title="حذف" onclick="bpmEField('del',${i})">${ICO.close}</button></div>`).join('')}
      <button type="button" class="pd-link" onclick="bpmEField('add')">+ خانهٔ فرم</button></div>
    <div class="field"><label>نتیجه‌ها (دکمه‌های پایان مرحله) — خالی = «ثبت و مرحلهٔ بعد»</label>
      ${(s.outcomes||[]).map((o, i)=>`<div class="bp-frow"><input value="${bpmEsc(o.label)}" placeholder="مثلاً: تأیید" oninput="bpmEOut('set',${i},'label',this.value)"/>
        <select onchange="bpmEOut('set',${i},'to',this.value)">${goto.map(([k, l])=>`<option value="${k}" ${o.to===k?'selected':''}>${bpmEsc(l)}</option>`).join('')}</select>
        <span></span><span></span><button type="button" class="pd-x" title="حذف" onclick="bpmEOut('del',${i})">${ICO.close}</button></div>`).join('')}
      <button type="button" class="pd-link" onclick="bpmEOut('add')">+ نتیجه</button></div>`;
  return stdFormHtml({ entity:'فرایند', isEdit:!!e.id, name:e.title, width:1080, z:960, onClose:'closeBpmEdit', onSave:'bpmSaveTpl()', saveLabel:'ذخیره',
    onDelete: e.id ? `bpmDeleteTpl(${e.id})` : null, body:`
    <div class="sf-row"><div class="field" style="flex:2"><label>عنوان فرایند</label><input id="bpe-title" value="${bpmEsc(e.title)}" oninput="state.bpmEdit.title=this.value" placeholder="مثلاً: استخدام"/></div>
      <div class="field"><label>دسته</label><input value="${bpmEsc(e.category)}" oninput="state.bpmEdit.category=this.value" placeholder="مثلاً: منابع انسانی › جذب"/></div>
      <div class="field"><label>عنوان پیش‌فرض اجرا</label><input value="${bpmEsc(e.body.runTitle||'')}" oninput="state.bpmEdit.body.runTitle=this.value" placeholder="جذب: {عنوان شغل}"/></div></div>
    <div class="field"><label>هدف و توضیح کوتاه</label><input value="${bpmEsc(e.body.desc||'')}" oninput="state.bpmEdit.body.desc=this.value"/></div>
    <label class="fin-check" style="margin:0 0 10px"><input type="checkbox" ${e.inactive?'checked':''} onchange="state.bpmEdit.inactive=this.checked"/> غیرفعال (اجرای تازه ندارد)</label>
    <div class="bp-esplit"><aside class="bp-esteps"><div class="bp-bh">مرحله‌ها</div>${steps || '<div class="fin-dim" style="padding:6px">هنوز مرحله‌ای نیست</div>'}
      <textarea id="bpe-quick" rows="3" placeholder="ثبت سریع: هر خط یک مرحله"></textarea><button type="button" class="btn secondary small" onclick="bpmEAddSteps()">+ افزودن مرحله</button></aside>
      <section class="bp-epane tf-clean">${pane}</section></div>` });
}
async function bpmSaveTpl(){
  const e = bpmE(); if(!e) return;
  if(!e.title.trim()){ alert('عنوان فرایند را بنویسید'); return; }
  e.body.steps.forEach(s=>{ s.fields = (s.fields||[]).filter(f=>(f.label||'').trim()); s.outcomes = (s.outcomes||[]).filter(o=>(o.label||'').trim()); });
  try{ const r = await api('bpm_template_save', {method:'POST', body:{ id:e.id, kind:'process', title:e.title, category:e.category, inactive:e.inactive, body:e.body }});
    e.id = r.id; await loadBpm(true); showToast('فرایند ذخیره شد'); state.bpmEdit = null; render(); return true; }
  catch(x){ alert(x.message||'خطا'); }
}
async function bpmDeleteTpl(id){ if(!await dkConfirm('این فرایند حذف شود؟')) return; try{ await api('bpm_template_delete', {method:'POST', body:{id}}); state.bpmEdit = null; state.bpmNoteEdit = null; await loadBpm(true); }catch(e){ alert(e.message||'خطا'); } }

/* ---- ویرایش «اصل» ---- */
function bpmEditNote(id){ const n = id ? bpmTpl(id) : null; state.bpmNoteEdit = { id: n ? n.id : null, title: n ? n.title : '', text: n ? ((n.body||{}).text||'') : '' }; render(); }
function closeBpmNote(){ state.bpmNoteEdit = null; render(); }
function bpmNoteEditorHtml(){
  const n = state.bpmNoteEdit; if(!n) return '';
  return stdFormHtml({ entity:'اصل', isEdit:!!n.id, name:n.title, width:820, z:960, onClose:'closeBpmNote', onSave:'bpmSaveNote()', saveLabel:'ذخیره', onDelete: n.id ? `bpmDeleteTpl(${n.id})` : null, body:`
    <div class="field"><label>عنوان</label><input value="${bpmEsc(n.title)}" oninput="state.bpmNoteEdit.title=this.value"/></div>
    <div class="field"><label>متن («## » تیتر، «- » بند، «> » نکته، **پررنگ**، جدول با «|»)</label><textarea rows="18" oninput="state.bpmNoteEdit.text=this.value">${bpmEsc(n.text)}</textarea></div>` });
}
async function bpmSaveNote(){
  const n = state.bpmNoteEdit; if(!n || !n.title.trim()){ alert('عنوان را بنویسید'); return; }
  try{ const r = await api('bpm_template_save', {method:'POST', body:{ id:n.id, kind:'note', title:n.title, category:'اصول', body:{ text:n.text } }}); state.bpmNote = r.id; state.bpmNoteEdit = null; await loadBpm(true); return true; }
  catch(e){ alert(e.message||'خطا'); }
}
