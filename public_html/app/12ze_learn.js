/* ======================= آموزش (منوی مستقل، زیر منابع انسانی) =======================
   مسیر ← ماژول ← درس. هر ماژول شش ایستگاه دارد: یاد بگیر ← تمرین کن ← بازتاب بنویس ← سنجش کتبی ← (سنجش عملی) ← بازخورد کوچینگ.
   ایستگاه‌ها و ماژول‌های هر مسیر به ترتیب باز می‌شوند. مرور فاصله‌دار بعد از ۳ و ۳۰ روز. پروفایل رشد: ۸ محور، سه منبع (خود، سرپرست، مدیر).
   سرور (api/learn.php) همهٔ قفل‌ها و نمره‌ها را اجرا می‌کند. */
const LN = { my:null, lib:null, team:null, admin:null, rep:null, growth:null, mod:{}, busy:{} };
const lnEsc = s => String(s==null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const LN_ST = { learn:'یاد بگیر', practice:'تمرین کن', reflect:'بازتاب بنویس', exam:'سنجش کتبی', practical:'سنجش عملی', coach:'بازخورد' };
const LN_KIND = { knowledge:'دانش', skill:'مهارت', protocol:'پروتکل' };
const LN_SRC = { role:'مسیر نقش', manager:'به دستور مدیر', self:'دلخواه' };
const LN_REFLECT_Q = ['چه چیزی یاد گرفتم یا فهمیدم؟', 'چه حسی داشتم؟ (انگیزه، استرس، لذت، ناراحتی…)', 'چه چالشی داشتم و چطور با آن روبه‌رو شدم؟', 'دفعهٔ بعد چه کار را متفاوت انجام می‌دهم؟'];
const LN_GROW_Q = [['g', 'هدف: می‌خواهم / می‌خواهیم به چه برسیم؟'], ['r', 'واقعیت: الان چه شده؟ چه کاری انجام شد و چه نتیجه‌ای داشت؟'], ['o', 'گزینه‌ها: چه راه‌هایی داریم؟ کدام بهتر است؟'], ['w', 'اقدام: دقیقاً چه کاری، تا چه زمانی؟']];
const lnDraft = (k, v) => { (state.lnDraft = state.lnDraft || {})[k] = v; };
const lnDv = k => ((state.lnDraft || {})[k]) || '';
async function lnLoad(k, action){ if(LN.busy[k]) return; LN.busy[k] = true; try{ LN[k] = await api(action); }catch(e){ LN[k] = { error:e.message || 'خطا' }; } LN.busy[k] = false; render(); }
const lnReload = (...ks) => { ks.forEach(k=>{ LN[k] = null; }); render(); };
async function lnPost(action, body, ok){ try{ const r = await api(action, { method:'POST', body }); if(ok) showToast(ok); return r; }catch(e){ alert(e.message || 'خطا'); return null; } }
const lnWait = '<div class="fin-dim" style="padding:24px">در حال دریافت…</div>';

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
/* قالب نوشتن درس‌ها: «# عنوان درس» و زیرش متن؛ خط «@ عنوان | آدرس» = لینک */
function lnLessonsParse(text){
  return String(text||'').split(/^# /m).map(b=>b.trim()).filter(Boolean).map(b=>{ const L = b.split('\n'); const title = L.shift().trim(); const links = [], body = [];
    L.forEach(x=>{ const m = x.match(/^@\s*(.*?)\s*\|\s*(https?:\/\/\S+)\s*$/); if(m) links.push({ title:m[1], url:m[2] }); else body.push(x); });
    return { title, body:body.join('\n').trim(), links }; });
}
const lnLessonsText = ls => (ls||[]).map(l=>`# ${l.title}\n${l.body}${(l.links||[]).map(k=>`\n@ ${k.title} | ${k.url}`).join('')}`).join('\n\n');

/* ---------- مدل «آموزش من» ---------- */
function lnModel(){
  const m = LN.my; if(!m || m.error) return null;
  const mods = new Map(m.modules.map(x=>[+x.id, x])), prog = new Map(m.progress.map(x=>[+x.moduleId, x]));
  const stDone = (mod, p, s) => !p ? false : s==='learn' ? p.learn : s==='practice' ? p.practiceStatus==='approved' : s==='reflect' ? !!p.reflectAt : s==='exam' ? p.examPassed : s==='practical' ? p.pracStatus==='approved' : (p.coachSupAt || (p.coachSelf && p.coachSelf.g && !m.hasSupervisor));
  const assigns = m.assigns.map(a=>{
    let prevDone = true;
    const items = a.modules.map(id=>{ const mod = mods.get(+id); if(!mod) return null; const p = prog.get(+id) || null, S = mod.stations;
      const done = !!(p && p.doneAt), cur = done ? null : (S.find(s=>!stDone(mod, p, s)) || null);
      const it = { mod, p, done, cur, unlocked:prevDone, active:prevDone && !done, stations:S.map(s=>({ s, done:stDone(mod, p, s) })) }; prevDone = prevDone && done; return it; }).filter(Boolean);
    const dn = items.filter(x=>x.done).length;
    return Object.assign({}, a, { items, dn, pct: items.length ? Math.round(dn*100/items.length) : 0, complete: items.length>0 && dn===items.length });
  });
  const rank = { role:0, manager:1, self:2 }; assigns.sort((x, y)=>((x.status==='active' ? 0 : 1) - (y.status==='active' ? 0 : 1)) || ((rank[x.source] ?? 3) - (rank[y.source] ?? 3)));
  return { assigns };
}
const lnWhere = (mid) => { const nv = state.lnNav; return nv && +nv.moduleId===+mid; };

