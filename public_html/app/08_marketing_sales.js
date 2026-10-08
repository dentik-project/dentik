/* ======================= PAGE: REPORTS ======================= */

/* ======================= PAGE: MARKETING & SALES FUNNEL ======================= */
function renderFunnelDiagram(d, contextLabel){
  const convRate = rate(d.customers, d.leads);
  const avgBasket = d.customers>0 ? d.amount/d.customers : 0;
  return `
  <div class="funnel-scroll">
    <div class="funnel-canvas" style="height:500px;width:600px">
      <svg width="600" height="500" style="position:absolute;inset:0;z-index:1">
        <defs>
          <marker id="arrowhead2" markerWidth="9" markerHeight="9" refX="6" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 z" fill="var(--ink-faint)"/>
          </marker>
        </defs>
        <line x1="300" y1="110" x2="300" y2="190" stroke="var(--border-strong)" stroke-width="2" marker-end="url(#arrowhead2)"/>
        <line x1="300" y1="300" x2="300" y2="380" stroke="var(--border-strong)" stroke-width="2" marker-end="url(#arrowhead2)"/>
      </svg>
      <div class="funnel-box" style="left:130px;top:0;width:340px;z-index:2">
        <div class="fb-eyebrow">سطح ۱ · ورودی</div>
        <div class="fb-name">تعداد سرنخ (لید)</div>
        <div class="fb-io" style="justify-content:center">
          <div class="cell"><div class="n num" style="font-size:26px">${fmtNum(d.leads)}</div><div class="l">${contextLabel}</div></div>
        </div>
      </div>
      <div class="funnel-badge" style="left:400px;top:135px;z-index:3">${ICO.down}نرخ تبدیل: ${convRate}٪</div>

      <div class="funnel-box" style="left:130px;top:190px;width:340px;z-index:2">
        <div class="fb-eyebrow">سطح ۲ · مشتری</div>
        <div class="fb-name">تعداد مشتری (فروش)</div>
        <div class="fb-io" style="justify-content:center">
          <div class="cell"><div class="n num" style="font-size:26px">${fmtNum(d.customers)}</div><div class="l">${contextLabel}</div></div>
        </div>
      </div>
      <div class="funnel-badge" style="left:400px;top:325px;z-index:3">${ICO.down}میانگین سبد: ${d.customers>0? fmtNum(avgBasket) : '—'}</div>

      <div class="funnel-box dark" style="left:130px;top:380px;width:340px;z-index:2">
        <div class="fb-eyebrow">سطح ۳ · فروش نهایی</div>
        <div class="fb-name">مبلغ فروش</div>
        <div class="fb-io" style="justify-content:center">
          <div class="cell"><div class="n num" style="font-size:22px">${fmtNum(d.amount)}</div><div class="l">${contextLabel}</div></div>
        </div>
      </div>
    </div>
  </div>`;
}
function renderMonthlyRows(year){
  return MONTHS.map(m=>{
    const d = monthAgg(year, m);
    const r = rate(d.customers, d.leads);
    const avg = d.customers>0 ? d.amount/d.customers : 0;
    const cpl = d.leads>0 ? (d.adSpend||0)/d.leads : 0;
    const cac = d.customers>0 ? (d.adSpend||0)/d.customers : 0;
    const adRatio = d.amount>0 ? Math.round(((d.adSpend||0)/d.amount)*1000)/10 : 0;
    return `<tr>
      <td style="font-weight:700">${m}</td>
      <td class="num">${fmtNum(d.leads)}</td>
      <td class="num">${fmtPct(r)}</td>
      <td class="num">${fmtNum(d.customers)}</td>
      <td class="num">${d.customers>0?fmtNum(avg):'—'}</td>
      <td class="num">${fmtNum(d.amount)}</td>
      <td class="num">${fmtNum(d.adSpend||0)}</td>
      <td class="num">${d.leads>0?fmtNum(cpl):'—'}</td>
      <td class="num">${d.customers>0?fmtNum(cac):'—'}</td>
      <td class="num">${d.amount>0?fmtPct(adRatio):'—'}</td>
    </tr>`;
  }).join('');
}
function renderMonthlyFooterRow(year){
  const t = yearTotals(year);
  return `<tr>
    <td style="font-weight:800">جمع / میانگین</td>
    <td class="num" style="font-weight:800">${fmtNum(t.leads)}</td>
    <td class="num" style="font-weight:800">${fmtPct(avgMonthlyRate(year))}</td>
    <td class="num" style="font-weight:800">${fmtNum(t.customers)}</td>
    <td class="num" style="font-weight:800">${t.customers>0?fmtNum(t.amount/t.customers):'—'}</td>
    <td class="num" style="font-weight:800">${fmtNum(t.amount)}</td>
    <td class="num" style="font-weight:800">${fmtNum(t.adSpend)}</td>
    <td class="num" style="font-weight:800">${t.leads>0?fmtNum(t.adSpend/t.leads):'—'}</td>
    <td class="num" style="font-weight:800">${t.customers>0?fmtNum(t.adSpend/t.customers):'—'}</td>
    <td class="num" style="font-weight:800">${t.amount>0?fmtPct(Math.round((t.adSpend/t.amount)*1000)/10):'—'}</td>
  </tr>`;
}
function renderTrendChart(year){
  const vals = MONTHS.map(m=> monthAgg(year,m).amount);
  const max = Math.max(...vals, 1);
  return `<div style="display:flex;align-items:flex-end;gap:8px;height:160px;padding:10px 4px 0;">
    ${MONTHS.map((m,i)=>`<div style="display:flex;flex-direction:column;align-items:center;gap:6px;flex:1">
      <div style="width:100%;max-width:34px;height:${Math.max(4, vals[i]/max*120)}px;background:#000;border-radius:3px 3px 0 0" title="${fmtNum(vals[i])}"></div>
      <div style="font-size:10.5px;color:#000;font-weight:700">${m.slice(0,3)}</div>
    </div>`).join('')}
  </div>`;
}
function setReportType(t){ state.reportType = t; generateReport(); }
function changeReportYearFrom(sel){ state.reportYearFrom = sel.value; generateReport(); }
function changeReportYearTo(sel){ state.reportYearTo = sel.value; generateReport(); }
function changeReportYear(sel){ state.reportYear = sel.value; generateReport(); }
function generateReport(){
  state.shownReport = state.reportType==='yearly'
    ? {type:'yearly', from:state.reportYearFrom, to:state.reportYearTo}
    : {type:'monthly', year:state.reportYear};
  render();
}
function renderYearCompareRows(years){
  return years.map(y=>{
    const t = yearTotals(y);
    const r = rate(t.customers, t.leads);
    const avg = t.customers>0 ? t.amount/t.customers : 0;
    const cpl = t.leads>0 ? t.adSpend/t.leads : 0;
    const cac = t.customers>0 ? t.adSpend/t.customers : 0;
    const adRatio = t.amount>0 ? Math.round((t.adSpend/t.amount)*1000)/10 : 0;
    return `<tr>
      <td style="font-weight:800">${y}</td>
      <td class="num">${fmtNum(t.leads)}</td>
      <td class="num">${fmtPct(r)}</td>
      <td class="num">${fmtNum(t.customers)}</td>
      <td class="num">${t.customers>0?fmtNum(avg):'—'}</td>
      <td class="num">${fmtNum(t.amount)}</td>
      <td class="num">${fmtNum(t.adSpend)}</td>
      <td class="num">${t.leads>0?fmtNum(cpl):'—'}</td>
      <td class="num">${t.customers>0?fmtNum(cac):'—'}</td>
      <td class="num">${t.amount>0?fmtPct(adRatio):'—'}</td>
    </tr>`;
  }).join('');
}
function renderYearCompareFooterRow(years){
  const agg = {leads:0,customers:0,amount:0,adSpend:0};
  years.forEach(y=>{ const t=yearTotals(y); agg.leads+=t.leads; agg.customers+=t.customers; agg.amount+=t.amount; agg.adSpend+=t.adSpend; });
  const r = rate(agg.customers, agg.leads);
  const avg = agg.customers>0 ? agg.amount/agg.customers : 0;
  const cpl = agg.leads>0 ? agg.adSpend/agg.leads : 0;
  const cac = agg.customers>0 ? agg.adSpend/agg.customers : 0;
  const adRatio = agg.amount>0 ? Math.round((agg.adSpend/agg.amount)*1000)/10 : 0;
  return `<tr>
    <td style="font-weight:800">جمع / میانگین</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.leads)}</td>
    <td class="num" style="font-weight:800">${fmtPct(r)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.customers)}</td>
    <td class="num" style="font-weight:800">${agg.customers>0?fmtNum(avg):'—'}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.amount)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.adSpend)}</td>
    <td class="num" style="font-weight:800">${agg.leads>0?fmtNum(cpl):'—'}</td>
    <td class="num" style="font-weight:800">${agg.customers>0?fmtNum(cac):'—'}</td>
    <td class="num" style="font-weight:800">${agg.amount>0?fmtPct(adRatio):'—'}</td>
  </tr>`;
}
function renderYearCompareChart(years, valuesFn, formatFn, title){
  const vals = years.map(valuesFn);
  const max = Math.max(...vals, 1);
  return `<div>
    <div class="section-label" style="margin-bottom:10px">${title}</div>
    <div style="display:flex;align-items:flex-end;gap:16px;height:150px;padding:6px 4px 0;">
      ${years.map((y,i)=>`<div style="display:flex;flex-direction:column;align-items:center;gap:7px;flex:1">
        <div class="num" style="font-size:11px;font-weight:800">${formatFn(vals[i])}</div>
        <div style="width:100%;max-width:46px;height:${Math.max(4, vals[i]/max*104)}px;background:#000;border-radius:3px 3px 0 0"></div>
        <div style="font-size:12px;color:#000;font-weight:700">${y}</div>
      </div>`).join('')}
    </div>
  </div>`;
}
function rangeTotals(years){
  const t = {leads:0, customers:0, amount:0, adSpend:0, visitors:0};
  years.forEach(y=>{ const yt=yearTotals(y); t.leads+=yt.leads; t.customers+=yt.customers; t.amount+=yt.amount; t.adSpend+=yt.adSpend; t.visitors+=yt.visitors; });
  return t;
}
function channelFillAttrs(idx){
  if(idx===0) return 'fill="#FBFBFA" stroke="#000" stroke-width="1"';
  if(idx===1) return 'fill="#fff" stroke="#000" stroke-width="1"';
  return 'fill="url(#hatch3)" stroke="#000" stroke-width="1"';
}
function channelSwatchHtml(idx){
  if(idx===0) return `<span style="width:12px;height:12px;background:#FBFBFA;border:1px solid #000;border-radius:2px;display:inline-block"></span>`;
  if(idx===1) return `<span style="width:12px;height:12px;background:#fff;border:1px solid #000;border-radius:2px;display:inline-block"></span>`;
  return `<span style="width:12px;height:12px;background:repeating-linear-gradient(45deg,#000,#000 2px,#fff 2px,#fff 4px);border:1px solid #000;border-radius:2px;display:inline-block"></span>`;
}
function renderChannelFunnel(chTotals){
  const stages = ['visitors','leads','salesCount'];
  const stageLabels = { visitors:'بازدیدکننده', leads:'لید', salesCount:'فروش' };
  const totals = stages.map(s=> CHANNELS.reduce((sum,ch)=> sum + chTotals[ch][s], 0));
  const maxTotal = Math.max(totals[0], 1);
  const W = 600, marginX = 60, maxW = W - marginX*2;
  const segH = 108, topY = 34;
  const widths = totals.map(t=> Math.max(maxW*0.16, (t/maxTotal)*maxW));
  const centerX = W/2;
  const lefts = widths.map(w=> centerX - w/2);
  const rights = widths.map(w=> centerX + w/2);
  const ys = stages.map((_,i)=> topY + i*segH);

  // one blended split across all stages -> straight vertical dividers instead of per-stage diagonals
  const channelSum = CHANNELS.map(ch=> stages.reduce((s,st)=> s+chTotals[ch][st], 0));
  const grandSum = channelSum.reduce((a,b)=>a+b,0) || 1;
  let cum = 0;
  const dividerX = [lefts[0]];
  channelSum.forEach(v=>{ cum += v/grandSum; dividerX.push(lefts[0] + cum*widths[0]); });
  const xAt = (stageIdx, k)=> Math.min(rights[stageIdx], Math.max(lefts[stageIdx], dividerX[k]));

  let shapes = `<defs><pattern id="hatch3" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#fff"/><line x1="0" y1="0" x2="0" y2="6" stroke="#000" stroke-width="2"/></pattern></defs>`;
  for(let i=0;i<stages.length-1;i++){
    CHANNELS.forEach((ch, ci)=>{
      const topL = xAt(i,ci), topR = xAt(i,ci+1);
      const botL = xAt(i+1,ci), botR = xAt(i+1,ci+1);
      const poly = `${topL},${ys[i]} ${topR},${ys[i]} ${botR},${ys[i+1]} ${botL},${ys[i+1]}`;
      shapes += `<polygon points="${poly}" ${channelFillAttrs(ci)}/>`;
    });
  }
  let outlinePts = [];
  for(let i=0;i<stages.length;i++) outlinePts.push(`${lefts[i]},${ys[i]}`);
  for(let i=stages.length-1;i>=0;i--) outlinePts.push(`${rights[i]},${ys[i]}`);
  shapes += `<polygon points="${outlinePts.join(' ')}" fill="none" stroke="#000" stroke-width="1.6"/>`;

  let labels = '';
  for(let i=0;i<stages.length;i++){
    labels += `<text x="${centerX}" y="${ys[i]-10}" text-anchor="middle" font-size="12.5" font-weight="800" fill="#000">${stageLabels[stages[i]]} · ${fmtNum(totals[i])}</text>`;
  }
  for(let i=0;i<stages.length-1;i++){
    const convPct = totals[i]>0 ? Math.round((totals[i+1]/totals[i])*1000)/10 : 0;
    const midY = (ys[i]+ys[i+1])/2;
    const labelX = Math.max(rights[i], rights[i+1]) + 14;
    labels += `<text x="${labelX}" y="${midY+4}" text-anchor="start" font-size="11.5" font-weight="700" fill="#000">${fmtPct(convPct)}</text>`;
  }
  const totalH = ys[stages.length-1] + 30;
  const legend = CHANNELS.map((ch,ci)=> `<span style="display:flex;align-items:center;gap:6px">${channelSwatchHtml(ci)}${CHANNEL_LABEL[ch]}</span>`).join('');

  return `<div style="display:flex;gap:18px;margin-bottom:14px;font-size:12px;font-weight:700;flex-wrap:wrap">${legend}</div>
    <div style="overflow-x:auto">
      <svg width="${W}" height="${totalH}" viewBox="0 0 ${W} ${totalH}" style="display:block;margin:0 auto">
        ${shapes}
        ${labels}
      </svg>
    </div>`;
}
function renderChannelCompareRows(chTotals, overallAmount){
  return CHANNELS.map(ch=>{
    const t = chTotals[ch];
    const convRate = rate(t.leads, t.visitors);
    const cpl = t.leads>0 ? t.adSpend/t.leads : 0;
    const share = overallAmount>0 ? Math.round((t.salesAmount/overallAmount)*1000)/10 : 0;
    return `<tr>
      <td style="font-weight:800">${CHANNEL_LABEL[ch]}</td>
      <td class="num">${fmtNum(t.visitors)}</td>
      <td class="num">${fmtNum(t.leads)}</td>
      <td class="num">${fmtPct(convRate)}</td>
      <td class="num">${fmtNum(t.salesCount)}</td>
      <td class="num">${fmtNum(t.salesAmount)}</td>
      <td class="num">${fmtNum(t.adSpend)}</td>
      <td class="num">${t.leads>0?fmtNum(cpl):'—'}</td>
      <td class="num">${overallAmount>0?fmtPct(share):'—'}</td>
    </tr>`;
  }).join('');
}
function renderChannelMonthlyBreakdown(channel, year){
  const rows = MONTHS.map(m=>{
    const d = chanMonth(channel, year, m);
    const convRate = rate(d.leads, d.visitors);
    const cpl = d.leads>0 ? d.adSpend/d.leads : 0;
    return `<tr>
      <td style="font-weight:700">${m}</td>
      <td class="num">${fmtNum(d.visitors)}</td>
      <td class="num">${fmtNum(d.leads)}</td>
      <td class="num">${fmtPct(convRate)}</td>
      <td class="num">${fmtNum(d.salesCount)}</td>
      <td class="num">${fmtNum(d.salesAmount)}</td>
      <td class="num">${fmtNum(d.adSpend)}</td>
      <td class="num">${d.leads>0?fmtNum(cpl):'—'}</td>
    </tr>`;
  }).join('');
  const t = channelYearTotals(channel, year);
  const tConvRate = rate(t.leads, t.visitors);
  const tCpl = t.leads>0 ? t.adSpend/t.leads : 0;
  return `
  <div class="card card-pad" style="margin-top:16px">
    <div style="font-size:17px;font-weight:800;margin-bottom:14px">${CHANNEL_LABEL[channel]}</div>
    <div class="xlsx-wrap">
      <table class="xlsx">
        <thead><tr><th>ماه</th><th>بازدیدکننده</th><th>لید</th><th>نرخ تبدیل</th><th>مشتری</th><th>مبلغ فروش</th><th>هزینه تبلیغ</th><th>هزینه هر لید</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td style="font-weight:800">جمع سال</td>
          <td class="num" style="font-weight:800">${fmtNum(t.visitors)}</td>
          <td class="num" style="font-weight:800">${fmtNum(t.leads)}</td>
          <td class="num" style="font-weight:800">${fmtPct(tConvRate)}</td>
          <td class="num" style="font-weight:800">${fmtNum(t.salesCount)}</td>
          <td class="num" style="font-weight:800">${fmtNum(t.salesAmount)}</td>
          <td class="num" style="font-weight:800">${fmtNum(t.adSpend)}</td>
          <td class="num" style="font-weight:800">${t.leads>0?fmtNum(tCpl):'—'}</td>
        </tr></tfoot>
      </table>
    </div>
  </div>`;
}
function changeChCompareMonth(sel){ state.chCompareMonth = sel.value; render(); }
function setReportTab(tab){ state.reportTab = tab; render(); }
function renderAdsReportTable(year){
  const rows = MONTHS.map(m=>{
    const ads = adsMonthTotals(year, m);
    const revenue = monthAgg(year, m).amount;
    const roi = ads.cost>0 ? Math.round(((revenue-ads.cost)/ads.cost)*1000)/10 : null;
    return `<tr>
      <td style="font-weight:700">${m}</td>
      <td class="num">${fmtNum(ads.cost)}</td>
      <td class="num">${fmtNum(ads.output)}</td>
      <td class="num">${fmtNum(revenue)}</td>
      <td class="num">${roi===null? '—' : fmtPct(roi)}</td>
    </tr>`;
  }).join('');
  const totalCost = MONTHS.reduce((s,m)=> s+adsMonthTotals(year,m).cost, 0);
  const totalOutput = MONTHS.reduce((s,m)=> s+adsMonthTotals(year,m).output, 0);
  const totalRevenue = yearTotals(year).amount;
  const totalRoi = totalCost>0 ? Math.round(((totalRevenue-totalCost)/totalCost)*1000)/10 : null;
  return `
  <div class="card card-pad">
    <div style="font-size:19px;font-weight:800;margin-bottom:14px">گزارش تبلیغات</div>
    <div class="xlsx-wrap">
      <table class="xlsx">
        <thead><tr><th>ماه</th><th>هزینه تبلیغات</th><th>تعداد خروجی</th><th>مبلغ فروش</th><th>ROI</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr>
          <td style="font-weight:800">جمع سال</td>
          <td class="num" style="font-weight:800">${fmtNum(totalCost)}</td>
          <td class="num" style="font-weight:800">${fmtNum(totalOutput)}</td>
          <td class="num" style="font-weight:800">${fmtNum(totalRevenue)}</td>
          <td class="num" style="font-weight:800">${totalRoi===null?'—':fmtPct(totalRoi)}</td>
        </tr></tfoot>
      </table>
    </div>
  </div>`;
}
function downloadReportExcel(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const year = state.reportYear;

  if(state.reportTab==='comprehensive'){
    const header = ['ماه','سرنخ','نرخ تبدیل','مشتری','میانگین سبد','مبلغ فروش','هزینه تبلیغات','هزینه جذب سرنخ','هزینه هر مشتری','نسبت تبلیغات به فروش'];
    const monthlyRows = MONTHS.map(m=>{
      const d = monthAgg(year, m);
      const r = rate(d.customers, d.leads);
      const avg = d.customers>0 ? Math.round(d.amount/d.customers) : 0;
      const cpl = d.leads>0 ? Math.round((d.adSpend||0)/d.leads) : 0;
      const cac = d.customers>0 ? Math.round((d.adSpend||0)/d.customers) : 0;
      const adRatio = d.amount>0 ? Math.round(((d.adSpend||0)/d.amount)*1000)/10 : 0;
      return [m, d.leads, r, d.customers, avg, d.amount, d.adSpend||0, cpl, cac, adRatio];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...monthlyRows]), 'گزارش ماهیانه');

    const yearsWithData = YEARS.filter(y=>{ const t=yearTotals(y); return t.leads>0 || t.customers>0 || t.amount>0; });
    const yearlyHeader = header.slice(); yearlyHeader[0] = 'سال';
    const yearlyRows = yearsWithData.map(y=>{
      const t = yearTotals(y);
      const r = rate(t.customers, t.leads);
      const avg = t.customers>0 ? Math.round(t.amount/t.customers) : 0;
      const cpl = t.leads>0 ? Math.round(t.adSpend/t.leads) : 0;
      const cac = t.customers>0 ? Math.round(t.adSpend/t.customers) : 0;
      const adRatio = t.amount>0 ? Math.round((t.adSpend/t.amount)*1000)/10 : 0;
      return [y, t.leads, r, t.customers, avg, t.amount, t.adSpend, cpl, cac, adRatio];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([yearlyHeader, ...yearlyRows]), 'گزارش سالیانه');
    XLSX.writeFile(wb, `dentik-گزارش-جامع-${year}.xlsx`);
  }

  else if(state.reportTab==='comparative'){
    const ccMonth = state.chCompareMonth;
    const overallAmount = monthAgg(year, ccMonth).amount;
    const header = ['کانال','بازدیدکننده','لید','نرخ تبدیل','مشتری','مبلغ فروش','هزینه تبلیغ','هزینه هر لید','سهم از فروش'];
    const rows = CHANNELS.map(ch=>{
      const t = chanMonth(ch, year, ccMonth);
      const r = rate(t.leads, t.visitors);
      const cpl = t.leads>0 ? Math.round(t.adSpend/t.leads) : 0;
      const share = overallAmount>0 ? Math.round((t.salesAmount/overallAmount)*1000)/10 : 0;
      return [CHANNEL_LABEL[ch], t.visitors, t.leads, r, t.salesCount, t.salesAmount, t.adSpend, cpl, share];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'مقایسه کانال‌ها');
    XLSX.writeFile(wb, `dentik-گزارش-مقایسه‌ای-${ccMonth}-${year}.xlsx`);
  }

  else if(state.reportTab==='breakdown'){
    const header = ['ماه','بازدیدکننده','لید','نرخ تبدیل','مشتری','مبلغ فروش','هزینه تبلیغ','هزینه هر لید'];
    CHANNELS.forEach(ch=>{
      const rows = MONTHS.map(m=>{
        const d = chanMonth(ch, year, m);
        const r = rate(d.leads, d.visitors);
        const cpl = d.leads>0 ? Math.round(d.adSpend/d.leads) : 0;
        return [m, d.visitors, d.leads, r, d.salesCount, d.salesAmount, d.adSpend, cpl];
      });
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), CHANNEL_LABEL[ch]);
    });
    XLSX.writeFile(wb, `dentik-گزارش-تفکیکی-${year}.xlsx`);
  }
}
function downloadCustomerReportExcel(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const year = state.customerReportYear;
  const wb = XLSX.utils.book_new();

  if(state.customerReportsTab==='comprehensive'){
    const header = ['ماه','تعداد لید','نرخ تبدیل','تعداد مشتری','میانگین سبد فروش','مبلغ فروش'];
    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const rows = MONTHS.map(m=>{
      const leadCount = acqChannels.reduce((sum,ch)=> sum + channelStatFor(ch.id, year, m).leads, 0);
      const won = CUSTOMERS.filter(c=>c.acqYear===year && c.acqMonth===m && c.channelId && customerPurchases(c.id).length>0);
      const convRate = rate(won.length, leadCount);
      const purchasesThisMonth = PURCHASES.filter(p=>p.year===year && p.month===m);
      const revenue = purchasesThisMonth.reduce((s,p)=>s+p.amount,0);
      const avg = purchasesThisMonth.length? Math.round(revenue/purchasesThisMonth.length) : 0;
      return [m, leadCount, convRate, won.length, avg, revenue];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'گزارش جامع');
    XLSX.writeFile(wb, `dentik-گزارش-جامع-${year}.xlsx`);
  }

  else if(state.customerReportsTab==='channels'){
    const header = ['ماه','کانال','بازدیدکننده','لید','مشتری','مبلغ فروش','نرخ تبدیل','ROI'];
    const chTotals = {};
    MKT_CHANNELS.forEach(ch=> chTotals[ch.id] = {visitors:0, leads:0, customers:0, revenue:0, adCost:0});
    const rows = [];
    MONTHS.forEach(m=>{
      MKT_CHANNELS.forEach(ch=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqMonth===m && c.acqYear===year);
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m).reduce((s2,a)=>s2+a.cost,0);
        const roi = adCost>0 ? Math.round(((revenue-adCost)/adCost)*1000)/10 : '';
        chTotals[ch.id].visitors += s.visitors; chTotals[ch.id].leads += s.leads;
        chTotals[ch.id].customers += won.length; chTotals[ch.id].revenue += revenue; chTotals[ch.id].adCost += adCost;
        rows.push([m, ch.name, s.visitors, s.leads, won.length, revenue, rate(won.length,s.visitors), roi]);
      });
    });
    MKT_CHANNELS.forEach(ch=>{
      const t = chTotals[ch.id];
      const roi = t.adCost>0 ? Math.round(((t.revenue-t.adCost)/t.adCost)*1000)/10 : '';
      rows.push(['جمع کل', ch.name, t.visitors, t.leads, t.customers, t.revenue, rate(t.customers,t.visitors), roi]);
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'کانال‌های بازاریابی');

    const perHeader = ['ماه','بازدیدکننده','لید','مشتری','نرخ تبدیل','مبلغ فروش','ROI'];
    MKT_CHANNELS.forEach(ch=>{
      let ty={visitors:0,leads:0,customers:0,revenue:0,adCost:0};
      const perRows = MONTHS.map(m=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqMonth===m && c.acqYear===year);
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m).reduce((s2,a)=>s2+a.cost,0);
        const roi = adCost>0 ? Math.round(((revenue-adCost)/adCost)*1000)/10 : '';
        ty.visitors+=s.visitors; ty.leads+=s.leads; ty.customers+=won.length; ty.revenue+=revenue; ty.adCost+=adCost;
        return [m, s.visitors, s.leads, won.length, rate(won.length,s.visitors), revenue, roi];
      });
      const tRoi = ty.adCost>0 ? Math.round(((ty.revenue-ty.adCost)/ty.adCost)*1000)/10 : '';
      perRows.push(['جمع کل', ty.visitors, ty.leads, ty.customers, rate(ty.customers,ty.visitors), ty.revenue, tRoi]);
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([perHeader, ...perRows]), ch.name.slice(0,31));
    });
    XLSX.writeFile(wb, `dentik-کانال‌های‌بازاریابی-${year}.xlsx`);
  }

  else if(state.customerReportsTab==='ads'){
    const header = ['ماه','هزینه تبلیغات','تعداد خروجی','هزینه هر سرنخ','ROI'];
    const rows = MONTHS.map(m=>{
      const t = mktAdsMonthTotals(null, year, m);
      const cpl = t.output>0? Math.round(t.cost/t.output) : 0;
      const revenue = PURCHASES.filter(p=>p.year===year&&p.month===m).reduce((s,p)=>s+p.amount,0);
      const roi = t.cost>0? Math.round(((revenue-t.cost)/t.cost)*1000)/10 : '';
      return [m, t.cost, t.output, cpl, roi];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([header, ...rows]), 'گزارش تبلیغات');

    const chHeader = ['کانال','هزینه تبلیغات','بازدیدکننده','خروجی','هزینه هر سرنخ','هزینه هر مشتری'];
    const chRows = MKT_CHANNELS.map(ch=>{
      const adsForCh = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year);
      const cost = adsForCh.reduce((s,a)=>s+a.cost,0);
      const output = adsForCh.reduce((s,a)=>s+a.output,0);
      const visitors = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).visitors,0);
      const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqYear===year);
      const won = custs.filter(c=>customerPurchases(c.id).length>0);
      const cpl = output>0? Math.round(cost/output) : '';
      const cpc = won.length>0? Math.round(cost/won.length) : '';
      return [ch.name, cost, visitors, output, cpl, cpc];
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([chHeader, ...chRows]), 'به تفکیک کانال');
    XLSX.writeFile(wb, `dentik-گزارش-تبلیغات-${year}.xlsx`);
  }
}
function downloadReportPDF(){ window.print(); }
function renderChannelCompareFooterRow(chTotals, overallAmount){
  const agg = {visitors:0, leads:0, salesCount:0, salesAmount:0, adSpend:0};
  CHANNELS.forEach(ch=>{
    const t = chTotals[ch];
    agg.visitors+=t.visitors; agg.leads+=t.leads; agg.salesCount+=t.salesCount; agg.salesAmount+=t.salesAmount; agg.adSpend+=t.adSpend;
  });
  const convRate = rate(agg.leads, agg.visitors);
  const cpl = agg.leads>0 ? agg.adSpend/agg.leads : 0;
  const share = overallAmount>0 ? Math.round((agg.salesAmount/overallAmount)*1000)/10 : 0;
  return `<tr>
    <td style="font-weight:800">جمع</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.visitors)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.leads)}</td>
    <td class="num" style="font-weight:800">${fmtPct(convRate)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.salesCount)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.salesAmount)}</td>
    <td class="num" style="font-weight:800">${fmtNum(agg.adSpend)}</td>
    <td class="num" style="font-weight:800">${agg.leads>0?fmtNum(cpl):'—'}</td>
    <td class="num" style="font-weight:800">${overallAmount>0?fmtPct(share):'—'}</td>
  </tr>`;
}

