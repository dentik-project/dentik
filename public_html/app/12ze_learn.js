/* ======================= آموزش (نسخهٔ ۲ — 0128) =======================
   آموزش اجرای فرایند «آموزش» (عملیات › فرایند، system_key = training) است: هر موضوعِ مسیر آموزشِ سمت به ترتیب
   یادگیری ← سنجش کتبی ← سنجش عملی ← بازخورد را طی می‌کند. موضوع‌ها (مهارت، پروتکل، استراتژی) در «عملیات › اسناد» ساخته
   و در فرم «سمت» (منابع انسانی) انتخاب و چیده می‌شوند؛ اینجا فقط اجرا می‌شوند. زیر هر مرحله کادر «بازخورد» هست
   (چالش، سؤال، پیشنهاد) که هر بار یک پیام تازه ثبت می‌کند. سرور (api/learn.php) همهٔ قفل‌ها و نمره‌ها را اجرا می‌کند. */
const LN = { my:null, team:null, rep:null, item:{}, fb:{}, person:null, busy:{} };
const lnEsc = s => String(s==null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const LN_STEPS = ['learn', 'exam', 'prac', 'final'];
const LN_STEP_DEF = { learn:'یادگیری', exam:'سنجش کتبی', prac:'سنجش عملی', final:'بازخورد' };
const LN_KIND = { skill:'مهارت', strategy:'استراتژی', protocol:'پروتکل' };
async function lnLoad(k, action){ if(LN.busy[k]) return; LN.busy[k] = true; try{ LN[k] = await api(action); }catch(e){ LN[k] = { error:e.message || 'خطا' }; } LN.busy[k] = false; render(); }
const lnReload = (...ks) => { ks.forEach(k=>{ LN[k] = null; }); render(); };
async function lnPost(action, body, ok){ try{ const r = await api(action, { method:'POST', body }); if(ok) showToast(ok); return r || true; }catch(e){ alert(e.message || 'خطا'); return null; } }
const lnWait = '<div class="fin-dim" style="padding:24px">در حال دریافت…</div>';
const lnV = id => (document.getElementById(id)||{}).value || '';
const lnStepTitle = s => { const P = LN.my && LN.my.process; return (P && P.steps && P.steps[s] && P.steps[s].title) || LN_STEP_DEF[s]; };
const lnWhen = t => { if(!t) return ''; const f = isoToFaDateTime(t); return `${f.date||''}${f.time ? ' ' + f.time : ''}`; };

/* متن درس: «## » عنوان، «- » فهرست، «۱. » شماره‌دار، «> » نکته، **پررنگ**، خط خالی = پاراگراف */
function lnBodyHtml(t){
  const inl = s => lnEsc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>'); const out = []; let list = '';
  const close = () => { if(list){ out.push(`</${list}>`); list = ''; } };
  String(t||'').split('\n').forEach(raw=>{ const l = raw.trim();
    if(/^##\s+/.test(l)){ close(); out.push(`<h4 class="trn-h">${inl(l.replace(/^##\s+/, ''))}</h4>`); }
    else if(/^[-•]\s+/.test(l)){ if(list!=='ul'){ close(); out.push('<ul class="trn-ul">'); list = 'ul'; } out.push(`<li>${inl(l.replace(/^[-•]\s+/, ''))}</li>`); }
    else if(/^[0-9۰-۹]+[.)]\s+/.test(l)){ if(list!=='ol'){ close(); out.push('<ol class="trn-ul">'); list = 'ol'; } out.push(`<li>${inl(l.replace(/^[0-9۰-۹]+[.)]\s+/, ''))}</li>`); }
    else if(/^>\s*/.test(l) && l.length>1){ close(); out.push(`<div class="ln-note">${inl(l.replace(/^>\s*/, ''))}</div>`); }
    else if(!l){ close(); }
    else { close(); out.push(`<p>${inl(l)}</p>`); } });
  close(); return out.join('');
}
/* قالب نوشتن متن سند: «# عنوان بخش» و زیرش متن؛ خط «@ عنوان | آدرس» = لینک */
function lnLessonsParse(text){
  return String(text||'').split(/^# /m).map(b=>b.trim()).filter(Boolean).map(b=>{ const L = b.split('\n'); const title = L.shift().trim(); const links = [], body = [];
    L.forEach(x=>{ const m = x.match(/^@\s*(.*?)\s*\|\s*(https?:\/\/\S+)\s*$/); if(m) links.push({ title:m[1], url:m[2] }); else body.push(x); });
    return { title, body:body.join('\n').trim(), links }; });
}
const lnLessonsText = ls => (ls||[]).map(l=>`# ${l.title}\n${l.body}${(l.links||[]).map(k=>`\n@ ${k.title} | ${k.url}`).join('')}`).join('\n\n');

