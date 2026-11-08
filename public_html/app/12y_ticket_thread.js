/* ======================= تیکت دوطرفه (0109) =======================
   گفتگوی هر تیکت: پیام اول = شرح درخواست‌دهنده؛ بعد پاسخ‌های پشتیبانی و درخواست‌دهنده. وضعیت‌ها: در حال بررسی ← در حال انجام ←
   «منتظر پاسخ کاربر» (بعد از پاسخ پشتیبانی) ← «پاسخ کاربر» (بعد از پاسخ درخواست‌دهنده) ← انجام شده / رد شده.
   هر دو طرف همین بدنه را می‌بینند: درخواست‌دهنده از «تیکت‌های من»، پشتیبانی از فرم تیکت در صفحهٔ تیکت‌ها. */
const FBT = { msgs:{}, pending:{} };
const fbParseFiles = v => { try{ const a = typeof v==='string' ? JSON.parse(v||'[]') : v; return Array.isArray(a) ? a : []; }catch(e){ return []; } };
/* پیوست تیکت (۰۱۲۲): فایل‌ها با همان آپلود استاندارد بالا می‌روند و با پیام ثبت می‌شوند */
const FBT_CLIP = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-8.5 8.5a5.5 5.5 0 0 1-7.8-7.8l8.5-8.5a3.7 3.7 0 0 1 5.2 5.2l-8.5 8.5a1.8 1.8 0 0 1-2.6-2.6l7.8-7.8"/></svg>';
const fbHasFiles = f => !!((f.files && f.files.length) || f.nMsgFiles);
const fbtEsc = x => String(x==null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const fbIsImg = x => /\.(jpe?g|png|gif|webp)$/i.test(String(x && x.path || ''));
/* فایل‌های هر پیام زیر خودِ پیام می‌آیند (نه داخل فیلدهای فرم)؛ کلیک = نمایش در پاپ‌آپ، نه صفحهٔ جدید */
function fbFilesHtml(files){ files = fbParseFiles(files); return files.length ? `<div class="fbt-files">${files.map(x=>`<a class="fbt-file ${fbIsImg(x) ? 'img' : ''}" href="${fbtEsc(x.path)}" onclick="return fbOpenFile(this.getAttribute('href'), this.getAttribute('data-n'), event)" data-n="${fbtEsc(x.name||'فایل')}" title="${fbtEsc(x.name||'فایل')}">${fbIsImg(x) ? `<img src="${fbtEsc(x.path)}" alt="" loading="lazy"/>` : `${FBT_CLIP} ${fbtEsc(x.name||'فایل')}`}</a>`).join('')}</div>` : ''; }
function fbOpenFile(path, name, ev){
  if(ev){ ev.preventDefault(); ev.stopPropagation(); }
  const old = document.getElementById('fbt-viewer'); if(old) old.remove();
  const isImg = /\.(jpe?g|png|gif|webp)$/i.test(path), isPdf = /\.pdf$/i.test(path);
  const body = isImg ? `<img src="${fbtEsc(path)}" alt=""/>` : isPdf ? `<iframe src="${fbtEsc(path)}" title="${fbtEsc(name)}"></iframe>` : `<div class="fbt-vnone">${fbtEsc(name||'فایل')}<br><a class="btn" href="${fbtEsc(path)}" download>دانلود فایل</a></div>`;
  const d = document.createElement('div'); d.id = 'fbt-viewer'; d.className = 'fbt-viewer';
  d.innerHTML = `<div class="fbt-vbox">${body}</div><button type="button" class="fbt-vx" aria-label="بستن">✕</button>`;
  d.addEventListener('click', e=>{ if(!e.target.closest('.fbt-vbox a, .fbt-vbox iframe')) d.remove(); });
  document.body.appendChild(d);
  return false;
}
document.addEventListener('keydown', e=>{ if(e.key==='Escape'){ const v = document.getElementById('fbt-viewer'); if(v){ v.remove(); e.stopImmediatePropagation(); e.preventDefault(); } } }, true);
/* فایل‌های در انتظار ارسال: فقط آیکون سنجاق (چند فایل همزمان) + چیپ‌های کوچک */
function fbAttachHtml(key){ const L = FBT.pending[key] || []; return `<span class="fbt-attach"><label class="fbt-pin" title="پیوست فایل (چند فایل)">${FBT_CLIP.replace(/13/g, '17')}<input type="file" multiple style="display:none" onchange="fbUpload(this,'${key}')"/></label>${L.map((x, i)=>`<span class="fbt-chip">${fbtEsc(x.name)} <a onclick="fbUnattach('${key}',${i})">✕</a></span>`).join('')}</span>`; }
async function fbUpload(el, key){
  const files = [...el.files]; if(!files.length) return;
  const k = String(key), tid = k==='new' ? 'fb-text' : 'fbt-body-' + k, ta = document.getElementById(tid), keep = ta ? ta.value : '';
  try{
    for(const file of files){
      const fd = new FormData(); fd.append('file', file);
      const res = await fetch('api.php?action=upload_file', { method:'POST', credentials:'include', body:fd }); const data = await res.json(); if(!res.ok) throw new Error((data.error || 'خطا در آپلود') + ' — ' + file.name);
      (FBT.pending[key] = FBT.pending[key] || []).push({ path:data.path, name:data.name });
    }
  }catch(e){ showToast(e.message || 'خطا در آپلود فایل'); }
  render(); const ta2 = document.getElementById(tid); if(ta2 && keep) ta2.value = keep;
}
function fbUnattach(key, i){ (FBT.pending[key]||[]).splice(i, 1); render(); }
async function fbLoadMsgs(id){ try{ FBT.msgs[id] = await api('feedback_msgs&id=' + id); }catch(e){ FBT.msgs[id] = []; } }
function fbtWhen(x){ return typeof histDate==='function' ? histDate(x) : String(x||''); }
/* f = { id, text, fullName?, year, month, day, status } ؛ staff = نمای پشتیبانی */
function fbThreadHtml(f, staff){
  const msgs = FBT.msgs[f.id];
  if(msgs===undefined){ fbLoadMsgs(f.id).then(render); return '<div class="fbt"><div class="fin-dim" style="padding:8px">در حال دریافت گفتگو…</div></div>'; }
  const esc = x => String(x==null ? '' : x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
  const bub = (cls, who, when, text, files) => `<div class="fbt-m ${cls}"><div class="fbt-h"><b>${esc(who)}</b><span class="num">${when}</span></div><div class="fbt-b">${esc(text)}</div>${fbFilesHtml(files)}</div>`;
  const first = f.text ? bub('user', staff ? (f.fullName || 'درخواست‌دهنده') : 'شما', f.year ? fmtDateShort(f.day, f.month, f.year) : '', f.text, f.files) : '';
  const list = msgs.map(m=>bub(+m.is_staff ? 'staff' : 'user', +m.is_staff ? (staff ? (m.full_name || 'پشتیبانی') : 'پشتیبانی') : (staff ? (f.fullName || 'درخواست‌دهنده') : 'شما'), fbtWhen(m.created_at), m.body, m.files)).join('');
  const closed = f.status==='cancelled';
  const hint = f.status==='waiting_user' ? (staff ? 'منتظر پاسخ کاربر است.' : 'پشتیبانی منتظر پاسخ شماست.') : f.status==='user_replied' ? (staff ? 'کاربر پاسخ داده؛ منتظر پاسخ شماست.' : 'پاسخ شما ارسال شد؛ پشتیبانی بررسی می‌کند.') : '';
  const stSel = '';   /* وضعیت بعد از پاسخ پشتیبانی همیشه «منتظر پاسخ کاربر» است؛ فیلد وضعیت فقط یکی (در فرم) */
  return `<div class="fbt"><div class="fbt-top">${feedbackStatusBadge(f.status)}${hint ? `<span class="fbt-hint">${hint}</span>` : ''}</div>
    <div class="fbt-list">${first}${list}</div>
    ${closed && !staff ? '<div class="fin-dim" style="padding:6px 2px">این تیکت رد شده است؛ با ارسال پاسخ دوباره باز می‌شود.</div>' : ''}
    <div class="fbt-new"><textarea id="fbt-body-${f.id}" rows="1" data-no-value-restore oninput="this.style.height='auto';this.style.height=Math.min(this.scrollHeight,140)+'px'" onkeydown="if(event.key==='Enter' && !event.shiftKey){ event.preventDefault(); fbSend(${f.id}, ${staff ? 'true' : 'false'}); }" placeholder="${staff ? 'پاسخ به کاربر…' : 'پاسخ شما…'}"></textarea>${fbAttachHtml(f.id)}${stSel}<button type="button" class="fbt-send" title="ارسال پاسخ" aria-label="ارسال" onclick="fbSend(${f.id}, ${staff ? 'true' : 'false'})"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg></button></div></div>`;
}
async function fbSend(id, staff){
  const el = document.getElementById('fbt-body-' + id), body = el ? el.value.trim() : '';
  const files = FBT.pending[id] || [];
  if(!body && !files.length){ alert('متن پاسخ را بنویسید.'); return; }
  const st = undefined;
  try{
    el.value = ''; el.disabled = true;
    await api('feedback_reply', { method:'POST', body:{ id, body, status:st, files } }); FBT.pending[id] = [];
    await fbLoadMsgs(id);
    await Promise.all([staff ? loadFeedbackList() : loadMyFeedback(), staff ? null : null]);
    showToast('پاسخ ارسال شد'); render();
  }catch(e){ if(el){ el.disabled = false; el.value = body; } alert(e.message || 'خطا در ارسال'); }
}
/* نمای درخواست‌دهنده: فرم گفتگوی یک تیکت من */
function openFbThread(id){ state.fbThread = id; delete FBT.msgs[id]; render(); }
function closeFbThread(){ state.fbThread = null; render(); }
function fbThreadModalHtml(){
  if(!state.fbThread) return '';
  const f = MY_FEEDBACK.find(x=>x.id===state.fbThread); if(!f){ state.fbThread = null; return ''; }
  const info = `<div class="sf-row"><div class="field"><label>عنوان</label><div class="tf-static">${(f.title||'—').replace(/</g,'&lt;')}</div></div><div class="field"><label>اولویت</label><div class="tf-static">${(FEEDBACK_PRIORITY[f.priority]||'متوسط')}</div></div></div>
    <div class="sf-row"><div class="field"><label>تاریخ ثبت</label><div class="tf-static num">${f.year ? fmtDateShort(f.day, f.month, f.year) : '—'}</div></div><div class="field"><label>وضعیت</label><div class="tf-static">${FEEDBACK_STATUS_LABEL[f.status]||f.status}</div></div></div>`;
  return stdFormHtml({ noRecActs:true, entity:'تیکت', isEdit:true, name:f.title || (f.text||'').slice(0, 40), width:640, z:1400, readOnly:true, noPrint:true, onClose:'closeFbThread', body:info + fbThreadHtml(f, false) });
}
