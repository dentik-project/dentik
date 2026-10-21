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
function rptReferralsHtml(){
  refsEnsure();
  if(!REFS.loaded) return rptShell('تسک‌های ارجاع‌شده', dbEmpty('در حال دریافت…'));
  const aById = new Map(MEETING_ACTIONS.map(a=>[a.id, a])), nm = id => id ? ((userById(id)||userById(+id)||{}).fullName || '—') : '—';
  const rows = REFS.list.filter(r=>aById.has(r.actionId)).map(r=>({ r, a:aById.get(r.actionId) }));
  const to = new Map(), fr = new Map(); rows.forEach(x=>{ to.set(x.r.to, (to.get(x.r.to)||0) + 1); fr.set(x.r.from, (fr.get(x.r.from)||0) + 1); });
  const open = rows.filter(x=>x.a.status!=='done').length, done = rows.length - open;
  const people = [...new Set(rows.flatMap(x=>[x.r.from, x.r.to]).filter(Boolean))].sort((a, b)=>nm(a).localeCompare(nm(b), 'fa'));
  const st = getTableState('rptReferrals');
  const cols = [
    { id:'at', label:'تاریخ ارجاع', width:150, sort:x=>x.r.id, text:x=>refDate(x.r.at), cell:x=>`<span class="num">${refDate(x.r.at)}</span>` },
    { id:'task', label:'تسک', align:'right', strong:true, filter:true, sort:x=>x.a.title||'', text:x=>x.a.title||x.a.description||'', cell:x=>`<a class="cust-link" onclick="openActionDetail(${x.a.id})">${formEsc(x.a.title||x.a.description||'—')}</a>` },
    { id:'from', label:'ارجاع‌دهنده', filter:'select', options:[['all','همه'], ...people.map(id=>[id, nm(id)])], match:(x, v)=>x.r.from===String(v), sort:x=>nm(x.r.from), text:x=>nm(x.r.from), cell:x=>formEsc(nm(x.r.from)) },
    { id:'to', label:'ارجاع‌گیرنده', filter:'select', options:[['all','همه'], ...people.map(id=>[id, nm(id)])], match:(x, v)=>x.r.to===String(v), sort:x=>nm(x.r.to), text:x=>nm(x.r.to), cell:x=>formEsc(nm(x.r.to)) },
    { id:'kind', label:'نوع', filter:'select', options:[['all','همه'], ['create','هنگام تعریف تسک'], ['change','تغییر مسئول']], match:(x, v)=>x.r.kind===v, text:x=>x.r.kind==='create' ? 'هنگام تعریف تسک' : 'تغییر مسئول', cell:x=>stPill(x.r.kind==='create' ? 'هنگام تعریف' : 'تغییر مسئول', x.r.kind==='create' ? 'b' : 'a') },
    { id:'by', label:'ثبت‌کننده', defaultHidden:true, text:x=>nm(x.r.by), cell:x=>formEsc(nm(x.r.by)) },
    { id:'note', label:'توضیح', align:'right', defaultHidden:true, text:x=>x.r.note, cell:x=>formEsc(x.r.note)||'—' },
    { id:'status', label:'وضعیت فعلی', filter:'select', options:[['all','همه'], ['open','باز'], ['done','انجام‌شده']], match:(x, v)=>(x.a.status==='done') === (v==='done'), sort:x=>x.a.status, text:x=>ACTION_STATUS_LABEL[x.a.status]||'', cell:x=>actionStatusBadge(x.a.status) },
  ];
  return rptShell('تسک‌های ارجاع‌شده', `${rptKpis([dbKpi('کل ارجاع‌ها', fmtNum(rows.length), ''), dbKpi('هنوز باز', fmtNum(open), ''), dbKpi('انجام‌شده', fmtNum(done), '')])}
    ${dentikTable('rptReferrals', { cols, list:rows, emptyText:'هنوز تسکی ارجاع نشده', rowClick:x=>`openActionDetail(${x.a.id})` })}
    ${rptNote('ارجاع یعنی کسی تسک را برای نفر دیگر تعریف کرده یا بعداً مسئول را عوض کرده. برای دیدن ارجاع‌های یک نفر، ستون «ارجاع‌گیرنده» (یا «ارجاع‌دهنده») را فیلتر کنید.')}`);
}
RPT_ITEM.referrals = ['referrals', 'تسک‌های ارجاع‌شده', ()=>true, rptReferralsHtml];
