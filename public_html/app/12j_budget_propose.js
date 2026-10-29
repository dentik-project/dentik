/* ======================= پیشنهاد بودجه از هزینه‌های ۳ ماه گذشته =======================
   به‌جای بودجه‌ریزی روی ده‌ها ریزسرفصل: هزینه‌های ۳ ماهِ کاملِ گذشته در چند «سرفصل بودجه» جمع می‌شوند
   (۵ سرفصلِ پرهزینه + بازاریابی و تبلیغات به‌عنوان سرفصل مهم + سایر)، ثابت از متغیر جدا می‌شود
   و مبلغ ماهانهٔ پیشنهادی برای ماه‌های باقی‌ماندهٔ سال در جدول بودجه نوشته می‌شود.
   سرفصل بودجه = یک سرفصل والد؛ ریزسرفصل‌ها زیر آن می‌روند و عملکردشان روی بودجهٔ والد حساب می‌شود. */
const BUD_GROUPS = [
  { key:'legal', name:'هزینه‌های حقوقی و مشاوره', fixed:false, re:/حقوقی|مشاوره|کوچینگ|حسابرسی|وکیل|آموزش/ },
  { key:'staff', name:'هزینه‌های پرسنلی', fixed:true, re:/حقوق|دستمزد|بیمه|سنوات|کارکنان|پرسنل|دورکاری|پاداش|عیدی|اضافه.?کار|مزایا/ },
  { key:'place', name:'اجاره، شارژ و قبوض', fixed:true, re:/اجاره|شارژ|آب و برق|برق|گاز|تلفن|اینترنت|ساختمان/ },
  { key:'fin', name:'هزینه‌های مالی و وام', fixed:true, re:/وام|کارمزد|بانکی|سود و/ },
  { key:'parts', name:'قطعات، تعمیرات و خدمات فنی', fixed:false, re:/قطعات|خدمات فنی|خرید خدمات|حمل|ملزومات|تعمیر/ },
  { key:'mkt', name:'بازاریابی و تبلیغات', fixed:false, important:true, re:/تبلیغ|آگهی|بازاریابی|پورسانت|کمپین|نمایشگاه|اسپانسر/ },
];
const BUD_OTHER = { key:'other', name:'سایر هزینه‌های اداری و عمومی', fixed:false };
function openBudPropose(){ state.budProp = { growth:10, from:0, edits:{}, fixed:{} }; render(); }
function closeBudPropose(){ state.budProp = null; render(); }
/* ۳ ماه کامل پیش از ماه جاری (ممکن است به سال قبل برسد) */
function budPropMonths(){
  const t = getCurrentPersianYMD(); let y = parseFa(t.year), m = MONTHS.indexOf(t.month)+1;
  const out = [];
  for(let i=0;i<3;i++){ m--; if(m<1){ m = 12; y--; } out.unshift({ year:faDigits(y), m }); }
  return out;
}
/* ریزسرفصل‌های هزینه (بدون سرفصل‌های سیستمی و بدون والدهایی که زیرسرفصل دارند) */
function budPropLeafs(){
  const groupNames = [...BUD_GROUPS, BUD_OTHER].map(g=>g.name);
  return FIN.cats.filter(c=>c.type==='expense' && (!c.sys || c.sys==='0') && !groupNames.includes(c.name) && !FIN.cats.some(k=>k.parentId===c.id));
}
function budPropAnalysis(){
  const P = state.budProp || {}, months = budPropMonths();
  const groupOf = c => {
    const p = c.parentId ? finCat(c.parentId) : null;
    const g0 = p && [...BUD_GROUPS, BUD_OTHER].find(g=>g.name===p.name); if(g0) return g0.key;
    const name = (p ? p.name + ' ' : '') + c.name;
    const g = BUD_GROUPS.find(g=>g.re.test(name)); return g ? g.key : 'other';
  };
  const G = {};
  [...BUD_GROUPS, BUD_OTHER].forEach(g=>{ G[g.key] = Object.assign({}, g, { cats:[], m:[0,0,0], total:0 }); });
  budPropLeafs().forEach(c=>{
    const g = G[groupOf(c)], v = months.map(x=>finActual(c, null, x.year, x.m, x.m).done);
    g.cats.push({ c, v, total:v.reduce((s,x)=>s+x,0) }); v.forEach((x,i)=>{ g.m[i] += x; }); g.total += v.reduce((s,x)=>s+x,0);
  });
  /* ۵ سرفصلِ پرهزینه + سرفصل مهم (بازاریابی)؛ بقیه به «سایر» می‌روند */
  const ranked = BUD_GROUPS.map(g=>G[g.key]).filter(g=>g.total>0).sort((a,b)=>b.total-a.total);
  const pick = ranked.slice(0, 5);
  const imp = G.mkt; if(!pick.includes(imp)) pick.push(imp);
  BUD_GROUPS.map(g=>G[g.key]).filter(g=>!pick.includes(g)).forEach(g=>{ G.other.cats.push(...g.cats); g.m.forEach((x,i)=>{ G.other.m[i] += x; }); G.other.total += g.total; });
  const rows = [...pick, G.other];
  rows.forEach(g=>{
    g.isFixed = P.fixed[g.key]!==undefined ? P.fixed[g.key] : g.fixed;
    const nz = g.m.filter(Boolean);
    /* ثابت: سطحِ تکرارشونده (میانگین ماه‌های دارای هزینه)؛ متغیر: میانگین ۳ ماه + درصد رشد */
    const base = g.isFixed ? (nz.length ? nz.reduce((s,x)=>s+x,0)/nz.length : 0) : g.total/3 * (1 + (+P.growth||0)/100);
    g.suggest = Math.ceil(base/1e6)*1e6;
    g.monthly = P.edits[g.key]!==undefined ? P.edits[g.key] : g.suggest;
    g.cats.sort((a,b)=>b.total-a.total);
  });
  return { months, rows };
}
function budPropFillMonths(){
  const year = state.finBudYear || fiscalYear(), t = getCurrentPersianYMD();
  const cur = t.year===year ? MONTHS.indexOf(t.month)+1 : (parseFa(year) > parseFa(t.year) ? 1 : 13);
  const from = +((state.budProp||{}).from) || cur;
  return { year, list: Array.from({ length:12 }, (_, i)=>i+1).filter(m=>m>=from) };
}
function budPropSet(k, v){ const P = state.budProp; if(!P) return; if(k==='growth' || k==='from') P[k] = parseFa(v); render(); }
function budPropEdit(key, v){ const P = state.budProp; if(!P) return; const n = moneyOut(v); if(String(v).trim()==='') delete P.edits[key]; else P.edits[key] = n; render(); }
function budPropFixed(key, on){ const P = state.budProp; if(!P) return; P.fixed[key] = !!on; delete P.edits[key]; render(); }
function budProposeHtml(){
  const P = state.budProp; if(!P) return '';
  const A = budPropAnalysis(), F = budPropFillMonths(), unit = finScopeUnit() || 0;
  const mU = dbUnit(Math.max(1, ...A.rows.map(g=>Math.max(...g.m)))), n = v => v ? dbNum(v, mU) : '—';
  const tot = { m:[0,1,2].map(i=>A.rows.reduce((s,g)=>s+g.m[i],0)), monthly:A.rows.reduce((s,g)=>s+g.monthly,0) };
  const fixedSum = A.rows.filter(g=>g.isFixed).reduce((s,g)=>s+g.monthly,0);
  const body = `<div class="tf-note">هزینه‌های انجام‌شدهٔ ${A.months.map(x=>MONTHS[x.m-1]).join('، ')} (پرداخت‌ها و فاکتورهای خرید هزینه‌ای، ${mU.word}).
      پنج سرفصلِ پرهزینه به‌علاوهٔ «بازاریابی و تبلیغات» (مهم‌ترین سرفصل برای رشد) انتخاب شده‌اند و بقیه در «سایر» جمع شده‌اند.
      ثابت = مبلغ تکرارشونده (میانگین ماه‌های دارای هزینه)؛ متغیر = میانگین ۳ ماه + درصد رشد. مبلغ ماهانه را می‌توانید تغییر دهید.</div>
    <div class="bp-tools">
      <label>رشد هزینه‌های متغیر <input class="num" style="width:56px" value="${fmtNum(P.growth)}" onchange="budPropSet('growth', this.value)"/> ٪</label>
      <label>از ماه ${pgSelectHtml('budPropFrom', MONTHS.map((m,i)=>[String(i+1), m]), String(F.list[0]||12), "budPropSet('from','%V%')")} تا اسفند ${F.year}</label>
      <span class="fin-dim">${unit ? `واحد «${finUnitName(unit)}»` : 'کل شرکت (اسناد بدون واحد)'}</span>
    </div>
    <div class="xlsx-wrap"><table class="xlsx bp-t"><thead><tr><th class="fin-bt-name">سرفصل بودجه</th><th>نوع</th>${A.months.map(x=>`<th>${MONTHS[x.m-1]}</th>`).join('')}<th>میانگین</th><th>ماهانهٔ پیشنهادی</th></tr></thead><tbody>
      ${A.rows.map(g=>`<tr><td class="fin-bt-name"><b>${g.name}</b>${g.important ? ' ' + stPill('مهم','b') : ''}
          <div class="bp-cats">${g.cats.filter(x=>x.total).slice(0,6).map(x=>`${x.c.name} <span class="num">${n(x.total)}</span>`).join(' · ') || '<span class="fin-dim">بدون هزینه در این ۳ ماه</span>'}${g.cats.filter(x=>x.total).length>6 ? ' …' : ''}</div></td>
        <td><div class="seg2 bp-seg"><button type="button" class="${g.isFixed?'on':''}" onclick="budPropFixed('${g.key}',1)">ثابت</button><button type="button" class="${!g.isFixed?'on':''}" onclick="budPropFixed('${g.key}',0)">متغیر</button></div></td>
        ${g.m.map(v=>`<td class="num">${n(v)}</td>`).join('')}<td class="num">${n(g.total/3)}</td>
        <td><input class="fin-bcell num" value="${g.monthly ? moneyIn(g.monthly) : ''}" placeholder="${moneyIn(g.suggest)||'۰'}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):''" onchange="budPropEdit('${g.key}', this.value)"/></td></tr>`).join('')}
      <tr class="fin-bt-tot"><td class="fin-bt-name">جمع</td><td></td>${tot.m.map(v=>`<td class="num">${n(v)}</td>`).join('')}<td class="num">${n((tot.m[0]+tot.m[1]+tot.m[2])/3)}</td><td class="num"><b>${fmtMoney(tot.monthly)}</b></td></tr>
    </tbody></table></div>
    <div class="tf-note" style="margin-top:8px">ثابت: <b class="num">${fmtMoney(fixedSum)}</b> · متغیر: <b class="num">${fmtMoney(tot.monthly - fixedSum)}</b> تومان در ماه —
      جمع ${fmtNum(F.list.length)} ماه: <b class="num">${fmtMoney(tot.monthly * F.list.length)}</b> تومان.
      با «اعمال»، هر سرفصل بودجه یک سرفصل والد می‌شود، ریزسرفصل‌هایش زیر آن می‌روند و این مبلغ‌ها در جدول بودجهٔ ${F.list.map(m=>MONTHS[m-1]).join('، ')} نوشته می‌شوند.</div>`;
  return stdFormHtml({ entity:'پیشنهاد بودجه', isEdit:true, name:'بر اساس هزینه‌های ۳ ماه گذشته', width:980, noPrint:true, onSave:'applyBudPropose()', saveLabel:'اعمال روی بودجه', onClose:'closeBudPropose', body });
}
async function applyBudPropose(){
  const A = budPropAnalysis(), F = budPropFillMonths(), unit = finScopeUnit() || 0;
  if(!F.list.length){ alert('ماهی برای بودجه باقی نمانده — سال بودجه را عوض کنید.'); return false; }
  if(!await dkConfirm(`${fmtNum(A.rows.length)} سرفصل بودجه ساخته و بودجهٔ ${fmtNum(F.list.length)} ماه (${MONTHS[F.list[0]-1]} تا اسفند ${F.year}) نوشته شود؟`)) return false;
  try{
    for(const g of A.rows){
      let head = FIN.cats.find(c=>c.type==='expense' && c.name===g.name && !c.parentId);
      if(!head){ const r = await api('fin_category_save', {method:'POST', body:{ name:g.name, type:'expense', parentId:'', ctrl:0, active:1 }}); head = { id:+r.id }; }
      /* فقط سرفصل‌های بدون والد جابه‌جا می‌شوند؛ زیرسرفصلِ والدهای دیگر سر جایش می‌ماند */
      for(const x of g.cats){ const c = x.c; if(c.parentId) continue;
        await api('fin_category_save', {method:'POST', body:{ id:c.id, name:c.name, type:c.type, code:c.code, parentId:head.id, ctrl:c.ctrl ? 1 : 0, active:c.active ? 1 : 0 }}); }
      await api('fin_budget_save', {method:'POST', body:{ year:F.year, unitId:unit, cells: F.list.map(m=>({ catId:head.id, month:m, amount:g.monthly })) }});
    }
    await loadFinData(); state.budProp = null; state.finBudYear = F.year; state.finBudMode = 'plan'; showToast('بودجه بر اساس سرفصل‌ها نوشته شد'); render();
    return true;
  }catch(e){ alert((e && e.message) || 'اعمال بودجه کامل نشد'); await loadFinData(); render(); return false; }
}
