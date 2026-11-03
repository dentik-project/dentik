/* ======================= منابع انسانی › آموزش =======================
   مسیر یادگیری سمت‌محور: دوره ← فصل ← درس (+ تمرین) ← آزمون فصل. یادگیری تسلطی: فصل بعد (و دورهٔ بعد) فقط با قبولی در آزمون فصل باز می‌شود.
   دید کارمند: «مسیر من»؛ مدیر آموزش: «مدیریت دوره‌ها»؛ سرپرست: «تأیید تمرین‌ها»؛ «گزارش». دادهٔ آزمون در سرور تصحیح می‌شود (api/training.php). */
const TRN = { my:null, admin:null, rep:null, rev:null, lesson:{}, busy:{} };
const trnEsc = s => String(s==null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const trnNav = () => state.trnNav = state.trnNav || {};
async function trnLoad(k, action){ if(TRN.busy[k]) return; TRN.busy[k] = true; try{ TRN[k] = await api(action); }catch(e){ TRN[k] = { error:e.message||'خطا' }; } TRN.busy[k] = false; render(); }
const trnReload = (...ks) => { ks.forEach(k=>{ TRN[k] = null; }); render(); };
/* متن درس: خط خالی = پاراگراف، «## » عنوان، «- » فهرست؛ بقیه متن ساده */
function trnBodyHtml(t){
  if(/<[a-z][\s\S]*>/i.test(String(t||''))) return typeof sanitizePastedHtml==='function' ? sanitizePastedHtml(String(t)) : String(t);
  const out = []; let list = false; const close = () => { if(list){ out.push('</ul>'); list = false; } };
  String(t||'').split('\n').forEach(raw=>{ const l = raw.trim();
    if(/^##\s+/.test(l)){ close(); out.push(`<h4 class="trn-h">${trnEsc(l.replace(/^##\s+/, ''))}</h4>`); }
    else if(/^[-•]\s+/.test(l)){ if(!list){ out.push('<ul class="trn-ul">'); list = true; } out.push(`<li>${trnEsc(l.replace(/^[-•]\s+/, ''))}</li>`); }
    else if(!l){ close(); }
    else { close(); out.push(`<p>${trnEsc(l)}</p>`); } });
  close(); return out.join('');
}
/* فرمت سریع سؤال: هر سؤال یک بلوک؛ «*» گزینهٔ درست، «-» گزینهٔ دیگر، «؟» توضیح پاسخ */
function trnParseQ(text){
  return String(text||'').split(/\n\s*\n/).map(b=>{ const L = b.split('\n').map(x=>x.trim()).filter(Boolean); if(!L.length) return null;
    const q = { q:'', opts:[], ans:0, why:'' }; let hasAns = false;
    L.forEach(l=>{ if(/^\*\s*/.test(l)){ q.ans = q.opts.length; hasAns = true; q.opts.push(l.replace(/^\*\s*/, '')); } else if(/^-\s*/.test(l)) q.opts.push(l.replace(/^-\s*/, '')); else if(/^[؟?]\s*/.test(l)) q.why = l.replace(/^[؟?]\s*/, ''); else q.q = q.q ? q.q + ' ' + l : l; });
    return q.q && q.opts.length>=2 && hasAns ? q : null; }).filter(Boolean);
}
const trnQText = qs => (qs||[]).map(q=>[q.q, ...q.opts.map((o, i)=>(i===q.ans ? '* ' : '- ') + o), q.why ? '؟ ' + q.why : ''].filter(Boolean).join('\n')).join('\n\n');

/* ---------- محاسبهٔ وضعیت (قفل‌ها و پیشرفت) ---------- */
function trnModel(){
  const m = TRN.my; if(!m || m.error) return null;
  const done = new Set(m.done.map(Number)), att = {}; m.attempts.forEach(a=>{ att[+a.chapter_id] = a; });
  const sub = {}; m.submissions.forEach(s=>{ sub[+s.lesson_id] = s; });
  const lessonsOf = cid => m.lessons.filter(l=>+l.chapter_id===+cid).sort((a, b)=>a.sort_order-b.sort_order || a.id-b.id);
  const courses = m.courses.map(c=>{
    const chs = m.chapters.filter(x=>+x.course_id===+c.id).sort((a, b)=>a.sort_order-b.sort_order || a.id-b.id);
    let prevPassed = true;
    const chapters = chs.map(ch=>{ const ls = lessonsOf(ch.id).map(l=>Object.assign({}, l, { done:done.has(+l.id) })); const allDone = ls.every(l=>l.done);
      const a = att[+ch.id], passed = (a && +a.passed===1) || (!+ch.q_count && ls.length && allDone) || (!+ch.q_count && !ls.length);
      const r = { ch, lessons:ls, allDone, passed:!!passed, unlocked:prevPassed, attempts:a ? +a.n : 0, best:a ? +a.best : null, last:a ? +a.last : null, canExam:prevPassed && allDone && !passed && +ch.q_count>0 && (a ? +a.n : 0) < +ch.max_attempts };
      prevPassed = prevPassed && !!passed; return r; });
    const total = chapters.reduce((t, x)=>t + x.lessons.length, 0), dn = chapters.reduce((t, x)=>t + x.lessons.filter(l=>l.done).length, 0);
    return { c, chapters, total, dn, complete:chapters.length>0 && chapters.every(x=>x.passed), pct: total ? Math.round(dn*100/total) : 0 };
  });
  courses.forEach((x, i)=>{ const pre = x.c.prereq_id ? courses.find(y=>+y.c.id===+x.c.prereq_id) : null; x.locked = !!(pre && !pre.complete); x.preTitle = pre ? pre.c.title : ''; });
  return { courses, sub, done };
}
function trnNext(x){ for(const r of x.chapters){ if(!r.unlocked) return null; if(r.passed) continue; const l = r.lessons.find(l=>!l.done); if(l) return { lesson:l.id, course:x.c.id }; if(r.canExam) return { exam:r.ch.id, course:x.c.id }; return { course:x.c.id }; } return null; }

/* ---------- صفحه ---------- */
function pageTrainingTab(){
  const views = [['my','مسیر من', perm('training.view')], ['review','تأیید تمرین‌ها', perm('training.view')], ['admin','مدیریت دوره‌ها', perm('trainingCourse.view')]].filter(v=>v[2]);
  if(!views.length) return pageShell({ title:'آموزش', body:'<div class="tf-note">به بخش آموزش دسترسی ندارید.</div>' });
  if(!views.some(v=>v[0]===state.trnView)) state.trnView = views[0][0];
  const v = state.trnView;
  const seg = views.length>1 ? `<div class="inv-mode dt-right">${views.map(([k, l])=>`<button type="button" class="${v===k?'on':''}" onclick="state.trnView='${k}';state.trnNav={};render()">${l}</button>`).join('')}</div>` : '';
  const body = v==='my' ? trnMyHtml() : v==='review' ? trnReviewHtml() : trnAdminHtml();
  return pageShell({ title:'آموزش', tools:seg, body:body + trnFormHtml() + trnPreviewHtml() });
}
const trnCrumb = (...p) => `<div class="trn-crumb">${p.filter(Boolean).join(' <span class="fin-dim">›</span> ')}</div>`;
function trnMyHtml(){
  if(!TRN.my){ trnLoad('my', 'trn_my'); return '<div class="fin-dim" style="padding:24px">در حال دریافت…</div>'; }
  if(TRN.my.error) return `<div class="tf-note">${trnEsc(TRN.my.error)}</div>`;
  const M = trnModel(), nv = trnNav();
  if(!M.courses.length) return '<div class="tf-note">هنوز آموزشی برای سمت شما تعریف نشده است. اگر کارمند هستید، مطمئن شوید پروندهٔ کارمندی شما به این کاربر وصل است و سمتتان ثبت شده.</div>';
  const X = nv.course ? M.courses.find(x=>+x.c.id===+nv.course) : null;
  if(nv.exam && X) return trnExamHtml(X);
  if(nv.lesson && X) return trnLessonHtml(X);
  if(X) return trnCourseHtml(X);
  const cards = M.courses.map(x=>{ const nx = x.locked ? null : trnNext(x);
    const status = x.complete ? '<span class="st-pill st-g">گذرانده شد</span>' : x.locked ? `<span class="st-pill st-n">قفل — اول «${trnEsc(x.preTitle)}»</span>` : x.dn ? '<span class="st-pill st-a">در حال انجام</span>' : '<span class="st-pill st-b">شروع نشده</span>';
    return `<div class="trn-row ${x.locked?'locked':''}" ${x.locked ? '' : `onclick="trnGo(${x.c.id}, ${nx && nx.lesson ? nx.lesson : 0}, ${nx && nx.exam ? nx.exam : 0})"`}><div class="trn-rt"><b>${trnEsc(x.c.title)}</b></div>
      <div class="trn-bar sm"><i style="width:${x.pct}%"></i></div><span class="fin-dim trn-rm">${fmtNum(x.dn)}/${fmtNum(x.total)} درس · ${fmtNum(x.chapters.filter(c=>c.passed).length)}/${fmtNum(x.chapters.length)} فصل</span>${status}
      <span class="trn-rgo">${x.locked ? '' : x.complete ? 'مرور' : x.dn ? 'ادامه' : 'شروع'}</span></div>`; }).join('');
  const cur = M.courses.find(x=>!x.locked && !x.complete);
  return `<div class="trn-hero"><div><div class="trn-h1">مسیر یادگیری من</div><div class="fin-dim">${cur ? `الان: ${trnEsc(cur.c.title)}` : 'همهٔ دوره‌ها را گذرانده‌اید'}</div></div></div><div class="trn-list">${cards}</div>`;
}
function trnGo(course, lesson, exam){ state.trnStep = {}; state.trnNav = { course, lesson: lesson||0, exam: exam||0 }; if(lesson) TRN.lesson[lesson] = TRN.lesson[lesson] || null; if(exam){ state.trnExam = null; trnExamStart(exam); } render(); window.scrollTo(0, 0); }
function trnCourseHtml(X){
  const rows = X.chapters.map((r, i)=>{ const lock = !r.unlocked;
    const ls = r.lessons.map(l=>`<button type="button" class="trn-ls ${l.done?'done':''}" ${lock ? 'disabled' : `onclick="trnGo(${X.c.id},${l.id},0)"`}><span class="trn-tick">${l.done ? '✓' : ''}</span><span>${trnEsc(l.title)}</span>${+l.has_task ? '<span class="st-pill st-b">تمرین عملی</span>' : ''}</button>`).join('');
    const ex = +r.ch.q_count ? `<button type="button" class="trn-ls trn-exam ${r.passed?'done':''}" ${r.canExam ? `onclick="trnGo(${X.c.id},0,${r.ch.id})"` : 'disabled'}><span class="trn-tick">${r.passed ? '✓' : ''}</span><span>آزمون فصل</span>
      <span class="fin-dim" style="font-size:12px">${r.passed ? `قبول — نمره ${fmtNum(r.best)}` : lock ? 'قفل' : !r.allDone ? 'بعد از تمام شدن درس‌ها' : r.attempts>=+r.ch.max_attempts ? 'فرصت‌ها تمام شد' : `قبولی از ${fmtNum(r.ch.pass_pct)}٪ · تلاش ${fmtNum(r.attempts)} از ${fmtNum(r.ch.max_attempts)}${r.last!==null ? ` (آخرین نمره ${fmtNum(r.last)})` : ''}`}</span></button>` : '';
    return `<div class="trn-ch trn-flat ${lock?'locked':''}"><div class="trn-ct"><b>فصل ${fmtNum(i+1)}: ${trnEsc(r.ch.title)}</b>${r.passed ? '<span class="st-pill st-g">گذرانده شد</span>' : lock ? '<span class="st-pill st-n">قفل</span>' : ''}</div>${ls || '<div class="fin-dim">درسی نیست</div>'}${ex}</div>`; }).join('');
  return `${trnCrumb(`<a class="cust-link" onclick="state.trnNav={};render()">مسیر من</a>`, trnEsc(X.c.title))}<div class="trn-bar" style="margin-bottom:14px"><i style="width:${X.pct}%"></i></div>${rows || '<div class="tf-note">این دوره هنوز فصلی ندارد.</div>'}`;
}
async function trnOpenLesson(id){ if(TRN.lesson[id]) return; try{ TRN.lesson[id] = await api('trn_lesson&id=' + id); }catch(e){ TRN.lesson[id] = { error:e.message }; } render(); }
function trnLessonHtml(X){
  const id = +trnNav().lesson, L = TRN.lesson[id];
  if(!L){ trnOpenLesson(id); return '<div class="fin-dim" style="padding:24px">در حال دریافت…</div>'; }
  if(L.error) return `<div class="tf-note">${trnEsc(L.error)}</div>`;
  const M = trnModel(), ch = X.chapters.find(r=>r.lessons.some(l=>+l.id===id)), idx = ch.lessons.findIndex(l=>+l.id===id), me = ch.lessons[idx], sub = M.sub[id];
  const prac = (L.practice||[]).map((q, qi)=>{ const ans = (state.trnPrac||{})[id+':'+qi];
    return `<div class="trn-q"><div class="trn-qt">${trnEsc(q.q)}</div>${q.opts.map((o, oi)=>`<button type="button" class="trn-opt ${ans===undefined?'':oi===q.ans?'right':ans===oi?'wrong':''}" ${ans===undefined ? `onclick="trnPrac(${id},${qi},${oi})"` : 'disabled'}>${trnEsc(o)}</button>`).join('')}
      ${ans!==undefined ? `<div class="trn-why ${ans===q.ans?'ok':'bad'}">${ans===q.ans ? 'درست' : 'نادرست'}${q.why ? ' — ' + trnEsc(q.why) : ''}</div>` : ''}</div>`; }).join('');
  const hasTask = !!L.taskText, approved = sub && sub.status==='approved';
  const task = hasTask ? `<div class="card card-pad trn-task"><div class="trn-ct"><b>تمرین عملی</b>${sub ? (approved ? '<span class="st-pill st-g">تأیید شد</span>' : sub.status==='rejected' ? '<span class="st-pill st-r">نیاز به اصلاح</span>' : '<span class="st-pill st-a">در انتظار تأیید سرپرست</span>') : ''}</div>
      <div>${trnBodyHtml(L.taskText)}</div>${sub && sub.note ? `<div class="trn-why bad">نظر سرپرست: ${trnEsc(sub.note)}</div>` : ''}
      ${approved ? '' : `<textarea id="trn-task-text" class="trn-ta" rows="3" placeholder="شرح کاری که انجام دادید (چه کردید و نتیجه چه شد؟)">${sub && sub.status!=='approved' ? trnEsc(sub.text||'') : ''}</textarea><button class="btn" onclick="trnSubmitTask(${id})">${sub ? 'ارسال دوباره برای تأیید' : 'ارسال برای تأیید سرپرست'}</button>`}</div>` : '';
  const next = ch.lessons[idx+1], last = !next, canFinish = !hasTask || approved;
  const steps = [['read', 'درس'], ...(prac ? [['prac', 'تمرین']] : []), ...(hasTask ? [['task', 'تمرین عملی']] : [])];
  state.trnStep = state.trnStep || {}; const si = Math.max(0, Math.min(steps.length-1, +state.trnStep[id] || 0)), cur = steps[si][0], isLast = si===steps.length-1;
  const bar = steps.length>1 ? `<div class="trn-steps">${steps.map(([k, l], i)=>`<button type="button" class="${i===si?'on':''} ${i<si?'past':''}" onclick="trnStepTo(${id},${i})"><i>${fmtNum(i+1)}</i>${l}</button>`).join('')}</div>` : '';
  const finish = me.done ? `<button class="btn" onclick="${next ? `trnGo(${X.c.id},${next.id},0)` : ch.canExam ? `trnGo(${X.c.id},0,${ch.ch.id})` : `trnGo(${X.c.id},0,0)`}">${next ? 'درس بعد ›' : ch.canExam ? 'رفتن به آزمون فصل ›' : 'برگشت به فهرست'}</button>`
    : `<button class="btn" ${canFinish ? '' : 'disabled style="opacity:.45"'} onclick="trnDone(${id}, ${X.c.id})" title="${canFinish ? '' : 'تمرین عملی باید تأیید شود'}">تمام شد${next ? ' و درس بعد' : last && ch.ch.q_count ? ' و آزمون فصل' : ''}</button>`;
  const nextBtn = isLast ? finish : `<button class="btn" onclick="trnStepTo(${id},${si+1})">${steps[si+1][1]} ›</button>`;
  const prev = si>0 ? `<button class="btn secondary" onclick="trnStepTo(${id},${si-1})">‹ ${steps[si-1][1]}</button>` : `<button class="btn secondary" onclick="trnGo(${X.c.id},0,0)">فهرست درس‌ها</button>`;
  const body = cur==='read' ? `<div class="card card-pad trn-lesson"><h3 style="margin:0 0 10px">${trnEsc(L.title)}</h3><div class="trn-body">${trnBodyHtml(L.body)}</div>
    ${(L.links||[]).length ? `<div class="trn-links">${L.links.map(l=>`<a href="${trnEsc(l.url)}" target="_blank" rel="noopener">${ICO.share||''} ${trnEsc(l.title || l.url)}</a>`).join('')}</div>` : ''}</div>`
    : cur==='prac' ? `<div class="card card-pad"><div class="trn-ct"><b>تمرین</b><span class="fin-dim" style="font-size:12px">بدون نمره؛ فقط برای یادگیری</span></div>${prac}</div>` : task;
  return `${trnCrumb(`<a class="cust-link" onclick="state.trnNav={};render()">مسیر من</a>`, `<a class="cust-link" onclick="trnGo(${X.c.id},0,0)">${trnEsc(X.c.title)}</a>`, trnEsc(ch.ch.title), trnEsc(L.title))}${bar}${body}
    <div class="trn-foot">${prev}${nextBtn}</div>`;
}
function trnStepTo(id, i){ state.trnStep = Object.assign({}, state.trnStep||{}, { [id]:i }); render(); window.scrollTo(0, 0); }
function trnPrac(id, qi, oi){ state.trnPrac = Object.assign({}, state.trnPrac||{}, { [id+':'+qi]: oi }); render(); }
async function trnDone(id, course){
  try{ await api('trn_lesson_done', {method:'POST', body:{ id }}); TRN.my = null; const M0 = null; await trnLoad('my', 'trn_my'); const X = trnModel().courses.find(x=>+x.c.id===+course), ch = X.chapters.find(r=>r.lessons.some(l=>+l.id===+id)), i = ch.lessons.findIndex(l=>+l.id===+id), nx = ch.lessons[i+1];
    if(nx) trnGo(course, nx.id, 0); else if(ch.canExam) trnGo(course, 0, ch.ch.id); else trnGo(course, 0, 0); }
  catch(e){ alert(e.message||'خطا'); }
}
async function trnSubmitTask(id){
  const t = (document.getElementById('trn-task-text')||{}).value || '';
  try{ await api('trn_submit', {method:'POST', body:{ lessonId:id, text:t }}); showToast('برای سرپرست ارسال شد'); TRN.my = null; render(); }catch(e){ alert(e.message||'خطا'); }
}
/* ---------- آزمون ---------- */
async function trnExamStart(chapterId){
  try{ const r = await api('trn_exam_start', {method:'POST', body:{ chapterId }}); state.trnExam = { r, i:0, ans:{}, result:null }; }
  catch(e){ alert(e.message||'خطا'); state.trnNav = { course:trnNav().course }; }
  render();
}
function trnExamHtml(X){
  const E = state.trnExam; if(!E) return '<div class="fin-dim" style="padding:24px">در حال آماده‌سازی آزمون…</div>';
  const ch = X.chapters.find(r=>+r.ch.id===+trnNav().exam);
  const head = trnCrumb(`<a class="cust-link" onclick="state.trnNav={};render()">مسیر من</a>`, `<a class="cust-link" onclick="trnGo(${X.c.id},0,0)">${trnEsc(X.c.title)}</a>`, `آزمون ${trnEsc(ch ? ch.ch.title : '')}`);
  if(E.result){ const R = E.result;
    return `${head}<div class="card card-pad trn-result ${R.passed?'ok':'bad'}"><div class="trn-score">${fmtNum(R.score)}٪</div><div style="font-weight:800;font-size:16px">${R.passed ? 'قبول شدید 🎉' : 'این بار قبول نشدید'}</div>
      <div class="fin-dim">${fmtNum(R.right)} پاسخ درست از ${fmtNum(R.total)} · حد قبولی ${fmtNum(E.r.passPct)}٪</div>
      ${R.wrong.length ? `<div style="text-align:right;margin-top:14px"><b>مرور پاسخ‌های نادرست</b>${R.wrong.map(w=>`<div class="trn-q"><div class="trn-qt">${trnEsc(w.q)}</div><div class="trn-why ok">پاسخ درست: ${trnEsc(w.right)}${w.why ? ' — ' + trnEsc(w.why) : ''}</div></div>`).join('')}</div>` : ''}
      <div class="trn-foot" style="justify-content:center"><button class="btn" onclick="TRN.my=null;state.trnExam=null;trnGo(${X.c.id},0,0)">${R.passed ? 'ادامه' : 'برگشت به درس‌ها'}</button></div></div>`; }
  const q = E.r.questions[E.i], n = E.r.questions.length, picked = E.ans[q.id];
  return `${head}<div class="card card-pad"><div class="trn-ct"><b>سؤال ${fmtNum(E.i+1)} از ${fmtNum(n)}</b><span class="fin-dim" style="font-size:12px">تلاش ${fmtNum(E.r.attemptNo)} از ${fmtNum(E.r.maxAttempts)} · حد قبولی ${fmtNum(E.r.passPct)}٪</span></div>
    <div class="trn-bar" style="margin:8px 0 14px"><i style="width:${Math.round(E.i*100/n)}%"></i></div><div class="trn-qt">${trnEsc(q.q)}</div>
    ${q.opts.map((o, oi)=>`<button type="button" class="trn-opt ${picked===oi?'pick':''}" onclick="trnPick('${q.id}',${oi})">${trnEsc(o)}</button>`).join('')}
    <div class="trn-foot">${E.i>0 ? `<button class="btn secondary" onclick="state.trnExam.i--;render()">‹ قبلی</button>` : '<span></span>'}${E.i<n-1 ? `<button class="btn" ${picked===undefined?'disabled style="opacity:.45"':''} onclick="state.trnExam.i++;render()">بعدی ›</button>` : `<button class="btn" ${Object.keys(E.ans).length<n?'disabled style="opacity:.45"':''} onclick="trnExamSubmit()">پایان و ثبت پاسخ‌ها</button>`}</div></div>`;
}
function trnPick(qid, oi){ state.trnExam.ans[qid] = oi; render(); }
async function trnExamSubmit(){
  const E = state.trnExam; if(!await dkConfirm('پاسخ‌ها ثبت شود؟ بعد از ثبت یک تلاش حساب می‌شود.')) return;
  try{ E.result = await api('trn_exam_submit', {method:'POST', body:{ chapterId:E.r.chapterId, answers:E.ans }}); TRN.my = null; render(); }catch(e){ alert(e.message||'خطا'); }
}
/* ---------- تأیید تمرین‌ها ---------- */
function trnReviewHtml(){
  if(!TRN.rev){ trnLoad('rev', 'trn_review_list'); return '<div class="fin-dim" style="padding:24px">در حال دریافت…</div>'; }
  if(TRN.rev.error) return `<div class="tf-note">${trnEsc(TRN.rev.error)}</div>`;
  const st = { pending:['در انتظار','a'], approved:['تأیید شد','g'], rejected:['نیاز به اصلاح','r'] };
  const cols = [
    { id:'name', label:'کارمند', align:'right', strong:true, filter:true, text:r=>r.full_name||'', cell:r=>trnEsc(r.full_name||'—') },
    { id:'course', label:'دوره', align:'right', filter:true, text:r=>r.course, cell:r=>trnEsc(r.course) }, { id:'lesson', label:'درس', align:'right', text:r=>r.lesson, cell:r=>trnEsc(r.lesson) },
    { id:'text', label:'شرح کار', align:'right', ellipsis:true, text:r=>r.text||'', cell:r=>trnEsc(r.text||'') },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['pending','در انتظار'],['approved','تأیید شد'],['rejected','نیاز به اصلاح']], match:(r, v)=>r.status===v, text:r=>st[r.status][0], cell:r=>stPill(st[r.status][0], st[r.status][1]) },
    { id:'act', label:'', cell:r=>r.status==='pending' ? `<button class="btn small" onclick="trnReview(${r.id},true)">تأیید</button> <button class="btn secondary small" onclick="trnReview(${r.id},false)">نیاز به اصلاح</button>` : '' },
  ];
  return dentikTable('trnReview', { cols, list:TRN.rev, select:false, emptyText:'تمرینی برای بررسی نیست' }) + '<div class="tf-note">سرپرست مستقیم (طبق چارت) یا مسئول آموزش تأیید می‌کند. تمرین تأییدنشده درس را تمام‌شده حساب نمی‌کند.</div>';
}
async function trnReview(id, approve){
  const note = approve ? '' : (prompt('چه چیزی باید اصلاح شود؟') || ''); if(!approve && !note.trim()) return;
  try{ await api('trn_review', {method:'POST', body:{ id, approve, note }}); showToast(approve ? 'تأیید شد' : 'برای اصلاح برگشت'); trnReload('rev'); }catch(e){ alert(e.message||'خطا'); }
}
/* ---------- گزارش ---------- */
function trnReportHtml(){
  if(!TRN.rep){ trnLoad('rep', 'trn_report'); return rptShell('گزارش آموزش', '<div class="fin-dim" style="padding:24px">در حال دریافت…</div>'); }
  if(TRN.rep.error) return rptShell('گزارش آموزش', `<div class="tf-note">${trnEsc(TRN.rep.error)}</div>`);
  const R = TRN.rep, pct = r => r.lessons ? Math.round(r.doneLessons*100/r.lessons) : 0, done = R.filter(r=>r.chapters && r.passedChapters===r.chapters).length;
  const cols = [
    { id:'name', label:'کارمند', align:'right', strong:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>trnEsc(r.name) },
    { id:'pos', label:'سمت', align:'right', filter:true, text:r=>r.position, cell:r=>trnEsc(r.position||'—') },
    { id:'course', label:'دوره', align:'right', filter:true, text:r=>r.course, cell:r=>trnEsc(r.course) },
    { id:'prog', label:'پیشرفت درس‌ها', sort:pct, text:pct, cell:r=>`<div class="trn-bar sm"><i style="width:${pct(r)}%"></i></div><span class="num fin-dim">${fmtNum(r.doneLessons)}/${fmtNum(r.lessons)}</span>` },
    { id:'ch', label:'فصل‌های قبول', sort:r=>r.passedChapters, text:r=>`${r.passedChapters}/${r.chapters}`, cell:r=>`<span class="num">${fmtNum(r.passedChapters)}/${fmtNum(r.chapters)}</span>` },
    { id:'avg', label:'میانگین نمره', sort:r=>r.avg===null ? -1 : r.avg, text:r=>r.avg===null ? '' : r.avg, cell:r=>r.avg===null ? '—' : `<span class="num">${fmtNum(r.avg)}</span>` },
    { id:'st', label:'وضعیت', filter:'select', options:[['all','همه'],['done','گذرانده'],['doing','در حال انجام'],['none','شروع‌نشده']], match:(r, v)=>v==='done' ? (r.chapters && r.passedChapters===r.chapters) : v==='doing' ? (r.doneLessons>0 && !(r.chapters && r.passedChapters===r.chapters)) : r.doneLessons===0,
      text:r=>r.chapters && r.passedChapters===r.chapters ? 'گذرانده' : r.doneLessons ? 'در حال انجام' : 'شروع‌نشده', cell:r=>r.chapters && r.passedChapters===r.chapters ? stPill('گذرانده','g') : r.doneLessons ? stPill('در حال انجام','a') : stPill('شروع‌نشده','n') },
    { id:'last', label:'آخرین فعالیت', sort:r=>r.last||'', text:r=>r.last||'', cell:r=>{ if(!r.last) return '—'; const f = isoToFaDateTime(r.last); return `<span class="num">${f.date}</span>`; } },
  ];
  return rptShell('گزارش آموزش', `<div class="db-kpis" style="margin-bottom:12px">${dbKpi('کارمند × دوره', fmtNum(R.length), '')}${dbKpi('دوره‌های گذرانده‌شده', fmtNum(done), R.length ? `${Math.round(done*100/R.length)}٪` : '')}${dbKpi('میانگین نمرهٔ آزمون‌ها', (()=>{ const a = R.filter(r=>r.avg!==null); return a.length ? fmtNum(Math.round(a.reduce((t, r)=>t + r.avg, 0)/a.length)) : '—'; })(), '')}</div>
    ${dentikTable('trnReport', { cols, list:R, select:false, emptyText:'هنوز دوره‌ای به کارمندی اختصاص نیافته' })}`);
}
/* ---------- مدیریت دوره‌ها ---------- */
function trnAdminHtml(){
  if(!TRN.admin){ trnLoad('admin', 'trn_admin'); return '<div class="fin-dim" style="padding:24px">در حال دریافت…</div>'; }
  if(TRN.admin.error) return `<div class="tf-note">${trnEsc(TRN.admin.error)}</div>`;
  const A = TRN.admin, nv = trnNav(), canC = perm('trainingCourse.create'), canE = perm('trainingCourse.edit'), canD = perm('trainingCourse.delete');
  const course = nv.acourse ? A.courses.find(c=>+c.id===+nv.acourse) : null;
  const posName = ids => String(ids||'').split(',').filter(Boolean).map(i=>(typeof hrPos==='function' && hrPos(+i) || {}).title).filter(Boolean).join('، ') || 'همهٔ کارمندان';
  if(!course){
    const cols = [
      { id:'title', label:'دوره', align:'right', strong:true, filter:true, sort:c=>c.title, text:c=>c.title, cell:c=>trnEsc(c.title) },
      { id:'pos', label:'سمت‌ها', align:'right', text:c=>posName(c.position_ids), cell:c=>trnEsc(posName(c.position_ids)) },
      { id:'ch', label:'فصل', text:c=>A.chapters.filter(x=>+x.course_id===+c.id).length, cell:c=>fmtNum(A.chapters.filter(x=>+x.course_id===+c.id).length) },
      { id:'ls', label:'درس', text:c=>A.lessons.filter(l=>A.chapters.some(x=>+x.id===+l.chapter_id && +x.course_id===+c.id)).length, cell:c=>fmtNum(A.lessons.filter(l=>A.chapters.some(x=>+x.id===+l.chapter_id && +x.course_id===+c.id)).length) },
      { id:'act', label:'فعال', cell:c=>+c.active ? stPill('فعال','g') : stPill('غیرفعال','n'), text:c=>+c.active ? 'فعال' : 'غیرفعال' },
      ...(canE ? [{ id:'mv', label:'', cell:c=>`<button class="icon-only-btn" title="بالا" onclick="event.stopPropagation();trnMove('course',${c.id},-1)">▲</button><button class="icon-only-btn" title="پایین" onclick="event.stopPropagation();trnMove('course',${c.id},1)">▼</button>` }] : []),
    ];
    return `<div style="display:flex;justify-content:flex-start;margin-bottom:10px">${canC ? `<button class="btn" onclick="trnOpenForm('course',0)">+ دوره</button>` : ''}</div>${dentikTable('trnCourses', { cols, list:A.courses, select:false, emptyText:'هنوز دوره‌ای نساخته‌اید', rowClick:c=>`state.trnNav={acourse:${c.id}};render()` })}
      <div class="tf-note">هر دوره به یک یا چند سمت وصل می‌شود؛ کارمند فقط دوره‌های سمت خودش را می‌بیند. ساختار: دوره ← فصل ← درس + آزمون فصل.</div>`;
  }
  const chs = A.chapters.filter(c=>+c.course_id===+course.id).sort((a, b)=>a.sort_order-b.sort_order || a.id-b.id);
  const rows = chs.map((ch, i)=>{ const ls = A.lessons.filter(l=>+l.chapter_id===+ch.id).sort((a, b)=>a.sort_order-b.sort_order || a.id-b.id), nq = trnParseQ(trnQText(JSON.parse(ch.questions||'[]'))).length;
    return `<div class="trn-ch trn-flat"><div class="trn-ct"><b>فصل ${fmtNum(i+1)}: ${trnEsc(ch.title)}</b><span style="display:flex;gap:6px;align-items:center"><span class="fin-dim" style="font-size:12px">${fmtNum(nq)} سؤال · قبولی ${fmtNum(ch.pass_pct)}٪ · ${fmtNum(ch.max_attempts)} تلاش</span>
      ${canE ? `<button class="icon-only-btn" onclick="trnMove('chapter',${ch.id},-1)">▲</button><button class="icon-only-btn" onclick="trnMove('chapter',${ch.id},1)">▼</button><button class="btn secondary small" onclick="trnOpenForm('chapter',${ch.id})">ویرایش فصل و سؤال‌ها</button>` : ''}${canD ? `<button class="icon-only-btn sf-del" title="حذف فصل" onclick="trnDel('chapter',${ch.id})">${ICO.trash}</button>` : ''}</span></div>
      ${ls.map(l=>`<div class="trn-ls static" style="cursor:pointer" onclick="state.trnPreview=${l.id};render()"><span>${trnEsc(l.title)}</span><span style="margin-inline-start:auto;display:flex;gap:6px">${canE ? `<button class="icon-only-btn" onclick="trnMove('lesson',${l.id},-1)">▲</button><button class="icon-only-btn" onclick="trnMove('lesson',${l.id},1)">▼</button><button class="btn secondary small" onclick="trnOpenForm('lesson',${l.id})">ویرایش</button>` : ''}${canD ? `<button class="icon-only-btn sf-del" onclick="trnDel('lesson',${l.id})">${ICO.trash}</button>` : ''}</span></div>`).join('') || '<div class="fin-dim">درسی نیست</div>'}
      ${canC ? `<div style="margin-top:8px"><button class="btn secondary small" onclick="trnOpenForm('lesson',0,${ch.id})">+ درس</button></div>` : ''}</div>`; }).join('');
  return `${trnCrumb(`<a class="cust-link" onclick="state.trnNav={};render()">دوره‌ها</a>`, trnEsc(course.title))}
    <div style="display:flex;gap:8px;margin-bottom:12px">${canE ? `<button class="btn secondary" onclick="trnOpenForm('course',${course.id})">ویرایش دوره</button>` : ''}${canC ? `<button class="btn" onclick="trnOpenForm('chapter',0,${course.id})">+ فصل</button>` : ''}${canD ? `<button class="btn secondary" onclick="trnDel('course',${course.id})">حذف دوره</button>` : ''}</div>
    <div class="fin-dim" style="margin-bottom:10px">سمت‌ها: ${trnEsc(posName(course.position_ids))}${course.prereq_id ? ' · پیش‌نیاز: ' + trnEsc((A.courses.find(c=>+c.id===+course.prereq_id)||{}).title||'') : ''}</div>${rows || '<div class="tf-note">فصلی ندارد؛ با «+ فصل» شروع کنید.</div>'}`;
}
async function trnMove(kind, id, dir){ try{ await api('trn_move', {method:'POST', body:{ kind, id, dir }}); trnReload('admin'); }catch(e){ alert(e.message||'خطا'); } }
async function trnDel(kind, id){
  if(!await dkConfirm('حذف شود؟ پیشرفت و نمرهٔ کارمندان این بخش هم پاک می‌شود.')) return;
  try{ await api('trn_' + kind + '_delete', {method:'POST', body:{ id }}); if(kind==='course') state.trnNav = {}; trnReload('admin', 'my', 'rep'); }catch(e){ alert(e.message||'خطا'); }
}
/* پیش‌نمایش درس برای مدیر آموزش: همان چیزی که کارمند می‌بیند (درس، تمرین، تمرین عملی) */
function trnPreviewHtml(){
  const id = state.trnPreview; if(!id || !TRN.admin || TRN.admin.error) return '';
  const l = TRN.admin.lessons.find(x=>+x.id===+id); if(!l){ state.trnPreview = null; return ''; }
  const links = JSON.parse(l.links||'[]'), pr = JSON.parse(l.practice||'[]');
  const prac = pr.map(q=>`<div class="trn-q"><div class="trn-qt">${trnEsc(q.q)}</div>${q.opts.map((o, i)=>`<div class="trn-opt ${i===q.ans?'right':''}">${trnEsc(o)}</div>`).join('')}${q.why ? `<div class="trn-why ok">${trnEsc(q.why)}</div>` : ''}</div>`).join('');
  return stdFormHtml({ recordId:l.id, entity:'درس', isEdit:true, readOnly:true, noPrint:true, name:l.title, width:720, onClose:'closeTrnPreview', onEdit:`state.trnPreview=null;trnOpenForm('lesson',${l.id})`, body:`
    <div class="trn-body">${trnBodyHtml(l.body) || '<span class="fin-dim">متنی ندارد</span>'}</div>
    ${links.length ? `<div class="trn-links">${links.map(x=>`<a href="${trnEsc(x.url)}" target="_blank" rel="noopener">${trnEsc(x.title || x.url)}</a>`).join('')}</div>` : ''}
    ${prac ? `<div class="trn-ct" style="margin-top:16px"><b>تمرین</b><span class="fin-dim" style="font-size:12px">گزینهٔ درست سبز است</span></div>${prac}` : ''}
    ${l.task_text ? `<div class="trn-ct" style="margin-top:16px"><b>تمرین عملی</b></div><div class="trn-body">${trnBodyHtml(l.task_text)}</div>` : ''}` });
}
function closeTrnPreview(){ state.trnPreview = null; render(); }
/* ---------- فرم‌ها (فرم استاندارد) ---------- */
function trnOpenForm(kind, id, parent){ state.trnForm = { kind, id:id||0, parent:parent||0 }; render(); }
function closeTrnForm(){ state.trnForm = null; render(); }
function trnFormHtml(){
  const F = state.trnForm; if(!F || !TRN.admin || TRN.admin.error) return '';
  const A = TRN.admin, q = v => trnEsc(v);
  if(F.kind==='course'){
    const c = F.id ? A.courses.find(x=>+x.id===+F.id) : null, sel = new Set(String(c ? c.position_ids : '').split(',').filter(Boolean));
    if(typeof HR!=='undefined' && !HR.loaded && typeof hrPre==='function') hrPre();
    const poss = (typeof HR!=='undefined' && HR.positions) || [];
    return stdFormHtml({ recordId:c?c.id:null, entity:'دوره', isEdit:!!c, name:c?c.title:'', width:480, onSave:'trnSaveCourse()', onClose:'closeTrnForm', body:`
      <div class="field"><label>عنوان دوره</label><input id="trn-f-title" value="${q(c?c.title:'')}" placeholder="مثلاً: آشنایی با فرایند فروش"/></div>
      <div class="field"><label>توضیح کوتاه</label><textarea id="trn-f-desc" rows="2">${q(c?c.description:'')}</textarea></div>
      <div class="field"><label>سمت‌های هدف <span class="fin-dim">(هیچ‌کدام = همهٔ کارمندان)</span></label><div class="sms-chips">${poss.map(p=>`<label class="sms-chip ${sel.has(String(p.id))?'on':''}"><input type="checkbox" class="trn-pos" value="${p.id}" ${sel.has(String(p.id))?'checked':''} style="display:none" onchange="this.parentNode.classList.toggle('on',this.checked)"/>${q(p.title)}</label>`).join('') || '<span class="fin-dim">سمتی در چارت نیست</span>'}</div></div>
      <div class="field"><label>پیش‌نیاز</label><select id="trn-f-pre"><option value="">— بدون پیش‌نیاز —</option>${A.courses.filter(x=>!c || +x.id!==+c.id).map(x=>`<option value="${x.id}" ${c && +c.prereq_id===+x.id?'selected':''}>${q(x.title)}</option>`).join('')}</select></div>
      ${c ? `<label class="ts-row"><input type="checkbox" id="trn-f-active" ${+c.active?'checked':''}/><span>دوره فعال است</span></label>` : ''}` });
  }
  if(F.kind==='chapter'){
    const ch = F.id ? A.chapters.find(x=>+x.id===+F.id) : null, qs = ch ? JSON.parse(ch.questions||'[]') : [];
    return stdFormHtml({ recordId:ch?ch.id:null, entity:'فصل', isEdit:!!ch, name:ch?ch.title:'', width:620, onSave:'trnSaveChapter()', onClose:'closeTrnForm', body:`
      <div class="field"><label>عنوان فصل</label><input id="trn-f-title" value="${q(ch?ch.title:'')}"/></div>
      <div class="sf-row"><div class="field"><label>نمرهٔ قبولی (٪)</label><input id="trn-f-pass" class="num" value="${ch?ch.pass_pct:80}"/></div><div class="field"><label>تعداد دفعات مجاز</label><input id="trn-f-max" class="num" value="${ch?ch.max_attempts:3}"/></div><div class="field"><label>سؤال هر آزمون</label><input id="trn-f-cnt" class="num" value="${ch?ch.exam_count:5}"/></div></div>
      <div class="field"><label>بانک سؤال آزمون فصل</label><textarea id="trn-f-qs" rows="12" style="direction:rtl" placeholder="مثال:&#10;کدام گزینه درست است؟&#10;- گزینهٔ اول&#10;* گزینهٔ درست&#10;- گزینهٔ سوم&#10;؟ توضیح پاسخ (اختیاری)&#10;&#10;(سؤال بعدی بعد از یک خط خالی)">${q(trnQText(qs))}</textarea>
      <div class="de-hint">هر سؤال یک بلوک: خط اول متن سؤال، «*» اول گزینهٔ درست، «-» گزینه‌های دیگر، «؟» توضیح. بین سؤال‌ها یک خط خالی. هر آزمون به‌صورت تصادفی از همین بانک سؤال می‌گیرد؛ بهتر است بانک بزرگ‌تر از تعداد سؤال هر آزمون باشد.</div></div>` });
  }
  const l = F.id ? A.lessons.find(x=>+x.id===+F.id) : null, links = l ? JSON.parse(l.links||'[]') : [], pr = l ? JSON.parse(l.practice||'[]') : [];
  return stdFormHtml({ recordId:l?l.id:null, entity:'درس', isEdit:!!l, name:l?l.title:'', width:680, onSave:'trnSaveLesson()', onClose:'closeTrnForm', body:`
    <div class="field"><label>عنوان درس</label><input id="trn-f-title" value="${q(l?l.title:'')}"/></div>
    <div class="field"><label>متن درس</label>${richTextToolbarHtml()}<div id="trn-f-body" class="proto-ed" contenteditable="true" dir="rtl" style="min-height:200px;max-height:42vh">${l ? trnBodyHtml(l.body) : ''}</div><div class="de-hint">ویدیو و فایل را فقط به‌صورت لینک در بخش پایین بگذارید.</div></div>
    <div class="field"><label>لینک‌ها (ویدیو، فایل، مقاله) <span class="fin-dim">هر خط: عنوان | آدرس</span></label><textarea id="trn-f-links" rows="3" style="direction:ltr;text-align:left" placeholder="آموزش ثبت فاکتور | https://www.aparat.com/...">${q(links.map(x=>`${x.title} | ${x.url}`).join('\n'))}</textarea></div>
    <div class="field"><label>تمرین (سؤال کوتاه با پاسخ فوری، بدون نمره)</label><textarea id="trn-f-prac" rows="6" placeholder="همان فرمت سؤال‌های آزمون">${q(trnQText(pr))}</textarea></div>
    <div class="field"><label>تمرین عملی <span class="fin-dim">(اختیاری؛ اگر پر شود درس با تأیید سرپرست تمام می‌شود)</span></label>${richTextToolbarHtml()}<div id="trn-f-task" class="proto-ed" contenteditable="true" dir="rtl" style="min-height:90px;max-height:30vh" data-ph="مثلاً: یک فاکتور فروش آزمایشی ثبت کن و شمارهٔ آن را بنویس">${l ? trnBodyHtml(l.task_text) : ''}</div></div>` });
}
const trnV = id => (document.getElementById(id)||{}).value || '';
const trnH = id => { const h = ((document.getElementById(id)||{}).innerHTML || '').trim(); return /^(<br>|<p><br><\/p>|\s)*$/i.test(h) ? '' : h; };
async function trnSave(action, body){ try{ await api(action, {method:'POST', body}); state.trnForm = null; trnReload('admin', 'my', 'rep'); showToast('ثبت شد'); }catch(e){ alert(e.message||'خطا'); } }
function trnSaveCourse(){ const F = state.trnForm; trnSave('trn_course_save', { id:F.id||undefined, title:trnV('trn-f-title'), description:trnV('trn-f-desc'), positionIds:[...document.querySelectorAll('.trn-pos:checked')].map(x=>+x.value), prereqId:trnV('trn-f-pre'), active: F.id ? !!(document.getElementById('trn-f-active')||{}).checked : undefined }); }
function trnSaveChapter(){ const F = state.trnForm, txt = trnV('trn-f-qs'), parsed = trnParseQ(txt);
  const blocks = txt.split(/\n\s*\n/).filter(b=>b.trim()).length; if(blocks!==parsed.length && !confirm(`${fmtNum(blocks - parsed.length)} بلوک سؤال ناقص است (گزینهٔ درست «*» یا حداقل دو گزینه ندارد) و ثبت نمی‌شود. ادامه؟`)) return;
  trnSave('trn_chapter_save', { id:F.id||undefined, courseId:F.parent, title:trnV('trn-f-title'), passPct:parseFa(trnV('trn-f-pass')), maxAttempts:parseFa(trnV('trn-f-max')), examCount:parseFa(trnV('trn-f-cnt')), questions:parsed }); }