/* ---------- آموزش من ---------- */
function lnPre(){ if(typeof hrEnsure==='function' && perm('trainingReview.view')) hrEnsure(); }
function lnIsCoach(){ return perm('trainingReview.view') || (typeof hrMySubordinates==='function' && typeof HR!=='undefined' && HR.loaded && hrMySubordinates().length>0); }
function setLearnTab(t){ state.learnTab = t; state.lnNav = null; state.lnExam = null; render(); }
function lnChips(x){ return `<div class="ln-chips">${LN_STEPS.map(s=>`<span class="ln-chip ${x.steps[s] ? 'ok' : (x.open && x.cur===s) ? 'cur' : ''}">${lnStepTitle(s)}</span>`).join('')}</div>`; }
function lnStatusPill(x){ return x.done ? '<span class="st-pill st-g">تمام شد</span>' : !x.open ? '<span class="st-pill st-n">قفل</span>' : x.prog.pracStatus==='pending' ? '<span class="st-pill st-a">منتظر مربی</span>' : '<span class="st-pill st-a">در حال انجام</span>'; }
function lnMyHtml(){
  if(!LN.my){ lnLoad('my', 'ln_my'); return lnWait; }
  if(LN.my.error) return `<div class="tf-note">${lnEsc(LN.my.error)}</div>`;
  const M = LN.my, nv = state.lnNav;
  if(nv && nv.key){ const it = M.items.find(x=>x.key===nv.key && x.open); if(it) return lnItemHtml(it); }
  if(!M.position || !M.items.length) return `<div class="ln-empty"><div class="trn-h1">هنوز مسیر آموزشی برای شما تعیین نشده</div><div class="fin-dim" style="margin-top:6px">${!M.hasEmployee ? 'کاربر شما به پروندهٔ کارمندی وصل نیست.' : !M.position ? 'در پروندهٔ کارمندی شما سمتی انتخاب نشده.' : `مسیر آموزش سمت «${lnEsc(M.position.title)}» هنوز چیده نشده (منابع انسانی › سمت).`}</div></div>`;
  const dn = M.items.filter(x=>x.done).length, pct = Math.round(dn*100/M.items.length), next = M.items.find(x=>x.open && !x.done);
  const hero = `<div class="ln-hero"><div style="min-width:0"><div class="fin-dim">مسیر آموزش سمت</div><div class="trn-h1">${lnEsc(M.position.title)}</div>
      <div class="ln-prog" style="margin-top:6px"><div class="trn-bar sm"><i style="width:${pct}%"></i></div><span class="fin-dim">${fmtNum(dn)} از ${fmtNum(M.items.length)} موضوع</span></div></div>
    ${next ? `<button class="btn" onclick="lnOpen('${next.key}')">${next.prog.learnAt ? 'ادامه' : 'شروع'}: ${lnEsc(next.title)}</button>` : '<span class="st-pill st-g">مسیر کامل شد ✓</span>'}</div>`;
  const job = M.position.jobDesc ? `<details class="ln-card ln-job"><summary>شرح شغل</summary><div class="ln-body" style="padding:4px 18px 14px">${lnBodyHtml(M.position.jobDesc)}</div></details>` : '';
  const rows = M.items.map((x, i)=>`<div class="trn-row ${x.open ? '' : 'locked'}" ${x.open ? `onclick="lnOpen('${x.key}')"` : ''}><span class="hrp-n num">${faDigits(i+1)}</span>
    <div class="trn-rt"><b>${lnEsc(x.title)}</b><span class="ln-kind">${LN_KIND[x.kind]||''}</span></div>${lnChips(x)}${lnStatusPill(x)}</div>`).join('');
  return `${hero}${job}<div class="ln-card">${rows}</div>`;
}
async function lnOpen(key){ state.lnNav = { key }; state.lnExam = null; if(!LN.item[key]) lnItemLoad(key); render(); window.scrollTo(0, 0); }
async function lnItemLoad(key){ try{ LN.item[key] = await api('ln_item&key=' + encodeURIComponent(key)); }catch(e){ LN.item[key] = { error:e.message }; } render(); }
const lnBack = () => { state.lnNav = null; state.lnExam = null; render(); };

