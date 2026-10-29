/* ======================= واحد پول: پیش‌فرض کل نرم‌افزار «ریال» =======================
   مبلغ‌ها در دیتابیس همیشه «تومان» می‌مانند؛ نمایش و ورود عوض می‌شود: ریال = ×۱۰ (ورود ÷۱۰)، دلار = تومان ÷ نرخ دلار (فقط نمایش).
   در حالت ریال همهٔ فیلدهای مبلغ فرم‌ها هم ریالی‌اند (moneyIn / moneyOut). کاربر می‌تواند برای خودش تومان یا دلار را انتخاب کند. */
const CUR_UNITS = { toman:{ word:'تومان', label:'تومان' }, rial:{ word:'ریال', label:'ریال (پیش‌فرض نرم‌افزار)' }, usd:{ word:'دلار', label:'دلار (با نرخ دلار)' } };
const CUR = { code:'toman', rate:0, uid:null };
function curLoad(){
  const uid = state.authUser ? bizUid() : 0;
  if(CUR.uid===uid) return CUR;
  CUR.uid = uid; CUR.code = 'rial'; CUR.rate = 0;
  try{ const o = JSON.parse(localStorage.getItem('dentik.cur.' + uid) || 'null'); if(o){ if(CUR_UNITS[o.code]) CUR.code = o.code; CUR.rate = +o.rate || 0; } }catch(e){}
  return CUR;
}
function curSave(){ try{ localStorage.setItem('dentik.cur.' + CUR.uid, JSON.stringify({ code:CUR.code, rate:CUR.rate })); }catch(e){} }
/* نرخ پیش‌فرض دلار: آخرین نرخ ثبت‌شده در «به‌روزرسانی قیمت‌ها» */
const curRate = () => { const c = curLoad(); return c.rate > 0 ? c.rate : (typeof PRICE_SETTINGS!=='undefined' && PRICE_SETTINGS && +PRICE_SETTINGS.lastRate > 0 ? +PRICE_SETTINGS.lastRate : 0); };
/* فعلاً کل نرم‌افزار برای همه فقط ریال است؛ انتخاب تومان/دلار برداشته شده (انتخاب ذخیره‌شدهٔ قبلی نادیده گرفته می‌شود) */
const curCode = () => 'rial';
const curWord = () => CUR_UNITS[curCode()].word;
function curConv(n){ n = +n || 0; const c = curCode(); return c==='rial' ? n * 10 : c==='usd' ? n / curRate() : n; }
/* فیلدهای ورودی مبلغ: در حالت ریال، مقدار ×۱۰ نشان داده و ÷۱۰ ذخیره می‌شود (ذخیره همیشه تومان)؛ تومان و دلار = تومان */
const curIn = () => curCode()==='rial' ? 10 : 1;
const curInWord = () => curIn()===10 ? 'ریال' : 'تومان';
function moneyIn(v){ v = +v || 0; return v ? fmtNum(Math.round(v * curIn())) : ''; }
function moneyOut(s){ const n = typeof s==='number' ? s : parseFa(String(s||'').replace(/[٬,]/g, '')); return Math.round((+n || 0) / curIn()); }
/* مبلغ به حروف با واحد ورود (ریال یا تومان) */
/* متن پرینت و PDF: کلمهٔ «تومان» به واحد نمایش (مبلغ‌ها با fmtMoney همان واحدند) */
function curText(html){ return curCode()==='toman' ? html : String(html).replace(/تومان/g, curWord()); }
function moneyWords(v){ v = +v || 0; return v ? `${faNumWords(Math.round(v * curIn()))} ${curInWord()}` : ''; }
function fmtMoney(n){
  const v = curConv(n);
  if(curCode()==='usd') return v.toLocaleString('fa-IR', { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 });
  return Math.round(v).toLocaleString('fa-IR');
}
function fmtToman(n){
  const v = curConv(n), w = curWord();
  if(Math.abs(v)>=1e9) return (v/1e9).toLocaleString('fa-IR',{maximumFractionDigits:2})+' میلیارد '+w;
  if(Math.abs(v)>=1e6) return (v/1e6).toLocaleString('fa-IR',{maximumFractionDigits:1})+' میلیون '+w;
  return fmtMoney(n)+' '+w;
}
function fmtTomanShort1(n){
  const v = curConv(n);
  if(v>=1e9) return (v/1e9).toLocaleString('fa-IR',{minimumFractionDigits:1,maximumFractionDigits:1})+'م';
  if(v>=1e6) return (v/1e6).toLocaleString('fa-IR',{minimumFractionDigits:1,maximumFractionDigits:1})+'م';
  return fmtMoney(n);
}
/* برچسب‌ها و متن‌های ثابت «تومان» بعد از هر رندر به واحد انتخابی عوض می‌شوند (فقط وقتی واحد تومان نیست) */
function curApplyDom(){
  if(curCode()==='toman') return;
  const root = document.getElementById('app'); if(!root) return;   /* در حالت ریال فرم‌ها هم ریالی‌اند؛ در حالت دلار فرم‌ها (.modal) همان تومان می‌مانند */
  const w = curWord(), keepSel = curIn()===10 ? '.cur-keep, .tk-proto, .sf-protobox, .tkf-nl, .note-body' : '.cur-keep, .modal', tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  let n; while((n = tw.nextNode())){ const t = n.nodeValue; if(t && t.indexOf('تومان')>=0 && !(n.parentNode && (/^(SCRIPT|STYLE|TEXTAREA)$/.test(n.parentNode.nodeName) || (n.parentNode.closest && n.parentNode.closest(keepSel))))) n.nodeValue = t.replace(/تومان/g, w); }
  root.querySelectorAll('[placeholder*="تومان"], [title*="تومان"]').forEach(e=>{ if(e.closest(keepSel)) return; ['placeholder','title'].forEach(a=>{ const v = e.getAttribute(a); if(v && v.indexOf('تومان')>=0) e.setAttribute(a, v.replace(/تومان/g, w)); }); });
}
function curSetCode(code){ const c = curLoad(); if(!CUR_UNITS[code]) return; c.code = code; if(code==='usd' && !(c.rate > 0) && curRate()) c.rate = curRate(); curSave(); render(); }
function curSetRate(v){ const c = curLoad(); c.rate = Math.max(0, parseFa(String(v||'').replace(/[٬,]/g,''))||0); curSave(); render(); }
function settingsCurrencyHtml(){
  const c = curLoad(), cur = c.code;
  const ex = curConv(1000000);
  return `<div class="card card-pad cur-keep" style="max-width:640px">
    <div class="settings-h" style="margin-bottom:6px">واحد پول</div>
    <div style="font-size:13px;color:var(--ink-soft);line-height:2;margin-bottom:14px">مبلغ‌ها در نرم‌افزار به این واحد نمایش داده می‌شوند. این انتخاب فقط برای خود شماست و روی کاربران دیگر اثری ندارد؛ داده‌ها همیشه به تومان ذخیره می‌شوند.</div>
    <div class="cur-opts">${Object.entries(CUR_UNITS).map(([k, u])=>`<label class="cur-opt ${cur===k ? 'on' : ''}"><input type="radio" name="cur-code" ${cur===k ? 'checked' : ''} onchange="curSetCode('${k}')"/><span>${u.label}</span></label>`).join('')}</div>
    ${cur==='usd' || c.code==='usd' ? `<div class="field" style="max-width:300px;margin-top:14px"><label>نرخ یک دلار (تومان)</label><input id="cur-rate" type="text" inputmode="numeric" class="num" value="${c.rate ? fmtNum(c.rate) : ''}" placeholder="${curRate() ? fmtNum(curRate()) : 'مثلاً ۶۰٬۰۰۰'}" oninput="this.value=fmtNum(parseFa(this.value))" onchange="curSetRate(this.value)"/></div>
      ${curRate() ? '' : '<div class="tf-keep" style="color:var(--red);margin-top:6px">برای نمایش به دلار نرخ دلار را وارد کنید؛ تا آن موقع مبلغ‌ها به تومان نشان داده می‌شوند.</div>'}` : ''}
    <div class="tf-static cur-keep" style="margin-top:14px">نمونه: ۱٬۰۰۰٬۰۰۰ تومان = <b>${fmtToman(1000000)}</b></div>
  </div>`;
}