/* ======================= PAGE: DATA ENTRY (monthly sheet) ======================= */
function avgMonthlyRate(year){
  const rates = MONTHS.map(m=>monthAgg(year,m)).filter(d=>d.leads>0).map(d=>rate(d.customers,d.leads));
  if(rates.length===0) return 0;
  return Math.round((rates.reduce((a,b)=>a+b,0)/rates.length)*10)/10;
}
function renderChannelRows(channel, year){
  const y = CHANNEL_DATA[channel][year];
  return MONTHS.map(m=>{
    const d = y[m];
    const adSpend = adsSumFor(channel, year, m);
    return `<tr>
      <td class="month-cell">${m}</td>
      <td class="readonly num" id="ca-${channel}-${m}">${adSpend? fmtNum(adSpend):'—'}</td>
      <td><input type="text" inputmode="numeric" value="${d.visitors? fmtNum(d.visitors):''}" placeholder="۰" oninput="onChanInput('${channel}','${m}','visitors',this)"/></td>
      <td><input type="text" inputmode="numeric" value="${d.leads? fmtNum(d.leads):''}" placeholder="۰" oninput="onChanInput('${channel}','${m}','leads',this)"/></td>
      <td><input type="text" inputmode="numeric" value="${d.salesCount? fmtNum(d.salesCount):''}" placeholder="۰" oninput="onChanInput('${channel}','${m}','salesCount',this)"/></td>
      <td><input type="text" inputmode="numeric" value="${d.salesAmount? fmtNum(d.salesAmount):''}" placeholder="۰" oninput="onChanInput('${channel}','${m}','salesAmount',this)"/></td>
    </tr>`;
  }).join('');
}
function renderChannelFooterRow(channel, year){
  const t = channelYearTotals(channel, year);
  return `<tr>
    <td style="font-weight:800">جمع سال</td>
    <td class="num" style="font-weight:800" id="fa-${channel}">${fmtNum(t.adSpend)}</td>
    <td class="num" style="font-weight:800" id="fv-${channel}">${fmtNum(t.visitors)}</td>
    <td class="num" style="font-weight:800" id="fl-${channel}">${fmtNum(t.leads)}</td>
    <td class="num" style="font-weight:800" id="fs-${channel}">${fmtNum(t.salesCount)}</td>
    <td class="num" style="font-weight:800" id="fm-${channel}">${fmtNum(t.salesAmount)}</td>
  </tr>`;
}
function openAdModal(){ state.adModal = 'new'; render(); }
function editAd(id){ state.adModal = id; render(); }
function closeAdModal(){ state.adModal = null; render(); }
function adModalHtml(){
  if(!state.adModal) return '';
  const isEdit = state.adModal!=='new';
  const a = isEdit ? ADS.find(x=>x.id===state.adModal) : null;
  if(isEdit && !a){ state.adModal = null; return ''; }
  return stdFormHtml({ entity:'تبلیغ', isEdit:isEdit, name:a? (a.channel||'') : '', onSave:`saveAdModal()`, onClose:'closeAdModal', onDelete:a? `deleteAd(${a.id})` : null, body:`
      ${isEdit?'':`<div style="margin:10px 0 4px"><input type="file" id="ma-upload-input" accept=".xlsx,.xls" style="display:none" onchange="handleMktAdsUpload(this)"/><button type="button" class="btn secondary small" style="display:inline-flex;align-items:center;gap:6px" onclick="document.getElementById('ma-upload-input').click()"><span style="display:inline-flex;width:15px;height:15px;flex:none">${ICO.upload}</span> آپلود از اکسل</button></div>`}
      <div class="field"><label>تاریخ</label>
        ${calendarPopupHtml('ad-date', (a&&a.year)?a.year:state.deYear, (a&&a.month)?a.month:getCurrentPersianYMD().month, a?a.day:'')}
      </div>
      <div class="field"><label>کانال ارتباطی</label><select id="ad-channel">${CHANNELS.map(ch=>`<option value="${ch}" ${a&&a.channel===ch?'selected':''}>${CHANNEL_LABEL[ch]}</option>`).join('')}</select></div>
      <div class="field"><label>هزینه تبلیغات</label><input id="ad-cost" type="text" inputmode="numeric" value="${a&&a.cost? fmtNum(a.cost):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      <div class="field"><label>روش تبلیغ</label><select id="ad-type">${AD_TYPES.map(t=>`<option ${a&&a.type===t?'selected':''}>${t}</option>`).join('')}</select></div>
      <div class="field"><label>تعداد خروجی</label><input id="ad-output" type="text" inputmode="numeric" value="${a&&a.output? fmtNum(a.output):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      <div class="field"><label>گزارش کار</label><textarea id="ad-note">${a?a.note:''}</textarea></div>` });
}
async function saveAdModal(){
  const day = document.getElementById('cal-date-day-ad-date').value.trim();
  if(!day){ alert('روز را وارد کنید.'); return; }
  const body = {
    year: document.getElementById('cal-date-year-ad-date').value,
    month: document.getElementById('cal-date-month-ad-date').value,
    day: parseFa(day),
    channel: document.getElementById('ad-channel').value,
    cost: parseFa(document.getElementById('ad-cost').value),
    type: document.getElementById('ad-type').value,
    output: parseFa(document.getElementById('ad-output').value),
    note: document.getElementById('ad-note').value,
  };
  const isEdit = state.adModal!=='new';
  if(isEdit) body.id = state.adModal;
  try{
    await saveAdApi(body);
    showToast(isEdit? 'تبلیغ به‌روزرسانی شد' : 'تبلیغ ثبت شد');
    state.adModal = null;
    await loadAds();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تبلیغ'); }
}
async function deleteAd(id){
  if(!confirm('این تبلیغ حذف شود؟')) return;
  try{ await deleteAdApi(id); await loadAds(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}

/* ======================= PAGE: MARKETING ENTRY (ثبت اطلاعات) — 3 tabs ======================= */
let _purchasesIndex = null, _purchasesIndexSrc = null;
function purchasesIndex(){
  if(_purchasesIndexSrc !== PURCHASES){
    _purchasesIndex = new Map();
    for(const p of PURCHASES){
      let arr = _purchasesIndex.get(p.customerId);
      if(!arr){ arr = []; _purchasesIndex.set(p.customerId, arr); }
      arr.push(p);
    }
    _purchasesIndexSrc = PURCHASES;
  }
  return _purchasesIndex;
}
function customerPurchases(customerId){ return purchasesIndex().get(customerId) || []; }
function customerPurchaseTotal(customerId){ return customerPurchases(customerId).reduce((s,p)=>s+p.amount,0); }
function mktAdsMonthTotals(channelId, year, month){
  const rows = MKT_ADS.filter(a=> (!channelId || a.channelId===String(channelId)) && a.year===year && (month===null || a.month===month));
  return { cost: rows.reduce((s,a)=>s+a.cost,0), output: rows.reduce((s,a)=>s+a.output,0) };
}
function setDataentryTab(t){ state.dataentryTab = t; render(); }
function changeMktEntryYear(v){ state.mktEntryYear = v; render(); }

function pageCustomers(){
  const year = state.mktEntryYear;
  return pageChannelsTab(year);
}

/* ---- Tab: کانال‌های بازاریابی ---- */
function channelsSystemFlowHtml(year){
  if(!MKT_CHANNELS.length) return '';
  const rows = MKT_CHANNELS.map(ch=>{
    const visitors = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).visitors,0);
    const leads = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).leads,0);
    return { name:ch.name, visitors, leads, convRate: rate(leads, visitors) };
  });
  const sysRows = rows.map(r=>`<div class="ch-sys-row">
      <div class="ch-sys-io">
        <span class="ch-sys-io-l">ورود</span>
        <span class="ch-sys-io-n">${fmtNum(r.visitors)}</span>
      </div>
      <div class="ch-sys-arrow">${ICO.chevronLeft||'←'}</div>
      <div class="ch-sys-box">${r.name}</div>
      <div class="ch-sys-arrow">${ICO.chevronLeft||'←'}</div>
      <div class="ch-sys-io">
        <span class="ch-sys-io-l">خروج</span>
        <span class="ch-sys-io-n">${fmtNum(r.leads)}</span>
      </div>
      <div class="ch-sys-rate">${fmtPct(r.convRate)}<span class="ch-sys-rate-l">نرخ تبدیل</span></div>
    </div>`).join('');
  return `<div class="card card-pad" style="margin-bottom:16px">
    <div style="font-size:15px;font-weight:800;margin-bottom:16px">نمای کلی کانال‌ها — ${year}</div>
    <div style="display:flex;flex-direction:column;gap:10px">${sysRows}</div>
  </div>`;
}
function pageChannelsTab(year){
  const blocks = MKT_CHANNELS.map(ch=>{
    const rows = MONTHS.map(m=>{
      const s = channelStatFor(ch.id, year, m);
      return `<tr>
        <td style="font-weight:700">${m}</td>
        <td><input class="dt-cell-num" type="text" inputmode="numeric" value="${s.visitors?fmtNum(s.visitors):''}" placeholder="۰" oninput="onChannelStatInput(${ch.id},'${m}','visitors',this)"/></td>
        <td><input class="dt-cell-num" type="text" inputmode="numeric" value="${s.leads?fmtNum(s.leads):''}" placeholder="۰" oninput="onChannelStatInput(${ch.id},'${m}','leads',this)"/></td>
        <td class="num" id="cst-rr-${ch.id}-${m}">${fmtPct(rate(s.leads, s.visitors))}</td>
      </tr>`;
    }).join('');
    const totalV = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).visitors,0);
    const totalL = MONTHS.reduce((sum,m)=>sum+channelStatFor(ch.id,year,m).leads,0);
    return `
    <div style="margin-top:16px">
      <div style="font-size:14px;font-weight:800;margin-bottom:8px">${ch.name}</div>
      <div class="dt-wrap"><div class="dt-card"><table class="dt">
        <thead><tr><th>ماه</th><th>تعداد بازدیدکننده (ورودی)</th><th>تعداد لید (خروجی)</th><th>نرخ تبدیل</th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td>جمع سال</td><td class="num" id="cst-v-${ch.id}">${fmtNum(totalV)}</td><td class="num" id="cst-l-${ch.id}">${fmtNum(totalL)}</td><td class="num" id="cst-r-${ch.id}">${fmtPct(rate(totalL, totalV))}</td></tr></tfoot>
      </table></div></div>
    </div>`;
  }).join('');
  return pageShell({ title:'کانال‌های بازاریابی', tools:`
      ${pgSelectHtml('chYear', YEARS.map(y=>[y,y]), year, "changeMktEntryYear('%V%')")}
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadChannelsSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('channels','کانال‌های بازاریابی')">${ICO.pdf}</button>
      <button class="btn" onclick="openChannelMgmt()">+ مدیریت کانال‌ها</button>`, body:`
  <div id="dt-src-channels">
  ${blocks || `<div class="card card-pad" style="color:var(--ink-faint);margin-top:16px">هنوز کانال بازاریابی‌ای تعریف نشده — از دکمهٔ «+» بالا کانال اضافه کنید.</div>`}
  </div>
  ` });
}
let mktStatSaveTimers = {};
function onChannelStatInput(channelId, month, field, el){
  const n = parseFa(el.value);
  el.value = n? fmtNum(n) : '';
  const pos = el.value.length; if(el.setSelectionRange) el.setSelectionRange(pos,pos);
  let s = CHANNEL_STATS.find(x=>x.channelId===String(channelId) && x.year===state.mktEntryYear && x.month===month);
  if(!s){ s = {channelId:String(channelId), year:state.mktEntryYear, month, visitors:0, leads:0}; CHANNEL_STATS.push(s); }
  s[field] = n;
  const totalV = MONTHS.reduce((sum,m)=>sum+channelStatFor(channelId,state.mktEntryYear,m).visitors,0);
  const totalL = MONTHS.reduce((sum,m)=>sum+channelStatFor(channelId,state.mktEntryYear,m).leads,0);
  const elV = document.getElementById('cst-v-'+channelId); if(elV) elV.textContent = fmtNum(totalV);
  const elL = document.getElementById('cst-l-'+channelId); if(elL) elL.textContent = fmtNum(totalL);
  const elR = document.getElementById('cst-r-'+channelId); if(elR) elR.textContent = fmtPct(rate(totalL, totalV));
  const elRR = document.getElementById('cst-rr-'+channelId+'-'+month); if(elRR) elRR.textContent = fmtPct(rate(s.leads, s.visitors));
  const timerKey = channelId+'-'+month+'-'+field;
  if(mktStatSaveTimers[timerKey]) clearTimeout(mktStatSaveTimers[timerKey]);
  mktStatSaveTimers[timerKey] = setTimeout(async()=>{
    try{ await saveChannelStatApi({channelId, year:state.mktEntryYear, month, visitors:s.visitors, leads:s.leads}); showToast('ذخیره شد'); }
    catch(e){ showToast('خطا در ذخیره‌سازی'); }
  }, 900);
}
function openChannelMgmt(){ state.channelMgmtOpen = true; render(); }
function closeChannelMgmt(){ state.channelMgmtOpen = false; render(); }
function channelMgmtModalHtml(){ return state.channelMgmtOpen ? listManagerHtml('channel', 'closeChannelMgmt') : ''; }
async function addMktChannel(){
  const name = document.getElementById('new-channel-name').value.trim();
  if(!name) return;
  try{ await saveMktChannelApi({name, isAcquisition:true}); await loadMktChannels(); render(); }
  catch(e){ alert(e.message||'خطا'); }
}
async function toggleChannelAcquisition(id, checked){
  const c = MKT_CHANNELS.find(x=>x.id===id); if(!c) return;
  try{ await saveMktChannelApi({id, name:c.name, isAcquisition:checked}); c.isAcquisition = checked; render(); }
  catch(e){ showToast('خطا در ذخیره'); }
}
async function deleteMktChannel(id){
  if(!confirm('این کانال حذف شود؟ (آمار ثبت‌شدهٔ آن هم حذف می‌شود)')) return;
  try{ await deleteMktChannelApi(id); state.simpleForm = null; await Promise.all([loadMktChannels(), loadChannelStats()]); render(); }
  catch(e){ alert(e.message||'خطا در حذف'); }
}