/* ---------- یک موضوع: مراحل فرایند ---------- */
function lnStepper(x, view){
  return `<div class="ln-steps">${LN_STEPS.map((s, i)=>{ const can = x.steps[s] || x.cur===s; return `<button type="button" class="ln-step ${x.steps[s] ? 'ok' : ''} ${view===s ? 'on' : ''}" ${can ? `onclick="state.lnNav.view='${s}';state.lnExam=null;render()"` : 'disabled'}><i>${x.steps[s] ? '✓' : faDigits(i+1)}</i>${lnStepTitle(s)}</button>`; }).join('')}</div>`;
}
function lnGuide(s){ const P = LN.my && LN.my.process, g = P && P.steps && P.steps[s] && P.steps[s].protocol; return g ? `<details class="ln-guide"><summary>راهنمای مرحله</summary><div>${sanitizePastedHtml(g)}</div></details>` : ''; }
function lnItemHtml(x){
  const nv = state.lnNav, view = nv.view || x.cur || 'final', D = LN.item[x.key], p = x.prog;
  const head = `<div class="trn-crumb"><a class="db-link" onclick="lnBack()">آموزش من</a> <span class="fin-dim">›</span> ${lnEsc(x.title)} <span class="ln-kind">${LN_KIND[x.kind]||''}</span></div>${lnStepper(x, view)}`;
  if(!D) return head + lnWait;
  if(D.error) return head + `<div class="tf-note">${lnEsc(D.error)}</div>`;
  let main = '';
  switch(view){
    case 'learn': {
      const content = D.html ? `<div class="ln-lesson">${sanitizePastedHtml(D.html)}</div>` : (D.lessons||[]).map(l=>`<div class="ln-lesson"><h3>${lnEsc(l.title)}</h3>${lnBodyHtml(l.body)}${(l.links||[]).length ? `<div class="ln-links">${l.links.map(k=>`<a href="${lnEsc(k.url)}" target="_blank" rel="noopener">${lnEsc(k.title || k.url)}</a>`).join('')}</div>` : ''}</div>`).join('');
      main = `${D.summary ? `<div class="fin-dim" style="margin-bottom:10px">${lnEsc(D.summary)}</div>` : ''}${content || '<div class="fin-dim">متنی برای این موضوع ثبت نشده.</div>'}
        ${x.steps.learn ? '<div class="ln-note ok">این مرحله انجام شد.</div>' : `<div class="ln-act"><button class="btn" onclick="lnLearnDone('${x.key}')">یاد گرفتم</button></div>`}`; break;
    }
    case 'exam': main = !x.hasExam ? '<div class="ln-note ok">این موضوع سنجش کتبی ندارد؛ مرحله خودکار رد شد.</div>' : lnExamHtml(x); break;
    case 'prac': {
      const st = p.pracStatus, ck = (D.checklist||[]).map(c=>`<li>${lnEsc(c)}</li>`).join('');
      main = `<div class="fin-dim" style="margin-bottom:8px">موضوع را در کار واقعی انجام دهید؛ مربی (سرپرست شما در چارت) با این معیارها می‌سنجد.</div>${ck ? `<ul class="trn-ul">${ck}</ul>` : '<div class="fin-dim">معیار مشخصی ثبت نشده؛ مربی به تشخیص خودش می‌سنجد.</div>'}
        ${st==='approved' ? `<div class="ln-note ok">تأیید شد${p.pracNote ? ' — ' + lnEsc(p.pracNote) : ''}</div>`
          : st==='pending' ? '<div class="ln-note">درخواست سنجش ثبت شد و منتظر مربی است.</div>'
          : `${st==='rejected' ? `<div class="ln-note bad">نیاز به اصلاح: ${lnEsc(p.pracNote)}</div>` : ''}<div class="ln-act"><button class="btn" onclick="lnPracRequest('${x.key}')">آماده سنجش عملی هستم</button></div>`}`; break;
    }
    case 'final': main = x.steps.final ? `<div class="ln-note ok">بازخورد ثبت شد و این موضوع تمام شد${x.done ? ' ✓' : ''}.</div>` : '<div class="fin-dim">جمع‌بندی خودتان را بنویسید: چه یاد گرفتید، چه چالشی داشتید، چه سؤال یا پیشنهادی دارید. با ارسال، این موضوع تمام می‌شود و موضوع بعدی باز می‌شود.</div>'; break;
  }
  return `${head}<div class="ln-card ln-body"><h3>${lnStepTitle(view)}</h3>${lnGuide(view)}${main}${lnFbBoxHtml(x.key, view, 0, view==='final' && !x.steps.final)}</div>`;
}
/* کادر بازخورد زیر هر مرحله: چالش‌ها، سؤال‌ها، پیشنهادها، بازخورد — هر ارسال یک پیام تازه */
function lnFbKey(key, uid){ return (uid||0) + ':' + key; }
function lnFbBoxHtml(key, step, uid, main){
  const k = lnFbKey(key, uid), L = LN.fb[k];
  if(L===undefined){ LN.fb[k] = null; api('ln_fb_list&key=' + encodeURIComponent(key) + (uid ? '&userId=' + uid : '')).then(r=>{ LN.fb[k] = r || []; render(); }).catch(()=>{ LN.fb[k] = []; render(); }); }
  const mine = (L||[]).filter(f=>f.step===step);
  const id = 'ln-fb-' + step;
  return `<div class="ln-fb ${main ? 'main' : ''}"><div class="ln-fbh">${main ? 'بازخورد پایانی' : 'بازخورد'} <span class="fin-dim">— چالش‌ها، سؤال‌ها، پیشنهادها</span></div>
    ${mine.map(f=>`<div class="ln-fbm"><div class="ln-fbw"><b>${lnEsc(f.full_name || '')}</b><span class="num">${lnWhen(f.created_at)}</span></div><div>${lnEsc(f.body).replace(/\n/g, '<br>')}</div></div>`).join('')}
    <div class="fbt-new"><textarea id="${id}" rows="1" data-no-value-restore placeholder="${main ? 'جمع‌بندی و بازخورد شما…' : 'چالش، سؤال یا پیشنهادتان را بنویسید…'}" oninput="this.style.height='auto';this.style.height=Math.min(this.scrollHeight,160)+'px'"></textarea>
      <button type="button" class="fbt-send" title="ارسال" aria-label="ارسال" onclick="lnFbSend('${key}','${step}',${uid||0})"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg></button></div></div>`;
}
async function lnFbSend(key, step, uid){
  const el = document.getElementById('ln-fb-' + step), body = el ? el.value.trim() : ''; if(!body){ alert('متن بازخورد را بنویسید.'); return; }
  if(!await lnPost('ln_fb_send', { key, step, body, userId:uid || undefined }, 'بازخورد ارسال شد')) return;
  delete LN.fb[lnFbKey(key, uid)];
  if(uid){ if(LN.person) lnPersonOpen(uid, true); } else if(step==='final'){ LN.my = null; state.lnNav = { key, view:'final' }; }
  render();
}
async function lnLearnDone(key){ if(await lnPost('ln_learn_done', { key })){ state.lnNav = { key }; lnReload('my'); } }
async function lnPracRequest(key){ const r = await lnPost('ln_prac_request', { key }); if(r){ showToast(r.auto ? 'تأیید شد (سرپرستی در چارت ندارید)' : 'درخواست برای مربی فرستاده شد'); state.lnNav = { key, view:'prac' }; lnReload('my'); } }
function lnExamHtml(x){
  const X = state.lnExam && state.lnExam.key===x.key ? state.lnExam : null, p = x.prog;
  if(!X){ const left = x.maxAttempts - (p.examAttempts||0);
    if(p.examPassed) return `<div class="ln-note ok">گذراندید — بهترین نمره: ${faDigits(p.examBest)}٪</div>`;
    return `<div class="fin-dim" style="margin:6px 0 12px">حد قبولی ${faDigits(x.passPct)}٪ · ${faDigits(Math.max(0, left))} بار فرصت دارید${p.examBest!=null ? ` · بهترین نمره تا اینجا ${faDigits(p.examBest)}٪` : ''}</div>${left>0 ? `<button class="btn" onclick="lnExamStart('${x.key}')">شروع آزمون</button>` : '<div class="ln-note bad">فرصت‌ها تمام شد؛ مربی باید آزمون را دوباره برایتان باز کند.</div>'}`; }
  if(X.result){ const r = X.result;
    return `<h3>نتیجه: ${faDigits(r.score)}٪ ${r.passed ? '— قبول شدید ✓' : '— قبول نشدید'}</h3>${r.wrong.map(w=>`<div class="ln-wrong"><b>${lnEsc(w.q)}</b><div>پاسخ درست: ${lnEsc(w.right)}</div>${w.why ? `<div class="fin-dim">${lnEsc(w.why)}</div>` : ''}</div>`).join('') || '<div class="ln-note ok">همه درست بود!</div>'}<div class="ln-act"><button class="btn" onclick="state.lnExam=null;state.lnNav={key:'${x.key}'};lnReload('my')">ادامه</button></div>`; }
  const qs = X.questions.map((q, i)=>`<div class="ln-q"><b>${faDigits(i+1)}. ${lnEsc(q.q)}</b>${q.opts.map((o, j)=>`<label class="ln-opt"><input type="radio" name="lq${i}" ${X.ans[q.id]===j ? 'checked' : ''} onclick="state.lnExam.ans['${q.id}']=${j}"/> ${lnEsc(o)}</label>`).join('')}</div>`).join('');
  return `<div class="fin-dim" style="margin-bottom:10px">تلاش ${faDigits(X.attemptNo)} از ${faDigits(X.maxAttempts)}</div>${qs}<div class="ln-act"><button class="btn" onclick="lnExamSubmit()">ثبت پاسخ‌ها</button></div>`;
}
async function lnExamStart(key){ try{ const r = await api('ln_exam_start', { method:'POST', body:{ key } }); state.lnExam = Object.assign({ ans:{} }, r); render(); }catch(e){ alert(e.message); } }
async function lnExamSubmit(){ const X = state.lnExam; if(Object.keys(X.ans).length < X.questions.length){ alert('به همهٔ سؤال‌ها جواب بدهید.'); return; }
  try{ X.result = await api('ln_exam_submit', { method:'POST', body:{ key:X.key, answers:X.ans } }); render(); window.scrollTo(0, 0); }catch(e){ alert(e.message); } }

