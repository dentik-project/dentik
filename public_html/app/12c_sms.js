/* ======================= منوی «پیامک» (0029) =======================
   ارسال گروهی (گیرندگان بر اساس نوع شخص، کانال جذب، شهر، بخش مشتری، دستهٔ کالای خریده‌شده و زمان آخرین خرید)، تبریک تولد،
   گزارش همهٔ ارسال‌ها و تنظیمات پنل sms.ir. گیرندگان همیشه در سرور از روی همین شرط‌ها حساب می‌شوند. */
ICO.sms = ICO.sms || '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 9h8M8 13h5"/></svg>';
let SMS = { pre:false, aud:null, busy:false };
function smsPre(){
  if(SMS.pre) return; SMS.pre = true;
  Promise.all([CUSTOMERS.length ? 0 : loadCustomers(), MKT_CHANNELS.length ? 0 : loadMktChannels(), PRODUCTS.length ? 0 : loadProducts(), loadSegments()]).then(render).catch(()=>{});
}
const smsF = () => state.smsF = state.smsF || { types:['customer'], channels:[], cities:[], segments:[], lostReasons:[], cats:[], buy:{ mode:'', days:90 } };
/* فیلترهای تاریخ (تاریخ خرید و تاریخ ورود) از انتخابگر تقویم؛ کلید = سال×۱۰۰۰۰ + ماه×۱۰۰ + روز */
const smsCalKey = ctx => { const p = state[ctx+'CalPick']; return p && !state[ctx+'CalCleared'] ? finKey(p.year, p.month, p.day) : 0; };
/* همهٔ شرط‌ها (بدون بازبینی) و با بازبینی (حذف‌شده‌ها و موبایل‌های اصلاح‌شده)؛ همین دو به سرور می‌روند */
function smsBase(){ return Object.assign({}, smsF(), { buyFrom:smsCalKey('smsBuyFrom'), buyTo:smsCalKey('smsBuyTo'), entryFrom:smsCalKey('smsEntFrom'), entryTo:smsCalKey('smsEntTo') }); }
const smsSig = () => JSON.stringify(smsBase());
function smsFilters(){ const r = SMS.rev || {}; return Object.assign(smsBase(), { exclude:[...(r.ex||[])], fix:r.fix||{} }); }
function smsClearPeople(){ smsF().people = []; SMS.aud = null; render(); }
/* از گزارش‌ها: فهرست مشخصی از اشخاص را به صفحهٔ ارسال گروهی می‌برد (people = [{name, mobile, customerId}]) */
function smsSendToPeople(people){
  const L = (people||[]).filter(x=>x && x.mobile); if(!L.length){ showToast('هیچ‌کدام موبایل ندارند'); return; }
  smsF().people = L; SMS.aud = null;
  state.page = 'comm'; state.commTab = 'sms'; state.smsTab = 'group';
  render(); smsPreview();
}
function smsToggle(k, v){ const f = smsF(), a = f[k], i = a.indexOf(v); if(i<0) a.push(v); else a.splice(i, 1); SMS.aud = null; render(); }
function smsChips(k, opts){
  const f = smsF();
  return `<div class="sms-chips">${opts.map(([v, l, n])=>`<button type="button" class="sms-chip ${f[k].includes(v)?'on':''}" onclick="smsToggle('${k}',${typeof v==='number' ? v : `'${String(v).replace(/'/g, "\\'")}'`})">${l}${n!==undefined ? ` <span class="num">${fmtNum(n)}</span>` : ''}</button>`).join('') || '<span class="fin-dim">—</span>'}</div>`;
}
/* طول پیامک فارسی: ۷۰ نویسه تک‌بخشی، هر بخش پیام چندبخشی ۶۷ نویسه */
function smsParts(t){ const n = [...String(t||'')].length, fa = /[^\x00-\x7F]/.test(t||''); const one = fa ? 70 : 160, many = fa ? 67 : 153; return n===0 ? 0 : n<=one ? 1 : Math.ceil(n/many); }
function smsGroupHtml(){
  smsPre();
  const f = smsF(), canSend = perm('smsMessage.send'), S = appSettings();
  const people = CUSTOMERS.filter(c=>!c.mergedInto && !['supplier','employee'].includes(c.personType));
  const count = (pred) => people.filter(pred).length;
  const cities = {}; people.forEach(c=>{ const x = (c.city||'').trim(); if(x && /[\u0600-\u06FFA-Za-z]/.test(x)) cities[x] = (cities[x]||0) + 1; });
  const topCities = Object.keys(cities).sort((a,b)=>cities[b]-cities[a]).slice(0, 24);
  const cats = [...new Set(PRODUCTS.map(p=>(p.category||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b, 'fa'));
  const segs = CUSTOMER_SEGMENTS || [];
  if(SMS.aud && SMS.sig!==smsSig()){ SMS.aud = null; SMS.rev = null; }
  const a = SMS.aud, text = state.smsText || '', parts = smsParts(text), rev = SMS.rev || {};
  const row = (label, html, hint) => `<div class="sms-row"><div class="sms-l">${label}${hint ? `<span class="fin-dim">${hint}</span>` : ''}</div><div class="sms-v">${html}</div></div>`;
  const buy = f.buy || {};
  const ppl = (f.people||[]).length;
  const peopleBar = ppl ? `<div class="tf-note tf-keep" style="margin-bottom:12px;display:flex;align-items:center;gap:10px;flex-wrap:wrap">گیرندگان از فهرست انتخاب‌شده در گزارش (${fmtNum(ppl)} نفر؛ فقط کسانی که موبایل دارند). شرط‌های پایین اعمال نمی‌شود.<button type="button" class="btn secondary small" onclick="smsClearPeople()">حذف فهرست و برگشت به شرط‌ها</button></div>` : '';
  const filters = `${peopleBar}<div class="card card-pad sms-card" style="${ppl ? 'opacity:.45;pointer-events:none' : ''}">
    <div class="settings-h" style="margin-bottom:8px">گیرندگان</div>
    <div class="de-hint" style="margin-bottom:10px">در هر ردیف چیزی انتخاب نکنید یعنی همه. شرط‌های ردیف‌های مختلف با هم (و) حساب می‌شوند. هر موبایل فقط یک پیام می‌گیرد.</div>
    ${row('نوع شخص', smsChips('types', [['customer','مشتری', count(c=>!c.personType || c.personType==='customer')], ['lead','سرنخ', count(c=>c.personType==='lead')]]))}
    ${row('دستهٔ کالای خریده‌شده', smsChips('cats', cats.map(c=>[c, c])), 'کسانی که از این دسته‌ها خرید کرده‌اند')}
    ${row('آخرین خرید', `<div class="sms-buy">${hrSel('sms-buy', [['','— مهم نیست —'],['within','در این مدت خرید کرده'],['before','در این مدت خرید نکرده (مشتری قدیمی)'],['never','هیچ‌وقت خرید نکرده']], buy.mode||'', `onchange="smsF().buy.mode=this.value;SMS.aud=null;render()"`)}
      ${buy.mode==='within' || buy.mode==='before' ? `<input class="num" style="width:90px" value="${faDigits(buy.days||90)}" oninput="faDigitsInput(this)" onchange="smsF().buy.days=+toLatinDigits(this.value)||90;SMS.aud=null;render()"/><span class="fin-dim">روز گذشته</span>` : ''}</div>`)}
    ${row('تاریخ خرید مشتری', `<div class="sms-buy"><span class="fin-dim">از</span>${calendarPopupHtml('smsBuyFrom', '', '', '')}<span class="fin-dim">تا</span>${calendarPopupHtml('smsBuyTo', '', '', '')}${hrSel('sms-brm', [['in','در این بازه خرید کرده'],['notin','در این بازه خرید نکرده']], f.buyRangeMode||'in', `onchange="smsF().buyRangeMode=this.value;SMS.aud=null;render()"`)}</div>`, 'از تاریخ فاکتورهای فروش')}
    ${row('تاریخ ورود لید / شخص', `<div class="sms-buy"><span class="fin-dim">از</span>${calendarPopupHtml('smsEntFrom', '', '', '')}<span class="fin-dim">تا</span>${calendarPopupHtml('smsEntTo', '', '', '')}<label class="ts-row" style="margin:0"><input type="checkbox" ${f.entryNoBuy ? 'checked' : ''} onchange="smsF().entryNoBuy=this.checked;SMS.aud=null;render()"/><span>فقط کسانی که خرید نکرده‌اند</span></label></div>`, 'تاریخ ثبت شخص در نرم‌افزار')}
    ${row('کانال جذب', smsChips('channels', MKT_CHANNELS.map(c=>[c.id, c.name])))}
    ${row('دلیل شکست فرصت', smsChips('lostReasons', mkLostReasons().map(x=>[x, x])), 'کسانی که فرصتشان به این دلیل از دست رفته')}
    ${row('شهر', smsChips('cities', topCities.map(c=>[c, c, cities[c]])), topCities.length >= 24 ? 'پرتکرارترین شهرها' : '')}
    ${segs.length ? row('بخش مشتری', smsChips('segments', segs.map(s=>[+s.id, s.name])), 'از برندینگ › بخش‌بندی') : ''}
    <div class="sms-foot"><button class="btn secondary" onclick="smsPreview()">${SMS.busy ? 'در حال شمارش…' : 'پیش‌نمایش گیرندگان'}</button>
      ${a ? `<b class="num">${fmtNum(a.count)}</b> نفر${rev.confirmed ? ' <span class="st-pill st-g">فهرست تأیید شد</span>' : ''}<button type="button" class="btn secondary" onclick="smsOpenReview()">${rev.confirmed ? 'مشاهده و ویرایش فهرست' : 'مشاهده و تأیید فهرست'}</button>${a.sample.length ? `<span class="fin-dim">مثلاً ${a.sample.slice(0, 6).map(x=>x.name||faDigits(x.mobile)).join('، ')}${a.count > 6 ? '، …' : ''}</span>` : ''}` : '<span class="fin-dim">تعداد گیرندگان را ببینید</span>'}</div>
  </div>`;
  const msg = `<div class="card card-pad sms-card">
    <div class="settings-h" style="margin-bottom:8px">متن پیام</div>
    <div class="field"><label>متن (به‌جای {نام} نام هر شخص می‌آید)</label><textarea id="sms-text" rows="5" ${canSend?'':'disabled'} oninput="state.smsText=this.value;smsCounter()" placeholder="{نام} عزیز، به مناسبت … تا پایان هفته ۱۰٪ تخفیف…">${mkEsc(text)}</textarea></div>
    <div class="sms-count" id="sms-count">${smsCounterText(text, a)}</div>
    <div class="de-hint">روی خط‌های تبلیغاتی، sms.ir عبارت «لغو۱۱» را خودش ته پیام می‌گذارد. ${S.sms && S.sms.hasKey ? '' : '<b style="color:var(--red)">کلید پنل پیامک ثبت نشده — تب «تنظیمات».</b>'}</div>
    ${canSend ? `<div class="sms-foot"><input id="sms-test-mobile" class="num" placeholder="موبایل برای آزمایش" style="max-width:180px;direction:ltr"/><button class="btn secondary" onclick="smsTest(document.getElementById('sms-text').value)">ارسال آزمایشی</button>
      <span style="flex:1"></span><button class="btn" onclick="smsGroupSend()" ${a && a.count && rev.confirmed ? '' : 'disabled'} title="${a && a.count && !rev.confirmed ? 'اول فهرست گیرندگان را ببینید و تأیید کنید' : ''}">${a && a.count ? (rev.confirmed ? `ارسال به ${fmtNum(a.count)} نفر` : 'اول فهرست را تأیید کنید') : 'اول پیش‌نمایش گیرندگان'}</button></div><div id="sms-result" class="de-hint"${smsMsgAttr()}</div>` : '<div class="de-hint">برای ارسال، دسترسی «ارسال پیامک گروهی» لازم است.</div>'}
  </div>`;
  return pageShell({ title:'ارسال گروهی', body:`<div class="sms-grid">${filters}${msg}</div>${smsReviewHtml()}
    <div class="tf-note">برای جشنواره‌ها و مناسبت‌ها. گیرندگان هنگام ارسال دوباره در سرور حساب می‌شوند؛ اگر بین پیش‌نمایش و ارسال تعدادشان عوض شود، ارسال انجام نمی‌شود تا دوباره ببینید. همهٔ پیام‌ها در «گزارش ارسال‌ها» می‌آیند.</div>` });
}
function smsCounterText(text, a){
  const n = [...String(text||'')].length, p = smsParts(text);
  return `${fmtNum(n)} نویسه، ${fmtNum(p)} بخش${a && a.count && p ? `، حدود <b class="num">${fmtNum(a.count * p)}</b> پیامک برای ${fmtNum(a.count)} نفر` : ''}`;
}
function smsCounter(){ const el = document.getElementById('sms-count'); if(el) el.innerHTML = smsCounterText(state.smsText||'', SMS.aud); }
async function smsPreview(){
  SMS.busy = true; SMS.rev = null; render();
  try{ SMS.rev = { open:false, confirmed:false, ex:new Set(), fix:{}, list:null }; SMS.sig = smsSig(); SMS.aud = await api('sms_audience', {method:'POST', body:{ filters:smsFilters() }}); }
  catch(e){ alert(e.message||'خطا'); }
  SMS.busy = false; render();
}
async function smsGroupSend(){
  const text = (state.smsText||'').trim(), a = SMS.aud; if(!text) return alert('متن پیام را بنویسید.');
  if(!a || !a.count) return;
  if(!(SMS.rev && SMS.rev.confirmed)){ alert('اول فهرست گیرندگان را ببینید و تأیید کنید.'); return; }
  if(!await dkConfirm(`پیام به ${fmtNum(a.count)} نفر (حدود ${fmtNum(a.count * smsParts(text))} پیامک) ارسال شود؟ این کار برگشت ندارد.`)) return;
  smsOut('در حال ارسال… صفحه را نبندید', true);
  try{ const r = await api('sms_group_send', {method:'POST', body:{ filters:smsFilters(), text, count:a.count }}); BDAY.log = null;
    smsOut(`${fmtNum(r.sent||0)} پیام ارسال شد${r.failed ? `، ${fmtNum(r.failed)} ناموفق: ${r.error||''}` : ''}`, !r.failed); showToast('ارسال شد'); }
  catch(e){ smsOut(e.message||'ارسال نشد', false); }
}
/* ---- بازبینی فهرست گیرندگان پیش از ارسال: دیدن شماره‌ها، حذف کسی از ارسال، اصلاح موبایل؛ بعد «تأیید» ---- */
const smsMobOk = v => /^(0|98|\+98|0098)?9\d{9}$/.test(toLatinDigits(String(v||'')).replace(/[\s\-]/g, ''));
async function smsOpenReview(){
  const r = SMS.rev = SMS.rev || { open:false, confirmed:false, ex:new Set(), fix:{}, list:null }; r.open = true; render();
  if(!r.list){ try{ const x = await api('sms_audience', {method:'POST', body:{ filters:Object.assign(smsBase(), { exclude:[], fix:{} }), withList:true }}); r.list = x.list || []; }catch(e){ alert(e.message||'فهرست دریافت نشد'); r.open = false; } render(); }
}
function closeSmsReview(){ if(SMS.rev) SMS.rev.open = false; render(); }
function smsRevToggle(orig){ const r = SMS.rev; r.ex.has(orig) ? r.ex.delete(orig) : r.ex.add(orig); r.confirmed = false; render(); }
function smsRevFix(orig, el){ const r = SMS.rev, v = toLatinDigits(el.value.trim()); if(!v || v===orig) delete r.fix[orig]; else r.fix[orig] = v; r.confirmed = false; el.classList.toggle('bad', !smsMobOk(el.value)); }
function smsRevIncluded(){ const r = SMS.rev; return r && r.list ? r.list.filter(x=>!r.ex.has(x.orig)).length : 0; }
async function smsConfirmReview(){
  const r = SMS.rev; if(!r) return;
  try{ const x = await api('sms_audience', {method:'POST', body:{ filters:smsFilters() }}); if(!x.count){ alert('هیچ گیرندهٔ معتبری نمانده است.'); return false; }
    SMS.aud = x; r.confirmed = true; r.open = false; SMS.sig = smsSig(); showToast(`فهرست تأیید شد — ${fmtNum(x.count)} نفر`); render(); return true; }
  catch(e){ alert(e.message||'خطا'); return false; }
}
function smsReviewHtml(){
  const r = SMS.rev; if(!r || !r.open) return '';
  if(!r.list) return stdFormHtml({ entity:'فهرست گیرندگان', isEdit:true, name:'', width:820, readOnly:true, noPrint:true, onClose:'closeSmsReview', body:'<div class="fin-dim" style="padding:20px">در حال دریافت فهرست…</div>' });
  const dateK = k => k ? fmtDateShort(String(k).slice(6, 8).replace(/^0/, ''), MONTHS[+String(k).slice(4, 6) - 1] || '', String(k).slice(0, 4)) : '—';
  const cols = [
    { id:'name', label:'نام', align:'right', strong:true, keepDigits:true, filter:true, sort:x=>x.name, text:x=>x.name||'', cell:x=>`<span class="${r.ex.has(x.orig) ? 'sms-rx' : ''}">${mkEsc(x.name||'—')}</span>` },
    { id:'mob', label:'موبایل (قابل اصلاح)', filter:true, text:x=>r.fix[x.orig]||x.mobile, cell:x=>`<input class="num sms-rm ${smsMobOk(r.fix[x.orig]||x.mobile) ? '' : 'bad'}" dir="ltr" value="${mkEsc(faDigits(r.fix[x.orig]||x.mobile))}" ${r.ex.has(x.orig) ? 'disabled' : ''} onclick="event.stopPropagation()" onchange="smsRevFix('${x.orig}', this)"/>` },
    { id:'type', label:'نوع', filter:'select', options:[['all','همه'],['customer','مشتری'],['lead','لید']], match:(x, v)=>x.type===v, text:x=>x.type==='lead' ? 'لید' : x.type ? 'مشتری' : '', cell:x=>x.type==='lead' ? 'لید' : x.type ? 'مشتری' : '—' },
    { id:'lb', label:'آخرین خرید', sort:x=>x.lastBuy||0, text:x=>x.lastBuy ? dateK(x.lastBuy) : '', cell:x=>`<span class="num">${dateK(x.lastBuy)}</span>` },
    { id:'en', label:'تاریخ ورود', sort:x=>x.entry||0, text:x=>x.entry ? dateK(x.entry) : '', cell:x=>`<span class="num">${dateK(x.entry)}</span>` },
    { id:'act', label:'', width:110, cell:x=>`<button type="button" class="btn secondary small" onclick="event.stopPropagation();smsRevToggle('${x.orig}')">${r.ex.has(x.orig) ? 'برگردان' : 'حذف از ارسال'}</button>` },
  ];
  const n = smsRevIncluded();
  return stdFormHtml({ entity:'فهرست گیرندگان', isEdit:true, name:`${fmtNum(n)} نفر از ${fmtNum(r.list.length)}`, width:860, noPrint:true, saveLabel:`تأیید فهرست (${fmtNum(n)} نفر)`, onSave:'smsConfirmReview()', onClose:'closeSmsReview', body:`
    <div class="de-hint" style="margin:0 0 10px">شماره‌ها را ببینید؛ هر کس را که نباید پیام بگیرد «حذف از ارسال» کنید و شمارهٔ اشتباه را همین‌جا اصلاح کنید (ستون موبایل). بعد «تأیید فهرست» را بزنید تا ارسال فعال شود. این تغییرها فقط برای همین ارسال است و در پروندهٔ اشخاص ذخیره نمی‌شود.</div>
    ${dentikTable('smsReview', { cols, list:r.list, select:false, paging:true, cacheSig:dtSig('smsReview', [r.list.length, r.ex.size, Object.keys(r.fix).length].join('|')), emptyText:'گیرنده‌ای نیست' })}` });
}
/* گزارش همهٔ ارسال‌ها (گروهی، تبریک تولد، آزمایشی) */
const SMS_KINDS = [['group','گروهی'],['birthday','تبریک تولد'],['test','آزمایشی'],['single','تکی (از پروفایل)']];
function smsLogHtml(){
  smsPre();
  const log = bdayLog(), kl = k => (SMS_KINDS.find(x=>x[0]===k)||[k,k])[1];
  const cols = [
    { id:'date', label:'زمان', sort:x=>x.id, text:x=>x.created_at, cell:x=>{ const f = isoToFaDateTime(x.created_at); return `<span class="num">${f.date} ${f.time||''}</span>`; } },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه']].concat(SMS_KINDS), match:(x,v)=>x.kind===v, text:x=>kl(x.kind), cell:x=>kl(x.kind) },
    { id:'name', label:'شخص', align:'right', keepDigits:true, filter:true, text:x=>(custById(x.customerId)||{}).name||'', cell:x=>x.customerId ? customerLinkHtml(x.customerId, (custById(x.customerId)||{}).name||'') : '—' },
    { id:'mobile', label:'موبایل', text:x=>x.mobile, cell:x=>faDigits(x.mobile) },
    { id:'status', label:'وضعیت', filter:'select', options:[['all','همه'],['sent','ارسال شد'],['failed','ناموفق']], match:(x,v)=>x.status===v, text:x=>x.status, cell:x=>x.status==='sent' ? stPill('ارسال شد','g') : stPill('ناموفق','r') },
    { id:'text', label:'متن / خطا', align:'right', ellipsis:true, text:x=>x.error||x.text||'', cell:x=>mkEsc(x.error || x.text || '') },
  ];
  return pageShell({ title:'گزارش ارسال‌ها', tools:dtSearchBoxHtml('smsLog', cols), body: dentikTable('smsLog', { cols, list:log, select:perm('smsMessage.delete') ? true : undefined, bulkDelete: perm('smsMessage.delete') ? { action:'sms_log_delete', body:x=>({ id:x.id }), can:()=>perm('smsMessage.delete'), after:async()=>{ BDAY.log = null; } } : undefined, emptyText: BDAY.loading ? 'در حال دریافت…' : 'هنوز پیامی ارسال نشده' }) });
}
function smsSettingsHtml(){ return pageShell({ title:'تنظیمات پیامک', body: settingsSmsHtml() }); }

function setSmsTab(t){ state.smsTab = t; render(); }
DOMAINS.sms = { title:'پیامک', key:'smsTab', setter:'setSmsTab', pre:smsPre, tabs:[
  ['group','گروهی', ()=>perm('smsMessage.send'), 'sms', ()=>smsGroupHtml()],
  ['birthday','تولد', ()=>perm('smsMessage.view'), 'sms', ()=>mkBirthdayHtml()],
  ['log','گزارش ارسال', ()=>perm('smsMessage.view'), 'sms', ()=>smsLogHtml()],
]};
HUB_TAB_KEY.sms = 'smsTab';
