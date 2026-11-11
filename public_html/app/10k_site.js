/* ======================= سایت (0027): چت آنلاین، فرم‌ها، گزارش سایت و نصب =======================
   سایت وردپرس با اسکریپت site.js (یا افزونهٔ dentik-connect) به site.php وصل است: پیام‌های چت اینجا جواب داده می‌شوند،
   فرم مشاوره و فرم اطلاعات تماس چت خودشان لید و فرصت می‌سازند (منشأ «سایت - فرم مشاوره» / «سایت - چت آنلاین»)،
   و بازدید صفحه‌ها روزانه جمع می‌شود. */
let SITE = { typing:{}, chats:[], chatsAt:0, forms:null, msgs:{}, cfg:null, report:null, reportKey:'', unread:0 };
const siteEsc = x => String(x===null||x===undefined ? '' : x).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function siteTime(t){ if(!t) return ''; const f = isoToFaDateTime(t); return f.time || ''; }
function siteWhen(t){ if(!t) return ''; const f = isoToFaDateTime(t), today = isoToFaDateTime(new Date(Date.now() - new Date().getTimezoneOffset()*60000).toISOString().slice(0, 19).replace('T', ' ')).date; return f.date===today ? f.time : f.date; }
const siteAnswers = f => { try{ const a = JSON.parse(f.data||'[]'); return Array.isArray(a) ? a : []; }catch(e){ return []; } };
const siteChatName = c => c.name || (c.mobile ? faDigits(c.mobile) : `بازدیدکنندهٔ ${faDigits(c.id)}`);