/* ---------- صفحه‌ها ---------- */
function lnPre(){ if(typeof hrEnsure==='function' && perm('trainingReview.view')) hrEnsure(); }
function lnIsCoach(){ return perm('trainingReview.view') || (typeof hrMySubordinates==='function' && typeof HR!=='undefined' && HR.loaded && hrMySubordinates().length>0); }
function setLearnTab(t){ state.learnTab = t; state.lnNav = null; state.lnExam = null; render(); }
function lnHeroCard(M){
  const a = M.assigns.find(x=>x.status==='active' && !x.complete); if(!a) return '';
  const it = a.items.find(x=>x.active); if(!it) return '';
  const sub = it.cur ? `ایستگاه: ${LN_ST[it.cur]}` : 'همهٔ ایستگاه‌ها انجام شد';
  const waiting = it.cur==='practice' && it.p && it.p.practiceStatus==='pending' || it.cur==='practical' || (it.cur==='coach' && LN.my.hasSupervisor);
  return `<div class="ln-hero"><div><div class="fin-dim" style="font-size:12px">قدم بعدی من</div><div class="trn-h1">${lnEsc(it.mod.title)}</div><div class="fin-dim">${lnEsc(a.path_title || 'ماژول')} · ${sub}${waiting && it.p && (it.cur==='practice' ? it.p.practiceStatus==='pending' : true) && it.cur!=='coach' ? ' · منتظر تأیید مربی' : ''}</div></div>
    <button class="btn" onclick="lnOpen(${it.mod.id})">${it.p && (it.p.learn) ? 'ادامه' : 'شروع'}</button></div>`;
}
function lnMyHtml(){
  if(!LN.my){ lnLoad('my', 'ln_my'); return lnWait; }
  if(LN.my.error) return `<div class="tf-note">${lnEsc(LN.my.error)}</div>`;
  const M = lnModel(), nv = state.lnNav;
  if(nv && nv.moduleId){ const it = M.assigns.flatMap(a=>a.items).find(x=>+x.mod.id===+nv.moduleId && x.unlocked); if(it) return lnModuleHtml(it); }
  if(!M.assigns.length) return `<div class="ln-empty"><div class="trn-h1">هنوز آموزشی برای شما تعیین نشده</div><div class="fin-dim" style="margin:6px 0 14px">${LN.my.hasEmployee ? 'مدیر شما مسیر آموزشی را به شما می‌دهد؛ تا آن موقع می‌توانید از کتابخانه یک آموزش دلخواه شروع کنید.' : 'پروندهٔ کارمندیِ این کاربر ثبت نشده؛ برای دریافت مسیر نقش، اول از منابع انسانی پروندهٔ کارمندی و سمت ثبت شود. می‌توانید از کتابخانه هم شروع کنید.'}</div><button class="btn" onclick="setLearnTab('library')">رفتن به کتابخانه</button></div>`;
  const recalls = (LN.my.recalls||[]).map(r=>`<div class="ln-recall"><span>مرور ${faDigits(r.stage)} روزه: «${lnEsc(r.title)}» — ۳ سؤال کوتاه برای ماندگاری</span><button class="btn small" onclick="lnRecallStart(${r.module_id}, ${r.stage})">شروع مرور</button></div>`).join('');
  const rec = state.lnExam && state.lnExam.recall ? lnExamHtml(true) : '';
  const cards = M.assigns.map(a=>{
    const rows = a.items.map(x=>{ const chips = x.stations.map(s=>`<span class="ln-chip ${s.done ? 'ok' : (x.cur===s.s && x.active) ? 'cur' : ''}">${LN_ST[s.s]}</span>`).join('');
      const pill = x.done ? '<span class="st-pill st-g">تمام شد</span>' : x.active ? '<span class="st-pill st-a">در حال انجام</span>' : '<span class="st-pill st-n">قفل</span>';
      return `<div class="trn-row ${x.unlocked ? '' : 'locked'}" ${x.unlocked ? `onclick="lnOpen(${x.mod.id})"` : ''}><div class="trn-rt"><b>${lnEsc(x.mod.title)}</b><span class="ln-kind">${LN_KIND[x.mod.kind] || ''}</span></div><div class="ln-chips">${chips}</div>${pill}</div>`; }).join('');
    return `<div class="ln-card"><div class="ln-ch"><div><b>${lnEsc(a.path_title || (a.items[0] ? a.items[0].mod.title : 'آموزش'))}</b> <span class="ln-kind">${LN_SRC[a.source] || ''}</span></div>
      <div class="ln-prog"><div class="trn-bar sm"><i style="width:${a.pct}%"></i></div><span class="fin-dim">${fmtNum(a.dn)}/${fmtNum(a.items.length)} ماژول${a.status==='done' ? ' · پایان یافت' : ''}</span></div></div>${rows}</div>`; }).join('');
  return `${rec}${recalls}${lnHeroCard(M)}${cards}`;
}
async function lnOpen(id){ state.lnNav = { moduleId:id }; state.lnExam = null; if(!LN.mod[id]){ try{ LN.mod[id] = await api('ln_module&id=' + id); }catch(e){ alert(e.message); state.lnNav = null; } } render(); window.scrollTo(0, 0); }
const lnBack = () => { state.lnNav = null; state.lnExam = null; render(); };

