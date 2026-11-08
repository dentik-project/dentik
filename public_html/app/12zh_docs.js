/* ======================= عملیات › اسناد: پروتکل / مهارت / استراتژی (0128) =======================
   پروتکل = همان جدول پروتکل‌های فرایندها. مهارت و استراتژی = اسناد آموزشی (trn_modules، kind = skill | strategy) با متن، سؤال سنجش کتبی و معیار سنجش عملی.
   هر پروتکل هم می‌تواند «کارت آموزشی» داشته باشد (سؤال و معیار؛ kind = protocol، protocol_id).
   استراتژی‌های ثابت (برندبوک، تجربه مشتری، بخش‌بندی مشتریان، چارت سازمانی) همان صفحه‌های قبلی‌اند که از منوی بازاریابی به اینجا آمده‌اند.
   هر سمت (منابع انسانی › سمت) مهارت‌ها، پروتکل‌ها و استراتژی‌هایش را از همین‌جا انتخاب می‌کند و «مسیر آموزش» را از بین همان‌ها می‌چیند. */
const DOCS = { list:null, busy:false, err:'' };
const DOC_KIND = { skill:'مهارت', strategy:'استراتژی', protocol:'پروتکل' };
const docEsc = s => String(s==null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function hrIdList(s){ return String(s||'').split(',').map(x=>x.trim()).filter(Boolean); }
async function docsLoad(){ if(DOCS.busy) return; DOCS.busy = true; try{ DOCS.list = (await api('ln_docs')).docs || []; DOCS.err = ''; }catch(e){ DOCS.list = DOCS.list || []; DOCS.err = e.message || 'خطا'; } DOCS.busy = false; render(); }
function docsEnsure(){ if(DOCS.list===null) docsLoad(); return DOCS.list!==null; }
const docsOf = kind => (DOCS.list||[]).filter(d=>d.kind===kind);
const docById = id => (DOCS.list||[]).find(d=>d.id===+id) || null;
const docCardOfProtocol = pid => (DOCS.list||[]).find(d=>d.kind==='protocol' && d.protocolId===+pid) || null;
/* کلید موضوع مسیر: m12 = سند ۱۲ (مهارت/استراتژی)، p5 = پروتکل ۵ */
function docKeyTitle(k){
  const t = String(k)[0], id = String(k).slice(1);
  if(t==='p'){ const p = (typeof protocolById==='function' ? protocolById(id) : null) || PROTOCOLS.find(x=>String(x.id)===id); return p ? p.title : 'پروتکل حذف‌شده'; }
  const d = docById(id); return d ? d.title : 'سند حذف‌شده';
}
function docKeyKind(k){ if(String(k)[0]==='p') return 'protocol'; const d = docById(String(k).slice(1)); return d ? d.kind : ''; }

/* ---------- فرم سمت: شرح شغل، مهارت‌ها، پروتکل‌ها، استراتژی‌ها، مسیر آموزش ---------- */
function hrPosDraft(p){
  const key = p ? 'p' + p.id : 'new';
  if(!state.hrPosDraft || state.hrPosDraft.for!==key) state.hrPosDraft = { for:key, skills:p ? p.skillIds.slice() : [], protocols:p ? p.protocolIds.slice() : [], strategies:p ? p.strategyIds.slice() : [], path:p ? p.learnPath.slice() : [] };
  return state.hrPosDraft;
}
const HRP_FIELDS = { skills:['مهارت‌ها', 'skill'], protocols:['پروتکل‌ها', 'protocol'], strategies:['استراتژی‌ها', 'strategy'] };
function hrpOptions(f){
  if(f==='protocols') return PROTOCOLS.map(p=>[String(p.id), p.title]).sort((a, b)=>a[1].localeCompare(b[1], 'fa'));
  return docsOf(HRP_FIELDS[f][1]).filter(d=>d.active || (state.hrPosDraft[f]||[]).includes(String(d.id))).map(d=>[String(d.id), d.title]);
}
function hrpPickHtml(f, dis){
  const D = state.hrPosDraft, sel = D[f], opts = hrpOptions(f), name = id => (opts.find(o=>o[0]===String(id))||[null, f==='protocols' ? docKeyTitle('p' + id) : docKeyTitle('m' + id)])[1];
  const bid = 'hrp-pk-' + f, open = state.hrpPick===f;
  return `<div class="field"><label>${HRP_FIELDS[f][0]}</label><div class="hrp-chips">
    ${sel.map(id=>`<span class="hrp-chip">${docEsc(name(id))}${dis ? '' : `<a title="برداشتن" onclick="hrpToggle('${f}','${id}')">✕</a>`}</span>`).join('') || '<span class="fin-dim" style="font-size:12px">—</span>'}
    ${dis ? '' : `<button type="button" id="${bid}" class="inv-add" onclick="event.stopPropagation();state.hrpPick=state.hrpPick==='${f}'?null:'${f}';render()">+ انتخاب</button>`}</div>
    ${open ? `<div class="row-menu-panel hrp-menu" data-btn-id="${bid}" data-align-start="1" style="visibility:hidden" onclick="event.stopPropagation()">
      <input class="hrp-q" placeholder="جست‌وجو…" oninput="const q=this.value.trim();this.parentNode.querySelectorAll('.hrp-opt').forEach(x=>x.style.display=!q||x.textContent.includes(q)?'':'none')"/>
      ${opts.map(([id, t])=>`<label class="hrp-opt"><input type="checkbox" ${sel.includes(id) ? 'checked' : ''} onchange="hrpToggle('${f}','${id}')"/> <span>${docEsc(t)}</span></label>`).join('') || `<div class="fin-dim" style="padding:10px">هنوز ${HRP_FIELDS[f][0]} ثبت نشده — از «عملیات › اسناد» اضافه کنید.</div>`}</div>` : ''}</div>`;
}
function hrpToggle(f, id){
  const D = state.hrPosDraft, a = D[f], i = a.indexOf(String(id));
  if(i>=0){ a.splice(i, 1); const k = (f==='protocols' ? 'p' : 'm') + id; D.path = D.path.filter(x=>x!==k); } else a.push(String(id));
  render();
}
function hrpPathAdd(k){ if(!k) return; const D = state.hrPosDraft; if(!D.path.includes(k)) D.path.push(k); render(); }
function hrpPathMove(i, d){ const a = state.hrPosDraft.path; if(d===0) a.splice(i, 1); else { const j = i + d; if(j<0 || j>=a.length) return; [a[i], a[j]] = [a[j], a[i]]; } render(); }
function hrPosLearnHtml(p, dis){
  docsEnsure(); const D = hrPosDraft(p);
  const avail = [...D.skills.map(id=>'m' + id), ...D.protocols.map(id=>'p' + id), ...D.strategies.map(id=>'m' + id)].filter(k=>!D.path.includes(k));
  const rows = D.path.map((k, i)=>`<div class="hrp-step"><span class="hrp-n num">${faDigits(i+1)}</span><span class="hrp-t">${docEsc(docKeyTitle(k))}</span><span class="ln-kind">${DOC_KIND[docKeyKind(k)]||''}</span>
    ${dis ? '' : `<span class="hrp-acts"><button type="button" title="بالا" onclick="hrpPathMove(${i},-1)">↑</button><button type="button" title="پایین" onclick="hrpPathMove(${i},1)">↓</button><button type="button" title="برداشتن از مسیر" onclick="hrpPathMove(${i},0)">✕</button></span>`}</div>`).join('');
  return `<div class="hr-sec">شرح شغل و آموزش</div>
    <div class="field"><label>شرح شغل</label><textarea id="hrp-job" rows="4" placeholder="مسئولیت‌ها، انتظارها و شاخص‌های موفقیت این سمت" ${dis}>${docEsc(p ? p.jobDesc : '')}</textarea></div>
    ${hrpPickHtml('skills', dis)}${hrpPickHtml('protocols', dis)}${hrpPickHtml('strategies', dis)}
    <div class="field"><label>مسیر آموزش <span class="fin-dim">(به ترتیب؛ هر موضوع فرایند «آموزش» را مرحله‌به‌مرحله طی می‌کند)</span></label>
      <div class="hrp-path">${rows || '<div class="fin-dim" style="font-size:12px;padding:6px 2px">مسیر خالی است — از مهارت‌ها، پروتکل‌ها و استراتژی‌های انتخاب‌شده اضافه کنید.</div>'}</div>
      ${!dis && avail.length ? `<select class="hrp-add" onchange="hrpPathAdd(this.value)"><option value="">+ افزودن به مسیر…</option>${avail.map(k=>`<option value="${k}">${docEsc(docKeyTitle(k))} (${DOC_KIND[docKeyKind(k)]||''})</option>`).join('')}</select>` : ''}</div>`;
}
function hrPosLearnBody(){ const D = state.hrPosDraft; if(!D) return {}; return { jobDesc:(document.getElementById('hrp-job')||{}).value || '', skillIds:D.skills, protocolIds:D.protocols, strategyIds:D.strategies, learnPath:D.path }; }

/* ---------- عملیات › اسناد ---------- */
function setOpsDocsTab(t){ state.opsDocsTab = t; state.stratView = null; render(); }
const docCanEdit = () => perm('trainingCourse.edit') || perm('trainingCourse.create');
function pageOpsDocs(){
  const tabs = [['protocol','پروتکل'], ['skill','مهارت'], ['strategy','استراتژی']].filter(t=>t[0]!=='protocol' || perm('process.view') || perm('protocol.view'));
  let tab = state.opsDocsTab; if(!tabs.find(t=>t[0]===tab)) tab = tabs[0][0];
  if(HUB_CTX) HUB_CTX.subTabs = stdTabsHtml(tabs, tab, 'setOpsDocsTab') + (tab==='strategy' && state.stratView ? `<a class="db-link ops-back" onclick="opsStratOpen(null)">‹ همهٔ اسناد استراتژی</a>` : '');
  docsEnsure();
  const body = tab==='protocol' ? pdBankTab('protocol') + activitiesModalsHtml() : tab==='skill' ? docsTableHtml('skill') : opsStrategyHtml();
  return body + docFormHtml();
}
/* ستون «سنجش آموزشی» در جدول پروتکل‌ها (کارت آموزشی: سؤال و معیار سنجش عملی) */
function pdBankExtraCols(kind){
  if(kind!=='protocol' || state.page!=='perf') return [];
  const lab = x => { const c = docCardOfProtocol(x.id); return c ? `${fmtNum(c.nQuestions)} سؤال · ${fmtNum(c.nChecks)} معیار` : ''; };
  return [{ id:'train', label:'سنجش آموزشی', sort:lab, text:lab, cell:x=>`<a class="db-link" onclick="event.stopPropagation();docOpenProtocol('${x.id}')">${lab(x) || (docCanEdit() ? '+ تعریف' : '—')}</a>` }];
}
function docsTableHtml(kind){
  if(DOCS.list===null) return pageShell({ body:'<div class="fin-dim" style="padding:24px">در حال دریافت…</div>' });
  const list = docsOf(kind).filter(d=>d.active || state.docsShowOff);
  const pos = d => (typeof HR!=='undefined' && HR.positions ? HR.positions.filter(p=>(kind==='skill' ? p.skillIds : p.strategyIds).includes(String(d.id))).map(p=>p.title) : []);
  const cols = [
    { id:'title', label:DOC_KIND[kind], align:'right', strong:true, filter:true, sort:d=>d.title, text:d=>d.title, cell:d=>`${docEsc(d.title)}${d.active ? '' : ' <span class="fin-sub">غیرفعال</span>'}` },
    { id:'sum', label:'خلاصه', align:'right', text:d=>d.summary, cell:d=>docEsc(d.summary)||'—' },
    { id:'pos', label:'سمت‌ها', align:'right', filter:true, text:d=>pos(d).join('، '), cell:d=>pos(d).join('، ') || '<span class="fin-dim">—</span>' },
    { id:'q', label:'سؤال', sort:d=>d.nQuestions, text:d=>d.nQuestions, cell:d=>fmtNum(d.nQuestions) },
    { id:'c', label:'معیار عملی', sort:d=>d.nChecks, text:d=>d.nChecks, cell:d=>fmtNum(d.nChecks) },
  ];
  const tk = 'opsDocs_' + kind;
  if(typeof hrEnsure==='function' && perm('position.view')) hrEnsure();
  return pageShell({ title:DOC_KIND[kind], tableKey:tk, tools:`${dtToolsHtml(tk, cols)}${perm('trainingCourse.create') ? `<button class="btn" onclick="docOpen('new','${kind}')">+ ${DOC_KIND[kind]}</button>` : ''}`, body:`
    ${dentikTable(tk, { cols, list, emptyText:`هنوز ${DOC_KIND[kind]}ی ثبت نشده`, rowClick:d=>`docOpen(${d.id})` })}
    <div class="tf-note">${kind==='skill' ? 'مهارت‌ها' : 'اسناد استراتژی'} در فرم «سمت» (منابع انسانی) انتخاب می‌شوند و در «مسیر آموزش» همان سمت چیده می‌شوند؛ اجرای آموزش در منوی «آموزش» است. <a class="db-link" onclick="state.docsShowOff=!state.docsShowOff;render()">${state.docsShowOff ? 'پنهان کردن غیرفعال‌ها' : 'نمایش غیرفعال‌ها'}</a></div>` });
}
/* استراتژی: اسناد ثابت (صفحه‌های قبلی برندینگ و چارت) + اسناد آموزشی استراتژی */
const STRAT_FIXED = [
  ['brand', 'برندبوک (شرکت)', 'هویت، ارزش‌ها، لحن و قواعد برند', ()=>perm('brand.view')],
  ['cx', 'تجربه مشتری', 'نقشهٔ تجربهٔ مشتری در هر مرحله', ()=>perm('brand.view')],
  ['segments', 'بخش‌بندی مشتریان', 'گروه‌ها و بخش‌های مشتری', ()=>perm('brand.view')],
  ['chart', 'چارت سازمانی', 'همان چارت سازمانی منابع انسانی', ()=>perm('position.view')],
];
function opsStratOpen(v){ if(v==='chart'){ nav('hr'); setHrTab('chart'); return; } state.stratView = v; render(); window.scrollTo(0, 0); }
function opsStrategyHtml(){
  const v = state.stratView, back = '';
  if(v && (typeof BRANDING==='undefined' || !state.brandLoaded)){ state.brandLoaded = true; Promise.all([loadSegmentGroups(), loadSegments(), loadBranding()]).then(render); }
  if(v==='brand') return pageBranding(back);
  if(v==='cx') return pageCxCanvas(back);
  if(v==='segments') return pageSegments(back);
  if(DOCS.list===null) return pageShell({ body:'<div class="fin-dim" style="padding:24px">در حال دریافت…</div>' });
  const fixed = STRAT_FIXED.filter(f=>f[3]()).map(([id, t, s])=>({ fixed:id, id:'f_' + id, title:t, summary:s, nQuestions:null, nChecks:null, active:true }));
  const list = fixed.concat(docsOf('strategy').filter(d=>d.active || state.docsShowOff));
  const pos = d => d.fixed || typeof HR==='undefined' || !HR.positions ? [] : HR.positions.filter(p=>p.strategyIds.includes(String(d.id))).map(p=>p.title);
  const cols = [
    { id:'title', label:'سند استراتژی', align:'right', strong:true, filter:true, sort:d=>d.title, text:d=>d.title, cell:d=>`${docEsc(d.title)}${d.active ? '' : ' <span class="fin-sub">غیرفعال</span>'}` },
    { id:'sum', label:'خلاصه', align:'right', text:d=>d.summary, cell:d=>docEsc(d.summary)||'—' },
    { id:'pos', label:'سمت‌ها', align:'right', text:d=>pos(d).join('، '), cell:d=>d.fixed ? '<span class="fin-dim">—</span>' : (pos(d).join('، ') || '<span class="fin-dim">—</span>') },
    { id:'q', label:'سؤال', text:d=>d.nQuestions==null ? '' : d.nQuestions, cell:d=>d.nQuestions==null ? '<span class="fin-dim">—</span>' : fmtNum(d.nQuestions) },
  ];
  if(typeof hrEnsure==='function' && perm('position.view')) hrEnsure();
  return pageShell({ title:'استراتژی', tableKey:'opsDocs_strategy', tools:`${dtToolsHtml('opsDocs_strategy', cols)}${perm('trainingCourse.create') ? `<button class="btn" onclick="docOpen('new','strategy')">+ سند استراتژی</button>` : ''}`, body:`
    ${dentikTable('opsDocs_strategy', { cols, list, paging:false, emptyText:'سندی نیست', rowClick:d=>d.fixed ? `opsStratOpen('${d.fixed}')` : `docOpen(${d.id})` })}
    <div class="tf-note">برندبوک، تجربهٔ مشتری و بخش‌بندی مشتریان از منوی بازاریابی به اینجا آمده‌اند. هر سند استراتژیِ تازه (مثل آیین‌نامهٔ همکاری یا دانش محصول) با «+ سند استراتژی» اضافه می‌شود و در فرم سمت قابل انتخاب است.</div>` });
}

/* ---------- فرم سند (مهارت / استراتژی / کارت آموزشی پروتکل) ---------- */
async function docOpen(id, kind){
  sfForgetInputs('closeDocForm');
  if(id==='new'){ state.docForm = { id:0, kind:kind||'skill', d:null }; render(); return; }
  try{ const d = await api('ln_doc&id=' + id); state.docForm = { id:d.id, kind:d.kind, d }; render(); }catch(e){ alert(e.message); }
}
async function docOpenProtocol(pid){
  sfForgetInputs('closeDocForm');
  try{ const d = await api('ln_doc&protocolId=' + pid); state.docForm = d ? { id:d.id, kind:'protocol', protocolId:+pid, d } : { id:0, kind:'protocol', protocolId:+pid, d:null }; render(); }catch(e){ alert(e.message); }
}
function closeDocForm(){ state.docForm = null; render(); }
function docFormHtml(){
  const F = state.docForm; if(!F) return '';
  const d = F.d, ro = !docCanEdit(), dis = ro ? 'disabled' : '', isP = F.kind==='protocol';
  const pTitle = isP ? docKeyTitle('p' + F.protocolId) : '';
  return stdFormHtml({ entity: isP ? 'سنجش آموزشی پروتکل' : DOC_KIND[F.kind], isEdit:!!d, name: isP ? pTitle : (d ? d.title : ''), width:760, readOnly:ro, noAutoSave:true,
    onSave: ro ? null : 'docSave()', onClose:'closeDocForm', onDelete: d && !isP && perm('trainingCourse.delete') ? `docDelete(${d.id})` : null, body:`
    ${isP ? `<div class="tf-note" style="margin-top:0">متن آموزش همان متن پروتکل «${docEsc(pTitle)}» است؛ اینجا فقط سؤال‌های سنجش کتبی و معیارهای سنجش عملی آن تعریف می‌شود.</div>` : `
    <div class="sf-row"><div class="field" style="flex:2"><label>عنوان</label><input id="dc-title" ${dis} value="${docEsc(d ? d.title : '')}"/></div>
      <div class="field"><label>نوع</label><select id="dc-kind" ${dis}>${['skill','strategy'].map(k=>`<option value="${k}" ${F.kind===k ? 'selected' : ''}>${DOC_KIND[k]}</option>`).join('')}</select></div></div>
    <div class="field"><label>خلاصه (بعد از این سند چه می‌دانم یا چه می‌توانم؟)</label><input id="dc-sum" ${dis} value="${docEsc(d ? d.summary : '')}"/></div>
    <div class="field"><label>متن — هر بخش با «# عنوان» شروع می‌شود؛ «## » تیتر، «- » فهرست، «> » نکته، «@ عنوان | آدرس» لینک</label><textarea class="ln-ta" id="dc-les" rows="12" ${dis}>${docEsc(d ? lnLessonsText(d.lessons) : '')}</textarea></div>`}
    <div class="field"><label>سؤال‌های سنجش کتبی — هر سؤال یک بلوک؛ «* » گزینهٔ درست، «- » گزینهٔ دیگر، «؟ » توضیح پاسخ (خالی = سنجش کتبی ندارد)</label><textarea class="ln-ta" id="dc-q" rows="9" ${dis}>${docEsc(d ? trnQText(d.questions) : '')}</textarea></div>
    <div class="sf-row"><div class="field"><label>حد قبولی (٪)</label><input id="dc-pass" inputmode="numeric" ${dis} value="${faDigits(d ? d.passPct : 70)}"/></div><div class="field"><label>دفعات مجاز</label><input id="dc-att" inputmode="numeric" ${dis} value="${faDigits(d ? d.maxAttempts : 2)}"/></div><div class="field"><label>تعداد سؤال هر آزمون</label><input id="dc-cnt" inputmode="numeric" ${dis} value="${faDigits(d ? d.examCount : 5)}"/></div></div>
    <div class="field"><label>معیارهای سنجش عملی (هر خط یک معیار؛ مربی در کار واقعی با این‌ها می‌سنجد)</label><textarea class="ln-ta s" id="dc-chk" rows="4" ${dis}>${docEsc(d ? (d.checklist||[]).join('\n') : '')}</textarea></div>
    ${d && !isP ? `<label class="fin-check"><input type="checkbox" id="dc-act" ${dis} ${d.active ? 'checked' : ''}/> فعال (در فرم سمت قابل انتخاب)</label>` : ''}` });
}
async function docSave(){
  const F = state.docForm, v = id => (document.getElementById(id)||{}).value || '', n = (id, def) => +toLatinDigits(v(id)) || def;
  const isP = F.kind==='protocol';
  const body = { id:F.id || undefined, kind: isP ? 'protocol' : v('dc-kind'), protocolId:F.protocolId, title: isP ? '' : v('dc-title').trim(), summary: isP ? '' : v('dc-sum'),
    lessons: isP ? [] : lnLessonsParse(v('dc-les')), questions:trnParseQ(v('dc-q')), passPct:n('dc-pass', 70), maxAttempts:n('dc-att', 2), examCount:n('dc-cnt', 5),
    checklist:v('dc-chk').split('\n').map(x=>x.trim()).filter(Boolean), active: document.getElementById('dc-act') ? document.getElementById('dc-act').checked : true };
  if(!isP && !body.title){ alert('عنوان را بنویسید.'); return false; }
  try{ await api('ln_doc_save', { method:'POST', body }); state.docForm = null; await docsLoad(); showToast('ثبت شد'); return true; }catch(e){ alert(e.message || 'خطا در ثبت'); return false; }
}
async function docDelete(id){
  if(!await dkConfirm('این سند حذف شود؟ اگر در سمتی انتخاب شده یا کسی آن را آموزش دیده، فقط غیرفعال می‌شود.')) return;
  try{ const r = await api('ln_doc_delete', { method:'POST', body:{ id } }); state.docForm = null; await docsLoad(); showToast(r && r.soft ? 'غیرفعال شد' : 'حذف شد'); }catch(e){ alert(e.message); }
}

/* ثبت تب «اسناد» در عملیات (بعد از «فرایند») */
(function(){
  const T = DOMAINS.perf.tabs, i = T.findIndex(t=>t[0]==='processes');
  T.splice(i<0 ? T.length : i + 1, 0, ['docs', 'اسناد', ()=>perm('process.view') || perm('protocol.view') || perm('training.view') || perm('trainingCourse.view') || perm('brand.view'), 'activities', ()=>pageOpsDocs()]);
})();
