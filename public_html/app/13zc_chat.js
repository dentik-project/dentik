/* ======================= چت داخلی بین کاربران =======================
   سبک و بدون وب‌سوکت: مرورگر هر ۲٫۵ ثانیه (چت باز) / ۵ ثانیه (فهرست) / ۱۵ ثانیه (بسته) / ۳۰ ثانیه (تب پنهان) یک درخواست کوچک می‌فرستد.
   • چت دونفره؛ با «افزودن» هر چت گروه می‌شود (عضو تازه فقط پیام‌های بعد از ورودش را می‌بیند).
   • رسید خواندن (✓ فرستاده، ✓✓ همه خواندند)، «در حال نوشتن…»، آنلاین، شمارندهٔ نخوانده (روی دکمهٔ منو و عنوان تب)، صدای اعلان (قابل خاموش شدن).
   • فایل پیوست: حداکثر ۱۰۰ مگابایت؛ روی سرور فقط تا دانلود همهٔ گیرنده‌ها (حداکثر ۷ روز) می‌ماند و بعد پاک می‌شود.
   • دسترسی‌پذیری: نقش‌های ARIA، ناحیهٔ زندهٔ پیام‌ها، کلیدهای Enter / Shift+Enter / Esc، RTL، کاهش حرکت. متن پیام همیشه escape می‌شود.
   پنل خودش DOM را مدیریت می‌کند (بیرون از render) تا هنگام تایپ، فوکوس و متن نپرد. */
const CHAT = { open:false, view:'list', convs:[], ver:'', conv:0, msgs:[], lastId:0, oldest:0, more:false, online:new Set(), typing:[], reads:{}, unread:0, inflight:false, lastTick:0, syncN:0,
  seeded:false, prevUnread:0, pick:new Set(), q:'', menu:false, uploading:null, typingSentAt:0, readSent:0, newBelow:false, group:false };