/* ---------- نمای یک ماژول: ایستگاه‌ها ---------- */
function lnStepper(it, view){ return `<div class="ln-steps">${it.stations.map((s, i)=>`<button type="button" class="ln-step ${s.done ? 'ok' : ''} ${view===s.s ? 'on' : ''}" ${s.done || it.cur===s.s ? `onclick="state.lnNav.view='${s.s}';render()"` : 'disabled'}><i>${s.done ? '✓' : faDigits(i+1)}</i>${LN_ST[s.s]}</button>`).join('')}</div>`; }
function lnModuleHtml(it){
  const nv = state.lnNav, view = nv.view || it.cur || 'done', D = LN.mod[it.mod.id];
  const head = `<div class="trn-crumb"><a class="db-link" onclick="lnBack()">آموزش من</a> <span class="fin-dim">›</span> ${lnEsc(it.mod.title)}</div>${lnStepper(it, view)}`;
  if(!D) return head + lnWait;
  const p = it.p || {}, wrap = b => `${head}<div class="ln-card ln-body">${b}</div>`;
  if(it.done && (!nv.view || nv.view==='done')) return wrap(lnDoneHtml(it));
  switch(view){
    case 'learn': {
      const ls = D.lessons.map(l=>`<div class="ln-lesson"><h3>${lnEsc(l.title)}</h3>${lnBodyHtml(l.body)}${(l.links||[]).length ? `<div class="ln-links">${l.links.map(k=>`<a href="${lnEsc(k.url)}" target="_blank" rel="noopener">${lnEsc(k.title || k.url)}</a>`).join('')}</div>` : ''}</div>`).join('');
      return wrap(`<div class="fin-dim" style="margin-bottom:8px">حدود ${faDigits(it.mod.minutes)} دقیقه · ${lnEsc(it.mod.summary || '')}</div>${ls}${p.learn ? '' : `<div class="ln-act"><button class="btn" onclick="lnLearnDone(${it.mod.id})">یاد گرفتم؛ برو به ایستگاه بعد</button></div>`}`);
    }
    case 'practice': {
      const st = p.practiceStatus, ok = st==='approved';
      return wrap(`<h3>${lnEsc(D.practiceTitle || 'تمرین')}</h3>${lnBodyHtml(D.practiceText)}<div class="fin-dim" style="margin:6px 0 12px">مهلت پیشنهادی: ${faDigits(D.practiceDays)} روز. بعد از انجام، آنچه کردید و نتیجه‌اش را بنویسید.</div>
        ${st==='pending' ? `<div class="ln-note">تمرین ثبت شد و منتظر تأیید مربی (سرپرست) است.</div><div class="field"><label>آنچه ثبت کردید</label><div class="tf-static">${lnEsc(p.practiceText)}</div></div>` : ok ? `<div class="ln-note ok">تأیید شد${p.practiceNote ? ': ' + lnEsc(p.practiceNote) : ''}</div><div class="field"><label>آنچه ثبت کردید</label><div class="tf-static">${lnEsc(p.practiceText)}</div></div>` :
        `${st==='rejected' ? `<div class="ln-note bad">نیاز به اصلاح: ${lnEsc(p.practiceNote)}</div>` : ''}<div class="field"><label>گزارش انجام تمرین</label><textarea id="ln-prac" rows="5" oninput="lnDraft('prac${it.mod.id}',this.value)">${lnEsc(lnDv('prac' + it.mod.id) || p.practiceText || '')}</textarea></div><div class="ln-act"><button class="btn" onclick="lnPracticeSubmit(${it.mod.id})">ثبت تمرین</button></div>`}`);
    }
    case 'reflect': {
      const done = !!p.reflectAt, ans = p.reflect || [];
      return wrap(`<h3>بازتاب شخصی</h3><div class="fin-dim" style="margin-bottom:10px">کوتاه و صادقانه بنویسید؛ درست و غلط ندارد. فقط شما و مربی‌تان می‌بینید.</div>${LN_REFLECT_Q.map((q, i)=>`<div class="field"><label>${q}</label>${done ? `<div class="tf-static">${lnEsc(ans[i])}</div>` : `<textarea id="ln-rf${i}" rows="2" oninput="lnDraft('rf${it.mod.id}_${i}',this.value)">${lnEsc(lnDv('rf' + it.mod.id + '_' + i))}</textarea>`}</div>`).join('')}${done ? '' : `<div class="ln-act"><button class="btn" onclick="lnReflectSave(${it.mod.id})">ثبت بازتاب</button></div>`}`);
    }
    case 'exam': return wrap(lnExamHtml(false, it));
    case 'practical': {
      const st = p.pracStatus; const ck = (D.checklist||[]).map(c=>`<li>${lnEsc(c)}</li>`).join('');
      return wrap(`<h3>سنجش عملی</h3><div class="fin-dim" style="margin-bottom:8px">مربی‌تان در کار واقعی شما را با این معیارها می‌بیند. لازم نیست چیزی ثبت کنید؛ فقط کار را با همین معیارها انجام دهید.</div><ul class="trn-ul">${ck}</ul>
        ${st==='approved' ? `<div class="ln-note ok">تأیید شد · سطح: ${lnLevel(p.pracLevel)}${p.pracNote ? ' — ' + lnEsc(p.pracNote) : ''}</div>` : st==='rejected' ? `<div class="ln-note bad">هنوز آماده نیستید: ${lnEsc(p.pracNote)} — بعد از تمرین بیشتر، مربی دوباره می‌سنجد.</div>` : '<div class="ln-note">منتظر مشاهدهٔ مربی (سرپرست).</div>'}`);
    }
    case 'coach': {
      const self = p.coachSelf || {}, sup = p.coachSup || {};
      const rows = o => LN_GROW_Q.map(([k, l])=>o[k] ? `<div class="field"><label>${l}</label><div class="tf-static">${lnEsc(o[k])}</div></div>` : '').join('');
      return wrap(`<h3>بازخورد (کوچینگ)</h3>${p.coachSupAt ? `<div class="ln-note ok">بازخورد مربی</div>${rows(sup)}` : (p.coachSelf && p.coachSelf.g) ? `<div class="ln-note">بازخورد خودتان ثبت شد${LN.my.hasSupervisor ? '؛ منتظر بازخورد مربی' : ''}.</div>${rows(self)}` :
        `<div class="fin-dim" style="margin-bottom:10px">با چهار سؤال کوتاه، یک برنامهٔ اقدام بنویسید.${LN.my.hasSupervisor ? ' مربی‌تان هم بازخورد خودش را می‌نویسد.' : ''}</div>${LN_GROW_Q.map(([k, l])=>`<div class="field"><label>${l}</label><textarea id="ln-gs-${k}" rows="2" oninput="lnDraft('gs${it.mod.id}${k}',this.value)">${lnEsc(lnDv('gs' + it.mod.id + k))}</textarea></div>`).join('')}<div class="ln-act"><button class="btn" onclick="lnCoachSelf(${it.mod.id})">ثبت بازخورد من</button></div>`}`);
    }
  }
  return wrap('');
}
const lnLevel = n => ['', 'تازه‌کار', 'مبتدی پیشرفته', 'شایسته', 'ماهر', 'خبره'][+n] || '—';
function lnDoneHtml(it){
  const p = it.p, sup = p.coachSup || {};
  return `<div class="trn-h1">این ماژول را تمام کردید ✓</div><div class="ln-kv"><div><span>نمرهٔ آزمون</span><b>${p.examBest!=null ? faDigits(p.examBest) + '٪' : '—'}</b></div><div><span>سطح مهارت</span><b>${p.pracLevel ? lnLevel(p.pracLevel) : '—'}</b></div><div><span>تاریخ</span><b>${p.doneAt ? faDigits(isoToFaDateTime(p.doneAt).date) : ''}</b></div></div>
   ${sup.g ? `<div class="ln-note">بازخورد مربی — هدف: ${lnEsc(sup.g)}${sup.w ? '<br>اقدام: ' + lnEsc(sup.w) : ''}</div>` : ''}<div class="fin-dim" style="margin-top:10px">برای مرور هر ایستگاه، روی نام آن بالای صفحه بزنید. مرورهای ۳ و ۳۰ روزه خودکار به شما اعلام می‌شود.</div><div class="ln-act"><button class="btn secondary" onclick="lnBack()">بازگشت</button></div>`;
}
async function lnLearnDone(id){ if(await lnPost('ln_learn_done', { moduleId:id })){ state.lnNav = { moduleId:id }; lnReload('my'); } }
async function lnPracticeSubmit(id){ const t = (document.getElementById('ln-prac')||{}).value || ''; const r = await lnPost('ln_practice_submit', { moduleId:id, text:t }, 'تمرین ثبت شد'); if(r){ lnDraft('prac' + id, ''); state.lnNav = { moduleId:id }; lnReload('my'); } }
async function lnReflectSave(id){ const a = [0,1,2,3].map(i=>(document.getElementById('ln-rf' + i)||{}).value || ''); const r = await lnPost('ln_reflect_save', { moduleId:id, answers:a }, 'بازتاب ثبت شد'); if(r){ state.lnNav = { moduleId:id }; lnReload('my'); } }
async function lnCoachSelf(id){ const b = { moduleId:id }; LN_GROW_Q.forEach(([k])=>{ b[k] = (document.getElementById('ln-gs-' + k)||{}).value || ''; }); if(!b.g.trim() || !b.w.trim()){ alert('حداقل «هدف» و «اقدام» را بنویسید.'); return; } const r = await lnPost('ln_coach_self', b, 'ثبت شد'); if(r){ state.lnNav = { moduleId:id }; lnReload('my'); } }

/* ---------- آزمون (سنجش کتبی) و مرور فاصله‌دار ---------- */
function lnExamHtml(recall, it){
  const X = state.lnExam;
  if(!X){ const p = it.p || {}; const left = it.mod.maxAttempts - (p.examAttempts||0);
    if(p.examPassed) return `<h3>سنجش کتبی</h3><div class="ln-note ok">گذراندید — بهترین نمره: ${faDigits(p.examBest)}٪</div>`;
    return `<h3>سنجش کتبی</h3><div class="fin-dim" style="margin:6px 0 12px">حد قبولی ${faDigits(it.mod.passPct)}٪ · ${faDigits(Math.max(0, left))} بار فرصت دارید${p.examBest!=null ? ` · بهترین نمره تا اینجا ${faDigits(p.examBest)}٪` : ''}</div>${left>0 ? `<button class="btn" onclick="lnExamStart(${it.mod.id})">شروع آزمون</button>` : '<div class="ln-note bad">فرصت‌ها تمام شد؛ مربی یا مسئول آموزش باید آزمون را دوباره برایتان باز کند.</div>'}`; }
  if(X.result){ const r = X.result;
    return `${recall ? '<div class="ln-card ln-body">' : ''}<h3>${recall ? 'نتیجهٔ مرور' : 'نتیجهٔ آزمون'}: ${faDigits(r.score)}٪ ${recall ? '' : r.passed ? '— قبول شدید ✓' : '— قبول نشدید'}</h3>${r.wrong.map(w=>`<div class="ln-wrong"><b>${lnEsc(w.q)}</b><div>پاسخ درست: ${lnEsc(w.right)}</div>${w.why ? `<div class="fin-dim">${lnEsc(w.why)}</div>` : ''}</div>`).join('') || '<div class="ln-note ok">همه درست بود!</div>'}<div class="ln-act"><button class="btn" onclick="state.lnExam=null;lnReload('my')">ادامه</button></div>${recall ? '</div>' : ''}`; }
  const qs = X.questions.map((q, i)=>`<div class="ln-q"><b>${faDigits(i+1)}. ${lnEsc(q.q)}</b>${q.opts.map((o, j)=>`<label class="ln-opt"><input type="radio" name="lq${i}" ${X.ans[q.id]===j ? 'checked' : ''} onclick="state.lnExam.ans['${q.id}']=${j}"/> ${lnEsc(o)}</label>`).join('')}</div>`).join('');
  return `${recall ? '<div class="ln-card ln-body">' : ''}<h3>${recall ? 'مرور کوتاه' : `آزمون — تلاش ${faDigits(X.attemptNo)} از ${faDigits(X.maxAttempts)}`}</h3>${qs}<div class="ln-act"><button class="btn" onclick="lnExamSubmit()">ثبت پاسخ‌ها</button></div>${recall ? '</div>' : ''}`;
}
async function lnExamStart(id){ try{ const r = await api('ln_exam_start', { method:'POST', body:{ moduleId:id } }); state.lnExam = Object.assign({ ans:{}, recall:false }, r); render(); }catch(e){ alert(e.message); } }
async function lnRecallStart(id, stage){ try{ const r = await api('ln_recall_start', { method:'POST', body:{ moduleId:id, stage } }); state.lnExam = Object.assign({ ans:{}, recall:true }, r); render(); window.scrollTo(0, 0); }catch(e){ alert(e.message); } }
async function lnExamSubmit(){ const X = state.lnExam; if(Object.keys(X.ans).length < X.questions.length){ alert('به همهٔ سؤال‌ها جواب بدهید.'); return; }
  try{ X.result = await api(X.recall ? 'ln_recall_submit' : 'ln_exam_submit', { method:'POST', body:{ moduleId:X.moduleId, stage:X.stage, answers:X.ans } }); render(); }catch(e){ alert(e.message); } }

