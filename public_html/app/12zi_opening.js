/* ======================= حسابداری › افتتاحیه (سال مالی) =======================
   اسناد قبلی از ابتدای ۱۴۰۴ تا اواسط ۱۴۰۵ بدون جداسازی سال مالی منتقل شده‌اند، پس مانده اول دورهٔ ۱۴۰۵ سندی نداشت.
   روش استاندارد: هر سال مالی با «سند افتتاحیه» شروع می‌شود (سند دستی، قابل ویرایش، روز اول سال) که مانده‌های دائمی (دارایی‌ها، بدهی‌ها، سرمایه)
   را به تفکیک حساب و شخص از پایان سال قبل می‌آورد؛ سود و زیان سال قبل در «سود (زیان) انباشته» می‌نشیند.
   دفتر هم برای هر سند افتتاحیه یک «سند اختتامیه»ی خودکار در پایان سال قبل می‌سازد (همهٔ حساب‌ها را صفر می‌کند) تا جمع‌ها دوباره‌شماری نشوند. */
function openJournalOf(Y){ return (FIN.journals||[]).find(j=>j.kind==='opening' && Math.floor(j.key/10000)===+Y) || null; }
function openingYears(){
  let keys = [];
  const prev = RPT_FORCE_B; RPT_FORCE_B = 1e9; RPT_MEMO = null;
  try{ keys = rptLedger().entries.filter(e=>!e.closing && !e.opening && e.key>0).map(e=>Math.floor(e.key/10000)); }finally{ RPT_FORCE_B = prev; RPT_MEMO = null; }
  const ys = [...new Set(keys)].sort((a, b)=>a - b), out = [];
  const cur = +toLatinDigits(String(fiscalYear()));
  const lo = ys.length ? ys[0] : cur, hi = Math.max(cur, ys.length ? ys[ys.length-1] : cur);
  for(let y = lo+1; y<=hi; y++) out.push(y);
  return out;
}
/* ردیف‌های سند افتتاحیهٔ سال Y از دفتر پایان سال قبل */
function openingLinesFor(Y){
  const K = Y*10000 + 101, prev = RPT_FORCE_B; RPT_FORCE_B = 1e9; RPT_MEMO = null;
  let E;
  try{ E = rptLedger().entries.filter(e=>!(e.closing && e.key===rptPrevKey(K)) && !(e.opening && e.key>=K)); }finally{ RPT_FORCE_B = prev; RPT_MEMO = null; }
  const sums = new Map();
  E.forEach(e=>{ if(e.key>=K) return; e.lines.forEach(l=>{ const g = [l.code, l.name, l.pid||0, l.unitId||0].join('\u0001'); const r = sums.get(g); if(r) r.s += l.debit - l.credit; else sums.set(g, { l, s:l.debit - l.credit }); }); });
  let pl = 0; const lines = [], ret = RPT_ACC.retained;
  sums.forEach(({ l, s })=>{ s = Math.round(s); if(!s) return; const c = String(l.code)[0];
    if(+c>=4){ pl += s; return; }
    lines.push({ code:String(l.code), name:l.name, personId:l.pid||'', unitId:l.unitId||'', debit:s>0 ? s : 0, credit:s<0 ? -s : 0 }); });
  if(Math.round(pl)) lines.push({ code:ret[0], name:ret[1] + ' — نتیجهٔ سال‌های قبل', personId:'', debit:pl>0 ? Math.round(pl) : 0, credit:pl<0 ? -Math.round(pl) : 0 });
  return lines.sort((a, b)=>a.code.localeCompare(b.code) || a.name.localeCompare(b.name, 'fa'));
}
async function openingBuild(Y){
  const old = openJournalOf(Y);
  const lines = openingLinesFor(Y);
  if(!lines.length){ alert(`در ${faDigits(Y-1)} مانده‌ای برای انتقال نیست.`); return; }
  const d = lines.reduce((t, l)=>t + l.debit, 0), c = lines.reduce((t, l)=>t + l.credit, 0);
  if(d!==c){ if(await dkConfirm(`دفتر تا پایان ${faDigits(Y-1)} متوازن نیست (اختلاف ${fmtMoney(Math.abs(d-c))}). اول سندهای نامتوازن باید اصلاح شوند؛ فهرستشان را ببینید؟`)) discGoUnbalanced(); return; }
  if(!await dkConfirm(old ? `سند افتتاحیهٔ ${faDigits(Y)} دوباره از مانده‌های پایان ${faDigits(Y-1)} ساخته می‌شود و ویرایش‌های دستی روی آن از بین می‌رود. ادامه؟` : `سند افتتاحیهٔ ${faDigits(Y)} با ${fmtNum(lines.length)} ردیف از مانده‌های پایان ${faDigits(Y-1)} ساخته می‌شود. ادامه؟`)) return;
  try{
    if(old) await api('fin_journal_delete', { method:'POST', body:{ id:old.id } });
    await api('fin_journal_save', { method:'POST', body:{ year:faDigits(Y), month:MONTHS[0], day:'۱', description:`سند افتتاحیه سال ${faDigits(Y)}`, kind:'opening', lines:lines.map(l=>({ code:l.code, name:l.name, personId:l.personId||null, unitId:l.unitId||null, debit:l.debit, credit:l.credit })) } });
    await loadFinData(); RPT_MEMO = null; showToast('سند افتتاحیه ساخته شد'); render();
  }catch(e){ alert(e.message || 'خطا در ساخت سند افتتاحیه'); }
}
/* کنترل: موجودی کالا در دفتر (۱۱۵۰) با ارزش موجودی انبار در پایان سال قبل */
function openingStockCheck(Y){
  const endK = (Y-1)*10000 + 1229; let inv = 0;
  try{ const { st } = invCompute(); invStockProducts().forEach(p=>{ const s = st[p.id]; if(!s) return; const rows = s.rows.filter(e=>e.key<=endK); if(!rows.length) return; const last = rows[rows.length-1]; inv += Math.max(0, last.balance) * (last.unit||0); }); }catch(e){ return null; }
  const led = openingLinesFor(Y).filter(l=>String(l.code)==='1150').reduce((t, l)=>t + l.debit - l.credit, 0);
  return { led:Math.round(led), inv:Math.round(inv), diff:Math.round(led - inv) };
}
/* کنترل پیوند: هر سند حسابداریِ منتقل‌شده از نرم‌افزار قبلی که فاکتور/دریافت/پرداخت اصلی‌اش پیدا نشود با کلیک «سند دستی» باز می‌کند و اقلام ندارد */
function legacyLinkCheck(){
  const kinds = { sale:'فاکتور فروش', saleReturn:'برگشت از فروش', purchase:'فاکتور خرید', purReturn:'برگشت از خرید', receipt:'دریافت', payment:'پرداخت' }, st = {}, miss = [];
  rptLedger().entries.forEach(e=>{ if(e.kind!=='manual' || !e.ref || !e.ref.legacy || !kinds[e.type]) return;
    const r = st[e.type] || (st[e.type] = { n:0, ok:0, zero:0 });
    if(!e.lines.reduce((t, l)=>t + l.debit, 0)){ r.zero++; return; }   /* سند بدون مبلغ: اثر مالی ندارد و سند اصلی هم ندارد */
    r.n++; if(rptLegacySrc(e)) r.ok++; else miss.push(e); });
  return { st, kinds, miss };
}
function openingPageHtml(){
  const ys = openingYears();
  const rows = ys.map(y=>{ const j = openJournalOf(y), n = j ? (j.lines||[]).length : 0, tot = j ? j.lines.reduce((t, l)=>t + (+l.debit||0), 0) : 0;
    return `<tr><td class="num"><b>${faDigits(y)}</b></td><td>${j ? `<a class="cust-link" onclick="openFinJournal(${j.id})">سند ${faDigits(j.docNo)} — ${fmtNum(n)} ردیف · جمع ${fmtMoney(tot)}</a>` : '<span class="st-pill st-a">ساخته نشده</span>'}</td>
      <td>${j ? `<button class="btn secondary small" onclick="openFinJournal(${j.id})">ویرایش دستی</button> ` : (perm('journal.create') ? `<button class="btn secondary small" onclick="openFinJournal('new',{opening:${y}})">ثبت دستی</button> ` : '')}${perm('journal.create') ? `<button class="btn ${j ? 'secondary' : ''} small" onclick="openingBuild(${y})">${j ? 'ساخت دوبارهٔ خودکار' : `ساخت از مانده‌های پایان ${faDigits(y-1)}`}</button>` : ''}</td></tr>`; }).join('');
  const unb = (()=>{ try{ return rptLedger().entries.filter(e=>e.lines.length && e.lines.reduce((x, l)=>x + l.debit, 0)!==e.lines.reduce((x, l)=>x + l.credit, 0)).length; }catch(z){ return 0; } })();
  return pageShell({ title:'افتتاحیه', tools:`<button class="btn secondary" onclick="discGoUnbalanced()" title="سندهایی که جمع بدهکار و بستانکارشان برابر نیست">سندهای نامتوازن${unb ? ` (${fmtNum(unb)})` : ''}</button>`, body:`
    <div class="card card-pad" style="padding:0"><table class="ln-tbl"><thead><tr><th>سال مالی</th><th>سند افتتاحیه</th><th></th></tr></thead><tbody>${rows || '<tr><td colspan="3" class="fin-dim" style="padding:20px">هنوز سندی نیست.</td></tr>'}</tbody></table></div>
    <div class="card card-pad" style="padding:0;margin-top:14px"><table class="ln-tbl"><thead><tr><th>سال مالی</th><th>موجودی کالا در دفتر (۱۱۵۰)</th><th>ارزش موجودی انبار</th><th>اختلاف</th></tr></thead><tbody>${ys.map(y=>{ const c = openingStockCheck(y); return c ? `<tr><td class="num">${faDigits(y)} (پایان ${faDigits(y-1)})</td><td>${rptMoney(c.led)}</td><td>${rptMoney(c.inv)}</td><td>${c.diff ? `<span class="st-pill st-r">${rptMoney(c.diff)}</span>` : '<span class="st-pill st-g">یکی است</span>'}</td></tr>` : ''; }).join('')}</tbody></table></div>
${(()=>{ const C = legacyLinkCheck(), rows = Object.keys(C.st).map(k=>`<tr><td>${C.kinds[k]}</td><td class="num">${fmtNum(C.st[k].n)}</td><td class="num">${fmtNum(C.st[k].ok)}</td><td>${C.st[k].n-C.st[k].ok ? `<span class="st-pill st-r">${fmtNum(C.st[k].n - C.st[k].ok)}</span>` : '<span class="st-pill st-g">همه پیوند شده</span>'}</td><td class="num">${C.st[k].zero ? fmtNum(C.st[k].zero) : '—'}</td></tr>`).join('');
      const lst = C.miss.slice(0, 40).map(e=>`<tr class="fin-ledger-row" onclick="openFinJournal(${e.ref.id})"><td class="num">${rptDate(e.key)}</td><td>${C.kinds[e.type]}</td><td>${faDigits(e.num||'')}</td><td>${[...new Set(e.lines.filter(l=>l.pid).map(l=>rptPersonName(l.pid)))].slice(0, 3).join('، ')}</td><td class="num">${fmtMoney(e.lines.reduce((t, l)=>t + l.debit, 0))}</td><td>${String(e.desc||'').replace(/</g, '&lt;').slice(0, 70)}</td></tr>`).join('');
      return `<div class="card card-pad" style="padding:0;margin-top:14px"><div style="padding:12px 16px;font-weight:600">پیوند اسناد حسابداری منتقل‌شده به سند اصلی</div><table class="ln-tbl"><thead><tr><th>نوع</th><th>تعداد در دفتر</th><th>پیوندشده</th><th>بدون سند اصلی</th><th>بدون مبلغ</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="fin-dim" style="padding:16px">سند منتقل‌شده‌ای نیست.</td></tr>'}</tbody></table>
      ${lst ? `<div style="padding:12px 16px;font-size:12px" class="fin-dim">نمونهٔ اسناد بدون پیوند (حداکثر ۴۰؛ روی هر ردیف بزنید تا سند حسابداری باز شود):</div><table class="ln-tbl"><thead><tr><th>تاریخ</th><th>نوع</th><th>شماره</th><th>شخص</th><th>مبلغ</th><th>شرح</th></tr></thead><tbody>${lst}</tbody></table>` : ''}</div>`; })()}
    <div class="tf-note">سند افتتاحیه روز اول هر سال مالی، مانده‌های دائمی (دارایی‌ها، بدهی‌ها، سرمایه) را به تفکیک حساب و شخص می‌آورد و قابل ویرایش است؛ سود و زیان سال قبل در «سود (زیان) انباشته» می‌نشیند. دفتر برای هر سند افتتاحیه یک «سند اختتامیه» خودکار در پایان سال قبل می‌سازد؛ در گزارش‌های همان سال قبل دیده نمی‌شود. اگر بعد از ساخت، سندی در سال‌های قبل عوض شود، مانده‌ها با افتتاحیه فرق می‌کنند؛ «ساخت دوبارهٔ خودکار» را بزنید. موجودی اول دورهٔ کالا جدا و از «سند انبار › موجودی اول دوره» می‌آید.</div>` });
}
(function(){ const T = DOMAINS.acct && DOMAINS.acct.tabs; if(T) T.push(['opening', 'افتتاحیه', ()=>seeAny('journal') && FIN.allUnits, 'finance', ()=>finReady(openingPageHtml)]); })();
