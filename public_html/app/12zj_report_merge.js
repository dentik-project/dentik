/* ======================= گردش کالا: وضعیت «وضعیت» (سرعت گردش + راکد + نقطهٔ سفارش در یک جدول) ======================= */
function rptStockHealthHtml(){
  const P = rptPeriod(), { st } = invCompute(), today = finTodayNum(), costOk = perm('product.cost');
  const days = Math.max(1, (rnKeyDay(P.b) ?? today) - (rnKeyDay(P.a) ?? today) + 1);
  const valAt = (s, k) => { const L = s.rows.filter(e=>e.key<=k); const e = L[L.length-1]; return e ? Math.max(0, bal(e))*e.unit : 0; };
  const allWhs = WAREHOUSES.length ? WAREHOUSES : [{ id:whMain(), name:'انبار اصلی' }], selWh = whMany() ? +state.rptStkWh || 0 : 0;
  const whTool = whMany() ? pgSelectHtml('rptStkWh', [['','همهٔ انبارها'], ...allWhs.map(w=>[String(w.id), w.name])], selWh ? String(selWh) : '', "state.rptStkWh='%V%';render()") : '';
  const bal = e => selWh ? e.whBalance : e.balance;   /* با انتخاب انبار فقط گردش و مانده همان انبار */
  const rows = invStockProducts().map(p=>{ const s0 = st[p.id] || { qty:0, rows:[] }, s = selWh ? { rows:s0.rows.filter(e=>e.wh===selWh) } : s0; const upto = s.rows.filter(e=>e.key<=P.b), last = upto[upto.length-1], qty = last ? bal(last) : 0;
    const sales = s.rows.filter(e=>e.type==='sale'), inP = sales.filter(e=>e.key>=P.a && e.key<=P.b);
    const sold = inP.reduce((t, e)=>t - e.qty, 0), cogs = inP.reduce((t, e)=>t + (-e.qty)*e.unitCost, 0), avgInv = (valAt(s, P.a - 1) + valAt(s, P.b)) / 2;
    const turn = avgInv ? cogs/avgInv : null, dio = turn ? days/turn : null;
    const sold90 = sales.filter(e=>(rnKeyDay(e.key) ?? 0) >= today - 90).reduce((t, e)=>t - e.qty, 0), daily = Math.max(0, sold90)/90;
    const lead = p.leadDays || 14, min = p.minStock || 0, rop = Math.ceil(daily*lead + min), cover = daily ? Math.max(0, qty)/daily : null;
    const lastSale = sales.filter(e=>e.key<=P.b).pop();
    const status = qty<=0 && (daily || min) ? 'out' : qty<=rop && (daily || min) ? 'low' : qty>0 && !inP.length ? 'dead' : cover!==null && cover<=lead*1.5 ? 'soon' : 'ok';
    return { p, qty, value:Math.max(0, qty)*(last ? last.unit : 0), sold, turn, dio, daily, cover, lead, rop, need:Math.max(0, Math.ceil(daily*lead*2 + min - qty)), lastSale:lastSale ? lastSale.key : 0, status }; })
    .filter(r=>r.qty || r.sold || r.daily || r.p.minStock);
  const lab = { out:['تمام شده', 'r'], low:['زیر نقطهٔ سفارش', 'r'], soon:['به‌زودی', 'a'], dead:['راکد', 'n'], ok:['سالم', 'g'] }, order = ['out', 'low', 'soon', 'dead', 'ok'];
  const cols = [
    rptCatCol(r=>r.p), { id:'name', label:'کالا', align:'right', strong:true, keepDigits:true, filter:true, sort:r=>r.p.name, text:r=>r.p.name, cell:r=>r.p.name },
    { id:'st', label:'وضعیت', filter:'select', options:[['all', 'همه'], ...Object.entries(lab).map(([k, v])=>[k, v[0]])], match:(r, v)=>r.status===v, sort:r=>order.indexOf(r.status), text:r=>lab[r.status][0], cell:r=>stPill(...lab[r.status]) },
    rptQtyCol('qty', 'موجودی', r=>r.qty), ...(costOk ? [rptMoneyCol('value', 'ارزش موجودی', r=>r.value)] : []),
    rptQtyCol('sold', 'فروش بازه', r=>r.sold),
    rnNum('turn', 'گردش (بار)', r=>r.turn, v=>(Math.round(v*10)/10).toLocaleString('fa-IR')), rnNum('dio', 'روزهای موجودی', r=>r.dio, rnDays),
    rnNum('daily', 'فروش روزانه', r=>r.daily, v=>(Math.round(v*100)/100).toLocaleString('fa-IR')), rnNum('cover', 'کافی برای', r=>r.cover, rnDays),
    rptQtyCol('rop', 'نقطهٔ سفارش', r=>r.rop), rptQtyCol('need', 'پیشنهاد خرید', r=>r.need),
    { id:'last', label:'آخرین فروش', sort:r=>r.lastSale, text:r=>r.lastSale ? rptDate(r.lastSale) : 'هرگز', cell:r=>r.lastSale ? `<span class="num">${rptDate(r.lastSale)}</span>` : '<span class="fin-dim">هرگز</span>' },
  ];
  return rptShell('گردش کالا', `${dentikTable('rptStockHealth', { cols, list:rows.sort((a, b)=>order.indexOf(a.status) - order.indexOf(b.status)), emptyText:'کالای انباری نیست', rowClick:r=>`openInvCardex(${r.p.id})` })}
    ${rptNote('وضعیت هر کالا: گردش = بهای فروش‌رفتهٔ بازه ÷ میانگین ارزش موجودی؛ روزهای موجودی = روزهای بازه ÷ گردش؛ فروش روزانه = میانگین ۹۰ روز گذشته؛ نقطهٔ سفارش = فروش روزانه × زمان تأمین + حداقل موجودی (زمان تأمینِ خالی = ۱۴ روز). «راکد»: موجودی دارد ولی در بازه نفروخته. روی هر ردیف بزنید تا گردش و کاردکس همان کالا باز شود.')}`, whTool);
}
