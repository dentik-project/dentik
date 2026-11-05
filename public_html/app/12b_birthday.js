/* ======================= پنل پیامک (sms.ir) و تبریک تولد (0026) =======================
   تنظیمات › پنل پیامک: کلید API و شمارهٔ خط. بازاریابی › تبریک تولد: متن پیش‌فرض با {نام}، ساعت ارسال، تولدهای پیش رو و گزارش ارسال‌ها.
   ارسال خودکار: سرور روزی یک بار، با اولین ورود هر کاربر بعد از ساعت ارسال (یا cron سرور: database/cron_birthday.php). */
function settingsSmsHtml(){
  const S = appSettings(); if(!S.loaded) return '<div class="card card-pad" style="color:var(--ink-faint)">در حال خواندن…</div>';
  const c = S.sms || {}, ro = !perm('smsSettings.edit');
  /* دو بخش: تنظیمات اتصال (سرویس‌دهنده، کلید، خط) در یک ردیف · بررسی اتصال (اعتبار / پیام آزمایشی، هرکدام با نتیجه‌اش در همان ردیف) */
  const prov = c.provider || 'smsir', out = (id) => `<span id="${id}" class="sms-out"></span>`;
  return `<div class="card card-pad" style="max-width:820px">
    <div class="st-sec"><div class="st-h">تنظیمات اتصال</div>
      <div class="st-d">کلید API را از پنل سرویس‌دهنده (برای sms.ir: «برنامه‌نویسان › کلید API») بسازید. کلید پس از ذخیره نمایش داده نمی‌شود.</div>
      <div style="display:grid;grid-template-columns:1fr 1.4fr 1fr;gap:12px"><div class="field"><label>سرویس‌دهنده</label><select id="sms-prov" ${ro?'disabled':''}><option value="smsir" ${prov==='smsir' ? 'selected' : ''}>sms.ir</option></select></div>
        <div class="field"><label>کلید API</label><input id="sms-key" type="password" autocomplete="new-password" ${ro?'disabled':''} placeholder="${c.hasKey ? '•••••••• ثبت شده' : 'کلید API'}"/></div>
        <div class="field"><label>شمارهٔ خط ارسال</label><input id="sms-line" class="num" ${ro?'disabled':''} value="${coEsc(c.lineNumber||'')}" placeholder="مثلاً 30007732000000" style="direction:ltr;text-align:left"/></div></div>
      ${ro ? '' : `<div class="st-actions"><button class="btn" onclick="saveSmsSettings()">ثبت</button>${c.hasKey ? '<span class="fin-dim">برای تغییر کلید، کلید تازه را بنویسید.</span>' : ''}</div>`}</div>
    ${ro ? '' : `<div class="st-sec"><div class="st-h">بررسی اتصال</div>
      <div class="sms-row"><button class="btn secondary" onclick="smsCredit()">نمایش اعتبار باقی‌مانده</button>${out('sms-credit-out')}</div>
      <div class="sms-row"><input id="sms-test-mobile" class="num" placeholder="شمارهٔ موبایل برای پیام آزمایشی" style="direction:ltr;text-align:left;max-width:260px"/><button class="btn secondary" onclick="smsTest()">ارسال پیام آزمایشی</button>${out('sms-test-out')}</div></div>`}
    ${typeof ceoWeeklySettingsHtml==='function' && (perm('smsSettings.edit') || perm('smsSettings.view')) ? ceoWeeklySettingsHtml(ro) : ''}
    <div id="sms-result" class="de-hint"${smsMsgAttr()}</div></div>`;
}
async function saveSmsSettings(){
  const v = id => (document.getElementById(id)||{}).value || '';
  try{ await api('app_settings_save', {method:'POST', body:{ key:'sms', value:{ provider:v('sms-prov') || 'smsir', apiKey:v('sms-key').trim(), lineNumber:toLatinDigits(v('sms-line')).trim() } }});
    APP_SET.loaded = false; appSettings(); showToast('تنظیمات پیامک ثبت شد'); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
/* نتیجهٔ آخرین کار پیامک (ارسال، آزمایش، اعتبار) در state می‌ماند تا با رندر دوباره پاک نشود؛ خطا اگر جایش نبود با پیغام دیده می‌شود */
const smsOut = (t, ok) => { state.smsMsg = { t, ok }; const el = document.getElementById('sms-result'); if(el){ el.textContent = t; el.style.color = ok ? 'var(--green)' : 'var(--red)'; } else if(!ok) alert(t); };
const smsMsgAttr = () => state.smsMsg ? ` style="margin-top:8px;color:${state.smsMsg.ok ? 'var(--green)' : 'var(--red)'}">${coEsc(state.smsMsg.t)}` : ` style="margin-top:8px">`;
const smsInline = (id, t, ok) => { const el = document.getElementById(id); if(el){ el.textContent = t; el.style.color = ok ? 'var(--green)' : 'var(--red)'; } else if(!ok) alert(t); };
async function smsCredit(){ smsInline('sms-credit-out', 'در حال بررسی…', true); try{ const r = await api('sms_credit'); smsInline('sms-credit-out', `اعتبار باقی‌مانده: ${fmtNum(Math.round(+r.credit||0))}`, true); }catch(e){ smsInline('sms-credit-out', e.message, false); } }
async function smsTest(text){
  const m = toLatinDigits((document.getElementById('sms-test-mobile')||{}).value||'').trim(); if(!m){ alert('شمارهٔ موبایل را بنویسید.'); return; }
  try{ await api('sms_test', {method:'POST', body:{ mobile:m, text: text || '' }}); smsInline('sms-test-out', 'پیام آزمایشی ارسال شد', true); BDAY.log = null; }catch(e){ smsInline('sms-test-out', e.message, false); }
}

/* ---- بازاریابی › تبریک تولد ---- */
let BDAY = { log:null, loading:false };
function bdayLog(){ if(!BDAY.log && !BDAY.loading){ BDAY.loading = true; api('sms_log_list').then(r=>{ BDAY.log = (r||[]).map(x=>({ ...x, id:+x.id, customerId:+x.customer_id||0, key:+x.date_key||0 })); BDAY.loading = false; render(); }).catch(()=>{ BDAY.log = []; BDAY.loading = false; }); } return BDAY.log || []; }
/* تولدهای n روز آینده از پروندهٔ اشخاص */
function bdayUpcoming(days){
  const t = getCurrentPersianYMD(), ty = parseFa(t.year), today = mkDayNum(t.year, t.month, t.day), out = [];
  CUSTOMERS.forEach(c=>{
    if(c.mergedInto || !c.birthMonth || !(parseFa(c.birthDay) > 0) || ['supplier','employee'].includes(c.personType)) return;
    let dn = mkDayNum(String(ty), c.birthMonth, c.birthDay); if(dn===null) return;
    if(dn < today) dn = mkDayNum(String(ty+1), c.birthMonth, c.birthDay);
    const left = dn - today; if(left <= days) out.push({ c, left, y: dn===mkDayNum(String(ty), c.birthMonth, c.birthDay) ? ty : ty+1 });
  });
  return out.sort((a, b)=>a.left-b.left);
}
function mkBirthdayHtml(){
  const S = appSettings(); if(!S.loaded) return pageShell({ title:'تبریک تولد', body:'<div class="tf-note">در حال خواندن…</div>' });
  smsPre();
  const b = S.birthday || {}, sms = S.sms || {}, ed = perm('smsMessage.birthday'), log = bdayLog();
  const t = getCurrentPersianYMD(), sentThisYear = new Set(log.filter(x=>x.kind==='birthday' && x.status==='sent' && Math.floor(x.key/10000)===parseFa(t.year)).map(x=>x.customerId));
  const up = bdayUpcoming(366), people = CUSTOMERS.filter(c=>!c.mergedInto && !['supplier','employee'].includes(c.personType));
  const withBirth = people.filter(c=>c.birthMonth && c.birthDay && parseFa(c.birthDay) > 0).length, next30 = up.filter(r=>r.left<=30).length;
  const upCols = [
    { id:'name', label:'شخص', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.c.name, text:r=>r.c.name, cell:r=>customerLinkHtml(r.c.id, r.c.name) },
    { id:'phone', label:'موبایل', text:r=>r.c.phone||'', cell:r=>r.c.phone ? faDigits(r.c.phone) : '<span class="fin-a-payment">ندارد</span>' },
    { id:'date', label:'تولد', sort:r=>r.left, text:r=>`${r.c.birthDay} ${r.c.birthMonth}`, cell:r=>`${faDigits(parseFa(r.c.birthDay))} ${r.c.birthMonth}` },
    { id:'left', label:'مانده', sort:r=>r.left, text:r=>r.left, cell:r=>r.left===0 ? stPill('امروز','g') : `${fmtNum(r.left)} روز` },
    { id:'sent', label:'پیام امسال', filter:'select', options:[['all','همه'],['yes','ارسال شده'],['no','ارسال نشده']], match:(r,v)=>sentThisYear.has(r.c.id)===(v==='yes'), text:r=>sentThisYear.has(r.c.id)?'ارسال شده':'', cell:r=>sentThisYear.has(r.c.id) ? stPill('ارسال شده','g') : '—' },
  ];
  const logCols = [
    { id:'date', label:'زمان', sort:x=>x.id, text:x=>x.created_at, cell:x=>{ const f = isoToFaDateTime(x.created_at); return `<span class="num">${f.date} ${f.time||''}</span>`; } },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'],['birthday','تبریک تولد'],['test','آزمایشی']], match:(x,v)=>x.kind===v, text:x=>x.kind==='birthday'?'تبریک تولد':'آزمایشی', cell:x=>x.kind==='birthday'?'تبریک تولد':'آزمایشی' },
    { id:'name', label:'شخص', align:'right', keepDigits:true, filter:true, text:x=>(custById(x.customerId)||{}).name||'', cell:x=>x.customerId ? customerLinkHtml(x.customerId, (custById(x.customerId)||{}).name||'') : '—' },
    { id:'mobile', label:'موبایل', text:x=>x.mobile, cell:x=>faDigits(x.mobile) },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['sent','ارسال شد'],['failed','ناموفق']], match:(x,v)=>x.status===v, text:x=>x.status, cell:x=>x.status==='sent' ? stPill('ارسال شد','g') : stPill('ناموفق','r') },
    { id:'error', label:'توضیح', align:'right', ellipsis:true, text:x=>x.error||x.text||'', cell:x=>mkEsc(x.error || x.text || '') },
  ];
  const sum = `<div class="bday-sum"><b class="num">${fmtNum(withBirth)}</b> نفر از <span class="num">${fmtNum(people.length)}</span> مشتری و سرنخ تاریخ تولد دارند؛ <b class="num">${fmtNum(next30)}</b> تولد در ۳۰ روز آینده
    ${withBirth < people.length / 10 ? `<div class="de-hint">بیشتر اشخاص تاریخ تولد ندارند (در اطلاعات نرم‌افزار قبلی و دیدار هم نبود)؛ تاریخ تولد را در پروندهٔ شخص یا فرم فروش ثبت کنید تا تبریک برایشان برود.</div>` : ''}</div>`;
  const settings = `<div class="card card-pad bday-set">
    <div class="bday-row">
      <label class="ts-row" style="margin:0"><input type="checkbox" id="bd-on" ${b.enabled?'checked':''} ${ed?'':'disabled'}/> ارسال خودکار تبریک تولد</label>
      <span class="de-hint" style="margin:0">ساعت ارسال</span><select id="bd-hour" ${ed?'':'disabled'}>${Array.from({length:14}, (_, i)=>i+8).map(h=>`<option value="${h}" ${(+b.hour||10)===h?'selected':''}>${faDigits(h)}:۰۰</option>`).join('')}</select>
      ${sms.hasKey ? '<span class="de-hint" style="margin:0;color:var(--green)">پنل پیامک وصل است</span>' : `<span class="de-hint" style="margin:0;color:var(--red)">کلید پنل پیامک ثبت نشده — تنظیمات › پنل پیامک</span>`}
    </div>
    <div class="field" style="margin-top:10px"><label>متن پیام (به‌جای {نام} نام شخص می‌آید)</label><textarea id="bd-text" ${ed?'':'disabled'} placeholder="{نام} عزیز، تولدتان مبارک! …">${mkEsc(b.text||'')}</textarea></div>
    ${ed ? `<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" onclick="saveBirthdaySettings()">ثبت</button>
      <input id="sms-test-mobile" class="num" placeholder="موبایل برای آزمایش" style="max-width:180px;direction:ltr"/><button class="btn secondary" onclick="smsTest(document.getElementById('bd-text').value)">ارسال آزمایشی همین متن</button>
      <button class="btn secondary" onclick="birthdaySendNow()">ارسال تبریک امروز همین الان</button></div><div id="sms-result" class="de-hint"${smsMsgAttr()}</div>` : ''}
  </div>`;
  void logCols;
  const body = dentikTable('bdayUp', { cols:upCols, list:up, emptyText:'هیچ شخصی تاریخ تولد ندارد (تاریخ تولد در پروندهٔ شخص)' });
  return pageShell({ title:'تبریک تولد', tools:dtSearchBoxHtml('bdayUp', upCols), body:`${settings}${sum}${body}
    <div class="tf-note">هر روز ساعت انتخاب‌شده (با اولین ورود یک کاربر به نرم‌افزار بعد از آن ساعت) به کسانی که امروز تولدشان است و امسال پیام نگرفته‌اند، پیام فرستاده می‌شود. برای ارسال دقیق سر ساعت، در cPanel یک Cron ساعتی برای database/cron_birthday.php بگذارید.</div>` });
}
async function saveBirthdaySettings(){
  const v = id => (document.getElementById(id)||{}).value || '';
  const val = { enabled: !!(document.getElementById('bd-on')||{}).checked, hour: +v('bd-hour') || 10, text: v('bd-text').trim() };
  if(val.enabled && !val.text){ alert('متن پیام تبریک را بنویسید.'); return; }
  try{ await api('app_settings_save', {method:'POST', body:{ key:'birthday', value:val }}); APP_SET.birthday = val; showToast('ثبت شد'); render(); }
  catch(e){ alert(e.message||'خطا در ثبت'); }
}
async function birthdaySendNow(){
  if(!await dkConfirm('تبریک تولد امروز (به کسانی که امسال پیام نگرفته‌اند) همین الان ارسال شود؟')) return;
  try{ const r = await api('birthday_run', {method:'POST', body:{ force:true }}); BDAY.log = null;
    smsOut(r.skipped ? 'متن پیام خالی است' : `${fmtNum(r.sent||0)} پیام ارسال شد${r.failed ? `، ${fmtNum(r.failed)} ناموفق: ${r.error||''}` : ''}`, !r.failed); render(); }
  catch(e){ smsOut(e.message, false); }
}
/* بعد از ورود: سرور خودش تصمیم می‌گیرد امروز وقت ارسال هست یا نه */
function birthdayAutoRun(){ if(state.authUser) api('birthday_run', {method:'POST', body:{}}).catch(()=>{}); }