/* ---- Tab: مشتریان ---- */
/* اشخاص: یک جدول، سه تب بر اساس نوع — لید (بدون خرید)، مشتری (با خرید)، تأمین‌کننده (دستی) */
const PERSON_TYPES = [['lead','لیدها'],['customer','مشتریان'],['supplier','تأمین‌کنندگان']];
function personTypeOf(c){ return c.personType==='supplier' ? 'supplier' : (personHasSale(c.id) ? 'customer' : 'lead'); }
function setPersonsType(t){ state.personsType = t; render(); }
function pagePersons(){
  const key = 'persons';
  const ptype = PERSON_TYPES.some(t=>t[0]===state.personsType) ? state.personsType : 'customer';
  const list = CUSTOMERS.filter(c=>personTypeOf(c)===ptype).filter(c=>{
    if(state.personsDateFrom && compareYMD(c.acqYear,c.acqMonth,c.acqDay, state.personsDateFrom.year,state.personsDateFrom.month,state.personsDateFrom.day) < 0) return false;
    if(state.personsDateTo && compareYMD(c.acqYear,c.acqMonth,c.acqDay, state.personsDateTo.year,state.personsDateTo.month,state.personsDateTo.day) > 0) return false;
    return true;
  });
  const cols = [
    { id:'name', label:'نام و نام‌خانوادگی', strong:true, sort:c=>c.name, filter:true, text:c=>c.name||'', cell:c=>c.name },
    { id:'phone', label:'شماره تماس', sort:c=>c.phone, filter:true, text:c=>c.phone||'', cell:c=>c.phone?faDigits(c.phone):'—' },
    { id:'city', label:'شهر', sort:c=>c.city, filter:true, text:c=>c.city||'', cell:c=>c.city||'—' },
    { id:'nationalId', label:'کد ملی', sort:c=>c.nationalId, filter:true, text:c=>c.nationalId||'', cell:c=>c.nationalId?faDigits(c.nationalId):'—' },
    { id:'occupation', label:'شغل', sort:c=>c.occupation, filter:true, text:c=>c.occupation||'', cell:c=>c.occupation||'—' },
    { id:'birth', label:'تاریخ تولد', sort:c=>`${c.birthYear}${c.birthMonth}${c.birthDay}`, cell:c=>c.birthYear? fmtDateShort(c.birthDay,c.birthMonth,c.birthYear) : '—' },
    { id:'channel', label:'شیوه آشنایی', sort:c=>mktChannelName(c.channelId), filter:true, text:c=>mktChannelName(c.channelId), cell:c=>mktChannelName(c.channelId) },
    { id:'acq', label:'تاریخ آشنایی', sort:c=>`${c.acqYear}${c.acqMonth}${c.acqDay}`, cell:c=>c.acqYear? fmtDateShort(c.acqDay,c.acqMonth,c.acqYear) : '—' },
    { id:'note', label:'خصوصیات فردی', align:'right', filter:true, ellipsis:true, text:c=>c.note||'', cell:c=>c.note||'—' },
  ];
  const typeTabs = `<div class="sub-tabs">${PERSON_TYPES.map(([k,l])=>`<button class="chip-filter ${ptype===k?'active':''}" onclick="setPersonsType('${k}')">${l} <span class="sub-n">${fmtNum(CUSTOMERS.filter(c=>personTypeOf(c)===k).length)}</span></button>`).join('')}</div>`;
  return pageShell({ title:'اشخاص', tools:`
      ${dateFilterDropdownHtml('persons')}
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadCustomersSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('persons','گزارش اشخاص')">${ICO.pdf}</button>
      ${dtSearchBoxHtml('persons', cols)}
      <button class="btn" onclick="openCustomerModal(false, '${ptype==='supplier'?'supplier':''}')">+ افزودن</button>
    `, body:`${typeTabs}
  ${dentikTable(key, {
    cols, list, emptyText:'در این دسته کسی ثبت نشده',
    rowClick: c=>`editCustomer(${c.id})`,
    rowActions: c=>`<td class="dt-actions" onclick="event.stopPropagation()"><button class="icon-only-btn" style="width:28px;height:24px" title="سوابق" onclick="openPersonHistory(${c.id})">${ICO.clock}</button></td>`,
  })}
  ` });
}
function togglePersonMenu(id){ state.personsMenuOpenId = state.personsMenuOpenId===id ? null : id; render(); }
function changePersonsSearch(v){ state.personsSearch = v; render(); }
function changePersonsYearFilter(sel){ state.personsYearFilter = sel.value; render(); }
function openPersonHistory(id){ state.personsMenuOpenId = null; state.personHistoryId = id; render(); }
function closePersonHistory(){ state.personHistoryId = null; render(); }
/* شمارهٔ فاکتور: پشت‌سرهم از ستون invoice_no؛ تا اجرای migration، شناسهٔ فروش */
function saleNo(s){ return s ? (s.invoiceNo || s.id) : ''; }
function saleItemsFor(saleId){ return SALE_ITEMS.filter(i=>i.saleId===saleId); }
/* ===== محاسبهٔ فاکتور فروش =====
   cfg = { discOn, discPct, taxOn, taxPct } — تخفیف/مالیات خاموش = صفر؛ حالت «٪» = درصد، وگرنه مبلغ ردیف.
   هر ردیف: مبلغ = تعداد × مبلغ واحد؛ تخفیف از مبلغ کم می‌شود؛ مالیات روی مبلغِ پس از تخفیف؛ مبلغ کل ردیف = مبلغ − تخفیف + مالیات.
   جمع: مجموع = Σ مبلغ ردیف‌ها، قابل پرداخت = مجموع − Σ تخفیف + Σ مالیات (= Σ مبلغ کل ردیف‌ها). */
