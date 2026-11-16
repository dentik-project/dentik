/* ===== لینک هر رکورد (#open=فرم:شناسه) و «+ تسک» / «+ تیکت» در منوی «⋯ عملیات» همهٔ فرم‌ها =====
   تسک/تیکت روی همان فرم باز می‌شود (فرم بسته نمی‌شود) و آدرس فرم در شرحش از قبل نوشته شده است. */
const REC_OPEN = {
  sale: id=>openSaleModal(null, +id), invPurchase: id=>{ invEnsure(); openInvPurchase(+id); }, finTxn: id=>openFinTxn(+id), journal: id=>openFinJournal(+id),
  customer: id=>editCustomer(+id), product: id=>editProduct(+id), task: id=>editMeetingAction(+id),
};
function recLink(formKey, id){ return REC_OPEN[formKey] && id ? location.origin + location.pathname + '#open=' + formKey + ':' + id : ''; }
function recRefText(title, formKey, id){ const l = recLink(formKey, id); return `\n\n— از فرم «${title}»${l ? ': ' + l : ''}`; }
function recOpenFromHash(){
  const m = String(location.hash||'').match(/^#open=([A-Za-z]+):(\d+)/); if(!m || !REC_OPEN[m[1]]) return false;
  try{ history.replaceState(null, '', routeHash()); }catch(e){}
  try{ REC_OPEN[m[1]](m[2]); }catch(e){ showToast('این سند پیدا نشد'); }
  return true;
}
window.addEventListener('hashchange', ()=>{ if(state.authUser) recOpenFromHash(); });
(function waitBoot(n){ if(state.authUser && (typeof SALES_LOADED==='undefined' || SALES_LOADED)) return setTimeout(recOpenFromHash, 600); if(n < 240) setTimeout(()=>waitBoot(n + 1), 500); })(0);
function recFill(id, text){ let n = 0; const go = ()=>{ const el = document.getElementById(id); if(el){ el.value = (el.value ? el.value + '\n' : '') + text.replace(/^\n+/, ''); return; } if(++n < 20) setTimeout(go, 80); }; setTimeout(go, 60); }
function recNewTask(title, formKey, id){ state.sfMore = null; openMeetingActionModal(); recFill('ma2-desc', recRefText(title, formKey, id)); }
function recNewTicket(title, formKey, id){ state.sfMore = null; openFeedbackModal(); recFill('fb-text', recRefText(title, formKey, id)); }
/* دو قلم منو برای هر فرم (ord ۶۰: بعد از کارهای خود سند، قبل از تاریخچه) */
function recActs(title, formKey, id){
  const q = s => String(s||'').replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, ' ');
  const args = `'${q(title)}','${q(formKey)}',${id ? +id || 0 : 0}`;
  return [perm('task.create') ? { ico:ICO.check, label:'+ تسک', js:`recNewTask(${args})`, ord:60 } : null,
    { ico:ICO.support, label:'+ تیکت', js:`recNewTicket(${args})`, ord:61 }];
}

/* ===== انتخابگر فهرستی راست‌چین برای فیلدهای متنی (حساب معین و شخص در سند دستی)؛ مثل انتخاب سریال: فهرست روی body، با انتخاب بسته می‌شود ===== */
const LP_SRC = {
  fjacc: q => { const t = srchTokens(q), out = []; for(const a of coaLeaves()){ const l = fjAccLabel(a); if(!t.length || t.every(k=>srchNorm(l).includes(k))){ out.push(l); if(out.length >= 80) break; } } return out; },
  fjperson: q => { const t = srchTokens(q), out = []; for(const c of CUSTOMERS){ if(c.mergedInto) continue; if(!t.length || srchMatchRow(c, ['name','phone'], t)){ const b = Math.round(finPersonBalance(c.id)); out.push([c.name, b ? `${c.name}  —  مانده ${fmtMoney(Math.abs(b))} ${b>0 ? 'بد' : 'بس'}` : c.name]); if(out.length >= 60) break; } } return out; },
};
function lpOpen(inp){
  serPickClose(); if(Date.now() - (window.__lpPicked||0) < 500) return;
  const src = LP_SRC[inp.getAttribute('data-lp')]; if(!src) return;
  const list = src(inp.value || ''), r = inp.getBoundingClientRect(), pop = document.createElement('div');
  pop.className = 'row-menu-panel pg-select-menu ser-pop';
  pop.style.cssText = `position:fixed;top:${Math.min(r.bottom + 4, innerHeight - 60)}px;right:${innerWidth - r.right}px;min-width:${Math.max(r.width, 220)}px;max-height:${Math.max(120, innerHeight - r.bottom - 16)}px;overflow-y:auto;z-index:5000;visibility:visible`;
  pop.innerHTML = list.length ? list.map((o, n)=>`<button type="button" class="pg-select-item" data-n="${n}">${mkEsc(Array.isArray(o) ? o[1] : o)}</button>`).join('') : '<div class="pg-select-item" style="color:var(--ink-faint)">موردی پیدا نشد</div>';
  pop.querySelectorAll('button').forEach(b=>b.addEventListener('mousedown', ev=>{
    ev.preventDefault(); ev.stopPropagation(); window.__lpPicked = Date.now();
    { const o = list[+b.dataset.n]; inp.value = Array.isArray(o) ? o[0] : o; } serPickClose(); inp.blur(); if(/^fj-\d+-person$/.test(inp.id) && typeof fjPersonPicked==='function') fjPersonPicked(inp);
    if(/^fj-\d+-code$/.test(inp.id) && typeof fjCodePicked==='function') fjCodePicked();
  }));
  document.body.appendChild(pop);
}
