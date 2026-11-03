/* ======================= اعلان‌ها (زنگوله) =======================
   از داده‌هایی که برنامه دارد ساخته می‌شود: تسک‌های باز من (و با تأخیرها)، کارتابل فرایندها، درخواست‌های مرخصی/مساعده‌ای که باید
   تأیید کنم، و چک‌هایی که تا ۳ روز دیگر سررسید دارند. «دیده‌شده»ها در همین مرورگر (برای هر کاربر) نگه داشته می‌شوند.
   هر ۳ دقیقه تسک‌ها تازه خوانده می‌شوند؛ اگر اجازهٔ اعلان مرورگر داده شده باشد و برنامه پشت پنجرهٔ دیگری باشد، اعلان سیستمی هم می‌آید. */
const NOTIF = { memo:null, memoAt:0, known:null, timer:null };
const notifSeenKey = () => 'dentik.notif.' + bizUid();
function notifSeen(){ try{ return new Set(JSON.parse(localStorage.getItem(notifSeenKey()) || '[]')); }catch(e){ return new Set(); } }
function notifSaveSeen(set){ try{ localStorage.setItem(notifSeenKey(), JSON.stringify([...set].slice(-600))); }catch(e){} }
const notifEsc = s => String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function notifItems(){
  if(NOTIF.memo && Date.now() - NOTIF.memoAt < 2000) return NOTIF.memo;
  const out = [], me = state.authUser ? String(state.authUser.id) : '';
  if(!me) return [];
  try{
    {
      const ok = typeof taskVisibleOrigin==='function' ? taskVisibleOrigin : ()=>true;
      MEETING_ACTIONS.filter(a=>a.ownerId===me && a.status!=='done' && ok(a)).forEach(a=>{
        const late = typeof isActionOverdue==='function' && isActionOverdue(a);
        out.push({ key:(late ? 'late:' : 'task:') + a.id, kind:late ? 'تأخیر' : 'تسک', urgent:late, text:a.title || a.description || 'تسک', sub:a.department || '', go:`openActionDetail(${JSON.stringify(a.id)})` });
      });
    }
    if(ACTIVITY_LOGS && ACTIVITY_LOGS.length && typeof myKartableRuns==='function')
      myKartableRuns().forEach(r=>out.push({ key:'run:' + r.log.id + ':' + r.step, kind:'کارتابل', text:r.title, sub:r.step ? 'مرحله: ' + r.step : '', go:`openActivityRunLog(${r.log.id})` }));
    if(typeof HR!=='undefined' && HR.loaded && HR.ready && typeof hrInbox==='function')
      hrInbox().forEach(x=>out.push({ key:'hr:' + x.type + ':' + x.r.id, kind:x.type==='advance' ? 'مساعده' : 'مرخصی', text:(x.emp && (x.emp.name || x.emp.fullName)) || 'درخواست', sub:typeof hrReqDesc==='function' ? hrReqDesc(x) : '', go:`nav('hr')` }));
    if(typeof FIN!=='undefined' && FIN.loaded && canFin() && typeof finTxnsInScope==='function')
      finTxnsInScope().filter(t=>t.method==='cheque' && t.kind!=='transfer' && chqStatusOf(t)==='pending').forEach(t=>{ const n = finDueDays(t);
        if(n!==null && n<=3) out.push({ key:'chq:' + t.id + ':' + n, kind:'چک', urgent:n<=0, text:`چک ${t.kind==='receipt' ? 'دریافتی' : 'پرداختی'} ${fmtMoney(t.amount)} ${curWord()}`, sub:n<0 ? `${fmtNum(-n)} روز گذشته` : n===0 ? 'سررسید امروز' : `${fmtNum(n)} روز تا سررسید`, go:`nav('finance');setFinTab('cheques')` }); });
    /* تیکت‌های من: پاسخ پشتیبانی، رد شدن یا انجام شدن */
    if(typeof MY_FEEDBACK!=='undefined'){
      if(!NOTIF.fbAt || Date.now() - NOTIF.fbAt > 120000){ NOTIF.fbAt = Date.now(); if(typeof loadMyFeedback==='function') loadMyFeedback().then(()=>{ NOTIF.memo = null; if(typeof renderSoon==='function') renderSoon(); }); }
      MY_FEEDBACK.filter(f=>f.status==='waiting_user' || f.status==='done' || f.status==='cancelled').forEach(f=>out.push({ key:'tk:' + f.id + ':' + f.status + ':' + f.nMsgs, kind:'تیکت', urgent:f.status==='waiting_user', text:f.title || (f.text||'').slice(0, 50) || 'تیکت', sub:f.status==='waiting_user' ? 'پشتیبانی پاسخ داد؛ منتظر پاسخ شماست' : f.status==='done' ? 'انجام شد' : 'رد شد', go:`openFeedbackModal();openFbThread(${f.id})` }));
    }
    if(typeof protoUnreadAll==='function') protoUnreadAll().forEach(({ p, form })=>out.push({ key:'proto:' + p.id + ':' + protoHash(p.body), kind:'پروتکل', text:`پروتکل «${p.title || 'فرم'}» آپدیت شد`, sub:'راهنمای فرم تغییر کرده؛ بخوانید و «مشاهده شد» را بزنید', go:`openFormGuide('${form}')` }));
  }catch(e){}
  out.sort((a, b)=>(b.urgent?1:0) - (a.urgent?1:0));
  NOTIF.memo = out; NOTIF.memoAt = Date.now();
  return out;
}
function notifUnseenCount(){ const seen = notifSeen(); return notifItems().filter(x=>!seen.has(x.key)).length; }
function notifBellHtml(cls){
  if(!state.authUser || PREVIEW_UID) return '';
  notifEnsureTimer();
  const n = notifUnseenCount();
  return `<button type="button" class="${cls} notif-btn" title="اعلان‌ها" onclick="event.stopPropagation();toggleNotifs()"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>${n ? `<span class="notif-badge">${n>99 ? '۹۹+' : fmtNum(n)}</span>` : ''}</button>`;
}
function toggleNotifs(){
  state.notifOpen = !state.notifOpen;
  state.notifSel = [];
  render();
}
function notifMark(read){
  const sel = new Set(state.notifSel||[]), seen = notifSeen();
  sel.forEach(k=> read ? seen.add(k) : seen.delete(k)); notifSaveSeen(seen); state.notifSel = []; render();
}
function notifToggle(i){ const it = (NOTIF.memo||[])[i]; if(!it) return; const s = new Set(state.notifSel||[]); s.has(it.key) ? s.delete(it.key) : s.add(it.key); state.notifSel = [...s]; render(); }
function notifToggleAll(){ const all = notifItems().slice(0,60).map(x=>x.key); state.notifSel = (state.notifSel||[]).length===all.length ? [] : all; render(); }
function notifGo(i){ const it = (NOTIF.memo||[])[i]; if(it){ const seen = notifSeen(); seen.add(it.key); notifSaveSeen(seen); } state.notifOpen = false; render(); if(it) try{ (new Function(it.go))(); }catch(e){} }
function notifPanelHtml(){
  if(!state.notifOpen) return '';
  const items = notifItems(), seenSet = notifSeen(), sel = new Set(state.notifSel || []);
  const canAsk = 'Notification' in window && Notification.permission==='default';
  return `<div class="notif-bg" onclick="state.notifOpen=false;render()"></div><div class="notif-panel" onclick="event.stopPropagation()">
    <div class="notif-head"><b>اعلان‌ها</b>${sel.size ? `<span style="display:inline-flex;gap:10px;font-size:12px"><button type="button" class="db-link" onclick="notifMark(true)">خوانده‌شده</button><button type="button" class="db-link" onclick="notifMark(false)">خوانده‌نشده</button></span>` : (items.length ? `<button type="button" class="db-link" onclick="notifToggleAll()">انتخاب همه</button>` : '')}${canAsk ? `<button type="button" class="db-link" onclick="notifAskPermission()">اعلان روی دسکتاپ/گوشی</button>` : ''}</div>
    <div class="notif-list">${items.length ? items.slice(0, 60).map((x, i)=>`<div class="notif-rw" style="display:flex;align-items:stretch"><input type="checkbox" ${sel.has(x.key)?'checked':''} onclick="event.stopPropagation();notifToggle(${i})" style="margin:0 10px;flex:none"/><button type="button" class="notif-row${seenSet.has(x.key) ? '' : ' new'}${x.urgent ? ' urgent' : ''}" style="flex:1" onclick="notifGo(${i})">
        <span class="notif-kind">${x.kind}</span><span class="notif-txt"><span>${notifEsc(x.text)}</span>${x.sub ? `<small>${notifEsc(x.sub)}</small>` : ''}</span></button></div>`).join('')
      : `<div class="dt-empty-box" style="padding:26px 0">${ICO.inbox||''}<span>اعلان تازه‌ای نیست</span></div>`}</div>
  </div>`;
}
function notifAskPermission(){ try{ Notification.requestPermission().then(()=>render()); }catch(e){} }
/* تازه‌سازی دوره‌ای و اعلان سیستمی برای موارد تازه */
function notifEnsureTimer(){
  if(NOTIF.timer) return;
  NOTIF.known = new Set(notifItems().map(x=>x.key));
  NOTIF.timer = setInterval(async()=>{
    if(!state.authUser){ clearInterval(NOTIF.timer); NOTIF.timer = null; return; }
    if(document.hidden && !('Notification' in window && Notification.permission==='granted')) return;
    try{ await loadMeetingActions(); }catch(e){}
    NOTIF.memo = null;
    const items = notifItems(), seen = notifSeen(), fresh = items.filter(x=>!NOTIF.known.has(x.key) && !seen.has(x.key));
    items.forEach(x=>NOTIF.known.add(x.key));
    if(fresh.length && document.hidden && 'Notification' in window && Notification.permission==='granted'){
      try{ const n = new Notification('دنتیک — ' + (fresh.length===1 ? fresh[0].kind : fmtNum(fresh.length) + ' اعلان تازه'), { body:fresh.slice(0, 3).map(x=>x.text).join('\n'), icon:'dentik.png', tag:'dentik-notif' }); n.onclick = ()=>{ window.focus(); state.notifOpen = true; render(); }; }catch(e){}
    }
    if(fresh.length && !document.hidden) render();
  }, 180000);
}

/* عدد قرمز تیکت‌های تازه کنار «تیکت» در منو: هر ۲ دقیقه از سرور پرسیده می‌شود و با تغییر وضعیت تیکت‌ها هم تازه می‌شود */
const TICKETS = { n:0, at:0, busy:false };
function ticketBadgeHtml(){
  if(!state.authUser || PREVIEW_UID || !perm('ticket.view')) return '';
  if(!TICKETS.busy && Date.now() - TICKETS.at > 120000){
    TICKETS.busy = true; TICKETS.at = Date.now();
    api('feedback_new_count').then(d=>{ const n = +d.n||0; TICKETS.busy = false; if(n!==TICKETS.n){ TICKETS.n = n; render(); } }).catch(()=>{ TICKETS.busy = false; });
  }
  return TICKETS.n ? `<span class="nav-badge">${TICKETS.n>99 ? '۹۹+' : fmtNum(TICKETS.n)}</span>` : '';
}
function ticketBadgeRefresh(){ TICKETS.at = 0; }