function saleCfgOf(sale){
  const dm = sale && sale.discountMode, tm = sale && sale.taxMode;
  return { discOn: dm==='amount'||dm==='percent', discPct: dm==='percent', taxOn: tm==='amount'||tm==='percent', taxPct: tm==='percent' };
}
function saleLineCalc(it, cfg){
  const base = Math.max(0, Math.round((+it.price||0) * (+it.qty||0)));
  const dv = Math.max(0, +it.discount||0), tv = Math.max(0, +it.tax||0);
  const disc = !cfg.discOn ? 0 : Math.min(base, Math.round(cfg.discPct ? base*Math.min(dv,100)/100 : dv));
  const after = base - disc;
  const tax = !cfg.taxOn ? 0 : Math.round(cfg.taxPct ? after*tv/100 : tv);
  return { base, disc, tax, total: after + tax };
}
function saleSums(items, cfg){
  const r = { gross:0, disc:0, tax:0, payable:0 };
  items.forEach(it=>{ const c = saleLineCalc(it, cfg); r.gross += c.base; r.disc += c.disc; r.tax += c.tax; r.payable += c.total; });
  return r;
}
function saleTotal(saleId){ return saleSums(saleItemsFor(saleId), saleCfgOf(SALES.find(s=>s.id===saleId))).payable; }
function toggleSaleDetail(id){ state.saleDetailOpenId = state.saleDetailOpenId===id ? null : id; render(); }
/* تراکنش‌های یک مشتری: فروش‌ها، اجرای فرایندها (خدمات، کمپین، …) و تسک‌هایی که مشتری در فیلدهایشان انتخاب شده */
function valueHasName(v, name){
  if(v===null || v===undefined || !name) return false;
  if(Array.isArray(v)) return v.some(x=>valueHasName(x, name));
  if(typeof v==='object') return Object.values(v).some(x=>valueHasName(x, name));
  return String(v).trim()===name;
}
/* تاریخ ثبت سرور (میلادی) ← {year, month, day} شمسی برای مرتب‌سازی کنار بقیهٔ سوابق */
function isoToPersianYMD(str){
  const m = String(str||'').match(/^(\d{4})-(\d{2})-(\d{2})/); if(!m) return null;
  try{
    const parts = new Intl.DateTimeFormat('fa-IR-u-ca-persian', {year:'numeric', month:'long', day:'numeric'}).formatToParts(new Date(+m[1], +m[2]-1, +m[3], 12));
    const raw = (parts.find(p=>p.type==='month')||{}).value||'';
    return { year: faDigits(toLatinDigits((parts.find(p=>p.type==='year')||{}).value||'')), month: MONTHS.find(x=>raw.indexOf(x)!==-1)||'', day: faDigits(toLatinDigits((parts.find(p=>p.type==='day')||{}).value||'')) };
  }catch(e){ return null; }
}
function customerTransactions(c){
  const name = (c.name||'').trim(), out = [];
  /* فرصت‌ها و سوابقشان (یادداشت‌ها و تعامل‌ها) */
  if(hasPerm('marketingLab') && MK.loaded){
    MK.leads.filter(o=>o.customerId===c.id).forEach(o=>{
      const prods = oppProducts(o).join('، ');
      out.push({ y:o.year, m:o.month, d:o.day, kind:'فرصت', title: prods || 'فرصت', meta: mkStageBadge(o.stage), open:`openMkLead(${o.id})` });
      MK.interactions.filter(x=>x.oppId===o.id).forEach(x=>{ const pd = isoToPersianYMD(x.createdAt) || {};
        out.push({ y:pd.year, m:pd.month, d:pd.day, kind:'تعامل', title:`${x.kind}${x.text? ' — '+x.text : ''}`, meta: x.done ? '<span class="ph-done">✓ انجام شد</span>' : (x.dueYear ? `<span class="${intOverdue(x)?'opp-late':''}">⏰ ${intDueLabel(x)}</span>` : ''), open:`openMkInteraction(${x.id})` }); });
      MK.notes.filter(n=>n.entityType==='opportunity' && n.entityId===o.id).forEach(n=>{ const pd = isoToPersianYMD(n.createdAt) || {};
        out.push({ y:pd.year, m:pd.month, d:pd.day, kind:'یادداشت', title:n.text, meta:'', open:`openMkLead(${o.id})` }); });
    });
  }
  /* دریافت‌ها و پرداخت‌ها */
  if(hasPerm('finance') && FIN.loaded) FIN.txns.filter(t=>t.personId===c.id).forEach(t=>out.push({ y:t.year, m:t.month, d:t.day, kind:finKindLabel(t.kind), title:`${finSubject(t)}${t.note? ' — '+t.note : ''}`,
    meta:`${t.status!=='done'? statusBadge3(t.status)+' ' : ''}${finAmountHtml(t)}`, open:`openFinTxn(${t.id})` }));
  if((hasPerm('finance') || hasPerm('purchasing')) && INV.loaded) INV.purchases.filter(p=>p.supplierId===c.id).forEach(p=>out.push({ y:p.year, m:p.month, d:p.day, kind:'خرید',
    title: invItemsOf(p.id).map(i=> i.kind==='stock' ? ((invProduct(i.productId)||{}).name||'کالا') : ((finCat(i.catId)||{}).name||'هزینه')).join('، ') || 'فاکتور خرید',
    meta:`<span class="num" style="font-weight:700">${fmtNum(invPurchaseTotal(p.id))}</span>`, open:`openInvPurchase(${p.id})` }));
  SALES.filter(s=>s.customerId===c.id).forEach(s=>out.push({ y:s.year, m:s.month, d:s.day, kind:'فروش', title: saleItemsFor(s.id).map(i=>i.productName).filter(Boolean).join('، ') || 'فروش', meta:`<span class="num" style="font-weight:700">${fmtNum(saleTotal(s.id))}</span>`, open:`openSaleDetailModal(${s.id})` }));
  const runTaskIds = new Set();
  ACTIVITY_LOGS.filter(l=>l.result).forEach(l=>{
    const data = runDataOf(l);
    const steps = Array.isArray(data.steps)? data.steps : [];
    if(!steps.some(st=>valueHasName(st.fieldValues, name))) return;
    steps.forEach(st=>{ if(st.delegatedTaskId) runTaskIds.add(String(st.delegatedTaskId)); });
    const [y,m,d] = (l.date||'').split('-');
    out.push({ y, m, d, kind:runShortLabel(l.activityId), title:runLogTitle(l), meta:statusBadge3(data.status), open:`openActivityRunLog(${l.id})` });
  });
  const taskExtra = FORM_VALUES.task || {};
  MEETING_ACTIONS.forEach(a=>{
    let fd = null; try{ fd = a.formData ? JSON.parse(a.formData) : null; }catch(e){}
    if(!(runTaskIds.has(String(a.id)) || valueHasName(fd, name) || valueHasName(taskExtra[a.id], name))) return;
    out.push({ y:a.schYear, m:a.schMonth, d:a.schDay, kind:'تسک', title:a.title||a.description||'تسک', meta:statusBadge3(a.status), open:`openActionDetail(${a.id})` });
  });
  return out.sort((a,b)=> (b.y?1:0)-(a.y?1:0) || (a.y && b.y ? compareYMD(b.y,b.m,b.d, a.y,a.m,a.d) : 0));
}
function personHistoryModalHtml(){
  if(!state.personHistoryId) return '';
  const c = CUSTOMERS.find(x=>x.id===state.personHistoryId);
  if(!c){ state.personHistoryId = null; return ''; }
  if(!FORM_VALUES.task) loadFormValues('task').then(()=>{ if(state.personHistoryId) render(); });
  if(hasPerm('marketingLab') && !MK.loaded && !MK.loading){ MK.loading = true; loadMkData().then(()=>{ MK.loading = false; if(state.personHistoryId) render(); }); }
  if(hasPerm('finance')) finEnsure();
  if(hasPerm('purchasing')) invEnsure();
  const list = customerTransactions(c);
  const bal = hasPerm('finance') && FIN.loaded && FIN.ready ? finPersonBalance(c.id) : null;
  return stdFormHtml({ entity:'سوابق', isEdit:true, name:c.name, width:520, readOnly:true, onClose:'closePersonHistory', body:`
      ${bal!==null && (bal || SALES.some(s=>+s.customerId===c.id)) ? `<div class="ph-bal" data-print="مانده حساب">مانده حساب: ${bal ? `<b class="num ${bal>0?'fin-a-payment':'fin-a-receipt'}">${fmtNum(Math.abs(bal))}</b> تومان ${bal>0?'بدهکار':'بستانکار'}` : '<b>تسویه</b>'}</div>` : ''}
      <div class="ph-list" data-print="سوابق">
        ${list.map(t=>`<div class="ph-row" onclick="state.personHistoryId=null;${t.open}">
          <span class="ph-date num">${t.y? fmtDateShort(t.d,t.m,t.y) : '—'}</span>
          <span class="ph-kind">${t.kind}</span>
          <span class="ph-title">${t.title}</span>
          <span class="ph-meta">${t.meta}</span>
        </div>`).join('') || `<div style="color:var(--ink-faint);font-size:13px;padding:10px 0">هنوز تراکنشی برای این مشتری ثبت نشده</div>`}
      </div>` });
}
/* نام مشتری در جدول‌ها: کلیک = پروفایل خود مشتری (نه فرم ردیف) */
function customerLinkHtml(id, name){
  const c = CUSTOMERS.find(x=>String(x.id)===String(id)) || (name ? CUSTOMERS.find(x=>(x.name||'').trim()===String(name).trim()) : null);
  if(!c) return name || '—';
  return `<a class="cust-link" onclick="event.stopPropagation();openCustomerProfile(${c.id})">${c.name}</a>`;
}
function customerNamesLinkHtml(text){
  if(!text || text==='—') return text||'—';
  return String(text).split('، ').map(n=>customerLinkHtml(null, n)).join('، ');
}
function openCustomerProfile(id){ state.personHistoryId = null; editCustomer(id); }
function openCustomerModal(fromSale, ptype){ state.customerModalType = ptype||''; state.customerModal = 'new'; state.customerModalFromSale = !!fromSale; render(); }
function editCustomer(id){ state.customerModal = id; state.customerModalFromSale = false; render(); }
function closeCustomerModal(){ state.customerModal = null; state.customerModalFromSale = false; state.customerModalForField = null; render(); }
function customerModalHtml(){
  if(!state.customerModal) return '';
  const isEdit = state.customerModal!=='new';
  const c = isEdit ? CUSTOMERS.find(x=>x.id===state.customerModal) : null;
  const today = getCurrentPersianYMD();
  const nameParts = c ? (c.name||'').trim().split(' ') : [];
  const firstName = c ? (nameParts.shift()||'') : '';
  const lastName = c ? nameParts.join(' ') : '';
  const acqYear = c&&c.acqYear? c.acqYear : today.year, acqMonth = c&&c.acqMonth? c.acqMonth : today.month, acqDay = c&&c.acqDay? c.acqDay : today.day;
  const birthYear = c&&c.birthYear? c.birthYear : today.year, birthMonth = c&&c.birthMonth? c.birthMonth : today.month, birthDay = c&&c.birthDay? c.birthDay : '';
  const defaultOwnerId = c ? c.ownerId : (state.authUser? String(state.authUser.id) : '');
  if(isEdit && !c){ state.customerModal = null; return ''; }
  const ptLabel = t => t==='supplier' ? 'تأمین‌کننده' : t==='lead' ? 'لید' : 'مشتری';
  return stdFormHtml({ recordId: c? c.id : null, entity: ptLabel(c ? personTypeOf(c) : (state.customerModalType==='supplier' ? 'supplier' : (state.page==='salesHub' && state.personsType==='lead' ? 'lead' : 'customer'))), isEdit:isEdit, name:c? c.name : '', formKey:'customer', width:480,
    links: c? `<button type="button" class="sf-ico" title="سوابق (تراکنش‌ها)" onclick="stdFormClose('closeCustomerModal').then(()=>openPersonHistory(${c.id}))">${ICO.clock}</button>` : '', onSave:`saveCustomerModal()`, onClose:'closeCustomerModal', onDelete:c? `deleteCustomer(${c.id})` : null, tools:`${isEdit?'':`<input type="file" id="cu-upload-input" accept=".xlsx,.xls" style="display:none" onchange="handleCustomersUpload(this)"/><button type="button" class="icon-only-btn" title="دانلود تمپلیت خام اکسل" onclick="downloadCustomersTemplate()">${ICO.download}</button><button type="button" class="icon-only-btn" title="آپلود از اکسل" onclick="document.getElementById('cu-upload-input').click()">${ICO.upload}</button>`}`, body:`

      <div class="field"><label>نام و نام‌خانوادگی</label>
        <div style="display:flex;gap:8px">
          <input id="cu-first-name" placeholder="نام" style="flex:1" value="${firstName}"/>
          <input id="cu-last-name" placeholder="نام‌خانوادگی" style="flex:1" value="${lastName}"/>
        </div>
      </div>
      <div class="field"><label>شماره تماس</label>${latinNumInputHtml('cu-phone', c? c.phone : '', 'tel', 'مثلاً: 09121234567')}</div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>شهر</label><input id="cu-city" value="${c?c.city||'':''}"/></div>
          <div style="flex:1"><label>آدرس</label><input id="cu-address" value="${c?c.address||'':''}"/></div>
        </div>
      </div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>کد ملی</label>${latinNumInputHtml('cu-national-id', c? c.nationalId : '', 'numeric', '')}</div>
          <div style="flex:1"><label>شغل</label><input id="cu-occupation" value="${c?c.occupation||'':''}"/></div>
        </div>
      </div>

      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>تاریخ آشنایی</label>${calendarPopupHtml('cuacq', acqYear, acqMonth, acqDay)}</div>
          <div style="flex:1"><label>تاریخ تولد</label>${calendarPopupHtml('cubirth', birthYear, birthMonth, birthDay)}</div>
        </div>
      </div>

      <div class="field"><label>شیوه آشنایی</label><select id="cu-channel" onchange="document.getElementById('cu-ref-row').style.display=isReferralChannel(this.value)?'':'none'">
        <option value="" ${(!c||!c.channelId)?'selected':''}>—</option>
        ${MKT_CHANNELS.map(ch=>`<option value="${ch.id}" ${c&&c.channelId===String(ch.id)?'selected':''}>${ch.name}</option>`).join('')}
      </select></div>
      <div class="field" id="cu-ref-row" style="${c && isReferralChannel(c.channelId)? '' : 'display:none'}"><label>معرف</label>${customerComboHtml('ref', c && c.referrerId ? c.referrerId : '')}</div>
      <div class="field"><label>نوع</label><select id="cu-ptype"><option value="">لید / مشتری (خودکار، بر اساس خرید)</option><option value="supplier" ${(c? c.personType : state.customerModalType)==='supplier'?'selected':''}>تأمین‌کننده</option></select></div>
      ${c && CUSTOMERS.some(x=>x.referrerId===c.id) ? `<div class="field"><label>معرفی کرده</label><div class="tf-static">${CUSTOMERS.filter(x=>x.referrerId===c.id).map(x=>customerLinkHtml(x.id, x.name)).join('، ')}</div></div>` : ''}

      <div class="field"><label>خصوصیات فردی</label><textarea id="cu-note">${c?c.note:''}</textarea></div>` });
}
/* شماره تلفن / کد ملی: با هر کیبوردی تایپ شود، در فرم با ارقام فارسی نمایش داده و با ارقام انگلیسی ذخیره می‌شود */
function latinNumInputHtml(id, value, mode, placeholder){
  return `<input id="${id}" class="latin-num" value="${faDigits(toLatinDigits(value||'')).replace(/"/g,'&quot;')}" inputmode="${mode||'numeric'}" placeholder="${placeholder||''}" oninput="faDigitsInput(this)"/>`;
}
function readLatinNum(id){
  const el = document.getElementById(id); if(!el) return '';
  return toLatinDigits(el.value).replace(/\s+/g,'').trim();
}
async function saveCustomerModal(){
  const firstName = document.getElementById('cu-first-name').value.trim();
  const lastName = document.getElementById('cu-last-name').value.trim();
  const name = (firstName+' '+lastName).trim();
  const acqDay = document.getElementById('cal-date-day-cuacq').value.trim();
  if(!name || !acqDay){ alert('نام و روز آشنایی را وارد کنید.'); return; }
  const birthDay = document.getElementById('cal-date-day-cubirth').value.trim();
  const body = {
    name,
    phone: readLatinNum('cu-phone'),
    city: document.getElementById('cu-city').value,
    address: document.getElementById('cu-address').value,
    birthYear: birthDay ? document.getElementById('cal-date-year-cubirth').value : '',
    birthMonth: birthDay ? document.getElementById('cal-date-month-cubirth').value : '',
    birthDay: birthDay,
    acqYear: document.getElementById('cal-date-year-cuacq').value,
    acqMonth: document.getElementById('cal-date-month-cuacq').value,
    acqDay: parseFa(acqDay),
    channelId: document.getElementById('cu-channel').value,
    occupation: document.getElementById('cu-occupation').value,
    nationalId: readLatinNum('cu-national-id'),
    personType: (document.getElementById('cu-ptype')||{}).value || '',
    referrerId: isReferralChannel(document.getElementById('cu-channel').value) ? ((document.getElementById('cc-ref-id')||{}).value || '') : '',
    note: document.getElementById('cu-note').value,
  };
  const isEdit = state.customerModal!=='new';
  if(isEdit) body.id = state.customerModal;
  const otherCustomers = CUSTOMERS.filter(x=>!isEdit || x.id!==state.customerModal);
  const dupName = otherCustomers.find(x=>x.name.trim()===name);
  if(dupName){ alert(`مشتری‌ای با نام «${name}» قبلاً ثبت شده است.`); return; }
  const phone = body.phone.trim();
  if(phone){
    const dupPhone = otherCustomers.find(x=>(x.phone||'').trim()===phone);
    if(dupPhone){ alert(`شمارهٔ تماس «${phone}» قبلاً برای «${dupPhone.name}» ثبت شده است.`); return; }
  }
  const nationalId = body.nationalId.trim();
  if(nationalId){
    const dupNid = otherCustomers.find(x=>(x.nationalId||'').trim()===nationalId);
    if(dupNid){ alert(`کد ملی «${nationalId}» قبلاً برای «${dupNid.name}» ثبت شده است.`); return; }
  }
  try{
    const res = await saveCustomerApi(body);
    showToast(isEdit? 'شخص به‌روزرسانی شد' : 'شخص جدید اضافه شد');
    const fromSale = state.customerModalFromSale;
    const forField = state.customerModalForField;
    const newId = isEdit ? state.customerModal : (res && res.id);
    state.customerModal = null;
    state.customerModalFromSale = false;
    state.customerModalForField = null;
    await loadCustomers();
    if(forField && !isEdit && newId){
      const newC = CUSTOMERS.find(x=>x.id===newId);
      if(newC) setFieldVal(forField.scope, forField.ref, forField.fid, newC.name, false);
    }
    if(fromSale && newId){
      render();
      setTimeout(()=>{ selectCustomerForCombo('sale', newId); }, 0);
    } else {
      render();
    }
  }catch(e){ alert(e.message || 'خطا در ذخیره مشتری'); }
}
async function deleteCustomer(id){
  const c = CUSTOMERS.find(x=>x.id===id);
  if(!c) return;
  if(!confirm('«'+c.name+'» حذف شود؟')) return;
  try{ await deleteCustomerApi(id); await loadCustomers(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}
function emptySaleLine(){ return { productId:'', productName:'', serial:'', price:0, qty:1, discount:0, tax:0 }; }
const saleLineEmpty = l => !l || (!l.productId && !(+l.price) && !String(l.serial||'').trim());
/* همیشه دقیقاً یک ردیف خالی ته فاکتور هست: با پر شدن آخرین ردیف، ردیف خالی تازه خودکار اضافه می‌شود */
function padSaleLines(items){ const a = items.slice(); if(!a.length || !saleLineEmpty(a[a.length-1])) a.push(emptySaleLine()); return a; }
function saleMaybeAddRow(idx){ const rows = saleRowEls(); if(rows.length && +rows[rows.length-1].getAttribute('data-idx')===idx && !saleLineEmpty(readSaleLine(idx))){ syncSaleItemsFromDom(); render(); } }
function openSaleModal(customerId, editId, viewOnly){
  state.saleModalOpen = true;
  if(FIN_VAT===null) loadFinVat();
  if(!INV.loaded) loadStockLevels().then(()=>{ if(state.saleModalOpen) render(); });
  state.saleModalCustomerId = customerId || null;
  state.saleModalEditId = editId || null;
  state.saleModalViewOnly = !!(viewOnly && editId);
  state.saleModalOwnerOverride = null;
  state.saleModalCustomerOverride = null;
  state.saleModalProductReasonOverride = null;
  state.saleModalWhyUsOverride = null;
  state.saleModalNoteOverride = null;
  if(editId){
    const sale = SALES.find(s=>s.id===editId);
    const items = saleItemsFor(editId);
    state.saleModalCustomerId = sale ? sale.customerId : null;
    const cfg0 = saleCfgOf(sale);
    /* فرم همیشه مبلغ ردیف را نگه می‌دارد؛ فاکتورهای قدیمیِ درصدی به مبلغ تبدیل می‌شوند (نتیجه همان است) */
    state.saleLineItems = padSaleLines(items.map(i=>{ const c = saleLineCalc(i, cfg0);
      return {productId:i.productId?String(i.productId):'', productName:i.productName||'', serial:i.serial||'', price:i.price, qty:i.qty, discount:cfg0.discOn? c.disc : 0, tax:cfg0.taxOn? c.tax : 0}; }));
    state.saleCfg = { discOn:cfg0.discOn, discPct:false, taxOn:cfg0.taxOn, taxPct:false };
  } else {
    state.saleCfg = { discOn:false, discPct:false, taxOn:false, taxPct:false };
    state.saleLineItems = padSaleLines([]);
  }
  render();
  if(!editId && !customerId) setTimeout(()=>{ const el = document.getElementById('cc-sale-search'); if(el) el.focus(); }, 30);
}
function closeSaleModal(){
  state.saleModalOpen = false; state.saleModalCustomerId = null; state.saleModalEditId = null; state.saleLineItems = null; state.saleCfg = null;
  state.saleModalViewOnly = false;
  state.saleModalOwnerOverride = null; state.saleModalCustomerOverride = null; state.saleModalProductReasonOverride = null; state.saleModalWhyUsOverride = null; state.saleModalNoteOverride = null;
  render();
}
function editSale(id){ toggleRowMenu('salesMenuOpenId', id); openSaleModal(null, id); }
function openSaleDetailModal(id){ state.salesMenuOpenId = null; openSaleModal(null, id); }
/* ===== قالب چاپ فاکتور (قابل ویرایش) =====
   قالب HTML با جای‌نگهدارها؛ در table_settings با کلید tpl:saleInvoice ذخیره می‌شود. */
const INVOICE_TPL_KEY = 'tpl:saleInvoice';
const INVOICE_PLACEHOLDERS = [['شماره','شمارهٔ فاکتور'],['تاریخ','تاریخ'],['مشتری','نام مشتری'],['تلفن','تلفن مشتری'],['آدرس','نشانی مشتری'],['کارشناس','کارشناس'],
  ['جدول اقلام','جدول محصولات'],['جمع‌ها','جدول مجموع/تخفیف/مالیات/مبلغ نهایی'],['مبلغ نهایی','مبلغ نهایی'],['مبلغ به حروف','مبلغ به حروف'],['توضیحات','توضیحات فاکتور'],
  ['دلیل انتخاب محصول','دلیل انتخاب محصول'],['دلیل انتخاب ما','دلیل انتخاب ما'],['لوگو','لوگو']];
const INVOICE_TPL_DEFAULT = `<table style="width:100%;border-collapse:collapse"><tr>
<td style="vertical-align:middle">{{لوگو}}</td>
<td style="text-align:left;vertical-align:middle"><h2 style="margin:0 0 6px">فاکتور فروش</h2><div>شماره: <b>{{شماره}}</b></div><div>تاریخ: {{تاریخ}}</div></td>
</tr></table>
<p><b>فروشنده:</b> دنتیک — نشانی و تلفن فروشگاه را اینجا بنویسید</p>
<p><b>خریدار:</b> {{مشتری}} — تلفن: {{تلفن}} — نشانی: {{آدرس}}</p>
<p><b>کارشناس فروش:</b> {{کارشناس}}</p>
{{جدول اقلام}}
{{جمع‌ها}}
<p><b>مبلغ به حروف:</b> {{مبلغ به حروف}} تومان</p>
<p><b>توضیحات:</b> {{توضیحات}}</p>
<table style="width:100%;margin-top:40px;border-collapse:collapse"><tr>
<td style="text-align:center">امضای فروشنده</td><td style="text-align:center">امضای خریدار</td>
</tr></table>`;
function canEditInvoiceTpl(){ return hasPerm('sales__invoicetpl') || (state.authUser && state.authUser.roleId==='admin'); }
function invoiceTemplate(){ const c = TABLE_SETTINGS[INVOICE_TPL_KEY]; return c && c.html ? c.html : INVOICE_TPL_DEFAULT; }
function saleInvoiceHtml(id){
  const s = SALES.find(x=>x.id===id); if(!s) return '';
  const items = saleItemsFor(id), cfg = saleCfgOf(s), sum = saleSums(items, cfg);
  const c = CUSTOMERS.find(x=>x.id===s.customerId) || {};
  const esc = v => String(v===null||v===undefined?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const th = 'style="padding:6px 8px;border:1px solid #999;background:#f3f3f3"', td = 'style="padding:6px 8px;border:1px solid #999"';
  const table = `<table style="width:100%;border-collapse:collapse;margin:10px 0"><thead><tr><th ${th}>#</th><th ${th}>محصول</th><th ${th}>شرح</th><th ${th}>تعداد</th><th ${th}>مبلغ واحد (تومان)</th>${cfg.discOn?`<th ${th}>تخفیف</th>`:''}${cfg.taxOn?`<th ${th}>مالیات</th>`:''}<th ${th}>مبلغ کل (تومان)</th></tr></thead>
    <tbody>${items.map((i,n)=>{ const k = saleLineCalc(i, cfg); return `<tr><td ${td}>${faDigits(n+1)}</td><td ${td}>${esc(i.productName)}</td><td ${td}>${esc(i.serial)||'—'}</td><td ${td}>${fmtNum(i.qty)}</td><td ${td}>${fmtNum(i.price)}</td>${cfg.discOn?`<td ${td}>${fmtNum(k.disc)}</td>`:''}${cfg.taxOn?`<td ${td}>${fmtNum(k.tax)}</td>`:''}<td ${td}>${fmtNum(k.total)}</td></tr>`; }).join('')}</tbody></table>`;
  const tv = 'style="padding:6px 8px;border:1px solid #999;text-align:left"';
  const totals = `<table style="width:42%;margin-right:auto;border-collapse:collapse">
    <tr><td ${td}>مجموع</td><td ${tv}>${fmtNum(sum.gross)}</td></tr>
    ${cfg.discOn? `<tr><td ${td}>تخفیف</td><td ${tv}>${fmtNum(sum.disc)}</td></tr>` : ''}
    ${cfg.taxOn? `<tr><td ${td}>مالیات</td><td ${tv}>${fmtNum(sum.tax)}</td></tr>` : ''}
    <tr><td ${td}><b>مبلغ نهایی (تومان)</b></td><td ${tv}><b>${fmtNum(sum.payable)}</b></td></tr></table>`;
  const vals = { 'شماره':faDigits(saleNo(s)), 'تاریخ':fmtDateShort(s.day,s.month,s.year), 'مشتری':esc(s.customerName||c.name||'—'), 'تلفن':c.phone? faDigits(c.phone) : '—',
    'آدرس':esc(c.address||'—'), 'کارشناس':esc(s.ownerName||'—'), 'جدول اقلام':table, 'جمع‌ها':totals, 'مبلغ نهایی':fmtNum(sum.payable),
    'مبلغ به حروف':faNumWords(sum.payable), 'توضیحات':esc(s.note||'—'), 'دلیل انتخاب محصول':esc(s.productReason||'—'), 'دلیل انتخاب ما':esc(s.whyUsReason||'—'),
    'لوگو':'<img src="dentik.png" alt="" style="height:44px"/>' };
  return invoiceTemplate().replace(/\{\{\s*([^}]+?)\s*\}\}/g, (m, k)=> vals[k]!==undefined ? vals[k] : m);
}
function printSale(id){ const html = saleInvoiceHtml(id); if(html) printHtmlInPage(html); }
/* از داخل فرم: اگر تغییری ذخیره نشده، اول ذخیره و بعد چاپ/PDF */
async function saleFormPrint(mode){
  if(SF_DIRTY['closeSaleModal']){ const ok = await saveSaleModal(); if(ok!==true) return; SF_DIRTY['closeSaleModal'] = false; }
  const id = state.saleModalEditId; if(!id) return;
  if(mode==='pdf') downloadSalePdf(id); else printSale(id);
}
function openInvoiceTpl(){ state.invoiceTplOpen = true; render(); }
function closeInvoiceTpl(){ state.invoiceTplOpen = false; render(); }
function invoiceTplInsert(k){
  const ed = document.getElementById('inv-tpl-ed'); if(!ed) return;
  ed.focus(); document.execCommand('insertText', false, `{{${k}}}`);
}
function invoiceTplFormHtml(){
  if(!state.invoiceTplOpen) return '';
  return stdFormHtml({ entity:'قالب چاپ فاکتور', isEdit:true, name:'', width:760, z:1250, noPrint:true, saveLabel:'ذخیره', onSave:'saveInvoiceTpl()', onClose:'closeInvoiceTpl',
    tools:`<button type="button" class="sf-ico" title="برگرداندن قالب پیش‌فرض" onclick="resetInvoiceTpl()">${ICO.refresh||'↺'}</button>`, body:`
    <div class="tf-note">متن، جدول‌ها و چیدمان را آزادانه ویرایش کنید؛ هر جای‌نگهدار مثل <b>{{شماره}}</b> هنگام چاپ با اطلاعات همان فاکتور پر می‌شود.</div>
    <div class="field"><label>درج اطلاعات فاکتور</label><div class="inv-tpl-chips">${INVOICE_PLACEHOLDERS.map(([k,l])=>`<button type="button" class="chip-filter" title="${l}" onmousedown="event.preventDefault()" onclick="invoiceTplInsert('${k}')">${k}</button>`).join('')}</div></div>
    <div class="field"><label>قالب</label>${richTextToolbarHtml()}<div id="inv-tpl-ed" class="proto-ed inv-tpl-ed" contenteditable="true" dir="rtl">${invoiceTemplate()}</div></div>` });
}
async function saveInvoiceTpl(){
  const ed = document.getElementById('inv-tpl-ed'); if(!ed) return;
  const html = ed.innerHTML;
  try{ await api('invoice_template_save', {method:'POST', body:{ html }}); TABLE_SETTINGS[INVOICE_TPL_KEY] = { html }; showToast('قالب فاکتور ذخیره شد'); closeInvoiceTpl(); return true; }
  catch(e){ alert(e.message||'خطا در ذخیرهٔ قالب'); }
}
function resetInvoiceTpl(){
  if(!confirm('قالب به حالت پیش‌فرض برگردد؟ (تا «ذخیره» نزنید ذخیره نمی‌شود)')) return;
  const ed = document.getElementById('inv-tpl-ed'); if(ed) ed.innerHTML = INVOICE_TPL_DEFAULT;
}
function downloadSalePdf(id){
  const s = SALES.find(x=>x.id===id); if(!s) return;
  const html = saleInvoiceHtml(id); if(!html) return;
  renderPdfFromHtml(html, `dentik-فاکتور-${s.customerName||id}.pdf`, 'portrait');
}
/* عدد اعشاری (برای درصد) با ارقام فارسی/انگلیسی و ممیز «٫» یا «.» */
function parseDec(str){
  const t = String(str||'').replace(/[۰-۹]/g, d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٫,،\/]/g,'.').replace(/[^\d.]/g,'');
  const n = parseFloat(t); return isFinite(n) ? n : 0;
}
function fmtDec(n){ n = +n||0; return n ? faDigits(String(Math.round(n*100)/100)).replace('.', '٫') : ''; }
function saleRowEls(){ return Array.from(document.querySelectorAll('#sale-items-wrap > tr[data-idx]')); }
function readSaleLine(idx){
  const g = id => document.getElementById(`sale-item-${idx}-${id}`);
  const cfg = state.saleCfg || {};
  return {
    productId: g('productid') ? g('productid').value : '',
    productName: g('search') ? g('search').value : '',
    serial: g('serial') ? g('serial').value : '',
    price: parseFa((g('price')||{}).value||'0'),
    qty: parseFa((g('qty')||{}).value||'1')||1,
    discount: g('disc') ? parseFa(g('disc').value) : 0,
    tax: g('tax') ? parseFa(g('tax').value) : 0,
  };
}
function syncSaleItemsFromDom(){
  const prev = state.saleLineItems || [];
  const items = saleRowEls().map(row=>{
    const idx = +row.getAttribute('data-idx'), it = readSaleLine(idx), old = prev[idx] || {};
    /* ستون خاموش در DOM نیست؛ مقدار قبلی‌اش نگه داشته می‌شود */
    if(!document.getElementById(`sale-item-${idx}-disc`)) it.discount = old.discount||0;
    if(!document.getElementById(`sale-item-${idx}-tax`)) it.tax = old.tax||0;
    return it;
  });
  state.saleLineItems = padSaleLines(items);
  const ownerEl = document.getElementById('sale-owner');
  if(ownerEl) state.saleModalOwnerOverride = ownerEl.value;
  const custEl = document.getElementById('cc-sale-id');
  if(custEl) state.saleModalCustomerOverride = custEl.value;
  const prEl = document.getElementById('sale-product-reason');
  if(prEl) state.saleModalProductReasonOverride = prEl.value;
  const wuEl = document.getElementById('sale-why-us');
  if(wuEl) state.saleModalWhyUsOverride = wuEl.value;
  const noteEl = document.getElementById('sale-note');
  if(noteEl) state.saleModalNoteOverride = noteEl.value;
  SALE_SYNCED = true;
}
function addSaleLine(){ syncSaleItemsFromDom(); state.saleLineItems.push(emptySaleLine()); render(); }
function removeSaleLine(idx){
  syncSaleItemsFromDom();
  state.saleLineItems.splice(idx,1);
  state.saleLineItems = padSaleLines(state.saleLineItems);
  render();
}
/* کلیدهای تخفیف/مالیات (روشن/خاموش) */
function toggleSaleAdj(kind){
  syncSaleItemsFromDom();
  const cfg = state.saleCfg; cfg[kind+'On'] = !cfg[kind+'On'];
  /* مالیات اختیاری است؛ با روشن کردنش نرخ پیش‌فرض (تنظیمات مالی) روی ردیف‌های بدون مالیات پیشنهاد می‌شود */
  if(kind==='tax' && cfg.taxOn && FIN_VAT>0 && (state.saleLineItems||[]).every(it=>!(+it.tax))){
    state.saleLineItems = state.saleLineItems.map(it=>{ const c = saleLineCalc({ ...it, tax:0 }, { ...cfg, taxOn:false }); return c.base ? { ...it, tax: Math.round((c.base - c.disc)*FIN_VAT/100) } : it; });
  }
  render();
}
function updateSaleTotal(){
  const cfg = state.saleCfg || {};
  const lines = saleRowEls().map(row=>{
    const idx = +row.getAttribute('data-idx'), it = readSaleLine(idx);
    const out = document.getElementById(`sale-item-${idx}-total`);
    const c = saleLineCalc(it, cfg);
    if(out) out.textContent = c.base ? fmtNum(c.total) : '';
    ['disc','tax'].forEach(kind=>{
      const pe = document.getElementById(`sale-item-${idx}-${kind}-pct`);
      if(pe && document.activeElement!==pe){ const v = saleRowPctValue(kind, it, cfg); pe.value = v ? v+'٪' : ''; }
    });
    return it;
  });
  const sum = saleSums(lines, cfg);
  const set = (id, v) => { const el = document.getElementById(id); if(el) el.textContent = fmtNum(v); };
  set('sale-sum-gross', sum.gross); set('sale-sum-payable', sum.payable);
  const w = document.getElementById('sale-sum-words'); if(w) w.textContent = sum.payable ? `${faNumWords(sum.payable)} تومان` : '';
  ['disc','tax'].forEach(kind=>{
    if(!cfg[kind+'On']) return;
    const v = saleGlobalAdjValues(kind, lines, cfg);
    const p = document.getElementById(`sale-all-${kind}-pct`), m = document.getElementById(`sale-all-${kind}-amt`);
    if(p && document.activeElement!==p) p.value = v.pct ? v.pct+'٪' : '';
    if(m && document.activeElement!==m) m.value = v.amt;
  });
}
/* تخفیف/مالیات کلی: فیلد دوتکه — راست درصد، چپ مبلغ؛ هر کدام وارد شود دیگری خودش حساب می‌شود.
   ردیف‌ها همیشه مبلغ نگه می‌دارند: درصد × مبلغ هر ردیف، یا مبلغ کل به نسبت مبلغ ردیف‌ها پخش می‌شود.
   پایهٔ مالیات = مبلغ پس از تخفیف. */
/* درصد هر ردیف از روی مبلغش (پایهٔ مالیات = مبلغ پس از تخفیف) */
function saleRowPctValue(kind, it, cfg){
  const c = saleLineCalc(it, cfg), base = kind==='disc' ? c.base : c.base - c.disc, amt = kind==='disc' ? c.disc : c.tax;
  return amt && base ? fmtDec(Math.round(amt/base*10000)/100) : '';
}
function saleRowPct(idx, kind, el){
  saleFmtPctInput(el);
  const cfg = state.saleCfg || {}, it = readSaleLine(idx), c = saleLineCalc(it, cfg);
  const base = kind==='disc' ? c.base : c.base - c.disc, p = Math.min(parseDec(el.value), kind==='disc'? 100 : 1000);
  const ae = document.getElementById(`sale-item-${idx}-${kind}`); if(ae){ const v = Math.round(base*p/100); ae.value = v ? fmtNum(v) : ''; }
  updateSaleTotal();
}
/* عدد به حروف فارسی (برای «مبلغ به حروف») */
function faNumWords(n){
  n = Math.floor(Math.abs(+n||0));
  if(!n) return 'صفر';
  const ones = ['','یک','دو','سه','چهار','پنج','شش','هفت','هشت','نه'], teens = ['ده','یازده','دوازده','سیزده','چهارده','پانزده','شانزده','هفده','هجده','نوزده'];
  const tens = ['','','بیست','سی','چهل','پنجاه','شصت','هفتاد','هشتاد','نود'], hundreds = ['','صد','دویست','سیصد','چهارصد','پانصد','ششصد','هفتصد','هشتصد','نهصد'];
  const scales = ['','هزار','میلیون','میلیارد','تریلیون','کوادریلیون'];
  const three = x => { const out = [], h = Math.floor(x/100), r = x%100; if(h) out.push(hundreds[h]);
    if(r>=20){ out.push(tens[Math.floor(r/10)] + (r%10? ' و '+ones[r%10] : '')); } else if(r>=10) out.push(teens[r-10]); else if(r) out.push(ones[r]);
    return out.join(' و '); };
  const parts = []; let i = 0;
  while(n>0){ const g = n%1000; if(g) parts.unshift(g===1 && i===1 ? 'هزار' : (three(g) + (scales[i]? ' '+scales[i] : ''))); n = Math.floor(n/1000); i++; }
  return parts.join(' و ');
}
function saleAdjBase(kind, lines, cfg){ return lines.map(it=>{ const c = saleLineCalc(it, cfg); return kind==='disc' ? c.base : c.base - c.disc; }); }
function saleGlobalAdjValues(kind, lines, cfg){
  const s = saleSums(lines, cfg), amt = s[kind];
  const base = saleAdjBase(kind, lines, cfg).reduce((a,b)=>a+b, 0);
  return { amt: amt ? fmtNum(amt) : '', pct: amt && base ? fmtDec(Math.round(amt/base*10000)/100) : '' };
}
function saleSetRowAdj(kind, amounts){
  saleRowEls().forEach((r,n)=>{ const inp = document.getElementById(`sale-item-${+r.getAttribute('data-idx')}-${kind}`); if(inp) inp.value = amounts[n] ? fmtNum(amounts[n]) : ''; });
}
/* فیلد درصد: هر عددی تایپ شود با «٪» نمایش داده می‌شود (مثلاً ۵٪)؛ مکان‌نما قبل از ٪ می‌ماند */
function saleFmtPctInput(el){
  const raw = faDigits(toLatinDigits(el.value).replace(/[^0-9.٫]/g,'').replace('.', '٫'));
  el.value = raw ? raw + '٪' : '';
  if(document.activeElement===el){ const p = raw.length; try{ el.setSelectionRange(p, p); }catch(e){} }
}
function applySaleGlobalPct(kind, el){
  saleFmtPctInput(el);
  const cfg = state.saleCfg || {}, p = Math.min(parseDec(el.value), kind==='disc'? 100 : 1000);
  const lines = saleRowEls().map(r=>readSaleLine(+r.getAttribute('data-idx')));
  saleSetRowAdj(kind, saleAdjBase(kind, lines, cfg).map(b=>b>0 ? Math.round(b*p/100) : 0));
  updateSaleTotal();
}
function applySaleGlobalAmt(kind, el){
  const v = parseFa(el.value); el.value = v ? fmtNum(v) : '';
  const cfg = state.saleCfg || {};
  const lines = saleRowEls().map(r=>readSaleLine(+r.getAttribute('data-idx')));
  const bases = saleAdjBase(kind, lines, cfg), total = bases.reduce((a,b)=>a+b, 0);
  let shares = bases.map(()=>0);
  if(total>0 && v>0){
    shares = bases.map(b=>Math.floor(v * b / total));
    let rest = v - shares.reduce((a,b)=>a+b, 0);
    const order = bases.map((b,i)=>i).filter(i=>bases[i]>0).sort((a,b)=>bases[b]-bases[a]);
    for(let j=0; rest>0 && order.length; j=(j+1)%order.length){ shares[order[j]]++; rest--; }
  }
  saleSetRowAdj(kind, shares);
  updateSaleTotal();
}
function productComboListHtml(idx, query){
  const q = (query||'').toLowerCase();
  const filtered = PRODUCTS.filter(p=> !q || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q));
  return filtered.map(p=>{ const q = p.isStock!==false ? invAvailable(p.id) : null;
    return `<button type="button" onclick="selectProductForLine(${idx}, ${p.id})" style="display:flex;justify-content:space-between;gap:8px;width:100%;text-align:right;padding:8px 12px;background:none;border:none;cursor:pointer;font-family:inherit;font-size:12px"><span>${p.name}</span>${q===null ? '' : `<span class="${q>0?'fin-dim':'fin-a-payment'}" style="font-size:11px">موجودی ${invQtyFmt(q)}</span>`}</button>`; }).join('') || `<div style="padding:8px 12px;color:var(--ink-faint);font-size:12px">یافت نشد</div>`;
}
function showProductCombo(idx){
  document.querySelectorAll('[id^="sale-item-"][id$="-combo"]').forEach(el=>{ if(el.id!==`sale-item-${idx}-combo`) el.style.display='none'; });
  const panel = document.getElementById(`sale-item-${idx}-combo`);
  if(panel){ panel.style.display='block'; const list=document.getElementById(`sale-item-${idx}-combo-list`); if(list) list.innerHTML = productComboListHtml(idx, ''); }
}
function filterProductCombo(idx, query){
  const panel = document.getElementById(`sale-item-${idx}-combo`);
  if(panel) panel.style.display='block';
  const list = document.getElementById(`sale-item-${idx}-combo-list`);
  if(list) list.innerHTML = productComboListHtml(idx, query);
}
function selectProductForLine(idx, productId){
  syncSaleItemsFromDom();
  const p = PRODUCTS.find(x=>String(x.id)===String(productId));
  const old = state.saleLineItems[idx] || emptySaleLine();
  state.saleLineItems[idx] = { ...old, productId:String(productId), productName: p? p.name : '', price: p? p.price : 0, qty: old.qty||1 };
  state.saleLineItems = padSaleLines(state.saleLineItems);
  render();
  setTimeout(()=>{ const n = document.getElementById(`sale-item-${idx}-serial`); if(n) n.focus(); }, 0);
}
function onSaleProductChange(idx, productId){ selectProductForLine(idx, productId); }
/* ردیف محصول: # · محصول · شرح · تعداد · مبلغ واحد · [تخفیف] · [مالیات] · مبلغ کل · حذف */
function productComboRowHtml(idx, it){
  const cfg = state.saleCfg || {};
  const selectedProduct = PRODUCTS.find(p=>String(p.id)===String(it.productId));
  const displayVal = selectedProduct ? selectedProduct.name : (it.productName || '');
  const c = saleLineCalc(it, cfg);
  /* تخفیف/مالیات ردیف: راست درصد (یک‌سوم)، چپ مبلغ (دوسوم)؛ هر کدام وارد شود دیگری حساب می‌شود */
  const adjInput = (kind, v) => { const pv = saleRowPctValue(kind, it, cfg); return `<td><div class="inv-split">
      <input id="sale-item-${idx}-${kind}-pct" class="inv-in inv-adj-in num" data-no-value-restore type="text" inputmode="decimal" placeholder="٪" value="${pv? pv+'٪' : ''}" oninput="saleRowPct(${idx},'${kind}',this)"/>
      <input id="sale-item-${idx}-${kind}" class="inv-in inv-adj-in num" data-no-value-restore type="text" inputmode="numeric" placeholder="۰" value="${v? fmtNum(v) : ''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';updateSaleTotal()"/>
    </div></td>`; };

  return `<tr data-idx="${idx}" onclick="event.stopPropagation()">
      <td class="inv-num">${faDigits(idx+1)}</td>
      <td style="position:relative">
        <input type="hidden" id="sale-item-${idx}-productid" value="${it.productId||''}"/>
        <input type="text" id="sale-item-${idx}-search" class="inv-in" data-no-value-restore placeholder="انتخاب محصول" title="${String(displayVal).replace(/"/g,'&quot;')}" value="${String(displayVal).replace(/"/g,'&quot;')}"
          onfocus="showProductCombo(${idx})" oninput="filterProductCombo(${idx}, this.value)" autocomplete="off"/>
        <div id="sale-item-${idx}-combo" class="inv-combo" style="display:none">
          <button type="button" onclick="openProductModal(${idx})" class="inv-combo-add">+ افزودن محصول</button>
          <div id="sale-item-${idx}-combo-list">${productComboListHtml(idx, '')}</div>
        </div>
      </td>
      <td><input id="sale-item-${idx}-serial" class="inv-in" data-no-value-restore type="text" placeholder="—" value="${it.serial?String(it.serial).replace(/"/g,'&quot;'):''}" onchange="saleMaybeAddRow(${idx})"/></td>
      <td><input id="sale-item-${idx}-qty" class="inv-in num" data-no-value-restore type="text" inputmode="numeric" placeholder="۱" value="${fmtNum(it.qty||1)}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';updateSaleTotal()"/></td>
      <td class="inv-price-cell"><input id="sale-item-${idx}-price" class="inv-in num" data-no-value-restore type="text" inputmode="numeric" placeholder="۰" value="${it.price?fmtNum(it.price):''}" oninput="this.value=parseFa(this.value)?fmtNum(parseFa(this.value)):'';updateSaleTotal()" onchange="saleMaybeAddRow(${idx})"/></td>
      ${cfg.discOn ? adjInput('disc', it.discount, cfg.discPct) : ''}
      ${cfg.taxOn ? adjInput('tax', it.tax, cfg.taxPct) : ''}
      <td><div class="inv-out num" id="sale-item-${idx}-total">${c.base? fmtNum(c.total) : ''}</div></td>
      <td class="inv-act"><button type="button" class="icon-only-btn inv-del" title="حذف ردیف" onclick="removeSaleLine(${idx})">${ICO.trash}</button></td>
    </tr>`;
}
function saleSwitchHtml(kind, on){
  return `<button type="button" class="inv-switch ${on?'on':''}" role="switch" aria-checked="${on}" title="${on?'خاموش کردن':'روشن کردن'}" onclick="toggleSaleAdj('${kind}')"><span></span></button>`;
}
/* جدول فاکتور: سربرگ (تاریخ/مشتری/کارشناس)، ردیف‌ها و جمع‌ها در یک جدول‌اند تا همه دقیقاً هم‌ستون باشند:
   تاریخ = # + محصول · مشتری = شرح + تعداد · کارشناس = مبلغ واحد … مبلغ کل؛ جمع‌ها زیر «مبلغ کل» و برچسب‌هایشان در یک ستون. */