/* ---------- کتابخانه (دلخواه؛ هر زمان فقط یکی) ---------- */
function lnLibraryHtml(){
  if(!LN.lib){ lnLoad('lib', 'ln_library'); return lnWait; }
  if(LN.lib.error) return `<div class="tf-note">${lnEsc(LN.lib.error)}</div>`;
  const L = LN.lib, busy = L.busy;
  const card = (t, d, meta, btn) => `<div class="ln-lib"><div><b>${lnEsc(t)}</b><div class="fin-dim">${lnEsc(d || '')}</div></div><div class="ln-libr"><span class="fin-dim">${meta}</span>${btn}</div></div>`;
  const b = (k, id) => busy ? '<button class="btn secondary small" disabled>در حال آموزش دیگر</button>' : `<button class="btn small" onclick="lnSelfStart('${k}', ${id})">شروع</button>`;
  return `<div class="ln-hero"><div><div class="trn-h1">کتابخانهٔ آموزش دلخواه</div><div class="fin-dim">هر زمان فقط یک آموزش دلخواه می‌توانید داشته باشید؛ تا تمام نشود، آموزش دیگری انتخاب نمی‌شود.</div></div></div>
   ${busy ? `<div class="ln-note">الان در حال: «${lnEsc(busy.title)}» — از «آموزش من» ادامه دهید.</div>` : ''}
   ${L.paths.length ? `<div class="ln-sec">مسیرهای رشد</div>${L.paths.map(p=>card(p.title, p.description, faDigits(p.n) + ' ماژول', b('path', p.id))).join('')}` : ''}
   ${L.modules.length ? `<div class="ln-sec">مهارت‌ها</div>${L.modules.map(m=>card(m.title, m.summary, faDigits(m.minutes) + ' دقیقه', b('module', m.id))).join('')}` : ''}
   ${!L.paths.length && !L.modules.length ? '<div class="tf-note">هنوز موردی در کتابخانه نیست.</div>' : ''}`;
}
async function lnSelfStart(kind, id){ if(await lnPost('ln_self_start', kind==='path' ? { pathId:id } : { moduleId:id }, 'شروع شد')){ LN.lib = null; LN.my = null; state.learnTab = 'my'; render(); } }

/* ---------- کارتابل مربی ---------- */
function lnTeamHtml(){
  if(!LN.team){ lnLoad('team', 'ln_team'); return lnWait; }
  if(LN.team.error) return `<div class="tf-note">${lnEsc(LN.team.error)}</div>`;
  const T = LN.team, row = (it, kind, label) => `<div class="trn-row" onclick="lnTeamOpen('${kind}', ${it.progId})"><div class="trn-rt"><b>${lnEsc(it.name)}</b><span class="ln-kind">${lnEsc(it.module)}</span></div><span class="trn-rgo">${label}</span></div>`;
  const sec = (t, a, k, l) => `<div class="ln-sec">${t} ${a.length ? `<span class="ln-badge">${faDigits(a.length)}</span>` : ''}</div>${a.length ? `<div class="trn-list">${a.map(x=>row(x, k, l)).join('')}</div>` : '<div class="fin-dim" style="padding:4px 2px 10px">موردی نیست.</div>'}`;
  const ppl = T.people.map(p=>`<span class="ln-person">${lnEsc(p.name)} <a class="db-link" onclick="lnGrowthForm(${p.userId})">ارزیابی رشد</a> · <a class="db-link" onclick="lnTranscript(${p.userId})">کارنامه</a></span>`).join('');
  return `${sec('تمرین‌های منتظر تأیید', T.practice, 'practice', 'بررسی')}${sec('سنجش عملی (مشاهدهٔ کار)', T.practical, 'practical', 'سنجش')}${sec('بازخورد کوچینگ', T.coach, 'coach', 'نوشتن بازخورد')}<div class="ln-sec">افراد من</div><div class="ln-people">${ppl || '<span class="fin-dim">کسی نیست.</span>'}</div>${lnFormsHtml()}`;
}
function lnTeamOpen(kind, progId){ const T = LN.team, it = T[kind].find(x=>+x.progId===+progId); state.lnForm = { kind:'rv_' + kind, item:it }; render(); }
const lnV = id => (document.getElementById(id)||{}).value || '';
function lnGrowForm(prefix, init){ return LN_GROW_Q.map(([k, l])=>`<div class="field"><label>${l}</label><textarea id="${prefix}${k}" rows="2">${lnEsc((init||{})[k] || '')}</textarea></div>`).join(''); }
function lnReviewFormHtml(F){
  const it = F.item; const close = 'closeLnForm';
  if(F.kind==='rv_practice') return stdFormHtml({ entity:'تمرین', isEdit:true, name:`${it.name} — ${it.module}`, width:560, onSave:`lnRvPractice(${it.progId}, true)`, saveLabel:'تأیید', onClose:close, body:`<div class="field"><label>تکلیف</label><div class="tf-static">${lnEsc(it.title || '')}</div></div><div class="field"><label>گزارش ${lnEsc(it.name)}</label><div class="tf-static" style="white-space:pre-wrap">${lnEsc(it.text)}</div></div><div class="field"><label>یادداشت (برای «نیاز به اصلاح» اجباری)</label><textarea id="ln-rv-note" rows="3"></textarea></div><div class="ln-act"><button class="btn secondary" onclick="lnRvPractice(${it.progId}, false)">نیاز به اصلاح</button></div>` });
  if(F.kind==='rv_practical') return stdFormHtml({ entity:'سنجش عملی', isEdit:true, name:`${it.name} — ${it.module}`, width:560, onSave:`lnRvPractical(${it.progId}, ${it.checklist.length}, true)`, saveLabel:'تأیید', onClose:close, body:`<div class="fin-dim" style="margin-bottom:8px">کار واقعی را مشاهده کنید و هر معیار را علامت بزنید.</div>${it.checklist.map((c, i)=>`<label class="ln-opt"><input type="checkbox" id="ln-pc${i}"/> ${lnEsc(c)}</label>`).join('')}<div class="field" style="margin-top:12px"><label>سطح مهارت</label><select id="ln-plv">${[1,2,3,4,5].map(n=>`<option value="${n}" ${n===3?'selected':''}>${n} — ${lnLevel(n)}</option>`).join('')}</select></div><div class="field"><label>یادداشت</label><textarea id="ln-pnote" rows="3"></textarea></div><div class="ln-act"><button class="btn secondary" onclick="lnRvPractical(${it.progId}, ${it.checklist.length}, false)">هنوز آماده نیست</button></div>` });
  return stdFormHtml({ entity:'بازخورد', isEdit:true, name:`${it.name} — ${it.module}`, width:600, onSave:`lnRvCoach(${it.progId})`, onClose:close, body:`${(it.reflect||[]).length ? `<div class="field"><label>بازتاب ${lnEsc(it.name)}</label><div class="tf-static" style="white-space:pre-wrap">${(it.reflect||[]).map(lnEsc).join('<br>')}</div></div>` : ''}${it.self && it.self.g ? `<div class="field"><label>بازخورد خودِ فرد</label><div class="tf-static">هدف: ${lnEsc(it.self.g)}<br>اقدام: ${lnEsc(it.self.w)}</div></div>` : ''}<div class="fin-dim" style="margin:6px 0 10px">بازخورد سازنده بنویسید: اول چیزهای خوب، بعد یک قدم بعدیِ مشخص.</div>${lnGrowForm('ln-cs-')}` });
}
function closeLnForm(){ state.lnForm = null; render(); }
async function lnRvPractice(id, approve){ const note = lnV('ln-rv-note'); if(!approve && !note.trim()){ alert('دلیل را بنویسید.'); return false; } if(await lnPost('ln_review_practice', { progId:id, approve, note }, 'ثبت شد')){ state.lnForm = null; lnReload('team'); return true; } return false; }
async function lnRvPractical(id, n, approve){ const checks = []; for(let i=0;i<n;i++) checks.push((document.getElementById('ln-pc' + i)||{}).checked ? 1 : 0); const r = await lnPost('ln_review_practical', { progId:id, checks, level:+lnV('ln-plv'), note:lnV('ln-pnote'), approve }, 'ثبت شد'); if(r){ state.lnForm = null; lnReload('team'); return true; } return false; }
async function lnRvCoach(id){ const b = { progId:id }; LN_GROW_Q.forEach(([k])=>{ b[k] = lnV('ln-cs-' + k); }); if(!b.g.trim() || !b.w.trim()){ alert('حداقل «هدف» و «اقدام» را بنویسید.'); return false; } if(await lnPost('ln_coach_sup', b, 'ثبت شد')){ state.lnForm = null; lnReload('team'); return true; } return false; }