/* ---------- کارتابل مربی ---------- */
function lnTeamHtml(){
  if(!LN.team){ lnLoad('team', 'ln_team'); return lnWait; }
  if(LN.team.error) return `<div class="tf-note">${lnEsc(LN.team.error)}</div>`;
  const P = LN.team.people, pend = [];
  P.forEach(u=>u.items.forEach(x=>{ if(x.prog.pracStatus==='pending') pend.push({ u, x }); }));
  const title = k => { for(const u of P){ const x = u.items.find(i=>i.key===k); if(x) return x.title; } return ''; };
  const pendHtml = pend.length ? `<div class="ln-sec">منتظر سنجش عملی <span class="ln-badge">${fmtNum(pend.length)}</span></div><div class="ln-card">${pend.map(({ u, x })=>`<div class="trn-row" onclick="lnPracForm(${u.userId},'${x.key}')"><div class="trn-rt"><b>${lnEsc(u.name)}</b> <span class="fin-dim">— ${lnEsc(x.title)}</span></div><button class="btn small" onclick="event.stopPropagation();lnPracForm(${u.userId},'${x.key}')">سنجش</button></div>`).join('')}</div>` : '';
  const ppl = P.length ? `<div class="ln-sec">همکاران</div><div class="ln-card">${P.map(u=>{ const dn = u.items.filter(x=>x.done).length, cur = u.items.find(x=>!x.done);
    return `<div class="trn-row" onclick="lnPersonOpen(${u.userId})"><div class="trn-rt"><b>${lnEsc(u.name)}</b> <span class="fin-dim">${lnEsc(u.position||'')}</span></div><span class="fin-dim">${cur ? `${lnEsc(cur.title)} · ${lnStepTitle(cur.cur)}` : 'مسیر کامل شد'}</span><div class="trn-bar sm"><i style="width:${u.items.length ? Math.round(dn*100/u.items.length) : 0}%"></i></div><span class="fin-dim num">${fmtNum(dn)}/${fmtNum(u.items.length)}</span></div>`; }).join('')}</div>`
    : '<div class="ln-empty"><div class="fin-dim">همکاری با مسیر آموزش زیر نظر شما نیست.</div></div>';
  const fb = (LN.team.feedback||[]).slice(0, 20);
  const fbHtml = fb.length ? `<div class="ln-sec">تازه‌ترین بازخوردها</div><div class="ln-card">${fb.map(f=>{ const u = P.find(x=>x.userId===+f.user_id); return `<div class="trn-row" onclick="lnPersonOpen(${f.user_id})"><div class="trn-rt"><b>${lnEsc(f.full_name||'')}</b> <span class="fin-dim">— ${lnEsc(title(f.item))} · ${lnStepTitle(f.step)}</span><div class="ln-fbt">${lnEsc(f.body)}</div></div><span class="fin-dim num">${lnWhen(f.created_at)}</span></div>`; }).join('')}</div>` : '';
  return pendHtml + ppl + fbHtml;
}
/* فرم سنجش عملی (مربی) */
function lnPracForm(uid, key){
  const u = (LN.team && LN.team.people || []).find(x=>x.userId===uid) || (LN.person && LN.person.userId===uid ? { name:LN.person.name, items:LN.person.items, userId:uid } : null);
  const x = u && u.items.find(i=>i.key===key); if(!x) return; state.lnForm = { kind:'prac', uid, key, name:u.name, x }; render();
}
function closeLnForm(){ state.lnForm = LN.person ? { kind:'person' } : null; render(); }
function lnPracFormHtml(F){
  const ck = F.x.checklist || [];
  return stdFormHtml({ entity:'سنجش عملی', isEdit:true, name:`${F.name} — ${F.x.title}`, width:560, z:1300, noAutoSave:true, saveLabel:'تأیید', onSave:`lnPracSave(true)`, onClose:'closeLnForm', body:`
    ${ck.length ? `<div class="field"><label>معیارها (موارد دیده‌شده را تیک بزنید)</label>${ck.map((c, i)=>`<label class="fin-check" style="display:flex;margin:4px 0"><input type="checkbox" id="ln-pc${i}"/> ${lnEsc(c)}</label>`).join('')}</div>` : '<div class="fin-dim" style="margin-bottom:10px">معیار مشخصی ثبت نشده.</div>'}
    <div class="field"><label>یادداشت مربی (برای برگرداندن الزامی است)</label><textarea id="ln-pnote" rows="3"></textarea></div>
    <div class="ln-act"><button class="btn secondary" onclick="lnPracSave(false)">برگرداندن برای اصلاح</button></div>` });
}
async function lnPracSave(approve){
  const F = state.lnForm, checks = (F.x.checklist||[]).map((c, i)=>(document.getElementById('ln-pc' + i)||{}).checked ? 1 : 0), note = lnV('ln-pnote');
  if(!approve && !note.trim()){ alert('بنویسید چه چیزی باید اصلاح شود.'); return false; }
  if(await lnPost('ln_prac_review', { userId:F.uid, key:F.key, approve, checks, note }, approve ? 'تأیید شد' : 'برای اصلاح برگشت')){ state.lnForm = null; LN.team = null; if(LN.person) lnPersonOpen(F.uid, true); render(); return true; }
  return false;
}
/* پروندهٔ آموزشی یک همکار: مراحل هر موضوع، بازخوردها، سنجش و بازکردن دوبارهٔ آزمون */
async function lnPersonOpen(uid, keep){ try{ const r = await api('ln_person&userId=' + uid); LN.person = r; if(!keep) state.lnPersonItem = null; Object.keys(LN.fb).forEach(k=>{ if(k.startsWith(uid + ':')) delete LN.fb[k]; }); state.lnForm = { kind:'person' }; render(); }catch(e){ alert(e.message); } }
function lnPersonHtml(){
  const P = LN.person; if(!P) return '';
  const open = state.lnPersonItem;
  const rows = P.items.map((x, i)=>{ const on = open===x.key;
    return `<div class="ln-pi ${on ? 'on' : ''}"><div class="trn-row" onclick="state.lnPersonItem=${on ? 'null' : `'${x.key}'`};render()"><span class="hrp-n num">${faDigits(i+1)}</span><div class="trn-rt"><b>${lnEsc(x.title)}</b><span class="ln-kind">${LN_KIND[x.kind]||''}</span></div>${lnChips(x)}${lnStatusPill(x)}${x.feedback ? `<span class="fin-dim num">💬 ${fmtNum(x.feedback)}</span>` : ''}</div>
      ${on ? `<div class="ln-pd">
        <div class="ln-kv"><div><span>یادگیری</span><b>${x.prog.learnAt ? lnWhen(x.prog.learnAt) : '—'}</b></div><div><span>سنجش کتبی</span><b>${!x.hasExam ? 'ندارد' : x.prog.examPassed ? `قبول (${faDigits(x.prog.examBest)}٪)` : x.prog.examAttempts ? `${faDigits(x.prog.examAttempts)} تلاش · بهترین ${faDigits(x.prog.examBest||0)}٪` : '—'}</b></div>
          <div><span>سنجش عملی</span><b>${x.prog.pracStatus==='approved' ? 'تأیید شد' : x.prog.pracStatus==='pending' ? 'منتظر مربی' : x.prog.pracStatus==='rejected' ? 'برگشت برای اصلاح' : '—'}</b></div><div><span>بازخورد</span><b>${x.prog.finalAt ? lnWhen(x.prog.finalAt) : '—'}</b></div></div>
        ${P.canReview ? `<div class="ln-act" style="margin:0 0 8px">${x.prog.pracStatus==='pending' || (x.steps.exam && x.steps.learn && !x.steps.prac) ? `<button class="btn small" onclick="lnPracForm(${P.userId},'${x.key}')">سنجش عملی</button>` : ''}${x.hasExam && !x.prog.examPassed && x.prog.examAttempts>=x.maxAttempts ? `<button class="btn small secondary" onclick="lnExamReset(${P.userId},'${x.key}')">باز کردن دوبارهٔ آزمون</button>` : ''}</div>` : ''}
        ${lnPersonFbHtml(P, x)}</div>` : ''}</div>`; }).join('');
  return stdFormHtml({ entity:'پروندهٔ آموزشی', isEdit:true, name:P.name, width:760, z:1200, readOnly:true, noPrint:true, onClose:'closeLnPerson', body: rows ? `<div class="ln-card" style="margin:0">${rows}</div>` : '<div class="fin-dim">مسیر آموزشی ندارد.</div>' });
}
function lnPersonFbHtml(P, x){
  const k = lnFbKey(x.key, P.userId), L = LN.fb[k];
  if(L===undefined){ LN.fb[k] = null; api(`ln_fb_list&key=${encodeURIComponent(x.key)}&userId=${P.userId}`).then(r=>{ LN.fb[k] = r || []; render(); }).catch(()=>{ LN.fb[k] = []; render(); }); return lnWait; }
  if(L===null) return lnWait;
  const list = L.map(f=>`<div class="ln-fbm"><div class="ln-fbw"><b>${lnEsc(f.full_name||'')}</b><span class="fin-dim">${lnStepTitle(f.step)}</span><span class="num">${lnWhen(f.created_at)}</span></div><div>${lnEsc(f.body).replace(/\n/g, '<br>')}</div></div>`).join('') || '<div class="fin-dim" style="font-size:12px">بازخوردی ثبت نشده.</div>';
  const step = x.cur || 'final';
  return `<div class="ln-fb">${list}${P.canReview ? `<div class="fbt-new"><textarea id="ln-fb-${step}" rows="1" data-no-value-restore placeholder="پاسخ یا بازخورد مربی (مرحلهٔ ${lnStepTitle(step)})…"></textarea><button type="button" class="fbt-send" title="ارسال" onclick="lnFbSend('${x.key}','${step}',${P.userId})"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg></button></div>` : ''}</div>`;
}
function closeLnPerson(){ LN.person = null; state.lnForm = null; render(); }
async function lnExamReset(uid, key){ if(await lnPost('ln_exam_reset', { userId:uid, key }, 'آزمون دوباره باز شد')) lnPersonOpen(uid, true); }