function trnSaveLesson(){ const F = state.trnForm;
  const links = trnV('trn-f-links').split('\n').map(l=>{ const i = l.indexOf('|'); return i<0 ? { title:'', url:l.trim() } : { title:l.slice(0, i).trim(), url:l.slice(i+1).trim() }; }).filter(x=>x.url);
  trnSave('trn_lesson_save', { id:F.id||undefined, chapterId:F.parent, title:trnV('trn-f-title'), body:trnH('trn-f-body'), links, practice:trnParseQ(trnV('trn-f-prac')), taskText:trnH('trn-f-task') }); }
/* ---------- ثبت در منوی منابع انسانی ---------- */
(function(){
  const T = DOMAINS.hr && DOMAINS.hr.tabs; if(!T) return;
  const ri = T.findIndex(t=>t[0]==='recruit'); T.splice(ri>=0 ? ri+1 : T.length, 0, ['training','آموزش', ()=>perm('training.view') || perm('trainingCourse.view'), 'hr', ()=>pageTrainingTab()]);
})();

/* «قطع همکاری» همیشه آخرین گزینهٔ منوی منابع انسانی است */
(function(){ const T = DOMAINS.hr && DOMAINS.hr.tabs; if(T) T.push(['termination','قطع همکاری', ()=>perm('termination.view'), 'hr', ()=>pageTerminationTab()]); })();