/* ---------- پروفایل رشد ---------- */
const LN_GSRC = { self:'خود', supervisor:'سرپرست', manager:'مدیر' };
async function lnGrowthLoad(uid){ state.lnGrowthUser = uid; LN.growth = null; try{ LN.growth = await api('ln_growth_list&userId=' + uid); }catch(e){ LN.growth = { error:e.message }; } render(); }
function lnGrowthHtml(){
  const me = state.authUser ? +state.authUser.id : 0, uid = state.lnGrowthUser || me;
  if(!LN.growth){ if(!LN.busy.growth){ LN.busy.growth = true; lnGrowthLoad(uid).finally(()=>{ LN.busy.growth = false; }); } return lnWait; }
  if(LN.growth.error) return `<div class="tf-note">${lnEsc(LN.growth.error)}</div>`;
  const G = LN.growth, latest = {}; G.rows.forEach(r=>{ if(!latest[r.source]) latest[r.source] = r; });
  const srcs = ['self', 'supervisor', 'manager'];
  const trs = Object.entries(G.axes).map(([k, l])=>`<tr><td>${l}</td>${srcs.map(s=>{ const v = latest[s] && latest[s].scores[k]; return `<td class="num" title="${lnEsc(v ? v.n : '')}">${v ? `<b>${faDigits(v.s)}</b>${v.n ? ' <span class="fin-dim">…</span>' : ''}` : '—'}</td>`; }).join('')}</tr>`).join('');
  const notes = srcs.filter(s=>latest[s] && latest[s].note).map(s=>`<div class="ln-note"><b>${LN_GSRC[s]}:</b> ${lnEsc(latest[s].note)}</div>`).join('');
  const sel = lnIsCoach() && LN.team && LN.team.people ? `<select onchange="lnGrowthLoad(+this.value)"><option value="${me}">خودم</option>${LN.team.people.map(p=>`<option value="${p.userId}" ${+p.userId===+uid ? 'selected' : ''}>${lnEsc(p.name)}</option>`).join('')}</select>` : '';
  if(lnIsCoach() && !LN.team && !LN.busy.team) lnLoad('team', 'ln_team');
  return `<div class="ln-hero"><div><div class="trn-h1">پروفایل رشد</div><div class="fin-dim">هشت محور، مقیاس ۱ تا ۵؛ هر نفر از دید خودش، سرپرستش و مدیر. با گذر زمان تغییرش را ببینید.</div></div><div style="display:flex;gap:8px;align-items:center">${sel}<button class="btn" onclick="lnGrowthForm(${uid})">ارزیابی جدید</button></div></div>
   <div class="ln-card"><table class="ln-tbl"><thead><tr><th>محور</th>${srcs.map(s=>`<th>${LN_GSRC[s]}</th>`).join('')}</tr></thead><tbody>${trs}</tbody></table></div>${notes}
   ${G.rows.length ? `<div class="ln-sec">تاریخچه</div><div class="trn-list">${G.rows.map(r=>`<div class="trn-row" style="cursor:default"><div class="trn-rt"><b>${LN_GSRC[r.source]}</b><span class="ln-kind">${lnEsc(r.rater || '')}</span></div><span class="fin-dim">${faDigits(isoToFaDateTime(r.at).date)}</span></div>`).join('')}</div>` : '<div class="tf-note">هنوز ارزیابی‌ای ثبت نشده است.</div>'}${lnFormsHtml()}`;
}
function lnGrowthForm(uid){ state.lnForm = { kind:'growth', userId:uid }; render(); }
function lnGrowthFormHtml(F){
  const G = LN.growth && !LN.growth.error ? LN.growth : { axes:LN.my ? LN.my.axes : {}, rows:[] }, axes = Object.keys(G.axes).length ? G.axes : (LN.my ? LN.my.axes : {});
  return stdFormHtml({ entity:'ارزیابی رشد', isEdit:false, name:'', width:620, onSave:'lnGrowthSave()', onClose:'closeLnForm', body:`<div class="fin-dim" style="margin-bottom:10px">هر محور را با یک عدد (۱ کم تا ۵ زیاد) و یک جملهٔ توضیح پر کنید.</div>${Object.entries(axes).map(([k, l])=>`<div class="field"><label>${l}</label><div style="display:flex;gap:8px"><select id="ln-gs-s-${k}" style="width:90px">${[1,2,3,4,5].map(n=>`<option ${n===3?'selected':''}>${n}</option>`).join('')}</select><input id="ln-gs-n-${k}" placeholder="توضیح کوتاه" style="flex:1"/></div></div>`).join('')}<div class="field"><label>جمع‌بندی</label><textarea id="ln-gs-note" rows="2"></textarea></div>` });
}
async function lnGrowthSave(){ const F = state.lnForm, scores = {}; Object.keys((LN.my||{}).axes || (LN.growth||{}).axes || {}).forEach(k=>{ scores[k] = { s:+lnV('ln-gs-s-' + k) || 3, n:lnV('ln-gs-n-' + k) }; });
  if(await lnPost('ln_growth_save', { userId:F.userId, scores, note:lnV('ln-gs-note') }, 'ثبت شد')){ state.lnForm = null; LN.my = null; await lnGrowthLoad(F.userId); return true; } return false; }