/* ---------- گزارش ---------- */
function lnReportHtml(){
  if(!LN.rep){ lnLoad('rep', 'ln_report'); return lnWait; }
  if(LN.rep.error) return `<div class="tf-note">${lnEsc(LN.rep.error)}</div>`;
  const cols = [
    { id:'name', label:'همکار', align:'right', strong:true, filter:true, sort:r=>r.name, text:r=>r.name, cell:r=>lnEsc(r.name) },
    { id:'pos', label:'سمت', filter:true, text:r=>r.position||'', cell:r=>lnEsc(r.position||'—') },
    { id:'prog', label:'پیشرفت', sort:r=>r.total ? r.done/r.total : -1, text:r=>`${r.done}/${r.total}`, cell:r=>r.total ? `<span class="ln-prog" style="min-width:0"><span class="trn-bar sm" style="width:70px"><i style="width:${Math.round(r.done*100/r.total)}%"></i></span><span class="num fin-dim">${fmtNum(r.done)}/${fmtNum(r.total)}</span></span>` : '<span class="fin-dim">مسیر ندارد</span>' },
    { id:'cur', label:'موضوع و مرحلهٔ فعلی', align:'right', text:r=>r.cur ? `${r.cur.title} — ${lnStepTitle(r.cur.step)}` : '', cell:r=>r.cur ? `${lnEsc(r.cur.title)} <span class="fin-dim">· ${lnStepTitle(r.cur.step)}</span>` : (r.total ? '<span class="st-pill st-g">کامل</span>' : '—') },
    { id:'pend', label:'منتظر مربی', sort:r=>r.pending, text:r=>r.pending, cell:r=>r.pending ? `<span class="st-pill st-a">${fmtNum(r.pending)}</span>` : '—' },
    { id:'fb', label:'بازخورد', sort:r=>r.feedback, text:r=>r.feedback, cell:r=>fmtNum(r.feedback) },
    { id:'last', label:'آخرین فعالیت', sort:r=>r.lastAt||'', text:r=>r.lastAt||'', cell:r=>r.lastAt ? `<span class="num">${lnWhen(r.lastAt)}</span>` : '—' },
  ];
  return pageShell({ title:'آموزش', tableKey:'lnReport', tools:dtToolsHtml('lnReport', cols), body:`${dentikTable('lnReport', { cols, list:LN.rep, emptyText:'کارمندی با کاربر نرم‌افزار نیست', rowClick:r=>`lnPersonOpen(${r.userId})` })}
    <div class="tf-note">مسیر هر نفر همان «مسیر آموزش» سمت اوست (منابع انسانی › سمت). روی هر ردیف بزنید تا مراحل و بازخوردهای هر موضوع را ببینید.</div>${lnFormsHtml()}` });
}
function lnFormsHtml(){ const F = state.lnForm; if(!F) return ''; return F.kind==='person' ? lnPersonHtml() : F.kind==='prac' ? (LN.person ? lnPersonHtml() : '') + lnPracFormHtml(F) : ''; }

/* ---------- ثبت در منو ---------- */
const lnShell = body => pageShell({ title:'آموزش', body:body + lnFormsHtml() });
DOMAINS.learn = { title:'آموزش', key:'learnTab', setter:'setLearnTab', pre:lnPre, tabs:[
  ['my', 'آموزش من', ()=>perm('training.view'), 'learn', ()=>lnShell(lnMyHtml())],
  ['team', 'کارتابل مربی', ()=>perm('training.view') && lnIsCoach(), 'learn', ()=>lnShell(lnTeamHtml())],
  ['report', 'گزارش', ()=>perm('trainingReport.view'), 'learn', ()=>lnReportHtml()],
]};
HUB_TAB_KEY.learn = 'learnTab';
NAV_MAIN.splice(NAV_MAIN.findIndex(n=>n[0]==='hr') + 1, 0, ['learn', 'آموزش', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-4.5L21 9l-9 4.5L3 9z"/><path d="M7 11.2V15c0 1.3 2.2 2.8 5 2.8s5-1.5 5-2.8v-3.8"/><path d="M21 9v5"/></svg>', ()=>domainVisible('learn')]);