function saleInvoiceTableHtml(items, head){
  const cfg = state.saleCfg || {};
  const sum = saleSums(items, cfg);
  const nAdj = (cfg.discOn?1:0) + (cfg.taxOn?1:0);
  const nBefore = 4 + nAdj; /* ستون‌های قبل از ستون برچسب (۲ ستونِ برچسب، سپس مبلغ کل) */
  const lbl = (text, kind) => `<td colspan="2" class="inv-foot-lbl"><div class="inv-lbl"><span class="inv-lbl-t"><span>${text}</span>${kind? saleSwitchHtml(kind, cfg[kind+'On']) : ''}</span></div></td>`;
  const adjRow = kind => {
    const on = cfg[kind+'On'], v = on ? saleGlobalAdjValues(kind, items, cfg) : {pct:'', amt:''};
    return `<tr class="${on?'':'off'}">${lbl(kind==='disc'?'تخفیف':'مالیات', kind)}<td><div class="inv-split">
      <input id="sale-all-${kind}-pct" class="inv-in inv-all num" data-no-value-restore type="text" inputmode="decimal" ${on?'':'disabled'} placeholder="درصد ٪" title="درصد — روی همهٔ ردیف‌ها" value="${v.pct? v.pct+'٪' : ''}" oninput="applySaleGlobalPct('${kind}', this)"/>
      <input id="sale-all-${kind}-amt" class="inv-in inv-all num" data-no-value-restore type="text" inputmode="numeric" ${on?'':'disabled'} placeholder="مبلغ" title="مبلغ کل — به نسبت مبلغ ردیف‌ها پخش می‌شود" value="${v.amt}" oninput="applySaleGlobalAmt('${kind}', this)"/>
    </div></td><td></td></tr>`;
  };
  return `<div class="inv-wrap">
    ${head? `<div class="inv-frame inv-headgrid">
      <div class="field">${head.date}</div><div class="field">${head.customer}</div><div class="field">${head.owner}</div>
    </div>` : ''}
    <table class="inv-table">
    <colgroup><col style="width:34px"><col class="inv-c-prod"><col class="inv-c-desc" style="width:${nAdj? 100 : 150}px"><col style="width:56px"><col style="width:100px">${cfg.discOn?'<col style="width:132px">':''}${cfg.taxOn?'<col style="width:132px">':''}<col style="width:150px"><col style="width:84px"></colgroup>
    <tbody class="inv-thead"><tr><th>#</th><th>محصول</th><th>شرح</th><th>تعداد</th><th>مبلغ واحد <span class="inv-cur">(تومان)</span></th>${cfg.discOn? '<th>تخفیف <span class="inv-cur">(٪ · تومان)</span></th>' : ''}${cfg.taxOn? '<th>مالیات <span class="inv-cur">(٪ · تومان)</span></th>' : ''}<th>مبلغ کل <span class="inv-cur">(تومان)</span></th><th></th></tr></tbody>
    <tbody id="sale-items-wrap">${items.map((it,idx)=>productComboRowHtml(idx, it)).join('')}</tbody>
    <tbody class="inv-addrow"><tr><td></td><td colspan="${nBefore+2}"><button type="button" class="inv-add" onclick="addSaleLine()">+ افزودن ردیف</button></td></tr></tbody>
    <tfoot>
      <tr><td rowspan="4"></td><td colspan="${nBefore-2}" rowspan="4" class="inv-note-cell"><textarea id="sale-note" class="inv-note" placeholder="توضیحات…">${String(head && head.note || '').replace(/</g,'&lt;')}</textarea></td>${lbl('مجموع')}<td><div class="inv-out inv-sum num" id="sale-sum-gross">${fmtNum(sum.gross)}</div></td><td></td></tr>
      ${adjRow('disc')}
      ${adjRow('tax')}
      <tr class="inv-pay">${lbl('مبلغ نهایی')}<td><div class="inv-out inv-sum num" id="sale-sum-payable">${fmtNum(sum.payable)}</div></td><td></td></tr>
      <tr class="inv-words-row"><td></td><td colspan="${nBefore-2}"></td><td colspan="3"><div class="inv-words" id="sale-sum-words">${sum.payable? `${faNumWords(sum.payable)} تومان` : ''}</div></td><td></td></tr>
    </tfoot>
  </table>
  ${head && head.reasons ? `<div class="inv-frame inv-reasons">${head.reasons}</div>` : ''}
  </div>`;
}
/* ===== انتخابگر استاندارد مشتری؛ جست‌وجوپذیر، فقط نام — هر جا فیلد مشتری لازم باشد از همین استفاده شود ===== */
/* بعد از انتخاب از فهرست اشخاص: CC_ON_PICK[prefix](id) */
const CC_ON_PICK = {};
function customerComboListHtml(prefix, query){
  const q = (query||'').toLowerCase();
  const filtered = CUSTOMERS.filter(c=> !q || (c.name||'').toLowerCase().includes(q));
  return filtered.map(c=>`<button type="button" onclick="selectCustomerForCombo('${prefix}',${c.id})" style="display:block;width:100%;text-align:right;padding:8px 12px;background:none;border:none;cursor:pointer;font-family:inherit;font-size:12px">${c.name}</button>`).join('') || `<div style="padding:8px 12px;color:var(--ink-faint);font-size:12px">یافت نشد</div>`;
}
function showCustomerCombo(prefix){
  document.querySelectorAll('[id^="cc-"][id$="-combo"]').forEach(el=>{ if(el.id!==`cc-${prefix}-combo`) el.style.display='none'; });
  const panel = document.getElementById(`cc-${prefix}-combo`);
  if(panel){ panel.style.display='block'; const list=document.getElementById(`cc-${prefix}-combo-list`); if(list) list.innerHTML = customerComboListHtml(prefix, ''); }
}
function filterCustomerCombo(prefix, query){
  const panel = document.getElementById(`cc-${prefix}-combo`);
  if(panel) panel.style.display='block';
  const list = document.getElementById(`cc-${prefix}-combo-list`);
  if(list) list.innerHTML = customerComboListHtml(prefix, query);
}
function selectCustomerForCombo(prefix, customerId){
  const c = CUSTOMERS.find(x=>String(x.id)===String(customerId));
  const idEl = document.getElementById(`cc-${prefix}-id`);
  const searchEl = document.getElementById(`cc-${prefix}-search`);
  const panel = document.getElementById(`cc-${prefix}-combo`);
  if(idEl) idEl.value = customerId;
  if(searchEl){ searchEl.value = c ? c.name : ''; searchEl.style.paddingLeft = c ? '40px' : '14px'; }
  const prof = document.getElementById(`cc-${prefix}-profile`); if(prof) prof.style.display = c ? 'flex' : 'none';
  if(panel) panel.style.display = 'none';
  if(CC_ON_PICK[prefix]) CC_ON_PICK[prefix](customerId);
}
function customerComboHtml(prefix, selectedCustomerId){
  const c = selectedCustomerId ? CUSTOMERS.find(x=>String(x.id)===String(selectedCustomerId)) : null;
  const fieldStyle = "font-family:inherit;font-size:13.5px;padding:12px 14px;border:none;border-radius:12px;background:#F5F5F3;box-sizing:border-box";
  return `<div style="position:relative" onclick="event.stopPropagation()">
    <input type="hidden" id="cc-${prefix}-id" value="${selectedCustomerId||''}"/>
    <input type="text" id="cc-${prefix}-search" data-no-value-restore placeholder="جست‌وجو یا انتخاب مشتری…" value="${c? String(c.name).replace(/"/g,'&quot;') : ''}"
      oninput="filterCustomerCombo('${prefix}', this.value)"
      autocomplete="off" style="width:100%;${fieldStyle};padding-left:${c?'40px':'14px'}"/>
    <button type="button" class="cc-profile" id="cc-${prefix}-profile" title="پروفایل مشتری" style="display:${c?'flex':'none'}" onclick="event.stopPropagation();openCustomerProfile(+document.getElementById('cc-${prefix}-id').value)">${ICO.people}</button>
    <div id="cc-${prefix}-combo" style="display:none;position:absolute;top:100%;right:0;left:0;margin-top:2px;background:#fff;border:1px solid rgba(0,0,0,.16);border-radius:6px;box-shadow:0 4px 14px rgba(0,0,0,.14);z-index:50;max-height:220px;overflow-y:auto">
      <button type="button" onclick="openCustomerModal(${prefix==='sale'?'true':'false'})" style="display:block;width:100%;text-align:right;padding:8px 12px;background:#FBFBFA;border:none;border-bottom:1px solid var(--border);cursor:pointer;font-family:inherit;font-size:12px;font-weight:700">+ افزودن مشتری</button>
      <div id="cc-${prefix}-combo-list">${customerComboListHtml(prefix, '')}</div>
    </div>
  </div>`;
}
function saleModalHtml(){
  if(!state.saleModalOpen) return '';
  const editSaleObj = state.saleModalEditId ? SALES.find(s=>s.id===state.saleModalEditId) : null;
  const preselected = state.saleModalCustomerId ? CUSTOMERS.find(c=>c.id===state.saleModalCustomerId) : null;
  const today = getCurrentPersianYMD();
  const saleDate = editSaleObj ? {year:editSaleObj.year, month:editSaleObj.month, day:editSaleObj.day} : today;
  if(!state.saleCfg) state.saleCfg = saleCfgOf(editSaleObj);
  const items = state.saleLineItems || padSaleLines([]);
  const cfg = state.saleCfg, sum = saleSums(items, cfg);
  const defaultOwnerId = state.saleModalOwnerOverride!==null && state.saleModalOwnerOverride!==undefined
    ? state.saleModalOwnerOverride
    : (editSaleObj ? (editSaleObj.ownerId||'') : (state.authUser? String(state.authUser.id) : ''));
  if(state.saleModalEditId && !editSaleObj){ state.saleModalOpen = false; return ''; }
  return stdFormHtml({ recordId: editSaleObj? editSaleObj.id : null, entity: editSaleObj? `فروش ${faDigits(saleNo(editSaleObj))}` : 'فروش', isEdit:!!editSaleObj, name:editSaleObj? (editSaleObj.customerName||'') : '', formKey:'sale', width:1060, stayOpen:true,
    onPrint: editSaleObj? `saleFormPrint('print')` : null, onPdf: editSaleObj? `saleFormPrint('pdf')` : null,
    tools: canEditInvoiceTpl()? `<button type="button" class="sf-ico" title="ویرایش قالب چاپ فاکتور" onclick="openInvoiceTpl()">${ICO.edit}</button>` : '', onSave:`saveSaleModal()`, onClose:'closeSaleModal', onDelete:editSaleObj? `deleteSale(${editSaleObj.id})` : null, body:`

      ${saleInvoiceTableHtml(items, {
        date: `<label>تاریخ</label>${calendarPopupHtml('sale', saleDate.year, saleDate.month, saleDate.day)}`,
        customer: `<label>مشتری</label>${preselected ? `<div class="tf-static" style="font-weight:700"><a class="cust-link" title="پروفایل مشتری" onclick="event.stopPropagation();openCustomerProfile(${preselected.id})">${preselected.name}</a>${preselected.phone?' — '+faDigits(preselected.phone):''}</div>` : customerComboHtml('sale', state.saleModalCustomerOverride||'')}`,
        owner: `<label>کارشناس</label><select id="sale-owner"><option value="">—</option>${APP_USERS.map(u=>`<option value="${u.id}" ${defaultOwnerId===u.id?'selected':''}>${u.fullName}</option>`).join('')}</select>`,
        note: state.saleModalNoteOverride!==null && state.saleModalNoteOverride!==undefined ? state.saleModalNoteOverride : (editSaleObj ? editSaleObj.note||'' : ''),
        reasons: `<div class="field"><label>دلیل انتخاب محصول</label><textarea id="sale-product-reason" class="inv-in inv-ta">${state.saleModalProductReasonOverride!==null&&state.saleModalProductReasonOverride!==undefined ? state.saleModalProductReasonOverride : (editSaleObj?editSaleObj.productReason||'':'')}</textarea></div>
          <div class="field"><label>دلیل انتخاب ما</label><textarea id="sale-why-us" class="inv-in inv-ta">${state.saleModalWhyUsOverride!==null&&state.saleModalWhyUsOverride!==undefined ? state.saleModalWhyUsOverride : (editSaleObj?editSaleObj.whyUsReason||'':'')}</textarea></div>`,
      })}
      ${editSaleObj ? finSalePayHtml(editSaleObj) : ''}
      <div data-print="محصولات" style="display:none">${items.filter(it=>it.productId||it.productName).map((it,n)=>{ const p = PRODUCTS.find(x=>String(x.id)===String(it.productId)); const c = saleLineCalc(it, cfg); return `${faDigits(n+1)}. ${(p&&p.name)||it.productName||'—'}${it.serial? ' — '+it.serial : ''} — ${fmtNum(it.qty||1)} × ${fmtNum(it.price||0)}${c.disc? ' — تخفیف '+fmtNum(c.disc) : ''}${c.tax? ' — مالیات '+fmtNum(c.tax) : ''} = ${fmtNum(c.total)}`; }).join('<br>')}<br>مجموع: ${fmtNum(sum.gross)}${cfg.discOn? '<br>تخفیف: '+fmtNum(sum.disc) : ''}${cfg.taxOn? '<br>مالیات: '+fmtNum(sum.tax) : ''}<br><b>مبلغ نهایی: ${fmtNum(sum.payable)}</b>${(state.saleModalNoteOverride||(editSaleObj&&editSaleObj.note))? '<br>توضیحات: '+String(state.saleModalNoteOverride||editSaleObj.note).replace(/</g,'&lt;') : ''}</div>

      </div>` });
}
async function saveSaleModal(){
  const day = document.getElementById('cal-date-day-sale').value;
  if(!day){ alert('تاریخ فروش را انتخاب کنید.'); return; }
  const customerId = state.saleModalCustomerId || document.getElementById('cc-sale-id').value;
  if(!customerId){ alert('مشتری را انتخاب کنید.'); return; }
  const cfg = state.saleCfg || {};
  const items = [];
  for(const row of saleRowEls()){
    const it = readSaleLine(+row.getAttribute('data-idx'));
    const product = PRODUCTS.find(p=>String(p.id)===String(it.productId));
    if(!(it.price>0)){ if(it.productId || it.serial.trim()){ alert(`ردیف ${faDigits(+row.getAttribute('data-idx')+1)}: مبلغ واحد را وارد کنید.`); return; } continue; }
    if(cfg.discPct && it.discount>100){ alert('درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد.'); return; }
    items.push({ productId: it.productId||null, productName: product? product.name : (it.productName.trim()||'محصول'), serial:it.serial.trim(), price:it.price, qty:it.qty,
      discount: cfg.discOn? it.discount : 0, tax: cfg.taxOn? it.tax : 0 });
  }
  if(!items.length){ alert('حداقل یک ردیف با مبلغ واحد معتبر وارد کنید.'); return; }
  /* فروش بیش از موجودی فقط هشدار می‌دهد */
  const short = [], need = {};
  items.forEach(it=>{ const pr = invProduct(it.productId); if(pr && pr.isStock!==false) need[pr.id] = (need[pr.id]||0) + (+it.qty||0); });
  Object.entries(need).forEach(([pid, q])=>{
    let have = invAvailable(pid); if(have===null) return;
    if(state.saleModalEditId) have += saleItemsFor(state.saleModalEditId).filter(i=>+i.productId===+pid).reduce((s,i)=>s+(+i.qty||0), 0);
    if(q>have) short.push(`${invProduct(pid).name}: موجودی ${invQtyFmt(have)}، فروش ${invQtyFmt(q)}`);
  });
  if(short.length && !confirm(`موجودی کافی نیست:\n${short.join('\n')}\n\nفروش ثبت شود؟`)) return;
  try{
    const body = {
      customerId,
      ownerId: document.getElementById('sale-owner').value,
      year: document.getElementById('cal-date-year-sale').value,
      month: document.getElementById('cal-date-month-sale').value,
      day,
      productReason: document.getElementById('sale-product-reason').value,
      whyUsReason: document.getElementById('sale-why-us').value,
      note: (document.getElementById('sale-note')||{}).value || '',
      discountMode: cfg.discOn ? (cfg.discPct? 'percent' : 'amount') : '',
      taxMode: cfg.taxOn ? (cfg.taxPct? 'percent' : 'amount') : '',
      items,
    };
    if(state.saleModalEditId) body.id = state.saleModalEditId;
    const res = await saveSaleApi(body);
    const isEdit = !!state.saleModalEditId;
    showToast(isEdit? 'فروش به‌روزرسانی شد' : 'فروش ثبت شد');
    await Promise.all([loadCustomers(), loadSales(), INV.loaded ? null : loadStockLevels()]);
    INV_MEMO = null;
    state.saleModalEditId = isEdit ? state.saleModalEditId : res.id;
    render();
    return true;
  }catch(e){ alert(e.message || 'خطا در ثبت فروش'); }
}

