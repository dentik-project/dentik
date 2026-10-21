/* ======================= ارجاع تسک (0075) =======================
   ارجاع = کسی تسک را برای نفر دیگر تعریف کند، یا بعداً مسئول را عوض کند. هر ارجاع در «سوابق» همان تسک و در گزارش
   «کارها › تسک‌های ارجاع‌شده» می‌آید؛ در جدول تسک‌ها هم ستون «ارجاع» (فیلتر «ارجاع‌شده») هست. */
let REFS = { loaded:false, loading:false, list:[], byAction:new Map() };
function refsEnsure(){
  if(REFS.loaded || REFS.loading) return;
  REFS.loading = true;
  api('task_referrals_list').then(rows=>{
    REFS.list = (rows||[]).map(r=>({ id:+r.id, actionId:+r.action_id, from:r.from_user_id ? String(r.from_user_id) : '', to:String(r.to_user_id), by:r.by_user_id ? String(r.by_user_id) : '', kind:r.kind, note:r.note||'', at:r.created_at||'' }));
    REFS.byAction = new Map(); REFS.list.forEach(r=>{ (REFS.byAction.get(r.actionId) || REFS.byAction.set(r.actionId, []).get(r.actionId)).push(r); });
    REFS.loaded = true; REFS.loading = false; render();
  }).catch(()=>{ REFS.loaded = true; REFS.loading = false; });
}
const refHas = id => { refsEnsure(); return REFS.byAction.has(+id); };
const refDate = at => { const d = new Date(String(at).replace(' ', 'T')); if(isNaN(d)) return ''; try{ return d.toLocaleDateString('fa-IR-u-ca-persian') + ' ' + d.toLocaleTimeString('fa-IR', { hour:'2-digit', minute:'2-digit' }); }catch(e){ return ''; } };
function refRows(){
  refsEnsure();
  const aById = new Map(MEETING_ACTIONS.map(a=>[a.id, a]));
  return REFS.list.filter(r=>aById.has(r.actionId)).map(r=>({ r, a:aById.get(r.actionId) }));
}
const refNm = id => id ? ((userById(id)||userById(+id)||{}).fullName || '—') : '—';
function refCols(people){
  const nm = refNm;
  return [
    { id:'at', label:'تاریخ ارجاع', width:150, sort:x=>x.r.id, text:x=>refDate(x.r.at), cell:x=>`<span class="num">${refDate(x.r.at)}</span>` },
    { id:'task', label:'تسک', align:'right', strong:true, filter:true, sort:x=>x.a.title||'', text:x=>x.a.title||x.a.description||'', cell:x=>`<a class="cust-link" onclick="openActionDetail(${x.a.id})">${formEsc(x.a.title||x.a.description||'—')}</a>` },
    { id:'from', label:'ارجاع‌دهنده', filter:'select', options:[['all','همه'], ...people.map(id=>[id, nm(id)])], match:(x, v)=>x.r.from===String(v), sort:x=>nm(x.r.from), text:x=>nm(x.r.from), cell:x=>formEsc(nm(x.r.from)) },
    { id:'to', label:'ارجاع‌گیرنده', filter:'select', options:[['all','همه'], ...people.map(id=>[id, nm(id)])], match:(x, v)=>x.r.to===String(v), sort:x=>nm(x.r.to), text:x=>nm(x.r.to), cell:x=>formEsc(nm(x.r.to)) },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'], ['create','هنگام تعریف تسک'], ['change','تغییر مسئول']], match:(x, v)=>x.r.kind===v, text:x=>x.r.kind==='create' ? 'هنگام تعریف تسک' : 'تغییر مسئول', cell:x=>stPill(x.r.kind==='create' ? 'هنگام تعریف' : 'تغییر مسئول', x.r.kind==='create' ? 'b' : 'a') },
    { id:'note', label:'توضیح', align:'right', defaultHidden:true, text:x=>x.r.note, cell:x=>formEsc(x.r.note)||'—' },
    { id:'due', label:'موعد', defaultHidden:true, text:x=>scheduleLabel(x.a), cell:x=>`<span class="num">${scheduleLabel(x.a)}</span>` },
    { id:'status', label:'وضعیت فعلی', filter:'select', options:[['all','همه'], ['open','باز'], ['done','انجام‌شده']], match:(x, v)=>(x.a.status==='done') === (v==='done'), sort:x=>x.a.status, text:x=>ACTION_STATUS_LABEL[x.a.status]||'', cell:x=>actionStatusBadge(x.a.status) },
  ];
}
/* عملیات › ارجاع: «ارجاع‌های من» (که من داده‌ام) و «همه ارجاع‌ها» (فقط با دسترسی task.referralAll، برای مدیران) */
function setRefTab(t){ state.refTab = t; render(); }
function pageReferralsTab(){
  const me = state.authUser ? String(state.authUser.id) : '', canAll = perm('task.referralAll');
  const tab = state.refTab==='all' && canAll ? 'all' : 'sent';
  refsEnsure();
  const all = refRows(), people = [...new Set(all.flatMap(x=>[x.r.from, x.r.to]).filter(Boolean))].sort((a, b)=>refNm(a).localeCompare(refNm(b), 'fa'));
  const list = tab==='sent' ? all.filter(x=>x.r.from===me || x.r.by===me) : all;
  const cnt = { sent:all.filter(x=>x.r.from===me || x.r.by===me).length, all:all.length };
  const seg = `<div class="seg2 doc-kind" style="width:auto;height:34px">${[['sent','ارجاع‌های من'], ...(canAll ? [['all','همه ارجاع‌ها']] : [])].map(([k, l])=>`<button type="button" class="${tab===k ? 'on' : ''}" onclick="setRefTab('${k}')">${l} <span class="num">${fmtNum(cnt[k])}</span></button>`).join('')}</div>`;
  return pageShell({ title:'ارجاع', tableKey:'referrals', tools:seg, body:dentikTable('referrals', { cols:refCols(people), list, emptyText: REFS.loaded ? 'ارجاعی نیست' : 'در حال دریافت…', rowClick:x=>`openActionDetail(${x.a.id})` }) });
}
/* گزارش «ارجاع»: وضعیت ارجاع‌ها — خلاصه، جدول هر نفر (چند ارجاع گرفته، چندتا انجام/باز/دیرکرد، میانگین زمان تا انجام) و ریز ارجاع‌ها */
function rptReferralsHtml(){
  refsEnsure();
  if(!REFS.loaded) return rptShell('ارجاع', dbEmpty('در حال دریافت…'));
  const rows = refRows(), nm = refNm;
  const days = (x, y) => { const a = new Date(String(x).replace(' ','T')), b = new Date(String(y).replace(' ','T')); return isNaN(a) || isNaN(b) ? null : Math.max(0, (b - a) / 864e5); };
  const open = rows.filter(x=>x.a.status!=='done').length, done = rows.length - open, late = rows.filter(x=>x.a.status!=='done' && typeof isActionOverdue==='function' && isActionOverdue(x.a)).length;
  const by = new Map();
  rows.forEach(x=>{ const k = x.r.to, o = by.get(k) || by.set(k, { id:k, n:0, done:0, open:0, late:0, dur:[] }).get(k);
    o.n++; if(x.a.status==='done'){ o.done++; const d = days(x.r.at, x.a.doneAt); if(d!==null) o.dur.push(d); } else { o.open++; if(typeof isActionOverdue==='function' && isActionOverdue(x.a)) o.late++; } });
  const ppl = [...by.values()].map(o=>Object.assign(o, { avg:o.dur.length ? o.dur.reduce((s, v)=>s + v, 0)/o.dur.length : null, pct:o.n ? o.done/o.n*100 : 0 })).sort((a, b)=>b.n - a.n);
  const dfmt = v => v===null ? '—' : `${(Math.round(v*10)/10).toLocaleString('fa-IR')} روز`;
  const pcols = [
    { id:'p', label:'ارجاع‌گیرنده', align:'right', strong:true, sort:o=>nm(o.id), text:o=>nm(o.id), cell:o=>formEsc(nm(o.id)) },
    { id:'n', label:'ارجاع گرفته', sort:o=>o.n, text:o=>o.n, cell:o=>fmtNum(o.n), total:L=>fmtNum(L.reduce((s, o)=>s + o.n, 0)) },
    { id:'done', label:'انجام‌شده', sort:o=>o.done, text:o=>o.done, cell:o=>fmtNum(o.done), total:L=>fmtNum(L.reduce((s, o)=>s + o.done, 0)) },
    { id:'open', label:'باز', sort:o=>o.open, text:o=>o.open, cell:o=>o.open ? fmtNum(o.open) : '—', total:L=>fmtNum(L.reduce((s, o)=>s + o.open, 0)) },
    { id:'late', label:'با تأخیر', sort:o=>o.late, text:o=>o.late, cell:o=>o.late ? `<span class="fin-a-payment">${fmtNum(o.late)}</span>` : '—', total:L=>fmtNum(L.reduce((s, o)=>s + o.late, 0)) },
    { id:'pct', label:'درصد انجام', sort:o=>o.pct, text:o=>Math.round(o.pct), cell:o=>`${fmtNum(Math.round(o.pct))}٪` },
    { id:'avg', label:'میانگین زمان تا انجام', sort:o=>o.avg===null ? -1 : o.avg, text:o=>o.avg===null ? '' : Math.round(o.avg*10)/10, cell:o=>dfmt(o.avg) },
  ];
  const people = [...new Set(rows.flatMap(x=>[x.r.from, x.r.to]).filter(Boolean))].sort((a, b)=>nm(a).localeCompare(nm(b), 'fa'));
  return rptShell('ارجاع', `${rptKpis([dbKpi('کل ارجاع‌ها', fmtNum(rows.length), ''), dbKpi('انجام‌شده', fmtNum(done), rptPct ? rptPct(done, rows.length) : ''), dbKpi('هنوز باز', fmtNum(open), ''), dbKpi('باز و با تأخیر', fmtNum(late), '')])}
    ${dentikTable('rptReferralPeople', { cols:pcols, list:ppl, totals:true, emptyText:'هنوز تسکی ارجاع نشده' })}
    <div style="height:14px"></div>
    ${dentikTable('rptReferrals', { cols:refCols(people), list:rows, emptyText:'هنوز تسکی ارجاع نشده', rowClick:x=>`openActionDetail(${x.a.id})` })}
    ${rptNote('ارجاع یعنی کسی تسک را برای نفر دیگر تعریف کرده یا بعداً مسئول را عوض کرده. جدول اول وضعیت ارجاع‌های هر نفر است؛ جدول دوم ریز هر ارجاع.')}`);
}
RPT_ITEM.referrals = ['referrals', 'ارجاع', ()=>true, rptReferralsHtml];

/* تب «ارجاع» بعد از «تسک» در منوی عملیات */
(function(){ const T = DOMAINS.perf.tabs, i = T.findIndex(t=>t[0]==='tasks'); T.splice(i + 1, 0, ['referrals', 'ارجاع', ()=>perm('task.view'), 'meetingActionsAdmin', ()=>pageReferralsTab(), 'hide']); })();
/* ورود به تب «ارجاع» همیشه فهرست را تازه می‌خواند */
{ const _sp = setPerfTab; setPerfTab = function(t){ if(t==='referrals') REFS.loaded = false; return _sp(t); }; }