const CHAT_ICO = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-3.6-.8L3 20.5l1.5-4.6A8.4 8.4 0 1 1 21 11.5z"/></svg>';
const chatSoundOn = () => { try{ return localStorage.getItem('dentik.chat.sound') !== 'off'; }catch(e){ return true; } };
const chatMe = () => String(state.authUser ? state.authUser.id : '');
const chatE = s => formEsc(String(s==null ? '' : s));
const chatName = id => ((typeof userById==='function' && userById(String(id))) || {}).fullName || 'کاربر';
const chatCur = () => CHAT.convs.find(c=>c.id===CHAT.conv) || null;
const chatOther = c => (c && c.type==='direct') ? (c.members||[]).find(m=>String(m)!==chatMe()) : null;
const chatTitle = c => !c ? '' : c.type==='direct' ? chatName(chatOther(c)) : (c.title || (c.members||[]).filter(m=>String(m)!==chatMe()).slice(0, 3).map(chatName).join('، ') || 'گروه');
const chatOnline = id => CHAT.online.has(+id);
function chatAvatar(name, online, size){
  const h = [...String(name||'?')].reduce((s, ch)=>s + ch.charCodeAt(0), 0) % 360;
  return `<span class="dkc-av" style="--h:${h};${size ? `width:${size}px;height:${size}px;font-size:${Math.round(size*0.42)}px` : ''}" aria-hidden="true">${chatE([...String(name||'?')][0] || '?')}${online ? '<i class="dkc-on"></i>' : ''}</span>`;
}
async function chatApi(action, o={}){
  const init = { method:o.method||'GET', credentials:'include', headers:{} };
  if(o.body!==undefined){ init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(o.body); }
  let res; try{ res = await fetch('api.php?action=' + action, init); }catch(e){ throw new Error('اتصال به سرور برقرار نشد'); }
  let j = null; try{ j = await res.json(); }catch(e){}
  if(!res.ok || (j && j.error)) throw new Error((j && j.error) || 'خطا');
  return j;
}
/* ---------- پنل ---------- */
function chatEnsureDom(){
  let el = document.getElementById('dk-chat'); if(el) return el;
  el = document.createElement('div'); el.id = 'dk-chat'; el.className = 'dkc'; el.setAttribute('dir', 'rtl'); el.hidden = true;
  el.innerHTML = '<div class="dkc-panel" role="dialog" aria-label="چت داخلی" aria-modal="false"><div class="dkc-in"></div></div>';
  document.body.appendChild(el);
  /* دکمهٔ شناور: چسبیده به پایین سمت چپ صفحه، با شمارندهٔ قرمز پیام نخوانده */
  const fab = document.createElement('button'); fab.type = 'button'; fab.id = 'dkc-fab'; fab.className = 'dkc-fab'; fab.setAttribute('aria-label', 'دِنچت'); fab.title = 'دِنچت';
  fab.innerHTML = CHAT_ICO.replace('width="17" height="17"', 'width="28" height="28"') + '<span class="dkc-badge" id="dkc-badge" style="display:none"></span>';
  fab.addEventListener('click', e=>{ e.stopPropagation(); chatToggle(); }); document.body.appendChild(fab);
  el.addEventListener('keydown', e=>{ if(e.key==='Escape'){ if(CHAT.menu){ CHAT.menu = false; chatRender(); } else if(CHAT.view!=='list'){ chatShow('list'); } else chatToggle(false); } });
  el.addEventListener('dragover', e=>{ if(CHAT.view==='conv'){ e.preventDefault(); el.classList.add('drag'); } });
  el.addEventListener('dragleave', e=>{ if(e.target===el.firstElementChild || !el.contains(e.relatedTarget)) el.classList.remove('drag'); });
  el.addEventListener('drop', e=>{ el.classList.remove('drag'); if(CHAT.view==='conv' && e.dataTransfer && e.dataTransfer.files.length){ e.preventDefault(); chatUpload(e.dataTransfer.files[0]); } });
  document.addEventListener('click', e=>{ if(CHAT.menu && !e.target.closest('.dkc-menu, .dkc-more')){ CHAT.menu = false; chatRender(); } });
  return el;
}
function chatToggle(force){
  const open = force===undefined ? !CHAT.open : !!force; CHAT.open = open;
  const el = chatEnsureDom(); el.hidden = !open; const fb = document.getElementById('dkc-fab'); if(fb){ fb.classList.toggle('open', open); fb.setAttribute('aria-expanded', open); }
  if(open){ chatShow(CHAT.view==='conv' && chatCur() ? 'conv' : 'list'); CHAT.lastTick = 0; chatSync(true); }
  else { const b = document.getElementById('dkc-fab'); if(b) b.focus(); }
}
function chatShow(view){
  CHAT.view = view; CHAT.menu = false; if(view!=='new' && view!=='add'){ CHAT.pick = new Set(); CHAT.group = false; } if(view==='list') CHAT.conv = 0;
  chatRender(); if(view==='conv') chatSync(true);
}
function chatHeadHtml(title, sub, back, extra){
  return `<div class="dkc-head">${back ? `<button type="button" class="dkc-ib" aria-label="بازگشت" onclick="chatShow('${back}')">‹</button>` : ''}
    <div class="dkc-ht"><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>${extra||''}<button type="button" class="dkc-ib" aria-label="بستن چت" onclick="chatToggle(false)">✕</button></div>`;
}
function chatRender(){
  const root = document.querySelector('#dk-chat .dkc-in'); if(!root) return;
  const v = CHAT.view;
  if(v==='conv' && chatCur()) root.innerHTML = chatConvShell();
  else if(v==='new') root.innerHTML = chatPickHtml(false);
  else if(v==='add') root.innerHTML = chatPickHtml(true);
  else if(v==='members' && chatCur()) root.innerHTML = chatMembersHtml();
  else { CHAT.view = 'list'; root.innerHTML = chatListHtml(); }
  if(CHAT.view==='conv'){ chatFillMsgs(true); chatBindComposer(); }
  chatBadges();
}
/* ---------- فهرست چت‌ها ---------- */
function chatTimeShort(at){ const f = isoToFaDateTime(at); const t = new Date(), d = String(at||'').slice(0, 10), pad = n=>String(n).padStart(2, '0');
  return d === `${t.getFullYear()}-${pad(t.getMonth()+1)}-${pad(t.getDate())}` ? f.time : f.date.replace(/^\d{4}\//, ''); }
function chatListHtml(){
  const q = CHAT.q.trim(), mine = chatMe();
  const items = CHAT.convs.filter(c=>!q || chatTitle(c).includes(q)).map(c=>{
    const o = chatOther(c), last = c.lastKind==='system' ? c.last : ((String(c.lastUser)===mine ? 'شما: ' : (c.type==='group' && c.lastUser ? chatName(c.lastUser).split(' ')[0] + ': ' : '')) + c.last);
    return `<li><button type="button" class="dkc-ci ${c.unread ? 'un' : ''}" onclick="chatOpenConv(${c.id})">${chatAvatar(chatTitle(c), c.type==='direct' && chatOnline(o), 40)}
      <span class="dkc-cb"><span class="dkc-cr"><b>${chatE(chatTitle(c))}${c.type==='group' ? ` <small>· ${fmtNum((c.members||[]).length)} نفر</small>` : ''}</b><time>${c.at ? chatTimeShort(c.at) : ''}</time></span>
      <span class="dkc-cr"><em data-latin>${chatE(last)}</em>${c.unread ? `<i class="dkc-un" aria-label="${fmtNum(c.unread)} پیام نخوانده">${fmtNum(c.unread)}</i>` : ''}</span></span></button></li>`; }).join('');
  return `${chatHeadHtml('دِنچت', CHAT.unread ? `${fmtNum(CHAT.unread)} پیام نخوانده` : '', '', `<button type="button" class="dkc-ib" aria-label="${chatSoundOn() ? 'خاموش کردن صدای اعلان' : 'روشن کردن صدای اعلان'}" title="صدای اعلان" onclick="chatToggleSound()">${chatSoundOn() ? '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0"/></svg>' : '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 9.6-4.8M18 8c0 3 .6 5 1.4 6.3M3 16s3-1 3-8"/><path d="M10.3 20a1.9 1.9 0 0 0 3.4 0M3 3l18 18"/></svg>'}</button><button type="button" class="dkc-ib" aria-label="چت جدید" title="چت جدید" onclick="chatShow('new')"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>`)}
    <div class="dkc-s"><input type="search" placeholder="جست‌وجوی چت…" aria-label="جست‌وجوی چت" value="${chatE(CHAT.q)}" oninput="CHAT.q=this.value;chatListFilter()"/></div>
    <ul class="dkc-list" id="dkc-list">${items || `<li class="dkc-empty">${CHAT.seeded ? 'هنوز چتی نیست. با «＋» با یکی از همکاران شروع کنید.' : 'در حال دریافت…'}</li>`}</ul>`;
}
function chatListFilter(){ const ul = document.getElementById('dkc-list'); if(!ul) return; const tmp = document.createElement('div'); tmp.innerHTML = chatListHtml(); const n = tmp.querySelector('#dkc-list'); if(n) ul.innerHTML = n.innerHTML; }
function chatToggleSound(){ try{ localStorage.setItem('dentik.chat.sound', chatSoundOn() ? 'off' : 'on'); }catch(e){} chatRender(); }
/* ---------- چت جدید / گروه / افزودن عضو ---------- */
function chatPeople(addMode){
  const c = chatCur(), have = new Set(addMode && c ? (c.members||[]).map(String) : [chatMe()]);
  return (typeof APP_USERS!=='undefined' ? APP_USERS : []).filter(u=>u.active && !have.has(String(u.id))).sort((a, b)=>String(a.fullName).localeCompare(String(b.fullName), 'fa'));
}
function chatPickHtml(addMode){
  const q = CHAT.q.trim(), list = chatPeople(addMode).filter(u=>!q || String(u.fullName).includes(q)), multi = addMode || CHAT.group;
  const rows = list.map(u=>`<li><button type="button" class="dkc-ci ${CHAT.pick.has(String(u.id)) ? 'sel' : ''}" ${multi ? `role="checkbox" aria-checked="${CHAT.pick.has(String(u.id))}" onclick="chatPickToggle('${u.id}')"` : `onclick="chatStartDirect(${u.id})"`}>
      ${chatAvatar(u.fullName, chatOnline(u.id), 36)}<span class="dkc-cb"><span class="dkc-cr"><b>${chatE(u.fullName)}</b>${multi ? `<i class="dkc-ck" aria-hidden="true">${CHAT.pick.has(String(u.id)) ? '✓' : ''}</i>` : ''}</span><span class="dkc-cr"><em>${chatE(u.department || '')}${chatOnline(u.id) ? ' · آنلاین' : ''}</em></span></span></button></li>`).join('');
  const title = addMode ? 'افزودن به چت' : CHAT.group ? 'گروه تازه' : 'چت جدید';
  const foot = multi ? `<div class="dkc-pf">${addMode ? (chatCur() && chatCur().type==='direct' ? '<small>با افزودن، این چت به گروه تبدیل می‌شود.</small>' : '') : `<input id="dkc-gt" maxlength="120" placeholder="نام گروه (اختیاری)" aria-label="نام گروه"/>`}
      <button type="button" class="btn" ${CHAT.pick.size ? '' : 'disabled'} onclick="${addMode ? 'chatAddMembers()' : 'chatCreateGroup()'}">${addMode ? 'افزودن' : 'ساخت گروه'}${CHAT.pick.size ? ` (${fmtNum(CHAT.pick.size)})` : ''}</button></div>` : '';
  return `${chatHeadHtml(title, '', addMode ? 'conv' : 'list')}
    ${!addMode ? `<div class="dkc-tabs" role="tablist"><button type="button" role="tab" aria-selected="${!CHAT.group}" class="${CHAT.group ? '' : 'on'}" onclick="CHAT.group=false;CHAT.pick=new Set();chatRender()">دونفره</button><button type="button" role="tab" aria-selected="${CHAT.group}" class="${CHAT.group ? 'on' : ''}" onclick="CHAT.group=true;chatRender()">گروه</button></div>` : ''}
    <div class="dkc-s"><input type="search" placeholder="جست‌وجوی همکار…" aria-label="جست‌وجوی همکار" value="${chatE(CHAT.q)}" oninput="CHAT.q=this.value;chatPickFilter(${addMode})"/></div>
    <ul class="dkc-list" id="dkc-list">${rows || '<li class="dkc-empty">کسی پیدا نشد</li>'}</ul>${foot}`;
}
/* اعضای گروه: افزودن و حذف (حذف فقط برای سازندهٔ گروه یا مدیر) */
function chatMembersHtml(){
  const c = chatCur(), can = String(c.by)===chatMe() || (typeof state!=='undefined' && state.authUser && state.authUser.roleId==='admin');
  const rows = (c.members||[]).map(id=>{ const u = (APP_USERS||[]).find(x=>String(x.id)===String(id)) || { fullName:'کاربر' };
    return `<li><div class="dkc-ci">${chatAvatar(u.fullName, chatOnline(id), 36)}<span class="dkc-cb"><span class="dkc-cr"><b>${chatE(u.fullName)}${String(id)===String(c.by) ? ' <small>(سازنده)</small>' : ''}</b></span></span>${can && String(id)!==chatMe() ? `<button type="button" class="dkc-ib" title="حذف از گروه" aria-label="حذف از گروه" onclick="chatRemoveMember(${id})">✕</button>` : ''}</div></li>`; }).join('');
  return `${chatHeadHtml('اعضای گروه', `${fmtNum((c.members||[]).length)} عضو`, 'conv', `<button type="button" class="dkc-ib" aria-label="افزودن همکار" title="افزودن همکار" onclick="CHAT.pick=new Set();CHAT.q='';chatShow('add')">＋</button>`)}<ul class="dkc-list">${rows}</ul>`;
}
async function chatRemoveMember(uid){ if(!await dkConfirm('این عضو از گروه حذف شود؟')) return; try{ await chatApi('chat_remove_member', {method:'POST', body:{ convId:CHAT.conv, userId:+uid }}); await chatSync(true); chatRender(); }catch(e){ showToast(e.message); } }
/* ایموجی */
const CHAT_EMOJI = '😀 😁 😂 🤣 😊 😍 😘 😎 🤔 😅 😢 😭 😡 👍 👎 👏 🙏 💪 🎉 ❤️ 🔥 ✅ ❌ ⭐ 👌 🤝 👋 🙌 😴 🤗 😉 🙂 😬 🤯 💯 ☕ 📌 📎 ⏰ 📞'.split(' ');
function chatEmojiToggle(){ const b = document.getElementById('dkc-emo'); if(!b) return; b.hidden = !b.hidden; if(!b.hidden && !b.innerHTML) b.innerHTML = CHAT_EMOJI.map(e=>`<button type="button" onclick="chatEmojiPut('${e}')">${e}</button>`).join(''); }
function chatEmojiPut(e){ const t = document.getElementById('dkc-in'); if(!t) return; const a = t.selectionStart==null ? t.value.length : t.selectionStart, z = t.selectionEnd==null ? a : t.selectionEnd; t.value = t.value.slice(0, a) + e + t.value.slice(z); t.focus(); t.selectionStart = t.selectionEnd = a + e.length; t.dispatchEvent(new Event('input')); }
function chatPickFilter(addMode){ const ul = document.getElementById('dkc-list'); if(!ul) return; const tmp = document.createElement('div'); tmp.innerHTML = chatPickHtml(addMode); ul.innerHTML = tmp.querySelector('#dkc-list').innerHTML; }
function chatPickToggle(id){ id = String(id); CHAT.pick.has(id) ? CHAT.pick.delete(id) : CHAT.pick.add(id); const keep = CHAT.q; chatRender(); CHAT.q = keep; }
async function chatStartDirect(uid){ try{ const r = await chatApi('chat_open', {method:'POST', body:{ userId:+uid }}); await chatSync(true); chatOpenConv(r.id); }catch(e){ showToast(e.message); } }
async function chatCreateGroup(){
  const t = (document.getElementById('dkc-gt')||{}).value || '';
  try{ const r = await chatApi('chat_group_create', {method:'POST', body:{ title:t, userIds:[...CHAT.pick].map(Number) }}); await chatSync(true); CHAT.pick = new Set(); CHAT.group = false; chatOpenConv(r.id); }catch(e){ showToast(e.message); }
}
async function chatAddMembers(){
  try{ await chatApi('chat_add_members', {method:'POST', body:{ convId:CHAT.conv, userIds:[...CHAT.pick].map(Number) }}); CHAT.pick = new Set(); await chatSync(true); chatShow('conv'); }catch(e){ showToast(e.message); }
}
/* ---------- چت باز ---------- */
function chatOpenConv(id){ CHAT.conv = +id; CHAT.msgs = []; CHAT.lastId = 0; CHAT.oldest = 0; CHAT.more = false; CHAT.typing = []; CHAT.reads = {}; CHAT.newBelow = false; CHAT.q = ''; CHAT.view = 'conv'; CHAT.syncN = 0; chatRender(); chatSync(true); }
function chatConvShell(){
  const c = chatCur(), o = chatOther(c), isG = c.type==='group';
  const sub = isG ? `${fmtNum((c.members||[]).length)} عضو` : (chatOnline(o) ? 'آنلاین' : 'آفلاین');
  const menu = CHAT.menu ? `<div class="dkc-menu" role="menu">${isG ? `<button type="button" role="menuitem" onclick="chatShow('members')">اعضای گروه</button><button type="button" role="menuitem" onclick="chatRenameGroup()">تغییر نام گروه</button><button type="button" role="menuitem" class="red" onclick="chatLeave()">خروج از گروه</button>` : `<button type="button" role="menuitem" class="red" onclick="chatLeave()">بستن این چت</button>`}</div>` : '';
  return `${chatHeadHtml(chatE(chatTitle(c)), `<span id="dkc-sub" class="${!isG && chatOnline(o) ? 'on' : ''}">${sub}</span>`, 'list', `<button type="button" class="dkc-ib" aria-label="افزودن همکار به چت" title="افزودن همکار" onclick="CHAT.pick=new Set();CHAT.q='';chatShow('add')">＋</button><span class="dkc-more-w"><button type="button" class="dkc-ib dkc-more" aria-label="گزینه‌ها" aria-haspopup="menu" aria-expanded="${CHAT.menu}" onclick="CHAT.menu=!CHAT.menu;chatRender()">⋮</button>${menu}</span>`)}
    <div class="dkc-msgs" id="dkc-msgs" role="log" aria-live="polite" aria-label="پیام‌ها" tabindex="0" onscroll="chatOnScroll()"></div>
    <button type="button" class="dkc-newb" id="dkc-newb" hidden onclick="chatScrollEnd(true)">پیام تازه ↓</button>
    <div class="dkc-typing" id="dkc-typing" aria-live="polite"></div>
    <div class="dkc-emo" id="dkc-emo" hidden></div>
    <div class="dkc-comp"><button type="button" class="dkc-ib" aria-label="پیوست فایل" title="پیوست فایل (حداکثر ۱۰۰ مگابایت؛ بعد از دانلود از سرور پاک می‌شود)" onclick="document.getElementById('dkc-file').click()">📎</button>
      <input type="file" id="dkc-file" hidden onchange="if(this.files[0]) chatUpload(this.files[0]); this.value=''"/>
      <button type="button" class="dkc-ib" aria-label="ایموجی" title="ایموجی" onclick="chatEmojiToggle()">😊</button>
      <textarea id="dkc-in" data-latin rows="1" maxlength="4000" placeholder="پیام بنویسید…" aria-label="متن پیام" enterkeyhint="send"></textarea>
      <button type="button" class="dkc-send" id="dkc-send" aria-label="ارسال" title="ارسال (Enter)" onclick="chatSend()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg></button></div>
    <div class="dkc-up" id="dkc-up" hidden></div>`;
}
const chatDraft = {};
function chatBindComposer(){
  const t = document.getElementById('dkc-in'); if(!t) return;
  t.value = chatDraft[CHAT.conv] || ''; chatGrow(t);
  t.addEventListener('input', ()=>{ chatDraft[CHAT.conv] = t.value; chatGrow(t); const n = Date.now(); if(t.value.trim() && n - CHAT.typingSentAt > 2500){ CHAT.typingSentAt = n; chatApi('chat_typing', {method:'POST', body:{ convId:CHAT.conv }}).catch(()=>{}); } });
  t.addEventListener('keydown', e=>{ if(e.key==='Enter' && !e.shiftKey && !e.isComposing && e.keyCode!==229){ e.preventDefault(); chatSend(); } });
  t.addEventListener('paste', e=>{ const f = e.clipboardData && e.clipboardData.files && e.clipboardData.files[0]; if(f){ e.preventDefault(); chatUpload(f); } });
  setTimeout(()=>t.focus(), 30);
}
const chatGrow = t => { t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 110) + 'px'; };
/* لینک = هر چیزی که با http:// ، https:// یا www. شروع شود تا اولین فاصله یا خط جدید، دقیقاً همان‌طور که فرستاده شده (حرف فارسی، رقم فارسی، %، # و … هیچ‌کدام تغییر نمی‌کند).
   فقط علامت‌های نگارشیِ انتهای جمله (. ، , ; : ! ؟ ؛ و پرانتز بسته‌ی بی‌جفت) از آخر لینک جدا می‌شوند. متن اطرافش escape می‌شود. */
function chatLinkify(s){
  s = String(s==null ? '' : s); const out = []; let last = 0; const re = /(?:https?:\/\/|www\.)[^\s<>"]+/gi; let m;
  while((m = re.exec(s))){
    let url = m[0].replace(/[۰-۹٠-٩]/g, d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d) >= 0 ? '۰۱۲۳۴۵۶۷۸۹'.indexOf(d) : '٠١٢٣٤٥٦٧٨٩'.indexOf(d)));   /* رقم فارسی در آدرس کار نمی‌کند: همیشه انگلیسی */
    for(;;){ const c = url.slice(-1); if(/[.,;:!?؟،؛'"»]/.test(c) || (c===')' && (url.match(/\(/g)||[]).length < (url.match(/\)/g)||[]).length)){ url = url.slice(0, -1); } else break; }
    if(!/^(?:https?:\/\/|www\.)./i.test(url)){ continue; }
    const href = /^www\./i.test(url) ? 'http://' + url : url;
    out.push(chatE(s.slice(last, m.index)).replace(/\n/g, '<br>'), `<a href="${chatE(href)}" target="_blank" rel="noopener noreferrer nofollow" dir="ltr" class="dkc-a">${chatE(url)}</a>`);
    last = m.index + url.length; re.lastIndex = last;
  }
  out.push(chatE(s.slice(last)).replace(/\n/g, '<br>')); return out.join('');
}
function chatSize(n){ return n >= 1048576 ? (n/1048576).toFixed(1).replace('.0', '') + ' مگابایت' : Math.max(1, Math.round(n/1024)) + ' کیلوبایت'; }
function chatDayLabel(at){
  const d = String(at||'').slice(0, 10), t = new Date(), pad = n=>String(n).padStart(2, '0'), key = x=>`${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}`, y = new Date(t.getTime() - 86400000);
  return d===key(t) ? 'امروز' : d===key(y) ? 'دیروز' : isoToFaDateTime(at).date;
}
function chatSeen(m){ const c = chatCur(); if(!c) return false; const others = (c.members||[]).filter(x=>String(x)!==chatMe()); return others.length > 0 && others.every(x=>(CHAT.reads[x]||0) >= m.id); }
function chatMsgHtml(m, prev){
  const mine = String(m.user)===chatMe(), c = chatCur(), group = c && c.type==='group';
  const day = !prev || String(prev.at).slice(0, 10)!==String(m.at).slice(0, 10) ? `<div class="dkc-day"><span>${chatDayLabel(m.at)}</span></div>` : '';
  if(m.kind==='system') return `${day}<div class="dkc-sys" data-id="${m.id}"><span>${chatE(m.body)}</span></div>`;
  let body;
  if(m.deleted) body = '<span class="dkc-del" data-latin>این پیام پاک شد</span>';
  else if(m.file){
    const f = m.file, state = f.gone ? '<span class="dkc-fs">دریافت شد و از سرور پاک شد</span>' : (mine ? `<span class="dkc-fs">منتظر دانلود گیرنده‌ها</span>` : `<button type="button" class="dkc-dl" title="${f.got ? 'دانلود دوباره' : 'دانلود'}" aria-label="دانلود" onclick="chatDownload(${f.id})"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11M7.5 11 12 15.5 16.5 11M5 20h14"/></svg></button>`);
    body = `<div class="dkc-file ${f.gone ? 'gone' : ''}"><span class="dkc-fi" aria-hidden="true">📄</span><span class="dkc-fm"><b dir="auto">${chatE(f.name)}</b><small>${chatSize(f.size)}</small></span>${state}</div>${m.body ? `<div class="dkc-txt" data-latin dir="auto">${chatLinkify(m.body)}</div>` : ''}`;
  } else body = `<div class="dkc-txt" data-latin dir="auto">${chatLinkify(m.body)}</div>`;
  const tick = mine && !m.deleted ? `<i class="dkc-tk ${chatSeen(m) ? 'seen' : ''}" role="img" aria-label="${chatSeen(m) ? 'خوانده شد' : 'ارسال شد'}">${chatSeen(m) ? '✓✓' : '✓'}</i>` : '';
  return `${day}<div class="dkc-m ${mine ? 'mine' : 'other'}" data-id="${m.id}">${!mine && group ? `<span class="dkc-who">${chatE(chatName(m.user))}</span>` : ''}
    <div class="dkc-b">${body}<span class="dkc-meta"><time>${isoToFaDateTime(m.at).time}</time>${tick}</span>${mine && !m.deleted ? `<button type="button" class="dkc-x" aria-label="پاک کردن پیام" title="پاک کردن" onclick="chatDeleteMsg(${m.id})">✕</button>` : ''}</div></div>`;
}
function chatFillMsgs(scrollEnd){
  const box = document.getElementById('dkc-msgs'); if(!box) return; const keepTop = box.scrollTop;
  box.innerHTML = CHAT.msgs.map((m, i)=>chatMsgHtml(m, CHAT.msgs[i-1])).join('') || '<div class="dkc-empty">هنوز پیامی نیست. اولین پیام را بفرستید.</div>';
  box.scrollTop = scrollEnd ? box.scrollHeight : keepTop;
  chatTypingUi();
}
function chatNearEnd(){ const b = document.getElementById('dkc-msgs'); return !b || b.scrollHeight - b.scrollTop - b.clientHeight < 90; }
function chatScrollEnd(smooth){ const b = document.getElementById('dkc-msgs'); if(b) b.scrollTo({ top:b.scrollHeight, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); CHAT.newBelow = false; const n = document.getElementById('dkc-newb'); if(n) n.hidden = true; chatMarkRead(); }
function chatTypingUi(){
  const el = document.getElementById('dkc-typing'); if(!el) return; const names = CHAT.typing.map(chatName);
  el.innerHTML = names.length ? `<span class="dkc-dots" aria-hidden="true"><i></i><i></i><i></i></span><span>${chatE(names.slice(0, 2).join('، '))} در حال نوشتن…</span>` : '';
}
async function chatOnScroll(){
  const b = document.getElementById('dkc-msgs'); if(!b) return;
  if(chatNearEnd()){ CHAT.newBelow = false; const n = document.getElementById('dkc-newb'); if(n) n.hidden = true; chatMarkRead(); }
  if(b.scrollTop < 40 && CHAT.more && !CHAT.loadingOld && CHAT.oldest){
    CHAT.loadingOld = true; const h = b.scrollHeight;
    try{ const r = await chatApi(`chat_history&conv=${CHAT.conv}&before=${CHAT.oldest}`); CHAT.msgs = r.msgs.concat(CHAT.msgs); CHAT.more = r.more; CHAT.oldest = CHAT.msgs[0] ? CHAT.msgs[0].id : 0; chatFillMsgs(false); const nb = document.getElementById('dkc-msgs'); if(nb) nb.scrollTop = nb.scrollHeight - h; }catch(e){}
    CHAT.loadingOld = false;
  }
}
/* ---------- ارسال، فایل، حذف ---------- */
async function chatSend(){
  const t = document.getElementById('dkc-in'); if(!t) return; const body = t.value.trim(); if(!body || CHAT.sending) return;
  CHAT.sending = true; const s = document.getElementById('dkc-send'); if(s) s.disabled = true;
  try{ await chatApi('chat_send', {method:'POST', body:{ convId:CHAT.conv, body }}); t.value = ''; chatDraft[CHAT.conv] = ''; chatGrow(t); CHAT.typingSentAt = 0; await chatSync(true, true); }
  catch(e){ showToast(e.message); }
  CHAT.sending = false; if(s) s.disabled = false; t.focus();
}
const CHAT_OK_EXT = ['jpg','jpeg','png','gif','webp','pdf','doc','docx','xls','xlsx','ppt','pptx','csv','txt','zip','mp3','mp4'];
function chatUpload(file){
  const ext = String(file.name).split('.').pop().toLowerCase();
  if(CHAT.uploading){ showToast('یک فایل در حال ارسال است'); return; }
  if(!CHAT_OK_EXT.includes(ext)){ showToast('این نوع فایل مجاز نیست'); return; }
  if(file.size > 100*1048576){ showToast('حجم فایل نباید بیشتر از ۱۰۰ مگابایت باشد'); return; }
  const fd = new FormData(); fd.append('convId', CHAT.conv); fd.append('file', file); const cap = document.getElementById('dkc-in'); if(cap && cap.value.trim()){ fd.append('caption', cap.value.trim()); }
  const bar = document.getElementById('dkc-up'), x = new XMLHttpRequest(); CHAT.uploading = x;
  const show = (pct) => { if(bar){ bar.hidden = false; bar.innerHTML = `<span>${chatE(file.name)} — ${fmtNum(pct)}٪</span><i style="width:${pct}%"></i><button type="button" class="dkc-ib" aria-label="لغو ارسال" onclick="CHAT.uploading&&CHAT.uploading.abort()">✕</button>`; } };
  show(0); x.open('POST', 'api.php?action=chat_upload'); x.withCredentials = true;
  x.upload.onprogress = e=>{ if(e.lengthComputable) show(Math.round(e.loaded*100/e.total)); };
  const done = ()=>{ CHAT.uploading = null; if(bar){ bar.hidden = true; bar.innerHTML = ''; } };
  x.onload = async ()=>{ let j = {}; try{ j = JSON.parse(x.responseText); }catch(e){} done(); if(x.status>=200 && x.status<300 && !j.error){ if(cap && cap.value.trim()){ cap.value = ''; chatDraft[CHAT.conv] = ''; chatGrow(cap); } await chatSync(true, true); } else showToast(j.error || 'ارسال فایل ناموفق بود'); };
  x.onerror = ()=>{ done(); showToast('اتصال به سرور برقرار نشد'); }; x.onabort = ()=>{ done(); showToast('ارسال لغو شد'); };
  x.send(fd);
}
function chatDownload(id){
  const a = document.createElement('a'); a.href = 'api.php?action=chat_download&id=' + id; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(()=>chatSync(true, false, true), 2500); setTimeout(()=>chatSync(true, false, true), 7000);
}
async function chatDeleteMsg(id){ if(!await dkConfirm('این پیام برای همه پاک شود؟')) return; try{ await chatApi('chat_delete_msg', {method:'POST', body:{ id }}); await chatSync(true, false, true); }catch(e){ showToast(e.message); } }
async function chatRenameGroup(){
  CHAT.menu = false; const c = chatCur(); const t = prompt('نام گروه:', c && c.title || ''); if(t===null) return;
  try{ await chatApi('chat_rename', {method:'POST', body:{ convId:CHAT.conv, title:t }}); await chatSync(true); chatRender(); }catch(e){ showToast(e.message); }
}
async function chatLeave(){
  CHAT.menu = false; const c = chatCur(); if(!c || !await dkConfirm(c.type==='group' ? 'از این گروه خارج شوید؟' : 'این چت از فهرست شما برداشته شود؟')) return;
  try{ await chatApi('chat_leave', {method:'POST', body:{ convId:CHAT.conv }}); CHAT.conv = 0; await chatSync(true); chatShow('list'); }catch(e){ showToast(e.message); }
}
function chatMarkRead(){
  if(CHAT.view!=='conv' || !CHAT.open || document.hidden || !CHAT.msgs.length) return;
  const top = CHAT.msgs[CHAT.msgs.length-1].id; if(top <= CHAT.readSent || !chatNearEnd()) return; CHAT.readSent = top;
  chatApi('chat_read', {method:'POST', body:{ convId:CHAT.conv, upTo:top }}).then(()=>{ const c = chatCur(); if(c){ c.unread = 0; CHAT.unread = CHAT.convs.reduce((s, x)=>s + x.unread, 0); chatBadges(); } }).catch(()=>{});
}
/* ---------- همگام‌سازی ---------- */
async function chatSync(force, scrollEnd, full){
  if(CHAT.inflight && !force) return; CHAT.inflight = true; CHAT.lastTick = Date.now();
  const inConv = CHAT.open && CHAT.view==='conv' && CHAT.conv, doFull = inConv && (full || !CHAT.lastId || (++CHAT.syncN % 8)===0);
  try{
    const r = await chatApi(`chat_sync&conv=${inConv ? CHAT.conv : 0}&after=${inConv && !doFull ? CHAT.lastId : 0}&ver=${CHAT.ver}`);
    const prevUnread = CHAT.unread; CHAT.unread = r.unread; CHAT.online = new Set(r.online||[]); CHAT.ver = r.ver;
    if(r.convs){ CHAT.convs = r.convs; }
    if(!CHAT.seeded){ CHAT.seeded = true; CHAT.prevUnread = r.unread; if(CHAT.open && CHAT.view==='list') chatRender(); }
    else if(r.unread > prevUnread){ chatNotify(); }
    if(inConv && r.msgs){
      const hadSig = chatSig(CHAT.msgs), wasNear = chatNearEnd();
      if(doFull) CHAT.msgs = r.msgs; else { const have = new Set(CHAT.msgs.map(m=>m.id)); r.msgs.forEach(m=>{ if(!have.has(m.id)) CHAT.msgs.push(m); }); }
      CHAT.oldest = CHAT.msgs[0] ? CHAT.msgs[0].id : 0; CHAT.lastId = CHAT.msgs.length ? CHAT.msgs[CHAT.msgs.length-1].id : CHAT.lastId; if(doFull && CHAT.more===false && CHAT.msgs.length>=100) CHAT.more = true;
      const reads = JSON.stringify(r.reads||{}) !== JSON.stringify(CHAT.reads); CHAT.reads = r.reads || {};
      CHAT.typing = r.typing || [];
      if(hadSig!==chatSig(CHAT.msgs) || reads || scrollEnd){
        const newMine = CHAT.msgs.some(m=>m.id > (hadSig ? +hadSig.split('|')[0] : 0) && String(m.user)===chatMe());
        chatFillMsgs(false);
        if(scrollEnd || wasNear || newMine) chatScrollEnd(false); else { CHAT.newBelow = true; const n = document.getElementById('dkc-newb'); if(n) n.hidden = false; }
      } else chatTypingUi();
      chatTypingUi(); chatMarkRead();
      const sub = document.getElementById('dkc-sub'), c = chatCur(); if(sub && c && c.type==='direct'){ const o = chatOnline(chatOther(c)); sub.textContent = o ? 'آنلاین' : 'آفلاین'; sub.className = o ? 'on' : ''; }
    } else if(CHAT.open && CHAT.view==='list' && r.convs && !document.activeElement.closest?.('.dkc-s')) chatRender();
    chatBadges();
  }catch(e){ /* قطع موقت: دور بعد دوباره */ }
  CHAT.inflight = false;
}
const chatSig = ms => ms.length ? `${ms[ms.length-1].id}|${ms.map(m=>`${m.id}${m.deleted?'d':''}${m.file ? (m.file.gone?'g':'')+(m.file.got?'k':'') : ''}`).join(',')}` : '';
/* ---------- اعلان و نشانه‌ها ---------- */
function chatBadges(){
  const n = CHAT.unread || 0, b = document.getElementById('dkc-badge');
  if(b){ b.textContent = n > 99 ? '۹۹+' : fmtNum(n); b.style.display = n ? '' : 'none'; }
  const base = (document.title || '').replace(/^\(\d+\)\s*/, ''); document.title = n ? `(${n}) ${base}` : base;
}
let CHAT_AC = null;
function chatNotify(){
  if(!chatSoundOn() || (CHAT.open && CHAT.view==='conv' && !document.hidden)) return;
  try{ CHAT_AC = CHAT_AC || new (window.AudioContext || window.webkitAudioContext)(); const o = CHAT_AC.createOscillator(), g = CHAT_AC.createGain(); o.type = 'sine'; o.frequency.value = 880; g.gain.setValueAtTime(0.0001, CHAT_AC.currentTime); g.gain.exponentialRampToValueAtTime(0.12, CHAT_AC.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, CHAT_AC.currentTime + 0.28); o.connect(g); g.connect(CHAT_AC.destination); o.start(); o.stop(CHAT_AC.currentTime + 0.3); }catch(e){}
}
function chatTick(){
  if(!state.authUser || PREVIEW_UID){ const el = document.getElementById('dk-chat'), fb = document.getElementById('dkc-fab'); if(el && !el.hidden){ el.hidden = true; CHAT.open = false; } if(fb) fb.hidden = true; return; }
  chatEnsureDom(); { const fb = document.getElementById('dkc-fab'); if(fb && fb.hidden) fb.hidden = false; }
  const gap = document.hidden ? 30000 : CHAT.open ? (CHAT.view==='conv' ? 2500 : 5000) : 15000;
  if(Date.now() - CHAT.lastTick >= gap) chatSync();
}
setInterval(chatTick, 1000);
document.addEventListener('visibilitychange', ()=>{ if(!document.hidden && state.authUser){ CHAT.lastTick = 0; chatMarkRead(); } });