async function siteLoadChats(){ try{ SITE.chats = (await api('site_chats_list')||[]).map(c=>({ ...c, id:+c.id, unread:+c.unread_agent||0, n:+c.n||0, leadId:+c.lead_id||0, customerId:+c.customer_id||0 })); SITE.chatsAt = Date.now(); }catch(e){} }
/* صدای «دینگ» برای پیام تازهٔ بازدیدکننده (بدون فایل صوتی: WebAudio)؛ کارشناسی که پشت میزش نیست می‌شنود. با آیکون زنگ در بالای صفحهٔ چت‌ها خاموش/روشن می‌شود */
let SITE_DING_AT = 0, SITE_AUDIO = null;
const siteDingOn = () => { try{ return localStorage.getItem('dentik.siteDing')!=='off'; }catch(e){ return true; } };
function siteToggleDing(){ try{ localStorage.setItem('dentik.siteDing', siteDingOn() ? 'off' : 'on'); }catch(e){} if(siteDingOn()) siteDing(true); render(); }
function siteDing(force){
  if(!siteDingOn() && !force) return;
  const now = Date.now(); if(now - SITE_DING_AT < 2500 && !force) return; SITE_DING_AT = now;
  try{
    const AC = window.AudioContext || window.webkitAudioContext; if(!AC) return;
    SITE_AUDIO = SITE_AUDIO || new AC(); const ac = SITE_AUDIO; if(ac.state==='suspended') ac.resume();
    [[880, 0], [1318, .16]].forEach(([f, t])=>{ const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ac.destination);
      const t0 = ac.currentTime + t; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.28, t0 + .02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + .9); o.start(t0); o.stop(t0 + 1); });
  }catch(e){}
}
/* خروجی همهٔ چت‌ها (Excel): برگهٔ چت‌ها و برگهٔ پیام‌ها برای تحلیل */
async function siteExportChats(){
  try{
    const r = await api('site_chats_export'), by = {};
    (r.messages||[]).forEach(m=>{ (by[m.chat_id] = by[m.chat_id] || []).push(m); });
    const dt = x=>{ const t = isoToFaDateTime(x); return `${t.date} ${t.time||''}`.trim(); };
    const chats = (r.chats||[]).map(c=>[+c.id, dt(c.created_at), c.name||'', c.mobile||'', c.device==='mobile' ? 'موبایل' : c.device ? 'رایانه' : '', c.status==='closed' ? 'بسته' : 'باز', (by[c.id]||[]).length, (by[c.id]||[]).filter(m=>m.sender==='visitor').length, c.lead_id ? 'بله' : 'خیر', c.page||'', c.referrer||'']);
    const msgs = []; (r.chats||[]).forEach(c=>(by[c.id]||[]).forEach(m=>msgs.push([+c.id, c.name||'', c.mobile||'', dt(m.created_at), m.sender==='visitor' ? 'بازدیدکننده' : 'کارشناس', m.text||''])));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['شناسه', 'زمان شروع', 'نام', 'موبایل', 'دستگاه', 'وضعیت', 'تعداد پیام', 'پیام بازدیدکننده', 'فرصت ساخته شد', 'صفحه', 'ارجاع‌دهنده'], ...chats]), 'چت‌ها');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['شناسه چت', 'نام', 'موبایل', 'زمان', 'فرستنده', 'متن'], ...msgs]), 'پیام‌ها');
    wb.Workbook = { Views:[{ RTL:true }] };
    XLSX.writeFile(wb, 'dentik-site-chats.xlsx');
    showToast(`${fmtNum(chats.length)} چت و ${fmtNum(msgs.length)} پیام خروجی گرفته شد`);
  }catch(e){ alert(e.message||'خروجی گرفته نشد'); }
}
async function siteLoadMsgs(id){
  const cur = SITE.msgs[id] || [], after = cur.length ? cur[cur.length-1].id : 0;
  try{ const r = await api(`site_chat_get&id=${id}&after=${after}`); const add = (r.messages||[]).map(m=>({ ...m, id:+m.id }));
    let edChg = false; const wasTyping = !!SITE.typing[id]; SITE.typing[id] = !!r.typing; SITE.msgs[id] = cur.concat(add); (r.edits||[]).forEach(e=>{ const m = SITE.msgs[id].find(x=>x.id===+e.id); if(m && (m.text!==e.text || !m.edited_at)){ m.text = e.text; m.edited_at = e.edited_at; edChg = true; } }); if(after && add.some(m=>m.sender==='visitor' && m.kind!=='form')) siteDing(); const c = SITE.chats.find(x=>x.id===id); if(c) c.unread = 0; return add.length || (edChg ? 1 : 0) || (wasTyping !== !!r.typing ? 1 : 0); }catch(e){ return 0; }
}
/* نشان پیام‌های خوانده‌نشده روی منو + اعلان، هر ۸ ثانیه */
let SITE_TIMER = null;
function siteBadgeLoop(){
  if(SITE_TIMER || !state.authUser || !perm('siteChat.view')) return;
  const tick = async ()=>{
    if(!state.authUser){ clearInterval(SITE_TIMER); SITE_TIMER = null; return; }
    if(document.hidden) return;       /* تب پنهان است: نیازی به پرسش از سرور نیست */
    try{ const r = await api('site_unread'); const n = +r.n||0;
      if(n > SITE.unread && n){ showToast(`${fmtNum(n)} پیام تازه از چت بات`); siteDing(); }
      const changed = n!==SITE.unread; SITE.unread = n;
      if(pageIs('site')){ if(state.siteTab==='forms' && !state.siteFormView){ SITE.formsAt = 0; render(); }
        if((state.siteTab||'chats')==='chats'){ await siteLoadChats(); if(state.siteChat) await siteLoadMsgs(state.siteChat); if(!sitePatch()) render(); } }   /* روی فرم‌ساز و تب‌های دیگر صفحه دوباره ساخته نمی‌شود */
      else if(changed) render();
    }catch(e){}
  };
  SITE_TIMER = setInterval(tick, 8000); setTimeout(tick, 3000);
}
/* فهرست چت‌ها و حباب‌ها جدا ساخته می‌شوند تا هر ثانیه فقط همین دو جا به‌روز شود و کادر پاسخ (متن نیمه‌نوشته) دست نخورد */
function siteListHtml(list, sel){
  return list.map(c=>`<button type="button" class="sc-item ${sel && sel.id===c.id ? 'on' : ''}" onclick="siteOpenChat(${c.id})">
      <div class="sc-top"><b>${siteEsc(siteChatName(c))}</b><span class="num">${siteWhen(c.last_at)}</span></div>
      <div class="sc-sub"><span>${siteEsc(String(c.last_text||'').slice(0, 60))}</span>${c.unread ? `<i class="num">${fmtNum(c.unread)}</i>` : ''}</div></button>`).join('') || '<div class="tf-note" style="padding:14px">چتی نیست</div>';
}
function siteBubblesHtml(id){
  const ms = SITE.msgs[id] || [];
  /* نام‌ها داخل حباب نمی‌آیند؛ ساعت کوچک بیرون حباب، سمت داخلی (حباب چپ: ساعتش راست؛ حباب راست: ساعتش چپ) */
  /* رسید پیام‌های کارشناس: «unread_visitor» = تعداد پیام‌های کارشناس که بازدیدکننده هنوز ندیده؛ آخرین‌های همان تعداد ✓ (ارسال شد) و بقیه ✓✓ (خوانده شد) */
  const chat = SITE.chats.find(c=>c.id===id), unseen = chat ? Math.max(0, +chat.unread_visitor||0) : 0, agentIdx = []; ms.forEach((m, i)=>{ if(m.sender!=='visitor' && m.kind!=='form') agentIdx.push(i); });
  const unseenSet = new Set(agentIdx.slice(Math.max(0, agentIdx.length - unseen)));
  const tick = i => unseenSet.has(i) ? '<i class="sc-tk" role="img" aria-label="ارسال شد" title="ارسال شد">✓</i>' : '<i class="sc-tk seen" role="img" aria-label="خوانده شد" title="خوانده شد">✓✓</i>';
  const b = ms.map((m, i)=> m.kind==='form' ? `<div class="sc-sys">✓ اطلاعات تماس: ${siteEsc(m.text)}</div>`
    : m.sender==='visitor' ? `<div class="sc-r v"><span class="sc-tm num">${m.edited_at ? '<i class="sc-ed">edited</i> ' : ''}${siteTime(m.created_at)}</span><div class="sc-b v" data-latin>${chatLinkify(m.text)}</div></div>`
    : `<div class="sc-r a"><div class="sc-b a" data-latin>${chatLinkify(m.text)}</div><span class="sc-tm num">${m.edited_at ? '<i class="sc-ed">edited</i> ' : ''}${siteTime(m.created_at)} ${tick(i)}${m.kind==='text' && +m.user_id===+((state.authUser||{}).id||0) ? ` <button type="button" class="sc-edit" title="ویرایش پیام" aria-label="ویرایش پیام" onclick="siteEditMsg(${id},${m.id})"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M13.5 6.5l4 4"/></svg> ویرایش</button>` : ''}</span></div>`).join('');
  return (b || '<div class="sc-sys">پیامی نیست</div>') + (SITE.typing[id] ? '<div class="sc-b v sc-typing"><i></i><i></i><i></i></div>' : '');
}
/* به‌روزرسانی بی‌دست‌زدن به کادر پاسخ */
function sitePatch(){
  const filt = viewPref('siteChatFilter') || 'open', list = SITE.chats.filter(c=>filt==='all' || c.status===filt), sel = SITE.chats.find(c=>c.id===state.siteChat) || null;
  const l = document.querySelector('.sc-list'); if(l){ const h = siteListHtml(list, sel); if(l.innerHTML!==h) l.innerHTML = h; }
  const m = document.getElementById('sc-msgs'); if(!m || !sel) return false;
  const h = siteBubblesHtml(sel.id); if(m.__h===h) return true;
  const near = m.scrollHeight - m.scrollTop - m.clientHeight < 80; m.innerHTML = h; m.__h = h; if(near) m.scrollTop = m.scrollHeight;
  return true;
}
/* وقتی صفحهٔ چت‌ها باز است: پیام‌ها و «در حال تایپ» چت انتخاب‌شده هر ثانیه */
let SITE_FAST = null;
function siteFastLoop(on){
  if(!on){ if(SITE_FAST){ clearInterval(SITE_FAST); SITE_FAST = null; } return; }
  if(SITE_FAST) return;
  SITE_FAST = setInterval(async ()=>{
    if(!(pageIs('site') && (state.siteTab||'chats')==='chats')){ siteFastLoop(false); return; }
    let ch = 0; if(state.siteChat) ch = await siteLoadMsgs(state.siteChat);
    if(Date.now() - SITE.chatsAt > 10000){ await siteLoadChats(); ch = 1; }
    if(ch && !sitePatch()) render();
  }, 1000);
}

/* ---- چت‌ها ---- */
function siteOpenChat(id){ state.siteChat = id; siteLoadMsgs(id).then(render); render(); }
function pageSiteChats(){
  if(!SITE.chatsAt){ siteLoadChats().then(render); return pageShell({ title:'چت بات', body:'<div class="tf-note">در حال دریافت…</div>' }); }
  siteFastLoop(true);
  const filt = viewPref('siteChatFilter') || 'open';
  const list = SITE.chats.filter(c=>filt==='all' || c.status===filt);
  const sel = SITE.chats.find(c=>c.id===state.siteChat) || null;
  const items = siteListHtml(list, sel);
  let thread = '<div class="sc-empty">یک چت را انتخاب کنید</div>';
  if(sel){
    const ms = SITE.msgs[sel.id] || [], can = perm('siteChat.reply');
    const bubbles = siteBubblesHtml(sel.id), typingB = '';
    const info = [sel.mobile ? `<span class="num">${faDigits(sel.mobile)}</span>` : '', sel.device==='mobile' ? 'موبایل' : sel.device ? 'رایانه' : '', sel.page ? `<a href="${siteEsc(sel.page)}" target="_blank" rel="noopener" class="sc-page">${siteEsc(decodeURIComponentSafe(sel.page).replace(/^https?:\/\/[^/]+/, '') || '/')}</a>` : ''].filter(Boolean).join(' · ');
    thread = `<div class="sc-head"><div><b>${siteEsc(siteChatName(sel))}</b><div class="fin-dim" style="font-size:12px">${info}</div></div>
        <div class="sc-acts">${sel.leadId ? `<button class="sc-act" onclick="siteOpenLead(${sel.leadId})">فرصت</button>` : can ? `<button class="sc-act" onclick="siteChatLead(${sel.id}, this)">ثبت فرصت</button>` : ''}
          ${sel.customerId ? `<button class="sc-act" onclick="openCustomerProfile(${sel.customerId})">شخص</button>` : ''}
          ${can ? `<button class="sc-act" onclick="siteChatStatus(${sel.id}, '${sel.status==='open' ? 'closed' : 'open'}')">${sel.status==='open' ? 'بستن چت' : 'باز کردن'}</button>` : ''}
          ${perm('siteChat.delete') ? `<button class="sc-act sc-del" title="حذف چت" onclick="siteChatDelete(${sel.id})">حذف</button>` : ''}</div></div>
      <div class="sc-msgs" id="sc-msgs">${bubbles || '<div class="sc-sys">پیامی نیست</div>'}${typingB}</div>
      ${can ? `<div class="sc-comp"><div class="sc-field"><textarea id="site-reply" data-latin rows="1" placeholder="پیام…  (Enter ارسال · Shift+Enter خط جدید)" oninput="siteTypingPing(${sel.id});this.style.height='auto';this.style.height=Math.min(this.scrollHeight,110)+'px'" onkeydown="if(event.key==='Enter'&&!event.shiftKey){event.preventDefault();siteReply(${sel.id})}"></textarea>
        <button type="button" class="sc-send" title="ارسال (Enter)" aria-label="ارسال" onclick="siteReply(${sel.id})"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button></div></div>` : ''}`;
    setTimeout(()=>{ const b = document.getElementById('sc-msgs'); if(b) b.scrollTop = b.scrollHeight; }, 0);
  }
  const bell = `<button class="icon-only-btn" title="${siteDingOn() ? 'صدای پیام تازه روشن است — خاموش کردن' : 'صدای پیام تازه خاموش است — روشن کردن'}" onclick="siteToggleDing()" style="${siteDingOn() ? '' : 'opacity:.45'}"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg></button>`;
  const exp = perm('siteChat.view') ? `<button class="icon-only-btn" title="خروجی Excel همهٔ چت‌ها (برای تحلیل)" onclick="siteExportChats()">${ICO.download||'⬇'}</button>` : '';
  return pageShell({ title:'چت بات', tools: bell + exp + viewToggleHtml(filt, `setViewPref('siteChatFilter','%V%');render()`, [['open','باز'],['closed','بسته'],['all','همه']]), body:`
    <div class="sc-wrap"><div class="sc-list">${items}</div><div class="sc-thread">${thread}</div></div>` });
}
/* ویرایش پیام کارشناس: متن همان حباب در کادر باز می‌شود؛ Enter = ثبت، Esc = انصراف */
function siteEditMsg(chatId, msgId){
  const m = (SITE.msgs[chatId]||[]).find(x=>x.id===+msgId); if(!m) return;
  const ta = document.getElementById('site-reply'); if(!ta) return;
  SITE.editing = { chatId, msgId:+msgId }; if(!ta.__edEsc){ ta.__edEsc = 1; ta.addEventListener('keydown', e=>{ if(e.key==='Escape' && SITE.editing){ SITE.editing = null; ta.value = ''; } }); } ta.value = m.text || ''; ta.focus(); ta.dispatchEvent(new Event('input'));
  showToast('در حال ویرایش پیام — Enter برای ثبت');
}
async function siteReply(id, kind){
  const ta = document.getElementById('site-reply'), text = ta ? ta.value.trim() : '';
  if(!text) return;
  ta.value = ''; ta.style.height = ''; ta.focus();
  if(SITE.editing && SITE.editing.chatId===id){
    const ed = SITE.editing; SITE.editing = null;
    try{ await api('site_chat_edit', {method:'POST', body:{ id:ed.msgId, text }}); const m = (SITE.msgs[id]||[]).find(x=>x.id===ed.msgId); if(m){ m.text = text; m.edited_at = new Date().toISOString(); } if(!sitePatch()) render(); }
    catch(e){ if(ta) ta.value = text; alert(e.message||'خطا در ویرایش'); }
    return;
  }
  try{ await api('site_chat_reply', {method:'POST', body:{ id, text, kind:'text' }}); await siteLoadMsgs(id); if(!sitePatch()) render();
    const m = document.getElementById('sc-msgs'); if(m) m.scrollTop = m.scrollHeight; }
  catch(e){ if(ta) ta.value = text; alert(e.message||'خطا در ارسال'); }
}
/* فرم فرصت فقط داخل صفحهٔ «ارتباط مشتری › فرصت» رسم می‌شود؛ فرصتی که سایت ساخته هنوز در فهرست بارگذاری‌شده نیست، پس اول دادهٔ بازاریابی تازه خوانده و به آن صفحه رفته می‌شود */
async function siteOpenLead(id){
  showToast('در حال باز کردن فرصت…');
  try{ await loadMkData(); }catch(e){ alert('خواندن فرصت‌ها ممکن نشد: ' + (e.message||'')); return; }
  if(!MK.leads.find(x=>String(x.id)===String(id))){ alert('این فرصت پیدا نشد؛ ممکن است حذف شده یا خارج از دسترسی شما باشد.'); return; }
  state.crmTab = 'leads'; nav('crm'); state.crmTab = 'leads'; openMkLead(id);
}
let SITE_TYPING_AT = 0;
function siteTypingPing(id){ const n = Date.now(); if(n - SITE_TYPING_AT < 2500) return; SITE_TYPING_AT = n; api('site_chat_typing', {method:'POST', body:{ id }}).catch(()=>{}); }
async function siteChatStatus(id, status){ try{ await api('site_chat_status', {method:'POST', body:{ id, status }}); await siteLoadChats(); render(); }catch(e){ alert(e.message||'خطا'); } }
/* ساخت فرصت از چت: با نام و شمارهٔ ذخیره‌شده روی چت؛ دکمه تا پایان کار «در حال ثبت…» می‌چرخد */
async function siteChatLead(id, btn){
  const c = SITE.chats.find(x=>x.id===id) || {};
  let mobile = c.mobile||'', name = c.name||'';
  if(!mobile){ mobile = prompt('شمارهٔ موبایل مشتری:', '') || ''; if(!mobile) return; name = prompt('نام و نام خانوادگی:', name) || name; }
  if(btn){ btn.disabled = true; btn.classList.add('is-busy'); btn.dataset.t = btn.textContent; btn.textContent = 'در حال ثبت…'; }
  try{ const r = await api('site_chat_lead', {method:'POST', body:{ id, mobile, name }});
    await Promise.all([siteLoadChats(), loadCustomers(), MK.loaded ? loadMkData() : null]);
    showToast(r.existing ? 'برای این چت قبلاً فرصت ثبت شده است' : '✓ فرصت با منشأ «سایت - چت آنلاین» ثبت شد'); render(); }
  catch(e){ if(btn){ btn.disabled = false; btn.classList.remove('is-busy'); btn.textContent = btn.dataset.t || 'ثبت فرصت'; } alert(e.message||'خطا'); }
}

/* ---- فرم‌ها ---- */
function pageSiteForms(){
  /* پاسخ‌های تازه‌ای که از هر جای بیرون از دنتیک (سایت، وردپرس، iframe، وبهوک) رسیده‌اند: فهرست هر ۱۵ ثانیه و با هر ورود دوباره خوانده می‌شود */
  if(!SITE.forms || (!SITE.formsBusy && Date.now() - (SITE.formsAt||0) > 15000)){ SITE.formsBusy = true;
    api('site_forms_list').then(r=>{ SITE.forms = (r||[]).map(f=>({ ...f, id:+f.id, leadId:+f.lead_id||0, customerId:+f.customer_id||0, key:+f.day_key||0 })); SITE.formsAt = Date.now(); SITE.formsBusy = false; render(); }).catch(()=>{ if(!SITE.forms) SITE.forms = []; SITE.formsAt = Date.now(); SITE.formsBusy = false; render(); });
    if(!SITE.forms) return pageShell({ title:'فرم‌های سایت', body:'<div class="tf-note">در حال دریافت…</div>' }); }
  const kindL = k => k==='chat' ? 'سایت - چت آنلاین' : k==='webhook' ? 'سایت - فرم مشاوره' : k==='custom' ? 'سایت - فرم‌ساز' : 'سایت - فرم مشاوره';
  const cols = [
    { id:'date', label:'زمان', sort:f=>f.id, text:f=>f.created_at, cell:f=>{ const t = isoToFaDateTime(f.created_at); return `<span class="num">${t.date} ${t.time||''}</span>`; } },
    { id:'kind', label:'منشأ', filter:'select', options:[['all','همه'],['consult','سایت - فرم مشاوره'],['custom','سایت - فرم‌ساز'],['chat','سایت - چت آنلاین']], match:(f,v)=>f.kind===v, text:f=>kindL(f.kind), cell:f=>f.kind==='chat' ? stPill(kindL(f.kind),'b') : stPill(kindL(f.kind),'g') },
    { id:'name', label:'نام', align:'right', strong:true, keepDigits:true, filter:true, sort:f=>f.name, text:f=>f.name||'', cell:f=>f.customerId ? customerLinkHtml(f.customerId, f.name||'—') : siteEsc(f.name||'—') },
    { id:'mobile', label:'موبایل', text:f=>f.mobile, cell:f=>`<span class="num">${faDigits(f.mobile)}</span>` },
    { id:'product', label:'کالای مورد نظر', filter:true, text:f=>f.product||'', cell:f=>siteEsc(f.product||'—') },
    { id:'form', label:'فرم', filter:true, text:f=>f.form_name||'', cell:f=>siteEsc(f.form_name||'—') },
    { id:'answers', label:'پاسخ‌ها', text:f=>siteAnswers(f).map(r=>r.label+': '+r.value).join(' | '), cell:f=>{ const a = siteAnswers(f); return a.length ? `<span class="fin-dim" title="${siteEsc(a.map(r=>r.label+': '+r.value).join('\n'))}">${siteEsc(a.slice(0, 3).map(r=>r.value).filter(Boolean).join(' · ').slice(0, 70))}${a.length>3 ? ' …' : ''}</span>` : '—'; } },
    { id:'page', label:'صفحه', text:f=>decodeURIComponentSafe(f.page||''), cell:f=>f.page ? `<a href="${siteEsc(f.page)}" target="_blank" rel="noopener" class="sc-page" onclick="event.stopPropagation()">${siteEsc(decodeURIComponentSafe(f.page).replace(/^https?:\/\/[^/]+/, '') || '/')}</a>` : '—' },
    { id:'opp', label:'فرصت', text:f=>f.leadId||'', cell:f=>f.leadId ? `<a class="cust-link" onclick="event.stopPropagation();siteOpenLead(${f.leadId})">باز کردن</a>` : '—' },
  ];
  return pageShell({ title:'فرم‌های سایت', tableKey:'siteForms', tools:`<button class="icon-only-btn" title="تازه کردن" onclick="SITE.formsAt=0;render()">${ICO.refresh||'↺'}</button>${dtSearchBoxHtml('siteForms', cols)}`, body:`
    ${dentikTable('siteForms', { cols, list:SITE.forms, select:perm('siteForm.delete') ? true : undefined, bulkDelete: perm('siteForm.delete') ? { action:'site_form_delete', body:f=>({ id:f.id }), can:()=>perm('siteForm.delete'), after:async()=>{ SITE.forms = null; } } : undefined, emptyText:'هنوز فرمی از سایت نرسیده', rowClick:f=>`siteFormView(${f.id})` })}
    <div class="tf-note">هر فرم یک لید (شخص) و یک فرصت در «فروش › فرصت» با مرحلهٔ «مشاوره» و یک اقدام «تماس» برای امروز می‌سازد؛ اگر همان شماره در ۳۰ روز اخیر فرصت باز از سایت داشته باشد، فقط یادداشت به همان فرصت اضافه می‌شود.</div>` });
}

/* ---- گزارش سایت ---- */
function pageSiteReport(){
  const P = rptPeriod(), key = `${P.a}-${P.b}`;
  if(SITE.reportKey!==key){ SITE.reportKey = key; SITE.report = null; api(`site_report&a=${P.a}&b=${Math.min(P.b, 99999999)}`).then(r=>{ SITE.report = r; render(); }).catch(()=>{ SITE.report = { ready:false }; render(); }); }
  const R = SITE.report;
  if(!R) return rptShell('گزارش سایت', '<div class="tf-note">در حال دریافت…</div>');
  if(R.ready===false) return rptShell('گزارش سایت', '<div class="tf-note">اول به‌روزرسانی دیتابیس (۰۰۲۷) را اجرا و سایت را از «نصب» وصل کنید.</div>');
  const views = rptSum(R.days, d=>+d.views), vis = rptSum(R.visitors, d=>+d.n);
  const fc = k => rptSum(R.forms.filter(f=>f.kind===k), f=>+f.n), consult = fc('consult'), chatL = fc('chat');
  const byDay = {}; R.days.forEach(d=>{ byDay[d.day_key] = { k:+d.day_key, views:+d.views, vis:0, consult:0, chat:0 }; });
  R.visitors.forEach(d=>{ (byDay[d.day_key] = byDay[d.day_key] || { k:+d.day_key, views:0, vis:0, consult:0, chat:0 }).vis = +d.n; });
  R.forms.forEach(f=>{ const r = byDay[f.day_key] = byDay[f.day_key] || { k:+f.day_key, views:0, vis:0, consult:0, chat:0 }; r[f.kind==='chat' ? 'chat' : 'consult'] += +f.n; });
  const svis = {}; (R.sourceVisitors||[]).forEach(s=>{ svis[s.source] = +s.n; });
  const num = (id, label, f) => ({ id, label, sort:f, text:f, cell:r=>fmtNum(f(r)||0), total:L=>fmtNum(rptSum(L, f)) });
  const dayCols = [{ id:'d', label:'روز', sort:r=>r.k, text:r=>r.k, cell:r=>`<span class="num">${rptDate(r.k)}</span>` }, num('views','بازدید', r=>r.views), num('vis','بازدیدکنندهٔ یکتا', r=>r.vis), num('consult','فرم مشاوره', r=>r.consult), num('chat','لید چت', r=>r.chat),
    { id:'cr', label:'نرخ تبدیل', sort:r=>r.vis ? (r.consult+r.chat)/r.vis : 0, text:r=>'', cell:r=>r.vis ? rptPct(r.consult+r.chat, r.vis) : '—' }];
  const pageCols = [{ id:'p', label:'صفحه', align:'right', keepDigits:true, filter:true, text:r=>r.path, cell:r=>`<span dir="ltr">${siteEsc(decodeURIComponentSafe(r.path))}</span>` }, num('v','بازدید', r=>+r.views)];
  const srcCols = [{ id:'s', label:'منبع', align:'right', filter:true, text:r=>r.source, cell:r=>siteEsc(r.source) }, num('v','بازدید', r=>+r.views), num('u','بازدیدکنندهٔ یکتا', r=>svis[r.source]||0)];
  const dev = k => rptSum(R.devices.filter(d=>d.device===k), d=>+d.views);
  return rptShell('گزارش سایت', `${rptKpis([dbKpi('بازدید صفحه', fmtNum(views), ''), dbKpi('بازدیدکنندهٔ یکتا', fmtNum(vis), 'بر اساس روز'), dbKpi('فرم مشاوره', fmtNum(consult), ''), dbKpi('لید از چت', fmtNum(chatL), ''),
      dbKpi('نرخ تبدیل', vis ? rptPct(consult+chatL, vis) : '—', 'فرم ÷ بازدیدکننده'), dbKpi('صفحه به‌ازای هر بازدیدکننده', vis ? fmtNum(Math.round(views/vis*10)/10) : '—', ''), dbKpi('پربازدیدترین منبع', (R.sources[0]||{}).source ? siteEsc(R.sources[0].source) : '—', R.sources[0] ? `${fmtNum(+R.sources[0].views)} بازدید` : ''), dbKpi('موبایل', views ? rptPct(dev('mobile'), views) : '—', `رایانه ${views ? rptPct(dev('desktop'), views) : '—'}`)])}
    <div class="db-grid" style="margin-top:14px">
      <div class="db-cell" style="grid-column:span 12">${dbCard('روزانه', dentikTable('siteRptDays', { cols:dayCols, list:Object.values(byDay).sort((a, b)=>b.k-a.k), totals:true, emptyText:'در این بازه بازدیدی ثبت نشده' }))}</div>
      <div class="db-cell" style="grid-column:span 7">${dbCard('صفحه‌های پربازدید', dentikTable('siteRptPages', { cols:pageCols, list:R.pages, totals:true, emptyText:'—' }))}</div>
      <div class="db-cell" style="grid-column:span 5">${dbCard('منبع ورود', dentikTable('siteRptSources', { cols:srcCols, list:R.sources, totals:true, paging:false, emptyText:'—' }))}</div>
    </div>
    ${rptNote('بازدیدها از اسکریپت DENTIK روی صفحه‌های سایت شمرده می‌شوند (از زمان نصب). منبع = utm_source یا سایت ارجاع‌دهنده (گوگل، اینستاگرام، …)؛ «مستقیم» یعنی بدون ارجاع. بازدیدکنندهٔ یکتا در هر روز یک بار شمرده می‌شود.')}`);
}
const decodeURIComponentSafe = s => { try{ return decodeURIComponent(s); }catch(e){ return s; } };

/* آخرین مشکل‌های اتصال (دامنه‌ای که مجاز نیست، توکن اشتباه) + زمان آخرین فرم و چت؛ برای وقتی «پیام‌ها به دنتیک نمی‌رسد» */
function siteDiagHtml(){
  if(SITE.diag===undefined){ SITE.diag = null; api('site_diag').then(r=>{ SITE.diag = r || {}; render(); }).catch(()=>{ SITE.diag = {}; render(); }); }
  const D = SITE.diag; if(!D) return '<div class="de-hint">در حال خواندن…</div>';
  const when = t => { if(!t) return '—'; const f = isoToFaDateTime(t); return `${f.date} ${f.time||''}`; };
  const rows = (D.errors||[]).map(e=>`<div class="de-hint" style="color:#b03a2e">✗ ${siteEsc(e.message)}${e.detail ? ` — ${siteEsc(e.detail)}` : ''} <span class="num">(${fmtNum(+e.n)} بار، آخرین: ${when(e.last_at)})</span></div>`).join('');
  return `<div class="de-hint">آخرین فرم دریافت‌شده: <b class="num">${when(D.lastForm)}</b> — آخرین فعالیت چت: <b class="num">${when(D.lastChat)}</b> <a class="cust-link" onclick="SITE.diag=undefined;render()">تازه‌سازی</a></div>
    ${rows || '<div class="de-hint" style="color:#2e7d46">✓ تا الان درخواست ردشده‌ای ثبت نشده. اگر پیام‌ها نمی‌رسند، در وردپرس: تنظیمات › DENTIK › «تست اتصال به DENTIK» را بزنید.</div>'}`;
}
/* ---- نصب و تنظیمات ---- */
const SITE_PLUGIN_VER = '1.5.0';   /* نسخهٔ افزونه در public_html/downloads؛ با tools/build_plugin.sh هم‌خوانی‌اش در tools/test/run.sh چک می‌شود */
const SITE_ICO_COPY = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6.5A2.5 2.5 0 0 1 7.5 4H15"/></svg>';
/* کپی در کلیپ‌بورد: متن از خود فیلد خوانده می‌شود */
async function siteCopyId(id, btn){
  const el = document.getElementById(id); if(!el) return;
  const txt = el.value !== undefined ? el.value : el.textContent;
  let ok = false;
  try{ await navigator.clipboard.writeText(txt); ok = true; }catch(e){ try{ el.select && el.select(); ok = document.execCommand('copy'); }catch(e2){} }
  if(btn){ btn.classList.add('ok'); setTimeout(()=>btn.classList.remove('ok'), 1200); }
  showToast(ok ? 'کپی شد' : 'کپی نشد؛ متن را دستی انتخاب کنید');
}
function siteSetSec(id){ SITE.sec = id; document.querySelectorAll('.st-sec').forEach(x=>{ x.hidden = x.dataset.s!==id; }); document.querySelectorAll('.st-tabs .chip-filter').forEach(b=>b.classList.toggle('active', b.dataset.s===id)); }
function pageSiteInstall(){
  if(!SITE.cfg){ api('site_settings_get').then(c=>{ SITE.cfg = c; render(); }).catch(e=>{ SITE.cfg = { error:e.message }; render(); }); return pageShell({ title:'سایت', body:'<div class="tf-note">در حال خواندن…</div>' }); }
  const c = SITE.cfg, ed = perm('siteSettings.edit'), dis = ed ? '' : 'disabled';
  if(c.error) return pageShell({ title:'سایت', body:`<div class="card card-pad">${siteEsc(c.error)}</div>` });
  const base = location.origin + location.pathname.replace(/[^/]*$/, '');
  const code = c.key ? `<\x73cript src="${base}site.php?action=js" data-key="${c.key}" defer><\/script>` : '';
  const f = (id, label, v, ph) => `<div class="field"><label>${label}</label><input id="${id}" ${dis} value="${siteEsc(v)}" placeholder="${ph||''}"/></div>`;
  /* مقداری که باید کپی شود: فقط‌خواندنی با دکمهٔ کپی کنارش */
  const cp = (id, v, o) => { o = o || {}; return `<div class="st-cp ${o.big ? 'big' : ''} ${o.area ? 'area' : ''}">${o.area ? `<textarea readonly id="${id}" rows="${o.rows||3}" onclick="this.select()">${siteEsc(v)}</textarea>` : `<input readonly id="${id}" value="${siteEsc(v)}" onclick="this.select()"/>`}<button type="button" class="st-cpb" title="کپی" aria-label="کپی" onclick="siteCopyId('${id}', this)">${SITE_ICO_COPY}</button></div>`; };
  const card = (title, sub, inner) => `<div class="st-card"><div class="st-ch"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>${inner}</div>`;
  const secs = [['conn', 'اتصال و نصب'], ['chat', 'چت بات'], ['forms', 'فرم‌ها و فرصت‌ها'], ['sec', 'امنیت'], ['diag', 'عیب‌یابی']];
  const cur = secs.some(x=>x[0]===SITE.sec) ? SITE.sec : 'conn';
  const sec = (id, inner) => `<section class="st-sec" data-s="${id}" ${id===cur ? '' : 'hidden'}>${inner}</section>`;
  const body = `<div class="st-wrap">
    <div class="st-tabs">${secs.map(([id, l])=>`<button type="button" class="chip-filter ${id===cur ? 'active' : ''}" data-s="${id}" onclick="siteSetSec('${id}')">${l}</button>`).join('')}</div>
    ${sec('conn', `
      ${card('اتصال', 'سایت به دنتیک وصل شود', `
        <label class="ts-row"><input type="checkbox" id="st-on" ${c.enabled?'checked':''} ${dis}/> سایت به DENTIK وصل باشد (فرم‌ها، چت و شمارش بازدید)</label>
        <label class="ts-row"><input type="checkbox" id="st-chat" ${c.chat?'checked':''} ${dis}/> چت بات روی سایت نمایش داده شود</label>
        <div class="field"><label>دامنه‌های سایت (هر کدام در یک خط)</label><textarea id="st-origins" ${dis} rows="3" style="direction:ltr;text-align:left" placeholder="https://www.example.ir&#10;https://example.ir">${siteEsc((c.origins||[]).join('\n'))}</textarea>
          <div class="de-hint">فقط درخواست‌های همین دامنه‌ها پذیرفته می‌شود؛ www، http/https و زیردامنه‌ها (مثلاً new.denro.ir برای denro.ir) خودکار حساب می‌شوند.</div></div>`)}
      ${c.key ? card('توکن سایت و نصب', 'یکی از دو روش نصب کافی است', `
        <div class="field"><label>توکن سایت</label>${cp('st-key', c.key, { big:true })}
          ${ed ? `<div class="st-new"><button type="button" class="btn secondary" onclick="siteSaveSettings(true)">ساخت توکن تازه</button><span>با ساخت توکن تازه، توکن و کد نصب قبلی از کار می‌افتد؛ باید در سایت عوض شود.</span></div>` : ''}</div>
        <div class="st-way"><b>روش ۱ — وردپرس (پیشنهادی)</b>
          <a class="btn secondary" href="${base}downloads/dentik-connect.zip?v=${SITE_PLUGIN_VER}" download>دانلود افزونه DENTIK Connect</a>
          <div class="de-hint">وردپرس › افزونه‌ها › افزودن › بارگذاری افزونه › فعال‌سازی؛ بعد در تنظیمات › DENTIK فقط «توکن سایت» بالا را بگذارید. چت و همهٔ فرم‌های فرم‌ساز همان‌جا (با کد کوتاه آمادهٔ کپی) کار می‌کنند.</div></div>
        <div class="st-way"><b>روش ۲ — کد نصب (هر سایتی)</b>
          <div class="field" style="margin:6px 0 0">${cp('st-code', code, { area:true, rows:2 })}</div>
          <div class="de-hint">این کد را در فوتر سایت بگذارید (بالای بستن body). اگر افزونه را نصب کرده‌اید، نیازی به این کد نیست؛ هر دو هم‌زمان لازم نیست.</div></div>`)
        : card('توکن سایت و نصب', '', '<div class="de-hint">بعد از اولین ذخیره، توکن و کد نصب ساخته می‌شود.</div>')}`)}
    ${sec('chat', card('چت بات', 'ظاهر و پیام‌ها', `
      <div class="co-grid">${f('st-title', 'عنوان', c.title)}${f('st-agent', 'زیرعنوان (نام پشتیبانی)', c.agentName)}
        <div class="field"><label>رنگ</label><input id="st-color" type="color" ${dis} value="${siteEsc(c.color||'#111111')}" style="height:42px;padding:4px"/></div></div>
      ${f('st-greet', 'پیام خوشامد', c.greeting)}`) + card('ساعت پاسخگویی', 'خارج از این ساعت‌ها پیام زیر برای مخاطب فرستاده می‌شود', siteHoursHtml(c, dis)))}
    ${sec('forms', card('فرم‌ها و فرصت‌ها', 'فرصت‌هایی که از سایت می‌آیند', `
      <div class="field"><label>گزینه‌های «کالای مورد نظر شما» (هر کدام در یک خط)</label><textarea id="st-products" ${dis} rows="4">${siteEsc((c.products||[]).join('\n'))}</textarea></div>
      <div class="field" style="max-width:320px"><label>مسئول پیگیری فرصت‌های سایت</label>${mkSelectHtml('st-owner', APP_USERS.map(u=>[u.id, u.fullName]), c.ownerUserId||'', '— بدون مسئول —', dis)}</div>`))}
    ${sec('sec', card('ضد ربات و هرزنامه', '', `
      <div class="co-grid">${f('st-chatlim', 'سقف چت تازه در ساعت از یک اینترنت (۰ = بی‌سقف)', faDigits(c.chatLimit ?? 60))}${f('st-formlim', 'سقف فرم در ساعت از یک اینترنت (۰ = بی‌سقف)', faDigits(c.formLimit ?? 20))}</div>
      <div class="de-hint">این سقف برای کل چت‌های سایت نیست؛ فقط جلوی ربات‌هایی را می‌گیرد که از یک آی‌پی پشت‌سرهم چت یا فرم می‌سازند. مشتری‌هایی که از اینترنت‌های مختلف می‌آیند هر تعداد باشند پذیرفته می‌شوند.</div>`))}
    ${sec('diag', card('عیب‌یابی اتصال', 'آخرین فعالیت و درخواست‌های ردشده', siteDiagHtml()))}
    ${ed ? `<div class="st-save"><button class="btn" onclick="siteSaveSettings(false)">ثبت</button></div>` : ''}
  </div>`;
  return pageShell({ title:'سایت', body });
}
/* ساعت پاسخگویی چت بات: روزهای هفته + از/تا (چرخ ساعت) + پیامِ خارج از ساعت که بعد از گرفتن اطلاعات تماس برای مخاطب می‌رود */
const SITE_DAYS = ['شنبه','یکشنبه','دوشنبه','سه‌شنبه','چهارشنبه','پنجشنبه','جمعه'];
function siteHoursHtml(c, dis){
  const h = c.hours || { on:false, days:[0,1,2,3,4], from:'09:00', to:'17:00' };
  if(SITE.hoursFor!==c){ SITE.hoursFor = c; scState('siteHF').time = h.from; scState('siteHT').time = h.to; SITE.hoursOn = !!h.on; SITE.hoursDays = (h.days||[]).slice(); }
  const on = SITE.hoursOn;
  return `<label class="ts-row"><input type="checkbox" id="st-hon" ${on?'checked':''} ${dis} onchange="SITE.hoursOn=this.checked;render()"/> برای چت بات ساعت پاسخگویی تعریف شود</label>
    ${on ? `<div class="st-days">${SITE_DAYS.map((d, i)=>`<button type="button" class="chip-filter ${SITE.hoursDays.includes(i)?'active':''}" ${dis} onclick="siteToggleDay(${i})">${d}</button>`).join('')}</div>
    <div class="co-grid"><div class="field"><label>از ساعت</label>${scTimeRowHtml('siteHF')}</div><div class="field"><label>تا ساعت</label>${scTimeRowHtml('siteHT')}</div></div>` : ''}
    <div class="field"><label>پیام خارج از ساعت پاسخگویی (بعد از دریافت نام و شمارهٔ مخاطب برایش ارسال می‌شود)</label><textarea id="st-off" ${dis} rows="2">${siteEsc(c.offline||'')}</textarea></div>`;
}
function siteToggleDay(i){ const a = SITE.hoursDays, k = a.indexOf(i); if(k>=0) a.splice(k, 1); else a.push(i); a.sort((x, y)=>x-y); render(); }
function siteHoursRead(){ return { on: !!SITE.hoursOn, days: SITE.hoursDays||[], from: scState('siteHF').time || '09:00', to: scState('siteHT').time || '17:00' }; }
async function siteSaveSettings(newKey, newWebhook){
  if(newWebhook && !await dkConfirm('توکن وبهوک تازه ساخته شود؟ هر سیستمی که توکن قبلی را دارد از کار می‌افتد.')) return;
  if(newKey && !await dkConfirm('توکن تازه ساخته شود؟ تا توکن را در افزونه یا کد نصب سایت عوض نکنید، سایت قطع می‌ماند.')) return;
  const v = id => (document.getElementById(id)||{}).value || '', lines = id => v(id).split('\n').map(s=>s.trim()).filter(Boolean);
  const body = { enabled: !!(document.getElementById('st-on')||{}).checked, chat: !!(document.getElementById('st-chat')||{}).checked, origins: lines('st-origins'), title:v('st-title'), agentName:v('st-agent'),
    color:v('st-color'), greeting:v('st-greet'), offline:v('st-off'), hours:siteHoursRead(), products: lines('st-products'), ownerUserId: +v('st-owner')||0, chatLimit: +toLatinDigits(v('st-chatlim'))||0, formLimit: +toLatinDigits(v('st-formlim'))||0, newKey: !!newKey, newWebhook: !!newWebhook };
  if(body.enabled && !body.origins.length){ alert('دامنهٔ سایت را وارد کنید (مثلاً https://www.example.ir).'); return; }
  try{ await api('site_settings_save', {method:'POST', body}); SITE.cfg = null; showToast('ثبت شد'); render(); }catch(e){ alert(e.message||'خطا در ثبت'); }
}

ICO.globe = ICO.globe || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>';
function setSiteTab(t){ state.siteTab = t; render(); }
/* ======================= ثبت در منو: بعد از منابع انسانی ======================= */
DOMAINS.site = { title:'سایت', key:'siteTab', setter:'setSiteTab', pre:()=>{ if(!MK.loaded && canMk()) loadMkData().then(render); }, tabs:[
  ['chats','چت بات', ()=>perm('siteChat.view'), 'site', ()=>pageSiteChats()],
  ['forms','فرم', ()=>perm('siteForm.view'), 'site', ()=>pageSiteForms()],
]};
HUB_TAB_KEY.site = 'siteTab';
DOMAINS.reports.tabs.splice(Math.max(0, DOMAINS.reports.tabs.findIndex(t=>t[0]==='crm') + 1), 0, ['site','ارتباط', ()=>perm('report.site'), 'site', ()=>pageSiteReport()]);

/* جزئیات یک پاسخ فرم (همهٔ فیلدها، منشأ، صفحه و فرصت): برای فرمی که شماره‌ای نداشته و فرصتی نساخته هم قابل دیدن است */
function siteFormView(id){ state.siteFormView = +id; render(); }
function siteFormViewClose(){ state.siteFormView = null; render(); }
function siteFormViewHtml(){
  const f = state.siteFormView && (SITE.forms||[]).find(x=>x.id===state.siteFormView); if(!f) return '';
  const t = isoToFaDateTime(f.created_at), a = siteAnswers(f);
  const kindL = f.kind==='chat' ? 'سایت - چت آنلاین' : f.kind==='webhook' ? 'سایت - فرم مشاوره' : f.kind==='custom' ? 'سایت - فرم‌ساز' : 'سایت - فرم مشاوره';
  const row = (l, v) => `<div class="field"><label>${l}</label><div class="tf-static">${v || '—'}</div></div>`;
  return stdFormHtml({ entity:'پاسخ فرم', isEdit:true, name:f.form_name || kindL, width:560, readOnly:true, z:1350, onClose:'siteFormViewClose', body:`
    ${row('زمان', `<span class="num">${t.date} ${t.time||''}</span>`)}${row('منشأ', kindL)}${f.form_name ? row('فرم', siteEsc(f.form_name)) : ''}
    ${!a.length && f.name ? row('نام', f.customerId ? customerLinkHtml(f.customerId, f.name) : siteEsc(f.name)) : ''}${!a.length && f.mobile ? row('موبایل', `<span class="num" dir="ltr">${faDigits(f.mobile)}</span>`) : ''}
    ${a.length ? a.map(r=>row(siteEsc(r.label||''), siteEsc(r.value||''))).join('') : (f.product ? row('کالای مورد نظر', siteEsc(f.product)) : '')}
    ${f.page ? row('صفحه', `<a href="${siteEsc(f.page)}" target="_blank" rel="noopener" class="sc-page">${siteEsc(decodeURIComponentSafe(f.page))}</a>`) : ''}
    ${f.leadId ? `<div class="field"><a class="cust-link" onclick="siteFormViewClose();siteOpenLead(${f.leadId})">باز کردن فرصت</a></div>` : '<div class="tf-note">برای این پاسخ فرصتی ساخته نشده (فرم شمارهٔ موبایل ندارد یا «ساخت فرصت» خاموش است).</div>'}` });
}
