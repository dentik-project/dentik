/* ======================= آموزش › طراحی مسیر آموزش =======================
   برای هر سمت مشخص می‌شود چه چیزهایی (پروتکل، مهارت، استراتژی) و با چه ترتیبی طی شود؛ همان مسیرِ فرم «سمت» (hr_positions.learn_path) است و از همین‌جا ساخته و مرتب می‌شود.
   سمت‌ها سمت راست، مسیر انتخاب‌شده وسط: افزودن از فهرست (جست‌وجو و فیلتر نوع)، جابه‌جایی با کشیدن یا ↑↓، برداشتن، کپی مسیر از سمت دیگر. */
const LNP = { loaded:false, busy:false, err:'', positions:[], items:[], sel:0, draft:null, dirty:false, pick:false, kind:'all', copyFrom:'' };
const lnpEsc = s => String(s==null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const LNP_KIND = { skill:'مهارت', strategy:'استراتژی', protocol:'پروتکل' };
async function lnpLoad(){
  if(LNP.busy) return; LNP.busy = true;
  try{ const r = await api('ln_paths'); LNP.positions = r.positions || []; LNP.items = r.items || []; LNP.err = ''; if(!LNP.sel || !LNP.positions.some(p=>p.id===LNP.sel)){ LNP.sel = (LNP.positions[0]||{}).id || 0; LNP.draft = null; } }
  catch(e){ LNP.err = e.message || 'خطا'; }
  LNP.loaded = true; LNP.busy = false; render();
}
const lnpPos = id => LNP.positions.find(p=>p.id===id) || null;
const lnpItem = key => LNP.items.find(i=>i.key===key) || null;
function lnpDraft(){ if(LNP.draft===null){ const p = lnpPos(LNP.sel); LNP.draft = p ? p.path.slice() : []; LNP.dirty = false; } return LNP.draft; }
const lnpCanEdit = () => perm('trainingPath.edit');
async function lnpSelect(id){
  if(LNP.dirty && !await dkConfirm('تغییرهای ثبت‌نشدهٔ این مسیر از بین می‌رود. ادامه می‌دهید؟')) return;
  LNP.sel = id; LNP.draft = null; LNP.dirty = false; LNP.pick = false; LNP.copyFrom = ''; render();
}
function lnpAdd(key){ const d = lnpDraft(); if(!d.includes(key)){ d.push(key); LNP.dirty = true; } render(); }
function lnpRemove(i){ lnpDraft().splice(i, 1); LNP.dirty = true; render(); }
function lnpMove(i, dir){ const d = lnpDraft(), j = i + dir; if(j<0 || j>=d.length) return; [d[i], d[j]] = [d[j], d[i]]; LNP.dirty = true; render(); }
let LNP_DRAG = -1;
function lnpDragStart(i, ev){ LNP_DRAG = i; try{ ev.dataTransfer.effectAllowed = 'move'; ev.dataTransfer.setData('text/plain', String(i)); }catch(e){} }
function lnpDrop(i){ const d = lnpDraft(); if(LNP_DRAG<0 || LNP_DRAG===i) return; const [x] = d.splice(LNP_DRAG, 1); d.splice(i, 0, x); LNP_DRAG = -1; LNP.dirty = true; render(); }
function lnpCopy(){ const from = lnpPos(+LNP.copyFrom); if(!from) return; LNP.draft = from.path.slice(); LNP.dirty = true; LNP.copyFrom = ''; render(); showToast('مسیر کپی شد؛ برای ذخیره «ثبت مسیر» را بزنید'); }
async function lnpSave(){
  const p = lnpPos(LNP.sel); if(!p || !lnpCanEdit()) return;
  try{ const r = await api('ln_path_save', { method:'POST', body:{ id:p.id, path:lnpDraft() } });
    p.path = (r.path || []).slice(); LNP.draft = p.path.slice(); LNP.dirty = false; showToast('مسیر آموزش ثبت شد');
    if(typeof HR!=='undefined' && HR.loaded){ const hp = HR.positions.find(x=>x.id===p.id); if(hp) hp.learnPath = p.path.slice(); }
    if(typeof DOCS!=='undefined') DOCS.list = null;
    render();
  }catch(e){ alert(e.message || 'خطا در ثبت'); }
}
document.addEventListener('click', ev=>{ if(LNP.pick && !(ev.target.closest && ev.target.closest('.lnp-menu, #lnp-add'))){ LNP.pick = false; render(); } });
function lnpPickHtml(d){
  const q = '', opts = LNP.items.filter(i=>!d.includes(i.key) && i.active && (LNP.kind==='all' || i.kind===LNP.kind));
  const kinds = [['all', 'همه'], ['protocol', 'پروتکل'], ['skill', 'مهارت'], ['strategy', 'استراتژی']];
  return `<div class="row-menu-panel lnp-menu" data-btn-id="lnp-add" data-align-start="1" style="visibility:hidden" onclick="event.stopPropagation()">
    <div class="lnp-kinds">${kinds.map(([k, l])=>`<button type="button" class="${LNP.kind===k ? 'on' : ''}" onclick="LNP.kind='${k}';render()">${l}</button>`).join('')}</div>
    <input class="hrp-q" placeholder="جست‌وجو…" oninput="const q=this.value.trim();this.parentNode.querySelectorAll('.lnp-opt').forEach(x=>x.style.display=!q||x.textContent.includes(q)?'':'none')"/>
    ${opts.map(i=>`<button type="button" class="lnp-opt" onclick="lnpAdd('${i.key}')"><span>${lnpEsc(i.title)}</span><span class="ln-kind">${LNP_KIND[i.kind]||''}</span></button>`).join('') || '<div class="fin-dim" style="padding:10px">موردی برای افزودن نیست — پروتکل، مهارت و استراتژی را از «عملیات › اسناد» بسازید.</div>'}</div>`;
}
function lnpHtml(){
  if(!LNP.loaded){ lnpLoad(); return '<div class="tf-note">در حال دریافت…</div>'; }
  if(LNP.err) return `<div class="tf-note">${lnpEsc(LNP.err)}</div>`;
  if(!LNP.positions.length) return '<div class="tf-note">هنوز سمتی در چارت سازمانی تعریف نشده؛ از «منابع انسانی › سمت» اضافه کنید.</div>';
  const ed = lnpCanEdit(), p = lnpPos(LNP.sel) || LNP.positions[0], d = lnpDraft();
  const list = LNP.positions.map(x=>`<button type="button" class="lnp-pos ${x.id===p.id ? 'on' : ''}" onclick="lnpSelect(${x.id})"><span class="lnp-pt">${lnpEsc(x.title)}</span><span class="fin-dim num">${fmtNum(x.path.length)} موضوع${x.emps ? ` · ${fmtNum(x.emps)} نفر` : ''}</span></button>`).join('');
  const steps = d.map((k, i)=>{ const it = lnpItem(k);
    return `<div class="hrp-step lnp-step" ${ed ? `draggable="true" ondragstart="lnpDragStart(${i}, event)" ondragover="event.preventDefault()" ondrop="lnpDrop(${i})"` : ''}>
      ${ed ? '<span class="lnp-grip" title="بکشید و جابه‌جا کنید">⋮⋮</span>' : ''}<span class="hrp-n num">${faDigits(i+1)}</span><span class="hrp-t">${it ? lnpEsc(it.title) : '<span class="fin-dim">موضوع حذف‌شده</span>'}</span><span class="ln-kind">${it ? (LNP_KIND[it.kind]||'') : ''}</span>
      ${ed ? `<span class="hrp-acts"><button type="button" title="بالا" onclick="lnpMove(${i},-1)">↑</button><button type="button" title="پایین" onclick="lnpMove(${i},1)">↓</button><button type="button" title="برداشتن از مسیر" onclick="lnpRemove(${i})">✕</button></span>` : ''}</div>`; }).join('');
  const others = LNP.positions.filter(x=>x.id!==p.id && x.path.length);
  return `<div class="lnp"><div class="lnp-list"><div class="lnp-lh">سمت‌ها</div>${list}</div>
    <div class="lnp-main"><div class="lnp-head"><div><div class="trn-h1">${lnpEsc(p.title)}</div><div class="fin-dim">موضوع‌ها به همین ترتیب باز می‌شوند؛ هر موضوع بعد از تمام شدن قبلی. ${p.emps ? `${fmtNum(p.emps)} نفر روی این سمت‌اند.` : ''}</div></div>
      ${ed ? `<button type="button" class="btn" ${LNP.dirty ? '' : 'disabled'} onclick="lnpSave()">ثبت مسیر</button>` : ''}</div>
      <div class="hrp-path">${steps || '<div class="fin-dim" style="font-size:12.5px;padding:14px 4px">مسیر این سمت خالی است.</div>'}</div>
      ${ed ? `<div class="lnp-tools"><button type="button" id="lnp-add" class="inv-add" onclick="event.stopPropagation();LNP.pick=!LNP.pick;render()">+ افزودن به مسیر</button>
        ${others.length ? `<span class="lnp-copy"><select onchange="LNP.copyFrom=this.value;lnpCopy()"><option value="">کپی مسیر از سمت دیگر…</option>${others.map(x=>`<option value="${x.id}">${lnpEsc(x.title)} (${fmtNum(x.path.length)})</option>`).join('')}</select></span>` : ''}</div>${LNP.pick ? lnpPickHtml(d) : ''}` : ''}</div></div>`;
}
if(typeof DOMAINS!=='undefined' && DOMAINS.learn){
  const tabs = DOMAINS.learn.tabs, i = tabs.findIndex(t=>t[0]==='report');
  tabs.splice(i<0 ? tabs.length : i, 0, ['path', 'طراحی مسیر آموزش', ()=>perm('trainingPath.view'), 'learn', ()=>pageShell({ title:'آموزش', body:lnpHtml() })]);
}
