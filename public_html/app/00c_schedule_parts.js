/* ======================= تقویم پیش‌فرض دنتیک: دو بخش «زمان» و «تکرار» =======================
   یک وضعیتِ زمان‌بندی (همان scState/readScheduleField) که در دو ردیف جدا ویرایش می‌شود:
   • زمان  = فقط تقویمِ تاریخ و ساعت: در تاریخ / تا تاریخ / در بازه
   • تکرار = فقط بخش تکرارها: روزانه / ماهانه / سالیانه (هفتگی فقط با opts.repeatTypes)
   انتخابِ یکی دیگری را خالی می‌کند (یک تسک یا زمان دارد یا تکرار). هر دو از همان تقویم مرجعِ بخش «تنظیمات › تقویم‌ها» ساخته می‌شوند؛
   هر جای دیگر هم فقط schedulePartsHtml(ctx, رکورد) را صدا بزنید و با readScheduleField(ctx) بخوانید. */
const SCHED_WHEN = ['on', 'until', 'range'], SCHED_REPEAT = ['daily', 'monthly', 'yearly'];
const SCH_ICO_REPEAT = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/></svg>';
function schedulePartHtml(ctx, current, part, opts){
  opts = opts || {};
  state['sc_'+ctx+'Empty'] = true; scInit(ctx, current);
  const types = part==='repeat' ? (opts.repeatTypes || SCHED_REPEAT) : (opts.whenTypes || SCHED_WHEN);
  state['sc_'+ctx+'T_'+part] = types;
  const d = scState(ctx), has = types.includes(d.type), open = scOpen(ctx) && state['sc_'+ctx+'Part']===part;
  const label = part==='repeat' ? 'تکرار' : 'زمان', ico = part==='repeat' ? SCH_ICO_REPEAT : (ICO.calendar || '');
  if(opts.readOnly) return `<div class="sch-part"><span class="sch-bar" style="cursor:default"><span class="sch-ico">${ico}</span>${has ? `<span class="sch-val">${opts.compact ? scCompactLabel(ctx) : scDraftLabel(ctx)}</span>` : `<span class="sch-hint">${label}</span>`}</span></div>`;
  let panel = '';
  if(open){ state['sc_'+ctx+'Types'] = types; panel = scPanelHtml(ctx); }
  return `<div class="sch-part">
    <button type="button" id="${open ? 'scbtn-'+ctx : `scbtn-${ctx}-${part}`}" class="sch-bar" onclick="event.stopPropagation();scOpenPart('${ctx}','${part}')"><span class="sch-ico">${ico}</span>${has ? `<span class="sch-val">${opts.compact ? scCompactLabel(ctx) : scDraftLabel(ctx)}</span>` : `<span class="sch-hint">${label}</span>`}</button>
    ${has ? `<button type="button" class="sch-clr" title="پاک‌کردن" onclick="event.stopPropagation();clearSchedulePart('${ctx}','${part}')">×</button>` : ''}
    ${panel}</div>`;
}
const scheduleWhenHtml = (ctx, current, opts)=>schedulePartHtml(ctx, current, 'when', opts);
const scheduleRepeatHtml = (ctx, current, opts)=>schedulePartHtml(ctx, current, 'repeat', opts);
const schedulePartsHtml = (ctx, current, opts)=>`${scheduleWhenHtml(ctx, current, opts)}${scheduleRepeatHtml(ctx, current, opts)}`;
function scOpenPart(ctx, part){
  if(scOpen(ctx) && state['sc_'+ctx+'Part']===part){ scCancelOpen(ctx); render(); return; }
  const d = scState(ctx), types = state['sc_'+ctx+'T_'+part] || (part==='repeat' ? SCHED_REPEAT : SCHED_WHEN);
  const snap = Object.assign({}, d); delete snap.snap;
  d.snap = JSON.stringify(snap); d.touched = false;
  state['sc_'+ctx+'Part'] = part; state['sc_'+ctx+'Open'] = true;
  if(!types.includes(d.type)) d.type = types[0];
  d.navYear = d.year; d.navMonth = d.month; d.rangePickStart = null;
  render();
}
/* بستنِ پنل بدون «تأیید» (کلیک بیرون): اگر کاربر چیزی را عوض نکرده، وضعیت قبلی برمی‌گردد */
function scCancelOpen(ctx){
  const d = scState(ctx);
  if(d.snap && !d.touched){ try{ Object.assign(d, JSON.parse(d.snap)); }catch(e){} }
  d.snap = null; state['sc_'+ctx+'Open'] = false;
}
function clearSchedulePart(ctx, part){
  const d = scState(ctx), types = state['sc_'+ctx+'T_'+part] || [];
  if(types.includes(d.type)) d.type = '';
  state['sc_'+ctx+'Open'] = false; d.snap = null; render();
}