/* ---- Tab: تبلیغات ---- */
function pageAds(){
  const key = 'ads';
  if(!state.adsRangeMode){
    state.adsRangeMode = 'year';
    const today = getCurrentPersianYMD();
    state.adsDateFrom = {year:today.year, month:MONTHS[0], day:'۱'};
    state.adsDateTo = {year:today.year, month:MONTHS[11], day:fmtNum(calendarMonthLength(MONTHS[11]))};
  }
  const list = MKT_ADS.filter(a=>{
    if(state.adsDateFrom && compareYMD(a.year,a.month,a.day, state.adsDateFrom.year,state.adsDateFrom.month,state.adsDateFrom.day) < 0) return false;
    if(state.adsDateTo && compareYMD(a.year,a.month,a.day, state.adsDateTo.year,state.adsDateTo.month,state.adsDateTo.day) > 0) return false;
    return true;
  });
  const dateStr = a => a.dayTo ? `${fmtDateShort(a.day,a.month,a.year)} تا ${fmtDateShort(a.dayTo,a.monthTo,a.yearTo)}` : fmtDateShort(a.day,a.month,a.year);
  const cols = [
    { id:'date', label:'تاریخ', width:150, sort:a=>`${a.year}${a.month}${a.day}`, filter:true, text:dateStr, cell:dateStr },
    { id:'title', label:'عنوان', strong:true, sort:a=>a.title, filter:true, text:a=>a.title||'', cell:a=>a.title||'—' },
    { id:'channel', label:'کانال بازاریابی', sort:a=>mktChannelName(a.channelId), filter:true, text:a=>mktChannelName(a.channelId), cell:a=>mktChannelName(a.channelId) },
    { id:'type', label:'روش تبلیغ', sort:a=>a.type, filter:true, text:a=>a.type||'', cell:a=>a.type||'—' },
    { id:'input', label:'ورودی', sort:a=>a.input||0, cell:a=>`<span class="num">${a.input? (fmtNum(a.input)+(a.inputType? ' '+a.inputType : '')) : '—'}</span>` },
    { id:'output', label:'خروجی', sort:a=>a.output||0, cell:a=>`<span class="num">${a.output? (fmtNum(a.output)+(a.outputType? ' '+a.outputType : '')) : '—'}</span>` },
    { id:'rate', label:'نرخ تبدیل', cell:a=>`<span class="num">${(a.input && a.output)? fmtPct(rate(a.output, a.input)) : '—'}</span>` },
    { id:'cost', label:'هزینه کل', sort:a=>a.cost, cell:a=>`<span class="num">${fmtNum(a.cost)}</span>` },
    { id:'costPer', label:'هزینه هر خروجی', cell:a=>`<span class="num">${a.output? (fmtNum(Math.round(a.cost/a.output))+' / '+(a.outputType||'خروجی')) : '—'}</span>` },
  ];
  return pageShell({ title:'تبلیغات', tools:`
      ${dateFilterDropdownHtml('ads')}
      <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadMktAdsSheet()">${ICO.excel}</button>
      <button class="icon-only-btn" title="دانلود PDF" onclick="exportTablePdf('ads','گزارش تبلیغات')">${ICO.pdf}</button>
      ${dtSearchBoxHtml('ads', cols)}
      <button class="btn" onclick="openMktAdModal()">+ افزودن</button>
    `, body:`
  ${dentikTable(key, {
    cols, list, emptyText:'هنوز تبلیغی ثبت نشده',
    rowClick: a=>`editMktAd(${a.id})`,
  })}
  ` });
}
function changeAdsMonthFilter(sel){ state.adsMonthFilter = sel.value; render(); }
function changeAdsYearFilter(sel){ state.adsYearFilter = sel.value; render(); }
function campaignName(id){
  if(!id) return '';
  const proc = campaignProcess();
  const log = ACTIVITY_LOGS.find(l=>String(l.id)===String(id) && (!proc || l.activityId===proc.id));
  if(!log) return '';
  let data = {}; try{ data = JSON.parse(log.result||'{}'); }catch(e){}
  return runLogTitle(log);
}
/* لیست همهٔ اجراهای فرایند کمپین — خودِ کمپین‌ها، بعد از ادغام؛ هر آیتم {log, data, id, name} */
function campaignRunsList(){
  const proc = campaignProcess();
  if(!proc) return [];
  return ACTIVITY_LOGS.filter(l=>l.activityId===proc.id && l.result).map(l=>{
    let data={}; try{ data=JSON.parse(l.result); }catch(e){ data=null; }
    return data && !Array.isArray(data) && data.status ? { log:l, data, id:l.id, name: data.title || campaignName(l.id) } : null;
  }).filter(Boolean);
}
function resetAdFormDateState(){
  state.adFormRangeMode = null; state.adFormRangePickStart = null; state.adFormDateMenuOpen = false;
  state.adFormDateFrom = null; state.adFormDateTo = null;
}
function openMktAdModal(){
  state.mktAdModal = 'new';
  resetAdFormDateState();
  render();
}
function editMktAd(id){
  state.mktAdModal = id;
  resetAdFormDateState();
  const a = MKT_ADS.find(x=>x.id===id);
  if(a){
    if(a.year) state.adFormDateFrom = {year:a.year, month:a.month, day:a.day};
    if(a.yearTo) state.adFormDateTo = {year:a.yearTo, month:a.monthTo, day:a.dayTo};
    if(state.adFormDateFrom || state.adFormDateTo) state.adFormRangeMode = 'custom';
  }
  render();
}
function closeMktAdModal(){ state.mktAdModal = null; render(); }
function mktAdModalHtml(){
  if(!state.mktAdModal) return '';
  const isEdit = state.mktAdModal!=='new';
  const a = isEdit ? MKT_ADS.find(x=>x.id===state.mktAdModal) : null;
  const today = getCurrentPersianYMD();
  const fromY = a&&a.year? a.year : today.year, fromM = a&&a.month? a.month : today.month, fromD = a&&a.day? a.day : today.day;
  const toY = a&&a.yearTo? a.yearTo : '', toM = a&&a.monthTo? a.monthTo : '', toD = a&&a.dayTo? a.dayTo : '';
  if(isEdit && !a){ state.mktAdModal = null; return ''; }
  return stdFormHtml({ recordId: a? a.id : null, entity:'تبلیغ', isEdit:isEdit, name:a? (a.title||'') : '', formKey:'ad', onSave:`saveMktAdModal()`, onClose:'closeMktAdModal', onDelete:a? `deleteMktAd(${a.id})` : null, tools:`${isEdit?'':`<input type="file" id="ma-upload-input2" accept=".xlsx,.xls" style="display:none" onchange="handleMktAdsUpload(this)"/><button type="button" class="icon-only-btn" title="دانلود تمپلیت خام اکسل" onclick="downloadMktAdsTemplate()">${ICO.download}</button><button type="button" class="icon-only-btn" title="آپلود از اکسل" onclick="document.getElementById('ma-upload-input2').click()">${ICO.upload}</button>`}`, after:`${adTypeManagerModalHtml()}`, body:`
      <div class="field"><label>تاریخ تبلیغ</label>${dateFilterDropdownHtml('adForm')}</div>
      <div class="field"><label>عنوان تبلیغ</label><input id="ma-title" value="${a?a.title:nextSeqTitle('تبلیغات', MKT_ADS.map(x=>x.title))}" placeholder="مثلاً: کمپین نوروزی"/></div>
      <div class="field"><label>کانال بازاریابی</label><select id="ma-channel">
        <option value="">— انتخاب کانال بازاریابی —</option>
        ${MKT_CHANNELS.map(ch=>`<option value="${ch.id}" ${a&&a.channelId===String(ch.id)?'selected':''}>${ch.name}</option>`).join('')}
      </select></div>
      <div class="field"><label>روش تبلیغ</label><select id="ma-type" onchange="onAdTypeSelectChange(this.value)">
        <option value="">— انتخاب روش تبلیغ —</option>
        <option value="__manage__">+ مدیریت روش‌های تبلیغات</option>
        ${AD_TYPES_LIST.map(t=>`<option value="${t.name}" ${a&&a.type===t.name?'selected':''}>${t.name}</option>`).join('')}
      </select></div>
      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>ورودی</label><input id="ma-input" type="text" inputmode="numeric" value="${a&&a.input?fmtNum(a.input):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
          <div style="flex:1"><label>نوع ورودی</label><input id="ma-input-type" value="${a?a.inputType||'':''}" placeholder="مثلاً: نمایش، بازدید"/></div>
        </div>
      </div>
      <div class="field">
        <div style="display:flex;gap:10px">
          <div style="flex:1"><label>خروجی</label><input id="ma-output" type="text" inputmode="numeric" value="${a&&a.output?fmtNum(a.output):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
          <div style="flex:1"><label>نوع خروجی</label><input id="ma-output-type" value="${a?a.outputType||'':''}" placeholder="مثلاً: فالوور، کلیک، مراجعه"/></div>
        </div>
      </div>
      <div class="field"><label>هزینه</label><input id="ma-cost" type="text" inputmode="numeric" value="${a&&a.cost?fmtNum(a.cost):''}" oninput="this.value=fmtNum(parseFa(this.value))"/></div>
      <div class="field"><label>توضیحات</label><textarea id="ma-note">${a?a.note:''}</textarea></div>` });
}
function onAdTypeSelectChange(value){
  if(value==='__manage__'){ openAdTypeManager(); }
}
function openAdTypeManager(){ state.adTypeManagerOpen = true; render(); }
function closeAdTypeManager(){
  state.adTypeManagerOpen = false;
  render();
  const sel = document.getElementById('ma-type');
  if(sel && state.mktAdModal){ const a = MKT_ADS.find(x=>x.id===state.mktAdModal); sel.value = a? a.type : ''; }
}
async function deleteAdType(id){
  const t = AD_TYPES_LIST.find(x=>x.id===id); if(!t) return;
  if(!confirm(`روش تبلیغ «${t.name}» حذف شود؟`)) return;
  try{
    await deleteAdTypeApi(id);
    state.simpleForm = null;
    await Promise.all([loadAdTypes(), loadMktAds()]);
    render();
  }catch(e){ alert(e.message||'خطا'); }
}
async function saveMktAdModal(){
  const from = state.adFormDateFrom, to = state.adFormDateTo;
  if(!from){ alert('تاریخ تبلیغ را انتخاب کنید.'); return; }
  const typeVal = document.getElementById('ma-type').value;
  const body = {
    year: from.year,
    month: from.month,
    day: parseFa(from.day),
    yearTo: to ? to.year : '',
    monthTo: to ? to.month : '',
    dayTo: to ? parseFa(to.day) : '',
    title: document.getElementById('ma-title').value,
    channelId: document.getElementById('ma-channel').value,
    campaignId: '',
    type: typeVal==='__manage__' ? '' : typeVal,
    input: document.getElementById('ma-input').value ? parseFa(document.getElementById('ma-input').value) : '',
    inputType: document.getElementById('ma-input-type').value,
    cost: parseFa(document.getElementById('ma-cost').value),
    output: parseFa(document.getElementById('ma-output').value),
    outputType: document.getElementById('ma-output-type').value,
    note: document.getElementById('ma-note').value,
  };
  const isEdit = state.mktAdModal!=='new';
  if(isEdit) body.id = state.mktAdModal;
  try{
    await saveMktAdApi(body);
    showToast(isEdit? 'تبلیغ به‌روزرسانی شد' : 'تبلیغ ثبت شد');
    state.mktAdModal = null;
    await loadMktAds();
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت تبلیغ'); }
}
async function deleteMktAd(id){
  if(!confirm('این تبلیغ حذف شود؟')) return;
  try{ await deleteMktAdApi(id); await loadMktAds(); render(); }
  catch(e){ alert(e.message || 'خطا در حذف'); }
}

/* ---- Excel: کانال‌های بازاریابی ---- */
const CHANNEL_STATS_HEADER = ['ماه','تعداد بازدیدکننده','تعداد لید'];
function downloadChannelsSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  if(!MKT_CHANNELS.length){ showToast('هنوز کانال بازاریابی‌ای تعریف نشده'); return; }
  const year = state.mktEntryYear;
  const wb = XLSX.utils.book_new();
  MKT_CHANNELS.forEach(ch=>{
    const rows = MONTHS.map(m=>{ const s=channelStatFor(ch.id,year,m); return [m, s.visitors, s.leads]; });
    const ws = XLSX.utils.aoa_to_sheet([CHANNEL_STATS_HEADER, ...rows]);
    XLSX.utils.book_append_sheet(wb, ws, ch.name.slice(0,31));
  });
  XLSX.writeFile(wb, `dentik-کانال‌های‌بازاریابی-${year}.xlsx`);
}
function handleChannelsUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const year = state.mktEntryYear;
      const toSave = [];
      MKT_CHANNELS.forEach(ch=>{
        const sheetName = wb.SheetNames.find(n=> n===ch.name.slice(0,31));
        if(!sheetName) return;
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(ws, {header:1});
        const header = (rows[0]||[]).map(h=>String(h).trim());
        if(!CHANNEL_STATS_HEADER.every((h,i)=>header[i]===h) || rows.length<2) return;
        rows.slice(1).forEach(r=>{
          const monthName = String(r[0]||'').trim();
          if(MONTHS.includes(monthName)) toSave.push({channelId:ch.id, year, month:monthName, visitors:Number(r[1])||0, leads:Number(r[2])||0});
        });
      });
      if(!toSave.length){ alert('فرمت فایل با قالب کانال‌های بازاریابی مطابقت ندارد (نام شیت باید دقیقاً اسم کانال باشد).'); input.value=''; return; }
      for(const row of toSave){ await saveChannelStatApi(row); }
      input.value='';
      await loadChannelStats();
      showToast('اطلاعات از اکسل به‌روزرسانی شد');
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ---- Excel: مشتریان ---- */
const CUSTOMERS_HEADER = ['نام و نام‌خانوادگی','شماره تماس','شهر','آدرس','سال تولد','ماه تولد','روز تولد','سال آشنایی','ماه آشنایی','روز آشنایی','شیوه آشنایی','شغل','کد ملی','خصوصیات فردی'];
function downloadCustomersSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const list = DT_FILTERED_LISTS['persons'] || CUSTOMERS;
  const rows = list.map(c=>[c.name, c.phone||'', c.city||'', c.address||'', c.birthYear||'', c.birthMonth||'', c.birthDay||'', c.acqYear, c.acqMonth, c.acqDay, mktChannelName(c.channelId), c.occupation||'', c.nationalId||'', c.note||'']);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([CUSTOMERS_HEADER, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'اشخاص');
  XLSX.writeFile(wb, `dentik-اشخاص.xlsx`);
}
function downloadCustomersTemplate(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([CUSTOMERS_HEADER]);
  XLSX.utils.book_append_sheet(wb, ws, 'اشخاص');
  XLSX.writeFile(wb, `dentik-قالب-اشخاص.xlsx`);
}
function handleCustomersUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1});
      const header = (rows[0]||[]).map(h=>String(h).trim());
      if(!CUSTOMERS_HEADER.every((h,i)=>header[i]===h) || rows.length<2){ alert('فرمت فایل با قالب اشخاص مطابقت ندارد.'); input.value=''; return; }
      let saved=0, skipped=0;
      for(const r of rows.slice(1)){
        if(r.every(cell=>String(cell||'').trim()==='')) continue;
        const name = String(r[0]||'').trim();
        const acqYear = String(r[7]||'').trim(), acqMonth = String(r[8]||'').trim(), acqDay = String(r[9]||'').trim();
        const channelName = String(r[10]||'').trim();
        const channel = MKT_CHANNELS.find(c=>c.name===channelName);
        try{
          await saveCustomerApi({
            name, phone:String(r[1]||''), city:String(r[2]||''), address:String(r[3]||''),
            birthYear:String(r[4]||''), birthMonth:String(r[5]||''), birthDay:String(r[6]||''),
            acqYear, acqMonth, acqDay,
            channelId: channel? channel.id : '',
            occupation: String(r[11]||''), nationalId: String(r[12]||''),
            note: String(r[13]||''),
          });
          saved++;
        }catch(err){ skipped++; }
      }
      input.value='';
      await loadCustomers();
      showToast(fmtNum(saved) + ' شخص ثبت شد' + (skipped? (' ('+fmtNum(skipped)+' ردیف رد شد)') : ''));
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ---- Excel: تبلیغات ---- */
const MKT_ADS_HEADER = ['سال','ماه','روز','سال پایان','ماه پایان','روز پایان','عنوان','کانال بازاریابی','کمپین','نوع تبلیغات','ورودی','نوع ورودی','خروجی','نوع خروجی','هزینه','توضیحات'];
function downloadMktAdsSheet(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const list = DT_FILTERED_LISTS['ads'] || MKT_ADS;
  const rows = list.map(a=>[a.year, a.month, a.day, a.yearTo||'', a.monthTo||'', a.dayTo||'', a.title||'', mktChannelName(a.channelId), campaignName(a.campaignId)||'', a.type||'', a.input||'', a.inputType||'', a.output, a.outputType||'', a.cost, a.note||'']);
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([MKT_ADS_HEADER, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws, 'تبلیغات');
  XLSX.writeFile(wb, `dentik-تبلیغات.xlsx`);
}
function downloadMktAdsTemplate(){
  if(typeof XLSX==='undefined'){ showToast('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); return; }
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.aoa_to_sheet([MKT_ADS_HEADER]);
  XLSX.utils.book_append_sheet(wb, ws, 'تبلیغات');
  XLSX.writeFile(wb, `dentik-قالب-تبلیغات.xlsx`);
}
function handleMktAdsUpload(input){
  const file = input.files && input.files[0];
  if(!file) return;
  if(typeof XLSX==='undefined'){ alert('کتابخانه اکسل بارگذاری نشد — اتصال اینترنت را بررسی کنید'); input.value=''; return; }
  const reader = new FileReader();
  reader.onload = async function(e){
    try{
      const wb = XLSX.read(new Uint8Array(e.target.result), {type:'array'});
      const ws = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(ws, {header:1});
      const header = (rows[0]||[]).map(h=>String(h).trim());
      if(!MKT_ADS_HEADER.every((h,i)=>header[i]===h) || rows.length<2){ alert('فرمت فایل با قالب تبلیغات مطابقت ندارد.'); input.value=''; return; }
      let saved=0, skipped=0;
      const titles = MKT_ADS.map(x=>x.title); /* عنوان خالی = «تبلیغات N» مثل فرم تبلیغ */
      for(const r of rows.slice(1)){
        if(r.every(cell=>String(cell||'').trim()==='')) continue;
        const yr = String(r[0]||'').trim(), month=String(r[1]||'').trim(), day=String(r[2]||'').trim();
        const channelName = String(r[7]||'').trim();
        const channel = MKT_CHANNELS.find(c=>c.name===channelName);
        const campaignNm = String(r[8]||'').trim();
        const campaign = campaignNm ? campaignRunsList().find(x=>x.name===campaignNm) : null;
        try{
          await saveMktAdApi({
            year:yr, month, day,
            yearTo:String(r[3]||''), monthTo:String(r[4]||''), dayTo:String(r[5]||''),
            title: (()=>{ const t = String(r[6]||'').trim() || nextSeqTitle('تبلیغات', titles); titles.push(t); return t; })(), channelId: channel? channel.id : '', campaignId: campaign?campaign.id:'',
            type:String(r[9]||''), input:parseFa(r[10])||'', inputType:String(r[11]||''),
            output:parseFa(r[12])||0, outputType:String(r[13]||''), cost:parseFa(r[14])||0, note:String(r[15]||''),
          });
          saved++;
        }catch(err){ skipped++; }
      }
      input.value='';
      await loadMktAds();
      showToast(fmtNum(saved) + ' تبلیغ ثبت شد' + (skipped? (' ('+fmtNum(skipped)+' ردیف رد شد)') : ''));
      render();
    }catch(err){ alert('خطا در خواندن فایل اکسل. لطفاً فایل معتبر آپلود کنید.'); input.value=''; }
  };
  reader.readAsArrayBuffer(file);
}

/* ======================= PAGE: MARKETING REPORTS (گزارش بازاریابی و فروش) ======================= */
function pageCustomerReports(){
  const year = state.customerReportYear;
  const tabs = `
  <div class="pg-tabs rep-tabs">
    <button class="chip-filter ${state.customerReportsTab==='comprehensive'?'active':''}" onclick="setCustomerReportsTab('comprehensive')">گزارش جامع</button>
    <button class="chip-filter ${state.customerReportsTab==='channels'?'active':''}" onclick="setCustomerReportsTab('channels')">کانال‌های بازاریابی</button>
    <button class="chip-filter ${state.customerReportsTab==='ads'?'active':''}" onclick="setCustomerReportsTab('ads')">تبلیغات</button>
  </div>`;
  const dateControls = `
    <select class="pg-ctl" onchange="changeCustomerReportYear(this)">${YEARS.map(y=>`<option ${y===year?'selected':''}>${y}</option>`).join('')}</select>
    <button class="icon-only-btn" title="دانلود اکسل" onclick="downloadCustomerReportExcel()">${ICO.download}</button>
    <button class="icon-only-btn" title="دانلود PDF" onclick="downloadReportPDF()">${ICO.pdf}</button>
  `;

  let body = '';
  if(state.customerReportsTab==='comprehensive'){
    let totalLeads=0, totalWon=0, totalRevenue=0, totalPurchases=0, totalAdCost=0;
    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const rows = MONTHS.map(m=>{
      const leadCount = acqChannels.reduce((sum,ch)=> sum + channelStatFor(ch.id, year, m).leads, 0);
      const won = CUSTOMERS.filter(c=>c.acqYear===year && c.acqMonth===m && c.channelId && customerPurchases(c.id).length>0);
      const convRate = rate(won.length, leadCount);
      const purchasesThisMonth = PURCHASES.filter(p=>p.year===year && p.month===m);
      const revenue = purchasesThisMonth.reduce((s,p)=>s+p.amount,0);
      const avg = purchasesThisMonth.length? Math.round(revenue/purchasesThisMonth.length) : 0;
      const adCost = MKT_ADS.filter(a=>a.year===year && a.month===m).reduce((s,a)=>s+a.cost,0);
      const cpl = leadCount>0? Math.round(adCost/leadCount) : 0;
      const cpc = won.length>0? Math.round(adCost/won.length) : 0;
      totalLeads+=leadCount; totalWon+=won.length; totalRevenue+=revenue; totalPurchases+=purchasesThisMonth.length; totalAdCost+=adCost;
      return `<tr>
        <td style="font-weight:700">${m}</td>
        <td class="num">${fmtNum(leadCount)}</td>
        <td class="num">${fmtPct(convRate)}</td>
        <td class="num">${fmtNum(won.length)}</td>
        <td class="num">${purchasesThisMonth.length? fmtNum(avg):'—'}</td>
        <td class="num">${fmtNum(revenue)}</td>
        <td class="num">${fmtNum(adCost)}</td>
        <td class="num">${leadCount>0?fmtNum(cpl):'—'}</td>
        <td class="num">${won.length>0?fmtNum(cpc):'—'}</td>
      </tr>`;
    }).join('');
    const totalRow = `<tr style="font-weight:800">
      <td>جمع کل</td>
      <td class="num">${fmtNum(totalLeads)}</td>
      <td class="num">${fmtPct(rate(totalWon,totalLeads))}</td>
      <td class="num">${fmtNum(totalWon)}</td>
      <td class="num">${totalPurchases? fmtNum(Math.round(totalRevenue/totalPurchases)):'—'}</td>
      <td class="num">${fmtNum(totalRevenue)}</td>
      <td class="num">${fmtNum(totalAdCost)}</td>
      <td class="num">${totalLeads>0?fmtNum(Math.round(totalAdCost/totalLeads)):'—'}</td>
      <td class="num">${totalWon>0?fmtNum(Math.round(totalAdCost/totalWon)):'—'}</td>
    </tr>`;
    const nowStamp = getCurrentPersianYMD();
    body = `
    <div class="card card-pad">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">گزارش جامع — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>تعداد لید</th><th>نرخ تبدیل</th><th>تعداد مشتری</th><th>میانگین سبد فروش</th><th>مبلغ فروش</th><th>هزینه تبلیغات</th><th>هزینه جذب لید</th><th>هزینه جذب مشتری</th></tr></thead>
          <tbody>${rows}</tbody>
          <tfoot>${totalRow}</tfoot>
        </table>
      </div>
      <div style="font-size:11.5px;color:var(--ink-faint);margin-top:10px">(تاریخ به‌روزرسانی: ${fmtDate(nowStamp.day,nowStamp.month,nowStamp.year)})</div>
    </div>`;
  }

  else if(state.customerReportsTab==='channels'){
    const chYearTotals = {};
    MKT_CHANNELS.forEach(ch=> chYearTotals[ch.id] = {visitors:0, leads:0, customers:0, revenue:0, adCost:0});

    const bodyRows = MONTHS.map(m=>{
      return MKT_CHANNELS.map((ch,idx)=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqMonth===m && c.acqYear===year);
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m).reduce((s2,a)=>s2+a.cost,0);
        const convRate = rate(won.length, s.visitors);
        const roi = revenue>0 ? Math.round((adCost/revenue)*1000)/10 : null;
        chYearTotals[ch.id].visitors += s.visitors; chYearTotals[ch.id].leads += s.leads;
        chYearTotals[ch.id].customers += won.length; chYearTotals[ch.id].revenue += revenue; chYearTotals[ch.id].adCost += adCost;
        const bTop = idx===0 ? 'border-top:1px solid #ddd;' : '';
        const bBottom = idx===MKT_CHANNELS.length-1 ? 'border-bottom:1px solid #ddd;' : '';
        const bs = bTop+bBottom;
        return `<tr>
          ${idx===0 ? `<td style="font-weight:700;${bs}" rowspan="${MKT_CHANNELS.length}">${m}</td>` : ''}
          <td style="font-weight:700;${bs}">${ch.name}</td>
          <td class="num" style="${bs}">${fmtNum(s.visitors)}</td>
          <td class="num" style="${bs}">${fmtNum(s.leads)}</td>
          <td class="num" style="${bs}">${fmtNum(won.length)}</td>
          <td class="num" style="${bs}">${fmtNum(revenue)}</td>
          <td class="num" style="${bs}">${fmtPct(convRate)}</td>
          <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
        </tr>`;
      }).join('');
    }).join('');

    const totalRows = MKT_CHANNELS.map((ch,idx)=>{
      const t = chYearTotals[ch.id];
      const convRate = rate(t.customers, t.visitors);
      const roi = t.revenue>0 ? Math.round((t.adCost/t.revenue)*1000)/10 : null;
      return `<tr style="font-weight:800">
        ${idx===0 ? `<td rowspan="${MKT_CHANNELS.length}">جمع کل</td>` : ''}
        <td>${ch.name}</td>
        <td class="num">${fmtNum(t.visitors)}</td>
        <td class="num">${fmtNum(t.leads)}</td>
        <td class="num">${fmtNum(t.customers)}</td>
        <td class="num">${fmtNum(t.revenue)}</td>
        <td class="num">${fmtPct(convRate)}</td>
        <td class="num">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    const perChannelTables = MKT_CHANNELS.map(ch=>{
      let ty={visitors:0,leads:0,customers:0,revenue:0,adCost:0};
      const rows = MONTHS.map(m=>{
        const s = channelStatFor(ch.id, year, m);
        const custs = CUSTOMERS.filter(c=>c.channelId===String(ch.id) && c.acqMonth===m && c.acqYear===year);
        const won = custs.filter(c=>customerPurchases(c.id).length>0);
        const revenue = won.reduce((sum,c)=>sum+customerPurchaseTotal(c.id),0);
        const adCost = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m).reduce((s2,a)=>s2+a.cost,0);
        const convRate = rate(won.length, s.visitors);
        const roi = revenue>0 ? Math.round((adCost/revenue)*1000)/10 : null;
        ty.visitors+=s.visitors; ty.leads+=s.leads; ty.customers+=won.length; ty.revenue+=revenue; ty.adCost+=adCost;
        return `<tr>
          <td style="font-weight:700">${m}</td>
          <td class="num">${fmtNum(s.visitors)}</td>
          <td class="num">${fmtNum(s.leads)}</td>
          <td class="num">${fmtNum(won.length)}</td>
          <td class="num">${fmtPct(convRate)}</td>
          <td class="num">${fmtNum(revenue)}</td>
          <td class="num">${roi===null?'—':fmtPct(roi)}</td>
        </tr>`;
      }).join('');
      const tConvRate = rate(ty.customers, ty.visitors);
      const tRoi = ty.revenue>0 ? Math.round((ty.adCost/ty.revenue)*1000)/10 : null;
      return `
      <div class="card card-pad" style="margin-top:16px">
        <div style="font-size:19px;font-weight:800;margin-bottom:14px">کانال بازاریابی ${ch.name}</div>
        <div class="xlsx-wrap">
          <table class="xlsx white-table clean-table compact">
            <thead><tr><th>ماه</th><th>بازدیدکننده</th><th>لید</th><th>مشتری</th><th>نرخ تبدیل</th><th>مبلغ فروش</th><th>ROI</th></tr></thead>
            <tbody>${rows}</tbody>
            <tfoot><tr style="font-weight:800">
              <td>جمع کل</td>
              <td class="num">${fmtNum(ty.visitors)}</td>
              <td class="num">${fmtNum(ty.leads)}</td>
              <td class="num">${fmtNum(ty.customers)}</td>
              <td class="num">${fmtPct(tConvRate)}</td>
              <td class="num">${fmtNum(ty.revenue)}</td>
              <td class="num">${tRoi===null?'—':fmtPct(tRoi)}</td>
            </tr></tfoot>
          </table>
        </div>
      </div>`;
    }).join('');

    body = `
    ${channelsSystemFlowHtml(year)}
    <div class="card card-pad">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">کانال‌های بازاریابی — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>کانال</th><th>بازدیدکننده</th><th>لید</th><th>مشتری</th><th>مبلغ فروش</th><th>نرخ تبدیل</th><th>ROI</th></tr></thead>
          <tbody>${MKT_CHANNELS.length ? bodyRows : `<tr><td colspan="8" style="color:var(--ink-faint)">کانالی تعریف نشده</td></tr>`}</tbody>
          ${MKT_CHANNELS.length ? `<tfoot>${totalRows}</tfoot>` : ''}
        </table>
      </div>
    </div>
    ${perChannelTables}
    `;
  }

  else if(state.customerReportsTab==='ads'){
    const rows = MONTHS.map(m=>{
      const adsThisMonth = MKT_ADS.filter(a=>a.year===year && a.month===m);
      const cost = adsThisMonth.reduce((s,a)=>s+a.cost,0);
      const channelIdsWithAds = [...new Set(adsThisMonth.map(a=>a.channelId))];
      const leadCount = channelIdsWithAds.reduce((sum,chId)=> sum + channelStatFor(chId, year, m).leads, 0);
      const cpl = leadCount>0? Math.round(cost/leadCount) : 0;
      const custIdsFromAdChannels = CUSTOMERS.filter(c=> channelIdsWithAds.includes(c.channelId)).map(c=>c.id);
      const salesThisMonth = SALES.filter(s=> s.year===year && s.month===m && custIdsFromAdChannels.includes(s.customerId));
      const revenue = salesThisMonth.reduce((sum,s)=>sum+saleTotal(s.id),0);
      const roi = revenue>0? Math.round((cost/revenue)*1000)/10 : null;
      return `<tr>
        <td style="font-weight:700">${m}</td>
        <td class="num">${fmtNum(cost)}</td>
        <td class="num">${fmtNum(leadCount)}</td>
        <td class="num">${leadCount>0?fmtNum(cpl):'—'}</td>
        <td class="num">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    const acqChannels = MKT_CHANNELS.filter(ch=>ch.isAcquisition);
    const chYearTotals = {};
    acqChannels.forEach(ch=> chYearTotals[ch.id] = {cost:0, leads:0, revenue:0});
    const channelBodyRows = MONTHS.map(m=>{
      return acqChannels.map((ch,idx)=>{
        const adsForChMonth = MKT_ADS.filter(a=>a.channelId===String(ch.id) && a.year===year && a.month===m);
        const cost = adsForChMonth.reduce((s,a)=>s+a.cost,0);
        const leadCount = channelStatFor(ch.id, year, m).leads;
        const cpl = leadCount>0? Math.round(cost/leadCount) : 0;
        const custIdsForCh = CUSTOMERS.filter(c=>c.channelId===String(ch.id)).map(c=>c.id);
        const salesThisMonth = SALES.filter(s=> s.year===year && s.month===m && custIdsForCh.includes(s.customerId));
        const revenue = salesThisMonth.reduce((sum,s)=>sum+saleTotal(s.id),0);
        const roi = revenue>0? Math.round((cost/revenue)*1000)/10 : null;
        chYearTotals[ch.id].cost += cost; chYearTotals[ch.id].leads += leadCount; chYearTotals[ch.id].revenue += revenue;
        const bTop = idx===0 ? 'border-top:1px solid rgba(0,0,0,.05);' : '';
        const bBottom = idx===acqChannels.length-1 ? 'border-bottom:1px solid rgba(0,0,0,.05);' : '';
        const bs = bTop+bBottom;
        return `<tr>
          ${idx===0 ? `<td style="font-weight:700;${bs}" rowspan="${acqChannels.length}">${m}</td>` : ''}
          <td style="font-weight:700;${bs}">${ch.name}</td>
          <td class="num" style="${bs}">${fmtNum(cost)}</td>
          <td class="num" style="${bs}">${fmtNum(leadCount)}</td>
          <td class="num" style="${bs}">${leadCount>0?fmtNum(cpl):'—'}</td>
          <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
        </tr>`;
      }).join('');
    }).join('');
    const channelTotalRows = acqChannels.map((ch,idx)=>{
      const t = chYearTotals[ch.id];
      const cpl = t.leads>0? Math.round(t.cost/t.leads) : 0;
      const roi = t.revenue>0? Math.round((t.cost/t.revenue)*1000)/10 : null;
      const bTop = idx===0 ? 'border-top:1px solid rgba(0,0,0,.05);' : '';
      const bBottom = idx===acqChannels.length-1 ? 'border-bottom:1px solid rgba(0,0,0,.05);' : '';
      const bs = bTop+bBottom;
      return `<tr>
        ${idx===0 ? `<td style="${bs}" rowspan="${acqChannels.length}">جمع کل سال</td>` : ''}
        <td style="${bs}">${ch.name}</td>
        <td class="num" style="${bs}">${fmtNum(t.cost)}</td>
        <td class="num" style="${bs}">${fmtNum(t.leads)}</td>
        <td class="num" style="${bs}">${t.leads>0?fmtNum(cpl):'—'}</td>
        <td class="num" style="${bs}">${roi===null?'—':fmtPct(roi)}</td>
      </tr>`;
    }).join('');

    body = `
    <div class="card card-pad">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">گزارش تبلیغات — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>هزینه تبلیغات</th><th>تعداد لید</th><th>هزینه هر لید</th><th>ROI</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
    <div class="card card-pad" style="margin-top:16px">
      <div style="font-size:19px;font-weight:800;margin-bottom:14px">تبلیغات به تفکیک کانال — سال ${year}</div>
      <div class="xlsx-wrap">
        <table class="xlsx white-table clean-table compact">
          <thead><tr><th>ماه</th><th>کانال</th><th>هزینه تبلیغات</th><th>تعداد لید</th><th>هزینه هر لید</th><th>ROI</th></tr></thead>
          <tbody>${channelBodyRows || `<tr><td colspan="6" style="color:var(--ink-faint)">کانال جذبی تعریف نشده</td></tr>`}</tbody>
          <tfoot>${channelTotalRows}</tfoot>
        </table>
      </div>
    </div>
    `;
  }

  return pageShell({ title:'گزارش بازاریابی و فروش', tools:dateControls, body:`<div class="rep-box">${tabs}${body}</div>` });
}
function setCustomerReportsTab(t){ state.customerReportsTab = t; render(); }
function changeCustomerReportYear(sel){ state.customerReportYear = sel.value; render(); }