async function lnTranscript(uid){ try{ const r = await api('ln_transcript&userId=' + uid); state.lnForm = { kind:'transcript', rows:r, userId:uid }; render(); }catch(e){ alert(e.message); } }
function lnTranscriptHtml(F){
  return stdFormHtml({ entity:'کارنامهٔ آموزش', isEdit:true, name:'', width:620, readOnly:true, onClose:'closeLnForm', body:F.rows.length ? `<table class="ln-tbl"><thead><tr><th>ماژول</th><th>نوع</th><th>نمره</th><th>سطح</th><th>وضعیت</th></tr></thead><tbody>${F.rows.map(r=>`<tr><td>${lnEsc(r.title)}</td><td>${LN_KIND[r.kind] || ''}</td><td class="num">${r.exam_best!=null ? faDigits(r.exam_best) + '٪' : '—'}</td><td>${r.prac_level ? lnLevel(r.prac_level) : '—'}</td><td>${r.done_at ? 'تمام شد' : 'در حال انجام'}</td></tr>`).join('')}</tbody></table>` : '<div class="tf-note">هنوز ماژولی شروع نشده.</div>' });
}
function lnFormsHtml(){ const F = state.lnForm; if(!F) return ''; return F.kind==='growth' ? lnGrowthFormHtml(F) : F.kind==='transcript' ? lnTranscriptHtml(F) : F.kind==='module' ? lnModuleFormHtml(F) : F.kind==='path' ? lnPathFormHtml(F) : F.kind==='assign' ? lnAssignFormHtml(F) : lnReviewFormHtml(F); }

/* ---------- مدیریت: مسیرها، ماژول‌ها، تخصیص ---------- */
function lnManageHtml(){
  if(!LN.admin){ lnLoad('admin', 'ln_admin'); return lnWait; }
  if(LN.admin.error) return `<div class="tf-note">${lnEsc(LN.admin.error)}</div>`;
  const A = LN.admin, v = state.lnManage || 'paths', canC = perm('trainingCourse.create');
  const seg = `<div class="inv-mode dt-right">${[['paths', 'مسیرها'], ['modules', 'ماژول‌ها'], ['assigns', 'تخصیص‌ها']].map(([k, l])=>`<button type="button" class="${v===k?'on':''}" onclick="state.lnManage='${k}';render()">${l}</button>`).join('')}</div>`;
  const add = !canC ? '' : v==='paths' ? `<button class="btn" onclick="lnOpenForm('path',0)">+ مسیر</button>` : v==='modules' ? `<button class="btn" onclick="lnOpenForm('module',0)">+ ماژول</button>` : `<button class="btn" onclick="lnOpenForm('assign',0)">+ تخصیص</button>`;
  const posName = id => ((typeof HR!=='undefined' && HR.positions||[]).find(p=>+p.id===+id)||{}).title || '';
  let body = '';
  if(v==='paths'){
    const cols = [{ id:'t', label:'مسیر', align:'right', strong:true, filter:true, text:r=>r.title, cell:r=>lnEsc(r.title) }, { id:'k', label:'نوع', text:r=>r.kind==='growth' ? 'دلخواه' : 'نقش', cell:r=>r.kind==='growth' ? 'دلخواه (رشد فردی)' : 'نقش (خودکار)' },
      { id:'p', label:'سمت‌ها', align:'right', text:r=>String(r.position_ids||'').split(',').filter(Boolean).map(posName).join('، '), cell:r=>lnEsc(String(r.position_ids||'').split(',').filter(Boolean).map(posName).join('، ') || '—') },
      { id:'n', label:'ماژول', text:r=>A.pathModules.filter(x=>+x.path_id===+r.id).length, cell:r=>faDigits(A.pathModules.filter(x=>+x.path_id===+r.id).length) }, { id:'a', label:'فعال', text:r=>+r.active ? 'بله' : 'خیر', cell:r=>+r.active ? 'بله' : 'خیر' }];
    body = dentikTable('lnPaths', { cols, list:A.paths, emptyText:'هنوز مسیری ساخته نشده', rowClick:r=>`lnOpenForm('path', ${r.id})` });
  } else if(v==='modules'){
    const cols = [{ id:'t', label:'ماژول', align:'right', strong:true, filter:true, text:r=>r.title, cell:r=>lnEsc(r.title) }, { id:'k', label:'نوع', filter:'select', options:[['all', 'همه'], ...Object.entries(LN_KIND)], match:(r, x)=>r.kind===x, text:r=>LN_KIND[r.kind] || '', cell:r=>LN_KIND[r.kind] || '' },
      { id:'l', label:'درس', text:r=>JSON.parse(r.lessons||'[]').length, cell:r=>faDigits(JSON.parse(r.lessons||'[]').length) }, { id:'q', label:'سؤال', text:r=>JSON.parse(r.questions||'[]').length, cell:r=>faDigits(JSON.parse(r.questions||'[]').length) },
      { id:'m', label:'دقیقه', text:r=>r.minutes, cell:r=>faDigits(r.minutes) }, { id:'a', label:'فعال', text:r=>+r.active ? 'بله' : 'خیر', cell:r=>+r.active ? 'بله' : 'خیر' }];
    body = dentikTable('lnMods', { cols, list:A.modules, emptyText:'هنوز ماژولی ساخته نشده', rowClick:r=>`lnOpenForm('module', ${r.id})` });
  } else {
    const cols = [{ id:'u', label:'نفر', align:'right', strong:true, filter:true, text:r=>A.users[r.user_id]||'', cell:r=>lnEsc(A.users[r.user_id] || '#' + r.user_id) }, { id:'t', label:'آموزش', align:'right', filter:true, text:r=>r.title||'', cell:r=>lnEsc(r.title || '') },
      { id:'s', label:'منبع', text:r=>LN_SRC[r.source]||'', cell:r=>LN_SRC[r.source]||'' }, { id:'d', label:'شروع', text:r=>r.started_at||'', cell:r=>faDigits(isoToFaDateTime(r.started_at).date) },
      { id:'x', label:'', cell:r=>`<button class="btn secondary small" onclick="event.stopPropagation();lnDropAssign(${r.id})">لغو</button>` }];
    body = dentikTable('lnAssigns', { cols, list:A.assigns, emptyText:'تخصیص فعالی نیست' });
  }
  return pageShell({ title:'آموزش', tools:add, body:`<div style="margin:0 0 12px">${seg}</div>` + body + lnFormsHtml() });
}
function lnOpenForm(kind, id){ const A = LN.admin;
  if(kind==='path'){ const p = id ? A.paths.find(x=>+x.id===+id) : null; state.lnForm = { kind, id, kindSel:p ? p.kind : 'role', moduleIds:p ? A.pathModules.filter(x=>+x.path_id===+id).sort((a, b)=>a.sort_order-b.sort_order).map(x=>+x.module_id) : [], posSel:p ? String(p.position_ids||'').split(',').filter(Boolean).map(Number) : [] }; }
  else if(kind==='module'){ state.lnForm = { kind, id }; } else state.lnForm = { kind, id };
  render(); }
function lnModuleFormHtml(F){
  const A = LN.admin, m = F.id ? A.modules.find(x=>+x.id===+F.id) : null, J = (s, d) => { try{ return JSON.parse(s||'') ; }catch(e){ return d; } };
  const qs = m ? J(m.questions, []) : [], chk = m ? J(m.checklist, []) : [], on = (k, d) => m ? +m[k]===1 : d;
  return stdFormHtml({ entity:'ماژول آموزشی', isEdit:!!m, name:m ? m.title : '', width:760, onSave:'lnSaveModule()', onClose:'closeLnForm', onDelete:m ? `lnDelModule(${m.id})` : null, body:`
    <div class="field"><label>عنوان</label><input id="lm-title" value="${lnEsc(m ? m.title : '')}"/></div>
    <div class="sf-row"><div class="field"><label>نوع</label><select id="lm-kind">${Object.entries(LN_KIND).map(([k, l])=>`<option value="${k}" ${(m ? m.kind : 'skill')===k ? 'selected' : ''}>${l}</option>`).join('')}</select></div><div class="field"><label>زمان تقریبی (دقیقه)</label><input id="lm-min" type="text" inputmode="numeric" value="${m ? m.minutes : 30}"/></div></div>
    <div class="field"><label>خلاصه (یک جمله: بعد از این ماژول چه می‌توانم؟)</label><input id="lm-sum" value="${lnEsc(m ? m.summary : '')}"/></div>
    <div class="field"><label>درس‌ها — هر درس با «# عنوان» شروع می‌شود؛ «## » تیتر، «- » فهرست، «> » نکته، «@ عنوان | آدرس» لینک</label><textarea class="ln-ta" id="lm-les" rows="12">${lnEsc(m ? lnLessonsText(J(m.lessons, [])) : '')}</textarea></div>
    <div class="sf-row"><div class="field"><label>عنوان تمرین</label><input id="lm-pt" value="${lnEsc(m ? m.practice_title : '')}"/></div><div class="field"><label>مهلت تمرین (روز)</label><input id="lm-pd" type="text" inputmode="numeric" value="${m ? m.practice_days : 3}"/></div></div>
    <div class="field"><label>شرح تمرین (خالی = ماژول تمرین ندارد)</label><textarea class="ln-ta s" id="lm-pp" rows="4">${lnEsc(m ? m.practice_text : '')}</textarea></div>
    <div class="field"><label>سؤال‌های آزمون — هر سؤال یک بلوک؛ «* » گزینهٔ درست، «- » گزینهٔ دیگر، «؟ » توضیح پاسخ</label><textarea class="ln-ta" id="lm-q" rows="10">${lnEsc(trnQText(qs))}</textarea></div>
    <div class="sf-row"><div class="field"><label>حد قبولی (٪)</label><input id="lm-pass" type="text" inputmode="numeric" value="${m ? m.pass_pct : 70}"/></div><div class="field"><label>دفعات مجاز</label><input id="lm-att" type="text" inputmode="numeric" value="${m ? m.max_attempts : 2}"/></div><div class="field"><label>تعداد سؤال هر آزمون</label><input id="lm-cnt" type="text" inputmode="numeric" value="${m ? m.exam_count : 5}"/></div></div>
    <label class="fin-check"><input type="checkbox" id="lm-prac" ${on('practical', false) ? 'checked' : ''}/> سنجش عملی (مربی در کار واقعی می‌سنجد)</label>
    <div class="field" style="margin-top:8px"><label>معیارهای سنجش عملی (هر خط یک معیار)</label><textarea class="ln-ta s" id="lm-chk" rows="4">${lnEsc(chk.join('\n'))}</textarea></div>
    <label class="fin-check"><input type="checkbox" id="lm-coach" ${on('coaching', true) ? 'checked' : ''}/> بازخورد کوچینگ در پایان ماژول</label>
    ${m ? `<label class="fin-check" style="display:block;margin-top:8px"><input type="checkbox" id="lm-act" ${+m.active ? 'checked' : ''}/> فعال</label>` : ''}` });
}
async function lnSaveModule(){ const F = state.lnForm, n = id => +lnV(id.replace('lm-', 'lm-')) || 0;
  const body = { id:F.id || undefined, title:lnV('lm-title'), kind:lnV('lm-kind'), summary:lnV('lm-sum'), minutes:+toLatinDigits(lnV('lm-min')) || 30, lessons:lnLessonsParse(lnV('lm-les')), practiceTitle:lnV('lm-pt'), practiceText:lnV('lm-pp'), practiceDays:+toLatinDigits(lnV('lm-pd')) || 3,
    questions:trnParseQ(lnV('lm-q')), passPct:+toLatinDigits(lnV('lm-pass')) || 70, maxAttempts:+toLatinDigits(lnV('lm-att')) || 2, examCount:+toLatinDigits(lnV('lm-cnt')) || 5, practical:!!(document.getElementById('lm-prac')||{}).checked,
    checklist:lnV('lm-chk').split('\n'), coaching:!!(document.getElementById('lm-coach')||{}).checked, active:F.id ? !!(document.getElementById('lm-act')||{}).checked : true };
  if(!body.title.trim()){ alert('عنوان ماژول را بنویسید.'); return false; }
  if(await lnPost('ln_module_save', body, 'ثبت شد')){ state.lnForm = null; LN.mod = {}; lnReload('admin', 'my'); return true; } return false; }
async function lnDelModule(id){ if(!await dkConfirm('این ماژول حذف شود؟ اگر کسی آن را شروع کرده باشد فقط غیرفعال می‌شود.')) return; if(await lnPost('ln_module_delete', { id }, 'انجام شد')){ state.lnForm = null; lnReload('admin'); } }
function lnPathFormHtml(F){
  const A = LN.admin, p = F.id ? A.paths.find(x=>+x.id===+F.id) : null, mods = new Map(A.modules.map(m=>[+m.id, m]));
  const positions = (typeof HR!=='undefined' && HR.positions) || [];
  return stdFormHtml({ entity:'مسیر آموزشی', isEdit:!!p, name:p ? p.title : '', width:640, onSave:'lnSavePath()', onClose:'closeLnForm', onDelete:p ? `lnDelPath(${p.id})` : null, body:`
    <div class="field"><label>عنوان</label><input id="lp-title" value="${lnEsc(p ? p.title : '')}"/></div>
    <div class="field"><label>نوع</label><div class="seg2"><button type="button" class="${F.kindSel==='role' ? 'on' : ''}" onclick="state.lnForm.kindSel='role';lnKeep();render()">مسیر نقش (خودکار برای سمت‌ها)</button><button type="button" class="${F.kindSel==='growth' ? 'on' : ''}" onclick="state.lnForm.kindSel='growth';lnKeep();render()">رشد فردی (دلخواه)</button></div></div>
    <div class="field"><label>توضیح</label><input id="lp-desc" value="${lnEsc(p ? p.description : '')}"/></div>
    ${F.kindSel==='role' ? `<div class="field"><label>سمت‌هایی که این مسیر را خودکار می‌گیرند</label><div class="ln-pos">${positions.map(x=>`<label class="fin-check"><input type="checkbox" name="lp-pos" value="${x.id}" ${F.posSel.includes(+x.id) ? 'checked' : ''}/> ${lnEsc(x.title)}</label>`).join('') || '<span class="fin-dim">سمتی تعریف نشده</span>'}</div></div>` : ''}
    <div class="field"><label>ماژول‌ها به ترتیب (هر ماژول بعد از تمام شدن قبلی باز می‌شود)</label><div class="ln-mlist">${F.moduleIds.map((id, i)=>`<div class="ln-mrow"><b>${faDigits(i+1)}</b><span>${lnEsc((mods.get(id)||{}).title || '؟')}</span><span class="fin-dim">${LN_KIND[(mods.get(id)||{}).kind] || ''}</span><button type="button" class="ln-ib" onclick="lnPathMove(${i}, -1)">↑</button><button type="button" class="ln-ib" onclick="lnPathMove(${i}, 1)">↓</button><button type="button" class="ln-ib" onclick="lnPathMove(${i}, 0)">✕</button></div>`).join('') || '<div class="fin-dim">ماژولی اضافه نشده</div>'}</div>
      <select onchange="lnPathAdd(this.value)"><option value="">+ افزودن ماژول…</option>${A.modules.filter(m=>+m.active && !F.moduleIds.includes(+m.id)).map(m=>`<option value="${m.id}">${lnEsc(m.title)} (${LN_KIND[m.kind]})</option>`).join('')}</select></div>
    ${p ? `<label class="fin-check"><input type="checkbox" id="lp-act" ${+p.active ? 'checked' : ''}/> فعال</label>` : ''}` });
}
function lnKeep(){ const F = state.lnForm; if(!F || F.kind!=='path') return; F.title = lnV('lp-title') || F.title; F.desc = lnV('lp-desc'); F.posSel = [...document.querySelectorAll('input[name=lp-pos]:checked')].map(x=>+x.value); }
function lnPathAdd(v){ if(!v) return; lnKeep(); state.lnForm.moduleIds.push(+v); render(); }
function lnPathMove(i, d){ lnKeep(); const a = state.lnForm.moduleIds; if(d===0) a.splice(i, 1); else { const j = i + d; if(j<0 || j>=a.length) return; [a[i], a[j]] = [a[j], a[i]]; } render(); }
async function lnSavePath(){ const F = state.lnForm; lnKeep(); const title = lnV('lp-title'); if(!title.trim()){ alert('عنوان مسیر را بنویسید.'); return false; }
  if(await lnPost('ln_path_save', { id:F.id || undefined, title, description:lnV('lp-desc'), kind:F.kindSel, positionIds:F.kindSel==='role' ? F.posSel : [], moduleIds:F.moduleIds, active:F.id ? !!(document.getElementById('lp-act')||{}).checked : true }, 'ثبت شد')){ state.lnForm = null; lnReload('admin', 'my'); return true; } return false; }
async function lnDelPath(id){ if(!await dkConfirm('این مسیر حذف شود؟ اگر به کسی تخصیص داده شده باشد فقط غیرفعال می‌شود.')) return; if(await lnPost('ln_path_delete', { id }, 'انجام شد')){ state.lnForm = null; lnReload('admin'); } }
function lnAssignFormHtml(F){
  const A = LN.admin, users = (typeof APP_USERS!=='undefined' ? APP_USERS : []).filter(u=>u.active);
  return stdFormHtml({ entity:'تخصیص آموزش', isEdit:false, name:'', width:560, onSave:'lnSaveAssign()', onClose:'closeLnForm', body:`
    <div class="field"><label>مسیر یا ماژول</label><select id="la-what"><option value="">انتخاب کنید…</option><optgroup label="مسیرها">${A.paths.filter(p=>+p.active).map(p=>`<option value="p${p.id}">${lnEsc(p.title)}</option>`).join('')}</optgroup><optgroup label="ماژول‌ها">${A.modules.filter(m=>+m.active).map(m=>`<option value="m${m.id}">${lnEsc(m.title)}</option>`).join('')}</optgroup></select></div>
    <div class="field"><label>برای چه کسانی؟</label><div class="ln-pos">${users.map(u=>`<label class="fin-check"><input type="checkbox" name="la-u" value="${u.id}"/> ${lnEsc(u.fullName)}</label>`).join('')}</div></div>` });
}
async function lnSaveAssign(){ const w = lnV('la-what'), userIds = [...document.querySelectorAll('input[name=la-u]:checked')].map(x=>+x.value); if(!w){ alert('مسیر یا ماژول را انتخاب کنید.'); return false; } if(!userIds.length){ alert('حداقل یک نفر را انتخاب کنید.'); return false; }
  const r = await lnPost('ln_assign', { userIds, pathId:w[0]==='p' ? +w.slice(1) : 0, moduleId:w[0]==='m' ? +w.slice(1) : 0 }); if(r){ showToast(faDigits(r.created) + ' تخصیص ثبت شد'); state.lnForm = null; lnReload('admin'); return true; } return false; }
async function lnDropAssign(id){ if(!await dkConfirm('این تخصیص لغو شود؟ پیشرفت ثبت‌شده می‌ماند.')) return; if(await lnPost('ln_assign_drop', { id }, 'لغو شد')) lnReload('admin'); }

/* ---------- گزارش ---------- */
function lnReportHtml(){
  if(!LN.rep){ lnLoad('rep', 'ln_report'); return lnWait; }
  if(LN.rep.error) return `<div class="tf-note">${lnEsc(LN.rep.error)}</div>`;
  const today = new Date().toISOString().slice(0, 10);
  const cols = [{ id:'n', label:'نفر', align:'right', strong:true, filter:true, text:r=>r.name, cell:r=>lnEsc(r.name) }, { id:'t', label:'آموزش', align:'right', filter:true, text:r=>r.title||'', cell:r=>lnEsc(r.title || '') },
    { id:'s', label:'منبع', text:r=>LN_SRC[r.source]||'', cell:r=>LN_SRC[r.source]||'' }, { id:'p', label:'پیشرفت', sort:r=>r.total ? r.done / r.total : 0, text:r=>r.done + '/' + r.total, cell:r=>`${faDigits(r.done)}/${faDigits(r.total)} ${r.status==='done' ? '<span class="st-pill st-g">پایان</span>' : ''}` },
    { id:'a', label:'میانگین آزمون', text:r=>r.avg ?? '', cell:r=>r.avg!=null ? faDigits(r.avg) + '٪' : '—' }, { id:'l', label:'آخرین پیشرفت', text:r=>r.last||'', cell:r=>r.last ? faDigits(isoToFaDateTime(r.last).date) : '—' },
    { id:'c', label:'', cell:r=>`<button class="btn secondary small" onclick="event.stopPropagation();lnTranscript(${r.userId})">کارنامه</button>` }];
  return pageShell({ title:'گزارش آموزش', body:dentikTable('lnReport', { cols, list:LN.rep, emptyText:'هنوز آموزشی تخصیص داده نشده', rowClick:r=>`lnTranscript(${r.userId})` }) + lnFormsHtml() });
}

/* ---------- ثبت در منو ---------- */
const lnShell = body => pageShell({ title:'آموزش', body:body + lnFormsHtml() });
DOMAINS.learn = { title:'آموزش', key:'learnTab', setter:'setLearnTab', pre:lnPre, tabs:[
  ['my', 'آموزش من', ()=>perm('training.view'), 'learn', ()=>lnShell(lnMyHtml())],
  ['library', 'کتابخانه', ()=>perm('training.view'), 'learn', ()=>lnShell(lnLibraryHtml())],
  ['team', 'کارتابل مربی', ()=>perm('training.view') && lnIsCoach(), 'learn', ()=>lnShell(lnTeamHtml())],
  ['growth', 'پروفایل رشد', ()=>perm('training.view'), 'learn', ()=>lnShell(lnGrowthHtml())],
  ['manage', 'مدیریت', ()=>perm('trainingCourse.view'), 'learn', ()=>lnManageHtml()],
  ['report', 'گزارش', ()=>perm('trainingReport.view'), 'learn', ()=>lnReportHtml()],
]};
HUB_TAB_KEY.learn = 'learnTab';
NAV_MAIN.splice(NAV_MAIN.findIndex(n=>n[0]==='hr') + 1, 0, ['learn', 'آموزش', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-4.5L21 9l-9 4.5L3 9z"/><path d="M7 11.2V15c0 1.3 2.2 2.8 5 2.8s5-1.5 5-2.8v-3.8"/><path d="M21 9v5"/></svg>', ()=>domainVisible('learn')]);
